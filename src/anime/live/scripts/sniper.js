// live/scripts/sniper.js - SNIPER's Awakening, "Total Star Alignment", with the real player.
// The idea: PRECISION. Nothing is thrown at the screen. He goes still and lifts into a shooting set; thin exact geometry
// draws itself on the court: a ruled line from his feet to the rim he attacks, range ticks, rings and a crosshair that close
// down on the rim, and small four-point stars that settle onto the line one by one. Then a held breath with nothing moving.
// Then the release: the wrist snaps over, one clean flash, a thin white line through the air, and rings of stars that open
// out and hang. It shows the aim and the shot, never where the ball goes.
// Reference (docs/research/cine-vfx-breakdown.md s.10, observed): a black court with gold dust, a thin slanted beam, one
// figure drawn line by line, one camera pull-back, a held 2.25 s, a 2-frame flash with a star glint at the end.
// Adapted: the sigil becomes the floor geometry and the star line (ours, the directive). Emerald and white. No eyes, no portrait.
// (q14) The six phases (3.9 s):
//   ESTABLISHMENT 0 - 0.62    wide on him and the rim he attacks ('pair:rim', z 0.76) as the court goes black
//   ANTICIPATION  0.62 - 1.2  the push in; the measure at his feet; the line ruled from his feet to the rim
//   ESCALATION    1.2 - 2.3   the stars settle onto the line one by one, the rings and the crosshair close on the rim,
//                             the scan runs; the hands rise into the set, the hips load
//   (the hold)    2.3 - 2.9   nothing moves
//   CLIMAX        2.9         THE RELEASE: the legs and hips drive up, the wrist snaps over; one thin white line from the
//                             hands to the rim, the line's stars fire in order toward the rim, the crosshair flares. No
//                             flat-colour frame, no screen flash, no column.
//   AFTERMATH     3.1 - 3.62  wide on him and the rim while the rings of stars hang round it
//   RETURN        3.62 - 3.9  home
import { TAU, ev, sat, lerp, hsh, wrapPi, EASE } from '../kit.js';
import { star4, line } from '../../fx/raster.js';
import { stagePt } from './util.js';

const P = { core: '#ffffff', hot: '#d6fff0', mid: '#3df0a8', deep: '#0b8a5c', dark: '#03221a', ink: '#010c08', bright: '#aaffd8' };
const HOLD = 'hold';
const J = {};
const T_LINE = 0.72, T_CLOSE = 1.2, T_SET = 2.3, T_REL = 2.9;
const ST = [1.3, 1.48, 1.66, 1.84, 2.02];                            // when each star starts to settle onto the line (0.26 s each)
const SZ = 2.38;                                                    // feet of height that look as tall on screen as a foot of width

