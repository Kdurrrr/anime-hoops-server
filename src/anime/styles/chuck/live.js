// CHUCK's Awakening, "THE WORST EGOIST", as a live cinematic with the real player, and his live ultimate overlay
// (Let Me Cook!). Pure data + draw functions, registered by registerLive(anime) from the Style's install() - the page
// only (registerLiveScript, live.addScript for its sounds, registerUlt): the sim / the room server never import this
// file, so no presentation code is reachable from net/room.js. Nothing in src/anime/live is edited. Presentation only:
// no body, ball or score is touched.
//
// The idea: SWAGGER, then heat. The court dims and he shrugs, cocky, both palms up; a small gold chip is flipped off
// his thumb and spins up into the dark (the 50/50 he lives by). It lands - he doesn't even look - and the heat comes UP
// out of the floor around him: warm columns, a ring of fire tongues climbing his outline, embers. One hard hit of
// orange-white light on the ignition, the title, the court back.
// Reference: none for the cutscene (research file: the Awakening clip was not identified). Adaptation throughout; the
// palette is the request's (warm orange, golden yellow, white, dark reddish-brown).
import { registerLiveScript } from '../../live/scripts/index.js';
import { registerUlt } from '../../live/ult.js';
import { sat } from '../../live/kit.js';
import { AWAKEN } from './config.js';

const P = { core: '#FFFDF4', hot: '#FFC83A', mid: '#FF8A1F', deep: '#C2401A', dark: '#5A2410', ink: '#1C0A04', bright: '#FFC83A' };
const HOLD = 'hold';
const DUR = AWAKEN.hold;                                    // 3.4 (= the room's hold)
const T_FLIP = 0.95, T_CATCH = 1.55, T_IGN = 1.95, T_TITLE = 2.3, T_BACK = 3.1;

