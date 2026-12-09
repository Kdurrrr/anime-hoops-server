// PERFECTION AI hints (request 11 §18). The driver adds reaction time, difficulty and personality and calls
// layer.activate. Pure: no randomness, no side effects. With the ball it dashes past a defender who crowds it and then
// slams near the paint or takes the shot further out; the Perfect Shot from range when open enough; off the ball it
// grabs a loose ball it can't reach first, stands Perfect Defense when an enemy is set to shoot close by, and awakened
// it takes the carrier over and asks for the pass, the Self Alley when behind or late.
//   view = { p, layer, engine, game, state, opps, mates, holder, ball, hoop, dist, t }
import { SLAM, SHOT, GRAB, DEF, UNW, ALLEY } from './config.js';
import { genericWantsBall } from '../../ai/generic.js';
import { D2, rimDist, toRim, opponentInFront, fwdOf } from './court.js';
import { ACT } from '../../play/contracts.js';

const oppsOf = (v) => (v.opps || v.engine?.opponentsOf(v.p) || []).filter((q) => (v.engine?.inPlay?.(q) ?? true) && !q.down);
const nearOpp = (v, at = v.p.pos) => { let d = Infinity; for (const q of oppsOf(v)) d = Math.min(d, D2(q.pos, at)); return d; };
const live = (v) => (v.engine?.isLive ? v.engine.isLive() : true) && !v.p.down;
const playOf = (v) => { const pl = v.layer?.play; return pl && !pl.disposed ? pl : null; };
const cleared = (v) => playOf(v)?.match?.canFinish?.(v.p)?.ok !== false;
const crowd = (v, r) => opponentInFront(v.p, v.engine, fwdOf(v.p.bodyFacing ?? v.p.facing ?? 0), { range: r, cone: 1.1 }) || opponentInFront(v.p, v.engine, toRim(v.p, v.engine), { range: r, cone: 1.1 });
// a loose ball / rebound he could pull (the same test as the move, read only)
function looseNear(v, r) {
  const pl = playOf(v); if (!pl) return null;
  const st = pl.ball.state(), b = st.ball;
  if (!b || st.holder || b.heldBy || (b.shot && !b.shot.judged) || pl.ball.flight()) return null;
  return D2(b, v.p.pos) <= r ? b : null;
}
// an enemy carrier set to shoot near him (in the scoring area, or already in a shot / fake)
function shooterNear(v, r) {
  const pl = playOf(v), H = v.holder, E = v.engine;
  if (!pl || !H || E.sameTeam(H, v.p) || D2(H.pos, v.p.pos) > r) return false;
  if (pl.actions.is(H, ACT.SHOOT) || pl.actions.is(H, ACT.PUMP_FAKE)) return true;
  return rimDist(H, E) < 24;
}

export const PLAY_ONLY = ['perfection.perfectDribble', 'perfection.perfectMove', 'perfection.perfectSlam', 'perfection.perfectShot', 'perfection.instantGrab', 'perfection.perfectDefense', 'perfection.unwillingRun', 'perfection.unwillingAssist', 'perfection.selfAlley'];

