// VAMPIRE's Awakening, "IT WAS ME, BALLER!", with the real player (live cinematic; registered by index.js through
// registerLiveScript, script id = the Style id, length = the room's hold, AWAKEN.hold).
// The idea (request 12 §14 timeline, 0-2900 ms): the camera comes in slowly and the court darkens while he stands tall,
// chin up, one hand at his chest (0-450); a thin gold aura rises and he turns side-on, the arm flung out in a theatrical
// gesture (450-1000); gold-green geometric fragments appear round him and the motion slows (1000-1500); he goes still,
// the fragments hold in the air, the sound drops away (1500-1950); a sharp gold pressure pulse - the world turns for a
// blink, fractures in the floor (1950-2200); the aura settles, the camera comes back (2200-2900). Nobody else is touched
// or drawn on; never a face, fangs or a figure: the gold is lines, diamonds, a pulse and fractures on his own body.
import { sat } from '../../live/kit.js';

const P = { core: '#f6f2e4', gold: '#e2b23c', hot: '#fff0a0', green: '#1f5a3a', green2: '#3d8a5e', burg: '#5e1a2a', ink: '#1c1b1f', pale: '#d8f0d8' };
const HOLD = 'hold';
const T_TURN = 0.45, T_FRAG = 1.0, T_STILL = 1.5, T_PULSE = 1.95, T_SETTLE = 2.2, DUR = 2.9;

// the held fragments: diamonds on fixed spots round him; they drift in until T_STILL and then hold exactly where they
// are (time stopped), and burst outward at the pulse
function frags(g, C, T) {
  if (T < T_FRAG) return;
  const n = 10, grow = sat((T - T_FRAG) / 0.3), drift = Math.min(T, T_STILL) - T_FRAG, burst = T > T_PULSE ? sat((T - T_PULSE) / 0.35) : 0;
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2 + 0.3 + drift * 0.6 * (i % 2 ? 1 : -1), r = 2.2 + 0.5 * Math.sin(i * 2.3) - drift * 0.4 + burst * 5;
    const x = C.hx + Math.cos(a) * r, y = C.hy + Math.sin(a) * r * 0.6, z = 1.2 + 1.6 * ((i * 7) % 5) / 4;
    const col = i % 3 === 0 ? P.green2 : i % 3 === 1 ? P.gold : P.hot, s = 0.18 + 0.08 * (i % 3);
    const alpha = grow * (1 - burst);
    if (alpha < 0.03) continue;
    g.poly({ x, y, z, r: s, n: 4, rot: Math.PI / 2, sq: 1.6, w: 1, col, alpha });
  }
}

