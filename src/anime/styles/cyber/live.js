// CYBER's Awakening, "THE BIG LEAGUES", with the real player (live cinematic; registered by index.js through
// registerLiveScript, script id = the Style id, length = the room's hold, AWAKEN.hold).
// The idea (request 12 §10 timeline, 0-2700 ms): the camera comes in, he goes still and small cybernetic lights come on
// at his limbs; thin cyan scan lines travel up through his body and the four limb points light one by one; motion
// echoes - short rapid movements of his own body, cyan and yellow afterimages, the world dimmed and slowed; yellow-cyan
// energy builds, digital fragments orbit him, he drops into an aggressive stance; the echoes converge, a white-cyan
// impact frame, a thin digital pressure wave across the floor; the camera comes back with his enhanced state kept.
// Nobody else is touched or drawn on; never a face or a drawn machine: lines, squares, rings and his own silhouette.
import { sat } from '../../live/kit.js';

const P = { core: '#e8fcff', cyan: '#27f2ff', cyan2: '#119fb0', yellow: '#edff42', magenta: '#ff39b8', graphite: '#141923', steel: '#3a4a5c', ink: '#05070c' };
const HOLD = 'hold';
const T_LIGHTS = 0.3, T_ECHO = 0.8, T_BUILD = 1.3, T_HIT = 1.8, T_BACK = 2.05, DUR = 2.7;

// the scan: a thin horizontal band of cyan rising through his body (z from the feet to the head), with a white edge
function scan(g, C, u, i) {
  const z = 0.2 + 6.2 * u, w = 1.2, a = 0.85 * Math.sin(Math.PI * sat(u));
  g.lineW(C.hx - w, C.hy, z, C.hx + w, C.hy, z, P.cyan, 1, a);
  g.lineW(C.hx - w * 0.7, C.hy, z + 0.12, C.hx + w * 0.7, C.hy, z + 0.12, i % 2 ? P.core : P.cyan2, 1, a * 0.7);
}
// the four limb points (hands and feet, roughly): each lights at its own time
const LIMB = [[-0.9, 3.3], [0.9, 3.3], [-0.45, 0.4], [0.45, 0.4]];

