// GHOST's Awakening, "WAZZZZZUUUUUPPPP!!!!", with the real player (live cinematic; registered by index.js through
// registerLiveScript, script id = the Style id, length = the room's hold, AWAKEN.hold).
// The idea: A CALL. The court goes cold and dark; a ring goes out along the floor three times, like a phone ringing in
// an empty house; on each ring he thins a little more, until only his pale green outline stands in the dark and the
// mist creeps in. On the last ring he picks up - a hard green-white cut, a cold wave, and he is solid again with the
// spectral flame on him. Nobody else is touched or drawn on; no face, no mask, no figure: rings, mist, light.
// Reference: the game's cutscene is a phone call (the request §9; the showcase tun_ikGRiTY); its mask is NOT drawn.
import { ev, sat, lerp } from '../../live/kit.js';

const P = { core: '#f0fff7', hot: '#ccffe6', mid: '#78ffb5', deep: '#2f8f66', dark: '#18362b', ink: '#05100c', bright: '#ccffe6' };
const MIST = ['#ccffe6', '#78ffb5', '#2f8f66'];
const HOLD = 'hold';
const R1 = 0.35, R2 = 0.95, R3 = 1.55, T_PICK = 2.12, DUR = 3.0;

export default {
  id: 'ghost', name: 'ghost.wazzup', dur: DUR, tail: 2.4, pal: P,
  title: { t: 2.2, d: 0.75, text: 'WAZZZZZUUUUUPPPP!!!!', scale: 2, y: 0.8, pal: ['#ffffff', P.mid], bar: P.deep },

  // ---------------------------------------------------------------- the body: still, listening; then the pick-up
  body: {
    face: [[0, 0.2], [0.5, 0.05, 'io'], [T_PICK - 0.1, 0.05], [T_PICK, 0.55, HOLD], [DUR, 0.2, 'io']],
    crouch: [[0, 0.1], [0.6, 0.18, 'io'], [1.8, 0.22], [T_PICK, 0.55, 'snap'], [2.5, 0.3, 'back'], [DUR, 0.1]],
    nod: [[0, 0.1], [R1, 0.25, 'io'], [R2, 0.4, 'io'], [R3, 0.55, 'io'], [T_PICK, 0.05, 'snap'], [2.6, 0.2, 'out3'], [DUR, 0.1]],
    lr: [[0, 0], [R2, 0.08, 'io'], [R3, -0.06, 'io'], [T_PICK, 0], [DUR, 0]],
    lift: [[0, 0], [1.0, 0.25, 'io'], [1.9, 0.55, 'io'], [T_PICK, 0, 'snap'], [DUR, 0]],          // (he floats as he thins)
    wide: [[0, 0], [T_PICK, 0.45, HOLD], [2.7, 0.3], [DUR, 0]],
    // the strong hand comes up to the side of the head (holding a call), slowly; the weak hand hangs
    hS: [[0, [0.2, 0.5, -1.9]], [0.45, [0.2, 0.5, -1.9]], [1.1, [0.15, 0.55, 0.65], 'io3'], [T_PICK - 0.05, [0.15, 0.55, 0.7]], [T_PICK, [0.9, 0.9, 0.2], 'snap'], [2.7, [0.4, 0.8, -1.2], 'out3'], [DUR, [0.2, 0.5, -1.9]]],
    hW: [[0, [0.2, 0.5, -1.9]], [T_PICK - 0.05, [0.1, 0.5, -1.95]], [T_PICK, [0.5, 1.1, -0.4], 'snap'], [2.7, [0.2, 0.7, -1.4], 'out3'], [DUR, [0.2, 0.5, -1.9]]],
    pS: [[0, 1]], pW: [[0, 1]],
    fS: [[0, [0.05, 0.5, 0]], [T_PICK, [0.6, 0.6, 0], HOLD], [2.8, [0.3, 0.55, 0], 'io'], [DUR, [0.05, 0.5, 0]]],
    fW: [[0, [-0.05, 0.5, 0]], [T_PICK, [-0.5, 0.6, 0], HOLD], [2.8, [-0.25, 0.55, 0], 'io'], [DUR, [-0.05, 0.5, 0]]],
    fSon: [[0, 0], [0.3, 1], [2.8, 1], [DUR, 0]], fWon: [[0, 0], [0.3, 1], [2.8, 1], [DUR, 0]],
  },

  // ---------------------------------------------------------------- the camera: a slow creep in; one cut on the pick-up
  lens: {
    follow: 0.5,
    z: [[0, 1], [R3, 1.55, 'io'], [T_PICK - 0.02, 1.75, 'io'], [T_PICK, 1.4, HOLD], [2.6, 1.32, 'out3'], [DUR - 0.04, 1, 'io']],
    ox: [[0, 0], [R3, -0.04, 'io'], [T_PICK, 0.04, HOLD], [DUR - 0.04, 0]],
    oy: [[0, 0], [R3, 0.05, 'io'], [DUR - 0.04, 0]],
    roll: [[0, 0], [T_PICK - 0.02, -0.9, 'io'], [T_PICK, 0.7, HOLD], [2.8, 0, 'io']],
    fz: [[0, 3.3], [T_PICK, 4.0, 'io'], [T_PICK + 0.01, 3.2, HOLD], [DUR, 3.3]],
  },
  shake: [{ t: T_PICK, amp: 4, f: 18, d: 9, ang: 0.4 }],

  // ---------------------------------------------------------------- light: a dark, cold house; then he answers
  stage: {
    col: '#030a07',
    dark: [[0, 0], [0.3, 0.82, 'io'], [R3, 0.9], [T_PICK - 0.02, 0.95], [T_PICK, 0.75, HOLD], [2.7, 0.7], [DUR - 0.04, 0, 'io']],
    pool: [[0, 80], [0.3, 36, 'io'], [R2, 26], [R3, 18, 'io'], [T_PICK - 0.02, 10], [T_PICK, 48, HOLD], [2.7, 40], [DUR - 0.04, 90]],
    mono: [[0, 0], [0.3, 0.6, 'io'], [DUR - 0.3, 0.6], [DUR - 0.04, 0, 'io']],
    bars: [[0, 0], [0.4, 0.1, 'io'], [DUR - 0.3, 0.1], [DUR - 0.04, 0, 'io']],
    rimCol: P.mid, rim: [[0, 0], [R1, 0.5], [R2, 0.75], [R3, 1], [T_PICK, 1, HOLD], [2.7, 0.5], [DUR - 0.04, 0]],
    // he thins on every ring; at the pick-up he is solid at once
    heroA: [[0, 1], [R1 + 0.05, 1], [R2, 0.72, 'io'], [R3, 0.45, 'io'], [1.9, 0.3, 'io'], [T_PICK - 0.01, 0.3], [T_PICK, 1, HOLD]],
    heroTint: '#0c2a1e', heroTintA: [[0, 0], [R2, 0.25, 'io'], [1.9, 0.45, 'io'], [T_PICK - 0.01, 0.45], [T_PICK, 0, HOLD]],
    floorCol: P.mid, floor: [[0, 0], [R1, 0.18], [R3, 0.3], [T_PICK, 0.5, HOLD], [2.8, 0.2], [DUR, 0]],
    floorR: [[0, 3], [T_PICK, 6, HOLD], [DUR, 4]],
    vignCol: '#010604', vign: [[0, 0], [0.4, 0.8, 'io'], [DUR - 0.3, 0.8], [DUR - 0.04, 0, 'io']],
  },
  aura: {
    k: [[0, 0], [R1, 0.25], [R3, 0.35], [T_PICK - 0.01, 0.2], [T_PICK, 1.25, HOLD], [2.7, 0.85], [DUR - 0.05, 0, 'io']],
    h: 14, amp: 3.0, speed: 0.5, side: 3, w: 2, alpha: 0.85, cols: [P.core, P.hot, P.mid, P.deep, P.dark],
  },
  flash: [{ t: T_PICK, d: 0.07, col: '#dffff0', a: 0.85 }],
  impact: [{ t: T_PICK + 0.02, d: 0.12, n: 22, frames: [{ bg: '#e8fff4', sil: P.ink }, { bg: P.ink, sil: P.mid, lines: P.hot }] }],
  lines: [],

  cues: [
    { t: 0.0, sfx: 'live.ghost.hush', v: 0.9 },
    { t: R1, sfx: 'live.ghost.ring', v: 0.8 },
    { t: R2, sfx: 'live.ghost.ring', v: 0.75, pitch: 0.97 },
    { t: R3, sfx: 'live.ghost.ring', v: 0.7, pitch: 0.94 },
    { t: R2 + 0.1, ghost: { col: P.mid, life: 0.7, alpha: 0.5, vx: -1.2, vy: -0.3 }, at: R2 + 0.1 },
    { t: R3 + 0.1, ghost: { col: P.hot, life: 0.7, alpha: 0.45, vx: 1.4, vy: 0.2 }, at: R3 + 0.1 },
    { t: 1.85, sfx: 'live.ghost.breath', v: 0.7 },
    { t: T_PICK, sfx: 'live.ghost.pick', v: 1 },
    { t: T_PICK + 0.04, ghost: { col: P.deep, life: 0.8, alpha: 0.6, hold: 0.2 }, at: 1.95 },
    { t: 2.4, sfx: 'live.ghost.after', v: 0.6 },
  ],

  // ---------------------------------------------------------------- effects (rings, mist, wisps, the wave)
  fx: [
    // -- the rings: three, each a bright floor ring going out and a dashed one following it
    ...[R1, R2, R3].map((t, i) => ({ t, d: 0.75, pass: 'split', tag: 'waves', fn: (g, lt, C) => g.wave({ x: C.x, y: C.y, lt, dur: 0.72, r0: 0.6, r1: 8 + i * 1.5, w0: 2, w1: 1, ease: 'out3', cols: [P.core, P.hot, P.mid, P.deep], split: true, glow: P.mid, glowA: 0.2 }) })),
    ...[R1, R2, R3].map((t, i) => ({ t: t + 0.1, d: 0.75, pass: 'split', tag: 'waves', fn: (g, lt, C) => g.wave({ x: C.x, y: C.y, lt, dur: 0.7, r0: 0.4, r1: 6 + i, w0: 1, ease: 'out3', cols: [P.mid, P.deep, P.dark], kind: 'dash', n: 22, frac: 0.45, split: true }) })),
    // -- the mist creeps in from far out and settles at his feet
    { t: 0.2, d: T_PICK - 0.2, pass: 'split', tag: 'mist', fn: (g, lt, C) => g.mist({ x: C.x, y: C.y, lt, n: 24, seed: C.seed + 1, r: [1.5, 8], z: [0.1, 1.4], w: [9, 22], cols: MIST, alpha: 0.75 * sat(lt / 0.8), drift: 0.8, span: 12, pull: 1 - 0.4 * sat((lt - 0.6) / 1.2), split: true }) },
    // -- wisps lift off him as he thins (thin vertical lights, slow)
    { t: R2, d: T_PICK - R2, pass: 'split', tag: 'sparks', fn: (g, lt, C) => g.parts({ x: C.hx, y: C.hy, lt, n: 18, seed: C.seed + 2, shape: 'vline', radial: false, r: [0.3, 1.6], z: [1, 6], up: [1.2, 2.8], turb: 0.15, life: [0.7, 1.2], loop: 1.0, len: 4, size: 1, cols: [P.core, P.hot, P.mid, P.deep], glow: P.deep, glowK: 0.5, split: true }) },
    // -- a thin still ring at his feet that tightens with each ring
    { t: R1, d: T_PICK - R1, pass: 'split', tag: 'waves', fn: (g, lt, C) => g.ring({ x: C.x, y: C.y, r: lerp(3, 1.4, sat(lt / 1.6)), w: 1, col: P.mid, alpha: 0.8 * sat(lt / 0.3), kind: 'dash', n: 16, frac: 0.55, rot: -lt * 0.6, split: true }) },

    // -- the pick-up (T_PICK): a cold wave out along the floor, a column of light, shards of green-white
    { t: T_PICK, d: 0.6, pass: 'split', tag: 'waves', fn: (g, lt, C) => g.wave({ x: C.x, y: C.y, lt, dur: 0.55, r0: 0.4, r1: 9, w0: 3, w1: 1, ease: 'out3', cols: [P.core, P.hot, P.mid, P.deep], split: true, glow: P.mid, glowA: 0.3 }) },
    { t: T_PICK, d: 0.34, pass: 'back', tag: 'energy', fn: (g, lt, C) => g.beam({ x: C.x, y: C.y, z0: 0, z1: 12 * (1 - sat(lt / 0.34)) + 3, w: lt < 0.08 ? 6 : lt < 0.18 ? 3 : 1, cols: [P.core, P.mid], alpha: 1 - sat((lt - 0.12) / 0.22) }) },
    { t: T_PICK, d: 0.7, pass: 'split', tag: 'debris', fn: (g, lt, C) => g.parts({ x: C.x, y: C.y, z: [0.5, 6], lt, n: 28, seed: C.seed + 3, shape: 'shard', r: [0.2, 0.8], speed: [2, 8], up: [1, 6], drag: 3, grav: 3, spin: 4, life: [0.3, 0.65], size: [1, 3], cols: [P.core, P.hot, P.mid, P.deep], core: P.core, glow: P.hot, glowK: 0.6, split: true }) },
    // -- after: the mist rolls away from him
    { t: T_PICK, d: 2.6, pass: 'split', tag: 'mist', fn: (g, lt, C) => g.mist({ x: C.x, y: C.y, lt, n: 22, seed: C.seed + 4, r: [0.8, 3 + 6 * sat(lt / 1.2)], z: [0.1, 1.2], w: [9, 20], cols: MIST, alpha: 0.8 * sat(lt / 0.1) * (1 - sat((lt - 1.6) / 1.0)), drift: 1.2, span: 11, split: true }) },
  ],

  // the sounds (synthesized here, original): a cold hush, a two-tone ring, a breath, the pick-up crack, a hiss after
  sounds: {
    'live.ghost.hush': (s) => { s.osc('sine', 52, 46, 1.6, { gain: 0.12, attack: 0.6 }); s.noise(1.6, { type: 'lowpass', f0: 380, gain: 0.05, attack: 0.8 }); return 1.7; },
    'live.ghost.ring': (s) => {
      for (let i = 0; i < 4; i++) { s.osc('sine', 1180, 1175, 0.05, { gain: 0.05, at: i * 0.075 }); s.osc('sine', 1480, 1470, 0.05, { gain: 0.04, at: i * 0.075 + 0.0375 }); }
      s.osc('sine', 300, 280, 0.35, { gain: 0.03, attack: 0.05 });
      return 0.4;
    },
    'live.ghost.breath': (s) => { s.noise(0.32, { type: 'bandpass', f0: 1600, f1: 900, q: 2.5, gain: 0.07, attack: 0.14 }); s.osc('sine', 140, 110, 0.3, { gain: 0.03, attack: 0.1 }); return 0.34; },
    'live.ghost.pick': (s) => {
      s.noise(0.02, { type: 'highpass', f0: 3800, gain: 0.4, attack: 0.0006 });
      s.sweep(4200, 300, 0.35, { gain: 0.14, q: 1.6 });
      s.osc('sine', 98, 41, 0.5, { gain: 0.3 });
      s.noise(0.4, { type: 'lowpass', f0: 900, f1: 200, gain: 0.08, at: 0.05 });
      return 0.6;
    },
    'live.ghost.after': (s) => { s.noise(0.9, { type: 'bandpass', f0: 2400, f1: 1200, q: 3, gain: 0.04, attack: 0.3 }); s.osc('sine', 330, 247, 0.8, { gain: 0.025, attack: 0.25 }); return 0.95; },
  },
};
void ev;
