// live/scripts/phantom.js - PHANTOM's Awakening, "Vanishing Point", with the real player.
// The idea: QUIET. Nothing is thrown at the screen. He stands in mist, lifts a hand across his face, and comes apart
// into his own outlines; the picture goes out for a breath; he steps out of the mist somewhere else. The camera never
// jolts. What sells it is how still everything is.
// Reference (docs/research/cine-vfx-breakdown.md s.3, observed): a 1.9 s still hold, a dome ring to about three body
// widths in 0.6 s, a pale-blue wash over about 1.2 s, a 4-frame black cut, then mist for about 2 s.
// Adapted: the body fading to its own drifting afterimages and the step out of the mist are ours.
// (q14) MISDIRECTION. The six phases (3.3 s):
//   ESTABLISHMENT 0 - 0.85   wide on him and his man ('pair:defender', z 0.8); a pale wedge on the floor from his man
//                            to him: where his man is looking
//   ANTICIPATION  0.85 - 1.3 the pass fake: the weak foot steps out (planted), the hips turn, the strong hand throws to
//                            the side; a cyan streak leaves the real hand, and the wedge swings after it (the eyes go)
//   ESCALATION    1.3 - 2.14 nobody is watching him: mist, the dome, he thins into his own drifting outlines
//   CLIMAX        2.14 - 2.4 a black cut (no silhouette, no lines on it); he is back where he truly stands, and the
//                            floor lines from the side the eyes went rush in and CONVERGE on him: the vanishing point
//                            (a perspective floor, with rungs). The wedge is still pointing at nothing.
//   AFTERMATH     2.4 - 3.05 the title; the camera opens on him and his man again; the lines and the wedge fade
//   RETURN        3.05 - 3.3 home
import { TAU, ev, sat, lerp } from '../kit.js';
import { stagePt } from './util.js';
import { tri, pattern } from '../../fx/raster.js';

