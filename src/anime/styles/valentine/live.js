// VALENTINE's Awakening, "DOJYAAAAN!", with the real player (live cinematic; registered by index.js through
// registerLiveScript, script id = the Style id, length = the room's hold, AWAKEN.hold).
// The beat sheet (request 12 §17, 0-2900 ms): the camera focuses on him, a confident posture adjustment, chin up, the
// ball in the strong hand (0-400); thin vertical gold seams open round him, the world bends a little (400-900); two
// duplicates of his real silhouette step out to either side and move with him (900-1400); they travel on curved
// paths round him while pink-violet energy gathers (1400-1850); they converge into him and a bright gold-white spatial
// pulse expands (1850-2200); a thin dimensional aura stays and the camera comes back (2200-2900). The duplicates are
// his own rendered silhouette (live ghosts), never a drawn figure; nobody else is touched or drawn.
import { sat } from '../../live/kit.js';

const P = { core: '#fff6fa', pink: '#f07aae', pink2: '#c84f8a', lav: '#b9a2e8', gold: '#e8c25a', hot: '#fff0b8', ink: '#25184a' };
const HOLD = 'hold';
const T_SEAM = 0.4, T_DUP = 0.9, T_CURVE = 1.4, T_PULSE = 1.85, T_SETTLE = 2.2, DUR = 2.9;

// the vertical seams: tall thin gold slits on fixed spots round him, opening (growing up from the floor) and shimmering
function seams(g, C, T) {
  if (T < T_SEAM) return;
  const open = sat((T - T_SEAM) / 0.25), close = T > T_PULSE ? sat((T - T_PULSE) / 0.2) : 0;
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2 + 0.5, r = 2.6 + 0.3 * (i % 2), x = C.x + Math.cos(a) * r, y = C.y + Math.sin(a) * r * 0.6;
    const h = (3.6 + (i % 3) * 0.9) * open * (1 - close), alpha = 0.9 * (1 - close);
    if (h < 0.1 || alpha < 0.03) continue;
    g.lineW(x, y, 0.2, x, y, 0.2 + h, i % 2 ? P.gold : P.hot, 1, alpha);
    g.lineW(x + 0.12, y, 0.4, x + 0.12, y, 0.2 + h * 0.8, P.pink, 1, alpha * 0.5);
  }
}

// a ghost (his real silhouette) at an offset, moving: the duplicates' curved paths are drawn as short linear legs
const dup = (t, at, dx, dy, vx, vy, life, col) => ({ t, ghost: { col, tint: 0.45, life, alpha: 0.75, hold: life * 0.6, dx, dy, vx, vy }, at });

