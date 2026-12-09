// PERFECTION V2 - controlled overwhelming superiority (request 11 §18; docs/anime/perfection.md). V2 only: no Blink, no
// Evolution, no Perfect Play. Every move is a play-layer move (the ball, the blocks, the passes and the scores are the
// play layer's); without the play layer each refuses "needs the play layer".
//
//   C  perfection.perfectDribble  PERFECT DRIBBLE (ball): a low, quick dash with the ball (dribble frames); C / V become
//                                 PERFECT MOVE and PERFECT SLAM for a short window
//   C  perfection.perfectMove     PERFECT MOVE (follow-up): the second, longer dash - away from the nearest defender
//   V  perfection.perfectSlam     PERFECT SLAM (follow-up): inside the 2-point area a fast drive and a dunk (a crater,
//                                 the nearest enemy under the rim rocked); further out the ordinary jump shot
//   V  perfection.perfectShot     THE PERFECT SHOT (ball): a very fast release with strong aim assist that the ordinary
//                                 block can't touch (an ability block can) - never a guaranteed make
//   C  perfection.instantGrab     INSTANT GRAB (no ball): a loose ball / rebound within 30 ft flies into his hands (the
//                                 real ball, reserved to him, steered in; a held ball, a pass or a live shot is not his)
//   V  perfection.perfectDefense  PERFECT DEFENSE (no ball): a stance; an enemy who shoots / finishes in range gets him
//                                 teleported in front for a contest (an ability block volume, every protection
//                                 honoured); a pump fake is stolen; nobody shoots in the window: ABILITY MISSED
//   G  YOU'RE EITHER PERFECT OR YOU'RE NOT   the Awakening (without the ball)
//   C  perfection.unwillingRun    UNWILLING RUN (awakened, no ball): the enemy carrier near him is reserved and forced
//                                 to run beside him (a forced-action reservation, capped, released on every end)
//   C  perfection.unwillingAssist UNWILLING ASSIST (its follow-up, or by itself when the run ends): the carrier passes
//                                 him the ball and stays held a moment - the uncontested score
//   B  perfection.selfAlley       PERFECT SELF ALLEY (awakened, ball): he reappears under the rim, tosses the real ball
//                                 up, rises, catches and dunks over the defender (three, one transaction)
//   T  perfection.evolved         EVOLVED: an extra dribble charge, more speed, a bigger block window, and after a block
//                                 he teleports to the ball (only after a block he made; possession is not given)
import { registerStyle, registerZone } from '../../core/style.js';
import { registerAbility } from '../../core/ability.js';
import { ACT, EV, PROT, PROT_KIND, PASS_CAT } from '../../play/contracts.js';
import { faceBody, airborne } from '../../play/shoot.js';
import { FINISH_EV, protectFinish } from '../../play/finish.js';
import { G } from '../../../mathx.js';
import { ppMods } from '../../parity/index.js';
import { ID, PALETTE, DRIB, MOVE, SLAM, SHOT, GRAB, DEF, AWAKEN, UNW, ALLEY, EVOLVED, PLAY, STATUS } from './config.js';
import { playOf, slotBusy, occupy, release } from './play.js';
import { unit, D2, at, r2, rimOfP, rimDist, toRim, opponentInFront, nearestOpponent } from './court.js';
import { NEEDS_PLAY, notCleared, eidOf, ang, perp, lookDir, leg, stopLeg, stickDir, clampLeg, throwTo, holderNear, watchFinish, followShot, scoreBound, sayScore, dunkNow } from './kit.js';
import { ICONS } from './icons.js';
import { AI } from './ai.js';
import { moveBusy } from '../../core/moves.js';

// the direction that takes him past the nearest defender: toward the rim, bent to the side away from him
function pastDir(p, E, bend = 0.8) {
  const F = toRim(p, E), S = perp(F), n = nearestOpponent(p, E, 12);
  if (!n) return F;
  const side = -(Math.sign((n.q.pos.x - p.pos.x) * S.x + (n.q.pos.y - p.pos.y) * S.y) || 1);
  return unit(F.x * 0.6 + S.x * side * bend, F.y * 0.6 + S.y * side * bend);
}

// the afterimage a teleport leaves where he was (a cosmetic actor: his own snapshot, lime, fading)
function ghost(ctx, from) {
  const p = ctx.p;
  try { playOf(ctx.layer)?.actors?.spawn({ owner: p, source: ctx.ab.id, by: p, at: { x: from.x, y: from.y }, follow: 'none', facing: p.bodyFacing ?? p.facing ?? 0, dur: 0.45, look: { alpha: 0.5, tint: PALETTE.main, tintA: 0.65, pose: 'snapshot' } }); } catch { /* (no actors) */ }
}

// ================================================================ C (ball): PERFECT DRIBBLE
registerAbility({
  id: 'perfection.perfectDribble', name: 'PERFECT DRIBBLE', kind: 'base', cooldown: DRIB.cooldown, icon: ICONS.perfectDribble,
  ai: { cat: 'move', risk: 0.15, dist: 12 },
  desc: 'With the ball: a low, quick dash (dribble frames). C / V become Perfect Move and Perfect Slam for a moment.',
  requires: { ball: 'own', airborne: false },
  target: { kind: 'none' },
  phases: [['dash', DRIB.dur], ['tail', 0.08]],
  commitAt: 'dash', resolveAt: { phase: 'dash', at: 0 },
  cancelOn: ['stun', 'ballLost', 'dead'],
  interruptible: false,
  copy: { ok: true, why: 'a dash that works alone; the follow-ups are withheld', followups: 'none' },
  check(ctx) {
    const p = ctx.p;
    if (!playOf(ctx.layer)) return NEEDS_PLAY;
    if (moveBusy(p)) return 'busy';
    return slotBusy(ctx);
  },
  start(ctx) {
    const p = ctx.p, D = ctx.data, E = ctx.engine;
    D.eid = eidOf(ctx, 'drib');
    D.dir = stickDir(ctx) || pastDir(p, E);
    occupy(ctx, [['dash', DRIB.dur]], { protect: PLAY.drib, move: 'scripted' });
    ctx.emit('perfection:drib', { stage: 'go', at: at(p), dir: D.dir, eid: D.eid });
  },
  resolve(ctx) {
    const p = ctx.p, D = ctx.data;
    D.leg = leg(ctx, { dir: D.dir, dist: clampLeg(ctx, D.dir, DRIB.dist), dur: DRIB.dur, face: ang(D.dir) });
    if (!ctx.borrowed) ctx.layer.abilities.convert(p, { a1: 'perfection.perfectMove', a2: 'perfection.perfectSlam' }, { window: DRIB.window, uses: 1, keepOnAwaken: false, tag: 'perfection.drib' });
    return { ok: true };
  },
  enter: { tail(ctx) { stopLeg(ctx); release(ctx, 'tail'); ctx.emit('perfection:drib', { stage: 'end', at: at(ctx.p), eid: ctx.data.eid }); } },
  step(ctx) { if (ctx.phase === 'dash' && ctx.data.leg?.done) ctx.next(); },
  end(ctx) { stopLeg(ctx); },
});

