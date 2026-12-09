// live/scripts/flash.js - FLASH's Awakening, "I Am Speed", with the real player.
// The idea: he is somewhere else before you have finished looking. A sprinter's coil in the dark, three flash-steps
// that each leave his real shape behind and a bolt between where he was and where he is, then he is simply standing
// there with a hand up, and the sky answers.
// Reference (docs/research/cine-vfx-breakdown.md s.2, observed): 4-6 pose switches a second, then a held stop, then a
// strike with a gold fountain, radial lines and a grey puff; the court near black; black / gold / white.
// Adapted: the steps use the real body and its real afterimages; the sky bolt and floor scorch are ours.
// (q14) The six phases (3.6 s):
//   ESTABLISHMENT 0 - 0.4     wide on him and the rim ('pair:rim', z 0.78) as one thin bolt finds him in the dark
//   ANTICIPATION  0.4 - 1.0   the sprinter's coil: hips loaded, charge crawling in along the floor to his feet
//   ESCALATION    1.0 - 1.66  three flash-steps (hips first, the ball crossing hands, a real plant each time) that leave
//                             his real shape behind; the burnt route on the floor between the places
//   (still)       1.66 - 2.04 tall and still, the hand up
//   CLIMAX        2.04        THE SKY ANSWERS EVERY PLACE HE WAS: bolts into his raised hand and, a beat apart, into
//                             each spot he stood, where his shape flashes back; the route he ran lights as one circuit.
//                             No flat-colour frame, no radial lines, no column of light.
//   AFTERMATH     2.3 - 3.3   wide on him and the defender while the route cools and the floor hums
//   RETURN        3.3 - 3.6   home
import { TAU, ev, sat, lerp } from '../kit.js';

const P = { core: '#fffbe0', hot: '#ffe14a', mid: '#ffb81f', deep: '#c96a08', dark: '#1c1203', ink: '#0a0702', bright: '#ffe14a' };
const BOLT = [P.core, P.hot, P.mid];
const SMOKE = ['#c9c2a8', '#5e5a4c', '#26241d'];
// the flash-steps: when, and where on the stage (feet: x along the way he faced, y toward the camera)
const TS = [1.0, 1.22, 1.44, 1.66], POS = [[0, 0], [-4.6, -0.5], [4.3, -1.5], [-1.4, 1.7], [0, 0]];
const T_STILL = 1.66, T_STRIKE = 2.04;
const at = (C, i) => ({ x: C.x + C.m * POS[i][0], y: C.y + POS[i][1] });
const HOLD = 'hold';
const J = {}, JS = {};

// one step's effects: the bolt between the two places, the scorched line, sparks where he left, a ring where he lands
const step = (i) => {
  const t = TS[i];
  return [
    { t, d: 0.22, pass: 'front', tag: 'lightning', fn: (g, lt, C) => { const a = at(C, i), b = at(C, i + 1); g.bolt({ x0: a.x, y0: a.y, z0: 3, x1: b.x, y1: b.y, z1: 3, seed: C.seed + 50 + i, regen: 0.04, disp: 0.07, depth: 5, branches: 3, w: lt < 0.1 ? 2 : 1, cols: BOLT, alpha: 1 - sat((lt - 0.1) / 0.12) }); } },
    { t, d: 1.1, pass: 'back', tag: 'ground', fn: (g, lt, C) => { const a = at(C, i), b = at(C, i + 1), k = 1 - sat((lt - 0.3) / 0.8); g.floorLine({ x0: a.x, y0: a.y, x1: b.x, y1: b.y, u: sat(lt / 0.05), col: lt < 0.12 ? P.core : P.mid, w: lt < 0.12 ? 2 : 1, alpha: k, glow: P.hot }); } },
    { t, d: 0.4, pass: 'split', tag: 'sparks', fn: (g, lt, C) => { const a = at(C, i), b = at(C, i + 1), dir = Math.atan2(b.y - a.y, b.x - a.x); g.parts({ x: a.x, y: a.y, z: [0.5, 4], lt, n: 16, seed: C.seed + 60 + i, shape: 'streak', dir, spread: 0.9, speed: [8, 26], up: [-1, 7], grav: 26, drag: 3, life: [0.14, 0.34], len: 0.035, cols: [P.core, P.hot, P.mid, P.deep], core: P.core, glow: P.hot, split: true }); } },
    { t, d: 0.24, pass: 'split', tag: 'waves', fn: (g, lt, C) => { const b = C.plantAt?.(t + 0.02, i % 2 ? 'W' : 'S') || at(C, i + 1); g.wave({ x: b.x, y: b.y, lt, dur: 0.22, r0: 0.3, r1: 3.2, w0: 2, cols: [P.core, P.hot, P.mid], kind: 'jagged', jag: 0.16, seed: C.seed + 70 + i, regen: 0.04, split: true, glow: P.hot }); } },
    { t, d: 0.5, pass: 'split', tag: 'dust', fn: (g, lt, C) => { const a = at(C, i); g.dust({ x: a.x, y: a.y, lt, n: 3, seed: C.seed + 80 + i, r0: [0.2, 0.5], r1: [0.8, 1.6], life: [0.25, 0.4], size: [1.5, 2.5], cols: SMOKE, alpha: 0.5, rise: 0.6, split: true }); } },
  ];
};

