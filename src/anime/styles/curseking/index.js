// CURSE KING - cutting techniques (request 11 §23; docs/anime/curseking.md). Thin red slash lines, short teleports, a
// dark-red domain. Every move is a play-layer move (the ball, the stuns, the blocks and the scores are the play
// layer's); without the play layer each refuses "needs the play layer".
//
//   C  curseking.rebound          REBOUND (no ball): a missed or blocked shot of his team, toward their hoop, flies into
//                                 his hands. The key becomes SLASH LAYUP for 3 s. No steal protection (the wiki:
//                                 "vulnerable to steals")
//   C  curseking.slashLayup       SLASH LAYUP (the follow-up): inside the arc, a red slash drive to the rim and a layup
//   C  curseking.worldSlash       WORLD RED SLASH (ball): he appears in front of up to four men near him in turn, each
//                                 one is cut (a short stun), and he is back where he started - the ball never leaves him
//   V  curseking.dismantle        DISMANTLE (no ball): the moment an opponent near shoots (or throws a pass), he is in
//                                 front of him and the cut takes the ball out of the air: an ability block
//   V  curseking.redLineDribble   RED LINE DRIBBLE (ball): a steerable red line in four legs. Ending it in his shooting
//                                 range turns the key into RED LINE SHOT for 3 s
//   V  curseking.redLineShot      RED LINE SHOT (the follow-up): a teleport backward and a jump shot - blockable
//   G  THE STRONGEST IN HISTORY   the Awakening (with the ball)
//   C  curseking.kingOfCurses     THE KING OF CURSES (awakened, ball, once): every opponent near is thrown down; for 20 s
//                                 he dribbles faster and ordinary steals cannot touch him (the wiki's "auto dribble")
//   V  curseking.cleaveThrow      CLEAVE THROW (awakened, ball, once): a dribble in place, the ball thrown into the hoop
//                                 (unblockable); the men near him are thrown away
//   B  curseking.malevolentDunk   MALEVOLENT DUNK (awakened, once, a man near, their half): the shrine opens, he is
//                                 behind the man, the man is thrown, the dunk - three points, one score transaction
//   T  curseking.malevolentVision MALEVOLENT VISION: a larger block reach and a much shorter jump cooldown; the man he
//                                 blocks kneels (a long stun)
import { registerStyle, registerZone } from '../../core/style.js';
import { registerAbility } from '../../core/ability.js';
import { PROT, PROT_KIND, EV } from '../../play/contracts.js';
import { GUARD_CATS } from '../../play/guard.js';
import { faceBody, launch, rimOf, flightTime, airborne } from '../../play/shoot.js';
import { protectFinish } from '../../play/finish.js';
import { P } from '../../parity/index.js';
import { G } from '../../../mathx.js';
import { ID, PALETTE, REBOUND, SLASH, WSLASH, DISMANTLE, RLD, RLS, AWAKEN, KING, CLEAVE, MDUNK, MALEVOLENT, PLAY, STATUS, RNG } from './config.js';
import { playOf, slotBusy, occupy, release, protectRun } from './play.js';
import { unit, D2, at, r2, rimDist, toRim, beyondArc, fwdOf } from './court.js';
import { NEEDS_PLAY, notCleared, eidOf, ang, lookDir, leg, stopLeg, stickDir, clampLeg, throwTo, watchFinish, followShot, scoreBound, sayScore, dunkNow, scriptedBasket } from './kit.js';
import { ICONS } from './icons.js';
import { AI } from './ai.js';
import { moveBusy } from '../../core/moves.js';

// ---------------------------------------------------------------- helpers
const now = (ctx) => ctx.layer.now();
const aimDir = (ctx) => (Number.isFinite(ctx.intent?.aim) ? fwdOf(ctx.intent.aim) : null) || stickDir(ctx) || toRim(ctx.p, ctx.engine);
const teamOf = (pl, p) => { const m = pl?.match?.current?.(); const t = m?.teamOf ? m.teamOf(p) : -1; return t === 0 || t === 1 ? t : null; };
// his own snapshot left behind (a cosmetic actor, tinted, fading)
function ghost(ctx, from, dur = 0.3, tint = PALETTE.main) {
  const p = ctx.p;
  try { playOf(ctx.layer)?.actors?.spawn({ owner: p, source: ctx.ab.id, by: p, at: { x: from.x, y: from.y }, follow: 'none', facing: p.bodyFacing ?? p.facing ?? 0, dur, look: { alpha: 0.45, tint, tintA: 0.7, pose: 'snapshot' } }); } catch { /* (no actors) */ }
}
// standing opponents within r (nearest first)
function oppsNear(p, E, r) {
  return E.opponentsOf(p).filter((q) => E.inPlay(q) && !q.down && D2(q.pos, p.pos) <= r).sort((a, b) => D2(a.pos, p.pos) - D2(b.pos, p.pos));
}
// a stun through the protection matrix (CONTROL): -> true when it landed
function stun(ctx, q, dur, tag, { id = STATUS.stun, name = 'CUT' } = {}) {
  const pl = playOf(ctx.layer), E = ctx.engine, p = ctx.p;
  const g = pl?.guard?.check?.(q, GUARD_CATS.CONTROL, { attacker: p });
  if (g && g.out !== 'open') { ctx.emit('curseking:stun', { stage: 'refused', at: at(q), victim: q, tag }); return false; }
  const s = E.stun(q, dur, { by: p, source: ctx.ab.id, id, name });
  ctx.emit('curseking:stun', { stage: s ? 'hit' : 'resisted', at: at(q), victim: q, tag, dur });
  return !!s;
}
// a throw through the protection matrix (DISPLACE): q ragdolled away from `from`
function knock(ctx, q, from, dist, dur, tier = 'light') {
  const pl = playOf(ctx.layer), E = ctx.engine, p = ctx.p;
  if (!pl?.ragdoll || !E.inPlay(q) || q.down || (pl.ragdoll.active?.() || []).includes(q)) return false;
  const g = pl.guard?.check?.(q, GUARD_CATS.DISPLACE, { attacker: p });
  if (g && g.out !== 'open') return false;
  const u = unit(q.pos.x - from.x, q.pos.y - from.y);
  const h = pl.ragdoll.hit(q, { by: p, tier, dir: u, to: throwTo(E, q, u, dist), dur, seed: q.seed });
  return !!h?.ok;
}
// a point `gap` ft in front of q (toward the hoop he attacks, else his facing), inside the lines
function inFrontOf(E, q, gap) {
  const h = E.attackHoop(q), c = h ? rimOf(h) : null;
  const u = c ? unit(c.x - q.pos.x, c.y - q.pos.y) : fwdOf(q.bodyFacing ?? q.facing ?? 0);
  return E.clampToBounds(q.pos.x + u.x * gap, q.pos.y + u.y * gap, 1.2);
}
function rollMake(ctx, key, chance) {
  if (ctx.layer.rng.pending(ctx.p, key)) { const v = ctx.rngFor(key).next(); return v === 'make' || v === true; }
  return ctx.rngFor(key).next() < chance;
}

