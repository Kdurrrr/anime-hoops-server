// GOAT's Awakening, "THE GOAT", with the real player (live/index.js plays it on the athlete himself), and the live
// ultimate kit for MOON SHOT (live/ult.js overlays it on the real move: index.js registers it on the page).
// The idea (q14): THE CALM OF INEVITABILITY. The shot from his own half that he does not watch go in.
//   ESTABLISHMENT 0 - 0.45  the whole floor at once (wide on pair:rim): the arena goes dark and quiet, one warm spot
//                           on him, one cold spot on the far rim, and a gold line draws itself under his feet across the
//                           court - his own half, the line he shoots from.
//   ANTICIPATION 0.45 - 1.0 in close: one slow bounce, the ball up to the set point in one motion, the knees dip; gold
//                           motes SETTLE downward through his light (the hush). No gathering energy: nothing to prove.
//   ESCALATION   1.0 - 1.45 the release - a small rise, full extension, the wrist snapped; the real ball goes up and out
//                           of the frame; the camera tilts after it; the follow-through is HELD; a pale afterimage of
//                           the release pose stays where he shot.
//                1.45 - 1.8 he lowers the arm and turns his back on the rim before it gets there; the camera pulls
//                           wide again; the ball comes down out of the top of the frame on its long arc (its shadow
//                           first, sliding across the floor toward the rim).
//   CLIMAX       1.8 - 2.0  THE SWISH, wide: the ball drops clean through, the net whips, a flat ring of gold and green
//                           opens at rim height - and he is already walking away, his back to it. No shake, no flash,
//                           no flat frame: the quiet is the climax; the crowd arrives late (a roar at 1.92).
//   AFTERMATH    2.0 - 2.45 a ring of light runs along the floor from the rim to his feet (the news reaching him);
//                           the camera comes back to him, still walking; one easy palm-down of the weak hand. THE GOAT.
//   RETURN       2.45 - 2.9 he turns round; the ball, lobbed back, drops out of the sky into his hands; the stage lifts.
// Reference (docs/research/bbz-styles4-goat.md, request s.10; the old "Full Court Green" footage was Moon Shot):
// golden yellow, royal blue, white, dark navy, a green accent. No goat is drawn (the owner's rule): light, lines, his
// own body, and the ball as a shaded prop with its own shadow while it is away from him.
import { TAU, sat, lerp, EASE, ev, clamp } from '../../live/kit.js';

const P = { core: '#ffffff', white: '#f8fbff', light: '#fff3b0', gold: '#f2c230', amber: '#e09a20', blue: '#2f63e0', sky: '#9cc8ff', navy: '#121c3a', green: '#5fe08a',
  hot: '#fff3b0', mid: '#f2c230', deep: '#2f63e0', ink: '#070b18', dark: '#0b1022', bright: '#f2c230',
  orange: '#d9772b', orangeD: '#8a4318', orangeL: '#f2a35a', seam: '#2a1408' };
const DUR = 2.9, T_BOUNCE = 0.55, T_SET = 0.95, T_REL = 1.12, T_TURN = 1.45, T_SWISH = 1.8, T_ROAR = 1.92, T_TITLE = 2.05, T_BACK = 2.42, T_CATCH = 2.78;
const H = Math.PI / 2, HOLD = 'hold', APEX = 64, U0 = 0.55;
const SP = { x: 0, y: 0, z: 0 };

