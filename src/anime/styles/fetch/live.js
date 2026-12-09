// FETCH's Awakening, "APEX PREDATOR", as a live cinematic with the real player, and his live ultimate overlay
// (Catch). Pure data + draw functions, registered by registerLive(anime) from the Style's install() - the page only
// (registerLiveScript, live.addScript for its sounds, registerUlt; Catch joins the overlay's EXTRA set at runtime):
// the sim / the room server never import this file. Nothing in src/anime/live is edited. Presentation only: no body,
// ball or score is touched (the lunge is the pose proxy's short slide: the real athlete never moves).
//
// The idea (request 11 §13 "Cinematic"): a STALK, then a STRIKE. The camera closes in and the court goes dark; he
// sinks into a stalking stance and bounces the ball once; a dark pressure shadow spreads under him and thin angular
// claw-like streaks cut through the energy around him; his head and shoulders turn to the court; the aura pulls in
// tight - then one powerful forward lunge, a sharp green-black impact frame, the energy thrown outward, and he settles
// low and ready. No creature is drawn: the predator is the stance and the strike.
// Reference: observed 36OohJUiGvA 22:14-22:58 (research file §2: a dark cutscene with red-black flame and red slashes
// around the ball); the request's palette is dark green (the colour is an adaptation, the beats follow the request).
import { registerLiveScript } from '../../live/scripts/index.js';
import { registerUlt, EXTRA } from '../../live/ult.js';
import { sat, hsh } from '../../live/kit.js';
import { AWAKEN } from './config.js';

const P = { core: '#F4FFF4', hot: '#D8F5DC', mid: '#2F8A4A', forest: '#4E7A5A', deep: '#14381F', dark: '#070D09', ink: '#030604', bright: '#2F8A4A' };
const DUR = AWAKEN.hold;                                    // 3.4 (= the room's hold)
const T_STALK = 0.45, T_BOUNCE = 0.95, T_CLAW = 1.3, T_TURN = 1.6, T_COIL = 1.85, T_STRIKE = 2.1, T_TITLE = 2.45;
const FLOOR = 0.4;
// the ball: [f, r, z (ft off the floor), grip] in his strong hand; held low, one bounce, held low again, carried on
// the strike
const BALL = [
  [0, [0.5, 0.7, 2.7, 1]], [T_STALK, [0.45, 0.75, 2.2, 1], 'io'], [T_BOUNCE - 0.12, [0.5, 0.8, 2.3, 1]],
  [T_BOUNCE, [0.6, 0.85, FLOOR, 0], 'in'], [T_BOUNCE + 0.18, [0.5, 0.75, 2.1, 1], 'out'], [T_COIL, [0.35, 0.7, 2.0, 1], 'io'],
  [T_STRIKE, [0.8, 0.55, 2.6, 1], 'snap'], [DUR, [0.5, 0.7, 2.3, 1], 'io'],
];
// three claws: angular jagged streaks (stage feet around him: x toward his facing side, y toward the camera, z up),
// each a short polyline drawn on fast and fading
const CLAWS = [
  { t: T_CLAW, pts: [[-1.6, -0.6, 5.2], [-0.9, -0.2, 3.9], [-1.1, 0.1, 3.3], [-0.2, 0.5, 1.6]] },
  { t: T_CLAW + 0.07, pts: [[-0.9, -0.9, 5.6], [-0.2, -0.5, 4.3], [-0.4, -0.2, 3.6], [0.5, 0.2, 1.9]] },
  { t: T_CLAW + 0.14, pts: [[-0.2, -1.2, 5.9], [0.5, -0.8, 4.6], [0.3, -0.5, 3.9], [1.2, -0.1, 2.2]] },
];

