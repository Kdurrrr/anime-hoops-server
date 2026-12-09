// CHUCK - the Egoist that misses 50% of his shots (request 11 §10; docs/anime/chuck.md). Gameplay only: registers the
// Style and its abilities on import, headless-safe (no DOM, no canvas). install(anime) loads the presentation (fx.js,
// sfx.js, cine.js, live.js: the live Awakening cinematic and the ultimate overlay, registered from there - never
// imported by the sim, so the room server's graph holds no presentation code).
//
//   C  chuck.heatCheck    HEAT CHECK: with the ball, a real backward hop (the body leaves the floor and lands ~6 ft
//                         further from the rim, facing it) and the universal jump shot - blockable, rolled on the
//                         usual odds with a modest share forgiven. Its range is a per-player value: the first reaches
//                         as far as any shot, every MADE Heat Check pushes the next one 4 ft further (3 at most); a
//                         miss or a block cools him back down. Refused "Too far away from hoop!" past it.
//   V  chuck.dribbleKing  DRIBBLE KING: one seeded roll at the press decides it (the same stance and crossovers either
//                         way, steal-proof dribble frames). Winning: a burst of separation and the defender in front
//                         goes down. Losing: halfway through the ball squirts loose in the wrong direction (a real
//                         loose ball anyone may take) and Chuck is briefly stunned.
//   G  THE WORST EGOIST   the Awakening (no condition) - B Let Me Cook!, one use
//   B  chuck.letMeCook    LET ME COOK!: with the ball on the opponent's half and a defender in front (refused
//                         otherwise). One seeded roll. Winning: the defender is held through six fast crossovers, folds
//                         (an ability ankle break), Chuck steps back and the shot is sure (a real flight, 2 or 3 by the
//                         spot, scored once by the world's judge). Losing: four slow awkward beats, a poor release off
//                         the front iron and back onto his own head: no points, the ball is his again.
//   (no Zone: the reference lists none and the request forbids inventing one)
//
// Everything outcome-bearing goes through the play layer (play.ball, the action slot and its protection windows,
// play.reserve, play.ankle, play/shoot launch). Every ability emits 'chuck:*' bus events with exact positions; fx /
// sfx / cine draw from them and decide nothing. Seeded streams only. With the play layer off (the Styles-only path),
// Heat Check and Dribble King use the engine recipes; Let Me Cook! refuses cleanly ('needs the play layer').
import { registerStyle } from '../../core/style.js';
import { registerAbility, getAbility } from '../../core/ability.js';
import { ACT, EV, PROT, PROT_KIND, CAUSE } from '../../play/contracts.js';
import { SHOOT_EV, solveFlight, rimOf, airborne, faceBody, launch, flightTime } from '../../play/shoot.js';
import { G } from '../../../mathx.js';
import { ID, PALETTE, HEAT, KING, AWAKEN, COOK, PLAY, FORCE, RNG, STATUS } from './config.js';
import { playOf, slotId, slotBusy, occupy, release } from './play.js';
import { unit, D2, at, r2, rimOfP, rimDist, toRim, opponentInFront } from './court.js';
import { ICONS } from './icons.js';
import { AI } from './ai.js';
import { moveBusy } from '../../core/moves.js';

const NEEDS_PLAY = 'needs the play layer';
// the move's event id (cine keys, late joiners): chuck.<move>@<athlete key>@<tick at 120 Hz>
const eidOf = (ctx, move) => `chuck.${move}@${ctx.p.anime?.key ?? ctx.p.name}@${Math.round(ctx.layer.now() * 120)}`;

// a dash leg: the play layer's dash (carry, the speed it asks), else the engine's drive
function leg(ctx, { dir, dist, dur, face = undefined }) {
  const pl = playOf(ctx.layer), p = ctx.p;
  const r = pl ? pl.move.dash(p, { dir, dist, dur, speed: dist / Math.max(1e-6, dur), ball: 'carry', face, act: slotId(ctx.ab.id) }) : ctx.engine.drive(p, { dir, dist, speed: dist / dur, ball: 'carry' });
  return r?.ok ? r.handle : null;
}
function stopLeg(ctx, why) { const h = ctx.data.leg; ctx.data.leg = null; if (h && !h.done) h.stop?.(why); }
// a lateral shift (a crossover), clamped to the legal court, by a scripted velocity for `dur`
function shift(ctx, vec, dur, face = null) {
  const p = ctx.p, E = ctx.engine, pl = playOf(ctx.layer);
  const to = E.clampToBounds(p.pos.x + vec.x, p.pos.y + vec.y, HEAT.margin);
  const vx = (to.x - p.pos.x) / dur, vy = (to.y - p.pos.y) / dur;
  if (pl) pl.move.script(p, { vx, vy, face });
  p.vel.x = vx; p.vel.y = vy;
  return to;
}
// a forced roll (dev / tests: layer.rng.force) or the seeded stream: true = the losing version
function rollLose(ctx, key, chance) {
  const p = ctx.p;
  if (ctx.layer.rng.pending(p, key)) { const v = ctx.rngFor(key).next(); return v === 'lose' || v === true; }
  return ctx.rngFor(key).next() < chance;
}

