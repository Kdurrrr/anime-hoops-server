// SILVER - extreme physical dominance and aerial defense (request 11 §17, the July 2026 rework; docs/anime/silver.md).
// Every move is a play-layer move (the ball, the blocks, the stuns, the knockbacks and the scores are the play
// layer's); without the play layer each refuses "needs the play layer".
//
//   C  silver.skyhand       SKYHAND (no ball): a huge jump with a wide swatting hand; a blocked shot is sent flying to
//                           the far end, and nobody may take it until it is inside the far 3-point line (the play
//                           ball's reservation + his own hands off it, released in the region, when it stops, or by a
//                           fallback time). A block unlocks JUGGERNAUT in the slot
//   C  silver.juggernaut    JUGGERNAUT (follow-up): a sprint where he looks, a short hop at its end
//   C  silver.silverPush    SILVER PUSH (ball): pins the enemy in front (a bounded freeze) and converts C / V into
//                           PUSH FADE (near the arc: the defender driven back, a fadeaway) and DRIBBLE PUSH (the
//                           defender thrown aside, a burst past him with the ball) for as long as the pin lasts
//   V  silver.dirtyShove    DIRTY SHOVE (no ball): a near-instant shove - the holder is stunned and drops the ball; a
//                           protected dribble takes it with no consequence for Silver (no ankle break)
//   V  silver.titanSmash    TITAN SMASH (ball): from inside the free-throw line, a fast drive and a dunk the ordinary
//                           block can't touch; at the slam the nearest enemy under the rim is stunned
//   G  A TRUE MONSTER       the Awakening (without the ball)
//   C  silver.earthshake    EARTHSHAKE (awakened, no ball, one use): a charged jump along his movement; a blocked shot
//                           is his (a capture)
//   C  silver.monsterAscend MONSTER ASCEND (awakened, ball, one use): a far higher jump shot from up to half court,
//                           unblockable, a score transaction of three
//   B  silver.posterizer    SILVER POSTERIZER (awakened, ball, one use): the defender in front framed, the attack past
//                           him, the dunk - he is thrown (a heavy knockback); three points
//   T  silver.monster       MONSTER: more dunk range, a bigger block volume (the shared parity reach)
import { registerStyle, registerZone } from '../../core/style.js';
import { registerAbility } from '../../core/ability.js';
import { ACT, EV, PROT } from '../../play/contracts.js';
import { SHOOT_EV, faceBody, airborne } from '../../play/shoot.js';
import { FINISH_EV } from '../../play/finish.js';
import { P } from '../../parity/index.js';
import { G } from '../../../mathx.js';
import { where as courtWhere } from '../../../team/court.js';
import { rimOf } from '../../play/shoot.js';
import { ID, PALETTE, SKY, JUG, PUSH, FADE, DPUSH, SHOVE, TITAN, AWAKEN, EARTH, ASCEND, POSTER, MONSTER, PLAY, STATUS } from './config.js';
import { playOf, slotId, slotBusy, occupy, release } from './play.js';
import { unit, D2, at, r2, rimOfP, rimDist, toRim, opponentInFront, nearestOpponent, fwdOf } from './court.js';
import { ICONS } from './icons.js';
import { AI } from './ai.js';
import { moveBusy } from '../../core/moves.js';

const NEEDS_PLAY = 'needs the play layer';
// the match's clear-back rule (half court): a finish before the ball has been past the arc is refused - say so before
// the move is spent
const notCleared = (ctx) => { const r = playOf(ctx.layer)?.match?.canFinish?.(ctx.p); return r && !r.ok ? r.reason : null; };
const eidOf = (ctx, move) => `silver.${move}@${ctx.p.anime?.key ?? ctx.p.name}@${Math.round(ctx.layer.now() * 120)}`;
const ang = (u) => Math.atan2(u.y, u.x);
const perp = (u) => ({ x: -u.y, y: u.x });
function leg(ctx, { dir, dist, dur, face = undefined }) {
  const pl = playOf(ctx.layer), p = ctx.p, ball = p.ball ? 'carry' : undefined;
  const r = pl ? pl.move.dash(p, { dir, dist, dur, speed: dist / Math.max(1e-6, dur), ball, face, act: slotId(ctx.ab.id) }) : null;
  return r?.ok ? r.handle : null;
}
function stopLeg(ctx, why = 'stop') { const h = ctx.data.leg; ctx.data.leg = null; if (h && !h.done) h.stop?.(why); }
function stickDir(ctx) {
  const g = ctx.layer.gate, d = g?.stick ? g.stick(ctx.p) : g?.rawInput?.(ctx.p)?.dir;
  return d && Math.hypot(d.x, d.y) > 0.1 ? unit(d.x, d.y) : null;
}
function clampLeg(ctx, dir, dist) {
  const p = ctx.p, E = ctx.engine, T = E.clampToBounds(p.pos.x + dir.x * dist, p.pos.y + dir.y * dist, 1.2);
  return Math.max(0.2, D2(T, p.pos));
}
const lookDir = (p) => fwdOf(p.bodyFacing ?? p.facing ?? 0);
// a destination for a body thrown from `q` along u by `dist`, kept on the court
function throwTo(E, q, u, dist) { return E.clampToBounds(q.pos.x + u.x * dist, q.pos.y + u.y * dist, 1.5); }
// the enemy holder within r of p
function holderNear(p, E, r) {
  const H = E.holderOf ? E.holderOf() : null;
  const h = H || E.opponentsOf(p).find((q) => q.ball);
  return h && !E.sameTeam(h, p) && E.inPlay(h) && !h.down && D2(h.pos, p.pos) <= r ? h : null;
}
// the enemy in front of him (his look, else toward the rim)
function frontEnemy(p, E, r, cone) {
  return opponentInFront(p, E, lookDir(p), { range: r, cone }) || opponentInFront(p, E, toRim(p, E), { range: r, cone });
}
function watchFinish(ctx, move) {
  const p = ctx.p, D = ctx.data;
  const off = ctx.bus.on(SHOOT_EV.RELEASE, (e) => { if (e.who === p && !D.rec) { D.rec = e.rec || null; ctx.emit(`silver:${move}`, { stage: 'release', at: at(p), eid: D.eid }); } });
  const offR = ctx.bus.on(FINISH_EV.RIM, (e) => { if (e.who === p && !D.rec) D.rec = e.rec || null; });
  const offB = ctx.bus.on(EV.BLOCK, (e) => { if (e.shooter === p && !D.blocked) { D.blocked = true; ctx.emit(`silver:${move}`, { stage: 'blocked', at: at(p), by: e.who || null, eid: D.eid }); } });
  ctx.onEnd(off); ctx.onEnd(offR); ctx.onEnd(offB);
}
function followShot(ctx, move) {
  const D = ctx.data, rec = D.rec;
  if (!rec || D.judged || !rec.judged) return false;
  D.judged = true;
  ctx.emit(`silver:${move}`, { stage: rec.scored ? 'make' : 'miss', at: rec.scored ? rimOfP(ctx.p, ctx.engine) : at(ctx.p), pts: rec.matchPts ?? rec.pts ?? null, eid: D.eid });
  return true;
}
// a score transaction worth pts bound to his next made finish / release (practice has no match: the rec's own points)
function scoreBound(ctx, move, pts, { onMiss = 'award' } = {}) {
  const p = ctx.p, D = ctx.data, pl = playOf(ctx.layer), L = ctx.layer, eid = D.eid;
  const T = D.T = pl.score.open({ by: p, pts, source: ctx.ab.id, kind: ctx.ab.id, dur: 8 });
  const bind = (rec) => {
    if (!rec || D.bound || !T || T.state !== 'open') return;
    D.bound = true; D.rec = rec;
    T.bindShot(rec, { pts, onMiss });
    rec.pts = pts; rec.three = pts === 3;
  };
  const offR = ctx.bus.on(FINISH_EV.RIM, (e) => { if (e.who === p && e.ok !== false) bind(e.rec); });
  const offS = ctx.bus.on(SHOOT_EV.RELEASE, (e) => { if (e.who === p) bind(e.rec); });
  const offA = ctx.bus.on('score:award', (e) => { if (e.T === T && !D.said) { D.said = true; offA(); L.bus.emit(`silver:${move}`, { who: p, stage: 'score', at: rimOfP(p, ctx.engine), pts: e.pts, eid }); } });
  ctx.onEnd(offR); ctx.onEnd(offS);
  ctx.onEnd(() => { if (!D.said) offA(); });
  ctx.onEnd(() => { if (T && T.state === 'open' && !D.bound) T.cancel('no finish'); });
  return T;
}
// (practice, no match: the made record says it - the 'score' cue once)
function sayScore(ctx, move) {
  const D = ctx.data;
  if (D.rec?.judged && D.rec.scored && !D.said) { D.said = true; ctx.emit(`silver:${move}`, { stage: 'score', at: rimOfP(ctx.p, ctx.engine), pts: D.rec.pts ?? null, eid: D.eid }); }
}

