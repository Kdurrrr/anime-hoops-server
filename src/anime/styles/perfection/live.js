// PERFECTION's Awakening, "YOU'RE EITHER PERFECT OR YOU'RE NOT", as a live cinematic with the real player, and his
// live ultimate overlay. Pure data + draw functions, registered by registerLive(anime) from the Style's install() -
// the page only. Nothing in src/anime/live is edited. Presentation only: no body, ball or score is touched.
//
// (q14) The idea: PRECISION, NOTHING WASTED. Every beat lands on one grid (0.15 s ticks), the camera moves only in
// exact steps (critically damped, never a roll, never a shake), and the body makes the fewest, cleanest moves: one
// step into a square stance, one arm raised level, two diagonal cuts, then absolute stillness.
// Observed (pNu5JyAP5Sw 04:22-05:15, quality/research/perfection.md): the camera lifts to a high wide shot; purple-blue
// mist on the floor; a cyan/magenta dome; a ring of spiked green energy (a sawtooth crown) spinning flat round him over
// a purple floor glow - the signature; cyan floor lightning; a white flash; magenta + cyan slash streaks.
// The six phases (2.8 s, the hold):
//   ESTABLISHMENT 0 - 0.45    a high wide frame on 'pair:rim' (z 0.72): him and the basket he will own; still
//   ANTICIPATION  0.45 - 0.9  one exact step out into a square stance (a foot plant: a tick); the arms come straight
//                             down; the sawtooth crown draws itself round him tooth by tooth, over a violet floor glow
//   ESCALATION    0.9 - 1.6   the crown turns; a thin cyan dome flickers over him; a floor bolt strikes in on each
//                             tick (four, pitch rising); his strong arm rises level, pointing; the hips turn a quarter
//   CLIMAX        1.62        TWO CUTS: the strong hand cuts down one diagonal, the weak hand up the other - a magenta
//                             and a cyan slash cross through him; the crown snaps tight and locks; THE LOCK: the
//                             world drains to grey and a measuring grid (1 ft squares, the axes through him bright)
//                             snaps onto the floor from his feet with four registration corners closing on it - held
//                             still to 1.86 (no flash, no flat frame, no radial lines)
//   AFTERMATH     1.75 - 2.45 he stands perfectly still, chin up; the crown ticks round one tooth at a time (clockwork)
//                             and the camera steps back to him and the rim
//   RETURN        2.45 - 2.8  home
// Its own: the stepped camera (no roll or shake at all), the 20-tooth crown, the dome, the crossed slash, the grid, and a
// metronome of pure tones that resolves into a chord.
import { registerLiveScript } from '../../live/scripts/index.js';
import { registerUlt } from '../../live/ult.js';
import { TAU, sat, lerp, qa, hsh } from '../../live/kit.js';
import { AWAKEN } from './config.js';

const P = { core: '#FFFFFF', hot: '#E8FFE0', mid: '#7CFF4A', deep: '#1E7A3C', gold: '#FFD23C', pink: '#FF4FC8', cyan: '#5CF2FF', violet: '#6A2AB0', ink: '#050A07', dark: '#0E1A12', bright: '#7CFF4A' };
const DUR = AWAKEN.hold;                                             // 2.8
const GRID = 0.15;                                                   // every beat on this grid
const T_WIDE = 0.38, T_STEP = 0.6, T_DRAW = 0.6, T_TURN = 0.9, TICKS = [1.05, 1.2, 1.35, 1.5], T_CUT = 1.62, T_CUT2 = 1.67, T_TITLE = 1.8;
const GSQ = 0.62, N_TEETH = 20;
const T_LOCK_END = 1.86, GRID_N = 6;                               // the lock holds to 1.86; the grid is 2 x 6 ft
const REST = [0.2, 0.5, -1.9], SIDE = [0.05, 0.36, -1.9];
const J = {};
const jt = (C, name, z) => (C.joint ? C.joint(name, J) : { x: C.hx, y: C.hy, z });

