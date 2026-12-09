// STAR - the Airborne Meteor (directive 10 section 7; docs/anime/star.md). Gameplay only: registers the Style, its
// abilities, its Zone, its use group and the Star x Phantom reaction finisher on import, headless-safe (no DOM, no
// canvas). install(anime) loads the presentation (fx.js, sfx.js, cine.js) on the page.
//
//   C  (off ball) star.skyLeap      SKY LEAP: a long crouch (the documented weakness), then a launch to ~7.8 ft (the
//                                   real vertical simulation: play.aerial.rise); hands from p.z + 3 to p.z + 9.5 ft within
//                                   3 ft catch any eligible free / passed / shot ball for the whole airborne phase. A ball
//                                   too high, too low, too far, protected or outside the window is not caught. Can miss.
//   C  (on ball)  star.superDunk    SUPER DUNK: from anywhere in the 2-point area, a gather and a long high leap to the rim
//                                   (play.finish.alleyOop with Star's rise / hang): the shared dunk, scoring, DunkImpact
//   V  (off ball) star.sprint       SPRINT: a speed state (works in empty space); the first contact with an opposing ball
//                                   handler is an ability steal (play.steal.resolveAbility): a protected dribble
//                                   ankle-breaks STAR instead. Ends at the first contact. The chemical reaction's partner
//   V  (on ball)  star.drive        DRIVE: a crossover, then past the defender in front (defender variant) or a spin dash
//                                   (no-defender variant); an automatic dunk only when he legitimately reaches dunk range
//   G             THE BRIGHTEST STAR  the Awakening (needs the ball; cine star.brightestStar) - opens:
//   C  (awakened) star.meteor       METEOR STRIKE (once, 2-point area): the ONE ball thrown at the glass
//                                   (play.aerial.boardPass, reserved to Star), the board contact, the airborne chase of the
//                                   actual rebound, the catch, the slam; the score once
//   B  (awakened) star.selfOop      SELF-OOP (once, 3-point area): the long pass off the glass, the running approach, the
//                                   jump, the catch, a reverse finish; 2 points (the observed result), never 3
//   V  (awakened, on ball)  star.starDrive  STAR DRIVE (5 uses, one shared counter): a pass the teammate must CATCH
//                                   (play.link); both advance
//   V  (awakened, off ball) star.starPass   STAR PASS: the forced return pass from that teammate (the link's own
//                                   token check), the catch, the under-the-leg dunk
//   T             star.animalistic  ANIMALISTIC: jump height, speed and the block window through play.mods keys the play
//                                   layer reads (pp.jump.height, pp.move.run, pp.block.active.to); no extra catch reach
//   reaction      star-phantom      the finisher of Phantom's Bullet Pass to a sprinting Star (play/reactions.js)
//
// Every outcome is decided here in sim code through the ball authority, the reservations, the shared finish and
// impact; every one emits 'star:*' bus events with exact positions. fx / sfx / cine draw from those and decide nothing.
// Determinism: no randomness is rolled (nothing in the kit is random); sim time only.
import { registerStyle, registerZone } from '../../core/style.js';
import { registerAbility, registerUseGroup } from '../../core/ability.js';
import { registerReactionFinisher } from '../../play/reactions.js';
import { ACT, EV, PROT, PROT_KIND } from '../../play/contracts.js';
import { SHOOT_EV } from '../../play/shoot.js';
import { P } from '../../parity/index.js';
import { G } from '../../../mathx.js';
import { ID, PALETTE, SKY, SUPER, SPRINT, DRIVE, AWAKEN, METEOR, SELFOOP, STARDRIVE, STARPASS, ANIMAL, REACTION, PLAY, FORCE } from './config.js';
import { playOf, slotId, slotBusy, occupy, release } from './play.js';
import { unit, D2, spot, inTwo, inThree, toHoop, defenderInFront, aimOf } from './court.js';
import { ICONS } from './icons.js';
import { AI } from './ai.js';
import { moveBusy } from '../../core/moves.js';

const at = (p) => ({ x: p.pos.x, y: p.pos.y, z: p.z || 0 });
const NEED_PLAY = 'needs the play layer';
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const now = (ctx) => ctx.layer.now();
// the rim centre of a hoop (the play layer's shoot.rimOf is the same point: hoop.x, hoop.y at 10 ft)
const rimD = (p, h) => Math.hypot(p.pos.x - h.x, p.pos.y - h.y);
// the human's held move keys (the AI says where it means through intent)
const stickOf = (ctx) => { const d = ctx.world?.frameInputs?.get?.(ctx.p)?.dir; return d && (d.x || d.y) ? unit(d.x, d.y) : null; };
// the Sky Leap's apex for p: the parity-scaled 7.84 ft times p's own pp.jump.height modifier (Animalistic)
export function skyApex(p) {
  const base = (G * SKY.airTime * SKY.airTime) / 8;
  let k = 1;
  try { k = P('jump.height', p) / P('jump.height'); } catch { k = 1; }
  return base * (Number.isFinite(k) && k > 0 ? k : 1);
}
const airTimeOf = (h) => 2 * Math.sqrt((2 * h) / G);
const speedStatus = (id, mul, dur, by, source, show = true) => ({
  id, name: null, cat: 'buff', family: 'speed', source, by, dur, show,
  caps: { runSpeed: { mul }, 'pp.move.run': { mul }, 'pp.move.ballRun': { mul } },
});
const refreshMods = (pl, p) => { try { pl?.mods?.refresh?.(p); } catch { /* (no mods) */ } };

// ---------------------------------------------------------------- the aerial catch guard (Sky Leap)
// A07's catch volume takes any free ball inside it through the ball authority (force). Sky Leap must still respect the
// ball's protection (directive s.7.3 "protected against the relevant interaction"): a pass flight protected against
// ability interceptions (Bullet Pass, a cinematic pass), a live shot protected against ability blocks, and his own
// team's live shot (never taken out of the air from a teammate). While such a ball is inside the volume, the volume is
// closed for that substep; it reopens the moment it isn't. Reserved balls are already refused by the reservation gate.
function blockedBall(pl, E, p, b) {
  const F = pl.ball.flight?.();
  if (F && F.ball === b && !F.done) {
    const pr = F.protect;
    if (pr?.has?.(PROT.INTERCEPT_ABILITY) || pr?.has?.(PROT.BALL) || pr?.has?.(PROT.CINE)) return 'protected pass';
    return null;
  }
  if (b.shot && !b.shot.judged) {
    if (b.by && b.by !== p && E.sameTeam(b.by, p)) return 'teammate shot';
    const st = pl.ball.state?.();
    if (st?.ball === b && (st.ctx?.protect?.has?.(PROT.BLOCK_ABILITY) || st.ctx?.protect?.has?.(PROT.BALL))) return 'protected shot';
  }
  return null;
}
function inHands(p, b, zMin, zMax, r) {
  const z = p.z || 0;
  return Math.hypot(b.x - p.pos.x, b.y - p.pos.y) <= r + 1e-9 && b.z >= z + zMin - 1e-9 && b.z <= z + zMax + 1e-9;
}

