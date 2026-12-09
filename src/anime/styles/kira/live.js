// KIRA's Awakening, "GOD OF THE NEW WORLD", with the real player (live cinematic; registered by index.js through
// registerLiveScript, script id = the Style id, length = the room's hold, AWAKEN.hold), and his live ultimate kit
// (ULT_KIT, registered by fx.js). No portrait, no likeness, no notebook drawn as an object, no face: the customised
// player himself writes a judgement in the air, and the court splits along what he wrote.
//
// (q14) The idea: THE WRITTEN JUDGEMENT. His weak hand is the page (held flat, still), his strong hand the pen. Every
// stroke he writes is echoed on the floor as a red seam that opens toward the man being judged; a long held beat with
// the pen raised; one stab - the full stop - and the seams flare, thin red lightning runs along them and a square of
// seams closes round the defender's feet. Arrogant body language: chin up before, head down to write, chin up after.
// The six phases (2.9 s, the Style's hold) - its own beat grid: the drip 0.72, strokes 1.0 / 1.14 / 1.28 / 1.44 (the
// long underline), the held pen 1.66 - 1.98, the stab 2.02 (late: the judgement waits), the scars 2.1 - 2.55
//   ESTABLISHMENT 0 - 0.42   pull out to 0.8 on him and the defender; the world drains to grey first; he stands half
//                            turned away, chin up
//   ANTICIPATION  0.42 - 0.9 the page hand comes up flat, the pen hand rises high and comes down to it; one red drop
//                            falls from the pen to the floor and spreads (the ink); a low creeping push in
//   ESCALATION    0.9 - 1.98 FOUR STROKES (head down, hips twitching with each): red ink strokes form at the page from
//                            the real pen hand, each one opening a seam across the floor toward the defender; then the
//                            pen rises and HOLDS (0.3 s): the camera creeps, the seams breathe
//   CLIMAX        2.02       THE STAB: the pen stabs the page; every seam flares open, thin red lightning runs along
//                            them, a square of seams closes round the defender's feet; a black impact frame with a red
//                            silhouette and the judged man white; a heavy downward kick and a low rumble
//   AFTERMATH     2.08-2.55  the seams close into dark scars; red ink rises off them; chin up; the title; the frame
//                            opens on the judged man
//   RETURN        2.55 - 2.9 camera, light and body home
import { sat, lerp } from '../../live/kit.js';

const P = { core: '#ffe9e9', red: '#e0283c', main: '#b3122b', hot: '#ff8a8a', violet: '#4b1f6e', ink: '#121014', paper: '#efe6d2', void: '#07020a', mid: '#b3122b', deep: '#4b1f6e', glow: '#e0283c' };
const HOLD = 'hold', DUR = 2.9;
const T_DRIP = 0.72, T_PEN = 0.9, T_RAISE = 1.7, T_STAB = 2.02, T_SCAR = 2.1, T_OUT = 2.55;
// the four strokes: [start, end] s, the page offsets [dx0, dz0, dx1, dz1] (ft; dx toward the side he faced, mirrored)
// and the seam each opens (an angle off the line to the defender, a length in ft)
const STROKES = [
  { t0: 1.0, t1: 1.1, ink: [-0.6, 1.3, 0.5, -0.2], seam: [-0.42, 8] },
  { t0: 1.14, t1: 1.22, ink: [-0.5, 0.6, 0.6, 0.6], seam: [0.3, 9] },
  { t0: 1.28, t1: 1.38, ink: [0.6, 1.4, -0.4, -0.3], seam: [-0.12, 10] },
  { t0: 1.44, t1: 1.66, ink: [-1.1, -0.9, 1.2, -1.1], seam: [0.62, 7] },
];
const BOLT = [P.core, P.hot, P.red, P.main];
const SEAM = [P.hot, P.main, P.void, P.core, P.ink];
const J = {}, J2 = {}, S1 = {};