// ================================================================ C follow-up: PERFECT MOVE
registerAbility({
  id: 'perfection.perfectMove', name: 'PERFECT MOVE', kind: 'followup', cooldown: 0, icon: ICONS.perfectMove,
  ai: { cat: 'move', risk: 0.1 },
  desc: 'After Perfect Dribble: the second, longer dash - away from the nearest defender, to make space.',
  requires: { ball: 'own', airborne: false },
  target: { kind: 'none' },
  phases: [['dash', MOVE.dur], ['tail', 0.1]],
  commitAt: 'dash', resolveAt: { phase: 'dash', at: 0 },
  cancelOn: ['stun', 'ballLost', 'dead'],
  interruptible: false,
  copy: { ok: false, why: "Perfect Dribble's follow-up" },
  check(ctx) { return playOf(ctx.layer) ? slotBusy(ctx) : NEEDS_PLAY; },
  start(ctx) {
    const p = ctx.p, D = ctx.data, E = ctx.engine;
    D.eid = eidOf(ctx, 'move');
    let dir = stickDir(ctx);
    if (!dir) {
      const n = nearestOpponent(p, E, 14), F = toRim(p, E);
      if (n) { const a = unit(p.pos.x - n.q.pos.x, p.pos.y - n.q.pos.y), S = perp(a); const s = Math.sign(S.x * F.x + S.y * F.y) || 1; dir = unit(a.x * MOVE.away + S.x * s * (1 - MOVE.away), a.y * MOVE.away + S.y * s * (1 - MOVE.away)); }
      else dir = perp(F);
    }
    D.dir = dir;
    occupy(ctx, [['dash', MOVE.dur]], { protect: PLAY.move, move: 'scripted' });
  },
  resolve(ctx) {
    const p = ctx.p, D = ctx.data;
    D.leg = leg(ctx, { dir: D.dir, dist: clampLeg(ctx, D.dir, MOVE.dist), dur: MOVE.dur, face: ang(toRim(p, ctx.engine)) });
    ctx.emit('perfection:move', { stage: 'go', at: at(p), dir: D.dir, eid: D.eid });
    return { ok: true };
  },
  enter: { tail(ctx) { stopLeg(ctx); release(ctx, 'tail'); ctx.emit('perfection:move', { stage: 'end', at: at(ctx.p), eid: ctx.data.eid }); } },
  step(ctx) { if (ctx.phase === 'dash' && ctx.data.leg?.done) ctx.next(); },
  end(ctx) { stopLeg(ctx); },
});

// ================================================================ V follow-up: PERFECT SLAM (dunk / shot)
registerAbility({
  id: 'perfection.perfectSlam', name: 'PERFECT SLAM', kind: 'followup', cooldown: 0, icon: ICONS.perfectSlam,
  ai: { cat: 'finish', risk: 0.15 },
  desc: 'After Perfect Dribble: near the paint an explosive dunk (the defender under the rim is rocked); further out the ordinary jump shot.',
  requires: { ball: 'own', airborne: false },
  target: { kind: 'none' },
  phases: [['gather', SLAM.gather], ['drive', 0.6], ['finish', 2.4]],
  commitAt: 'gather', resolveAt: { phase: 'gather', at: 0 },
  cancelOn: ['stun', 'dead'],
  interruptible: false,
  copy: { ok: false, why: "Perfect Dribble's follow-up" },
  check(ctx) {
    const p = ctx.p, d = rimDist(p, ctx.engine);
    if (!playOf(ctx.layer)) return NEEDS_PLAY;
    if (d > SLAM.maxD) return SLAM.far;
    return (d <= SLAM.dunkD ? notCleared(ctx) : null) || slotBusy(ctx);
  },
  start(ctx) {
    const p = ctx.p, D = ctx.data, E = ctx.engine;
    D.eid = eidOf(ctx, 'slam');
    D.mode = rimDist(p, E) <= SLAM.dunkD ? 'dunk' : 'shot';
    occupy(ctx, D.mode === 'dunk' ? [['gather', SLAM.gather], ['drive', 0.6]] : [['gather', SLAM.gather]], { protect: PLAY.slam, move: D.mode === 'dunk' ? 'scripted' : 'locked' });
    faceBody(p, ang(toRim(p, E)));
    ctx.emit('perfection:slam', { stage: 'gather', at: at(p), mode: D.mode, eid: D.eid });
  },
  resolve(ctx) {
    const p = ctx.p, D = ctx.data, E = ctx.engine;
    watchFinish(ctx, 'slam');
    if (D.mode !== 'dunk') return { ok: true, result: { mode: 'shot' } };
    const off = ctx.bus.on(FINISH_EV.RIM, (e) => {
      if (e.who !== p || D.slammed) return;
      D.slammed = true;
      const c = rimOfP(p, E);
      let best = null, bd = SLAM.stunR;
      for (const q of E.opponentsOf(p)) { if (!E.inPlay(q) || q.down) continue; const d = D2(q.pos, c); if (d <= bd) { bd = d; best = q; } }
      if (best) E.stun(best, SLAM.stun, { by: p, source: ctx.ab.id, id: 'perfection.slammed', name: 'ROCKED' });
      ctx.emit('perfection:slam', { stage: 'slam', at: c, victim: best, eid: D.eid });
    });
    ctx.onEnd(off);
    return { ok: true, result: { mode: 'dunk' } };
  },
  enter: {
    drive(ctx) {
      const p = ctx.p, D = ctx.data, E = ctx.engine;
      if (D.mode !== 'dunk') { ctx.next(); return; }
      const F = toRim(p, E), d = Math.max(0.3, rimDist(p, E) - SLAM.to);
      D.leg = leg(ctx, { dir: F, dist: clampLeg(ctx, F, d), dur: Math.min(0.58, Math.max(0.08, d / SLAM.speed)), face: ang(F) });
      ctx.emit('perfection:slam', { stage: 'drive', at: at(p), dir: F, eid: D.eid });
    },
    finish(ctx) {
      const p = ctx.p, D = ctx.data, E = ctx.engine, pl = playOf(ctx.layer);
      stopLeg(ctx); release(ctx, 'finish');
      if (!p.ball) { ctx.emit('perfection:slam', { stage: 'lost', at: at(p), eid: D.eid }); D.launched = false; return; }
      // (request 14: the drive's steal frames go on through the dunk's gather on the ground - no gap after the slot)
      if (D.mode === 'dunk') { const r = dunkNow(ctx, { protect: protectFinish(PLAY.slam.filter((w) => w[2] === 'drive'), { phases: ['gather'] }) }); D.launched = r.ok; ctx.emit('perfection:slam', { stage: 'launch', at: at(p), ok: r.ok, why: r.why, eid: D.eid }); return; }
      const c = rimOfP(p, E);
      const r = pl.shoot.begin(p, { aim: Math.atan2(c.y - p.pos.y, c.x - p.pos.x), hold: true });
      D.launched = !!(r?.ok || r?.buffered);
      ctx.emit('perfection:slam', { stage: 'shot', at: at(p), ok: D.launched, eid: D.eid });
    },
  },
  step(ctx) {
    const D = ctx.data;
    if (ctx.phase === 'drive' && (!D.leg || D.leg.done)) ctx.next();
    else if (ctx.phase === 'finish' && (!D.launched || followShot(ctx, 'slam') || D.blocked)) ctx.next();
  },
  end(ctx) { stopLeg(ctx); },
});

