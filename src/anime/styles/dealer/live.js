// DEALER's Awakening, "POKER", with the real player (live cinematic; registered by index.js through
// registerLiveScript, script id = the Style id, length = the room's hold, AWAKEN.hold). No portrait, no likeness:
// the customised player himself, the real ball, plain pixel cards (thin rectangles) and thin pink elastic lines.
// The beat sheet (request 12 §20, 0-2900 ms): the camera moves in, a relaxed stance (0-350); cards appear round his
// hands, pink energy stretches between them (350-850); an elegant handle, the cards orbit, thin elastic ribbons form
// (850-1400); the cards converge, a decisive gesture, the energy contracts into the ball (1400-1850); a white-magenta
// pressure burst, cards scatter (1850-2200); the aura settles, the camera restores (2200-2900).
import { sat } from '../../live/kit.js';

const P = { core: '#fff4fa', pink: '#f7b6d2', main: '#e0408a', purple: '#6a2c8c', gold: '#e8c25a', ink: '#140a12' };
const HOLD = 'hold';
const T_IN = 0.35, T_CARDS = 0.85, T_GATHER = 1.4, T_BURST = 1.85, T_SETTLE = 2.2, DUR = 2.9;
const N = 5;
// a card: a thin rectangle standing at (x, y, z), turned by a (its long side), drawn as three pixel lines
function card(g, x, y, z, a, alpha) {
  const ux = Math.cos(a) * 0.32, uz = Math.sin(a) * 0.32, vx = -Math.sin(a) * 0.2, vz = Math.cos(a) * 0.2;
  g.lineW(x - ux - vx, y, z - uz - vz, x + ux - vx, y, z + uz - vz, P.main, 1, alpha);
  g.lineW(x - ux, y, z - uz, x + ux, y, z + uz, P.core, 2, alpha);
  g.lineW(x - ux + vx, y, z - uz + vz, x + ux + vx, y, z + uz + vz, P.main, 1, alpha);
  g.lineW(x + ux * 0.7 + vx, y, z + uz * 0.7 + vz, x + ux + vx, y, z + uz + vz, P.gold, 1, alpha);
}
// where card i sits at local time t: round the hands, orbiting, converging on the ball
function cardAt(C, i, t) {
  const a0 = (i / N) * Math.PI * 2, spin = t * 3.2 + a0;
  const r = t < T_CARDS ? 1.2 + 0.6 * sat((t - T_IN) / 0.4) : t < T_GATHER ? 1.8 + 0.3 * Math.sin(t * 4 + i) : 1.9 * (1 - sat((t - T_GATHER) / (T_BURST - T_GATHER - 0.05)));
  return { x: C.x + Math.cos(spin) * r, y: C.y + Math.sin(spin) * r * 0.5, z: 3.4 + Math.sin(spin * 0.7 + i) * 0.5, a: spin * 1.5 };
}

