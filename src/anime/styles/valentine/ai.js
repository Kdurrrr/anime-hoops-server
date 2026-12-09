// VALENTINE AI hints (request 12 §17 "AI"). The driver adds reaction time, difficulty and personality and calls
// layer.activate. Pure: no randomness, no side effects.
//   view = { p, layer, engine, game, state, opps, mates, holder, ball, hoop, dist, t, canSee, difficulty }
// Valentine uses Flag Breaker for separation (a defender in his face on the way to the rim), Inverted World when
// defenders crowd him with the ball, Flag Slam at an enemy holder close enough for the duplicate to reach, and Sky
// Block only at a real shot near him. Awakened, Duplication when the team is on the attack (the dribble buff is useful
// to more than him) and Dirty Dunks from attack range with the ball.
import { IDS, FLAG, SLAM, INV, SKY, DIRTY } from './config.js';
import { genericWantsBall } from '../../ai/generic.js';
import { unit, D2 } from './court.js';
import { slamTarget, skyTarget, dirtyWhy } from './index.js';

const hoopOf = (v) => v.hoop || v.engine?.attackHoop(v.p);
const toHoop = (v) => { const h = hoopOf(v); return h ? unit(h.x - v.p.pos.x, h.y - v.p.pos.y) : { x: 1, y: 0 }; };
const enemyBall = (v) => !!v.holder && !v.engine.sameTeam(v.holder, v.p);
const near = (v, r) => (v.opps || []).filter((o) => !o.down && D2(o.pos, v.p.pos) < r);

function flagPlan(v) {
  const p = v.p;
  if (!p.ball) return null;
  const F = toHoop(v);
  const face = near(v, FLAG.hitR + 6).find((o) => { const d = { x: o.pos.x - p.pos.x, y: o.pos.y - p.pos.y }; return d.x * F.x + d.y * F.y > 0; });
  return face ? { w: 0.75, why: `${face.name} is in his face on the way to the rim: zigzag him flat and dash past` } : null;
}
function slamPlan(v) {
  const p = v.p, L = v.layer;
  if (p.ball || !L || !enemyBall(v)) return null;
  const t = slamTarget(L, p);
  return t ? { w: t.d < SLAM.range * 0.6 ? 0.8 : 0.55, why: `${t.q.name} holds the ball ${t.d.toFixed(0)} ft away: send the duplicate with the flag` } : null;
}
function invPlan(v) {
  const p = v.p;
  if (!p.ball) return null;
  const n = near(v, INV.r * 0.8).length;
  return n ? { w: n > 1 ? 0.7 : 0.4, why: `${n} defender(s) inside the region's reach: flip their world` } : null;
}
function skyPlan(v) {
  const p = v.p, L = v.layer;
  if (p.ball || !L) return null;
  const t = skyTarget(L, p);
  return t ? { w: 0.9, why: `${t.q.name} is shooting ${t.d.toFixed(0)} ft away: the duplicate meets the ball` } : null;
}
function dupPlan(v) {
  const E = v.engine, p = v.p;
  if (!E.isLive?.()) return null;
  const mates = (v.mates || []).length;
  const ours = !!v.holder && E.sameTeam(v.holder, p);
  return ours ? { w: mates ? 0.7 : 0.45, why: mates ? `on the attack with ${mates} teammate(s): the whole team dribbles faster` : 'on the attack: the dribble buff' } : null;
}
function dirtyPlan(v) {
  const p = v.p, E = v.engine;
  if (!p.ball || dirtyWhy(E, p)) return null;
  return { w: 0.8, why: 'with the ball in attack range: the duplicate relay into an unblockable dunk' };
}

export const PLAY_ONLY = [IDS.flagSlam, IDS.skyBlock, IDS.duplication, IDS.dirtyDeeds];

