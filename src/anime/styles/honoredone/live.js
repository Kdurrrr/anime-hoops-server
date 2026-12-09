// HONORED ONE's Awakening, "THE STRONGEST OF TODAY", as a live cinematic with the real player, and his live ultimate
// overlay. Pure data + draw functions, registered by registerLive(anime) from the Style's install() - the page only.
// Nothing in src/anime/live is edited. Presentation only: no body, ball or score is touched.
//
// The request's timeline (request 11 §22; the wiki's summary: floating, a monologue, hands clasped, a Hollow Purple
// formed): 0-0.3 the camera closes in, a relaxed stance, the court dims; 0.3-0.85 a small Blue core forms at his strong
// hand, particles spiral INTO it; 0.85-1.3 a Red core at the other hand, compressing; 1.3-1.8 the two cores orbit and
// converge over his chest, the space round them warps; 1.8-2.1 a white-purple compression and a quiet beat; 2.1-2.4
// Purple erupts: a large wave, thin jagged ground fractures, the aura lights; 2.4-3.0 it settles and the camera
// restores. No face, no character drawn: the real player carries it; the cores are pixel discs.
import { registerLiveScript } from '../../live/scripts/index.js';
import { registerUlt } from '../../live/ult.js';
import { sat } from '../../live/kit.js';
import { AWAKEN } from './config.js';

const P = { core: '#F7E8FF', hot: '#FFFFFF', mid: '#9B3CFF', deep: '#160A2E', gold: '#5CE6FF', pink: '#E23CFF', pinkLo: '#3A1466', ink: '#08061A', dark: '#120A24', bright: '#E23CFF' };
const B = { core: '#E6F7FF', mid: '#3A6BFF', hi: '#5CE6FF', lo: '#1B2E8C' };
const R = { core: '#FFE9E6', mid: '#FF2B3C', lo: '#8C0A20' };
const DUR = AWAKEN.hold;                      // 3.0
const T_IN = 0.3, T_BLUE = 0.3, T_RED = 0.85, T_ORBIT = 1.3, T_PRESS = 1.8, T_BURST = 2.1, T_SETTLE = 2.4;
const tall = (C) => { const h = C.who?.d?.heightIn ?? C.who?.d?.height ?? 76; return (Number.isFinite(h) ? h : 76) / 12; };

// a pixel disc: a dark contour, the body colour, a white core (rects only)
function orb(g, x, y, z, r, cols, a = 1) {
  if (a <= 0 || r <= 0) return;
  const c = g.c, px = Math.round(g.X(x)), py = Math.round(g.Y(y, z)), R0 = Math.max(1, Math.round(r));
  c.globalAlpha = a;
  for (let dy = -R0 - 1; dy <= R0 + 1; dy++) {
    for (let dx = -R0 - 1; dx <= R0 + 1; dx++) {
      const d = Math.hypot(dx, dy);
      if (d > R0 + 1) continue;
      c.fillStyle = d > R0 ? cols[2] : d < R0 * 0.45 ? cols[0] : cols[1];
      c.fillRect(px + dx, py + dy, 1, 1);
    }
  }
  c.globalAlpha = 1;
}
// where each core is at script time T (feet, the athlete's frame): Blue at the strong hand, Red at the weak hand,
// orbiting and closing in over the chest from T_ORBIT
function cores(C, T) {
  const z0 = tall(C) * 0.62, m = C.m || 1;
  const k = sat((T - T_ORBIT) / (T_PRESS - T_ORBIT)), spin = (T - T_ORBIT) * 7 * k, rad = 0.85 * (1 - k * 0.95);
  const a = spin;
  return {
    blue: { x: C.hx + m * Math.cos(a) * rad, y: C.hy + Math.sin(a) * rad * 0.4, z: z0 + 0.25 * (1 - k) },
    red: { x: C.hx - m * Math.cos(a) * rad, y: C.hy - Math.sin(a) * rad * 0.4, z: z0 + 0.25 * (1 - k) },
    mid: { x: C.hx, y: C.hy, z: z0 + 0.2 },
  };
}

