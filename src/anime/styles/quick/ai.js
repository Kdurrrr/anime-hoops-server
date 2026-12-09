// QUICK AI hints (request 11 §12). The driver adds reaction time, difficulty and personality and calls layer.activate.
// Pure: no randomness, no side effects. Quick has no shot and no steal of his own: his moves win races - to a loose
// ball, back on defense, into space on the break.
//   view = { p, layer, engine, game, state, opps, mates, holder, ball, hoop, dist, t }
import { DASH, BOOST, SPEED } from './config.js';
import { genericWantsBall } from '../../ai/generic.js';
import { D2, rimDist, rimOfP, slowed } from './court.js';

const oppsOf = (v) => (v.opps || v.engine?.opponentsOf(v.p) || []).filter((q) => (v.engine?.inPlay?.(q) ?? true) && !q.down);
const nearOpp = (v, at = v.p.pos) => { let d = Infinity; for (const q of oppsOf(v)) d = Math.min(d, D2(q.pos, at)); return d; };
const live = (v) => (v.engine?.isLive ? v.engine.isLive() : true) && !v.p.down;
const REACH = DASH.speed * DASH.dur;
// the race worth a dash: { to, why } or null
//   a loose ball on the floor out of a jog's reach but inside a dash; the other team has it and he is behind the
//   ball (sprint back between it and his rim); his team has it and he is far from the rim (run into space)
export function dashGoal(v) {
  const p = v.p, E = v.engine, H = v.holder;
  if (p.ball || !live(v)) return null;
  if (!H) {
    let best = null, bd = REACH + 4;
    for (const b of E.looseBalls?.() || []) { if ((b.z || 0) > 7) continue; const d = Math.hypot(b.x - p.pos.x, b.y - p.pos.y); if (d > 7 && d < bd) { bd = d; best = { to: { x: b.x, y: b.y }, why: 'loose' }; } }
    return best;
  }
  if (!E.sameTeam(H, p)) {
    const c = rimOfP(H, E);                                          // the rim he defends
    if (!c) return null;
    const me = Math.hypot(p.pos.x - c.x, p.pos.y - c.y), ball = Math.hypot(H.pos.x - c.x, H.pos.y - c.y);
    if (me < ball + 10) return null;                                 // already level with the ball or ahead of it
    return { to: { x: (H.pos.x + c.x * 2) / 3, y: (H.pos.y + c.y * 2) / 3 }, why: 'back' };
  }
  const d = rimDist(p, E);
  if (d < 26 || D2(H.pos, p.pos) < 10) return null;
  const c = rimOfP(p, E), side = p.pos.y >= c.y ? 1 : -1;
  return { to: { x: c.x + (p.pos.x - c.x) * 0.45, y: c.y + side * 9 }, why: 'space' };
}

export const PLAY_ONLY = [];

export const AI = {
  'quick.dash': {
    cat: 'move', risk: 0.1,
    why: 'without the ball, a race he can win: a loose ball inside a dash, getting back when beaten down the floor, or running into space on the break',
    want(v) {
      const g = dashGoal(v);
      if (!g) return 0;
      return g.why === 'loose' ? 0.75 : g.why === 'back' ? 0.6 : 0.3;
    },
    intent(v) { const g = dashGoal(v); return g ? { to: g.to } : {}; },
  },
  'quick.boost': {
    cat: 'move', risk: 0.05,
    why: 'a 3 s burst when a race is on: an open lane with the ball, or chasing / getting back without it (never when slowed)',
    want(v) {
      const p = v.p, E = v.engine;
      if (!live(v) || slowed(p)) return 0;
      if (p.ball) return rimDist(p, E) > 22 && nearOpp(v) > 7 ? 0.55 : 0;
      return dashGoal(v) ? 0.4 : 0;
    },
    intent() { return {}; },
  },
  'quick.speed': {
    cat: 'move', risk: 0.05,
    why: 'awakened: 20 s of speed and a steal-proof handle - start it with the ball or in a race',
    want(v) { return !live(v) ? 0 : v.p.ball ? 0.8 : dashGoal(v) ? 0.6 : 0.3; },
    intent() { return {}; },
  },
  $wantsBall: {
    why: 'speed is best with the ball in transition',
    want(v) {
      const p = v.p, E = v.engine, H = v.holder;
      if (p.ball || !H || !E.sameTeam(H, p) || v.me?.half === 'defend') return 0;
      return v.me ? genericWantsBall(v) : 0;
    },
    intent: () => ({}),
  },
  awaken: {
    why: 'LET ME BE SPEED has no condition: awaken when the floor opens up, then Speed',
    want(v) { return live(v) ? (v.p.ball ? 0.6 : 0.35) : 0; },
    intent() { return {}; },
  },
  zone: {
    why: 'SPRINTER is always on: wear it any time',
    want(v) { return live(v) ? 0.6 : 0; },
    intent() { return {}; },
  },
};
export const ZONES = { 'quick.sprinter': AI.zone };

// what the driver should fear from a Quick it can see (the counters):
//   Dash        it can't be slowed - get position before it starts; it raises his block range: don't shoot into him
//               at the end of one
//   Boost       3 s: a slow cancels it - slow him first
//   Speed       don't reach in while it runs (his handle meets every steal with a dribble that breaks the stealer):
//               contain him, take the shot away
export const COUNTER = {
  threats(q, seen = {}) {
    const out = [];
    const ready = (id) => (seen.cdGuess ? (seen.cdGuess[id] ?? 0) <= 0 : true);
    const running = (id) => (seen.running || []).some((r) => r.id === id);
    if (!q.ball) out.push({ kind: 'block', ready: ready('quick.dash'), reach: REACH, extra: DASH.blockAdd });
    if (running('quick.speed')) out.push({ kind: 'dribble', noSteal: true, live: true, dur: SPEED.dur });
    if (running('quick.boost')) out.push({ kind: 'speed', dur: BOOST.dur });
    return out;
  },
  avoidSteal(q, seen = {}) { return (seen.running || []).some((r) => r.id === 'quick.speed'); },
};
// QUICK's temperament (adaptation): eager, restless
export const PERSONALITY = { risk: 0.55, tilt: 0.15, patience: 0.3, aggression: 0.6, teamwork: 0.5, hold: 0.35 };
