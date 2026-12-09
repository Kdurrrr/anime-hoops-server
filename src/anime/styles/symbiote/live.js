// SYMBIOTE's Awakening, "WE ARE VENOM", with the real player (live cinematic; registered by index.js through
// registerLiveScript, script id = the Style id, length = the room's hold, AWAKEN.hold), and his live ultimate overlay
// (RAHHHHH; registered by fx.js through registerUlt, the page only). Presentation only: no body, ball or score.
//
// (q14) The idea: A LIVING MASS BONDS TO HIM. Not a beat grid with a push-in: a HEARTBEAT. The black mass oozes out
// from under his feet, crawls up his legs, and each heartbeat (faster each time) jerks his real body while the suit
// darkens him and tendrils sprout from his shoulders and back, reach, writhe, recoil. The climax is THE BOND: every
// tendril whips out and stabs the floor round him at once and goes taut - he is anchored, rearing up, chest out - and
// the camera is thrown BACK to show the web. Then the tendrils rip free and are sucked back into his back, leaving black
// splashes where they held; he drops into a low stalking crouch.
// Tendrils: organic, tapering, rooted on his real joints (shoulders, neck, feet) - never a creature: no face, no eyes,
// no teeth anywhere (request s.9 "thick flexible tendrils that extend, curve, attach, become taut and retract").
// The six phases (2.9 s, the hold) on the heartbeat grid HB (lub; the dub follows 0.11 - 0.06 s later):
//   ESTABLISHMENT 0 - 0.5    wide on 'pair:defender' (z 0.78); the mass oozes out under his feet; he stands, head low
//   ANTICIPATION  0.5 - 1.0  the first heartbeat (0.56) jerks him and snaps the frame to him; the mass climbs his legs,
//                            the suit starts to darken his real body
//   ESCALATION    1.0 - 1.9  four faster beats: each one hunches him deeper, rolls his hips and shoulders and sprouts
//                            a pair of tendrils from his shoulders / neck that reach, writhe and recoil; the frame
//                            breathes with the heart (a push and a roll per beat); before the strike they draw back
//   CLIMAX        1.96       THE BOND: seven tendrils stab the floor round him, taut; he rears up, arms flung wide;
//                            the camera is thrown back (z 1.72 -> 1.12), one impact frame
//   AFTERMATH     2.0 - 2.55 they quiver taut, then RIP free (2.24) and are sucked into his back; black splashes stay
//                            where they held; he drops into a low stalking crouch, one hand forward; the title
//   RETURN        2.55 - 2.9 home
import { sat, lerp, hsh, EASE } from '../../live/kit.js';
import { PALETTE as K } from './config.js';

const P = { core: K.white, hot: K.violet, mid: K.mid, deep: K.purple, dark: K.blue, ink: K.black, bright: K.violet };
const TC = ['#4a3e6b', '#0b0912', '#9a90c8'];          // a tendril: a violet rim (it reads on the dark), the black body, the lit spine
const TCW = ['#b4a8ec', '#0b0912', '#ffffff'];         // the same at the bond (a wetter highlight)
const INK = ['#05050a', '#151222', '#2a2440'];
// (q14 signal) the tendrils that carry the frame: a pale rim and a pale wet spine round a black body, so they read on
// the lit floor (black on light) AND on the dark (a pale edge on black) - in grey as well as in colour
const TCB = ['#9c90d4', '#0b0912', '#ece8ff'];
const DUR = 2.9;
const HB = [0.56, 1.02, 1.38, 1.62, 1.8], DUB = [0.12, 0.1, 0.08, 0.07, 0.06];
const T_BOND = 1.96, T_RIP = 2.24, T_STALK = 2.3, T_TITLE = 2.05;
const REST = [0.2, 0.5, -1.9];
const J1 = {}, J2 = {};
const jt = (C, n, out) => (C.joint ? C.joint(n, out) : { x: C.hx, y: C.hy, z: n.startsWith('foot') ? 0 : n.startsWith('knee') ? 1.6 : n.startsWith('hip') ? 3 : 4.6 });
// how hard the heart is beating at T (1 on a lub, 0.6 on its dub, decaying in 0.12 s)
function beat(T) {
  let k = 0;
  for (let i = 0; i < HB.length; i++) { const a = T - HB[i], b = a - DUB[i]; if (a >= 0) k = Math.max(k, Math.exp(-a / 0.07)); if (b >= 0) k = Math.max(k, 0.6 * Math.exp(-b / 0.06)); }
  return k;
}