// ================================================================ C (off ball): SKY LEAP
registerAbility({
  id: 'star.skyLeap', name: 'SKY LEAP', kind: 'base', cooldown: SKY.cooldown, icon: ICONS.skyLeap,
  ai: { cat: 'defense', risk: 0.4 },
  desc: 'Off the ball: a long crouch, then a huge leap. Any ball your hands meet in the air - a loose ball, a pass, a shot - is yours, if your timing is right.',
  requires: { ball: 'none', airborne: false },
  target: { kind: 'none' },
  // the crouch is paid for (the long windup is the documented weakness); the air phase ends at the landing
  phases: [['crouch', SKY.windup], ['air', 3], ['land', SKY.land]],
  commitAt: 'crouch', resolveAt: { phase: 'air', at: 0 },
  cancelOn: ['stun', 'dead'],
  interruptible: true,
  copy: { ok: true, why: 'works alone: a leap and an aerial catch volume on the borrower; both end with the run', followups: 'none' },
  check(ctx) { return playOf(ctx.layer) ? slotBusy(ctx) : NEED_PLAY; },
  start(ctx) {
    const p = ctx.p, D = ctx.data;
    D.from = at(p); D.caught = null; D.launched = false; D.V = null; D.blocked = null;
    // the AI names a point to drift to (intent.toward) or a direction; a human steers with the stick at the launch
    D.toward = ctx.intent?.toward || null; D.dir = ctx.intent?.dir || null;
    occupy(ctx, [['crouch', SKY.windup], ['air', 3]], { move: { crouch: 'locked', air: 'free' } });
    ctx.emit('star:skyLeap', { stage: 'windup', at: D.from, dur: SKY.windup });
  },
  resolve(ctx) {
    const p = ctx.p, D = ctx.data, pl = playOf(ctx.layer);
    if (!pl) return { ok: false, reason: NEED_PLAY };
    const h = skyApex(p), T = airTimeOf(h);
    let to = null;
    if (D.toward) { const u = unit(D.toward.x - p.pos.x, D.toward.y - p.pos.y), d = Math.min(SKY.drift, D2(D.toward, p.pos)); to = { x: p.pos.x + u.x * d, y: p.pos.y + u.y * d }; }
    else { const s = D.dir && (D.dir.x || D.dir.y) ? unit(D.dir.x, D.dir.y) : stickOf(ctx); if (s) to = { x: p.pos.x + s.x * SKY.drift, y: p.pos.y + s.y * SKY.drift }; }
    if (to) to = ctx.engine.clampToBounds(to.x, to.y, 1);
    const R = pl.aerial.rise(p, { height: h, toward: to, speed: to ? D2(to, p.pos) / T : null, source: ctx.ab.id });
    if (!R) return { ok: false, reason: 'no takeoff' };
    D.rise = R; D.launched = true; D.t0 = now(ctx); D.until = D.t0 + T + 0.1; D.apex = h; D.airT = T;
    D.drift = to ? { x: to.x, y: to.y } : null;
    openVolume(ctx);
    ctx.emit('star:skyLeap', { stage: 'launch', at: at(p), apex: h, airT: T, drift: D.drift });
    return { ok: true, result: { apex: +h.toFixed(3), airT: +T.toFixed(3) } };
  },
  step(ctx) {
    const p = ctx.p, D = ctx.data, pl = playOf(ctx.layer);
    if (ctx.phase !== 'air' || !D.launched || !pl) return;
    // the ball reached his hands in the air another way (the shared loose-ball collection at his airborne reach): it is
    // the same aerial catch - the volume closes and his hands are free
    if (!D.caught && p.ball) {
      D.caught = { at: { x: p.ball.x ?? p.pos.x, y: p.ball.y ?? p.pos.y, z: p.ball.z ?? (p.z || 0) }, t: now(ctx), via: 'hands' };
      D.V?.off?.(); D.V = null;
      release(ctx, 'caught'); ctx.free();
      ctx.emit('star:skyLeap', { stage: 'catch', at: { ...D.caught.at }, z: p.z || 0, via: 'hands' });
    }
    if (!D.caught) guardVolume(ctx, pl);
    // the landing ends the air phase (never before the body left the floor)
    if (p.grounded && now(ctx) - D.t0 > 0.1) ctx.next();
  },
  enter: {
    land(ctx) {
      const p = ctx.p, D = ctx.data;
      D.V?.off?.(); D.V = null;
      ctx.emit('star:skyLeap', { stage: 'land', at: at(p), caught: !!D.caught, blocked: D.blocked });
      if (!D.caught) ctx.emit('star:skyLeap', { stage: 'miss', at: at(p), blocked: D.blocked });
    },
  },
  end(ctx) { const D = ctx.data; D.V?.off?.(); D.V = null; },
});
function openVolume(ctx) {
  const p = ctx.p, D = ctx.data, pl = playOf(ctx.layer);
  if (D.V || D.caught) return;
  D.V = pl.aerial.catchVolume(p, {
    zMin: SKY.catchZMin, zMax: SKY.catchZMax, r: SKY.catchR, until: D.until, allowFlight: true, source: ctx.ab.id,
    onCatch: (e) => {
      D.caught = { at: e.at, t: now(ctx) }; D.V = null;
      // the hands are his again: he may shoot or pass in the air (the wiki's "Sky Leap to the ball, shoot again")
      release(ctx, 'caught'); ctx.free();
      ctx.emit('star:skyLeap', { stage: 'catch', at: { x: e.at.x, y: e.at.y, z: e.at.z }, ball: e.ball || null, z: p.z || 0 });
    },
  });
}
function guardVolume(ctx, pl) {
  const p = ctx.p, D = ctx.data, E = ctx.engine;
  let why = null;
  for (const b of E.gameBalls()) {
    if (b.heldBy || !inHands(p, b, SKY.catchZMin, SKY.catchZMax, SKY.catchR)) continue;
    why = blockedBall(pl, E, p, b);
    if (why) break;
  }
  if (why) {
    if (D.V) { D.V.off(); D.V = null; }
    if (D.blocked !== why) { D.blocked = why; ctx.emit('star:skyLeap', { stage: 'protected', at: at(p), why }); }
  } else if (!D.V && now(ctx) < D.until) openVolume(ctx);
}

// ================================================================ C (on ball): SUPER DUNK
registerAbility({
  id: 'star.superDunk', name: 'SUPER DUNK', kind: 'base', cooldown: SUPER.cooldown, icon: ICONS.superDunk,
  ai: { cat: 'score', risk: 0.3 },
  desc: 'With the ball inside the 3-point line: gather, then a high, powerful leap all the way to the rim and a one-hand slam.',
  requires: { ball: 'own', airborne: false },
  target: { kind: 'none' },
  phases: [['gather', SUPER.gather], ['dunk', 2.2]],
  commitAt: 'gather', resolveAt: { phase: 'dunk', at: 0 },
  cancelOn: ['stun', 'ballLost', 'dead'],
  whiff: 'refund',
  interruptible: true,
  copy: { ok: true, why: 'works alone: a dunk through the shared finish from the 2-point area', followups: 'none' },
  check(ctx) {
    const p = ctx.p, E = ctx.engine, pl = playOf(ctx.layer);
    if (!pl) return NEED_PLAY;
    if (moveBusy(p)) return 'busy';
    const s = spot(p, E);
    if (!s || !inTwo(p, E)) return SUPER.toast;
    if (s.D < SUPER.minD) return 'too close';
    return slotBusy(ctx);
  },
  start(ctx) {
    const p = ctx.p, D = ctx.data, h = ctx.engine.attackHoop(p);
    D.hoop = h; D.from = at(p); D.d = rimD(p, h);
    occupy(ctx, [['gather', SUPER.gather]], { move: 'locked' });
    ctx.emit('star:superDunk', { stage: 'gather', at: D.from, hoop: h, d: D.d });
  },
  resolve(ctx) {
    const p = ctx.p, D = ctx.data, pl = playOf(ctx.layer);
    if (!p.ball) return { ok: false, reason: 'ball lost' };
    release(ctx, 'takeoff');
    const d = rimD(p, D.hoop), rise = clamp(d / SUPER.riseSpeed, SUPER.riseMin, SUPER.riseMax);
    const r = pl.finish.alleyOop(p, { ability: true, kind: 'dunk', rise, hang: SUPER.hang, args: { pose: 'dunk360One' } });
    if (!r?.ok && !r?.buffered) return { ok: false, reason: r?.reason || 'no dunk' };
    D.rise = rise; D.started = true; D.t1 = now(ctx);
    ctx.emit('star:superDunk', { stage: 'takeoff', at: at(p), hoop: D.hoop, rise, hang: SUPER.hang, d });
    watchScore(ctx, 'star:superDunk');
    return { ok: true, result: { d: +d.toFixed(2), rise: +rise.toFixed(3) } };
  },
  step(ctx) { dunkDone(ctx); },
});
// the dunk run started from an ability: the phase ends when the shared dunk action is over (made, blocked, lost)
function dunkDone(ctx) {
  const pl = playOf(ctx.layer), D = ctx.data;
  if (!pl || !D.started || D.over) return;
  if (now(ctx) - D.t1 > 0.05 && !pl.actions.is(ctx.p, ACT.DUNK)) { D.over = true; ctx.next(); }
}
// one 'score' event per run when its own dunk is made (the shared scoring decided it; this only reports it)
function watchScore(ctx, type, extra = {}) {
  const p = ctx.p, D = ctx.data;
  if (D.offScore) return;
  D.offScore = ctx.bus.on(SHOOT_EV.SCORED, (e) => {
    const rec = e.rec, who = e.who || rec?.by;
    if (who !== p || D.scored) return;
    D.scored = true;
    ctx.emit(type, { stage: 'score', at: at(p), points: rec?.pts ?? null, kind: rec?.anime ?? null, ...extra });
  });
  ctx.onEnd(() => { D.offScore?.(); D.offScore = null; });
}

