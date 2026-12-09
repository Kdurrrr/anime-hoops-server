// NINJA's Awakening with the real player (live/index.js plays it on the athlete himself), and his live ultimate kit.
// The footage shows the shortest Awakening of all (YwR5Rrso9vQ 5:27-5:36, "shortest awaken ever"), so it stays 1.2 s -
// but (q14) it is no longer a flare: it is the Style in one breath. SPEED AND VANISHING: he drops into a seal, is gone in
// a puff of white smoke, and is somewhere else four times in half a second - each place leaves his REAL body behind as a
// charcoal shadow copy (the shadow clones are afterimages of the real player, never drawn figures), the four copies
// stand round the spot, he lands back in the middle and they all pop at once into smoke while their chakra rushes into
// him. No fox, no face, no creature: smoke, chakra light and his own body.
//
// Six phases (1.2 s = awakening.hold):
//   ESTABLISHMENT 0 - 0.14   wide on him and the defender ('pair:defender', z 0.86); the hands come together
//   ANTICIPATION  0.14 - 0.36 low in the seal, the weak foot planted wide, dark smoke drawn in round him; a push in
//   ESCALATION    0.36 - 0.74 the vanish (a white puff), then four blinks round the spot (left, behind, right, in front:
//                            a lunge, a tuck in the air, a low hand-down crouch, a standing seal), each leaving a shadow
//                            copy of the real body and an orange streak on the floor between the places
//   CLIMAX        0.76       he lands in the middle, hand to the floor - THE FORMATION: for a breath all five stand at
//                            once, a diamond of chakra drawn on the floor through the four copies, a spoke from each to
//                            him, a lit seal under each (a downward kick); 0.84 THE POP: the four copies burst into
//                            smoke together and their chakra rushes into him (no flash, no flat frame)
//   AFTERMATH     0.8 - 1.05 he rises out of the smoke ring; embers; the title
//   RETURN        1.05 - 1.2 camera and light home
import { sat, lerp, EASE } from '../../live/kit.js';

const P = { core: '#fff8dc', gold: '#ffd85a', orange: '#ff9c2e', crimson: '#c83132', char: '#24201f', smoke: '#e8e4dc', blue: '#7fc8ff', shadow: '#2c2624' };
const T_SEAL = 0.14, T_VAN = 0.36, TB = [0.4, 0.49, 0.58, 0.67], T_LAND = 0.76, T_POP = 0.84, T_END = 1.2;   // the formation holds 0.76 - 0.84
// the clone places (stage feet: x toward the side he faced, y toward the camera) and the centre
const POS = [[-3.4, -0.4], [0.3, -2.8], [3.4, -0.6], [0.4, 2.1]];
const HOLD = 'hold';
const REST = [0.2, 0.5, -1.9];
const SEAL = [0.55, 0.02, -0.72];
const at = (C, i) => ({ x: C.x + (C.m || 1) * POS[i][0], y: C.y + POS[i][1] });
const SMOKE = ['#f4f0e8', '#bdb6aa', '#6a645c'];
const SMOKE_D = ['#5a524a', '#332e2a', '#1a1614'];

