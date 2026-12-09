// SCARY MONSTER's Awakening, "SCARY MONSTERS", with the real player (live cinematic; registered by index.js through
// registerLiveScript, script id = the Style id, length = the room's hold, AWAKEN.hold), and his live ultimate kit
// (ULT_KIT, registered by fx.js). Nobody else is touched or drawn on; never a face, eyes, jaws, a head or a drawn
// creature: the transformation is HIS posture, and the tail is an organic tapering appendage rooted at his real hips.
//
// (q14) The idea: THE STALK. He does not charge up: he CHANGES SHAPE and HUNTS. His spine folds forward until his
// back is level, his arms draw up short against his chest with the wrists hanging, his head stays dead level while
// the body moves under it (a bird's, a lizard's head) and twitches in small cuts; a tail grows out of his hips in
// three jerks, vertebra by vertebra, and from then on it balances him. Three high, slow, deliberate steps toward the
// defender - each foot lifted high, held in the air, placed with a thud, the tail swinging against the step; then he
// FREEZES (only the tail's tip twitches), coils back, and lunges: the hands snap together in front like a closing
// bite, the tail whips up and cracks, and four claw gouges rip across the floor toward the man. He backs off, still low,
// tail sweeping, and stands up as it draws back into him.
// The six phases (2.9 s, the Style's hold) - its own beat grid: head twitches 0.3 / 0.72; tail pulses 0.52 / 0.7 /
// 0.88; steps land 1.27 / 1.52 / 1.77; the freeze 1.8 - 2.0; the lunge 2.02; the backing-off 2.2 - 2.6
//   ESTABLISHMENT 0 - 0.42    pulled out wide on him and the defender, the jungle dark comes up green from the floor
//   ANTICIPATION  0.42 - 1.02 THE CHANGE: the spine folds, the arms draw up, the tail grows in three jerks (bone cracks),
//                             a low push in
//   ESCALATION    1.02 - 2.0  THE STALK: three high steps (camera low, swaying with them), then the freeze and the coil
//   CLIMAX        2.02        THE LUNGE: a bite of the hands, the tail cracks overhead, four gouges rip toward the man
//   AFTERMATH     2.08 - 2.6  low and still, the tail sweeps, he backs off two steps, the title
//   RETURN        2.6 - 2.9   he stands up, the tail draws back into his hips, light and camera home
import { sat, lerp, ev, TAU } from '../../live/kit.js';

const P = { core: '#f2f4e8', lime: '#b6e34a', lime2: '#8fc23a', green: '#2f6b3a', deep: '#17361d', gold: '#c9a23a', hot: '#e8f7b0', ink: '#0e120c', dust: '#9a9480', mid: '#2f6b3a', scale: '#4f8a3e' };
const DUR = 2.9;
const T_FOLD = 0.42, PULSE = [0.52, 0.7, 0.88], T_STALK = 1.02, STEP = 0.25, T_FREEZE = 1.8, T_LUNGE = 2.02, T_BACK = 2.2, T_UP = 2.6;
const FACE = 1.35;                                    // side-on to the defender: the profile shows the shape
const FWD = [Math.sin(FACE), Math.cos(FACE)];         // the stage direction he walks (x toward the faced side, y to camera)
const S1 = {}, JH = {}, JS = {}, JW = {};

// THE STALK: high, slow steps. The moving foot lifts high and HANGS a beat, then stamps down; the planted one goes back
// under the body as the body lurches over it; the slide moves only during the stamp
function stalk(t0, n, a, d) {
  const slide = [], fS = [], fW = [], L = 0.42, R = 0.46;
  for (let i = 0; i < n; i++) {
    const ta = t0 + i * STEP, W = i % 2 === 0, s0 = d * i / n, s1 = d * (i + 1) / n;
    slide.push([ta + 0.17, [a[0] + FWD[0] * s0, a[1] + FWD[1] * s0]], [ta + STEP, [a[0] + FWD[0] * s1, a[1] + FWD[1] * s1], 'in3']);
    (W ? fW : fS).push([ta, [-L, R, 0]], [ta + 0.1, [0.1, R + 0.05, 0.95], 'out3'], [ta + 0.17, [0.2, R + 0.05, 0.9]], [ta + STEP, [L, R, 0], 'in3']);
    (W ? fS : fW).push([ta, [L, R, 0]], [ta + 0.17, [L, R, 0]], [ta + STEP, [-L, R, 0], 'in3']);
  }
  return { slide, fS, fW };
}
const ST = stalk(T_STALK, 3, [0, 0], 1.3);
const AFTER = [FWD[0] * 1.3, FWD[1] * 1.3], LUNGE = [FWD[0] * 2.6, FWD[1] * 2.6];
const LANDS = [0, 1, 2].map((i) => T_STALK + (i + 1) * STEP);

// the defender (cached for the run)
function foe(C) {
  const R = C.R; if (R.sf) return R.sf;
  const d = C.subject ? C.subject('defender', S1) : null, ok = d && Math.hypot(d.x - C.x, d.y - C.y) > 2;
  R.sf = ok ? { x: d.x, y: d.y } : { x: C.x + (C.m || 1) * 8, y: C.y + 0.6 };
  return R.sf;
}