export default {
  id: 'valentine', name: 'valentine.dojyaan', dur: DUR, tail: 1.6, pal: P,
  title: { t: T_PULSE + 0.05, d: 0.85, text: 'DOJYAAAAN!', scale: 2, y: 0.8, pal: ['#ffffff', P.pink], bar: P.ink },

  // ---------------------------------------------------------------- the body: confident, still and symmetrical, then the pulse
  body: {
    face: [[0, 0.1], [T_SEAM, 0.25, 'io'], [T_DUP, 0.3, 'io'], [T_PULSE, 0.3, HOLD], [T_PULSE + 0.05, 0.1, 'snap'], [DUR, 0.15, 'io']],
    crouch: [[0, 0.05], [0.25, 0.12, 'io'], [T_SEAM, 0.04, 'back'], [T_CURVE, 0.06, 'io'], [T_PULSE, 0.16, 'io'], [T_PULSE + 0.05, 0.02, 'snap'], [DUR, 0.06, 'io']],
    nod: [[0, 0], [0.25, -0.3, 'io'], [T_DUP, -0.35, 'io'], [T_PULSE, -0.35, HOLD], [T_PULSE + 0.05, -0.05, 'snap'], [DUR, -0.1, 'io']],
    lf: [[0, 0], [T_SEAM, -0.08, 'io'], [T_PULSE, -0.08, HOLD], [T_PULSE + 0.05, 0.12, 'snap'], [DUR, 0, 'io']],
    twist: [[0, 0], [0.25, 0.12, 'io'], [T_SEAM, 0, 'io'], [DUR, 0]],
    wide: [[0, 0.2], [T_SEAM, 0.3, 'io'], [T_PULSE, 0.3, HOLD], [T_PULSE + 0.05, 0.5, 'snap'], [DUR, 0.3, 'io']],
    jit: [[0, 0], [DUR, 0]],
    // the ball held up in the strong hand (presented), the weak hand opened out to the side; both thrown wide at the pulse
    hS: [[0, [0.4, 0.2, -0.3]], [0.25, [0.5, 0.4, 0.6], 'back'], [T_DUP, [0.45, 0.45, 0.8], 'io'], [T_PULSE, [0.45, 0.45, 0.8], HOLD], [T_PULSE + 0.05, [0.7, 1.1, 0.3], 'snap'], [DUR, [0.35, 0.4, -0.8], 'io']],
    hW: [[0, [0.1, -0.5, -1.6]], [T_SEAM, [0.2, -1.0, -0.6], 'io'], [T_PULSE, [0.2, -1.0, -0.6], HOLD], [T_PULSE + 0.05, [0.4, -1.3, 0.2], 'snap'], [DUR, [0.1, -0.4, -1.8], 'io']],
    pS: [[0, 1]], pW: [[0, 3]],
    fS: [[0, [0.1, 0.4, 0]], [T_SEAM, [0.15, 0.45, 0], 'io'], [DUR, [0.15, 0.4, 0], 'io']],
    fW: [[0, [-0.1, 0.4, 0]], [T_SEAM, [-0.15, 0.45, 0], 'io'], [DUR, [-0.15, 0.4, 0], 'io']],
    fSon: [[0, 0], [0.2, 1], [2.6, 1], [DUR, 0]], fWon: [[0, 0], [0.2, 1], [2.6, 1], [DUR, 0]],
  },

  // ---------------------------------------------------------------- the camera: focus, a slow push, the pulse punch, back
  lens: {
    follow: 0.5,
    z: [[0, 1], [T_SEAM, 1.35, 'io'], [T_CURVE, 1.55, 'io'], [T_PULSE, 1.65, 'io'], [T_PULSE + 0.04, 1.85, 'snap'], [T_SETTLE + 0.1, 1.45, 'out3'], [DUR - 0.04, 1, 'io']],
    ox: [[0, 0], [DUR - 0.04, 0]],
    oy: [[0, 0], [T_DUP, 0.04, 'io'], [T_PULSE, 0.02], [DUR - 0.04, 0]],
    roll: [[0, 0], [T_SEAM, -1.5, 'io'], [T_CURVE, 1.5, 'io'], [T_PULSE, 0, 'snap'], [DUR, 0]],
    fz: [[0, 3.2], [T_DUP, 3.5, 'io'], [T_PULSE, 3.3], [DUR, 3.2]],
  },
  shake: [{ t: T_PULSE, amp: 3, f: 16, d: 9, ang: 1.57 }],

  // ---------------------------------------------------------------- light: a deep indigo court, a gold rim, a pink floor glow
  stage: {
    col: '#0a0714',
    dark: [[0, 0], [T_SEAM, 0.55, 'io'], [T_CURVE, 0.7], [T_PULSE - 0.02, 0.78], [T_PULSE, 0.35, HOLD], [T_SETTLE, 0.45], [DUR - 0.04, 0, 'io']],
    pool: [[0, 80], [T_SEAM, 38, 'io'], [T_CURVE, 30], [T_PULSE - 0.02, 26], [T_PULSE, 70, HOLD], [DUR - 0.04, 90]],
    mono: [[0, 0], [DUR, 0]],
    bars: [[0, 0], [T_SEAM, 0.1, 'io'], [DUR - 0.3, 0.1], [DUR - 0.04, 0, 'io']],
    rimCol: P.gold, rim: [[0, 0], [T_SEAM, 0.5], [T_DUP, 0.7], [T_PULSE, 1, HOLD], [T_SETTLE + 0.2, 0.5], [DUR - 0.04, 0]],
    floorCol: P.pink2, floor: [[0, 0], [T_SEAM, 0.3], [T_CURVE, 0.6], [T_PULSE, 0.85, HOLD], [T_SETTLE + 0.2, 0.35], [DUR, 0]],
    floorR: [[0, 4], [T_CURVE, 3.2], [T_PULSE, 11, HOLD], [DUR, 4]],
    vignCol: '#08050f', vign: [[0, 0], [T_SEAM, 0.65, 'io'], [DUR - 0.3, 0.65], [DUR - 0.04, 0, 'io']],
  },
  // a thin pink-gold aura (tall and calm)
  aura: {
    k: [[0, 0], [T_SEAM, 0.25], [T_DUP, 0.5], [T_CURVE, 0.75], [T_PULSE - 0.01, 0.85], [T_PULSE, 1.3, HOLD], [T_SETTLE, 0.7], [DUR - 0.05, 0, 'io']],
    h: 9, amp: 0.7, speed: 0.8, side: 1, w: 1, alpha: 0.65, cols: [P.core, P.gold, P.pink, P.lav, P.ink],
  },
  flash: [{ t: T_PULSE, d: 0.06, col: '#fff6fa', a: 0.7 }],
  impact: [{ t: T_PULSE + 0.01, d: 0.09, n: 24, frames: [{ bg: '#fff6fa', sil: P.ink }, { bg: P.ink, sil: P.gold, lines: P.pink }] }],
  lines: [],

  cues: [
    { t: 0.05, sfx: 'live.valentine.focus', v: 0.6 },
    { t: T_SEAM, sfx: 'live.valentine.seam', v: 0.7 },
    // the two duplicates: they step out to either side (symmetric), then travel round him on curved legs, then in
    { t: T_DUP, sfx: 'live.valentine.dup', v: 0.7 },
    dup(T_DUP, T_DUP, -2.4, 0, 0, 0, 0.55, P.pink), dup(T_DUP, T_DUP, 2.4, 0, 0, 0, 0.55, P.gold),
    dup(T_CURVE, T_CURVE, -2.4, 0, 2.2, -2.6, 0.24, P.pink), dup(T_CURVE, T_CURVE, 2.4, 0, -2.2, 2.6, 0.24, P.gold),
    dup(T_CURVE + 0.22, T_CURVE + 0.22, -1.9, -0.6, 3.4, 1.0, 0.24, P.pink), dup(T_CURVE + 0.22, T_CURVE + 0.22, 1.9, 0.6, -3.4, -1.0, 0.24, P.gold),
    dup(T_PULSE - 0.2, T_PULSE - 0.2, -1.2, 0.2, 5.5, -1.0, 0.22, P.lav), dup(T_PULSE - 0.2, T_PULSE - 0.2, 1.2, -0.2, -5.5, 1.0, 0.22, P.lav),
    { t: T_PULSE, sfx: 'live.valentine.pulse', v: 1 },
    { t: T_PULSE + 0.03, ghost: { col: P.hot, life: 0.45, alpha: 0.5, hold: 0.1 }, at: T_PULSE - 0.05 },
    { t: T_SETTLE + 0.1, sfx: 'live.valentine.settle', v: 0.5 },
  ],

  // ---------------------------------------------------------------- effects (seams, curved ribbons, the gathering, the pulse)
  fx: [
    // -- focus: a slow thin gold ring closing in on him (0-0.4)
    { t: 0.05, d: 0.5, pass: 'back', tag: 'waves', fn: (g, lt, C) => g.ring({ x: C.x, y: C.y, r: 6 - 4.2 * sat(lt / 0.42), w: 1, col: P.gold, alpha: 0.6 * sat(lt / 0.12) * (1 - sat((lt - 0.38) / 0.12)), kind: 'dash', n: 24, frac: 0.5 }) },
    // -- the vertical gold seams round him (0.4 on, closing at the pulse)
    { t: T_SEAM, d: T_PULSE - T_SEAM + 0.25, pass: 'split', tag: 'energy', fn: (g, lt, C) => seams(g, C, T_SEAM + lt) },
    // -- the curved spatial ribbons: one pink, one gold, wound the opposite ways (the duplicates' paths, 1.4-1.85)
    { t: T_CURVE, d: T_PULSE - T_CURVE + 0.15, pass: 'split', tag: 'trail', fn: (g, lt, C) => g.ribbon({ x: C.hx, y: C.hy, head: sat(lt / 0.4), tail: 0.45, turns: 0.9, r0: 2.6, r1: 1.0, z0: 0.6, z1: 3.6, w: 1, cols: [P.ink, P.pink2, P.pink, P.core], alpha: 0.9 * (1 - sat((lt - 0.45) / 0.15)), split: true }) },
    { t: T_CURVE + 0.05, d: T_PULSE - T_CURVE + 0.1, pass: 'split', tag: 'trail', fn: (g, lt, C) => g.ribbon({ x: C.hx, y: C.hy, head: sat(lt / 0.4), tail: 0.45, turns: -0.9, r0: 2.6, r1: 1.0, z0: 0.4, z1: 3.2, w: 1, cols: [P.ink, P.gold, P.hot, P.core], alpha: 0.9 * (1 - sat((lt - 0.4) / 0.15)), split: true }) },
    // -- the pink-violet energy gathering in (motes drawn toward his chest)
    { t: T_CURVE, d: T_PULSE - T_CURVE, pass: 'split', tag: 'energy', fn: (g, lt, C) => g.parts({ x: C.hx, y: C.hy, z: [1.4, 3.4], lt, n: 16, seed: C.seed + 7, shape: 'diamond', r: [2.6, 3.6], speed: [-6, -3], up: [-0.2, 0.2], drag: 1, grav: 0, life: [0.3, 0.45], size: [1, 2], cols: [P.pink, P.lav, P.core], split: true }) },
    // -- the pulse (1.85): a gold-white spatial wave, a lavender ring behind it, a glint, mirrored fragments out
    { t: T_PULSE, d: 0.6, pass: 'split', tag: 'waves', fn: (g, lt, C) => g.wave({ x: C.x, y: C.y, lt, dur: 0.45, kind: 'clean', r0: 0.6, r1: 12, w0: 3, w1: 1, ease: 'out3', cols: [P.core, P.hot, P.gold, P.pink], split: true, glow: P.gold, glowA: 0.25 }) },
    { t: T_PULSE + 0.05, d: 0.6, pass: 'back', tag: 'waves', fn: (g, lt, C) => g.ring({ x: C.x, y: C.y, r: 1 + 8 * sat(lt / 0.4), w: 1, col: P.lav, alpha: 0.8 * (1 - sat((lt - 0.2) / 0.4)), kind: 'dash', n: 28, frac: 0.6 }) },
    { t: T_PULSE, d: 0.22, pass: 'front', tag: 'light', fn: (g, lt, C) => g.glint({ x: C.hx, y: C.hy, z: 3.2, lt, dur: 0.2, r: 6, col: P.core }) },
    { t: T_PULSE, d: 0.7, pass: 'split', tag: 'sparks', fn: (g, lt, C) => g.parts({ x: C.hx, y: C.hy, z: [1.2, 3.4], lt, n: 16, seed: C.seed + 40, shape: 'diamond', r: [0.4, 1.2], speed: [4, 9], up: [-0.5, 2], drag: 3, grav: 0.5, spin: 4, life: [0.3, 0.6], size: [1, 2], cols: [P.core, P.hot, P.gold, P.pink], split: true }) },
    // -- the aura settles (2.2-2.9): two thin seams stay a moment, motes drift up
    { t: T_SETTLE, d: 0.7, pass: 'split', tag: 'energy', fn: (g, lt, C) => { const a = 0.7 * (1 - sat(lt / 0.6)); g.lineW(C.x - 1.6, C.y, 0.2, C.x - 1.6, C.y, 3.2, P.gold, 1, a); g.lineW(C.x + 1.6, C.y, 0.2, C.x + 1.6, C.y, 3.2, P.gold, 1, a); } },
    { t: T_SETTLE, d: 0.7, pass: 'split', tag: 'energy', fn: (g, lt, C) => g.parts({ x: C.hx, y: C.hy, z: [0.5, 3], lt, n: 10, seed: C.seed + 50, shape: 'dot', r: [0.6, 1.3], speed: [0.2, 0.8], up: [0.6, 1.3], drag: 1.5, grav: -0.3, life: [0.45, 0.7], size: [1, 2], cols: [P.gold, P.pink, P.lav], split: true }) },
  ],

  // the sounds (synthesized here, original - tones and noise, never a voice)
  sounds: {
    'live.valentine.focus': (s) => { s.osc('sine', 147, 147, 0.5, { gain: 0.08, attack: 0.15 }); s.noise(0.4, { type: 'lowpass', f0: 400, gain: 0.04, attack: 0.15 }); return 0.52; },
    'live.valentine.seam': (s) => { s.osc('sine', 660, 990, 0.3, { gain: 0.04, attack: 0.02 }); s.osc('sine', 667, 1001, 0.3, { gain: 0.04, attack: 0.02 }); s.noise(0.03, { type: 'bandpass', f0: 5200, q: 5, gain: 0.1 }); return 0.32; },
    'live.valentine.dup': (s) => { s.osc('sine', 1320, 1320, 0.4, { gain: 0.025, attack: 0.05 }); s.osc('sine', 1328, 1328, 0.4, { gain: 0.025, attack: 0.05 }); s.osc('triangle', 660, 660, 0.3, { gain: 0.02, at: 0.1 }); return 0.42; },
    'live.valentine.pulse': (s) => {
      s.noise(0.02, { type: 'highpass', f0: 2600, gain: 0.35, attack: 0.0004 });
      s.osc('sine', 110, 34, 0.6, { gain: 0.34 });
      s.noise(0.5, { type: 'lowpass', f0: 1400, f1: 150, gain: 0.12, at: 0.02 });
      s.osc('sine', 587, 587, 0.5, { gain: 0.03, at: 0.05 });
      s.osc('sine', 880, 880, 0.45, { gain: 0.02, at: 0.07 });
      return 0.65;
    },
    'live.valentine.settle': (s) => { s.osc('sine', 294, 294, 0.5, { gain: 0.03, attack: 0.15 }); s.osc('sine', 440, 440, 0.5, { gain: 0.02, attack: 0.15 }); return 0.55; },
  },
};