const script = {
  id: 'fetch', name: AWAKEN.cine, dur: DUR, tail: 1.8, pal: P,
  title: { t: T_TITLE, d: 0.8, text: AWAKEN.name, scale: 2, y: 0.8, pal: ['#ffffff', P.mid], bar: P.deep },

  // ---------------------------------------------------------------- the body: stalk, bounce, turn, coil, strike, settle
  body: {
    face: [[0, 0.2], [T_STALK, 0.35, 'io'], [T_TURN - 0.05, 0.4], [T_TURN + 0.12, -0.05, 'out3'], [T_STRIKE, -0.05], [DUR, 0.05, 'io']],
    slide: [[0, [0, 0]], [T_STRIKE - 0.02, [-0.15, 0]], [T_STRIKE + 0.07, [0.8, 0], 'out3'], [2.7, [0.8, 0]], [DUR - 0.05, [0, 0], 'io'], [DUR, [0, 0]]],
    crouch: [[0, 0.3], [T_STALK + 0.3, 0.85, 'out3'], [T_COIL, 0.95, 'io'], [T_STRIKE, 0.5, 'snap'], [T_STRIKE + 0.2, 0.9, 'out3'], [DUR, 0.75, 'io']],
    drop: [[0, 0], [T_STALK + 0.3, 0.2, 'out3'], [T_COIL, 0.3, 'io'], [T_STRIKE, 0.05, 'snap'], [T_STRIKE + 0.2, 0.25, 'out3'], [DUR, 0.15, 'io']],
    lf: [[0, 0.1], [T_STALK + 0.3, 0.45, 'out3'], [T_COIL, 0.2, 'io'], [T_STRIKE, 0.95, 'snap'], [T_STRIKE + 0.25, 0.55, 'out3'], [DUR, 0.35, 'io']],
    wide: [[0, 0.2], [T_STALK + 0.3, 0.55, 'out3'], [T_COIL, 0.6], [T_STRIKE, 0.35, 'snap'], [T_STRIKE + 0.2, 0.65, 'out3'], [DUR, 0.5, 'io']],
    nod: [[0, 0.1], [T_STALK + 0.3, 0.45, 'io'], [T_TURN, 0.5], [T_TURN + 0.12, 0.2, 'out3'], [T_STRIKE, 0.35, 'snap'], [DUR, 0.3, 'io']],
    turn: [[0, 0], [T_TURN - 0.05, 0.35], [T_TURN + 0.12, -0.25, 'out3'], [T_STRIKE, 0, 'io']],
    // the off hand low and open (the guard), thrown forward on the strike
    hW: [[0, [0.6, 0.45, -0.8]], [T_STALK + 0.3, [0.85, 0.55, -1.1], 'io'], [T_COIL, [0.6, 0.6, -1.2]], [T_STRIKE, [1.6, 0.3, -0.3], 'snap'], [T_STRIKE + 0.3, [0.9, 0.5, -0.9], 'out3'], [DUR, [0.8, 0.5, -0.9]]],
    pW: [[0, 2]],
    ball: BALL, ballOn: [[0, 1]],
    // the stalk: a slow sway of the hips, the shoulders rolling (it stops dead in the coil)
    fn: (Pm, p, T) => { const k = sat((T - T_STALK) / 0.3) * (1 - sat((T - T_COIL) / 0.1)); Pm.lr += Math.sin(T * 4.2) * 0.05 * k; Pm.twist += Math.sin(T * 4.2 + 1) * 0.08 * k; },
  },

  // ---------------------------------------------------------------- the camera: closing in on the stalk, a punch on the strike
  lens: {
    follow: 0.7,
    z: [[0, 1], [T_STALK + 0.3, 1.45, 'io'], [T_COIL, 1.7, 'io'], [T_STRIKE, 1.5, 'snap'], [T_STRIKE + 0.06, 1.85, 'out3'], [2.8, 1.55, 'out3'], [DUR - 0.08, 1, 'io']],
    ox: [[0, 0]],
    oy: [[0, 0], [T_COIL, 0.04, 'io'], [DUR - 0.08, 0]],
    roll: [[0, 0], [T_STRIKE, -1, 'snap'], [2.7, 0, 'out3']],
    fz: [[0, 2.4], [T_STALK + 0.3, 2.0], [T_STRIKE, 2.6], [DUR, 2.4]],
  },
  shake: [{ t: T_STRIKE, amp: 2.6, f: 18, d: 9 }],

  // ---------------------------------------------------------------- light: dark, a green-black pressure pool under him
  stage: {
    col: '#030604',
    dark: [[0, 0], [T_STALK, 0.8, 'io'], [T_COIL, 0.92], [T_STRIKE, 0.95], [2.8, 0.75], [DUR - 0.06, 0, 'io']],
    pool: [[0, 70], [T_STALK, 34, 'io'], [T_COIL, 22, 'io'], [T_STRIKE, 46, 'snap'], [3.0, 56], [DUR - 0.06, 80]],
    bars: [[0, 0], [T_STALK, 0.12, 'io'], [3.0, 0.12], [DUR - 0.06, 0, 'io']],
    rimCol: P.mid, rim: [[0, 0], [T_STALK, 0.35], [T_COIL, 0.25, 'io'], [T_STRIKE, 1, 'snap'], [3.0, 0.5], [DUR - 0.06, 0]],
    floorCol: P.dark, floor: [[0, 0], [T_STALK + 0.3, 0.55, 'io'], [T_COIL, 0.7], [T_STRIKE, 0.3, 'snap'], [3.0, 0.2], [DUR, 0]],
    floorR: [[0, 2], [T_STALK + 0.4, 3.4, 'out3'], [T_COIL, 2.4, 'io'], [T_STRIKE, 4.2, 'snap'], [DUR, 3]],
    vignCol: '#020402', vign: [[0, 0], [T_STALK, 0.75], [3.0, 0.7], [DUR - 0.06, 0]],
  },
  // the aura: low dark-green flame that grows through the stalk and pulls in tight before the strike
  aura: {
    k: [[0, 0], [T_STALK + 0.3, 0.45, 'io'], [T_TURN, 0.7, 'io'], [T_COIL, 0.18, 'io'], [T_STRIKE, 0.95, 'snap'], [2.8, 0.45], [DUR - 0.04, 0, 'io']],
    h: 9, amp: 1.6, speed: 1.2, side: 2, w: 1, alpha: 0.8, cols: [P.hot, P.mid, P.deep, P.dark],
  },
  flash: [{ t: T_STRIKE, d: 0.06, col: '#D8F5DC', a: 0.28 }],
  lines: [{ t: T_STRIKE, d: 0.24, col: P.mid, n: 16, inner: 0.4, a: 0.7 }],

  cues: [
    { t: 0.0, sfx: 'live.fetch.hush', v: 0.8 },
    { t: T_BOUNCE, sfx: 'live.fetch.bounce', v: 0.9 },
    { t: T_CLAW, sfx: 'live.fetch.claw', v: 0.7 },
    { t: T_TURN, sfx: 'live.fetch.turn', v: 0.6 },
    { t: T_COIL, sfx: 'live.fetch.coil', v: 0.7 },
    { t: T_STRIKE, sfx: 'live.fetch.strike', v: 1 },
    { t: T_STRIKE, ghost: { col: P.deep, life: 0.4, alpha: 0.5, hold: 0.05 }, at: T_STRIKE - 0.03 },
    { t: T_TITLE, sfx: 'live.fetch.title', v: 0.9 },
  ],

  fx: [
    // -- the bounce: one dark-green tick ring where the ball hits, a puff of dust
    { t: T_BOUNCE, d: 0.32, pass: 'ground', tag: 'waves', fn: (g, lt, C) => g.wave({ x: C.x + C.m * 0.6, y: C.y + 0.4, lt, dur: 0.3, r0: 0.2, r1: 1.6, w0: 1, w1: 1, ease: 'out3', cols: [P.hot, P.mid, P.deep] }) },
    // -- the pressure shadow: low dark smoke creeping out along the floor (thin, never over him)
    { t: T_STALK, d: T_STRIKE - T_STALK + 0.3, pass: 'ground', tag: 'ground', fn: (g, lt, C) => {
      const k = sat(lt / 0.5) * (1 - sat((lt - (T_STRIKE - T_STALK)) / 0.3)), n = 22;
      for (let i = 0; i < n; i++) {
        const a = (i / n) * Math.PI * 2 + hsh(C.seed, i) * 0.3, r = (0.8 + hsh(C.seed, i, 1) * 2.2) * (0.6 + 0.4 * sat(lt / 0.9)) + Math.sin(lt * 2 + i) * 0.15;
        g.c.globalAlpha = 0.35 * k * (0.5 + 0.5 * hsh(C.seed, i, 2)); g.c.fillStyle = i % 3 ? P.dark : P.deep;
        const x = g.X(C.x + Math.cos(a) * r), y = g.Y(C.y + Math.sin(a) * r * 0.55, 0);
        g.c.fillRect(Math.round(x) - 2, Math.round(y), 4 + (i % 3), 1);
      }
      g.c.globalAlpha = 1;
    } },
    // -- the claws: three thin angular streaks cut through the energy (drawn on in 0.08 s, gone in 0.4 s)
    ...CLAWS.map((cl, j) => ({ t: cl.t, d: 0.5, pass: 'front', tag: 'energy', fn: (g, lt, C) => {
      const on = sat(lt / 0.08), fade = 1 - sat((lt - 0.12) / 0.35), pts = cl.pts, segs = pts.length - 1;
      if (fade <= 0) return;
      const upto = on * segs;
      for (let i = 0; i < segs; i++) {
        if (i >= upto) break;
        const u = Math.min(1, upto - i), a = pts[i], b = pts[i + 1];
        const bx = a[0] + (b[0] - a[0]) * u, by = a[1] + (b[1] - a[1]) * u, bz = a[2] + (b[2] - a[2]) * u;
        g.lineW(C.hx + C.m * a[0], C.hy + a[1], a[2], C.hx + C.m * bx, C.hy + by, bz, j === 1 ? P.mid : P.deep, 3, 0.7 * fade);
        g.lineW(C.hx + C.m * a[0], C.hy + a[1], a[2], C.hx + C.m * bx, C.hy + by, bz, i === segs - 1 ? P.core : P.hot, 1, fade);
      }
    } })),
    // -- the coil: the energy drawn in - motes pulled toward his feet
    { t: T_TURN, d: T_STRIKE - T_TURN, pass: 'split', tag: 'sparks', fn: (g, lt, C) => {
      const n = 14, k = sat(lt / 0.15);
      for (let i = 0; i < n; i++) {
        const ph = (lt * 2.4 + i / n) % 1, a = (i / n) * Math.PI * 2 + hsh(C.seed, i, 4), r = 3.2 * (1 - ph) + 0.3;
        g.c.globalAlpha = k * ph; g.c.fillStyle = i % 2 ? P.hot : P.mid;
        g.c.fillRect(Math.round(g.X(C.hx + Math.cos(a) * r)), Math.round(g.Y(C.hy + Math.sin(a) * r * 0.55, 0.3 + (1 - ph) * 1.5)), 1, 1);
      }
      g.c.globalAlpha = 1;
    } },
    // -- the strike: the energy thrown outward (a wave, a jagged echo, sharp directional sparks forward), a glint
    { t: T_STRIKE, d: 0.5, pass: 'split', tag: 'waves', fn: (g, lt, C) => g.wave({ x: C.hx, y: C.hy, lt, dur: 0.45, r0: 0.4, r1: 5.2, w0: 3, w1: 1, ease: 'out3', cols: [P.core, P.hot, P.mid, P.deep], split: true, glow: P.mid, glowA: 0.25 }) },
    { t: T_STRIKE + 0.05, d: 0.45, pass: 'split', tag: 'waves', fn: (g, lt, C) => g.wave({ x: C.hx, y: C.hy, lt, dur: 0.4, r0: 0.3, r1: 3.6, w0: 1, w1: 1, ease: 'out3', kind: 'jagged', jag: 0.45, cols: [P.mid, P.dark], split: true }) },
    { t: T_STRIKE, d: 0.6, pass: 'split', tag: 'sparks', fn: (g, lt, C) => g.parts({ x: C.hx + C.m * 0.6, y: C.hy, z: [0.6, 2.4], lt, n: 18, seed: C.seed + 2, shape: 'shard', r: [0.2, 0.6], speed: [5, 11], up: [0, 2], drag: 2.2, grav: 4, life: [0.25, 0.5], size: [1, 2], cols: [P.core, P.hot, P.mid], core: P.core, split: true, dir: C.m > 0 ? 0 : Math.PI, spread: 0.7 }) },
    { t: T_STRIKE, d: 0.22, pass: 'front', tag: 'light', fn: (g, lt, C) => g.glint({ x: C.hx, y: C.hy, z: 3, lt, dur: 0.22, r: 6, col: P.core, glow: P.mid }) },
    // (the tail: a thin dark-green ring on the floor where he settled, fading)
    { t: T_STRIKE + 0.2, d: DUR - T_STRIKE + 1.6, pass: 'ground', tag: 'ground', fn: (g, lt, C) => g.ring({ x: C.x, y: C.y, r: 1.3, w: 1, col: P.mid, alpha: 0.5 * (1 - sat((lt - 1.0) / 1.4)), kind: 'dash', n: 8, frac: 0.55, rot: -lt * 0.2 }) },
  ],

  sounds: {
    'live.fetch.hush': (s) => { s.osc('sawtooth', 41, 44, 1.6, { gain: 0.04, lp: 300, attack: 0.5 }); s.noise(1.4, { type: 'lowpass', f0: 260, gain: 0.04, attack: 0.6 }); return 1.6; },
    'live.fetch.bounce': (s) => { s.osc('sine', 160, 90, 0.09, { gain: 0.28 }); s.noise(0.02, { type: 'lowpass', f0: 1000, gain: 0.14, attack: 0.0005 }); return 0.1; },
    'live.fetch.claw': (s) => { for (let i = 0; i < 3; i++) s.noise(0.06, { type: 'bandpass', f0: 4200 - i * 600, f1: 1600, q: 2, gain: 0.07, attack: 0.002, at: i * 0.07 }); return 0.3; },
    'live.fetch.turn': (s) => { s.noise(0.2, { type: 'bandpass', f0: 600, f1: 300, q: 1.2, gain: 0.05, attack: 0.05 }); return 0.22; },
    'live.fetch.coil': (s) => { s.sweep(1800, 300, 0.25, { gain: 0.05, q: 1.6 }); s.osc('sine', 60, 45, 0.25, { gain: 0.16 }); return 0.26; },
    'live.fetch.strike': (s) => { s.osc('sine', 80, 38, 0.45, { gain: 0.34 }); s.noise(0.05, { type: 'lowpass', f0: 2400, gain: 0.28, attack: 0.0005 }); s.noise(0.35, { type: 'highpass', f0: 2800, f1: 1400, gain: 0.05, attack: 0.01 }); return 0.5; },
    'live.fetch.title': (s) => { s.osc('sine', 73, 37, 0.5, { gain: 0.24 }); s.bell(659, 0.4, { gain: 0.03, at: 0.02, index: 1.1 }); return 0.5; },
  },
};

