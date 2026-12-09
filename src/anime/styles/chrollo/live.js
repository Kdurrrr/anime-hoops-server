// CHROLLO's Awakening, "CREATOR", as a live cinematic with the real player, and his live ultimate overlay. Pure data +
// draw functions, registered by registerLive(anime) from the Style's install() - the page only. Nothing in
// src/anime/live is edited. Presentation only: no body, ball or score is touched (he awakens without the ball).
//
// The request's timeline (request 11 §19), adapted: the camera slowly closes in and the court goes dark; thin crimson
// lines draw themselves across the floor toward him; he raises his hands; dark energy circles his body and the drifting
// motes slow; a crimson pressure pulse; a hold; a decisive gesture (the strong hand cuts across); a short spatial
// distortion; black-red energy erupts; the camera restores. Observed (the reference cutscene: smoke, a starfield, a
// violet-pink nebula, a book) is kept to colour only. No villain, no face, no illustrated character: the real player
// carries it.
import { registerLiveScript } from '../../live/scripts/index.js';
import { registerUlt } from '../../live/ult.js';
import { sat } from '../../live/kit.js';
import { AWAKEN, PALETTE as K } from './config.js';

const P = { core: '#FFE6EA', hot: '#FFFFFF', mid: K.main, deep: K.burgundy, gold: K.red, ink: K.ink, dark: '#1A0810', bright: K.red, violet: K.violet };
const DUR = AWAKEN.hold;                      // 3.2
const T_IN = 0.25, T_LINES = 0.55, T_RAISE = 1.0, T_CIRCLE = 1.2, T_PULSE = 1.85, T_GEST = 2.35, T_ERUPT = 2.42, T_TITLE = 1.6;

// a thin pixel line on the floor plane from (x0, y0) to (x1, y1), drawn up to fraction k
function floorLine(g, x0, y0, x1, y1, k, col, a) {
  if (k <= 0 || a <= 0) return;
  const c = g.c, n = Math.max(2, Math.round(Math.hypot(x1 - x0, y1 - y0) * g.PPF * 0.6));
  c.globalAlpha = a; c.fillStyle = col;
  for (let i = 0; i <= n * k; i++) { const u = i / n; c.fillRect(Math.round(g.X(x0 + (x1 - x0) * u)), Math.round(g.Y(y0 + (y1 - y0) * u, 0.02)), 1, 1); }
  c.globalAlpha = 1;
}
// seeded unit values (no Math.random: the same cinematic every time)
const h01 = (s) => { const x = Math.sin(s * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); };

