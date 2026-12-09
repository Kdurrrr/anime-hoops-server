// GENIUS AI hints (request 12 §22, §31 "AI"): the driver adds reaction time, difficulty and personality and calls
// layer.activate. Pure: no randomness, no side effects; it reads only what every player can see (positions, the ball,
// running moves) - never an opponent's private input.
//   view = { p, layer, engine, game, state, opps, mates, holder, ball, hoop, dist, t, canSee, difficulty }
// Target Pass when a teammate stands open in a lane (the charge longer for a far one and with a man in the lane: the
// knockback); Lockdown Target on a holder in range (the wheel is played by the challenge's own seeded policy - no
// guaranteed hits); Slow IQ with a man right in front; Screen only where the shield is useful (a driver coming at him,
// he must stay put); Disable when it shuts something he can see (an awakened opponent, or an enemy holder within
// 30 ft); Decline on a holder in range.
import { IDS, TARGET, LOCK, SLOWIQ, SCREEN, DECLINE } from './config.js';
import { genericWantsBall } from '../../ai/generic.js';
import { lookMate, enemyHolder, iqTarget } from './index.js';

const D2 = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
const unit = (x, y) => { const l = Math.hypot(x, y); return l > 1e-9 ? { x: x / l, y: y / l } : { x: 1, y: 0 }; };
const mates = (v) => (v.mates || v.engine?.teammatesOf?.(v.p) || []).filter((q) => q !== v.p && !q.down);
const opps = (v) => (v.opps || v.engine?.opponentsOf?.(v.p) || []).filter((q) => !q.down);
// the distance from q to the segment a-b
const segD = (q, a, b) => { const vx = b.x - a.x, vy = b.y - a.y, L = vx * vx + vy * vy || 1, k = Math.max(0, Math.min(1, ((q.x - a.x) * vx + (q.y - a.y) * vy) / L)); return Math.hypot(q.x - (a.x + vx * k), q.y - (a.y + vy * k)); };

// the best open teammate to look at: free of defenders (6 ft) and the lane clear or worth knocking through
function passPick(v) {
  const p = v.p;
  let best = null;
  for (const m of mates(v)) {
    const d = D2(m.pos, p.pos);
    if (d > TARGET.range || d < 8) continue;
    const marked = opps(v).some((o) => D2(o.pos, m.pos) < 6);
    const inLane = opps(v).filter((o) => segD(o.pos, p.pos, m.pos) < TARGET.laneR + 0.5 && D2(o.pos, p.pos) < d).length;
    const s = (marked ? 0 : 1) + (inLane ? 0.3 : 0) - d * 0.004;
    if (!best || s > best.s) best = { m, s, d, marked, inLane };
  }
  return best;
}
function targetPlan(v) {
  if (!v.p.ball || !v.layer) return null;
  const b = passPick(v);
  if (!b || b.marked) return null;
  return { w: b.inLane ? 0.6 : 0.45, why: b.inLane ? `${b.m.name} open behind a man in the lane: charge through him` : `${b.m.name} is open: a charged pass` };
}
function targetIntent(v) {
  const b = passPick(v);
  if (!b) return {};
  // a charge that reaches the knockback with a man in the lane, longer for a far teammate
  const charge = Math.min(TARGET.maxCharge, b.inLane ? 0.9 : 0.25 + b.d * 0.008);
  return { dir: unit(b.m.pos.x - v.p.pos.x, b.m.pos.y - v.p.pos.y), charge };
}
function lockPlan(v) {
  if (v.p.ball || !v.layer) return null;
  const h = enemyHolder(v.layer, v.p, LOCK.range);
  if (!h.q) return null;
  return { w: D2(h.q.pos, v.p.pos) < 16 ? 0.6 : 0.4, why: `${h.q.name} has it: lock onto him (the wheel decides how long)` };
}
function iqPlan(v) {
  if (!v.p.ball || !v.layer) return null;
  const q = iqTarget(v.layer, v.p, {});
  if (!q) return null;
  return D2(q.pos, v.p.pos) <= SLOWIQ.range * 0.7 ? { w: 0.6, why: `${q.name} is right in front: through his legs` } : { w: 0.3, why: `${q.name} in front: the nutmeg` };
}
// the shield only where it does something: a driver heading at him (he can't move while it stands)
function screenPlan(v) {
  if (v.p.ball || !v.layer) return null;
  const p = v.p;
  for (const o of opps(v)) {
    const d = D2(o.pos, p.pos);
    if (d > SCREEN.r + 8) continue;
    const sp = Math.hypot(o.vel?.x || 0, o.vel?.y || 0);
    if (sp < 4) continue;
    const toward = ((p.pos.x - o.pos.x) * o.vel.x + (p.pos.y - o.pos.y) * o.vel.y) / (d * sp || 1);
    if (toward > 0.7) return { w: o.ball ? 0.6 : 0.4, why: `${o.name} is running into him: the shield` };
  }
  return null;
}
// Disable when it shuts something: an awakened opponent (anyone can see the Awakening) or an enemy holder near him
// (his moves are about to come out); never by reading their cooldowns
function disablePlan(v) {
  if (!v.layer) return null;
  const awake = opps(v).filter((q) => q.anime?.awaken?.active).length;
  if (awake) return { w: 0.85, why: `${awake} awakened opponent(s): switch their moves off` };
  const H = v.holder;
  if (H && !v.engine.sameTeam(H, v.p) && D2(H.pos, v.p.pos) < 30) return { w: 0.5, why: `${H.name} has it close: switch their moves off` };
  return null;
}
function declinePlan(v) {
  if (v.p.ball || !v.layer) return null;
  const h = enemyHolder(v.layer, v.p, DECLINE.range);
  return h.q ? { w: 0.75, why: `${h.q.name} has it within ${DECLINE.range} ft: read his throw` } : null;
}