// the tendrils that sprout in the escalation: root joint, a floor angle (rad), reach (ft), rise (ft), born on a beat
const SPROUT = [
  { t: HB[0] + 0.02, root: 'shS', a: -0.6, L: 2.2, up: 2.0 }, { t: HB[0] + 0.05, root: 'shW', a: Math.PI + 0.6, L: 2.0, up: 1.8 },
  { t: HB[1], root: 'shS', a: -0.35, L: 2.6, up: 1.6 }, { t: HB[1] + 0.04, root: 'shW', a: Math.PI + 0.35, L: 2.4, up: 1.4 },
  { t: HB[2], root: 'shW', a: Math.PI + 0.9, L: 2.8, up: 1.6 }, { t: HB[2] + 0.03, root: 'shS', a: 0.5, L: 3.0, up: 0.9 },
  { t: HB[3], root: 'shW', a: Math.PI - 0.6, L: 3.2, up: 1.0 }, { t: HB[3] + 0.02, root: 'shS', a: -0.8, L: 2.6, up: 1.8 },
  { t: HB[4], root: 'shS', a: 0.15, L: 3.4, up: 1.3 }, { t: HB[4] + 0.02, root: 'shW', a: Math.PI - 0.15, L: 3.3, up: 1.2 },
];
// the seven anchors of the bond: round him on the floor, uneven (cached per run, from the seed)
function anchors(C) {
  if (C.R.anc) return C.R.anc;
  const A = [];
  for (let k = 0; k < 7; k++) {
    // irregular, not a ring of legs: uneven angles and reaches, some short and close, some long
    const a = (k / 7) * Math.PI * 2 + 0.25 + (hsh(C.seed, k, 1) - 0.5) * 0.9, r = (k % 3 === 1 ? 3.0 : 4.8) + hsh(C.seed, k, 2) * 3.4;
    A.push({ x: C.x + Math.cos(a) * r, y: C.y + Math.sin(a) * r * 0.62, a, root: ['shS', 'neck', 'shW', 'chest'][k % 4], back: Math.sin(a) < 0 });
  }
  return (C.R.anc = A);
}
// a tendril from a joint (cols, widths, tension, extend 0..1, wave)
function limb(g, C, root, tip, o) {
  return g.tendril({ x: root.x, y: root.y, z: root.z, tx: tip.x, ty: tip.y, tz: tip.z, w0: o.w0 ?? 4, w1: o.w1 ?? 1, bend: o.bend ?? 0.3, tension: o.tension ?? 0.35, extend: o.extend ?? 1, lt: o.lt ?? 0, amp: o.amp ?? 2, freq: o.freq ?? 1.6, segs: o.segs ?? 12, seed: o.seed | 0, cols: o.cols || TC, rootR: o.rootR ?? 0, barbs: false, alpha: o.alpha ?? 1 });
}

