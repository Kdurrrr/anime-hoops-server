// anim/ragdoll.js - the procedural top-down ragdoll POSE (A08, directive 09 §23.5; docs/anime/play-dunk-impact.md §6).
//
// Presentation only: a VISUAL pose (pose.js render proxy; the real joints never move) driven by nothing but the sim's
// ragdoll state (play/ragdoll.js ragdollView: its phase, the progress inside it, the push direction, the tier and the
// seed). The sim never reads anything here. Not the upright sprite turned 90 degrees: each phase is its own body -
//   hit     whiplash: the hips go with the push, the head snaps back, the arms are left behind toward the blast
//   air     thrown (medium and up): the body lifted off its floor shadow (pose lift: the shadow stays down, the gap
//           reads as height from above), laid back along the push, limbs flung wide, rolling (yaw) for the big tiers
//   ground  the floor contact: a small bounce, the hips hit the floor (drop), arms splayed
//   slide   flat on the floor, dragged along the push: arms and legs trailing toward the source, the roll slowing
//   settle  lying still, a breath, the limbs coming in
//   getup   hands pushing off the floor, the hips coming up, the roll unwinding to the facing
// A light hit is a stumble on the feet (no air, no floor): a lean with the push, arms out for balance, a catch step.
// The seed picks the roll side, the limb splay and a little asymmetry, so the same impact looks the same everywhere.
//
//   tickRagdolls(athletes)    index.js calls it every frame after the pose clocks: starts the 'ragdoll' pose on anyone
//                             the sim has ragdolled, lets it blend out when the state ends (or was ended early)
//   clearRagdolls()           a new game
import { definePose, pose, currentPose, H, F, rel } from './pose.js';
import { clamp, smooth, wrapAng } from './util.js';
import { ragdollView } from '../play/ragdoll.js';

// per tier: peak lift off the shadow (ft), whole turns of roll, how far the body lies back (lean, ft x kH), hips drop
const LOOK = {
  light: { lift: 0, roll: 0, lie: 0.55, drop: 0 },
  medium: { lift: 0.8, roll: 0.25, lie: 1.05, drop: 1.6 },
  heavy: { lift: 1.6, roll: 0.5, lie: 1.25, drop: 1.85 },
  ultimate: { lift: 2.8, roll: 1.0, lie: 1.35, drop: 1.9 },
};
// a few stable numbers 0..1 from the seed
function rnd(seed, k) {
  let h = (seed ^ Math.imul(k + 1, 0x9e3779b1)) >>> 0;
  h = Math.imul(h ^ (h >>> 15), 0x2c1b3c6d) >>> 0; h = Math.imul(h ^ (h >>> 12), 0x297a2d39) >>> 0;
  return ((h ^ (h >>> 15)) >>> 0) / 4294967296;
}
const ph = (v, name) => v.phases.find((x) => x[0] === name);
// 0..1 through the span from the start of phase a to the end of phase b
function span(v, a, b) { const A = ph(v, a), B = ph(v, b); const d = B[2] - A[1]; return d > 1e-6 ? clamp((v.t - A[1]) / d, 0, 1) : 1; }