// ================================================================ V (ball): THE PERFECT SHOT
registerAbility({
  id: 'perfection.perfectShot', name: 'THE PERFECT SHOT', kind: 'base', cooldown: SHOT.cooldown, icon: ICONS.perfectShot,
  ai: { cat: 'shot', risk: 0.1, dist: SHOT.maxD },
  desc: 'With the ball: a very fast, very accurate jump shot the ordinary block cannot touch (an ability block can).',
  requires: { ball: 'own', airborne: false },
  target: { kind: 'none' },
  phases: [['shot', 2.4]],
  commitAt: 'shot', resolveAt: { phase: 'shot', at: 0 },
  cancelOn: ['stun', 'dead'],
  interruptible: false,
  copy: { ok: true, why: 'a jump shot that works alone', followups: 'none' },
  check(ctx) {
    const p = ctx.p;
    if (!playOf(ctx.layer)) return NEEDS_PLAY;
    if (moveBusy(p)) return 'busy';
    if (rimDist(p, ctx.engine) > SHOT.maxD) return SHOT.far;
    return slotBusy(ctx);
  },
  start(ctx) {
    const p = ctx.p, D = ctx.data;
    D.eid = eidOf(ctx, 'shot');
    faceBody(p, ang(toRim(p, ctx.engine)));
    ctx.emit('perfection:shot', { stage: 'set', at: at(p), eid: D.eid });
  },
  resolve(ctx) {
    const p = ctx.p, D = ctx.data, E = ctx.engine, pl = playOf(ctx.layer);
    D.tried = true;
    if (!p.ball) return { ok: false, reason: 'ball lost' };
    ctx.apply(p, { id: STATUS.shot, name: null, cat: 'buff', family: STATUS.shot, show: false, dur: 3,
      caps: { 'pp.shoot.prep': { mul: SHOT.releaseK }, 'pp.shoot.release': { mul: SHOT.releaseK }, 'pp.shoot.follow': { mul: SHOT.followK }, 'pp.shoot.aimAssist': { add: SHOT.assist } } });
    ctx.onEnd(() => ctx.layer.status.remove(p, STATUS.shot, 'end'));
    pl.block.unblockable(p, { by: SHOT.blockBy, dur: 2.2, source: ctx.ab.id });
    watchFinish(ctx, 'shot');
    // (the caps reach parity's per-frame cache now, not next frame: the takeoff must already be the fast one)
    if (pl.rec) pl.rec(p).mods = ppMods(p);
    const c = rimOfP(p, E);
    const r = pl.shoot.begin(p, { aim: Math.atan2(c.y - p.pos.y, c.x - p.pos.x), hold: true });
    if (!r?.ok && !r?.buffered) return { ok: false, reason: r?.reason || 'no shot' };
    D.shot = true;
    ctx.emit('perfection:shot', { stage: 'rise', at: at(p), D: r2(rimDist(p, E)), eid: D.eid });
    return { ok: true };
  },
  step(ctx) { const D = ctx.data; if (ctx.phase === 'shot' && D.tried && (!D.shot || followShot(ctx, 'shot') || D.blocked)) ctx.next(); },
});

