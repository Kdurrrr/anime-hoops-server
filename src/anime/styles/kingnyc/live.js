// KING OF NYC's Awakening, "KING OF NEW YORK", with the real player (live/index.js plays it on the athlete himself).
// (q14) The idea: THE A TRAIN UNDER THE PARK. Not the request-13 push-to-2.0 skeleton (no radial punch, no flat
// silhouette frame): a New York street iso on concrete. A subway grate lies under his feet; the train is coming, and
// you feel it before you see it. He sizes his man up - two between-the-legs, a jab that cracks the concrete - then
// the combo on a quickening beat (crossover, a held hesitation the crowd answers, the hard cross back), every plant a
// sneaker squeak, a skid in orange or blue and grit off the floor, while the rumble under the court grows and the
// light through the grate brightens. The climax is THE TRAIN: on the step-back landing the train passes under the
// grate - its lit windows sweep through the slots, the whole park blacks out and he is lit only from below in a
// strobe, the camera whipped along with it, phones flashing in the dark round the court. He holds the set point, eyes
// on his man. Then the tail lights go, the grit settles, he walks it back. Horizontal, not radial; lit from below,
// not from a pool; a crowd you hear and never see. Orange and blue (Knicks), navy, concrete grey, white.
// The six phases (3.0 s = awakening.hold; the beat grid: bounces 0.12 0.36, between-the-legs 0.56 0.86, the jab plant
// 0.70, the cross 1.06, the hesitation 1.30, the cross back 1.46/1.50, the step-back 1.74 -> 1.98, then the train):
//   ESTABLISHMENT 0 - 0.5    wide on him and his man ('pair:defender', z 0.8); a relaxed low dribble; the grate fades
//                            in under him, the park murmurs, a far rumble
//   ANTICIPATION  0.5 - 1.0  the size-up: between the legs, the jab (0.70: a down kick, concrete grit), back between
//                            the legs; the camera cuts in close ('crit') and stays low
//   ESCALATION    1.0 - 1.74 the combo on a quickening grid: the cross (side kick one way), the hesitation (he rises,
//                            the crowd's "ooh"), the cross back (the other way); hips lead, the shoulders follow; the
//                            rumble shakes the frame low and slow; the grate light climbs, the headlight is coming
//   CLIMAX        1.98       the step-back lands on the train: windows sweep through the grate, the park blacks out,
//                            a strobe from below, the camera whipped sideways, a deep rumble; the set point held
//   AFTERMATH     2.2 - 2.65 the roar, phone flashes round the dark court, the tail lights gone, the grit settles; the
//                            frame opens on him and his man; the title
//   RETURN        2.65 - 3.0 two steps back to his spot, a bounce, light and camera home
import { TAU, sat, hsh } from '../../live/kit.js';

