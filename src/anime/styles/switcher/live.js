// SWITCHER's Awakening, "MY POOKIE", as a live cinematic with the real player, and his live ultimate overlay. Pure
// data + draw functions, registered by registerLive(anime) from the Style's install() - the page only. Nothing in
// src/anime/live is edited. Presentation only: no body, ball or score is touched.
//
// The request's timeline (request 11 §25): the camera closes on him; a short gesture; dark violet energy forms at two
// spots - his and the friend's place beside him (the friend is never drawn: during play he is his own puppet, tinted,
// through play.actors); 1.3 the clap - two sharp flashes at once, two thin paths crossing between the spots, the
// snapshots left behind; the energy converges on him; 1.85 a white-violet burst; the camera restores.
import { registerLiveScript } from '../../live/scripts/index.js';
import { registerUlt } from '../../live/ult.js';
import { sat } from '../../live/kit.js';
import { AWAKEN, FRIEND, PALETTE as K } from './config.js';

const P = { core: K.white, hot: '#FFFFFF', mid: K.main, deep: K.deep, gold: K.glow, pink: K.crimson, pinkLo: K.redBlack, ink: '#0C0614', dark: '#120A1C', bright: K.glow };
const DUR = AWAKEN.hold;                      // 2.6
const T_IN = 0.3, T_GATHER = 0.6, T_CLAP = 1.3, T_CONV = 1.5, T_BURST = 1.85, T_SETTLE = 2.1;
const tall = (C) => { const h = C.who?.d?.heightIn ?? C.who?.d?.height ?? 76; return (Number.isFinite(h) ? h : 76) / 12; };
const rnd = (s) => { const x = Math.sin(s * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); };
// a thin straight path in pixels between two court points at height z
function path(g, x0, y0, x1, y1, z, a, col) {
  if (a <= 0) return;
  const c = g.c, X0 = g.X(x0), Y0 = g.Y(y0, z), X1 = g.X(x1), Y1 = g.Y(y1, z), n = Math.max(2, Math.round(Math.hypot(X1 - X0, Y1 - Y0)));
  c.globalAlpha = a; c.fillStyle = col;
  for (let i = 0; i <= n; i++) { const u = i / n; c.fillRect(Math.round(X0 + (X1 - X0) * u), Math.round(Y0 + (Y1 - Y0) * u), 1, 1); }
  c.globalAlpha = 1;
}
// the friend's spot: beside him, on his strong side
const spot = (C) => ({ x: C.x + (C.m || 1) * FRIEND.side * 0.5, y: C.y + 0.6 });

