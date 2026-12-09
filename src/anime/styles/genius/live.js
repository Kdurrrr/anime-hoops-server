// GENIUS's Awakening, "IMPOSSIBLE!", with the real player (live cinematic; registered by index.js through
// registerLiveScript, script id = the Style id, length = the room's hold, AWAKEN.hold), and his live ultimate kit
// (ULT_KIT, registered by fx.js). No laboratory, no brain, no figure, no screen of text: the customised player himself
// measured, the court turned into a solved problem.
//
// (q14) The idea: THE SOLVED ANGLE. Cold and exact: the camera CUTS (it never drifts), the body moves in measured
// steps, the light is a black court with a green grid. Reference (quality/research/genius.md, OBSERVED 04:21-04:33 and
// 05:11-05:47): a cyan scan sweeping the body, a hexagon snapping round him, a small vertical meter filling, a cyan arc
// slash; Disable: a black court, a green wireframe grid, predicted paths radiating across the floor.
// The six phases (2.9 s, the Style's hold) - its own beat grid: the cut 0.6, the hexagon 0.92, the grid 1.05, three
// paths struck 1.36 / 1.46 / 1.56, the lock 1.74 (late: he calculates first), the landing 1.92
//   ESTABLISHMENT 0 - 0.6    pull out to 0.74 on him and the rim (the problem); the head reads it in three exact
//                            ticks (defender, rim, ball); corner brackets close on him; colour drains
//   ANTICIPATION  0.6 - 1.05 a hard CUT in; a 1 px scan line sweeps him head to feet and marks each joint it passes;
//                            the hexagon snaps round him side by side; a vertical meter starts filling in steps
//   ESCALATION    1.05 - 1.74 a CUT to the defender: the floor grid steps out cell ring by cell ring; three predicted
//                            paths run from the defender's feet and are struck out one by one; the hips turn in two
//                            exact steps; the solved line draws from his feet to the rim and the arm lines up on it
//   CLIMAX        1.74       THE LOCK: the hexagon collapses into his chest, he springs (a short hop), the arm cuts a
//                            cyan arc, the grid flashes white, a thin ring; the whole grid flashes white and four brackets snap tight on him
//   AFTERMATH     1.8 - 2.5  he lands (a plant); his predicted self stands ahead on the line and fades; the grid drains
//                            from the far cells in; the title; the frame opens on him and the rim
//   RETURN        2.5 - 2.9  camera, light and body home
import { sat, lerp } from '../../live/kit.js';

const P = { core: '#f2fff6', white: '#f2fff6', neon: '#39ff7a', mid: '#1fb45a', dark: '#0e5a2e', cyan: '#5cf2ff', ink: '#04140a', hot: '#ffffff', deep: '#0e5a2e', glow: '#39ff7a', pink: '#5cf2ff' };
const HOLD = 'hold', DUR = 2.9;
const T_CUT = 0.6, T_SCAN = 0.62, T_HEX = 0.92, T_GRID = 1.05, STRIKE = [1.36, 1.46, 1.56], T_SOLVE = 1.56, T_LOCK = 1.74, T_LAND = 1.92, T_OUT = 2.5;
const CELL = 1.6, GN = 7;
const J = {}, S1 = {};
const step = (x, n) => Math.floor(sat(x) * n) / n;     // a quantised 0..1 (measured, not eased)

