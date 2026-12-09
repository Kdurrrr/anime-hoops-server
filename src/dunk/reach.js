// Can this athlete dunk from here, physically? No rating decides it: the body's actual flight (or the
// flight a planned takeoff would produce) is stepped forward, and at every moment we work out the
// highest the palm can be directly over the rim from where the shoulder actually is (arm length is
// arm length: no stretching, no extra lift). Where that clears the height a dunk needs (ball over
// the rim + the hand on it) is the DUNK WINDOW.
import { G } from '../mathx.js';
import { RIM_Z } from '../config.js';
import { CAL } from '../shoot/calibration.js';
const RIM_R_ = 0.75;     // (ring radius, ft: hoop.js RIM_R)
// run-up speed a one-foot takeoff can still turn into lift (ft/s): beyond it the plant can't take more
export const RUNUP_MAX = 14;

// height the hand must reach for a technique (one hand on top of the ball vs two at its sides)
export function needHeight(hands) {
  const D = CAL.dunk;
  return RIM_Z + D.ballOver + (hands === 2 ? D.twoHandOver : D.handOver);
}

// Flight of the body from a state { x, y, z, vx, vy, vz } until it lands (sampled)
export function flight(st, dt = 1 / 60, tMax = 1.6) {
  const out = [];
  let x = st.x, y = st.y, z = st.z, vz = st.vz;
  for (let t = 0; t <= tMax; t += dt) {
    out.push({ t, x, y, z, vz });
    x += st.vx * dt; y += st.vy * dt; vz -= G * dt; z += vz * dt;
    if (z < 0 && vz < 0) break;
  }
  return out;
}

// The dunk window from a body state. hoop: target; hands: 1 or 2.
// Returns { ok, margin (ft over the need at best), t0, t1, tBest, maxPalm, need, slam, samples }
// ready: seconds from the start of this flight before the hand(s) can have the ball up there
// (default: from the ball's current spot; a planned takeoff swings it up during the rise)
export function dunkWindow(p, hoop, st, hands = 1, { reverse = false, ready = null } = {}) {
  // reach envelope: the arm sweeps a sphere from the shoulder, and overhead the shoulder blade lifts
  // (vertical semi-axis = arm + shrug), which is why standing reach is more than shoulder + arm
  const d = p.d, arm = (d.upperArm + d.foreArm) * 0.99, armUp = arm + d.shrug;
  const shZ = d.shoulderZ + 0.04;                  // (the body stretches tall in the air)
  const need = needHeight(hands);
  const fl = flight(st);
  const tReady = ready ?? handReady(p, hoop);
  // the approach direction (from where the flight starts): a forward dunk happens on this side of the rim
  const a0x = hoop.x - st.x, a0y = hoop.y - st.y, a0l = Math.hypot(a0x, a0y) || 1;
  let best = null, peak = null, t0 = null, t1 = null;
  const samples = [];
  for (const s of fl) {
    // the shoulder carries a little forward of the hips toward the rim
    const ux = hoop.x - s.x, uy = hoop.y - s.y, ul = Math.hypot(ux, uy) || 1e-3;
    const shx = s.x + (ux / ul) * 0.15, shy = s.y + (uy / ul) * 0.15, shz = s.z + shZ;
    // the ball goes down over the near half of the ring: the hand reaches for that spot
    const sx = hoop.x - (ux / ul) * 0.12, sy = hoop.y - (uy / ul) * 0.12;
    const hd = Math.hypot(sx - shx, sy - shy);
    const maxPalm = hd < arm ? shz + armUp * Math.sqrt(1 - (hd / arm) ** 2) : -Infinity;
    let m = maxPalm - need;
    // the body can't be under the ring: the ball has to come up OUTSIDE the iron and over it, and a
    // head up at rim level would hit it. (A reverse goes up past the rim and dunks behind the head.)
    const dc = ul, headHigh = s.z + d.H > RIM_Z - 0.35;
    const minDc = reverse ? 0 : headHigh ? RIM_R_ + 0.35 : 0.55;
    if (dc < minDc) m = Math.min(m, -0.01 - (minDc - dc));
    // (and not once the body has flown past the rim: then it's a reverse, or nothing)
    const front = ((hoop.x - s.x) * a0x + (hoop.y - s.y) * a0y) / a0l;
    if (!reverse && front < 0.3) m = Math.min(m, -0.01 + (front - 0.3));
    // (the hand can't be up there before it has had time to carry the ball up)
    if (s.t < tReady) m = Math.min(m, -0.01 - (tReady - s.t) * 2);
    // where they'd choose to be: the hand reaching up-forward, the chest below the front rim
    const q = m - (reverse ? 0 : 0.45 * Math.max(0, 1.25 - dc));
    samples.push({ t: s.t, x: s.x, y: s.y, z: s.z, maxPalm, ok: m >= 0, m, q });
    if (m >= 0) { if (t0 == null) t0 = s.t; t1 = s.t; }
    if (!best || q > best.q) best = { m, q, t: s.t, maxPalm, s };
    if (!peak || m > peak.m) peak = { m };
  }
  // (a window that's only open for an instant is a gamble: the plan prefers a wide one)
  const width = t0 == null ? 0 : t1 - t0, score = best.q - 4 * Math.max(0, 0.12 - width);
  return { ok: best.m >= 0, margin: best.m, score, width, peak: peak.m, t0, t1, tBest: best.t, maxPalm: best.maxPalm, need, samples, land: fl[fl.length - 1]?.t ?? 0 };
}

