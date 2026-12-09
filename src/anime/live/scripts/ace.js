// live/scripts/ace.js - ACE's Awakening, "Best of the Best", with the real player.
// The idea: SWAGGER. He drops into a handle, rocks side to side through four fast crosses that tighten up (each change of
// direction is a hard snap that leaves his real blue shape standing where he was, a slash along the floor and a spray
// from the shoe), then he stops dead, weight back, almost upright, and lets you look at him. Then one explosive low step
// out and back and the floor answers with a jagged ring. The aura stays ragged after: fast, tall, uneven.
// Reference (docs/research/cine-vfx-breakdown.md s.6, observed): blue lightning crawling up legs then body, black ink
// shards at the feet, a blue flame sheet that rises, blue-white on a dark navy court. Adapted: the crossover rhythm, the
// afterimages and the hesitation are ours (the directive). No face, no eyes.
// (q14) The six phases (3.2 s = awakening.hold):
//   ESTABLISHMENT 0 - 0.45   wide on him and his man ('pair:defender', z 0.8): lightning crawls up his real legs as he
//                            drops into the handle, the charge slides in along the floor
//   ANTICIPATION  0.45 - 1.3 the four crosses: the hips lead each one, the ball changes hands every time (ballSide), the
//                            push foot is planted and sprays sparks from the real shoe
//   ESCALATION    1.3 - 1.8  the hold: upright, still, a dashed ring closing in
//   CLIMAX        1.8        THE STEP: one lunge along a lightning RAIL burnt into the floor (two parallel rails, cross
//                            ties), a chain of his blue afterimages strung along the path, speed lines running PARALLEL
//                            to the step (not radial), and a sheet of blue flame rising from the planted foot. No flat
//                            silhouette frame and no radial lines.
//   AFTERMATH     2.1 - 2.9  the title; arcs find the floor; the camera opens on him and his man again
//   RETURN        2.9 - 3.2  home
import { TAU, ev, sat, lerp } from '../kit.js';

const P = { core: '#f2ffff', hot: '#8fdcff', mid: '#2f86ff', deep: '#1b3fc0', dark: '#071030', ink: '#03061a', bright: '#8fdcff' };
const BOLT = [P.core, P.hot, P.mid];
const SMOKE = ['#b9d4f0', '#4a5f86', '#1a2238'];
const XT = [0.62, 0.84, 1.02, 1.16];                 // the four crosses, tightening
const SG = [-1, 1, -1, 1];                           // the side he goes TO on each (+1 = strong side); he loaded to +1 first
const T_HOLD = 1.3, T_STEP = 1.8, T_BACK = 2.04, T_HOME = 2.5;
const DEST = [2.3, 0.5];                             // the step (feet, stage): toward the side he faced, toward the camera
const HOLD = 'hold';
const J = {};
const jnt = (C, n, o) => (C.joint ? C.joint(n, o) : (o.x = C.hx, o.y = C.hy, o.z = 0.2, o));

// a track that jumps to `v` at each cross: it holds the last value until just before the cross, then snaps over 0.1 s
const steps = (v0, vload, tLoad, f) => {
  const k = [[0, v0], [tLoad, vload, 'out3']];
  let prev = vload;
  XT.forEach((t, i) => { const v = f(SG[i], i); k.push([t - 0.01, prev], [t + 0.1, v, 'snap']); prev = v; });
  return k;
};
const num = (a) => (s) => a * s;
// a hand pair: the side he goes to has the dribbling hand out and low (nearly to the floor), the other is pulled in
const LOW = (s) => [0.55, 1.4, -2.9], IN = () => [0.15, 0.3, -1.55];
const handS = (s) => (s > 0 ? LOW(s) : IN());
const handW = (s) => (s < 0 ? LOW(s) : IN());

// the strong side is screen-left when he faces us (a right-hander's right): the foot on side `s` (+1 strong) in world feet, at the hero's feet
const foot = (C, s, d = 1.05) => ({ x: C.hx - C.s * s * d, y: C.hy });
const stepAt = (C) => ({ x: C.x + C.m * DEST[0], y: C.y + DEST[1] });

