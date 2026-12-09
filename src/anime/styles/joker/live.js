// JOKER's Awakening, "ONE HELL OF A TIME", with the real player (live/index.js plays it on the athlete himself).
// The idea: THE SHOW STARTS. The camera comes in; the court darkens and purple smoke rises off the floor round him while
// he leans back into a loose, unbothered pose. Then he plays: a few showy little ball moves, flecks of toxic green
// spitting off each one. Copies of him flicker out to both sides - his own body, offset and tinted - and he jerks the
// other way when you expect him still. A sharp white-green flash, the smoke blows outward, and he is standing there
// clear as day, the aura settled.
// Reference (docs/research/bbz-styles4-joker.md, request s.13 "Awakening - One Hell of a Time", the beat sheet 0-2.9 s):
// toxic green, violet, black, pale white, small yellow accents. No face, no grin, no cards with faces, no figures:
// smoke, sparks, light and his own afterimages.
import { sat, lerp, EASE } from '../../live/kit.js';

const P = { core: '#ffffff', pale: '#f2efe6', lime: '#b8ff9a', green: '#39ff14', deepG: '#127a08', violet: '#bf00ff', purple: '#5a1a86', black: '#0c0a10', yellow: '#ffd23a', bright: '#39ff14' };
const T_SMOKE = 0.35, T_PLAY = 0.85, T_COPY = 1.4, T_FLASH = 1.92, T_CLEAR = 2.2, T_END = 2.9;
const HOLD = 'hold';