// ================================================================ C (no ball): REBOUND -> SLASH LAYUP
// the ball he may take: free, not a pass, the last shot his team's toward the hoop they attack, no longer a live shot
// (a miss off the rim, or blocked), within r
export function reboundBall(p, E, pl, r = REBOUND.r) {
  const st = pl.ball.state(), b = st.ball, c = st.ctx;
  if (!b || st.holder || b.heldBy || b.scored || !E.gameBalls().includes(b)) return null;
  if (pl.ball.flight()) return null;
  if (st.reserved && st.reserved.who !== p) return null;
  if (pl.reserve?.ballR?.()) return null;
  if (!c || c.kind !== 'shot' || !c.by || !(c.by === p || E.sameTeam(c.by, p))) return null;
  const h = E.attackHoop(p);
  if (c.hoop && h && c.hoop !== h) return null;
  if (b.shot && !b.shot.judged) return null;
  return D2(b, p.pos) <= r ? b : null;
}
registerAbility({
  id: 'curseking.rebound', name: 'REBOUND', kind: 'base', cooldown: REBOUND.cooldown, icon: ICONS.rebound,
  ai: { cat: 'recover', risk: 0.1, dist: REBOUND.r },
  desc: "Without the ball: your team's missed or blocked shot flies into your hands - then SLASH LAYUP. You can still be stolen from.",
  requires: { ball: 'none' },
  target: { kind: 'none' },
  phases: [['wind', REBOUND.wind], ['pull', REBOUND.maxT], ['tail', 0.05]],
  commitAt: 'wind', resolveAt: { phase: 'pull', at: 0 },
  cancelOn: ['stun', 'dead'],
  window: { dur: REBOUND.openWindow, reasons: [REBOUND.none] },   // (request 14 F-D: a reactive window - core/ability.js stepWatch)
  followups: { ok: 'curseking.slashLayup' }, followupWindow: REBOUND.window,
  copy: { ok: true, why: 'a rebound that works alone', followups: 'none' },
  check(ctx) {
    const pl = playOf(ctx.layer);
    if (!pl) return NEEDS_PLAY;
    if (!reboundBall(ctx.p, ctx.engine, pl)) return REBOUND.none;
    return slotBusy(ctx);
  },
  start(ctx) {
    const p = ctx.p, D = ctx.data, b = reboundBall(p, ctx.engine, playOf(ctx.layer));
    D.eid = eidOf(ctx, 'reb');
    occupy(ctx, [['wind', REBOUND.wind]], { move: 'locked' });
    if (b) faceBody(p, Math.atan2(b.y - p.pos.y, b.x - p.pos.x));
    ctx.emit('curseking:reb', { stage: 'reach', at: at(p), ball: b ? { x: b.x, y: b.y, z: b.z || 0 } : null, eid: D.eid });
  },
  resolve(ctx) {
    const p = ctx.p, D = ctx.data, pl = playOf(ctx.layer);
    release(ctx, 'pull');
    const b = reboundBall(p, ctx.engine, pl, REBOUND.r + 3);
    if (!b) { ctx.emit('curseking:reb', { stage: 'miss', at: at(p), eid: D.eid }); return { ok: false, reason: 'gone', followup: false }; }
    D.b = b; D.t0 = now(ctx);
    pl.ball.reserve(p, REBOUND.maxT + 0.25);
    ctx.emit('curseking:reb', { stage: 'pull', at: { x: b.x, y: b.y, z: b.z || 0 }, eid: D.eid });
    return { ok: true };
  },
  step(ctx) {
    const p = ctx.p, D = ctx.data, pl = playOf(ctx.layer), E = ctx.engine;
    if (ctx.phase !== 'pull' || !D.b || D.done) return;
    const b = D.b;
    if (p.ball) { D.done = 'caught'; ctx.emit('curseking:reb', { stage: 'caught', at: at(p), eid: D.eid }); ctx.next(); return; }
    if (b.heldBy || !E.gameBalls().includes(b)) { D.done = 'lost'; ctx.emit('curseking:reb', { stage: 'lost', at: at(p), eid: D.eid }); ctx.next(); return; }
    const F = lookDir(p), H = { x: p.pos.x + F.x * 0.8, y: p.pos.y + F.y * 0.8, z: (p.z || 0) + REBOUND.handZ };
    const dx = H.x - b.x, dy = H.y - b.y, dz = H.z - (b.z || 0), d = Math.hypot(dx, dy, dz);
    const left = REBOUND.maxT - (now(ctx) - D.t0);
    if (d <= REBOUND.snap || left <= 1 / 60) {
      const r = pl.ball.transfer(b, p, 'pull');
      D.done = r?.ok ? 'caught' : 'refused';
      ctx.emit('curseking:reb', { stage: D.done, at: at(p), why: r?.reason ?? null, eid: D.eid });
      ctx.next();
      return;
    }
    // the real ball steered at his hands (it visibly flies in), never faster than REBOUND.speed
    const v = Math.min(REBOUND.speed, d / Math.max(1 / 60, left * 0.85));
    b.vx = (dx / d) * v; b.vy = (dy / d) * v; b.vz = (dz / d) * v + G / 120;
  },
  end(ctx) {
    const pl = playOf(ctx.layer), R = pl?.ball.state().reserved;
    if (R && R.who === ctx.p) pl.ball.unreserve();
  },
});
registerAbility({
  id: 'curseking.slashLayup', name: 'SLASH LAYUP', kind: 'followup', cooldown: 0, icon: ICONS.slashLayup,
  ai: { cat: 'finish', risk: 0.2 },
  desc: 'After Rebound, inside the arc: a red slash drive to the rim and a layup.',
  requires: { ball: 'own', airborne: false },
  target: { kind: 'none' },
  phases: [['drive', SLASH.maxT], ['finish', 2.4]],
  commitAt: 'drive', resolveAt: { phase: 'drive', at: 0 },
  cancelOn: ['stun', 'dead', 'ballLost'],
  copy: { ok: false, why: "Rebound's follow-up" },
  check(ctx) {
    const p = ctx.p, E = ctx.engine;
    if (!playOf(ctx.layer)) return NEEDS_PLAY;
    if (moveBusy(p)) return 'busy';
    if (beyondArc(p, E)) return SLASH.arc;
    return notCleared(ctx) || slotBusy(ctx);
  },
  start(ctx) {
    const p = ctx.p, D = ctx.data, E = ctx.engine;
    D.eid = eidOf(ctx, 'slash');
    const F = toRim(p, E), d = Math.max(0, rimDist(p, E) - SLASH.stopAt);
    occupy(ctx, [['drive', SLASH.maxT]], { protect: PLAY.slash, move: 'scripted' });
    ghost(ctx, at(p), 0.3, PALETTE.main);
    if (d > 0.4) D.leg = leg(ctx, { dir: F, dist: clampLeg(ctx, F, d), dur: Math.min(SLASH.maxT - 0.05, Math.max(0.12, d / SLASH.speed)), face: ang(F) });
    watchFinish(ctx, 'slash');
    ctx.emit('curseking:slash', { stage: 'drive', at: at(p), dir: F, eid: D.eid });
  },
  resolve() { return { ok: true }; },
  enter: {
    finish(ctx) {
      const p = ctx.p, D = ctx.data, pl = playOf(ctx.layer);
      stopLeg(ctx); release(ctx, 'finish');
      if (!p.ball) { ctx.emit('curseking:slash', { stage: 'lost', at: at(p), eid: D.eid }); return; }
      const k = pl.finish.kind(p), r = pl.finish.begin(p, { kind: k === 'dunk' ? 'dunk' : 'layup' });
      D.launched = !!(r?.ok || r?.buffered);
      ctx.emit('curseking:slash', { stage: 'layup', at: at(p), ok: D.launched, why: r?.reason ?? null, eid: D.eid });
    },
  },
  step(ctx) {
    const D = ctx.data;
    if (ctx.phase === 'drive' && (!D.leg || D.leg.done)) { ctx.next(); return; }
    if (ctx.phase === 'finish' && (!D.launched || D.blocked || followShot(ctx, 'slash'))) ctx.next();
  },
  end(ctx) { stopLeg(ctx); },
});

