// JUDGEMENT's Awakening, "DEADLY SENTENCING", with the real player (live cinematic; registered by index.js through
// registerLiveScript, script id = the Style id, length = the room's hold, AWAKEN.hold). No portrait, no courtroom
// figures: the customised player himself, a plain pixel gavel at his hand, gold floor geometry and abstract pillars.
// The beat sheet (request 12 §18, 0-2900 ms): the camera moves in, the court darkens (0-400); the gavel appears in his
// hand, thin gold geometry forms under his feet (400-900); a formal treatment: thin gold pillars of light rise at the
// edges of a square on the floor (900-1450); he raises the gavel and the energy goes still (1450-1900); the strike:
// gold pressure erupts, vertical lightning accents (1900-2200); the court restores, the aura stays (2200-2900).
// Nobody else is touched or drawn.
import { sat } from '../../live/kit.js';

const P = { core: '#fff6e0', gold: '#f2c14e', main: '#c8962e', amber: '#ffb347', brown: '#4a2e1a', violet: '#3b2457', ink: '#120d0a' };
const HOLD = 'hold';
const T_IN = 0.4, T_GAVEL = 0.9, T_RAISE = 1.45, T_HIT = 1.9, T_SETTLE = 2.2, DUR = 2.9;
const BOLT = [P.core, P.gold, P.amber, P.main];
// the gavel at height z over (x, y), head across, handle down (pixel lines; a, the swing angle in the screen plane)
function gavelAt(g, x, y, z, a, alpha) {
  const hx = Math.sin(a) * 0.9, hz = Math.cos(a) * 0.9;
  g.lineW(x, y, z, x + hx, y, z + hz, P.brown, 1, alpha);                         // the handle
  const cx = x + hx * 1.15, cz = z + hz * 1.15, ex = Math.cos(a) * 0.45, ez = -Math.sin(a) * 0.45;
  g.lineW(cx - ex, y, cz - ez, cx + ex, y, cz + ez, P.main, 3, alpha);            // the head
  g.lineW(cx - ex, y, cz - ez + 0.06, cx + ex, y, cz + ez + 0.06, P.gold, 1, alpha);
}

