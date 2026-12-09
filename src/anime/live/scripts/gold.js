// live/scripts/gold.js - GOLD's Awakening, "Different Level", with the real player.
// The idea: SWAGGER. He is not straining, he is showing off. A slow confident stance on a floor like polished metal,
// a shoulder shimmy, a slow wrap of the hand round the back, then one streetball spin that stops dead, and he holds
// one arm out, palm down, as if dismissing the court. Everything that shines is hard-edged: thin gold lines racing
// along the floor and turning only at right angles, flat gold diamonds that tilt and catch the light, black shards
// with gold edges, one clean ring of straight segments that stays. Metal and edges; nothing smoky, no mirrors.
// Reference (docs/research/cine-vfx-breakdown.md s.7, observed): court dimmed about 60% with a vignette, small gold
// flecks, rare four-point glints that each land, a one-frame gold flash, a held stillness before the release.
// Adapted: the shimmy, the wrap, the spin and the dismissing arm are ours (the real puppet); so is every effect.
import { TAU, ev, sat, lerp, hsh, win } from '../kit.js';

const P = { core: '#fff6c8', hot: '#ffd23a', mid: '#e0a010', deep: '#8a5a08', dark: '#241604', ink: '#0a0600', bright: '#ffd23a' };
const GOLD = [P.deep, P.mid, P.hot, P.core];                       // a metal ramp, dark to bright
const HOLD = 'hold';
const T_SPIN = 1.3, T_ST = 2.02;                                   // the spin starts, and stops dead
const PPF = 8, SQ = 0.62;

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
  const y0 = C.y + (h(0) - 0.5) * 11, xa = C.x + side * (8 + h(1) * 4), y1 = C.y + (h(2) - 0.5) * 5, xe = C.x + side * (2.8 + h(3) * 1.6);
  return [[C.x + side * 24, y0], [xa, y0], [xa, y1], [xe, y1], [xe, C.y + (h(4) - 0.5) * 0.8]];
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

