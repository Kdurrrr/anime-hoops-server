// KIRA's Awakening, "GOD OF THE NEW WORLD", with the real player (live cinematic; registered by index.js through
// registerLiveScript, script id = the Style id, length = the room's hold, AWAKEN.hold). No portrait, no likeness, no
// notebook drawn as an object: the customised player himself writes in the air.
// The beat sheet (request 12 §15, 0-2900 ms): the camera moves closer, the court mutes, he stands calmly (0-350); the
// writing hand comes up, small dark-red marks begin (350-850); controlled writing strokes, red lines spread across the
// floor, the energy darkens (850-1400); thin lightning branches, the marks converge, the gesture closes (1400-1850); a
// black-red impact frame and a wide red pressure pulse (1850-2200); the aura settles, the camera restores (2200-2900).
// Nobody else is touched or drawn.
import { sat } from '../../live/kit.js';

const P = { core: '#ffe9e9', red: '#e0283c', main: '#b3122b', hot: '#ff8a8a', violet: '#4b1f6e', ink: '#121014', paper: '#efe6d2' };
const HOLD = 'hold';
const T_HAND = 0.35, T_WRITE = 0.85, T_BOLT = 1.4, T_HIT = 1.85, T_SETTLE = 2.2, DUR = 2.9;
// the writing strokes (s): each one a short sweep of the hand and a red line out across the floor
const STROKES = [0.9, 1.02, 1.14, 1.26];
const BOLT = [P.core, P.hot, P.red, P.main];

