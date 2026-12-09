// POPSTAR's Awakening, "LONG-AWAITED PERFORMANCE", with the real player (live/index.js plays it on the athlete himself).
// The idea: THE SHOW STARTS. Six beats at the one tempo (beat.js: 120 BPM, 0.5 s a beat). Beat 1: the court goes dark
// and one cyan spotlight drops on him. Beat 2: the floor lights up in pink squares on the beat. Beat 3: the guitar is in
// his hands (a pixel prop held by the real player). Beat 4: he strums - pink and cyan rings of sound pulse out on every
// strum. Beat 5: the power chord - a flash, stage light sweeps across from the floor's edges. Beat 6: glitter falls,
// the last pulse, the camera lets go. All music is original synthesis on that grid. Reference: request 13 s.17,
// docs/research/bbz-styles4-popstar.md. No figures, no faces, no crowd drawn: light, rings, a prop.
import { TAU, sat, lerp, EASE } from '../../live/kit.js';
import { BEAT } from './beat.js';

const P = { core: '#ffffff', pink: '#ff4fb4', magenta: '#c0247e', cyan: '#4fe0ff', violet: '#7a4cff', deep: '#2a1250', white: '#fbf6ff', gold: '#ffd35a', pale: '#fff0fb', wood: '#a0522d', dark: '#3a1d0f', bright: '#ff4fb4' };
const B = (n) => n * BEAT;                         // the start of beat n (0-based)
const T_SPOT = B(0), T_FLOOR = B(1), T_GUITAR = B(2), T_STRUM = B(3), T_CHORD = B(4), T_GLITTER = B(5), T_END = B(6);
const HOLD = 'hold';

// the guitar across his body: the body at his strong hip, the neck up across his chest to the off side
export const guitar = (g, C, k, strum = 0) => {
  if (k <= 0.02) return;
  const bx = C.hx + C.m * 0.45, by = C.hy + 0.3, bz = C.hz + 2.9;
  const nx = C.hx - C.m * 1.35, nz = C.hz + 4.7;
  g.lineW(bx, by, bz + 0.2, nx, by, nz, P.dark, 2, k);
  g.lineW(nx, by, nz, nx - C.m * 0.25, by, nz + 0.2, P.dark, 3, k);
  g.poly({ x: bx, y: by, z: bz, r: 0.62, sq: 0.85, n: 8, rot: 0.2, col: P.wood, alpha: k });
  g.poly({ x: bx + C.m * 0.12, y: by, z: bz + 0.05, r: 0.24, sq: 1, n: 6, col: P.pink, alpha: k });
  // the strings catch the light on a strum
  if (strum > 0.05) g.lineW(bx, by, bz + 0.25, nx, by, nz - 0.05, P.core, 1, k * strum);
};

