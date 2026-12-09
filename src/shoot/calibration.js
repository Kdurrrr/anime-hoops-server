// PROVISIONAL shooting calibration. Every number here is a placeholder until the official statistics
// index exists, and is tuned ONLY by measuring with the shot battery (devtest T.shotBattery). The
// shot itself is physical: these constants size the athlete's release error; gravity, the rim, the
// glass and the net decide make or miss.
//
// Anchors this calibration aims for (open, uncontested, stationary unless noted), chosen by the user:
//   baseline athlete (every rating 60): layup ~93%, 15 ft ~48%, 3pt ~38%
//   99 in the relevant ratings:         layup ~99%, open 3 ~88%
import { lerp } from '../athlete/curves.js';

export const S0 = 60 / 99;

// value at rating 0 / baseline 60 / 99 (skill is 0..1)
export const curve3 = (v, s) => (s <= S0 ? lerp(v[0], v[1], s / S0) : lerp(v[1], v[2], (s - S0) / (1 - S0)));

export const CAL = {
  // Base release error (1 sigma) by shot category:
  //   s    release speed (fraction of the ideal speed): long / short
  //   a    launch angle (degrees): arc too flat / too high
  //   side aim direction (degrees): left / right
  // (measured 2026-11-26 with T.shotBattery, 240 shots per point: close8 / set15+set15wing / set3+wing3;
  //  re-measured 2026-11-26 after the scoring check started following the moving ring - rattled-in
  //  shots no longer get wrongly thrown out - layup x1.17, close x1.14, mid x1.10 at rating 0/60; the 99
  //  anchors and the threes unchanged; then again after the seeded RNG was made unbiased (mulberry32):
//  close x1.08, layup x0.96)
  base: {
    // (finishes also have `place`: 1-sigma placement error at the rim, ft, per axis)
    layup: { s: [0.0674, 0.0264, 0.0174], a: [5.391, 2.639, 2.03], side: [4.605, 2.134, 1.45], place: [0.325, 0.148, 0.08] },   // ~55-60% / 93% / 99.5% (layup, wing, left, side drives)
    close: { s: [0.086, 0.031, 0.0128], a: [7.264, 3.632, 1.95], side: [5.078, 2.043, 0.881] },   // 32% / 65% / 94%
    mid: { s: [0.051, 0.0208, 0.0071], a: [5.06, 2.97, 1.3], side: [2.823, 1.275, 0.398] },         // 17% / 48% / 91%
    three: { s: [0.0356, 0.0136, 0.0049], a: [3.8, 2.3, 1.05], side: [1.988, 0.83, 0.256] },     //  6% / 38% / 91%
    deep: { s: [0.037, 0.0141, 0.0053], a: [3.85, 2.3, 1.08], side: [2.0, 0.84, 0.27] },
  },
  closeMax: 9,          // horizontal ft: up to here a jumper is a "close" shot
  deepFrom: 27,         // beyond here a three is "deep"
  three: { r: 23.75, cornerY: 22 },

  // ---- situational factors (each one named in the shot record) ----
  // beyond `from` of the athlete's comfortable range the push gets harder to control and tends short
  range: { from: 0.8, k: 6, short: 0.02 },
  // body motion along / across the shot line at release, per ft/s, scaled by (1 - compensation)
  motion: { along: 0.0016, alongBias: 0.0022, lat: 0.07, latBias: 0.05 },
  turn: 0.35,           // side degrees per rad/s of torso rotation at release
  balance: 1.6,         // sigma x (1 + k * instability)
  timing: { a: 6, s: 0.03 },    // per second the release is away from the athlete's preferred moment
  rush: 0.8,            // sigma x (1 + k * fraction of the gather that was skipped)
  weak: 0.9,            // weak-hand sigma add at weakHand 0 (scaled down as weak hand improves)
  air: 1.12,            // a release from an unplanned jump (already airborne)

  // inherent difficulty of a technique for EVERY athlete (the athlete's proficiency multiplies on
  // top): a reverse or a 360 is harder than a plain layup even for the best finisher
  techBase: { layup: 1, power: 0.95, fingerRoll: 1.1, scoop: 1.25, extend: 1.35, reverse: 1.55, euro: 1.15, hop: 1.1, spinLayup: 1.5, r360: 2.3, floater: 1.0, airLayup: 1.3 },
  wrongFoot: 1.0,       // (the athlete's wrongFoot capability scales a wrong-foot finish)
  reach: 0.35,          // finishing with the arm stretched beyond comfortable reach: sigma x (1 + k * over)

  // ---- dunks (PROVISIONAL) ----
  dunk: {
    ballOver: 0.3,        // the ball centre must get this far above the rim to be put down through it (ft)
    handOver: 0.16,       // a one-hand dunk: the palm sits on top/behind the ball
    twoHandOver: 0.26,    // two hands overhead can't stretch as high (square shoulders, no one-arm reach)
    margin: { oneHand: 0, twoHand: 0.12, standing: 0.05, dropIn: -0.05, reverse: 0.15, power: 0.2 },
    place: [0.32, 0.11, 0.035],   // placement error at the slam (ft, 1 sigma) by dunk skill 0 / 60 / 99
    techBase: { oneHand: 1, twoHand: 0.9, standing: 0.95, dropIn: 1.25, power: 1.0, extend: 1.4, reverse: 1.6 },
    thin: 3.0,            // placement error grows as the height margin runs out: x (1 + k * shortfall)
    slamDur: 0.07,        // the final push down through the ring (s)
    impactLb: [100, 380], // force on the ring from the hands, soft drop-in .. violent power slam
    autoMargin: 0.4,      // K alone (no jump): an easy dunk needs at least this much to happen on its own
  },

  // ---- trajectory choices (shape, not accuracy) ----
  layupLaunch: { glass: 50, direct: 58, fingerRoll: 64, scoop: 68, floater: 63, reverse: 58 },
  launch: { base: 52, perFt: -0.2, ref: 15, arc: 4, min: 42, max: 64, floater: 63 },
  aimDepth: 0.12,       // aim a touch past the rim centre (ft)
  spinHz: [1.6, 2.6, 3.4],   // backspin by touch (Hz)
};
