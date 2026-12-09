// AIR's Awakening, "THE CHAMPION", with the real player (live/index.js plays it on the athlete himself).
// The idea: AN ARENA GOES DARK FOR ONE MAN. A single white spotlight drops on him; he settles, then rises - not a dunk,
// a fadeaway: he floats up and back with the ball high over his head, held at the top as if the moment stopped
// (Air Freeze's beat), crimson ribbons winding up around him and gold glints at his hands. He lands soft and square; a
// crimson ring runs out along the floor and gold streamers fall through the light.
// Reference (docs/research/bbz-styles4-air.md, request s.8 "Visual identity"): crimson, white, charcoal and metallic
// gold; "grace in the air". The float and the stopped beat are ours. No face, no eyes, no figures: light and lines.
import { TAU, sat, lerp, EASE } from '../../live/kit.js';

const P = { core: '#ffffff', white: '#f8f8ff', hot: '#ff9fb0', mid: '#e32948', deep: '#7a0f24', ink: '#15161d', gold: '#e7c369', gold2: '#fff0b5', bright: '#e32948' };
const CRIMSON = [P.white, P.hot, P.mid, P.deep];
const GOLD = [P.gold2, P.gold, '#b08a3a'];
const T_RISE = 0.78, T_TOP = 1.2, T_HOLD = 1.62, T_LAND = 1.98;
const HOLD = 'hold';

// gold streamers drifting down through the light: short tilted strokes (objects, not figures)
const streamers = (g, lt, C, k) => {
  for (let i = 0; i < 26; i++) {
    const s = (C.seed * 7 + i * 131) % 997 / 997, s2 = (C.seed * 3 + i * 53) % 991 / 991;
    const fall = ((lt * (2.2 + s * 1.6) + s2 * 9) % 9);
    const x = C.x + (s - 0.5) * 14 + Math.sin(lt * 2 + i) * 0.6, y = C.y + (s2 - 0.5) * 6, z = 10 - fall;
    if ((g.pass === 'back') !== (s2 < 0.5)) continue;
    const a = 0.85 * k * sat(z / 1.5), tw = Math.sin(lt * 9 + i * 1.7);
    g.lineW(x, y, z, x + 0.25 * tw, y, z - 0.35, i % 3 === 0 ? P.white : i % 3 === 1 ? P.gold : P.mid, 1, a);
  }
};

