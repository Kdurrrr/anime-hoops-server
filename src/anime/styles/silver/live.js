// SILVER's Awakening, "A TRUE MONSTER", as a live cinematic with the real player, and his live ultimate overlay. Pure
// data + draw functions, registered by registerLive(anime) from the Style's install() - the page only. Nothing in
// src/anime/live is edited. Presentation only: no body, ball or score is touched.
//
// (q14) The idea: THE MONSTER BODY - raw, sudden, athletic. No slow wind-up (that is Giant's weight): he SNAPS into a
// beast crouch, heaves like something too big for his body while a huge dark copy of his own outline rises behind
// him, and then EXPLODES straight up off the floor - the floor breaks from the push-off, not from a stomp - and comes
// down hard. Two impacts, up then down. Observed (H8kdKVLHi8A 04:59-05:07, SwjbJnXM66s 07:52-07:59, YeLON47D2eQ
// 02:39-02:46; quality/research/silver.md): a black-and-white frame first, then a low close-up with green flames
// licking up both sides and thin green lightning cracks, a beast roaring behind his shoulder (ADAPTED: no creature -
// his own sprite three times his size, dark, flickering), white mist; back on court a magenta ring at his feet.
// The six phases (2.8 s, the hold):
//   ESTABLISHMENT 0 - 0.45   one black-and-white frame, then a wide frame on 'pair:defender' (the man he will run
//                            over); he stands loose, head down
//   ANTICIPATION  0.45 - 0.7 SNAP: the camera punches in and he drops into a deep, wide beast crouch, arms out and
//                            clawed; both feet stamp out wide (two plants: a crack and a thud each)
//   ESCALATION    0.7 - 1.55 he heaves (three breaths, each faster and deeper), shoulders rolling; green flames climb
//                            both sides of him, thin lightning crawls over him and along the floor, pebbles lift off
//                            the court; his shadow-self grows behind him to three times his size; a low growl
//   CLIMAX        1.56       THE LAUNCH: he explodes straight up, arms flung wide, chin up - the court craters under
//                            the push-off, slabs and sparks thrown up after him; the camera is thrown BACK (a pull, an
//                            upward kick); THE MONSTER STANDS (1.56 - 1.78): the world drops back to the opening's
//                            black and white, the beast at full height over him (ink-black, a hot green edge, two
//                            larger echoes behind it), him in colour in the air - no flash, no flat frame
//   AFTERMATH     1.9 - 2.5  he lands like a wrecking ball (a downward kick, a dust ring), rises into a chest-out roar,
//                            the shadow-self sinks back into him, the magenta ring stays at his feet
//   RETURN        2.5 - 2.8  home
// Its own: the abrupt rhythm, the beast shadow (shade.js), the low camera (fz 1.6) and the up-then-down kicks.
import { registerLiveScript } from '../../live/scripts/index.js';
import { registerUlt } from '../../live/ult.js';
import { TAU, sat, lerp, qa, hsh } from '../../live/kit.js';
import { AWAKEN } from './config.js';
import { shade, stamp } from './shade.js';

const P = { core: '#F0FFF4', hot: '#9CFFB8', mid: '#2BD46A', deep: '#14803C', silver: '#E8ECF2', steel: '#A8AEB8', mag: '#D0247A', magLo: '#5E1038', ink: '#050806', dark: '#16201A', bright: '#2BD46A' };
const SMOKE = ['#5E6A62', '#2A332D', '#121814'];                     // dust in green light
const FIRE = [P.core, P.hot, P.mid, P.deep, '#0A3A1E'];
const DUR = AWAKEN.hold;                                             // 2.8
const T_BW = 0.04, T_SNAP = 0.5, T_ST2 = 0.62, HEAVES = [0.92, 1.18, 1.4], T_COIL = 1.5, T_LAUNCH = 1.56, T_LAND = 1.9, T_TITLE = 1.98;
const GSQ = 0.62, T_APEX = 1.78;                                    // the monster stands from the launch to the apex
const REST = [0.2, 0.5, -1.9], CLAW = [0.5, 1.35, -1.25];
const J = {};
const jt = (C, name, z) => (C.joint ? C.joint(name, J) : { x: C.hx, y: C.hy, z });
const mat = (g, C) => C.R.mat || (C.R.mat = g.materialAt ? g.materialAt(C.x, C.y) : null);