const script = {
  id: 'chuck', name: AWAKEN.cine, dur: DUR, tail: 2.2, pal: P,
  title: { t: T_TITLE, d: 0.85, text: AWAKEN.name, scale: 2, y: 0.8, pal: ['#ffffff', P.mid], bar: P.deep },

  // ---------------------------------------------------------------- the body: the shrug, the flip, the heat
  body: {
    face: [[0, 0.25], [0.5, 0.05, 'io'], [T_IGN, 0.0], [T_IGN + 0.1, -0.25, 'snap'], [2.9, -0.15], [DUR, 0.1, 'io']],
    crouch: [[0, 0.1], [0.45, 0.04, 'io'], [T_CATCH, 0.06], [T_IGN - 0.15, 0.32, 'io'], [T_IGN, 0.12, 'snap'], [2.7, 0.18, 'out3'], [DUR, 0.1]],
    lf: [[0, 0], [0.5, -0.16, 'io'], [T_CATCH, -0.12], [T_IGN - 0.15, 0.1, 'io'], [T_IGN, -0.05, 'snap'], [DUR, 0, 'io']],
    lr: [[0, 0], [0.5, 0.08, 'io'], [T_CATCH, 0.05], [T_IGN, 0, 'io']],
    twist: [[0, 0], [0.55, 0.18, 'io'], [T_CATCH, 0.12], [T_IGN, -0.15, 'snap'], [2.8, 0, 'out3']],
    // the chin up (cocky), the look up at the chip, then down at the camera on the ignition
    nod: [[0, 0.1], [0.5, -0.3, 'io'], [T_FLIP + 0.1, -0.55, 'io'], [T_CATCH, -0.2, 'io'], [T_IGN, 0.25, 'snap'], [2.8, 0.05, 'out3'], [DUR, 0.1]],
    wide: [[0, 0], [0.5, 0.25, 'io'], [T_IGN, 0.45, 'snap'], [3.1, 0.3], [DUR, 0]],
    // the shrug: both palms up and out; the strong hand flips the chip; both come down into fists on the ignition
    hS: [[0, [0.2, 0.5, -1.9]], [0.5, [0.7, 1.1, -0.7], 'io'], [T_FLIP - 0.12, [0.8, 0.7, -0.3], 'io'], [T_FLIP, [0.9, 0.6, 0.7], 'snap'], [T_CATCH - 0.1, [0.8, 0.8, -0.4], 'io'], [T_IGN - 0.15, [0.4, 0.9, -0.9], 'io'], [T_IGN, [0.5, 1.4, -1.2], 'snap'], [2.9, [0.3, 0.9, -1.6], 'out3'], [DUR, [0.2, 0.5, -1.9], 'io']],
    hW: [[0, [0.2, 0.5, -1.9]], [0.5, [0.7, 1.1, -0.7], 'io'], [T_CATCH, [0.6, 1.0, -0.9], 'io'], [T_IGN - 0.15, [0.4, 0.9, -0.9], 'io'], [T_IGN, [0.5, 1.4, -1.2], 'snap'], [2.9, [0.3, 0.9, -1.6], 'out3'], [DUR, [0.2, 0.5, -1.9], 'io']],
    pS: [[0, 1]], pW: [[0, 1]],
    fn: (Pm, p, T) => { const k = sat((T - T_IGN) / 0.08) * (1 - sat((T - 2.6) / 0.5)); Pm.lr += Math.sin(T * 31) * 0.02 * k; },
  },

  // ---------------------------------------------------------------- the camera: a lazy push-in, one punch on the ignition
  lens: {
    follow: 0.6,
    z: [[0, 1], [0.9, 1.45, 'io'], [T_IGN - 0.1, 1.62, 'io'], [T_IGN, 1.82, 'snap'], [2.7, 1.55, 'out3'], [DUR - 0.08, 1, 'io']],
    ox: [[0, 0], [0.9, 0.05, 'io'], [T_IGN, 0], [DUR - 0.08, 0]],
    oy: [[0, 0], [T_FLIP, 0.08, 'io'], [T_CATCH, 0.02, 'io'], [DUR - 0.08, 0]],
    roll: [[0, 0], [0.9, -0.8, 'io'], [T_IGN, 1.4, 'snap'], [2.8, 0, 'out3']],
    fz: [[0, 3.3], [T_FLIP + 0.15, 4.4, 'io'], [T_CATCH, 3.4, 'io'], [DUR, 3.3]],
  },
  shake: [{ t: T_IGN, amp: 3.2, f: 14, d: 6 }, { t: T_TITLE, amp: 1.2, f: 18, d: 10 }],

  // ---------------------------------------------------------------- light: dim and warm, the pool tightening, then fire
  stage: {
    col: '#140804',
    dark: [[0, 0], [0.6, 0.72, 'io'], [T_CATCH, 0.82], [T_IGN, 0.9], [2.8, 0.75], [DUR - 0.06, 0, 'io']],
    pool: [[0, 70], [0.6, 40, 'io'], [T_CATCH, 30, 'io'], [T_IGN, 46, 'snap'], [3.0, 60], [DUR - 0.06, 80]],
    bars: [[0, 0], [0.5, 0.1, 'io'], [3.1, 0.1], [DUR - 0.06, 0, 'io']],
    rimCol: P.hot, rim: [[0, 0], [0.6, 0.6], [T_IGN, 1], [3.0, 0.6], [DUR - 0.06, 0]],
    floorCol: P.mid, floor: [[0, 0], [T_CATCH, 0.18], [T_IGN, 0.6, 'snap'], [3.0, 0.3], [DUR, 0]],
    floorR: [[0, 3], [T_IGN, 5, 'snap'], [DUR, 4]],
    vignCol: '#0c0402', vign: [[0, 0], [0.6, 0.7], [3.0, 0.7], [DUR - 0.06, 0]],
  },
  aura: {
    k: [[0, 0], [T_CATCH, 0.15, 'io'], [T_IGN - 0.1, 0.5, 'io'], [T_IGN, 1.3, 'snap'], [2.9, 0.9], [DUR - 0.04, 0, 'io']],
    h: 15, amp: 2.4, speed: 1.3, side: 3, w: 2, alpha: 0.9, cols: [P.core, P.hot, P.mid, P.deep, P.dark],
  },
  flash: [{ t: T_IGN, d: 0.07, col: '#FFE7B0', a: 0.45 }],
  lines: [{ t: T_IGN, d: 0.3, col: P.mid, n: 22, inner: 0.35, a: 0.8 }],

  cues: [
    { t: 0.0, sfx: 'live.chuck.hush', v: 0.8 },
    { t: T_FLIP, sfx: 'live.chuck.flip', v: 0.8 },
    { t: T_CATCH, sfx: 'live.chuck.land', v: 0.7 },
    { t: T_IGN - 0.35, sfx: 'live.chuck.rise', v: 0.7 },
    { t: T_IGN, sfx: 'live.chuck.ignite', v: 1 },
    { t: T_IGN, ghost: { col: P.mid, life: 0.5, alpha: 0.5, hold: 0.06 }, at: T_IGN - 0.02 },
    { t: T_TITLE, sfx: 'live.chuck.title', v: 0.9 },
  ],

  // ---------------------------------------------------------------- effects
  fx: [
    // -- the swagger: a few warm motes drifting up in the dim (the heat is already in him)
    { t: 0.3, d: T_IGN - 0.3, pass: 'split', tag: 'sparks', fn: (g, lt, C) => g.parts({ x: C.x, y: C.y, lt, n: 14, seed: C.seed + 1, shape: 'ember', radial: false, r: [0.6, 3.5], z: [0, 1.5], up: [0.8, 2], turb: 0.12, life: [0.9, 1.4], loop: 1.2, size: 1, cols: [P.core, P.hot, P.mid, P.deep], glow: P.mid, glowK: 0.4, split: true }) },
    // -- the flip: one gold chip off the thumb, up into the dark and back down (a prop; it spins)
    { t: T_FLIP, d: T_CATCH - T_FLIP, pass: 'front', tag: 'props', fn: (g, lt, C) => {
      const u = lt / (T_CATCH - T_FLIP), z = 5.4 + 7.5 * 4 * u * (1 - u), x = C.hx + C.m * 0.7, y = C.hy + 0.2;
      const s = Math.abs(Math.cos(lt * 26)), w = Math.max(1, Math.round(4 * s));
      g.glow(x, y, z, 6, P.hot, 0.35);
      g.c.fillStyle = s > 0.5 ? P.hot : P.deep; g.c.fillRect(Math.round(g.X(x)) - (w >> 1), Math.round(g.Y(y, z)) - 2, w, 4);
      g.c.fillStyle = P.core; if (s > 0.8) g.c.fillRect(Math.round(g.X(x)) - 1, Math.round(g.Y(y, z)) - 2, 1, 1);
    } },
    // -- the landing: a single tick of light in his palm; he doesn't look at it
    { t: T_CATCH, d: 0.22, pass: 'front', tag: 'light', fn: (g, lt, C) => g.glint({ x: C.hx + C.m * 0.7, y: C.hy + 0.2, z: 4.6, lt, dur: 0.22, r: 4, col: P.core, glow: P.hot }) },
    // -- the gather: heat drawn in along the floor to his feet
    { t: T_CATCH, d: T_IGN - T_CATCH, pass: 'split', tag: 'energy', fn: (g, lt, C) => g.gather({ x: C.x, y: C.y, z: 0.4, lt, n: 18, seed: C.seed + 2, dur: 0.35, loop: 0.3, r: [3, 6], z0: [0, 1.5], cols: [P.core, P.hot, P.mid], glow: P.mid, swirl: 0.6 }) },
    // -- the ignition: rings out along the floor, the heat columns, tongues standing round him
    { t: T_IGN, d: 0.55, pass: 'split', tag: 'waves', fn: (g, lt, C) => g.wave({ x: C.x, y: C.y, lt, dur: 0.5, r0: 0.4, r1: 7, w0: 3, w1: 1, ease: 'out3', cols: [P.core, P.hot, P.mid, P.deep], split: true, glow: P.mid, glowA: 0.3 }) },
    { t: T_IGN + 0.07, d: 0.6, pass: 'split', tag: 'waves', fn: (g, lt, C) => g.wave({ x: C.x, y: C.y, lt, dur: 0.55, r0: 0.3, r1: 5, w0: 2, w1: 1, ease: 'out3', kind: 'jagged', jag: 0.5, cols: [P.hot, P.mid, P.deep], split: true }) },
    { t: T_IGN, d: DUR - T_IGN, pass: 'split', tag: 'energy', fn: (g, lt, C) => g.column({ x: C.x, y: C.y, r: 1.6, h: 11, n: 22, seed: C.seed + 3, lt, speed: 22, cols: [P.core, P.hot, P.mid], len: 6, k: sat(lt / 0.06) * (1 - sat((lt - 0.7) / 0.7)) }) },
    { t: T_IGN, d: DUR - T_IGN, pass: 'split', tag: 'aura', fn: (g, lt, C) => g.flames({ x: C.x, y: C.y, r: 1.3, n: 11, h: 3.2, seed: C.seed + 4, lt, cols: [P.core, P.hot, P.mid, P.deep], w: 3, amp: 2, speed: 1.2, k: sat(lt / 0.1) * (1 - sat((lt - 0.95) / 0.5)), split: true }) },
    { t: T_IGN, d: 0.9, pass: 'split', tag: 'sparks', fn: (g, lt, C) => g.parts({ x: C.x, y: C.y, z: [0.5, 5], lt, n: 30, seed: C.seed + 5, shape: 'ember', r: [0.3, 1.2], speed: [3, 10], up: [3, 11], drag: 2.2, grav: 6, life: [0.4, 0.85], size: [1, 2], cols: [P.core, P.hot, P.mid, P.deep], core: P.core, glow: P.mid, glowK: 0.6, split: true }) },
    { t: T_IGN, d: 0.3, pass: 'front', tag: 'light', fn: (g, lt, C) => g.glint({ x: C.hx, y: C.hy, z: 5, lt, dur: 0.3, r: 7, col: P.core, glow: P.hot }) },
    // -- the after-heat: embers rising slowly while the title is up and the court comes back
    { t: T_IGN + 0.3, d: DUR - T_IGN, pass: 'split', tag: 'sparks', fn: (g, lt, C) => g.parts({ x: C.x, y: C.y, lt, n: 16, seed: C.seed + 6, shape: 'ember', radial: false, r: [0.4, 3], z: [0, 2], up: [1.2, 3], turb: 0.15, life: [0.7, 1.2], loop: 0.9, until: 0.9, size: 1, cols: [P.core, P.hot, P.mid, P.deep], split: true }) },
    // (the tail: a warm scorch ring on the floor where he stood)
    { t: T_IGN, d: DUR - T_IGN + 2.2, pass: 'ground', tag: 'ground', fn: (g, lt, C) => g.ring({ x: C.x, y: C.y, r: 1.6, w: 1, col: P.deep, alpha: 0.6 * (1 - sat((lt - 1.4) / 1.6)), kind: 'dash', n: 16, frac: 0.55, rot: lt * 0.2 }) },
  ],

  sounds: {
    'live.chuck.hush': (s) => { s.osc('sawtooth', 55, 58, 1.2, { gain: 0.05, lp: 420, attack: 0.4 }); s.noise(1.2, { type: 'lowpass', f0: 500, gain: 0.03, attack: 0.5 }); return 1.2; },
    'live.chuck.flip': (s) => { s.bell(1568, 0.25, { gain: 0.05, index: 0.8 }); s.osc('triangle', 2093, 2637, 0.08, { gain: 0.02 }); return 0.3; },
    'live.chuck.land': (s) => { s.bell(1046, 0.18, { gain: 0.05, index: 0.6 }); s.noise(0.02, { type: 'bandpass', f0: 3000, q: 4, gain: 0.08, attack: 0.0005 }); return 0.2; },
    'live.chuck.rise': (s) => { s.sweep(200, 2600, 0.35, { gain: 0.1, q: 0.8, attack: 0.3 }); s.noise(0.35, { type: 'bandpass', f0: 900, f1: 2400, q: 0.9, gain: 0.06, attack: 0.3 }); return 0.36; },
    'live.chuck.ignite': (s) => { s.osc('sine', 90, 40, 0.5, { gain: 0.35 }); s.noise(0.06, { type: 'lowpass', f0: 2400, gain: 0.3, attack: 0.0005 }); s.noise(0.7, { type: 'bandpass', f0: 1200, f1: 500, q: 0.7, gain: 0.1, attack: 0.02 }); return 0.8; },
    'live.chuck.title': (s) => { s.osc('sine', 82, 41, 0.45, { gain: 0.22 }); s.bell(659, 0.45, { gain: 0.04, at: 0.02, index: 1 }); return 0.5; },
  },
};