// ================================================================ V (off ball): SPRINT
const SPRINT_STATUS = 'star.sprint.speed';
registerAbility({
  id: 'star.sprint', name: 'SPRINT', kind: 'base', cooldown: SPRINT.cooldown, icon: ICONS.sprint,
  ai: { cat: 'move', risk: 0.3 },
  desc: 'Off the ball: a burst of speed for a few seconds. Run into the ball handler and you take it - unless he dribbles you off your feet.',
  requires: { ball: 'none' },
  target: { kind: 'none' },
  overlap: true,                      // a movement state: his other moves (Sky Leap, the Zone) stay usable
  phases: [['prep', SPRINT.prep], ['run', SPRINT.dur]],
  commitAt: 'prep', resolveAt: { phase: 'run', at: 0 },
  cancelOn: ['stun', 'dead'],
  interruptible: true,
  copy: { ok: true, why: 'works alone: a speed state and one contact steal on the borrower', followups: 'none' },
  start(ctx) {
    const p = ctx.p, D = ctx.data;
    D.from = at(p); D.contact = null;
    ctx.emit('star:sprint', { stage: 'prep', at: D.from });
  },
  resolve(ctx) {
    const p = ctx.p, D = ctx.data, pl = playOf(ctx.layer);
    D.s = ctx.layer.status.apply(p, speedStatus(SPRINT_STATUS, SPRINT.speed, SPRINT.dur + 0.05, p, ctx.ab.id));
    refreshMods(pl, p);
    ctx.onEnd(() => { ctx.layer.status.remove(p, SPRINT_STATUS, 'sprint end'); refreshMods(playOf(ctx.layer), p); });
    ctx.emit('star:sprint', { stage: 'run', at: at(p), dur: SPRINT.dur, mul: SPRINT.speed });
    return { ok: true, result: { mul: SPRINT.speed } };
  },
  step(ctx) {
    const p = ctx.p, D = ctx.data;
    if (ctx.phase !== 'run' || D.contact) return;
    // a ball in his own hands (a catch) ends the sprint (older wiki wording: "coming in contact with the ball")
    if (p.ball) { D.contact = { result: 'ball' }; ctx.emit('star:sprint', { stage: 'end', at: at(p), why: 'ball' }); ctx.next(); return; }
    const q = sprintTarget(ctx);
    if (!q) return;
    const r = sprintSteal(ctx, q);
    D.contact = r;
    ctx.emit('star:sprint', { stage: r.result, at: at(p), victim: q, ball: q.ball ? { x: q.ball.x, y: q.ball.y, z: q.ball.z } : null });
    if (SPRINT.endOnContact) ctx.next();
  },
});
// the opposing ball handler Star's body is in contact with (in the game, on the floor or barely off it)
function sprintTarget(ctx) {
  const p = ctx.p, E = ctx.engine;
  for (const q of E.opponentsOf(p)) {
    if (!q.ball || !E.inPlay(q) || q.down) continue;
    if (D2(p.pos, q.pos) <= SPRINT.contactR + 1e-9) return q;
  }
  return null;
}
// the automatic steal on contact: an ability steal through the play layer's steal authority (dribble frames ankle-break
// STAR, i-frames refuse); on the Styles-only path the engine's steal
function sprintSteal(ctx, q) {
  const p = ctx.p, pl = playOf(ctx.layer);
  if (pl) {
    const r = pl.steal.resolveAbility(p, q);
    if (r.ok) return { result: 'steal' };
    return { result: r.reason === 'ankle' ? 'ankle' : 'refused', why: r.reason };
  }
  if (ctx.status.hasFlag(q, 'noStrip')) return { result: 'refused', why: 'protected' };
  const r = ctx.engine.steal(q, p, { how: 'sprint' });
  return r?.ok ? { result: 'steal' } : { result: 'refused', why: r?.reason || 'refused' };
}