// the diamonds that circle him: when each appears, how high, how far out; they turn the whole way round with his spin
const ND = 9;
function diamonds(g, lt, C, it, t0) {
  const T = it.t + lt;
  for (let i = 0; i < ND; i++) {
    const h = (j) => hsh(C.seed + 700, i, j), ap = t0 + i * 0.07, k = sat((T - ap) / 0.16);
    if (k <= 0) continue;
    const out = lerp(3.0, 4.1, sat((T - T_ST) / 0.3)) + (h(1) - 0.5) * 0.9;
    const a = (i / ND) * TAU + 0.5 * T + TAU * 1.0 * ((x) => x * x * (3 - 2 * x))(sat((T - T_SPIN) / 0.72));
    const y = C.y + Math.sin(a) * out * SQ, x = C.x + Math.cos(a) * out, z = 0.9 + h(2) * 5.3 + 0.18 * Math.sin(T * 2.2 + i);
    if ((g.pass === 'back') !== (y < C.y)) continue;
    const rot = T * (2.2 + h(3) * 1.8) + h(4) * TAU, r = (2.6 + h(5) * 2.4) * k + 0.01;
    const lit = facet(g, x, y, z, r, rot, P.core);
    const fp = (T * 0.8 + h(6)) % 1;
    if (lit && k >= 1) g.glint({ x, y, z, lt: ((T * 5 + i * 3) % 4) * 0.05, dur: 0.18, r: 3, col: P.core, glow: P.mid });
    void fp;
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

export default {
  id: 'gold', name: 'gold.differentLevel', dur: 3.3, tail: 2.4, pal: P,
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
    wide: [[0, 0.1], [1.0, 0.2, 'io'], [T_SPIN, 0.3], [T_ST, 0.35], [3.0, 0.3], [3.3, 0]],
    // (the shoulder shimmy: both shoulders trading, wrists loose, 0.55 - 1.05)
    fn: (Pm, p, T) => { const k = win(T, 0.55, 1.07, 0.1, 0.12); Pm.twist += Math.sin(T * 13) * 0.22 * k; Pm.lr += Math.sin(T * 13 + 1.6) * 0.05 * k; Pm.lf += Math.sin(T * 26) * 0.012 * k; },
    // the strong hand slides round behind his back (slow), comes out in the spin, and ends flat and out, palm down
    hS: [[0, [0.2, 0.5, -1.9]], [0.7, [0.2, 0.5, -1.9]], [1.1, [-0.5, 0.15, -1.3], 'io'], [T_SPIN + 0.02, [-0.55, 0.2, -1.2]], [1.6, [0.5, 1.1, -0.9], 'out3'], [1.94, [0.4, 1.3, -0.6]], [T_ST, [0.15, 2.0, -0.45], 'snap'], [3.0, [0.15, 2.0, -0.5]], [3.3, [0.2, 0.5, -1.9], 'io']],
    hW: [[0, [0.2, 0.5, -1.9]], [0.5, [0.1, 0.9, -1.4], 'io'], [1.1, [0.0, 1.1, -1.2]], [1.5, [0.3, 1.4, -0.5], 'out3'], [T_ST, [0.0, 0.8, -1.7], 'snap'], [3.0, [0.0, 0.8, -1.7]], [3.3, [0.2, 0.5, -1.9], 'io']],
    wS: [[0, 0], [T_ST - 0.05, 0], [T_ST + 0.1, 1, 'snap'], [3.0, 1], [3.3, 0]],
    pS: [[0, 1], [0.9, 1], [1.0, 2], [1.4, 2], [1.5, 1], [3.3, 1]], pW: [[0, 1]],
    fS: [[0, [0.05, 0.5, 0]], [0.5, [0.12, 0.45, 0], 'io'], [3.0, [0.12, 0.5, 0]], [3.3, [0.05, 0.5, 0]]],
    fW: [[0, [-0.05, 0.5, 0]], [0.5, [-0.12, 0.45, 0], 'io'], [3.0, [-0.12, 0.5, 0]], [3.3, [-0.05, 0.5, 0]]],
    fSon: [[0, 0], [0.4, 1], [3.0, 1], [3.3, 0]], fWon: [[0, 0], [0.4, 1], [3.0, 1], [3.3, 0]],
  },

  // ---------------------------------------------------------------- the camera: smooth, a slow roll through the spin, a crisp stop
  lens: {
    z: [[0, 1], [0.45, 1.3, 'io'], [1.1, 1.46, 'io'], [T_SPIN, 1.5], [1.94, 1.66, 'io'], [T_ST, 1.92, 'snap'], [2.45, 1.52, 'out3'], [2.95, 1.46], [3.26, 1, 'io']],
    ox: [[0, 0], [0.45, 0.05, 'io'], [1.9, -0.03, 'io'], [T_ST + 0.1, 0.06, 'out3'], [3.26, 0, 'io']],
    oy: [[0, 0], [0.5, 0.05, 'io'], [3.26, 0, 'io']],
    roll: [[0, 0], [1.1, 0.5, 'io'], [T_SPIN, 0.6], [1.95, 5, 'io'], [T_ST, 0, 'snap'], [3.2, 0]],
    fz: [[0, 3.3], [T_ST, 3.8, 'io'], [3.2, 3.3, 'io']],
  },
  shake: [{ t: T_ST, amp: 3.4, f: 15, d: 13, ang: 1.5 }],                       // one short tight one, at the stop

  // ---------------------------------------------------------------- light: black, and metal
  stage: {
    col: '#050300',
    dark: [[0, 0], [0.4, 0.95, 'io'], [T_ST, 0.96], [2.3, 0.88, 'out3'], [2.85, 0.92], [3.26, 0, 'io']],
    pool: [[0, 80], [0.4, 40, 'io'], [T_SPIN, 34], [T_ST - 0.02, 30], [T_ST, 62, 'snap'], [2.9, 44], [3.26, 90, 'io']],
    mono: [[0, 0], [0.4, 0.55, 'io'], [2.9, 0.55], [3.26, 0, 'io']],
    bars: [[0, 0], [0.5, 0.1, 'io'], [3.0, 0.1], [3.26, 0, 'io']],
    rimCol: P.hot, rim: [[0, 0], [0.5, 0.5, 'io'], [T_SPIN, 0.7], [T_ST, 1, 'snap'], [3.0, 0.5], [3.26, 0]],
    floorCol: P.mid, floor: [[0, 0], [0.5, 0.2, 'io'], [T_SPIN, 0.3], [T_ST, 0.62, 'snap'], [2.9, 0.4], [3.3, 0]],
    floorR: [[0, 3], [T_SPIN, 4.4], [T_ST, 7, 'snap'], [3.3, 5]],
    vignCol: '#030200', vign: [[0, 0], [0.5, 0.7, 'io'], [3.0, 0.7], [3.26, 0, 'io']],
  },
  aura: {
    k: [[0.5, 0], [T_SPIN, 0.3, 'io'], [1.9, 0.5], [T_ST, 1.05, 'snap'], [2.9, 0.65], [3.2, 0, 'io']],
    h: 11, amp: 0.8, speed: 0.55, side: 2, w: 1, alpha: 0.95, cols: [P.core, P.hot, P.mid, P.deep, P.dark],
  },
  // one hard bright frame at the stop, then two impact frames: the real silhouette, gold on black and black on gold
  flash: [{ t: T_ST, d: 0.06, col: '#fff2b0', a: 0.8 }],
  impact: [{ t: T_ST + 0.04, d: 0.12, n: 18, frames: [{ bg: P.hot, sil: P.ink }, { bg: P.ink, sil: P.hot, lines: P.mid }] }],
  lines: [],

  cues: [
    { t: 0.3, sfx: 'live.gold.tick', v: 0.7 },
    { t: 0.55, sfx: 'live.gold.shimmer', v: 0.7 },
    { t: 0.95, sfx: 'live.gold.wrap', v: 0.6 },
    { t: 1.16, sfx: 'live.gold.tick', v: 0.5, pitch: 0.8 },
    { t: T_SPIN, sfx: 'live.gold.spin', v: 0.8 },
    { t: T_ST, sfx: 'live.gold.stop', v: 1 },
    { t: T_ST + 0.2, sfx: 'live.gold.shine', v: 0.7 },
  ],

  // ---------------------------------------------------------------- effects
  fx: [
    // -- the floor: lines racing in at right angles, a polished reflection under him (0.3 - 1.4)
    ...[0, 1, 2, 3, 4, 5].map((i) => ({ t: 0.3 + i * 0.1, d: 1.7, pass: 'back', tag: 'energy', fn: (g, lt, C) => {
      const pts = pathIn(C, i), L = pathLen(pts), head = lt * 24, a = 1 - sat((lt - 1.2) / 0.4);
      if (head - 7 > L) return;
      runLine(g, pts, Math.min(head, L), Math.max(0, head - 7), i % 3 === 0 ? P.hot : P.mid, a, 1);
    } })),
    { t: 0.2, d: 3.1, pass: 'back', tag: 'light', fn: reflect },

    // -- the diamonds: they come up one by one, and circle him through the spin
    { t: 0.9, d: 2.42, pass: 'split', tag: 'props', fn: (g, lt, C, it) => diamonds(g, lt, C, it, 0.9) },

    // -- the shimmy (0.55 - 1.05): thin gold sparks flick off his shoulders
    { t: 0.55, d: 0.55, pass: 'split', tag: 'sparks', fn: (g, lt, C) => g.parts({ x: C.hx, y: C.hy, z: [3.6, 4.6], lt, n: 10, seed: C.seed + 11, shape: 'vline', radial: false, r: [0.5, 1.1], up: [1.2, 3], life: [0.2, 0.4], stagger: 0.4, len: 3, size: 1, cols: [P.core, P.hot, P.mid], split: true }) },

    // -- the wind-up and the spin (1.16 - 2.0): bands of metal light turn round his waist, faster as he goes
    { t: 1.2, d: T_ST - 1.2, pass: 'back', tag: 'waves', fn: (g, lt, C, it) => {
      const T = it.t + lt, u = sat((T - T_SPIN) / 0.72), k = sat(lt / 0.2);
      g.ring({ x: C.hx, y: C.hy, z: 2.2, r: 2.6, sq: 0.2, w: 1, col: P.hot, alpha: k * (0.5 + 0.5 * u), kind: 'dash', n: 6, frac: 0.35, rot: u * u * TAU * 3 });
      g.ring({ x: C.hx, y: C.hy, z: 3.6, r: 2.2, sq: 0.2, w: 1, col: P.core, alpha: k * u, kind: 'dash', n: 5, frac: 0.25, rot: -u * u * TAU * 3 });
    } },
    // (the floor under the spin: a square that turns, drawn in straight lines)
    { t: T_SPIN, d: T_ST - T_SPIN, pass: 'back', tag: 'ground', fn: (g, lt, C, it) => {
      const u = sat(lt / (T_ST - T_SPIN)), k = sat(lt / 0.15);
      g.ring({ x: C.x, y: C.y, r: 2.1, w: 1, col: P.mid, alpha: 0.9 * k, kind: 'poly', n: 4, rot: u * u * TAU * 1.5 });
      g.ring({ x: C.x, y: C.y, r: 2.7, w: 1, col: P.deep, alpha: 0.8 * k, kind: 'poly', n: 4, rot: -u * u * TAU });
    } },

    // -- THE STOP (2.02)
    // a clean ring of straight segments: out in 0.35 s, then it stays and turns, very slowly
    { t: T_ST, d: 0.4, pass: 'back', tag: 'waves', fn: (g, lt, C) => g.wave({ x: C.x, y: C.y, lt, dur: 0.36, r0: 0.7, r1: 4.6, w0: 3, w1: 2, ease: 'out5', cols: [P.core, P.hot, P.hot, P.mid], kind: 'poly', n: 8, rot: 0.1 }) },
    { t: T_ST + 0.04, d: 0.4, pass: 'back', tag: 'waves', fn: (g, lt, C) => g.wave({ x: C.x, y: C.y, lt, dur: 0.36, r0: 0.5, r1: 6.6, w0: 1, w1: 1, ease: 'out3', cols: [P.hot, P.mid, P.deep], kind: 'poly', n: 8, rot: 0.3 }) },
    { t: T_ST + 0.36, d: 3.3 - T_ST - 0.36, pass: 'back', tag: 'ground', fn: (g, lt, C) => {
      const k = 1 - sat((lt - 0.8) / 0.55);
      g.ring({ x: C.x, y: C.y, r: 4.6, w: 2, col: P.hot, alpha: k, kind: 'poly', n: 8, rot: 0.1 + lt * 0.12, });
      g.ring({ x: C.x, y: C.y, r: 5.1, w: 1, col: P.deep, alpha: k, kind: 'poly', n: 8, rot: 0.1 + lt * 0.12 + TAU / 16 });
    } },
    // (a short upright blade of light stands on every corner of it, raised in order round the ring)
    { t: T_ST + 0.1, d: 1.0, pass: 'split', tag: 'energy', fn: (g, lt, C) => {
      for (let i = 0; i < 8; i++) {
        const a = 0.1 + (i / 8) * TAU, y = C.y + Math.sin(a) * 4.6 * SQ, l2 = lt - i * 0.025; if (l2 < 0) continue;
        if ((g.pass === 'back') !== (y < C.y)) continue;
        g.beam({ x: C.x + Math.cos(a) * 4.6, y, z0: 0, z1: 3.4 * sat(l2 / 0.06), w: l2 < 0.12 ? 3 : 1, cols: [P.core, P.hot], alpha: 1 - sat((l2 - 0.25) / 0.45) });
      }
    } },
    // lines out along the floor again, right-angled
    ...[0, 1, 2, 3, 4, 5].map((i) => ({ t: T_ST + i * 0.03, d: 0.9, pass: 'back', tag: 'energy', fn: (g, lt, C) => {
      const pts = pathOut(C, i), L = pathLen(pts), head = lt * 44, a = 1 - sat((lt - 0.55) / 0.3);
      if (head - 8 > L) return;
      runLine(g, pts, Math.min(head, L), Math.max(0, head - 8), i % 2 ? P.core : P.hot, a, 1);
    } })),
    // black shards with gold edges: the gold one is a size larger under the black one, the same flight
    { t: T_ST, d: 0.9, pass: 'split', tag: 'debris', fn: (g, lt, C) => g.parts({ x: C.x, y: C.y, z: 0.3, lt, n: 22, seed: C.seed + 21, shape: 'shard', r: [0.4, 1.3], speed: [4, 13], up: [3, 11], grav: 32, drag: 1.6, ysq: SQ, spin: 4, life: [0.5, 0.9], size: [4, 7], cols: [P.hot, P.mid, P.deep], core: P.core, split: true, fixed: true }) },
    { t: T_ST, d: 0.9, pass: 'split', tag: 'debris', fn: (g, lt, C) => g.parts({ x: C.x, y: C.y, z: 0.3, lt, n: 22, seed: C.seed + 21, shape: 'shard', r: [0.4, 1.3], speed: [4, 13], up: [3, 11], grav: 32, drag: 1.6, ysq: SQ, spin: 4, life: [0.5, 0.9], size: [3, 5.6], cols: [P.ink], split: true, fixed: true }) },
    // thin metal sparks, straight up and out
    { t: T_ST, d: 0.6, pass: 'split', tag: 'sparks', fn: (g, lt, C) => g.parts({ x: C.x, y: C.y, z: [0.3, 3], lt, n: 22, seed: C.seed + 22, shape: 'streak', radial: true, r: [0.5, 1.2], speed: [8, 20], up: [3, 11], grav: 30, drag: 2.4, ysq: SQ, life: [0.2, 0.45], len: 0.035, cols: [P.core, P.hot, P.mid, P.deep], core: P.core, glow: P.hot, glowK: 0.6, split: true }) },
    // the hit itself: a four-point star at the open hand, a second on his chest
    { t: T_ST, d: 0.34, pass: 'front', tag: 'light', fn: (g, lt, C) => g.glint({ x: C.hx + C.m * 2.3, y: C.hy, z: 3.9, lt, dur: 0.34, r: 8, col: P.core, glow: P.hot }) },
    { t: T_ST + 0.12, d: 0.3, pass: 'front', tag: 'light', fn: (g, lt, C) => g.glint({ x: C.hx - C.m * 0.1, y: C.hy + 0.3, z: 5.4, lt, dur: 0.3, r: 5, col: P.hot, glow: P.mid }) },

    // -- the hold (2.4 - 3.0): the diamonds keep turning, a glint every so often on the open hand; nothing else moves
    { t: 2.5, d: 0.45, pass: 'front', tag: 'light', fn: (g, lt, C) => g.glint({ x: C.hx + C.m * 3.0, y: C.hy, z: 3.7, lt, dur: 0.45, r: 4, col: P.core, glow: P.hot }) },
    { t: 2.8, d: 0.35, pass: 'front', tag: 'light', fn: (g, lt, C) => g.glint({ x: C.hx - C.m * 2.1, y: C.hy + 0.2, z: 5.0, lt, dur: 0.35, r: 4, col: P.core, glow: P.hot }) },
  ],
  // ---- sound: metal and glass. Small exact clicks, a whirl that winds up, one hard ringing stop.
  sounds: {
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
