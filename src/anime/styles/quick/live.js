// QUICK's Awakening, "LET ME BE SPEED", as a live cinematic with the real player, and his live ultimate overlay
// (Speed). Pure data + draw functions, registered by registerLive(anime) from the Style's install() - the page only
// (registerLiveScript, live.addScript for its sounds, registerUlt): the sim / the room server never import this file.
// Nothing in src/anime/live is edited. Presentation only: no body, ball or score is touched (the run is the pose
// proxy's slide: the real athlete never moves).
//
// The idea (request 11 §12 "Cinematic"): ACCELERATION. The court dims; he lowers into a sprinter's stance, the lead
// foot plants (a puff of dust), rose motes start drifting backward off him as if the air were already moving. Then a
// few steps, each faster than the last - the camera follows - drawing one long pink-white streak in a tight lap, and he
// stops dead back on his spot in a controlled stance: a bright white-pink pressure burst, the title, the court back.
// Reference: observed 36OohJUiGvA (research file §2) for his moves' look; the cutscene's beats are the request's
// (adaptation); the palette is the request's (magenta, rose-red, pale pink, white, burgundy).
import { registerLiveScript } from '../../live/scripts/index.js';
import { registerUlt, BRIEF } from '../../live/ult.js';
import { sat, hsh } from '../../live/kit.js';
import { AWAKEN } from './config.js';

const P = { core: '#FFFFFF', hot: '#FFC6D8', mid: '#E8307A', rose: '#FF5A78', deep: '#6A1030', dark: '#3A0A1C', ink: '#14060C', bright: '#E8307A' };
const DUR = AWAKEN.hold;                                    // 3.2 (= the room's hold)
const T_PLANT = 0.85, T_GO = 1.45, T_STOP = 2.05, T_TITLE = 2.3, T_HOME = 2.85;
// the run (feet, stage: x toward the side he faced, y toward the camera): one tight lap out and back to the spot he
// left (a cubic loop), so the stop lands on his real body (his Style's aura and shadow stay where he really stands)
const L1 = [7.5, -2.2], L2 = [6.5, 3.4];
const path = (u) => { const v = 1 - u, b = 3 * u * v * v, c = 3 * u * u * v; return [b * L1[0] + c * L2[0], b * L1[1] + c * L2[1]]; };
// the steps: accelerating (the run's progress at time T: ease-in)
const runU = (T) => sat((T - T_GO) / (T_STOP - T_GO)) ** 2;
const SLIDE = [[0, [0, 0]], [T_GO, [0, 0]]];
for (let i = 1; i <= 16; i++) { const t = T_GO + (T_STOP - T_GO) * (i / 16), u = (i / 16) ** 2; SLIDE.push([t, path(u)]); }
SLIDE.push([DUR, [0, 0]]);

