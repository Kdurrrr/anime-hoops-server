// live/scripts/lock.js - LOCK's Awakening, "Only Defender", with the real player.
// The idea: A VAULT DOOR, not an explosion. He drops into a wide defensive stance, palms open, and the court around
// him takes a hexagonal lattice that draws itself outward cell by cell. Flat hexagonal plates rise one after another in
// a ring, chains are pulled taut between them, and the last plate closes. A held beat. Then he claps and stamps: the
// plates lock with one heavy clank, the floor is squeezed INWARD once, a slow pulse rolls out through the lattice, and
// the lattice stays dimly lit.
// Reference (docs/research/cine-vfx-breakdown.md s.11, observed): a long dim hold, one violet frame, chain links around
// the body, violet lightning, white vertical light bars, black shards on the floor afterwards.
// Adapted: the lattice, plates, chains and the inward compression are ours. No eyes, no faces.
import { TAU, sat, lerp } from '../kit.js';
import { line } from '../../fx/raster.js';

const P = { core: '#f1ebff', hot: '#c4aeff', mid: '#8a5cf0', deep: '#4a2596', dark: '#1a0b38', ink: '#07030e', bright: '#c4aeff' };
const SMOKE = ['#9a8cb8', '#42305f', '#150a26'];
const HOLD = 'hold';
const GS = 0.62;                                   // floor squash
const T_PLATE = 1.25, T_STEP = 0.17, T_CLAP = 2.85, T_LAT = 0.6;
const PA = [195, 255, 315, 15, 75, 135].map((d) => (d / 180) * Math.PI);            // plate angles, in the order they rise
const o3 = (u) => 1 - (1 - sat(u)) ** 3;
const fl = (C, gx, gy) => ({ x: C.x + gx, y: C.y + gy * GS });                       // a floor point (feet) around him

// ---------------------------------------------------------------- the lattice: hexagonal cells drawn edge by edge
const LR = 1.0;                                                                       // cell size (feet)
const CELLS = (() => {
  const out = [];
  for (let q = -3; q <= 3; q++) for (let r = -3; r <= 3; r++) {
    const d = Math.max(Math.abs(q), Math.abs(r), Math.abs(q + r)); if (d > 3) continue;
    const gx = 1.5 * LR * q, gy = Math.sqrt(3) * LR * (r + q / 2);
    out.push({ gx, gy, d, h: ((q * 73 + r * 151 + 9) % 17) / 17, dist: Math.hypot(gx, gy) });
  }
  return out;
})();
function lattice(g, C, T, a0) {
  const lt = T - T_LAT, flashK = T >= T_CLAP && T < T_CLAP + 0.1 ? 1 : 0;
  const rp = T >= T_CLAP + 0.28 ? lerp(0.8, 7, o3((T - T_CLAP - 0.28) / 0.95)) : -9;     // the slow pulse rolling out
  for (const k of CELLS) {
    const ts = 0.2 * k.d + 0.08 * k.h, u = sat((lt - ts) / 0.24); if (u <= 0) continue;
    const lit = T >= T_CLAP ? sat(1 - Math.abs(k.dist - rp) / 1.3) : 0;
    let col = P.mid, al = a0 * (T < T_CLAP ? 0.5 : 0.42);
    if (lt - ts < 0.14) { col = P.core; al = a0 * 0.95; }                             // the edge being drawn is bright
    else if (T < T_CLAP) { al = a0 * (0.42 + 0.14 * k.h); col = k.h > 0.7 ? P.hot : P.mid; }
    if (flashK) { col = P.core; al = a0; }
    else if (lit > 0.05) { col = lit > 0.55 ? P.core : P.hot; al = a0 * (0.55 + 0.45 * lit); }
    const n = u * 6;
    for (let e = 0; e < 6 && e < n; e++) {
      const A = (e / 6) * TAU, B = ((e + 1) / 6) * TAU, f = Math.min(1, n - e), R = LR * 0.9;
      const p = fl(C, k.gx + Math.cos(A) * R, k.gy + Math.sin(A) * R), q = fl(C, k.gx + lerp(Math.cos(A), Math.cos(B), f) * R, k.gy + lerp(Math.sin(A), Math.sin(B), f) * R);
      g.lineW(p.x, p.y, 0, q.x, q.y, 0, col, 1, al);
    }
  }
}

