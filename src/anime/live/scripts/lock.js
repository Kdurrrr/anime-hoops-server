// live/scripts/lock.js - LOCK's Awakening, "Only Defender", with the real player.
// The idea: A COMBINATION LOCK, not an explosion. He drops into a wide defensive stance, palms open, and the floor round
// him becomes the dial of a lock: three notched rings that turn in dry clicks, each its own way. A chain runs out link by
// link and lies round the dial; a second chain runs from his hand to the man he is guarding and a shackle settles round
// that man's ankles. The rings stop one by one. A held beat. Then he claps and stamps: the three index marks swing into
// one line pointing at his man (the combination is found), the chains snap taut with one heavy clank, the shackle
// closes, the floor is squeezed INWARD once and a slow pulse rolls out through the dial.
// Reference (docs/research/cine-vfx-breakdown.md s.11, observed): a long dim hold, one violet frame, chain links around
// the body, violet lightning, white vertical light bars, black shards on the floor afterwards.
// Adapted: the dial, the chains, the shackle and the inward compression are ours. No hexagons or grid (Genius's), no
// squares or pillars (Judgement's), no flat-colour frame. No eyes, no faces, no drawn padlock.
// (q14) The six phases (4.0 s):
//   ESTABLISHMENT 0 - 0.45    wide on him and his man ('pair:defender', z 0.8) as the court goes dark
//   ANTICIPATION  0.45 - 1.25 the stance (hips sink, feet spread with real plants), dust; the dial's rings draw and turn
//   ESCALATION    1.25 - 2.45 the floor chain runs out round the dial; at 1.95 the hand chain runs to his man and the
//                             shackle settles at his ankles (framed on the pair); the rings stop one by one
//   (the hold)    2.45 - 2.85 nothing moves but motes
//   CLIMAX        2.85        THE LOCK: the clap and stamp, the three index marks swing into one line at his man, the
//                             chains go taut and bright, the shackle closes, the floor squeezed in, then the pulse
//   AFTERMATH     3.1 - 3.75  wide on the pair: the hand chain holds, then goes slack and sinks; the dial stays dim
//   RETURN        3.75 - 4.0  home
import { TAU, sat, lerp } from '../kit.js';
import { line } from '../../fx/raster.js';

const P = { core: '#f1ebff', hot: '#c4aeff', mid: '#8a5cf0', deep: '#4a2596', dark: '#1a0b38', ink: '#07030e', bright: '#c4aeff' };
const SMOKE = ['#9a8cb8', '#42305f', '#150a26'];
const HOLD = 'hold';
const GS = 0.62;                                   // floor squash
const T_LAT = 0.6, T_CHAIN = 1.25, T_HAND = 1.95, T_CLAP = 2.85;
const o3 = (u) => 1 - Math.pow(1 - sat(u), 3);
const fl = (C, a, r) => ({ x: C.x + Math.cos(a) * r, y: C.y + Math.sin(a) * r * GS });     // a floor point at angle a, r ft
const J = {}, SJ = {};

// ---------------------------------------------------------------- his man (the nearest opponent), and which way he is
function man(C) {
  const d = C.subject ? C.subject('defender', SJ) : null;
  if (d && Math.hypot(d.x - C.x, d.y - C.y) > 1.5) return { x: d.x, y: d.y, ok: true };
  return { x: C.x + (C.m || 1) * 6, y: C.y + 0.6, ok: false };
}
function aimA(C) {
  if (C.R.lockA != null) return C.R.lockA;
  const m = man(C); return (C.R.lockA = Math.atan2((m.y - C.y) / GS, m.x - C.x));
}