// ================================================================ C: HEAT CHECK
// the range progression: the ability's per-athlete record (a new Style or a new game starts it over)
const heatAb = () => getAbility('chuck.heatCheck');
export function heatOf(layer, p) { const ab = heatAb(); return ab && p?.anime ? layer.abilities.stateOf(p, ab).heat || 0 : 0; }
export const heatRange = (n) => HEAT.range0 + HEAT.step * Math.max(0, Math.min(HEAT.maxStacks, n | 0));
function setHeat(layer, p, n, why) {
  const ab = heatAb(); if (!ab || !p?.anime) return;
  const st = layer.abilities.stateOf(p, ab), was = st.heat || 0;
  st.heat = Math.max(0, Math.min(HEAT.maxStacks, n | 0));
  if (st.heat > 0) layer.status.apply(p, { id: STATUS.heat, source: 'chuck.heatCheck', by: p, cat: 'buff', name: 'HEAT', label: `HEAT x${st.heat}`, show: true, dur: Infinity, stack: 'replace', data: { n: st.heat } });
  else layer.status.remove(p, STATUS.heat, 'reset');
  if (st.heat !== was) layer.bus.emit('chuck:heat', { who: p, n: st.heat, was, range: heatRange(st.heat), why });
}
// the made / missed Heat Check: its shot record is followed to the world's judgment (rec.judged / rec.scored), by
// the run itself (it stays alive, freed, through the flight) or - if the run was cut short - by a short poll
function judgeHeat(ctx, D) {
  const rec = D.rec, p = ctx.p;
  if (!rec || D.judged || !rec.judged) return false;
  D.judged = true;
  if (rec.scored) setHeat(ctx.layer, p, heatOf(ctx.layer, p) + 1, 'make');
  else if (HEAT.resetOnMiss) setHeat(ctx.layer, p, 0, 'miss');
  ctx.emit('chuck:heatCheck', { stage: rec.scored ? 'make' : 'miss', at: rec.scored ? rimOfP(p, ctx.engine) : at(p), n: heatOf(ctx.layer, p), range: heatRange(heatOf(ctx.layer, p)), eid: D.eid });
  return true;
}
registerAbility({
  id: 'chuck.heatCheck', name: 'HEAT CHECK', kind: 'base', cooldown: HEAT.cooldown, icon: ICONS.heatCheck,
  ai: { cat: 'shot', risk: 0.2, dist: HEAT.range0 },
  desc: 'With the ball: jump back and let it fly. Every make pushes your next Heat Check further out; a miss cools you off. Blockable.',
  requires: { ball: 'own', airborne: false },
  target: { kind: 'none' },
  phases: [['gather', HEAT.gather], ['hop', HEAT.hop], ['land', HEAT.land], ['shot', HEAT.follow]],
  commitAt: 'gather', resolveAt: { phase: 'shot', at: 0 },
  cancelOn: ['stun', 'ballLost', 'dead'],
  interruptible: true,
  whiff: 'full',
  copy: { ok: true, why: 'works alone: a hop back and the borrower\'s own jump shot (his own Heat Check record)', followups: 'none' },
  check(ctx) {
    const p = ctx.p, E = ctx.engine;
    if (moveBusy(p)) return 'busy';
    if (!E.attackHoop(p)) return 'no hoop';
    // the hop lands backDist further out: the range is checked where the shot will go up
    if (rimDist(p, E) + HEAT.backDist > heatRange(heatOf(ctx.layer, p)) + 1e-9) return HEAT.tooFar;
    return slotBusy(ctx);
  },
  start(ctx) {
    const p = ctx.p, D = ctx.data, E = ctx.engine, pl = playOf(ctx.layer);
    D.eid = eidOf(ctx, 'heatCheck'); D.from = at(p);
    D.n = heatOf(ctx.layer, p); D.range = heatRange(D.n);
    D.F = toRim(p, E);
    if (pl) {
      occupy(ctx, [['gather', HEAT.gather], ['hop', HEAT.hop], ['land', HEAT.land]], { protect: PLAY.heatProtect, move: 'scripted' });
      // a block of the Heat Check (held or in its rise): the energy trail breaks at the contact, no range
      const offB = ctx.bus.on(EV.BLOCK, (e) => {
        if (e.shooter !== p || D.blocked) return;
        D.blocked = e.who || true;
        const b = e.ball || p.ball || null;
        ctx.emit('chuck:heatCheck', { stage: 'blocked', at: b ? { x: b.x, y: b.y, z: b.z } : at(p), by: e.who || null, n: D.n, eid: D.eid });
      });
      ctx.onEnd(offB);
      // the release of THIS shot: its rec is followed to the world's judgment (the progression)
      const offR = ctx.bus.on(SHOOT_EV.RELEASE, (e) => {
        if (e.who !== p || D.rec) return;
        D.rec = e.rec || null;
        ctx.emit('chuck:heatCheck', { stage: 'release', at: at(p), D: r2(rimDist(p, E)), pts: e.pts ?? null, n: D.n, eid: D.eid });
      });
      ctx.onEnd(offR);
      pl.move.script(p, { vx: 0, vy: 0, face: Math.atan2(D.F.y, D.F.x) });
      p.vel.x = 0; p.vel.y = 0;
    }
    faceBody(p, Math.atan2(D.F.y, D.F.x));
    ctx.emit('chuck:heatCheck', { stage: 'gather', at: D.from, n: D.n, range: D.range, eid: D.eid });
  },
  enter: {
    // the backward hop: real separation (the body moves and leaves the floor), facing the rim the whole way
    hop(ctx) {
      const p = ctx.p, D = ctx.data, E = ctx.engine, pl = playOf(ctx.layer);
      const back = { x: -D.F.x, y: -D.F.y }, face = Math.atan2(D.F.y, D.F.x);
      const to = E.clampToBounds(p.pos.x + back.x * HEAT.backDist, p.pos.y + back.y * HEAT.backDist, HEAT.margin);
      const dist = D2(to, p.pos);
      pl?.move.script(p, null);
      // the push covers the distance early; the body is still in the air when it ends, so it lands on two feet with no
      // speed left (a backward landing at speed is an awkward one: the rig would stumble and lose the ball)
      if (dist > 0.3) D.leg = leg(ctx, { dir: back, dist, dur: HEAT.hop - HEAT.stick, face });
      airborne(p, (G * (HEAT.hop + 0.02)) / 2);
      ctx.emit('chuck:heatCheck', { stage: 'hop', at: at(p), to, n: D.n, eid: D.eid });
    },
    land(ctx) {
      const p = ctx.p, D = ctx.data, pl = playOf(ctx.layer);
      stopLeg(ctx, 'land');
      p.vel.x = 0; p.vel.y = 0;
      pl?.move.script(p, { vx: 0, vy: 0, face: Math.atan2(D.F.y, D.F.x) });
      faceBody(p, Math.atan2(D.F.y, D.F.x));
      ctx.emit('chuck:heatCheck', { stage: 'land', at: at(p), eid: D.eid });
    },
  },
  // the release: the slot back, then the universal jump shot (its odds, contest, range; blocks meet it) with the range
  // stretched to this Heat Check's and a modest share of the miss chance forgiven
  resolve(ctx) {
    const p = ctx.p, D = ctx.data, E = ctx.engine, pl = playOf(ctx.layer);
    if (!p.ball) return { ok: false, reason: D.blocked ? 'blocked' : 'ball lost' };
    release(ctx, 'release');
    pl?.move.script(p, null);
    const c = rimOfP(p, E), aim = Math.atan2(c.y - p.pos.y, c.x - p.pos.x), d = rimDist(p, E);
    const caps = { 'pp.shoot.aimAssist': { add: HEAT.assist + HEAT.assistStep * D.n } };
    if (D.range > HEAT.range0) caps['pp.shoot.range.max'] = { add: D.range - HEAT.range0 };
    ctx.apply(p, { id: STATUS.heatShot, name: null, cat: 'buff', family: STATUS.heatShot, caps, dur: 1.6, show: false });
    let r;
    if (pl) r = pl.shoot.begin(p, { aim, hold: true, dir: { x: 0, y: 0 } });
    else r = { ok: E.shoot(p) };
    if (!r?.ok && !r?.buffered) { ctx.layer.status.remove(p, STATUS.heatShot, 'no shot'); return { ok: false, reason: r?.reason || 'no shot' }; }
    D.shot = true;
    ctx.emit('chuck:heatCheck', { stage: 'rise', at: at(p), D: r2(d), n: D.n, range: D.range, eid: D.eid });
    return { ok: true, result: { D: r2(d), n: D.n, range: D.range } };
  },
  step(ctx) {
    const p = ctx.p, D = ctx.data, pl = playOf(ctx.layer);
    if (ctx.phase === 'hop' && ctx.phaseT >= HEAT.hop - HEAT.stick - 1e-9 && D.leg !== undefined && !D.stuck) {
      D.stuck = true; stopLeg(ctx, 'stick'); p.vel.x = 0; p.vel.y = 0;
      pl?.move.script(p, { vx: 0, vy: 0, face: Math.atan2(D.F.y, D.F.x) });
    }
    if (ctx.phase !== 'shot' || !D.shot) return;
    // released: the athlete is free again (the run only watches the flight now)
    if (D.rec) { ctx.free(); if (judgeHeat(ctx, D)) ctx.next(); return; }
    if (ctx.phaseT > 0.1) {
      const shooting = pl ? pl.actions.is(p, ACT.SHOOT) : !!p.move?.shot;
      if (!shooting) ctx.next();
    }
  },
  end(ctx) {
    const D = ctx.data, p = ctx.p, pl = playOf(ctx.layer);
    stopLeg(ctx, 'ability end');
    pl?.move.script(p, null);
    // blocked before it left the hand: cooled off (no make can follow)
    if (pl && D.blocked && !D.rec && HEAT.resetOnMiss) setHeat(ctx.layer, p, 0, 'blocked');
    // cut short with the ball still in the air: a short poll reads the judgment
    if (D.rec && !D.judged) {
      const E = ctx.engine; let left = HEAT.follow;
      const poll = () => { if (judgeHeat(ctx, D)) return; left -= 0.25; if (left > 0) E.after(0.25, poll); };
      E.after(0.25, poll);
    }
    ctx.emit('chuck:heatCheck', { stage: 'end', at: at(p), shot: !!D.shot, blocked: !!D.blocked, eid: D.eid });
  },
});