// ================================================================ C (ball): WORLD RED SLASH
registerAbility({
  id: 'curseking.worldSlash', name: 'WORLD RED SLASH', kind: 'base', cooldown: WSLASH.cooldown, icon: ICONS.worldSlash,
  ai: { cat: 'control', risk: 0.1, dist: WSLASH.r },
  desc: 'With the ball: you appear in front of up to four opponents near you in turn and cut each one (a short stun), then you are back where you started.',
  requires: { ball: 'own', airborne: false },
  target: { kind: 'none' },
  phases: [['slash', WSLASH.per * WSLASH.max + 0.02], ['back', 0.12]],
  commitAt: 'slash', resolveAt: { phase: 'slash', at: 0 },
  cancelOn: ['stun', 'dead', 'ballLost'],
  copy: { ok: true, why: 'a dribble move that works alone', followups: 'none' },
  check(ctx) {
    const p = ctx.p;
    if (!playOf(ctx.layer)) return NEEDS_PLAY;
    if (moveBusy(p)) return 'busy';
    if (!oppsNear(p, ctx.engine, WSLASH.r).length) return WSLASH.near;
    return slotBusy(ctx);
  },
  start(ctx) {
    const p = ctx.p, D = ctx.data, E = ctx.engine;
    D.eid = eidOf(ctx, 'wslash');
    D.home = at(p); D.face = p.bodyFacing ?? p.facing ?? 0;
    D.list = oppsNear(p, E, WSLASH.r).slice(0, WSLASH.max);
    D.k = 0; D.tNext = 0; D.cut = [];
    occupy(ctx, [['slash', WSLASH.per * WSLASH.max + 0.02], ['back', 0.12]], { protect: PLAY.wslash, move: 'locked' });
    ctx.emit('curseking:wslash', { stage: 'go', at: at(p), n: D.list.length, eid: D.eid });
  },
  resolve() { return { ok: true }; },
  step(ctx) {
    const p = ctx.p, D = ctx.data, E = ctx.engine;
    if (ctx.phase !== 'slash' || !D.list) return;
    if (D.k >= D.list.length) { ctx.next(); return; }
    if (now(ctx) < D.tNext) return;
    const q = D.list[D.k++];
    D.tNext = now(ctx) + WSLASH.per;
    if (!E.inPlay(q) || q.down) return;
    const T = inFrontOf(E, q, WSLASH.gap), from = at(p);
    E.blink(p, T.x, T.y, { stop: true, face: Math.atan2(q.pos.y - T.y, q.pos.x - T.x) });
    ctx.emit('curseking:wslash', { stage: 'cut', at: at(p), from, victim: q, k: D.k, eid: D.eid });
    if (stun(ctx, q, WSLASH.stun, 'wslash')) D.cut.push(q);
  },
  enter: {
    back(ctx) {
      const p = ctx.p, D = ctx.data, E = ctx.engine, from = at(p);
      D.home && E.blink(p, D.home.x, D.home.y, { stop: true, face: D.face });
      D.back = true;
      ctx.emit('curseking:wslash', { stage: 'back', at: at(p), from, n: (D.cut || []).length, eid: D.eid });
    },
  },
  end(ctx) {
    // cut short (the ball lost, a knockdown): he is still put back where he started - nothing is left half-done
    const p = ctx.p, D = ctx.data;
    if (D.home && !D.back && !p.down) ctx.engine.blink(p, D.home.x, D.home.y, { stop: true, face: D.face });
  },
});

