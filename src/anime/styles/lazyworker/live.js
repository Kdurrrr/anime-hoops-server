// LAZY WORKER's Awakening, "EMPLOYEE OF THE MONTH", with the real player (live/index.js plays it on the athlete himself).
// The idea: THE SHIFT STARTS. The court dims to a flickering work light; he stretches, slow, arms up, a coffee mug in
// his off hand with steam curling off it. Two hi-vis bands of yellow light sweep across him; behind him a gold frame
// of light builds itself on the floor's edge - an EMPTY frame with one star (an award with no picture in it). He
// punches in: a hard stamp, the frame flares, an orange-yellow pulse runs out along the floor and paper slips flutter
// down. Reference: docs/research/bbz-styles4-lazyworker.md, request 13 s.16. No figures, no faces, no portraits: lines,
// light and a prop.
import { TAU, sat, lerp, EASE } from '../../live/kit.js';

const P = { core: '#ffffff', orange: '#f08a24', rust: '#a4511a', yellow: '#f2d23c', pale: '#fff6c8', gray: '#8d939a', slate: '#4a5058', coffee: '#6b4226', cream: '#e9d8b4', white: '#f4f4ee', gold: '#e8c25a', bright: '#f2d23c' };
const T_FLICK = 0.05, T_STRETCH = 0.35, T_BANDS = 0.9, T_FRAME = 1.2, T_PUNCH = 1.75, T_BOOM = 2.05, T_END = 2.8;
const HOLD = 'hold';

// the mug in his off hand: a small cylinder (a body, a rim line, a handle) and steam curling up from it
const mug = (g, lt, C, k) => {
  if (k <= 0.02) return;
  const x = C.hx + C.m * 0.75, y = C.hy + 0.3, z = C.hz + 3.6;
  for (let i = 0; i < 4; i++) g.lineW(x - 0.22, y, z + i * 0.1, x + 0.22, y, z + i * 0.1, i === 3 ? P.white : P.cream, 2, k);
  g.lineW(x + C.m * 0.3, y, z + 0.08, x + C.m * 0.3, y, z + 0.28, P.cream, 1, k);
  for (let s = 0; s < 3; s++) {
    const ph = lt * 1.6 + s * 0.33, u = ph % 1, sx = x - 0.12 + s * 0.12 + Math.sin(ph * TAU) * 0.15;
    g.lineW(sx, y, z + 0.45 + u * 1.2, sx + Math.sin(ph * TAU + 1) * 0.12, y, z + 0.6 + u * 1.2, P.white, 1, 0.5 * k * (1 - u));
  }
};
// the award frame of light behind him: four gold sides drawn corner to corner, a star at the top, empty inside
const frame = (g, lt, C, k, flare) => {
  const w = 2.2, z0 = C.hz + 3.2, z1 = C.hz + 7.6, x = C.hx, y = C.hy - 1.4;
  const c = [[-w, z0], [w, z0], [w, z1], [-w, z1]];
  for (let i = 0; i < 4; i++) {
    const a = c[i], b = c[(i + 1) % 4], u = EASE.out3(sat((lt - i * 0.08) / 0.3));
    g.lineW(x + a[0], y, a[1], x + lerp(a[0], b[0], u), y, lerp(a[1], b[1], u), flare ? P.pale : P.gold, 2, k);
  }
  if (lt > 0.35) g.star({ x, y, z: z1 + 0.5, r: flare ? 4 : 3, col: flare ? P.core : P.yellow, alpha: k * sat((lt - 0.35) / 0.1) });
};

