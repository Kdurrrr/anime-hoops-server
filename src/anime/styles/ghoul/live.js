// GHOUL's Awakening with the real player (live/index.js plays it on the athlete himself). The footage (Xfp8qbrhZDo
// 4:07-4:17) shows a red silhouette, then four segmented crimson-black kagune emerging from the back. Ours, 3 s: the
// court goes dark round him, he doubles over, a red rim light outlines HIM (his own body, not a drawn figure), and the
// four kagune (the 'ghoul.kagune' prop the Awakening puts on him for the hold, drawn by fx.js) unfurl as he straightens,
// with a hard red shock at the moment they open. No eyes, no face, no creature.
import { sat, lerp, EASE } from '../../live/kit.js';

const P = { core: '#f5e8ef', red: '#ff325a', crimson: '#b50932', burg: '#43091b', black: '#100b12' };
const T_HUNCH = 0.5, T_OPEN = 1.6, T_SET = 2.2, T_END = 3.0;
const HOLD = 'hold';

export default {
  id: 'ghoul', name: 'ghoul.awaken', dur: T_END, tail: 1.6, pal: P,
  title: { t: 2.0, d: 0.8, text: 'GHOUL', scale: 2, y: 0.8, pal: ['#ffffff', P.red], bar: P.burg },
  body: {
    face: [[0, 0], [T_END, 0]],
    crouch: [[0, 0.2], [T_HUNCH, 0.8, 'out3'], [T_OPEN - 0.05, 0.85], [T_OPEN, 0.15, 'snap'], [T_SET, 0.3, 'out3'], [T_END, 0.3]],
    lf: [[0, 0], [T_HUNCH, 0.65, 'out3'], [T_OPEN - 0.05, 0.7], [T_OPEN, -0.25, 'snap'], [T_SET, 0.1, 'io'], [T_END, 0.1]],
    nod: [[0, 0], [T_HUNCH, 0.5, 'io'], [T_OPEN, -0.3, 'snap'], [T_SET, 0.05, 'io'], [T_END, 0.05]],
    wide: [[0, 0.3], [T_HUNCH, 0.4], [T_OPEN, 0.8, 'snap'], [T_END, 0.5, 'io']],
    jit: [[0, 0], [T_HUNCH, 0.03], [T_OPEN - 0.1, 0.07, HOLD], [T_OPEN, 0.02], [T_END, 0]],
    hS: [[0, [0.35, 0.35, -2.1]], [T_HUNCH, [0.5, 0.25, -2.4], 'io'], [T_OPEN, [-0.2, 1.2, -0.8], 'snap'], [T_SET, [0.3, 0.8, -1.6], 'io'], [T_END, [0.3, 0.5, -2.0], 'io']],
    hW: [[0, [0.25, 0.4, -1.2]], [T_HUNCH, [0.5, -0.25, -2.4], 'io'], [T_OPEN, [-0.2, -1.2, -0.8], 'snap'], [T_SET, [0.3, -0.8, -1.6], 'io'], [T_END, [0.25, 0.45, -1.6], 'io']],
    pS: [[0, 1], [T_END, 1]], pW: [[0, 1], [T_END, 1]],
  },
  lens: {
    follow: 0.6, followZ: 0.35,
    z: [[0, 1], [T_HUNCH, 1.7, 'out3'], [T_OPEN - 0.05, 1.9], [T_OPEN + 0.04, 1.45, 'snap'], [T_SET, 1.55, 'io'], [T_END - 0.05, 1, 'io']],
    ox: [[0, 0], [T_END, 0]], oy: [[0, 0], [T_HUNCH, 0.05], [T_OPEN, 0], [T_END, 0]],
    roll: [[0, 0], [T_HUNCH, -0.4, 'io'], [T_OPEN, 0, 'snap'], [T_OPEN + 0.05, 0.8, 'snap'], [T_SET, 0, 'out3']],
    fz: [[0, 3.0], [T_END, 3.0]],
  },
  shake: [{ t: T_HUNCH, amp: 0.8, f: 20, d: 10 }, { t: T_OPEN, amp: 5, f: 12, d: 6, f2: 24, roll: 0.7 }],
  stage: {
    col: '#0a0407',
    dark: [[0, 0], [T_HUNCH, 0.75, 'out3'], [T_OPEN, 0.9, HOLD], [T_SET, 0.6, 'out3'], [T_END - 0.2, 0.3], [T_END, 0, 'io']],
    pool: [[0, 60], [T_HUNCH, 26], [T_OPEN, 20, HOLD], [T_SET, 40], [T_END, 80]],
    bars: [[0, 0], [0.2, 0.12, 'out5'], [T_END - 0.2, 0.12], [T_END, 0, 'io']],
    rimCol: P.red, rim: [[0, 0], [T_HUNCH, 1, 'io'], [T_OPEN, 1, HOLD], [T_SET, 0.7], [T_END, 0]],
    floorCol: P.crimson, floor: [[0, 0], [T_HUNCH, 0.5], [T_OPEN, 1, 'snap'], [T_SET, 0.6], [T_END, 0]],
    floorR: [[0, 1.2], [T_HUNCH, 2.2, 'io'], [T_OPEN, 2.0], [T_OPEN + 0.1, 8, 'out3'], [T_END, 6]],
    vignCol: '#070205', vign: [[0, 0], [0.25, 0.75], [T_END - 0.2, 0.75], [T_END, 0]],
  },
  aura: {
    k: [[0.2, 0], [T_HUNCH, 0.4, 'in'], [T_OPEN, 1.2, 'snap'], [T_SET, 0.9], [T_END, 0, 'out']],
    h: 16, amp: 1.4, speed: 2.2, side: 3, w: 2, alpha: 0.85, cols: [P.core, P.red, P.crimson, P.burg, P.black],
  },
  flash: [{ t: T_OPEN, d: 0.05, col: '#ffd0dc', a: 0.55 }],
  impact: [{ t: T_OPEN + 0.02, d: 0.12, n: 24, frames: [{ bg: P.crimson, sil: P.black, lines: P.core }, { bg: P.black, sil: P.red, lines: P.crimson }] }],
  lines: [{ t: T_OPEN + 0.1, d: 0.35, col: P.red, n: 26, inner: 0.45, a: 0.55 }],
  cues: [
    { t: 0.0, sfx: 'live.ghoul.dark', v: 0.9 },
    { t: T_HUNCH, sfx: 'live.ghoul.creak', v: 0.8 },
    { t: T_OPEN, sfx: 'live.ghoul.open', v: 1 },
    { t: T_SET, sfx: 'live.ghoul.set', v: 0.8 },
  ],
  fx: [
    { t: 0.1, d: T_END - 0.2, pass: 'ground', tag: 'ground', fn: (g, lt, C) => {
      const k = sat(lt / 0.5) * (1 - sat((lt - 2.4) / 0.4)), r = lerp(0.8, 2.6, EASE.out3(sat(lt / 1.4)));
      g.pool({ x: C.x, y: C.y, r, col: P.burg, alpha: 0.5 * k, dither: true });
      g.pool({ x: C.x, y: C.y, r: r * 0.5, col: P.black, alpha: 0.55 * k, dither: true });
    } },
    // the hunch: dark red motes pulled into his back
    { t: 0.2, d: T_OPEN - 0.2, pass: 'split', tag: 'waves', fn: (g, lt, C) => g.wave({ x: C.x, y: C.y, lt, dur: T_OPEN - 0.25, r0: 6, r1: 0.6, ease: 'in3', w0: 1, w1: 3, cols: [P.burg, P.crimson, P.red], split: true, glow: P.crimson }) },
    { t: 0.3, d: T_OPEN - 0.3, pass: 'split', tag: 'sparks', fn: (g, lt, C) => g.parts({ x: C.x, y: C.y, z: 2.4, lt, n: 12, seed: C.seed + 2, shape: 'streak', speed: [2, 5], up: [0, 2], grav: 0, drag: 2, ysq: 0.62, life: [0.3, 0.5], len: 0.03, cols: [P.red, P.crimson, P.burg], core: P.core, split: true }) },
    // THE OPENING: a hard red shock, a dark dashed ring, flecks thrown out
    { t: T_OPEN, d: 0.5, pass: 'split', tag: 'waves', fn: (g, lt, C) => g.wave({ x: C.x, y: C.y, lt, dur: 0.42, r0: 0.6, r1: 11, w0: 4, cols: [P.core, P.red, P.crimson, P.burg], split: true, glow: P.red, glowA: 0.45 }) },
    { t: T_OPEN + 0.05, d: 0.55, pass: 'split', tag: 'waves', fn: (g, lt, C) => g.wave({ x: C.x, y: C.y, lt, dur: 0.5, r0: 0.6, r1: 13, w0: 2, cols: [P.black, P.burg], kind: 'dash', n: 18, frac: 0.6, rot: -lt * 1.2, split: true }) },
    { t: T_OPEN, d: 0.6, pass: 'split', tag: 'sparks', fn: (g, lt, C) => g.parts({ x: C.x, y: C.y, z: 1.5, lt, n: 22, seed: C.seed + 6, shape: 'streak', speed: [9, 20], up: [2, 7], grav: 22, drag: 3, ysq: 0.62, life: [0.2, 0.4], len: 0.04, cols: [P.core, P.red, P.crimson, P.black], core: P.core, split: true }) },
    { t: T_OPEN, d: 0.9, pass: 'split', tag: 'dust', fn: (g, lt, C) => g.dust({ x: C.x, y: C.y, lt, n: 14, seed: C.seed + 5, r0: [0.6, 1.4], r1: [4, 7], life: [0.6, 0.9], size: [2, 4], cols: [P.burg, P.black, '#2a0612'], alpha: 0.5, rise: 0.6, split: true }) },
    { t: T_OPEN, d: 0.45, pass: 'front', tag: 'light', fn: (g, lt, C) => { const k = 1 - sat(lt / 0.45); g.glow(C.x, C.y, 2.4, 50 * (0.5 + 0.5 * k), P.red, 0.55 * k, 0.8, 4); g.glow(C.x, C.y, 2.4, 14 * k + 3, P.core, k, 0.8); } },
    { t: T_SET, d: 0.6, pass: 'ground', tag: 'ground', fn: (g, lt, C) => { for (let i = 0; i < 4; i++) g.glint({ x: C.x + Math.cos(i * 1.57 + 0.4) * 1.6, y: C.y + Math.sin(i * 1.57 + 0.4) * 0.9, z: 0.1, lt: lt - i * 0.05, dur: 0.3, r: 3, col: P.red, glow: P.crimson }); } },
  ],
  sounds: {
    'live.ghoul.set': (s) => { s.noise(0.04, { type: 'highpass', f0: 2600, gain: 0.3, attack: 0.0005 }); s.sweep(2200, 500, 0.14, { gain: 0.06, q: 3 }); s.noise(0.04, { type: 'highpass', f0: 2400, gain: 0.25, at: 0.12 }); return 0.3; },
    'live.ghoul.dark': (s) => { s.osc('sawtooth', 46, 44, 1.6, { gain: 0.06, lp: 260, attack: 0.4 }); s.noise(1.4, { type: 'bandpass', f0: 300, f1: 700, q: 1.2, gain: 0.05, attack: 0.5 }); return 1.6; },
    'live.ghoul.creak': (s) => { for (let i = 0; i < 5; i++) s.noise(0.03, { type: 'bandpass', f0: 600 + i * 140, q: 4, gain: 0.18, at: i * 0.18 }); return 1.0; },
    'live.ghoul.open': (s) => {
      s.noise(0.06, { type: 'highpass', f0: 2200, gain: 0.5, attack: 0.0005 });
      s.osc('sine', 85, 30, 0.9, { gain: 0.8, attack: 0.003 });
      s.noise(0.8, { type: 'lowpass', f0: 700, f1: 200, gain: 0.22, attack: 0.01 });
      s.sweep(3000, 600, 0.3, { gain: 0.07, q: 3, at: 0.02 });
      return 1.0;
    },
  },
};