// ================================================================ V (no ball): DISMANTLE
// what he can cut right now: an opponent near in his shot (in the hands or just released), or a pass just thrown
export function dismantleRead(p, E, pl, t) {
  let best = null, bd = DISMANTLE.r;
  for (const q of E.opponentsOf(p)) {
    if (!E.inPlay(q) || q.down) continue;
    const d = D2(q.pos, p.pos); if (d > bd) continue;
    let info = null;
    try { info = pl.shoot.blockableNow(q) || null; } catch { info = null; }
    if (info?.ball) { best = { q, kind: info.kind || 'shot', held: !!info.held }; bd = d; }
  }
  if (best) return best;
  const st = pl.ball.state(), b = st.ball;
  // a shot just released (still rising, at most `recent` s old)
  if (b && !b.heldBy && b.shot && !b.shot.judged && st.ctx?.kind === 'shot' && st.ctx.by && !E.sameTeam(st.ctx.by, p)) {
    const q = st.ctx.by, age = Number.isFinite(b.shot.t) && Number.isFinite(q.time) ? q.time - b.shot.t : null;
    const fresh = age == null ? b.vz > 0 : age <= DISMANTLE.recent;
    if (fresh && D2(b, p.pos) <= DISMANTLE.r + 6) return { q, kind: 'air', held: false };
  }
  // a pass just thrown (a pump-fake pass too)
  const F = pl.ball.flight();
  if (F && F.by && !E.sameTeam(F.by, p) && t - (F.t0 ?? -Infinity) <= DISMANTLE.pass && D2(F.ball, p.pos) <= DISMANTLE.r) return { q: F.by, kind: 'pass', F };
  return null;
}
registerAbility({
  id: 'curseking.dismantle', name: 'DISMANTLE', kind: 'base', cooldown: DISMANTLE.cooldown, icon: ICONS.dismantle,
  ai: { cat: 'block', risk: 0.1, dist: DISMANTLE.r },
  desc: 'Without the ball, the moment an opponent near you shoots or passes: you are in front of him and the cut takes the ball out of the air. Too late or too early: nothing to cut.',
  requires: { ball: 'none' },
  target: { kind: 'none' },
  phases: [['cut', DISMANTLE.hold], ['tail', 0.1]],
  commitAt: 'cut', resolveAt: { phase: 'cut', at: 0 },
  cancelOn: ['dead'],
  window: { dur: DISMANTLE.openWindow, reasons: [DISMANTLE.none] },   // (request 14 F-D: a reactive window - core/ability.js stepWatch)
  copy: { ok: true, why: 'a cut that works alone', followups: 'none' },
  check(ctx) {
    const p = ctx.p, pl = playOf(ctx.layer);
    if (!pl) return NEEDS_PLAY;
    const R = dismantleRead(p, ctx.engine, pl, now(ctx));
    if (!R) return DISMANTLE.none;
    if (R.kind === 'pass' && !pl.pass.counterAllowed('curseking.dismantle', R.F)) return DISMANTLE.none;
    return slotBusy(ctx);
  },
  start(ctx) {
    const p = ctx.p, D = ctx.data, E = ctx.engine, pl = playOf(ctx.layer);
    D.eid = eidOf(ctx, 'dism');
    const R = D.R = dismantleRead(p, E, pl, now(ctx));
    occupy(ctx, [['cut', DISMANTLE.hold]], { move: 'locked' });
    if (!R) return;
    const from = at(p);
    if (R.kind === 'pass') {
      const b = R.F.ball, T = E.clampToBounds(b.x + (b.vx || 0) * 0.05, b.y + (b.vy || 0) * 0.05, 1.2);
      E.blink(p, T.x, T.y, { stop: true, face: Math.atan2(R.F.by.pos.y - T.y, R.F.by.pos.x - T.x) });
    } else {
      const T = inFrontOf(E, R.q, DISMANTLE.gap);
      E.blink(p, T.x, T.y, { stop: true, face: Math.atan2(R.q.pos.y - T.y, R.q.pos.x - T.x) });
    }
    ctx.emit('curseking:dism', { stage: 'appear', at: at(p), from, victim: R.q, kind: R.kind, eid: D.eid });
  },
  resolve(ctx) {
    const p = ctx.p, D = ctx.data, pl = playOf(ctx.layer), R = D.R;
    if (!R) return { ok: false, reason: DISMANTLE.none };
    if (R.kind === 'pass') {
      const F = pl.ball.flight();
      if (!F || F !== R.F || !pl.pass.counterAllowed('curseking.dismantle', F)) { D.missed = true; ctx.emit('curseking:dism', { stage: 'miss', at: at(p), eid: D.eid }); return { ok: false, reason: 'missed' }; }
      const u = unit(F.ball.x - p.pos.x, F.ball.y - p.pos.y);
      const r = pl.ball.loose(F.ball, { by: p, why: 'block', vel: { vx: u.x * 8, vy: u.y * 8, vz: 4 } });
      if (!r?.ok) { D.missed = true; ctx.emit('curseking:dism', { stage: 'miss', at: at(p), why: r?.reason ?? null, eid: D.eid }); return { ok: false, reason: r?.reason || 'missed' }; }
      pl.emit?.(EV.PASS_INTERCEPT, { who: p, from: F.by, to: F.to || null, ability: true, outcome: 'loose', source: ctx.ab.id });
      D.cutDone = true;
      ctx.emit('curseking:dism', { stage: 'cut', at: at(p), victim: R.q, kind: 'pass', eid: D.eid });
      return { ok: true, result: { kind: 'pass' } };
    }
    // the shot: the ball is a block candidate for the cut (held or in the air), and the cut is an ability volume at it
    const q = R.q;
    const ballOf = () => {
      if (q.ball) return q.ball;
      const st = pl.ball.state(), b = st.ball;
      return b && !b.heldBy && b.shot && !b.shot.judged && st.ctx?.by === q ? b : null;
    };
    const offS = pl.block.addSource(() => { const b = ballOf(); return b ? [{ ball: b, by: q, kind: R.kind === 'air' ? 'shot' : R.kind, held: q.ball === b }] : []; });
    ctx.onEnd(offS);
    const offV = pl.block.addVolume(p, () => { const b = ballOf(); return b ? { x: b.x, y: b.y, r: DISMANTLE.vr, z0: 0, z1: 30 } : null; },
      { until: now(ctx) + DISMANTLE.hold, source: ctx.ab.id, ability: true, once: true, outcome: 'loose', filter: (c) => c.by === q });
    ctx.onEnd(() => { try { offV?.(); } catch { /* */ } });
    const offB = ctx.bus.on(EV.BLOCK, (e) => {
      if (e.who !== p || e.shooter !== q || D.cutDone) return;
      D.cutDone = true;
      ctx.emit('curseking:dism', { stage: 'cut', at: at(p), victim: q, kind: R.kind, eid: D.eid });
      stun(ctx, q, DISMANTLE.stun, 'dism');
    });
    ctx.onEnd(offB);
    return { ok: true, result: { kind: R.kind } };
  },
  step(ctx) { if (ctx.data.cutDone && ctx.phase === 'cut') ctx.next(); },
  end(ctx) {
    const D = ctx.data;
    if (D.R && !D.cutDone && !D.missed) ctx.emit('curseking:dism', { stage: 'miss', at: at(ctx.p), eid: D.eid });
  },
});