// ---------------------------------------------------------------- plates and chains
const PH = 28;                                                                         // a plate stands this many px
// where plate i is at time T (screen px)
function pp(g, C, i, T) {
  const a = PA[i], t0 = T_PLATE + T_STEP * i, e = o3((T - t0) / 0.36);
  const snap = T >= T_CLAP ? o3((T - T_CLAP) / 0.07) : 0;
  const rr = lerp(4.7, 3.8, o3((T - t0) / 0.55)) - 0.32 * snap;
  const sink = T > 3.2 ? o3((T - 3.2) / 0.7) : 0;
  const x = C.x + Math.cos(a) * rr, y = C.y + Math.sin(a) * rr * GS;
  return { px: g.X(x), base: g.Y(y, 0), e: e * (1 - sink), front: Math.sin(a) > 0, wf: Math.max(0.55, Math.abs(Math.sin(a))), a, x, y, t0, sink };
}
function plate(g, C, i, T) {
  const p = pp(g, C, i, T);
  if ((g.pass === 'front') !== p.front || p.e <= 0.02) return;
  const c = g.c, hh = Math.max(1, Math.round((PH / 2) * p.e)), hw = Math.max(2, Math.round(12 * p.wf)), cx = Math.round(p.px), cy = Math.round(p.base) - hh - 1;
  const flash = (T >= p.t0 + 0.34 && T < p.t0 + 0.44) || (T >= T_CLAP && T < T_CLAP + 0.1);
  const rattle = T >= T_CLAP && T < T_CLAP + 0.4 ? (Math.floor(T * 60) & 1 ? 1 : -1) * Math.round(2 * (1 - (T - T_CLAP) / 0.4)) : 0;
  const ox = cx + rattle;
  // the faint dithered fill (a checker: half the pixels), lighter on the near side so he stays readable
  c.globalAlpha = p.front ? 0.2 : 0.34; c.fillStyle = flash ? P.hot : P.deep;
  for (let y = -hh; y <= hh; y++) {
    const ay = Math.abs(y), half = ay <= hh / 2 ? hw : Math.floor(hw * (hh - ay) / (hh / 2 || 1));
    for (let x = -half + ((y + i) & 1); x <= half; x += 2) c.fillRect(ox + x, cy + y, 1, 1);
  }
  // the frame
  const v = [[0, -hh], [hw, -hh / 2], [hw, hh / 2], [0, hh], [-hw, hh / 2], [-hw, -hh / 2]];
  c.globalAlpha = p.front ? 0.8 : 1; c.fillStyle = flash ? P.core : P.hot;
  for (let k = 0; k < 6; k++) { const A = v[k], B = v[(k + 1) % 6]; line(c, ox + A[0], cy + A[1], ox + B[0], cy + B[1], 1); }
  if (hh > 8 && hw > 4) {                                                              // an inner frame, dimmer
    c.globalAlpha = p.front ? 0.45 : 0.7; c.fillStyle = flash ? P.hot : P.mid;
    for (let k = 0; k < 6; k++) { const A = v[k], B = v[(k + 1) % 6]; line(c, ox + Math.round(A[0] * 0.6), cy + Math.round(A[1] * 0.6), ox + Math.round(B[0] * 0.6), cy + Math.round(B[1] * 0.6), 1); }
  }
  // a bright foot on the floor, and one pixel travelling the edge during the held beat
  c.globalAlpha = flash ? 1 : 0.55; c.fillStyle = flash ? P.core : P.hot; c.fillRect(ox - hw, Math.round(p.base), hw * 2 + 1, 1);
  if (T > 2.3 && T < T_CLAP + 0.5 && p.e > 0.9) {
    const s = ((T * 0.9 + i / 6) % 1) * 6, k = Math.floor(s) % 6, f = s - Math.floor(s), A = v[k], B = v[(k + 1) % 6];
    c.fillStyle = P.core; c.fillRect(ox + Math.round(lerp(A[0], B[0], f)), cy + Math.round(lerp(A[1], B[1], f)), 2, 2);
  }
  const l = g.l; if (l) { l.globalAlpha = 0.07 * p.e * (flash ? 2.2 : 1); l.fillStyle = P.mid; l.fillRect(ox - hw, cy - hh, hw * 2 + 1, hh * 2 + 1); l.globalAlpha = 1; }
  c.globalAlpha = 1;
}
// a chain of short links between two screen points, slack (sag px) pulled taut
function chain(g, x0, y0, x1, y1, sag, col, col2, a) {
  const c = g.c, L = Math.hypot(x1 - x0, y1 - y0), n = Math.max(3, Math.round(L / 4.2));
  c.globalAlpha = a;
  for (let k = 0; k < n; k++) {
    const u0 = k / n, u1 = (k + 0.78) / n;
    const ax = lerp(x0, x1, u0), ay = lerp(y0, y1, u0) + sag * 4 * u0 * (1 - u0), bx = lerp(x0, x1, u1), by = lerp(y0, y1, u1) + sag * 4 * u1 * (1 - u1);
    if (k & 1) { c.fillStyle = col2; line(c, ax, ay, bx, by, 1); c.fillRect(Math.round((ax + bx) / 2), Math.round((ay + by) / 2) - 1, 1, 3); }
    else { c.fillStyle = col; line(c, ax, ay, bx, by, 2); }
  }
  c.globalAlpha = 1;
}
function chains(g, C, T) {
  const tight = o3((T - 2.0) / 0.5), kick = T >= T_CLAP && T < T_CLAP + 0.12;
  const k0 = T >= 3.2 ? 1 - o3((T - 3.2) / 0.7) : 1;
  for (let i = 0; i < 6; i++) {
    const A = pp(g, C, i, T), B = pp(g, C, (i + 1) % 6, T), j = (i + 1) % 6;
    const born = Math.min(T_PLATE + T_STEP * j, T_PLATE + T_STEP * 5) + 0.3; if (T < born || A.e < 0.6 || B.e < 0.6 || k0 <= 0.02) continue;
    const front = (Math.sin(PA[i]) + Math.sin(PA[j])) > 0; if ((g.pass === 'front') !== front) continue;
    const grow = sat((T - born) / 0.18), sag = 7 * (1 - tight) * (1 - T_CLAP * 0) + (T >= T_CLAP ? 0 : 0);
    for (const [za, zb] of [[0.28, 0.28], [0.72, 0.72]]) {
      const ya = A.base - PH * za * A.e, yb = B.base - PH * zb * B.e, dx = B.px - A.px, dy = yb - ya, dl = Math.hypot(dx, dy) || 1;
      const sx = A.px + (dx / dl) * 11 * A.wf, sy = ya + (dy / dl) * 11 * A.wf, ex = B.px - (dx / dl) * 11 * B.wf, ey = yb - (dy / dl) * 11 * B.wf;
      chain(g, sx, sy, lerp(sx, ex, grow), lerp(sy, ey, grow), sag, kick ? P.core : P.hot, kick ? P.hot : P.mid, (front ? 0.85 : 1) * k0);
    }
  }
}

