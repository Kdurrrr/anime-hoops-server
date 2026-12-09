// ALIEN's Awakening, "OUT OF THIS WORLD", with the real player (live/index.js plays it on the athlete himself), and
// the live ultimate kit for POSTER (live/ult.js overlays it on the real move: index.js registers it on the page).
// The idea (request 13 s.11, 0-2900 ms): A VISIT. The court goes dark and a large soft shadow slides across the floor
// to him; a polished UFO prop - layered discs: a dark underside, a brushed silver body, a pale glass dome, rim lights
// turning - glides in and settles over him; green-white light falls on the floor; a narrow beam forms and small
// particles start to float up in it while he looks up; he opens into a long extended posture, the air around him
// bending (jagged rings closing); a bright green-white pulse; the UFO lifts away and he stays, awakened.
// Reference (docs/research/bbz-styles4-alien.md): extraterrestrial green, cyan, silver, white, black. The UFO is an
// object (a prop of light and metal) - no creature, no figure, no face: light, lines and his own body.
import { TAU, sat, lerp, EASE } from '../../live/kit.js';

const P = { core: '#ffffff', white: '#f4fff8', lime: '#b8ffcc', green: '#5cff8a', jade: '#24b866', cyan: '#4ee6f0', ice: '#c8fbff', silver: '#b8c4cc', steel: '#7d8a94', gun: '#3a444c', black: '#06100c', deep: '#0d3a26',
  hot: '#b8ffcc', mid: '#5cff8a', ink: '#040a08', dark: '#08140f', bright: '#5cff8a' };
const T_UFO = 0.4, T_BEAM = 0.9, T_POSE = 1.4, T_PULSE = 1.9, T_AWAY = 2.2, T_END = 2.9;
const HOLD = 'hold';

// where the UFO is (lt = script time): it glides in from up-left and settles over him, bobs, then lifts away right
function ufoAt(T, C) {
  const inK = EASE.out3(sat((T - T_UFO) / 0.5)), outK = EASE.in3(sat((T - T_AWAY) / 0.62));
  const bob = Math.sin(T * 5.2) * 0.18;
  return { x: C.x - 11 * (1 - inK) + 9 * outK, y: C.y - 1.5, z: lerp(25, 12.5, inK) + 14 * outK + bob, k: sat((T - T_UFO + 0.05) / 0.2) * (1 - sat((T - T_END + 0.25) / 0.25)), rot: T * 3.4 };
}
// the prop: layered discs (light and metal - an object, no face)
function drawUfo(g, U) {
  if (U.k <= 0.02) return;
  const { x, y, z, k, rot } = U, R = 3.4;
  g.glow(x, y, z - 0.3, 22, P.green, 0.35 * k, 0.4);                                       // the underside's reflected light
  g.pool({ x, y, z: z - 0.15, r: R * 0.92, sq: 0.3, col: P.black, alpha: k });               // the dark underside
  g.pool({ x, y, z: z - 0.1, r: R * 0.5, sq: 0.3, col: P.deep, alpha: 0.9 * k });            // the underside's emitter ring
  g.pool({ x, y, z: z - 0.08, r: R * 0.28, sq: 0.3, col: P.green, alpha: 0.8 * k });
  g.pool({ x, y, z, r: R, sq: 0.24, col: P.gun, alpha: k });                                  // the rim
  g.pool({ x, y, z: z + 0.18, r: R * 0.96, sq: 0.22, col: P.steel, alpha: k });              // the brushed body
  g.pool({ x, y, z: z + 0.34, r: R * 0.78, sq: 0.22, col: P.silver, alpha: k });
  g.pool({ x: x - 0.4, y, z: z + 0.42, r: R * 0.42, sq: 0.2, col: P.white, alpha: 0.55 * k });  // the soft reflection
  g.pool({ x, y, z: z + 0.72, r: R * 0.36, sq: 0.62, col: P.ice, alpha: 0.75 * k });         // the glass dome
  g.pool({ x: x - 0.25, y, z: z + 0.95, r: R * 0.14, sq: 0.6, col: P.core, alpha: 0.8 * k });
  g.lineW(x - R * 0.95, y, z + 0.05, x + R * 0.95, y, z + 0.05, P.black, 1, 0.8 * k);          // the seam
  // the rotating accents: rim lights running round the edge (the front half bright, the back dim)
  for (let i = 0; i < 10; i++) {
    const a = rot + (i / 10) * TAU, s = Math.sin(a), front = s > 0;
    const px = x + Math.cos(a) * R * 0.98, py = y + s * R * 0.24, on = (i + Math.floor(rot * 2)) % 3 === 0;
    g.poly({ x: px, y: py, z, r: 0.16, n: 4, col: on ? P.core : front ? P.green : P.jade, alpha: (front ? 1 : 0.45) * k });
    if (on && front) g.glow(px, py, z, 4, P.green, 0.5 * k, 1, 2);
  }
}
// the beam: a narrow cone of light from the underside to the floor, lines and a floor ring
function drawBeam(g, U, C, k) {
  if (k <= 0.02) return;
  const z0 = U.z - 0.25;
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * TAU + U.rot * 0.3, s = Math.sin(a);
    if ((g.pass === 'back') !== (s < 0)) continue;
    const r0 = 0.55, r1 = 2.1;
    g.lineW(U.x + Math.cos(a) * r0, U.y + s * r0 * 0.3, z0, C.x + Math.cos(a) * r1, C.y + s * r1 * 0.55, 0, i % 3 === 0 ? P.lime : P.cyan, 1, (i % 3 === 0 ? 0.55 : 0.3) * k);
  }
  if (g.pass !== 'back') g.glow(C.x, C.y, 3, 26, P.green, 0.28 * k, 1.6, 3);
}

