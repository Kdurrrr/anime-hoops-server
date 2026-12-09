// SILVER AI hints (request 11 §17). The driver adds reaction time, difficulty and personality and calls
// layer.activate. Pure: no randomness, no side effects. Silver jumps a shot he can reach (Skyhand / Earthshake) and
// runs after the swat (Juggernaut); shoves a handler who comes close; with the ball, pins a defender who crowds him
// and then fades near the arc or bursts past him; smashes from inside the free-throw line; spends Monster Ascend from
// deep when the clock or score asks and the Posterizer with a man in front.
//   view = { p, layer, engine, game, state, opps, mates, holder, ball, hoop, dist, t }
import { SKY, PUSH, FADE, SHOVE, TITAN, ASCEND, POSTER } from './config.js';
import { genericWantsBall } from '../../ai/generic.js';
import { D2, rimDist, toRim, opponentInFront, fwdOf } from './court.js';
import { PROT } from '../../play/contracts.js';

const oppsOf = (v) => (v.opps || v.engine?.opponentsOf(v.p) || []).filter((q) => (v.engine?.inPlay?.(q) ?? true) && !q.down);
const nearOpp = (v, at = v.p.pos) => { let d = Infinity; for (const q of oppsOf(v)) d = Math.min(d, D2(q.pos, at)); return d; };
const live = (v) => (v.engine?.isLive ? v.engine.isLive() : true) && !v.p.down;
const playOf = (v) => { const pl = v.layer?.play; return pl && !pl.disposed ? pl : null; };
// the match's clear-back rule: no finish before the ball has been past the arc
const cleared = (v) => playOf(v)?.match?.canFinish?.(v.p)?.ok !== false;
// an enemy shot he can get to: a shooter in his motion within reach, or a rising enemy shot ball near him
function shotNear(v, r) {
  const p = v.p, E = v.engine, pl = playOf(v);
  if (!pl) return false;
  for (const q of oppsOf(v)) {
    let info = null;
    try { info = pl.shoot?.blockableNow?.(q) || null; } catch { info = null; }
    if (info && D2(q.pos, p.pos) <= r) return true;
  }
  for (const b of E.gameBalls?.() || []) if (!b.heldBy && b.shot && !b.shot.judged && b.vz > 0 && !E.sameTeam(b.shot.by || b.by || p, p) && Math.hypot(b.x - p.pos.x, b.y - p.pos.y) <= r) return true;
  return false;
}
const crowd = (v, r) => opponentInFront(v.p, v.engine, fwdOf(v.p.bodyFacing ?? v.p.facing ?? 0), { range: r, cone: 1.1 }) || opponentInFront(v.p, v.engine, toRim(v.p, v.engine), { range: r, cone: 1.1 });

export const PLAY_ONLY = ['silver.skyhand', 'silver.juggernaut', 'silver.silverPush', 'silver.pushFade', 'silver.dribblePush', 'silver.dirtyShove', 'silver.titanSmash', 'silver.earthshake', 'silver.monsterAscend', 'silver.posterizer'];