export const AI = {
  'perfection.perfectDribble': {
    cat: 'move', risk: 0.15,
    why: 'with the ball and a defender in front: the quick dash past him opens Move and Slam',
    want(v) { const p = v.p; if (!p.ball || !live(v) || !playOf(v)) return 0; return crowd(v, 9) ? 0.55 : 0.1; },
    intent() { return {}; },
  },
  'perfection.perfectMove': {
    cat: 'move', risk: 0.1,
    why: 'still crowded after the dribble and too far to slam: the second dash makes the space',
    want(v) { const p = v.p; if (!p.ball) return 0; return rimDist(p, v.engine) > SLAM.dunkD && nearOpp(v) < 7 ? 0.6 : 0.15; },
    intent() { return {}; },
  },
  'perfection.perfectSlam': {
    cat: 'finish', risk: 0.15,
    why: 'past the defender: dunk near the paint, the shot further out',
    want(v) { const p = v.p; if (!p.ball || !live(v)) return 0; const d = rimDist(p, v.engine); if (d > SLAM.maxD) return 0; return d <= SLAM.dunkD ? (cleared(v) ? 0.8 : 0) : nearOpp(v) > 5 ? 0.5 : 0.2; },
    intent() { return {}; },
  },
  'perfection.perfectShot': {
    cat: 'shot', risk: 0.1,
    why: 'the main scoring tool: in range with a step of room, the fast shot the ordinary block cannot reach',
    want(v) {
      const p = v.p; if (!p.ball || !live(v) || !playOf(v)) return 0;
      const d = rimDist(p, v.engine); if (d > SHOT.maxD || d < 9) return 0;
      return nearOpp(v) > 4 ? 0.7 : 0.35;
    },
    intent() { return {}; },
  },
  'perfection.instantGrab': {
    cat: 'recover', risk: 0.05,
    why: 'a loose ball or rebound in range that an enemy is closer to: pull it in',
    want(v) {
      const p = v.p; if (p.ball || !live(v)) return 0;
      const b = looseNear(v, GRAB.r); if (!b) return 0;
      const mine = D2(b, p.pos), theirs = Math.min(...oppsOf(v).map((q) => D2(b, q.pos)), Infinity);
      return theirs < mine || mine > 8 ? 0.85 : 0.3;
    },
    intent() { return {}; },
  },
  'perfection.perfectDefense': {
    cat: 'block', risk: 0.3,
    why: 'an enemy carrier set to shoot close by (or already faking): the stance answers the shot or steals the fake',
    want(v) { const p = v.p; if (p.ball || !live(v) || !playOf(v)) return 0; return shooterNear(v, DEF.r * 0.6) ? 0.6 : 0; },
    intent() { return {}; },
  },
  'perfection.unwillingRun': {
    cat: 'steal', risk: 0.1,
    why: 'awakened, empty hands and the enemy carrier near: make him run with you and hand it over',
    want(v) { const p = v.p, H = v.holder; if (p.ball || !live(v) || !H || v.engine.sameTeam(H, p)) return 0; return D2(H.pos, p.pos) <= UNW.r - 2 ? 0.8 : 0; },
    intent() { return {}; },
  },
  'perfection.unwillingAssist': {
    cat: 'pass', risk: 0.05,
    why: 'the carrier is running beside him: take the pass now',
    want(v) { const S = v.p.anime?.perfectionUnw; return S && !S.thrown ? 0.9 : 0; },
    intent() { return {}; },
  },
  'perfection.selfAlley': {
    cat: 'finish', risk: 0.05,
    why: 'awakened with the ball in range: the self alley counts three - spend it when behind or the clock is short',
    want(v) {
      const p = v.p; if (!p.ball || !live(v) || !playOf(v) || !cleared(v)) return 0;
      if (rimDist(p, v.engine) > ALLEY.maxD) return 0;
      return v.me?.behind || v.me?.close || (v.me?.shotClock ?? 24) < 6 ? 0.85 : 0.4;
    },
    intent() { return {}; },
  },
  $wantsBall: {
    why: 'the scorer: he wants it in range for the Perfect Shot',
    want(v) { const p = v.p, H = v.holder; if (p.ball || !H || !v.engine.sameTeam(H, p) || v.me?.half === 'defend') return 0; return v.me ? genericWantsBall(v) : 0; },
    intent: () => ({}),
  },
  awaken: {
    why: "YOU'RE EITHER PERFECT OR YOU'RE NOT needs empty hands: take it on defense, with the carrier near",
    want(v) { const p = v.p; if (!live(v) || p.ball) return 0; const H = v.holder; return H && !v.engine.sameTeam(H, p) && D2(H.pos, p.pos) < UNW.r ? 0.75 : 0.3; },
    intent() { return {}; },
  },
  zone: {
    why: 'EVOLVED: an extra dribble and more speed, a bigger block window',
    want(v) { const p = v.p; return p.ball || nearOpp(v) < 12 ? 0.55 : 0.1; },
    intent() { return {}; },
  },
};
export const ZONES = { 'perfection.evolved': AI.zone };

// what the driver should fear from a Perfection it can see (the counters):
//   Perfect Shot      contest early, or make him put it on the floor: only an ability block touches it
//   Perfect Defense   don't pump-fake near him when V is ready (it is stolen); wait out the stance (it misses)
//   Instant Grab      box out isn't enough: secure loose balls fast or keep them away from him
//   Unwilling Run     pass it before he gets close when he is awakened
export const COUNTER = {
  threats(q, seen = {}) {
    const out = [];
    const ready = (id) => (seen.cdGuess ? (seen.cdGuess[id] ?? 0) <= 0 : true);
    if (q.ball) {
      out.push({ kind: 'shot', ready: ready('perfection.perfectShot'), range: SHOT.maxD, unblockable: 'ordinary' });
      out.push({ kind: 'drive', ready: ready('perfection.perfectDribble'), range: 12 });
    } else {
      out.push({ kind: 'block', ready: ready('perfection.perfectDefense'), range: DEF.r, punishFake: true });
      out.push({ kind: 'recover', ready: ready('perfection.instantGrab'), range: GRAB.r });
      if (seen.awaken) out.push({ kind: 'control', range: UNW.r });
    }
    return out;
  },
  keepAway: UNW.r,
  crowd: 9,
};
// PERFECTION's temperament (adaptation): calm, superior, efficient
export const PERSONALITY = { risk: 0.45, tilt: 0.1, patience: 0.75, aggression: 0.6, teamwork: 0.35, hold: 0.55 };