// ---------------------------------------------------------------- the judged man and the page
function judged(C) {
  const R = C.R; if (R.kj) return R.kj;
  const d = C.subject ? C.subject('defender', S1) : null, ok = d && Math.hypot(d.x - C.x, d.y - C.y) > 1.5;
  const dx = ok ? d.x - C.x : (C.m || 1) * 8, dy = ok ? d.y - C.y : 0.5, L = Math.hypot(dx, dy) || 1;
  R.kj = { x: C.x + dx, y: C.y + dy, a: Math.atan2(dy, dx), L };
  return R.kj;
}
const pen = (C) => (C.joint ? C.joint('handS', J) : (J.x = C.hx, J.y = C.hy, J.z = 4, J));
const page = (C) => (C.joint ? C.joint('handW', J2) : (J2.x = C.hx, J2.y = C.hy, J2.z = 3.6, J2));
// a stroke's ink in the air at the page, drawn up to u (0..1): a red taper with a hot core
function inkAt(g, C, s, u, a, col = P.red) {
  if (u <= 0 || a <= 0.02) return null;
  const pg = page(C), k = judged(C), ox = Math.cos(k.a) * 1.3, [dx0, dz0, dx1, dz1] = s.ink, x0 = pg.x + ox + dx0 * 1.7, z0 = pg.z + 1.2 + dz0 * 1.7, x1 = pg.x + ox + dx1 * 1.7, z1 = pg.z + 1.2 + dz1 * 1.7, y = pg.y + 0.4;
  const x = lerp(x0, x1, u), z = lerp(z0, z1, u);
  g.taper({ x0, y0: y, z0, x1: x, y1: y, z1: z, w0: 2, w1: 4, cols: [col, P.main], alpha: a });
  g.lineW(x0, y, z0, x, y, z, P.core, 1, a * 0.6);
  return { x, y, z };
}
// a seam on the floor: from his feet toward the judged man, opened by `open`
function seamOf(C, s) {
  const k = judged(C), a = k.a + s.seam[0], L = Math.min(s.seam[1], k.L + 2);
  return { x0: C.x + Math.cos(a) * 0.9, y0: C.y + Math.sin(a) * 0.7, x1: C.x + Math.cos(a) * L, y1: C.y + Math.sin(a) * L * 0.8 };
}

