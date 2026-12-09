// TATLIS's Awakening, "KING OF THE UNDEAD", as a live cinematic with the real player, and his live ultimate overlay.
// Pure data + draw functions, registered by registerLive(anime) from the Style's install() - the page only. Nothing in
// src/anime/live is edited. Presentation only: no body, ball or score is touched.
//
// The request's timeline (request 11 §19), in the observed look (If0a_7-0RPQ: black smoke, violet soul light, a
// crimson ground): the world goes dark; black smoke pools and rises around his feet; violet soul motes are drawn up
// out of the floor and circle him, slow; he lowers his head, then rises tall; a violet flash at the chest (local), a
// black shockwave and a crimson one along the ground, the smoke thrown out and the floor cracked; the dark aura remains.
// No face, no skull, no creature: the real character carries it.
import { registerLiveScript } from '../../live/scripts/index.js';
import { registerUlt } from '../../live/ult.js';
import { sat } from '../../live/kit.js';
import { AWAKEN } from './config.js';

const P = { core: '#E8E4F4', hot: '#F4F0FF', mid: '#9B5CFF', deep: '#2A1048', gold: '#D0203A', pink: '#D0203A', pinkLo: '#5A0F24', ink: '#08060C', dark: '#1A1622', bright: '#9B5CFF' };
const SMOKE = ['#08060C', '#1A1622', '#2A1048'];
const DUR = AWAKEN.hold;                      // 2.8
const T_IN = 0.2, T_GATHER = 0.4, T_ORBIT = 0.9, T_FLASH = 1.75, T_TITLE = 1.95;   // (gather = the smoke and the souls rise)