// ---------------------------------------------------------------- the ultimate overlay (Let Me Cook!): small helpers
const it = (t, d, pass, fn, tag) => ({ t, d, pass, fn, tag });
const wave = (t, dur, o) => it(t, dur, 'ground', (g, lt, C, b) => g.wave({ x: b.x, y: b.y, lt, dur, seed: b.seed + (o.sd || 0), ...o }), 'waves');
const parts = (t, d, o) => it(t, d, 'split', (g, lt, C, b) => g.parts({ x: b.x, y: b.y, lt, split: true, ...o, seed: b.seed + (o.sd || 0), z: Array.isArray(o.z) ? [o.z[0] + b.z, o.z[1] + b.z] : (o.z ?? 0) + b.z }), 'sparks');
const glint = (t, dur, o) => it(t, dur, 'front', (g, lt, C, b) => g.glint({ x: b.x, y: b.y, z: b.z + (o.z ?? 3.6), lt, dur, r: o.r ?? 5, col: o.col, glow: o.glow }), 'light');
function kit(P2) {
  return {
    stage: { dark: 0.45, pool: 44, rim: 0.6, rimCol: P2.hot, floor: 0.3, floorCol: P2.mid },
    trail: { col: P2.mid, tint: 0.6, life: 0.28, alpha: 0.45 },
    fx: [{ t: 0, pass: 'split', tag: 'aura', fn: (g, lt, C) => { if (C.env > 0.03) g.flames({ x: C.hx, y: C.hy, r: 1.1, n: 8, h: 2.4, seed: C.seed + 9, lt, cols: [P2.core, P2.hot, P2.mid, P2.deep], w: 2, amp: 1.6, speed: 1.3, k: C.env * 0.8, split: true }); } }],
    start: () => [wave(0, 0.45, { r0: 0.4, r1: 4, w0: 2, w1: 1, cols: [P2.core, P2.hot, P2.mid], kind: 'jagged', jag: 0.4 }), glint(0, 0.22, { col: P2.core, glow: P2.hot, r: 6 })],
    step: () => [parts(0, 0.45, { n: 6, z: [0.2, 1], shape: 'ember', r: [0.2, 0.8], speed: [2, 5], up: [2, 5], drag: 2, life: [0.25, 0.45], cols: [P2.core, P2.hot, P2.mid] })],
    hit: () => [wave(0, 0.35, { r0: 0.3, r1: 3, w0: 2, w1: 1, cols: [P2.core, P2.hot] }), parts(0, 0.6, { n: 12, z: 2.5, shape: 'shard', speed: [3, 8], up: [2, 8], drag: 2, grav: 8, life: [0.35, 0.6], size: [1, 2], cols: [P2.core, P2.hot, P2.mid], core: P2.core })],
    finish: () => [
      wave(0, 0.55, { r0: 0.5, r1: 6, w0: 3, w1: 1, cols: [P2.core, P2.hot, P2.mid], glow: P2.mid }),
      parts(0, 1.2, { n: 26, z: [0.5, 4], shape: 'ember', speed: [3, 11], up: [4, 12], drag: 2, grav: 7, life: [0.6, 1.1], size: [1, 2], cols: [P2.core, P2.hot, P2.mid, P2.deep], glow: P2.mid, glowK: 0.5 }),
      glint(0, 0.3, { col: P2.core, glow: P2.hot, r: 8 }),
    ],
  };
}

let done = false;
export function registerLive(anime) {
  if (done) return script;
  done = true;
  registerLiveScript(script, [AWAKEN.cine]);
  try { anime?.live?.addScript?.(script); } catch (e) { anime?.layer?.report?.(e, 'chuck live sfx'); }
  registerUlt('chuck', kit);
  return script;
}
export default script;
