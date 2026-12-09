// GENIUS's Awakening, "IMPOSSIBLE!", with the real player (live cinematic; registered by index.js through
// registerLiveScript, script id = the Style id, length = the room's hold, AWAKEN.hold). No laboratory illustration, no
// figure, no text filling the screen: the customised player himself in a real-time analysis space built from the
// court - scan planes, a floor grid, a few routes that converge into one, a clean pressure wave.
// The beat sheet (request 12 §22, 0-2900 ms): the camera moves in, the court colours mute (0-350); thin green scan
// planes travel over him, geometric points appear round him (350-850); a predictive grid forms on the floor, small
// fragments slide along it, he turns and looks over the court (850-1450); several routes appear and converge into one
// (1450-1850); the grid flashes white-green, a controlled geometric pressure wave (1850-2200); the court returns, the
// aura stays (2200-2900).
import { sat } from '../../live/kit.js';

const P = { core: '#f2fff6', white: '#f2fff6', neon: '#39ff7a', mid: '#1fb45a', dark: '#0e5a2e', cyan: '#5cf2ff', ink: '#04140a' };
const HOLD = 'hold';
const T_IN = 0.35, T_SCAN = 0.85, T_ROUTE = 1.45, T_HIT = 1.85, T_SETTLE = 2.2, DUR = 2.9;
const GRID = 1.6, GN = 6;              // the floor grid: cells of GRID ft, GN cells each way from him

// a horizontal scan plane: a thin square round him at height z
function scanPlane(g, C, z, half, col, a) {
  if (a <= 0.02) return;
  const x0 = C.x - half, x1 = C.x + half, y0 = C.y - half * 0.6, y1 = C.y + half * 0.6;
  g.lineW(x0, y0, z, x1, y0, z, col, 1, a); g.lineW(x1, y0, z, x1, y1, z, col, 1, a);
  g.lineW(x1, y1, z, x0, y1, z, col, 1, a); g.lineW(x0, y1, z, x0, y0, z, col, 1, a);
}
// the floor grid, drawn out from him: k grows it (0..1), a fades it; the lines nearer him brighter
function floorGrid(g, C, k, a, col = P.mid) {
  if (k <= 0.01 || a <= 0.02) return;
  const R = GRID * GN * k;
  for (let i = -GN; i <= GN; i++) {
    const o = i * GRID; if (Math.abs(o) > R) continue;
    const near = 1 - Math.abs(i) / (GN + 1), al = a * (0.35 + 0.5 * near);
    g.lineW(C.x + o, C.y - R * 0.7, 0, C.x + o, C.y + R * 0.7, 0, i === 0 ? P.neon : col, 1, al);
    g.lineW(C.x - R, C.y + o * 0.7, 0, C.x + R, C.y + o * 0.7, 0, i === 0 ? P.neon : col, 1, al);
  }
}
// the routes: four bent floor paths out from him; one (the chosen) stays and brightens
const ROUTES = [[[3, -2], [6, -1], [9, -3]], [[2, 2], [5, 4], [8, 3]], [[-3, 1], [-5, 3], [-8, 2]], [[1, -3], [2, -6], [5, -8]]];
const CHOSEN = 1;
function route(g, C, pts, k, col, a) {
  let px = C.x, py = C.y;
  const n = pts.length, upto = k * n;
  for (let i = 0; i < n && i < upto; i++) {
    const f = Math.min(1, upto - i), x = C.x + pts[i][0], y = C.y + pts[i][1] * 0.7;
    g.lineW(px, py, 0.05, px + (x - px) * f, py + (y - py) * f, 0.05, col, 1, a);
    px = x; py = y;
  }
}