const P = { core: '#ffffff', white: '#fbfbf7', hot: '#ffc27a', orange: '#f58426', deep: '#a8501a', blue: '#016bb6', sky: '#5fb0ee', navy: '#0b1f3a', gold: '#d9b44a', steel: '#2a2e36', steelHi: '#6a707a', concrete: '#9a958c', grit: '#5a564f', red: '#ff3b2a', bright: '#f58426', mid: '#f58426', dark: '#0a0d14', ink: '#05070c' };
const DUR = 3.0;
const B1 = 0.12, B2 = 0.36, BTL1 = 0.56, T_JAB = 0.70, BTL2 = 0.86, T_CROSS = 1.06, T_HES = 1.30, T_BACKF = 1.46, T_BACK = 1.50;
const T_PUSH = 1.74, T_LAND = 1.98, T_TRAIN = 1.99, T_TITLE = 2.26, T_HOME = 2.65;
const FLOOR = 0.4;
// the grate under him (ft, relative to his spot): long slots across the screen, ROW ft apart (a sidewalk grate seen
// from above: thin lit gaps between steel bars, not a fence)
const GX0 = -5.2, GX1 = 5.2, GY0 = -1.1, GY1 = 1.5, ROW = 0.29, NR = Math.round((GY1 - GY0) / ROW), STEP = 0.26;
// the train under it: moving +x (screen) at TV ft/s, three cars of six feet, three lit windows a car
const TV = 48, CAR = 6, CARS = 3, TLEN = CAR * CARS;
const trainS = (T, x) => (T - T_TRAIN) * TV - (x - GX0) + 2;                 // ft behind the train's head at x (< 0: not yet)
function lit(T, x) {
  const s = trainS(T, x); if (s < 0 || s > TLEN) return 0;
  const w = s % CAR; return (w > 0.6 && w < 1.8) || (w > 2.4 && w < 3.6) || (w > 4.2 && w < 5.4) ? 1 : 0.18;
}
// the rumble under the court (0..1): a far hum, growing through the combo, peaking under the train, gone after it
const rumble = (T) => (T < T_TRAIN ? 0.08 + 0.42 * Math.pow(sat((T - 0.6) / (T_TRAIN - 0.6)), 1.6) : T < 2.55 ? 1 : 1 - sat((T - 2.55) / 0.35));
// the strobe under him while the train passes (the stage's floor light), built from the same windows
const STROBE = (() => { const k = [[0, 0], [0.5, 0.1], [1.5, 0.28], [T_TRAIN - 0.01, 0.34]]; for (let t = T_TRAIN; t < 2.56; t += 0.02) k.push([+t.toFixed(3), lit(t, 0) > 0.5 ? 1 : 0.2, 'hold']); k.push([2.58, 0.25, 'hold'], [2.9, 0]); return k; })();
// the ball: two relaxed bounces, between the legs to the weak hand and back, the cross, held on the hesitation, the
// cross back, gathered for the step-back, up to the set point, down, a bounce home
const BALL = [
  [0, [0.5, 0.55, 2.0, 1]],
  [B1, [0.6, 0.6, FLOOR, 0], 'in'], [0.24, [0.5, 0.55, 2.0, 1], 'out'],
  [B2, [0.6, 0.6, FLOOR, 0], 'in'], [0.47, [0.45, 0.5, 1.9, 1], 'out'],
  [BTL1, [0.0, 0.0, FLOOR, 0], 'in'], [0.66, [0.4, -0.55, 1.9, 1], 'out'], [0.8, [0.35, -0.6, 2.1, 1]],
  [BTL2, [0.05, 0.0, FLOOR, 0], 'in'], [0.96, [0.5, 0.55, 1.9, 1], 'out'],
  [T_CROSS, [0.6, 0.0, FLOOR, 0], 'in'], [1.16, [0.45, -0.6, 2.0, 1], 'out'], [T_HES, [0.5, -0.55, 2.7, 1], 'io'], [1.4, [0.5, -0.55, 2.4, 1]],
  [T_BACKF, [0.6, 0.0, FLOOR, 0], 'in'], [1.56, [0.5, 0.6, 2.0, 1], 'out'],
  [T_PUSH, [0.5, 0.35, 3.0, 1], 'io'], [1.86, [0.5, 0.3, 3.6, 1], 'out'], [T_LAND, [0.45, 0.3, 3.4, 1], 'in'], [2.08, [0.35, 0.25, 5.6, 1], 'out3'],
  [2.45, [0.35, 0.25, 5.6, 1]], [2.6, [0.5, 0.55, 2.4, 1], 'io'], [2.75, [0.6, 0.6, FLOOR, 0], 'in'], [2.88, [0.5, 0.55, 2.0, 1], 'out'], [DUR, [0.5, 0.55, 2.0, 1]],
];
// the slide (stage ft: x toward the side he faced, y toward the camera): the cross out, the cross back, the step-back,
// the walk home (back at [0, 0] by 2.94)
const SLIDE = [[0, [0, 0]], [0.98, [0, 0]], [T_CROSS, [0.05, 0.55], 'snap'], [1.42, [0.05, 0.5]], [T_BACK, [0.1, -0.35], 'snap'], [T_PUSH, [0.12, -0.3]], [T_LAND, [-0.8, 0], 'out'], [2.6, [-0.8, 0]], [2.94, [0, 0], 'io'], [DUR, [0, 0]]];
// where each plant skids (stage direction, from the slide): the jab forward, the crosses sideways, the landing back
const SKID = [[T_JAB, 1, 0], [T_CROSS, 0, 1], [T_BACK, 0, -1], [T_LAND, -1, 0]];
const J = {};
const jnt = (C, n) => (C.joint ? C.joint(n, J) : { x: C.hx, y: C.hy, z: 3 });

// ---------------------------------------------------------------- the grate (steel bars, light coming up between them)
// Each gap is a thin slot along x; the light in it is the rumble's warm glow, the headlight coming from the low-x end,
// then the train's windows sweeping through every slot at once. A dark bar above each slot gives it depth.
function grateAt(g, cx, cy, seed, T, a) {
  if (a <= 0.02) return;
  const c = g.c, X = g.X, Y = g.Y, r = rumble(T), q = (v) => Math.round(v * 8) / 8;
  const head = T < T_TRAIN ? sat((T - 1.55) / (T_TRAIN - 1.55)) : 0;          // the headlight coming from the low-x end
  const xL = Math.round(X(cx + GX0)), xR = Math.round(X(cx + GX1)), ns = Math.round((GX1 - GX0) / STEP);
  for (let j = 0; j < NR; j++) {
    const yy = cy + GY0 + (j + 0.5) * ROW, py = Math.round(Y(yy, 0));
    // the bar's shadow over the slot (the far wall)
    c.globalAlpha = q(0.75 * a); c.fillStyle = P.steel; c.fillRect(xL, py - 1, xR - xL, 1);
    for (let i = 0; i < ns; i++) {
      const xa = GX0 + i * STEP, u = i / (ns - 1), flick = 0.8 + 0.2 * hsh(seed + j, i >> 2, Math.floor(T * 16));
      let k = (0.12 + 0.48 * r) * flick + head * 0.75 * Math.pow(1 - u, 2.5), col = P.orange;
      if (T >= T_TRAIN && T < 2.6) { const w = lit(T, xa + STEP / 2); if (w > 0) { k = w > 0.5 ? 1 : 0.25; col = w > 0.5 ? P.hot : P.deep; } else k *= 0.45; }
      else if (T >= 2.6) k *= 1 - sat((T - 2.6) / 0.3);
      k = sat(k) * a; if (k < 0.06) continue;
      const x0 = Math.round(X(cx + xa)), x1 = Math.round(X(cx + xa + STEP));
      c.globalAlpha = q(k); c.fillStyle = k > 0.85 ? P.core : col; c.fillRect(x0, py, x1 - x0, 1);
      if (k > 0.5) { c.fillStyle = col; c.fillRect(x0, py + 1, x1 - x0, 1); }
      if (g.l && k > 0.3) { g.l.globalAlpha = 0.14 * k; g.l.fillStyle = col; g.l.fillRect(x0, py - 2, x1 - x0, 5); g.l.globalAlpha = 1; }
    }
  }
  // the steel frame: a thin rim with a lit top edge, bolts at the corners
  const y0 = Math.round(Y(cy + GY0, 0)) - 1, y1 = Math.round(Y(cy + GY1, 0)) + 1;
  c.globalAlpha = q(0.85 * a); c.fillStyle = P.steel;
  c.fillRect(xL - 1, y0, xR - xL + 2, 1); c.fillRect(xL - 1, y1, xR - xL + 2, 1); c.fillRect(xL - 1, y0, 1, y1 - y0); c.fillRect(xR, y0, 1, y1 - y0);
  c.fillStyle = P.steelHi; c.fillRect(xL, y0 - 1, xR - xL, 1);
  for (const [bx, by] of [[xL + 1, y0 + 1], [xR - 2, y0 + 1], [xL + 1, y1 - 2], [xR - 2, y1 - 2]]) c.fillRect(bx, by, 1, 1);
  c.globalAlpha = 1;
}