// ================================================================ the jumps (Skyhand, Earthshake): one shared body
// the enemy shot balls still rising (a block candidate while they fly up), for the block volume
function risingShots(p, E) {
  const out = [];
  for (const b of E.gameBalls()) {
    if (b.heldBy || !b.shot || b.shot.judged || !(b.vz > 0)) continue;
    const by = b.shot.by || b.by;
    if (by && !E.sameTeam(by, p)) out.push({ ball: b, by, kind: 'shot', held: false });
  }
  return out;
}
// where a Skyhand jump goes: a ball in the air close by, else an enemy shooter, else the stick, else straight up
function skyAim(ctx) {
  const p = ctx.p, E = ctx.engine, pl = playOf(ctx.layer);
  let best = null, bd = SKY.aimR;
  for (const b of E.gameBalls()) {
    if (b.heldBy) continue;
    const Q = { x: b.x + (b.vx || 0) * 0.3, y: b.y + (b.vy || 0) * 0.3 }, d = D2(Q, p.pos);
    if (d < bd) { bd = d; best = Q; }
  }
  if (best) return best;
  for (const q of E.opponentsOf(p)) {
    let info = null;
    try { info = pl?.shoot?.blockableNow?.(q) || null; } catch { info = null; }
    if (info && D2(q.pos, p.pos) < SKY.aimR) return { x: q.pos.x, y: q.pos.y };
  }
  const s = stickDir(ctx);
  return s ? { x: p.pos.x + s.x * 4, y: p.pos.y + s.y * 4 } : null;
}
// the block volume of a jump (height-aware: it rises and falls with him; the MONSTER Zone's block range scales it)
function jumpVolume(p, t0, now, K) {
  if (p.grounded !== false || p.down || now - t0 < K.activeFrom) return null;
  const z = p.z || 0, k = P('block.r', p) / Math.max(1e-6, P('block.r')), dz = P('block.reach', p) - P('block.reach');
  return { x: p.pos.x, y: p.pos.y, r: K.r * k, z0: z + K.z0, z1: z + K.reach + dz };
}
// take off: up with vz for the apex, along u at sp; the volume and the rising-shot source while in the air
function takeOff(ctx, K, u, sp, outcome, source) {
  const p = ctx.p, D = ctx.data, pl = playOf(ctx.layer), now = () => ctx.layer.now();
  airborne(p, Math.sqrt(2 * G * K.apex));
  p.vel.x = u.x * sp; p.vel.y = u.y * sp;
  D.t0 = now(); D.dir = u;
  D.offVol = pl.block.addVolume(p, (pp) => jumpVolume(pp, D.t0, now(), K), { until: now() + K.air + 0.05, source, ability: true, kinds: K.kinds, outcome, filter: (c) => !!c.by && c.by !== p && !ctx.engine.sameTeam(c.by, p), once: true, sides: false });
  D.offSrc = pl.block.addSource(() => risingShots(p, ctx.engine));
  D.offEv = ctx.layer.bus.on(EV.BLOCK, (e) => { if (e.who === p && e.source === source && !D.blocked) D.blocked = { kind: e.kind, shooter: e.shooter, at: e.at || at(p), t: ctx.t }; });
  ctx.onEnd(() => { D.offVol?.(); D.offSrc?.(); D.offEv?.(); });
}
function dropVolume(ctx) { const D = ctx.data; D.offVol?.(); D.offSrc?.(); D.offVol = D.offSrc = null; }

