// KING's Awakening, "THE KING", with the real player (live/index.js plays it on the athlete himself), and the live
// ultimate kit for KING'S BLOCK (live/ult.js overlays it on the real move: fx.js registers it on the page).
//
// (q14) The idea: THE MAJESTIC COURT. A royal runner unrolls along the floor from his feet to the rim he attacks; three
// pairs of gold columns of light rise beside it on the drum beats, one pair at a time. He steps forward onto it,
// gathers the ball low in both hands and throws it straight up - the self alley-oop - and goes up after it, one knee
// high. At the top he catches it in both hands over his head and holds it there: the ball held high is the crown, and
// every column on the aisle BOWS to him at once. He comes down on both feet, a ripple runs the length of the carpet to
// the rim, and the columns sink back into the floor in turn. Force and authority (not Air's grace): heavy plants,
// timpani and brass. No drawn crown, figure or face: a floor runner, columns of light and his own body.
// Reference: docs/research/bbz-styles4-king.md and quality/research/king.md (Self Alley: "purple and yellow lightning
// at take-off ... an orange-red burst at the rim"; Majestic: a violet aura with yellow sparks).
// The six phases (beat grid: the drum at 0.55 / 0.72 / 0.89, the toss 1.12, the catch 1.54, the plant 1.88):
//   ESTABLISHMENT 0 - 0.5     wide on him and the rim ('pair:rim', z 0.76); the runner unrolls to the rim; a fanfare
//   ANTICIPATION  0.5 - 1.0   the weak foot steps onto it (0.62); the columns rise in pairs on the drum; the low gather
//   ESCALATION    1.0 - 1.54  the toss straight up (1.12) and the leap after it; the camera climbs with him
//   CLIMAX        1.54 - 1.74 the catch over his head, held in the hang: every column bows to him (one brass chord)
//   AFTERMATH     1.74 - 2.5  the two-foot plant (1.88): a ripple runs the carpet to the rim; the frame opens on the
//                             aisle again; the columns sink pair by pair; the title
//   RETURN        2.5 - 2.9   camera, light and hands home
import { TAU, sat, lerp, EASE, ev, hsh } from '../../live/kit.js';

const P = { core: '#ffffff', white: '#fbf8ef', light: '#fff1b8', gold: '#e0b02c', amber: '#ff9f1a', deep: '#8a5a10', purple: '#4a1f6e', violet: '#7d3fb0', plum: '#2c1244', black: '#120d18', bright: '#e0b02c',
  hot: '#fff1b8', mid: '#e0b02c', ink: '#0a0610', dark: '#140a1e' };
const DUR = 2.9;
const T_STEP = 0.62, T_LOAD = 0.98, T_TOSS = 1.12, T_APEX = 1.38, T_CATCH = 1.54, T_HANG = 1.72, T_LAND = 1.88, T_TITLE = 2.02;
const RISE = [0.55, 0.72, 0.89], SINK = [2.2, 2.32, 2.44];   // the column pairs (near, middle, far)
const HOLD = 'hold';
const HALF = 1.1, COLH = 6.4;                               // the runner's half width, a column's height (ft)

