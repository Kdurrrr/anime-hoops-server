// LUKA's Awakening, "THE ONE AND ONLY", with the real player (live cinematic; registered by index.js through
// registerLiveScript, script id = the Style id, length = the room's hold, AWAKEN.hold), and his live ultimate kit
// (registered from fx.js). No portrait, no likeness: the customised player himself does the basketball.
// (q14) The idea: AN ISOLATION, FILMED LIKE A REPLAY. No power-up and no explosion: the camera, the light and the sound
// serve the dribble. The arena clears out round him and the man in front of him (wide, low, both lit); the real ball
// goes to the floor on a deliberate rhythm that tightens - a high slow dribble, the hesitation (he leans in, the ball
// low and held, then snaps back), then a combo of four (crossover, crossback, between the legs, crossover) with the
// ball travelling between his real hands and a sneaker squeak on every plant. The jab - and then THE STEP-BACK IN SLOW
// MOTION: a speed ramp. The world drains to grey, the dust from the push-off hangs in the air, a stroboscopic chain of
// his own body is left along the hop, the black rubber skid draws itself on the floor from the jab foot, and the
// defender's light goes out: the space is the climax. The landing snaps back to real time and colour, the ball rises
// to the set point, a pump; the camera never rolls and nothing flashes.
//
// Six phases (2.9 s = awakening.hold), a dribble grid that tightens, then stretches:
//   ESTABLISHMENT 0 - 0.45   the clear-out: wide and low on him and the defender ('pair:defender', z 0.8), both lit,
//                            one high slow dribble (0.22)
//   ANTICIPATION  0.45 - 0.86 the hesitation: a low bounce as he leans in (0.6), the snap back (0.76, squeak); the
//                            camera creeps in on the ball (fz 1.8: the dribble's height)
//   ESCALATION    0.86 - 1.42 the combo: bounces 0.90 1.02 1.14 1.26 (the camera bumps on each), the ball hand to hand;
//                            the jab (1.34): strong foot forward, the ball ripped to the hip
//   CLIMAX        1.42 - 1.88 the step-back in slow motion (0.46 s for a 0.2 s hop): grey world, hanging dust, a strobe
//                            of his real body, the skid drawn from the jab, the defender left in the dark; the camera
//                            dollies back with him to hold the gap
//   AFTERMATH     1.88 - 2.45 the landing in real time (both feet, colour back), the ball to the set point (2.0), a
//                            pump (2.15), the title
//   RETURN        2.45 - 2.9 two steps back to his spot, the ball to the hip, light and camera home
import { sat, lerp, EASE } from '../../live/kit.js';

const P = { core: '#fffaf0', gold: '#e8b84a', hot: '#ffe7a8', white: '#f6f4ee', ink: '#1a1a1e', rubber: '#1c1c20', dust: '#c9bca2', wood: '#8a6c4c', grey: '#bcbab4' };
const HOLD = 'hold';
// the dribble: the ball's floor contacts (s) and the side it was on (+1 strong, -1 weak, 0 crossing between the feet)
const BOUNCE = [0.22, 0.6, 0.9, 1.02, 1.14, 1.26];
const BSIDE = [1, 1, 0, 0, 0, 0];
const T_SNAP = 0.76, T_JAB = 1.34, T_OFF = 1.42, T_APEX = 1.66, T_LAND = 1.88, T_SET = 2.0, T_PUMP = 2.15, T_BACK = 2.45, DUR = 2.9;
const STEP = 3.0;                       // the step-back: ft back (on the stage only; he walks it back in the return)
const FLOOR = 0.4;                      // the ball's centre when it touches the floor (ft)
const STROBE = [1.5, 1.58, 1.66, 1.74, 1.82];