// one cross's effects
const cross = (i) => {
  const t = XT[i], to = SG[i];
  return [
    // the slash along the floor, from where the weight was to where it is, and a thin second line behind it
    { t, d: 0.6, pass: 'back', tag: 'ground', fn: (g, lt, C) => { const a = foot(C, -to, 1.5), b = foot(C, to, 1.7), k = 1 - sat((lt - 0.12) / 0.45); g.floorLine({ x0: a.x, y0: a.y + 0.25, x1: b.x, y1: b.y + 0.25, u: sat(lt / 0.05), col: lt < 0.1 ? P.core : P.hot, w: lt < 0.12 ? 3 : 2, alpha: k, glow: P.mid }); if (lt > 0.03) g.floorLine({ x0: a.x * 0.85 + b.x * 0.15, y0: a.y + 0.7, x1: b.x, y1: b.y + 0.7, u: sat((lt - 0.03) / 0.06), col: P.mid, w: 1, alpha: k * 0.8 }); } },
    // a low snap of lightning along the floor with it
    { t, d: 0.16, pass: 'front', tag: 'lightning', fn: (g, lt, C) => { const a = foot(C, -to, 1.3), b = foot(C, to, 1.5); g.bolt({ x0: a.x, y0: a.y + 0.2, z0: 0.25, x1: b.x, y1: b.y + 0.2, z1: 0.25, seed: C.seed + 50 + i, regen: 0.04, disp: 0.12, depth: 4, branches: 1, w: 1, cols: BOLT, alpha: 1 - sat((lt - 0.07) / 0.09) }); } },
    // sparks kicked up off the shoe it pushed from: a short spray the way he came from
    { t, d: 0.4, pass: 'split', tag: 'sparks', fn: (g, lt, C) => { const f = jnt(C, to > 0 ? 'footW' : 'footS', J); g.parts({ x: f.x, y: f.y, z: [0.1, 0.5], lt, n: 15, seed: C.seed + 60 + i, shape: 'streak', dir: to > 0 ? Math.PI : 0, spread: 0.8, speed: [6, 17], up: [1, 8], grav: 38, drag: 3, life: [0.12, 0.32], len: 0.04, size: [1, 2], cols: [P.core, P.hot, P.mid, P.deep], core: P.core, glow: P.hot, split: true }); } },
    // a small ragged ring where it lands
    { t, d: 0.26, pass: 'split', tag: 'waves', fn: (g, lt, C) => { const f = foot(C, to, 1.2); g.wave({ x: f.x, y: f.y, lt, dur: 0.22, r0: 0.3, r1: 2.6, w0: 2, cols: [P.core, P.hot, P.mid], kind: 'jagged', jag: 0.22, seed: C.seed + 70 + i, regen: 0.04, split: true, glow: P.mid, glowA: 0.3 }); } },
    // a short whip of light off the hand that is low (it is the dribbling one)
    { t: t + 0.02, d: 0.2, pass: 'split', tag: 'light', fn: (g, lt, C) => { const f = foot(C, to, 1.6), k = 1 - sat(lt / 0.2); g.glow(f.x, f.y, 0.6, 20 * k + 4, P.mid, 0.6 * k, 0.8, 3); } },
  ];
};

