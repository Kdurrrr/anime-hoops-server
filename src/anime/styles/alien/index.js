// ALIEN - Basketball: Zero's Alien (request 13 section 11; docs/anime/alien.md; evidence
// docs/research/bbz-styles4-alien.md). Gameplay only: registers the Style, its abilities, its Zone and its live
// Awakening on import, headless-safe (no DOM, no canvas). install(anime) loads the presentation on the page.
//
//   passive       SUPERNATURAL       a REAL taller body (play.forms body proportions: height, wingspan, hands; the
//                                    shoulders / hips / feet / weight kept, so the collision footprint is the same):
//                                    release height, reach and block volume follow from the body, never a hitbox
//   C  (on ball)  alien.dribble      ALIEN DRIBBLE: a small dribble he steers; close defenders in front are briefly
//                                    stunned; C becomes ALIEN SHIFT (two uses)
//   C  (override) alien.shift        ALIEN SHIFT: a sideways shift with the ball truly LOOSE for a moment (anybody can
//                                    take it); he steps into it and recovers it if nobody did; close defenders stunned
//   V  (on ball)  alien.dominance    DOMINANCE: the defender in front is pinned to him while he backs him down toward
//                                    the rim; then C LAYUP / V HOT STEP for a moment
//   C / V         alien.domLayup / alien.hotStep   the slow approach and the fast layup / two hops and the dunk
//                                    (ordinary blocks refused)
//   V  (off ball) alien.reach        THE REACH: a real defensive dome around him for 10 s: shots, layups and dunks of
//                                    shooters inside it are blocked loose; pump-fake passes inside it are knocked away
//   G             OUT OF THIS WORLD  the Awakening (no possession; the live cinematic alien.outOfThisWorld)
//   C  (awakened) alien.alley        ALLEY (once): the long leap from the arc; a teammate with the ball throws it up
//                                    (a reservation and a real pass); with the ball himself, the solo leap. The dunk
//   B  (awakened) alien.poster       POSTER (once): on the opponent's side with the ball: the drive and the rise over
//                                    the defender in his way (none: over nobody) - the dunk, the defender put down
//   T             alien.extraterrestrial  EXTRATERRESTRIAL: block reach and time, steal range, jump, shooting range
// Every outcome is decided here in sim code; every one emits 'alien:*' bus events with exact positions; fx / sfx /
// cine / live only draw them. No randomness: every move is geometry and timing. Sim time only.
import { registerStyle, registerZone } from '../../core/style.js';
import { registerAbility } from '../../core/ability.js';
import { ACT, EV, PROT, PROT_KIND, PASS_CAT } from '../../play/contracts.js';
import { SHOOT_EV, faceBody } from '../../play/shoot.js';
import { FINISH_EV } from '../../play/finish.js';
import { registerAttack, GUARD_CATS } from '../../play/guard.js';
import { registerLiveScript } from '../../live/scripts/index.js';
import { G } from '../../../mathx.js';
import { ID, PALETTE, SUPER, DRIBBLE, SHIFT, DOM, DLAYUP, HOTSTEP, REACH, AWAKEN, ALLEY, POSTER, ZONE } from './config.js';
import { playOf, slotId, slotBusy, occupy, release, globalCooldown } from './play.js';
import { unit, D2, rimOf, rimDist } from './court.js';
import { dribbleVictims, domSpot, domVictim, layupSpot, hotStepSpot, alleySpot, posterSpot, posterVictim, insideReach } from './targets.js';
import { ICONS } from './icons.js';
import { AI } from './ai.js';
import LIVE, { ULT_KIT } from './live.js';

const at = (p) => ({ x: p.pos.x, y: p.pos.y, z: p.z || 0 });
const bat = (b) => ({ x: b.x, y: b.y, z: b.z });
const NEED_PLAY = 'needs the play layer';
const now = (ctx) => ctx.layer.now();
const eidOf = (ctx, move) => `alien.${move}@${ctx.p.anime?.key ?? ctx.p.name}@${Math.round(ctx.layer.now() * 120)}`;
const isHuman = (ctx) => { const pl = playOf(ctx.layer); return pl ? !!pl.input?.isHuman?.(ctx.p) : !!ctx.p.isPlayer; };
function stickOf(ctx) { const g = ctx.layer.gate, d = g?.stick ? g.stick(ctx.p) : g?.rawInput?.(ctx.p)?.dir; return d && Math.hypot(d.x, d.y) > 0.1 ? unit(d.x, d.y) : null; }
const refreshMods = (pl, p) => { try { pl?.mods?.refresh?.(p); } catch { /* (no mods) */ } };
function on(ctx, type, fn) { const off = ctx.bus.on(type, fn); ctx.onEnd(off); return off; }
const ang = (v) => Math.atan2(v.y, v.x);
const toRim = (p, E) => { const c = rimOf(E.attackHoop(p)); return unit(c.x - p.pos.x, c.y - p.pos.y); };

registerAttack('alien.dribble', { family: 'stun', against: [GUARD_CATS.CONTROL, PROT.CINE] });
registerAttack('alien.shift', { family: 'stun', against: [GUARD_CATS.CONTROL, PROT.CINE] });
registerAttack('alien.dominance', { family: 'displace', against: [GUARD_CATS.DISPLACE, GUARD_CATS.CONTROL, PROT.CINE] });
registerAttack('alien.poster', { family: 'knock', against: [GUARD_CATS.DISPLACE, PROT.CINE] });
const guardOpen = (pl, q, id, p) => { const g = pl.guard?.check?.(q, id, { attacker: p }); return !g || g.out === 'open'; };

