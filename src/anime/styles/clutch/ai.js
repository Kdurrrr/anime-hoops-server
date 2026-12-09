// CLUTCH AI hints (request 11 §11). The driver adds reaction time, difficulty and personality and calls layer.activate.
// Pure: no randomness, no side effects. Clutch is the dependable one: he shoots when the spot is right, pressures only
// a handler he can reach, and saves the Clutch 3 for a shot he would take anyway.
//   view = { p, layer, engine, game, state, opps, mates, holder, ball, hoop, dist, t }
import { JUMP, PRESSURE, THREE } from './config.js';
import { genericWantsBall } from '../../ai/generic.js';
import { D2, rimDist } from './court.js';

const oppsOf = (v) => (v.opps || v.engine?.opponentsOf(v.p) || []).filter((q) => (v.engine?.inPlay?.(q) ?? true) && !q.down);
const nearOpp = (v, at = v.p.pos) => { let d = Infinity; for (const q of oppsOf(v)) d = Math.min(d, D2(q.pos, at)); return d; };
const live = (v) => (v.engine?.isLive ? v.engine.isLive() : true) && !v.p.down;
const playOf = (v) => { const pl = v.layer?.play; return pl && !pl.disposed ? pl : null; };
// the handler is in a protected dribble (a running move with dribble frames): pressure would only break his own ankles
const protectedNow = (v, q) => { const pl = playOf(v); return !!(pl && q && pl.protect?.isProtected?.(q, 'steal')); };

// (the moves that refuse without the play layer)
export const PLAY_ONLY = ['clutch.clutch3'];

export const AI = {
  'clutch.jumpStop': {
    cat: 'shot', risk: 0.2,
    why: 'with the ball, the hop forward lands in range and the defender is not on him: the stop gets him square for the jumper',
    want(v) {
      const p = v.p, E = v.engine;
      if (!p.ball || !live(v)) return 0;
      const d = rimDist(p, E);
      if (d - JUMP.dist > JUMP.range - 2) return 0;          // too far (refused at range; leave a margin)
      if (d < 9) return 0;                                    // in close: a finish beats a jumper
      const near = nearOpp(v);
      if (near < 3) return 0.15;                              // a man on him: the hop would walk into a block
      return near < 7 ? 0.4 : 0.6;
    },
    intent() { return {}; },
  },
  'clutch.pressure': {
    cat: 'steal', risk: 0.35,
    why: 'without the ball: a loose ball within a slide, or an enemy handler in reach who is not in a protected dribble',
    want(v) {
      const p = v.p, E = v.engine, H = v.holder;
      if (p.ball || !live(v)) return 0;
      if (H && !E.sameTeam(H, p)) {
        const d = D2(H.pos, p.pos);
        if (d > PRESSURE.reach || protectedNow(v, H)) return 0;
        return d < PRESSURE.reach * 0.6 ? 0.55 : 0.35;
      }
      if (!H) {
        for (const b of E.looseBalls?.() || []) if ((b.z || 0) < 6 && Math.hypot(b.x - p.pos.x, b.y - p.pos.y) < PRESSURE.seek * 0.8) return 0.5;
      }
      return 0;
    },
    intent() { return {}; },
  },
  'clutch.clutch3': {
    cat: 'finish', risk: 0.15,
    why: 'awakened, with the ball inside the arc but past 10 ft: the fade counts three - take it when the defender is not draped on him',
    want(v) {
      const p = v.p, E = v.engine;
      if (!p.ball || !live(v) || !playOf(v)) return 0;
      const d = rimDist(p, E);
      if (d < THREE.minD || d + THREE.fadeBack > THREE.range) return 0;
      const near = nearOpp(v);
      // the best value is a mid-range spot (a 2 that counts 3); a contest close up is the block risk
      return (d < 22 ? 0.85 : 0.6) - (near < 3 ? 0.3 : 0);
    },
    intent() { return {}; },
  },
  $wantsBall: {
    why: 'a reliable option: he wants it on the wing',
    want(v) {
      const p = v.p, E = v.engine, H = v.holder;
      if (p.ball || !H || !E.sameTeam(H, p) || v.me?.half === 'defend') return 0;
      return v.me ? genericWantsBall(v) : 0;
    },
    intent: () => ({}),
  },
  awaken: {
    why: 'CLUTCH UP needs the ball: awaken with it in the front court, then the Clutch 3 from a spot he likes',
    want(v) { const E = v.engine; return v.p.ball && live(v) && rimDist(v.p, E) < 30 ? 0.7 : 0; },
    intent() { return {}; },
  },
  zone: {
    why: 'HUSTLE pays while the ball is loose: wear it on a long rebound or a scramble',
    want(v) { const E = v.engine; return !v.holder && (E.looseBalls?.() || []).length ? 0.8 : 0.1; },
    intent() { return {}; },
  },
};
// (directive 11) the press timing of this Style's Zone, keyed by Zone id (ai/index.js zoneHint)
export const ZONES = { 'clutch.hustle': AI.zone };

// what the driver should fear from a Clutch it can see (the counters):
//   Jump Stop      a contest at the release: the hop is forward, the stop is ~0.56 s after the press - step into him
//   Pressure       keep the dribble alive (a protected dribble move beats it and breaks his ankles); never hold it
//                  still in front of him
//   Clutch 3       a fadeaway from inside the arc that counts three: contest it like a three, wherever it goes up
export const COUNTER = {
  threats(q, seen = {}) {
    const out = [];
    const ready = (id) => (seen.cdGuess ? (seen.cdGuess[id] ?? 0) <= 0 : true);
    if (q.ball) {
      out.push({ kind: 'shot', ready: ready('clutch.jumpStop'), stepIn: JUMP.dist });
      if (seen.awaken) out.push({ kind: 'shot', three: true, anywhere: true });
    } else out.push({ kind: 'steal', ready: ready('clutch.pressure'), reach: PRESSURE.reach });
    return out;
  },
  avoidSteal(q, seen = {}) { return false; },
};
// CLUTCH's temperament (adaptation): steady and dependable
export const PERSONALITY = { risk: 0.45, tilt: 0.1, patience: 0.65, aggression: 0.55, teamwork: 0.55, hold: 0.5 };
