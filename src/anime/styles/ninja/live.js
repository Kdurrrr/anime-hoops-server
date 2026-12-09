// NINJA's Awakening with the real player (live/index.js plays it on the athlete himself). The footage shows the
// shortest Awakening of all - no cinematic (YwR5Rrso9vQ 5:27-5:36, "shortest awaken ever") - so this is a 1.2 s flare,
// not a set piece: he drops into a low stance, orange energy gathers at his feet, a white smoke ring blows out and he
// stands up in the aura. No face, no fox, no creature: smoke, chakra light and his own body.
import { sat, lerp, EASE } from '../../live/kit.js';

const P = { core: '#fff8dc', gold: '#ffd85a', orange: '#ff9c2e', crimson: '#c83132', char: '#24201f', smoke: '#e8e4dc', blue: '#7fc8ff' };
const T_LOW = 0.25, T_POP = 0.62, T_END = 1.2;

export default {
  id: 'ninja', name: 'ninja.awaken', dur: T_END, tail: 1.2, pal: P,
  title: { t: 0.66, d: 0.5, text: 'NINJA', scale: 2, y: 0.8, pal: ['#ffffff', P.orange], bar: P.char },
  body: {
    face: [[0, 0], [T_END, 0]],
    crouch: [[0, 0.2], [T_LOW, 0.75, 'out3'], [T_POP - 0.04, 0.8], [T_POP, 0.1, 'snap'], [T_END, 0.25, 'io']],
    lf: [[0, 0], [T_LOW, 0.45, 'out3'], [T_POP, -0.1, 'snap'], [T_END, 0.05, 'io']],
    nod: [[0, 0], [T_LOW, 0.3, 'io'], [T_POP, -0.25, 'snap'], [T_END, 0, 'io']],
    wide: [[0, 0.3], [T_LOW, 0.6, 'io'], [T_POP, 0.7, 'snap'], [T_END, 0.4]],
    jit: [[0, 0], [T_LOW, 0.02], [T_POP - 0.02, 0.05], [T_POP, 0], [T_END, 0]],
    // hands: one at the chest gathering (a seal-like hold - no symbol drawn), then flung out and back
    hS: [[0, [0.35, 0.35, -2.1]], [T_LOW, [0.7, 0.1, -0.6], 'io'], [T_POP, [0.75, 0.05, -0.55]], [T_POP + 0.05, [-0.6, 0.7, -1.2], 'snap'], [T_END, [0.3, 0.4, -1.9], 'io']],
    hW: [[0, [0.25, 0.4, -1.2]], [T_LOW, [0.7, -0.1, -0.6], 'io'], [T_POP, [0.75, -0.05, -0.55]], [T_POP + 0.05, [-0.6, -0.7, -1.2], 'snap'], [T_END, [0.25, 0.45, -1.6], 'io']],
    pS: [[0, 1], [T_END, 1]], pW: [[0, 1], [T_END, 1]],
  },
  lens: {
    follow: 0.6, followZ: 0.35,
    z: [[0, 1], [T_LOW, 1.5, 'out3'], [T_POP, 1.7, 'in'], [T_POP + 0.04, 1.4, 'snap'], [T_END - 0.05, 1, 'io']],
    ox: [[0, 0], [T_END, 0]], oy: [[0, 0], [T_POP, 0.04], [T_END, 0]],
    roll: [[0, 0], [T_POP, 0], [T_POP + 0.04, 0.5, 'snap'], [T_END, 0, 'out3']],
    fz: [[0, 3.0], [T_END, 3.0]],
  },
  shake: [{ t: T_POP, amp: 3.5, f: 14, d: 8, f2: 26, roll: 0.5 }],
  stage: {
    col: '#0a0706',
    dark: [[0, 0], [T_LOW, 0.5, 'out3'], [T_POP, 0.7], [T_POP + 0.1, 0.4, 'out3'], [T_END, 0, 'io']],
    pool: [[0, 60], [T_LOW, 34], [T_POP, 30], [T_END, 80]],
    bars: [[0, 0], [0.15, 0.08, 'out5'], [T_END - 0.15, 0.08], [T_END, 0, 'io']],
    rimCol: P.orange, rim: [[0, 0], [T_LOW, 0.8], [T_POP, 1], [T_END, 0]],
    floorCol: P.orange, floor: [[0, 0], [T_LOW, 0.6], [T_POP, 1, 'snap'], [T_END, 0]],
    floorR: [[0, 1.2], [T_LOW, 2.4, 'io'], [T_POP, 2.0], [T_POP + 0.1, 7, 'out3'], [T_END, 5]],
    vignCol: '#060403', vign: [[0, 0], [0.15, 0.6], [T_END - 0.1, 0.6], [T_END, 0]],
  },
  aura: {
    k: [[0.1, 0], [T_LOW, 0.5, 'in'], [T_POP, 1.2, 'snap'], [T_END, 0.6, 'out']],
    h: 14, amp: 1.6, speed: 1.8, side: 3, w: 2, alpha: 0.8, cols: [P.core, P.gold, P.orange, P.crimson, P.char],
  },
  flash: [{ t: T_POP, d: 0.04, col: '#fff8dc', a: 0.5 }],
  impact: [{ t: T_POP + 0.02, d: 0.08, n: 20, frames: [{ bg: P.orange, sil: P.char, lines: P.core }] }],
  lines: [{ t: T_POP + 0.06, d: 0.3, col: P.gold, n: 22, inner: 0.45, a: 0.5 }],
  cues: [
    { t: 0.0, sfx: 'live.ninja.gather', v: 0.9 },
    { t: T_POP, sfx: 'live.ninja.pop', v: 1 },
    { t: T_POP + 0.02, ghost: { col: P.orange, tint: 0.7, life: 0.25, alpha: 0.5, dx: -1.8, dy: 0.1 }, at: T_POP },
    { t: T_POP + 0.05, ghost: { col: P.smoke, tint: 0.7, life: 0.25, alpha: 0.45, dx: 1.9, dy: -0.1 }, at: T_POP },
  ],
  fx: [
    // the orange pool gathering at his feet
    { t: 0.05, d: T_END - 0.05, pass: 'ground', tag: 'ground', fn: (g, lt, C) => {
      const k = sat(lt / 0.3) * (1 - sat((lt - 0.95) / 0.2)), r = lerp(0.6, 2.2, EASE.out3(sat(lt / T_POP)));
      g.pool({ x: C.x, y: C.y, r, col: P.orange, alpha: 0.35 * k, dither: true });
      g.pool({ x: C.x, y: C.y, r: r * 0.5, col: P.gold, alpha: 0.4 * k, dither: true });
    } },
    // chakra streaks pulled in toward him (the gather)
    { t: 0.08, d: T_POP - 0.08, pass: 'split', tag: 'waves', fn: (g, lt, C) => g.wave({ x: C.x, y: C.y, lt, dur: T_POP - 0.1, r0: 5, r1: 0.6, ease: 'in3', w0: 1, w1: 3, cols: [P.gold, P.orange, P.crimson], split: true, glow: P.orange }) },
    { t: 0.1, d: T_POP - 0.1, pass: 'split', tag: 'sparks', fn: (g, lt, C) => g.parts({ x: C.x, y: C.y, z: 0.3, lt, n: 10, seed: C.seed + 2, shape: 'streak', speed: [3, 6], up: [3, 7], grav: -6, drag: 2, ysq: 0.62, life: [0.2, 0.35], len: 0.03, cols: [P.core, P.gold, P.orange], core: P.core, split: true }) },
    // THE POP: a white smoke ring blown out, an orange wave, sparks
    { t: T_POP, d: 0.5, pass: 'split', tag: 'waves', fn: (g, lt, C) => g.wave({ x: C.x, y: C.y, lt, dur: 0.4, r0: 0.6, r1: 9, w0: 4, cols: [P.core, P.gold, P.orange, P.crimson], split: true, glow: P.orange, glowA: 0.4 }) },
    { t: T_POP + 0.03, d: 0.5, pass: 'split', tag: 'waves', fn: (g, lt, C) => g.wave({ x: C.x, y: C.y, lt, dur: 0.45, r0: 0.5, r1: 11, w0: 2, cols: [P.smoke, P.core], kind: 'dash', n: 20, frac: 0.55, rot: lt * 1.4, split: true }) },
    { t: T_POP, d: 0.6, pass: 'split', tag: 'dust', fn: (g, lt, C) => g.dust({ x: C.x, y: C.y, lt, n: 16, seed: C.seed + 5, r0: [0.5, 1.2], r1: [3, 6], life: [0.4, 0.6], size: [2, 4], cols: [P.smoke, '#bdb6aa', P.core], alpha: 0.5, rise: 0.8, split: true }) },
    { t: T_POP, d: 0.45, pass: 'split', tag: 'sparks', fn: (g, lt, C) => g.parts({ x: C.x, y: C.y, z: 0.5, lt, n: 18, seed: C.seed + 6, shape: 'streak', speed: [8, 16], up: [2, 6], grav: 22, drag: 3, ysq: 0.62, life: [0.2, 0.35], len: 0.035, cols: [P.core, P.gold, P.orange], core: P.core, split: true }) },
    { t: T_POP, d: 0.4, pass: 'front', tag: 'light', fn: (g, lt, C) => { const k = 1 - sat(lt / 0.4); g.glow(C.x, C.y, 0.5, 44 * (0.5 + 0.5 * k), P.orange, 0.5 * k, 0.8, 4); g.glow(C.x, C.y, 0.4, 14 * k + 3, P.core, k, 0.8); } },
    { t: T_POP + 0.2, d: 0.4, pass: 'ground', tag: 'ground', fn: (g, lt, C) => { for (let i = 0; i < 4; i++) g.glint({ x: C.x + Math.cos(i * 1.57) * 1.4, y: C.y + Math.sin(i * 1.57) * 0.8, z: 0.1, lt: lt - i * 0.04, dur: 0.25, r: 3, col: P.gold, glow: P.orange }); } },
  ],
  sounds: {
    'live.ninja.gather': (s) => { s.sweep(300, 1400, 0.6, { gain: 0.07, q: 1.5, attack: 0.1 }); s.osc('sine', 70, 110, 0.6, { gain: 0.1, attack: 0.15 }); return 0.65; },
    'live.ninja.pop': (s) => { s.noise(0.05, { type: 'highpass', f0: 2400, gain: 0.45, attack: 0.0005 }); s.osc('sine', 110, 40, 0.5, { gain: 0.6, attack: 0.003 }); s.noise(0.5, { type: 'lowpass', f0: 1200, f1: 300, gain: 0.18 }); return 0.6; },
    'live.ninja.smoke': (s) => { s.noise(0.4, { type: 'bandpass', f0: 900, f1: 500, q: 1, gain: 0.08 }); return 0.4; },
  },
};