// ================================================================ V (ball): RED LINE DRIBBLE -> RED LINE SHOT
registerAbility({
  id: 'curseking.redLineDribble', name: 'RED LINE DRIBBLE', kind: 'base', cooldown: RLD.cooldown, icon: ICONS.redLineDribble,
  ai: { cat: 'move', risk: 0.1 },
  desc: 'With the ball: a red line in four legs you steer as you go. End it within your shooting range and the key becomes RED LINE SHOT.',
  requires: { ball: 'own', airborne: false },
  target: { kind: 'none' },
  phases: [['line', RLD.legs * RLD.legT + 0.1], ['end', 0.05]],
  commitAt: 'line', resolveAt: { phase: 'end', at: 0 },
  cancelOn: ['stun', 'dead', 'ballLost'],
  followups: { ok: 'curseking.redLineShot' }, followupWindow: RLD.window,
  copy: { ok: true, why: 'a dribble move that works alone', followups: 'none' },
  check(ctx) {
    const p = ctx.p;
    if (!playOf(ctx.layer)) return NEEDS_PLAY;
    if (moveBusy(p)) return 'busy';
    return slotBusy(ctx);
  },
  start(ctx) {
    const p = ctx.p, D = ctx.data;
    D.eid = eidOf(ctx, 'rld');
    D.k = 0; D.F = aimDir(ctx);
    occupy(ctx, [['line', RLD.legs * RLD.legT + 0.1]], { protect: PLAY.rld, move: 'scripted' });
    ctx.emit('curseking:rld', { stage: 'go', at: at(p), dir: D.F, eid: D.eid });
  },
  step(ctx) {
    const p = ctx.p, D = ctx.data;
    if (ctx.phase !== 'line') return;
    if (D.leg && !D.leg.done) return;
    if (D.k >= RLD.legs) { ctx.next(); return; }
    // each leg reads the stick again (the line is steered); no stick: straight on
    const s = stickDir(ctx); if (s) D.F = s;
    const from = at(p);
    D.leg = leg(ctx, { dir: D.F, dist: clampLeg(ctx, D.F, RLD.legD), dur: RLD.legT, face: ang(D.F) });
    D.k++;
    ctx.emit('curseking:rld', { stage: 'leg', at: from, dir: D.F, k: D.k, eid: D.eid });
    if (!D.leg) ctx.next();
  },
  resolve(ctx) {
    const p = ctx.p, E = ctx.engine, D = ctx.data;
    stopLeg(ctx); release(ctx, 'end');
    const d = rimDist(p, E), inRange = !!p.ball && d <= RLD.range;
    ctx.emit('curseking:rld', { stage: 'end', at: at(p), D: r2(d), shot: inRange, eid: D.eid });
    // only inside his range does the key become RED LINE SHOT (false: no follow-up this time)
    return { ok: true, followup: inRange ? undefined : false, result: { inRange } };
  },
  end(ctx) { stopLeg(ctx); },
});
registerAbility({
  id: 'curseking.redLineShot', name: 'RED LINE SHOT', kind: 'followup', cooldown: 0, icon: ICONS.redLineShot,
  ai: { cat: 'shot', risk: 0.25 },
  desc: 'After Red Line Dribble: a teleport backward and a jump shot. It can be blocked.',
  requires: { ball: 'own', airborne: false },
  target: { kind: 'none' },
  phases: [['jump', RLS.prep], ['fly', 3.5]],
  commitAt: 'jump', resolveAt: { phase: 'fly', at: 0 },
  cancelOn: ['dead', 'ballLost'],
  copy: { ok: false, why: "Red Line Dribble's follow-up" },
  check(ctx) {
    if (!playOf(ctx.layer)) return NEEDS_PLAY;
    if (moveBusy(ctx.p)) return 'busy';
    return notCleared(ctx) || slotBusy(ctx);
  },
  start(ctx) {
    const p = ctx.p, D = ctx.data, E = ctx.engine, pl = playOf(ctx.layer);
    D.eid = eidOf(ctx, 'rls');
    const F = toRim(p, E), from = at(p);
    const T = E.clampToBounds(p.pos.x - F.x * RLS.back, p.pos.y - F.y * RLS.back, 1.5);
    E.blink(p, T.x, T.y, { stop: true, face: ang(F) });
    faceBody(p, ang(toRim(p, E)));
    occupy(ctx, [['jump', RLS.prep]], { move: 'locked' });
    // the held ball through the jump is blockable (community: "can be blocked")
    const off = pl.block.addSource(() => (ctx.phase === 'jump' && p.ball ? [{ ball: p.ball, by: p, kind: 'shot', held: true }] : []));
    ctx.onEnd(off);
    airborne(p, RLS.hop);
    watchFinish(ctx, 'rls');
    ctx.emit('curseking:rls', { stage: 'back', at: at(p), from, eid: D.eid });
  },
  resolve(ctx) {
    const p = ctx.p, D = ctx.data, E = ctx.engine, pl = playOf(ctx.layer);
    release(ctx, 'fly');
    if (!p.ball) { D.done = true; if (!D.blocked) ctx.emit('curseking:rls', { stage: 'lost', at: at(p), eid: D.eid }); return { ok: false, reason: D.blocked ? 'blocked' : 'ball lost' }; }
    const hoop = E.attackHoop(p), c = rimOf(hoop), u = unit(c.x - p.pos.x, c.y - p.pos.y);
    const R = { x: p.pos.x + u.x * 0.4, y: p.pos.y + u.y * 0.4, z: (p.z || 0) + RLS.relZ };
    const plan = pl.shoot.plan(p, { aim: { x: c.x, y: c.y }, hoop, R, speed: 0 });
    const chance = Math.max(0, Math.min(1, RLS.base * (1 - (plan?.factors?.contest ?? 0))));
    const make = rollMake(ctx, RNG.rls, chance);
    const off = P('shoot.missOff') * (ctx.rngFor(RNG.rls).next() < 0.5 ? 1 : -1);
    const T = make ? { x: c.x, y: c.y, z: c.z } : { x: c.x + u.x * off, y: c.y + u.y * off, z: c.z };
    const tau = flightTime(Math.hypot(c.x - R.x, c.y - R.y)) * RLS.arc;
    const r = launch(pl, p, { R, T, tau, hoop, kind: 'redLineShot', info: { ability: ctx.ab.id, chance: +chance.toFixed(3), make, missBy: make ? null : 'contest' } });
    if (!r.ok) { D.done = true; ctx.emit('curseking:rls', { stage: 'lost', at: at(p), eid: D.eid }); return { ok: false, reason: r.reason || 'refused' }; }
    D.rec = r.rec;
    pl.shoot.track?.(r.rec);
    ctx.emit('curseking:rls', { stage: 'release', at: at(p), chance: r2(chance), pts: r.rec.pts ?? null, eid: D.eid });
    return { ok: true, result: { chance: r2(chance) } };
  },
  step(ctx) {
    const D = ctx.data;
    if (ctx.phase !== 'fly') return;
    if (D.done || D.blocked || followShot(ctx, 'rls')) ctx.next();
  },
});