export default {
  id: 'ace', name: 'ace.bestOfTheBest', dur: 3.2, tail: 2.2, pal: P,
  title: { t: 2.3, d: 0.85, text: 'BEST OF THE BEST', scale: 2, y: 0.8, pal: ['#ffffff', P.hot], bar: P.mid },

  // ---------------------------------------------------------------- the body: a handle, a stop, a lunge, a swagger
  body: {
    face: [[0, 0.1], [0.5, 0.42, 'io'], [XT[1], 0.3, 'io'], [XT[3], 0.38], [T_HOLD + 0.1, -0.05, 'snap'], [T_STEP - 0.06, -0.05], [T_STEP + 0.08, 0.85, 'snap'], [T_BACK, 0.85], [T_HOME, 0.18, 'io'], [3.0, 0.1], [3.2, 0.1]],
    slide: [[0, [0, 0]], [T_STEP - 0.06, [0, 0]], [T_STEP + 0.1, DEST, 'snap'], [T_BACK, DEST], [T_HOME, [0, 0], 'io'], [3.2, [0, 0]]],
    // down into the stance (a hitch up first), a dip on every cross, then up and back, then the lunge, then loose
    crouch: [[0, 0.1], [0.14, 0.04, 'io'], [0.5, 0.72, 'out3'], [T_HOLD - 0.01, 0.7], [T_HOLD + 0.07, 0.18, 'snap'], [T_STEP - 0.06, 0.2], [T_STEP + 0.1, 1, 'snap'], [T_BACK + 0.05, 0.95], [T_HOME - 0.2, 0.42, 'back'], [3.0, 0.3], [3.2, 0.12]],
    lf: [[0, 0], [0.5, 0.22, 'out3'], [T_HOLD - 0.01, 0.24], [T_HOLD + 0.09, -0.24, 'snap'], [T_STEP - 0.06, -0.26], [T_STEP + 0.1, 0.7, 'snap'], [T_BACK + 0.05, 0.6], [T_HOME, 0.05, 'out3'], [3.2, 0]],
    lr: steps(0, 0.46, 0.46, num(0.55)).concat([[T_HOLD - 0.01, 0.4], [T_HOLD + 0.12, 0, 'snap'], [T_STEP + 0.1, 0.1], [T_HOME, 0, 'out3']]),
    twist: steps(0, -0.3, 0.46, num(-0.38)).concat([[T_HOLD - 0.01, -0.3], [T_HOLD + 0.12, 0, 'snap'], [T_STEP + 0.1, 0.35, 'snap'], [T_HOME, 0, 'out3']]),
    // the hips lead every cross (the shoulders follow), square in the hold, drive the lunge
    hip: steps(0, 0.3, 0.46, num(0.46)).concat([[T_HOLD - 0.01, 0.4], [T_HOLD + 0.12, 0, 'snap'], [T_STEP - 0.06, -0.12], [T_STEP + 0.08, 0.5, 'snap'], [T_HOME, 0, 'out3']]), hipFollow: 0.8,
    // the ball changes hands on every cross
    ballSide: steps(1, 1, 0.46, (sd) => sd).concat([[T_HOLD + 0.1, 1, 'io'], [3.2, 1]]),
    turn: [[0, 0], [0.5, 0.15], [XT[3] + 0.1, 0.1], [T_HOLD + 0.2, 0.5, 'out3'], [T_STEP - 0.04, 0.5], [T_STEP + 0.1, -0.2, 'snap'], [T_HOME, 0, 'io']],
    wide: [[0, 0], [0.5, 0.62, 'out3'], [XT[3] + 0.1, 0.55], [T_HOLD + 0.1, 0.14, 'snap'], [T_STEP - 0.06, 0.14], [T_STEP + 0.1, 0.78, 'snap'], [T_HOME, 0.3, 'out3'], [3.0, 0.25], [3.2, 0]],
    nod: [[0, 0.1], [0.5, 0.65, 'io'], [XT[3] + 0.1, 0.6], [T_HOLD + 0.1, -0.55, 'snap'], [T_STEP - 0.04, -0.5], [T_STEP + 0.1, 0.75, 'snap'], [T_HOME, 0.05, 'out3'], [3.2, 0.1]],
    jit: [[0.3, 0], [0.5, 0.025], [XT[3], 0.03], [T_HOLD, 0], [T_STEP - 0.04, 0.018, HOLD], [T_STEP + 0.1, 0.07, HOLD], [T_HOME, 0.012], [3.0, 0.01], [3.2, 0]],
    // weight shifts have small counter-motions on top (the bob of each cross, a slow roll of the shoulders in the hold, a swagger at the end)
    fn: (Pm, p, T) => {
      for (let i = 0; i < XT.length; i++) { const d = T - XT[i]; if (d >= 0 && d < 0.3) { const e = Math.exp(-d * 13); Pm.crouch += 0.1 * e; Pm.drop = (Pm.drop || 0) + 0.04 * e; } }
      const hk = sat((T - T_HOLD - 0.1) / 0.1) * (1 - sat((T - T_STEP + 0.12) / 0.06));
      Pm.lr += Math.sin((T - T_HOLD) * 5.2) * 0.05 * hk; Pm.twist += Math.cos((T - T_HOLD) * 4.1) * 0.05 * hk;
      const sw = sat((T - T_HOME) / 0.25) * (1 - sat((T - 3.0) / 0.2)); Pm.lr += Math.sin((T - T_HOME) * 4.4) * 0.09 * sw;
    },
    // the dribbling hand low and out on the side he goes to, the other pulled in; mid-hold they hang loose; lunge: a drag back and a throw
    hS: (() => { const out = [[0, [0.2, 0.5, -1.9]], [0.3, [0.4, 0.9, -2.2], 'out3'], [0.46, handS(1), 'out3']]; let prev = handS(1);
      XT.forEach((t, i) => { const v = handS(SG[i]); out.push([t - 0.01, prev], [t + 0.1, v, 'snap']); prev = v; });
      out.push([T_HOLD - 0.01, prev], [T_HOLD + 0.1, [0.25, 0.65, -1.6], 'snap'], [T_STEP - 0.06, [0.2, 0.7, -1.7]], [T_STEP + 0.1, [1.05, 0.9, -1.2], 'snap'], [T_BACK + 0.1, [0.9, 1.1, -1.0]], [T_HOME, [0.3, 1.25, -1.0], 'out3'], [3.0, [0.3, 1.1, -1.2]], [3.2, [0.2, 0.5, -1.9]]); return out; })(),
    hW: (() => { const out = [[0, [0.2, 0.5, -1.9]], [0.3, [0.2, 0.4, -1.7], 'out3'], [0.46, handW(1), 'out3']]; let prev = handW(1);
      XT.forEach((t, i) => { const v = handW(SG[i]); out.push([t - 0.01, prev], [t + 0.1, v, 'snap']); prev = v; });
      out.push([T_HOLD - 0.01, prev], [T_HOLD + 0.1, [0.2, 0.7, -1.7], 'snap'], [T_STEP - 0.06, [0.15, 0.75, -1.75]], [T_STEP + 0.1, [-0.5, 1.5, -0.5], 'snap'], [T_BACK + 0.1, [-0.4, 1.4, -0.6]], [T_HOME, [0.3, 1.0, -1.4], 'out3'], [3.0, [0.3, 0.9, -1.5]], [3.2, [0.2, 0.5, -1.9]]); return out; })(),
    pS: [[0, 1]], pW: [[0, 1]],
    // the weight foot goes wide on the side he is going to, the other foot is light; narrow and square in the hold
    fS: (() => { const out = [[0, [0.05, 0.5, 0]], [0.4, [0.05, 0.75, 0], 'out3'], [0.46, [0.05, 0.95, 0]]]; let prev = [0.05, 0.95, 0];
      XT.forEach((t, i) => { const v = SG[i] > 0 ? [0.05, 0.98, 0] : [0.15, 0.3, 0.22]; out.push([t - 0.01, prev], [t + 0.1, v, 'snap']); prev = v; });
      out.push([T_HOLD - 0.01, prev], [T_HOLD + 0.1, [0.05, 0.5, 0], 'snap'], [T_STEP - 0.06, [0.05, 0.5, 0]], [T_STEP + 0.1, [1.1, 0.65, 0], 'snap'], [T_HOME, [0.35, 0.85, 0], 'io'], [3.0, [0.2, 0.7, 0]], [3.2, [0.05, 0.5, 0]]); return out; })(),
    fW: (() => { const out = [[0, [-0.05, 0.5, 0]], [0.4, [-0.05, 0.75, 0], 'out3'], [0.46, [0.15, 0.3, 0.22]]]; let prev = [0.15, 0.3, 0.22];
      XT.forEach((t, i) => { const v = SG[i] < 0 ? [-0.05, 0.98, 0] : [0.15, 0.3, 0.22]; out.push([t - 0.01, prev], [t + 0.1, v, 'snap']); prev = v; });
      out.push([T_HOLD - 0.01, prev], [T_HOLD + 0.1, [-0.05, 0.5, 0], 'snap'], [T_STEP - 0.06, [-0.05, 0.5, 0]], [T_STEP + 0.1, [-0.7, 0.55, 0], 'snap'], [T_HOME, [-0.2, 0.8, 0], 'io'], [3.0, [-0.1, 0.7, 0]], [3.2, [-0.05, 0.5, 0]]); return out; })(),
    fSon: [[0, 0], [0.3, 1], [3.0, 1], [3.2, 0]], fWon: [[0, 0], [0.3, 1], [3.0, 1], [3.2, 0]],
  },

  // ---------------------------------------------------------------- the camera: handheld, then a snap in on the stop
  lens: {
    follow: 0.5,
    z: [[0, 1], [0.2, 0.8, 'crit'], [0.42, 0.82], [0.56, 1.5, 'push'], [XT[0], 1.52], [XT[3] + 0.1, 1.58, 'io'], [T_HOLD, 1.56], [T_HOLD + 0.1, 1.9, 'snap'], [T_STEP - 0.06, 1.95, 'io'], [T_STEP + 0.04, 1.62, 'snap'], [2.3, 1.4, 'out3'], [2.55, 1.15, 'crit'], [2.95, 1.12], [3.12, 1, 'io']],
    target: [[0, 'hero'], [0.2, 'pair:defender', 'crit'], [0.42, 'pair:defender'], [0.56, 'hero', 'snap'], [2.3, 'hero'], [2.55, 'pair:defender', 'crit'], [2.95, 'pair:defender'], [3.12, 'hero', 'io']],
    ox: [[0, 0], [0.42, 0], [0.56, 0.07, 'out3'], [XT[0], 0.07], [XT[0] + 0.1, -0.06, 'snap'], [XT[1] + 0.1, 0.08, 'snap'], [XT[2] + 0.1, -0.07, 'snap'], [XT[3] + 0.1, 0.06, 'snap'], [T_HOLD + 0.1, 0, 'io'], [T_STEP + 0.1, 0.1, 'snap'], [2.5, 0.03, 'io'], [3.12, 0]],
    oy: [[0, 0], [0.42, 0], [0.56, 0.05], [T_HOLD, 0.05], [T_HOLD + 0.1, 0.12, 'snap'], [T_STEP + 0.04, 0.17, 'snap'], [2.6, 0.06], [3.12, 0]],
    roll: [[0, 0], [0.42, 0], [0.56, 1.0, 'io'], [XT[0], 1.0], [XT[0] + 0.1, -1.8, 'snap'], [XT[1] + 0.1, 2.0, 'snap'], [XT[2] + 0.1, -2.1, 'snap'], [XT[3] + 0.1, 1.6, 'snap'], [T_HOLD + 0.15, 0, 'out3'], [T_STEP + 0.04, -2.2, 'snap'], [2.4, 0.5, 'out3'], [3.0, 0, 'io']],
    fz: [[0, 3.3], [T_HOLD, 3.0], [T_HOLD + 0.2, 3.9, 'io'], [T_STEP + 0.1, 3.0, 'snap'], [3.0, 3.3]],
  },
  // several small sharp ones (one per cross), a medium one on the lunge
  shake: [
    ...XT.map((t, i) => ({ t: t + 0.02, amp: 2.2 + i * 0.3, f: 26, d: 14, ang: i % 2 ? 0.15 : Math.PI - 0.15 })),
    { t: T_HOLD + 0.07, amp: 1.5, f: 19, d: 11 },
    { t: T_STEP + 0.04, amp: 6.5, f: 22, d: 8, f2: 37, roll: 0.8 },
    { t: T_HOME, amp: 1.5, f: 17, d: 10 },
  ],

  // ---------------------------------------------------------------- light: a dark navy court, blue-white energy
  stage: {
    col: '#02061a',
    dark: [[0, 0], [0.16, 0.45, 'out3'], [0.42, 0.5], [0.56, 0.86, 'io'], [T_HOLD, 0.9], [T_HOLD + 0.1, 0.94], [T_STEP - 0.04, 0.95], [T_STEP + 0.04, 0.6, HOLD], [2.3, 0.82, 'out3'], [3.0, 0.7], [3.12, 0, 'io']],
    pool: [[0, 52], [0.3, 30], [T_HOLD, 36], [T_HOLD + 0.1, 17, 'snap'], [T_STEP - 0.04, 15], [T_STEP + 0.04, 56, HOLD], [3.0, 38], [3.12, 80]],
    bars: [[0, 0], [0.16, 0.11, 'out5'], [3.0, 0.11], [3.12, 0, 'io']],
    rimCol: P.core, rim: [[0, 0], [0.4, 0.6], [T_HOLD, 0.8], [T_HOLD + 0.1, 1], [T_STEP + 0.04, 1, HOLD], [3.0, 0.5], [3.12, 0]],
    floorCol: P.mid, floor: [[0, 0], [0.4, 0.2], [XT[3], 0.28], [T_HOLD + 0.1, 0.14], [T_STEP + 0.04, 0.9, HOLD], [2.6, 0.4], [3.0, 0.25], [3.12, 0]],
    floorR: [[0, 2.5], [XT[3], 3.5], [T_STEP, 3], [T_STEP + 0.04, 7.5, HOLD], [3.12, 4]],
    vignCol: '#000208', vign: [[0, 0], [0.2, 0.35], [0.56, 0.72, 'io'], [3.0, 0.72], [3.12, 0]],
  },
  // ragged: fast, tall, uneven. Quiet while he waits, a roar from the lunge on
  aura: {
    k: [[0.3, 0], [0.7, 0.45, 'in'], [XT[3], 0.7], [T_HOLD, 0.6], [T_HOLD + 0.1, 0.18, 'snap'], [T_STEP - 0.04, 0.22], [T_STEP + 0.04, 1.5, HOLD], [2.4, 1.2, 'out'], [3.0, 0.95], [3.12, 0, 'io']],
    h: 30, amp: 5, speed: 3.4, side: 3, w: 2, alpha: 0.95, cols: [P.hot, P.hot, P.mid, P.mid, P.deep, P.dark],
  },
  // (no flat silhouette frame and no radial lines: the step is the rail, the afterimage chain and the flame sheet)
  flash: [{ t: T_STEP + 0.04, d: 0.03, col: '#e8f8ff', a: 0.4 }],
  lines: [],
  kick: [{ t: T_STEP + 0.04, amp: 7, dir: 'side', f: 14, damp: 0.72, roll: -1.0 }],
  plant: { sfx: 'live.ace.plant', v: 0.5, fx: [{ d: 0.3, pass: 'ground', tag: 'ground', fn: (g, lt, C, it) => g.ring({ x: it.x, y: it.y, r: 0.3 + 1.4 * sat(lt / 0.12), w: 1, col: P.hot, alpha: 1 - sat((lt - 0.08) / 0.2), kind: 'jagged', jag: 0.25, seed: C.seed + 80 + it.plant.i }) }] },

  cues: [
    { t: 0.0, sfx: 'live.ace.charge', v: 0.85 },
    ...XT.flatMap((t, i) => [
      { t, ghost: { col: P.mid, tint: 0.55, life: 0.5, alpha: 0.85, hold: 0.07 }, at: t - 0.03 },
      { t, sfx: 'live.ace.cross', v: 0.8 + i * 0.07, pitch: [0.9, 1.08, 0.98, 1.2][i] },
    ]),
    { t: T_HOLD + 0.04, sfx: 'live.ace.hush', v: 0.8 },
    { t: T_STEP - 0.02, ghost: { col: P.mid, tint: 0.6, life: 0.55, alpha: 0.85, hold: 0.08 }, at: T_STEP - 0.04 },
    ...[0.25, 0.5, 0.75].map((f, i) => ({ t: T_STEP + 0.04 + i * 0.015, ghost: { col: i === 2 ? P.hot : P.mid, tint: 0.6, life: 0.42 - i * 0.04, alpha: 0.85, hold: 0.1, dx: DEST[0] * f, dy: DEST[1] * f }, at: T_STEP - 0.04 })),
    { t: T_STEP + 0.02, sfx: 'live.ace.step', v: 1 },
    { t: T_HOME - 0.05, sfx: 'live.ace.cross', v: 0.55, pitch: 0.8 },
    { t: 2.4, sfx: 'live.ace.after', v: 0.75 },
  ],

  // ---------------------------------------------------------------- effects
  fx: [
    // -- the drop (0.1 - 0.6): lightning crawls up the legs, then the body; charge slides in along the floor
    { t: 0.1, d: 0.55, pass: 'split', tag: 'lightning', fn: (g, lt, C) => g.arcs({ x: C.hx, y: C.hy, n: 4, seed: C.seed + 1, r: 1.0, z0: 0.1, z1: 1.2 + 4.8 * sat(lt / 0.45), reach: 1.5, regen: 0.05, cols: BOLT, split: true }) },
    { t: 0.12, d: 0.5, pass: 'split', tag: 'energy', fn: (g, lt, C) => g.gather({ x: C.x, y: C.y, z: 0.4, lt, n: 22, seed: C.seed + 2, loop: 0.3, until: 0.3, dur: [0.14, 0.26], r: [4, 7.5], z0: [0.05, 0.5], swirl: 0.3, bothWays: true, pow: 2.3, len: 0.07, cols: [P.deep, P.mid, P.hot, P.core], core: P.core, glow: P.mid, split: true }) },
    { t: 0.3, d: 0.3, pass: 'split', tag: 'waves', fn: (g, lt, C) => g.wave({ x: C.x, y: C.y, lt, dur: 0.28, r0: 5, r1: 1, ease: 'in3', w0: 1, w1: 3, cols: [P.deep, P.mid, P.hot], split: true, glow: P.mid }) },
    // (ink: black shards thrown off the floor as he sets his feet)
    { t: 0.4, d: 0.9, pass: 'split', tag: 'debris', fn: (g, lt, C) => g.parts({ x: C.x, y: C.y, lt, n: 12, seed: C.seed + 3, shape: 'shard', r: [0.4, 1.8], z: 0.2, speed: [2, 8], up: [5, 13], grav: 40, rest: 0.25, life: [0.6, 1.0], cols: ['#0a1030', '#06092a', '#1b3fc0'], colMode: 'random', core: P.hot, size: [2, 4], spin: 8, shadow: true, split: true }) },

    // -- the four crosses
    ...cross(0), ...cross(1), ...cross(2), ...cross(3),
    // (in between: blue-white light crawls on the body and the sparks keep coming off the floor)
    { t: 0.5, d: T_HOLD - 0.5, pass: 'split', tag: 'lightning', fn: (g, lt, C) => g.arcs({ x: C.hx, y: C.hy, n: 3, seed: C.seed + 4, r: 1.5, z0: 0.3, z1: 5.4, regen: 0.06, chance: 0.6, cols: BOLT, split: true }) },

    // -- the hold (1.3 - 1.8): nothing moves but him. A thin dashed ring closes in on the floor; light dust falls
    { t: T_HOLD + 0.1, d: T_STEP - T_HOLD - 0.1, pass: 'split', tag: 'waves', fn: (g, lt, C) => g.ring({ x: C.hx, y: C.hy, r: lerp(4.2, 1.9, Math.pow(sat(lt / 0.4), 1.5)), w: 1, col: P.hot, alpha: 0.8 * sat(lt / 0.12), kind: 'dash', n: 24, frac: 0.55, rot: lt * 1.1, split: true }) },
    { t: T_HOLD + 0.08, d: 0.5, pass: 'split', tag: 'sparks', fn: (g, lt, C) => g.parts({ x: C.hx, y: C.hy, lt, n: 16, seed: C.seed + 5, shape: 'vline', radial: false, r: [0.6, 4], z: [2, 7], up: [-1.4, -0.4], turb: 0.1, life: [0.35, 0.6], len: 3, size: 1, cols: [P.core, P.hot, P.mid, P.deep], glow: P.deep, glowK: 0.6, split: true }) },
    { t: 1.52, d: 0.3, pass: 'split', tag: 'energy', fn: (g, lt, C) => g.gather({ x: C.hx, y: C.hy, z: 0.5, lt, n: 18, seed: C.seed + 6, dur: [0.14, 0.24], stagger: 0.1, r: [2, 4.5], z0: [0.05, 0.6], pow: 2.6, len: 0.06, cols: [P.mid, P.hot, P.core], core: P.core, glow: P.hot, split: true }) },
    { t: T_HOLD + 0.04, d: 0.28, pass: 'front', tag: 'light', fn: (g, lt, C) => g.glint({ x: C.hx - C.s * 0.9, y: C.hy, z: 4.5, lt, dur: 0.28, r: 5, col: P.core, glow: P.hot }) },

    // -- THE STEP (1.8): out low and back
    // the rail: two parallel lines burnt into the floor along the step, cross ties between them, held and cooling
    { t: T_STEP + 0.04, d: 1.1, pass: 'ground', tag: 'ground', fn: (g, lt, C) => {
      const a = { x: C.x - C.m * 1.2, y: C.y }, b = stepAt(C), dx = b.x - a.x, dy = b.y - a.y, L = Math.hypot(dx, dy) || 1, nx = -dy / L * 0.45, ny = dx / L * 0.45 * 0.62, u = sat(lt / 0.06), k = 1 - sat((lt - 0.55) / 0.5), hot = lt < 0.14;
      const ex = b.x + (dx / L) * 1.5, ey = b.y + (dy / L) * 1.5;
      for (const s of [-1, 1]) g.floorLine({ x0: a.x + nx * s, y0: a.y + ny * s, x1: ex + nx * s, y1: ey + ny * s, u, col: hot ? P.core : P.hot, w: hot ? 2 : 1, alpha: k, glow: P.mid });
      for (let i = 0; i <= 8; i++) { const f = i / 8; if (f > u) break; const x = lerp(a.x, ex, f), y = lerp(a.y, ey, f); g.lineW(x - nx * 1.4, y - ny * 1.4, 0, x + nx * 1.4, y + ny * 1.4, 0, i % 2 ? P.mid : P.deep, 1, k); }
    } },
    // speed lines PARALLEL to the step: long thin lines at body heights, running the way he went, a beat behind him
    { t: T_STEP + 0.03, d: 0.3, pass: 'front', tag: 'energy', fn: (g, lt, C) => {
      const a = { x: C.x - C.m * 2.5, y: C.y }, b = stepAt(C), dx = b.x - a.x, dy = b.y - a.y, k = 1 - sat((lt - 0.12) / 0.18);
      for (let i = 0; i < 9; i++) { const z = 0.6 + i * 0.75, o = ((i * 37) % 9 - 4) * 0.12, h0 = sat(lt / 0.08) * (0.55 + (i % 3) * 0.15), h1 = sat((lt - 0.04) / 0.2) * 0.5; if (h0 <= h1) continue; g.lineW(a.x + dx * h1, a.y + dy * h1 + o, z, a.x + dx * h0 + dx * 0.4, a.y + dy * h0 + o, z, i % 3 ? P.hot : P.core, 1, k); }
    } },
    // the flame sheet: a wall of blue flame rising across the step at the planted foot
    { t: T_STEP + 0.06, d: 0.8, pass: 'split', tag: 'aura', fn: (g, lt, C) => {
      const b = stepAt(C), k = 1 - sat((lt - 0.3) / 0.5), h = 5.5 * (1 - Math.pow(1 - sat(lt / 0.14), 3)) * k + 0.3;
      for (let i = 0; i < 5; i++) { const o = (i - 2) * 0.55; g.flames({ x: b.x + C.m * 0.6, y: b.y + o * 0.62, r: 0.28, n: 3, h: h * (1 - Math.abs(i - 2) * 0.16), seed: C.seed + 90 + i, lt, cols: [P.core, P.hot, P.mid, P.deep], w: 2, amp: 1.2, speed: 2.4, k: 0.95 * k, split: true }); }
    } },
    { t: T_STEP + 0.04, d: 0.3, pass: 'front', tag: 'lightning', fn: (g, lt, C) => { const a = { x: C.x, y: C.y }, b = stepAt(C); g.bolt({ x0: a.x, y0: a.y, z0: 1.2, x1: b.x, y1: b.y, z1: 1.2, seed: C.seed + 20, regen: 0.035, disp: 0.1, depth: 5, branches: 3, w: lt < 0.1 ? 2 : 1, cols: BOLT, alpha: 1 - sat((lt - 0.09) / 0.12) }); } },
    { t: T_STEP + 0.08, d: 0.32, pass: 'split', tag: 'waves', fn: (g, lt, C) => { const b = stepAt(C); g.wave({ x: b.x, y: b.y, lt, dur: 0.3, r0: 0.4, r1: 4.2, w0: 2, cols: [P.core, P.hot, P.hot, P.mid], kind: 'jagged', jag: 0.2, seed: C.seed + 21, regen: 0.04, split: true, glow: P.hot, glowA: 0.4 }); } },
    { t: T_STEP + 0.04, d: 0.24, pass: 'split', tag: 'waves', fn: (g, lt, C) => g.wave({ x: C.x, y: C.y, lt, dur: 0.22, r0: 0.4, r1: 4, w0: 2, cols: [P.hot, P.mid, P.deep], kind: 'jagged', jag: 0.2, seed: C.seed + 22, regen: 0.04, split: true }) },
    { t: T_STEP + 0.08, d: 0.5, pass: 'back', tag: 'light', fn: (g, lt, C) => { const b = stepAt(C), k = 1 - sat(lt / 0.5); g.glow(b.x, b.y, 0.5, 46 * (0.5 + 0.5 * k), P.mid, 0.5 * k, 0.8, 4); g.glow(b.x, b.y, 0.3, 10 * k + 2, P.core, 0.6 * k, 0.6); } },
    // the floor takes it: cracks, a dithered scorch
    { t: T_STEP + 0.08, d: 3.0, pass: 'ground', tag: 'ground', fn: (g, lt, C) => { const b = stepAt(C); g.fracture({ x: b.x, y: b.y, lt, dur: 0.13, r: 6.5, n: 10, seed: C.seed + 23, cols: [P.core, P.mid, '#05081c'], life: 2.8, hot: 0.4 }); g.pool({ x: b.x, y: b.y, r: 1.7 * sat(lt / 0.08), col: '#05081c', alpha: 0.6 * (1 - sat((lt - 1.8) / 1.1)), dither: true }); } },
    // the spray: fast, high and fine, and a flat fan low out of the shoe
    { t: T_STEP + 0.08, d: 0.7, pass: 'split', tag: 'sparks', fn: (g, lt, C) => { const b = stepAt(C); g.parts({ x: b.x, y: b.y, z: 0.2, lt, n: 56, seed: C.seed + 24, shape: 'streak', speed: [3, 19], up: [9, 30], grav: 44, drag: 1.7, life: [0.25, 0.65], len: 0.04, size: [1, 2], cols: [P.core, P.core, P.hot, P.mid, P.deep], core: P.core, glow: P.hot, glowK: 0.7, rest: 0.25, split: true }); } },
    { t: T_STEP + 0.04, d: 0.45, pass: 'split', tag: 'sparks', fn: (g, lt, C) => g.parts({ x: C.x, y: C.y, z: 0.15, lt, n: 22, seed: C.seed + 25, shape: 'streak', dir: Math.PI, spread: 1.0, speed: [10, 28], up: [0, 4], grav: 14, drag: 4, ysq: 0.62, life: [0.14, 0.38], len: 0.03, cols: [P.core, P.hot, P.mid], core: P.core, split: true }) },
    { t: T_STEP + 0.1, d: 1.0, pass: 'split', tag: 'dust', fn: (g, lt, C) => { const b = stepAt(C); g.dust({ x: b.x, y: b.y, lt, n: 11, seed: C.seed + 26, r0: [0.5, 1.2], r1: [2.5, 5.5], life: [0.5, 1.0], size: [2, 5], cols: SMOKE, alpha: 0.6, rise: 1.5, split: true }); } },
    // (and the heavier stuff: dark chips thrown and landing)
    { t: T_STEP + 0.08, d: 1.4, pass: 'split', tag: 'debris', fn: (g, lt, C) => { const b = stepAt(C); g.parts({ x: b.x, y: b.y, lt, n: 20, seed: C.seed + 27, shape: 'chunk', r: [0.3, 1.8], z: 0.2, speed: [3, 13], up: [6, 18], grav: 46, rest: 0.25, life: [0.8, 1.3], cols: ['#10183c', '#0a1030', '#2a4a9a'], colMode: 'random', dark: '#03061a', core: P.hot, size: [1, 2.4], shadow: true, split: true }); } },
    // (the return: a small ring and a puff where he lands home)
    { t: T_HOME - 0.12, d: 0.4, pass: 'split', tag: 'waves', fn: (g, lt, C) => g.wave({ x: C.x, y: C.y, lt, dur: 0.38, r0: 0.4, r1: 5, w0: 2, cols: [P.hot, P.mid, P.deep], split: true }) },
    { t: T_HOME - 0.1, d: 0.7, pass: 'split', tag: 'dust', fn: (g, lt, C) => g.dust({ x: C.x, y: C.y, lt, n: 5, seed: C.seed + 28, r0: [0.3, 0.8], r1: [1.2, 2.6], life: [0.4, 0.7], size: [2, 3.5], cols: SMOKE, alpha: 0.5, rise: 0.8, split: true }) },

    // -- after (2.1 - 3.1): the aura roars; arcs find the floor; embers
    { t: T_STEP + 0.14, d: 1.2, pass: 'split', tag: 'lightning', fn: (g, lt, C) => g.arcs({ x: C.hx, y: C.hy, n: 4, seed: C.seed + 29, r: 1.5, z0: 0.1, z1: 6.5, reach: 4, regen: 0.05, cols: BOLT, split: true, alpha: 1 - sat((lt - 0.8) / 0.4) }) },
    { t: 2.2, d: 1.0, pass: 'back', tag: 'lightning', fn: (g, lt, C) => {
      const q = Math.floor(lt / 0.15), u = (lt - q * 0.15) / 0.15; if (u > 0.5 || q % 3 === 1) return;
      const s = q % 2 ? 1 : -1, ang = (q * 2.1) % TAU, L = 2.6 + (q % 3) * 1.2;
      g.bolt({ x0: C.hx, y0: C.hy, z0: 3.6, x1: C.hx + Math.cos(ang) * L, y1: C.hy + Math.abs(Math.sin(ang)) * L * 0.5 * s, z1: 0, seed: C.seed + 40 + q, regen: 0.04, disp: 0.22, depth: 4, branches: 1, cols: BOLT, alpha: 1 - u });
    } },
    { t: 2.0, d: 2.8, pass: 'split', tag: 'sparks', fn: (g, lt, C) => g.parts({ x: C.hx, y: C.hy, lt, n: 22, seed: C.seed + 30, shape: 'ember', radial: false, r: [0.3, 4], z: [0, 0.8], up: [2, 6], turb: 0.3, life: [0.5, 1.1], loop: 0.8, until: 1.4, size: [1, 2], cols: [P.core, P.hot, P.mid, P.deep], glow: P.mid, split: true }) },
  ],

  sounds: {
    // a shoe planted on the cross: a squeak and a tick of static
    'live.ace.plant': (s) => {
      s.sweep(2600, 4200, 0.05, { gain: 0.06, q: 8 });
      s.noise(0.01, { type: 'highpass', f0: 6000, gain: 0.12, attack: 0.0004 });
      return 0.07;
    },
    // anticipation: a rising whine and a low push, the court humming
    'live.ace.charge': (s) => {
      s.sweep(240, 2200, 0.55, { gain: 0.1, q: 3, attack: 0.4 });
      s.osc('sine', 62, 118, 0.55, { gain: 0.3, attack: 0.3 });
      s.osc('square', 220, 440, 0.5, { gain: 0.02, attack: 0.4, lp: 2400 });
      s.crackle(0.55, { rate: 70, gain: 0.12, f0: 4000 });
      return 0.6;
    },
    // accumulation: a shoe squeak, a ball slap and a snap of electricity (pitched per cross by the cue)
    'live.ace.cross': (s) => {
      s.noise(0.07, { type: 'bandpass', f0: 3600, f1: 1300, q: 2, gain: 0.34, attack: 0.002 });
      s.osc('sine', 150, 66, 0.12, { gain: 0.3, attack: 0.002 });
      s.osc('square', 1800, 520, 0.06, { gain: 0.05, lp: 3600 });
      s.crackle(0.12, { rate: 100, gain: 0.1, f0: 4400 });
      return 0.16;
    },
    // the stop: the air goes out of the room
    'live.ace.hush': (s) => {
      s.osc('sine', 96, 38, 0.4, { gain: 0.35, attack: 0.03 });
      s.sweep(3200, 280, 0.32, { gain: 0.06, q: 3 });
      return 0.45;
    },
    // climax: a transient, a body, a tail
    'live.ace.step': (s) => {
      s.noise(0.035, { type: 'highpass', f0: 2800, gain: 0.8, attack: 0.0005 });
      s.osc('sine', 120, 30, 0.8, { gain: 0.9, attack: 0.003 });
      s.osc('triangle', 270, 62, 0.26, { gain: 0.35, attack: 0.002 });
      s.osc('square', 2300, 240, 0.14, { gain: 0.09, lp: 4200 });
      s.crackle(0.7, { rate: 100, gain: 0.22, f0: 3600, at: 0.02 });
      s.noise(0.6, { type: 'lowpass', f0: 1900, f1: 200, gain: 0.3, attack: 0.005 });
      return 0.9;
    },
    // aftermath: electricity ticking, two high bell notes
    'live.ace.after': (s) => {
      s.crackle(0.9, { rate: 40, gain: 0.12, f0: 4600 });
      s.bell(1760, 0.8, { gain: 0.05, index: 1.1, at: 0.05 });
      s.bell(2349, 0.9, { gain: 0.035, index: 1.0, at: 0.14 });
      s.osc('sine', 62, 50, 0.6, { gain: 0.22, attack: 0.02 });
      return 1.1;
    },
  },
};
void TAU; void ev;
