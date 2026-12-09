// play/view/poses.js - the visual poses of ordinary basketball (A8; directive 07 §8.6, §12.6, §29.1-29.2), built on
// anim/pose.js (definePose). All VISUAL: a render-time proxy, the real joints never move, so a pose can't steal, block
// or catch anything (anim.md §2). The held ball follows the posed hand that holds it, which is how the ball stays in
// the right hand through a crossover, a shot and a dunk (§29.2).
//
// Pose names (prefix 'play.'), opts in brackets:
//   play.burst      the evasive dribble: body shift, foot plant, the ball changing sides  [dir, side, kind: cross |
//                   back | fwd | side]
//   play.shotPrep   the shot's gather: a dip, the ball rising to the set point               [side]
//   play.pumpFake   the fake: the SAME frames as play.shotPrep until FAKE_TOP, then the ball comes back down   [side]
//   play.release    the release and follow-through (gooseneck), the ball leaving the shooting hand          [side]
//   play.fade       the fadeaway: lean away from the rim, the ball high                     [dir (drift), side]
//   play.layup      one hand up to the rim, knee drive                                       [side]
//   play.dunk       gather / rise (ball cocked over the head) / finish (hammered down)       [side, stage]
//   play.contest    both arms high (a block jump)
//   play.swat       the blocker's arm through the contact point                               [at, side]
//   play.secure     the ball pulled in to the chest (a steal, a catch in traffic)
//   play.request    one arm straight up, a small wave (asking for the ball)                  [side]
//   play.catch      both hands out at the chest                                               [dir]
//   play.pass       a two-hand push toward the receiver                                       [dir]
import { definePose, H, F, rel, aimAngle } from '../../anim/pose.js';
import { clamp, lerp, smooth } from '../../anim/util.js';

const sideOpt = (p, o) => (o?.side === -1 || o?.side === 1 ? o.side : p.d?.hand === -1 ? -1 : 1);

// the shot's gather curve, shared by play.shotPrep and play.pumpFake so their first frames are identical
export const SHOT_RISE = 0.22;          // s from the chest to the set point
export const FAKE_TOP = 0.16;           // s: where the fake stops matching the shot and comes back down
function shotFrame(P, s, k, dip) {
  // k 0: the ball at the chest; 1: at the set point over the forehead
  P.crouch = 0.3 + dip * 0.35 - k * 0.15; P.lf = 0.05; P.lr = 0; P.nod = 0.12 - k * 0.1;
  H(P, s, lerp(0.55, 0.5, k), s * lerp(0.2, 0.12, k), lerp(-0.7, 0.95, k), 1, 3);
  H(P, -s, lerp(0.5, 0.42, k), -s * lerp(0.05, 0.02, k), lerp(-0.8, 0.8, k), 1, 1);
}
const dipOf = (t) => Math.sin(clamp(t / SHOT_RISE, 0, 1) * Math.PI);

