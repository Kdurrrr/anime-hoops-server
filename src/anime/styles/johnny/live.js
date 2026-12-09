// JOHNNY's Awakening, "THE GOLDEN RATIO", with the real player (live/index.js plays it on the athlete himself), and
// his live ultimate kit. (q14) The idea: THE SPIN THAT RESOLVES. He is not charged up, he is wound: the ball set on the
// fingertip, the hips coiled, then a pivot spin of four turns, each turn 1/PHI as long as the one before (0.44, 0.27,
// 0.17, 0.10 s - a geometric series that converges on one instant), the free arm pulled in like a skater's as it
// speeds up. His strong hand drags a golden spiral behind it every frame (the arc is read off the real hand: it widens
// by PHI every quarter turn behind the hand), and his pivot foot scribes the golden spiral into the floor, from the
// outside in, one quarter arc at a time. At the instant the series converges he stops dead, dropped into the
// horse-rider's seat (knees wide, the weak hand forward low on the reins, the ball still turning on the raised finger)
// and the spiral RESOLVES: the golden rectangle's squares snap in round its arcs, largest first, into the eye at his
// foot, and the camera pulls back to show the proof on the floor. No silhouette frame, no ring burst: geometry.
//
// Six phases (2.9 s = awakening.hold):
//   ESTABLISHMENT 0 - 0.45    wide on him and the rim ('pair:rim', z 0.84); the ball set spinning on the fingertip
//   ANTICIPATION  0.45 - 0.85 the coil: the hips wind back, the weak foot steps wide and plants, gold drawn into the ball
//   ESCALATION    0.85 - 1.84 the four PHI turns (the camera pushes in and rolls with him), hand spirals, the floor
//                             spiral scribed inward, a curved fragment flung off the ball at every turn
//   CLIMAX        1.9         the stop in the rider's seat: the squares snap in (0.05 s apart), the pull-back, one
//                             sideways kick that unwinds the roll
//   AFTERMATH     1.95 - 2.55 the proof glows on the floor, the ball turns in its two orbits, the frame opens on the rim
//   RETURN        2.55 - 2.9  the proof fades, the body, light and camera home
import { sat, lerp, EASE } from '../../live/kit.js';

const P = { core: '#fff8ec', gold: '#f2c230', hot: '#ffe9a0', orange: '#f08a3c', pink: '#f4b8c8', ink: '#3a1e52', deep: '#1c0f2a' };
const HOLD = 'hold';
const PHI = 1.618034, Q = Math.PI / 2, TAU = Math.PI * 2, LNPHI = Math.log(1.618034), GSQ = 0.62;
const REST = [0.2, 0.5, -1.9];
// the spin: N turns, each 1/PHI of the one before, from T_WIND; LIM is where the series would converge
const T_SET = 0.45, T_PLANT = 0.72, T_WIND = 0.85, N_TURN = 4, D0 = 0.443, LIM = D0 / (1 - 1 / PHI);
const T_SPUN = T_WIND + LIM * (1 - Math.pow(PHI, -N_TURN));                 // 1.841
const T_STOP = 1.9, T_TITLE = 2.02, T_BACK = 2.55, DUR = 2.9;
const turnsAt = (T) => (T <= T_WIND ? 0 : T >= T_SPUN ? N_TURN : -Math.log(1 - (T - T_WIND) / LIM) / LNPHI);
const turnStart = (k) => T_WIND + LIM * (1 - Math.pow(PHI, -k));
const spinRate = (T) => (T <= T_WIND || T >= T_SPUN ? 0 : TAU / (LNPHI * (LIM - (T - T_WIND))));   // rad/s
// the spin track: sampled from the closed form (linear between samples), held after the last turn
const SPIN = [[0, 0], [T_WIND, 0]];
for (let T = T_WIND + 0.02; T < T_SPUN - 0.005; T += 0.02) SPIN.push([Math.round(T * 1000) / 1000, TAU * turnsAt(T), 'lin']);
SPIN.push([T_SPUN, TAU * N_TURN, 'lin']);
const TURNS = [1, 2, 3].map(turnStart);