// a score that may come after the run is over: one 'score' event, then it lets go
function scoreLater(ctx, type, eid, maxT = 4) {
  const p = ctx.p, bus = ctx.bus;
  let done = false;
  const off = bus.on(SHOOT_EV.SCORED, (e) => {
    if (done || (e.who || e.rec?.by) !== p) return;
    done = true; off();
    ctx.layer.bus.emit(type, { who: p, stage: 'score', at: at(p), points: e.rec?.matchPts ?? e.rec?.pts ?? null, eid });
  });
  ctx.engine.after(maxT, () => { if (!done) { done = true; off(); } });
}
function stopLeg(ctx, why) { const h = ctx.data.leg; ctx.data.leg = null; if (h && !h.done) h.stop?.(why); }
// a body move (with the ball if he has it), clamped to the court
function move(ctx, to, dur, face, { carry = true, margin = 1.2 } = {}) {
  const p = ctx.p, pl = playOf(ctx.layer), E = ctx.engine;
  const c = E.clampToBounds(to.x, to.y, margin), d = D2(c, p.pos);
  stopLeg(ctx, 'move');
  if (d < 0.12) return c;
  const r = pl.move.dash(p, { to: c, speed: d / dur, ...(carry && p.ball ? { ball: 'carry' } : {}), face, plant: true, act: slotId(ctx.ab.id) });
  ctx.data.leg = r?.ok ? r.handle : null;
  return c;
}
function stunNear(ctx, list, dur, id) {
  const p = ctx.p, pl = playOf(ctx.layer), out = [];
  for (const q of list) if (guardOpen(pl, q, id, p)) { ctx.engine.stun(q, dur, { by: p, source: id, name: 'STUNNED' }); out.push(q); }
  return out;
}
const aimDir = (ctx, dflt) => (isHuman(ctx) ? stickOf(ctx) : null) || (ctx.intent?.dir && (ctx.intent.dir.x || ctx.intent.dir.y) ? unit(ctx.intent.dir.x, ctx.intent.dir.y) : null) || dflt;

// ================================================================ passive: SUPERNATURAL (a real, taller body)
// The body: the athlete's own measurements, taller and longer-armed; shoulders, hips, feet and weight pinned to what
// they were (the schema derives some of them from height - pinned, the footprint never grows). Kept by a play-layer
// step on every Alien wearer (equip, a match's end or a reset that clears forms: it is put back; unequip: removed).
export function supernaturalBody(p) {
  const d = p.d, A = p.ath?.profile?.attrs || {};
  if (!d?.H) return null;
  const H = d.H * 12, span = A.wingspanIn ?? (d.armLen + d.shoulderHalf) * 24;
  return {
    heightIn: Math.min(SUPER.maxHeightIn, H * SUPER.height),
    wingspanIn: Math.min(SUPER.maxWingspanIn, span * SUPER.wingspan),
    handSpanIn: (A.handSpanIn ?? H * 0.117) * SUPER.hand,
    shoulderWidthIn: A.shoulderWidthIn ?? d.shoulderHalf * 24,
    hipWidthIn: A.hipWidthIn ?? d.hipHalf * 24,
    footLenIn: A.footLenIn ?? H * 0.15,
  };
}
const isAlien = (p) => p?.anime?.style?.id === ID;
const PLAYS = new WeakSet();
function fixBodies(pl) {
  for (const p of pl.world.athletes) {
    const has = pl.forms.has(p, SUPER.form);
    if (isAlien(p) && !has) {
      if (pl.forms.of(p).some((F) => F.body)) continue;          // (another body form: wait, so it is read clean)
      const body = supernaturalBody(p);
      if (body) pl.forms.set(p, { id: SUPER.form, source: 'alien.supernatural', by: p, keep: true, name: null, body });
    } else if (!isAlien(p) && has) pl.forms.end(p, SUPER.form, 'unequip');
  }
}
function needsFix(pl) { for (const p of pl.world.athletes) if (isAlien(p) !== pl.forms.has(p, SUPER.form)) return true; return false; }
export function installSupernatural(layer) {
  const pl = playOf(layer);
  if (!pl || PLAYS.has(pl) || !pl.resolve?.register) return !!pl && PLAYS.has(pl);
  PLAYS.add(pl);
  pl.resolve.register('custom', 'alien.supernatural', () => (needsFix(pl) ? [{ by: null, d: 0, kind: 'alienBody', apply: () => { fixBodies(pl); return false; } }] : null));
  return true;
}
// (the play layer may come after the equip - the practice page, the harness: a hidden status waits for it)
const BOOT = 'alien.supernatural.boot';
function bootSupernatural(p, layer) {
  if (installSupernatural(layer)) return;
  layer.status.apply(p, { id: BOOT, name: null, cat: 'buff', family: BOOT, show: false, source: 'alien', by: p,
    step: (s, q, h, L) => { if (installSupernatural(L)) L.status.remove(q, BOOT, 'installed'); } });
}

// ================================================================ C (on ball): ALIEN DRIBBLE
const DRIB_PROT = [[PROT.STEAL, PROT_KIND.DRIBBLE, 'dribble'], [PROT.STEAL_ABILITY, PROT_KIND.DRIBBLE, 'dribble']];
registerAbility({
  id: 'alien.dribble', name: 'ALIEN DRIBBLE', kind: 'base', cooldown: DRIBBLE.cooldown, icon: ICONS.dribble,
  ai: { cat: 'move', risk: 0.2, dist: DRIBBLE.stunR },
  desc: 'A small dribble you steer - the man right in front of you is stunned for a moment. Then ALIEN SHIFT, twice.',
  requires: { airborne: false },
  target: { kind: 'none' },
  phases: [['dribble', DRIBBLE.dur], ['settle', 0.05]],
  commitAt: 'dribble', resolveAt: { phase: 'settle', at: 0 },
  cancelOn: ['stun', 'ballLost', 'dead'],
  interruptible: true,
  whiff: 'full',
  copy: { ok: true, why: 'works alone: the small dribble and the stun on the borrower; Alien Shift is Alien\'s own', followups: 'none' },
  check(ctx) {
    const p = ctx.p;
    if (!playOf(ctx.layer)) return NEED_PLAY;
    if (!p.ball) return DRIBBLE.toastBall;
    if (p.move && !p.move.dribble) return 'busy';
    if (!ctx.engine.attackHoop(p)) return 'no hoop';
    return slotBusy(ctx);
  },
  start(ctx) {
    const p = ctx.p, D = ctx.data, E = ctx.engine;
    D.eid = eidOf(ctx, 'dribble'); D.from = at(p);
    D.F = aimDir(ctx, toRim(p, E));
    occupy(ctx, [['dribble', DRIBBLE.dur]], { protect: DRIB_PROT, move: 'scripted' });
    const to = move(ctx, { x: p.pos.x + D.F.x * DRIBBLE.creep, y: p.pos.y + D.F.y * DRIBBLE.creep }, DRIBBLE.dur * 0.9, ang(D.F));
    const stunned = stunNear(ctx, dribbleVictims(p, E, ang(D.F)), DRIBBLE.stun, 'alien.dribble');
    ctx.emit('alien:dribble', { stage: 'start', at: D.from, to, dir: D.F, victims: stunned, eid: D.eid });
  },
  resolve(ctx) {
    const p = ctx.p, D = ctx.data;
    stopLeg(ctx, 'settle'); release(ctx, 'settle');
    if (!p.ball) return { ok: false, reason: 'ball lost' };
    // C becomes ALIEN SHIFT for two uses (community); a borrowed run gets no Shift
    if (!ctx.borrowed) ctx.layer.abilities.override(p, 'a1', 'alien.shift', { window: DRIBBLE.shiftWindow, uses: DRIBBLE.shiftUses, consumeAt: 'commit', tag: 'alien.dribble' });
    ctx.emit('alien:dribble', { stage: 'end', at: at(p), eid: D.eid });
    return { ok: true, result: { shift: !ctx.borrowed } };
  },
  end(ctx) { stopLeg(ctx, 'end'); },
});

