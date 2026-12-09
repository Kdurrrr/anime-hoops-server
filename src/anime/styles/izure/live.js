// IZURE's Awakening, "SPEED DEMON", as a live cinematic with the real player, and his live ultimate overlay (Try
// Harder). Pure data + draw functions, registered by registerLive(anime) from the Style's install() - the page only.
// Nothing in src/anime/live is edited. Presentation only: no body, ball or score is touched.
//
// The request's timeline (request 11 §15), tuned to the showcase's blue / violet lightning with yellow sparks
// (observed 3yoPvg6NclI 4:03-4:12): a low dribble between the hands with two afterimages; then the extremely fast
// segments - afterimages of the real player left at five places round him, thin jagged violet lines connecting the
// route; a dead stop, the energy drawn in; a sharp white-blue impact, violet rings, the afterimages collapse into him.
import { registerLiveScript } from '../../live/scripts/index.js';
import { registerUlt } from '../../live/ult.js';
import { sat } from '../../live/kit.js';
import { AWAKEN } from './config.js';

const P = { core: '#FFFFFF', hot: '#EEF4FF', mid: '#2E9BFF', cyan: '#5FF0FF', violet: '#9A5CFF', deep: '#24206A', dark: '#14123A', ink: '#0A0A24', bright: '#2E9BFF', spark: '#FFE45C' };
const DUR = AWAKEN.hold;                      // 2.3
const T_DRIB = 0.25, T_SEG = 0.65, T_STOP = 1.2, T_HIT = 1.55, T_TITLE = 1.6;
const FLOOR = 0.4;
// the route's stops (stage feet: x right, y toward the camera) and when each afterimage is stamped
const ROUTE = [[-3.2, 0.6], [2.8, -1.2], [-1.6, -2.6], [3.4, 1.4], [-2.6, 2.2]];
const TS = ROUTE.map((_, i) => T_SEG + i * 0.11);
const BOLT = [P.core, P.cyan, P.violet];
const BALL = [
  [0, [0.5, 0.7, 2.3, 1]], [T_DRIB, [0.5, 0.7, 2.3, 1]], [T_DRIB + 0.1, [0.55, 0, FLOOR, 0], 'in'], [T_DRIB + 0.2, [0.5, -0.7, 2.2, 1], 'out'],
  [T_DRIB + 0.3, [0.55, 0, FLOOR, 0], 'in'], [T_SEG, [0.5, 0.7, 2.2, 1], 'out'],
  ...TS.map((t, i) => [t + 0.05, [0.55, i % 2 ? -0.6 : 0.6, i % 2 ? 1.4 : 2.0, 1], 'io']),
  [T_STOP, [0.6, 0.1, 3.0, 1], 'snap'], [T_HIT, [0.62, 0.1, 3.1, 1]], [DUR, [0.55, 0.6, 2.4, 1], 'io'],
];