// ---------------------------------------------------------------- the golden rectangle, cut into its squares
// Each square holds a quarter arc of the golden spiral (centre, start angle, radius); coordinates are relative to the
// spiral's eye (origin), unit height (the rectangle is PHI x 1). Cut left, top, right, bottom, again.
let TILES = null;
function tiles() {
  if (TILES) return TILES;
  const out = [];
  let x = 0, y = 0, w = PHI, h = 1;
  for (let i = 0; i < 8; i++) {
    const k = i % 4;
    if (k === 0) { out.push({ sx: x, sy: y, s: h, cx: x + h, cy: y + h, a0: Math.PI, r: h }); x += h; w -= h; }
    else if (k === 1) { out.push({ sx: x, sy: y, s: w, cx: x, cy: y + w, a0: 1.5 * Math.PI, r: w }); y += w; h -= w; }
    else if (k === 2) { out.push({ sx: x + w - h, sy: y, s: h, cx: x + w - h, cy: y, a0: 0, r: h }); w -= h; }
    else { out.push({ sx: x, sy: y + h - w, s: w, cx: x + w, cy: y + h - w, a0: 0.5 * Math.PI, r: w }); h -= w; }
  }
  const ex = x + w / 2, ey = y + h / 2;
  for (const t of out) { t.sx -= ex; t.sy -= ey; t.cx -= ex; t.cy -= ey; }
  return (TILES = out);
}
// a point of the diagram on the floor: (u, v) in diagram units round the eye (ox, oy), scale S ft, mirrored by m,
// laid on the floor (v squashed like every floor circle)
const fx0 = (ox, m, S, u) => ox + m * u * S, fy0 = (oy, S, v) => oy + v * S * GSQ;
// quarter arc i of the spiral, drawn from its outer end over `u` (0..1) of it
function arc(g, t, ox, oy, m, S, u, col, w, a) {
  if (u <= 0.01 || a <= 0.02) return;
  const n = 10, span = Q * u;
  let px = fx0(ox, m, S, t.cx + Math.cos(t.a0) * t.r), py = fy0(oy, S, t.cy + Math.sin(t.a0) * t.r);
  for (let k = 1; k <= n; k++) {
    const an = t.a0 + (span * k) / n, x = fx0(ox, m, S, t.cx + Math.cos(an) * t.r), y = fy0(oy, S, t.cy + Math.sin(an) * t.r);
    g.lineW(px, py, 0.03, x, y, 0.03, col, w, a);
    px = x; py = y;
  }
}
function square(g, t, ox, oy, m, S, u, col, a, w = 1) {
  if (u <= 0.01 || a <= 0.02) return;
  const C4 = [[t.sx, t.sy], [t.sx + t.s, t.sy], [t.sx + t.s, t.sy + t.s], [t.sx, t.sy + t.s]];
  for (let k = 0; k < 4; k++) {
    const e = sat(u * 4 - k); if (e <= 0) continue;
    const A = C4[k], B = C4[(k + 1) % 4];
    g.lineW(fx0(ox, m, S, A[0]), fy0(oy, S, A[1]), 0.03, fx0(ox, m, S, A[0] + (B[0] - A[0]) * e), fy0(oy, S, A[1] + (B[1] - A[1]) * e), 0.03, col, w, a);
  }
}
// the whole proof: arcs drawn to `arcsU` (0..8 arcs, outside in), squares snapped by `sqT` (seconds since the stop),
// all faded by `a`
function proof(g, ox, oy, m, S, arcsU, sqT, a) {
  const T8 = tiles();
  for (let i = 0; i < T8.length; i++) {
    const t = T8[i], au = sat(arcsU - i);
    if (sqT != null) {
      const st = sqT - i * 0.05, hot = st >= 0 && st < 0.07;
      square(g, t, ox, oy, m, S, sat(st / 0.04), hot ? P.core : i % 2 ? P.orange : P.gold, a * (hot ? 1 : 0.85), i < 2 ? 2 : 1);
    }
    arc(g, t, ox, oy, m, S, au, au < 1 ? P.core : i < 3 ? P.gold : P.hot, i < 2 ? 2 : 1, a);
  }
}
// the eye of the proof: on the floor where he really stands (his pivot foot turns on it)
const EYE = { x: 0, y: 0 };
function proofAt(C) { EYE.x = C.x; EYE.y = C.y + 0.15; return EYE; }
const PROOF_S = 7.6;

