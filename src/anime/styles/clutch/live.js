// CLUTCH's Awakening, "CLUTCH UP", as a live cinematic with the real player, and his live ultimate overlay (Clutch 3).
// Pure data + draw functions, registered by registerLive(anime) from the Style's install() - the page only
// (registerLiveScript, live.addScript for its sounds, registerUlt): the sim / the room server never import this file,
// so no presentation code is reachable from net/room.js. Nothing in src/anime/live is edited. Presentation only: no
// body, ball or score is touched.
//
// The idea (request 11 §11 "Awakening"): CONTROL. The court dims and quiets; he dribbles three times, low and even,
// each bounce leaving a thin red-and-white tick at his feet. On the fourth he catches it dead still at the chest -
// silence, a heartbeat - and sinks into his stance. Red and white motes lift off the floor around his shoes. Then one
// compact pressure ring snaps out from his feet (no crater, no blast), the title, the court back.
// Reference: observed DtMOXWilAh0 (research file §2) for his ordinary look; the cutscene's beats are adaptation; the
// palette is the request's (crimson, warm orange, white, charcoal).
import { registerLiveScript } from '../../live/scripts/index.js';
import { registerUlt } from '../../live/ult.js';
import { sat } from '../../live/kit.js';
import { AWAKEN } from './config.js';

const P = { core: '#FFFFFF', hot: '#FFF4EE', mid: '#D8283A', warm: '#FF7A2E', deep: '#7A1020', dark: '#2A2426', ink: '#120C0E', bright: '#D8283A' };
const DUR = AWAKEN.hold;                                    // 3.2 (= the room's hold)
const BOUNCE = [0.18, 0.54, 0.9];                           // the dribble's floor contacts
const T_SET = 1.22, T_PRESS = 1.92, T_TITLE = 2.2;
const FLOOR = 0.4;
// the ball: [f, r, z (ft off the floor), grip] in his strong hand; three even bounces, then caught still at the chest
const BALL = [
  [0, [0.5, 0.75, 2.4, 1]], [0.18, [0.55, 0.8, FLOOR, 0], 'in'], [0.36, [0.5, 0.75, 2.4, 1], 'out'],
  [0.54, [0.55, 0.8, FLOOR, 0], 'in'], [0.72, [0.5, 0.75, 2.4, 1], 'out'], [0.9, [0.55, 0.8, FLOOR, 0], 'in'],
  [1.08, [0.5, 0.7, 2.5, 1], 'out'], [T_SET, [0.62, 0.15, 3.3, 1], 'snap'], [T_PRESS - 0.1, [0.6, 0.12, 3.2, 1]],
  [T_PRESS, [0.66, 0.12, 3.0, 1], 'snap'], [DUR, [0.6, 0.15, 3.2, 1], 'io'],
];