definePose('play.shotPrep', { in: 0.05, out: 0.08, dur: 0.4, at(p, u, t, o, P) {
  const s = sideOpt(p, o);
  shotFrame(P, s, smooth(t / SHOT_RISE), dipOf(t));
} });
definePose('play.pumpFake', { in: 0.05, out: 0.12, dur: 0.4, at(p, u, t0, o, P) {
  // o.skip: seconds the shot's prep already showed (a shoot run turned into a fake): carry on from there
  const s = sideOpt(p, o), t = t0 + (o?.skip || 0);
  if (t <= FAKE_TOP) { shotFrame(P, s, smooth(t / SHOT_RISE), dipOf(t)); return; }
  // past the top of the fake: the ball comes back to the chest, the knees stay loaded (the rooted stance)
  const k0 = smooth(FAKE_TOP / SHOT_RISE), back = smooth((t - FAKE_TOP) / 0.14);
  shotFrame(P, s, k0 * (1 - back), dipOf(FAKE_TOP) * (1 - back) + 0.4 * back);
} });
definePose('play.release', { in: 0.03, out: 0.18, dur: 0.6, at(p, u, t, o, P) {
  const s = sideOpt(p, o), k = smooth(t / 0.08);
  P.crouch = 0.08; P.lf = -0.08; P.lr = 0; P.nod = 0;
  H(P, s, lerp(0.5, 0.75, k), s * 0.12, lerp(0.95, 2.05, k), 1, 3);
  H(P, -s, lerp(0.42, 0.55, k), -s * lerp(0.02, 0.28, k), lerp(0.8, 1.5, k), 1, 3);
  P.wrist[s > 0 ? 1 : 0] = k; P.wrist[s > 0 ? 0 : 1] = 0.4 * k;
} });
definePose('play.fade', { in: 0.06, out: 0.2, dur: 0.7, at(p, u, t, o, P) {
  const s = sideOpt(p, o), a = rel(p, aimAngle(p, o)), k = smooth(t / 0.12);
  // lean toward the drift (away from the rim), chest still on the rim, the ball high and back
  P.crouch = 0.12; P.lf = a.f * 0.75 * k; P.lr = a.r * 0.75 * k; P.nod = -0.05; P.twist = -a.r * 0.25 * k;
  H(P, s, 0.55, s * 0.15, 2.0, 1, 3); H(P, -s, 0.45, -s * 0.3, 1.45, 1, 3);
  F(P, s, -a.f * 0.2, s * 0.35 - a.r * 0.2, 0.6);                    // a trailing leg
  P.wrist[s > 0 ? 1 : 0] = smooth((t - 0.1) / 0.1);
} });
definePose('play.layup', { in: 0.05, out: 0.16, dur: 0.6, at(p, u, t, o, P) {
  const s = sideOpt(p, o), k = smooth(t / 0.16);
  P.crouch = 0.15; P.lf = 0.3 * k; P.lr = 0; P.nod = -0.1 * k;
  H(P, s, lerp(0.6, 0.95, k), s * 0.2, lerp(-0.3, 2.2, k), 1, 3);
  H(P, -s, 0.45, -s * 0.55, lerp(-0.6, 0.4, k), 1, 1);
  F(P, -s, 0.55 * k, -s * 0.3, k);                                   // the knee drive
} });
definePose('play.dunk', { in: 0.05, out: 0.14, dur: 0.5, at(p, u, t, o, P) {
  const s = sideOpt(p, o), st = o?.stage || 'rise';
  if (st === 'gather') {
    P.crouch = 0.8; P.lf = 0.35; P.nod = 0.2; P.wide = 0.15;
    H(P, s, 0.65, s * 0.25, -0.9, 1, 2); H(P, -s, 0.6, -s * 0.1, -1.0, 1, 2);
    return;
  }
  if (st === 'rise') {
    const k = smooth(t / 0.14);
    P.crouch = 0.05; P.lf = 0.1; P.nod = -0.15 * k;
    H(P, s, lerp(0.6, -0.15, k), s * 0.3, lerp(-0.6, 2.35, k), 1, 3);   // cocked back over the head
    H(P, -s, 0.55, -s * 0.5, lerp(-0.6, 1.0, k), 1, 1);
    F(P, -s, 0.4 * k, -s * 0.3, k);
    return;
  }
  const k = smooth(t / 0.07);                                             // finish: hammered through the rim
  P.crouch = 0.1; P.lf = 0.35 * k; P.nod = 0.2 * k;
  H(P, s, lerp(-0.15, 1.05, k), s * 0.15, lerp(2.35, 1.45, k), 1, 3);
  H(P, -s, 0.4, -s * 0.6, 0.6, 1, 1);
} });
definePose('play.contest', { in: 0.05, out: 0.15, dur: 0.6, at(p, u, t, o, P) {
  const k = smooth(t / 0.1);
  P.crouch = 0.1; P.lf = 0.05; P.nod = -0.1;
  for (const s of [-1, 1]) H(P, s, lerp(0.4, 0.3, k), s * lerp(0.5, 0.32, k), lerp(0.2, 2.35, k), 1, 3);
} });
definePose('play.swat', { in: 0.02, out: 0.2, dur: 0.35, at(p, u, t, o, P) {
  const s = o?.side === -1 || o?.side === 1 ? o.side : 1, a = rel(p, aimAngle(p, o)), k = smooth(t / 0.06), thru = smooth((t - 0.06) / 0.15);
  P.crouch = 0.1; P.lf = a.f * 0.25 * k; P.lr = a.r * 0.25 * k; P.twist = s * 0.3 * k;
  H(P, s, a.f * (1.1 + 0.3 * thru), a.r * (1.1 + 0.3 * thru), lerp(2.3, 1.3, thru), 1, 3);
  H(P, -s, 0.25, -s * 0.45, 1.8, 1, 3);
} });
definePose('play.secure', { in: 0.04, out: 0.16, dur: 0.25, at(p, u, t, o, P) {
  P.crouch = 0.55; P.lf = 0.15; P.nod = 0.15;
  for (const s of [-1, 1]) H(P, s, 0.55, s * 0.12, -0.9, 1, 2);
} });
definePose('play.request', { in: 0.08, out: 0.16, dur: 1.2, at(p, u, t, o, P) {
  const s = sideOpt(p, o), w = Math.sin(t * 11) * 0.12;
  P.crouch = 0.15; P.nod = -0.05;
  H(P, s, 0.15, s * (0.35 + w), 2.35, 1, 3);
  H(P, -s, 0.35, -s * 0.75, -1.1, 1, 1);
} });
definePose('play.catch', { in: 0.03, out: 0.14, dur: 0.18, at(p, u, t, o, P) {
  const a = rel(p, aimAngle(p, o));
  P.crouch = 0.4; P.lf = 0.1;
  for (const s of [-1, 1]) H(P, s, 0.85 * Math.max(0.4, a.f), s * 0.25 + a.r * 0.3, -0.25, 1, 2);
} });
definePose('play.pass', { in: 0.03, out: 0.16, dur: 0.22, at(p, u, t, o, P) {
  const a = rel(p, aimAngle(p, o)), k = Math.sin(Math.min(1, t / 0.1) * Math.PI / 2);
  P.crouch = 0.35; P.lf = a.f * 0.3 * k; P.lr = a.r * 0.3 * k;
  for (const s of [-1, 1]) H(P, s, a.f * (0.5 + 0.75 * k), a.r * (0.5 + 0.75 * k) + s * 0.2 * (1 - k), -0.45, 1, 2);
} });