// ---------------------------------------------------------------- the tail
// rooted at the real pelvis (between the hips, a little behind), pointing away from where the body faces this frame
// (the face track gives the stage angle); its length grows in three jerks and draws back at the end; the sway is a
// wave that travels root -> tip (the tip lags); it counters each step, hangs still in the freeze (only the tip
// twitches), whips up and cracks at the lunge, and sweeps slowly after
const grow = (T) => {
  if (T < PULSE[0]) return 0;
  let k = 0; for (let i = 0; i < 3; i++) k += sat((T - PULSE[i]) / 0.07) / 3;
  return k * (1 - Math.pow(sat((T - T_UP) / 0.28), 2));
};
function tailPts(C, T, out) {
  const m = C.m || 1, face = ev(script.body.face, T, 0), A = Math.PI / 2 - m * face, bx = -Math.cos(A), by = -Math.sin(A), nx = -by, ny = bx;
  let rx = C.hx, ry = C.hy, rz = 2.6;
  if (C.joint) { const a = C.joint('hipS', JS), b = C.joint('hipW', JW); rx = (a.x + b.x) / 2; ry = (a.y + b.y) / 2; rz = (a.z + b.z) / 2; }
  rx += bx * 0.35; ry += by * 0.35;
  const len = 5.2 * grow(T), N = 16;
  // the sway: stalk (counter the stepping foot), freeze (tip twitch), whip (a fast wave, the tip thrown up), sweep
  let stepSide = 0; for (let i = 0; i < 3; i++) { const ta = T_STALK + i * STEP; stepSide += (i % 2 ? 1 : -1) * Math.sin(Math.PI * sat((T - ta) / STEP)); }
  const whip = T >= T_LUNGE - 0.04 ? Math.exp(-(T - T_LUNGE + 0.04) * 6) : 0, raise = T >= T_LUNGE - 0.05 ? Math.sin(Math.PI * sat((T - T_LUNGE + 0.05) / 0.32)) : 0;
  const frozen = T > T_FREEZE && T < T_LUNGE - 0.04;
  for (let i = 0; i <= N; i++) {
    const u = i / N, d = len * u;
    let lat = 0.55 * stepSide * Math.pow(u, 1.4) + 0.3 * Math.sin(T * 2.6 - u * 2.4) * u;
    if (frozen) lat = 0.2 * Math.pow(u, 1.4) + (u > 0.75 ? 0.12 * Math.sin(T * 40) * (u - 0.75) * 4 : 0);
    lat += whip * 2.2 * Math.sin(T * 26 - u * 5) * Math.pow(u, 1.2);
    if (T > T_BACK) lat += 0.7 * Math.sin((T - T_BACK) * 5 - u * 2.2) * u * (1 - sat((T - T_UP) / 0.3));
    const z = Math.max(0.2, rz * Math.pow(1 - u, 1.25) + 0.3 * u + raise * 3.2 * Math.pow(u, 1.6) + (frozen ? 0.25 : 0.35 * Math.sin(T * 3.1 - u * 4.2)) * Math.sin(Math.PI * u));
    out[i] = out[i] || { x: 0, y: 0, z: 0 };
    out[i].x = rx + bx * d + nx * lat; out[i].y = ry + by * d * 0.85 + ny * lat * 0.6; out[i].z = z;
  }
  out.n = N; out.root = { x: rx, y: ry };
  return out;
}
const TP = [];
// volume: a dark outline, the green body, a lit ridge along the top, scale glints; segments that come toward the camera
// past the hips are drawn in front of him, the rest behind
function drawTail(g, C, T, front) {
  if (grow(T) <= 0.02) return;
  const pts = tailPts(C, T, TP), N = pts.n;
  for (let pass = 0; pass < 3; pass++) {
    for (let i = 0; i < N; i++) {
      const a = pts[i], b = pts[i + 1], inFront = (a.y + b.y) / 2 > pts.root.y + 0.25;
      if (inFront !== front) continue;
      const w = Math.max(1, Math.round(lerp(7, 1, Math.pow(i / N, 0.85))));
      if (pass === 0) g.lineW(a.x, a.y, a.z, b.x, b.y, b.z, P.ink, w + 2, 1);
      else if (pass === 1) g.lineW(a.x, a.y, a.z, b.x, b.y, b.z, i % 4 === 1 ? P.scale : P.green, w, 1);
      else if (w >= 2) { g.lineW(a.x, a.y, a.z + 0.12 * w / 4, b.x, b.y, b.z + 0.12 * w / 4, i % 3 === 0 ? P.lime : P.lime2, 1, 1); if (i % 3 === 1) g.lineW(a.x, a.y, a.z, a.x, a.y, a.z, P.hot, 1, 1); }
    }
  }
}
// the claw gouges: four parallel rips from his feet toward the defender, lime-hot inside, cooling to dark
function gouges(g, C, lt) {
  const f = foe(C), m = C.m || 1, x0 = C.x + m * LUNGE[0] * 0.8, y0 = C.y + LUNGE[1] * 0.8, a = Math.atan2(f.y - y0, f.x - x0), ca = Math.cos(a), sa = Math.sin(a);
  const L = Math.min(6.5, Math.max(4, Math.hypot(f.x - x0, f.y - y0) + 2)), cool = sat((lt - 0.15) / 0.5), fade = 1 - sat((lt - 1.0) / 0.4);
  if (fade <= 0) return;
  for (let k = 0; k < 4; k++) {
    const off = (k - 1.5) * 0.42, ox = -sa * off, oy = ca * off * 0.8, u = sat((lt - k * 0.012) / 0.07), l0 = 0.3 + 0.15 * Math.abs(k - 1.5);
    const X0 = x0 + ox + ca * l0, Y0 = y0 + oy + sa * l0 * 0.8, X1 = x0 + ox + ca * L * (0.85 + 0.05 * k), Y1 = y0 + oy + sa * L * (0.85 + 0.05 * k) * 0.8;
    g.floorLine({ x0: X0, y0: Y0, x1: X1, y1: Y1, u, col: P.ink, w: 3, alpha: fade });
    g.floorLine({ x0: X0, y0: Y0, x1: X1, y1: Y1, u, col: cool < 1 ? (cool < 0.4 ? P.hot : P.lime) : P.deep, w: 1, alpha: fade * (1 - 0.5 * cool), glow: cool < 0.5 ? P.lime : undefined });
    g.floorLine({ x0: X0 - sa * 0.08, y0: Y0 - 0.06, x1: X1 - sa * 0.08, y1: Y1 - 0.06, u, col: P.dust, w: 1, alpha: fade * 0.7 });
  }
}

