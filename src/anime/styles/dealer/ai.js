// DEALER AI hints (request 12 §20 "AI"): the driver adds reaction time, difficulty and personality and calls
// layer.activate. Pure: no randomness, no side effects.
//   view = { p, layer, engine, game, state, opps, mates, holder, ball, hoop, dist, t, canSee, difficulty }
// Dealer uses False Deal to create options, then reads them: High Stakes only with room (its long windup is easy to
// block, so not with a man close in front), the protected No-Look Deal when a defender is near or a teammate is
// better placed. Deck Break on the nearest man when he crowds the ball; Blink Deal on a holder or a pass in reach.
// Awakened: Final Cut whenever its conditions hold, Card Flick on a holder in his own half.
import { IDS, HIGH, DECK, BLINK, CUT } from './config.js';
import { genericWantsBall } from '../../ai/generic.js';
import { nearestOpp, closestMate, inBand, cutDefender, blinkTarget, flickTarget } from './index.js';

const hoopOf = (v) => v.hoop || v.engine?.attackHoop(v.p);
const hoopDist = (v) => { const h = hoopOf(v); return h ? Math.hypot(h.x - v.p.pos.x, h.y - v.p.pos.y) : Infinity; };
const near = (v, r) => (v.layer ? nearestOpp(v.layer, v.p, r) : null);

function falsePlan(v) {
  if (!v.p.ball || !v.layer) return null;
  const q = near(v, 9), D = hoopDist(v);
  if (q) return { w: 0.6, why: `${q.name} is on him: pull back and open the options` };
  if (D >= HIGH.minD - 4 && D <= HIGH.maxD) return { w: 0.4, why: 'near the arc: the pull-back sets up High Stakes' };
  return null;
}
function highPlan(v) {
  if (!v.p.ball || !v.layer || !inBand(v.engine, v.p, HIGH.minD, HIGH.maxD)) return null;
  const q = near(v, 6);
  if (q) return { w: 0.1, why: `${q.name} is close: the long windup would be blocked` };
  return { w: 0.7, why: 'room at the arc: the high-angle shot' };
}
function noLookPlan(v) {
  if (!v.p.ball || !v.layer) return null;
  const m = closestMate(v.layer, v.p);
  if (!m) return null;
  const q = near(v, 6);
  return q ? { w: 0.75, why: `${q.name} is close: the protected pass to ${m.name}` } : { w: 0.35, why: `${m.name} is the closest teammate` };
}
function deckPlan(v) {
  if (!v.p.ball || !v.layer) return null;
  const q = near(v, 10);
  return q ? { w: 0.55, why: `${q.name} crowds the ball: the card stuns him` } : (near(v, DECK.range) ? { w: 0.15, why: 'a man in card range' } : null);
}
function blinkPlan(v) {
  if (v.p.ball || !v.layer) return null;
  const T = blinkTarget(v.layer, v.p, {});
  if (T.kind === 'holder') return { w: 0.55, why: `${T.q.name} has it within ${BLINK.dist} ft: blink at him` };
  if (T.kind === 'pass') return { w: 0.7, why: 'a pass in reach: snatch it' };
  return null;
}
function cutPlan(v) {
  if (!v.p.ball || !v.layer || !inBand(v.engine, v.p, CUT.minD, CUT.maxD)) return null;
  const d = cutDefender(v.layer, v.p);
  return d ? { w: 0.9, why: `${d.name} in front at the arc: let him block it` } : null;
}
function flickPlan(v) {
  if (v.p.ball || !v.layer) return null;
  const t = flickTarget(v.layer, v.p);
  return t.q ? { w: 0.8, why: `${t.q.name} holds it in his own half: the cards take it` } : null;
}

const hint = (cat, risk, why, plan, intent = () => ({})) => ({ cat, risk, why, want: (v) => plan(v)?.w || 0, reason: (v) => plan(v)?.why || '', intent });
export const AI = {
  [IDS.falseDeal]: hint('move', 0.1, 'the pull-back that opens High Stakes and No-Look Deal', falsePlan),
  [IDS.highStakes]: hint('shot', 0.35, 'the high-angle three, only with room (its windup is long)', highPlan),
  [IDS.noLookDeal]: hint('pass', 0.02, 'the pass nobody can intercept, to the closest teammate', noLookPlan),
  [IDS.deckBreak]: hint('move', 0.15, 'a card at the nearest man', deckPlan),
  [IDS.blinkDeal]: hint('steal', 0.25, 'a dash at a holder or a pass in reach', blinkPlan),
  [IDS.finalCut]: hint('shot', 0.05, 'awakened, once: at the arc with a defender in front', cutPlan),
  [IDS.cardFlick]: hint('steal', 0.05, 'awakened, once: the holder in his own half', flickPlan),
  $wantsBall: {
    why: 'how much this athlete wants the ball from a teammate (ai/pass.js)',
    want(v) {
      const p = v.p, E = v.engine, H = v.holder;
      if (p.ball || !H || !E.sameTeam(H, p) || v.me?.half === 'defend') return 0;
      return v.me ? genericWantsBall(v) : 0;
    },
    intent: () => ({}),
  },
  awaken: {
    why: 'POKER needs the ball',
    want(v) { const E = v.engine; return !E.isLive?.() || v.p.down || !v.p.ball ? 0 : 0.7; },
    intent: () => ({}),
  },
  zone: {
    why: 'WILDCARD: either card helps (a slowed defense or half-court range)',
    want(v) { return v.p.ball ? 0.7 : 0.4; },
    intent: () => ({}),
  },
};
export const ZONES = { [IDS.zone]: AI.zone };

// what the driver should fear from a Dealer it has SEEN
export const COUNTER = {
  threats(q, seen = {}) {
    const out = [];
    const ready = (id) => (seen.cdGuess ? (seen.cdGuess[id] ?? 0) <= 0 : true);
    const running = (id) => (seen.running || []).some((r) => r.id === id);
    if (q.ball) {
      out.push({ kind: 'stun', r: DECK.range, live: running(IDS.deckBreak), ready: ready(IDS.deckBreak), src: IDS.deckBreak, counter: 'the card homes: be far off when it flies' });
      out.push({ kind: 'shot', r: HIGH.maxD, live: running(IDS.highStakes), ready: true, src: IDS.highStakes, counter: 'close out during the long spin: it can be blocked' });
    } else {
      out.push({ kind: 'steal', r: BLINK.dist + BLINK.reach, live: running(IDS.blinkDeal), ready: ready(IDS.blinkDeal), src: IDS.blinkDeal, counter: 'a protected dribble or a lob pass beats the blink' });
    }
    return out;
  },
};
// DEALER's temperament (adaptation): patient, deceptive, plays the percentages
export const PERSONALITY = { risk: 0.45, tilt: 0.05, patience: 0.8, aggression: 0.4, teamwork: 0.7, hold: 0.55 };
export const PLAY_ONLY = [IDS.highStakes, IDS.blinkDeal, IDS.finalCut, IDS.cardFlick];
