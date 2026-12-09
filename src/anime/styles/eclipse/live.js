// ECLIPSE's Awakening, "THE TRUE POWER OF ECLIPSE", with the real player (live cinematic; registered by index.js through
// registerLiveScript, script id = the Style id, length = the room's hold, AWAKEN.hold). No samurai portrait, no figure:
// the customised player himself, his own silhouette as the shadows (live ghosts), a thin pale crescent and thin
// silver-violet slashes.
// The beat sheet (request 12 §21, 0-2900 ms): the camera focuses on him, the court darkens (0-350); a pale crescent of
// energy rises behind him, a controlled stance adjustment (350-850); several of his own shadows emerge, thin slashes
// round them (850-1400); the shadows align abreast, the energy contracts (1400-1850); a sharp white-indigo impact
// frame, a crescent pressure wave (1850-2200); the shadows are gone, the aura stays, the camera comes back (2200-2900).
import { sat } from '../../live/kit.js';

const P = { core: '#f4f2ff', pale: '#eeeaf8', silver: '#b9bcd0', glow: '#9c86e8', violet: '#6b3fa8', main: '#3a2f8c', ink: '#0b0816' };
const HOLD = 'hold';
const T_IN = 0.35, T_MOON = 0.85, T_ALIGN = 1.4, T_HIT = 1.85, T_SETTLE = 2.2, DUR = 2.9;

// a crescent standing behind him: two arcs in the upright plane (x, z) whose centres are offset - the thin lit outer
// edge and a fainter inner one; `k` grows it, `a` fades it
function crescent(g, C, k, a, { r = 3.2, z0 = 4.4, off = 0.9 } = {}) {
  if (k <= 0.01 || a <= 0.02) return;
  const N = 22, y = C.y - 0.4, span = Math.PI * 0.62 * k;
  for (let i = 0; i < N; i++) {
    const u0 = -span + (2 * span * i) / N, u1 = -span + (2 * span * (i + 1)) / N;
    // the outer arc (its centre at the body), the inner one shifted toward the open side
    g.lineW(C.x + Math.sin(u0) * r, y, z0 + Math.cos(u0) * r, C.x + Math.sin(u1) * r, y, z0 + Math.cos(u1) * r, i % 4 ? P.pale : P.core, 1, a);
    const ri = r * 0.86;
    g.lineW(C.x + Math.sin(u0) * ri, y, z0 - off * 0.35 + Math.cos(u0) * ri, C.x + Math.sin(u1) * ri, y, z0 - off * 0.35 + Math.cos(u1) * ri, P.glow, 1, a * 0.45);
  }
}
// a thin slash: a short diagonal line with a bright core, at (x, y, z), angle t
function slash(g, x, y, z, ang, len, a) {
  const dx = Math.cos(ang) * len, dz = Math.sin(ang) * len;
  g.lineW(x - dx, y, z - dz, x + dx, y, z + dz, P.violet, 1, a * 0.8);
  g.lineW(x - dx * 0.6, y, z - dz * 0.6 + 0.05, x + dx * 0.6, y, z + dz * 0.6 + 0.05, P.core, 1, a);
}
// a shadow: a ghost of his own silhouette at an offset, drifting with (vx, vy) ft/s for `life` s
const shade = (t, dx, dy, vx, vy, life, col = P.main, alpha = 0.7) => ({ t, ghost: { col, tint: 0.55, life, alpha, hold: life * 0.7, dx, dy, vx, vy }, at: t });
const ROW = [-4.4, -2.2, 2.2, 4.4];

