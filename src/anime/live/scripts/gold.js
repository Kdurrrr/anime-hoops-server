// live/scripts/gold.js - GOLD's Awakening, "Different Level", with the real player.
// The idea: SWAGGER. He is not straining, he is showing off. A slow confident stance on a floor like polished metal,
// a shoulder shimmy, a slow wrap of the hand round the back, then one streetball spin that stops dead, and he holds
// one arm out, palm down, as if dismissing the court. Everything that shines is hard-edged: thin gold lines racing
// along the floor and turning only at right angles, flat gold diamonds that tilt and catch the light, black shards
// with gold edges, one clean ring of straight segments that stays. Metal and edges; nothing smoky, no mirrors, and no
// lightning (gold bolts are the Basketball God's).
// Reference (docs/research/cine-vfx-breakdown.md s.7, observed): court dimmed about 60% with a vignette, small gold
// flecks, rare four-point glints that each land, a one-frame gold flash, a held stillness before the release.
// Adapted: the shimmy, the wrap, the spin and the dismissing arm are ours (the real puppet); so is every effect.
// (q14) The six phases (3.3 s = awakening.hold):
//   ESTABLISHMENT 0 - 0.5    wide on him and the rim ('pair:rim', z 0.8): the court only half dark, the gold lines
//                            racing in from the edges of the court at right angles; he steps into his stance (two
//                            foot plants, each one leaving a gold corner mark on the floor and a heel click)
//   ANTICIPATION  0.5 - 1.16 a creeping push in; the shoulder shimmy led by the hips (sparks off the real shoulders);
//                            the strong hand wraps slowly round his back
//   ESCALATION    1.16 - 2.02 the wind-up, then the spin (hips first, the shoulders after): the diamonds circle him,
//                            a square turns under his feet, bands of metal light round his waist
//   CLIMAX        2.02       THE DEAD STOP, struck like metal: every diamond freezes and snaps into one exact level
//                            ring round him, each catching the light in turn; a sheen of light sweeps across him and
//                            the floor like light across a polished plate; an octagonal gold plate stamps under his
//                            feet; the open hand throws a four-point glint (from the real hand). No flat silhouette
//                            frame and no radial lines.
//   AFTERMATH     2.3 - 2.95 the title; the camera opens on the man he dismissed ('pair:defender'); the ring of
//                            diamonds hangs, level, turning slowly; glints off the open hand
//   RETURN        2.95 - 3.3 everything home
import { TAU, ev, sat, lerp, hsh, win } from '../kit.js';
import { tri } from '../../fx/raster.js';

const P = { core: '#fff6c8', hot: '#ffd23a', mid: '#e0a010', deep: '#8a5a08', dark: '#241604', ink: '#0a0600', bright: '#ffd23a' };
const GOLD = [P.deep, P.mid, P.hot, P.core];                       // a metal ramp, dark to bright
const HOLD = 'hold';
const T_SPIN = 1.3, T_ST = 2.02;                                   // the spin starts, and stops dead
const SQ = 0.62;
const J = {}, J2 = {};
const jnt = (C, n, o) => (C.joint ? C.joint(n, o) : (o.x = C.hx, o.y = C.hy, o.z = 3.4, o));

