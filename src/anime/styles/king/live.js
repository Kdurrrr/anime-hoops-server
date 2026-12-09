// KING's Awakening, "THE KING", with the real player (live/index.js plays it on the athlete himself).
// The idea: THE COURT BOWS. The camera comes in close; he stands tall with the ball at his hip while gold gathers off
// the floor into him and a dark royal-purple shadow spreads under his feet; thin gold fragments start to orbit. He
// sets - a decisive widening of the stance, the chest up - the energy compresses into him, and a heavy gold-white
// shockwave runs out along the floor. He stays standing in the centre; for a moment a crest of gold light stands over
// his head (light strokes, not a drawn crown), then the camera lets go.
// Reference (docs/research/bbz-styles4-king.md, request s.9 "Awakening - The King"): royal gold, dark purple, white,
// black, amber; force and authority, not elevation (that is Air's). No face, no eyes, no figures: light and lines.
import { TAU, sat, lerp, EASE } from '../../live/kit.js';

const P = { core: '#ffffff', white: '#fbf8ef', light: '#fff1b8', gold: '#e0b02c', amber: '#ff9f1a', deep: '#8a5a10', purple: '#4a1f6e', violet: '#7d3fb0', black: '#120d18', bright: '#e0b02c' };
const GOLD = [P.core, P.light, P.gold, P.amber];
const T_SET = 1.42, T_BOOM = 1.78, T_END = 2.9;
const HOLD = 'hold';

// thin gold fragments orbiting him: short tilted strokes on two tilted rings (objects, not figures)
const orbit = (g, lt, C, k) => {
  for (let i = 0; i < 18; i++) {
    const ring = i % 2, r = ring ? 2.6 : 3.3, sp = ring ? 1.9 : -1.4, a = (i / 18) * TAU + lt * sp * (1 + 0.6 * sat((lt - 0.8) / 0.5));
    const z = (ring ? 2.2 : 3.6) + Math.sin(a * 2 + i) * 0.5;
    const x = C.x + Math.cos(a) * r, y = C.y + Math.sin(a) * r * 0.62;
    if ((g.pass === 'back') !== (Math.sin(a) < 0)) continue;
    const tx = -Math.sin(a) * 0.35, ty = Math.cos(a) * 0.22;
    g.lineW(x, y, z, x + tx, y + ty, z + 0.12, i % 3 === 0 ? P.core : i % 3 === 1 ? P.light : P.gold, 1, 0.9 * k);
  }
};
// the crest of light over his head: five upright gold strokes of different heights (light, not an object)
const crest = (g, lt, C, k) => {
  const z0 = C.hz + 6.6;
  for (let i = -2; i <= 2; i++) {
    const h = (i === 0 ? 1.1 : Math.abs(i) === 1 ? 0.75 : 0.5) * (0.85 + 0.15 * Math.sin(lt * 9 + i * 1.3));
    const x = C.hx + i * 0.32;
    g.lineW(x, C.hy, z0, x, C.hy, z0 + h, i === 0 ? P.core : P.light, 2, 0.9 * k);
    g.lineW(x, C.hy, z0 + h, x, C.hy, z0 + h + 0.12, P.amber, 1, 0.8 * k);
  }
  g.lineW(C.hx - 0.75, C.hy, z0, C.hx + 0.75, C.hy, z0, P.gold, 2, 0.85 * k);
};

