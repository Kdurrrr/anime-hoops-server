// AIR AI hints (request 13 s.8 "AI"). The driver adds reaction time, difficulty and personality and calls
// layer.activate. Pure: no randomness, no side effects.
//   view = { p, layer, engine, game, state, opps, mates, holder, ball, hoop, dist, t }
// Air is the shot maker: Fadeaway when the man guarding him is close (the turn stuns him) or from deep where nothing
// else scores; Air Dribble to break a defender who is right on him; Air Freeze only on a fresh enemy shot he can
// actually reach; Flying Dunk from the free-throw region (or on a teammate's miss in the air near him); Trophy only on
// a handler on his side of the court.
import { FADE, DRIBBLE, FREEZE, FLYING, TROPHY } from './config.js';
import { genericWantsBall } from '../../ai/generic.js';
import { playOf } from './play.js';
import { unit, D2, spot, opponentInFront } from './court.js';
import { freezeTarget, putbackBall, putbackPlan, trophyTarget } from './targets.js';

const oppsOf = (v) => (v.opps || v.engine?.opponentsOf(v.p) || []).filter((q) => v.engine?.inPlay?.(q) ?? true);
const live = (v) => (v.engine?.isLive ? v.engine.isLive() : true);
const nowOf = (v) => (v.layer?.now ? v.layer.now() : v.t ?? 0);
function guardOn(v, range) {
  const p = v.p, E = v.engine, h = v.hoop || E.attackHoop?.(p);
  if (!h) return null;
  const u = unit(h.x - p.pos.x, h.y - p.pos.y);
  return opponentInFront(p, E, Math.atan2(u.y, u.x), { range, cone: FADE.stunCone });
}
// Air Freeze: a fresh enemy shot whose ball his leap can meet (the sim's own reach test, honest)
function freezePlan(v) {
  const p = v.p, E = v.engine;
  if (p.ball || p.down || p.grounded === false || !playOf(v.layer)) return null;
  const T = freezeTarget(p, E, nowOf(v));
  if (!T) return null;
  const reach = FREEZE.handReach + FREEZE.maxLeap;
  if (T.b.z > reach + FREEZE.touchR) return null;
  return { w: T.d < 12 ? 0.9 : 0.7, why: 'a fresh enemy shot within his leap: freeze it and drive it down' };
}

export const PLAY_ONLY = new Set(['air.fadeaway', 'air.dribble', 'air.freeze', 'air.flyingDunk', 'air.trophy']);
const gatePlay = (h) => ({ ...h, want: (v) => (playOf(v.layer) ? h.want(v) : 0) });