const hint = (cat, risk, why, plan, intent = () => ({})) => ({ cat, risk, why, want: (v) => plan(v)?.w || 0, reason: (v) => plan(v)?.why || '', intent });
export const AI = {
  [IDS.targetPass]: hint('pass', 0.1, 'a charged pass to an open teammate (longer through a man in the lane)', targetPlan, targetIntent),
  [IDS.lockdownTarget]: hint('defense', 0.15, 'track the holder through the timing wheel', lockPlan),
  [IDS.slowIq]: hint('move', 0.2, 'the nutmeg on the man right in front', iqPlan),
  [IDS.screen]: hint('defense', 0.1, 'a shield in a driver\'s path (he stays put while it stands)', screenPlan),
  [IDS.disable]: hint('control', 0.05, 'awakened, once: when the other team has moves to use', disablePlan),
  [IDS.decline]: hint('steal', 0.05, 'awakened, once: the holder in range', declinePlan),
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
    why: 'IMPOSSIBLE! has no condition: best when the other team is about to use its moves (Disable) or holds the ball (Decline)',
    want(v) { const E = v.engine; return !E.isLive?.() || v.p.down ? 0 : v.holder && !E.sameTeam(v.holder, v.p) ? 0.7 : 0.45; },
    intent: () => ({}),
  },
  zone: {
    why: 'CONTROL: a defensive Zone (pump fakes, block range)',
    want(v) { return v.p.ball ? 0.2 : v.holder && !v.engine.sameTeam(v.holder, v.p) ? 0.65 : 0.3; },
    intent: () => ({}),
  },
};
export const ZONES = { [IDS.zone]: AI.zone };

// what the driver should fear from a Genius it has SEEN
export const COUNTER = {
  threats(q, seen = {}) {
    const out = [];
    const ready = (id) => (seen.cdGuess ? (seen.cdGuess[id] ?? 0) <= 0 : true);
    const running = (id) => (seen.running || []).some((r) => r.id === id);
    if (q.ball) {
      out.push({ kind: 'pass', r: TARGET.range, live: running(IDS.targetPass), ready: ready(IDS.targetPass), src: IDS.targetPass, counter: 'stay out of the lane: the charged ball knocks back what it passes through' });
      out.push({ kind: 'nutmeg', r: SLOWIQ.range, live: running(IDS.slowIq), ready: ready(IDS.slowIq), src: IDS.slowIq, counter: 'don\'t stand square in front of him' });
    } else {
      out.push({ kind: 'lock', r: LOCK.range, live: running(IDS.lockdownTarget), ready: ready(IDS.lockdownTarget), src: IDS.lockdownTarget, counter: 'throw it: a throw ends the lock (a protected pass can\'t be grabbed)' });
      out.push({ kind: 'shield', r: SCREEN.r, live: running(IDS.screen), ready: ready(IDS.screen), src: IDS.screen, counter: 'go round the shield: he cannot move while it stands' });
    }
    return out;
  },
};
// GENIUS's temperament (adaptation): patient, analytical, team-first
export const PERSONALITY = { risk: 0.3, tilt: 0.02, patience: 0.85, aggression: 0.4, teamwork: 0.85, hold: 0.45 };
export const PLAY_ONLY = [IDS.targetPass, IDS.lockdownTarget, IDS.slowIq, IDS.screen, IDS.disable, IDS.decline];
