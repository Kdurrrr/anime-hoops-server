import { dunkCeiling, needHeight } from '../dunk/reach.js';
import { STILL } from '../gesture.js';
// The AI athlete's knowledge of ITSELF (proprioception): its own body, ball and what it is in the middle
// of. The only AI module allowed to look inside its own athlete; other athletes go through perception.
export const self = {
  hasBall: (p) => !!p.ball,
  inShot: (p) => !!p.move?.shot,
  inMove: (p) => !!p.move,
  airborne: (p) => !p.grounded,
  down: (p) => p.down,
  speed: (p) => Math.hypot(p.vel.x, p.vel.y),
  ballHand: (p) => p.dr?.hand ?? p.d.hand ?? 1,
  // how I feel, as it bears on what I choose (game/mood.js: all zero when calm and neutral)
  motives: (p) => p.mood?.motives() || { heat: 0, force: 0, doubt: 0, showoff: 0, answer: 0, gamble: 0, goof: 0 },
  persona: (p) => p.d.persona || {},
  // how I hand the ball back between plays (src/talk): a calm, neutral athlete just passes it; mad and
  // a temper - a hard chest pass; disrespect or not taking it seriously - rolled on the ground; a joker
  // who isn't serious lobs it; some flair - a bounce pass. (no draw at all when nothing applies)
  giveBackStyle: (p, rng) => {
    const P = p.d.persona || {}, m = p.mood, c = (v) => Math.max(0, Math.min(0.85, v));
    const mad = m ? m.frustration + 0.7 * m.embarrassment : 0, proud = m ? m.pride : 0;
    const hard = c(mad * (0.3 + (P.temper ?? 0.35)) * 1.6 + (P.trash ?? 0.15) * 0.5 * proud + 0.25 * (P.erratic ?? 0));
    const roll = c((1 - (P.respect ?? 0.6)) * Math.max(0, P.ego ?? 0) * 0.8 + 0.25 * Math.max(0, -(P.serious ?? 0.3)));
    const lob = c((P.humor ?? 0.3) * Math.max(0, -(P.serious ?? 0.3)) * 0.6);
    const bounce = c(0.2 * Math.max(0, (P.flair ?? 0) - 0.2));
    if (hard + roll + lob + bounce <= 0.001) return 'normal';
    const r = rng();
    return r < hard ? 'hard' : r < hard + roll ? 'roll' : r < hard + roll + lob ? 'lob' : r < hard + roll + lob + bounce ? 'bounce' : 'normal';
  },
  gesturing: (p) => !!p.gesture,
  // in the middle of something done standing still (sitting, tying a shoe, helping someone up): stay put
  gestureStill: (p) => !!p.gesture && STILL.has(p.gesture.kind),
  // how worked up I am right now (frustration, embarrassment)
  mad: (p) => (p.mood ? p.mood.frustration + 0.7 * p.mood.embarrassment : 0),
  // how my last release felt (my own shot: 1 = pure - no timing / balance error, right down the middle)
  releaseFeel: (p) => {
    const r = p.sc?.log?.[p.sc.log.length - 1]; if (!r || r.cat === 'dunk' || r.cat === 'layup' || !r.sig) return 0;
    if ((r.sig.causes || []).some((c) => /^(timing|off balance|rushed|turning|arm hit)/.test(c))) return 0.2;
    const n = Math.hypot((r.e?.s || 0) / Math.max(1e-4, r.sig.s), (r.e?.a || 0) / Math.max(1e-4, r.sig.a), (r.e?.side || 0) / Math.max(1e-4, r.sig.side));
    return Math.max(0, 1 - n / 2);
  },
  commitHits: (p) => p.commit?.hits || 0,          // (times my committed weight got turned around)
  commitLast: (p) => p.commit?.last || 0,
  energy: (p) => p.fatigue?.energy ?? 1,          // (how much is left in the legs: athlete/fatigue.js)
  // can I get a hand up over the rim from here at this speed? (what an athlete knows about their body -
  // the same check the dunk system uses before it plans one)
  // (belief: how I SEE myself right now, in ft of reach - riding a high I think I've got it when I don't,
  // shaken I pass on one I had; the body and the dunk system decide what actually happens)
  canDunk: (p, belief = 0) => dunkCeiling(p, Math.hypot(p.vel.x, p.vel.y)) + belief >= needHeight(1) - 0.35,
  canJump: (p) => p.grounded && !p.down && (!p.jumpState || p.jumpState.phase === 'land'),
  // how high my hands get: standing (arms up) and at the top of a full two-foot jump
  reach: (p) => (p.d.shoulderZ ?? 4.9) + (p.d.armLen ?? 2.4) + (p.d.shrug ?? 0.35),
  jumpRise: (p) => { const v = p.d.jumpVel ?? 14; return (v * v) / 64; },
};