// ================================================================ C (no ball): SKYHAND
// the swat: the free ball re-aimed at the far end (it lands inside the far arc) and locked for everyone until it is
// inside the far 3-point line - the play ball reserved to Silver, his own hands off it (noCatch) - one status on him
// that checks the region every substep and releases at the latest after SKY.lockMax
function swat(ctx, blk) {
  const p = ctx.p, E = ctx.engine, pl = playOf(ctx.layer), L = ctx.layer, D = ctx.data;
  const st = pl.ball.state(), b = st.ball;
  if (!b || st.holder || b.heldBy) return false;
  const shooter = blk.shooter || p, near = E.attackHoop(shooter), far = E.defendHoop(shooter);
  if (!near || !far || near === far) return false;
  const c0 = rimOf(near), c1 = rimOf(far), u = unit(c1.x - c0.x, c1.y - c0.y);
  const T0 = E.clampToBounds(c1.x - u.x * SKY.short, c1.y - u.y * SKY.short + (b.y - c0.y) * 0.25, 2);
  const dist = D2(T0, b), T = Math.max(0.4, dist / SKY.speed);
  const vz = ((0 - (b.z || 0)) + 0.5 * G * T * T) / T;
  const r = pl.ball.deflect(b, { by: p, vel: { vx: (T0.x - b.x) / T, vy: (T0.y - b.y) / T, vz } });
  if (!r?.ok) return false;
  const fb = r.ball || b, prev = p.noCatch, t0 = L.now(), eid = D.eid;
  pl.ball.reserve(p, SKY.lockMax);
  p.noCatch = 'silver.skyhand';
  ctx.apply(p, {
    id: STATUS.lock, name: null, cat: 'buff', family: STATUS.lock, dur: SKY.lockMax, show: false,
    step: (s, q) => {
      if (s.why) return;
      const S = pl.ball.state(), bb = S.ball;
      let why = null;
      if (!bb || bb !== fb || S.holder || bb.heldBy) why = 'gone';
      else if (!courtWhere(far, bb.x, bb.y).three) why = 'region';
      else if (L.now() - t0 > 0.4 && Math.hypot(bb.vx || 0, bb.vy || 0) < SKY.slow && (bb.z || 0) < 1) why = 'stopped';
      if (why) { s.why = why; L.status.remove(q, STATUS.lock, why); }
    },
    end: (s, q, why) => {
      if (q.noCatch === 'silver.skyhand') q.noCatch = prev ?? false;
      const R = pl.ball.state().reserved;
      if (R && R.who === q) pl.ball.unreserve();
      const bb = pl.ball.state().ball;
      L.bus.emit('silver:skyhand', { who: q, stage: 'free', why: s.why || why, at: bb ? { x: bb.x, y: bb.y, z: bb.z || 0 } : at(q), eid });
    },
  });
  ctx.emit('silver:skyhand', { stage: 'swat', at: { x: b.x, y: b.y, z: b.z || 0 }, to: T0, dir: u, dur: T, eid });
  return true;
}
registerAbility({
  id: 'silver.skyhand', name: 'SKYHAND', kind: 'base', cooldown: SKY.cooldown, icon: ICONS.skyhand,
  ai: { cat: 'block', risk: 0.35, dist: SKY.aimR },
  desc: 'Off the ball: a huge jump that swats any shot to the other end - nobody can take it until the far 3-point line. A block unlocks Juggernaut.',
  requires: { ball: 'none', airborne: false },
  target: { kind: 'none' },
  phases: [['load', SKY.load], ['air', SKY.air], ['land', SKY.land]],
  commitAt: 'load', resolveAt: { phase: 'land', at: 0 },
  cancelOn: ['stun', 'dead'],
  followups: { ok: 'silver.juggernaut' }, followupWindow: SKY.follow,
  copy: { ok: true, why: 'works alone off the ball (the swat and its lock)', followups: 'none' },
  check(ctx) {
    if (!playOf(ctx.layer)) return NEEDS_PLAY;
    if (!ctx.p.grounded || ctx.p.jumpState) return 'in air';
    return slotBusy(ctx);
  },
  start(ctx) {
    const p = ctx.p, D = ctx.data;
    D.eid = eidOf(ctx, 'skyhand'); D.blocked = null;
    occupy(ctx, [['load', SKY.load]], { move: 'locked' });
    const aim = skyAim(ctx);
    if (aim) faceBody(p, Math.atan2(aim.y - p.pos.y, aim.x - p.pos.x));
    ctx.emit('silver:skyhand', { stage: 'load', at: at(p), eid: D.eid });
  },
  enter: {
    air(ctx) {
      const p = ctx.p, D = ctx.data;
      release(ctx, 'air');
      const aim = skyAim(ctx) || at(p);
      const tApex = Math.sqrt(2 * G * SKY.apex) / G, L0 = D2(aim, p.pos);
      const u = L0 > 0.2 ? unit(aim.x - p.pos.x, aim.y - p.pos.y) : lookDir(p);
      takeOff(ctx, SKY, u, Math.min(SKY.lunge, Math.max(0, L0 - 1) / tApex), 'deflect', 'silver.skyhand');
      ctx.emit('silver:skyhand', { stage: 'jump', at: at(p), dir: u, eid: D.eid });
    },
    land(ctx) {
      const D = ctx.data;
      dropVolume(ctx);
      ctx.emit('silver:skyhand', { stage: D.blocked ? 'land' : 'miss', at: at(ctx.p), eid: D.eid });
    },
  },
  step(ctx) {
    const p = ctx.p, D = ctx.data;
    if (ctx.phase !== 'air') return;
    if (D.blocked && !D.swatted) {
      D.swatted = true;
      ctx.emit('silver:skyhand', { stage: 'block', at: D.blocked.at, shooter: D.blocked.shooter, eid: D.eid });
      D.sent = swat(ctx, D.blocked);
    }
    if (ctx.phaseT > 0.08 && p.grounded !== false) ctx.next();
  },
  resolve(ctx) {
    const D = ctx.data;
    if (!D.blocked) return { ok: false, reason: 'missed' };
    return { ok: true, result: { shooter: D.blocked.shooter?.name ?? null, sent: !!D.sent } };
  },
});

// ================================================================ C follow-up: JUGGERNAUT
registerAbility({
  id: 'silver.juggernaut', name: 'JUGGERNAUT', kind: 'followup', cooldown: 0, icon: ICONS.juggernaut,
  ai: { cat: 'move', risk: 0.1 },
  desc: 'After a Skyhand block: a sprint where you look, ending in a short hop forward.',
  requires: { airborne: false },
  target: { kind: 'none' },
  phases: [['sprint', JUG.dur], ['hop', JUG.hop]],
  commitAt: 'sprint', resolveAt: { phase: 'sprint', at: 0 },
  cancelOn: ['stun', 'dead'],
  copy: { ok: false, why: "Skyhand's follow-up" },
  check(ctx) { return playOf(ctx.layer) ? slotBusy(ctx) : NEEDS_PLAY; },
  start(ctx) {
    const p = ctx.p, D = ctx.data;
    D.eid = eidOf(ctx, 'jug');
    D.dir = stickDir(ctx) || lookDir(p);
    occupy(ctx, [['sprint', JUG.dur], ['hop', JUG.hop]], { move: 'scripted' });
  },
  resolve(ctx) {
    const p = ctx.p, D = ctx.data;
    faceBody(p, ang(D.dir));
    D.leg = leg(ctx, { dir: D.dir, dist: clampLeg(ctx, D.dir, JUG.dist), dur: JUG.dur, face: ang(D.dir) });
    ctx.emit('silver:jug', { stage: 'go', at: at(p), dir: D.dir, eid: D.eid });
    return { ok: true };
  },
  enter: {
    hop(ctx) {
      const p = ctx.p, D = ctx.data;
      stopLeg(ctx);
      airborne(p, JUG.hopVz);
      D.leg = leg(ctx, { dir: D.dir, dist: clampLeg(ctx, D.dir, JUG.hopDist), dur: JUG.hop, face: ang(D.dir) });
      ctx.emit('silver:jug', { stage: 'hop', at: at(p), dir: D.dir, eid: D.eid });
    },
  },
  step(ctx) { if (ctx.phase === 'sprint' && ctx.data.leg?.done) ctx.next(); },
  end(ctx) { stopLeg(ctx); ctx.emit('silver:jug', { stage: 'land', at: at(ctx.p), eid: ctx.data.eid }); },
});