// ================================================================ awakened C: THE KING OF CURSES
registerAbility({
  id: 'curseking.kingOfCurses', name: 'THE KING OF CURSES', kind: 'awakened', cooldown: 0, uses: KING.uses, icon: ICONS.kingOfCurses,
  ai: { cat: 'buff', risk: 0.05, dist: KING.r },
  desc: 'Awakened, once, with the ball: every opponent near you is thrown down, and for 20 s you dribble faster and ordinary steals cannot touch you.',
  requires: { ball: 'own', awakened: true },
  target: { kind: 'none' },
  phases: [['cast', 0.25]],
  commitAt: 'cast', resolveAt: { phase: 'cast', at: 0.5 },
  cancelOn: ['dead'],
  whiff: 'refund',
  copy: { ok: false, why: "an awakened one-use move (Curse King's Awakening)" },
  check(ctx) {
    if (!playOf(ctx.layer)) return NEEDS_PLAY;
    return slotBusy(ctx);
  },
  start(ctx) {
    const p = ctx.p, D = ctx.data;
    D.eid = eidOf(ctx, 'king');
    occupy(ctx, [['cast', 0.25]], { move: 'locked' });
    ctx.emit('curseking:king', { stage: 'cast', at: at(p), eid: D.eid });
  },
  resolve(ctx) {
    const p = ctx.p, D = ctx.data, E = ctx.engine, pl = playOf(ctx.layer), L = ctx.layer;
    release(ctx, 'on');
    const thrown = [];
    for (const q of oppsNear(p, E, KING.r)) if (knock(ctx, q, p.pos, KING.knock, KING.knockDur, 'light')) { thrown.push(q); ctx.emit('curseking:king', { stage: 'throw', at: at(q), victim: q, eid: D.eid }); }
    const source = `${STATUS.king}@${now(ctx).toFixed(4)}`;
    ctx.apply(p, { id: STATUS.king, name: 'KING OF CURSES', cat: 'buff', family: STATUS.king, show: true, dur: KING.dur,
      caps: { 'pp.move.ballRun': { mul: KING.run }, 'pp.dribble.speedMul': { mul: KING.dribble } },
      end: () => { playOf(L)?.protect.closeSource(p, source, 'king end'); L.bus.emit('curseking:king', { who: p, stage: 'off', at: at(p) }); } });
    pl.protect.open(p, PROT.STEAL, { dur: KING.dur, kind: PROT_KIND.IFRAME, source, act: ctx.ab.id });
    ctx.emit('curseking:king', { stage: 'on', at: at(p), n: thrown.length, eid: D.eid });
    return { ok: true, result: { thrown: thrown.length } };
  },
});

// ================================================================ awakened V: CLEAVE THROW
registerAbility({
  id: 'curseking.cleaveThrow', name: 'CLEAVE THROW', kind: 'awakened', cooldown: 0, uses: CLEAVE.uses, icon: ICONS.cleaveThrow,
  ai: { cat: 'shot', risk: 0.05, dist: CLEAVE.maxD },
  desc: 'Awakened, once, with the ball, from your half: a dribble in place, then the ball is thrown into the hoop - nobody can block it - and the men near you are thrown away.',
  requires: { ball: 'own', awakened: true, airborne: false },
  target: { kind: 'none' },
  phases: [['dribble', CLEAVE.dribble], ['flight', CLEAVE.T + 0.4]],
  commitAt: 'dribble', resolveAt: { phase: 'flight', at: 0 },
  cancelOn: ['dead'],
  whiff: 'refund',
  interruptible: false,
  copy: { ok: false, why: "an awakened one-use move (Curse King's Awakening)" },
  check(ctx) {
    const p = ctx.p;
    if (!playOf(ctx.layer)) return NEEDS_PLAY;
    if (moveBusy(p)) return 'busy';
    if (rimDist(p, ctx.engine) > CLEAVE.maxD) return CLEAVE.far;
    return notCleared(ctx) || slotBusy(ctx);
  },
  start(ctx) {
    const p = ctx.p, D = ctx.data, E = ctx.engine;
    D.eid = eidOf(ctx, 'cleave');
    occupy(ctx, [['dribble', CLEAVE.dribble]], { protect: [[PROT.STEAL, PROT_KIND.IFRAME, 'dribble'], [PROT.STEAL_ABILITY, PROT_KIND.IFRAME, 'dribble']], move: 'locked' });
    faceBody(p, ang(toRim(p, E)));
    ctx.emit('curseking:cleave', { stage: 'dribble', at: at(p), eid: D.eid });
  },
  resolve(ctx) {
    const p = ctx.p, D = ctx.data, E = ctx.engine, pl = playOf(ctx.layer);
    release(ctx, 'flight');
    if (!p.ball) return { ok: false, reason: 'ball lost' };
    const pts = beyondArc(p, E) ? 3 : 2;
    const F = toRim(p, E);
    const r = pl.ball.release(p, 'toss', { vel: { vx: F.x * 6, vy: F.y * 6, vz: 8 } });
    if (!r?.ok || !r.ball) return { ok: false, reason: r?.reason || 'no release' };
    D.F = scriptedBasket(ctx, { ball: r.ball, hoop: E.attackHoop(p), T: CLEAVE.T, apexZ: CLEAVE.apex, pts, team: teamOf(pl, p), holdBy: p, by: p, move: 'cleave', eid: D.eid });
    const thrown = [];
    for (const q of oppsNear(p, E, CLEAVE.r)) if (knock(ctx, q, p.pos, CLEAVE.knock, CLEAVE.knockDur, 'heavy')) thrown.push(q);
    ctx.emit('curseking:cleave', { stage: 'release', at: at(p), pts, n: thrown.length, eid: D.eid });
    return { ok: true, result: { pts } };
  },
  step(ctx) {
    const D = ctx.data;
    if (ctx.phase !== 'flight' || !D.F) return;
    if (D.F.step() !== 'flying') ctx.next();
  },
});