export default {
  id: 'flash', name: 'flash.iAmSpeed', dur: 3.6, tail: 2.4, pal: P,
  title: { t: 2.45, d: 0.95, text: 'I AM SPEED', scale: 3, y: 0.8, pal: ['#ffffff', P.hot], bar: P.hot },

  // ---------------------------------------------------------------- the body
  body: {
    face: [[0, 0.5], [0.3, 0.9, 'io'], [0.98, 0.9], [TS[0], -1.25, HOLD], [TS[1], 1.2, HOLD], [TS[2], 0.35, HOLD], [TS[3], 0, HOLD], [3.6, 0.2]],
    slide: [[0, POS[0]], [0.98, POS[0]], [TS[0], POS[1], HOLD], [TS[1], POS[2], HOLD], [TS[2], POS[3], HOLD], [TS[3], POS[4], HOLD]],
    // a sprinter's coil; a stride; a low cut; a slide stop; then tall and still; the strike drops him into a stance
    crouch: [[0, 0.1], [0.32, 0.55, 'out3'], [0.95, 0.9, 'io'], [TS[0], 0.5, HOLD], [TS[1], 0.78, HOLD], [TS[2], 0.66, HOLD], [TS[3], 0.3, HOLD], [1.84, 0.04, 'out3'], [T_STRIKE, 0.04], [2.1, 0.5, 'snap'], [2.5, 0.34, 'back'], [3.3, 0.3], [3.6, 0.12]],
    lf: [[0, 0], [0.32, 0.3, 'out3'], [0.95, 0.62, 'io'], [TS[0], 0.6, HOLD], [TS[1], 0.34, HOLD], [TS[2], -0.24, HOLD], [TS[3], 0.1, HOLD], [1.84, -0.04, 'out3'], [T_STRIKE, -0.1], [2.1, 0.2, 'snap'], [2.6, 0, 'out3'], [3.6, 0]],
    lr: [[0, 0], [TS[0], 0, HOLD], [TS[1], 0.34, HOLD], [TS[2], -0.2, HOLD], [TS[3], 0, HOLD]],
    hip: [[0, 0], [0.32, 0.22, 'out3'], [0.95, 0.38, 'io'], [TS[0], -0.55, HOLD], [TS[1], 0.6, HOLD], [TS[2], -0.45, HOLD], [TS[3], 0.1, HOLD], [1.9, 0, 'io'], [T_STRIKE, 0], [2.1, 0.4, 'snap'], [2.7, 0.05, 'out3'], [3.6, 0]], hipFollow: 0.7,
    ballSide: [[0, 1], [TS[1], -1, HOLD], [TS[2], 1, HOLD]],
    twist: [[0, 0], [0.95, 0.2, 'io'], [TS[0], -0.3, HOLD], [TS[1], 0.4, HOLD], [TS[2], -0.2, HOLD], [TS[3], 0, HOLD], [2.1, 0.25, 'snap'], [2.7, 0, 'out3']],
    wide: [[0, 0], [0.95, 0.12], [TS[1], 0.5, HOLD], [TS[2], 0.62, HOLD], [TS[3], 0.05, HOLD], [T_STRIKE, 0.02], [2.1, 0.46, 'snap'], [3.3, 0.36], [3.6, 0]],
    nod: [[0, 0.1], [0.4, 0.8, 'io'], [0.86, 0.8], [0.95, 0.05, 'out3'], [TS[3], 0.1], [1.8, 0.9, 'io'], [T_STRIKE - 0.02, 0.9], [2.1, -0.1, 'snap'], [2.8, 0.05], [3.6, 0.1]],
    jit: [[0.3, 0], [0.95, 0.04], [0.99, 0, HOLD], [T_STRIKE, 0], [2.06, 0.06, HOLD], [2.4, 0.016], [3.3, 0.012], [3.6, 0]],
    // strong hand: down to the floor in the coil, pumping, low, planted, then straight up at the sky and swept out
    hS: [[0, [0.2, 0.5, -1.9]], [0.32, [0.7, 0.3, -2.2], 'out3'], [0.95, [1.05, 0.2, -2.9], 'io'], [TS[0], [1.0, 0.35, -0.3], HOLD], [TS[1], [0.5, 1.3, -1.6], HOLD], [TS[2], [0.9, 0.5, -2.8], HOLD], [TS[3], [0.2, 0.5, -1.7], HOLD], [1.92, [0.1, 0.3, 2.75], 'io3'], [T_STRIKE, [0.1, 0.3, 2.8]], [2.12, [0.5, 1.7, -0.5], 'snap'], [2.6, [0.3, 1.5, -0.7], 'back'], [3.3, [0.3, 1.3, -0.9]], [3.6, [0.2, 0.5, -1.9]]],
    hW: [[0, [0.2, 0.5, -1.9]], [0.32, [-0.4, 0.5, -1.2], 'out3'], [0.95, [-1.0, 0.55, 0.3], 'io'], [TS[0], [-0.9, 0.5, -1.3], HOLD], [TS[1], [0.6, 1.2, -1.2], HOLD], [TS[2], [-0.5, 1.4, -0.4], HOLD], [TS[3], [0.15, 0.55, -1.8], HOLD], [T_STRIKE, [0.1, 0.6, -1.8]], [2.12, [0.3, 1.5, -1.3], 'snap'], [3.3, [0.3, 1.2, -1.2]], [3.6, [0.2, 0.5, -1.9]]],
    pS: [[0, 1]], pW: [[0, 1]],
    fS: [[0, [0.05, 0.5, 0]], [0.32, [-0.5, 0.45, 0], 'out3'], [0.95, [-0.85, 0.42, 0]], [TS[0], [-1.1, 0.35, 0.9], HOLD], [TS[1], [0.2, 1.0, 0], HOLD], [TS[2], [0.9, 0.7, 0], HOLD], [TS[3], [0, 0.42, 0], HOLD], [T_STRIKE, [0, 0.42, 0]], [2.1, [0.3, 0.9, 0], 'snap'], [3.3, [0.25, 0.8, 0]], [3.6, [0.05, 0.5, 0]]],
    fW: [[0, [-0.05, 0.5, 0]], [0.32, [0.55, 0.45, 0], 'out3'], [0.95, [0.7, 0.45, 0]], [TS[0], [1.0, 0.35, 0], HOLD], [TS[1], [-0.3, 1.0, 0], HOLD], [TS[2], [-0.8, 0.8, 0], HOLD], [TS[3], [0, 0.42, 0], HOLD], [T_STRIKE, [0, 0.42, 0]], [2.1, [-0.3, 0.9, 0], 'snap'], [3.3, [-0.25, 0.8, 0]], [3.6, [-0.05, 0.5, 0]]],
    fSon: [[0, 0], [0.3, 1], [3.3, 1], [3.6, 0]], fWon: [[0, 0], [0.3, 1], [3.3, 1], [3.6, 0]],
  },

  // ---------------------------------------------------------------- the camera: quick, then dead still, then a punch
  lens: {
    follow: 0.5,
    target: [[0, 'hero'], [0.1, 'pair:rim', 'out3'], [0.36, 'pair:rim'], [0.56, 'hero', 'io'], [2.55, 'hero'], [2.95, 'pair:defender', 'io'], [3.28, 'pair:defender'], [3.56, 'hero', 'io']],
    z: [[0, 1], [0.1, 0.78, 'out3'], [0.36, 0.78], [0.56, 1.62, 'io'], [0.95, 1.9, 'io'], [TS[0], 1.42, HOLD], [T_STILL, 1.42], [1.72, 1.7, 'out5'], [T_STRIKE - 0.02, 1.86, 'io'], [T_STRIKE + 0.03, 1.18, 'snap'], [2.5, 1.36, 'out3'], [2.95, 0.94, 'io'], [3.28, 0.94], [3.56, 1, 'io']],
    ox: [[0, 0], [0.36, 0], [0.56, 0.08, 'io'], [0.95, 0.04], [TS[0], 0, HOLD], [3.56, 0]],
    oy: [[0, 0], [0.36, 0], [0.56, 0.04, 'io'], [T_STILL, 0.04], [1.9, 0.16, 'io'], [T_STRIKE + 0.03, 0.2, 'snap'], [3.1, 0.06], [3.56, 0]],
    roll: [[0, 0], [0.95, 1.2, 'io'], [TS[0], -2.2, HOLD], [TS[1], 2.4, HOLD], [TS[2], -1.6, HOLD], [TS[3], 0, HOLD], [T_STRIKE, 0], [2.07, 1.8, 'snap'], [2.5, 0, 'out3']],
    fz: [[0, 3.3], [0.95, 2.4], [TS[0], 3, HOLD], [1.9, 4.6, 'io'], [2.3, 3.6, 'out3'], [3.2, 3.3]],
  },
  shake: [
    ...TS.map((t, i) => ({ t, amp: 3.2, f: 27, d: 15, ang: i % 2 ? 0.25 : -0.2 })),
    { t: T_STRIKE, amp: 7, f: 23, d: 8.5, f2: 41, roll: 0.9 },                    // sharp and fast (Giant's is slow)
    { t: 2.3, amp: 1.6, f: 31, d: 9 },
  ],
  kick: [{ t: T_STRIKE, amp: 8, dir: 'down', f: 14, damp: 0.5 }, ...[0, 1, 2].map((i) => ({ t: T_STRIKE + 0.06 * (i + 1), amp: 2.5, dir: 'side', f: 18, damp: 0.6 }))],

  // ---------------------------------------------------------------- light: a court gone black, gold on the floor
  stage: {
    col: '#050401',
    dark: [[0, 0], [0.16, 0.86, 'out3'], [0.95, 0.93], [T_STILL, 0.93], [1.9, 0.96], [T_STRIKE, 0.62, HOLD], [2.4, 0.84, 'out3'], [3.1, 0.7], [3.54, 0, 'io']],
    pool: [[0, 50], [0.2, 26], [0.95, 16, 'io'], [TS[0], 40, HOLD], [T_STILL, 26, HOLD], [1.95, 13, 'io'], [T_STRIKE, 52, HOLD], [3.0, 38], [3.54, 80]],
    bars: [[0, 0], [0.16, 0.12, 'out5'], [3.2, 0.12], [3.54, 0, 'io']],
    rimCol: P.core, rim: [[0, 0], [0.3, 0.5], [0.95, 0.9], [T_STILL, 0.7], [T_STRIKE, 1, HOLD], [3.2, 0.6], [3.54, 0]],
    floorCol: P.mid, floor: [[0, 0], [0.3, 0.14], [0.95, 0.26], [TS[0], 0.16, HOLD], [T_STILL, 0.1], [T_STRIKE, 0.85, HOLD], [2.6, 0.4], [3.3, 0.25], [3.6, 0]],
    floorR: [[0, 2.5], [T_STRIKE - 0.01, 2.2], [T_STRIKE, 7, HOLD], [3.6, 4]],
    vignCol: '#000000', vign: [[0, 0], [0.2, 0.7], [3.1, 0.7], [3.54, 0]],
  },
  aura: {
    k: [[0.3, 0], [0.95, 0.75, 'in'], [TS[0], 0.5, HOLD], [T_STILL, 0.22, HOLD], [T_STRIKE - 0.01, 0.16], [T_STRIKE, 1.4, HOLD], [2.6, 1.05, 'out'], [3.2, 0.85], [3.5, 0, 'io']],
    h: 15, amp: 1.3, speed: 2.3, side: 3, w: 2, cols: [P.core, P.core, P.hot, P.mid, P.deep, P.dark],
  },
  flash: [{ t: 0.1, d: 0.04, col: '#fff6c0', a: 0.6 }, ...TS.map((t) => ({ t, d: 0.03, col: '#fff3a0', a: 0.25 }))],
  impact: [],
  lines: [],

  cues: [
    { t: 0.0, sfx: 'live.flash.charge', v: 0.9 },
    { t: 0.1, sfx: 'live.flash.zip', v: 0.5, pitch: 1.5 },
    // the real body, left where it stood
    { t: TS[0], ghost: { col: P.hot, life: 0.5, alpha: 0.9, hold: 0.14 }, at: TS[0] - 0.02 }, { t: TS[0], sfx: 'live.flash.zip', v: 0.85 },
    { t: TS[1], ghost: { col: P.hot, life: 0.5, alpha: 0.9, hold: 0.14 }, at: TS[1] - 0.02 }, { t: TS[1], sfx: 'live.flash.zip', v: 0.9, pitch: 1.12 },
    { t: TS[2], ghost: { col: P.hot, life: 0.5, alpha: 0.9, hold: 0.14 }, at: TS[2] - 0.02 }, { t: TS[2], sfx: 'live.flash.zip', v: 0.95, pitch: 1.26 },
    { t: TS[3], ghost: { col: P.core, life: 0.6, alpha: 0.9, hold: 0.16 }, at: TS[3] - 0.02 }, { t: TS[3], sfx: 'live.flash.zip', v: 1, pitch: 0.84 },
    { t: T_STILL + 0.04, sfx: 'live.flash.hush', v: 0.8 },
    { t: T_STRIKE, sfx: 'live.flash.strike', v: 1 },
    { t: T_STRIKE + 0.3, sfx: 'live.flash.buzz', v: 0.7 },
    ...[0, 1, 2].map((i) => ({ t: T_STRIKE + 0.06 * (i + 1), ghost: { col: P.hot, tint: 0.8, life: 0.34, alpha: 0.85, hold: 0.06 }, at: TS[i] + 0.04 })),
    ...[0, 1, 2].map((i) => ({ t: T_STRIKE + 0.06 * (i + 1), sfx: 'live.flash.echo', v: 0.8 - i * 0.12, pitch: 1 + i * 0.15 })),
  ],

  // ---------------------------------------------------------------- effects
  fx: [
    // -- activation: one thin bolt finds him in the dark
    { t: 0.1, d: 0.16, pass: 'front', tag: 'lightning', fn: (g, lt, C) => g.bolt({ x0: C.x - C.m * 2.5, y0: C.y, z0: 34, ...((h) => ({ x1: h.x, y1: h.y, z1: h.z }))(C.joint ? C.joint('handS', J) : { x: C.hx, y: C.hy, z: 5.4 }), seed: C.seed + 1, regen: 0.04, disp: 0.1, depth: 5, branches: 2, w: lt < 0.06 ? 2 : 1, cols: BOLT, alpha: 1 - sat((lt - 0.06) / 0.1) }) },
    { t: 0.1, d: 0.3, pass: 'split', tag: 'sparks', fn: (g, lt, C) => g.parts({ x: C.hx, y: C.hy, z: [3, 5.5], lt, n: 14, seed: C.seed + 2, shape: 'streak', speed: [4, 14], up: [-2, 8], grav: 24, drag: 3, life: [0.12, 0.28], len: 0.035, cols: [P.core, P.hot, P.mid], core: P.core, glow: P.hot, split: true }) },

    // -- the coil (0.3 - 1.0): charge crawls in along the floor, sparks hop, the body crackles
    { t: 0.28, d: 0.7, pass: 'split', tag: 'energy', fn: (g, lt, C) => g.gather({ x: C.x, y: C.y, z: 0.25, lt, n: 22, seed: C.seed + 3, loop: 0.32, until: 0.42, dur: [0.18, 0.3], r: [4, 8], z0: [0.05, 0.3], swirl: 0.25, bothWays: true, pow: 2.4, len: 0.07, cols: [P.deep, P.mid, P.hot, P.core], core: P.core, glow: P.mid, split: true }) },
    { t: 0.3, d: 0.68, pass: 'split', tag: 'sparks', fn: (g, lt, C) => g.parts({ x: C.x, y: C.y, lt, n: 16, seed: C.seed + 4, shape: 'streak', radial: false, r: [0.5, 3.2], z: 0.05, speed: [0.5, 3], up: [3, 9], grav: 34, life: [0.16, 0.3], loop: 0.34, until: 0.5, len: 0.03, cols: [P.core, P.hot, P.mid], core: P.core, glow: P.hot, split: true }) },
    { t: 0.3, d: 0.68, pass: 'split', tag: 'lightning', fn: (g, lt, C) => g.arcs({ x: C.hx, y: C.hy, n: 2 + Math.round(3 * sat(lt / 0.6)), seed: C.seed + 5, r: 1.2, z0: 0.2, z1: 4, reach: 2, regen: 0.05, cols: BOLT, split: true }) },
    // (the floor under his planted hand takes a hairline of light)
    { t: 0.55, d: 0.45, pass: 'back', tag: 'ground', fn: (g, lt, C) => g.fracture({ x: C.x, y: C.y, lt, dur: 0.4, r: 2.4, n: 6, seed: C.seed + 6, cols: [P.core, P.hot, P.dark], life: 9, hot: 9, glow: true }) },

    // -- the three steps and the return
    ...step(0), ...step(1), ...step(2), ...step(3),
    // (in between he is a crackle: arcs on whichever body is the real one)
    { t: TS[0], d: T_STILL - TS[0], pass: 'front', tag: 'lightning', fn: (g, lt, C) => g.arcs({ x: C.hx, y: C.hy, n: 3, seed: C.seed + 7, r: 1.1, z0: 0.3, z1: 5, regen: 0.04, cols: BOLT }) },

    // -- the still beat (1.66 - 2.04): a few sparks hang in the air and drift down
    { t: T_STILL, d: 0.5, pass: 'split', tag: 'sparks', fn: (g, lt, C) => g.parts({ x: C.x, y: C.y, lt, n: 18, seed: C.seed + 8, shape: 'ember', radial: false, r: [0.6, 5.5], z: [1, 6], up: [-0.6, -0.1], turb: 0.12, life: [0.5, 0.9], size: 1, cols: [P.core, P.hot, P.mid, P.deep], glow: P.mid, split: true }) },
    { t: 1.84, d: 0.2, pass: 'front', tag: 'light', fn: (g, lt, C) => g.glint({ x: C.hx + C.m * 0.1, y: C.hy, z: 8.3, lt, dur: 0.2, r: 6, col: P.core, glow: P.hot }) },
    { t: 1.8, d: 0.24, pass: 'split', tag: 'energy', fn: (g, lt, C) => g.gather({ x: C.hx, y: C.hy, z: 8.2, lt, n: 16, seed: C.seed + 9, dur: [0.14, 0.22], stagger: 0.08, r: [2, 5], z0: [7, 12], pow: 2.6, cols: [P.mid, P.hot, P.core], core: P.core, glow: P.hot, split: true }) },

    // -- THE STRIKE (2.04): the sky comes down his arm and out through the floor
    { t: T_STRIKE, d: 0.42, pass: 'front', tag: 'lightning', fn: (g, lt, C) => {
      const a = 1 - sat((lt - 0.2) / 0.22), h = C.joint ? C.joint('handS', J) : { x: C.hx, y: C.hy, z: 8 };
      g.bolt({ x0: h.x + C.m * 1.5, y0: h.y, z0: 40, x1: h.x, y1: h.y, z1: h.z, seed: C.seed + 20, regen: 0.035, disp: 0.07, depth: 5, branches: 3, w: lt < 0.1 ? 2 : 1, cols: BOLT, alpha: a });
      g.bolt({ x0: h.x - C.m * 2.2, y0: h.y, z0: 38, x1: h.x, y1: h.y, z1: h.z, seed: C.seed + 21, regen: 0.045, disp: 0.1, depth: 5, branches: 2, w: 1, cols: BOLT, alpha: a * 0.9 });
      // down the arm and out of the planted soles
      const f = C.joint ? C.joint('footS', JS) : { x: C.x, y: C.y, z: 0 };
      if (lt < 0.2) g.bolt({ x0: h.x, y0: h.y, z0: h.z, x1: f.x, y1: f.y, z1: 0.1, seed: C.seed + 29, regen: 0.04, disp: 0.12, depth: 4, branches: 1, w: 1, cols: BOLT, alpha: 1 - sat((lt - 0.1) / 0.1) });
    } },
    // (then every place he stood, one after another, 60 ms apart: a bolt from the sky to the floor where his shape was)
    ...[1, 2, 3].map((i) => ({ t: T_STRIKE + 0.06 * i, d: 0.34, pass: 'front', tag: 'lightning', fn: (g, lt, C) => { const p = at(C, i); g.bolt({ x0: p.x - C.m * (i % 2 ? 1.6 : -1.3), y0: p.y, z0: 36, x1: p.x, y1: p.y, z1: 0.2, seed: C.seed + 90 + i, regen: 0.04, disp: 0.08, depth: 5, branches: 2, w: lt < 0.08 ? 2 : 1, cols: BOLT, alpha: 1 - sat((lt - 0.12) / 0.22) }); } })),
    ...[1, 2, 3].map((i) => ({ t: T_STRIKE + 0.06 * i, d: 0.3, pass: 'split', tag: 'waves', fn: (g, lt, C) => { const p = at(C, i); g.wave({ x: p.x, y: p.y, lt, dur: 0.26, r0: 0.3, r1: 2.6, w0: 2, cols: [P.core, P.hot, P.mid], kind: 'jagged', jag: 0.2, seed: C.seed + 95 + i, regen: 0.04, split: true }); } })),
    ...[1, 2, 3].map((i) => ({ t: T_STRIKE + 0.06 * i, d: 0.4, pass: 'split', tag: 'sparks', fn: (g, lt, C) => { const p = at(C, i); g.parts({ x: p.x, y: p.y, z: 0.2, lt, n: 14, seed: C.seed + 100 + i, shape: 'streak', speed: [3, 12], up: [6, 18], grav: 40, drag: 2, life: [0.18, 0.4], len: 0.035, cols: [P.core, P.hot, P.mid], core: P.core, split: true }); } })),
    { t: T_STRIKE, d: 0.5, pass: 'front', tag: 'light', fn: (g, lt, C) => { const k = 1 - sat(lt / 0.5), h = C.joint ? C.joint('handS', J) : { x: C.hx, y: C.hy, z: 4 }; g.glow(C.x, C.y, 0.4, 28 * (0.5 + 0.5 * k), P.hot, 0.45 * k, 0.8, 4); g.glow(h.x, h.y, h.z, 18 * k + 3, P.core, 0.9 * k, 1); } },
    // (the route he ran lights as one circuit: the burnt lines between every place, re-lit in order, with the current
    // crawling along them)
    { t: T_STRIKE + 0.04, d: 1.2, pass: 'back', tag: 'lightning', fn: (g, lt, C) => {
      const k = 1 - sat((lt - 0.4) / 0.8);
      for (let i = 0; i < 4; i++) {
        const a = at(C, i), b = at(C, i + 1), u = sat((lt - i * 0.03) / 0.06); if (u <= 0) continue;
        g.floorLine({ x0: a.x, y0: a.y, x1: b.x, y1: b.y, u, col: lt < 0.18 ? P.core : P.hot, w: lt < 0.18 ? 2 : 1, alpha: k, glow: P.hot });
        if (lt < 0.5) g.bolt({ x0: a.x, y0: a.y, z0: 0.08, x1: a.x + (b.x - a.x) * u, y1: a.y + (b.y - a.y) * u, z1: 0.08, seed: C.seed + 110 + i, regen: 0.05, disp: 0.1, depth: 4, branches: 1, w: 1, cols: BOLT, alpha: 1 - sat((lt - 0.25) / 0.25) });
      }
    } },
    { t: T_STRIKE, d: 3.6, pass: 'ground', tag: 'ground', fn: (g, lt, C) => g.fracture({ x: C.x, y: C.y, lt, dur: 0.14, r: 7.5, n: 11, seed: C.seed + 22, cols: [P.core, P.deep, '#120c02'], life: 3.5, hot: 0.5 }) },
    { t: T_STRIKE, d: 3.6, pass: 'ground', tag: 'ground', fn: (g, lt, C) => g.pool({ x: C.x, y: C.y, r: 1.9 * sat(lt / 0.08), col: '#120c02', alpha: 0.6 * (1 - sat((lt - 2.4) / 1.2)), dither: true }) },
    { t: T_STRIKE, d: 0.3, pass: 'split', tag: 'waves', fn: (g, lt, C) => g.wave({ x: C.x, y: C.y, lt, dur: 0.28, r0: 0.4, r1: 6, w0: 3, cols: [P.core, P.core, P.hot, P.mid], kind: 'jagged', jag: 0.2, seed: C.seed + 23, regen: 0.04, split: true, glow: P.hot, glowA: 0.4 }) },
    { t: T_STRIKE + 0.05, d: 0.4, pass: 'split', tag: 'waves', fn: (g, lt, C) => g.wave({ x: C.x, y: C.y, lt, dur: 0.38, r0: 0.5, r1: 13, w0: 1, cols: [P.hot, P.mid, P.deep], split: true }) },
    // (the fountain: fast, high, fine)
    { t: T_STRIKE, d: 0.75, pass: 'split', tag: 'sparks', fn: (g, lt, C) => g.parts({ x: C.x, y: C.y, z: 0.2, lt, n: 40, seed: C.seed + 24, shape: 'streak', speed: [3, 20], up: [10, 34], grav: 46, drag: 1.6, life: [0.25, 0.7], len: 0.04, size: [1, 2], cols: [P.core, P.core, P.hot, P.mid, P.deep], core: P.core, glow: P.hot, glowK: 0.7, rest: 0.25, split: true }) },
    { t: T_STRIKE, d: 0.5, pass: 'split', tag: 'sparks', fn: (g, lt, C) => g.parts({ x: C.x, y: C.y, z: 0.1, lt, n: 30, seed: C.seed + 25, shape: 'streak', speed: [14, 34], up: [0, 3], grav: 10, drag: 4, ysq: 0.62, life: [0.15, 0.4], len: 0.03, cols: [P.core, P.hot, P.mid], core: P.core, split: true }) },
    { t: T_STRIKE + 0.02, d: 1.1, pass: 'split', tag: 'dust', fn: (g, lt, C) => g.dust({ x: C.x, y: C.y, lt, n: 12, seed: C.seed + 26, r0: [0.5, 1.2], r1: [3, 6], life: [0.5, 1.0], size: [2, 5], cols: SMOKE, alpha: 0.6, rise: 1.6, split: true }) },

    // -- after: he hums. Arcs to the floor, embers, the scorch cooling
    { t: T_STRIKE + 0.12, d: 1.3, pass: 'split', tag: 'lightning', fn: (g, lt, C) => g.arcs({ x: C.hx, y: C.hy, n: 4, seed: C.seed + 27, r: 1.5, z0: 0.1, z1: 6, reach: 4, regen: 0.05, cols: BOLT, split: true, alpha: 1 - sat((lt - 0.9) / 0.4) }) },
    { t: 2.3, d: 1.2, pass: 'back', tag: 'lightning', fn: (g, lt, C) => {
      const q = Math.floor(lt / 0.16), u = (lt - q * 0.16) / 0.16; if (u > 0.45 || q % 3 === 2) return;
      const ang = ((q * 2.4) % TAU), L = 3 + (q % 3) * 1.4;
      g.bolt({ x0: C.hx, y0: C.hy, z0: 3.5, x1: C.x + Math.cos(ang) * L, y1: C.y + Math.sin(ang) * L * 0.6, z1: 0, seed: C.seed + 40 + q, regen: 0.04, disp: 0.2, depth: 4, branches: 1, cols: BOLT, alpha: 1 - u });
    } },
    { t: 2.1, d: 2.6, pass: 'split', tag: 'sparks', fn: (g, lt, C) => g.parts({ x: C.x, y: C.y, lt, n: 18, seed: C.seed + 28, shape: 'ember', radial: false, r: [0.3, 5], z: [0, 0.6], up: [1.5, 5], turb: 0.2, life: [0.4, 0.9], loop: 0.7, until: 1.6, size: 1, cols: [P.core, P.hot, P.mid, P.deep], glow: P.mid, split: true }) },
  ],
  sounds: {
    // a dry crack from somewhere else on the court: no low end, a short bright tick and a fizz
    'live.flash.echo': (s) => { s.noise(0.04, { type: 'highpass', f0: 3200, gain: 0.32, attack: 0.0005 }); s.noise(0.16, { type: 'bandpass', f0: 5200, f1: 2600, q: 3, gain: 0.08, attack: 0.002, at: 0.02 }); s.osc('square', 1900, 700, 0.03, { gain: 0.04 }); return 0.2; },
  },
};
void lerp; void ev;