// ---------------------------------------------------------------- where things are (once per run, from the real places)
const SP = { x: 0, y: 0, z: 0 };
function plan(C) {
  const R = C.R; if (R.kng) return R.kng;
  const rim = C.subject ? C.subject('rim', SP) : null;
  const d = rim ? Math.hypot(rim.x - C.x, rim.y - C.y) : 0;
  const a = d > 2 ? Math.atan2(rim.y - C.y, rim.x - C.x) : (C.m > 0 ? 0 : Math.PI);
  const L = Math.max(7, Math.min(13, d > 2 ? d - 2.5 : 11));
  const ux = Math.cos(a), uy = Math.sin(a), nx = -uy, ny = ux, x0 = C.x - ux * 0.6, y0 = C.y - uy * 0.6;
  const cols = [];
  for (let i = 0; i < 3; i++) for (const sd of [-1, 1]) {
    const dd = 2.4 + i * (L - 3.2) / 2.2;
    cols.push({ i, sd, x: x0 + ux * dd + nx * sd * (HALF + 0.7), y: y0 + uy * dd + ny * sd * (HALF + 0.7) });
  }
  return (R.kng = { a, ux, uy, nx, ny, x0, y0, L, cols });
}
// a convex floor quad filled by scanlines (crisp pixels, no smoothing); pts: world feet on the floor
const QX = [0, 0, 0, 0], QY = [0, 0, 0, 0];
function quad(g, xs, ys, col, a) {
  if (a <= 0.02) return;
  for (let i = 0; i < 4; i++) { QX[i] = g.X(xs[i]); QY[i] = g.Y(ys[i], 0); }
  const y0 = Math.ceil(Math.min(QY[0], QY[1], QY[2], QY[3])), y1 = Math.floor(Math.max(QY[0], QY[1], QY[2], QY[3]));
  g.c.globalAlpha = Math.round(sat(a) * 8) / 8; g.c.fillStyle = col;
  for (let y = y0; y <= y1; y++) {
    let lo = Infinity, hi = -Infinity;
    for (let i = 0; i < 4; i++) {
      const j = (i + 1) & 3, ya = QY[i], yb = QY[j];
      if ((y + 0.5 - ya) * (y + 0.5 - yb) > 0 || ya === yb) continue;
      const x = QX[i] + (QX[j] - QX[i]) * (y + 0.5 - ya) / (yb - ya);
      if (x < lo) lo = x; if (x > hi) hi = x;
    }
    if (hi > lo) g.c.fillRect(Math.round(lo), y, Math.max(1, Math.round(hi) - Math.round(lo)), 1);
  }
  g.c.globalAlpha = 1;
}
// a band of the runner between d0 and d1 (ft along it), inset w from its centre line
function band(g, K, d0, d1, w, col, a) {
  const ax = K.x0 + K.ux * d0, ay = K.y0 + K.uy * d0, bx = K.x0 + K.ux * d1, by = K.y0 + K.uy * d1;
  quad(g, [ax + K.nx * w, bx + K.nx * w, bx - K.nx * w, ax - K.nx * w], [ay + K.ny * w, by + K.ny * w, by - K.ny * w, ay - K.ny * w], col, a);
}
// the royal runner: velvet with a lighter centre, gold trim both sides, a row of gold lozenges, the unrolling front
// (a rolled cylinder: a shaded bar). u: how much of it is down (0..1); rip: where the ripple is (ft, or < 0)
function runner(g, K, u, a, rip) {
  const L = K.L * u; if (L < 0.2 || a <= 0.02) return;
  band(g, K, 0, L, HALF, P.plum, 0.88 * a);
  band(g, K, 0, L, HALF * 0.62, P.purple, 0.9 * a);
  if (rip >= 0) for (let k = 0; k < 3; k++) { const d = rip - k * 0.5; if (d > 0 && d < L) band(g, K, Math.max(0, d - 0.35), Math.min(L, d + 0.35), HALF * (0.95 - k * 0.12), k ? P.violet : '#a46ad8', (0.8 - k * 0.22) * a); }
  for (const sd of [-1, 1]) {
    const ox = K.nx * sd * (HALF - 0.12), oy = K.ny * sd * (HALF - 0.12);
    g.floorLine({ x0: K.x0 + ox, y0: K.y0 + oy, x1: K.x0 + ox + K.ux * L, y1: K.y0 + oy + K.uy * L, u: 1, col: P.gold, w: 1, glow: P.amber, alpha: a });
    g.floorLine({ x0: K.x0 + ox * 1.12, y0: K.y0 + oy * 1.12, x1: K.x0 + ox * 1.12 + K.ux * L, y1: K.y0 + oy * 1.12 + K.uy * L, u: 1, col: P.deep, w: 1, alpha: 0.8 * a });
  }
  for (let d = 1.4; d < L - 0.4; d += 1.5) {
    const x = K.x0 + K.ux * d, y = K.y0 + K.uy * d, lit = rip >= 0 && Math.abs(d - rip) < 0.7;
    g.poly({ x, y, r: 0.28, sq: 0.6, n: 4, rot: K.a, col: lit ? P.core : P.gold, alpha: (lit ? 1 : 0.75) * a });
  }
  if (u < 0.999) {                                           // the roll: dark under, gold across, a light top edge
    const x = K.x0 + K.ux * L, y = K.y0 + K.uy * L, w = HALF + 0.1;
    g.lineW(x - K.nx * w + K.ux * 0.12, y - K.ny * w + K.uy * 0.12, 0, x + K.nx * w + K.ux * 0.12, y + K.ny * w + K.uy * 0.12, 0, P.black, 4, 0.6 * a);
    g.lineW(x - K.nx * w, y - K.ny * w, 0.18, x + K.nx * w, y + K.ny * w, 0.18, P.violet, 3, a);
    g.lineW(x - K.nx * w, y - K.ny * w, 0.3, x + K.nx * w, y + K.ny * w, 0.3, P.light, 1, a);
  }
}
// a column of light standing on the aisle: a plinth, a shaded shaft (dark edge, gold body, a light core offset to
// one side: volume) that thins and fades toward the top; it rises out of the floor (h 0..1) and BOWS toward him along
// the aisle (dx, dy: the way to bow; bow, rad): it curves over progressively from the base, like a reed in the wind
const CN = 6, CPX = new Float32Array(CN + 1), CPY = new Float32Array(CN + 1), CPZ = new Float32Array(CN + 1);
function column(g, c, dx, dy, h, bow, a) {
  if (h <= 0.01 || a <= 0.02) return;
  const H = COLH * h, sl = H / CN;
  CPX[0] = c.x; CPY[0] = c.y; CPZ[0] = 0.2;
  for (let k = 1; k <= CN; k++) { const th = bow * Math.pow(k / CN, 1.6) * 1.5; CPX[k] = CPX[k - 1] + dx * Math.sin(th) * sl; CPY[k] = CPY[k - 1] + dy * Math.sin(th) * sl; CPZ[k] = CPZ[k - 1] + Math.cos(th) * sl; }
  g.pool({ x: c.x, y: c.y, r: 1.0, col: P.amber, alpha: 0.22 * a * h, dither: true });
  g.lineW(c.x - 0.34, c.y, 0.05, c.x + 0.34, c.y, 0.05, P.deep, 3, a);                      // plinth
  g.lineW(c.x - 0.3, c.y, 0.2, c.x + 0.3, c.y, 0.2, P.gold, 1, a);
  for (const [w, col, ox] of [[5, P.deep, 0], [3, P.gold, 0], [1, P.light, -0.07], [1, P.core, -0.07]]) {
    if (col === P.core && h < 0.95) continue;
    for (let k = 0; k < CN; k++) {
      const u = (k + 0.5) / CN, ww = Math.max(1, Math.round(w * (1 - 0.45 * u))), aa = a * (u < 0.65 ? 1 : 1 - (u - 0.65) / 0.5);
      g.lineW(CPX[k] + ox, CPY[k], CPZ[k], CPX[k + 1] + ox, CPY[k + 1], CPZ[k + 1], col, ww, aa);
    }
  }
}
const colA = (T, c) => {
  const r = sat((T - RISE[c.i]) / 0.14), s = 1 - sat((T - SINK[2 - c.i]) / 0.16);
  return { h: EASE.out3(r) * s, bow: 0.55 * EASE.out3(sat((T - T_CATCH) / 0.14)) * (1 - 0.25 * sat((T - T_LAND) / 0.2)) };
};