const script = {
  id: 'symbiote', name: 'symbiote.weAreVenom', dur: DUR, tail: 2.2, pal: P,
  title: { t: T_TITLE, d: 0.7, text: 'WE ARE VENOM', scale: 2, y: 0.8, pal: ['#ffffff', P.hot], bar: P.ink },

  // ---------------------------------------------------------------- the body: jerked by each beat, the bond, the stalk
  body: {
    face: [[0, 0.15], [HB[0], 0.3, 'snap'], [HB[1], 0.05, 'snap'], [HB[2], 0.35, 'snap'], [HB[3], 0.1, 'snap'], [T_BOND, 0, 'snap'], [T_STALK, 0.2, 'snap'], [DUR, 0.15, 'io']],
    crouch: [[0, 0.1], [0.5, 0.12], [HB[0], 0.45, 'snap'], [0.8, 0.3, 'io'], [HB[1], 0.55, 'snap'], [1.2, 0.45, 'io'], [HB[2], 0.65, 'snap'], [1.5, 0.56, 'io'], [HB[3], 0.72, 'snap'], [HB[4], 0.85, 'snap'], [1.93, 0.92, 'io'], [T_BOND, 0.04, 'snap'], [T_RIP, 0.14], [T_STALK, 0.72, 'snap'], [2.55, 0.58, 'out3'], [DUR, 0.1, 'io']],
    lf: [[0, 0], [HB[0], 0.35, 'snap'], [HB[1], 0.42, 'snap'], [HB[2], 0.5, 'snap'], [HB[4], 0.6, 'snap'], [1.93, 0.64], [T_BOND, -0.38, 'snap'], [T_RIP, -0.26], [T_STALK, 0.58, 'snap'], [2.6, 0.42, 'out3'], [DUR, 0, 'io']],
    lr: [[0, 0], [HB[0], 0.2, 'snap'], [0.8, 0, 'io'], [HB[1], -0.2, 'snap'], [1.2, 0, 'io'], [HB[2], 0.22, 'snap'], [HB[3], -0.2, 'snap'], [HB[4], 0.1, 'snap'], [T_BOND, 0, 'snap'], [DUR, 0]],
    // the hips jerk one way, then the other, on each beat; the shoulders and the head follow late (a body being seized)
    hip: [[0, 0], [HB[0], 0.25, 'snap'], [HB[1], -0.3, 'snap'], [HB[2], 0.32, 'snap'], [HB[3], -0.28, 'snap'], [HB[4], 0.18, 'snap'], [T_BOND, 0, 'snap'], [T_STALK, 0.16, 'snap'], [2.6, 0, 'out3']], hipLag: 0.08, hipFollow: 1.1,
    nod: [[0, 0.25], [0.5, 0.3], [HB[0], 0.6, 'snap'], [0.8, 0.4, 'io'], [HB[1], 0.65, 'snap'], [HB[2], 0.7, 'snap'], [HB[3], 0.75, 'snap'], [HB[4], 0.8, 'snap'], [T_BOND, -0.6, 'snap'], [T_RIP, -0.5], [T_STALK, 0.5, 'snap'], [2.6, 0.36, 'out3'], [DUR, 0, 'io']],
    jit: [[0, 0], [0.5, 0.01], [1.0, 0.03], [1.92, 0.06], [T_BOND, 0, 'hold'], [T_BOND + 0.02, 0.03, 'hold'], [T_RIP, 0.04, 'hold'], [T_STALK, 0.01], [DUR, 0]],
    wide: [[0, 0.1], [HB[0], 0.35, 'snap'], [1.9, 0.6], [T_BOND, 1.0, 'snap'], [T_STALK, 0.85], [DUR, 0.1, 'io']],
    // the hands: one clutches his chest (the mass on him), then the other; thrown back as he fights it; flung wide and
    // low at the bond; one reaching forward, clawed, in the stalk
    hS: [[0, REST], [0.5, [0.25, 0.55, -1.7]], [HB[0], [0.55, 0.1, 0.1], 'snap'], [0.9, [0.5, 0.15, -0.1]], [HB[1], [-0.2, 0.9, -0.9], 'snap'], [HB[2], [-0.35, 1.0, -0.6], 'snap'], [HB[3], [-0.3, 1.1, -0.4], 'snap'], [HB[4], [-0.4, 0.9, -1.0], 'snap'], [1.93, [-0.45, 0.8, -1.2]], [T_BOND, [0.3, 1.5, -0.3], 'snap'], [T_RIP, [0.35, 1.4, -0.4]], [T_STALK, [0.9, 0.6, -0.5], 'snap'], [2.6, [0.8, 0.6, -0.7]], [DUR, REST, 'io']],
    hW: [[0, REST], [0.5, REST], [HB[0], [-0.1, 0.7, -1.4], 'snap'], [HB[1], [0.5, 0.15, 0.0], 'snap'], [HB[2], [-0.35, 1.0, -0.6], 'snap'], [HB[3], [-0.3, 1.1, -0.4], 'snap'], [HB[4], [-0.4, 0.9, -1.0], 'snap'], [1.93, [-0.45, 0.8, -1.2]], [T_BOND, [0.3, 1.5, -0.3], 'snap'], [T_RIP, [0.35, 1.4, -0.4]], [T_STALK, [0.2, 1.0, -1.3], 'snap'], [2.6, [0.2, 0.9, -1.4]], [DUR, REST, 'io']],
    pS: [[0, 1]], pW: [[0, 1]],
    // planted through the seizure; both feet stamp out wide at the bond (two plants), the strong foot stalks forward
    fS: [[0, [0.05, 0.5, 0]], [1.9, [0.05, 0.75, 0]], [1.93, [0.1, 0.9, 0.35], 'out3'], [1.98, [0.15, 1.1, 0], 'in3'], [2.28, [0.15, 1.1, 0]], [2.32, [0.45, 1.0, 0.3], 'out3'], [2.37, [0.55, 0.95, 0], 'in3'], [2.65, [0.5, 0.9, 0]], [DUR, [0.05, 0.5, 0], 'io']],
    fW: [[0, [-0.05, 0.5, 0]], [1.9, [-0.05, 0.75, 0]], [1.93, [-0.1, 0.9, 0.35], 'out3'], [1.98, [-0.15, 1.1, 0], 'in3'], [2.65, [-0.15, 1.05, 0]], [DUR, [-0.05, 0.5, 0], 'io']],
    fSon: [[0, 0], [0.3, 1], [2.65, 1], [DUR, 0]], fWon: [[0, 0], [0.3, 1], [2.65, 1], [DUR, 0]],
    ballOn: [[0, 0]], hair: 1.2,
  },

  // ---------------------------------------------------------------- the camera: wide, then breathing with the heart
  lens: {
    follow: 0.6,
    z: [[0, 1], [0.32, 0.78, 'crit'], [0.5, 0.8], [HB[0], 1.25, 'snap'], [0.95, 1.3], [HB[1], 1.42, 'snap'], [1.25, 1.38, 'io'], [HB[2], 1.5, 'snap'], [1.55, 1.46], [HB[3], 1.58, 'snap'], [1.74, 1.55], [HB[4], 1.66, 'snap'], [1.94, 1.72, 'push'], [T_BOND + 0.01, 1.12, 'snap'], [T_RIP, 1.18], [T_STALK, 1.42, 'snap'], [2.55, 1.32, 'crit'], [2.84, 1, 'io']],
    target: [[0, 'hero'], [0.32, 'pair:defender', 'crit'], [0.5, 'pair:defender'], [HB[0], 'hero', 'snap'], [2.84, 'hero']],
    fz: [[0, 2.6], [HB[0], 2.1, 'snap'], [1.92, 1.8], [T_BOND, 3.0, 'snap'], [T_STALK, 2.2, 'snap'], [DUR, 2.6]],
    oy: [[0, 0], [HB[0], 0.04, 'snap'], [1.92, 0.07], [T_BOND, 0, 'snap'], [T_STALK, 0.05, 'snap'], [2.84, 0, 'io']],
    roll: [[0, 0], [HB[0], -1.2, 'snap'], [HB[1], 1.0, 'snap'], [HB[2], -1.4, 'snap'], [HB[3], 1.2, 'snap'], [HB[4], -0.8, 'snap'], [T_BOND, 2.6, 'snap'], [T_STALK, -1.0, 'snap'], [2.6, 0, 'out3']],
  },
  // each heartbeat is a small downward thump; the bond throws the frame back; the tendrils' quiver is a fine fast shake
  kick: [
    ...HB.map((t, i) => ({ t, amp: 1.4 + 0.4 * i, dir: 'down', f: 11 })),
    { t: T_BOND, amp: 7, dir: 'back', f: 8, damp: 0.5, roll: 1.4 },
    { t: T_RIP, amp: 3, dir: 'up', f: 12 },
  ],
  shake: [{ t: T_BOND + 0.02, amp: 0.9, f: 34, d: 5 }],

  // ---------------------------------------------------------------- light: dark, the suit darkening his real body
  stage: {
    col: '#030308',
    dark: [[0, 0], [0.32, 0.5, 'crit'], [HB[0], 0.78, 'snap'], [1.9, 0.84], [T_BOND, 0.5, 'hold'], [T_BOND + 0.05, 0.8], [2.6, 0.76], [2.86, 0, 'io']],
    pool: [[0, 70], [HB[0], 54, 'snap'], [1.9, 46], [T_BOND, 80, 'hold'], [T_BOND + 0.05, 66], [2.86, 80]],
    bars: [[0, 0], [0.32, 0.09, 'out3'], [2.6, 0.09], [2.86, 0, 'io']],
    // the suit: a dark tint laid over his real sprite, deeper with each beat; the pale violet rim stays (his outline)
    heroTint: '#08060f', heroTintA: [[0, 0], [HB[0], 0.12, 'snap'], [HB[1], 0.28, 'snap'], [HB[2], 0.4, 'snap'], [HB[3], 0.48, 'snap'], [HB[4], 0.55, 'snap'], [T_BOND, 0.72, 'snap'], [2.2, 0.5], [2.6, 0.38], [2.86, 0, 'io']],
    rimCol: P.hot, rim: [[0, 0], [HB[0], 0.4, 'snap'], [1.9, 0.85], [T_BOND, 1, 'snap'], [2.6, 0.6], [2.86, 0]],
    floorCol: P.mid, floor: [[0, 0], [HB[0], 0.5, 'snap'], [0.75, 0.18], [HB[1], 0.55, 'snap'], [1.17, 0.22], [HB[2], 0.6, 'snap'], [1.5, 0.28], [HB[3], 0.65, 'snap'], [1.72, 0.32], [HB[4], 0.7, 'snap'], [T_BOND, 0.95, 'snap'], [2.6, 0.3], [DUR, 0]],
    floorR: [[0, 2], [HB[0], 3.2], [1.9, 3.6], [T_BOND, 7.5, 'snap'], [DUR, 4]],
    vignCol: '#020205', vign: [[0, 0], [HB[0], 0.7, 'snap'], [2.6, 0.7], [2.86, 0]],
  },
  // the live aura: low, slow and thick (the mass on him), not tall fire
  aura: {
    k: [[0, 0], [HB[0], 0.3, 'snap'], [1.9, 0.75], [T_BOND, 1.15, 'snap'], [2.4, 0.7], [2.86, 0, 'io']],
    h: 7, amp: 1.6, speed: 0.55, side: 3, w: 2, alpha: 0.8, cols: [P.hot, P.mid, P.deep, P.ink],
  },
  // no silhouette-on-flat-colour impact frame: the climax device is the web of taut tendrils itself
  flash: [{ t: T_BOND, d: 0.03, col: P.hot, a: 0.35 }],
  lines: [],

  // every plant (the stamps out wide, the stalk step): a wet black splash from that foot
  plant: {
    sfx: 'live.symbiote.step', v: 0.7,
    fx: [{ d: 1.2, pass: 'ground', tag: 'ground', fn: (g, lt, C, it) => { const a = 1 - sat((lt - 0.6) / 0.6); g.pool({ x: it.x, y: it.y, r: 0.7 * sat(lt / 0.05), col: P.ink, alpha: 0.75 * a, dither: true }); } }],
  },
  cues: [
    { t: 0.0, sfx: 'live.symbiote.ooze', v: 0.8 },
    ...HB.map((t, i) => ({ t, sfx: 'live.symbiote.beat', v: 0.7 + 0.07 * i, pitch: 1 + 0.06 * i })),
    { t: HB[1] - 0.02, sfx: 'live.symbiote.stretch', v: 0.75 },
    { t: HB[2] - 0.02, sfx: 'live.symbiote.stretch', v: 0.8, pitch: 1.1 },
    { t: HB[3] - 0.02, sfx: 'live.symbiote.stretch', v: 0.85, pitch: 1.2 },
    { t: T_BOND - 0.05, sfx: 'live.symbiote.whip', v: 0.9 },
    { t: T_BOND, sfx: 'live.symbiote.bond', v: 1 },
    { t: T_RIP, sfx: 'live.symbiote.rip', v: 0.95 },
    { t: T_STALK + 0.04, sfx: 'live.symbiote.breath', v: 0.8 },
    { t: T_BOND + 0.02, ghost: { col: P.ink, tint: 0.9, life: 0.35, alpha: 0.5 }, at: 1.93 },
  ],

  // ---------------------------------------------------------------- effects
  fx: [
    // -- ESTABLISHMENT: the mass oozes out from under his feet - lobes that swell unevenly, and floor pseudopods that
    // creep out and are drawn back in when it starts to climb
    { t: 0, d: DUR, pass: 'ground', tag: 'ground', fn: (g, lt, C) => {
      const u = EASE.out3(sat(lt / 0.55)), k = 1 - sat((lt - 2.5) / 0.4), b = beat(lt);
      for (let i = 0; i < 6; i++) { const a = i * 1.07 + C.seed * 0.01, d = (1.0 + hsh(C.seed, i, 3) * 1.4) * u; g.pool({ x: C.x + Math.cos(a) * d, y: C.y + Math.sin(a) * d * 0.62, r: (1.0 + hsh(C.seed, i, 4) * 1.0) * u * (1 + 0.14 * b), col: P.ink, alpha: 0.86 * k }); }
      g.pool({ x: C.x, y: C.y, r: 2.3 * u * (1 + 0.12 * b), col: '#000004', alpha: 0.92 * k });
    } },
    { t: 0.05, d: 1.45, pass: 'ground', tag: 'energy', fn: (g, lt, C) => {
      const out = EASE.out3(sat(lt / 0.45)) * (1 - EASE.io(sat((lt - 1.05) / 0.35)));
      if (out <= 0.02) return;
      for (let i = 0; i < 6; i++) { const a = i * 1.05 + 0.4 + hsh(C.seed, i, 5), L = 3.6 + hsh(C.seed, i, 6) * 2.6; limb(g, C, { x: C.x + Math.cos(a) * 1.2, y: C.y + Math.sin(a) * 0.74, z: 0.02 }, { x: C.x + Math.cos(a + 0.3) * L, y: C.y + Math.sin(a + 0.3) * L * 0.62, z: 0.02 }, { extend: out * (0.9 + 0.1 * beat(0.05 + lt)), w0: 6, w1: 1, tension: 0.2, amp: 3, freq: 1.2, bend: 0.5 * (i % 2 ? 1 : -1), lt: lt * 1.2, seed: C.seed + i, cols: TCB }); }
    } },
    // -- ANTICIPATION: the mass climbs his legs (feet -> knees -> hips), then up his body to the shoulders
    { t: HB[0] - 0.04, d: 1.4, pass: 'front', tag: 'energy', fn: (g, lt, C) => {
      const T = HB[0] - 0.04 + lt, up1 = EASE.out3(sat(lt / 0.35)), up2 = EASE.io(sat((T - HB[1]) / 0.4)), a = 1 - sat((T - 1.85) / 0.15);
      if (a <= 0) return;
      for (const sd of ['S', 'W']) {
        const f = jt(C, 'foot' + sd, J1), fx = f.x, fy = f.y, fz = f.z, kn = jt(C, 'knee' + sd, J2), kx = kn.x, ky = kn.y, kz = kn.z;
        const hp = jt(C, 'hip' + sd, J2), tip = { x: lerp(kx, hp.x, up2), y: lerp(ky, hp.y, up2), z: lerp(kz, hp.z, up2) };
        limb(g, C, { x: fx, y: fy, z: fz + 0.1 }, tip, { extend: up1, w0: 6, w1: 3, tension: 0.75, amp: 1.4, freq: 2.4, bend: sd === 'S' ? 0.5 : -0.5, lt: T * 1.5, seed: C.seed + (sd === 'S' ? 30 : 31), cols: TCB, alpha: a });
      }
      if (T > HB[1]) for (const sd of ['S', 'W']) {
        const hp = jt(C, 'hip' + sd, J1), hx = hp.x, hy = hp.y, hz = hp.z, sh = jt(C, 'sh' + sd, J2);
        limb(g, C, { x: hx, y: hy, z: hz }, { x: sh.x, y: sh.y, z: sh.z }, { extend: EASE.out3(sat((T - HB[1]) / 0.4)), w0: 5, w1: 3, tension: 0.8, amp: 1, freq: 2.6, bend: sd === 'S' ? -0.6 : 0.6, lt: T * 1.5, seed: C.seed + (sd === 'S' ? 32 : 33), cols: TC, alpha: a });
      }
    } },
    // -- ESCALATION: a pair sprouts on each beat from his shoulders / neck: they reach out, writhe, pulse with the heart,
    // and draw back before the strike (the coil); passed behind or in front of him by where the tip is
    { t: HB[0], d: T_BOND - HB[0] + 0.02, pass: 'split', tag: 'energy', fn: (g, lt, C) => {
      const T = HB[0] + lt, b = beat(T), coil = EASE.io(sat((T - HB[4] - 0.03) / 0.1));
      for (let i = 0; i < SPROUT.length; i++) {
        const s = SPROUT[i], age = T - s.t; if (age < 0) continue;
        const a = s.a + 0.35 * Math.sin(T * 2.3 + i * 1.7), back = Math.sin(a) < 0;
        if ((g.pass === 'back') !== back) continue;
        const r = jt(C, s.root, J1), rx = r.x, ry = r.y - 0.2, rz = r.z;
        const L = 2.5 * s.L * (0.85 + 0.15 * b) * (1 - 0.45 * coil), up = 1.8 * s.up + 1.0 * Math.sin(T * 3.1 + i * 2.1);
        const ext = EASE.out3(sat(age / 0.2)) * (0.85 + 0.15 * Math.sin(age * 9 + i));
        limb(g, C, { x: rx, y: ry, z: rz }, { x: rx + Math.cos(a) * L, y: ry + Math.sin(a) * L * 0.62, z: rz + up * (1 - 0.6 * coil) }, { extend: ext, w0: 10, w1: 1, tension: 0.25, amp: 5, freq: 1.4, bend: i % 2 ? 0.45 : -0.45, lt: T * 1.3, seed: C.seed + 40 + i, cols: TCB, rootR: 3, segs: 16 });
      }
    } },
    // -- THE BOND (1.96): seven tendrils stab the floor round him and go taut; they quiver; at 2.24 they rip free and
    // are sucked back into him (slack, curling as they go)
    { t: T_BOND - 0.02, d: T_RIP - T_BOND + 0.3, pass: 'split', tag: 'energy', fn: (g, lt, C) => {
      const T = T_BOND - 0.02 + lt, A = anchors(C), rip = sat((T - T_RIP) / 0.24);
      for (let k = 0; k < A.length; k++) {
        const an = A[k]; if ((g.pass === 'back') !== an.back) continue;
        const r = jt(C, an.root, J1), stab = EASE.out3(sat((T - T_BOND + 0.02 - k * 0.006) / 0.07));
        const ext = rip > 0 ? 1 - EASE.in3(rip) : stab, taut = rip > 0 ? 0.1 : 0.88;
        limb(g, C, { x: r.x, y: r.y - 0.2, z: r.z }, { x: an.x, y: an.y, z: 0 }, { extend: ext, w0: 13, w1: 3, tension: taut, amp: rip > 0 ? 3 : 7, freq: rip > 0 ? 1.4 : 3.2, bend: (k % 2 ? 0.25 : -0.25), lt: T * (rip > 0 ? 1.4 : 5), seed: C.seed + 60 + k, cols: rip > 0 ? TCB : TCW, rootR: 3, segs: 16 });
      }
    } },
    // the anchors: the floor cracks where each one stabs in, a black splash stays after it is torn out
    { t: T_BOND, d: 2.6, pass: 'ground', tag: 'ground', fn: (g, lt, C) => {
      const A = anchors(C), a = 1 - sat((lt - 1.6) / 1.0);
      for (let k = 0; k < A.length; k++) { const an = A[k]; g.fracture({ x: an.x, y: an.y, lt, dur: 0.06, r: 0.9, n: 4, seed: C.seed + 70 + k, cols: [P.hot, P.mid, P.ink], life: 2.4, hot: 0.1 }); g.pool({ x: an.x, y: an.y, r: lt < T_RIP - T_BOND ? 0.35 : 0.35 + 0.35 * sat((lt - (T_RIP - T_BOND)) / 0.08), col: P.ink, alpha: 0.85 * a, dither: lt > 1.2 }); }
    } },
    // the rip: black droplets thrown up from each anchor as it tears out
    { t: T_RIP, d: 0.8, pass: 'split', tag: 'debris', fn: (g, lt, C) => {
      const A = anchors(C);
      for (let k = 0; k < A.length; k += 2) g.parts({ x: A[k].x, y: A[k].y, z: 0.1, lt, n: 5, seed: C.seed + 80 + k, shape: 'px', speed: [1, 4], up: [3, 7], grav: 26, life: [0.35, 0.6], size: [1, 2], cols: [P.ink, P.deep, P.mid], split: true });
    } },
    // the bond's splash: ink flung off him (not a ring): short heavy drops and a low dark dust
    { t: T_BOND, d: 0.7, pass: 'split', tag: 'debris', fn: (g, lt, C) => g.parts({ x: C.hx, y: C.hy, z: [1.5, 4.5], lt, n: 22, seed: C.seed + 90, shape: 'taper', len: 0.05, speed: [7, 15], up: [1, 6], grav: 20, drag: 2.2, life: [0.25, 0.5], size: [1, 2], cols: [P.ink, P.deep, P.mid], core: P.hot, split: true }) },
    { t: T_BOND, d: 1.1, pass: 'split', tag: 'dust', fn: (g, lt, C) => g.dust({ x: C.x, y: C.y, lt, n: 12, seed: C.seed + 91, r0: [0.6, 1.2], r1: [3, 6], life: [0.6, 1.0], size: [2, 4], cols: ['#2a2638', '#16131f', '#09080e'], alpha: 0.55, rise: 0.3, split: true }) },
    // -- AFTERMATH: two short tendrils stay on his back, swaying slowly as he stalks (the suit is alive)
    { t: T_RIP + 0.12, d: DUR - T_RIP, pass: 'back', tag: 'energy', fn: (g, lt, C) => {
      const T = T_RIP + 0.12 + lt, a = 1 - sat((T - 2.6) / 0.25);
      if (a <= 0) return;
      for (let i = 0; i < 2; i++) { const r = jt(C, i ? 'shW' : 'shS', J1), ang = (i ? Math.PI + 0.4 : -0.4) + 0.25 * Math.sin(T * 2 + i); limb(g, C, { x: r.x, y: r.y - 0.2, z: r.z }, { x: r.x + Math.cos(ang) * 3.4, y: r.y - 0.2 + Math.sin(ang) * 2.0, z: r.z + 0.6 }, { extend: EASE.out3(sat(lt / 0.15)) * a, w0: 8, w1: 1, tension: 0.2, amp: 3.2, freq: 1.2, bend: i ? 0.5 : -0.5, lt: T, seed: C.seed + 95 + i, cols: TCB, rootR: 2 }); }
    } },
  ],

  // the sounds (synthesized here, original): wet, organic, stretching - a bubbling ooze, a heartbeat, rubbery creaks,
  // a whip, a wet multi-stab, a tearing slurp, a low breath (no voice)
  sounds: {
    'live.symbiote.ooze': (s) => { const a = s.noise(0.9, { type: 'bandpass', f0: 220, f1: 380, q: 6, gain: 0.09, attack: 0.2 }); s.trem(a, 11, 0.8); s.osc('sine', 46, 40, 0.9, { gain: 0.1, attack: 0.3 }); return 0.9; },
    'live.symbiote.beat': (s) => { s.osc('sine', 64, 36, 0.14, { gain: 0.42 }); s.noise(0.06, { type: 'lowpass', f0: 320, gain: 0.16, attack: 0.002 }); s.osc('sine', 56, 34, 0.12, { gain: 0.26, at: 0.1 }); s.noise(0.05, { type: 'lowpass', f0: 280, gain: 0.1, attack: 0.002, at: 0.1 }); return 0.24; },
    'live.symbiote.stretch': (s) => { const a = s.osc('sawtooth', 110, 175, 0.32, { gain: 0.05, lp: 650, attack: 0.04 }); s.trem(a, 23, 0.7); s.noise(0.3, { type: 'bandpass', f0: 380, f1: 900, q: 4, gain: 0.07, attack: 0.08 }); return 0.34; },
    'live.symbiote.whip': (s) => { s.sweep(2600, 380, 0.1, { gain: 0.14, q: 2.2, attack: 0.01 }); s.noise(0.08, { type: 'bandpass', f0: 520, f1: 300, q: 3, gain: 0.05, attack: 0.004 }); return 0.12; },
    'live.symbiote.bond': (s) => {
      for (let i = 0; i < 4; i++) { s.noise(0.05, { type: 'lowpass', f0: 1100 - i * 120, gain: 0.22, attack: 0.001, at: i * 0.018 }); }
      s.osc('sine', 88, 30, 0.55, { gain: 0.42 });
      const tw = s.osc('triangle', 196, 188, 0.5, { gain: 0.05, at: 0.03, attack: 0.005 }); s.trem(tw, 31, 0.6);
      s.noise(0.45, { type: 'lowpass', f0: 500, f1: 140, gain: 0.1, at: 0.03 });
      return 0.6;
    },
    'live.symbiote.rip': (s) => { s.crackle(0.12, { rate: 140, f0: 1400, gain: 0.1 }); s.noise(0.08, { type: 'bandpass', f0: 1500, f1: 600, q: 1.4, gain: 0.14, attack: 0.002 }); s.sweep(1800, 260, 0.24, { gain: 0.12, q: 3, at: 0.05, attack: 0.02 }); return 0.32; },
    'live.symbiote.step': (s) => { s.noise(0.05, { type: 'lowpass', f0: 900, gain: 0.16, attack: 0.002 }); s.osc('sine', 120, 70, 0.08, { gain: 0.12 }); return 0.1; },
    'live.symbiote.breath': (s) => { const a = s.osc('sawtooth', 52, 46, 0.7, { gain: 0.05, lp: 280, attack: 0.15 }); s.trem(a, 9, 0.6); s.noise(0.7, { type: 'bandpass', f0: 300, f1: 200, q: 2, gain: 0.05, attack: 0.25 }); return 0.72; },
  },
};
export default script;

