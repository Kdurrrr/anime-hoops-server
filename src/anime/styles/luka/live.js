// LUKA's Awakening, "THE ONE AND ONLY", with the real player (live cinematic; registered by index.js through
// registerLiveScript, script id = the Style id, length = the room's hold, AWAKEN.hold). No portrait, no likeness: the
// customised player himself does the basketball.
// The beat sheet (request 12 §23, 0-2900 ms): the camera moves in, the court goes black and white, the ball stays in
// view (0-400); a controlled hesitation, a faint gold outline (400-900); precise dribbles - the feet plant, the ball
// changes hands, a short gold afterimage (900-1450); a final stepback posture, gold gathers (1450-1900); a crisp
// white-gold pulse (1900-2200); the colour comes back, the gold stays (2200-2900). Restrained: thin gold lines, small
// floor flashes, one pulse. Nobody else is touched or drawn.
import { sat } from '../../live/kit.js';

const P = { core: '#fffaf0', gold: '#e8b84a', hot: '#ffe7a8', white: '#f6f4ee', ink: '#26262b', blue: '#4f6fd8' };
const HOLD = 'hold';
const T_HESI = 0.4, T_DRIB = 0.9, T_STEP = 1.45, T_PULSE = 1.9, T_SETTLE = 2.2, DUR = 2.9;
// the dribble beats (s): the ball meets the floor at each; the hand it comes back to alternates (a crossover, back,
// a between-the-legs)
const BEATS = [0.98, 1.12, 1.26, 1.38];