// ---------------------------------------------------------------- local helpers (hard pixels only)
// a point `d` feet along a right-angled path
function runLine(g, pts, dHead, dTail, col, a, w) {
  let acc = 0, hx = null, hy = null;
  for (let i = 0; i < pts.length - 1; i++) {
    const x0 = pts[i][0], y0 = pts[i][1], x1 = pts[i + 1][0], y1 = pts[i + 1][1], L = Math.abs(x1 - x0) + Math.abs(y1 - y0);
    const s = Math.max(dTail, acc), e = Math.min(dHead, acc + L);
    if (e > s) {
      const u0 = (s - acc) / L, u1 = (e - acc) / L;
      g.lineW(lerp(x0, x1, u0), lerp(y0, y1, u0), 0, lerp(x0, x1, u1), lerp(y0, y1, u1), 0, col, w, a);
      if (dHead <= acc + L && dHead >= acc) { hx = lerp(x0, x1, u1); hy = lerp(y0, y1, u1); }
    }
    acc += L;
  }
  if (hx != null) {                                                // the bright head, and a point of light
    const px = Math.round(g.X(hx)), py = Math.round(g.Y(hy, 0));
    g.c.globalAlpha = 1; g.c.fillStyle = P.core; g.c.fillRect(px - 1, py - 1, 3, 2);
    if (g.l) { g.l.globalAlpha = 0.4; g.l.fillStyle = P.mid; g.l.fillRect(px - 3, py - 2, 7, 4); g.l.globalAlpha = 1; }
  }
}
const pathLen = (pts) => { let L = 0; for (let i = 0; i < pts.length - 1; i++) L += Math.abs(pts[i + 1][0] - pts[i][0]) + Math.abs(pts[i + 1][1] - pts[i][1]); return L; };
// lines that race in from the edges of the court and finish at a corner near his feet (four turns, all right angles)
function pathIn(C, i) {
  const sd = C.seed + 400, h = (j) => hsh(sd, i, j), side = i % 2 ? 1 : -1;
  const y0 = C.y + (h(0) - 0.5) * 14, xa = C.x + side * (9 + h(1) * 6), y1 = C.y + (h(2) - 0.5) * 5, xe = C.x + side * (2.8 + h(3) * 1.6);
  return [[C.x + side * 34, y0], [xa, y0], [xa, y1], [xe, y1], [xe, C.y + (h(4) - 0.5) * 0.8]];
}
// and lines that race out again from the ring at the stop
function pathOut(C, i) {
  const sd = C.seed + 500, h = (j) => hsh(sd, i, j), side = i % 2 ? 1 : -1;
  const y0 = C.y + (h(0) - 0.5) * 3, xa = C.x + side * (6 + h(1) * 4), y1 = C.y + (h(2) - 0.5) * 12;
  return [[C.x + side * 4.6, y0], [xa, y0], [xa, y1], [C.x + side * 26, y1]];
}
// a flat gold diamond that turns about its upright axis: two facets that take the light as it turns, a dark edge
function facet(g, x, y, z, r, rot, edgeCol) {
  const c = g.c, cx = Math.round(g.X(x)), cy = Math.round(g.Y(y, z)), hg = Math.max(2, Math.round(r * 1.5));
  const wd = Math.max(1, Math.round(r * Math.abs(Math.cos(rot))));
  const L = 0.5 + 0.5 * Math.cos(rot + 0.9), Rr = 0.5 + 0.5 * Math.cos(rot - 0.9);
  const cl = GOLD[Math.min(3, Math.floor(L * 3.99))], cr = GOLD[Math.min(3, Math.floor(Rr * 3.99))];
  c.globalAlpha = 1;
  c.fillStyle = P.ink;                                              // 1 px of dark round it, so it reads on any floor
  for (let dy = -hg - 1; dy <= hg + 1; dy++) { const hw = Math.round((wd + 1) * (1 - Math.abs(dy) / (hg + 1.5))); c.fillRect(cx - hw, cy + dy, hw * 2 + 1, 1); }
  for (let dy = -hg; dy <= hg; dy++) {
    const hw = Math.round(wd * (1 - Math.abs(dy) / (hg + 0.5)));
    c.fillStyle = cl; c.fillRect(cx - hw, cy + dy, hw + 1, 1);
    c.fillStyle = cr; c.fillRect(cx + 1, cy + dy, hw, 1);
  }
  c.fillStyle = edgeCol || P.core; c.fillRect(cx, cy - hg, 1, 1); c.fillRect(cx, cy + hg, 1, 1);
  return Math.abs(Math.cos(rot)) > 0.93 && Math.abs(Math.sin(rot)) < 0.4;       // facing the light: a glint is due
}

// the diamonds that circle him: when each appears, how high, how far out; they turn the whole way round with his
// spin; at the stop they FREEZE where they are and snap (0.09 s) into one exact level ring, all facing the light, each
// one glinting in turn round the ring; from 2.45 the ring turns slowly, level, and they start to turn again
const ND = 8, RING_R = 4.2, RING_Z = 3.2;
const smooth = (x) => x * x * (3 - 2 * x);
function diamondAt(C, i, T, out) {
  const h = (j) => hsh(C.seed + 700, i, j);
  const orbit = (t) => {
    const o = lerp(3.0, 3.4, sat((t - 1.6) / 0.4)) + (h(1) - 0.5) * 0.9;
    const a = (i / ND) * TAU + 0.5 * t + TAU * smooth(sat((t - T_SPIN) / 0.72));
    return [C.x + Math.cos(a) * o, C.y + Math.sin(a) * o * SQ, 0.9 + h(2) * 5.3 + 0.18 * Math.sin(t * 2.2 + i)];
  };
  if (T < T_ST) { const p = orbit(T); out.x = p[0]; out.y = p[1]; out.z = p[2]; out.rot = T * (2.2 + h(3) * 1.8) + h(4) * TAU; return out; }
  const f = orbit(T_ST), k = 1 - Math.pow(1 - sat((T - T_ST) / 0.09), 4), turn = Math.max(0, T - 2.45);
  const a = (i / ND) * TAU + 0.39 + turn * turn * 0.35;
  out.x = lerp(f[0], C.x + Math.cos(a) * RING_R, k); out.y = lerp(f[1], C.y + Math.sin(a) * RING_R * SQ, k); out.z = lerp(f[2], RING_Z, k);
  out.rot = turn * (1.6 + h(3));                                    // frozen square to the light, then turning again
  return out;
}
const DM = {};
function diamonds(g, lt, C, it, t0) {
  const T = it.t + lt;
  for (let i = 0; i < ND; i++) {
    const h = (j) => hsh(C.seed + 700, i, j), ap = t0 + i * 0.07, k = sat((T - ap) / 0.16);
    if (k <= 0) continue;
    const d = diamondAt(C, i, T, DM);
    if ((g.pass === 'back') !== (d.y < C.y)) continue;
    const r = (2.6 + h(5) * 2.4) * k * (T >= T_ST ? lerp(1, 0.85, sat((T - T_ST) / 0.1)) : 1) + 0.01;
    const lit = facet(g, d.x, d.y, d.z, r, d.rot, P.core);
    // before the stop: a glint whenever a facet turns square to the light; at the stop: one each, in turn round the ring
    if (T < T_ST && lit && k >= 1) g.glint({ x: d.x, y: d.y, z: d.z, lt: ((T * 5 + i * 3) % 4) * 0.05, dur: 0.18, r: 3, col: P.core, glow: P.mid });
    const gl = T - (T_ST + 0.06 + i * 0.035);
    if (gl >= 0 && gl < 0.2) g.glint({ x: d.x, y: d.y, z: d.z, lt: gl, dur: 0.2, r: 5, col: P.core, glow: P.hot });
  }
}