// ---------------------------------------------------------------- the ball: [f, r, z (ft), grip]; gathered low, thrown
// straight up off both hands, caught at the top of the leap, brought down to the chest on the landing
const BALL = [
  [0, [0.3, 0.55, 3.0, 1]], [0.45, [0.35, 0.5, 3.1, 1]], [0.8, [0.6, 0.05, 2.2, 1], 'io'], [T_LOAD, [0.65, 0.05, 1.7, 1], 'io'],
  [1.08, [0.45, 0.05, 6.4, 1], 'out'], [T_TOSS, [0.4, 0.05, 7.6, 0], 'lin'], [T_APEX, [0.3, 0.05, 13.8, 0], 'out3'], [1.52, [0.25, 0.05, 9.4, 0], 'in'],
  [T_CATCH, [0.22, 0.05, 8.95, 0], 'snap'], [T_HANG, [0.22, 0.05, 8.8, 0], 'io'], [1.76, [0.3, 0.05, 8.3, 1], 'in'], [T_LAND, [0.55, 0.05, 3.6, 1], 'in'],
  [2.3, [0.45, 0.3, 3.2, 1], 'io'], [2.75, [0.3, 0.55, 3.0, 1], 'io'], [DUR, [0.3, 0.55, 3.0, 1]],
];
const BOTH_UP = [0.2, 0.15, 3.2], CATCH = [0.25, 0.08, 3.6], WAIT = [0.3, 0.22, 2.6];

