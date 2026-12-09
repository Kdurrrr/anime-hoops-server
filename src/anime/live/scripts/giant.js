// live/scripts/giant.js - GIANT's Awakening, "Nothing Against Me", with the real player.
// The idea: WEIGHT. He sinks and the air is pressed down onto him (a held second of pressure: thin lines falling out of
// the dark onto his shoulders, gravel hopping on the floor), he lifts a knee, and puts his foot through the floor.
// Everything after the stomp is consequence: the floor gives in steps, a ring of slabs stands up and falls back, a wall
// of dust rolls out, and one crack runs across the court to the defender's feet and knocks the dust up round them.
// Reference (docs/research/cine-vfx-breakdown.md s.1, observed): a held dark pose, a low shot of the stride. Adapted:
// the stomp, the sinking floor and the debris are ours (the directive).
// (q14) The six phases (the worked example of docs/anime/live.md s.8):
//   ESTABLISHMENT 0 - 0.62    the camera pulls out to hold him and the rim he attacks ('pair:rim', z 0.78); the floor
//                             already creeps (cracks, gravel hopping on each heartbeat)
//   ANTICIPATION  0.62 - 1.1  a creeping push in; he widens his stance - a real foot plant with its own dust and thud
//   ESCALATION    1.1 - 2.07  THE PRESS: the floor drops a step under him, the air rains down on him in thin lines, the
//                             knee comes up (the hips lead, the shoulders follow) and the dust is sucked in under it
//   CLIMAX        2.07        THE FLOOR GIVES: two frames of black as the world drops, then the terraces sink, the slab
//                             ring stands, the dust wall rolls - all from the real foot's plant; one heavy downward kick.
//                             No flat-colour frame, no radial lines, no lightning.
//   AFTERMATH     2.4 - 3.4   the frame opens on 'pair:defender': the crack reaches him, the slabs land, grit rains back
//   RETURN        3.4 - 3.8   camera, light and body home
// (q14 review) The pink lightning no longer leads: the pink lives in the floor light, the lips of the cracks and his aura.
import { ev, sat, lerp, win, EASE } from '../kit.js';
import { stagePt } from './util.js';

const P = { core: '#fff0fa', hot: '#ff9ccb', pink: '#ff5a8c', mag: '#d0248c', mid: '#a03cf0', deep: '#5a1fb0', dark: '#1c0836', ink: '#12041e', bright: '#ff7ab0' };
const T_BLOOM = 1.1, T_LIFT = 1.55, T_STOMP = 2.07, T_SET = 0.86, T_REACH = 2.36;
const FACE = [[0, 0], [0.32, 0.42, 'io'], [3.8, 0.42]];
// where the foot lands: the real foot's plant (the runner dates and places it from the tracks), else the stage point
const sp = (C) => C.R.sp || (C.R.sp = C.plantAt?.(T_STOMP + 0.05, 'S') || stagePt(C.R, 0.9, 0.55, ev(FACE, T_STOMP, 0)));
const J = {}, SJ = {};                                                 // (scratch points for C.joint / C.subject)
const SMOKE = ['#c98ab0', '#553a66', '#24142f'];                     // dust in the dark, lit by the energy
const mat = (g, C) => C.R.mat || (C.R.mat = g.materialAt(C.x, C.y));
const fr = (a, b) => { const v = Math.sin(a * 12.9898 + b * 78.233) * 43758.5453; return v - Math.floor(v); };
// the defender's feet (where the crack ends), cached per run; a point across the court when there is nobody
const foeAt = (C) => {
  if (C.R.gf) return C.R.gf;
  const d = C.subject ? C.subject('defender', SJ) : null, p = sp(C), ok = d && Math.hypot(d.x - p.x, d.y - p.y) > 2.5;
  return (C.R.gf = ok ? { x: d.x, y: d.y } : { x: p.x - (C.m || 1) * 9, y: p.y + 1.2 });
};
// one crack racing across the floor from the stomp to the defender's feet: a jagged dark gash with a hot lip that
// cools, and short side branches
function crackTo(g, C, lt) {
  const p = sp(C), f = foeAt(C), u = 1 - Math.pow(1 - sat(lt / (T_REACH - T_STOMP)), 2), a = 1 - sat((lt - 2.4) / 0.9);
  if (u <= 0 || a <= 0) return;
  const L = Math.hypot(f.x - p.x, f.y - p.y) || 1, dx = (f.x - p.x) / L, dy = (f.y - p.y) / L, N = 16, hot = sat(1 - (lt - 0.35) / 0.7);
  let x0 = p.x + dx * 1.2, y0 = p.y + dy * 1.2;
  for (let i = 1; i <= N; i++) {
    const k = i / N; if (k > u) break;
    const j = i === N ? 0 : (fr(C.seed, i) - 0.5) * 0.9, x1 = p.x + dx * (1.2 + (L - 1.6) * k) - dy * j, y1 = p.y + dy * (1.2 + (L - 1.6) * k) + dx * j * 0.6;
    g.lineW(x0, y0 + 0.1, 0, x1, y1 + 0.1, 0, P.ink, k < 0.6 ? 3 : 2, a);
    g.lineW(x0, y0, 0, x1, y1, 0, hot > 0.5 ? P.hot : P.mag, 1, a * (0.3 + 0.7 * hot));
    if (i % 4 === 2) { const s = i % 8 === 2 ? 1 : -1; g.lineW(x1, y1, 0, x1 + (dx * 0.5 - dy * s) * 0.9, y1 + (dy * 0.5 + dx * s) * 0.55, 0, P.ink, 1, a); }
    x0 = x1; y0 = y1;
  }
}
// the floor giving in steps: three dark terraces, each a little smaller and later, a lit lip on each
function terraces(g, C, lt) {
  const p = sp(C), a = 1 - sat((lt - 3.4) / 1.2);
  if (a <= 0) return;
  [[5.6, 0.0, 0.36], [3.8, 0.05, 0.52], [2.3, 0.1, 0.7]].forEach(([r, t0, al]) => {
    const u = 1 - Math.pow(1 - sat((lt - t0) / 0.12), 3); if (u <= 0) return;
    g.pool({ x: p.x, y: p.y + 0.05 * (5.6 - r), r: r * u, col: P.ink, alpha: al * a });
    g.ring({ x: p.x, y: p.y + 0.05 * (5.6 - r), r: r * u, w: 1, col: lt < 0.45 ? P.hot : P.mag, alpha: a * (lt < 0.45 ? 0.85 : 0.45) });
  });
}