// the polished floor: broken horizontal streaks under him, the way a lit metal floor throws him back
function reflect(g, lt, C, it) {
  const T = it.t + lt, k = ev(REFL, T), c = g.c;
  if (k <= 0.02) return;
  const cx = Math.round(g.X(C.x));
  for (let j = 0; j < 10; j++) {
    const y = Math.round(g.Y(C.y + 0.35 + j * 0.42, 0)), hw = Math.round((20 - j * 1.4) * (0.82 + 0.18 * Math.sin(T * 2.1 + j * 1.9)));
    const off = Math.round(Math.sin(T * 1.3 + j * 2.4) * 3), a = (1 - j / 12) * k;
    c.globalAlpha = Math.min(1, a); c.fillStyle = j % 3 === 0 ? P.hot : P.mid;
    const gap = 3 + (j % 3) * 2, seg = Math.max(3, hw - gap);
    c.fillRect(cx + off - hw, y, seg, 1); c.fillRect(cx + off + gap, y, seg, 1);
    if (j < 3) { c.fillStyle = P.core; c.globalAlpha = a * 0.7; c.fillRect(cx + off - 5, y, 10, 1); }
  }
  c.globalAlpha = 1;
}
const REFL = [[0, 0], [0.3, 0.6, 'io'], [1.3, 0.8], [T_ST, 1, 'snap'], [2.9, 0.9], [3.26, 0, 'io']];

// a regular octagon lying on the floor, filled (the plate he stamps at the stop): a fan of flat triangles
function plate(g, x, y, r, rot, col, a) {
  const q = Math.round(a * 8) / 8;
  if (q <= 0) return;
  const c = g.c, cx = g.X(x), cy = g.Y(y, 0), R = r * g.PPF, Ry = R * SQ;
  c.globalAlpha = q; c.fillStyle = col;
  for (let i = 0; i < 8; i++) {
    const a0 = rot + (i / 8) * TAU, a1 = rot + ((i + 1) / 8) * TAU;
    tri(c, cx, cy, cx + Math.cos(a0) * R, cy + Math.sin(a0) * Ry, cx + Math.cos(a1) * R, cy + Math.sin(a1) * Ry);
  }
  c.globalAlpha = 1;
}

// THE SHEEN: one band of light that sweeps across him and the floor round him, slanted, like light crossing polished
// metal. Behind him a 7-px band (with a 2-px white core); in front only a 1-px line (the hero stays readable).
function sheen(g, lt, C, dur) {
  const u = sat(lt / dur), c = g.c, cx = g.X(C.hx), cy = g.Y(C.hy, 2.6), span = 120, x0 = cx - span + u * span * 2, a = 1 - sat((u - 0.7) / 0.3);
  if (a <= 0) return;
  const front = g.pass === 'front';
  if (g.l && !front) { g.l.globalAlpha = Math.round(0.25 * a * 8) / 8; g.l.fillStyle = P.hot; }
  for (let dy = -58; dy <= 30; dy += 1) {
    const x = Math.round(x0 + dy * 0.55), w = front ? 1 : 7, fall = 1 - Math.abs(dy + 14) / 46;
    if (fall <= 0) continue;
    c.globalAlpha = Math.round(a * (front ? 0.85 : 0.5) * Math.min(1, fall * 1.6) * 8) / 8;
    if (c.globalAlpha <= 0) continue;
    c.fillStyle = front ? P.core : P.hot; c.fillRect(x - (w >> 1), Math.round(cy + dy), w, 1);
    if (!front) { c.fillStyle = P.core; c.fillRect(x - 1, Math.round(cy + dy), 2, 1); if (g.l && fall > 0.3) g.l.fillRect(x - 7, Math.round(cy + dy), 15, 1); }
  }
  c.globalAlpha = 1;
  if (g.l) g.l.globalAlpha = 1;
}

// a gold corner mark where a foot comes down: two short lines meeting at a right angle, opening then fading
function corner(g, x, y, lt, flip) {
  const u = sat(lt / 0.08), a = 1 - sat((lt - 0.25) / 0.35), L = 0.9 * u, s = flip ? -1 : 1;
  g.lineW(x - s * 0.5, y + 0.3, 0, x - s * 0.5 + s * L, y + 0.3, 0, P.hot, 1, a);
  g.lineW(x - s * 0.5, y + 0.3, 0, x - s * 0.5, y + 0.3 - L * 0.9, 0, P.hot, 1, a);
  if (lt < 0.06) { const c = g.c, px = Math.round(g.X(x - s * 0.5)), py = Math.round(g.Y(y + 0.3, 0)); c.globalAlpha = 1; c.fillStyle = P.core; c.fillRect(px - 1, py - 1, 2, 2); }
}

