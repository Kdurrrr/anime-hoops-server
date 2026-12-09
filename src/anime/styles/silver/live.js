// SILVER's Awakening, "A TRUE MONSTER", as a live cinematic with the real player, and his live ultimate overlay. Pure
// data + draw functions, registered by registerLive(anime) from the Style's install() - the page only. Nothing in
// src/anime/live is edited. Presentation only: no body, ball or score is touched.
//
// The request's timeline (request 11 §17), in the rework's look (observed H8kdKVLHi8A 5:00-5:18: toxic green and dark
// smoke): the camera slowly closes on him; he lowers into an aggressive stance; a dark pressure shadow grows under
// him; the shoulders widen through the body itself (the pose's width and crouch, never a drawn monster); small
// fragments lift around his feet; the energy thickens; a stomp - a silver-white glint at his feet (local, never the
// whole screen), a dark violet shockwave, the floor fractures, debris and dense dust - and he stands in the centre
// under the title. No face, no creature: the real character carries it.
import { registerLiveScript } from '../../live/scripts/index.js';
import { registerUlt } from '../../live/ult.js';
import { sat } from '../../live/kit.js';
import { AWAKEN } from './config.js';

const P = { core: '#FFFFFF', hot: '#F4FFF8', mid: '#3DFF8A', deep: '#14A050', silver: '#E8ECF2', steel: '#A8AEB8', violet: '#5B2A86', violetHi: '#9A6AD0', dark: '#26242A', ink: '#121114', bright: '#3DFF8A' };
const SMOKE = ['#121114', '#26242A', '#1c2a22'];
const DUR = AWAKEN.hold;                      // 2.8
const T_IN = 0.2, T_LOW = 0.55, T_LIFT = 0.9, T_STOMP = 1.75, T_TITLE = 1.95;

