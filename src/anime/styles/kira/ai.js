// KIRA AI hints (request 12 §15 "AI"): the driver adds reaction time, difficulty and personality and calls
// layer.activate. Pure: no randomness, no side effects.
//   view = { p, layer, engine, game, state, opps, mates, holder, ball, hoop, dist, t, canSee, difficulty }
// Kira marks the opponents likely to act: the enemy holder first (he will dribble or shoot), never one already marked
// - the curse is a wait, not a steal, so he keeps defending normally while it is on. Cause of Death only on a man who
// is standing still or holding without dribbling. With the ball: Written Fate on the man in front, Death Drive with
// the lane open and the rim far. Awakened: New World at once, Final Judgment with the ball.
import { IDS, WRITE, HEART, DRIVE } from './config.js';
import { genericWantsBall } from '../../ai/generic.js';
import { unit } from './court.js';
import { fateTarget, heartTarget, causeTarget, markedBy } from './index.js';
import { P } from '../../parity/index.js';

const hoopOf = (v) => v.hoop || v.engine?.attackHoop(v.p);
const toHoop = (v) => { const h = hoopOf(v); return h ? unit(h.x - v.p.pos.x, h.y - v.p.pos.y) : { x: 1, y: 0 }; };
const hoopDist = (v) => { const h = hoopOf(v); return h ? Math.hypot(h.x - v.p.pos.x, h.y - v.p.pos.y) : Infinity; };
const enemyBall = (v) => !!v.holder && !v.engine.sameTeam(v.holder, v.p);

function fatePlan(v) {
  if (!v.p.ball || !v.layer) return null;
  const q = fateTarget(v.layer, v.p, toHoop(v));
  return q ? { w: 0.75, why: `${q.name} is ${WRITE.r} ft or closer in front: write him down, take the space` } : null;
}
function drivePlan(v) {
  const p = v.p;
  if (!p.ball) return null;
  const D = hoopDist(v);
  if (D < P('shoot.range.three') + 2) return null;
  const F = toHoop(v), lane = (v.opps || []).filter((o) => { if (o.down) return false; const d = { x: o.pos.x - p.pos.x, y: o.pos.y - p.pos.y }, f = d.x * F.x + d.y * F.y; return f > 0 && f < DRIVE.dist && Math.abs(d.x * F.y - d.y * F.x) < 3; });
  return lane.length ? null : { w: 0.6, why: 'far out with a clear line: the straight drive closes the distance' };
}
function heartPlan(v) {
  const L = v.layer;
  if (!L || v.p.ball) return null;
  const q = heartTarget(L, v.p, {});
  if (!q) return null;
  if (q.ball) return { w: 0.8, why: `${q.name} has the ball: mark him, his own dribbles will finish it` };
  return enemyBall(v) ? null : { w: 0.3, why: `mark ${q.name} before he gets it` };
}
function causePlan(v) {
  const L = v.layer;
  if (!L || v.p.ball) return null;
  const t = causeTarget(L, v.p, {});
  if (!t.q) return null;
  if (markedBy(L, v.p, t.q)) return { w: 0.35, why: `${t.q.name} is marked already, but standing still` };
  return { w: t.q.ball ? 0.7 : 0.4, why: `${t.q.name} is standing still${t.q.ball ? ' with the ball' : ''}: the strike lands` };
}
const hint = (cat, risk, why, plan, intent = () => ({})) => ({ cat, risk, why, want: (v) => plan(v)?.w || 0, reason: (v) => plan(v)?.why || '', intent });

export const AI = {
  [IDS.writtenFate]: hint('move', 0.15, 'with the ball and a man in front: knock him down, keep the ball', fatePlan, (v) => ({ dir: toHoop(v) })),
  [IDS.deathDrive]: hint('move', 0.2, 'far from the rim with a clear line: the straight dash', drivePlan, (v) => ({ dir: toHoop(v) })),
  [IDS.heartAttack]: hint('steal', 0.05, 'mark the man who will act (the holder first); wait for the curse', heartPlan),
  [IDS.causeOfDeath]: hint('steal', 0.1, 'an opponent standing still (or holding without dribbling)', causePlan),
  [IDS.newWorld]: hint('move', 0.05, 'awakened: the dark court at once (15 s)', (v) => ({ w: v.engine.isLive?.() ? 0.8 : 0, why: 'the New World pays every second it is on' })),
  [IDS.finalJudgment]: hint('shot', 0, 'awakened, once, with the ball: the frozen team, the free bucket', (v) => (v.p.ball ? { w: 0.9, why: 'he has the ball: judgment' } : null)),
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
    why: 'GOD OF THE NEW WORLD needs no ball: awaken when the game is live',
    want(v) { const E = v.engine; return !E.isLive?.() || v.p.down ? 0 : v.p.ball ? 0.8 : 0.6; },
    intent: () => ({}),
  },
  zone: {
    why: 'MANIPULATOR pays when his team attacks: faster shots, slower defenders, the forced dunk',
    want(v) { const H = v.holder; return H && v.engine.sameTeam(H, v.p) ? 0.7 : 0.25; },
    intent: () => ({}),
  },
};
export const ZONES = { [IDS.zone]: AI.zone };

// what the driver should fear from a Kira it has SEEN
export const COUNTER = {
  threats(q, seen = {}) {
    const out = [];
    const ready = (id) => (seen.cdGuess ? (seen.cdGuess[id] ?? 0) <= 0 : true);
    const running = (id) => (seen.running || []).some((r) => r.id === id);
    if (q.ball) {
      out.push({ kind: 'knockdown', r: WRITE.r, live: running(IDS.writtenFate), ready: ready(IDS.writtenFate), src: IDS.writtenFate, counter: 'do not stand right in front of him' });
    } else {
      out.push({ kind: 'curse', r: HEART.range, live: running(IDS.heartAttack), ready: ready(IDS.heartAttack), src: IDS.heartAttack, counter: 'marked: pass it, do not dribble three times, fake or shoot' });
      out.push({ kind: 'knockdown', r: HEART.range, live: running(IDS.causeOfDeath), ready: ready(IDS.causeOfDeath), src: IDS.causeOfDeath, counter: 'keep moving: a standing man gets flattened' });
    }
    return out;
  },
};
// KIRA's temperament (adaptation): calculating, patient, cold
export const PERSONALITY = { risk: 0.35, tilt: 0.1, patience: 0.85, aggression: 0.45, teamwork: 0.55, hold: 0.55 };
export const PLAY_ONLY = [IDS.heartAttack, IDS.causeOfDeath, IDS.newWorld, IDS.finalJudgment];
