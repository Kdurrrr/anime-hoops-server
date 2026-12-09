// CURSE KING's Awakening, "THE STRONGEST IN HISTORY", as a live cinematic with the real player, and his live ultimate
// overlay. Pure data + draw functions, registered by registerLive(anime) from the Style's install() - the page only.
// Nothing in src/anime/live is edited. Presentation only: no body, ball or score is touched.
//
// The request's timeline (request 11 §23): 0-0.35 the court goes quiet, the camera closes in, a small dark-red droplet
// falls; 0.35-0.75 it meets the floor, a thin ring ripples out, the court darkens; 0.75-1.3 a relaxed, lowered stance,
// abstract dark architecture rises behind him (plain procedural bars - never a drawn throne or skulls); 1.3-1.85 thin
// red slashes cross the space round him, the aura grows, the camera closes; 1.85-2.2 a pause, then a black-red impact
// and crimson waves; 2.2-2.8 it settles and the camera restores. No face, no character drawn: the real player carries
// it.
import { registerLiveScript } from '../../live/scripts/index.js';
import { registerUlt } from '../../live/ult.js';
import { sat } from '../../live/kit.js';
import { AWAKEN, PALETTE as K } from './config.js';

const P = { core: K.pale, hot: '#FFFFFF', mid: K.main, deep: K.burgundy, gold: K.ember, pink: K.crimson, pinkLo: '#22040A', ink: K.black, dark: '#120406', bright: K.ember };
const DUR = AWAKEN.hold;                      // 2.8
const T_DROP = 0.0, T_HIT = 0.35, T_POSE = 0.75, T_SLASH = 1.3, T_PAUSE = 1.85, T_BURST = 2.0, T_SETTLE = 2.2;
const tall = (C) => { const h = C.who?.d?.heightIn ?? C.who?.d?.height ?? 76; return (Number.isFinite(h) ? h : 76) / 12; };

// a pixel disc (the droplet): a dark contour, the body colour, a pale core (rects only)
function drop(g, x, y, z, r, a = 1) {
  if (a <= 0) return;
  const c = g.c, px = Math.round(g.X(x)), py = Math.round(g.Y(y, z)), R0 = Math.max(1, Math.round(r));
  c.globalAlpha = a;
  for (let dy = -R0 - 1; dy <= R0 + 1; dy++) for (let dx = -R0 - 1; dx <= R0 + 1; dx++) {
    const d = Math.hypot(dx, dy * 0.8);
    if (d > R0 + 1) continue;
    c.fillStyle = d > R0 ? P.ink : d < R0 * 0.4 ? P.core : P.mid;
    c.fillRect(px + dx, py + dy, 1, 1);
  }
  c.globalAlpha = 1;
}
// a thin straight slash in pixels between two court points at height z (a pale edge over a red line)
function slashLine(g, x0, y0, x1, y1, z, a) {
  if (a <= 0) return;
  const c = g.c, X0 = g.X(x0), Y0 = g.Y(y0, z), X1 = g.X(x1), Y1 = g.Y(y1, z), n = Math.max(2, Math.round(Math.hypot(X1 - X0, Y1 - Y0)));
  c.globalAlpha = a;
  for (let i = 0; i <= n; i++) {
    const u = i / n, X = Math.round(X0 + (X1 - X0) * u), Y = Math.round(Y0 + (Y1 - Y0) * u);
    c.fillStyle = P.mid; c.fillRect(X, Y + 1, 1, 1);
    c.fillStyle = u > 0.15 && u < 0.85 ? P.core : P.mid; c.fillRect(X, Y, 1, 1);
  }
  c.globalAlpha = 1;
}
// seeded 0..1
const rnd = (s) => { const x = Math.sin(s * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); };

