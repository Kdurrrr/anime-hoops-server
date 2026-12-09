// JOHNNY's Awakening, "THE GOLDEN RATIO", with the real player (live cinematic; registered by index.js through
// registerLiveScript, script id = the Style id, length = the room's hold, AWAKEN.hold).
// The beat sheet (request 12 §19, 0-2900 ms): the camera focuses on him, a small golden spiral near the ball (0-350);
// a controlled ball rotation, golden particles begin to orbit (350-850); the rotation grows more complex, golden
// geometric curves expand, the ball wrapped in concentrated rotation (850-1450); a decisive finishing posture, the
// spiral contracts (1450-1850); a brilliant golden-white rotational wave, curved fragments scatter (1850-2200); the
// aura stabilizes and the camera comes back (2200-2900). The spirals are true golden spirals (the radius grows by
// 1.618 every quarter turn): structured, never random decoration. Nobody else is touched or drawn.
import { sat } from '../../live/kit.js';

const P = { core: '#fff8ec', gold: '#f2c230', hot: '#ffe9a0', orange: '#f08a3c', pink: '#f4b8c8', ink: '#3a1e52' };
const HOLD = 'hold';
const PHI = 1.618, Q = Math.PI / 2;
const T_ROT = 0.35, T_CURVE = 0.85, T_POSE = 1.45, T_WAVE = 1.85, T_SETTLE = 2.2, DUR = 2.9;

// a golden spiral: r = s * PHI^(theta / (pi/2)) - s (ft) is its outer radius - drawn over `turns` turns; `u` (0..1) of it
// drawn from the outside in; `sq` squashes y (1 = a vertical plane round the ball, 0.6 = lying on the floor)
function spiral(g, x, y, z, s, rot, u, cols, alpha, { turns = 2.5, sq = 0.6, vertical = false, w = 1 } = {}) {
  if (u <= 0.01 || alpha <= 0.02) return;
  const n = 48, t1 = turns * 4 * Q, tA = t1 * (1 - u);
  let prev = null;
  for (let i = 0; i <= n; i++) {
    const th = t1 - ((t1 - tA) * i) / n, r = s * Math.pow(PHI, (th - t1) / Q);
    const a = th + rot, px = x + Math.cos(a) * r, py = vertical ? y : y + Math.sin(a) * r * sq, pz = vertical ? z + Math.sin(a) * r : z;
    const pt = { x: px, y: py, z: pz };
    if (prev) g.lineW(prev.x, prev.y, prev.z, pt.x, pt.y, pt.z, cols[Math.min(cols.length - 1, Math.floor((i / n) * cols.length))], w, alpha);
    prev = pt;
  }
}