// the evasive dribble (§8.6): pronounced body shift, a fast foot plant, the ball clearly moving between sides
definePose('play.burst', { in: 0.03, out: 0.14, dur: 0.45, at(p, u, t, o, P) {
  const s = sideOpt(p, o), a = rel(p, aimAngle(p, o)), kind = o?.kind || 'fwd';
  const go = Math.min(1, t / 0.06), settle = 1 - 0.45 * smooth((u - 0.5) / 0.5);
  P.crouch = 0.78; P.lf = a.f * 0.85 * go * settle; P.lr = a.r * 0.85 * go * settle; P.nod = 0.18;
  P.twist = (a.r >= 0 ? 0.38 : -0.38) * go; P.wide = 0.22;
  const out = a.r >= 0 ? -1 : 1;                                      // the plant: wide, opposite the new direction
  F(P, out, -a.f * 0.85, -a.r * 0.85 + out * 0.5, go * (1 - 0.6 * smooth((u - 0.6) / 0.4)));
  const x = smooth(t / 0.2);
  if (kind === 'cross') {                                             // the ball crosses in front, low
    H(P, s, lerp(0.55, 0.7, x), lerp(s * 0.85, -s * 0.75, x), -2.2 + Math.sin(x * Math.PI) * 0.4, 1, 2);
    H(P, -s, -0.3, -s * 0.95, -1.15, 1, 1);
  } else if (kind === 'back') {                                       // pulled back to the hip
    H(P, s, lerp(0.5, -0.4, x), s * 0.85, -2.0, 1, 2);
    H(P, -s, 0.75, -s * 0.5, -0.8, 1, 1);                             // the off arm up, protecting
  } else if (kind === 'side') {                                       // pushed wide on its own side
    H(P, s, lerp(0.5, 0.35, x), s * lerp(0.85, 1.15, x), -2.15, 1, 2);
    H(P, -s, 0.7, -s * 0.45, -0.9, 1, 1);
  } else {                                                            // pushed out ahead, low
    H(P, s, lerp(0.5, 0.95, x), s * lerp(0.85, 0.4, x), -2.3, 1, 2);
    H(P, -s, 0.6, -s * 0.6, -0.95, 1, 1);
  }
} });

export const POSES = Object.freeze(['play.burst', 'play.shotPrep', 'play.pumpFake', 'play.release', 'play.fade', 'play.layup', 'play.dunk', 'play.contest', 'play.swat', 'play.secure', 'play.request', 'play.catch', 'play.pass']);