// ================================================================ V (on ball): DRIVE
function driveRoute(ctx) {
  const p = ctx.p, E = ctx.engine, pl = playOf(ctx.layer), h = E.attackHoop(p);
  if (!h) return { why: 'no hoop' };
  const dir = ctx.intent?.dir && (ctx.intent.dir.x || ctx.intent.dir.y) ? unit(ctx.intent.dir.x, ctx.intent.dir.y) : toHoop(p, h);
  const f = defenderInFront(p, E, dir, { range: DRIVE.frontRange, cone: DRIVE.frontCone });
  let side = (p.dr?.hand ?? 1) >= 0 ? 1 : -1;
  if (ctx.layer.rng.pending(p, FORCE.driveSide)) side = ctx.rngFor(FORCE.driveSide).next() === 'left' ? -1 : 1;
  const R = { x: -dir.y, y: dir.x };
  const clampP = (x, y) => E.clampToBounds(x, y, DRIVE.margin);
  if (f) {
    const q = f.q, F = unit(q.pos.x - p.pos.x, q.pos.y - p.pos.y), Rq = { x: -F.y, y: F.x };
    for (const s of [side, -side]) {
      const raw = { x: q.pos.x + F.x * DRIVE.behind + Rq.x * s * DRIVE.side, y: q.pos.y + F.y * DRIVE.behind + Rq.y * s * DRIVE.side };
      const c = clampP(raw.x, raw.y);
      if (D2(c, raw) < 0.75 && (c.x - q.pos.x) * F.x + (c.y - q.pos.y) * F.y > 1) return { variant: 'defender', q, side: s, dir, exit: c, hoop: h };
    }
  }
  // no defender (or no room past him): the documented crossover + spin dash, forward, clamped to the court
  const cross = clampP(p.pos.x + R.x * side * DRIVE.crossSide, p.pos.y + R.y * side * DRIVE.crossSide);
  const raw = { x: cross.x + dir.x * DRIVE.spinDist, y: cross.y + dir.y * DRIVE.spinDist };
  let end = clampP(raw.x, raw.y);
  // stop at the dunk spot rather than run under the rim
  const rimStop = DRIVE.autoDunkD * 0.6;
  if (Math.hypot(end.x - h.x, end.y - h.y) < rimStop) { const u = unit(cross.x - h.x, cross.y - h.y); end = clampP(h.x + u.x * rimStop, h.y + u.y * rimStop); }
  return { variant: 'open', q: null, side, dir, cross, exit: end, hoop: h, blockedBy: f?.q || null };
}
registerAbility({
  id: 'star.drive', name: 'DRIVE', kind: 'base', cooldown: DRIVE.cooldown, icon: ICONS.drive,
  ai: { cat: 'move', risk: 0.25, dist: DRIVE.spinDist },
  desc: 'With the ball: a crossover and a drive past the man in front - or, with nobody there, a crossover and a spin dash. Reach the basket and it ends in a dunk.',
  requires: { ball: 'own', airborne: false },
  target: { kind: 'none' },
  phases: [['cross', DRIVE.cross], ['go', 1.3], ['carry', DRIVE.carry], ['finish', 2]],
  commitAt: 'cross', resolveAt: { phase: 'go', at: 0 },
  cancelOn: ['stun', 'ballLost', 'dead'],
  whiff: 'refund',
  interruptible: true,
  copy: { ok: true, why: 'works alone: a drive with its two variants; the auto dunk through the shared finish', followups: 'none' },
  check(ctx) {
    const p = ctx.p;
    if (!playOf(ctx.layer)) return NEED_PLAY;
    if (moveBusy(p)) return 'busy';
    const r = driveRoute(ctx);
    if (r.why) return r.why;
    return slotBusy(ctx);
  },
  start(ctx) {
    const p = ctx.p, D = ctx.data, pl = playOf(ctx.layer), r = driveRoute(ctx);
    Object.assign(D, { route: r, from: at(p), variant: r.variant, q: r.q, side: r.side, dunk: null, inRange: false });
    const prot = DRIVE.protect ? [[PROT.STEAL, PROT_KIND.DRIBBLE, 'cross'], [PROT.STEAL_ABILITY, PROT_KIND.DRIBBLE, 'cross'], [PROT.STEAL, PROT_KIND.DRIBBLE, 'go'], [PROT.STEAL_ABILITY, PROT_KIND.DRIBBLE, 'go']] : [];
    occupy(ctx, [['cross', DRIVE.cross], ['go', 1.3]], { protect: prot, move: 'free' });
    // the crossover's lateral step (the no-defender variant), or a short step toward his side (the defender variant)
    const c = r.variant === 'open' ? r.cross : ctx.engine.clampToBounds(p.pos.x + -r.dir.y * r.side * 1.2, p.pos.y + r.dir.x * r.side * 1.2, DRIVE.margin);
    const d = pl.move.dash(p, { to: c, dur: DRIVE.cross, ball: 'carry', act: slotId(ctx.ab.id), face: Math.atan2(r.dir.y, r.dir.x) });
    D.dash = d.ok ? d.handle : null;
    ctx.emit('star:drive', { stage: 'cross', at: D.from, variant: r.variant, side: r.side, victim: r.q, exit: r.exit });
  },
  resolve(ctx) {
    const p = ctx.p, E = ctx.engine, D = ctx.data, pl = playOf(ctx.layer);
    if (!p.ball) return { ok: false, reason: 'ball lost' };
    D.dash?.stop?.('go'); D.dash = null;
    // the route again from where everyone stands now (the defender may have stepped)
    let exit = D.route.exit;
    if (D.variant === 'defender' && D.q) {
      const r = driveRoute(ctx);
      if (r.variant === 'defender' && r.q === D.q) exit = r.exit;
      // the bypassed defender: no body contact with him while Star slips past
      const q = D.q;
      D.phaseOff = E.addBodyPairFilter((a, b) => ((a === p && b === q) || (a === q && b === p) ? false : undefined));
      ctx.onEnd(() => { D.phaseOff?.(); D.phaseOff = null; });
    }
    const dist = D2(p.pos, exit), speed = D.variant === 'defender' ? DRIVE.bypassSpeed : DRIVE.spinSpeed;
    if (dist > 0.5) {
      const r = pl.move.dash(p, { to: exit, speed, ball: 'carry', act: slotId(ctx.ab.id), face: Math.atan2(exit.y - p.pos.y, exit.x - p.pos.x) });
      D.dash = r.ok ? r.handle : null;
    }
    D.exit = { x: exit.x, y: exit.y };
    ctx.emit('star:drive', { stage: D.variant === 'defender' ? 'bypass' : 'spin', at: at(p), exit: D.exit, victim: D.q, variant: D.variant });
    return { ok: true, result: { variant: D.variant, exit: { x: +exit.x.toFixed(2), y: +exit.y.toFixed(2) }, victim: D.q?.name ?? null } };
  },
  step(ctx) {
    const p = ctx.p, D = ctx.data, pl = playOf(ctx.layer), E = ctx.engine;
    if (!pl) return;
    if (ctx.phase === 'finish') { dunkDone(ctx); return; }
    if (ctx.phase !== 'go' && ctx.phase !== 'carry') return;
    // the defender variant: past him, the drive carries on toward the rim
    if (ctx.phase === 'go' && D.variant === 'defender' && D.dash?.done && !D.second) {
      D.second = true;
      const h = D.route.hoop, u = unit(p.pos.x - h.x, p.pos.y - h.y), stop = DRIVE.autoDunkD * 0.6;
      const to = E.clampToBounds(h.x + u.x * stop, h.y + u.y * stop, DRIVE.margin);
      if (D2(to, p.pos) > 1) { const r = pl.move.dash(p, { to, speed: DRIVE.spinSpeed, ball: 'carry', act: slotId(ctx.ab.id), face: Math.atan2(to.y - p.pos.y, to.x - p.pos.x) }); D.dash = r.ok ? r.handle : null; }
    }
    // the automatic dunk: only from a legitimate dunk spot (the shared finish's own kind(), inside autoDunkD)
    if (!D.dunk && p.ball && p.grounded && rimD(p, D.route.hoop) <= DRIVE.autoDunkD && pl.finish.kind(p) === 'dunk') {
      D.dash?.stop?.('dunk'); D.dash = null;
      release(ctx, 'dunk');
      const r = pl.finish.begin(p, { kind: 'dunk' });
      D.dunk = { ok: !!(r?.ok || r?.buffered), reason: r?.reason ?? null };
      if (D.dunk.ok) {
        D.started = true; D.t1 = now(ctx);
        watchScore(ctx, 'star:drive');
        ctx.emit('star:drive', { stage: 'dunk', at: at(p), hoop: D.route.hoop });
        ctx.next(); if (ctx.phase === 'go') ctx.next();
      }
    }
  },
  enter: {
    finish(ctx) {
      const D = ctx.data;
      if (!D.started) { D.over = true; ctx.emit('star:drive', { stage: 'end', at: at(ctx.p), why: 'out of range' }); ctx.next(); }
    },
  },
  end(ctx) { const d = ctx.data.dash; if (d && !d.done) d.stop?.('end'); },
});