// ---------------------------------------------------------------- the dial: three notched rings that turn in clicks
const RING = [
  { r: 1.9, n: 16, step: 0.16, dir: 1, off: 1.1, stop: 2.45 },
  { r: 2.85, n: 24, step: 0.12, dir: -1, off: -2.0, stop: 2.57 },
  { r: 3.8, n: 32, step: 0.09, dir: 1, off: 2.6, stop: 2.69 },
];
function rotAt(i, T) {
  const q = RING[i], start = T_LAT + 0.18 * i; if (T < start) return q.off;
  const k = Math.floor((Math.min(T, q.stop) - start) / q.step), base = q.off + q.dir * k * (TAU / q.n) * 2;
  return T >= T_CLAP ? lerp(base, 0, o3((T - T_CLAP - 0.02 * i) / 0.08)) : base;
}
function dial(g, C, T, a0) {
  const A = aimA(C), rp = T >= T_CLAP + 0.28 ? lerp(0.8, 7, o3((T - T_CLAP - 0.28) / 0.95)) : -9, flashK = T >= T_CLAP && T < T_CLAP + 0.1;
  for (let i = 0; i < 3; i++) {
    const q = RING[i], u = o3((T - T_LAT - 0.18 * i) / 0.3); if (u <= 0) continue;
    const lit = T >= T_CLAP ? sat(1 - Math.abs(q.r - rp) / 1.2) : 0, rot = rotAt(i, T), r = q.r * (0.85 + 0.15 * u);
    const stopped = T >= q.stop && T < q.stop + 0.08;
    let col = P.hot, al = a0 * 0.85;
    if (flashK || stopped) { col = P.core; al = a0; } else if (lit > 0.05) { col = lit > 0.55 ? P.core : P.hot; al = a0 * (0.55 + 0.45 * lit); }
    g.ring({ x: C.x, y: C.y, r, w: 1, col: P.mid, alpha: al * 0.8 * u });
    g.ring({ x: C.x, y: C.y, r: r + 0.22, w: 2, col, alpha: al * u, kind: 'dash', n: q.n, frac: 0.22, rot });
    // the index mark: a short bar across the ring, and a hot pixel at its outer end
    const ia = A + rot, p0 = fl(C, ia, r - 0.32), p1 = fl(C, ia, r + 0.5);
    g.lineW(p0.x, p0.y, 0, p1.x, p1.y, 0, P.core, flashK || T >= T_CLAP ? 3 : 2, a0 * u);
  }
  // (on the lock, the line the three marks make, out to his man)
  if (T >= T_CLAP + 0.06) {
    const m = man(C), k = a0 * (1 - sat((T - T_CLAP - 0.5) / 0.6)), p0 = fl(C, A, RING[2].r + 0.5);
    if (k > 0) g.floorLine({ x0: C.x, y0: C.y, x1: lerp(p0.x, m.x, 0.8), y1: lerp(p0.y, m.y, 0.8), u: o3((T - T_CLAP - 0.06) / 0.1), col: P.core, w: 1, alpha: k, glow: P.mid });
  }
}