export default {
  id: 'eclipse', name: 'eclipse.truePower', dur: DUR, tail: 1.5, pal: P,
  title: { t: T_HIT + 0.05, d: 0.85, text: 'THE TRUE POWER OF ECLIPSE', scale: 1, y: 0.8, pal: [P.core, P.violet], bar: P.ink },

  // ---------------------------------------------------------------- the body: still, a low stance, a drawn-blade set, the cut
  body: {
    face: [[0, 0.1], [T_IN, 0.15, 'io'], [T_MOON, 0.35, 'io'], [T_ALIGN, 0.3, 'io'], [T_HIT, 0.4, HOLD], [T_HIT + 0.05, 0.05, 'snap'], [DUR, 0.12, 'io']],
    crouch: [[0, 0.03], [T_IN, 0.06, 'io'], [T_MOON, 0.18, 'io'], [T_ALIGN, 0.2, 'io'], [T_HIT - 0.04, 0.24, 'io'], [T_HIT, 0.06, 'snap'], [DUR, 0.04, 'io']],
    nod: [[0, 0], [T_IN, 0.08, 'io'], [T_MOON, 0.12, 'io'], [T_HIT, 0.15, HOLD], [T_HIT + 0.05, -0.08, 'snap'], [DUR, 0, 'io']],
    lf: [[0, 0], [T_MOON, 0.1, 'io'], [T_HIT, 0.14, HOLD], [T_HIT + 0.05, -0.08, 'snap'], [DUR, 0, 'io']],
    lr: [[0, 0], [DUR, 0]],
    twist: [[0, 0], [T_MOON, -0.35, 'io'], [T_ALIGN, -0.45, 'io'], [T_HIT - 0.02, -0.5, 'io'], [T_HIT, 0.4, 'snap'], [T_SETTLE, 0.1, 'io'], [DUR, 0, 'io']],
    wide: [[0, 0.2], [T_MOON, 0.42, 'io'], [T_HIT, 0.45, HOLD], [T_HIT + 0.05, 0.55, 'snap'], [DUR, 0.25, 'io']],
    jit: [[0, 0], [T_HIT, 0], [T_HIT + 0.03, 0.12, 'io'], [T_HIT + 0.16, 0, 'io'], [DUR, 0]],
    slide: [[0, [0, 0]], [DUR, [0, 0]]],
    lift: [[0, 0], [DUR, 0]],
    // both hands together low at the weak hip (a drawn-blade set, nothing held), then the cut across and up
    hS: [[0, [0.3, 0.4, -1.4]], [T_IN, [0.35, 0.1, -0.9], 'io'], [T_MOON, [0.3, -0.35, -0.7], 'io'], [T_HIT - 0.04, [0.28, -0.45, -0.75], 'io'], [T_HIT, [0.75, 0.9, 0.6], 'snap'], [T_SETTLE, [0.6, 0.8, 0.2], 'io'], [DUR, [0.3, 0.4, -1.4], 'io']],
    hW: [[0, [0.25, -0.4, -1.4]], [T_IN, [0.3, -0.25, -0.95], 'io'], [T_MOON, [0.28, -0.5, -0.8], 'io'], [T_HIT - 0.04, [0.26, -0.55, -0.82], 'io'], [T_HIT, [0.4, -0.2, -0.2], 'snap'], [DUR, [0.25, -0.4, -1.4], 'io']],
    pS: [[0, 0], [DUR, 0]], pW: [[0, 0], [DUR, 0]],
    fS: [[0, [0.1, 0.42, 0]], [T_MOON, [0.35, 0.5, 0], 'io'], [DUR, [0.12, 0.42, 0], 'io']],
    fW: [[0, [-0.1, 0.42, 0]], [T_MOON, [-0.35, 0.5, 0], 'io'], [DUR, [-0.12, 0.42, 0], 'io']],
    fSon: [[0, 0], [0.2, 1], [2.6, 1], [DUR, 0]], fWon: [[0, 0], [0.2, 1], [2.6, 1], [DUR, 0]],
  },

  // ---------------------------------------------------------------- the camera: a slow push, held wide for the row, the cut
  lens: {
    follow: 0.5,
    z: [[0, 1], [T_IN, 1.5, 'io'], [T_MOON, 1.6, 'io'], [T_ALIGN, 1.35, 'io'], [T_HIT - 0.02, 1.45, 'io'], [T_HIT + 0.04, 1.75, 'snap'], [T_SETTLE + 0.1, 1.4, 'out3'], [DUR - 0.04, 1, 'io']],
    ox: [[0, 0], [DUR - 0.04, 0]],
    oy: [[0, 0], [T_MOON, 0.05, 'io'], [T_ALIGN, 0.02, 'io'], [DUR - 0.04, 0]],
    roll: [[0, 0], [T_HIT, 0], [T_HIT + 0.04, -2, 'snap'], [T_SETTLE, 0, 'io'], [DUR, 0]],
    fz: [[0, 3.2], [T_MOON, 3.8, 'io'], [DUR, 3.2]],
  },
  shake: [{ t: T_HIT, amp: 3, f: 18, d: 8, ang: 0.6 }],

  // ---------------------------------------------------------------- light: a near-black indigo court, a pale rim light
  stage: {
    col: '#06040d',
    dark: [[0, 0], [T_IN, 0.6, 'io'], [T_MOON, 0.7], [T_ALIGN, 0.78], [T_HIT - 0.02, 0.85], [T_HIT, 0.3, HOLD], [T_SETTLE, 0.45], [DUR - 0.04, 0, 'io']],
    pool: [[0, 80], [T_IN, 30, 'io'], [T_ALIGN, 44, 'io'], [T_HIT - 0.02, 22], [T_HIT, 80, HOLD], [DUR - 0.04, 90]],
    mono: [[0, 0], [T_IN, 0.2], [T_HIT, 0.3], [T_SETTLE, 0], [DUR, 0]],
    bars: [[0, 0], [T_IN, 0.12, 'io'], [DUR - 0.3, 0.12], [DUR - 0.04, 0, 'io']],
    rimCol: P.pale, rim: [[0, 0], [T_MOON, 0.6], [T_ALIGN, 0.7], [T_HIT, 1, HOLD], [T_SETTLE + 0.2, 0.4], [DUR - 0.04, 0]],
    floorCol: P.violet, floor: [[0, 0], [T_MOON, 0.25], [T_ALIGN, 0.45], [T_HIT, 0.9, HOLD], [T_SETTLE + 0.2, 0.3], [DUR, 0]],
    floorR: [[0, 4], [T_ALIGN, 6], [T_HIT - 0.02, 3], [T_HIT, 12, HOLD], [DUR, 4]],
    vignCol: '#05030a', vign: [[0, 0], [T_IN, 0.7, 'io'], [DUR - 0.3, 0.7], [DUR - 0.04, 0, 'io']],
  },
  // a thin indigo-violet outline, sharp at the cut, a calm violet line left at the end (ends at 0: the live layer restores)
  aura: {
    k: [[0, 0], [T_IN, 0.2], [T_MOON, 0.45], [T_ALIGN, 0.6], [T_HIT - 0.01, 0.7], [T_HIT, 1.2, HOLD], [T_SETTLE, 0.6], [DUR - 0.05, 0, 'io']],
    h: 8, amp: 0.4, speed: 0.9, side: 1, w: 1, alpha: 0.6, cols: [P.core, P.pale, P.glow, P.violet, P.ink],
  },
  flash: [{ t: T_HIT, d: 0.05, col: '#f4f2ff', a: 0.55 }],
  impact: [{ t: T_HIT + 0.01, d: 0.09, n: 22, frames: [{ bg: P.core, sil: P.main }, { bg: P.ink, sil: P.pale, lines: P.violet }] }],
  lines: [],

  cues: [
    { t: 0.05, sfx: 'live.eclipse.in', v: 0.6 },
    { t: T_IN, sfx: 'live.eclipse.moon', v: 0.7 },
    { t: T_MOON, sfx: 'live.eclipse.shades', v: 0.7 },
    // the shadows: they emerge from him and step out in pairs (850-1400) ...
    shade(T_MOON, -0.4, 0, -3.3, 0, 0.55), shade(T_MOON, 0.4, 0, 3.3, 0, 0.55),
    shade(T_MOON + 0.1, -0.4, 0, -8.6, 0, 0.45, P.violet), shade(T_MOON + 0.1, 0.4, 0, 8.6, 0, 0.45, P.violet),
    // ... hold abreast in one row (1400-1650) ...
    ...ROW.map((dx) => shade(T_ALIGN, dx, 0, 0, 0, 0.27, Math.abs(dx) > 3 ? P.violet : P.main, 0.75)),
    // ... and contract into him (1650-1850)
    ...ROW.map((dx) => shade(T_ALIGN + 0.26, dx, 0, -dx / 0.19, 0, 0.19, P.glow, 0.6)),
    { t: T_ALIGN + 0.25, sfx: 'live.eclipse.gather', v: 0.6 },
    { t: T_HIT, sfx: 'live.eclipse.cut', v: 1 },
    { t: T_HIT + 0.02, ghost: { col: P.core, life: 0.4, alpha: 0.5, hold: 0.08 }, at: T_HIT - 0.04 },
    { t: T_SETTLE + 0.1, sfx: 'live.eclipse.settle', v: 0.5 },
  ],

  // ---------------------------------------------------------------- effects (the crescent, the slashes, the cut, the wave)
  fx: [
    // -- focus: a dashed pale ring closing on him (0-0.35)
    { t: 0.05, d: 0.45, pass: 'back', tag: 'waves', fn: (g, lt, C) => g.ring({ x: C.x, y: C.y, r: 5.5 - 3.8 * sat(lt / 0.32), w: 1, col: P.silver, alpha: 0.55 * sat(lt / 0.1) * (1 - sat((lt - 0.32) / 0.12)), kind: 'dash', n: 28, frac: 0.45 }) },
    // -- the crescent rises behind him (0.35 on; contracts at the cut)
    { t: T_IN, d: T_HIT - T_IN + 0.05, pass: 'back', tag: 'light', fn: (g, lt, C) => { const t = T_IN + lt, k = sat(lt / 0.35) * (1 - 0.7 * sat((t - T_ALIGN) / (T_HIT - T_ALIGN))); crescent(g, C, k, 0.9 * sat(lt / 0.15)); } },
    // -- thin silver-violet slashes round the shadows (0.85-1.4): short diagonal cuts flicking on and off
    { t: T_MOON + 0.05, d: T_ALIGN - T_MOON + 0.1, pass: 'split', tag: 'energy', fn: (g, lt, C) => {
      for (let i = 0; i < 8; i++) {
        const ph = (lt * 7 + i * 0.37) % 1, on = ph < 0.35 ? 1 - ph / 0.35 : 0;
        if (on <= 0.05) continue;
        const sx = (i % 2 ? 1 : -1) * (1.6 + (i % 4) * 1.1), z = 2 + ((i * 7) % 5) * 0.45;
        slash(g, C.x + sx, C.y + ((i * 3) % 3 - 1) * 0.3, z, (i % 3 - 1) * 0.6 + 0.5, 0.6 + (i % 2) * 0.3, on * 0.9);
      }
    } },
    // -- the energy contracts (1.4-1.85): pale motes drawn to his hands
    { t: T_ALIGN, d: T_HIT - T_ALIGN, pass: 'split', tag: 'energy', fn: (g, lt, C) => g.gather({ x: C.hx, y: C.hy, z: 2.6, z0: [1, 5], lt, dur: [0.25, 0.4], stagger: 0.03, n: 14, seed: C.seed + 11, r: [3, 5.5], swirl: 0.15, cols: [P.violet, P.glow, P.pale], core: P.core, split: true }) },
    // -- the cut (1.85): one long thin slash across him, a white core
    { t: T_HIT, d: 0.32, pass: 'front', tag: 'energy', fn: (g, lt, C) => { const a = 1 - sat((lt - 0.12) / 0.2), k = sat(lt / 0.05); slash(g, C.x, C.y + 0.2, 3, 0.42, 5.5 * k, a); } },
    // -- the crescent pressure wave (1.85-2.2): an indigo-white ring and a short arc that rides ahead of it
    { t: T_HIT, d: 0.55, pass: 'split', tag: 'waves', fn: (g, lt, C) => g.wave({ x: C.x, y: C.y, lt, dur: 0.42, kind: 'clean', r0: 0.6, r1: 13, w0: 3, w1: 1, ease: 'out3', cols: [P.core, P.pale, P.glow, P.main], split: true, glow: P.violet, glowA: 0.22 }) },
    { t: T_HIT + 0.02, d: 0.5, pass: 'back', tag: 'waves', fn: (g, lt, C) => g.ring({ x: C.x, y: C.y, r: 0.8 + 9 * sat(lt / 0.4), w: 1, col: P.violet, alpha: 0.85 * (1 - sat((lt - 0.15) / 0.35)), kind: 'dash', n: 32, frac: 0.35 }) },
    { t: T_HIT, d: 0.6, pass: 'split', tag: 'sparks', fn: (g, lt, C) => g.parts({ x: C.hx, y: C.hy, z: [1.5, 3.5], lt, n: 14, seed: C.seed + 40, shape: 'shard', r: [0.4, 1.0], speed: [5, 10], up: [0, 2.5], drag: 3, grav: 4, spin: 6, life: [0.3, 0.55], size: [1, 2], cols: [P.core, P.pale, P.silver, P.glow], split: true }) },
    // -- settle (2.2-2.9): a faint crescent once more, then gone
    { t: T_SETTLE, d: 0.6, pass: 'back', tag: 'light', fn: (g, lt, C) => crescent(g, C, 0.55, 0.45 * (1 - sat(lt / 0.55)), { r: 2.6, z0: 4 }) },
  ],

  // the sounds (synthesized here, original - tones and noise, never a voice)
  sounds: {
    'live.eclipse.in': (s) => { s.osc('sine', 98, 98, 0.5, { gain: 0.06, attack: 0.12 }); s.noise(0.4, { type: 'lowpass', f0: 380, f1: 160, gain: 0.04, attack: 0.1 }); return 0.52; },
    'live.eclipse.moon': (s) => { s.osc('sine', 784, 784, 0.5, { gain: 0.03, attack: 0.15 }); s.osc('sine', 790, 790, 0.5, { gain: 0.025, attack: 0.15 }); s.noise(0.3, { type: 'highpass', f0: 6000, gain: 0.02, attack: 0.1 }); return 0.52; },
    'live.eclipse.shades': (s) => { for (let i = 0; i < 4; i++) s.sweep(900 + i * 220, 2400 + i * 300, 0.09, { gain: 0.03, q: 5, at: i * 0.08 }); s.osc('sine', 196, 196, 0.5, { gain: 0.03, attack: 0.1 }); return 0.52; },
    'live.eclipse.gather': (s) => { s.sweep(2600, 400, 0.22, { gain: 0.04, q: 5 }); s.osc('sine', 147, 110, 0.22, { gain: 0.05 }); return 0.24; },
    'live.eclipse.cut': (s) => {
      s.noise(0.06, { type: 'highpass', f0: 4800, gain: 0.3, attack: 0.0004 });
      s.sweep(5200, 700, 0.14, { gain: 0.09, q: 5 });
      s.osc('sine', 82, 34, 0.55, { gain: 0.3, at: 0.02 });
      s.noise(0.45, { type: 'lowpass', f0: 1100, f1: 130, gain: 0.1, at: 0.03 });
      return 0.6;
    },
    'live.eclipse.settle': (s) => { s.osc('sine', 392, 392, 0.5, { gain: 0.03, attack: 0.15 }); s.osc('sine', 587, 587, 0.5, { gain: 0.02, attack: 0.15 }); return 0.55; },
  },
};