// a golden spiral (vertical plane round a point, or flat on the floor): r = s * PHI^(theta / quarter), u of it drawn
function spiral(g, x, y, z, s, rot, u, cols, alpha, { turns = 2, sq = GSQ, vertical = false, w = 1 } = {}) {
  if (u <= 0.01 || alpha <= 0.02) return;
  const n = 40, t1 = turns * 4 * Q, tA = t1 * (1 - u);
  let px = 0, py = 0, pz = 0;
  for (let i = 0; i <= n; i++) {
    const th = t1 - ((t1 - tA) * i) / n, r = s * Math.pow(PHI, (th - t1) / Q), a = th + rot;
    const X = x + Math.cos(a) * r, Y = vertical ? y : y + Math.sin(a) * r * sq, Z = vertical ? z + Math.sin(a) * r : z;
    if (i) g.lineW(px, py, pz, X, Y, Z, cols[Math.min(cols.length - 1, Math.floor((i / n) * cols.length))], w, alpha);
    px = X; py = Y; pz = Z;
  }
}
// the arc a real hand drags behind it in the spin: read off the hand this frame, the trail widening by PHI every
// quarter turn behind it (the spiral comes from the joint, not from a stamp)
const J0 = {}, J1 = {}, J2 = {};
const jt = (C, name, out) => (C.joint ? C.joint(name, out) : ((out.x = C.hx), (out.y = C.hy), (out.z = 3.4 + (C.hz || 0)), out));
function handSpiral(g, C, T, name, cols, len, a) {
  const om = spinRate(T); if (om <= 0 || !C.joint) return;
  const h = C.joint(name, J1), b = C.joint('body', J2);
  const dx = h.x - b.x, dy = (h.y - b.y) / GSQ, r0 = Math.max(0.35, Math.hypot(dx, dy)), a0 = Math.atan2(dy, dx);
  const span = Math.min(len, om * 0.11), n = 12, dir = C.m || 1;
  let px = h.x, py = h.y, pz = h.z;
  for (let k = 1; k <= n; k++) {
    const d = (span * k) / n, an = a0 - dir * d, r = r0 * Math.pow(PHI, d / Q * 0.5);
    const x = b.x + Math.cos(an) * r, y = b.y + Math.sin(an) * r * GSQ, z = h.z - d * 0.12;
    g.lineW(px, py, pz, x, y, z, cols[Math.min(cols.length - 1, Math.floor(((k - 1) / n) * cols.length))], k < 4 ? 2 : 1, a * (1 - (k - 1) / n));
    px = x; py = y; pz = z;
  }
}