const script = {
  id: 'quick', name: AWAKEN.cine, dur: DUR, tail: 1.6, pal: P,
  title: { t: T_TITLE, d: 0.75, text: AWAKEN.name, scale: 2, y: 0.8, pal: ['#ffffff', P.mid], bar: P.deep },

  // ---------------------------------------------------------------- the body: the stance, the plant, the run, the stop
  body: {
    face: [[0, 0.1], [0.5, 0.35, 'io'], [T_GO, 0.4], [T_STOP, 0.3, 'io'], [T_STOP + 0.08, 0.1, 'snap'], [DUR, 0.1, 'io']],
    slide: SLIDE,
    crouch: [[0, 0.15], [0.6, 0.7, 'out3'], [T_PLANT, 0.8, 'snap'], [T_GO, 0.75], [T_GO + 0.1, 0.45, 'snap'], [T_STOP - 0.05, 0.4], [T_STOP, 0.9, 'snap'], [2.6, 0.6, 'out3'], [DUR, 0.2, 'io']],
    lf: [[0, 0], [0.6, 0.45, 'out3'], [T_PLANT, 0.55], [T_GO + 0.1, 0.85, 'snap'], [T_STOP - 0.05, 0.9], [T_STOP, -0.2, 'snap'], [2.6, 0.1, 'out3'], [DUR, 0]],
    wide: [[0, 0], [0.6, 0.3, 'out3'], [T_PLANT, 0.5, 'snap'], [T_GO, 0.35], [T_STOP, 0.7, 'snap'], [DUR, 0.2, 'io']],
    nod: [[0, 0.1], [0.6, 0.45, 'io'], [T_GO, 0.5], [T_STOP, -0.1, 'snap'], [DUR, 0.1, 'io']],
    // the strides: a quickening side-to-side drive of the hips and arms (the rhythm reads the run's own clock)
    fn: (Pm, p, T) => {
      const k = sat((T - T_GO) / 0.05) * (1 - sat((T - T_STOP) / 0.04));
      if (k <= 0) return;
      const u = runU(T), ph = (u * 9 + (T - T_GO) * 4) * Math.PI;
      Pm.lr += Math.sin(ph) * 0.18 * k; Pm.twist += Math.sin(ph) * 0.22 * k;
    },
  },

  // ---------------------------------------------------------------- the camera: in on the stance, it follows the run
  lens: {
    follow: 0.85,
    z: [[0, 1], [0.8, 1.5, 'io'], [T_GO, 1.6, 'io'], [T_STOP - 0.1, 1.35, 'io'], [T_STOP, 1.7, 'snap'], [2.6, 1.5, 'out3'], [DUR - 0.08, 1, 'io']],
    ox: [[0, 0]], oy: [[0, 0]],
    roll: [[0, 0], [T_GO, -0.4, 'io'], [T_STOP, 0.8, 'snap'], [2.6, 0, 'out3']],
    fz: [[0, 2.4], [T_PLANT, 2.2], [T_STOP, 2.8], [DUR, 2.6]],
  },
  shake: [{ t: T_STOP, amp: 2.2, f: 16, d: 8 }],

  stage: {
    col: '#0c0408',
    dark: [[0, 0], [0.5, 0.65, 'io'], [T_PLANT, 0.78], [T_STOP, 0.85], [2.7, 0.7], [DUR - 0.06, 0, 'io']],
    pool: [[0, 70], [0.5, 40, 'io'], [T_GO, 36], [T_STOP, 50, 'snap'], [2.9, 60], [DUR - 0.06, 80]],
    bars: [[0, 0], [0.5, 0.1, 'io'], [2.9, 0.1], [DUR - 0.06, 0, 'io']],
    rimCol: P.mid, rim: [[0, 0], [0.5, 0.5], [T_STOP, 1, 'snap'], [2.9, 0.5], [DUR - 0.06, 0]],
    floorCol: P.mid, floor: [[0, 0], [T_GO, 0.15], [T_STOP, 0.5, 'snap'], [2.9, 0.2], [DUR, 0]],
    floorR: [[0, 2.5], [T_STOP, 4, 'snap'], [DUR, 3]],
    vignCol: '#08030a', vign: [[0, 0], [0.5, 0.65], [2.9, 0.65], [DUR - 0.06, 0]],
  },
  aura: {
    // (the aura grows off the athlete where he really stands, not the run's slid pose: out while he is away)
    k: [[0, 0], [T_PLANT, 0.15, 'io'], [T_GO, 0.35], [T_GO + 0.06, 0, 'io'], [T_STOP - 0.02, 0], [T_STOP, 0.9, 'snap'], [2.7, 0.5], [DUR - 0.04, 0, 'io']],
    h: 10, amp: 1.4, speed: 1.6, side: 2, w: 1, alpha: 0.7, cols: [P.core, P.hot, P.rose, P.mid],
  },
  flash: [{ t: T_STOP, d: 0.06, col: '#FFE6F0', a: 0.3 }],
  lines: [{ t: T_STOP, d: 0.26, col: P.mid, n: 18, inner: 0.4, a: 0.7 }],

  cues: [
    { t: 0.0, sfx: 'live.quick.hush', v: 0.8 },
    { t: T_PLANT, sfx: 'live.quick.plant', v: 0.8 },
    ...[0.3, 0.55, 0.72, 0.84, 0.93, 1.0].map((u, i) => ({ t: T_GO + (T_STOP - T_GO) * u, sfx: 'live.quick.step', v: 0.5 + i * 0.07 })),
    { t: T_GO, sfx: 'live.quick.rush', v: 0.7 },
    { t: T_STOP, sfx: 'live.quick.burst', v: 1 },
    { t: T_GO + 0.2, ghost: { col: P.mid, life: 0.3, alpha: 0.5, hold: 0.04 }, at: T_GO + 0.18 },
    { t: T_GO + 0.4, ghost: { col: P.rose, life: 0.3, alpha: 0.5, hold: 0.04 }, at: T_GO + 0.38 },
    { t: T_STOP, ghost: { col: P.hot, life: 0.35, alpha: 0.5, hold: 0.05 }, at: T_STOP - 0.03 },
    { t: T_TITLE, sfx: 'live.quick.title', v: 0.9 },
  ],

  fx: [
    // -- the plant: a puff of dust at the lead foot
    { t: T_PLANT, d: 0.5, pass: 'split', tag: 'debris', fn: (g, lt, C) => g.dust({ x: C.hx + C.m * 0.5, y: C.hy, lt, n: 10, seed: C.seed + 1, r: [0.2, 1], life: [0.3, 0.5], cols: ['#c8b8be', '#9a8a90', '#6a5a60'], split: true }) },
    // -- the air already moving: rose motes drifting backward off him (stance and run)
    { t: T_PLANT, d: T_STOP - T_PLANT + 0.4, pass: 'front', tag: 'sparks', fn: (g, lt, C) => {
      const n = 16, k = sat(lt / 0.2) * (1 - sat((lt - (T_STOP - T_PLANT)) / 0.4));
      for (let i = 0; i < n; i++) {
        const ph = (lt * (1.2 + hsh(C.seed, i) * 1.4) + i / n) % 1;
        const x = C.hx - C.m * (0.4 + ph * (3 + hsh(C.seed, i, 1) * 2)), y = C.hy + (hsh(C.seed, i, 2) - 0.5) * 1.4, z = 0.4 + hsh(C.seed, i, 3) * 4.6;
        g.c.globalAlpha = Math.max(0, (1 - ph) * k); g.c.fillStyle = i % 3 ? P.rose : P.hot;
        g.c.fillRect(Math.round(g.X(x)), Math.round(g.Y(y, z)), ph < 0.3 ? 2 : 1, 1);
      }
      g.c.globalAlpha = 1;
    } },
    // -- the run's streak: one long curved ribbon along his path, white core, fading from the tail
    { t: T_GO, d: T_HOME - T_GO + 0.3, pass: 'front', tag: 'energy', fn: (g, lt, C) => {
      const T = T_GO + lt, head = runU(T), fade = 1 - sat((T - T_STOP - 0.25) / 0.6), N = 40;
      if (head <= 0.01 || fade <= 0) return;
      for (let i = 0; i < N; i++) {
        const u0 = head * (i / N), u1 = head * ((i + 1) / N), a = path(u0), b = path(u1), age = 1 - (i + 1) / N;
        const al = fade * (1 - age * 0.85), z = 1.6;
        g.lineW(C.x + C.m * a[0], C.y + a[1], z, C.x + C.m * b[0], C.y + b[1], z, age > 0.6 ? P.deep : age > 0.3 ? P.mid : P.rose, 3, al * 0.8);
        g.lineW(C.x + C.m * a[0], C.y + a[1], z, C.x + C.m * b[0], C.y + b[1], z, age > 0.5 ? P.hot : P.core, 1, al);
      }
    } },
    // -- the stop: the white-pink pressure burst (one wave, a jagged echo, a spray of chips), a glint
    { t: T_STOP, d: 0.5, pass: 'split', tag: 'waves', fn: (g, lt, C) => g.wave({ x: C.hx, y: C.hy, lt, dur: 0.45, r0: 0.4, r1: 5, w0: 3, w1: 1, ease: 'out3', cols: [P.core, P.hot, P.rose, P.mid], split: true, glow: P.mid, glowA: 0.25 }) },
    { t: T_STOP + 0.05, d: 0.45, pass: 'split', tag: 'waves', fn: (g, lt, C) => g.wave({ x: C.hx, y: C.hy, lt, dur: 0.4, r0: 0.3, r1: 3.4, w0: 1, w1: 1, ease: 'out3', kind: 'jagged', jag: 0.4, cols: [P.hot, P.mid], split: true }) },
    { t: T_STOP, d: 0.7, pass: 'split', tag: 'sparks', fn: (g, lt, C) => g.parts({ x: C.hx, y: C.hy, z: [0.2, 2], lt, n: 22, seed: C.seed + 2, shape: 'shard', r: [0.3, 1], speed: [3, 9], up: [1, 5], drag: 2.4, grav: 8, life: [0.3, 0.6], size: [1, 2], cols: [P.core, P.hot, P.rose, P.mid], core: P.core, split: true }) },
    { t: T_STOP, d: 0.24, pass: 'front', tag: 'light', fn: (g, lt, C) => g.glint({ x: C.hx, y: C.hy, z: 3.4, lt, dur: 0.24, r: 6, col: P.core, glow: P.mid }) },
  ],

  sounds: {
    'live.quick.hush': (s) => { s.noise(1.2, { type: 'bandpass', f0: 400, q: 0.6, gain: 0.03, attack: 0.5 }); return 1.2; },
    'live.quick.plant': (s) => { s.osc('sine', 120, 60, 0.12, { gain: 0.26 }); s.osc('square', 2200, 2500, 0.05, { gain: 0.025, lp: 5000 }); return 0.14; },
    'live.quick.step': (s) => { s.osc('sine', 140, 80, 0.05, { gain: 0.2 }); s.noise(0.02, { type: 'lowpass', f0: 1400, gain: 0.1, attack: 0.0005 }); return 0.06; },
    'live.quick.rush': (s) => { s.noise(0.7, { type: 'bandpass', f0: 400, f1: 3000, q: 0.8, gain: 0.12, attack: 0.4 }); return 0.7; },
    'live.quick.burst': (s) => { s.osc('sine', 90, 40, 0.4, { gain: 0.32 }); s.noise(0.05, { type: 'lowpass', f0: 2400, gain: 0.26, attack: 0.0005 }); s.noise(0.4, { type: 'highpass', f0: 3000, f1: 1500, gain: 0.05, attack: 0.01 }); return 0.45; },
    'live.quick.title': (s) => { s.osc('sine', 82, 41, 0.45, { gain: 0.22 }); s.bell(784, 0.4, { gain: 0.035, at: 0.02, index: 0.8 }); return 0.5; },
  },
};