export const AI = {
  [IDS.flagBreaker]: { cat: 'move', risk: 0.2, why: 'with the ball and a defender in his face: zigzag dribbles and the dash knock him down', want: (v) => flagPlan(v)?.w || 0, reason: (v) => flagPlan(v)?.why || '', intent: (v) => ({ dir: toHoop(v) }) },
  [IDS.flagSlam]: { cat: 'steal', risk: 0.2, why: 'off the ball: the duplicate slams an enemy holder in range', want: (v) => slamPlan(v)?.w || 0, reason: (v) => slamPlan(v)?.why || '', intent: () => ({}) },
  [IDS.invertedWorld]: { cat: 'debuff', risk: 0.1, why: 'with the ball and defenders close: their view flips while he plays on', want: (v) => invPlan(v)?.w || 0, reason: (v) => invPlan(v)?.why || '', intent: () => ({}) },
  [IDS.skyBlock]: { cat: 'block', risk: 0.1, why: 'off the ball and a shooter near him: block it (then his other moves wait 10 s)', want: (v) => skyPlan(v)?.w || 0, reason: (v) => skyPlan(v)?.why || '', intent: () => ({}) },
  [IDS.duplication]: { cat: 'buff', risk: 0.05, why: 'awakened, once: when his team has the ball (the dribble buff helps every teammate)', want: (v) => dupPlan(v)?.w || 0, reason: (v) => dupPlan(v)?.why || '', intent: () => ({}) },
  [IDS.dirtyDeeds]: { cat: 'finish', risk: 0.2, why: 'awakened, with the ball within attack range: the long windup into the unblockable dunk', want: (v) => dirtyPlan(v)?.w || 0, reason: (v) => dirtyPlan(v)?.why || '', intent: () => ({}) },
  $wantsBall: {
    why: 'how much this athlete wants the ball from a teammate (ai/pass.js): the generic rule',
    want(v) {
      const p = v.p, E = v.engine, H = v.holder;
      if (p.ball || !H || !E.sameTeam(H, p) || v.me?.half === 'defend') return 0;
      return v.me ? genericWantsBall(v) : 0;
    },
    intent: () => ({}),
  },
  awaken: {
    why: 'DOJYAAAAN! needs the ball: awaken with it, closer to the rim the better (Dirty Dunks is ready at once)',
    want(v) {
      const E = v.engine, p = v.p;
      if (!E.isLive?.() || p.down || !p.ball) return 0;
      return dirtyWhy(E, p) ? 0.4 : 0.8;
    },
    intent: () => ({}),
  },
  zone: {
    why: 'LOVETRAIN pays with the ball (ankle breaks bounce off him, his dunks and blocked shots are safe)',
    want(v) { return v.p.ball ? 0.6 : 0.3; },
    intent: () => ({}),
  },
};
export const ZONES = { [IDS.zone]: AI.zone };

// what the driver should fear from a Valentine it has SEEN
export const COUNTER = {
  threats(q, seen = {}) {
    const out = [];
    const ready = (id) => (seen.cdGuess ? (seen.cdGuess[id] ?? 0) <= 0 : true);
    const running = (id) => (seen.running || []).some((r) => r.id === id);
    if (q.ball) {
      out.push({ kind: 'knockdown', r: FLAG.dash, live: running(IDS.flagBreaker), ready: ready(IDS.flagBreaker), src: IDS.flagBreaker, counter: 'give him room: the zigzag knocks down the man in his path' });
      out.push({ kind: 'debuff', r: INV.r, live: running(IDS.invertedWorld), ready: ready(IDS.invertedWorld), src: IDS.invertedWorld, counter: 'stay out of the region while it is open' });
      out.push({ kind: 'dunk', r: DIRTY.maxD, live: running(IDS.dirtyDeeds), ready: ready(IDS.dirtyDeeds), src: IDS.dirtyDeeds, counter: 'unblockable: be at the rim early, away from the slam' });
    } else {
      out.push({ kind: 'steal', r: SLAM.range, live: running(IDS.flagSlam), ready: ready(IDS.flagSlam), src: IDS.flagSlam, counter: 'keep dribbling: a protected dribble refuses the flag' });
      out.push({ kind: 'block', r: SKY.reach, live: running(IDS.skyBlock), ready: ready(IDS.skyBlock), src: IDS.skyBlock, counter: 'shoot away from him, or fake first' });
    }
    return out;
  },
};
// VALENTINE's temperament (adaptation): composed, patriotic, team-first
export const PERSONALITY = { risk: 0.45, tilt: 0.2, patience: 0.6, aggression: 0.55, teamwork: 0.75, hold: 0.45 };