export default {
  id: 'dealer', name: 'dealer.poker', dur: DUR, tail: 1.4, pal: P,
  title: { t: T_BURST + 0.04, d: 0.85, text: 'POKER', scale: 2, y: 0.8, pal: [P.core, P.main], bar: P.ink },

  // ---------------------------------------------------------------- the body: relaxed, an elegant handle, a decisive gesture
  body: {
    face: [[0, 0.1], [T_IN, 0.2, 'io'], [T_CARDS, 0.3, 'io'], [T_GATHER, 0.1, 'io'], [T_BURST, 0.3, 'snap'], [DUR, 0.15, 'io']],
    crouch: [[0, 0.03], [T_IN, 0.02, 'io'], [T_CARDS, 0.06, 'io'], [T_GATHER, 0.1, 'io'], [T_BURST - 0.04, 0.12, 'io'], [T_BURST, 0.02, 'snap'], [DUR, 0.03, 'io']],
    lf: [[0, 0], [T_CARDS, 0.04, 'io'], [T_BURST, -0.06, 'snap'], [DUR, 0, 'io']],
    lr: [[0, 0], [T_CARDS, 0.06, 'io'], [T_GATHER, -0.06, 'io'], [T_BURST, 0, 'io'], [DUR, 0]],
    nod: [[0, 0], [T_IN, -0.05, 'io'], [T_GATHER, 0.05, 'io'], [T_BURST, -0.1, 'snap'], [DUR, 0, 'io']],
    twist: [[0, 0], [T_CARDS, 0.25, 'io'], [T_GATHER, -0.2, 'io'], [T_BURST, 0.3, 'snap'], [DUR, 0, 'io']],
    wide: [[0, 0.2], [T_IN, 0.18, 'io'], [T_BURST, 0.38, 'snap'], [DUR, 0.2, 'io']],
    jit: [[0, 0], [T_BURST, 0], [T_BURST + 0.04, 0.14, 'io'], [T_BURST + 0.18, 0, 'io'], [DUR, 0]],
    slide: [[0, [0, 0]], [DUR, [0, 0]]],
    lift: [[0, 0], [DUR, 0]],
    // the ball hand: low, an elegant circle (the handle), up to the chest, the decisive gesture out
    hS: [[0, [0.3, 0.4, -1.4]], [T_IN, [0.45, 0.35, -0.6], 'io'], [T_CARDS, [0.5, 0.1, 0.2], 'io'], [1.1, [0.45, 0.5, -0.3], 'io'], [T_GATHER, [0.4, 0.25, 0.5], 'io'], [T_BURST - 0.04, [0.35, 0.2, 0.7], 'io'], [T_BURST, [0.75, 0.3, 0.3], 'snap'], [DUR, [0.3, 0.4, -1.4], 'io']],
    hW: [[0, [0.25, 0.4, -1.4]], [T_IN, [0.4, -0.3, -0.4], 'io'], [T_CARDS, [0.45, -0.35, 0.2], 'io'], [T_GATHER, [0.4, -0.2, 0.4], 'io'], [T_BURST, [0.3, -0.5, 0], 'snap'], [DUR, [0.25, 0.4, -1.4], 'io']],
    pS: [[0, 0], [DUR, 0]], pW: [[0, 0], [DUR, 0]],
    fS: [[0, [0.1, 0.42, 0]], [DUR, [0.1, 0.42, 0]]],
    fW: [[0, [-0.1, 0.42, 0]], [DUR, [-0.1, 0.42, 0]]],
    fSon: [[0, 0], [0.2, 1], [2.6, 1], [DUR, 0]], fWon: [[0, 0], [0.2, 1], [2.6, 1], [DUR, 0]],
  },

  // ---------------------------------------------------------------- the camera: in, a slow drift with the handle, the burst
  lens: {
    follow: 0.5,
    z: [[0, 1], [T_IN, 1.45, 'io'], [T_CARDS, 1.55, 'io'], [T_GATHER, 1.7, 'io'], [T_BURST - 0.02, 1.8, 'io'], [T_BURST + 0.04, 1.95, 'snap'], [T_SETTLE + 0.1, 1.45, 'out3'], [DUR - 0.04, 1, 'io']],
    ox: [[0, 0], [T_CARDS, 0.05, 'io'], [T_GATHER, -0.04, 'io'], [T_BURST, 0, 'io'], [DUR - 0.04, 0]],
    oy: [[0, 0], [T_GATHER, 0.05, 'io'], [T_BURST, 0.02], [DUR - 0.04, 0]],
    roll: [[0, 0], [DUR, 0]],
    fz: [[0, 3], [T_GATHER, 3.4, 'io'], [DUR, 3]],
  },
  shake: [{ t: T_BURST, amp: 2, f: 16, d: 7, ang: 0.3 }],

  // ---------------------------------------------------------------- light: a soft dark, a pink floor light at the burst
  stage: {
    col: '#0c060b',
    dark: [[0, 0], [T_IN, 0.45, 'io'], [T_CARDS, 0.55], [T_GATHER, 0.68], [T_BURST - 0.02, 0.75], [T_BURST, 0.3, HOLD], [T_SETTLE, 0.4], [DUR - 0.04, 0, 'io']],
    pool: [[0, 80], [T_IN, 34, 'io'], [T_GATHER, 24], [T_BURST - 0.02, 20], [T_BURST, 70, HOLD], [DUR - 0.04, 90]],
    mono: [[0, 0], [DUR, 0]],
    bars: [[0, 0], [T_IN, 0.1, 'io'], [DUR - 0.3, 0.1], [DUR - 0.04, 0, 'io']],
    rimCol: P.main, rim: [[0, 0], [T_CARDS, 0.35], [T_GATHER, 0.6], [T_BURST, 1, HOLD], [T_SETTLE + 0.2, 0.45], [DUR - 0.04, 0]],
    floorCol: P.main, floor: [[0, 0], [T_CARDS, 0.2], [T_GATHER, 0.4], [T_BURST, 0.85, HOLD], [T_SETTLE + 0.2, 0.25], [DUR, 0]],
    floorR: [[0, 4], [T_GATHER, 5], [T_BURST, 11, HOLD], [DUR, 4]],
    vignCol: '#0a0409', vign: [[0, 0], [T_IN, 0.55, 'io'], [DUR - 0.3, 0.55], [DUR - 0.04, 0, 'io']],
  },
  // a pink outline that breathes with the handle, brightest at the burst, gone at the end
  aura: {
    k: [[0, 0], [T_IN, 0.2], [T_CARDS, 0.4], [T_GATHER, 0.55], [T_BURST - 0.01, 0.6], [T_BURST, 1.1, HOLD], [T_SETTLE, 0.55], [DUR - 0.05, 0, 'io']],
    h: 7, amp: 0.5, speed: 1.1, side: 1, w: 1, alpha: 0.55, cols: [P.core, P.pink, P.main, P.purple, P.ink],
  },
  flash: [{ t: T_BURST, d: 0.05, col: '#fff4fa', a: 0.4 }],
  impact: [{ t: T_BURST + 0.01, d: 0.08, n: 20, frames: [{ bg: P.ink, sil: P.main }, { bg: P.purple, sil: P.ink, lines: P.pink }] }],
  lines: [],

  cues: [
    { t: 0.05, sfx: 'live.dealer.in', v: 0.6 },
    { t: T_IN + 0.05, sfx: 'live.dealer.cards', v: 0.6 },
    { t: T_CARDS + 0.05, sfx: 'live.dealer.orbit', v: 0.5 },
    { t: T_GATHER, sfx: 'live.dealer.gather', v: 0.6 },
    { t: T_BURST, sfx: 'live.dealer.burst', v: 1 },
    { t: T_SETTLE + 0.1, sfx: 'live.dealer.settle', v: 0.5 },
  ],

  // ---------------------------------------------------------------- effects (plain cards, thin elastic lines, a burst)
  fx: [
    // -- the cards (350-1850): appear round the hands, orbit, converge on the ball
    ...Array.from({ length: N }, (_, i) => ({ t: T_IN + i * 0.06, d: T_BURST - T_IN - i * 0.06, pass: i % 2 ? 'back' : 'front', tag: 'props', fn: (g, lt, C) => {
      const t = T_IN + i * 0.06 + lt, k = cardAt(C, i, t), on = sat(lt / 0.12) * (1 - sat((t - (T_BURST - 0.06)) / 0.06));
      card(g, k.x, k.y, k.z, k.a, on);
    } })),
    // -- elastic (500-1850): thin pink lines stretched card to card, shortening as they converge
    { t: T_IN + 0.15, d: T_BURST - T_IN - 0.15, pass: 'front', tag: 'energy', fn: (g, lt, C) => {
      const t = T_IN + 0.15 + lt, a = sat(lt / 0.3) * (1 - sat((t - (T_BURST - 0.08)) / 0.08));
      for (let i = 0; i < N; i++) {
        if (i === 2 && t < T_CARDS) continue;
        const A = cardAt(C, i, t), B = cardAt(C, (i + 1) % N, t), sag = 0.25 * (1 - sat((t - T_CARDS) / 0.4));
        const mx = (A.x + B.x) / 2, my = (A.y + B.y) / 2, mz = (A.z + B.z) / 2 - sag;
        g.lineW(A.x, A.y, A.z, mx, my, mz, P.pink, 1, 0.7 * a);
        g.lineW(mx, my, mz, B.x, B.y, B.z, P.main, 1, 0.7 * a);
      }
    } },
    // -- contraction (1400-1850): pink motes drawn into the ball hand
    { t: T_GATHER, d: T_BURST - T_GATHER, pass: 'split', tag: 'energy', fn: (g, lt, C) => g.gather({ x: C.x + 0.4, y: C.y, z: 3.6, z0: [1.5, 5], lt, dur: [0.25, 0.4], stagger: 0.03, n: 12, seed: C.seed + 9, r: [2, 4], swirl: 0.3, cols: [P.purple, P.main, P.pink], core: P.core, split: true }) },
    // -- the burst (1.85): a white-magenta pressure ring and cards scattering
    { t: T_BURST, d: 0.5, pass: 'split', tag: 'waves', fn: (g, lt, C) => g.wave({ x: C.x, y: C.y, lt, dur: 0.42, kind: 'ring', r0: 0.6, r1: 10, w0: 2, w1: 1, ease: 'out3', cols: [P.core, P.pink, P.main], split: true, glow: P.main, glowA: 0.2 }) },
    { t: T_BURST, d: 0.6, pass: 'split', tag: 'sparks', fn: (g, lt, C) => g.parts({ x: C.x + 0.4, y: C.y, z: [2.5, 4], lt, n: 10, seed: C.seed + 40, shape: 'card', r: [0.3, 0.7], speed: [6, 11], up: [2, 5], drag: 2, grav: 14, spin: 7, life: [0.35, 0.6], size: [2, 3], cols: [P.core, P.pink, P.main], split: true }) },
    // -- settle: one slow pale ring
    { t: T_SETTLE, d: 0.6, pass: 'back', tag: 'waves', fn: (g, lt, C) => g.ring({ x: C.x, y: C.y, r: 2.8, w: 1, col: P.pink, alpha: 0.55 * (1 - sat(lt / 0.55)) }) },
  ],

  // the sounds (synthesized here, original - tones and noise, never a voice)
  sounds: {
    'live.dealer.in': (s) => { s.osc('sine', 220, 220, 0.5, { gain: 0.05, attack: 0.12 }); s.noise(0.4, { type: 'lowpass', f0: 500, f1: 200, gain: 0.03, attack: 0.1 }); return 0.52; },
    'live.dealer.cards': (s) => { for (let i = 0; i < 5; i++) s.noise(0.02, { type: 'bandpass', f0: 3800 + i * 200, q: 4, gain: 0.09, attack: 0.0005, at: i * 0.05 }); s.osc('triangle', 880, 1320, 0.2, { gain: 0.02 }); return 0.28; },
    'live.dealer.orbit': (s) => { s.sweep(600, 1400, 0.5, { gain: 0.03, q: 6 }); s.osc('sine', 330, 440, 0.5, { gain: 0.025, attack: 0.1 }); return 0.52; },
    'live.dealer.gather': (s) => { s.sweep(1800, 300, 0.4, { gain: 0.04, q: 5 }); s.osc('sine', 180, 120, 0.4, { gain: 0.04 }); return 0.42; },
    'live.dealer.burst': (s) => {
      s.noise(0.03, { type: 'highpass', f0: 2600, gain: 0.32, attack: 0.0004 });
      s.osc('sine', 120, 520, 0.12, { gain: 0.12 });
      s.osc('sine', 80, 40, 0.5, { gain: 0.25, at: 0.02 });
      return 0.55;
    },
    'live.dealer.settle': (s) => { s.osc('sine', 330, 330, 0.5, { gain: 0.03, attack: 0.15 }); s.osc('sine', 494, 494, 0.5, { gain: 0.02, attack: 0.15 }); return 0.55; },
  },
};