const script = {
  id: 'kingnyc', name: 'kingnyc.kingOfNewYork', dur: DUR, tail: 2.2, pal: P,
  title: { t: T_TITLE, d: 0.72, text: 'KING OF NEW YORK', scale: 2, y: 0.8, pal: ['#ffffff', P.orange], bar: P.navy },

  // ---------------------------------------------------------------- the body: the size-up, the combo, the step-back
  body: {
    face: [[0, 0.25], [T_JAB, 0.4, 'snap'], [BTL2, 0.25, 'io'], [T_CROSS, 0.05, 'snap'], [T_HES, 0.15, 'io'], [T_BACK, 0.45, 'snap'], [T_LAND, 0.2, 'out'], [2.45, 0.2], [2.94, 0.25, 'io']],
    slide: SLIDE,
    lift: [[0, 0], [T_PUSH, 0], [1.86, 0.55, 'out'], [T_LAND, 0, 'in'], [DUR, 0]],
    crouch: [[0, 0.45], [B1, 0.55, 'io'], [0.24, 0.45], [B2, 0.55, 'io'], [BTL1, 0.62, 'io'], [T_JAB, 0.72, 'snap'], [BTL2, 0.6, 'io'], [1.0, 0.55], [T_CROSS, 0.74, 'snap'], [1.18, 0.55, 'out3'],
      [T_HES, 0.18, 'io'], [1.4, 0.3], [T_BACK, 0.8, 'snap'], [1.62, 0.6, 'out3'], [T_PUSH, 0.78, 'io'], [1.86, 0.12, 'out'], [T_LAND, 0.62, 'snap'], [2.08, 0.15, 'out3'], [2.45, 0.15], [2.62, 0.4, 'io'], [DUR, 0.4, 'io']],
    drop: [[0, 0], [T_JAB - 0.01, 0], [T_JAB + 0.02, 0.12, 'snap'], [0.84, 0, 'out3'], [T_CROSS + 0.02, 0.1, 'snap'], [1.2, 0, 'out3'], [T_BACK + 0.02, 0.14, 'snap'], [1.66, 0, 'out3'], [T_LAND + 0.02, 0.18, 'snap'], [2.12, 0, 'out3']],
    lf: [[0, 0.15], [T_JAB, 0.4, 'snap'], [BTL2, 0.15, 'io'], [T_CROSS, 0.25, 'snap'], [T_HES, -0.1, 'io'], [T_BACK, 0.35, 'snap'], [T_PUSH, 0.3], [1.86, -0.15, 'out'], [T_LAND, 0.15, 'snap'], [2.08, 0, 'out3'], [DUR, 0.1, 'io']],
    // the weight goes with each move, out to the side he crosses to
    lr: [[0, 0], [T_JAB, 0.1, 'snap'], [1.0, 0], [T_CROSS, -0.3, 'snap'], [T_HES, -0.1, 'io'], [T_BACK, 0.35, 'snap'], [T_PUSH, 0.15], [T_LAND, 0, 'out'], [DUR, 0]],
    // the hips lead every move; the shoulders follow 0.06 s later, the head after that
    hip: [[0, 0], [B1, 0.08, 'io'], [B2, -0.06, 'io'], [T_JAB, 0.3, 'snap'], [BTL2, 0.05, 'io'], [T_CROSS, -0.42, 'snap'], [T_HES, -0.15, 'io'], [T_BACK, 0.45, 'snap'], [T_PUSH, 0.2, 'io'], [T_LAND, 0, 'out'], [DUR, 0]], hipLag: 0.06, hipFollow: 1,
    nod: [[0, 0.15], [T_JAB, 0.25, 'snap'], [1.1, 0.15], [T_HES, -0.25, 'io'], [1.4, -0.1], [T_BACK, 0.2, 'snap'], [T_LAND, 0.1, 'in'], [2.08, -0.18, 'out3'], [2.45, -0.18], [2.6, -0.25, 'io'], [DUR, 0, 'io']],
    wide: [[0, 0.45], [T_JAB, 0.75, 'snap'], [BTL2, 0.5, 'io'], [T_CROSS, 0.85, 'snap'], [T_HES, 0.45, 'io'], [T_BACK, 0.9, 'snap'], [T_PUSH, 0.6], [1.86, 0.35], [T_LAND, 0.75, 'snap'], [2.08, 0.55, 'out3'], [DUR, 0.4, 'io']],
    // the rumble under the court comes up through his feet
    jit: [[0, 0], [1.2, 0.008], [1.9, 0.02], [T_TRAIN, 0.05, 'hold'], [2.4, 0.03], [2.6, 0.006], [2.9, 0]],
    // the ball hand: low over each bounce, on the ball through the crosses; both up at the set point
    hS: [[0, [0.45, 0.5, -1.75]], [B1, [0.55, 0.55, -2.2], 'in'], [0.24, [0.45, 0.5, -1.75], 'out'], [B2, [0.55, 0.55, -2.2], 'in'], [0.47, [0.45, 0.5, -1.8], 'out'],
      [BTL1, [0.15, 0.2, -2.3], 'in'], [0.66, [0.3, 0.6, -1.5], 'out'], [BTL2 - 0.04, [0.25, 0.4, -1.8], 'io'], [0.96, [0.45, 0.5, -1.8], 'out'],
      [T_CROSS, [0.6, 0.1, -2.2], 'in'], [1.16, [0.35, 0.65, -1.4], 'out'], [T_HES, [0.3, 0.7, -1.2], 'io'], [1.42, [0.4, 0.5, -1.6], 'io'],
      [T_BACKF, [0.6, 0.15, -2.2], 'in'], [1.56, [0.45, 0.5, -1.75], 'out'], [T_PUSH, [0.45, 0.25, -1.0], 'io'], [1.86, [0.45, 0.2, -0.5], 'out'], [T_LAND, [0.45, 0.2, -0.65]],
      [2.08, [0.35, 0.22, 0.95], 'out3'], [2.45, [0.35, 0.22, 0.95]], [2.6, [0.45, 0.5, -1.5], 'io'], [2.75, [0.55, 0.55, -2.2], 'in'], [2.88, [0.45, 0.5, -1.75], 'out'], [DUR, [0.4, 0.5, -1.8], 'io']],
    hW: [[0, [0.3, 0.55, -1.4]], [0.47, [0.3, 0.55, -1.5]], [BTL1, [0.15, 0.2, -2.3], 'in'], [0.66, [0.4, 0.55, -1.75], 'out'], [0.8, [0.35, 0.6, -1.6]], [BTL2, [0.1, 0.15, -2.3], 'in'], [0.96, [0.3, 0.6, -1.4], 'out'],
      [T_CROSS, [0.55, 0.1, -2.2], 'in'], [1.16, [0.45, 0.6, -1.75], 'out'], [T_HES, [0.5, 0.55, -1.3], 'io'], [1.4, [0.5, 0.55, -1.6]], [T_BACKF, [0.55, 0.15, -2.2], 'in'], [1.56, [0.3, 0.65, -1.3], 'out'],
      [T_PUSH, [0.45, 0.3, -1.0], 'io'], [1.86, [0.45, 0.25, -0.5], 'out'], [T_LAND, [0.45, 0.25, -0.65]], [2.08, [0.42, 0.12, 0.8], 'out3'], [2.45, [0.42, 0.12, 0.8]], [2.6, [0.3, 0.6, -1.4], 'io'], [DUR, [0.3, 0.55, -1.5], 'io']],
    pS: [[0, 0]], pW: [[0, 1], [T_PUSH, 0, 'hold'], [2.6, 1, 'hold']],
    // the feet: a jab and its return, the weak foot out on the cross, the strong foot out on the cross back, a
    // two-foot landing, two steps home (each lift and set-down is a plant the runner answers)
    fS: [[0, [0.05, 0.6, 0]], [0.62, [0.35, 0.7, 0.3], 'out'], [T_JAB, [0.75, 0.75, 0], 'snap'], [0.8, [0.7, 0.75, 0]], [BTL2, [0.35, 0.65, 0.25], 'out'], [0.94, [0.05, 0.6, 0], 'in'],
      [1.42, [0.1, 0.7, 0]], [1.46, [0.12, 0.85, 0.35], 'out'], [T_BACK, [0.15, 1.1, 0], 'snap'], [T_PUSH, [0.15, 0.95, 0]], [T_LAND, [0.12, 0.7, 0], 'io'],
      [2.76, [0.12, 0.7, 0]], [2.82, [0.2, 0.65, 0.3], 'out'], [2.9, [0.05, 0.6, 0], 'in'], [DUR, [0.05, 0.6, 0]]],
    fW: [[0, [-0.05, 0.6, 0]], [0.98, [-0.05, 0.6, 0]], [1.02, [-0.05, 0.8, 0.35], 'out'], [T_CROSS, [-0.1, 1.05, 0], 'snap'], [T_HES, [-0.05, 0.75, 0], 'io'], [T_BACK, [-0.08, 0.8, 0]], [T_LAND, [-0.12, 0.7, 0], 'io'],
      [2.6, [-0.12, 0.7, 0]], [2.66, [0.05, 0.65, 0.3], 'out'], [2.74, [-0.05, 0.6, 0], 'in'], [DUR, [-0.05, 0.6, 0]]],
    fSon: [[0, 0], [0.3, 1], [2.92, 1], [DUR, 0]], fWon: [[0, 0], [0.3, 1], [2.92, 1], [DUR, 0]],
    ball: BALL, ballOn: [[0, 1]],
    ballSide: [[0, 1], [0.5, 1], [BTL1, -1, 'snap'], [0.8, -1], [BTL2, 1, 'snap'], [1.0, 1], [T_CROSS, -1, 'snap'], [1.4, -1], [T_BACKF, 1, 'snap'], [T_PUSH, 1], [1.86, 0.3, 'io'], [2.45, 0.3], [2.6, 1, 'io'], [DUR, 1]],
    ballRot: [[0, 0], [T_BACK, 2], [2.08, 5, 'out'], [DUR, 5.4, 'io']],
    hair: [[0, 1], [T_TRAIN, 1.8], [2.5, 1.2], [DUR, 1]],
  },

  // ---------------------------------------------------------------- the camera: wide on the matchup, low and close for
  // the combo (lateral lead room, a kick each way), whipped sideways with the train, open again on him and his man
  lens: {
    follow: 0.7,
    z: [[0, 1], [0.3, 0.8, 'crit'], [0.5, 0.82], [T_JAB, 1.28, 'crit'], [T_CROSS, 1.4, 'push'], [T_BACK, 1.6, 'push'], [T_PUSH, 1.5, 'io'], [T_LAND, 1.72, 'snap'], [2.22, 1.62, 'lin'], [2.4, 1.02, 'crit'], [2.6, 1.0], [2.94, 1, 'io']],
    target: [[0, 'hero'], [0.3, 'pair:defender', 'crit'], [0.5, 'pair:defender'], [T_JAB, 'hero', 'crit'], [2.24, 'hero'], [2.4, 'pair:defender', 'crit'], [2.6, 'pair:defender'], [2.9, 'hero', 'io']],
    ox: [[0, 0], [T_CROSS - 0.02, 0], [T_CROSS, -0.05, 'snap'], [T_HES, -0.03, 'io'], [T_BACK, 0.05, 'snap'], [T_PUSH, 0.02, 'io'], [T_LAND, -0.07, 'snap'], [2.24, 0.03, 'io'], [2.5, 0, 'io']],
    roll: [[0, 0], [T_JAB, -0.5, 'snap'], [T_CROSS, 0.9, 'snap'], [T_HES, 0.3, 'io'], [T_BACK, -1.1, 'snap'], [T_LAND, 0.6, 'snap'], [2.3, 0, 'out3']],
    fz: [[0, 2.8], [T_JAB, 2.5, 'crit'], [T_HES, 3.2, 'io'], [T_BACK, 2.7, 'snap'], [1.86, 3.6, 'io'], [2.08, 4.0, 'io'], [2.45, 3.8], [DUR, 3.0, 'io']],
  },
  // the rumble: low and slow, growing (not a punch)
  shake: [{ t: 0.9, amp: 0.35, f: 6.5, d: 1.6 }, { t: 1.4, amp: 0.6, f: 7, d: 1.8 }, { t: T_TRAIN, amp: 2.2, f: 8.5, d: 3.2 }],
  kick: [{ t: T_JAB, amp: 2.4, dir: 'down', f: 10 }, { t: T_CROSS, amp: 3, dir: Math.PI, f: 11 }, { t: T_BACK, amp: 3.4, dir: 0, f: 11 }, { t: T_LAND, amp: 4.5, dir: 'down', f: 8 }, { t: T_TRAIN + 0.03, amp: 4, dir: 0, f: 12, damp: 0.7, roll: 0.6 }],

  // ---------------------------------------------------------------- light: a night park, then lit only from below
  stage: {
    col: '#0a0d14',
    dark: [[0, 0], [0.3, 0.3, 'out'], [T_JAB, 0.55, 'io'], [T_BACK, 0.7], [T_TRAIN - 0.01, 0.72], [T_TRAIN, 0.93, 'hold'], [2.5, 0.93], [2.6, 0.62, 'io'], [2.75, 0.45], [2.94, 0, 'io']],
    pool: [[0, 80], [T_JAB, 56, 'io'], [T_BACK, 44], [T_TRAIN, 24, 'hold'], [2.5, 24], [2.62, 58, 'io'], [2.94, 80]],
    rimCol: P.hot, rim: [[0, 0], [T_JAB, 0.3], [T_BACK, 0.55], [T_TRAIN, 1, 'hold'], [2.55, 1], [2.7, 0.4], [2.94, 0]],
    floorCol: P.orange, floor: STROBE,
    floorR: [[0, 2.5], [T_TRAIN, 4.2, 'hold'], [2.6, 3]],
    vignCol: '#020308', vign: [[0, 0], [0.4, 0.4], [T_TRAIN, 0.75, 'hold'], [2.55, 0.75], [2.7, 0.4], [2.94, 0]],
  },
  aura: {
    k: [[0, 0], [T_JAB, 0.12], [T_BACK, 0.3], [T_TRAIN, 0.85, 'hold'], [2.4, 0.55], [2.94, 0, 'io']],
    h: 9, amp: 0.6, speed: 2.4, side: 1, w: 1, alpha: 0.6, cols: [P.core, P.hot, P.orange, P.sky, P.blue, P.navy],
  },
  flash: [{ t: T_TRAIN, d: 0.03, col: '#ffe6c0', a: 0.3 }],

  // every plant: a sneaker squeak, grit off the concrete and a skid (orange from the strong foot, blue from the weak)
  plant: {
    sfx: 'live.kingnyc.squeak', v: 0.7,
    fx: [
      { d: 0.6, pass: 'split', tag: 'dust', fn: (g, lt, C, it) => g.dust({ x: it.x, y: it.y, lt, n: 5, seed: C.seed + 40 + it.plant.i, r0: [0.1, 0.3], r1: [0.7, 1.4], life: [0.3, 0.55], size: [1, 2], cols: [P.concrete, P.grit], alpha: 0.5, rise: 0.25, split: true }) },
      { d: 0.5, pass: 'split', tag: 'debris', fn: (g, lt, C, it) => g.parts({ x: it.x, y: it.y, lt, n: 5, seed: C.seed + 60 + it.plant.i, shape: 'chip', z: 0.05, speed: [1.5, 3.5], up: [2, 4.5], grav: 24, rest: 0.3, life: [0.3, 0.5], size: [1, 1.5], spin: 12, cols: [P.concrete, P.grit, P.steelHi], shadow: true, split: true }) },
      { d: 0.42, pass: 'back', tag: 'waves', fn: (g, lt, C, it) => {
        const sk = SKID.find((s) => Math.abs(s[0] - it.plant.t) < 0.07); if (!sk) return;
        const dx = C.m * sk[1], dy = sk[2] * 0.62, a = 1 - sat(lt / 0.42), col = it.foot === 'S' ? P.orange : P.sky;
        g.taper({ x0: it.x, y0: it.y, z0: 0, x1: it.x - dx * 1.6, y1: it.y - dy * 1.6, z1: 0, w0: 3, w1: 1, cols: [P.core, col], alpha: a });
        g.taper({ x0: it.x + dy * 0.25, y0: it.y - dx * 0.15, z0: 0, x1: it.x - dx * 1.1 + dy * 0.25, y1: it.y - dy * 1.1 - dx * 0.15, z1: 0, w0: 2, w1: 1, col: it.foot === 'S' ? P.deep : P.blue, alpha: a * 0.8 });
      } },
    ],
  },
  cues: [
    { t: 0.0, sfx: 'live.kingnyc.park', v: 0.9 },
    ...[B1, B2, BTL1, BTL2, T_CROSS, T_BACKF, 2.75].map((t) => ({ t, sfx: 'live.kingnyc.bounce', v: 0.8 })),
    { t: 0.6, sfx: 'live.kingnyc.rumble', v: 0.9 },
    { t: T_HES, sfx: 'live.kingnyc.ooh', v: 0.85 },
    { t: T_TRAIN, sfx: 'live.kingnyc.train', v: 1 },
    { t: 2.06, sfx: 'live.kingnyc.roar', v: 0.9 },
    { t: T_TITLE, sfx: 'live.kingnyc.title', v: 0.8 },
    // his own body left behind on each move: blue as he goes out, orange as he comes back, both on the step-back
    { t: T_CROSS + 0.02, ghost: { col: P.sky, tint: 0.7, life: 0.26, alpha: 0.5 }, at: 1.0 },
    { t: T_BACK + 0.02, ghost: { col: P.orange, tint: 0.7, life: 0.26, alpha: 0.5 }, at: 1.44 },
    { t: 1.84, ghost: { col: P.orange, tint: 0.75, life: 0.24, alpha: 0.45 }, at: T_PUSH },
    { t: 1.95, ghost: { col: P.sky, tint: 0.75, life: 0.24, alpha: 0.4 }, at: 1.84 },
  ],

  fx: [
    // -- the grate under him: fades in, lit from below by the rumble, the train's windows, then embers
    { t: 0.08, d: DUR - 0.08 + 0.2, pass: 'back', tag: 'props', fn: (g, lt, C) => { const T = lt + 0.08; grateAt(g, C.x, C.y, C.seed, T, sat(lt / 0.4) * (1 - sat((T - 2.82) / 0.3))); } },
    // grit shaken up off the slats as the rumble grows (an emitter, thicker under the train)
    { t: 0.8, d: 1.9, pass: 'split', tag: 'dust', fn: (g, lt, C) => {
      const T = 0.8 + lt, r = rumble(T);
      g.parts({ x: C.x, y: C.y + 0.2, lt, n: Math.round(6 + 16 * r), seed: C.seed + 7, shape: 'px', radial: false, r: [0.3, 3.4], rsq: 0.3, z: 0.05, up: [0.6, 2.4], grav: 4, loop: 0.5, until: 1.7, life: [0.35, 0.6], size: 1, cols: T > T_TRAIN && T < 2.5 ? [P.hot, P.orange, P.grit] : [P.concrete, P.grit], alpha: 0.4 + 0.5 * r, split: true });
    } },
    // -- the crosses: a short swoosh where the ball changes hands (blue out, orange back), from the real ball
    ...[[T_CROSS, P.sky, P.blue, -1], [T_BACKF, P.hot, P.orange, 1], [BTL1, P.sky, P.blue, -1], [BTL2, P.hot, P.orange, 1]].map(([t, c1, c2, sd], i) => ({ t: t - 0.03, d: 0.2, pass: 'front', tag: 'energy', fn: (g, lt, C) => {
      const b = jnt(C, 'ball'), u = sat(lt / 0.2), a = (1 - u) * (i < 2 ? 1 : 0.6);
      g.curved({ x: b.x, y: b.y + 0.2, z: Math.max(0.6, b.z), r: i < 2 ? 0.9 : 0.6, a0: (sd > 0 ? 0.3 : Math.PI + 0.3) + u * 0.8 * sd, span: 1.4, w: i < 2 ? 2 : 1, col: c1, alpha: a });
      g.curved({ x: b.x, y: b.y + 0.2, z: Math.max(0.6, b.z), r: i < 2 ? 1.15 : 0.8, a0: (sd > 0 ? 0.2 : Math.PI + 0.2) + u * 0.8 * sd, span: 1.1, w: 1, col: c2, alpha: a * 0.8 });
    } })),
    // -- the hesitation: the ball held high, a cold white glint off it (the defender bites)
    { t: T_HES - 0.04, d: 0.24, pass: 'front', tag: 'light', fn: (g, lt, C) => { const b = jnt(C, 'ball'); g.glint({ x: b.x, y: b.y, z: b.z + 0.5, lt, dur: 0.24, r: 4, col: P.core, glow: P.sky }); } },
    // -- THE TRAIN: thin shafts of window light thrown up through the grate, sliding along with the cars, and a glow
    // on the floor over each lit window
    { t: T_TRAIN, d: 0.6, pass: 'back', tag: 'light', fn: (g, lt, C) => {
      const T = T_TRAIN + lt;
      for (let i = 0; i < 40; i++) {
        const xa = GX0 + (i + 0.5) * ((GX1 - GX0) / 40); if (lit(T, xa) < 0.5) continue;
        if (i % 3 === 0) g.beam({ x: C.x + xa, y: C.y + GY0 + 0.15, z0: 0, z1: 2.2 + 1.4 * hsh(C.seed, i, 5), w: 1, cols: [P.core, P.hot], alpha: 0.4 });
        if (i % 2 === 0) g.glow(C.x + xa, C.y + 0.2, 0.1, 9, P.hot, 0.3, 0.5, 2);
      }
    } },
    // the tail lights: two red points running off the far end of the grate after the last car
    { t: T_TRAIN + (TLEN + GX1 - GX0 - 2) / TV - 0.04, d: 0.45, pass: 'back', tag: 'light', fn: (g, lt, C) => {
      const x = C.x + GX1 + 0.2 + lt * 9, a = 1 - sat(lt / 0.45);
      for (const dy of [GY0 + 0.5, GY1 - 0.5]) { g.lineW(x - 0.5, C.y + dy, 0, x, C.y + dy, 0, P.red, 2, a); g.glow(x, C.y + dy, 0, 5, P.red, 0.4 * a, 0.6, 2); }
    } },
    // his light from below: a warm column up his front while the windows pass (in time with the stage's strobe)
    { t: T_TRAIN, d: 0.56, pass: 'front', tag: 'light', fn: (g, lt, C) => { if (lit(T_TRAIN + lt, 0) < 0.5) return; g.glow(C.hx, C.hy + 0.3, 1.6, 14, P.hot, 0.32, 1.4, 2); } },
    // the grit thrown up by the train (orange-lit, falling back)
    { t: T_TRAIN, d: 0.9, pass: 'split', tag: 'debris', fn: (g, lt, C) => g.parts({ x: C.x, y: C.y + 0.2, lt, n: 22, seed: C.seed + 11, shape: 'chip', radial: false, r: [0.2, 3.5], rsq: 0.3, z: 0.05, speed: [0.5, 2], up: [3, 7], grav: 22, rest: 0.25, life: [0.5, 0.85], size: [1, 2], spin: 14, cols: [P.hot, P.orange, P.concrete, P.grit], shadow: true, split: true }) },
    // -- the crowd you never see: phones flashing round the dark court
    { t: 2.02, d: 0.65, pass: 'front', tag: 'light', fn: (g, lt, C) => {
      for (let i = 0; i < 9; i++) {
        const t0 = hsh(C.seed, i, 3) * 0.45, a = TAU * hsh(C.seed, i, 1), r = 6.5 + 3 * hsh(C.seed, i, 2);
        g.glint({ x: C.x + Math.cos(a) * r, y: C.y + Math.sin(a) * r * 0.55, z: 4.2 + hsh(C.seed, i, 4), lt: lt - t0, dur: 0.12, r: 3, col: P.core, glow: '#cfe4ff' });
      }
    } },
    // -- the set point: the ball high, a thin orange-white thread on its seams (the shot is loaded)
    { t: 2.08, d: 0.4, pass: 'front', tag: 'light', fn: (g, lt, C) => { const b = jnt(C, 'ball'), a = 0.7 * (1 - sat((lt - 0.25) / 0.15)); g.ring({ x: b.x, y: b.y, z: b.z, sq: 1, r: 0.55, w: 1, col: P.hot, alpha: a, kind: 'dash', n: 8, frac: 0.5, rot: lt * 4 }); } },
    // -- the aftermath: grit settling on the floor round him (dark, lit orange at the edge)
    { t: 2.3, d: 0.8, pass: 'split', tag: 'dust', fn: (g, lt, C) => g.dust({ x: C.x, y: C.y, lt, n: 8, seed: C.seed + 13, r0: [0.8, 2], r1: [2.4, 4.4], life: [0.5, 0.8], size: [2, 3], cols: ['#4a463f', '#26231f', P.deep], alpha: 0.4, rise: 0.3, split: true }) },
  ],

  sounds: {
    // the park at night: a far crowd murmur and the subway's hum under it
    'live.kingnyc.park': (s) => { const n = s.noise(1.6, { type: 'bandpass', f0: 800, q: 0.7, gain: 0.03, attack: 0.4 }); s.trem(n, 3, 0.5); s.osc('sine', 46, 46, 1.6, { gain: 0.05, attack: 0.5 }); return 1.6; },
    // a leather bounce on concrete (harder, drier than wood)
    'live.kingnyc.bounce': (s) => { s.noise(0.018, { type: 'bandpass', f0: 1100, q: 2.2, gain: 0.32, attack: 0.0004 }); s.osc('sine', 170, 95, 0.06, { gain: 0.26 }); return 0.08; },
    // a sneaker on concrete: a squeal and a scuff
    'live.kingnyc.squeak': (s) => { s.osc('square', 2800, 3500, 0.07, { gain: 0.03, lp: 4600 }); s.osc('square', 3500, 3000, 0.04, { gain: 0.018, lp: 4600, at: 0.065 }); s.noise(0.05, { type: 'highpass', f0: 2500, gain: 0.05, at: 0.01 }); return 0.12; },
    // the train coming: a low saw and rolling noise that grow toward the climax
    'live.kingnyc.rumble': (s) => { s.osc('sawtooth', 38, 46, 1.4, { gain: 0.06, lp: 160, attack: 1.2 }); s.noise(1.4, { type: 'lowpass', f0: 180, f1: 320, gain: 0.12, attack: 1.25 }); return 1.45; },
    // the crowd answers the hesitation: a short vowel swell
    'live.kingnyc.ooh': (s) => { const a = s.noise(0.45, { type: 'bandpass', f0: 520, f1: 640, q: 3, gain: 0.07, attack: 0.15 }); s.noise(0.45, { type: 'bandpass', f0: 900, f1: 1000, q: 4, gain: 0.035, attack: 0.18 }); s.trem(a, 6, 0.4); return 0.5; },
    // THE TRAIN: a sub thump, a doppler roar, rail clacks in pairs, a thin brake screech
    'live.kingnyc.train': (s) => {
      s.osc('sine', 70, 34, 0.5, { gain: 0.6, attack: 0.004 });
      s.noise(0.6, { type: 'bandpass', f0: 1600, f1: 420, q: 0.8, gain: 0.16, attack: 0.02 });
      s.osc('sawtooth', 210, 120, 0.6, { gain: 0.04, lp: 900 });
      for (const t of [0.02, 0.09, 0.15, 0.22, 0.28, 0.35, 0.41, 0.48]) s.noise(0.012, { type: 'bandpass', f0: 2300, q: 3, gain: 0.18, at: t, attack: 0.0004 });
      s.osc('square', 3400, 3150, 0.45, { gain: 0.008, lp: 5200, at: 0.05, attack: 0.1 });
      return 0.65;
    },
    // the park erupts
    'live.kingnyc.roar': (s) => { const a = s.noise(0.9, { type: 'bandpass', f0: 1000, q: 0.6, gain: 0.1, attack: 0.06 }); s.trem(a, 8, 0.5); s.noise(0.7, { type: 'bandpass', f0: 2600, q: 1.2, gain: 0.03, attack: 0.08 }); return 0.95; },
    // the title: one boom-bap hit
    'live.kingnyc.title': (s) => { s.osc('sine', 110, 44, 0.3, { gain: 0.4 }); s.noise(0.12, { type: 'bandpass', f0: 1900, q: 0.9, gain: 0.12, at: 0.18 }); s.osc('triangle', 200, 170, 0.06, { gain: 0.06, at: 0.18 }); return 0.4; },
  },
};

export { lit, rumble, grateAt, T_TRAIN, TV, TLEN, GX0, GX1, GY0, GY1 };
export default script;