export default {
  id: 'johnny', name: 'johnny.goldenRatio', dur: DUR, tail: 1.6, pal: P,
  title: { t: T_WAVE + 0.05, d: 0.85, text: 'THE GOLDEN RATIO', scale: 2, y: 0.8, pal: ['#ffffff', P.gold], bar: P.ink },

  // ---------------------------------------------------------------- the body: the ball turned at the fingertips, then the finishing posture
  body: {
    face: [[0, 0.1], [T_ROT, 0.2, 'io'], [T_CURVE, 0.25, 'io'], [T_POSE, 0.3, 'io'], [T_WAVE, 0.3, HOLD], [T_WAVE + 0.05, 0.1, 'snap'], [DUR, 0.15, 'io']],
    crouch: [[0, 0.04], [T_ROT, 0.1, 'io'], [T_CURVE, 0.12, 'io'], [T_POSE, 0.22, 'io'], [T_WAVE, 0.24, HOLD], [T_WAVE + 0.05, 0.02, 'snap'], [DUR, 0.06, 'io']],
    nod: [[0, 0], [T_ROT, 0.15, 'io'], [T_CURVE, 0.2, 'io'], [T_POSE, -0.2, 'io'], [T_WAVE, -0.25, HOLD], [T_WAVE + 0.05, -0.05, 'snap'], [DUR, -0.1, 'io']],
    lf: [[0, 0], [T_POSE, 0.1, 'io'], [T_WAVE, 0.12, HOLD], [T_WAVE + 0.05, -0.05, 'snap'], [DUR, 0, 'io']],
    twist: [[0, 0], [T_ROT, 0.1, 'io'], [T_CURVE, -0.1, 'io'], [T_POSE, 0.25, 'io'], [T_WAVE, 0.25, HOLD], [T_WAVE + 0.05, -0.1, 'snap'], [DUR, 0, 'io']],
    wide: [[0, 0.2], [T_POSE, 0.35, 'io'], [T_WAVE, 0.35, HOLD], [T_WAVE + 0.05, 0.45, 'snap'], [DUR, 0.25, 'io']],
    jit: [[0, 0], [DUR, 0]],
    // the ball held up at the strong hand's fingertips and turned (small circles of the hand), the other hand guiding;
    // at the pose the strong arm points forward (the finishing posture), thrown open at the wave
    hS: [[0, [0.4, 0.2, -0.3]], [T_ROT, [0.5, 0.3, 0.8], 'io'], [0.6, [0.55, 0.45, 0.9], 'io'], [T_CURVE, [0.45, 0.3, 0.95], 'io'], [1.15, [0.55, 0.45, 0.9], 'io'], [T_POSE, [0.9, 0.3, 0.5], 'io'], [T_WAVE, [0.95, 0.3, 0.5], HOLD], [T_WAVE + 0.05, [0.7, 1.1, 0.3], 'snap'], [DUR, [0.35, 0.4, -0.8], 'io']],
    hW: [[0, [0.1, -0.5, -1.6]], [T_ROT, [0.3, -0.2, 0.6], 'io'], [T_POSE, [0.1, -0.8, -0.2], 'io'], [T_WAVE, [0.1, -0.8, -0.2], HOLD], [T_WAVE + 0.05, [0.4, -1.3, 0.2], 'snap'], [DUR, [0.1, -0.4, -1.8], 'io']],
    pS: [[0, 1]], pW: [[0, 3]],
    fS: [[0, [0.1, 0.4, 0]], [T_POSE, [0.3, 0.45, 0], 'io'], [DUR, [0.15, 0.4, 0], 'io']],
    fW: [[0, [-0.1, 0.4, 0]], [T_POSE, [-0.25, 0.45, 0], 'io'], [DUR, [-0.15, 0.4, 0], 'io']],
    fSon: [[0, 0], [0.2, 1], [2.6, 1], [DUR, 0]], fWon: [[0, 0], [0.2, 1], [2.6, 1], [DUR, 0]],
  },

  // ---------------------------------------------------------------- the camera: focus, a slow turning push, the wave punch, back
  lens: {
    follow: 0.5,
    z: [[0, 1], [T_ROT, 1.35, 'io'], [T_CURVE, 1.5, 'io'], [T_POSE, 1.7, 'io'], [T_WAVE, 1.75, 'io'], [T_WAVE + 0.04, 1.95, 'snap'], [T_SETTLE + 0.1, 1.45, 'out3'], [DUR - 0.04, 1, 'io']],
    ox: [[0, 0], [DUR - 0.04, 0]],
    oy: [[0, 0], [T_CURVE, 0.04, 'io'], [T_WAVE, 0.02], [DUR - 0.04, 0]],
    roll: [[0, 0], [T_CURVE, 2, 'io'], [T_POSE, 3.5, 'io'], [T_WAVE, 0, 'snap'], [DUR, 0]],
    fz: [[0, 3.2], [T_CURVE, 3.4, 'io'], [T_WAVE, 3.3], [DUR, 3.2]],
  },
  shake: [{ t: T_WAVE, amp: 3, f: 16, d: 9, ang: 1.57 }],

  // ---------------------------------------------------------------- light: a deep purple court, a gold rim, a warm floor glow
  stage: {
    col: '#0c0714',
    dark: [[0, 0], [T_ROT, 0.5, 'io'], [T_CURVE, 0.65], [T_WAVE - 0.02, 0.78], [T_WAVE, 0.35, HOLD], [T_SETTLE, 0.45], [DUR - 0.04, 0, 'io']],
    pool: [[0, 80], [T_ROT, 40, 'io'], [T_CURVE, 32], [T_WAVE - 0.02, 26], [T_WAVE, 70, HOLD], [DUR - 0.04, 90]],
    mono: [[0, 0], [DUR, 0]],
    bars: [[0, 0], [T_ROT, 0.1, 'io'], [DUR - 0.3, 0.1], [DUR - 0.04, 0, 'io']],
    rimCol: P.gold, rim: [[0, 0], [T_ROT, 0.5], [T_CURVE, 0.75], [T_WAVE, 1, HOLD], [T_SETTLE + 0.2, 0.5], [DUR - 0.04, 0]],
    floorCol: P.orange, floor: [[0, 0], [T_ROT, 0.3], [T_CURVE, 0.55], [T_WAVE, 0.85, HOLD], [T_SETTLE + 0.2, 0.35], [DUR, 0]],
    floorR: [[0, 4], [T_CURVE, 3.4], [T_WAVE, 11, HOLD], [DUR, 4]],
    vignCol: '#08050c', vign: [[0, 0], [T_ROT, 0.6, 'io'], [DUR - 0.3, 0.6], [DUR - 0.04, 0, 'io']],
  },
  // a warm gold aura, turning
  aura: {
    k: [[0, 0], [T_ROT, 0.25], [T_CURVE, 0.55], [T_POSE, 0.8], [T_WAVE - 0.01, 0.6], [T_WAVE, 1.3, HOLD], [T_SETTLE, 0.7], [DUR - 0.05, 0, 'io']],
    h: 9, amp: 0.8, speed: 1.2, side: 1, w: 1, alpha: 0.65, cols: [P.core, P.hot, P.gold, P.orange, P.ink],
  },
  flash: [{ t: T_WAVE, d: 0.06, col: '#fff8ec', a: 0.7 }],
  impact: [{ t: T_WAVE + 0.01, d: 0.09, n: 24, frames: [{ bg: '#fff8ec', sil: P.ink }, { bg: P.ink, sil: P.gold, lines: P.orange }] }],
  lines: [],

  cues: [
    { t: 0.05, sfx: 'live.johnny.focus', v: 0.6 },
    { t: T_ROT, sfx: 'live.johnny.turn', v: 0.6 },
    { t: T_CURVE, sfx: 'live.johnny.curve', v: 0.7 },
    { t: T_POSE, sfx: 'live.johnny.tight', v: 0.7 },
    { t: T_WAVE, sfx: 'live.johnny.wave', v: 1 },
    { t: T_WAVE + 0.03, ghost: { col: P.hot, life: 0.45, alpha: 0.5, hold: 0.1 }, at: T_WAVE - 0.05 },
    { t: T_SETTLE + 0.1, sfx: 'live.johnny.settle', v: 0.5 },
  ],

  // ---------------------------------------------------------------- effects (the spirals, the orbit, the contraction, the wave)
  fx: [
    // -- focus: a small golden spiral at the ball (0-0.35), drawing itself inward
    { t: 0.05, d: T_ROT + 0.1, pass: 'split', tag: 'energy', fn: (g, lt, C) => spiral(g, C.hx, C.hy, 3, 0.9, lt * 4, sat(lt / 0.3), [P.orange, P.gold, P.hot], 0.85 * (1 - sat((lt - 0.35) / 0.1)), { turns: 1.5, vertical: true }) },
    // -- the controlled rotation: particles begin orbiting the ball (0.35-0.85)
    { t: T_ROT, d: T_POSE - T_ROT, pass: 'split', tag: 'energy', fn: (g, lt, C) => { for (let i = 0; i < 8; i++) { const a = lt * (5 + lt * 4) + (i / 8) * Math.PI * 2, r = 1.1 + 0.25 * Math.sin(i * 1.7 + lt * 3); g.lineW(C.hx + Math.cos(a) * r, C.hy, 3 + Math.sin(a) * r, C.hx + Math.cos(a - 0.25) * r, C.hy, 3 + Math.sin(a - 0.25) * r, i % 3 ? P.gold : P.core, 1, 0.85 * sat(lt / 0.15)); } } },
    // -- the complex rotation: two counter-turning golden spirals on the floor expanding (0.85-1.45), and the ball's spiral
    { t: T_CURVE, d: T_POSE - T_CURVE + 0.4, pass: 'back', tag: 'waves', fn: (g, lt, C) => { const u = sat(lt / 0.5), c = 1 - sat((lt - 0.6) / 0.4); spiral(g, C.x, C.y, 0.05, 2.4 + 2 * u, lt * 2.2, u, [P.orange, P.gold, P.hot, P.core], 0.95 * c, { turns: 2.5, w: 2 }); spiral(g, C.x, C.y, 0.05, 2 + 1.6 * u, -lt * 2.2 + Math.PI, u * 0.8, [P.pink, P.gold, P.core], 0.75 * c, { turns: 2.2 }); } },
    { t: T_CURVE, d: T_WAVE - T_CURVE, pass: 'split', tag: 'energy', fn: (g, lt, C) => spiral(g, C.hx, C.hy, 3, 1.3, lt * 9, 1, [P.orange, P.gold, P.core], 0.9 * sat(lt / 0.1), { turns: 2, vertical: true }) },
    // -- the golden geometric curves: arcs of a growing golden rectangle sequence round him (0.85-1.45)
    { t: T_CURVE + 0.1, d: T_POSE - T_CURVE, pass: 'back', tag: 'waves', fn: (g, lt, C) => { const k = sat(lt / 0.45); for (let i = 0; i < 5; i++) { const r = 0.9 * Math.pow(PHI, i) * k; g.ring({ x: C.x, y: C.y, r, w: 1, col: i % 2 ? P.gold : P.orange, alpha: 0.5 * (1 - i / 6) * (1 - sat((lt - 0.45) / 0.15)), kind: 'dash', n: 10 + i * 4, frac: 0.4 }); } } },
    // -- the contraction (1.45-1.85): energy drawn in to the ball
    { t: T_POSE, d: T_WAVE - T_POSE, pass: 'split', tag: 'energy', fn: (g, lt, C) => g.gather({ x: C.hx, y: C.hy, z: 3, z0: [0.5, 4.5], lt, dur: [0.18, 0.26], stagger: 0.16, n: 14, seed: C.seed + 9, r: [2.5, 4], swirl: 2.4, cols: [P.ink, P.orange, P.gold, P.core], core: P.core, split: true }) },
    // -- the wave (1.85): a golden-white rotational wave, a rotating dashed ring, a glint, curved fragments out
    { t: T_WAVE, d: 0.6, pass: 'split', tag: 'waves', fn: (g, lt, C) => g.wave({ x: C.x, y: C.y, lt, dur: 0.45, kind: 'clean', r0: 0.6, r1: 12, w0: 3, w1: 1, ease: 'out3', cols: [P.core, P.hot, P.gold, P.orange], split: true, glow: P.gold, glowA: 0.25 }) },
    { t: T_WAVE + 0.04, d: 0.6, pass: 'back', tag: 'waves', fn: (g, lt, C) => g.ring({ x: C.x, y: C.y, r: 1 + 8 * sat(lt / 0.4), w: 1, col: P.gold, alpha: 0.8 * (1 - sat((lt - 0.2) / 0.4)), kind: 'dash', n: 21, frac: 0.618, rot: lt * 4 }) },
    { t: T_WAVE, d: 0.22, pass: 'front', tag: 'light', fn: (g, lt, C) => g.glint({ x: C.hx, y: C.hy, z: 3.2, lt, dur: 0.2, r: 6, col: P.core }) },
    { t: T_WAVE, d: 0.7, pass: 'split', tag: 'sparks', fn: (g, lt, C) => g.parts({ x: C.hx, y: C.hy, z: [1.2, 3.4], lt, n: 13, seed: C.seed + 40, shape: 'shard', r: [0.4, 1.2], speed: [4, 9], up: [-0.5, 2], drag: 3, grav: 0.5, spin: 6, life: [0.3, 0.6], size: [1, 2], cols: [P.core, P.hot, P.gold, P.orange], split: true }) },
    // -- settle (2.2-2.9): one slow floor spiral fades, motes drift up
    { t: T_SETTLE, d: 0.7, pass: 'back', tag: 'waves', fn: (g, lt, C) => spiral(g, C.x, C.y, 0.05, 3.6, lt * 1.2, 1, [P.orange, P.gold, P.hot], 0.7 * (1 - sat(lt / 0.65)), { turns: 2, w: 2 }) },
    { t: T_SETTLE, d: 0.7, pass: 'split', tag: 'energy', fn: (g, lt, C) => g.parts({ x: C.hx, y: C.hy, z: [0.5, 3], lt, n: 10, seed: C.seed + 50, shape: 'dot', r: [0.6, 1.3], speed: [0.2, 0.8], up: [0.6, 1.3], drag: 1.5, grav: -0.3, life: [0.45, 0.7], size: [1, 2], cols: [P.gold, P.hot, P.pink], split: true }) },
  ],

  // the sounds (synthesized here, original - tones and noise, never a voice)
  sounds: {
    'live.johnny.focus': (s) => { s.osc('sine', 147, 147, 0.5, { gain: 0.08, attack: 0.15 }); s.noise(0.4, { type: 'lowpass', f0: 400, gain: 0.04, attack: 0.15 }); return 0.52; },
    'live.johnny.turn': (s) => { s.sweep(500, 1500, 0.45, { gain: 0.035, q: 8 }); s.osc('sine', 523, 523, 0.45, { gain: 0.03, attack: 0.1 }); return 0.47; },
    'live.johnny.curve': (s) => { s.sweep(700, 2600, 0.55, { gain: 0.04, q: 8 }); s.osc('sine', 523, 523, 0.55, { gain: 0.03 }); s.osc('sine', 847, 847, 0.55, { gain: 0.025, attack: 0.1 }); return 0.57; },
    'live.johnny.tight': (s) => { s.sweep(2600, 700, 0.38, { gain: 0.04, q: 8 }); s.osc('sine', 1370, 1370, 0.35, { gain: 0.015, attack: 0.1 }); return 0.4; },
    'live.johnny.wave': (s) => {
      s.noise(0.02, { type: 'highpass', f0: 2600, gain: 0.35, attack: 0.0004 });
      s.osc('sine', 110, 34, 0.6, { gain: 0.34 });
      s.noise(0.5, { type: 'lowpass', f0: 1400, f1: 150, gain: 0.12, at: 0.02 });
      s.osc('sine', 523, 523, 0.5, { gain: 0.03, at: 0.05 });
      s.osc('sine', 847, 847, 0.45, { gain: 0.02, at: 0.07 });
      return 0.65;
    },
    'live.johnny.settle': (s) => { s.osc('sine', 262, 262, 0.5, { gain: 0.03, attack: 0.15 }); s.osc('sine', 424, 424, 0.5, { gain: 0.02, attack: 0.15 }); return 0.55; },
  },
};
