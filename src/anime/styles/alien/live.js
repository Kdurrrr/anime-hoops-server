// ALIEN's Awakening, "OUT OF THIS WORLD", with the real player (live/index.js plays it on the athlete himself), and
// the live ultimate kit for POSTER (live/ult.js overlays it on the real move: index.js registers it on the page).
// The idea (q14): THE ABDUCTION - gravity switched off, then on.
//   ESTABLISHMENT 0 - 0.45  wide, looking up: the court goes dark green-black, a huge soft shadow slides across the
//                           whole floor, and the craft comes down out of the top of the frame - a polished prop with
//                           volume (a dark underside, a brushed silver body, a glass dome, rim lights running round).
//   ANTICIPATION 0.45 - 1.0 it settles over him and hums; he looks up; the loose things on the floor round him
//                           (dust, silver chips) start to tremble and lift a hair - gravity going soft.
//   ESCALATION   1.0 - 1.6  THE BEAM flickers on: a broad cone of pale green light from the underside to the floor,
//                           bands of light running UP it; he leaves the floor - slowly, limp, the head back, the arms
//                           drifting up and out, the legs apart, turning in the air; chips and dust rise past him; the
//                           ball (if he has it) floats off his hands, turning.
//   CLIMAX       1.6 - 1.95 THE SUSPENSION: everything in the beam stops - him at the top, the ball, the chips, the
//                           bands of light - only the beam's core brightens and the craft's rim lights all go white;
//                           the world outside the beam goes black. No flash, no radial lines, no flat frame.
//   AFTERMATH    1.95 - 2.5 gravity back: the beam snaps off, he drops and lands on both feet, the ball back into his
//                           hands, the chips rain down and bounce; the craft zips away up and out of the frame. A few
//                           motes stay floating round him (something stayed). OUT OF THIS WORLD.
//   RETURN       2.5 - 2.9  the lights come back, the camera settles on him.
// Reference (docs/research/bbz-styles4-alien.md): extraterrestrial green, cyan, silver, white, black. The craft is an
// object (a prop of metal and light) - no creature, no figure, no face, no eyes: light, lines and his own body.
import { TAU, sat, lerp, EASE, hsh } from '../../live/kit.js';

const P = { core: '#ffffff', white: '#f4fff8', lime: '#b8ffcc', green: '#5cff8a', jade: '#24b866', cyan: '#4ee6f0', ice: '#c8fbff', silver: '#b8c4cc', steel: '#7d8a94', gun: '#3a444c', black: '#06100c', deep: '#0d3a26',
  hot: '#b8ffcc', mid: '#5cff8a', ink: '#040a08', dark: '#08140f', bright: '#5cff8a' };
const DUR = 2.9, T_IN = 0.05, T_SET = 0.7, T_BEAM = 1.0, T_UP = 1.08, T_HANG = 1.6, T_DROP = 1.95, T_LAND = 2.1, T_ZIP = 2.0, T_TITLE = 2.12;
const HOLD = 'hold', TOP = 3.4, UZ = 15, R_UFO = 4.2;

