// BASKETBALL GOD's Awakening, "REAL BASKETBALL", as a live cinematic with the real player, and his live ultimate
// overlay. Pure data + draw functions, registered by registerLive(anime) from the Style's install() - the page only.
// Nothing in src/anime/live is edited. Presentation only: no body, ball or score is touched.
//
// (q14) The idea: DIVINE AUTHORITY. Not the request-11 gather-flash-title skeleton: a slow regal march and a strike
// from heaven. The court drains to black and white (observed, OrI09ASLm8Y ~1:41); he stamps three heavy steps in place
// on a slow 0.42 s tempo, chest out, chin up, arms swinging - and the sky answers each stamp with a gold bolt that hits
// the floor beside his planted foot. Then he raises one hand to the sky, the heavens flicker above him, and the climax
// is THE STRIKE: a gold bolt comes down INTO his raised hand and through him into the court; the floor cracks in a gold
// star and the colour comes back to the world in that one beat. Gold sparks ring up off him in a rising chord (sparks,
// not note icons). Heavy and regal: no crouch-and-jump, no silhouette impact frame. The Jeep (observed) stays in
// God's 3 (jeep.js); here the real body carries it.
// The six phases (2.8 s, the hold):
//   ESTABLISHMENT 0 - 0.5    black and white; wide on 'pair:rim' (z 0.72); he stands tall; distant thunder
//   ANTICIPATION  0.5 - 1.5  THE MARCH: three stamps (0.62, 1.04, 1.46; plants) - each a gold bolt from the sky beside
//                            the planted foot, a crack and a thunder thump; the camera steps in on each (crit), a
//                            small down kick; the hips swing with the march, the arms swing opposite
//   ESCALATION    1.5 - 1.9  the strong hand rises slowly to the sky, the weak hand on the hip; thin lightning flickers
//                            in the sky above him, gold crackle climbs his body; the camera tilts up at the hand
//   CLIMAX        1.93       THE STRIKE: the bolt into his raised hand, through him, into the floor; colour returns
//                            (mono 1 -> 0 in one frame); a gold star of cracks; the frame kicked down and opened
//   AFTERMATH     2.0 - 2.5  four bursts of gold sparks ring up off his hand (a rising C-E-G-C chord); lightning
//                            crawls along the cracks; the arm comes down, chin up; the title
//   RETURN        2.5 - 2.8  home
import { registerLiveScript } from '../../live/scripts/index.js';
import { registerUlt } from '../../live/ult.js';
import { sat, hsh, EASE } from '../../live/kit.js';
import { AWAKEN, PALETTE as G } from './config.js';

const P = { core: G.white, hot: G.hot, mid: G.main, deep: G.deep, gold: G.main, pink: G.amber, pinkLo: G.deep, ink: G.ink, dark: G.steel, bright: G.main };
const BOLT = [G.white, G.hot, G.main];
const DUST = ['#C8B89A', '#9A8A70', '#6A6058'];
const DUR = AWAKEN.hold;                      // 2.8
const STEPS = [0.62, 1.04, 1.46], T_RAISE = 1.5, T_STRIKE = 1.93, T_TITLE = 2.0, SPK = [2.0, 2.09, 2.18, 2.27];
const REST = [0.2, 0.5, -1.9];
const J = {};
const hand = (C) => (C.joint ? C.joint('handS', J) : { x: C.hx, y: C.hy, z: 7.5 });
// a bolt from the sky: { x, y } on the floor (or z1 above it), thick core + a thin second path
function skyBolt(g, x, y, z1, seed, a, w = 2, z0 = 34) {
  if (a <= 0) return;
  g.bolt({ x0: x + (hsh(seed, 1, 1) - 0.5) * 1.6, y0: y, z0, x1: x, y1: y, z1, seed, regen: 0.06, disp: 0.16, depth: 5, branches: 2, w, cols: BOLT, alpha: a });
  g.bolt({ x0: x + (hsh(seed, 2, 1) - 0.5) * 2.2, y0: y, z0, x1: x, y1: y, z1, seed: seed + 7, regen: 0.05, disp: 0.22, depth: 4, branches: 1, w: 1, cols: [G.hot, G.main, G.deep], alpha: a * 0.7 });
}