export default {
  id: 'alien', name: 'alien.outOfThisWorld', dur: T_END, tail: 2.4, pal: P,
  title: { t: 2.0, d: 0.75, text: 'OUT OF THIS WORLD', scale: 2, y: 0.8, pal: ['#ffffff', P.green], bar: P.deep },

  // ---------------------------------------------------------------- the body: still, looks up, opens wide, the pulse
  body: {
    face: [[0, 0.15], [T_BEAM, 0.1, 'io'], [T_POSE, 0.0, 'io'], [T_END, 0.15, 'io']],
    // a small lift off the floor in the beam (he floats a little), down at the pulse
    lift: [[0, 0], [T_BEAM + 0.1, 0], [T_POSE + 0.2, 0.9, 'out3'], [T_PULSE - 0.05, 1.0, 'io'], [T_PULSE + 0.12, 0, 'in3'], [T_END, 0]],
    crouch: [[0, 0.25], [T_UFO, 0.35, 'io'], [T_BEAM, 0.2, 'io'], [T_POSE, 0.0, 'out3'], [T_PULSE, 0.0], [T_PULSE + 0.12, 0.55, 'snap'], [2.5, 0.2, 'out3'], [T_END, 0.15]],
    lf: [[0, 0], [T_BEAM, -0.15, 'io'], [T_POSE + 0.1, -0.3, 'out3'], [T_PULSE, -0.32], [T_PULSE + 0.12, 0.2, 'snap'], [2.6, 0.02, 'io']],
    // he looks up at it (nod back), then the chin comes down square at the pulse
    nod: [[0, 0.15], [T_UFO + 0.2, -0.3, 'io'], [T_BEAM, -0.55, 'io'], [T_POSE + 0.2, -0.45, 'io'], [T_PULSE, -0.4], [T_PULSE + 0.12, 0.3, 'snap'], [2.6, 0.05, 'out3']],
    wide: [[0, 0.1], [T_BEAM, 0.2, 'io'], [T_POSE + 0.2, 0.65, 'out3'], [T_PULSE, 0.7], [T_PULSE + 0.12, 0.5, 'snap'], [T_END, 0.15, 'io']],
    twist: [[0, 0], [T_BEAM, -0.1, 'io'], [T_POSE + 0.2, 0.05, 'io'], [T_END, 0]],
    jit: [[0, 0], [T_POSE, 0.004], [T_PULSE - 0.05, 0.012], [T_PULSE, 0.04, HOLD], [T_PULSE + 0.14, 0.01], [T_END, 0]],
    // the arms: loose at his sides, lifting a little in the beam, then the long extended posture (out wide and up,
    // his whole wingspan), then down and easy after the pulse
    hS: [[0, [0.15, 0.5, -1.8]], [T_BEAM, [0.2, 0.7, -1.4], 'io'], [T_POSE - 0.1, [0.25, 1.0, -0.6], 'io'], [T_POSE + 0.25, [0.1, 1.7, 1.4], 'out3'], [T_PULSE, [0.1, 1.75, 1.7], 'io'],
      [T_PULSE + 0.12, [0.35, 1.2, -0.4], 'snap'], [2.6, [0.2, 0.6, -1.6], 'io'], [T_END, [0.15, 0.5, -1.8]]],
    hW: [[0, [0.15, 0.5, -1.8]], [T_BEAM, [0.2, 0.7, -1.4], 'io'], [T_POSE - 0.1, [0.25, 1.0, -0.6], 'io'], [T_POSE + 0.25, [0.1, 1.7, 1.4], 'out3'], [T_PULSE, [0.1, 1.75, 1.7], 'io'],
      [T_PULSE + 0.12, [0.35, 1.2, -0.4], 'snap'], [2.6, [0.2, 0.6, -1.6], 'io'], [T_END, [0.15, 0.5, -1.8]]],
    pS: [[0, 3], [T_POSE, 1, HOLD], [T_PULSE + 0.12, 3, HOLD]], pW: [[0, 3], [T_POSE, 1, HOLD], [T_PULSE + 0.12, 3, HOLD]],
    fS: [[0, [0.05, 0.5, 0]], [T_POSE + 0.2, [0.05, 0.45, 0.25], 'out3'], [T_PULSE + 0.12, [0.08, 0.85, 0], 'snap'], [T_END, [0.05, 0.6, 0], 'io']],
    fW: [[0, [-0.05, 0.5, 0]], [T_POSE + 0.2, [-0.05, 0.45, 0.1], 'out3'], [T_PULSE + 0.12, [-0.08, 0.85, 0], 'snap'], [T_END, [-0.05, 0.6, 0], 'io']],
    fSon: [[0, 0], [0.3, 1], [T_END - 0.2, 1], [T_END, 0]], fWon: [[0, 0], [0.3, 1], [T_END - 0.2, 1], [T_END, 0]],
  },

  // ---------------------------------------------------------------- the camera: in on him, up toward the visit, back
  lens: {
    follow: 0.6, followZ: 0.5,
    z: [[0, 1], [0.4, 1.5, 'out3'], [T_BEAM, 1.35, 'io'], [T_POSE, 1.55, 'io'], [T_PULSE - 0.02, 1.7], [T_PULSE + 0.04, 1.45, 'snap'], [2.6, 1.25, 'out3'], [2.88, 1, 'io']],
    ox: [[0, 0], [0.4, -0.03, 'out3'], [T_POSE, 0.02, 'io'], [2.88, 0]],
    oy: [[0, 0], [T_UFO, -0.04, 'io'], [T_BEAM, -0.08, 'io'], [T_POSE, -0.04, 'io'], [T_PULSE + 0.04, 0.05, 'snap'], [2.88, 0]],
    roll: [[0, 0], [T_BEAM, -0.25, 'io'], [T_POSE + 0.2, 0.3, 'io'], [T_PULSE + 0.04, -0.5, 'snap'], [2.6, 0, 'out3']],
    fz: [[0, 3.2], [T_BEAM, 6, 'io'], [T_POSE, 4, 'io'], [T_END, 3.2]],
  },
  shake: [{ t: T_PULSE + 0.02, amp: 4, f: 12, d: 7, f2: 22, roll: 0.5 }],

  // ---------------------------------------------------------------- light: a black-green court, green-white from above
  stage: {
    col: '#030806',
    dark: [[0, 0], [0.3, 0.82, 'out3'], [T_BEAM, 0.88, 'io'], [T_PULSE, 0.5, HOLD], [2.45, 0.76, 'out3'], [2.7, 0.4], [2.86, 0, 'io']],
    pool: [[0, 60], [0.4, 30], [T_BEAM, 22, 'io'], [T_PULSE, 48, HOLD], [2.6, 40], [2.86, 80]],
    bars: [[0, 0], [0.2, 0.11, 'out5'], [2.65, 0.11], [2.86, 0, 'io']],
    rimCol: P.lime, rim: [[0, 0], [T_UFO, 0.4], [T_BEAM, 0.9, 'io'], [T_PULSE, 1, HOLD], [2.6, 0.5], [2.86, 0]],
    floorCol: P.green, floor: [[0, 0], [T_UFO, 0.2], [T_BEAM, 0.75, 'io'], [T_PULSE, 1, HOLD], [2.5, 0.4], [2.86, 0]],
    floorR: [[0, 1.5], [T_BEAM, 2.4, 'io'], [T_POSE, 3, HOLD], [T_PULSE, 8, HOLD], [2.86, 6]],
    vignCol: '#020604', vign: [[0, 0], [0.25, 0.7], [2.65, 0.7], [2.86, 0]],
  },
  aura: {
    k: [[0.2, 0], [T_BEAM, 0.3, 'in'], [T_POSE, 0.75, 'io'], [T_PULSE, 1.2, HOLD], [2.5, 0.8, 'out'], [2.84, 0, 'io']],
    h: 20, amp: 1.2, speed: 1.2, side: 3, w: 2, alpha: 0.75, cols: [P.core, P.lime, P.green, P.cyan, P.jade, P.deep],
  },
  flash: [{ t: T_PULSE, d: 0.06, col: '#effff4', a: 0.6 }],
  impact: [{ t: T_PULSE + 0.04, d: 0.1, n: 26, frames: [{ bg: P.deep, sil: P.black, lines: P.lime }, { bg: P.black, sil: '#ffffff', lines: P.green }] }],
  lines: [{ t: T_PULSE + 0.14, d: 0.32, col: P.lime, n: 28, inner: 0.45, a: 0.5 }],

  cues: [
    { t: 0.0, sfx: 'live.alien.shadow', v: 0.8 },
    { t: T_UFO, sfx: 'live.alien.hum', v: 0.9 },
    { t: T_BEAM, sfx: 'live.alien.beam', v: 0.8 },
    { t: T_POSE, sfx: 'live.alien.bend', v: 0.7 },
    { t: T_PULSE, sfx: 'live.alien.pulse', v: 1 },
    { t: T_AWAY, sfx: 'live.alien.away', v: 0.7 },
    { t: T_POSE + 0.25, ghost: { col: P.green, tint: 0.7, life: 0.4, alpha: 0.45, add: true }, at: T_POSE + 0.22 },
    { t: T_PULSE - 0.1, ghost: { col: P.cyan, tint: 0.7, life: 0.36, alpha: 0.45, add: true }, at: T_PULSE - 0.12 },
  ],

  fx: [
    // -- 0 - 0.4: a large soft shadow slides across the floor to him (something is above)
    { t: 0, d: 1.0, pass: 'ground', tag: 'ground', fn: (g, lt, C) => {
      const e = EASE.out3(sat(lt / 0.55)), k = sat(lt / 0.15) * (1 - sat((lt - 0.75) / 0.25));
      g.pool({ x: C.x - 12 * (1 - e), y: C.y - 2 * (1 - e), r: lerp(7, 4.2, e), col: '#000000', alpha: 0.5 * k, dither: true });
    } },
    // -- the UFO's own shadow on the floor while it is over him (sharper as it comes down), then away
    { t: T_UFO, d: T_END - T_UFO, pass: 'ground', tag: 'ground', fn: (g, lt, C) => {
      const U = ufoAt(T_UFO + lt, C), k = U.k * sat(1 - (U.z - 12) / 16);
      g.pool({ x: U.x + 0.6, y: C.y + 0.4, r: 3.2 + (U.z - 12) * 0.12, col: '#000000', alpha: 0.4 * k, dither: true });
    } },
    // -- the green-white light on the floor under it (0.4 ->)
    { t: T_UFO, d: 2.2, pass: 'ground', tag: 'light', fn: (g, lt, C) => {
      const k = sat(lt / 0.4) * (1 - sat((lt - 1.75) / 0.4));
      g.pool({ x: C.x, y: C.y, r: lerp(1.2, 3.4, EASE.out3(sat(lt / 0.7))), col: P.green, alpha: 0.32 * k, dither: true });
      g.pool({ x: C.x, y: C.y, r: lerp(0.6, 1.8, EASE.out3(sat(lt / 0.7))), col: P.lime, alpha: 0.28 * k, dither: true });
    } },
    // -- THE PROP (0.4 - 2.9): glides in, hovers, lifts away
    { t: T_UFO, d: T_END - T_UFO, pass: 'front', tag: 'props', fn: (g, lt, C) => drawUfo(g, ufoAt(T_UFO + lt, C)) },
    // -- 0.9 - 2.2: the narrow beam
    { t: T_BEAM, d: T_AWAY - T_BEAM + 0.15, pass: 'split', tag: 'light', fn: (g, lt, C) => {
      const k = sat(lt / 0.25) * (1 - sat((lt - (T_AWAY - T_BEAM - 0.05)) / 0.2));
      drawBeam(g, ufoAt(T_BEAM + lt, C), C, k);
    } },
    // -- small particles start to float up in the beam
    { t: T_BEAM + 0.1, d: 1.3, pass: 'split', tag: 'sparks', fn: (g, lt, C) => g.column({ x: C.x, y: C.y, lt, n: 22, seed: C.seed + 3, r: 1.9, h: 11, speed: 4, len: 2, k: sat(lt / 0.3) * (1 - sat((lt - 1.0) / 0.3)), cols: [P.core, P.lime, P.green, P.cyan], core: P.core, alpha: 0.8, split: true }) },
    { t: T_BEAM + 0.15, d: 1.2, pass: 'split', tag: 'dust', fn: (g, lt, C) => g.parts({ x: C.x, y: C.y, z: [0, 0.3], lt, n: 12, seed: C.seed + 5, loop: 0.7, until: 0.8, shape: 'chip', radial: false, r: [0.4, 2.2], up: [0.8, 1.8], turb: 0.2, life: [0.8, 1.2], size: 1, cols: [P.silver, P.steel, P.gun], alpha: 0.75, split: true }) },
    // -- 1.4 - 1.9: the air bends round him: jagged rings closing in, a slow turning dash ring
    { t: T_POSE, d: 0.5, pass: 'split', tag: 'waves', fn: (g, lt, C) => g.wave({ x: C.x, y: C.y, z: 3.2, sq: 0.5, lt, dur: 0.5, r0: 6.5, r1: 1.6, w0: 1, w1: 2, ease: 'in3', kind: 'jagged', jag: 0.2, regen: 0.05, seed: C.seed + 7, cols: [P.cyan, P.green, P.lime], split: true }) },
    { t: T_POSE + 0.2, d: 0.35, pass: 'split', tag: 'waves', fn: (g, lt, C) => g.wave({ x: C.x, y: C.y, z: 3.2, sq: 0.5, lt, dur: 0.35, r0: 5, r1: 1.2, w0: 1, ease: 'in3', kind: 'jagged', jag: 0.25, regen: 0.04, seed: C.seed + 8, cols: [P.ice, P.cyan], split: true }) },
    { t: T_POSE, d: 0.55, pass: 'ground', tag: 'waves', fn: (g, lt, C) => g.ring({ x: C.x, y: C.y, r: 3.4, kind: 'dash', n: 18, frac: 0.4, rot: lt * 2.5, w: 1, col: P.cyan, alpha: 0.7 * sat(lt / 0.1) * (1 - sat((lt - 0.4) / 0.15)) }) },
    // -- 1.9: THE PULSE - a green-white ring along the floor, a second dashed ring, sparks, a column of light
    { t: T_PULSE, d: 0.5, pass: 'split', tag: 'waves', fn: (g, lt, C) => g.wave({ x: C.x, y: C.y, lt, dur: 0.45, r0: 0.6, r1: 12, w0: 3, cols: [P.core, P.lime, P.green, P.jade], split: true, glow: P.green, glowA: 0.4 }) },
    { t: T_PULSE + 0.06, d: 0.55, pass: 'split', tag: 'waves', fn: (g, lt, C) => g.wave({ x: C.x, y: C.y, lt, dur: 0.5, r0: 0.6, r1: 14, w0: 2, cols: [P.ice, P.cyan, P.deep], kind: 'dash', n: 26, frac: 0.55, rot: lt * 1.2, split: true }) },
    { t: T_PULSE, d: 0.5, pass: 'front', tag: 'light', fn: (g, lt, C) => { const k = 1 - sat(lt / 0.5); g.glow(C.x, C.y, 0.5, 56 * (0.5 + 0.5 * k), P.green, 0.6 * k, 0.8, 4); g.glow(C.x, C.y, 0.4, 16 * k + 3, P.core, k, 0.8); } },
    { t: T_PULSE, d: 0.3, pass: 'front', tag: 'light', fn: (g, lt, C) => g.beam({ x: C.x, y: C.y, z0: 0, z1: 16, w: Math.round(5 * (1 - sat(lt / 0.3))) + 1, cols: [P.core, P.lime], alpha: 1 - sat(lt / 0.3) }) },
    { t: T_PULSE, d: 0.6, pass: 'split', tag: 'sparks', fn: (g, lt, C) => g.parts({ x: C.x, y: C.y, z: 0.3, lt, n: 26, seed: C.seed + 4, shape: 'streak', speed: [9, 22], up: [2, 8], grav: 22, drag: 3, ysq: 0.62, life: [0.2, 0.45], len: 0.04, cols: [P.core, P.lime, P.green, P.cyan], core: P.core, split: true }) },
    // -- 2.2 - 2.9: it lifts away; a few motes stay floating round him, slow
    { t: T_PULSE + 0.1, d: 0.8, pass: 'split', tag: 'sparks', fn: (g, lt, C) => g.parts({ x: C.x, y: C.y, lt, n: 14, seed: C.seed + 6, shape: 'px', radial: false, r: [0.4, 2.2], z: [0.5, 6], up: [0.4, 1.2], turb: 0.3, life: [0.5, 0.8], size: 1, cols: [P.lime, P.cyan, P.white], alpha: 0.7, split: true }) },
  ],

  sounds: {
    // something big above: a low air pressure swell
    'live.alien.shadow': (s) => { s.noise(0.5, { type: 'lowpass', f0: 300, f1: 160, gain: 0.12, attack: 0.15 }); s.osc('sine', 48, 52, 0.5, { gain: 0.15, attack: 0.15 }); return 0.55; },
    // the craft: a steady two-tone hum, slightly beating
    'live.alien.hum': (s) => { s.osc('sine', 98, 99.5, 1.7, { gain: 0.12, attack: 0.25 }); s.osc('sine', 147, 149, 1.7, { gain: 0.06, attack: 0.3 }); s.osc('triangle', 784, 790, 1.4, { gain: 0.01, attack: 0.4 }); return 1.75; },
    // the beam: a glassy rising shimmer
    'live.alien.beam': (s) => { s.sweep(800, 3200, 0.5, { gain: 0.06, q: 5, attack: 0.08 }); for (let i = 0; i < 3; i++) s.bell(1568 * (1 + i * 0.26), 0.6, { gain: 0.02, index: 1.8, ratio: 1.41, at: 0.1 + i * 0.1 }); return 0.75; },
    // the air bending: a slow detuned warble
    'live.alien.bend': (s) => { s.osc('sine', 220, 180, 0.5, { gain: 0.06, attack: 0.05 }); s.osc('sine', 223, 176, 0.5, { gain: 0.06, attack: 0.05 }); return 0.52; },
    // the pulse: a deep whoomph and a bright ring
    'live.alien.pulse': (s) => {
      s.osc('sine', 110, 36, 0.6, { gain: 0.7, attack: 0.003 });
      s.noise(0.6, { type: 'lowpass', f0: 700, f1: 220, gain: 0.18, attack: 0.01 });
      s.bell(1760, 0.8, { gain: 0.05, index: 1.6, ratio: 1.41, at: 0.04 });
      return 0.9;
    },
    // it leaves: the hum rising away
    'live.alien.away': (s) => { s.osc('sine', 98, 330, 0.65, { gain: 0.08, attack: 0.02 }); s.sweep(600, 2600, 0.6, { gain: 0.04, q: 3, attack: 0.05 }); return 0.7; },
  },
};