export const AI = {
  'silver.skyhand': {
    cat: 'block', risk: 0.35,
    why: 'off the ball: an enemy is shooting within reach - the huge jump swats it to the far end',
    want(v) { const p = v.p; if (p.ball || !live(v) || !playOf(v) || !p.grounded) return 0; return shotNear(v, SKY.r + SKY.lunge * 0.4) ? 0.85 : 0; },
    intent() { return {}; },
  },
  'silver.juggernaut': {
    cat: 'move', risk: 0.1,
    why: 'after the swat: sprint after the ball he sent to the far end',
    want(v) { const p = v.p, b = v.ball; if (!live(v) || p.ball) return 0; return b && !b.heldBy && D2(b, p.pos) > 12 ? 0.7 : 0.2; },
    intent() { return {}; },
  },
  'silver.silverPush': {
    cat: 'drive', risk: 0.2,
    why: 'with the ball and a defender crowding him: pin him, then fade or burst past',
    want(v) { const p = v.p; if (!p.ball || !live(v) || !playOf(v)) return 0; return crowd(v, PUSH.r) ? 0.5 : 0; },
    intent() { return {}; },
  },
  'silver.pushFade': {
    cat: 'shot', risk: 0.2,
    why: 'the defender is pinned and he is near the arc: drive him back and fade away',
    want(v) { const p = v.p, d = rimDist(p, v.engine); return p.ball && d >= FADE.minD && d <= FADE.maxD ? 0.8 : 0; },
    intent() { return {}; },
  },
  'silver.dribblePush': {
    cat: 'drive', risk: 0.15,
    why: 'the defender is pinned inside the arc: throw him aside and burst to the rim',
    want(v) { const p = v.p; if (!p.ball) return 0; const d = rimDist(p, v.engine); return d < FADE.minD || d > FADE.maxD ? 0.8 : 0.35; },
    intent() { return {}; },
  },
  'silver.dirtyShove': {
    cat: 'steal', risk: 0.25,
    why: 'off the ball: the enemy handler is body to body - shove him off it (a protected dribble beats it)',
    want(v) {
      const p = v.p, E = v.engine, H = v.holder;
      if (p.ball || !live(v) || !playOf(v) || !H || E.sameTeam(H, p)) return 0;
      if (D2(H.pos, p.pos) > SHOVE.r - 0.5) return 0;
      return playOf(v).protect?.has?.(H, PROT.STEAL_ABILITY) ? 0.05 : 0.6;
    },
    intent() { return {}; },
  },
  'silver.titanSmash': {
    cat: 'finish', risk: 0.1,
    why: 'with the ball inside the free-throw line: the dunk the ordinary block cannot touch',
    want(v) { const p = v.p; if (!p.ball || !live(v) || !playOf(v) || !cleared(v)) return 0; const d = rimDist(p, v.engine); return d <= TITAN.maxD ? (nearOpp(v) < 10 ? 0.75 : 0.55) : 0; },
    intent() { return {}; },
  },
  'silver.earthshake': {
    cat: 'block', risk: 0.1,
    why: 'awakened, off the ball: an enemy shot within a charged jump - block it and keep it',
    want(v) { const p = v.p; if (p.ball || !live(v) || !playOf(v) || !p.grounded) return 0; return shotNear(v, 12) ? 0.9 : 0; },
    intent() { return {}; },
  },
  'silver.monsterAscend': {
    cat: 'shot', risk: 0.05,
    why: 'awakened with the ball from deep: an unblockable three - spend it when behind or the clock is short',
    want(v) {
      const p = v.p; if (!p.ball || !live(v) || !playOf(v)) return 0;
      const d = rimDist(p, v.engine); if (d < ASCEND.minD || d > ASCEND.maxD) return 0;
      return v.me?.behind || v.me?.close || (v.me?.shotClock ?? 24) < 5 ? 0.85 : 0.35;
    },
    intent() { return {}; },
  },
  'silver.posterizer': {
    cat: 'finish', risk: 0.05,
    why: 'awakened, a defender square in front within dunking distance: the posterizer counts three',
    want(v) {
      const p = v.p, E = v.engine; if (!p.ball || !live(v) || !playOf(v) || !cleared(v)) return 0;
      if (rimDist(p, E) > POSTER.maxD) return 0;
      if (!opponentInFront(p, E, toRim(p, E), { range: POSTER.frontR, cone: POSTER.cone })) return 0;
      return v.me?.behind || v.me?.close ? 0.9 : 0.6;
    },
    intent() { return {}; },
  },
  $wantsBall: {
    why: 'the big: he wants it inside the free-throw line where Titan Smash is ready',
    want(v) {
      const p = v.p, E = v.engine, H = v.holder;
      if (p.ball || !H || !E.sameTeam(H, p) || v.me?.half === 'defend') return 0;
      return v.me ? genericWantsBall(v) : 0;
    },
    intent: () => ({}),
  },
  awaken: {
    why: 'A TRUE MONSTER needs empty hands: take it on defense, before a shot goes up near him',
    want(v) { const p = v.p; if (!live(v) || p.ball) return 0; return nearOpp(v) < 14 ? 0.7 : 0.3; },
    intent() { return {}; },
  },
  zone: {
    why: 'MONSTER widens every block and dunk: wear it near the rim',
    want(v) { const p = v.p; return rimDist(p, v.engine) < 18 ? 0.6 : 0.05; },
    intent() { return {}; },
  },
};
export const ZONES = { 'silver.monster': AI.zone };

// what the driver should fear from a Silver it can see (the counters):
//   Skyhand          don't shoot over him when C is ready: pump-fake first (the jump is long); a swat is gone to the
//                    far end - get back before it crosses the far arc
//   Dirty Shove      stay in a protected dribble (a dribble move) near him: it takes nothing
//   Silver Push      keep a step off him with the ball: the pin needs a body in front
//   Titan Smash      keep him outside the free-throw line; only an ability block can touch it
//   awakened         Monster Ascend from deep can't be blocked: deny the catch; Posterizer needs a man in front
export const COUNTER = {
  threats(q, seen = {}) {
    const out = [];
    const ready = (id) => (seen.cdGuess ? (seen.cdGuess[id] ?? 0) <= 0 : true);
    if (q.ball) {
      out.push({ kind: 'pin', ready: ready('silver.silverPush'), range: PUSH.r });
      out.push({ kind: 'finish', ready: ready('silver.titanSmash'), range: TITAN.maxD, unblockable: 'ordinary' });
      if (seen.awaken) out.push({ kind: 'shot', three: true, unstoppable: true, range: ASCEND.maxD });
    } else {
      out.push({ kind: 'block', ready: ready('silver.skyhand'), range: SKY.r + 6 });
      out.push({ kind: 'strip', ready: ready('silver.dirtyShove'), range: SHOVE.r });
    }
    return out;
  },
  keepAway: SHOVE.r,
  crowd: PUSH.r,
};
// SILVER's temperament (adaptation): physical, aggressive, not patient
export const PERSONALITY = { risk: 0.6, tilt: 0.3, patience: 0.35, aggression: 0.85, teamwork: 0.45, hold: 0.4 };