// ================================================================ V: DRIBBLE KING
registerAbility({
  id: 'chuck.dribbleKing', name: 'DRIBBLE KING', kind: 'base', cooldown: KING.cooldown, icon: ICONS.dribbleKing,
  ai: { cat: 'move', risk: 0.5, dist: KING.burstDist },
  desc: 'With the ball: a blur of crossovers that puts the man in front on the floor... half the time. The other half, you lose the ball and your balance.',
  requires: { ball: 'own', airborne: false },
  target: { kind: 'none' },
  phases: [['stance', KING.stance], ['crossA', KING.crossA], ['crossB', KING.crossB], ['burst', KING.burst], ['recover', KING.recover]],
  commitAt: 'stance', resolveAt: { phase: 'crossB', at: 0 },
  cancelOn: ['stun', 'ballLost', 'dead'],
  interruptible: true,
  whiff: 'full',
  copy: { ok: true, why: 'works alone: the borrower rolls his own coin (his own stream)', followups: 'none' },
  check(ctx) {
    const p = ctx.p;
    if (moveBusy(p)) return 'busy';
    return slotBusy(ctx);
  },
  start(ctx) {
    const p = ctx.p, D = ctx.data, E = ctx.engine, pl = playOf(ctx.layer);
    D.eid = eidOf(ctx, 'dribbleKing');
    // the result is decided ONCE, here, on the seeded stream - and not shown until the fumble
    D.lose = rollLose(ctx, RNG.king, KING.loseChance);
    D.F = toRim(p, E); D.R = { x: -D.F.y, y: D.F.x };
    D.side = (p.dr?.hand ?? 1) >= 0 ? 1 : -1;
    if (pl) occupy(ctx, [['stance', KING.stance], ['crossA', KING.crossA], ['crossB', KING.crossB], ['burst', KING.burst]], { protect: PLAY.kingProtect, move: 'scripted' });
    pl?.move.script(p, { vx: 0, vy: 0, face: Math.atan2(D.F.y, D.F.x) });
    p.vel.x = 0; p.vel.y = 0;
    D.beat = 0; D.beatT = 0;
    // (the stance: an exaggerated low dribble; the outcome travels only in the sim record, never in this event)
    ctx.emit('chuck:dribbleKing', { stage: 'stance', at: at(p), side: D.side, eid: D.eid });
  },
  // halfway: the losing version fumbles here; the winning one keeps crossing
  resolve(ctx) {
    const p = ctx.p, D = ctx.data, E = ctx.engine, pl = playOf(ctx.layer);
    if (!p.ball) return { ok: false, reason: 'ball lost' };
    if (!D.lose) { ctx.emit('chuck:dribbleKing', { stage: 'roll', at: at(p), win: true, eid: D.eid }); return { ok: true, result: { win: true } }; }
    // the ball escapes the hand: away from the line he was crossing, a seeded wobble - a real loose ball
    const rr = ctx.rngFor(RNG.fumble), a0 = Math.atan2(-D.F.y, -D.F.x) + D.side * (0.9 + rr.next() * 0.7) * (rr.next() < 0.5 ? 1 : -1);
    const vel = { vx: Math.cos(a0) * KING.fumbleSpeed, vy: Math.sin(a0) * KING.fumbleSpeed, vz: KING.fumbleZ };
    release(ctx, 'fumble');
    pl?.move.script(p, null);
    const r = pl ? pl.ball.loose(p, { by: p, vel, why: 'fumble' }) : E.knockLoose(p, p, vel);
    if (!r?.ok && p.ball) return { ok: false, reason: r?.reason || 'refused' };
    // (knockLoose takes his own hands off it for a moment: no instant self-recovery), and the stun
    const s = E.stun(p, KING.stun, { by: p, source: ctx.ab.id, id: STATUS.stun, name: 'FUMBLED' });
    D.fumbled = true;
    ctx.emit('chuck:dribbleKing', { stage: 'fumble', at: at(p), vel, ball: r?.ball ? { x: r.ball.x, y: r.ball.y } : null, stunned: !!s, eid: D.eid });
    return { ok: true, result: { win: false }, end: true };
  },
  enter: {
    crossA(ctx) { ctx.data.beat = 0; ctx.data.beatT = 0; },
    // the winning burst: separation past the defender's shoulder, and the man in front goes down (once)
    burst(ctx) {
      const p = ctx.p, D = ctx.data, E = ctx.engine, pl = playOf(ctx.layer);
      if (D.fumbled || !p.ball) { ctx.next(); return; }
      const f = opponentInFront(p, E, D.F, { range: KING.knockR, cone: KING.knockCone });
      let dir = D.F;
      if (f) { const s = ((f.q.pos.x - p.pos.x) * D.R.x + (f.q.pos.y - p.pos.y) * D.R.y) > 0 ? -1 : 1; dir = unit(D.F.x * 0.55 + D.R.x * s, D.F.y * 0.55 + D.R.y * s); }
      pl?.move.script(p, null);
      D.leg = leg(ctx, { dir, dist: KING.burstDist, dur: KING.burst, face: Math.atan2(dir.y, dir.x) });
      let knocked = false;
      if (f) {
        const r = pl ? pl.ankle.trigger(f.q, p, { cause: CAUSE.ABILITY_ANKLE, dir: Math.atan2(f.q.pos.y - p.pos.y, f.q.pos.x - p.pos.x), source: ctx.ab.id })
          : { ok: !!E.knockdown(f.q, 1.4, dir, { by: p, source: ctx.ab.id, cause: CAUSE.ABILITY_ANKLE }) };
        knocked = !!r?.ok;
      }
      ctx.emit('chuck:dribbleKing', { stage: 'burst', at: at(p), dir, victim: f?.q || null, victimAt: f ? at(f.q) : null, knocked, eid: D.eid });
    },
    recover(ctx) {
      const p = ctx.p, D = ctx.data, pl = playOf(ctx.layer);
      stopLeg(ctx, 'recover');
      pl?.move.script(p, null);
      p.vel.x *= 0.35; p.vel.y *= 0.35;
      release(ctx, 'recover');
      ctx.emit('chuck:dribbleKing', { stage: 'end', at: at(p), win: !D.lose, kept: !!p.ball, eid: D.eid });
    },
  },
  // the crossovers: four very fast shifts, side to side (both outcomes; the losing one stops at the fumble)
  step(ctx, h) {
    const p = ctx.p, D = ctx.data;
    if ((ctx.phase !== 'crossA' && ctx.phase !== 'crossB') || D.fumbled || D.beat >= 4) return;
    D.beatT -= h;
    if (D.beatT > 1e-9) return;
    const beatDur = (KING.crossA + KING.crossB) / 4;
    const s = (D.beat % 2 ? -1 : 1) * D.side, k = D.beat === 0 ? 0.5 : 1;
    shift(ctx, { x: D.R.x * s * KING.crossDist * k, y: D.R.y * s * KING.crossDist * k }, beatDur * 0.8, Math.atan2(D.F.y, D.F.x));
    ctx.emit('chuck:dribbleKing', { stage: 'cross', beat: D.beat, side: s, at: at(p), eid: D.eid });
    D.beat++; D.beatT += beatDur;
  },
  end(ctx) {
    const D = ctx.data, p = ctx.p;
    stopLeg(ctx, 'ability end');
    playOf(ctx.layer)?.move.script(p, null);
    if (D.fumbled) ctx.emit('chuck:dribbleKing', { stage: 'end', at: at(p), win: false, kept: !!p.ball, eid: D.eid });
  },
});

