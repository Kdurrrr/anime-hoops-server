// SPIDER's Awakening, "IMMA DO MY OWN THING.", with the real player (live cinematic; registered by index.js through
// registerLiveScript, script id = the Style id, length = the room's hold, AWAKEN.hold), and his live ultimate kit
// (ULT_KIT, registered by fx.js). No portrait, no mask, no emblem, no drawn spider: the customised player himself and
// thin silk lines, every one of them leaving a real hand. Reference: request 12 s.11 (the game's own cutscene, spi
// 4:56-5:04, is a headphones close-up: not drawn).
//
// (q14) The idea: THE SWING. A wall-crawler: he waits low with a hand on the floor, the sense tingles, he shoots a line
// up at the hoop and the line YANKS him into the air; he lets go at the top, corkscrews, zips a second line down to the
// floor and lands on it three-point (feet wide, one hand flat, the other arm up) - and the web under his hand shivers
// with the landing. Thin, quick, light: high strings, never a boom, never a ring of spokes round him.
// The six phases (2.7 s, the Style's hold) - its own beat grid: the tingle 0.52 / 0.62 / 0.72, THWIP 0.86, the yank
// 0.98, the release 1.3, the zip 1.42, the landing 1.58, the look 1.95
//   ESTABLISHMENT 0 - 0.5    pull out to 0.8 on him and the hoop; he sinks into a crawler's crouch, the weak hand
//                            down on the floor, the head scanning
//   ANTICIPATION  0.5 - 0.86 THE TINGLE: the head snaps round (a hard push in on the head), thin wavy lines jitter
//                            round the real head three times; the strong arm cocks
//   ESCALATION    0.86 - 1.56 THWIP: the strong arm fires straight up, a line runs from that hand to the hoop and goes
//                            taut (twang); the line yanks him up and along (the camera cut wide, rolling with the
//                            pendulum); at the top he lets go (the line falls slack), corkscrews in the air, and the
//                            weak hand zips a second line down to the floor
//   CLIMAX        1.58       THE LANDING: three-point - feet wide, the weak hand flat on the zip line's end, the strong
//                            arm up behind; the web there spreads under the hand and shivers (every strand rings),
//                            the camera drops low and close
//   AFTERMATH     1.6 - 2.3  he holds the crouch; the strands settle; a last short tingle as his head comes up to the
//                            defender; the frame opens on the defender; the title
//   RETURN        2.3 - 2.7  he rises; the web fades; camera and light home
import { sat, lerp, hsh, TAU } from '../../live/kit.js';

const P = { core: '#ffffff', hot: '#ffd6da', mid: '#ff2a3d', deep: '#8e1020', dark: '#16171d', ink: '#07080b', cyan: '#46d6ff', web: '#e6ecf5', shade: '#8f96a8' };
const HOLD = 'hold', DUR = 2.7;
const TING = [0.52, 0.62, 0.72], T_THWIP = 0.86, T_TAUT = 0.93, T_YANK = 0.98, T_TOP = 1.28, T_LET = 1.32, T_ZIP = 1.42, T_LAND = 1.58, T_LOOK = 1.95;
const J = {}, J2 = {}, S1 = {};
const SILK = ['#5a6070', P.web];

