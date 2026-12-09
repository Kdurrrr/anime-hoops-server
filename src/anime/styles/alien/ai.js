// ALIEN AI hints (request 13 s.11 "AI": use the length on both ends - The Reach when a shooter is in the dome, the
// back-down when a defender is in front inside the arc, the Hot Step when a jump-blocker waits at the rim, the Alley
// when a teammate has the ball within reach of a pass, the Shift only with room to step into the loose ball). The
// driver adds reaction time, difficulty and personality and calls layer.activate. Pure: no randomness, no side effects.
// Never imports index.js (the checks live in targets.js, so the AI asks exactly what the ability will accept).
//   view = { p, layer, engine, game, state, opps, mates, holder, ball, hoop, dist, t }
import { DRIBBLE, SHIFT, DOM, REACH, ALLEY } from './config.js';
import { genericWantsBall } from '../../ai/generic.js';
import { playOf } from './play.js';
import { D2, spot, rimOf } from './court.js';
import { dribbleVictims, domSpot, domVictim, layupSpot, hotStepSpot, alleySpot, posterSpot, insideReach } from './targets.js';

const oppsOf = (v) => (v.opps || v.engine?.opponentsOf(v.p) || []).filter((q) => (v.engine?.inPlay?.(q) ?? true) && !q.down);
const live = (v) => (v.engine?.isLive ? v.engine.isLive() : true);
const toRimAng = (v) => { const c = rimOf(v.engine.attackHoop(v.p)); return Math.atan2(c.y - v.p.pos.y, c.x - v.p.pos.x); };
// the Shift: the side away from the closest defender, and only when nobody else stands near where the ball will land
function shiftPlan(v) {
  const p = v.p, E = v.engine;
  if (!p.ball || !live(v) || !E.attackHoop(p)) return null;
  const os = oppsOf(v);
  let near = null, bd = Infinity;
  for (const q of os) { const d = D2(q.pos, p.pos); if (d < bd) { bd = d; near = q; } }
  if (!near || bd > 5) return null;
  const a = toRimAng(v), R = { x: -Math.sin(a), y: Math.cos(a) };
  const s = (near.pos.x - p.pos.x) * R.x + (near.pos.y - p.pos.y) * R.y > 0 ? -1 : 1, dir = { x: R.x * s, y: R.y * s };
  const land = { x: p.pos.x + dir.x * (SHIFT.len + SHIFT.ballLead), y: p.pos.y + dir.y * (SHIFT.len + SHIFT.ballLead) };
  for (const q of os) if (D2(q.pos, land) < 3.5) return null;        // somebody would take it
  return { dir, w: bd < 3 ? 0.65 : 0.45 };
}
// The Reach: an opponent with the ball (or about to shoot) inside the dome, in his own scoring range
function reachPlan(v) {
  const p = v.p, E = v.engine, H = v.holder;
  if (p.ball || p.down || !live(v) || !H || E.sameTeam(H, p) || H.down) return null;
  if (!insideReach(p, H) && D2(H.pos, p.pos) > REACH.r + 3) return null;
  const s = spot(H, E);
  if (!s || s.D > 28) return null;
  return { w: insideReach(p, H) ? 0.75 : 0.45 };
}
// a jump-blocker standing near the rim: the Hot Step's fake jump beats him
function rimGuard(v) {
  const E = v.engine, h = E.attackHoop(v.p); if (!h) return false;
  const c = rimOf(h);
  return oppsOf(v).some((q) => D2(q.pos, c) < 9);
}
export const PLAY_ONLY = new Set(['alien.dribble', 'alien.shift', 'alien.dominance', 'alien.domLayup', 'alien.hotStep', 'alien.reach', 'alien.alley', 'alien.poster']);
const gatePlay = (h) => ({ ...h, want: (v) => (playOf(v.layer) ? h.want(v) : 0) });

