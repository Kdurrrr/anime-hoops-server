// JUDGEMENT AI hints (request 12 §18 "AI"): the driver adds reaction time, difficulty and personality and calls
// layer.activate. Pure: no randomness, no side effects.
//   view = { p, layer, engine, game, state, opps, mates, holder, ball, hoop, dist, t, canSee, difficulty }
// Judgement leans to defense: Gavel Slam when the holder (or two men) is round him, Judgement Swap on a holder who is
// not dribbling, Thunder Call at once when awakened, Guilty on the enemy holder - more willingly when the jury leans his
// way (the AI never sees the votes in advance: it reads who sits on the jury). With the ball: Judgement Dribble on the
// man beside him, then the Drive; Gavel Strike from shooting range or right at the rim.
import { IDS, JDRIB, SWAP, SLAM, STRIKE } from './config.js';
import { genericWantsBall } from '../../ai/generic.js';
import { unit } from './court.js';
import { dribbleTarget, swapTarget, slamTargets, guiltyTarget, juryOf } from './index.js';
import { P } from '../../parity/index.js';

const hoopOf = (v) => v.hoop || v.engine?.attackHoop(v.p);
const toHoop = (v) => { const h = hoopOf(v); return h ? unit(h.x - v.p.pos.x, h.y - v.p.pos.y) : { x: 1, y: 0 }; };
const hoopDist = (v) => { const h = hoopOf(v); return h ? Math.hypot(h.x - v.p.pos.x, h.y - v.p.pos.y) : Infinity; };
const dribbling = (q) => !!q?.move?.dribble;

function dribblePlan(v) {
  if (!v.p.ball || !v.layer) return null;
  const q = dribbleTarget(v.layer, v.p);
  return q ? { w: 0.7, why: `${q.name} is within ${JDRIB.r} ft: knock him down, then drive` } : null;
}
function drivePlan(v) {
  if (!v.p.ball) return null;
  return hoopDist(v) > 10 ? { w: 0.75, why: 'the drive after the knockdown: launch at the rim' } : { w: 0.3, why: 'close already; the drive still clears space' };
}
function strikePlan(v) {
  if (!v.p.ball) return null;
  const D = hoopDist(v);
  if (D <= STRIKE.dunkR) return { w: 0.6, why: 'inside the 2-point area: the gavel dunk' };
  if (D <= P('shoot.range.three') + 1) return { w: 0.5, why: 'in range: the sideways teleport opens the shot' };
  return null;
}
function swapPlan(v) {
  const L = v.layer;
  if (!L || v.p.ball) return null;
  const q = swapTarget(L, v.p, {});
  if (!q || !q.ball) return null;
  if (dribbling(q)) return { w: 0.1, why: `${q.name} is dribbling: the swap would fail` };
  return { w: 0.75, why: `${q.name} holds it without dribbling (within ${SWAP.range} ft): stun him, he drops it` };
}
function slamPlan(v) {
  const L = v.layer;
  if (!L || v.p.ball) return null;
  const list = slamTargets(L, v.p);
  if (!list.length) return null;
  if (list.some((q) => q.ball)) return { w: 0.85, why: `the holder is within ${SLAM.r} ft: the slam knocks it out` };
  return list.length >= 2 ? { w: 0.45, why: `${list.length} opponents round him` } : null;
}
function guiltyPlan(v) {
  const L = v.layer;
  if (!L || v.p.ball) return null;
  const t = guiltyTarget(L, v.p);
  if (!t.q) return null;
  const jury = juryOf(L, v.p, t.q), mine = jury.filter((x) => v.engine.sameTeam(x, v.p)).length, theirs = jury.length - mine;
  const w = mine > theirs ? 0.8 : mine === theirs ? 0.5 : 0.25;
  return { w, why: `put ${t.q.name} on trial: the jury is ${mine} of ours, ${theirs} of theirs` };
}
const hint = (cat, risk, why, plan, intent = () => ({})) => ({ cat, risk, why, want: (v) => plan(v)?.w || 0, reason: (v) => plan(v)?.why || '', intent });

export const AI = {
  [IDS.judgementDribble]: hint('move', 0.15, 'with the ball and a man beside him: knock him down, the drive follows', dribblePlan),
  [IDS.judgementDrive]: hint('move', 0.15, 'the follow-up: a long launch at the rim', drivePlan, (v) => ({ dir: toHoop(v) })),
  [IDS.judgementSwap]: hint('steal', 0.1, 'an enemy holder who is not dribbling', swapPlan),
  [IDS.gavelStrike]: hint('shot', 0.25, 'in range: the gavel shot; at the rim: the gavel dunk', strikePlan),
  [IDS.gavelSlam]: hint('steal', 0.15, 'the holder (or two men) within the slam', slamPlan),
  [IDS.thunderCall]: hint('steal', 0, 'awakened, once: every opponent down for 5 s', (v) => (v.engine.isLive?.() && (v.opps || []).some((o) => !o.down) ? { w: 0.85, why: 'thunder flattens the whole team' } : null)),
  [IDS.guilty]: hint('steal', 0.1, 'awakened: the trial, when the jury leans our way', guiltyPlan),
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
    why: 'DEADLY SENTENCING needs him off the ball',
    want(v) { const E = v.engine; return !E.isLive?.() || v.p.down || v.p.ball ? 0 : 0.7; },
    intent: () => ({}),
  },
  zone: {
    why: 'JUSTICE pays on defense: their cooldowns run slow round him',
    want(v) { const H = v.holder; return H && !v.engine.sameTeam(H, v.p) ? 0.7 : 0.3; },
    intent: () => ({}),
  },
};
export const ZONES = { [IDS.zone]: AI.zone };

// what the driver should fear from a Judgement it has SEEN
export const COUNTER = {
  threats(q, seen = {}) {
    const out = [];
    const ready = (id) => (seen.cdGuess ? (seen.cdGuess[id] ?? 0) <= 0 : true);
    const running = (id) => (seen.running || []).some((r) => r.id === id);
    if (q.ball) {
      out.push({ kind: 'knockdown', r: JDRIB.r, live: running(IDS.judgementDribble), ready: ready(IDS.judgementDribble), src: IDS.judgementDribble, counter: 'do not stand right beside him' });
    } else {
      out.push({ kind: 'stun', r: SWAP.range, live: running(IDS.judgementSwap), ready: ready(IDS.judgementSwap), src: IDS.judgementSwap, counter: 'keep dribbling: the swap fails on a dribbler' });
      out.push({ kind: 'knockdown', r: SLAM.r, live: running(IDS.gavelSlam), ready: ready(IDS.gavelSlam), src: IDS.gavelSlam, counter: 'stay out of the slam; steal immunity does not help' });
    }
    return out;
  },
};
// JUDGEMENT's temperament (adaptation): formal, deliberate, defensive
export const PERSONALITY = { risk: 0.35, tilt: 0.1, patience: 0.8, aggression: 0.5, teamwork: 0.6, hold: 0.5 };
export const PLAY_ONLY = [IDS.gavelStrike, IDS.thunderCall, IDS.guilty];