// where the first line sticks: the hoop (rim height) when it is near enough and on his side, else a point up ahead
function anchor(C) {
  const R = C.R; if (R.spa) return R.spa;
  const rim = C.subject ? C.subject('rim', S1) : null, m = C.m || 1;
  const d = rim ? Math.hypot(rim.x - C.x, rim.y - C.y) : 99;
  R.spa = rim && d > 3 && d < 28 && (rim.x - C.x) * m > -2 ? { x: rim.x, y: rim.y, z: (rim.z || 10) + 0.3 } : { x: C.x + m * 6, y: C.y - 1.5, z: 12 };
  return R.spa;
}
const hand = (C, nm, out) => (C.joint ? C.joint(nm, out) : { x: C.hx, y: C.hy, z: (C.hz || 0) + 4 });
// a small web splat where a line sticks: short irregular spokes and one ring of straight chords (k grows 0..1)
function splat(g, x, y, z, k, a, sd, R = 0.5, flat = false) {
  if (a <= 0.02 || k <= 0) return;
  const n = 6, pts = [];
  for (let i = 0; i < n; i++) {
    const an = (i / n) * TAU + (hsh(sd, i) - 0.5) * 0.7, r = R * k * (0.6 + 0.6 * hsh(sd + 1, i));
    const px = x + Math.cos(an) * r, py = flat ? y + Math.sin(an) * r * 0.62 : y, pz = flat ? z : z + Math.sin(an) * r / 0.42;
    g.lineW(x, y, z, px, py, pz, i % 3 ? P.web : P.shade, 1, a); pts.push([lerp(x, px, 0.55), lerp(y, py, 0.55), lerp(z, pz, 0.55)]);
  }
  for (let i = 0; i < n; i++) { const p0 = pts[i], p1 = pts[(i + 1) % n]; g.lineW(p0[0], p0[1], p0[2], p1[0], p1[1], p1[2], P.web, 1, a * 0.8); }
}
// the floor web under the landing hand: irregular spokes (each a taut silk strand that rings with the landing) and two
// rings of straight chords between neighbours
function floorWeb(g, C, x, y, lt, a) {
  const n = 8, grow = sat(lt / 0.1), sd = C.seed + 211, E = [];
  for (let i = 0; i < n; i++) {
    const an = (i / n) * TAU + (hsh(sd, i) - 0.5) * 0.55, L = (1.8 + 1.9 * hsh(sd + 1, i)) * grow;
    const ex = x + Math.cos(an) * L, ey = y + Math.sin(an) * L * 0.62;
    g.elastic({ x0: x, y0: y, z0: 0.02, x1: ex, y1: ey, z1: 0.02, lt: lt + hsh(sd + 2, i) * 0.02, k: 58, damp: 6.5, sag: 2.2, w: 1, cols: SILK, alpha: a });
    E.push([an, L]);
  }
  for (const f of [0.34, 0.66, 0.92]) for (let i = 0; i < n; i++) {
    const [a0, l0] = E[i], [a1, l1] = E[(i + 1) % n];
    g.lineW(x + Math.cos(a0) * l0 * f, y + Math.sin(a0) * l0 * f * 0.62, 0.02, x + Math.cos(a1) * l1 * f, y + Math.sin(a1) * l1 * f * 0.62, 0.02, f > 0.8 ? P.shade : P.web, 1, a * (f > 0.8 ? 0.6 : 0.9));
  }
}
// the sense: short wavy lines jittering round the real head (k 0..1 the strength)
function tingle(g, C, lt, k, sd) {
  if (k <= 0.02) return;
  const h = C.joint ? C.joint('head', J2) : { x: C.hx, y: C.hy, z: 5.6 }, tick = Math.floor(lt * 30);
  for (let i = 0; i < 6; i++) {
    const an = -Math.PI * (0.12 + 0.76 * (i / 5)), r = 1.35 + 0.3 * hsh(sd, tick, i), x = h.x + Math.cos(an) * r, z = h.z + 0.3 - Math.sin(an) * r / 0.42 * 0.55;
    g.waveform({ x, y: h.y + 0.1, z, len: 9, amp: 1.6, cyc: 2, ph: tick * 2.1 + i, ang: -an, w: 1, col: i % 2 ? P.web : P.mid, alpha: k * (hsh(sd + 3, tick, i) < 0.2 ? 0.4 : 1) });
  }
}