// ================================================================ awakened B: MALEVOLENT DUNK
function domainOff(ctx, why) { const D = ctx.data; for (const en of D.dark || []) { try { en.end(why); } catch { /* */ } } D.dark = null; }
registerAbility({
  id: 'curseking.malevolentDunk', name: 'MALEVOLENT DUNK', kind: 'awakened', cooldown: 0, uses: MDUNK.uses, icon: ICONS.malevolentDunk,
  ai: { cat: 'finish', risk: 0.05, dist: MDUNK.r },
  desc: 'Awakened, once, with the ball, an opponent near, on their half: the shrine opens - you are behind him, he is thrown, and you dunk. Three points.',
  requires: { ball: 'own', awakened: true, airborne: false },
  target: { kind: 'none' },
  phases: [['shrine', MDUNK.shrine], ['fly', MDUNK.maxT], ['slam', 2.6]],
  commitAt: 'shrine', resolveAt: { phase: 'shrine', at: 0 },
  cancelOn: ['dead'],
  whiff: 'refund',
  interruptible: false,
  copy: { ok: false, why: "an awakened one-use move (Curse King's Awakening)" },
  check(ctx) {
    const p = ctx.p, E = ctx.engine;
    if (!playOf(ctx.layer)) return NEEDS_PLAY;
    if (moveBusy(p)) return 'busy';
    if (!oppsNear(p, E, MDUNK.r).length) return MDUNK.near;
    if (rimDist(p, E) > MDUNK.half) return MDUNK.halfMsg;
    return notCleared(ctx) || slotBusy(ctx);
  },
  start(ctx) {
    const p = ctx.p, D = ctx.data, E = ctx.engine;
    D.eid = eidOf(ctx, 'mdunk');
    D.q = oppsNear(p, E, MDUNK.r)[0];
    occupy(ctx, [['shrine', MDUNK.shrine]], { move: 'locked' });
    protectRun(ctx, [PROT.STEAL, PROT.STEAL_ABILITY], { dur: MDUNK.shrine + 0.1, kind: PROT_KIND.IFRAME, tag: 'shrine' });
    if (D.q) faceBody(p, Math.atan2(D.q.pos.y - p.pos.y, D.q.pos.x - p.pos.x));
    ctx.emit('curseking:mdunk', { stage: 'shrine', at: at(p), victim: D.q, eid: D.eid });
  },
  resolve(ctx) {
    const p = ctx.p, D = ctx.data;
    // the shrine: everyone's view goes dark (presentation through the visibility record)
    D.dark = [];
    for (const who of ['opponents', 'team']) {
      try { const en = ctx.layer.visibility?.effect?.({ observers: who, by: p, kind: 'dark', amt: MDUNK.dark, dur: MDUNK.shrine + MDUNK.maxT + 0.6, source: ctx.ab.id }); if (en) D.dark.push(en); } catch { /* (no visibility) */ }
    }
    return { ok: true, result: { victim: D.q?.name ?? null } };
  },
  enter: {
    fly(ctx) {
      const p = ctx.p, D = ctx.data, E = ctx.engine, q = D.q;
      release(ctx, 'fly');
      if (!p.ball) { ctx.emit('curseking:mdunk', { stage: 'lost', at: at(p), eid: D.eid }); return; }
      // behind the man (on his far side from the rim), the man thrown, then the flight to the rim
      if (q && E.inPlay(q) && !q.down) {
        const c = rimOf(E.attackHoop(p)), u = unit(q.pos.x - c.x, q.pos.y - c.y);
        const T = E.clampToBounds(q.pos.x + u.x * MDUNK.behind, q.pos.y + u.y * MDUNK.behind, 1.2), from = at(p);
        E.blink(p, T.x, T.y, { stop: true, face: Math.atan2(c.y - T.y, c.x - T.x) });
        ctx.emit('curseking:mdunk', { stage: 'behind', at: at(p), from, victim: q, eid: D.eid });
        const thrown = knock(ctx, q, p.pos, MDUNK.knock, MDUNK.knockDur, 'heavy');
        ctx.emit('curseking:mdunk', { stage: thrown ? 'throw' : 'resisted', at: at(q), victim: q, eid: D.eid });
      }
      occupy(ctx, [['fly', MDUNK.maxT]], { protect: PLAY.mdunk, move: 'scripted' });
      const F = toRim(p, E), d = Math.max(0.3, rimDist(p, E) - MDUNK.to);
      D.leg = leg(ctx, { dir: F, dist: clampLeg(ctx, F, d), dur: Math.min(MDUNK.maxT - 0.05, Math.max(0.15, d / MDUNK.speed)), face: ang(F) });
      D.flying = !!D.leg;
      scoreBound(ctx, 'mdunk', MDUNK.pts);
      watchFinish(ctx, 'mdunk');
      ctx.emit('curseking:mdunk', { stage: 'fly', at: at(p), dir: F, eid: D.eid });
    },
    slam(ctx) {
      const p = ctx.p, D = ctx.data;
      stopLeg(ctx); release(ctx, 'slam');
      if (!D.flying) return;
      if (!p.ball) { ctx.emit('curseking:mdunk', { stage: 'lost', at: at(p), eid: D.eid }); return; }
      // (request 14: the shrine's protection goes on INTO the dunk - steal and every block refused through its gather,
      // rise and rim frame; it used to close with the slot just before the dunk started, the reported bug)
      const r = dunkNow(ctx, { protect: protectFinish(PLAY.mdunk.filter((w) => w[2] === 'fly')) });
      D.launched = r.ok;
      ctx.emit('curseking:mdunk', { stage: 'launch', at: at(p), ok: r.ok, why: r.why, eid: D.eid });
    },
  },
  step(ctx) {
    const D = ctx.data;
    if (ctx.phase === 'fly' && (!D.flying || !D.leg || D.leg.done)) { ctx.next(); return; }
    if (ctx.phase === 'slam') {
      sayScore(ctx, 'mdunk');
      if (!D.launched || D.said || (D.T && D.T.state !== 'open') || followShot(ctx, 'mdunk') || D.blocked) ctx.next();
    }
  },
  end(ctx, why) {
    stopLeg(ctx); domainOff(ctx, why || 'end');
    ctx.emit('curseking:mdunk', { stage: 'end', at: at(ctx.p), eid: ctx.data.eid });
  },
});

