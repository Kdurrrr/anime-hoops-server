// FETCH - the loose-ball predator (request 11 §13; docs/anime/fetch.md). Gameplay only: registers the Style and its
// abilities on import, headless-safe. install(anime) loads the presentation (fx.js, sfx.js, cine.js, live.js: the live
// Awakening cinematic and the ultimate overlay are registered from there, page only). No Zone (none is documented).
//
//   C  fetch.dive     DIVE: without the ball, at a loose ball (a miss off the rim, a block, a knock-away - never one in
//                     a player's hands or still in a shot's or a pass's flight): a crouch, a low flat dive at where the
//                     ball will be (its path run forward on the engine's own air physics), the arms out; the hands take
//                     it only if they really meet it (horizontal distance and height against his reach) - not
//                     guaranteed. Then he rolls with the momentum and gets up. Refused when there is no loose ball at
//                     all (the game's own toast).
//   V  fetch.floater  FLOATER: with the ball, in the paint: a euro step (a sell step to one side, a long step back
//                     across - the ball moves to the finishing hand), a short rise and a soft one-hand release on a
//                     noticeably high arc. A real shot: blockable from the second step and early in the flight, rolled
//                     on its own seeded stream against the universal odds (distance, contest, movement). 2 points.
//   G  APEX PREDATOR  the Awakening (must hold the ball) - the awakened C becomes Catch, one use
//   C* fetch.catch    CATCH: without the ball, an opponent's shot or pass in the air: a fast full-stretch dive at the
//                     point its path comes into reach, and the hands take it - an interception (a pass: the ability
//                     intercept rule; a shot: judged a miss, then his). Refused when nothing of theirs is in the air.
//
// Outcomes through the play layer only (play.move dashes, play.ball transfers, play.pass.interceptRule, play.block
// sources, play.shoot launch); 'fetch:*' bus events with exact positions; the floater's make / miss is the only roll
// (its own stream). With the play layer off, Dive and Catch run on the engine (drive, grab) and the Floater refuses.
import { registerStyle } from '../../core/style.js';
import { registerAbility } from '../../core/ability.js';
import { EV, PROT } from '../../play/contracts.js';
import { airborne, faceBody, launch, rimOf, flightTime } from '../../play/shoot.js';
import { P } from '../../parity/index.js';
import { BALL_R } from '../../../hoop.js';
import { reachTop, looseBalls, enemyAir, meetPlan } from './reach.js';
import { G } from '../../../mathx.js';
import { ID, PALETTE, DIVE, FLOATER, AWAKEN, CATCH, RNG } from './config.js';
import { playOf, slotId, slotBusy, occupy, release } from './play.js';
import { unit, D2, at, r2, rimOfP, rimDist, toRim, inPaint, fwdOf, wrap, turnToward } from './court.js';
import { ICONS } from './icons.js';
import { AI } from './ai.js';
import { moveBusy } from '../../core/moves.js';

const NEEDS_PLAY = 'needs the play layer';
const SUB = 1 / 120;                     // the sim substep (sim.js SUBSTEP): an ability's own swept test
const eidOf = (ctx, move) => `fetch.${move}@${ctx.p.anime?.key ?? ctx.p.name}@${Math.round(ctx.layer.now() * 120)}`;
const ang = (u) => Math.atan2(u.y, u.x);
const rot = (u, a) => ({ x: u.x * Math.cos(a) - u.y * Math.sin(a), y: u.x * Math.sin(a) + u.y * Math.cos(a) });
function leg(ctx, { dir, dist = null, speed, dur, face = undefined }) {
  const pl = playOf(ctx.layer), p = ctx.p, ball = p.ball ? 'carry' : undefined, sp = speed ?? dist / Math.max(1e-6, dur);
  const r = pl ? pl.move.dash(p, { dir, speed: sp, dur, ball, face, act: slotId(ctx.ab.id) }) : ctx.engine.drive(p, { dir, speed: sp, dur, ball });
  return r?.ok ? r.handle : null;
}
function stopLeg(ctx, why) { const h = ctx.data.leg; ctx.data.leg = null; if (h && !h.done) h.stop?.(why); }
function endRun(ctx, why) { ctx.layer.abilities?.cancelRun?.(ctx.run, why); }

