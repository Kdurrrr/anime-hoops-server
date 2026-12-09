// VALENTINE's Awakening, "DOJYAAAAN!", with the real player (live cinematic; registered by index.js through
// registerLiveScript, script id = the Style id, length = the room's hold, AWAKEN.hold). (q14) The idea: OTHER
// DIMENSIONS ARE A STEP TO THE SIDE. He takes the pledge (the weak hand flat on his chest, chin up), and the world
// behind him tears along straight vertical seams with depth (a void between lit gold-pink lips). He steps to one side
// and back and to the other: each place he stood keeps a copy of him (re-posed stamps of his own sprite - never a
// drawn figure), and when he returns to the centre the copies MOVE WITH HIM, in sync. Then the climax is the
// DIMENSION FLIP: arms thrown wide, the seam behind him splits the whole frame top to bottom and the world turns over
// round his axis like a card - court, rim, the defender, all mirrored and hue-shifted to the other world - while he
// (and his copies, four now, in step) stays as he is. A beat later it turns back. No ring burst, no silhouette frame,
// the camera never rolls: it slides sideways with him (the lateral dolly is his camera).
//
// Six phases (2.9 s = awakening.hold):
//   ESTABLISHMENT 0 - 0.45   the pledge: low and wide on him, the court dimming to indigo
//   ANTICIPATION  0.45 - 1.05 three straight seams tear open behind him, one after another (0.5, 0.66, 0.82)
//   ESCALATION    1.05 - 1.85 step left (a copy stays), step right (a copy stays), back to the centre: the copies move
//                            with him; the camera dollies sideways after him and closes in
//   CLIMAX        1.9 - 2.04 the flip: arms wide, the frame-tall seam, the world turns over round him (0.07 + 0.07)
//   AFTERMATH     2.04 - 2.45 the other world: mirrored and pink, four copies in step with him, the title
//   RETURN        2.45 - 2.9 the world turns back, the copies fold into him, the seams close, light home
import { sat, lerp, EASE } from '../../live/kit.js';

const P = { core: '#fff6fa', pink: '#f07aae', pink2: '#c84f8a', lav: '#b9a2e8', gold: '#e8c25a', hot: '#fff0b8', ink: '#25184a', voidc: '#0c0718' };
const HOLD = 'hold';
const REST = [0.2, 0.5, -1.9];
const T_S1 = 0.5, T_S2 = 0.66, T_S3 = 0.82, T_L = 1.2, T_R = 1.42, T_C = 1.67, T_FLIP = 1.9, T_OTHER = 2.04, T_BACKF = 2.45, T_HOME = 2.59, DUR = 2.9;
const SEAM = [P.hot, P.pink2, P.voidc, P.core, P.ink];
const STEP = 2.2;                                  // the side step, ft (the copies' spacing)

