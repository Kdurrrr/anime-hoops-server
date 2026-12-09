// live/scripts/copycat.js - COPYCAT's Awakening, "Perfect Copy", with the real player.
// The idea: DOUBLES IN GLASS. He reads his man first, then runs four quick moves of his own game (a jab step, a shot
// set, a crossover lean, a defensive slide) and each one leaves a translucent gold copy of his real body standing where
// it happened, each inside an upright pane of glass, tied to him by a thin line. A mirror line sweeps the floor. Then
// every copy is pulled home with its pane: the four panes stack into one sheet of glass in front of him, it cracks from
// his chest outward, and it bursts. The copies are stamps of his own animation: they never play and never touch a ball.
// Reference (docs/research/cine-vfx-breakdown.md s.12, observed): a pale cage, gold flame first then blue, slow petals,
// a one-frame pale flood. Adapted: the copies, tethers, panes, mirror line and the breaking glass are ours.
// (q14) The six phases (3.2 s = awakening.hold):
//   ESTABLISHMENT 0 - 0.5    wide on him and his man ('pair:defender', z 0.82): a pale glass bracket frames the man and a
//                            scan line runs down him (he is being read), then a thin gold thread runs from the man's
//                            chest to his own head
//   ANTICIPATION  0.5 - 0.98 the jab step (strong foot planted at the stamp), the shot set off a small hop; each move's
//                            copy is stamped where it happened, standing in its own pane of glass
//   ESCALATION    0.98 - 2.12 the crossover lean (the ball changes hands, weak foot planted), the slide; the mirror line
//                            sweeps the floor and glints off each pane it passes
//   CLIMAX        2.12 - 2.6 THE PULL: every copy and its pane slides home; the four panes stack into one sheet in front
//                            of him (2.36, a hop and a two-foot plant), it CRACKS from his chest out (a web of jagged
//                            lines across the glass), holds a beat, then BURSTS toward the camera in glass and gold. No
//                            flat silhouette frame and no radial lines.
//   AFTERMATH     2.6 - 2.95 the title; glass settles on the floor round him, gold flecks lift
//   RETURN        2.95 - 3.2 home
import { TAU, sat, lerp, hsh } from '../kit.js';
import { pattern } from '../../fx/raster.js';

const P = { core: '#fffdf0', hot: '#ffe27a', mid: '#f5b800', deep: '#a8680a', dark: '#2a1804', ink: '#0b0701', bright: '#ffe27a' };
const GLASS = ['#f4fbff', '#cfe6ff', '#9ec4ee', '#5d7fa8'];
const HOLD = 'hold';
const TS = [0.62, 0.98, 1.34, 1.7];                                  // each move's peak, and when its copy is stamped
const D = [[-6.4, 0.9], [6.4, 0.5], [-3.5, -3.4], [3.6, -3.3]];       // where each copy stands (feet: stage x, y toward the camera)
const T_P = 2.12, PD = 0.24, T_M = T_P + PD;                          // the pull begins; the copies arrive; the stack
const T_X = T_M + 0.17;                                               // the stacked pane bursts
const PW = 2.5, PH = 6.6;                                             // a pane: feet wide, feet tall
const o3 = (u) => 1 - Math.pow(1 - sat(u), 3);
const cp = (C, i) => ({ x: C.x + C.m * D[i][0], y: C.y + D[i][1] });
// where copy i is at time T (still, then pulled home in a straight line)
const cpAt = (C, i, T) => { const k = sat((T - T_P) / PD), e = k * k; return { x: C.x + C.m * D[i][0] * (1 - e), y: C.y + D[i][1] * (1 - e), k }; };
const J = {}, S1 = {};
const jnt = (C, n, o) => (C.joint ? C.joint(n, o) : (o.x = C.hx, o.y = C.hy, o.z = 3.4, o));
const q8 = (a) => Math.round(Math.max(0, Math.min(1, a)) * 8) / 8;