const script = {
  id: 'tatlis', name: AWAKEN.cine, dur: DUR, tail: 1.8, pal: P,
  title: { t: T_TITLE, d: 0.75, text: AWAKEN.name, scale: 2, y: 0.8, pal: ['#ffffff', P.mid], bar: P.ink },
  body: {
    face: [[0, 0.1], [T_FLASH, 0.1], [T_FLASH + 0.05, 0, 'snap'], [DUR, 0]],
    // calm: a slight gather, then he straightens tall at the flash - nothing heavy, no stomp
    crouch: [[0, 0.3], [T_GATHER, 0.6, 'io'], [T_FLASH - 0.1, 0.8, 'io'], [T_FLASH, 0.05, 'snap'], [DUR, 0.15, 'io']],
    wide: [[0, 0.3], [T_FLASH - 0.1, 0.35, 'io'], [T_FLASH, 0.5, 'snap'], [DUR, 0.4, 'io']],
    lf: [[0, 0.05], [T_FLASH, 0.1], [DUR, 0.05, 'io']],
    lr: [[0, 0]],
    nod: [[0, 0.1], [T_GATHER, 0.4, 'io'], [T_FLASH - 0.1, 0.5, 'io'], [T_FLASH, -0.15, 'snap'], [T_FLASH + 0.4, 0, 'io'], [DUR, 0]],
    hW: [[0, [0.4, 0.5, -0.5]], [T_GATHER, [0.35, 0.6, -0.7], 'io'], [T_FLASH - 0.1, [0.3, 0.65, -0.8], 'io'], [T_FLASH, [0.5, 1.1, -0.4], 'snap'], [DUR, [0.45, 0.8, -0.5], 'io']],
    pW: [[0, 1]],
    ballOn: [[0, 0]],
  },
  lens: {
    follow: 0.7,
    z: [[0, 1], [T_IN, 1.2, 'io'], [T_FLASH - 0.1, 1.6, 'io'], [T_FLASH, 1.45, 'snap'], [T_FLASH + 0.4, 1.38, 'out3'], [DUR - 0.05, 1, 'io']],
    ox: [[0, 0]], oy: [[0, 0]],
    roll: [[0, 0]],
    fz: [[0, 2.6], [DUR, 2.8]],
  },
  shake: [{ t: T_FLASH, amp: 1.2, f: 18, d: 9 }],
  stage: {
    col: '#040306',
    dark: [[0, 0], [T_IN, 0.5, 'io'], [T_FLASH - 0.1, 0.72, 'io'], [T_FLASH, 0.5], [DUR - 0.05, 0, 'io']],
    pool: [[0, 70], [T_IN, 46, 'io'], [T_FLASH - 0.1, 28, 'io'], [T_FLASH, 50, 'snap'], [DUR - 0.05, 80]],
    bars: [[0, 0], [T_IN, 0.12, 'io'], [2.4, 0.12], [DUR - 0.05, 0, 'io']],
    rimCol: P.mid, rim: [[0, 0], [T_GATHER, 0.5], [T_FLASH, 1, 'snap'], [2.4, 0.6], [DUR - 0.05, 0]],
    floorCol: P.pink, floor: [[0, 0], [T_IN, 0.1], [T_FLASH - 0.1, 0.35], [T_FLASH, 0.7, 'snap'], [2.4, 0.35], [DUR, 0]],
    floorR: [[0, 2], [T_FLASH - 0.1, 2.8, 'io'], [T_FLASH, 5, 'snap'], [DUR, 4]],
    vignCol: '#030205', vign: [[0, 0], [T_IN, 0.55], [2.4, 0.55], [DUR - 0.05, 0]],
  },
  aura: {
    k: [[0, 0.05], [T_GATHER, 0.35, 'io'], [T_FLASH - 0.1, 0.6, 'io'], [T_FLASH, 1, 'snap'], [2.4, 0.7], [DUR - 0.04, 0, 'io']],
    h: 9, amp: 0.9, speed: 1.6, side: 1, w: 1, alpha: 0.8, cols: [P.ink, P.deep, P.mid, P.dark],
  },
  lines: [{ t: T_GATHER, d: T_FLASH - T_GATHER, col: P.mid, n: 14, inner: 0.5, a: 0.3 }, { t: T_FLASH, d: 0.18, col: P.gold, n: 18, inner: 0.4, a: 0.55 }],
  cues: [
    { t: 0.0, sfx: 'live.tatlis.low', v: 0.9 },
    { t: T_GATHER, sfx: 'live.tatlis.gather', v: 0.8 },
    { t: T_FLASH, sfx: 'live.tatlis.flash', v: 1 },
    { t: T_TITLE, sfx: 'live.tatlis.title', v: 0.9 },
  ],
  fx: [
    // -- the smoke: a black pool under him that grows, and smoke rising off the floor round him
    { t: T_IN, d: T_FLASH - T_IN + 0.1, pass: 'ground', tag: 'ground', fn: (g, lt, C) => g.pool({ x: C.x, y: C.y, r: 0.8 + 2.4 * sat(lt / (T_FLASH - T_IN)), col: P.ink, alpha: 0.6, dither: true }) },
    { t: T_GATHER, d: T_FLASH - T_GATHER, pass: 'split', tag: 'dust', fn: (g, lt, C) => g.dust({ x: C.x, y: C.y, lt, n: 10, seed: C.seed + 2, r0: [0.6, 1.4], r1: [1.2, 2.4], life: [0.8, 1.2], size: [2, 4], cols: SMOKE, alpha: 0.5, rise: 1.8, split: true }) },
    // -- the souls: violet motes drawn up out of the floor around him
    { t: T_GATHER, d: T_FLASH - T_GATHER, pass: 'split', tag: 'sparks', fn: (g, lt, C) => g.parts({ x: C.x, y: C.y, z: [0.0, 0.3], lt, n: 18, seed: C.seed + 3, shape: 'dot', r: [1.4, 3.0], speed: [-0.6, -0.2], up: [1.4, 2.6], drag: 0.6, life: [0.7, 1.0], size: [1, 1], cols: [P.mid, P.deep, P.core], split: true }) },
    // -- the orbit: small fragments lifted and turning round him, slow and exact
    { t: T_ORBIT, d: DUR - T_ORBIT + 1.4, pass: 'split', tag: 'debris', fn: (g, lt, C) => {
      const n = 8, R = 1.7 + 0.4 * sat((lt - (T_FLASH - T_ORBIT)) / 0.3), a0 = lt * 1.4, fade = 1 - sat((lt - (DUR - T_ORBIT + 0.6)) / 0.8);
      if (fade <= 0) return;
      for (let i = 0; i < n; i++) {
        const a = a0 + (i / n) * Math.PI * 2, x = C.x + Math.cos(a) * R, y = C.y + Math.sin(a) * R * 0.9, z = 0.6 + 0.9 * sat(lt / 0.5) + 0.25 * Math.sin(a * 2 + lt);
        g.c.globalAlpha = fade; g.c.fillStyle = i % 3 === 0 ? P.core : i % 3 === 1 ? P.deep : P.mid;
        const s = Math.max(1, Math.round(g.PPF * 0.22)); g.c.fillRect(Math.round(g.X(x)), Math.round(g.Y(y, z)), s, s);
      }
      g.c.globalAlpha = 1;
    } },
    // -- the flash: a sharp golden-green glint at the chest, a clean lime shockwave, a magenta one along the ground
    { t: T_FLASH, d: 0.2, pass: 'front', tag: 'light', fn: (g, lt, C) => g.glint({ x: C.x, y: C.y, z: 3.0, lt, dur: 0.18, r: 7, col: P.core, glow: P.mid }) },
    { t: T_FLASH, d: 0.5, pass: 'split', tag: 'waves', fn: (g, lt, C) => g.wave({ x: C.x, y: C.y, lt, dur: 0.46, r0: 0.5, r1: 11, w0: 3, w1: 1, ease: 'out3', cols: [P.ink, P.deep, P.mid], split: true, glow: P.deep, glowA: 0.2 }) },
    { t: T_FLASH, d: DUR - T_FLASH + 1.6, pass: 'ground', tag: 'ground', fn: (g, lt, C) => g.fracture({ x: C.x, y: C.y, lt, dur: 0.14, r: 5, n: 10, seed: C.seed + 8, cols: [P.mid, P.deep, P.ink], life: DUR - T_FLASH + 1.4, hot: 0.3 }) },
    { t: T_FLASH + 0.04, d: 1.1, pass: 'split', tag: 'dust', fn: (g, lt, C) => g.dust({ x: C.x, y: C.y, lt, n: 12, seed: C.seed + 10, r0: [0.5, 1.2], r1: [2.5, 5.5], life: [0.6, 1.0], size: [2, 5], cols: SMOKE, alpha: 0.6, rise: 1.4, split: true }) },
    { t: T_FLASH + 0.06, d: 0.6, pass: 'ground', tag: 'waves', fn: (g, lt, C) => g.wave({ x: C.x, y: C.y, lt, dur: 0.52, r0: 0.4, r1: 8, w0: 2, w1: 1, ease: 'out3', cols: [P.pink, P.pinkLo] }) },
    { t: T_FLASH, d: 0.7, pass: 'split', tag: 'sparks', fn: (g, lt, C) => g.parts({ x: C.x, y: C.y, z: [1.4, 3.4], lt, n: 18, seed: C.seed + 11, shape: 'streak', speed: [6, 14], up: [1, 5], grav: 10, drag: 3, life: [0.2, 0.4], len: 0.04, size: [1, 1], cols: [P.core, P.mid, P.deep], core: P.core, split: true }) },
    // -- after: a thin lime dashed ring under him and a soft magenta pool (the Awakening's ground light)
    { t: T_FLASH + 0.1, d: DUR - T_FLASH + 1.6, pass: 'ground', tag: 'ground', fn: (g, lt, C) => g.pool({ x: C.x, y: C.y, r: 2.2, col: P.pinkLo, alpha: 0.3 * (1 - sat((lt - 1.0) / 1.4)), dither: true }) },
    { t: T_FLASH + 0.2, d: DUR - T_FLASH + 1.6, pass: 'ground', tag: 'ground', fn: (g, lt, C) => g.ring({ x: C.x, y: C.y, r: 1.1, w: 1, col: P.mid, alpha: 0.6 * (1 - sat((lt - 1.0) / 1.4)), kind: 'dash', n: 16, frac: 0.55, rot: -lt * 0.7 }) },
  ],
  sounds: {
    'live.tatlis.low': (s) => { s.osc('sawtooth', 38, 46, 1.6, { gain: 0.05, lp: 220, attack: 0.4 }); s.noise(1.5, { type: 'lowpass', f0: 260, gain: 0.06, attack: 0.5 }); return 1.6; },
    'live.tatlis.gather': (s) => { s.osc('sawtooth', 110, 220, 1.3, { gain: 0.025, lp: 900, attack: 0.6 }); s.noise(1.2, { type: 'bandpass', f0: 500, f1: 1400, q: 1.4, gain: 0.04, attack: 0.6 }); return 1.3; },
    'live.tatlis.flash': (s) => { s.osc('sine', 70, 24, 0.7, { gain: 0.4 }); s.noise(0.3, { type: 'lowpass', f0: 600, gain: 0.22, attack: 0.002 }); return 0.72; },
    'live.tatlis.title': (s) => { s.bell(330, 0.45, { gain: 0.03, index: 2.2 }); s.osc('sine', 55, 27, 0.45, { gain: 0.2 }); return 0.5; },
  },
};

