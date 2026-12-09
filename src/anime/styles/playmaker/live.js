// PLAYMAKER's Awakening, "YOU CAN'T STOP ME", as a live cinematic with the real player, and his live ultimate overlay
// (Push Off). Pure data + draw functions, registered by registerLive(anime) from the Style's install() - the page only
// (registerLiveScript, live.addScript for its sounds, registerUlt): the sim / the room server never import this file.
// Nothing in src/anime/live is edited. Presentation only: no body, ball or score is touched.
//
// The idea (observed BxJYljHwR-c 1:45-1:48: the cutscene burns orange): CONFIDENCE. The court dims; he works the
// ball - a crossover, back, a between-the-legs - each floor contact leaving a thin turquoise tick. On the last he
// snaps the ball up to the chest and stops dead; a ring of short orange flames licks up around his shoes (thin, low:
// it never hides him), teal sparks lift, one ring snaps out, the title.
import { registerLiveScript } from '../../live/scripts/index.js';
import { registerUlt } from '../../live/ult.js';
import { sat } from '../../live/kit.js';
import { AWAKEN } from './config.js';

const P = { core: '#FFFFFF', hot: '#F2FFFC', mid: '#1FC8B4', turq: '#5CF2E0', deep: '#0B5E5A', dark: '#06302C', ink: '#041A18', bright: '#1FC8B4',
  fire0: '#FFF2D8', fire1: '#FFC46A', fire2: '#FF9A3A', fire3: '#C2501A' };
const DUR = AWAKEN.hold;                                    // 3.0 (= the room's hold)
const BOUNCE = [0.2, 0.52, 0.86];                           // the crossover, the cross back, the between-the-legs
const T_SET = 1.12, T_FIRE = 1.3, T_SNAP = 1.86, T_TITLE = 2.08;
const FLOOR = 0.4;
// the ball: [f, r, z (ft), grip]; across the body and back, between the legs, then snapped to the chest
const BALL = [
  [0, [0.55, 0.75, 2.4, 1]], [0.2, [0.6, 0.0, FLOOR, 0], 'in'], [0.36, [0.55, -0.75, 2.4, 1], 'out'],
  [0.52, [0.6, 0.0, FLOOR, 0], 'in'], [0.68, [0.55, 0.75, 2.4, 1], 'out'], [0.86, [0.3, 0.0, FLOOR, 0], 'in'],
  [1.0, [0.45, -0.7, 2.3, 1], 'out'], [T_SET, [0.62, 0.12, 3.3, 1], 'snap'], [T_SNAP - 0.1, [0.6, 0.1, 3.2, 1]],
  [T_SNAP, [0.68, 0.1, 3.1, 1], 'snap'], [DUR, [0.6, 0.15, 3.2, 1], 'io'],
];