// ---------------------------------------------------------------- where he is aiming (found once per run)
function aimR(R, an) {
  if (R.aim) return R.aim;
  let h = null; try { h = (an || globalThis.anime)?.layer?.engine?.attackHoop?.(R.who); } catch { /* (no hoop) */ }
  const real = !!(h && Number.isFinite(h.x));
  const x = real ? h.x : R.x + R.m * 16, y = real ? h.y : R.y - 1.5, dx = x - R.x, dy = y - R.y, L = Math.hypot(dx, dy) || 1;
  const phi = Math.atan2(dy, dx), delta = Math.max(-1.1, Math.min(1.1, wrapPi(phi - Math.PI / 2)));
  return (R.aim = { x, y, ux: dx / L, uy: dy / L, L, real, z: real ? 10 : 6, delta });
}
const TURN = [[0, 0], [0.5, 0.6, 'io'], [3.2, 0.55], [3.75, 0, 'io']];     // how far he turns toward it (0 = square to the camera)
// his hands in the world, for the release
function hands(C, T, f = 0.8, z = 8.2) {
  const A = aimR(C.R, C.anime), a = -C.m * A.delta * ev(TURN, T, 0), p = stagePt(C.R, f, 0.12, a, { x: C.hx, y: C.hy });
  return { x: p.x, y: p.y, z };
}
const starPx = (c, px, py, r, col, a) => { c.globalAlpha = a; c.fillStyle = col; star4(c, px, py, r); c.globalAlpha = 1; };
// a crosshair: four arms that stop short of the centre (px): rr = the gap from the centre, len = the arm
function cross(g, cx, cy, rr, len, col, a) {
  const c = g.c; cx = Math.round(cx); cy = Math.round(cy); rr = Math.round(rr);
  c.globalAlpha = a; c.fillStyle = col;
  c.fillRect(cx - rr - len, cy, len, 1); c.fillRect(cx + rr + 1, cy, len, 1); c.fillRect(cx, cy - rr - len, 1, len); c.fillRect(cx, cy + rr + 1, 1, len);
  c.globalAlpha = 1;
}
// stars on a ring that faces the camera, opening out and then hanging, drifting round slowly
function starRing(g, o) {
  const c = g.c, u = o.lt / o.open; if (!(o.lt >= 0)) return;
  const r = o.R * g.PPF * (1 - Math.pow(1 - sat(u), 3)) * (1 + 0.04 * Math.sin(o.lt * 2.2)), cx = g.X(o.x), cy = g.Y(o.y, o.z);
  const fade = 1 - sat((o.lt - o.hang) / o.fade); if (fade <= 0) return;
  for (let i = 0; i < o.n; i++) {
    const a = (i / o.n) * TAU + o.lt * 0.35 + (i % 2 ? 0.1 : 0), px = cx + Math.cos(a) * r, py = cy + Math.sin(a) * r, big = i % 2 === 0, hot = o.lt < 0.12;
    starPx(c, px, py, big ? o.size : o.size - 1, hot ? P.core : big ? P.hot : P.mid, fade);
    if (g.l) { g.l.globalAlpha = 0.2 * fade; g.l.fillStyle = P.mid; g.l.fillRect(Math.round(px) - 1, Math.round(py) - 1, 3, 3); g.l.globalAlpha = 1; }
  }
}