// ---------------------------------------------------------------- the problem: where the rim and the defender are
function scene(C) {
  const R = C.R; if (R.gs) return R.gs;
  const rim = C.subject ? C.subject('rim', {}) : null, d = C.subject ? C.subject('defender', S1) : null;
  const rx = rim && Math.hypot(rim.x - C.x, rim.y - C.y) > 2 ? rim.x : C.x + (C.m || 1) * 14, ry = rim && Math.hypot(rim.x - C.x, rim.y - C.y) > 2 ? rim.y : C.y;
  const fx = d && Math.hypot(d.x - C.x, d.y - C.y) > 1.5 ? d.x : C.x + (C.m || 1) * 4, fy = d && Math.hypot(d.x - C.x, d.y - C.y) > 1.5 ? d.y : C.y + 1;
  const L = Math.hypot(rx - C.x, ry - C.y) || 1;
  R.gs = { rx, ry, fx, fy, ux: (rx - C.x) / L, uy: (ry - C.y) / L, L };
  return R.gs;
}
// a crosshair tick (3 px arms) at a world point
function tick(g, x, y, z, col, a, r = 0.22) {
  if (a <= 0.02) return;
  g.lineW(x - r, y, z, x + r, y, z, col, 1, a); g.lineW(x, y, z - r / 0.42, x, y, z + r / 0.42, col, 1, a);
}
// the floor grid round him: cells of CELL ft out to n rings (stepped), lines nearer him brighter; drain (0..1) removes
// the far rings first
function grid(g, C, rings, a, col, drain = 0) {
  if (a <= 0.02 || rings <= 0) return;
  const n = Math.max(0, Math.round(rings * (1 - drain))); if (!n) return;
  const R = n * CELL;
  for (let i = -n; i <= n; i++) {
    const o = i * CELL, near = 1 - Math.abs(i) / (GN + 1), al = a * (0.3 + 0.55 * near), c2 = i === 0 ? P.neon : col;
    g.lineW(C.x + o, C.y - R * 0.75, 0.02, C.x + o, C.y + R * 0.75, 0.02, c2, 1, al);
    g.lineW(C.x - R, C.y + o * 0.75, 0.02, C.x + R, C.y + o * 0.75, 0.02, c2, 1, al);
  }
}
// a predicted path from the defender's feet: a bent dashed floor line (k = drawn 0..1), ending in an arrow tick
const PATHS = [[2.6, -0.9], [0.2, 1.4], [-2.2, -0.5]];          // (forward, curl) in the defender's frame
function path(g, C, i, k, col, a) {
  const S = scene(C), bx = -S.ux, by = -S.uy, nx = -by, ny = bx, [f, cl] = PATHS[i];
  let px = S.fx, py = S.fy;
  const N = 8;
  for (let s = 1; s <= N * k; s++) {
    const u = s / N, x = S.fx + (bx * f + nx * cl * u) * 3.2 * u + nx * (i - 1) * 2.4 * u, y = S.fy + (by * f + ny * cl * u) * 2.4 * u + ny * (i - 1) * 1.6 * u;
    if (s % 2) g.lineW(px, py, 0.04, x, y, 0.04, col, 1, a);
    px = x; py = y;
  }
  return { x: px, y: py };
}
// the hexagon standing round him, facing the camera: side by side up to n (0..6), radius r ft (z stretched by 1/HZ)
function hexagon(g, C, n, r, col, a, z0 = 3.3) {
  for (let k = 0; k < Math.min(6, n); k++) {
    const a0 = Math.PI / 2 + (k / 6) * Math.PI * 2, a1 = Math.PI / 2 + ((k + 1) / 6) * Math.PI * 2, f = Math.min(1, n - k);
    const x0 = C.hx + Math.cos(a0) * r, z0b = z0 + Math.sin(a0) * r / 0.42, x1 = C.hx + Math.cos(a1) * r, z1 = z0 + Math.sin(a1) * r / 0.42;
    g.lineW(x0, C.hy + 0.05, z0b, lerp(x0, x1, f), C.hy + 0.05, lerp(z0b, z1, f), col, 1, a);
    if (f >= 1) g.lineW(x0, C.hy + 0.05, z0b, x0, C.hy + 0.05, z0b, P.core, 2, a);
  }
}