// ================================================================ C (no ball): INSTANT GRAB
// the free game ball he may pull: loose or a rebound (a judged or no shot), not a pass in the air, not reserved to
// anyone else, within reach
function grabbable(p, E, pl, r = GRAB.r) {
  const st = pl.ball.state(), b = st.ball;
  if (!b || st.holder || b.heldBy || !E.gameBalls().includes(b)) return null;
  if (b.shot && !b.shot.judged) return null;
  if (pl.ball.flight()) return null;
  if (st.reserved && st.reserved.who !== p) return null;
  if (pl.reserve.ballR()) return null;
  return D2(b, p.pos) <= r ? b : null;
}
registerAbility({
  id: 'perfection.instantGrab', name: 'INSTANT GRAB', kind: 'base', cooldown: GRAB.cooldown, icon: ICONS.instantGrab,
  ai: { cat: 'recover', risk: 0.05, dist: GRAB.r },
  desc: 'Off the ball: a loose ball or rebound within 30 ft flies straight into your hands. A held ball, a pass or a live shot is not yours.',
  requires: { ball: 'none' },
  target: { kind: 'none' },
  phases: [['wind', GRAB.wind], ['pull', GRAB.maxT], ['tail', 0.1]],
  commitAt: 'wind', resolveAt: { phase: 'pull', at: 0 },
  cancelOn: ['stun', 'dead'],
  window: { dur: GRAB.openWindow, reasons: [GRAB.none] },   // (request 14 F-D: a reactive window - core/ability.js stepWatch)
  copy: { ok: true, why: 'works alone off the ball', followups: 'none' },
  check(ctx) {
    const pl = playOf(ctx.layer);
    if (!pl) return NEEDS_PLAY;
    if (!grabbable(ctx.p, ctx.engine, pl)) return GRAB.none;
    return slotBusy(ctx);
  },
  start(ctx) {
    const p = ctx.p, D = ctx.data, b = grabbable(p, ctx.engine, playOf(ctx.layer));
    D.eid = eidOf(ctx, 'grab');
    occupy(ctx, [['wind', GRAB.wind]], { move: 'locked' });
    if (b) faceBody(p, Math.atan2(b.y - p.pos.y, b.x - p.pos.x));
    ctx.emit('perfection:grab', { stage: 'reach', at: at(p), ball: b ? { x: b.x, y: b.y, z: b.z || 0 } : null, eid: D.eid });
  },
  resolve(ctx) {
    const p = ctx.p, D = ctx.data, pl = playOf(ctx.layer);
    release(ctx, 'pull');
    const b = grabbable(p, ctx.engine, pl, GRAB.r + 3);
    if (!b) { ctx.emit('perfection:grab', { stage: 'miss', at: at(p), eid: D.eid }); return { ok: false, reason: 'gone' }; }
    D.b = b; D.t0 = ctx.layer.now();
    pl.ball.reserve(p, GRAB.maxT + 0.25);
    ctx.emit('perfection:grab', { stage: 'pull', at: { x: b.x, y: b.y, z: b.z || 0 }, eid: D.eid });
    return { ok: true };
  },
  step(ctx) {
    const p = ctx.p, D = ctx.data, pl = playOf(ctx.layer), E = ctx.engine;
    if (ctx.phase !== 'pull' || !D.b || D.done) return;
    const b = D.b;
    if (p.ball) { D.done = 'caught'; ctx.emit('perfection:grab', { stage: 'caught', at: at(p), eid: D.eid }); ctx.next(); return; }
    if (b.heldBy || !E.gameBalls().includes(b)) { D.done = 'lost'; ctx.emit('perfection:grab', { stage: 'lost', at: at(p), eid: D.eid }); ctx.next(); return; }
    const F = lookDir(p), H = { x: p.pos.x + F.x * 0.8, y: p.pos.y + F.y * 0.8, z: (p.z || 0) + GRAB.handZ };
    const dx = H.x - b.x, dy = H.y - b.y, dz = H.z - (b.z || 0), d = Math.hypot(dx, dy, dz);
    const left = GRAB.maxT - (ctx.layer.now() - D.t0);
    if (d <= GRAB.snap || left <= 1 / 60) {
      const r = pl.ball.transfer(b, p, 'pull');
      D.done = r?.ok ? 'caught' : 'refused';
      ctx.emit('perfection:grab', { stage: D.done, at: at(p), why: r?.reason ?? null, eid: D.eid });
      ctx.next();
      return;
    }
    // the pull: the real ball steered at his hands (it visibly flies in), never faster than GRAB.speed
    const v = Math.min(GRAB.speed, d / Math.max(1 / 60, left * 0.85));
    b.vx = (dx / d) * v; b.vy = (dy / d) * v; b.vz = (dz / d) * v + G / 120;
  },
  end(ctx) {
    const pl = playOf(ctx.layer), R = pl?.ball.state().reserved;
    if (R && R.who === ctx.p) pl.ball.unreserve();
  },
});