export default {
  id: 'luka', name: 'luka.oneAndOnly', dur: DUR, tail: 1.4, pal: P,
  title: { t: T_PULSE + 0.04, d: 0.85, text: 'THE ONE AND ONLY', scale: 2, y: 0.8, pal: ['#ffffff', P.gold], bar: P.ink },

  // ---------------------------------------------------------------- the body: hesitation, dribbles, the stepback posture
  body: {
    face: [[0, 0.15], [T_HESI, 0.25, 'io'], [T_DRIB, 0.3, 'io'], [T_STEP, 0.45, 'io'], [T_PULSE, 0.45, HOLD], [DUR, 0.2, 'io']],
    crouch: [[0, 0.08], [T_HESI, 0.18, 'io'], [0.7, 0.32, 'io'], [T_DRIB, 0.3, 'io'], [1.05, 0.36, 'io'], [1.2, 0.3, 'io'], [1.35, 0.36, 'io'], [T_STEP, 0.2, 'io'], [1.62, 0.12, 'back'], [T_PULSE, 0.1, HOLD], [T_SETTLE, 0.06, 'io'], [DUR, 0.04, 'io']],
    // the hesitation leans in (the threat), the stepback leans away
    lf: [[0, 0], [T_HESI, 0.12, 'io'], [0.7, 0.3, 'io'], [0.82, 0.05, 'snap'], [T_DRIB, 0.15, 'io'], [T_STEP, 0.2, 'io'], [1.6, -0.18, 'snap'], [T_PULSE, -0.12, HOLD], [T_SETTLE, 0, 'io'], [DUR, 0, 'io']],
    lr: [[0, 0], [1.05, -0.12, 'io'], [1.2, 0.12, 'io'], [1.35, -0.08, 'io'], [T_STEP, 0, 'io'], [DUR, 0]],
    nod: [[0, 0], [T_HESI, 0.12, 'io'], [T_DRIB, 0.2, 'io'], [T_STEP, 0.05, 'io'], [T_PULSE, -0.08, HOLD], [DUR, 0, 'io']],
    twist: [[0, 0], [0.7, 0.2, 'io'], [T_DRIB, -0.05, 'io'], [1.05, -0.2, 'io'], [1.2, 0.2, 'io'], [1.35, -0.1, 'io'], [T_STEP, 0.15, 'io'], [T_PULSE, 0.2, HOLD], [DUR, 0, 'io']],
    wide: [[0, 0.25], [T_HESI, 0.4, 'io'], [T_DRIB, 0.5, 'io'], [T_STEP, 0.45, 'io'], [1.62, 0.6, 'snap'], [T_PULSE, 0.55, HOLD], [DUR, 0.25, 'io']],
    jit: [[0, 0], [DUR, 0]],
    // the stepback, on the stage only: a small hop back and the return before the end (visual only)
    slide: [[0, [0, 0]], [T_STEP, [0, 0]], [1.6, [-0.9, 0], 'snap'], [T_PULSE, [-0.9, 0], HOLD], [T_SETTLE + 0.1, [-0.6, 0], 'io'], [DUR, [0, 0], 'io']],
    lift: [[0, 0], [T_STEP, 0], [1.52, 0.35, 'out3'], [1.62, 0, 'io'], [DUR, 0]],
    // the dribbling hand low and working; the guide hand out; at the posture the ball comes up to the set point
    hS: [[0, [0.35, 0.35, -1.5]], [T_HESI, [0.45, 0.4, -1.8], 'io'], [0.7, [0.55, 0.45, -2.2], 'io'], [T_DRIB, [0.4, 0.4, -1.9], 'io'],
      [1.05, [0.45, 0.05, -2.1], 'io'], [1.2, [0.4, 0.45, -2], 'io'], [1.35, [0.3, 0.1, -2.1], 'io'], [T_STEP, [0.5, 0.2, -1.2], 'io'], [1.65, [0.55, 0.15, 0.4], 'snap'], [T_PULSE, [0.5, 0.15, 0.6], HOLD], [T_PULSE + 0.06, [0.6, 0.2, 0.9], 'snap'], [DUR, [0.3, 0.35, -1.6], 'io']],
    hW: [[0, [0.2, 0.4, -1.4]], [T_HESI, [0.35, 0.6, -1.1], 'io'], [T_DRIB, [0.3, 0.55, -1.6], 'io'], [1.05, [0.45, 0.2, -2], 'io'], [1.2, [0.25, 0.6, -1.3], 'io'], [1.35, [0.35, 0.3, -2], 'io'], [T_STEP, [0.3, 0.4, -1.2], 'io'], [1.65, [0.45, -0.05, 0.2], 'snap'], [T_PULSE, [0.45, -0.05, 0.3], HOLD], [DUR, [0.15, 0.35, -1.8], 'io']],
    pS: [[0, 0], [T_STEP, 1], [DUR, 0]], pW: [[0, 0], [T_STEP, 1], [DUR, 0]],
    // the feet plant on every beat (a lifted foot comes down)
    fS: [[0, [0.15, 0.45, 0]], [0.95, [0.35, 0.5, 0.25], 'io'], [BEATS[0], [0.45, 0.5, 0], 'snap'], [1.22, [0.2, 0.55, 0.2], 'io'], [BEATS[2], [0.25, 0.55, 0], 'snap'], [T_STEP, [0.3, 0.5, 0.15], 'io'], [1.6, [-0.1, 0.55, 0], 'snap'], [DUR, [0.1, 0.45, 0], 'io']],
    fW: [[0, [-0.15, 0.45, 0]], [1.08, [-0.05, 0.45, 0.25], 'io'], [BEATS[1], [0.05, 0.45, 0], 'snap'], [1.34, [-0.2, 0.5, 0.2], 'io'], [BEATS[3], [-0.25, 0.5, 0], 'snap'], [1.6, [-0.5, 0.5, 0], 'snap'], [DUR, [-0.1, 0.45, 0], 'io']],
    fSon: [[0, 0], [0.2, 1], [2.6, 1], [DUR, 0]], fWon: [[0, 0], [0.2, 1], [2.6, 1], [DUR, 0]],
  },

  // ---------------------------------------------------------------- the camera: in, a slow drift with the dribbles, the pulse punch, back
  lens: {
    follow: 0.5,
    z: [[0, 1], [T_HESI, 1.45, 'io'], [T_DRIB, 1.55, 'io'], [T_STEP, 1.7, 'io'], [T_PULSE, 1.75, 'io'], [T_PULSE + 0.04, 1.92, 'snap'], [T_SETTLE + 0.1, 1.4, 'out3'], [DUR - 0.04, 1, 'io']],
    ox: [[0, 0], [T_DRIB, 0.03, 'io'], [T_STEP, -0.03, 'io'], [DUR - 0.04, 0, 'io']],
    oy: [[0, 0], [T_HESI, 0.04, 'io'], [T_PULSE, 0.02], [DUR - 0.04, 0]],
    roll: [[0, 0], [T_DRIB, -1, 'io'], [T_STEP, 1.5, 'io'], [T_PULSE, 0, 'snap'], [DUR, 0]],
    fz: [[0, 3], [T_STEP, 3.2, 'io'], [DUR, 3]],
  },
  shake: [{ t: T_PULSE, amp: 2.2, f: 16, d: 9, ang: 1.57 }],

  // ---------------------------------------------------------------- light: black and white, a gold rim on him, a soft floor light
  stage: {
    col: '#0e0e10',
    dark: [[0, 0], [T_HESI, 0.45, 'io'], [T_STEP, 0.6], [T_PULSE - 0.02, 0.7], [T_PULSE, 0.3, HOLD], [T_SETTLE, 0.35], [DUR - 0.04, 0, 'io']],
    pool: [[0, 80], [T_HESI, 36, 'io'], [T_STEP, 28], [T_PULSE - 0.02, 24], [T_PULSE, 70, HOLD], [DUR - 0.04, 90]],
    mono: [[0, 0], [0.35, 1, 'io'], [T_SETTLE, 1], [2.65, 0, 'io'], [DUR, 0]],
    bars: [[0, 0], [T_HESI, 0.1, 'io'], [DUR - 0.3, 0.1], [DUR - 0.04, 0, 'io']],
    rimCol: P.gold, rim: [[0, 0], [T_HESI, 0.35], [T_STEP, 0.65], [T_PULSE, 1, HOLD], [T_SETTLE + 0.2, 0.55], [DUR - 0.04, 0]],
    floorCol: P.gold, floor: [[0, 0], [T_DRIB, 0.25], [T_STEP, 0.45], [T_PULSE, 0.75, HOLD], [T_SETTLE + 0.2, 0.3], [DUR, 0]],
    floorR: [[0, 4], [T_STEP, 3.6], [T_PULSE, 10, HOLD], [DUR, 4]],
    vignCol: '#060608', vign: [[0, 0], [T_HESI, 0.55, 'io'], [DUR - 0.3, 0.55], [DUR - 0.04, 0, 'io']],
  },
  // a faint gold outline at the hesitation, gathering at the posture, kept a little after the pulse, gone at the end
  aura: {
    k: [[0, 0], [T_HESI, 0.12], [T_DRIB, 0.3], [T_STEP, 0.45], [T_PULSE - 0.01, 0.75], [T_PULSE, 1.1, HOLD], [T_SETTLE, 0.55], [DUR - 0.05, 0, 'io']],
    h: 7, amp: 0.5, speed: 0.9, side: 1, w: 1, alpha: 0.55, cols: [P.core, P.hot, P.gold, P.blue, P.ink],
  },
  flash: [{ t: T_PULSE, d: 0.05, col: '#fffaf0', a: 0.42 }],
  impact: [{ t: T_PULSE + 0.01, d: 0.08, n: 20, frames: [{ bg: '#fffaf0', sil: P.ink }, { bg: P.ink, sil: P.gold, lines: P.hot }] }],
  lines: [],

  cues: [
    { t: 0.05, sfx: 'live.luka.in', v: 0.6 },
    { t: T_HESI + 0.25, sfx: 'live.luka.squeak', v: 0.6 },
    ...BEATS.map((t) => ({ t, sfx: 'live.luka.dribble', v: 0.75 })),
    ...BEATS.map((t) => ({ t: t + 0.02, ghost: { col: P.gold, life: 0.3, alpha: 0.35, hold: 0.05 }, at: t - 0.04 })),
    { t: 1.6, sfx: 'live.luka.squeak', v: 0.7 },
    { t: T_STEP + 0.1, sfx: 'live.luka.gather', v: 0.7 },
    { t: T_PULSE, sfx: 'live.luka.pulse', v: 1 },
    { t: T_SETTLE + 0.1, sfx: 'live.luka.settle', v: 0.5 },
  ],

  // ---------------------------------------------------------------- effects (restrained: floor flashes, thin gold lines, one pulse)
  fx: [
    // -- the hesitation: a thin gold line traced round his feet (a faint outline on the floor)
    { t: T_HESI, d: T_DRIB - T_HESI + 0.2, pass: 'back', tag: 'waves', fn: (g, lt, C) => g.ring({ x: C.x, y: C.y, r: 2.2, w: 1, col: P.gold, alpha: 0.6 * sat(lt / 0.2) * (1 - sat((lt - 0.5) / 0.2)), kind: 'dash', n: 18, frac: 0.5, rot: lt * 1.5 }) },
    // -- the dribbles: a small white floor flash where the ball meets the floor, a thin gold arc for each hand change
    ...BEATS.map((t, i) => ({ t, d: 0.22, pass: 'back', tag: 'waves', fn: (g, lt, C) => g.ring({ x: C.hx, y: C.hy + (i % 2 ? -0.5 : 0.5), r: 0.3 + 1.4 * sat(lt / 0.18), w: 1, col: i % 2 ? P.white : P.hot, alpha: 0.85 * (1 - sat(lt / 0.22)) }) })),
    ...BEATS.map((t, i) => ({ t: t - 0.06, d: 0.24, pass: 'split', tag: 'energy', fn: (g, lt, C) => { const a = sat(lt / 0.12), s = i % 2 ? 1 : -1; for (let k = 0; k < 6; k++) { const u0 = (k / 6) * a, u1 = ((k + 1) / 6) * a; g.lineW(C.hx - s * (0.8 - 1.6 * u0), C.hy, 1 + Math.sin(u0 * Math.PI) * 0.6, C.hx - s * (0.8 - 1.6 * u1), C.hy, 1 + Math.sin(u1 * Math.PI) * 0.6, k % 2 ? P.gold : P.hot, 1, 0.9 * (1 - sat((lt - 0.12) / 0.12))); } } })),
    // -- the posture: thin gold lines converge on the ball at the set point (energy accumulates)
    { t: T_STEP, d: T_PULSE - T_STEP, pass: 'split', tag: 'energy', fn: (g, lt, C) => g.gather({ x: C.hx, y: C.hy, z: 5, z0: [1, 6], lt, dur: [0.18, 0.26], stagger: 0.14, n: 12, seed: C.seed + 7, r: [2.5, 4], swirl: 0.4, cols: [P.ink, P.blue, P.gold, P.hot], core: P.core, split: true }) },
    { t: 1.6, d: 0.25, pass: 'back', tag: 'waves', fn: (g, lt, C) => g.ring({ x: C.x, y: C.y, r: 0.5 + 2.2 * sat(lt / 0.2), w: 1, col: P.white, alpha: 0.8 * (1 - sat(lt / 0.25)) }) },
    // -- the pulse (1.9): a crisp white-gold ring, a glint at the ball, a few thin sparks
    { t: T_PULSE, d: 0.5, pass: 'split', tag: 'waves', fn: (g, lt, C) => g.wave({ x: C.x, y: C.y, lt, dur: 0.4, kind: 'clean', r0: 0.6, r1: 10, w0: 2, w1: 1, ease: 'out3', cols: [P.core, P.hot, P.gold], split: true, glow: P.gold, glowA: 0.2 }) },
    { t: T_PULSE, d: 0.2, pass: 'front', tag: 'light', fn: (g, lt, C) => g.glint({ x: C.hx, y: C.hy, z: 5.5, lt, dur: 0.18, r: 5, col: P.core }) },
    { t: T_PULSE, d: 0.5, pass: 'split', tag: 'sparks', fn: (g, lt, C) => g.parts({ x: C.hx, y: C.hy, z: [3, 6], lt, n: 9, seed: C.seed + 30, shape: 'shard', r: [0.3, 0.8], speed: [4, 8], up: [0, 2], drag: 3, grav: 0.4, spin: 4, life: [0.25, 0.45], size: [1, 1], cols: [P.core, P.hot, P.gold], split: true }) },
    // -- settle: one slow gold ring fades as the colour comes back
    { t: T_SETTLE, d: 0.6, pass: 'back', tag: 'waves', fn: (g, lt, C) => g.ring({ x: C.x, y: C.y, r: 3, w: 1, col: P.gold, alpha: 0.6 * (1 - sat(lt / 0.55)), kind: 'dash', n: 24, frac: 0.55, rot: -lt }) },
  ],

  // the sounds (synthesized here, original - tones and noise, never a voice)
  sounds: {
    'live.luka.in': (s) => { s.osc('sine', 165, 165, 0.45, { gain: 0.07, attack: 0.12 }); s.noise(0.35, { type: 'lowpass', f0: 500, f1: 200, gain: 0.04, attack: 0.1 }); return 0.47; },
    'live.luka.squeak': (s) => { s.osc('square', 2200, 2700, 0.06, { gain: 0.03, attack: 0.004 }); s.osc('sine', 3300, 3900, 0.05, { gain: 0.02, at: 0.01 }); return 0.07; },
    'live.luka.dribble': (s) => { s.osc('sine', 125, 70, 0.1, { gain: 0.26 }); s.noise(0.025, { type: 'lowpass', f0: 1500, gain: 0.16, attack: 0.0005 }); return 0.11; },
    'live.luka.gather': (s) => { s.sweep(500, 2200, 0.4, { gain: 0.04, q: 6 }); s.osc('sine', 392, 392, 0.4, { gain: 0.03, attack: 0.1 }); return 0.42; },
    'live.luka.pulse': (s) => {
      s.noise(0.02, { type: 'highpass', f0: 2600, gain: 0.3, attack: 0.0004 });
      s.osc('sine', 110, 36, 0.55, { gain: 0.3 });
      s.osc('sine', 587, 587, 0.45, { gain: 0.03, at: 0.04 });
      s.osc('sine', 880, 880, 0.4, { gain: 0.02, at: 0.06 });
      return 0.6;
    },
    'live.luka.settle': (s) => { s.osc('sine', 294, 294, 0.5, { gain: 0.03, attack: 0.15 }); s.osc('sine', 440, 440, 0.5, { gain: 0.02, attack: 0.15 }); return 0.55; },
  },
};