// where the craft is: down out of the sky (0.05 - 0.7), a slow bob over him, away up and out (2.0 ->)
function ufoAt(T, C, out) {
  const inK = EASE.out3(sat((T - T_IN) / (T_SET - T_IN))), outK = EASE.in3(sat((T - T_ZIP) / 0.32));
  const bob = Math.sin(T * 4.4) * 0.16 * (T > T_HANG && T < T_DROP ? 0.15 : 1);
  out.x = C.x - 9 * (1 - inK) + 26 * outK; out.y = C.y - 1.2 - 2 * (1 - inK); out.z = lerp(44, UZ, inK) + 36 * outK + bob;
  out.k = sat((T - T_IN) / 0.12) * (1 - sat((T - 2.45) / 0.1)); out.rot = T * 3.2; out.white = T >= T_HANG && T < T_DROP ? 1 : 0;
  return out;
}
const U = { x: 0, y: 0, z: 0, k: 0, rot: 0, white: 0 }, U2 = { x: 0, y: 0, z: 0, k: 0, rot: 0, white: 0 };
// the prop: layered discs, darker under, lit on top (volume), a dome, rim lights (an object, no face)
function drawUfo(g, V) {
  if (V.k <= 0.02) return;
  const { x, y, z, k, rot } = V, R = R_UFO;
  g.glow(x, y, z - 0.3, 24, P.green, 0.3 * k, 0.4);
  g.pool({ x, y, z: z - 0.2, r: R * 0.94, sq: 0.3, col: P.black, alpha: k });                // the dark underside
  g.pool({ x, y, z: z - 0.14, r: R * 0.55, sq: 0.3, col: P.deep, alpha: 0.95 * k });          // the emitter ring
  g.pool({ x, y, z: z - 0.1, r: R * 0.32, sq: 0.3, col: V.white ? P.core : P.green, alpha: 0.85 * k });
  g.pool({ x, y, z, r: R, sq: 0.24, col: P.gun, alpha: k });                                   // the rim (in shadow)
  g.pool({ x, y, z: z + 0.2, r: R * 0.96, sq: 0.22, col: P.steel, alpha: k });               // the brushed body
  g.pool({ x: x - 0.2, y, z: z + 0.36, r: R * 0.78, sq: 0.22, col: P.silver, alpha: k });     // its lit top
  g.pool({ x: x - 0.6, y, z: z + 0.46, r: R * 0.38, sq: 0.2, col: P.white, alpha: 0.55 * k }); // the specular
  g.pool({ x, y, z: z + 0.78, r: R * 0.36, sq: 0.62, col: P.ice, alpha: 0.8 * k });          // the glass dome
  g.pool({ x: x + 0.25, y, z: z + 0.7, r: R * 0.2, sq: 0.6, col: P.steel, alpha: 0.35 * k }); // the dome's shaded side
  g.pool({ x: x - 0.3, y, z: z + 1.02, r: R * 0.12, sq: 0.6, col: P.core, alpha: 0.85 * k });
  g.lineW(x - R * 0.96, y, z + 0.05, x + R * 0.96, y, z + 0.05, P.black, 1, 0.85 * k);          // the seam
  for (let i = 0; i < 12; i++) {
    const a = rot + (i / 12) * TAU, s = Math.sin(a), front = s > 0;
    const px = x + Math.cos(a) * R * 0.98, py = y + s * R * 0.24, on = V.white || (i + Math.floor(rot * 2)) % 3 === 0;
    g.poly({ x: px, y: py, z, r: 0.17, n: 4, col: on ? P.core : front ? P.green : P.jade, alpha: (front ? 1 : 0.45) * k });
    if (on && front) g.glow(px, py, z, 4, V.white ? P.ice : P.green, 0.5 * k, 1, 2);
  }
}
// the beam's light, 0..1 (a flicker on, steady, brighter in the suspension, snapped off)
const FLK = [0, 1, 0.2, 0.9, 0.4, 1];
function beamK(T) {
  if (T < T_BEAM || T >= T_DROP) return 0;
  if (T < T_UP) return FLK[Math.min(FLK.length - 1, Math.floor((T - T_BEAM) / 0.014))];
  return 1;
}
// the bands' height phase: they run up the beam, and stop in the suspension
const bandPh = (T) => (Math.min(T, T_HANG) - T_BEAM) * 1.1 + Math.max(0, Math.min(T, T_DROP) - T_HANG) * 0.04;
// "slow time" in the beam: the effective time of what floats (it stops in the suspension, falls after)
const floatT = (T) => Math.min(T, T_HANG) + Math.max(0, Math.min(T, T_DROP) - T_HANG) * 0.06;
// the cone: horizontal scanlines from the underside (narrow) to the floor (wide), translucent, bands brighter
function cone(g, V, C, k, front, T) {
  const c = g.c; if (!c || k <= 0.01) return;
  const z0 = V.z - 0.25, r0 = 0.9, r1 = 3.1, hang = T >= T_HANG && T < T_DROP, ph = bandPh(T);
  const ya = g.Y(C.y, z0), yb = g.Y(C.y, 0), n = Math.max(2, Math.round(yb - ya));
  for (let i = 0; i <= n; i += 1) {
    const u = i / n, z = lerp(z0, 0, u), r = lerp(r0, r1, u), x = lerp(V.x, C.x, u), X0 = Math.round(g.X(x - r)), X1 = Math.round(g.X(x + r)), Y = Math.round(lerp(ya, yb, u));
    const band = 0.5 + 0.5 * Math.cos(TAU * ((1 - u) * 3 - ph * 3)), edge = 2;
    const a = k * (front ? 0.07 : 0.12) * (0.7 + 0.6 * Math.pow(band, 6)) * (hang ? 1.25 : 1);
    c.globalAlpha = Math.min(1, a); c.fillStyle = band > 0.92 ? P.lime : P.green; c.fillRect(X0, Y, X1 - X0, 1);
    c.globalAlpha = Math.min(1, k * (front ? 0.35 : 0.5)); c.fillStyle = P.lime; c.fillRect(X0, Y, 1, 1); c.fillRect(X1 - 1, Y, 1, 1);
    if (!front && (hang || band > 0.97)) { const w = Math.max(1, Math.round((X1 - X0) * (hang ? 0.16 : 0.08))), xc = Math.round((X0 + X1) / 2); c.globalAlpha = Math.min(1, k * (hang ? 0.45 : 0.2)); c.fillStyle = P.core; c.fillRect(xc - (w >> 1), Y, w, 1); }
    void z; void edge;
  }
  c.globalAlpha = 1;
}
// the floating chips and motes (a fixed set, deterministic): where each one is at time T
function chips(g, C, T, front, n, seed) {
  const c = g.c; if (!c) return;
  const tf = floatT(T);
  for (let i = 0; i < n; i++) {
    const h1 = frac(Math.sin((seed + i) * 12.9898) * 43758.5453), h2 = frac(Math.sin((seed + i) * 78.233) * 12345.678), h3 = frac(Math.sin((seed + i) * 3.17) * 9871.123);
    const a = h1 * TAU, r = 0.5 + 2.3 * Math.sqrt(h2), x = C.x + Math.cos(a) * r, y = C.y + Math.sin(a) * r * 0.55;
    if ((y > C.y) !== front) continue;
    const t0 = T_SET + h3 * 0.35, rise = 0.6 + 1.6 * h2, lt = Math.max(0, tf - t0);
    // trembling on the floor, then rising (slower near the floor), held, then falling back with one bounce
    let z = lt > 0 ? Math.min(TOP * 2.2, Math.pow(lt, 1.6) * rise * 3.2) : 0;
    const tr = T > t0 && T < T_BEAM ? Math.sin(T * 70 + i) * 0.04 : 0;
    if (T >= T_DROP) { const zt = z, ft = T - T_DROP, fall = zt - 0.5 * 34 * ft * ft; z = fall > 0 ? fall : Math.max(0, 0.8 * (1 - sat((ft - Math.sqrt(2 * zt / 34)) / 0.25)) * Math.sin(Math.PI * sat((ft - Math.sqrt(2 * zt / 34)) / 0.25))); }
    const X = Math.round(g.X(x + tr)), Y = Math.round(g.Y(y, z)), Ys = Math.round(g.Y(y, 0)), k = 1 - sat((T - 2.6) / 0.25);
    if (z > 0.1) { c.globalAlpha = 0.3 * k; c.fillStyle = '#000000'; c.fillRect(X - 1, Ys, 2, 1); }
    c.globalAlpha = k; const silver = i % 3 !== 0;
    c.fillStyle = silver ? (i % 2 ? P.silver : P.steel) : P.lime; c.fillRect(X, Y, silver && i % 4 === 1 ? 2 : 1, 1);
    if (silver) { c.fillStyle = P.gun; c.fillRect(X, Y + 1, 1, 1); }
  }
  c.globalAlpha = 1;
}
const frac = (v) => v - Math.floor(v);