// ---------------------------------------------------------------- his own marks
// the sawtooth crown: n teeth leaning one way (a slow ramp out to the tip, a straight drop back), flat on the floor
function crown(g, x, y, R, n, rot, h, col, a, drawn = 1, w = 1, z = 0.04) {
  if (!(a > 0.02)) return;
  const back = g.pass === 'back';
  for (let i = 0; i < n; i++) {
    if (i >= Math.floor(drawn * n + 1e-6)) break;
    const b0 = rot + (i / n) * TAU, b1 = rot + ((i + 1) / n) * TAU;
    if ((Math.sin((b0 + b1) / 2) < 0) !== back) continue;
    const x0 = x + Math.cos(b0) * R, y0 = y + Math.sin(b0) * R * GSQ, xt = x + Math.cos(b1) * (R + h), yt = y + Math.sin(b1) * (R + h) * GSQ, x1 = x + Math.cos(b1) * R, y1 = y + Math.sin(b1) * R * GSQ;
    g.lineW(x0, y0, z, xt, yt, z, col, w, a);
    g.lineW(xt, yt, z, x1, y1, z, col, w, a);
  }
}
// where the crown is at T: drawn tooth by tooth from T_DRAW, turning through the escalation, snapped tight at the cut,
// then turned one tooth per grid tick (clockwork)
function crownAt(T) {
  const drawn = sat((T - T_DRAW) / 0.3);
  const step = TAU / N_TEETH;
  let rot = -Math.PI / 2;
  if (T > T_TURN) rot += Math.min(T, T_CUT) - T_TURN;                                     // 1 rad/s while it builds
  if (T > T_CUT) rot = Math.round(rot / step) * step + Math.floor((T - T_CUT) / GRID) * step * 0.5;   // locked, then ticks
  const R = T < T_CUT ? 3.3 : lerp(3.3, 2.1, sat((T - T_CUT) / 0.05));
  const h = T < T_CUT ? 0.7 : 0.85;
  return { drawn, rot, R, h };
}
// the dome: a thin cyan outline over him (its contour and two latitude rings), flickering on a fixed pattern
function dome(g, x, y, R, a, T, seed) {
  if (!(a > 0.02) || hsh(seed, Math.floor(T * 16), 1) < 0.22) return;
  if (g.pass === 'back') g.ring({ x, y, z: 0, r: R, sq: 0.95, w: 1, col: P.cyan, alpha: a, split: true, glow: P.cyan, glowA: 0.35 });   // the contour (the upper half)
  for (const zf of [0.5, 0.82]) g.ring({ x, y, z: R * zf * 0.95, r: R * Math.sqrt(1 - zf * zf), w: 1, col: zf < 0.6 ? P.cyan : P.pink, alpha: a * 0.8, split: true });
}
// one clean slash: a straight line that draws itself across (0.05 s), holds, then thins out; a white core
function slash(g, x0, y0, z0, x1, y1, z1, col, lt) {
  const u = sat(lt / 0.05), k = 1 - sat((lt - 0.2) / 0.3); if (k <= 0) return;
  const xe = lerp(x0, x1, u), ye = lerp(y0, y1, u), ze = lerp(z0, z1, u);
  g.lineW(x0, y0, z0, xe, ye, ze, col, lt < 0.2 ? 3 : 2, k);
  g.lineW(x0, y0, z0, xe, ye, ze, P.core, 1, k);
}