// a straight vertical seam standing on the floor at (x, y), h ft tall
function vseam(g, x, y, h, open, w, lt, seed, alpha = 1) {
  if (open <= 0.02 || alpha <= 0.02) return;
  g.seam({ x0: x, y0: y, x1: x, y1: y - h * g.HZ, z: 0, open, w, cols: SEAM, lt, seed, alpha });
}
// the three seams behind him: fixed offsets from where he stands (screen-side, towards the camera's back)
const SEAMS = [[-3.6, -0.9, 13], [3.6, -0.9, 14], [0, -1.8, 17]];
// the dimension flip: the world behind him (everything drawn so far: the court, the defender, the veil) turned round
// the vertical axis through him. k = the horizontal scale (1 = as it is, 0 = edge-on, -1 = mirrored). Drawn in the
// 'back' pass, so his own body, his copies and the front effects come after it and stay as they are.
let BUF = null;
function flipWorld(g, C, k, tint) {
  const c = g.c, cv = c && c.canvas;
  if (!cv || !cv.width || typeof document === 'undefined' || typeof c.drawImage !== 'function') return;
  if (!BUF || BUF.width !== cv.width || BUF.height !== cv.height) { BUF = document.createElement('canvas'); BUF.width = cv.width; BUF.height = cv.height; }
  const b = BUF.getContext('2d');
  b.setTransform(1, 0, 0, 1, 0, 0); b.globalAlpha = 1; b.globalCompositeOperation = 'source-over'; b.clearRect(0, 0, BUF.width, BUF.height); b.drawImage(cv, 0, 0);
  const hx = Math.round(g.X(C.hx) - g.cam.x), kq = Math.round(k * 16) / 16;
  c.save();
  c.imageSmoothingEnabled = false;
  c.setTransform(1, 0, 0, 1, 0, 0); c.globalAlpha = 1; c.globalCompositeOperation = 'source-over';
  c.fillStyle = P.voidc; c.fillRect(0, 0, cv.width, cv.height);
  if (Math.abs(kq) > 0.01) { c.setTransform(kq, 0, 0, 1, hx * (1 - kq), 0); c.drawImage(BUF, 0, 0); }
  if (tint > 0.01) { c.setTransform(1, 0, 0, 1, 0, 0); c.globalCompositeOperation = 'color'; c.globalAlpha = tint; c.fillStyle = P.pink2; c.fillRect(0, 0, cv.width, cv.height); }
  c.restore();
  c.globalAlpha = 1; c.globalCompositeOperation = 'source-over';
}
const flipK = (T) => {
  if (T < T_FLIP) return 1;
  if (T < T_OTHER) { const u = (T - T_FLIP) / (T_OTHER - T_FLIP); return Math.cos(Math.PI * EASE.io(sat(u))); }
  if (T < T_BACKF) return -1;
  if (T < T_HOME) { const u = (T - T_BACKF) / (T_HOME - T_BACKF); return -Math.cos(Math.PI * EASE.io(sat(u))); }
  return 1;
};
// a copy: a stamp of his real sprite posed at `at`, offset dx ft (towards the side he faces)
const copy = (t, at, dx, col, life, hold, alpha = 0.7, vx = 0) => ({ t, ghost: { col, tint: 0.4, life, alpha, hold, dx, dy: 0, vx, vy: 0 }, at });
// copies in step with him: a fresh stamp of his CURRENT pose every 0.04 s at each offset, so they move as he moves
function inStep(t0, t1, dxs, col, alpha) {
  const out = [];
  for (let t = t0; t < t1 - 0.001; t += 0.04) for (let i = 0; i < dxs.length; i++) out.push(copy(+t.toFixed(3), +t.toFixed(3), dxs[i], Array.isArray(col) ? col[i] : col, 0.075, 0.04, alpha * (Math.abs(dxs[i]) > STEP + 0.1 ? 0.6 : 1)));
  return out;
}

