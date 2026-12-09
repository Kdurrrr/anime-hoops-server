// BASKETBALL UNC's Awakening, "OLD-SCHOOL BASKETBALL", as a live cinematic with the real player, and his live ultimate
// overlay (Still Got It in Me). Pure data + draw functions, registered by registerLive(anime) from the Style's
// install() - the page only. Nothing in src/anime/live is edited. Presentation only: no body, ball or score is touched.
//
// The request's timeline (request 11 §16), with the showcase's warm grayscale-and-gold look (observed mDyCLOokWtM
// 2:57-3:12): the camera closes on him; a slow, low old-school dribble in a warm, desaturated pool; a cane stands
// planted beside him for a moment (a clean pixel line object, never a drawn character); then one unexpectedly fast
// move - the ball snaps from hand to hand - and the restrained warm tones turn into a stronger gold-white aura; he
// finishes in a confident stance under the title. Respectful: the skill is the joke, not the age.
import { registerLiveScript } from '../../live/scripts/index.js';
import { registerUlt } from '../../live/ult.js';
import { sat } from '../../live/kit.js';
import { AWAKEN } from './config.js';

const P = { core: '#FFFFFF', hot: '#FFF6DE', mid: '#E8B44A', sepia: '#A07848', white: '#EFE6CF', brown: '#3A2618', ink: '#1A100A', bright: '#E8B44A', wood: '#6B4423', woodHi: '#A06A3A', orange: '#FFB070' };
const DUR = AWAKEN.hold;                      // 2.6
const T_IN = 0.2, T_CANE = 0.35, T_SNAP = 1.3, T_GOLD = 1.45, T_TITLE = 1.85;
const FLOOR = 0.4;
// slow, low bounces (three) then the snap from the right hand to the left and a high, confident hold
const BALL = [
  [0, [0.5, 0.6, 1.9, 1]], [T_IN, [0.5, 0.6, 1.9, 1]],
  [0.5, [0.55, 0.65, FLOOR, 0], 'in'], [0.75, [0.5, 0.6, 1.8, 1], 'out'],
  [1.0, [0.55, 0.65, FLOOR, 0], 'in'], [1.22, [0.5, 0.6, 1.8, 1], 'out'],
  [T_SNAP, [0.55, 0.1, FLOOR, 0], 'snap'], [T_SNAP + 0.06, [0.5, -0.7, 2.0, 1], 'snap'],
  [T_GOLD + 0.1, [0.55, -0.1, FLOOR, 0], 'in'], [T_GOLD + 0.22, [0.6, 0.15, 2.8, 1], 'out'], [DUR, [0.6, 0.15, 2.9, 1], 'io'],
];

// the cane: a straight wooden shaft planted beside him, a crook at the top (world lines: feet, z up)
function cane(g, C, a) {
  if (a <= 0) return;
  const x = C.x + 1.05, y = C.y + 0.35;
  g.lineW(x, y, 0, x - 0.05, y, 2.9, P.wood, 1, a);
  g.lineW(x + 0.04, y, 0.3, x + 0.01, y, 2.7, P.woodHi, 1, a * 0.8);
  g.lineW(x - 0.05, y, 2.9, x + 0.15, y, 3.15, P.wood, 1, a);
  g.lineW(x + 0.15, y, 3.15, x + 0.38, y, 3.05, P.wood, 1, a);
  g.lineW(x + 0.38, y, 3.05, x + 0.42, y, 2.8, P.wood, 1, a);
}