const script = {
  id: 'genius', name: 'genius.impossible', dur: DUR, tail: 1.5, pal: P,
  title: { t: 1.86, d: 0.7, text: 'IMPOSSIBLE!', scale: 1, y: 0.8, pal: [P.core, P.neon], bar: P.ink },

  // ---------------------------------------------------------------- the body: still, measured, stepped (holds, then snaps)
  body: {
    // the head reads the problem in three exact ticks (defender, rim, ball), the stance squares up to the rim in two steps
    face: [[0, 0.1], [0.12, 0.1], [0.14, 0.55, 'snap'], [0.3, 0.55], [0.32, 0.85, 'snap'], [0.46, 0.85], [0.48, 0.2, 'snap'], [T_CUT, 0.2], [1.3, 0.2], [1.32, 0.5, 'snap'], [1.5, 0.5], [1.52, 0.8, 'snap'], [T_LOCK, 0.8], [T_LOCK + 0.04, 0.55, 'snap'], [2.4, 0.4, 'io'], [DUR, 0.1, 'io']],
    turn: [[0, 0], [0.12, 0], [0.14, 0.3, 'snap'], [0.3, 0.3], [0.32, -0.2, 'snap'], [0.46, -0.2], [0.48, 0, 'snap'], [DUR, 0]],
    hip: [[0, 0], [1.3, 0], [1.32, 0.22, 'snap'], [1.5, 0.22], [1.52, 0.42, 'snap'], [T_LOCK - 0.04, 0.42], [T_LOCK, -0.15, 'snap'], [2.1, 0, 'out3']], hipLag: 0.05, hipFollow: 1,
    crouch: [[0, 0.03], [T_CUT, 0.03], [T_GRID, 0.06, 'io'], [T_LOCK - 0.08, 0.26, 'io'], [T_LOCK, 0.02, 'snap'], [T_LAND, 0.24, 'snap'], [2.15, 0.08, 'back'], [DUR, 0.03, 'io']],
    lift: [[0, 0], [T_LOCK - 0.01, 0], [T_LOCK + 0.06, 0.55, 'snap'], [T_LAND - 0.02, 0.06, 'in3'], [T_LAND, 0], [DUR, 0]],
    nod: [[0, 0], [0.14, 0.05, 'snap'], [0.32, -0.12, 'snap'], [0.48, 0.1, 'snap'], [T_CUT, 0.1], [0.92, 0.16, 'io'], [T_LOCK - 0.04, 0.2], [T_LOCK, -0.18, 'snap'], [2.1, 0.02, 'out3'], [DUR, 0, 'io']],
    lf: [[0, 0], [T_SOLVE, 0], [T_LOCK - 0.04, 0.12, 'io'], [T_LOCK, -0.06, 'snap'], [T_LAND, 0.16, 'snap'], [2.2, 0, 'out3']],
    lr: [[0, 0], [DUR, 0]],
    wide: [[0, 0.18], [T_CUT, 0.18], [T_GRID, 0.3, 'io'], [T_LOCK, 0.24, 'snap'], [T_LAND, 0.42, 'snap'], [2.4, 0.3, 'io'], [DUR, 0.18, 'io']],
    slide: [[0, [0, 0]], [DUR, [0, 0]]],
    // the strong hand: at rest, to the temple while scanned (the arm only), out along the solved line, the cutting
    // sweep on the lock, down
    hS: [[0, [0.25, 0.45, -1.6]], [T_CUT, [0.3, 0.35, -1.2], 'io'], [T_HEX, [0.45, 0.25, 1.0], 'io'], [T_SOLVE, [0.5, 0.3, 1.05]], [T_SOLVE + 0.12, [1.05, 0.3, 0.45], 'io'], [T_LOCK - 0.02, [1.05, 0.35, 0.5]], [T_LOCK + 0.06, [0.7, 1.2, 1.4], 'snap'], [T_LAND, [0.9, 0.6, -0.6], 'snap'], [2.4, [0.4, 0.4, -1.3], 'io'], [DUR, [0.25, 0.45, -1.7], 'io']],
    hW: [[0, [0.25, 0.45, -1.6]], [T_CUT, [0.3, 0.35, -1.4], 'io'], [T_GRID, [0.35, 0.4, -1.2], 'io'], [T_LOCK, [0.2, 0.7, -0.6], 'snap'], [T_LAND, [0.35, 0.8, -0.9], 'snap'], [DUR, [0.25, 0.45, -1.7], 'io']],
    pS: [[0, 0], [T_HEX, 1], [T_SOLVE, 0]], pW: [[0, 0]],
    hair: 0.6,
    // the landing: the weak foot leads out on the hop and plants first
    fS: [[0, [0.05, 0.42, 0]], [DUR, [0.05, 0.42, 0]]],
    fW: [[0, [-0.05, 0.42, 0]], [T_LOCK, [-0.05, 0.42, 0]], [T_LOCK + 0.08, [0.3, 0.6, 0.3], 'out3'], [T_LAND, [0.3, 0.7, 0], 'in3'], [2.5, [0.3, 0.7, 0]], [DUR, [-0.05, 0.42, 0], 'io']],
    fSon: [[0, 0], [0.3, 1], [2.6, 1], [DUR, 0]], fWon: [[0, 0], [0.3, 1], [2.6, 1], [DUR, 0]],
  },

  // ---------------------------------------------------------------- the camera: cuts, never drifts; no roll, ever
  lens: {
    follow: 0.5,
    z: [[0, 1], [0.38, 0.74, 'crit'], [T_CUT - 0.01, 0.76], [T_CUT, 1.5, HOLD], [T_GRID - 0.01, 1.54], [T_GRID, 1.12, HOLD], [1.32, 1.14], [1.32, 1.24, HOLD], [1.52, 1.26], [1.52, 1.36, HOLD], [T_LOCK - 0.01, 1.4], [T_LOCK + 0.03, 1.9, 'snap'], [1.88, 1.62, 'crit'], [2.16, 1.08, 'io'], [T_OUT, 1.04], [2.84, 1, 'io']],
    target: [[0, 'hero'], [0.38, 'pair:rim', 'crit'], [T_CUT - 0.01, 'pair:rim'], [T_CUT, 'hero', HOLD], [T_GRID - 0.01, 'hero'], [T_GRID, 'pair:defender', HOLD], [1.5, 'pair:defender'], [1.52, 'hero', HOLD], [2.0, 'hero'], [2.2, 'pair:rim', 'crit'], [T_OUT, 'pair:rim'], [2.82, 'hero', 'io']],
    ox: [[0, 0], [DUR, 0]],
    oy: [[0, 0], [T_CUT, 0.04, HOLD], [T_GRID, 0, HOLD], [DUR, 0]],
    roll: [[0, 0], [DUR, 0]],
    fz: [[0, 3.2], [T_CUT, 3.8, HOLD], [T_GRID, 3.0, HOLD], [T_LOCK, 3.0], [T_LOCK + 0.06, 4.2, 'snap'], [2.2, 3.2, 'io'], [DUR, 3.2]],
  },
  // no rumble: only exact impulses (each struck path, the lock up, the landing down)
  shake: [],
  kick: [...STRIKE.map((t) => ({ t, amp: 0.9, dir: 'side', f: 14 })), { t: T_LOCK, amp: 4, dir: 'up', f: 11 }, { t: T_LAND, amp: 3.2, dir: 'down', f: 12, damp: 0.6 }],

  // ---------------------------------------------------------------- light: a black court, the colour drained, a green rim
  stage: {
    col: '#020a05',
    dark: [[0, 0], [0.38, 0.3, 'out'], [T_CUT - 0.01, 0.34], [T_CUT, 0.8, HOLD], [T_GRID, 0.92, HOLD], [T_LOCK - 0.01, 0.93], [T_LOCK, 0.35, HOLD], [1.9, 0.86, 'out3'], [T_OUT, 0.7], [2.84, 0, 'io']],
    pool: [[0, 90], [T_CUT, 38, HOLD], [T_GRID, 56, HOLD], [T_LOCK - 0.01, 50], [T_LOCK, 74, HOLD], [T_OUT, 60], [2.84, 90]],
    mono: [[0, 0], [0.5, 0.7, 'io'], [T_LOCK, 0.85], [T_LOCK + 0.04, 0.3, 'snap'], [2.3, 0.5], [2.84, 0, 'io']],
    bars: [[0, 0], [T_CUT, 0.12, HOLD], [T_OUT, 0.12], [2.84, 0, 'io']],
    rimCol: P.neon, rim: [[0, 0], [T_CUT, 0.5, HOLD], [T_LOCK, 0.7], [T_LOCK + 0.01, 1, HOLD], [2.2, 0.4], [2.84, 0]],
    floorCol: P.mid, floor: [[0, 0], [T_GRID, 0.15, HOLD], [T_LOCK, 0.6, HOLD], [2.2, 0.15], [DUR, 0]],
    floorR: [[0, 3], [T_LOCK, 9, HOLD], [DUR, 3]],
    vignCol: '#010603', vign: [[0, 0], [T_CUT, 0.62, HOLD], [T_OUT, 0.62], [2.84, 0, 'io']],
  },
  // the live outline: barely moving - a cold, exact edge
  aura: {
    k: [[0, 0], [T_CUT, 0.3, HOLD], [T_GRID, 0.45, HOLD], [T_LOCK - 0.01, 0.5], [T_LOCK, 1.0, HOLD], [2.1, 0.45], [2.84, 0, 'io']],
    h: 3, amp: 0.1, speed: 0.25, side: 1, w: 1, alpha: 0.6, cols: [P.core, P.neon, P.mid, P.dark, P.ink],
  },
  flash: [{ t: T_LOCK, d: 0.03, col: '#eafff0', a: 0.55 }],
  // no impact frame: the climax device is the grid itself - every cell line goes white at once and the hexagon
  // collapses into his chest (the answer locks); a frame of brackets snaps tight on him
  lines: [],
  plant: {
    only: 'W', sfx: 'live.genius.land', v: 0.8,
    fx: [{ d: 0.5, pass: 'ground', tag: 'waves', fn: (g, lt, C, it) => { for (let k = 0; k < 3; k++) { const r = 0.5 + k * 0.6 + lt * 3, a = (1 - sat(lt / 0.45)) * (k < Math.floor(lt / 0.06) + 1 ? 1 : 0); g.ring({ x: it.x, y: it.y, r, w: 1, col: k ? P.mid : P.neon, alpha: a, kind: 'poly', n: 4, rot: Math.PI / 4 }); } } }],
  },

  cues: [
    { t: 0.02, sfx: 'live.genius.boot', v: 0.6 },
    ...[0.14, 0.32, 0.48].map((t, i) => ({ t, sfx: 'live.genius.tick', v: 0.6, pitch: 1 + i * 0.12 })),
    { t: T_CUT, sfx: 'live.genius.cut', v: 0.8 },
    { t: T_SCAN, sfx: 'live.genius.scan', v: 0.7 },
    { t: T_HEX, sfx: 'live.genius.hex', v: 0.75 },
    { t: T_GRID, sfx: 'live.genius.grid', v: 0.7 },
    ...STRIKE.map((t, i) => ({ t, sfx: 'live.genius.strike', v: 0.75, pitch: 1 - i * 0.08 })),
    { t: T_SOLVE + 0.02, sfx: 'live.genius.solve', v: 0.8 },
    { t: T_LOCK, sfx: 'live.genius.lock', v: 1 },
    // the prediction: his own body, ahead of him on the line, where he will be (fades)
    { t: 1.86, ghost: { col: P.cyan, tint: 0.75, life: 0.55, alpha: 0.5, hold: 0.16, dx: 2.6, vx: 1.2 }, at: T_LAND },
    { t: 2.12, sfx: 'live.genius.drain', v: 0.5 },
  ],

  fx: [
    // -- ESTABLISHMENT: four corner brackets closing on him in three steps
    { t: 0.06, d: T_CUT - 0.06, pass: 'back', tag: 'light', fn: (g, lt, C) => {
      const k = step(lt / 0.42, 3), r = 6 - 3.4 * k, a = 0.85 * sat(lt / 0.04), L = 0.9;
      for (const [sx, sy] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
        const x = C.x + sx * r, y = C.y + sy * r * 0.6;
        g.lineW(x, y, 0.05, x - sx * L, y, 0.05, P.neon, 1, a); g.lineW(x, y, 0.05, x, y - sy * L * 0.6, 0.05, P.neon, 1, a);
      }
    } },
    // -- the reading: a short tick line from his head toward what he reads (defender, rim, ball), one per head tick
    ...[[0.14, 'defender'], [0.32, 'rim'], [0.48, 'ball']].map(([t, nm]) => ({ t, d: 0.16, pass: 'front', tag: 'light', fn: (g, lt, C) => {
      const h = C.joint ? C.joint('head', J) : { x: C.hx, y: C.hy, z: 5.6 }, s = C.subject ? C.subject(nm, S1) : null; if (!s) return;
      const k = sat(lt / 0.05), a = 1 - sat((lt - 0.08) / 0.08), x = lerp(h.x, s.x, 0.35 * k), y = lerp(h.y, s.y, 0.35 * k), z = lerp(h.z, s.z, 0.35 * k);
      g.lineW(h.x, h.y, h.z, x, y, z, P.neon, 1, a); tick(g, x, y, z, P.core, a, 0.2);
    } })),
    // -- ANTICIPATION: the scan line (a 1 px bar sweeping head to feet, a faint trail), marking the joints it passes
    { t: T_SCAN, d: 0.34, pass: 'front', tag: 'light', fn: (g, lt, C) => {
      const k = sat(lt / 0.3), z = lerp(7.2, 0.1, k), a = 1 - sat((lt - 0.3) / 0.04);
      for (let j = 0; j < 4; j++) { const zz = z + j * 0.35; if (zz > 7.4) continue; g.lineW(C.hx - 1.5, C.hy + 0.3, zz, C.hx + 1.5, C.hy + 0.3, zz, j ? P.mid : P.cyan, 1, a * (j ? 0.5 / j : 1)); }
      g.lineW(C.hx - 1.7, C.hy + 0.3, z, C.hx - 1.5, C.hy + 0.3, z, P.core, 2, a); g.lineW(C.hx + 1.5, C.hy + 0.3, z, C.hx + 1.7, C.hy + 0.3, z, P.core, 2, a);
    } },
    { t: T_SCAN, d: T_LOCK - T_SCAN + 0.06, pass: 'front', tag: 'sparks', fn: (g, lt, C) => {
      if (!C.joint) return;
      const zs = lerp(7.2, 0.1, sat(lt / 0.3)), col = T_LOCK - T_SCAN;
      for (const nm of ['head', 'handS', 'handW', 'kneeS', 'kneeW', 'footW']) {
        const j = C.joint(nm, J); if (j.z < zs) continue;
        const on = lt < col ? 1 : 1 - sat((lt - col) / 0.05);
        tick(g, lerp(j.x, C.hx, lt > col ? sat((lt - col) / 0.05) : 0), j.y + 0.1, lerp(j.z, 3.8, lt > col ? sat((lt - col) / 0.05) : 0), nm === 'head' ? P.cyan : P.neon, 0.9 * on, 0.18);
      }
    } },
    // -- the hexagon snaps round him side by side, holds, and collapses into his chest on the lock
    { t: T_HEX, d: T_LOCK - T_HEX + 0.08, pass: 'split', tag: 'energy', fn: (g, lt, C) => {
      const T = T_HEX + lt, n = Math.floor(lt / 0.022) + 1, r = T < T_LOCK ? 2.7 : 2.7 * (1 - sat((T - T_LOCK) / 0.06));
      if (g.pass === 'back' && T < T_LOCK && r > 0.05) { hexagon(g, C, n, r, T >= T_LOCK - 0.1 ? P.core : P.cyan, 0.9, 3.1); hexagon(g, C, n - 1, r + 0.25, P.mid, 0.5, 3.1); }
      if (g.pass === 'front' && T >= T_LOCK && r > 0.05) hexagon(g, C, 6, r, P.hot, 1, 3.6);
    } },
    // -- the meter: a vertical bar beside him, 8 cells, filling one cell at a time; full on the lock, then empties
    { t: T_SCAN, d: T_LOCK - T_SCAN + 0.5, pass: 'back', tag: 'light', fn: (g, lt, C) => {
      const T = T_SCAN + lt, full = T < T_LOCK ? Math.floor(sat((T - T_SCAN) / (T_LOCK - T_SCAN - 0.04)) * 8) : 8 - Math.floor(sat((T - T_LOCK - 0.1) / 0.3) * 8);
      const x = C.hx - (C.m || 1) * 2.4, y = C.hy + 0.2, a = sat(lt / 0.04);
      g.lineW(x - 0.25, y, 0.6, x - 0.25, y, 7.0, P.dark, 1, a); g.lineW(x + 0.25, y, 0.6, x + 0.25, y, 7.0, P.dark, 1, a);
      for (let i = 0; i < full; i++) { const z = 0.9 + i * 0.75; g.lineW(x - 0.1, y, z, x + 0.1, y, z, i === 7 ? P.core : i > 4 ? P.cyan : P.neon, 2, a); }
    } },
    // -- ESCALATION: the floor grid steps out ring by ring, flashes white on the lock, drains from the far cells in
    { t: T_GRID, d: T_OUT - T_GRID + 0.1, pass: 'back', tag: 'ground', fn: (g, lt, C) => {
      const T = T_GRID + lt, rings = Math.min(GN, Math.floor(lt / 0.05) + 1);
      if (T >= T_LOCK && T < T_LOCK + 0.1) grid(g, C, GN, 0.95, P.core);
      else grid(g, C, rings, T < T_LOCK ? 0.85 : 0.7, P.mid, T > 1.95 ? step((T - 1.95) / 0.5, 7) : 0);
    } },
    // -- three predicted paths from the defender's feet, struck out one by one (a cross at each end, then dark)
    ...[0, 1, 2].map((i) => ({ t: T_GRID + 0.08 + i * 0.05, d: STRIKE[i] - T_GRID - 0.08 - i * 0.05 + 0.3, pass: 'back', tag: 'energy', fn: (g, lt, C) => {
      const T = T_GRID + 0.08 + i * 0.05 + lt, struck = T >= STRIKE[i], k = sat(lt / 0.12);
      const end = path(g, C, i, k, struck ? P.dark : P.neon, struck ? 0.8 * (1 - sat((T - STRIKE[i]) / 0.3)) : 0.9);
      if (struck) { const a = 1 - sat((T - STRIKE[i] - 0.15) / 0.15); g.lineW(end.x - 0.5, end.y - 0.4, 0.05, end.x + 0.5, end.y + 0.4, 0.05, P.core, 1, a); g.lineW(end.x - 0.5, end.y + 0.4, 0.05, end.x + 0.5, end.y - 0.4, 0.05, P.core, 1, a); }
    } })),
    // -- the solved line: his feet to the rim, ticks every 2 ft, drawn in the escalation, white on the lock, kept dotted
    { t: T_SOLVE, d: T_OUT - T_SOLVE + 0.2, pass: 'ground', tag: 'energy', fn: (g, lt, C) => {
      const S = scene(C), T = T_SOLVE + lt, u = sat(lt / 0.14), a = T > 2.3 ? 1 - sat((T - 2.3) / 0.3) : 1;
      g.floorLine({ x0: C.x, y0: C.y, x1: S.rx, y1: S.ry, u, col: T >= T_LOCK && T < T_LOCK + 0.12 ? P.hot : P.cyan, w: T >= T_LOCK && T < T_LOCK + 0.12 ? 2 : 1, ticks: 2, dash: T > T_LOCK + 0.12 ? 0.5 : 0, alpha: a });
    } },
    // -- CLIMAX: the cyan arc cut off the real hand, a thin square ring on the floor, small exact shards
    { t: T_LOCK, d: 0.26, pass: 'front', tag: 'sparks', fn: (g, lt, C) => {
      const h = C.joint ? C.joint('handS', J) : { x: C.hx, y: C.hy, z: 5 }, k = sat(lt / 0.06), a = 1 - sat((lt - 0.08) / 0.18);
      g.curved({ x: C.hx, y: C.hy + 0.2, z: 4.0, r: 2.6, a0: -2.6 + (C.m || 1) * 0.3, span: 2.4 * k, w: 2, sq: 0.9, col: P.cyan, alpha: a });
      g.curved({ x: C.hx, y: C.hy + 0.2, z: 4.0, r: 2.75, a0: -2.6 + (C.m || 1) * 0.3, span: 2.2 * k, w: 1, sq: 0.9, col: P.core, alpha: a });
      g.glint({ x: h.x, y: h.y, z: h.z, lt, dur: 0.14, r: 6, col: P.core, glow: P.cyan });
    } },
    { t: T_LOCK, d: 0.3, pass: 'front', tag: 'light', fn: (g, lt, C) => {
      const r = lerp(4.5, 1.7, sat(lt / 0.04)), a = 1 - sat((lt - 0.16) / 0.14), L = 0.7;
      for (const [sx, sz] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { const x = C.hx + sx * r, z = 3.4 + sz * r / 0.42 * 0.55; g.lineW(x, C.hy + 0.3, z, x - sx * L, C.hy + 0.3, z, P.hot, 2, a); g.lineW(x, C.hy + 0.3, z, x, C.hy + 0.3, z - sz * L / 0.42, P.hot, 2, a); }
    } },
    { t: T_LOCK, d: 0.45, pass: 'ground', tag: 'waves', fn: (g, lt, C) => g.wave({ x: C.x, y: C.y, lt, dur: 0.4, r0: 0.4, r1: 7, w0: 1, w1: 1, ease: 'out3', kind: 'poly', n: 4, rot: Math.PI / 4, cols: [P.core, P.cyan, P.neon, P.mid] }) },
    { t: T_LOCK, d: 0.5, pass: 'split', tag: 'sparks', fn: (g, lt, C) => g.parts({ x: C.hx, y: C.hy, z: [2.5, 5], lt, n: 8, seed: C.seed + 52, shape: 'digi', r: [0.3, 0.8], speed: [5, 9], up: [0, 1], drag: 5, grav: 0, life: [0.2, 0.36], size: [1, 2], cols: [P.core, P.neon, P.cyan], core: P.cyan, dark: P.mid, split: true }) },
  ],

  // the sounds: pure tones, clean square ticks, no noise bursts (synthesized here, original - never a voice)
  sounds: {
    // boot: a soft rising sine pair, a fifth apart
    'live.genius.boot': (s) => { s.osc('sine', 330, 440, 0.3, { gain: 0.03, attack: 0.05 }); s.osc('sine', 495, 660, 0.3, { gain: 0.02, attack: 0.05 }); return 0.32; },
    // a read: one short square blip
    'live.genius.tick': (s) => { s.osc('square', 1568, 1568, 0.025, { gain: 0.03, lp: 5000 }); s.osc('sine', 3136, 3136, 0.012, { gain: 0.01 }); return 0.03; },
    // the cut: a hard click and a low sine step (nothing swells)
    'live.genius.cut': (s) => { s.osc('square', 2093, 2093, 0.01, { gain: 0.05 }); s.osc('sine', 98, 98, 0.18, { gain: 0.08 }); return 0.2; },
    // the scan: a pure sine gliding down (head to feet), with three faint stepped blips
    'live.genius.scan': (s) => { s.osc('sine', 2400, 600, 0.3, { gain: 0.03 }); for (let i = 0; i < 3; i++) s.osc('square', 1760 - i * 220, 1760 - i * 220, 0.02, { gain: 0.012, at: i * 0.1, lp: 4000 }); return 0.32; },
    // the hexagon: six rising square steps, one per side
    'live.genius.hex': (s) => { s.arp([880, 988, 1109, 1175, 1319, 1480], 0.022, { type: 'square', gain: 0.022, lp: 3500 }); s.osc('sine', 1480, 1480, 0.12, { gain: 0.015, at: 0.13 }); return 0.26; },
    // the grid: a low exact pulse train
    'live.genius.grid': (s) => { for (let i = 0; i < 4; i++) s.osc('sine', 220, 220, 0.04, { gain: 0.04, at: i * 0.05 }); s.osc('sine', 110, 110, 0.4, { gain: 0.03, attack: 0.05 }); return 0.42; },
    // a struck path: a short descending two-step (wrong)
    'live.genius.strike': (s) => { s.osc('square', 740, 740, 0.03, { gain: 0.022, lp: 3000 }); s.osc('square', 554, 554, 0.04, { gain: 0.022, at: 0.035, lp: 3000 }); return 0.08; },
    // the solve: the answer - a clean rising major arpeggio
    'live.genius.solve': (s) => { s.arp([659, 830, 988, 1319], 0.035, { type: 'sine', gain: 0.04 }); s.osc('triangle', 330, 330, 0.18, { gain: 0.02, attack: 0.02 }); return 0.2; },
    // the lock: a square chord struck at once, a high clean ping, a short sub under it (no rumble)
    'live.genius.lock': (s) => {
      s.osc('square', 1319, 1319, 0.05, { gain: 0.04, lp: 6000 }); s.osc('square', 1661, 1661, 0.05, { gain: 0.03, lp: 6000 }); s.osc('square', 1976, 1976, 0.05, { gain: 0.03, lp: 6000 });
      s.osc('sine', 2637, 2637, 0.4, { gain: 0.035, at: 0.01 });
      s.osc('sine', 82, 55, 0.22, { gain: 0.2, at: 0.005 });
      return 0.42;
    },
    // the landing: a dull exact knock
    'live.genius.land': (s) => { s.osc('sine', 160, 70, 0.08, { gain: 0.14 }); s.osc('square', 3136, 3136, 0.008, { gain: 0.02 }); return 0.09; },
    // the drain: the pulse train reversed, fading
    'live.genius.drain': (s) => { for (let i = 0; i < 5; i++) s.osc('sine', 880 - i * 110, 880 - i * 110, 0.035, { gain: 0.02 * (1 - i * 0.15), at: i * 0.06 }); return 0.33; },
  },
};

// ---------------------------------------------------------------- the ultimate overlay (Decline, a3; registered by fx.js)
// Genius's language: squares, grids, reticles, exact lines; nothing round and soft. The start snaps a square frame round
// him and a patch of grid under him; a step blinks a reticle tick; a hit closes a reticle (circle + cross) on the beat;
// the finish (the steal) is the grid itself: cells light outward in steps from the spot (a square wave, not a ring),
// a reticle locks, one straight line from the spot to him.
const reticle = (g, x, y, z, r, col, a) => { g.ring({ x, y, z, r, w: 1, col, alpha: a, sq: 1, kind: 'dash', n: 8, frac: 0.7 }); g.lineW(x - r * 1.4, y, z, x - r * 0.5, y, z, col, 1, a); g.lineW(x + r * 0.5, y, z, x + r * 1.4, y, z, col, 1, a); g.lineW(x, y, z - r * 1.4 / 0.42, x, y, z - r * 0.5 / 0.42, col, 1, a); g.lineW(x, y, z + r * 0.5 / 0.42, x, y, z + r * 1.4 / 0.42, col, 1, a); };
const cells = (g, x, y, n, a, col) => { for (let i = -n; i <= n; i++) for (let j = -n; j <= n; j++) { if (Math.max(Math.abs(i), Math.abs(j)) !== n) continue; const cx = x + i * CELL, cy = y + j * CELL * 0.75; g.lineW(cx - CELL / 2, cy - CELL * 0.37, 0.02, cx + CELL / 2, cy - CELL * 0.37, 0.02, col, 1, a); g.lineW(cx - CELL / 2, cy + CELL * 0.37, 0.02, cx + CELL / 2, cy + CELL * 0.37, 0.02, col, 1, a); g.lineW(cx - CELL / 2, cy - CELL * 0.37, 0.02, cx - CELL / 2, cy + CELL * 0.37, 0.02, col, 1, a); g.lineW(cx + CELL / 2, cy - CELL * 0.37, 0.02, cx + CELL / 2, cy + CELL * 0.37, 0.02, col, 1, a); } };
export function ULT_KIT() {
  return {
    stage: { dark: 0.48, pool: 44, rim: 0.7, rimCol: P.neon, floor: 0.12, floorCol: P.mid },
    trail: { col: P.cyan, tint: 0.7, life: 0.14, alpha: 0.4, step: 2.2 },
    // ambient: a small square frame turning in quarter steps at his feet
    fx: [{ t: 0, pass: 'ground', tag: 'ground', fn: (g, lt, C) => { if (C.env < 0.05) return; g.ring({ x: C.hx, y: C.hy, r: 1.3, w: 1, col: P.neon, alpha: 0.6 * C.env, kind: 'poly', n: 4, rot: Math.PI / 4 + Math.floor(lt * 2) * (Math.PI / 8) }); } }],
    start: () => [
      { t: 0, d: 0.5, pass: 'ground', tag: 'ground', fn: (g, lt, C, b) => { const a = 1 - sat((lt - 0.3) / 0.2); for (let n = 0; n <= Math.min(2, Math.floor(lt / 0.06)); n++) cells(g, b.x, b.y, n, a * (1 - n * 0.25), n ? P.mid : P.neon); } },
      { t: 0, d: 0.3, pass: 'front', tag: 'light', fn: (g, lt, C, b) => hexagon(g, { hx: b.x, hy: b.y }, Math.floor(lt / 0.02) + 1, 1.5, P.cyan, 1 - sat((lt - 0.2) / 0.1), (b.z || 0) + 3.3) },
    ],
    step: () => [{ t: 0, d: 0.2, pass: 'front', tag: 'light', fn: (g, lt, C, b) => tick(g, b.x, b.y, (b.z || 0) + 3.6, P.neon, 1 - sat(lt / 0.2), 0.3) }],
    hit: () => [{ t: 0, d: 0.3, pass: 'front', tag: 'light', fn: (g, lt, C, b) => reticle(g, b.x, b.y, (b.z || 0) + 3.4, lerp(1.6, 0.6, sat(lt / 0.1)), lt < 0.1 ? P.neon : P.core, 1 - sat((lt - 0.18) / 0.12)) }],
    finish: () => [
      // the grid lights out from the spot, ring of cells by ring of cells, and drains
      { t: 0, d: 0.9, pass: 'ground', tag: 'ground', fn: (g, lt, C, b) => { const m = Math.min(4, Math.floor(lt / 0.05)); for (let n = 0; n <= m; n++) { const age = lt - n * 0.05, a = (1 - sat((age - 0.15) / 0.5)) * (1 - n * 0.15); cells(g, b.x, b.y, n, a, n === m ? P.core : P.neon); } } },
      // the reticle locks on the spot
      { t: 0, d: 0.5, pass: 'front', tag: 'light', fn: (g, lt, C, b) => reticle(g, b.x, b.y, (b.z || 0) + 3.4, lerp(2.2, 0.7, sat(lt / 0.08)), P.core, 1 - sat((lt - 0.3) / 0.2)) },
      // one straight line from the spot to him (the answer), white then green
      { t: 0.02, d: 0.5, pass: 'ground', tag: 'energy', fn: (g, lt, C, b) => { if (Math.hypot(C.hx - b.x, C.hy - b.y) < 0.8) return; g.floorLine({ x0: b.x, y0: b.y, x1: C.hx, y1: C.hy, u: sat(lt / 0.05), col: lt < 0.1 ? P.hot : P.cyan, w: lt < 0.1 ? 2 : 1, ticks: 2, alpha: 1 - sat((lt - 0.3) / 0.2) }); } },
      { t: 0, d: 0.12, pass: 'front', tag: 'light', fn: (g, lt, C, b) => tick(g, b.x, b.y, (b.z || 0) + 3.4, P.hot, 1, 0.5) },
    ],
    // a blink: the exact path as a ticked line with square end marks
    dash: () => [{ t: 0, d: 0.4, pass: 'ground', tag: 'waves', fn: (g, lt, C, b) => { const a = 1 - sat(lt / 0.4); g.floorLine({ x0: b.x, y0: b.y, x1: b.x1, y1: b.y1, u: sat(lt / 0.04), col: P.cyan, ticks: 1.5, alpha: a }); for (const [x, y] of [[b.x, b.y], [b.x1, b.y1]]) g.ring({ x, y, r: 0.6, w: 1, col: P.neon, alpha: a, kind: 'poly', n: 4, rot: Math.PI / 4 }); } }],
  };
}

export default script;