// the hands' point ahead of the body and whether ball b is in them now (the reach height included)
function inHands(p, b, heading, capture, ahead, hop) {
  const f = fwdOf(heading), hx = p.pos.x + f.x * ahead, hy = p.pos.y + f.y * ahead;
  return Math.hypot(b.x - hx, b.y - hy) <= capture && b.z <= reachTop(p, hop) && b.z >= -BALL_R - 0.1;
}

// ---------------------------------------------------------------- the dive itself (Dive and Catch share it)
// launch: a heading at the meeting point, a flat airborne arc that lands at the end of the dive
function launchDive(ctx, K, to, leapZ = 0) {
  const p = ctx.p, D = ctx.data, E = ctx.engine;
  const dx = to.x - p.pos.x, dy = to.y - p.pos.y, d = Math.hypot(dx, dy);
  D.heading = d > 0.3 ? Math.atan2(dy, dx) : (p.facing || 0);
  const travel = Math.max(1.5, Math.min(K.speed * K.maxDur, d - K.ahead * 0.5));
  D.diveDur = Math.max(0.2, travel / K.speed);
  const end = E.clampToBounds(p.pos.x + Math.cos(D.heading) * travel, p.pos.y + Math.sin(D.heading) * travel, K.margin);
  const tr = Math.hypot(end.x - p.pos.x, end.y - p.pos.y);
  if (tr > 0.3) D.leg = leg(ctx, { dir: fwdOf(D.heading), speed: K.speed, dur: Math.min(D.diveDur, tr / K.speed) + 0.02, face: D.heading });
  // a flat arc that lands at the end of the dive, or (Catch at a high ball) a leap: up to leapZ ft, landing later
  airborne(p, Math.max((G * D.diveDur) / 2, Math.sqrt(2 * G * Math.max(0, leapZ))));
  faceBody(p, D.heading);
  D.sinceSteer = 0;
}
// each step of the dive: re-aim within the turn rate at the ball's predicted point; true = the dive is over
function steerDive(ctx, K, h, predict) {
  const p = ctx.p, D = ctx.data;
  D.sinceSteer += h;
  const down = p.grounded || (p.z || 0) < 0.05;
  if ((ctx.phaseT >= D.diveDur - 1e-9 || (D.leg && D.leg.done && ctx.phaseT > 0.08)) && (down || ctx.phaseT >= D.diveDur + 0.5)) return true;
  if (!predict || D.sinceSteer + 1e-9 < K.seg) return false;
  const want = Math.atan2(predict.y - p.pos.y, predict.x - p.pos.x);
  const nh = turnToward(D.heading, want, K.turnRate * D.sinceSteer);
  D.sinceSteer = 0;
  if (Math.abs(wrap(nh - D.heading)) < 0.02) return false;
  D.heading = nh;
  const left = D.diveDur - ctx.phaseT;
  stopLeg(ctx, 'steer');
  if (left > 0.03) D.leg = leg(ctx, { dir: fwdOf(nh), speed: K.speed, dur: left + 0.02, face: nh });
  faceBody(p, nh);
  return false;
}
// on the floor: he rolls on with some of the momentum, then gets up
function rollOn(ctx, K, slide) {
  const p = ctx.p, D = ctx.data;
  stopLeg(ctx, 'roll');
  const sp = K.speed * slide;
  if (sp > 0.5 && K.roll > 0) D.leg = leg(ctx, { dir: fwdOf(D.heading), speed: sp, dur: K.roll, face: D.heading });
}