export default {
  id: 'ninja', name: 'ninja.awaken', dur: T_END, tail: 1.3, pal: P,
  title: { t: 0.84, d: 0.34, text: 'NINJA', scale: 2, y: 0.8, pal: ['#ffffff', P.orange], bar: P.char },
  body: {
    // he faces a different way at every place (he is moving fast, every pose committed)
    face: [[0, 0.3], [T_VAN, 0.3], [TB[0], -1.3, HOLD], [TB[1], 2.6, HOLD], [TB[2], 1.3, HOLD], [TB[3], 0, HOLD], [T_LAND, 0.4, HOLD], [T_END, 0.3]],
    slide: [[0, [0, 0]], [T_VAN, [0, 0]], [TB[0], POS[0], HOLD], [TB[1], POS[1], HOLD], [TB[2], POS[2], HOLD], [TB[3], POS[3], HOLD], [T_LAND, [0, 0], HOLD]],
    crouch: [[0, 0.1], [T_SEAL, 0.45, 'out3'], [0.3, 0.72, 'io'], [T_VAN, 0.75], [TB[0], 0.75, HOLD], [TB[1], 0.4, HOLD], [TB[2], 0.95, HOLD], [TB[3], 0.25, HOLD], [T_LAND, 0.9, HOLD], [0.84, 0.82], [1.0, 0.3, 'out3'], [T_END, 0.12, 'io']],
    lift: [[0, 0], [TB[1] - 0.001, 0], [TB[1], 1.6, HOLD], [TB[2] - 0.001, 1.75], [TB[2], 0, HOLD]],
    lf: [[0, 0], [T_SEAL, 0.25, 'io'], [T_VAN, 0.3], [TB[0], 0.85, HOLD], [TB[1], -0.2, HOLD], [TB[2], 0.7, HOLD], [TB[3], 0.05, HOLD], [T_LAND, 0.55, HOLD], [1.0, 0.05, 'out3'], [T_END, 0]],
    lr: [[0, 0], [TB[0], 0.3, HOLD], [TB[1], 0, HOLD], [TB[2], -0.3, HOLD], [TB[3], 0, HOLD]],
    hip: [[0, 0], [TB[0], 0.4, HOLD], [TB[1], -0.2, HOLD], [TB[2], 0.3, HOLD], [TB[3], 0, HOLD], [T_LAND, 0.15, HOLD], [1.0, 0, 'out3']], hipFollow: 0.6,
    nod: [[0, 0], [T_SEAL, 0.35, 'io'], [T_VAN, 0.45], [TB[0], 0.1, HOLD], [TB[1], -0.3, HOLD], [TB[2], 0.5, HOLD], [TB[3], 0.3, HOLD], [T_LAND, 0.7, HOLD], [1.0, -0.1, 'out3'], [T_END, 0, 'io']],
    wide: [[0, 0.3], [T_SEAL, 0.6, 'io'], [TB[0], 0.95, HOLD], [TB[1], 0.2, HOLD], [TB[2], 0.85, HOLD], [TB[3], 0.4, HOLD], [T_LAND, 0.8, HOLD], [T_END, 0.35, 'io']],
    jit: [[0, 0], [0.28, 0.03], [T_VAN, 0, HOLD], [T_END, 0]],
    // the seal at the chest; then each place its own arms: thrown back in the lunge, out in the tuck, one hand on the
    // floor, back in the seal; at the landing the strong hand slaps the floor
    hS: [[0, REST], [T_SEAL, [0.45, 0.15, -1.0], 'out3'], [0.24, SEAL, 'io'], [T_VAN, SEAL], [TB[0], [-1.1, 0.5, -0.2], HOLD], [TB[1], [0.3, 1.4, 0.4], HOLD], [TB[2], [0.9, 0.5, -2.9], HOLD], [TB[3], SEAL, HOLD], [T_LAND, [0.7, 0.45, -2.95], HOLD], [0.84, [0.65, 0.5, -2.8]], [1.02, [0.3, 0.7, -1.6], 'out3'], [T_END, REST, 'io']],
    hW: [[0, REST], [T_SEAL, [0.45, 0.15, -1.0], 'out3'], [0.24, SEAL, 'io'], [T_VAN, SEAL], [TB[0], [-1.0, 0.45, -0.4], HOLD], [TB[1], [0.3, 1.4, 0.4], HOLD], [TB[2], [-0.4, 0.8, -1.2], HOLD], [TB[3], SEAL, HOLD], [T_LAND, [-0.3, 0.9, -1.0], HOLD], [1.02, [0.25, 0.6, -1.6], 'out3'], [T_END, REST, 'io']],
    pS: [[0, 1]], pW: [[0, 1]],
    // the weak foot steps out wide into the seal stance and plants (dust and a tap from that foot)
    fW: [[0, [-0.05, 0.5, 0]], [0.16, [-0.05, 0.5, 0]], [0.22, [-0.1, 0.75, 0.4], 'out3'], [0.28, [-0.15, 0.95, 0], 'in3'], [T_VAN, [-0.15, 0.95, 0]], [T_END, [-0.05, 0.5, 0], 'io']],
    fWon: [[0, 0], [0.12, 1], [T_VAN, 1], [T_VAN + 0.02, 0, HOLD]],
  },
  lens: {
    follow: 0.35, followZ: 0.3,
    z: [[0, 1], [0.1, 0.86, 'crit'], [T_SEAL, 0.88], [T_VAN - 0.01, 1.55, 'push'], [T_VAN, 1.2, HOLD], [0.72, 1.28], [T_LAND, 1.12, 'snap'], [T_POP, 1.16], [T_POP + 0.03, 1.7, 'snap'], [0.95, 1.5, 'crit'], [1.15, 1, 'io']],   // wide for the formation (all five in frame), the push on the pop
    target: [[0, 'hero'], [0.1, 'pair:defender', 'crit'], [T_SEAL, 'pair:defender'], [0.32, 'hero', 'io'], [T_VAN, 'spot', HOLD], [0.72, 'spot'], [T_LAND, 'hero', HOLD], [1.15, 'hero']],
    ox: [[0, 0], [T_END, 0]], oy: [[0, 0], [T_VAN, 0.04], [T_LAND, 0.06, HOLD], [1.1, 0]],
    roll: [[0, 0], [T_VAN, 0], [TB[0], -1.2, HOLD], [TB[1], 1.0, HOLD], [TB[2], -0.8, HOLD], [TB[3], 0.6, HOLD], [T_LAND, 0, HOLD], [T_LAND + 0.03, 1.6, 'snap'], [1.05, 0, 'out3']],
    fz: [[0, 3.0], [T_VAN, 2.6, 'io'], [T_LAND, 2.2, HOLD], [1.1, 3.0, 'io']],
  },
  shake: [{ t: T_LAND, amp: 1.6, f: 22, d: 12, f2: 34 }],
  kick: [{ t: 0.28, amp: 1.4, dir: 'down', f: 12 }, ...TB.map((t, i) => ({ t, amp: 1.6, dir: i % 2 ? 0.8 : -0.8, f: 14 })), { t: T_LAND, amp: 7, dir: 'down', f: 11, damp: 0.5, roll: 0.8 }],
  stage: {
    col: '#0a0706',
    dark: [[0, 0], [T_SEAL, 0.35, 'out3'], [T_VAN, 0.78, 'io'], [T_LAND - 0.01, 0.82], [T_LAND, 0.5, HOLD], [0.92, 0.62], [1.15, 0, 'io']],
    pool: [[0, 60], [T_VAN, 30, 'io'], [TB[0], 60, HOLD], [T_LAND, 30, HOLD], [0.9, 48], [T_END, 80]],
    // he is not there between places: the real body is hidden for the vanish frames (his copies carry the picture)
    heroA: [[0, 1], [T_VAN - 0.001, 1], [T_VAN, 0, HOLD], [TB[0] - 0.001, 0], [TB[0], 1, HOLD]],
    rimCol: P.orange, rim: [[0, 0], [T_SEAL, 0.4], [T_VAN, 0.9], [T_LAND, 1, HOLD], [1.0, 0.5], [T_END, 0]],
    floorCol: P.orange, floor: [[0, 0], [T_SEAL, 0.3], [T_VAN, 0.5], [T_LAND, 1, HOLD], [1.05, 0.3], [T_END, 0]],
    floorR: [[0, 1.2], [T_VAN, 2.0, 'io'], [T_LAND, 2.0], [T_LAND + 0.1, 6.5, 'out3'], [T_END, 5]],
    vignCol: '#060403', vign: [[0, 0], [T_SEAL, 0.5], [1.05, 0.5], [T_END, 0]],
  },
  // a quick, tight chakra lick: up in the seal, gone in the blinks, a burst on the landing
  aura: {
    k: [[0.1, 0], [0.3, 0.45, 'in'], [T_VAN, 0.5], [T_VAN + 0.01, 0, HOLD], [T_LAND, 0, HOLD], [T_LAND + 0.03, 1.0, 'snap'], [1.0, 0.3, 'out'], [T_END, 0, 'io']],
    h: 10, amp: 1.2, speed: 3.2, side: 2, w: 1, alpha: 0.75, cols: [P.core, P.gold, P.orange, P.crimson, P.char],
  },
  // (no flash, no flat frame, no radial lines: the climax is THE FORMATION - him and his four copies standing at once,
  // joined by a diamond of chakra on the floor, for 0.08 s, before they all pop; see the formation item)
  lines: [],
  plant: { only: 'W', sfx: 'live.ninja.tap', v: 0.7 },
  cues: [
    { t: 0.0, sfx: 'live.ninja.draw', v: 0.8 },
    { t: T_VAN, sfx: 'live.ninja.poof', v: 0.9 },
    ...TB.map((t, i) => ({ t, sfx: 'live.ninja.blink', v: 0.75, pitch: 1 + i * 0.07 })),
    // the shadow copies: the real body stamped where it stood at each place, charcoal, held until the landing
    // (held past the landing to the pop: the five of them stand at once - the formation)
    ...TB.map((t) => ({ t: t + 0.03, ghost: { col: P.shadow, tint: 0.72, life: T_POP - t - 0.03 + 0.02, hold: T_POP - t - 0.03, alpha: 0.85 }, at: t + 0.02 })),
    // one orange smear where he left from (the speed)
    ...TB.map((t, i) => ({ t: t + 0.005, ghost: { col: P.orange, tint: 0.8, life: 0.12, alpha: 0.5, add: true }, at: i ? TB[i - 1] + 0.02 : T_VAN - 0.02 })),
    { t: T_LAND, sfx: 'live.ninja.land', v: 1 },
  ],
  fx: [
    // -- anticipation: dark smoke drawn in round him, and the orange pool gathering under the seal
    { t: 0.12, d: T_VAN - 0.12, pass: 'split', tag: 'dust', fn: (g, lt, C) => g.dust({ x: C.x, y: C.y, lt, n: 10, seed: C.seed + 1, r0: [3, 4.5], r1: [0.6, 1.2], life: [0.18, 0.24], stagger: 0.06, size: [2, 3], cols: SMOKE_D, alpha: 0.5, rise: 0.3, split: true }) },
    { t: 0.1, d: T_VAN - 0.08, pass: 'ground', tag: 'ground', fn: (g, lt, C) => { const k = sat(lt / 0.15); g.pool({ x: C.x, y: C.y, r: lerp(0.6, 1.8, EASE.out3(sat(lt / 0.24))), col: P.orange, alpha: 0.3 * k, dither: true }); } },
    // -- the vanish: a white puff of smoke where he stood
    { t: T_VAN, d: 0.6, pass: 'split', tag: 'dust', fn: (g, lt, C) => g.dust({ x: C.x, y: C.y, lt, n: 12, seed: C.seed + 2, r0: [0.2, 0.6], r1: [1.6, 2.8], life: [0.3, 0.55], size: [3, 5], cols: SMOKE, alpha: 0.7, rise: 1.2, split: true }) },
    ...[0, 1, 2].map((k) => ({ t: T_VAN + k * 0.02, d: 0.5, pass: 'split', tag: 'mist', fn: (g, lt, C) => g.wisp({ x: C.x + (k - 1) * 0.6, y: C.y, z: 0.4, h: 18, w: 5, lt: lt + k, seed: C.seed + 20 + k, cols: SMOKE.slice().reverse(), alpha: 0.75 * (1 - sat(lt / 0.5)) }) })),
    // -- each blink: an orange streak along the floor between the two places, a small puff where he left
    ...TB.map((t, i) => ({ t, d: 0.36, pass: 'ground', tag: 'waves', fn: (g, lt, C) => { const a = i ? at(C, i - 1) : { x: C.x, y: C.y }, b = at(C, i); g.floorLine({ x0: a.x, y0: a.y, x1: b.x, y1: b.y, u: sat(lt / 0.03), col: lt < 0.06 ? P.core : P.orange, w: lt < 0.06 ? 2 : 1, alpha: 1 - sat((lt - 0.12) / 0.24), glow: P.orange }); } })),
    ...TB.map((t, i) => ({ t, d: 0.36, pass: 'split', tag: 'dust', fn: (g, lt, C) => { const a = i ? at(C, i - 1) : { x: C.x, y: C.y }; g.dust({ x: a.x, y: a.y, lt, n: 4, seed: C.seed + 30 + i, r0: [0.1, 0.4], r1: [0.8, 1.4], life: [0.2, 0.32], size: [2, 3], cols: SMOKE, alpha: 0.55, rise: 0.8, split: true }); } })),
    // -- THE FORMATION (0.76 - 0.84): he lands in the middle and for a breath all five stand at once - a diamond of
    // chakra drawn on the floor through the four copies, a spoke from each to him, a lit seal under every one
    { t: T_LAND, d: 0.26, pass: 'back', tag: 'energy', fn: (g, lt, C) => {
      const draw = 1 - Math.pow(1 - sat(lt / 0.03), 3), a = 1 - sat((lt - (T_POP - T_LAND)) / 0.16);
      for (let i = 0; i < 4; i++) {
        const p0 = at(C, i), q0 = at(C, (i + 1) % 4), K = 1.2, p = { x: C.x + (p0.x - C.x) * K, y: C.y + (p0.y - C.y) * K }, q = { x: C.x + (q0.x - C.x) * K, y: C.y + (q0.y - C.y) * K };
        g.floorLine({ x0: p.x, y0: p.y, x1: q.x, y1: q.y, u: draw, col: P.orange, w: 4, alpha: a * 0.7 });
        g.floorLine({ x0: p.x, y0: p.y, x1: q.x, y1: q.y, u: draw, col: lt < 0.03 ? P.core : P.gold, w: 2, alpha: a, glow: P.orange });
        g.floorLine({ x0: p.x, y0: p.y, x1: C.x, y1: C.y, u: draw, col: P.orange, w: 1, dash: 0.4, alpha: a * 0.85 });
        g.pool({ x: p.x, y: p.y, r: 0.75, col: P.orange, alpha: 0.5 * a, dither: true });
        g.ring({ x: p.x, y: p.y, r: 0.75, w: 1, col: P.gold, alpha: a });
      }
      g.ring({ x: C.x, y: C.y, r: 1.0, w: 2, col: P.core, alpha: a, kind: 'poly', n: 4, rot: 0 });
    } },
    // -- THE POP (0.84): four copies pop into white smoke together; their chakra rushes into him along the floor
    ...[0, 1, 2, 3].map((i) => ({ t: T_POP, d: 0.55, pass: 'split', tag: 'dust', fn: (g, lt, C) => { const a = at(C, i); g.dust({ x: a.x, y: a.y, lt, n: 7, seed: C.seed + 40 + i, r0: [0.2, 0.5], r1: [1.2, 2.2], life: [0.3, 0.5], size: [3, 4], cols: SMOKE, alpha: 0.75, rise: 1.4, split: true }); } })),
    { t: T_POP, d: 0.22, pass: 'ground', tag: 'waves', fn: (g, lt, C) => { for (let i = 0; i < 4; i++) { const a = at(C, i), u = EASE.in3(sat(lt / 0.1)); g.floorLine({ x0: a.x, y0: a.y, x1: lerp(a.x, C.x, u), y1: lerp(a.y, C.y, u), u: 1, col: P.gold, w: 2, alpha: 1 - sat((lt - 0.1) / 0.12), glow: P.orange }); } } },
    { t: T_LAND, d: 0.45, pass: 'split', tag: 'waves', fn: (g, lt, C) => g.wave({ x: C.x, y: C.y, lt, dur: 0.4, r0: 0.5, r1: 7, w0: 2, cols: [P.smoke, P.core, '#bdb6aa'], kind: 'dash', n: 16, frac: 0.6, rot: lt * 2, split: true }) },
    { t: T_LAND, d: 0.4, pass: 'split', tag: 'sparks', fn: (g, lt, C) => g.parts({ x: C.x, y: C.y, z: 0.3, lt, n: 16, seed: C.seed + 6, shape: 'ember', speed: [4, 10], up: [3, 7], grav: 16, drag: 2, life: [0.25, 0.4], size: [1, 2], cols: [P.core, P.gold, P.orange, P.crimson], split: true }) },
    { t: T_LAND, d: 0.5, pass: 'split', tag: 'dust', fn: (g, lt, C) => g.dust({ x: C.x, y: C.y, lt, n: 14, seed: C.seed + 5, r0: [0.4, 1], r1: [3, 5], life: [0.35, 0.5], size: [2, 4], cols: SMOKE, alpha: 0.6, rise: 0.9, split: true }) },
    { t: T_LAND, d: 0.3, pass: 'front', tag: 'light', fn: (g, lt, C) => { const k = 1 - sat(lt / 0.3); g.glow(C.x, C.y, 0.4, 36 * (0.5 + 0.5 * k), P.orange, 0.5 * k, 0.8, 4); } },
  ],
  sounds: {
    // air and wood: a drawn breath of wind, puffs, short whooshes rising in pitch, a wooden clack, a dry tap
    'live.ninja.draw': (s) => { s.sweep(500, 1600, 0.34, { gain: 0.06, q: 1.2, attack: 0.2 }); s.osc('sine', 330, 495, 0.3, { gain: 0.02, attack: 0.15 }); return 0.36; },
    'live.ninja.tap': (s) => { s.noise(0.02, { type: 'bandpass', f0: 1800, q: 3, gain: 0.25, attack: 0.0005 }); s.osc('sine', 160, 90, 0.025, { gain: 0.06 }); return 0.03; },
    'live.ninja.poof': (s) => { s.noise(0.22, { type: 'lowpass', f0: 900, f1: 300, gain: 0.22, attack: 0.004 }); s.noise(0.05, { type: 'highpass', f0: 3000, gain: 0.08 }); return 0.24; },
    'live.ninja.blink': (s) => { s.sweep(900, 3200, 0.07, { gain: 0.1, q: 1.6, attack: 0.01 }); s.noise(0.015, { type: 'bandpass', f0: 2400, q: 4, gain: 0.14, at: 0.05 }); return 0.09; },
    'live.ninja.land': (s) => {
      s.noise(0.02, { type: 'bandpass', f0: 1500, q: 4, gain: 0.45, attack: 0.0004 });                          // the clack
      for (let i = 0; i < 4; i++) s.noise(0.14, { type: 'lowpass', f0: 1000 - i * 120, f1: 300, gain: 0.12, attack: 0.003, at: 0.08 + i * 0.015 });   // four pops (the formation holds 0.08 s first)
      s.osc('sine', 120, 45, 0.3, { gain: 0.4, attack: 0.002 });
      return 0.35;
    },
  },
};