const J0 = {}, J1 = {}, S0 = {};
const jt = (C, name, out) => (C.joint ? C.joint(name, out) : ((out.x = C.hx), (out.y = C.hy), (out.z = 2), out));
// the nearest opponent (the man he isolates), or a stand-in spot in front of him
function foe(C, out) {
  const s = C.subject ? C.subject('defender', S0) : null;
  if (s && Number.isFinite(s.x) && Math.hypot(s.x - C.x, s.y - C.y) > 1 && Math.hypot(s.x - C.x, s.y - C.y) < 30) { out.x = s.x; out.y = s.y; out.ok = true; return out; }
  out.x = C.x + 5 * (C.m || 1); out.y = C.y; out.ok = false; return out;
}
const F0 = {};
// a sneaker skid on the floor from A to B: a black rubber mark with a lit edge (two parallel floor lines, tapering)
// (review r3) heavier: a wide rubber body, a darker heel stamp where the jab foot pushed, ragged rubber flecks thrown
// off along it (hashed on the position, so it does not crawl), and the lit edge
const hk = (i, k) => { const v = Math.sin(i * 91.7 + k * 37.3) * 43758.5453; return v - Math.floor(v); };
function skid(g, ax, ay, bx, by, u, a) {
  if (u <= 0.01 || a <= 0.02) return;
  const x1 = lerp(ax, bx, u), y1 = lerp(ay, by, u), L = Math.hypot(bx - ax, by - ay) || 1, nx = -(by - ay) / L, ny = (bx - ax) / L;
  g.floorLine({ x0: ax, y0: ay + 0.05, x1, y1: y1 + 0.05, u: 1, col: P.rubber, w: 4, alpha: 0.85 * a });
  g.floorLine({ x0: ax, y0: ay + 0.05, x1: lerp(ax, bx, Math.min(u, 0.14)), y1: lerp(ay, by, Math.min(u, 0.14)) + 0.05, u: 1, col: P.ink, w: 6, alpha: 0.9 * a });
  const c = g.c, N = Math.round(14 * u);
  c.fillStyle = P.rubber;
  for (let i = 0; i < N; i++) {
    const t = (i + 0.5) / 14, o = (hk(i, 1) - 0.5) * 0.7;
    c.globalAlpha = 0.75 * a; c.fillRect(Math.round(g.X(lerp(ax, bx, t) + nx * o)), Math.round(g.Y(lerp(ay, by, t) + ny * o, 0)), hk(i, 2) < 0.4 ? 2 : 1, 1);
  }
  c.globalAlpha = 1;
  g.floorLine({ x0: ax, y0: ay - 0.08, x1, y1: y1 - 0.08, u: 1, col: P.white, w: 1, alpha: 0.6 * a });
}
// (review r3) the real ball's shadow on the floor through the slow motion: a dithered dark ellipse under it that
// shrinks and thins as the ball rises, so the ball reads as a solid object hanging in the air
const BAY = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5].map((v) => (v + 0.5) / 16);
function ballShadow(g, b, a) {
  if (a <= 0.02) return;
  const c = g.c, h = Math.max(0, b.z), rw = Math.max(2, Math.round((0.55 - 0.05 * Math.min(h, 4)) * g.PPF)), rh = Math.max(1, Math.round(rw * 0.45));
  const X0 = Math.round(g.X(b.x)), Y0 = Math.round(g.Y(b.y, 0)), den = a * (0.75 - 0.1 * Math.min(h, 4));
  c.fillStyle = P.ink; c.globalAlpha = 0.8;
  for (let y = -rh; y <= rh; y++) for (let x = -rw; x <= rw; x++) {
    const d = (x / rw) * (x / rw) + (y / rh) * (y / rh);
    if (d <= 1 && BAY[((Y0 + y) & 3) * 4 + ((X0 + x) & 3)] < den * (1 - 0.5 * d)) c.fillRect(X0 + x, Y0 + y, 1, 1);
  }
  c.globalAlpha = 1;
}