export default {
  id: 'lazyworker', name: 'lazyworker.employeeOfTheMonth', dur: T_END, tail: 2.6, pal: P,
  title: { t: 2.08, d: 0.7, text: 'EMPLOYEE OF THE MONTH', scale: 2, y: 0.8, pal: [P.yellow, P.orange], bar: P.slate },

  // ---------------------------------------------------------------- the body: the slow stretch, the punch-in
  body: {
    face: [[0, 0.3], [T_STRETCH, 0.15, 'io'], [T_PUNCH - 0.1, 0.2, 'io'], [T_PUNCH, -0.1, 'snap'], [T_END, 0]],
    lift: [[0, 0], [T_END, 0]],
    crouch: [[0, 0.35], [T_STRETCH, 0.0, 'io'], [T_BANDS, -0.05, 'io'], [T_FRAME, 0.15, 'io'], [T_PUNCH, 0.4, 'snap'], [T_BOOM, 0.45], [2.5, 0.3, 'out3'], [T_END, 0.25]],
    drop: [[0, 0], [T_PUNCH, 0.12, 'snap'], [2.4, 0, 'out3']],
    lf: [[0, 0.1], [T_STRETCH, -0.15, 'io'], [T_BANDS, -0.2], [T_FRAME, 0.0, 'io'], [T_PUNCH, 0.3, 'snap'], [2.5, 0.1, 'io']],
    twist: [[0, 0], [T_STRETCH, 0.2, 'io'], [T_BANDS, -0.1, 'io'], [T_PUNCH, 0.3, 'snap'], [T_END, 0, 'io']],
    nod: [[0, 0.3], [T_STRETCH, -0.35, 'io'], [T_BANDS, -0.3], [T_FRAME, 0.1, 'io'], [T_PUNCH, 0.2, 'snap'], [2.5, 0, 'io']],
    wide: [[0, 0.2], [T_STRETCH, 0.5, 'io'], [T_FRAME, 0.4], [T_PUNCH, 0.75, 'snap'], [2.5, 0.5, 'out3'], [T_END, 0.4]],
    jit: [[0.2, 0], [T_PUNCH - 0.02, 0.01], [T_PUNCH, 0.05, HOLD], [T_BOOM, 0.06, HOLD], [T_BOOM + 0.1, 0.02], [2.5, 0.005], [T_END, 0]],
    // the strong hand: up in the stretch, down, then the punch - a short hard fist down at hip height
    hS: [[0, [0.2, 0.35, -1.6]], [T_STRETCH, [0.1, 0.3, 1.5], 'io'], [T_BANDS, [0.05, 0.35, 1.6]], [T_FRAME, [0.4, 0.4, -0.6], 'io'], [T_PUNCH - 0.08, [0.5, 0.35, 0.2], 'io'], [T_PUNCH, [0.9, 0.2, -1.0], 'snap'], [2.5, [0.6, 0.3, -1.1], 'out3'], [T_END, [0.3, 0.35, -1.5], 'io']],
    // the off hand: up in the stretch too, then the mug held at the chest
    hW: [[0, [0.2, 0.35, -1.6]], [T_STRETCH, [0.1, 0.3, 1.4], 'io'], [T_BANDS, [0.1, 0.3, 1.5]], [T_FRAME, [0.55, 0.25, -0.9], 'io'], [T_END, [0.55, 0.25, -0.9]]],
    pS: [[0, 1], [T_END, 1]], pW: [[0, 1], [T_END, 1]],
    fS: [[0, [0.05, 0.45, 0]], [T_STRETCH, [0.05, 0.6, 0], 'io'], [T_PUNCH, [0.2, 0.8, 0], 'snap'], [T_END, [0.1, 0.75, 0], 'io']],
    fW: [[0, [-0.05, 0.45, 0]], [T_STRETCH, [-0.05, 0.6, 0], 'io'], [T_PUNCH, [-0.15, 0.8, 0], 'snap'], [T_END, [-0.1, 0.75, 0], 'io']],
    fSon: [[0, 0], [0.3, 1], [T_END - 0.2, 1], [T_END, 0]], fWon: [[0, 0], [0.3, 1], [T_END - 0.2, 1], [T_END, 0]],
  },

  // ---------------------------------------------------------------- the camera: a slow push, a jolt on the punch
  lens: {
    follow: 0.65, followZ: 0.35,
    z: [[0, 1], [T_STRETCH, 1.3, 'io'], [T_FRAME, 1.55, 'io'], [T_PUNCH, 1.95, 'snap'], [T_BOOM, 1.9], [T_BOOM + 0.04, 1.5, 'snap'], [2.5, 1.35, 'out3'], [2.78, 1, 'io']],
    ox: [[0, 0], [T_FRAME, 0.02, 'io'], [2.78, 0]],
    oy: [[0, 0], [T_STRETCH, -0.04, 'io'], [T_FRAME, 0.02, 'io'], [T_BOOM + 0.04, 0.06, 'snap'], [2.78, 0]],
    roll: [[0, 0], [T_STRETCH, 0.3, 'io'], [T_FRAME, -0.2, 'io'], [T_PUNCH, 0.7, 'snap'], [T_BOOM + 0.04, -0.6, 'snap'], [2.5, 0, 'out3']],
    fz: [[0, 3.2], [T_STRETCH, 3.6, 'io'], [T_PUNCH, 3.0, 'snap'], [T_END, 3.1]],
  },
  shake: [{ t: T_PUNCH, amp: 2.2, f: 20, d: 12 }, { t: T_BOOM + 0.02, amp: 4.5, f: 13, d: 7, f2: 26, roll: 0.6 }],

  // ---------------------------------------------------------------- light: a flickering work light
  stage: {
    col: '#0a0a08',
    dark: [[0, 0], [T_FLICK, 0.5, 'snap'], [0.12, 0.2, 'snap'], [0.2, 0.6, 'snap'], [0.28, 0.35, 'snap'], [0.4, 0.75, 'out3'], [1.2, 0.85, 'io'], [T_BOOM, 0.6, HOLD], [2.4, 0.8, 'out3'], [2.62, 0.45], [2.78, 0, 'io']],
    pool: [[0, 60], [0.4, 32], [T_FRAME, 28, 'io'], [T_BOOM, 46, HOLD], [2.5, 40], [2.78, 80]],
    bars: [[0, 0], [0.2, 0.1, 'out5'], [2.6, 0.1], [2.78, 0, 'io']],
    rimCol: P.pale, rim: [[0, 0], [0.4, 0.7], [T_PUNCH, 1, HOLD], [T_BOOM, 1, HOLD], [2.5, 0.5], [2.78, 0]],
    floorCol: P.yellow, floor: [[0, 0], [T_BANDS, 0.35], [T_PUNCH, 0.6, HOLD], [T_BOOM, 1, HOLD], [2.4, 0.4], [2.78, 0]],
    floorR: [[0, 1.5], [1.2, 3.2, 'io'], [T_PUNCH, 3.8, HOLD], [T_BOOM, 8, HOLD], [2.78, 6]],
    vignCol: '#060604', vign: [[0, 0], [0.25, 0.7], [2.6, 0.7], [2.78, 0]],
  },
  aura: {
    k: [[0.3, 0], [0.9, 0.35, 'in'], [T_PUNCH, 0.7, 'snap'], [T_BOOM, 1.1, HOLD], [2.4, 0.7, 'out'], [2.76, 0, 'io']],
    h: 15, amp: 1.0, speed: 1.0, side: 3, w: 2, alpha: 0.7, cols: [P.core, P.pale, P.yellow, P.orange, P.rust, P.slate],
  },
  flash: [{ t: T_FLICK, d: 0.03, col: '#fffbe8', a: 0.18 }, { t: T_PUNCH + 0.01, d: 0.03, col: '#ffffff', a: 0.3 }, { t: T_BOOM, d: 0.05, col: '#fff7e0', a: 0.55 }],
  impact: [{ t: T_BOOM + 0.04, d: 0.1, n: 22, frames: [{ bg: P.yellow, sil: P.slate, lines: P.orange }, { bg: P.slate, sil: P.yellow, lines: P.white }] }],
  lines: [{ t: T_BOOM + 0.14, d: 0.3, col: P.pale, n: 24, inner: 0.45, a: 0.45 }],

  cues: [
    { t: T_FLICK, sfx: 'live.lazyworker.flicker', v: 0.9 },
    { t: T_STRETCH - 0.2, sfx: 'live.lazyworker.stretch', v: 0.8 },
    { t: T_BANDS, sfx: 'live.lazyworker.bands', v: 0.8 },
    { t: T_FRAME, sfx: 'live.lazyworker.frame', v: 0.8 },
    { t: T_PUNCH, sfx: 'live.lazyworker.punch', v: 1 },
    { t: T_BOOM, sfx: 'live.lazyworker.boom', v: 1 },
    { t: T_BOOM + 0.05, ghost: { col: P.yellow, tint: 0.6, life: 0.3, alpha: 0.45, add: true }, at: T_PUNCH + 0.1 },
  ],

  fx: [
    // -- a warm pool under his feet
    { t: 0.1, d: 2.65, pass: 'ground', tag: 'ground', fn: (g, lt, C) => {
      const k = sat(lt / 0.8) * (1 - sat((lt - 2.35) / 0.3)), r = lerp(0.8, 2.8, EASE.out3(sat(lt / 1.2)));
      g.pool({ x: C.x, y: C.y, r, col: P.yellow, alpha: 0.22 * k, dither: true });
      g.pool({ x: C.x, y: C.y, r: r * 0.5, col: P.slate, alpha: 0.4 * k, dither: true });
    } },
    // -- the flicker of the work light: a couple of white floor flashes in the first beats
    { t: T_FLICK, d: 0.35, pass: 'ground', tag: 'light', fn: (g, lt, C) => { const on = (lt < 0.05) || (lt > 0.15 && lt < 0.2) || (lt > 0.26 && lt < 0.3); if (on) g.pool({ x: C.x, y: C.y, r: 6, col: P.pale, alpha: 0.18, dither: true }); } },
    // -- the mug and its steam (the whole time)
    { t: 0, d: T_END, pass: 'front', tag: 'props', fn: (g, lt, C) => mug(g, lt, C, sat((lt - T_FRAME + 0.2) / 0.15) * (1 - sat((lt - T_END + 0.15) / 0.15))) },
    // -- the stretch: a long yawn of pale light rising off him
    { t: T_STRETCH - 0.1, d: 0.7, pass: 'split', tag: 'energy', fn: (g, lt, C) => g.parts({ x: C.x, y: C.y, z: [3, 6], lt, n: 10, seed: C.seed + 1, loop: 0.35, until: 0.4, shape: 'dot', r: [0.3, 1.2], speed: [0.1, 0.4], up: [1.5, 3], grav: -1, life: [0.4, 0.6], size: 1, cols: [P.pale, P.cream], split: true }) },
    // -- the hi-vis bands: two yellow stripes of light sweeping across his body, low to high
    { t: T_BANDS, d: 0.65, pass: 'front', tag: 'energy', fn: (g, lt, C) => {
      for (let i = 0; i < 2; i++) {
        const u = sat((lt - i * 0.12) / 0.45), z = C.hz + lerp(1.5, 5.5, EASE.io(u)) + i * 0.6, k = Math.sin(Math.PI * u);
        g.lineW(C.hx - 1.1, C.hy + 0.2, z, C.hx + 1.1, C.hy + 0.2, z, P.yellow, 2, 0.85 * k);
        g.lineW(C.hx - 0.9, C.hy + 0.2, z + 0.12, C.hx + 0.9, C.hy + 0.2, z + 0.12, P.core, 1, 0.7 * k);
      }
    } },
    // -- the award frame of light behind him (1.2 - 2.6), flaring at the punch-in
    { t: T_FRAME, d: 1.4, pass: 'back', tag: 'props', fn: (g, lt, C) => { const at = lt + T_FRAME; frame(g, lt, C, 0.9 * (1 - sat((at - 2.4) / 0.2)), at > T_PUNCH && at < T_PUNCH + 0.4); } },
    // -- the gather into him before the punch
    { t: T_FRAME + 0.1, d: T_PUNCH - T_FRAME - 0.1, pass: 'split', tag: 'energy', fn: (g, lt, C) => g.gather({ x: C.x, y: C.y, z: 1.4, lt, n: 18, seed: C.seed + 2, loop: 0.3, until: 0.25, dur: [0.2, 0.3], r: [3.5, 6], z0: [0.05, 0.5], swirl: 0.15, pow: 2, len: 0.1, cols: [P.core, P.pale, P.yellow], split: true }) },
    // -- the punch: a hard square stamp of light on the floor at his fist
    { t: T_PUNCH, d: 0.45, pass: 'ground', tag: 'waves', fn: (g, lt, C) => { const k = 1 - sat(lt / 0.45); g.poly({ x: C.x + C.m * 0.9, y: C.y + 0.2, z: 0.05, r: 0.9 + lt, sq: 0.62, n: 4, rot: TAU / 8, col: P.yellow, alpha: 0.8 * k, w: 1 }); g.glint({ x: C.hx + C.m * 0.9, y: C.hy, z: C.hz + 2.4, lt, dur: 0.25, r: 5, col: P.core, glow: P.yellow }); } },
    // -- THE PULSE: orange-yellow along the floor, a dashed gray one behind
    { t: T_BOOM, d: 0.5, pass: 'split', tag: 'waves', fn: (g, lt, C) => g.wave({ x: C.x, y: C.y, lt, dur: 0.45, r0: 0.6, r1: 12, w0: 4, cols: [P.core, P.pale, P.yellow, P.orange], split: true, glow: P.yellow, glowA: 0.45 }) },
    { t: T_BOOM + 0.07, d: 0.55, pass: 'split', tag: 'waves', fn: (g, lt, C) => g.wave({ x: C.x, y: C.y, lt, dur: 0.5, r0: 0.6, r1: 13, w0: 2, cols: [P.gray, P.slate, P.rust], kind: 'dash', n: 26, frac: 0.5, rot: lt * 1.2, split: true }) },
    { t: T_BOOM, d: 0.5, pass: 'front', tag: 'light', fn: (g, lt, C) => { const k = 1 - sat(lt / 0.5); g.glow(C.x, C.y, 0.5, 50 * (0.5 + 0.5 * k), P.yellow, 0.5 * k, 0.8, 4); g.glow(C.x, C.y, 0.4, 16 * k + 3, P.core, k, 0.8); } },
    // -- paper slips fluttering down after the pulse
    { t: T_BOOM, d: 0.75, pass: 'split', tag: 'sparks', fn: (g, lt, C) => g.parts({ x: C.x, y: C.y, z: [5, 9], lt, n: 18, seed: C.seed + 4, shape: 'card', r: [0.5, 4], speed: [1, 4], up: [0, 1.5], grav: 5, drag: 3, ysq: 0.62, life: [0.5, 0.75], size: 2, spin: 6, cols: [P.white, P.cream, P.pale], split: true }) },
  ],

  sounds: {
    // the work light: a fluorescent buzz that stutters
    'live.lazyworker.flicker': (s) => { for (let i = 0; i < 3; i++) s.osc('sawtooth', 120, 120, 0.06, { gain: 0.05, lp: 1400, at: i * 0.11 }); s.osc('sawtooth', 120, 120, 0.5, { gain: 0.03, lp: 1200, at: 0.36, attack: 0.05 }); return 0.9; },
    // the stretch: a long low sigh of filtered noise and a joint's soft pop
    'live.lazyworker.stretch': (s) => { s.noise(0.7, { type: 'lowpass', f0: 700, f1: 300, gain: 0.07, attack: 0.25 }); s.osc('sine', 600, 420, 0.04, { gain: 0.06, at: 0.55 }); return 0.75; },
    // the bands: two bright zips
    'live.lazyworker.bands': (s) => { s.sweep(800, 3000, 0.18, { gain: 0.07, q: 2 }); s.sweep(900, 3400, 0.18, { gain: 0.06, q: 2, at: 0.12 }); return 0.35; },
    // the frame: a rising little two-note chime
    'live.lazyworker.frame': (s) => { s.bell(1046, 0.4, { gain: 0.04, index: 0.7, ratio: 2 }); s.bell(1568, 0.5, { gain: 0.04, index: 0.7, ratio: 2, at: 0.18 }); return 0.7; },
    // the punch-in: the time clock's clunk and its bell
    'live.lazyworker.punch': (s) => { s.noise(0.04, { type: 'bandpass', f0: 1200, q: 2, gain: 0.45, attack: 0.0008 }); s.osc('sine', 140, 70, 0.2, { gain: 0.4, attack: 0.002 }); s.bell(2093, 0.4, { gain: 0.05, index: 1, ratio: 2, at: 0.05 }); return 0.45; },
    // the pulse: a deep blast and a bright major third
    'live.lazyworker.boom': (s) => {
      s.noise(0.04, { type: 'highpass', f0: 2400, gain: 0.45, attack: 0.0005 });
      s.osc('sine', 90, 30, 0.8, { gain: 0.75, attack: 0.003 });
      s.noise(0.8, { type: 'lowpass', f0: 500, f1: 200, gain: 0.18, attack: 0.01 });
      s.bell(1319, 0.8, { gain: 0.04, index: 0.8, ratio: 2, at: 0.06 });
      return 1.0;
    },
  },
};
