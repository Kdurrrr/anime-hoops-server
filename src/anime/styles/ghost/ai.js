// GHOST AI hints (request 12 §9 "AI"). The driver adds reaction time, difficulty and personality and calls
// layer.activate. Pure: no randomness, no side effects.
//   view = { p, layer, engine, game, state, opps, mates, holder, ball, hoop, dist, t, canSee }
// Ghost is a disruptor: on the ball he dashes past the man in front (or into open floor toward the rim); off it he
// calls the dead up under a holder who is standing still in reach (not one who is dribbling: the dribble keeps the
// ball); his spirit goes and scores when the lane is open and the body can stay home.
import { DASH, DEAD, TWIN, IDS } from './config.js';
import { genericWantsBall } from '../../ai/generic.js';
import { unit, D2, rot, frontOpp } from './court.js';

const oppsOf = (v) => (v.opps || v.engine?.opponentsOf(v.p) || []).filter((q) => v.engine?.inPlay?.(q) ?? true);
const hoopOf = (v) => v.hoop || v.engine?.attackHoop(v.p);
const toRim = (v) => { const h = hoopOf(v), p = v.p; return h ? unit(h.x - p.pos.x, h.y - p.pos.y) : null; };
const rimD = (v) => { const h = hoopOf(v); return h ? D2(v.p.pos, h) : 99; };

// the dash line: at the rim, around the man in front (to the side away from him)
function dashPlan(v) {
  const p = v.p, F = toRim(v);
  if (!p.ball || !F) return null;
  const d = rimD(v);
  if (d < 9) return null;                                          // (at the rim: finish, don't dash)
  const f = frontOpp(v.layer, p, F, 12, 0.8);
  if (f) {
    const side = (f.q.pos.x - p.pos.x) * -F.y + (f.q.pos.y - p.pos.y) * F.x >= 0 ? -1 : 1;
    return { dir: rot(F, side * 0.45), w: 0.62, why: `${f.q.name} in front at ${f.d.toFixed(0)} ft: dash past him as a ghost` };
  }
  if (d > DASH.dist * 0.8 && d < DASH.dist * 2.2) return { dir: F, w: 0.4, why: 'open floor to the rim: cover it in one dash' };
  return null;
}
// the holder worth calling the dead on: in range, seen, not dribbling (a protected dribble keeps the ball), not fast
function deadPlan(v) {
  const p = v.p, E = v.engine, H = v.holder;
  if (p.ball || !H || E.sameTeam(H, p) || (v.canSee && !v.canSee(H))) return null;
  const d = D2(p.pos, H.pos);
  if (d > DEAD.range) return null;
  if (H.move?.dribble) return null;
  const sp = Math.hypot(H.vel?.x || 0, H.vel?.y || 0);
  if (sp > 9) return null;                                         // (running: he'd be out of the circle)
  const nearOurRim = v.engine.defendHoop ? D2(H.pos, v.engine.defendHoop(p)) < 26 : false;
  return { w: nearOurRim ? 0.75 : 0.55, why: `${H.name} stands with the ball ${d.toFixed(0)} ft away: the dead rise under him` };
}

export const PLAY_ONLY = [IDS.phantomTwin];

export const AI = {
  [IDS.ghostDash]: {
    cat: 'move', risk: 0.15,
    why: 'with the ball: dash past the defender in front, or over open floor toward the rim',
    want(v) { return dashPlan(v)?.w || 0; },
    reason(v) { return dashPlan(v)?.why || ''; },
    intent(v) { const r = dashPlan(v); return r ? { dir: r.dir } : {}; },
  },
  [IDS.fromTheDead]: {
    cat: 'steal', risk: 0.25,
    why: 'off the ball: a holder standing still in reach - the dead knock it loose (never into a dribble)',
    want(v) { return deadPlan(v)?.w || 0; },
    reason(v) { return deadPlan(v)?.why || ''; },
    intent() { return {}; },
  },
  [IDS.outOfBody]: {
    cat: 'move', risk: 0.2,
    why: 'with the ball and a lane: the spirit drives and scores, and the body is already home',
    want(v) {
      const p = v.p, E = v.engine, F = toRim(v);
      if (!p.ball || !F || E.half?.(p) !== 'attack') return 0;
      const d = rimD(v);
      if (d > 30) return 0;
      return frontOpp(v.layer, p, F, 8, 0.6) ? 0.15 : 0.45;
    },
    intent(v) { const F = toRim(v); return F ? { dir: F } : {}; },
  },
  [IDS.phantomTwin]: {
    cat: 'shot', risk: 0.05,
    why: 'awakened, on the attacking half: the twin takes a sure, unblockable shot (best from three)',
    want(v) {
      const p = v.p, E = v.engine;
      if (!p.ball || E.half?.(p) !== 'attack') return 0;
      const d = rimD(v);
      return d >= 22 ? 0.9 : d >= 12 ? 0.7 : 0.35;
    },
    intent() { return {}; },
  },
  [IDS.incomingCall]: {
    cat: 'finish', risk: 0.05,
    why: 'awakened, no ball: the enemy holder is set (not passing, not shooting) - his phone rings and the ball is yours',
    want(v) {
      const p = v.p, E = v.engine, H = v.holder;
      if (p.ball || !H || E.sameTeam(H, p) || H.move?.shot || (v.canSee && !v.canSee(H))) return 0;
      return 0.8;
    },
    intent() { return {}; },
  },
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
    why: 'WAZZUP needs empty hands: awaken off the ball while play is live',
    want(v) { const E = v.engine; if (!E.isLive?.() || v.p.down || v.p.ball) return 0; return 0.6; },
    intent() { return {}; },
  },
  zone: {
    why: 'SPOOKY pays on the drive (unblockable dunks) and against ankle breakers; faster passes help any time',
    want(v) { return v.p.ball ? (rimD(v) < 24 ? 0.7 : 0.45) : 0.35; },
    intent() { return {}; },
  },
};
export const ZONES = { [IDS.spooky]: AI.zone };

// what the driver should fear from a Ghost it has SEEN: off the ball, the circle under a standing holder (counter:
// keep dribbling, or run out of the circle); on it, a long dash nobody can grab (keep the lane, take him at the end)
export const COUNTER = {
  threats(q, seen = {}) {
    const out = [];
    const ready = (id) => (seen.cdGuess ? (seen.cdGuess[id] ?? 0) <= 0 : true);
    const running = (id) => (seen.running || []).some((r) => r.id === id);
    if (!q.ball) out.push({ kind: 'steal', r: DEAD.range, live: running(IDS.fromTheDead), ready: ready(IDS.fromTheDead), src: IDS.fromTheDead, counter: 'dribble or leave the circle' });
    if (q.ball) out.push({ kind: 'drive', ready: ready(IDS.ghostDash), src: IDS.ghostDash, spacing: DASH.dist * 0.5 });
    return out;
  },
};
void TWIN;
// GHOST's temperament (adaptation): a sneak - patient, opportunistic, happy to pass
export const PERSONALITY = { risk: 0.5, tilt: 0.3, patience: 0.65, aggression: 0.5, teamwork: 0.6, hold: 0.4 };
