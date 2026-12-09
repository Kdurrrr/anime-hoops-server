// JOHNNY AI hints (request 12 §19 "AI"). The driver adds reaction time, difficulty and personality and calls
// layer.activate. Pure: no randomness, no side effects.
//   view = { p, layer, engine, game, state, opps, mates, holder, ball, hoop, dist, t, canSee, difficulty }
// Johnny uses Wormhole Dribble with a defender ahead on the way to the rim, then Wormhole Pass to a teammate who is
// closer to the rim than he is (a protected opportunity); Wormhole Shot only on the three-point band with room; Horse
// Launch to get up the floor off the ball; Underground Wormhole at an enemy holder within reach of a short route, and
// Emerge only when the holder is NOT in a protected dribble (no predictable emergence into an ankle break).
// Awakened: Tusk Dribble from deep, CHIMIMIN! when an opponent near him has the ball, Golden Rotation on the band.
import { IDS, WORM, UNDER, HORSE, TUSK, CHIM, SHOT, GOLD } from './config.js';
import { genericWantsBall } from '../../ai/generic.js';
import { PROT } from '../../play/contracts.js';
import { unit, D2 } from './court.js';
import { wormMate, emergeTarget, lineWhy, nearOpp, underground } from './index.js';

const hoopOf = (v) => v.hoop || v.engine?.attackHoop(v.p);
const toHoop = (v) => { const h = hoopOf(v); return h ? unit(h.x - v.p.pos.x, h.y - v.p.pos.y) : { x: 1, y: 0 }; };
const hoopDist = (v, q = v.p) => { const h = hoopOf(v); return h ? Math.hypot(h.x - q.pos.x, h.y - q.pos.y) : Infinity; };
const enemyBall = (v) => !!v.holder && !v.engine.sameTeam(v.holder, v.p);
const ourBall = (v) => !!v.holder && v.engine.sameTeam(v.holder, v.p);
const near = (v, r) => (v.opps || []).filter((o) => !o.down && D2(o.pos, v.p.pos) < r);
const playOf = (L) => { const pl = L?.play || L?.world?.play || null; return pl && !pl.disposed ? pl : null; };

function wormPlan(v) {
  const p = v.p;
  if (!p.ball) return null;
  const F = toHoop(v);
  const ahead = near(v, WORM.hop * WORM.hops * 0.6).find((o) => { const d = { x: o.pos.x - p.pos.x, y: o.pos.y - p.pos.y }; return d.x * F.x + d.y * F.y > 0; });
  return ahead ? { w: 0.7, why: `${ahead.name} stands ahead: dribble through the wormholes and knock him down` } : null;
}
function passPlan(v) {
  const p = v.p, L = v.layer;
  if (!p.ball || !L) return null;
  const q = wormMate(L, p, { dir: toHoop(v) });
  if (!q) return null;
  const better = hoopDist(v, q) < hoopDist(v) - 4;
  return { w: better ? 0.9 : 0.4, why: better ? `${q.name} is closer to the rim: send the ball through the wormhole (nothing can stop it)` : `a safe outlet to ${q.name}` };
}
function underPlan(v) {
  const p = v.p;
  if (p.ball || !enemyBall(v)) return null;
  const d = D2(p.pos, v.holder.pos);
  return d < 30 && d > UNDER.emergeR * 0.5 ? { w: 0.55, why: `${v.holder.name} has the ball ${d.toFixed(0)} ft away: go under and come up beside him` } : null;
}
function emergePlan(v) {
  const p = v.p, L = v.layer, pl = playOf(L);
  if (!L || !underground(p)) return null;
  const t = emergeTarget(L, p);
  if (!t) return null;
  // never into a protected dribble (an ankle break waits there): wait for the window to close
  const prot = pl?.protect?.has?.(t.q, PROT.STEAL_ABILITY);
  return prot ? null : { w: 0.85, why: `${t.q.name} is in reach and unprotected: emerge and steal` };
}
function shotPlan(v) {
  const p = v.p, E = v.engine;
  if (lineWhy(E, p, SHOT.band)) return null;
  const close = near(v, 4).length;
  return close ? null : { w: 0.6, why: 'on the three-point band with room: the quick wormhole shot' };
}
function horsePlan(v) {
  const p = v.p;
  if (p.ball || !ourBall(v)) return null;
  return hoopDist(v) > HORSE.dist + 10 ? { w: 0.5, why: 'his team has the ball and he is far back: launch up the floor' } : null;
}
function tuskPlan(v) {
  const p = v.p;
  if (!p.ball) return null;
  return hoopDist(v) > TUSK.dist * 0.8 ? { w: 0.65, why: 'deep with the ball: nearly half the court in one dribble' } : null;
}
function chimPlan(v) {
  const p = v.p, L = v.layer;
  if (p.ball || !L || !enemyBall(v) || !nearOpp(L, p)) return null;
  return D2(p.pos, v.holder.pos) < CHIM.near ? { w: 0.75, why: `${v.holder.name} has the ball near him: the presence knocks away his shot or pass` } : null;
}
function goldPlan(v) {
  return lineWhy(v.engine, v.p, GOLD.band) ? null : { w: 0.85, why: 'on the band with the ball: the golden rotation goes in' };
}