const script = {
  id: 'basketballunc', name: AWAKEN.cine, dur: DUR, tail: 1.8, pal: P,
  title: { t: T_TITLE, d: 0.7, text: AWAKEN.name, scale: 2, y: 0.8, pal: ['#ffffff', P.mid], bar: P.brown },
  body: {
    face: [[0, 0.1], [T_SNAP, 0.1], [T_SNAP + 0.04, -0.3, 'snap'], [T_GOLD + 0.2, 0.05, 'io'], [DUR, 0.05]],
    crouch: [[0, 0.4], [T_IN, 0.75, 'io'], [1.2, 0.8], [T_SNAP, 0.9, 'snap'], [T_GOLD + 0.2, 0.35, 'out'], [DUR, 0.3, 'io']],
    lf: [[0, 0.1], [0.5, 0.25, 'io'], [1.0, 0.15, 'io'], [T_SNAP, 0.35, 'snap'], [T_GOLD + 0.2, 0.05, 'io']],
    lr: [[0, 0], [0.5, 0.06, 'io'], [1.0, -0.06, 'io'], [T_SNAP, -0.22, 'snap'], [T_GOLD + 0.2, 0, 'io']],
    wide: [[0, 0.35], [T_IN, 0.5, 'io'], [T_SNAP, 0.55], [T_GOLD + 0.2, 0.4, 'io'], [DUR, 0.4]],
    nod: [[0, 0.05], [1.0, 0.12, 'io'], [T_SNAP, -0.05, 'snap'], [T_GOLD + 0.25, 0.18, 'io'], [DUR, 0.15]],
    hW: [[0, [0.7, 0.3, -0.5]], [T_SNAP, [0.5, 0.3, -0.3], 'snap'], [DUR, [0.65, 0.3, -0.45]]],
    pW: [[0, 1]],
    ball: BALL, ballOn: [[0, 1]],
    fn: (Pm, p, T) => { const k = sat((T - T_SNAP) / 0.04) * (1 - sat((T - T_SNAP - 0.12) / 0.06)); Pm.lr += Math.sin(T * 50) * 0.012 * k; },
  },
  lens: {
    follow: 0.7,
    z: [[0, 1], [T_IN, 1.35, 'io'], [1.2, 1.45], [T_SNAP, 1.7, 'snap'], [T_GOLD + 0.2, 1.55, 'out3'], [DUR - 0.05, 1, 'io']],
    ox: [[0, 0]], oy: [[0, 0]],
    roll: [[0, 0], [T_SNAP, 0.5, 'snap'], [T_GOLD + 0.3, 0, 'out3']],
    fz: [[0, 2.2], [T_SNAP, 2.6, 'io'], [DUR, 2.6]],
  },
  shake: [{ t: T_SNAP, amp: 1.2, f: 18, d: 9 }],
  stage: {
    col: '#140c06',
    dark: [[0, 0], [T_IN, 0.5, 'io'], [1.2, 0.6, 'io'], [T_SNAP, 0.65], [T_GOLD + 0.3, 0.45], [DUR - 0.05, 0, 'io']],
    pool: [[0, 70], [T_IN, 50, 'io'], [1.2, 40, 'io'], [T_SNAP, 34, 'snap'], [T_GOLD + 0.3, 52], [DUR - 0.05, 80]],
    bars: [[0, 0], [T_IN, 0.1, 'io'], [2.2, 0.1], [DUR - 0.05, 0, 'io']],
    rimCol: P.mid, rim: [[0, 0], [T_IN, 0.25], [T_SNAP, 0.35], [T_GOLD, 0.9, 'snap'], [2.2, 0.5], [DUR - 0.05, 0]],
    floorCol: P.sepia, floor: [[0, 0], [T_IN, 0.25], [T_SNAP, 0.3], [T_GOLD, 0.55, 'snap'], [2.2, 0.25], [DUR, 0]],
    floorR: [[0, 2.5], [T_GOLD, 3.8, 'snap'], [DUR, 3]],
    vignCol: '#100a04', vign: [[0, 0], [T_IN, 0.5], [2.2, 0.5], [DUR - 0.05, 0]],
  },
  aura: {
    k: [[0, 0.05], [T_SNAP, 0.15, 'io'], [T_GOLD, 0.85, 'snap'], [2.2, 0.55], [DUR - 0.04, 0, 'io']],
    h: 9, amp: 1.2, speed: 1.6, side: 2, w: 1, alpha: 0.7, cols: [P.core, P.hot, P.mid, P.sepia],
  },
  lines: [{ t: T_SNAP, d: 0.18, col: P.mid, n: 12, inner: 0.5, a: 0.5 }],
  cues: [
    { t: 0.0, sfx: 'live.unc.hum', v: 0.8 },
    { t: 0.5, sfx: 'live.unc.bounce', v: 0.6 }, { t: 1.0, sfx: 'live.unc.bounce', v: 0.65 },
    { t: T_CANE, sfx: 'live.unc.knock', v: 0.7 },
    { t: T_SNAP, ghost: { col: P.mid, tint: 0.6, life: 0.3, alpha: 0.6, dx: 1.2, dy: 0 }, at: T_SNAP - 0.03 },
    { t: T_SNAP, sfx: 'live.unc.snap', v: 0.9 },
    { t: T_GOLD, sfx: 'live.unc.rise', v: 0.9 },
    { t: T_TITLE, sfx: 'live.unc.title', v: 0.9 },
  ],
  fx: [
    // -- the cane stands beside him through the slow dribble and is gone with the snap
    { t: T_CANE, d: T_SNAP - T_CANE + 0.12, pass: 'front', tag: 'prop', fn: (g, lt, C) => cane(g, C, sat(lt / 0.08) * (1 - sat((lt - (T_SNAP - T_CANE)) / 0.1))) },
    { t: T_CANE, d: 0.3, pass: 'ground', tag: 'waves', fn: (g, lt, C) => g.wave({ x: C.x + 1.05, y: C.y + 0.35, lt, dur: 0.26, r0: 0.15, r1: 0.9, w0: 1, w1: 1, ease: 'out3', cols: [P.white, P.sepia] }) },
    // -- a soft warm floor tick at each slow bounce
    ...[0.5, 1.0].map((t) => ({ t, d: 0.3, pass: 'ground', tag: 'waves', fn: (g, lt, C) => g.wave({ x: C.x + 0.5, y: C.y + 0.4, lt, dur: 0.28, r0: 0.2, r1: 1.1, w0: 1, w1: 1, ease: 'out3', cols: [P.white, P.sepia, P.brown] }) })),
    { t: 0.4, d: 0.9, pass: 'ground', tag: 'sparks', fn: (g, lt, C) => g.parts({ x: C.x, y: C.y, z: [0.05, 0.3], lt, n: 6, seed: C.seed + 3, shape: 'dot', r: [0.6, 1.4], speed: [0.2, 0.6], up: [0.1, 0.4], drag: 2, life: [0.5, 0.8], size: [1, 1], cols: [P.white, P.sepia] }) },
    // -- the snap: a thin gold streak across his front
    { t: T_SNAP, d: 0.2, pass: 'front', tag: 'light', fn: (g, lt, C) => g.lineW(C.x + 0.9, C.y + 0.3, 1.2, C.x - 0.9, C.y + 0.3, 1.4, P.core, 1, 1 - sat(lt / 0.18)) },
    // -- the gold: one warm-white ring and a gold ring after it, golden chips, a ring kept under him
    { t: T_GOLD, d: 0.45, pass: 'split', tag: 'waves', fn: (g, lt, C) => g.wave({ x: C.x, y: C.y, lt, dur: 0.4, r0: 0.4, r1: 4.2, w0: 2, w1: 1, ease: 'out3', cols: [P.core, P.hot, P.mid], split: true, glow: P.mid, glowA: 0.18 }) },
    { t: T_GOLD + 0.08, d: 0.45, pass: 'split', tag: 'waves', fn: (g, lt, C) => g.wave({ x: C.x, y: C.y, lt, dur: 0.4, r0: 0.3, r1: 3.0, w0: 1, w1: 1, ease: 'out3', cols: [P.mid, P.sepia], split: true }) },
    { t: T_GOLD, d: 0.7, pass: 'split', tag: 'sparks', fn: (g, lt, C) => g.parts({ x: C.x, y: C.y, z: [0.3, 1.8], lt, n: 16, seed: C.seed + 2, shape: 'chip', r: [0.3, 0.9], speed: [3, 7], up: [1, 3], drag: 3, grav: 6, life: [0.3, 0.5], size: [1, 1], cols: [P.core, P.mid, P.orange], core: P.core, split: true }) },
    { t: T_GOLD, d: DUR - T_GOLD + 1.8, pass: 'ground', tag: 'ground', fn: (g, lt, C) => g.ring({ x: C.x, y: C.y, r: 1.05, w: 1, col: P.mid, alpha: 0.55 * (1 - sat((lt - 1.0) / 1.4)), kind: 'dash', n: 10, frac: 0.6, rot: lt * 0.8 }) },
  ],
  sounds: {
    'live.unc.hum': (s) => { s.osc('triangle', 98, 98, 1.2, { gain: 0.03, attack: 0.25 }); s.osc('triangle', 147, 147, 1.2, { gain: 0.02, attack: 0.3 }); return 1.2; },
    'live.unc.bounce': (s) => { s.osc('sine', 120, 70, 0.1, { gain: 0.16 }); s.noise(0.03, { type: 'lowpass', f0: 800, gain: 0.08, attack: 0.001 }); return 0.12; },
    'live.unc.knock': (s) => { s.osc('triangle', 420, 260, 0.05, { gain: 0.12 }); s.noise(0.03, { type: 'bandpass', f0: 1400, q: 3, gain: 0.12, attack: 0.0005 }); return 0.07; },
    'live.unc.snap': (s) => { s.noise(0.04, { type: 'highpass', f0: 3000, gain: 0.18, attack: 0.0004 }); s.osc('sine', 140, 70, 0.12, { gain: 0.2 }); return 0.14; },
    'live.unc.rise': (s) => { s.bell(587, 0.4, { gain: 0.04, index: 1.1 }); s.bell(880, 0.4, { gain: 0.03, at: 0.06, index: 1 }); s.osc('sine', 82, 55, 0.35, { gain: 0.2 }); return 0.45; },
    'live.unc.title': (s) => { s.bell(1175, 0.4, { gain: 0.03, index: 1.2 }); s.osc('sine', 82, 41, 0.4, { gain: 0.18 }); return 0.45; },
  },
};

