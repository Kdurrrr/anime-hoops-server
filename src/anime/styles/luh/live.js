// LUH's Awakening with the real player (live/index.js plays it on the athlete himself). The footage (PiRnDiC3G_U
// 3:41-4:02, ~20 s in B:Z): darkness, his back in rim light, a car's red tail lights, the ball dropping through the
// dark and caught in a burst, a silver jagged ring, lime sparks, him in front of the car in a lime glow.
// (q14) The idea: A DROP, NOT A CHARGE. The skeleton is a piece of music: a groove (four kicks he moves to), a riser
// (he throws the ball straight up into the dark, arms wide, a spectrum analyser on the floor behind him climbing),
// THE GAP (everything cuts out: black, silence, only his rim light and the ball falling), and THE DROP on the catch -
// the climax device is the bass made visible: one oscilloscope trace across the whole frame through his chest ringing
// out, a square pressure pulse on the floor, the analyser slammed to the top, the car squatting on its springs, a
// silver jagged ring at the ball. Then the groove comes back, half as loud. No flat impact frame, no radial lines, no
// letterbox; the camera bounces ON the beat. No face, no creature, no lettering of a song or an artist.
// The six phases (3.0 s = awakening.hold):
//   ESTABLISHMENT 0 - 0.5    wide on him and the defender (z 0.74), the club lights cut on the first tail-light pop
//   ANTICIPATION  0.5 - 1.4  the groove: four kicks (0.5 0.8 1.1 1.4); on each he nods, dips and swings the hips, the
//                            ball hits the floor on 1 and 3; a square bass pulse from his feet and the car; the camera
//                            bumps down on every kick and creeps in
//   ESCALATION    1.4 - 1.85 the riser: the ball goes straight up into the dark, arms wide, chin up; the analyser behind
//                            him climbs; the camera tilts up and pulls back
//   (GAP)         1.85 - 2.05 the cut: black, silence, his rim light, the ball falling
//   CLIMAX        2.05       the catch = the drop: the scope trace, the square pulse, the analyser slammed, the silver
//                            ring, the car squats; one heavy low kick of the camera
//   AFTERMATH     2.1 - 2.6  the groove back at half: two softer kicks, he nods in front of the car, red flecks drift,
//                            the title
//   RETURN        2.6 - 3.0  light, camera and body home
import { sat } from '../../live/kit.js';
import { LP as P, spectrum, scope, thump, car } from './bass.js';

const K = [0.5, 0.8, 1.1, 1.4], T_UP = 1.45, T_GAP = 1.85, T_DROP = 2.05, K2 = [2.35, 2.65], T_TITLE = 2.15, T_END = 3.0;
const CARY = -6.5;                                   // the car: 6.5 ft behind him (up the screen)
const beatEnv = (T) => { let e = 0; for (const t of [...K, T_DROP, ...K2]) { const d = T - t; if (d >= 0 && d < 0.3) e = Math.max(e, (1 - d / 0.3) * (t === T_DROP ? 1.4 : t > T_DROP ? 0.55 : 1)); } return e; };
const J = {};
const jnt = (C, n) => (C.joint ? C.joint(n, J) : { x: C.x, y: C.y, z: 4 });
const groove = (v0, v1) => [...K.flatMap((t) => [[t - 0.12, v0, 'io'], [t, v1, 'snap']]), [T_UP - 0.02, v0, 'io']];

