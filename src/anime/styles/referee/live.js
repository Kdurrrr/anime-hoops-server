// REFEREE's Awakening, "REF DO SOMETHING!", with the real player (live/index.js plays it on the athlete himself).
// The idea: THE OFFICIAL TAKES THE COURT. A sharp whistle - his strong hand up to it - and he squares into an official's
// stance with the rulebook out in his off hand. Thin white boundary lines draw themselves along the floor round him, a
// square of court with tick marks, and a dashed circle; white-gold light gathers in. At the decisive moment he points,
// hard - the call - the energy snaps into him and a white-gold pressure pulse runs out along the floor, the lines flare
// and fade, the aura settles in black and white with a gold edge and the camera lets go.
// Reference (docs/research/bbz-styles4-referee.md, request s.14 "Awakening - REF DO SOMETHING!"): white, black, silver,
// gold accents, the whistle and the rulebook. No figures, no faces, no audience, no golf cart: lines, light and a prop.
import { TAU, sat, lerp, EASE } from '../../live/kit.js';

const P = { core: '#ffffff', white: '#f4f4f0', black: '#0d0d10', silver: '#aeb4bb', steel: '#5d636b', gold: '#e8c25a', pale: '#fff3c4', book: '#7a1f24', page: '#f3ead2', bright: '#e8c25a' };
const T_WHISTLE = 0.05, T_STANCE = 0.55, T_POINT = 1.6, T_BOOM = 2.0, T_END = 2.9;
const HOLD = 'hold';
const HALF = 5.2;                 // the drawn square of court round him (ft, half a side)

// the rulebook in his off hand (a prop): the cover, the page block's edge, the gold band. Where the weak hand holds
// it: in front of the chest, a little toward the camera on the off side.
const book = (g, C, k, lift) => {
  if (k <= 0.02) return;
  const x = C.hx + C.m * 0.55, y = C.hy + 0.35, z = C.hz + 3.35 + lift;
  g.poly({ x, y, z, r: 0.55, sq: 1.35, n: 4, rot: TAU / 8, col: P.book, alpha: k });
  g.lineW(x - C.m * 0.28, y, z - 0.38, x - C.m * 0.28, y, z + 0.38, P.page, 2, k);
  g.lineW(x + C.m * 0.3, y, z - 0.36, x + C.m * 0.3, y, z + 0.36, P.black, 1, 0.8 * k);
  g.lineW(x - C.m * 0.28, y, z + 0.1, x + C.m * 0.3, y, z + 0.1, P.gold, 1, k);
};

// the boundary lines: four sides of a square, each drawn from one corner to the next, then a dashed circle
const square = (g, lt, C, k, flare) => {
  const c = [[-1, -1], [1, -1], [1, 1], [-1, 1]];
  for (let i = 0; i < 4; i++) {
    const a = c[i], b = c[(i + 1) % 4], u = EASE.out3(sat((lt - i * 0.12) / 0.5));
    const x0 = C.x + a[0] * HALF, y0 = C.y + a[1] * HALF * 0.62, x1 = C.x + b[0] * HALF, y1 = C.y + b[1] * HALF * 0.62;
    g.floorLine({ x0, y0, x1, y1, u, col: flare ? P.pale : P.white, w: 1, alpha: k, ticks: 1.3, node: P.gold, glow: flare ? P.gold : null });
  }
  const r = lerp(0.8, 3.0, EASE.out3(sat((lt - 0.3) / 0.6)));
  g.ring({ x: C.x, y: C.y, r, kind: 'dash', n: 22, frac: 0.45, rot: lt * 0.4, col: flare ? P.gold : P.silver, w: 1, alpha: 0.8 * k * sat((lt - 0.3) / 0.2) });
};

