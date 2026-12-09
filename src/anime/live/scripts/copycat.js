// live/scripts/copycat.js - COPYCAT's Awakening, "Perfect Copy", with the real player.
// The idea: DOUBLES. He runs four quick moves of his own game (a jab step, a shot set, a crossover lean, a defensive
// slide) and each one leaves a translucent gold copy of his real body standing where it happened, tied to him by a
// thin line. Four copies in four different poses around the real one. A mirror line sweeps the floor, pale glass hangs
// in the air, and then every copy is pulled back into him at once: one gold-white flash, one impact frame, a clean
// square frame of light going out. The copies are stamps of his own animation: they never play and never touch a ball.
// Reference (docs/research/cine-vfx-breakdown.md s.12, observed): a pale cage, gold flame first then blue, slow petals,
// a one-frame pale flood. Adapted: the copies, tethers, mirror line and glass are ours (the directive).
import { TAU, sat, lerp } from '../kit.js';

const P = { core: '#fffdf0', hot: '#ffe27a', mid: '#f5b800', deep: '#a8680a', dark: '#2a1804', ink: '#0b0701', bright: '#ffe27a' };
const GLASS = ['#f4fbff', '#cfe6ff', '#9ec4ee'];
const HOLD = 'hold';
const TS = [0.62, 0.98, 1.34, 1.7];                                  // each move's peak, and when its copy is stamped
const D = [[-6.4, 0.9], [6.4, 0.5], [-3.5, -3.4], [3.6, -3.3]];       // where each copy stands (feet: stage x, y toward the camera)
const T_P = 2.12, PD = 0.24, T_M = T_P + PD;                          // the pull begins; the copies arrive; the merge
const o3 = (u) => 1 - (1 - sat(u)) ** 3;
const cp = (C, i) => ({ x: C.x + C.m * D[i][0], y: C.y + D[i][1] });
// where copy i is at time T (still, then pulled home in a straight line)
const cpAt = (C, i, T) => { const k = sat((T - T_P) / PD); return { x: C.x + C.m * D[i][0] * (1 - k), y: C.y + D[i][1] * (1 - k), k }; };

// one copy's stamp: a bright vertical line where he appears, a ring on the floor, a few pale flecks
const stamp = (i) => [
  { t: TS[i], d: 0.3, pass: 'front', tag: 'energy', fn: (g, lt, C) => { const p = cp(C, i), k = 1 - sat(lt / 0.3); g.beam({ x: p.x, y: p.y, z0: 0, z1: 11 * sat(lt / 0.06), w: lt < 0.08 ? 3 : 1, cols: [P.core, P.hot], alpha: k }); } },
  { t: TS[i], d: 0.34, pass: 'split', tag: 'waves', fn: (g, lt, C) => { const p = cp(C, i); g.wave({ x: p.x, y: p.y, lt, dur: 0.32, r0: 0.4, r1: 2.8, w0: 2, cols: [P.core, P.hot, P.mid], split: true, glow: P.mid, glowA: 0.2 }); } },
  { t: TS[i], d: 0.5, pass: 'split', tag: 'debris', fn: (g, lt, C) => { const p = cp(C, i); g.parts({ x: p.x, y: p.y, z: [0.5, 6], lt, n: 9, seed: C.seed + 10 + i, shape: 'shard', radial: false, r: [0.2, 1.3], speed: [0.3, 2.5], up: [0.5, 3], drag: 2, grav: 3, spin: 3, life: [0.3, 0.6], size: [1, 3], cols: GLASS, core: P.core, glow: P.hot, glowK: 0.5, split: true }); } },
];