// ================================================================ C (override, two uses): ALIEN SHIFT
// The ball is truly loose for a moment: it leaves his hand along the shift, nobody protects it, anybody near can take
// it; he steps to where it lands and picks it up if it is still free (the ordinary pickup - no magnet).
registerAbility({
  id: 'alien.shift', name: 'ALIEN SHIFT', kind: 'followup', cooldown: 0, icon: ICONS.shift,
  ai: { cat: 'move', risk: 0.35, dist: SHIFT.len },
  desc: 'A big sideways shift - the ball is loose for a moment (anyone can take it) while you step into it. Twice.',
  requires: { airborne: false },
  target: { kind: 'none' },
  phases: [['shift', SHIFT.dur], ['recover', SHIFT.recover]],
  commitAt: 'shift', resolveAt: { phase: 'recover', at: 0 },
  cancelOn: ['stun', 'dead'],
  interruptible: true,
  whiff: 'refund',
  check(ctx) {
    const p = ctx.p;
    if (!playOf(ctx.layer)) return NEED_PLAY;
    if (!p.ball) return DRIBBLE.toastBall;
    if (p.move && !p.move.dribble) return 'busy';
    return slotBusy(ctx);
  },
  start(ctx) {
    const p = ctx.p, D = ctx.data, E = ctx.engine, pl = playOf(ctx.layer);
    D.eid = eidOf(ctx, 'shift'); D.from = at(p); D.t0 = now(ctx);
    const F = toRim(p, E), R = { x: -F.y, y: F.x };
    // sideways: the stick (a human), the AI's direction, else away from the nearest defender
    let dir = aimDir(ctx, null);
    if (!dir) {
      let s = 1, bd = Infinity;
      for (const q of E.opponentsOf(p)) { if (!E.inPlay(q)) continue; const d = D2(q.pos, p.pos); if (d < bd) { bd = d; s = (q.pos.x - p.pos.x) * R.x + (q.pos.y - p.pos.y) * R.y > 0 ? -1 : 1; } }
      dir = { x: R.x * s, y: R.y * s };
    }
    D.dir = dir;
    const dest = E.clampToBounds(p.pos.x + dir.x * SHIFT.len, p.pos.y + dir.y * SHIFT.len, 1.5);
    D.land = E.clampToBounds(dest.x + dir.x * SHIFT.ballLead, dest.y + dir.y * SHIFT.ballLead, 1);
    D.use = DRIBBLE.shiftUses - (p.anime?.slots?.a1?.override?.uses ?? 1) + 1;
    // the release: the real ball, loose, along the shift (it lands at D.land as he gets there)
    const b = p.ball, bx = b?.x ?? p.pos.x, by = b?.y ?? p.pos.y;
    const r = pl.ball.loose(p, { by: p, why: 'loose', vel: { vx: (D.land.x - bx) / SHIFT.dur, vy: (D.land.y - by) / SHIFT.dur, vz: SHIFT.ballUp } });
    D.loose = !!r?.ok;
    D.noCatch = p.noCatch; p.noCatch = true;
    E.after(SHIFT.noCatch, () => { if (p.noCatch === true) p.noCatch = D.noCatch ?? false; });
    ctx.onEnd(() => { if (p.noCatch === true) p.noCatch = D.noCatch ?? false; });
    occupy(ctx, [['shift', SHIFT.dur]], { move: 'scripted' });
    const to = move(ctx, dest, SHIFT.dur, ang(F), { carry: false });
    const near = E.opponentsOf(p).filter((q) => E.inPlay(q) && !q.down && D2(q.pos, p.pos) <= SHIFT.stunR);
    const stunned = stunNear(ctx, near, SHIFT.stun, 'alien.shift');
    ctx.emit('alien:shift', { stage: 'release', at: D.from, to, dir, ball: { x: D.land.x, y: D.land.y, z: 0 }, loose: D.loose, use: D.use, victims: stunned, eid: D.eid });
  },
  step(ctx) {
    const p = ctx.p, D = ctx.data, pl = playOf(ctx.layer);
    if (D.done || !pl) return;
    if (p.ball) { D.done = 'recovered'; ctx.emit('alien:shift', { stage: 'recover', at: at(p), use: D.use, eid: D.eid }); if (ctx.phase === 'recover') ctx.next(); return; }
    const H = pl.holder();
    if (H && H !== p) { D.done = 'taken'; ctx.emit('alien:shift', { stage: 'taken', at: at(p), by: H, byAt: at(H), use: D.use, eid: D.eid }); ctx.next(); return; }
    // he steps into it: as he arrives (and through the recover beat), a free ball within his reach is picked up - the
    // ordinary pickup's reach, no magnet; anybody else close has the same chance through the ordinary pickup
    if (H || now(ctx) - D.t0 < SHIFT.dur * 0.8 || p.down) return;
    const b = pl.ball.state()?.ball;
    if (!b || b.heldBy || (b.z ?? 0) > SHIFT.reachZ || Math.hypot(b.x - p.pos.x, b.y - p.pos.y) > (p.d?.armLen ?? 2.5) + SHIFT.reachPad) return;
    pl.ball.transfer(null, p, 'recover', {});
  },
  resolve(ctx) { stopLeg(ctx, 'land'); release(ctx, 'land'); return { ok: true, result: { loose: ctx.data.loose } }; },
  end(ctx) {
    const D = ctx.data;
    stopLeg(ctx, 'end');
    if (!D.done) ctx.emit('alien:shift', { stage: 'free', at: at(ctx.p), use: D.use, eid: D.eid });
  },
});