// ================================================================ B (awakened): LET ME COOK!
function cookDefender(ctx) {
  const p = ctx.p, E = ctx.engine, pl = playOf(ctx.layer);
  return opponentInFront(p, E, toRim(p, E), { range: COOK.front, cone: COOK.cone, reserve: pl?.reserve })?.q || null;
}
const COOK_WIN = [['lock', COOK.lock], ...COOK.winBeats.map((b, i) => [`w${i + 1}`, b]), ['giveUp', COOK.giveUp], ['stepBack', COOK.stepBack], ['release', 0.04], ['flight', COOK.flightMax]];
function cookBeat(ctx, i, slow) {
  const p = ctx.p, D = ctx.data, pl = playOf(ctx.layer), E = ctx.engine, q = D.def;
  const F = q ? unit(q.pos.x - p.pos.x, q.pos.y - p.pos.y) : D.F, R = { x: -F.y, y: F.x };
  const [f, s] = (slow ? COOK.loseMoves : COOK.winMoves)[i], dur = (slow ? COOK.loseBeats : COOK.winBeats)[i];
  let vx = (F.x * f + R.x * s) / dur, vy = (F.y * f + R.y * s) / dur;
  const next = { x: p.pos.x + vx * dur, y: p.pos.y + vy * dur };
  if (q && D2(next, q.pos) < 2.3) { vx -= F.x * (2.3 - D2(next, q.pos)) / dur; vy -= F.y * (2.3 - D2(next, q.pos)) / dur; }
  const c = E.clampToBounds(p.pos.x + vx * dur, p.pos.y + vy * dur, 1);
  vx = (c.x - p.pos.x) / dur; vy = (c.y - p.pos.y) / dur;
  pl?.move.script(p, { vx, vy, face: q ? Math.atan2(q.pos.y - p.pos.y, q.pos.x - p.pos.x) : null });
  p.vel.x = vx; p.vel.y = vy;
  ctx.emit('chuck:letMeCook', { stage: slow ? 'stumble' : 'cross', beat: i, level: r2((i + 1) / (slow ? 4 : 6)), at: at(p), to: c, def: q, eid: D.eid });
}
// the sure shot (winning): a real flight from the release spot to the rim centre, 2 or 3 stamped by the match
function cookShot(ctx) {
  const p = ctx.p, D = ctx.data, pl = playOf(ctx.layer), E = ctx.engine, h = E.attackHoop(p), c = rimOf(h);
  const f = Math.atan2(c.y - p.pos.y, c.x - p.pos.x);
  faceBody(p, f);
  const R = { x: p.pos.x + Math.cos(f) * 0.6, y: p.pos.y + Math.sin(f) * 0.6, z: (p.z || 0) + COOK.relZ };
  const Dd = Math.hypot(c.x - R.x, c.y - R.y), tau = flightTime(Dd) * COOK.flightK;
  const r = launch(pl, p, { R, T: { x: c.x, y: c.y, z: c.z }, tau, hoop: h, kind: 'chuck.letMeCook', info: { ability: 'chuck.letMeCook', intended: true, why: 'cook', odds: 1 } });
  if (r?.ok) { pl.shoot?.track?.(r.rec); D.ball = r.ball || null; D.rec = r.rec; }
  return r;
}
// the brick (losing): a poor release toward a point short of the front iron (it can't drop: a toss, not a shot)
function cookBrick(ctx) {
  const p = ctx.p, D = ctx.data, pl = playOf(ctx.layer), E = ctx.engine, h = E.attackHoop(p), c = rimOf(h);
  const u = unit(c.x - p.pos.x, c.y - p.pos.y);
  faceBody(p, Math.atan2(u.y, u.x));
  const T = { x: c.x - u.x * COOK.brickShort, y: c.y - u.y * COOK.brickShort, z: c.z + 0.15 };
  pl.ball.reserve(p, COOK.flightMax + COOK.backMax);
  const r = pl.ball.release(p, 'toss', { vel: { vx: 0, vy: 0, vz: 0 } });
  if (!r?.ok) return r;
  // his hands are off it until it comes back down on him (no instant re-catch out of his own release); the move hands
  // it back itself (brickStep), and gives the flag back however it ends
  D.noCatch = p.noCatch; p.noCatch = 'chuck.letMeCook';
  ctx.onEnd(() => { if (p.noCatch === 'chuck.letMeCook') p.noCatch = D.noCatch ?? false; });
  const b = r.ball, R = { x: b.x, y: b.y, z: Math.max(b.z, (p.z || 0) + COOK.relZ - 1) };
  b.z = R.z;
  const tau = flightTime(Math.hypot(T.x - R.x, T.y - R.y)) * 0.95;
  const v = solveFlight(R, T, tau, h);
  b.vx = v.vx; b.vy = v.vy; b.vz = v.vz;
  D.ball = b; D.brick = { T, t0: ctx.layer.now(), tau, back: false };
  return r;
}
// the brick's step: off the iron, back down onto his head; his again when it gets there
function brickStep(ctx) {
  const p = ctx.p, D = ctx.data, B = D.brick, b = D.ball, pl = playOf(ctx.layer), now = ctx.layer.now();
  if (!B || !b || D.caught) return;
  if (b.heldBy || !ctx.engine.gameBalls().includes(b)) { D.caught = b.heldBy === p || p.ball ? 'self' : 'other'; return; }
  if (!B.back) {
    const near = Math.hypot(b.x - B.T.x, b.y - B.T.y) <= COOK.brickRedirect && b.vz < 2;
    if (near || now - B.t0 >= B.tau - 0.05) {
      B.back = true; B.tBack = now;
      const H = { x: p.pos.x + Math.cos(p.facing || 0) * 0.3, y: p.pos.y + Math.sin(p.facing || 0) * 0.3, z: (p.z || 0) + COOK.headZ };
      const v = solveFlight({ x: b.x, y: b.y, z: b.z }, H, COOK.backTau, null);
      b.vx = v.vx; b.vy = v.vy; b.vz = v.vz;
      pl.ball.reserve(p, COOK.backMax);
      ctx.emit('chuck:letMeCook', { stage: 'iron', at: { x: b.x, y: b.y, z: b.z }, eid: D.eid });
    }
    return;
  }
  const head = { x: p.pos.x, y: p.pos.y, z: (p.z || 0) + COOK.headZ };
  if (Math.hypot(b.x - head.x, b.y - head.y, (b.z - head.z) * 0.6) <= COOK.catchR || (now - B.tBack > COOK.backTau + 0.25 && Math.hypot(b.x - head.x, b.y - head.y) <= COOK.catchR * 1.6)) {
    if (p.noCatch === 'chuck.letMeCook') p.noCatch = D.noCatch ?? false;
    const r = pl.ball.transfer(b, p, 'rebound', { force: true });
    D.caught = r?.ok ? 'self' : 'missed';
    ctx.emit('chuck:letMeCook', { stage: 'bonk', at: { x: b.x, y: b.y, z: b.z }, kept: !!r?.ok, eid: D.eid });
    if (r?.ok) ctx.next();
  }
}
registerAbility({
  id: 'chuck.letMeCook', name: 'LET ME COOK!', kind: 'awakened', cooldown: 0, uses: COOK.uses, icon: ICONS.letMeCook,
  ai: { cat: 'finish', risk: 0.5 },
  desc: "Once per Awakening, on their half with a defender on you: cook him with crossovers until he gives up and hit the free shot... or brick it off your own head (you keep the ball).",
  requires: { ball: 'own', awakened: true, airborne: false },
  target: { kind: 'none' },
  // the winning timeline (the losing one runs its own beats inside the same phases: see step)
  phases: COOK_WIN,
  commitAt: 'lock', resolveAt: { phase: 'release', at: 0 },
  cancelOn: ['stun', 'dead'],
  cancelIf(ctx) { return !ctx.p.ball && !ctx.data.released && !ctx.data.fail ? 'ball lost' : null; },
  interruptible: true,
  whiff: 'refund',
  copy: { ok: false, why: "a once-per-Awakening move tied to Chuck's Awakening" },
  check(ctx) {
    const p = ctx.p, E = ctx.engine, pl = playOf(ctx.layer);
    if (!pl) return NEEDS_PLAY;
    if (moveBusy(p)) return 'busy';
    if (!E.attackHoop(p) || E.half(p) !== 'attack') return COOK.needHalf;
    if (!cookDefender(ctx)) return COOK.needFront;
    return slotBusy(ctx);
  },
  start(ctx) {
    const p = ctx.p, D = ctx.data, pl = playOf(ctx.layer), E = ctx.engine;
    D.eid = eidOf(ctx, 'letMeCook');
    D.lose = rollLose(ctx, RNG.cook, COOK.loseChance);
    D.def = cookDefender(ctx);
    D.F = D.def ? unit(D.def.pos.x - p.pos.x, D.def.pos.y - p.pos.y) : toRim(p, E);
    // one transaction: Chuck, the defender and the ball (nothing else starts on them until the release)
    const hold = COOK.lock + COOK.winBeats.reduce((s, b) => s + b, 0) + COOK.giveUp;
    const r = pl.reserve.take({ by: p, who: D.def ? [D.def] : [], ball: true, kind: 'chuck.letMeCook', prio: 2, stunOk: D.def ? [D.def] : [], cancelOn: ['leave', 'dead', 'score'], dur: hold + COOK.stepBack + 0.5 });
    if (r.ok) { D.R = r.R; ctx.onEnd(() => { if (D.R?.state === 'live') D.R.end('done'); }); } else D.fail = r.reason || 'reserved';
    if (D.def && !D.fail) D.lock = ctx.apply(D.def, { id: STATUS.cookLock, name: null, cat: 'cine', cause: CAUSE.CINE, flags: { frozen: true }, dur: hold + 0.05, show: false, endWith: true });
    const slotPh = COOK_WIN.slice(0, -2);
    occupy(ctx, slotPh, { protect: slotPh.flatMap(([n]) => [[PROT.STEAL, PROT_KIND.IFRAME, n], [PROT.STEAL_ABILITY, PROT_KIND.IFRAME, n], [PROT.BLOCK, PROT_KIND.IFRAME, n], [PROT.BLOCK_ABILITY, PROT_KIND.IFRAME, n]]), move: 'scripted' });
    pl.move.script(p, { vx: 0, vy: 0, face: Math.atan2(D.F.y, D.F.x) });
    p.vel.x = 0; p.vel.y = 0;
    D.t0 = ctx.layer.now();
    ctx.emit('chuck:letMeCook', { stage: 'lock', at: at(p), def: D.def, defAt: D.def ? at(D.def) : null, fail: D.fail || null, eid: D.eid });
  },
  enter: {
    w1(ctx) { if (!ctx.data.lose) cookBeat(ctx, 0, false); },
    w2: (ctx) => { if (!ctx.data.lose) cookBeat(ctx, 1, false); }, w3: (ctx) => { if (!ctx.data.lose) cookBeat(ctx, 2, false); },
    w4: (ctx) => { if (!ctx.data.lose) cookBeat(ctx, 3, false); }, w5: (ctx) => { if (!ctx.data.lose) cookBeat(ctx, 4, false); },
    w6: (ctx) => { if (!ctx.data.lose) cookBeat(ctx, 5, false); },
    // winning: the defender folds - he goes down (the universal ability ankle break), the hold on him ends
    giveUp(ctx) {
      const p = ctx.p, D = ctx.data, pl = playOf(ctx.layer);
      if (D.lose) return;
      pl.move.script(p, { vx: 0, vy: 0, face: Math.atan2(D.F.y, D.F.x) }); p.vel.x = 0; p.vel.y = 0;
      let down = false;
      if (D.def) {
        ctx.layer.status.remove(D.def, STATUS.cookLock, 'gave up');
        const r = pl.ankle.trigger(D.def, p, { cause: CAUSE.ABILITY_ANKLE, dir: Math.atan2(D.def.pos.y - p.pos.y, D.def.pos.x - p.pos.x), source: ctx.ab.id });
        down = !!r?.ok;
      }
      ctx.emit('chuck:letMeCook', { stage: 'giveUp', at: at(p), def: D.def, defAt: D.def ? at(D.def) : null, down, eid: D.eid });
    },
    // the step back into space (a real move away from the rim, facing it)
    stepBack(ctx) {
      const p = ctx.p, D = ctx.data, E = ctx.engine, pl = playOf(ctx.layer);
      if (D.lose) return;
      const F = toRim(p, E), back = { x: -F.x, y: -F.y };
      const to = E.clampToBounds(p.pos.x + back.x * COOK.stepBackDist, p.pos.y + back.y * COOK.stepBackDist, 1.2);
      pl.move.script(p, { vx: (to.x - p.pos.x) / COOK.stepBack, vy: (to.y - p.pos.y) / COOK.stepBack, face: Math.atan2(F.y, F.x) });
      ctx.emit('chuck:letMeCook', { stage: 'stepBack', at: at(p), to, eid: D.eid });
    },
  },
  resolve(ctx) {
    const p = ctx.p, D = ctx.data, pl = playOf(ctx.layer);
    if (D.fail) return { ok: false, reason: D.fail };
    if (!p.ball) return { ok: false, reason: 'ball lost' };
    if (D.def) ctx.layer.status.remove(D.def, STATUS.cookLock, 'released');
    if (D.R?.state === 'live') D.R.end('release');
    release(ctx, 'release');
    pl.move.script(p, null); p.vel.x = 0; p.vel.y = 0;
    const r = D.lose ? cookBrick(ctx) : cookShot(ctx);
    if (!r?.ok) return { ok: false, reason: r?.reason || 'no release' };
    D.released = true;
    ctx.emit('chuck:letMeCook', { stage: D.lose ? 'brick' : 'release', at: at(p), ball: D.ball ? { x: D.ball.x, y: D.ball.y, z: D.ball.z } : null, pts: D.rec?.pts ?? null, win: !D.lose, eid: D.eid });
    if (!D.lose) {
      const offS = ctx.bus.on(EV.BALL_SCORE, (e) => { if (D.rec && e.rec === D.rec) { D.scored = e.pts ?? D.rec.pts; ctx.emit('chuck:letMeCook', { stage: 'score', at: e.ball ? { x: e.ball.x, y: e.ball.y } : rimOfP(p, ctx.engine), pts: D.scored, eid: D.eid }); } });
      ctx.onEnd(offS);
    }
    return { ok: true, result: { win: !D.lose, pts: D.rec?.pts ?? 0 } };
  },
  step(ctx, h) {
    const D = ctx.data;
    // losing: the slow awkward beats run on their own clock inside w1..stepBack (the same 1.46 s), then the windup
    if (D.lose && !D.released) {
      if (ctx.phase === 'lock') return;
      D.lbT = (D.lbT ?? 0) - h;
      if ((D.lb ?? 0) < COOK.loseBeats.length && D.lbT <= 1e-9) { cookBeat(ctx, D.lb ?? 0, true); D.lbT += COOK.loseBeats[D.lb ?? 0]; D.lb = (D.lb ?? 0) + 1; }
      else if ((D.lb ?? 0) >= COOK.loseBeats.length && !D.wound && D.lbT <= 1e-9) {
        D.wound = true;
        const p = ctx.p; playOf(ctx.layer).move.script(p, { vx: 0, vy: 0, face: Math.atan2(D.F.y, D.F.x) }); p.vel.x = 0; p.vel.y = 0;
        ctx.emit('chuck:letMeCook', { stage: 'windup', at: at(p), eid: D.eid });
      }
      return;
    }
    if (ctx.phase !== 'flight') return;
    if (D.lose) { brickStep(ctx); if (D.caught && D.caught !== 'self') ctx.next(); return; }
    if (D.ball && (D.scored != null || D.rec?.judged || !ctx.engine.gameBalls().includes(D.ball) || D.ball.heldBy)) ctx.next();
  },
  end(ctx) {
    const D = ctx.data, p = ctx.p, pl = playOf(ctx.layer);
    if (D.def) ctx.layer.status.remove(D.def, STATUS.cookLock, 'ability end');
    pl?.move.script(p, null);
    // a brick that never came back: it is a free ball again (no reservation left behind)
    if (D.lose && D.ball && !D.caught && pl) pl.ball.unreserve?.();
    ctx.emit('chuck:letMeCook', { stage: 'end', at: at(p), win: !D.lose, scored: D.scored ?? null, kept: !!p.ball, eid: D.eid });
  },
});