// ================================================================ V (no ball): PERFECT DEFENSE
// the enemy shot balls still rising (a contest candidate after they leave the hand), for the volume
function risingShots(p, E) {
  const out = [];
  for (const b of E.gameBalls()) {
    if (b.heldBy || !b.shot || b.shot.judged || !(b.vz > 0)) continue;
    const by = b.shot.by || b.by;
    if (by && !E.sameTeam(by, p)) out.push({ ball: b, by, kind: 'shot', held: false });
  }
  return out;
}
// what he can answer right now: a pump fake (a steal), a shot / finish in its rise (the contest), a rising enemy shot
function defenseRead(p, E, pl) {
  let best = null, bd = DEF.r;
  for (const q of E.opponentsOf(p)) {
    if (!E.inPlay(q) || q.down) continue;
    const d = D2(q.pos, p.pos); if (d > bd) continue;
    if (q.ball && pl.actions.is(q, ACT.PUMP_FAKE)) { best = { q, kind: 'fake' }; bd = d; continue; }
    let info = null;
    try { info = pl.shoot.blockableNow(q) || null; } catch { info = null; }
    if (info) { best = { q, kind: info.kind || 'shot', held: !!info.held }; bd = d; }
  }
  if (best) return best;
  for (const c of risingShots(p, E)) { const d = D2(c.ball, p.pos); if (d <= DEF.r) return { q: c.by, kind: 'air', ball: c.ball }; }
  return null;
}
registerAbility({
  id: 'perfection.perfectDefense', name: 'PERFECT DEFENSE', kind: 'base', cooldown: DEF.cooldown, icon: ICONS.perfectDefense,
  ai: { cat: 'block', risk: 0.3, dist: DEF.r },
  desc: 'Off the ball: a stance - the enemy who shoots in range gets you teleported in front of him for a contest; a pump fake is stolen. Nobody shoots: Ability Missed.',
  requires: { ball: 'none' },
  target: { kind: 'none' },
  phases: [['watch', DEF.window], ['strike', DEF.hold], ['miss', DEF.missLock]],
  commitAt: 'watch', resolveAt: { phase: 'strike', at: 0 },
  cancelOn: ['stun', 'dead'],
  copy: { ok: true, why: 'a stance that works alone', followups: 'none' },
  check(ctx) { return playOf(ctx.layer) ? slotBusy(ctx) : NEEDS_PLAY; },
  start(ctx) {
    const p = ctx.p, D = ctx.data;
    D.eid = eidOf(ctx, 'def');
    ctx.emit('perfection:def', { stage: 'stance', at: at(p), toast: DEF.toast, eid: D.eid });
  },
  resolve(ctx) {
    const p = ctx.p, D = ctx.data, E = ctx.engine, pl = playOf(ctx.layer);
    const H = D.hit;
    if (!H || !E.inPlay(H.q) || H.q.down) {
      D.missed = true;
      occupy(ctx, [['miss', DEF.missLock]], { move: 'locked' });
      ctx.emit('perfection:def', { stage: 'missed', at: at(p), eid: D.eid });
      return { ok: false, reason: 'missed' };
    }
    const q = H.q, from = at(p);
    // the teleport: in front of him, between him and the rim he attacks (inside the court)
    const c = rimOfP(q, E), u = c ? unit(c.x - q.pos.x, c.y - q.pos.y) : lookDir(q);
    const T = E.clampToBounds(q.pos.x + u.x * DEF.gap, q.pos.y + u.y * DEF.gap, 1.2);
    const spot = H.kind === 'air' && H.ball ? E.clampToBounds(H.ball.x + (H.ball.vx || 0) * 0.12, H.ball.y + (H.ball.vy || 0) * 0.12, 1.2) : T;
    ghost(ctx, from);
    E.blink(p, spot.x, spot.y, { stop: true, face: Math.atan2(q.pos.y - spot.y, q.pos.x - spot.x) });
    faceBody(p, Math.atan2(q.pos.y - spot.y, q.pos.x - spot.x));
    ctx.emit('perfection:def', { stage: 'teleport', at: at(p), from, victim: q, kind: H.kind, eid: D.eid });
    if (H.kind === 'fake') {
      // the documented pump-fake answer: a steal through the fake's i-frames (dribble frames and PROT.BALL still hold)
      const r = pl.steal.resolveAbility(p, q, { pierce: [PROT_KIND.IFRAME] });
      ctx.emit('perfection:def', { stage: r.ok ? 'steal' : 'refused', at: at(q), victim: q, why: r.reason ?? null, eid: D.eid });
      return { ok: !!r.ok, reason: r.ok ? null : r.reason || 'protected', result: { steal: !!r.ok } };
    }
    // the contest: an ability block volume around him where he landed; every protection (PROT.BLOCK_ABILITY, PROT.BALL,
    // unblockable 'all') is the block system's own rule
    airborne(p, 7);
    const now = () => ctx.layer.now();
    D.offVol = pl.block.addVolume(p, (pp) => ({ x: pp.pos.x, y: pp.pos.y, r: DEF.blockR, z0: 0, z1: (pp.z || 0) + DEF.blockZ }), { until: now() + DEF.hold, source: ctx.ab.id, ability: true, once: true, filter: (cand) => !!cand.by && !E.sameTeam(cand.by, p), sides: false });
    D.offSrc = pl.block.addSource(() => risingShots(p, E));
    D.offEv = ctx.bus.on(EV.BLOCK, (e) => { if (e.who === p && e.source === ctx.ab.id && !D.blocked) { D.blocked = true; ctx.emit('perfection:def', { stage: 'block', at: e.at || at(p), victim: e.shooter || q, eid: D.eid }); } });
    ctx.onEnd(() => { D.offVol?.(); D.offSrc?.(); D.offEv?.(); });
    return { ok: true, result: { victim: q.name, kind: H.kind } };
  },
  step(ctx) {
    const p = ctx.p, D = ctx.data;
    if (ctx.phase === 'watch' && !D.hit) { const h = defenseRead(p, ctx.engine, playOf(ctx.layer)); if (h) { D.hit = h; ctx.next(); } return; }
    if (ctx.phase === 'strike' && (D.missed || D.blocked)) ctx.next();
  },
  enter: {
    miss(ctx) {
      const D = ctx.data;
      D.offVol?.(); D.offSrc?.(); D.offVol = D.offSrc = null;
      if (!D.missed) { if (!D.blocked && D.hit && D.hit.kind !== 'fake') ctx.emit('perfection:def', { stage: 'contest', at: at(ctx.p), eid: D.eid }); ctx.next(); }
    },
  },
});

