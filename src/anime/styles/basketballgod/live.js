// BASKETBALL GOD's Awakening, "REAL BASKETBALL", as a live cinematic with the real player, and his live ultimate
// overlay. Pure data + draw functions, registered by registerLive(anime) from the Style's install() - the page only.
// Nothing in src/anime/live is edited. Presentation only: no body, ball or score is touched.
//
// The request's timeline (request 11 §21), in the observed look (OrI09ASLm8Y 1:41: the screen goes black and white,
// a white SUV with gold rims rolls in, gold lightning): the court drains to a high-contrast black and white; the Jeep
// (jeep.js, the same pixel prop God's 3 uses) drives in behind him and stops with a jolt - dust and a pressure ring;
// he stands tall beside it; gold energy crackles up round him; a white-gold flash at the chest brings the colour back
// in one beat, gold waves and thin lightning along the floor; the Jeep drives off; the gold aura remains. No face, no
// creature, no cartoon stand-in: the real character carries it.
import { registerLiveScript } from '../../live/scripts/index.js';
import { registerUlt } from '../../live/ult.js';
import { sat } from '../../live/kit.js';
import { AWAKEN, GODS3, PALETTE as G } from './config.js';
import { drawJeep } from './jeep.js';

const P = { core: G.white, hot: G.hot, mid: G.main, deep: G.deep, gold: G.main, pink: G.amber, pinkLo: G.deep, ink: G.ink, dark: G.steel, bright: G.main };
const DUST = ['#C8B89A', '#9A8A70', '#6A6058'];
const DUR = AWAKEN.hold;                      // 2.8
const T_IN = 0.2, T_CAR = 0.25, T_STOP = 0.95, T_BUILD = 1.1, T_FLASH = 1.75, T_TITLE = 1.95, T_GONE = 2.45;
// the Jeep: parked behind him (up the screen), broadside, driving in from his left
const JEEP = { dx: 0.6, dy: -3.6, rot: 0, run: 22 };
const jeepAt = (C) => ({ x: C.x + JEEP.dx, y: C.y + JEEP.dy });