export default {
  id: 'valentine', name: 'valentine.dojyaan', dur: DUR, tail: 1.6, pal: P,
  title: { t: T_OTHER - 0.02, d: 0.8, text: 'DOJYAAAAN!', scale: 2, y: 0.8, pal: ['#ffffff', P.pink], bar: P.ink },

  // ---------------------------------------------------------------- the body: the pledge, two side steps, arms wide
  body: {
    face: [[0, 0.1], [0.4, 0.05, 'io'], [T_L, 0.25, 'io'], [T_R, -0.15, 'io'], [T_C, 0.05, 'io'], [T_FLIP, 0, 'snap'], [DUR, 0.1, 'io']],
    crouch: [[0, 0.04], [0.3, 0.02, 'io'], [1.08, 0.04], [1.12, 0.16, 'io'], [T_L, 0.06, 'out3'], [1.3, 0.14, 'io'], [T_R, 0.06, 'out3'], [1.55, 0.14, 'io'], [T_C, 0.04, 'out3'], [T_FLIP - 0.06, 0.12, 'io'], [T_FLIP, 0.0, 'snap'], [T_BACKF, 0.02], [DUR, 0.04, 'io']],
    nod: [[0, 0], [0.3, -0.32, 'io'], [T_S3 + 0.1, -0.35], [T_C, -0.25, 'io'], [T_FLIP - 0.05, -0.1, 'io'], [T_FLIP, -0.42, 'snap'], [T_BACKF, -0.35], [DUR, -0.05, 'io']],
    lf: [[0, 0], [0.3, -0.12, 'io'], [T_C, -0.1, 'io'], [T_FLIP, -0.22, 'snap'], [T_BACKF, -0.18], [DUR, 0, 'io']],
    twist: [[0, 0], [0.3, -0.1, 'io'], [T_L, 0.12, 'io'], [T_R, -0.12, 'io'], [T_C, 0, 'io'], [DUR, 0]],
    wide: [[0, 0.22], [0.3, 0.3, 'io'], [T_FLIP, 0.3], [T_FLIP + 0.02, 0.55, 'snap'], [T_BACKF, 0.5], [DUR, 0.25, 'io']],
    jit: [[0, 0], [DUR, 0]],
    // the side steps: left, right, centre (the body moves; the copies stay where he stood)
    slide: [[0, [0, 0]], [1.08, [0, 0]], [T_L, [-STEP, 0], 'out3'], [1.3, [-STEP, 0]], [T_R, [STEP, 0], 'io3'], [1.55, [STEP, 0]], [T_C, [0, 0], 'out3'], [DUR, [0, 0]]],
    // the strong hand keeps the ball low at the hip; the weak hand is the pledge (flat on the chest), then both arms
    // are thrown wide for the flip, held, and come home
    hS: [[0, [0.25, 0.4, -1.5]], [0.4, [0.3, 0.45, -1.3], 'io'], [T_FLIP - 0.04, [0.25, 0.4, -1.4]], [T_FLIP + 0.02, [0.3, 1.25, 0.5], 'snap'], [T_BACKF, [0.3, 1.2, 0.45]], [DUR, [0.25, 0.4, -1.5], 'io']],
    hW: [[0, REST], [0.38, [0.42, 0.2, -0.45], 'io'], [T_C, [0.42, 0.2, -0.45]], [T_FLIP - 0.04, [0.4, 0.1, -0.6], 'io'], [T_FLIP + 0.02, [0.3, -1.25, 0.5], 'snap'], [T_BACKF, [0.3, -1.2, 0.45]], [DUR, REST, 'io']],
    pS: [[0, 1]], pW: [[0, 3], [0.38, 1], [T_FLIP, 1], [T_FLIP + 0.02, 3], [DUR, 3]],
    fS: [[0, [0.1, 0.42, 0]], [T_FLIP, [0.1, 0.42, 0]], [T_FLIP + 0.02, [0.15, 0.6, 0], 'snap'], [T_BACKF, [0.15, 0.6, 0]], [DUR, [0.1, 0.42, 0], 'io']],
    fW: [[0, [-0.1, 0.42, 0]], [T_FLIP, [-0.1, 0.42, 0]], [T_FLIP + 0.02, [-0.15, 0.6, 0], 'snap'], [T_BACKF, [-0.15, 0.6, 0]], [DUR, [-0.1, 0.42, 0], 'io']],
    fSon: [[0, 0], [0.2, 1], [2.7, 1], [DUR, 0]], fWon: [[0, 0], [0.2, 1], [2.7, 1], [DUR, 0]],
  },

  // ---------------------------------------------------------------- the camera: low and wide, it SLIDES with him
  lens: {
    follow: 0.35, followZ: 0.2,
    z: [[0, 1], [0.4, 0.92, 'io'], [T_S3 + 0.1, 1.08, 'io'], [T_C, 1.25, 'io'], [T_FLIP - 0.02, 1.42, 'io'], [T_FLIP, 1.3, HOLD], [T_BACKF, 1.26], [T_HOME + 0.05, 1.12, 'io'], [DUR - 0.05, 1, 'io']],
    target: [[0, 'hero'], [DUR - 0.1, 'hero']],
    ox: [[0, 0], [1.08, 0], [T_L + 0.1, -0.9, 'io'], [1.32, -0.9], [T_R + 0.1, 0.9, 'io'], [1.57, 0.9], [T_C + 0.12, 0, 'io'], [DUR, 0]],
    oy: [[0, 0.3], [0.4, 0.15, 'io'], [T_C, 0, 'io'], [DUR, 0]],
    roll: [[0, 0], [DUR, 0]],
    fz: [[0, 2.6], [0.4, 2.4, 'io'], [T_FLIP, 3.2, 'io'], [T_BACKF, 3.2], [DUR, 3, 'io']],
  },
  kick: [{ t: T_L, amp: 1.5, dir: 'side', f: 12 }, { t: T_R, amp: 1.5, dir: Math.PI, f: 12 }, { t: T_FLIP + 0.07, amp: 4, dir: 'side', f: 9, damp: 0.5 }, { t: T_HOME - 0.07, amp: 2.5, dir: Math.PI, f: 9 }],

  // ---------------------------------------------------------------- light: indigo court, a pink floor glow, gold rim
  stage: {
    col: '#0a0714',
    // thin bars held through the whole run: the HUD steps aside on the bars too, so it no longer shows for a frame
    // where the zoom passes through 1 - 1.12 (its fade ramp) between the pull-out and the push-in (review r3)
    bars: [[0, 0], [0.22, 0.04, 'io'], [DUR - 0.2, 0.04], [DUR - 0.04, 0, 'io']],
    dark: [[0, 0], [0.45, 0.5, 'io'], [T_S3, 0.62], [T_C, 0.7, 'io'], [T_FLIP, 0.74], [T_OTHER, 0.4, 'io'], [T_BACKF, 0.42], [T_HOME, 0.55, 'io'], [DUR - 0.04, 0, 'io']],
    pool: [[0, 80], [0.45, 46, 'io'], [T_C, 34], [T_FLIP, 30], [T_OTHER, 70, 'io'], [T_BACKF, 70], [DUR - 0.04, 90]],
    mono: [[0, 0], [DUR, 0]],
    rimCol: P.gold, rim: [[0, 0], [T_S1, 0.5], [T_C, 0.7], [T_FLIP, 1, HOLD], [T_BACKF, 0.8], [DUR - 0.04, 0]],
    floorCol: P.pink2, floor: [[0, 0], [T_S1, 0.3], [T_C, 0.5], [T_OTHER, 0.8, 'io'], [T_BACKF, 0.6], [DUR, 0]],
    floorR: [[0, 3], [T_C, 4], [T_OTHER, 6, 'io'], [DUR, 4]],
    vignCol: '#08050f', vign: [[0, 0], [0.45, 0.6, 'io'], [DUR - 0.3, 0.6], [DUR - 0.04, 0, 'io']],
  },
  // a thin pink-gold edge
  aura: {
    k: [[0, 0], [T_S1, 0.25], [T_C, 0.5], [T_FLIP - 0.01, 0.6], [T_FLIP, 1, HOLD], [T_BACKF, 0.7], [DUR - 0.05, 0, 'io']],
    h: 7, amp: 0.4, speed: 0.7, side: 1, w: 1, alpha: 0.6, cols: [P.core, P.gold, P.pink, P.lav, P.ink],
  },
  cues: [
    { t: 0.05, sfx: 'live.valentine.focus', v: 0.6 },
    { t: T_S1, sfx: 'live.valentine.seam', v: 0.6 },
    { t: T_S2, sfx: 'live.valentine.seam', v: 0.65, pitch: 1.12 },
    { t: T_S3, sfx: 'live.valentine.seam', v: 0.7, pitch: 0.89 },
    // the side steps: each place he stood keeps a copy of him (held a moment, then fading)
    { t: T_L, sfx: 'live.valentine.dup', v: 0.7 },
    copy(T_L, T_L, 0, P.pink, 0.5, 0.42, 0.7),
    { t: T_R, sfx: 'live.valentine.dup', v: 0.7, pitch: 1.19 },
    copy(T_R, T_R, 0, P.gold, 0.3, 0.22, 0.7),
    // back in the centre: the two copies move WITH him
    ...inStep(T_C, T_FLIP, [-STEP, STEP], [P.pink, P.gold], 0.6),
    { t: T_FLIP - 0.32, sfx: 'live.valentine.swell', v: 0.8 },
    { t: T_FLIP, sfx: 'live.valentine.flip', v: 1 },
    // the other world: four copies in step
    ...inStep(T_OTHER, T_BACKF, [-STEP, STEP, -2 * STEP, 2 * STEP], [P.pink, P.gold, P.lav, P.lav], 0.62),
    { t: T_BACKF - 0.1, sfx: 'live.valentine.swell', v: 0.5, pitch: 1.2 },
    { t: T_BACKF, sfx: 'live.valentine.flip', v: 0.7, pitch: 0.84 },
    // the return: the copies fold into him
    copy(T_BACKF, T_BACKF, -STEP, P.pink, 0.16, 0, 0.55, STEP / 0.16), copy(T_BACKF, T_BACKF, STEP, P.gold, 0.16, 0, 0.55, -STEP / 0.16),
    copy(T_BACKF, T_BACKF, -2 * STEP, P.lav, 0.16, 0, 0.4, (2 * STEP) / 0.16), copy(T_BACKF, T_BACKF, 2 * STEP, P.lav, 0.16, 0, 0.4, (-2 * STEP) / 0.16),
    { t: T_HOME + 0.1, sfx: 'live.valentine.settle', v: 0.5 },
  ],

  // ---------------------------------------------------------------- effects
  fx: [
    // -- THE FLIP (back pass: the world only)
    { t: T_FLIP, d: T_HOME - T_FLIP, pass: 'back', tag: 'light', fn: (g, lt, C) => {
      const T = T_FLIP + lt, k = flipK(T), tint = T < T_OTHER ? sat((T - T_FLIP) / 0.07) * 0.45 : T < T_BACKF ? 0.45 : 0.45 * (1 - sat((T - T_BACKF) / 0.1));
      flipWorld(g, C, k, tint);
    } },
    // -- the three seams behind him: torn open one by one (straight, with depth), wide open through the flip, closing
    ...SEAMS.map(([ox, oy, h], i) => ({ t: [T_S1, T_S2, T_S3][i], d: T_HOME + 0.2 - [T_S1, T_S2, T_S3][i], pass: 'back', tag: 'energy', fn: (g, lt, C) => {
      const T = [T_S1, T_S2, T_S3][i] + lt, m = C.m || 1;
      if (T >= T_FLIP && T < T_HOME) return;                       // through the flip the one frame-tall seam takes over
      const open = EASE.out3(sat(lt / 0.1)) * (T < T_FLIP ? 1 : 1 - sat((T - T_HOME) / 0.2)), x = C.x + ox * m, y = C.y + oy;
      vseam(g, x, y, h * EASE.out5(sat(lt / 0.07)), open, 8 + (i === 2 ? 3 : 0), lt, C.seed + i, 0.95);
    } })),
    // -- the tear at each seam's opening: a few gold-pink chips flicked out sideways
    ...[T_S1, T_S2, T_S3].map((t, i) => ({ t, d: 0.4, pass: 'split', tag: 'sparks', fn: (g, lt, C) => { const m = C.m || 1, [ox, oy, h] = SEAMS[i]; g.parts({ x: C.x + ox * m, y: C.y + oy, z: [0.5, h], lt, n: 8, seed: C.seed + 10 + i, shape: 'diamond', speed: [2, 5], up: [-0.3, 0.6], drag: 3, grav: 0, life: [0.2, 0.35], size: 1, cols: [P.core, P.hot, P.pink], split: true }); } })),
    // -- the place he stood: a short seam where each copy steps out of
    ...[[T_L, -STEP], [T_R, STEP]].map(([t, dx], i) => ({ t: t - 0.04, d: 0.5, pass: 'back', tag: 'energy', fn: (g, lt, C) => vseam(g, C.x + dx * (C.m || 1), C.y + 0.15, 3.4, EASE.out3(sat(lt / 0.06)) * (1 - sat((lt - 0.25) / 0.25)), 4, lt, C.seed + 20 + i, 0.8) })),
    // -- the frame-tall seam through him at the flip: the fold line of the world, open wide while it turns, a hairline
    //    through the other world, wide again for the turn back
    { t: T_FLIP - 0.06, d: T_HOME - T_FLIP + 0.18, pass: 'back', tag: 'energy', fn: (g, lt, C) => {
      const T = T_FLIP - 0.06 + lt, turning = (T < T_OTHER + 0.02) || (T >= T_BACKF - 0.02 && T < T_HOME);
      const open = T < T_FLIP ? EASE.out3(sat(lt / 0.06)) : turning ? 1 : 0.45, a = T > T_HOME ? 1 - sat((T - T_HOME) / 0.18) : 1;
      vseam(g, C.hx, C.hy - 0.5, 40, open, turning ? 14 : 6, lt, C.seed + 30, a);
    } },
    // -- in the other world: thin gold fold lines down the frame at the copies' places (the pages of the dimension)
    { t: T_OTHER, d: T_BACKF - T_OTHER, pass: 'split', tag: 'energy', fn: (g, lt, C) => { const m = C.m || 1, a = 0.5 * sat(lt / 0.08); for (const dx of [-1, 1, -2, 2]) { const x = C.hx + dx * STEP * m; g.lineW(x, C.hy - 0.4, 0, x, C.hy - 0.4, 16, Math.abs(dx) > 1 ? P.lav : P.gold, 1, a * (Math.abs(dx) > 1 ? 0.6 : 1)); } } },
    // -- flecks at the turns (both ways): flat gold-pink chips spat out along the fold line
    ...[T_FLIP, T_BACKF].map((t, i) => ({ t, d: 0.45, pass: 'split', tag: 'sparks', fn: (g, lt, C) => g.parts({ x: C.hx, y: C.hy - 0.5, z: [0.3, 6], lt, n: 18, seed: C.seed + 40 + i, shape: 'chip', speed: [5, 11], up: [-0.4, 0.8], drag: 3, grav: 2, spin: 6, life: [0.25, 0.45], size: [1, 2], cols: [P.core, P.hot, P.gold, P.pink], split: true }) })),
    // -- the motes drifting through the seams while they are open (a little of the other world coming through)
    { t: T_S1, d: T_FLIP - T_S1, pass: 'split', tag: 'energy', fn: (g, lt, C) => g.parts({ x: C.x, y: C.y - 0.7, z: [0.5, 4.5], lt, n: 10, seed: C.seed + 50, shape: 'dot', r: [0.3, 2.6], speed: [0.2, 0.6], up: [0.3, 0.9], drag: 1.2, grav: -0.2, life: [0.5, 0.9], loop: true, size: 1, cols: [P.pink, P.lav, P.hot], split: true }) },
    // -- home: the floor ring where the copies folded in, short
    { t: T_HOME - 0.02, d: 0.35, pass: 'back', tag: 'waves', fn: (g, lt, C) => g.ring({ x: C.hx, y: C.hy, r: lerp(3.2, 0.6, EASE.out3(sat(lt / 0.2))), w: 1, col: P.pink, alpha: 0.7 * (1 - sat((lt - 0.15) / 0.2)), kind: 'dash', n: 16, frac: 0.5 }) },
  ],

  // the sounds (synthesized here, original - tones and noise, never a voice): detuned beating pairs for the seams,
  // reversed swells (a long attack cut dead) into each turn, a glassy FM bell and a paper-snap for the flip itself
  sounds: {
    'live.valentine.focus': (s) => { s.osc('sine', 147, 147, 0.55, { gain: 0.08, attack: 0.18 }); s.osc('sine', 148.5, 148.5, 0.55, { gain: 0.06, attack: 0.18 }); s.noise(0.4, { type: 'lowpass', f0: 400, gain: 0.03, attack: 0.15 }); return 0.57; },
    'live.valentine.seam': (s) => { s.noise(0.04, { type: 'bandpass', f0: 4200, f1: 1800, q: 4, gain: 0.16, attack: 0.001 }); s.osc('sine', 740, 740, 0.4, { gain: 0.035, attack: 0.01 }); s.osc('sine', 746, 746, 0.4, { gain: 0.035, attack: 0.01 }); s.osc('sine', 370, 370, 0.3, { gain: 0.03 }); return 0.42; },
    'live.valentine.dup': (s) => { s.osc('triangle', 587, 587, 0.35, { gain: 0.035, attack: 0.01 }); s.osc('triangle', 592, 592, 0.35, { gain: 0.035, attack: 0.01 }); s.noise(0.06, { type: 'highpass', f0: 3500, gain: 0.06, attack: 0.001 }); return 0.37; },
    'live.valentine.swell': (s) => { s.noise(0.32, { type: 'bandpass', f0: 600, f1: 3200, q: 2, gain: 0.12, attack: 0.3 }); s.osc('sine', 220, 440, 0.32, { gain: 0.05, attack: 0.3 }); s.osc('sine', 223, 446, 0.32, { gain: 0.04, attack: 0.3 }); return 0.33; },
    'live.valentine.flip': (s) => {
      s.noise(0.02, { type: 'highpass', f0: 3000, gain: 0.4, attack: 0.0003 });                 // the paper snap
      s.noise(0.12, { type: 'bandpass', f0: 2400, f1: 700, q: 2, gain: 0.14, attack: 0.002 });  // the page turning
      s.bell(880, 0.9, { gain: 0.09, ratio: 2.76, index: 3 });                                  // glass
      s.bell(1318, 0.7, { gain: 0.05, ratio: 3.5, index: 2, at: 0.02 });
      s.osc('sine', 98, 49, 0.5, { gain: 0.22 });                                                // the weight of it
      return 0.92;
    },
    'live.valentine.settle': (s) => { s.osc('sine', 294, 294, 0.5, { gain: 0.03, attack: 0.15 }); s.osc('sine', 297, 297, 0.5, { gain: 0.025, attack: 0.15 }); s.osc('sine', 440, 440, 0.5, { gain: 0.02, attack: 0.15 }); return 0.55; },
  },
};