const script = {
  id: 'scarymonster', name: 'scarymonster.scaryMonsters', dur: DUR, tail: 1.6, pal: P,
  title: { t: 2.12, d: 0.7, text: 'SCARY MONSTERS', scale: 2, y: 0.8, pal: ['#ffffff', P.lime], bar: P.deep },

  // ---------------------------------------------------------------- the body: the fold, the stalk, the freeze, the lunge
  body: {
    face: [[0, 0.25], [T_FOLD, 0.45, 'io'], [0.9, FACE, 'io'], [T_UP, FACE], [DUR, 0.25, 'io']],
    // the spine folds level; the head stays level (chin up against the lean) and twitches in cuts
    lf: [[0, 0], [T_FOLD, 0.05], ...PULSE.map((t, i) => [t + 0.06, 0.28 + i * 0.2, 'snap']), [T_STALK, 0.78, 'io'], ...LANDS.map((t) => [t, 0.9, 'in3']), ...LANDS.map((t) => [t + 0.1, 0.76, 'out3']), [T_FREEZE, 0.72], [1.98, 0.55, 'io'], [T_LUNGE, 1.05, 'snap'], [T_BACK, 0.8, 'out3'], [T_UP, 0.72], [DUR, 0, 'io']].sort((p, q) => p[0] - q[0]),
    crouch: [[0, 0.05], [T_FOLD, 0.1], [1.0, 0.5, 'io'], ...LANDS.map((t) => [t, 0.62, 'in3']), ...LANDS.map((t) => [t + 0.12, 0.48, 'out3']), [T_FREEZE, 0.55, 'io'], [1.98, 0.82, 'io'], [T_LUNGE, 0.45, 'snap'], [2.14, 0.62, 'out3'], [T_UP, 0.55], [DUR, 0.05, 'io']].sort((p, q) => p[0] - q[0]),
    nod: [[0, 0.05], [0.3, 0.05], [0.31, -0.25, 'hold'], [0.6, -0.4, 'io'], [0.72, -0.4], [0.73, -0.62, 'hold'], [T_STALK, -0.62], [T_FREEZE, -0.66], [T_LUNGE, -0.45, 'snap'], [T_BACK, -0.6, 'out3'], [T_UP, -0.55], [DUR, 0, 'io']],
    turn: [[0, 0], [0.3, 0], [0.31, 0.35, 'hold'], [0.5, 0.35], [0.51, -0.15, 'hold'], [0.72, -0.15], [0.73, 0.1, 'hold'], [1.4, 0.1], [1.41, -0.12, 'hold'], [1.86, -0.12], [1.87, 0.05, 'hold'], [2.4, 0.05], [2.41, -0.2, 'hold'], [DUR, 0, 'io']],
    hip: [[0, 0], ...LANDS.map((t, i) => [t, i % 2 ? 0.22 : -0.22, 'in3']), [T_FREEZE, 0], [T_LUNGE, 0.3, 'snap'], [2.4, 0, 'out3']],
    hipLag: 0.09, hipFollow: 0.6,
    wide: [[0, 0.15], [1.0, 0.45, 'io'], [T_FREEZE, 0.5], [T_LUNGE, 0.75, 'snap'], [T_UP, 0.5], [DUR, 0.15, 'io']],
    jit: [[0, 0], [0.46, 0], [0.5, 0.08], [0.95, 0.08], [1.0, 0, 'io'], [DUR, 0]],
    slide: [[0, [0, 0]], [T_STALK, [0, 0]], ...ST.slide, [1.98, [AFTER[0] - FWD[0] * 0.25, AFTER[1] - FWD[1] * 0.25], 'io'], [T_LUNGE + 0.04, LUNGE, 'snap'], [T_BACK, LUNGE], [2.4, [LUNGE[0] * 0.6, LUNGE[1] * 0.6], 'io'], [T_UP, [LUNGE[0] * 0.25, LUNGE[1] * 0.25], 'io'], [DUR, [0, 0], 'io']],
    // the short arms: drawn up against the chest, wrists hanging (elbows down); open apart in the coil (above and
    // below, a mouth's opening made of two real arms), snapped together in front at the lunge
    hS: [[0, [0.3, 0.45, -1.5]], [T_FOLD, [0.3, 0.45, -1.5]], [0.62, [0.5, 0.18, -0.55], 'out3'], [T_FREEZE, [0.5, 0.18, -0.55]], [1.98, [0.75, 0.2, 0.55], 'io'], [T_LUNGE, [1.45, 0.05, -0.15], 'snap'], [T_BACK, [1.1, 0.1, -0.3], 'out3'], [T_UP, [0.55, 0.18, -0.55], 'io'], [DUR, [0.25, 0.45, -1.7], 'io']],
    hW: [[0, [0.3, 0.45, -1.5]], [T_FOLD, [0.3, 0.45, -1.5]], [0.66, [0.45, 0.22, -0.7], 'out3'], [T_FREEZE, [0.45, 0.22, -0.7]], [1.98, [0.75, 0.2, -1.5], 'io'], [T_LUNGE, [1.45, 0.05, -0.45], 'snap'], [T_BACK, [1.1, 0.1, -0.55], 'out3'], [T_UP, [0.45, 0.22, -0.7], 'io'], [DUR, [0.25, 0.45, -1.7], 'io']],
    pS: [[0, 0], [0.5, 3], [1.97, 3], [1.98, 1], [T_UP, 3], [DUR, 0]], pW: [[0, 0], [0.5, 3], [1.97, 3], [1.98, 1], [T_UP, 3], [DUR, 0]],
    fS: [[0, [0.05, 0.4, 0]], [1.0, [0.3, 0.46, 0], 'io'], ...ST.fS, [1.98, [-0.2, 0.5, 0], 'io'], [T_LUNGE, [0.5, 0.55, 0], 'snap'], [T_BACK, [0.4, 0.55, 0]], [2.32, [0.1, 0.5, 0.5], 'out'], [2.42, [-0.2, 0.5, 0], 'in3'], [T_UP, [0.05, 0.42, 0], 'io'], [DUR, [0.05, 0.4, 0]]],
    fW: [[0, [-0.05, 0.4, 0]], [1.0, [-0.42, 0.46, 0], 'io'], ...ST.fW, [1.98, [-0.6, 0.5, 0], 'io'], [T_LUNGE, [-0.1, 0.55, 0], 'snap'], [T_BACK, [-0.3, 0.55, 0]], [2.48, [-0.1, 0.5, 0.45], 'out'], [2.58, [-0.35, 0.5, 0], 'in3'], [T_UP, [-0.05, 0.42, 0], 'io'], [DUR, [-0.05, 0.4, 0]]],
    fSon: [[0, 0], [0.2, 1], [2.68, 1], [DUR, 0]], fWon: [[0, 0], [0.2, 1], [2.68, 1], [DUR, 0]],
    hair: 1.2,
  },

  // ---------------------------------------------------------------- the camera: wide, a low push while he changes,
  // low and swaying with every step on the pair, a held creep in the freeze, a lunge toward the man
  lens: {
    follow: 0.55,
    z: [[0, 1], [0.34, 0.8, 'crit'], [T_FOLD, 0.82], [0.98, 1.4, 'push'], [T_STALK + 0.1, 1.28, 'io'], [T_FREEZE, 1.34], [1.99, 1.58, 'push'], [T_LUNGE, 1.74, 'snap'], [2.16, 1.2, 'crit'], [T_UP, 1.14], [2.86, 1, 'io']],
    target: [[0, 'hero'], [0.34, 'pair:defender', 'crit'], [T_FOLD + 0.1, 'pair:defender'], [0.75, 'hero', 'io'], [T_STALK + 0.05, 'hero'], [1.4, 'pair:defender', 'io'], [T_FREEZE, 'pair:defender'], [1.99, 'hero', 'push'], [T_LUNGE + 0.06, 'hero'], [2.2, 'pair:defender', 'crit'], [T_UP, 'pair:defender'], [2.84, 'hero', 'io']],
    ox: [[0, 0], [DUR, 0]],
    oy: [[0, 0], [1.0, 0.06, 'io'], [T_LUNGE, 0.03, 'snap'], [2.6, 0.02], [2.86, 0, 'io']],
    roll: [[0, 0], [T_STALK, 0], ...LANDS.map((t, i) => [t, i % 2 ? 1.6 : -1.6, 'in3']), [T_FREEZE, 0, 'io'], [T_LUNGE, -2.2, 'snap'], [2.3, 0, 'out3'], [DUR, 0]],
    fz: [[0, 3.0], [1.0, 1.9, 'io'], [T_FREEZE, 1.7], [T_LUNGE, 1.6], [T_UP, 2.0], [DUR, 3.0, 'io']],
  },
  kick: [...LANDS.map((t) => ({ t, amp: 3, dir: 'down', f: 8, damp: 0.6 })), { t: T_LUNGE, amp: 8, dir: 'foe', f: 10, damp: 0.5, roll: 1.2 }, { t: T_LUNGE + 0.12, amp: 2.5, dir: 'up', f: 16 }],
  shake: [{ t: T_LUNGE + 0.02, amp: 2.4, f: 9, d: 4.5, ang: 0.2 }],

  // ---------------------------------------------------------------- light: a humid green dark from the floor up,
  // the world half drained; a lime rim; no flash
  stage: {
    col: '#050a04',
    dark: [[0, 0], [0.34, 0.3, 'out'], [1.0, 0.74, 'io'], [T_FREEZE, 0.82], [1.98, 0.86], [T_LUNGE, 0.66, 'snap'], [2.3, 0.72], [T_UP, 0.6], [2.86, 0, 'io']],
    pool: [[0, 90], [1.0, 46, 'io'], [T_FREEZE, 34], [1.98, 28], [T_LUNGE, 64, 'snap'], [T_UP, 56], [2.86, 90]],
    poolSq: 0.6,
    mono: [[0, 0], [1.0, 0.45, 'io'], [T_UP, 0.45], [2.86, 0, 'io']],
    wash: { col: '#1e4a1a', a: [[0, 0], [1.0, 0.14, 'io'], [T_UP, 0.12], [2.86, 0, 'io']] },
    rimCol: P.lime, rim: [[0, 0], [T_FOLD, 0.3], [1.0, 0.7], [1.98, 0.9], [T_LUNGE, 1], [T_UP, 0.6], [2.86, 0]],
    floorCol: P.green, floor: [[0, 0], [T_FOLD, 0.25], [1.0, 0.6], [T_FREEZE, 0.45], [T_LUNGE, 0.9, 'snap'], [T_UP, 0.4], [DUR, 0]],
    floorR: [[0, 4], [1.0, 6], [T_LUNGE, 8], [DUR, 4]],
    vignCol: '#030602', vign: [[0, 0], [T_FOLD, 0.5], [T_FREEZE, 0.75], [T_UP, 0.6], [2.86, 0, 'io']],
  },
  // a low, slow, heavy green breath off his outline (no tall fire: a humid haze that clings to the body)
  aura: {
    k: [[0, 0], [T_FOLD, 0.2], [1.0, 0.45], [T_FREEZE, 0.3], [T_LUNGE, 0.95, 'snap'], [T_UP, 0.4], [2.85, 0, 'io']],
    h: 6, amp: 1.4, speed: 0.6, side: 1, w: 1, alpha: 0.4, cols: [P.lime, P.lime2, P.green, P.deep],
  },
  lines: [],
  plant: {
    sfx: 'live.scarymonster.step', v: 0.85,
    fx: [{ d: 0.8, pass: 'ground', tag: 'dust', fn: (g, lt, C, it) => {
      if (it.plant.t < T_STALK || it.plant.t > T_UP) return;
      g.dust({ x: it.x, y: it.y, lt, n: 6, seed: C.seed + 50 + it.plant.i, r0: 0.2, r1: [1.2, 2], life: [0.4, 0.7], size: [2, 4], cols: ['#5a5a40', '#2a3020', P.dust], alpha: 0.65, rise: 0.3 });
      g.wave({ x: it.x, y: it.y, lt, dur: 0.25, r0: 0.3, r1: 1.6, w0: 2, w1: 1, cols: [P.lime2, P.green, P.deep] });
    } }],
  },

  cues: [
    { t: 0.04, sfx: 'live.scarymonster.in', v: 0.6 },
    { t: 0.31, sfx: 'live.scarymonster.twitch', v: 0.5 },
    { t: 0.73, sfx: 'live.scarymonster.twitch', v: 0.5, pitch: 0.85 },
    { t: T_FOLD + 0.04, sfx: 'live.scarymonster.fold', v: 0.7 },
    ...PULSE.map((t, i) => ({ t, sfx: 'live.scarymonster.crack', v: 0.8, pitch: 1 - i * 0.12 })),
    { t: T_FREEZE + 0.02, sfx: 'live.scarymonster.hiss', v: 0.6 },
    { t: T_LUNGE - 0.03, sfx: 'live.scarymonster.lunge', v: 1 },
    { t: T_LUNGE + 0.08, sfx: 'live.scarymonster.whip', v: 0.9 },
    { t: T_BACK + 0.1, sfx: 'live.scarymonster.settle', v: 0.5 },
  ],

  fx: [
    // -- the tail itself (behind him, and the parts that swing toward the camera in front)
    { t: PULSE[0], d: DUR - PULSE[0], pass: 'back', tag: 'props', fn: (g, lt, C) => drawTail(g, C, PULSE[0] + lt, false) },
    { t: PULSE[0], d: DUR - PULSE[0], pass: 'front', tag: 'props', fn: (g, lt, C) => drawTail(g, C, PULSE[0] + lt, true) },
    // -- each growth pulse: a lime glint runs down the new vertebrae and a few scale chips fall off the hips
    ...PULSE.map((t, i) => ({ t, d: 0.3, pass: 'front', tag: 'energy', fn: (g, lt, C) => {
      const pts = tailPts(C, t + lt, TP), j = Math.min(pts.n, Math.round(pts.n * (i + sat(lt / 0.08)) / 3)), p = pts[j];
      if (lt < 0.12) g.glint({ x: p.x, y: p.y, z: p.z, lt, dur: 0.12, r: 3, col: P.hot, glow: P.lime });
      g.parts({ x: pts.root.x, y: pts.root.y, z: 2.4, lt, n: 5, seed: C.seed + 10 + i, shape: 'chip', speed: [1, 3], up: [1, 2.5], grav: 14, drag: 1, life: [0.2, 0.3], size: [1, 2], cols: [P.lime, P.scale, P.green] });
    } })),
    // -- the change: a low green breath rises off the floor round his feet and thickens
    { t: T_FOLD, d: 1.6, pass: 'split', tag: 'mist', fn: (g, lt, C) => g.mist({ x: C.hx, y: C.hy, lt, n: 8, seed: C.seed + 4, r: [0.6, 2.6], z: [0, 0.6], w: [8, 16], cols: [P.deep, P.green, '#0c1a0c'], alpha: 0.5 * sat(lt / 0.4) * (1 - sat((lt - 1.3) / 0.3)), swirl: 0.2, split: true }) },
    // -- the freeze: nothing moves; one bead of light at the tail's tip
    { t: T_FREEZE, d: T_LUNGE - T_FREEZE - 0.03, pass: 'front', tag: 'light', fn: (g, lt, C) => { const pts = tailPts(C, T_FREEZE + lt, TP), p = pts[pts.n]; g.lineW(p.x, p.y, p.z, p.x, p.y, p.z, P.hot, 1, 1); g.glow(p.x, p.y, p.z, 5, P.lime, 0.5); } },
    // -- CLIMAX: the bite - a lime flash where the hands meet (the real hands, this frame)
    { t: T_LUNGE, d: 0.16, pass: 'front', tag: 'light', fn: (g, lt, C) => {
      const a = C.joint ? C.joint('handS', JS) : { x: C.hx, y: C.hy, z: 3 }, b = C.joint ? C.joint('handW', JW) : a, x = (a.x + b.x) / 2, y = (a.y + b.y) / 2, z = (a.z + b.z) / 2;
      g.glint({ x, y, z, lt, dur: 0.14, r: 6, col: P.core, glow: P.lime });
      for (let k = 0; k < 2; k++) g.taper({ x0: x - 0.2, y0: y, z0: z + (k ? -0.9 : 0.9) * (1 - sat(lt / 0.05)), x1: x + 0.6, y1: y, z1: z, w0: 1, w1: 2, cols: [P.hot, P.lime], alpha: 1 - sat(lt / 0.16) });
    } },
    // -- the tail's crack: at the tip, overhead - a small jagged lime ring facing the camera and lime splinters
    { t: T_LUNGE + 0.08, d: 0.35, pass: 'front', tag: 'waves', fn: (g, lt, C) => {
      const pts = tailPts(C, T_LUNGE + 0.08, TP), p = pts[pts.n];
      g.wave({ x: p.x, y: p.y, z: p.z, sq: 1, lt, dur: 0.18, kind: 'jagged', jag: 0.3, seed: C.seed + 3, r0: 0.2, r1: 1.4, w0: 2, w1: 1, cols: [P.core, P.hot, P.lime] });
      g.parts({ x: p.x, y: p.y, z: p.z, lt, n: 8, seed: C.seed + 41, shape: 'streak', speed: [6, 12], up: [-1, 3], drag: 3, life: [0.12, 0.22], len: 0.04, cols: [P.core, P.lime], core: P.hot });
    } },
    // -- the gouges: four claw rips across the floor toward the man; chips and dust thrown along them
    { t: T_LUNGE + 0.02, d: 1.5, pass: 'ground', tag: 'crater', fn: (g, lt, C) => gouges(g, C, lt) },
    { t: T_LUNGE + 0.03, d: 0.8, pass: 'split', tag: 'debris', fn: (g, lt, C) => {
      const f = foe(C), m = C.m || 1, x = lerp(C.x + m * LUNGE[0], f.x, 0.4), y = lerp(C.y + LUNGE[1], f.y, 0.4);
      g.parts({ x, y, z: 0.1, lt, n: 16, seed: C.seed + 60, shape: 'chunk', speed: [3, 8], up: [2, 5], grav: 20, drag: 1.2, spin: 6, life: [0.4, 0.7], size: [1, 2], cols: ['#6a5a3a', '#3a3424', P.deep], split: true });
      g.dust({ x, y, lt, n: 10, seed: C.seed + 61, r0: 0.4, r1: [2, 3.4], life: [0.5, 0.9], size: [3, 5], cols: ['#4a4a32', '#20281a', P.dust], alpha: 0.6, rise: 0.5 });
    } },
    // -- the aftermath: the green haze settles low over the gouges
    { t: T_BACK, d: 0.7, pass: 'split', tag: 'mist', fn: (g, lt, C) => { const f = foe(C); g.mist({ x: lerp(C.x, f.x, 0.5), y: lerp(C.y, f.y, 0.5), lt, n: 6, seed: C.seed + 9, r: [0.8, 3], z: [0, 0.4], w: [10, 18], cols: [P.deep, P.green, '#0c1a0c'], alpha: 0.4 * (1 - sat((lt - 0.4) / 0.3)), swirl: 0.15, split: true }); } },
  ],

  // the sounds: bone, scale, weight and air (synthesized here, original - noise and tones, never a voice or a cry)
  sounds: {
    // a humid low drone: two close sines beating, a hiss of insects far off
    'live.scarymonster.in': (s) => { s.osc('sine', 55, 55, 0.9, { gain: 0.07, attack: 0.25 }); s.osc('sine', 58, 58, 0.9, { gain: 0.05, attack: 0.3 }); s.noise(0.8, { type: 'bandpass', f0: 6200, q: 6, gain: 0.012, attack: 0.3 }); return 0.9; },
    // the head's cut: a dry tiny scrape
    'live.scarymonster.twitch': (s) => { s.noise(0.025, { type: 'bandpass', f0: 2600, q: 5, gain: 0.07, attack: 0.002 }); s.osc('sine', 120, 70, 0.03, { gain: 0.05 }); return 0.04; },
    // the spine folding: a slow creak of leather and a low groan of the floor
    'live.scarymonster.fold': (s) => { s.noise(0.45, { type: 'bandpass', f0: 380, f1: 220, q: 6, gain: 0.07, attack: 0.1 }); s.osc('sawtooth', 62, 48, 0.45, { gain: 0.03, lp: 300, attack: 0.1 }); return 0.46; },
    // a vertebra: a bone crack and a knock
    'live.scarymonster.crack': (s) => { s.crackle(0.05, { rate: 220, f0: 2400, gain: 0.12 }); s.noise(0.012, { type: 'highpass', f0: 1800, gain: 0.22, attack: 0.0004 }); s.osc('sine', 160, 70, 0.1, { gain: 0.12 }); return 0.12; },
    // a heavy step: a sub thud, a dull floor knock, grit
    'live.scarymonster.step': (s) => { s.osc('sine', 72, 34, 0.22, { gain: 0.28 }); s.noise(0.06, { type: 'lowpass', f0: 700, gain: 0.12, attack: 0.002 }); s.crackle(0.08, { rate: 80, f0: 1800, gain: 0.04 }); return 0.24; },
    // the freeze: a thin breath of air through teeth - filtered noise, no voice
    'live.scarymonster.hiss': (s) => { const h = s.noise(0.2, { type: 'highpass', f0: 4200, gain: 0.05, attack: 0.04 }); s.trem(h, 22, 0.6); return 0.2; },
    // the lunge: air torn, a sub drop, the floor ripped (a grinding falling band and grit)
    'live.scarymonster.lunge': (s) => {
      s.noise(0.08, { type: 'bandpass', f0: 900, f1: 2600, q: 1.5, gain: 0.12, attack: 0.03 });
      s.osc('sine', 90, 30, 0.6, { gain: 0.34, at: 0.03 });
      s.noise(0.45, { type: 'bandpass', f0: 1200, f1: 260, q: 2, gain: 0.12, at: 0.04 });
      s.crackle(0.3, { rate: 120, f0: 2200, gain: 0.08, at: 0.04 });
      return 0.62;
    },
    // the tail's crack: a whip - a fast rising whoosh and a hard snap
    'live.scarymonster.whip': (s) => { s.sweep(500, 4200, 0.09, { gain: 0.07, q: 2, attack: 0.07 }); s.noise(0.01, { type: 'highpass', f0: 3500, gain: 0.4, attack: 0.0003, at: 0.09 }); s.osc('square', 1300, 900, 0.02, { gain: 0.04, lp: 3000, at: 0.09 }); return 0.14; },
    // the settle: the drone again, lower, and dust falling
    'live.scarymonster.settle': (s) => { s.osc('sine', 49, 49, 0.6, { gain: 0.06, attack: 0.1 }); s.noise(0.5, { type: 'lowpass', f0: 900, f1: 300, gain: 0.04, attack: 0.05 }); return 0.6; },
  },
};

