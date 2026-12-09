// GOAT's Awakening, "THE GOAT", with the real player (live/index.js plays it on the athlete himself), and the live
// ultimate kit for MOON SHOT (live/ult.js overlays it on the real move: index.js registers it on the page).
// The idea: RHYTHM, THEN CALM. The camera comes in; the ball bounces at his side; the shooting hand flicks through a
// release with nothing in it while gold motes gather to it; three clean dribbles, left-right-left, each leaving a
// blue-white afterimage; then he stops, loose and sure, the chest up - a gold ring tightens round his head where the
// horns (his True Goat form, a prop on his own head) catch the light - and a gold-blue burst rolls out along the floor.
// Reference (docs/research/bbz-styles4-goat.md, request s.10 "Awakening - The Goat"): golden yellow, royal blue,
// white, dark navy, a green accent. No goat is drawn (the owner's rule): light, lines and his own body.
import { TAU, sat, lerp, EASE } from '../../live/kit.js';

const P = { core: '#ffffff', white: '#f8fbff', light: '#fff3b0', gold: '#f2c230', amber: '#e09a20', blue: '#2f63e0', sky: '#9cc8ff', navy: '#121c3a', green: '#5fe08a',
  hot: '#fff3b0', mid: '#f2c230', deep: '#2f63e0', ink: '#070b18', dark: '#0b1022', bright: '#f2c230' };
const T_FLICK = 0.35, T_DRIB = 0.85, T_STANCE = 1.4, T_BURST = 1.9, T_END = 2.9;
const HOLD = 'hold';

// the golden ring tightening round his head (1.4 - 2.2): two thin ellipses closing in, light only
const halo = (g, lt, C, k) => {
  const r = lerp(2.4, 0.9, EASE.out3(sat(lt / 0.5)));
  for (let i = 0; i < 24; i++) {
    const a0 = (i / 24) * TAU + lt * 2.2, a1 = a0 + TAU / 30;
    if ((g.pass === 'back') !== (Math.sin(a0) < 0)) continue;
    const x0 = C.hx + Math.cos(a0) * r, y0 = C.hy + Math.sin(a0) * r * 0.45, x1 = C.hx + Math.cos(a1) * r, y1 = C.hy + Math.sin(a1) * r * 0.45;
    g.lineW(x0, y0, C.hz + 6.4, x1, y1, C.hz + 6.4, i % 4 === 0 ? P.core : P.gold, 1, 0.9 * k);
  }
};