// ================================================================ C (ball): SILVER PUSH and its two follow-ups
const pinOf = (p, E) => { const k = p.anime?.silverPin; return k && E.inPlay(k.q) && !k.q.down && D2(k.q.pos, p.pos) <= PUSH.r + 3 ? k.q : null; };
function unpin(ctx, q, why) { if (q) ctx.layer.status.remove(q, 'silver.pinned', why); if (ctx.p.anime) ctx.p.anime.silverPin = null; }
registerAbility({
  id: 'silver.silverPush', name: 'SILVER PUSH', kind: 'base', cooldown: PUSH.cooldown, icon: ICONS.silverPush,
  ai: { cat: 'drive', risk: 0.2, dist: PUSH.r },
  desc: 'With the ball: pin the enemy in front of you - C becomes Push Fade (near the arc), V becomes Dribble Push, while he is stuck.',
  requires: { ball: 'own', airborne: false },
  target: { kind: 'none' },
  phases: [['grip', PUSH.grip], ['tail', PUSH.tail]],
  commitAt: 'grip', resolveAt: { phase: 'grip', at: 1 },
  cancelOn: ['stun', 'ballLost', 'dead'],
  interruptible: false,
  copy: { ok: true, why: 'the pin works alone; the conversion is withheld', followups: 'none' },
  check(ctx) {
    const p = ctx.p, E = ctx.engine;
    if (!playOf(ctx.layer)) return NEEDS_PLAY;
    if (moveBusy(p)) return 'busy';
    if (!frontEnemy(p, E, PUSH.r, PUSH.cone)) return PUSH.near;
    return slotBusy(ctx);
  },
  start(ctx) {
    const p = ctx.p, D = ctx.data, E = ctx.engine;
    D.eid = eidOf(ctx, 'push');
    D.q = frontEnemy(p, E, PUSH.r, PUSH.cone)?.q || null;
    occupy(ctx, [['grip', PUSH.grip]], { move: 'locked' });
    if (D.q) faceBody(p, Math.atan2(D.q.pos.y - p.pos.y, D.q.pos.x - p.pos.x));
    ctx.emit('silver:push', { stage: 'grip', at: at(p), victim: D.q, eid: D.eid });
  },
  enter: { tail(ctx) { release(ctx, 'tail'); } },
  resolve(ctx) {
    const p = ctx.p, D = ctx.data, E = ctx.engine;
    const q = D.q && E.inPlay(D.q) && !D.q.down && D2(D.q.pos, p.pos) <= PUSH.r + 1.5 ? D.q : null;
    if (!q) { ctx.emit('silver:push', { stage: 'none', at: at(p), eid: D.eid }); return { ok: false, reason: 'got away' }; }
    // the pin: bounded (PUSH.pin), the engine's no-control freeze - he recovers by himself when it ends
    const s = E.freeze(q, PUSH.pin, { by: p, source: ctx.ab.id, id: 'silver.pinned', name: 'PINNED' });
    if (!s) { ctx.emit('silver:push', { stage: 'resisted', at: at(q), victim: q, eid: D.eid }); return { ok: false, reason: 'resisted' }; }
    if (p.anime) p.anime.silverPin = { q, t0: ctx.layer.now() };
    if (!ctx.borrowed) ctx.layer.abilities.convert(p, { a1: 'silver.pushFade', a2: 'silver.dribblePush' }, { window: PUSH.pin, uses: 1, keepOnAwaken: false, tag: 'silver.push', onEnd: () => { if (p.anime?.silverPin?.q === q) p.anime.silverPin = null; } });
    ctx.emit('silver:push', { stage: 'pin', at: at(q), victim: q, dur: PUSH.pin, eid: D.eid });
    return { ok: true, result: { victim: q.name } };
  },
});
registerAbility({
  id: 'silver.pushFade', name: 'PUSH FADE', kind: 'followup', cooldown: 0, icon: ICONS.pushFade,
  ai: { cat: 'shot', risk: 0.2 },
  desc: 'The pinned defender driven back, a plant, and a fadeaway - near the 3-point line.',
  requires: { ball: 'own', airborne: false },
  target: { kind: 'none' },
  phases: [['shove', FADE.shove], ['back', FADE.back], ['shot', 2.2]],
  commitAt: 'shove', resolveAt: { phase: 'shove', at: 1 },
  cancelOn: ['stun', 'dead'],
  interruptible: false,
  copy: { ok: false, why: "Silver Push's follow-up" },
  check(ctx) {
    const p = ctx.p, E = ctx.engine;
    if (!playOf(ctx.layer)) return NEEDS_PLAY;
    const d = rimDist(p, E);
    if (d < FADE.minD || d > FADE.maxD) return FADE.notNear;
    return slotBusy(ctx);
  },
  start(ctx) {
    const p = ctx.p, D = ctx.data, E = ctx.engine;
    D.eid = eidOf(ctx, 'fade');
    D.q = pinOf(p, E) || nearestOpponent(p, E, PUSH.r + 2)?.q || null;
    occupy(ctx, [['shove', FADE.shove], ['back', FADE.back]], { move: 'scripted' });
    watchFinish(ctx, 'fade');
    ctx.emit('silver:fade', { stage: 'shove', at: at(p), victim: D.q, eid: D.eid });
  },
  resolve(ctx) {
    const p = ctx.p, D = ctx.data, E = ctx.engine, pl = playOf(ctx.layer), q = D.q;
    if (q && E.inPlay(q) && !q.down && D2(q.pos, p.pos) <= PUSH.r + 3) {
      unpin(ctx, q, 'pushed');
      const u = unit(q.pos.x - p.pos.x, q.pos.y - p.pos.y), to = throwTo(E, q, u, FADE.push);
      pl.ragdoll?.hit?.(q, { by: p, tier: 'medium', dir: u, to, dur: FADE.pushDur, seed: q.seed });
      ctx.emit('silver:fade', { stage: 'push', at: at(q), victim: q, dir: u, eid: D.eid });
    }
    return { ok: true };
  },
  enter: {
    back(ctx) {
      const p = ctx.p, D = ctx.data, E = ctx.engine, F = toRim(p, E), away = { x: -F.x, y: -F.y };
      D.leg = leg(ctx, { dir: away, dist: clampLeg(ctx, away, FADE.backDist), dur: FADE.back, face: ang(F) });
      ctx.emit('silver:fade', { stage: 'back', at: at(p), dir: away, eid: D.eid });
    },
    shot(ctx) {
      const p = ctx.p, D = ctx.data, E = ctx.engine, pl = playOf(ctx.layer);
      stopLeg(ctx); release(ctx, 'shot');
      if (!p.ball) { ctx.emit('silver:fade', { stage: 'lost', at: at(p), eid: D.eid }); return; }
      const c = rimOfP(p, E), F = toRim(p, E);
      const r = pl.shoot.begin(p, { aim: Math.atan2(c.y - p.pos.y, c.x - p.pos.x), hold: true, dir: { x: -F.x, y: -F.y } });
      D.shot = !!(r?.ok || r?.buffered);
    },
  },
  step(ctx) {
    if (ctx.phase === 'shot' && (!ctx.data.shot || followShot(ctx, 'fade') || ctx.data.blocked)) ctx.next();
  },
  end(ctx) { stopLeg(ctx); },
});
registerAbility({
  id: 'silver.dribblePush', name: 'DRIBBLE PUSH', kind: 'followup', cooldown: 0, icon: ICONS.dribblePush,
  ai: { cat: 'drive', risk: 0.15 },
  desc: 'The pinned defender thrown aside, and a burst past him with the ball toward the rim.',
  requires: { ball: 'own', airborne: false },
  target: { kind: 'none' },
  phases: [['shove', DPUSH.shove], ['burst', DPUSH.dur], ['tail', 0.12]],
  commitAt: 'shove', resolveAt: { phase: 'shove', at: 1 },
  cancelOn: ['stun', 'dead'],
  interruptible: false,
  copy: { ok: false, why: "Silver Push's follow-up" },
  check(ctx) { return playOf(ctx.layer) ? slotBusy(ctx) : NEEDS_PLAY; },
  start(ctx) {
    const p = ctx.p, D = ctx.data, E = ctx.engine;
    D.eid = eidOf(ctx, 'dpush');
    D.q = pinOf(p, E) || nearestOpponent(p, E, PUSH.r + 2)?.q || null;
    occupy(ctx, [['shove', DPUSH.shove], ['burst', DPUSH.dur]], { protect: PLAY.dpush, move: 'scripted' });
    ctx.emit('silver:dpush', { stage: 'shove', at: at(p), victim: D.q, eid: D.eid });
  },
  resolve(ctx) {
    const p = ctx.p, D = ctx.data, E = ctx.engine, pl = playOf(ctx.layer), q = D.q, F = toRim(p, E), S = perp(F);
    // the defender goes to the side he is on (thrown out of the lane the burst takes)
    D.side = 1;
    if (q && E.inPlay(q) && !q.down && D2(q.pos, p.pos) <= PUSH.r + 3) {
      D.side = Math.sign((q.pos.x - p.pos.x) * S.x + (q.pos.y - p.pos.y) * S.y) || 1;
      unpin(ctx, q, 'pushed');
      const u = unit(S.x * D.side + F.x * 0.3, S.y * D.side + F.y * 0.3);
      pl.ragdoll?.hit?.(q, { by: p, tier: 'medium', dir: u, to: throwTo(E, q, u, DPUSH.aside), dur: DPUSH.asideDur, seed: q.seed });
      ctx.emit('silver:dpush', { stage: 'aside', at: at(q), victim: q, dir: u, eid: D.eid });
    }
    return { ok: true };
  },
  enter: {
    burst(ctx) {
      const p = ctx.p, D = ctx.data, E = ctx.engine, F = toRim(p, E), S = perp(F);
      const dir = unit(F.x - S.x * D.side * 0.25, F.y - S.y * D.side * 0.25);
      const dist = Math.min(DPUSH.dist, Math.max(0.3, rimDist(p, E) - DPUSH.minRim));
      D.leg = leg(ctx, { dir, dist: clampLeg(ctx, dir, dist), dur: DPUSH.dur, face: ang(F) });
      ctx.emit('silver:dpush', { stage: 'burst', at: at(p), dir, dist: r2(dist), eid: D.eid });
    },
    tail(ctx) { stopLeg(ctx); release(ctx, 'tail'); ctx.emit('silver:dpush', { stage: 'end', at: at(ctx.p), eid: ctx.data.eid }); },
  },
  step(ctx) { if (ctx.phase === 'burst' && ctx.data.leg?.done) ctx.next(); },
  end(ctx) { stopLeg(ctx); },
});