// ================================================================ V (on ball): DOMINANCE
registerAbility({
  id: 'alien.dominance', name: 'DOMINANCE', kind: 'base', cooldown: DOM.cooldown, icon: ICONS.dominance,
  ai: { cat: 'move', risk: 0.25, dist: DOM.maxD },
  desc: 'Inside the arc: the man in front gets stuck to you as you back him down toward the rim. Then C LAYUP or V HOT STEP.',
  requires: { ball: 'own', airborne: false },
  target: { kind: 'none' },
  phases: [['grab', 0.12], ['push', DOM.hold], ['done', 0.04]],
  commitAt: 'grab', resolveAt: { phase: 'done', at: 0 },
  cancelOn: ['stun', 'ballLost', 'dead'],
  interruptible: true,
  whiff: 'full',
  copy: { ok: true, why: 'works alone: the back-down; Layup / Hot Step are Alien\'s own', followups: 'none' },
  check(ctx) {
    const p = ctx.p;
    if (!playOf(ctx.layer)) return NEED_PLAY;
    if (p.move && !p.move.dribble) return 'busy';
    const s = domSpot(p, ctx.engine);
    if (s.why) return s.why;
    return slotBusy(ctx);
  },
  start(ctx) {
    const p = ctx.p, D = ctx.data, E = ctx.engine, pl = playOf(ctx.layer);
    D.eid = eidOf(ctx, 'dominance'); D.from = at(p); D.hoop = E.attackHoop(p);
    const f = domVictim(p, E);
    if (f && guardOpen(pl, f.q, 'alien.dominance', p)) {
      D.victim = f.q;
      E.stun(f.q, DOM.hold + 0.2, { by: p, source: 'alien.dominance', name: 'PINNED' });
    }
    occupy(ctx, [['grab', 0.12], ['push', DOM.hold]], { protect: [[PROT.STEAL, PROT_KIND.DRIBBLE, 'push']], move: 'scripted' });
    faceBody(p, ang(toRim(p, E)));
    ctx.emit('alien:dominance', { stage: 'grab', at: D.from, victim: D.victim || null, victimAt: D.victim ? at(D.victim) : null, eid: D.eid });
  },
  enter: {
    push(ctx) {
      const p = ctx.p, D = ctx.data, c = rimOf(D.hoop), d = D2(p.pos, c), F = unit(c.x - p.pos.x, c.y - p.pos.y);
      const go = Math.max(0, Math.min(DOM.speed * DOM.hold, d - DOM.stopD));
      move(ctx, { x: p.pos.x + F.x * go, y: p.pos.y + F.y * go }, DOM.hold, ang(F));
      ctx.emit('alien:dominance', { stage: 'push', at: at(p), dir: F, len: +go.toFixed(2), eid: D.eid });
    },
  },
  step(ctx) {
    const p = ctx.p, D = ctx.data, E = ctx.engine;
    if (ctx.phase !== 'push' || !D.victim) return;
    const q = D.victim;
    if (!E.inPlay(q) || q.down) { D.victim = null; return; }
    // stuck to him: the defender stays right in front, pushed back step by step (a real position, every frame)
    const F = toRim(p, E), x = p.pos.x + F.x * DOM.stuckGap, y = p.pos.y + F.y * DOM.stuckGap;
    E.blink(q, x, y, { stop: true, face: Math.atan2(-F.y, -F.x) });
  },
  resolve(ctx) {
    const p = ctx.p, D = ctx.data;
    stopLeg(ctx, 'done'); release(ctx, 'done');
    if (!p.ball) return { ok: false, reason: 'ball lost' };
    // the pair (observed HUD: C Layup / V Hop Step), for a moment; using one ends the other
    if (!ctx.borrowed) ctx.layer.abilities.convert(p, { a1: 'alien.domLayup', a2: 'alien.hotStep' }, { window: DOM.window, uses: 1, tag: 'alien.dominance' });
    ctx.emit('alien:dominance', { stage: 'pair', at: at(p), victim: D.victim || null, eid: D.eid });
    return { ok: true, result: { victim: D.victim?.name ?? null } };
  },
  end(ctx) { stopLeg(ctx, 'end'); },
});
// a finish that ends with its own action (layup / dunk): the run moves on when the action is over
function finishDone(ctx, act) {
  const pl = playOf(ctx.layer), D = ctx.data;
  if (D.started && now(ctx) - D.t1 > 0.05 && !pl.actions.is(ctx.p, act)) ctx.next();
}
function finish(ctx, kind, { rise, hang = null, type }) {
  const p = ctx.p, D = ctx.data, pl = playOf(ctx.layer);
  on(ctx, FINISH_EV.RIM, (e) => { if (e.who === p && !D.rimmed) { D.rimmed = true; ctx.emit(type, { stage: 'rim', at: at(p), hoop: D.hoop, eid: D.eid }); } });
  on(ctx, EV.BLOCK, (e) => { if (e.shooter === p && !D.blocked) { D.blocked = true; ctx.emit(type, { stage: 'blocked', at: e.at || at(p), by: e.who, eid: D.eid }); } });
  const r = pl.finish.alleyOop(p, { ability: true, kind, rise, ...(hang != null ? { hang } : {}), args: { force: true } });
  if (!r?.ok && !r?.buffered) return r || { ok: false, reason: 'no finish' };
  D.started = true; D.t1 = now(ctx);
  scoreLater(ctx, type, D.eid, 3.5);
  return { ok: true };
}