export default {
  id: 'luka', name: 'luka.oneAndOnly', dur: DUR, tail: 1.4, pal: P,
  title: { t: T_SET - 0.02, d: 0.62, text: 'THE ONE AND ONLY', scale: 2, y: 0.8, pal: ['#ffffff', P.gold], bar: P.ink },

  // ---------------------------------------------------------------- the body: a real dribble, the jab, the step-back
  body: {
    face: [[0, 0.15], [0.45, 0.25, 'io'], [0.9, 0.3, 'io'], [T_JAB, 0.4, 'io'], [T_LAND, 0.5, 'io'], [T_BACK, 0.45], [DUR, 0.2, 'io']],
    // the hips turn with every change of hand; the shoulders follow a beat late
    hip: [[0, 0], [0.6, 0.2, 'io'], [T_SNAP, -0.1, 'snap'], [0.9, -0.25, 'snap'], [1.02, 0.25, 'snap'], [1.14, -0.2, 'snap'], [1.26, 0.25, 'snap'], [T_JAB, 0.35, 'snap'], [T_LAND, -0.15, 'io'], [T_SET, 0.1, 'io'], [DUR, 0, 'io']], hipLag: 0.07,
    crouch: [[0, 0.15], [0.45, 0.22, 'io'], [0.6, 0.38, 'io'], [T_SNAP, 0.25, 'snap'], [0.9, 0.4, 'io'], [1.02, 0.36], [1.14, 0.44], [1.26, 0.36], [T_JAB, 0.46, 'snap'], [T_OFF, 0.3, 'out'], [T_APEX, 0.1, 'io'], [T_LAND, 0.42, 'snap'], [T_SET, 0.12, 'back'], [T_BACK, 0.1], [2.62, 0.16, 'io'], [DUR, 0.06, 'io']],
    // the hesitation leans in (the threat), the jab leans in, the hop leans away
    lf: [[0, 0], [0.45, 0.1, 'io'], [0.62, 0.35, 'io'], [T_SNAP, 0.05, 'snap'], [0.9, 0.18, 'io'], [1.26, 0.18], [T_JAB, 0.35, 'snap'], [1.45, -0.15, 'io'], [T_APEX, -0.28, 'io'], [T_LAND, -0.12, 'snap'], [T_SET, -0.05, 'io'], [T_BACK, 0], [DUR, 0, 'io']],
    lr: [[0, 0], [0.9, -0.12, 'snap'], [1.02, 0.12, 'snap'], [1.14, -0.1, 'snap'], [1.26, 0.1, 'snap'], [T_JAB, 0, 'io'], [DUR, 0]],
    nod: [[0, 0.05], [0.45, 0.12, 'io'], [0.62, 0.2, 'io'], [T_SNAP, 0.05, 'snap'], [0.9, 0.15], [T_JAB, 0.18], [T_APEX, -0.1, 'io'], [T_LAND, 0.05, 'snap'], [T_SET, -0.12, 'io'], [T_BACK, -0.1], [DUR, 0, 'io']],
    twist: [[0, 0], [0.62, 0.2, 'io'], [T_SNAP, -0.05, 'snap'], [0.9, -0.2, 'snap'], [1.02, 0.2, 'snap'], [1.14, -0.15, 'snap'], [1.26, 0.2, 'snap'], [T_JAB, 0.25, 'snap'], [T_APEX, 0.1, 'io'], [T_SET, 0.2, 'io'], [T_BACK, 0.15], [DUR, 0, 'io']],
    wide: [[0, 0.3], [0.45, 0.45, 'io'], [0.62, 0.55, 'io'], [0.9, 0.5], [T_JAB, 0.65, 'snap'], [1.45, 0.4, 'io'], [T_LAND, 0.6, 'snap'], [T_SET, 0.45, 'io'], [DUR, 0.3, 'io']],
    jit: [[0, 0], [DUR, 0]],
    // the step-back, on the stage only: a slow hop back (linear in the air), then two steps home before the end
    slide: [[0, [0, 0]], [T_OFF, [0, 0]], [T_LAND, [-STEP, 0], 'lin'], [T_BACK, [-STEP, 0]], [2.62, [-STEP * 0.5, 0], 'io'], [2.8, [0, 0], 'io'], [DUR, [0, 0]]],
    lift: [[0, 0], [T_OFF, 0], [T_APEX, 0.55, 'out'], [T_LAND, 0, 'in'], [DUR, 0]],
    // the ball: [f, r, z, grip] - to the floor on every bounce (grip 0), back up into the hand that takes it
    ball: [[0, [0.5, 0.55, 2.4, 1]],
      [0.15, [0.6, 0.6, 2.0, 1], 'io'], [BOUNCE[0], [0.65, 0.65, FLOOR, 0], 'in'], [0.36, [0.55, 0.6, 2.0, 1], 'out'],
      [0.52, [0.65, 0.6, 1.9, 1], 'io'], [BOUNCE[1], [0.85, 0.6, FLOOR, 0], 'in'], [0.72, [0.6, 0.6, 1.7, 1], 'out'],
      [0.84, [0.55, 0.5, 1.8, 1], 'io'], [BOUNCE[2], [0.6, 0.0, FLOOR, 0], 'in'], [0.97, [0.5, -0.6, 1.7, 1], 'out'],
      [BOUNCE[3], [0.6, 0.0, FLOOR, 0], 'in'], [1.08, [0.5, 0.6, 1.7, 1], 'out'],
      [BOUNCE[4], [0.05, 0.0, FLOOR, 0], 'in'], [1.2, [0.4, -0.6, 1.6, 1], 'out'],
      [BOUNCE[5], [0.55, 0.0, FLOOR, 0], 'in'], [1.31, [0.5, 0.6, 1.7, 1], 'out'],
      [1.4, [0.3, 0.3, 3.0, 1], 'snap'], [T_APEX, [0.45, 0.15, 3.9, 1], 'io'], [T_LAND, [0.5, 0.15, 4.0, 1]],
      [T_SET, [0.4, 0.15, 5.7, 1], 'snap'], [T_PUMP, [0.45, 0.15, 5.1, 1], 'io'], [2.28, [0.4, 0.15, 5.75, 1], 'io'], [T_BACK, [0.4, 0.15, 5.7, 1]],
      [2.62, [0.5, 0.55, 2.6, 1], 'io'], [DUR, [0.5, 0.55, 2.4, 1], 'io']],
    ballOn: [[0, 1]],
    ballSide: [[0, 1], [0.9, 1], [0.95, -1, 'snap'], [1.02, -1], [1.07, 1, 'snap'], [1.14, 1], [1.19, -1, 'snap'], [1.26, -1], [1.31, 1, 'snap'], [DUR, 1]],
    // the spin slows down with the clock in the air
    ballRot: [[0, 0], [1.31, 6, 'lin'], [T_OFF, 6.3], [T_LAND, 6.9, 'lin'], [T_SET, 7.6], [DUR, 8, 'out3']],
    // the dribbling hand meets the ball at the top of each bounce; the free hand guards (arm out)
    hS: [[0, [0.4, 0.55, -2.0]], [0.15, [0.55, 0.6, -2.3], 'io'], [BOUNCE[0], [0.55, 0.6, -2.0], 'out'], [0.36, [0.5, 0.6, -2.3], 'io'],
      [0.52, [0.6, 0.6, -2.1]], [BOUNCE[1], [0.75, 0.55, -2.0], 'out'], [0.72, [0.6, 0.6, -2.5], 'io'],
      [0.84, [0.55, 0.5, -2.3]], [BOUNCE[2], [0.55, 0.1, -2.2], 'snap'], [0.97, [0.45, 0.75, -1.7], 'io'],
      [1.08, [0.5, 0.6, -2.4], 'io'], [BOUNCE[4], [0.1, 0.15, -2.6], 'snap'], [1.2, [0.4, 0.8, -1.6], 'io'], [1.31, [0.5, 0.6, -2.4], 'io'],
      [1.4, [0.25, 0.45, -1.4], 'snap'], [T_APEX, [0.4, 0.2, -0.8], 'io'], [T_LAND, [0.45, 0.2, -0.8]],
      [T_SET, [0.4, 0.2, 0.8], 'snap'], [T_PUMP, [0.45, 0.2, 0.25], 'io'], [2.28, [0.4, 0.2, 0.85], 'io'], [T_BACK, [0.4, 0.2, 0.8]],
      [2.62, [0.4, 0.55, -1.9], 'io'], [DUR, [0.35, 0.45, -1.8], 'io']],
    hW: [[0, [0.25, 0.6, -1.5]], [0.6, [0.4, 0.7, -1.2], 'io'], [0.84, [0.35, 0.6, -1.6], 'io'], [0.97, [0.5, 0.6, -2.4], 'io'],
      [BOUNCE[3], [0.5, 0.1, -2.2], 'snap'], [1.08, [0.35, 0.8, -1.5], 'io'], [1.2, [0.45, 0.6, -2.4], 'io'], [BOUNCE[5], [0.5, 0.1, -2.2], 'snap'], [1.31, [0.35, 0.7, -1.6], 'io'],
      [1.4, [0.3, 0.1, -1.4], 'snap'], [T_APEX, [0.4, 0.05, -0.8], 'io'], [T_LAND, [0.45, 0.05, -0.8]],
      [T_SET, [0.35, 0.05, 0.6], 'snap'], [T_PUMP, [0.4, 0.05, 0.1], 'io'], [2.28, [0.35, 0.05, 0.65], 'io'], [T_BACK, [0.35, 0.05, 0.6]],
      [2.62, [0.2, 0.5, -1.8], 'io'], [DUR, [0.2, 0.45, -1.9], 'io']],
    pS: [[0, 0], [1.4, 1], [T_BACK, 1], [DUR, 0]], pW: [[0, 0], [1.4, 1], [T_BACK, 1], [DUR, 0]],
    // footwork: the hesitation step, a plant under every bounce of the combo, the jab, the hop, two steps home
    fS: [[0, [0.15, 0.45, 0]], [0.55, [0.35, 0.5, 0.25], 'io'], [0.62, [0.45, 0.5, 0], 'snap'],
      [0.86, [0.35, 0.55, 0.22], 'io'], [0.9, [0.3, 0.55, 0], 'snap'], [1.1, [0.25, 0.5, 0.22], 'io'], [1.14, [0.3, 0.5, 0], 'snap'],
      [1.3, [0.5, 0.5, 0.3], 'io'], [T_JAB, [0.75, 0.5, 0], 'snap'], [1.5, [0.3, 0.5, 0.2], 'io'], [T_LAND, [0.15, 0.55, 0], 'in'],
      [2.66, [0.25, 0.5, 0.3], 'io'], [2.74, [0.15, 0.45, 0], 'snap'], [DUR, [0.15, 0.45, 0]]],
    fW: [[0, [-0.15, 0.45, 0]], [0.7, [-0.05, 0.45, 0.25], 'io'], [T_SNAP, [-0.2, 0.5, 0], 'snap'],
      [0.98, [-0.1, 0.5, 0.22], 'io'], [1.02, [-0.15, 0.5, 0], 'snap'], [1.22, [-0.1, 0.5, 0.22], 'io'], [1.26, [-0.2, 0.5, 0], 'snap'],
      [1.5, [-0.25, 0.5, 0.25], 'io'], [T_LAND, [-0.35, 0.55, 0], 'in'],
      [2.5, [-0.2, 0.5, 0.3], 'io'], [2.58, [-0.15, 0.45, 0], 'snap'], [DUR, [-0.15, 0.45, 0]]],
    fSon: [[0, 0], [0.15, 1], [2.82, 1], [DUR, 0]], fWon: [[0, 0], [0.15, 1], [2.82, 1], [DUR, 0]],
  },

  // ---------------------------------------------------------------- the camera: a replay camera at the dribble's height
  lens: {
    follow: 0.85, followZ: 0.3,
    z: [[0, 1], [0.38, 0.8, 'crit'], [0.5, 0.82], [T_SNAP, 1.25, 'push'], [0.9, 1.45, 'crit'], [T_JAB, 1.6, 'push'], [T_OFF, 1.6], [T_LAND, 1.12, 'io'], [1.94, 1.22, 'snap'], [2.08, 1.5, 'crit'], [T_BACK, 1.5], [2.66, 1.05, 'io'], [DUR - 0.06, 1, 'io']],
    target: [[0, 'hero'], [0.38, 'pair:defender', 'crit'], [0.6, 'pair:defender'], [0.86, 'hero', 'io'], [T_OFF, 'hero'], [1.8, 'pair:defender', 'io'], [1.94, 'pair:defender'], [2.1, 'hero', 'crit'], [DUR - 0.08, 'hero']],
    ox: [[0, 0], [DUR, 0]], oy: [[0, 0], [DUR, 0]], roll: [[0, 0], [DUR, 0]],
    fz: [[0, 3], [0.38, 2.4, 'io'], [0.9, 1.8, 'io'], [T_JAB, 1.8], [T_APEX, 3.4, 'io'], [T_SET, 4.2, 'io'], [T_BACK, 4.2], [DUR, 3, 'io']],
  },
  shake: [],
  // the camera feels each bounce (a small downward bump), the jab, and the landing
  kick: [...BOUNCE.map((t, i) => ({ t, amp: i < 2 ? 0.6 : 0.9, dir: 'down', f: 16 })), { t: T_JAB, amp: 1.6, dir: 'down', f: 12 }, { t: T_LAND, amp: 3.2, dir: 'down', f: 9, damp: 0.5 }],

  // ---------------------------------------------------------------- light: an arena clearing out; grey in the slow motion
  stage: {
    col: '#0c0c0e',
    dark: [[0, 0], [0.38, 0.35, 'io'], [0.9, 0.5, 'io'], [T_OFF, 0.55], [1.58, 0.82, 'io'], [T_LAND - 0.01, 0.82], [T_LAND, 0.45, HOLD], [T_BACK, 0.4], [DUR - 0.05, 0, 'io']],
    pool: [[0, 90], [0.38, 70], [0.9, 46, 'io'], [T_OFF, 40], [T_APEX, 26, 'io'], [T_LAND - 0.01, 26], [T_LAND, 60, HOLD], [DUR, 90]],
    mono: [[0, 0], [0.38, 0.45, 'io'], [T_OFF, 0.45], [1.55, 1, 'io'], [T_LAND - 0.01, 1], [T_LAND, 0.12, HOLD], [T_BACK, 0.08], [DUR - 0.05, 0, 'io']],
    rimCol: P.gold, rim: [[0, 0], [0.9, 0.3], [T_OFF, 0.4], [1.6, 0.9, 'io'], [T_LAND, 0.9], [T_SET + 0.1, 0.6], [DUR - 0.05, 0]],
    floorCol: '#f4efe0', floor: [[0, 0], [0.38, 0.25], [T_OFF, 0.25], [1.6, 0.05], [T_LAND - 0.01, 0.05], [T_LAND, 0.4, HOLD], [T_BACK, 0.2], [DUR, 0]],
    floorR: [[0, 3], [DUR, 3]],
    vignCol: '#060608', vign: [[0, 0], [0.38, 0.4], [1.6, 0.7, 'io'], [T_LAND - 0.01, 0.7], [T_LAND, 0.35, HOLD], [DUR - 0.05, 0, 'io']],
  },
  // almost nothing: a thin warm edge on the landing, gone by the return (the footwork is the show)
  aura: {
    k: [[0, 0], [1.6, 0.12, 'io'], [T_LAND - 0.01, 0.12], [T_LAND, 0.45, HOLD], [2.25, 0.2], [DUR - 0.05, 0, 'io']],
    h: 5, amp: 0.3, speed: 0.5, side: 1, w: 1, alpha: 0.5, cols: [P.core, P.hot, P.gold, P.ink],
  },
  // every sneaker contact squeaks, a short white scuff under the foot and a pinch of court dust
  plant: { sfx: 'live.luka.squeak', v: 0.5, fx: [{ t: 0, d: 0.45, pass: 'ground', tag: 'dust', fn: (g, lt, C, it) => {
    if (it.plant && it.plant.t > T_OFF && it.plant.t < T_LAND + 0.05) return;            // (the landing has its own)
    const a = 1 - sat(lt / 0.45), d = (it.foot === 'S' ? 1 : -1) * (C.m || 1) * 0.25;
    g.floorLine({ x0: it.x - d, y0: it.y, x1: it.x + d, y1: it.y, u: 1, col: P.white, w: 1, alpha: 0.6 * a });
    g.parts({ x: it.x, y: it.y, z: 0.05, lt, n: 4, seed: C.seed + 50 + ((it.plant?.i | 0) * 7), shape: 'px', speed: [0.6, 1.6], up: [0.4, 1.2], grav: 4, drag: 2, life: [0.25, 0.4], size: 1, cols: [P.dust, P.wood] });
  } }] },
  cues: [
    { t: 0.02, sfx: 'live.luka.arena', v: 0.7 },
    ...BOUNCE.map((t, i) => ({ t, sfx: 'live.luka.bounce', v: i < 2 ? 0.8 : 1, pitch: i < 2 ? 0.94 : 1 + i * 0.015 })),
    { t: T_JAB, sfx: 'live.luka.jab', v: 0.9 },
    { t: T_OFF, sfx: 'live.luka.slow', v: 0.9 },
    // the strobe: his real body left along the hop, grey (the slow motion)
    ...STROBE.map((t, i) => ({ t, ghost: { col: '#e8e2d4', tint: 0.72, life: T_LAND - t + 0.18, alpha: 0.42 + i * 0.04, hold: T_LAND - t }, at: t })),
    { t: T_LAND, sfx: 'live.luka.land', v: 1 },
    { t: T_SET, sfx: 'live.luka.set', v: 0.8 },
    { t: T_PUMP, sfx: 'live.luka.set', v: 0.45, pitch: 1.2 },
    { t: T_BACK, sfx: 'live.luka.settle', v: 0.5 },
  ],

  fx: [
    // -- the clear-out: both men in a light; his goes out when the step-back leaves him
    { t: 0.2, d: T_APEX - 0.2, pass: 'ground', tag: 'light', fn: (g, lt, C) => { const f = foe(C, F0); if (!f.ok) return; const T = 0.2 + lt; g.floorLight(f.x, f.y, 2.2, '#f4efe0', 0.32 * sat(lt / 0.25) * (1 - sat((T - T_OFF) / (T_APEX - T_OFF)))); } },
    // -- each bounce: where the real ball meets the floor, a squashed white contact ring and a puff of wood dust
    ...BOUNCE.map((t, i) => ({ t, d: 0.35, pass: 'ground', tag: 'waves', fn: (g, lt, C) => {
      const b = jt(C, 'ball', J0), a = 1 - sat(lt / 0.3);
      g.ring({ x: b.x, y: b.y, r: 0.25 + 0.8 * EASE.out3(sat(lt / 0.2)), w: 1, col: lt < 0.04 ? P.core : P.white, alpha: 0.75 * a });
      g.parts({ x: b.x, y: b.y, z: 0.05, lt, n: 5, seed: C.seed + 10 + i * 13, shape: 'px', speed: [0.8, 2], up: [0.3, 1], grav: 5, drag: 2, life: [0.2, 0.35], size: 1, cols: [P.dust, P.wood] });
      if (BSIDE[i] === 0 && lt < 0.12) g.glint({ x: b.x, y: b.y, z: 0.4, lt, dur: 0.12, r: 2, col: P.hot });     // the hand change: a tick of light on the ball
    } })),
    // -- the jab: the strong foot slams forward, a low spray of court dust ahead of it
    { t: T_JAB, d: 0.5, pass: 'split', tag: 'dust', fn: (g, lt, C) => { const f = jt(C, 'footS', J1); g.dust({ x: f.x, y: f.y, lt, n: 6, seed: C.seed + 30, r0: [0.1, 0.3], r1: [0.8, 1.4], life: [0.25, 0.4], size: [1, 2], cols: ['#6a5a46', '#4a3c2c', '#2e261c'], alpha: 0.35, rise: 0.06, split: true }); } },
    // -- SLOW MOTION: the push-off dust hangs in the air (it barely moves until the landing, then drops)
    { t: T_OFF, d: T_LAND - T_OFF + 0.5, pass: 'split', tag: 'dust', fn: (g, lt, C) => {
      const pl = C.plantAt ? C.plantAt(T_JAB, 'S') : null, x = pl ? pl.x : C.x, y = pl ? pl.y : C.y, T = T_OFF + lt;
      const tt = T < T_LAND ? lt * 0.22 : (T_LAND - T_OFF) * 0.22 + (T - T_LAND);
      g.parts({ x, y, z: [0.2, 1.6], r: [0.2, 1.1], lt: tt, n: 34, seed: C.seed + 31, shape: 'px', speed: [2, 5.5], up: [2, 5.5], grav: 9, drag: 2.5, life: [0.6, 0.9], size: [1, 3], cols: [P.hot, P.core, P.dust, P.wood], colMode: 'random', alphaC: [1, 1, 0.7, 0], split: true });
    } },
    // -- the skid: black rubber drawn on the floor from the jab foot to where he lands, as he flies; it stays
    { t: T_OFF, d: DUR - T_OFF - 0.1, pass: 'back', tag: 'ground', fn: (g, lt, C) => {
      const T = T_OFF + lt, a = pl0(C), b = jt(C, 'footS', J1), land = C.plantAt ? C.plantAt(DUR, 'S') : null;
      const u = sat((T - T_OFF) / (T_LAND - T_OFF)), ex = T < T_LAND || !land ? b.x : land.x, ey = T < T_LAND || !land ? b.y : land.y;
      skid(g, a.x, a.y, ex, ey, T < T_LAND ? u : 1, 1 - sat((T - (T_BACK + 0.1)) / 0.3));
    } },
    // -- the real ball's shadow on the floor through the slow motion and the landing (review r3)
    { t: T_OFF, d: T_LAND - T_OFF + 0.2, pass: 'ground', tag: 'ground', fn: (g, lt, C) => { const b = jt(C, 'ball', J0); ballShadow(g, b, sat(lt / 0.06) * (1 - sat((lt - (T_LAND - T_OFF)) / 0.2))); } },
    // -- the ball at the apex of the slow motion: one small warm glint, turning slowly
    { t: T_APEX - 0.12, d: 0.3, pass: 'front', tag: 'light', fn: (g, lt, C) => { const b = jt(C, 'ball', J0); g.glint({ x: b.x, y: b.y, z: b.z + 0.3, lt, dur: 0.3, r: 3, col: P.hot }); } },
    // -- THE LANDING (real time again): both feet, a low wide push of dust backwards, a thin white floor line under him
    { t: T_LAND, d: 0.7, pass: 'split', tag: 'dust', fn: (g, lt, C) => { const f = jt(C, 'base', J1); g.dust({ x: f.x, y: f.y, lt, n: 10, seed: C.seed + 40, r0: [0.2, 0.5], r1: [1.4, 2.4], life: [0.3, 0.5], size: [1, 2], cols: ['#6a5a46', '#4a3c2c', '#2e261c'], alpha: 0.35, rise: 0.06, split: true }); } },
    { t: T_LAND, d: 0.45, pass: 'ground', tag: 'waves', fn: (g, lt, C) => { const f = jt(C, 'base', J1), a = 1 - sat(lt / 0.45), w = 0.6 + 1.6 * EASE.out5(sat(lt / 0.15)); g.floorLine({ x0: f.x - w, y0: f.y + 0.1, x1: f.x + w, y1: f.y + 0.1, u: 1, col: P.white, w: 1, alpha: 0.7 * a, glow: P.gold }); } },
    // -- the set point: a warm tick of light on the ball at the top, again on the pump
    ...[T_SET, 2.28].map((t, i) => ({ t, d: 0.22, pass: 'front', tag: 'light', fn: (g, lt, C) => { const b = jt(C, 'ball', J0); g.glint({ x: b.x, y: b.y, z: b.z + 0.4, lt, dur: 0.2, r: i ? 3 : 4, col: P.core, glow: P.gold }); } })),
    // -- the aftermath: a few gold motes off the ball drifting down (restrained), the light settling
    { t: T_SET, d: 0.6, pass: 'split', tag: 'sparks', fn: (g, lt, C) => { const b = jt(C, 'ball', J0); g.parts({ x: b.x, y: b.y, z: b.z, lt, n: 6, seed: C.seed + 60, shape: 'px', speed: [0.3, 1], up: [0.2, 0.8], grav: 1.5, drag: 1, life: [0.4, 0.6], size: 1, cols: [P.core, P.hot, P.gold], split: true }); } },
  ],

  // authentic contacts, not synth hits: leather on hardwood, sneaker rubber, a held breath for the slow motion
  sounds: {
    'live.luka.arena': (s) => { s.noise(1.4, { type: 'lowpass', f0: 380, gain: 0.03, attack: 0.3 }); s.noise(1.2, { type: 'bandpass', f0: 2400, q: 0.6, gain: 0.006, attack: 0.4 }); return 1.4; },
    // the ball on the boards: a hollow knock (the rubber body), a short slap (the leather), a faint ring of the air inside
    'live.luka.bounce': (s) => { s.noise(0.012, { type: 'bandpass', f0: 1100, q: 2.5, gain: 0.34, attack: 0.0004 }); s.osc('sine', 210, 118, 0.09, { gain: 0.3 }); s.osc('triangle', 420, 395, 0.06, { gain: 0.04, at: 0.002 }); return 0.1; },
    // the sneaker squeak: a short bright chirp through the rubber (a bent sawtooth, filtered), with a higher whistle
    'live.luka.squeak': (s) => { s.osc('sawtooth', 2300, 3100, 0.06, { gain: 0.022, lp: 4200, attack: 0.004 }); s.osc('sine', 3500, 4300, 0.045, { gain: 0.016, at: 0.008 }); return 0.07; },
    'live.luka.jab': (s) => { s.noise(0.03, { type: 'lowpass', f0: 650, gain: 0.32, attack: 0.001 }); s.osc('sine', 88, 52, 0.14, { gain: 0.26 }); s.osc('sawtooth', 2600, 3300, 0.08, { gain: 0.025, lp: 4400, at: 0.01 }); return 0.15; },
    // the speed ramp: the arena's air sinks (a slow falling band of noise), a low held breath under it
    'live.luka.slow': (s) => { s.sweep(1400, 160, 0.48, { gain: 0.05, q: 1.2, attack: 0.04 }); s.osc('sine', 72, 46, 0.5, { gain: 0.08, attack: 0.08 }); s.osc('sine', 1046, 523, 0.46, { gain: 0.008, attack: 0.1 }); return 0.5; },
    'live.luka.land': (s) => { s.noise(0.03, { type: 'lowpass', f0: 850, gain: 0.36, attack: 0.0008 }); s.osc('sine', 96, 50, 0.18, { gain: 0.34 }); s.noise(0.02, { type: 'lowpass', f0: 700, gain: 0.2, at: 0.035 }); s.osc('sawtooth', 2500, 3400, 0.07, { gain: 0.02, lp: 4300, at: 0.03 }); return 0.2; },
    // the ball slapped into both hands at the set point
    'live.luka.set': (s) => { s.noise(0.014, { type: 'bandpass', f0: 2600, q: 2, gain: 0.26, attack: 0.0004 }); s.osc('sine', 310, 220, 0.05, { gain: 0.08 }); return 0.06; },
    'live.luka.settle': (s) => { s.noise(0.5, { type: 'lowpass', f0: 420, gain: 0.03, attack: 0.15 }); s.osc('sine', 82, 60, 0.4, { gain: 0.03, attack: 0.1 }); return 0.5; },
  },
};