export default {
  id: 'king', name: 'king.theKing', dur: T_END, tail: 2.6, pal: P,
  title: { t: 2.0, d: 0.75, text: 'THE KING', scale: 2, y: 0.8, pal: ['#ffffff', P.gold], bar: P.purple },

  // ---------------------------------------------------------------- the body: stand tall, adjust, the set, stand firm
  body: {
    face: [[0, 0.2], [0.5, 0.3, 'io'], [1.0, 0.1, 'io'], [T_SET, 0, 'snap'], [T_END, 0.1]],
    lift: [[0, 0], [T_END, 0]],
    // tall and still while the energy gathers (a slow rise out of the knees), then the set: low and wide at once
    crouch: [[0, 0.3], [0.7, 0.0, 'io'], [1.2, -0.05, 'io'], [T_SET, 0.6, 'snap'], [T_BOOM - 0.04, 0.7], [T_BOOM + 0.05, 0.45, 'snap'], [2.5, 0.25, 'out3'], [T_END, 0.2]],
    drop: [[T_SET - 0.01, 0], [T_SET + 0.04, 0.2, 'snap'], [T_BOOM, 0.15], [T_BOOM + 0.05, 0.3, 'snap'], [2.5, 0, 'out3']],
    lf: [[0, 0], [0.6, -0.15, 'io'], [1.2, -0.2], [T_SET, 0.25, 'snap'], [T_BOOM, 0.3], [2.6, 0.1, 'io']],
    twist: [[0, 0], [0.5, 0.25, 'io'], [1.1, -0.1, 'io'], [T_SET, 0, 'snap'], [T_END, 0]],
    // the head: down at first (adjusting), then up and level at the set
    nod: [[0, 0.35], [0.7, 0.45, 'io'], [1.15, -0.1, 'io'], [T_SET, -0.25, 'snap'], [T_BOOM, -0.3], [2.6, -0.1, 'io']],
    wide: [[0, 0.05], [0.7, 0.1, 'io'], [T_SET, 0.75, 'snap'], [T_BOOM, 0.8], [T_BOOM + 0.05, 0.95, 'snap'], [2.6, 0.6, 'out3'], [T_END, 0.4]],
    jit: [[0.2, 0], [0.9, 0.012], [T_SET - 0.02, 0.025], [T_SET, 0.05, HOLD], [T_BOOM - 0.02, 0.06], [T_BOOM, 0.08, HOLD], [T_BOOM + 0.1, 0.02], [2.6, 0.005], [T_END, 0]],
    // arms: the ball at the hip (strong hand), the weak hand adjusting at the chest, then both out wide at the set
    hS: [[0, [0.3, 0.55, -2.0]], [0.7, [0.3, 0.6, -2.1], 'io'], [T_SET, [0.7, 1.15, -0.4], 'snap'], [T_BOOM, [0.75, 1.25, -0.3]], [2.6, [0.6, 1.0, -0.8], 'io'], [T_END, [0.3, 0.55, -2.0], 'io']],
    hW: [[0, [0.2, 0.5, -1.6]], [0.5, [0.45, 0.4, 0.8], 'io'], [1.0, [0.4, 0.35, 0.9], 'io'], [T_SET, [0.75, 1.2, -0.3], 'snap'], [T_BOOM, [0.8, 1.3, -0.2]], [2.6, [0.6, 1.0, -0.8], 'io'], [T_END, [0.2, 0.5, -1.6], 'io']],
    pS: [[0, 1], [T_END, 1]], pW: [[0, 1], [0.4, 2], [1.1, 2], [T_SET, 1, HOLD]],
    fS: [[0, [0.05, 0.5, 0]], [T_SET - 0.02, [0.05, 0.55, 0]], [T_SET, [0.1, 1.0, 0], 'snap'], [T_END, [0.08, 0.9, 0], 'io']],
    fW: [[0, [-0.05, 0.5, 0]], [T_SET - 0.02, [-0.05, 0.55, 0]], [T_SET, [-0.1, 1.0, 0], 'snap'], [T_END, [-0.08, 0.9, 0], 'io']],
    fSon: [[0, 0], [0.3, 1], [T_END - 0.2, 1], [T_END, 0]], fWon: [[0, 0], [0.3, 1], [T_END - 0.2, 1], [T_END, 0]],
  },

  // ---------------------------------------------------------------- the camera: close and low, a punch at the boom
  lens: {
    follow: 0.6, followZ: 0.4,
    z: [[0, 1], [0.4, 1.6, 'out3'], [1.2, 1.85, 'io'], [T_SET, 1.95, 'snap'], [T_BOOM - 0.02, 2.0], [T_BOOM + 0.04, 1.6, 'snap'], [2.6, 1.45, 'out3'], [2.85, 1, 'io']],
    ox: [[0, 0], [0.4, -0.04, 'out3'], [T_SET, 0.02, 'io'], [2.85, 0]],
    oy: [[0, 0], [0.4, 0.05, 'out3'], [T_SET, 0.03, 'io'], [T_BOOM + 0.04, 0.08, 'snap'], [2.85, 0]],
    roll: [[0, 0], [0.8, -0.5, 'io'], [T_SET, 0.4, 'snap'], [T_BOOM + 0.04, -0.9, 'snap'], [2.6, 0, 'out3']],
    fz: [[0, 3.2], [1.2, 3.4, 'io'], [T_SET, 3.0, 'snap'], [T_END, 3.2]],
  },
  shake: [
    { t: T_SET + 0.01, amp: 2.4, f: 14, d: 10, ang: Math.PI / 2 },
    { t: T_BOOM + 0.02, amp: 6.5, f: 13, d: 7, f2: 26, roll: 1.0 },
  ],

  // ---------------------------------------------------------------- light: a dark hall, his own gold light
  stage: {
    col: '#0c0612',
    dark: [[0, 0], [0.2, 0.84, 'out3'], [T_SET, 0.9, 'io'], [T_BOOM, 0.55, HOLD], [2.45, 0.8, 'out3'], [2.7, 0.45], [2.86, 0, 'io']],
    pool: [[0, 60], [0.35, 30], [T_SET, 22, 'io'], [T_BOOM, 46, HOLD], [2.6, 40], [2.86, 80]],
    bars: [[0, 0], [0.2, 0.11, 'out5'], [2.65, 0.11], [2.86, 0, 'io']],
    rimCol: P.light, rim: [[0, 0], [0.4, 0.8], [T_SET, 1, HOLD], [T_BOOM, 1, HOLD], [2.6, 0.5], [2.86, 0]],
    floorCol: P.purple, floor: [[0, 0], [0.5, 0.55], [T_SET, 0.85, HOLD], [T_BOOM, 1, HOLD], [2.5, 0.45], [2.86, 0]],
    floorR: [[0, 1.5], [1.2, 3.6, 'io'], [T_SET, 4.2, HOLD], [T_BOOM, 8, HOLD], [2.86, 6]],
    vignCol: '#06030a', vign: [[0, 0], [0.25, 0.75], [2.65, 0.75], [2.86, 0]],
  },
  // a heavy, slow gold edge (weight, not fire)
  aura: {
    k: [[0.2, 0], [0.8, 0.5, 'in'], [T_SET, 0.9, 'snap'], [T_BOOM, 1.25, HOLD], [2.5, 0.8, 'out'], [2.84, 0, 'io']],
    h: 20, amp: 1.6, speed: 1.2, side: 3, w: 2, alpha: 0.85, cols: [P.core, P.light, P.gold, P.amber, P.deep, P.black],
  },
  flash: [{ t: T_SET + 0.01, d: 0.03, col: '#ffffff', a: 0.3 }, { t: T_BOOM, d: 0.05, col: '#fff6d8', a: 0.6 }],
  impact: [{ t: T_BOOM + 0.04, d: 0.1, n: 28, frames: [{ bg: P.gold, sil: P.black, lines: P.white }, { bg: P.black, sil: '#ffffff', lines: P.gold }] }],
  lines: [{ t: T_BOOM + 0.14, d: 0.34, col: P.light, n: 30, inner: 0.45, a: 0.55 }],

  cues: [
    { t: 0.0, sfx: 'live.king.hall', v: 0.9 },
    { t: 0.35, sfx: 'live.king.gather', v: 0.9 },
    { t: T_SET, sfx: 'live.king.set', v: 1 },
    { t: T_BOOM, sfx: 'live.king.boom', v: 1 },
    { t: T_BOOM + 0.05, ghost: { col: P.gold, tint: 0.7, life: 0.3, alpha: 0.5, add: true }, at: T_SET + 0.1 },
  ],

  fx: [
    // -- the purple shadow spreading under his feet
    { t: 0.1, d: 2.7, pass: 'ground', tag: 'ground', fn: (g, lt, C) => {
      const k = sat(lt / 0.9) * (1 - sat((lt - 2.4) / 0.3)), r = lerp(0.8, 3.2, EASE.out3(sat(lt / 1.2))) + (lt > T_BOOM - 0.1 ? 0.8 * sat((lt - T_BOOM + 0.1) / 0.2) : 0);
      g.pool({ x: C.x, y: C.y, r, col: P.purple, alpha: 0.55 * k, dither: true });
      g.pool({ x: C.x, y: C.y, r: r * 0.55, col: P.black, alpha: 0.5 * k, dither: true });
    } },
    // -- gold gathering off the floor into him (0.3 - 1.4)
    { t: 0.3, d: 1.15, pass: 'split', tag: 'energy', fn: (g, lt, C) => g.gather({ x: C.x, y: C.y, z: 1.6, lt, n: 30, seed: C.seed + 2, loop: 0.42, until: 0.95, dur: [0.25, 0.42], r: [3.5, 7.5], z0: [0.05, 0.5], swirl: 0.35, pow: 2.0, len: 0.1, cols: [P.amber, P.gold, P.light, P.core], core: P.core, glow: P.gold, split: true }) },
    { t: 0.5, d: 1.0, pass: 'split', tag: 'sparks', fn: (g, lt, C) => g.parts({ x: C.x, y: C.y, lt, n: 24, seed: C.seed + 3, shape: 'px', radial: false, r: [0.4, 2.6], z: [0.2, 6], up: [0.6, 2.2], turb: 0.3, life: [0.6, 1.0], loop: 0.9, size: 1, cols: [P.light, P.gold, P.amber], alpha: 0.7, split: true }) },
    // -- the orbiting fragments (0.6 - 1.8), faster as the set comes
    { t: 0.6, d: T_BOOM - 0.6 + 0.05, pass: 'split', tag: 'props', fn: (g, lt, C) => orbit(g, lt, C, sat(lt / 0.25) * (1 - sat((lt - (T_BOOM - 0.6 - 0.1)) / 0.12))) },
    // -- THE SET (1.42): a ring of pressure at his feet
    { t: T_SET, d: 0.35, pass: 'split', tag: 'waves', fn: (g, lt, C) => g.wave({ x: C.x, y: C.y, lt, dur: 0.3, r0: 0.6, r1: 4.2, w0: 2, cols: [P.light, P.gold, P.purple], split: true, glow: P.gold, glowA: 0.3 }) },
    // -- the compression (1.42 - 1.78): rings pulled IN to him
    { t: T_SET + 0.04, d: T_BOOM - T_SET, pass: 'split', tag: 'waves', fn: (g, lt, C) => {
      g.wave({ x: C.x, y: C.y, lt, dur: T_BOOM - T_SET - 0.04, r0: 7, r1: 0.8, ease: 'in3', w0: 1, w1: 3, cols: [P.amber, P.gold, P.light], split: true, glow: P.gold });
      g.wave({ x: C.x, y: C.y, lt: lt - 0.08, dur: T_BOOM - T_SET - 0.12, r0: 5, r1: 0.6, ease: 'in3', w0: 1, w1: 2, cols: [P.violet, P.purple], split: true });
    } },
    // -- THE BOOM (1.78): a heavy gold-white shockwave along the floor, a second one in purple behind it
    { t: T_BOOM, d: 0.5, pass: 'split', tag: 'waves', fn: (g, lt, C) => g.wave({ x: C.x, y: C.y, lt, dur: 0.45, r0: 0.6, r1: 12, w0: 4, cols: [P.core, P.light, P.gold, P.amber, P.deep], split: true, glow: P.gold, glowA: 0.45 }) },
    { t: T_BOOM + 0.07, d: 0.55, pass: 'split', tag: 'waves', fn: (g, lt, C) => g.wave({ x: C.x, y: C.y, lt, dur: 0.5, r0: 0.6, r1: 14, w0: 2, cols: [P.violet, P.purple, P.black], kind: 'dash', n: 30, frac: 0.55, rot: lt * 1.4, split: true }) },
    { t: T_BOOM, d: 0.5, pass: 'front', tag: 'light', fn: (g, lt, C) => { const k = 1 - sat(lt / 0.5); g.glow(C.x, C.y, 0.5, 60 * (0.5 + 0.5 * k), P.gold, 0.7 * k, 0.8, 4); g.glow(C.x, C.y, 0.4, 18 * k + 3, P.core, k, 0.8); } },
    { t: T_BOOM, d: 0.6, pass: 'split', tag: 'sparks', fn: (g, lt, C) => g.parts({ x: C.x, y: C.y, z: 0.2, lt, n: 30, seed: C.seed + 4, shape: 'streak', speed: [10, 26], up: [2, 9], grav: 24, drag: 3, ysq: 0.62, life: [0.2, 0.5], len: 0.04, cols: [P.core, P.light, P.gold, P.amber], core: P.core, split: true }) },
    { t: T_BOOM + 0.02, d: 1.1, pass: 'split', tag: 'dust', fn: (g, lt, C) => g.dust({ x: C.x, y: C.y, lt, n: 14, seed: C.seed + 5, r0: [0.6, 1.4], r1: [3.5, 8], life: [0.6, 1.1], size: [2, 5], cols: ['#9a8a70', '#4a3e30', '#1a1410'], alpha: 0.5, rise: 1.0, split: true }) },
    { t: T_BOOM, d: 1.3, pass: 'ground', tag: 'ground', fn: (g, lt, C) => {
      for (let i = 0; i < 8; i++) { const a = (i / 8) * TAU + 0.2; g.glint({ x: C.x + Math.cos(a) * 3.8, y: C.y + Math.sin(a) * 2.4, z: 0.1, lt: lt - i * 0.03, dur: 0.3, r: 3, col: P.light, glow: P.gold }); }
    } },
    // -- the crest of light over him, after the boom
    { t: T_BOOM + 0.1, d: 0.95, pass: 'front', tag: 'light', fn: (g, lt, C) => crest(g, lt, C, sat(lt / 0.12) * (1 - sat((lt - 0.75) / 0.2))) },
  ],

  sounds: {
    // a big quiet hall: a low organ-like drone
    'live.king.hall': (s) => {
      s.osc('sawtooth', 55, 55, 1.4, { gain: 0.06, lp: 300, attack: 0.4 });
      s.osc('sine', 110, 110, 1.4, { gain: 0.08, attack: 0.5 });
      return 1.4;
    },
    // gathering: a rising shimmer
    'live.king.gather': (s) => {
      s.sweep(300, 1800, 1.0, { gain: 0.08, q: 2, attack: 0.3 });
      s.noise(1.0, { type: 'highpass', f0: 4000, gain: 0.02, attack: 0.5 });
      return 1.05;
    },
    // the set: a firm stomp and a brass swell
    'live.king.set': (s) => {
      s.osc('sine', 120, 50, 0.3, { gain: 0.6, attack: 0.002 });
      s.osc('sawtooth', 220, 262, 0.35, { gain: 0.05, lp: 1400, attack: 0.04 });
      s.osc('sawtooth', 330, 392, 0.35, { gain: 0.04, lp: 1600, attack: 0.05 });
      return 0.4;
    },
    // the boom: a deep blast, a long roll and a bright bell on top
    'live.king.boom': (s) => {
      s.noise(0.04, { type: 'highpass', f0: 2400, gain: 0.6, attack: 0.0005 });
      s.osc('sine', 90, 30, 0.9, { gain: 0.9, attack: 0.003 });
      s.noise(1.0, { type: 'lowpass', f0: 500, f1: 200, gain: 0.25, attack: 0.01 });
      s.bell(1047, 1.0, { gain: 0.05, index: 1.0, ratio: 2, at: 0.06 });
      return 1.2;
    },
  },
};