// ================================================================ C (no ball): DIVE
registerAbility({
  id: 'fetch.dive', name: 'DIVE', kind: 'base', cooldown: DIVE.cooldown, icon: ICONS.dive,
  ai: { cat: 'recover', risk: 0.2, dist: DIVE.speed * DIVE.maxDur },
  desc: 'Without the ball: dive at a loose ball (a miss, a block, a knock-away). Your hands must really reach it - not guaranteed.',
  requires: { ball: 'none', airborne: false },
  target: { kind: 'none' },
  phases: [['crouch', DIVE.crouch], ['dive', DIVE.maxDur], ['roll', DIVE.roll], ['recover', DIVE.recover]],
  commitAt: 'crouch', resolveAt: { phase: 'dive', at: 0 },
  cancelOn: ['stun', 'dead'],
  interruptible: false,
  whiff: 'full',
  copy: { ok: true, why: 'works alone: a dive of the borrower at a loose ball', followups: 'none' },
  check(ctx) {
    const p = ctx.p, pl = playOf(ctx.layer);
    if (moveBusy(p)) return 'busy';
    if (!looseBalls(p, ctx.engine, pl).length) return DIVE.noBall;
    return slotBusy(ctx);
  },
  start(ctx) {
    const p = ctx.p, D = ctx.data, E = ctx.engine, pl = playOf(ctx.layer);
    D.eid = eidOf(ctx, 'dive');
    // the ball: the one his hands can meet soonest, else the nearest (a dive at it can still whiff)
    let best = null;
    for (const b of looseBalls(p, E, pl)) {
      const m = meetPlan(p, b, { ...DIVE, plant: DIVE.crouch, horizon: DIVE.crouch + DIVE.maxDur, ahead: DIVE.handAhead });
      const k = m ? m.t : 10 + Math.hypot(b.x - p.pos.x, b.y - p.pos.y);
      if (!best || k < best.k) best = { b, m, k };
    }
    D.ball = best?.b || null; D.plan = best?.m || null;
    occupy(ctx, [['crouch', DIVE.crouch], ['dive', DIVE.maxDur], ['roll', DIVE.roll], ['recover', DIVE.recover]], { move: 'scripted' });
    pl?.move.script(p, { vx: p.vel.x * 0.3, vy: p.vel.y * 0.3, face: D.ball ? Math.atan2(D.ball.y - p.pos.y, D.ball.x - p.pos.x) : p.facing });
    ctx.emit('fetch:dive', { stage: 'crouch', at: at(p), ball: D.ball ? { x: D.ball.x, y: D.ball.y, z: D.ball.z } : null, reach: !!D.plan, eid: D.eid });
  },
  resolve(ctx) {
    const p = ctx.p, D = ctx.data, E = ctx.engine, pl = playOf(ctx.layer), b = D.ball;
    pl?.move.script(p, null);
    if (!b || b.heldBy || !E.gameBalls().includes(b)) { D.gone = true; ctx.emit('fetch:dive', { stage: 'gone', at: at(p), eid: D.eid }); return { ok: false, reason: 'gone' }; }
    // re-plan from where it is now (the crouch let it move)
    D.plan = meetPlan(p, b, { ...DIVE, plant: 0, horizon: DIVE.maxDur, ahead: DIVE.handAhead }) || D.plan;
    const to = D.plan || { x: b.x + (b.vx || 0) * 0.3, y: b.y + (b.vy || 0) * 0.3 };
    launchDive(ctx, { ...DIVE, ahead: DIVE.handAhead }, to);
    ctx.emit('fetch:dive', { stage: 'dive', at: at(p), to: { x: to.x, y: to.y }, heading: D.heading, reach: !!D.plan, eid: D.eid });
    return { ok: true, result: { reach: !!D.plan } };
  },
  step(ctx, h) {
    const p = ctx.p, D = ctx.data, pl = playOf(ctx.layer), E = ctx.engine, b = D.ball;
    if (ctx.phase !== 'dive' || D.gone) return;
    if (p.ball) { if (!D.caught) { D.caught = true; ctx.emit('fetch:dive', { stage: 'catch', at: at(p), z: r2(p.z || 0), eid: D.eid }); } ctx.next(); return; }
    // somebody else took it, or it went out: the dive goes on to the floor empty-handed
    if (b && (b.heldBy || !E.gameBalls().includes(b))) { if (!D.missed) { D.missed = 'taken'; ctx.emit('fetch:dive', { stage: 'miss', why: 'taken', at: at(p), eid: D.eid }); } }
    else if (b && inHands(p, b, D.heading, DIVE.capture, DIVE.handAhead, DIVE.hop)) {
      const r = pl ? pl.ball.transfer(b, p, 'recover') : E.grab(p, b, { how: 'recover' });
      if (r?.ok) { D.caught = true; ctx.emit('fetch:dive', { stage: 'catch', at: at(p), ball: { x: b.x, y: b.y, z: r2(b.z) }, z: r2(p.z || 0), eid: D.eid }); ctx.next(); return; }
    }
    const pr = b && !D.missed ? { x: b.x + (b.vx || 0) * 0.12, y: b.y + (b.vy || 0) * 0.12 } : null;
    if (steerDive(ctx, DIVE, h, pr)) ctx.next();
  },
  enter: {
    roll(ctx) {
      const D = ctx.data;
      if (!D.caught && !D.missed && !D.gone) { D.missed = 'short'; ctx.emit('fetch:dive', { stage: 'miss', why: D.plan ? 'short' : 'reach', at: at(ctx.p), eid: D.eid }); }
      rollOn(ctx, DIVE, D.gone ? 0 : DIVE.rollSlide);
      ctx.emit('fetch:dive', { stage: 'roll', at: at(ctx.p), heading: D.heading ?? ctx.p.facing, caught: !!D.caught, eid: D.eid });
    },
    recover(ctx) {
      const p = ctx.p;
      stopLeg(ctx, 'recover'); p.vel.x *= 0.2; p.vel.y *= 0.2;
      ctx.emit('fetch:dive', { stage: 'recover', at: at(p), caught: !!ctx.data.caught, eid: ctx.data.eid });
    },
  },
  end(ctx) { stopLeg(ctx, 'ability end'); playOf(ctx.layer)?.move.script(ctx.p, null); ctx.emit('fetch:dive', { stage: 'end', at: at(ctx.p), caught: !!ctx.data.caught, eid: ctx.data.eid }); },
});