export default {
  id: 'genius', name: 'genius.impossible', dur: DUR, tail: 1.5, pal: P,
  title: { t: T_HIT + 0.05, d: 0.85, text: 'IMPOSSIBLE!', scale: 1, y: 0.8, pal: [P.core, P.neon], bar: P.ink },

  // ---------------------------------------------------------------- the body: still, then a slow look round, a settled stance
  body: {
    face: [[0, 0.1], [T_IN, 0.15, 'io'], [T_SCAN, -0.35, 'io'], [1.15, 0.45, 'io'], [T_ROUTE, 0.2, 'io'], [T_HIT, 0.3, HOLD], [T_HIT + 0.05, 0.05, 'snap'], [DUR, 0.1, 'io']],
    crouch: [[0, 0.02], [T_IN, 0.04, 'io'], [T_ROUTE, 0.08, 'io'], [T_HIT - 0.04, 0.14, 'io'], [T_HIT, 0.04, 'snap'], [DUR, 0.03, 'io']],
    nod: [[0, 0], [T_IN, 0.06, 'io'], [T_SCAN, -0.05, 'io'], [T_ROUTE, 0.12, 'io'], [T_HIT, 0.1, HOLD], [T_HIT + 0.05, -0.06, 'snap'], [DUR, 0, 'io']],
    lf: [[0, 0], [T_ROUTE, 0.06, 'io'], [T_HIT, 0.1, HOLD], [T_HIT + 0.05, -0.04, 'snap'], [DUR, 0, 'io']],
    lr: [[0, 0], [T_SCAN, -0.06, 'io'], [1.15, 0.06, 'io'], [T_ROUTE, 0, 'io'], [DUR, 0]],
    twist: [[0, 0], [T_SCAN, -0.3, 'io'], [1.15, 0.35, 'io'], [T_ROUTE, 0.1, 'io'], [T_HIT, 0.15, HOLD], [T_SETTLE, 0, 'io'], [DUR, 0, 'io']],
    wide: [[0, 0.2], [T_ROUTE, 0.3, 'io'], [T_HIT, 0.35, HOLD], [T_HIT + 0.05, 0.4, 'snap'], [DUR, 0.22, 'io']],
    jit: [[0, 0], [T_HIT, 0], [T_HIT + 0.03, 0.06, 'io'], [T_HIT + 0.14, 0, 'io'], [DUR, 0]],
    slide: [[0, [0, 0]], [DUR, [0, 0]]],
    lift: [[0, 0], [DUR, 0]],
    // the strong hand rises to the temple-level (no gesture drawn: the arm only), then points out along the chosen route
    hS: [[0, [0.3, 0.4, -1.4]], [T_IN, [0.35, 0.3, -0.6], 'io'], [T_SCAN, [0.5, 0.3, 0.9], 'io'], [T_ROUTE, [0.55, 0.25, 0.95], 'io'], [T_HIT - 0.04, [0.7, 0.6, 0.3], 'io'], [T_HIT, [0.95, 0.7, 0.15], 'snap'], [T_SETTLE, [0.7, 0.5, -0.2], 'io'], [DUR, [0.3, 0.4, -1.4], 'io']],
    hW: [[0, [0.25, -0.4, -1.4]], [T_SCAN, [0.3, -0.45, -1.2], 'io'], [T_HIT, [0.35, -0.5, -1.0], HOLD], [DUR, [0.25, -0.4, -1.4], 'io']],
    pS: [[0, 0], [DUR, 0]], pW: [[0, 0], [DUR, 0]],
    fS: [[0, [0.1, 0.42, 0]], [T_ROUTE, [0.2, 0.45, 0], 'io'], [DUR, [0.12, 0.42, 0], 'io']],
    fW: [[0, [-0.1, 0.42, 0]], [T_ROUTE, [-0.2, 0.45, 0], 'io'], [DUR, [-0.12, 0.42, 0], 'io']],
    fSon: [[0, 0], [0.2, 1], [2.6, 1], [DUR, 0]], fWon: [[0, 0], [0.2, 1], [2.6, 1], [DUR, 0]],
  },

  // ---------------------------------------------------------------- the camera: in, held while he reads, a small snap at the wave
  lens: {
    follow: 0.5,
    z: [[0, 1], [T_IN, 1.55, 'io'], [T_SCAN, 1.6, 'io'], [T_ROUTE, 1.3, 'io'], [T_HIT - 0.02, 1.35, 'io'], [T_HIT + 0.04, 1.6, 'snap'], [T_SETTLE + 0.1, 1.35, 'out3'], [DUR - 0.04, 1, 'io']],
    ox: [[0, 0], [DUR - 0.04, 0]],
    oy: [[0, 0], [T_SCAN, 0.04, 'io'], [T_ROUTE, 0.01, 'io'], [DUR - 0.04, 0]],
    roll: [[0, 0], [DUR, 0]],
    fz: [[0, 3.2], [T_SCAN, 3.6, 'io'], [DUR, 3.2]],
  },
  shake: [{ t: T_HIT, amp: 1.5, f: 16, d: 9, ang: 0.3 }],

  // ---------------------------------------------------------------- light: the court muted (mono), a dark green floor glow
  stage: {
    col: '#020a05',
    dark: [[0, 0], [T_IN, 0.55, 'io'], [T_SCAN, 0.65], [T_ROUTE, 0.7], [T_HIT - 0.02, 0.72], [T_HIT, 0.3, HOLD], [T_SETTLE, 0.4], [DUR - 0.04, 0, 'io']],
    pool: [[0, 80], [T_IN, 34, 'io'], [T_ROUTE, 48, 'io'], [T_HIT - 0.02, 40], [T_HIT, 80, HOLD], [DUR - 0.04, 90]],
    mono: [[0, 0], [T_IN, 0.65, 'io'], [T_HIT, 0.7], [T_SETTLE, 0.2], [DUR - 0.04, 0, 'io']],
    bars: [[0, 0], [T_IN, 0.1, 'io'], [DUR - 0.3, 0.1], [DUR - 0.04, 0, 'io']],
    rimCol: P.neon, rim: [[0, 0], [T_SCAN, 0.5], [T_ROUTE, 0.55], [T_HIT, 0.9, HOLD], [T_SETTLE + 0.2, 0.3], [DUR - 0.04, 0]],
    floorCol: P.mid, floor: [[0, 0], [T_SCAN, 0.2], [T_ROUTE, 0.35], [T_HIT, 0.8, HOLD], [T_SETTLE + 0.2, 0.25], [DUR, 0]],
    floorR: [[0, 4], [T_ROUTE, 8], [T_HIT - 0.02, 6], [T_HIT, 12, HOLD], [DUR, 4]],
    vignCol: '#010603', vign: [[0, 0], [T_IN, 0.6, 'io'], [DUR - 0.3, 0.6], [DUR - 0.04, 0, 'io']],
  },
  // a thin neon outline that sharpens at the wave; ends at 0 (the live layer restores the Style's own aura)
  aura: {
    k: [[0, 0], [T_IN, 0.2], [T_SCAN, 0.4], [T_ROUTE, 0.55], [T_HIT - 0.01, 0.6], [T_HIT, 1.1, HOLD], [T_SETTLE, 0.55], [DUR - 0.05, 0, 'io']],
    h: 8, amp: 0.3, speed: 0.8, side: 1, w: 1, alpha: 0.55, cols: [P.core, P.neon, P.mid, P.dark, P.ink],
  },
  flash: [{ t: T_HIT, d: 0.05, col: '#eafff0', a: 0.45 }],
  impact: [{ t: T_HIT + 0.01, d: 0.08, n: 18, frames: [{ bg: P.core, sil: P.dark }, { bg: P.ink, sil: P.neon, lines: P.mid }] }],
  lines: [],

  cues: [
    { t: 0.05, sfx: 'live.genius.in', v: 0.6 },
    { t: T_IN, sfx: 'live.genius.scan', v: 0.7 },
    { t: T_SCAN, sfx: 'live.genius.grid', v: 0.6 },
    { t: T_ROUTE, sfx: 'live.genius.routes', v: 0.6 },
    { t: T_HIT, sfx: 'live.genius.lock', v: 1 },
    { t: T_HIT + 0.02, ghost: { col: P.core, life: 0.35, alpha: 0.4, hold: 0.06 }, at: T_HIT - 0.04 },
    { t: T_SETTLE + 0.1, sfx: 'live.genius.settle', v: 0.5 },
  ],

  // ---------------------------------------------------------------- effects
  fx: [
    // -- focus: four corner brackets closing on him (0-0.35), no ring round a dot
    { t: 0.05, d: 0.5, pass: 'back', tag: 'light', fn: (g, lt, C) => {
      const k = sat(lt / 0.3), r = 6 - 3.6 * k, a = 0.8 * sat(lt / 0.08) * (1 - sat((lt - 0.36) / 0.12)), L = 0.9;
      for (const [sx, sy] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
        const x = C.x + sx * r, y = C.y + sy * r * 0.6;
        g.lineW(x, y, 0.05, x - sx * L, y, 0.05, P.neon, 1, a); g.lineW(x, y, 0.05, x, y - sy * L * 0.6, 0.05, P.neon, 1, a);
      }
    } },
    // -- scan planes travelling up and down over him (0.35-0.85) and the points round him
    { t: T_IN, d: T_SCAN - T_IN + 0.15, pass: 'split', tag: 'light', fn: (g, lt, C) => {
      const a = sat(lt / 0.08) * (1 - sat((lt - 0.5) / 0.15));
      for (let i = 0; i < 3; i++) { const u = (lt * 1.6 + i / 3) % 1, z = 0.2 + u * 6.6; scanPlane(g, C, z, 1.3, i === 1 ? P.cyan : P.neon, a * (0.35 + 0.5 * Math.sin(Math.PI * u))); }
    } },
    { t: T_IN + 0.1, d: T_HIT - T_IN, pass: 'split', tag: 'sparks', fn: (g, lt, C) => {
      const a = sat(lt / 0.2) * (1 - sat((lt - (T_HIT - T_IN - 0.2)) / 0.2));
      for (let i = 0; i < 10; i++) {
        const ang = i * 0.628 + 0.3, r = 3 + (i % 3) * 1.3, x = C.x + Math.cos(ang) * r, y = C.y + Math.sin(ang) * r * 0.6, z = 0.6 + (i % 4) * 1.1;
        const on = sat((lt - i * 0.04) / 0.06);
        g.lineW(x - 0.18, y, z, x + 0.18, y, z, i % 3 ? P.neon : P.cyan, 1, a * on); g.lineW(x, y, z - 0.18, x, y, z + 0.18, i % 3 ? P.neon : P.cyan, 1, a * on);
      }
    } },
    // -- the predictive grid forms on the floor (0.85-1.85), fragments slide along its lines
    { t: T_SCAN, d: T_HIT - T_SCAN + 0.4, pass: 'back', tag: 'ground', fn: (g, lt, C) => {
      const k = sat(lt / 0.45), fl = lt > T_HIT - T_SCAN ? 1 - sat((lt - (T_HIT - T_SCAN)) / 0.35) : 1;
      floorGrid(g, C, k, 0.85 * fl);
    } },
    { t: T_SCAN + 0.3, d: T_HIT - T_SCAN - 0.3, pass: 'back', tag: 'energy', fn: (g, lt, C) => {
      for (let i = 0; i < 8; i++) {
        const lane = (i % 2 ? 1 : -1) * GRID * (1 + (i % 3)), u = ((lt * 0.9 + i * 0.29) % 1) * 2 - 1, R = GRID * GN * 0.9;
        const x = i % 4 < 2 ? C.x + u * R : C.x + lane, y = i % 4 < 2 ? C.y + lane * 0.7 : C.y + u * R * 0.7;
        g.lineW(x - (i % 4 < 2 ? 0.35 : 0), y - (i % 4 < 2 ? 0 : 0.25), 0.06, x, y, 0.06, P.white, 1, 0.8);
      }
    } },
    // -- the routes (1.45-1.85): four drawn out, the three wrong ones fade, the chosen one brightens white-green
    { t: T_ROUTE, d: T_HIT - T_ROUTE + 0.3, pass: 'back', tag: 'energy', fn: (g, lt, C) => {
      const k = sat(lt / 0.18), cut = sat((lt - 0.22) / 0.12);
      ROUTES.forEach((pts, i) => {
        if (i === CHOSEN) { route(g, C, pts, k, cut > 0 ? P.white : P.neon, 0.95); return; }
        route(g, C, pts, k, P.mid, 0.75 * (1 - cut));
      });
    } },
    // -- the wave (1.85-2.2): the grid flashes, a clean geometric ring, angular fragments
    { t: T_HIT, d: 0.3, pass: 'back', tag: 'ground', fn: (g, lt, C) => floorGrid(g, C, 1, 0.95 * (1 - sat(lt / 0.28)), P.white) },
    { t: T_HIT, d: 0.55, pass: 'split', tag: 'waves', fn: (g, lt, C) => g.wave({ x: C.x, y: C.y, lt, dur: 0.42, kind: 'clean', r0: 0.6, r1: 12, w0: 2, w1: 1, ease: 'out3', cols: [P.core, P.neon, P.mid, P.dark], split: true, glow: P.neon, glowA: 0.18 }) },
    { t: T_HIT + 0.02, d: 0.5, pass: 'back', tag: 'waves', fn: (g, lt, C) => g.ring({ x: C.x, y: C.y, r: 0.8 + 8 * sat(lt / 0.4), w: 1, col: P.cyan, alpha: 0.7 * (1 - sat((lt - 0.15) / 0.35)), kind: 'dash', n: 36, frac: 0.4 }) },
    { t: T_HIT, d: 0.6, pass: 'split', tag: 'sparks', fn: (g, lt, C) => g.parts({ x: C.hx, y: C.hy, z: [1.5, 3.5], lt, n: 12, seed: C.seed + 52, shape: 'shard', r: [0.4, 1.0], speed: [4, 9], up: [0, 2], drag: 3, grav: 4, spin: 5, life: [0.3, 0.5], size: [1, 2], cols: [P.core, P.neon, P.cyan, P.mid], split: true }) },
  ],

  // the sounds (synthesized here, original - tones and noise, never a voice)
  sounds: {
    'live.genius.in': (s) => { s.osc('sine', 220, 220, 0.45, { gain: 0.04, attack: 0.1 }); s.noise(0.35, { type: 'lowpass', f0: 500, f1: 200, gain: 0.03, attack: 0.1 }); return 0.47; },
    'live.genius.scan': (s) => { s.sweep(400, 3200, 0.45, { gain: 0.03, q: 8 }); s.osc('square', 1760, 1760, 0.03, { gain: 0.015 }); s.osc('square', 1760, 1760, 0.03, { gain: 0.015, at: 0.2 }); return 0.47; },
    'live.genius.grid': (s) => { for (let i = 0; i < 5; i++) s.osc('sine', 880 + i * 110, 880 + i * 110, 0.05, { gain: 0.02, at: i * 0.07 }); s.osc('sine', 110, 110, 0.5, { gain: 0.03, attack: 0.12 }); return 0.52; },
    'live.genius.routes': (s) => { s.sweep(1800, 900, 0.18, { gain: 0.03, q: 6 }); s.sweep(1200, 900, 0.18, { gain: 0.03, q: 6 }); s.osc('sine', 660, 990, 0.2, { gain: 0.025, at: 0.18 }); return 0.4; },
    'live.genius.lock': (s) => {
      s.osc('square', 1320, 1320, 0.04, { gain: 0.05 });
      s.osc('sine', 660, 660, 0.3, { gain: 0.06, at: 0.02 });
      s.osc('sine', 82, 41, 0.45, { gain: 0.22, at: 0.02 });
      s.noise(0.35, { type: 'lowpass', f0: 1400, f1: 160, gain: 0.07, at: 0.03 });
      return 0.5;
    },
    'live.genius.settle': (s) => { s.osc('sine', 440, 440, 0.5, { gain: 0.025, attack: 0.15 }); s.osc('sine', 660, 660, 0.5, { gain: 0.02, attack: 0.15 }); return 0.55; },
  },
};