// ================================================================ C (Dominance pair): LAYUP
registerAbility({
  id: 'alien.domLayup', name: 'DOMINANCE: LAYUP', kind: 'followup', cooldown: 0, icon: ICONS.layup,
  ai: { cat: 'score', risk: 0.25, dist: DLAYUP.maxD },
  desc: 'A slow step toward the rim, then a fast, long-armed layup.',
  requires: { ball: 'own', airborne: false },
  target: { kind: 'none' },
  phases: [['approach', DLAYUP.approach], ['finish', 2.2]],
  commitAt: 'approach', resolveAt: { phase: 'finish', at: 0 },
  cancelOn: ['stun', 'ballLost', 'dead'],
  interruptible: true,
  whiff: 'refund',
  check(ctx) {
    if (!playOf(ctx.layer)) return NEED_PLAY;
    const s = layupSpot(ctx.p, ctx.engine);
    return s.why || slotBusy(ctx);
  },
  start(ctx) {
    const p = ctx.p, D = ctx.data, E = ctx.engine;
    D.eid = eidOf(ctx, 'domLayup'); D.from = at(p); D.hoop = E.attackHoop(p);
    const F = toRim(p, E), c = rimOf(D.hoop), go = Math.min(DLAYUP.speed * DLAYUP.approach, Math.max(0, D2(p.pos, c) - 3));
    occupy(ctx, [['approach', DLAYUP.approach]], { move: 'scripted' });
    move(ctx, { x: p.pos.x + F.x * go, y: p.pos.y + F.y * go }, DLAYUP.approach, ang(F));
    ctx.emit('alien:domLayup', { stage: 'approach', at: D.from, dir: F, eid: D.eid });
  },
  resolve(ctx) {
    const p = ctx.p, D = ctx.data;
    stopLeg(ctx, 'gather'); release(ctx, 'gather');
    if (!p.ball) return { ok: false, reason: 'ball lost' };
    const r = finish(ctx, 'layup', { rise: DLAYUP.rise, type: 'alien:domLayup' });
    if (!r.ok) return r;
    ctx.emit('alien:domLayup', { stage: 'release', at: at(p), hoop: D.hoop, eid: D.eid });
    return { ok: true };
  },
  step(ctx) { if (ctx.phase === 'finish') finishDone(ctx, ACT.LAYUP); },
  end(ctx) { stopLeg(ctx, 'end'); },
});

// ================================================================ V (Dominance pair): HOT STEP
registerAbility({
  id: 'alien.hotStep', name: 'DOMINANCE: HOT STEP', kind: 'followup', cooldown: 0, icon: ICONS.hotStep,
  ai: { cat: 'score', risk: 0.15, dist: HOTSTEP.maxD },
  desc: 'Two hops - the first sells it, the second gathers - and a long-armed dunk ordinary blocks can\'t touch.',
  requires: { ball: 'own', airborne: false },
  target: { kind: 'none' },
  phases: [['approach', HOTSTEP.approach], ['hop1', HOTSTEP.hopT], ['hop2', HOTSTEP.hopT], ['dunk', 2.4]],
  commitAt: 'approach', resolveAt: { phase: 'dunk', at: 0 },
  cancelOn: ['stun', 'ballLost', 'dead'],
  interruptible: false,
  whiff: 'refund',
  check(ctx) {
    if (!playOf(ctx.layer)) return NEED_PLAY;
    const s = hotStepSpot(ctx.p, ctx.engine);
    return s.why || slotBusy(ctx);
  },
  start(ctx) {
    const p = ctx.p, D = ctx.data, E = ctx.engine, pl = playOf(ctx.layer);
    D.eid = eidOf(ctx, 'hotStep'); D.from = at(p); D.hoop = E.attackHoop(p);
    // community: "normally unblockable" - the fake jump: ordinary jump blocks are refused for the whole move
    pl.block.unblockable(p, { by: 'ordinary', dur: HOTSTEP.approach + 2 * HOTSTEP.hopT + HOTSTEP.unblock, source: 'alien.hotStep' });
    const F = toRim(p, E), c = rimOf(D.hoop), go = Math.min(4, Math.max(0, D2(p.pos, c) - 9));
    D.F = F; D.side = (p.dr?.hand ?? 1) >= 0 ? 1 : -1;
    occupy(ctx, [['approach', HOTSTEP.approach], ['hop1', HOTSTEP.hopT], ['hop2', HOTSTEP.hopT]], { move: 'scripted' });
    move(ctx, { x: p.pos.x + F.x * go, y: p.pos.y + F.y * go }, HOTSTEP.approach, ang(F));
    ctx.emit('alien:hotStep', { stage: 'approach', at: D.from, dir: F, eid: D.eid });
  },
  enter: {
    hop1(ctx) {
      const p = ctx.p, D = ctx.data, F = toRim(p, ctx.engine), R = { x: -F.y, y: F.x }, k = HOTSTEP.hop1;
      const to = move(ctx, { x: p.pos.x + F.x * k * 0.6 + R.x * D.side * k * 0.8, y: p.pos.y + F.y * k * 0.6 + R.y * D.side * k * 0.8 }, HOTSTEP.hopT, ang(F));
      ctx.emit('alien:hotStep', { stage: 'hop', n: 1, at: at(p), to, eid: D.eid });
    },
    hop2(ctx) {
      const p = ctx.p, D = ctx.data, E = ctx.engine, c = rimOf(D.hoop), F = toRim(p, E), k = Math.min(HOTSTEP.hop2, Math.max(0, D2(p.pos, c) - 3));
      const to = move(ctx, { x: p.pos.x + F.x * k, y: p.pos.y + F.y * k }, HOTSTEP.hopT, ang(F));
      ctx.emit('alien:hotStep', { stage: 'hop', n: 2, at: at(p), to, eid: D.eid });
    },
  },
  resolve(ctx) {
    const p = ctx.p, D = ctx.data;
    stopLeg(ctx, 'gather'); release(ctx, 'gather');
    if (!p.ball) return { ok: false, reason: 'ball lost' };
    const r = finish(ctx, 'dunk', { rise: HOTSTEP.rise, hang: HOTSTEP.hang, type: 'alien:hotStep' });
    if (!r.ok) return r;
    ctx.emit('alien:hotStep', { stage: 'takeoff', at: at(p), hoop: D.hoop, eid: D.eid });
    return { ok: true };
  },
  step(ctx) { if (ctx.phase === 'dunk') finishDone(ctx, ACT.DUNK); },
  end(ctx) { stopLeg(ctx, 'end'); },
});

