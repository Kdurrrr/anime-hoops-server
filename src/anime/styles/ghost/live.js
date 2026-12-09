// GHOST's Awakening, "WAZZZZZUUUUUPPPP!!!!", with the real player (live cinematic; registered by index.js through
// registerLiveScript, script id = the Style id, length = the room's hold, AWAKEN.hold), and his live ultimate kit
// (Incoming Call; registered from fx.js).
// (q14) The idea: A CALL, AND BEING THERE AND NOT THERE. The court goes cold. A phone rings - three times - and he
// lifts his hand to his ear. On every ring the picture CUTS closer and he is not where he was: he has slipped a step
// aside, his last place left standing as a pale copy of himself, and he is thinner each time (a flicker, then less of
// him). By the third ring he is a green outline in the dark and the mist is at his knees. He picks up: the copies rush
// back INTO him, he is solid at once, head back, arms wide - and the shout goes down the line as great curved signal
// arcs out of his head both ways, tearing the mist off the floor. No face, no mask, no figure, no drawn phone: the real
// body, his own copies, signal arcs, mist. (The game's cutscene is a phone call, request s.9; its mask is NOT drawn.)
// Distinct from Eclipse (shadow doubles) and Ninja (smoke clones): his copies are the places he WAS, left by a ring.
//
// Six phases (3.0 s = AWAKEN.hold):
//   ESTABLISHMENT 0 - 0.4    wide on him and the defender ('pair:defender', z 0.86): the light goes cold
//   ANTICIPATION  0.4 - 1.55 three rings (0.4, 0.95, 1.5): each one a CUT closer and a dutch tilt the other way; he
//                            slips a step aside each time (his last place stays as a copy) and thins
//   ESCALATION    1.55 - 2.1 the silence after the third ring: an outline in the dark, the mist at his knees, the
//                            camera creeping in on the hand at his ear, a breath
//   CLIMAX        2.1        he picks up: the copies rush into him, solid, head back and arms wide, a hard cut WIDE,
//                            a kick back, the signal arcs out of his head both ways, the mist torn off the floor
//   AFTERMATH     2.1 - 2.6  the title; cold wisps peel off his shoulders; the frame opens on the defender
//   RETURN        2.6 - 3.0  the arcs and mist thin out, light and camera home
import { sat, lerp, EASE, TAU, hsh } from '../../live/kit.js';

const P = { core: '#f0fff7', hot: '#ccffe6', mid: '#78ffb5', deep: '#2f8f66', dark: '#18362b', ink: '#05100c', bright: '#ccffe6' };
const MIST = ['#ccffe6', '#78ffb5', '#2f8f66'];
const HOLD = 'hold';
const R1 = 0.4, R2 = 0.95, R3 = 1.5, T_PICK = 2.1, T_BACK = 2.6, DUR = 3.0;
// where he has slipped to after each ring (stage frame: x toward the side he faced, y toward the camera), ft
const S0 = [0, 0], S1 = [0.95, 0.15], S2 = [-0.85, -0.1], S3 = [0.55, 0.35];
const J0 = {}, J1 = {};
const jt = (C, name, out, z = 4) => (C.joint ? C.joint(name, out) : ((out.x = C.hx), (out.y = C.hy), (out.z = z), out));
// the phone signal: n nested curved arcs opening outward from (x, y, z) on one side (dir +1 / -1), camera-facing
function signal(g, x, y, z, dir, u, n, R, cols, a, w = 1) {
  for (let i = 0; i < n; i++) {
    const v = sat(u * 1.15 - i * 0.12); if (v <= 0 || v >= 1) continue;
    const r = (0.35 + R * EASE.out3(v)) * (1 + i * 0.12);
    const sp = 1.1 - 0.3 * v;
    g.curved({ x, y, z, r, a0: (dir > 0 ? 0 : Math.PI) - sp / 2, span: sp, w: Math.max(1, w - (i > 1)), sq: 1, col: cols[Math.min(cols.length - 1, i)], alpha: a * (1 - v) });
  }
}
// a ring: the signal at the real hand at his ear, both ways, three short pulses (the buzz)
const ringFx = (t, i) => ({ t, d: 0.5, pass: 'front', tag: 'waves', fn: (g, lt, C) => {
  const h = jt(C, 'handS', J0, 5.4);
  for (let k = 0; k < 3; k++) { const u = (lt - k * 0.1) / 0.32; if (u <= 0 || u >= 1) continue; signal(g, h.x, h.y, h.z + 0.2, 1, u, 2, 1.1 + i * 0.25, [P.core, P.mid], 0.9); signal(g, h.x, h.y, h.z + 0.2, -1, u, 2, 0.7 + i * 0.2, [P.hot, P.deep], 0.6); }
} });