// ================================================================ V (ball, paint): FLOATER
// the side the finish goes to: away from the nearest defender across the line to the rim (no defender: his right)
function finishSide(p, E, u) {
  let best = null, bd = 14;
  for (const q of E.opponentsOf(p)) {
    if (!E.inPlay(q) || q.down) continue;
    const d = D2(q.pos, p.pos);
    if (d < bd) { bd = d; best = q; }
  }
  if (!best) return 1;
  const cross = (best.pos.x - p.pos.x) * u.y - (best.pos.y - p.pos.y) * u.x;       // >0: the defender on his right
  return cross > 0 ? -1 : 1;
}
function rollMake(ctx, chance) {
  const p = ctx.p;
  if (ctx.layer.rng.pending(p, RNG.floater)) { const v = ctx.rngFor(RNG.floater).next(); return v === 'make' || v === true; }
  return ctx.rngFor(RNG.floater).next() < chance;
}
registerAbility({
  id: 'fetch.floater', name: 'FLOATER', kind: 'base', cooldown: FLOATER.cooldown, icon: ICONS.floater,
  ai: { cat: 'finish', risk: 0.25, dist: 0 },
  desc: 'With the ball, in the paint: a euro step and a soft one-hand floater on a high arc. Worth 2. Blockable.',
  requires: { ball: 'own', airborne: false },
  target: { kind: 'none' },
  phases: [['step1', FLOATER.step1], ['step2', FLOATER.step2], ['rise', FLOATER.rise], ['fly', FLOATER.follow2]],
  commitAt: 'step1', resolveAt: { phase: 'step1', at: 0 },
  cancelOn: ['stun', 'dead'],
  interruptible: false,
  copy: { ok: true, why: 'works alone: a euro step and a floater of the borrower', followups: 'none' },
  check(ctx) {
    if (!playOf(ctx.layer)) return NEEDS_PLAY;
    if (!inPaint(ctx.p, ctx.engine)) return FLOATER.notPaint;
    return slotBusy(ctx);
  },
  resolve(ctx) {
    const p = ctx.p, D = ctx.data, E = ctx.engine, pl = playOf(ctx.layer);
    D.eid = eidOf(ctx, 'floater');
    const u = toRim(p, E), c = rimOfP(p, E);
    D.u = u; D.side = finishSide(p, E, u);
    // never past the rim: the steps shrink close in (he finishes ~4 ft out at the least)
    const room = Math.max(0, rimDist(p, E) - 4), k = Math.min(1, room / (FLOATER.step1Dist * Math.cos(FLOATER.step1Ang) + FLOATER.step2Dist * Math.cos(FLOATER.step2Ang) + 1e-6));
    D.k = Math.max(0.45, k);
    occupy(ctx, [['step1', FLOATER.step1], ['step2', FLOATER.step2], ['rise', FLOATER.rise]], { protect: [], move: 'scripted' });
    // blockable: the held ball from the second step (the clip's "block after the first step"), the early flight
    const off = pl.block.addSource(() => {
      if ((ctx.phase === 'step2' || ctx.phase === 'rise') && p.ball && !D.released) return [{ ball: p.ball, by: p, kind: 'shot', held: true }];
      if (D.fb && D.tRel != null && ctx.layer.now() - D.tRel <= D.tau * FLOATER.blockFlight && !D.fb.heldBy && !(D.fb.shot?.judged)) return [{ ball: D.fb, by: p, kind: 'shot', held: false }];
      return [];
    });
    ctx.onEnd(off);
    const d1 = rot(u, -D.side * FLOATER.step1Ang);
    D.leg = leg(ctx, { dir: d1, dist: FLOATER.step1Dist * D.k, dur: FLOATER.step1, face: ang(u) });
    ctx.emit('fetch:floater', { stage: 'step1', at: at(p), side: -D.side, dir: d1, rim: c, eid: D.eid });
    return { ok: true, result: { side: D.side } };
  },
  step(ctx) {
    const p = ctx.p, D = ctx.data;
    if (!D.eid) return;
    // the ball gone before the release: blocked out of his hands, or stripped
    if (!D.released && !p.ball) {
      D.lost = true; stopLeg(ctx, 'lost');
      ctx.emit('fetch:floater', { stage: D.blocked ? 'blocked' : 'lost', at: at(p), by: D.blocked && D.blocked !== true ? D.blocked : null, eid: D.eid });
      endRun(ctx, D.blocked ? 'blocked' : 'ball lost'); return;
    }
    if (ctx.phase === 'rise') { p.vel.x = 0; p.vel.y = 0; faceBody(p, ang(D.u)); }
    if (ctx.phase === 'fly' && D.rec && D.rec.judged && !D.judged) {
      D.judged = true;
      ctx.emit('fetch:floater', { stage: D.rec.scored ? 'make' : 'miss', at: D.rec.scored ? rimOfP(p, ctx.engine) : at(p), pts: D.rec.matchPts ?? D.rec.pts ?? null, eid: D.eid });
      ctx.next();
    }
  },
  enter: {
    step2(ctx) {
      const p = ctx.p, D = ctx.data;
      if (!p.ball) return;
      stopLeg(ctx, 'step2');
      const d2 = rot(D.u, D.side * FLOATER.step2Ang);
      D.leg = leg(ctx, { dir: d2, dist: FLOATER.step2Dist * D.k, dur: FLOATER.step2, face: ang(D.u) });
      ctx.emit('fetch:floater', { stage: 'step2', at: at(p), side: D.side, dir: d2, eid: D.eid });
    },
    rise(ctx) {
      const p = ctx.p, D = ctx.data, pl = playOf(ctx.layer);
      if (!p.ball) return;
      stopLeg(ctx, 'rise');
      pl?.move.script(p, { vx: 0, vy: 0, face: ang(D.u) });
      airborne(p, G * FLOATER.rise);
      ctx.emit('fetch:floater', { stage: 'rise', at: at(p), side: D.side, eid: D.eid });
    },
    // the release at the apex: one hand, high, soft; a noticeably high arc
    fly(ctx) {
      const p = ctx.p, D = ctx.data, E = ctx.engine, pl = playOf(ctx.layer);
      release(ctx, 'release');
      pl?.move.script(p, null);
      if (!p.ball) return;
      const hoop = E.attackHoop(p), c = rimOf(hoop), u = unit(c.x - p.pos.x, c.y - p.pos.y);
      const R = { x: p.pos.x + u.x * 0.5 + D.side * -u.y * 0.35, y: p.pos.y + u.y * 0.5 + D.side * u.x * 0.35, z: (p.z || 0) + FLOATER.relZ };
      const plan = pl.shoot.plan(p, { aim: { x: c.x, y: c.y }, hoop, R, speed: 0 });
      const odds = plan ? plan.odds : 0.5, chance = 1 - (1 - odds) * (1 - FLOATER.assist);
      const make = rollMake(ctx, chance);
      const off = P('shoot.missOff') * (ctx.rngFor(RNG.floater).next() < 0.5 ? 1 : -1);
      const T = make ? { x: c.x, y: c.y, z: c.z } : { x: c.x + u.x * off, y: c.y + u.y * off, z: c.z };
      const Dd = Math.hypot(c.x - R.x, c.y - R.y);
      D.tau = Math.max(FLOATER.arcMin, flightTime(Dd) * FLOATER.arc);
      const r = launch(pl, p, { R, T, tau: D.tau, hoop, kind: 'floater', info: { odds: +odds.toFixed(3), chance: +chance.toFixed(3), make, missBy: make ? null : plan?.missBy || 'distance' } });
      if (!r.ok) { ctx.emit('fetch:floater', { stage: 'lost', at: at(p), eid: D.eid }); endRun(ctx, 'refused'); return; }
      D.released = true; D.rec = r.rec; D.fb = r.ball || null; D.tRel = ctx.layer.now();
      pl.shoot.track?.(r.rec);
      ctx.free();
      ctx.emit('fetch:floater', { stage: 'release', at: at(p), ball: D.fb, R, tau: r2(D.tau), D: r2(Dd), odds: r2(odds), pts: r.rec.pts ?? FLOATER.pts, eid: D.eid });
    },
  },
  start(ctx) {
    const p = ctx.p, D = ctx.data;
    // EV.BLOCK { who, shooter }: his floater met a hand (held: knocked out of his hands; in the air: swatted)
    const off = ctx.bus.on(EV.BLOCK, (e) => { if (e.shooter === p && !D.blocked) { D.blocked = e.who || true; if (D.released) ctx.emit('fetch:floater', { stage: 'blocked', at: at(p), by: e.who || null, eid: D.eid }); } });
    ctx.onEnd(off);
  },
  end(ctx) {
    const D = ctx.data;
    stopLeg(ctx, 'ability end');
    playOf(ctx.layer)?.move.script(ctx.p, null);
    if (D.released && !D.judged && D.rec) {
      // the run ended with the ball still up: a short poll reads the judgment (the make / miss for fx)
      let left = 3; const E = ctx.engine, p = ctx.p, rec = D.rec, eid = D.eid, bus = ctx.bus;
      const poll = () => {
        if (rec.judged) { bus.emit('fetch:floater', { who: p, stage: rec.scored ? 'make' : 'miss', at: rec.scored ? rimOfP(p, E) : at(p), pts: rec.matchPts ?? rec.pts ?? null, eid }); return; }
        left -= 0.25; if (left > 0) E.after(0.25, poll);
      };
      E.after(0.25, poll);
    }
  },
});