// the jab foot's plant (where the skid starts): the plant at the jab, else where he stands
const PL = { x: 0, y: 0 };
function pl0(C) { const p = C.plantAt ? C.plantAt(T_JAB + 0.01, 'S') : null; PL.x = p ? p.x : C.x; PL.y = p ? p.y : C.y; return PL; }

// ---------------------------------------------------------------- the ultimate overlay kit (registered from fx.js)
// Luka Vision is played, not watched. Riding with him: grey strobe afterimages and two thin warm arcs at his feet that
// turn with him. Each beat is basketball, not energy: the read (hanging motes, the scuff of a planted sneaker), a step
// (a ball-contact ring and dust), a hit (the steal: a tick of light and a flick of dust), a blink (sneaker scuffs
// stepped along the floor where he crossed, left right left), and the finish - THE SWISH: the net's strings drawn
// falling straight down from the rim, gold motes hanging in the air in slow motion, a warm arena light opening on the
// floor under the basket (no ring burst, no shards, no glint).
const it = (t, d, pass, fn, tag) => ({ t, d, pass, fn, tag });
export function ultKit() {
  return {
    stage: { dark: 0.42, pool: 44, rim: 0.6, rimCol: P.gold, floor: 0.2, floorCol: '#f4efe0' },
    trail: { col: '#e8e2d4', tint: 0.75, life: 0.3, alpha: 0.4 },
    fx: [
      { t: 0, pass: 'ground', tag: 'waves', fn: (g, lt, C) => { if (C.env < 0.03) return; for (let i = 0; i < 2; i++) g.curved({ x: C.hx, y: C.hy, z: 0.02, r: 1.1, a0: lt * 0.9 + i * Math.PI, span: 0.9, w: 1, col: P.gold, alpha: 0.6 * C.env }); } },
    ],
    start: () => [
      it(0, 1.0, 'split', (g, lt, C, b) => g.parts({ x: b.x, y: b.y, z: [1, 4], lt: lt * 0.25, n: 12, seed: b.seed + 1, shape: 'px', r: [0.5, 1.6], speed: [0.1, 0.4], up: [0.1, 0.5], grav: 0.2, life: [0.2, 0.26], size: 1, cols: [P.core, P.hot, P.gold], alphaC: [0, 1, 1, 0], split: true }), 'sparks'),
      it(0, 0.6, 'ground', (g, lt, C, b) => skid(g, b.x - 0.6, b.y, b.x + 0.6, b.y, EASE.out3(sat(lt / 0.1)), 1 - sat((lt - 0.2) / 0.4)), 'ground'),
    ],
    step: () => [it(0, 0.35, 'ground', (g, lt, C, b) => { g.ring({ x: b.x, y: b.y, r: 0.25 + 0.8 * EASE.out3(sat(lt / 0.2)), w: 1, col: lt < 0.04 ? P.core : P.white, alpha: 0.75 * (1 - sat(lt / 0.3)) }); g.parts({ x: b.x, y: b.y, z: 0.05, lt, n: 5, seed: b.seed + 2, shape: 'px', speed: [0.8, 2], up: [0.3, 1], grav: 5, drag: 2, life: [0.2, 0.35], size: 1, cols: [P.dust, P.wood] }); }, 'waves')],
    hit: () => [
      it(0, 0.2, 'front', (g, lt, C, b) => g.glint({ x: b.x, y: b.y, z: (b.z || 0) + 2.6, lt, dur: 0.18, r: 3, col: P.core, glow: P.gold }), 'light'),
      it(0, 0.45, 'split', (g, lt, C, b) => g.parts({ x: b.x, y: b.y, z: 0.05, lt, n: 7, seed: b.seed + 3, shape: 'px', speed: [1.5, 3], up: [0.5, 1.5], grav: 5, drag: 2, life: [0.25, 0.4], size: 1, cols: [P.dust, P.wood, P.white], split: true }), 'dust'),
    ],
    finish: () => [
      // the net: strings straight down from the rim, quick, then gone
      it(0, 0.5, 'front', (g, lt, C, b) => { const z0 = Math.max(b.z || 0, 8.5), a = 1 - sat((lt - 0.15) / 0.35); for (let i = 0; i < 6; i++) { const dx = (i - 2.5) * 0.22, d = 0.6 + 1.2 * EASE.out3(sat((lt - i * 0.015) / 0.12)); g.lineW(b.x + dx, b.y, z0, b.x + dx * 0.7, b.y, z0 - d, i % 2 ? P.white : P.core, 1, a); } }, 'light'),
      // gold motes hanging in the air round the basket, slow (the slow motion), then drifting down
      it(0.02, 1.6, 'split', (g, lt, C, b) => g.parts({ x: b.x, y: b.y, z: [Math.max(0, (b.z || 0) - 3), (b.z || 0) + 1], lt: lt < 0.8 ? lt * 0.2 : 0.16 + (lt - 0.8), n: 16, seed: b.seed + 4, shape: 'px', r: [0.4, 2.2], radial: false, speed: [0.2, 0.6], up: [0.1, 0.4], grav: 1.2, life: [0.9, 1.0], size: [1, 2], cols: [P.core, P.hot, P.gold], colMode: 'random', alphaC: [0, 1, 1, 1, 0.6, 0], split: true }), 'sparks'),
      // the arena light opening on the floor under the basket
      it(0, 1.4, 'ground', (g, lt, C, b) => g.floorLight(b.x, b.y, 1.2 + 2.6 * EASE.out5(sat(lt / 0.5)), '#f4efe0', 0.45 * (1 - sat((lt - 0.6) / 0.8))), 'light'),
    ],
    // a blink: sneaker scuffs stepped along the line he crossed, left right left
    dash: () => [it(0, 0.6, 'ground', (g, lt, C, b) => {
      const L = Math.hypot(b.x1 - b.x, b.y1 - b.y) || 1, n = Math.max(2, Math.min(7, Math.round(L / 1.4))), nx = -(b.y1 - b.y) / L, ny = (b.x1 - b.x) / L, a = 1 - sat((lt - 0.2) / 0.4);
      for (let i = 0; i <= n; i++) { const u = i / n; if (sat(lt / 0.12) < u) break; const s = (i % 2 ? 1 : -1) * 0.25, x = lerp(b.x, b.x1, u) + nx * s, y = lerp(b.y, b.y1, u) + ny * s; skid(g, x - (b.x1 - b.x) / L * 0.3, y - (b.y1 - b.y) / L * 0.3, x + (b.x1 - b.x) / L * 0.3, y + (b.y1 - b.y) / L * 0.3, 1, a); }
    }, 'ground')],
  };
}