const script = {
  id: 'basketballgod', name: AWAKEN.cine, dur: DUR, tail: 1.8, pal: P,
  title: { t: T_TITLE, d: 0.75, text: AWAKEN.name, scale: 2, y: 0.8, pal: ['#ffffff', P.mid], bar: P.ink },
  body: {
    face: [[0, 0.1], [T_STOP, 0.1], [T_STOP + 0.1, 0.3, 'io'], [T_FLASH, 0.2], [T_FLASH + 0.05, 0, 'snap'], [DUR, 0]],
    // confident: a turn to the Jeep as it stops, the chest out, a tall stance at the flash
    crouch: [[0, 0.15], [T_STOP, 0.2, 'io'], [T_BUILD, 0.45, 'io'], [T_FLASH - 0.1, 0.6, 'io'], [T_FLASH, 0.0, 'snap'], [DUR, 0.1, 'io']],
    wide: [[0, 0.35], [T_BUILD, 0.5, 'io'], [T_FLASH, 0.65, 'snap'], [DUR, 0.5, 'io']],
    lf: [[0, 0.05], [T_FLASH, 0.15], [DUR, 0.05, 'io']],
    lr: [[0, 0]],
    nod: [[0, 0], [T_STOP, -0.1, 'io'], [T_BUILD, 0.2, 'io'], [T_FLASH - 0.1, 0.3, 'io'], [T_FLASH, -0.25, 'snap'], [T_FLASH + 0.5, -0.1, 'io'], [DUR, 0]],
    hW: [[0, [0.4, 0.45, -0.5]], [T_STOP, [0.45, 0.4, -0.6], 'io'], [T_FLASH - 0.1, [0.35, 0.8, -0.7], 'io'], [T_FLASH, [0.7, 1.35, -0.2], 'snap'], [DUR, [0.5, 0.9, -0.4], 'io']],
    pW: [[0, 1]],
    ballOn: [[0, 0]],
  },
  lens: {
    follow: 0.7,
    z: [[0, 1], [T_IN, 1.15, 'io'], [T_STOP, 1.25, 'io'], [T_FLASH - 0.1, 1.55, 'io'], [T_FLASH, 1.42, 'snap'], [T_FLASH + 0.4, 1.36, 'out3'], [DUR - 0.05, 1, 'io']],
    ox: [[0, 0]], oy: [[0, 0], [T_IN, -0.8, 'io'], [T_STOP + 0.2, -1.2, 'io'], [T_FLASH, 0, 'io']],
    roll: [[0, 0]],
    fz: [[0, 2.6], [DUR, 2.8]],
  },
  shake: [{ t: T_STOP, amp: 0.9, f: 16, d: 9 }, { t: T_FLASH, amp: 1.3, f: 18, d: 9 }],
  stage: {
    col: '#060608',
    dark: [[0, 0], [T_IN, 0.35, 'io'], [T_FLASH - 0.1, 0.55, 'io'], [T_FLASH, 0.3], [DUR - 0.05, 0, 'io']],
    mono: [[0, 0], [T_IN, 0.9, 'io'], [T_FLASH - 0.02, 0.9], [T_FLASH, 0, 'snap'], [DUR, 0]],
    pool: [[0, 70], [T_IN, 52, 'io'], [T_FLASH - 0.1, 34, 'io'], [T_FLASH, 56, 'snap'], [DUR - 0.05, 80]],
    bars: [[0, 0], [T_IN, 0.12, 'io'], [2.4, 0.12], [DUR - 0.05, 0, 'io']],
    rimCol: P.mid, rim: [[0, 0], [T_BUILD, 0.4], [T_FLASH, 1, 'snap'], [2.4, 0.6], [DUR - 0.05, 0]],
    floorCol: P.mid, floor: [[0, 0], [T_FLASH - 0.1, 0.2], [T_FLASH, 0.75, 'snap'], [2.4, 0.35], [DUR, 0]],
    floorR: [[0, 2], [T_FLASH - 0.1, 2.6, 'io'], [T_FLASH, 5, 'snap'], [DUR, 4]],
    vignCol: '#020203', vign: [[0, 0], [T_IN, 0.5], [2.4, 0.5], [DUR - 0.05, 0]],
  },
  aura: {
    k: [[0, 0.05], [T_BUILD, 0.3, 'io'], [T_FLASH - 0.1, 0.55, 'io'], [T_FLASH, 1, 'snap'], [2.4, 0.7], [DUR - 0.04, 0, 'io']],
    h: 9, amp: 0.8, speed: 2.2, side: 1, w: 1, alpha: 0.75, cols: [P.deep, P.mid, P.core, P.pink],
  },
  lines: [{ t: T_BUILD, d: T_FLASH - T_BUILD, col: P.mid, n: 14, inner: 0.5, a: 0.3 }, { t: T_FLASH, d: 0.18, col: P.core, n: 20, inner: 0.4, a: 0.55 }],
  cues: [
    { t: 0.0, sfx: 'live.basketballgod.low', v: 0.8 },
    { t: T_CAR, sfx: 'live.basketballgod.engine', v: 1 },
    { t: T_STOP, sfx: 'live.basketballgod.stop', v: 1 },
    { t: T_BUILD, sfx: 'live.basketballgod.build', v: 0.8 },
    { t: T_FLASH, sfx: 'live.basketballgod.flash', v: 1 },
    { t: T_TITLE, sfx: 'live.basketballgod.title', v: 0.9 },
  ],
  fx: [
    // -- the Jeep: in from his left, stops behind him with a jolt, drives off after the flash (the same prop as God's 3)
    { t: T_CAR, d: T_GONE - T_CAR, pass: 'back', tag: 'debris', fn: (g, lt, C) => {
      const J = jeepAt(C);
      drawJeep(g.c, Math.round(g.X(J.x)), Math.round(g.Y(J.y, 0)), { w: GODS3.len, h: GODS3.roof, rot: JEEP.rot, run: JEEP.run }, { PPF: g.PPF, HZ: g.HZ, e: lt, life: T_GONE - T_CAR, arrive: T_STOP - T_CAR });
    } },
    // -- its arrival: dust thrown out from under it, a pressure ring along the floor
    { t: T_STOP, d: 1.0, pass: 'split', tag: 'dust', fn: (g, lt, C) => { const J = jeepAt(C); g.dust({ x: J.x, y: J.y + 2.4, lt, n: 12, seed: C.seed + 2, r0: [0.8, 2.0], r1: [3.0, 5.5], life: [0.5, 0.9], size: [2, 3], cols: DUST, alpha: 0.55, rise: 0.4, split: true }); } },
    { t: T_STOP, d: 0.5, pass: 'ground', tag: 'waves', fn: (g, lt, C) => { const J = jeepAt(C); g.wave({ x: J.x, y: J.y, lt, dur: 0.45, r0: 2, r1: 9, w0: 2, w1: 1, ease: 'out3', cols: ['#FFFFFF', '#A0A0A0'] }); } },
    // -- the energy building: gold crackle up round him, motes rising
    { t: T_BUILD, d: T_FLASH - T_BUILD, pass: 'split', tag: 'light', fn: (g, lt, C) => g.arcs({ x: C.x, y: C.y, z0: 0.4, z1: 5.5, r: 1.2, n: 2 + Math.round(3 * sat(lt / 0.6)), seed: C.seed + 5, regen: 0.06, cols: [P.core, P.mid, P.pink], split: true, alpha: 0.9 }) },
    { t: T_BUILD, d: T_FLASH - T_BUILD, pass: 'split', tag: 'sparks', fn: (g, lt, C) => g.parts({ x: C.x, y: C.y, z: [0.0, 0.4], lt, n: 14, seed: C.seed + 3, shape: 'dot', r: [0.8, 2.0], speed: [-0.4, -0.1], up: [1.6, 3.0], drag: 0.6, life: [0.5, 0.8], size: [1, 1], cols: [P.mid, P.core, P.pink], split: true }) },
    // -- the flash: a white-gold glint at the chest, a gold shockwave, an amber one along the ground, the floor cracked gold
    { t: T_FLASH, d: 0.2, pass: 'front', tag: 'light', fn: (g, lt, C) => g.glint({ x: C.x, y: C.y, z: 3.0, lt, dur: 0.18, r: 8, col: P.core, glow: P.mid }) },
    { t: T_FLASH, d: 0.5, pass: 'split', tag: 'waves', fn: (g, lt, C) => g.wave({ x: C.x, y: C.y, lt, dur: 0.46, r0: 0.5, r1: 12, w0: 3, w1: 1, ease: 'out3', cols: [P.core, P.mid, P.pink], split: true, glow: P.mid, glowA: 0.25 }) },
    { t: T_FLASH, d: DUR - T_FLASH + 1.6, pass: 'ground', tag: 'ground', fn: (g, lt, C) => g.fracture({ x: C.x, y: C.y, lt, dur: 0.14, r: 5, n: 10, seed: C.seed + 8, cols: [P.mid, P.pink, P.deep], life: DUR - T_FLASH + 1.4, hot: 0.4 }) },
    { t: T_FLASH + 0.06, d: 0.6, pass: 'ground', tag: 'waves', fn: (g, lt, C) => g.wave({ x: C.x, y: C.y, lt, dur: 0.52, r0: 0.4, r1: 8, w0: 2, w1: 1, ease: 'out3', cols: [P.pink, P.deep] }) },
    { t: T_FLASH, d: 0.35, pass: 'front', tag: 'light', fn: (g, lt, C) => { for (let i = 0; i < 4; i++) { const a = i * 1.57 + 0.4; g.bolt({ x0: C.x, y0: C.y, z0: 3, x1: C.x + Math.cos(a) * 4.5, y1: C.y + Math.sin(a) * 2.5, z1: 0.2, seed: C.seed + 20 + i * 7, regen: 0.05, disp: 0.22, depth: 4, branches: 1, cols: [P.core, P.mid, P.pink], w: 1, alpha: 1 - sat((lt - 0.2) / 0.15) }); } } },
    { t: T_FLASH, d: 0.7, pass: 'split', tag: 'sparks', fn: (g, lt, C) => g.parts({ x: C.x, y: C.y, z: [1.4, 3.4], lt, n: 18, seed: C.seed + 11, shape: 'streak', speed: [6, 14], up: [1, 5], grav: 10, drag: 3, life: [0.2, 0.4], len: 0.04, size: [1, 1], cols: [P.core, P.mid, P.pink], core: P.core, split: true }) },
    // -- after: a thin gold dashed ring under him and a soft gold pool (the Awakening's ground light)
    { t: T_FLASH + 0.1, d: DUR - T_FLASH + 1.6, pass: 'ground', tag: 'ground', fn: (g, lt, C) => g.pool({ x: C.x, y: C.y, r: 2.2, col: P.deep, alpha: 0.3 * (1 - sat((lt - 1.0) / 1.4)), dither: true }) },
    { t: T_FLASH + 0.2, d: DUR - T_FLASH + 1.6, pass: 'ground', tag: 'ground', fn: (g, lt, C) => g.ring({ x: C.x, y: C.y, r: 1.1, w: 1, col: P.mid, alpha: 0.6 * (1 - sat((lt - 1.0) / 1.4)), kind: 'dash', n: 16, frac: 0.55, rot: lt * 0.9 }) },
  ],
  sounds: {
    'live.basketballgod.low': (s) => { s.osc('sine', 48, 44, 1.2, { gain: 0.06, attack: 0.3 }); s.noise(1.0, { type: 'lowpass', f0: 240, gain: 0.04, attack: 0.4 }); return 1.2; },
    'live.basketballgod.engine': (s) => { s.osc('sawtooth', 36, 70, 0.7, { gain: 0.08, lp: 340, attack: 0.05 }); s.osc('square', 72, 140, 0.7, { gain: 0.03, lp: 520, attack: 0.05 }); s.noise(0.7, { type: 'lowpass', f0: 420, gain: 0.08, attack: 0.05 }); return 0.75; },
    'live.basketballgod.stop': (s) => { s.osc('sine', 70, 30, 0.5, { gain: 0.35 }); s.noise(0.3, { type: 'bandpass', f0: 1800, f1: 600, q: 1.1, gain: 0.12, attack: 0.002 }); return 0.5; },
    'live.basketballgod.build': (s) => { s.osc('sawtooth', 120, 260, 0.65, { gain: 0.025, lp: 1200, attack: 0.3 }); s.noise(0.6, { type: 'highpass', f0: 3000, gain: 0.04, attack: 0.3 }); return 0.65; },
    'live.basketballgod.flash': (s) => { s.osc('sine', 72, 24, 0.7, { gain: 0.42 }); s.noise(0.3, { type: 'lowpass', f0: 900, gain: 0.22, attack: 0.002 }); s.noise(0.2, { type: 'highpass', f0: 3200, gain: 0.1, attack: 0.001 }); return 0.72; },
    'live.basketballgod.title': (s) => { s.bell(523, 0.5, { gain: 0.035, index: 2.2 }); s.bell(659, 0.5, { gain: 0.025, index: 2.0, at: 0.05 }); s.osc('sine', 65, 32, 0.45, { gain: 0.2 }); return 0.55; },
  },
};

