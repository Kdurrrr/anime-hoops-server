// SCARY MONSTER's Awakening, "SCARY MONSTERS", with the real player (live cinematic; registered by index.js through
// registerLiveScript, script id = the Style id, length = the room's hold, AWAKEN.hold).
// The idea (request 12 §16 timeline, 0-2900 ms): the camera comes in on him and a dark green pressure gathers on the
// floor; he lowers, his posture changes, small green fragments gather in; the stance turns predatory (lean forward, low)
// and a long energy tail grows out behind him, swaying; the energy compresses, then a forceful lunge; a large
// green-white pressure burst, the floor fractures, dust and fragments; the form settles, the tail still, the camera
// comes back. Nobody else is touched or drawn on; never a face, eyes, jaws or a drawn creature: the tail is a thin
// green ribbon with a lime edge on his own body, the rest is pressure, fragments and cracks. The game's own cutscene
// (a close-up, scary ~4:00-4:08) is not drawn.
import { sat } from '../../live/kit.js';

const P = { core: '#f2f4e8', lime: '#b6e34a', lime2: '#8fc23a', green: '#2f6b3a', deep: '#17361d', gold: '#c9a23a', hot: '#e8f7b0', ink: '#0e120c', dust: '#9a9480' };
const HOLD = 'hold';
const T_LOWER = 0.4, T_TAIL = 0.85, T_COMPRESS = 1.4, T_BURST = 1.9, T_SETTLE = 2.2, DUR = 2.9;

// the tail: a chain from the small of his back out behind and to one side, down to the floor; its growth (0..1), sway
// and lash are functions of the cinematic's time (presentation only)
function tail(g, C, T, k) {
  if (k <= 0.01) return;
  const s = C.m || 1, sway = Math.sin(T * 5.2) * 0.35 * (T < T_COMPRESS ? 1 : 0.4), lash = T > T_COMPRESS && T < T_BURST + 0.1 ? Math.sin(sat((T - T_COMPRESS) / 0.5) * Math.PI) * 1.2 : 0;
  const N = 12, len = 4.6 * k;
  let prev = null;
  for (let i = 0; i <= N; i++) {
    const u = i / N, d = len * u;
    const side = s * (0.4 + 1.4 * u + (sway + lash) * u * u);
    const pt = { x: C.hx + side * 1.1, y: C.hy - 0.4 - d * 0.75, z: Math.max(0.15, 2.5 - 2.6 * u + 0.25 * Math.sin(T * 4 + u * 3)) };
    if (prev) {
      const w = Math.max(1, Math.round(3.4 * (1 - u)));
      g.lineW(prev.x, prev.y, prev.z, pt.x, pt.y, pt.z, P.deep, w + 1, 0.95);
      g.lineW(prev.x, prev.y, prev.z, pt.x, pt.y, pt.z, P.green, w, 1);
      g.lineW(prev.x, prev.y, prev.z + 0.08, pt.x, pt.y, pt.z + 0.08, i % 3 === 0 ? P.lime : P.lime2, 1, 0.9);
    }
    prev = pt;
  }
}