export default {
  id: 'ghost', name: 'ghost.wazzup', dur: DUR, tail: 2.0, pal: P,
  title: { t: T_PICK + 0.1, d: 0.75, text: 'WAZZZZZUUUUUPPPP!!!!', scale: 2, y: 0.8, pal: ['#ffffff', P.mid], bar: P.deep },

  // ---------------------------------------------------------------- the body: listening; slipping; the answer
  body: {
    face: [[0, 0.2], [R1, 0.1, 'io'], [R2, -0.15, 'io'], [R3, 0.2, 'io'], [T_PICK - 0.1, 0.05], [T_PICK, 0.0, 'snap'], [DUR, 0.2, 'io']],
    slide: [[0, S0], [R1 + 0.06, S0], [R1 + 0.07, S1, HOLD], [R2 + 0.07, S2, HOLD], [R3 + 0.07, S3, HOLD], [T_PICK, S0, HOLD], [DUR, S0]],
    crouch: [[0, 0.1], [R1, 0.15, 'io'], [R3, 0.22, 'io'], [T_PICK - 0.05, 0.3, 'io'], [T_PICK, 0.45, 'snap'], [T_BACK, 0.25, 'out3'], [DUR, 0.1, 'io']],
    // listening: the head tilts into the hand; at the answer it is thrown back
    nod: [[0, 0.1], [R1, 0.2, 'io'], [R2, 0.3, 'io'], [R3, 0.45, 'io'], [T_PICK - 0.04, 0.5], [T_PICK, -0.6, 'snap'], [T_BACK, -0.2, 'out3'], [DUR, 0.05, 'io']],
    lr: [[0, 0], [R1 + 0.07, 0.12, 'snap'], [R2 + 0.07, -0.1, 'snap'], [R3 + 0.07, 0.15, 'snap'], [T_PICK, 0, 'snap'], [DUR, 0]],
    lf: [[0, 0], [R3, 0.1, 'io'], [T_PICK - 0.04, 0.12], [T_PICK, -0.3, 'snap'], [T_BACK, -0.1, 'out3'], [DUR, 0, 'io']],
    hip: [[0, 0], [R1 + 0.07, 0.15, 'snap'], [R2 + 0.07, -0.15, 'snap'], [R3 + 0.07, 0.12, 'snap'], [T_PICK, 0, 'snap'], [DUR, 0]],
    lift: [[0, 0], [R2, 0.1, 'io'], [1.95, 0.35, 'io'], [T_PICK - 0.01, 0.35], [T_PICK, 0, 'snap'], [DUR, 0]],          // (he floats as he thins)
    wide: [[0, 0.15], [T_PICK - 0.01, 0.15], [T_PICK, 0.75, 'snap'], [T_BACK, 0.45, 'out3'], [DUR, 0.2, 'io']],
    // the strong hand comes up to the ear (holding a call); at the answer both arms fly out wide
    hS: [[0, [0.2, 0.5, -1.9]], [R1 - 0.2, [0.2, 0.5, -1.9]], [R1 + 0.25, [0.15, 0.5, 0.65], 'out3'], [T_PICK - 0.05, [0.12, 0.45, 0.75]], [T_PICK, [0.35, 1.5, 0.3], 'snap'], [T_BACK, [0.4, 1.1, -0.6], 'out3'], [DUR, [0.2, 0.5, -1.9], 'io']],
    hW: [[0, [0.2, 0.5, -1.9]], [T_PICK - 0.05, [0.1, 0.45, -1.95]], [T_PICK, [0.35, 1.5, 0.2], 'snap'], [T_BACK, [0.4, 1.1, -0.7], 'out3'], [DUR, [0.2, 0.5, -1.9], 'io']],
    pS: [[0, 1]], pW: [[0, 1]],
    fS: [[0, [0.05, 0.5, 0]], [T_PICK, [0.4, 0.85, 0], HOLD], [T_BACK, [0.3, 0.65, 0], 'io'], [DUR, [0.05, 0.5, 0], 'io']],
    fW: [[0, [-0.05, 0.5, 0]], [T_PICK, [-0.35, 0.85, 0], HOLD], [T_BACK, [-0.25, 0.65, 0], 'io'], [DUR, [-0.05, 0.5, 0], 'io']],
    fSon: [[0, 0], [0.3, 1], [2.8, 1], [DUR, 0]], fWon: [[0, 0], [0.3, 1], [2.8, 1], [DUR, 0]],
  },

  // ---------------------------------------------------------------- the camera: wide; a CUT closer on every ring; the hard cut wide on the answer
  lens: {
    follow: 0.55,
    z: [[0, 1], [0.3, 0.86, 'crit'], [R1 + 0.06, 0.87], [R1 + 0.07, 1.18, HOLD], [R2 + 0.07, 1.42, HOLD], [R3 + 0.07, 1.68, HOLD], [T_PICK - 0.02, 1.86, 'push'], [T_PICK, 1.02, HOLD], [2.35, 1.12, 'crit'], [T_BACK + 0.05, 0.98, 'io'], [DUR - 0.05, 1, 'io']],
    target: [[0, 'hero'], [0.3, 'pair:defender', 'crit'], [R1 + 0.06, 'pair:defender'], [R1 + 0.07, 'hero', HOLD], [2.35, 'hero'], [T_BACK, 'pair:defender', 'crit'], [2.8, 'pair:defender'], [DUR - 0.06, 'hero', 'io']],
    ox: [[0, 0], [R1 + 0.07, 0.05, HOLD], [R2 + 0.07, -0.06, HOLD], [R3 + 0.07, 0.04, HOLD], [T_PICK, 0, HOLD], [DUR, 0]],
    oy: [[0, 0], [R3 + 0.07, 0.04, HOLD], [T_PICK, 0, HOLD], [DUR, 0]],
    roll: [[0, 0], [R1 + 0.07, 1.4, HOLD], [R2 + 0.07, -2.0, HOLD], [R3 + 0.07, 2.4, HOLD], [T_PICK - 0.02, 3.2, 'io'], [T_PICK, 0, HOLD], [DUR, 0]],
    fz: [[0, 3.3], [R1 + 0.07, 3.8, HOLD], [R2 + 0.07, 4.3, HOLD], [R3 + 0.07, 4.9, HOLD], [T_PICK - 0.02, 5.1], [T_PICK, 3.2, HOLD], [DUR, 3.3]],
  },
  kick: [{ t: R1 + 0.07, amp: 1.5, dir: 'side', f: 12 }, { t: R2 + 0.07, amp: 1.5, dir: -Math.PI / 2, f: 12 }, { t: R3 + 0.07, amp: 1.8, dir: 'side', f: 12 }, { t: T_PICK, amp: 9, dir: 'back', f: 8, damp: 0.5, roll: 1.5 }],
  shake: [{ t: T_PICK + 0.02, amp: 1.6, f: 19, d: 8 }],

  // ---------------------------------------------------------------- light: a cold, dark house; then he answers
  stage: {
    col: '#030a07',
    dark: [[0, 0], [0.35, 0.6, 'io'], [R1 + 0.07, 0.72, HOLD], [R2 + 0.07, 0.82, HOLD], [R3 + 0.07, 0.9, HOLD], [T_PICK - 0.02, 0.94], [T_PICK, 0.6, HOLD], [T_BACK, 0.55], [DUR - 0.04, 0, 'io']],
    pool: [[0, 80], [0.35, 44, 'io'], [R2, 32], [R3, 22, 'io'], [T_PICK - 0.02, 12], [T_PICK, 56, HOLD], [T_BACK, 50], [DUR - 0.04, 90]],
    mono: [[0, 0], [0.35, 0.55, 'io'], [DUR - 0.3, 0.55], [DUR - 0.04, 0, 'io']],
    bars: [[0, 0], [0.4, 0.1, 'io'], [DUR - 0.3, 0.1], [DUR - 0.04, 0, 'io']],
    wash: { col: '#e4fff2', a: [[0, 0], [T_PICK - 0.001, 0], [T_PICK, 0.35, HOLD], [T_PICK + 0.05, 0, 'out']] },
    rimCol: P.mid, rim: [[0, 0], [R1, 0.5], [R2, 0.75], [R3, 1], [T_PICK, 1, HOLD], [T_BACK, 0.5], [DUR - 0.04, 0]],
    // a flicker on every ring (gone for a frame), and less of him each time; solid at once on the answer
    heroA: [[0, 1], [R1 + 0.06, 1], [R1 + 0.07, 0.1, HOLD], [R1 + 0.12, 0.8, HOLD], [R2 + 0.07, 0.05, HOLD], [R2 + 0.12, 0.55, HOLD], [R3 + 0.07, 0.05, HOLD], [R3 + 0.12, 0.35, HOLD], [1.95, 0.22, 'io'], [T_PICK - 0.01, 0.22], [T_PICK, 1, HOLD]],
    heroTint: '#0c2a1e', heroTintA: [[0, 0], [R2, 0.25, 'io'], [1.9, 0.5, 'io'], [T_PICK - 0.01, 0.5], [T_PICK, 0, HOLD]],
    floorCol: P.mid, floor: [[0, 0], [R1, 0.15], [R3, 0.25], [T_PICK, 0.55, HOLD], [2.8, 0.2], [DUR, 0]],
    floorR: [[0, 3], [T_PICK, 6, HOLD], [DUR, 4]],
    vignCol: '#010604', vign: [[0, 0], [0.4, 0.75, 'io'], [DUR - 0.3, 0.75], [DUR - 0.04, 0, 'io']],
  },
  aura: {
    k: [[0, 0], [R1, 0.15], [R3, 0.2], [T_PICK - 0.01, 0.1], [T_PICK, 1.2, HOLD], [T_BACK, 0.75], [DUR - 0.05, 0, 'io']],
    h: 16, amp: 3.4, speed: 0.4, side: 3, w: 1, alpha: 0.75, cols: [P.core, P.hot, P.mid, P.deep, P.dark],
  },
  plant: { sfx: 'live.ghost.step', v: 0.5 },

  cues: [
    { t: 0.0, sfx: 'live.ghost.hush', v: 0.9 },
    { t: R1, sfx: 'live.ghost.ring', v: 0.8 },
    { t: R2, sfx: 'live.ghost.ring', v: 0.75, pitch: 0.97 },
    { t: R3, sfx: 'live.ghost.ring', v: 0.7, pitch: 0.94 },
    // every ring: the place he was stays standing as a pale copy of him (stamped just before the slip)
    { t: R1 + 0.07, sfx: 'live.ghost.slip', v: 0.6 },
    { t: R1 + 0.07, ghost: { col: P.hot, tint: 0.55, life: 1.6, alpha: 0.55, hold: 0.2 }, at: R1 + 0.05 },
    { t: R2 + 0.07, sfx: 'live.ghost.slip', v: 0.6, pitch: 0.92 },
    { t: R2 + 0.07, ghost: { col: P.mid, tint: 0.6, life: 1.05, alpha: 0.5, hold: 0.2 }, at: R2 + 0.05 },
    { t: R3 + 0.07, sfx: 'live.ghost.slip', v: 0.6, pitch: 0.85 },
    { t: R3 + 0.07, ghost: { col: P.deep, tint: 0.65, life: 0.5, alpha: 0.5, hold: 0.1 }, at: R3 + 0.05 },
    { t: 1.85, sfx: 'live.ghost.breath', v: 0.7 },
    { t: T_PICK, sfx: 'live.ghost.pick', v: 1 },
    // the answer: the copies rush back into him from the three places (each starts where it stood and closes on him)
    ...[S1, S2, S3].map((s, i) => ({ t: T_PICK, ghost: { col: [P.hot, P.mid, P.deep][i], tint: 0.6, life: 0.16, alpha: 0.6, vx: -s[0] / 0.16, vy: -s[1] / 0.16, add: true }, at: [R1, R2, R3][i] + 0.1 })),
    { t: T_PICK + 0.3, sfx: 'live.ghost.after', v: 0.6 },
  ],

  // ---------------------------------------------------------------- effects (signal arcs, mist, copies' marks, wisps)
  fx: [
    // -- the rings: the signal at the real hand at his ear, and a thin dashed ripple at his feet that tightens
    ...[R1, R2, R3].map((t, i) => ringFx(t, i)),
    ...[R1, R2, R3].map((t, i) => ({ t, d: 0.6, pass: 'ground', tag: 'waves', fn: (g, lt, C) => g.ring({ x: C.hx, y: C.hy, r: lerp(3.4 - i * 0.6, 1.2, EASE.out3(sat(lt / 0.5))), w: 1, col: P.mid, alpha: 0.7 * (1 - sat(lt / 0.6)), kind: 'dash', n: 18, frac: 0.5, rot: lt * 2 }) })),
    // -- the mist creeps in from far out and settles round his knees (it rises as he thins)
    { t: 0.2, d: T_PICK - 0.2, pass: 'split', tag: 'mist', fn: (g, lt, C) => g.mist({ x: C.x, y: C.y, lt, n: 22, seed: C.seed + 1, r: [1.5, 8], z: [0.1, 0.6 + 1.2 * sat(lt / 1.6)], w: [9, 22], cols: MIST, alpha: 0.7 * sat(lt / 0.8), drift: 0.8, span: 12, pull: 1 - 0.45 * sat((lt - 0.5) / 1.2), split: true }) },
    // -- wisps lift off his outline as he thins (thin vertical lights), more after every ring
    { t: R2, d: T_PICK - R2, pass: 'split', tag: 'sparks', fn: (g, lt, C) => g.parts({ x: C.hx, y: C.hy, lt, n: 16, seed: C.seed + 2, shape: 'vline', radial: false, r: [0.3, 1.4], z: [1, 6], up: [1.2, 2.8], turb: 0.15, life: [0.7, 1.2], loop: 0.9, len: 4, size: 1, cols: [P.core, P.hot, P.mid, P.deep], glow: P.deep, glowK: 0.5, split: true }) },
    // -- the silence: the hand at his ear glows faintly (the line is open), small static dots round it
    { t: R3 + 0.3, d: T_PICK - R3 - 0.3, pass: 'front', tag: 'energy', fn: (g, lt, C) => { const h = jt(C, 'handS', J0, 5.4); g.parts({ x: h.x, y: h.y, z: h.z, lt, n: 8, seed: C.seed + 3, shape: 'px', radial: false, r: [0.2, 0.7], speed: 0, up: [-0.2, 0.2], life: [0.08, 0.16], loop: 0.12, size: 1, cols: [P.core, P.mid] }); } },

    // -- THE ANSWER (T_PICK): the shout down the line - great curved signal arcs out of his head both ways, four deep
    { t: T_PICK, d: 0.9, pass: 'front', tag: 'waves', fn: (g, lt, C) => { const hd = jt(C, 'head', J0, 5.6); for (const d of [1, -1]) signal(g, hd.x, hd.y, hd.z, d, lt / 0.8, 4, 5.5, [P.core, P.hot, P.mid, P.deep], 1, 2); } },
    { t: T_PICK + 0.12, d: 0.9, pass: 'back', tag: 'waves', fn: (g, lt, C) => { const hd = jt(C, 'head', J0, 5.6); for (const d of [1, -1]) signal(g, hd.x, hd.y, hd.z + 0.4, d, lt / 0.8, 3, 7, [P.mid, P.deep, P.dark], 0.6, 1); } },
    // -- the mist torn off the floor: wisps blown outward from him, low and fast, and cold dust along the boards
    { t: T_PICK, d: 0.9, pass: 'split', tag: 'mist', fn: (g, lt, C) => g.parts({ x: C.x, y: C.y, z: [0.2, 1.4], lt, n: 22, seed: C.seed + 4, shape: 'wisp', r: [0.6, 1.6], speed: [7, 13], up: [0, 1.2], drag: 2.6, life: [0.5, 0.85], size: [2, 3], alphaC: [1, 0.8, 0.4, 0], cols: [P.hot, P.mid, P.deep], dark: P.dark, core: P.core, split: true }) },
    { t: T_PICK, d: 0.8, pass: 'split', tag: 'dust', fn: (g, lt, C) => g.dust({ x: C.x, y: C.y, lt, n: 16, seed: C.seed + 5, r0: [0.4, 1], r1: [4, 6.5], life: [0.45, 0.75], size: [2, 3], cols: ['#d8fff0', '#5aa888', '#18362b'], alpha: 0.5, rise: 0.12, split: true }) },
    // -- the three places he stood: a cold footprint of mist at each, drawn in by the answer
    ...[S1, S2, S3].map((s, i) => ({ t: [R1, R2, R3][i] + 0.07, d: T_PICK - [R1, R2, R3][i] + 0.05, pass: 'ground', tag: 'ground', fn: (g, lt, C) => {
      const T = lt + [R1, R2, R3][i] + 0.07, k = T < T_PICK ? 1 : 1 - sat((T - T_PICK) / 0.05), sx = s[0] * (C.m || 1);
      g.pool({ x: C.x + sx, y: C.y + s[1], r: 1.1, col: P.deep, alpha: 0.35 * k * sat(lt / 0.1), dither: true });
    } })),
    // -- after: cold wisps peel off his shoulders (the spectral flame), the mist rolls away
    { t: T_PICK + 0.05, d: DUR - T_PICK + 0.5, pass: 'split', tag: 'aura', fn: (g, lt, C) => { for (const sd of ['shS', 'shW']) { const j = jt(C, sd, J1, 4.6), u = lt % 0.5, k = 1 - sat((lt - 0.7) / 0.5); g.wisp({ x: j.x, y: j.y, z: j.z + 0.3 + u * 1.2, h: 14, w: 3, lt: lt + (sd === 'shW' ? 0.25 : 0), seed: C.seed + (sd === 'shW' ? 7 : 6), cols: [P.dark, P.mid, P.core], alpha: 0.85 * k * (1 - u / 0.5) }); } } },
    { t: T_PICK, d: 2.4, pass: 'split', tag: 'mist', fn: (g, lt, C) => g.mist({ x: C.x, y: C.y, lt, n: 20, seed: C.seed + 8, r: [0.8, 3 + 6 * sat(lt / 1.0)], z: [0.1, 1.0], w: [9, 20], cols: MIST, alpha: 0.75 * sat(lt / 0.1) * (1 - sat((lt - 1.2) / 1.0)), drift: 1.4, span: 11, split: true }) },
  ],

  // the timbre: hollow and breathy - a cold hush, a two-tone ring, a whisper on each slip, a breath, the pick-up click
  // and the shout as a hollow formant sweep (no thump), a hiss after
  sounds: {
    'live.ghost.hush': (s) => { s.osc('sine', 52, 46, 1.6, { gain: 0.1, attack: 0.6 }); s.noise(1.6, { type: 'bandpass', f0: 420, f1: 300, q: 1.2, gain: 0.05, attack: 0.8 }); return 1.7; },
    'live.ghost.ring': (s) => {
      for (let i = 0; i < 4; i++) { s.osc('sine', 1180, 1175, 0.05, { gain: 0.05, at: i * 0.075 }); s.osc('sine', 1480, 1470, 0.05, { gain: 0.04, at: i * 0.075 + 0.0375 }); }
      s.osc('sine', 300, 280, 0.35, { gain: 0.03, attack: 0.05 });
      return 0.4;
    },
    'live.ghost.slip': (s) => { s.noise(0.22, { type: 'bandpass', f0: 2600, f1: 700, q: 3, gain: 0.07, attack: 0.01 }); s.osc('sine', 660, 330, 0.18, { gain: 0.015 }); return 0.24; },
    'live.ghost.step': (s) => { s.noise(0.03, { type: 'bandpass', f0: 600, q: 1.5, gain: 0.05, attack: 0.002 }); s.osc('sine', 180, 120, 0.05, { gain: 0.02 }); return 0.06; },
    'live.ghost.breath': (s) => { s.noise(0.32, { type: 'bandpass', f0: 1600, f1: 900, q: 2.5, gain: 0.07, attack: 0.14 }); s.osc('sine', 140, 110, 0.3, { gain: 0.03, attack: 0.1 }); return 0.34; },
    'live.ghost.pick': (s) => {
      s.noise(0.008, { type: 'highpass', f0: 4200, gain: 0.35, attack: 0.0004 });                         // the click of the line
      s.noise(0.7, { type: 'bandpass', f0: 500, f1: 1400, q: 4, gain: 0.16, attack: 0.03, at: 0.02 });    // the shout: a hollow "waa-" formant rising
      s.noise(0.7, { type: 'bandpass', f0: 1100, f1: 2600, q: 5, gain: 0.08, attack: 0.03, at: 0.02 });
      const v = s.osc('sawtooth', 147, 196, 0.7, { gain: 0.04, lp: 900, attack: 0.04, at: 0.02 }); s.trem(v, 7, 0.4);
      s.sweep(3800, 500, 0.5, { gain: 0.07, q: 1.4, at: 0.05 });
      return 0.8;
    },
    'live.ghost.after': (s) => { s.noise(0.9, { type: 'bandpass', f0: 2400, f1: 1200, q: 3, gain: 0.04, attack: 0.3 }); s.osc('sine', 330, 247, 0.8, { gain: 0.025, attack: 0.25 }); return 0.95; },
    // (the ult) the line going dead along a blink, and the hang-up
    'live.ghost.line': (s) => { s.osc('square', 425, 425, 0.12, { gain: 0.02, lp: 1200 }); s.noise(0.2, { type: 'bandpass', f0: 1800, f1: 600, q: 4, gain: 0.05 }); return 0.22; },
  },
};