export default {
  id: 'cyber', name: 'cyber.bigLeagues', dur: DUR, tail: 2.0, pal: P,
  title: { t: 1.9, d: 0.8, text: 'THE BIG LEAGUES', scale: 2, y: 0.8, pal: ['#ffffff', P.cyan], bar: P.graphite },

  // ---------------------------------------------------------------- the body: still, the scan, rapid echoes, the stance, the hit
  body: {
    face: [[0, 0.1], [T_LIGHTS, 0.25, 'io'], [T_ECHO, 0.3, 'io'], [1.0, -0.25, 'snap'], [1.12, 0.45, 'snap'], [1.24, 0.2, 'snap'], [T_BUILD, 0.35, 'io'], [T_HIT, 0.1, 'snap'], [DUR, 0.2, 'io']],
    crouch: [[0, 0.05], [T_LIGHTS, 0.1, 'io'], [T_ECHO, 0.2, 'io'], [1.0, 0.45, 'snap'], [1.12, 0.25, 'snap'], [1.24, 0.5, 'snap'], [T_BUILD, 0.6, 'io'], [1.65, 0.85, 'io'], [T_HIT, 0.5, 'snap'], [T_BACK, 0.45, 'io'], [DUR, 0.35, 'io']],
    lr: [[0, 0], [T_ECHO, 0, 'io'], [0.92, 0.55, 'snap'], [1.04, -0.55, 'snap'], [1.16, 0.4, 'snap'], [1.28, 0, 'snap'], [DUR, 0]],
    lf: [[0, 0], [T_BUILD, 0.1, 'io'], [1.65, 0.45, 'io'], [T_HIT, 0.7, 'snap'], [T_BACK, 0.4, 'io'], [DUR, 0.3, 'io']],
    nod: [[0, 0], [T_LIGHTS, 0.15, 'io'], [T_ECHO, 0.25, 'io'], [T_BUILD, 0.35, 'io'], [T_HIT, -0.2, 'snap'], [T_BACK, 0.05, 'io'], [DUR, 0.05]],
    wide: [[0, 0.1], [T_ECHO, 0.15, 'io'], [T_BUILD, 0.45, 'io'], [1.65, 0.7, 'io'], [T_HIT, 0.8, 'snap'], [DUR, 0.45, 'io']],
    jit: [[0, 0], [T_BUILD, 0, HOLD], [1.45, 0.06, 'io'], [1.75, 0.1, 'io'], [T_HIT, 0, 'snap'], [DUR, 0]],
    // the hands: at his sides (still), up at the scan, quick guard flicks with the echoes, low and wide for the stance
    hS: [[0, [0.1, 0.7, -1.5]], [T_LIGHTS, [0.2, 0.8, -1.4], 'io'], [T_ECHO, [0.6, 0.6, -0.3], 'io'], [1.0, [1.0, 0.3, 0.2], 'snap'], [1.12, [0.3, 0.9, -0.6], 'snap'], [T_BUILD, [0.5, 0.9, -1.0], 'io'], [1.7, [0.2, 1.1, -0.9], 'io'], [T_HIT, [1.1, 0.6, -0.2], 'snap'], [T_BACK, [0.6, 0.8, -1.0], 'io'], [DUR, [0.3, 0.7, -1.3], 'io']],
    hW: [[0, [0.1, -0.7, -1.5]], [T_LIGHTS, [0.2, -0.8, -1.4], 'io'], [T_ECHO, [0.6, -0.6, -0.3], 'io'], [1.0, [0.3, -0.9, -0.6], 'snap'], [1.12, [1.0, -0.3, 0.2], 'snap'], [T_BUILD, [0.5, -0.9, -1.0], 'io'], [1.7, [0.2, -1.1, -0.9], 'io'], [T_HIT, [1.1, -0.6, -0.2], 'snap'], [T_BACK, [0.6, -0.8, -1.0], 'io'], [DUR, [0.3, -0.7, -1.3], 'io']],
    pS: [[0, 1]], pW: [[0, 1]],
    fS: [[0, [0.05, 0.45, 0]], [T_ECHO, [0.1, 0.5, 0], 'io'], [1.0, [0.5, 0.6, 0], 'snap'], [1.24, [0.2, 0.8, 0], 'snap'], [T_BUILD, [0.3, 0.9, 0], 'io'], [T_HIT, [0.7, 0.9, 0], 'snap'], [DUR, [0.25, 0.6, 0], 'io']],
    fW: [[0, [-0.05, 0.45, 0]], [T_ECHO, [-0.1, 0.5, 0], 'io'], [1.12, [-0.5, 0.6, 0], 'snap'], [1.24, [-0.2, 0.8, 0], 'snap'], [T_BUILD, [-0.35, 0.9, 0], 'io'], [T_HIT, [-0.3, 0.9, 0], 'snap'], [DUR, [-0.25, 0.6, 0], 'io']],
    fSon: [[0, 0], [0.2, 1], [2.4, 1], [DUR, 0]], fWon: [[0, 0], [0.2, 1], [2.4, 1], [DUR, 0]],
  },

  // ---------------------------------------------------------------- the camera: in on him, a slow drift during the echoes, a punch at the hit, back
  lens: {
    follow: 0.55,
    z: [[0, 1], [T_LIGHTS, 1.5, 'io'], [T_ECHO, 1.6, 'io'], [T_BUILD, 1.7, 'io'], [T_HIT - 0.02, 1.85, 'io'], [T_HIT, 2.05, HOLD], [T_BACK, 1.6, 'out3'], [DUR - 0.04, 1, 'io']],
    ox: [[0, 0], [T_ECHO, 0.02, 'io'], [T_BUILD, -0.02, 'io'], [T_HIT, 0, HOLD], [DUR - 0.04, 0]],
    oy: [[0, 0], [T_LIGHTS, 0.03, 'io'], [T_BUILD, 0.05, 'io'], [T_HIT, -0.02, HOLD], [DUR - 0.04, 0]],
    roll: [[0, 0], [T_BUILD, 0.3, 'io'], [T_HIT, -0.6, HOLD], [T_BACK + 0.1, 0, 'io']],
    fz: [[0, 3.2], [T_BUILD, 2.6, 'io'], [T_HIT, 2.9, HOLD], [DUR, 3.2]],
  },
  shake: [{ t: T_HIT, amp: 4, f: 24, d: 6, ang: 0.2 }],

  // ---------------------------------------------------------------- light: a dark graphite court, a cyan rim, the hit
  stage: {
    col: '#05070c',
    dark: [[0, 0], [T_LIGHTS, 0.55, 'io'], [T_ECHO, 0.72, 'io'], [T_HIT - 0.02, 0.75], [T_HIT, 0.3, HOLD], [T_BACK, 0.45], [DUR - 0.04, 0, 'io']],
    pool: [[0, 80], [T_LIGHTS, 34, 'io'], [T_BUILD, 26], [T_HIT - 0.02, 24], [T_HIT, 60, HOLD], [DUR - 0.04, 90]],
    mono: [[0, 0], [T_ECHO, 0.45, 'io'], [T_BUILD, 0.3, 'io'], [DUR - 0.3, 0.2], [DUR - 0.04, 0, 'io']],
    bars: [[0, 0], [T_LIGHTS, 0.1, 'io'], [DUR - 0.3, 0.1], [DUR - 0.04, 0, 'io']],
    rimCol: P.cyan, rim: [[0, 0], [T_LIGHTS, 0.5], [T_BUILD, 0.8], [T_HIT, 1, HOLD], [T_BACK + 0.2, 0.5], [DUR - 0.04, 0]],
    floorCol: P.cyan2, floor: [[0, 0], [T_LIGHTS, 0.3], [T_BUILD, 0.55], [T_HIT, 0.9, HOLD], [T_BACK + 0.2, 0.3], [DUR, 0]],
    floorR: [[0, 4], [T_BUILD, 2.5], [T_HIT, 9, HOLD], [DUR, 4]],
    vignCol: '#02040a', vign: [[0, 0], [T_LIGHTS, 0.7, 'io'], [DUR - 0.3, 0.7], [DUR - 0.04, 0, 'io']],
  },
  aura: {
    k: [[0, 0], [T_LIGHTS, 0.25], [T_ECHO, 0.45], [T_BUILD, 0.85], [T_HIT - 0.01, 1], [T_HIT, 1.25, HOLD], [T_BACK, 0.65], [DUR - 0.05, 0, 'io']],
    h: 7, amp: 1.5, speed: 2.4, side: 2, w: 1, alpha: 0.65, cols: [P.core, P.cyan, P.yellow, P.cyan2, P.graphite],
  },
  flash: [{ t: T_HIT, d: 0.06, col: '#e8fcff', a: 0.8 }],
  impact: [{ t: T_HIT + 0.01, d: 0.1, n: 24, frames: [{ bg: '#e8fcff', sil: P.ink }, { bg: P.ink, sil: P.cyan, lines: P.yellow }] }],
  lines: [],

  cues: [
    { t: 0.05, sfx: 'live.cyber.click', v: 0.7 },
    { t: T_LIGHTS, sfx: 'live.cyber.scan', v: 0.7 },
    // the echoes: his own body left behind at each rapid move (cyan, yellow, magenta offsets)
    { t: 0.95, ghost: { col: P.cyan, life: 0.45, alpha: 0.5, vx: 0.8, vy: 0 }, at: 0.9 },
    { t: 1.07, ghost: { col: P.yellow, life: 0.45, alpha: 0.45, vx: -0.8, vy: 0 }, at: 1.02 },
    { t: 1.19, ghost: { col: P.magenta, life: 0.4, alpha: 0.35, vx: 0.6, vy: 0.2 }, at: 1.14 },
    { t: T_ECHO + 0.1, sfx: 'live.cyber.echo', v: 0.7 },
    { t: T_BUILD, sfx: 'live.cyber.build', v: 0.8 },
    { t: T_HIT, sfx: 'live.cyber.hit', v: 1 },
    { t: T_HIT + 0.03, ghost: { col: P.cyan, life: 0.5, alpha: 0.5, hold: 0.12 }, at: T_HIT - 0.1 },
    { t: T_BACK + 0.1, sfx: 'live.cyber.settle', v: 0.6 },
  ],

  // ---------------------------------------------------------------- effects (lights, the scan, echoes, fragments, the hit, the wave)
  fx: [
    // -- small lights at the four limbs (0-0.3), then each limb lit by the scan in turn (0.3-0.8)
    ...LIMB.map(([dx, z], i) => ({ t: 0.04 + i * 0.05, d: DUR - 0.1, pass: 'front', tag: 'energy', fn: (g, lt, C) => {
      const on = sat(lt / 0.06), pop = i < 4 && lt > T_LIGHTS + i * 0.12 - 0.04 - i * 0.05 ? 1 : 0.45, fade = 1 - sat((lt - (DUR - 0.5)) / 0.4);
      const x = C.hx + dx * (C.m || 1);
      g.lineW(x - 0.12, C.hy, z, x + 0.12, C.hy, z, pop > 0.5 ? P.core : P.cyan, 2, on * fade * (0.6 + 0.4 * pop));
    } })),
    ...[0, 1, 2].map((i) => ({ t: T_LIGHTS + i * 0.16, d: 0.32, pass: 'front', tag: 'energy', fn: (g, lt, C) => scan(g, C, sat(lt / 0.3), i) })),
    ...LIMB.map(([dx, z], i) => ({ t: T_LIGHTS + 0.08 + i * 0.11, d: 0.25, pass: 'split', tag: 'sparks', fn: (g, lt, C) => g.parts({ x: C.hx + dx * (C.m || 1), y: C.hy, z: [z - 0.1, z + 0.1], lt, n: 6, seed: C.seed + 7 + i, shape: 'dot', r: [0.1, 0.3], speed: [1, 3], up: [0, 1], drag: 2, grav: 0, life: [0.15, 0.25], size: 1, cols: [P.core, P.cyan], split: true }) })),
    // -- the echoes (0.8-1.3): thin streaks at the sides of each rapid move
    ...[0, 1, 2].map((i) => ({ t: 0.9 + i * 0.12, d: 0.3, pass: 'back', tag: 'energy', fn: (g, lt, C) => {
      const s = i % 2 ? -1 : 1, a = 0.9 * (1 - sat(lt / 0.3));
      for (let k = 0; k < 3; k++) g.lineW(C.hx - s * (0.6 + k * 0.5), C.hy, 1 + k * 1.4, C.hx - s * (2.4 + k * 0.7), C.hy, 1 + k * 1.4, k === 1 ? P.yellow : P.cyan, 1, a);
    } })),
    // -- the build (1.3-1.8): digital fragments orbiting, a hum ring at his feet
    { t: T_BUILD, d: 0.55, pass: 'split', tag: 'sparks', fn: (g, lt, C) => g.parts({ x: C.hx, y: C.hy, z: [0.8, 4.5], lt, n: 20, seed: C.seed + 20, shape: 'chip', r: [1.4, 2.4], speed: [-3, -1], up: [-0.2, 0.4], drag: 0.5, grav: 0, spin: 9, life: [0.35, 0.5], size: [1, 2], cols: [P.cyan, P.yellow, P.core, P.cyan2], split: true }) },
    { t: T_BUILD, d: 0.5, pass: 'back', tag: 'waves', fn: (g, lt, C) => g.ring({ x: C.x, y: C.y, r: 1.7 - 0.6 * sat(lt / 0.45), w: 1, col: P.yellow, alpha: 0.9 * (0.6 + 0.4 * Math.sin(lt * 46)), kind: 'dash', n: 18, frac: 0.5 }) },
    // -- the hit (1.8): a thin digital pressure wave, a cyan dashed ring after it, sparks
    { t: T_HIT, d: 0.6, pass: 'split', tag: 'waves', fn: (g, lt, C) => g.wave({ x: C.x, y: C.y, lt, dur: 0.5, kind: 'jagged', jag: 0.12, regen: 0.04, r0: 0.6, r1: 11, w0: 2, w1: 1, ease: 'out3', cols: [P.core, P.cyan, P.yellow, P.cyan2], split: true, glow: P.cyan, glowA: 0.2 }) },
    { t: T_HIT + 0.05, d: 0.6, pass: 'back', tag: 'waves', fn: (g, lt, C) => g.ring({ x: C.x, y: C.y, r: 1 + 8.5 * sat(lt / 0.45), w: 1, col: P.cyan, alpha: 0.8 * (1 - sat((lt - 0.2) / 0.4)), kind: 'dash', n: 28, frac: 0.4 }) },
    // the floor's grid flash: short straight lines out from him (a digital pressure, never a crater)
    ...[0, 1, 2, 3, 4, 5, 6, 7].map((i) => ({ t: T_HIT, d: 0.7, pass: 'back', tag: 'debris', fn: (g, lt, C) => {
      const a = (i / 8) * Math.PI * 2, L = 1 + 5 * sat(lt / 0.25), fade = 1 - sat((lt - 0.3) / 0.4);
      g.floorLine({ x0: C.x + Math.cos(a) * 0.6, y0: C.y + Math.sin(a) * 0.6, x1: C.x + Math.cos(a) * L, y1: C.y + Math.sin(a) * L, u: 1, col: i % 2 ? P.yellow : P.cyan, w: 1, alpha: 0.85 * fade });
    } })),
    { t: T_HIT, d: 0.5, pass: 'split', tag: 'sparks', fn: (g, lt, C) => g.parts({ x: C.hx, y: C.hy, z: [1.5, 4], lt, n: 18, seed: C.seed + 40, shape: 'shard', r: [0.4, 1], speed: [5, 11], up: [-0.5, 2], drag: 3, grav: 1, spin: 6, life: [0.2, 0.45], size: [1, 2], cols: [P.core, P.cyan, P.yellow], core: P.core, glow: P.cyan, glowK: 0.4, split: true }) },
    { t: T_HIT, d: 0.22, pass: 'front', tag: 'energy', fn: (g, lt, C) => g.glint({ x: C.hx, y: C.hy, z: 3.6, lt, dur: 0.2, r: 6, col: P.core }) },
    // -- back (2.05-2.7): a few cyan pixels drifting up, his enhanced state stays
    { t: T_BACK, d: 0.6, pass: 'split', tag: 'energy', fn: (g, lt, C) => g.parts({ x: C.hx, y: C.hy, z: [0.5, 3.5], lt, n: 10, seed: C.seed + 50, shape: 'dot', r: [0.5, 1.2], speed: [0.3, 1], up: [0.6, 1.4], drag: 1.5, grav: -0.3, life: [0.4, 0.6], size: 1, cols: [P.cyan, P.yellow, P.core], split: true }) },
  ],

  // the sounds (synthesized here, original - clicks, hums, tones and a bass impact; never a voice)
  sounds: {
    'live.cyber.click': (s) => { for (let i = 0; i < 4; i++) s.osc('square', 2800 + i * 400, 2800 + i * 400, 0.012, { gain: 0.035, lp: 6000, at: i * 0.07 }); s.osc('sine', 55, 55, 0.3, { gain: 0.06, attack: 0.1, at: 0.05 }); return 0.36; },
    'live.cyber.scan': (s) => { s.osc('sawtooth', 120, 240, 0.5, { gain: 0.04, lp: 1000, attack: 0.08 }); s.sweep(900, 3200, 0.5, { gain: 0.03, q: 6 }); return 0.52; },
    'live.cyber.echo': (s) => { for (let i = 0; i < 3; i++) s.noise(0.06, { type: 'bandpass', f0: 1400 + i * 500, q: 2, gain: 0.1, at: i * 0.12 }); return 0.4; },
    'live.cyber.build': (s) => { s.osc('sawtooth', 60, 180, 0.45, { gain: 0.05, lp: 900, attack: 0.05 }); s.sweep(400, 2600, 0.45, { gain: 0.04, q: 3 }); return 0.48; },
    'live.cyber.hit': (s) => {
      s.noise(0.02, { type: 'lowpass', f0: 3000, gain: 0.45, attack: 0.0005 });
      s.osc('sine', 100, 30, 0.6, { gain: 0.36 });
      s.osc('square', 60, 50, 0.3, { gain: 0.04, lp: 500 });
      s.noise(0.5, { type: 'lowpass', f0: 1600, f1: 160, gain: 0.12, at: 0.02 });
      return 0.65;
    },
    'live.cyber.settle': (s) => { s.osc('sine', 880, 660, 0.3, { gain: 0.02 }); s.osc('sine', 60, 55, 0.5, { gain: 0.05, attack: 0.1 }); return 0.52; },
  },
};