// the beast: his own outline, dark with a green edge, scaled up behind him (grows, breathes, flares, sinks back)
function beastAt(T) {
  if (T < 0.55 || T > 2.2) return null;
  let s = lerp(1.1, 2.7, Math.pow(sat((T - 0.55) / 0.95), 1.4)), a = 0.62 * sat((T - 0.55) / 0.25);
  for (const h of HEAVES) s += 0.12 * Math.exp(-(T - h) * (T - h) / 0.004);                    // it swells with each heave
  if (T >= T_LAUNCH) { const u = sat((T - T_LAUNCH) / 0.06); s = lerp(s, 3.2, u); a = lerp(a, 0.85, u); }
  if (T >= 1.7) { const u = sat((T - 1.7) / 0.45); s = lerp(3.2, 1.0, u * u); a *= 1 - u; }
  return { s, a };
}

const script = {
  id: 'silver', name: AWAKEN.cine, dur: DUR, tail: 2.6, pal: P,
  title: { t: T_TITLE, d: 0.72, text: AWAKEN.name, scale: 2, y: 0.8, pal: ['#ffffff', P.mid], bar: P.mag },

  // ---------------------------------------------------------------- the body: snap, heave, launch, land, roar
  body: {
    face: [[0, 0], [T_SNAP, 0.15, 'snap'], [T_LAUNCH, 0.15], [T_LAND, 0, 'snap'], [DUR, 0]],
    crouch: [[0, 0.2], [0.44, 0.24], [T_SNAP, 1.0, 'snap'], [0.7, 0.86, 'out3'], [HEAVES[0] - 0.1, 0.78], [HEAVES[0], 1.02, 'snap'], [HEAVES[1] - 0.08, 0.8, 'io'], [HEAVES[1], 1.05, 'snap'], [HEAVES[2] - 0.06, 0.82, 'io'], [HEAVES[2], 1.08, 'snap'], [T_COIL, 1.15, 'io'], [T_LAUNCH, 0, 'snap'], [1.84, 0.1], [T_LAND + 0.03, 1.0, 'snap'], [2.2, 0.4, 'out3'], [2.5, 0.3], [DUR, 0.1, 'io']],
    wide: [[0, 0.1], [T_SNAP, 0.85, 'snap'], [T_COIL, 0.95], [T_LAUNCH, 0.3, 'snap'], [T_LAND + 0.03, 0.9, 'snap'], [2.5, 0.7], [DUR, 0.1]],
    lf: [[0, 0.05], [T_SNAP, 0.5, 'snap'], [HEAVES[0], 0.58, 'snap'], [HEAVES[1], 0.62, 'snap'], [HEAVES[2], 0.66, 'snap'], [T_COIL, 0.6], [T_LAUNCH, -0.15, 'snap'], [T_LAND + 0.03, 0.45, 'snap'], [2.2, -0.12, 'out3'], [2.5, -0.1], [DUR, 0, 'io']],
    // the shoulders roll with each breath (the hips first)
    hip: [[0, 0], [T_SNAP, 0.15, 'snap'], [HEAVES[0], -0.14, 'snap'], [HEAVES[1], 0.16, 'snap'], [HEAVES[2], -0.18, 'snap'], [T_LAUNCH, 0, 'snap'], [T_LAND + 0.03, 0.2, 'snap'], [2.4, 0, 'out3']], hipFollow: 1.2,
    nod: [[0, 0.3], [0.44, 0.35], [T_SNAP, 0.15, 'snap'], [HEAVES[0], 0.4, 'snap'], [HEAVES[1], 0.42, 'snap'], [HEAVES[2], 0.45, 'snap'], [T_LAUNCH, -0.45, 'snap'], [T_LAND + 0.03, 0.45, 'snap'], [2.2, -0.3, 'out3'], [2.5, -0.2], [DUR, 0]],
    jit: [[0, 0], [0.7, 0.02], [T_COIL, 0.06], [T_LAUNCH, 0, 'hold'], [T_LAND + 0.03, 0.05, 'hold'], [2.2, 0.01], [DUR, 0]],
    lift: [[0, 0], [T_LAUNCH, 0], [1.68, 2.3, 'snap'], [1.76, 2.55, 'out'], [T_LAND, 0, 'in3'], [DUR, 0]],
    // the arms: out wide and clawed in the crouch, swung down-back on the coil, flung up and wide on the launch,
    // brought down hard on the landing, then held wide and low (the roar)
    hS: [[0, REST], [0.44, REST], [T_SNAP, CLAW, 'snap'], [T_COIL, [-0.35, 1.0, -1.6], 'io'], [1.62, [0.2, 1.35, 2.3], 'snap'], [1.84, [0.3, 1.3, 1.6]], [T_LAND + 0.03, [0.7, 1.15, -1.1], 'snap'], [2.2, [0.35, 1.4, -1.0], 'back'], [2.5, [0.3, 1.3, -1.2]], [DUR, REST]],
    hW: [[0, REST], [0.44, REST], [T_SNAP, CLAW, 'snap'], [T_COIL, [-0.35, 1.0, -1.6], 'io'], [1.62, [0.2, 1.35, 2.3], 'snap'], [1.84, [0.3, 1.3, 1.6]], [T_LAND + 0.03, [0.7, 1.15, -1.1], 'snap'], [2.2, [0.35, 1.4, -1.0], 'back'], [2.5, [0.3, 1.3, -1.2]], [DUR, REST]],
    pS: [[0, 1]], pW: [[0, 1]],
    // the stamps out wide (each a plant), the tuck in the air, the landing
    fW: [[0, [-0.05, 0.5, 0]], [0.42, [-0.05, 0.5, 0]], [0.47, [-0.05, 0.75, 0.4], 'out3'], [T_SNAP + 0.02, [-0.1, 1.05, 0], 'in3'], [T_LAUNCH, [-0.1, 1.05, 0]], [1.66, [0.1, 0.6, 0.7], 'snap'], [1.84, [0.0, 0.7, 0.4]], [T_LAND, [-0.1, 1.0, 0], 'in3'], [2.5, [-0.1, 0.85, 0]], [DUR, [-0.05, 0.5, 0]]],
    fS: [[0, [0.05, 0.5, 0]], [0.54, [0.05, 0.5, 0]], [0.58, [0.1, 0.8, 0.42], 'out3'], [T_ST2, [0.15, 1.0, 0], 'in3'], [T_LAUNCH, [0.15, 1.0, 0]], [1.66, [0.35, 0.6, 0.9], 'snap'], [1.84, [0.2, 0.7, 0.5]], [T_LAND, [0.15, 1.0, 0], 'in3'], [2.5, [0.1, 0.85, 0]], [DUR, [0.05, 0.5, 0]]],
    fSon: [[0, 0], [0.3, 1], [2.55, 1], [DUR, 0]], fWon: [[0, 0], [0.3, 1], [2.55, 1], [DUR, 0]],
    ballOn: [[0, 0]], hair: 1.4,
  },

  // ---------------------------------------------------------------- the camera: low, hard, thrown back by the launch
  lens: {
    follow: 0.7,
    z: [[0, 1], [0.3, 0.76, 'crit'], [0.45, 0.77], [T_SNAP, 1.55, 'snap'], [T_COIL, 1.82, 'push'], [T_LAUNCH + 0.02, 0.8, 'snap'], [T_APEX, 0.84], [1.84, 1.3, 'io'], [T_LAND + 0.02, 1.68, 'snap'], [2.2, 1.44, 'crit'], [2.5, 1.3], [2.74, 1, 'io']],
    target: [[0, 'hero'], [0.3, 'pair:defender', 'crit'], [0.45, 'pair:defender'], [T_SNAP, 'hero', 'snap'], [2.74, 'hero']],
    fz: [[0, 2.6], [T_SNAP, 1.7, 'snap'], [T_COIL, 1.6], [1.62, 7.0, 'snap'], [T_APEX, 6.8], [1.84, 4.4, 'io'], [T_LAND, 2.2, 'in3'], [DUR, 2.6]],
    oy: [[0, 0], [T_SNAP, 0.06, 'snap'], [T_COIL, 0.08], [1.62, 0.1, 'snap'], [T_APEX, 0.1], [T_LAND, 0.05, 'io'], [2.74, 0, 'io']],
    roll: [[0, 0], [T_SNAP, -1.2, 'snap'], [T_COIL, 0.9, 'io'], [1.62, -3, 'snap'], [T_LAND + 0.02, 2.4, 'snap'], [2.45, 0, 'out3']],
  },
  kick: [
    { t: T_SNAP + 0.02, amp: 3, dir: 'down', f: 10 }, { t: T_ST2, amp: 2.4, dir: 'down', f: 10 },
    { t: T_LAUNCH, amp: 7, dir: 'up', f: 7, damp: 0.5, roll: -1.5 },
    { t: T_LAND, amp: 8, dir: 'down', f: 8, damp: 0.5, roll: 1.2 },
  ],
  // a growl that shakes the frame (fast, fine), then the landing's rumble
  shake: [{ t: 0.7, amp: 0.6, f: 29, d: 1.3 }, { t: T_LAND + 0.01, amp: 2.4, f: 9, d: 5 }],

  // ---------------------------------------------------------------- light: black-and-white, then green from below
  stage: {
    col: '#040705',
    // the opening's black-and-white frame comes back at the launch and holds through the apex (THE MONSTER STANDS)
    mono: [[0, 0], [T_BW, 1, 'hold'], [0.32, 1], [0.48, 0, 'io'], [T_LAUNCH - 0.005, 0], [T_LAUNCH, 1, 'hold'], [T_APEX, 1], [T_LAND, 0, 'io'], [DUR, 0]],
    dark: [[0, 0], [0.3, 0.4, 'crit'], [T_SNAP, 0.8, 'snap'], [T_COIL, 0.86], [T_LAUNCH, 0.5, 'hold'], [1.84, 0.82], [T_LAND, 0.6, 'hold'], [2.4, 0.74], [2.74, 0, 'io']],
    pool: [[0, 60], [T_SNAP, 40, 'snap'], [T_COIL, 34], [T_LAUNCH, 58, 'hold'], [2.74, 80]],
    bars: [[0, 0], [T_SNAP, 0.14, 'snap'], [2.5, 0.14], [2.74, 0, 'io']],
    rimCol: P.hot, rim: [[0, 0], [T_SNAP, 0.7], [T_LAUNCH, 1, 'snap'], [2.5, 0.7], [2.74, 0]],
    floorCol: P.mid, floor: [[0, 0], [T_SNAP, 0.4, 'snap'], [T_COIL, 0.62], [T_LAUNCH, 0.95, 'snap'], [2.5, 0.42], [DUR, 0]],
    floorR: [[0, 3], [T_SNAP, 4.8], [T_COIL, 6.8], [T_LAUNCH, 8.5, 'snap'], [DUR, 5]],
    vignCol: '#020402', vign: [[0, 0], [T_SNAP, 0.7, 'snap'], [2.5, 0.7], [2.74, 0]],
  },
  // the aura: violent green fire, tall and wide
  aura: {
    k: [[0, 0], [T_SNAP, 0.6, 'snap'], [T_COIL, 1.0, 'in'], [T_LAUNCH, 1.4, 'snap'], [2.2, 0.9], [2.76, 0, 'io']],
    h: 18, amp: 3.2, speed: 2.8, side: 4, w: 3, cols: [P.core, P.hot, P.mid, P.deep, '#0A3A1E'],
  },
  // (no flash, no flat frame, no radial lines: the climax is THE MONSTER STANDS - the black-and-white world, the
  // beast at full height over him, him in colour in the air; see stage.mono and the beast item)
  lines: [],

  // every plant (the two stamps, the landing): a crack, a thud and dust from that foot
  plant: {
    sfx: 'live.silver.stamp', v: 0.85,
    fx: [
      { d: 1.6, pass: 'back', tag: 'ground', fn: (g, lt, C, it) => g.fracture({ x: it.x, y: it.y, lt, dur: 0.1, r: 2.2, n: 5, seed: C.seed + 80 + it.plant.i, cols: [P.hot, P.mid, P.ink], life: 1.5, hot: 0.2 }) },
      { d: 0.9, pass: 'split', tag: 'dust', fn: (g, lt, C, it) => g.dust({ x: it.x, y: it.y, lt, n: 7, seed: C.seed + 60 + it.plant.i, r0: [0.2, 0.5], r1: [1.4, 2.6], life: [0.5, 0.8], size: [2, 3], cols: SMOKE, alpha: 0.55, rise: 0.4, split: true }) },
    ],
  },
  cues: [
    { t: 0.0, sfx: 'live.silver.crack', v: 0.9 },
    { t: 0.7, sfx: 'live.silver.growl', v: 0.9 },
    ...HEAVES.map((t, i) => ({ t, sfx: 'live.silver.heave', v: 0.6 + 0.12 * i, pitch: 1 + 0.12 * i })),
    { t: T_LAUNCH, sfx: 'live.silver.launch', v: 1 },
    { t: T_LAUNCH - 0.02, ghost: { col: P.mid, life: 0.4, alpha: 0.7, add: true }, at: T_COIL + 0.04 },
    { t: T_TITLE, sfx: 'live.silver.roar', v: 0.9 },
  ],

  // ---------------------------------------------------------------- effects
  fx: [
    // -- THE BEAST: his own outline, three times his size, behind him
    { t: 0.55, d: 1.65, pass: 'back', tag: 'aura', fn: (g, lt, C) => {
      const T = 0.55 + lt, b = beastAt(T); if (!b) return;
      const top = T >= T_LAUNCH && T < T_APEX;                     // THE MONSTER STANDS: ink-black, a hot edge, still
      const sh = shade(C, top ? '#020403' : '#08120C', top ? P.hot : P.mid); if (!sh) return;
      const fl = top ? 1 : 0.8 + 0.2 * hsh(C.seed, Math.floor(T * 22), 3);
      // at the top two fainter echoes stand behind it, larger, as if the monster were still rising (its own outline)
      if (top) for (const [k, a] of [[1.3, 0.16], [1.14, 0.32]]) stamp(g.c, sh, 0, -0.5 * g.PPF, qa(b.a * a), { sx: b.s * 0.94 * k, sy: b.s * k });
      stamp(g.c, sh, 0, -0.5 * g.PPF, qa(b.a * fl), { sx: b.s * 0.94, sy: b.s });
    } },
    // -- green flames licking up both sides of him (they lean in on the coil, roar up at the launch)
    { t: 0.55, d: DUR - 0.55 + 0.2, pass: 'split', tag: 'energy', fn: (g, lt, C) => {
      const T = 0.55 + lt, k = sat(lt / 0.2) * (T < T_LAUNCH ? 0.55 + 0.35 * sat((T - 0.7) / 0.8) : 1.15) * (1 - sat((T - 2.2) / 0.55));
      g.flames({ x: C.hx, y: C.hy, r: 1.15, n: 11, h: T < T_LAUNCH ? 3.6 : 5.2, lt, seed: C.seed + 1, cols: FIRE, w: 3, amp: 2.6, speed: 2.4, k, split: true });
    } },
    // -- thin lightning crawling over him through the escalation, and across the floor on each heave
    { t: 0.72, d: T_LAUNCH - 0.72, pass: 'split', tag: 'lightning', fn: (g, lt, C) => g.arcs({ x: C.hx, y: C.hy, n: 3, seed: C.seed + 2, r: 1.25, z0: 0.3, z1: 5.2, regen: 0.06, cols: [P.core, P.hot, P.mid], split: true }) },
    ...HEAVES.map((t, i) => ({ t, d: 0.2, pass: i === 1 ? 'back' : 'front', tag: 'lightning', fn: (g, lt, C) => {
      const a = 1 - sat((lt - 0.08) / 0.12);
      for (let j = 0; j < 2; j++) { const b = (i * 2.3 + j * Math.PI) + (i === 1 ? Math.PI : 0), L = 3.2 + j * 1.1, x0 = C.x + Math.cos(b) * 0.5, y0 = C.y + Math.abs(Math.sin(b)) * 0.5 * GSQ * (i === 1 ? -1 : 1); g.bolt({ x0, y0, z0: 0.05, x1: C.x + Math.cos(b) * L, y1: C.y + Math.abs(Math.sin(b)) * L * GSQ * (i === 1 ? -1 : 1), z1: 0.05, seed: C.seed + 20 + i * 3 + j, regen: 0.05, disp: 0.2, depth: 4, branches: 2, w: 1, cols: [P.core, P.hot, P.mid], alpha: a }); }
    } })),
    // -- the court gives: pebbles lift off the floor round his feet, slowly, under the pressure
    { t: 0.7, d: T_LAUNCH - 0.7, pass: 'split', tag: 'debris', fn: (g, lt, C) => g.parts({ x: C.x, y: C.y, lt, n: 16, seed: C.seed + 4, z: [0.05, 0.25], r: [0.8, 2.8], radial: false, up: [0.9, 2.2], drag: 0.8, loop: 0.5, life: [0.45, 0.7], shape: 'chunk', size: [1, 2], cols: [P.steel, P.dark, '#3A443E'], colMode: 'random', dark: P.ink, shadow: true, split: true }) },
    { t: 0.5, d: T_LAUNCH - 0.5, pass: 'back', tag: 'ground', fn: (g, lt, C) => g.pool({ x: C.x, y: C.y, r: 1.2 + 1.4 * sat(lt / 0.9), col: P.ink, alpha: 0.5, dither: true }) },

    // -- THE LAUNCH (1.56): the push-off breaks the court
    { t: T_LAUNCH, d: DUR + 2.6 - T_LAUNCH - 0.05, pass: 'ground', tag: 'crater', fn: (g, lt, C) => g.crater({ x: C.x, y: C.y, seed: C.seed + 9, tier: 'super', style: 'silver', who: C.who, age: lt, scale: 0.95 }) },
    { t: T_LAUNCH, d: 2.6, pass: 'back', tag: 'ground', fn: (g, lt, C) => g.fracture({ x: C.x, y: C.y, lt, dur: 0.12, r: 8.5, n: 11, seed: C.seed + 10, cols: [P.core, P.mid, P.ink], life: 2.5, hot: 0.25, glow: true }) },
    { t: T_LAUNCH, d: 0.4, pass: 'split', tag: 'waves', fn: (g, lt, C) => g.wave({ x: C.x, y: C.y, lt, dur: 0.38, r0: 0.6, r1: 10, w0: 4, cols: [P.core, P.hot, P.mid, P.deep], kind: 'jagged', jag: 0.12, seed: C.seed + 11, split: true, glow: P.mid, glowA: 0.35 }) },
    // speed lines rushing UP from where he left the floor (he goes, the lines follow)
    { t: T_LAUNCH, d: 0.45, pass: 'split', tag: 'energy', fn: (g, lt, C) => g.parts({ x: C.x, y: C.y, lt, n: 22, seed: C.seed + 12, z: [0, 0.6], r: [0.2, 1.4], radial: false, up: [22, 34], life: [0.18, 0.32], stagger: 0.08, shape: 'streak', len: 0.06, size: [1, 2], cols: [P.core, P.hot, P.mid], core: P.core, glow: P.mid, split: true }) },
    { t: T_LAUNCH, d: 2.0, pass: 'split', tag: 'debris', fn: (g, lt, C) => { const m = mat(g, C); g.parts({ x: C.x, y: C.y, lt, n: 30, seed: C.seed + 13, shape: 'chunk', r: [0.3, 1.8], z: 0.2, speed: [3, 12], up: [10, 24], grav: 46, rest: 0.25, life: [1.1, 1.7], cols: m?.deb || [P.steel, P.dark, '#3A443E'], colMode: 'random', dark: m?.depr?.[2] || P.ink, size: [1.4, 3], shadow: true, split: true }); } },
    { t: T_LAUNCH, d: 0.6, pass: 'split', tag: 'sparks', fn: (g, lt, C) => g.parts({ x: C.x, y: C.y, z: 0.3, lt, n: 36, seed: C.seed + 14, shape: 'streak', speed: [8, 22], up: [3, 15], grav: 28, drag: 2.3, life: [0.2, 0.5], len: 0.045, size: [1, 2], cols: [P.core, P.hot, P.mid], core: P.core, glow: P.mid, split: true }) },
    { t: T_LAUNCH + 0.02, d: 1.8, pass: 'split', tag: 'dust', fn: (g, lt, C) => g.dust({ x: C.x, y: C.y, lt, n: 20, seed: C.seed + 15, r0: [0.8, 1.6], r1: [5, 9], life: [0.9, 1.6], size: [3, 6], cols: SMOKE, alpha: 0.7, rise: 1.4, split: true }) },
    // -- THE LANDING (1.9): a dark-silver ring, a low dust ring, a few chunks shaken loose
    { t: T_LAND, d: 0.45, pass: 'split', tag: 'waves', fn: (g, lt, C) => g.wave({ x: C.x, y: C.y, lt, dur: 0.42, r0: 0.5, r1: 7, w0: 3, w1: 1, ease: 'out3', cols: [P.silver, P.steel, P.dark], split: true }) },
    { t: T_LAND, d: 1.3, pass: 'split', tag: 'dust', fn: (g, lt, C) => g.dust({ x: C.x, y: C.y, lt, n: 14, seed: C.seed + 16, r0: [0.5, 1], r1: [3, 5.5], life: [0.6, 1.1], size: [2, 4], cols: SMOKE, alpha: 0.6, rise: 0.5, split: true }) },
    // -- after: the magenta ring at his feet (observed, it stays while he is awake) and green embers going up
    { t: 1.95, d: DUR - 1.95 + 2.5, pass: 'ground', tag: 'ground', fn: (g, lt, C) => g.ring({ x: C.x, y: C.y, r: 1.3, w: 2, col: P.mag, alpha: 0.8 * sat(lt / 0.12) * (1 - sat((lt - 1.6) / 1.6)), kind: 'dash', n: 6, frac: 0.7, rot: lt * 0.6 }) },
    { t: 1.95, d: 2.4, pass: 'split', tag: 'sparks', fn: (g, lt, C) => g.parts({ x: C.x, y: C.y, lt, n: 18, seed: C.seed + 17, shape: 'ember', radial: false, r: [0.4, 3.2], z: [0, 1], up: [1.8, 4.2], turb: 0.3, loop: 0.8, until: 1.4, life: [0.6, 1.1], size: [1, 2], cols: [P.core, P.hot, P.mid, P.deep], glow: P.mid, split: true }) },
  ],
  sounds: {
    // heavy pressure and force: dry cracks, sub drops, a growl (detuned saws through a tremolo), rubble, a roar
    'live.silver.crack': (s) => { s.noise(0.03, { type: 'highpass', f0: 2600, gain: 0.25, attack: 0.0004 }); s.crackle(0.12, { rate: 120, f0: 2400, gain: 0.12 }); s.osc('sine', 95, 40, 0.3, { gain: 0.28 }); return 0.32; },
    'live.silver.stamp': (s) => { s.osc('sine', 82, 34, 0.32, { gain: 0.42 }); s.noise(0.14, { type: 'lowpass', f0: 520, gain: 0.22, attack: 0.002 }); s.crackle(0.18, { rate: 70, f0: 1800, gain: 0.08 }); return 0.34; },
    'live.silver.growl': (s) => { const a = s.osc('sawtooth', 72, 60, 0.85, { gain: 0.06, lp: 380, attack: 0.08 }); s.trem(a, 27, 0.9); s.osc('sawtooth', 108, 90, 0.85, { gain: 0.03, lp: 420, attack: 0.1 }); s.noise(0.85, { type: 'lowpass', f0: 260, gain: 0.08, attack: 0.2 }); return 0.86; },
    'live.silver.heave': (s) => { s.noise(0.2, { type: 'bandpass', f0: 300, f1: 900, q: 1.5, gain: 0.1, attack: 0.08 }); s.osc('sine', 58, 46, 0.22, { gain: 0.24, at: 0.06 }); return 0.28; },
    'live.silver.launch': (s) => { s.osc('sine', 130, 30, 0.6, { gain: 0.5 }); s.noise(0.22, { type: 'lowpass', f0: 950, gain: 0.3, attack: 0.001 }); s.sweep(300, 3200, 0.3, { gain: 0.18, attack: 0.02 }); s.crackle(0.45, { rate: 90, f0: 2000, gain: 0.12 }); return 0.62; },
    'live.silver.roar': (s) => { const a = s.osc('sawtooth', 55, 82, 0.8, { gain: 0.06, lp: 600, attack: 0.05 }); s.trem(a, 31, 0.7); s.osc('sawtooth', 82.5, 120, 0.8, { gain: 0.03, lp: 700, attack: 0.06 }); s.osc('sine', 62, 36, 0.6, { gain: 0.3 }); s.noise(0.7, { type: 'lowpass', f0: 700, f1: 300, gain: 0.08, attack: 0.04 }); return 0.82; },
  },
};