const script = {
  id: 'honoredone', name: AWAKEN.cine, dur: DUR, tail: 1.6, pal: P,
  title: { t: 1.0, d: 0.7, text: AWAKEN.name, scale: 2, y: 0.22, pal: ['#ffffff', P.mid], bar: P.ink },
  body: {
    face: [[0, 0.1], [T_ORBIT, 0.0, 'io'], [T_BURST, 0, 'snap'], [DUR, 0]],
    // relaxed, then up on the toes (floating) while the cores meet, then planted as Purple goes
    crouch: [[0, 0.15], [T_IN, 0.1, 'io'], [T_ORBIT, -0.05, 'io'], [T_PRESS, -0.1, 'io'], [T_BURST, 0.3, 'snap'], [T_SETTLE, 0.1, 'io'], [DUR, 0.1]],
    lf: [[0, 0], [T_PRESS, 0.05, 'io'], [T_BURST, -0.1, 'snap'], [DUR, 0, 'io']],
    lr: [[0, 0.04], [T_RED, -0.04, 'io'], [T_PRESS, 0, 'io'], [DUR, 0]],
    nod: [[0, 0.1], [T_ORBIT, -0.2, 'io'], [T_PRESS, -0.3, 'io'], [T_BURST, 0.05, 'snap'], [DUR, 0, 'io']],
    wide: [[0, 0.25], [T_PRESS, 0.2], [T_BURST, 0.5, 'snap'], [DUR, 0.3, 'io']],
    // the strong hand up for Blue, the weak hand up for Red, both together in front for the merge
    hS: [[0, [0.35, 0.45, -0.8]], [T_BLUE, [0.55, 0.6, 0.6], 'io'], [T_ORBIT, [0.45, 0.55, 0.7], 'io'], [T_PRESS, [0.25, 0.75, 0.6], 'io'], [T_BURST, [0.7, 0.9, 0.9], 'snap'], [DUR, [0.4, 0.5, -0.6], 'io']],
    hW: [[0, [0.4, 0.5, -1.0]], [T_RED, [0.55, 0.6, 0.6], 'io'], [T_ORBIT, [0.45, 0.55, 0.7], 'io'], [T_PRESS, [0.25, 0.75, 0.6], 'io'], [T_BURST, [0.7, 0.9, 0.9], 'snap'], [DUR, [0.4, 0.5, -0.9], 'io']],
    pS: [[0, 1]], pW: [[0, 1]],
    ballOn: [[0, 0]],
  },
  lens: {
    follow: 0.7,
    z: [[0, 1], [T_IN, 1.35, 'io'], [T_ORBIT, 1.55, 'io'], [T_PRESS, 1.8, 'io'], [T_BURST, 1.5, 'snap'], [T_SETTLE, 1.4, 'out3'], [DUR - 0.05, 1, 'io']],
    ox: [[0, 0]], oy: [[0, 0], [T_PRESS, -0.05, 'io'], [T_BURST, 0, 'snap']],
    roll: [[0, 0]],
    fz: [[0, 3.0], [T_PRESS, 3.8, 'io'], [T_BURST, 3.0, 'snap'], [DUR, 3.0]],
  },
  shake: [{ t: T_BURST, amp: 1.3, f: 11, d: 5 }],
  stage: {
    col: '#05040E',
    dark: [[0, 0], [T_IN, 0.4, 'io'], [T_PRESS, 0.7, 'io'], [T_BURST, 0.85], [T_BURST + 0.02, 0.35, 'snap'], [DUR - 0.05, 0, 'io']],
    pool: [[0, 70], [T_IN, 52, 'io'], [T_PRESS, 32, 'io'], [T_BURST, 68, 'snap'], [DUR - 0.05, 80]],
    bars: [[0, 0], [T_IN, 0.12, 'io'], [T_SETTLE + 0.3, 0.12], [DUR - 0.05, 0, 'io']],
    rimCol: P.mid, rim: [[0, 0], [T_ORBIT, 0.3], [T_BURST, 1, 'snap'], [T_SETTLE + 0.3, 0.5], [DUR - 0.05, 0]],
    floorCol: P.mid, floor: [[0, 0], [T_PRESS, 0.2], [T_BURST, 0.8, 'snap'], [T_SETTLE + 0.3, 0.3], [DUR, 0]],
    floorR: [[0, 2], [T_PRESS, 2.2, 'io'], [T_BURST, 6.5, 'snap'], [DUR, 4.5]],
    vignCol: '#03020A', vign: [[0, 0], [T_IN, 0.5], [T_SETTLE + 0.3, 0.5], [DUR - 0.05, 0]],
    mono: [[0, 0], [T_PRESS, 0, 'io'], [T_PRESS + 0.1, 0.5, 'io'], [T_BURST - 0.02, 0.5], [T_BURST, 0, 'snap']],
  },
  aura: {
    k: [[0, 0], [T_ORBIT, 0.15, 'io'], [T_PRESS, 0.4, 'io'], [T_BURST, 1.2, 'snap'], [T_SETTLE + 0.3, 0.7], [DUR - 0.04, 0, 'io']],
    h: 10, amp: 1.2, speed: 1.0, side: 1, w: 1, alpha: 0.7, cols: [P.core, P.pink, P.mid, P.deep],
  },
  lines: [{ t: T_ORBIT, d: T_BURST - T_ORBIT, col: P.mid, n: 12, inner: 0.5, a: 0.22 }, { t: T_BURST, d: 0.16, col: P.pink, n: 22, inner: 0.35, a: 0.55 }],
  cues: [
    { t: 0.0, sfx: 'live.honoredone.hum', v: 0.6 },
    { t: T_BLUE, sfx: 'live.honoredone.blue', v: 0.8 },
    { t: T_RED, sfx: 'live.honoredone.red', v: 0.8 },
    { t: T_ORBIT, sfx: 'live.honoredone.merge', v: 0.8 },
    { t: T_BURST, sfx: 'live.honoredone.burst', v: 1 },
  ],
  fx: [
    // -- Blue: particles spiral INTO a small core at the strong hand
    { t: T_BLUE, d: T_PRESS - T_BLUE, pass: 'split', tag: 'energy', fn: (g, lt, C) => { const T = lt + T_BLUE, b = cores(C, T).blue; g.gather({ x: b.x, y: b.y, z: b.z, lt, n: 14, seed: C.seed + 1, r: [1.5, 3.5], z0: [-1, 1.5], dur: [0.3, 0.45], stagger: 0.08, loop: 0.45, until: T_PRESS - T_BLUE - 0.2, swirl: 1.6, len: 0.05, cols: [B.lo, B.mid, B.hi], core: B.core, split: true }); } },
    { t: T_BLUE, d: T_BURST - T_BLUE, pass: 'front', tag: 'energy', fn: (g, lt, C) => { const T = lt + T_BLUE, b = cores(C, T).blue, k = T < T_PRESS ? 1 : 1 - sat((T - T_PRESS) / 0.15); orb(g, b.x, b.y, b.z, (1 + 2 * sat(lt / 0.4)) * k, [B.core, B.mid, B.lo], k); } },
    // -- Red: a core at the weak hand, squeezing (its radius pulses smaller)
    { t: T_RED, d: T_BURST - T_RED, pass: 'front', tag: 'energy', fn: (g, lt, C) => { const T = lt + T_RED, r = cores(C, T).red, k = T < T_PRESS ? 1 : 1 - sat((T - T_PRESS) / 0.15); orb(g, r.x, r.y, r.z, (1 + 2 * sat(lt / 0.3) - 0.6 * Math.abs(Math.sin(lt * 18)) * sat(lt / 0.3)) * k, [R.core, R.mid, R.lo], k); } },
    { t: T_RED, d: 0.4, pass: 'split', tag: 'sparks', fn: (g, lt, C) => { const r = cores(C, T_RED).red; g.parts({ x: r.x, y: r.y, z: [r.z - 0.2, r.z + 0.2], lt, n: 8, seed: C.seed + 2, shape: 'streak', speed: [3, 6], up: [-1, 1], grav: 0, drag: 4, life: [0.15, 0.25], len: 0.03, size: [1, 1], cols: [R.core, R.mid], split: true }); } },
    // -- the orbit: thin filaments joining the two cores, the space between them warping (dark contour lines)
    { t: T_ORBIT, d: T_PRESS - T_ORBIT, pass: 'front', tag: 'energy', fn: (g, lt, C) => {
      const T = lt + T_ORBIT, K = cores(C, T), c = g.c, n = 10;
      for (let i = 0; i <= n; i++) {
        const u = i / n, bow = Math.sin(u * Math.PI) * 0.35 * Math.sin(lt * 20 + i);
        const x = K.blue.x + (K.red.x - K.blue.x) * u, y = K.blue.y + (K.red.y - K.blue.y) * u, z = K.blue.z + (K.red.z - K.blue.z) * u + bow;
        c.globalAlpha = 0.8; c.fillStyle = u < 0.5 ? B.hi : R.mid;
        c.fillRect(Math.round(g.X(x)), Math.round(g.Y(y, z)), 1, 1);
      }
      c.globalAlpha = 1;
    } },
    { t: T_ORBIT, d: T_BURST - T_ORBIT, pass: 'back', tag: 'mist', fn: (g, lt, C) => g.mist({ x: C.hx, y: C.hy, lt, n: 6, seed: C.seed + 3, r: [1.2, 2.6], z: [1, 4], w: [10, 20], cols: [P.deep, P.mid, P.ink], alpha: 0.4 * sat(lt / 0.3), swirl: 1.6, pull: 1 - 0.5 * sat(lt / 0.5) }) },
    // -- the compression: a white-purple point, everything still
    { t: T_PRESS, d: T_BURST - T_PRESS + 0.05, pass: 'front', tag: 'light', fn: (g, lt, C) => { const m = cores(C, T_PRESS).mid; orb(g, m.x, m.y, m.z, 1.2 + 1.8 * sat(lt / 0.25), [P.hot, P.core, P.mid], 1); } },
    // -- Purple erupts: a glint, the big wave, a violet ring, thin jagged floor fractures, debris
    { t: T_BURST, d: 0.18, pass: 'front', tag: 'light', fn: (g, lt, C) => g.glint({ x: C.hx, y: C.hy, z: tall(C) * 0.6, lt, dur: 0.16, r: 9, col: P.core, glow: P.pink }) },
    { t: T_BURST, d: 0.6, pass: 'split', tag: 'waves', fn: (g, lt, C) => g.wave({ x: C.x, y: C.y, lt, dur: 0.55, r0: 0.6, r1: 14, w0: 3, w1: 1, ease: 'out3', cols: [P.core, P.pink, P.mid], split: true, glow: P.mid, glowA: 0.25 }) },
    { t: T_BURST + 0.06, d: 0.7, pass: 'ground', tag: 'waves', fn: (g, lt, C) => g.wave({ x: C.x, y: C.y, lt, dur: 0.62, r0: 0.4, r1: 9, w0: 2, w1: 1, ease: 'out3', cols: [P.mid, P.deep] }) },
    { t: T_BURST, d: DUR - T_BURST + 1.2, pass: 'ground', tag: 'ground', fn: (g, lt, C) => {
      // thin jagged fractures in the floor, radiating (straight pixel steps with seeded kinks)
      const c = g.c, a = 0.8 * (1 - sat((lt - 0.6) / 1.2));
      if (a <= 0) return;
      c.globalAlpha = a; c.fillStyle = P.mid;
      for (let k = 0; k < 7; k++) {
        let ang = (k / 7) * Math.PI * 2 + 0.3, x = C.x, y = C.y;
        const len = 2.5 + ((C.seed + k * 37) % 5) * 0.4, steps = Math.round(len * 3 * sat(lt / 0.2));
        for (let i = 0; i < steps; i++) {
          ang += (((C.seed * 7 + k * 13 + i * 29) % 11) - 5) * 0.05;
          x += Math.cos(ang) * 0.34; y += Math.sin(ang) * 0.34;
          c.fillRect(Math.round(g.X(x)), Math.round(g.Y(y, 0)), 1, 1);
        }
      }
      c.globalAlpha = 1;
    } },
    { t: T_BURST, d: DUR - T_BURST + 1.4, pass: 'split', tag: 'debris', fn: (g, lt, C) => g.parts({ x: C.x, y: C.y, z: [0, 0.3], lt, n: 14, seed: C.seed + 6, shape: 'shard', r: [1.5, 4.5], speed: [0.2, 0.8], up: [0.8, 1.8], grav: -0.2, drag: 0.8, life: [1.2, 1.8], size: [1, 2], cols: [P.deep, P.ink, P.mid], split: true }) },
    { t: T_BURST, d: 0.9, pass: 'split', tag: 'sparks', fn: (g, lt, C) => g.parts({ x: C.hx, y: C.hy, z: [1.4, 4], lt, n: 20, seed: C.seed + 7, shape: 'streak', speed: [6, 14], up: [1, 6], grav: 8, drag: 3, life: [0.25, 0.45], len: 0.04, size: [1, 1], cols: [P.core, P.pink, P.mid], core: P.core, split: true }) },
    // -- after: a thin violet dashed ring turning under him
    { t: T_SETTLE, d: DUR - T_SETTLE + 1.4, pass: 'ground', tag: 'ground', fn: (g, lt, C) => g.ring({ x: C.x, y: C.y, r: 1.3, w: 1, col: P.mid, alpha: 0.6 * (1 - sat((lt - 0.6) / 1.2)), kind: 'dash', n: 14, frac: 0.5, rot: lt * 0.9 }) },
  ],
  sounds: {
    'live.honoredone.hum': (s) => { s.osc('sine', 220, 225, 0.9, { gain: 0.025, attack: 0.3 }); return 0.9; },
    'live.honoredone.blue': (s) => { s.osc('sine', 1100, 330, 0.5, { gain: 0.04, attack: 0.05 }); s.noise(0.45, { type: 'bandpass', f0: 3000, f1: 700, q: 2, gain: 0.03, attack: 0.05 }); return 0.5; },
    'live.honoredone.red': (s) => { s.osc('sine', 160, 70, 0.3, { gain: 0.2 }); s.noise(0.1, { type: 'lowpass', f0: 1400, gain: 0.08, attack: 0.002 }); return 0.3; },
    'live.honoredone.merge': (s) => { s.osc('sine', 330, 990, 0.5, { gain: 0.04, attack: 0.2 }); s.osc('sine', 495, 1485, 0.5, { gain: 0.03, attack: 0.25 }); return 0.5; },
    'live.honoredone.burst': (s) => { s.osc('sine', 70, 26, 0.8, { gain: 0.38 }); s.noise(0.35, { type: 'lowpass', f0: 900, gain: 0.2, attack: 0.002 }); s.bell(1174, 0.6, { gain: 0.035, index: 2.4 }); return 0.8; },
  },
};