export default {
  id: 'copycat', name: 'copycat.perfectCopy', dur: 3.2, tail: 2.4, pal: P,
  title: { t: 2.5, d: 0.65, text: 'PERFECT COPY', scale: 2, y: 0.8, pal: ['#ffffff', P.hot], bar: P.mid },

  // ---------------------------------------------------------------- the body: four distinct moves, a gather, a release
  body: {
    face: [[0, 0.15], [0.3, 0.15], [0.56, 0.6, 'io'], [0.67, 0.6], [0.94, 0, 'io'], [1.05, 0], [1.3, -0.55, 'io'], [1.41, -0.55], [1.64, 0.85, 'io'], [1.77, 0.85], [T_P, 0, 'io'], [3.2, 0]],
    crouch: [[0, 0.1], [0.3, 0.14], [0.5, 0.5, 'out3'], [0.67, 0.44], [0.9, 0.26, 'io'], [1.05, 0.3], [1.27, 0.6, 'io'], [1.41, 0.56], [1.62, 0.86, 'io'], [1.77, 0.82], [2.0, 0.7, 'io'], [T_P + 0.04, 0.9, 'io'], [T_M, 0.1, 'snap'], [2.7, 0.2, 'back'], [3.2, 0.1]],
    wide: [[0, 0], [0.3, 0.05], [0.58, 0.26, 'out3'], [0.9, 0.1], [1.3, 0.36, 'io'], [1.62, 0.78, 'io'], [1.8, 0.78], [T_P, 0.3, 'io'], [T_M, 0.5, 'snap'], [3.0, 0.1], [3.2, 0]],
    lf: [[0, 0], [0.3, -0.12, 'io'], [0.54, 0.42, 'out3'], [0.67, 0.4], [0.92, -0.06, 'io'], [1.05, -0.04], [1.3, 0.16, 'io'], [1.62, 0.2, 'io'], [1.8, 0.18], [T_P + 0.04, 0.12, 'io'], [T_M, -0.14, 'snap'], [2.8, 0, 'out3']],
    lr: [[0, 0], [1.05, 0], [1.3, 0.55, 'io'], [1.41, 0.52], [1.64, -0.3, 'io'], [1.8, -0.3], [T_P, 0, 'io']],
    twist: [[0, 0], [0.3, -0.1], [0.56, 0.3, 'out3'], [0.67, 0.28], [0.94, 0, 'io'], [1.3, -0.32, 'io'], [1.41, -0.3], [1.64, 0.34, 'io'], [1.8, 0.3], [T_P, 0, 'io'], [T_M, -0.12, 'snap'], [2.8, 0, 'out3']],
    nod: [[0, 0.3], [0.3, 0.4], [0.58, 0.5, 'out3'], [0.94, -0.35, 'io'], [1.05, -0.3], [1.3, 0.55, 'io'], [1.64, 0.3, 'io'], [1.9, 0.5, 'io'], [T_P + 0.04, 0.7], [T_M, -0.55, 'snap'], [2.8, 0.05, 'out3'], [3.2, 0.1]],
    jit: [[1.9, 0], [T_P, 0.04, 'in'], [T_M - 0.01, 0.06], [T_M, 0, HOLD], [3.2, 0]],
    // strong hand: jab forward / ball set overhead / low across the body / out wide / gathered / flung open
    hS: [[0, [0.2, 0.5, -1.9]], [0.3, [0.05, 0.55, -1.6], 'io'], [0.58, [1.25, 0.35, -0.35], 'snap'], [0.67, [1.2, 0.35, -0.4]], [0.95, [0.35, 0.3, 2.3], 'io'], [1.05, [0.35, 0.3, 2.35]], [1.31, [0.95, -0.5, -1.5], 'out3'], [1.41, [0.9, -0.5, -1.55]], [1.66, [0.4, 1.85, -0.5], 'out3'], [1.78, [0.4, 1.85, -0.5]], [T_P + 0.04, [0.95, 0.12, -0.3], 'io'], [T_M, [0.3, 2.05, 0.75], 'snap'], [2.7, [0.3, 1.45, -0.7], 'back'], [3.1, [0.2, 0.5, -1.9]]],
    hW: [[0, [0.2, 0.5, -1.9]], [0.3, [0.05, 0.5, -1.7], 'io'], [0.58, [0.5, 0.9, -0.7], 'out3'], [0.67, [0.5, 0.9, -0.75]], [0.95, [0.35, 0.2, 2.0], 'io'], [1.05, [0.35, 0.2, 2.05]], [1.31, [0.3, 1.35, -0.9], 'out3'], [1.41, [0.3, 1.35, -0.95]], [1.66, [0.4, 1.85, -0.5], 'out3'], [1.78, [0.4, 1.85, -0.5]], [T_P + 0.04, [0.95, -0.12, -0.3], 'io'], [T_M, [0.3, 2.05, 0.75], 'snap'], [2.7, [0.3, 1.45, -0.7], 'back'], [3.1, [0.2, 0.5, -1.9]]],
    pS: [[0, 1]], pW: [[0, 1]],
    fS: [[0, [0.05, 0.5, 0]], [0.3, [-0.2, 0.5, 0]], [0.58, [0.95, 0.6, 0.22], 'out3'], [0.67, [0.95, 0.6, 0.1]], [0.94, [0.12, 0.45, 0], 'io'], [1.3, [0.55, 0.95, 0], 'io'], [1.64, [0.2, 1.35, 0.12], 'out3'], [1.8, [0.2, 1.3, 0]], [T_P, [0.05, 0.6, 0], 'io'], [T_M, [0.1, 0.95, 0], 'snap'], [3.0, [0.05, 0.5, 0]]],
    fW: [[0, [-0.05, 0.5, 0]], [0.3, [-0.05, 0.5, 0]], [0.58, [-0.3, 0.6, 0], 'out3'], [0.94, [-0.12, 0.45, 0], 'io'], [1.3, [-0.45, 0.3, 0], 'io'], [1.64, [-0.2, 1.3, 0], 'out3'], [T_P, [-0.05, 0.6, 0], 'io'], [T_M, [-0.1, 0.95, 0], 'snap'], [3.0, [-0.05, 0.5, 0]]],
    fSon: [[0, 0], [0.28, 1], [2.9, 1], [3.15, 0]], fWon: [[0, 0], [0.28, 1], [2.9, 1], [3.15, 0]],
  },

  // ---------------------------------------------------------------- the camera: a slow arc round the doubles, a snap in at the merge
  lens: {
    z: [[0, 1], [0.3, 1.4, 'out3'], [1.9, 1.52, 'io'], [T_P, 1.6, 'io3'], [T_M - 0.02, 1.68], [T_M + 0.03, 1.95, 'snap'], [2.7, 1.58, 'out3'], [3.1, 1.4, 'io'], [3.16, 1, 'io']],
    ox: [[0, 0], [0.3, -0.09, 'io'], [1.0, -0.04, 'io'], [1.9, 0.09, 'io'], [T_M, 0.03], [3.1, 0.0, 'io'], [3.16, 0]],
    oy: [[0, 0], [0.3, 0.05, 'io'], [T_M, 0.09], [3.16, 0]],
    roll: [[0, 0], [0.3, -1.6, 'io'], [1.9, 1.6, 'io'], [T_M - 0.02, 1.7], [T_M + 0.04, -1.1, 'snap'], [2.9, 0, 'out3']],
    fz: [[0, 3.3], [0.3, 3.0, 'io'], [T_P, 3.6, 'io'], [T_M + 0.04, 2.7, 'snap'], [3.0, 3.3]],
  },
  shake: [
    ...TS.map((t, i) => ({ t, amp: 1.1, f: 15, d: 12, ang: i % 2 ? 0.3 : -0.3 })),                 // light: each copy lands softly
    { t: T_M, amp: 4.6, f: 13, d: 8, ang: 0.3, roll: 0.5 },
  ],

  // ---------------------------------------------------------------- light: near black with a cool edge; gold on the copies
  stage: {
    col: '#06070c',
    dark: [[0, 0], [0.25, 0.9, 'out'], [T_P, 0.94], [T_M, 0.62, HOLD], [2.6, 0.86, 'out3'], [3.0, 0.7], [3.16, 0, 'io']],
    pool: [[0, 60], [0.3, 30], [1.7, 34, 'io'], [T_P, 30], [T_M, 56, HOLD], [3.0, 40], [3.16, 80]],
    bars: [[0, 0], [0.22, 0.1, 'out3'], [2.95, 0.1], [3.16, 0, 'io']],
    rimCol: P.hot, rim: [[0, 0], [0.5, 0.5], [T_P, 0.8], [T_M, 1, HOLD], [2.9, 0.5], [3.16, 0]],
    floorCol: P.mid, floor: [[0, 0], [0.5, 0.14], [1.7, 0.2], [T_M, 0.85, HOLD], [2.8, 0.3], [3.16, 0]],
    floorR: [[0, 3], [T_M - 0.01, 3.4], [T_M, 6.5, HOLD], [3.2, 4]],
    vignCol: '#020308', vign: [[0, 0], [0.25, 0.72], [2.95, 0.72], [3.16, 0]],
  },
  aura: {
    k: [[0.4, 0], [1.8, 0.2, 'io'], [T_P + 0.04, 0.55, 'in'], [T_M, 1.25, HOLD], [2.7, 0.85, 'out'], [3.1, 0, 'io']],
    h: 15, amp: 0.8, speed: 0.8, side: 2, w: 2, cols: [P.core, P.hot, P.mid, P.deep, P.dark],
  },
  flash: [{ t: T_M, d: 0.05, col: '#fff8d8', a: 0.9 }],
  impact: [{ t: T_M + 0.04, d: 0.1, n: 22, frames: [{ bg: '#e8f4ff', sil: P.ink, lines: P.mid }, { bg: '#070608', sil: P.hot, lines: P.deep }] }],
  lines: [{ t: T_M + 0.12, d: 0.3, col: '#cfe6ff', n: 22, inner: 0.46, a: 0.55 }],

  cues: [
    { t: 0.0, sfx: 'live.copycat.hush', v: 0.9 },
    // his four moves, each one left standing. (stamped from the moment of the move; held to the pull; then pulled home)
    ...TS.map((t, i) => ({ t, ghost: { col: i % 2 ? P.hot : P.mid, tint: 0.42, life: T_P - t, hold: T_P - t, alpha: 0.9, dx: D[i][0], dy: D[i][1] }, at: t - 0.02 })),
    ...TS.map((t, i) => ({ t, sfx: 'live.copycat.stamp', v: 0.6 + i * 0.1, pitch: 1 + i * 0.19 })),
    ...TS.map((t, i) => ({ t: T_P, ghost: { col: i % 2 ? P.hot : P.mid, tint: 0.42, life: PD, hold: PD, alpha: 0.9, dx: D[i][0], dy: D[i][1], vx: -D[i][0] / PD, vy: -D[i][1] / PD }, at: t - 0.02 })),
    { t: 1.78, sfx: 'live.copycat.sweep', v: 0.7 },
    { t: T_P - 0.02, sfx: 'live.copycat.pull', v: 0.9 },
    { t: T_M - 0.005, ghost: { col: P.core, tint: 1, life: 0.2, alpha: 0.7, add: true, front: true }, at: 2.0 },
    { t: T_M, sfx: 'live.copycat.merge', v: 1 },
    { t: 2.62, sfx: 'live.copycat.after', v: 0.7 },
  ],

  // ---------------------------------------------------------------- effects
  fx: [
    // -- the tethers and the floor marks: each copy is tied to him by a thin dashed line and stands in a square of light
    ...[0, 1, 2, 3].map((i) => ({ t: TS[i], d: T_M - TS[i] + 0.05, pass: 'back', tag: 'ground', fn: (g, lt, C) => {
      const T = lt + TS[i], q = cpAt(C, i, T), grow = sat(lt / 0.16), out = 1 - sat((T - T_M + 0.04) / 0.08);
      g.floorLine({ x0: C.x, y0: C.y, x1: q.x, y1: q.y, u: grow, col: P.mid, dash: 0.55, alpha: 0.6 * out, glow: P.deep, w: 1 });
      g.ring({ x: q.x, y: q.y, r: 1.25, w: 1, col: P.hot, alpha: grow * out, kind: 'poly', n: 4, rot: TAU / 8 });
      g.ring({ x: q.x, y: q.y, r: 0.8, w: 1, col: P.deep, alpha: grow * out * 0.8, kind: 'poly', n: 4, rot: TAU / 8 });
    } })),
    ...stamp(0), ...stamp(1), ...stamp(2), ...stamp(3),

    // -- the first moves: a few pale flecks of glass come off him as he works
    { t: 0.3, d: T_P - 0.3, pass: 'split', tag: 'sparks', fn: (g, lt, C) => g.parts({ x: C.hx, y: C.hy, z: [1, 6], lt, n: 14, seed: C.seed + 1, shape: 'vline', radial: false, r: [0.3, 1.8], up: [0.6, 1.8], turb: 0.1, life: [0.4, 0.8], loop: 0.8, len: 3, size: 1, cols: [P.core, P.hot, P.mid], glow: P.deep, glowK: 0.5, split: true }) },

    // -- the held beat (1.7 - 2.12): the mirror line sweeps across the floor, glass hangs in the air
    { t: 1.76, d: 0.6, pass: 'front', tag: 'energy', fn: (g, lt, C) => {
      const u = o3(lt / 0.5), x = C.x + C.m * lerp(-7.5, 7.5, u), a = lt < 0.5 ? 1 : 1 - sat((lt - 0.5) / 0.1);
      g.floorLine({ x0: x, y0: C.y - 5, x1: x, y1: C.y + 5, u: 1, col: P.core, w: 1, alpha: a, glow: GLASS[1] });
      g.beam({ x, y: C.y, z0: 0, z1: 12, w: 1, cols: [P.core, GLASS[0]], alpha: 0.85 * a });
      for (let i = 0; i < 4; i++) { const p = cp(C, i), s = p.x - x; if (Math.abs(s) < 0.9) g.glint({ x: p.x, y: p.y, z: 3.2, lt: (0.9 - Math.abs(s)) * 0.3, dur: 0.3, r: 6, col: P.core, glow: GLASS[1] }); }
    } },
    { t: 1.1, d: T_P - 1.1 + 0.3, pass: 'split', tag: 'debris', fn: (g, lt, C) => g.parts({ x: C.x, y: C.y, lt, n: 24, seed: C.seed + 2, shape: 'shard', radial: false, r: [1, 6], z: [1.2, 7], speed: [0, 0.3], up: [-0.1, 0.35], turb: 0.08, spin: 0.6, life: [0.9, 1.3], stagger: 0.7, size: [2, 4], cols: GLASS, core: P.core, glow: GLASS[1], glowK: 0.4, split: true }) },

    // -- THE PULL (2.12): every copy comes home at once
    { t: T_P, d: PD + 0.04, pass: 'split', tag: 'energy', fn: (g, lt, C) => g.gather({ x: C.hx, y: C.hy, z: 3.2, lt, n: 34, seed: C.seed + 4, dur: [0.16, 0.24], stagger: 0.04, r: [3.2, 5.4], z0: [0, 5], swirl: 0.35, pow: 2.2, len: 0.07, cols: [P.deep, P.mid, P.hot, P.core], core: P.core, glow: P.mid, split: true, y0: C.hy }) },
    { t: T_P, d: PD, pass: 'split', tag: 'waves', fn: (g, lt, C) => g.wave({ x: C.x, y: C.y, lt, dur: PD, r0: 6.2, r1: 1.0, ease: 'in3', w0: 1, w1: 2, cols: [P.deep, P.mid, P.hot], kind: 'poly', n: 4, rot: TAU / 8, split: true }) },

    // -- THE MERGE (2.36): one gold-white flash, one clean ring, a square of light going out, glass thrown
    { t: T_M, d: 0.4, pass: 'front', tag: 'light', fn: (g, lt, C) => { const k = 1 - sat(lt / 0.4); g.glow(C.x, C.y, 0.3, 56 * (0.5 + 0.5 * k), P.mid, 0.6 * k, 0.7, 4); g.glint({ x: C.hx, y: C.hy, z: 3.4, lt, dur: 0.26, r: 9, col: P.core, glow: P.hot }); } },
    { t: T_M, d: 0.5, pass: 'split', tag: 'waves', fn: (g, lt, C) => g.wave({ x: C.x, y: C.y, lt, dur: 0.46, r0: 0.5, r1: 9, w0: 3, w1: 1, ease: 'out3', cols: [P.core, P.core, P.hot, P.mid], split: true, glow: P.mid, glowA: 0.22 }) },
    { t: T_M + 0.06, d: 0.5, pass: 'split', tag: 'waves', fn: (g, lt, C) => g.wave({ x: C.x, y: C.y, lt, dur: 0.46, r0: 0.5, r1: 6.4, w0: 1, ease: 'out3', cols: [GLASS[0], GLASS[1], GLASS[2]], split: true }) },
    { t: T_M, d: 0.5, pass: 'ground', tag: 'waves', fn: (g, lt, C) => { const u = o3(lt / 0.4), a = 1 - sat((lt - 0.25) / 0.25); g.ring({ x: C.x, y: C.y, r: 0.6 + 6.6 * u, w: 2, col: P.hot, alpha: a, kind: 'poly', n: 4, rot: TAU / 8 }); g.ring({ x: C.x, y: C.y, r: 0.5 + 4.2 * u, w: 1, col: GLASS[0], alpha: a, kind: 'poly', n: 4, rot: TAU / 8 + 0.0 }); } },
    { t: T_M, d: 1.0, pass: 'split', tag: 'debris', fn: (g, lt, C) => g.parts({ x: C.hx, y: C.hy, z: [1.5, 5], lt, n: 26, seed: C.seed + 5, shape: 'shard', speed: [5, 12], up: [1, 8], grav: 18, drag: 1.6, ysq: 0.6, spin: 5, life: [0.45, 0.9], size: [2, 4], cols: [GLASS[0], GLASS[1], P.hot, P.mid], core: P.core, glow: P.hot, glowK: 0.5, split: true }) },
    { t: T_M, d: 0.6, pass: 'split', tag: 'sparks', fn: (g, lt, C) => g.parts({ x: C.x, y: C.y, z: 0.2, lt, n: 36, seed: C.seed + 6, shape: 'streak', speed: [4, 15], up: [4, 17], grav: 32, drag: 1.8, life: [0.22, 0.55], len: 0.04, cols: [P.core, P.hot, P.mid, P.deep], core: P.core, glow: P.mid, split: true }) },
    { t: T_M, d: 3.0, pass: 'back', tag: 'ground', fn: (g, lt, C) => g.fracture({ x: C.x, y: C.y, lt, dur: 0.12, r: 5.2, n: 10, seed: C.seed + 7, cols: [P.core, P.mid, P.dark], life: 2.4, hot: 0.2, glow: lt < 0.6 }) },
    { t: T_M, d: 3.2, pass: 'ground', tag: 'ground', fn: (g, lt, C) => { const a = 1 - sat((lt - 1.0) / 1.8); g.ring({ x: C.x, y: C.y, r: 1.4, w: 1, col: P.mid, alpha: a, kind: 'poly', n: 4, rot: TAU / 8 }); g.ring({ x: C.x, y: C.y, r: 1.9, w: 1, col: P.deep, alpha: a * 0.8, kind: 'dash', n: 16, frac: 0.5, rot: -lt * 0.2 }); } },

    // -- after: gold flecks lift off him and a few pale glints blink
    { t: T_M + 0.1, d: 2.2, pass: 'split', tag: 'sparks', fn: (g, lt, C) => g.parts({ x: C.hx, y: C.hy, lt, n: 22, seed: C.seed + 8, shape: 'ember', radial: false, r: [0.3, 3.2], z: [0, 1.5], up: [1.4, 4], turb: 0.2, life: [0.6, 1.2], loop: 0.9, until: 1.1, size: 1, cols: [P.core, P.hot, P.mid, P.deep], glow: P.deep, split: true }) },
    { t: T_M + 0.3, d: 1.2, pass: 'front', tag: 'light', fn: (g, lt, C) => { const q = Math.floor(lt / 0.24), u = (lt - q * 0.24) / 0.24, a = (q * 2.4) % TAU; g.glint({ x: C.hx + Math.cos(a) * 1.8, y: C.hy, z: 2 + (q % 4) * 1.2, lt: u * 0.2, dur: 0.2, r: 4, col: GLASS[0], glow: GLASS[1] }); } },
  ],
  sounds: {
    'live.copycat.hush': (s) => {                                                  // a held air, a faint high shimmer
      s.sweep(3200, 700, 0.9, { gain: 0.07, q: 2, attack: 0.4 });
      s.osc('sine', 130, 110, 0.9, { gain: 0.2, attack: 0.4 });
      s.bell(2093, 0.8, { gain: 0.03, index: 0.8, ratio: 2, at: 0.1 });
      return 1.0;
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
    'live.copycat.merge': (s) => {                                                 // transient, a gold chord, glass settling
      s.noise(0.025, { type: 'highpass', f0: 4200, gain: 0.6, attack: 0.0005 });
      s.osc('sine', 110, 38, 0.6, { gain: 0.7, attack: 0.003 });
      s.noise(0.45, { type: 'lowpass', f0: 2400, f1: 200, gain: 0.3, attack: 0.004 });
      [523.3, 784, 1046.5, 1568].forEach((f, i) => s.bell(f, 1.0, { gain: 0.07, index: 1.3, ratio: 2, at: 0.01 + i * 0.03 }));
      s.crackle(0.6, { rate: 90, gain: 0.14, f0: 6000, at: 0.04 });
      s.metal(1400, 0.2, { gain: 0.03, at: 0.02 });
      return 1.2;
    },
    'live.copycat.after': (s) => {                                                 // flecks falling: a few quiet glass notes
      [2093, 2637, 1760, 3136].forEach((f, i) => s.bell(f, 0.5, { gain: 0.03, index: 0.9, ratio: 2, at: i * 0.17 }));
      s.sweep(2600, 500, 0.7, { gain: 0.04, q: 1.6, attack: 0.3 });
      s.osc('sine', 82, 70, 0.7, { gain: 0.15, attack: 0.2 });
      return 0.9;
    },
  },
};