// ---------------------------------------------------------------- the ultimate overlay kit (registered from fx.js)
// Nine Tails is played, not watched: riding with him, chakra embers and a scorched patch under his feet; a blink
// leaves a puff and a streak; the finish is the clone pop of the Awakening at the place - six white puffs in a ring,
// six orange streaks rushing in to the centre, a charred scorch and a short column of fire (no ring burst, no glint).
const it = (t, d, pass, fn, tag) => ({ t, d, pass, fn, tag });
const ring6 = (b, i, r) => ({ x: b.x + Math.cos(i * 1.047 + 0.3) * r, y: b.y + Math.sin(i * 1.047 + 0.3) * r * 0.62 });
export function ultKit() {
  return {
    stage: { dark: 0.45, pool: 44, rim: 0.75, rimCol: P.orange, floor: 0.3, floorCol: P.orange },
    trail: { col: P.shadow, tint: 0.62, life: 0.3, alpha: 0.55 },
    fx: [
      { t: 0, pass: 'split', tag: 'sparks', fn: (g, lt, C) => { if (C.env > 0.03) g.parts({ x: C.hx, y: C.hy, z: [0.2, 1.5], lt, n: 8, seed: C.seed + 3, loop: 0.7, life: [0.4, 0.7], up: [2.5, 5], r: [0.3, 1.2], radial: false, shape: 'ember', size: [1, 2], cols: [P.core, P.gold, P.orange, P.crimson], alpha: C.env, split: true }); } },
      { t: 0, pass: 'ground', tag: 'waves', fn: (g, lt, C) => { if (C.env > 0.03) g.pool({ x: C.hx, y: C.hy, r: 1.4, col: '#3a1a08', alpha: 0.4 * C.env, dither: true }); } },
    ],
    start: () => [
      it(0, 0.6, 'split', (g, lt, C, b) => { for (let i = 0; i < 6; i++) { const p = ring6(b, i, 2.2); g.dust({ x: p.x, y: p.y, lt, n: 3, seed: b.seed + i, r0: [0.1, 0.3], r1: [0.8, 1.4], life: [0.3, 0.5], size: [3, 4], cols: SMOKE, alpha: 0.7, rise: 1.2, split: true }); } }, 'dust'),
      it(0, 0.5, 'split', (g, lt, C, b) => g.flames({ x: b.x, y: b.y, r: 1.0, n: 9, h: 3.4, seed: b.seed + 7, cols: [P.core, P.gold, P.orange, P.crimson], w: 2, amp: 2, speed: 3, k: lt < 0.12 ? lt / 0.12 : 1 - sat((lt - 0.12) / 0.38), split: true }), 'energy'),
    ],
    step: () => [it(0, 0.4, 'split', (g, lt, C, b) => g.dust({ x: b.x, y: b.y, lt, n: 3, seed: b.seed + 2, r0: [0.1, 0.3], r1: [0.6, 1.1], life: [0.2, 0.35], size: [2, 3], cols: SMOKE, alpha: 0.55, rise: 0.8, split: true }), 'dust')],
    hit: () => [
      it(0, 0.3, 'ground', (g, lt, C, b) => { for (let i = 0; i < 3; i++) { const p = ring6(b, i * 2, 3), u = EASE.in3(sat(lt / 0.12)); g.floorLine({ x0: p.x, y0: p.y, x1: lerp(p.x, b.x, u), y1: lerp(p.y, b.y, u), u: 1, col: P.gold, w: 1, alpha: 1 - sat((lt - 0.12) / 0.18), glow: P.orange }); } }, 'waves'),
      it(0, 0.4, 'split', (g, lt, C, b) => g.dust({ x: b.x, y: b.y, lt, n: 5, seed: b.seed + 3, r0: [0.2, 0.4], r1: [1, 1.8], life: [0.25, 0.4], size: [3, 4], cols: SMOKE, alpha: 0.65, rise: 1, split: true }), 'dust'),
    ],
    finish: () => [
      it(0, 0.6, 'split', (g, lt, C, b) => { for (let i = 0; i < 6; i++) { const p = ring6(b, i, 3.2); g.dust({ x: p.x, y: p.y, lt, n: 5, seed: b.seed + 10 + i, r0: [0.1, 0.4], r1: [1, 2], life: [0.35, 0.55], size: [3, 5], cols: SMOKE, alpha: 0.8, rise: 1.4, split: true }); } }, 'dust'),
      it(0, 0.3, 'ground', (g, lt, C, b) => { for (let i = 0; i < 6; i++) { const p = ring6(b, i, 3.2), u = EASE.in3(sat(lt / 0.12)); g.floorLine({ x0: p.x, y0: p.y, x1: lerp(p.x, b.x, u), y1: lerp(p.y, b.y, u), u: 1, col: P.gold, w: 2, alpha: 1 - sat((lt - 0.14) / 0.16), glow: P.orange }); } }, 'waves'),
      it(0.1, 2.2, 'ground', (g, lt, C, b) => { const a = 1 - sat((lt - 1.4) / 0.8); g.pool({ x: b.x, y: b.y, r: 2.2, col: '#2a1408', alpha: 0.55 * a, dither: true }); g.pool({ x: b.x, y: b.y, r: 1.1, col: P.crimson, alpha: 0.35 * a * (1 - sat(lt / 0.8)), dither: true }); }, 'ground'),
      it(0.1, 0.6, 'split', (g, lt, C, b) => g.flames({ x: b.x, y: b.y, r: 0.9, n: 10, h: 4.5, seed: b.seed + 11, cols: [P.core, P.gold, P.orange, P.crimson], w: 2, amp: 2.4, speed: 3.4, k: lt < 0.1 ? lt / 0.1 : 1 - sat((lt - 0.1) / 0.5), split: true }), 'energy'),
      it(0.1, 0.7, 'split', (g, lt, C, b) => g.parts({ x: b.x, y: b.y, z: 0.4, lt, n: 18, seed: b.seed + 12, shape: 'ember', speed: [3, 9], up: [4, 9], grav: 12, drag: 1.5, life: [0.4, 0.7], size: [1, 2], cols: [P.core, P.gold, P.orange, P.crimson], split: true }), 'sparks'),
    ],
    dash: () => [
      it(0, 0.3, 'ground', (g, lt, C, b) => g.floorLine({ x0: b.x, y0: b.y, x1: b.x1, y1: b.y1, u: 1, col: P.orange, w: 1, dash: 0.8, alpha: 1 - sat(lt / 0.3), glow: P.orange }), 'waves'),
      it(0, 0.45, 'split', (g, lt, C, b) => g.dust({ x: b.x, y: b.y, lt, n: 5, seed: b.seed + 4, r0: [0.1, 0.4], r1: [0.8, 1.6], life: [0.25, 0.4], size: [3, 4], cols: SMOKE, alpha: 0.7, rise: 1.1, split: true }), 'dust'),
    ],
  };
}