// ================================================================ V (no ball): DIRTY SHOVE
registerAbility({
  id: 'silver.dirtyShove', name: 'DIRTY SHOVE', kind: 'base', cooldown: SHOVE.cooldown, icon: ICONS.dirtyShove,
  ai: { cat: 'steal', risk: 0.25, dist: SHOVE.r },
  desc: 'Off the ball: a near-instant shove - the holder is stunned and drops it. A protected dribble takes it (no ankle break for you).',
  requires: { ball: 'none', airborne: false },
  target: { kind: 'none' },
  phases: [['wind', SHOVE.wind], ['tail', SHOVE.tail]],
  commitAt: 'wind', resolveAt: { phase: 'wind', at: 1 },
  cancelOn: ['stun', 'dead'],
  interruptible: false,
  copy: { ok: true, why: 'works alone off the ball', followups: 'none' },
  check(ctx) {
    if (!playOf(ctx.layer)) return NEEDS_PLAY;
    if (!holderNear(ctx.p, ctx.engine, SHOVE.r)) return SHOVE.near;
    return slotBusy(ctx);
  },
  start(ctx) {
    const p = ctx.p, D = ctx.data, E = ctx.engine;
    D.eid = eidOf(ctx, 'shove');
    D.q = holderNear(p, E, SHOVE.r);
    occupy(ctx, [['wind', SHOVE.wind]], { move: 'locked' });
    if (D.q) faceBody(p, Math.atan2(D.q.pos.y - p.pos.y, D.q.pos.x - p.pos.x));
    ctx.emit('silver:shove', { stage: 'wind', at: at(p), victim: D.q, eid: D.eid });
  },
  enter: { tail(ctx) { release(ctx, 'tail'); } },
  resolve(ctx) {
    const p = ctx.p, D = ctx.data, E = ctx.engine, pl = playOf(ctx.layer);
    const q = holderNear(p, E, SHOVE.r + 1);
    if (!q) { ctx.emit('silver:shove', { stage: 'whiff', at: at(p), eid: D.eid }); return { ok: true, result: { hit: null } }; }
    // the documented counter: a protected dribble takes it - nothing happens to either of them (not a failed steal)
    if (pl.protect.has(q, PROT.STEAL_ABILITY) || pl.protect.has(q, PROT.BALL)) { ctx.emit('silver:shove', { stage: 'dribbled', at: at(q), victim: q, eid: D.eid }); return { ok: true, result: { dribbled: true } }; }
    const u = unit(q.pos.x - p.pos.x, q.pos.y - p.pos.y);
    const r = pl.ball.loose(q, { by: p, why: 'deflect', vel: { vx: u.x * SHOVE.popOut, vy: u.y * SHOVE.popOut, vz: SHOVE.popUp } });
    const s = E.stun(q, SHOVE.stun, { by: p, source: ctx.ab.id, id: 'silver.shoved', name: 'SHOVED' });
    ctx.emit('silver:shove', { stage: 'hit', at: at(q), victim: q, dir: u, drop: !!r?.ok, eid: D.eid });
    return { ok: true, result: { hit: q.name, drop: !!r?.ok, stun: !!s } };
  },
});

