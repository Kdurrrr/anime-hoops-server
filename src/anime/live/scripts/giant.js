// live/scripts/giant.js - GIANT's Awakening, "Nothing Against Me", with the real player.
// The idea: WEIGHT. He sinks and the air is pulled to him (a held second of pressure), one pink frame, lightning off
// his head, then he lifts a knee and puts his foot through the floor. Everything after the stomp is consequence:
// crater, thrown slabs, dust, a column of energy, the aura standing up around him.
// Reference (docs/research/cine-vfx-breakdown.md s.1, observed): a held dark pose, a single pink bloom frame, red-white
// lightning from the head, a low shot of the stride. Adapted: the stomp, crater and debris are ours (the directive).
import { TAU, ev, sat, lerp, win, EASE } from '../kit.js';
import { stagePt } from './util.js';

const P = { core: '#fff0fa', hot: '#ff9ccb', pink: '#ff5a8c', mag: '#d0248c', mid: '#a03cf0', deep: '#5a1fb0', dark: '#1c0836', ink: '#12041e', bright: '#ff7ab0' };
const T_BLOOM = 1.1, T_LIFT = 1.55, T_STOMP = 2.07;
const FACE = [[0, 0], [0.32, 0.42, 'io'], [3.8, 0.42]];
const sp = (C) => C.R.sp || (C.R.sp = stagePt(C.R, 0.9, 0.55, ev(FACE, T_STOMP, 0)));     // where the foot lands
const SMOKE = ['#c98ab0', '#553a66', '#24142f'];                     // dust in the dark, lit by the energy
const mat = (g, C) => C.R.mat || (C.R.mat = g.materialAt(C.x, C.y));