const script = {
  id: 'kira', name: 'kira.godOfNewWorld', dur: DUR, tail: 1.4, pal: P,
  title: { t: 2.1, d: 0.62, text: 'GOD OF THE NEW WORLD', scale: 2, y: 0.8, pal: [P.paper, P.red], bar: P.ink },

  // ---------------------------------------------------------------- the body: half turned, chin up; head down to write
  body: {
    face: [[0, -0.2], [0.36, -0.38, 'io'], [T_PEN, 0.25, 'io'], [1.95, 0.3], [T_STAB, 0.12, 'snap'], [2.35, 0, 'io'], [DUR, 0.05, 'io']],
    nod: [[0, 0], [0.36, -0.2, 'io'], [0.62, 0.22, 'io'], ...STROKES.map((s, i) => [s.t1, 0.26 + (i % 2) * 0.06, 'io']), [T_RAISE, 0.06, 'io'], [1.96, 0.02], [T_STAB, 0.34, 'snap'], [2.32, -0.22, 'out3'], [DUR, 0, 'io']],
    hip: [[0, -0.1], [0.42, -0.18, 'io'], [T_PEN, 0.05, 'io'], ...STROKES.flatMap((s, i) => [[s.t0, i % 2 ? 0.1 : -0.08, 'io'], [s.t1, i % 2 ? -0.06 : 0.14, 'snap']]), [1.94, 0.24, 'io'], [T_STAB, -0.22, 'snap'], [2.4, 0, 'out3']],
    hipLag: 0.08, hipFollow: 0.7,
    crouch: [[0, 0.02], [T_PEN, 0.06, 'io'], [1.9, 0.1, 'io'], [T_STAB, 0.3, 'snap'], [2.22, 0.12, 'back'], [DUR, 0.02, 'io']],
    lf: [[0, 0], [T_PEN, 0.05, 'io'], [1.66, 0.08], [1.95, -0.06, 'io'], [T_STAB, 0.22, 'snap'], [2.3, -0.04, 'out3'], [DUR, 0, 'io']],
    lr: [[0, 0], [DUR, 0]],
    twist: [[0, 0], ...STROKES.map((s, i) => [s.t1, i % 2 ? -0.08 : 0.1, 'io']), [T_STAB, -0.1, 'snap'], [2.4, 0, 'io']],
    wide: [[0, 0.18], [T_PEN, 0.24, 'io'], [T_STAB, 0.38, 'snap'], [2.4, 0.26, 'io'], [DUR, 0.18, 'io']],
    jit: [[0, 0], [1.72, 0], [1.8, 0.08, 'io'], [1.98, 0.12], [T_STAB, 0, 'snap'], [DUR, 0]],
    slide: [[0, [0, 0]], [DUR, [0, 0]]],
    lift: [[0, 0], [DUR, 0]],
    // the page: up flat at the chest, held perfectly still through the writing, pressed by the stab, down
    hW: [[0, [0.2, 0.45, -1.7]], [0.62, [0.65, -0.05, -0.2], 'io'], [1.98, [0.65, -0.05, -0.2]], [T_STAB, [0.62, 0.0, -0.4], 'snap'], [2.35, [0.3, 0.4, -1.3], 'io'], [DUR, [0.2, 0.45, -1.7], 'io']],
    // the pen: raised high (poised), down to the page, the four strokes, raised and HELD, the stab, the follow-through
    hS: [[0, [0.2, 0.45, -1.7]], [0.62, [0.4, 0.6, 1.3], 'io'], [T_PEN - 0.04, [0.62, 0.25, 0.45], 'io'],
      [1.0, [0.7, 0.05, 0.35], 'io'], [1.1, [0.72, -0.3, 0.0], 'snap'],
      [1.14, [0.7, 0.25, 0.3], 'io'], [1.22, [0.72, -0.15, 0.3], 'snap'],
      [1.28, [0.7, -0.1, 0.45], 'io'], [1.38, [0.72, 0.3, 0.0], 'snap'],
      [1.44, [0.7, 0.42, -0.15], 'io'], [1.66, [0.72, -0.45, -0.2], 'io'],
      [T_RAISE + 0.12, [0.45, 0.35, 1.7], 'out3'], [1.97, [0.48, 0.32, 1.8]], [T_STAB, [0.72, 0.0, -0.25], 'snap'], [2.3, [0.35, 0.5, -0.9], 'out3'], [DUR, [0.2, 0.45, -1.7], 'io']],
    pS: [[0, 0], [0.6, 1], [2.3, 0]], pW: [[0, 0], [0.6, 1], [2.3, 0]],
    hair: 1.1,
    fS: [[0, [0.05, 0.42, 0]], [DUR, [0.05, 0.42, 0]]],
    fW: [[0, [-0.05, 0.42, 0]], [1.88, [-0.05, 0.42, 0]], [1.96, [0.15, 0.55, 0.35], 'out3'], [T_STAB, [0.25, 0.62, 0], 'in3'], [2.5, [0.25, 0.62, 0]], [DUR, [-0.05, 0.42, 0], 'io']],
    fSon: [[0, 0], [0.3, 1], [2.6, 1], [DUR, 0]], fWon: [[0, 0], [0.3, 1], [2.6, 1], [DUR, 0]],
  },

  // ---------------------------------------------------------------- the camera: wide on the judged, a creep while he
  // writes (a small tilt with each stroke), the long held creep, the stab, open on the judged man
  lens: {
    follow: 0.5,
    z: [[0, 1], [0.36, 0.8, 'crit'], [0.42, 0.82], [T_PEN, 1.3, 'push'], ...STROKES.map((s, i) => [s.t1, 1.36 + i * 0.07, 'out3']), [T_RAISE, 1.6], [1.98, 1.76, 'push'], [T_STAB, 2.02, 'snap'], [2.16, 1.72, 'crit'], [2.34, 1.12, 'io'], [T_OUT, 1.08], [2.86, 1, 'io']],
    target: [[0, 'hero'], [0.36, 'pair:defender', 'crit'], [0.86, 'pair:defender'], [1.02, 'hero', 'io'], [2.18, 'hero'], [2.32, 'pair:defender', 'crit'], [T_OUT, 'pair:defender'], [2.84, 'hero', 'io']],
    ox: [[0, 0], [DUR, 0]],
    oy: [[0, 0], [T_PEN, 0.04, 'io'], [T_STAB, 0.06, 'snap'], [2.4, 0.01], [2.86, 0]],
    roll: [[0, 0], [T_PEN, 0], ...STROKES.map((s, i) => [s.t1, i % 2 ? -1.1 : 1.1, 'out3']), [T_RAISE, 0, 'io'], [1.98, -0.8, 'io'], [T_STAB, 0, 'snap'], [DUR, 0]],
    fz: [[0, 3.0], [T_PEN, 3.4, 'io'], [1.98, 4.2, 'io'], [T_STAB, 2.8, 'snap'], [2.4, 3.1, 'io'], [DUR, 3.1]],
  },
  // the stab: a low slow rumble under the kick (the ground took the sentence)
  shake: [{ t: T_STAB + 0.01, amp: 2.2, f: 7, d: 3.6, ang: 1.57, f2: 13 }],
  kick: [...STROKES.map((s, i) => ({ t: s.t1, amp: 1.3, dir: i % 2 ? Math.PI : 0, f: 12 })), { t: T_STAB, amp: 7.5, dir: 'down', f: 8, damp: 0.5, roll: 0.8 }],

  // ---------------------------------------------------------------- light: grey world first, then near black, red rim
  stage: {
    col: '#0a0608',
    mono: [[0, 0], [0.3, 0.85, 'io'], [T_PEN, 0.7, 'io'], [T_STAB, 0.7], [T_STAB + 0.02, 0.4, 'snap'], [T_OUT, 0.55], [2.86, 0, 'io']],
    dark: [[0, 0], [0.36, 0.25, 'out'], [T_PEN, 0.7, 'io'], [1.66, 0.84], [1.98, 0.92, 'io'], [T_STAB, 0.72, HOLD], [2.14, 0.88, 'out3'], [T_OUT, 0.72], [2.86, 0, 'io']],
    pool: [[0, 90], [T_PEN, 44, 'io'], [1.98, 28, 'io'], [T_STAB, 70, HOLD], [T_OUT, 60], [2.86, 90]],
    bars: [[0, 0], [0.42, 0.12, 'out3'], [T_OUT, 0.12], [2.86, 0, 'io']],
    rimCol: P.red, rim: [[0, 0], [T_PEN, 0.35], [1.98, 0.85], [T_STAB, 1, HOLD], [2.3, 0.5], [2.86, 0]],
    floorCol: P.main, floor: [[0, 0], [1.0, 0.15], [T_STAB, 0.8, HOLD], [2.4, 0.2], [DUR, 0]],
    floorR: [[0, 3], [T_STAB, 10, HOLD], [DUR, 3]],
    vignCol: '#08030a', vign: [[0, 0], [0.42, 0.5], [1.98, 0.8], [T_OUT, 0.66], [2.86, 0, 'io']],
  },
  // the live fire: thin, tall, quick (a flickering ink-fire, not a wobble)
  aura: {
    k: [[0, 0], [T_PEN, 0.2], [1.66, 0.5], [1.98, 0.7], [T_STAB, 1.15, HOLD], [2.3, 0.5], [2.86, 0, 'io']],
    h: 9, amp: 0.4, speed: 2.2, side: 1, w: 1, alpha: 0.6, cols: [P.core, P.hot, P.red, P.violet, P.ink],
  },
  flash: [{ t: T_STAB, d: 0.03, col: '#ff8a8a', a: 0.22 }],
  // no impact frame: the climax is the court itself splitting (THE SENTENCE seam below)
  lines: [],
  plant: {
    only: 'W', sfx: 'live.kira.step', v: 0.6,
    fx: [{ d: 0.6, pass: 'ground', tag: 'dust', fn: (g, lt, C, it) => g.dust({ x: it.x, y: it.y, lt, n: 5, seed: C.seed + 80 + it.plant.i, r0: [0.2, 0.4], r1: [1, 1.8], life: [0.35, 0.6], size: [2, 3], cols: ['#3a2a30', '#1a1014'], alpha: 0.5, rise: 0.2 }) }],
  },

  cues: [
    { t: 0.04, sfx: 'live.kira.in', v: 0.6 },
    { t: 0.62, sfx: 'live.kira.pen', v: 0.5 },
    { t: T_DRIP + 0.18, sfx: 'live.kira.drip', v: 0.7 },
    ...STROKES.map((s, i) => ({ t: s.t0, sfx: i === 3 ? 'live.kira.underline' : 'live.kira.stroke', v: 0.75, pitch: 1 - i * 0.05 })),
    { t: T_RAISE, sfx: 'live.kira.held', v: 0.7 },
    { t: T_STAB, sfx: 'live.kira.stab', v: 1 },
    { t: T_SCAR, sfx: 'live.kira.scar', v: 0.6 },
  ],

  fx: [
    // -- ANTICIPATION: one red drop falls from the pen to the floor and spreads into ink that stays
    { t: T_DRIP, d: 0.2, pass: 'front', tag: 'props', fn: (g, lt, C) => {
      const h = pen(C), k = sat(lt / 0.18), z = Math.max(0, h.z * (1 - k * k));
      g.lineW(h.x, h.y + 0.2, z + 0.25, h.x, h.y + 0.2, z, P.red, 1, 1); g.lineW(h.x, h.y + 0.2, z, h.x, h.y + 0.2, z, P.hot, 1, 1);
    } },
    { t: T_DRIP + 0.18, d: T_OUT + 0.3 - T_DRIP - 0.18, pass: 'ground', tag: 'ground', fn: (g, lt, C) => {
      const T = T_DRIP + 0.18 + lt, r = 0.15 + 0.45 * sat(lt / 0.25) + (T > T_STAB ? 0.4 * sat((T - T_STAB) / 0.1) : 0), a = 1 - sat((T - T_OUT) / 0.3);
      g.pool({ x: C.x + 0.3 * (C.m || 1), y: C.y + 0.4, r, col: P.main, alpha: 0.85 * a }); g.pool({ x: C.x + 0.3 * (C.m || 1), y: C.y + 0.4, r: r * 0.6, col: P.void, alpha: 0.8 * a });
      if (lt < 0.12) g.ring({ x: C.x + 0.3 * (C.m || 1), y: C.y + 0.4, r: 0.3 + lt * 8, w: 1, col: P.hot, alpha: 1 - lt / 0.12 });
    } },
    // -- the strokes: ink forming at the page from the real pen hand, kept in the air until the stab
    ...STROKES.map((s) => ({ t: s.t0, d: T_STAB + 0.12 - s.t0, pass: 'front', tag: 'energy', fn: (g, lt, C) => {
      const T = s.t0 + lt, u = sat(lt / (s.t1 - s.t0)), flare = T >= T_STAB ? 1 - sat((T - T_STAB) / 0.12) : 1;
      const tip = inkAt(g, C, s, u, T >= T_STAB ? flare : 0.95, T >= T_STAB ? P.core : P.red);
      if (tip && T < s.t1 + 0.03) { const h = pen(C); g.taper({ x0: tip.x, y0: tip.y, z0: tip.z, x1: h.x, y1: h.y, z1: h.z, w0: 2, w1: 1, col: P.hot, alpha: 0.9 }); g.glint({ x: h.x, y: h.y, z: h.z, lt: (T - s.t0) % 0.12, dur: 0.12, r: 3, col: P.core, glow: P.red }); }
    } })),
    // -- each stroke opens a seam across the floor toward the judged man; they breathe through the held pen, flare on
    //    the stab, then close into dark scars
    ...STROKES.map((s, i) => ({ t: s.t0, d: T_OUT + 0.3 - s.t0, pass: 'ground', tag: 'crater', fn: (g, lt, C) => {
      const T = s.t0 + lt, L = seamOf(C, s), grow = sat(lt / (s.t1 - s.t0 + 0.06));
      const open = T < T_STAB ? 0.62 + 0.12 * Math.sin(T * 9 + i) : T < T_SCAR ? 1 : Math.max(0, 1 - sat((T - T_SCAR) / 0.3));
      if (open > 0.03) g.seam({ x0: L.x0, y0: L.y0, x1: lerp(L.x0, L.x1, grow), y1: lerp(L.y0, L.y1, grow), z: 0.02, open, w: T >= T_STAB && T < T_SCAR ? 9 : 7, cols: SEAM, lt: T, seed: C.seed + 31 * i });
      if (T >= T_SCAR) { const a = 0.85 * (1 - sat((T - T_SCAR - 0.25) / 0.45)); g.floorLine({ x0: L.x0, y0: L.y0, x1: L.x1, y1: L.y1, u: 1, col: P.void, w: 2, alpha: a }); g.floorLine({ x0: L.x0, y0: L.y0, x1: L.x1, y1: L.y1, u: 1, col: P.main, alpha: a * 0.7 }); }
    } })),
    // -- the held pen: a few red ink motes pulled up into the raised pen (the sentence gathers)
    { t: T_RAISE, d: T_STAB - T_RAISE, pass: 'split', tag: 'energy', fn: (g, lt, C) => { const h = pen(C); g.gather({ x: h.x, y: h.y, z: h.z, lt, n: 10, seed: C.seed + 7, r: [2, 3.6], z0: [0.5, 4], dur: [0.18, 0.26], loop: 0.26, until: 0.12, swirl: 0, len: 0.05, cols: [P.ink, P.main, P.red], core: P.hot, split: true }); } },
    // -- CLIMAX: thin red lightning along every seam, out to the judged man
    ...STROKES.map((s, i) => ({ t: T_STAB + i * 0.015, d: 0.22, pass: 'front', tag: 'lightning', fn: (g, lt, C) => { const L = seamOf(C, s); g.bolt({ x0: L.x0, y0: L.y0, z0: 0.2, x1: L.x1, y1: L.y1, z1: 0.1, seed: C.seed + 60 + i, regen: 0.05, disp: 0.12, depth: 4, branches: 1, w: 1, cols: BOLT, alpha: 1 - sat((lt - 0.12) / 0.1) }); } })),
    // -- the verdict on the judged man: four short seams close round his feet in a square, then shut
    { t: T_STAB + 0.03, d: 0.6, pass: 'ground', tag: 'crater', fn: (g, lt, C) => {
      const k = judged(C), r = lerp(2.2, 1.2, sat(lt / 0.1)), open = lt < 0.3 ? 1 : 1 - sat((lt - 0.3) / 0.3);
      if (open <= 0.03) return;
      const c = [[-r, -r * 0.7], [r, -r * 0.7], [r, r * 0.7], [-r, r * 0.7]];
      for (let q = 0; q < 4; q++) { const [ax, ay] = c[q], [bx, by] = c[(q + 1) % 4]; g.seam({ x0: k.x + ax, y0: k.y + ay, x1: k.x + bx, y1: k.y + by, z: 0.02, open, w: 4, cols: SEAM, lt, seed: C.seed + 90 + q }); }
    } },
    // -- THE SENTENCE: the court splits along one long seam through him and the judged man, edge to edge, and shuts
    { t: T_STAB, d: 0.42, pass: 'ground', tag: 'crater', fn: (g, lt, C) => {
      const k = judged(C), cx = Math.cos(k.a), cy = Math.sin(k.a) * 0.8, run = 6 + 34 * sat(lt / 0.05), open = lt < 0.16 ? 1 : 1 - sat((lt - 0.16) / 0.26);
      if (open > 0.03) g.seam({ x0: C.x - cx * run * 0.5, y0: C.y - cy * run * 0.5, x1: C.x + cx * run, y1: C.y + cy * run, z: 0.02, open, w: 14, cols: SEAM, lt, seed: C.seed + 77 });
    } },
    { t: T_STAB, d: 0.2, pass: 'front', tag: 'light', fn: (g, lt, C) => { const pg = page(C); g.glint({ x: pg.x, y: pg.y, z: pg.z + 0.4, lt, dur: 0.18, r: 9, col: P.core, glow: P.red }); g.glow(pg.x, pg.y, pg.z, 30 * (1 - sat(lt / 0.2)) + 4, P.red, 0.8 * (1 - sat(lt / 0.2)), 0.7); } },
    // -- AFTERMATH: red ink rising off the scars, slowly
    { t: T_SCAR, d: 0.75, pass: 'split', tag: 'sparks', fn: (g, lt, C) => { const k = judged(C); g.parts({ x: lerp(C.x, k.x, 0.5), y: lerp(C.y, k.y, 0.5), z: 0.1, lt, n: 14, seed: C.seed + 30, shape: 'taper', radial: false, r: [0.4, Math.max(2, k.L * 0.5)], up: [1.2, 2.6], grav: 0, turb: 0.15, life: [0.45, 0.7], stagger: 0.3, len: 0.08, size: [1, 1], cols: [P.hot, P.red, P.main], core: P.core, split: true }); } },
  ],

  // the sounds: ink, scratch and gravity (synthesized here, original - never a voice)
  sounds: {
    // in: the room goes quiet - a low hum and a breath of air falling
    'live.kira.in': (s) => { s.osc('sine', 73, 73, 0.6, { gain: 0.06, attack: 0.2 }); s.noise(0.5, { type: 'lowpass', f0: 600, f1: 150, gain: 0.035, attack: 0.15 }); return 0.62; },
    // the pen raised: a thin metallic glint
    'live.kira.pen': (s) => { s.metal(2600, 0.12, { gain: 0.03 }); s.osc('sine', 1760, 1760, 0.15, { gain: 0.012 }); return 0.16; },
    // the drip: a drop - a falling sine blip and a tiny wet tick
    'live.kira.drip': (s) => { s.osc('sine', 1400, 520, 0.07, { gain: 0.08 }); s.noise(0.015, { type: 'bandpass', f0: 2200, q: 4, gain: 0.05, attack: 0.001, at: 0.01 }); return 0.09; },
    // a stroke: a nib scratching paper, rough and fast, with a dull pressure under it
    'live.kira.stroke': (s) => { s.noise(0.1, { type: 'bandpass', f0: 4200, f1: 2400, q: 6, gain: 0.08, attack: 0.004 }); s.crackle(0.08, { rate: 120, f0: 3800, gain: 0.05 }); s.osc('sine', 120, 96, 0.1, { gain: 0.04 }); return 0.12; },
    // the underline: one long scratch, then the tail lifting
    'live.kira.underline': (s) => { s.noise(0.22, { type: 'bandpass', f0: 3000, f1: 4600, q: 7, gain: 0.08, attack: 0.01 }); s.crackle(0.2, { rate: 90, f0: 3600, gain: 0.04 }); s.osc('sine', 98, 82, 0.22, { gain: 0.04 }); return 0.24; },
    // the held pen: a rising dissonant pair (a tritone), barely there
    'live.kira.held': (s) => { s.osc('sine', 147, 160, 0.32, { gain: 0.04, attack: 0.2 }); s.osc('sine', 208, 226, 0.32, { gain: 0.03, attack: 0.22 }); return 0.33; },
    // the stab: a dry nib click, the floor splitting (low noise falling), a deep sub and a dark low bell (tritone)
    'live.kira.stab': (s) => {
      s.noise(0.012, { type: 'highpass', f0: 3200, gain: 0.3, attack: 0.0004 });
      s.noise(0.5, { type: 'lowpass', f0: 900, f1: 120, gain: 0.16, attack: 0.004, at: 0.01 });
      s.osc('sine', 70, 28, 0.8, { gain: 0.34, at: 0.005 });
      s.bell(147, 1.1, { gain: 0.05, index: 2.2, ratio: 1.41, at: 0.03 });
      return 0.85;
    },
    // the scars closing: a low grind tapering
    'live.kira.scar': (s) => { s.noise(0.4, { type: 'bandpass', f0: 400, f1: 180, q: 3, gain: 0.05, attack: 0.04 }); s.osc('sine', 110, 104, 0.45, { gain: 0.03, attack: 0.08 }); return 0.46; },
    'live.kira.step': (s) => { s.osc('sine', 130, 60, 0.08, { gain: 0.09 }); s.noise(0.03, { type: 'lowpass', f0: 800, gain: 0.05, attack: 0.002 }); return 0.09; },
  },
};

