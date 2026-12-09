// REFEREE AI hints (request 13 s.14 "AI": Foul against credible shooting opportunities - never a field with no scoring
// threat near it; Bench for offensive separation). The driver adds reaction time, difficulty and personality and calls
// layer.activate. Pure: no randomness, no side effects.
//   view = { p, layer, engine, game, state, opps, mates, holder, ball, hoop, dist, t }
import { BENCH, FOUL, TECH } from './config.js';
import { genericWantsBall } from '../../ai/generic.js';
import { playOf } from './play.js';
import { D2, spot, angDiff, rimOf } from './court.js';
import { bookSpot, foulThreat, benchVictims, ladiesSpot, step3Spot } from './targets.js';

const oppsOf = (v) => (v.opps || v.engine?.opponentsOf(v.p) || []).filter((q) => v.engine?.inPlay?.(q) ?? true);
const live = (v) => (v.engine?.isLive ? v.engine.isLive() : true);
const rimAng = (p, E) => { const h = E.attackHoop(p); if (!h) return p.facing || 0; const c = rimOf(h); return Math.atan2(c.y - p.pos.y, c.x - p.pos.x); };
// the nearest standing defender between him and the rim, and how far
function pressure(v) {
  const p = v.p, a = rimAng(p, v.engine);
  let best = null, bd = Infinity;
  for (const q of oppsOf(v)) { if (q.down) continue; const dx = q.pos.x - p.pos.x, dy = q.pos.y - p.pos.y, d = Math.hypot(dx, dy); if (Math.abs(angDiff(Math.atan2(dy, dx), a)) > 1.2) continue; if (d < bd) { bd = d; best = q; } }
  return { q: best, d: bd };
}
// the side with more room: +1 / -1 along his lateral (away from the nearest other defenders)
function roomSide(v) {
  const p = v.p, a = rimAng(p, v.engine), R = { x: -Math.sin(a), y: Math.cos(a) };
  let s = 0;
  for (const q of oppsOf(v)) { if (q.down) continue; const d = D2(q.pos, p.pos); if (d > 14) continue; s -= Math.sign((q.pos.x - p.pos.x) * R.x + (q.pos.y - p.pos.y) * R.y) / Math.max(2, d); }
  const side = s >= 0 ? 1 : -1;
  return { x: R.x * side, y: R.y * side };
}
export const PLAY_ONLY = new Set(['referee.bookDunk', 'referee.foul', 'referee.bench', 'referee.youLadiesAlright', 'referee.threeStepShot']);
const gatePlay = (h) => ({ ...h, want: (v) => (playOf(v.layer) ? h.want(v) : 0) });

export const AI = {
  'referee.bookDunk': {
    cat: 'score', risk: 0.25,
    why: 'round the arc with the ball: the quick dribble in and the dunk off the book - best with the lane open',
    want(v) {
      const p = v.p;
      if (!p.ball || !live(v) || bookSpot(p, v.engine).why) return 0;
      const P = pressure(v);
      return P.q && P.d < 5 ? 0.3 : 0.6;
    },
    intent: () => ({}),
  },
  'referee.foul': {
    cat: 'defense', risk: 0.1,
    why: 'a credible shot coming: their handler is inside my sphere in range of the rim - stop it (never a field with no threat)',
    want(v) {
      const p = v.p;
      if (p.ball || p.down || !live(v)) return 0;
      const q = foulThreat(p, v.engine);
      if (!q) return 0;
      const s = spot(q, v.engine);
      return s && s.D < 24 ? 0.85 : 0.6;
    },
    intent: () => ({}),
  },
  'referee.bench': {
    cat: 'move', risk: 0.2,
    why: 'separation: defenders close round me - the bench dribble and they are stunned',
    want(v) {
      const p = v.p;
      if (!p.ball || !live(v)) return 0;
      const n = benchVictims(p, v.engine).filter((q) => D2(q.pos, p.pos) <= BENCH.stunR * 0.85).length;
      return n >= 2 ? 0.8 : n === 1 ? 0.55 : 0;
    },
    intent(v) { return { dir: roomSide(v) }; },
  },
  'referee.youLadiesAlright': {
    cat: 'score', risk: 0.1,
    why: 'awakened, within half court: past them both and the dunk for 3',
    want(v) { const p = v.p; return p.ball && live(v) && !ladiesSpot(p, v.engine).why ? 0.75 : 0; },
    intent(v) { return { dir: roomSide(v) }; },
  },
  'referee.threeStepShot': {
    cat: 'shot', risk: 0.1,
    why: 'awakened, on their half and not too close: three dribbles and the shot for 3',
    want(v) {
      const p = v.p;
      if (!p.ball || !live(v)) return 0;
      const S = step3Spot(p, v.engine);
      if (S.why) return 0;
      return S.D >= 20 ? 0.75 : 0.45;
    },
    intent(v) { return { dir: roomSide(v) }; },
  },
  $wantsBall: {
    why: 'a scorer: wants it near the arc',
    want(v) {
      const p = v.p, E = v.engine, H = v.holder;
      if (p.ball || !H || !E.sameTeam(H, p)) return 0;
      return v.me ? Math.max(0.3, genericWantsBall(v)) : 0.35;
    },
    intent: () => ({}),
  },
  awaken: {
    why: 'REF DO SOMETHING! needs me WITHOUT the ball: awaken off it (then the dunk and the three)',
    want(v) { const p = v.p; if (!live(v) || p.ball || p.down) return 0; return 0.55; },
    intent: () => ({}),
  },
  zone: {
    why: 'TECHNICAL: near their players their moves may be called off; best on defence near their handler',
    want(v) {
      const p = v.p, E = v.engine, H = v.holder;
      if (!live(v) || p.down) return 0.1;
      if (H && !E.sameTeam(H, p) && D2(H.pos, p.pos) < TECH.r * 0.6) return 0.6;
      return 0.2;
    },
    intent: () => ({}),
  },
};
for (const id of PLAY_ONLY) if (AI[id]) AI[id] = gatePlay(AI[id]);
export const ZONES = { 'referee.technical': AI.zone };

// what the driver should fear from a REFEREE it has seen: the sphere off the ball (don't shoot or pass from inside it),
// the bench dribble on the ball (don't crowd him), Technical near him (moves may be called off)
export const COUNTER_HINTS = {
  threats(q, seen = {}) {
    const ready = (id) => (seen.cdGuess ? (seen.cdGuess[id] ?? 0) <= 0 : true);
    const out = [];
    if (q.ball) out.push({ kind: 'stun', r: BENCH.stunR, ready: ready('referee.bench'), counter: 'space' });
    else out.push({ kind: 'field', r: FOUL.r, ready: ready('referee.foul'), counter: 'shootOutside' });
    if (q.anime?.zone?.active) out.push({ kind: 'silence', r: TECH.r, counter: 'distance' });
    return out;
  },
};
export { COUNTER_HINTS as COUNTER };
// REFEREE's temperament (adaptation): composed, decisive, a good defender
export const PERSONALITY = { risk: 0.45, tilt: 0.1, patience: 0.6, aggression: 0.5, teamwork: 0.55, hold: 0.5 };