// ================================================================ awakened C (no ball): CATCH
// what to dive at: the enemy ball in the air his hands can meet soonest, else the nearest one
function catchTarget(p, E, pl, horizon) {
  let best = null;
  for (const a of enemyAir(p, E, pl)) {
    const m = meetPlan(p, a.b, { ...CATCH, horizon, ahead: DIVE.handAhead });
    const k = m ? m.t : 10 + Math.hypot(a.b.x - p.pos.x, a.b.y - p.pos.y);
    if (!best || k < best.k) best = { ...a, m, k };
  }
  return best;
}
// the hands meet it: a pass through the ability-intercept rule, a shot judged a miss then taken. null = taken, else why not
function takeIt(ctx, a) {
  const p = ctx.p, E = ctx.engine, pl = playOf(ctx.layer), b = a.b;
  if (!pl) {
    if (a.kind === 'shot' && b.shot && !b.shot.judged) ctx.world.judge?.(b, false);
    const r = E.grab(p, b, { how: 'intercept' });
    return r?.ok ? null : r?.reason || 'missed';
  }
  if (a.kind === 'pass') {
    const F = pl.ball.flight?.();
    if (!F || F.ball !== b) return 'missed';
    const f = fwdOf(ctx.data.heading ?? p.facing ?? 0);
    const vol = { x: p.pos.x + f.x * DIVE.handAhead, y: p.pos.y + f.y * DIVE.handAhead, r: CATCH.capture, z0: -0.5, z1: reachTop(p, CATCH.hop) };
    const claim = pl.pass.interceptRule(p, F, { ability: true, vol, h: SUB });
    if (!claim) return F.protect?.has?.(PROT.INTERCEPT_ABILITY) || F.protect?.has?.(PROT.BALL) ? 'protected' : 'missed';
    const res = claim.apply();
    return res && p.ball ? null : res ? 'deflected' : 'missed';
  }
  // a shot: protected like a block would be (an unblockable window, a protected ball)
  const st = pl.ball.state?.();
  if (pl.protect.has(a.by, PROT.BLOCK_ABILITY) || pl.protect.has(a.by, PROT.BALL) || (st?.ball === b && (st.ctx?.protect?.has?.(PROT.BLOCK_ABILITY) || st.ctx?.protect?.has?.(PROT.BALL)))) return 'protected';
  const L = pl.ball.loose(b, { by: p, why: 'deflect' });
  if (!L.ok) return L.reason || 'missed';
  const r = pl.ball.transfer(b, p, 'intercept', { force: true });
  return r.ok ? null : r.reason || 'missed';
}
registerAbility({
  id: 'fetch.catch', name: 'CATCH', kind: 'awakened', cooldown: 0, uses: CATCH.uses, icon: ICONS.catch,
  ai: { cat: 'steal', risk: 0.1, dist: CATCH.speed * CATCH.maxDur },
  desc: "Once per Awakening, without the ball: dive after an opponent's shot or pass in the air and take it.",
  requires: { ball: 'none', awakened: true, airborne: false },
  target: { kind: 'none' },
  phases: [['plant', CATCH.plant], ['dive', CATCH.maxDur], ['roll', CATCH.roll], ['recover', CATCH.recover]],
  commitAt: 'plant', resolveAt: { phase: 'dive', at: 0 },
  cancelOn: ['stun', 'dead'],
  window: { dur: CATCH.openWindow, reasons: [CATCH.noShot] },   // (request 14 F-D: a reactive window - core/ability.js stepWatch)
  interruptible: false,
  copy: { ok: false, why: "a once-per-Awakening move tied to Fetch's Awakening" },
  check(ctx) {
    const p = ctx.p;
    if (moveBusy(p)) return 'busy';
    if (!enemyAir(p, ctx.engine, playOf(ctx.layer)).length) return CATCH.noShot;
    return slotBusy(ctx);
  },
  start(ctx) {
    const p = ctx.p, D = ctx.data, pl = playOf(ctx.layer);
    D.eid = eidOf(ctx, 'catch');
    D.t = catchTarget(p, ctx.engine, pl, CATCH.plant + CATCH.horizon);
    occupy(ctx, [['plant', CATCH.plant], ['dive', CATCH.maxDur], ['roll', CATCH.roll], ['recover', CATCH.recover]], { move: 'scripted' });
    pl?.move.script(p, { vx: 0, vy: 0, face: D.t ? Math.atan2(D.t.b.y - p.pos.y, D.t.b.x - p.pos.x) : p.facing });
    ctx.emit('fetch:catch', { stage: 'acquire', at: at(p), kind: D.t?.kind ?? null, ball: D.t ? { x: D.t.b.x, y: D.t.b.y, z: r2(D.t.b.z) } : null, to: D.t?.m ? { x: D.t.m.x, y: D.t.m.y } : null, victim: D.t?.by ?? null, eid: D.eid });
  },
  resolve(ctx) {
    const p = ctx.p, D = ctx.data, E = ctx.engine, pl = playOf(ctx.layer);
    pl?.move.script(p, null);
    // re-read the air: it may have been caught or judged during the plant
    D.t = catchTarget(p, E, pl, CATCH.horizon) || (D.t && enemyAir(p, E, pl).some((x) => x.b === D.t.b) ? D.t : null);
    if (!D.t) { D.gone = true; ctx.emit('fetch:catch', { stage: 'gone', at: at(p), eid: D.eid }); return { ok: false, reason: 'gone' }; }
    const b = D.t.b, to = D.t.m || { x: b.x + (b.vx || 0) * 0.35, y: b.y + (b.vy || 0) * 0.35 };
    // (a high ball: he leaps for it - the hands' reach over his standing reach, the body only as high as it must go)
    const leap = D.t.m ? Math.min(CATCH.leapMax, Math.max(0, D.t.m.z - (p.d?.standReach ?? 8.1) - 0.6)) : 0;
    launchDive(ctx, { ...CATCH, ahead: DIVE.handAhead }, to, leap);
    ctx.emit('fetch:catch', { stage: 'dive', at: at(p), to: { x: to.x, y: to.y }, heading: D.heading, kind: D.t.kind, reach: !!D.t.m, eid: D.eid });
    return { ok: true, result: { kind: D.t.kind, reach: !!D.t.m } };
  },
  step(ctx, h) {
    const p = ctx.p, D = ctx.data, E = ctx.engine, pl = playOf(ctx.layer);
    if (ctx.phase !== 'dive' || D.gone || D.caught) return;
    const a = D.t, b = a?.b;
    const still = b && enemyAir(p, E, pl, Infinity).some((x) => x.b === b);
    if (!still) { if (!D.missed) { D.missed = 'gone'; ctx.emit('fetch:catch', { stage: 'miss', why: 'gone', at: at(p), eid: D.eid }); } }
    else if (inHands(p, b, D.heading, CATCH.capture, DIVE.handAhead, CATCH.hop)) {
      const why = takeIt(ctx, a);
      if (!why) { D.caught = true; ctx.emit('fetch:catch', { stage: 'catch', at: at(p), kind: a.kind, victim: a.by, ball: { x: b.x, y: b.y, z: r2(b.z) }, eid: D.eid }); ctx.next(); return; }
      if (why === 'protected' && !D.missed) { D.missed = 'protected'; ctx.emit('fetch:catch', { stage: 'miss', why, at: at(p), eid: D.eid }); }
    }
    const pr = still && !D.missed ? { x: b.x + (b.vx || 0) * 0.1, y: b.y + (b.vy || 0) * 0.1 } : null;
    if (steerDive(ctx, { ...CATCH, turnRate: DIVE.turnRate * 1.4, seg: DIVE.seg }, h, pr)) ctx.next();
  },
  enter: {
    roll(ctx) {
      const D = ctx.data;
      if (!D.caught && !D.missed && !D.gone) { D.missed = 'short'; ctx.emit('fetch:catch', { stage: 'miss', why: D.t?.m ? 'short' : 'reach', at: at(ctx.p), eid: D.eid }); }
      rollOn(ctx, CATCH, D.gone ? 0 : DIVE.rollSlide);
      ctx.emit('fetch:catch', { stage: 'roll', at: at(ctx.p), heading: D.heading ?? ctx.p.facing, caught: !!D.caught, eid: D.eid });
    },
    recover(ctx) {
      const p = ctx.p;
      stopLeg(ctx, 'recover'); p.vel.x *= 0.2; p.vel.y *= 0.2;
      ctx.emit('fetch:catch', { stage: 'recover', at: at(p), caught: !!ctx.data.caught, eid: ctx.data.eid });
    },
  },
  end(ctx) { stopLeg(ctx, 'ability end'); playOf(ctx.layer)?.move.script(ctx.p, null); ctx.emit('fetch:catch', { stage: 'end', at: at(ctx.p), caught: !!ctx.data.caught, eid: ctx.data.eid }); },
});