const script = {
  id: 'basketballgod', name: AWAKEN.cine, dur: DUR, tail: 2.0, pal: P,
  title: { t: T_TITLE, d: 0.72, text: AWAKEN.name, scale: 2, y: 0.8, pal: ['#ffffff', P.mid], bar: P.ink },

  // ---------------------------------------------------------------- the body: the march, the raised hand, the strike
  body: {
    face: [[0, 0.1], [T_RAISE, 0.05], [DUR, 0.1]],
    crouch: [[0, 0.05], [STEPS[0], 0.2, 'snap'], [0.75, 0.05, 'out3'], [STEPS[1], 0.22, 'snap'], [1.17, 0.05, 'out3'], [STEPS[2], 0.25, 'snap'], [1.6, 0, 'out3'], [1.9, 0], [T_STRIKE, 0.28, 'snap'], [2.1, 0.05, 'back'], [DUR, 0.05]],
    lf: [[0, 0], [0.5, -0.15, 'io'], [1.6, -0.2], [T_STRIKE, -0.08, 'snap'], [2.2, -0.25, 'out3'], [DUR, 0, 'io']],
    nod: [[0, 0], [0.5, -0.2, 'io'], [1.6, -0.3], [1.9, -0.55, 'io'], [T_STRIKE, -0.42, 'snap'], [2.4, -0.35], [DUR, 0, 'io']],
    // the march: the pelvis swings with each stamp, the shoulders answer late (a heavy, deliberate gait)
    hip: [[0, 0], [STEPS[0], -0.14, 'snap'], [STEPS[1], 0.14, 'snap'], [STEPS[2], -0.14, 'snap'], [1.9, 0.1, 'io'], [2.4, 0, 'out3']], hipLag: 0.1, hipFollow: 0.8,
    wide: [[0, 0.2], [STEPS[2], 0.45], [T_STRIKE, 0.55, 'snap'], [DUR, 0.2, 'io']],
    jit: [[0, 0], [1.6, 0], [1.88, 0.02], [T_STRIKE, 0.05, 'hold'], [2.05, 0.01], [2.4, 0]],
    // the arms swing opposite the stamping foot; then the strong hand rises to the sky (held through the strike), the
    // weak hand set on the hip (elbow out)
    hS: [[0, REST], [0.4, [0.1, 0.55, -1.8]], [0.58, [0.45, 0.45, -1.4], 'io'], [1.0, [-0.25, 0.55, -1.6], 'io'], [1.42, [0.45, 0.45, -1.4], 'io'], [1.62, [0.35, 0.6, 0.6], 'out3'], [1.88, [0.15, 0.8, 2.3], 'io'], [T_STRIKE, [0.1, 0.75, 2.55], 'snap'], [2.3, [0.1, 0.75, 2.4]], [2.58, [0.35, 0.5, -0.4], 'io'], [DUR, REST, 'io']],
    hW: [[0, REST], [0.4, [0.1, 0.55, -1.8]], [0.58, [-0.25, 0.55, -1.6], 'io'], [1.0, [0.45, 0.45, -1.4], 'io'], [1.42, [-0.25, 0.55, -1.6], 'io'], [1.72, [0.05, 0.78, -0.9], 'io'], [2.58, [0.05, 0.78, -0.9]], [DUR, REST, 'io']],
    pS: [[0, 0]], pW: [[0, 0], [1.62, 1, 'hold'], [2.6, 0, 'hold']],
    // three stamps in place: the knee comes up high, the foot comes down flat (each a plant)
    fW: [[0, [-0.05, 0.5, 0]], [0.42, [-0.05, 0.5, 0]], [0.54, [0.25, 0.55, 0.9], 'out3'], [STEPS[0], [0.2, 0.6, 0], 'in3'], [1.22, [0.2, 0.6, 0]], [1.36, [0.3, 0.65, 0.9], 'out3'], [STEPS[2], [0.25, 0.7, 0], 'in3'], [2.6, [0.2, 0.65, 0]], [DUR, [-0.05, 0.5, 0], 'io']],
    fS: [[0, [0.05, 0.5, 0]], [0.82, [0.05, 0.5, 0]], [0.94, [0.3, 0.6, 0.9], 'out3'], [STEPS[1], [0.25, 0.65, 0], 'in3'], [2.6, [0.25, 0.65, 0]], [DUR, [0.05, 0.5, 0], 'io']],
    fSon: [[0, 0], [0.3, 1], [2.6, 1], [DUR, 0]], fWon: [[0, 0], [0.3, 1], [2.6, 1], [DUR, 0]],
    ballOn: [[0, 0]], hair: 1,
  },

  // ---------------------------------------------------------------- the camera: wide, stepped in by the march, up at the sky
  lens: {
    follow: 0.7,
    z: [[0, 1], [0.3, 0.72, 'crit'], [0.5, 0.72], [STEPS[0], 0.9, 'crit'], [STEPS[1], 1.08, 'crit'], [STEPS[2], 1.26, 'crit'], [1.88, 1.58, 'push'], [T_STRIKE, 1.18, 'snap'], [2.3, 1.28, 'crit'], [2.55, 1.22], [2.76, 1, 'io']],
    target: [[0, 'hero'], [0.3, 'pair:rim', 'crit'], [STEPS[0], 'pair:rim'], [STEPS[1], 'hero', 'crit'], [2.76, 'hero']],
    fz: [[0, 2.6], [STEPS[2], 3.2], [1.88, 6.0, 'io'], [T_STRIKE, 4.6, 'snap'], [2.4, 3.6], [DUR, 2.6]],
    oy: [[0, 0], [1.88, 0.05], [T_STRIKE, -0.02, 'snap'], [2.76, 0, 'io']],
    roll: [[0, 0], [STEPS[0], -0.6, 'snap'], [STEPS[1], 0.6, 'snap'], [STEPS[2], -0.7, 'snap'], [1.88, 0, 'io'], [T_STRIKE, -1.8, 'snap'], [2.4, 0, 'out3']],
  },
  kick: [
    ...STEPS.map((t, i) => ({ t, amp: 2.5 + 0.8 * i, dir: 'down', f: 9 })),
    { t: T_STRIKE, amp: 9, dir: 'down', f: 7, damp: 0.45, roll: -1 },
  ],
  // thunder: a slow, low roll after the strike (not a fast rattle)
  shake: [{ t: T_STRIKE + 0.02, amp: 1.6, f: 7, d: 3 }],

  // ---------------------------------------------------------------- light: black and white until heaven answers
  stage: {
    col: '#060608',
    mono: [[0, 0], [0.04, 1, 'hold'], [T_STRIKE - 0.01, 1], [T_STRIKE, 0, 'snap'], [DUR, 0]],
    dark: [[0, 0], [0.3, 0.3, 'crit'], [STEPS[2], 0.5], [1.88, 0.66, 'io'], [T_STRIKE, 0.2, 'hold'], [1.98, 0.45], [2.5, 0.4], [2.76, 0, 'io']],
    pool: [[0, 70], [1.88, 44], [T_STRIKE, 90, 'hold'], [2.76, 80]],
    bars: [[0, 0], [0.3, 0.12, 'out3'], [2.5, 0.12], [2.76, 0, 'io']],
    rimCol: P.mid, rim: [[0, 0], [STEPS[0], 0.5, 'snap'], [1.88, 0.8], [T_STRIKE, 1, 'snap'], [2.5, 0.5], [2.76, 0]],
    floorCol: P.mid, floor: [[0, 0], [STEPS[0], 0.4, 'snap'], [0.8, 0.1], [STEPS[1], 0.45, 'snap'], [1.2, 0.12], [STEPS[2], 0.5, 'snap'], [1.6, 0.15], [T_STRIKE, 1, 'snap'], [2.5, 0.35], [DUR, 0]],
    floorR: [[0, 2], [T_STRIKE, 2.5], [T_STRIKE + 0.01, 8, 'snap'], [DUR, 4]],
    vignCol: '#020203', vign: [[0, 0], [0.3, 0.5], [2.5, 0.5], [2.76, 0]],
  },
  // the live aura: steady and upright (regal), gold
  aura: {
    k: [[0, 0], [STEPS[0], 0.25, 'snap'], [STEPS[2], 0.5], [1.88, 0.7], [T_STRIKE, 1.3, 'snap'], [2.4, 0.8], [2.76, 0, 'io']],
    h: 10, amp: 0.6, speed: 1.2, side: 1, w: 1, alpha: 0.8, cols: [P.core, P.hot, P.mid, P.deep],
  },
  flash: [{ t: T_STRIKE, d: 0.04, col: G.hot, a: 0.4 }],
  lines: [],

  // each stamp: the sky answers beside the planted foot (a bolt, a crack, dust) and a thunder thump
  plant: {
    sfx: 'live.basketballgod.stamp', v: 0.85,
    fx: [
      { d: 0.24, pass: 'back', tag: 'lightning', fn: (g, lt, C, it) => { const s = it.foot === 'S' ? 1 : -1; skyBolt(g, it.x + s * 1.7, it.y - 0.7, 0, C.seed + 10 + it.plant.i * 5, 1 - sat((lt - 0.1) / 0.14), 2); } },
      { d: 2.4, pass: 'ground', tag: 'ground', fn: (g, lt, C, it) => { const s = it.foot === 'S' ? 1 : -1; g.fracture({ x: it.x + s * 1.7, y: it.y - 0.7, lt, dur: 0.06, r: 1.5, n: 5, seed: C.seed + 20 + it.plant.i, cols: [G.hot, G.main, G.deep], life: 2.2, hot: 0.3, glow: true }); } },
      { d: 0.8, pass: 'split', tag: 'dust', fn: (g, lt, C, it) => g.dust({ x: it.x, y: it.y, lt, n: 6, seed: C.seed + 30 + it.plant.i, r0: [0.2, 0.5], r1: [1.2, 2.2], life: [0.4, 0.7], size: [2, 3], cols: DUST, alpha: 0.5, rise: 0.3, split: true }) },
    ],
  },
  cues: [
    { t: 0.0, sfx: 'live.basketballgod.far', v: 0.8 },
    { t: T_RAISE, sfx: 'live.basketballgod.choir', v: 0.85 },
    { t: T_STRIKE, sfx: 'live.basketballgod.strike', v: 1 },
    ...SPK.map((t, i) => ({ t, sfx: 'live.basketballgod.ring', v: 0.7 + 0.06 * i, pitch: [1, 1.26, 1.5, 2][i] })),
  ],

  fx: [
    // -- ESCALATION: the sky gathering - thin bolts flicker high above him and never reach the floor
    { t: T_RAISE, d: T_STRIKE - T_RAISE, pass: 'back', tag: 'lightning', fn: (g, lt, C) => {
      const T = T_RAISE + lt, k = Math.floor(T * 9);
      for (let i = 0; i < 2; i++) { if (hsh(C.seed, k, i) < 0.45) continue; const x = C.hx + (hsh(C.seed, k, i + 3) - 0.5) * 7; g.bolt({ x0: x, y0: C.hy - 0.5, z0: 34, x1: x + (hsh(C.seed, k, i + 6) - 0.5) * 3, y1: C.hy - 0.5, z1: 22 - 6 * sat(lt / 0.4), seed: C.seed + k * 3 + i, regen: 0.11, disp: 0.25, depth: 4, branches: 2, w: 1, cols: BOLT, alpha: 0.85 }); }
    } },
    // gold crackle climbing his body, and the light gathering in the raised hand
    { t: T_RAISE, d: T_STRIKE - T_RAISE, pass: 'split', tag: 'lightning', fn: (g, lt, C) => g.arcs({ x: C.hx, y: C.hy, z0: 0.3, z1: 3 + 4 * sat(lt / 0.4), r: 1.0, n: 2 + Math.round(3 * sat(lt / 0.4)), seed: C.seed + 5, regen: 0.06, cols: BOLT, split: true, alpha: 0.9 }) },
    { t: 1.7, d: T_STRIKE - 1.7, pass: 'front', tag: 'light', fn: (g, lt, C) => { const h = hand(C); g.glow(h.x, h.y, h.z + 0.4, 6 + 30 * sat(lt / 0.23), G.main, 0.5, 1, 3); } },
    // -- THE STRIKE (1.93): heaven into the raised hand, a column of light, through him into the floor
    { t: T_STRIKE, d: 0.4, pass: 'front', tag: 'lightning', fn: (g, lt, C) => {
      const h = hand(C), a = 1 - sat((lt - 0.16) / 0.24);
      skyBolt(g, h.x, h.y, h.z + 0.3, C.seed + 40, a, 3, 44);
      if (lt < 0.2) g.bolt({ x0: h.x, y0: h.y, z0: h.z, x1: C.x, y1: C.y + 0.1, z1: 0, seed: C.seed + 41, regen: 0.04, disp: 0.12, depth: 3, branches: 1, w: 2, cols: BOLT, alpha: 1 - sat(lt / 0.2) });
    } },
    { t: T_STRIKE, d: 0.2, pass: 'back', tag: 'light', fn: (g, lt, C) => { const h = hand(C); g.beam({ x: h.x, y: h.y, z0: h.z, z1: 44, w: lt < 0.06 ? 9 : lt < 0.12 ? 5 : 2, cols: [G.white, G.main], alpha: 1 - sat((lt - 0.1) / 0.1) }); } },
    { t: T_STRIKE, d: DUR - T_STRIKE + 1.8, pass: 'ground', tag: 'ground', fn: (g, lt, C) => g.fracture({ x: C.x, y: C.y, lt, dur: 0.1, r: 7, n: 12, seed: C.seed + 42, cols: [G.white, G.main, G.deep], life: DUR - T_STRIKE + 1.6, hot: 0.35, glow: true }) },
    { t: T_STRIKE, d: 1.1, pass: 'split', tag: 'dust', fn: (g, lt, C) => g.dust({ x: C.x, y: C.y, lt, n: 14, seed: C.seed + 43, r0: [0.6, 1.2], r1: [3.5, 6.5], life: [0.6, 1.1], size: [2, 4], cols: DUST, alpha: 0.55, rise: 0.5, split: true }) },
    // lightning crawling outward along the cracks after the strike
    { t: T_STRIKE + 0.04, d: 0.7, pass: 'ground', tag: 'lightning', fn: (g, lt, C) => {
      const k = Math.floor(lt * 14), a = 1 - sat((lt - 0.4) / 0.3);
      for (let i = 0; i < 3; i++) { const an = hsh(C.seed, k, i) * 6.283, r0 = 1 + 4 * sat(lt / 0.5), r1 = r0 + 1.6; g.bolt({ x0: C.x + Math.cos(an) * r0, y0: C.y + Math.sin(an) * r0 * 0.62, z0: 0.05, x1: C.x + Math.cos(an) * r1, y1: C.y + Math.sin(an) * r1 * 0.62, z1: 0.05, seed: C.seed + 50 + k * 3 + i, regen: 0.07, disp: 0.3, depth: 3, branches: 0, w: 1, cols: BOLT, alpha: a }); }
    } },
    // -- AFTERMATH: gold sparks ringing up off his hand in four bursts (each its note of the chord), falling slowly
    ...SPK.map((t, i) => ({ t, d: 1.0, pass: 'split', tag: 'sparks', fn: (g, lt, C) => { const h = hand(C); g.parts({ x: h.x, y: h.y, z: h.z + 0.3, lt, n: 7, seed: C.seed + 60 + i * 9, shape: 'diamond', speed: [1, 3 + i], up: [7 + i, 11 + i * 1.5], grav: 22, drag: 0.6, life: [0.6, 0.95], size: [1.5, 2.5], cols: BOLT, core: G.white, glow: G.main, alphaC: [1, 1, 0.6, 0], split: true }); } })),
  ],
  sounds: {
    // far off: a low rolling rumble
    'live.basketballgod.far': (s) => { s.noise(1.3, { type: 'lowpass', f0: 180, f1: 120, gain: 0.12, attack: 0.3 }); s.osc('sine', 42, 36, 1.2, { gain: 0.08, attack: 0.4 }); return 1.3; },
    // a stamp answered by the sky: a heavy foot, a crack of thunder, the roll after it
    'live.basketballgod.stamp': (s) => { s.osc('sine', 72, 32, 0.32, { gain: 0.42 }); s.noise(0.04, { type: 'highpass', f0: 3000, gain: 0.22, attack: 0.0005 }); s.crackle(0.16, { rate: 110, f0: 2600, gain: 0.12 }); s.noise(0.55, { type: 'lowpass', f0: 320, f1: 140, gain: 0.1, at: 0.03 }); return 0.6; },
    // the hand rises: a choir-like swell, a C major triad of detuned triangles, a high shimmer over it
    'live.basketballgod.choir': (s) => { for (const f of [262, 330, 392]) { s.osc('triangle', f, f, 0.5, { gain: 0.022, attack: 0.35, detune: 6 }); s.osc('triangle', f * 1.003, f * 1.003, 0.5, { gain: 0.016, attack: 0.38 }); } s.noise(0.45, { type: 'highpass', f0: 5000, gain: 0.015, attack: 0.3 }); return 0.5; },
    // THE STRIKE: the crack, the sub, the long thunder, and the divine chord an octave up
    'live.basketballgod.strike': (s) => {
      s.noise(0.05, { type: 'highpass', f0: 2800, gain: 0.45, attack: 0.0004 });
      s.crackle(0.4, { rate: 160, f0: 2400, gain: 0.2 });
      s.osc('sine', 90, 24, 0.9, { gain: 0.5 });
      s.noise(0.9, { type: 'lowpass', f0: 900, f1: 180, gain: 0.2, at: 0.02 });
      for (const f of [523, 659, 784]) s.osc('triangle', f, f, 1.0, { gain: 0.03, attack: 0.01, at: 0.03 });
      return 1.0;
    },
    // a burst of sparks, ringing (pitched by the cue: C, E, G, C)
    'live.basketballgod.ring': (s) => { s.bell(1047, 0.45, { gain: 0.04, index: 1.4, ratio: 2 }); s.noise(0.06, { type: 'highpass', f0: 4200, gain: 0.05, attack: 0.002 }); return 0.45; },
  },
};