// ================================================================ V (off ball): THE REACH
// A true defensive volume: an ability block stance of REACH.r around him (play.block.addStance), answering only
// shooters standing inside it - the dome drawn is exactly this volume. The ball goes LOOSE (no possession awarded).
registerAbility({
  id: 'alien.reach', name: 'THE REACH', kind: 'base', cooldown: REACH.cooldown, icon: ICONS.reach,
  ai: { cat: 'defense', risk: 0.1, dist: REACH.r },
  desc: 'Off the ball: a dome of reach around you for 10 s. Shots, layups and dunks from inside it are blocked loose; a pump-fake pass inside it is knocked away.',
  requires: { airborne: false },
  target: { kind: 'none' },
  phases: [['field', REACH.dur]],
  overlap: true,                 // a field round him for 10 s: he plays on (gets the ball, moves) while it stands
  commitAt: 'field', resolveAt: { phase: 'field', at: 0 },
  cancelOn: ['dead'],
  interruptible: false,
  whiff: 'full',
  copy: { ok: true, why: 'works alone: the dome on the borrower (his own reach)', followups: 'none' },
  check(ctx) {
    const p = ctx.p;
    if (!playOf(ctx.layer)) return NEED_PLAY;
    if (p.ball) return 'have ball';
    return null;
  },
  start(ctx) {
    const p = ctx.p, D = ctx.data, pl = playOf(ctx.layer);
    globalCooldown(ctx, REACH.gcd);                // B:Z: his other moves wait 7 s after The Reach
    D.eid = eidOf(ctx, 'reach'); D.t1 = now(ctx) + REACH.dur; D.pumps = new Set(); D.blocks = 0;
    const off = pl.block.addStance(p, { range: REACH.r, kinds: REACH.kinds, outcome: 'loose', until: D.t1, source: 'alien.reach', z1: REACH.r,
      // (the cylinder the stance checks, cut to the dome that is drawn: the ball inside the hemisphere of REACH.r)
      filter: (c) => !!c.by && insideReach(p, c.by) && (!c.ball || Math.hypot(c.ball.x - p.pos.x, c.ball.y - p.pos.y, c.ball.z || 0) <= REACH.r) });
    ctx.onEnd(off);
    on(ctx, EV.BLOCK, (e) => {
      if (e.who !== p || e.source !== 'alien.reach') return;
      D.blocks++;
      ctx.emit('alien:reach', { stage: 'block', at: e.at || at(p), shooter: e.shooter || null, kind: e.kind || null, eid: D.eid });
    });
    ctx.emit('alien:reach', { stage: 'on', at: at(p), r: REACH.r, dur: REACH.dur, text: REACH.startText, eid: D.eid });
  },
  step(ctx) {
    const p = ctx.p, D = ctx.data, pl = playOf(ctx.layer), E = ctx.engine;
    if (!pl || !REACH.pump || p.down) return;
    // a pump-fake pass inside the dome is knocked away (normal passes are not: community)
    const F = pl.ball.flight();
    if (!F || !F.pump || !F.ball || D.pumps.has(F) || !F.by || E.sameTeam(F.by, p)) return;
    const b = F.ball;
    if (!insideReach(p, F.by) || Math.hypot(b.x - p.pos.x, b.y - p.pos.y) > REACH.r || (b.z ?? 0) > REACH.r) return;
    D.pumps.add(F);
    const u = unit(b.x - p.pos.x, b.y - p.pos.y);
    const r = pl.ball.deflect ? pl.ball.deflect(b, { by: p, vel: { vx: u.x * REACH.pumpSpeed, vy: u.y * REACH.pumpSpeed, vz: 4 } }) : pl.ball.loose(b, { by: p, why: 'deflect', vel: { vx: u.x * REACH.pumpSpeed, vy: u.y * REACH.pumpSpeed, vz: 4 } });
    if (r?.ok) ctx.emit('alien:reach', { stage: 'pump', at: bat(b), passer: F.by, eid: D.eid });
  },
  resolve() { return { ok: true }; },
  end(ctx) { ctx.emit('alien:reach', { stage: 'off', at: at(ctx.p), blocks: ctx.data.blocks, eid: ctx.data.eid }); },
});

// ================================================================ C (awakened, once): ALLEY
registerAbility({
  id: 'alien.alley', name: 'ALLEY', kind: 'awakened', cooldown: 0, uses: ALLEY.uses, icon: ICONS.alley,
  ai: { cat: 'score', risk: 0.15, dist: ALLEY.maxD },
  desc: 'Once per Awakening, from the arc: the long leap at the rim. A teammate with the ball throws it up to you; with it yourself, you take it up alone. The dunk.',
  requires: { awakened: true, airborne: false },
  target: { kind: 'none' },
  phases: [['crouch', 0.14], ['air', 2.8]],
  commitAt: 'crouch', resolveAt: { phase: 'air', at: 0 },
  cancelOn: ['dead'],
  interruptible: false,
  whiff: 'refund',
  copy: { ok: false, why: 'a once-per-Awakening move tied to Alien\'s Awakening' },
  check(ctx) {
    const p = ctx.p;
    if (!playOf(ctx.layer)) return NEED_PLAY;
    const s = alleySpot(p, ctx.engine);
    if (s.why) return s.why;
    return slotBusy(ctx);
  },
  start(ctx) {
    const p = ctx.p, D = ctx.data, E = ctx.engine, pl = playOf(ctx.layer);
    const s = alleySpot(p, E);
    D.eid = eidOf(ctx, 'alley'); D.from = at(p); D.hoop = E.attackHoop(p); D.mate = s.mate;
    if (s.mate) {
      // the teammate is reserved with the ball: it is thrown to Alien and to nobody else
      const r = pl.reserve.take({ by: p, who: [p, s.mate], ball: true, kind: 'alien.alley', prio: 3, allow: [ACT.CATCH], cancelOn: ['leave', 'dead'], stunOk: [p, s.mate], dur: 3.2 });
      if (r?.ok) { D.R = r.R; ctx.onEnd(() => { if (D.R?.state === 'live') D.R.end('ended'); }); }
    }
    occupy(ctx, [['crouch', 0.14]], { move: 'locked' });
    faceBody(p, ang(toRim(p, E)));
    ctx.emit('alien:alley', { stage: 'crouch', at: D.from, mate: s.mate || null, mateAt: s.mate ? at(s.mate) : null, eid: D.eid });
  },
  resolve(ctx) {
    const p = ctx.p, D = ctx.data, pl = playOf(ctx.layer);
    release(ctx, 'leap');
    if (D.mate && !D.R) return { ok: false, reason: 'no pass' };
    if (!D.mate && !p.ball) return { ok: false, reason: 'ball lost' };
    const c = rimOf(D.hoop), F = unit(c.x - p.pos.x, c.y - p.pos.y), end = { x: c.x - F.x * ALLEY.endBack, y: c.y - F.y * ALLEY.endBack };
    const up = Math.sqrt((2 * ALLEY.leap) / G), d = D2(p.pos, end);
    D.airT = 2 * up + ALLEY.hang; D.t0 = now(ctx);
    D.rise = pl.aerial.rise(p, { height: ALLEY.leap, hang: ALLEY.hang, toward: end, speed: d / Math.max(0.3, 2 * up), source: ctx.ab.id });
    if (!D.rise) return { ok: false, reason: 'no leap' };
    pl.block.unblockable(p, { by: 'ordinary', dur: D.airT + 1.2, source: 'alien.alley' });
    if (D.mate) {
      const m = D.mate;
      ctx.engine.after(ALLEY.passLead, () => {
        if (ctx.run?.done || D.R?.state !== 'live' || !m.ball) return;
        const r = D.R.throw(m, { to: p, category: PASS_CAT.CINEMATIC, speed: ALLEY.passSpeed, style: 'alley' });
        ctx.emit('alien:alley', { stage: 'pass', at: at(m), from: m, ok: !!r?.ok, eid: D.eid });
      });
    }
    ctx.emit('alien:alley', { stage: 'leap', at: at(p), to: end, mate: D.mate || null, eid: D.eid });
    return { ok: true, result: { mate: D.mate?.name ?? null } };
  },
  step(ctx) {
    const p = ctx.p, D = ctx.data, pl = playOf(ctx.layer);
    if (ctx.phase !== 'air' || !pl) return;
    if (D.started) { finishDone(ctx, ACT.DUNK); return; }
    if (D.over) return;
    const t = now(ctx) - D.t0;
    // the ball in his hands in the air (the pass caught, or his own): the dunk
    if (p.ball && p.grounded === false && t > D.airT * 0.35) {
      if (D.R?.state === 'live') D.R.end('caught');
      if (D.mate) ctx.emit('alien:alley', { stage: 'catch', at: at(p), z: p.z || 0, eid: D.eid });
      D.rise?.stop?.('dunk');
      const r = finish(ctx, 'dunk', { rise: 0.2, hang: ALLEY.hang, type: 'alien:alley' });
      if (r.ok) ctx.emit('alien:alley', { stage: 'dunk', at: at(p), hoop: D.hoop, eid: D.eid });
      else { D.over = true; ctx.emit('alien:alley', { stage: 'kept', at: at(p), why: r.reason, eid: D.eid }); }
      return;
    }
    if (t > 0.25 && p.grounded !== false) { D.over = true; ctx.emit('alien:alley', { stage: 'miss', at: at(p), eid: D.eid }); ctx.next(); }
  },
  end(ctx) { ctx.data.rise?.stop?.('end'); },
});