const script = {
  id: 'izure', name: AWAKEN.cine, dur: DUR, tail: 1.8, pal: P,
  title: { t: T_TITLE, d: 0.65, text: AWAKEN.name, scale: 2, y: 0.8, pal: ['#ffffff', P.violet], bar: P.deep },
  body: {
    face: [[0, 0.1], ...TS.map((t, i) => [t, i % 2 ? -0.4 : 0.4, 'snap']), [T_STOP, 0, 'snap'], [DUR, 0.05, 'io']],
    crouch: [[0, 0.4], [T_DRIB, 0.7, 'io'], [T_SEG, 0.75], [T_STOP, 0.85, 'snap'], [T_HIT, 0.5, 'snap'], [DUR, 0.45, 'io']],
    lf: [[0, 0.1], [T_SEG, 0.3, 'io'], [T_STOP, 0.05, 'snap'], [T_HIT, 0.2, 'snap'], [DUR, 0.1, 'io']],
    lr: [[0, 0], ...TS.map((t, i) => [t, i % 2 ? -0.18 : 0.18, 'snap']), [T_STOP, 0, 'snap']],
    wide: [[0, 0.3], [T_DRIB, 0.45, 'io'], [T_STOP, 0.5], [T_HIT, 0.35, 'snap'], [DUR, 0.3, 'io']],
    nod: [[0, 0.1], [T_STOP, -0.1, 'io'], [T_HIT, 0.15, 'snap'], [DUR, 0.05]],
    hW: [[0, [0.8, 0.3, -0.6]], [T_STOP, [0.55, 0.3, -0.3], 'snap'], [DUR, [0.7, 0.3, -0.5]]],
    pW: [[0, 1]],
    ball: BALL, ballOn: [[0, 1]],
    fn: (Pm, p, T) => { const k = sat((T - T_STOP) / 0.05) * (1 - sat((T - T_HIT) / 0.05)); Pm.lr += Math.sin(T * 40) * 0.01 * k; },
  },
  lens: {
    follow: 0.7,
    z: [[0, 1], [0.25, 1.3, 'io'], [T_SEG, 1.35], [T_STOP, 1.6, 'io'], [T_HIT, 1.75, 'snap'], [1.9, 1.4, 'out3'], [DUR - 0.05, 1, 'io']],
    ox: [[0, 0]], oy: [[0, 0]],
    roll: [[0, 0], [T_HIT, 0.8, 'snap'], [1.9, 0, 'out3']],
    fz: [[0, 2.4], [T_STOP, 3.0, 'io'], [DUR, 2.8]],
  },
  shake: [{ t: T_HIT, amp: 2, f: 20, d: 9 }],
  stage: {
    col: '#06061a',
    dark: [[0, 0], [0.25, 0.6, 'io'], [T_STOP, 0.88, 'io'], [T_HIT, 0.85], [1.9, 0.6], [DUR - 0.05, 0, 'io']],
    pool: [[0, 70], [0.25, 46, 'io'], [T_STOP, 26, 'io'], [T_HIT, 44, 'snap'], [2.0, 60], [DUR - 0.05, 80]],
    bars: [[0, 0], [0.25, 0.1, 'io'], [2.0, 0.1], [DUR - 0.05, 0, 'io']],
    rimCol: P.violet, rim: [[0, 0], [0.25, 0.5], [T_STOP, 0.8, 'io'], [T_HIT, 1, 'snap'], [2.0, 0.5], [DUR - 0.05, 0]],
    floorCol: P.mid, floor: [[0, 0], [T_STOP, 0.2], [T_HIT, 0.55, 'snap'], [2.0, 0.2], [DUR, 0]],
    floorR: [[0, 2.5], [T_HIT, 4, 'snap'], [DUR, 3]],
    vignCol: '#040412', vign: [[0, 0], [0.25, 0.6], [2.0, 0.6], [DUR - 0.05, 0]],
  },
  aura: {
    k: [[0, 0.1], [T_SEG, 0.3, 'io'], [T_STOP, 0.6, 'io'], [T_HIT, 0.9, 'snap'], [2.0, 0.5], [DUR - 0.04, 0, 'io']],
    h: 10, amp: 1.6, speed: 2.4, side: 2, w: 1, alpha: 0.75, cols: [P.core, P.cyan, P.mid, P.violet],
  },
  flash: [{ t: T_HIT, d: 0.05, col: '#E8F0FF', a: 0.25 }],
  lines: [{ t: T_HIT, d: 0.2, col: P.violet, n: 16, inner: 0.45, a: 0.65 }],
  cues: [
    { t: 0.0, sfx: 'live.izure.hum', v: 0.8 },
    { t: T_DRIB + 0.1, sfx: 'live.izure.tick', v: 0.6 }, { t: T_DRIB + 0.3, sfx: 'live.izure.tick', v: 0.7 },
    { t: T_DRIB + 0.12, ghost: { col: P.mid, tint: 0.6, life: 0.35, alpha: 0.6, dx: -1.4, dy: 0 }, at: T_DRIB + 0.1 },
    { t: T_DRIB + 0.3, ghost: { col: P.violet, tint: 0.6, life: 0.35, alpha: 0.6, dx: 1.4, dy: 0 }, at: T_DRIB + 0.28 },
    // the segments: an afterimage left at each stop, held until the collapse
    ...TS.map((t, i) => ({ t, ghost: { col: i % 2 ? P.violet : P.mid, tint: 0.5, life: T_HIT - t + 0.12, hold: T_HIT - t, alpha: 0.85, dx: ROUTE[i][0], dy: ROUTE[i][1] }, at: t - 0.02 })),
    ...TS.map((t) => ({ t, sfx: 'live.izure.tick', v: 0.8 })),
    { t: T_STOP, sfx: 'live.izure.draw', v: 0.8 },
    { t: T_HIT, sfx: 'live.izure.hit', v: 1 },
    { t: T_TITLE, sfx: 'live.izure.title', v: 0.9 },
  ],
  fx: [
    // -- thin neon at the start, a floor tick per hand change
    { t: 0, d: 0.3, pass: 'ground', tag: 'waves', fn: (g, lt, C) => g.wave({ x: C.x, y: C.y, lt, dur: 0.28, r0: 0.3, r1: 1.6, w0: 1, w1: 1, ease: 'out3', cols: [P.core, P.cyan, P.deep] }) },
    // -- the route: thin jagged violet lines from each stop to the next (and the first from him)
    ...TS.map((t, i) => ({ t, d: T_HIT - t, pass: 'front', tag: 'lightning', fn: (g, lt, C) => {
      const a = i ? ROUTE[i - 1] : [0, 0], b = ROUTE[i];
      g.bolt({ x0: C.x + a[0], y0: C.y + a[1], z0: 1.4, x1: C.x + b[0], y1: C.y + b[1], z1: 1.4, seed: C.seed + 10 + i, regen: 0.05, disp: 0.14, depth: 4, branches: 1, w: 1, cols: BOLT, alpha: (lt < 0.08 ? 1 : 0.55) * (1 - sat((lt - (T_HIT - t) + 0.12) / 0.12)) });
    } })),
    ...TS.map((t, i) => ({ t, d: 0.25, pass: 'ground', tag: 'waves', fn: (g, lt, C) => g.wave({ x: C.x + ROUTE[i][0], y: C.y + ROUTE[i][1], lt, dur: 0.22, r0: 0.2, r1: 1.1, w0: 1, w1: 1, ease: 'out3', cols: [P.core, P.cyan, P.mid] }) })),
    // -- the stop: the energy drawn in (sparks pulled to him), a dashed ring closing
    { t: T_STOP, d: T_HIT - T_STOP, pass: 'ground', tag: 'ground', fn: (g, lt, C) => { const u = sat(lt / (T_HIT - T_STOP)); g.ring({ x: C.x, y: C.y, r: 3.2 - 2.2 * u, w: 1, col: u > 0.8 ? P.core : P.violet, alpha: 0.4 + 0.5 * u, kind: 'dash', n: 14, frac: 0.5, rot: lt * 3 }); } },
    // -- the hit: one white-blue ring, violet rings after it, yellow sparks, the afterimages collapse (their hold ends)
    { t: T_HIT, d: 0.4, pass: 'split', tag: 'waves', fn: (g, lt, C) => g.wave({ x: C.x, y: C.y, lt, dur: 0.36, r0: 0.4, r1: 4.6, w0: 2, w1: 1, ease: 'out3', cols: [P.core, P.hot, P.cyan, P.mid], split: true, glow: P.cyan, glowA: 0.2 }) },
    { t: T_HIT + 0.06, d: 0.45, pass: 'split', tag: 'waves', fn: (g, lt, C) => g.wave({ x: C.x, y: C.y, lt, dur: 0.4, r0: 0.3, r1: 3.4, w0: 1, w1: 1, ease: 'out3', kind: 'jagged', jag: 0.4, cols: [P.violet, P.deep], split: true }) },
    { t: T_HIT + 0.14, d: 0.45, pass: 'split', tag: 'waves', fn: (g, lt, C) => g.wave({ x: C.x, y: C.y, lt, dur: 0.4, r0: 0.3, r1: 2.6, w0: 1, w1: 1, ease: 'out3', kind: 'jagged', jag: 0.4, cols: [P.violet, P.deep], split: true }) },
    { t: T_HIT, d: 0.6, pass: 'split', tag: 'sparks', fn: (g, lt, C) => g.parts({ x: C.x, y: C.y, z: [0.3, 1.6], lt, n: 18, seed: C.seed + 2, shape: 'streak', r: [0.3, 0.9], speed: [5, 10], up: [1, 3], drag: 3, grav: 6, life: [0.25, 0.45], size: [1, 1], cols: [P.core, P.spark, P.cyan], core: P.core, split: true }) },
    { t: T_HIT, d: 0.2, pass: 'front', tag: 'light', fn: (g, lt, C) => g.glint({ x: C.hx, y: C.hy, z: 3.2, lt, dur: 0.2, r: 6, col: P.core, glow: P.cyan }) },
    { t: T_HIT, d: DUR - T_HIT + 1.8, pass: 'ground', tag: 'ground', fn: (g, lt, C) => g.ring({ x: C.x, y: C.y, r: 1.1, w: 1, col: P.cyan, alpha: 0.6 * (1 - sat((lt - 1.0) / 1.4)), kind: 'dash', n: 12, frac: 0.5, rot: lt * 1.2 }) },
  ],
  sounds: {
    'live.izure.hum': (s) => { s.osc('sawtooth', 110, 116, 0.9, { gain: 0.025, lp: 900, attack: 0.2 }); return 0.9; },
    'live.izure.tick': (s) => { s.osc('square', 2800, 3600, 0.03, { gain: 0.02, lp: 6000 }); s.noise(0.02, { type: 'bandpass', f0: 5200, q: 2, gain: 0.07, attack: 0.0005 }); return 0.05; },
    'live.izure.draw': (s) => { s.sweep(4000, 900, 0.3, { gain: 0.05, q: 2 }); return 0.32; },
    'live.izure.hit': (s) => { s.osc('sine', 95, 40, 0.4, { gain: 0.3 }); s.noise(0.05, { type: 'highpass', f0: 2600, gain: 0.22, attack: 0.0004 }); s.osc('sawtooth', 1200, 300, 0.2, { gain: 0.025, lp: 3000 }); return 0.45; },
    'live.izure.title': (s) => { s.bell(1175, 0.4, { gain: 0.035, index: 1.2 }); s.osc('sine', 82, 41, 0.4, { gain: 0.2 }); return 0.45; },
  },
};