// ---------------------------------------------------------------- the ultimate overlay (Incoming Call)
// The call is played, not watched: from anywhere, the holder's phone rings, Ghost appears beside him and takes the ball.
// Riding with him: a cold mist at his feet and a short trail of his own pale copies. The start: the signal at his hand
// (the call goes out). The blink to the holder: a phone LINE between the two places - a waveform that dies to a flat
// line - with a cold footprint of mist at both ends. The take: the HANG-UP - the mist rushes into the point, three
// thin wisps rise and a dashed ring CLOSES on it (no burst, no shards, no glint).
const it = (t, d, pass, fn, tag) => ({ t, d, pass, fn, tag });
export function ultKit() {
  return {
    stage: { dark: 0.5, pool: 40, rim: 0.85, rimCol: P.mid, floor: 0.22, floorCol: P.deep },
    trail: { col: P.mid, tint: 0.65, life: 0.45, alpha: 0.4 },
    fx: [{ t: 0, pass: 'split', tag: 'mist', fn: (g, lt, C) => { if (C.env > 0.03) g.mist({ x: C.hx, y: C.hy, lt, n: 8, seed: C.seed + 2, r: [0.5, 1.8], z: [0.05, 0.6], w: [8, 14], cols: MIST, alpha: 0.55 * C.env, drift: 0.5, span: 4, split: true }); } }],
    start: () => [it(0, 0.8, 'front', (g, lt, C, b) => { const h = g.jointAt(C.who, 'hand', C.s || 1) || { x: b.x, y: b.y, z: 4 }; for (let k = 0; k < 3; k++) { const u = (lt - k * 0.16) / 0.4; if (u > 0 && u < 1) { signal(g, h.x, h.y, h.z, 1, u, 3, 2, [P.core, P.mid, P.deep], 0.9); signal(g, h.x, h.y, h.z, -1, u, 2, 1.4, [P.hot, P.deep], 0.6); } } }, 'waves')],
    step: () => [it(0, 0.5, 'ground', (g, lt, C, b) => g.pool({ x: b.x, y: b.y, r: 0.9, col: P.deep, alpha: 0.35 * (1 - sat(lt / 0.5)), dither: true }), 'ground')],
    hit: () => [it(0, 0.6, 'split', (g, lt, C, b) => g.parts({ x: b.x, y: b.y, z: [0.3, 2.5], lt, n: 12, seed: b.seed + 1, shape: 'wisp', radial: false, r: [2, 3.5], speed: 0, attract: { x: b.x, y: b.y, z: 2, k: 6 }, life: [0.4, 0.6], size: [2, 3], cols: [P.hot, P.mid, P.deep], dark: P.dark, split: true }), 'mist')],
    finish: () => [
      // the mist rushes in to the point
      it(0, 0.6, 'split', (g, lt, C, b) => g.parts({ x: b.x, y: b.y, z: [0.2, 1.4], lt, n: 18, seed: b.seed + 2, shape: 'wisp', radial: false, r: [3, 5.5], speed: 0, attract: { x: b.x, y: b.y, z: 1, k: 7 }, life: [0.45, 0.6], size: [2, 3], alphaC: [0.3, 1, 1, 0], cols: [P.hot, P.mid, P.deep], dark: P.dark, split: true }), 'mist'),
      // a dashed ring CLOSING on it (the hang-up), twice
      ...[0, 0.12].map((t0, i) => it(t0, 0.45, 'ground', (g, lt, C, b) => g.ring({ x: b.x, y: b.y, r: lerp(4.5 - i, 0.4, EASE.in3(sat(lt / 0.4))), w: 1, col: i ? P.deep : P.mid, alpha: 0.85 * sat(lt / 0.06), kind: 'dash', n: 20, frac: 0.5, rot: -lt * 3 }), 'waves')),
      // three thin wisps rising off the point afterwards
      it(0.35, 1.1, 'split', (g, lt, C, b) => { for (let i = 0; i < 3; i++) { const a = (i / 3) * TAU + 0.6, k = 1 - sat((lt - 0.6) / 0.5); g.wisp({ x: b.x + Math.cos(a) * 0.6, y: b.y + Math.sin(a) * 0.35, z: 0.3 + lt * 2, h: 18, w: 3, lt: lt + i * 0.2, seed: b.seed + 10 + i, cols: [P.dark, P.mid, P.core], alpha: 0.85 * k * sat(lt / 0.1) }); } }, 'mist'),
      it(0, 1.2, 'ground', (g, lt, C, b) => g.pool({ x: b.x, y: b.y, r: 2.2, col: P.deep, alpha: 0.3 * (1 - sat((lt - 0.4) / 0.8)), dither: true }), 'ground'),
    ],
    // a blink: the phone line between the two places - a waveform that dies to a flat line - and cold footprints
    dash: () => [it(0, 0.55, 'split', (g, lt, C, b) => {
      const L = Math.hypot(b.x1 - b.x, b.y1 - b.y); if (L < 0.3) return;
      const ang = Math.atan2(b.y1 - b.y, b.x1 - b.x), die = sat(lt / 0.4), k = 1 - sat((lt - 0.35) / 0.2);
      g.waveform({ x: (b.x + b.x1) / 2, y: (b.y + b.y1) / 2, z: 3, len: L * g.PPF, amp: 4 * (1 - die), cyc: Math.max(2, L / 1.6), ph: lt * 30, ang, w: 1, col: P.mid, alpha: 0.9 * k });
      g.pool({ x: b.x, y: b.y, r: 0.8, col: P.deep, alpha: 0.4 * k, dither: true }); g.pool({ x: b.x1, y: b.y1, r: 0.8, col: P.deep, alpha: 0.4 * k, dither: true });
    }, 'waves')],
  };
}
void hsh;