// ================================================================ V (ball): TITAN SMASH
registerAbility({
  id: 'silver.titanSmash', name: 'TITAN SMASH', kind: 'base', cooldown: TITAN.cooldown, icon: ICONS.titanSmash,
  ai: { cat: 'finish', risk: 0.1, dist: TITAN.maxD },
  desc: 'With the ball, inside the free-throw line: a fast dunk the ordinary block cannot touch; the nearest enemy under the rim is stunned.',
  requires: { ball: 'own', airborne: false },
  target: { kind: 'none' },
  phases: [['gather', TITAN.gather], ['drive', 0.6], ['dunk', 2.2]],
  commitAt: 'gather', resolveAt: { phase: 'gather', at: 0 },
  cancelOn: ['stun', 'dead'],
  interruptible: false,
  copy: { ok: true, why: 'a dunk that works alone', followups: 'none' },
  check(ctx) {
    const p = ctx.p;
    if (!playOf(ctx.layer)) return NEEDS_PLAY;
    if (moveBusy(p)) return 'busy';
    if (rimDist(p, ctx.engine) > TITAN.maxD) return TITAN.far;
    return notCleared(ctx) || slotBusy(ctx);
  },
  start(ctx) {
    const p = ctx.p, D = ctx.data;
    D.eid = eidOf(ctx, 'titan');
    occupy(ctx, [['gather', TITAN.gather], ['drive', 0.6]], { protect: PLAY.titan, move: 'scripted' });
    faceBody(p, ang(toRim(p, ctx.engine)));
    ctx.emit('silver:titan', { stage: 'gather', at: at(p), eid: D.eid });
  },
  resolve(ctx) {
    const p = ctx.p, D = ctx.data, E = ctx.engine, pl = playOf(ctx.layer);
    // request 14: "almost unblockable" = HARDENED, not immune - an ordinary block lands only from the front, near its
    // jump's apex, with a smaller reach (play.contest); ability blocks as usual
    // (q14-protect3, n6: the window holds until the oop dunk it starts has ENDED - tied to that run, the duration is
    // only the grace for a dunk that never starts)
    if (TITAN.blockBy === 'harden') pl.block.harden(p, { dur: TITAN.gather + 0.6 + 1.4, source: ctx.ab.id, untilAct: ACT.DUNK, ...TITAN.harden });
    else pl.block.unblockable(p, { by: TITAN.blockBy, dur: TITAN.gather + 0.6 + 1.4, source: ctx.ab.id, untilAct: ACT.DUNK });
    watchFinish(ctx, 'titan');
    // the slam: the nearest standing enemy under the rim is stunned (once)
    const off = ctx.bus.on(FINISH_EV.RIM, (e) => {
      if (e.who !== p || D.slammed) return;
      D.slammed = true;
      const c = rimOfP(p, E);
      let best = null, bd = TITAN.stunR;
      for (const q of E.opponentsOf(p)) { if (!E.inPlay(q) || q.down) continue; const d = D2(q.pos, c); if (d <= bd) { bd = d; best = q; } }
      if (best) E.stun(best, TITAN.stun, { by: p, source: ctx.ab.id, id: 'silver.smashed', name: 'SMASHED' });
      ctx.emit('silver:titan', { stage: 'slam', at: c, victim: best, eid: D.eid });
    });
    ctx.onEnd(off);
    return { ok: true };
  },
  enter: {
    drive(ctx) {
      const p = ctx.p, D = ctx.data, E = ctx.engine, F = toRim(p, E), d = Math.max(0.3, rimDist(p, E) - TITAN.to);
      D.leg = leg(ctx, { dir: F, dist: clampLeg(ctx, F, d), dur: Math.min(0.58, Math.max(0.08, d / TITAN.speed)), face: ang(F) });
      ctx.emit('silver:titan', { stage: 'drive', at: at(p), dir: F, eid: D.eid });
    },
    dunk(ctx) {
      const p = ctx.p, D = ctx.data, pl = playOf(ctx.layer);
      stopLeg(ctx); release(ctx, 'dunk');
      if (!p.ball) { ctx.emit('silver:titan', { stage: 'lost', at: at(p), eid: D.eid }); return; }
      let f = pl.finish.alleyOop(p, { ability: true, kind: 'dunk' });
      if (!f?.ok && !f?.buffered) f = pl.finish.begin(p, { kind: 'dunk' });
      D.launched = !!(f?.ok || f?.buffered);
      ctx.emit('silver:titan', { stage: 'launch', at: at(p), ok: D.launched, why: f?.reason ?? null, eid: D.eid });
    },
  },
  step(ctx) {
    const D = ctx.data;
    if (ctx.phase === 'drive' && (!D.leg || D.leg.done)) ctx.next();
    else if (ctx.phase === 'dunk' && (!D.launched || followShot(ctx, 'titan') || D.blocked)) ctx.next();
  },
  end(ctx) { stopLeg(ctx); },
});

// ================================================================ awakened C (no ball): EARTHSHAKE
registerAbility({
  id: 'silver.earthshake', name: 'EARTHSHAKE', kind: 'awakened', cooldown: 0, uses: EARTH.uses, icon: ICONS.earthshake,
  ai: { cat: 'block', risk: 0.1, dist: 16 },
  desc: 'Once per Awakening, off the ball: a charged jump along your movement - a shot you block is yours.',
  requires: { ball: 'none', awakened: true, airborne: false },
  target: { kind: 'none' },
  phases: [['charge', EARTH.charge], ['air', EARTH.air], ['land', EARTH.land]],
  commitAt: 'charge', resolveAt: { phase: 'land', at: 0 },
  cancelOn: ['stun', 'dead'],
  copy: { ok: false, why: "an awakened one-use move (Silver's Awakening)" },
  check(ctx) {
    if (!playOf(ctx.layer)) return NEEDS_PLAY;
    if (!ctx.p.grounded || ctx.p.jumpState) return 'in air';
    return slotBusy(ctx);
  },
  start(ctx) {
    const p = ctx.p, D = ctx.data;
    D.eid = eidOf(ctx, 'earth'); D.blocked = null;
    occupy(ctx, [['charge', EARTH.charge]], { move: 'locked' });
    const v = p.vel || { x: 0, y: 0 };
    D.u = stickDir(ctx) || (Math.hypot(v.x, v.y) > 2 ? unit(v.x, v.y) : lookDir(p));
    faceBody(p, ang(D.u));
    ctx.emit('silver:earth', { stage: 'charge', at: at(p), dir: D.u, eid: D.eid });
  },
  enter: {
    air(ctx) {
      const p = ctx.p, D = ctx.data;
      release(ctx, 'air');
      const u = stickDir(ctx) || D.u;
      takeOff(ctx, EARTH, u, EARTH.lunge, 'capture', 'silver.earthshake');
      ctx.emit('silver:earth', { stage: 'jump', at: at(p), dir: u, eid: D.eid });
    },
    land(ctx) {
      const D = ctx.data;
      dropVolume(ctx);
      ctx.emit('silver:earth', { stage: 'land', at: at(ctx.p), caught: !!(D.blocked && ctx.p.ball), eid: D.eid });
    },
  },
  step(ctx) {
    const p = ctx.p, D = ctx.data;
    if (ctx.phase !== 'air') return;
    if (D.blocked && !D.told) { D.told = true; ctx.emit('silver:earth', { stage: 'catch', at: D.blocked.at, shooter: D.blocked.shooter, ok: !!p.ball, eid: D.eid }); }
    if (ctx.phaseT > 0.08 && p.grounded !== false) ctx.next();
  },
  resolve(ctx) {
    const D = ctx.data;
    if (!D.blocked || !ctx.p.ball) return { ok: false, reason: 'missed' };
    return { ok: true, result: { shooter: D.blocked.shooter?.name ?? null } };
  },
});