export default {
  id: 'goat', name: 'goat.theGoat', dur: T_END, tail: 2.4, pal: P,
  title: { t: 2.0, d: 0.75, text: 'THE GOAT', scale: 2, y: 0.8, pal: ['#ffffff', P.gold], bar: P.blue },

  // ---------------------------------------------------------------- the body: bounce, flick, three dribbles, the calm
  body: {
    face: [[0, 0.15], [T_DRIB, 0.1, 'io'], [T_STANCE, 0.25, 'io'], [T_END, 0.2]],
    lift: [[0, 0], [T_FLICK + 0.15, 0.25, 'out3'], [T_FLICK + 0.32, 0, 'in3'], [T_END, 0]],
    crouch: [[0, 0.35], [T_FLICK, 0.4], [T_FLICK + 0.1, 0.15, 'out3'], [T_DRIB, 0.5, 'io'], [1.05, 0.65], [1.22, 0.5], [T_STANCE - 0.05, 0.6], [T_STANCE + 0.2, 0.05, 'out3'], [T_BURST, 0.0], [T_BURST + 0.06, 0.3, 'snap'], [2.5, 0.12, 'out3'], [T_END, 0.1]],
    lf: [[0, 0.1], [T_DRIB, 0.25, 'io'], [T_STANCE, 0.2], [T_STANCE + 0.25, -0.12, 'out3'], [T_BURST, -0.1], [2.6, 0.02, 'io']],
    // the three dribbles: the shoulders swing with the ball, left-right-left
    lr: [[0, 0], [T_DRIB, 0], [1.0, 0.35, 'io'], [1.16, -0.35, 'io'], [1.32, 0.3, 'io'], [T_STANCE + 0.1, 0, 'io']],
    twist: [[0, 0], [T_DRIB, 0], [1.0, -0.35, 'io'], [1.16, 0.35, 'io'], [1.32, -0.3, 'io'], [T_STANCE + 0.1, 0.1, 'io'], [T_END, 0]],
    nod: [[0, 0.2], [T_FLICK, -0.25, 'io'], [T_DRIB, 0.35, 'io'], [T_STANCE, 0.3], [T_STANCE + 0.25, -0.3, 'out3'], [T_BURST, -0.35], [2.6, -0.1, 'io']],
    wide: [[0, 0.1], [T_DRIB, 0.3, 'io'], [T_STANCE, 0.35], [T_STANCE + 0.25, 0.15, 'out3'], [T_BURST + 0.06, 0.45, 'snap'], [T_END, 0.2, 'io']],
    jit: [[0, 0], [T_BURST - 0.05, 0.01], [T_BURST, 0.05, HOLD], [T_BURST + 0.12, 0.01], [T_END, 0]],
    // the strong hand: the bounce, the release flick (arm up, wrist snapped), the dribbles low, then easy at the hip
    hS: [[0, [0.4, 0.45, -1.3]], [0.15, [0.45, 0.45, -1.7], 'io'], [0.3, [0.4, 0.45, -1.2], 'io'],
      [T_FLICK + 0.12, [0.55, 0.25, 0.9], 'out3'], [T_FLICK + 0.3, [0.75, 0.2, 1.3], 'io'], [T_DRIB - 0.05, [0.5, 0.4, -1.0], 'io'],
      [1.0, [0.6, 0.6, -1.7], 'io'], [1.16, [0.5, -0.1, -1.6], 'io'], [1.32, [0.6, 0.6, -1.7], 'io'],
      [T_STANCE + 0.2, [0.15, 0.5, -1.5], 'out3'], [T_BURST + 0.06, [0.6, 0.9, -0.4], 'snap'], [2.6, [0.3, 0.55, -1.4], 'io'], [T_END, [0.3, 0.5, -1.5]]],
    hW: [[0, [0.2, 0.5, -1.5]], [T_FLICK, [0.35, 0.4, -0.2], 'io'], [T_FLICK + 0.3, [0.45, 0.3, 0.4], 'io'], [T_DRIB, [0.35, 0.5, -1.2], 'io'],
      [1.0, [0.4, 0.3, -1.4], 'io'], [1.16, [0.6, 0.6, -1.7], 'io'], [1.32, [0.4, 0.3, -1.4], 'io'],
      [T_STANCE + 0.2, [0.1, 0.55, -1.55], 'out3'], [T_BURST + 0.06, [0.6, 0.9, -0.4], 'snap'], [2.6, [0.2, 0.55, -1.5], 'io']],
    pS: [[0, 3], [T_FLICK, 1, HOLD], [T_DRIB, 3, HOLD], [T_BURST, 1, HOLD], [2.6, 3, HOLD]], pW: [[0, 3], [T_BURST, 1, HOLD], [2.6, 3, HOLD]],
    wS: [[T_FLICK + 0.2, 0], [T_FLICK + 0.3, 1.1, 'snap'], [T_DRIB, 0, 'io']],
    // the ball: bounced at his side, held through the flick (the empty release is the hand), dribbled, at the hip
    ball: [[0, [0.45, 0.5, 2.6, 1]], [0.15, [0.5, 0.55, 0.5, 0]], [0.3, [0.45, 0.5, 2.6, 1]], [T_FLICK, [0.4, 0.55, 2.8, 1]], [T_DRIB - 0.05, [0.45, 0.5, 2.6, 1]],
      [0.92, [0.6, 0.55, 0.5, 0]], [1.0, [0.6, 0.5, 2.3, 1]], [1.08, [0.6, 0.1, 0.5, 0]], [1.16, [0.55, -0.15, 2.3, 1]], [1.24, [0.6, 0.15, 0.5, 0]], [1.32, [0.6, 0.5, 2.3, 1]],
      [T_STANCE + 0.2, [0.2, 0.55, 3.0, 1]], [T_END, [0.25, 0.55, 3.0, 1]]],
    fS: [[0, [0.05, 0.5, 0]], [T_DRIB, [0.1, 0.7, 0]], [T_STANCE + 0.2, [0.05, 0.55, 0], 'out3'], [T_BURST + 0.06, [0.1, 0.9, 0], 'snap'], [T_END, [0.08, 0.7, 0], 'io']],
    fW: [[0, [-0.05, 0.5, 0]], [T_DRIB, [-0.1, 0.7, 0]], [T_STANCE + 0.2, [-0.05, 0.55, 0], 'out3'], [T_BURST + 0.06, [-0.1, 0.9, 0], 'snap'], [T_END, [-0.08, 0.7, 0], 'io']],
    fSon: [[0, 0], [0.3, 1], [T_END - 0.2, 1], [T_END, 0]], fWon: [[0, 0], [0.3, 1], [T_END - 0.2, 1], [T_END, 0]],
  },

  // ---------------------------------------------------------------- the camera: in close, a nudge at the burst
  lens: {
    follow: 0.6, followZ: 0.4,
    z: [[0, 1], [0.35, 1.65, 'out3'], [T_DRIB, 1.8, 'io'], [T_STANCE, 1.9, 'io'], [T_BURST - 0.02, 1.95], [T_BURST + 0.04, 1.6, 'snap'], [2.6, 1.4, 'out3'], [2.85, 1, 'io']],
    ox: [[0, 0], [0.35, 0.03, 'out3'], [T_STANCE, -0.02, 'io'], [2.85, 0]],
    oy: [[0, 0], [0.35, 0.04, 'out3'], [T_BURST + 0.04, 0.07, 'snap'], [2.85, 0]],
    roll: [[0, 0], [T_DRIB, 0.3, 'io'], [T_STANCE, -0.2, 'io'], [T_BURST + 0.04, 0.6, 'snap'], [2.6, 0, 'out3']],
    fz: [[0, 3.2], [T_FLICK + 0.2, 4.2, 'io'], [T_DRIB, 2.6, 'io'], [T_STANCE + 0.3, 3.4, 'io'], [T_END, 3.2]],
  },
  shake: [{ t: T_BURST + 0.02, amp: 4.5, f: 14, d: 8, f2: 24, roll: 0.6 }],

  // ---------------------------------------------------------------- light: a dark navy court, his gold-blue light
  stage: {
    col: '#060a18',
    dark: [[0, 0], [0.2, 0.8, 'out3'], [T_STANCE, 0.86, 'io'], [T_BURST, 0.5, HOLD], [2.45, 0.78, 'out3'], [2.7, 0.4], [2.86, 0, 'io']],
    pool: [[0, 60], [0.35, 32], [T_STANCE, 24, 'io'], [T_BURST, 48, HOLD], [2.6, 40], [2.86, 80]],
    bars: [[0, 0], [0.2, 0.11, 'out5'], [2.65, 0.11], [2.86, 0, 'io']],
    rimCol: P.light, rim: [[0, 0], [0.4, 0.75], [T_STANCE, 1, HOLD], [2.6, 0.5], [2.86, 0]],
    floorCol: P.blue, floor: [[0, 0], [0.5, 0.45], [T_STANCE, 0.7, HOLD], [T_BURST, 1, HOLD], [2.5, 0.4], [2.86, 0]],
    floorR: [[0, 1.5], [T_DRIB, 3, 'io'], [T_STANCE, 3.6, HOLD], [T_BURST, 8, HOLD], [2.86, 6]],
    vignCol: '#03050c', vign: [[0, 0], [0.25, 0.7], [2.65, 0.7], [2.86, 0]],
  },
  aura: {
    k: [[0.2, 0], [T_DRIB, 0.4, 'in'], [T_STANCE, 0.7, 'io'], [T_BURST, 1.2, HOLD], [2.5, 0.8, 'out'], [2.84, 0, 'io']],
    h: 18, amp: 1.4, speed: 1.6, side: 3, w: 2, alpha: 0.8, cols: [P.core, P.light, P.gold, P.sky, P.blue, P.navy],
  },
  flash: [{ t: T_BURST, d: 0.05, col: '#fff8d8', a: 0.55 }],
  impact: [{ t: T_BURST + 0.04, d: 0.1, n: 26, frames: [{ bg: P.blue, sil: P.navy, lines: P.light }, { bg: P.navy, sil: '#ffffff', lines: P.gold }] }],
  lines: [{ t: T_BURST + 0.14, d: 0.32, col: P.light, n: 28, inner: 0.45, a: 0.5 }],

  cues: [
    { t: 0.0, sfx: 'live.goat.bounce', v: 0.8 },
    { t: 0.3, sfx: 'live.goat.bounce', v: 0.6 },
    { t: T_FLICK + 0.25, sfx: 'live.goat.flick', v: 0.8 },
    { t: 0.92, sfx: 'live.goat.bounce', v: 0.7 },
    { t: 1.08, sfx: 'live.goat.bounce', v: 0.7 },
    { t: 1.24, sfx: 'live.goat.bounce', v: 0.7 },
    { t: T_STANCE + 0.1, sfx: 'live.goat.calm', v: 0.8 },
    { t: T_BURST, sfx: 'live.goat.burst', v: 1 },
    { t: 1.0, ghost: { col: P.sky, tint: 0.7, life: 0.32, alpha: 0.5, add: true }, at: 0.98 },
    { t: 1.16, ghost: { col: P.white, tint: 0.7, life: 0.32, alpha: 0.5, add: true }, at: 1.14 },
    { t: 1.32, ghost: { col: P.sky, tint: 0.7, life: 0.32, alpha: 0.5, add: true }, at: 1.3 },
  ],

  fx: [
    // -- a navy pool under him, the blue floor glow
    { t: 0.1, d: 2.7, pass: 'ground', tag: 'ground', fn: (g, lt, C) => {
      const k = sat(lt / 0.8) * (1 - sat((lt - 2.4) / 0.3)), r = lerp(0.8, 2.8, EASE.out3(sat(lt / 1.2)));
      g.pool({ x: C.x, y: C.y, r, col: P.navy, alpha: 0.55 * k, dither: true });
    } },
    // -- golden motes gather to the shooting hand (0.35 - 0.9)
    { t: T_FLICK, d: 0.6, pass: 'split', tag: 'energy', fn: (g, lt, C) => g.gather({ x: C.x, y: C.y, z: 5.2, lt, n: 22, seed: C.seed + 2, loop: 0.3, until: 0.5, dur: [0.2, 0.32], r: [2.5, 5], z0: [2, 6], swirl: 0.5, pow: 2.0, len: 0.08, cols: [P.amber, P.gold, P.light, P.core], core: P.core, glow: P.gold, split: true }) },
    // -- the dribble contacts: a sharp white floor tick each bounce
    { t: 0.9, d: 0.5, pass: 'ground', tag: 'ground', fn: (g, lt, C) => {
      for (const [i, t0] of [0.02, 0.18, 0.34].entries()) g.glint({ x: C.x + (i === 1 ? -0.4 : 0.5), y: C.y + 0.3, z: 0.05, lt: lt - t0, dur: 0.14, r: 3, col: P.core, glow: P.sky });
    } },
    // -- THE CALM (1.4): the ring tightening round his head where the horns are
    { t: T_STANCE, d: 0.85, pass: 'split', tag: 'props', fn: (g, lt, C) => halo(g, lt, C, sat(lt / 0.15) * (1 - sat((lt - 0.65) / 0.2))) },
    { t: T_STANCE + 0.2, d: 0.7, pass: 'front', tag: 'light', fn: (g, lt, C) => { const k = sat(lt / 0.3) * (1 - sat((lt - 0.5) / 0.2)); g.glow(C.hx, C.hy, C.hz + 6.4, 10 * k + 2, P.gold, 0.6 * k, 0.8); } },
    // -- THE BURST (1.9): a gold-blue wave along the floor, a second blue ring, sparks
    { t: T_BURST, d: 0.5, pass: 'split', tag: 'waves', fn: (g, lt, C) => g.wave({ x: C.x, y: C.y, lt, dur: 0.45, r0: 0.6, r1: 11, w0: 3, cols: [P.core, P.light, P.gold, P.amber], split: true, glow: P.gold, glowA: 0.4 }) },
    { t: T_BURST + 0.06, d: 0.55, pass: 'split', tag: 'waves', fn: (g, lt, C) => g.wave({ x: C.x, y: C.y, lt, dur: 0.5, r0: 0.6, r1: 13, w0: 2, cols: [P.sky, P.blue, P.navy], kind: 'dash', n: 26, frac: 0.55, rot: lt * 1.2, split: true }) },
    { t: T_BURST, d: 0.5, pass: 'front', tag: 'light', fn: (g, lt, C) => { const k = 1 - sat(lt / 0.5); g.glow(C.x, C.y, 0.5, 56 * (0.5 + 0.5 * k), P.gold, 0.6 * k, 0.8, 4); g.glow(C.x, C.y, 0.4, 16 * k + 3, P.core, k, 0.8); } },
    { t: T_BURST, d: 0.6, pass: 'split', tag: 'sparks', fn: (g, lt, C) => g.parts({ x: C.x, y: C.y, z: 0.3, lt, n: 26, seed: C.seed + 4, shape: 'streak', speed: [9, 22], up: [2, 8], grav: 22, drag: 3, ysq: 0.62, life: [0.2, 0.45], len: 0.04, cols: [P.core, P.light, P.gold, P.sky], core: P.core, split: true }) },
    { t: T_BURST + 0.1, d: 0.8, pass: 'split', tag: 'sparks', fn: (g, lt, C) => g.parts({ x: C.x, y: C.y, lt, n: 14, seed: C.seed + 6, shape: 'px', radial: false, r: [0.4, 2.2], z: [0.5, 6], up: [0.8, 2], turb: 0.3, life: [0.5, 0.8], size: 1, cols: [P.green, P.light, P.gold], alpha: 0.7, split: true }) },
  ],

  sounds: {
    // a ball bounce on hardwood: a short low thump with a slap on top
    'live.goat.bounce': (s) => { s.osc('sine', 150, 80, 0.08, { gain: 0.35, attack: 0.002 }); s.noise(0.02, { type: 'bandpass', f0: 900, q: 2, gain: 0.2, attack: 0.0005 }); return 0.1; },
    // the empty release: a flick of air going up
    'live.goat.flick': (s) => { s.sweep(800, 2600, 0.14, { gain: 0.08, q: 1.8, attack: 0.01 }); s.osc('triangle', 1320, 1760, 0.08, { gain: 0.02, attack: 0.005, at: 0.03 }); return 0.16; },
    // the calm: a soft major chord
    'live.goat.calm': (s) => { s.bell(784, 0.6, { gain: 0.04, index: 0.8, ratio: 2 }); s.bell(988, 0.6, { gain: 0.035, index: 0.8, ratio: 2, at: 0.04 }); s.bell(1175, 0.6, { gain: 0.03, index: 0.8, ratio: 2, at: 0.08 }); return 0.7; },
    // the burst: a low whoomph and a bright swell
    'live.goat.burst': (s) => {
      s.osc('sine', 110, 40, 0.6, { gain: 0.7, attack: 0.003 });
      s.noise(0.6, { type: 'lowpass', f0: 600, f1: 250, gain: 0.18, attack: 0.01 });
      s.bell(1568, 0.8, { gain: 0.05, index: 1.0, ratio: 2, at: 0.05 });
      return 0.9;
    },
  },
};