const it = (t, d, pass, fn, tag) => ({ t, d, pass, fn, tag });
const wave = (t, dur, o) => it(t, dur, 'ground', (g, lt, C, b) => g.wave({ x: b.x, y: b.y, lt, dur, seed: b.seed + (o.sd || 0), ...o }), 'waves');
const parts = (t, d, o) => it(t, d, 'split', (g, lt, C, b) => g.parts({ x: b.x, y: b.y, lt, split: true, ...o, seed: b.seed + (o.sd || 0), z: Array.isArray(o.z) ? [o.z[0] + b.z, o.z[1] + b.z] : (o.z ?? 0) + b.z }), 'sparks');
const glint = (t, dur, o) => it(t, dur, 'front', (g, lt, C, b) => g.glint({ x: b.x, y: b.y, z: b.z + (o.z ?? 3.6), lt, dur, r: o.r ?? 5, col: o.col, glow: o.glow }), 'light');
function kit(P2) {
  return {
    stage: { dark: 0.3, pool: 50, rim: 0.5, rimCol: P2.mid, floor: 0.2, floorCol: '#D0203A' },
    trail: { col: P2.mid, tint: 0.5, life: 0.18, alpha: 0.5 },
    fx: [],
    start: () => [wave(0, 0.3, { r0: 0.3, r1: 2.4, w0: 2, w1: 1, cols: [P2.core, P2.mid] })],
    step: () => [parts(0, 0.3, { n: 4, z: [0.4, 2.4], shape: 'dot', r: [0.2, 0.7], speed: [1, 2], up: [0.4, 1.2], drag: 2, life: [0.2, 0.35], cols: [P2.mid, '#2A1048'] })],
    hit: () => [wave(0, 0.26, { r0: 0.3, r1: 2.6, w0: 2, w1: 1, cols: [P2.core, P2.mid] }), glint(0, 0.16, { col: P2.core, glow: P2.mid, r: 4 })],
    finish: () => [
      wave(0, 0.42, { r0: 0.4, r1: 5, w0: 2, w1: 1, cols: [P2.core, P2.hot, P2.mid], glow: P2.mid }),
      wave(0.05, 0.5, { r0: 0.3, r1: 4, w0: 2, w1: 1, cols: ['#D0203A', '#5A0F24'] }),
      parts(0, 0.7, { n: 14, z: [0.6, 3], shape: 'streak', speed: [4, 10], up: [1, 5], drag: 3, grav: 10, life: [0.25, 0.45], len: 0.04, size: [1, 1], cols: [P2.core, P2.mid, '#2A1048'] }),
      glint(0, 0.2, { col: P2.core, glow: P2.mid, r: 6, z: 3 }),
    ],
  };
}

let done = false;
export function registerLive(anime) {
  if (done) return script;
  done = true;
  registerLiveScript(script, [AWAKEN.cine]);
  try { anime?.live?.addScript?.(script); } catch (e) { anime?.layer?.report?.(e, 'tatlis live sfx'); }
  registerUlt('tatlis', kit);
  return script;
}
export default script;
