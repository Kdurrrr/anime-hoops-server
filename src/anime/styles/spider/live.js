// SPIDER's Awakening, "IMMA DO MY OWN THING.", with the real player (live cinematic; registered by index.js through
// registerLiveScript, script id = the Style id, length = the room's hold, AWAKEN.hold).
// The idea: A LEAP. He drops into a low athletic stance, a few taut white strands flick off his hands, the ball snaps
// from hand to hand; he springs straight up, turns in the air with red-white trails behind him, and comes down hard -
// a sharp impact frame, and a thin web pattern of spokes and rings goes out across the floor from where he lands. He
// rises into a ready stance. Nobody else is touched or drawn on; no portrait, no mask, no emblem: strands, trails, the
// floor pattern. Reference: request §11 (the game's cutscene, spi 4:56-5:04, is a headphones close-up: not drawn).
import { sat, lerp } from '../../live/kit.js';

const P = { core: '#ffffff', hot: '#ffd6da', mid: '#ff2a3d', deep: '#8e1020', dark: '#16171d', ink: '#07080b', cyan: '#46d6ff', web: '#e6ecf5' };
const HOLD = 'hold';
const T_UP = 0.8, T_TURN = 1.4, T_LAND = 1.85, DUR = 2.7;

// the floor web: n spokes out to r and rings at the given fractions, all growing with u (0..1)
function floorWeb(g, C, u, a, { n = 10, r = 8, rings = [0.3, 0.55, 0.8, 1], col = P.web, col2 = P.mid } = {}) {
  if (u <= 0 || a <= 0) return;
  const R = r * u;
  for (let i = 0; i < n; i++) {
    const ang = (i / n) * Math.PI * 2 + 0.17;
    g.floorLine({ x0: C.x, y0: C.y, x1: C.x + Math.cos(ang) * R, y1: C.y + Math.sin(ang) * R * 0.62, col: i % 2 ? col : col2, w: 1, alpha: a });
  }
  for (const k of rings) if (k * r <= R) g.ring({ x: C.x, y: C.y, r: k * r, w: 1, col, alpha: a * (1 - k * 0.35), kind: 'dash', n: n * 2, frac: 0.8 });
}