const script = {
  id: 'switcher', name: AWAKEN.cine, dur: DUR, tail: 1.4, pal: P,
  title: { t: 0.85, d: 0.7, text: AWAKEN.name, scale: 2, y: 0.22, pal: ['#ffffff', P.mid], bar: P.ink },
  body: {
    face: [[0, 0.1], [T_GATHER, 0.0, 'io'], [DUR, 0]],
    crouch: [[0, 0.1], [T_GATHER, 0.2, 'io'], [T_CLAP, 0.3, 'io'], [T_CLAP + 0.05, 0.1, 'snap'], [T_BURST, 0.35, 'io'], [T_SETTLE, 0.1, 'io'], [DUR, 0.1]],
    lf: [[0, 0], [T_CLAP, 0.06, 'io'], [T_BURST, -0.08, 'snap'], [DUR, 0, 'io']],
    lr: [[0, 0], [T_GATHER, 0.05, 'io'], [DUR, 0]],
    nod: [[0, 0], [T_GATHER, 0.1, 'io'], [T_CLAP, -0.1, 'snap'], [DUR, 0, 'io']],
    wide: [[0, 0.2], [T_GATHER, 0.45, 'io'], [T_CLAP, 0.1, 'snap'], [T_BURST, 0.5, 'snap'], [DUR, 0.3, 'io']],
    // the clap: both hands meet in front at T_CLAP
    hS: [[0, [0.35, 0.45, -0.8]], [T_GATHER, [0.6, 0.5, 0.3], 'io'], [T_CLAP - 0.05, [0.7, 0.6, 0.6], 'io'], [T_CLAP, [0.3, 0.7, 0.7], 'snap'], [T_BURST, [0.7, 0.9, 0.9], 'snap'], [DUR, [0.4, 0.5, -0.6], 'io']],
    hW: [[0, [0.4, 0.5, -1.0]], [T_GATHER, [0.6, 0.5, 0.3], 'io'], [T_CLAP - 0.05, [0.7, 0.6, 0.6], 'io'], [T_CLAP, [0.3, 0.7, 0.7], 'snap'], [T_BURST, [0.7, 0.9, 0.9], 'snap'], [DUR, [0.4, 0.5, -0.9], 'io']],
    pS: [[0, 1]], pW: [[0, 1]],
    ballOn: [[0, 0]],
  },
  lens: {
    follow: 0.7,
    z: [[0, 1], [T_IN, 1.3, 'io'], [T_CLAP, 1.5, 'io'], [T_CLAP + 0.04, 1.65, 'snap'], [T_BURST, 1.45, 'snap'], [T_SETTLE, 1.35, 'out3'], [DUR - 0.05, 1, 'io']],
    ox: [[0, 0], [T_GATHER, 0.05, 'io'], [T_CLAP, -0.05, 'snap'], [T_BURST, 0, 'io']], oy: [[0, 0]],
    roll: [[0, 0]],
    fz: [[0, 3.0], [DUR, 3.0]],
  },
  shake: [{ t: T_CLAP, amp: 0.8, f: 14, d: 3 }, { t: T_BURST, amp: 1.2, f: 11, d: 5 }],
  stage: {
    col: '#06030C',
    dark: [[0, 0], [T_IN, 0.35, 'io'], [T_CLAP, 0.6, 'io'], [T_BURST, 0.75], [T_BURST + 0.02, 0.3, 'snap'], [DUR - 0.05, 0, 'io']],
    pool: [[0, 70], [T_IN, 56, 'io'], [T_CLAP, 44, 'io'], [T_BURST, 66, 'snap'], [DUR - 0.05, 80]],
    bars: [[0, 0], [T_IN, 0.12, 'io'], [T_SETTLE + 0.3, 0.12], [DUR - 0.05, 0, 'io']],
    rimCol: P.mid, rim: [[0, 0], [T_GATHER, 0.3], [T_BURST, 1, 'snap'], [T_SETTLE + 0.3, 0.5], [DUR - 0.05, 0]],
    floorCol: P.mid, floor: [[0, 0], [T_CLAP, 0.4, 'snap'], [T_CONV, 0.2], [T_BURST, 0.8, 'snap'], [T_SETTLE + 0.3, 0.3], [DUR, 0]],
    floorR: [[0, 2], [T_BURST, 6, 'snap'], [DUR, 4.5]],
    vignCol: '#040208', vign: [[0, 0], [T_IN, 0.5], [T_SETTLE + 0.3, 0.5], [DUR - 0.05, 0]],
    mono: [[0, 0]],
  },
  aura: {
    k: [[0, 0], [T_GATHER, 0.2, 'io'], [T_CLAP, 0.5, 'io'], [T_BURST, 1.2, 'snap'], [T_SETTLE + 0.3, 0.7], [DUR - 0.04, 0, 'io']],
    h: 10, amp: 1.0, speed: 1.0, side: 1, w: 1, alpha: 0.7, cols: [P.core, P.gold, P.mid, P.deep],
  },
  lines: [{ t: T_CLAP, d: 0.12, col: P.core, n: 16, inner: 0.45, a: 0.4 }, { t: T_BURST, d: 0.16, col: P.gold, n: 22, inner: 0.35, a: 0.5 }],
  cues: [
    { t: 0.0, sfx: 'live.switcher.hum', v: 0.6 },
    { t: T_CLAP, sfx: 'live.switcher.clap', v: 1 },
    { t: T_BURST, sfx: 'live.switcher.burst', v: 1 },
  ],
  fx: [
    // -- violet energy gathers at both spots (his, and the friend's place beside him)
    { t: T_GATHER, d: T_CLAP - T_GATHER, pass: 'split', tag: 'energy', fn: (g, lt, C) => { g.gather({ x: C.x, y: C.y, z: tall(C) * 0.5, lt, n: 10, seed: C.seed + 1, r: [1.2, 2.6], z0: [-1, 1.5], dur: [0.3, 0.45], stagger: 0.06, loop: 0.45, until: T_CLAP - T_GATHER - 0.1, swirl: 1.2, len: 0.05, cols: [P.deep, P.mid, P.gold], core: P.core, split: true }); } },
    { t: T_GATHER, d: T_CLAP - T_GATHER, pass: 'split', tag: 'energy', fn: (g, lt, C) => { const S = spot(C); g.gather({ x: S.x, y: S.y, z: tall(C) * 0.5, lt, n: 10, seed: C.seed + 2, r: [1.2, 2.6], z0: [-1, 1.5], dur: [0.3, 0.45], stagger: 0.06, loop: 0.45, until: T_CLAP - T_GATHER - 0.1, swirl: -1.2, len: 0.05, cols: [P.pinkLo, P.pink, P.mid], core: P.core, split: true }); } },
    { t: T_GATHER, d: T_CLAP - T_GATHER + 0.05, pass: 'ground', tag: 'ground', fn: (g, lt, C) => { const S = spot(C); g.ring({ x: S.x, y: S.y, r: 1.0, w: 1, col: P.mid, alpha: 0.7 * sat(lt / 0.2), kind: 'dash', n: 10, frac: 0.5, rot: lt * 1.4 }); } },
    // -- the clap: two flashes at once, two thin paths crossing between the spots
    { t: T_CLAP, d: 0.16, pass: 'front', tag: 'light', fn: (g, lt, C) => { const S = spot(C); g.glint({ x: C.x, y: C.y, z: tall(C) * 0.55, lt, dur: 0.14, r: 7, col: P.core, glow: P.gold }); g.glint({ x: S.x, y: S.y, z: tall(C) * 0.55, lt, dur: 0.14, r: 7, col: P.core, glow: P.gold }); } },
    { t: T_CLAP, d: 0.22, pass: 'front', tag: 'sparks', fn: (g, lt, C) => { const S = spot(C), a = 1 - lt / 0.22; path(g, C.x, C.y, S.x, S.y, 1.6, a, P.core); path(g, S.x, S.y, C.x, C.y, 2.4, a, P.gold); } },
    { t: T_CLAP, d: 0.5, pass: 'ground', tag: 'waves', fn: (g, lt, C) => { const S = spot(C); g.wave({ x: C.x, y: C.y, lt, dur: 0.4, r0: 0.3, r1: 3, w0: 1, w1: 1, ease: 'out3', cols: [P.core, P.mid] }); g.wave({ x: S.x, y: S.y, lt, dur: 0.4, r0: 0.3, r1: 3, w0: 1, w1: 1, ease: 'out3', cols: [P.core, P.mid] }); } },
    // -- the energy converges on him from the friend's spot
    { t: T_CONV, d: T_BURST - T_CONV, pass: 'front', tag: 'energy', fn: (g, lt, C) => { const S = spot(C), u = sat(lt / (T_BURST - T_CONV)); for (let i = 0; i < 6; i++) { const k = sat(u + rnd(C.seed + i) * 0.3 - 0.15); const x = S.x + (C.x - S.x) * k, y = S.y + (C.y - S.y) * k, z = 1 + rnd(C.seed + i * 5) * 3; g.c.globalAlpha = 0.9; g.c.fillStyle = i % 2 ? P.gold : P.core; g.c.fillRect(Math.round(g.X(x)), Math.round(g.Y(y, z)), 1, 1); } g.c.globalAlpha = 1; } },
    // -- the burst: a glint, white-violet waves, fragments
    { t: T_BURST, d: 0.18, pass: 'front', tag: 'light', fn: (g, lt, C) => g.glint({ x: C.hx, y: C.hy, z: tall(C) * 0.6, lt, dur: 0.16, r: 9, col: P.core, glow: P.gold }) },
    { t: T_BURST, d: 0.6, pass: 'split', tag: 'waves', fn: (g, lt, C) => g.wave({ x: C.x, y: C.y, lt, dur: 0.55, r0: 0.6, r1: 13, w0: 3, w1: 1, ease: 'out3', cols: [P.core, P.gold, P.mid], split: true, glow: P.mid, glowA: 0.25 }) },
    { t: T_BURST, d: 0.9, pass: 'split', tag: 'sparks', fn: (g, lt, C) => g.parts({ x: C.hx, y: C.hy, z: [1.4, 4], lt, n: 16, seed: C.seed + 7, shape: 'streak', speed: [6, 12], up: [1, 5], grav: 8, drag: 3, life: [0.25, 0.45], len: 0.04, size: [1, 1], cols: [P.core, P.gold, P.mid], core: P.core, split: true }) },
    { t: T_SETTLE, d: DUR - T_SETTLE + 1.2, pass: 'ground', tag: 'ground', fn: (g, lt, C) => g.ring({ x: C.x, y: C.y, r: 1.3, w: 1, col: P.mid, alpha: 0.6 * (1 - sat((lt - 0.5) / 1.1)), kind: 'dash', n: 12, frac: 0.5, rot: lt * 0.8 }) },
  ],
  sounds: {
    'live.switcher.hum': (s) => { s.osc('sine', 165, 170, 0.8, { gain: 0.025, attack: 0.25 }); return 0.8; },
    'live.switcher.clap': (s) => { s.noise(0.05, { type: 'bandpass', f0: 2200, q: 1.2, gain: 0.2, attack: 0.001 }); s.noise(0.1, { type: 'lowpass', f0: 1200, gain: 0.1, attack: 0.001 }); s.osc('sine', 300, 120, 0.08, { gain: 0.1 }); return 0.12; },
    'live.switcher.burst': (s) => { s.osc('sine', 70, 28, 0.7, { gain: 0.34 }); s.noise(0.3, { type: 'lowpass', f0: 900, gain: 0.18, attack: 0.002 }); s.bell(988, 0.5, { gain: 0.03, index: 2 }); return 0.7; },
  },
};