export default {
  id: 'giant', name: 'giant.awaken', dur: 3.8, tail: 5.4, pal: P,
  title: { t: 2.5, d: 1.05, text: 'NOTHING AGAINST ME', scale: 2, y: 0.8, pal: ['#ffffff', '#ff7ab0'], bar: '#ff5a8c' },

  // ---------------------------------------------------------------- the body
  body: {
    face: FACE,
    crouch: [[0, 0.1], [0.3, 0.25], [1.05, 0.8, 'io'], [1.18, 0.3, 'out3'], [T_LIFT, 0.36], [1.95, 0.12, 'io'], [2.03, 0.1], [2.09, 1, 'snap'], [2.3, 0.96], [2.72, 0.4, 'back'], [3.5, 0.38], [3.8, 0.15]],
    drop: [[2.03, 0], [2.09, 0.6, 'snap'], [2.3, 0.52], [2.66, 0, 'out3']],
    wide: [[0, 0], [0.9, 0.36], [T_LIFT, 0.3], [1.95, 0.08], [2.09, 0.5, 'snap'], [3.5, 0.42], [3.8, 0]],
    lf: [[0, 0], [1.05, 0.32], [1.18, -0.12, 'out3'], [T_LIFT, -0.06], [1.95, -0.5, 'io'], [2.03, -0.52], [2.09, 0.6, 'snap'], [2.3, 0.52], [2.72, -0.14, 'back'], [3.8, 0]],
    lr: [[0, 0], [T_LIFT, 0], [1.95, -0.22, 'io'], [2.09, 0.12, 'snap'], [2.72, 0, 'out3']],
    twist: [[0, 0], [T_LIFT, 0], [1.95, -0.3, 'io'], [2.09, 0.22, 'snap'], [2.72, 0, 'out3']],
    nod: [[0, 0.3], [0.45, 0.95], [1.08, 1], [1.16, 0, 'snap'], [1.9, 0.08], [2.09, 0.95, 'snap'], [2.36, 0.85], [2.68, 0, 'out3'], [3.8, 0.1]],
    jit: [[0.3, 0], [1.06, 0.05], [1.1, 0, 'hold'], [2.08, 0], [2.1, 0.07, 'hold'], [2.36, 0.012], [3.5, 0.014], [3.8, 0]],
    hS: [[0, [0.2, 0.5, -1.9]], [0.9, [0.15, 0.78, -1.6], 'io'], [T_BLOOM, [0.15, 0.82, -1.55]], [1.2, [0.2, 1.6, -0.45], 'out3'], [T_LIFT, [0.2, 1.5, -0.55]], [1.95, [0, 0.75, 2.3], 'io'], [2.03, [-0.12, 0.75, 2.35]], [2.09, [0.85, 1.05, -1.95], 'snap'], [2.3, [0.8, 1.1, -1.9]], [2.72, [0.25, 1.4, -0.8], 'back'], [3.5, [0.25, 1.32, -0.92]], [3.8, [0.2, 0.5, -1.9]]],
    hW: [[0, [0.2, 0.5, -1.9]], [0.9, [0.15, 0.78, -1.6], 'io'], [T_BLOOM, [0.15, 0.82, -1.55]], [1.2, [0.2, 1.6, -0.45], 'out3'], [T_LIFT, [0.2, 1.5, -0.55]], [1.95, [0.1, 0.8, 2.15], 'io'], [2.03, [0, 0.8, 2.2]], [2.09, [0.6, 1.25, -1.8], 'snap'], [2.3, [0.55, 1.3, -1.75]], [2.72, [0.25, 1.4, -0.8], 'back'], [3.5, [0.25, 1.32, -0.92]], [3.8, [0.2, 0.5, -1.9]]],
    pS: [[0, 1]], pW: [[0, 1]],
    fS: [[0, [0.05, 0.5, 0]], [0.9, [0.1, 0.82, 0], 'io'], [T_LIFT, [0.1, 0.8, 0]], [1.95, [0.5, 0.35, 2.4], 'io3'], [2.03, [0.48, 0.35, 2.55]], [2.09, [0.9, 0.55, 0], 'snap'], [3.5, [0.6, 0.8, 0], 'io'], [3.8, [0.05, 0.5, 0]]],
    fW: [[0, [-0.05, 0.5, 0]], [0.9, [-0.1, 0.82, 0], 'io'], [T_LIFT, [-0.1, 0.8, 0]], [1.95, [-0.35, 0.6, 0], 'io'], [3.5, [-0.3, 0.8, 0]], [3.8, [-0.05, 0.5, 0]]],
    fSon: [[0, 0], [0.3, 1], [3.5, 1], [3.8, 0]], fWon: [[0, 0], [0.3, 1], [3.5, 1], [3.8, 0]],
  },

  // ---------------------------------------------------------------- the camera
  lens: {
    z: [[0, 1], [0.32, 1.5, 'out3'], [1.06, 1.85, 'io'], [1.1, 2.0, 'snap'], [1.5, 1.9], [1.95, 1.55, 'io'], [2.04, 1.52], [2.09, 2.05, 'snap'], [2.4, 1.8, 'out3'], [3.2, 1.42, 'io'], [3.76, 1, 'io']],
    oy: [[0, 0], [0.32, 0.05], [1.95, 0.12, 'io'], [2.09, 0.14], [3.2, 0.06], [3.76, 0]],
    ox: [[0, 0], [0.32, -0.07], [1.06, -0.03], [2.09, 0.02], [3.76, 0]],
    roll: [[0, 0], [1.06, -1.3, 'io'], [1.95, 1.6, 'io'], [2.09, -2.4, 'snap'], [2.6, 0.7, 'out3'], [3.3, 0]],
    fz: [[0, 3.3], [1.95, 3.9], [2.09, 2.5, 'snap'], [2.9, 3.3]],
  },
  shake: [
    { t: 0.42, amp: 1.0, f: 11, d: 9 }, { t: 0.68, amp: 1.3, f: 11, d: 9 }, { t: 0.92, amp: 1.7, f: 11, d: 9 },
    { t: T_BLOOM, amp: 2.2, f: 21, d: 9, ang: 0.4 },
    { t: T_STOMP, amp: 10, f: 8.5, d: 4.0, f2: 19, roll: 1.5 },                 // heavy, low and slow to die
    { t: 2.46, amp: 2.6, f: 7, d: 5 },
  ],

  // ---------------------------------------------------------------- light
  stage: {
    col: '#0a0316',
    dark: [[0, 0], [0.3, 0.78, 'out'], [1.08, 0.9], [T_BLOOM, 0.55, 'hold'], [1.22, 0.84], [2.04, 0.92], [T_STOMP, 0.62, 'hold'], [2.5, 0.8, 'out3'], [3.2, 0.66], [3.72, 0, 'io']],
    pool: [[0, 60], [0.3, 34], [1.05, 20, 'io'], [T_BLOOM, 40, 'hold'], [2.04, 22, 'io'], [T_STOMP, 44, 'hold'], [3.0, 40], [3.72, 80]],
    bars: [[0, 0], [0.25, 0.11, 'out3'], [3.36, 0.11], [3.72, 0, 'io']],
    rimCol: P.core, rim: [[0, 0], [0.6, 0.4], [1.08, 0.9], [T_BLOOM, 1, 'hold'], [1.5, 0.6], [2.04, 0.85], [2.4, 0.75], [3.4, 0.5], [3.72, 0]],
    floorCol: P.mid, floor: [[0, 0], [0.4, 0.2], [1.05, 0.4], [2.04, 0.25], [T_STOMP, 0.8, 'hold'], [2.6, 0.4], [3.4, 0.3], [3.8, 0]],
    floorR: [[0, 3], [2.04, 2.5], [T_STOMP, 7.5, 'hold'], [3.8, 5]],
    vignCol: P.ink, vign: [[0, 0], [0.3, 0.8], [3.3, 0.8], [3.72, 0]],
  },
  // the aura (grown off his own outline, behind him): a tremble under pressure, up at the bloom, a roar after the stomp
  aura: {
    k: [[0.3, 0], [1.05, 0.42, 'in'], [T_BLOOM, 1.15, 'hold'], [1.4, 0.8, 'out'], [T_LIFT, 0.85], [2.03, 1.1, 'io'], [T_STOMP, 0.35, 'hold'], [2.2, 1.4, 'out3'], [3.2, 1.05], [3.7, 0, 'io']],
    h: 20, amp: 2.6, speed: 1, side: 4, w: 3, cols: [P.core, P.hot, P.pink, P.mag, P.mid, P.deep, P.dark],
  },
  flash: [{ t: T_BLOOM, d: 0.045, col: '#ff6aa0', a: 0.9 }, { t: T_STOMP, d: 0.05, col: '#ffffff', a: 1 }],
  impact: [{ t: T_STOMP + 0.05, d: 0.1, n: 30, frames: [{ bg: P.pink, sil: P.ink, lines: P.ink }, { bg: '#16051f', sil: '#ffffff', lines: P.pink }] }],
  lines: [{ t: T_BLOOM + 0.03, d: 0.4, col: '#0a0316', n: 30, inner: 0.36 }, { t: T_STOMP + 0.15, d: 0.38, col: '#12041e', n: 38, inner: 0.42 }],

  cues: [
    { t: 0.0, sfx: 'live.giant.thrum', v: 0.9 },
    { t: 0.42, sfx: 'live.giant.pulse', v: 0.6 }, { t: 0.68, sfx: 'live.giant.pulse', v: 0.75, pitch: 0.94 }, { t: 0.92, sfx: 'live.giant.pulse', v: 0.9, pitch: 0.88 },
    { t: T_BLOOM, sfx: 'live.giant.bloom', v: 0.9 },
    { t: T_LIFT, sfx: 'live.giant.rise', v: 0.9 },
    { t: T_STOMP - 0.02, ghost: { col: P.pink, life: 0.32, alpha: 0.75, add: true }, at: 1.99 },
    { t: T_STOMP, sfx: 'live.giant.stomp', v: 1 },
    { t: 2.46, sfx: 'live.giant.after', v: 0.8 },
  ],

  // ---------------------------------------------------------------- effects (each a pure function of its local time)
  fx: [
    // -- pressure (0.25 - 1.1): the floor creeps, the air comes in
    { t: 0.3, d: T_STOMP - 0.3, pass: 'back', tag: 'ground', fn: (g, lt, C) => g.fracture({ x: C.x, y: C.y, lt, dur: 0.85, r: 2.6, n: 7, seed: C.seed + 1, cols: [P.pink, P.mag, P.ink], life: 99, hot: -1, glow: lt > 0.5 }) },
    { t: 0.25, d: 0.9, pass: 'split', tag: 'energy', fn: (g, lt, C) => g.gather({ x: C.hx, y: C.hy, z: 3.0, lt, n: 26, seed: C.seed + 2, loop: 0.5, until: 0.5, dur: [0.3, 0.5], r: [4, 7.5], z0: [0, 7], swirl: 1.3, cols: [P.deep, P.mid, P.pink, P.core], core: P.core, glow: P.mid, split: true, y0: C.hy }) },
    ...[0.42, 0.68, 0.92].map((t, i) => ({ t, d: 0.27, pass: 'split', tag: 'waves', fn: (g, lt, C) => g.wave({ x: C.x, y: C.y, lt, dur: 0.26, r0: 6.5 - i * 0.6, r1: 0.8, ease: 'in3', w0: 1, w1: 3, cols: [P.deep, P.mid, P.pink], split: true, glow: P.mid }) })),
    { t: 0.32, d: 0.8, pass: 'split', tag: 'debris', fn: (g, lt, C) => { const m = mat(g, C); g.parts({ x: C.x, y: C.y, lt, n: 14, seed: C.seed + 3, shape: 'chunk', r: [1, 4.6], radial: false, z: 0, up: [0.8, 2.4], life: 0.9, stagger: 0.3, turb: 0.05, cols: m.frag, colMode: 'random', dark: m.depr[1], core: m.edge, size: [2, 3], shadow: true, fade: false, split: true }); } },
    { t: 0.3, d: 0.82, pass: 'split', tag: 'dust', fn: (g, lt, C) => { const m = mat(g, C); g.dust({ x: C.x, y: C.y, lt, n: 9, seed: C.seed + 4, r0: [3, 5], r1: [0.8, 1.6], life: [0.6, 0.85], stagger: 0.4, size: [2, 3], cols: SMOKE, alpha: 0.45, rise: 0.5, split: true }); } },

    // -- the bloom (1.1): one pink frame, then lightning off the head
    { t: T_BLOOM, d: 0.4, pass: 'front', tag: 'light', fn: (g, lt, C) => g.glow(C.hx, C.hy, 5.5, 30 * (1 - sat(lt / 0.4)) + 6, P.pink, 0.95 * (1 - sat(lt / 0.4)), 1) },
    { t: T_BLOOM + 0.02, d: 0.62, pass: 'front', tag: 'lightning', fn: (g, lt, C) => {
      const a = lt < 0.36 ? 1 : 1 - sat((lt - 0.36) / 0.26);
      for (let i = 0; i < 7; i++) {
        const side = i % 2 ? 1 : -1, ang = (-0.15 - (i >> 1) * 0.42) * 1, L = 4.5 + ((i * 37) % 5) * 1.1;
        g.bolt({ x0: C.hx, y0: C.hy, z0: 5.5, x1: C.hx + side * Math.cos(ang) * L, y1: C.hy, z1: 5.5 - Math.sin(ang) * L * 2.2, seed: C.seed + 20 + i, regen: 0.055, disp: 0.2, depth: 4, branches: 2, w: i < 2 ? 2 : 1, cols: [P.core, P.pink, P.mag], alpha: a });
      }
    } },
    { t: T_BLOOM, d: 0.5, pass: 'split', tag: 'sparks', fn: (g, lt, C) => g.parts({ x: C.hx, y: C.hy, z: [3, 5.5], lt, n: 30, seed: C.seed + 6, shape: 'streak', speed: [4, 13], up: [-3, 9], grav: 10, drag: 2.5, ysq: 0.35, life: [0.2, 0.45], len: 0.05, cols: [P.core, P.hot, P.pink, P.mag], core: P.core, glow: P.pink, split: true }) },
    { t: T_BLOOM, d: 1.5, pass: 'split', tag: 'debris', fn: (g, lt, C) => { const m = mat(g, C); g.parts({ x: C.x, y: C.y, lt, n: 14, seed: C.seed + 3, shape: 'chunk', r: [1, 4.6], z: [0.6, 1.8], speed: [3, 9], up: [3, 8], grav: 34, rest: 0.3, life: [0.8, 1.3], cols: m.frag, colMode: 'random', dark: m.depr[1], core: m.edge, size: [2, 3], shadow: true, split: true }); } },
    { t: T_BLOOM, d: 0.34, pass: 'split', tag: 'waves', fn: (g, lt, C) => g.wave({ x: C.x, y: C.y, lt, dur: 0.32, r0: 0.6, r1: 7, w0: 3, cols: [P.core, P.pink, P.mag], kind: 'jagged', jag: 0.1, seed: C.seed + 7, split: true, glow: P.pink }) },
    { t: T_BLOOM + 0.05, d: T_STOMP - T_BLOOM - 0.05, pass: 'split', tag: 'lightning', fn: (g, lt, C) => g.arcs({ x: C.hx, y: C.hy, n: 3, seed: C.seed + 8, r: 1.2, z0: 0.4, z1: 6, cols: [P.core, P.pink, P.mag], split: true }) },

    // -- the lift (1.55 - 2.07): the knee comes up and everything is drawn in under it
    { t: T_LIFT, d: T_STOMP - T_LIFT, pass: 'split', tag: 'energy', fn: (g, lt, C) => g.gather({ x: C.hx, y: C.hy, z: 3.6, lt, n: 34, seed: C.seed + 9, loop: 0.24, until: 0.3, dur: [0.16, 0.26], r: [5, 9.5], z0: [0, 3], swirl: 0.6, pow: 2.6, cols: [P.deep, P.mag, P.pink, P.core], core: P.core, glow: P.pink, size: 2, split: true }) },
    { t: 1.72, d: 0.33, pass: 'split', tag: 'waves', fn: (g, lt, C) => g.wave({ x: C.x, y: C.y, lt, dur: 0.32, r0: 9, r1: 0.9, ease: 'in3', w0: 1, w1: 4, cols: [P.deep, P.mag, P.pink, P.core], split: true, glow: P.pink }) },
    { t: T_LIFT, d: T_STOMP - T_LIFT, pass: 'split', tag: 'dust', fn: (g, lt, C) => { const m = mat(g, C); g.dust({ x: C.x, y: C.y, lt, n: 12, seed: C.seed + 10, r0: [4, 7], r1: [0.6, 1.2], life: [0.35, 0.5], stagger: 0.12, size: [2, 4], cols: SMOKE, alpha: 0.5, rise: 0.3, split: true }); } },

    // -- THE STOMP (2.07)
    { t: T_STOMP, d: 6.5, pass: 'ground', tag: 'crater', fn: (g, lt, C) => { const p = sp(C); g.crater({ x: p.x, y: p.y, seed: C.seed + 11, tier: 'super', style: 'giant', who: C.who, age: lt, scale: 1.1 }); } },
    { t: T_STOMP, d: 3.2, pass: 'back', tag: 'ground', fn: (g, lt, C) => { const p = sp(C); g.fracture({ x: p.x, y: p.y, lt, dur: 0.16, r: 10, n: 12, seed: C.seed + 12, cols: [P.core, P.pink, P.ink], life: 3.1, hot: 0.22, glow: true }); } },
    { t: T_STOMP, d: 0.5, pass: 'front', tag: 'light', fn: (g, lt, C) => { const p = sp(C), k = 1 - sat(lt / 0.5); g.glow(p.x, p.y, 0.6, 90 * (0.4 + 0.6 * sat(lt / 0.06)) * (0.5 + 0.5 * k), P.pink, 0.9 * k, 0.8, 4); g.glow(p.x, p.y, 0.4, 30 * k + 4, P.core, k, 0.8); } },
    { t: T_STOMP, d: 0.36, pass: 'split', tag: 'waves', fn: (g, lt, C) => { const p = sp(C); g.wave({ x: p.x, y: p.y, lt, dur: 0.34, r0: 0.5, r1: 10, w0: 5, cols: [P.core, P.core, P.hot, P.pink, P.mag], kind: 'jagged', jag: 0.13, seed: C.seed + 13, split: true, glow: P.pink, glowA: 0.4 }); } },
    { t: T_STOMP + 0.07, d: 0.56, pass: 'split', tag: 'waves', fn: (g, lt, C) => { const p = sp(C); g.wave({ x: p.x, y: p.y, lt, dur: 0.54, r0: 0.6, r1: 14, w0: 2, cols: [P.hot, P.mid, P.deep], split: true }); } },
    { t: T_STOMP + 0.03, d: 0.5, pass: 'split', tag: 'waves', fn: (g, lt, C) => { const p = sp(C); g.wave({ x: p.x, y: p.y, lt, dur: 0.48, r0: 0.4, r1: 7, w0: 3, cols: [P.pink, P.mag, P.deep], kind: 'dash', n: 10, frac: 0.55, rot: lt * 3, split: true }); } },
    { t: T_STOMP, d: 2.2, pass: 'split', tag: 'debris', fn: (g, lt, C) => { const p = sp(C), m = mat(g, C); g.parts({ x: p.x, y: p.y, lt, n: 18, seed: C.seed + 14, shape: 'shard', r: [0.4, 1.6], z: 0.2, speed: [3.5, 13], up: [10, 21], grav: 44, rest: 0.3, life: [1.5, 2.1], cols: m.frag, colMode: 'random', core: m.edge, size: [3, 5], spin: 9, shadow: true, split: true, fixed: true }); } },
    { t: T_STOMP, d: 1.7, pass: 'split', tag: 'debris', fn: (g, lt, C) => { const p = sp(C), m = mat(g, C); g.parts({ x: p.x, y: p.y, lt, n: 40, seed: C.seed + 15, shape: 'chunk', r: [0.3, 2], z: 0.2, speed: [4, 17], up: [6, 24], grav: 48, rest: 0.25, life: [0.9, 1.6], cols: m.deb, colMode: 'random', dark: m.depr[2], size: [1, 2.4], shadow: true, split: true }); } },
    { t: T_STOMP, d: 0.7, pass: 'split', tag: 'sparks', fn: (g, lt, C) => { const p = sp(C); g.parts({ x: p.x, y: p.y, z: 0.3, lt, n: 54, seed: C.seed + 16, shape: 'streak', speed: [9, 27], up: [2, 17], grav: 28, drag: 2.3, life: [0.22, 0.6], len: 0.045, size: [1, 2], cols: [P.core, P.hot, P.pink, P.mag], core: P.core, glow: P.pink, split: true }); } },
    { t: T_STOMP + 0.02, d: 1.9, pass: 'split', tag: 'dust', fn: (g, lt, C) => { const p = sp(C), m = mat(g, C); g.dust({ x: p.x, y: p.y, lt, n: 26, seed: C.seed + 17, r0: [0.8, 1.6], r1: [6, 11], life: [0.9, 1.8], size: [3, 7], cols: SMOKE, alpha: 0.75, rise: 1.8, split: true }); } },
    { t: T_STOMP, d: 0.95, pass: 'split', tag: 'energy', fn: (g, lt, C) => g.column({ x: C.hx, y: C.hy, lt, r: 1.6, h: 15, n: 38, seed: C.seed + 18, speed: 34, len: 12, k: lt < 0.5 ? 1 : 1 - sat((lt - 0.5) / 0.45), cols: [P.core, P.hot, P.pink, P.mag, P.deep], core: P.core, split: true }) },
    { t: T_STOMP + 0.02, d: 0.6, pass: 'front', tag: 'lightning', fn: (g, lt, C) => {
      const p = sp(C), a = 1 - sat((lt - 0.3) / 0.3);
      for (let i = 0; i < 6; i++) { const ang = (i / 6) * TAU + 0.4, L = 5 + (i % 3) * 1.6; g.bolt({ x0: p.x, y0: p.y, z0: 0.1, x1: p.x + Math.cos(ang) * L, y1: p.y + Math.sin(ang) * L * 0.62, z1: 0.1, seed: C.seed + 40 + i, regen: 0.06, disp: 0.14, depth: 4, branches: 1, cols: [P.core, P.pink, P.mag], alpha: a }); }
    } },

    // -- the aura stands up (2.2 -> the end), and what the stomp left
    { t: 2.25, d: 1.4, pass: 'split', tag: 'lightning', fn: (g, lt, C) => g.arcs({ x: C.hx, y: C.hy, n: 4, seed: C.seed + 19, r: 1.4, z0: 0.3, z1: 6.5, cols: [P.core, P.pink, P.mag], split: true, alpha: 1 - sat((lt - 1.1) / 0.3) }) },
    { t: 2.15, d: 3.6, pass: 'split', tag: 'sparks', fn: (g, lt, C) => g.parts({ x: C.hx, y: C.hy, lt, n: 30, seed: C.seed + 21, shape: 'ember', radial: false, r: [0.3, 3], z: [0, 1.5], up: [2.2, 5.5], turb: 0.35, life: [0.7, 1.4], loop: 0.9, until: 2.3, size: [1, 2], cols: [P.core, P.hot, P.pink, P.mag, P.deep], glow: P.mag, split: true }) },
    { t: 2.46, d: 0.42, pass: 'split', tag: 'waves', fn: (g, lt, C) => { const p = sp(C); g.wave({ x: p.x, y: p.y, lt, dur: 0.4, r0: 1, r1: 8, w0: 2, cols: [P.pink, P.mag, P.deep], split: true }); } },
    { t: 2.5, d: 3.4, pass: 'split', tag: 'dust', fn: (g, lt, C) => { const p = sp(C), m = mat(g, C); g.dust({ x: p.x, y: p.y, lt, n: 10, seed: C.seed + 22, r0: [0.2, 1.4], r1: [0.6, 2.4], life: [1.2, 2], stagger: 1.5, size: [3, 5], cols: m.dust, alpha: 0.4, rise: 3.2, split: true }); } },
  ],
};
void lerp; void win; void EASE;
