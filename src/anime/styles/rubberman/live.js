// RUBBERMAN's Awakening, "LIBERATION", with the real player (live cinematic; registered by index.js through
// registerLiveScript, script id = the Style id, length = the room's hold, AWAKEN.hold).
// The idea (request 12 §13 timeline, 0-2900 ms): the camera comes in on him, the ball bounces, a soft drum starts;
// an exaggerated shoulder roll with white cloud ribbons beginning to curl round him; a small elastic squash and
// stretch with ribbons moving on the beat; a joyful wide stance, the ribbons spiral up and gold sparks come off them;
// a white-gold pressure pulse goes out with a big arms-up movement; the cloud aura settles and the camera comes back.
// Nobody else is touched or drawn on; no portrait, no hat, no emblem: ribbons (white with pale lavender shading),
// sparks, the pulse. Reference: request §13 (the game's own cutscene, rub 4:00-4:12, is a close-up: not drawn).
import { sat } from '../../live/kit.js';

const P = { core: '#ffffff', cloud: '#fff8ee', lav: '#c9b8f0', lav2: '#9d8cc8', gold: '#ffb43c', hot: '#ffe2a8', red: '#e8323c', deep: '#8a1420', ink: '#1e1a22' };
const HOLD = 'hold';
const T_ROLL = 0.35, T_ELASTIC = 0.9, T_JOY = 1.45, T_PULSE = 1.9, T_SETTLE = 2.2, DUR = 2.9;
const BEATS = [0.12, 0.47, 0.82, 1.17, 1.52, 1.87];   // the soft drum under it (one every 0.35 s, into the pulse)