const script = {
  id: 'king', name: 'king.theKing', dur: DUR, tail: 2.6, pal: P,
  title: { t: T_TITLE, d: 0.72, text: 'THE KING', scale: 2, y: 0.8, pal: ['#ffffff', P.gold], bar: P.purple },

  // ---------------------------------------------------------------- the body: tall, the step, the gather, the toss, the
  // leap with one knee high, the catch over the head, the two-foot plant
  body: {
    face: [[0, 0.35], [0.5, 0.2, 'io'], [T_LOAD, 0.05, 'io'], [T_CATCH, 0], [T_LAND, 0.1], [2.4, 0.3, 'io'], [DUR, 0.3]],
    hip: [[0, 0.3], [T_STEP, -0.12, 'io'], [T_LOAD, 0, 'io'], [T_LAND, 0], [2.4, 0.22, 'io'], [DUR, 0.2]],
    lift: [[0, 0], [1.04, 0], [T_TOSS, 0.6, 'out'], [1.5, 3.55, 'out3'], [T_CATCH, 3.6], [T_HANG, 3.45, 'io'], [T_LAND, 0, 'in'], [DUR, 0]],
    crouch: [[0, 0.05], [0.45, 0], [T_STEP, 0.3, 'io'], [0.8, 0.55, 'io'], [T_LOAD, 0.82, 'io'], [1.1, -0.05, 'snap'], [1.5, 0.15, 'out3'], [T_HANG, 0.25],
      [T_LAND, 0.95, 'snap'], [2.1, 0.55, 'out3'], [2.5, 0.15, 'io'], [DUR, 0.1]],
    lf: [[0, -0.1], [T_STEP, 0.15, 'io'], [T_LOAD, 0.35, 'io'], [1.1, -0.15, 'snap'], [1.5, -0.1], [T_LAND, 0.3, 'snap'], [2.4, -0.08, 'io'], [DUR, 0]],
    // the chin: up (regal), down to the gather, up after the ball, square on the plant
    nod: [[0, -0.2], [T_STEP, 0.1, 'io'], [T_LOAD, 0.3, 'io'], [T_TOSS, -0.4, 'snap'], [T_APEX, -0.6, 'io'], [T_CATCH, -0.5], [T_HANG, -0.45], [T_LAND, 0.25, 'snap'], [2.2, -0.25, 'out3'], [DUR, -0.1]],
    wide: [[0, 0.25], [T_STEP, 0.55, 'snap'], [T_LOAD, 0.7], [T_TOSS, 0.3, 'snap'], [1.5, 0.4], [T_LAND, 0.85, 'snap'], [2.4, 0.5, 'io'], [DUR, 0.3]],
    jit: [[0, 0], [T_LAND - 0.01, 0], [T_LAND, 0.05, HOLD], [T_LAND + 0.12, 0], [DUR, 0]],
    // strong hand: the ball at the hip, both hands under it low, the swing up, the catch, down to the chest
    hS: [[0, [0.3, 0.55, -2.0]], [0.45, [0.35, 0.5, -1.9]], [0.8, [0.6, 0.15, -2.3], 'io'], [T_LOAD, [0.65, 0.15, -2.6], 'io'], [1.08, [0.45, 0.2, 1.6], 'out'],
      [1.22, BOTH_UP, 'out3'], [1.4, WAIT, 'io'], [T_CATCH, CATCH, 'snap'], [T_HANG, CATCH], [T_LAND, [0.55, 0.25, -0.9], 'in'],
      [2.3, [0.45, 0.45, -1.5], 'io'], [2.75, [0.3, 0.55, -2.0], 'io'], [DUR, [0.3, 0.55, -2.0]]],
    // weak hand: on the hip (akimbo) while he stands, then with the strong hand through the whole toss and catch
    hW: [[0, [0.0, 0.38, -1.55]], [0.45, [0.0, 0.38, -1.55]], [0.8, [0.6, 0.15, -2.3], 'io'], [T_LOAD, [0.65, 0.15, -2.6], 'io'], [1.08, [0.45, 0.2, 1.6], 'out'],
      [1.22, BOTH_UP, 'out3'], [1.4, WAIT, 'io'], [T_CATCH, CATCH, 'snap'], [T_HANG, CATCH], [T_LAND, [0.55, 0.25, -0.9], 'in'],
      [2.3, [0.1, 0.4, -1.5], 'io'], [2.75, [0.0, 0.38, -1.55], 'io'], [DUR, [0.15, 0.5, -1.7], 'io']],
    pW: [[0, 1], [0.7, 0, HOLD], [2.35, 1, HOLD], [DUR - 0.1, 0, HOLD]],
    // the feet: the weak foot steps onto the runner; in the air the strong knee comes up high; both feet plant at once
    fW: [[0, [-0.05, 0.5, 0]], [0.5, [-0.05, 0.5, 0]], [0.56, [0.25, 0.6, 0.35], 'out'], [T_STEP, [0.45, 0.65, 0], 'in'], [T_LOAD, [0.45, 0.7, 0]], [T_TOSS, [0.2, 0.55, 0], 'snap'],
      [1.5, [0.15, 0.45, 0.25], 'out3'], [T_HANG, [0.15, 0.45, 0.2]], [T_LAND, [0.2, 0.85, 0], 'in'], [2.5, [0.0, 0.65, 0], 'io'], [DUR, [-0.05, 0.5, 0]]],
    fS: [[0, [0.05, 0.5, 0]], [T_LOAD, [0.0, 0.6, 0]], [T_TOSS, [0.05, 0.5, 0], 'snap'], [1.5, [0.35, 0.4, 1.2], 'out3'], [T_HANG, [0.35, 0.4, 1.1]], [T_LAND, [0.1, 0.85, 0], 'in'],
      [2.5, [0.05, 0.6, 0], 'io'], [DUR, [0.05, 0.5, 0]]],
    fSon: [[0, 0], [0.3, 1], [2.7, 1], [DUR, 0]], fWon: [[0, 0], [0.3, 1], [2.7, 1], [DUR, 0]],
    ball: BALL, ballOn: [[0, 1]],
    ballRot: [[0, 0], [T_TOSS, 0], [T_CATCH, 4.6, 'lin'], [DUR, 4.6]],
  },

  // ---------------------------------------------------------------- the camera: wide down the aisle, in on the gather,
  // up with the leap, a punch on the plant, the aisle again
  lens: {
    z: [[0, 1], [0.42, 0.76, 'crit'], [0.6, 0.78], [T_LOAD, 1.32, 'push'], [T_TOSS, 1.3], [1.5, 1.55, 'io'], [T_HANG + 0.02, 1.6], [T_LAND, 1.42, 'snap'], [2.25, 0.86, 'io'], [2.55, 0.88], [2.84, 1, 'io']],
    target: [[0, 'hero'], [0.42, 'pair:rim', 'crit'], [0.62, 'pair:rim'], [T_LOAD, 'hero', 'io'], [T_LAND, 'hero'], [2.25, 'pair:rim', 'crit'], [2.55, 'pair:rim'], [2.84, 'hero', 'io']],
    fz: [[0, 3.2], [0.9, 2.8, 'io'], [T_TOSS, 3.4], [1.45, 6.0, 'io'], [T_HANG, 5.8], [T_LAND, 3.2, 'in'], [DUR, 3.2]],
    roll: [[0, 0], [T_CATCH - 0.01, 0], [T_CATCH, -1.4, 'snap'], [T_HANG, -1.2], [T_LAND, 1.0, 'snap'], [2.4, 0, 'out3']],
  },
  kick: [
    ...RISE.map((t) => ({ t, amp: 0.9, dir: 'down', f: 8 })),
    { t: T_STEP, amp: 1.4, dir: 'down', f: 9 },
    { t: T_CATCH, amp: 2.2, dir: 'up', f: 12, damp: 0.6 },
    { t: T_LAND, amp: 5.5, dir: 'down', f: 8, damp: 0.5 },
  ],
  shake: [{ t: T_LAND + 0.02, amp: 1.6, f: 9, d: 5 }],

  // ---------------------------------------------------------------- light: a dark hall; a high spot on the catch
  stage: {
    col: '#0c0612',
    dark: [[0, 0], [0.4, 0.45, 'out'], [0.9, 0.82, 'io'], [1.5, 0.88], [T_CATCH, 0.93, 'snap'], [T_HANG, 0.9], [T_LAND, 0.7, 'snap'], [2.45, 0.8], [2.82, 0, 'io']],
    pool: [[0, 80], [0.5, 90], [T_LOAD, 46, 'io'], [1.5, 40], [T_CATCH, 30, 'snap'], [T_LAND, 56, 'snap'], [2.5, 60], [2.82, 90]],
    bars: [[0, 0], [0.3, 0.09, 'out3'], [2.62, 0.09], [2.84, 0, 'io']],
    rimCol: P.light, rim: [[0, 0], [0.5, 0.5], [T_LOAD, 0.8], [T_CATCH, 1, 'snap'], [T_LAND, 0.9], [2.6, 0.4], [2.84, 0]],
    floorCol: P.violet, floor: [[0, 0], [0.5, 0.3], [T_LOAD, 0.5], [T_CATCH, 0.2, 'snap'], [T_LAND, 0.8, 'snap'], [2.5, 0.35], [2.84, 0]],
    floorR: [[0, 2], [T_LOAD, 2.6], [T_LAND, 4.5, 'snap'], [2.84, 3]],
    vignCol: '#06030a', vign: [[0, 0], [0.4, 0.55], [T_CATCH, 0.8, 'snap'], [T_LAND, 0.6], [2.62, 0.55], [2.84, 0]],
  },
  // a slow, heavy gold edge (weight, not fire): it barely moves
  aura: {
    k: [[0.3, 0], [T_LOAD, 0.4, 'in'], [T_CATCH, 1.0, 'snap'], [T_LAND, 0.8], [2.5, 0.5, 'out'], [2.84, 0, 'io']],
    h: 12, amp: 0.6, speed: 0.6, side: 2, w: 2, alpha: 0.75, cols: [P.core, P.light, P.gold, P.amber, P.deep, P.black],
  },

  // the weak foot's step and the two-foot plant: gold-brown dust off the real feet, a stomp
  plant: { sfx: 'live.king.plant', v: 0.85,
    fx: [{ d: 0.8, pass: 'split', tag: 'dust', fn: (g, lt, C, it) => g.dust({ x: it.x, y: it.y, lt, n: 6, seed: C.seed + 40 + it.plant.i, r0: [0.1, 0.3], r1: [0.9, 1.8], life: [0.4, 0.75], size: [1, 3], cols: ['#b89a60', '#5a4428', '#22180e'], alpha: 0.55, rise: 0.4, split: true }) }] },
  cues: [
    { t: 0.0, sfx: 'live.king.herald', v: 0.85 },
    ...RISE.map((t, i) => ({ t, sfx: 'live.king.timp', v: 0.7 + i * 0.1, pitch: 1 + i * 0.12 })),
    { t: T_LOAD - 0.06, sfx: 'live.king.roll', v: 0.7 },
    { t: T_TOSS, sfx: 'live.king.toss', v: 0.85 },
    { t: T_CATCH, sfx: 'live.king.crown', v: 1 },
    { t: T_LAND, sfx: 'live.king.land', v: 1 },
    ...SINK.map((t, i) => ({ t, sfx: 'live.king.timp', v: 0.5 - i * 0.08, pitch: 1.24 - i * 0.12 })),
    { t: T_TOSS + 0.05, ghost: { col: P.violet, tint: 0.75, life: 0.35, alpha: 0.45 }, at: T_TOSS },
    { t: T_LAND + 0.04, ghost: { col: P.gold, tint: 0.7, life: 0.3, alpha: 0.4, add: true }, at: T_HANG },
  ],

  fx: [
    // -- the royal runner: unrolls from his feet to the rim (0.05 - 0.6), the ripple after the plant, rolled up last
    { t: 0.05, d: DUR - 0.05 + 0.8, pass: 'ground', tag: 'ground', fn: (g, lt, C) => {
      const K = plan(C), T = lt + 0.05, u = EASE.out3(sat((T - 0.05) / 0.55)) * (1 - EASE.in3(sat((T - 2.62) / 0.4)));
      const rip = T >= T_LAND && T < T_LAND + 0.55 ? (T - T_LAND) / 0.45 * (K.L + 1) : -1;
      runner(g, K, u, 1 - sat((T - 3.1) / 0.5), rip);
    } },
    // -- a velvet shadow under him (the hall's floor gets darker where he stands)
    { t: 0.3, d: 2.5, pass: 'ground', tag: 'ground', fn: (g, lt, C) => { const k = sat(lt / 0.5) * (1 - sat((lt - 2.2) / 0.3)); g.pool({ x: C.x, y: C.y, r: 1.6 + 0.6 * sat((lt + 0.3 - T_LAND) / 0.2), col: P.black, alpha: 0.4 * k, dither: true }); } },
    // -- the columns: they rise in pairs, bow on the catch, sink in turn (behind him or in front, by where they stand)
    { t: RISE[0], d: SINK[2] + 0.2 - RISE[0], pass: 'back', tag: 'props', fn: (g, lt, C) => { const K = plan(C), T = lt + RISE[0]; for (const c of K.cols) if (c.y < C.y) { const s = colA(T, c); column(g, c, -K.ux, -K.uy, s.h, s.bow, 1); } } },
    { t: RISE[0], d: SINK[2] + 0.2 - RISE[0], pass: 'front', tag: 'props', fn: (g, lt, C) => { const K = plan(C), T = lt + RISE[0]; for (const c of K.cols) if (c.y >= C.y) { const s = colA(T, c); column(g, c, -K.ux, -K.uy, s.h, s.bow, 1); } } },
    // each pair comes up through the floor: a spray of gold chips and a short flash at the plinth
    ...RISE.map((t, i) => ({ t, d: 0.7, pass: 'split', tag: 'debris', fn: (g, lt, C) => {
      const K = plan(C);
      for (const c of K.cols) if (c.i === i) g.parts({ x: c.x, y: c.y, lt, n: 7, seed: C.seed + i * 10 + (c.sd > 0 ? 1 : 0), shape: 'chip', z: 0.1, speed: [1, 3], up: [2, 5], grav: 18, rest: 0.3, life: [0.35, 0.6], size: 1, cols: [P.light, P.gold, P.deep], split: true });
    } })),
    // -- the gather: a thin gold seam closing on the ball in his hands (0.8 - 1.1)
    { t: 0.8, d: 0.32, pass: 'front', tag: 'energy', fn: (g, lt, C) => { const b = C.joint ? C.joint('ball', SP) : { x: C.hx, y: C.hy, z: 2 }; g.gather({ x: b.x, y: b.y, z: b.z, lt, n: 14, seed: C.seed + 3, loop: 0.3, until: 0.22, dur: [0.14, 0.24], r: [1.2, 2.6], z0: [-1, 1], swirl: 0.2, pow: 2.2, len: 0.06, cols: [P.amber, P.gold, P.light], core: P.core }); } },
    // -- the toss: a thin gold thread under the rising ball (from the ball's own track), sparks off both hands
    { t: T_TOSS - 0.02, d: T_CATCH - T_TOSS + 0.02, pass: 'front', tag: 'energy', fn: (g, lt, C) => {
      const b = C.joint ? C.joint('ball', SP) : null; if (!b) return;
      const T = lt + T_TOSS - 0.02, v = ev(BALL, T, 0), vz = (v[2] - ev(BALL, T - 0.05, 0)[2]) / 0.05, L = Math.min(2.6, Math.abs(vz) * 0.12), up = vz > 0 ? -1 : 1;
      g.taper({ x0: b.x, y0: b.y, z0: b.z, x1: b.x, y1: b.y, z1: b.z + up * L, w0: 2, w1: 1, cols: [P.core, P.light, P.gold, P.amber], alpha: 0.9 });
    } },
    { t: T_TOSS, d: 0.45, pass: 'split', tag: 'sparks', fn: (g, lt, C) => { const h = C.joint ? C.joint('handS', SP) : { x: C.hx, y: C.hy, z: 7 }; g.parts({ x: h.x, y: h.y, z: h.z, lt, n: 12, seed: C.seed + 5, shape: 'streak', speed: [2, 5], up: [3, 7], grav: 14, drag: 2, life: [0.2, 0.4], len: 0.04, cols: [P.core, P.light, P.gold, P.violet], core: P.core, split: true }); } },
    // purple-gold sparks crackling on him at the take-off (the observed Self Alley start)
    { t: T_TOSS, d: 0.3, pass: 'split', tag: 'lightning', fn: (g, lt, C) => g.arcs({ x: C.x, y: C.y, z0: 0.3, z1: 4, lt, n: 3, seed: C.seed + 6, r: 1.2, life: 0.12, regen: 0.06, cols: [P.core, P.violet, P.gold], split: true }) },
    // -- THE CATCH: the ball held high is lit from above; a gold glint at the hands; slow gold leaf falls round him
    { t: T_CATCH, d: T_LAND - T_CATCH + 0.1, pass: 'front', tag: 'light', fn: (g, lt, C) => {
      const b = C.joint ? C.joint('ball', SP) : { x: C.hx, y: C.hy, z: 11 }, k = 1 - sat((lt - 0.25) / 0.2) * 0.6;
      g.glow(b.x, b.y, b.z + 0.6, 8, P.gold, 0.25 * k, 1, 2);
      g.glint({ x: b.x + 0.35, y: b.y, z: b.z + 0.8, lt, dur: 0.24, r: 5, col: P.core, glow: P.gold });
    } },
    { t: T_CATCH, d: 1.3, pass: 'split', tag: 'sparks', fn: (g, lt, C) => g.parts({ x: C.hx, y: C.hy, z: [6, 11], lt, n: 16, seed: C.seed + 7, shape: 'curve', radial: false, r: [0.6, 2.8], up: [-1.6, -0.8], turb: 0.6, grav: 0, life: [0.9, 1.3], size: [1, 2], spin: 3, cols: [P.light, P.gold, P.amber], alphaC: [0, 1, 1, 0.6, 0], split: true }) },
    // -- THE PLANT (1.88): the floor answers under both feet - a violet pressure ring, gold chips, the ripple (above)
    { t: T_LAND, d: 0.5, pass: 'ground', tag: 'waves', fn: (g, lt, C) => g.wave({ x: C.x, y: C.y, lt, dur: 0.42, r0: 0.6, r1: 4.2, w0: 3, w1: 1, ease: 'out3', cols: [P.light, P.violet, P.purple, P.plum] }) },
    { t: T_LAND, d: 0.8, pass: 'split', tag: 'debris', fn: (g, lt, C) => g.parts({ x: C.x, y: C.y, lt, n: 16, seed: C.seed + 8, shape: 'chip', z: 0.1, r: [0.3, 1], radial: true, speed: [2, 5], up: [2, 6], grav: 20, rest: 0.3, life: [0.4, 0.7], size: [1, 2], cols: [P.light, P.gold, P.deep, P.black], shadow: true, split: true }) },
    // (the tail: the gold trim of the runner lingers on the floor a moment after it has rolled up)
  ],

  // ---------------------------------------------------------------- sound: a herald, timpani and brass (royal)
  sounds: {
    // the herald: two trumpet notes (a fourth up), a little chorus
    'live.king.herald': (s) => {
      for (const d of [-6, 6]) { s.osc('sawtooth', 392, 392, 0.16, { gain: 0.05, lp: 2200, attack: 0.015, detune: d }); s.osc('sawtooth', 523.3, 523.3, 0.5, { gain: 0.055, lp: 2400, attack: 0.02, at: 0.18, detune: d }); }
      s.osc('sawtooth', 261.6, 261.6, 0.5, { gain: 0.03, lp: 1400, attack: 0.03, at: 0.18 });
      return 0.72;
    },
    // a timpani stroke: a pitched membrane and a soft mallet
    'live.king.timp': (s) => { s.osc('sine', 98, 90, 0.55, { gain: 0.42, attack: 0.003 }); s.osc('sine', 147, 140, 0.3, { gain: 0.1, attack: 0.003 }); s.noise(0.05, { type: 'lowpass', f0: 420, gain: 0.18, attack: 0.001 }); return 0.58; },
    // the roll under the gather: a timpani roll swelling
    'live.king.roll': (s) => { for (let i = 0; i < 6; i++) s.osc('sine', 98, 94, 0.12, { gain: 0.06 + i * 0.025, attack: 0.003, at: i * 0.026 }); s.noise(0.17, { type: 'lowpass', f0: 300, gain: 0.08, attack: 0.1 }); return 0.3; },
    // the plant under the weak foot's step: a firm stomp on wood
    'live.king.plant': (s) => { s.osc('sine', 110, 55, 0.14, { gain: 0.32, attack: 0.002 }); s.noise(0.04, { type: 'lowpass', f0: 900, gain: 0.16, attack: 0.001 }); return 0.16; },
    // the toss: a brass glide up and the air
    'live.king.toss': (s) => { s.osc('sawtooth', 262, 392, 0.34, { gain: 0.045, lp: 1700, attack: 0.04 }); s.osc('sawtooth', 330, 494, 0.34, { gain: 0.03, lp: 1800, attack: 0.05 }); s.sweep(600, 2600, 0.32, { gain: 0.07, q: 1.6 }); return 0.38; },
    // THE CATCH: one full brass chord and a cymbal
    'live.king.crown': (s) => {
      for (const [f, gn] of [[261.6, 0.05], [329.6, 0.045], [392, 0.045], [523.3, 0.05], [659.3, 0.02]]) { s.osc('sawtooth', f, f, 0.9, { gain: gn, lp: 2600, attack: 0.012, detune: -4 }); s.osc('sawtooth', f, f, 0.9, { gain: gn * 0.6, lp: 2400, attack: 0.016, detune: 5 }); }
      s.noise(1.1, { type: 'highpass', f0: 5200, gain: 0.08, attack: 0.002 });
      s.osc('sine', 65, 55, 0.6, { gain: 0.25, attack: 0.004 });
      return 1.15;
    },
    // the plant: a double timpani hit under a deep thud
    'live.king.land': (s) => {
      s.osc('sine', 80, 34, 0.7, { gain: 0.8, attack: 0.002 });
      s.noise(0.05, { type: 'lowpass', f0: 700, gain: 0.35, attack: 0.001 });
      s.osc('sine', 98, 90, 0.5, { gain: 0.3, at: 0.11 }); s.osc('sine', 73.4, 70, 0.6, { gain: 0.35, at: 0.22 });
      s.osc('sawtooth', 196, 196, 0.6, { gain: 0.03, lp: 1200, attack: 0.05, at: 0.05 });
      return 0.85;
    },
  },
};
export default script;