const script = {
  id: 'spider', name: 'spider.ownThing', dur: DUR, tail: 1.6, pal: P,
  title: { t: 1.86, d: 0.7, text: 'IMMA DO MY OWN THING.', scale: 2, y: 0.8, pal: ['#ffffff', P.mid], bar: P.deep },

  // ---------------------------------------------------------------- the body: crawl, tingle, the swing, the corkscrew, three-point
  body: {
    face: [[0, 0.3], [0.5, 0.3], [TING[0], 0.6, 'snap'], [T_THWIP, 0.5], [T_TOP, 0.2, 'io'], [T_LAND, 0.35, 'snap'], [DUR, 0.25, 'io']],
    spin: [[0, 0], [T_LET, 0], [T_LAND - 0.03, TAU, 'io'], [DUR, TAU]],
    turn: [[0, 0], [0.3, -0.4, 'io'], [0.5, -0.4], [TING[0], 0.5, 'snap'], [T_THWIP, 0.2, 'io'], [T_LAND, 0], [T_LOOK, 0.45, 'snap'], [2.45, 0, 'io']],
    crouch: [[0, 0.2], [0.3, 0.85, 'io'], [0.5, 0.8], [0.82, 0.9, 'io'], [0.9, 0.1, 'snap'], [1.22, 0.55, 'io'], [1.45, 0.4], [T_LAND, 0.95, 'snap'], [1.75, 0.85, 'out3'], [2.25, 0.8], [2.55, 0.2, 'io'], [DUR, 0.1, 'io']],
    lf: [[0, 0], [0.3, 0.55, 'io'], [0.82, 0.6], [0.9, -0.2, 'snap'], [1.25, 0.2], [T_LAND, 0.7, 'snap'], [2.25, 0.6], [2.55, 0.1, 'io'], [DUR, 0, 'io']],
    lr: [[0, 0], [0.3, 0.15], [0.9, -0.2, 'snap'], [T_LAND, 0.25, 'snap'], [2.3, 0.2], [DUR, 0, 'io']],
    lift: [[0, 0], [0.88, 0], [1.0, 1.2, 'out'], [T_TOP, 4.2, 'out3'], [1.4, 4.0, 'io'], [T_LAND - 0.02, 0.1, 'in3'], [T_LAND, 0, 'snap'], [DUR, 0]],
    slide: [[0, [0, 0]], [0.88, [0, 0]], [T_TOP, [2.6, -0.3], 'out'], [T_LAND, [0, 0], 'in'], [DUR, [0, 0]]],
    wide: [[0, 0.3], [0.3, 0.9, 'io'], [0.88, 0.9], [0.95, 0.2, 'snap'], [1.25, 0.35], [T_LAND, 1.1, 'snap'], [2.25, 1.0], [2.55, 0.35, 'io'], [DUR, 0.1, 'io']],
    nod: [[0, 0.2], [0.5, 0.2], [TING[0], -0.15, 'snap'], [T_THWIP, -0.3, 'io'], [1.3, 0.2], [T_LAND, 0.35, 'snap'], [T_LOOK, -0.1, 'snap'], [2.5, 0.05], [DUR, 0.05]],
    hip: [[0, 0], [0.82, -0.25, 'io'], [0.9, 0.3, 'snap'], [T_LAND, -0.2, 'snap'], [2.3, 0, 'io']], hipLag: 0.06,
    // the strong hand: low, cocked, fires straight up at the hoop and holds the line, lets go, up and back on landing;
    // the weak hand: flat on the floor in the crouch, free in the swing, fires down, flat on the floor again
    hS: [[0, [0.4, 0.5, -1.6]], [0.3, [0.6, 0.6, -1.3], 'io'], [0.82, [0.4, 0.4, -0.6], 'io'], [T_THWIP, [0.5, 0.2, 2.6], 'snap'], [T_TOP, [0.4, 0.2, 2.5]], [T_LET, [0.2, 0.8, 0.4], 'snap'], [T_LAND, [-0.4, 0.9, 0.9], 'snap'], [2.25, [-0.3, 0.9, 0.7]], [2.55, [0.3, 0.55, -1.4], 'io'], [DUR, [0.35, 0.5, -1.6], 'io']],
    hW: [[0, [0.4, 0.5, -1.6]], [0.3, [0.8, 0.3, -2.7], 'io'], [0.82, [0.8, 0.3, -2.7]], [0.9, [0.3, 0.6, -1.2], 'snap'], [T_TOP, [0.5, 0.6, -0.8]], [T_ZIP, [0.9, 0.3, -1.6], 'snap'], [T_LAND, [0.9, 0.25, -2.9], 'snap'], [2.25, [0.9, 0.25, -2.8]], [2.55, [0.4, 0.5, -1.5], 'io'], [DUR, [0.35, 0.5, -1.6], 'io']],
    pS: [[0, 0], [T_LAND, 1], [2.5, 0]], pW: [[0, 0]],
    fS: [[0, [0.05, 0.5, 0]], [0.3, [0, 0.85, 0], 'io'], [0.88, [0, 0.85, 0]], [0.95, [0, 0.4, 0.2], 'snap'], [1.25, [0.3, 0.45, 0.9], 'io'], [T_LAND - 0.02, [0.1, 0.9, 0.1], 'in'], [T_LAND, [0.1, 0.95, 0], 'snap'], [2.3, [0.1, 0.9, 0]], [2.55, [0.05, 0.5, 0], 'io'], [DUR, [0.05, 0.5, 0]]],
    fW: [[0, [-0.05, 0.5, 0]], [0.3, [-0.3, 0.8, 0], 'io'], [0.88, [-0.3, 0.8, 0]], [0.95, [0, 0.4, 0.4], 'snap'], [1.25, [0.2, 0.4, 1.1], 'io'], [T_LAND - 0.02, [-0.4, 0.8, 0.1], 'in'], [T_LAND, [-0.5, 0.85, 0], 'snap'], [2.3, [-0.5, 0.8, 0]], [2.55, [-0.05, 0.5, 0], 'io'], [DUR, [-0.05, 0.5, 0]]],
    fSon: [[0, 0], [0.2, 1], [2.6, 1], [DUR, 0]], fWon: [[0, 0], [0.2, 1], [2.6, 1], [DUR, 0]],
    hair: 1,
  },

  // ---------------------------------------------------------------- the camera: in hard on the head for the sense, cut wide
  // for the swing and roll with the pendulum, drop low and close on the landing
  lens: {
    follow: 0.3,
    z: [[0, 1], [0.4, 0.8, 'crit'], [0.5, 0.82], [TING[0], 1.7, 'snap'], [0.84, 1.82, 'push'], [T_THWIP, 1.2, HOLD], [T_TOP, 1.1, 'io'], [1.5, 1.4, 'io'], [T_LAND, 1.9, 'crit'], [1.78, 1.8], [2.05, 1.2, 'crit'], [2.3, 1.15], [2.64, 1, 'io'], [DUR, 1]],
    target: [[0, 'hero'], [0.4, 'pair:rim', 'crit'], [0.5, 'pair:rim'], [TING[0], 'hero', 'snap'], [1.8, 'hero'], [2.05, 'pair:defender', 'crit'], [2.3, 'pair:defender'], [2.6, 'hero', 'crit'], [2.66, 'hero']],
    ox: [[0, 0], [DUR, 0]],
    oy: [[0, 0], [DUR, 0]],
    roll: [[0, 0], [T_THWIP, 0], [1.12, -4, 'io'], [T_TOP + 0.04, 3, 'io'], [T_LAND, 0, 'crit'], [DUR, 0]],
    fz: [[0, 3.2], [TING[0], 5.0, 'snap'], [0.84, 5.0], [T_THWIP, 4.5, HOLD], [T_TOP, 5.2, 'io'], [T_LAND, 1.6, 'crit'], [1.9, 2.4, 'io'], [DUR, 3.2]],
  },
  shake: [],
  kick: [{ t: T_THWIP, amp: 1.4, dir: 'up', f: 14 }, { t: T_YANK, amp: 2.2, dir: 'up', f: 12 }, { t: T_LAND, amp: 4.5, dir: 'down', f: 11, damp: 0.6 }],

  // ---------------------------------------------------------------- light: a dark crawl space, open in the air, close at the landing
  stage: {
    col: '#07060a',
    dark: [[0, 0], [0.4, 0.35], [TING[0], 0.8, 'snap'], [T_THWIP, 0.6, HOLD], [1.5, 0.7], [T_LAND, 0.86, 'snap'], [2.2, 0.72], [2.64, 0, 'io']],
    pool: [[0, 90], [TING[0], 30, 'snap'], [T_THWIP, 62, HOLD], [T_LAND, 40, 'snap'], [2.2, 60], [2.64, 90]],
    mono: [[0, 0], [TING[0], 0.45, 'snap'], [T_THWIP, 0.25, HOLD], [2.4, 0.2], [2.64, 0]],
    bars: [[0, 0], [DUR, 0]],
    rimCol: P.mid, rim: [[0, 0], [TING[0], 0.9, 'snap'], [T_THWIP, 0.6], [T_LAND, 1, 'snap'], [2.3, 0.4], [2.64, 0]],
    floorCol: P.mid, floor: [[0, 0], [T_LAND, 0.45, 'snap'], [2.3, 0.12], [DUR, 0]],
    floorR: [[0, 3], [T_LAND, 5, HOLD], [DUR, 3]],
    vignCol: '#050307', vign: [[0, 0], [TING[0], 0.6, 'snap'], [2.4, 0.5], [2.64, 0, 'io']],
  },
  aura: {
    k: [[0, 0], [TING[0], 0.6, 'snap'], [T_THWIP, 0.4], [T_LAND, 1.0, 'snap'], [2.2, 0.5], [2.64, 0, 'io']],
    h: 6, amp: 1, speed: 3, side: 1, w: 1, alpha: 0.6, cols: [P.core, P.hot, P.mid, P.deep, P.dark],
  },
  // no flash, no impact frame, no radial lines: the climax is the landing on a web that rings
  lines: [],
  plant: {
    sfx: 'live.spider.paw', v: 0.5,
    fx: [{ d: 0.45, pass: 'split', tag: 'dust', fn: (g, lt, C, it) => g.parts({ x: it.x, y: it.y, z: [0, 0.15], lt, n: 5, seed: C.seed + it.plant.i * 5, shape: 'dot', r: [0.1, 0.4], speed: [0.8, 2], up: [0.1, 0.5], drag: 3, grav: 2, life: [0.25, 0.4], size: 1, cols: ['#c9c2b2', '#8a8578'], split: true }) }],
  },

  cues: [
    { t: 0.12, sfx: 'live.spider.crouch', v: 0.6 },
    ...TING.map((t, i) => ({ t, sfx: 'live.spider.tingle', v: 0.7 - i * 0.12, pitch: 1 + i * 0.06 })),
    { t: T_THWIP, sfx: 'live.spider.thwip', v: 0.85 },
    { t: T_TAUT, sfx: 'live.spider.twang', v: 0.7, pitch: 1 },
    { t: T_YANK, sfx: 'live.spider.swing', v: 0.8 },
    { t: T_TOP, ghost: { col: P.mid, tint: 0.7, life: 0.4, alpha: 0.45, hold: 0.05 }, at: T_TOP - 0.02 },
    { t: T_LET, sfx: 'live.spider.let', v: 0.6 },
    { t: 1.44, ghost: { col: P.web, tint: 0.7, life: 0.3, alpha: 0.4 }, at: 1.42 },
    { t: T_ZIP, sfx: 'live.spider.zip', v: 0.8 },
    { t: T_LAND, sfx: 'live.spider.land', v: 1 },
    { t: T_LOOK, sfx: 'live.spider.tingle', v: 0.4, pitch: 1.2 },
  ],

  fx: [
    // -- ESTABLISHMENT: a puff where the weak hand meets the floor
    { t: 0.3, d: 0.4, pass: 'split', tag: 'dust', fn: (g, lt, C) => { const h = hand(C, 'handW', J); g.parts({ x: h.x, y: h.y, z: [0, 0.1], lt, n: 5, seed: C.seed + 3, shape: 'dot', r: [0.1, 0.3], speed: [0.5, 1.5], up: [0, 0.4], drag: 3, grav: 2, life: [0.25, 0.4], size: 1, cols: ['#c9c2b2', '#8a8578'], split: true }); } },
    // -- ANTICIPATION: the tingle round the real head, three times, and once more on the look
    ...TING.map((t, i) => ({ t, d: 0.09, pass: 'front', tag: 'energy', fn: (g, lt, C) => tingle(g, C, t + lt, (1 - i * 0.15) * (1 - sat((lt - 0.06) / 0.03)), C.seed + 17 + i) })),
    { t: T_LOOK, d: 0.12, pass: 'front', tag: 'energy', fn: (g, lt, C) => tingle(g, C, T_LOOK + lt, 0.6 * (1 - sat((lt - 0.07) / 0.05)), C.seed + 23) },
    // -- ESCALATION: THWIP - the line from the real strong hand to the hoop: shot out, taut (it rings), held while it
    // yanks him, let go (it falls slack and away)
    { t: T_THWIP, d: T_LET - T_THWIP + 0.4, pass: 'front', tag: 'energy', fn: (g, lt, C) => {
      const T = T_THWIP + lt, A = anchor(C), h = hand(C, 'handS', J);
      if (T < T_TAUT) { const k = sat(lt / (T_TAUT - T_THWIP)); g.lineW(h.x, h.y, h.z, lerp(h.x, A.x, k), lerp(h.y, A.y, k), lerp(h.z, A.z, k), P.web, 1, 1); return; }
      if (T < T_LET) { g.elastic({ x0: h.x, y0: h.y, z0: h.z, x1: A.x, y1: A.y, z1: A.z, lt: T - T_TAUT, k: 70, damp: 8, sag: 3, w: 1, cols: SILK }); splat(g, A.x, A.y, A.z, sat((T - T_TAUT) / 0.06), 1, C.seed + 31, 0.6); return; }
      const u = sat((T - T_LET) / 0.35), mx = lerp(h.x, A.x, 0.5), my = lerp(h.y, A.y, 0.5), mz = lerp(h.z, A.z, 0.5) - 3 * u;
      g.lineW(A.x, A.y, A.z, mx, my, mz, P.web, 1, 1 - u); g.lineW(mx, my, mz, lerp(mx, h.x, 1 - u), lerp(my, h.y, 1 - u), mz - 2 * u, P.shade, 1, 1 - u);
      splat(g, A.x, A.y, A.z, 1, 1 - u, C.seed + 31, 0.6);
    } },
    // the yank: a short streak of air under him, rising
    { t: T_YANK, d: 0.35, pass: 'back', tag: 'sparks', fn: (g, lt, C) => g.parts({ x: C.hx, y: C.hy, lt, n: 8, seed: C.seed + 41, shape: 'vline', radial: false, r: [0.2, 0.8], z: [0.5, 3], up: [-6, -3], life: [0.15, 0.3], len: 3, size: 1, cols: [P.web, P.hot] }) },
    // the zip: the weak hand fires a line down to the floor spot ahead of the landing; it shortens as he falls onto it
    { t: T_ZIP, d: T_LAND - T_ZIP + 0.08, pass: 'front', tag: 'energy', fn: (g, lt, C) => {
      const T = T_ZIP + lt, h = hand(C, 'handW', J), R = C.R, fp = R.spz || (R.spz = { x: C.x + (C.m || 1) * 0.8, y: C.y + 0.35 });
      const k = sat(lt / 0.05), x = lerp(h.x, fp.x, k), y = lerp(h.y, fp.y, k), z = lerp(h.z, 0.02, k);
      g.lineW(h.x, h.y, h.z, x, y, z, P.web, 1, T < T_LAND ? 1 : 1 - sat((T - T_LAND) / 0.08));
      if (k >= 1) splat(g, fp.x, fp.y, 0.02, 1, 0.9, C.seed + 51, 0.4, true);
    } },
    // -- CLIMAX: the web under the landing hand spreads and every strand rings with the landing (and settles)
    { t: T_LAND, d: DUR - T_LAND + 0.1, pass: 'back', tag: 'ground', fn: (g, lt, C) => {
      const fp = C.R.spz || { x: C.x + (C.m || 1) * 0.8, y: C.y + 0.35 }, a = 1 - sat((lt - 0.75) / 0.35);
      floorWeb(g, C, fp.x, fp.y, lt, a);
    } },
    // a low puff of floor dust out from the feet and the hand (light, not a crater)
    { t: T_LAND, d: 0.7, pass: 'split', tag: 'dust', fn: (g, lt, C) => g.dust({ x: C.x, y: C.y, lt, n: 8, seed: C.seed + 61, r0: 0.4, r1: 2.6, cols: ['#c9c2b2', '#8a8578'] }) },
    // a pair of quick red-white strands flicked off the raised strong hand on the landing (the follow-through)
    { t: T_LAND, d: 0.22, pass: 'front', tag: 'energy', fn: (g, lt, C) => { const h = hand(C, 'handS', J), u = sat(lt / 0.08), b = sat((lt - 0.1) / 0.12); for (let i = 0; i < 2; i++) { const an = -0.9 - i * 0.7, L = 1.6 * u * (1 - b); g.taper({ x0: h.x, y0: h.y, z0: h.z, x1: h.x - (C.m || 1) * Math.cos(an) * L, y1: h.y, z1: h.z - Math.sin(an) * L / 0.42 * 0.4, w0: 1, w1: 1, col: i ? P.mid : P.web, alpha: 1 - b }); } } },
  ],

  // the sounds (synthesized here, original): thin and high - a shimmer, filtered thwips, plucked strings, a light
  // landing (never a boom, never a voice)
  sounds: {
    'live.spider.crouch': (s) => { s.noise(0.2, { type: 'bandpass', f0: 900, f1: 500, q: 1.5, gain: 0.04, attack: 0.05 }); s.osc('sine', 150, 90, 0.06, { gain: 0.08, at: 0.16 }); return 0.24; },
    // the sense: two close high sines beating (a shimmer) with a fast tremolo, a tiny chirp
    'live.spider.tingle': (s) => { const a = s.osc('sine', 3150, 3150, 0.14, { gain: 0.025 }); s.trem(a, 32, 0.9); s.osc('sine', 3290, 3290, 0.14, { gain: 0.02 }); s.osc('triangle', 2400, 3600, 0.05, { gain: 0.015 }); return 0.15; },
    'live.spider.thwip': (s) => { s.noise(0.05, { type: 'bandpass', f0: 3400, f1: 1800, q: 4, gain: 0.2, attack: 0.002 }); s.sweep(2800, 900, 0.08, { gain: 0.06, q: 3 }); return 0.1; },
    // a plucked silk string: a triangle with a quick decay, its octave, a click
    'live.spider.twang': (s) => { s.osc('triangle', 196, 194, 0.35, { gain: 0.09, lp: 2600 }); s.osc('sine', 392, 390, 0.25, { gain: 0.04 }); s.noise(0.006, { type: 'highpass', f0: 5000, gain: 0.08 }); return 0.36; },
    'live.spider.swing': (s) => { s.sweep(380, 1500, 0.22, { gain: 0.09, q: 1.3 }); s.sweep(1500, 600, 0.2, { gain: 0.07, q: 1.3, at: 0.2 }); s.osc('triangle', 220, 160, 0.3, { gain: 0.03, lp: 1500 }); return 0.42; },
    'live.spider.let': (s) => { s.osc('triangle', 330, 150, 0.12, { gain: 0.04, lp: 2000 }); s.noise(0.04, { type: 'highpass', f0: 4000, gain: 0.05 }); return 0.13; },
    'live.spider.zip': (s) => { s.noise(0.04, { type: 'bandpass', f0: 3800, f1: 2200, q: 4, gain: 0.16 }); s.sweep(1600, 5200, 0.12, { gain: 0.05, q: 5 }); return 0.14; },
    // the landing: a soft knock, a shoe squeak, the web's strings ringing (a detuned pair)
    'live.spider.land': (s) => {
      s.osc('sine', 150, 60, 0.14, { gain: 0.28 });
      s.noise(0.03, { type: 'bandpass', f0: 1200, q: 1.2, gain: 0.12 });
      s.osc('sine', 2400, 2900, 0.05, { gain: 0.02, at: 0.02 });
      s.osc('triangle', 262, 262, 0.5, { gain: 0.06, lp: 2400, at: 0.01 }); s.osc('triangle', 265, 265, 0.5, { gain: 0.05, lp: 2400, at: 0.01 });
      return 0.52;
    },
    'live.spider.paw': (s) => { s.osc('sine', 170, 90, 0.05, { gain: 0.1 }); s.noise(0.015, { type: 'bandpass', f0: 1600, q: 2, gain: 0.05 }); return 0.06; },
  },
};