const script = {
  id: 'silver', name: AWAKEN.cine, dur: DUR, tail: 1.8, pal: P,
  title: { t: T_TITLE, d: 0.75, text: AWAKEN.name, scale: 2, y: 0.8, pal: ['#ffffff', P.mid], bar: P.ink },
  body: {
    face: [[0, 0.1], [T_STOMP, 0.1], [T_STOMP + 0.05, 0, 'snap'], [DUR, 0]],
    // lower, lower, wider (the shoulders): the build-up; the stomp drops him; he rises tall and wide
    crouch: [[0, 0.3], [T_LOW, 0.85, 'io'], [T_STOMP - 0.1, 1.0, 'io'], [T_STOMP, 1.1, 'snap'], [T_STOMP + 0.3, 0.45, 'out'], [DUR, 0.4, 'io']],
    wide: [[0, 0.35], [T_LOW, 0.6, 'io'], [T_STOMP - 0.1, 0.8, 'io'], [T_STOMP, 0.9, 'snap'], [DUR, 0.65, 'io']],
    lf: [[0, 0.05], [T_LOW, 0.3, 'io'], [T_STOMP, 0.45, 'snap'], [T_STOMP + 0.3, 0.1, 'io']],
    lr: [[0, 0], [T_LIFT, 0.04, 'io'], [T_STOMP, -0.04, 'snap'], [DUR, 0, 'io']],
    nod: [[0, 0.05], [T_LOW, 0.3, 'io'], [T_STOMP, 0.4, 'snap'], [T_STOMP + 0.35, 0.05, 'io'], [DUR, 0]],
    hW: [[0, [0.4, 0.55, -0.6]], [T_LOW, [0.5, 0.95, -0.9], 'io'], [T_STOMP, [0.45, 1.15, -1.1], 'snap'], [DUR, [0.4, 1.05, -0.8], 'io']],
    pW: [[0, 1]],
    ballOn: [[0, 0]],
    // a heavy tremor through the build-up, a jolt at the stomp
    fn: (Pm, p, T) => { const k = sat((T - T_LIFT) / 0.6) * (1 - sat((T - T_STOMP) / 0.05)); Pm.lr += Math.sin(T * 60) * 0.01 * k; },
  },
  lens: {
    follow: 0.7,
    z: [[0, 1], [T_IN, 1.25, 'io'], [T_STOMP - 0.1, 1.65, 'io'], [T_STOMP, 1.5, 'snap'], [T_STOMP + 0.4, 1.4, 'out3'], [DUR - 0.05, 1, 'io']],
    ox: [[0, 0]], oy: [[0, 0]],
    roll: [[0, 0], [T_STOMP, -0.6, 'snap'], [T_STOMP + 0.4, 0, 'out3']],
    fz: [[0, 2.4], [DUR, 2.6]],
  },
  shake: [{ t: T_STOMP, amp: 2.2, f: 16, d: 7 }],
  stage: {
    col: '#08070a',
    dark: [[0, 0], [T_IN, 0.45, 'io'], [T_STOMP - 0.1, 0.7, 'io'], [T_STOMP, 0.55], [DUR - 0.05, 0, 'io']],
    pool: [[0, 70], [T_IN, 48, 'io'], [T_STOMP - 0.1, 30, 'io'], [T_STOMP, 46, 'snap'], [DUR - 0.05, 80]],
    bars: [[0, 0], [T_IN, 0.12, 'io'], [2.4, 0.12], [DUR - 0.05, 0, 'io']],
    rimCol: P.mid, rim: [[0, 0], [T_LIFT, 0.4], [T_STOMP, 1, 'snap'], [2.4, 0.5], [DUR - 0.05, 0]],
    floorCol: P.violet, floor: [[0, 0], [T_IN, 0.2], [T_STOMP - 0.1, 0.55], [T_STOMP, 0.8, 'snap'], [2.4, 0.3], [DUR, 0]],
    floorR: [[0, 2], [T_STOMP - 0.1, 3.2, 'io'], [T_STOMP, 5, 'snap'], [DUR, 3.5]],
    vignCol: '#060508', vign: [[0, 0], [T_IN, 0.55], [2.4, 0.55], [DUR - 0.05, 0]],
  },
  aura: {
    k: [[0, 0.05], [T_LOW, 0.3, 'io'], [T_STOMP - 0.1, 0.7, 'io'], [T_STOMP, 1, 'snap'], [2.4, 0.6], [DUR - 0.04, 0, 'io']],
    h: 10, amp: 1.4, speed: 2.2, side: 2, w: 1, alpha: 0.75, cols: [P.silver, P.mid, P.deep, P.violet],
  },
  lines: [{ t: T_STOMP, d: 0.22, col: P.silver, n: 16, inner: 0.45, a: 0.55 }],
  cues: [
    { t: 0.0, sfx: 'live.silver.low', v: 0.9 },
    { t: T_LIFT, sfx: 'live.silver.rumble', v: 0.8 },
    { t: T_STOMP, sfx: 'live.silver.stomp', v: 1 },
    { t: T_TITLE, sfx: 'live.silver.title', v: 0.9 },
  ],
  fx: [
    // -- the pressure shadow: a dark pool under him that grows with the stance
    { t: T_IN, d: T_STOMP - T_IN + 0.1, pass: 'ground', tag: 'ground', fn: (g, lt, C) => g.pool({ x: C.x, y: C.y, r: 0.8 + 2.2 * sat(lt / (T_STOMP - T_IN)), col: P.ink, alpha: 0.55, dither: true }) },
    // -- fragments lift around the feet as the energy thickens (slow, small, rising)
    { t: T_LIFT, d: T_STOMP - T_LIFT + 0.1, pass: 'split', tag: 'debris', fn: (g, lt, C) => g.parts({ x: C.x, y: C.y, z: [0.05, 0.4], lt, n: 14, seed: C.seed + 5, shape: 'chunk', r: [0.6, 1.8], speed: [0.1, 0.4], up: [0.6, 1.6], drag: 1.2, grav: -0.5, life: [0.7, 1.0], size: [1, 2], cols: [P.dark, P.steel, P.ink], colMode: 'random', dark: P.ink, split: true }) },
    { t: T_LOW, d: T_STOMP - T_LOW, pass: 'split', tag: 'sparks', fn: (g, lt, C) => g.parts({ x: C.x, y: C.y, z: [0.3, 2.4], lt, n: 18, seed: C.seed + 6, shape: 'dot', r: [0.5, 1.4], speed: [0.2, 0.6], up: [0.6, 1.8], drag: 2, life: [0.4, 0.7], size: [1, 1], cols: [P.mid, P.deep, P.violetHi], split: true }) },
    // -- the stomp: a local silver-white glint at the feet, a dark violet shockwave and a green one, the fracture, debris, dust
    { t: T_STOMP, d: 0.22, pass: 'front', tag: 'light', fn: (g, lt, C) => g.glint({ x: C.x, y: C.y, z: 0.3, lt, dur: 0.2, r: 7, col: P.core, glow: P.silver }) },
    { t: T_STOMP, d: 0.5, pass: 'split', tag: 'waves', fn: (g, lt, C) => g.wave({ x: C.x, y: C.y, lt, dur: 0.46, r0: 0.5, r1: 11, w0: 3, w1: 1, ease: 'out3', cols: [P.silver, P.violetHi, P.violet], split: true, glow: P.violet, glowA: 0.2 }) },
    { t: T_STOMP + 0.07, d: 0.5, pass: 'split', tag: 'waves', fn: (g, lt, C) => g.wave({ x: C.x, y: C.y, lt, dur: 0.44, r0: 0.4, r1: 7, w0: 2, w1: 1, ease: 'out3', cols: [P.mid, P.deep], kind: 'jagged', jag: 0.18, seed: C.seed + 7, regen: 0.05, split: true }) },
    { t: T_STOMP, d: DUR - T_STOMP + 1.6, pass: 'ground', tag: 'ground', fn: (g, lt, C) => g.fracture({ x: C.x, y: C.y, lt, dur: 0.14, r: 5.5, n: 12, seed: C.seed + 8, cols: [P.silver, P.mid, P.ink], life: DUR - T_STOMP + 1.4, hot: 0.35 }) },
    { t: T_STOMP, d: 1.4, pass: 'split', tag: 'debris', fn: (g, lt, C) => g.parts({ x: C.x, y: C.y, lt, n: 24, seed: C.seed + 9, shape: 'chunk', r: [0.3, 1.6], z: 0.2, speed: [3, 11], up: [6, 16], grav: 44, rest: 0.25, life: [0.8, 1.3], cols: [P.dark, P.steel, P.ink], colMode: 'random', dark: P.ink, core: P.silver, size: [1, 2.4], shadow: true, split: true }) },
    { t: T_STOMP + 0.04, d: 1.1, pass: 'split', tag: 'dust', fn: (g, lt, C) => g.dust({ x: C.x, y: C.y, lt, n: 12, seed: C.seed + 10, r0: [0.5, 1.2], r1: [2.5, 5.5], life: [0.6, 1.0], size: [2, 5], cols: SMOKE, alpha: 0.6, rise: 1.4, split: true }) },
    { t: T_STOMP, d: 0.7, pass: 'split', tag: 'sparks', fn: (g, lt, C) => g.parts({ x: C.x, y: C.y, z: [0.2, 1.2], lt, n: 22, seed: C.seed + 11, shape: 'streak', speed: [6, 16], up: [2, 8], grav: 20, drag: 2.5, life: [0.2, 0.45], len: 0.04, size: [1, 2], cols: [P.core, P.silver, P.mid], core: P.core, split: true }) },
    // -- after: a green ring kept under him
    { t: T_STOMP + 0.2, d: DUR - T_STOMP + 1.6, pass: 'ground', tag: 'ground', fn: (g, lt, C) => g.ring({ x: C.x, y: C.y, r: 1.1, w: 1, col: P.mid, alpha: 0.6 * (1 - sat((lt - 1.0) / 1.4)), kind: 'dash', n: 12, frac: 0.6, rot: lt * 0.9 }) },
  ],
  sounds: {
    'live.silver.low': (s) => { s.osc('sawtooth', 41, 52, 1.6, { gain: 0.05, lp: 260, attack: 0.3 }); s.osc('sine', 55, 55, 1.6, { gain: 0.08, attack: 0.4 }); return 1.6; },
    'live.silver.rumble': (s) => { s.noise(0.85, { type: 'lowpass', f0: 260, gain: 0.12, attack: 0.3 }); s.osc('sawtooth', 48, 70, 0.85, { gain: 0.05, lp: 320, attack: 0.3 }); return 0.85; },
    'live.silver.stomp': (s) => { s.osc('sine', 72, 26, 0.7, { gain: 0.42 }); s.noise(0.3, { type: 'lowpass', f0: 600, gain: 0.24, attack: 0.001 }); s.noise(0.06, { type: 'highpass', f0: 3000, gain: 0.12, attack: 0.0004 }); return 0.72; },
    'live.silver.title': (s) => { s.bell(440, 0.4, { gain: 0.03, index: 1.5 }); s.osc('sine', 62, 31, 0.45, { gain: 0.22 }); return 0.5; },
  },
};