// ================================================================ the Style
registerStyle({
  id: ID, name: 'CHUCK', title: 'The Worst Egoist', rarity: 'rare',
  desc: 'Shooting guard, all confidence (Basketball: Zero Chuck). "The Egoist that misses 50% of their shots."',
  blurb: 'Heat Checks that reach further with every make, and coin-flip handles: brilliant or a disaster.',
  palette: PALETTE,
  passive: null,
  slots: { a1: 'chuck.heatCheck', a2: 'chuck.dribbleKing' },
  moves: [['C', 'HEAT CHECK'], ['V', 'DRIBBLE KING'], ['G', AWAKEN.name], ['B', 'LET ME COOK! (awakened)']],
  zoneInfo: [],
  zones: [],                                       // no Zone of its own (request §10): he wears any equipped Zone
  awakening: {
    id: 'chuck.awaken', name: AWAKEN.name, requires: AWAKEN.requiresBall ? { ball: 'own' } : null, dur: AWAKEN.dur, endOnSpent: AWAKEN.endOnSpent,
    slots: { a1: 'chuck.heatCheck', a2: 'chuck.dribbleKing', a3: 'chuck.letMeCook' }, cine: AWAKEN.cine, hold: AWAKEN.hold,
    start(ctx) { ctx.emit('chuck:awaken', { stage: 'start', at: at(ctx.p), line: AWAKEN.line }); },
    end(ctx, why) { ctx.emit('chuck:awaken', { stage: 'end', at: at(ctx.p), why }); },
  },
  ai: AI,
  dev: {
    forces: [
      { label: 'Dribble King: win', key: FORCE.king, value: 'win' },
      { label: 'Dribble King: lose', key: FORCE.king, value: 'lose' },
      { label: 'Let Me Cook: win', key: FORCE.cook, value: 'win' },
      { label: 'Let Me Cook: lose', key: FORCE.cook, value: 'lose' },
    ],
    // the Heat Check range ring (world pixels)
    draw(c, p, layer, PPF) {
      const rc = rimOfP(p, layer.engine);
      if (!rc) return;
      const R = heatRange(heatOf(layer, p));
      c.fillStyle = PALETTE.gold;
      for (let i = 0; i < 64; i++) { const a = (i / 64) * Math.PI * 2; c.fillRect(Math.round((rc.x + Math.cos(a) * R) * PPF), Math.round((rc.y + Math.sin(a) * R) * PPF), 1, 1); }
    },
  },
});

// ---------------------------------------------------------------- presentation (the page only)
export async function install(anime) {
  const [{ installFx }, { installSfx }, { installCine }, { registerLive }] = await Promise.all([import('./fx.js'), import('./sfx.js'), import('./cine.js'), import('./live.js')]);
  registerLive(anime);
  installSfx(anime);
  installCine(anime);
  return installFx(anime);
}
export { AI };
void PROT_KIND; void EV;