const script = {
  id: 'chrollo', name: AWAKEN.cine, dur: DUR, tail: 1.6, pal: P,
  title: { t: T_TITLE, d: 0.6, text: AWAKEN.name, scale: 2, y: 0.22, pal: ['#ffffff', P.mid], bar: P.ink },
  body: {
    face: [[0, 0.1], [T_RAISE, 0.1], [T_GEST, 0.4, 'snap'], [DUR, 0.1, 'io']],
    // upright and calm; a slight lean at the gesture
    crouch: [[0, 0.1], [T_RAISE, 0.05, 'io'], [T_GEST - 0.05, 0.05], [T_GEST, 0.3, 'snap'], [DUR, 0.12, 'io']],
    lf: [[0, 0], [T_GEST, 0.18, 'snap'], [DUR, 0, 'io']],
    lr: [[0, 0], [T_GEST, -0.1, 'snap'], [DUR, 0, 'io']],
    nod: [[0, 0.1], [T_RAISE, -0.15, 'io'], [T_PULSE, -0.2], [T_GEST, 0.15, 'snap'], [DUR, 0, 'io']],
    wide: [[0, 0.3], [T_RAISE + 0.3, 0.6, 'io'], [T_GEST, 0.4, 'snap'], [DUR, 0.35, 'io']],
    // the hands rise open, hold over the shoulders; at the gesture the strong hand cuts across in front
    hS: [[0, [0.35, 0.4, -0.9]], [T_RAISE, [0.45, 0.55, 1.2], 'io'], [T_GEST - 0.06, [0.5, 0.6, 1.4]], [T_GEST, [0.9, -0.3, 0.6], 'snap'], [DUR, [0.4, 0.45, -0.8], 'io']],
    hW: [[0, [0.35, 0.45, -0.9]], [T_RAISE, [0.45, 0.55, 1.2], 'io'], [T_GEST, [0.3, 0.6, 0.2], 'io'], [DUR, [0.35, 0.45, -0.9], 'io']],
    pS: [[0, 2]], pW: [[0, 2]],
    ballOn: [[0, 0]],
  },
  lens: {
    follow: 0.75,
    z: [[0, 1], [T_IN, 1.2, 'io'], [T_RAISE, 1.35, 'io'], [T_PULSE, 1.55, 'io'], [T_GEST - 0.05, 1.7, 'io'], [T_ERUPT, 1.45, 'snap'], [T_ERUPT + 0.5, 1.35, 'out3'], [DUR - 0.05, 1, 'io']],
    ox: [[0, 0]], oy: [[0, 0], [T_PULSE, -0.03, 'io'], [T_ERUPT, 0, 'snap']],
    roll: [[0, 0], [T_GEST, 0.8, 'snap'], [T_ERUPT + 0.3, 0, 'io']],
    fz: [[0, 3.0], [T_PULSE, 3.6, 'io'], [T_ERUPT, 3.0, 'snap'], [DUR, 3.0]],
  },
  shake: [{ t: T_PULSE, amp: 0.4, f: 10, d: 8 }, { t: T_ERUPT, amp: 1.2, f: 12, d: 5 }],
  stage: {
    col: '#0A0306',
    dark: [[0, 0], [T_IN, 0.5, 'io'], [T_PULSE, 0.75, 'io'], [T_GEST, 0.9, 'io'], [T_ERUPT, 0.45], [DUR - 0.05, 0, 'io']],
    pool: [[0, 70], [T_IN, 50, 'io'], [T_PULSE, 36, 'io'], [T_GEST, 28, 'io'], [T_ERUPT, 64, 'snap'], [DUR - 0.05, 80]],
    bars: [[0, 0], [T_IN, 0.12, 'io'], [2.9, 0.12], [DUR - 0.05, 0, 'io']],
    rimCol: P.mid, rim: [[0, 0], [T_CIRCLE, 0.35], [T_ERUPT, 1, 'snap'], [2.9, 0.4], [DUR - 0.05, 0]],
    floorCol: P.mid, floor: [[0, 0], [T_LINES, 0.1], [T_GEST, 0.25], [T_ERUPT, 0.7, 'snap'], [2.9, 0.3], [DUR, 0]],
    floorR: [[0, 2], [T_GEST, 2.4, 'io'], [T_ERUPT, 6, 'snap'], [DUR, 4.5]],
    vignCol: '#0C0206', vign: [[0, 0], [T_IN, 0.55], [2.9, 0.55], [DUR - 0.05, 0]],
    mono: [[0, 0], [T_CIRCLE, 0.3, 'io'], [T_GEST, 0.55, 'io'], [T_ERUPT, 0, 'snap']],
  },
  aura: {
    k: [[0, 0], [T_CIRCLE, 0.25, 'io'], [T_GEST, 0.6, 'io'], [T_ERUPT, 1.2, 'snap'], [2.9, 0.7], [DUR - 0.04, 0, 'io']],
    h: 9, amp: 1.2, speed: 0.8, side: 1, w: 1, alpha: 0.75, cols: [P.core, P.mid, P.deep, P.ink],
  },
  lines: [{ t: T_PULSE, d: T_GEST - T_PULSE, col: P.deep, n: 12, inner: 0.5, a: 0.25 }, { t: T_ERUPT, d: 0.16, col: P.mid, n: 22, inner: 0.35, a: 0.6 }],
  cues: [
    { t: 0.0, sfx: 'live.chrollo.drone', v: 0.7 },
    { t: T_LINES, sfx: 'live.chrollo.scratch', v: 0.6 },
    { t: T_PULSE, sfx: 'live.chrollo.pulse', v: 0.8 },
    { t: T_GEST, sfx: 'live.chrollo.cut', v: 0.9 },
    { t: T_ERUPT, sfx: 'live.chrollo.erupt', v: 1 },
  ],
  fx: [
    // -- thin crimson lines drawing themselves across the floor toward him (seeded)
    { t: T_LINES, d: T_ERUPT - T_LINES, pass: 'ground', tag: 'ground', fn: (g, lt, C) => {
      for (let i = 0; i < 9; i++) {
        const a = h01(C.seed + i) * Math.PI * 2, R = 7 + h01(C.seed + i * 7) * 6, x0 = C.x + Math.cos(a) * R, y0 = C.y + Math.sin(a) * R * 0.8;
        const k = sat((lt - i * 0.06) / 0.5), x1 = C.x + Math.cos(a) * 1.2, y1 = C.y + Math.sin(a) * 1.0;
        floorLine(g, x0, y0, x1, y1, k, i % 3 ? P.mid : P.core, 0.55 * (1 - sat((lt - (T_GEST - T_LINES)) / 0.2)));
      }
    } },
    // -- dark energy circling the body (a slow orbit of dark motes, slowing as it builds)
    { t: T_CIRCLE, d: T_ERUPT - T_CIRCLE, pass: 'front', tag: 'energy', fn: (g, lt, C) => {
      const c = g.c, n = 14, sp = 3.2 * (1 - 0.6 * sat(lt / 1.0));
      for (let i = 0; i < n; i++) {
        const u = lt * sp + (i / n) * Math.PI * 2, r = 1.1 + 0.15 * Math.sin(i * 1.7), z = 1.2 + (i % 5) * 0.55;
        c.globalAlpha = 0.8 * sat(lt / 0.2); c.fillStyle = i % 4 ? P.ink : P.mid;
        c.fillRect(Math.round(g.X(C.hx + Math.cos(u) * r)), Math.round(g.Y(C.hy + Math.sin(u) * r * 0.5, z)), 2, 1);
      }
      c.globalAlpha = 1;
    } },
    { t: T_CIRCLE, d: T_ERUPT - T_CIRCLE, pass: 'back', tag: 'mist', fn: (g, lt, C) => g.mist({ x: C.hx, y: C.hy, lt, n: 6, seed: C.seed + 3, r: [1.4, 2.6], z: [0.3, 4], w: [10, 22], cols: [P.ink, P.deep, P.violet], alpha: 0.4 * sat(lt / 0.3), swirl: 0.8, pull: 1 - 0.4 * sat(lt / 0.6) }) },
    // -- the crimson pressure pulse
    { t: T_PULSE, d: 0.5, pass: 'ground', tag: 'waves', fn: (g, lt, C) => g.wave({ x: C.x, y: C.y, lt, dur: 0.45, r0: 0.5, r1: 7, w0: 2, w1: 1, ease: 'out3', cols: [P.mid, P.deep] }) },
    // -- the gesture: a thin white-red cut across in front of him
    { t: T_GEST, d: 0.2, pass: 'front', tag: 'light', fn: (g, lt, C) => {
      const c = g.c, k = sat(lt / 0.07), f = 1 - sat((lt - 0.08) / 0.12), m = C.m || 1;
      c.globalAlpha = f;
      for (let i = 0; i < 26 * k; i++) { const u = i / 26; c.fillStyle = i % 5 ? P.mid : P.core; c.fillRect(Math.round(g.X(C.hx + m * (-1.4 + u * 2.8))), Math.round(g.Y(C.hy - 0.3, 3.6 - u * 1.4)), 1, 1); }
      c.globalAlpha = 1;
    } },
    // -- the eruption: a white-red flash, black-red waves, torn particles, a cracked floor
    { t: T_ERUPT, d: 0.18, pass: 'front', tag: 'light', fn: (g, lt, C) => g.glint({ x: C.hx, y: C.hy, z: 3, lt, dur: 0.16, r: 8, col: P.core, glow: P.mid }) },
    { t: T_ERUPT, d: 0.6, pass: 'split', tag: 'waves', fn: (g, lt, C) => g.wave({ x: C.x, y: C.y, lt, dur: 0.55, r0: 0.6, r1: 13, w0: 3, w1: 1, ease: 'out3', cols: [P.core, P.mid, P.deep], split: true, glow: P.mid, glowA: 0.22 }) },
    { t: T_ERUPT + 0.08, d: 0.7, pass: 'ground', tag: 'waves', fn: (g, lt, C) => g.wave({ x: C.x, y: C.y, lt, dur: 0.62, r0: 0.4, r1: 9, w0: 2, w1: 1, ease: 'out3', cols: [P.ink, P.deep] }) },
    { t: T_ERUPT, d: 1.8, pass: 'ground', tag: 'ground', fn: (g, lt, C) => g.fracture({ x: C.x, y: C.y, lt, dur: 0.18, r: 4.4, n: 7, seed: C.seed + 9, cols: [P.core, P.mid, P.ink], life: 1.8 }) },
    { t: T_ERUPT, d: 0.9, pass: 'split', tag: 'sparks', fn: (g, lt, C) => g.parts({ x: C.hx, y: C.hy, z: [1, 4], lt, n: 22, seed: C.seed + 7, shape: 'streak', speed: [6, 14], up: [1, 6], grav: 8, drag: 3, life: [0.25, 0.45], len: 0.04, size: [1, 1], cols: [P.core, P.mid, P.gold], core: P.core, split: true }) },
    { t: T_ERUPT, d: DUR - T_ERUPT + 1.4, pass: 'split', tag: 'debris', fn: (g, lt, C) => g.parts({ x: C.x, y: C.y, z: [0, 0.3], lt, n: 14, seed: C.seed + 6, shape: 'shard', r: [1.5, 4.5], speed: [0.3, 1], up: [0.8, 1.8], grav: -0.2, drag: 0.8, life: [1.0, 1.6], size: [1, 2], cols: [P.ink, P.deep, P.mid], split: true }) },
    // -- after: a dark crimson pool and a thin turning dashed ring under him
    { t: T_ERUPT + 0.1, d: DUR - T_ERUPT + 1.4, pass: 'ground', tag: 'ground', fn: (g, lt, C) => g.pool({ x: C.x, y: C.y, r: 2.4, col: P.deep, alpha: 0.32 * (1 - sat((lt - 0.8) / 1.2)), dither: true }) },
    { t: T_ERUPT + 0.2, d: DUR - T_ERUPT + 1.4, pass: 'ground', tag: 'ground', fn: (g, lt, C) => g.ring({ x: C.x, y: C.y, r: 1.2, w: 1, col: P.mid, alpha: 0.6 * (1 - sat((lt - 0.8) / 1.2)), kind: 'dash', n: 14, frac: 0.5, rot: -lt * 0.9 }) },
  ],
  sounds: {
    'live.chrollo.drone': (s) => { s.osc('sawtooth', 55, 50, 2.2, { gain: 0.03, lp: 300, attack: 0.4 }); s.osc('sine', 110, 98, 2.2, { gain: 0.02, attack: 0.5 }); return 2.2; },
    'live.chrollo.scratch': (s) => { s.noise(0.6, { type: 'bandpass', f0: 3200, f1: 1800, q: 3, gain: 0.025, attack: 0.1 }); return 0.6; },
    'live.chrollo.pulse': (s) => { s.osc('sine', 90, 45, 0.5, { gain: 0.2 }); s.noise(0.2, { type: 'lowpass', f0: 600, gain: 0.06, attack: 0.002 }); return 0.5; },
    'live.chrollo.cut': (s) => { s.noise(0.08, { type: 'highpass', f0: 2600, gain: 0.12, attack: 0.001 }); s.osc('sine', 1400, 500, 0.08, { gain: 0.04 }); return 0.1; },
    'live.chrollo.erupt': (s) => { s.osc('sine', 65, 24, 0.8, { gain: 0.38 }); s.noise(0.4, { type: 'lowpass', f0: 800, gain: 0.2, attack: 0.002 }); s.bell(988, 0.6, { gain: 0.03, index: 2.6 }); return 0.8; },
  },
};