// ---------------------------------------------------------------- the ultimate overlay (Final Judgment, a3; registered by fx.js)
// Kira's language: seams (a red lip, a black void), ink strokes, thin red lightning. The start writes one stroke in
// the air at his hand and opens a seam under him; a step scratches a short seam; a hit cuts a seam across the beat;
// the finish (the free bucket) is the sentence: two long seams cross through the spot in an X, an ink pool spreads
// under it, red ink rises off the cut. Never ring + shards + glint.
const cut = (dx0, dy0, dx1, dy1, d, w, sd) => ({ t: 0, d, pass: 'ground', tag: 'crater', fn: (g, lt, C, b) => {
  const grow = sat(lt / 0.06), open = lt < d * 0.5 ? 1 : 1 - sat((lt - d * 0.5) / (d * 0.5));
  if (open > 0.03) g.seam({ x0: b.x + dx0, y0: b.y + dy0, x1: b.x + lerp(dx0, dx1, grow), y1: b.y + lerp(dy0, dy1, grow), z: 0.02, open, w, cols: SEAM, lt, seed: (b.seed | 0) + sd });
} });
export function ULT_KIT() {
  return {
    stage: { dark: 0.55, pool: 40, rim: 0.75, rimCol: P.red, floor: 0.2, floorCol: P.main },
    trail: { col: P.main, tint: 0.65, life: 0.22, alpha: 0.45, step: 1.4 },
    // ambient: a thin dark ink scar dragged under his feet
    fx: [{ t: 0, pass: 'ground', tag: 'ground', fn: (g, lt, C) => { if (C.env < 0.05) return; const f = C.who?.bodyFacing ?? C.who?.facing ?? 0; g.floorLine({ x0: C.hx - Math.cos(f) * 1.6, y0: C.hy - Math.sin(f) * 1.2, x1: C.hx, y1: C.hy, u: 1, col: P.main, w: 1, alpha: 0.6 * C.env }); } }],
    start: () => [
      cut(-1.4, 0.3, 1.6, -0.4, 0.7, 5, 1),
      { t: 0, d: 0.4, pass: 'front', tag: 'energy', fn: (g, lt, C, b) => { const h = g.jointAt(C.who, 'hand', C.s || 1) || { x: b.x, y: b.y, z: 4 }, u = sat(lt / 0.12), a = 1 - sat((lt - 0.25) / 0.15); g.taper({ x0: h.x - 0.8, y0: h.y, z0: h.z + 1.2, x1: lerp(h.x - 0.8, h.x + 0.8, u), y1: h.y, z1: lerp(h.z + 1.2, h.z - 0.6, u), w0: 1, w1: 3, cols: [P.red, P.main], alpha: a }); } },
    ],
    step: () => [cut(-0.6, -0.2, 0.7, 0.3, 0.35, 3, 2)],
    hit: () => [cut(-2, 0.6, 2.2, -0.7, 0.45, 5, 3), { t: 0, d: 0.16, pass: 'front', tag: 'lightning', fn: (g, lt, C, b) => g.bolt({ x0: b.x - 2, y0: b.y + 0.6, z0: 0.2, x1: b.x + 2.2, y1: b.y - 0.7, z1: 0.2, seed: (b.seed | 0) + 4, regen: 0.05, disp: 0.14, depth: 3, branches: 1, w: 1, cols: BOLT, alpha: 1 - sat(lt / 0.16) }) }],
    finish: () => [
      // the ink pool spreads under the spot first
      { t: 0, d: 1.6, pass: 'ground', tag: 'ground', fn: (g, lt, C, b) => { const r = 0.5 + 2.2 * sat(lt / 0.2), a = 1 - sat((lt - 1.0) / 0.6); g.pool({ x: b.x, y: b.y, r, col: P.main, alpha: 0.7 * a, dither: true }); g.pool({ x: b.x, y: b.y, r: r * 0.55, col: P.void, alpha: 0.85 * a }); } },
      // the sentence: two long seams cross through it (an X), one after the other
      cut(-4, -2.4, 4, 2.4, 1.1, 7, 5),
      { ...cut(-4, 2.4, 4, -2.4, 1.0, 7, 6), t: 0.08 },
      { t: 0.08, d: 0.2, pass: 'front', tag: 'lightning', fn: (g, lt, C, b) => { for (let k = 0; k < 2; k++) g.bolt({ x0: b.x - 4, y0: b.y + (k ? 2.4 : -2.4), z0: 0.2, x1: b.x + 4, y1: b.y + (k ? -2.4 : 2.4), z1: 0.2, seed: (b.seed | 0) + 9 + k, regen: 0.05, disp: 0.1, depth: 4, branches: 1, w: 1, cols: BOLT, alpha: 1 - sat((lt - 0.1) / 0.1) }); } },
      // red ink rising off the cut
      { t: 0.15, d: 1.0, pass: 'split', tag: 'sparks', fn: (g, lt, C, b) => g.parts({ x: b.x, y: b.y, z: 0.1, lt, n: 16, seed: (b.seed | 0) + 12, shape: 'taper', radial: false, r: [0.3, 3.4], up: [1.4, 3], grav: 0, turb: 0.15, life: [0.5, 0.8], stagger: 0.35, len: 0.08, size: [1, 1], cols: [P.hot, P.red, P.main], core: P.core, split: true }) },
    ],
    // a blink: a seam cut along the path he crossed
    dash: () => [{ t: 0, d: 0.5, pass: 'ground', tag: 'crater', fn: (g, lt, C, b) => { const open = 1 - sat((lt - 0.15) / 0.35); if (open > 0.03) g.seam({ x0: b.x, y0: b.y, x1: lerp(b.x, b.x1, sat(lt / 0.05)), y1: lerp(b.y, b.y1, sat(lt / 0.05)), z: 0.02, open, w: 4, cols: SEAM, lt, seed: (b.seed | 0) + 7 }); } }],
  };
}

export default script;