export default {
  id: 'sniper', name: 'sniper.starAlignment', dur: 3.9, tail: 2.6, pal: P,
  title: { t: 3.0, d: 0.8, text: 'TOTAL STAR ALIGNMENT', scale: 2, y: 0.8, pal: ['#ffffff', P.mid], bar: P.deep },

  // ---------------------------------------------------------------- the body: still, then a shooting set, then a release
  body: {
    face: [[0, 0.2], [0.4, 0, 'io'], [3.9, 0]],
    crouch: [[0, 0.1], [0.45, 0.3, 'io'], [1.1, 0.2, 'io'], [2.0, 0.24], [T_SET, 0.3, 'io'], [2.8, 0.34, 'io'], [2.86, 0.4, 'in'], [T_REL + 0.06, 0, 'snap'], [3.3, 0.04, 'out3'], [3.9, 0.1]],
    lf: [[0, 0], [0.5, -0.06, 'io'], [2.0, 0.04, 'io'], [2.8, 0.08], [T_REL + 0.04, -0.12, 'snap'], [3.3, 0, 'out3'], [3.9, 0]],
    nod: [[0, 0.45], [0.5, 0.2, 'io'], [1.2, -0.18, 'io'], [2.8, -0.18], [T_REL + 0.05, 0.12, 'snap'], [3.5, 0.0, 'io'], [3.9, 0.1]],
    hip: [[0, 0], [0.9, 0.08, 'io'], [2.3, 0.1], [2.86, 0.22, 'in'], [T_REL + 0.04, -0.16, 'snap'], [3.4, 0, 'out3']], hipFollow: 0.75,
    twist: [[0, 0], [0.9, 0.12, 'io'], [2.8, 0.12], [T_REL + 0.05, -0.1, 'snap'], [3.4, 0, 'out3']],
    wide: [[0, 0], [0.4, 0.18], [3.6, 0.18], [3.9, 0]],
    lift: [[0, 0], [2.86, 0], [T_REL + 0.1, 0.26, 'out3'], [3.14, 0, 'in3'], [3.9, 0]],
    // the shooting set: both hands up above the forehead as if the ball were there; then the strong hand goes through
    hS: [[0, [0.2, 0.5, -1.9]], [0.45, [0.2, 0.5, -1.9]], [1.15, [0.7, 0.12, 2.6], 'io3'], [2.7, [0.74, 0.12, 2.75], 'io'], [2.84, [0.78, 0.12, 2.55], 'in'], [T_REL + 0.02, [1.3, 0.12, 2.6], 'snap'], [3.4, [1.15, 0.14, 2.45], 'out3'], [3.62, [0.3, 0.5, -1.0], 'io'], [3.9, [0.2, 0.5, -1.9]]],
    hW: [[0, [0.2, 0.5, -1.9]], [0.5, [0.2, 0.5, -1.9]], [1.2, [0.65, 0.3, 2.4], 'io3'], [2.84, [0.68, 0.26, 2.3]], [T_REL + 0.02, [0.95, 0.6, 1.5], 'snap'], [3.3, [0.6, 0.8, 0.0], 'out3'], [3.62, [0.3, 0.5, -1.0], 'io'], [3.9, [0.2, 0.5, -1.9]]],
    pS: [[0, 3]], pW: [[0, 1]],
    wS: [[0, 0], [2.86, 0], [T_REL + 0.04, 1, 'snap'], [3.5, 1], [3.75, 0, 'io']],
    wW: [[0, 0], [T_REL - 0.02, 0], [T_REL + 0.05, 0.5, 'snap'], [3.5, 0.5], [3.75, 0, 'io']],
    fS: [[0, [0.05, 0.5, 0]], [0.4, [0.3, 0.55, 0], 'io'], [3.7, [0.3, 0.55, 0], 'io'], [3.9, [0.05, 0.5, 0]]],
    fW: [[0, [-0.05, 0.5, 0]], [0.4, [-0.15, 0.5, 0], 'io'], [3.7, [-0.15, 0.5, 0], 'io'], [3.9, [-0.05, 0.5, 0]]],
    fSon: [[0, 0], [0.35, 1], [3.7, 1], [3.9, 0]], fWon: [[0, 0], [0.35, 1], [3.7, 1], [3.9, 0]],
    // (he turns toward the rim he is attacking, three-quarters, never all the way)
    fn: (Pm, p, T, R) => { const k = ev(TURN, T, 0); if (k > 0) Pm.spin = wrapPi(Pm.spin + aimR(R).delta * k); },
  },

  // ---------------------------------------------------------------- the camera: one slow push, dead still at the hold, one small settle
  lens: {
    target: [[0, 'hero'], [0.14, 'pair:rim', 'out3'], [0.62, 'pair:rim'], [1.0, 'hero', 'io'], [3.1, 'hero'], [3.36, 'pair:rim', 'io'], [3.6, 'pair:rim'], [3.84, 'hero', 'io']],
    z: [[0, 1], [0.14, 0.76, 'out3'], [0.62, 0.76], [1.0, 1.37, 'io'], [T_SET, 1.58, 'io'], [T_REL - 0.02, 1.58], [T_REL + 0.06, 1.5, 'snap'], [3.1, 1.44, 'out3'], [3.36, 0.9, 'io'], [3.6, 0.9], [3.84, 1, 'io']],
    ox: [[0, 0], [0.62, 0], [1.0, -0.16, 'io'], [T_SET, -0.2, 'io'], [T_REL - 0.02, -0.2], [3.1, -0.15, 'out3'], [3.36, 0, 'io'], [3.84, 0]],
    oy: [[0, 0], [0.3, 0.04], [T_SET, 0.07, 'io'], [T_REL - 0.02, 0.07], [3.4, 0.05], [3.84, 0, 'io']],
    roll: [[0, 0], [T_SET, -0.3, 'io'], [T_REL - 0.02, -0.3], [T_REL + 0.1, 0.2, 'snap'], [3.5, 0, 'out3']],
    fz: [[0, 3.3], [1.2, 4.4, 'io'], [T_REL - 0.02, 4.4], [3.3, 4.0, 'out3'], [3.9, 3.3]],
  },
  shake: [{ t: T_REL, amp: 1.5, f: 9, d: 7, ang: 1.3 }],
  kick: [{ t: T_REL, amp: 3, dir: 'up', f: 12, damp: 0.6 }],                       // almost none: one small settle after the release

  // ---------------------------------------------------------------- light: black, a pool on him, white and emerald lines
  stage: {
    col: '#020f0c',
    dark: [[0, 0], [0.4, 0.84, 'out'], [1.0, 0.9], [T_SET, 0.93], [T_REL - 0.02, 0.95], [T_REL, 0.7, HOLD], [3.3, 0.82, 'out3'], [3.55, 0.78], [3.84, 0, 'io']],
    pool: [[0, 60], [0.4, 36], [1.2, 26, 'io'], [T_SET, 20], [T_REL - 0.02, 16], [T_REL, 42, HOLD], [3.4, 34], [3.84, 80]],
    bars: [[0, 0], [0.3, 0.11, 'out3'], [3.5, 0.11], [3.84, 0, 'io']],
    rimCol: P.core, rim: [[0, 0], [0.5, 0.6], [1.2, 0.9], [T_REL, 1, HOLD], [3.4, 0.5], [3.84, 0]],
    floorCol: P.mid, floor: [[0, 0], [0.6, 0.16], [T_SET, 0.32], [T_REL, 0.7, HOLD], [3.4, 0.25], [3.8, 0]],
    floorR: [[0, 3], [T_REL, 6, HOLD], [3.8, 4]],
    vignCol: P.ink, vign: [[0, 0], [0.4, 0.82], [3.5, 0.82], [3.84, 0]],
  },
  // (almost no fire: a thin straight rim of light that rises a little when he settles and when he lets go)
  aura: {
    k: [[1.0, 0], [T_SET, 0.22, 'io'], [T_REL - 0.02, 0.3], [T_REL, 0.9, HOLD], [3.4, 0.35, 'out'], [3.8, 0, 'io']],
    h: 9, amp: 0.5, speed: 0.6, side: 2, w: 1, alpha: 0.9, cols: [P.core, P.hot, P.mid, P.deep, P.dark, P.ink],
  },
  flash: [],
  impact: [],
  lines: [],

  cues: [
    { t: 0.05, sfx: 'live.sniper.air', v: 0.8 },
    { t: T_LINE + 0.02, sfx: 'live.sniper.line', v: 0.7 },
    ...ST.map((t, i) => ({ t: t + 0.24, sfx: 'live.sniper.star', v: 0.5, pitch: [1, 1.125, 1.26, 1.5, 1.68][i] })),
    { t: T_SET, sfx: 'live.sniper.breath', v: 0.7 },
    { t: T_REL - 0.03, ghost: { col: P.hot, life: 0.28, alpha: 0.5, add: true }, at: T_REL - 0.05 },
    { t: T_REL, sfx: 'live.sniper.release', v: 1 },
    { t: T_REL + 0.2, sfx: 'live.sniper.rings', v: 0.7 },
  ],

  // ---------------------------------------------------------------- effects
  fx: [
    // -- the court is measured (0.3 -): a thin ring at his feet, a square set in it
    { t: 0.3, d: 3.2, pass: 'back', tag: 'ground', fn: (g, lt, C) => {
      const a = sat(lt / 0.3) * (1 - sat((lt - 2.8) / 0.4)), r = 1.6 * (1 - Math.pow(1 - sat(lt / 0.35), 3));
      g.ring({ x: C.x, y: C.y, r, w: 1, col: P.mid, alpha: a });
      g.ring({ x: C.x, y: C.y, r: r * 0.7, w: 1, col: P.deep, alpha: a, kind: 'poly', n: 4, rot: TAU / 8 });
      g.ring({ x: C.x, y: C.y, r: r * 1.35, w: 1, col: P.deep, alpha: a * 0.8, kind: 'dash', n: 28, frac: 0.35, rot: -lt * 0.12 });
    } },

    // -- the line (0.72 -): ruled from his feet toward the rim, ticked every three feet, a longer tick every nine
    { t: T_LINE, d: T_REL + 0.7 - T_LINE, pass: 'back', tag: 'energy', fn: (g, lt, C) => {
      const A = aimR(C.R, C.anime), T = T_LINE + lt, u = 1 - Math.pow(1 - sat(lt / 0.6), 3), rel = T - T_REL;
      const k = rel > 0 ? 1 - sat((rel - 0.3) / 0.4) : 1, hot = rel > 0 && rel < 0.12, x0 = C.x + A.ux * 1.6, y0 = C.y + A.uy * 1.6 * 0.62;
      const lenF = Math.hypot(A.x - x0, A.y - y0);
      g.floorLine({ x0, y0, x1: A.x, y1: A.y, u, col: hot ? P.core : P.hot, w: hot ? 2 : 1, ticks: 3, node: P.core, alpha: k, glow: P.mid });
      const c = g.c; c.globalAlpha = k; c.fillStyle = P.mid;
      for (let d = 9; d < lenF * u; d += 9) { const tx = g.X(x0 + A.ux * d), ty = g.Y(y0 + A.uy * d, 0); line(c, tx - A.uy * 4, ty + A.ux * 4 * 0.62, tx + A.uy * 4, ty - A.ux * 4 * 0.62, 1); }
      c.globalAlpha = 1;
      // (a scan: a short bright dash runs from him to the rim, over and over, until he stops to breathe)
      if (T > 1.3 && T < T_SET) {
        const ph = ((T - 1.3) % 0.7) / 0.7, d0 = lenF * ph, d1 = Math.min(lenF, d0 + 2.2);
        g.floorLine({ x0: x0 + A.ux * d0, y0: y0 + A.uy * d0, x1: x0 + A.ux * d1, y1: y0 + A.uy * d1, u: 1, col: P.core, w: 1, alpha: 0.9 * (1 - ph * 0.5) });
      }
    } },

    // -- the stars (1.3 - 2.3): each starts off the line and settles onto it, then holds
    ...ST.map((t, i) => ({ t, d: T_REL + 1.0 - t, pass: 'split', tag: 'sparks', fn: (g, lt, C) => {
      const A = aimR(C.R, C.anime), Lc = Math.min(A.L, 20), d = 2.4 + (Lc - 2.4) * ((i + 1) / 5), x = C.x + A.ux * d, y = C.y + A.uy * d * 0.62;
      const side = i % 2 ? 1 : -1, u = sat(lt / 0.26), e = EASE.back(u), off = (1 - e) * 2.4 * side, zz = 3.0 + (1 - e) * 3, T = t + lt, rel = T - T_REL;
      const sx = x - A.uy * off, sy = y + A.ux * off * 0.62;                   // (offset across the line)
      if ((g.pass === 'back') !== (sy < C.y)) return;
      const fade = rel > 0 ? 1 - sat((rel - 0.15 * i - 0.2) / 0.5) : 1; if (fade <= 0) return;
      const pulse = (T > T_SET && T < T_SET + 0.12) || (rel > 0.05 * i && rel < 0.05 * i + 0.14);
      const r = u < 1 ? 1 + 4 * u : pulse ? 8 : 4 + (lt < 0.34 ? 2 : 0);
      const c = g.c, px = g.X(sx), py = g.Y(sy, zz);
      if (u >= 1) { c.globalAlpha = 0.5 * fade; c.fillStyle = P.deep; c.fillRect(Math.round(px), Math.round(py), 1, Math.max(1, Math.round(g.Y(sy, 0) - py))); }   // (a thin plumb line to the floor)
      starPx(c, px, py, r, pulse || (u < 1 && u > 0.7) ? P.core : P.hot, fade);
      if (g.l) { g.l.globalAlpha = 0.25 * fade; g.l.fillStyle = P.mid; g.l.fillRect(Math.round(px) - 2, Math.round(py) - 2, 5, 5); g.l.globalAlpha = 1; }
    } })),

    // -- the rim (1.2 - 2.9): rings and a crosshair close down on it and lock; a thin plumb line stands from the floor to it
    { t: T_CLOSE, d: T_REL + 0.8 - T_CLOSE, pass: 'back', tag: 'energy', fn: (g, lt, C) => {
      const A = aimR(C.R, C.anime), T = T_CLOSE + lt, u = EASE.io3(sat(lt / 1.1)), rel = T - T_REL, k = rel > 0.2 ? 1 - sat((rel - 0.2) / 0.5) : sat(lt / 0.25), flare = rel > 0 && rel < 0.16;
      const ax = A.x, ay = A.y, az = A.z, cx = g.X(ax), cy = g.Y(ay, az);
      g.lineW(ax, ay, 0, ax, ay, az * sat(lt / 0.6), P.deep, 1, 0.7 * k);
      g.ring({ x: ax, y: ay, z: az, r: lerp(5.5, 1.0, u) + (flare ? 0.8 + rel * 6 : 0), w: 1, col: flare ? P.core : P.hot, alpha: k, sq: 1 });
      g.ring({ x: ax, y: ay, z: az, r: lerp(7.5, 1.6, EASE.io3(sat((lt - 0.1) / 1.0))), w: 1, col: P.mid, alpha: k * 0.8, sq: 1, kind: 'dash', n: 16, frac: 0.45, rot: lt * 0.6 });
      if (T > T_SET - 0.1) g.ring({ x: ax, y: ay, z: az, r: 0.62, w: 1, col: flare ? P.core : P.mid, alpha: k, sq: 1, kind: 'poly', n: 8, rot: TAU / 16 });
      const rr = lerp(46, 6, u) + (flare ? 6 + rel * 60 : 0);
      cross(g, cx, cy, rr, 7 + (u < 1 ? 4 * (1 - u) : 0), flare ? P.core : P.hot, k);
      if (u >= 1 && !flare && g.l) { g.l.globalAlpha = 0.3 * k; g.l.fillStyle = P.mid; g.l.fillRect(Math.round(cx) - 2, Math.round(cy) - 2, 5, 5); g.l.globalAlpha = 1; }
    } },

    // -- the hold (2.3 - 2.88): nothing moves. One glint on his hands; a few lights hang in the air.
    { t: 2.52, d: 0.28, pass: 'front', tag: 'light', fn: (g, lt, C) => { const h = C.joint ? C.joint('handS', J) : hands(C, 2.52); g.glint({ x: h.x, y: h.y, z: h.z + 0.6, lt, dur: 0.28, r: 5, col: P.core, glow: P.mid }); } },
    { t: 0.5, d: 2.4, pass: 'split', tag: 'sparks', fn: (g, lt, C) => g.parts({ x: C.x, y: C.y, lt, n: 12, seed: C.seed + 1, shape: 'ember', radial: false, r: [1, 7], z: [0, 2], up: [0.4, 1.2], life: [1.2, 2.0], loop: 1.6, until: 1.8, size: 1, cols: [P.hot, P.mid, P.deep], glow: P.deep, glowK: 0.4, split: true }) },

    // -- THE RELEASE (2.9): the wrist snaps over; a thin white line goes through the air; the floor line flares white
    { t: T_REL, d: 0.55, pass: 'front', tag: 'energy', fn: (g, lt, C) => {
      const A = aimR(C.R, C.anime), h = hands(C, T_REL + 0.04), u1 = sat(lt / 0.1), u0 = sat((lt - 0.14) / 0.24), k = lt < 0.3 ? 1 : 1 - sat((lt - 0.3) / 0.25);
      const x1 = lerp(h.x, A.x, u1), y1 = lerp(h.y, A.y, u1), z1 = lerp(h.z, A.z, u1), x0 = lerp(h.x, A.x, u0), y0 = lerp(h.y, A.y, u0), z0 = lerp(h.z, A.z, u0);
      if (u1 > u0) { g.lineW(x0, y0, z0, x1, y1, z1, P.mid, 3, 0.55 * k); g.lineW(x0, y0, z0, x1, y1, z1, P.core, 1, k); }
    } },
    { t: T_REL, d: 0.3, pass: 'front', tag: 'light', fn: (g, lt, C) => { const h = C.joint ? C.joint('handS', J) : hands(C, T_REL + 0.04), k = 1 - sat(lt / 0.3); g.glint({ x: h.x, y: h.y, z: h.z + 0.3, lt, dur: 0.3, r: 9, col: P.core, glow: P.mid }); g.glow(h.x, h.y, h.z, 24 * (0.4 + 0.6 * k), P.hot, 0.6 * k, 1, 3); } },
    { t: T_REL, d: 0.5, pass: 'split', tag: 'waves', fn: (g, lt, C) => g.wave({ x: C.x, y: C.y, lt, dur: 0.46, r0: 1.5, r1: 8, w0: 2, w1: 1, ease: 'out3', cols: [P.core, P.hot, P.mid, P.deep], split: true, glow: P.mid, glowA: 0.25 }) },
    { t: T_REL + 0.06, d: 0.5, pass: 'split', tag: 'waves', fn: (g, lt, C) => g.wave({ x: C.x, y: C.y, lt, dur: 0.44, r0: 1.5, r1: 5.5, w0: 1, ease: 'out3', cols: [P.hot, P.mid, P.deep], kind: 'dash', n: 24, frac: 0.5, rot: lt, split: true }) },
    { t: T_REL, d: 0.4, pass: 'split', tag: 'dust', fn: (g, lt, C) => { const f = C.plantAt?.(T_REL, 'S') || { x: C.x, y: C.y }; g.dust({ x: f.x, y: f.y, lt, n: 4, seed: C.seed + 3, r0: [0.2, 0.5], r1: [0.9, 1.6], life: [0.25, 0.4], size: [1.5, 2.5], cols: [P.mid, P.deep, P.dark], alpha: 0.5, rise: 0.4, split: true }); } },
    { t: T_REL, d: 0.7, pass: 'split', tag: 'sparks', fn: (g, lt, C) => g.parts({ x: C.x, y: C.y, lt, n: 14, seed: C.seed + 2, shape: 'vline', radial: false, r: [0.8, 1.8], z: 0, up: [5, 12], drag: 2.2, life: [0.25, 0.5], len: 5, size: 1, cols: [P.core, P.hot, P.mid], core: P.core, glow: P.mid, glowK: 0.5, split: true }) },
    // (rings of stars open out and hang: one round his hands, one round the rim)
    { t: T_REL + 0.04, d: 1.9, pass: 'back', tag: 'sparks', fn: (g, lt, C) => { const h = hands(C, T_REL + 0.04, 0.6, 7.4); starRing(g, { x: h.x, y: h.y, z: h.z, lt, n: 12, R: 4.2, size: 3, open: 0.45, hang: 0.9, fade: 0.8 }); } },
    { t: T_REL + 0.1, d: 2.2, pass: 'back', tag: 'sparks', fn: (g, lt, C) => { const A = aimR(C.R, C.anime); starRing(g, { x: A.x, y: A.y, z: A.z, lt, n: 14, R: 3.4, size: 3, open: 0.5, hang: 1.2, fade: 0.9 }); starRing(g, { x: A.x, y: A.y, z: A.z, lt: lt - 0.08, n: 8, R: 1.8, size: 2, open: 0.4, hang: 1.2, fade: 0.9 }); } },
    // (and a handful of thin lights lift from the line where the stars stood)
    { t: T_REL + 0.1, d: 1.2, pass: 'split', tag: 'sparks', fn: (g, lt, C) => {
      const A = aimR(C.R, C.anime), Lc = Math.min(A.L, 20);
      for (let i = 0; i < 5; i++) { const d = 2.4 + (Lc - 2.4) * ((i + 1) / 5); g.parts({ x: C.x + A.ux * d, y: C.y + A.uy * d * 0.62, z: 0.4, lt: lt - i * 0.05, n: 3, seed: C.seed + 10 + i, shape: 'vline', radial: false, r: 0.2, up: [1.5, 4], life: [0.5, 0.9], len: 3, size: 1, cols: [P.core, P.hot, P.mid], split: true }); }
    } },
  ],

  sounds: {
    // anticipation: air and a low tone, nothing else
    'live.sniper.air': (s) => {
      s.sweep(2200, 320, 0.95, { gain: 0.06, q: 1.4, attack: 0.5 });
      s.osc('sine', 110, 98, 1.0, { gain: 0.12, attack: 0.5 });
      return 1.0;
    },
    // the line being ruled: one thin rising tone and a row of ticks
    'live.sniper.line': (s) => {
      s.osc('sine', 600, 2400, 0.55, { gain: 0.05, attack: 0.15 });
      s.sweep(1500, 5200, 0.5, { gain: 0.03, q: 6 });
      for (let i = 0; i < 7; i++) s.osc('sine', 3100, 3100, 0.012, { gain: 0.028, at: i * 0.08 });
      return 0.65;
    },
    // accumulation: one clear bell per star (the cue steps its pitch up a pentatonic line)
    'live.sniper.star': (s) => {
      s.bell(1318, 0.75, { gain: 0.09, index: 1.1, ratio: 2 });
      s.noise(0.008, { type: 'highpass', f0: 6000, gain: 0.1, attack: 0.0006 });
      s.osc('sine', 88, 70, 0.12, { gain: 0.14 });
      return 0.8;
    },
    // the held breath: the room drops away
    'live.sniper.breath': (s) => {
      s.osc('sine', 82, 66, 0.65, { gain: 0.2, attack: 0.25 });
      s.noise(0.6, { type: 'lowpass', f0: 320, f1: 110, gain: 0.05, attack: 0.3 });
      return 0.7;
    },
    // climax: a clean crack, a soft body, a bell that rings out
    'live.sniper.release': (s) => {
      s.noise(0.02, { type: 'highpass', f0: 6500, gain: 0.5, attack: 0.0005 });
      s.sweep(6000, 500, 0.25, { gain: 0.1, q: 3, attack: 0.01 });
      s.osc('sine', 98, 44, 0.5, { gain: 0.55, attack: 0.003 });
      s.bell(1760, 1.2, { gain: 0.09, index: 1.0, ratio: 2, at: 0.01 });
      s.bell(2640, 1.3, { gain: 0.05, index: 1.0, ratio: 2, at: 0.03 });
      return 1.2;
    },
    // aftermath: the rings opening, a cascade of small bells that thins out
    'live.sniper.rings': (s) => {
      [1568, 2093, 2637, 3136, 3951, 4699].forEach((f, i) => s.bell(f, 0.9, { gain: 0.045 * Math.pow(0.92, i), index: 0.9, ratio: 2, at: i * 0.06 }));
      s.sweep(600, 3000, 0.5, { gain: 0.03, q: 3 });
      return 1.2;
    },
  },
};
void hsh;