// ---------------------------------------------------------------- the ultimate (Silver Posterizer): force
// Green flame tongues at his feet ride with him; the start stamps a launch scar (a dark pool, cracks, chunks); every
// step kicks up pebbles; a hit is a SHOVE - a directional burst and a short jagged ring; the finish comes DOWN: white
// speed lines radiating from the rim, the court cracked wide under it, heavy slabs falling out of the air, a huge low
// dust ring, the magenta ring. No glint, no single ring-and-shards.
const it = (t, d, pass, fn, tag) => ({ t, d, pass, fn, tag });
function kit(P2) {
  return {
    stage: { dark: 0.55, pool: 42, rim: 0.85, rimCol: P2.hot, floor: 0.45, floorCol: P2.mid },
    trail: { col: P2.mid, tint: 0.72, life: 0.22, alpha: 0.6, step: 1.6 },
    fx: [{ t: 0, pass: 'split', tag: 'energy', fn: (g, lt, C) => { if (C.env > 0.03) g.flames({ x: C.hx, y: C.hy, r: 0.8, n: 7, h: 2.6, lt, seed: C.seed + 2, cols: FIRE, w: 2, amp: 2, speed: 2.4, k: 0.7 * C.env, split: true }); } }],
    start: () => [
      it(0, 2.2, 'ground', (g, lt, C, b) => g.pool({ x: b.x, y: b.y, r: 1.4 * sat(lt / 0.06), col: P2.ink, alpha: 0.6 * (1 - sat((lt - 1.4) / 0.8)), dither: true }), 'ground'),
      it(0, 2.0, 'ground', (g, lt, C, b) => g.fracture({ x: b.x, y: b.y, lt, dur: 0.1, r: 3.2, n: 7, seed: b.seed, cols: [P2.hot, P2.mid, P2.ink], life: 1.9 }), 'ground'),
      it(0, 1.0, 'split', (g, lt, C, b) => g.parts({ x: b.x, y: b.y, lt, n: 12, seed: b.seed + 1, z: 0.2, r: [0.2, 1.2], speed: [2, 7], up: [6, 13], grav: 40, rest: 0.25, life: [0.7, 1.0], shape: 'chunk', size: [1.4, 2.6], cols: [P2.steel, P2.dark, '#3A443E'], colMode: 'random', dark: P2.ink, shadow: true, split: true }), 'debris'),
    ],
    step: () => [it(0, 0.5, 'split', (g, lt, C, b) => g.parts({ x: b.x, y: b.y, lt, n: 5, seed: b.seed, z: 0.1, r: [0.2, 0.8], speed: [1, 3], up: [2, 5], grav: 30, life: [0.3, 0.5], shape: 'chunk', size: [1, 2], cols: [P2.steel, P2.dark], colMode: 'random', split: true }), 'debris')],
    hit: () => [
      it(0, 0.4, 'split', (g, lt, C, b) => g.parts({ x: b.x, y: b.y, z: [b.z + 1.5, b.z + 3.5], lt, n: 18, seed: b.seed, shape: 'streak', speed: [10, 20], up: [-1, 4], drag: 3, life: [0.15, 0.3], len: 0.05, size: [1, 2], cols: [P2.core, P2.hot, P2.mid], core: P2.core, split: true }), 'sparks'),
      it(0, 0.3, 'ground', (g, lt, C, b) => g.wave({ x: b.x, y: b.y, lt, dur: 0.28, r0: 0.4, r1: 3.4, w0: 3, kind: 'jagged', jag: 0.16, seed: b.seed, cols: [P2.silver, P2.steel, P2.dark] }), 'waves'),
    ],
    finish: () => [
      it(0, 0.36, 'front', (g, lt, C, b) => { const a = 1 - sat((lt - 0.12) / 0.24), z = b.z + 3; for (let i = 0; i < 16; i++) { const ang = (i / 16) * TAU + hsh(b.seed, i, 1) * 0.2, r0 = 1.4 + 2.5 * sat(lt / 0.2), r1 = r0 + 1.6 + hsh(b.seed, i, 2) * 1.6; g.lineW(b.x + Math.cos(ang) * r0, b.y, z + Math.sin(ang) * r0, b.x + Math.cos(ang) * r1, b.y, z + Math.sin(ang) * r1, i % 3 ? P2.core : P2.hot, 1, a); } }, 'light'),
      it(0, 3.0, 'ground', (g, lt, C, b) => g.fracture({ x: b.x, y: b.y, lt, dur: 0.14, r: 7.5, n: 12, seed: b.seed + 1, cols: [P2.core, P2.mid, P2.ink], life: 2.9, hot: 0.25, glow: true }), 'ground'),
      it(0, 1.8, 'split', (g, lt, C, b) => g.parts({ x: b.x, y: b.y, lt, n: 22, seed: b.seed + 2, z: [b.z * 0.5 + 2, b.z * 0.5 + 6], r: [0.4, 2.4], speed: [1, 4], up: [0, 3], grav: 50, rest: 0.2, life: [1.1, 1.6], shape: 'chunk', size: [2, 3.4], cols: [P2.steel, P2.dark, '#3A443E', P2.silver], colMode: 'random', dark: P2.ink, shadow: true, split: true }), 'debris'),
      it(0.04, 2.0, 'split', (g, lt, C, b) => g.dust({ x: b.x, y: b.y, lt, n: 22, seed: b.seed + 3, r0: [0.8, 1.6], r1: [6, 10], life: [1.0, 1.7], size: [3, 6], cols: SMOKE, alpha: 0.72, rise: 0.8, split: true }), 'dust'),
      it(0.08, 2.4, 'ground', (g, lt, C, b) => g.ring({ x: b.x, y: b.y, r: 1.6, w: 2, col: P2.mag, alpha: 0.85 * (1 - sat((lt - 1.6) / 0.8)), kind: 'dash', n: 6, frac: 0.7, rot: lt * 0.6 }), 'ground'),
    ],
    dash: () => [it(0, 0.32, 'ground', (g, lt, C, b) => g.floorLine({ x0: b.x, y0: b.y, x1: b.x1, y1: b.y1, u: 1, col: P2.mid, w: 3, glow: P2.mid, alpha: 1 - sat(lt / 0.32) }), 'waves')],
  };
}

let done = false;
export function registerLive(anime) {
  if (done) return script;
  done = true;
  registerLiveScript(script, [AWAKEN.cine]);
  try { anime?.live?.addScript?.(script); } catch (e) { anime?.layer?.report?.(e, 'silver live sfx'); }
  registerUlt('silver', kit, { impactFrames: false });
  return script;
}
export default script;
