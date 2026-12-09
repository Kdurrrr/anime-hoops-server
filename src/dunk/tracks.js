// Turning a technique's keys (dunk/techniques.js) into where the ball is, frame by frame.
//
// The keys live in the athlete's body frame (shoulder centre, torso forward / right / up, in arm
// lengths, mirrored to the ball hand), so a spinning athlete carries the whole motion round with them
// and every body gets its own size of windmill. Each frame the keys are placed in the world from
// where the body is NOW; the path starts where the ball was when the dunk was decided and ends at
// the pre-slam point over the rim (fixed in the world). A smooth Hermite curve runs through them,
// timed by the wind-up.
//
// Camera: the view is top-down with height drawn as a vertical shift, so an arm circle in a vertical
// plane that runs straight up/down the screen collapses into a line. Circles are swung a little out
// to the side in that case so they read.
import { fwd, rgt } from '../mathx.js';
import { DUNKS } from './techniques.js';

// world position of a body-frame point (f, r, u in arm lengths; r toward the ball hand `s`)
export function bodyToWorld(p, s, f, r, u, cam = 0) {
  const J = p.J, d = p.d, a = (d.upperArm + d.foreArm) * 0.99;
  const F = fwd(p.torsoAng), R = rgt(p.torsoAng);
  const rr = r * (1 + cam);
  return { x: J.shC.x + (F.x * f + R.x * rr * s) * a, y: J.shC.y + (F.y * f + R.y * rr * s) * a, z: J.shC.z + u * a };
}
// and back (to remember where the ball was, in the body frame)
export function worldToBody(p, s, q) {
  const J = p.J, d = p.d, a = (d.upperArm + d.foreArm) * 0.99;
  const F = fwd(p.torsoAng), R = rgt(p.torsoAng), dx = q.x - J.shC.x, dy = q.y - J.shC.y;
  return { f: (dx * F.x + dy * F.y) / a, r: ((dx * R.x + dy * R.y) / a) * s, u: (q.z - J.shC.z) / a };
}

// how much an arm circle needs swinging out to read on screen: torso facing up/down the screen
const camTilt = (p) => Math.abs(Math.sin(p.torsoAng)) * 0.6;

// the whole path right now: [{t, pos, grip, who}] from the start to the pre-slam point
export function trackPoints(p, plan) {
  const D = DUNKS[plan.tech], s = plan.hand, tilt = D.circle ? camTilt(p) : 0;
  // (a rotation added to it: tucked through the turn, the move as it comes round, a bit more compact)
  const sf = plan.spinShare || 0, k = sf ? 0.85 : 1;
  const pts = [{ t: 0, pos: bodyToWorld(p, s, plan.start.f, plan.start.r, plan.start.u), grip: plan.startGrip || 'two', who: 'b' }];
  // (and the ball stays tucked through the first part of the turn: the move happens as it comes round)
  const lead = plan.lead || 0, remap = (t) => { const r = sf ? sf + (1 - sf) * t : t; return lead + (1 - lead) * r; };
  if (sf && !plan.direct) pts.push({ t: sf * 0.6, pos: bodyToWorld(p, s, 0.4, 0, -0.1), grip: 'two', who: 'b' }, { t: sf * 0.95, pos: bodyToWorld(p, s, 0.42, 0.05, -0.05), grip: 'two', who: 'b' });
  // (joining a circle part-way: the remaining keys spread over the wind-up from the first key's time)
  const kf = plan.keyFrom || 0, keys = D.keys.slice(kf), a0 = keys[0]?.[0] ?? 0, c0 = D.keys[0]?.[0] ?? 0;
  const join = (at) => (kf ? c0 + ((at - a0) / Math.max(1e-3, 1 - a0)) * (1 - c0) : at);
  if (!plan.direct) for (const [at, f, r, u, grip, who] of keys) pts.push({ t: remap(join(at)), pos: bodyToWorld(p, s, f * k, r * k, u * k, tilt * Math.min(1, Math.abs(r) * 2)), grip, who });
  pts.push({ t: 1, pos: { ...plan.pre }, grip: D.hands === 2 ? 'two' : 'palm', who: D.hands === 2 ? 'b' : D.swap ? 'o' : 's' });
  return pts;
}