const P = { core: '#f0ffff', hot: '#9ef0ff', mid: '#3fc4e0', deep: '#17647e', dark: '#05141c', ink: '#020a0e', bright: '#9ef0ff' };
const MIST = ['#bfeeff', '#5fb9d4', '#1f6f8a'];
const T_DOME = 1.5, T_CUT = 2.14, T_BACK = 2.28;
const STEP = [2.4, -1.5];                                   // where he recedes to as he thins (feet, stage); he steps out where he truly stands
const HOLD = 'hold';
const out = (C) => ({ x: C.x, y: C.y });
const T_FEINT = 1.06;
const FACE = [[0, 0.3], [0.5, 0.1, 'io'], [0.9, 0.1], [T_FEINT, 0.45, 'out3'], [1.4, 0.1, 'io'], [T_DOME, 0.1], [2.1, 0.85, 'io'], [T_BACK, -0.35, HOLD], [3.3, -0.1, 'io']];
const SJ = {}, HJ = {};
const easeO = (u) => 1 - Math.pow(1 - u, 3);
// his man (live), or null when there is none near
function man(C) { const d = C.subject ? C.subject('defender', SJ) : null; return d && Math.hypot(d.x - C.x, d.y - C.y) > 2 && Math.hypot(d.x - C.x, d.y - C.y) < 30 ? d : null; }
// where the fake goes (once per run): ten feet out to his strong-hand side, square to the line between him and his man
// (so the eyes have to turn); with no man near, to his strong side on the stage
function fakeEnd(C) {
  if (C.R.fe) return C.R.fe;
  const D = man(C);
  if (!D) return (C.R.fe = stagePt(C, 1.5, 10, ev(FACE, T_FEINT)));
  const dx = C.hx - D.x, dy = C.hy - D.y, L = Math.hypot(dx, dy) || 1, sg = C.s || 1;
  return (C.R.fe = { x: C.hx + (dx / L) * 2 - (dy / L) * 10 * sg, y: C.hy + (dy / L) * 2 + (dx / L) * 10 * sg });
}
// a gaze wedge on the floor: apex (ax, ay), pointing along `ang`, `len` long, `half` wide (rad); dithered fill, 1 px edges
function cone(g, ax, ay, ang, len, half, k, cols) {
  if (k <= 0.01 || len < 1) return;
  const bx = ax + Math.cos(ang - half) * len, by = ay + Math.sin(ang - half) * len, cx = ax + Math.cos(ang + half) * len, cy = ay + Math.sin(ang + half) * len, c = g.c;
  const f = pattern(cols[2], 0.28 * k);
  if (f) { c.globalAlpha = 1; c.fillStyle = f; tri(c, g.X(ax), g.Y(ay, 0), g.X(bx), g.Y(by, 0), g.X(cx), g.Y(cy, 0)); }
  g.floorLine({ x0: ax, y0: ay, x1: bx, y1: by, u: 1, col: cols[1], w: 1, alpha: 0.8 * k });
  g.floorLine({ x0: ax, y0: ay, x1: cx, y1: cy, u: 1, col: cols[1], w: 1, alpha: 0.8 * k });
  g.lineW(bx, by, 0, cx, cy, 0, cols[0], 1, 0.6 * k);
}
// the vanishing point: n floor lines from the side at angle `ang` rush in over `rush` s and meet at (px, py); rungs
// across them make it a perspective floor. `lt` local time, `k` alpha.
function fan(g, px, py, ang, lt, k, o = {}) {
  const n = o.n ?? 7, Rr = o.r ?? 10, spread = o.spread ?? 0.17, rush = o.rush ?? 0.16, cols = o.cols, u = easeO(sat(lt / rush)), head = Math.max(0.4, Rr * (1 - u));
  if (k <= 0.01) return;
  for (let i = 0; i < n; i++) {
    const a = ang + (i - (n - 1) / 2) * spread, ca = Math.cos(a), sa = Math.sin(a);
    g.floorLine({ x0: px + ca * Rr, y0: py + sa * Rr, x1: px + ca * head, y1: py + sa * head, u: 1, col: i === (n - 1) / 2 ? cols[0] : i % 2 ? cols[1] : cols[2], w: lt < 0.22 ? 2 : 1, alpha: k, glow: o.glow });
  }
  const a0 = ang - ((n - 1) / 2) * spread, a1 = ang + ((n - 1) / 2) * spread;
  for (const r of [2.5, 4.5, 7]) { if (r < head) continue; g.lineW(px + Math.cos(a0) * r, py + Math.sin(a0) * r, 0, px + Math.cos(a1) * r, py + Math.sin(a1) * r, 0, cols[2], 1, 0.7 * k); }
}
// the fake: a cyan streak from (x0, y0, z0) toward (x1, y1, z1); head and tail run 0..1
function feint(g, x0, y0, z0, x1, y1, z1, hd, tl, k, cols) {
  if (hd <= tl || k <= 0.01) return;
  g.lineW(lerp(x0, x1, tl), lerp(y0, y1, tl), lerp(z0, z1, tl), lerp(x0, x1, hd), lerp(y0, y1, hd), lerp(z0, z1, hd), cols[1], 2, k);
  g.lineW(lerp(x0, x1, Math.max(tl, hd - 0.12)), lerp(y0, y1, Math.max(tl, hd - 0.12)), lerp(z0, z1, Math.max(tl, hd - 0.12)) + 0.15, lerp(x0, x1, hd), lerp(y0, y1, hd), lerp(z0, z1, hd) + 0.15, cols[0], 1, k);
}
const GAZE = ['#e8fbff', '#9ef0ff', '#3fc4e0'];