export default {
  id: 'kira', name: 'kira.godOfNewWorld', dur: DUR, tail: 1.4, pal: P,
  title: { t: T_HIT + 0.04, d: 0.85, text: 'GOD OF THE NEW WORLD', scale: 2, y: 0.8, pal: [P.paper, P.red], bar: P.ink },

  // ---------------------------------------------------------------- the body: calm, the writing hand, the closing gesture
  body: {
    face: [[0, 0.1], [T_HAND, 0.2, 'io'], [T_WRITE, 0.25, 'io'], [T_HIT, 0.35, 'io'], [DUR, 0.15, 'io']],
    crouch: [[0, 0.02], [T_HAND, 0.04, 'io'], [T_BOLT, 0.08, 'io'], [T_HIT - 0.05, 0.14, 'io'], [T_HIT, 0.02, 'snap'], [DUR, 0.02, 'io']],
    lf: [[0, 0], [T_WRITE, 0.06, 'io'], [T_BOLT, 0.1, 'io'], [T_HIT, -0.06, 'snap'], [T_SETTLE, 0, 'io'], [DUR, 0, 'io']],
    lr: [[0, 0], [DUR, 0]],
    nod: [[0, 0], [T_HAND, 0.12, 'io'], [T_WRITE, 0.22, 'io'], [T_BOLT, 0.18, 'io'], [T_HIT, -0.12, 'snap'], [T_SETTLE, -0.05, 'io'], [DUR, 0, 'io']],
    twist: [[0, 0], [T_HAND, 0.1, 'io'], ...STROKES.map((t, i) => [t, i % 2 ? 0.05 : 0.15, 'io']), [T_BOLT, 0.1, 'io'], [T_HIT, -0.15, 'snap'], [DUR, 0, 'io']],
    wide: [[0, 0.2], [T_HAND, 0.22, 'io'], [T_HIT, 0.4, 'snap'], [DUR, 0.22, 'io']],
    jit: [[0, 0], [T_BOLT, 0], [T_BOLT + 0.05, 0.25, 'io'], [T_HIT, 0.1, 'io'], [T_HIT + 0.2, 0, 'io'], [DUR, 0]],
    slide: [[0, [0, 0]], [DUR, [0, 0]]],
    lift: [[0, 0], [DUR, 0]],
    // the writing hand: up to the chest, short strokes side to side, then the closing sweep down and out
    hS: [[0, [0.25, 0.4, -1.6]], [T_HAND, [0.55, 0.15, 0.2], 'io'], [T_WRITE, [0.6, 0.05, 0.3], 'io'],
      ...STROKES.flatMap((t, i) => [[t, [0.65, i % 2 ? 0.3 : -0.1, 0.35 - i * 0.05], 'io']]),
      [T_BOLT, [0.6, 0.1, 0.4], 'io'], [T_HIT - 0.05, [0.7, -0.05, 0.9], 'io'], [T_HIT, [0.75, 0.6, -0.4], 'snap'], [T_SETTLE, [0.5, 0.55, -0.8], 'io'], [DUR, [0.25, 0.4, -1.6], 'io']],
    // the other hand holds still at the chest (the page), then drops
    hW: [[0, [0.2, 0.4, -1.5]], [T_HAND, [0.5, -0.2, 0], 'io'], [T_BOLT, [0.5, -0.2, 0.05], HOLD], [T_HIT, [0.3, -0.5, -0.8], 'snap'], [DUR, [0.2, 0.4, -1.5], 'io']],
    pS: [[0, 0], [T_HAND, 1], [T_SETTLE, 1], [DUR, 0]], pW: [[0, 0], [T_HAND, 1], [T_SETTLE, 1], [DUR, 0]],
    fS: [[0, [0.1, 0.42, 0]], [DUR, [0.1, 0.42, 0]]],
    fW: [[0, [-0.1, 0.42, 0]], [DUR, [-0.1, 0.42, 0]]],
    fSon: [[0, 0], [0.2, 1], [2.6, 1], [DUR, 0]], fWon: [[0, 0], [0.2, 1], [2.6, 1], [DUR, 0]],
  },

  // ---------------------------------------------------------------- the camera: closer, held, the impact punch, back
  lens: {
    follow: 0.5,
    z: [[0, 1], [T_HAND, 1.5, 'io'], [T_WRITE, 1.6, 'io'], [T_BOLT, 1.75, 'io'], [T_HIT, 1.8, 'io'], [T_HIT + 0.04, 2, 'snap'], [T_SETTLE + 0.1, 1.45, 'out3'], [DUR - 0.04, 1, 'io']],
    ox: [[0, 0], [DUR - 0.04, 0]],
    oy: [[0, 0], [T_HAND, 0.05, 'io'], [T_HIT, 0.02], [DUR - 0.04, 0]],
    roll: [[0, 0], [T_BOLT, -1, 'io'], [T_HIT, 0, 'snap'], [DUR, 0]],
    fz: [[0, 3], [T_WRITE, 3.4, 'io'], [DUR, 3]],
  },
  shake: [{ t: T_HIT, amp: 2.6, f: 15, d: 8, ang: 1.57 }],

  // ---------------------------------------------------------------- light: muted, darker as he writes, a red rim and floor light
  stage: {
    col: '#0a0608',
    dark: [[0, 0], [T_HAND, 0.4, 'io'], [T_WRITE, 0.55], [T_BOLT, 0.7], [T_HIT - 0.02, 0.8], [T_HIT, 0.35, HOLD], [T_SETTLE, 0.45], [DUR - 0.04, 0, 'io']],
    pool: [[0, 80], [T_HAND, 34, 'io'], [T_BOLT, 24], [T_HIT - 0.02, 20], [T_HIT, 70, HOLD], [DUR - 0.04, 90]],
    mono: [[0, 0], [0.3, 0.6, 'io'], [T_SETTLE, 0.6], [2.65, 0, 'io'], [DUR, 0]],
    bars: [[0, 0], [T_HAND, 0.1, 'io'], [DUR - 0.3, 0.1], [DUR - 0.04, 0, 'io']],
    rimCol: P.red, rim: [[0, 0], [T_HAND, 0.3], [T_BOLT, 0.7], [T_HIT, 1, HOLD], [T_SETTLE + 0.2, 0.5], [DUR - 0.04, 0]],
    floorCol: P.main, floor: [[0, 0], [T_WRITE, 0.3], [T_BOLT, 0.55], [T_HIT, 0.8, HOLD], [T_SETTLE + 0.2, 0.3], [DUR, 0]],
    floorR: [[0, 4], [T_BOLT, 5], [T_HIT, 11, HOLD], [DUR, 4]],
    vignCol: '#08030a', vign: [[0, 0], [T_HAND, 0.6, 'io'], [DUR - 0.3, 0.6], [DUR - 0.04, 0, 'io']],
  },
  // a dark-red outline growing with the writing, strongest at the impact, gone at the end
  aura: {
    k: [[0, 0], [T_HAND, 0.15], [T_WRITE, 0.35], [T_BOLT, 0.6], [T_HIT - 0.01, 0.8], [T_HIT, 1.15, HOLD], [T_SETTLE, 0.6], [DUR - 0.05, 0, 'io']],
    h: 7, amp: 0.6, speed: 1.1, side: 1, w: 1, alpha: 0.6, cols: [P.core, P.hot, P.red, P.violet, P.ink],
  },
  flash: [{ t: T_HIT, d: 0.05, col: '#ffe9e9', a: 0.4 }],
  impact: [{ t: T_HIT + 0.01, d: 0.09, n: 20, frames: [{ bg: P.ink, sil: P.red }, { bg: P.main, sil: P.ink, lines: P.hot }] }],
  lines: [],

  cues: [
    { t: 0.05, sfx: 'live.kira.in', v: 0.6 },
    { t: T_HAND + 0.1, sfx: 'live.kira.pen', v: 0.5 },
    ...STROKES.map((t) => ({ t, sfx: 'live.kira.stroke', v: 0.6 })),
    { t: T_BOLT, sfx: 'live.kira.bolt', v: 0.7 },
    { t: T_HIT, sfx: 'live.kira.hit', v: 1 },
    { t: T_SETTLE + 0.1, sfx: 'live.kira.settle', v: 0.5 },
  ],

  // ---------------------------------------------------------------- effects (thin red lines, small marks, thin lightning, one pulse)
  fx: [
    // -- the marks forming at the hand (350-850): a few short dark-red ticks round the writing hand
    { t: T_HAND, d: T_BOLT - T_HAND, pass: 'split', tag: 'energy', fn: (g, lt, C) => { for (let k = 0; k < 7; k++) { const a = C.seed * 0.01 + k * 0.9 + lt * 0.6, r = 0.9 + 0.25 * (k % 3), on = sat((lt - k * 0.06) / 0.1); if (on <= 0) continue; const x = C.hx + Math.cos(a) * r, y = C.hy + Math.sin(a) * r * 0.5; g.lineW(x, y, 4 + (k % 3) * 0.3, x + 0.25, y, 4.2 + (k % 3) * 0.3, k % 2 ? P.red : P.hot, 1, 0.85 * on * (1 - sat((lt - (T_BOLT - T_HAND - 0.15)) / 0.15))); } } },
    // -- each stroke: a thin red line runs out across the floor from his feet
    ...STROKES.map((t, i) => ({ t, d: T_HIT - t + 0.15, pass: 'back', tag: 'waves', fn: (g, lt, C) => { const a = i * 1.57 + 0.4, L = 2 + 7 * sat(lt / 0.3); g.lineW(C.x, C.y, 0.05, C.x + Math.cos(a) * L, C.y + Math.sin(a) * L * 0.6, 0.05, i % 2 ? P.main : P.red, 1, 0.8 * (1 - sat((lt - (T_HIT - t)) / 0.15))); } })),
    // -- the lightning (1400-1850): thin branches along the floor lines, regenerating
    ...[0, 1, 2].map((i) => ({ t: T_BOLT + i * 0.1, d: 0.22, pass: 'front', tag: 'lightning', fn: (g, lt, C) => { const a = i * 2.1 + 0.9; g.bolt({ x0: C.x, y0: C.y, z0: 0.3, x1: C.x + Math.cos(a) * 6, y1: C.y + Math.sin(a) * 3.6, z1: 0.2, seed: C.seed + 60 + i, regen: 0.05, disp: 0.14, depth: 4, branches: 1, w: 1, cols: BOLT, alpha: 1 - sat((lt - 0.12) / 0.1) }); } })),
    // -- the marks converge on him as the gesture closes
    { t: T_BOLT + 0.1, d: T_HIT - T_BOLT - 0.1, pass: 'split', tag: 'energy', fn: (g, lt, C) => g.gather({ x: C.hx, y: C.hy, z: 4, z0: [1, 6], lt, dur: [0.18, 0.26], stagger: 0.1, n: 10, seed: C.seed + 7, r: [2.5, 4.5], swirl: 0.3, cols: [P.ink, P.violet, P.main, P.red], core: P.hot, split: true }) },
    // -- the impact (1.85): a wide red pressure pulse, thin sparks
    { t: T_HIT, d: 0.55, pass: 'split', tag: 'waves', fn: (g, lt, C) => g.wave({ x: C.x, y: C.y, lt, dur: 0.45, kind: 'clean', r0: 0.6, r1: 12, w0: 2, w1: 1, ease: 'out3', cols: [P.core, P.red, P.main], split: true, glow: P.red, glowA: 0.2 }) },
    { t: T_HIT, d: 0.5, pass: 'split', tag: 'sparks', fn: (g, lt, C) => g.parts({ x: C.hx, y: C.hy, z: [2, 5], lt, n: 8, seed: C.seed + 30, shape: 'shard', r: [0.3, 0.8], speed: [4, 8], up: [0, 2], drag: 3, grav: 0.4, spin: 4, life: [0.25, 0.45], size: [1, 1], cols: [P.core, P.hot, P.red], split: true }) },
    // -- settle: one slow dark-red ring
    { t: T_SETTLE, d: 0.6, pass: 'back', tag: 'waves', fn: (g, lt, C) => g.ring({ x: C.x, y: C.y, r: 3, w: 1, col: P.main, alpha: 0.6 * (1 - sat(lt / 0.55)), kind: 'dash', n: 24, frac: 0.55, rot: lt }) },
  ],

  // the sounds (synthesized here, original - tones and noise, never a voice)
  sounds: {
    'live.kira.in': (s) => { s.osc('sine', 110, 110, 0.5, { gain: 0.07, attack: 0.12 }); s.noise(0.4, { type: 'lowpass', f0: 400, f1: 150, gain: 0.04, attack: 0.1 }); return 0.52; },
    'live.kira.pen': (s) => { s.noise(0.08, { type: 'bandpass', f0: 3200, f1: 2600, q: 4, gain: 0.05, attack: 0.005 }); s.osc('triangle', 1400, 900, 0.04, { gain: 0.015 }); return 0.09; },
    'live.kira.stroke': (s) => { s.noise(0.09, { type: 'bandpass', f0: 2800, f1: 4200, q: 5, gain: 0.06, attack: 0.004 }); s.osc('sine', 220, 196, 0.1, { gain: 0.02 }); return 0.1; },
    'live.kira.bolt': (s) => { s.noise(0.25, { type: 'highpass', f0: 3000, gain: 0.08, attack: 0.002 }); s.osc('square', 60, 45, 0.25, { gain: 0.03 }); return 0.27; },
    'live.kira.hit': (s) => {
      s.noise(0.02, { type: 'highpass', f0: 2400, gain: 0.3, attack: 0.0004 });
      s.osc('sine', 98, 32, 0.6, { gain: 0.32 });
      s.osc('sine', 233, 233, 0.45, { gain: 0.03, at: 0.04 });
      return 0.62;
    },
    'live.kira.settle': (s) => { s.osc('sine', 147, 147, 0.5, { gain: 0.03, attack: 0.15 }); s.osc('sine', 220, 220, 0.5, { gain: 0.02, attack: 0.15 }); return 0.55; },
  },
};