export const AI = {
  'alien.dribble': {
    cat: 'move', risk: 0.2,
    why: 'a defender right on him: the small dribble stuns him, and opens Alien Shift',
    want(v) {
      const p = v.p, E = v.engine;
      if (!p.ball || !live(v) || !E.attackHoop(p)) return 0;
      return dribbleVictims(p, E, toRimAng(v)).length ? 0.6 : 0;
    },
    intent: () => ({}),
  },
  'alien.shift': {
    cat: 'move', risk: 0.35,
    why: 'the defender is close: shift away from him with the ball loose - only when nobody else stands where it lands',
    want(v) { const f = shiftPlan(v); return f ? f.w : 0; },
    intent(v) { const f = shiftPlan(v); return f ? { dir: f.dir } : {}; },
  },
  'alien.dominance': {
    cat: 'move', risk: 0.25,
    why: 'inside the arc with a man in front: back him down, then the layup or the hot step',
    want(v) {
      const p = v.p, E = v.engine;
      if (!p.ball || !live(v) || domSpot(p, E).why) return 0;
      return domVictim(p, E) ? 0.7 : 0.25;
    },
    intent: () => ({}),
  },
  'alien.domLayup': {
    cat: 'score', risk: 0.25,
    why: 'after the back-down, nobody at the rim: the quick long-armed layup',
    want(v) { const p = v.p; return p.ball && live(v) && !layupSpot(p, v.engine).why ? (rimGuard(v) ? 0.45 : 0.75) : 0; },
    intent: () => ({}),
  },
  'alien.hotStep': {
    cat: 'score', risk: 0.15,
    why: 'after the back-down with a jump-blocker waiting: the two hops and the dunk ordinary blocks can\'t touch',
    want(v) { const p = v.p; return p.ball && live(v) && !hotStepSpot(p, v.engine).why ? (rimGuard(v) ? 0.8 : 0.5) : 0; },
    intent: () => ({}),
  },
  'alien.reach': {
    cat: 'defense', risk: 0.1,
    why: 'on defence, the shooter is in the dome (or about to be): his shots and layups are blocked loose for 10 s',
    want(v) { const f = reachPlan(v); return f ? f.w : 0; },
    intent: () => ({}),
  },
  'alien.alley': {
    cat: 'score', risk: 0.15,
    why: 'awakened, from the arc: a teammate with the ball within a pass throws it up (or he takes it up alone)',
    want(v) {
      const p = v.p, s = alleySpot(p, v.engine);
      if (!live(v) || s.why) return 0;
      return s.mate ? 0.8 : 0.45;
    },
    intent: () => ({}),
  },
  'alien.poster': {
    cat: 'score', risk: 0.1,
    why: 'awakened, on their side with the ball: the drive and the dunk over the man in the way',
    want(v) { const p = v.p, s = posterSpot(p, v.engine); return live(v) && !s.why && s.D < 30 ? 0.8 : 0; },
    intent: () => ({}),
  },
  $wantsBall: {
    why: 'the big: wants it inside the arc, where Dominance and the long arms work',
    want(v) {
      const p = v.p, E = v.engine, H = v.holder;
      if (p.ball || !H || !E.sameTeam(H, p)) return 0;
      const s = spot(p, E), base = s && s.front && s.D < DOM.maxD ? 0.55 : 0.35;
      return v.me ? Math.max(base, genericWantsBall(v)) : base;
    },
    intent: () => ({}),
  },
  awaken: {
    why: 'OUT OF THIS WORLD needs empty hands: awaken off the ball (the Alley from a teammate, the Poster after)',
    want(v) {
      const p = v.p, E = v.engine, H = v.holder;
      if (!live(v) || p.ball || p.down) return 0;
      return H && E.sameTeam(H, p) ? 0.65 : 0.35;
    },
    intent: () => ({}),
  },
  zone: {
    why: 'EXTRATERRESTRIAL: more block and steal reach, a higher jump, a longer shot - good at both ends',
    want(v) { const p = v.p; return live(v) && !p.down ? (v.holder && !v.engine.sameTeam(v.holder, p) ? 0.55 : 0.45) : 0; },
    intent: () => ({}),
  },
};
for (const id of PLAY_ONLY) if (AI[id]) AI[id] = gatePlay(AI[id]);
export const ZONES = { 'alien.extraterrestrial': AI.zone };

// what the driver should fear from an ALIEN it has seen: the dome (don't shoot inside it - pass out or wait it out;
// never pump-fake a pass in it), the back-down (keep your feet, don't jump at the Hot Step), the Shift (the ball is
// loose: jump the spot)
export const COUNTER = {
  threats(q, seen = {}) {
    const ready = (id) => (seen.cdGuess ? (seen.cdGuess[id] ?? 0) <= 0 : true);
    const out = [];
    if (q.ball) {
      out.push({ kind: 'drive', range: DOM.maxD, ready: ready('alien.dominance'), counter: 'stayGrounded' });
      out.push({ kind: 'loose', range: DRIBBLE.stunR + SHIFT.len, ready: ready('alien.dribble'), counter: 'jumpTheSpot' });
      if (q.anime?.awaken?.active) out.push({ kind: 'dunk', range: ALLEY.maxD, cine: true });
    } else out.push({ kind: 'block', r: REACH.r, ready: ready('alien.reach'), counter: 'shootOutside' });
    return out;
  },
};
// ALIEN's temperament (adaptation): calm, patient, unhurried - he lets the length work
export const PERSONALITY = { risk: 0.45, tilt: 0.05, patience: 0.7, aggression: 0.45, teamwork: 0.65, hold: 0.5 };
