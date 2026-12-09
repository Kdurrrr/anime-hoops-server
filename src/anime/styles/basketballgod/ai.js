// BASKETBALL GOD AI hints (request 11 §21). The driver adds reaction time, difficulty and personality and calls
// layer.activate. Pure: no randomness, no side effects. An offensive kit only: inside the arc he drives the Reverse
// Dunk; a defender squared up in front gets the Shammgod; awakened he flies from center court and takes God's 3 over a
// close man. He awakens on defense (empty hands) and runs the Zone on offense.
//   view = { p, layer, engine, game, state, opps, mates, holder, ball, hoop, dist, t }
import { SHAMMGOD, HEAVEN, GODS3 } from './config.js';
import { genericWantsBall } from '../../ai/generic.js';
import { D2, rimDist, rimOfP, toRim, opponentInFront, beyondArc, fwdOf } from './court.js';
import { rimOf } from '../../play/shoot.js';

const live = (v) => (v.engine?.isLive ? v.engine.isLive() : true) && !v.p.down;
const playOf = (v) => { const pl = v.layer?.play; return pl && !pl.disposed ? pl : null; };
const cleared = (v) => playOf(v)?.match?.canFinish?.(v.p)?.ok !== false;
const front = (v, r, cone) => opponentInFront(v.p, v.engine, fwdOf(v.p.bodyFacing ?? v.p.facing ?? 0), { range: r, cone }) || opponentInFront(v.p, v.engine, toRim(v.p, v.engine), { range: r, cone });
function centre(v) {
  const p = v.p, E = v.engine, a = rimOfP(p, E), dh = E.defendHoop?.(p), d = dh ? rimOf(dh) : null;
  if (!a) return false;
  if (!d || D2(a, d) < 10) return D2(p.pos, a) >= HEAVEN.minD;
  return D2(p.pos, { x: (a.x + d.x) / 2, y: (a.y + d.y) / 2 }) <= HEAVEN.r;
}

export const PLAY_ONLY = ['basketballgod.reverseDunk', 'basketballgod.shammgod', 'basketballgod.dunkOverHeaven', 'basketballgod.gods3'];

export const AI = {
  'basketballgod.reverseDunk': {
    cat: 'finish', risk: 0.3,
    why: 'inside the arc with a lane: four dribbles nobody can reach, then the dunk (it can still be blocked - go when the rim is clear)',
    want(v) {
      const p = v.p; if (!p.ball || !live(v) || !playOf(v) || !cleared(v)) return 0;
      if (beyondArc(p, v.engine)) return 0;
      const d = rimDist(p, v.engine), F = front(v, 6, 0.6);
      return d <= 22 ? (F ? 0.35 : 0.6) : 0;
    },
    intent() { return {}; },
  },
  'basketballgod.shammgod': {
    cat: 'move', risk: 0.25,
    why: 'a defender squared up in front: push, pull back across, cut - his ankles go (keep your back clear: a steal from behind gets through)',
    want(v) {
      if (!v.p.ball || !live(v) || !playOf(v)) return 0;
      const F = front(v, SHAMMGOD.ankleR, SHAMMGOD.cone);
      if (!F) return 0;
      const behind = (v.opps || []).some((q) => q !== F.q && D2(q.pos, v.p.pos) < 5);
      return behind ? 0.15 : 0.55;
    },
    intent() { return {}; },
  },
  'basketballgod.dunkOverHeaven': {
    cat: 'finish', risk: 0.05,
    why: 'awakened at center court: the flight to the rim nothing can block - two sure points',
    want(v) { if (!v.p.ball || !live(v) || !playOf(v) || !cleared(v)) return 0; return centre(v) ? 0.8 : 0; },
    intent() { return {}; },
  },
  'basketballgod.gods3': {
    cat: 'finish', risk: 0.05,
    why: "awakened inside the arc with a man in front: break him and bank it off the Jeep - a sure three",
    want(v) {
      const p = v.p; if (!p.ball || !live(v) || !playOf(v) || !cleared(v) || beyondArc(p, v.engine)) return 0;
      return front(v, GODS3.r - 1, GODS3.cone) ? 0.85 : 0;
    },
    intent() { return {}; },
  },
  $wantsBall: {
    why: 'a dunker: he wants it inside the arc',
    want(v) { const p = v.p, H = v.holder; if (p.ball || !H || !v.engine.sameTeam(H, p) || v.me?.half === 'defend') return 0; return v.me ? genericWantsBall(v) : 0; },
    intent: () => ({}),
  },
  awaken: {
    why: 'REAL BASKETBALL needs empty hands: take it on defense, before the ball comes back',
    want(v) { const p = v.p; if (!live(v) || p.ball) return 0; return v.holder && v.engine.sameTeam(v.holder, p) ? 0.55 : 0.35; },
    intent() { return {}; },
  },
  zone: {
    why: 'REAL BASKETBALL: unblockable dunks and range - best with the ball',
    want(v) { return v.p.ball ? 0.6 : 0.1; },
    intent() { return {}; },
  },
};
export const ZONES = { 'basketballgod.realBasketball': AI.zone };

// what the driver should fear from a Basketball God it can see (the counters):
//   Reverse Dunk     the four dribbles can't be stolen: wait at the rim and block the dunk (it is blockable)
//   Shammgod         don't square up in front of him: a steal from behind goes through its frames
//   Awakened         keep him off center court; don't stand in front of him inside the arc
export const COUNTER = {
  threats(q, seen = {}) {
    const out = [];
    const ready = (id) => (seen.cdGuess ? (seen.cdGuess[id] ?? 0) <= 0 : true);
    if (q.ball) {
      out.push({ kind: 'dunk', ready: ready('basketballgod.reverseDunk'), range: 22, blockable: true });
      out.push({ kind: 'drive', ready: ready('basketballgod.shammgod'), range: SHAMMGOD.ankleR, rearSteal: true });
      if (seen.awaken) out.push({ kind: 'shot', range: GODS3.r, sure: true });
    }
    return out;
  },
  stealFrom: 'rear',
  crowd: SHAMMGOD.ankleR,
};
// BASKETBALL GOD's temperament (adaptation): showy, confident, loves the dunk
export const PERSONALITY = { risk: 0.65, tilt: 0.2, patience: 0.4, aggression: 0.8, teamwork: 0.35, hold: 0.45 };