const it = (t, d, pass, fn, tag) => ({ t, d, pass, fn, tag });
const wave = (t, dur, o) => it(t, dur, 'ground', (g, lt, C, b) => g.wave({ x: b.x, y: b.y, lt, dur, seed: b.seed + (o.sd || 0), ...o }), 'waves');
const parts = (t, d, o) => it(t, d, 'split', (g, lt, C, b) => g.parts({ x: b.x, y: b.y, lt, split: true, ...o, seed: b.seed + (o.sd || 0), z: Array.isArray(o.z) ? [o.z[0] + b.z, o.z[1] + b.z] : (o.z ?? 0) + b.z }), 'sparks');
const glint = (t, dur, o) => it(t, dur, 'front', (g, lt, C, b) => g.glint({ x: b.x, y: b.y, z: b.z + (o.z ?? 3.6), lt, dur, r: o.r ?? 5, col: o.col, glow: o.glow }), 'light');
function kit(P2) {
  return {
    stage: { dark: 0.4, pool: 50, rim: 0.5, rimCol: P2.mid, floor: 0.2, floorCol: K.main },
    trail: { col: P2.mid, tint: 0.5, life: 0.14, alpha: 0.5 },
    fx: [],
    start: () => [wave(0, 0.3, { r0: 0.3, r1: 2.4, w0: 1, w1: 1, cols: [P2.core, P2.mid] })],
    step: () => [parts(0, 0.3, { n: 4, z: [0.4, 2.4], shape: 'streak', r: [0.2, 0.7], speed: [3, 6], up: [-0.5, 0.5], drag: 3, life: [0.12, 0.2], len: 0.03, cols: [P2.core, P2.mid] })],
    hit: () => [wave(0, 0.24, { r0: 0.3, r1: 2.6, w0: 1, w1: 1, cols: [P2.core, P2.mid] }), glint(0, 0.14, { col: P2.core, glow: P2.mid, r: 4 })],
    finish: () => [
      wave(0, 0.42, { r0: 0.4, r1: 5.5, w0: 2, w1: 1, cols: [P2.core, P2.mid, P2.ink], glow: P2.mid }),
      wave(0.05, 0.5, { r0: 0.3, r1: 4, w0: 1, w1: 1, cols: [P2.pink, P2.deep] }),
      parts(0, 0.8, { n: 12, z: [0.2, 1], shape: 'shard', speed: [1, 3], up: [2, 4], drag: 1, grav: 3, life: [0.5, 0.8], size: [1, 2], cols: [P2.deep, P2.mid, P2.ink] }),
      glint(0, 0.2, { col: P2.core, glow: P2.mid, r: 6, z: 3 }),
    ],
  };
}

let done = false;
export function registerLive(anime) {
  if (done) return script;
  done = true;
  registerLiveScript(script, [AWAKEN.cine]);
  try { anime?.live?.addScript?.(script); } catch (e) { anime?.layer?.report?.(e, 'switcher live sfx'); }
  registerUlt('switcher', kit);
  return script;
}
export default script;