export default {
  id: 'vampire', name: 'vampire.itWasMe', dur: DUR, tail: 1.6, pal: P,
  title: { t: 2.0, d: 0.85, text: 'IT WAS ME, BALLER!', scale: 2, y: 0.8, pal: ['#ffffff', P.gold], bar: P.burg },

  // ---------------------------------------------------------------- the body: tall, the turn and the gesture, still, the pulse, settle
  body: {
    face: [[0, 0.1], [T_TURN, 0.2, 'io'], [0.8, 0.75, 'io'], [T_FRAG, 0.85, 'io'], [T_STILL, 0.9, 'io'], [T_PULSE, 0.9, HOLD], [T_PULSE + 0.05, 0.35, 'snap'], [DUR, 0.2, 'io']],
    crouch: [[0, 0.05], [T_TURN, 0.08], [T_FRAG, 0.15, 'io'], [T_STILL, 0.2, 'io'], [T_PULSE, 0.2, HOLD], [T_PULSE + 0.05, 0.35, 'snap'], [T_SETTLE + 0.2, 0.12, 'back'], [DUR, 0.08, 'io']],
    nod: [[0, 0], [T_TURN, -0.25, 'io'], [T_FRAG, -0.35, 'io'], [T_STILL, -0.3, 'io'], [T_PULSE, -0.3, HOLD], [T_PULSE + 0.05, 0.05, 'snap'], [DUR, -0.1, 'io']],
    lf: [[0, -0.05], [T_TURN, -0.1, 'io'], [T_FRAG, -0.15, 'io'], [T_PULSE, -0.15, HOLD], [T_PULSE + 0.05, 0.2, 'snap'], [DUR, 0, 'io']],
    twist: [[0, 0], [T_TURN, 0.2, 'io'], [0.8, 0.5, 'io'], [T_STILL, 0.45, 'io'], [T_PULSE, 0.45, HOLD], [T_PULSE + 0.05, -0.1, 'snap'], [DUR, 0, 'io']],
    wide: [[0, 0.2], [T_FRAG, 0.3, 'io'], [T_PULSE, 0.3, HOLD], [T_PULSE + 0.05, 0.55, 'snap'], [DUR, 0.3, 'io']],
    jit: [[0, 0], [T_STILL, 0, HOLD], [1.85, 0.05, 'io'], [T_PULSE, 0, 'snap'], [DUR, 0]],
    // the strong hand at the chest, then flung out wide and up (the gesture), held through the stillness, thrown down
    // and out at the pulse; the weak hand low and open
    hS: [[0, [0.35, 0.05, -0.4]], [T_TURN, [0.4, 0.0, -0.2], 'io'], [0.8, [0.6, 1.1, 0.9], 'back'], [T_STILL, [0.5, 1.2, 1.0], 'io'], [T_PULSE, [0.5, 1.2, 1.0], HOLD], [T_PULSE + 0.05, [0.9, 1.0, -0.6], 'snap'], [T_SETTLE + 0.2, [0.5, 0.6, -1.3], 'io'], [DUR, [0.3, 0.4, -1.8], 'io']],
    hW: [[0, [0.1, -0.5, -1.6]], [T_FRAG, [0.25, -0.7, -1.2], 'io'], [T_PULSE, [0.25, -0.7, -1.2], HOLD], [T_PULSE + 0.05, [0.5, -1.0, -0.6], 'snap'], [DUR, [0.1, -0.4, -1.8], 'io']],
    pS: [[0, 1]], pW: [[0, 3]],
    fS: [[0, [0.1, 0.35, 0]], [0.8, [0.3, 0.45, 0], 'io'], [T_PULSE, [0.3, 0.45, 0], HOLD], [T_PULSE + 0.05, [0.5, 0.6, 0], 'snap'], [DUR, [0.2, 0.4, 0], 'io']],
    fW: [[0, [-0.1, 0.35, 0]], [0.8, [-0.35, 0.4, 0], 'io'], [T_PULSE, [-0.35, 0.4, 0], HOLD], [T_PULSE + 0.05, [-0.4, 0.55, 0], 'snap'], [DUR, [-0.2, 0.4, 0], 'io']],
    fSon: [[0, 0], [0.2, 1], [2.6, 1], [DUR, 0]], fWon: [[0, 0], [0.2, 1], [2.6, 1], [DUR, 0]],
  },

  // ---------------------------------------------------------------- the camera: a slow push in, held dead still, a punch at the pulse, back
  lens: {
    follow: 0.5,
    z: [[0, 1], [T_TURN, 1.3, 'io'], [T_FRAG, 1.5, 'io'], [T_STILL, 1.65, 'io'], [T_PULSE, 1.7, HOLD], [T_PULSE + 0.04, 1.9, 'snap'], [T_SETTLE + 0.1, 1.5, 'out3'], [DUR - 0.04, 1, 'io']],
    ox: [[0, 0], [0.8, 0.04, 'io'], [T_STILL, 0.03, 'io'], [T_PULSE, 0, HOLD], [DUR - 0.04, 0]],
    oy: [[0, 0], [T_FRAG, 0.05, 'io'], [T_PULSE, 0.02, HOLD], [DUR - 0.04, 0]],
    roll: [[0, 0], [T_FRAG, 2, 'io'], [T_STILL, 2, HOLD], [T_PULSE, -3, 'snap'], [T_SETTLE + 0.15, 0, 'io']],
    fz: [[0, 3.2], [T_FRAG, 3.6, 'io'], [T_PULSE, 3.4, HOLD], [DUR, 3.2]],
  },
  shake: [{ t: T_PULSE, amp: 4, f: 18, d: 9, ang: 0.2 }],

  // ---------------------------------------------------------------- light: a charcoal court, a gold rim, a green floor glow; the world desaturates while still
  stage: {
    col: '#09080b',
    dark: [[0, 0], [T_TURN, 0.55, 'io'], [T_STILL, 0.75], [T_PULSE - 0.02, 0.82], [T_PULSE, 0.4, HOLD], [T_SETTLE, 0.5], [DUR - 0.04, 0, 'io']],
    pool: [[0, 80], [T_TURN, 36, 'io'], [T_STILL, 26], [T_PULSE - 0.02, 22], [T_PULSE, 64, HOLD], [DUR - 0.04, 90]],
    mono: [[0, 0], [T_FRAG, 0.2, 'io'], [T_STILL, 0.85, 'io'], [T_PULSE, 0.85, HOLD], [T_PULSE + 0.05, 0.3, 'snap'], [DUR - 0.04, 0, 'io']],
    bars: [[0, 0], [T_TURN, 0.1, 'io'], [DUR - 0.3, 0.1], [DUR - 0.04, 0, 'io']],
    rimCol: P.gold, rim: [[0, 0], [T_TURN, 0.4], [T_FRAG, 0.7], [T_PULSE, 1, HOLD], [T_SETTLE + 0.2, 0.5], [DUR - 0.04, 0]],
    floorCol: P.green, floor: [[0, 0], [T_TURN, 0.3], [T_FRAG, 0.55], [T_PULSE, 0.85, HOLD], [T_SETTLE + 0.2, 0.3], [DUR, 0]],
    floorR: [[0, 4], [T_STILL, 3], [T_PULSE, 10, HOLD], [DUR, 4]],
    vignCol: '#060507', vign: [[0, 0], [T_TURN, 0.7, 'io'], [DUR - 0.3, 0.7], [DUR - 0.04, 0, 'io']],
  },
  // a thin rising gold aura (tall and straight, little sway: theatrical, not a fire)
  aura: {
    k: [[0, 0], [T_TURN, 0.2], [T_FRAG, 0.6], [T_STILL, 0.85], [T_PULSE - 0.01, 0.9], [T_PULSE, 1.3, HOLD], [T_SETTLE, 0.75], [DUR - 0.05, 0, 'io']],
    h: 10, amp: 0.8, speed: 0.9, side: 1, w: 1, alpha: 0.7, cols: [P.hot, P.gold, P.green2, P.green, P.ink],
  },
  flash: [{ t: T_PULSE, d: 0.06, col: '#f6f2e4', a: 0.75 }],
  impact: [{ t: T_PULSE + 0.01, d: 0.09, n: 24, frames: [{ bg: '#f6f2e4', sil: P.ink }, { bg: P.ink, sil: P.gold, lines: P.core }] }],
  lines: [],

  cues: [
    { t: 0.05, sfx: 'live.vampire.dim', v: 0.6 },
    { t: T_TURN, sfx: 'live.vampire.rise', v: 0.7 },
    { t: 0.8, ghost: { col: P.gold, life: 0.35, alpha: 0.4, vx: -0.5 }, at: 0.7 },
    { t: T_FRAG, sfx: 'live.vampire.frag', v: 0.7 },
    { t: T_STILL, sfx: 'live.vampire.still', v: 0.5 },
    { t: T_PULSE, sfx: 'live.vampire.pulse', v: 1 },
    { t: T_PULSE + 0.03, ghost: { col: P.hot, life: 0.5, alpha: 0.5, hold: 0.1 }, at: T_PULSE - 0.05 },
    { t: T_SETTLE + 0.1, sfx: 'live.vampire.settle', v: 0.5 },
  ],

  // ---------------------------------------------------------------- effects (the rising gold, the held fragments, the pulse, the fractures)
  fx: [
    // -- the court darkens: a slow gold ring closing in on him (0-0.45)
    { t: 0.05, d: 0.6, pass: 'back', tag: 'waves', fn: (g, lt, C) => g.ring({ x: C.x, y: C.y, r: 6 - 4.5 * sat(lt / 0.5), w: 1, col: P.gold, alpha: 0.6 * sat(lt / 0.12) * (1 - sat((lt - 0.45) / 0.15)), kind: 'dash', n: 24, frac: 0.5 }) },
    // -- the thin gold aura rising: fine vertical motes off his body (0.45-1.5)
    { t: T_TURN, d: T_STILL - T_TURN, pass: 'split', tag: 'aura', fn: (g, lt, C) => g.parts({ x: C.hx, y: C.hy, z: [0.2, 3.5], lt, n: 14, seed: C.seed + 2, shape: 'vline', r: [0.3, 0.9], speed: [0, 0.3], up: [1.5, 3], drag: 0.5, grav: -0.5, life: [0.4, 0.7], size: [1, 2], cols: [P.hot, P.gold], split: true }) },
    // -- the held geometric fragments (1.0 on; still from 1.5; burst at the pulse)
    { t: T_FRAG, d: DUR - T_FRAG, pass: 'split', tag: 'energy', fn: (g, lt, C) => frags(g, C, T_FRAG + lt) },
    // -- the stillness: a thin pale ring that does not move at his feet (1.5-1.95)
    { t: T_STILL, d: T_PULSE - T_STILL, pass: 'back', tag: 'waves', fn: (g, lt, C) => g.ring({ x: C.x, y: C.y, r: 1.6, w: 1, col: P.pale, alpha: 0.8 * sat(lt / 0.1), kind: 'dash', n: 16, frac: 0.5 }) },
    // -- the pulse (1.95): a sharp gold pressure wave, gold fractures in the floor, a white glint
    { t: T_PULSE, d: 0.6, pass: 'split', tag: 'waves', fn: (g, lt, C) => g.wave({ x: C.x, y: C.y, lt, dur: 0.45, kind: 'jagged', jag: 0.12, regen: 0.08, r0: 0.6, r1: 13, w0: 3, w1: 1, ease: 'out3', cols: [P.core, P.hot, P.gold, P.green], split: true, glow: P.gold, glowA: 0.25 }) },
    { t: T_PULSE + 0.04, d: 0.6, pass: 'back', tag: 'waves', fn: (g, lt, C) => g.ring({ x: C.x, y: C.y, r: 1 + 9 * sat(lt / 0.4), w: 1, col: P.green2, alpha: 0.8 * (1 - sat((lt - 0.2) / 0.4)), kind: 'dash', n: 28, frac: 0.6 }) },
    ...[0, 1, 2, 3, 4, 5].map((i) => ({ t: T_PULSE, d: DUR - T_PULSE + 0.5, pass: 'back', tag: 'ground', fn: (g, lt, C) => {
      const a = (i / 6) * Math.PI * 2 + 0.2 + 0.3 * Math.sin(C.seed + i * 5), L = (2.4 + (i % 3) * 0.8) * sat(lt / 0.1), fade = 1 - sat((lt - 0.8) / 0.4);
      const mx = C.x + Math.cos(a) * L * 0.55 + Math.cos(a + 1.3) * 0.35, my = C.y + Math.sin(a) * L * 0.55 + Math.sin(a + 1.3) * 0.35;
      g.floorLine({ x0: C.x + Math.cos(a) * 0.5, y0: C.y + Math.sin(a) * 0.5, x1: mx, y1: my, u: 1, col: P.gold, w: 2, alpha: 0.85 * fade });
      g.floorLine({ x0: mx, y0: my, x1: C.x + Math.cos(a) * L, y1: C.y + Math.sin(a) * L, u: 1, col: P.hot, w: 1, alpha: 0.75 * fade });
    } })),
    { t: T_PULSE, d: 0.22, pass: 'front', tag: 'light', fn: (g, lt, C) => g.glint({ x: C.hx, y: C.hy, z: 3.4, lt, dur: 0.2, r: 6, col: P.core }) },
    { t: T_PULSE, d: 0.7, pass: 'split', tag: 'sparks', fn: (g, lt, C) => g.parts({ x: C.hx, y: C.hy, z: [1.2, 3.6], lt, n: 18, seed: C.seed + 40, shape: 'diamond', r: [0.4, 1.2], speed: [4, 9], up: [-0.5, 2], drag: 3, grav: 0.5, spin: 4, life: [0.3, 0.6], size: [1, 2], cols: [P.core, P.hot, P.gold, P.green2], split: true }) },
    // -- the aura settles (2.2-2.9): a few gold motes drifting up
    { t: T_SETTLE, d: 0.7, pass: 'split', tag: 'energy', fn: (g, lt, C) => g.parts({ x: C.hx, y: C.hy, z: [0.5, 3], lt, n: 10, seed: C.seed + 50, shape: 'dot', r: [0.6, 1.3], speed: [0.2, 0.8], up: [0.6, 1.3], drag: 1.5, grav: -0.3, life: [0.45, 0.7], size: [1, 2], cols: [P.gold, P.hot, P.green2], split: true }) },
  ],

  // the sounds (synthesized here, original - tones and noise, never a voice)
  sounds: {
    'live.vampire.dim': (s) => { s.osc('sine', 110, 104, 0.6, { gain: 0.1, attack: 0.2 }); s.noise(0.5, { type: 'lowpass', f0: 300, gain: 0.05, attack: 0.2 }); return 0.62; },
    'live.vampire.rise': (s) => { s.osc('sine', 392, 523, 0.5, { gain: 0.04, attack: 0.1 }); s.osc('sine', 784, 1046, 0.5, { gain: 0.015, attack: 0.15 }); return 0.52; },
    'live.vampire.frag': (s) => { s.noise(0.015, { type: 'bandpass', f0: 4500, q: 4, gain: 0.12 }); s.osc('triangle', 1568, 1568, 0.3, { gain: 0.02 }); s.osc('triangle', 2093, 2093, 0.25, { gain: 0.015, at: 0.08 }); return 0.34; },
    'live.vampire.still': (s) => { s.osc('sine', 55, 55, 0.45, { gain: 0.06, attack: 0.05 }); return 0.46; },
    'live.vampire.pulse': (s) => {
      s.noise(0.02, { type: 'highpass', f0: 2600, gain: 0.35, attack: 0.0004 });
      s.osc('sine', 110, 34, 0.6, { gain: 0.36 });
      s.noise(0.55, { type: 'lowpass', f0: 1400, f1: 150, gain: 0.12, at: 0.02 });
      s.osc('sine', 523, 523, 0.5, { gain: 0.03, at: 0.05 });
      return 0.65;
    },
    'live.vampire.settle': (s) => { s.osc('sine', 262, 262, 0.5, { gain: 0.03, attack: 0.15 }); s.osc('sine', 392, 392, 0.5, { gain: 0.02, attack: 0.15 }); return 0.55; },
  },
};