// ================================================================ the backboard self-pass (Meteor Strike, Self-Oop)
// One authoritative ball: possessed -> released at the glass (play.aerial.boardPass: a toss reserved to Star) ->
// backboard contact (hoop.js stepBall, the real bounce) -> the airborne chase of the actual ball -> Star's catch inside
// his moving catch volume -> the dunk commitment (play.finish.alleyOop with the move's rise / hang) -> the score once.
// A miss (the window, a stun, a dead ball) leaves the ball loose for anybody: no score is forced.
function boardMove(C, type, eligible) {
  return {
    check(ctx) {
      const p = ctx.p;
      if (!playOf(ctx.layer)) return NEED_PLAY;
      if (moveBusy(p)) return 'busy';
      const r = eligible(ctx);
      if (r) return r;
      return slotBusy(ctx);
    },
    start(ctx) {
      const p = ctx.p, D = ctx.data;
      D.hoop = ctx.engine.attackHoop(p); D.from = at(p);
      occupy(ctx, [['windup', C.windup], ['throw', C.throwT]], { move: 'locked' });
      ctx.emit(type, { stage: 'windup', at: D.from, hoop: D.hoop });
    },
    resolve(ctx) {
      const p = ctx.p, D = ctx.data, pl = playOf(ctx.layer);
      if (!p.ball) return { ok: false, reason: 'ball lost' };
      release(ctx, 'throw');
      const B = pl.aerial.boardPass(p, {
        hoop: D.hoop, aimZ: C.aimZ, speed: C.speed, catchZ: C.catchZ, kind: ctx.ab.id, source: ctx.ab.id,
        catch: { zMin: C.catchZMin, zMax: C.catchZMax, r: C.catchR, window: C.window, delay: 0.15, descending: true },
        allow: [ACT.DUNK, ACT.LAYUP, ACT.JUMP], allowAbilities: [ctx.ab.id],
        onCatch: (e) => boardCatch(ctx, C, type, e), onMiss: (why) => boardMiss(ctx, type, why),
      });
      if (!B?.ok) return { ok: false, reason: B?.reason || 'no throw' };
      const t = now(ctx), pr = B.prediction;
      D.pred = pr; D.tThrow = t; D.prevVx = null; D.ball = B.ball || null;
      if (pr?.at) {
        const tUp = Math.sqrt((2 * C.leap) / G);
        D.tCatch = t + pr.catchT; D.tLaunch = D.tCatch - tUp; D.spot = { x: pr.at.x, y: pr.at.y };
      } else { D.tCatch = t + 0.9; D.tLaunch = t + 0.3; D.spot = null; }
      ctx.emit(type, { stage: 'throw', at: at(p), hoop: D.hoop, vel: B.vel, hit: pr?.hit ?? null, catchAt: pr?.at ?? null, hitT: pr?.hitT ?? null, catchT: pr?.catchT ?? null });
      watchScore(ctx, type);
      return { ok: true, result: { hitT: pr?.hitT != null ? +pr.hitT.toFixed(3) : null, catchT: pr?.catchT != null ? +pr.catchT.toFixed(3) : null } };
    },
    step(ctx) {
      const p = ctx.p, D = ctx.data, pl = playOf(ctx.layer), E = ctx.engine;
      if (!pl) return;
      if (ctx.phase === 'slam') { dunkDone(ctx); return; }
      if (ctx.phase !== 'chase' || D.caught || D.missed) return;
      // (its own ball: a lobby has many)
      const b = D.ball && E.gameBalls().includes(D.ball) ? (D.ball.heldBy ? null : D.ball) : E.gameBalls().find((x) => !x.heldBy) || null;
      // the real board contact: the ball's run at the glass turns back off its face
      if (b && D.hoop && !D.board) {
        const toward = b.vx * D.hoop.dir;
        if (D.prevVx != null && D.prevVx < -0.5 && toward > 0 && Math.abs(b.x - D.hoop.boardX) < 1.6) {
          D.board = { x: b.x, y: b.y, z: b.z, t: now(ctx) };
          ctx.emit(type, { stage: 'board', at: { x: D.hoop.boardX, y: b.y, z: b.z }, ball: { x: b.x, y: b.y, z: b.z }, vel: { vx: b.vx, vy: b.vy, vz: b.vz } });
          // the real bounce is known: the run and the leap re-aim at where THIS ball comes down (the throw's prediction
          // drifts several feet on a wide angle, and he used to leap at the wrong side of the rim)
          // (a ball that comes off the glass low leaves no time for the full leap: he meets it further down its fall,
          // with the jump that height needs - the earliest point of its way down he can still get up to)
          const f = pl.aerial.predictFall?.({ x: b.x, y: b.y, z: b.z, vx: b.vx, vy: b.vy, vz: b.vz }, { catchZ: 3 });
          if (f?.at && !D.launched) {
            let pick = null, need = C.leap;
            for (const q of f.path || []) {
              if (q.z > C.catchZ + 0.5) continue;
              const h = clamp(q.z - (C.catchZMin + C.catchZMax) / 2, 1.5, C.leap), up = Math.sqrt((2 * h) / G);
              if (q.t >= up + Math.max(0, D2(p.pos, q) - C.airMax * up * 0.7) / C.runSpeed) { pick = q; need = h; break; }
            }
            pick = pick || f.path?.[f.path.length - 1] || f.at;
            const sp = E.clampToBounds(pick.x, pick.y, 1), tUp = Math.sqrt((2 * need) / G);
            D.spot = { x: sp.x, y: sp.y }; D.tCatch = now(ctx) + (pick.t ?? f.t); D.tLaunch = D.tCatch - tUp; D.need = need;
            if (D.run && D.run !== true && !D.run.done) D.run.stop?.('reaim');
            D.run = null;
          }
        }
        D.prevVx = toward;
      }
      const t = now(ctx);
      if (!D.launched) {
        const tUp = Math.sqrt((2 * C.leap) / G);
        const aim = D.spot || (b ? { x: b.x, y: b.y } : null);
        // on the floor: run at the spot until a leap of tUp s at airMax can cover what is left
        if (aim && !D.run) {
          const reach = C.airMax * tUp * 0.7, d = D2(p.pos, aim);
          if (d > reach) {
            const u = unit(aim.x - p.pos.x, aim.y - p.pos.y), to = E.clampToBounds(aim.x - u.x * reach, aim.y - u.y * reach, 1);
            const r = pl.move.dash(p, { to, speed: C.runSpeed, ball: 'none', face: Math.atan2(u.y, u.x) });
            D.run = r.ok ? r.handle : true;
            if (r.ok) ctx.emit(type, { stage: 'run', at: at(p), to });
          } else D.run = true;
        }
        // (never before the glass: until the bounce is seen the landing spot is only a guess)
        if (t >= D.tLaunch - 1e-9 && (D.board || t >= D.tThrow + (D.pred?.hitT ?? 0.5) + 0.25)) {
          if (D.run && D.run !== true && !D.run.done) D.run.stop?.('leap');
          const full = D.need ?? C.leap, up = Math.sqrt((2 * full) / G);
          const left = Math.max(0.2, D.tCatch - t), hgt = left < up ? Math.max(1.5, 0.5 * G * left * left) : full;
          const target = D.board && D.spot ? D.spot : b ? { x: b.x, y: b.y } : aim || at(p);
          const speed = Math.min(C.airMax, D2(target, p.pos) / Math.max(0.2, Math.min(left, tUp)));
          D.rise = pl.aerial.rise(p, { height: hgt, toward: target, speed, source: ctx.ab.id });
          D.launched = !!D.rise; D.tUp = t;
          if (D.launched) ctx.emit(type, { stage: 'leap', at: at(p), height: hgt, toward: target });
        }
      } else if (D.rise?.state && b) {
        // in the air: honest steering at the actual ball (where it is now), never past airMax
        // (while the ball is still above his hands: at the spot it is coming down to)
        D.rise.state.toward = D.spot && b.z > (p.z || 0) + C.catchZMax ? D.spot : { x: b.x, y: b.y };
      }
    },
    end(ctx) { const D = ctx.data; D.rise?.stop?.('end'); if (D.run && D.run !== true && !D.run.done) D.run.stop?.('end'); },
  };
}
function boardCatch(ctx, C, type, e) {
  const p = ctx.p, D = ctx.data, pl = playOf(ctx.layer);
  if (ctx.run.done) return;
  D.caught = { at: e.at, t: now(ctx) };
  D.rise?.stop?.('caught');
  ctx.emit(type, { stage: 'catch', at: { x: e.at.x, y: e.at.y, z: e.at.z }, z: p.z || 0 });
  const r = pl.finish.alleyOop(p, { ability: true, kind: 'dunk', rise: C.dunkRise, hang: C.hang, args: { force: true, pose: type === 'star:selfOop' ? 'reverseDunk' : 'dunkOneHigh' } });
  D.dunk = { ok: !!(r?.ok || r?.buffered), reason: r?.reason ?? null };
  if (D.dunk.ok) { D.started = true; D.t1 = now(ctx); ctx.emit(type, { stage: 'dunk', at: at(p), hoop: D.hoop }); }
  else ctx.emit(type, { stage: 'kept', at: at(p), why: D.dunk.reason });
  if (ctx.phase === 'chase') ctx.next();
}
function boardMiss(ctx, type, why) {
  const D = ctx.data;
  if (D.caught || D.missed || ctx.run.done) return;
  D.missed = why || 'missed';
  D.rise?.stop?.('missed');
  ctx.emit(type, { stage: 'miss', at: at(ctx.p), why: D.missed });
  if (ctx.phase === 'chase') { D.over = true; ctx.next(); }
}