const script = {
  id: 'playmaker', name: AWAKEN.cine, dur: DUR, tail: 2.0, pal: P,
  title: { t: T_TITLE, d: 0.85, text: AWAKEN.name, scale: 2, y: 0.8, pal: ['#ffffff', P.fire2], bar: P.deep },

  // ---------------------------------------------------------------- the body: the handle, the stop, the stance
  body: {
    face: [[0, 0.2], [0.36, -0.15, 'io'], [0.68, 0.18, 'io'], [T_SET, 0, 'snap'], [T_SNAP, -0.08, 'snap'], [DUR, 0.05, 'io']],
    crouch: [[0, 0.5], [0.86, 0.62, 'io'], [T_SET, 0.3, 'snap'], [T_SNAP - 0.2, 0.55, 'io'], [T_SNAP, 0.72, 'snap'], [2.7, 0.55, 'out3'], [DUR, 0.45]],
    lf: [[0, 0.15], [T_SET, 0.05, 'snap'], [T_SNAP, 0.22, 'snap'], [DUR, 0.12, 'io']],
    lr: [[0, 0.12], [0.36, -0.14, 'io'], [0.68, 0.14, 'io'], [1.0, -0.06, 'io'], [T_SET, 0, 'snap']],
    wide: [[0, 0.3], [0.86, 0.45, 'io'], [T_SET, 0.18, 'snap'], [T_SNAP, 0.38, 'snap'], [DUR, 0.3, 'io']],
    nod: [[0, 0.15], [T_SET, 0, 'snap'], [T_SNAP - 0.2, -0.12, 'io'], [T_SNAP, 0.12, 'snap'], [DUR, 0.08]],
    hW: [[0, [0.8, 0.3, -0.6]], [1.0, [0.8, 0.3, -0.6]], [T_SET, [0.55, 0.3, -0.3], 'snap'], [DUR, [0.55, 0.3, -0.35]]],
    pW: [[0, 1]],
    ball: BALL, ballOn: [[0, 1]],
    fn: (Pm, p, T) => { const k = sat((T - T_SET) / 0.05) * (1 - sat((T - T_SNAP) / 0.1)); Pm.lr += Math.sin(T * 8) * 0.008 * k; },
  },

  // ---------------------------------------------------------------- the camera: follows the handle, pushes at the stop
  lens: {
    follow: 0.65,
    z: [[0, 1], [0.86, 1.3, 'io'], [T_SET, 1.48, 'snap'], [T_SNAP - 0.05, 1.58, 'io'], [T_SNAP, 1.7, 'snap'], [2.6, 1.5, 'out3'], [DUR - 0.08, 1, 'io']],
    ox: [[0, 0], [0.36, -0.03, 'io'], [0.68, 0.03, 'io'], [T_SET, 0, 'io']],
    oy: [[0, 0], [T_SET, 0.03, 'io'], [DUR - 0.08, 0]],
    roll: [[0, 0], [T_SNAP, -0.6, 'snap'], [2.5, 0, 'out3']],
    fz: [[0, 2.4], [T_SET, 3.2, 'io'], [DUR, 3.0]],
  },
  shake: [{ t: T_SNAP, amp: 1.6, f: 16, d: 8 }],

  // ---------------------------------------------------------------- light: dim teal, warming to orange at the flames
  stage: {
    col: '#050c0b',
    dark: [[0, 0], [0.45, 0.6, 'io'], [T_SET, 0.82, 'snap'], [T_SNAP, 0.86], [2.7, 0.7], [DUR - 0.06, 0, 'io']],
    pool: [[0, 70], [0.45, 44, 'io'], [T_SET, 30, 'snap'], [T_SNAP, 40, 'snap'], [2.9, 56], [DUR - 0.06, 80]],
    bars: [[0, 0], [0.45, 0.1, 'io'], [2.9, 0.1], [DUR - 0.06, 0, 'io']],
    rimCol: P.fire2, rim: [[0, 0], [0.45, 0.35], [T_FIRE, 0.7, 'io'], [T_SNAP, 1], [2.9, 0.5], [DUR - 0.06, 0]],
    floorCol: P.fire2, floor: [[0, 0], [T_FIRE, 0.2, 'io'], [T_SNAP, 0.5, 'snap'], [2.9, 0.2], [DUR, 0]],
    floorR: [[0, 2.5], [T_SNAP, 3.6, 'snap'], [DUR, 3]],
    vignCol: '#030807', vign: [[0, 0], [0.45, 0.6], [2.9, 0.6], [DUR - 0.06, 0]],
  },
  aura: {
    k: [[0, 0], [T_SET, 0.15, 'io'], [T_SNAP - 0.1, 0.35, 'io'], [T_SNAP, 0.7, 'snap'], [2.7, 0.45], [DUR - 0.04, 0, 'io']],
    h: 10, amp: 1.2, speed: 1.0, side: 2, w: 1, alpha: 0.7, cols: [P.core, P.fire1, P.fire2, P.fire3],
  },
  flash: [{ t: T_SNAP, d: 0.05, col: '#FFF2D8', a: 0.22 }],
  lines: [{ t: T_SNAP, d: 0.22, col: P.fire2, n: 14, inner: 0.45, a: 0.6 }],

  cues: [
    { t: 0.0, sfx: 'live.playmaker.hush', v: 0.8 },
    ...BOUNCE.map((t, i) => ({ t, sfx: 'live.playmaker.bounce', v: 0.6 + i * 0.1 })),
    { t: 0.36, ghost: { col: P.mid, life: 0.3, alpha: 0.35, hold: 0.04 }, at: 0.34 },
    { t: 0.68, ghost: { col: P.mid, life: 0.3, alpha: 0.35, hold: 0.04 }, at: 0.66 },
    { t: T_SET, sfx: 'live.playmaker.catch', v: 0.9 },
    { t: T_FIRE, sfx: 'live.playmaker.ignite', v: 0.8 },
    { t: T_SNAP, sfx: 'live.playmaker.snap', v: 1 },
    { t: T_TITLE, sfx: 'live.playmaker.title', v: 0.9 },
  ],

  // ---------------------------------------------------------------- effects (thin, low: nothing hides him)
  fx: [
    // -- each floor contact: a thin turquoise tick ring where the ball skipped
    ...BOUNCE.map((t, i) => ({ t, d: 0.3, pass: 'ground', tag: 'waves', fn: (g, lt, C) => g.wave({ x: C.x, y: C.y, lt, dur: 0.28, r0: 0.2, r1: 1.3 + i * 0.25, w0: 1, w1: 1, ease: 'out3', cols: [P.core, P.turq, P.deep] }) })),
    // -- the stop: a glint on the ball at the chest
    { t: T_SET, d: 0.2, pass: 'front', tag: 'light', fn: (g, lt, C) => g.glint({ x: C.hx, y: C.hy, z: 3.6, lt, dur: 0.2, r: 4, col: P.core, glow: P.turq }) },
    // -- the flames: a low ring of short orange licks around his shoes, rising in, then settling
    { t: T_FIRE, d: DUR - T_FIRE + 0.6, pass: 'split', tag: 'fire', fn: (g, lt, C) => {
      const k = sat(lt / 0.35) * (1 - 0.45 * sat((lt - (T_SNAP - T_FIRE) - 0.3) / 0.6)) * (1 - sat((lt - (DUR - T_FIRE)) / 0.6));
      g.flames({ x: C.x, y: C.y, lt, n: 11, seed: C.seed + 3, r: 1.5, h: 2.6, w: 3, amp: 1.6, k, cols: [P.fire0, P.fire1, P.fire2, P.fire3], split: true, alpha: 0.9 });
    } },
    // -- teal motes lifting through the fire (few, slow)
    { t: T_FIRE + 0.1, d: DUR - T_FIRE, pass: 'split', tag: 'sparks', fn: (g, lt, C) => g.parts({ x: C.x, y: C.y, lt, n: 12, seed: C.seed + 1, shape: 'ember', radial: false, r: [0.5, 1.8], z: [0, 0.5], up: [0.8, 1.6], turb: 0.06, life: [0.6, 1.0], loop: 0.8, until: DUR - T_FIRE - 0.4, size: 1, cols: [P.core, P.turq, P.mid, P.fire1], split: true }) },
    // -- the snap: one ring out from his feet, a jagged teal echo, a small spray of sparks
    { t: T_SNAP, d: 0.45, pass: 'split', tag: 'waves', fn: (g, lt, C) => g.wave({ x: C.x, y: C.y, lt, dur: 0.4, r0: 0.4, r1: 4.2, w0: 2, w1: 1, ease: 'out3', cols: [P.core, P.fire1, P.fire2, P.fire3], split: true, glow: P.fire2, glowA: 0.2 }) },
    { t: T_SNAP + 0.06, d: 0.45, pass: 'split', tag: 'waves', fn: (g, lt, C) => g.wave({ x: C.x, y: C.y, lt, dur: 0.4, r0: 0.3, r1: 3, w0: 1, w1: 1, ease: 'out3', kind: 'jagged', jag: 0.35, cols: [P.turq, P.deep], split: true }) },
    { t: T_SNAP, d: 0.6, pass: 'split', tag: 'sparks', fn: (g, lt, C) => g.parts({ x: C.x, y: C.y, z: [0.1, 0.6], lt, n: 16, seed: C.seed + 2, shape: 'shard', r: [0.3, 0.9], speed: [3, 7], up: [1, 3], drag: 2.6, grav: 7, life: [0.3, 0.55], size: [1, 1], cols: [P.core, P.turq, P.fire1], core: P.core, split: true }) },
    { t: T_SNAP, d: 0.22, pass: 'front', tag: 'light', fn: (g, lt, C) => g.glint({ x: C.hx, y: C.hy, z: 3.4, lt, dur: 0.22, r: 5, col: P.core, glow: P.fire2 }) },
    // (the tail: a thin dashed teal ring on the floor where he stood, fading)
    { t: T_SNAP, d: DUR - T_SNAP + 2.0, pass: 'ground', tag: 'ground', fn: (g, lt, C) => g.ring({ x: C.x, y: C.y, r: 1.2, w: 1, col: P.mid, alpha: 0.55 * (1 - sat((lt - 1.2) / 1.4)), kind: 'dash', n: 10, frac: 0.6, rot: -lt * 0.2 }) },
  ],

  sounds: {
    'live.playmaker.hush': (s) => { s.osc('sawtooth', 55, 58, 1.1, { gain: 0.03, lp: 380, attack: 0.35 }); return 1.1; },
    'live.playmaker.bounce': (s) => { s.osc('sine', 180, 95, 0.08, { gain: 0.24 }); s.noise(0.02, { type: 'lowpass', f0: 1100, gain: 0.12, attack: 0.0005 }); s.osc('square', 2200, 2500, 0.03, { gain: 0.015, lp: 5000, at: 0.03 }); return 0.1; },
    'live.playmaker.catch': (s) => { s.osc('sine', 150, 90, 0.07, { gain: 0.24 }); s.noise(0.03, { type: 'lowpass', f0: 1500, gain: 0.16, attack: 0.0004 }); return 0.1; },
    'live.playmaker.ignite': (s) => { s.noise(0.7, { type: 'bandpass', f0: 700, f1: 1500, q: 0.8, gain: 0.07, attack: 0.2 }); s.osc('sine', 70, 55, 0.6, { gain: 0.12, attack: 0.15 }); return 0.8; },
    'live.playmaker.snap': (s) => { s.osc('sine', 90, 42, 0.4, { gain: 0.3 }); s.noise(0.04, { type: 'lowpass', f0: 2200, gain: 0.24, attack: 0.0005 }); s.bell(988, 0.3, { gain: 0.03, at: 0.02, index: 1 }); return 0.45; },
    'live.playmaker.title': (s) => { s.osc('sine', 82, 41, 0.45, { gain: 0.22 }); s.bell(784, 0.4, { gain: 0.035, at: 0.02, index: 0.9 }); return 0.5; },
  },
};