// the shot's plan, from the real world at the start: the direction to the rim, the release point, the rim
function plan(C) {
  const R = C.R; if (R.goat) return R.goat;
  const rim = C.subject ? C.subject('rim', SP) : null;
  const rx = rim ? rim.x : C.x + (C.m > 0 ? 24 : -24), ry = rim ? rim.y : C.y, rz = rim ? rim.z ?? 10 : 10;
  const d = Math.hypot(rx - C.x, ry - C.y) || 1, ux = (rx - C.x) / d, uy = (ry - C.y) / d;
  return (R.goat = { rx, ry, rz, d, ux, uy, nx: -uy, ny: ux, x0: C.x + ux * 0.6, y0: C.y + uy * 0.6, z0: 9 });
}
// the flight: u 0..1 from the release to the rim (a long high arc), then the drop and one bounce under the rim
const uAt = (T) => sat((T - T_REL) / (T_SWISH - T_REL));
function flight(K, T, out) {
  if (T <= T_SWISH) {
    const u = uAt(T);
    out.x = lerp(K.x0, K.rx, u); out.y = lerp(K.y0, K.ry, u); out.z = lerp(K.z0, K.rz, u) + 4 * APEX * u * (1 - u); out.u = u;
  } else {
    const t = T - T_SWISH, dr = Math.min(1.6, t * 4);
    out.x = K.rx + K.ux * dr; out.y = K.ry + K.uy * dr + 0.2; out.u = 1;
    out.z = t < 0.26 ? K.rz * (1 - (t / 0.26) * (t / 0.26)) : Math.max(0, 2.2 * Math.sin(Math.PI * sat((t - 0.26) / 0.3)));
  }
  return out;
}
const FB = { x: 0, y: 0, z: 0, u: 0 };
// the ball as a prop (pixel art): an orange disc, a darker lower half, two seams, a lit corner, a floor shadow
function ball(g, x, y, z, a) {
  const c = g.c; if (!c || a <= 0.02) return;
  const X = Math.round(g.X(x)), Y = Math.round(g.Y(y, z)), sy = Math.round(g.Y(y, 0)), r = 2.6;
  c.globalAlpha = 0.45 * a * clamp(1 - z / 40, 0.25, 1); c.fillStyle = '#05060c';
  c.fillRect(X - 2, sy - 1, 5, 2); c.fillRect(X - 1, sy - 2, 3, 1);
  c.globalAlpha = a;
  for (let j = -3; j <= 3; j++) for (let i = -3; i <= 3; i++) {
    const d = Math.hypot(i, j); if (d > r + 0.3) continue;
    c.fillStyle = d > r - 0.7 ? P.seam : j > 0 || (i > 1 && j > -1) ? P.orangeD : i < 0 && j < 0 ? P.orangeL : P.orange;
    c.fillRect(X + i, Y + j, 1, 1);
  }
  c.fillStyle = P.seam; c.fillRect(X - 2, Y, 5, 1); c.fillRect(X, Y - 2, 1, 5);
  c.fillStyle = P.white; c.fillRect(X - 1, Y - 2, 1, 1);
  c.globalAlpha = 1;
}
// the real ball's track, read again by the release thread
const BALL = [[0, [0.45, 0.5, 2.6, 1]], [0.42, [0.45, 0.5, 2.6, 1]], [T_BOUNCE, [0.55, 0.45, 0.4, 0], 'in'], [0.68, [0.5, 0.4, 2.7, 1], 'out'],
  [0.82, [0.45, 0.25, 3.6, 1], 'io'], [T_SET, [0.42, 0.12, 5.3, 1], 'io'], [1.04, [0.45, 0.12, 5.1, 1], 'io'], [T_REL, [0.65, 0.1, 6.9, 1], 'out'],
  [1.16, [0.8, 0.1, 9.0, 0], 'lin'], [1.3, [1.6, 0.1, 30, 0], 'lin'], [1.42, [2.2, 0.1, 80, 0], 'out'],
  [2.5, [0.3, 0.2, 80, 0], HOLD], [2.51, [0.3, 0.2, 34, 0], 'snap'], [T_CATCH, [0.4, 0.2, 4.6, 0], 'in'], [2.82, [0.42, 0.25, 4.3, 1], 'io'], [DUR, [0.45, 0.45, 3.2, 1], 'io']];