// ---------------------------------------------------------------- POSTER: the live ultimate overlay (live/ult.js)
// The court darkens round the real player, a green rim of light holds on him through the drive; the rise leaves a long
// green-white ribbon; the impact at the rim is heavy: a green flash, the floor cracking out under the rim, a quake
// ring that the staggered defenders stand in, dust and silver chips.
export const ULT_KIT = (Q) => {
  const it = (t, d, pass, fn, tag) => ({ t, d, pass, fn, tag });
  const ring = (t, d, o) => it(t, d, o.air ? 'split' : 'ground', (g, lt, C, b) => { const up = o.air && b.z > 1.2; if (o.air && !up) return; g.wave({ x: b.x, y: b.y, z: up ? b.z + 3.2 : 0, sq: up ? 0.86 : undefined, lt, dur: d, seed: b.seed + (o.sd || 0), split: up, ...o }); }, 'waves');
  const sparks = (t, d, o) => it(t, d, 'split', (g, lt, C, b) => g.parts({ x: b.x, y: b.y, lt, split: true, shape: 'streak', ...o, seed: b.seed + (o.sd || 0), z: Array.isArray(o.z) ? [o.z[0] + b.z, o.z[1] + b.z] : (o.z ?? 0) + b.z }), 'sparks');
  const glint = (t, d, o) => it(t, d, 'front', (g, lt, C, b) => g.glint({ x: b.x + (o.dx || 0), y: b.y + (o.dy || 0), z: b.z + (o.z ?? 3.6), lt, dur: d, r: o.r ?? 5, col: o.col, glow: o.glow }), 'light');
  const glow = (t, d, rpx, col, a) => it(t, d, 'front', (g, lt, C, b) => { const u = lt / d; g.glow(b.x, b.y, b.z + 3.2, rpx * (1 - 0.35 * u), col, a * (1 - u), 1, 3); }, 'light');
  return {
    stage: { dark: 0.6, pool: 34, rim: 0.85, rimCol: Q.lime, floor: 0.35, floorCol: Q.green },
    trail: { col: Q.green, tint: 0.65, life: 0.3, alpha: 0.5, step: 2 },
    tail: 2.6, linger: 0.8,
    fx: [
      // a faint green field round him, low motes drifting up (the length of the awakened body)
      { t: 0, pass: 'ground', tag: 'light', fn: (g, lt, C) => { if (C.env > 0.03) g.pool({ x: C.hx, y: C.hy, r: 2.6, col: Q.green, alpha: 0.2 * C.env, dither: true }); } },
      { t: 0, pass: 'split', tag: 'dust', fn: (g, lt, C) => { if (C.env > 0.03) g.parts({ x: C.hx, y: C.hy, z: [0, 0.5], lt, n: 10, seed: C.seed + 13, loop: 1.4, shape: 'dot', radial: false, r: [0.6, 2.6], up: [0.8, 1.6], life: [1.0, 1.4], size: 1, cols: [Q.lime, Q.cyan, Q.white], alpha: 0.6 * C.env, split: true }); } },
      { t: 0, pass: 'ground', tag: 'waves', fn: (g, lt, C) => { if (C.env > 0.03) g.ring({ x: C.hx, y: C.hy, r: 2.8, kind: 'dash', n: 14, frac: 0.35, rot: lt * 1.6, w: 1, col: Q.cyan, alpha: 0.5 * C.env }); } },
    ],
    start: () => [
      ring(0, 0.5, { kind: 'circle', r0: 0.5, r1: 4.5, w0: 2, cols: [Q.core, Q.lime, Q.green], glow: Q.green }),
      ring(0.1, 0.6, { kind: 'dash', n: 16, frac: 0.4, r0: 0.4, r1: 3.4, w0: 1, cols: [Q.ice, Q.cyan, Q.deep], sd: 1 }),
      sparks(0, 0.5, { n: 12, z: 0.3, speed: [5, 12], up: [1, 3], grav: 12, drag: 2, life: [0.2, 0.4], len: 0.04, cols: [Q.core, Q.lime, Q.green], core: Q.core }),
      glint(0.02, 0.3, { col: Q.core, glow: Q.green, r: 6 }),
    ],
    step: () => [
      glint(0, 0.3, { col: Q.core, glow: Q.cyan, r: 4 }),
      // the long green-white ribbon of the rise
      it(0, 0.7, 'split', (g, lt, C, b) => g.ribbon({ x: b.x, y: b.y, r0: 1.0, r1: 0.5, z0: 0.2, z1: 6 + b.z, turns: 1.1, head: sat(lt / 0.3), tail: 0.6, w: 3, cols: [Q.core, Q.lime, Q.green, Q.jade], glow: Q.green, alpha: 1 - sat((lt - 0.4) / 0.3), split: true }), 'energy'),
    ],
    hit: () => [
      // the heavy green impact
      it(0, 1.2, 'ground', (g, lt, C, b) => g.fracture({ x: b.x, y: b.y, lt, dur: 0.18, r: 5.5, n: 11, seed: b.seed + 9, cols: [Q.core, Q.green, Q.black], life: 1.1 }), 'crater'),
      ring(0, 0.45, { kind: 'circle', r0: 0.5, r1: 9, w0: 3, cols: [Q.core, Q.lime, Q.green, Q.jade], glow: Q.green, glowA: 0.45 }),
      ring(0.05, 0.55, { kind: 'jagged', jag: 0.15, r0: 0.5, r1: 7, w0: 2, cols: [Q.ice, Q.cyan, Q.deep], sd: 2 }),
      sparks(0, 0.6, { n: 18, z: 3, speed: [6, 16], up: [2, 7], grav: 18, drag: 2, life: [0.25, 0.5], len: 0.04, cols: [Q.core, Q.lime, Q.green], core: Q.core }),
      it(0, 0.9, 'split', (g, lt, C, b) => g.parts({ x: b.x, y: b.y, z: 0.2, lt, n: 12, seed: b.seed + 10, shape: 'chip', speed: [3, 8], up: [2, 5], grav: 14, rest: 0.3, life: [0.6, 0.9], size: [1, 2], cols: [Q.silver, Q.steel, Q.gun], split: true }), 'debris'),
      it(0, 1.0, 'split', (g, lt, C, b) => g.dust({ x: b.x, y: b.y, lt, n: 12, seed: b.seed + 11, r0: 1, r1: 5, life: 0.9, size: 3, cols: [Q.silver, Q.gun], rise: 0.6, split: true }), 'dust'),
      glow(0, 0.3, 34, Q.green, 0.6), glint(0, 0.26, { col: Q.core, glow: Q.lime, r: 9 }),
    ],
    finish: () => [
      ring(0, 0.5, { kind: 'circle', r0: 0.4, r1: 6, w0: 2, cols: [Q.core, Q.lime, Q.green], glow: Q.green }),
      ring(0.08, 0.6, { kind: 'dash', n: 20, frac: 0.35, r0: 0.3, r1: 4.6, w0: 1, cols: [Q.ice, Q.cyan, Q.deep], sd: 1 }),
      ring(0, 0.4, { air: true, kind: 'circle', r0: 0.4, r1: 4, w0: 1, cols: [Q.core, Q.lime, Q.green] }),
      it(0, 1.4, 'ground', (g, lt, C, b) => g.pool({ x: b.x, y: b.y, r: 0.5 + 2.6 * sat(lt / 0.3), col: Q.green, alpha: 0.3 * (1 - sat((lt - 0.6) / 0.8)), dither: true }), 'waves'),
      glow(0, 0.34, 30, Q.lime, 0.5), glint(0.1, 0.3, { col: Q.core, glow: Q.cyan, r: 6, dx: 1.4, z: 5.4 }),
    ],
    dash: () => [it(0, 0.32, 'ground', (g, lt, C, b) => g.floorLine({ x0: b.x, y0: b.y, x1: b.x1, y1: b.y1, u: 1, alpha: 1 - sat(lt / 0.32), col: Q.green, w: 1, glow: Q.green }), 'waves')],
  };
};