// ================================================================ B (awakened, once): POSTER
registerAbility({
  id: 'alien.poster', name: 'POSTER', kind: 'awakened', cooldown: 0, uses: POSTER.uses, icon: ICONS.poster,
  ai: { cat: 'score', risk: 0.1 },
  desc: 'Once per Awakening, anywhere on their side with the ball: the drive, the long-armed gather and the dunk over the man in your way. He goes down.',
  requires: { awakened: true, airborne: false },
  target: { kind: 'none' },
  phases: [['drive', 1.2], ['dunk', 2.8]],
  commitAt: 'drive', resolveAt: { phase: 'dunk', at: 0 },
  cancelOn: ['dead'],
  interruptible: false,
  whiff: 'refund',
  copy: { ok: false, why: 'a once-per-Awakening move tied to Alien\'s Awakening' },
  check(ctx) {
    const p = ctx.p;
    if (!playOf(ctx.layer)) return NEED_PLAY;
    if (p.move && !p.move.dribble) return 'busy';
    const s = posterSpot(p, ctx.engine);
    if (s.why) return s.why;
    return slotBusy(ctx);
  },
  start(ctx) {
    const p = ctx.p, D = ctx.data, E = ctx.engine, pl = playOf(ctx.layer);
    D.eid = eidOf(ctx, 'poster'); D.from = at(p); D.hoop = E.attackHoop(p);
    D.victim = posterVictim(p, E);
    const c = rimOf(D.hoop), F = unit(c.x - p.pos.x, c.y - p.pos.y), d = D2(p.pos, c);
    D.launch = d > POSTER.launchD ? { x: c.x - F.x * POSTER.launchD, y: c.y - F.y * POSTER.launchD } : { x: p.pos.x, y: p.pos.y };
    D.driveT = Math.min(1.15, Math.max(0.08, (d - POSTER.launchD) / POSTER.speed));
    // the ball is his alone and nobody can touch him through the drive (a cinematic score in progress)
    const r = pl.reserve.take({ by: p, who: [p], ball: true, kind: 'alien.poster', prio: 3, allow: [], cancelOn: ['leave', 'dead'], stunOk: [p], dur: D.driveT + 0.2 });
    if (r?.ok) { D.R = r.R; ctx.onEnd(() => { if (D.R?.state === 'live') D.R.cancel('ended'); }); }
    pl.protect.open(p, PROT.CINE, { dur: D.driveT + 0.1, source: 'alien.poster' });
    occupy(ctx, [['drive', 1.2]], { move: 'scripted' });
    move(ctx, D.launch, D.driveT, ang(F));
    ctx.emit('alien:poster', { stage: 'drive', at: D.from, to: D.launch, victim: D.victim || null, victimAt: D.victim ? at(D.victim) : null, eid: D.eid });
  },
  step(ctx) {
    const p = ctx.p, D = ctx.data, E = ctx.engine, pl = playOf(ctx.layer);
    if (ctx.phase === 'drive') { if (ctx.phaseT >= D.driveT - 1e-9 || D2(p.pos, D.launch) < 0.5) ctx.next(); return; }
    if (ctx.phase !== 'dunk' || !D.started) return;
    // the impact: the defender under him goes down, the others near the rim stagger (controlled ragdolls)
    if (D.rimmed && !D.hit) {
      D.hit = true;
      const c = rimOf(D.hoop), down = [];
      for (const q of E.opponentsOf(p)) {
        if (!E.inPlay(q) || q.down || !guardOpen(pl, q, 'alien.poster', p)) continue;
        const main = q === D.victim, d = D2(q.pos, c);
        if (!main && d > POSTER.quake) continue;
        const u = unit(q.pos.x - c.x, q.pos.y - c.y);
        const to = E.clampToBounds(q.pos.x + u.x * (main ? 2.4 : 1.2), q.pos.y + u.y * (main ? 2.4 : 1.2), 1);
        if (pl.ragdoll.hit(q, { by: p, tier: main ? POSTER.victimTier : 'light', dir: u, to })?.ok) down.push(q);
      }
      ctx.emit('alien:poster', { stage: 'impact', at: { ...c }, victims: down, victim: D.victim || null, eid: D.eid });
    }
    finishDone(ctx, ACT.DUNK);
  },
  resolve(ctx) {
    const p = ctx.p, D = ctx.data, pl = playOf(ctx.layer);
    stopLeg(ctx, 'rise'); release(ctx, 'rise');
    if (D.R?.state === 'live') D.R.end('rise');
    if (!p.ball) return { ok: false, reason: 'ball lost' };
    pl.block.unblockable(p, { by: 'all', dur: 2.6, source: 'alien.poster' });
    const r = finish(ctx, 'dunk', { rise: POSTER.rise, hang: POSTER.hang, type: 'alien:poster' });
    if (!r.ok) return r;
    ctx.emit('alien:poster', { stage: 'rise', at: at(p), over: D.victim || null, hoop: D.hoop, eid: D.eid });
    return { ok: true, result: { victim: D.victim?.name ?? null } };
  },
  end(ctx) { stopLeg(ctx, 'end'); },
});