// ================================================================ Zone: MALEVOLENT VISION
registerZone({
  id: 'curseking.malevolentVision', name: 'MALEVOLENT VISION', style: ID, dur: MALEVOLENT.dur,
  blurb: 'A larger block reach and a much shorter jump cooldown. The man you block kneels.',
  components: [
    { id: 'reach', kind: 'general', tag: 'defense', text: 'Larger block range' },
    { id: 'cooldown', kind: 'general', tag: 'defense', text: 'Much shorter block (jump) cooldown' },
    { id: 'kneel', kind: 'general', tag: 'defense', text: 'Blocked opponents kneel (a long stun)' },
  ],
  start(ctx) {
    const p = ctx.p, L = ctx.layer, E = ctx.engine;
    ctx.apply(p, { id: STATUS.zone, name: 'MALEVOLENT', cat: 'buff', family: STATUS.zone, show: false, dur: ctx.left,
      caps: { 'pp.block.r': { mul: MALEVOLENT.blockR }, 'pp.jump.cooldown': { mul: MALEVOLENT.jumpCd } } });
    const off = L.bus.on(EV.BLOCK, (e) => {
      if (e.who !== p || !e.shooter || !p.anime?.cursekingZone) return;
      const q = e.shooter, pl = playOf(L);
      const g = pl?.guard?.check?.(q, GUARD_CATS.CONTROL, { attacker: p });
      if (g && g.out !== 'open') return;
      const s = E.stun(q, MALEVOLENT.kneel, { by: p, source: 'curseking.malevolentVision', id: STATUS.kneel, name: 'KNEEL' });
      L.bus.emit('curseking:zone', { who: p, stage: s ? 'kneel' : 'resisted', at: at(q), victim: q, line: MALEVOLENT.line });
    });
    if (p.anime) p.anime.cursekingZone = { off };
    L.bus.emit('curseking:zone', { who: p, stage: 'on', zone: 'curseking.malevolentVision', at: at(p) });
  },
  end(ctx) {
    const p = ctx.p, L = ctx.layer;
    p.anime?.cursekingZone?.off?.();
    if (p.anime) p.anime.cursekingZone = null;
    L.status.remove(p, STATUS.zone, 'zone end');
    L.bus.emit('curseking:zone', { who: p, stage: 'off', zone: 'curseking.malevolentVision', at: at(p) });
  },
});

// ================================================================ the Style
registerStyle({
  id: ID, name: 'CURSE KING', title: 'The Strongest in History', rarity: 'limited', limited: true,
  desc: 'Cutting techniques (Basketball: Zero Curse King): thin red slashes, short teleports, the shrine.',
  blurb: 'Rebound into Slash Layup, World Red Slash, Dismantle, Red Line Dribble into Red Line Shot; awakened (with the ball) The King of Curses, Cleave Throw and the Malevolent Dunk.',
  palette: PALETTE,
  passive: null,
  slots: { a1: { onBall: 'curseking.worldSlash', offBall: 'curseking.rebound' }, a2: { onBall: 'curseking.redLineDribble', offBall: 'curseking.dismantle' } },
  moves: [['C', 'WORLD RED SLASH (ball) / REBOUND -> SLASH LAYUP (no ball)'], ['V', 'RED LINE DRIBBLE -> RED LINE SHOT (ball) / DISMANTLE (no ball)'], ['G', AWAKEN.name], ['C', 'THE KING OF CURSES (awakened, ball, once)'], ['V', 'CLEAVE THROW (awakened, ball, once)'], ['B', 'MALEVOLENT DUNK (awakened, once)'], ['T', 'MALEVOLENT VISION']],
  zoneInfo: [{ id: 'curseking.malevolentVision', name: 'MALEVOLENT VISION', blurb: 'Larger block range, shorter block cooldown; the blocked man kneels.' }],
  zones: ['curseking.malevolentVision'],
  awakening: {
    id: 'curseking.awaken', name: AWAKEN.name, requires: { ball: 'own' }, dur: AWAKEN.dur, endOnSpent: AWAKEN.endOnSpent,
    slots: { a1: { onBall: 'curseking.kingOfCurses', offBall: 'curseking.rebound' }, a2: { onBall: 'curseking.cleaveThrow', offBall: 'curseking.dismantle' }, a3: 'curseking.malevolentDunk' },
    cine: AWAKEN.cine, hold: AWAKEN.hold,
    start(ctx) { ctx.emit('curseking:awaken', { stage: 'start', at: at(ctx.p) }); },
    end(ctx, why) { ctx.emit('curseking:awaken', { stage: 'end', at: at(ctx.p), why }); },
  },
  ai: AI,
});

export async function install(anime) {
  const [{ installFx }, { installSfx }, { installCine }, { registerLive }] = await Promise.all([import('./fx.js'), import('./sfx.js'), import('./cine.js'), import('./live.js')]);
  registerLive(anime);
  installSfx(anime);
  installCine(anime);
  return installFx(anime);
}
export { AI };