export default {
  id: 'alien', name: 'alien.outOfThisWorld', dur: DUR, tail: 2.4, pal: P,
  title: { t: T_TITLE, d: 0.7, text: 'OUT OF THIS WORLD', scale: 2, y: 0.8, pal: ['#ffffff', P.green], bar: P.deep },

  // ---------------------------------------------------------------- the body: looks up, floats up limp and turning,
  // hangs, drops on both feet
  body: {
    face: [[0, 0.2], [T_SET, 0.1, 'io'], [DUR, 0.2, 'io']],
    spin: [[0, 0], [T_UP, 0], [T_DROP, TAU * 0.8, 'io'], [T_LAND, TAU, 'out3'], [DUR, TAU]],
    lift: [[0, 0], [T_UP, 0], [1.3, 0.5, 'in'], [T_HANG, TOP, 'out3'], [1.78, TOP + 0.12, 'io'], [T_DROP, TOP, 'io'], [T_LAND, 0, 'in'], [DUR, 0]],
    crouch: [[0, 0.15], [T_SET, 0.25, 'io'], [T_UP, 0.35, 'io'], [1.3, 0.1, 'out3'], [T_DROP, 0.12], [T_LAND, 0.2], [T_LAND + 0.08, 0.6, 'snap'], [2.5, 0.2, 'out3'], [DUR, 0.15, 'io']],
    lf: [[0, 0], [T_SET, -0.12, 'io'], [T_BEAM, -0.2, 'io'], [T_HANG, -0.35, 'io'], [T_DROP, -0.3], [T_LAND + 0.08, 0.2, 'snap'], [2.6, 0.02, 'io']],
    lr: [[0, 0], [T_UP, 0], [1.4, 0.15, 'io'], [T_HANG, -0.1, 'io'], [T_DROP, 0], [DUR, 0]],
    // the head back, looking up into it; down square on the landing
    nod: [[0, 0.1], [0.4, -0.25, 'io'], [T_SET, -0.5, 'io'], [T_HANG, -0.65, 'io'], [T_DROP, -0.6], [T_LAND + 0.08, 0.3, 'snap'], [2.6, 0.05, 'out3']],
    wide: [[0, 0.15], [T_UP, 0.2, 'io'], [T_HANG, 0.55, 'io'], [T_DROP, 0.5], [T_LAND + 0.08, 0.55, 'snap'], [DUR, 0.2, 'io']],
    // the arms: loose at his sides, then drifting up and out (weightless), held, down for the landing
    hS: [[0, [0.15, 0.5, -1.8]], [T_SET, [0.2, 0.6, -1.6], 'io'], [T_UP, [0.15, 0.8, -1.3], 'io'], [1.4, [0.0, 1.4, 0.2], 'io'], [T_HANG, [-0.1, 1.6, 1.0], 'io'], [T_DROP, [-0.1, 1.65, 1.2], 'io'],
      [T_LAND, [0.3, 1.2, -0.2], 'in'], [T_LAND + 0.1, [0.35, 0.9, -1.0], 'snap'], [2.6, [0.2, 0.55, -1.6], 'io'], [DUR, [0.15, 0.5, -1.8]]],
    hW: [[0, [0.15, 0.5, -1.8]], [T_SET, [0.2, 0.6, -1.6], 'io'], [T_UP, [0.15, 0.8, -1.4], 'io'], [1.45, [0.1, 1.3, -0.2], 'io'], [T_HANG, [0.0, 1.5, 0.6], 'io'], [T_DROP, [0.0, 1.55, 0.8], 'io'],
      [T_LAND, [0.3, 1.2, -0.2], 'in'], [T_LAND + 0.1, [0.35, 0.9, -1.0], 'snap'], [2.6, [0.2, 0.55, -1.6], 'io'], [DUR, [0.15, 0.5, -1.8]]],
    pS: [[0, 3], [T_UP, 1, HOLD], [T_LAND, 3, HOLD]], pW: [[0, 3], [T_UP, 1, HOLD], [T_LAND, 3, HOLD]],
    // the ball (when he holds one): off his hands, floating up past his head turning slowly, held, dropped back
    ball: [[0, [0.4, 0.5, 2.6, 1]], [T_UP, [0.4, 0.5, 2.7, 1]], [1.2, [0.5, 0.6, 3.4, 0], 'io'], [T_HANG, [0.7, 0.3, 7.6, 0], 'io'], [T_DROP, [0.7, 0.3, 7.8, 0], 'io'],
      [T_LAND + 0.05, [0.45, 0.4, 2.8, 0], 'in'], [T_LAND + 0.12, [0.42, 0.45, 2.7, 1], 'io'], [DUR, [0.4, 0.5, 2.6, 1]]],
    ballRot: [[0, 0], [T_UP, 0], [T_HANG, 2.4, 'out3'], [T_DROP, 2.5], [T_LAND + 0.1, 3.4, 'io']],
    // the legs: one knee comes up, the other hangs (weightless), both down for the two-foot landing
    fS: [[0, [0.05, 0.5, 0]], [T_UP, [0.05, 0.5, 0]], [1.4, [0.2, 0.6, 0.7], 'io'], [T_HANG, [0.25, 0.65, 0.9], 'io'], [T_DROP, [0.2, 0.6, 0.8]], [T_LAND, [0.08, 0.75, 0], 'in'], [DUR, [0.05, 0.6, 0], 'io']],
    fW: [[0, [-0.05, 0.5, 0]], [T_UP, [-0.05, 0.5, 0]], [1.4, [-0.15, 0.55, 0.1], 'io'], [T_HANG, [-0.2, 0.6, 0.15], 'io'], [T_DROP, [-0.15, 0.6, 0.1]], [T_LAND, [-0.08, 0.75, 0], 'in'], [DUR, [-0.05, 0.6, 0], 'io']],
    fSon: [[0, 0], [0.3, 1], [DUR - 0.15, 1], [DUR, 0]], fWon: [[0, 0], [0.3, 1], [DUR - 0.15, 1], [DUR, 0]],
  },

  // ---------------------------------------------------------------- the camera: wide and up at the sky, in under the
  // craft, up with him, a drop with the landing, back
  lens: {
    follow: 0.7, followZ: 0.55,
    z: [[0, 1], [0.32, 0.7, 'crit'], [0.48, 0.72], [T_BEAM, 1.2, 'io'], [T_HANG, 1.35, 'io'], [T_DROP, 1.42], [T_LAND, 1.25, 'in'], [2.5, 1.05, 'io'], [2.86, 1, 'io']],
    target: [[0, 'hero']],
    fz: [[0, 3.2], [0.35, 11, 'io'], [T_SET, 9, 'io'], [T_BEAM, 7, 'io'], [T_HANG, 6.5, 'io'], [T_DROP, 6.5], [T_LAND, 3.6, 'in'], [DUR, 3.2, 'io']],
    roll: [[0, 0], [0.35, 0.6, 'io'], [T_SET, 0, 'io'], [1.35, -0.5, 'io'], [T_HANG, 0.4, 'io'], [T_DROP, 0.4], [T_LAND, 0, 'in']],
  },
  kick: [{ t: T_BEAM, amp: 0.8, dir: 'up', f: 10 }, { t: T_LAND, amp: 3.2, dir: 'down', f: 9, damp: 0.5 }],
  shake: [{ t: T_LAND + 0.01, amp: 1.2, f: 10, d: 4 }],

  // ---------------------------------------------------------------- light: green-black; the beam is the light; the
  // world goes black in the suspension; back after
  stage: {
    col: '#030806',
    dark: [[0, 0], [0.3, 0.84, 'out3'], [T_BEAM, 0.86], [T_HANG, 0.95, 'io'], [T_DROP, 0.95], [T_DROP + 0.04, 0.8, 'snap'], [2.5, 0.72, 'out3'], [2.86, 0, 'io']],
    pool: [[0, 60], [0.35, 30], [T_BEAM, 26, 'io'], [T_HANG, 20, 'io'], [T_DROP, 20], [T_LAND, 36, 'out3'], [2.6, 40], [2.86, 80]],
    bars: [[0, 0], [0.25, 0.1, 'out5'], [2.66, 0.1], [2.86, 0, 'io']],
    rimCol: P.lime, rim: [[0, 0], [T_SET, 0.4], [T_BEAM, 0.9, 'io'], [T_DROP, 1], [T_LAND, 0.5], [2.86, 0]],
    floorCol: P.green, floor: [[0, 0], [T_SET, 0.2], [T_BEAM, 0.7, 'io'], [T_DROP, 0.8], [T_DROP + 0.04, 0.2, 'snap'], [2.86, 0]],
    floorR: [[0, 1.5], [T_BEAM, 3, 'io'], [T_DROP, 3.2], [2.86, 2]],
    vignCol: '#020604', vign: [[0, 0], [0.25, 0.7], [T_HANG, 0.85, 'io'], [T_DROP, 0.85], [2.66, 0.6], [2.86, 0]],
  },
  aura: {
    k: [[0.2, 0], [T_BEAM, 0.25, 'in'], [T_HANG, 0.5, 'io'], [T_DROP, 0.5], [T_LAND, 0.2, 'io'], [2.84, 0, 'io']],
    h: 14, amp: 0.8, speed: 0.7, side: 2, w: 1, alpha: 0.55, cols: [P.core, P.lime, P.green, P.cyan, P.jade],
  },

  cues: [
    { t: 0.0, sfx: 'live.alien.shadow', v: 0.8 },
    { t: 0.25, sfx: 'live.alien.hum', v: 0.9 },
    { t: T_BEAM, sfx: 'live.alien.beam', v: 0.9 },
    { t: T_HANG, sfx: 'live.alien.hang', v: 0.9 },
    { t: T_DROP, sfx: 'live.alien.drop', v: 0.8 },
    { t: T_LAND, sfx: 'live.alien.land', v: 1 },
    { t: T_ZIP, sfx: 'live.alien.away', v: 0.7 },
  ],

  fx: [
    // -- 0 - 0.7: the huge soft shadow sliding over the whole floor to him (something is above), then the craft's own
    // shadow while it is over him (sharper and smaller as it comes down), and away
    { t: 0, d: 2.5, pass: 'ground', tag: 'ground', fn: (g, lt, C) => {
      const V = ufoAt(lt, C, U), hgt = sat((V.z - UZ) / 30), k = V.k * (1 - sat((lt - 2.1) / 0.2));
      g.pool({ x: V.x + 0.8, y: V.y + 1.6, r: R_UFO * (1 + 1.4 * hgt), col: '#000000', alpha: (0.5 - 0.25 * hgt) * k, sq: 0.5, dither: true });
    } },
    // -- the cone of light (back half behind him, a thinner front veil), and its floor disc
    { t: T_BEAM, d: T_DROP - T_BEAM, pass: 'back', tag: 'light', fn: (g, lt, C) => cone(g, ufoAt(T_BEAM + lt, C, U), C, beamK(T_BEAM + lt), false, T_BEAM + lt) },
    { t: T_BEAM, d: T_DROP - T_BEAM, pass: 'front', tag: 'light', fn: (g, lt, C) => cone(g, ufoAt(T_BEAM + lt, C, U), C, beamK(T_BEAM + lt), true, T_BEAM + lt) },
    { t: T_BEAM, d: T_DROP - T_BEAM, pass: 'ground', tag: 'light', fn: (g, lt, C) => {
      const k = beamK(T_BEAM + lt), hang = T_BEAM + lt >= T_HANG;
      g.pool({ x: C.x, y: C.y, r: 3.1, col: P.green, alpha: 0.3 * k, dither: true }); g.pool({ x: C.x, y: C.y, r: hang ? 1.8 : 1.3, col: P.lime, alpha: (hang ? 0.35 : 0.22) * k, dither: true });
      g.ring({ x: C.x, y: C.y, r: 3.1, kind: 'circle', w: 1, col: P.lime, alpha: 0.6 * k });
    } },
    // -- the floating things: silver chips and green motes from the floor (tremble, rise, hang, rain down)
    { t: T_SET, d: 2.0, pass: 'back', tag: 'debris', fn: (g, lt, C) => chips(g, C, T_SET + lt, false, 26, C.seed % 97) },
    { t: T_SET, d: 2.0, pass: 'front', tag: 'debris', fn: (g, lt, C) => chips(g, C, T_SET + lt, true, 26, C.seed % 97) },
    // -- THE PROP (0.05 - 2.45)
    { t: T_IN, d: 2.4, pass: 'front', tag: 'props', fn: (g, lt, C) => drawUfo(g, ufoAt(T_IN + lt, C, U2)) },
    // -- its exit: a short streak of green behind it as it zips away
    { t: T_ZIP, d: 0.4, pass: 'front', tag: 'energy', fn: (g, lt, C) => {
      const a = ufoAt(T_ZIP + lt, C, U), b = ufoAt(T_ZIP + Math.max(0, lt - 0.06), C, U2);
      g.taper({ x0: a.x, y0: a.y, z0: a.z, x1: b.x, y1: b.y, z1: b.z, w0: 3, w1: 1, cols: [P.core, P.lime, P.green], alpha: 0.8 * (1 - sat((lt - 0.3) / 0.1)) });
    } },
    // -- the landing: a low ring of dust and green light on the floor, a few chips kicked out
    { t: T_LAND, d: 0.6, pass: 'split', tag: 'dust', fn: (g, lt, C) => g.dust({ x: C.x, y: C.y, lt, n: 10, seed: C.seed + 11, r0: 0.8, r1: 3.6, life: 0.55, size: 2, cols: [P.silver, P.gun], rise: 0.3, split: true }) },
    { t: T_LAND, d: 0.45, pass: 'ground', tag: 'waves', fn: (g, lt, C) => g.wave({ x: C.x, y: C.y, lt, dur: 0.45, r0: 0.6, r1: 5, w0: 2, cols: [P.lime, P.green, P.jade], kind: 'circle' }) },
    // -- something stayed: a few green motes still floating round him, slow, after the rest fell
    { t: T_LAND + 0.1, d: 0.75, pass: 'split', tag: 'sparks', fn: (g, lt, C) => g.parts({ x: C.x, y: C.y, lt, n: 8, seed: C.seed + 6, shape: 'px', radial: false, r: [0.6, 2.2], z: [1, 6], up: [0.1, 0.35], grav: 0, turb: 0.2, life: [0.6, 0.75], size: 1, cols: [P.lime, P.cyan, P.white], alpha: 0.8, split: true }) },
  ],

  sounds: {
    // something big above: a low air pressure swell
    'live.alien.shadow': (s) => { s.noise(0.5, { type: 'lowpass', f0: 300, f1: 160, gain: 0.12, attack: 0.15 }); s.osc('sine', 48, 52, 0.5, { gain: 0.15, attack: 0.15 }); return 0.55; },
    // the craft: a steady two-tone hum, slowly beating, and a far theremin line over it
    'live.alien.hum': (s) => { s.osc('sine', 98, 99.5, 1.8, { gain: 0.12, attack: 0.25 }); s.osc('sine', 147, 149, 1.8, { gain: 0.06, attack: 0.3 }); s.osc('sine', 660, 880, 0.7, { gain: 0.014, attack: 0.2, at: 0.3 }); return 1.85; },
    // the beam: a crackle on, then the theremin sliding up (a sine that wavers)
    'live.alien.beam': (s) => {
      s.noise(0.08, { type: 'highpass', f0: 3000, gain: 0.05, attack: 0.002 });
      for (let i = 0; i < 4; i++) s.osc('sine', 440 * Math.pow(1.19, i), 440 * Math.pow(1.19, i + 1), 0.16, { gain: 0.035, attack: 0.03, at: 0.08 + i * 0.13, detune: i % 2 ? 18 : -18 });
      s.noise(0.6, { type: 'bandpass', f0: 1200, f1: 2400, q: 4, gain: 0.03, attack: 0.1, at: 0.08 });
      return 0.75;
    },
    // the suspension: everything else drops out; one high theremin note held, wavering
    'live.alien.hang': (s) => { for (let i = 0; i < 6; i++) s.osc('sine', i % 2 ? 1046 : 1062, i % 2 ? 1062 : 1046, 0.06, { gain: 0.04, attack: 0.02, at: i * 0.055 }); s.osc('sine', 52, 52, 0.36, { gain: 0.06, attack: 0.05 }); return 0.38; },
    // gravity back: the note falls away under a quick drop of pitch
    'live.alien.drop': (s) => { s.osc('sine', 1046, 180, 0.16, { gain: 0.04, attack: 0.005 }); s.noise(0.12, { type: 'lowpass', f0: 900, f1: 300, gain: 0.08, attack: 0.01 }); return 0.18; },
    // the landing: two feet on hardwood and the chips raining down
    'live.alien.land': (s) => {
      s.osc('sine', 130, 50, 0.22, { gain: 0.5, attack: 0.002 }); s.noise(0.05, { type: 'bandpass', f0: 900, q: 1.5, gain: 0.25, attack: 0.001 });
      for (let i = 0; i < 6; i++) s.noise(0.012, { type: 'bandpass', f0: 3200 + i * 300, q: 4, gain: 0.05, attack: 0.0005, at: 0.06 + i * 0.045 });
      return 0.4;
    },
    // it leaves: the hum rising away fast
    'live.alien.away': (s) => { s.osc('sine', 98, 420, 0.4, { gain: 0.08, attack: 0.02 }); s.sweep(600, 3200, 0.36, { gain: 0.04, q: 3, attack: 0.03 }); return 0.42; },
  },
};