// ---------------------------------------------------------------- MOON SHOT: the live ultimate overlay (live/ult.js)
// The court turns toward space around the real player (the stage), procedural stars drift, a soft pale planet disc
// glows behind him (circular light, not a drawn moon), slow fragments float up; the release leaves a long thin blue
// ribbon; the rim answers with a controlled flash.
const it = (t, d, pass, fn, tag) => ({ t, d, pass, fn, tag });
export const ULT_KIT = (Q) => {
  const it = (t, d, pass, fn, tag) => ({ t, d, pass, fn, tag });
  const ring = (t, d, o) => it(t, d, o.air ? 'split' : 'ground', (g, lt, C, b) => { const up = o.air && b.z > 1.2; if (o.air && !up) return; g.wave({ x: b.x, y: b.y, z: up ? b.z + 3.2 : 0, sq: up ? 0.86 : undefined, lt, dur: d, seed: b.seed + (o.sd || 0), split: up, ...o }); }, 'waves');
  const stars = (t, d, o) => it(t, d, 'split', (g, lt, C, b) => g.parts({ x: b.x, y: b.y, lt, split: true, shape: 'star', ...o, seed: b.seed + (o.sd || 0), z: Array.isArray(o.z) ? [o.z[0] + b.z, o.z[1] + b.z] : (o.z ?? 0) + b.z }), 'sparks');
  const glint = (t, d, o) => it(t, d, 'front', (g, lt, C, b) => g.glint({ x: b.x + (o.dx || 0), y: b.y + (o.dy || 0), z: b.z + (o.z ?? 3.6), lt, dur: d, r: o.r ?? 5, col: o.col, glow: o.glow }), 'light');
  const glow = (t, d, rpx, col, a) => it(t, d, 'front', (g, lt, C, b) => { const u = lt / d; g.glow(b.x, b.y, b.z + 3.2, rpx * (1 - 0.35 * u), col, a * (1 - u), 1, 3); }, 'light');
  // the crescent: a thin arc of pale light standing in the air behind him (light, not a face), opening as it rises
  const crescent = (t, d, r) => it(t, d, 'back', (g, lt, C, b) => {
    const u = sat(lt / d), k = Math.sin(Math.PI * u), R = r * (0.7 + 0.3 * EASE.out3(sat(lt / 0.3)));
    for (let i = 0; i < 18; i++) {
      const a0 = -0.4 * TAU + (i / 18) * 0.62 * TAU, a1 = a0 + 0.62 * TAU / 18;
      g.lineW(b.x - 1.5 + Math.cos(a0) * R, b.y - 2, b.z + 7 + Math.sin(a0) * R, b.x - 1.5 + Math.cos(a1) * R, b.y - 2, b.z + 7 + Math.sin(a1) * R, i % 5 === 2 ? Q.core : Q.light, i > 4 && i < 13 ? 2 : 1, 0.85 * k);
    }
  }, 'light');
  return {
    stage: { dark: 0.64, pool: 34, rim: 0.8, rimCol: Q.light, floor: 0.3, floorCol: Q.blue },
    trail: { col: Q.sky, tint: 0.6, life: 0.32, alpha: 0.45, step: 2.2 },
    tail: 3, linger: 0.9,
    fx: [
      // stars: still pixels that twinkle all round him
      { t: 0, pass: 'split', tag: 'sparks', fn: (g, lt, C) => { if (C.env > 0.03) g.parts({ x: C.hx, y: C.hy, lt, n: 26, seed: C.seed + 11, loop: 2, shape: 'star', radial: false, r: [3, 12], z: [0.5, 9], up: [0.05, 0.2], life: [1.4, 2.4], size: 1, cols: [Q.core, Q.white, Q.sky], alpha: 0.8 * C.env, split: true }); } },
      // the planet: a soft pale disc of light low behind him
      { t: 0, pass: 'ground', tag: 'light', fn: (g, lt, C) => { if (C.env > 0.03) { g.pool({ x: C.hx - 4, y: C.hy - 6, r: 4.5, col: Q.sky, alpha: 0.22 * C.env, dither: true }); g.pool({ x: C.hx - 4.6, y: C.hy - 6.4, r: 3.2, col: Q.white, alpha: 0.14 * C.env, dither: true }); } } },
      // dust drifting up off the floor, slow, like low gravity
      { t: 0, pass: 'split', tag: 'dust', fn: (g, lt, C) => { if (C.env > 0.03) g.parts({ x: C.hx, y: C.hy, z: [0, 0.4], lt, n: 8, seed: C.seed + 17, loop: 1.6, shape: 'dot', radial: false, r: [0.6, 2.4], up: [0.6, 1.3], life: [1.2, 1.6], size: 1, cols: [Q.sky, Q.white], alpha: 0.6 * C.env, split: true }); } },
    ],
    start: () => [
      ring(0, 0.6, { kind: 'circle', r0: 0.5, r1: 5, w0: 1, cols: [Q.core, Q.sky, Q.blue], glow: Q.sky }),
      ring(0.12, 0.7, { kind: 'dash', n: 16, frac: 0.4, r0: 0.4, r1: 3.6, w0: 1, cols: [Q.light, Q.sky, Q.blue], sd: 1 }),
      crescent(0.05, 1.6, 3.2),
      stars(0, 1.2, { n: 14, z: [0.2, 2], radial: false, r: [0.6, 2.6], up: [0.6, 1.4], life: [0.9, 1.2], size: 1, cols: [Q.white, Q.sky, Q.light] }),
      glint(0.02, 0.3, { col: Q.core, glow: Q.sky, r: 6 }),
    ],
    step: () => [glint(0, 0.3, { col: Q.core, glow: Q.sky, r: 4 }), stars(0, 0.5, { n: 4, z: 2, speed: [1, 3], up: [2, 4], grav: 2, life: [0.3, 0.5], size: 1, cols: [Q.core, Q.sky], sd: 3 })],
    hit: () => [
      stars(0, 0.6, { n: 10, z: 3, speed: [3, 8], up: [2, 6], grav: 4, life: [0.3, 0.55], size: [1, 2], cols: [Q.core, Q.light, Q.sky], sd: 2 }),
      ring(0, 0.34, { air: true, kind: 'circle', r0: 0.3, r1: 2.6, w0: 1, cols: [Q.core, Q.sky] }),
      glint(0, 0.24, { col: Q.core, glow: Q.light, r: 6 }),
    ],
    finish: () => [
      ring(0, 0.5, { kind: 'circle', r0: 0.4, r1: 6, w0: 2, cols: [Q.core, Q.light, Q.gold], glow: Q.gold }),
      ring(0.08, 0.6, { kind: 'dash', n: 20, frac: 0.35, r0: 0.3, r1: 4.6, w0: 1, cols: [Q.sky, Q.blue, Q.navy], sd: 1 }),
      ring(0, 0.4, { air: true, kind: 'circle', r0: 0.4, r1: 4, w0: 1, cols: [Q.core, Q.sky, Q.blue] }),
      crescent(0, 1.2, 4.2),
      stars(0, 1.4, { n: 22, z: 3, speed: [2, 9], up: [2, 8], grav: 3, drag: 0.6, life: [0.9, 1.3], size: [1, 2], cols: [Q.core, Q.white, Q.light, Q.sky], colMode: 'random' }),
      it(0, 1.6, 'ground', (g, lt, C, b) => g.pool({ x: b.x, y: b.y, r: 0.5 + 2.4 * sat(lt / 0.3), col: Q.sky, alpha: 0.32 * (1 - sat((lt - 0.7) / 0.9)), dither: true }), 'waves'),
      glow(0, 0.34, 30, Q.light, 0.55), glint(0, 0.36, { col: Q.core, glow: Q.gold, r: 10 }), glint(0.16, 0.26, { col: Q.core, glow: Q.sky, r: 5, dx: 1.8, z: 5.6 }),
    ],
    dash: () => [it(0, 0.32, 'ground', (g, lt, C, b) => g.floorLine({ x0: b.x, y0: b.y, x1: b.x1, y1: b.y1, u: 1, alpha: 1 - sat(lt / 0.32), col: Q.sky, w: 1, glow: Q.sky }), 'waves')],
  };
};