export default {
  id: 'johnny', name: 'johnny.goldenRatio', dur: DUR, tail: 1.6, pal: P,
  title: { t: T_TITLE, d: 0.72, text: 'THE GOLDEN RATIO', scale: 2, y: 0.8, pal: ['#ffffff', P.gold], bar: P.ink },

  // ---------------------------------------------------------------- the body: the coil, four PHI turns, the rider's seat
  body: {
    face: [[0, 0.25], [T_SET, 0.35, 'io'], [0.8, -0.4, 'io'], [T_WIND + 0.2, 0.45, 'io'], [T_STOP, 0.55], [T_BACK, 0.5], [DUR, 0.25, 'io']],
    spin: SPIN,
    hip: [[0, 0], [0.5, 0], [0.8, -0.55, 'io'], [T_WIND + 0.06, 0.35, 'snap'], [T_SPUN, 0.25], [T_STOP, -0.2, 'snap'], [2.25, 0, 'out3'], [DUR, 0]], hipLag: 0.08,
    crouch: [[0, 0.1], [T_SET, 0.15], [0.8, 0.42, 'io'], [T_WIND + 0.1, 0.18, 'out3'], [T_SPUN - 0.1, 0.02, 'io'], [T_STOP, 0.64, 'snap'], [2.3, 0.56, 'out3'], [T_BACK, 0.48], [DUR, 0.1, 'io']],
    wide: [[0, 0.25], [0.8, 0.6, 'io'], [T_WIND + 0.1, 0.3], [T_SPUN, 0.15], [T_STOP, 1.0, 'snap'], [T_BACK, 0.85], [DUR, 0.25, 'io']],
    lf: [[0, 0], [0.8, 0.25, 'io'], [T_WIND + 0.1, -0.05], [T_SPUN, -0.12], [T_STOP, 0.32, 'snap'], [T_BACK, 0.26], [DUR, 0, 'io']],
    lr: [[0, 0], [T_WIND + 0.2, 0.12, 'io'], [T_SPUN, 0.2], [T_STOP, -0.06, 'snap'], [DUR, 0, 'io']],
    nod: [[0, 0.1], [T_SET, 0.3, 'io'], [0.8, 0.15], [T_SPUN, -0.28, 'io'], [T_STOP, -0.05, 'snap'], [2.3, -0.2, 'io'], [DUR, 0, 'io']],
    lift: [[0, 0], [T_SPUN - 0.12, 0], [T_SPUN - 0.02, 0.35, 'out'], [T_STOP, 0, 'in3']],
    jit: [[0, 0], [DUR, 0]],
    // the ball on the strong fingertip: set at the chest, drawn back in the coil, overhead through the spin, out at
    // the shoulder in the rider's seat; the weak arm flung wide, pulled in as the spin speeds up, forward on the reins
    hS: [[0, [0.35, 0.35, -0.6]], [0.3, [0.25, 0.3, 0.6], 'back'], [T_SET, [0.25, 0.3, 0.7]], [0.8, [0.0, 0.55, 0.2], 'io'], [T_WIND + 0.12, [0.1, 0.3, 1.5], 'out3'], [T_SPUN, [0.05, 0.15, 1.9], 'io'], [T_STOP, [0.35, 0.6, 0.9], 'snap'], [T_BACK, [0.4, 0.5, 0.8]], [DUR, [0.35, 0.4, -0.6], 'io']],
    hW: [[0, REST], [T_SET, [0.3, 0.3, -0.9], 'io'], [0.8, [0.2, 0.9, -0.6], 'io'], [T_WIND + 0.12, [0.0, 1.5, -0.1], 'out3'], [T_SPUN, [0.25, 0.25, -0.5], 'in'], [T_STOP, [0.95, 0.05, -1.05], 'snap'], [T_BACK, [0.9, 0.1, -1.1]], [DUR, REST, 'io']],
    pS: [[0, 1]], pW: [[0, 1]],
    ballRot: [[0, 0], [T_WIND, 14, 'lin'], [T_SPUN, 60, 'in'], [DUR, 92, 'out']],
    // the weak foot steps wide and plants in the coil, is lifted and tucked (the free leg) in the spin, both plant
    // wide in the seat
    fW: [[0, [-0.05, 0.45, 0]], [0.58, [-0.05, 0.5, 0]], [0.65, [-0.15, 0.7, 0.35], 'out3'], [T_PLANT, [-0.2, 0.85, 0], 'in3'], [T_WIND, [-0.2, 0.85, 0]], [T_WIND + 0.14, [0.1, 0.3, 0.45], 'out3'], [T_SPUN, [0.15, 0.25, 0.55]], [T_STOP, [-0.2, 1.0, 0], 'snap'], [T_BACK, [-0.2, 0.95, 0]], [DUR, [-0.05, 0.45, 0], 'io']],
    fS: [[0, [0.05, 0.45, 0]], [T_STOP - 0.02, [0.05, 0.45, 0]], [T_STOP, [0.25, 1.0, 0], 'snap'], [T_BACK, [0.2, 0.95, 0]], [DUR, [0.05, 0.45, 0], 'io']],
    fSon: [[0, 0], [0.3, 1], [2.7, 1], [DUR, 0]], fWon: [[0, 0], [0.3, 1], [2.7, 1], [DUR, 0]],
  },

  // ---------------------------------------------------------------- the camera: wide, coil, turning push, the pull-back
  lens: {
    follow: 0.4, followZ: 0.3,
    z: [[0, 1], [0.32, 0.84, 'crit'], [T_SET, 0.86], [0.8, 1.3, 'io'], [T_WIND, 1.32], [T_SPUN, 1.8, 'push'], [T_STOP - 0.01, 1.82], [T_STOP + 0.07, 1.16, 'snap'], [2.3, 1.08, 'out3'], [T_BACK, 0.94, 'crit'], [DUR - 0.06, 1, 'io']],
    target: [[0, 'hero'], [0.3, 'pair:rim', 'crit'], [T_SET, 'pair:rim'], [0.8, 'hero', 'io'], [T_STOP, 'hero'], [2.4, 'pair:rim', 'crit'], [T_BACK + 0.05, 'pair:rim'], [DUR - 0.08, 'hero', 'io']],
    ox: [[0, 0], [DUR, 0]],
    oy: [[0, 0], [T_STOP, 0], [T_STOP + 0.07, 0.05, 'snap'], [T_BACK, 0.02], [DUR - 0.06, 0, 'io']],
    roll: [[0, 0], [T_SET, 0], [0.8, -2, 'io'], [T_WIND, -2], [T_SPUN, 8, 'in3'], [T_STOP, 0, 'snap'], [DUR, 0]],
    fz: [[0, 3], [T_SET, 3], [T_SPUN, 3.9, 'io'], [T_STOP, 2.2, 'snap'], [T_BACK, 2.6], [DUR, 3, 'io']],
  },
  shake: [{ t: 1.4, amp: 0.5, f: 30, d: 3 }],
  kick: [{ t: T_PLANT, amp: 1.2, dir: 'down', f: 12 }, { t: T_STOP, amp: 6, dir: 'side', f: 9, damp: 0.5, roll: -3 }],

  // ---------------------------------------------------------------- light: deep purple, a tightening pool, gold floor
  stage: {
    col: '#0e0818',
    dark: [[0, 0], [T_SET, 0.3, 'out'], [T_WIND, 0.62, 'io'], [T_SPUN, 0.86, 'io'], [T_STOP, 0.55, 'snap'], [2.4, 0.6], [T_BACK, 0.45], [DUR - 0.05, 0, 'io']],
    pool: [[0, 70], [T_WIND, 40], [T_SPUN, 22, 'in'], [T_STOP, 66, 'snap'], [T_BACK, 60], [DUR, 90]],
    rimCol: P.gold, rim: [[0, 0], [T_WIND, 0.5], [T_SPUN, 1], [T_STOP, 0.6], [T_BACK, 0.3], [DUR - 0.05, 0]],
    floorCol: P.gold, floor: [[0, 0], [T_WIND, 0.3], [T_SPUN, 0.6], [T_STOP, 1, 'snap'], [T_BACK, 0.3], [DUR, 0]],
    floorR: [[0, 1.5], [T_SPUN, 2], [T_STOP + 0.15, 6, 'out3'], [DUR, 4]],
    vignCol: '#0a0610', vign: [[0, 0], [T_WIND, 0.5], [T_BACK, 0.5], [DUR - 0.05, 0]],
  },
  // a short fast gold lick: rising with the spin, gone in the stop (the geometry carries it), back as a glow after
  aura: {
    k: [[0.4, 0], [T_WIND, 0.25], [T_SPUN, 0.6, 'in'], [T_STOP, 0.15, 'snap'], [2.2, 0.45], [T_BACK, 0.3], [DUR - 0.05, 0, 'out']],
    h: 8, amp: 0.6, speed: 3.2, side: 1, w: 1, alpha: 0.6, cols: [P.core, P.hot, P.gold, P.orange, P.ink],
  },
  plants: [{ t: T_STOP, foot: 'S' }],
  plant: {
    sfx: 'live.johnny.step', v: 0.6,
    fx: [{ d: 0.7, pass: 'split', tag: 'dust', fn: (g, lt, C, it) => g.dust({ x: it.x, y: it.y, lt, n: 5, seed: C.seed + 60 + it.plant.i, r0: [0.1, 0.3], r1: [0.8, 1.5], life: [0.35, 0.6], size: [2, 3], cols: ['#d8c8a8', '#9a8468', '#5a4a3c'], alpha: 0.5, rise: 0.4, split: true }) }],
  },
  cues: [
    { t: 0.02, sfx: 'live.johnny.set', v: 0.6 },
    { t: 0.5, sfx: 'live.johnny.coil', v: 0.6 },
    { t: T_WIND, sfx: 'live.johnny.turn', v: 0.7, pitch: 1 },
    ...TURNS.map((t, i) => ({ t, sfx: 'live.johnny.turn', v: 0.7 + i * 0.08, pitch: Math.pow(PHI, (i + 1) * 0.5) })),
    { t: T_STOP, sfx: 'live.johnny.stop', v: 1 },
    ...[0, 1, 2, 3, 4].map((i) => ({ t: T_STOP + 0.02 + i * 0.05, sfx: 'live.johnny.tile', v: 0.55 - i * 0.05, pitch: Math.pow(PHI, i * 0.25) })),
    { t: T_BACK, sfx: 'live.johnny.settle', v: 0.5 },
  ],

  fx: [
    // -- establishment: the ball set spinning on the fingertip, a small vertical golden spiral drawing itself in round it
    { t: 0.05, d: T_WIND - 0.05, pass: 'split', tag: 'energy', fn: (g, lt, C) => { const b = jt(C, 'ball', J0); spiral(g, b.x, b.y, b.z, 1.0, lt * 6, sat(lt / 0.35), [P.orange, P.gold, P.hot, P.core], 0.85 * (1 - sat((lt - 0.7) / 0.1)), { turns: 1.6, vertical: true }); } },
    // -- anticipation: gold drawn in to the ball in the coil
    { t: T_SET, d: T_WIND - T_SET + 0.05, pass: 'split', tag: 'energy', fn: (g, lt, C) => { const b = jt(C, 'ball', J0); g.gather({ x: b.x, y: b.y, z: b.z, lt, n: 12, seed: C.seed + 2, loop: 0.2, until: 0.3, dur: [0.16, 0.24], r: [2.2, 3.6], z0: [0.5, 4.5], swirl: 1.618, pow: 2, cols: [P.ink, P.orange, P.gold, P.core], core: P.core, split: true, y0: b.y }); } },
    // -- the spin: the strong hand drags a golden spiral, the weak hand a shorter pink one (both read off the real hands)
    { t: T_WIND, d: T_STOP - T_WIND, pass: 'split', tag: 'energy', fn: (g, lt, C) => handSpiral(g, C, T_WIND + lt, 'handS', [P.core, P.hot, P.gold, P.orange], 3.4, 0.95) },
    { t: T_WIND, d: T_STOP - T_WIND, pass: 'split', tag: 'energy', fn: (g, lt, C) => handSpiral(g, C, T_WIND + lt, 'handW', [P.core, P.pink, P.orange], 2.0, 0.7) },
    // -- the floor spiral scribed inward by the pivot foot as the turns go round (two quarter arcs a turn)
    { t: T_WIND, d: DUR - T_WIND - 0.05, pass: 'back', tag: 'ground', fn: (g, lt, C) => {
      const T = T_WIND + lt, o = proofAt(C), m = C.m || 1, fade = 1 - sat((T - T_BACK) / 0.3);
      proof(g, o.x, o.y, m, PROOF_S, T < T_STOP ? turnsAt(T) * 2 : 8, T >= T_STOP ? T - T_STOP : null, fade);
    } },
    // -- each turn flings one curved golden fragment off the ball, along the spin
    ...[T_WIND, ...TURNS].map((t, i) => ({ t, d: 0.5, pass: 'split', tag: 'sparks', fn: (g, lt, C) => { const b = jt(C, 'ball', J0); g.parts({ x: b.x, y: b.y, z: b.z, lt, n: 4 + i, seed: C.seed + 20 + i, shape: 'curve', speed: [5, 9 + i * 2], up: [-0.5, 1.5], drag: 2.5, grav: 2, spin: 6, life: [0.25, 0.45], size: [2, 3], cols: [P.core, P.hot, P.gold], split: true }); } })),
    // -- the climax: the spiral's eye lights, curved fragments run out along the arcs, the stop skids dust off both feet
    { t: T_STOP, d: 0.5, pass: 'ground', tag: 'light', fn: (g, lt, C) => { const o = proofAt(C), k = 1 - sat(lt / 0.5); g.floorLight(o.x, o.y, 1.2 + 4 * EASE.out3(sat(lt / 0.25)), P.gold, 0.9 * k); } },
    { t: T_STOP, d: 0.7, pass: 'split', tag: 'sparks', fn: (g, lt, C) => { const o = proofAt(C); g.parts({ x: o.x, y: o.y, z: 0.2, lt, n: 14, seed: C.seed + 40, shape: 'curve', speed: [3, 8], up: [0.5, 2.5], drag: 2, grav: 3, spin: -4, life: [0.35, 0.65], size: [2, 3], cols: [P.core, P.hot, P.gold, P.orange], split: true }); } },
    { t: T_STOP, d: 0.8, pass: 'split', tag: 'dust', fn: (g, lt, C) => g.dust({ x: C.hx, y: C.hy, lt, n: 10, seed: C.seed + 41, r0: [0.4, 0.8], r1: [2, 3.6], life: [0.4, 0.75], size: [2, 3], cols: ['#e8d8b8', '#a89070', '#5a4a3c'], alpha: 0.55, rise: 0.3, split: true }) },
    // -- the aftermath: the ball keeps turning inside two tilted orbits of curved gold; motes climb along the spiral
    { t: T_STOP, d: T_BACK - T_STOP + 0.3, pass: 'split', tag: 'energy', fn: (g, lt, C) => {
      const b = jt(C, 'ball', J0), a = sat(lt / 0.1) * (1 - sat((lt - (T_BACK - T_STOP)) / 0.3));
      for (let i = 0; i < 2; i++) for (let k = 0; k < 3; k++) {
        const an = lt * (i ? -9 : 7) + (k * TAU) / 3;
        g.curved({ x: b.x + Math.cos(an) * 0.6, y: b.y, z: b.z + Math.sin(an) * 0.6 * (i ? 0.35 : 1), r: 0.35, a0: an + Q, span: 0.9, w: 1, sq: 1, col: k ? P.gold : P.core, alpha: a });
      }
    } },
    { t: T_STOP + 0.1, d: T_BACK - T_STOP + 0.3, pass: 'split', tag: 'energy', fn: (g, lt, C) => { const o = proofAt(C); g.parts({ x: o.x, y: o.y, z: [0, 0.4], lt, n: 12, seed: C.seed + 50, loop: 0.6, shape: 'dot', r: [0.3, 3.5], radial: false, speed: [0.2, 0.6], up: [0.8, 1.8], drag: 1.2, grav: -0.2, life: [0.45, 0.7], size: [1, 2], cols: [P.gold, P.hot, P.pink], alpha: 1 - sat((lt - 0.55) / 0.3), split: true }); } },
  ],

  sounds: {
    // rotation and the golden chime: a soft set (a rising tick), the coil (a tightening creak), one rising whoosh per
    // turn (pitch up by sqrt(PHI) each), the stop (a dead thump, a bell whose partial sits at PHI, a cut wind), the
    // squares snapping (glassy ticks), the settle
    'live.johnny.set': (s) => { s.osc('triangle', 660, 990, 0.12, { gain: 0.04 }); s.bell(1320, 0.4, { gain: 0.03, ratio: 1.618, index: 1.2, at: 0.05 }); return 0.45; },
    'live.johnny.coil': (s) => { s.sweep(300, 900, 0.32, { gain: 0.05, q: 6 }); s.osc('sawtooth', 82, 98, 0.32, { gain: 0.03, lp: 400, attack: 0.1 }); return 0.34; },
    'live.johnny.turn': (s) => { s.sweep(500, 2200, 0.14, { gain: 0.08, q: 2.2, attack: 0.08 }); s.osc('sine', 330, 523, 0.14, { gain: 0.03, attack: 0.06 }); return 0.16; },
    'live.johnny.step': (s) => { s.noise(0.04, { type: 'lowpass', f0: 900, gain: 0.18, attack: 0.002 }); s.osc('sine', 120, 70, 0.08, { gain: 0.12 }); return 0.09; },
    'live.johnny.stop': (s) => {
      s.noise(0.02, { type: 'bandpass', f0: 1200, q: 2, gain: 0.35, attack: 0.0005 });
      s.osc('sine', 98, 40, 0.5, { gain: 0.42, attack: 0.002 });
      s.bell(523, 1.3, { gain: 0.09, ratio: 1.618, index: 2.4, at: 0.01 });
      s.bell(847, 1.1, { gain: 0.05, ratio: 1.618, index: 1.6, at: 0.03 });
      s.noise(0.25, { type: 'bandpass', f0: 2400, f1: 600, q: 1.5, gain: 0.08, attack: 0.002 });
      return 1.35;
    },
    'live.johnny.tile': (s) => { s.osc('triangle', 1568, 1568, 0.08, { gain: 0.03 }); s.noise(0.012, { type: 'highpass', f0: 5000, gain: 0.08, attack: 0.0005 }); return 0.09; },
    'live.johnny.settle': (s) => { s.bell(392, 0.8, { gain: 0.04, ratio: 1.618, index: 0.8, attack: 0.08 }); s.osc('sine', 262, 262, 0.6, { gain: 0.025, attack: 0.15 }); return 0.82; },
  },
};