// THE LOCK (the climax picture): a measuring grid snaps onto the floor round him - 1 ft squares (foreshortened like
// the crown), drawn out from his feet in one tick, the two lines through him bright - with four registration corners
// closing on the square. Exact, still, colourless: everything measured, nothing wasted.
function lockGrid(g, x, y, lt) {
  const grow = 1 - Math.pow(1 - sat(lt / 0.06), 3), a = lt < 0.24 ? 1 : 1 - sat((lt - 0.24) / 0.36);
  if (a <= 0.02) return;
  const N = GRID_N, L = N * grow;
  for (let i = -N; i <= N; i++) {
    if (Math.abs(i) > L + 1e-6) continue;
    const axis = i === 0, col = axis ? P.core : P.mid, w = axis ? 1 : 1, k = axis ? a : a * (0.75 - 0.4 * Math.abs(i) / N);
    g.lineW(x + i, y - L * GSQ, 0, x + i, y + L * GSQ, 0, col, w, k);                       // the lines across
    g.lineW(x - L, y + i * GSQ, 0, x + L, y + i * GSQ, 0, col, w, k);                       // the lines along
  }
  // the registration corners: L marks closing from 1.5 ft out onto the square's corners
  const R = N + 1.5 * (1 - grow), c = 1.2;
  for (const sx of [-1, 1]) for (const sy of [-1, 1]) {
    const cx = x + sx * R, cy = y + sy * R * GSQ;
    g.lineW(cx, cy, 0, cx - sx * c, cy, 0, P.core, 2, a);
    g.lineW(cx, cy, 0, cx, cy - sy * c * GSQ, 0, P.core, 2, a);
  }
}