// ---------------------------------------------------------------- the ultimate overlay kit (registered from fx.js)
// Dirty Dunks is played, not watched, so the world is NEVER flipped here (it would confuse the play): riding with him,
// two short straight seams flank him; each step leaves a short seam where he stood; a hit tears a mirrored PAIR of
// seams either side of the place; a blink opens a seam at both ends (out of one place, in at the other) with a gold
// fold line between; the finish splits the place with one tall seam, a gold fold line sweeping out both ways along
// the floor, chips and a pink floor glow (no ring burst, no glint).
const it = (t, d, pass, fn, tag) => ({ t, d, pass, fn, tag });
export function ultKit() {
  return {
    stage: { dark: 0.45, pool: 44, rim: 0.8, rimCol: P.gold, floor: 0.35, floorCol: P.pink2 },
    trail: { col: P.pink, tint: 0.5, life: 0.22, alpha: 0.45 },
    fx: [
      { t: 0, pass: 'back', tag: 'energy', fn: (g, lt, C) => { if (C.env < 0.03) return; for (let i = 0; i < 2; i++) vseam(g, C.hx + (i ? 1.3 : -1.3), C.hy - 0.3, 3.2 + 0.3 * Math.sin(lt * 3 + i * 2), 0.6 * C.env, 4, lt, C.seed + i, 0.8 * C.env); } },
    ],
    start: () => [
      it(0, 0.7, 'back', (g, lt, C, b) => vseam(g, b.x, b.y - 0.5, 9 * EASE.out5(sat(lt / 0.08)), 1 - sat((lt - 0.4) / 0.3), 10, lt, b.seed, 1), 'energy'),
      it(0, 0.5, 'split', (g, lt, C, b) => g.parts({ x: b.x, y: b.y - 0.5, z: [0.3, 5], lt, n: 12, seed: b.seed + 1, shape: 'chip', speed: [4, 9], up: [-0.3, 0.8], drag: 3, grav: 2, spin: 6, life: [0.25, 0.45], size: [1, 2], cols: [P.core, P.hot, P.gold, P.pink], split: true }), 'sparks'),
    ],
    step: () => [it(0, 0.45, 'back', (g, lt, C, b) => vseam(g, b.x, b.y, 2.6, EASE.out3(sat(lt / 0.06)) * (1 - sat((lt - 0.2) / 0.25)), 3, lt, b.seed, 0.8), 'energy')],
    hit: () => [
      it(0, 0.5, 'back', (g, lt, C, b) => { const o = EASE.out3(sat(lt / 0.06)) * (1 - sat((lt - 0.25) / 0.25)); vseam(g, b.x - 1.1, b.y, 3.6, o, 5, lt, b.seed, 0.9); vseam(g, b.x + 1.1, b.y, 3.6, o, 5, lt, b.seed + 1, 0.9); }, 'energy'),
      it(0, 0.35, 'split', (g, lt, C, b) => g.parts({ x: b.x, y: b.y, z: [0.5, 3], lt, n: 8, seed: b.seed + 2, shape: 'diamond', speed: [3, 6], up: [-0.3, 0.6], drag: 3, grav: 0, life: [0.2, 0.32], size: 1, cols: [P.core, P.hot, P.pink], split: true }), 'sparks'),
    ],
    finish: () => [
      it(0, 1.1, 'back', (g, lt, C, b) => vseam(g, b.x, b.y - 0.3, 14 * EASE.out5(sat(lt / 0.08)), 1 - sat((lt - 0.6) / 0.5), 14, lt, b.seed, 1), 'energy'),
      it(0.03, 0.9, 'ground', (g, lt, C, b) => { const u = EASE.out3(sat(lt / 0.25)), a = 1 - sat((lt - 0.45) / 0.45); for (const s of [-1, 1]) { const x = b.x + s * 6 * u; g.floorLine({ x0: b.x, y0: b.y, x1: x, y1: b.y, u: 1, col: P.gold, w: 1, alpha: a * 0.8, glow: P.pink }); vseam(g, x, b.y, 2.4, 0.6 * (1 - u * 0.5), 3, lt, b.seed + 3 + s, a); } }, 'ground'),
      it(0, 0.6, 'split', (g, lt, C, b) => g.parts({ x: b.x, y: b.y - 0.3, z: [0.3, 7], lt, n: 20, seed: b.seed + 5, shape: 'chip', speed: [5, 12], up: [-0.4, 0.9], drag: 3, grav: 2, spin: 6, life: [0.3, 0.55], size: [1, 2], cols: [P.core, P.hot, P.gold, P.pink], split: true }), 'sparks'),
      it(0, 0.7, 'back', (g, lt, C, b) => g.floorLight(b.x, b.y, 3.5, P.pink, 0.7 * (1 - sat(lt / 0.7))), 'light'),
    ],
    dash: () => [it(0, 0.4, 'back', (g, lt, C, b) => { const a = 1 - sat(lt / 0.4), o = EASE.out3(sat(lt / 0.05)) * a; vseam(g, b.x, b.y, 3.4, o, 5, lt, b.seed, a); vseam(g, b.x1, b.y1, 3.4, o, 5, lt, b.seed + 1, a); g.lineW(b.x, b.y, 0.03, b.x1, b.y1, 0.03, P.gold, 1, a * 0.7); }, 'energy')],
  };
}