// ================================================================ awakened C (no ball): UNWILLING RUN -> ASSIST
// the run's shared state (the follow-up reads it): p.anime.perfectionUnw = { R, q, thrown, caught }
const unwOf = (p) => p?.anime?.perfectionUnw || null;
function assist(ctx, S, why) {
  const pl = playOf(ctx.layer), q = S.q, p = S.p;
  if (S.thrown || !S.R || S.R.state !== 'live' || !q.ball) { ctx.layer.bus.emit('perfection:unw', { who: p, stage: 'nopass', at: at(q), why: S.thrown ? 'thrown' : !q.ball ? 'no ball' : `R ${S.R?.state}`, eid: S.eid }); return false; }
  const r = S.R.throw(q, { to: p, any: true, category: PASS_CAT.PROTECTED, speed: UNW.passSpeed, style: 'bullet' });
  if (!r?.ok) { ctx.layer.bus.emit('perfection:unw', { who: p, stage: 'nopass', at: at(q), why: r?.reason ?? 'throw', eid: S.eid }); return false; }
  S.R.releaseBall();
  S.thrown = why;
  ctx.layer.bus.emit('perfection:unw', { who: p, stage: 'assist', at: at(q), victim: q, by: why, eid: S.eid });
  return true;
}
registerAbility({
  id: 'perfection.unwillingRun', name: 'UNWILLING RUN', kind: 'awakened', cooldown: 0, uses: UNW.uses, icon: ICONS.unwillingRun,
  ai: { cat: 'steal', risk: 0.1, dist: UNW.r },
  desc: 'Once per Awakening, off the ball: the enemy carrier runs beside you against his will. Press again (or wait) and he passes it to you.',
  requires: { ball: 'any', awakened: true },
  target: { kind: 'none' },
  phases: [['wind', UNW.wind], ['run', UNW.run], ['after', UNW.after + 0.8]],
  commitAt: 'wind', resolveAt: { phase: 'run', at: 0 },
  cancelOn: ['stun', 'dead'],
  followups: { ok: 'perfection.unwillingAssist' }, followupWindow: UNW.run,
  freeFrom: 'run',          // (the run no longer holds him: he moves, and presses the Assist)
  interruptible: false,
  copy: { ok: false, why: "an awakened one-use move (Perfection's Awakening)" },
  check(ctx) {
    const p = ctx.p;
    if (!playOf(ctx.layer)) return NEEDS_PLAY;
    if (p.ball) return UNW.noBall;
    if (!holderNear(p, ctx.engine, UNW.r)) return UNW.none;
    return slotBusy(ctx);
  },
  start(ctx) {
    const p = ctx.p, D = ctx.data;
    D.eid = eidOf(ctx, 'unw');
    D.q = holderNear(p, ctx.engine, UNW.r);
    occupy(ctx, [['wind', UNW.wind]], { move: 'locked' });
    if (D.q) faceBody(p, Math.atan2(D.q.pos.y - p.pos.y, D.q.pos.x - p.pos.x));
    ctx.emit('perfection:unw', { stage: 'target', at: at(p), victim: D.q, eid: D.eid });
  },
  resolve(ctx) {
    const p = ctx.p, D = ctx.data, E = ctx.engine, pl = playOf(ctx.layer), q = D.q;
    release(ctx, 'run');
    if (!q || !q.ball || !E.inPlay(q) || q.down || D2(q.pos, p.pos) > UNW.r + 4) { ctx.emit('perfection:unw', { stage: 'none', at: at(p), eid: D.eid }); return { ok: false, reason: 'got away' }; }
    // the forced action: the carrier and the ball reserved as one transaction (nobody else may take it, he may start
    // nothing of his own); his input steered beside Perfection; every end (stun, leave, dead ball, score, the cap, the
    // ability's end) gives him his own control back
    const t = pl.reserve.take({ by: p, who: [q], ball: true, kind: ctx.ab.id, dur: UNW.run + 1, allow: [ACT.DRIBBLE], allowAbilities: ['perfection.unwillingAssist'] });
    if (!t.ok) { ctx.emit('perfection:unw', { stage: 'refused', at: at(q), why: t.reason, eid: D.eid }); return { ok: false, reason: t.reason || 'reserved' }; }
    const R = D.R = t.R;
    const S = { p, q, R, eid: D.eid, thrown: null, caught: false, side: 1 };
    const F0 = toRim(p, E), Sx = perp(F0);
    S.side = Math.sign((q.pos.x - p.pos.x) * Sx.x + (q.pos.y - p.pos.y) * Sx.y) || 1;
    if (p.anime) p.anime.perfectionUnw = S;
    // (a fresh input, never the controller's own spread in: an idle controller's speed 0 would hold him still)
    R.steer(q, (qq) => {
      if (S.thrown) return { dir: { x: 0, y: 0 }, moves: [], arrows: [], sprint: false };
      const v = p.vel || { x: 0, y: 0 }, sp = Math.hypot(v.x, v.y), F = sp > 2 ? unit(v.x, v.y) : toRim(p, E), Sd = perp(F);
      const spot = E.clampToBounds(p.pos.x + Sd.x * S.side * UNW.side + F.x * 0.8, p.pos.y + Sd.y * S.side * UNW.side + F.y * 0.8, 1.5);
      const dx = spot.x - qq.pos.x, dy = spot.y - qq.pos.y, l = Math.hypot(dx, dy);
      return { dir: l > 0.7 ? { x: dx / l, y: dy / l } : { x: 0, y: 0 }, sprint: l > 2, moves: [], arrows: [] };
    });
    ctx.onEnd(() => { if (R.state === 'live') R.end('ability end'); if (p.anime?.perfectionUnw === S) p.anime.perfectionUnw = null; });
    ctx.emit('perfection:unw', { stage: 'run', at: at(q), victim: q, eid: D.eid });
    return { ok: true, result: { victim: q.name } };
  },
  step(ctx) {
    const p = ctx.p, D = ctx.data, S = unwOf(p), E = ctx.engine;
    if (!S || !D.R) { if (ctx.phase !== 'wind') ctx.next(); return; }
    // the pass is his: an enemy's pass to him is an interception to the pass system (a protected pass refuses it), so
    // the arrival is claimed here, through the reservation that threw it
    if (!S.caught && S.thrown && !p.ball && S.R.state === 'live') {
      const pl = playOf(ctx.layer), F = pl.ball.flight(), b = F?.ball;
      if (b && F.by === S.q && Math.hypot(b.x - p.pos.x, b.y - p.pos.y) <= UNW.catchR && Math.abs((b.z || 0) - ((p.z || 0) + 3.4)) <= 3) S.R.transfer(b, p, 'catch', { flight: F });
    }
    if (!S.caught && S.thrown && p.ball) {
      S.caught = true;
      if (S.R.state === 'live') S.R.end('caught');
      // the uncontested part: he stays held a moment (a bounded freeze; he recovers by himself)
      if (E.inPlay(S.q) && !S.q.down) E.freeze(S.q, UNW.after, { by: p, source: ctx.ab.id, id: STATUS.held, name: 'UNWILLING' });
      ctx.emit('perfection:unw', { stage: 'caught', at: at(p), victim: S.q, eid: D.eid });
    }
    if (ctx.phase === 'run') {
      if (S.R.state !== 'live' && !S.thrown) { ctx.emit('perfection:unw', { stage: 'broken', at: at(p), why: S.R.why, eid: D.eid }); ctx.next(); return; }
      if (S.thrown) ctx.next();
      return;
    }
    if (ctx.phase === 'after' && (S.caught || (S.thrown && !playOf(ctx.layer).ball.flight() && !p.ball && ctx.phaseT > 0.5) || (!S.thrown && S.R.state !== 'live'))) ctx.next();
  },
  enter: {
    // the run is over without the second press: he passes it now
    after(ctx) { const S = unwOf(ctx.p); if (S && !S.thrown) assist(ctx, S, 'time'); },
  },
  end(ctx) { const D = ctx.data; if (D.R && D.R.state === 'live') D.R.end('ability end'); if (ctx.p.anime?.perfectionUnw?.R === D.R) ctx.p.anime.perfectionUnw = null; },
});
registerAbility({
  id: 'perfection.unwillingAssist', name: 'UNWILLING ASSIST', kind: 'followup', cooldown: 0, icon: ICONS.unwillingAssist,
  ai: { cat: 'pass', risk: 0.05 },
  desc: 'During Unwilling Run: the carrier passes you the ball and stays held - the uncontested score.',
  requires: { ball: 'none' },
  target: { kind: 'none' },
  phases: [['pass', 0.08]],
  commitAt: 'pass', resolveAt: { phase: 'pass', at: 0 },
  cancelOn: ['dead'],
  copy: { ok: false, why: "Unwilling Run's follow-up" },
  check(ctx) {
    if (!playOf(ctx.layer)) return NEEDS_PLAY;
    const S = unwOf(ctx.p);
    return S && S.R?.state === 'live' && !S.thrown && S.q.ball ? null : UNW.none;
  },
  resolve(ctx) { const S = unwOf(ctx.p); return S && assist(ctx, S, 'press') ? { ok: true } : { ok: false, reason: 'no pass' }; },
});