// how soon the ball can be up over the rim from where it is now. The body carries the ball up with
// it, so what matters is the arm's own travel: from where the ball is relative to the shoulders to
// overhead, reaching toward the rim. A dunker's arm swing moves the ball at ~25 ft/s (quicker for
// a quick wind-up), plus a moment to get the hand on top of it.
export function handReady(p, hoop) {
  const b = p.ball, J = p.J; if (!b || !J?.shC) return 0;
  const d = p.d, ux = hoop.x - J.shC.x, uy = hoop.y - J.shC.y, ul = Math.hypot(ux, uy) || 1;
  const arm = (d.upperArm + d.foreArm) * 0.99;
  const top = { x: J.shC.x + (ux / ul) * arm * 0.35, y: J.shC.y + (uy / ul) * arm * 0.35, z: J.shC.z + (arm + d.shrug) * 0.9 };
  const dist = Math.hypot(top.x - b.x, top.y - b.y, top.z - b.z);
  return 0.03 + (dist / 25) * (d.dunk?.windUp || 1);
}
const PLANNED_READY = 0.2;      // (a planned takeoff: the ball swings up overhead during the rise)

// The highest this body could possibly get a palm, from this approach speed (best jump, directly
// under the reach point): a quick physical ceiling, used to rule out hopeless dunk attempts.
export function dunkCeiling(p, sp) {
  const d = p.d, vz = Math.max(d.shot.jumpOne + d.shot.convert * Math.min(sp, 1.1 * d.runSpeed, RUNUP_MAX), d.jumpVel * 1.04);
  return d.shoulderZ + 0.04 + (d.upperArm + d.foreArm) * 0.99 + d.shrug + (vz * vz) / (2 * G);
}

// the state right now (in the air or standing)
export const bodyState = (p) => ({ x: p.pos.x, y: p.pos.y, z: p.z, vx: p.vel.x, vy: p.vel.y, vz: p.vz });

// A planned takeoff from where the athlete is going: one-foot running (keeps more momentum, run
// speed adds lift) or two-foot (more vertical, re-gathered).
export function plannedTakeoff(p, hoop, { feet = 'one', steps = 1.5 } = {}) {
  const d = p.d, sp = Math.hypot(p.vel.x, p.vel.y);
  const T = sp > 0.5 ? { x: p.vel.x / sp, y: p.vel.y / sp } : (() => { const ux = hoop.x - p.pos.x, uy = hoop.y - p.pos.y, l = Math.hypot(ux, uy) || 1; return { x: ux / l, y: uy / l }; })();
  const stepT = p.gaitS?.on && p.gaitS.cycleT ? p.gaitS.cycleT / 2 : 0.27;
  if (feet === 'one') {
    // (+ the plant itself: the body keeps moving through the brief load before it leaves the floor)
    const travel = sp * stepT * steps + sp * 0.055;
    const vz = d.shot.jumpOne + d.shot.convert * Math.min(sp, 1.1 * d.runSpeed, RUNUP_MAX);
    return { x: p.pos.x + T.x * travel, y: p.pos.y + T.y * travel, z: 0, vx: p.vel.x * 0.62, vy: p.vel.y * 0.62, vz };
  }
  // two feet: (strides,) a hop into a jump stop, the re-gather, then up - drifting in toward the rim
  const travel = sp * stepT * steps + (sp > 2.5 ? 0.28 * sp : 0);
  const x = p.pos.x + T.x * travel, y = p.pos.y + T.y * travel;
  const ux = hoop.x - x, uy = hoop.y - y, dR = Math.hypot(ux, uy) || 1, vz = d.jumpVel * 1.04;
  const carry = sp > 2.5 ? 0.4 * 0.7 * sp : 0, along = carry * ((T.x * ux + T.y * uy) / dR);
  const push = twoFootPush(dR, vz, along);
  return { x, y, z: 0, vx: T.x * carry + (ux / dR) * push, vy: T.y * carry + (uy / dR) * push, vz };
}
// a two-foot jump drifts in so the top of it is just in front of the rim (the hand goes up and over,
// the head stays clear of the iron); the legs only add what the carried momentum doesn't already give
export function twoFootPush(dR, vz, along = 0) {
  const want = Math.max(0, Math.min(6, (dR - 1.35) / (vz / G)));
  return Math.max(0, Math.min(5.5, want - along));
}

// Where along the run-up the takeoff should be: the planted foot that puts the hand over the front of
// the ring near the top of the flight. Searched in fractions of a stride from here (0 = take off now).
export { PLANNED_READY };
export function bestTakeoff(p, hoop, hands = 1) {
  let best = { s: 0, score: -Infinity };
  for (let s = 0; s <= 1.61; s += 0.1) {
    const w = dunkWindow(p, hoop, plannedTakeoff(p, hoop, { feet: 'one', steps: s }), hands, { ready: PLANNED_READY * (p.d.dunk?.windUp || 1) });
    if (w.score > best.score) best = { s, score: w.score, margin: w.margin };
  }
  return best;
}

// When a dunk that needs `need` seconds of wind-up could go down: the best moment (front of the rim,
// most height to spare) at or after that, still inside the window. null: it can't.
export function slamTiming(win, need) {
  let best = null;
  for (const s of win.samples) if (s.t >= need && s.ok && (!best || s.q > best.q)) best = s;
  return best ? { t: best.t, m: best.m } : null;
}