// ---------------------------------------------------------------- the ultimate overlay (Push Off): small helpers
const it = (t, d, pass, fn, tag) => ({ t, d, pass, fn, tag });
const wave = (t, dur, o) => it(t, dur, 'ground', (g, lt, C, b) => g.wave({ x: b.x, y: b.y, lt, dur, seed: b.seed + (o.sd || 0), ...o }), 'waves');
const parts = (t, d, o) => it(t, d, 'split', (g, lt, C, b) => g.parts({ x: b.x, y: b.y, lt, split: true, ...o, seed: b.seed + (o.sd || 0), z: Array.isArray(o.z) ? [o.z[0] + b.z, o.z[1] + b.z] : (o.z ?? 0) + b.z }), 'sparks');
const glint = (t, dur, o) => it(t, dur, 'front', (g, lt, C, b) => g.glint({ x: b.x, y: b.y, z: b.z + (o.z ?? 3.6), lt, dur, r: o.r ?? 5, col: o.col, glow: o.glow }), 'light');
function kit(P2) {
  return {
    stage: { dark: 0.35, pool: 48, rim: 0.5, rimCol: P2.mid, floor: 0.2, floorCol: P2.mid },
    trail: { col: P2.mid, tint: 0.5, life: 0.22, alpha: 0.4 },
    fx: [],
    start: () => [wave(0, 0.35, { r0: 0.3, r1: 2.4, w0: 1, w1: 1, cols: [P2.core, P2.mid] }), glint(0, 0.18, { col: P2.core, glow: P2.mid, r: 4 })],
    step: () => [parts(0, 0.35, { n: 4, z: [0.1, 0.4], shape: 'ember', r: [0.2, 0.6], speed: [1, 3], up: [1, 2], drag: 2, life: [0.2, 0.35], cols: [P2.core, P2.mid] })],
    hit: () => [wave(0, 0.3, { r0: 0.3, r1: 3.2, w0: 1, w1: 1, cols: [P2.core, P2.mid] })],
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
  try { anime?.live?.addScript?.(script); } catch (e) { anime?.layer?.report?.(e, 'playmaker live sfx'); }
  registerUlt('playmaker', kit);
  return script;
}
export default script;