export default {
  id: 'judgement', name: 'judgement.deadlySentencing', dur: DUR, tail: 1.4, pal: P,
  title: { t: T_HIT + 0.04, d: 0.85, text: 'DEADLY SENTENCING', scale: 2, y: 0.8, pal: [P.core, P.gold], bar: P.ink },

  // ---------------------------------------------------------------- the body: upright, the gavel raised, the strike
  body: {
    face: [[0, 0.1], [T_IN, 0.15, 'io'], [T_RAISE, 0.2, 'io'], [T_HIT, 0.35, 'io'], [DUR, 0.15, 'io']],
    crouch: [[0, 0.02], [T_GAVEL, 0.04, 'io'], [T_RAISE, 0.06, 'io'], [T_HIT - 0.04, 0.02, 'io'], [T_HIT, 0.2, 'snap'], [T_SETTLE + 0.2, 0.04, 'io'], [DUR, 0.02, 'io']],
    lf: [[0, 0], [T_RAISE, -0.05, 'io'], [T_HIT, 0.12, 'snap'], [T_SETTLE + 0.2, 0, 'io'], [DUR, 0, 'io']],
    lr: [[0, 0], [DUR, 0]],
    nod: [[0, 0], [T_IN, 0.05, 'io'], [T_RAISE, -0.1, 'io'], [T_HIT, 0.2, 'snap'], [T_SETTLE, 0.05, 'io'], [DUR, 0, 'io']],
    twist: [[0, 0], [T_GAVEL, 0.1, 'io'], [T_RAISE, 0.2, 'io'], [T_HIT, -0.1, 'snap'], [DUR, 0, 'io']],
    wide: [[0, 0.2], [T_IN, 0.24, 'io'], [T_HIT, 0.42, 'snap'], [DUR, 0.22, 'io']],
    jit: [[0, 0], [T_HIT, 0], [T_HIT + 0.04, 0.2, 'io'], [T_HIT + 0.2, 0, 'io'], [DUR, 0]],
    slide: [[0, [0, 0]], [DUR, [0, 0]]],
    lift: [[0, 0], [DUR, 0]],
    // the gavel hand: at the side, up to the chest as the gavel appears, high over the head, then the strike down
    hS: [[0, [0.25, 0.4, -1.6]], [T_GAVEL, [0.45, 0.35, -0.3], 'io'], [T_RAISE, [0.3, 0.3, 1.6], 'io'], [T_HIT - 0.04, [0.35, 0.3, 1.7], 'io'], [T_HIT, [0.8, 0.25, -0.6], 'snap'], [T_SETTLE, [0.6, 0.35, -0.9], 'io'], [DUR, [0.25, 0.4, -1.6], 'io']],
    hW: [[0, [0.2, 0.4, -1.5]], [T_IN, [0.25, -0.35, -1.2], 'io'], [T_HIT, [0.25, -0.5, -1.3], 'snap'], [DUR, [0.2, 0.4, -1.5], 'io']],
    pS: [[0, 0], [T_GAVEL, 1], [T_SETTLE, 1], [DUR, 0]], pW: [[0, 0], [DUR, 0]],
    fS: [[0, [0.1, 0.42, 0]], [DUR, [0.1, 0.42, 0]]],
    fW: [[0, [-0.1, 0.42, 0]], [DUR, [-0.1, 0.42, 0]]],
    fSon: [[0, 0], [0.2, 1], [2.6, 1], [DUR, 0]], fWon: [[0, 0], [0.2, 1], [2.6, 1], [DUR, 0]],
  },

  // ---------------------------------------------------------------- the camera: in, held still, the strike's punch, back
  lens: {
    follow: 0.5,
    z: [[0, 1], [T_IN, 1.5, 'io'], [T_GAVEL, 1.55, 'io'], [T_RAISE, 1.7, 'io'], [T_HIT - 0.02, 1.75, 'io'], [T_HIT + 0.04, 2, 'snap'], [T_SETTLE + 0.1, 1.45, 'out3'], [DUR - 0.04, 1, 'io']],
    ox: [[0, 0], [DUR - 0.04, 0]],
    oy: [[0, 0], [T_RAISE, 0.06, 'io'], [T_HIT, 0.02], [DUR - 0.04, 0]],
    roll: [[0, 0], [DUR, 0]],
    fz: [[0, 3], [T_RAISE, 3.6, 'io'], [DUR, 3]],
  },
  shake: [{ t: T_HIT, amp: 3, f: 14, d: 8, ang: 1.57 }],

  // ---------------------------------------------------------------- light: darker, formal, a gold floor light at the strike
  stage: {
    col: '#0a0806',
    dark: [[0, 0], [T_IN, 0.5, 'io'], [T_GAVEL, 0.6], [T_RAISE, 0.72], [T_HIT - 0.02, 0.8], [T_HIT, 0.3, HOLD], [T_SETTLE, 0.45], [DUR - 0.04, 0, 'io']],
    pool: [[0, 80], [T_IN, 32, 'io'], [T_RAISE, 24], [T_HIT - 0.02, 20], [T_HIT, 70, HOLD], [DUR - 0.04, 90]],
    mono: [[0, 0], [0.3, 0.45, 'io'], [T_SETTLE, 0.45], [2.65, 0, 'io'], [DUR, 0]],
    bars: [[0, 0], [T_IN, 0.1, 'io'], [DUR - 0.3, 0.1], [DUR - 0.04, 0, 'io']],
    rimCol: P.gold, rim: [[0, 0], [T_GAVEL, 0.35], [T_RAISE, 0.7], [T_HIT, 1, HOLD], [T_SETTLE + 0.2, 0.5], [DUR - 0.04, 0]],
    floorCol: P.main, floor: [[0, 0], [T_GAVEL, 0.25], [T_RAISE, 0.5], [T_HIT, 0.9, HOLD], [T_SETTLE + 0.2, 0.3], [DUR, 0]],
    floorR: [[0, 4], [T_RAISE, 5], [T_HIT, 12, HOLD], [DUR, 4]],
    vignCol: '#080604', vign: [[0, 0], [T_IN, 0.6, 'io'], [DUR - 0.3, 0.6], [DUR - 0.04, 0, 'io']],
  },
  // a gold outline, still while the gavel is up, brightest at the strike, gone at the end
  aura: {
    k: [[0, 0], [T_IN, 0.15], [T_GAVEL, 0.35], [T_RAISE, 0.55], [T_HIT - 0.01, 0.6], [T_HIT, 1.15, HOLD], [T_SETTLE, 0.6], [DUR - 0.05, 0, 'io']],
    h: 7, amp: 0.4, speed: 0.8, side: 1, w: 1, alpha: 0.6, cols: [P.core, P.gold, P.main, P.brown, P.ink],
  },
  flash: [{ t: T_HIT, d: 0.05, col: '#fff6e0', a: 0.4 }],
  impact: [{ t: T_HIT + 0.01, d: 0.09, n: 20, frames: [{ bg: P.ink, sil: P.gold }, { bg: P.brown, sil: P.ink, lines: P.amber }] }],
  lines: [],

  cues: [
    { t: 0.05, sfx: 'live.judgement.in', v: 0.6 },
    { t: T_IN + 0.05, sfx: 'live.judgement.appear', v: 0.6 },
    { t: T_GAVEL + 0.05, sfx: 'live.judgement.pillars', v: 0.6 },
    { t: T_RAISE, sfx: 'live.judgement.raise', v: 0.6 },
    { t: T_HIT, sfx: 'live.judgement.hit', v: 1 },
    { t: T_SETTLE + 0.1, sfx: 'live.judgement.settle', v: 0.5 },
  ],

  // ---------------------------------------------------------------- effects (gold geometry, thin pillars, the gavel, thin lightning)
  fx: [
    // -- the gavel in his hand (400-2200): appears, rises over his head, holds still, comes down at the strike
    { t: T_IN, d: T_SETTLE - T_IN + 0.3, pass: 'front', tag: 'props', fn: (g, lt, C) => {
      const t = T_IN + lt, on = sat(lt / 0.15) * (1 - sat((t - T_SETTLE) / 0.3));
      const up = sat((t - T_GAVEL) / (T_RAISE - T_GAVEL)), down = sat((t - (T_HIT - 0.05)) / 0.06);
      const z = 3.2 + 3.6 * up - 2.6 * down, a = -0.4 - 1.2 * up + 2.6 * down;
      gavelAt(g, C.x + 0.5, C.y, z, a, on);
    } },
    // -- the gold geometry under his feet (400-2200): a square drawn edge by edge, then its diagonals
    { t: T_IN + 0.05, d: T_SETTLE - T_IN + 0.4, pass: 'back', tag: 'waves', fn: (g, lt, C) => {
      const R = 3.2, k = sat(lt / 0.45), fade = 1 - sat((lt - (T_SETTLE - T_IN)) / 0.35);
      const V = [[-R, -R * 0.6], [R, -R * 0.6], [R, R * 0.6], [-R, R * 0.6]];
      for (let i = 0; i < 4; i++) { const e = sat(k * 4 - i); if (e <= 0) continue; const [x0, y0] = V[i], [x1, y1] = V[(i + 1) % 4]; g.lineW(C.x + x0, C.y + y0, 0.05, C.x + x0 + (x1 - x0) * e, C.y + y0 + (y1 - y0) * e, 0.05, i % 2 ? P.main : P.gold, 1, 0.85 * fade); }
      const d = sat((lt - 0.5) / 0.3);
      if (d > 0) { g.lineW(C.x - R, C.y - R * 0.6, 0.05, C.x - R + 2 * R * d, C.y - R * 0.6 + 1.2 * R * d, 0.05, P.brown, 1, 0.7 * fade); g.lineW(C.x + R, C.y - R * 0.6, 0.05, C.x + R - 2 * R * d, C.y - R * 0.6 + 1.2 * R * d, 0.05, P.brown, 1, 0.7 * fade); }
    } },
    // -- the formal treatment (900-2200): four thin gold pillars of light rise at the square's corners
    ...[0, 1, 2, 3].map((i) => ({ t: T_GAVEL + i * 0.08, d: T_SETTLE - T_GAVEL + 0.2, pass: i < 2 ? 'back' : 'front', tag: 'light', fn: (g, lt, C) => {
      const R = 3.2, sx = i % 2 ? 1 : -1, sy = i < 2 ? -1 : 1, h = 9 * sat(lt / 0.35), fade = 1 - sat((lt - (T_SETTLE - T_GAVEL - i * 0.08)) / 0.25);
      g.beam({ x: C.x + sx * R, y: C.y + sy * R * 0.6, z0: 0, z1: h, w: 3, cols: [P.core, P.main], alpha: 0.55 * fade });
    } })),
    // -- stillness (1450-1900): fine gold motes drifting in toward the raised gavel
    { t: T_RAISE, d: T_HIT - T_RAISE, pass: 'split', tag: 'energy', fn: (g, lt, C) => g.gather({ x: C.x + 0.5, y: C.y, z: 7, z0: [1, 6], lt, dur: [0.25, 0.4], stagger: 0.04, n: 12, seed: C.seed + 7, r: [2.5, 4.5], swirl: 0.1, cols: [P.brown, P.main, P.gold], core: P.core, split: true }) },
    // -- the strike (1.9): a gold pressure ring, angular fragments, three vertical bolts round him
    { t: T_HIT, d: 0.55, pass: 'split', tag: 'waves', fn: (g, lt, C) => g.wave({ x: C.x, y: C.y, lt, dur: 0.45, kind: 'poly', n: 4, rot: 0.785, r0: 0.6, r1: 11, w0: 2, w1: 1, ease: 'out3', cols: [P.core, P.gold, P.main], split: true, glow: P.gold, glowA: 0.2 }) },
    { t: T_HIT, d: 0.6, pass: 'split', tag: 'sparks', fn: (g, lt, C) => g.parts({ x: C.x + 0.6, y: C.y, z: [0.5, 1.5], lt, n: 12, seed: C.seed + 30, shape: 'shard', r: [0.3, 0.8], speed: [4, 9], up: [2, 6], drag: 2, grav: 18, spin: 5, life: [0.3, 0.55], size: [1, 2], cols: [P.core, P.gold, P.amber], split: true }) },
    ...[0, 1, 2].map((i) => ({ t: T_HIT + i * 0.04, d: 0.24, pass: 'front', tag: 'lightning', fn: (g, lt, C) => { const a = i * 2.1 + 0.5, x = C.x + Math.cos(a) * 3.4, y = C.y + Math.sin(a) * 2; g.bolt({ x0: x, y0: y, z0: 11, x1: x, y1: y, z1: 0, seed: C.seed + 60 + i, regen: 0.05, disp: 0.12, depth: 4, branches: 1, w: 1, cols: BOLT, alpha: 1 - sat((lt - 0.14) / 0.1) }); } })),
    // -- settle: one slow gold square ring
    { t: T_SETTLE, d: 0.6, pass: 'back', tag: 'waves', fn: (g, lt, C) => g.ring({ x: C.x, y: C.y, r: 3, w: 1, col: P.main, alpha: 0.6 * (1 - sat(lt / 0.55)), kind: 'poly', n: 4, rot: 0.785 + lt * 0.3 }) },
  ],

  // the sounds (synthesized here, original - tones and noise, never a voice)
  sounds: {
    'live.judgement.in': (s) => { s.osc('sine', 98, 98, 0.5, { gain: 0.07, attack: 0.12 }); s.noise(0.4, { type: 'lowpass', f0: 400, f1: 150, gain: 0.04, attack: 0.1 }); return 0.52; },
    'live.judgement.appear': (s) => { s.osc('triangle', 880, 1320, 0.12, { gain: 0.03 }); s.noise(0.06, { type: 'highpass', f0: 3000, gain: 0.04, attack: 0.002 }); return 0.13; },
    'live.judgement.pillars': (s) => { s.osc('sine', 147, 147, 0.6, { gain: 0.05, attack: 0.1 }); s.osc('sine', 220, 220, 0.6, { gain: 0.03, attack: 0.15 }); return 0.62; },
    'live.judgement.raise': (s) => { s.sweep(300, 1600, 0.4, { gain: 0.04, q: 5 }); s.osc('sine', 147, 196, 0.4, { gain: 0.03, attack: 0.1 }); return 0.42; },
    'live.judgement.hit': (s) => {
      s.noise(0.02, { type: 'bandpass', f0: 1800, q: 3, gain: 0.4, attack: 0.0004 });
      s.osc('sine', 70, 28, 0.7, { gain: 0.36 });
      s.noise(0.6, { type: 'lowpass', f0: 700, f1: 100, gain: 0.12, attack: 0.01, at: 0.04 });
      return 0.72;
    },
    'live.judgement.settle': (s) => { s.osc('sine', 147, 147, 0.5, { gain: 0.03, attack: 0.15 }); s.osc('sine', 196, 196, 0.5, { gain: 0.02, attack: 0.15 }); return 0.55; },
  },
};