// ---------------------------------------------------------------- the ultimate overlay (THE WORLD, a3; registered by fx.js)
// Scary Monster's language: claw gouges in the floor, heavy-step dust and grit, a tail's lash swept low across the
// floor, green haze. The start rakes four gouges under him; a step thuds and scuffs; a hit lashes a curved sweep of
// the floor; the finish rakes five long gouges through the spot, throws chunks and a green haze, and leaves the scar.
// Never ring + shards + glint; no flat finish frame.
const rake = (n, len, w, d, ang0 = 0) => ({ t: 0, d, pass: 'ground', tag: 'crater', fn: (g, lt, C, b) => {
  const f = (C.who?.bodyFacing ?? C.who?.facing ?? 0) + ang0, ca = Math.cos(f), sa = Math.sin(f), fade = 1 - sat((lt - d * 0.6) / (d * 0.4)), cool = sat((lt - 0.15) / 0.5);
  for (let k = 0; k < n; k++) {
    const off = (k - (n - 1) / 2) * w, u = sat((lt - k * 0.012) / 0.07), x0 = b.x - ca * len * 0.3 - sa * off, y0 = b.y - sa * len * 0.3 * 0.8 + ca * off * 0.8;
    g.floorLine({ x0, y0, x1: x0 + ca * len, y1: y0 + sa * len * 0.8, u, col: P.ink, w: 3, alpha: fade });
    g.floorLine({ x0, y0, x1: x0 + ca * len, y1: y0 + sa * len * 0.8, u, col: cool < 0.4 ? P.hot : cool < 1 ? P.lime : P.deep, w: 1, alpha: fade });
  }
} });
export function ULT_KIT() {
  return {
    stage: { dark: 0.55, pool: 40, rim: 0.8, rimCol: P.lime, floor: 0.3, floorCol: P.green },
    trail: { col: P.green, tint: 0.7, life: 0.24, alpha: 0.45, step: 1.3 },
    impactFrames: false,
    // ambient: a low green haze dragged at his feet
    fx: [{ t: 0, pass: 'split', tag: 'mist', fn: (g, lt, C) => { if (C.env < 0.05) return; g.mist({ x: C.hx, y: C.hy, lt, n: 5, seed: C.seed + 3, r: [0.5, 1.8], z: [0, 0.4], w: [7, 13], cols: [P.deep, P.green, '#0c1a0c'], alpha: 0.4 * C.env, swirl: 0.2, split: true }); } }],
    start: () => [rake(4, 3.6, 0.42, 2.2), { t: 0, d: 0.7, pass: 'ground', tag: 'dust', fn: (g, lt, C, b) => g.dust({ x: b.x, y: b.y, lt, n: 8, seed: (b.seed | 0) + 2, r0: 0.3, r1: [1.5, 2.6], life: [0.5, 0.8], size: [2, 4], cols: ['#4a4a32', '#20281a', P.dust], alpha: 0.6 }) }],
    step: () => [{ t: 0, d: 0.6, pass: 'ground', tag: 'dust', fn: (g, lt, C, b) => { g.dust({ x: b.x, y: b.y, lt, n: 4, seed: b.seed | 0, r0: 0.2, r1: [0.8, 1.4], life: [0.3, 0.5], size: [2, 3], cols: ['#4a4a32', P.dust], alpha: 0.55 }); g.wave({ x: b.x, y: b.y, lt, dur: 0.2, r0: 0.2, r1: 1.2, w0: 2, w1: 1, cols: [P.lime2, P.green, P.deep] }); } }],
    hit: () => [{ t: 0, d: 0.4, pass: 'ground', tag: 'waves', fn: (g, lt, C, b) => {
      const f = C.who?.bodyFacing ?? C.who?.facing ?? 0, span = 2.4 * sat(lt / 0.08), a = 1 - sat((lt - 0.15) / 0.25);
      g.curved({ x: b.x, y: b.y, z: 0.1, r: 2.4, a0: f + Math.PI - 1.2, span, w: 3, col: P.ink, alpha: a });
      g.curved({ x: b.x, y: b.y, z: 0.15, r: 2.4, a0: f + Math.PI - 1.2, span, w: 1, col: P.lime, alpha: a });
    } }, { t: 0, d: 0.5, pass: 'split', tag: 'debris', fn: (g, lt, C, b) => g.parts({ x: b.x, y: b.y, z: 0.1, lt, n: 8, seed: (b.seed | 0) + 5, shape: 'chip', speed: [2, 5], up: [1.5, 3.5], grav: 18, drag: 1, life: [0.3, 0.5], size: [1, 2], cols: ['#6a5a3a', P.deep, P.lime2], split: true }) }],
    finish: () => [
      rake(5, 6.5, 0.5, 2.0),
      { t: 0.02, d: 0.9, pass: 'split', tag: 'debris', fn: (g, lt, C, b) => g.parts({ x: b.x, y: b.y, z: 0.1, lt, n: 18, seed: (b.seed | 0) + 9, shape: 'chunk', speed: [3, 9], up: [2.5, 6], grav: 20, drag: 1.1, spin: 6, life: [0.5, 0.8], size: [1, 3], cols: ['#6a5a3a', '#3a3424', P.deep], split: true }) },
      { t: 0.05, d: 1.4, pass: 'split', tag: 'mist', fn: (g, lt, C, b) => g.mist({ x: b.x, y: b.y, lt, n: 10, seed: (b.seed | 0) + 11, r: [0.8, 3.6], z: [0, 0.5], w: [10, 20], cols: [P.deep, P.green, '#0c1a0c'], alpha: 0.5 * (1 - sat((lt - 0.8) / 0.6)), swirl: 0.2, split: true }) },
      { t: 0, d: 0.3, pass: 'ground', tag: 'waves', fn: (g, lt, C, b) => g.wave({ x: b.x, y: b.y, lt, dur: 0.3, kind: 'jagged', jag: 0.22, seed: b.seed | 0, r0: 0.6, r1: 4.5, w0: 3, w1: 1, cols: [P.hot, P.lime, P.green, P.deep] }) },
    ],
    // a time skip: a heavy green smear between the spots, scratched at both ends
    dash: () => [{ t: 0, d: 0.5, pass: 'ground', tag: 'waves', fn: (g, lt, C, b) => { const a = 1 - sat(lt / 0.5); g.floorLine({ x0: b.x, y0: b.y, x1: b.x1, y1: b.y1, u: 1, col: P.deep, w: 3, alpha: a * 0.8 }); g.floorLine({ x0: b.x, y0: b.y, x1: b.x1, y1: b.y1, u: 1, col: P.lime2, w: 1, alpha: a, dash: 0.6 }); } }],
  };
}

export default script;