// ---------------------------------------------------------------- the glass (hard pixels: a dithered sheet, a lit frame)
// an upright pane standing on the floor at (x, y), w x h feet, grown to `rise` of its height: a cool dithered body, a
// frame lit on its top and left edges and dark on the others, two diagonal highlights, a hard shadow line on the floor
function pane(g, x, y, w, h, a, rise = 1, fill = 0.35) {
  if (a <= 0.02 || rise <= 0) return;
  const c = g.c, x0 = Math.round(g.X(x - w / 2)), x1 = Math.round(g.X(x + w / 2)), yb = Math.round(g.Y(y, 0)), yt = Math.round(g.Y(y, h * rise));
  const W = x1 - x0, H = yb - yt;
  if (W < 3 || H < 2) return;
  c.globalAlpha = q8(a * 0.6); c.fillStyle = GLASS[3]; c.fillRect(x0 + 2, yb, W, 1);                 // the shadow on the floor
  const pat = pattern(GLASS[2], fill);
  if (pat) { c.globalAlpha = q8(a); c.fillStyle = pat; c.fillRect(x0 + 1, yt + 1, W - 2, H - 2); }
  c.globalAlpha = q8(a);
  c.fillStyle = GLASS[0]; c.fillRect(x0, yt, W, 1); c.fillRect(x0, yt, 1, H);                     // lit edges
  c.fillStyle = GLASS[2]; c.fillRect(x1 - 1, yt + 1, 1, H - 1); c.fillRect(x0 + 1, yb - 1, W - 1, 1);   // shaded edges
  c.fillStyle = GLASS[0];                                                                             // two highlights
  for (let k = 0; k < 2; k++) {
    const len = Math.min(W - 4, H - 4) * (k ? 0.35 : 0.6), sx = x0 + 2 + k * 4, sy = yt + Math.round(H * 0.18) + k * 2;
    c.globalAlpha = q8(a * (k ? 0.6 : 0.85));
    for (let s = 0; s < len; s++) c.fillRect(sx + s, sy + len - s, 1, 1);
  }
  c.globalAlpha = 1;
}
// a crack web across a pane, spreading from (cz) height on its face: n jagged rays out to the frame, two broken rings
function crack(g, x, y, w, h, cz, u, a, seed, col) {
  if (a <= 0.02 || u <= 0) return;
  const n = 7, pts = [];
  for (let i = 0; i < n; i++) {
    const ang = (i / n) * TAU + hsh(seed, i, 0) * 0.6, dx = Math.cos(ang), dz = Math.sin(ang);
    const tx = dx > 0 ? (w / 2) / dx : dx < 0 ? (-w / 2) / dx : 99, tz = dz > 0 ? (h - cz) / dz : dz < 0 ? (-cz) / dz : 99;
    const L = Math.min(tx, tz) * u, ray = [[0, cz]];
    for (let s = 1; s <= 3; s++) { const f = (s / 3) * L, j = s < 3 ? (hsh(seed, i, s) - 0.5) * 0.5 : 0; ray.push([dx * f - dz * j, cz + dz * f + dx * j]); }
    pts.push(ray);
    for (let s = 0; s < 3; s++) g.lineW(x + ray[s][0], y, ray[s][1], x + ray[s + 1][0], y, ray[s + 1][1], s ? col : GLASS[0], 1, a);
  }
  for (const s of [1, 2]) {                                                                           // the rings, broken
    if (u < s / 3) continue;
    for (let i = 0; i < n; i++) if (hsh(seed, i, 9 + s) > 0.3) { const A = pts[i][s], B = pts[(i + 1) % n][s]; g.lineW(x + A[0], y, A[1], x + B[0], y, B[1], col, 1, a * 0.8); }
  }
}
// the ultimate's drawings (live/ult.js KITS.copycat reads them through SCRIPTS.copycat.ultDraw)
const ULT = { pane, crack, GLASS, PW, PH };

// one copy's stamp: its pane rises out of the floor round it, a ring on the floor, a few glass flecks, a glint off his hand
const stamp = (i) => [
  { t: TS[i], d: 0.34, pass: 'split', tag: 'waves', fn: (g, lt, C) => { const p = cp(C, i); g.wave({ x: p.x, y: p.y, lt, dur: 0.32, r0: 0.4, r1: 2.6, w0: 2, cols: [P.core, P.hot, P.mid], kind: 'poly', n: 4, rot: TAU / 8, split: true }); } },
  { t: TS[i], d: 0.5, pass: 'split', tag: 'debris', fn: (g, lt, C) => { const p = cp(C, i); g.parts({ x: p.x, y: p.y, z: [0.5, 6], lt, n: 9, seed: C.seed + 10 + i, shape: 'shard', radial: false, r: [0.2, 1.3], speed: [0.3, 2.5], up: [0.5, 3], drag: 2, grav: 3, spin: 3, life: [0.3, 0.6], size: [1, 3], cols: GLASS, core: P.core, glow: P.hot, glowK: 0.5, split: true }); } },
  { t: TS[i] - 0.03, d: 0.22, pass: 'front', tag: 'light', fn: (g, lt, C) => { const h = jnt(C, i === 1 ? 'ball' : 'handS', J); g.glint({ x: h.x, y: h.y, z: h.z, lt, dur: 0.22, r: 5, col: P.core, glow: P.hot }); } },
];