const it = (t, d, pass, fn, tag) => ({ t, d, pass, fn, tag });
const wave = (t, dur, o) => it(t, dur, 'ground', (g, lt, C, b) => g.wave({ x: b.x, y: b.y, lt, dur, seed: b.seed + (o.sd || 0), ...o }), 'waves');
const parts = (t, d, o) => it(t, d, 'split', (g, lt, C, b) => g.parts({ x: b.x, y: b.y, lt, split: true, ...o, seed: b.seed + (o.sd || 0), z: Array.isArray(o.z) ? [o.z[0] + b.z, o.z[1] + b.z] : (o.z ?? 0) + b.z }), 'sparks');
const glint = (t, dur, o) => it(t, dur, 'front', (g, lt, C, b) => g.glint({ x: b.x, y: b.y, z: b.z + (o.z ?? 3.6), lt, dur, r: o.r ?? 5, col: o.col, glow: o.glow }), 'light');
function kit(P2) {
  return {
    stage: { dark: 0.35, pool: 50, rim: 0.5, rimCol: P2.mid, floor: 0.2, floorCol: '#9B3CFF' },
    trail: { col: P2.mid, tint: 0.5, life: 0.18, alpha: 0.5 },
    fx: [],
    start: () => [wave(0, 0.3, { r0: 0.3, r1: 2.4, w0: 2, w1: 1, cols: [B.core, B.mid] })],
    step: () => [parts(0, 0.35, { n: 5, z: [0.4, 2.4], shape: 'dot', r: [0.2, 0.7], speed: [0.5, 1.5], up: [0.6, 1.4], drag: 2, life: [0.25, 0.4], cols: [B.hi, B.mid, P2.mid] })],
    hit: () => [wave(0, 0.26, { r0: 0.3, r1: 2.6, w0: 2, w1: 1, cols: [P2.core, P2.mid] }), glint(0, 0.16, { col: P2.core, glow: P2.mid, r: 4 })],
    finish: () => [
      wave(0, 0.42, { r0: 0.4, r1: 5.5, w0: 2, w1: 1, cols: [P2.core, P2.hot, P2.mid], glow: P2.mid }),
      wave(0.05, 0.5, { r0: 0.3, r1: 4, w0: 2, w1: 1, cols: [B.hi, P2.deep] }),
      parts(0, 0.8, { n: 14, z: [0.2, 1], shape: 'shard', speed: [1, 3], up: [2, 4], drag: 1, grav: 3, life: [0.5, 0.8], size: [1, 2], cols: [P2.deep, P2.mid, P2.pink] }),
      glint(0, 0.2, { col: P2.core, glow: P2.mid, r: 6, z: 3 }),
    ],
  };
}

let done = false;
export function registerLive(anime) {
  if (done) return script;
  done = true;
  registerLiveScript(script, [AWAKEN.cine]);
  try { anime?.live?.addScript?.(script); } catch (e) { anime?.layer?.report?.(e, 'honoredone live sfx'); }
  registerUlt('honoredone', kit);
  return script;
}
export default script;