// ---------------------------------------------------------------- the ultimate (GOD'S 3): heaven answers the move
// Gold crackle runs along the floor at his feet the whole time; the start is a bolt from the sky onto him and a crack;
// a step stirs a little ground lightning; a hit (the ankle break) is a bolt onto the point; the finish (the bank and
// the score) is THE STRIKE again: a heavy bolt from the sky onto the point, a gold star of cracks on the floor under
// it, and four bursts of sparks ringing up. No ring, no glint.
const it = (t, d, pass, fn, tag) => ({ t, d, pass, fn, tag });
function kit() {
  return {
    stage: { dark: 0.42, pool: 46, rim: 0.8, rimCol: G.main, floor: 0.3, floorCol: G.main },
    trail: { col: G.main, tint: 0.5, life: 0.18, alpha: 0.5, step: 1.6 },
    fx: [{ t: 0, pass: 'split', tag: 'lightning', fn: (g, lt, C) => { if (C.env > 0.05) g.arcs({ x: C.hx, y: C.hy, z0: 0, z1: 1.2, r: 1.1, n: 2, seed: C.seed + 3, regen: 0.07, cols: BOLT, split: true, alpha: C.env }); } }],
    start: () => [
      it(0, 0.32, 'front', (g, lt, C, b) => skyBolt(g, b.x, b.y, b.z || 0, b.seed, 1 - sat((lt - 0.12) / 0.2), 2), 'lightning'),
      it(0, 2.0, 'ground', (g, lt, C, b) => g.fracture({ x: b.x, y: b.y, lt, dur: 0.08, r: 3.2, n: 8, seed: b.seed + 1, cols: [G.white, G.main, G.deep], life: 1.9, hot: 0.3, glow: true }), 'ground'),
    ],
    step: () => [it(0, 0.3, 'ground', (g, lt, C, b) => { const an = (b.seed % 17) * 0.37; g.bolt({ x0: b.x, y0: b.y, z0: 0.05, x1: b.x + Math.cos(an) * 1.6, y1: b.y + Math.sin(an), z1: 0.05, seed: b.seed, regen: 0.06, disp: 0.3, depth: 3, branches: 0, w: 1, cols: BOLT, alpha: 1 - sat(lt / 0.3) }); }, 'lightning')],
    hit: () => [
      it(0, 0.26, 'front', (g, lt, C, b) => skyBolt(g, b.x, b.y, (b.z || 0) + 1, b.seed, 1 - sat((lt - 0.08) / 0.18), 2), 'lightning'),
      it(0, 0.7, 'split', (g, lt, C, b) => g.parts({ x: b.x, y: b.y, z: (b.z || 0) + 2, lt, n: 8, seed: b.seed + 2, shape: 'diamond', speed: [1, 4], up: [5, 9], grav: 22, life: [0.4, 0.65], size: [1.5, 2], cols: BOLT, core: G.white, split: true }), 'sparks'),
    ],
    finish: () => [
      it(0, 0.42, 'front', (g, lt, C, b) => skyBolt(g, b.x, b.y, b.z || 0, b.seed, 1 - sat((lt - 0.18) / 0.24), 3, (b.z || 0) + 38), 'lightning'),
      it(0, 0.2, 'back', (g, lt, C, b) => g.beam({ x: b.x, y: b.y, z0: 0, z1: 44, w: lt < 0.06 ? 8 : 3, cols: [G.white, G.main], alpha: 1 - sat((lt - 0.08) / 0.12) }), 'light'),
      it(0, 2.6, 'ground', (g, lt, C, b) => g.fracture({ x: b.x, y: b.y, lt, dur: 0.1, r: 6, n: 11, seed: b.seed + 3, cols: [G.white, G.main, G.deep], life: 2.5, hot: 0.35, glow: true }), 'ground'),
      ...[0, 0.09, 0.18, 0.27].map((t, i) => it(t, 1.0, 'split', (g, lt, C, b) => g.parts({ x: b.x, y: b.y, z: (b.z || 0) + 0.5, lt, n: 7, seed: b.seed + 10 + i * 9, shape: 'diamond', speed: [1, 3 + i], up: [7 + i, 11 + i * 1.5], grav: 22, drag: 0.6, life: [0.6, 0.95], size: [1.5, 2.5], cols: BOLT, core: G.white, glow: G.main, alphaC: [1, 1, 0.6, 0], split: true }), 'sparks')),
    ],
    dash: () => [it(0, 0.3, 'ground', (g, lt, C, b) => g.bolt({ x0: b.x, y0: b.y, z0: 0.05, x1: b.x1, y1: b.y1, z1: 0.05, seed: b.seed, regen: 0.05, disp: 0.18, depth: 4, branches: 1, w: 1, cols: BOLT, alpha: 1 - EASE.in(sat(lt / 0.3)) }), 'lightning')],
  };
}

let done = false;
export function registerLive(anime) {
  if (done) return script;
  done = true;
  registerLiveScript(script, [AWAKEN.cine]);
  try { anime?.live?.addScript?.(script); } catch (e) { anime?.layer?.report?.(e, 'basketballgod live sfx'); }
  registerUlt('basketballgod', kit, { impactFrames: false });
  return script;
}
export default script;