// ---------------------------------------------------------------- POSTER: the live ultimate overlay (live/ult.js)
// The court darkens round the real player, a green rim of light holds on him through the drive; the rise leaves a long
// green-white ribbon; the impact at the rim is heavy: the floor cracking out under the rim, a quake ring that the
// staggered defenders stand in, dust and silver chips. (q14) HIS OWN FINISH - gravity off for a beat: a cone of pale
// green light drops onto the spot from above, the chips and dust rise slowly in it, hang, and rain back down; the
// light snaps off. impactFrames: false (no flat frame, no radial lines).
export const ULT_KIT = (Q) => {
  const it = (t, d, pass, fn, tag) => ({ t, d, pass, fn, tag });
  const ring = (t, d, o) => it(t, d, o.air ? 'split' : 'ground', (g, lt, C, b) => { const up = o.air && b.z > 1.2; if (o.air && !up) return; g.wave({ x: b.x, y: b.y, z: up ? b.z + 3.2 : 0, sq: up ? 0.86 : undefined, lt, dur: d, seed: b.seed + (o.sd || 0), split: up, ...o }); }, 'waves');
  const sparks = (t, d, o) => it(t, d, 'split', (g, lt, C, b) => g.parts({ x: b.x, y: b.y, lt, split: true, shape: 'streak', ...o, seed: b.seed + (o.sd || 0), z: Array.isArray(o.z) ? [o.z[0] + b.z, o.z[1] + b.z] : (o.z ?? 0) + b.z }), 'sparks');
  const glint = (t, d, o) => it(t, d, 'front', (g, lt, C, b) => g.glint({ x: b.x + (o.dx || 0), y: b.y + (o.dy || 0), z: b.z + (o.z ?? 3.6), lt, dur: d, r: o.r ?? 5, col: o.col, glow: o.glow }), 'light');
  // a cone of light from high above down onto the spot (scanlines, narrow at the top), on for d seconds
  const beam = (t, d) => it(t, d, 'back', (g, lt, C, b) => {
    const c = g.c; if (!c) return;
    const k = (lt < 0.05 ? [0, 1, 0.3, 1][Math.min(3, Math.floor(lt / 0.0125))] : 1) * (1 - sat((lt - d + 0.08) / 0.08));
    const ya = g.Y(b.y, 18), yb = g.Y(b.y, 0), n = Math.max(2, Math.round(yb - ya));
    for (let i = 0; i <= n; i++) {
      const u = i / n, r = lerp(0.8, 3, u), X0 = Math.round(g.X(b.x - r)), X1 = Math.round(g.X(b.x + r)), Y = Math.round(lerp(ya, yb, u)), band = 0.5 + 0.5 * Math.cos(TAU * ((1 - u) * 3 - lt * 2.2));
      c.globalAlpha = Math.min(1, k * 0.12 * (0.7 + 0.6 * Math.pow(band, 6))); c.fillStyle = band > 0.92 ? Q.lime : Q.green; c.fillRect(X0, Y, X1 - X0, 1);
      c.globalAlpha = Math.min(1, k * 0.45); c.fillStyle = Q.lime; c.fillRect(X0, Y, 1, 1); c.fillRect(X1 - 1, Y, 1, 1);
    }
    c.globalAlpha = 1;
  }, 'light');
  // the chips and dust of the impact rising slowly in it, hanging, then raining back down (gravity off, then on)
  const lift = (t, d, n) => it(t, d, 'split', (g, lt, C, b) => {
    const c = g.c; if (!c) return;
    const up = d - 0.4;
    for (let i = 0; i < n; i++) {
      const h1 = hsh(b.seed, i, 1), h2 = hsh(b.seed, i, 2), a = h1 * TAU, r = 0.6 + 2.2 * Math.sqrt(h2), x = b.x + Math.cos(a) * r, y = b.y + Math.sin(a) * r * 0.55;
      if (g.pass && ((g.pass === 'back') !== (y < b.y))) continue;
      const top = 1.5 + 4.5 * hsh(b.seed, i, 3), ft = lt - up, z = lt < up ? top * EASE.out3(sat(lt / up)) : Math.max(0, top - 0.5 * 34 * ft * ft);
      const X = Math.round(g.X(x)), Y = Math.round(g.Y(y, z));
      c.globalAlpha = 1 - sat((lt - d + 0.15) / 0.15); c.fillStyle = i % 3 ? (i % 2 ? Q.silver : Q.steel) : Q.lime; c.fillRect(X, Y, i % 4 === 1 ? 2 : 1, 1);
    }
    c.globalAlpha = 1;
  }, 'debris');
  const glow = (t, d, rpx, col, a) => it(t, d, 'front', (g, lt, C, b) => { const u = lt / d; g.glow(b.x, b.y, b.z + 3.2, rpx * (1 - 0.35 * u), col, a * (1 - u), 1, 3); }, 'light');
  return {
    stage: { dark: 0.6, pool: 34, rim: 0.85, rimCol: Q.lime, floor: 0.35, floorCol: Q.green },
    trail: { col: Q.green, tint: 0.65, life: 0.3, alpha: 0.5, step: 2 },
    tail: 2.6, linger: 1.0, impactFrames: false,
    fx: [
      // a faint green field round him, low motes drifting up (the length of the awakened body)
      { t: 0, pass: 'ground', tag: 'light', fn: (g, lt, C) => { if (C.env > 0.03) g.pool({ x: C.hx, y: C.hy, r: 2.6, col: Q.green, alpha: 0.2 * C.env, dither: true }); } },
      { t: 0, pass: 'split', tag: 'dust', fn: (g, lt, C) => { if (C.env > 0.03) g.parts({ x: C.hx, y: C.hy, z: [0, 0.5], lt, n: 10, seed: C.seed + 13, loop: 1.4, shape: 'dot', radial: false, r: [0.6, 2.6], up: [0.8, 1.6], life: [1.0, 1.4], size: 1, cols: [Q.lime, Q.cyan, Q.white], alpha: 0.6 * C.env, split: true }); } },
      { t: 0, pass: 'ground', tag: 'waves', fn: (g, lt, C) => { if (C.env > 0.03) g.ring({ x: C.hx, y: C.hy, r: 2.8, kind: 'dash', n: 14, frac: 0.35, rot: lt * 1.6, w: 1, col: Q.cyan, alpha: 0.5 * C.env }); } },
    ],
    start: () => [
      ring(0, 0.5, { kind: 'circle', r0: 0.5, r1: 4.5, w0: 2, cols: [Q.core, Q.lime, Q.green], glow: Q.green }),
      ring(0.1, 0.6, { kind: 'dash', n: 16, frac: 0.4, r0: 0.4, r1: 3.4, w0: 1, cols: [Q.ice, Q.cyan, Q.deep], sd: 1 }),
      sparks(0, 0.5, { n: 12, z: 0.3, speed: [5, 12], up: [1, 3], grav: 12, drag: 2, life: [0.2, 0.4], len: 0.04, cols: [Q.core, Q.lime, Q.green], core: Q.core }),
      glint(0.02, 0.3, { col: Q.core, glow: Q.green, r: 6 }),
    ],
    step: () => [
      glint(0, 0.3, { col: Q.core, glow: Q.cyan, r: 4 }),
      // the long green-white ribbon of the rise
      it(0, 0.7, 'split', (g, lt, C, b) => g.ribbon({ x: b.x, y: b.y, r0: 1.0, r1: 0.5, z0: 0.2, z1: 6 + b.z, turns: 1.1, head: sat(lt / 0.3), tail: 0.6, w: 3, cols: [Q.core, Q.lime, Q.green, Q.jade], glow: Q.green, alpha: 1 - sat((lt - 0.4) / 0.3), split: true }), 'energy'),
    ],
    hit: () => [
      // the heavy green impact
      it(0, 1.2, 'ground', (g, lt, C, b) => g.fracture({ x: b.x, y: b.y, lt, dur: 0.18, r: 5.5, n: 11, seed: b.seed + 9, cols: [Q.core, Q.green, Q.black], life: 1.1 }), 'crater'),
      ring(0, 0.45, { kind: 'circle', r0: 0.5, r1: 9, w0: 3, cols: [Q.core, Q.lime, Q.green, Q.jade], glow: Q.green, glowA: 0.45 }),
      ring(0.05, 0.55, { kind: 'jagged', jag: 0.15, r0: 0.5, r1: 7, w0: 2, cols: [Q.ice, Q.cyan, Q.deep], sd: 2 }),
      sparks(0, 0.6, { n: 18, z: 3, speed: [6, 16], up: [2, 7], grav: 18, drag: 2, life: [0.25, 0.5], len: 0.04, cols: [Q.core, Q.lime, Q.green], core: Q.core }),
      it(0, 0.9, 'split', (g, lt, C, b) => g.parts({ x: b.x, y: b.y, z: 0.2, lt, n: 12, seed: b.seed + 10, shape: 'chip', speed: [3, 8], up: [2, 5], grav: 14, rest: 0.3, life: [0.6, 0.9], size: [1, 2], cols: [Q.silver, Q.steel, Q.gun], split: true }), 'debris'),
      it(0, 1.0, 'split', (g, lt, C, b) => g.dust({ x: b.x, y: b.y, lt, n: 12, seed: b.seed + 11, r0: 1, r1: 5, life: 0.9, size: 3, cols: [Q.silver, Q.gun], rise: 0.6, split: true }), 'dust'),
      glow(0, 0.3, 34, Q.green, 0.6), glint(0, 0.26, { col: Q.core, glow: Q.lime, r: 9 }),
    ],
    finish: () => [
      beam(0, 0.85), lift(0.02, 1.25, 22),
      ring(0, 0.5, { kind: 'circle', r0: 0.4, r1: 6, w0: 2, cols: [Q.core, Q.lime, Q.green], glow: Q.green }),
      ring(0.08, 0.6, { kind: 'dash', n: 20, frac: 0.35, r0: 0.3, r1: 4.6, w0: 1, cols: [Q.ice, Q.cyan, Q.deep], sd: 1 }),
      ring(0, 0.4, { air: true, kind: 'circle', r0: 0.4, r1: 4, w0: 1, cols: [Q.core, Q.lime, Q.green] }),
      it(0, 1.4, 'ground', (g, lt, C, b) => g.pool({ x: b.x, y: b.y, r: 0.5 + 2.6 * sat(lt / 0.3), col: Q.green, alpha: 0.3 * (1 - sat((lt - 0.6) / 0.8)), dither: true }), 'waves'),
      glow(0, 0.34, 30, Q.lime, 0.5), glint(0.1, 0.3, { col: Q.core, glow: Q.cyan, r: 6, dx: 1.4, z: 5.4 }),
    ],
    dash: () => [it(0, 0.32, 'ground', (g, lt, C, b) => g.floorLine({ x0: b.x, y0: b.y, x1: b.x1, y1: b.y1, u: 1, alpha: 1 - sat(lt / 0.32), col: Q.green, w: 1, glow: Q.green }), 'waves')],
  };
};