// ================================================================ C (awakened): METEOR STRIKE
const meteorEligible = (ctx) => {
  const p = ctx.p, E = ctx.engine, s = spot(p, E);
  if (!s || !inTwo(p, E)) return METEOR.toast;
  if (s.depth < METEOR.minDepth || s.D < METEOR.minD) return 'too close to the glass';
  return null;
};
registerAbility({
  id: 'star.meteor', name: 'METEOR STRIKE', kind: 'awakened', cooldown: 0, uses: METEOR.uses, icon: ICONS.meteor,
  ai: { cat: 'score', risk: 0.2 },
  desc: 'Once per Awakening, inside the 3-point line: hurl the ball off the backboard, chase it into the sky, catch it and slam it down like a meteor.',
  requires: { ball: 'own', awakened: true, airborne: false },
  target: { kind: 'none' },
  phases: [['windup', METEOR.windup], ['throw', METEOR.throwT], ['chase', METEOR.chaseMax], ['slam', METEOR.finishMax]],
  commitAt: 'windup', resolveAt: { phase: 'throw', at: 0 },
  cancelOn: ['stun', 'ballLost', 'dead'],
  whiff: 'refund',
  interruptible: true,
  copy: { ok: false, why: 'a once-per-Awakening ultimate tied to Star\'s Awakening (awakened moves are never copied or stolen)' },
  ...boardMove(METEOR, 'star:meteor', meteorEligible),
});

// ================================================================ B (awakened): SELF-OOP
const selfOopEligible = (ctx) => {
  const p = ctx.p, E = ctx.engine, s = spot(p, E);
  if (!s || !inThree(p, E)) return SELFOOP.toast;
  if (s.D > SELFOOP.maxD) return SELFOOP.farToast;
  if (s.depth < METEOR.minDepth) return SELFOOP.toast;
  return null;
};
registerAbility({
  id: 'star.selfOop', name: 'SELF-OOP', kind: 'awakened', cooldown: 0, uses: SELFOOP.uses, icon: ICONS.selfOop,
  ai: { cat: 'score', risk: 0.2 },
  desc: 'Once per Awakening, from the 3-point area: throw it off the glass, run it down, rise and finish your own alley-oop with a reverse slam (worth 2).',
  requires: { ball: 'own', awakened: true, airborne: false },
  target: { kind: 'none' },
  phases: [['windup', SELFOOP.windup], ['throw', SELFOOP.throwT], ['chase', SELFOOP.chaseMax], ['slam', SELFOOP.finishMax]],
  commitAt: 'windup', resolveAt: { phase: 'throw', at: 0 },
  cancelOn: ['stun', 'ballLost', 'dead'],
  whiff: 'refund',
  interruptible: true,
  copy: { ok: false, why: 'a once-per-Awakening ultimate tied to Star\'s Awakening' },
  ...boardMove(SELFOOP, 'star:selfOop', selfOopEligible),
});