// ================================================================ awakened B (ball): PERFECT SELF ALLEY
const THROW_AFTER = 0.15;   // s after the rim (the dunk's own impact lands inside it)
registerAbility({
  id: 'perfection.selfAlley', name: 'PERFECT SELF ALLEY', kind: 'awakened', cooldown: 0, uses: ALLEY.uses, icon: ICONS.selfAlley,
  ai: { cat: 'finish', risk: 0.05, dist: ALLEY.maxD },
  desc: 'Once per Awakening, with the ball: you reappear under the rim, toss it up, rise, catch it and dunk over the defender - three points.',
  requires: { ball: 'own', awakened: true, airborne: false },
  target: { kind: 'none' },
  phases: [['gather', ALLEY.gather], ['blink', 0.12], ['toss', ALLEY.window], ['slam', 2.6]],
  commitAt: 'gather', resolveAt: { phase: 'blink', at: 0 },
  cancelOn: ['dead'],
  whiff: 'refund',
  interruptible: false,
  copy: { ok: false, why: "an awakened one-use cutscene (Perfection's Awakening)" },
  check(ctx) {
    const p = ctx.p;
    if (!playOf(ctx.layer)) return NEEDS_PLAY;
    if (moveBusy(p)) return 'busy';
    if (rimDist(p, ctx.engine) > ALLEY.maxD) return ALLEY.far;
    return notCleared(ctx) || slotBusy(ctx);
  },
  start(ctx) {
    const p = ctx.p, D = ctx.data, E = ctx.engine;
    D.eid = eidOf(ctx, 'alley');
    occupy(ctx, [['gather', ALLEY.gather], ['blink', 0.12]], { protect: PLAY.alley, move: 'locked' });
    D.q = opponentInFront(p, E, toRim(p, E), { range: 18, cone: 1.2 })?.q || nearestOpponent(p, E, 18)?.q || null;
    faceBody(p, ang(toRim(p, E)));
    ctx.emit('perfection:alley', { stage: 'gather', at: at(p), victim: D.q, eid: D.eid });
  },
  resolve(ctx) {
    const p = ctx.p, D = ctx.data, E = ctx.engine;
    if (!p.ball) return { ok: false, reason: 'ball lost' };
    const F = toRim(p, E), c = rimOfP(p, E), from = at(p);
    const L0 = E.clampToBounds(c.x - F.x * ALLEY.launch, c.y - F.y * ALLEY.launch, 1.5);
    ghost(ctx, from);
    E.blink(p, L0.x, L0.y, { stop: true, face: ang(F) });
    faceBody(p, ang(F));
    scoreBound(ctx, 'alley', ALLEY.pts);
    // the defender reacts: thrown at the slam (heavy, controlled knockback). The dunk's own impact may throw him a
    // moment after the rim: so the throw is decided THROW_AFTER later - one throw, never two
    const off = ctx.bus.on(FINISH_EV.RIM, (e) => { if (e.who === p && D.rimT == null) D.rimT = ctx.layer.now(); });
    const offR = ctx.bus.on('play:ragdoll.start', (e) => { if (D.q && e.who === D.q && D.rimT != null && !D.thrown) { D.thrown = 'dunk'; ctx.emit('perfection:alley', { stage: 'thrown', at: at(D.q), victim: D.q, ok: true, by: 'dunk', eid: D.eid }); } });
    ctx.onEnd(off); ctx.onEnd(offR);
    ctx.emit('perfection:alley', { stage: 'blink', at: at(p), from, eid: D.eid });
    return { ok: true };
  },
  enter: {
    toss(ctx) {
      const p = ctx.p, D = ctx.data, E = ctx.engine, pl = playOf(ctx.layer);
      release(ctx, 'toss');
      if (!p.ball) { D.missed = 'ball lost'; return; }
      const F = toRim(p, E), z0 = p.ball.z ?? 4, vz = Math.sqrt(2 * G * Math.max(2, ALLEY.apex - z0));
      const tc = (vz + Math.sqrt(Math.max(0, vz * vz - 2 * G * (ALLEY.catchZ - z0)))) / G;
      const lead = 1.6 / tc;
      const S = pl.aerial.selfPass(p, { vel: { vx: F.x * lead, vy: F.y * lead, vz }, kind: ctx.ab.id, source: ctx.ab.id, window: ALLEY.window,
        catch: { zMin: 2.5, zMax: 11.5, r: 3.2, window: ALLEY.window, delay: 0.25, descending: true },
        allow: [ACT.DUNK, ACT.LAYUP, ACT.JUMP], allowAbilities: [ctx.ab.id],
        onCatch: (e) => {
          if (ctx.run.done) return;
          D.caught = true; D.rise?.stop?.('caught');
          const r = pl.finish.alleyOop(p, { ability: true, kind: 'dunk', args: { force: true } });
          D.dunk = !!(r?.ok || r?.buffered);
          ctx.emit('perfection:alley', { stage: 'catch', at: { x: e.at.x, y: e.at.y, z: r2(e.at.z) }, dunk: D.dunk, eid: D.eid });
          if (ctx.phase === 'toss') ctx.next();
        },
        onMiss: (why) => { D.missed = why; D.T?.cancel?.('missed'); ctx.emit('perfection:alley', { stage: 'miss', why, at: at(p), eid: D.eid }); },
      });
      if (!S?.ok) { D.missed = S?.reason || 'no toss'; D.T?.cancel?.('no toss'); return; }
      D.t0 = ctx.layer.now(); D.tLaunch = D.t0 + Math.max(0.1, tc - Math.sqrt((2 * ALLEY.rise) / G));
      D.spot = { x: p.pos.x + F.x * 1.6, y: p.pos.y + F.y * 1.6 };
      ctx.emit('perfection:alley', { stage: 'toss', at: at(p), eid: D.eid });
    },
  },
  step(ctx) {
    const p = ctx.p, D = ctx.data, pl = playOf(ctx.layer);
    if (ctx.phase === 'toss') {
      if (D.missed) { ctx.next(); return; }
      if (!D.rose && ctx.layer.now() >= D.tLaunch - 1e-9 && p.grounded !== false) {
        D.rose = true;
        D.rise = pl.aerial.rise(p, { height: ALLEY.rise, toward: D.spot, speed: 5, source: ctx.ab.id });
        ctx.emit('perfection:alley', { stage: 'rise', at: at(p), eid: D.eid });
      }
      return;
    }
    if (ctx.phase === 'slam') {
      sayScore(ctx, 'alley');
      if (D.rimT != null && !D.thrown && ctx.layer.now() >= D.rimT + THROW_AFTER - 1e-9) {
        const q = D.q, E = ctx.engine, c = rimOfP(p, E);
        D.thrown = 'alley';
        if (q && E.inPlay(q) && !q.down && !(pl.ragdoll?.active?.() || []).includes(q)) {
          const u = unit(q.pos.x - c.x, q.pos.y - c.y);
          const h = pl.ragdoll?.hit?.(q, { by: p, tier: 'ultimate', dir: u, to: throwTo(E, q, u, ALLEY.knock), dur: ALLEY.knockDur, seed: q.seed });
          ctx.emit('perfection:alley', { stage: 'thrown', at: at(q), victim: q, dir: u, ok: !!h?.ok, eid: D.eid });
        }
      }
      const thrownDone = !!D.thrown || D.rimT == null || !D.q;
      if (D.missed || !D.dunk || (D.T && D.T.state !== 'open' && thrownDone) || (D.said && thrownDone)) ctx.next();
    }
  },
  end(ctx) { ctx.data.rise?.stop?.('end'); },
});

