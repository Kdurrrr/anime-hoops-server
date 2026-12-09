// UNCLE SAM's Awakening, "I WANT YOU FOR BASKETBALL: ZERO", with the real player (live/index.js plays it on the athlete).
// The idea: THE CALL-UP. The court goes dark under a heavy rhythmic beat from above; a long moving shadow sweeps over the
// floor with the light streaks of turning blades (no vehicle is drawn: a shadow and light only) and kicks up dust. Red,
// white and blue light rises at his feet with small white stars; he squares up and raises his strong arm - the point,
// straight at the camera - while three ribbons (red, white, blue) wind up round his body. White-gold light compresses
// into him, then a red-white-blue pressure wave runs out along the floor; star fragments drift away and the camera lets go.
// The top hat (his passive, Top Hat of Freedom) sits on his head the whole time: a pixel prop, red-white stripes, a blue
// band and one gold star. Reference: docs/research/bbz-styles4-unclesam.md, request 13 s.15 (helicopter, eagle, "AMERICA
// NEEDS US!"). No figures, no faces, no birds, no vehicle body: shapes, light and a prop.
import { TAU, sat, lerp, EASE } from '../../live/kit.js';

const P = { core: '#ffffff', red: '#d8283a', deep: '#8e1324', white: '#f6f6f2', blue: '#2a4fd0', navy: '#142a6e', gold: '#f0c24a', pale: '#fff4cc', steel: '#5b6470', bright: '#f0c24a' };
const T_SHADOW = 0.3, T_RWB = 0.8, T_POINT = 1.3, T_COMP = 1.8, T_BOOM = 2.2, T_END = 2.9;
const HOLD = 'hold';

// where his head is (the posed rig if there is one, else an upright body's head height)
const headOf = (C) => {
  const r = C.anime?.anim?.rigFor ? C.anime.anim.rigFor(C.who) : C.who, h = r?.J?.head;
  return h && Number.isFinite(h.z) ? { x: h.x, y: h.y, z: h.z } : { x: C.hx, y: C.hy, z: C.hz + 5.6 };
};
// the top hat: a brim, a striped crown, a blue band with one gold star (a pixel prop on his head)
export const hat = (g, H, k) => {
  if (k <= 0.02) return;
  const x = H.x, y = H.y, z = H.z + 0.42;
  g.lineW(x - 0.62, y, z, x + 0.62, y, z, P.navy, 2, k);
  g.lineW(x - 0.6, y, z + 0.05, x + 0.6, y, z + 0.05, P.blue, 1, k);
  for (let i = 0; i < 5; i++) {
    const zz = z + 0.12 + i * 0.2;
    g.lineW(x - 0.36, y, zz, x + 0.36, y, zz, i === 0 ? P.blue : i % 2 ? P.white : P.red, 3, k);
  }
  g.lineW(x - 0.4, y, z + 1.08, x + 0.4, y, z + 1.08, P.navy, 1, k);
  g.star({ x, y, z: z + 0.14, r: 1, col: P.gold, alpha: k });
};
// the moving shadow overhead: a long dark shape crossing the floor, two blade streaks turning over it
const shadow = (g, lt, C, k) => {
  const u = sat(lt / 0.9), sx = C.x + lerp(-16, 16, EASE.io(u)), sy = C.y - 1.5 + lerp(-2, 2, u);
  g.pool({ x: sx, y: sy, r: 4.2, col: '#000000', alpha: 0.5 * k, dither: true });
  g.pool({ x: sx - 3.2, y: sy, r: 1.4, col: '#000000', alpha: 0.4 * k, dither: true });
  for (let b = 0; b < 2; b++) {
    const a = lt * 26 + b * (TAU / 4);
    g.floorLine({ x0: sx - Math.cos(a) * 6, y0: sy - Math.sin(a) * 3.6, x1: sx + Math.cos(a) * 6, y1: sy + Math.sin(a) * 3.6, u: 1, col: b ? P.steel : P.white, w: 1, alpha: 0.35 * k });
  }
  return { sx, sy };
};