// ================================================================ V (awakened): STAR DRIVE -> STAR PASS
// One linked transaction (play.link, kind 'star.starDrive'): available -> the first pass committed (a use spent) ->
// in flight -> the teammate CATCHES that ball (else cancelled: an interception keeps its result, the ball is never
// forced back) -> both advance (a speed state on both) -> the off-ball follow-up STAR PASS (the slot's off-ball side) ->
// the forced return pass (the link's token check: the teammate still holds THAT ball) -> Star's catch -> the
// under-the-leg dunk (when legitimately in range) -> resolved. The Star Drive run lives (free, not blocking) until the
// link ends, so the finish is classified as Star Drive's (parity dunk.source).
export const LINK_KIND = 'star.starDrive';
const ADV_STATUS = 'star.drive.advance';
registerUseGroup({ id: STARDRIVE.group, abilities: ['star.starDrive'], uses: STARDRIVE.uses, spendOn: ['star.starDrive'], spend: 'commit', refill: 'awaken' });
function mateOk(p, q, E) { return !!q && q !== p && E.inPlay(q) && !q.down && E.sameTeam(p, q); }
function driveMate(ctx) {
  const p = ctx.p, E = ctx.engine, pl = playOf(ctx.layer);
  if (mateOk(p, ctx.intent?.to, E)) return ctx.intent.to;
  const hq = pl?.pass?.target?.(p);
  if (mateOk(p, hq, E)) return hq;
  // the reference-compatible pick when nobody is under the aim: the nearest teammate in the game
  let best = null, bd = Infinity;
  for (const q of E.teammatesOf(p)) { if (!mateOk(p, q, E)) continue; const d = D2(p.pos, q.pos); if (d < bd) { bd = d; best = q; } }
  return best;
}
export function starLink(pl, p) { const L = pl?.link?.of?.(p); return L && L.kind === LINK_KIND && L.by === p && L.state === 'open' ? L : null; }
registerAbility({
  id: 'star.starDrive', name: 'STAR DRIVE', kind: 'awakened', cooldown: STARDRIVE.cooldown, icon: ICONS.starDrive,
  ai: { cat: 'pass', risk: 0.2 },
  desc: 'Awakened, with the ball (up to 5 times): pass to a teammate and both of you sprint ahead. Then STAR PASS forces the ball back to you for an under-the-leg dunk. A pass that is not caught ends it.',
  requires: { ball: 'own', awakened: true },
  target: { kind: 'none' },
  phases: [['windup', STARDRIVE.windup], ['link', STARDRIVE.catchWindow + STARDRIVE.follow + STARPASS.returnWindow + STARPASS.finishMax + 1]],
  commitAt: 'windup', resolveAt: { phase: 'link', at: 0 },
  freeFrom: 'link',                   // the transaction lives on without blocking Star Pass or his other moves
  cancelOn: ['stun', 'ballLost', 'dead'],
  interruptible: false,               // the link itself decides when it is over (interception, leave, dead ball, time)
  copy: { ok: false, why: 'an awakened synchronized move tied to Star\'s Awakening and use counter' },
  check(ctx) {
    const pl = playOf(ctx.layer);
    if (!pl?.link) return NEED_PLAY;
    if (starLink(pl, ctx.p)) return 'busy';
    if (!driveMate(ctx)) return STARDRIVE.toastNoMate;
    return slotBusy(ctx);
  },
  start(ctx) {
    const p = ctx.p, D = ctx.data;
    D.mate = driveMate(ctx); D.from = at(p);
    occupy(ctx, [['windup', STARDRIVE.windup]], { move: 'slow:0.5' });
    ctx.emit('star:starDrive', { stage: 'windup', at: D.from, mate: D.mate });
  },
  resolve(ctx) {
    const p = ctx.p, D = ctx.data, pl = playOf(ctx.layer), E = ctx.engine, q = D.mate;
    const refund = (why) => { if (!STARDRIVE.spendOnFail || why === 'refused') ctx.layer.abilities.refundUse(p, STARDRIVE.group); return { ok: false, reason: why }; };
    if (!p.ball) return refund('ball lost');
    if (!mateOk(p, q, E)) return refund('refused');
    release(ctx, 'pass');
    const L = pl.link.open({ kind: LINK_KIND, by: p, partner: q, window: STARDRIVE.catchWindow + STARDRIVE.follow + STARPASS.returnWindow + STARPASS.finishMax, data: { star: p, mate: q },
      onEnd: (L2, why) => linkEnded(ctx, L2, why) });
    const r = pl.pass.throw(p, { to: q, category: STARDRIVE.category, speed: STARDRIVE.passSpeed, named: true, style: 'star' });
    if (!r?.ok) { L.cancel('refused'); return refund('refused'); }
    D.L = L;
    L.expectCatch(p, q, { window: STARDRIVE.catchWindow, onCatch: (L2) => driveAdvance(ctx, L2) });
    const G0 = ctx.layer.abilities.useGroup(p, STARDRIVE.group);
    ctx.emit('star:starDrive', { stage: 'pass', at: at(p), mate: q, link: L.id, usesLeft: G0?.left ?? null, category: STARDRIVE.category });
    return { ok: true, result: { mate: q.name, link: L.id } };
  },
  step(ctx) {
    const p = ctx.p, D = ctx.data;
    if (ctx.phase !== 'link') return;
    if (!D.L || D.L.state !== 'open') { ctx.next(); return; }
    // the Awakening ending before the return is asked for ends the sequence (Star Pass is an awakened move)
    if (!p.anime?.awaken?.active && !D.returning) D.L.cancel('awaken end');
  },
  end(ctx) {
    const D = ctx.data;
    if (D.L && D.L.state === 'open') D.L.cancel('ended');
    clearAdvance(ctx);
  },
});
function driveAdvance(ctx, L) {
  const p = ctx.p, D = ctx.data, q = L.partner, pl = playOf(ctx.layer);
  L.mark('advance');
  // "both sprint forward": a short speed state on both (family 'speed': no stacking with another speed buff)
  for (const a of [p, q]) { ctx.layer.status.apply(a, speedStatus(ADV_STATUS, STARDRIVE.advanceMul, STARDRIVE.follow, p, 'star.starDrive', a === p)); refreshMods(pl, a); }
  D.adv = true;
  ctx.emit('star:starDrive', { stage: 'received', at: at(q), star: p, mate: q, link: L.id, toast: STARDRIVE.toastFollow, window: STARDRIVE.follow });
}
function clearAdvance(ctx) {
  const D = ctx.data, pl = playOf(ctx.layer);
  if (!D.adv) return;
  D.adv = false;
  for (const a of ctx.world.athletes) if (ctx.layer.status.remove(a, ADV_STATUS, 'star drive end')) refreshMods(pl, a);
}
function linkEnded(ctx, L, why) {
  const D = ctx.data;
  clearAdvance(ctx);
  ctx.emit('star:starDrive', { stage: L.state === 'done' ? 'done' : 'cancel', at: at(ctx.p), why, link: L.id, mate: L.partner });
  if (!ctx.run.done && ctx.phase === 'link') ctx.next();
  void D;
}
registerAbility({
  id: 'star.starPass', name: 'STAR PASS', kind: 'awakened', cooldown: 0, icon: ICONS.starPass,
  ai: { cat: 'pass', risk: 0.1 },
  desc: 'After Star Drive, off the ball: your teammate is forced to pass it back to you, and you finish under the leg.',
  requires: { ball: 'none', awakened: true },
  target: { kind: 'none' },
  phases: [['call', STARPASS.call], ['return', STARPASS.returnWindow], ['finish', STARPASS.finishMax]],
  commitAt: 'call', resolveAt: { phase: 'return', at: 0 },
  cancelOn: ['stun', 'dead'],
  whiff: 'refund',
  interruptible: true,
  copy: { ok: false, why: 'the follow-up of Star Drive\'s linked transaction' },
  check(ctx) {
    const pl = playOf(ctx.layer);
    if (!pl?.link) return NEED_PLAY;
    const L = starLink(pl, ctx.p);
    if (!L) return STARPASS.toastNoLink;
    if (!L.holds(L.partner)) return STARPASS.toast;
    return null;
  },
  start(ctx) {
    const p = ctx.p, D = ctx.data, pl = playOf(ctx.layer);
    D.L = starLink(pl, p); D.mate = D.L?.partner || null; D.from = at(p);
    ctx.emit('star:starPass', { stage: 'call', at: D.from, mate: D.mate, link: D.L?.id ?? null });
  },
  resolve(ctx) {
    const p = ctx.p, D = ctx.data, pl = playOf(ctx.layer), L = D.L;
    if (!L || L.state !== 'open') return { ok: false, reason: STARPASS.toastNoLink };
    if (!L.holds(D.mate)) return { ok: false, reason: STARPASS.toast };
    L.mark('returning');
    const driveRun = ctx.layer.abilities.running(p).find((r) => r.ab.id === 'star.starDrive' && !r.done);
    if (driveRun) driveRun.data.returning = true;
    const r = L.returnPass(D.mate, p, { category: STARPASS.category, speed: STARPASS.returnSpeed, window: STARPASS.returnWindow, style: 'star', onCatch: () => passCatch(ctx) });
    if (!r?.ok) return { ok: false, reason: r?.reason || 'refused' };
    ctx.emit('star:starPass', { stage: 'return', at: at(D.mate), to: p, mate: D.mate, link: L.id });
    return { ok: true, result: { mate: D.mate.name } };
  },
  step(ctx) {
    const D = ctx.data;
    if (ctx.phase === 'finish') { if (D.started) dunkDone(ctx); else ctx.next(); return; }
    if (ctx.phase === 'return' && D.L && D.L.state !== 'open' && !D.caught) ctx.next();
  },
});
function passCatch(ctx) {
  const p = ctx.p, D = ctx.data, pl = playOf(ctx.layer), L = D.L, E = ctx.engine;
  if (D.caught) return;
  D.caught = true;
  L.mark('finish');
  const s = spot(p, E), h = s?.h, d = h ? rimD(p, h) : Infinity;
  ctx.emit('star:starPass', { stage: 'catch', at: at(p), mate: D.mate });
  // the under-the-leg dunk only from a legitimate place (inside the arc on the attacking half, within finishD); the
  // ordinary catch action ends first (as the reaction's finisher does), so the finish can start on the catch frame
  if (s && inTwo(p, E) && d <= STARPASS.finishD) {
    pl.actions.end?.(p, 'star pass', ACT.CATCH);
    const rise = clamp(d / STARPASS.riseSpeed, STARPASS.riseMin, STARPASS.riseMax);
    const r = pl.finish.alleyOop(p, { ability: true, kind: 'dunk', rise, hang: STARPASS.hang, args: { pose: 'underLegDunk' } });
    if (r?.ok || r?.buffered) {
      D.started = true; D.t1 = now(ctx);
      watchScore(ctx, 'star:starPass', { assist: D.mate });
      ctx.emit('star:starPass', { stage: 'dunk', at: at(p), hoop: h, mate: D.mate, rise });
    } else ctx.emit('star:starPass', { stage: 'kept', at: at(p), why: r?.reason || 'no dunk' });
  } else ctx.emit('star:starPass', { stage: 'kept', at: at(p), why: 'out of range' });
  L.done('finished');
  if (ctx.phase === 'return') ctx.next();
}

