// KING OF NYC's Awakening, "KING OF NEW YORK", with the real player (live/index.js plays it on the athlete himself).
// The idea: THE CITY RISES AROUND HIM. The camera comes in close; he works a relaxed, low city dribble - a few precise
// directional moves, the shoulders and hips selling each one - while orange and blue light gathers off the floor. The
// court goes dark and thin architectural lines of light rise around him: verticals of different heights with cross-
// bars, like the edges of buildings drawn in light (abstract: no skyline picture, no windows, no figures). He stops
// dead. The energy contracts into him, a strong orange-white pulse erupts along the floor, the lines flare and fall,
// the aura settles and the camera lets go.
// Reference (docs/research/bbz-styles4-kingnyc.md, request s.12 "Awakening - King of New York"): bright orange, royal
// blue, white, dark navy, small gold accents; energetic city basketball. No face, no eyes, no figures: light and lines.
import { TAU, sat, lerp, EASE } from '../../live/kit.js';

const P = { core: '#ffffff', white: '#fbfbf7', hot: '#ffc27a', orange: '#f58426', deep: '#a8501a', blue: '#016bb6', sky: '#5fb0ee', navy: '#0b1f3a', gold: '#d9b44a', bright: '#f58426' };
const T_STOP = 1.62, T_BOOM = 1.98, T_END = 3.0;
const HOLD = 'hold';

// the architectural lines: 14 verticals on a ring around him, each rising to its own height, with one or two cross-
// bars - orange on one side of him, blue on the other (light strokes, drawn front and back of the body)
const TOWERS = [...Array(14)].map((_, i) => ({ a: (i / 14) * TAU + 0.13 * (i % 3), r: 3.4 + 1.1 * ((i * 7) % 5) / 4, h: 3.5 + 5.5 * ((i * 5) % 7) / 6, w: 0.35 + 0.25 * (i % 2), bars: 1 + (i % 2), d: 0.06 * ((i * 3) % 5) }));
const towers = (g, lt, C, k, rise) => {
  for (const [i, T] of TOWERS.entries()) {
    const x = C.x + Math.cos(T.a) * T.r, y = C.y + Math.sin(T.a) * T.r * 0.62;
    if ((g.pass === 'back') !== (Math.sin(T.a) < 0)) continue;
    const up = EASE.out3(sat((rise - T.d) / 0.45)), h = T.h * up;
    if (h < 0.05) continue;
    const col = Math.cos(T.a) >= 0 ? P.orange : P.sky, a = 0.85 * k;
    g.lineW(x, y, 0, x, y, h, col, 1, a);
    g.lineW(x + T.w, y, 0, x + T.w, y, h * 0.92, col, 1, a * 0.7);
    for (let b = 1; b <= T.bars; b++) { const z = h * (b / (T.bars + 1)); g.lineW(x, y, z, x + T.w, y, z, P.white, 1, a * 0.6); }
    g.lineW(x, y, h, x + T.w, y, h * 0.92, i % 4 === 0 ? P.gold : P.white, 1, a);
  }
};