// ---------------------------------------------------------------- the ultimate overlay (Speed): small helpers
const it = (t, d, pass, fn, tag) => ({ t, d, pass, fn, tag });
const wave = (t, dur, o) => it(t, dur, 'ground', (g, lt, C, b) => g.wave({ x: b.x, y: b.y, lt, dur, seed: b.seed + (o.sd || 0), ...o }), 'waves');
const parts = (t, d, o) => it(t, d, 'split', (g, lt, C, b) => g.parts({ x: b.x, y: b.y, lt, split: true, ...o, seed: b.seed + (o.sd || 0), z: Array.isArray(o.z) ? [o.z[0] + b.z, o.z[1] + b.z] : (o.z ?? 0) + b.z }), 'sparks');
const glint = (t, dur, o) => it(t, dur, 'front', (g, lt, C, b) => g.glint({ x: b.x, y: b.y, z: b.z + (o.z ?? 3.6), lt, dur, r: o.r ?? 5, col: o.col, glow: o.glow }), 'light');
function kit(P2) {
  return {
    stage: { dark: 0.3, pool: 50, rim: 0.5, rimCol: P2.mid, floor: 0.2, floorCol: P2.mid },
    trail: { col: P2.mid, tint: 0.6, life: 0.32, alpha: 0.5 },
    fx: [],
    start: () => [wave(0, 0.4, { r0: 0.4, r1: 3.6, w0: 2, w1: 1, cols: [P2.core, P2.hot, P2.mid] }), glint(0, 0.2, { col: P2.core, glow: P2.mid, r: 5 })],
    step: () => [parts(0, 0.3, { n: 5, z: [0.1, 0.6], shape: 'ember', r: [0.2, 0.6], speed: [1, 3], up: [0.5, 1.5], drag: 2, life: [0.2, 0.35], cols: [P2.core, P2.hot, P2.mid] })],
    hit: () => [wave(0, 0.3, { r0: 0.3, r1: 2.4, w0: 1, w1: 1, cols: [P2.core, P2.mid] })],
    finish: () => [wave(0, 0.4, { r0: 0.4, r1: 3.4, w0: 2, w1: 1, cols: [P2.core, P2.hot, P2.mid], glow: P2.mid })],
  };
}

let done = false;
export function registerLive(anime) {
  if (done) return script;
  done = true;
  registerLiveScript(script, [AWAKEN.cine]);
  try { anime?.live?.addScript?.(script); } catch (e) { anime?.layer?.report?.(e, 'quick live sfx'); }
  registerUlt('quick', kit);
  // Speed is a 20 s state, not a staged move: its overlay is the activation only (the stage never sits on him for 20 s)
  BRIEF.set('quick.speed', 0.9);
  return script;
}
export default script;