export default {
  id: 'unclesam', name: 'unclesam.iWantYou', dur: T_END, tail: 2.6, pal: P,
  title: { t: 2.24, d: 0.66, text: 'AMERICA NEEDS US!', scale: 2, y: 0.8, pal: [P.white, P.red], bar: P.navy },

  // ---------------------------------------------------------------- the body: braced under the beat, the raised point
  body: {
    face: [[0, 0.2], [T_RWB, 0.05, 'io'], [T_POINT - 0.1, 0.25, 'io'], [T_POINT, -0.05, 'snap'], [T_END, 0]],
    lift: [[0, 0], [T_END, 0]],
    crouch: [[0, 0.25], [T_SHADOW + 0.2, 0.45, 'io'], [T_RWB, 0.3, 'io'], [T_POINT, 0.1, 'snap'], [T_COMP, 0.25, 'io'], [T_BOOM, 0.5, 'snap'], [2.6, 0.3, 'out3'], [T_END, 0.2]],
    drop: [[0, 0], [T_BOOM, 0.15, 'snap'], [2.6, 0, 'out3']],
    lf: [[0, 0], [T_RWB, 0.15, 'io'], [T_POINT, 0.35, 'snap'], [T_BOOM, 0.3], [2.6, 0.1, 'io']],
    twist: [[0, 0], [T_SHADOW + 0.2, 0.2, 'io'], [T_POINT - 0.1, -0.25, 'io'], [T_POINT, 0.3, 'snap'], [T_BOOM, 0.2], [T_END, 0, 'io']],
    nod: [[0, 0], [T_SHADOW + 0.2, 0.2, 'io'], [T_RWB, 0, 'io'], [T_POINT, -0.2, 'snap'], [T_BOOM, -0.1], [2.6, 0, 'io']],
    wide: [[0, 0.35], [T_RWB, 0.55, 'io'], [T_POINT, 0.7, 'snap'], [T_BOOM, 0.9, 'snap'], [2.6, 0.6, 'out3'], [T_END, 0.5]],
    jit: [[0.1, 0.01], [T_SHADOW, 0.02], [0.8, 0.005], [T_COMP, 0.03], [T_BOOM, 0.07, HOLD], [T_BOOM + 0.1, 0.02], [2.6, 0.005], [T_END, 0]],
    // the strong hand: shading his eyes from the beat above, then the point - up and straight out at the camera
    hS: [[0, [0.3, 0.3, -1.6]], [T_SHADOW + 0.1, [0.5, 0.25, 0.2], 'io'], [T_RWB, [0.45, 0.3, 0.1]], [T_POINT - 0.12, [0.2, 0.45, -0.9], 'io'], [T_POINT, [1.55, 0.15, 0.75], 'snap'], [T_BOOM, [1.6, 0.15, 0.8]], [2.6, [1.35, 0.2, 0.4], 'out3'], [T_END, [0.5, 0.35, -1.4], 'io']],
    // the off hand: a fist at the hip, then out wide on the boom
    hW: [[0, [0.25, 0.35, -1.7]], [T_RWB, [0.1, 0.55, -1.5], 'io'], [T_POINT, [0.0, 0.6, -1.45], 'snap'], [T_BOOM, [0.3, 1.1, -0.9], 'snap'], [T_END, [0.2, 0.4, -1.5], 'io']],
    pS: [[0, 1], [T_END, 1]], pW: [[0, 1], [T_END, 1]],
    fS: [[0, [0.05, 0.5, 0]], [T_RWB, [0.1, 0.8, 0], 'io'], [T_POINT, [0.3, 0.85, 0], 'snap'], [T_BOOM, [0.25, 1.0, 0], 'snap'], [T_END, [0.1, 0.85, 0], 'io']],
    fW: [[0, [-0.05, 0.5, 0]], [T_RWB, [-0.1, 0.8, 0], 'io'], [T_POINT, [-0.15, 0.85, 0], 'snap'], [T_BOOM, [-0.2, 1.0, 0], 'snap'], [T_END, [-0.1, 0.85, 0], 'io']],
    fSon: [[0, 0], [0.3, 1], [T_END - 0.2, 1], [T_END, 0]], fWon: [[0, 0], [0.3, 1], [T_END - 0.2, 1], [T_END, 0]],
  },

  // ---------------------------------------------------------------- the camera: a look up at the pass, in on the point
  lens: {
    follow: 0.65, followZ: 0.35,
    z: [[0, 1], [0.3, 1.3, 'out3'], [T_RWB, 1.45, 'io'], [T_POINT, 1.9, 'snap'], [T_COMP, 1.95], [T_BOOM - 0.02, 2.05, 'io'], [T_BOOM + 0.04, 1.55, 'snap'], [2.55, 1.4, 'out3'], [2.88, 1, 'io']],
    ox: [[0, 0], [T_SHADOW, -0.05, 'io'], [T_RWB, 0.03, 'io'], [T_POINT, 0, 'snap'], [2.88, 0]],
    oy: [[0, 0], [T_SHADOW, -0.06, 'io'], [T_RWB, 0.02, 'io'], [T_BOOM + 0.04, 0.07, 'snap'], [2.88, 0]],
    roll: [[0, 0], [T_SHADOW + 0.3, -0.5, 'io'], [T_RWB, 0.2, 'io'], [T_POINT, -0.7, 'snap'], [T_BOOM + 0.04, 0.9, 'snap'], [2.55, 0, 'out3']],
    fz: [[0, 3.2], [T_POINT, 3.4, 'snap'], [T_END, 3.1]],
  },
  shake: [
    { t: 0.05, amp: 0.6, f: 12, d: 3 }, { t: T_SHADOW + 0.25, amp: 1.2, f: 12, d: 4 }, { t: T_POINT, amp: 1.6, f: 18, d: 12 },
    { t: T_BOOM + 0.02, amp: 5.5, f: 13, d: 7, f2: 26, roll: 0.8 },
  ],

  // ---------------------------------------------------------------- light: dark court, a cool pool on him
  stage: {
    col: '#06070d',
    dark: [[0, 0], [0.3, 0.6, 'out3'], [1.2, 0.85, 'io'], [T_BOOM, 0.55, HOLD], [2.4, 0.8, 'out3'], [2.7, 0.45], [2.88, 0, 'io']],
    pool: [[0, 60], [0.3, 36], [T_POINT, 26, 'io'], [T_BOOM, 46, HOLD], [2.55, 40], [2.88, 80]],
    bars: [[0, 0], [0.2, 0.1, 'out5'], [2.7, 0.1], [2.88, 0, 'io']],
    rimCol: P.pale, rim: [[0, 0], [0.4, 0.7], [T_POINT, 1, HOLD], [T_BOOM, 1, HOLD], [2.55, 0.5], [2.88, 0]],
    floorCol: P.blue, floor: [[0, 0], [T_RWB, 0.45], [T_POINT, 0.7, HOLD], [T_BOOM, 1, HOLD], [2.45, 0.4], [2.88, 0]],
    floorR: [[0, 1.5], [1.2, 3.4, 'io'], [T_POINT, 4.0, HOLD], [T_BOOM, 8, HOLD], [2.88, 6]],
    vignCol: '#04050a', vign: [[0, 0], [0.25, 0.7], [2.7, 0.7], [2.88, 0]],
  },
  aura: {
    k: [[0.6, 0], [1.0, 0.45, 'in'], [T_POINT, 0.75, 'snap'], [T_BOOM, 1.15, HOLD], [2.45, 0.75, 'out'], [2.86, 0, 'io']],
    h: 16, amp: 1.3, speed: 1.6, side: 3, w: 2, alpha: 0.75, cols: [P.core, P.pale, P.white, P.red, P.blue, P.navy],
  },
  flash: [{ t: T_POINT + 0.01, d: 0.03, col: '#ffffff', a: 0.3 }, { t: T_BOOM, d: 0.05, col: '#fff7e0', a: 0.6 }],
  impact: [{ t: T_BOOM + 0.04, d: 0.1, n: 24, frames: [{ bg: P.white, sil: P.navy, lines: P.red }, { bg: P.navy, sil: '#ffffff', lines: P.red }] }],
  lines: [{ t: T_BOOM + 0.14, d: 0.32, col: P.pale, n: 26, inner: 0.45, a: 0.5 }],

  cues: [
    { t: 0, sfx: 'live.unclesam.rotor', v: 1 },
    { t: T_SHADOW, sfx: 'live.unclesam.pass', v: 0.9 },
    { t: T_RWB, sfx: 'live.unclesam.rise', v: 0.85 },
    { t: T_POINT, sfx: 'live.unclesam.point', v: 1 },
    { t: T_COMP, sfx: 'live.unclesam.charge', v: 0.8 },
    { t: T_BOOM, sfx: 'live.unclesam.boom', v: 1 },
    { t: T_BOOM + 0.05, ghost: { col: P.red, tint: 0.6, life: 0.3, alpha: 0.5, add: true }, at: T_POINT + 0.1 },
  ],

  fx: [
    // -- the hat on his head, the whole time
    { t: 0, d: T_END, pass: 'front', tag: 'props', fn: (g, lt, C) => hat(g, headOf(C), sat(lt / 0.1) * (1 - sat((lt - T_END + 0.12) / 0.12))) },
    // -- the shadow from above crossing the floor (0.3 - 1.2), dust where it passes
    { t: T_SHADOW, d: 0.95, pass: 'ground', tag: 'ground', fn: (g, lt, C) => { shadow(g, lt, C, sat(lt / 0.12) * (1 - sat((lt - 0.8) / 0.15))); } },
    { t: T_SHADOW + 0.2, d: 0.8, pass: 'split', tag: 'sparks', fn: (g, lt, C) => g.dust ? g.dust({ x: C.x, y: C.y, lt, n: 14, seed: C.seed + 1, r: [1.5, 5], speed: [3, 7], up: [0.2, 1], life: [0.35, 0.7], cols: ['#8f8a80', '#55524c'], split: true }) : null },
    // -- red, white and blue light rising at his feet (0.8 - 2.2)
    { t: T_RWB, d: 1.45, pass: 'ground', tag: 'ground', fn: (g, lt, C) => {
      const k = sat(lt / 0.3) * (1 - sat((lt - 1.25) / 0.2)), r = lerp(0.8, 2.8, EASE.out3(sat(lt / 0.8)));
      g.pool({ x: C.x, y: C.y, r: r * 1.15, col: P.blue, alpha: 0.32 * k, dither: true });
      g.pool({ x: C.x, y: C.y, r, col: P.red, alpha: 0.28 * k, dither: true });
      g.pool({ x: C.x, y: C.y, r: r * 0.45, col: P.white, alpha: 0.35 * k, dither: true });
    } },
    { t: T_RWB, d: 1.4, pass: 'split', tag: 'energy', fn: (g, lt, C) => g.parts({ x: C.x, y: C.y, z: [0, 0.4], lt, n: 18, seed: C.seed + 2, loop: 0.5, until: 1.0, shape: 'star', r: [0.4, 2.2], speed: [0.2, 0.8], up: [2, 5], grav: -1, life: [0.35, 0.6], size: 2, cols: [P.core, P.white, P.pale], split: true }) },
    // -- the ribbons: red, white, blue winding up round him (1.3 - 2.2)
    { t: T_POINT, d: T_BOOM - T_POINT + 0.1, pass: 'split', tag: 'energy', fn: (g, lt, C) => {
      const u = EASE.out3(sat(lt / 0.7)), k = 1 - sat((lt - (T_BOOM - T_POINT - 0.05)) / 0.12);
      [P.red, P.white, P.blue].forEach((col, i) => g.ribbon({ x: C.x, y: C.y, r0: 1.6, r1: 0.7, z0: 0.2, z1: 6.6, turns: 1.4, a0: lt * 5 + i * (TAU / 3), head: u, tail: 0.5, w: 3, cols: [col, col, P.core], alpha: 0.85 * k, split: true }));
    } },
    // -- the point: a short white glint at his raised hand and a line of light along the floor toward the camera
    { t: T_POINT, d: 0.5, pass: 'front', tag: 'waves', fn: (g, lt, C) => g.glint({ x: C.hx + C.m * 0.9, y: C.hy + 0.6, z: C.hz + 5.4, lt, dur: 0.3, r: 5, col: P.core, glow: P.pale }) },
    { t: T_POINT, d: 0.6, pass: 'ground', tag: 'waves', fn: (g, lt, C) => g.floorLine({ x0: C.x, y0: C.y + 0.6, x1: C.x, y1: C.y + 9, u: EASE.out3(sat(lt / 0.15)), col: P.pale, w: 2, alpha: 1 - sat((lt - 0.3) / 0.3), glow: P.red, dash: 0.6 }) },
    // -- the compression (1.8 - 2.2): white-gold light gathered in, rings pulled to him
    { t: T_COMP, d: T_BOOM - T_COMP, pass: 'split', tag: 'energy', fn: (g, lt, C) => g.gather({ x: C.x, y: C.y, z: 3, lt, n: 22, seed: C.seed + 3, loop: 0.2, until: 0.3, dur: [0.15, 0.3], r: [3.5, 6], z0: [0.5, 5], swirl: 0.3, pow: 2, len: 0.1, cols: [P.core, P.pale, P.gold], split: true }) },
    { t: T_COMP + 0.02, d: T_BOOM - T_COMP, pass: 'split', tag: 'waves', fn: (g, lt, C) => g.wave({ x: C.x, y: C.y, lt, dur: T_BOOM - T_COMP - 0.02, r0: 6.5, r1: 0.8, ease: 'in3', w0: 1, w1: 3, cols: [P.white, P.pale, P.gold], split: true, glow: P.gold }) },
    // -- THE PRESSURE WAVE: red, then white, then blue running out along the floor
    { t: T_BOOM, d: 0.55, pass: 'split', tag: 'waves', fn: (g, lt, C) => g.wave({ x: C.x, y: C.y, lt, dur: 0.45, r0: 0.6, r1: 12, w0: 4, cols: [P.core, P.pale, P.red, P.deep], split: true, glow: P.red, glowA: 0.45 }) },
    { t: T_BOOM + 0.06, d: 0.55, pass: 'split', tag: 'waves', fn: (g, lt, C) => g.wave({ x: C.x, y: C.y, lt, dur: 0.5, r0: 0.6, r1: 13, w0: 2, cols: [P.white, P.white, P.steel], kind: 'dash', n: 26, frac: 0.55, rot: lt * 1.2, split: true }) },
    { t: T_BOOM + 0.12, d: 0.6, pass: 'split', tag: 'waves', fn: (g, lt, C) => g.wave({ x: C.x, y: C.y, lt, dur: 0.55, r0: 0.6, r1: 14, w0: 3, cols: [P.blue, P.blue, P.navy], split: true, glow: P.blue, glowA: 0.3 }) },
    { t: T_BOOM, d: 0.5, pass: 'front', tag: 'light', fn: (g, lt, C) => { const k = 1 - sat(lt / 0.5); g.glow(C.x, C.y, 0.5, 56 * (0.5 + 0.5 * k), P.gold, 0.55 * k, 0.8, 4); g.glow(C.x, C.y, 0.4, 18 * k + 3, P.core, k, 0.8); } },
    // -- the star fragments drifting away (2.2 - 2.9)
    { t: T_BOOM, d: 0.7, pass: 'split', tag: 'sparks', fn: (g, lt, C) => g.parts({ x: C.x, y: C.y, z: [0.5, 4], lt, n: 22, seed: C.seed + 4, shape: 'star', speed: [4, 11], up: [1, 4], grav: 3, drag: 2.5, ysq: 0.62, life: [0.4, 0.7], size: 2, cols: [P.core, P.white, P.pale, P.gold], split: true }) },
  ],

  sounds: {
    // the beat from above: low chopped thumps (about 11 a second), filtered noise and a sub pulse
    'live.unclesam.rotor': (s) => {
      for (let i = 0; i < 12; i++) { const at = i * 0.09, g = 0.6 * Math.min(1, (i + 2) / 6) * (i > 8 ? (12 - i) / 4 : 1); s.noise(0.05, { type: 'lowpass', f0: 380, gain: 0.22 * g, at, attack: 0.004 }); s.osc('sine', 70, 52, 0.06, { gain: 0.25 * g, at }); }
      return 1.1;
    },
    // the shadow passing over: a broad whoosh that climbs and falls
    'live.unclesam.pass': (s) => { s.sweep(220, 900, 0.45, { gain: 0.08, q: 0.9, attack: 0.15 }); s.sweep(900, 260, 0.45, { gain: 0.07, q: 0.9, at: 0.45 }); return 0.95; },
    // the colours rising: a bright three-note brass call (sawtooth through a low-pass), original
    'live.unclesam.rise': (s) => {
      [[392, 0], [523, 0.16], [659, 0.32]].forEach(([f, at]) => { s.osc('sawtooth', f, f, 0.22, { gain: 0.045, lp: 1800, at, attack: 0.02 }); s.osc('square', f / 2, f / 2, 0.22, { gain: 0.015, lp: 900, at }); });
      return 0.6;
    },
    // the point: a snap and a thump
    'live.unclesam.point': (s) => { s.noise(0.03, { type: 'bandpass', f0: 2200, q: 2, gain: 0.35, attack: 0.0008 }); s.osc('sine', 120, 55, 0.25, { gain: 0.45, attack: 0.002 }); return 0.3; },
    // the compression: a rising hum
    'live.unclesam.charge': (s) => { s.osc('sine', 220, 660, 0.4, { gain: 0.06, attack: 0.1 }); s.sweep(500, 2400, 0.4, { gain: 0.05, q: 2 }); return 0.42; },
    // the wave: a deep blast and a held major chord
    'live.unclesam.boom': (s) => {
      s.noise(0.04, { type: 'highpass', f0: 2400, gain: 0.5, attack: 0.0005 });
      s.osc('sine', 90, 30, 0.85, { gain: 0.8, attack: 0.003 });
      s.noise(0.9, { type: 'lowpass', f0: 500, f1: 200, gain: 0.2, attack: 0.01 });
      [523, 659, 784].forEach((f, i) => s.osc('sawtooth', f, f, 0.6, { gain: 0.03, lp: 2200, at: 0.05 + i * 0.01, attack: 0.02 }));
      return 1.1;
    },
  },
};