export default {
  id: 'joker', name: 'joker.oneHellOfATime', dur: T_END, tail: 2.4, pal: P,
  title: { t: 2.05, d: 0.75, text: 'ONE HELL OF A TIME', scale: 2, y: 0.8, pal: ['#ffffff', P.green], bar: P.purple },

  // ---------------------------------------------------------------- the body: loose, then playful, then a jerk, then still
  body: {
    // the face drifts lazily, then snaps one way and the other in the play, a hard jerk at the copies, square at the end
    face: [[0, 0], [0.6, 0.25, 'io'], [0.95, -0.45, 'snap'], [1.12, 0.5, 'snap'], [1.28, -0.2, 'snap'], [1.55, 0.7, 'snap'], [1.7, -0.6, 'snap'], [T_FLASH, 0, 'snap'], [T_END, 0.1, 'io']],
    lift: [[0, 0], [1.2, 0], [1.26, 0.25, 'out'], [1.36, 0, 'in'], [T_END, 0]],
    // tall and leaning back (relaxed), low for the tricks, a crouch at the jerk, tall at the flash
    crouch: [[0, 0.3], [T_SMOKE, 0.1, 'io'], [T_PLAY, 0.15], [0.95, 0.55, 'snap'], [1.12, 0.35], [1.28, 0.6, 'snap'], [T_COPY, 0.3], [1.55, 0.7, 'snap'], [1.75, 0.4], [T_FLASH, 0.05, 'snap'], [T_CLEAR, 0.2, 'out3'], [T_END, 0.25]],
    drop: [[0.9, 0], [0.96, 0.12, 'snap'], [1.1, 0], [1.29, 0.14, 'snap'], [1.45, 0], [1.56, 0.18, 'snap'], [1.8, 0]],
    lf: [[0, 0], [T_SMOKE, -0.3, 'io'], [T_PLAY, -0.35], [0.95, 0.25, 'snap'], [1.12, -0.25, 'snap'], [1.28, 0.3, 'snap'], [1.55, -0.4, 'snap'], [T_FLASH, 0, 'snap'], [T_END, -0.1, 'io']],
    twist: [[0, 0], [T_SMOKE, 0.2, 'io'], [0.95, -0.4, 'snap'], [1.12, 0.45, 'snap'], [1.28, -0.3, 'snap'], [1.55, 0.6, 'snap'], [1.7, -0.5, 'snap'], [T_FLASH, 0, 'snap'], [T_END, 0.1]],
    // the head tips back (unbothered), then down into the tricks, up at the flash
    nod: [[0, 0.1], [T_SMOKE, -0.3, 'io'], [T_PLAY, -0.35], [0.95, 0.2, 'snap'], [T_COPY, 0.15], [T_FLASH, -0.25, 'snap'], [T_END, -0.1, 'io']],
    wide: [[0, 0.3], [T_SMOKE, 0.45, 'io'], [0.95, 0.6, 'snap'], [1.12, 0.35], [1.28, 0.65, 'snap'], [1.55, 0.75, 'snap'], [T_FLASH, 0.5, 'snap'], [T_FLASH + 0.05, 0.85, 'snap'], [2.6, 0.45, 'out3'], [T_END, 0.4]],
    jit: [[0.3, 0], [T_COPY, 0.01], [1.55, 0.06, HOLD], [1.7, 0.05, HOLD], [T_FLASH - 0.02, 0.03], [T_FLASH, 0.08, HOLD], [T_CLEAR, 0.01], [T_END, 0]],
    // the ball hand: lazy low bounces, a behind-the-back and between-the-legs feel (hand across, back), out wide at the flash
    hS: [[0, [0.35, 0.35, -2.1]], [T_SMOKE, [0.45, 0.2, -2.3], 'io'], [T_PLAY, [0.45, 0.25, -2.4]], [0.95, [-0.35, -0.2, -2.6], 'snap'], [1.12, [0.5, 0.3, -2.4], 'snap'], [1.28, [-0.2, 0.15, -2.7], 'snap'], [1.55, [0.6, 0.4, -2.2], 'snap'], [T_FLASH, [0.4, 0.5, -1.9], 'snap'], [T_FLASH + 0.05, [0.85, 1.05, -0.5], 'snap'], [2.6, [0.55, 0.8, -1.0], 'io'], [T_END, [0.35, 0.45, -2.0], 'io']],
    hW: [[0, [0.25, 0.4, -1.2]], [T_SMOKE, [0.55, 0.55, -0.9], 'io'], [0.95, [0.45, 0.6, -0.6], 'snap'], [1.28, [0.35, 0.55, -0.8], 'snap'], [1.55, [0.6, 0.7, -0.5], 'snap'], [T_FLASH + 0.05, [0.9, 1.1, -0.4], 'snap'], [2.6, [0.5, 0.8, -1.0], 'io'], [T_END, [0.25, 0.45, -1.6], 'io']],
    pS: [[0, 1], [T_END, 1]], pW: [[0, 1], [T_END, 1]],
    fS: [[0, [0.05, 0.55, 0]], [T_SMOKE, [0.12, 0.45, 0], 'io'], [0.95, [0.2, 0.9, 0], 'snap'], [1.28, [-0.05, 0.6, 0], 'snap'], [1.55, [0.25, 1.0, 0], 'snap'], [T_FLASH, [0.05, 0.6, 0], 'snap'], [T_END, [0.08, 0.7, 0], 'io']],
    fW: [[0, [-0.05, 0.55, 0]], [T_SMOKE, [-0.15, 0.6, 0], 'io'], [0.95, [-0.05, 0.6, 0], 'snap'], [1.28, [-0.2, 0.9, 0], 'snap'], [1.55, [-0.1, 0.6, 0], 'snap'], [T_FLASH, [-0.05, 0.6, 0], 'snap'], [T_END, [-0.08, 0.7, 0], 'io']],
    fSon: [[0, 0], [0.3, 1], [T_END - 0.2, 1], [T_END, 0]], fWon: [[0, 0], [0.3, 1], [T_END - 0.2, 1], [T_END, 0]],
  },

  // ---------------------------------------------------------------- the camera: in close, a lazy sway, a jolt at the copies
  lens: {
    follow: 0.6, followZ: 0.35,
    z: [[0, 1], [T_SMOKE, 1.65, 'out3'], [T_COPY, 1.85, 'io'], [1.55, 1.95, 'snap'], [T_FLASH - 0.02, 2.0], [T_FLASH + 0.04, 1.55, 'snap'], [2.6, 1.4, 'out3'], [2.88, 1, 'io']],
    ox: [[0, 0], [0.7, 0.02, 'io'], [1.55, -0.04, 'snap'], [1.7, 0.04, 'snap'], [T_FLASH, 0, 'snap'], [2.88, 0]],
    oy: [[0, 0], [T_SMOKE, 0.04, 'out3'], [T_FLASH + 0.04, 0.06, 'snap'], [2.88, 0]],
    roll: [[0, 0], [0.7, 0.4, 'io'], [1.2, -0.3, 'io'], [1.55, 1.2, 'snap'], [1.7, -1.0, 'snap'], [T_FLASH, 0, 'snap'], [T_FLASH + 0.04, -0.6, 'snap'], [2.6, 0, 'out3']],
    fz: [[0, 3.0], [T_COPY, 3.2, 'io'], [T_END, 3.1]],
  },
  shake: [
    { t: 0.95, amp: 0.8, f: 18, d: 14 }, { t: 1.28, amp: 0.8, f: 18, d: 14 },
    { t: 1.55, amp: 2.0, f: 16, d: 10 }, { t: 1.7, amp: 1.6, f: 16, d: 10 },
    { t: T_FLASH + 0.02, amp: 5, f: 13, d: 7, f2: 26, roll: 0.7 },
  ],

  // ---------------------------------------------------------------- light: the court goes dark, violet underlight, green
  stage: {
    col: '#07040c',
    dark: [[0, 0], [T_SMOKE, 0.6, 'out3'], [T_COPY, 0.88, 'io'], [T_FLASH, 0.6, HOLD], [2.4, 0.75, 'out3'], [2.7, 0.4], [2.88, 0, 'io']],
    pool: [[0, 60], [T_SMOKE, 30], [T_COPY, 22, 'io'], [T_FLASH, 48, HOLD], [2.5, 40], [2.88, 80]],
    bars: [[0, 0], [0.2, 0.1, 'out5'], [2.7, 0.1], [2.88, 0, 'io']],
    rimCol: P.green, rim: [[0, 0], [T_PLAY, 0.7], [T_COPY, 1, HOLD], [T_FLASH, 1, HOLD], [2.5, 0.5], [2.88, 0]],
    floorCol: P.violet, floor: [[0, 0], [T_SMOKE, 0.5], [T_COPY, 0.8, HOLD], [T_FLASH, 1, HOLD], [2.4, 0.45], [2.88, 0]],
    floorR: [[0, 1.5], [T_PLAY, 3.4, 'io'], [T_COPY, 4.2, HOLD], [T_FLASH, 8, HOLD], [2.88, 6]],
    vignCol: '#05030a', vign: [[0, 0], [0.25, 0.7], [2.7, 0.7], [2.88, 0]],
  },
  aura: {
    k: [[0.2, 0], [T_PLAY, 0.45, 'in'], [T_COPY, 0.75, 'snap'], [T_FLASH, 1.2, HOLD], [2.5, 0.8, 'out'], [2.86, 0, 'io']],
    h: 16, amp: 1.8, speed: 1.4, side: 3, w: 2, alpha: 0.8, cols: [P.core, P.lime, P.green, P.violet, P.purple, P.black],
  },
  flash: [{ t: 1.55, d: 0.02, col: '#e8ffe0', a: 0.18 }, { t: T_FLASH, d: 0.05, col: '#f0ffe8', a: 0.6 }],
  impact: [{ t: T_FLASH + 0.04, d: 0.1, n: 24, frames: [{ bg: P.green, sil: P.black, lines: P.core }, { bg: P.purple, sil: '#ffffff', lines: P.green }] }],
  lines: [{ t: T_FLASH + 0.14, d: 0.32, col: P.lime, n: 26, inner: 0.45, a: 0.5 }],

  cues: [
    { t: 0.0, sfx: 'live.joker.smoke', v: 0.9 },
    { t: 0.95, sfx: 'live.joker.trick', v: 0.8 }, { t: 1.12, sfx: 'live.joker.trick', v: 0.75 }, { t: 1.28, sfx: 'live.joker.trick', v: 0.85 },
    { t: T_COPY, sfx: 'live.joker.copies', v: 0.9 },
    { t: 1.55, sfx: 'live.joker.jerk', v: 0.9 }, { t: 1.7, sfx: 'live.joker.jerk', v: 0.8 },
    { t: T_FLASH, sfx: 'live.joker.boom', v: 1 },
    // the copies: his own body, offset to both sides, tinted green and violet, flickering out and gone
    { t: T_COPY + 0.02, ghost: { col: P.green, tint: 0.7, life: 0.32, alpha: 0.55, dx: -2.2, dy: 0.2 }, at: T_COPY },
    { t: T_COPY + 0.08, ghost: { col: P.violet, tint: 0.7, life: 0.3, alpha: 0.5, dx: 2.4, dy: -0.2 }, at: T_COPY + 0.05 },
    { t: 1.56, ghost: { col: P.green, tint: 0.75, life: 0.28, alpha: 0.5, dx: 1.6, dy: 0.4, add: true }, at: 1.5 },
    { t: 1.71, ghost: { col: P.violet, tint: 0.75, life: 0.28, alpha: 0.5, dx: -1.8, dy: -0.3, add: true }, at: 1.62 },
    { t: 1.8, ghost: { col: P.lime, tint: 0.7, life: 0.22, alpha: 0.4, dx: -3.0, dy: 0.1 }, at: 1.78 },
  ],

  fx: [
    // -- the violet-black pool under him
    { t: 0.1, d: 2.75, pass: 'ground', tag: 'ground', fn: (g, lt, C) => {
      const k = sat(lt / 0.6) * (1 - sat((lt - 2.45) / 0.3)), r = lerp(0.8, 3.2, EASE.out3(sat(lt / 1.2))) + (lt > T_FLASH - 0.1 ? 1 * sat((lt - T_FLASH + 0.1) / 0.2) : 0);
      g.pool({ x: C.x, y: C.y, r, col: P.purple, alpha: 0.45 * k, dither: true });
      g.pool({ x: C.x, y: C.y, r: r * 0.55, col: P.black, alpha: 0.55 * k, dither: true });
    } },
    // -- purple smoke rising round him (0.35 - 1.9): slow, irregular, kept low so the body reads
    { t: T_SMOKE, d: 1.6, pass: 'split', tag: 'dust', fn: (g, lt, C) => g.dust({ x: C.x, y: C.y, lt, n: 18, seed: C.seed + 1, r0: [1.2, 2.2], r1: [1.6, 3.0], life: [0.8, 1.3], size: [2, 4], cols: [P.violet, P.purple, '#2a0f40'], alpha: 0.45, rise: 2.2, split: true }) },
    // -- green flecks spitting off each trick
    ...[0.95, 1.12, 1.28].map((t, i) => ({ t, d: 0.35, pass: 'split', tag: 'sparks', fn: (g, lt, C) => g.parts({ x: C.x + (i - 1) * 0.4, y: C.y, z: 1.0, lt, n: 10, seed: C.seed + 10 + i, shape: 'streak', speed: [5, 11], up: [2, 6], grav: 20, drag: 3, ysq: 0.62, life: [0.15, 0.3], len: 0.03, cols: [P.core, P.lime, P.green, P.yellow], core: P.core, split: true }) })),
    ...[0.95, 1.12, 1.28].map((t, i) => ({ t, d: 0.22, pass: 'split', tag: 'waves', fn: (g, lt, C) => g.wave({ x: C.x, y: C.y, lt, dur: 0.2, r0: 0.4, r1: 1.8, w0: 1, cols: i % 2 ? [P.core, P.violet, P.purple] : [P.core, P.lime, P.green], split: true }) })),
    // -- the copies' flicker: thin green-violet streaks where the afterimages stand
    { t: T_COPY, d: 0.5, pass: 'split', tag: 'sparks', fn: (g, lt, C) => {
      for (const [i, dx] of [-2.2, 2.4, 1.6, -1.8].entries()) g.glint({ x: C.x + dx, y: C.y, z: 1.6, lt: lt - i * 0.07, dur: 0.22, r: 3, col: i % 2 ? P.violet : P.lime, glow: P.green });
    } },
    // -- the contraction before the flash: smoke pulled in
    { t: 1.62, d: T_FLASH - 1.62, pass: 'split', tag: 'waves', fn: (g, lt, C) => g.wave({ x: C.x, y: C.y, lt, dur: T_FLASH - 1.64, r0: 6, r1: 0.7, ease: 'in3', w0: 1, w1: 3, cols: [P.purple, P.violet, P.green], split: true, glow: P.violet }) },
    // -- THE FLASH: a sharp white-green wave, the smoke blown outward, a dashed violet ring behind
    { t: T_FLASH, d: 0.5, pass: 'split', tag: 'waves', fn: (g, lt, C) => g.wave({ x: C.x, y: C.y, lt, dur: 0.42, r0: 0.6, r1: 11, w0: 4, cols: [P.core, P.lime, P.green, P.deepG], split: true, glow: P.green, glowA: 0.45 }) },
    { t: T_FLASH + 0.06, d: 0.55, pass: 'split', tag: 'waves', fn: (g, lt, C) => g.wave({ x: C.x, y: C.y, lt, dur: 0.5, r0: 0.6, r1: 13, w0: 2, cols: [P.violet, P.purple, P.black], kind: 'dash', n: 24, frac: 0.5, rot: -lt * 1.8, split: true }) },
    { t: T_FLASH, d: 0.5, pass: 'front', tag: 'light', fn: (g, lt, C) => { const k = 1 - sat(lt / 0.5); g.glow(C.x, C.y, 0.5, 56 * (0.5 + 0.5 * k), P.green, 0.6 * k, 0.8, 4); g.glow(C.x, C.y, 0.4, 16 * k + 3, P.core, k, 0.8); } },
    { t: T_FLASH + 0.02, d: 1.0, pass: 'split', tag: 'dust', fn: (g, lt, C) => g.dust({ x: C.x, y: C.y, lt, n: 16, seed: C.seed + 5, r0: [0.6, 1.4], r1: [4, 8], life: [0.6, 1.0], size: [2, 4], cols: [P.violet, P.purple, '#1c0a2c'], alpha: 0.45, rise: 0.8, split: true }) },
    { t: T_FLASH, d: 0.6, pass: 'split', tag: 'sparks', fn: (g, lt, C) => g.parts({ x: C.x, y: C.y, z: 0.4, lt, n: 22, seed: C.seed + 6, shape: 'streak', speed: [9, 20], up: [2, 7], grav: 22, drag: 3, ysq: 0.62, life: [0.2, 0.4], len: 0.035, cols: [P.core, P.lime, P.green, P.violet], core: P.core, split: true }) },
    // -- clear: a few yellow glints at his feet as the aura settles
    { t: T_CLEAR, d: 0.6, pass: 'ground', tag: 'ground', fn: (g, lt, C) => { for (let i = 0; i < 5; i++) g.glint({ x: C.x + Math.cos(i * 1.26) * 1.5, y: C.y + Math.sin(i * 1.26) * 0.9, z: 0.1, lt: lt - i * 0.05, dur: 0.3, r: 3, col: P.yellow, glow: P.green }); } },
  ],

  sounds: {
    // the smoke rising: a low hiss swelling under a soft hum
    'live.joker.smoke': (s) => { s.noise(1.6, { type: 'bandpass', f0: 500, f1: 1400, q: 1.1, gain: 0.08, attack: 0.4 }); s.osc('sine', 73, 73, 1.6, { gain: 0.07, attack: 0.3 }); return 1.6; },
    // a trick: a bounce and a bright flick
    'live.joker.trick': (s) => { s.noise(0.02, { type: 'bandpass', f0: 950, q: 2.4, gain: 0.35 }); s.bell(1568, 0.12, { gain: 0.03, index: 1.2, ratio: 3.5, at: 0.02 }); return 0.15; },
    // the copies: a glassy chorus split
    'live.joker.copies': (s) => { s.bell(1175, 0.5, { gain: 0.04, index: 1.6, ratio: 1.5 }); s.bell(1175 * 1.01, 0.5, { gain: 0.035, index: 1.6, ratio: 1.5, at: 0.03 }); s.bell(1175 * 0.99, 0.5, { gain: 0.03, index: 1.6, ratio: 1.5, at: 0.06 }); return 0.6; },
    // the jerk: a quick squeak and a thud
    'live.joker.jerk': (s) => { s.osc('square', 2600, 3200, 0.05, { gain: 0.03, lp: 4000 }); s.osc('sine', 120, 60, 0.15, { gain: 0.35, attack: 0.002 }); return 0.18; },
    // the flash: a crack, a deep drop and a wobbling carnival chord on top
    'live.joker.boom': (s) => {
      s.noise(0.04, { type: 'highpass', f0: 2600, gain: 0.55, attack: 0.0005 });
      s.osc('sine', 90, 30, 0.85, { gain: 0.8, attack: 0.003 });
      s.noise(0.9, { type: 'lowpass', f0: 600, f1: 220, gain: 0.2, attack: 0.01 });
      s.osc('sawtooth', 262, 247, 0.7, { gain: 0.03, lp: 1500, at: 0.08 });
      s.osc('sawtooth', 330, 311, 0.7, { gain: 0.025, lp: 1600, at: 0.08 });
      return 1.1;
    },
  },
};