export default {
  id: 'luh', name: 'luh.awaken', dur: T_END, tail: 1.6, pal: { ...P, mid: P.purple, hot: P.violet, deep: '#2a1640', dark: '#06040a' },
  title: { t: T_TITLE, d: 0.75, text: 'LUH', scale: 2, y: 0.16, pal: ['#ffffff', P.lime], bar: P.black },
  body: {
    face: [[0, 0.15], [0.5, 0.25], [T_UP, 0.05, 'io'], [T_DROP, 0.2, 'snap'], [T_END, 0.1, 'io']],
    // the groove: a dip and a nod on each kick, hips swinging; the riser: tall and open; the drop: down hard on the catch
    crouch: [[0, 0.15], ...groove(0.15, 0.42), [T_GAP, 0.05, 'out3'], [T_DROP - 0.02, 0.1], [T_DROP + 0.04, 0.75, 'snap'], [2.3, 0.35, 'out3'], [K2[0], 0.42, 'snap'], [2.5, 0.25, 'io'], [K2[1], 0.35, 'snap'], [T_END, 0.12, 'io']],
    nod: [[0, 0.05], ...groove(0.0, 0.5), [T_GAP, -0.55, 'io'], [T_DROP, -0.45], [T_DROP + 0.04, 0.55, 'snap'], [2.3, 0.15, 'out3'], [K2[0], 0.45, 'snap'], [2.5, 0.05, 'io'], [K2[1], 0.35, 'snap'], [T_END, 0, 'io']],
    hip: [[0, 0], ...K.map((t, i) => [t, i % 2 ? -0.3 : 0.3, 'snap']), [T_UP, 0, 'io'], [T_DROP + 0.04, 0.35, 'snap'], [K2[0], -0.25, 'snap'], [K2[1], 0.2, 'snap'], [T_END, 0, 'io']], hipLag: 0.08, hipFollow: 0.8,
    lf: [[0, 0.05], [T_UP, -0.15, 'io'], [T_GAP, -0.25], [T_DROP + 0.04, 0.45, 'snap'], [2.4, 0.15, 'out3'], [T_END, 0.05, 'io']],
    wide: [[0, 0.35], [K[0], 0.5, 'io'], [T_UP, 0.45], [T_DROP + 0.04, 0.95, 'snap'], [2.5, 0.6, 'out3'], [T_END, 0.35, 'io']],
    // the ball: bounced low on kicks 1 and 3, thrown straight up on the riser, falling through the gap, caught on the drop
    ball: [[0, [0.5, 0.6, 2.0, 1]], [K[0] - 0.14, [0.5, 0.6, 2.0, 1]], [K[0], [0.55, 0.6, 0.35, 1], 'in'], [K[0] + 0.15, [0.5, 0.6, 1.9, 1], 'out'],
      [K[2] - 0.14, [0.5, 0.6, 2.0, 1]], [K[2], [0.55, 0.6, 0.35, 1], 'in'], [K[2] + 0.15, [0.5, 0.6, 1.9, 1], 'out'], [T_UP - 0.04, [0.4, 0.5, 1.2, 1], 'io'],
      [T_UP + 0.02, [0.3, 0.4, 4.2, 0.2], 'out'], [1.7, [0.3, 0.3, 15, 0], 'out3'], [T_GAP, [0.3, 0.3, 15, 0]], [T_DROP, [0.45, 0.45, 2.6, 1], 'in3'],
      [T_DROP + 0.06, [0.5, 0.6, 1.4, 1], 'snap'], [2.5, [0.5, 0.6, 1.9, 1], 'io'], [T_END, [0.5, 0.6, 2.0, 1], 'io']],
    ballOn: [[0, 1]],
    ballRot: [[0, 0], [T_UP, 1], [T_DROP, 12, 'lin'], [T_END, 13, 'out3']],
    hS: [[0, [0.4, 0.5, -1.5]], [T_UP - 0.04, [0.35, 0.45, -1.3], 'io'], [T_UP + 0.04, [0.2, 0.4, 1.6], 'snap'], [1.7, [0.0, 1.5, 0.9], 'out3'], [T_GAP, [0.05, 1.4, 0.7]], [T_DROP - 0.04, [0.35, 0.5, 1.2], 'io'], [T_DROP + 0.06, [0.5, 0.6, -0.7], 'snap'], [2.5, [0.45, 0.55, -1.2], 'out3'], [T_END, [0.4, 0.5, -1.5], 'io']],
    hW: [[0, [0.25, 0.45, -1.8]], ...K.map((t, i) => [t, i % 2 ? [0.3, 0.6, -1.4] : [0.2, 0.45, -1.9], 'snap']), [T_UP + 0.04, [0.1, 0.9, 0.4], 'snap'], [1.7, [0.0, 1.6, 0.8], 'out3'], [T_GAP, [0.05, 1.5, 0.6]], [T_DROP + 0.04, [0.25, 0.9, -2.1], 'snap'], [2.5, [0.25, 0.6, -1.8], 'out3'], [T_END, [0.25, 0.45, -1.8], 'io']],
    pS: [[0, 1]], pW: [[0, 1]],
    hair: [[0, 1], [T_DROP, 1.6], [T_END, 1]],
  },
  lens: {
    follow: 0.6,
    z: [[0, 1], [0.32, 0.74, 'crit'], [K[0], 0.76], [K[3], 1.35, 'push'], [T_UP, 1.38], [T_GAP, 1.12, 'io'], [T_DROP - 0.02, 1.5, 'push'], [T_DROP, 1.4, 'snap'], [2.55, 1.25, 'crit'], [2.95, 1, 'io']],
    target: [[0, 'hero'], [0.32, 'pair:defender', 'crit'], [K[0], 'pair:defender'], [0.85, 'hero', 'crit'], [2.45, 'hero'], [2.6, 'pair:defender', 'crit'], [2.78, 'pair:defender'], [2.95, 'hero', 'io']],
    roll: [[0, 0], [T_UP, 0], [T_GAP, 1.4, 'io'], [T_DROP, -0.6, 'snap'], [2.5, 0, 'out3']],
    fz: [[0, 2.8], [T_UP, 3.2], [1.75, 6.5, 'io'], [T_GAP, 6.8], [T_DROP, 3.2, 'in3'], [T_END, 2.8, 'io']],
  },
  // the camera bounces ON the beat (a down kick per kick), and one heavy low kick on the drop
  kick: [...K.map((t, i) => ({ t, amp: 1.6 + i * 0.5, dir: 'down', f: 7, damp: 0.6 })), { t: T_DROP, amp: 10, dir: 'down', f: 5.5, damp: 0.45, roll: 0.8 }, ...K2.map((t) => ({ t, amp: 1.4, dir: 'down', f: 7, damp: 0.6 }))],
  stage: {
    col: '#06040a',
    dark: [[0, 0], [0.12, 0.45, 'hold'], [K[0], 0.72, 'io'], [K[3], 0.84], [T_GAP - 0.01, 0.86], [T_GAP, 0.97, 'hold'], [T_DROP, 0.55, 'hold'], [2.25, 0.72, 'out3'], [2.65, 0.62], [2.95, 0, 'io']],
    pool: [[0, 66], [K[0], 44, 'io'], [T_UP, 34], [T_GAP, 18, 'hold'], [T_DROP, 70, 'hold'], [2.3, 48, 'out3'], [T_END, 80]],
    rimCol: P.lime, rim: [[0, 0], [0.12, 0.4, 'hold'], [K[0], 0.7], [T_GAP, 1, 'hold'], [T_DROP, 0.8], [2.7, 0.5], [2.95, 0]],
    floorCol: P.purple, floor: [[0, 0], [K[0], 0.3], [T_GAP, 0, 'hold'], [T_DROP, 1, 'hold'], [2.4, 0.5, 'out3'], [T_END, 0]],
    floorR: [[0, 1.5], [T_DROP, 1.5], [T_DROP + 0.12, 7, 'out3'], [T_END, 5]],
    vignCol: '#030206', vign: [[0, 0], [0.12, 0.5, 'hold'], [T_GAP, 0.8, 'hold'], [T_DROP, 0.55, 'hold'], [2.7, 0.55], [2.95, 0]],
  },
  aura: {
    k: [[0, 0], [K[0], 0.15], [T_UP, 0.25], [T_GAP, 0, 'hold'], [T_DROP, 1.15, 'hold'], [2.4, 0.6], [T_END, 0, 'out']],
    h: 12, amp: 0.8, speed: 1.6, side: 2, w: 2, alpha: 0.75, cols: [P.core, P.lime, P.violet, P.purple, P.black],
  },
  cues: [
    { t: 0.12, sfx: 'live.luh.lights', v: 0.9 },
    ...K.map((t, i) => ({ t, sfx: 'live.luh.kick', v: 0.75 + i * 0.06 })),
    ...K.map((t) => ({ t: t + 0.15, sfx: 'live.luh.hat', v: 0.5 })),
    { t: K[1] + 0.15, sfx: 'live.luh.snare', v: 0.6 }, { t: K[3] + 0.15, sfx: 'live.luh.snare', v: 0.6 },
    { t: T_UP, sfx: 'live.luh.riser', v: 0.85 },
    { t: T_DROP, sfx: 'live.luh.drop', v: 1 },
    ...K2.map((t) => ({ t, sfx: 'live.luh.kick', v: 0.45 })),
    { t: T_DROP + 0.02, ghost: { col: P.lime, tint: 0.8, life: 0.3, alpha: 0.5, add: true, vy: -2 }, at: T_DROP + 0.02 },
  ],
  fx: [
    // -- the car behind him in the dark: on with the first pop, squatting on every kick and hard on the drop
    { t: 0.12, d: T_END - 0.12, pass: 'back', tag: 'props', fn: (g, lt, C) => { const T = 0.12 + lt, k = (lt < 0.03 ? 0.5 : 1) * (1 - sat((T - 2.7) / 0.28)); car(g, C.x, C.y + CARY, k, beatEnv(T) * 0.12); } },
    // -- the groove: a square bass pulse from his feet and a smaller one from the car on every kick
    ...K.map((t, i) => ({ t, d: 0.42, pass: 'ground', tag: 'waves', fn: (g, lt, C) => { thump(g, { x: C.x, y: C.y, lt, dur: 0.4, r0: 0.5, r1: 2.6 + i * 0.5, w: 4, col: P.purple }); thump(g, { x: C.x, y: C.y + CARY, lt, dur: 0.35, r0: 1.2, r1: 3.4, w: 2, col: P.violet, alpha: 0.6 }); } })),
    ...K2.map((t) => ({ t, d: 0.4, pass: 'ground', tag: 'waves', fn: (g, lt, C) => thump(g, { x: C.x, y: C.y, lt, dur: 0.38, r0: 0.5, r1: 2.2, w: 3, col: P.purple, alpha: 0.7 }) })),
    // a small floor waveform between the car and him, kicked on each beat
    { t: 0.5, d: 1.35, pass: 'ground', tag: 'waves', fn: (g, lt, C) => { const T = 0.5 + lt, e = beatEnv(T), a = sat(lt / 0.2) * (1 - sat((T - 1.7) / 0.15)); g.waveform({ x: C.x, y: C.y + CARY * 0.5, len: 60, amp: 1 + 5 * e + 3 * sat((T - T_UP) / 0.4), cyc: 3 + 4 * sat((T - T_UP) / 0.4), ph: T * 9, ang: Math.PI / 2, w: 1, col: P.lime, alpha: a * (0.5 + 0.5 * e) }); } },
    // -- the analyser on the floor behind him: idle on the groove, climbing on the riser, gone in the gap, slammed on
    // the drop, then breathing on the half-time kicks
    { t: K[0] - 0.05, d: T_END - K[0], pass: 'back', tag: 'sparks', fn: (g, lt, C) => {
      const T = K[0] - 0.05 + lt, gap = T >= T_GAP && T < T_DROP;
      if (gap) return;
      const rise = sat((T - T_UP) / (T_GAP - T_UP)), k = T < T_DROP ? 0.35 + 0.65 * rise * rise : (1 - sat((T - 2.8) / 0.2)) * (T < 2.2 ? 1.0 : 0.5);
      spectrum(g, { x0: C.x - 7.5, x1: C.x + 7.5, y: C.y - 2.2, n: 22, lt: T, k, beat: T < T_DROP ? Math.max(beatEnv(T), rise) : beatEnv(T), seed: C.seed });
    } },
    // -- the gap: only the ball, a thin lime line under it as it falls
    { t: T_GAP, d: T_DROP - T_GAP, pass: 'front', tag: 'light', fn: (g, lt, C) => { const b = jnt(C, 'ball'); g.beam({ x: b.x, y: b.y, z0: b.z + 0.6, z1: b.z + 3.5, w: 1, cols: [P.core, P.lime], alpha: 0.6 }); } },
    // -- THE DROP (2.05): the scope trace across the frame through his chest, ringing out
    { t: T_DROP, d: 0.75, pass: 'front', tag: 'waves', fn: (g, lt, C) => { const ch = jnt(C, 'chest'), e = Math.exp(-lt * 5.5); scope(g, { x: C.hx, y: C.hy, z: ch.z, half: 18, amp: 3 + 22 * e, cyc: 7 + lt * 10, ph: lt * 48, alpha: 1 - sat((lt - 0.5) / 0.25) }); } },
    { t: T_DROP, d: 0.6, pass: 'ground', tag: 'waves', fn: (g, lt, C) => { thump(g, { x: C.x, y: C.y, lt, dur: 0.5, r0: 0.6, r1: 9, w: 7, col: P.purple }); thump(g, { x: C.x, y: C.y, lt: lt - 0.07, dur: 0.45, r0: 0.4, r1: 5.5, w: 3, col: P.lime, edge: P.core }); } },
    // the silver jagged ring at the ball (the footage's 3:48), lime sparks and black chips off the catch
    { t: T_DROP, d: 0.3, pass: 'front', tag: 'waves', fn: (g, lt, C) => { const b = jnt(C, 'ball'), u = sat(lt / 0.28); g.ring({ x: b.x, y: b.y, z: b.z, sq: 1, r: 0.6 + u * 2.6, w: u < 0.3 ? 2 : 1, col: u < 0.4 ? P.core : P.silver, alpha: 1 - u, kind: 'jagged', jag: 0.35, n: 14, seed: C.seed }); } },
    { t: T_DROP, d: 0.7, pass: 'split', tag: 'sparks', fn: (g, lt, C) => { const b = jnt(C, 'ball'); g.parts({ x: b.x, y: b.y, z: b.z, lt, n: 18, seed: C.seed + 6, shape: 'px', speed: [5, 12], up: [2, 7], grav: 18, drag: 2, life: [0.3, 0.6], size: [1, 2], cols: [P.core, P.lime, P.lime, P.violet], split: true }); g.parts({ x: C.x, y: C.y, z: 0.2, lt, n: 10, seed: C.seed + 7, shape: 'shard', speed: [4, 9], up: [2, 5], grav: 20, drag: 1.4, life: [0.4, 0.7], size: [1, 2], spin: 10, cols: [P.black, P.purple], split: true }); } },
    { t: T_DROP, d: 1.0, pass: 'split', tag: 'dust', fn: (g, lt, C) => g.dust({ x: C.x, y: C.y, lt, n: 12, seed: C.seed + 5, r0: [0.6, 1.4], r1: [3.5, 6], life: [0.6, 0.9], size: [2, 4], cols: ['#2a1640', P.black, '#3a2a50'], alpha: 0.45, rise: 0.5, split: true }) },
    // -- AFTERMATH: red flecks drifting up off the car's lights; the lime glow at his feet
    { t: T_DROP + 0.1, d: 0.8, pass: 'back', tag: 'sparks', fn: (g, lt, C) => g.parts({ x: C.x, y: C.y + CARY + 1.2, lt, n: 10, seed: C.seed + 8, shape: 'px', radial: false, r: [0.5, 3], z: [0.8, 1.6], up: [0.6, 1.6], turb: 0.3, life: [0.5, 0.8], loop: 0.6, until: 0.3, cols: [P.red, '#ffd0d0'], alpha: 0.8 }) },
    { t: T_DROP + 0.1, d: 0.8, pass: 'ground', tag: 'ground', fn: (g, lt, C) => g.floorLight ? g.floorLight(C.x, C.y, 2.2, P.lime, 0.25 * (1 - sat((lt - 0.4) / 0.4))) : null },
  ],
  sounds: {
    // the tail lights: a relay click and a sub thump (the club lights cut)
    'live.luh.lights': (s) => { s.noise(0.01, { type: 'highpass', f0: 3000, gain: 0.12, attack: 0.0003 }); s.osc('sine', 50, 40, 0.5, { gain: 0.35, attack: 0.004 }); s.osc('sawtooth', 44, 42, 1.4, { gain: 0.03, lp: 200, attack: 0.3, at: 0.1 }); return 1.5; },
    // the kick: an 808-like sub with a long decay and a click
    'live.luh.kick': (s) => { s.osc('sine', 118, 40, 0.34, { gain: 0.6, attack: 0.002 }); s.noise(0.008, { type: 'highpass', f0: 2500, gain: 0.12, attack: 0.0003 }); return 0.36; },
    'live.luh.hat': (s) => { s.noise(0.03, { type: 'highpass', f0: 7000, gain: 0.12, attack: 0.0004 }); s.metal(9200, 0.03, { gain: 0.03 }); return 0.04; },
    'live.luh.snare': (s) => { s.noise(0.12, { type: 'bandpass', f0: 1800, q: 0.9, gain: 0.12, attack: 0.001 }); s.osc('triangle', 220, 180, 0.06, { gain: 0.08 }); return 0.14; },
    // the riser: noise and a saw climbing - cut dead at the gap (0.4 s: silence till the drop)
    'live.luh.riser': (s) => { s.noise(0.4, { type: 'bandpass', f0: 400, f1: 5200, q: 2.2, gain: 0.08, attack: 0.35 }); s.osc('sawtooth', 160, 1300, 0.4, { gain: 0.025, lp: 4000, attack: 0.3 }); return 0.4; },
    // the drop: a huge sub with a growl on it and a metallic resonance (inharmonic bell partials) ringing over it
    'live.luh.drop': (s) => {
      s.noise(0.02, { type: 'highpass', f0: 2000, gain: 0.35, attack: 0.0003 });
      s.osc('sine', 62, 29, 1.3, { gain: 0.9, attack: 0.003 });
      s.osc('sawtooth', 62, 31, 0.9, { gain: 0.07, lp: 320 });
      s.osc('square', 31, 30, 0.7, { gain: 0.04, lp: 160 });
      s.bell(1397, 0.9, { gain: 0.03, index: 2.2, ratio: 2.76, at: 0.01 });
      s.bell(2093, 0.6, { gain: 0.018, index: 1.6, ratio: 3.1, at: 0.02 });
      return 1.35;
    },
  },
};