// ================================================================ Zone: EVOLVED
const evo = (p) => p?.anime?.perfectionEvolved || null;
registerZone({
  id: 'perfection.evolved', name: 'EVOLVED', style: ID, dur: EVOLVED.dur,
  blurb: 'An extra dribble, more speed, a bigger block window - and after a block you teleport to the ball.',
  components: [
    { id: 'dribble', kind: 'general', tag: 'handle', text: '+1 dribble charge' },
    { id: 'speed', kind: 'general', tag: 'move', text: 'Faster' },
    { id: 'block', kind: 'general', tag: 'defense', text: 'Bigger block window; teleport to the ball after a block' },
  ],
  start(ctx) {
    const p = ctx.p, L = ctx.layer;
    ctx.apply(p, { id: STATUS.zone, name: 'EVOLVED', cat: 'buff', family: STATUS.zone, show: false, dur: ctx.left,
      caps: { 'pp.dribble.charges': { add: EVOLVED.charges }, runSpeed: { mul: EVOLVED.speed }, 'pp.move.run': { mul: EVOLVED.speed }, 'pp.move.ballRun': { mul: EVOLVED.speed }, 'pp.block.active.to': { mul: EVOLVED.blockTo } } });
    // the post-block teleport: only a block HE made (any block of his), done on the zone's own step (outside the block
    // pass); to the ball, never into possession (he still has to collect it)
    const off = L.bus.on(EV.BLOCK, (e) => { if (e.who === p && p.anime?.perfectionEvolved) p.anime.perfectionEvolved.pending = true; });
    if (p.anime) p.anime.perfectionEvolved = { off, pending: false };
    L.bus.emit('perfection:zone', { who: p, stage: 'on', zone: 'perfection.evolved', at: at(p) });
  },
  step(ctx) {
    const p = ctx.p, S = evo(p), pl = playOf(ctx.layer), E = ctx.layer.engine;
    if (!S?.pending || !pl) return;
    const st = pl.ball.state(), b = st.ball;
    if (st.holder || !b || b.heldBy || p.ball || p.down) { if (st.holder || p.ball) S.pending = false; return; }
    if (p.grounded === false) return;          // (he lands first: a blink is a floor move)
    S.pending = false;
    const from = at(p), u = unit(p.pos.x - b.x, p.pos.y - b.y), T = E.clampToBounds(b.x + u.x * EVOLVED.near, b.y + u.y * EVOLVED.near, 1.2);
    E.blink(p, T.x, T.y, { stop: true, face: Math.atan2(b.y - T.y, b.x - T.x) });
    ctx.layer.bus.emit('perfection:zone', { who: p, stage: 'teleport', from, at: at(p), zone: 'perfection.evolved' });
  },
  end(ctx) {
    const p = ctx.p;
    evo(p)?.off?.();
    if (p.anime) p.anime.perfectionEvolved = null;
    ctx.layer.status.remove(p, STATUS.zone, 'zone end');
    ctx.layer.bus.emit('perfection:zone', { who: p, stage: 'off', zone: 'perfection.evolved', at: at(p) });
  },
});

// ================================================================ the Style
registerStyle({
  id: ID, name: 'PERFECTION', title: 'Truly Evolved to Perfection', rarity: 'limited', limited: true, version: 'V2',
  desc: 'Controlled overwhelming superiority (Basketball: Zero Perfection V2). "Allow me to show you what perfection truly looks like."',
  blurb: 'Perfect Dribble into Perfect Move or Slam; the Perfect Shot; Instant Grab; Perfect Defense; awakened, the opponent runs for you.',
  palette: PALETTE,
  passive: null,
  slots: { a1: { onBall: 'perfection.perfectDribble', offBall: 'perfection.instantGrab' }, a2: { onBall: 'perfection.perfectShot', offBall: 'perfection.perfectDefense' } },
  moves: [['C', 'PERFECT DRIBBLE (ball) / INSTANT GRAB (no ball)'], ['V', 'THE PERFECT SHOT (ball) / PERFECT DEFENSE (no ball)'], ['C / V', 'PERFECT MOVE / PERFECT SLAM (after Perfect Dribble)'], ['G', AWAKEN.name], ['C', 'UNWILLING RUN -> ASSIST (awakened, no ball)'], ['B', 'PERFECT SELF ALLEY (awakened)'], ['T', 'EVOLVED']],
  zoneInfo: [{ id: 'perfection.evolved', name: 'EVOLVED', blurb: 'Extra dribble, speed, a bigger block window, a teleport to the ball after a block.' }],
  zones: ['perfection.evolved'],
  awakening: {
    id: 'perfection.awaken', name: AWAKEN.name, requires: { ball: 'none' }, dur: AWAKEN.dur, endOnSpent: AWAKEN.endOnSpent,
    slots: { a1: { onBall: 'perfection.perfectDribble', offBall: 'perfection.unwillingRun' }, a2: { onBall: 'perfection.perfectShot', offBall: 'perfection.perfectDefense' }, a3: 'perfection.selfAlley' },
    cine: AWAKEN.cine, hold: AWAKEN.hold,
    start(ctx) { ctx.emit('perfection:awaken', { stage: 'start', at: at(ctx.p) }); },
    end(ctx, why) { ctx.emit('perfection:awaken', { stage: 'end', at: at(ctx.p), why }); },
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