export default {
  id: 'popstar', name: 'popstar.longAwaitedPerformance', dur: T_END, tail: 2.6, pal: P,
  title: { t: T_CHORD + 0.05, d: 0.85, text: 'LONG-AWAITED PERFORMANCE', scale: 2, y: 0.8, pal: [P.white, P.pink], bar: P.deep },

  // ---------------------------------------------------------------- the body: head down, up into the strum, the chord
  body: {
    face: [[0, 0.1], [T_GUITAR, 0.2, 'io'], [T_CHORD - 0.08, 0.3, 'io'], [T_CHORD, -0.1, 'snap'], [T_END, 0]],
    lift: [[0, 0], [T_CHORD - 0.05, 0], [T_CHORD + 0.1, 0.5, 'out3'], [T_CHORD + 0.35, 0, 'in'], [T_END, 0]],
    crouch: [[0, 0.3], [T_FLOOR, 0.35], [T_GUITAR, 0.2, 'io'], [T_STRUM, 0.3, 'io'], [T_CHORD - 0.05, 0.5, 'io'], [T_CHORD + 0.1, 0.1, 'snap'], [T_CHORD + 0.4, 0.55, 'snap'], [T_GLITTER + 0.3, 0.3, 'out3'], [T_END, 0.25]],
    drop: [[0, 0], [T_CHORD + 0.4, 0.12, 'snap'], [T_END - 0.2, 0, 'out3']],
    lf: [[0, 0.2], [T_GUITAR, 0.05, 'io'], [T_STRUM, 0.2, 'io'], [T_CHORD, -0.2, 'snap'], [T_END, 0.05, 'io']],
    twist: [[0, 0], [T_GUITAR, 0.25, 'io'], [T_STRUM, 0.15], [T_STRUM + 0.25, 0.3], [T_CHORD, -0.2, 'snap'], [T_END, 0, 'io']],
    nod: [[0, 0.4], [T_FLOOR, 0.35], [T_GUITAR, 0.1, 'io'], [T_STRUM, 0.25, 'snap'], [T_STRUM + 0.25, 0.1], [T_CHORD, -0.3, 'snap'], [T_END, 0, 'io']],
    wide: [[0, 0.3], [T_GUITAR, 0.5, 'io'], [T_CHORD, 0.8, 'snap'], [T_END - 0.3, 0.55, 'out3'], [T_END, 0.5]],
    jit: [[0.2, 0], [T_CHORD - 0.02, 0.01], [T_CHORD, 0.06, HOLD], [T_CHORD + 0.1, 0.03], [T_GLITTER, 0.005], [T_END, 0]],
    // the strong hand: down at the side, to the strings, strumming on the beats, up high on the chord
    hS: [[0, [0.2, 0.35, -1.6]], [T_GUITAR, [0.5, 0.3, -0.9], 'io'], [T_STRUM, [0.55, 0.35, -0.5], 'io'], [T_STRUM + 0.12, [0.6, 0.3, -1.0], 'snap'], [T_STRUM + 0.25, [0.55, 0.35, -0.5], 'io'], [T_STRUM + 0.37, [0.6, 0.3, -1.0], 'snap'], [T_CHORD - 0.05, [0.4, 0.5, 0.4], 'io'], [T_CHORD, [0.3, 0.4, 1.5], 'snap'], [T_GLITTER + 0.3, [0.3, 0.45, 1.4]], [T_END, [0.5, 0.35, -0.7], 'io']],
    // the off hand: on the neck from the guitar on
    hW: [[0, [0.2, 0.35, -1.6]], [T_GUITAR, [0.65, 0.9, 0.2], 'io'], [T_END, [0.65, 0.9, 0.2]]],
    pS: [[0, 1], [T_END, 1]], pW: [[0, 1], [T_END, 1]],
    fS: [[0, [0.05, 0.5, 0]], [T_GUITAR, [0.1, 0.8, 0], 'io'], [T_CHORD, [0.25, 0.95, 0], 'snap'], [T_END, [0.1, 0.85, 0], 'io']],
    fW: [[0, [-0.05, 0.5, 0]], [T_GUITAR, [-0.1, 0.8, 0], 'io'], [T_CHORD, [-0.2, 0.95, 0], 'snap'], [T_END, [-0.1, 0.85, 0], 'io']],
    fSon: [[0, 0], [0.3, 1], [T_END - 0.2, 1], [T_END, 0]], fWon: [[0, 0], [0.3, 1], [T_END - 0.2, 1], [T_END, 0]],
  },

  // ---------------------------------------------------------------- the camera: pushes in on the beats
  lens: {
    follow: 0.65, followZ: 0.35,
    z: [[0, 1], [T_SPOT + 0.05, 1.35, 'snap'], [T_FLOOR, 1.35], [T_FLOOR + 0.05, 1.5, 'snap'], [T_GUITAR, 1.5], [T_GUITAR + 0.05, 1.7, 'snap'], [T_STRUM, 1.75], [T_CHORD - 0.02, 1.95, 'io'], [T_CHORD + 0.04, 1.5, 'snap'], [T_GLITTER + 0.3, 1.35, 'out3'], [T_END - 0.02, 1, 'io']],
    ox: [[0, 0], [T_GUITAR, 0.03, 'io'], [T_END, 0]],
    oy: [[0, 0], [T_SPOT + 0.1, -0.04, 'out3'], [T_CHORD + 0.04, 0.06, 'snap'], [T_END, 0]],
    roll: [[0, 0], [T_GUITAR, 0.3, 'io'], [T_STRUM, -0.3, 'io'], [T_CHORD, 0.8, 'snap'], [T_CHORD + 0.3, -0.4, 'snap'], [T_GLITTER + 0.4, 0, 'out3']],
    fz: [[0, 3.2], [T_CHORD, 3.6, 'snap'], [T_END, 3.1]],
  },
  shake: [
    { t: T_FLOOR, amp: 0.6, f: 16, d: 14 }, { t: T_GUITAR, amp: 0.6, f: 16, d: 14 }, { t: T_STRUM, amp: 0.8, f: 16, d: 14 },
    { t: T_CHORD + 0.02, amp: 5, f: 13, d: 7, f2: 26, roll: 0.7 }, { t: T_GLITTER, amp: 1.2, f: 16, d: 10 },
  ],

  // ---------------------------------------------------------------- light: a dark stage, one spotlight
  stage: {
    col: '#0b0618',
    dark: [[0, 0], [0.12, 0.85, 'out3'], [T_CHORD, 0.85, HOLD], [T_CHORD + 0.05, 0.55, 'snap'], [T_GLITTER, 0.75, 'io'], [T_END - 0.2, 0.45], [T_END - 0.02, 0, 'io']],
    pool: [[0, 60], [0.1, 22, 'snap'], [T_STRUM, 26, 'io'], [T_CHORD, 48, HOLD], [T_GLITTER, 40], [T_END - 0.02, 80]],
    bars: [[0, 0], [0.2, 0.1, 'out5'], [T_END - 0.2, 0.1], [T_END - 0.02, 0, 'io']],
    rimCol: P.cyan, rim: [[0, 0], [0.1, 1, 'snap'], [T_CHORD, 1, HOLD], [T_END - 0.3, 0.5], [T_END - 0.02, 0]],
    floorCol: P.pink, floor: [[0, 0], [T_FLOOR, 0.4, 'snap'], [T_CHORD, 0.7, HOLD], [T_CHORD + 0.02, 1, 'snap'], [T_END - 0.4, 0.4], [T_END - 0.02, 0]],
    floorR: [[0, 1.5], [T_FLOOR, 3, 'io'], [T_CHORD, 4, HOLD], [T_CHORD + 0.02, 8, 'snap'], [T_END, 6]],
    vignCol: '#05020c', vign: [[0, 0], [0.2, 0.75], [T_END - 0.2, 0.75], [T_END - 0.02, 0]],
  },
  aura: {
    k: [[T_GUITAR, 0], [T_STRUM, 0.5, 'in'], [T_CHORD, 1.15, 'snap'], [T_GLITTER + 0.3, 0.75, 'out'], [T_END - 0.04, 0, 'io']],
    h: 16, amp: 1.3, speed: 2.0, side: 3, w: 2, alpha: 0.75, cols: [P.core, P.pale, P.pink, P.cyan, P.violet, P.deep],
  },
  flash: [{ t: T_SPOT, d: 0.03, col: '#e8fbff', a: 0.2 }, { t: T_CHORD, d: 0.05, col: '#fff0fb', a: 0.6 }],
  impact: [{ t: T_CHORD + 0.04, d: 0.1, n: 24, frames: [{ bg: P.pink, sil: P.deep, lines: P.cyan }, { bg: P.deep, sil: P.pink, lines: P.gold }] }],
  lines: [{ t: T_CHORD + 0.14, d: 0.32, col: P.pale, n: 26, inner: 0.45, a: 0.5 }],

  cues: [
    { t: 0, sfx: 'live.popstar.track', v: 1 },
    { t: T_SPOT, sfx: 'live.popstar.spot', v: 0.9 },
    { t: T_CHORD, sfx: 'live.popstar.chord', v: 1 },
    { t: T_GLITTER, sfx: 'live.popstar.crowd', v: 0.8 },
    { t: T_CHORD + 0.05, ghost: { col: P.pink, tint: 0.6, life: 0.3, alpha: 0.5, add: true }, at: T_STRUM + 0.2 },
  ],

  fx: [
    // -- the spotlight: a cyan cone from above onto him (two edges and a pale pool), from beat 1 to the chord
    { t: T_SPOT, d: T_CHORD + 0.2, pass: 'back', tag: 'light', fn: (g, lt, C) => {
      const k = sat(lt / 0.06) * (1 - sat((lt - T_CHORD) / 0.2)), top = C.hz + 22;
      g.lineW(C.hx - 0.5, C.hy, top, C.hx - 2.6, C.hy, C.hz, P.cyan, 1, 0.5 * k);
      g.lineW(C.hx + 0.5, C.hy, top, C.hx + 2.6, C.hy, C.hz, P.cyan, 1, 0.5 * k);
      g.glow(C.hx, C.hy, C.hz + 4, 26, P.cyan, 0.18 * k, 1.0);
    } },
    { t: T_SPOT, d: T_CHORD, pass: 'ground', tag: 'ground', fn: (g, lt, C) => g.pool({ x: C.x, y: C.y, r: 2.6, col: P.cyan, alpha: 0.3 * sat(lt / 0.06), dither: true }) },
    // -- the floor squares lighting on the beats (beat 2 on): a ring of pink tiles, every other one per beat
    { t: T_FLOOR, d: T_END - T_FLOOR - 0.15, pass: 'ground', tag: 'ground', fn: (g, lt, C) => {
      const n = Math.floor(lt / BEAT), u = (lt / BEAT) - n, k = Math.exp(-3 * u) * (1 - sat((lt - (T_END - T_FLOOR - 0.45)) / 0.3));
      for (let i = 0; i < 12; i++) {
        if ((i + n) % 2) continue;
        const a = (i / 12) * TAU, r = 4.2 + (n % 2) * 1.2;
        g.poly({ x: C.x + Math.cos(a) * r, y: C.y + Math.sin(a) * r * 0.62, z: 0.02, r: 0.7, sq: 0.62, n: 4, rot: TAU / 8, col: i % 3 ? P.pink : P.violet, alpha: 0.75 * k });
      }
    } },
    // -- the guitar in his hands (beat 3 to the end), its strings lit on the strums
    { t: T_GUITAR - 0.05, d: T_END - T_GUITAR + 0.05, pass: 'front', tag: 'props', fn: (g, lt, C) => {
      const at = lt + T_GUITAR - 0.05, k = sat(lt / 0.08) * (1 - sat((at - T_END + 0.12) / 0.12));
      const s = at > T_STRUM ? Math.exp(-6 * (((at - T_STRUM) / (BEAT / 2)) % 1)) : 0;
      guitar(g, C, k, at < T_CHORD + 0.3 ? s : 0);
    } },
    // -- the strums: a pink then cyan ring of sound off the guitar on every half beat of beat 4
    { t: T_STRUM, d: BEAT + 0.4, pass: 'split', tag: 'waves', fn: (g, lt, C) => {
      for (let i = 0; i < 2; i++) { const u = lt - i * (BEAT / 2); if (u < 0 || u > 0.45) continue; g.ring({ x: C.hx + C.m * 0.45, y: C.hy, z: C.hz + 2.9, r: lerp(0.4, 3.2, EASE.out3(u / 0.45)), sq: 1, kind: 'dash', n: 16, frac: 0.6, col: i ? P.cyan : P.pink, w: 1, alpha: 0.9 * (1 - u / 0.45) }); }
    } },
    { t: T_STRUM, d: BEAT, pass: 'split', tag: 'sparks', fn: (g, lt, C) => g.parts({ x: C.hx + C.m * 0.45, y: C.hy, z: C.hz + 3, lt, n: 10, seed: C.seed + 1, loop: BEAT / 2, until: BEAT * 0.6, shape: 'star', speed: [2, 5], up: [1, 3], grav: 4, life: [0.25, 0.4], size: 2, cols: [P.core, P.pink, P.cyan], split: true }) },
    // -- the chord's gather in (the half beat before it)
    { t: T_CHORD - BEAT / 2, d: BEAT / 2, pass: 'split', tag: 'energy', fn: (g, lt, C) => g.wave({ x: C.x, y: C.y, lt, dur: BEAT / 2 - 0.02, r0: 6.5, r1: 0.8, ease: 'in3', w0: 1, w1: 3, cols: [P.violet, P.pink, P.pale], split: true, glow: P.pink }) },
    // -- THE CHORD: a pink-cyan pulse along the floor, a violet dashed one behind
    { t: T_CHORD, d: 0.5, pass: 'split', tag: 'waves', fn: (g, lt, C) => g.wave({ x: C.x, y: C.y, lt, dur: 0.45, r0: 0.6, r1: 12, w0: 4, cols: [P.core, P.pale, P.pink, P.magenta], split: true, glow: P.pink, glowA: 0.45 }) },
    { t: T_CHORD + 0.07, d: 0.55, pass: 'split', tag: 'waves', fn: (g, lt, C) => g.wave({ x: C.x, y: C.y, lt, dur: 0.5, r0: 0.6, r1: 13, w0: 2, cols: [P.cyan, P.violet, P.deep], kind: 'dash', n: 28, frac: 0.5, rot: lt * 1.4, split: true }) },
    { t: T_CHORD, d: 0.5, pass: 'front', tag: 'light', fn: (g, lt, C) => { const k = 1 - sat(lt / 0.5); g.glow(C.x, C.y, 0.5, 56 * (0.5 + 0.5 * k), P.pink, 0.55 * k, 0.8, 4); g.glow(C.x, C.y, 0.4, 18 * k + 3, P.core, k, 0.8); } },
    // -- the stage light sweeps: four beams from the floor's edges swinging across him after the chord
    { t: T_CHORD, d: T_END - T_CHORD, pass: 'back', tag: 'light', fn: (g, lt, C) => {
      const k = sat(lt / 0.1) * (1 - sat((lt - (T_END - T_CHORD - 0.3)) / 0.3));
      for (let i = 0; i < 4; i++) {
        const sx = C.x + (i < 2 ? -9 : 9), sy = C.y + (i % 2 ? 4 : -4), a = Math.sin(lt * 3 + i * 1.3) * 0.6, len = 16;
        const ex = sx + Math.cos((i < 2 ? 0 : Math.PI) + a) * len, ey = sy + Math.sin((i < 2 ? 0 : Math.PI) + a) * len * 0.3;
        g.lineW(sx, sy, 0.2, ex, ey, 9, i % 2 ? P.cyan : P.pink, 2, 0.35 * k);
      }
    } },
    // -- glitter falling on the last beats
    { t: T_GLITTER - 0.2, d: 0.9, pass: 'split', tag: 'sparks', fn: (g, lt, C) => g.parts({ x: C.x, y: C.y, z: [6, 10], lt, n: 26, seed: C.seed + 4, shape: 'card', r: [0.5, 5], speed: [0.5, 2], up: [-1, 0.5], grav: 4, drag: 2, life: [0.6, 0.9], size: 2, spin: 9, cols: [P.gold, P.pink, P.cyan, P.white], split: true }) },
  ],

  sounds: {
    // the track: six beats at 120 BPM - a kick on each beat, a hat on each off-beat, a bass on 1 and 3 of the bar,
    // and a plucked arpeggio from beat 3 (an original line: C - G - A minor - F, one chord a beat)
    'live.popstar.track': (s) => {
      for (let i = 0; i < 6; i++) {
        const t = i * BEAT;
        s.osc('sine', 140, 45, 0.22, { gain: 0.5, at: t, attack: 0.002 });
        s.noise(0.03, { type: 'highpass', f0: 7000, gain: 0.05, at: t + BEAT / 2 });
        if (i % 2 === 0) s.osc('square', 65.4, 65.4, BEAT * 0.9, { gain: 0.05, lp: 400, at: t, attack: 0.01 });
      }
      const chords = [[262, 330, 392], [196, 247, 294], [220, 262, 330], [175, 220, 262]];
      for (let b = 2; b < 6; b++) {
        const ch = chords[(b - 2) % 4];
        for (let j = 0; j < 4; j++) s.osc('sawtooth', ch[j % 3] * (j === 3 ? 2 : 1), ch[j % 3] * (j === 3 ? 2 : 1), 0.18, { gain: 0.035, lp: 2000, at: b * BEAT + j * (BEAT / 4), attack: 0.004 });
      }
      return 6 * BEAT + 0.3;
    },
    // the spotlight: a deep switch thunk and a hum
    'live.popstar.spot': (s) => { s.noise(0.03, { type: 'lowpass', f0: 800, gain: 0.35, attack: 0.001 }); s.osc('sine', 110, 110, 0.6, { gain: 0.04, attack: 0.05 }); return 0.65; },
    // the power chord: a big detuned stack and a blast
    'live.popstar.chord': (s) => {
      s.noise(0.04, { type: 'highpass', f0: 2400, gain: 0.45, attack: 0.0005 });
      s.osc('sine', 90, 30, 0.8, { gain: 0.7, attack: 0.003 });
      for (const f of [131, 196, 262, 392]) { s.osc('sawtooth', f, f, 0.9, { gain: 0.04, lp: 2400, attack: 0.01 }); s.osc('sawtooth', f * 1.006, f * 1.006, 0.9, { gain: 0.03, lp: 2400, attack: 0.01 }); }
      return 1.0;
    },
    // the glitter: a swell of bright noise like a cheer (no voices)
    'live.popstar.crowd': (s) => { s.noise(0.9, { type: 'bandpass', f0: 2200, q: 0.7, gain: 0.06, attack: 0.25 }); s.bell(2093, 0.5, { gain: 0.03, index: 0.8, ratio: 2, at: 0.1 }); return 0.95; },
  },
};