const script = {
  id: 'clutch', name: AWAKEN.cine, dur: DUR, tail: 2.0, pal: P,
  title: { t: T_TITLE, d: 0.8, text: AWAKEN.name, scale: 2, y: 0.8, pal: ['#ffffff', P.mid], bar: P.deep },

  // ---------------------------------------------------------------- the body: the dribble, the settle, the stance
  body: {
    face: [[0, 0.15], [T_SET, 0.05, 'io'], [T_PRESS, -0.1, 'snap'], [DUR, 0.05, 'io']],
    crouch: [[0, 0.45], [T_SET - 0.08, 0.5], [T_SET, 0.3, 'snap'], [T_PRESS - 0.2, 0.62, 'io'], [T_PRESS, 0.8, 'snap'], [2.8, 0.6, 'out3'], [DUR, 0.45]],
    lf: [[0, 0.15], [T_SET, 0.05, 'snap'], [T_PRESS, 0.25, 'snap'], [DUR, 0.15, 'io']],
    lr: [[0, 0], [T_SET, 0]],
    wide: [[0, 0.2], [T_SET, 0.15], [T_PRESS, 0.42, 'snap'], [DUR, 0.3, 'io']],
    nod: [[0, 0.2], [T_SET, 0, 'snap'], [T_PRESS - 0.2, -0.1, 'io'], [T_PRESS, 0.15, 'snap'], [DUR, 0.1]],
    // the off hand: the guard bar while he dribbles, then on the ball at the chest
    hW: [[0, [0.8, 0.3, -0.6]], [1.08, [0.8, 0.3, -0.6]], [T_SET, [0.55, 0.3, -0.3], 'snap'], [DUR, [0.55, 0.3, -0.35]]],
    pW: [[0, 1]],
    ball: BALL, ballOn: [[0, 1]],
    fn: (Pm, p, T) => { const k = sat((T - T_SET) / 0.05) * (1 - sat((T - T_PRESS) / 0.1)); Pm.lr += Math.sin(T * 7) * 0.008 * k; },
  },

  // ---------------------------------------------------------------- the camera: a slow steady push, one tight bump
  lens: {
    follow: 0.65,
    z: [[0, 1], [1.0, 1.35, 'io'], [T_SET, 1.5, 'io'], [T_PRESS - 0.05, 1.6, 'io'], [T_PRESS, 1.72, 'snap'], [2.7, 1.5, 'out3'], [DUR - 0.08, 1, 'io']],
    ox: [[0, 0]],
    oy: [[0, 0], [T_SET, 0.03, 'io'], [DUR - 0.08, 0]],
    roll: [[0, 0], [T_PRESS, 0.6, 'snap'], [2.6, 0, 'out3']],
    fz: [[0, 2.4], [T_SET, 3.2, 'io'], [DUR, 3.0]],
  },
  shake: [{ t: T_PRESS, amp: 1.8, f: 16, d: 8 }],

  // ---------------------------------------------------------------- light: dim and cool, the pool closing on him
  stage: {
    col: '#0c0607',
    dark: [[0, 0], [0.5, 0.65, 'io'], [T_SET, 0.85, 'snap'], [T_PRESS, 0.88], [2.8, 0.72], [DUR - 0.06, 0, 'io']],
    pool: [[0, 70], [0.5, 42, 'io'], [T_SET, 28, 'snap'], [T_PRESS, 38, 'snap'], [3.0, 56], [DUR - 0.06, 80]],
    bars: [[0, 0], [0.5, 0.1, 'io'], [3.0, 0.1], [DUR - 0.06, 0, 'io']],
    rimCol: P.mid, rim: [[0, 0], [0.5, 0.45], [T_SET, 0.7, 'snap'], [T_PRESS, 1], [3.0, 0.5], [DUR - 0.06, 0]],
    floorCol: P.mid, floor: [[0, 0], [T_SET, 0.12], [T_PRESS, 0.45, 'snap'], [3.0, 0.2], [DUR, 0]],
    floorR: [[0, 2.5], [T_PRESS, 3.6, 'snap'], [DUR, 3]],
    vignCol: '#060304', vign: [[0, 0], [0.5, 0.65], [3.0, 0.65], [DUR - 0.06, 0]],
  },
  aura: {
    k: [[0, 0], [T_SET, 0.1, 'io'], [T_PRESS - 0.1, 0.3, 'io'], [T_PRESS, 0.75, 'snap'], [2.8, 0.5], [DUR - 0.04, 0, 'io']],
    h: 10, amp: 1.2, speed: 0.9, side: 2, w: 1, alpha: 0.7, cols: [P.core, P.hot, P.mid, P.deep],
  },
  flash: [{ t: T_PRESS, d: 0.05, col: '#FFE8E4', a: 0.2 }],
  lines: [{ t: T_PRESS, d: 0.22, col: P.mid, n: 14, inner: 0.45, a: 0.6 }],

  cues: [
    { t: 0.0, sfx: 'live.clutch.hush', v: 0.8 },
    ...BOUNCE.map((t, i) => ({ t, sfx: 'live.clutch.bounce', v: 0.6 + i * 0.1 })),
    { t: T_SET, sfx: 'live.clutch.catch', v: 0.9 },
    { t: T_SET + 0.12, sfx: 'live.clutch.beat', v: 0.8 },
    { t: T_PRESS, sfx: 'live.clutch.press', v: 1 },
    { t: T_PRESS, ghost: { col: P.mid, life: 0.4, alpha: 0.4, hold: 0.05 }, at: T_PRESS - 0.02 },
    { t: T_TITLE, sfx: 'live.clutch.title', v: 0.9 },
  ],

  // ---------------------------------------------------------------- effects (thin and precise: nothing hides him)
  fx: [
    // -- each bounce: a thin red-and-white tick ring at the ball's contact, a few chips
    ...BOUNCE.map((t, i) => ({ t, d: 0.3, pass: 'ground', tag: 'waves', fn: (g, lt, C) => g.wave({ x: C.x, y: C.y, lt, dur: 0.28, r0: 0.2, r1: 1.4 + i * 0.2, w0: 1, w1: 1, ease: 'out3', cols: [P.core, P.mid, P.deep] }) })),
    // -- the settle: one white glint on the ball at the chest, a thin dashed ring closing in on his feet
    { t: T_SET, d: 0.2, pass: 'front', tag: 'light', fn: (g, lt, C) => g.glint({ x: C.hx, y: C.hy, z: 3.6, lt, dur: 0.2, r: 4, col: P.core, glow: P.mid }) },
    { t: T_SET, d: T_PRESS - T_SET, pass: 'ground', tag: 'ground', fn: (g, lt, C) => { const u = sat(lt / (T_PRESS - T_SET)); g.ring({ x: C.x, y: C.y, r: 2.6 - 1.4 * u, w: 1, col: u > 0.8 ? P.core : P.mid, alpha: 0.4 + 0.5 * u, kind: 'dash', n: 12, frac: 0.5, rot: -lt * 0.6 }); } },
    // -- the stance: red and white motes lifting off the floor around his shoes (slow, few)
    { t: T_SET + 0.1, d: DUR - T_SET, pass: 'split', tag: 'sparks', fn: (g, lt, C) => g.parts({ x: C.x, y: C.y, lt, n: 12, seed: C.seed + 1, shape: 'ember', radial: false, r: [0.5, 1.8], z: [0, 0.5], up: [0.6, 1.4], turb: 0.06, life: [0.6, 1.0], loop: 0.8, until: DUR - T_SET - 0.4, size: 1, cols: [P.core, P.hot, P.mid, P.deep], split: true }) },
    // -- the press: ONE compact ring out from his feet, a jagged thin echo, a small spray of sparks; no crater
    { t: T_PRESS, d: 0.45, pass: 'split', tag: 'waves', fn: (g, lt, C) => g.wave({ x: C.x, y: C.y, lt, dur: 0.4, r0: 0.4, r1: 4.2, w0: 2, w1: 1, ease: 'out3', cols: [P.core, P.hot, P.mid, P.deep], split: true, glow: P.mid, glowA: 0.2 }) },
    { t: T_PRESS + 0.06, d: 0.45, pass: 'split', tag: 'waves', fn: (g, lt, C) => g.wave({ x: C.x, y: C.y, lt, dur: 0.4, r0: 0.3, r1: 3, w0: 1, w1: 1, ease: 'out3', kind: 'jagged', jag: 0.35, cols: [P.mid, P.deep], split: true }) },
    { t: T_PRESS, d: 0.6, pass: 'split', tag: 'sparks', fn: (g, lt, C) => g.parts({ x: C.x, y: C.y, z: [0.1, 0.6], lt, n: 16, seed: C.seed + 2, shape: 'shard', r: [0.3, 0.9], speed: [3, 7], up: [1, 3], drag: 2.6, grav: 7, life: [0.3, 0.55], size: [1, 1], cols: [P.core, P.hot, P.mid], core: P.core, split: true }) },
    { t: T_PRESS, d: 0.22, pass: 'front', tag: 'light', fn: (g, lt, C) => g.glint({ x: C.hx, y: C.hy, z: 3.4, lt, dur: 0.22, r: 5, col: P.core, glow: P.mid }) },
    // (the tail: a thin dashed crimson ring on the floor where he stood, fading)
    { t: T_PRESS, d: DUR - T_PRESS + 2.0, pass: 'ground', tag: 'ground', fn: (g, lt, C) => g.ring({ x: C.x, y: C.y, r: 1.2, w: 1, col: P.mid, alpha: 0.55 * (1 - sat((lt - 1.2) / 1.4)), kind: 'dash', n: 10, frac: 0.6, rot: lt * 0.15 }) },
  ],

  sounds: {
    'live.clutch.hush': (s) => { s.osc('sawtooth', 49, 52, 1.2, { gain: 0.035, lp: 360, attack: 0.4 }); return 1.2; },
    'live.clutch.bounce': (s) => { s.osc('sine', 170, 95, 0.08, { gain: 0.24 }); s.noise(0.02, { type: 'lowpass', f0: 1100, gain: 0.12, attack: 0.0005 }); return 0.1; },
    'live.clutch.catch': (s) => { s.osc('sine', 150, 90, 0.07, { gain: 0.24 }); s.noise(0.03, { type: 'lowpass', f0: 1500, gain: 0.16, attack: 0.0004 }); return 0.1; },
    'live.clutch.beat': (s) => { s.osc('sine', 58, 40, 0.14, { gain: 0.3 }); s.osc('sine', 56, 38, 0.12, { gain: 0.2, at: 0.22 }); return 0.4; },
    'live.clutch.press': (s) => { s.osc('sine', 85, 42, 0.4, { gain: 0.3 }); s.noise(0.04, { type: 'lowpass', f0: 2200, gain: 0.24, attack: 0.0005 }); s.osc('square', 2200, 2500, 0.05, { gain: 0.02, lp: 5000, at: 0.01 }); return 0.45; },
    'live.clutch.title': (s) => { s.osc('sine', 82, 41, 0.45, { gain: 0.22 }); s.bell(698, 0.4, { gain: 0.035, at: 0.02, index: 0.9 }); return 0.5; },
  },
};