// Hermite through the points (tangents from the neighbours, per unit time) at wind-up progress u
export function trackAt(p, plan, u) {
  const P = trackPoints(p, plan), n = P.length;
  let i = 0;
  while (i < n - 2 && u > P[i + 1].t) i++;
  const A = P[i], B = P[i + 1], dt = Math.max(1e-3, B.t - A.t), k = Math.max(0, Math.min(1, (u - A.t) / dt));
  const tan = (j) => {
    // (the start leaves the way the ball was already moving: a re-plan or the rise flows straight on)
    if (j === 0 && plan.startVel) { const T = plan.windDur || 0.3; return { x: plan.startVel.x * T, y: plan.startVel.y * T, z: plan.startVel.z * T }; }
    const a = P[Math.max(0, j - 1)], b = P[Math.min(n - 1, j + 1)], dtt = Math.max(1e-3, b.t - a.t);
    // (the last point comes in from above/behind, heading down at the rim)
    return { x: (b.pos.x - a.pos.x) / dtt, y: (b.pos.y - a.pos.y) / dtt, z: (b.pos.z - a.pos.z) / dtt * (j === n - 1 ? 0.3 : 1) };
  };
  const mA = tan(i), mB = tan(i + 1);
  const k2 = k * k, k3 = k2 * k, h00 = 2 * k3 - 3 * k2 + 1, h10 = k3 - 2 * k2 + k, h01 = -2 * k3 + 3 * k2, h11 = k3 - k2;
  const pos = {};
  for (const c of ['x', 'y', 'z']) pos[c] = h00 * A.pos[c] + h10 * dt * mA[c] + h01 * B.pos[c] + h11 * dt * mB[c];
  // who holds it on this stretch: a transfer ('b') is both hands; after it, the other hand
  return { pos, grip: B.grip, who: B.who, seg: i };
}

// The pull the hand(s) must hold the ball with along the planned path (in g, relative to the body,
// which is in free fall with it): sampled with the body frozen where it is now (+ the spin's own
// centripetal pull for a rotating dunk). Used to choose palm vs cuffed grip, or to decide it can't.
export function trackDemand(p, plan, dur) {
  let peak = 0, peakOne = 0;
  // (sampled every ~35 ms: what a hand actually feels, not the curve's instantaneous kinks)
  const N = Math.max(8, Math.min(30, Math.round(dur / 0.035))), h = 1 / N, G = 32.17;
  const pos = (u) => trackAt(p, plan, Math.max(0, Math.min(1, u))).pos;
  for (let i = 1; i < N; i++) {
    const u = i * h, a = pos(u - h), b = pos(u), c = pos(u + h), T = (h * dur) ** 2;
    const acc = Math.hypot(a.x - 2 * b.x + c.x, a.y - 2 * b.y + c.y, a.z - 2 * b.z + c.z) / T;
    const spin = plan.rot ? (p.d.spinRate ** 2) * Math.hypot(b.x - p.J.shC.x, b.y - p.J.shC.y) : 0;
    const g = (acc + spin) / G;
    peak = Math.max(peak, g);
    if (trackAt(p, plan, u).who !== 'b') peakOne = Math.max(peakOne, g);
  }
  return { peak, one: peakOne };
}

// how hard one hand can hold it (g): a palm (hand size, strength, handle), a cuff (wrist curled round
// it, pinned against the forearm) a lot more; two hands effectively anything a dunk does
// (`skill`: how practised they are at this dunk - a practised dunker knows how to pin the ball)
export function gripCap(d, kind, skill = 0.6) {
  const palm = (12 + 40 * Math.max(0, d.dunk.palm)) * (0.85 + 0.3 * skill);
  if (kind === 'two') return 120;
  if (kind === 'cuff') return palm * 1.5;
  return palm;
}