export default {
  id: 'giant', name: 'giant.awaken', dur: 3.8, tail: 5.4, pal: P,
  title: { t: 2.5, d: 1.05, text: 'NOTHING AGAINST ME', scale: 2, y: 0.8, pal: ['#ffffff', '#ff7ab0'], bar: '#ff5a8c' },

  // ---------------------------------------------------------------- the body
  body: {
    face: FACE,
    crouch: [[0, 0.1], [0.3, 0.25], [1.05, 0.8, 'io'], [1.18, 0.62, 'out3'], [T_LIFT, 0.5], [1.95, 0.12, 'io'], [2.03, 0.1], [2.09, 1, 'snap'], [2.3, 0.96], [2.72, 0.4, 'back'], [3.5, 0.38], [3.8, 0.15]],
    drop: [[0, 0], [1.05, 0], [1.13, 0.22, 'snap'], [1.4, 0.16], [T_LIFT, 0], [2.03, 0], [2.09, 0.6, 'snap'], [2.3, 0.52], [2.66, 0, 'out3']],
    wide: [[0, 0], [0.9, 0.36], [T_LIFT, 0.3], [1.95, 0.08], [2.09, 0.5, 'snap'], [3.5, 0.42], [3.8, 0]],
    lf: [[0, 0], [1.05, 0.32], [1.18, 0.2, 'out3'], [T_LIFT, 0.04], [1.95, -0.5, 'io'], [2.03, -0.52], [2.09, 0.6, 'snap'], [2.3, 0.52], [2.72, -0.14, 'back'], [3.8, 0]],
    lr: [[0, 0], [0.62, 0], [0.74, 0.1, 'io'], [T_SET, 0, 'out3'], [T_LIFT, 0], [1.95, -0.22, 'io'], [2.09, 0.12, 'snap'], [2.72, 0, 'out3']],
    // the hips lead the stomp (the shoulders take the same turn 0.07 s later, at half: hipFollow), then a little twist
    hip: [[0, 0], [T_LIFT, 0], [1.95, -0.32, 'io'], [2.09, 0.24, 'snap'], [2.72, 0, 'out3']], hipFollow: 0.5,
    twist: [[0, 0], [T_LIFT, 0], [1.95, -0.14, 'io'], [2.09, 0.1, 'snap'], [2.72, 0, 'out3']],
    // the head bows under the press (the weight is on his neck), comes up for the lift, goes down with the stomp
    nod: [[0, 0.3], [0.45, 0.95], [1.08, 1], [1.16, 1.15, 'snap'], [1.5, 0.9], [1.9, 0.08, 'io'], [2.09, 0.95, 'snap'], [2.36, 0.85], [2.68, 0, 'out3'], [3.8, 0.1]],
    jit: [[0.3, 0], [1.06, 0.05], [1.1, 0.07, 'hold'], [1.5, 0.04], [T_LIFT, 0, 'hold'], [2.08, 0], [2.1, 0.07, 'hold'], [2.36, 0.012], [3.5, 0.014], [3.8, 0]],
    // the hands: low and wide under the press (palms down, holding the air off), up with the knee, down with the stomp
    hS: [[0, [0.2, 0.5, -1.9]], [0.9, [0.15, 0.78, -1.6], 'io'], [T_BLOOM, [0.15, 0.82, -1.55]], [1.2, [0.45, 1.25, -1.45], 'out3'], [T_LIFT, [0.4, 1.3, -1.35]], [1.95, [0, 0.75, 2.3], 'io'], [2.03, [-0.12, 0.75, 2.35]], [2.09, [0.85, 1.05, -1.95], 'snap'], [2.3, [0.8, 1.1, -1.9]], [2.72, [0.25, 1.4, -0.8], 'back'], [3.5, [0.25, 1.32, -0.92]], [3.8, [0.2, 0.5, -1.9]]],
    hW: [[0, [0.2, 0.5, -1.9]], [0.9, [0.15, 0.78, -1.6], 'io'], [T_BLOOM, [0.15, 0.82, -1.55]], [1.2, [0.45, 1.25, -1.45], 'out3'], [T_LIFT, [0.4, 1.3, -1.35]], [1.95, [0.1, 0.8, 2.15], 'io'], [2.03, [0, 0.8, 2.2]], [2.09, [0.6, 1.25, -1.8], 'snap'], [2.3, [0.55, 1.3, -1.75]], [2.72, [0.25, 1.4, -0.8], 'back'], [3.5, [0.25, 1.32, -0.92]], [3.8, [0.2, 0.5, -1.9]]],
    pS: [[0, 1]], pW: [[0, 1]],
    fS: [[0, [0.05, 0.5, 0]], [0.9, [0.1, 0.82, 0], 'io'], [T_LIFT, [0.1, 0.8, 0]], [1.95, [0.5, 0.35, 2.4], 'io3'], [2.03, [0.48, 0.35, 2.55]], [2.09, [0.9, 0.55, 0], 'snap'], [3.5, [0.6, 0.8, 0], 'io'], [3.8, [0.05, 0.5, 0]]],
    // the weak foot steps out wide and comes down hard at T_SET (a foot plant: its dust and thud come from that foot)
    fW: [[0, [-0.05, 0.5, 0]], [0.62, [-0.05, 0.5, 0]], [0.76, [-0.08, 0.7, 0.55], 'out3'], [T_SET, [-0.1, 0.82, 0], 'in3'], [T_LIFT, [-0.1, 0.8, 0]], [1.95, [-0.35, 0.6, 0], 'io'], [3.5, [-0.3, 0.8, 0]], [3.8, [-0.05, 0.5, 0]]],
    fSon: [[0, 0], [0.3, 1], [3.5, 1], [3.8, 0]], fWon: [[0, 0], [0.3, 1], [3.5, 1], [3.8, 0]],
  },

  // ---------------------------------------------------------------- the camera
  lens: {
    // establishment: out to 0.78 (wider than play) on him and the rim; a creeping push (no overshoot) that accelerates
    // into the press; the stomp's punch-in; the aftermath opens on him and the defender; home by 3.76
    z: [[0, 1], [0.4, 0.78, 'crit'], [0.62, 0.8], [1.06, 1.7, 'push'], [1.12, 1.82, 'snap'], [1.5, 1.76], [1.95, 1.55, 'io'], [2.04, 1.52], [2.09, 2.0, 'snap'], [2.4, 1.6, 'crit'], [2.9, 1.2, 'io'], [3.3, 1.16], [3.76, 1, 'io']],
    target: [[0, 'hero'], [0.4, 'pair:rim', 'crit'], [0.62, 'pair:rim'], [1.0, 'hero', 'io'], [2.3, 'hero'], [2.62, 'pair:defender', 'crit'], [3.3, 'pair:defender'], [3.72, 'hero', 'io']],
    oy: [[0, 0], [0.62, 0], [1.0, 0.05], [1.12, 0.09, 'snap'], [1.95, 0.12, 'io'], [2.09, 0.14], [2.6, 0.06], [3.76, 0]],
    ox: [[0, 0], [0.62, 0], [1.06, -0.03], [2.09, 0.02], [2.4, 0], [3.76, 0]],
    roll: [[0, 0], [0.62, 0], [1.06, -1.3, 'io'], [1.95, 1.6, 'io'], [2.09, -2.4, 'snap'], [2.6, 0.7, 'out3'], [3.3, 0]],
    fz: [[0, 3.3], [1.12, 2.9, 'snap'], [1.95, 3.9], [2.09, 2.3, 'snap'], [2.9, 3.0], [3.76, 3.3]],
  },
  // only rumble here (low and slow, Giant's own); the hits are kicks
  shake: [
    { t: 0.42, amp: 0.6, f: 11, d: 9 }, { t: 0.68, amp: 0.9, f: 11, d: 9 },
    { t: T_BLOOM, amp: 1.6, f: 9, d: 6 },
    { t: T_STOMP + 0.02, amp: 3.4, f: 7.5, d: 4.5, f2: 15 },
    { t: T_REACH, amp: 1.2, f: 10, d: 8 },
  ],
  // one directional impulse each: the stance foot, the press (the floor drops a step), the stomp (down, heavy, a little
  // roll), the crack reaching the defender (toward him), the slabs landing
  kick: [{ t: T_SET, amp: 2.2, dir: 'down', f: 10 }, { t: T_BLOOM, amp: 4.5, dir: 'down', f: 8 }, { t: T_STOMP, amp: 10, dir: 'down', f: 6.5, damp: 0.45, roll: 1.4 }, { t: T_REACH, amp: 2.6, dir: 'foe', f: 9 }, { t: 2.5, amp: 2.4, dir: 'down', f: 9 }],

  // ---------------------------------------------------------------- light
  stage: {
    col: '#0a0316',
    // the press makes it heavier (darker, a smaller pool), not brighter; the stomp is two frames of black (the world
    // drops), then the floor light comes up from the hole
    dark: [[0, 0], [0.4, 0.32, 'out'], [0.62, 0.4], [0.9, 0.82, 'io'], [1.08, 0.88], [T_BLOOM, 0.93, 'hold'], [1.5, 0.9], [2.04, 0.92], [T_STOMP, 0.98, 'hold'], [2.11, 0.7, 'hold'], [2.5, 0.8, 'out3'], [2.9, 0.62], [3.3, 0.6], [3.72, 0, 'io']],
    pool: [[0, 60], [0.62, 70], [0.9, 34, 'io'], [1.05, 26, 'io'], [T_BLOOM, 18, 'hold'], [2.04, 22, 'io'], [T_STOMP, 8, 'hold'], [2.11, 46, 'hold'], [2.9, 60], [3.72, 80]],
    bars: [[0, 0], [0.25, 0.11, 'out3'], [T_BLOOM, 0.15, 'snap'], [2.05, 0.15], [T_STOMP, 0.11, 'snap'], [3.36, 0.11], [3.72, 0, 'io']],
    rimCol: P.hot, rim: [[0, 0], [0.6, 0.4], [1.08, 0.8], [1.5, 0.6], [2.04, 0.85], [2.4, 0.75], [3.4, 0.5], [3.72, 0]],
    floorCol: P.mag, floor: [[0, 0], [0.4, 0.2], [1.05, 0.35], [T_BLOOM, 0.6, 'hold'], [1.5, 0.3], [2.04, 0.25], [T_STOMP, 0, 'hold'], [2.11, 0.9, 'hold'], [2.6, 0.45], [3.4, 0.3], [3.8, 0]],
    floorR: [[0, 3], [T_BLOOM, 4.5, 'hold'], [2.04, 2.5], [2.11, 7, 'hold'], [3.8, 5]],
    vignCol: P.ink, vign: [[0, 0], [0.62, 0.4], [0.9, 0.8], [3.3, 0.8], [3.72, 0]],
  },
  // the aura (grown off his own outline, behind him): low and heavy, slow; it is pressed flat at the press and the
  // stomp, and stands up only after the floor has given
  aura: {
    k: [[0.3, 0], [1.05, 0.42, 'in'], [T_BLOOM, 0.3, 'hold'], [1.4, 0.55, 'out'], [T_LIFT, 0.7], [2.03, 0.9, 'io'], [T_STOMP, 0.2, 'hold'], [2.3, 0.8, 'out3'], [3.2, 0.7], [3.7, 0, 'io']],
    h: 15, amp: 1.4, speed: 0.55, side: 5, w: 4, cols: [P.hot, P.pink, P.mag, P.mid, P.deep, P.dark, P.ink],
  },
  flash: [],
  impact: [],
  lines: [],

  // every foot contact (dated and placed by the runner from the tracks): a thud and a ring of dust from THAT foot
  plant: {
    sfx: 'live.giant.pulse', v: 0.8, pitch: 0.8,
    fx: [
      { d: 1.1, pass: 'split', tag: 'dust', fn: (g, lt, C, it) => { const m = mat(g, C); g.dust({ x: it.x, y: it.y, lt, n: 8, seed: C.seed + 60 + it.plant.i, r0: [0.2, 0.5], r1: [1.6, 3], life: [0.5, 1], size: [2, 3], cols: m.dust || SMOKE, alpha: 0.5, rise: 0.4, split: true }); } },
      { d: 0.3, pass: 'split', tag: 'waves', fn: (g, lt, C, it) => g.wave({ x: it.x, y: it.y, lt, dur: 0.28, r0: 0.3, r1: 3.2, w0: 2, cols: [P.hot, P.mag, P.deep], split: true }) },
    ],
  },
  cues: [
    { t: 0.0, sfx: 'live.giant.thrum', v: 0.9 },
    { t: 0.42, sfx: 'live.giant.pulse', v: 0.5 }, { t: 0.68, sfx: 'live.giant.pulse', v: 0.65, pitch: 0.94 },
    { t: T_BLOOM, sfx: 'live.giant.press', v: 0.95 },
    { t: T_LIFT, sfx: 'live.giant.rise', v: 0.9 },
    { t: T_STOMP - 0.02, ghost: { col: P.mag, life: 0.3, alpha: 0.6, add: false }, at: 1.99 },
    { t: T_STOMP, sfx: 'live.giant.stomp', v: 1 },
    { t: T_REACH, sfx: 'live.giant.reach', v: 0.8 },
    { t: 2.46, sfx: 'live.giant.after', v: 0.8 },
  ],

  // ---------------------------------------------------------------- effects (each a pure function of its local time)
  fx: [
    // -- pressure (0.25 - 1.1): the floor creeps, gravel hops on every heartbeat, the air comes in low
    { t: 0.3, d: T_STOMP - 0.3, pass: 'back', tag: 'ground', fn: (g, lt, C) => g.fracture({ x: C.x, y: C.y, lt, dur: 0.85, r: 2.6, n: 7, seed: C.seed + 1, cols: [P.pink, P.mag, P.ink], life: 99, hot: -1, glow: lt > 0.5 }) },
    { t: 0.25, d: 0.9, pass: 'split', tag: 'dust', fn: (g, lt, C) => g.gather({ x: C.hx, y: C.hy, z: 0.4, lt, n: 18, seed: C.seed + 2, loop: 0.5, until: 0.5, dur: [0.3, 0.5], r: [4, 7.5], z0: [0, 1.2], swirl: 0.4, cols: [P.ink, P.dark, P.deep, P.mag], core: P.mag, size: 1, split: true, y0: C.hy }) },
    ...[0.42, 0.68, 0.92].map((t, i) => ({ t, d: 0.27, pass: 'split', tag: 'waves', fn: (g, lt, C) => g.wave({ x: C.x, y: C.y, lt, dur: 0.26, r0: 6.5 - i * 0.6, r1: 0.8, ease: 'in3', w0: 1, w1: 3, cols: [P.dark, P.deep, P.mag], split: true }) })),
    ...[0.42, 0.68, 0.92].map((t, i) => ({ t, d: 0.5, pass: 'split', tag: 'debris', fn: (g, lt, C) => { const m = mat(g, C); g.parts({ x: C.x, y: C.y, lt, n: 7 + i * 2, seed: C.seed + 30 + i, shape: 'chunk', r: [1, 4.5], radial: false, z: 0, up: [1.6 + i, 3.4 + i], grav: 30, rest: 0.2, life: 0.45, cols: m.frag, colMode: 'random', dark: m.depr[1], core: m.edge, size: [1, 2], shadow: true, fade: false, split: true }); } })),
    { t: 0.3, d: 0.82, pass: 'split', tag: 'dust', fn: (g, lt, C) => g.dust({ x: C.x, y: C.y, lt, n: 9, seed: C.seed + 4, r0: [3, 5], r1: [0.8, 1.6], life: [0.6, 0.85], stagger: 0.4, size: [2, 3], cols: SMOKE, alpha: 0.45, rise: 0.5, split: true }) },

    // -- THE PRESS (1.1): the floor drops a step under him (a dark disc with a lit lip, the dust skirt shoved out), the
    // air comes down on him in thin falling lines until the lift
    { t: T_BLOOM, d: T_STOMP - T_BLOOM, pass: 'ground', tag: 'ground', fn: (g, lt, C) => { const u = 1 - Math.pow(1 - sat(lt / 0.08), 3); g.pool({ x: C.x, y: C.y, r: 3.2 * u, col: P.ink, alpha: 0.5 }); g.ring({ x: C.x, y: C.y, r: 3.2 * u, w: 1, col: lt < 0.2 ? P.hot : P.mag, alpha: lt < 0.2 ? 0.9 : 0.5 }); } },
    { t: T_BLOOM, d: 0.36, pass: 'split', tag: 'waves', fn: (g, lt, C) => g.wave({ x: C.x, y: C.y, lt, dur: 0.34, r0: 1, r1: 6.5, w0: 2, cols: [P.hot, P.mag, P.deep], split: true }) },
    { t: T_BLOOM, d: 0.9, pass: 'split', tag: 'dust', fn: (g, lt, C) => { const m = mat(g, C); g.dust({ x: C.x, y: C.y, lt, n: 16, seed: C.seed + 5, r0: [0.6, 1.2], r1: [4, 6.5], life: [0.5, 0.85], size: [2, 4], cols: m.dust || SMOKE, alpha: 0.6, rise: 0.15, split: true }); } },
    { t: T_BLOOM, d: 1.0, pass: 'split', tag: 'debris', fn: (g, lt, C) => { const m = mat(g, C); g.parts({ x: C.x, y: C.y, lt, n: 14, seed: C.seed + 3, shape: 'chunk', r: [1.2, 4.6], z: [0, 0.3], speed: [0.5, 2], up: [3, 6], grav: 34, rest: 0.3, life: [0.6, 0.9], cols: m.frag, colMode: 'random', dark: m.depr[1], core: m.edge, size: [2, 3], shadow: true, split: true }); } },
    { t: T_BLOOM - 0.04, d: T_LIFT + 0.25 - T_BLOOM, pass: 'split', tag: 'energy', fn: (g, lt, C) => g.parts({ x: C.hx, y: C.hy, lt, n: 30, seed: C.seed + 6, shape: 'vline', radial: false, r: [0.3, 3.4], z: [9, 13], up: [-30, -22], grav: 0, life: [0.3, 0.45], loop: 0.34, until: T_LIFT - T_BLOOM, len: 8, cols: [P.deep, P.mag, P.pink], core: P.hot, alpha: 0.85, split: true }) },

    // -- the lift (1.55 - 2.07): the knee comes up and the dust is sucked in under it
    { t: T_LIFT, d: T_STOMP - T_LIFT, pass: 'split', tag: 'dust', fn: (g, lt, C) => { const k = C.joint ? C.joint('kneeS', J) : { x: C.hx, y: C.hy, z: 3.6 }; return g.gather({ x: k.x, y: k.y, z: Math.max(0.6, k.z - 1.6), lt, n: 26, seed: C.seed + 9, loop: 0.24, until: 0.3, dur: [0.16, 0.26], r: [5, 9.5], z0: [0, 1], swirl: 0.3, pow: 2.6, cols: [P.ink, P.dark, P.mag, P.hot], core: P.hot, size: 2, split: true }); } },
    { t: 1.72, d: 0.33, pass: 'split', tag: 'waves', fn: (g, lt, C) => g.wave({ x: C.x, y: C.y, lt, dur: 0.32, r0: 9, r1: 0.9, ease: 'in3', w0: 1, w1: 4, cols: [P.dark, P.deep, P.mag, P.hot], split: true }) },
    { t: T_LIFT, d: T_STOMP - T_LIFT, pass: 'split', tag: 'dust', fn: (g, lt, C) => g.dust({ x: C.x, y: C.y, lt, n: 12, seed: C.seed + 10, r0: [4, 7], r1: [0.6, 1.2], life: [0.35, 0.5], stagger: 0.12, size: [2, 4], cols: SMOKE, alpha: 0.5, rise: 0.3, split: true }) },

    // -- THE FLOOR GIVES (2.07)
    { t: T_STOMP, d: 6.5, pass: 'ground', tag: 'crater', fn: (g, lt, C) => { const p = sp(C); g.crater({ x: p.x, y: p.y, seed: C.seed + 11, tier: 'super', style: 'giant', who: C.who, age: lt, scale: 1.1 }); } },
    { t: T_STOMP, d: 4.6, pass: 'ground', tag: 'ground', fn: (g, lt, C) => terraces(g, C, lt) },
    { t: T_STOMP, d: 3.4, pass: 'ground', tag: 'ground', fn: (g, lt, C) => crackTo(g, C, lt) },
    { t: T_STOMP, d: 3.2, pass: 'back', tag: 'ground', fn: (g, lt, C) => { const p = sp(C); g.fracture({ x: p.x, y: p.y, lt, dur: 0.16, r: 9, n: 10, seed: C.seed + 12, cols: [P.hot, '#4a1636', P.ink], life: 3.1, hot: 0.12 }); } },
    { t: T_STOMP + 0.04, d: 0.5, pass: 'front', tag: 'light', fn: (g, lt, C) => { const p = sp(C), k = 1 - sat(lt / 0.5); g.glow(p.x, p.y, 0.4, 70 * (0.5 + 0.5 * k), P.mag, 0.7 * k, 0.6, 4); } },
    { t: T_STOMP + 0.04, d: 0.36, pass: 'split', tag: 'waves', fn: (g, lt, C) => { const p = sp(C); g.wave({ x: p.x, y: p.y, lt, dur: 0.34, r0: 0.5, r1: 10, w0: 4, cols: [P.hot, P.pink, P.mag, P.deep], kind: 'jagged', jag: 0.08, seed: C.seed + 13, split: true }); } },
    // the slab ring: big pieces of the floor stand up round the hole, tip and fall back
    { t: T_STOMP + 0.03, d: 2.2, pass: 'split', tag: 'debris', fn: (g, lt, C) => { const p = sp(C), m = mat(g, C); g.parts({ x: p.x, y: p.y, lt, n: 14, seed: C.seed + 14, shape: 'shard', r: [2.2, 3.6], z: 0.1, speed: [0.6, 2.4], up: [7, 11], grav: 30, rest: 0.2, life: [1.4, 1.9], cols: m.frag, colMode: 'random', core: m.edge, size: [4, 6], spin: 3, shadow: true, split: true, fixed: true }); } },
    { t: T_STOMP, d: 1.9, pass: 'split', tag: 'debris', fn: (g, lt, C) => { const p = sp(C), m = mat(g, C); g.parts({ x: p.x, y: p.y, lt, n: 40, seed: C.seed + 15, shape: 'chunk', r: [0.3, 2], z: 0.2, speed: [4, 15], up: [6, 20], grav: 48, rest: 0.25, life: [0.9, 1.7], cols: m.deb, colMode: 'random', dark: m.depr[2], size: [1, 2.6], shadow: true, split: true }); } },
    { t: T_STOMP, d: 0.5, pass: 'split', tag: 'sparks', fn: (g, lt, C) => { const p = sp(C); g.parts({ x: p.x, y: p.y, z: 0.3, lt, n: 14, seed: C.seed + 16, shape: 'streak', speed: [8, 18], up: [1, 8], grav: 30, drag: 2.3, life: [0.16, 0.36], len: 0.04, size: 1, cols: [P.hot, P.pink, P.mag], core: P.core, split: true }); } },
    // the dust wall: a low ring of smoke rolling out across the court, then a slow plume over the hole
    { t: T_STOMP + 0.02, d: 2.2, pass: 'split', tag: 'dust', fn: (g, lt, C) => { const p = sp(C), m = mat(g, C); g.dust({ x: p.x, y: p.y, lt, n: 30, seed: C.seed + 17, r0: [2, 3], r1: [9, 13], life: [1.2, 2.1], size: [3, 7], cols: m.dust || SMOKE, alpha: 0.75, rise: 0.5, split: true }); } },
    { t: T_STOMP + 0.1, d: 2.6, pass: 'split', tag: 'dust', fn: (g, lt, C) => { const p = sp(C); g.dust({ x: p.x, y: p.y, lt, n: 12, seed: C.seed + 18, r0: [0.2, 0.8], r1: [1, 2.4], life: [1.4, 2.4], stagger: 0.4, size: [4, 7], cols: SMOKE, alpha: 0.55, rise: 4.5, split: true }); } },

    // -- AFTERMATH: the crack reaches the defender (dust jumps off the floor round his feet), the slabs land, grit
    // rains back down, dust settles
    { t: T_REACH, d: 1.6, pass: 'split', tag: 'dust', fn: (g, lt, C) => { const f = foeAt(C), m = mat(g, C); g.dust({ x: f.x, y: f.y, lt, n: 12, seed: C.seed + 23, r0: [0.3, 0.8], r1: [1.8, 3.2], life: [0.6, 1.2], size: [2, 4], cols: m.dust || SMOKE, alpha: 0.6, rise: 0.8, split: true }); } },
    { t: T_REACH, d: 0.8, pass: 'split', tag: 'debris', fn: (g, lt, C) => { const f = foeAt(C), m = mat(g, C); g.parts({ x: f.x, y: f.y, lt, n: 10, seed: C.seed + 24, shape: 'chunk', r: [0.2, 1.4], z: 0, speed: [1, 4], up: [4, 9], grav: 40, rest: 0.25, life: [0.5, 0.8], cols: m.frag, colMode: 'random', dark: m.depr[1], size: [1, 2], shadow: true, split: true }); } },
    { t: T_REACH, d: 0.3, pass: 'split', tag: 'waves', fn: (g, lt, C) => { const f = foeAt(C); g.wave({ x: f.x, y: f.y, lt, dur: 0.28, r0: 0.4, r1: 2.6, w0: 2, cols: [P.hot, P.mag, P.deep], split: true }); } },
    { t: 2.5, d: 0.42, pass: 'split', tag: 'waves', fn: (g, lt, C) => { const p = sp(C); g.wave({ x: p.x, y: p.y, lt, dur: 0.4, r0: 2.6, r1: 5, w0: 2, cols: [P.mag, P.deep, P.dark], split: true }); } },
    { t: 2.6, d: 1.4, pass: 'split', tag: 'debris', fn: (g, lt, C) => { const p = sp(C), m = mat(g, C); g.parts({ x: p.x, y: p.y, lt, n: 18, seed: C.seed + 25, shape: 'chunk', radial: false, r: [0.5, 5], z: [6, 10], up: [-2, 0], grav: 30, rest: 0.15, life: [0.6, 0.9], stagger: 0.6, cols: m.deb, colMode: 'random', dark: m.depr[2], size: [1, 1.6], shadow: true, split: true }); } },
    { t: 2.5, d: 3.4, pass: 'split', tag: 'dust', fn: (g, lt, C) => { const p = sp(C), m = mat(g, C); g.dust({ x: p.x, y: p.y, lt, n: 10, seed: C.seed + 22, r0: [0.2, 1.4], r1: [0.6, 2.4], life: [1.2, 2], stagger: 1.5, size: [3, 5], cols: m.dust, alpha: 0.4, rise: 3.2, split: true }); } },
    { t: 2.15, d: 3.4, pass: 'split', tag: 'sparks', fn: (g, lt, C) => g.parts({ x: C.hx, y: C.hy, lt, n: 12, seed: C.seed + 21, shape: 'ember', radial: false, r: [0.3, 2.6], z: [0, 1], up: [1.2, 3], turb: 0.25, life: [0.7, 1.3], loop: 1, until: 2.2, size: 1, cols: [P.hot, P.pink, P.mag, P.deep], split: true }) },
  ],

  // the sounds that are Giant's own here (the rest are in live/sound.js): the press is a body blow, not a crackle; the
  // crack running across the court is a long dry tear that ends in a knock under the defender
  sounds: {
    'live.giant.press': (s) => {
      s.osc('sine', 62, 28, 0.7, { gain: 0.85, attack: 0.006 });
      s.noise(0.5, { type: 'lowpass', f0: 260, f1: 70, gain: 0.32, attack: 0.01 });
      s.osc('triangle', 110, 46, 0.22, { gain: 0.3, attack: 0.004 });
      s.crackle(0.5, { rate: 18, gain: 0.1, f0: 700, at: 0.06 });
      return 0.75;
    },
    'live.giant.reach': (s) => {
      s.noise(0.28, { type: 'bandpass', f0: 1600, f1: 500, q: 1.4, gain: 0.16, attack: 0.02 });
      s.crackle(0.3, { rate: 55, gain: 0.12, f0: 1200 });
      s.osc('sine', 88, 34, 0.4, { gain: 0.5, at: 0.26, attack: 0.004 });
      s.noise(0.3, { type: 'lowpass', f0: 400, f1: 120, gain: 0.2, at: 0.27 });
      return 0.7;
    },
  },
};
void lerp; void win; void EASE;