// ---------------------------------------------------------------- the ultimate overlay (Catch): small helpers
const it = (t, d, pass, fn, tag) => ({ t, d, pass, fn, tag });
const wave = (t, dur, o) => it(t, dur, 'ground', (g, lt, C, b) => g.wave({ x: b.x, y: b.y, lt, dur, seed: b.seed + (o.sd || 0), ...o }), 'waves');
const parts = (t, d, o) => it(t, d, 'split', (g, lt, C, b) => g.parts({ x: b.x, y: b.y, lt, split: true, ...o, seed: b.seed + (o.sd || 0), z: Array.isArray(o.z) ? [o.z[0] + b.z, o.z[1] + b.z] : (o.z ?? 0) + b.z }), 'sparks');
const glint = (t, dur, o) => it(t, dur, 'front', (g, lt, C, b) => g.glint({ x: b.x, y: b.y, z: b.z + (o.z ?? 3.6), lt, dur, r: o.r ?? 5, col: o.col, glow: o.glow }), 'light');
function kit(P2) {
  return {
    stage: { dark: 0.4, pool: 46, rim: 0.5, rimCol: P2.mid, floor: 0.25, floorCol: P2.dark || P2.deep },
    trail: { col: P2.deep, tint: 0.6, life: 0.26, alpha: 0.5 },
    fx: [],
    start: () => [wave(0, 0.3, { r0: 0.3, r1: 2.2, w0: 1, w1: 1, cols: [P2.hot, P2.mid, P2.deep] })],
    step: () => [parts(0, 0.3, { n: 5, z: [0.1, 0.5], shape: 'shard', r: [0.2, 0.5], speed: [2, 4], up: [0.5, 1.5], drag: 2, life: [0.2, 0.35], cols: [P2.hot, P2.mid, P2.deep] })],
    hit: () => [wave(0, 0.3, { r0: 0.3, r1: 2.6, w0: 1, w1: 1, cols: [P2.core, P2.mid] }), glint(0, 0.18, { col: P2.core, glow: P2.mid, r: 4, z: 2 })],
    finish: () => [
      wave(0, 0.4, { r0: 0.4, r1: 3.6, w0: 2, w1: 1, cols: [P2.core, P2.hot, P2.mid], glow: P2.mid }),
      parts(0, 0.6, { n: 12, z: [0.1, 0.8], shape: 'shard', speed: [2, 6], up: [0.5, 2], drag: 2.4, grav: 7, life: [0.3, 0.5], size: [1, 1], cols: [P2.core, P2.hot, P2.mid], core: P2.core }),
    ],
  };
}

let done = false;
export function registerLive(anime) {
  if (done) return script;
  done = true;
  registerLiveScript(script, [AWAKEN.cine]);
  try { anime?.live?.addScript?.(script); } catch (e) { anime?.layer?.report?.(e, 'fetch live sfx'); }
  registerUlt('fetch', kit);
  // Catch is the awakened C (slot a1), not an a3: it joins the overlay's awakened specials
  EXTRA.add('fetch.catch');
  return script;
}
export default script;
