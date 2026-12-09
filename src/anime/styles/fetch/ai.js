// FETCH AI hints (request 11 §13 "AI"). The driver adds reaction time, difficulty and personality and calls
// layer.activate. Pure: no randomness, no side effects. Fetch reads the ball, not the man: he dives at a loose ball his
// hands can really meet (the engine's path run forward - misses off the rim, blocks, deflections), never at one in
// somebody's hands; he floats it in the paint when a defender is close enough to block a layup; awakened, he saves
// Catch for an enemy shot or pass whose path comes into his reach.
//   view = { p, layer, engine, game, state, opps, mates, holder, ball, hoop, dist, t }
import { DIVE, CATCH, FLOATER } from './config.js';
import { genericWantsBall } from '../../ai/generic.js';
import { D2, rimDist, inPaint } from './court.js';
import { looseBalls, enemyAir, meetPlan } from './reach.js';

const oppsOf = (v) => (v.opps || v.engine?.opponentsOf(v.p) || []).filter((q) => (v.engine?.inPlay?.(q) ?? true) && !q.down);
const matesOf = (v) => (v.mates || v.engine?.teammatesOf(v.p) || []).filter((q) => (v.engine?.inPlay?.(q) ?? true) && !q.down);
const nearOpp = (v, at = v.p.pos) => { let d = Infinity; for (const q of oppsOf(v)) d = Math.min(d, D2(q.pos, at)); return d; };
const live = (v) => (v.engine?.isLive ? v.engine.isLive() : true) && !v.p.down;
const playOf = (v) => { const pl = v.layer?.play; return pl && !pl.disposed ? pl : null; };

// the loose ball worth a dive: his hands can meet it, it isn't at his feet already (a jog gets it), and no team-mate is
// clearly closer to it
export function diveTarget(v) {
  const p = v.p, E = v.engine;
  if (p.ball || !live(v) || v.holder) return null;
  let best = null;
  for (const b of looseBalls(p, E, playOf(v))) {
    const d = Math.hypot(b.x - p.pos.x, b.y - p.pos.y);
    if (d < 5) continue;
    if (matesOf(v).some((q) => Math.hypot(b.x - q.pos.x, b.y - q.pos.y) < d - 4)) continue;
    const m = meetPlan(p, b, { ...DIVE, plant: DIVE.crouch, horizon: DIVE.crouch + DIVE.maxDur, ahead: DIVE.handAhead });
    if (m && (!best || m.t < best.m.t)) best = { b, m, d };
  }
  return best;
}
export function catchTarget(v) {
  const p = v.p, E = v.engine;
  if (p.ball || !live(v)) return null;
  let best = null;
  for (const a of enemyAir(p, E, playOf(v))) {
    const m = meetPlan(p, a.b, { ...CATCH, horizon: CATCH.plant + CATCH.horizon, ahead: DIVE.handAhead });
    if (m && (!best || m.t < best.m.t)) best = { ...a, m };
  }
  return best;
}

export const PLAY_ONLY = ['fetch.floater'];

export const AI = {
  'fetch.dive': {
    cat: 'recover', risk: 0.2,
    why: 'without the ball: a loose ball (a miss, a block, a deflection) his dive can really reach, that no team-mate is closer to',
    want(v) { const t = diveTarget(v); return t ? (nearOpp(v, t.b) < t.d ? 0.8 : 0.6) : 0; },
    intent() { return {}; },
  },
  'fetch.floater': {
    cat: 'finish', risk: 0.25,
    why: 'with the ball in the paint, a defender close enough to block a layup: the euro step moves him off the line and the high arc goes over the hand',
    want(v) {
      const p = v.p, E = v.engine;
      if (!p.ball || !live(v) || !playOf(v) || !inPaint(p, E)) return 0;
      const d = rimDist(p, E), near = nearOpp(v);
      if (d < 4.5) return 0.1;                                 // at the rim: a layup or a dunk is better
      return near < 6 ? 0.65 : 0.35;
    },
    intent() { return {}; },
  },
  'fetch.catch': {
    cat: 'steal', risk: 0.1,
    why: 'awakened, without the ball: an enemy shot or pass whose path comes into his reach - one use, so only one he can meet',
    want(v) { return catchTarget(v) ? 0.95 : 0; },
    intent() { return {}; },
  },
  $wantsBall: {
    why: 'APEX PREDATOR needs the ball in his hands',
    want(v) {
      const p = v.p, E = v.engine, H = v.holder;
      if (p.ball || !H || !E.sameTeam(H, p) || v.me?.half === 'defend') return 0;
      return v.me ? genericWantsBall(v) : 0;
    },
    intent: () => ({}),
  },
  awaken: {
    why: 'APEX PREDATOR needs the ball: awaken with it when nobody is on him, then hunt their next shot or pass',
    want(v) { return live(v) && v.p.ball && nearOpp(v) > 6 ? 0.55 : 0; },
    intent() { return {}; },
  },
};
export const ZONES = {};

// what the driver should fear from a Fetch it can see (the counters):
//   Dive     he dives at every loose ball: secure the rebound with a body on him, or tip it away from him
//   Floater  the euro step is readable: jump after the first step, on the side of the open arm
//   Catch    awakened and unused: don't throw a slow pass or a jumper near him - he takes it out of the air
export const COUNTER = {
  threats(q, seen = {}) {
    const out = [];
    const ready = (id) => (seen.cdGuess ? (seen.cdGuess[id] ?? 0) <= 0 : true);
    if (!q.ball) out.push({ kind: 'recover', ready: ready('fetch.dive'), reach: DIVE.speed * DIVE.maxDur });
    if (q.ball) out.push({ kind: 'finish', ready: ready('fetch.floater'), blockable: true, after: FLOATER.step1 });
    if (q.anime?.awaken?.active && !q.ball) out.push({ kind: 'intercept', ready: true, reach: CATCH.speed * CATCH.maxDur, shots: true });
    return out;
  },
  avoidPass(q) { return !!q.anime?.awaken?.active && !q.ball; },
};
// FETCH's temperament (adaptation): restless, opportunistic
export const PERSONALITY = { risk: 0.6, tilt: 0.2, patience: 0.35, aggression: 0.7, teamwork: 0.55, hold: 0.3 };
