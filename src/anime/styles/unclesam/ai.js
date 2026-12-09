// UNCLE SAM AI hints (request 13 s.15 "AI": Declaration to open real chances, Eagle Drive near the arc, Star Shot from
// deep on their half, Cannon Pass only to a real teammate, President when the team gains from it). The driver adds
// reaction time, difficulty and personality and calls layer.activate. Pure: no randomness, no side effects.
//   view = { p, layer, engine, game, state, opps, mates, holder, ball, hoop, dist, t }
import { EAGLE, STAR } from './config.js';
import { genericWantsBall } from '../../ai/generic.js';
import { playOf } from './play.js';
import { D2, angDiff, rimOf } from './court.js';
import { eagleSpot, starSpot, nearestMate, openMate } from './targets.js';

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
// the defenders standing in the lane between him and the rim (a drive would meet them)
function laneCrowd(v) {
  const p = v.p, E = v.engine, h = E.attackHoop(p); if (!h) return 0;
  const c = rimOf(h), F = { x: c.x - p.pos.x, y: c.y - p.pos.y }, L = Math.hypot(F.x, F.y) || 1;
  let n = 0;
  for (const q of oppsOf(v)) { if (q.down) continue; const dx = q.pos.x - p.pos.x, dy = q.pos.y - p.pos.y, a = (dx * F.x + dy * F.y) / L, b = Math.abs(dx * -F.y + dy * F.x) / L; if (a > 0 && a < L && b < 4) n++; }
  return n;
}
export const PLAY_ONLY = new Set(['unclesam.declaration', 'unclesam.eagleDrive', 'unclesam.starShot', 'unclesam.cannonPass', 'unclesam.freedom']);
const gatePlay = (h) => ({ ...h, want: (v) => (playOf(v.layer) ? h.want(v) : 0) });

export const AI = {
  'unclesam.declaration': {
    cat: 'score', risk: 0.2,
    why: 'with the ball where one of the pair fits: near the arc (Eagle Drive) or deep on their half (Star Shot)',
    want(v) {
      const p = v.p, E = v.engine;
      if (!p.ball || !live(v)) return 0;
      const eagle = !eagleSpot(p, E).why, star = !starSpot(p, E).why;
      if (!eagle && !star) return 0;
      return pressure(v).d < 4 ? 0.3 : 0.55;
    },
    intent: () => ({}),
  },
  'unclesam.eagleDrive': {
    cat: 'score', risk: 0.25,
    why: 'near the arc with the lane open: the wings carry me to the rim (a defender in the lane can block it)',
    want(v) {
      const p = v.p;
      if (!p.ball || !live(v) || eagleSpot(p, v.engine).why) return 0;
      const n = laneCrowd(v);
      return n === 0 ? 0.85 : n === 1 ? 0.45 : 0.15;
    },
    intent: () => ({}),
  },
  'unclesam.starShot': {
    cat: 'shot', risk: 0.2,
    why: 'deep on their half with nobody close enough to jump into the brace: the launcher for 3',
    want(v) {
      const p = v.p;
      if (!p.ball || !live(v) || starSpot(p, v.engine).why) return 0;
      const P = pressure(v);
      return P.d < 3.5 ? 0.15 : P.d < 6 ? 0.5 : 0.8;
    },
    intent: () => ({}),
  },
  'unclesam.cannonPass': {
    cat: 'pass', risk: 0.1,
    why: 'a real teammate to hit, open, with me pressured: the protected pass (never without a recipient)',
    want(v) {
      const p = v.p, E = v.engine;
      if (!p.ball || !live(v)) return 0;
      const m = openMate(p, E);
      if (!m) return 0;
      const P = pressure(v);
      return m.open ? (P.d < 5 ? 0.75 : 0.35) : 0.1;
    },
    intent: () => ({}),
  },
  'unclesam.freedom': {
    cat: 'score', risk: 0.05,
    why: 'awakened: the full-court declaration is 3 points whoever has the ball - best when they have it',
    want(v) {
      const p = v.p, E = v.engine, H = v.holder;
      if (!live(v) || p.down) return 0;
      if (H && !E.sameTeam(H, p)) return 0.9;
      return 0.6;
    },
    intent: () => ({}),
  },
  $wantsBall: {
    why: 'a point guard: wants it near the arc',
    want(v) {
      const p = v.p, E = v.engine, H = v.holder;
      if (p.ball || !H || !E.sameTeam(H, p)) return 0;
      return v.me ? Math.max(0.3, genericWantsBall(v)) : 0.35;
    },
    intent: () => ({}),
  },
  awaken: {
    why: 'I WANT YOU FOR BASKETBALL: ZERO: with or without the ball - then Freedom! for 3',
    want(v) { const p = v.p; if (!live(v) || p.down) return 0; return 0.6; },
    intent: () => ({}),
  },
  zone: {
    why: 'PRESIDENT: worth most with teammates on the floor whose meters still need filling',
    want(v) {
      const p = v.p, E = v.engine;
      if (!live(v) || p.down) return 0.1;
      const mates = E.teammatesOf(p).filter((q) => E.inPlay(q));
      if (!mates.length) return p.ball ? 0.35 : 0.15;
      const room = mates.filter((q) => !q.anime?.zone?.active && (q.anime?.meter?.zone ?? 1) < 0.85).length;
      return room ? 0.55 + 0.1 * Math.min(2, room) : 0.3;
    },
    intent: () => ({}),
  },
};
for (const id of PLAY_ONLY) if (AI[id]) AI[id] = gatePlay(AI[id]);
export const ZONES = { 'unclesam.president': AI.zone };

// what the driver should fear from an UNCLE SAM it has seen: the drive near the arc (stay in the lane), the launcher
// from deep (jump into the brace), the protected pass (only an ability can take it)
export const COUNTER_HINTS = {
  threats(q, seen = {}) {
    const ready = (id) => (seen.cdGuess ? (seen.cdGuess[id] ?? 0) <= 0 : true);
    const out = [];
    if (q.ball) {
      out.push({ kind: 'drive', r: EAGLE.maxD, ready: ready('unclesam.declaration'), counter: 'lane' });
      out.push({ kind: 'shot', r: STAR.maxD, ready: ready('unclesam.declaration'), counter: 'contest' });
      out.push({ kind: 'pass', r: 0, ready: ready('unclesam.cannonPass'), counter: 'abilityIntercept' });
    }
    return out;
  },
};
export { COUNTER_HINTS as COUNTER };
// UNCLE SAM's temperament (adaptation): loud, showy, a playmaker
export const PERSONALITY = { risk: 0.6, tilt: 0.2, patience: 0.4, aggression: 0.6, teamwork: 0.65, hold: 0.4 };
void D2; void nearestMate;