const PLATE_FX = (i) => ({ t: 0, d: 3.96, pass: 'split', tag: 'props', fn: (g, lt, C) => plate(g, C, i, lt) });

export default {
  id: 'lock', name: 'lock.onlyDefender', dur: 4.0, tail: 2.5, pal: P,
  title: { t: 3.0, d: 0.9, text: 'ONLY DEFENDER', scale: 2, y: 0.8, pal: ['#ffffff', P.hot], bar: P.mid },

  // ---------------------------------------------------------------- the body: low, wide, open hands; then a clap and a stamp
  body: {
    face: [[0, 0.22], [0.5, 0, 'io'], [4.0, 0]],
    crouch: [[0, 0.05], [0.4, 0], [1.1, 0.74, 'io'], [2.6, 0.84, 'io'], [2.74, 0.68, 'io'], [T_CLAP, 0.98, 'snap'], [3.25, 0.8, 'back'], [3.7, 0.5, 'io'], [4.0, 0.1]],
    wide: [[0, 0], [1.1, 0.7, 'io'], [2.6, 0.8], [T_CLAP, 0.96, 'snap'], [3.5, 0.76, 'io'], [3.75, 0.3], [4.0, 0]],
    lf: [[0, 0], [1.1, 0.1, 'io'], [2.74, -0.04, 'io'], [T_CLAP, 0.3, 'snap'], [3.3, 0.14, 'out3'], [3.7, 0.04], [4.0, 0]],
    nod: [[0, 0.3], [0.5, 0.8], [2.7, 0.55, 'io'], [2.78, 0.1, 'io'], [T_CLAP, 0.95, 'snap'], [3.4, 0.5, 'out3'], [4.0, 0.1]],
    jit: [[0.4, 0], [2.4, 0.006], [2.7, 0.03, 'in'], [T_CLAP, 0, HOLD], [4.0, 0]],
    twist: [[0, 0], [2.74, 0.1, 'io'], [T_CLAP, -0.12, 'snap'], [3.4, 0, 'out3']],
    // arms: open and out, palms up (a defender's spread); wider and a little higher as he gathers; then together in front
    hS: [[0, [0.2, 0.5, -1.9]], [0.5, [0.2, 0.5, -1.9]], [1.1, [0.5, 1.75, -0.55], 'out3'], [2.5, [0.5, 1.85, -0.45], 'io'], [2.74, [0.3, 2.25, 0.05], 'io3'], [T_CLAP, [1.0, 0.1, -0.6], 'snap'], [3.1, [0.9, 0.5, -1.2], 'out3'], [3.6, [0.4, 0.9, -1.5]], [4.0, [0.2, 0.5, -1.9]]],
    hW: [[0, [0.2, 0.5, -1.9]], [0.5, [0.2, 0.5, -1.9]], [1.1, [0.5, 1.75, -0.55], 'out3'], [2.5, [0.5, 1.85, -0.45], 'io'], [2.74, [0.3, 2.25, 0.05], 'io3'], [T_CLAP, [1.0, 0.1, -0.6], 'snap'], [3.1, [0.9, 0.5, -1.2], 'out3'], [3.6, [0.4, 0.9, -1.5]], [4.0, [0.2, 0.5, -1.9]]],
    pS: [[0, 1]], pW: [[0, 1]],
    fS: [[0, [0.05, 0.5, 0]], [1.1, [0.05, 0.92, 0], 'io'], [2.6, [0.05, 0.95, 0]], [2.76, [0.08, 0.8, 0.7], 'io3'], [T_CLAP, [0.12, 0.95, 0], 'snap'], [3.7, [0.1, 0.8, 0]], [4.0, [0.05, 0.5, 0]]],
    fW: [[0, [-0.05, 0.5, 0]], [1.1, [-0.05, 0.92, 0], 'io'], [2.6, [-0.05, 0.95, 0]], [T_CLAP, [-0.08, 0.98, 0]], [3.7, [-0.05, 0.8, 0]], [4.0, [-0.05, 0.5, 0]]],
    fSon: [[0, 0], [0.45, 1], [3.7, 1], [4.0, 0]], fWon: [[0, 0], [0.45, 1], [3.7, 1], [4.0, 0]],
  },

  // ---------------------------------------------------------------- the camera: low and slow, a heavy settle at the lock
  lens: {
    z: [[0, 1], [0.5, 1.3, 'io'], [2.6, 1.6, 'io'], [2.8, 1.64], [T_CLAP + 0.04, 1.78, 'snap'], [3.1, 1.55, 'out3'], [3.8, 1.42, 'io'], [3.94, 1, 'io']],
    ox: [[0, 0], [0.5, -0.07, 'io'], [2.6, -0.04, 'io'], [3.94, 0]],
    oy: [[0, 0], [0.5, 0.06, 'io'], [T_CLAP, 0.08], [3.94, 0]],
    roll: [[0, 0], [0.5, 0.7, 'io'], [2.6, -0.9, 'io'], [T_CLAP - 0.02, -1.1], [T_CLAP + 0.06, 0.8, 'snap'], [3.5, 0, 'out3']],
    fz: [[0, 3.3], [0.5, 2.3, 'io'], [T_CLAP, 2.5], [T_CLAP + 0.06, 2.0, 'snap'], [3.3, 2.5, 'out3'], [3.94, 3.3]],
  },
  shake: [
    ...[0, 1, 2, 3, 4, 5].map((i) => ({ t: T_PLATE + T_STEP * i + 0.34, amp: 1.3, f: 9, d: 12, ang: 1.57 })),   // each plate lands
    { t: T_CLAP, amp: 8.5, f: 4.6, d: 4.5, ang: 1.57, roll: 0.7 },                                                // the deep thud
    { t: T_CLAP + 0.02, amp: 2.4, f: 33, d: 14, ang: 0.2 },                                                       // the metallic rattle
  ],

  // ---------------------------------------------------------------- light: near black, cold violet
  stage: {
    col: '#05020b',
    dark: [[0, 0], [0.3, 0.88, 'out'], [1.0, 0.93], [T_CLAP - 0.02, 0.95], [T_CLAP, 0.8, HOLD], [3.2, 0.9, 'out3'], [3.8, 0.74], [3.94, 0, 'io']],
    pool: [[0, 60], [0.4, 36], [2.7, 24, 'io'], [T_CLAP, 52, HOLD], [3.5, 42], [3.94, 80]],
    bars: [[0, 0], [0.25, 0.11, 'out3'], [3.7, 0.11], [3.94, 0, 'io']],
    rimCol: P.hot, rim: [[0, 0], [0.6, 0.45], [2.7, 0.8], [T_CLAP, 1, HOLD], [3.5, 0.55], [3.94, 0]],
    floorCol: P.mid, floor: [[0, 0], [0.7, 0.14], [2.4, 0.3], [T_CLAP, 0.9, HOLD], [3.3, 0.34], [3.94, 0]],
    floorR: [[0, 3], [2.7, 3.4], [T_CLAP, 6.5, HOLD], [3.94, 5]],
    vignCol: '#030108', vign: [[0, 0], [0.3, 0.8], [3.7, 0.8], [3.94, 0]],
  },
  aura: {
    k: [[0.6, 0], [1.8, 0.28, 'io'], [2.7, 0.5], [T_CLAP, 0.12, HOLD], [3.1, 1.0, 'out3'], [3.7, 0.55], [3.93, 0, 'io']],
    h: 13, amp: 1.0, speed: 0.5, side: 3, w: 3, cols: [P.core, P.hot, P.mid, P.deep, P.dark],
  },
  flash: [{ t: T_CLAP, d: 0.05, col: '#e6dcff', a: 0.8 }],
  impact: [{ t: T_CLAP + 0.04, d: 0.1, n: 16, frames: [{ bg: P.mid, sil: P.ink, lines: P.ink }, { bg: '#06020c', sil: P.core, lines: P.deep }] }],
  lines: [],

  cues: [
    { t: 0.0, sfx: 'live.lock.pressure', v: 0.9 },
    ...[0, 1, 2, 3].map((d) => ({ t: T_LAT + 0.2 * d + 0.06, sfx: 'live.lock.cell', v: 0.5 + d * 0.1, pitch: 1 + d * 0.12 })),
    ...[0, 1, 2, 3, 4, 5].map((i) => ({ t: T_PLATE + T_STEP * i + 0.25, sfx: 'live.lock.plate', v: 0.7 + i * 0.05, pitch: 1.1 - i * 0.04 })),
    { t: 2.08, sfx: 'live.lock.chain', v: 0.7 },
    { t: 2.5, sfx: 'live.lock.hold', v: 0.8 },
    // he is stamped in place for the clap: copies of him, once, as a weight on the lock
    { t: T_CLAP, ghost: { col: P.hot, life: 0.28, alpha: 0.55, add: true }, at: T_CLAP - 0.08 },
    { t: T_CLAP, sfx: 'live.lock.clank', v: 1 },
    { t: T_CLAP + 0.28, sfx: 'live.lock.after', v: 0.8 },
  ],

  // ---------------------------------------------------------------- effects
  fx: [
    // -- the lattice: bright while it draws and locks (behind him), then dim on the floor for the tail
    { t: T_LAT - 0.1, d: 6.4 - T_LAT, pass: 'ground', tag: 'ground', fn: (g, lt, C) => g.pool({ x: C.x, y: C.y, r: 6.2 * o3(lt / 1.2), col: '#0b0420', alpha: 0.5 * (1 - sat((lt - 3.3) / 2.4)), dither: true }) },
    { t: T_LAT, d: 3.96 - T_LAT, pass: 'back', tag: 'ground', fn: (g, lt, C) => lattice(g, C, lt + T_LAT, 1) },
    { t: 3.96, d: 6.4 - 3.96, pass: 'ground', tag: 'ground', fn: (g, lt, C) => lattice(g, C, lt + 3.96, 0.9 * (1 - sat(lt / 2.2))) },

    // -- the stance: dust pushed out of the floor, then a slow pull of dark energy along it
    { t: 0.5, d: 0.9, pass: 'split', tag: 'dust', fn: (g, lt, C) => g.dust({ x: C.x, y: C.y, lt, n: 9, seed: C.seed + 1, r0: [0.8, 1.4], r1: [3, 4.6], life: [0.6, 0.9], stagger: 0.25, size: [2, 4], cols: SMOKE, alpha: 0.5, rise: 0.4, split: true }) },
    { t: 1.0, d: 1.9, pass: 'split', tag: 'energy', fn: (g, lt, C) => g.gather({ x: C.x, y: C.y, z: 0.3, lt, n: 14, seed: C.seed + 2, loop: 0.55, until: 1.5, dur: [0.45, 0.7], r: [4.5, 6.5], z0: [0.1, 0.6], swirl: 0.4, bothWays: true, pow: 2.0, len: 0.09, cols: [P.deep, P.mid, P.hot, P.core], core: P.core, glow: P.mid, split: true }) },
    { t: 1.1, d: 1.7, pass: 'back', tag: 'ground', fn: (g, lt, C) => g.fracture({ x: C.x, y: C.y, lt, dur: 1.2, r: 3.4, n: 8, seed: C.seed + 3, cols: [P.hot, P.deep, P.ink], life: 99, hot: -1, glow: false }) },

    // -- plates (each its own item so the camera cut order stays simple), and the chains between them
    ...[0, 1, 2, 3, 4, 5].map(PLATE_FX),
    { t: 0, d: 3.96, pass: 'split', tag: 'props', fn: (g, lt, C) => chains(g, C, lt) },
    // (a plate lands: dust at its foot and a few cold sparks off its top edge)
    ...[0, 1, 2, 3, 4, 5].map((i) => ({ t: T_PLATE + T_STEP * i + 0.3, d: 0.5, pass: 'split', tag: 'dust', fn: (g, lt, C) => { const p = pp(g, C, i, T_PLATE + T_STEP * i + 0.4); g.dust({ x: p.x, y: p.y, lt, n: 4, seed: C.seed + 10 + i, r0: [0.2, 0.5], r1: [1.0, 1.8], life: [0.3, 0.5], size: [2, 3], cols: SMOKE, alpha: 0.5, rise: 0.4, split: true }); } })),
    ...[0, 1, 2, 3, 4, 5].map((i) => ({ t: T_PLATE + T_STEP * i + 0.33, d: 0.3, pass: 'split', tag: 'sparks', fn: (g, lt, C) => { const p = pp(g, C, i, T_PLATE + T_STEP * i + 0.4); g.parts({ x: p.x, y: p.y, z: 8, lt, n: 7, seed: C.seed + 20 + i, shape: 'streak', radial: false, r: 0.8, speed: [0.5, 2.5], up: [1, 5], grav: 18, drag: 2, life: [0.12, 0.26], len: 0.04, cols: [P.core, P.hot, P.mid], core: P.core, glow: P.mid, split: true }); } })),

    // -- the held beat (2.45 - 2.85): nothing moves but cold motes, drifting up very slowly inside the ring
    { t: 2.45, d: 0.5, pass: 'split', tag: 'sparks', fn: (g, lt, C) => g.parts({ x: C.x, y: C.y, lt, n: 14, seed: C.seed + 4, shape: 'vline', radial: false, r: [0.8, 3.3], z: [0, 2], up: [0.6, 1.6], life: [0.5, 0.8], stagger: 0.2, len: 3, size: 1, cols: [P.hot, P.mid, P.deep], glow: P.deep, glowK: 0.5, split: true }) },

    // -- THE LOCK (2.85): the floor is squeezed in once, then a slow pulse rolls out
    { t: T_CLAP, d: 0.34, pass: 'split', tag: 'waves', fn: (g, lt, C) => g.wave({ x: C.x, y: C.y, lt, dur: 0.3, r0: 7.5, r1: 0.9, ease: 'in3', w0: 1, w1: 3, cols: [P.deep, P.mid, P.hot, P.core], split: true, glow: P.mid, glowA: 0.12 }) },
    { t: T_CLAP + 0.26, d: 1.0, pass: 'split', tag: 'waves', fn: (g, lt, C) => g.wave({ x: C.x, y: C.y, lt, dur: 0.95, r0: 0.8, r1: 7.2, ease: 'out3', w0: 3, w1: 1, cols: [P.core, P.hot, P.mid, P.deep], split: true, glow: P.mid, glowA: 0.12 }) },
    { t: T_CLAP + 0.34, d: 1.0, pass: 'split', tag: 'waves', fn: (g, lt, C) => g.wave({ x: C.x, y: C.y, lt, dur: 0.9, r0: 0.8, r1: 5.4, ease: 'out3', w0: 1, kind: 'dash', n: 18, frac: 0.55, rot: lt * 0.4, cols: [P.hot, P.mid, P.deep], split: true }) },
    { t: T_CLAP, d: 0.5, pass: 'front', tag: 'light', fn: (g, lt, C) => { const k = 1 - sat(lt / 0.5); g.glow(C.x, C.y, 0.3, 54 * (0.5 + 0.5 * k), P.mid, 0.55 * k, 0.6, 4); } },
    { t: T_CLAP, d: 3.6, pass: 'back', tag: 'ground', fn: (g, lt, C) => g.fracture({ x: C.x, y: C.y, lt, dur: 0.14, r: 7.0, n: 12, seed: C.seed + 5, cols: [P.core, P.mid, P.ink], life: 3.4, hot: 0.2, glow: lt < 1.0 }) },
    // (white-violet bars stand up at each plate's seam, thin, and go out)
    { t: T_CLAP + 0.02, d: 0.7, pass: 'split', tag: 'energy', fn: (g, lt, C) => {
      for (let i = 0; i < 6; i++) {
        const p = pp(g, C, i, 3.0); if ((g.pass === 'front') !== p.front) continue;
        const l2 = lt - i * 0.02; if (l2 < 0) continue;
        g.beam({ x: p.x, y: p.y, z0: 0, z1: 13 * sat(l2 / 0.09), w: l2 < 0.08 ? 2 : 1, cols: [P.core, P.hot], alpha: 0.9 * (1 - sat((l2 - 0.08) / 0.3)) });
      }
    } },
    // (the metal: sparks off the seams, a few hard dark chunks thrown low from the floor, smoke that stays)
    { t: T_CLAP, d: 0.6, pass: 'split', tag: 'sparks', fn: (g, lt, C) => g.parts({ x: C.x, y: C.y, z: 0.3, lt, n: 22, seed: C.seed + 6, shape: 'streak', r: [3.2, 3.8], radial: false, speed: [0.5, 5], up: [3, 12], grav: 30, drag: 2.2, life: [0.2, 0.5], len: 0.045, cols: [P.core, P.hot, P.mid], core: P.core, glow: P.mid, split: true }) },
    { t: T_CLAP, d: 1.9, pass: 'split', tag: 'debris', fn: (g, lt, C) => g.parts({ x: C.x, y: C.y, z: 0.2, lt, n: 14, seed: C.seed + 7, shape: 'chunk', r: [0.6, 3], radial: true, speed: [2.5, 8], up: [4, 10], grav: 38, rest: 0.25, life: [0.9, 1.5], cols: ['#1a0e34', '#0e0620', '#080312'], colMode: 'random', dark: P.ink, core: P.deep, size: [2, 3.4], shadow: true, split: true }) },
    { t: T_CLAP + 0.02, d: 1.8, pass: 'split', tag: 'dust', fn: (g, lt, C) => g.dust({ x: C.x, y: C.y, lt, n: 18, seed: C.seed + 8, r0: [1, 2], r1: [5, 9], life: [0.9, 1.7], size: [3, 6], cols: SMOKE, alpha: 0.7, rise: 1.2, split: true }) },
    { t: T_CLAP, d: 0.16, pass: 'back', tag: 'lightning', fn: (g, lt, C) => {
      for (let i = 0; i < 4; i++) { const p = pp(g, C, (i * 3 + 1) % 6, 3.0); g.bolt({ x0: C.x, y0: C.y, z0: 0.1, x1: p.x, y1: p.y, z1: 0.1, seed: C.seed + 30 + i, regen: 0.05, disp: 0.12, depth: 4, branches: 1, cols: [P.core, P.hot, P.mid], alpha: 1 - sat(lt / 0.16) }); }
    } },

    // -- after: the lattice breathes, cold motes lift off it
    { t: 3.2, d: 3.2, pass: 'split', tag: 'sparks', fn: (g, lt, C) => g.parts({ x: C.x, y: C.y, lt, n: 18, seed: C.seed + 9, shape: 'ember', radial: false, r: [0.5, 4.5], z: [0, 0.6], up: [0.8, 2.4], turb: 0.12, life: [0.7, 1.3], loop: 1.0, until: 2.0, size: 1, cols: [P.core, P.hot, P.mid, P.deep], glow: P.deep, split: true }) },
  ],
  sounds: {
    'live.lock.pressure': (s) => {
      s.osc('sine', 41, 36, 1.4, { gain: 0.45, attack: 0.6 });
      s.osc('sine', 62, 55, 1.4, { gain: 0.14, attack: 0.7 });
      s.noise(1.3, { type: 'lowpass', f0: 120, f1: 260, gain: 0.14, attack: 0.8 });
      return 1.5;
    },
    'live.lock.cell': (s) => {                                                    // a lattice ring completes: a cold ping and a latch tick
      s.bell(1480, 0.22, { gain: 0.05, index: 0.9, ratio: 2.4 });
      s.noise(0.01, { type: 'highpass', f0: 6000, gain: 0.22, attack: 0.0005 });
      s.osc('sine', 120, 80, 0.1, { gain: 0.15 });
      return 0.26;
    },
    'live.lock.plate': (s) => {                                                   // a slab rises out of the floor and seats
      s.noise(0.3, { type: 'bandpass', f0: 520, f1: 160, q: 1.1, gain: 0.2, attack: 0.04 });
      s.osc('sine', 92, 46, 0.34, { gain: 0.5, attack: 0.18 });
      s.metal(240, 0.16, { gain: 0.035, at: 0.26 });
      s.noise(0.02, { type: 'lowpass', f0: 700, gain: 0.25, attack: 0.001, at: 0.29 });
      return 0.5;
    },
    'live.lock.chain': (s) => {                                                   // links running through, then going taut
      s.crackle(0.4, { rate: 55, gain: 0.12, f0: 4200 });
      s.sweep(900, 2800, 0.4, { gain: 0.05, q: 4, attack: 0.3 });
      s.metal(1300, 0.08, { gain: 0.05, at: 0.4 });
      s.osc('sine', 80, 60, 0.3, { gain: 0.2, attack: 0.25, at: 0.1 });
      return 0.6;
    },
    'live.lock.hold': (s) => {                                                    // the held breath: the room goes quiet, one low tone
      s.sweep(2200, 260, 0.34, { gain: 0.08, q: 2.2, attack: 0.2 });
      s.osc('sine', 55, 55, 0.5, { gain: 0.22, attack: 0.25 });
      s.osc('sine', 82.5, 82.5, 0.5, { gain: 0.1, attack: 0.3 });
      return 0.6;
    },
    'live.lock.clank': (s) => {                                                   // transient, the body of the vault, the ring after it
      s.noise(0.03, { type: 'highpass', f0: 3200, gain: 0.7, attack: 0.0005 });
      s.metal(330, 0.5, { gain: 0.1 });
      s.metal(520, 0.35, { gain: 0.05, at: 0.012 });
      s.osc('sine', 84, 27, 1.0, { gain: 0.95, attack: 0.003 });
      s.osc('triangle', 150, 46, 0.35, { gain: 0.4, attack: 0.002 });
      s.noise(0.7, { type: 'lowpass', f0: 420, f1: 70, gain: 0.35, attack: 0.006 });
      s.crackle(0.5, { rate: 70, gain: 0.14, f0: 5000, at: 0.02 });
      s.bell(196, 1.3, { gain: 0.07, index: 1.8, ratio: 2.76, at: 0.03 });
      return 1.4;
    },
    'live.lock.after': (s) => {                                                   // the slow outward pulse, and the lattice humming
      s.sweep(160, 900, 0.7, { gain: 0.09, q: 1.6, attack: 0.5 });
      s.osc('sine', 48, 40, 0.9, { gain: 0.35, attack: 0.3 });
      const h = s.osc('sawtooth', 55, 55, 1.0, { gain: 0.04, attack: 0.3, lp: 300 }); s.trem(h, 6, 0.5);
      s.metal(190, 0.2, { gain: 0.025, at: 0.35 });
      return 1.1;
    },
  },
};