// ---------------------------------------------------------------- the ultimate's drawings (live/ult.js KITS.gold reads
// them through the script: SCRIPTS.gold.ultDraw), the same metal language at a beat's point b { x, y, z, seed }
// a ring of n diamonds snapping out level round b, frozen square to the light (each glinting in turn), then dropping
function ultRing(g, lt, b, n, R, zc, hold) {
  for (let i = 0; i < n; i++) {
    const a = (i / n) * TAU + 0.39, k = 1 - Math.pow(1 - sat(lt / 0.1), 4), fall = Math.max(0, lt - hold), z = Math.max(0, b.z + zc - 20 * fall * fall);
    const x = b.x + Math.cos(a) * R * k, y = b.y + Math.sin(a) * R * k * SQ;
    if ((g.pass === 'back') !== (y < b.y)) continue;
    const al = 1 - sat((fall - 0.3) / 0.15);
    if (al <= 0) continue;
    g.c.globalAlpha = 1;
    facet(g, x, y, z, 3.2 * k + 0.01, fall * (4 + i), P.core);
    const gl = lt - (0.1 + i * 0.035);
    if (gl >= 0 && gl < 0.2) g.glint({ x, y, z, lt: gl, dur: 0.2, r: 5, col: P.core, glow: P.hot });
  }
}
// a sheen across a point (as at the stop)
function ultSheen(g, lt, b, dur) { sheen(g, lt, { hx: b.x, hy: b.y, x: b.x, y: b.y }, dur); }
// a right-angled run along the floor from b (a step out, a turn, a step on)
function ultRun(g, lt, b, i, speed) {
  const h = (j) => hsh(b.seed + 500, i, j), side = i % 2 ? 1 : -1;
  const y1 = b.y + (h(2) - 0.5) * 9, xa = b.x + side * (2.5 + h(1) * 3);
  const pts = [[b.x + side * 1.2, b.y + (h(0) - 0.5) * 1.2], [xa, b.y + (h(0) - 0.5) * 1.2], [xa, y1], [b.x + side * (9 + h(3) * 5), y1]], L = pathLen(pts), head = lt * speed;
  if (head - 6 > L) return;
  runLine(g, pts, Math.min(head, L), Math.max(0, head - 6), i % 2 ? P.core : P.hot, 1 - sat((lt - 0.4) / 0.25), 1);
}
const ULT = { facet, plate, corner, ring: ultRing, sheen: ultSheen, run: ultRun, SQ };