const script = {
  id: 'perfection', name: AWAKEN.cine, dur: DUR, tail: 1.8, pal: P,
  title: { t: T_TITLE, d: 0.85, text: AWAKEN.name, scale: 2, y: 0.8, pal: ['#ffffff', P.mid], bar: P.violet },

  // ---------------------------------------------------------------- the body: few moves, exact, then still
  body: {
    face: [[0, 0], [T_TURN, 0], [1.5, 0.45, 'crit'], [1.6, 0.45], [T_CUT, 0.18, 'snap'], [2.45, 0.18], [2.78, 0, 'io']],
    turn: [[0, 0], [0.3, 0.42, 'crit'], [T_TURN, 0.42], [1.2, 0, 'crit'], [DUR, 0]],
    crouch: [[0, 0.1], [0.45, 0.1], [0.53, 0.24, 'io'], [T_STEP + 0.05, 0.14, 'out3'], [1.52, 0.18], [T_CUT, 0.34, 'snap'], [1.76, 0.02, 'out3'], [2.5, 0.02], [DUR, 0.05]],
    wide: [[0, 0], [0.48, 0], [T_STEP + 0.05, 0.36, 'out3'], [2.5, 0.36], [DUR, 0]],
    lf: [[0, 0], [1.52, 0.04], [T_CUT, 0.2, 'snap'], [1.76, 0, 'out3']],
    nod: [[0, 0.1], [0.45, 0], [1.6, 0], [T_CUT, 0.15, 'snap'], [1.82, -0.14, 'out3'], [2.5, -0.14], [DUR, 0]],
    hip: [[0, 0], [T_TURN, 0], [1.5, 0.4, 'crit'], [T_CUT, -0.34, 'snap'], [1.76, 0, 'out3']], hipFollow: 1,
    // the arms: straight down at the sides on the step; the strong arm raised level, pointing; the two cuts; down
    hS: [[0, REST], [0.55, SIDE, 'crit'], [T_TURN, SIDE], [1.45, [1.3, 0.22, 0.05], 'crit'], [1.57, [1.15, 0.65, 0.65]], [T_CUT, [0.7, -0.85, -0.9], 'snap'], [1.8, SIDE, 'out3'], [2.5, SIDE], [DUR, REST]],
    hW: [[0, REST], [0.55, SIDE, 'crit'], [1.6, SIDE], [T_CUT, [0.45, 0.3, -1.25]], [T_CUT2, [0.9, -0.55, 0.75], 'snap'], [1.86, SIDE, 'out3'], [2.5, SIDE], [DUR, REST]],
    pS: [[0, 0]], pW: [[0, 0]],
    // one step: the weak foot out to a square stance, planted on the grid
    fW: [[0, [-0.05, 0.5, 0]], [0.48, [-0.05, 0.5, 0]], [0.54, [0, 0.66, 0.32], 'out3'], [T_STEP, [0, 0.8, 0], 'in3'], [2.5, [0, 0.8, 0]], [DUR, [-0.05, 0.5, 0]]],
    fS: [[0, [0.05, 0.5, 0]], [0.48, [0.05, 0.5, 0]], [T_STEP, [0.05, 0.8, 0]], [2.5, [0.05, 0.8, 0]], [DUR, [0.05, 0.5, 0]]],
    fSon: [[0, 0], [0.3, 1], [2.5, 1], [DUR, 0]], fWon: [[0, 0], [0.3, 1], [2.5, 1], [DUR, 0]],
    ballOn: [[0, 0]], hair: 0.6,
  },

  // ---------------------------------------------------------------- the camera: exact steps, no roll, no shake
  lens: {
    follow: 0.8,
    z: [[0, 1], [T_WIDE, 0.72, 'crit'], [0.88, 0.72], [1.0, 1.15, 'crit'], [1.18, 1.15], [1.3, 1.38, 'crit'], [1.46, 1.38], [1.58, 1.6, 'crit'], [T_CUT, 1.6], [T_CUT + 0.02, 1.88, 'snap'], [1.9, 1.52, 'crit'], [2.02, 1.52], [2.14, 0.9, 'crit'], [2.46, 0.9], [2.74, 1, 'crit']],
    target: [[0, 'hero'], [T_WIDE, 'pair:rim', 'crit'], [0.88, 'pair:rim'], [1.0, 'hero', 'crit'], [2.02, 'hero'], [2.14, 'pair:rim', 'crit'], [2.46, 'pair:rim'], [2.74, 'hero', 'crit']],
    fz: [[0, 3.0], [DUR, 3.0]],
  },
  kick: [{ t: T_CUT, amp: 2.2, dir: 'up', f: 13, damp: 0.7 }, { t: T_CUT2, amp: 1.6, dir: 'side', f: 13, damp: 0.7 }],

  // ---------------------------------------------------------------- light: a clean, lit stage (the least dark)
  stage: {
    col: '#040806',
    dark: [[0, 0], [T_WIDE, 0.3, 'crit'], [0.88, 0.45], [1.0, 0.76, 'crit'], [1.6, 0.8], [T_CUT, 0.48, 'hold'], [1.8, 0.76], [2.45, 0.6], [2.74, 0, 'io']],
    pool: [[0, 64], [1.0, 40, 'crit'], [1.6, 40], [T_CUT, 54, 'hold'], [2.74, 80]],
    bars: [[0, 0], [T_WIDE, 0.1, 'crit'], [2.5, 0.1], [2.74, 0, 'io']],
    rimCol: '#B8FF6A', rim: [[0, 0], [T_TURN, 0.6], [1.6, 0.7], [T_CUT, 1, 'snap'], [2.5, 0.6], [2.74, 0]],
    floorCol: P.violet, floor: [[0, 0], [T_DRAW, 0.4, 'crit'], [1.6, 0.5], [T_CUT, 0.75, 'snap'], [2.5, 0.35], [DUR, 0]],
    floorR: [[0, 3], [T_DRAW, 3.6], [T_CUT, 4.6, 'snap'], [DUR, 4]],
    vignCol: '#030604', vign: [[0, 0], [1.0, 0.45], [2.5, 0.45], [2.74, 0]],
    // THE LOCK: the world drains to grey on the cut (he keeps his colour), held while the grid stands, then back
    mono: [[0, 0], [1.6, 0], [T_CUT, 0.92, 'snap'], [T_LOCK_END, 0.92], [2.05, 0, 'io']],
  },
  // the aura: tight, fast, hardly moving (control)
  aura: {
    k: [[0, 0], [T_TURN, 0.25], [1.6, 0.5], [T_CUT, 1, 'snap'], [2.3, 0.6], [2.76, 0, 'io']],
    h: 8, amp: 0.35, speed: 2.4, side: 1, w: 1, alpha: 0.8, cols: [P.core, P.mid, P.deep],
  },
  lines: [],

  plant: { sfx: 'live.perfection.tick', v: 0.7, pitch: 0.75 },
  cues: [
    { t: 0.0, sfx: 'live.perfection.tone', v: 0.8 },
    { t: T_DRAW, sfx: 'live.perfection.draw', v: 0.8 },
    ...TICKS.map((t, i) => ({ t, sfx: 'live.perfection.tick', v: 0.75, pitch: [1, 1.125, 1.25, 1.5][i] })),
    { t: T_CUT - 0.01, sfx: 'live.perfection.cut', v: 1 },
    { t: T_TITLE, sfx: 'live.perfection.lock', v: 0.85 },
  ],

  // ---------------------------------------------------------------- effects
  fx: [
    // -- the violet floor glow, dithered, under the crown
    { t: 0.45, d: DUR - 0.45 + 1.4, pass: 'back', tag: 'ground', fn: (g, lt, C) => { const T = 0.45 + lt; g.pool({ x: C.x, y: C.y, r: lerp(0.8, 3.9, sat(lt / 0.3)), col: P.violet, alpha: 0.55 * (1 - sat((T - 2.5) / 1.3)), dither: true }); } },
    // -- the crown: drawn, turned, locked, ticking (and it stays a moment into the tail)
    { t: T_DRAW, d: DUR - T_DRAW + 1.2, pass: 'split', tag: 'energy', fn: (g, lt, C) => {
      const T = T_DRAW + lt, c = crownAt(T), a = 1 - sat((T - 2.6) / 1.1);
      crown(g, C.x, C.y, c.R, N_TEETH, c.rot, c.h, P.deep, a, c.drawn, 3);
      crown(g, C.x, C.y, c.R, N_TEETH, c.rot, c.h, T > T_CUT && T < T_CUT + 0.12 ? P.core : P.mid, a, c.drawn, 1);
    } },
    // each tooth arriving gets a one-pixel glint at its tip
    { t: T_DRAW, d: 0.36, pass: 'front', tag: 'light', fn: (g, lt, C) => { const c = crownAt(T_DRAW + lt), i = Math.floor(c.drawn * N_TEETH) - 1; if (i < 0 || c.drawn >= 1) return; const b = c.rot + ((i + 1) / N_TEETH) * TAU; g.glint({ x: C.x + Math.cos(b) * (c.R + c.h), y: C.y + Math.sin(b) * (c.R + c.h) * GSQ, z: 0.05, lt: 0.06, dur: 0.12, r: 3, col: P.core, glow: P.mid }); } },
    // -- the dome
    { t: T_TURN, d: T_CUT - T_TURN, pass: 'split', tag: 'energy', fn: (g, lt, C) => dome(g, C.x, C.y, 4.3, sat(lt / 0.15), T_TURN + lt, C.seed + 4) },
    // -- a floor bolt strikes in from the crown on each tick (four quarters, in order)
    ...TICKS.map((t, i) => ({ t, d: 0.14, pass: i === 0 || i === 1 ? 'back' : 'front', tag: 'lightning', fn: (g, lt, C) => {
      const b = [1.25, 1.75, 0.25, 0.75][i] * Math.PI, R = 3.9;                    // the quarters, in order
      g.bolt({ x0: C.x + Math.cos(b) * R, y0: C.y + Math.sin(b) * R * GSQ, z0: 0.05, x1: C.x + Math.cos(b) * 0.45, y1: C.y + Math.sin(b) * 0.45 * GSQ, z1: 0.05, seed: C.seed + 10 + i, regen: 0.05, disp: 0.14, depth: 3, branches: 1, w: lt < 0.05 ? 2 : 1, cols: [P.core, P.cyan, P.cyan], alpha: 1 - sat((lt - 0.06) / 0.08) });
    } })),
    // -- the green motes drawn straight in (no swirl: no wasted motion)
    { t: 0.95, d: 0.66, pass: 'split', tag: 'sparks', fn: (g, lt, C) => g.gather({ x: C.x, y: C.y, z: 2.6, lt, n: 16, seed: C.seed + 5, loop: GRID * 2, until: 0.5, dur: [0.22, 0.28], r: [4.4, 4.6], z0: [0.2, 4.5], swirl: 0, pow: 2, len: 0.07, cols: [P.deep, P.mid, P.hot], core: P.core, split: true }) },
    // -- THE LOCK (1.62 - 1.86): the measuring grid and its registration corners on the floor round him
    { t: T_CUT, d: 0.62, pass: 'back', tag: 'ground', fn: (g, lt, C) => lockGrid(g, C.x, C.y, lt) },
    // -- THE CUTS (1.62 / 1.67): a magenta and a cyan slash crossing through him, from the cutting hands
    { t: T_CUT, d: 0.5, pass: 'front', tag: 'light', fn: (g, lt, C) => slash(g, C.hx + 3.6, C.hy, 6.4, C.hx - 3.4, C.hy, -0.2, P.pink, lt) },
    { t: T_CUT2, d: 0.5, pass: 'front', tag: 'light', fn: (g, lt, C) => slash(g, C.hx - 3.6, C.hy, 6.2, C.hx + 3.4, C.hy, -0.2, P.cyan, lt) },
    { t: T_CUT, d: 0.2, pass: 'front', tag: 'light', fn: (g, lt, C) => { const h = jt(C, 'chest', 3); g.glint({ x: h.x, y: h.y, z: h.z, lt, dur: 0.18, r: 8, col: P.core, glow: P.mid }); } },
    // -- the clean ring: a 20-sided wave (exact, not jagged), and eight diamonds that stop dead
    { t: T_CUT, d: 0.42, pass: 'split', tag: 'waves', fn: (g, lt, C) => g.wave({ x: C.x, y: C.y, lt, dur: 0.4, r0: 1.5, r1: 7.5, w0: 2, w1: 1, ease: 'out5', kind: 'poly', n: N_TEETH, rot: 0.157, cols: [P.core, P.mid, P.deep], split: true, glow: P.mid, glowA: 0.2 }) },
    { t: T_CUT, d: 0.9, pass: 'split', tag: 'sparks', fn: (g, lt, C) => {
      const u = 1 - Math.pow(1 - sat(lt / 0.12), 3), a = 1 - sat((lt - 0.5) / 0.4);
      for (let i = 0; i < 8; i++) {
        const b = (i / 8) * TAU + Math.PI / 8, R = 1.6 + 2.6 * u, x = C.x + Math.cos(b) * R, y = C.y + Math.sin(b) * R * GSQ;
        if ((Math.sin(b) < 0) !== (g.pass === 'back')) continue;
        g.c.globalAlpha = qa(a); g.c.fillStyle = i % 2 ? P.mid : P.core;
        const px = Math.round(g.X(x)), py = Math.round(g.Y(y, 1.2)); g.c.fillRect(px - 1, py, 3, 1); g.c.fillRect(px, py - 1, 1, 3);
      }
      g.c.globalAlpha = 1;
    } },
    // -- after: a thin square ring of light under him (the stance he holds), gone with the tail
    { t: 1.8, d: DUR - 1.8 + 1.2, pass: 'ground', tag: 'ground', fn: (g, lt, C) => g.ring({ x: C.x, y: C.y, r: 0.95, w: 1, kind: 'poly', n: 4, rot: Math.PI / 4, col: P.mid, alpha: 0.7 * sat(lt / 0.1) * (1 - sat((lt - 0.9) / 1.0)) }) },
  ],
  sounds: {
    // pure tones in exact intervals: a fifth that swells, a tuned arpeggio, metronome ticks, two clean slices, a chord
    'live.perfection.tone': (s) => { s.osc('sine', 220, 220, 1.4, { gain: 0.05, attack: 0.5 }); s.osc('sine', 330, 330, 1.4, { gain: 0.035, attack: 0.6 }); return 1.4; },
    'live.perfection.draw': (s) => { s.arp([440, 660, 990, 1485], 0.075, { type: 'sine', gain: 0.05, dur: 0.18 }); s.noise(0.3, { type: 'highpass', f0: 7000, gain: 0.015, attack: 0.1 }); return 0.5; },
    'live.perfection.tick': (s) => { s.noise(0.006, { type: 'highpass', f0: 5200, gain: 0.16, attack: 0.0004 }); s.osc('sine', 1760, 1760, 0.06, { gain: 0.05 }); return 0.08; },
    'live.perfection.cut': (s) => { s.noise(0.07, { type: 'highpass', f0: 6500, f1: 2200, gain: 0.2, attack: 0.001 }); s.noise(0.07, { type: 'highpass', f0: 6500, f1: 2200, gain: 0.18, attack: 0.001, at: 0.05 }); s.osc('triangle', 1320, 660, 0.12, { gain: 0.06 }); s.osc('sine', 110, 55, 0.3, { gain: 0.22 }); return 0.34; },
    'live.perfection.lock': (s) => { for (const [f, g] of [[440, 0.04], [554.4, 0.03], [659.3, 0.03], [880, 0.025]]) s.osc('sine', f, f, 0.7, { gain: g, attack: 0.005 }); s.noise(0.006, { type: 'highpass', f0: 5200, gain: 0.12, attack: 0.0004 }); return 0.72; },
  },
};

