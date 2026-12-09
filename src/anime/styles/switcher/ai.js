// SWITCHER AI hints (request 11 §25, §30: "an unusually intelligent team-oriented Style"). The driver adds reaction
// time, difficulty and personality and calls layer.activate. Pure: no randomness, no side effects.
// Cursed Dash toward the rim with the ball and a lane (or to get back on defense); Switch with the open teammate under
// the rim when he holds it far out, or onto a teammate guarding nobody when their carrier is loose; awakened: Brothers
// close in, Imagination from the arc.
//   view = { p, layer, engine, game, state, opps, mates, holder, ball, hoop, dist, t }
import { CDASH, SWITCH, BROTHERS, IMAGINE } from './config.js';
import { genericWantsBall } from '../../ai/generic.js';
import { D2, rimDist, toRim, fwdOf, angleBetween } from './court.js';

const oppsOf = (v) => (v.opps || v.engine?.opponentsOf(v.p) || []).filter((q) => (v.engine?.inPlay?.(q) ?? true) && !q.down);
const live = (v) => (v.engine?.isLive ? v.engine.isLive() : true) && !v.p.down;
const playOf = (v) => { const pl = v.layer?.play; return pl && !pl.disposed ? pl : null; };
const cleared = (v) => playOf(v)?.match?.canFinish?.(v.p)?.ok !== false;
const look = (p) => fwdOf(p.bodyFacing ?? p.facing ?? 0);
const nearest = (v, pt) => oppsOf(v).reduce((m, q) => Math.min(m, D2(q.pos, pt)), Infinity);
// a teammate he looks at, in range, open (nobody within 6 ft) and closer to the rim than he is
function openMate(v) {
  const p = v.p, mates = (v.mates || v.engine?.teammatesOf(p) || []).filter((q) => q !== p && !q.down);
  const f = look(p), d0 = rimDist(p, v.engine);
  return mates.find((q) => { const d = D2(q.pos, p.pos); return d <= SWITCH.r && angleBetween(f, { x: q.pos.x - p.pos.x, y: q.pos.y - p.pos.y }) <= SWITCH.cone && rimDist(q, v.engine) < d0 - 10 && nearest(v, q.pos) > 6 && !q.ball; }) || null;
}

export const PLAY_ONLY = ['switcher.cursedDash', 'switcher.switch', 'switcher.brothers', 'switcher.imagination'];

export const AI = {
  'switcher.cursedDash': {
    cat: 'move', risk: 0.1,
    why: 'a lane to the rim with the ball (or far behind the play without it): half the court in one dash, a trip for whoever is in the way',
    want(v) {
      const p = v.p; if (!live(v) || !playOf(v)) return 0;
      const F = toRim(p, v.engine), d = rimDist(p, v.engine);
      if (angleBetween(look(p), F) > 0.6) return 0;
      if (p.ball) return d > 30 && d < 30 + CDASH.dist ? 0.5 : 0;
      return d > CDASH.dist + 10 ? 0.35 : 0;
    },
    intent(v) { const F = toRim(v.p, v.engine); return { aim: Math.atan2(F.y, F.x) }; },
  },
  'switcher.switch': {
    cat: 'team', risk: 0.05,
    why: 'a teammate open under the rim while he holds it far out: clap - now he is the one under the rim',
    want(v) { const p = v.p; if (!live(v) || !playOf(v) || !p.ball) return 0; return openMate(v) ? 0.6 : 0; },
    intent() { return {}; },
  },
  'switcher.brothers': {
    cat: 'finish', risk: 0.05,
    why: 'awakened inside the half court: run in with the friend and dunk',
    want(v) { const p = v.p; if (!p.ball || !live(v) || !playOf(v) || !cleared(v)) return 0; const d = rimDist(p, v.engine); return d <= BROTHERS.half && d < 24 ? 0.75 : 0; },
    intent() { return {}; },
  },
  'switcher.imagination': {
    cat: 'shot', risk: 0.05,
    why: 'awakened on the half court and outside: clap after clap to the arc - three',
    want(v) { const p = v.p; if (!p.ball || !live(v) || !playOf(v) || !cleared(v)) return 0; const d = rimDist(p, v.engine); return d <= IMAGINE.half && d >= 24 ? 0.75 : 0; },
    intent() { return {}; },
  },
  $wantsBall: {
    why: 'a teammate first: he wants it when someone is open to switch with',
    want(v) { const p = v.p, H = v.holder; if (p.ball || !H || !v.engine.sameTeam(H, p) || v.me?.half === 'defend') return 0; return v.me ? genericWantsBall(v) : 0; },
    intent: () => ({}),
  },
  awaken: {
    why: 'MY POOKIE needs empty hands: call the friend while a mate brings it up or on defense',
    want(v) { const p = v.p; if (!live(v) || p.ball) return 0; return nearest(v, p.pos) > 6 ? 0.6 : 0.3; },
    intent() { return {}; },
  },
};
export const ZONES = {};

// how to play against him: stay off the dash line (a coin flip trips you); watch the open man - the clap moves the
// ball handler there
export const COUNTER = {
  threats(q, seen = {}) {
    const ready = (id) => (seen.cdGuess ? (seen.cdGuess[id] ?? 0) <= 0 : true);
    return [{ kind: 'move', ready: ready('switcher.cursedDash'), range: CDASH.dist }, { kind: 'team', ready: ready('switcher.switch'), range: SWITCH.r }];
  },
  watchOpenMan: true,
};
// SWITCHER's temperament (adaptation): loud, loyal, a team player first
export const PERSONALITY = { risk: 0.5, tilt: 0.1, patience: 0.6, aggression: 0.6, teamwork: 0.9, hold: 0.3 };