const it = (t, d, pass, fn, tag) => ({ t, d, pass, fn, tag });
const wave = (t, dur, o) => it(t, dur, 'ground', (g, lt, C, b) => g.wave({ x: b.x, y: b.y, lt, dur, seed: b.seed + (o.sd || 0), ...o }), 'waves');
const parts = (t, d, o) => it(t, d, 'split', (g, lt, C, b) => g.parts({ x: b.x, y: b.y, lt, split: true, ...o, seed: b.seed + (o.sd || 0), z: Array.isArray(o.z) ? [o.z[0] + b.z, o.z[1] + b.z] : (o.z ?? 0) + b.z }), 'sparks');
const glint = (t, dur, o) => it(t, dur, 'front', (g, lt, C, b) => g.glint({ x: b.x, y: b.y, z: b.z + (o.z ?? 3.6), lt, dur, r: o.r ?? 5, col: o.col, glow: o.glow }), 'light');
function kit(P2) {
  return {
    stage: { dark: 0.35, pool: 48, rim: 0.5, rimCol: P2.mid, floor: 0.2, floorCol: P2.mid },
    trail: { col: P2.mid, tint: 0.55, life: 0.18, alpha: 0.5 },
    fx: [],
    start: () => [wave(0, 0.3, { r0: 0.3, r1: 2.2, w0: 1, w1: 1, cols: [P2.core, P2.mid] }), glint(0, 0.16, { col: P2.core, glow: P2.mid, r: 4 })],
    step: () => [parts(0, 0.3, { n: 5, z: [0.3, 1.4], shape: 'streak', r: [0.2, 0.6], speed: [3, 6], up: [0.5, 1.5], drag: 3, life: [0.15, 0.28], cols: [P2.core, P2.mid] })],
    hit: () => [wave(0, 0.26, { r0: 0.3, r1: 2.4, w0: 1, w1: 1, cols: [P2.core, P2.mid] })],
    finish: () => [
      wave(0, 0.4, { r0: 0.4, r1: 4.4, w0: 2, w1: 1, cols: [P2.core, P2.hot, P2.mid], glow: P2.mid }),
      parts(0, 0.7, { n: 16, z: [0.3, 2], shape: 'streak', speed: [4, 9], up: [1, 4], drag: 3, grav: 6, life: [0.25, 0.45], size: [1, 1], cols: [P2.core, P2.hot, P2.mid], core: P2.core }),
      glint(0, 0.22, { col: P2.core, glow: P2.mid, r: 6 }),
    ],
  };
}

let done = false;
export function registerLive(anime) {
  if (done) return script;
  done = true;
  registerLiveScript(script, [AWAKEN.cine]);
  try { anime?.live?.addScript?.(script); } catch (e) { anime?.layer?.report?.(e, 'izure live sfx'); }
  registerUlt('izure', kit);
  return script;
}
export default script;