// ---------------------------------------------------------------- the ultimate (Perfect Self Alley): exact geometry
// A small crown turns under him in ticks; the start draws the crown and four floor bolts strike in; a hit puts short
// magenta ticks on the ball; the finish is GEOMETRY: the crown snapped tight round the spot, a green two-tone blotch
// pattern dithered on the floor (observed), the crossed magenta/cyan slash at the rim, a 20-sided ring. No glint-
// shard burst, no jagged ring.
const it = (t, d, pass, fn, tag) => ({ t, d, pass, fn, tag });
function kit(P2) {
  const blotch = (g, x, y, lt, seed, a) => {
    for (let i = 0; i < 14; i++) {
      const ang = hsh(seed, i, 1) * TAU, d = 0.8 + hsh(seed, i, 2) * 3.6, r = 0.25 + hsh(seed, i, 3) * 0.45;
      g.pool({ x: x + Math.cos(ang) * d, y: y + Math.sin(ang) * d * GSQ, r: r * sat(lt / 0.12), col: i % 3 ? P2.mid : P2.deep, alpha: a, dither: i % 2 === 0 });
    }
  };
  return {
    stage: { dark: 0.42, pool: 48, rim: 0.7, rimCol: '#B8FF6A', floor: 0.3, floorCol: P2.violet },
    trail: { col: P2.mid, tint: 0.5, life: 0.16, alpha: 0.4, step: 2.4 },
    fx: [{ t: 0, pass: 'split', tag: 'energy', fn: (g, lt, C) => { if (C.env > 0.03) crown(g, C.hx, C.hy, 1.25, 16, Math.floor(lt / GRID) * (TAU / 32), 0.3, P2.mid, 0.85 * C.env, 1, 1); } }],
    start: () => [
      it(0, 0.9, 'split', (g, lt, C, b) => crown(g, b.x, b.y, 2.2, N_TEETH, -Math.PI / 2, 0.45, P2.mid, 1 - sat((lt - 0.6) / 0.3), sat(lt / 0.24), 1), 'energy'),
      ...[0, 1, 2, 3].map((i) => it(0.06 * i, 0.14, 'front', (g, lt, C, b) => { const a = Math.PI / 4 + i * (Math.PI / 2); g.bolt({ x0: b.x + Math.cos(a) * 2.6, y0: b.y + Math.sin(a) * 2.6 * GSQ, z0: 0.05, x1: b.x + Math.cos(a) * 0.4, y1: b.y + Math.sin(a) * 0.4 * GSQ, z1: 0.05, seed: b.seed + i, regen: 0.05, disp: 0.14, depth: 3, branches: 1, cols: [P2.core, P2.cyan, P2.cyan], alpha: 1 - sat((lt - 0.06) / 0.08) }); }, 'lightning')),
    ],
    step: () => [it(0, 0.26, 'ground', (g, lt, C, b) => g.ring({ x: b.x, y: b.y, r: 0.7 + lt, w: 1, kind: 'poly', n: 4, rot: Math.PI / 4, col: P2.mid, alpha: 1 - sat(lt / 0.26) }), 'waves')],
    hit: () => [
      it(0, 0.26, 'front', (g, lt, C, b) => { for (let i = 0; i < 3; i++) { const a = (i / 3) * TAU + 0.4; g.bolt({ x0: b.x, y0: b.y, z0: b.z + 3.4, x1: b.x + Math.cos(a) * 1.4, y1: b.y, z1: b.z + 3.4 + Math.sin(a) * 1.4, seed: b.seed + i, regen: 0.04, disp: 0.2, depth: 3, branches: 0, cols: [P2.core, P2.pink, P2.pink], alpha: 1 - sat((lt - 0.1) / 0.16) }); } }, 'lightning'),
      it(0, 0.3, 'ground', (g, lt, C, b) => g.wave({ x: b.x, y: b.y, lt, dur: 0.28, r0: 0.4, r1: 2.6, w0: 1, kind: 'poly', n: 8, cols: [P2.core, P2.mid] }), 'waves'),
    ],
    finish: () => [
      it(0, 1.8, 'ground', (g, lt, C, b) => blotch(g, b.x, b.y, lt, b.seed + 3, 0.7 * (1 - sat((lt - 1.1) / 0.7))), 'ground'),
      it(0, 1.5, 'split', (g, lt, C, b) => { const R = lerp(3.4, 2.0, sat(lt / 0.06)); crown(g, b.x, b.y, R, N_TEETH, Math.floor(lt / GRID) * (TAU / 40), 0.6, lt < 0.1 ? P2.core : P2.mid, 1 - sat((lt - 1.0) / 0.5), 1, lt < 0.1 ? 2 : 1); }, 'energy'),
      it(0, 0.5, 'front', (g, lt, C, b) => slash(g, b.x + 3, b.y, b.z + 6, b.x - 3, b.y, b.z + 0.5, P2.pink, lt), 'light'),
      it(0.05, 0.5, 'front', (g, lt, C, b) => slash(g, b.x - 3, b.y, b.z + 6, b.x + 3, b.y, b.z + 0.5, P2.cyan, lt), 'light'),
      it(0, 0.44, 'split', (g, lt, C, b) => g.wave({ x: b.x, y: b.y, lt, dur: 0.42, r0: 1, r1: 6.5, w0: 2, w1: 1, ease: 'out5', kind: 'poly', n: N_TEETH, cols: [P2.core, P2.mid, P2.deep], split: true, glow: P2.mid }), 'waves'),
    ],
    dash: () => [it(0, 0.4, 'ground', (g, lt, C, b) => g.floorLine({ x0: b.x, y0: b.y, x1: b.x1, y1: b.y1, u: sat(lt / 0.06), col: P2.mid, w: 1, ticks: 0.75, alpha: 1 - sat((lt - 0.1) / 0.3) }), 'waves')],
  };
}

let done = false;
export function registerLive(anime) {
  if (done) return script;
  done = true;
  registerLiveScript(script, [AWAKEN.cine]);
  try { anime?.live?.addScript?.(script); } catch (e) { anime?.layer?.report?.(e, 'perfection live sfx'); }
  registerUlt('perfection', kit, { impactFrames: false });
  return script;
}
export default script;