// ---------------------------------------------------------------- the ultimate overlay (RAHHHHH): the mass, alive
// Two short tendrils ride on his back the whole run, swaying against his motion; the start splashes a black pool and
// throws four tendrils out to grip the floor; every step a tendril stabs ahead of him and pulls; a hit lashes one
// out at the point and leaves it taut for a beat; the slam (finish) is THE BOND again: eight tendrils stab the floor
// round the rim point, hold taut, tear out and leave black splashes. No ring, no shards, no glint.
const Z = { x: 0, y: 0, z: 0 };
const ink = (t, d, rr) => ({ t, d, pass: 'ground', tag: 'ground', fn: (g, lt, C, b) => { const a = 1 - sat((lt - d * 0.55) / (d * 0.45)); for (let i = 0; i < 5; i++) { const an = i * 1.3 + (b.seed % 7), dd = rr * 0.45 * sat(lt / 0.12); g.pool({ x: b.x + Math.cos(an) * dd, y: b.y + Math.sin(an) * dd * 0.62, r: rr * (0.4 + 0.3 * hsh(b.seed, i, 1)) * sat(lt / 0.08), col: P.ink, alpha: 0.8 * a, dither: lt > d * 0.6 }); } } });
// tendrils from his back to points on the floor around a beat: stab in fast, hold, tear out
function grip(t, n, r0, r1, hold, w0 = 4) {
  return { t, d: hold + 0.36, pass: 'split', tag: 'energy', fn: (g, lt, C, b) => {
    const rip = sat((lt - hold) / 0.3);
    for (let k = 0; k < n; k++) {
      const a = (k / n) * Math.PI * 2 + hsh(b.seed, k, 2) * 0.7, rr = r0 + (r1 - r0) * hsh(b.seed, k, 3), ax = b.x + Math.cos(a) * rr, ay = b.y + Math.sin(a) * rr * 0.62;
      if ((g.pass === 'back') !== (ay < C.hy)) continue;
      const r = g.jointAt(C.who, k % 2 ? 'sh' : 'chest', k % 3 ? 1 : -1) || Z;
      const ext = rip > 0 ? 1 - EASE.in3(rip) : EASE.out3(sat(lt / 0.07));
      limb(g, C, { x: r.x, y: r.y - 0.2, z: r.z }, { x: ax, y: ay, z: 0 }, { extend: ext, w0, w1: 1, tension: rip > 0 ? 0.1 : 0.85, amp: rip > 0 ? 3 : 6, freq: rip > 0 ? 1.4 : 3, bend: k % 2 ? 0.3 : -0.3, lt: lt * (rip > 0 ? 1.5 : 5), seed: b.seed + k, cols: rip > 0 ? TC : TCW, rootR: 1 });
    }
  } };
}
function kit() {
  return {
    stage: { dark: 0.5, pool: 44, rim: 0.85, rimCol: P.hot, floor: 0.35, floorCol: P.mid },
    trail: { col: P.ink, tint: 0.85, life: 0.26, alpha: 0.55, step: 1.4 },
    // riding on his back: two tendrils that lag and sway behind him
    fx: [{ t: 0, pass: 'back', tag: 'energy', fn: (g, lt, C) => {
      if (C.env < 0.05) return;
      for (let i = 0; i < 2; i++) { const r = g.jointAt(C.who, 'sh', i ? -1 : 1) || Z, ang = (i ? Math.PI + 1.0 : -1.0) + 0.3 * Math.sin(lt * 2.2 + i * 2); limb(g, C, { x: r.x, y: r.y - 0.2, z: r.z }, { x: r.x + Math.cos(ang) * 1.8, y: r.y - 0.2 + Math.sin(ang) * 1.1, z: r.z + 1.2 + 0.3 * Math.sin(lt * 3 + i) }, { extend: C.env, w0: 4, w1: 1, tension: 0.2, amp: 2.4, freq: 1.2, bend: i ? 0.5 : -0.5, lt, seed: C.seed + 7 + i, cols: TC, rootR: 1 }); }
    } }],
    start: () => [ink(0, 1.6, 2.2), grip(0, 4, 2.5, 3.5, 0.3)],
    step: () => [ink(0, 0.9, 0.7), { t: 0, d: 0.4, pass: 'split', tag: 'energy', fn: (g, lt, C, b) => {
      const r = g.jointAt(C.who, 'sh', (b.seed & 1) ? 1 : -1) || Z, d = 2.4, a = (b.seed % 13) * 0.48, tx = b.x + Math.cos(a) * d, ty = b.y + Math.sin(a) * d * 0.62;
      if ((g.pass === 'back') !== (ty < C.hy)) return;
      const ext = lt < 0.16 ? EASE.out3(sat(lt / 0.06)) : 1 - EASE.in3(sat((lt - 0.16) / 0.22));
      limb(g, C, { x: r.x, y: r.y - 0.2, z: r.z }, { x: tx, y: ty, z: 0 }, { extend: ext, w0: 3, w1: 1, tension: lt < 0.16 ? 0.85 : 0.15, amp: 4, freq: 2, lt: lt * 3, seed: b.seed, cols: TC });
    } }],
    hit: () => [grip(0, 2, 1.0, 1.8, 0.22, 5), { t: 0, d: 0.5, pass: 'split', tag: 'debris', fn: (g, lt, C, b) => g.parts({ x: b.x, y: b.y, z: [b.z + 1.5, b.z + 3.5], lt, n: 10, seed: b.seed, shape: 'taper', len: 0.05, speed: [6, 12], up: [1, 5], grav: 20, drag: 2.2, life: [0.2, 0.4], size: [1, 2], cols: [P.ink, P.deep, P.mid], core: P.hot, split: true }) }],
    finish: () => [
      ink(0, 2.4, 3.2), grip(0, 8, 3.2, 5.5, 0.42, 5),
      { t: 0, d: 2.2, pass: 'ground', tag: 'ground', fn: (g, lt, C, b) => { for (let k = 0; k < 8; k++) { const a = (k / 8) * Math.PI * 2 + hsh(b.seed, k, 2) * 0.7, rr = 3.2 + 2.3 * hsh(b.seed, k, 3); g.fracture({ x: b.x + Math.cos(a) * rr, y: b.y + Math.sin(a) * rr * 0.62, lt, dur: 0.06, r: 0.9, n: 4, seed: b.seed + 20 + k, cols: [P.hot, P.mid, P.ink], life: 2.1, hot: 0.1 }); } } },
      { t: 0.42, d: 0.8, pass: 'split', tag: 'debris', fn: (g, lt, C, b) => g.parts({ x: b.x, y: b.y, z: 0.1, lt, n: 16, seed: b.seed + 40, shape: 'px', r: [2.5, 5], speed: [1, 3], up: [3, 7], grav: 26, life: [0.35, 0.6], size: [1, 2], cols: [P.ink, P.deep, P.mid], split: true }) },
    ],
    // a pull across the floor: a taut tendril along the line he crossed, snapping back
    dash: () => [{ t: 0, d: 0.32, pass: 'ground', tag: 'energy', fn: (g, lt, C, b) => limb(g, C, { x: b.x, y: b.y, z: 0.05 }, { x: b.x1, y: b.y1, z: 0.05 }, { extend: 1 - EASE.in3(sat(lt / 0.32)), w0: 3, w1: 1, tension: 0.9, amp: 3, lt: lt * 4, seed: b.seed, cols: TC }) }],
  };
}
export const ULT_KIT = kit;