// ================================================================ T: Zone ANIMALISTIC
export const ANIMAL_STATUS = { speed: 'star.animalistic.speed', body: 'star.animalistic.body' };
registerZone({
  id: 'star.animalistic', name: 'ANIMALISTIC', style: ID, dur: ANIMAL.dur,
  blurb: 'Jump higher, run faster, and keep your block window open longer.',
  // directive 11 (docs/anime/zones.md): what this Zone does, general (any Style) or Style-specific
  components: [
    { id: 'jump', kind: 'general', tag: 'jump', text: 'Jump higher' },
    { id: 'speed', kind: 'general', tag: 'movement', text: 'Run faster' },
    { id: 'block', kind: 'general', tag: 'blocking', text: 'Your block window stays open longer' },
  ],
  start(ctx) {
    const p = ctx.p, pl = playOf(ctx.layer);
    ctx.apply(p, { ...speedStatus(ANIMAL_STATUS.speed, ANIMAL.speed, ctx.left, p, 'star.animalistic', false), source: 'star.animalistic' });
    ctx.apply(p, { id: ANIMAL_STATUS.body, name: 'ANIMALISTIC', cat: 'buff', family: 'star.animalistic', source: 'star.animalistic', by: p, dur: ctx.left,
      caps: { 'pp.jump.height': { mul: ANIMAL.jump }, 'pp.block.active.to': { mul: ANIMAL.blockTo } } });
    refreshMods(pl, p);
    ctx.emit('star:animalistic', { stage: 'on', at: at(p) });
  },
  end(ctx) {
    const p = ctx.p, pl = playOf(ctx.layer);
    ctx.layer.status.remove(p, ANIMAL_STATUS.speed, 'zone end'); ctx.layer.status.remove(p, ANIMAL_STATUS.body, 'zone end');
    refreshMods(pl, p);
    ctx.emit('star:animalistic', { stage: 'off', at: at(p) });
  },
});

// ================================================================ Phantom x Star: the finisher (the partner side)
// play/reactions.js fires the reaction (Phantom's Bullet Pass to a Star teammate in an active Sprint on the attacking
// half heading to that hoop; both moves spent), reserves the two and the ball, and when STAR catches the cinematic pass
// calls this. STAR's own finish: his Sprint ends, he elevates and dunks through the shared finish (the dunk's
// reservation kind 'star-phantom' = parity dunk.source's reaction row), 2 points to him, the assist to Phantom. Works
// for any human / AI mix: nothing here reads who controls either athlete. A catch too far out is just a catch.
export function reactionFinish(ctx) {
  const pl = ctx.play, L = ctx.layer, q = ctx.q, p = ctx.p, E = L.engine;
  if (!pl || !q?.ball) return false;
  for (const run of L.abilities.running(q)) if (run.ab.id === 'star.sprint' && !run.done) L.abilities.cancelRun(run, 'reaction');
  pl.actions.end?.(q, 'reaction', ACT.CATCH);
  const h = E.attackHoop(q), d = h ? rimD(q, h) : Infinity;
  if (!h || d > REACTION.finishD) {
    L.bus.emit('star:reaction', { who: q, partner: p, stage: 'kept', at: at(q), why: 'too far' });
    return { ok: false, kept: true };
  }
  const rise = d > 15 ? REACTION.riseFar : REACTION.rise;
  // (a reservation of Star alone, no ball: the slam releases the ball itself; its kind classifies the impact)
  const t = pl.reserve.take({ by: q, who: [], ball: false, kind: PLAY.reactionKind, prio: 3, allow: [ACT.DUNK, ACT.LAYUP], cancelOn: ['leave', 'dead'], dur: 1, data: { combo: REACTION.combo, partner: p } });
  const r = pl.finish.alleyOop(q, { ability: true, kind: 'dunk', rise, hang: REACTION.hang, args: { pose: 'dunkOneHigh', combo: REACTION.combo } });
  const ok = !!(r?.ok || r?.buffered);
  // (the oop dunk has no gather time: finish.js stamped the source at its gather inside this call; the reservation has
  // done its job and ends now, so it never blocks Star after the dunk)
  if (t?.ok && t.R.state === 'live') { if (ok) t.R.end('gathered'); else t.R.cancel('no dunk'); }
  if (ok) {
    let done = false;
    const off = L.bus.on(SHOOT_EV.SCORED, (e) => {
      if (done || (e.who || e.rec?.by) !== q) return;
      done = true; off();
      L.bus.emit('star:reaction', { who: q, partner: p, stage: 'score', at: at(q), points: e.rec?.pts ?? null, assist: p, combo: REACTION.combo });
    });
    E.after?.(rise + REACTION.hang + 1.5, () => { if (!done) { done = true; off(); } });
  }
  L.bus.emit('star:reaction', { who: q, partner: p, stage: ok ? 'finish' : 'kept', at: at(q), hoop: h, rise, combo: REACTION.combo, why: ok ? null : r?.reason ?? null });
  return { ok, reason: r?.reason ?? null };
}
registerReactionFinisher(REACTION.id, reactionFinish);

// ================================================================ the Style
registerStyle({
  id: ID, name: 'STAR', title: 'The Airborne Meteor', rarity: 'legendary',
  desc: 'Power forward (Basketball: Zero Star; Taiga Kagami). An explosive athlete with an unmatched leap: soar past defenders and throw thunderous dunks.',
  blurb: 'Leap for balls nobody else can reach, sprint through ball handlers, dunk from anywhere inside the arc, then hit the court like a meteor.',
  palette: PALETTE,
  passive: null,
  // official tiles: C "Super Dunk / Sky Leap", V "Drive / Dash (Sprint)"; awakened C Meteor Strike, V Star Drive ->
  // Star Pass, B Self-oop
  slots: { a1: { onBall: 'star.superDunk', offBall: 'star.skyLeap' }, a2: { onBall: 'star.drive', offBall: 'star.sprint' } },
  moves: [['C', 'SUPER DUNK (with the ball)'], ['C', 'SKY LEAP (without)'], ['V', 'DRIVE (with the ball)'], ['V', 'SPRINT (without)'], ['G', AWAKEN.name],
    ['C', 'METEOR STRIKE (awakened)'], ['V', 'STAR DRIVE / STAR PASS (awakened, 5 uses)'], ['B', 'SELF-OOP (awakened)'], ['T', 'ANIMALISTIC']],
  zoneInfo: [{ id: 'star.animalistic', name: 'ANIMALISTIC', blurb: 'Jump higher, run faster, and keep your block window open longer.' }],
  zones: ['star.animalistic'],
  awakening: {
    id: 'star.awaken', name: AWAKEN.name, requires: AWAKEN.requiresBall ? { ball: 'own' } : null, dur: AWAKEN.dur,
    slots: { a1: 'star.meteor', a2: { onBall: 'star.starDrive', offBall: 'star.starPass' }, a3: 'star.selfOop' }, cine: AWAKEN.cine,
    start(ctx) { ctx.emit('star:awaken', { stage: 'start', at: at(ctx.p), line: AWAKEN.line }); },
    end(ctx, why) { ctx.emit('star:awaken', { stage: 'end', at: at(ctx.p), why }); },
  },
  ai: AI,
  dev: {
    forces: [
      { label: 'Drive: left', key: FORCE.driveSide, value: 'left' },
      { label: 'Drive: right', key: FORCE.driveSide, value: 'right' },
    ],
    // vertical overlays (world pixels): the Sky Leap catch volume's footprint and, while airborne, a height tick
    draw(c, p, layer, PPF) {
      const dot = (x, y, col) => { c.fillStyle = col; c.fillRect(Math.round(x * PPF), Math.round(y * PPF), 1, 1); };
      for (let a = 0; a < Math.PI * 2; a += 0.2) dot(p.pos.x + Math.cos(a) * SKY.catchR, p.pos.y + Math.sin(a) * SKY.catchR, PALETTE.gold);
      const z = p.z || 0;
      for (let k = 0; k < Math.min(40, Math.round(z * 2)); k++) dot(p.pos.x + 1.5, p.pos.y - k * 0.25, PALETTE.orange);
    },
  },
});

// ---------------------------------------------------------------- presentation (the page only)
export async function install(anime) {
  const [{ installFx }, { installSfx }, { installCine }] = await Promise.all([import('./fx.js'), import('./sfx.js'), import('./cine.js')]);
  installSfx(anime);
  installCine(anime);
  return installFx(anime);
}
export { AI };