// ---------------------------------------------------------------- chains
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
// the floor chain: runs out round the dial from his man's side, lies slack, then goes taut on the lock
const NS = 14;
function floorChain(g, C, T) {
  const grow = o3((T - T_CHAIN) / 0.65); if (grow <= 0) return;
  const A = aimA(C), kick = T >= T_CLAP && T < T_CLAP + 0.12, tight = o3((T - 2.0) / 0.5), snap = T >= T_CLAP ? o3((T - T_CLAP) / 0.07) : 0;
  const k0 = T >= 3.4 ? 1 - o3((T - 3.4) / 0.6) : 1; if (k0 <= 0.02) return;
  const R = lerp(4.7, 4.3, tight) - 0.3 * snap, segs = grow * NS;
  for (let s = 0; s < NS && s < segs; s++) {
    const a = A + Math.PI + (s / NS) * TAU, b = A + Math.PI + ((s + Math.min(1, segs - s)) / NS) * TAU, mid = (a + b) / 2;
    if ((g.pass === 'front') !== (Math.sin(mid) > 0)) continue;
    const p = fl(C, a, R), q = fl(C, b, R);
    chain(g, g.X(p.x), g.Y(p.y, 0), g.X(q.x), g.Y(q.y, 0), 3 * (1 - tight), kick ? P.core : P.hot, kick ? P.hot : P.mid, (g.pass === 'front' ? 0.85 : 1) * k0);
  }
}
// the hand chain: from his strong hand to his man's ankles, taut on the lock, slack and sinking after
function handChain(g, C, T) {
  const grow = o3((T - T_HAND) / 0.22); if (grow <= 0) return;
  const k0 = 1 - sat((T - 3.55) / 0.35); if (k0 <= 0) return;
  const h = C.joint ? C.joint('handS', J) : { x: C.hx, y: C.hy, z: 3 }, m = man(C), kick = T >= T_CLAP && T < T_CLAP + 0.12;
  const tight = o3((T - 2.2) / 0.5), slack = T > 3.3 ? o3((T - 3.3) / 0.3) : 0;
  const x0 = g.X(h.x), y0 = g.Y(h.y, h.z), x1 = g.X(m.x), y1 = g.Y(m.y, 0.4);
  chain(g, x0, y0, lerp(x0, x1, grow), lerp(y0, y1, grow), 9 * (1 - tight) + 12 * slack, kick ? P.core : P.hot, kick ? P.hot : P.mid, k0);
}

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
    // the hips: they sink and square into the stance, rock with the hand chain's pull, then drop through the stamp
    hip: [[0, 0], [1.1, -0.12, 'io'], [T_HAND, -0.12], [2.2, 0.16, 'io'], [2.74, 0.2], [T_CLAP, -0.22, 'snap'], [3.4, 0, 'out3']], hipFollow: 0.7,
    twist: [[0, 0], [T_HAND, 0], [2.2, 0.16, 'io'], [2.74, 0.1, 'io'], [T_CLAP, -0.12, 'snap'], [3.4, 0, 'out3']],
    // arms: open and out, palms up (a defender's spread); the strong hand reaches toward his man as the chain runs; then
    // together in front (the clap)
    hS: [[0, [0.2, 0.5, -1.9]], [0.5, [0.2, 0.5, -1.9]], [1.1, [0.5, 1.75, -0.55], 'out3'], [T_HAND - 0.05, [0.5, 1.85, -0.45], 'io'], [2.12, [1.25, 0.6, -0.1], 'out3'], [2.5, [1.15, 0.7, -0.2], 'io'], [2.74, [0.3, 2.25, 0.05], 'io3'], [T_CLAP, [1.0, 0.1, -0.6], 'snap'], [3.1, [0.9, 0.5, -1.2], 'out3'], [3.6, [0.4, 0.9, -1.5]], [4.0, [0.2, 0.5, -1.9]]],
    hW: [[0, [0.2, 0.5, -1.9]], [0.5, [0.2, 0.5, -1.9]], [1.1, [0.5, 1.75, -0.55], 'out3'], [2.5, [0.5, 1.85, -0.45], 'io'], [2.74, [0.3, 2.25, 0.05], 'io3'], [T_CLAP, [1.0, 0.1, -0.6], 'snap'], [3.1, [0.9, 0.5, -1.2], 'out3'], [3.6, [0.4, 0.9, -1.5]], [4.0, [0.2, 0.5, -1.9]]],
    pS: [[0, 1]], pW: [[0, 1]],
    fS: [[0, [0.05, 0.5, 0]], [1.1, [0.05, 0.92, 0], 'io'], [2.6, [0.05, 0.95, 0]], [2.76, [0.08, 0.8, 0.7], 'io3'], [T_CLAP, [0.12, 0.95, 0], 'snap'], [3.7, [0.1, 0.8, 0]], [4.0, [0.05, 0.5, 0]]],
    fW: [[0, [-0.05, 0.5, 0]], [1.1, [-0.05, 0.92, 0], 'io'], [2.6, [-0.05, 0.95, 0]], [T_CLAP, [-0.08, 0.98, 0]], [3.7, [-0.05, 0.8, 0]], [4.0, [-0.05, 0.5, 0]]],
    fSon: [[0, 0], [0.45, 1], [3.7, 1], [4.0, 0]], fWon: [[0, 0], [0.45, 1], [3.7, 1], [4.0, 0]],
  },

  // ---------------------------------------------------------------- the camera: wide on the pair, low and slow, a heavy settle
  lens: {
    target: [[0, 'hero'], [0.12, 'pair:defender', 'out3'], [0.45, 'pair:defender'], [0.75, 'hero', 'io'], [1.9, 'hero'], [2.15, 'pair:defender', 'io'], [2.62, 'pair:defender'], [T_CLAP, 'hero', 'snap'], [3.12, 'hero'], [3.4, 'pair:defender', 'io'], [3.72, 'pair:defender'], [3.94, 'hero', 'io']],
    z: [[0, 1], [0.12, 0.8, 'out3'], [0.45, 0.8], [0.75, 1.3, 'io'], [1.9, 1.45, 'io'], [2.15, 1.12, 'io'], [2.62, 1.18], [T_CLAP - 0.01, 1.64, HOLD], [T_CLAP + 0.04, 1.78, 'snap'], [3.12, 1.55, 'out3'], [3.4, 0.94, 'io'], [3.72, 0.94], [3.94, 1, 'io']],
    ox: [[0, 0], [0.45, 0], [0.75, -0.07, 'io'], [2.6, -0.04, 'io'], [3.12, 0, 'io'], [3.94, 0]],
    oy: [[0, 0], [0.45, 0], [0.75, 0.06, 'io'], [T_CLAP, 0.08], [3.12, 0, 'io'], [3.94, 0]],
    roll: [[0, 0], [0.75, 0.7, 'io'], [2.6, -0.9, 'io'], [T_CLAP - 0.02, -1.1], [T_CLAP + 0.06, 0.8, 'snap'], [3.5, 0, 'out3']],
    fz: [[0, 3.3], [0.75, 2.3, 'io'], [T_CLAP, 2.5], [T_CLAP + 0.06, 2.0, 'snap'], [3.3, 2.5, 'out3'], [3.94, 3.3]],
  },
  shake: [
    ...RING.map((q) => ({ t: q.stop, amp: 1.1, f: 12, d: 14, ang: 1.57 })),                                     // each ring stops
    { t: T_CLAP, amp: 8.5, f: 4.6, d: 4.5, ang: 1.57, roll: 0.7 },                                                // the deep thud
    { t: T_CLAP + 0.02, amp: 2.4, f: 33, d: 14, ang: 0.2 },                                                       // the metallic rattle
  ],
  kick: [{ t: T_HAND + 0.2, amp: 2.5, dir: 'foe', f: 10, damp: 0.6 }, { t: T_CLAP, amp: 7, dir: 'down', f: 9, damp: 0.5 }],

  // ---------------------------------------------------------------- light: near black, cold violet
  stage: {
    col: '#05020b',
    dark: [[0, 0], [0.3, 0.6, 'out'], [0.6, 0.88, 'io'], [1.0, 0.93], [T_CLAP - 0.02, 0.95], [T_CLAP, 0.8, HOLD], [3.2, 0.9, 'out3'], [3.8, 0.74], [3.94, 0, 'io']],
    pool: [[0, 60], [0.45, 60], [0.75, 36, 'io'], [2.15, 30, 'io'], [2.7, 24, 'io'], [T_CLAP, 52, HOLD], [3.5, 42], [3.94, 80]],
    bars: [[0, 0], [0.25, 0.11, 'out3'], [3.7, 0.11], [3.94, 0, 'io']],
    rimCol: P.hot, rim: [[0, 0], [0.6, 0.45], [2.7, 0.8], [T_CLAP, 1, HOLD], [3.5, 0.55], [3.94, 0]],
    floorCol: P.mid, floor: [[0, 0], [0.7, 0.14], [2.4, 0.3], [T_CLAP, 0.9, HOLD], [3.3, 0.34], [3.94, 0]],
    floorR: [[0, 3], [2.7, 3.4], [T_CLAP, 6.5, HOLD], [3.94, 5]],
    vignCol: '#030108', vign: [[0, 0], [0.3, 0.5], [0.75, 0.8, 'io'], [3.7, 0.8], [3.94, 0]],
  },
  aura: {
    k: [[0.6, 0], [1.8, 0.28, 'io'], [2.7, 0.5], [T_CLAP, 0.12, HOLD], [3.1, 1.0, 'out3'], [3.7, 0.55], [3.93, 0, 'io']],
    h: 13, amp: 1.0, speed: 0.5, side: 3, w: 3, cols: [P.core, P.hot, P.mid, P.deep, P.dark],
  },
  flash: [],
  impact: [],
  lines: [],

  cues: [
    { t: 0.0, sfx: 'live.lock.pressure', v: 0.9 },
    // the dial's clicks (each ring as it starts, then the turning), and a louder click as each one stops
    ...[0, 1, 2].map((i) => ({ t: T_LAT + 0.18 * i + 0.02, sfx: 'live.lock.cell', v: 0.5 + i * 0.1, pitch: 1 + i * 0.12 })),
    ...Array.from({ length: 11 }, (_, k) => ({ t: 1.2 + k * 0.11, sfx: 'live.lock.tumbler', v: 0.35, pitch: 1 + (k % 3) * 0.08 })),
    ...RING.map((q, i) => ({ t: q.stop, sfx: 'live.lock.tumbler', v: 0.8, pitch: 0.8 - i * 0.06 })),
    { t: T_CHAIN, sfx: 'live.lock.chain', v: 0.6 },
    { t: T_HAND, sfx: 'live.lock.chain', v: 0.8, pitch: 0.85 },
    { t: 2.5, sfx: 'live.lock.hold', v: 0.8 },
    // he is stamped in place for the clap: a copy of him, once, as a weight on the lock
    { t: T_CLAP, ghost: { col: P.hot, life: 0.28, alpha: 0.55, add: true }, at: T_CLAP - 0.08 },
    { t: T_CLAP, sfx: 'live.lock.clank', v: 1 },
    { t: T_CLAP + 0.05, sfx: 'live.lock.shackle', v: 0.8 },
    { t: T_CLAP + 0.28, sfx: 'live.lock.after', v: 0.8 },
  ],
  plant: { sfx: 'live.lock.tumbler', v: 0.4, pitch: 0.6 },

  // ---------------------------------------------------------------- effects
  fx: [
    // -- the dial: bright while it turns and locks (behind him), then dim on the floor for the tail
    { t: T_LAT - 0.1, d: 6.4 - T_LAT, pass: 'ground', tag: 'ground', fn: (g, lt, C) => g.pool({ x: C.x, y: C.y, r: 5.2 * o3(lt / 1.2), col: '#0b0420', alpha: 0.5 * (1 - sat((lt - 3.3) / 2.4)), dither: true }) },
    { t: T_LAT, d: 3.96 - T_LAT, pass: 'back', tag: 'ground', fn: (g, lt, C) => dial(g, C, lt + T_LAT, 1) },
    { t: 3.96, d: 6.4 - 3.96, pass: 'ground', tag: 'ground', fn: (g, lt, C) => dial(g, C, lt + 3.96, 0.9 * (1 - sat(lt / 2.2))) },

    // -- the stance: dust pushed out from under the planted feet, then a slow pull of dark energy along the floor
    { t: 0.5, d: 0.9, pass: 'split', tag: 'dust', fn: (g, lt, C) => { const f = C.plantAt?.(1.1, 'S') || { x: C.x, y: C.y }; g.dust({ x: f.x, y: f.y, lt, n: 9, seed: C.seed + 1, r0: [0.8, 1.4], r1: [3, 4.6], life: [0.6, 0.9], stagger: 0.25, size: [2, 4], cols: SMOKE, alpha: 0.5, rise: 0.4, split: true }); } },
    { t: 1.0, d: 1.9, pass: 'split', tag: 'energy', fn: (g, lt, C) => g.gather({ x: C.x, y: C.y, z: 0.3, lt, n: 14, seed: C.seed + 2, loop: 0.55, until: 1.5, dur: [0.45, 0.7], r: [4.5, 6.5], z0: [0.1, 0.6], swirl: 0.4, bothWays: true, pow: 2.0, len: 0.09, cols: [P.deep, P.mid, P.hot, P.core], core: P.core, glow: P.mid, split: true }) },

    // -- the chains, and the shackle at his man's ankles
    { t: 0, d: 3.96, pass: 'split', tag: 'props', fn: (g, lt, C) => floorChain(g, C, lt) },
    { t: 0, d: 3.96, pass: 'front', tag: 'props', fn: (g, lt, C) => handChain(g, C, lt) },
    { t: T_HAND + 0.15, d: 3.9 - T_HAND - 0.15, pass: 'split', tag: 'energy', fn: (g, lt, C) => {
      const m = man(C), T = T_HAND + 0.15 + lt, u = o3(lt / 0.3), shut = T >= T_CLAP ? o3((T - T_CLAP - 0.04) / 0.08) : 0, k = 1 - sat((T - 3.5) / 0.4), hot = T >= T_CLAP + 0.04 && T < T_CLAP + 0.16;
      const r = lerp(1.6, 0.95, u) - 0.4 * shut;
      g.ring({ x: m.x, y: m.y, r, w: 2, col: hot ? P.core : P.hot, alpha: k, kind: 'dash', n: 2, frac: lerp(0.38, 0.5, shut), rot: aimA(C) + Math.PI / 2, split: true });
      g.ring({ x: m.x, y: m.y, r: r + 0.18, w: 1, col: P.deep, alpha: k * 0.8, split: true });
    } },
    // (sparks run along the hand chain as it goes taut)
    { t: 2.2, d: 0.5, pass: 'front', tag: 'sparks', fn: (g, lt, C) => { const h = C.joint ? C.joint('handS', J) : { x: C.hx, y: C.hy, z: 3 }, m = man(C), u = sat(lt / 0.45); g.glint({ x: lerp(h.x, m.x, u), y: lerp(h.y, m.y, u), z: lerp(h.z, 0.4, u), lt: (lt % 0.1), dur: 0.1, r: 3, col: P.core, glow: P.mid }); } },

    // -- the held beat (2.45 - 2.85): nothing moves but cold motes, drifting up very slowly inside the dial
    { t: 2.45, d: 0.5, pass: 'split', tag: 'sparks', fn: (g, lt, C) => g.parts({ x: C.x, y: C.y, lt, n: 14, seed: C.seed + 4, shape: 'vline', radial: false, r: [0.8, 3.3], z: [0, 2], up: [0.6, 1.6], life: [0.5, 0.8], stagger: 0.2, len: 3, size: 1, cols: [P.hot, P.mid, P.deep], glow: P.deep, glowK: 0.5, split: true }) },

    // -- THE LOCK (2.85): the floor is squeezed in once, then a slow pulse rolls out
    { t: T_CLAP, d: 0.34, pass: 'split', tag: 'waves', fn: (g, lt, C) => g.wave({ x: C.x, y: C.y, lt, dur: 0.3, r0: 6.5, r1: 0.9, ease: 'in3', w0: 1, w1: 3, cols: [P.deep, P.mid, P.hot, P.core], split: true, glow: P.mid, glowA: 0.12 }) },
    { t: T_CLAP + 0.26, d: 1.0, pass: 'split', tag: 'waves', fn: (g, lt, C) => g.wave({ x: C.x, y: C.y, lt, dur: 0.95, r0: 0.8, r1: 6.4, ease: 'out3', w0: 3, w1: 1, cols: [P.core, P.hot, P.mid, P.deep], split: true, glow: P.mid, glowA: 0.12 }) },
    { t: T_CLAP, d: 0.5, pass: 'front', tag: 'light', fn: (g, lt, C) => { const k = 1 - sat(lt / 0.5), h = C.joint ? C.joint('handS', J) : { x: C.x, y: C.y, z: 2 }; g.glow(h.x, h.y, h.z, 30 * (0.5 + 0.5 * k), P.mid, 0.5 * k, 0.6, 4); g.glint({ x: h.x, y: h.y, z: h.z, lt, dur: 0.22, r: 6, col: P.core, glow: P.hot }); } },
    { t: T_CLAP, d: 3.6, pass: 'back', tag: 'ground', fn: (g, lt, C) => { const f = C.plantAt?.(T_CLAP + 0.01, 'S') || { x: C.x, y: C.y }; g.fracture({ x: f.x, y: f.y, lt, dur: 0.14, r: 4.0, n: 9, seed: C.seed + 5, cols: [P.core, P.mid, P.ink], life: 3.4, hot: 0.2, glow: lt < 1.0 }); } },
    // (the metal: sparks off the floor chain, a few hard dark chunks thrown low from the stamp, smoke that stays)
    { t: T_CLAP, d: 0.6, pass: 'split', tag: 'sparks', fn: (g, lt, C) => g.parts({ x: C.x, y: C.y, z: 0.3, lt, n: 22, seed: C.seed + 6, shape: 'streak', r: [4.0, 4.6], radial: false, speed: [0.5, 5], up: [3, 12], grav: 30, drag: 2.2, life: [0.2, 0.5], len: 0.045, cols: [P.core, P.hot, P.mid], core: P.core, glow: P.mid, split: true }) },
    { t: T_CLAP + 0.04, d: 0.5, pass: 'split', tag: 'sparks', fn: (g, lt, C) => { const m = man(C); g.parts({ x: m.x, y: m.y, z: 0.4, lt, n: 10, seed: C.seed + 11, shape: 'streak', speed: [2, 7], up: [2, 8], grav: 30, drag: 2.2, life: [0.15, 0.35], len: 0.04, cols: [P.core, P.hot, P.mid], core: P.core, split: true }); } },
    { t: T_CLAP, d: 1.9, pass: 'split', tag: 'debris', fn: (g, lt, C) => g.parts({ x: C.x, y: C.y, z: 0.2, lt, n: 14, seed: C.seed + 7, shape: 'chunk', r: [0.6, 3], radial: true, speed: [2.5, 8], up: [4, 10], grav: 38, rest: 0.25, life: [0.9, 1.5], cols: ['#1a0e34', '#0e0620', '#080312'], colMode: 'random', dark: P.ink, core: P.deep, size: [2, 3.4], shadow: true, split: true }) },
    { t: T_CLAP + 0.02, d: 1.8, pass: 'split', tag: 'dust', fn: (g, lt, C) => g.dust({ x: C.x, y: C.y, lt, n: 18, seed: C.seed + 8, r0: [1, 2], r1: [5, 9], life: [0.9, 1.7], size: [3, 6], cols: SMOKE, alpha: 0.7, rise: 1.2, split: true }) },

    // -- after: the dial breathes, cold motes lift off it
    { t: 3.2, d: 3.2, pass: 'split', tag: 'sparks', fn: (g, lt, C) => g.parts({ x: C.x, y: C.y, lt, n: 18, seed: C.seed + 9, shape: 'ember', radial: false, r: [0.5, 4.5], z: [0, 0.6], up: [0.8, 2.4], turb: 0.12, life: [0.7, 1.3], loop: 1.0, until: 2.0, size: 1, cols: [P.core, P.hot, P.mid, P.deep], glow: P.deep, split: true }) },
  ],
  sounds: {
    'live.lock.pressure': (s) => {
      s.osc('sine', 41, 36, 1.4, { gain: 0.45, attack: 0.6 });
      s.osc('sine', 62, 55, 1.4, { gain: 0.14, attack: 0.7 });
      s.noise(1.3, { type: 'lowpass', f0: 120, f1: 260, gain: 0.14, attack: 0.8 });
      return 1.5;
    },
    'live.lock.cell': (s) => {                                                    // a ring of the dial appears: a cold ping and a latch tick
      s.bell(1480, 0.22, { gain: 0.05, index: 0.9, ratio: 2.4 });
      s.noise(0.01, { type: 'highpass', f0: 6000, gain: 0.22, attack: 0.0005 });
      s.osc('sine', 120, 80, 0.1, { gain: 0.15 });
      return 0.26;
    },
    'live.lock.tumbler': (s) => {                                                 // one click of the dial: a dry tick with a tiny metal body
      s.noise(0.008, { type: 'bandpass', f0: 3800, q: 5, gain: 0.3, attack: 0.0004 });
      s.metal(1100, 0.05, { gain: 0.03 });
      s.osc('sine', 180, 120, 0.03, { gain: 0.08 });
      return 0.08;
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
    'live.lock.clank': (s) => {                                                   // transient, the body of the lock, the ring after it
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
    'live.lock.shackle': (s) => {                                                 // the shackle snaps shut: two quick bright clicks
      s.noise(0.01, { type: 'highpass', f0: 5000, gain: 0.35, attack: 0.0004 });
      s.noise(0.01, { type: 'highpass', f0: 4200, gain: 0.3, attack: 0.0004, at: 0.04 });
      s.metal(1600, 0.18, { gain: 0.05, at: 0.04 });
      return 0.25;
    },
    'live.lock.after': (s) => {                                                   // the slow outward pulse, and the dial humming
      s.sweep(160, 900, 0.7, { gain: 0.09, q: 1.6, attack: 0.5 });
      s.osc('sine', 48, 40, 0.9, { gain: 0.35, attack: 0.3 });
      const h = s.osc('sawtooth', 55, 55, 1.0, { gain: 0.04, attack: 0.3, lp: 300 }); s.trem(h, 6, 0.5);
      s.metal(190, 0.2, { gain: 0.025, at: 0.35 });
      return 1.1;
    },
  },
};