// ---------------------------------------------------------------- the ultimate overlay kit (registered from fx.js)
// Golden Rotation is played, not watched: riding with him a small golden spiral turns flat under his feet and two
// curved fragments orbit the ball; each stride of the ride stamps one golden square with its quarter arc; the shot
// draws a vertical spiral that winds into the ball; the finish winds a spiral down into the place and stamps the whole
// golden rectangle round it, square by square (no ring burst, no glint).
const it = (t, d, pass, fn, tag) => ({ t, d, pass, fn, tag });
export function ultKit() {
  return {
    stage: { dark: 0.45, pool: 44, rim: 0.75, rimCol: P.gold, floor: 0.3, floorCol: P.gold },
    trail: { col: P.gold, tint: 0.6, life: 0.28, alpha: 0.5 },
    fx: [
      { t: 0, pass: 'ground', tag: 'ground', fn: (g, lt, C) => { if (C.env > 0.03) spiral(g, C.hx, C.hy, 0.03, 1.8, lt * PHI * 2, 1, [P.orange, P.gold, P.hot], 0.75 * C.env, { turns: 1.6 }); } },
      { t: 0, pass: 'split', tag: 'energy', fn: (g, lt, C) => {
        if (C.env <= 0.03) return;
        const b = jt(C, 'ball', J0);
        for (let k = 0; k < 2; k++) { const an = lt * 8 + k * Math.PI; g.curved({ x: b.x + Math.cos(an) * 0.6, y: b.y, z: b.z + Math.sin(an) * 0.6, r: 0.35, a0: an + Q, span: 0.9, w: 1, sq: 1, col: k ? P.gold : P.core, alpha: C.env }); }
      } },
    ],
    start: () => [
      it(0, 0.8, 'ground', (g, lt, C, b) => spiral(g, b.x, b.y, 0.03, 3.2, -lt * 3, sat(lt / 0.3), [P.core, P.hot, P.gold, P.orange], 0.9 * (1 - sat((lt - 0.4) / 0.4)), { turns: 2, w: 2 }), 'ground'),
      it(0, 0.5, 'split', (g, lt, C, b) => g.parts({ x: b.x, y: b.y, z: [0.4, 2.5], lt, n: 8, seed: b.seed + 1, shape: 'curve', speed: [4, 8], up: [0, 2], drag: 2.5, spin: 6, life: [0.3, 0.5], size: [2, 3], cols: [P.core, P.hot, P.gold], split: true }), 'sparks'),
    ],
    step: () => [it(0, 0.9, 'ground', (g, lt, C, b) => { const t = tiles()[((b.seed | 0) >>> 2) % 2], a = 1 - sat((lt - 0.4) / 0.5); square(g, t, b.x, b.y, C.m || 1, 2.4, sat(lt / 0.08), P.gold, a); arc(g, t, b.x, b.y, C.m || 1, 2.4, sat(lt / 0.12), P.hot, 1, a); }, 'ground')],
    hit: () => [
      it(0, 0.4, 'split', (g, lt, C, b) => spiral(g, b.x, b.y, (b.z || 0) + 3.4, 1.6, lt * 10, 1 - sat(lt / 0.35), [P.orange, P.gold, P.hot, P.core], 0.9, { turns: 1.6, vertical: true }), 'energy'),
      it(0, 0.4, 'split', (g, lt, C, b) => g.parts({ x: b.x, y: b.y, z: (b.z || 0) + 3.4, lt, n: 6, seed: b.seed + 2, shape: 'curve', speed: [4, 9], up: [1, 4], drag: 2.5, spin: 6, life: [0.2, 0.4], size: [2, 3], cols: [P.core, P.gold], split: true }), 'sparks'),
    ],
    finish: () => [
      it(0, 0.45, 'split', (g, lt, C, b) => spiral(g, b.x, b.y, Math.max(0.5, b.z || 0), 2.6, -lt * 8, 1 - sat(lt / 0.4), [P.orange, P.gold, P.hot, P.core], 1, { turns: 2.2, vertical: true, w: 2 }), 'energy'),
      it(0.1, 1.9, 'ground', (g, lt, C, b) => proof(g, b.x, b.y, C.m || 1, 3.6, 8 * sat(lt / 0.3), lt, 1 - sat((lt - 1.4) / 0.5)), 'ground'),
      it(0.1, 0.5, 'ground', (g, lt, C, b) => g.floorLight(b.x, b.y, 1 + 3 * EASE.out3(sat(lt / 0.25)), P.gold, 0.8 * (1 - sat(lt / 0.5))), 'light'),
      it(0.1, 0.8, 'split', (g, lt, C, b) => g.parts({ x: b.x, y: b.y, z: [0.2, 1.5], lt, n: 14, seed: b.seed + 3, shape: 'curve', speed: [3, 8], up: [1, 4], drag: 2, grav: 3, spin: -5, life: [0.4, 0.7], size: [2, 3], cols: [P.core, P.hot, P.gold, P.orange], split: true }), 'sparks'),
    ],
    // a ride or a blink: a golden arc swung from the old place to the new one (a quarter of a turn, not a straight line)
    dash: () => [it(0, 0.4, 'ground', (g, lt, C, b) => {
      const dx = b.x1 - b.x, dy = b.y1 - b.y, a = 1 - sat(lt / 0.4);
      let px = b.x, py = b.y;
      for (let k = 1; k <= 12; k++) { const u = k / 12, bow = Math.sin(u * Math.PI) * 0.35, x = lerp(b.x, b.x1, u) - dy * bow, y = lerp(b.y, b.y1, u) + dx * bow * GSQ; g.lineW(px, py, 0.03, x, y, 0.03, k < 6 ? P.gold : P.hot, k > 9 ? 2 : 1, a); px = x; py = y; }
    }, 'ground')],
  };
}