const it = (t, d, pass, fn, tag) => ({ t, d, pass, fn, tag });
const wave = (t, dur, o) => it(t, dur, 'ground', (g, lt, C, b) => g.wave({ x: b.x, y: b.y, lt, dur, seed: b.seed + (o.sd || 0), ...o }), 'waves');
const parts = (t, d, o) => it(t, d, 'split', (g, lt, C, b) => g.parts({ x: b.x, y: b.y, lt, split: true, ...o, seed: b.seed + (o.sd || 0), z: Array.isArray(o.z) ? [o.z[0] + b.z, o.z[1] + b.z] : (o.z ?? 0) + b.z }), 'sparks');
const glint = (t, dur, o) => it(t, dur, 'front', (g, lt, C, b) => g.glint({ x: b.x, y: b.y, z: b.z + (o.z ?? 3.6), lt, dur, r: o.r ?? 5, col: o.col, glow: o.glow }), 'light');
function kit(P2) {
  return {
    stage: { dark: 0.25, pool: 54, rim: 0.5, rimCol: P2.mid, floor: 0.25, floorCol: G.amber },
    trail: { col: P2.mid, tint: 0.45, life: 0.16, alpha: 0.5 },
    fx: [],
    start: () => [wave(0, 0.3, { r0: 0.3, r1: 2.6, w0: 2, w1: 1, cols: [P2.core, P2.mid] })],
    step: () => [parts(0, 0.3, { n: 4, z: [0.2, 2.2], shape: 'dot', r: [0.2, 0.7], speed: [1, 2], up: [0.4, 1.2], drag: 2, life: [0.2, 0.35], cols: [P2.mid, G.amber] })],
    hit: () => [wave(0, 0.26, { r0: 0.3, r1: 2.8, w0: 2, w1: 1, cols: [P2.core, P2.mid] }), glint(0, 0.16, { col: P2.core, glow: P2.mid, r: 4 })],
    finish: () => [
      wave(0, 0.42, { r0: 0.4, r1: 5.5, w0: 2, w1: 1, cols: [P2.core, P2.hot, P2.mid], glow: P2.mid }),
      wave(0.05, 0.5, { r0: 0.3, r1: 4, w0: 2, w1: 1, cols: [G.amber, G.deep] }),
      parts(0, 0.7, { n: 14, z: [0.6, 3], shape: 'streak', speed: [4, 10], up: [1, 5], drag: 3, grav: 10, life: [0.25, 0.45], len: 0.04, size: [1, 1], cols: [P2.core, P2.mid, G.amber] }),
      glint(0, 0.2, { col: P2.core, glow: P2.mid, r: 6, z: 3 }),
    ],
  };
}

let done = false;
export function registerLive(anime) {
  if (done) return script;
  done = true;
  registerLiveScript(script, [AWAKEN.cine]);
  try { anime?.live?.addScript?.(script); } catch (e) { anime?.layer?.report?.(e, 'basketballgod live sfx'); }
  registerUlt('basketballgod', kit);
  return script;
}
export default script;