export default {
  id: 'gold', name: 'gold.differentLevel', dur: 3.3, tail: 2.4, pal: P, ultDraw: ULT,
  title: { t: 2.3, d: 0.85, text: 'DIFFERENT LEVEL', scale: 2, y: 0.8, pal: ['#ffffff', P.hot], bar: P.mid },

  // ---------------------------------------------------------------- the body: slow, loose, then exact
  body: {
    face: [[0, 0.45], [0.6, 0.35, 'io'], [3.3, 0.35]],
    spin: [[0, 0], [T_SPIN, 0], [1.94, 5.85, 'io3'], [T_ST, TAU, 'snap']],       // a full turn: slow, fast, easing, then a stop
    crouch: [[0, 0.08], [0.5, 0.14, 'io'], [1.0, 0.1], [1.16, 0.52, 'io3'], [T_SPIN + 0.02, 0.5], [1.62, 0.2, 'io'], [1.94, 0.16], [T_ST + 0.02, 0.36, 'snap'], [2.5, 0.22, 'back'], [2.95, 0.2], [3.3, 0.1]],
    lift: [[0, 0], [T_SPIN + 0.04, 0], [1.5, 0.3, 'out3'], [1.9, 0.22], [T_ST, 0, 'in']],
    lf: [[0, 0], [0.5, -0.05, 'io'], [1.16, 0.2, 'io3'], [1.5, 0.04], [T_ST, 0.1, 'snap'], [2.6, -0.08, 'out3'], [3.3, 0]],
    lr: [[0, 0], [T_ST, 0], [2.16, -0.12, 'out3'], [2.9, -0.1], [3.3, 0]],
    nod: [[0, 0.25], [0.5, 0.1, 'io'], [1.0, 0.1], [1.2, 0.35, 'io'], [1.9, 0.1], [T_ST, -0.14, 'snap'], [2.9, -0.1], [3.3, 0.05]],
    twist: [[0, 0], [1.1, 0], [T_SPIN, 0.2, 'io'], [1.9, -0.25, 'io'], [T_ST, 0.1, 'snap'], [2.9, 0.1], [3.3, 0]],
    // the hips: a little sway into the stance, the shimmy driven from the pelvis (the shoulders answer 0.07 s late),
    // loaded away before the spin and leading it, square at the stop, a lazy cock of the hip in the hold
    hip: [[0, 0], [0.3, 0.12, 'io'], [0.5, -0.06, 'io'], [0.56, 0], ...[0, 1, 2, 3].map((i) => [0.64 + i * 0.12, i % 2 ? -0.2 : 0.2, 'io']), [1.08, 0, 'io'],
      [1.16, -0.34, 'io'], [T_SPIN, -0.4], [1.5, 0.5, 'out3'], [1.94, 0.2], [T_ST, 0, 'snap'], [2.3, 0.16, 'out3'], [2.9, 0.14], [3.3, 0, 'io']], hipFollow: 0.8,
    wide: [[0, 0.1], [1.0, 0.2, 'io'], [T_SPIN, 0.3], [T_ST, 0.35], [3.0, 0.3], [3.3, 0]],
    // (the shoulder shimmy: both shoulders trading on top of the hips, wrists loose, 0.55 - 1.05)
    fn: (Pm, p, T) => { const k = win(T, 0.55, 1.07, 0.1, 0.12); Pm.twist += Math.sin(T * 13) * 0.16 * k; Pm.lr += Math.sin(T * 13 + 1.6) * 0.05 * k; Pm.lf += Math.sin(T * 26) * 0.012 * k; },
    // the strong hand slides round behind his back (slow), comes out in the spin, and ends flat and out, palm down
    hS: [[0, [0.2, 0.5, -1.9]], [0.7, [0.2, 0.5, -1.9]], [1.1, [-0.5, 0.15, -1.3], 'io'], [T_SPIN + 0.02, [-0.55, 0.2, -1.2]], [1.6, [0.5, 1.1, -0.9], 'out3'], [1.94, [0.4, 1.3, -0.6]], [T_ST, [0.15, 2.0, -0.45], 'snap'], [3.0, [0.15, 2.0, -0.5]], [3.3, [0.2, 0.5, -1.9], 'io']],
    hW: [[0, [0.2, 0.5, -1.9]], [0.5, [0.1, 0.9, -1.4], 'io'], [1.1, [0.0, 1.1, -1.2]], [1.5, [0.3, 1.4, -0.5], 'out3'], [T_ST, [0.0, 0.8, -1.7], 'snap'], [3.0, [0.0, 0.8, -1.7]], [3.3, [0.2, 0.5, -1.9], 'io']],
    wS: [[0, 0], [T_ST - 0.05, 0], [T_ST + 0.1, 1, 'snap'], [3.0, 1], [3.3, 0]],
    pS: [[0, 1], [0.9, 1], [1.0, 2], [1.4, 2], [1.5, 1], [3.3, 1]], pW: [[0, 1]],
    // the walk into the stance: the weak foot steps out (plant 0.36), then the strong foot (plant 0.52)
    fS: [[0, [0.05, 0.5, 0]], [0.38, [0.05, 0.5, 0]], [0.45, [0.14, 0.5, 0.26], 'out'], [0.52, [0.12, 0.45, 0], 'in'], [3.0, [0.12, 0.5, 0]], [3.3, [0.05, 0.5, 0]]],
    fW: [[0, [-0.05, 0.5, 0]], [0.22, [-0.05, 0.5, 0]], [0.29, [-0.14, 0.5, 0.26], 'out'], [0.36, [-0.12, 0.45, 0], 'in'], [3.0, [-0.12, 0.5, 0]], [3.3, [-0.05, 0.5, 0]]],
    fSon: [[0, 0], [0.2, 1], [3.0, 1], [3.3, 0]], fWon: [[0, 0], [0.2, 1], [3.0, 1], [3.3, 0]],
  },

  // ---------------------------------------------------------------- the camera: wide and smooth, a slow roll through the spin, a crisp stop
  lens: {
    z: [[0, 1], [0.32, 0.8, 'crit'], [0.52, 0.82], [1.1, 1.46, 'push'], [T_SPIN, 1.5], [1.94, 1.66, 'io'], [T_ST, 1.92, 'snap'], [2.42, 1.52, 'out3'], [2.62, 1.2, 'crit'], [2.95, 1.18], [3.26, 1, 'io']],
    target: [[0, 'hero'], [0.32, 'pair:rim', 'crit'], [0.52, 'pair:rim'], [0.95, 'hero', 'io'], [2.42, 'hero'], [2.62, 'pair:defender', 'crit'], [2.95, 'pair:defender'], [3.22, 'hero', 'io']],
    ox: [[0, 0], [0.52, 0], [0.9, 0.05, 'io'], [1.9, -0.03, 'io'], [T_ST + 0.1, 0.06, 'out3'], [2.5, 0, 'io'], [3.26, 0]],
    oy: [[0, 0], [0.52, 0], [0.9, 0.05, 'io'], [2.42, 0.04], [2.62, 0, 'io'], [3.26, 0]],
    roll: [[0, 0], [1.1, 0.5, 'io'], [T_SPIN, 0.6], [1.95, 5, 'io'], [T_ST, 0, 'snap'], [3.2, 0]],
    fz: [[0, 3.3], [T_ST, 3.8, 'io'], [3.2, 3.3, 'io']],
  },
  shake: [{ t: T_ST, amp: 2.2, f: 15, d: 13, ang: 1.5 }],                        // one short tight one, at the stop
  // the stop is a sideways jolt (the spin's momentum killed), not a fall
  kick: [{ t: T_ST, amp: 5, dir: 'side', f: 13, damp: 0.75, roll: -0.8 }],

  // ---------------------------------------------------------------- light: black, and metal
  stage: {
    col: '#050300',
    dark: [[0, 0], [0.32, 0.4, 'io'], [0.52, 0.45], [0.9, 0.95, 'io'], [T_ST, 0.96], [2.3, 0.88, 'out3'], [2.85, 0.9], [3.26, 0, 'io']],
    pool: [[0, 80], [0.52, 70], [0.9, 40, 'io'], [T_SPIN, 34], [T_ST - 0.02, 30], [T_ST, 62, 'snap'], [2.9, 44], [3.26, 90, 'io']],
    mono: [[0, 0], [0.4, 0.4, 'io'], [0.9, 0.55, 'io'], [2.9, 0.55], [3.26, 0, 'io']],
    bars: [[0, 0], [0.5, 0.1, 'io'], [3.0, 0.1], [3.26, 0, 'io']],
    rimCol: P.hot, rim: [[0, 0], [0.5, 0.5, 'io'], [T_SPIN, 0.7], [T_ST, 1, 'snap'], [3.0, 0.5], [3.26, 0]],
    floorCol: P.mid, floor: [[0, 0], [0.5, 0.2, 'io'], [T_SPIN, 0.3], [T_ST, 0.62, 'snap'], [2.9, 0.4], [3.3, 0]],
    floorR: [[0, 3], [T_SPIN, 4.4], [T_ST, 7, 'snap'], [3.3, 5]],
    vignCol: '#030200', vign: [[0, 0], [0.52, 0.3], [0.9, 0.7, 'io'], [3.0, 0.7], [3.26, 0, 'io']],
  },
  aura: {
    k: [[0.5, 0], [T_SPIN, 0.3, 'io'], [1.9, 0.5], [T_ST, 1.05, 'snap'], [2.9, 0.65], [3.2, 0, 'io']],
    h: 11, amp: 0.8, speed: 0.55, side: 2, w: 1, alpha: 0.95, cols: [P.core, P.hot, P.mid, P.deep, P.dark],
  },
  // (no flat silhouette frame: the stop is struck in metal - the ring of diamonds, the sheen, the plate)
  flash: [{ t: T_ST, d: 0.03, col: '#fff2b0', a: 0.35 }],
  lines: [],

  // every foot contact: a gold corner on the floor under that foot and a heel click on metal
  plant: {
    sfx: 'live.gold.heel', v: 0.6,
    fx: [{ d: 0.6, pass: 'ground', tag: 'ground', fn: (g, lt, C, it) => corner(g, it.x, it.y, lt, it.plant.i % 2 === 1) }],
  },
  cues: [
    { t: 0.55, sfx: 'live.gold.shimmer', v: 0.7 },
    { t: 0.95, sfx: 'live.gold.wrap', v: 0.6 },
    { t: 1.16, sfx: 'live.gold.tick', v: 0.5, pitch: 0.8 },
    { t: T_SPIN, sfx: 'live.gold.spin', v: 0.8 },
    { t: T_ST, sfx: 'live.gold.stop', v: 1 },
    { t: T_ST + 0.06, sfx: 'live.gold.sheen', v: 0.8 },
    { t: T_ST + 0.2, sfx: 'live.gold.shine', v: 0.7 },
  ],

  // ---------------------------------------------------------------- effects
  fx: [
    // -- the floor: lines racing in from the edges of the court at right angles (seen in the wide shot), a polished
    //    reflection under him
    ...[0, 1, 2, 3, 4, 5, 6, 7].map((i) => ({ t: 0.1 + i * 0.08, d: 1.9, pass: 'back', tag: 'energy', fn: (g, lt, C) => {
      const pts = pathIn(C, i), L = pathLen(pts), head = lt * 30, a = 1 - sat((lt - 1.4) / 0.4);
      if (head - 8 > L) return;
      runLine(g, pts, Math.min(head, L), Math.max(0, head - 8), i % 3 === 0 ? P.hot : P.mid, a, 1);
    } })),
    { t: 0.2, d: 3.1, pass: 'back', tag: 'light', fn: reflect },

    // -- the diamonds: they come up one by one, and circle him through the spin; at the stop, the ring
    { t: 0.9, d: 2.42, pass: 'split', tag: 'props', fn: (g, lt, C, it) => diamonds(g, lt, C, it, 0.9) },

    // -- the shimmy (0.55 - 1.05): thin gold sparks flick off each real shoulder in turn
    ...[0, 1, 2, 3].map((i) => ({ t: 0.62 + i * 0.12, d: 0.3, pass: 'split', tag: 'sparks', fn: (g, lt, C) => { const s = jnt(C, i % 2 ? 'shW' : 'shS', J); g.parts({ x: s.x, y: s.y, z: s.z, lt, n: 4, seed: C.seed + 11 + i, shape: 'vline', radial: false, r: [0.05, 0.3], up: [1.5, 3.4], life: [0.15, 0.3], len: 3, size: 1, cols: [P.core, P.hot, P.mid], split: true }); } })),
    // (the wrap: the hand's own path round his back leaves a short gold streak, from the real hand)
    { t: 0.8, d: 0.55, pass: 'split', tag: 'sparks', fn: (g, lt, C) => { const h = jnt(C, 'handS', J); g.parts({ x: h.x, y: h.y, z: h.z, lt, n: 3, seed: C.seed + 16 + Math.floor(lt / 0.06), shape: 'px', radial: false, r: 0.05, up: [0.1, 0.4], life: [0.15, 0.25], size: 1, cols: [P.core, P.hot], split: true }); } },

    // -- the wind-up and the spin (1.16 - 2.0): bands of metal light turn round his waist, faster as he goes
    { t: 1.2, d: T_ST - 1.2, pass: 'back', tag: 'waves', fn: (g, lt, C, it) => {
      const T = it.t + lt, u = sat((T - T_SPIN) / 0.72), k = sat(lt / 0.2), hp = jnt(C, 'hip', J);
      g.ring({ x: C.hx, y: C.hy, z: hp.z, r: 2.6, sq: 0.2, w: 1, col: P.hot, alpha: k * (0.5 + 0.5 * u), kind: 'dash', n: 6, frac: 0.35, rot: u * u * TAU * 3 });
      g.ring({ x: C.hx, y: C.hy, z: hp.z + 1.4, r: 2.2, sq: 0.2, w: 1, col: P.core, alpha: k * u, kind: 'dash', n: 5, frac: 0.25, rot: -u * u * TAU * 3 });
    } },
    // (the floor under the spin: a square that turns, drawn in straight lines)
    { t: T_SPIN, d: T_ST - T_SPIN, pass: 'back', tag: 'ground', fn: (g, lt, C) => {
      const u = sat(lt / (T_ST - T_SPIN)), k = sat(lt / 0.15);
      g.ring({ x: C.x, y: C.y, r: 2.1, w: 1, col: P.mid, alpha: 0.9 * k, kind: 'poly', n: 4, rot: u * u * TAU * 1.5 });
      g.ring({ x: C.x, y: C.y, r: 2.7, w: 1, col: P.deep, alpha: 0.8 * k, kind: 'poly', n: 4, rot: -u * u * TAU });
    } },

    // -- THE STOP (2.02): struck like metal
    // the plate: a filled octagon of gold stamped under him (out in 0.12 s, it stays and dims), with its edge
    { t: T_ST, d: 3.3 - T_ST, pass: 'ground', tag: 'ground', fn: (g, lt, C) => {
      const u = 1 - Math.pow(1 - sat(lt / 0.12), 3), k = 1 - sat((lt - 0.9) / 0.38), r = 0.6 + 4.0 * u;
      plate(g, C.x, C.y, r, 0.1, lt < 0.05 ? P.hot : P.deep, (lt < 0.05 ? 0.75 : 0.5) * k);
      plate(g, C.x, C.y, r * 0.62, 0.1, P.mid, 0.25 * k);
    } },
    // a clean ring of straight segments: out in 0.35 s, then it stays and turns, very slowly
    { t: T_ST, d: 0.4, pass: 'back', tag: 'waves', fn: (g, lt, C) => g.wave({ x: C.x, y: C.y, lt, dur: 0.36, r0: 0.7, r1: 4.6, w0: 3, w1: 2, ease: 'out5', cols: [P.core, P.hot, P.hot, P.mid], kind: 'poly', n: 8, rot: 0.1 }) },
    { t: T_ST + 0.04, d: 0.4, pass: 'back', tag: 'waves', fn: (g, lt, C) => g.wave({ x: C.x, y: C.y, lt, dur: 0.36, r0: 0.5, r1: 6.6, w0: 1, w1: 1, ease: 'out3', cols: [P.hot, P.mid, P.deep], kind: 'poly', n: 8, rot: 0.3 }) },
    { t: T_ST + 0.36, d: 3.3 - T_ST - 0.36, pass: 'back', tag: 'ground', fn: (g, lt, C) => {
      const k = 1 - sat((lt - 0.8) / 0.55);
      g.ring({ x: C.x, y: C.y, r: 4.6, w: 2, col: P.hot, alpha: k, kind: 'poly', n: 8, rot: 0.1 + lt * 0.12 });
      g.ring({ x: C.x, y: C.y, r: 5.1, w: 1, col: P.deep, alpha: k, kind: 'poly', n: 8, rot: 0.1 + lt * 0.12 + TAU / 16 });
    } },
    // the sheen: one slanted band of light across him and the floor (back: the band; front: a 1-px line)
    { t: T_ST + 0.03, d: 0.3, pass: 'split', tag: 'light', fn: (g, lt, C) => sheen(g, lt, C, 0.26) },
    // lines out along the floor again, right-angled
    ...[0, 1, 2, 3, 4, 5].map((i) => ({ t: T_ST + i * 0.03, d: 0.9, pass: 'back', tag: 'energy', fn: (g, lt, C) => {
      const pts = pathOut(C, i), L = pathLen(pts), head = lt * 44, a = 1 - sat((lt - 0.55) / 0.3);
      if (head - 8 > L) return;
      runLine(g, pts, Math.min(head, L), Math.max(0, head - 8), i % 2 ? P.core : P.hot, a, 1);
    } })),
    // black shards with gold edges thrown off the plate: the gold one is a size larger under the black one
    { t: T_ST, d: 0.9, pass: 'split', tag: 'debris', fn: (g, lt, C) => g.parts({ x: C.x, y: C.y, z: 0.3, lt, n: 18, seed: C.seed + 21, shape: 'shard', r: [3.6, 4.4], speed: [3, 9], up: [3, 9], grav: 32, drag: 1.6, ysq: SQ, spin: 4, life: [0.5, 0.9], size: [4, 7], cols: [P.hot, P.mid, P.deep], core: P.core, split: true, fixed: true }) },
    { t: T_ST, d: 0.9, pass: 'split', tag: 'debris', fn: (g, lt, C) => g.parts({ x: C.x, y: C.y, z: 0.3, lt, n: 18, seed: C.seed + 21, shape: 'shard', r: [3.6, 4.4], speed: [3, 9], up: [3, 9], grav: 32, drag: 1.6, ysq: SQ, spin: 4, life: [0.5, 0.9], size: [3, 5.6], cols: [P.ink], split: true, fixed: true }) },
    // thin metal sparks off the planted feet, low and flat along the floor
    { t: T_ST, d: 0.5, pass: 'split', tag: 'sparks', fn: (g, lt, C) => { const f = jnt(C, 'footS', J); g.parts({ x: f.x, y: f.y, z: 0.15, lt, n: 16, seed: C.seed + 22, shape: 'streak', speed: [8, 18], up: [0.5, 3], grav: 20, drag: 2.6, ysq: SQ, life: [0.15, 0.36], len: 0.035, cols: [P.core, P.hot, P.mid], core: P.core, glow: P.hot, glowK: 0.5, split: true }); } },
    // the hit itself: a four-point star from the real open hand, a second on his chest
    { t: T_ST, d: 0.34, pass: 'front', tag: 'light', fn: (g, lt, C) => { const h = jnt(C, 'handS', J); g.glint({ x: h.x, y: h.y, z: h.z, lt, dur: 0.34, r: 8, col: P.core, glow: P.hot }); } },
    { t: T_ST + 0.12, d: 0.3, pass: 'front', tag: 'light', fn: (g, lt, C) => { const h = jnt(C, 'chest', J2); g.glint({ x: h.x, y: h.y, z: h.z, lt, dur: 0.3, r: 5, col: P.hot, glow: P.mid }); } },

    // -- the hold (2.4 - 3.0): the ring of diamonds turns, a glint every so often on the open hand; nothing else moves
    ...[2.5, 2.78].map((t, i) => ({ t, d: 0.4, pass: 'front', tag: 'light', fn: (g, lt, C) => { const h = jnt(C, i ? 'handW' : 'handS', J); g.glint({ x: h.x, y: h.y, z: h.z, lt, dur: 0.4, r: 4, col: P.core, glow: P.hot }); } })),
  ],
  // ---- sound: metal and glass. Small exact clicks, a whirl that winds up, one hard ringing stop, a sheen.
  sounds: {
    // a heel coming down on a metal floor: a click with a short low knock
    'live.gold.heel': (s) => {
      s.metal(2900, 0.04, { gain: 0.08, hp: 2400 });
      s.noise(0.015, { type: 'highpass', f0: 4200, gain: 0.18, attack: 0.0005 });
      s.osc('sine', 180, 90, 0.06, { gain: 0.22, attack: 0.002 });
      return 0.08;
    },
    // anticipation: a coin-edge click
    'live.gold.tick': (s) => {
      s.metal(2400, 0.05, { gain: 0.1, hp: 2600 });
      s.osc('square', 1800, 1200, 0.03, { gain: 0.07, lp: 5200 });
      return 0.07;
    },
    // the shoulders: a quick climb of small bells
    'live.gold.shimmer': (s) => {
      s.arp([1319, 1760, 2093, 2637], 0.05, { type: 'triangle', gain: 0.06, dur: 0.12 });
      s.sweep(4200, 9000, 0.3, { gain: 0.035, q: 2 });
      return 0.36;
    },
    // the ball goes round his back: a low smooth pass of air
    'live.gold.wrap': (s) => {
      s.sweep(300, 900, 0.34, { gain: 0.12, q: 2 });
      s.osc('sine', 110, 82, 0.34, { gain: 0.2, attack: 0.1 });
      return 0.38;
    },
    // accumulation: the spin winds up
    'live.gold.spin': (s) => {
      s.sweep(400, 3200, 0.7, { gain: 0.14, q: 4, attack: 0.5 });
      s.osc('sawtooth', 110, 330, 0.7, { gain: 0.05, attack: 0.45, lp: 1800 });
      s.osc('sine', 70, 140, 0.7, { gain: 0.2, attack: 0.5 });
      s.crackle(0.7, { rate: 30, gain: 0.05, f0: 5200 });
      return 0.74;
    },
    // climax: the dead stop. A click, a low body, struck metal ringing
    'live.gold.stop': (s) => {
      s.noise(0.03, { type: 'highpass', f0: 5000, gain: 0.42, attack: 0.001 });
      s.osc('sine', 130, 46, 0.4, { gain: 0.62, attack: 0.003 });
      s.metal(1100, 0.5, { gain: 0.14 });
      s.bell(660, 0.9, { gain: 0.16, ratio: 2.76, index: 2 });
      return 0.95;
    },
    // the sheen crossing the plate: a bright metallic sweep and the ring of diamonds ticking round
    'live.gold.sheen': (s) => {
      s.sweep(2600, 12000, 0.26, { gain: 0.06, q: 5, attack: 0.05 });
      for (let i = 0; i < 8; i++) s.metal(3200 + i * 180, 0.03, { gain: 0.03, at: i * 0.035 });
      return 0.36;
    },
    // aftermath: light catching an edge
    'live.gold.shine': (s) => {
      s.bell(1760, 0.7, { gain: 0.1 });
      s.bell(2637, 0.6, { gain: 0.07, at: 0.08 });
      s.sweep(6000, 11000, 0.4, { gain: 0.03, q: 2 });
      return 0.8;
    },
  },
};
void ev;