// ================================================================ T: Zone EXTRATERRESTRIAL
export const ZONE_STATUS = 'alien.extraterrestrial.body';
registerZone({
  id: 'alien.extraterrestrial', name: 'EXTRATERRESTRIAL', style: ID, dur: ZONE.dur,
  blurb: 'A bigger block and steal reach, a longer block window, a higher jump and a longer shot. (Not the taller body: that is Alien\'s own.)',
  components: [
    { id: 'block', kind: 'general', tag: 'defense', text: 'Bigger block hitbox, longer block time' },
    { id: 'steal', kind: 'general', tag: 'defense', text: 'Steal range' },
    { id: 'jump', kind: 'general', tag: 'athletic', text: 'Higher jump' },
    { id: 'range', kind: 'general', tag: 'shooting', text: 'Shooting range' },
  ],
  start(ctx) {
    const p = ctx.p;
    ctx.apply(p, { id: ZONE_STATUS, name: 'EXTRATERRESTRIAL', cat: 'buff', family: 'alien.extraterrestrial', source: 'alien.extraterrestrial', by: p, dur: ctx.left,
      caps: { 'pp.block.r': { mul: ZONE.blockR }, 'pp.block.active.to': { mul: ZONE.blockTime }, 'pp.steal.range': { mul: ZONE.steal }, 'pp.jump.height': { mul: ZONE.jump },
        'pp.shoot.range.three': { mul: ZONE.range }, 'pp.shoot.range.max': { mul: ZONE.range } } });
    refreshMods(playOf(ctx.layer), p);
    ctx.emit('alien:zone', { stage: 'on', at: at(p) });
  },
  end(ctx) {
    const p = ctx.p;
    ctx.layer.status.remove(p, ZONE_STATUS, 'zone end');
    refreshMods(playOf(ctx.layer), p);
    ctx.emit('alien:zone', { stage: 'off', at: at(p) });
  },
});

// ================================================================ the Style
export const AWAKE_STATUS = 'alien.awake';
registerStyle({
  id: ID, name: 'ALIEN', title: 'Out Of This World', rarity: 'limited', limited: true,
  desc: 'Center (Basketball: Zero, Alien). A real, taller body: reach, a dome of blocks, and dunks from where nobody else can.',
  blurb: 'A small dribble and a shift with the ball loose, a back-down that pins his man, a dome of reach, and dunks from the arc.',
  palette: PALETTE,
  passive: null,
  passiveInfo: { id: 'alien.supernatural', name: 'SUPERNATURAL', blurb: 'Taller, with longer arms: his shots are harder to block, everyone else\'s easier.' },
  slots: { a1: 'alien.dribble', a2: { onBall: 'alien.dominance', offBall: 'alien.reach' } },
  moves: [['C', 'ALIEN DRIBBLE (with the ball)'], ['C', 'ALIEN SHIFT x2 (after Alien Dribble)'], ['V', 'DOMINANCE (with the ball)'],
    ['C', 'LAYUP (after Dominance)'], ['V', 'HOT STEP (after Dominance)'], ['V', 'THE REACH (without)'], ['G', AWAKEN.name], ['C', 'ALLEY (awakened)'], ['B', 'POSTER (awakened)'], ['T', 'EXTRATERRESTRIAL']],
  zoneInfo: [{ id: 'alien.extraterrestrial', name: 'EXTRATERRESTRIAL', blurb: 'Block and steal reach, a higher jump, a longer shot.' }],
  zones: ['alien.extraterrestrial'],
  awakening: {
    id: 'alien.awaken', name: AWAKEN.name, requires: AWAKEN.requiresBall ? { ball: 'own' } : { ball: 'none' }, dur: AWAKEN.dur, hold: AWAKEN.hold,
    slots: { a1: 'alien.alley', a2: { onBall: 'alien.dominance', offBall: 'alien.reach' }, a3: 'alien.poster' }, cine: AWAKEN.cine,
    start(ctx) {
      const p = ctx.p;
      ctx.apply(p, { id: AWAKE_STATUS, name: null, cat: 'buff', family: AWAKE_STATUS, dur: AWAKEN.dur, show: false, caps: { 'pp.jump.height': { mul: AWAKEN.jump } } });
      refreshMods(playOf(ctx.layer), p);
      ctx.emit('alien:awaken', { stage: 'start', at: at(p), line: AWAKEN.line });
    },
    end(ctx, why) {
      const p = ctx.p;
      ctx.layer.status.remove(p, AWAKE_STATUS, 'awaken end');
      refreshMods(playOf(ctx.layer), p);
      ctx.emit('alien:awaken', { stage: 'end', at: at(p), why });
    },
  },
  onEquip(p, layer) { bootSupernatural(p, layer); },
  ai: AI,
});
registerLiveScript(LIVE, [AWAKEN.cine]);

// ---------------------------------------------------------------- presentation (the page only)
let ultOff = null;
export async function install(anime) {
  const [{ installFx }, { installSfx }, { installCine }, { registerUlt }] = await Promise.all([import('./fx.js'), import('./sfx.js'), import('./cine.js'), import('../../live/ult.js')]);
  if (!ultOff) { try { ultOff = registerUlt(ID, ULT_KIT); } catch (e) { anime.layer?.report?.(e, 'alien ult'); } }
  installSfx(anime);
  installCine(anime);
  return installFx(anime);
}
export { AI };