// ================================================================ awakened C (ball): MONSTER ASCEND
registerAbility({
  id: 'silver.monsterAscend', name: 'MONSTER ASCEND', kind: 'awakened', cooldown: 0, uses: ASCEND.uses, icon: ICONS.monsterAscend,
  ai: { cat: 'shot', risk: 0.05, dist: ASCEND.maxD },
  desc: 'Once per Awakening, with the ball from deep (up to half court): an enormous jump and an unblockable three.',
  requires: { ball: 'own', awakened: true, airborne: false },
  target: { kind: 'none' },
  phases: [['gather', ASCEND.gather], ['shot', 3.4]],
  commitAt: 'gather', resolveAt: { phase: 'shot', at: 0 },
  cancelOn: ['dead'],
  whiff: 'refund',
  interruptible: false,
  copy: { ok: false, why: "an awakened one-use move (Silver's Awakening)" },
  check(ctx) {
    const p = ctx.p, E = ctx.engine;
    if (!playOf(ctx.layer)) return NEEDS_PLAY;
    if (!p.ball) return ASCEND.noBall;
    if (moveBusy(p)) return 'busy';
    const d = rimDist(p, E);
    if (d > ASCEND.maxD) return ASCEND.far;
    if (d < ASCEND.minD) return ASCEND.near;
    return slotBusy(ctx);
  },
  start(ctx) {
    const p = ctx.p, D = ctx.data, E = ctx.engine;
    D.eid = eidOf(ctx, 'ascend');
    occupy(ctx, [['gather', ASCEND.gather]], { protect: PLAY.ascend, move: 'locked' });
    faceBody(p, ang(toRim(p, E)));
    ctx.emit('silver:ascend', { stage: 'gather', at: at(p), D: r2(rimDist(p, E)), eid: D.eid });
  },
  resolve(ctx) {
    const p = ctx.p, D = ctx.data, E = ctx.engine, pl = playOf(ctx.layer);
    if (!p.ball) return { ok: false, reason: 'ball lost' };
    release(ctx, 'shot');
    const d = rimDist(p, E), c = rimOfP(p, E);
    // the jump: the universal jump shot, its rise and follow stretched (a far higher, longer real jump); the range
    // reaches this far for this shot only; unblockable by anyone; the release counts three (a score transaction)
    ctx.apply(p, { id: STATUS.ascend, name: null, cat: 'buff', family: STATUS.ascend, show: false, dur: 4,
      caps: { 'pp.shoot.release': { mul: ASCEND.jumpK }, 'pp.shoot.follow': { mul: ASCEND.jumpK }, 'pp.shoot.range.max': { add: Math.max(0, d + 4 - P('shoot.range.max', p)) }, 'pp.shoot.aimAssist': { add: 0.5 } } });
    ctx.onEnd(() => ctx.layer.status.remove(p, STATUS.ascend, 'end'));
    pl.block.unblockable(p, { by: 'all', dur: 3.5, source: ctx.ab.id });
    scoreBound(ctx, 'ascend', ASCEND.pts, { onMiss: 'award' });
    const r = pl.shoot.begin(p, { aim: Math.atan2(c.y - p.pos.y, c.x - p.pos.x), hold: true });
    if (!r?.ok && !r?.buffered) return { ok: false, reason: r?.reason || 'no shot' };
    D.shot = true;
    ctx.emit('silver:ascend', { stage: 'rise', at: at(p), eid: D.eid });
    return { ok: true, result: { D: r2(d) } };
  },
  step(ctx) {
    const D = ctx.data;
    if (ctx.phase !== 'shot') return;
    sayScore(ctx, 'ascend');
    if (D.rec && ((D.T && D.T.state !== 'open') || D.said)) ctx.next();
  },
});