// ---------------------------------------------------------------- KING'S BLOCK: the live ultimate overlay (live/ult.js)
// The same court law as the Awakening: under him a velvet runner points at the man he is chasing and gold columns
// stand up at its sides as he closes; the swat is THE DECREE: a long runner slaps out along the floor the way the
// ball goes, a column of gold light drops onto the point of the block, four columns stand up round him and bow, and
// gold leaf drifts down. No flat flash frame (impactFrames: false): the bow is the finish.
export const ULT_KIT = (Q) => {
  const it = (t, d, pass, fn, tag) => ({ t, d, pass, fn, tag });
  const SPu = { x: 0, y: 0, z: 0 };
  // a runner from b toward an angle, of length L (ft), unrolling over `un` s; ang: 'foe' (the nearest opponent) or rad
  const strip = (t, d, o) => it(t, d, 'ground', (g, lt, C, b) => {
    let a = o.ang;
    if (a === 'foe') { const f = C.subject ? C.subject('defender', SPu) : null; a = f && Math.hypot(f.x - b.x, f.y - b.y) > 1 ? Math.atan2(f.y - b.y, f.x - b.x) : (C.m > 0 ? 0 : Math.PI); }
    if (a === 'move') a = Math.hypot(C.R?.vx || 0, C.R?.vy || 0) > 2 ? Math.atan2(C.R.vy, C.R.vx) : (C.m > 0 ? 0 : Math.PI);
    const K = { a, ux: Math.cos(a), uy: Math.sin(a), nx: -Math.sin(a), ny: Math.cos(a), x0: b.x, y0: b.y, L: o.L };
    const u = EASE.out3(sat(lt / o.un)), fade = 1 - sat((lt - d + 0.4) / 0.4);
    runner(g, K, u, fade * (o.a ?? 1), o.rip ? sat((lt - o.un) / 0.4) * (K.L + 1) : -1);
  }, 'ground');
  // n columns in a ring round b, rising over 0.12 s, bowing after `bowAt`, sinking at the end
  const ring = (t, d, o) => {
    const draw = (front) => (g, lt, C, b) => {
      const h = EASE.out3(sat(lt / 0.12)) * (1 - sat((lt - d + 0.3) / 0.3)), bow = o.bowAt != null ? 0.6 * EASE.out3(sat((lt - o.bowAt) / 0.14)) : 0;
      for (let i = 0; i < o.n; i++) {
        const a = (o.a0 || 0) + (i / o.n) * TAU, c = { x: b.x + Math.cos(a) * o.r, y: b.y + Math.sin(a) * o.r * 0.8 };
        if ((c.y >= b.y) === front) column(g, c, -Math.cos(a), -Math.sin(a), h * (o.h ?? 0.75), bow, 1);
      }
    };
    return [it(t, d, 'back', draw(false), 'props'), it(t, d, 'front', draw(true), 'props')];
  };
  // a column of gold light dropping from above onto the point (the decree)
  const drop = (t, d) => it(t, d, 'front', (g, lt, C, b) => {
    const u = sat(lt / 0.08), z1 = b.z + 3.6 + 14 * (1 - u), k = 1 - sat((lt - 0.1) / (d - 0.1));
    g.beam({ x: b.x, y: b.y, z0: b.z + 3.6 - 3.6 * u, z1, w: Math.max(1, Math.round(5 * k)), cols: [Q.core, Q.gold], alpha: k });
    if (u >= 1) g.glow(b.x, b.y, b.z + 3.6, 18 * k + 4, Q.gold, 0.6 * k, 1, 3);
  }, 'light');
  const leaf = (t, d, n) => it(t, d, 'split', (g, lt, C, b) => g.parts({ x: b.x, y: b.y, z: [5, 10], lt, n, seed: b.seed + 21, shape: 'curve', radial: false, r: [0.6, 3.2], up: [-1.8, -0.9], turb: 0.7, life: [1.0, 1.5], size: [1, 2], spin: 3, cols: [Q.light, Q.gold, Q.amber], alphaC: [0, 1, 1, 0.5, 0], split: true }), 'sparks');
  const chips = (t, d, n) => it(t, d, 'split', (g, lt, C, b) => g.parts({ x: b.x, y: b.y, lt, n, seed: b.seed + 23, shape: 'chip', z: 0.1, r: [0.2, 0.8], radial: true, speed: [2, 5], up: [2, 6], grav: 20, rest: 0.3, life: [0.4, 0.7], size: [1, 2], cols: [Q.light, Q.gold, Q.deep], shadow: true, split: true }), 'debris');
  return {
    stage: { dark: 0.5, pool: 40, rim: 0.8, rimCol: Q.light, floor: 0.28, floorCol: Q.violet },
    trail: { col: Q.violet, tint: 0.75, life: 0.32, alpha: 0.45, step: 2.2 },
    tail: 2.6, linger: 0.9, impactFrames: false,
    fx: [
      // a velvet shadow under him while it lasts
      { t: 0, pass: 'ground', tag: 'ground', fn: (g, lt, C) => { if (C.env > 0.03) g.pool({ x: C.hx, y: C.hy, r: 1.4, col: Q.plum, alpha: 0.45 * C.env, dither: true }); } },
    ],
    start: () => [strip(0, 1.6, { ang: 'foe', L: 9, un: 0.3 }), ...ring(0.05, 0.9, { n: 2, r: 1.8, a0: Math.PI / 2, h: 0.6 })],
    step: () => [it(0, 0.24, 'ground', (g, lt, C, b) => g.glint({ x: b.x, y: b.y, z: 0.1, lt, dur: 0.22, r: 4, col: Q.light, glow: Q.gold }), 'light'), chips(0, 0.6, 5)],
    hit: () => [...ring(0, 0.7, { n: 2, r: 1.6, a0: 0, h: 0.7 }), it(0, 0.4, 'ground', (g, lt, C, b) => g.wave({ x: b.x, y: b.y, lt, dur: 0.36, r0: 0.4, r1: 2.6, w0: 2, w1: 1, ease: 'out3', cols: [Q.light, Q.violet, Q.plum] }), 'waves')],
    finish: () => [
      strip(0, 2.2, { ang: 'move', L: 12, un: 0.18, rip: true }),
      drop(0, 0.5),
      ...ring(0.04, 1.9, { n: 4, r: 2.4, a0: Math.PI / 4, h: 0.85, bowAt: 0.22 }),
      it(0, 0.5, 'ground', (g, lt, C, b) => g.wave({ x: b.x, y: b.y, lt, dur: 0.45, r0: 0.6, r1: 4.6, w0: 3, w1: 1, ease: 'out3', cols: [Q.light, Q.violet, Q.purple, Q.plum] }), 'waves'),
      leaf(0.1, 1.8, 18), chips(0, 0.9, 12),
    ],
    dash: () => [it(0, 0.5, 'ground', (g, lt, C, b) => {
      const a = Math.atan2(b.y1 - b.y, b.x1 - b.x), L = Math.hypot(b.x1 - b.x, b.y1 - b.y);
      runner(g, { a, ux: Math.cos(a), uy: Math.sin(a), nx: -Math.sin(a), ny: Math.cos(a), x0: b.x, y0: b.y, L }, 1, 1 - sat(lt / 0.5), -1);
    }, 'ground')],
  };
};
void hsh; void lerp;
