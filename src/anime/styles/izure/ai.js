// IZURE AI hints (request 11 §15). The driver adds reaction time, difficulty and personality and calls
// layer.activate. Pure: no randomness, no side effects. Izure works the chain when a defender is close enough to beat
// (the Instincts are dribbles: they build the meter AND get him past someone), saves Instinct III for when it blinds
// somebody, uses Last Push when a defender is pressing for a steal, Fast Step to chase a handler or get open, and
// Try Harder from a spot he can't otherwise score from.
//   view = { p, layer, engine, game, state, opps, mates, holder, ball, hoop, dist, t }
import { I3, FAST, LAST, FAKE, TRY, TOMOWARE } from './config.js';
import { genericWantsBall } from '../../ai/generic.js';
import { D2, rimDist } from './court.js';
import { stageOf } from './chain.js';

const oppsOf = (v) => (v.opps || v.engine?.opponentsOf(v.p) || []).filter((q) => (v.engine?.inPlay?.(q) ?? true) && !q.down);
const nearOpp = (v, at = v.p.pos) => { let d = Infinity; for (const q of oppsOf(v)) d = Math.min(d, D2(q.pos, at)); return d; };
const countNear = (v, r) => oppsOf(v).filter((q) => D2(q.pos, v.p.pos) <= r).length;
const live = (v) => (v.engine?.isLive ? v.engine.isLive() : true) && !v.p.down;
const playOf = (v) => { const pl = v.layer?.play; return pl && !pl.disposed ? pl : null; };

export const PLAY_ONLY = ['izure.instinct1', 'izure.instinct2', 'izure.instinct3', 'izure.fastStep', 'izure.lastPush', 'izure.fakeout', 'izure.tryHarder'];

const instinct = (k, why) => ({
  cat: 'dribble', risk: 0.1, why,
  want(v) {
    const p = v.p;
    if (!p.ball || !live(v) || !playOf(v) || stageOf(p, v.layer) !== k) return 0;
    const near = nearOpp(v);
    if (k === 2) return countNear(v, I3.blindR) ? (near < 6 ? 0.75 : 0.55) : 0.1;   // III pays when it blinds someone
    return near < 7 ? 0.6 : near < 14 ? 0.35 : 0.15;                                  // I / II: beat the man (and build)
  },
  intent() { return {}; },
});

export const AI = {
  'izure.instinct1': instinct(0, 'with the ball and a defender near: the protected burst beats him and starts the chain'),
  'izure.instinct2': instinct(1, 'the chain\'s second step: the erratic blur through a close defender (and the meter)'),
  'izure.instinct3': instinct(2, 'the chain\'s last step: only when it blinds an opponent near him; it fills the Awakening'),
  'izure.fastStep': {
    cat: 'move', risk: 0.2,
    why: 'without the ball: a dash at an enemy handler within the dash (it stuns, never steals) or into open space',
    want(v) {
      const p = v.p, E = v.engine, H = v.holder;
      if (p.ball || !live(v) || !playOf(v)) return 0;
      if (H && !E.sameTeam(H, p)) { const d = D2(H.pos, p.pos); return d < FAST.dist && d > 4 ? 0.45 : 0; }
      return 0.05;
    },
    intent() { return {}; },
  },
  'izure.lastPush': {
    cat: 'dribble', risk: 0.1,
    why: 'with the ball and a defender pressing within steal reach: three seconds where his steals break his own ankles',
    want(v) {
      const p = v.p;
      if (!p.ball || !live(v) || !playOf(v)) return 0;
      const near = nearOpp(v);
      return near < LAST.reach ? 0.55 : near < LAST.near ? 0.2 : 0;
    },
    intent() { return {}; },
  },
  'izure.fakeout': {
    cat: 'shot', risk: 0.2,
    why: 'awakened, with the ball in range and a defender close: the route shakes him and the shot is open',
    want(v) {
      const p = v.p, E = v.engine;
      if (!p.ball || !live(v) || !playOf(v)) return 0;
      const d = rimDist(p, E);
      if (d > FAKE.range - 2 || d < 8) return 0;
      return nearOpp(v) < FAKE.stunR ? 0.6 : 0.3;
    },
    intent() { return {}; },
  },
  'izure.tryHarder': {
    cat: 'finish', risk: 0.05,
    why: 'awakened, with the ball in range: the cutscene three - spend it when a three is worth most (tied or behind)',
    want(v) {
      const p = v.p, E = v.engine;
      if (!p.ball || !live(v) || !playOf(v)) return 0;
      if (rimDist(p, E) > TRY.range - 1) return 0;
      return v.me?.behind || v.me?.close ? 0.9 : 0.6;
    },
    intent() { return {}; },
  },
  $wantsBall: {
    why: 'the dribbler: he wants it in his hands to work the chain',
    want(v) {
      const p = v.p, E = v.engine, H = v.holder;
      if (p.ball || !H || !E.sameTeam(H, p) || v.me?.half === 'defend') return 0;
      return v.me ? Math.min(1, genericWantsBall(v) + 0.1) : 0;
    },
    intent: () => ({}),
  },
  awaken: {
    why: 'SPEED DEMON is ready only after Instinct III: take it at once, with the ball or about to get it',
    want(v) { const p = v.p, E = v.engine, H = v.holder; if (!live(v)) return 0; return p.ball || (H && E.sameTeam(H, p)) ? 0.85 : 0.4; },
    intent() { return {}; },
  },
  zone: {
    why: 'TOMOWARE is for the ball handler: wear it with the ball in the front court',
    want(v) { const p = v.p, E = v.engine; return p.ball && rimDist(p, E) < 34 ? 0.75 : 0.05; },
    intent() { return {}; },
  },
};
export const ZONES = { 'izure.tomoware': AI.zone };

// what the driver should fear from an Izure it can see (the counters):
//   Instinct I / II  i-frames on the burst: don't reach for it - wait for the end and take the ordinary steal after
//   Instinct III     keep more than ~14 ft off him when the chain is on III (the blind), or accept a short blind
//   Last Push        never steal into it (three seconds); wait it out and contest the ending (a shot, a finish, a dash)
//   Try Harder       nothing stops it once it starts: foul / pressure him before he is awakened in range
export const COUNTER = {
  threats(q, seen = {}) {
    const out = [];
    const ready = (id) => (seen.cdGuess ? (seen.cdGuess[id] ?? 0) <= 0 : true);
    if (q.ball) {
      out.push({ kind: 'dribble', ready: ready('izure.instinct1'), iframes: true });
      out.push({ kind: 'evade', ready: ready('izure.lastPush'), dur: LAST.dur, noSteal: true });
      if (seen.awaken) out.push({ kind: 'shot', three: true, unstoppable: true, range: TRY.range });
    } else out.push({ kind: 'dash', ready: ready('izure.fastStep'), stun: true });
    return out;
  },
  avoidSteal(q, seen = {}) { return !!seen.lastPush; },
  blindR: I3.blindR,
  zoneWindow: TOMOWARE.window,
};
// IZURE's temperament (adaptation): restless and showy
export const PERSONALITY = { risk: 0.65, tilt: 0.25, patience: 0.35, aggression: 0.7, teamwork: 0.35, hold: 0.65 };