export default {
  id: 'rubberman', name: 'rubberman.liberation', dur: DUR, tail: 2.2, pal: P,
  title: { t: 2.05, d: 0.75, text: 'LIBERATION', scale: 2, y: 0.8, pal: ['#ffffff', P.gold], bar: P.lav2 },

  // ---------------------------------------------------------------- the body: bounce, shoulder roll, squash-stretch, joy, the pulse
  body: {
    face: [[0, 0.2], [T_ROLL, 0.35, 'io'], [T_ELASTIC, 0.15, 'io'], [T_JOY, 0.3, 'io'], [T_PULSE, 0.1, 'snap'], [DUR, 0.2, 'io']],
    // the ball bounces (0-0.35), the shoulders roll (0.35-0.9), a squash and a stretch (0.9-1.45), bouncy (1.45-1.9)
    crouch: [[0, 0.15], [0.12, 0.35, 'io'], [0.25, 0.15, 'io'], [T_ROLL, 0.3, 'io'], [0.6, 0.45, 'io'], [T_ELASTIC, 0.3, 'io'], [1.05, 0.85, 'io'], [1.2, 0.0, 'snap'], [T_JOY, 0.45, 'io'], [1.62, 0.25, 'io'], [1.8, 0.7, 'io'], [T_PULSE, 0.05, 'snap'], [T_SETTLE, 0.35, 'io'], [DUR, 0.15, 'io']],
    lr: [[0, 0], [T_ROLL, 0, 'io'], [0.5, 0.35, 'io'], [0.68, -0.35, 'io'], [0.85, 0.25, 'io'], [T_ELASTIC, 0, 'io'], [T_JOY, 0.15, 'io'], [1.65, -0.15, 'io'], [T_PULSE, 0, 'snap'], [DUR, 0]],
    nod: [[0, 0.15], [T_ROLL, 0.2, 'io'], [0.6, -0.1, 'io'], [T_ELASTIC, 0.25, 'io'], [1.2, -0.3, 'snap'], [T_JOY, 0.1, 'io'], [T_PULSE, -0.35, 'snap'], [T_SETTLE, 0, 'io'], [DUR, 0.1]],
    lift: [[0, 0], [1.15, 0, HOLD], [1.25, 0.9, 'out3'], [1.4, 0, 'in3'], [T_PULSE - 0.05, 0, HOLD], [T_PULSE + 0.08, 1.2, 'out3'], [T_SETTLE + 0.05, 0, 'in3'], [DUR, 0]],
    wide: [[0, 0.1], [T_ROLL, 0.3, 'io'], [T_ELASTIC, 0.2, 'io'], [1.05, 0.6, 'io'], [1.2, 0.05, 'snap'], [T_JOY, 0.6, 'io'], [T_PULSE, 0.75, 'snap'], [DUR, 0.2, 'io']],
    // strong hand: dribbles (0-0.35), elbows round with the shoulder roll, then up; weak hand mirrors loose; both flung
    // high and wide at the pulse
    hS: [[0, [0.3, 0.6, -1.3]], [0.12, [0.35, 0.6, -2.0], 'io'], [0.25, [0.3, 0.6, -1.2], 'io'], [T_ROLL, [0.35, 0.6, -1.9], 'io'], [0.55, [-0.2, 0.9, -0.2], 'io'], [0.75, [0.4, 0.8, 0.3], 'io'], [T_ELASTIC, [0.3, 0.6, -1.2], 'io'], [1.2, [0.2, 0.5, 1.2], 'snap'], [T_JOY, [0.5, 1.0, 0.4], 'io'], [1.7, [0.4, 1.1, 1.0], 'io'], [T_PULSE - 0.08, [0.3, 0.6, -0.9], 'io'], [T_PULSE, [0.1, 1.4, 1.6], 'snap'], [T_SETTLE, [0.3, 1.0, 0.6], 'io'], [DUR, [0.3, 0.6, -1.2], 'io']],
    hW: [[0, [0.3, -0.6, -1.2]], [T_ROLL, [0.3, -0.6, -1.2], 'io'], [0.55, [0.4, -0.8, 0.3], 'io'], [0.75, [-0.2, -0.9, -0.2], 'io'], [T_ELASTIC, [0.3, -0.6, -1.2], 'io'], [1.2, [0.2, -0.5, 1.2], 'snap'], [T_JOY, [0.5, -1.0, 0.4], 'io'], [1.7, [0.4, -1.1, 1.0], 'io'], [T_PULSE - 0.08, [0.3, -0.6, -0.9], 'io'], [T_PULSE, [0.1, -1.4, 1.6], 'snap'], [T_SETTLE, [0.3, -1.0, 0.6], 'io'], [DUR, [0.3, -0.6, -1.2], 'io']],
    pS: [[0, 1]], pW: [[0, 1]],
    fS: [[0, [0.05, 0.5, 0]], [T_ELASTIC, [0.1, 0.6, 0], 'io'], [1.05, [0.1, 0.9, 0], 'io'], [1.2, [0.05, 0.4, 0.5], 'snap'], [T_JOY, [0.2, 0.8, 0], 'io'], [T_PULSE, [0.3, 1.0, 0], 'snap'], [DUR, [0.05, 0.5, 0], 'io']],
    fW: [[0, [-0.05, 0.5, 0]], [T_ELASTIC, [-0.1, 0.6, 0], 'io'], [1.05, [-0.1, 0.9, 0], 'io'], [1.2, [-0.05, 0.4, 0.5], 'snap'], [T_JOY, [-0.2, 0.8, 0], 'io'], [T_PULSE, [-0.3, 1.0, 0], 'snap'], [DUR, [-0.05, 0.5, 0], 'io']],
    fSon: [[0, 0], [0.2, 1], [2.6, 1], [DUR, 0]], fWon: [[0, 0], [0.2, 1], [2.6, 1], [DUR, 0]],
  },

  // ---------------------------------------------------------------- the camera: in toward him, a small bob on the beat, a punch at the pulse, back
  lens: {
    follow: 0.55,
    z: [[0, 1], [T_ROLL, 1.45, 'io'], [T_ELASTIC, 1.55, 'io'], [1.2, 1.62, 'io'], [T_JOY, 1.5, 'io'], [T_PULSE - 0.02, 1.6, 'io'], [T_PULSE, 1.85, HOLD], [T_SETTLE, 1.5, 'out3'], [DUR - 0.04, 1, 'io']],
    ox: [[0, 0], [T_ROLL, 0.02, 'io'], [T_JOY, -0.03, 'io'], [T_PULSE, 0, HOLD], [DUR - 0.04, 0]],
    oy: [[0, 0], [T_ROLL, 0.03, 'io'], [1.2, -0.04, 'io'], [T_JOY, 0.02, 'io'], [T_PULSE, -0.02, HOLD], [DUR - 0.04, 0]],
    roll: [[0, 0], [0.6, 0.5, 'io'], [0.85, -0.5, 'io'], [T_ELASTIC, 0, 'io'], [T_PULSE, 0.6, HOLD], [T_SETTLE + 0.1, 0, 'io']],
    fz: [[0, 3.0], [1.2, 3.8, 'io'], [T_PULSE, 3.4, HOLD], [DUR, 3.0]],
  },
  shake: [{ t: T_PULSE, amp: 4, f: 18, d: 7, ang: 1.4 }],

  // ---------------------------------------------------------------- light: a softly dimmed court, a white-lavender rim, the pulse flash
  stage: {
    col: '#0b0a10',
    dark: [[0, 0], [T_ROLL, 0.55, 'io'], [T_PULSE - 0.02, 0.62], [T_PULSE, 0.35, HOLD], [T_SETTLE, 0.45], [DUR - 0.04, 0, 'io']],
    pool: [[0, 80], [T_ROLL, 34, 'io'], [T_JOY, 30], [T_PULSE - 0.02, 28], [T_PULSE, 60, HOLD], [DUR - 0.04, 90]],
    mono: [[0, 0], [T_ROLL, 0.15, 'io'], [DUR - 0.3, 0.15], [DUR - 0.04, 0, 'io']],
    bars: [[0, 0], [T_ROLL, 0.08, 'io'], [DUR - 0.3, 0.08], [DUR - 0.04, 0, 'io']],
    rimCol: P.lav, rim: [[0, 0], [T_ROLL, 0.5], [T_JOY, 0.8], [T_PULSE, 1, HOLD], [T_SETTLE + 0.2, 0.5], [DUR - 0.04, 0]],
    floorCol: P.gold, floor: [[0, 0], [T_ROLL, 0.15], [T_JOY, 0.3], [T_PULSE, 0.6, HOLD], [T_SETTLE + 0.2, 0.25], [DUR, 0]],
    floorR: [[0, 3], [T_PULSE, 8, HOLD], [DUR, 4]],
    vignCol: '#06050a', vign: [[0, 0], [T_ROLL, 0.6, 'io'], [DUR - 0.3, 0.6], [DUR - 0.04, 0, 'io']],
  },
  aura: {
    k: [[0, 0], [T_ROLL, 0.25], [T_ELASTIC, 0.45], [T_JOY, 0.7], [T_PULSE - 0.01, 0.8], [T_PULSE, 1.2, HOLD], [T_SETTLE, 0.75], [DUR - 0.05, 0, 'io']],
    h: 11, amp: 2, speed: 1.2, side: 2, w: 1, alpha: 0.75, cols: [P.core, P.cloud, P.lav, P.lav2, P.ink],
  },
  flash: [{ t: T_PULSE, d: 0.06, col: '#fff8ee', a: 0.75 }],
  impact: [{ t: T_PULSE + 0.01, d: 0.1, n: 24, frames: [{ bg: '#ffffff', sil: P.ink }, { bg: P.ink, sil: P.gold, lines: P.cloud }] }],
  lines: [],

  cues: [
    ...BEATS.map((t, i) => ({ t, sfx: 'live.rubberman.drum', v: 0.45 + i * 0.08, pitch: 1 + i * 0.05 })),
    { t: 0.12, sfx: 'live.rubberman.bounce', v: 0.6 },
    { t: 0.25, sfx: 'live.rubberman.bounce', v: 0.5, pitch: 1.1 },
    { t: 1.2, sfx: 'live.rubberman.boing', v: 0.8 },
    { t: 1.6, ghost: { col: P.lav, life: 0.45, alpha: 0.5, vx: -0.8, vy: 0.2 }, at: 1.55 },
    { t: T_PULSE, sfx: 'live.rubberman.pulse', v: 1 },
    { t: T_PULSE + 0.03, ghost: { col: P.gold, life: 0.6, alpha: 0.5, hold: 0.12 }, at: T_PULSE - 0.1 },
    { t: T_SETTLE + 0.1, sfx: 'live.rubberman.settle', v: 0.6 },
  ],

  // ---------------------------------------------------------------- effects (cloud ribbons, sparks, the pulse)
  fx: [
    // -- floor dust where the ball bounces
    ...[0.12, 0.25].map((t, i) => ({ t, d: 0.35, pass: 'back', tag: 'debris', fn: (g, lt, C) => g.parts({ x: C.x + 0.9, y: C.y + 0.3, z: [0, 0.2], lt, n: 6, seed: C.seed + 1 + i, shape: 'dot', r: [0.2, 0.6], speed: [1, 2.5], up: [0, 0.6], drag: 3, grav: 2, life: [0.2, 0.35], size: 1, cols: ['#c9c2b2', '#8a8578'] }) })),
    // -- the cloud ribbons begin curling round the shoulders (0.35-0.9): two thin white ribbons, lavender underside
    ...[0, 1].map((i) => ({ t: T_ROLL + i * 0.12, d: T_JOY - T_ROLL, pass: 'split', tag: 'trail', fn: (g, lt, C) => g.ribbon({ x: C.hx, y: C.hy, head: sat(lt / 0.5), tail: 0.35, turns: 0.9 + i * 0.3, r0: 1.3 + i * 0.3, r1: 1.0, z0: 2.6 + i * 0.6, z1: 4.6 + i * 0.4, w: 1, cols: [P.core, P.cloud, P.lav, P.lav2], alpha: 0.9 - sat((lt - 0.8) / 0.3) * 0.6, split: true }) })),
    // -- small cloud fragments with each drum beat (the ribbons move in rhythm)
    ...BEATS.slice(1, 5).map((t, i) => ({ t, d: 0.4, pass: 'split', tag: 'energy', fn: (g, lt, C) => g.parts({ x: C.hx, y: C.hy, z: [2.2, 4.4], lt, n: 6 + i * 2, seed: C.seed + 10 + i, shape: 'dot', r: [0.8, 1.5], speed: [0.6, 1.8], up: [0.2, 1], drag: 2, grav: -0.5, life: [0.3, 0.45], size: [1, 2], cols: [P.core, P.cloud, P.lav], split: true }) })),
    // -- the joyful stance (1.45-1.9): the ribbons spiral right up him, gold sparks come off them
    { t: T_JOY, d: 0.75, pass: 'split', tag: 'trail', fn: (g, lt, C) => g.ribbon({ x: C.hx, y: C.hy, head: sat(lt / 0.4), tail: 0.5, turns: 1.6, r0: 1.6, r1: 0.9, z0: 0.4, z1: 7.2, w: 1, cols: [P.core, P.cloud, P.lav, P.lav2], alpha: 1 - sat((lt - 0.5) / 0.25), split: true }) },
    { t: T_JOY + 0.1, d: 0.55, pass: 'split', tag: 'sparks', fn: (g, lt, C) => g.parts({ x: C.hx, y: C.hy, z: [1.5, 5.5], lt, n: 14, seed: C.seed + 20, shape: 'dot', r: [0.6, 1.6], speed: [1.5, 4], up: [0.5, 2.5], drag: 2.5, grav: 1, life: [0.25, 0.45], size: 1, cols: [P.hot, P.gold, P.core], split: true }) },
    // -- the pulse (1.9): a broad white-gold pressure wave with a lavender inner ring, spark shards, a short glint
    { t: T_PULSE, d: 0.6, pass: 'split', tag: 'waves', fn: (g, lt, C) => g.wave({ x: C.x, y: C.y, lt, dur: 0.5, r0: 0.6, r1: 12, w0: 3, w1: 1, ease: 'out3', cols: [P.core, P.hot, P.gold, P.lav], split: true, glow: P.gold, glowA: 0.25 }) },
    { t: T_PULSE + 0.06, d: 0.6, pass: 'back', tag: 'waves', fn: (g, lt, C) => g.ring({ x: C.x, y: C.y, r: 1 + 8 * sat(lt / 0.45), w: 1, col: P.lav, alpha: 0.8 * (1 - sat((lt - 0.2) / 0.4)), kind: 'dash', n: 24, frac: 0.6 }) },
    { t: T_PULSE, d: 0.6, pass: 'split', tag: 'sparks', fn: (g, lt, C) => g.parts({ x: C.hx, y: C.hy, z: [2, 5], lt, n: 22, seed: C.seed + 30, shape: 'shard', r: [0.4, 1.2], speed: [3, 8], up: [-0.5, 3], drag: 3, grav: 1, spin: 5, life: [0.25, 0.5], size: [1, 2], cols: [P.core, P.hot, P.gold], core: P.core, glow: P.hot, glowK: 0.4, split: true }) },
    { t: T_PULSE, d: 0.22, pass: 'front', tag: 'energy', fn: (g, lt, C) => g.glint({ x: C.hx, y: C.hy, z: 5.5, lt, dur: 0.2, r: 6, col: P.core }) },
    // -- the aura settles (2.2-2.9): a slow curl at the shoulders, a few soft cloud bits drifting up and fading out
    { t: T_SETTLE, d: DUR - T_SETTLE + 0.3, pass: 'split', tag: 'trail', fn: (g, lt, C) => g.ribbon({ x: C.hx, y: C.hy, head: sat(lt / 0.4), tail: 0.4, turns: 0.8, r0: 1.2, r1: 1.0, z0: 3.4, z1: 5.0, w: 1, cols: [P.core, P.cloud, P.lav], alpha: 0.7 * (1 - sat((lt - 0.4) / 0.4)), split: true }) },
    { t: T_SETTLE, d: 0.7, pass: 'split', tag: 'energy', fn: (g, lt, C) => g.parts({ x: C.hx, y: C.hy, z: [3, 5], lt, n: 10, seed: C.seed + 40, shape: 'dot', r: [0.6, 1.4], speed: [0.3, 1], up: [0.6, 1.4], drag: 1.5, grav: -0.3, life: [0.45, 0.7], size: [1, 2], cols: [P.core, P.cloud, P.lav], split: true }) },
  ],

  // the sounds (synthesized here, original): a soft drum, the ball bounce, a rubbery boing, the pulse, the settle
  sounds: {
    'live.rubberman.drum': (s) => { s.osc('sine', 140, 60, 0.18, { gain: 0.24 }); s.noise(0.03, { type: 'bandpass', f0: 900, q: 1.4, gain: 0.07, attack: 0.001 }); return 0.2; },
    'live.rubberman.bounce': (s) => { s.osc('sine', 180, 90, 0.1, { gain: 0.22, attack: 0.002 }); s.noise(0.02, { type: 'lowpass', f0: 1200, gain: 0.12 }); return 0.12; },
    'live.rubberman.boing': (s) => { s.osc('triangle', 160, 640, 0.2, { gain: 0.1, lp: 2400 }); s.osc('triangle', 640, 300, 0.16, { gain: 0.06, lp: 2200, at: 0.18 }); return 0.36; },
    'live.rubberman.pulse': (s) => {
      s.noise(0.02, { type: 'lowpass', f0: 2600, gain: 0.4, attack: 0.0005 });
      s.osc('sine', 120, 36, 0.55, { gain: 0.34 });
      s.osc('triangle', 520, 1040, 0.25, { gain: 0.05, lp: 3000, at: 0.02 });
      s.noise(0.5, { type: 'lowpass', f0: 1200, f1: 200, gain: 0.12, at: 0.02 });
      return 0.6;
    },
    'live.rubberman.settle': (s) => { s.osc('sine', 520, 520, 0.5, { gain: 0.03, attack: 0.15 }); s.osc('sine', 780, 780, 0.5, { gain: 0.015, attack: 0.2 }); return 0.55; },
  },
};