export default {
  id: 'goat', name: 'goat.theGoat', dur: DUR, tail: 2.4, pal: P,
  title: { t: T_TITLE, d: 0.72, text: 'THE GOAT', scale: 2, y: 0.8, pal: ['#ffffff', P.gold], bar: P.blue },

  // ---------------------------------------------------------------- the body: bounce, set, release, the turned back
  body: {
    // facing: square to the rim; the slow turn away (1.45-1.78); round again for the ball (2.42-2.7)
    face: [[0, H], [T_TURN, H], [1.78, H + Math.PI, 'io'], [T_BACK, H + Math.PI], [2.7, H + TAU, 'io'], [DUR, H + TAU]],
    // (a short walk: the game's aura stays on his real spot, so the body never strays far from it)
    slide: [[0, [0, 0]], [1.62, [0, 0]], [2.4, [-0.8, 0.1], 'io'], [T_BACK, [-0.8, 0.1]], [2.86, [0, 0], 'io']],
    lift: [[0, 0], [1.02, 0], [T_REL + 0.02, 1.0, 'out3'], [1.32, 0, 'in'], [DUR, 0]],
    crouch: [[0, 0.12], [0.45, 0.18], [T_BOUNCE, 0.32, 'io'], [0.72, 0.22, 'io'], [1.0, 0.58, 'io'], [T_REL, 0.02, 'out3'], [1.32, 0.3, 'in'], [1.5, 0.1, 'io'],
      [1.8, 0.14], [2.1, 0.1], [2.65, 0.25, 'io'], [T_CATCH, 0.3], [DUR, 0.15, 'io']],
    lf: [[0, 0.04], [T_SET, 0.08, 'io'], [T_REL, 0.12, 'io'], [1.32, -0.06, 'io'], [1.6, 0.05, 'io'], [2.4, 0.06], [DUR, 0.04, 'io']],
    twist: [[0, 0], [T_SET, -0.08, 'io'], [T_REL, 0.05, 'io'], [1.4, 0], [DUR, 0]],
    // the head: up to the rim at the set, after the ball on the release, down and easy on the walk, up for the catch
    nod: [[0, 0.05], [T_SET, -0.2, 'io'], [1.25, -0.45, 'io'], [T_TURN, -0.35], [1.7, 0.18, 'io'], [2.05, 0.05, 'io'], [2.55, -0.4, 'io'], [T_CATCH, -0.15, 'io'], [DUR, 0.05]],
    turn: [[0, 0], [1.7, 0], [1.95, -0.25, 'io'], [2.3, 0, 'io']],
    wide: [[0, 0.22], [T_SET, 0.3, 'io'], [1.32, 0.3], [1.6, 0.12, 'io'], [2.6, 0.12], [DUR, 0.22, 'io']],
    // the strong hand: at the ball, the set point, the release (extended, the wrist snapped) HELD, then down, loose
    hS: [[0, [0.4, 0.45, -1.3]], [0.42, [0.4, 0.45, -1.3]], [T_BOUNCE, [0.5, 0.45, -1.7], 'in'], [0.68, [0.45, 0.42, -1.25], 'out'],
      [T_SET, [0.42, 0.14, 1.15], 'io'], [1.04, [0.45, 0.14, 0.95], 'io'], [T_REL + 0.02, [0.62, 0.12, 2.55], 'out3'], [T_TURN, [0.6, 0.12, 2.45]],
      [1.62, [0.2, 0.5, -1.35], 'io'], [1.9, [0.0, 0.5, -1.5], 'io'], [2.15, [0.25, 0.5, -1.45], 'io'], [2.4, [0.0, 0.5, -1.5], 'io'],
      [2.62, [0.45, 0.3, 0.3], 'io'], [T_CATCH, [0.45, 0.22, 0.55], 'io'], [DUR, [0.4, 0.45, -1.3], 'io']],
    hW: [[0, [0.25, 0.5, -1.5]], [0.68, [0.3, 0.45, -1.2], 'io'], [T_SET, [0.45, 0.02, 0.95], 'io'], [T_REL, [0.45, 0.05, 1.0]],
      [1.2, [0.4, 0.45, 1.2], 'out3'], [T_TURN, [0.3, 0.5, 0.6], 'io'], [1.65, [0.15, 0.5, -1.4], 'io'],
      // the easy palm-down on the walk
      [2.0, [0.1, 0.5, -1.45]], [2.15, [0.45, 0.65, -0.55], 'io'], [2.3, [0.4, 0.7, -0.75], 'io'], [2.45, [0.15, 0.5, -1.4], 'io'],
      [2.62, [0.45, 0.25, 0.3], 'io'], [T_CATCH, [0.45, 0.2, 0.5], 'io'], [DUR, [0.25, 0.5, -1.5], 'io']],
    pS: [[0, 3], [0.75, 1, HOLD], [1.62, 3, HOLD], [2.55, 1, HOLD], [2.86, 3, HOLD]], pW: [[0, 3], [0.75, 1, HOLD], [1.62, 3, HOLD], [2.08, 1, HOLD], [2.42, 3, HOLD], [2.55, 1, HOLD], [2.86, 3, HOLD]],
    wS: [[0, 0], [T_REL - 0.02, -0.3, 'io'], [T_REL + 0.04, 1.15, 'snap'], [T_TURN, 1.1], [1.62, 0, 'io']],
    ball: BALL,
    // the feet: square, the walk away (three easy steps), the step in for the catch
    fS: [[0, [0.05, 0.5, 0]], [1.62, [0.05, 0.5, 0]], [1.76, [0.35, 0.5, 0.45], 'io'], [1.9, [0.3, 0.5, 0], 'in'], [2.16, [-0.2, 0.5, 0]], [2.3, [0.3, 0.5, 0.4], 'io'], [2.42, [0.25, 0.5, 0], 'in'],
      [2.62, [0.25, 0.5, 0]], [2.72, [0.45, 0.5, 0.3], 'io'], [2.8, [0.4, 0.5, 0], 'in'], [DUR, [0.08, 0.6, 0], 'io']],
    fW: [[0, [-0.05, 0.5, 0]], [1.62, [-0.05, 0.5, 0]], [1.9, [-0.3, 0.5, 0]], [2.03, [0.35, 0.5, 0.45], 'io'], [2.16, [0.3, 0.5, 0], 'in'], [2.42, [-0.1, 0.5, 0]], [DUR, [-0.08, 0.6, 0], 'io']],
    fSon: [[0, 0], [0.3, 1], [DUR - 0.12, 1], [DUR, 0]], fWon: [[0, 0], [0.3, 1], [DUR - 0.12, 1], [DUR, 0]],
  },

  // ---------------------------------------------------------------- the camera: the whole floor, in close, wide for
  // the swish with his back to it, back to him
  lens: {
    follow: 0.85, followZ: 0.5,
    z: [[0, 1], [0.38, 0.6, 'crit'], [0.48, 0.62], [0.8, 1.45, 'io'], [T_REL, 1.5], [T_TURN, 1.4, 'io'], [1.66, 0.88, 'io'], [2.0, 0.9], [2.4, 1.12, 'io'], [2.6, 1.15], [2.86, 1, 'io']],
    target: [[0, 'hero'], [0.38, 'pair:rim', 'crit'], [0.48, 'pair:rim'], [0.8, 'hero', 'io'], [T_TURN, 'hero'], [1.66, 'pair:rim', 'io'], [2.0, 'pair:rim'], [2.4, 'hero', 'io']],
    fz: [[0, 3.2], [T_SET, 3.6, 'io'], [1.3, 6.2, 'out3'], [T_TURN, 5.4], [1.7, 3.2, 'io'], [2.55, 4.4, 'io'], [T_CATCH, 3.6, 'io'], [DUR, 3.2]],
    roll: [[0, 0], [0.38, -0.5, 'crit'], [0.8, 0, 'io'], [1.66, 0.4, 'io'], [2.1, 0.2], [2.5, 0, 'io']],
  },
  kick: [{ t: T_REL, amp: 0.7, dir: 'up', f: 8, damp: 0.6 }, { t: T_CATCH, amp: 0.8, dir: 'down', f: 9 }],

  // ---------------------------------------------------------------- light: a dark quiet arena; his warm spot, the
  // rim's cold one (fx), the stage lifting when the crowd comes in
  stage: {
    col: '#060a18',
    dark: [[0, 0], [0.32, 0.86, 'out3'], [T_SWISH, 0.88], [T_ROAR, 0.6, 'out3'], [2.5, 0.62], [2.86, 0, 'io']],
    pool: [[0, 60], [0.35, 26], [T_SET, 20, 'io'], [T_REL, 24], [1.66, 30, 'io'], [T_ROAR, 46, 'out3'], [2.6, 44], [2.86, 80]],
    bars: [[0, 0], [0.3, 0.1, 'out5'], [2.66, 0.1], [2.86, 0, 'io']],
    rimCol: P.light, rim: [[0, 0], [0.45, 0.6], [T_REL, 0.9], [2.6, 0.5], [2.86, 0]],
    floorCol: P.gold, floor: [[0, 0], [0.5, 0.25], [T_REL, 0.35], [T_ROAR, 0.5, 'out3'], [2.5, 0.25], [2.86, 0]],
    floorR: [[0, 1.5], [T_SET, 2.2, 'io'], [T_ROAR, 4, 'out3'], [2.86, 3]],
    vignCol: '#03050c', vign: [[0, 0], [0.3, 0.75], [T_ROAR, 0.55], [2.66, 0.55], [2.86, 0]],
  },
  aura: {
    k: [[0.2, 0], [T_SET, 0.25, 'io'], [T_REL, 0.4], [1.58, 0, 'io']],              // (it stays on his real spot: off before the walk)
    h: 12, amp: 0.8, speed: 0.9, side: 2, w: 1, alpha: 0.6, cols: [P.core, P.light, P.gold, P.sky, P.blue],
  },
  plant: { sfx: 'live.goat.step', v: 0.5 },

  cues: [
    { t: 0.02, sfx: 'live.goat.hush', v: 0.9 },
    { t: T_BOUNCE, sfx: 'live.goat.bounce', v: 0.6 },
    { t: T_REL, sfx: 'live.goat.release', v: 0.9 },
    { t: 1.5, sfx: 'live.goat.air', v: 0.7 },
    { t: T_SWISH, sfx: 'live.goat.swish', v: 1 },
    { t: T_ROAR, sfx: 'live.goat.crowd', v: 0.9 },
    { t: T_CATCH, sfx: 'live.goat.catch', v: 0.6 },
    { t: T_REL + 0.04, ghost: { col: P.sky, tint: 0.9, life: 0.5, alpha: 0.3 }, at: T_REL + 0.04 },
  ],

  fx: [
    // -- HIS OWN HALF: a gold line drawing itself across the floor under his feet, square to the rim
    { t: 0.06, d: 2.5, pass: 'ground', tag: 'ground', fn: (g, lt, C) => {
      const K = plan(C), u = EASE.out3(sat(lt / 0.42)), k = 1 - sat((lt - 2.2) / 0.3), L = 11 * u, bx = K.x0 - K.ux * 0.9, by = K.y0 - K.uy * 0.9;
      g.floorLine({ x0: bx - K.nx * L, y0: by - K.ny * L, x1: bx + K.nx * L, y1: by + K.ny * L, u: 1, alpha: 0.85 * k, col: P.gold, w: 1, glow: P.amber });
      g.floorLine({ x0: bx - K.nx * L * 0.5 - K.ux * 0.4, y0: by - K.ny * L * 0.5 - K.uy * 0.4, x1: bx + K.nx * L * 0.5 - K.ux * 0.4, y1: by + K.ny * L * 0.5 - K.uy * 0.4, u: 1, alpha: 0.3 * k, col: P.light, w: 1 });
    } },
    // -- the rim's own cold spot, up when the ball arrives
    { t: 0.12, d: 2.6, pass: 'ground', tag: 'light', fn: (g, lt, C) => {
      const K = plan(C), T = lt + 0.12, k = sat(lt / 0.3) * (1 - sat((T - 2.45) / 0.4)), up = sat((T - 1.7) / 0.12) * (1 - 0.5 * sat((T - 2.2) / 0.3));
      g.pool({ x: K.rx, y: K.ry, r: 2.4 + 1.4 * up, col: P.sky, alpha: (0.18 + 0.22 * up) * k, dither: true });
      g.pool({ x: K.rx, y: K.ry, r: 1.1, col: P.white, alpha: (0.08 + 0.25 * up) * k, dither: true });
    } },
    // -- the hush: gold motes SETTLING down through his light (0.45 - 1.1)
    { t: 0.4, d: 0.8, pass: 'split', tag: 'dust', fn: (g, lt, C) => g.parts({ x: C.x, y: C.y, lt, n: 16, seed: C.seed + 2, loop: 0.9, shape: 'px', radial: false, r: [0.6, 2.4], z: [3, 8.5], up: [-1.4, -0.6], grav: 0, turb: 0.15, life: [0.7, 0.9], size: 1, cols: [P.light, P.gold, P.core], alpha: 0.7 * (1 - sat((lt - 0.6) / 0.2)), split: true }) },
    // -- the release: a thin gold thread under the real ball as it goes up and out of the frame
    { t: T_REL - 0.02, d: 0.32, pass: 'front', tag: 'energy', fn: (g, lt, C) => {
      const b = C.joint ? C.joint('ball', SP) : null; if (!b) return;
      const T = lt + T_REL - 0.02, vz = (ev(BALL, T, 0)[2] - ev(BALL, T - 0.04, 0)[2]) / 0.04, L = Math.min(9, Math.max(0.4, vz * 0.05)), k = 1 - sat((lt - 0.22) / 0.1);
      g.taper({ x0: b.x, y0: b.y, z0: b.z - 0.4, x1: b.x, y1: b.y, z1: b.z - 0.4 - L, w0: 2, w1: 1, cols: [P.core, P.light, P.gold], alpha: 0.85 * k });
    } },
    { t: T_REL + 0.02, d: 0.3, pass: 'front', tag: 'light', fn: (g, lt, C) => { const h = C.joint ? C.joint('handS', SP) : { x: C.hx, y: C.hy, z: 9 }; g.glint({ x: h.x, y: h.y, z: h.z + 0.3, lt, dur: 0.26, r: 4, col: P.core, glow: P.gold }); } },
    // -- the flight's shadow sliding over the floor to the rim, then the ball itself out of the top of the frame
    { t: 1.3, d: 1.05, pass: 'ground', tag: 'props', fn: (g, lt, C) => {
      const K = plan(C), T = lt + 1.3, f = flight(K, T, FB), k = sat(lt / 0.15) * (1 - sat((T - 2.2) / 0.15));
      if (T > T_SWISH + 0.02) return;
      const z = f.z, r = 0.35 + Math.min(1.2, z / 40);
      g.pool({ x: f.x, y: f.y, r, col: '#000000', alpha: (0.16 + 0.3 * (1 - Math.min(1, z / 60))) * k, sq: 0.5 });
    } },
    { t: 1.45, d: 0.9, pass: 'front', tag: 'props', fn: (g, lt, C) => {
      const K = plan(C), T = lt + 1.45, f = flight(K, T, FB), a = sat((f.u - U0) / 0.05) * (1 - sat((T - 2.25) / 0.1));
      if (T < T_SWISH) {                                     // a short thread behind it on the way down
        const p = flight(K, T - 0.035, { x: 0, y: 0, z: 0, u: 0 });
        g.taper({ x0: f.x, y0: f.y, z0: f.z, x1: p.x, y1: p.y, z1: p.z, w0: 2, w1: 1, cols: [P.core, P.light, P.gold], alpha: 0.6 * a });
      }
      ball(g, f.x, f.y, f.z, a);
    } },
    // -- THE SWISH (1.8): the net whips (thin lines under the rim, stretched and swinging), a flat ring of gold and
    // green opens at rim height, a cold glint on the rim
    { t: T_SWISH - 0.02, d: 0.5, pass: 'front', tag: 'props', fn: (g, lt, C) => {
      const K = plan(C), u = sat(lt / 0.5), k = 1 - u, st = Math.sin(Math.PI * sat(lt / 0.22));
      for (let i = 0; i < 10; i++) {
        const a = (i / 10) * TAU, r0 = 0.75, r1 = 0.35 - 0.12 * st, len = 1.6 + 0.9 * st, sw = Math.sin(lt * 26 + i) * 0.12 * k;
        const x0 = K.rx + Math.cos(a) * r0, y0 = K.ry + Math.sin(a) * r0 * 0.6, x1 = K.rx + Math.cos(a) * r1 + sw, y1 = K.ry + Math.sin(a) * r1 * 0.6;
        if (Math.sin(a) < 0 && lt < 0.05) continue;
        g.lineW(x0, y0, K.rz, x1, y1, K.rz - len, i % 3 ? P.white : P.light, 1, 0.75 * k);
      }
    } },
    { t: T_SWISH, d: 0.55, pass: 'split', tag: 'waves', fn: (g, lt, C) => { const K = plan(C); g.wave({ x: K.rx, y: K.ry, z: K.rz, sq: 0.5, lt, dur: 0.55, r0: 0.75, r1: 5.5, w0: 2, cols: [P.core, P.green, P.gold], split: true, glow: P.green, glowA: 0.3 }); } },
    { t: T_SWISH + 0.06, d: 0.6, pass: 'split', tag: 'waves', fn: (g, lt, C) => { const K = plan(C); g.wave({ x: K.rx, y: K.ry, z: K.rz, sq: 0.5, lt, dur: 0.6, r0: 0.6, r1: 3.4, w0: 1, kind: 'dash', n: 18, frac: 0.5, rot: lt * 0.8, cols: [P.light, P.gold], split: true }); } },
    { t: T_SWISH, d: 0.36, pass: 'front', tag: 'light', fn: (g, lt, C) => { const K = plan(C); g.glint({ x: K.rx, y: K.ry, z: K.rz, lt, dur: 0.34, r: 6, col: P.core, glow: P.green }); } },
    { t: T_SWISH + 0.04, d: 0.7, pass: 'split', tag: 'sparks', fn: (g, lt, C) => { const K = plan(C); g.parts({ x: K.rx, y: K.ry, z: K.rz - 0.4, lt, n: 12, seed: C.seed + 7, shape: 'px', speed: [0.5, 2], up: [-1.5, 0.5], grav: 3, life: [0.45, 0.7], size: 1, cols: [P.green, P.light, P.core], alpha: 0.8, split: true }); } },
    // -- the news reaching him: a ring of light running along the floor from the rim to his feet
    { t: T_ROAR, d: 0.6, pass: 'ground', tag: 'waves', fn: (g, lt, C) => {
      const K = plan(C), r1 = K.d + 4;
      g.wave({ x: K.rx, y: K.ry, lt, dur: 0.6, r0: 1, r1, w0: 1, cols: [P.light, P.gold, P.amber], kind: 'circle', glow: P.gold, glowA: 0.18 });
    } },
    { t: T_ROAR + 0.22, d: 0.7, pass: 'split', tag: 'sparks', fn: (g, lt, C) => g.parts({ x: C.hx, y: C.hy, lt, n: 14, seed: C.seed + 9, shape: 'px', radial: false, r: [0.4, 2.2], z: [0.3, 5], up: [0.5, 1.4], turb: 0.2, life: [0.5, 0.7], size: 1, cols: [P.green, P.light, P.gold], alpha: 0.7, split: true }) },
    // -- the return: a thin white streak over the ball dropping back out of the sky into his hands
    { t: 2.5, d: 0.3, pass: 'front', tag: 'energy', fn: (g, lt, C) => {
      const b = C.joint ? C.joint('ball', SP) : null; if (!b) return;
      const k = 1 - sat((lt - 0.24) / 0.06);
      g.taper({ x0: b.x, y0: b.y, z0: b.z + 0.4, x1: b.x, y1: b.y, z1: b.z + 3.2, w0: 2, w1: 1, cols: [P.core, P.sky], alpha: 0.6 * k });
    } },
  ],

  sounds: {
    // the hush: the arena noise falling away under one low warm tone
    'live.goat.hush': (s) => { s.noise(0.9, { type: 'bandpass', f0: 900, f1: 500, q: 0.6, gain: 0.08, attack: 0.005 }); s.osc('sine', 98, 98, 1.6, { gain: 0.06, attack: 0.4 }); s.osc('sine', 147, 147, 1.6, { gain: 0.03, attack: 0.5 }); return 1.6; },
    // one slow bounce on hardwood in an empty room
    'live.goat.bounce': (s) => { s.osc('sine', 150, 80, 0.1, { gain: 0.35, attack: 0.002 }); s.noise(0.02, { type: 'bandpass', f0: 900, q: 2, gain: 0.2, attack: 0.0005 }); s.osc('sine', 150, 80, 0.1, { gain: 0.06, attack: 0.002, at: 0.16 }); return 0.28; },
    // the release: the fingertips off the leather and one clear bell
    'live.goat.release': (s) => { s.noise(0.015, { type: 'bandpass', f0: 2600, q: 3, gain: 0.3, attack: 0.0005 }); s.bell(1175, 0.9, { gain: 0.045, index: 0.7, ratio: 2, at: 0.02 }); return 0.95; },
    // the ball in the air, far off: a long soft falling whistle of air
    'live.goat.air': (s) => { s.noise(0.3, { type: 'bandpass', f0: 1800, f1: 1100, q: 3, gain: 0.03, attack: 0.1 }); s.osc('sine', 880, 660, 0.3, { gain: 0.008, attack: 0.1 }); return 0.32; },
    // THE SWISH: a clean net, nothing else - then a warm low bell under it
    'live.goat.swish': (s) => { s.noise(0.24, { type: 'bandpass', f0: 4400, f1: 2400, q: 1.3, gain: 0.14, attack: 0.008 }); s.bell(587, 1.2, { gain: 0.04, index: 0.5, ratio: 2, at: 0.06 }); return 1.2; },
    // the crowd, late: a broad noise swell and a major chord of bells
    'live.goat.crowd': (s) => {
      s.noise(1.1, { type: 'bandpass', f0: 1100, q: 0.5, gain: 0.12, attack: 0.18 });
      s.bell(784, 0.8, { gain: 0.035, index: 0.7, ratio: 2, at: 0.1 }); s.bell(988, 0.8, { gain: 0.03, index: 0.7, ratio: 2, at: 0.16 }); s.bell(1175, 0.8, { gain: 0.03, index: 0.7, ratio: 2, at: 0.22 });
      return 1.2;
    },
    'live.goat.step': (s) => { s.osc('sine', 120, 70, 0.05, { gain: 0.08, attack: 0.002 }); s.noise(0.015, { type: 'bandpass', f0: 1800, q: 2, gain: 0.03, attack: 0.0005 }); return 0.06; },
    'live.goat.catch': (s) => { s.noise(0.02, { type: 'bandpass', f0: 1400, q: 2.2, gain: 0.3, attack: 0.0006 }); s.osc('sine', 160, 90, 0.05, { gain: 0.15, attack: 0.002 }); return 0.06; },
  },
};