export default {
  id: 'scarymonster', name: 'scarymonster.scaryMonsters', dur: DUR, tail: 2.2, pal: P,
  title: { t: 2.0, d: 0.8, text: 'SCARY MONSTERS', scale: 2, y: 0.8, pal: ['#ffffff', P.lime], bar: P.deep },

  // ---------------------------------------------------------------- the body: lower, the predatory stance, compress, lunge, settle
  body: {
    face: [[0, 0.15], [T_LOWER, 0.3, 'io'], [T_TAIL, 0.45, 'io'], [T_COMPRESS, 0.35, 'io'], [T_BURST, 0.1, 'snap'], [DUR, 0.2, 'io']],
    crouch: [[0, 0.1], [T_LOWER, 0.35, 'io'], [T_TAIL, 0.7, 'io'], [T_COMPRESS, 0.8, 'io'], [1.75, 0.95, 'io'], [T_BURST, 0.4, 'snap'], [T_SETTLE, 0.6, 'io'], [DUR, 0.55, 'io']],
    lf: [[0, 0], [T_LOWER, 0.15, 'io'], [T_TAIL, 0.45, 'io'], [T_COMPRESS, 0.55, 'io'], [1.75, 0.3, 'io'], [T_BURST, 0.8, 'snap'], [T_SETTLE, 0.5, 'io'], [DUR, 0.45, 'io']],
    nod: [[0, 0.1], [T_LOWER, 0.3, 'io'], [T_TAIL, 0.15, 'io'], [T_COMPRESS, 0.35, 'io'], [T_BURST, -0.3, 'snap'], [T_SETTLE, 0.05, 'io'], [DUR, 0.1]],
    lr: [[0, 0], [T_TAIL, 0, 'io'], [1.05, 0.25, 'io'], [1.25, -0.2, 'io'], [T_COMPRESS, 0, 'io'], [DUR, 0]],
    wide: [[0, 0.15], [T_LOWER, 0.3, 'io'], [T_TAIL, 0.55, 'io'], [T_COMPRESS, 0.7, 'io'], [T_BURST, 0.85, 'snap'], [DUR, 0.5, 'io']],
    jit: [[0, 0], [T_COMPRESS, 0, HOLD], [1.5, 0.08, 'io'], [1.85, 0.12, 'io'], [T_BURST, 0, 'snap'], [DUR, 0]],
    // both hands low and forward (the stance), pulled back while the energy compresses, thrown forward at the burst
    hS: [[0, [0.3, 0.6, -1.2]], [T_LOWER, [0.4, 0.7, -1.4], 'io'], [T_TAIL, [0.7, 0.6, -1.0], 'io'], [T_COMPRESS, [0.2, 0.8, -0.8], 'io'], [1.8, [-0.3, 0.9, -0.6], 'io'], [T_BURST, [1.2, 0.5, 0.2], 'snap'], [T_SETTLE, [0.7, 0.6, -0.9], 'io'], [DUR, [0.5, 0.6, -1.1], 'io']],
    hW: [[0, [0.3, -0.6, -1.2]], [T_LOWER, [0.4, -0.7, -1.4], 'io'], [T_TAIL, [0.7, -0.6, -1.0], 'io'], [T_COMPRESS, [0.2, -0.8, -0.8], 'io'], [1.8, [-0.3, -0.9, -0.6], 'io'], [T_BURST, [1.2, -0.5, 0.2], 'snap'], [T_SETTLE, [0.7, -0.6, -0.9], 'io'], [DUR, [0.5, -0.6, -1.1], 'io']],
    pS: [[0, 1]], pW: [[0, 1]],
    fS: [[0, [0.05, 0.5, 0]], [T_TAIL, [0.35, 0.8, 0], 'io'], [T_COMPRESS, [0.3, 0.9, 0], 'io'], [T_BURST, [0.8, 0.8, 0], 'snap'], [DUR, [0.3, 0.7, 0], 'io']],
    fW: [[0, [-0.05, 0.5, 0]], [T_TAIL, [-0.35, 0.8, 0], 'io'], [T_COMPRESS, [-0.4, 0.9, 0], 'io'], [T_BURST, [-0.2, 0.8, 0], 'snap'], [DUR, [-0.3, 0.7, 0], 'io']],
    fSon: [[0, 0], [0.2, 1], [2.6, 1], [DUR, 0]], fWon: [[0, 0], [0.2, 1], [2.6, 1], [DUR, 0]],
  },

  // ---------------------------------------------------------------- the camera: in on him, low and close at the compress, a punch at the burst, back
  lens: {
    follow: 0.55,
    z: [[0, 1], [T_LOWER, 1.4, 'io'], [T_TAIL, 1.5, 'io'], [T_COMPRESS, 1.7, 'io'], [T_BURST - 0.02, 1.8, 'io'], [T_BURST, 2.0, HOLD], [T_SETTLE, 1.55, 'out3'], [DUR - 0.04, 1, 'io']],
    ox: [[0, 0], [T_TAIL, 0.03, 'io'], [T_COMPRESS, -0.02, 'io'], [T_BURST, 0, HOLD], [DUR - 0.04, 0]],
    oy: [[0, 0], [T_LOWER, 0.04, 'io'], [T_COMPRESS, 0.06, 'io'], [T_BURST, -0.02, HOLD], [DUR - 0.04, 0]],
    roll: [[0, 0], [T_COMPRESS, -0.4, 'io'], [T_BURST, 0.7, HOLD], [T_SETTLE + 0.1, 0, 'io']],
    fz: [[0, 3.0], [T_COMPRESS, 2.2, 'io'], [T_BURST, 2.6, HOLD], [DUR, 3.0]],
  },
  shake: [{ t: T_BURST, amp: 5, f: 20, d: 7, ang: 0.4 }],

  // ---------------------------------------------------------------- light: a dark green-black court, a lime rim, the burst flash
  stage: {
    col: '#070b06',
    dark: [[0, 0], [T_LOWER, 0.6, 'io'], [T_BURST - 0.02, 0.72], [T_BURST, 0.35, HOLD], [T_SETTLE, 0.5], [DUR - 0.04, 0, 'io']],
    pool: [[0, 80], [T_LOWER, 32, 'io'], [T_COMPRESS, 24], [T_BURST - 0.02, 22], [T_BURST, 60, HOLD], [DUR - 0.04, 90]],
    mono: [[0, 0], [T_LOWER, 0.25, 'io'], [DUR - 0.3, 0.25], [DUR - 0.04, 0, 'io']],
    bars: [[0, 0], [T_LOWER, 0.1, 'io'], [DUR - 0.3, 0.1], [DUR - 0.04, 0, 'io']],
    rimCol: P.lime, rim: [[0, 0], [T_LOWER, 0.4], [T_COMPRESS, 0.8], [T_BURST, 1, HOLD], [T_SETTLE + 0.2, 0.5], [DUR - 0.04, 0]],
    floorCol: P.green, floor: [[0, 0], [T_LOWER, 0.35], [T_COMPRESS, 0.6], [T_BURST, 0.9, HOLD], [T_SETTLE + 0.2, 0.3], [DUR, 0]],
    floorR: [[0, 4], [T_COMPRESS, 2.5], [T_BURST, 9, HOLD], [DUR, 4]],
    vignCol: '#040703', vign: [[0, 0], [T_LOWER, 0.7, 'io'], [DUR - 0.3, 0.7], [DUR - 0.04, 0, 'io']],
  },
  aura: {
    k: [[0, 0], [T_LOWER, 0.35], [T_TAIL, 0.55], [T_COMPRESS, 0.9], [T_BURST - 0.01, 1], [T_BURST, 1.3, HOLD], [T_SETTLE, 0.7], [DUR - 0.05, 0, 'io']],
    h: 8, amp: 2, speed: 1.6, side: 2, w: 1, alpha: 0.7, cols: [P.hot, P.lime, P.green, P.deep, P.ink],
  },
  flash: [{ t: T_BURST, d: 0.06, col: '#f2f4e8', a: 0.8 }],
  impact: [{ t: T_BURST + 0.01, d: 0.1, n: 24, frames: [{ bg: '#f2f4e8', sil: P.ink }, { bg: P.ink, sil: P.lime, lines: P.core }] }],
  lines: [],

  cues: [
    { t: 0.05, sfx: 'live.scarymonster.pressure', v: 0.7 },
    { t: T_LOWER, sfx: 'live.scarymonster.shift', v: 0.6 },
    { t: T_TAIL, sfx: 'live.scarymonster.grow', v: 0.8 },
    { t: T_COMPRESS, sfx: 'live.scarymonster.compress', v: 0.8 },
    { t: 1.6, ghost: { col: P.green, life: 0.4, alpha: 0.45, vx: -0.6, vy: 0.2 }, at: 1.5 },
    { t: T_BURST, sfx: 'live.scarymonster.burst', v: 1 },
    { t: T_BURST + 0.03, ghost: { col: P.lime, life: 0.55, alpha: 0.5, hold: 0.12 }, at: T_BURST - 0.1 },
    { t: T_SETTLE + 0.1, sfx: 'live.scarymonster.settle', v: 0.6 },
  ],

  // ---------------------------------------------------------------- effects (pressure, fragments, the tail, the burst, the fractures)
  fx: [
    // -- the dark green pressure gathering on the floor (0-0.85): rings closing in on him
    ...[0, 1, 2].map((i) => ({ t: 0.05 + i * 0.25, d: 0.55, pass: 'back', tag: 'waves', fn: (g, lt, C) => g.ring({ x: C.x, y: C.y, r: 5.5 - 4.5 * sat(lt / 0.5), w: 1, col: i === 1 ? P.lime2 : P.green, alpha: 0.75 * sat(lt / 0.12) * (1 - sat((lt - 0.4) / 0.15)), kind: 'dash', n: 20, frac: 0.55 }) })),
    { t: 0.1, d: T_COMPRESS, pass: 'back', tag: 'debris', fn: (g, lt, C) => g.pool({ x: C.x, y: C.y, r: 1.2 + 1.4 * sat(lt / 0.8), col: P.deep, alpha: 0.45 * sat(lt / 0.3) * (1 - sat((lt - 1.2) / 0.2)), dither: true }) },
    // -- small green fragments gather in toward him while he lowers (0.4-1.4)
    ...[0, 1, 2].map((i) => ({ t: T_LOWER + i * 0.18, d: 0.5, pass: 'split', tag: 'energy', fn: (g, lt, C) => g.parts({ x: C.hx, y: C.hy, z: [0.3, 2.6], lt, n: 10, seed: C.seed + 3 + i, shape: 'shard', r: [2.5, 3.8], speed: [-6, -3], up: [0, 0.8], drag: 1.5, grav: 0, spin: 4, life: [0.35, 0.5], size: [1, 2], cols: [P.lime, P.green, P.lime2], core: P.hot, split: true }) })),
    // -- the tail (0.85 on): grows out behind him, sways, lashes with the lunge, settles
    { t: T_TAIL, d: DUR - T_TAIL + 0.3, pass: 'back', tag: 'trail', fn: (g, lt, C) => tail(g, C, T_TAIL + lt, sat(lt / 0.5) * (1 - sat((lt - (DUR - T_TAIL)) / 0.3))) },
    // -- the compress (1.4-1.9): tight lime sparks drawn into his core, a low hum ring at his feet
    { t: T_COMPRESS, d: 0.5, pass: 'split', tag: 'sparks', fn: (g, lt, C) => g.parts({ x: C.hx, y: C.hy, z: [1.4, 3.2], lt, n: 18, seed: C.seed + 20, shape: 'dot', r: [1.5, 2.6], speed: [-5, -2], up: [-0.3, 0.3], drag: 1, grav: 0, life: [0.25, 0.4], size: 1, cols: [P.hot, P.lime, P.core], split: true }) },
    { t: T_COMPRESS, d: 0.5, pass: 'back', tag: 'waves', fn: (g, lt, C) => g.ring({ x: C.x, y: C.y, r: 1.6 - 0.6 * sat(lt / 0.45), w: 1, col: P.lime, alpha: 0.9 * (0.6 + 0.4 * Math.sin(lt * 40)), kind: 'dash', n: 16, frac: 0.5 }) },
    // -- the burst (1.9): a large green-white pressure wave, floor fractures, dust and fragments
    { t: T_BURST, d: 0.6, pass: 'split', tag: 'waves', fn: (g, lt, C) => g.wave({ x: C.x, y: C.y, lt, dur: 0.5, kind: 'jagged', jag: 0.2, regen: 0.06, r0: 0.6, r1: 12, w0: 3, w1: 1, ease: 'out3', cols: [P.core, P.hot, P.lime, P.green], split: true, glow: P.lime, glowA: 0.25 }) },
    { t: T_BURST + 0.05, d: 0.6, pass: 'back', tag: 'waves', fn: (g, lt, C) => g.ring({ x: C.x, y: C.y, r: 1 + 8 * sat(lt / 0.45), w: 1, col: P.gold, alpha: 0.8 * (1 - sat((lt - 0.2) / 0.4)), kind: 'dash', n: 24, frac: 0.6 }) },
    ...[0, 1, 2, 3, 4, 5, 6, 7].map((i) => ({ t: T_BURST, d: DUR - T_BURST + 0.6, pass: 'back', tag: 'debris', fn: (g, lt, C) => {
      const a = (i / 8) * Math.PI * 2 + 0.4 + 0.25 * Math.sin(C.seed + i * 7), L = (2.6 + 1.6 * ((i * 5) % 3) / 2) * sat(lt / 0.12), fade = 1 - sat((lt - 0.9) / 0.5);
      const mx = C.x + Math.cos(a) * L * 0.5 + Math.cos(a + 1.2) * 0.4, my = C.y + Math.sin(a) * L * 0.5 + Math.sin(a + 1.2) * 0.4;
      g.floorLine({ x0: C.x + Math.cos(a) * 0.5, y0: C.y + Math.sin(a) * 0.5, x1: mx, y1: my, u: 1, col: P.ink, w: 2, alpha: 0.85 * fade });
      g.floorLine({ x0: mx, y0: my, x1: C.x + Math.cos(a) * L, y1: C.y + Math.sin(a) * L, u: 1, col: P.ink, w: 1, alpha: 0.8 * fade });
      g.floorLine({ x0: C.x + Math.cos(a) * 0.6, y0: C.y + Math.sin(a) * 0.6, x1: mx, y1: my, u: 1, col: i % 2 ? P.lime : P.core, w: 1, alpha: 0.6 * fade * (0.6 + 0.4 * Math.sin(lt * 9 + i)) });
    } })),
    { t: T_BURST, d: 0.9, pass: 'split', tag: 'debris', fn: (g, lt, C) => g.parts({ x: C.x, y: C.y, z: [0, 0.4], lt, n: 22, seed: C.seed + 30, shape: 'chip', r: [0.5, 2], speed: [3, 9], up: [2, 7], drag: 1.2, grav: 22, rest: 0.3, spin: 8, life: [0.5, 0.9], size: [1, 2], cols: [P.dust, '#6f6a5a', P.green], shadow: true, split: true }) },
    { t: T_BURST, d: 0.6, pass: 'split', tag: 'sparks', fn: (g, lt, C) => g.parts({ x: C.hx, y: C.hy, z: [1.5, 3.5], lt, n: 18, seed: C.seed + 40, shape: 'shard', r: [0.4, 1.2], speed: [4, 10], up: [-0.5, 3], drag: 3, grav: 1, spin: 5, life: [0.25, 0.5], size: [1, 2], cols: [P.core, P.hot, P.lime], core: P.core, glow: P.lime, glowK: 0.4, split: true }) },
    { t: T_BURST, d: 0.22, pass: 'front', tag: 'energy', fn: (g, lt, C) => g.glint({ x: C.hx, y: C.hy, z: 3.5, lt, dur: 0.2, r: 6, col: P.core }) },
    // -- the form settles (2.2-2.9): a slow green pressure at his feet, a few lime motes drifting up
    { t: T_SETTLE, d: 0.7, pass: 'split', tag: 'energy', fn: (g, lt, C) => g.parts({ x: C.hx, y: C.hy, z: [0.5, 3], lt, n: 10, seed: C.seed + 50, shape: 'dot', r: [0.6, 1.4], speed: [0.3, 1], up: [0.6, 1.4], drag: 1.5, grav: -0.3, life: [0.45, 0.7], size: [1, 2], cols: [P.lime, P.green, P.hot], split: true }) },
  ],

  // the sounds (synthesized here, original - noise and tones, never a voice or a creature cry)
  sounds: {
    'live.scarymonster.pressure': (s) => { s.noise(0.6, { type: 'lowpass', f0: 240, f1: 160, gain: 0.16, attack: 0.2 }); s.osc('sine', 48, 44, 0.6, { gain: 0.12, attack: 0.2 }); return 0.65; },
    'live.scarymonster.shift': (s) => { s.noise(0.2, { type: 'bandpass', f0: 500, f1: 260, q: 1.2, gain: 0.1, attack: 0.02 }); s.osc('sine', 90, 60, 0.25, { gain: 0.1 }); return 0.26; },
    'live.scarymonster.grow': (s) => { s.sweep(200, 900, 0.5, { gain: 0.05, q: 3 }); s.noise(0.5, { type: 'lowpass', f0: 400, gain: 0.08, attack: 0.1 }); return 0.52; },
    'live.scarymonster.compress': (s) => { s.osc('sawtooth', 60, 140, 0.45, { gain: 0.05, lp: 600, attack: 0.05 }); s.sweep(1200, 300, 0.45, { gain: 0.04, q: 2 }); return 0.48; },
    'live.scarymonster.burst': (s) => {
      s.noise(0.02, { type: 'lowpass', f0: 2600, gain: 0.45, attack: 0.0005 });
      s.osc('sine', 100, 30, 0.6, { gain: 0.36 });
      s.noise(0.6, { type: 'lowpass', f0: 1400, f1: 150, gain: 0.14, at: 0.02 });
      s.noise(0.25, { type: 'highpass', f0: 2400, gain: 0.05, at: 0.05 });
      return 0.7;
    },
    'live.scarymonster.settle': (s) => { s.noise(0.5, { type: 'lowpass', f0: 300, f1: 150, gain: 0.06, attack: 0.15 }); s.osc('sine', 70, 60, 0.5, { gain: 0.05, attack: 0.15 }); return 0.55; },
  },
};