export default {
  id: 'kingnyc', name: 'kingnyc.kingOfNewYork', dur: T_END, tail: 2.6, pal: P,
  title: { t: 2.1, d: 0.75, text: 'KING OF NEW YORK', scale: 2, y: 0.8, pal: ['#ffffff', P.orange], bar: P.navy },

  // ---------------------------------------------------------------- the body: a low city dribble, sharp moves, the stop
  body: {
    // the face turns with each move: left, right, a hesitation front, then dead square at the stop
    face: [[0, 0.1], [0.35, -0.35, 'io'], [0.62, 0.4, 'snap'], [0.95, -0.25, 'snap'], [1.25, 0.3, 'snap'], [T_STOP, 0, 'snap'], [T_END, 0.05]],
    lift: [[0, 0], [T_END, 0]],
    // low and loose on the dribble, a dip on every move, tall at the stop, set low at the boom
    crouch: [[0, 0.45], [0.35, 0.6, 'io'], [0.5, 0.4], [0.62, 0.65, 'snap'], [0.8, 0.45, 'io'], [0.95, 0.7, 'snap'], [1.1, 0.45], [1.25, 0.7, 'snap'], [1.45, 0.5, 'io'], [T_STOP, 0.15, 'snap'], [T_BOOM - 0.04, 0.25], [T_BOOM + 0.05, 0.6, 'snap'], [2.6, 0.3, 'out3'], [T_END, 0.25]],
    drop: [[0.6, 0], [0.64, 0.12, 'snap'], [0.8, 0], [0.97, 0.12, 'snap'], [1.1, 0], [1.27, 0.14, 'snap'], [1.45, 0], [T_BOOM + 0.05, 0.25, 'snap'], [2.6, 0, 'out3']],
    lf: [[0, 0.1], [0.62, -0.35, 'snap'], [0.95, 0.35, 'snap'], [1.25, -0.3, 'snap'], [T_STOP, 0.1, 'snap'], [T_BOOM, 0.2], [2.6, 0.1, 'io']],
    twist: [[0, 0], [0.35, -0.3, 'io'], [0.62, 0.45, 'snap'], [0.95, -0.4, 'snap'], [1.25, 0.35, 'snap'], [T_STOP, 0, 'snap'], [T_END, 0]],
    nod: [[0, 0.25], [0.9, 0.2], [T_STOP, -0.15, 'snap'], [T_BOOM, -0.25], [2.6, -0.05, 'io']],
    wide: [[0, 0.35], [0.62, 0.55, 'snap'], [0.8, 0.35], [0.95, 0.55, 'snap'], [1.1, 0.35], [1.25, 0.6, 'snap'], [T_STOP, 0.3, 'snap'], [T_BOOM, 0.35], [T_BOOM + 0.05, 0.85, 'snap'], [2.6, 0.5, 'out3'], [T_END, 0.4]],
    jit: [[0.2, 0], [T_STOP - 0.02, 0.01], [T_STOP, 0.03, HOLD], [T_BOOM - 0.02, 0.05], [T_BOOM, 0.08, HOLD], [T_BOOM + 0.1, 0.02], [2.6, 0.005], [T_END, 0]],
    // the ball hand low and working (hS), crossing to the other side on each move; the off hand guards; both out at the boom
    hS: [[0, [0.35, 0.35, -2.2]], [0.3, [0.4, 0.25, -2.6], 'io'], [0.62, [-0.2, 0.3, -2.5], 'snap'], [0.95, [0.45, 0.3, -2.5], 'snap'], [1.25, [-0.2, 0.3, -2.5], 'snap'], [T_STOP, [0.3, 0.5, -1.9], 'snap'], [T_BOOM, [0.3, 0.55, -1.8]], [T_BOOM + 0.05, [0.7, 1.15, -0.4], 'snap'], [2.6, [0.55, 0.9, -0.9], 'io'], [T_END, [0.35, 0.5, -2.0], 'io']],
    hW: [[0, [0.3, 0.5, -0.8]], [0.62, [0.45, 0.6, -0.5], 'snap'], [0.95, [0.3, 0.5, -0.8], 'snap'], [1.25, [0.45, 0.6, -0.5], 'snap'], [T_STOP, [0.3, 0.45, -1.5], 'snap'], [T_BOOM + 0.05, [0.75, 1.2, -0.35], 'snap'], [2.6, [0.55, 0.9, -0.9], 'io'], [T_END, [0.25, 0.5, -1.6], 'io']],
    pS: [[0, 1], [T_END, 1]], pW: [[0, 1], [T_END, 1]],
    fS: [[0, [0.05, 0.6, 0]], [0.62, [0.15, 0.9, 0], 'snap'], [0.95, [0.0, 0.6, 0], 'snap'], [1.25, [0.15, 0.9, 0], 'snap'], [T_STOP, [0.05, 0.6, 0], 'snap'], [T_BOOM + 0.05, [0.1, 1.0, 0], 'snap'], [T_END, [0.08, 0.85, 0], 'io']],
    fW: [[0, [-0.05, 0.6, 0]], [0.62, [0.0, 0.6, 0], 'snap'], [0.95, [-0.15, 0.9, 0], 'snap'], [1.25, [0.0, 0.6, 0], 'snap'], [T_STOP, [-0.05, 0.6, 0], 'snap'], [T_BOOM + 0.05, [-0.1, 1.0, 0], 'snap'], [T_END, [-0.08, 0.85, 0], 'io']],
    fSon: [[0, 0], [0.3, 1], [T_END - 0.2, 1], [T_END, 0]], fWon: [[0, 0], [0.3, 1], [T_END - 0.2, 1], [T_END, 0]],
  },

  // ---------------------------------------------------------------- the camera: close, a sway with the moves, a punch
  lens: {
    follow: 0.65, followZ: 0.35,
    z: [[0, 1], [0.4, 1.7, 'out3'], [1.2, 1.85, 'io'], [T_STOP, 1.95, 'snap'], [T_BOOM - 0.02, 2.0], [T_BOOM + 0.04, 1.6, 'snap'], [2.6, 1.45, 'out3'], [2.95, 1, 'io']],
    ox: [[0, 0], [0.62, -0.03, 'snap'], [0.95, 0.03, 'snap'], [1.25, -0.02, 'snap'], [T_STOP, 0, 'snap'], [2.95, 0]],
    oy: [[0, 0], [0.4, 0.04, 'out3'], [T_BOOM + 0.04, 0.07, 'snap'], [2.95, 0]],
    roll: [[0, 0], [0.62, -0.6, 'snap'], [0.95, 0.6, 'snap'], [1.25, -0.4, 'snap'], [T_STOP, 0, 'snap'], [T_BOOM + 0.04, 0.8, 'snap'], [2.6, 0, 'out3']],
    fz: [[0, 3.0], [1.2, 3.2, 'io'], [T_STOP, 3.0, 'snap'], [T_END, 3.1]],
  },
  shake: [
    { t: 0.62, amp: 1.0, f: 18, d: 14 }, { t: 0.95, amp: 1.0, f: 18, d: 14 }, { t: 1.25, amp: 1.2, f: 18, d: 14 },
    { t: T_BOOM + 0.02, amp: 6, f: 13, d: 7, f2: 26, roll: 0.9 },
  ],

  // ---------------------------------------------------------------- light: the court goes dark, his orange-blue light
  stage: {
    col: '#060a14',
    dark: [[0, 0], [0.5, 0.55, 'out3'], [1.2, 0.88, 'io'], [T_BOOM, 0.6, HOLD], [2.45, 0.8, 'out3'], [2.75, 0.45], [2.96, 0, 'io']],
    pool: [[0, 60], [0.5, 32], [T_STOP, 22, 'io'], [T_BOOM, 46, HOLD], [2.6, 40], [2.96, 80]],
    bars: [[0, 0], [0.2, 0.1, 'out5'], [2.75, 0.1], [2.96, 0, 'io']],
    rimCol: P.hot, rim: [[0, 0], [0.4, 0.8], [T_STOP, 1, HOLD], [T_BOOM, 1, HOLD], [2.6, 0.5], [2.96, 0]],
    floorCol: P.blue, floor: [[0, 0], [0.6, 0.5], [T_STOP, 0.8, HOLD], [T_BOOM, 1, HOLD], [2.5, 0.45], [2.96, 0]],
    floorR: [[0, 1.5], [1.2, 3.6, 'io'], [T_STOP, 4.4, HOLD], [T_BOOM, 8, HOLD], [2.96, 6]],
    vignCol: '#03060c', vign: [[0, 0], [0.25, 0.7], [2.75, 0.7], [2.96, 0]],
  },
  aura: {
    k: [[0.2, 0], [0.8, 0.45, 'in'], [T_STOP, 0.7, 'snap'], [T_BOOM, 1.2, HOLD], [2.5, 0.8, 'out'], [2.94, 0, 'io']],
    h: 18, amp: 1.5, speed: 1.6, side: 3, w: 2, alpha: 0.8, cols: [P.core, P.hot, P.orange, P.sky, P.blue, P.navy],
  },
  flash: [{ t: T_STOP + 0.01, d: 0.03, col: '#ffffff', a: 0.25 }, { t: T_BOOM, d: 0.05, col: '#fff0e0', a: 0.6 }],
  impact: [{ t: T_BOOM + 0.04, d: 0.1, n: 26, frames: [{ bg: P.orange, sil: P.navy, lines: P.white }, { bg: P.navy, sil: '#ffffff', lines: P.orange }] }],
  lines: [{ t: T_BOOM + 0.14, d: 0.34, col: P.hot, n: 28, inner: 0.45, a: 0.55 }],

  cues: [
    { t: 0.0, sfx: 'live.kingnyc.street', v: 0.9 },
    { t: 0.62, sfx: 'live.kingnyc.move', v: 0.8 }, { t: 0.95, sfx: 'live.kingnyc.move', v: 0.85 }, { t: 1.25, sfx: 'live.kingnyc.move', v: 0.9 },
    { t: 1.05, sfx: 'live.kingnyc.rise', v: 0.9 },
    { t: T_STOP, sfx: 'live.kingnyc.stop', v: 1 },
    { t: T_BOOM, sfx: 'live.kingnyc.boom', v: 1 },
    { t: T_BOOM + 0.05, ghost: { col: P.orange, tint: 0.7, life: 0.3, alpha: 0.5, add: true }, at: T_STOP + 0.1 },
  ],

  fx: [
    // -- the navy-blue pool spreading under his feet
    { t: 0.1, d: 2.8, pass: 'ground', tag: 'ground', fn: (g, lt, C) => {
      const k = sat(lt / 0.9) * (1 - sat((lt - 2.5) / 0.3)), r = lerp(0.8, 3.4, EASE.out3(sat(lt / 1.3))) + (lt > T_BOOM - 0.1 ? 0.8 * sat((lt - T_BOOM + 0.1) / 0.2) : 0);
      g.pool({ x: C.x, y: C.y, r, col: P.blue, alpha: 0.4 * k, dither: true });
      g.pool({ x: C.x, y: C.y, r: r * 0.55, col: P.navy, alpha: 0.5 * k, dither: true });
    } },
    // -- a floor flash under each directional move (orange, blue, orange)
    ...[0.62, 0.95, 1.25].map((t, i) => ({ t, d: 0.25, pass: 'split', tag: 'waves', fn: (g, lt, C) => g.wave({ x: C.x, y: C.y, lt, dur: 0.22, r0: 0.4, r1: 2.2, w0: 1, cols: i % 2 ? [P.core, P.sky, P.blue] : [P.core, P.hot, P.orange], split: true }) })),
    // -- orange and blue light gathering off the floor (0.3 - 1.6)
    { t: 0.3, d: 1.3, pass: 'split', tag: 'energy', fn: (g, lt, C) => g.gather({ x: C.x, y: C.y, z: 1.4, lt, n: 26, seed: C.seed + 2, loop: 0.4, until: 1.1, dur: [0.25, 0.4], r: [3.5, 7], z0: [0.05, 0.5], swirl: 0.25, pow: 2.0, len: 0.1, cols: [P.blue, P.sky, P.orange, P.hot, P.core], core: P.core, glow: P.orange, split: true }) },
    // -- the architectural lines rise (0.9 - 2.4), flare at the boom, fall away
    { t: 0.9, d: 1.6, pass: 'split', tag: 'props', fn: (g, lt, C) => towers(g, lt, C, sat(lt / 0.2) * (1 - sat((lt - 1.35) / 0.25)) * (lt > T_BOOM - 0.9 && lt < T_BOOM - 0.75 ? 1.3 : 1), lt) },
    // -- the contraction (stop -> boom): rings pulled IN to him
    { t: T_STOP + 0.02, d: T_BOOM - T_STOP, pass: 'split', tag: 'waves', fn: (g, lt, C) => {
      g.wave({ x: C.x, y: C.y, lt, dur: T_BOOM - T_STOP - 0.02, r0: 7, r1: 0.8, ease: 'in3', w0: 1, w1: 3, cols: [P.blue, P.sky, P.hot], split: true, glow: P.orange });
      g.wave({ x: C.x, y: C.y, lt: lt - 0.08, dur: T_BOOM - T_STOP - 0.1, r0: 5, r1: 0.6, ease: 'in3', w0: 1, w1: 2, cols: [P.orange, P.deep], split: true });
    } },
    // -- THE PULSE (boom): a strong orange-white wave along the floor, a dashed blue one behind
    { t: T_BOOM, d: 0.5, pass: 'split', tag: 'waves', fn: (g, lt, C) => g.wave({ x: C.x, y: C.y, lt, dur: 0.45, r0: 0.6, r1: 12, w0: 4, cols: [P.core, P.hot, P.orange, P.deep], split: true, glow: P.orange, glowA: 0.45 }) },
    { t: T_BOOM + 0.07, d: 0.55, pass: 'split', tag: 'waves', fn: (g, lt, C) => g.wave({ x: C.x, y: C.y, lt, dur: 0.5, r0: 0.6, r1: 14, w0: 2, cols: [P.sky, P.blue, P.navy], kind: 'dash', n: 28, frac: 0.5, rot: lt * 1.6, split: true }) },
    { t: T_BOOM, d: 0.5, pass: 'front', tag: 'light', fn: (g, lt, C) => { const k = 1 - sat(lt / 0.5); g.glow(C.x, C.y, 0.5, 60 * (0.5 + 0.5 * k), P.orange, 0.7 * k, 0.8, 4); g.glow(C.x, C.y, 0.4, 18 * k + 3, P.core, k, 0.8); } },
    { t: T_BOOM, d: 0.6, pass: 'split', tag: 'sparks', fn: (g, lt, C) => g.parts({ x: C.x, y: C.y, z: 0.2, lt, n: 28, seed: C.seed + 4, shape: 'streak', speed: [10, 24], up: [2, 8], grav: 24, drag: 3, ysq: 0.62, life: [0.2, 0.45], len: 0.04, cols: [P.core, P.hot, P.orange, P.sky], core: P.core, split: true }) },
    { t: T_BOOM + 0.02, d: 1.0, pass: 'split', tag: 'dust', fn: (g, lt, C) => g.dust({ x: C.x, y: C.y, lt, n: 12, seed: C.seed + 5, r0: [0.6, 1.4], r1: [3.5, 7.5], life: [0.6, 1.0], size: [2, 4], cols: ['#8a8378', '#45403a', '#16130f'], alpha: 0.45, rise: 1.0, split: true }) },
    // -- the lines fall: short gold glints at their feet after the boom
    { t: T_BOOM, d: 1.0, pass: 'ground', tag: 'ground', fn: (g, lt, C) => {
      for (let i = 0; i < 8; i++) { const T = TOWERS[i * 2 % TOWERS.length]; g.glint({ x: C.x + Math.cos(T.a) * T.r, y: C.y + Math.sin(T.a) * T.r * 0.62, z: 0.1, lt: lt - i * 0.03, dur: 0.3, r: 3, col: P.hot, glow: P.orange }); }
    } },
  ],

  sounds: {
    // the street: a low hum and a quick leather bounce rhythm
    'live.kingnyc.street': (s) => {
      s.osc('sine', 82, 82, 1.5, { gain: 0.07, attack: 0.3 });
      for (let i = 0; i < 4; i++) s.noise(0.02, { type: 'bandpass', f0: 900, q: 2.4, gain: 0.3, at: 0.08 + i * 0.16 });
      return 1.5;
    },
    // a directional move: a squeak and a bounce
    'live.kingnyc.move': (s) => {
      s.osc('square', 2700, 3300, 0.07, { gain: 0.03, lp: 4200 });
      s.noise(0.02, { type: 'bandpass', f0: 1000, q: 2.2, gain: 0.4, at: 0.02 });
      return 0.12;
    },
    // the lines rising: a climbing shimmer
    'live.kingnyc.rise': (s) => { s.sweep(300, 2200, 0.8, { gain: 0.07, q: 2, attack: 0.2 }); s.noise(0.8, { type: 'highpass', f0: 5000, gain: 0.015, attack: 0.3 }); return 0.85; },
    // the stop: a hard plant and silence
    'live.kingnyc.stop': (s) => { s.osc('square', 3000, 2600, 0.06, { gain: 0.035, lp: 4400 }); s.osc('sine', 120, 60, 0.2, { gain: 0.4, attack: 0.002 }); return 0.25; },
    // the pulse: a deep blast, a roll and a bright chord on top
    'live.kingnyc.boom': (s) => {
      s.noise(0.04, { type: 'highpass', f0: 2400, gain: 0.55, attack: 0.0005 });
      s.osc('sine', 95, 32, 0.85, { gain: 0.85, attack: 0.003 });
      s.noise(0.9, { type: 'lowpass', f0: 500, f1: 200, gain: 0.22, attack: 0.01 });
      s.bell(1175, 0.9, { gain: 0.045, index: 0.9, ratio: 2, at: 0.06 });
      return 1.1;
    },
  },
};