export const PLAY_ONLY = [IDS.wormholePass, IDS.undergroundWormhole, IDS.emerge, IDS.chimimin, IDS.goldenRotation];

export const AI = {
  [IDS.wormholeDribble]: { cat: 'move', risk: 0.2, why: 'with the ball and a defender ahead: the wormhole dribble knocks him down and opens Wormhole Pass', want: (v) => wormPlan(v)?.w || 0, reason: (v) => wormPlan(v)?.why || '', intent: (v) => ({ dir: toHoop(v) }) },
  [IDS.wormholePass]: { cat: 'pass', risk: 0.05, why: 'after the dribble: the protected teleport pass to a teammate closer to the rim', want: (v) => passPlan(v)?.w || 0, reason: (v) => passPlan(v)?.why || '', intent: (v) => ({ dir: toHoop(v) }) },
  [IDS.undergroundWormhole]: { cat: 'steal', risk: 0.25, why: 'off the ball: a hidden route to an enemy holder', want: (v) => underPlan(v)?.w || 0, reason: (v) => underPlan(v)?.why || '', intent: (v) => (v.holder ? { dir: unit(v.holder.pos.x - v.p.pos.x, v.holder.pos.y - v.p.pos.y) } : {}) },
  [IDS.emerge]: { cat: 'steal', risk: 0.3, why: 'underground beside an unprotected holder: rise and steal', want: (v) => emergePlan(v)?.w || 0, reason: (v) => emergePlan(v)?.why || '', intent: () => ({}) },
  [IDS.wormholeShot]: { cat: 'shot', risk: 0.2, why: 'on the three-point band with room: the quick spiralling shot', want: (v) => shotPlan(v)?.w || 0, reason: (v) => shotPlan(v)?.why || '', intent: () => ({}) },
  [IDS.horseLaunch]: { cat: 'move', risk: 0.1, why: 'off the ball and far behind the play: get up the floor', want: (v) => horsePlan(v)?.w || 0, reason: (v) => horsePlan(v)?.why || '', intent: (v) => ({ dir: toHoop(v) }) },
  [IDS.tuskDribble]: { cat: 'move', risk: 0.1, why: 'awakened, once: deep with the ball', want: (v) => tuskPlan(v)?.w || 0, reason: (v) => tuskPlan(v)?.why || '', intent: (v) => ({ dir: toHoop(v) }) },
  [IDS.chimimin]: { cat: 'block', risk: 0.1, why: 'awakened, once: an enemy holder near him', want: (v) => chimPlan(v)?.w || 0, reason: (v) => chimPlan(v)?.why || '', intent: () => ({}) },
  [IDS.goldenRotation]: { cat: 'shot', risk: 0.05, why: 'awakened, once: on the three-point band with the ball', want: (v) => goldPlan(v)?.w || 0, reason: (v) => goldPlan(v)?.why || '', intent: () => ({}) },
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
    why: 'THE GOLDEN RATIO needs the ball: awaken with it (on the three-point band Golden Rotation is ready at once)',
    want(v) {
      const E = v.engine, p = v.p;
      if (!E.isLive?.() || p.down || !p.ball) return 0;
      return lineWhy(E, p, GOLD.band) ? 0.5 : 0.8;
    },
    intent: () => ({}),
  },
  zone: {
    why: 'GOLDENSPIN pays when he keeps shooting and passing: with the ball',
    want(v) { return v.p.ball ? 0.6 : 0.25; },
    intent: () => ({}),
  },
};
export const ZONES = { [IDS.zone]: AI.zone };

// what the driver should fear from a Johnny it has SEEN
export const COUNTER = {
  threats(q, seen = {}) {
    const out = [];
    const ready = (id) => (seen.cdGuess ? (seen.cdGuess[id] ?? 0) <= 0 : true);
    const running = (id) => (seen.running || []).some((r) => r.id === id);
    if (q.ball) {
      out.push({ kind: 'knockdown', r: WORM.hop * WORM.hops, live: running(IDS.wormholeDribble), ready: ready(IDS.wormholeDribble), src: IDS.wormholeDribble, counter: 'do not stand in his lane: the wormhole dribble knocks you down' });
      out.push({ kind: 'pass', r: Infinity, live: running(IDS.wormholePass), ready: true, src: IDS.wormholePass, counter: 'the teleport pass cannot be intercepted: guard the receiver instead' });
      out.push({ kind: 'shot', r: 6, live: running(IDS.wormholeShot), ready: ready(IDS.wormholeShot), src: IDS.wormholeShot, counter: 'contest him on the arc: the quick shot is still blockable' });
    } else {
      out.push({ kind: 'steal', r: UNDER.emergeR, live: running(IDS.undergroundWormhole), ready: ready(IDS.undergroundWormhole), src: IDS.undergroundWormhole, counter: 'keep dribbling when he goes under: a protected dribble breaks his ankles' });
      out.push({ kind: 'block', r: CHIM.r, live: running(IDS.chimimin), ready: ready(IDS.chimimin), src: IDS.chimimin, counter: 'pass or shoot away from the presence round him' });
    }
    return out;
  },
};
// JOHNNY's temperament (adaptation): focused, stubborn, a playmaker
export const PERSONALITY = { risk: 0.5, tilt: 0.3, patience: 0.55, aggression: 0.55, teamwork: 0.7, hold: 0.45 };