export default {
  id: 'referee', name: 'referee.refDoSomething', dur: T_END, tail: 2.6, pal: P,
  title: { t: 2.08, d: 0.72, text: 'REF DO SOMETHING!', scale: 2, y: 0.8, pal: ['#ffffff', P.gold], bar: P.black },

  // ---------------------------------------------------------------- the body: the whistle, the stance, the point
  body: {
    // the face: square to the side, a turn to the call, held
    face: [[0, 0.15], [T_STANCE, 0, 'io'], [T_POINT - 0.12, 0.2, 'io'], [T_POINT, -0.1, 'snap'], [T_END, 0]],
    lift: [[0, 0], [T_END, 0]],
    crouch: [[0, 0.2], [T_WHISTLE + 0.1, 0.1, 'snap'], [T_STANCE, 0.3, 'io'], [T_POINT - 0.1, 0.35], [T_POINT, 0.15, 'snap'], [T_BOOM - 0.04, 0.2], [T_BOOM + 0.05, 0.5, 'snap'], [2.6, 0.3, 'out3'], [T_END, 0.25]],
    drop: [[0, 0], [T_BOOM + 0.05, 0.18, 'snap'], [2.6, 0, 'out3']],
    lf: [[0, 0], [T_STANCE, 0.1, 'io'], [T_POINT, 0.3, 'snap'], [T_BOOM, 0.25], [2.6, 0.1, 'io']],
    twist: [[0, 0], [T_STANCE, -0.15, 'io'], [T_POINT - 0.1, -0.3, 'io'], [T_POINT, 0.35, 'snap'], [T_BOOM, 0.3], [T_END, 0.05, 'io']],
    nod: [[0, 0.05], [T_WHISTLE + 0.08, -0.25, 'snap'], [0.4, -0.1], [T_STANCE, 0.05, 'io'], [T_POINT, -0.15, 'snap'], [T_BOOM, -0.2], [2.6, 0, 'io']],
    wide: [[0, 0.3], [T_STANCE, 0.6, 'snap'], [T_POINT, 0.65], [T_BOOM + 0.05, 0.85, 'snap'], [2.6, 0.6, 'out3'], [T_END, 0.5]],
    jit: [[0.2, 0], [T_POINT - 0.02, 0.01], [T_POINT, 0.03, HOLD], [T_BOOM - 0.02, 0.05], [T_BOOM, 0.08, HOLD], [T_BOOM + 0.1, 0.02], [2.6, 0.005], [T_END, 0]],
    // the strong hand: up to the whistle, down to the hip, then out - the point - and held
    hS: [[0, [0.3, 0.3, -1.6]], [T_WHISTLE + 0.06, [0.35, 0.05, 0.05], 'snap'], [0.42, [0.35, 0.05, 0.05]], [T_STANCE, [0.15, 0.45, -1.9], 'io'], [T_POINT - 0.12, [0.0, 0.55, -1.5], 'io'], [T_POINT, [1.5, 0.2, 0.25], 'snap'], [T_BOOM, [1.55, 0.2, 0.3]], [2.6, [1.3, 0.25, -0.1], 'out3'], [T_END, [0.5, 0.35, -1.4], 'io']],
    // the off hand: the rulebook out in front of the chest from the stance on
    hW: [[0, [0.25, 0.35, -1.7]], [T_STANCE - 0.1, [0.6, 0.15, -1.1], 'io'], [T_POINT, [0.65, 0.15, -0.95], 'snap'], [T_BOOM + 0.05, [0.7, 0.2, -0.85], 'snap'], [T_END, [0.6, 0.2, -1.1], 'io']],
    pS: [[0, 1], [T_END, 1]], pW: [[0, 1], [T_END, 1]],
    fS: [[0, [0.05, 0.5, 0]], [T_STANCE, [0.1, 0.85, 0], 'snap'], [T_POINT, [0.25, 0.85, 0], 'snap'], [T_BOOM + 0.05, [0.2, 1.0, 0], 'snap'], [T_END, [0.1, 0.85, 0], 'io']],
    fW: [[0, [-0.05, 0.5, 0]], [T_STANCE, [-0.1, 0.85, 0], 'snap'], [T_POINT, [-0.15, 0.85, 0], 'snap'], [T_BOOM + 0.05, [-0.15, 1.0, 0], 'snap'], [T_END, [-0.1, 0.85, 0], 'io']],
    fSon: [[0, 0], [0.3, 1], [T_END - 0.2, 1], [T_END, 0]], fWon: [[0, 0], [0.3, 1], [T_END - 0.2, 1], [T_END, 0]],
  },

  // ---------------------------------------------------------------- the camera: in on the whistle, a punch on the call
  lens: {
    follow: 0.65, followZ: 0.35,
    z: [[0, 1], [0.35, 1.6, 'out3'], [T_POINT - 0.1, 1.75, 'io'], [T_POINT, 1.95, 'snap'], [T_BOOM - 0.02, 2.0], [T_BOOM + 0.04, 1.55, 'snap'], [2.55, 1.4, 'out3'], [2.88, 1, 'io']],
    ox: [[0, 0], [T_POINT, 0.03, 'snap'], [2.88, 0]],
    oy: [[0, 0], [0.35, 0.04, 'out3'], [T_BOOM + 0.04, 0.07, 'snap'], [2.88, 0]],
    roll: [[0, 0], [T_WHISTLE + 0.05, 0.4, 'snap'], [0.4, 0, 'io'], [T_POINT, -0.6, 'snap'], [T_BOOM + 0.04, 0.8, 'snap'], [2.55, 0, 'out3']],
    fz: [[0, 3.2], [T_POINT, 3.0, 'snap'], [T_END, 3.1]],
  },
  shake: [
    { t: T_WHISTLE + 0.02, amp: 0.8, f: 22, d: 16 }, { t: T_POINT, amp: 1.6, f: 18, d: 12 },
    { t: T_BOOM + 0.02, amp: 5.5, f: 13, d: 7, f2: 26, roll: 0.8 },
  ],

  // ---------------------------------------------------------------- light: the court goes dark, white light on him
  stage: {
    col: '#08080a',
    dark: [[0, 0], [0.45, 0.55, 'out3'], [1.2, 0.85, 'io'], [T_BOOM, 0.6, HOLD], [2.4, 0.8, 'out3'], [2.7, 0.45], [2.88, 0, 'io']],
    pool: [[0, 60], [0.45, 34], [T_POINT, 26, 'io'], [T_BOOM, 46, HOLD], [2.55, 40], [2.88, 80]],
    bars: [[0, 0], [0.2, 0.1, 'out5'], [2.7, 0.1], [2.88, 0, 'io']],
    rimCol: P.pale, rim: [[0, 0], [0.4, 0.8], [T_POINT, 1, HOLD], [T_BOOM, 1, HOLD], [2.55, 0.5], [2.88, 0]],
    floorCol: P.silver, floor: [[0, 0], [0.6, 0.45], [T_POINT, 0.7, HOLD], [T_BOOM, 1, HOLD], [2.45, 0.4], [2.88, 0]],
    floorR: [[0, 1.5], [1.2, 3.4, 'io'], [T_POINT, 4.0, HOLD], [T_BOOM, 8, HOLD], [2.88, 6]],
    vignCol: '#050506', vign: [[0, 0], [0.25, 0.7], [2.7, 0.7], [2.88, 0]],
  },
  aura: {
    k: [[0.2, 0], [0.8, 0.4, 'in'], [T_POINT, 0.7, 'snap'], [T_BOOM, 1.15, HOLD], [2.45, 0.75, 'out'], [2.86, 0, 'io']],
    h: 16, amp: 1.2, speed: 1.4, side: 3, w: 2, alpha: 0.75, cols: [P.core, P.pale, P.white, P.gold, P.silver, P.steel],
  },
  flash: [{ t: T_WHISTLE, d: 0.03, col: '#ffffff', a: 0.2 }, { t: T_POINT + 0.01, d: 0.03, col: '#ffffff', a: 0.3 }, { t: T_BOOM, d: 0.05, col: '#fff7e0', a: 0.6 }],
  impact: [{ t: T_BOOM + 0.04, d: 0.1, n: 24, frames: [{ bg: P.white, sil: P.black, lines: P.gold }, { bg: P.black, sil: '#ffffff', lines: P.silver }] }],
  lines: [{ t: T_BOOM + 0.14, d: 0.32, col: P.pale, n: 26, inner: 0.45, a: 0.5 }],

  cues: [
    { t: T_WHISTLE, sfx: 'live.referee.whistle', v: 1 },
    { t: T_STANCE, sfx: 'live.referee.stance', v: 0.8 },
    { t: 0.55, sfx: 'live.referee.lines', v: 0.85 },
    { t: T_POINT, sfx: 'live.referee.call', v: 1 },
    { t: T_BOOM, sfx: 'live.referee.boom', v: 1 },
    { t: T_BOOM + 0.05, ghost: { col: P.gold, tint: 0.6, life: 0.3, alpha: 0.5, add: true }, at: T_POINT + 0.1 },
  ],

  fx: [
    // -- a pale pool under his feet
    { t: 0.1, d: 2.75, pass: 'ground', tag: 'ground', fn: (g, lt, C) => {
      const k = sat(lt / 0.8) * (1 - sat((lt - 2.45) / 0.3)), r = lerp(0.8, 3.0, EASE.out3(sat(lt / 1.2)));
      g.pool({ x: C.x, y: C.y, r, col: P.silver, alpha: 0.3 * k, dither: true });
      g.pool({ x: C.x, y: C.y, r: r * 0.5, col: P.black, alpha: 0.45 * k, dither: true });
    } },
    // -- the whistle: a short sharp ring off his hand (no smoke, no picture)
    { t: T_WHISTLE, d: 0.35, pass: 'front', tag: 'waves', fn: (g, lt, C) => {
      g.glint({ x: C.hx + C.m * 0.35, y: C.hy, z: C.hz + 4.9, lt, dur: 0.25, r: 5, col: P.core, glow: P.pale });
      g.ring({ x: C.hx + C.m * 0.35, y: C.hy, z: C.hz + 4.9, r: lerp(0.3, 1.6, EASE.out3(sat(lt / 0.3))), sq: 1, kind: 'dash', n: 10, frac: 0.5, col: P.white, w: 1, alpha: 0.9 * (1 - sat(lt / 0.32)) });
    } },
    // -- the boundary lines draw themselves (0.45 - 2.5), flare gold at the boom, fade
    { t: 0.45, d: 2.1, pass: 'ground', tag: 'props', fn: (g, lt, C) => {
      const at = lt + 0.45, flare = at > T_BOOM && at < T_BOOM + 0.35;
      square(g, lt, C, sat(lt / 0.15) * (1 - sat((at - 2.3) / 0.25)), flare);
    } },
    // -- the rulebook in his off hand (from the stance), a lift on the call
    { t: T_STANCE - 0.1, d: T_END - T_STANCE + 0.1, pass: 'front', tag: 'props', fn: (g, lt, C) => {
      const at = lt + T_STANCE - 0.1;
      book(g, C, sat(lt / 0.12) * (1 - sat((at - 2.7) / 0.15)), at > T_POINT ? 0.12 * sat((at - T_POINT) / 0.06) : 0);
    } },
    // -- white-gold light gathering in (0.7 - 1.95)
    { t: 0.7, d: 1.25, pass: 'split', tag: 'energy', fn: (g, lt, C) => g.gather({ x: C.x, y: C.y, z: 1.4, lt, n: 22, seed: C.seed + 2, loop: 0.4, until: 1.05, dur: [0.25, 0.4], r: [3.5, 6.5], z0: [0.05, 0.5], swirl: 0.2, pow: 2.0, len: 0.1, cols: [P.core, P.pale, P.gold], split: true }) },
    // -- the call: a straight line of light along the floor in the direction he points
    { t: T_POINT, d: 0.6, pass: 'ground', tag: 'waves', fn: (g, lt, C) => g.floorLine({ x0: C.x + C.m * 0.8, y0: C.y, x1: C.x + C.m * 9, y1: C.y, u: EASE.out3(sat(lt / 0.15)), col: P.pale, w: 2, alpha: 1 - sat((lt - 0.3) / 0.3), glow: P.gold, dash: 0.6 }) },
    // -- the contraction (call -> boom): rings pulled IN to him
    { t: T_POINT + 0.02, d: T_BOOM - T_POINT, pass: 'split', tag: 'waves', fn: (g, lt, C) => g.wave({ x: C.x, y: C.y, lt, dur: T_BOOM - T_POINT - 0.02, r0: 6.5, r1: 0.8, ease: 'in3', w0: 1, w1: 3, cols: [P.silver, P.white, P.pale], split: true, glow: P.gold }) },
    // -- THE PULSE: a white-gold wave along the floor, a dashed silver one behind
    { t: T_BOOM, d: 0.5, pass: 'split', tag: 'waves', fn: (g, lt, C) => g.wave({ x: C.x, y: C.y, lt, dur: 0.45, r0: 0.6, r1: 12, w0: 4, cols: [P.core, P.pale, P.gold, P.steel], split: true, glow: P.gold, glowA: 0.45 }) },
    { t: T_BOOM + 0.07, d: 0.55, pass: 'split', tag: 'waves', fn: (g, lt, C) => g.wave({ x: C.x, y: C.y, lt, dur: 0.5, r0: 0.6, r1: 14, w0: 2, cols: [P.silver, P.steel, P.black], kind: 'dash', n: 28, frac: 0.5, rot: lt * 1.4, split: true }) },
    { t: T_BOOM, d: 0.5, pass: 'front', tag: 'light', fn: (g, lt, C) => { const k = 1 - sat(lt / 0.5); g.glow(C.x, C.y, 0.5, 56 * (0.5 + 0.5 * k), P.gold, 0.6 * k, 0.8, 4); g.glow(C.x, C.y, 0.4, 18 * k + 3, P.core, k, 0.8); } },
    { t: T_BOOM, d: 0.6, pass: 'split', tag: 'sparks', fn: (g, lt, C) => g.parts({ x: C.x, y: C.y, z: 0.2, lt, n: 22, seed: C.seed + 4, shape: 'streak', speed: [10, 22], up: [2, 7], grav: 24, drag: 3, ysq: 0.62, life: [0.2, 0.42], len: 0.04, cols: [P.core, P.pale, P.gold], split: true }) },
    // -- after the pulse: gold glints at the square's corners
    { t: T_BOOM, d: 0.8, pass: 'ground', tag: 'ground', fn: (g, lt, C) => {
      [[-1, -1], [1, -1], [1, 1], [-1, 1]].forEach(([a, b], i) => g.glint({ x: C.x + a * HALF, y: C.y + b * HALF * 0.62, z: 0.1, lt: lt - 0.08 - i * 0.04, dur: 0.3, r: 3, col: P.pale, glow: P.gold }));
    } },
  ],

  sounds: {
    // the whistle: two close sines with a fast warble, sharp attack
    'live.referee.whistle': (s) => {
      const a = s.osc('sine', 2950, 2950, 0.42, { gain: 0.09, attack: 0.005 }), b = s.osc('sine', 3120, 3120, 0.42, { gain: 0.06, attack: 0.005 });
      if (a && s.trem) s.trem(a, 38, 0.6); if (b && s.trem) s.trem(b, 38, 0.6);
      s.noise(0.4, { type: 'bandpass', f0: 3000, q: 4, gain: 0.05, attack: 0.005 });
      return 0.45;
    },
    // the stance: a shoe plant
    'live.referee.stance': (s) => { s.osc('square', 2900, 2500, 0.05, { gain: 0.03, lp: 4200 }); s.osc('sine', 130, 70, 0.15, { gain: 0.3, attack: 0.002 }); return 0.2; },
    // the lines drawing: a dry climbing scratch
    'live.referee.lines': (s) => { s.sweep(400, 1800, 0.9, { gain: 0.06, q: 3, attack: 0.1 }); s.noise(0.9, { type: 'highpass', f0: 4200, gain: 0.015, attack: 0.2 }); return 0.95; },
    // the call: a short whistle blast and a thump
    'live.referee.call': (s) => {
      const a = s.osc('sine', 3050, 3050, 0.16, { gain: 0.08, attack: 0.003 });
      if (a && s.trem) s.trem(a, 40, 0.5);
      s.osc('sine', 110, 50, 0.25, { gain: 0.45, attack: 0.002 });
      return 0.3;
    },
    // the pulse: a deep blast, a roll and a bright chord
    'live.referee.boom': (s) => {
      s.noise(0.04, { type: 'highpass', f0: 2400, gain: 0.5, attack: 0.0005 });
      s.osc('sine', 90, 30, 0.85, { gain: 0.8, attack: 0.003 });
      s.noise(0.9, { type: 'lowpass', f0: 500, f1: 200, gain: 0.2, attack: 0.01 });
      s.bell(1319, 0.9, { gain: 0.045, index: 0.8, ratio: 2, at: 0.06 });
      return 1.1;
    },
  },
};