definePose('ragdoll', { in: 0.03, out: 0.18, dur: Infinity, at(p, u, t, o, P) {
  const v = ragdollView(p);
  if (!v) return;                                         // ended: the run blends out from the neutral body
  const L = LOOK[v.tier] || LOOK.light, sd = v.seed >>> 0;
  const ang = v.dir && (v.dir.x || v.dir.y) ? Math.atan2(v.dir.y, v.dir.x) : (p.bodyFacing ?? p.facing ?? 0) + Math.PI;
  const a = rel(p, ang), af = a.f, ar = a.r;               // the push, in the body frame (forward / right)
  const side = rnd(sd, 1) < 0.5 ? -1 : 1, splay = 0.85 + rnd(sd, 2) * 0.35, asym = (rnd(sd, 3) - 0.5) * 0.5;
  const k = v.u;

  if (v.tier === 'light' || v.cosmetic) {
    // a stumble: lean with the push, a wobble that dies out, arms out for balance, one catch step
    const e = Math.exp(-v.t * 7), sw = Math.sin(v.t * 22) * e, hitK = v.phase === 'hit' ? smooth(k) : 1;
    const lean = L.lie * hitK * (0.6 + 0.4 * e);
    P.crouch = 0.45; P.lf = af * lean + sw * 0.12; P.lr = ar * lean - sw * 0.12; P.nod = -0.15 * e; P.turn = sw * 0.4; P.wide = 0.25;
    for (const s of [-1, 1]) H(P, s, -af * 0.5 + 0.15, s * 1.35 * splay, 0.1 + (s === side ? sw : -sw) * 0.5, 1, 1);
    const out = ar >= 0 ? 1 : -1;
    F(P, out, af * 0.9 * hitK, ar * 0.9 * hitK + out * 0.45, hitK);
    return;
  }

  // the roll: eased out over air..slide, unwound during getup (spin is a yaw: wrapped, it is blended)
  const rollK = span(v, 'air', 'slide'), roll = side * L.roll * Math.PI * 2 * (1 - (1 - rollK) * (1 - rollK));
  const unwind = v.phase === 'getup' ? smooth(k) : 0;
  P.spin = wrapAng(roll) * (1 - unwind);
  const lie = L.lie, drop = L.drop;
  switch (v.phase) {
    case 'hit': {
      const e = smooth(k);
      P.crouch = 0.3; P.lf = af * 0.75 * e; P.lr = ar * 0.75 * e; P.nod = -0.4 * e; P.twist = side * 0.25 * e;
      for (const s of [-1, 1]) H(P, s, -af * 1.1 + 0.25, s * 1.1 * splay - ar * 0.4, 0.5 + 0.6 * e, 1, 1);
      F(P, -1, -af * 0.25, -0.5, 0.6); F(P, 1, -af * 0.25, 0.5, 0.6);
      break;
    }
    case 'air': {
      // thrown: lifted off the shadow (an arch over the phase), laid back along the push, limbs flung out
      const arc = 4 * k * (1 - k), fl = Math.sin(v.t * 19 + sd % 7) * 0.35;
      P.lift = L.lift * arc;
      P.crouch = 0.55; P.lf = af * lie; P.lr = ar * lie; P.nod = -0.5; P.twist = side * 0.35; P.turn = -side * 0.4;
      for (const s of [-1, 1]) H(P, s, -af * 0.9 + (s === side ? fl : -fl) * 0.4, s * 1.55 * splay + asym, 0.7 + (s === side ? fl : -fl), 1, 1);
      F(P, -1, -af * 1.1, -0.7 * splay, 0.9); F(P, 1, -af * 1.0 + asym, 0.75 * splay, 0.9);
      break;
    }
    case 'ground': {
      // the floor: the hips land (drop), a small bounce off it, arms splayed
      const bounce = Math.sin(k * Math.PI) * L.lift * 0.18;
      P.lift = bounce; P.drop = drop * smooth(k * 1.6); P.crouch = 0.8; P.lf = af * lie * 1.05; P.lr = ar * lie * 1.05; P.nod = -0.3 + 0.3 * k;
      for (const s of [-1, 1]) H(P, s, -af * 0.6, s * 1.6 * splay, -1.4 - 0.6 * k, 1, 1);
      F(P, -1, -af * 1.25, -0.65 * splay, 1); F(P, 1, -af * 1.2 + asym, 0.7 * splay, 1);
      break;
    }
    case 'slide': {
      // flat on the floor and dragged along the push: everything trails toward where it came from
      const drag = 1 - k;
      P.drop = drop; P.crouch = 0.9; P.lf = af * lie * 1.1; P.lr = ar * lie * 1.1; P.nod = 0.05; P.jit = 0.02 * drag;
      for (const s of [-1, 1]) H(P, s, -af * (0.9 + 0.5 * drag), s * (1.35 + 0.2 * drag) * splay, -2.1, 1, 2);
      F(P, -1, -af * 1.4, -0.75 * splay, 1); F(P, 1, -af * 1.35 + asym, 0.8 * splay, 1);
      break;
    }
    case 'settle': {
      // lying still: a breath, the limbs coming in a little
      const br = Math.sin(v.t * 5) * 0.03;
      P.drop = drop; P.crouch = 0.95; P.lf = af * lie * (1.05 - 0.15 * k) + br; P.lr = ar * lie * (1.05 - 0.15 * k); P.nod = 0.1;
      for (const s of [-1, 1]) H(P, s, -af * 0.7, s * (1.3 - 0.35 * k) * splay, -2.15, 1, 2);
      F(P, -1, -af * (1.3 - 0.4 * k), -0.7, 1); F(P, 1, -af * (1.25 - 0.4 * k), 0.7, 1);
      break;
    }
    default: {
      // getup: hands push off the floor, the hips come up, the body rights itself under the unwinding roll
      const e = smooth(k), down = 1 - e;
      P.drop = drop * down; P.crouch = 0.95 - 0.5 * e; P.lf = af * lie * 0.9 * down + 0.15 * e; P.lr = ar * lie * 0.9 * down; P.nod = 0.3 * down;
      for (const s of [-1, 1]) H(P, s, 0.35 - 0.2 * e, s * 0.65, -2.15 * down - 0.9 * e, 1 - 0.4 * e, 3);
      F(P, -1, -af * 0.6 * down, -0.5, down); F(P, 1, -af * 0.55 * down, 0.5, down);
    }
  }
} });

// ---------------------------------------------------------------- the driver (index.js frame hook)
const LIVE = new Map();          // athlete -> { rid, h }
export function tickRagdolls(athletes) {
  for (const p of athletes || []) {
    const v = ragdollView(p), L = LIVE.get(p);
    if (v) {
      if (!L || L.rid !== v.id || L.h.done || currentPose(p) !== 'ragdoll') LIVE.set(p, { rid: v.id, h: pose(p, 'ragdoll', Infinity, { rid: v.id }) });
    } else if (L) { if (!L.h.done) L.h.stop(); LIVE.delete(p); }
  }
  for (const [p, L] of LIVE) if (!athletes?.includes(p)) { if (!L.h.done) L.h.stop(true); LIVE.delete(p); }
}
export function clearRagdolls() { LIVE.clear(); }
export const ragdollPosing = (p) => LIVE.has(p);