// ---------------------------------------------------------------- the ultimate overlay (Clutch 3): small helpers
const it = (t, d, pass, fn, tag) => ({ t, d, pass, fn, tag });
const wave = (t, dur, o) => it(t, dur, 'ground', (g, lt, C, b) => g.wave({ x: b.x, y: b.y, lt, dur, seed: b.seed + (o.sd || 0), ...o }), 'waves');
const parts = (t, d, o) => it(t, d, 'split', (g, lt, C, b) => g.parts({ x: b.x, y: b.y, lt, split: true, ...o, seed: b.seed + (o.sd || 0), z: Array.isArray(o.z) ? [o.z[0] + b.z, o.z[1] + b.z] : (o.z ?? 0) + b.z }), 'sparks');
const glint = (t, dur, o) => it(t, dur, 'front', (g, lt, C, b) => g.glint({ x: b.x, y: b.y, z: b.z + (o.z ?? 3.6), lt, dur, r: o.r ?? 5, col: o.col, glow: o.glow }), 'light');
function kit(P2) {
  return {
    stage: { dark: 0.35, pool: 48, rim: 0.5, rimCol: P2.mid, floor: 0.2, floorCol: P2.mid },
    trail: { col: P2.mid, tint: 0.5, life: 0.2, alpha: 0.4 },
    fx: [],
    start: () => [wave(0, 0.35, { r0: 0.3, r1: 2.4, w0: 1, w1: 1, cols: [P2.core, P2.mid] }), glint(0, 0.18, { col: P2.core, glow: P2.mid, r: 4 })],
    step: () => [parts(0, 0.35, { n: 4, z: [0.1, 0.4], shape: 'ember', r: [0.2, 0.6], speed: [1, 3], up: [1, 2], drag: 2, life: [0.2, 0.35], cols: [P2.core, P2.mid] })],
    hit: () => [wave(0, 0.3, { r0: 0.3, r1: 2.6, w0: 1, w1: 1, cols: [P2.core, P2.mid] })],
    finish: () => [
      wave(0, 0.45, { r0: 0.4, r1: 4.5, w0: 2, w1: 1, cols: [P2.core, P2.hot, P2.mid], glow: P2.mid }),
      parts(0, 0.8, { n: 14, z: [0.3, 2], shape: 'shard', speed: [2, 6], up: [2, 6], drag: 2.4, grav: 7, life: [0.35, 0.6], size: [1, 1], cols: [P2.core, P2.hot, P2.mid], core: P2.core }),
      glint(0, 0.25, { col: P2.core, glow: P2.mid, r: 6 }),
    ],
  };
}

let done = false;
export function registerLive(anime) {
  if (done) return script;
  done = true;
  registerLiveScript(script, [AWAKEN.cine]);
  try { anime?.live?.addScript?.(script); } catch (e) { anime?.layer?.report?.(e, 'clutch live sfx'); }
  registerUlt('clutch', kit);
  return script;
}
export default script;