export default {
  id: 'copycat', name: 'copycat.perfectCopy', dur: 3.2, tail: 2.4, pal: P, ultDraw: ULT,
  title: { t: 2.6, d: 0.55, text: 'PERFECT COPY', scale: 2, y: 0.8, pal: ['#ffffff', P.hot], bar: P.mid },

  // ---------------------------------------------------------------- the body: four distinct moves, a gather, a release
  body: {
    face: [[0, 0.15], [0.3, 0.15], [0.56, 0.6, 'io'], [0.67, 0.6], [0.94, 0, 'io'], [1.05, 0], [1.3, -0.55, 'io'], [1.41, -0.55], [1.64, 0.85, 'io'], [1.77, 0.85], [T_P, 0, 'io'], [3.2, 0]],
    crouch: [[0, 0.1], [0.3, 0.14], [0.5, 0.5, 'out3'], [0.67, 0.44], [0.86, 0.3, 'io'], [1.05, 0.3], [1.27, 0.6, 'io'], [1.41, 0.56], [1.62, 0.86, 'io'], [1.77, 0.82], [2.0, 0.7, 'io'], [T_P + 0.04, 0.9, 'io'], [T_M, 0.5, 'snap'], [T_X, 0.2, 'snap'], [2.7, 0.2, 'back'], [3.2, 0.1]],
    // (the shot set comes off a small hop: down at 1.0; the pull ends in a hop onto both feet at the stack)
    lift: [[0, 0], [0.84, 0], [0.92, 0.24, 'out3'], [1.0, 0, 'in'], [T_P + 0.04, 0], [T_P + 0.15, 0.22, 'out'], [T_M, 0, 'in']],
    wide: [[0, 0], [0.3, 0.05], [0.58, 0.26, 'out3'], [0.9, 0.1], [1.3, 0.36, 'io'], [1.62, 0.78, 'io'], [1.8, 0.78], [T_P, 0.3, 'io'], [T_M, 0.5, 'snap'], [3.0, 0.1], [3.2, 0]],
    lf: [[0, 0], [0.3, -0.12, 'io'], [0.54, 0.42, 'out3'], [0.67, 0.4], [0.92, -0.06, 'io'], [1.05, -0.04], [1.3, 0.16, 'io'], [1.62, 0.2, 'io'], [1.8, 0.18], [T_P + 0.04, 0.12, 'io'], [T_M, -0.14, 'snap'], [2.8, 0, 'out3']],
    lr: [[0, 0], [1.05, 0], [1.3, 0.55, 'io'], [1.41, 0.52], [1.64, -0.3, 'io'], [1.8, -0.3], [T_P, 0, 'io']],
    twist: [[0, 0], [0.3, -0.1], [0.56, 0.3, 'out3'], [0.67, 0.28], [0.94, 0, 'io'], [1.3, -0.32, 'io'], [1.41, -0.3], [1.64, 0.34, 'io'], [1.8, 0.3], [T_P, 0, 'io'], [T_M, -0.12, 'snap'], [2.8, 0, 'out3']],
    // the hips lead every move a hair before the shoulders, and snap square at the stack
    hip: [[0, 0], [0.3, -0.12, 'io'], [0.56, 0.34, 'snap'], [0.67, 0.3], [0.94, 0, 'io'], [1.28, -0.4, 'io'], [1.41, -0.36], [1.62, 0.36, 'io'], [1.8, 0.3], [T_P, -0.22, 'io'], [T_M, 0.1, 'snap'], [2.8, 0, 'out3']], hipLag: 0.05, hipFollow: 0.75,
    // the crossover: the ball goes from the strong hand to the weak hand at 1.3, back again in the slide
    ballSide: [[0, 1], [1.18, 1], [1.32, -1, 'snap'], [1.6, -1], [1.72, 1, 'io'], [3.2, 1]],
    nod: [[0, 0.3], [0.3, 0.4], [0.58, 0.5, 'out3'], [0.94, -0.35, 'io'], [1.05, -0.3], [1.3, 0.55, 'io'], [1.64, 0.3, 'io'], [1.9, 0.5, 'io'], [T_P + 0.04, 0.7], [T_M, -0.55, 'snap'], [2.8, 0.05, 'out3'], [3.2, 0.1]],
    jit: [[1.9, 0], [T_P, 0.04, 'in'], [T_M - 0.01, 0.06], [T_M, 0, HOLD], [3.2, 0]],
    // strong hand: jab forward / ball set overhead / low across the body / out wide / gathered / flung open at the burst
    hS: [[0, [0.2, 0.5, -1.9]], [0.3, [0.05, 0.55, -1.6], 'io'], [0.58, [1.25, 0.35, -0.35], 'snap'], [0.67, [1.2, 0.35, -0.4]], [0.95, [0.35, 0.3, 2.3], 'io'], [1.05, [0.35, 0.3, 2.35]], [1.31, [0.95, -0.5, -1.5], 'out3'], [1.41, [0.9, -0.5, -1.55]], [1.66, [0.4, 1.85, -0.5], 'out3'], [1.78, [0.4, 1.85, -0.5]], [T_P + 0.04, [0.95, 0.12, -0.3], 'io'], [T_M, [0.8, 0.3, 0.2], 'snap'], [T_X, [0.3, 2.05, 0.75], 'snap'], [2.75, [0.3, 1.45, -0.7], 'back'], [3.1, [0.2, 0.5, -1.9]]],
    hW: [[0, [0.2, 0.5, -1.9]], [0.3, [0.05, 0.5, -1.7], 'io'], [0.58, [0.5, 0.9, -0.7], 'out3'], [0.67, [0.5, 0.9, -0.75]], [0.95, [0.35, 0.2, 2.0], 'io'], [1.05, [0.35, 0.2, 2.05]], [1.31, [0.3, 1.35, -0.9], 'out3'], [1.41, [0.3, 1.35, -0.95]], [1.66, [0.4, 1.85, -0.5], 'out3'], [1.78, [0.4, 1.85, -0.5]], [T_P + 0.04, [0.95, -0.12, -0.3], 'io'], [T_M, [0.8, -0.3, 0.2], 'snap'], [T_X, [0.3, 2.05, 0.75], 'snap'], [2.75, [0.3, 1.45, -0.7], 'back'], [3.1, [0.2, 0.5, -1.9]]],
    pS: [[0, 1]], pW: [[0, 1]],
    // feet: the jab (strong foot up and planted at the first stamp), the lean (weak foot planted at the third), the slide
    // (strong foot planted at the fourth); both feet together on the hop
    fS: [[0, [0.05, 0.5, 0]], [0.3, [-0.2, 0.5, 0]], [0.46, [0.5, 0.55, 0.26], 'out'], [0.58, [0.95, 0.6, 0], 'in'], [0.67, [0.95, 0.6, 0]], [0.94, [0.12, 0.45, 0], 'io'], [1.3, [0.55, 0.95, 0], 'io'], [1.55, [0.35, 1.15, 0.24], 'out'], [1.7, [0.2, 1.35, 0], 'in'], [1.8, [0.2, 1.3, 0]], [T_P, [0.05, 0.6, 0], 'io'], [T_M, [0.1, 0.95, 0], 'snap'], [3.0, [0.05, 0.5, 0]]],
    fW: [[0, [-0.05, 0.5, 0]], [0.3, [-0.05, 0.5, 0]], [0.58, [-0.3, 0.6, 0], 'out3'], [0.94, [-0.12, 0.45, 0], 'io'], [1.12, [-0.12, 0.45, 0]], [1.22, [-0.3, 0.38, 0.24], 'out'], [1.34, [-0.45, 0.3, 0], 'in'], [1.64, [-0.2, 1.3, 0], 'out3'], [T_P, [-0.05, 0.6, 0], 'io'], [T_M, [-0.1, 0.95, 0], 'snap'], [3.0, [-0.05, 0.5, 0]]],
    fSon: [[0, 0], [0.28, 1], [2.9, 1], [3.15, 0]], fWon: [[0, 0], [0.28, 1], [2.9, 1], [3.15, 0]],
  },

  // ---------------------------------------------------------------- the camera: wide on the two of them, a slow arc round the doubles, a snap at the stack
  lens: {
    z: [[0, 1], [0.24, 0.82, 'crit'], [0.48, 0.84], [0.78, 1.36, 'push'], [1.9, 1.5, 'io'], [T_P, 1.6, 'io3'], [T_M - 0.02, 1.68], [T_M + 0.03, 1.95, 'snap'], [T_X + 0.02, 1.82, 'snap'], [2.75, 1.5, 'out3'], [3.1, 1.36, 'io'], [3.16, 1, 'io']],
    target: [[0, 'hero'], [0.24, 'pair:defender', 'crit'], [0.48, 'pair:defender'], [0.78, 'hero', 'io'], [3.16, 'hero']],
    ox: [[0, 0], [0.48, 0], [1.0, -0.04, 'io'], [1.9, 0.09, 'io'], [T_M, 0.03], [3.1, 0.0, 'io'], [3.16, 0]],
    oy: [[0, 0], [0.48, 0], [0.9, 0.05, 'io'], [T_M, 0.09], [3.16, 0]],
    roll: [[0, 0], [0.48, 0], [0.9, -1.4, 'io'], [1.9, 1.6, 'io'], [T_M - 0.02, 1.7], [T_M + 0.04, -1.1, 'snap'], [2.9, 0, 'out3']],
    fz: [[0, 3.3], [0.5, 3.0, 'io'], [T_P, 3.6, 'io'], [T_M + 0.04, 2.7, 'snap'], [3.0, 3.3]],
  },
  shake: [
    ...TS.map((t, i) => ({ t, amp: 1.1, f: 15, d: 12, ang: i % 2 ? 0.3 : -0.3 })),                 // light: each copy lands softly
    { t: T_M, amp: 1.8, f: 18, d: 14, ang: 0.2 },                                                     // the crack: a tight tick
    { t: T_X, amp: 4.2, f: 13, d: 8, ang: 0.3, roll: 0.5 },                                          // the burst
  ],
  kick: [{ t: T_X, amp: 6, dir: 'back', f: 11, damp: 0.7, roll: 0.6 }],                               // glass flying at the lens

  // ---------------------------------------------------------------- light: near black with a cool edge; gold on the copies
  stage: {
    col: '#06070c',
    dark: [[0, 0], [0.24, 0.5, 'out'], [0.48, 0.55], [0.8, 0.9, 'io'], [T_P, 0.94], [T_X, 0.66, HOLD], [2.65, 0.86, 'out3'], [3.0, 0.7], [3.16, 0, 'io']],
    pool: [[0, 60], [0.48, 60], [0.8, 30, 'io'], [1.7, 34, 'io'], [T_P, 30], [T_X, 56, HOLD], [3.0, 40], [3.16, 80]],
    bars: [[0, 0], [0.22, 0.1, 'out3'], [2.95, 0.1], [3.16, 0, 'io']],
    rimCol: GLASS[1], rim: [[0, 0], [0.5, 0.5], [T_P, 0.8], [T_M, 1, HOLD], [2.9, 0.5], [3.16, 0]],
    floorCol: P.mid, floor: [[0, 0], [0.5, 0.14], [1.7, 0.2], [T_X, 0.8, HOLD], [2.8, 0.3], [3.16, 0]],
    floorR: [[0, 3], [T_X - 0.01, 3.4], [T_X, 6.5, HOLD], [3.2, 4]],
    vignCol: '#020308', vign: [[0, 0], [0.24, 0.4], [0.8, 0.72, 'io'], [2.95, 0.72], [3.16, 0]],
  },
  aura: {
    k: [[0.4, 0], [1.8, 0.2, 'io'], [T_P + 0.04, 0.55, 'in'], [T_M, 0.7], [T_X, 1.25, HOLD], [2.75, 0.85, 'out'], [3.1, 0, 'io']],
    h: 15, amp: 0.8, speed: 0.8, side: 2, w: 2, cols: [P.core, P.hot, P.mid, P.deep, P.dark],
  },
  // (no flat silhouette frame: the climax is the glass cracking and bursting in front of him)
  flash: [{ t: T_X, d: 0.03, col: '#e8f4ff', a: 0.45 }],
  lines: [],

  plant: {
    sfx: 'live.copycat.tap', v: 0.5,
    fx: [{ d: 0.4, pass: 'ground', tag: 'ground', fn: (g, lt, C, it) => { const u = o3(lt / 0.2), a = 1 - sat((lt - 0.12) / 0.28); g.ring({ x: it.x, y: it.y, r: 0.25 + 0.6 * u, w: 1, col: it.plant.i % 2 ? GLASS[1] : P.hot, alpha: a, kind: 'poly', n: 4, rot: TAU / 8 }); } }],
  },
  cues: [
    { t: 0.0, sfx: 'live.copycat.hush', v: 0.9 },
    { t: 0.1, sfx: 'live.copycat.scan', v: 0.6 },
    // his four moves, each one left standing. (stamped from the moment of the move; held to the pull; then pulled home)
    ...TS.map((t, i) => ({ t, ghost: { col: i % 2 ? P.hot : P.mid, tint: 0.42, life: T_P - t, hold: T_P - t, alpha: 0.9, dx: D[i][0], dy: D[i][1] }, at: t - 0.02 })),
    ...TS.map((t, i) => ({ t, sfx: 'live.copycat.stamp', v: 0.6 + i * 0.1, pitch: 1 + i * 0.19 })),
    ...TS.map((t, i) => ({ t: T_P, ghost: { col: i % 2 ? P.hot : P.mid, tint: 0.42, life: PD, hold: PD, alpha: 0.9, dx: D[i][0], dy: D[i][1], vx: -D[i][0] / PD, vy: -D[i][1] / PD }, at: t - 0.02 })),
    { t: 1.78, sfx: 'live.copycat.sweep', v: 0.7 },
    { t: T_P - 0.02, sfx: 'live.copycat.pull', v: 0.9 },
    { t: T_M - 0.005, ghost: { col: P.core, tint: 1, life: 0.1, alpha: 0.35, add: true, front: true }, at: 2.0 },
    { t: T_M, sfx: 'live.copycat.crack', v: 0.9 },
    { t: T_X, sfx: 'live.copycat.merge', v: 1 },
    { t: 2.66, sfx: 'live.copycat.after', v: 0.7 },
  ],

  // ---------------------------------------------------------------- effects
  fx: [
    // -- ESTABLISHMENT: he reads his man. A pale bracket frames the defender, a scan line runs down him, then a gold
    //    thread from the man's chest to his own head
    { t: 0.06, d: 0.7, pass: 'front', tag: 'light', fn: (g, lt, C) => {
      const d = C.subject ? C.subject('defender', S1) : null;
      if (!d || Math.hypot(d.x - C.x, d.y - C.y) < 2) return;
      const a = 1 - sat((lt - 0.5) / 0.2), u = sat(lt / 0.12), w = 1.6 * u, top = 7.2, s = 0.7;
      for (const sx of [-1, 1]) for (const sz of [0, 1]) {                                          // four corner brackets
        const x = d.x + sx * w, z = sz ? top : 0.1, xi = x - sx * s, zi = sz ? top - s : 0.1 + s;
        g.lineW(x, d.y, z, xi, d.y, z, GLASS[0], 1, a); g.lineW(x, d.y, z, x, d.y, zi, GLASS[0], 1, a);
      }
      const sz = top * (1 - sat((lt - 0.08) / 0.32));                                                // the scan, top to bottom
      if (lt > 0.08 && lt < 0.42) { g.lineW(d.x - w, d.y, sz, d.x + w, d.y, sz, GLASS[1], 1, a); g.lineW(d.x - w, d.y, sz + 0.15, d.x + w, d.y, sz + 0.15, P.hot, 1, a * 0.5); }
      if (lt > 0.36) { const h = jnt(C, 'head', J), k = sat((lt - 0.36) / 0.1); g.lineW(d.x, d.y, 4.2, lerp(d.x, h.x, k), lerp(d.y, h.y, k), lerp(4.2, h.z, k), P.hot, 1, a); }
    } },

    // -- each copy stands in its pane of glass: it rises out of the floor at the stamp, holds, then slides home with the
    //    copy (the panes in front of him draw in front, the ones behind him behind)
    ...[0, 1, 2, 3].map((i) => ({ t: TS[i], d: T_M - TS[i] + 0.02, pass: 'split', tag: 'props', fn: (g, lt, C) => {
      const T = lt + TS[i], q = cpAt(C, i, T);
      if ((g.pass === 'back') !== (q.y < C.y + 0.1)) return;
      const rise = o3(lt / 0.14), a = (g.pass === 'front' ? 0.75 : 1) * (0.85 + 0.15 * q.k);
      pane(g, q.x, q.y + 0.35, PW, PH, a, rise, g.pass === 'front' ? 0.2 : 0.35);
    } })),
    // the tethers and the floor marks: each copy is tied to him by a thin dashed line and stands in a square of light
    ...[0, 1, 2, 3].map((i) => ({ t: TS[i], d: T_M - TS[i] + 0.05, pass: 'back', tag: 'ground', fn: (g, lt, C) => {
      const T = lt + TS[i], q = cpAt(C, i, T), grow = sat(lt / 0.16), out = 1 - sat((T - T_M + 0.04) / 0.08);
      g.floorLine({ x0: C.x, y0: C.y, x1: q.x, y1: q.y, u: grow, col: P.mid, dash: 0.55, alpha: 0.6 * out, glow: P.deep, w: 1 });
      g.ring({ x: q.x, y: q.y, r: 1.25, w: 1, col: P.hot, alpha: grow * out, kind: 'poly', n: 4, rot: TAU / 8 });
    } })),
    ...stamp(0), ...stamp(1), ...stamp(2), ...stamp(3),

    // -- the moves: pale flecks of glass come off his real hands as he works
    { t: 0.5, d: T_P - 0.5, pass: 'split', tag: 'sparks', fn: (g, lt, C) => { const h = jnt(C, 'handS', J); g.parts({ x: h.x, y: h.y, z: h.z, lt, n: 3, seed: C.seed + 1 + Math.floor(lt / 0.08), shape: 'vline', radial: false, r: 0.1, up: [0.4, 1.4], life: [0.2, 0.35], len: 3, size: 1, cols: [P.core, P.hot, GLASS[1]], split: true }); } },

    // -- the mirror line sweeps across the floor and glints off each pane it passes
    { t: 1.76, d: 0.6, pass: 'front', tag: 'energy', fn: (g, lt, C) => {
      const u = o3(lt / 0.5), x = C.x + C.m * lerp(-7.5, 7.5, u), a = lt < 0.5 ? 1 : 1 - sat((lt - 0.5) / 0.1);
      g.floorLine({ x0: x, y0: C.y - 5, x1: x, y1: C.y + 5, u: 1, col: P.core, w: 1, alpha: a, glow: GLASS[1] });
      for (let i = 0; i < 4; i++) { const p = cp(C, i), s = p.x - x; if (Math.abs(s) < 0.9) g.glint({ x: p.x - PW / 2 + 0.3, y: p.y + 0.35, z: PH - 0.6, lt: (0.9 - Math.abs(s)) * 0.3, dur: 0.3, r: 6, col: P.core, glow: GLASS[1] }); }
    } },

    // -- THE PULL (2.12): every copy comes home with its pane
    { t: T_P, d: PD + 0.04, pass: 'split', tag: 'energy', fn: (g, lt, C) => g.gather({ x: C.hx, y: C.hy, z: 3.2, lt, n: 24, seed: C.seed + 4, dur: [0.16, 0.24], stagger: 0.04, r: [3.2, 5.4], z0: [0, 5], swirl: 0.2, pow: 2.2, len: 0.07, cols: [GLASS[2], GLASS[1], P.hot, P.core], core: P.core, split: true, y0: C.hy }) },

    // -- THE STACK (2.36): one sheet of glass in front of him, the four panes landing in it one over another; it cracks
    //    from his chest out; it holds; it BURSTS (2.53)
    { t: T_M - 0.02, d: T_X - T_M + 0.04, pass: 'front', tag: 'props', fn: (g, lt, C) => {
      const y = C.y + 0.9, k = sat(lt / 0.06), w = 4.2, h = PH + 2.4;
      // (the four panes land one over another: their frames close in to one, the glass body drawn once, thin)
      for (let i = 0; i < 4; i++) { const off = (1 - k) * (i - 1.5) * 0.9; if (off) pane(g, C.x + off, y, w, h, 0.5, 1, 0); }
      pane(g, C.x, y, w, h, 0.9, 1, 0.1);
      const ch = jnt(C, 'chest', J), cz = Math.max(1.5, Math.min(h - 1, ch.z)), u = o3((lt - 0.02) / 0.07);
      crack(g, C.x + 0.1, y, w, h, cz - 0.12, u, 1, C.seed + 31, GLASS[3]);                       // a dark line under each crack
      crack(g, C.x, y, w, h, cz, u, 1, C.seed + 31, GLASS[0]);
      if (lt > 0.02 && lt < 0.12) g.glint({ x: ch.x, y, z: cz, lt: lt - 0.02, dur: 0.1, r: 7, col: '#ffffff', glow: GLASS[1] });
    } },
    // the burst: glass toward the camera (big flat panes of it tumbling), gold underneath, a square ring on the floor
    { t: T_X, d: 1.0, pass: 'split', tag: 'debris', fn: (g, lt, C) => g.parts({ x: C.x, y: C.y + 0.9, z: [0.4, 6.5], lt, n: 30, seed: C.seed + 5, shape: 'shard', radial: false, r: [0, 1.4], speed: [4, 11], up: [1, 6], grav: 22, drag: 1.4, ysq: 0.6, spin: 7, life: [0.5, 0.95], size: [3, 6], cols: GLASS, core: '#ffffff', split: true, fixed: true }) },
    { t: T_X, d: 0.7, pass: 'split', tag: 'sparks', fn: (g, lt, C) => g.parts({ x: C.x, y: C.y, z: 0.2, lt, n: 26, seed: C.seed + 6, shape: 'streak', speed: [4, 13], up: [4, 14], grav: 32, drag: 1.8, life: [0.22, 0.5], len: 0.04, cols: [P.core, P.hot, P.mid, P.deep], core: P.core, glow: P.mid, split: true }) },
    { t: T_X, d: 0.5, pass: 'ground', tag: 'waves', fn: (g, lt, C) => { const u = o3(lt / 0.4), a = 1 - sat((lt - 0.25) / 0.25); g.ring({ x: C.x, y: C.y, r: 0.6 + 6.6 * u, w: 2, col: P.hot, alpha: a, kind: 'poly', n: 4, rot: TAU / 8 }); g.ring({ x: C.x, y: C.y, r: 0.5 + 4.2 * u, w: 1, col: GLASS[0], alpha: a, kind: 'poly', n: 4, rot: TAU / 8 }); } },
    { t: T_X, d: 0.3, pass: 'front', tag: 'light', fn: (g, lt, C) => { const h = jnt(C, 'handS', J); g.glint({ x: h.x, y: h.y, z: h.z, lt, dur: 0.26, r: 8, col: P.core, glow: P.hot }); } },

    // -- after: the glass lies on the floor round him (flat glinting chips), gold flecks lift off him
    { t: T_X + 0.35, d: 3.2 - T_X - 0.35, pass: 'ground', tag: 'ground', fn: (g, lt, C) => {
      const c = g.c, a = 1 - sat((lt - 0.2) / 0.4);
      for (let i = 0; i < 18; i++) {
        const ang = hsh(C.seed + 40, i, 0) * TAU, r = 1.4 + hsh(C.seed + 40, i, 1) * 4.2, x = Math.round(g.X(C.x + Math.cos(ang) * r)), y = Math.round(g.Y(C.y + 0.6 + Math.sin(ang) * r * 0.6, 0));
        c.globalAlpha = q8(a); c.fillStyle = GLASS[(i % 3)]; c.fillRect(x, y, 2 + (i % 2), 1);
        if ((Math.floor(lt * 9) + i) % 7 === 0) { c.fillStyle = '#ffffff'; c.fillRect(x, y - 1, 1, 1); }
      }
      c.globalAlpha = 1;
    } },
    { t: T_X + 0.1, d: 2.2 - 0.2, pass: 'split', tag: 'sparks', fn: (g, lt, C) => g.parts({ x: C.hx, y: C.hy, lt, n: 16, seed: C.seed + 8, shape: 'ember', radial: false, r: [0.3, 3.2], z: [0, 1.5], up: [1.4, 4], turb: 0.2, life: [0.6, 1.2], loop: 0.9, until: 1.0, size: 1, cols: [P.core, P.hot, P.mid, P.deep], glow: P.deep, split: true }) },
  ],
  sounds: {
    'live.copycat.hush': (s) => {                                                  // a held air, a faint high shimmer
      s.sweep(3200, 700, 0.9, { gain: 0.07, q: 2, attack: 0.4 });
      s.osc('sine', 130, 110, 0.9, { gain: 0.2, attack: 0.4 });
      s.bell(2093, 0.8, { gain: 0.03, index: 0.8, ratio: 2, at: 0.1 });
      return 1.0;
    },
    'live.copycat.scan': (s) => {                                                  // reading his man: a thin rising tone, a few ticks
      s.osc('sine', 1400, 2400, 0.4, { gain: 0.04, attack: 0.05 });
      for (let i = 0; i < 5; i++) s.noise(0.008, { type: 'highpass', f0: 7000, gain: 0.08, at: i * 0.07 });
      return 0.45;
    },
    'live.copycat.tap': (s) => {                                                   // a foot down: a glass tap and a soft knock
      s.noise(0.01, { type: 'highpass', f0: 6800, gain: 0.16, attack: 0.0005 });
      s.osc('sine', 150, 80, 0.06, { gain: 0.2 });
      return 0.08;
    },
    'live.copycat.stamp': (s) => {                                                 // a copy appears: glass tap and a soft bell
      s.noise(0.012, { type: 'highpass', f0: 6500, gain: 0.3, attack: 0.0005 });
      s.bell(1318, 0.5, { gain: 0.1, index: 1.5, ratio: 2 });
      s.bell(1976, 0.4, { gain: 0.05, index: 1.0, ratio: 2, at: 0.03 });
      s.sweep(500, 3000, 0.14, { gain: 0.05, q: 3, attack: 0.1 });
      s.osc('sine', 98, 62, 0.14, { gain: 0.25 });
      return 0.6;
    },
    'live.copycat.sweep': (s) => {                                                 // the mirror line crossing the floor
      s.sweep(1200, 6200, 0.5, { gain: 0.07, q: 6, attack: 0.3 });
      s.bell(3136, 0.5, { gain: 0.03, index: 0.8, ratio: 2 });
      s.osc('sine', 880, 1760, 0.5, { gain: 0.03, attack: 0.3 });
      return 0.6;
    },
    'live.copycat.pull': (s) => {                                                  // everything inhaled: a rising rush
      s.sweep(260, 3600, 0.26, { gain: 0.2, q: 2, attack: 0.2 });
      s.osc('sine', 80, 260, 0.26, { gain: 0.3, attack: 0.2 });
      s.osc('sawtooth', 160, 520, 0.26, { gain: 0.03, attack: 0.2, lp: 1800 });
      s.crackle(0.26, { rate: 80, gain: 0.1, f0: 5200 });
      return 0.3;
    },
    'live.copycat.crack': (s) => {                                                 // the stack lands and cracks: a hard tick, splintering
      s.noise(0.012, { type: 'highpass', f0: 5200, gain: 0.5, attack: 0.0003 });
      s.crackle(0.14, { rate: 160, gain: 0.2, f0: 7000 });
      s.osc('sine', 220, 120, 0.08, { gain: 0.3 });
      s.metal(3800, 0.12, { gain: 0.04 });
      return 0.18;
    },
    'live.copycat.merge': (s) => {                                                 // the burst: transient, a gold chord, glass raining
      s.noise(0.025, { type: 'highpass', f0: 4200, gain: 0.6, attack: 0.0005 });
      s.osc('sine', 110, 38, 0.6, { gain: 0.7, attack: 0.003 });
      s.noise(0.45, { type: 'lowpass', f0: 2400, f1: 200, gain: 0.3, attack: 0.004 });
      [523.3, 784, 1046.5, 1568].forEach((f, i) => s.bell(f, 1.0, { gain: 0.07, index: 1.3, ratio: 2, at: 0.01 + i * 0.03 }));
      s.crackle(0.6, { rate: 90, gain: 0.14, f0: 6000, at: 0.04 });
      s.metal(1400, 0.2, { gain: 0.03, at: 0.02 });
      return 1.2;
    },
    'live.copycat.after': (s) => {                                                 // glass settling: a few quiet notes
      [2093, 2637, 1760, 3136].forEach((f, i) => s.bell(f, 0.5, { gain: 0.03, index: 0.9, ratio: 2, at: i * 0.17 }));
      s.sweep(2600, 500, 0.7, { gain: 0.04, q: 1.6, attack: 0.3 });
      s.osc('sine', 82, 70, 0.7, { gain: 0.15, attack: 0.2 });
      return 0.9;
    },
  },
};