// ================================================================ the Style
registerStyle({
  id: ID, name: 'FETCH', title: 'He Is Him', rarity: 'epic',
  desc: 'A defensive, explosive all-rounder built on loose balls (Basketball: Zero Fetch). "He is..HIM."',
  blurb: 'Dives on every loose ball, finishes in the paint with a high floater, and awakens to snatch shots and passes out of the air.',
  palette: PALETTE,
  passive: null,
  slots: { a1: 'fetch.dive', a2: 'fetch.floater' },
  moves: [['C', 'DIVE (without the ball)'], ['V', 'FLOATER (ball, paint)'], ['G', `${AWAKEN.name} (with the ball)`], ['C', 'CATCH (awakened, without the ball)']],
  zoneInfo: [],
  zones: [],
  awakening: {
    id: 'fetch.awaken', name: AWAKEN.name, requires: AWAKEN.requiresBall ? { ball: 'own' } : null, dur: AWAKEN.dur, endOnSpent: AWAKEN.endOnSpent,
    slots: { a1: 'fetch.catch', a2: 'fetch.floater' }, cine: AWAKEN.cine, hold: AWAKEN.hold,
    start(ctx) { ctx.emit('fetch:awaken', { stage: 'start', at: at(ctx.p) }); },
    end(ctx, why) { ctx.emit('fetch:awaken', { stage: 'end', at: at(ctx.p), why }); },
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