const it = (t, d, pass, fn, tag) => ({ t, d, pass, fn, tag });
const wave = (t, dur, o) => it(t, dur, 'ground', (g, lt, C, b) => g.wave({ x: b.x, y: b.y, lt, dur, seed: b.seed + (o.sd || 0), ...o }), 'waves');
const parts = (t, d, o) => it(t, d, 'split', (g, lt, C, b) => g.parts({ x: b.x, y: b.y, lt, split: true, ...o, seed: b.seed + (o.sd || 0), z: Array.isArray(o.z) ? [o.z[0] + b.z, o.z[1] + b.z] : (o.z ?? 0) + b.z }), 'sparks');
const glint = (t, dur, o) => it(t, dur, 'front', (g, lt, C, b) => g.glint({ x: b.x, y: b.y, z: b.z + (o.z ?? 3.6), lt, dur, r: o.r ?? 5, col: o.col, glow: o.glow }), 'light');
function kit(P2) {
  return {
    stage: { dark: 0.35, pool: 48, rim: 0.5, rimCol: P2.mid, floor: 0.25, floorCol: P2.mid },
    trail: { col: P2.mid, tint: 0.55, life: 0.2, alpha: 0.5 },
    fx: [],
    start: () => [wave(0, 0.32, { r0: 0.3, r1: 2.4, w0: 2, w1: 1, cols: [P2.core, P2.mid] })],
    step: () => [parts(0, 0.32, { n: 5, z: [0.1, 0.6], shape: 'chunk', r: [0.2, 0.7], speed: [1, 3], up: [0.6, 1.6], drag: 2, grav: 8, life: [0.25, 0.4], cols: ['#26242A', '#A8AEB8'], colMode: 'random' })],
    hit: () => [wave(0, 0.28, { r0: 0.3, r1: 2.6, w0: 2, w1: 1, cols: [P2.core, P2.mid] })],
    finish: () => [
      wave(0, 0.42, { r0: 0.4, r1: 5, w0: 2, w1: 1, cols: [P2.core, P2.hot, P2.mid], glow: P2.mid }),
      parts(0, 0.8, { n: 16, z: [0.2, 1.6], shape: 'chunk', speed: [3, 9], up: [3, 9], drag: 2, grav: 30, life: [0.4, 0.7], size: [1, 2], cols: ['#26242A', '#A8AEB8', '#121114'], colMode: 'random' }),
      glint(0, 0.2, { col: P2.core, glow: P2.mid, r: 6, z: 0.4 }),
    ],
  };
}

let done = false;
export function registerLive(anime) {
  if (done) return script;
  done = true;
  registerLiveScript(script, [AWAKEN.cine]);
  try { anime?.live?.addScript?.(script); } catch (e) { anime?.layer?.report?.(e, 'silver live sfx'); }
  registerUlt('silver', kit);
  return script;
}
export default script;