export const AI = {
  'air.fadeaway': {
    cat: 'shot', risk: 0.25,
    why: 'with the ball on the attacking half: when the man guarding him is close (the turn stuns him) or from deep',
    want(v) {
      const p = v.p, s = spot(p, v.engine);
      if (!p.ball || !s || !s.front || s.D > FADE.maxD || !live(v)) return 0;
      const g = guardOn(v, FADE.stunR);
      if (g && s.D >= 12) return 0.75;
      if (s.D > 26) return 0.55;
      return s.three ? 0.45 : 0.25;
    },
    reason(v) { return guardOn(v, FADE.stunR) ? 'the man on him freezes on the turn: an open fadeaway' : 'a deep fadeaway with the miss chances forgiven'; },
    intent(v) { const p = v.p, mates = (v.mates || []).filter((q) => q !== p); const q = mates[0]; return q ? { dir: unit(q.pos.x - p.pos.x, q.pos.y - p.pos.y) } : {}; },
  },
  'air.dribble': {
    cat: 'move', risk: 0.2,
    why: 'with the ball, a defender right on him: the side step, the cross, the plant breaks him, the burst into space',
    want(v) {
      const p = v.p, E = v.engine;
      if (!p.ball || !live(v)) return 0;
      const close = oppsOf(v).some((q) => !q.down && D2(q.pos, p.pos) <= DRIBBLE.stunR);
      return close ? 0.6 : 0;
    },
    // the burst goes to the open side: away from the nearest other defender
    intent(v) {
      const p = v.p, E = v.engine, h = v.hoop || E.attackHoop?.(p);
      if (!h) return {};
      const F = unit(h.x - p.pos.x, h.y - p.pos.y), R = { x: -F.y, y: F.x };
      let s = 0;
      for (const q of oppsOf(v)) { const d = D2(q.pos, p.pos); if (d < 18) s -= Math.sign((q.pos.x - p.pos.x) * R.x + (q.pos.y - p.pos.y) * R.y) / Math.max(1, d); }
      const side = s >= 0 ? 1 : -1;
      return { dir: { x: R.x * side, y: R.y * side } };
    },
  },
  'air.freeze': {
    cat: 'block', risk: 0.3,
    why: 'off the ball: only right after an enemy shot he can reach; never a shot already falling or out of his leap',
    want(v) { const f = freezePlan(v); return f ? f.w : 0; },
    reason(v) { const f = freezePlan(v); return f ? f.why : ''; },
    intent: () => ({}),
  },
  'air.flyingDunk': {
    cat: 'score', risk: 0.2,
    why: 'awakened: from the free-throw region with the ball, or flying in on a teammate\'s miss in the air (3 points)',
    want(v) {
      const p = v.p, E = v.engine;
      if (p.ball) { const s = spot(p, E); return s && s.front && s.D >= FLYING.minD && s.D <= FLYING.maxD ? 0.85 : 0; }
      const b = putbackBall(p, E);
      return b && putbackPlan(p, b) ? 0.9 : 0;
    },
    intent: () => ({}),
  },
  'air.trophy': {
    cat: 'steal', risk: 0.15,
    why: 'awakened: an enemy handler on his side of the court within reach - the trophy takes the ball',
    want(v) { const T = trophyTarget(v.p, v.engine); return T.q && D2(T.q.pos, v.p.pos) <= TROPHY.range ? 0.8 : 0; },
    intent: () => ({}),
  },
  $wantsBall: {
    why: 'the shot maker: wants it on the attacking half, anywhere out to half court',
    want(v) {
      const p = v.p, E = v.engine, H = v.holder;
      if (p.ball || !H || !E.sameTeam(H, p) || v.me?.half === 'defend') return 0;
      const s = spot(p, E);
      if (s?.front && s.D <= FADE.maxD && s.D >= 15) return 0.6;
      return v.me ? genericWantsBall(v) : 0;
    },
    intent: () => ({}),
  },
  awaken: {
    why: 'THE CHAMPION needs the ball: awaken with it on the attacking half (then Flying Dunk, Trophy on defence)',
    want(v) { const p = v.p, s = spot(p, v.engine); if (!live(v) || !p.ball || p.down) return 0; return s?.front ? 0.7 : 0.3; },
    intent: () => ({}),
  },
  zone: {
    why: 'FLIGHT: a stretch of fadeaways (ordinary blocks can\'t reach them), no ankle breaks, longer dunks',
    want(v) { const p = v.p; return live(v) && !p.down && (p.ball || v.holder && v.engine.sameTeam(v.holder, p)) ? 0.6 : 0.2; },
    intent: () => ({}),
  },
};
for (const id of PLAY_ONLY) if (AI[id]) AI[id] = gatePlay(AI[id]);
export const ZONES = { 'air.flight': AI.zone };

// what the driver should fear from an AIR it has seen: with the ball, a fade from anywhere out to half court (stay off
// his chest: the turn stuns the man in front) and an ankle-breaking plant up close; off the ball, a shot near him
// frozen and blocked (shoot further from him, or pump fake first)
export const COUNTER = {
  threats(q, seen = {}) {
    const ready = (id) => (seen.cdGuess ? (seen.cdGuess[id] ?? 0) <= 0 : true);
    const out = [];
    if (q.ball) {
      out.push({ kind: 'shot', range: FADE.maxD, ready: ready('air.fadeaway'), counter: 'distance', stunR: FADE.stunR });
      out.push({ kind: 'drive', ankleR: DRIBBLE.stunR, ready: ready('air.dribble') });
    } else {
      out.push({ kind: 'block', r: FREEZE.range, reach: FREEZE.handReach + FREEZE.maxLeap, ready: ready('air.freeze'), counter: 'distance' });
    }
    return out;
  },
};
// AIR's temperament (adaptation): calm, precise, a shot maker who takes the big shot
export const PERSONALITY = { risk: 0.55, tilt: 0.2, patience: 0.6, aggression: 0.6, teamwork: 0.5, hold: 0.55 };