const script = {
  id: 'curseking', name: AWAKEN.cine, dur: DUR, tail: 1.4, pal: P,
  title: { t: 0.95, d: 0.7, text: AWAKEN.name, scale: 2, y: 0.22, pal: ['#ffffff', P.mid], bar: P.ink },
  body: {
    face: [[0, 0.1], [T_POSE, 0.0, 'io'], [DUR, 0]],
    // quiet, then lowered and relaxed (the seated reading), then up into the impact
    crouch: [[0, 0.1], [T_POSE, 0.15, 'io'], [T_SLASH, 0.35, 'io'], [T_PAUSE, 0.4, 'io'], [T_BURST, 0.2, 'snap'], [T_SETTLE, 0.1, 'io'], [DUR, 0.1]],
    lf: [[0, 0], [T_POSE, -0.08, 'io'], [T_BURST, 0.05, 'snap'], [DUR, 0, 'io']],
    lr: [[0, 0], [T_POSE, 0.06, 'io'], [T_SLASH, 0.08, 'io'], [DUR, 0]],
    nod: [[0, 0], [T_HIT, -0.15, 'io'], [T_POSE, 0.1, 'io'], [T_PAUSE, 0.05], [T_BURST, -0.05, 'snap'], [DUR, 0, 'io']],
    wide: [[0, 0.2], [T_POSE, 0.35, 'io'], [T_BURST, 0.5, 'snap'], [DUR, 0.3, 'io']],
    hS: [[0, [0.35, 0.45, -0.8]], [T_POSE, [0.5, 0.35, -0.3], 'io'], [T_PAUSE, [0.55, 0.4, -0.2], 'io'], [T_BURST, [0.75, 0.7, 0.5], 'snap'], [DUR, [0.4, 0.5, -0.6], 'io']],
    hW: [[0, [0.4, 0.5, -1.0]], [T_POSE, [0.45, 0.3, -0.6], 'io'], [T_BURST, [0.6, 0.55, -0.4], 'snap'], [DUR, [0.4, 0.5, -0.9], 'io']],
    pS: [[0, 1]], pW: [[0, 1]],
    ballOn: [[0, 1]],
  },
  lens: {
    follow: 0.7,
    z: [[0, 1], [T_HIT, 1.3, 'io'], [T_POSE, 1.4, 'io'], [T_SLASH, 1.55, 'io'], [T_PAUSE, 1.75, 'io'], [T_BURST, 1.45, 'snap'], [T_SETTLE, 1.35, 'out3'], [DUR - 0.05, 1, 'io']],
    ox: [[0, 0]], oy: [[0, 0], [T_PAUSE, -0.04, 'io'], [T_BURST, 0, 'snap']],
    roll: [[0, 0]],
    fz: [[0, 3.0], [T_PAUSE, 3.4, 'io'], [T_BURST, 3.0, 'snap'], [DUR, 3.0]],
  },
  shake: [{ t: T_BURST, amp: 1.4, f: 12, d: 5 }],
  stage: {
    col: '#0A0204',
    dark: [[0, 0], [T_HIT, 0.25, 'io'], [T_POSE, 0.6, 'io'], [T_PAUSE, 0.8, 'io'], [T_BURST, 0.9], [T_BURST + 0.02, 0.4, 'snap'], [DUR - 0.05, 0, 'io']],
    pool: [[0, 70], [T_HIT, 56, 'io'], [T_PAUSE, 34, 'io'], [T_BURST, 66, 'snap'], [DUR - 0.05, 80]],
    bars: [[0, 0], [T_HIT, 0.12, 'io'], [T_SETTLE + 0.3, 0.12], [DUR - 0.05, 0, 'io']],
    rimCol: P.mid, rim: [[0, 0], [T_SLASH, 0.3], [T_BURST, 1, 'snap'], [T_SETTLE + 0.3, 0.5], [DUR - 0.05, 0]],
    floorCol: P.mid, floor: [[0, 0], [T_HIT, 0.3, 'snap'], [T_POSE, 0.15], [T_BURST, 0.8, 'snap'], [T_SETTLE + 0.3, 0.3], [DUR, 0]],
    floorR: [[0, 1], [T_HIT, 1.2], [T_POSE, 3.5, 'out3'], [T_BURST, 6.5, 'snap'], [DUR, 4.5]],
    vignCol: '#050102', vign: [[0, 0], [T_HIT, 0.5], [T_SETTLE + 0.3, 0.55], [DUR - 0.05, 0]],
    mono: [[0, 0], [T_PAUSE, 0, 'io'], [T_PAUSE + 0.08, 0.45, 'io'], [T_BURST - 0.02, 0.45], [T_BURST, 0, 'snap']],
  },
  aura: {
    k: [[0, 0], [T_POSE, 0.15, 'io'], [T_SLASH, 0.35, 'io'], [T_PAUSE, 0.6, 'io'], [T_BURST, 1.2, 'snap'], [T_SETTLE + 0.3, 0.7], [DUR - 0.04, 0, 'io']],
    h: 10, amp: 0.8, speed: 0.8, side: 1, w: 1, alpha: 0.7, cols: [P.core, P.mid, P.pink, P.ink],
  },
  lines: [{ t: T_SLASH, d: T_PAUSE - T_SLASH, col: P.mid, n: 10, inner: 0.5, a: 0.18 }, { t: T_BURST, d: 0.16, col: P.core, n: 22, inner: 0.35, a: 0.5 }],
  cues: [
    { t: 0.0, sfx: 'live.curseking.hush', v: 0.6 },
    { t: T_HIT, sfx: 'live.curseking.drip', v: 0.8 },
    { t: T_SLASH, sfx: 'live.curseking.cuts', v: 0.8 },
    { t: T_BURST, sfx: 'live.curseking.burst', v: 1 },
  ],
  fx: [
    // -- the droplet: a small dark-red disc falling from above his head to the floor in front of him
    { t: T_DROP, d: T_HIT - T_DROP, pass: 'front', tag: 'energy', fn: (g, lt, C) => { const u = sat(lt / (T_HIT - T_DROP)), m = C.m || 1; drop(g, C.x + m * 0.9, C.y + 0.2, (tall(C) + 3) * (1 - u * u), 1.2, 1); } },
    // -- the ripple: one thin ring out from where it landed, then a second fainter one
    { t: T_HIT, d: 0.9, pass: 'ground', tag: 'waves', fn: (g, lt, C) => g.wave({ x: C.x + (C.m || 1) * 0.9, y: C.y + 0.2, lt, dur: 0.8, r0: 0.2, r1: 7, w0: 1, w1: 1, ease: 'out3', cols: [P.core, P.mid] }) },
    { t: T_HIT + 0.15, d: 0.9, pass: 'ground', tag: 'waves', fn: (g, lt, C) => g.wave({ x: C.x + (C.m || 1) * 0.9, y: C.y + 0.2, lt, dur: 0.8, r0: 0.2, r1: 5, w0: 1, w1: 1, ease: 'out3', cols: [P.mid, P.deep] }) },
    // -- abstract dark architecture behind him: plain vertical bars rising out of the floor (procedural, no figures)
    { t: T_POSE, d: DUR - T_POSE + 0.8, pass: 'back', tag: 'ground', fn: (g, lt, C) => {
      const c = g.c, rise = sat(lt / 0.45), fade = 1 - sat((lt - (DUR - T_POSE)) / 0.8);
      if (fade <= 0) return;
      for (let i = 0; i < 9; i++) {
        const off = (i - 4) * 0.75, hgt = (3.5 + rnd(C.seed + i * 7) * 4.5) * rise, x = C.x + off, y = C.y - 2.6 - Math.abs(off) * 0.25;
        const X = Math.round(g.X(x)), Y0 = Math.round(g.Y(y, 0)), Y1 = Math.round(g.Y(y, hgt)), w = 1 + (i % 3 === 1 ? 1 : 0);
        c.globalAlpha = 0.75 * fade; c.fillStyle = i % 2 ? P.deep : P.ink;
        c.fillRect(X, Math.min(Y0, Y1), w + 1, Math.abs(Y0 - Y1) + 1);
        c.globalAlpha = 0.6 * fade; c.fillStyle = P.mid;
        c.fillRect(X, Math.min(Y0, Y1), w + 1, 1);
      }
      c.globalAlpha = 1;
    } },
    { t: T_POSE, d: T_BURST - T_POSE, pass: 'back', tag: 'mist', fn: (g, lt, C) => g.mist({ x: C.x, y: C.y - 1.5, lt, n: 5, seed: C.seed + 3, r: [1.5, 3], z: [0.5, 3], w: [12, 22], cols: [P.ink, P.deep, P.pinkLo], alpha: 0.35 * sat(lt / 0.4), swirl: 0.6, pull: 0.3 }) },
    // -- thin red slashes crossing the space round him, each one a single frame-sharp line that fades fast
    { t: T_SLASH, d: T_PAUSE - T_SLASH + 0.05, pass: 'front', tag: 'sparks', fn: (g, lt, C) => {
      for (let i = 0; i < 7; i++) {
        const t0 = i * 0.07, age = lt - t0;
        if (age < 0 || age > 0.2) continue;
        const a = (rnd(C.seed + i * 13) - 0.5) * Math.PI, r = 2 + rnd(C.seed + i * 29) * 2.5, cx = C.x + Math.cos(a * 3 + i) * r * 0.6, cy = C.y + Math.sin(a * 3 + i) * r * 0.3;
        const L = 1.6 + rnd(C.seed + i) * 1.4, ux = Math.cos(a), uy = Math.sin(a) * 0.5;
        slashLine(g, cx - ux * L, cy - uy * L, cx + ux * L, cy + uy * L, 1 + rnd(C.seed + i * 3) * 4, 1 - age / 0.2);
      }
    } },
    // -- the pause: a pale point at his chest
    { t: T_PAUSE, d: T_BURST - T_PAUSE + 0.04, pass: 'front', tag: 'light', fn: (g, lt, C) => drop(g, C.hx, C.hy, tall(C) * 0.6, 0.8 + 1.6 * sat(lt / 0.15), 1) },
    // -- the impact: a glint, black-red and crimson waves, slashes outward, debris
    { t: T_BURST, d: 0.18, pass: 'front', tag: 'light', fn: (g, lt, C) => g.glint({ x: C.hx, y: C.hy, z: tall(C) * 0.6, lt, dur: 0.16, r: 9, col: P.core, glow: P.mid }) },
    { t: T_BURST, d: 0.6, pass: 'split', tag: 'waves', fn: (g, lt, C) => g.wave({ x: C.x, y: C.y, lt, dur: 0.55, r0: 0.6, r1: 14, w0: 3, w1: 1, ease: 'out3', cols: [P.core, P.mid, P.ink], split: true, glow: P.mid, glowA: 0.25 }) },
    { t: T_BURST + 0.06, d: 0.7, pass: 'ground', tag: 'waves', fn: (g, lt, C) => g.wave({ x: C.x, y: C.y, lt, dur: 0.62, r0: 0.4, r1: 9, w0: 2, w1: 1, ease: 'out3', cols: [P.pink, P.ink] }) },
    { t: T_BURST, d: 0.25, pass: 'front', tag: 'sparks', fn: (g, lt, C) => {
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * Math.PI * 2 + 0.2, r0 = 1 + lt * 30, r1 = r0 + 2.2;
        slashLine(g, C.x + Math.cos(a) * r0, C.y + Math.sin(a) * r0 * 0.5, C.x + Math.cos(a) * r1, C.y + Math.sin(a) * r1 * 0.5, 1.5, 1 - lt / 0.25);
      }
    } },
    { t: T_BURST, d: DUR - T_BURST + 1.2, pass: 'split', tag: 'debris', fn: (g, lt, C) => g.parts({ x: C.x, y: C.y, z: [0, 0.3], lt, n: 12, seed: C.seed + 6, shape: 'shard', r: [1.5, 4.5], speed: [0.2, 0.8], up: [0.8, 1.6], grav: -0.2, drag: 0.8, life: [1.0, 1.6], size: [1, 2], cols: [P.deep, P.ink, P.mid], split: true }) },
    // -- after: a thin red dashed ring under him
    { t: T_SETTLE, d: DUR - T_SETTLE + 1.2, pass: 'ground', tag: 'ground', fn: (g, lt, C) => g.ring({ x: C.x, y: C.y, r: 1.3, w: 1, col: P.mid, alpha: 0.6 * (1 - sat((lt - 0.5) / 1.1)), kind: 'dash', n: 12, frac: 0.5, rot: -lt * 0.7 }) },
  ],
  sounds: {
    'live.curseking.hush': (s) => { s.osc('sine', 110, 108, 0.6, { gain: 0.02, attack: 0.2 }); return 0.6; },
    'live.curseking.drip': (s) => { s.osc('sine', 1400, 700, 0.12, { gain: 0.05 }); s.bell(2093, 0.5, { gain: 0.02, index: 1.2 }); return 0.5; },
    'live.curseking.cuts': (s) => { s.noise(0.5, { type: 'highpass', f0: 4000, gain: 0.04, attack: 0.02 }); s.osc('sawtooth', 2000, 900, 0.3, { gain: 0.012, lp: 5000 }); return 0.5; },
    'live.curseking.burst': (s) => { s.osc('sine', 64, 24, 0.8, { gain: 0.38 }); s.noise(0.35, { type: 'lowpass', f0: 800, gain: 0.2, attack: 0.002 }); s.noise(0.12, { type: 'highpass', f0: 5000, gain: 0.06, attack: 0.001 }); return 0.8; },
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
  try { anime?.live?.addScript?.(script); } catch (e) { anime?.layer?.report?.(e, 'curseking live sfx'); }
  registerUlt('curseking', kit);
  return script;
}
export default script;