// ---------------------------------------------------------------- the ultimate overlay (Catch, a3; registered by fx.js)
// Spider's language: thin taut silk lines from his real hands, small splats where they stick, strands that ring. The
// start fires a line from his hand up into the air (it sticks and rings); a step leaves a tiny splat at the feet; a hit
// is a taut line from his hand to the spot that twangs; the finish (the slam) is the web catching the floor: an
// irregular web at the spot whose strands ring, and three long draglines out to the floor that twang and fade. Never a
// ring of spokes and circles, never shards and a glint. A blink is a zip line along the path with a splat at each end.
export function ULT_KIT() {
  const handOf = (g, C, sd = 1) => g.jointAt(C.who, 'hand', sd * (C.s || 1));
  return {
    impactFrames: false,
    stage: { dark: 0.42, pool: 46, rim: 0.7, rimCol: P.mid, floor: 0.12, floorCol: P.deep },
    trail: { col: P.web, tint: 0.6, life: 0.16, alpha: 0.38, step: 2 },
    // ambient: one short silk line hanging from the strong hand, swaying
    fx: [{ t: 0, pass: 'front', tag: 'energy', fn: (g, lt, C) => { if (C.env < 0.05) return; const h = handOf(g, C); if (h) g.lineW(h.x, h.y, h.z, h.x + Math.sin(lt * 2.2) * 0.3, h.y, h.z - 1.3, P.web, 1, 0.8 * C.env); } }],
    start: () => [{ t: 0, d: 0.5, pass: 'front', tag: 'energy', fn: (g, lt, C, b) => { const h = handOf(g, C) || { x: b.x, y: b.y, z: 4 }, ax = b.x + (C.m || 1) * 2, ay = b.y - 1, az = 11, k = sat(lt / 0.06), a = 1 - sat((lt - 0.35) / 0.15);
      if (k < 1) g.lineW(h.x, h.y, h.z, lerp(h.x, ax, k), lerp(h.y, ay, k), lerp(h.z, az, k), P.web, 1, 1);
      else { g.elastic({ x0: h.x, y0: h.y, z0: h.z, x1: ax, y1: ay, z1: az, lt: lt - 0.06, k: 70, damp: 8, sag: 3, w: 1, cols: SILK, alpha: a }); splat(g, ax, ay, az, 1, a, C.seed + 3, 0.6); } } }],
    step: () => [{ t: 0, d: 0.4, pass: 'ground', tag: 'ground', fn: (g, lt, C, b) => splat(g, b.x, b.y, 0.02, sat(lt / 0.05), 1 - sat((lt - 0.2) / 0.2), C.seed + 7 + Math.floor(b.x * 3), 0.35, true) }],
    hit: () => [{ t: 0, d: 0.35, pass: 'front', tag: 'energy', fn: (g, lt, C, b) => { const h = handOf(g, C); if (!h || Math.hypot(h.x - b.x, h.y - b.y) < 0.6) return; g.elastic({ x0: h.x, y0: h.y, z0: h.z, x1: b.x, y1: b.y, z1: (b.z || 0) + 3, lt, k: 70, damp: 8, sag: 3, w: 1, cols: SILK, alpha: 1 - sat((lt - 0.2) / 0.15) }); } }],
    finish: () => [
      // the web catches the floor: an irregular web at the spot, every strand ringing, then settling and fading
      { t: 0, d: 1.2, pass: 'ground', tag: 'ground', fn: (g, lt, C, b) => floorWeb(g, C, b.x, b.y, lt, 1 - sat((lt - 0.8) / 0.4)) },
      // three long draglines out to the floor, each sticking with a splat, twanging, then fading
      ...[0, 1, 2].map((i) => ({ t: 0.03 * i, d: 0.9, pass: 'ground', tag: 'energy', fn: (g, lt, C, b) => {
        const an = hsh(C.seed + 71, i) * TAU, L = 4 + 2.5 * hsh(C.seed + 73, i), k = sat(lt / 0.07), ex = b.x + Math.cos(an) * L * k, ey = b.y + Math.sin(an) * L * k * 0.62, a = 1 - sat((lt - 0.55) / 0.35);
        if (k < 1) g.lineW(b.x, b.y, 0.02, ex, ey, 0.02, P.web, 1, a);
        else { g.elastic({ x0: b.x, y0: b.y, z0: 0.02, x1: ex, y1: ey, z1: 0.02, lt: lt - 0.07, k: 64, damp: 7, sag: 3, w: 1, cols: SILK, alpha: a }); splat(g, ex, ey, 0.02, 1, a, C.seed + 75 + i, 0.4, true); }
      } })),
    ],
    // a blink: a zip line along the path, a splat at each end, ringing once
    dash: () => [{ t: 0, d: 0.45, pass: 'ground', tag: 'energy', fn: (g, lt, C, b) => { const a = 1 - sat((lt - 0.25) / 0.2); g.elastic({ x0: b.x, y0: b.y, z0: 0.02, x1: b.x1, y1: b.y1, z1: 0.02, lt, k: 64, damp: 8, sag: 2, w: 1, cols: SILK, alpha: a }); splat(g, b.x, b.y, 0.02, 1, a, C.seed + 81, 0.35, true); splat(g, b.x1, b.y1, 0.02, 1, a, C.seed + 83, 0.35, true); } }],
  };
}

export default script;