export default {
  id: 'spider', name: 'spider.ownThing', dur: DUR, tail: 2.2, pal: P,
  title: { t: 2.0, d: 0.7, text: 'IMMA DO MY OWN THING.', scale: 2, y: 0.8, pal: ['#ffffff', P.mid], bar: P.deep },

  // ---------------------------------------------------------------- the body: stance, the ball flick, the leap, the turn, the landing
  body: {
    face: [[0, 0.25], [0.5, 0.4, 'io'], [T_UP, 0.1, 'io'], [T_TURN, 0.9, 'io'], [T_LAND, 0.35, 'snap'], [DUR, 0.25, 'io']],
    crouch: [[0, 0.1], [0.3, 0.6, 'io'], [T_UP - 0.05, 0.75, 'io'], [T_UP, 0.05, 'snap'], [T_TURN, 0.3, 'io'], [T_LAND, 0.85, 'snap'], [2.2, 0.55, 'io'], [DUR, 0.15, 'io']],
    nod: [[0, 0.1], [0.3, 0.3, 'io'], [T_UP, 0, 'snap'], [T_LAND, 0.4, 'snap'], [DUR, 0.1, 'io']],
    lr: [[0, 0], [0.45, 0.12, 'io'], [0.6, -0.12, 'io'], [0.75, 0.1, 'io'], [T_UP, 0], [T_TURN, -0.15, 'io'], [T_LAND, 0, 'snap'], [DUR, 0]],
    lift: [[0, 0], [T_UP, 0, HOLD], [1.15, 2.6, 'out3'], [T_TURN, 3.0, 'io'], [T_LAND - 0.05, 0.6, 'in3'], [T_LAND, 0, 'snap'], [DUR, 0]],
    wide: [[0, 0], [0.3, 0.5, 'io'], [T_UP, 0.1, 'snap'], [T_LAND, 0.7, 'snap'], [2.3, 0.35, 'io'], [DUR, 0]],
    // the ball snaps hand to hand (0.35-0.8), then both arms go out in the air and the strong hand slaps the floor
    hS: [[0, [0.3, 0.55, -1.2]], [0.35, [0.45, 0.5, -0.9], 'io'], [0.5, [0.45, 0.1, -1.0], 'io'], [0.65, [0.45, 0.55, -0.9], 'io'], [T_UP, [0.2, 0.8, 0.6], 'snap'], [T_TURN, [0.1, 1.2, 0.2], 'io'], [T_LAND, [0.9, 0.7, -2.1], 'snap'], [2.3, [0.4, 0.7, -1.4], 'io'], [DUR, [0.3, 0.55, -1.2]]],
    hW: [[0, [0.3, -0.55, -1.2]], [0.35, [0.45, -0.1, -1.0], 'io'], [0.5, [0.45, -0.55, -0.9], 'io'], [0.65, [0.45, -0.1, -1.0], 'io'], [T_UP, [0.2, -0.8, 0.6], 'snap'], [T_TURN, [0.1, -1.2, 0.2], 'io'], [T_LAND, [0.3, -1.1, -1.4], 'snap'], [DUR, [0.3, -0.55, -1.2]]],
    pS: [[0, 1]], pW: [[0, 1]],
    fS: [[0, [0.05, 0.5, 0]], [0.3, [0.4, 0.7, 0], 'io'], [T_UP, [0.1, 0.4, 0.6], 'snap'], [T_LAND, [0.6, 0.8, 0], 'snap'], [DUR, [0.05, 0.5, 0], 'io']],
    fW: [[0, [-0.05, 0.5, 0]], [0.3, [-0.4, 0.7, 0], 'io'], [T_UP, [-0.1, 0.4, 0.4], 'snap'], [T_LAND, [-0.6, 0.8, 0], 'snap'], [DUR, [-0.05, 0.5, 0], 'io']],
    fSon: [[0, 0], [0.2, 1], [2.5, 1], [DUR, 0]], fWon: [[0, 0], [0.2, 1], [2.5, 1], [DUR, 0]],
  },

  // ---------------------------------------------------------------- the camera: in low, up with the leap, a cut on the landing
  lens: {
    follow: 0.55,
    z: [[0, 1], [0.35, 1.5, 'io'], [T_UP, 1.6, 'io'], [T_TURN, 1.35, 'io'], [T_LAND - 0.02, 1.45, 'io'], [T_LAND, 1.8, HOLD], [2.2, 1.5, 'out3'], [DUR - 0.04, 1, 'io']],
    ox: [[0, 0], [T_UP, 0.03, 'io'], [T_TURN, -0.04, 'io'], [T_LAND, 0, HOLD], [DUR - 0.04, 0]],
    oy: [[0, 0], [T_UP, 0.04, 'io'], [T_TURN, -0.08, 'io'], [T_LAND, 0.02, HOLD], [DUR - 0.04, 0]],
    roll: [[0, 0], [T_TURN, 1.2, 'io'], [T_LAND, -0.8, HOLD], [2.3, 0, 'io']],
    fz: [[0, 3.2], [T_TURN, 5.6, 'io'], [T_LAND, 3.0, HOLD], [DUR, 3.2]],
  },
  shake: [{ t: T_LAND, amp: 5, f: 20, d: 8, ang: 1.2 }],

  // ---------------------------------------------------------------- light: a dimmed court, a red rim on him, the landing flash
  stage: {
    col: '#06070a',
    dark: [[0, 0], [0.3, 0.7, 'io'], [T_LAND - 0.02, 0.78], [T_LAND, 0.55, HOLD], [2.3, 0.6], [DUR - 0.04, 0, 'io']],
    pool: [[0, 80], [0.3, 32, 'io'], [T_UP, 26], [T_TURN, 34, 'io'], [T_LAND - 0.02, 24], [T_LAND, 52, HOLD], [DUR - 0.04, 90]],
    mono: [[0, 0], [0.3, 0.3, 'io'], [DUR - 0.3, 0.3], [DUR - 0.04, 0, 'io']],
    bars: [[0, 0], [0.35, 0.1, 'io'], [DUR - 0.3, 0.1], [DUR - 0.04, 0, 'io']],
    rimCol: P.mid, rim: [[0, 0], [0.35, 0.6], [T_UP, 0.9], [T_LAND, 1, HOLD], [2.4, 0.4], [DUR - 0.04, 0]],
    floorCol: P.mid, floor: [[0, 0], [0.3, 0.2], [T_LAND, 0.55, HOLD], [2.4, 0.2], [DUR, 0]],
    floorR: [[0, 3], [T_LAND, 7, HOLD], [DUR, 4]],
    vignCol: '#030305', vign: [[0, 0], [0.35, 0.75, 'io'], [DUR - 0.3, 0.75], [DUR - 0.04, 0, 'io']],
  },
  aura: {
    k: [[0, 0], [0.35, 0.3], [T_UP, 0.6], [T_LAND - 0.01, 0.6], [T_LAND, 1.2, HOLD], [2.3, 0.8], [DUR - 0.05, 0, 'io']],
    h: 12, amp: 2.2, speed: 1.1, side: 2, w: 1, alpha: 0.8, cols: [P.core, P.hot, P.mid, P.deep, P.dark],
  },
  flash: [{ t: T_LAND, d: 0.06, col: '#fff2f3', a: 0.8 }],
  impact: [{ t: T_LAND + 0.01, d: 0.11, n: 24, frames: [{ bg: '#ffffff', sil: P.ink }, { bg: P.ink, sil: P.mid, lines: P.web }] }],
  lines: [],

  cues: [
    { t: 0.0, sfx: 'live.spider.set', v: 0.8 },
    { t: 0.4, sfx: 'live.spider.thwip', v: 0.7 },
    { t: 0.62, sfx: 'live.spider.thwip', v: 0.6, pitch: 1.12 },
    { t: T_UP, sfx: 'live.spider.leap', v: 0.9 },
    { t: 1.05, ghost: { col: P.mid, life: 0.55, alpha: 0.55, vx: -1.0, vy: 0.4 }, at: 1.05 },
    { t: 1.25, ghost: { col: P.web, life: 0.55, alpha: 0.5, vx: 1.2, vy: -0.2 }, at: 1.25 },
    { t: T_TURN, sfx: 'live.spider.turn', v: 0.7 },
    { t: T_LAND, sfx: 'live.spider.land', v: 1 },
    { t: T_LAND + 0.03, ghost: { col: P.deep, life: 0.7, alpha: 0.55, hold: 0.15 }, at: T_LAND - 0.15 },
  ],

  // ---------------------------------------------------------------- effects (strands, trails, the floor web)
  fx: [
    // -- dust under the stance
    { t: 0.25, d: 0.5, pass: 'split', tag: 'debris', fn: (g, lt, C) => g.parts({ x: C.x, y: C.y, z: [0, 0.3], lt, n: 10, seed: C.seed + 1, shape: 'dot', r: [0.6, 1.4], speed: [1, 3], up: [0, 0.6], drag: 3, grav: 2, life: [0.3, 0.5], size: 1, cols: ['#c9c2b2', '#8a8578'], split: true }) },
    // -- two quick taut strands flick off his hands (thin white lines that shoot out and snap back)
    ...[0.38, 0.6].map((t, i) => ({ t, d: 0.22, pass: 'front', tag: 'energy', fn: (g, lt, C) => {
      const u = sat(lt / 0.09), back = sat((lt - 0.1) / 0.1), L = lerp(0, 6, u) * (1 - back), a = i ? 0.9 : -0.7;
      g.lineW(C.hx, C.hy, 3.2, C.hx + Math.cos(a) * L, C.hy + Math.sin(a) * L * 0.62, 3.6 + L * 0.2, P.web, 1, 1 - back * 0.6);
    } })),
    // -- the leap: a curved red-white ribbon round him, and short vertical streaks under him
    { t: T_UP, d: 0.9, pass: 'split', tag: 'trail', fn: (g, lt, C) => g.ribbon({ x: C.hx, y: C.hy, head: sat(lt / 0.55), tail: 0.45, turns: 1.2, r0: 1.4, r1: 0.9, z0: 0.5, z1: 8, w: 1, cols: [P.core, P.mid, P.deep], alpha: 1 - sat((lt - 0.6) / 0.3), split: true }) },
    { t: T_UP, d: 0.45, pass: 'back', tag: 'sparks', fn: (g, lt, C) => g.parts({ x: C.x, y: C.y, lt, n: 12, seed: C.seed + 2, shape: 'vline', radial: false, r: [0.2, 1.0], z: [0, 2], up: [3, 6], life: [0.2, 0.4], len: 4, size: 1, cols: [P.core, P.hot, P.mid] }) },
    // -- angular red sparks and cyan glints round the turn
    { t: T_TURN - 0.1, d: 0.5, pass: 'split', tag: 'sparks', fn: (g, lt, C) => g.parts({ x: C.hx, y: C.hy, z: [4, 7], lt, n: 14, seed: C.seed + 3, shape: 'shard', r: [0.4, 1.4], speed: [3, 7], up: [-1, 2], drag: 3, grav: 1, spin: 5, life: [0.25, 0.45], size: [1, 2], cols: [P.core, P.mid, P.deep], split: true }) },
    { t: T_TURN, d: 0.25, pass: 'front', tag: 'energy', fn: (g, lt, C) => g.glint({ x: C.hx + 1.2, y: C.hy, z: 6.5, lt, dur: 0.22, r: 5, col: P.cyan }) },
    // -- the landing: the floor web grows out from him; a shock ring; dust and shards
    { t: T_LAND, d: DUR - T_LAND + 0.4, pass: 'back', tag: 'waves', fn: (g, lt, C) => floorWeb(g, C, sat(lt / 0.3), 1 - sat((lt - 0.6) / 0.5), { r: 9 }) },
    { t: T_LAND, d: 0.5, pass: 'split', tag: 'waves', fn: (g, lt, C) => g.wave({ x: C.x, y: C.y, lt, dur: 0.45, r0: 0.5, r1: 10, w0: 3, w1: 1, ease: 'out3', cols: [P.core, P.hot, P.mid, P.deep], split: true, glow: P.mid, glowA: 0.25 }) },
    { t: T_LAND, d: 0.7, pass: 'split', tag: 'debris', fn: (g, lt, C) => g.parts({ x: C.x, y: C.y, z: [0.2, 2], lt, n: 24, seed: C.seed + 4, shape: 'shard', r: [0.3, 1], speed: [3, 9], up: [1, 5], drag: 3, grav: 3, spin: 4, life: [0.3, 0.6], size: [1, 2], cols: [P.core, P.web, P.mid, P.deep], core: P.core, glow: P.hot, glowK: 0.5, split: true }) },
    { t: T_LAND, d: 0.9, pass: 'back', tag: 'debris', fn: (g, lt, C) => g.dust({ x: C.x, y: C.y, lt, n: 14, seed: C.seed + 5, r0: 0.5, r1: 4, cols: ['#c9c2b2', '#8a8578'] }) },
  ],

  // the sounds (synthesized here, original): a set breath, two web thwips, the leap, a whoosh turn, the landing boom
  sounds: {
    'live.spider.set': (s) => { s.noise(0.25, { type: 'bandpass', f0: 600, f1: 300, q: 1.5, gain: 0.06, attack: 0.08 }); s.osc('sine', 70, 60, 0.3, { gain: 0.08 }); return 0.32; },
    'live.spider.thwip': (s) => { s.noise(0.05, { type: 'bandpass', f0: 3200, f1: 1800, q: 4, gain: 0.18, attack: 0.002 }); s.sweep(2600, 900, 0.08, { gain: 0.06, q: 3 }); return 0.1; },
    'live.spider.leap': (s) => { s.sweep(300, 1600, 0.3, { gain: 0.1, q: 1.2, attack: 0.02 }); s.noise(0.3, { type: 'bandpass', f0: 900, f1: 2200, q: 1.4, gain: 0.07 }); return 0.34; },
    'live.spider.turn': (s) => { s.sweep(1800, 500, 0.32, { gain: 0.07, q: 1.6 }); s.noise(0.06, { type: 'highpass', f0: 3000, gain: 0.08, attack: 0.002 }); return 0.34; },
    'live.spider.land': (s) => {
      s.noise(0.02, { type: 'lowpass', f0: 2400, gain: 0.45, attack: 0.0005 });
      s.osc('sine', 110, 38, 0.45, { gain: 0.35 });
      s.noise(0.5, { type: 'lowpass', f0: 900, f1: 180, gain: 0.12, at: 0.02 });
      s.sweep(3200, 800, 0.18, { gain: 0.05, q: 2, at: 0.03 });
      return 0.6;
    },
  },
};