const it = (t, d, pass, fn, tag) => ({ t, d, pass, fn, tag });
const wave = (t, dur, o) => it(t, dur, 'ground', (g, lt, C, b) => g.wave({ x: b.x, y: b.y, lt, dur, seed: b.seed + (o.sd || 0), ...o }), 'waves');
const parts = (t, d, o) => it(t, d, 'split', (g, lt, C, b) => g.parts({ x: b.x, y: b.y, lt, split: true, ...o, seed: b.seed + (o.sd || 0), z: Array.isArray(o.z) ? [o.z[0] + b.z, o.z[1] + b.z] : (o.z ?? 0) + b.z }), 'sparks');
const glint = (t, dur, o) => it(t, dur, 'front', (g, lt, C, b) => g.glint({ x: b.x, y: b.y, z: b.z + (o.z ?? 3.6), lt, dur, r: o.r ?? 5, col: o.col, glow: o.glow }), 'light');
function kit(P2) {
  return {
    stage: { dark: 0.3, pool: 50, rim: 0.45, rimCol: P2.mid, floor: 0.2, floorCol: P2.mid },
    trail: { col: P2.mid, tint: 0.5, life: 0.18, alpha: 0.45 },
    fx: [],
    start: () => [wave(0, 0.3, { r0: 0.3, r1: 2.0, w0: 1, w1: 1, cols: [P2.core, P2.mid] })],
    step: () => [parts(0, 0.3, { n: 4, z: [0.1, 0.6], shape: 'dot', r: [0.2, 0.6], speed: [1, 3], up: [0.3, 1], drag: 3, life: [0.2, 0.35], cols: [P2.core, P2.mid] })],
    hit: () => [wave(0, 0.26, { r0: 0.3, r1: 2.2, w0: 1, w1: 1, cols: [P2.core, P2.mid] })],
    finish: () => [
      wave(0, 0.4, { r0: 0.4, r1: 4.4, w0: 2, w1: 1, cols: [P2.core, P2.hot, P2.mid], glow: P2.mid }),
      parts(0, 0.7, { n: 14, z: [0.3, 2], shape: 'chip', speed: [3, 8], up: [1, 4], drag: 3, grav: 6, life: [0.25, 0.45], size: [1, 1], cols: [P2.core, P2.hot, P2.mid], core: P2.core }),
      glint(0, 0.22, { col: P2.core, glow: P2.mid, r: 6 }),
    ],
  };
}

let done = false;
export function registerLive(anime) {
  if (done) return script;
  done = true;
  registerLiveScript(script, [AWAKEN.cine]);
  try { anime?.live?.addScript?.(script); } catch (e) { anime?.layer?.report?.(e, 'basketballunc live sfx'); }
  registerUlt('basketballunc', kit);
  return script;
}
export default script;