const it = (t, d, pass, fn, tag) => ({ t, d, pass, fn, tag });
const wave = (t, dur, o) => it(t, dur, 'ground', (g, lt, C, b) => g.wave({ x: b.x, y: b.y, lt, dur, seed: b.seed + (o.sd || 0), ...o }), 'waves');
const parts = (t, d, o) => it(t, d, 'split', (g, lt, C, b) => g.parts({ x: b.x, y: b.y, lt, split: true, ...o, seed: b.seed + (o.sd || 0), z: Array.isArray(o.z) ? [o.z[0] + b.z, o.z[1] + b.z] : (o.z ?? 0) + b.z }), 'sparks');
const glint = (t, dur, o) => it(t, dur, 'front', (g, lt, C, b) => g.glint({ x: b.x, y: b.y, z: b.z + (o.z ?? 3.6), lt, dur, r: o.r ?? 5, col: o.col, glow: o.glow }), 'light');
function kit(P2) {
  return {
    stage: { dark: 0.35, pool: 50, rim: 0.5, rimCol: P2.mid, floor: 0.2, floorCol: K.main },
    trail: { col: P2.mid, tint: 0.5, life: 0.18, alpha: 0.5 },
    fx: [],
    start: () => [wave(0, 0.3, { r0: 0.3, r1: 2.4, w0: 2, w1: 1, cols: [P2.core, P2.mid] })],
    step: () => [parts(0, 0.35, { n: 5, z: [0.4, 2.4], shape: 'dot', r: [0.2, 0.7], speed: [0.5, 1.5], up: [0.6, 1.4], drag: 2, life: [0.25, 0.4], cols: [P2.mid, K.burgundy, K.ink] })],
    hit: () => [wave(0, 0.26, { r0: 0.3, r1: 2.6, w0: 2, w1: 1, cols: [P2.core, P2.mid] }), glint(0, 0.16, { col: P2.core, glow: P2.mid, r: 4 })],
    finish: () => [
      wave(0, 0.42, { r0: 0.4, r1: 5.5, w0: 2, w1: 1, cols: [P2.core, P2.hot, P2.mid], glow: P2.mid }),
      wave(0.05, 0.5, { r0: 0.3, r1: 4, w0: 2, w1: 1, cols: [K.burgundy, K.ink] }),
      parts(0, 0.8, { n: 14, z: [0.2, 1], shape: 'shard', speed: [1, 3], up: [2, 4], drag: 1, grav: 3, life: [0.5, 0.8], size: [1, 2], cols: [K.ink, K.burgundy, P2.mid] }),
      glint(0, 0.2, { col: P2.core, glow: P2.mid, r: 6, z: 3 }),
    ],
  };
}

let done = false;
export function registerLive(anime) {
  if (done) return script;
  done = true;
  registerLiveScript(script, [AWAKEN.cine]);
  try { anime?.live?.addScript?.(script); } catch (e) { anime?.layer?.report?.(e, 'chrollo live sfx'); }
  registerUlt('chrollo', kit);
  return script;
}
export default script;
