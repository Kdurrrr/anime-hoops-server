// LAZY WORKER AI hints (request 13 s.16 "AI": Trap only when a flying ball is really close, Catch Me when the defender
// is close enough to step back from, Cook early in the Awakening, the toss only when a ball is in the air). The driver
// adds reaction time, difficulty and personality and calls layer.activate. Pure: no randomness, no side effects.
//   view = { p, layer, engine, game, state, opps, mates, holder, ball, hoop, dist, t }
import { TRAP, CATCH } from './config.js';
import { genericWantsBall } from '../../ai/generic.js';
import { playOf } from './play.js';
import { angDiff, rimOf } from './court.js';
import { trapSpot, catchSpot, nextSpot } from './targets.js';

const oppsOf = (v) => (v.opps || v.engine?.opponentsOf(v.p) || []).filter((q) => v.engine?.inPlay?.(q) ?? true);
const live = (v) => (v.engine?.isLive ? v.engine.isLive() : true);
const rimAng = (p, E) => { const h = E.attackHoop(p); if (!h) return p.facing || 0; const c = rimOf(h); return Math.atan2(c.y - p.pos.y, c.x - p.pos.x); };
function pressure(v) {
  const p = v.p, a = rimAng(p, v.engine);
  let best = null, bd = Infinity;
  for (const q of oppsOf(v)) { if (q.down) continue; const dx = q.pos.x - p.pos.x, dy = q.pos.y - p.pos.y, d = Math.hypot(dx, dy); if (Math.abs(angDiff(Math.atan2(dy, dx), a)) > 1.2) continue; if (d < bd) { bd = d; best = q; } }
  return { q: best, d: bd };
}
export const PLAY_ONLY = new Set(['lazyworker.trap', 'lazyworker.catchMe', 'lazyworker.cook', 'lazyworker.nextGame']);
const gatePlay = (h) => ({ ...h, want: (v) => (playOf(v.layer) ? h.want(v) : 0) });

export const AI = {
  'lazyworker.trap': {
    cat: 'intercept', risk: 0.2,
    why: 'a ball in the air right by me (a loose one near their rim, or their pass round the arc): trap it and shoot',
    want(v) {
      const p = v.p;
      if (p.ball || !live(v) || p.down) return 0;
      const S = trapSpot(p, v.engine, playOf(v.layer));
      if (S.why) return 0;
      return S.kind === 'pass' ? 0.85 : 0.7;
    },
    intent: () => ({}),
  },
  'lazyworker.catchMe': {
    cat: 'shot', risk: 0.2,
    why: 'at the arc with a defender close: the lazy step back and the 360 for 3',
    want(v) {
      const p = v.p;
      if (!p.ball || !live(v) || catchSpot(p, v.engine).why) return 0;
      const P = pressure(v);
      return P.d < 4 ? 0.8 : P.d < 8 ? 0.55 : 0.3;
    },
    intent: () => ({}),
  },
  'lazyworker.cook': {
    cat: 'buff', risk: 0.05,
    why: 'awakened and my hands free: cook now, the burger or the fries help the rest of it',
    want(v) { const p = v.p; if (p.ball || !live(v) || p.down) return 0; return 0.7; },
    intent: () => ({}),
  },
  'lazyworker.nextGame': {
    cat: 'score', risk: 0.1,
    why: 'awakened, at the arc, a ball in the air within reach: it comes to me and I toss it in for 2',
    want(v) {
      const p = v.p;
      if (p.ball || !live(v) || p.down) return 0;
      return nextSpot(p, v.engine, playOf(v.layer)).why ? 0 : 0.8;
    },
    intent: () => ({}),
  },
  $wantsBall: {
    why: 'a shooter: wants it at the arc',
    want(v) {
      const p = v.p, E = v.engine, H = v.holder;
      if (p.ball || !H || !E.sameTeam(H, p)) return 0;
      return v.me ? Math.max(0.3, genericWantsBall(v)) : 0.3;
    },
    intent: () => ({}),
  },
  awaken: {
    why: 'EMPLOYEE OF THE MONTH: needs the ball - then Cook, and the toss when a ball is up',
    want(v) { const p = v.p; if (!live(v) || p.down || !p.ball) return 0; return 0.55; },
    intent: () => ({}),
  },
  zone: {
    why: 'no Zone (none is documented)',
    want: () => 0,
    intent: () => ({}),
  },
};
for (const id of PLAY_ONLY) if (AI[id]) AI[id] = gatePlay(AI[id]);
export const ZONES = {};

// what the driver should fear from a LAZY WORKER it has seen: a loose ball or a pass near him (he traps it), the step
// back at the arc (stay close, contest the 360)
export const COUNTER_HINTS = {
  threats(q, seen = {}) {
    const ready = (id) => (seen.cdGuess ? (seen.cdGuess[id] ?? 0) <= 0 : true);
    const out = [];
    if (q.ball) out.push({ kind: 'shot', r: CATCH.maxD, ready: ready('lazyworker.catchMe'), counter: 'contest' });
    else out.push({ kind: 'intercept', r: TRAP.reach, ready: ready('lazyworker.trap'), counter: 'passAway' });
    return out;
  },
};
export { COUNTER_HINTS as COUNTER };
// LAZY WORKER's temperament (adaptation): patient, unbothered, opportunistic
export const PERSONALITY = { risk: 0.35, tilt: 0.05, patience: 0.8, aggression: 0.3, teamwork: 0.5, hold: 0.6 };