// ---------------------------------------------------------------- MOON SHOT: the live ultimate overlay (live/ult.js)
// (q14) The calm again, in the night: the court turns toward space round the real player (the stage: a deep navy),
// still stars twinkle, a pale planet of light hangs low behind him, dust drifts up as if gravity eased. The release
// leaves a thin pale thread; the finish is HIS OWN, at the real rim, not on him: a pale disc of moonlight rises behind
// the rim, a flat ring opens at rim height, stars spill down through the net, and a ring of light runs back along
// the floor to the shooter. impactFrames: false (no flat frame, no radial lines).
export const ULT_KIT = (Q) => {
  const it = (t, d, pass, fn, tag) => ({ t, d, pass, fn, tag });
  const RP = { x: 0, y: 0, z: 0 };
  const rimOf = (C, b) => { const r = C?.subject ? C.subject('rim', RP) : null; return r ? { x: r.x, y: r.y, z: r.z ?? 10 } : { x: b.x, y: b.y, z: 10 }; };
  const ring = (t, d, o) => it(t, d, o.air ? 'split' : 'ground', (g, lt, C, b) => { const up = o.air && b.z > 1.2; if (o.air && !up) return; g.wave({ x: b.x, y: b.y, z: up ? b.z + 3.2 : 0, sq: up ? 0.86 : undefined, lt, dur: d, seed: b.seed + (o.sd || 0), split: up, ...o }); }, 'waves');
  const stars = (t, d, o) => it(t, d, 'split', (g, lt, C, b) => g.parts({ x: b.x, y: b.y, lt, split: true, shape: 'star', ...o, seed: b.seed + (o.sd || 0), z: Array.isArray(o.z) ? [o.z[0] + b.z, o.z[1] + b.z] : (o.z ?? 0) + b.z }), 'sparks');
  const glint = (t, d, o) => it(t, d, 'front', (g, lt, C, b) => g.glint({ x: b.x + (o.dx || 0), y: b.y + (o.dy || 0), z: b.z + (o.z ?? 3.6), lt, dur: d, r: o.r ?? 5, col: o.col, glow: o.glow }), 'light');
  // the moon over the rim: a pale disc of light rising behind it (light, not a face), with a cold rim of its own
  const moon = (t, d) => it(t, d, 'back', (g, lt, C, b) => {
    const R = rimOf(C, b), u = sat(lt / d), k = sat(lt / 0.2) * (1 - sat((u - 0.7) / 0.3)), z = R.z + 2 + 3.5 * EASE.out3(sat(lt / 0.6));
    g.glow(R.x, R.y - 1.2, z, 26, Q.sky, 0.3 * k, 1, 3);
    for (let j = -5; j <= 5; j++) {
      const w = Math.sqrt(Math.max(0, 25 - j * j)) / 5 * 2.2, zz = z + j * 0.42;
      g.lineW(R.x - w, R.y - 1.2, zz, R.x + w, R.y - 1.2, zz, j < -2 ? Q.white : j > 2 ? Q.sky : Q.core, 1, (j > 2 ? 0.45 : 0.6) * k);
    }
  }, 'light');
  return {
    stage: { dark: 0.64, pool: 34, rim: 0.8, rimCol: Q.light, floor: 0.3, floorCol: Q.blue },
    trail: { col: Q.sky, tint: 0.6, life: 0.32, alpha: 0.45, step: 2.2 },
    tail: 3, linger: 1.1, impactFrames: false,
    fx: [
      // stars: still pixels that twinkle all round him
      { t: 0, pass: 'split', tag: 'sparks', fn: (g, lt, C) => { if (C.env > 0.03) g.parts({ x: C.hx, y: C.hy, lt, n: 26, seed: C.seed + 11, loop: 2, shape: 'star', radial: false, r: [3, 12], z: [0.5, 9], up: [0.05, 0.2], life: [1.4, 2.4], size: 1, cols: [Q.core, Q.white, Q.sky], alpha: 0.8 * C.env, split: true }); } },
      // the planet: a soft pale disc of light low behind him
      { t: 0, pass: 'ground', tag: 'light', fn: (g, lt, C) => { if (C.env > 0.03) { g.pool({ x: C.hx - 4, y: C.hy - 6, r: 4.5, col: Q.sky, alpha: 0.22 * C.env, dither: true }); g.pool({ x: C.hx - 4.6, y: C.hy - 6.4, r: 3.2, col: Q.white, alpha: 0.14 * C.env, dither: true }); } } },
      // dust drifting up off the floor, slow, like low gravity
      { t: 0, pass: 'split', tag: 'dust', fn: (g, lt, C) => { if (C.env > 0.03) g.parts({ x: C.hx, y: C.hy, z: [0, 0.4], lt, n: 8, seed: C.seed + 17, loop: 1.6, shape: 'dot', radial: false, r: [0.6, 2.4], up: [0.6, 1.3], life: [1.2, 1.6], size: 1, cols: [Q.sky, Q.white], alpha: 0.6 * C.env, split: true }); } },
    ],
    start: () => [
      ring(0, 0.6, { kind: 'circle', r0: 0.5, r1: 5, w0: 1, cols: [Q.core, Q.sky, Q.blue], glow: Q.sky }),
      stars(0, 1.2, { n: 14, z: [0.2, 2], radial: false, r: [0.6, 2.6], up: [0.6, 1.4], life: [0.9, 1.2], size: 1, cols: [Q.white, Q.sky, Q.light] }),
      glint(0.02, 0.3, { col: Q.core, glow: Q.sky, r: 6 }),
    ],
    step: () => [glint(0, 0.3, { col: Q.core, glow: Q.sky, r: 4 }), stars(0, 0.5, { n: 4, z: 2, speed: [1, 3], up: [2, 4], grav: 2, life: [0.3, 0.5], size: 1, cols: [Q.core, Q.sky], sd: 3 })],
    // the release: a thin pale thread up from the hand and a small ring in the air
    hit: () => [
      it(0, 0.4, 'front', (g, lt, C, b) => { const k = 1 - sat(lt / 0.4), L = 2 + 7 * EASE.out3(sat(lt / 0.25)); g.taper({ x0: b.x, y0: b.y, z0: b.z + 8, x1: b.x, y1: b.y, z1: b.z + 8 + L, w0: 1, w1: 2, cols: [Q.sky, Q.white, Q.core], alpha: 0.7 * k }); }, 'energy'),
      ring(0, 0.34, { air: true, kind: 'circle', r0: 0.3, r1: 2.6, w0: 1, cols: [Q.core, Q.sky] }),
      glint(0, 0.24, { col: Q.core, glow: Q.light, r: 6 }),
    ],
    // THE FINISH, at the rim: the moon rising behind it, a flat ring at rim height, stars spilling down through the
    // net, and the light running back along the floor to him
    finish: () => [
      moon(0, 1.6),
      it(0, 0.6, 'split', (g, lt, C, b) => { const R = rimOf(C, b); g.wave({ x: R.x, y: R.y, z: R.z, sq: 0.5, lt, dur: 0.6, r0: 0.75, r1: 4.6, w0: 2, cols: [Q.core, Q.sky, Q.blue], split: true, glow: Q.sky, glowA: 0.3 }); }, 'waves'),
      it(0, 1.1, 'split', (g, lt, C, b) => { const R = rimOf(C, b); g.parts({ x: R.x, y: R.y, z: R.z - 0.3, lt, n: 16, seed: b.seed + 5, shape: 'star', radial: false, r: [0, 0.6], up: [-2.6, -0.8], grav: 2, life: [0.6, 1.0], size: 1, cols: [Q.core, Q.white, Q.sky, Q.light], alpha: 0.85, split: true }); }, 'sparks'),
      it(0, 0.4, 'front', (g, lt, C, b) => { const R = rimOf(C, b); g.glint({ x: R.x, y: R.y, z: R.z, lt, dur: 0.38, r: 7, col: Q.core, glow: Q.sky }); }, 'light'),
      it(0.12, 0.7, 'ground', (g, lt, C, b) => { const R = rimOf(C, b), d = Math.hypot(R.x - b.x, R.y - b.y); g.wave({ x: R.x, y: R.y, lt, dur: 0.7, r0: 1, r1: d + 3, w0: 1, cols: [Q.white, Q.sky, Q.blue], kind: 'circle', glow: Q.sky, glowA: 0.16 }); }, 'waves'),
      // ...and on HIM, where the camera is: the moonlight settling (a pale pool, still stars drifting down round him)
      it(0.15, 1.5, 'ground', (g, lt, C, b) => { const k = sat(lt / 0.3) * (1 - sat((lt - 1.0) / 0.5)); g.pool({ x: b.x, y: b.y, r: 2.6, col: Q.sky, alpha: 0.26 * k, dither: true }); g.pool({ x: b.x, y: b.y, r: 1.2, col: Q.white, alpha: 0.18 * k, dither: true }); }, 'light'),
      it(0.15, 1.4, 'split', (g, lt, C, b) => g.parts({ x: b.x, y: b.y, lt, n: 14, seed: b.seed + 8, shape: 'star', radial: false, r: [0.5, 2.6], z: [5, 10], up: [-1.6, -0.7], grav: 0, turb: 0.1, life: [0.9, 1.2], size: 1, cols: [Q.core, Q.white, Q.sky], alpha: 0.8, split: true }), 'sparks'),
      it(0, 1.6, 'ground', (g, lt, C, b) => { const R = rimOf(C, b); g.pool({ x: R.x, y: R.y, r: 0.5 + 2.4 * sat(lt / 0.3), col: Q.sky, alpha: 0.3 * (1 - sat((lt - 0.7) / 0.9)), dither: true }); }, 'waves'),
    ],
    dash: () => [it(0, 0.32, 'ground', (g, lt, C, b) => g.floorLine({ x0: b.x, y0: b.y, x1: b.x1, y1: b.y1, u: 1, alpha: 1 - sat(lt / 0.32), col: Q.sky, w: 1, glow: Q.sky }), 'waves')],
  };
};