// ================================================================ awakened B (ball): SILVER POSTERIZER
function posterCheck(p, E) {
  if (!p.ball) return POSTER.noBall;
  if (rimDist(p, E) > POSTER.maxD) return POSTER.far;
  if (!opponentInFront(p, E, toRim(p, E), { range: POSTER.frontR, cone: POSTER.cone })) return POSTER.front;
  return null;
}
registerAbility({
  id: 'silver.posterizer', name: 'SILVER POSTERIZER', kind: 'awakened', cooldown: 0, uses: POSTER.uses, icon: ICONS.posterizer,
  ai: { cat: 'finish', risk: 0.05, dist: POSTER.frontR },
  desc: 'Once per Awakening, with a defender in front: the cutscene dunk over him - he is thrown; three points.',
  requires: { ball: 'own', awakened: true, airborne: false },
  target: { kind: 'none' },
  phases: [['frame', POSTER.frame], ['gather', 1.0], ['dunk', 2.6]],
  commitAt: 'frame', resolveAt: { phase: 'frame', at: 0 },
  cancelOn: ['dead'],
  whiff: 'refund',
  interruptible: false,
  copy: { ok: false, why: "an awakened one-use cutscene (Silver's Awakening)" },
  check(ctx) {
    const p = ctx.p;
    if (!playOf(ctx.layer)) return NEEDS_PLAY;
    if (moveBusy(p)) return 'busy';
    return posterCheck(p, ctx.engine) || notCleared(ctx) || slotBusy(ctx);
  },
  start(ctx) {
    const p = ctx.p, D = ctx.data, E = ctx.engine;
    D.eid = eidOf(ctx, 'poster');
    D.F = toRim(p, E);
    D.q = opponentInFront(p, E, D.F, { range: POSTER.frontR, cone: POSTER.cone })?.q || null;
    occupy(ctx, [['frame', POSTER.frame], ['gather', 1.0]], { protect: PLAY.poster, move: 'scripted' });
    ctx.apply(p, { id: STATUS.poster, name: null, cat: 'buff', family: STATUS.poster, immune: { stun: true, knockback: true, abilityAnkle: true, failedStealAnkle: true }, dur: POSTER.frame + 1.0 + 1.2, show: false });
    ctx.onEnd(() => ctx.layer.status.remove(p, STATUS.poster, 'end'));
    faceBody(p, ang(D.F));
  },
  resolve(ctx) {
    const p = ctx.p, D = ctx.data, E = ctx.engine, pl = playOf(ctx.layer), q = D.q;
    // the defender is framed: he sets to stop it (held in place through the attack; the slam throws him)
    if (q) E.freeze(q, POSTER.frame + 1.0 + 0.8, { by: p, source: ctx.ab.id, id: 'silver.framed', name: null });
    scoreBound(ctx, 'poster', POSTER.pts);
    pl.block.unblockable(p, { by: 'all', dur: POSTER.frame + 1.0 + 1.6, source: ctx.ab.id, untilAct: ACT.DUNK });   // (q14-protect3: to the dunk's end)
    const off = ctx.bus.on(FINISH_EV.RIM, (e) => {
      if (e.who !== p || D.thrown) return;
      D.thrown = true;
      if (!q || !E.inPlay(q)) return;
      ctx.layer.status.remove(q, 'silver.framed', 'slam');
      const c = rimOfP(p, E), u = unit(q.pos.x - c.x, q.pos.y - c.y);
      const h = pl.ragdoll?.hit?.(q, { by: p, tier: 'ultimate', dir: u, to: throwTo(E, q, u, POSTER.knock), dur: POSTER.knockDur, seed: q.seed });
      ctx.emit('silver:poster', { stage: 'thrown', at: at(q), victim: q, dir: u, ok: !!h?.ok, eid: D.eid });
    });
    ctx.onEnd(off);
    ctx.emit('silver:poster', { stage: 'frame', at: at(p), victim: q, eid: D.eid });
    return { ok: true };
  },
  enter: {
    gather(ctx) {
      // the attack: past his shoulder (the side away from him) to the launch spot, then up over him
      const p = ctx.p, D = ctx.data, E = ctx.engine, q = D.q, F = toRim(p, E), S = perp(F), c = rimOfP(p, E);
      const side = q ? -(Math.sign((q.pos.x - p.pos.x) * S.x + (q.pos.y - p.pos.y) * S.y) || 1) : 1;
      const L0 = { x: c.x - F.x * POSTER.launchD + S.x * side * 1.2, y: c.y - F.y * POSTER.launchD + S.y * side * 1.2 };
      D.wp = q && D2(q.pos, c) > POSTER.launchD - 1 ? [{ x: q.pos.x + S.x * side * 2.8 + F.x * 0.6, y: q.pos.y + S.y * side * 2.8 + F.y * 0.6 }, L0] : [L0];
      D.wi = -1;
      ctx.emit('silver:poster', { stage: 'gather', at: at(p), victim: q, eid: D.eid });
    },
    dunk(ctx) {
      const p = ctx.p, D = ctx.data, pl = playOf(ctx.layer);
      stopLeg(ctx); release(ctx, 'dunk');
      if (!p.ball) { ctx.emit('silver:poster', { stage: 'lost', at: at(p), eid: D.eid }); D.T?.cancel?.('ball lost'); return; }
      let f = pl.finish.alleyOop(p, { ability: true, kind: 'dunk' });
      if (!f?.ok && !f?.buffered) f = pl.finish.begin(p, { kind: 'dunk' });
      D.launched = !!(f?.ok || f?.buffered);
      ctx.emit('silver:poster', { stage: 'launch', at: at(p), ok: D.launched, why: f?.reason ?? null, eid: D.eid });
    },
  },
  step(ctx) {
    const p = ctx.p, D = ctx.data;
    if (ctx.phase === 'gather') {
      if (!D.leg || D.leg.done) {
        D.wi++;
        if (D.wi >= D.wp.length) { ctx.next(); return; }
        const W = D.wp[D.wi], dist = Math.max(0.3, D2(W, p.pos)), dir = unit(W.x - p.pos.x, W.y - p.pos.y);
        D.leg = leg(ctx, { dir, dist: clampLeg(ctx, dir, dist), dur: Math.max(0.12, dist / POSTER.speed), face: ang(toRim(p, ctx.engine)) });
        if (!D.leg) ctx.next();
      }
      return;
    }
    if (ctx.phase === 'dunk') {
      sayScore(ctx, 'poster');
      if (!D.launched || (D.T && D.T.state !== 'open') || D.said) ctx.next();
    }
  },
  end(ctx) { stopLeg(ctx); const q = ctx.data.q; if (q && !ctx.data.thrown) ctx.layer.status.remove(q, 'silver.framed', 'end'); },
});

// ================================================================ Zone: MONSTER
registerZone({
  id: 'silver.monster', name: 'MONSTER', style: ID, dur: MONSTER.dur,
  blurb: 'More dunk range and a bigger block range (the shared reach every jump and block reads).',
  components: [
    { id: 'dunk', kind: 'general', tag: 'finish', text: `+${MONSTER.dunk} ft dunk range` },
    { id: 'block', kind: 'general', tag: 'defense', text: 'Bigger block reach and radius' },
  ],
  start(ctx) {
    const p = ctx.p;
    ctx.apply(p, { id: STATUS.zone, name: 'MONSTER', cat: 'buff', family: STATUS.zone, show: false, dur: ctx.left,
      caps: { 'pp.dunk.maxD': { add: MONSTER.dunk }, 'pp.block.r': { mul: MONSTER.blockR }, 'pp.block.reach': { add: MONSTER.reach } } });
    ctx.layer.bus.emit('silver:zone', { who: p, stage: 'on', zone: 'silver.monster', at: at(p) });
  },
  end(ctx) {
    const p = ctx.p;
    ctx.layer.status.remove(p, STATUS.zone, 'zone end');
    ctx.layer.bus.emit('silver:zone', { who: p, stage: 'off', zone: 'silver.monster', at: at(p) });
  },
});

// ================================================================ the Style
registerStyle({
  id: ID, name: 'SILVER', title: 'A Beast That Towers Above All', rarity: 'miracle',
  desc: 'Extreme physical dominance and aerial defense (Basketball: Zero Silver, the July 2026 rework). "A beast that towers above all."',
  blurb: 'Skyhand swats it to the far end; Silver Push pins; Dirty Shove and Titan Smash; awakened, the monster jumps.',
  palette: PALETTE,
  passive: null,
  slots: { a1: { onBall: 'silver.silverPush', offBall: 'silver.skyhand' }, a2: { onBall: 'silver.titanSmash', offBall: 'silver.dirtyShove' } },
  moves: [['C', 'SKYHAND (no ball) / SILVER PUSH (ball)'], ['V', 'DIRTY SHOVE (no ball) / TITAN SMASH (ball)'], ['G', AWAKEN.name], ['C', 'EARTHSHAKE / MONSTER ASCEND (awakened)'], ['B', 'SILVER POSTERIZER (awakened)'], ['T', 'MONSTER']],
  zoneInfo: [{ id: 'silver.monster', name: 'MONSTER', blurb: 'More dunk range, a bigger block range.' }],
  zones: ['silver.monster'],
  awakening: {
    id: 'silver.awaken', name: AWAKEN.name, requires: { ball: 'none' }, dur: AWAKEN.dur, endOnSpent: AWAKEN.endOnSpent,
    slots: { a1: { onBall: 'silver.monsterAscend', offBall: 'silver.earthshake' }, a2: { onBall: 'silver.titanSmash', offBall: 'silver.dirtyShove' }, a3: 'silver.posterizer' },
    cine: AWAKEN.cine, hold: AWAKEN.hold,
    start(ctx) { ctx.emit('silver:awaken', { stage: 'start', at: at(ctx.p) }); },
    end(ctx, why) { ctx.emit('silver:awaken', { stage: 'end', at: at(ctx.p), why }); },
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