export default {
  id: 'air', name: 'air.champion', dur: 2.8, tail: 2.6, pal: P,
  title: { t: 2.05, d: 0.72, text: 'THE CHAMPION', scale: 2, y: 0.8, pal: ['#ffffff', P.gold], bar: P.mid },

  // ---------------------------------------------------------------- the body: settle, the float, the stopped beat, the land
  body: {
    face: [[0, 0.2], [0.6, 0.35, 'io'], [T_RISE, 0.25, 'snap'], [T_TOP, 0.15, 'io'], [T_HOLD, 0.15], [T_LAND, 0.1, 'in'], [2.8, 0.15]],
    // the float: up and slow, a hold at the top (the stopped moment), then down soft
    lift: [[0, 0], [T_RISE - 0.02, 0], [T_TOP, 4.6, 'out3'], [T_HOLD, 4.9, 'io'], [T_LAND, 0, 'in3'], [2.8, 0]],
    crouch: [[0, 0.1], [0.55, 0.7, 'io'], [T_RISE - 0.02, 0.75], [T_RISE + 0.1, 0.05, 'snap'], [T_HOLD, 0.05], [T_LAND - 0.01, 0.15], [T_LAND + 0.06, 0.55, 'snap'], [2.4, 0.2, 'out3'], [2.8, 0.1]],
    drop: [[T_LAND - 0.01, 0], [T_LAND + 0.06, 0.25, 'snap'], [2.4, 0, 'out3']],
    lf: [[0, 0], [0.55, 0.2, 'io'], [T_RISE + 0.1, -0.35, 'snap'], [T_HOLD, -0.42], [T_LAND, -0.1], [T_LAND + 0.06, 0.3, 'snap'], [2.6, 0, 'io']],
    twist: [[0, 0], [0.55, -0.15, 'io'], [T_RISE + 0.1, 0.12, 'snap'], [T_HOLD, 0.15], [T_LAND + 0.06, 0, 'io']],
    nod: [[0, 0.1], [0.55, 0.5, 'io'], [T_RISE + 0.1, -0.45, 'snap'], [T_HOLD, -0.5], [T_LAND, 0], [T_LAND + 0.06, 0.4, 'snap'], [2.6, 0.05, 'out3']],
    wide: [[0, 0], [0.55, 0.3, 'io'], [T_RISE + 0.1, 0.05, 'snap'], [T_HOLD, 0.08], [T_LAND + 0.06, 0.55, 'snap'], [2.6, 0.2, 'out3'], [2.8, 0]],
    jit: [[0.3, 0], [0.7, 0.02], [T_RISE, 0, HOLD], [T_TOP, 0.004], [T_HOLD, 0.004], [T_LAND, 0, HOLD], [T_LAND + 0.04, 0.04, HOLD], [2.4, 0.01], [2.8, 0]],
    // arms: the ball gathered at the chest, then both hands up over the head (the shooting form), held, then down
    hS: [[0, [0.2, 0.5, -1.9]], [0.55, [0.6, 0.9, -0.6], 'io'], [T_RISE + 0.12, [0.35, 0.25, 2.7], 'snap'], [T_HOLD, [0.35, 0.2, 2.8]], [T_LAND, [0.5, 0.6, 1.2], 'io'], [T_LAND + 0.06, [0.6, 1.1, -0.6], 'snap'], [2.8, [0.2, 0.5, -1.9], 'io']],
    hW: [[0, [0.2, 0.5, -1.9]], [0.55, [0.6, 0.95, -0.5], 'io'], [T_RISE + 0.12, [0.45, 0.35, 2.5], 'snap'], [T_HOLD, [0.45, 0.3, 2.6]], [T_LAND, [0.5, 0.7, 1.0], 'io'], [T_LAND + 0.06, [0.6, 1.2, -0.7], 'snap'], [2.8, [0.2, 0.5, -1.9], 'io']],
    pS: [[0, 1], [0.5, 2], [T_HOLD, 2], [T_LAND, 1, HOLD]], pW: [[0, 1], [0.5, 2], [T_HOLD, 2], [T_LAND, 1, HOLD]],
    // feet: together and straight in the float (a fadeaway's legs), one knee up a little
    fS: [[0, [0.05, 0.5, 0]], [0.55, [0.05, 0.7, 0]], [T_RISE + 0.1, [0.05, 0.35, 0.2], 'snap'], [T_HOLD, [0.1, 0.3, 0.9], 'io'], [T_LAND + 0.02, [0.05, 0.8, 0], 'snap'], [2.8, [0.05, 0.5, 0], 'io']],
    fW: [[0, [-0.05, 0.5, 0]], [0.55, [-0.05, 0.7, 0]], [T_RISE + 0.1, [-0.05, 0.35, 0.1], 'snap'], [T_HOLD, [-0.05, 0.3, 0.2], 'io'], [T_LAND + 0.02, [-0.05, 0.8, 0], 'snap'], [2.8, [-0.05, 0.5, 0], 'io']],
    fSon: [[0, 0], [0.3, 1], [2.6, 1], [2.8, 0]], fWon: [[0, 0], [0.3, 1], [2.6, 1], [2.8, 0]],
  },

  // ---------------------------------------------------------------- the camera: in close, up with him, still at the top
  lens: {
    follow: 0.6, followZ: 0.6,
    z: [[0, 1], [0.3, 1.5, 'out3'], [0.7, 1.7, 'io'], [T_RISE, 1.7], [T_TOP, 1.45, 'out3'], [T_HOLD, 1.5], [T_LAND, 1.55, 'in'], [T_LAND + 0.04, 1.85, 'snap'], [2.5, 1.4, 'out3'], [2.75, 1, 'io']],
    ox: [[0, 0], [0.3, 0.05, 'out3'], [T_TOP, -0.03, 'io'], [2.75, 0]],
    oy: [[0, 0], [0.3, 0.06, 'out3'], [T_TOP, -0.06, 'io'], [T_HOLD, -0.06], [T_LAND + 0.04, 0.1, 'snap'], [2.75, 0]],
    roll: [[0, 0], [0.6, 0.8, 'io'], [T_TOP, -0.6, 'io'], [T_HOLD, -0.6], [T_LAND + 0.04, 1.2, 'snap'], [2.6, 0, 'out3']],
    fz: [[0, 3.3], [0.7, 2.8, 'io'], [T_TOP, 5.6, 'io'], [T_HOLD, 5.8], [T_LAND + 0.04, 3, 'snap'], [2.8, 3.3]],
  },
  shake: [
    { t: T_RISE + 0.02, amp: 2.2, f: 16, d: 10, ang: Math.PI / 2 },
    { t: T_LAND + 0.02, amp: 5.5, f: 15, d: 8, f2: 30, roll: 0.8 },
  ],

  // ---------------------------------------------------------------- light: a dark arena, one spotlight
  stage: {
    col: '#07070b',
    dark: [[0, 0], [0.16, 0.86, 'out3'], [T_RISE, 0.88], [T_TOP, 0.92, 'io'], [T_HOLD, 0.92], [T_LAND, 0.6, HOLD], [2.4, 0.82, 'out3'], [2.62, 0.5], [2.78, 0, 'io']],
    pool: [[0, 60], [0.3, 26], [T_RISE, 22, 'io'], [T_TOP, 34, 'io'], [T_LAND, 50, HOLD], [2.6, 40], [2.78, 80]],
    bars: [[0, 0], [0.16, 0.11, 'out5'], [2.6, 0.11], [2.78, 0, 'io']],
    rimCol: P.white, rim: [[0, 0], [0.3, 0.9], [T_RISE, 0.9], [T_TOP, 1, HOLD], [T_LAND, 1, HOLD], [2.6, 0.5], [2.78, 0]],
    floorCol: P.mid, floor: [[0, 0], [0.4, 0.3], [T_RISE, 0.55, HOLD], [T_TOP, 0.25], [T_LAND, 0.9, HOLD], [2.5, 0.35], [2.78, 0]],
    floorR: [[0, 2.5], [T_RISE, 3.5, HOLD], [T_TOP, 2.6], [T_LAND, 7.5, HOLD], [2.78, 5]],
    vignCol: '#030305', vign: [[0, 0], [0.2, 0.75], [2.6, 0.75], [2.78, 0]],
  },
  // a thin, fast crimson-white flicker (an athlete's heat, not a fire)
  aura: {
    k: [[0.2, 0], [0.6, 0.4, 'in'], [T_RISE + 0.06, 1.0, 'snap'], [T_HOLD, 0.8], [T_LAND, 1.25, HOLD], [2.45, 0.8, 'out'], [2.76, 0, 'io']],
    h: 22, amp: 2.2, speed: 1.9, side: 3, w: 2, alpha: 0.85, cols: [P.core, P.white, P.hot, P.mid, P.deep, P.ink],
  },
  flash: [{ t: T_RISE + 0.02, d: 0.03, col: '#ffffff', a: 0.45 }, { t: T_LAND, d: 0.05, col: '#fff4f6', a: 0.6 }],
  impact: [{ t: T_LAND + 0.05, d: 0.1, n: 28, frames: [{ bg: P.mid, sil: P.ink, lines: P.white }, { bg: P.ink, sil: '#ffffff', lines: P.gold }] }],
  lines: [{ t: T_LAND + 0.15, d: 0.32, col: P.white, n: 28, inner: 0.46, a: 0.55 }],

  cues: [
    { t: 0.0, sfx: 'live.air.spot', v: 0.9 },
    { t: T_RISE, sfx: 'live.air.rise', v: 1 },
    { t: T_TOP, sfx: 'live.air.still', v: 0.85 },
    { t: T_LAND, sfx: 'live.air.land', v: 1 },
    { t: T_RISE + 0.05, ghost: { col: P.mid, tint: 0.8, life: 0.35, alpha: 0.5, add: true }, at: T_RISE - 0.04 },
    { t: T_LAND + 0.05, ghost: { col: P.gold, tint: 0.7, life: 0.3, alpha: 0.5, add: true }, at: T_HOLD },
  ],

  fx: [
    // -- the spotlight: a column of white from above, tightening onto him; dust motes in it
    { t: 0.05, d: 2.6, pass: 'back', tag: 'light', fn: (g, lt, C) => {
      const k = sat(lt / 0.25) * (1 - sat((lt - 2.3) / 0.3)), w = lerp(9, 5, EASE.out3(sat(lt / 0.6)));
      for (let i = -2; i <= 2; i++) g.beam({ x: C.x + i * 0.45, y: C.y - 0.2, z0: 0, z1: 34, w: Math.max(1, w - Math.abs(i) * 2), cols: [P.core, i ? '#d8d8e8' : P.white], alpha: (0.16 - Math.abs(i) * 0.025) * k });
      g.pool({ x: C.x, y: C.y, r: 3.2, col: '#f0f0ff', alpha: 0.2 * k, dither: true });
    } },
    { t: 0.1, d: 2.5, pass: 'split', tag: 'props', fn: (g, lt, C) => g.parts({ x: C.x, y: C.y, lt, n: 30, seed: C.seed + 1, shape: 'px', radial: false, r: [0.2, 2.6], z: [1, 14], up: [-0.6, 0.4], turb: 0.2, life: [1.4, 2.4], loop: 2.0, size: 1, cols: [P.white, '#c8c8d8', P.gold2], alpha: 0.6, split: true }) },
    // -- the settle (0.1 - 0.78): crimson pulled in along the floor to his feet
    { t: 0.12, d: 0.66, pass: 'split', tag: 'energy', fn: (g, lt, C) => g.gather({ x: C.x, y: C.y, z: 0.3, lt, n: 20, seed: C.seed + 2, loop: 0.32, until: 0.45, dur: [0.16, 0.3], r: [3.5, 7], z0: [0.05, 0.3], swirl: 0.5, pow: 2.2, len: 0.08, cols: [P.deep, P.mid, P.hot, P.white], core: P.white, glow: P.mid, split: true }) },
    { t: 0.4, d: 0.4, pass: 'split', tag: 'waves', fn: (g, lt, C) => g.wave({ x: C.x, y: C.y, lt, dur: 0.36, r0: 5.5, r1: 1.0, ease: 'in3', w0: 1, w1: 2, cols: [P.deep, P.mid, P.white], split: true, glow: P.mid }) },
    // -- the rise (0.78): a clean ring, a thin spray, two ribbons start winding up with him
    { t: T_RISE, d: 0.4, pass: 'split', tag: 'waves', fn: (g, lt, C) => g.wave({ x: C.x, y: C.y, lt, dur: 0.34, r0: 0.6, r1: 6.5, w0: 2, cols: [P.core, P.white, P.hot, P.mid], split: true, glow: P.mid, glowA: 0.35 }) },
    { t: T_RISE, d: 0.5, pass: 'split', tag: 'sparks', fn: (g, lt, C) => g.parts({ x: C.x, y: C.y, z: 0.2, lt, n: 26, seed: C.seed + 3, shape: 'streak', speed: [2, 8], up: [8, 18], grav: 30, drag: 2, life: [0.2, 0.45], len: 0.05, size: 1, cols: [P.core, P.white, P.hot, P.mid], core: P.core, glow: P.mid, split: true }) },
    { t: T_RISE, d: T_LAND - T_RISE + 0.1, pass: 'split', tag: 'energy', fn: (g, lt, C) => {
      const top = Math.max(0.4, C.hz + 4.5), k = 1 - sat((lt - (T_LAND - T_RISE - 0.15)) / 0.2);
      g.ribbon({ x: C.hx, y: C.hy, r0: 1.5, r1: 0.6, z0: 0, z1: top, turns: 1.8, a0: lt * 5, head: 1, tail: 1, w: 3, cols: [P.white, P.hot, P.mid, P.deep], res: 90, glow: P.mid, split: true, alpha: k });
      g.ribbon({ x: C.hx, y: C.hy, r0: 2.1, r1: 0.9, z0: 0, z1: top - 0.6, turns: 1.4, a0: -lt * 4 + 2.4, head: 1, tail: 1, w: 2, cols: [P.mid, P.deep, P.ink], res: 70, alpha: 0.8 * k, split: true });
    } },
    // -- the stopped beat (1.2 - 1.62): gold glints at his raised hands, a still ring of white ticks round him
    { t: T_TOP, d: T_HOLD - T_TOP + 0.05, pass: 'front', tag: 'light', fn: (g, lt, C) => {
      g.glint({ x: C.hx, y: C.hy, z: C.hz + 8.6, lt, dur: 0.3, r: 7, col: P.core, glow: P.gold });
      g.glint({ x: C.hx + 0.8, y: C.hy, z: C.hz + 7.6, lt: lt - 0.12, dur: 0.26, r: 4, col: P.gold2, glow: P.gold });
    } },
    { t: T_TOP, d: T_HOLD - T_TOP + 0.08, pass: 'split', tag: 'props', fn: (g, lt, C) => {
      const k = sat(lt / 0.12) * (1 - sat((lt - (T_HOLD - T_TOP - 0.05)) / 0.12));
      g.ring({ x: C.hx, y: C.hy, z: C.hz + 4, r: 3.2, kind: 'dash', n: 20, frac: 0.25, rot: 0.15, col: P.white, w: 1, alpha: 0.8 * k, split: true });
      g.ring({ x: C.hx, y: C.hy, z: C.hz + 4, r: 3.9, kind: 'dash', n: 12, frac: 0.12, rot: -0.2, col: P.gold, w: 1, alpha: 0.7 * k, split: true });
    } },
    // -- THE LANDING (1.98): a crimson ring out along the floor, a white one behind it, gold glints on the floor
    { t: T_LAND, d: 0.45, pass: 'split', tag: 'waves', fn: (g, lt, C) => g.wave({ x: C.x, y: C.y, lt, dur: 0.4, r0: 0.5, r1: 10, w0: 3, cols: [P.core, P.white, P.hot, P.mid, P.deep], split: true, glow: P.mid, glowA: 0.4 }) },
    { t: T_LAND + 0.07, d: 0.5, pass: 'split', tag: 'waves', fn: (g, lt, C) => g.wave({ x: C.x, y: C.y, lt, dur: 0.46, r0: 0.6, r1: 12.5, w0: 1, cols: [P.gold2, P.gold, '#7a5a20'], kind: 'dash', n: 28, frac: 0.5, rot: lt * 1.6, split: true }) },
    { t: T_LAND, d: 0.5, pass: 'front', tag: 'light', fn: (g, lt, C) => { const k = 1 - sat(lt / 0.5); g.glow(C.x, C.y, 0.5, 60 * (0.5 + 0.5 * k), P.mid, 0.7 * k, 0.8, 4); g.glow(C.x, C.y, 0.4, 20 * k + 3, P.core, k, 0.8); } },
    { t: T_LAND, d: 1.4, pass: 'ground', tag: 'ground', fn: (g, lt, C) => {
      g.pool({ x: C.x, y: C.y, r: 2.4 * sat(lt / 0.08), col: P.mid, alpha: 0.45 * (1 - sat(lt / 1.3)), dither: true });
      for (let i = 0; i < 6; i++) { const a = (i / 6) * TAU + 0.3; g.glint({ x: C.x + Math.cos(a) * 3.4, y: C.y + Math.sin(a) * 2.1, z: 0.1, lt: lt - i * 0.04, dur: 0.3, r: 3, col: P.gold2, glow: P.gold }); }
    } },
    { t: T_LAND, d: 0.5, pass: 'split', tag: 'sparks', fn: (g, lt, C) => g.parts({ x: C.x, y: C.y, z: 0.1, lt, n: 28, seed: C.seed + 4, shape: 'streak', speed: [10, 26], up: [0, 3], grav: 10, drag: 4, ysq: 0.62, life: [0.15, 0.4], len: 0.03, cols: [P.core, P.white, P.hot, P.mid], core: P.core, split: true }) },
    { t: T_LAND + 0.02, d: 1.2, pass: 'split', tag: 'dust', fn: (g, lt, C) => g.dust({ x: C.x, y: C.y, lt, n: 12, seed: C.seed + 5, r0: [0.6, 1.2], r1: [3, 7], life: [0.6, 1.2], size: [2, 5], cols: ['#8a8a9a', '#3a3a48', '#15161d'], alpha: 0.5, rise: 1.2, split: true }) },
    // -- after: gold streamers falling through the light
    { t: T_LAND - 0.1, d: 0.9, pass: 'split', tag: 'props', fn: (g, lt, C) => streamers(g, lt, C, sat(lt / 0.15) * (1 - sat((lt - 0.6) / 0.3))) },
  ],

  sounds: {
    // the arena goes quiet: a low hum and the click of a spotlight
    'live.air.spot': (s) => {
      s.noise(0.02, { type: 'bandpass', f0: 2400, q: 3, gain: 0.35, attack: 0.0005 });
      s.osc('sine', 62, 70, 0.8, { gain: 0.28, attack: 0.35 });
      s.noise(0.8, { type: 'lowpass', f0: 500, gain: 0.05, attack: 0.4 });
      return 0.85;
    },
    // the rise: a clean upward sweep, no fire
    'live.air.rise': (s) => {
      s.sweep(400, 3200, 0.42, { gain: 0.18, q: 2.2, attack: 0.04 });
      s.osc('sine', 120, 260, 0.3, { gain: 0.3, attack: 0.004 });
      s.noise(0.25, { type: 'highpass', f0: 3500, gain: 0.05, attack: 0.03 });
      return 0.45;
    },
    // the stopped moment: a held high tone and two bells
    'live.air.still': (s) => {
      s.osc('sine', 1760, 1760, 0.5, { gain: 0.04, attack: 0.05 });
      s.bell(2349, 0.8, { gain: 0.05, index: 1.0, ratio: 2 });
      s.bell(3136, 0.7, { gain: 0.035, index: 0.8, ratio: 2, at: 0.1 });
      return 0.85;
    },
    // the landing: a firm thud and a crowd-like roar of noise opening up
    'live.air.land': (s) => {
      s.noise(0.03, { type: 'highpass', f0: 2600, gain: 0.6, attack: 0.0005 });
      s.osc('sine', 110, 40, 0.6, { gain: 0.8, attack: 0.003 });
      s.noise(1.0, { type: 'bandpass', f0: 900, f1: 1400, q: 0.5, gain: 0.18, attack: 0.08, at: 0.05 });
      s.bell(1568, 0.9, { gain: 0.05, index: 1.0, ratio: 2, at: 0.05 });
      return 1.1;
    },
  },
};