export default {
  id: 'phantom', name: 'phantom.vanishingPoint', dur: 3.3, tail: 2.6, pal: P,
  ultDraw: { cone, fan, feint, GAZE },
  title: { t: 2.45, d: 0.8, text: 'VANISHING POINT', scale: 2, y: 0.8, pal: ['#ffffff', P.hot], bar: P.mid },

  // ---------------------------------------------------------------- the body: slow, then gone, then simply there
  body: {
    face: FACE,
    // the hips: turned into the fake, then square again; a counter as he goes and as he is back
    hip: [[0, 0], [0.86, -0.1, 'io'], [T_FEINT, 0.5, 'out3'], [1.4, 0.05, 'io'], [T_CUT, -0.22, 'io'], [T_BACK, 0.3, HOLD], [2.9, 0, 'out3']], hipFollow: 0.7,
    slide: [[0, [0, 0]], [T_DOME + 0.1, [0, 0]], [T_CUT, STEP, 'in'], [T_BACK, [0, 0], HOLD], [3.3, [0, 0]]],
    crouch: [[0, 0.1], [0.5, 0.04, 'io'], [T_DOME, 0.04], [2.1, 0.2, 'io'], [T_BACK, 0.62, HOLD], [2.62, 0.36, 'out3'], [3.1, 0.3], [3.3, 0.14]],
    lf: [[0, 0], [T_DOME, -0.04], [2.1, 0.12, 'io'], [T_BACK, 0.42, HOLD], [2.7, 0.1, 'out3'], [3.3, 0]],
    twist: [[0, 0], [T_DOME, 0], [2.1, -0.3, 'io'], [T_BACK, 0.25, HOLD], [2.8, 0, 'out3']],
    nod: [[0, 0.1], [0.6, 0.7, 'io'], [T_DOME, 0.75], [1.72, 0.15, 'io'], [2.1, 0.3], [T_BACK, 0.7, HOLD], [2.6, 0.05, 'out3'], [3.3, 0.1]],
    wide: [[0, 0], [T_BACK, 0.4, HOLD], [3.1, 0.3], [3.3, 0]],
    // (a slow breath: he sways, a little)
    fn: (Pm, p, T) => { const k = sat(T / 0.6) * (1 - sat((T - 1.4) / 0.3)); Pm.lr += Math.sin(T * 2.1) * 0.035 * k; Pm.lf += Math.sin(T * 1.3 + 1) * 0.02 * k; },
    // the strong hand comes up across the face, slowly, and is drawn aside as he goes; the weak hand hangs
    // (the pass fake first: in to the chest, thrown out to his strong side, back; then up across the face)
    hS: [[0, [0.2, 0.5, -1.9]], [0.72, [0.2, 0.5, -1.9]], [0.92, [0.45, 0.35, -0.2], 'io'], [T_FEINT, [0.9, 1.75, 0.1], 'out3'], [1.2, [0.55, 0.9, -0.4], 'io'], [1.46, [0.72, -0.12, 0.42], 'io3'], [T_DOME, [0.72, -0.12, 0.42]], [2.08, [0.3, 1.55, 0.1], 'io'], [T_BACK, [0.9, 0.3, -2.6], HOLD], [2.7, [0.4, 1.0, -1.2], 'out3'], [3.3, [0.2, 0.5, -1.9]]],
    hW: [[0, [0.2, 0.5, -1.9]], [0.92, [0.4, 0.6, -0.3], 'io'], [T_FEINT, [0.2, 0.4, -1.3], 'out3'], [T_DOME, [0.1, 0.45, -1.95]], [2.08, [-0.3, 0.9, -1.5], 'io'], [T_BACK, [-0.6, 1.3, -0.6], HOLD], [2.7, [0.1, 0.9, -1.4], 'out3'], [3.3, [0.2, 0.5, -1.9]]],
    pS: [[0, 1]], pW: [[0, 1]],
    fS: [[0, [0.05, 0.5, 0]], [T_CUT, [0.05, 0.45, 0]], [T_BACK, [0.75, 0.55, 0], HOLD], [3.1, [0.4, 0.6, 0], 'io'], [3.3, [0.05, 0.5, 0]]],
    // the weak foot steps out on the fake (planted), then comes home
    fW: [[0, [-0.05, 0.5, 0]], [0.84, [-0.05, 0.5, 0]], [0.93, [-0.25, 0.45, 0.26], 'out'], [1.03, [-0.55, 0.4, 0], 'in'], [1.45, [-0.05, 0.5, 0], 'io'], [T_CUT, [-0.05, 0.45, 0]], [T_BACK, [-0.7, 0.6, 0], HOLD], [3.1, [-0.3, 0.6, 0], 'io'], [3.3, [-0.05, 0.5, 0]]],
    fSon: [[0, 0], [0.4, 1], [3.1, 1], [3.3, 0]], fWon: [[0, 0], [0.4, 1], [3.1, 1], [3.3, 0]],
  },

  // ---------------------------------------------------------------- the camera: a slow drift. One soft settle.
  lens: {
    follow: 0.6,
    z: [[0, 1], [0.25, 0.8, 'crit'], [1.3, 0.86, 'io'], [1.62, 1.55, 'push'], [T_CUT, 1.78, 'io'], [T_BACK, 1.5, HOLD], [2.6, 1.4, 'out3'], [2.8, 1.06, 'crit'], [3.05, 1.04], [3.26, 1, 'io']],
    target: [[0, 'hero'], [0.25, 'pair:defender', 'crit'], [1.3, 'pair:defender'], [1.62, 'hero', 'io'], [2.6, 'hero'], [2.8, 'pair:defender', 'crit'], [3.05, 'pair:defender'], [3.26, 'hero', 'io']],
    ox: [[0, 0], [1.3, 0], [1.62, -0.05, 'io'], [T_CUT, -0.02], [T_BACK, 0.06, HOLD], [3.26, 0]],
    oy: [[0, 0], [1.3, 0], [1.62, 0.06, 'io'], [2.6, 0.03], [2.8, 0, 'io'], [3.26, 0]],
    roll: [[0, 0], [T_CUT, 1.1, 'io'], [T_BACK, -0.8, HOLD], [3.1, 0, 'io']],
    fz: [[0, 3.3], [T_CUT, 3.9, 'io'], [T_BACK, 3.0, HOLD], [3.2, 3.3]],
  },
  shake: [{ t: T_BACK, amp: 1.4, f: 6, d: 7 }],                              // (the only one, and it is a breath)

  // ---------------------------------------------------------------- light: cold, a pale wash, never a flash
  stage: {
    col: '#020d14',
    dark: [[0, 0], [0.3, 0.45, 'io'], [1.2, 0.55], [T_DOME, 0.8, 'io'], [T_CUT, 0.88], [T_BACK, 0.82, HOLD], [2.9, 0.62], [3.26, 0, 'io']],
    pool: [[0, 70], [0.3, 64, 'io'], [1.2, 58], [T_DOME, 26, 'io'], [T_CUT, 16, 'io'], [T_BACK, 36, HOLD], [3.26, 80]],
    wash: { col: '#b8dcf8', a: [[0.3, 0], [T_DOME, 0.1, 'io'], [2.05, 0.3, 'io'], [T_CUT, 0.34], [T_BACK, 0.16, HOLD], [3.0, 0.06], [3.26, 0]] },
    bars: [[0, 0], [0.6, 0.1, 'io'], [3.0, 0.1], [3.26, 0, 'io']],
    rimCol: P.hot, rim: [[0, 0], [0.8, 0.5], [T_DOME, 0.9], [T_CUT, 0.4], [T_BACK, 1, HOLD], [3.0, 0.5], [3.26, 0]],
    // he thins out to nothing over the dome, is gone through the cut, and fills back in out of the mist
    heroA: [[0, 1], [T_DOME + 0.05, 1], [2.02, 0.28, 'io'], [T_CUT, 0.1], [T_CUT + 0.01, 0, HOLD], [T_BACK, 0, HOLD], [2.34, 0.4, 'out'], [2.56, 1, 'io']],
    floorCol: P.mid, floor: [[0, 0], [0.8, 0.14], [T_DOME, 0.26], [T_CUT, 0.1], [T_BACK, 0.4, HOLD], [3.0, 0.2], [3.3, 0]],
    floorR: [[0, 3], [3.3, 4]],
    vignCol: '#01080c', vign: [[0, 0], [0.3, 0.4], [1.2, 0.5], [T_DOME, 0.75], [3.0, 0.75], [3.26, 0]],
  },
  aura: {
    k: [[0.5, 0], [T_DOME, 0.4, 'io'], [2.0, 0.7], [T_CUT, 0.2], [T_BACK, 0, HOLD], [2.4, 0.75, 'out'], [3.0, 0.5], [3.24, 0, 'io']],
    h: 12, amp: 3.4, speed: 0.55, side: 3, w: 2, alpha: 0.85, cols: [P.core, P.hot, P.mid, P.deep, P.dark],
  },
  // the picture goes out: four frames of nothing, and the sound with it
  flash: [{ t: T_CUT, d: 0.14, col: '#000000', a: 1 }],
  lines: [],
  plant: { sfx: 'live.phantom.step', v: 0.45, fx: [{ d: 0.45, pass: 'ground', tag: 'mist', fn: (g, lt, C, it) => g.mist({ x: it.x, y: it.y, lt, n: 5, seed: C.seed + 20 + it.plant.i, r: [0.2, 0.6 + lt * 2], z: [0, 0.4], w: [5, 9], cols: MIST, alpha: 0.6 * (1 - lt / 0.45), drift: 1.2, span: 3, split: true }) }] },

  cues: [
    { t: 0.0, sfx: 'live.phantom.hush', v: 0.9 },
    { t: 0.5, sfx: 'live.phantom.mist', v: 0.6 },
    { t: 0.95, sfx: 'live.phantom.bounce', v: 0.5 }, { t: T_FEINT - 0.02, sfx: 'live.phantom.fake', v: 0.8 }, { t: 1.28, sfx: 'live.phantom.bounce', v: 0.4, pitch: 1.19 },
    { t: T_DOME, sfx: 'live.phantom.dome', v: 0.9 },
    // he comes apart: his own outline, three times, drifting off to the sides
    { t: 1.62, ghost: { col: P.hot, life: 0.75, alpha: 0.6, vx: -1.5, vy: -0.2 }, at: 1.62 },
    { t: 1.78, ghost: { col: P.mid, life: 0.75, alpha: 0.55, vx: 1.7, vy: 0.15 }, at: 1.78 },
    { t: 1.94, ghost: { col: P.core, life: 0.6, alpha: 0.5, vx: -0.6, vy: -0.9 }, at: 1.94 },
    { t: 2.06, ghost: { col: P.hot, life: 0.5, alpha: 0.45, vx: 2.4, vy: 0.5 }, at: 2.06 },
    { t: T_CUT, sfx: 'live.phantom.cut', v: 0.9 },
    // where he was: an outline left standing, fading, while he is already over there
    { t: T_BACK, ghost: { col: P.deep, life: 1.0, alpha: 0.7, hold: 0.3 }, at: 2.12 },
    { t: T_BACK, sfx: 'live.phantom.appear', v: 1 },
    { t: 2.7, sfx: 'live.phantom.mist', v: 0.5 },
  ],

  // ---------------------------------------------------------------- effects
  fx: [
    // -- where his man is looking: a pale wedge from him to the hero; on the fake it swings after the streak and stays
    { t: 0.3, d: 2.75, pass: 'ground', tag: 'ground', fn: (g, lt, C, it) => {
      const D = man(C); if (!D) return;
      const T = it.t + lt, E = fakeEnd(C), s = easeO(sat((T - T_FEINT - 0.04) / 0.28));
      const a0 = Math.atan2(C.hy - D.y, C.hx - D.x), a1 = Math.atan2(E.y - D.y, E.x - D.x);
      let da = a1 - a0; while (da > Math.PI) da -= TAU; while (da < -Math.PI) da += TAU;
      const L0 = Math.hypot(C.hx - D.x, C.hy - D.y) + 1.5, L1 = Math.hypot(E.x - D.x, E.y - D.y) + 1.5;
      const k = sat((T - 0.3) / 0.35) * (1 - sat((T - 2.75) / 0.3)) * (T > T_CUT && T < T_CUT + 0.14 ? 0 : 1);
      cone(g, D.x, D.y, a0 + da * s, lerp(L0 + 4, L1 + 1, s), 0.24, k, GAZE);
    } },
    // -- the pass fake: a cyan streak out of the real strong hand, nine feet to his strong side (light only, no ball)
    { t: T_FEINT - 0.04, d: 0.4, pass: 'split', tag: 'energy', fn: (g, lt, C) => {
      const H = C.R.fh || (C.R.fh = (() => { const j = C.joint ? C.joint('handS', HJ) : null; return j ? { x: j.x, y: j.y, z: j.z } : { x: C.hx, y: C.hy, z: 4 }; })()), E = fakeEnd(C);
      feint(g, H.x, H.y, H.z, E.x, E.y, 3.4, easeO(sat(lt / 0.2)), sat((lt - 0.1) / 0.24), 1, GAZE);
      if (lt > 0.16 && lt < 0.4) g.parts({ x: E.x, y: E.y, z: 3.4, lt: lt - 0.16, n: 6, seed: C.seed + 21, shape: 'px', speed: [1, 4], up: [0, 2], drag: 3, life: [0.15, 0.24], cols: GAZE, split: true });
    } },
    // -- the vanishing point (2.28): floor lines from where the eyes went rush in and meet where he truly stands
    { t: T_BACK, d: 0.95, pass: 'ground', tag: 'ground', fn: (g, lt, C) => {
      const p = out(C), E = fakeEnd(C), a = Math.atan2(E.y - p.y, E.x - p.x);
      fan(g, p.x, p.y, a, lt, 1 - sat((lt - 0.45) / 0.5), { r: 12, n: 9, spread: 0.13, cols: [P.core, P.hot, P.mid] });
    } },
    // -- mist comes in along the floor and settles around him (the whole first half)
    { t: 0.2, d: T_CUT - 0.2, pass: 'split', tag: 'mist', fn: (g, lt, C) => g.mist({ x: C.x, y: C.y, lt, n: 26, seed: C.seed + 1, r: [1.5, 7], z: [0.1, 1.5], w: [9, 24], cols: MIST, alpha: 0.8 * sat(lt / 0.9), drift: 0.9, span: 12, split: true }) },
    { t: 0.6, d: T_CUT - 0.6, pass: 'split', tag: 'mist', fn: (g, lt, C) => g.mist({ x: C.x, y: C.y, lt, n: 8, seed: C.seed + 2, r: [1, 3.2], z: [0.2, 2.2], w: [6, 13], cols: MIST, alpha: 0.55 * sat(lt / 0.6), swirl: 0.7, pull: 1 - 0.35 * sat((lt - 0.7) / 0.7), split: true }) },
    // (motes: thin lights rising very slowly; nothing else in the air)
    { t: 0.5, d: T_CUT - 0.5, pass: 'split', tag: 'sparks', fn: (g, lt, C) => g.parts({ x: C.x, y: C.y, lt, n: 20, seed: C.seed + 3, shape: 'vline', radial: false, r: [0.6, 5.5], z: [0, 2], up: [0.7, 1.9], turb: 0.1, life: [1.0, 1.7], loop: 1.5, len: 3, size: 1, cols: [P.core, P.hot, P.mid, P.deep], glow: P.deep, glowK: 0.5, split: true }) },
    // (a thin still ring at his feet that holds its place: the eye of it)
    { t: 0.7, d: T_CUT - 0.7, pass: 'split', tag: 'waves', fn: (g, lt, C) => g.ring({ x: C.x, y: C.y, r: 1.5 + 0.08 * Math.sin(lt * 2.4), w: 1, col: P.mid, alpha: 0.75 * sat(lt / 0.5), kind: 'dash', n: 18, frac: 0.6, rot: lt * 0.35, split: true }) },

    // -- the dome (1.5): one clean ring out along the floor and one standing in the air, three bodies wide in 0.6 s
    { t: T_DOME, d: 0.62, pass: 'split', tag: 'waves', fn: (g, lt, C) => g.wave({ x: C.x, y: C.y, lt, dur: 0.6, r0: 0.4, r1: 6.2, w0: 2, w1: 1, ease: 'out3', cols: [P.core, P.hot, P.mid, P.deep], split: true, glow: P.mid, glowA: 0.25 }) },
    { t: T_DOME, d: 0.62, pass: 'split', tag: 'waves', fn: (g, lt, C) => g.wave({ x: C.x, y: C.y, z: 2.6, lt, dur: 0.6, r0: 0.3, r1: 5.4, sq: 0.94, w0: 1, w1: 1, ease: 'out3', cols: [P.core, P.hot, P.mid, P.deep], split: true }) },
    { t: T_DOME + 0.08, d: 0.62, pass: 'split', tag: 'waves', fn: (g, lt, C) => g.wave({ x: C.x, y: C.y, lt, dur: 0.6, r0: 0.4, r1: 4.6, w0: 1, ease: 'out3', cols: [P.hot, P.mid, P.deep], kind: 'dash', n: 26, frac: 0.5, split: true }) },
    { t: T_DOME, d: 0.3, pass: 'front', tag: 'light', fn: (g, lt, C) => g.glint({ x: C.hx + C.m * 0.25, y: C.hy, z: 5.6, lt, dur: 0.3, r: 5, col: P.core, glow: P.hot }) },
    // (as he thins, flecks of him lift off: a few slow shards going up and sideways)
    { t: 1.62, d: 0.56, pass: 'split', tag: 'debris', fn: (g, lt, C) => g.parts({ x: C.hx, y: C.hy, z: [1, 6], lt, n: 22, seed: C.seed + 4, shape: 'shard', radial: false, r: [0.2, 0.9], speed: [0.4, 2.2], up: [0.6, 2.6], turb: 0.12, spin: 1.5, life: [0.4, 0.75], stagger: 0.35, size: [1, 3], cols: [P.core, P.hot, P.mid, P.deep], core: P.core, glow: P.mid, glowK: 0.5, split: true }) },

    // -- the return (2.28): a cut of light where he steps out; the mist opens around the new place
    { t: T_BACK, d: 0.2, pass: 'front', tag: 'energy', fn: (g, lt, C) => { const p = out(C), k = 1 - sat(lt / 0.2); g.lineW(p.x - 5.5 * k - 0.6, p.y, 3.2, p.x + 5.5 * k + 0.6, p.y, 3.2, lt < 0.07 ? P.core : P.hot, lt < 0.07 ? 2 : 1, k); } },
    { t: T_BACK, d: 0.34, pass: 'back', tag: 'energy', fn: (g, lt, C) => { const p = out(C); g.beam({ x: p.x, y: p.y, z0: 0, z1: 9 * (1 - sat(lt / 0.34)) + 2, w: lt < 0.08 ? 5 : lt < 0.18 ? 3 : 1, cols: [P.core, P.hot], alpha: 1 - sat((lt - 0.12) / 0.22) }); } },
    { t: T_BACK, d: 0.5, pass: 'split', tag: 'waves', fn: (g, lt, C) => { const p = out(C); g.wave({ x: p.x, y: p.y, lt, dur: 0.48, r0: 0.3, r1: 4.6, w0: 2, w1: 1, cols: [P.core, P.hot, P.mid, P.deep], split: true, glow: P.mid, glowA: 0.25 }); } },
    { t: T_BACK, d: 0.6, pass: 'split', tag: 'debris', fn: (g, lt, C) => { const p = out(C); g.parts({ x: p.x, y: p.y, z: [0.4, 5.5], lt, n: 26, seed: C.seed + 5, shape: 'shard', r: [0.2, 0.7], speed: [1.5, 7], up: [1, 7], drag: 3, grav: 4, spin: 4, life: [0.3, 0.6], size: [1, 3], cols: [P.core, P.hot, P.mid, P.deep], core: P.core, glow: P.hot, glowK: 0.6, split: true }); } },
    { t: T_BACK, d: 0.5, pass: 'split', tag: 'sparks', fn: (g, lt, C) => { const p = out(C); g.parts({ x: p.x, y: p.y, z: [0.5, 5], lt, n: 18, seed: C.seed + 6, shape: 'vline', radial: false, r: [0.2, 1.4], up: [5, 13], drag: 2.5, life: [0.25, 0.5], len: 5, size: 1, cols: [P.core, P.hot, P.mid], core: P.core, split: true }); } },
    // (the mist he came out of rolls away from him and lies there a while)
    { t: T_BACK, d: 3.4, pass: 'split', tag: 'mist', fn: (g, lt, C) => { const p = out(C); g.mist({ x: p.x, y: p.y, lt, n: 24, seed: C.seed + 7, r: [0.8, 3 + 5 * sat(lt / 1.2)], z: [0.1, 1.3], w: [9, 22], cols: MIST, alpha: 0.85 * sat(lt / 0.12) * (1 - sat((lt - 2.0) / 1.4)), drift: 1.1, span: 11, split: true }); } },
    { t: T_BACK + 0.05, d: 2.6, pass: 'split', tag: 'sparks', fn: (g, lt, C) => { const p = out(C); g.parts({ x: p.x, y: p.y, lt, n: 14, seed: C.seed + 8, shape: 'vline', radial: false, r: [0.4, 4], z: [0, 1.5], up: [0.6, 1.6], turb: 0.1, life: [0.9, 1.5], loop: 1.3, until: 1.4, len: 3, size: 1, cols: [P.core, P.hot, P.mid, P.deep], split: true }); } },
  ],
  sounds: {
    // a soft shoe and a breath of mist
    'live.phantom.step': (s) => { s.noise(0.05, { type: 'lowpass', f0: 700, gain: 0.07, attack: 0.002 }); s.osc('sine', 110, 70, 0.06, { gain: 0.12 }); return 0.08; },
    // the fake: a quick airy swish to the side, a little bright at the end
    'live.phantom.fake': (s) => { s.sweep(900, 3600, 0.16, { gain: 0.07, q: 3 }); s.osc('sine', 1320, 1760, 0.09, { gain: 0.04, attack: 0.05 }); return 0.2; },
  },
};
void TAU; void ev; void lerp;
