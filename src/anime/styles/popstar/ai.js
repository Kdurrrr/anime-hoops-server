// POPSTAR AI hints (request 13 s.17 "AI": Flip Dunk from the arc with the lane open, Music Fling when a defender is
// close enough to reach in, Soul Strings when opponents are near or their meters are full, Beam when it swings the
// possession, Melodical with the ball near the rim). The driver adds reaction time, difficulty and personality and
// calls layer.activate. Pure: no randomness, no side effects.
//   view = { p, layer, engine, game, state, opps, mates, holder, ball, hoop, dist, t }
import { FLIP, STRINGS } from './config.js';
import { genericWantsBall } from '../../ai/generic.js';
import { playOf } from './play.js';
import { angDiff, rimOf, D2 } from './court.js';
import { flipSpot, stringsTargets, slamSpot } from './targets.js';

const oppsOf = (v) => (v.opps || v.engine?.opponentsOf(v.p) || []).filter((q) => v.engine?.inPlay?.(q) ?? true);
const live = (v) => (v.engine?.isLive ? v.engine.isLive() : true);
const rimAng = (p, E) => { const h = E.attackHoop(p); if (!h) return p.facing || 0; const c = rimOf(h); return Math.atan2(c.y - p.pos.y, c.x - p.pos.x); };
function pressure(v) {
  const p = v.p, a = rimAng(p, v.engine);
  let best = null, bd = Infinity;
  for (const q of oppsOf(v)) { if (q.down) continue; const dx = q.pos.x - p.pos.x, dy = q.pos.y - p.pos.y, d = Math.hypot(dx, dy); if (Math.abs(angDiff(Math.atan2(dy, dx), a)) > 1.2) continue; if (d < bd) { bd = d; best = q; } }
  return { q: best, d: bd };
}
function laneCrowd(v) {
  const p = v.p, E = v.engine, h = E.attackHoop(p); if (!h) return 0;
  const c = rimOf(h), F = { x: c.x - p.pos.x, y: c.y - p.pos.y }, L = Math.hypot(F.x, F.y) || 1;
  let n = 0;
  for (const q of oppsOf(v)) { if (q.down) continue; const dx = q.pos.x - p.pos.x, dy = q.pos.y - p.pos.y, a = (dx * F.x + dy * F.y) / L, b = Math.abs(dx * -F.y + dy * F.x) / L; if (a > 0 && a < L && b < 4) n++; }
  return n;
}
export const PLAY_ONLY = new Set(['popstar.flipDunk', 'popstar.musicFling', 'popstar.soulStrings', 'popstar.guitarSlam', 'popstar.beam']);
const gatePlay = (h) => ({ ...h, want: (v) => (playOf(v.layer) ? h.want(v) : 0) });

export const AI = {
  'popstar.flipDunk': {
    cat: 'score', risk: 0.25,
    why: 'at the arc with the lane open: the flipping dunk (and the groove grows)',
    want(v) {
      const p = v.p;
      if (!p.ball || !live(v) || flipSpot(p, v.engine).why) return 0;
      const n = laneCrowd(v);
      return n === 0 ? 0.8 : n === 1 ? 0.4 : 0.1;
    },
    intent: () => ({}),
  },
  'popstar.musicFling': {
    cat: 'move', risk: 0.2,
    why: 'a defender close enough to reach in: the protected dribble breaks his ankles if he tries',
    want(v) {
      const p = v.p;
      if (!p.ball || !live(v)) return 0;
      const P = pressure(v);
      return P.d < 3.5 ? 0.75 : P.d < 6 ? 0.35 : 0;
    },
    intent: () => ({}),
  },
  'popstar.soulStrings': {
    cat: 'debuff', risk: 0.1,
    why: 'opponents near me (the slow) or with full meters (the drain)',
    want(v) {
      const p = v.p, E = v.engine;
      if (p.ball || !live(v) || p.down) return 0;
      const near = stringsTargets(p, E).filter((x) => x.k > 0.4).length;
      const full = oppsOf(v).filter((q) => (q.anime?.meter?.zone ?? 0) > 0.6).length;
      return Math.min(0.85, 0.25 * near + 0.2 * full);
    },
    intent: () => ({}),
  },
  'popstar.guitarSlam': {
    cat: 'score', risk: 0.2,
    why: 'awakened, on my own half with the ball: the leap down the court and the dunk',
    want(v) { const p = v.p; if (!live(v) || slamSpot(p, v.engine, playOf(v.layer)).why) return 0; return 0.8; },
    intent: () => ({}),
  },
  'popstar.beam': {
    cat: 'control', risk: 0.05,
    why: 'awakened: everyone down for a few seconds - best when it opens the floor for my team',
    want(v) {
      const p = v.p, E = v.engine, H = v.holder;
      if (!live(v) || p.down) return 0;
      if (H && !E.sameTeam(H, p)) return 0.8;
      if (p.ball) return 0.6;
      return 0.3;
    },
    intent: () => ({}),
  },
  $wantsBall: {
    why: 'a wing who finishes: wants it near the arc',
    want(v) {
      const p = v.p, E = v.engine, H = v.holder;
      if (p.ball || !H || !E.sameTeam(H, p)) return 0;
      return v.me ? Math.max(0.3, genericWantsBall(v)) : 0.35;
    },
    intent: () => ({}),
  },
  awaken: {
    why: 'LONG-AWAITED PERFORMANCE: my hands must be free - then the Beam and the Guitar Slam',
    want(v) { const p = v.p; if (!live(v) || p.down || p.ball) return 0; return 0.55; },
    intent: () => ({}),
  },
  zone: {
    why: 'MELODICAL: worth most with the ball and a dunk lane, or a crowd to break ankles in',
    want(v) {
      const p = v.p, E = v.engine, h = E.attackHoop(p);
      if (!live(v) || p.down) return 0.1;
      if (p.ball && h && D2(rimOf(h), p.pos) < FLIP.maxD + 4) return 0.65;
      return p.ball ? 0.4 : 0.2;
    },
    intent: () => ({}),
  },
};
for (const id of PLAY_ONLY) if (AI[id]) AI[id] = gatePlay(AI[id]);
export const ZONES = { 'popstar.melodical': AI.zone };

// what the driver should fear from a POPSTAR it has seen: the flipping dunk from the arc (stay in the lane), the
// protected dribble (don't reach in), the guitar close by (keep distance)
export const COUNTER_HINTS = {
  threats(q, seen = {}) {
    const ready = (id) => (seen.cdGuess ? (seen.cdGuess[id] ?? 0) <= 0 : true);
    const out = [];
    if (q.ball) {
      out.push({ kind: 'drive', r: FLIP.maxD, ready: ready('popstar.flipDunk'), counter: 'lane' });
      out.push({ kind: 'dribble', r: 4, ready: ready('popstar.musicFling'), counter: 'noReach' });
    } else out.push({ kind: 'debuff', r: STRINGS.r, ready: ready('popstar.soulStrings'), counter: 'distance' });
    return out;
  },
};
export { COUNTER_HINTS as COUNTER };
// POPSTAR's temperament (adaptation): showy, confident, plays to the crowd
export const PERSONALITY = { risk: 0.55, tilt: 0.15, patience: 0.45, aggression: 0.55, teamwork: 0.5, hold: 0.45 };
