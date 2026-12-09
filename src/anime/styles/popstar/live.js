// POPSTAR's Awakening, "LONG-AWAITED PERFORMANCE", with the real player (live/index.js plays it on the athlete himself),
// and his live ultimate kit (BEAM; registered from fx.js).
// (q14) The idea: THE SHOW STARTS, on one timeline. Six beats at the one tempo (beat.js: 120 BPM, 0.5 s a beat) and
// every cut, step, light and sound lands on that grid. No bass drop, no car (that is Luh): a stage - spotlights with
// VOLUME, a real guitar prop (a body with thickness and a shadow on the boards), turquoise waveforms, an acrobatic jump.
//
//   beat 1  ESTABLISHMENT 0 - 0.5   wide on him and the defender: the house lights go down, ONE spotlight cone drops on
//                                   him (a column of light with volume and a pool on the boards); head down
//   beat 2  ANTICIPATION 0.5 - 1.0  the stomp on the beat - a hard cut closer; two side spotlights snap on, one per half
//                                   beat; the floor tiles light in a chase; the guitar swings round into his hands
//   beat 3  ESCALATION   1.0 - 1.5  a cut low and off-centre: he strums on every half beat, turquoise waveforms run off
//                                   the guitar's body; the tiles step out a ring a beat
//   beat 4               1.5 - 2.0  the riff: lean back, knee up, waveforms along the floor in four directions; the
//                                   drum fill; he jumps at 1.6 and turns a full spin in the air
//   beat 5  CLIMAX       2.0        he lands ON the beat in a wide stance and hits the chord: every spotlight swings onto
//                                   him at once, every tile in the floor lights outward, a turquoise ring of sound that
//                                   wobbles like a waveform runs out over the court, a hard cut wide, a kick down
//   beat 6  AFTERMATH /  2.5 - 3.0  the guitar held high over his head, glitter falls in the lights, the lights fade,
//          RETURN                   camera home by the bar's end
// All music is original synthesis on the grid (marked as music in fx.js, the effects bus keeps the rest). No figures,
// no faces, no crowd drawn: light, tiles, waves, a prop. Reference: request 13 s.17, docs/research/bbz-styles4-popstar.md.
import { TAU, sat, lerp, EASE } from '../../live/kit.js';
import { BEAT } from './beat.js';

const P = { core: '#ffffff', pink: '#ff4fb4', magenta: '#c0247e', cyan: '#4fe0ff', turq: '#35f0d0', teal: '#139e8c', violet: '#7a4cff', deep: '#2a1250', white: '#fbf6ff', gold: '#ffd35a', pale: '#fff0fb', wood: '#c0622d', woodD: '#7a3516', dark: '#3a1d0f', bright: '#ff4fb4' };
const B = (n) => n * BEAT;                         // the start of beat n (0-based)
const T_SPOT = B(0), T_STOMP = B(1), T_STRUM = B(2), T_RIFF = B(3), T_UP = B(3) + 0.1, T_CHORD = B(4), T_HIGH = B(5), T_END = B(6);
const HOLD = 'hold';
const GSQ = 0.62;
const J0 = {}, J1 = {}, J2 = {};
const jt = (C, name, out, z = 4) => (C.joint ? C.joint(name, out) : ((out.x = C.hx), (out.y = C.hy), (out.z = z), out));

// ---------------------------------------------------------------- the spotlight: a column of light with volume
// from (sx, sy, top) down to a pool at (x, y) on the boards; drawn as scan lines (pixel volume), brighter at the
// floor, with lit edges
export function cone(g, sx, sy, top, x, y, r0, r1, col, a, edge = col) {
  if (a <= 0.02) return;
  const c = g.c, X0 = g.X(sx), Y0 = g.Y(sy, top), X1 = g.X(x), Y1 = g.Y(y, 0), h = Y1 - Y0; if (!(h > 2)) return;
  const w0 = r0 * g.PPF, w1 = r1 * g.PPF;
  c.fillStyle = col;
  for (let py = 0; py <= h; py += 2) {
    const u = py / h, w = w0 + (w1 - w0) * u, cx = X0 + (X1 - X0) * u, yy = Math.round(Y0 + py);
    c.globalAlpha = Math.min(1, a * (0.18 + 0.4 * u)); c.fillRect(Math.round(cx - w), yy, Math.max(1, Math.round(2 * w)), 1);
  }
  c.fillStyle = edge;
  for (let py = 0; py <= h; py++) {
    const u = py / h, w = w0 + (w1 - w0) * u, cx = X0 + (X1 - X0) * u, yy = Math.round(Y0 + py);
    c.globalAlpha = Math.min(1, a * (0.35 + 0.45 * u)); c.fillRect(Math.round(cx - w), yy, 1, 1); c.fillRect(Math.round(cx + w), yy, 1, 1);
  }
  c.globalAlpha = 1;
  g.pool({ x, y, r: r1 * 1.05, col, alpha: 0.45 * a, dither: true });
}

// ---------------------------------------------------------------- the guitar: a real prop between his two hands
// The body at the strong hand (the strings), the neck through the off hand and past it. Volume: the body is two
// plates (the side in dark wood one pixel under the face), a pink guard, a dark sound hole; the neck has a headstock.
// A shadow of it on the boards. k: 0..1 shown; strum: 0..1 the strings lit.
export function guitar(g, C, k, strum = 0, who = null) {
  if (k <= 0.02) return;
  const hs = who ? g.jointAt(who, 'hand', 1) : jt(C, 'handS', J0, 3);
  const hw = who ? g.jointAt(who, 'hand', -1) : jt(C, 'handW', J1, 4);
  if (!hs || !hw) return;
  const m = (C && C.m) || 1;
  // the body sits a little below and behind the strumming hand; the neck runs to the off hand and 0.5 ft past it
  const bx = hs.x - 0.05 * m, by = hs.y, bz = hs.z - 0.25;
  let dx = hw.x - bx, dy = hw.y - by, dz = hw.z - bz; const L = Math.hypot(dx, dy * 0.5, dz) || 1; dx /= L; dy /= L; dz /= L;
  const nx = hw.x + dx * 0.55, ny = hw.y + dy * 0.55, nz = hw.z + dz * 0.55;
  // the shadow on the boards
  g.pool({ x: bx, y: by, r: 0.75, col: '#000000', alpha: 0.28 * k, dither: true });
  g.lineW(bx, by, 0.02, nx, ny, 0.02, '#000000', 2, 0.22 * k);
  // the neck (dark, two pixels) and the headstock
  g.lineW(bx, by, bz + 0.2, nx, ny, nz, P.dark, 2, k);
  g.lineW(nx, ny, nz, nx + dx * 0.3, ny + dy * 0.3, nz + dz * 0.3 + 0.1, P.woodD, 3, k);
  // the body (filled): two bouts, the side in dark wood a little under the face (its thickness), a pink guard, a hole
  const ux = bx + dx * 0.5, uy = by + dy * 0.5, uz = bz + dz * 0.5;
  g.pool({ x: bx, y: by, z: bz - 0.16, r: 0.6, sq: 0.9, col: P.woodD, alpha: k });
  g.pool({ x: ux, y: uy, z: uz - 0.16, r: 0.45, sq: 0.9, col: P.woodD, alpha: k });
  g.pool({ x: bx, y: by, z: bz, r: 0.58, sq: 0.9, col: P.wood, alpha: k });
  g.pool({ x: ux, y: uy, z: uz, r: 0.43, sq: 0.9, col: P.wood, alpha: k });
  g.pool({ x: bx - dx * 0.1 + 0.18 * m, y: by, z: bz - 0.18, r: 0.2, sq: 0.9, col: P.pink, alpha: k });
  g.pool({ x: bx + dx * 0.25, y: by, z: bz + dz * 0.25, r: 0.14, sq: 0.9, col: P.dark, alpha: k });
  // a highlight on the upper rim of the body (the stage light catching it)
  g.lineW(bx - 0.4, by, bz + 0.42, bx + 0.25, by, bz + 0.5, P.pale, 1, 0.6 * k);
  if (strum > 0.05) g.lineW(bx, by, bz + 0.05, nx, ny, nz - 0.02, P.turq, 1, k * strum);
  return { x: bx, y: by, z: bz };
}

// a ring of sound that wobbles like a waveform: radius r (ft) on the boards, amp (ft) of the wobble, cyc wobbles
function waveRing(g, x, y, r, amp, cyc, ph, col, a, w = 1, z = 0.04) {
  if (a <= 0.02 || r <= 0.05) return;
  const n = Math.max(24, Math.min(72, Math.round(r * 6)));
  let px = 0, py = 0;
  for (let i = 0; i <= n; i++) {
    const t = (i / n) * TAU, rr = r + amp * Math.sin(t * cyc + ph), qx = x + Math.cos(t) * rr, qy = y + Math.sin(t) * rr * GSQ;
    if (i) g.lineW(px, py, z, qx, qy, z, col, w, a);
    px = qx; py = qy;
  }
}
// the floor tiles: a square grid round (x, y), each lit by f(i, j, d) -> 0..1
function tiles(g, x, y, R, f, cols) {
  const s = 1.25;
  for (let i = -Math.ceil(R / s); i <= Math.ceil(R / s); i++) for (let j = -Math.ceil(R / s); j <= Math.ceil(R / s); j++) {
    const d = Math.hypot(i, j) * s; if (d > R || d < 1) continue;
    const k = f(i, j, d); if (k <= 0.04) continue;
    g.poly({ x: x + i * s, y: y + j * s * GSQ * 1.25, z: 0.02, r: 0.5, sq: GSQ, n: 4, rot: TAU / 8, col: cols[(i * 7 + j * 3 + 99) % cols.length], alpha: k });
  }
}
// the beat pulse: 1 on the beat, decaying over the beat
const pulse = (t, k = 4) => Math.exp(-k * ((t / BEAT) % 1));

export default {
  id: 'popstar', name: 'popstar.longAwaitedPerformance', dur: T_END, tail: 2.6, pal: P,
  title: { t: T_CHORD + 0.05, d: 0.85, text: 'LONG-AWAITED PERFORMANCE', scale: 2, y: 0.8, pal: [P.white, P.pink], bar: P.deep },

  // ---------------------------------------------------------------- the body: head down; the stomp; strum; the riff; the jump; the chord; guitar high
  body: {
    face: [[0, 0.15], [T_STOMP, 0.3, 'snap'], [T_STRUM, 0.05, 'io'], [T_RIFF, 0.35, 'io'], [T_CHORD, 0, 'snap'], [T_END, 0.1, 'io']],
    spin: [[0, 0], [T_UP + 0.02, 0], [T_CHORD - 0.06, -TAU, 'io'], [T_END, -TAU]],
    lift: [[0, 0], [T_UP, 0], [T_UP + 0.16, 1.5, 'out3'], [T_CHORD - 0.01, 0, 'in'], [T_END, 0]],
    crouch: [[0, 0.45], [T_STOMP - 0.05, 0.35], [T_STOMP, 0.55, 'snap'], [T_STOMP + 0.2, 0.3, 'out3'], [T_STRUM, 0.3], [T_RIFF, 0.25, 'io'], [T_UP - 0.04, 0.6, 'in'], [T_UP + 0.04, 0.05, 'snap'], [T_CHORD - 0.02, 0.1], [T_CHORD, 0.7, 'snap'], [T_CHORD + 0.3, 0.45, 'out3'], [T_HIGH, 0.2, 'io'], [T_END, 0.2]],
    drop: [[0, 0], [T_CHORD, 0.14, 'snap'], [T_HIGH, 0, 'out3']],
    // the riff: lean back, knee up (the strong foot lifted)
    lf: [[0, 0.3], [T_STOMP, 0.15, 'snap'], [T_STRUM, 0.05, 'io'], [T_RIFF, -0.3, 'io'], [T_UP, -0.2], [T_CHORD, 0.15, 'snap'], [T_HIGH, -0.15, 'io'], [T_END, 0, 'io']],
    twist: [[0, 0], [T_STOMP + 0.4, 0.3, 'io'], [T_STRUM, 0.2], [T_STRUM + 0.25, 0.32], [T_RIFF, 0.15], [T_CHORD, -0.2, 'snap'], [T_END, 0, 'io']],
    nod: [[0, 0.55], [T_STOMP, 0.3, 'snap'], [T_STRUM, 0.2, 'io'], [T_STRUM + 0.25, 0.35, 'snap'], [T_RIFF, -0.25, 'io'], [T_CHORD, 0.35, 'snap'], [T_HIGH, -0.35, 'io'], [T_END, 0, 'io']],
    wide: [[0, 0.25], [T_STOMP, 0.6, 'snap'], [T_STRUM, 0.45, 'io'], [T_UP, 0.2], [T_CHORD, 0.95, 'snap'], [T_HIGH, 0.6, 'out3'], [T_END, 0.45]],
    jit: [[0, 0], [T_CHORD - 0.01, 0], [T_CHORD, 0.05, HOLD], [T_CHORD + 0.12, 0.015], [T_HIGH, 0], [T_END, 0]],
    // the strong hand: at his side; swings the guitar round; strums on every half beat; high on the chord; guitar overhead
    hS: [[0, [0.2, 0.35, -1.6]], [T_STOMP + 0.2, [0.1, 0.5, -1.4], 'io'], [T_STOMP + 0.4, [0.55, 0.3, -0.7], 'out3'], [T_STRUM, [0.55, 0.35, -0.5], 'io'],
      [T_STRUM + 0.1, [0.6, 0.3, -1.0], 'snap'], [T_STRUM + 0.25, [0.55, 0.35, -0.5], 'io'], [T_STRUM + 0.35, [0.6, 0.3, -1.0], 'snap'], [T_RIFF, [0.55, 0.35, -0.5], 'io'],
      [T_RIFF + 0.06, [0.6, 0.3, -0.95], 'snap'], [T_UP, [0.5, 0.35, -0.6], 'io'], [T_CHORD - 0.04, [0.5, 0.5, -0.2], 'io'], [T_CHORD, [0.6, 0.3, -1.1], 'snap'],
      [T_HIGH - 0.08, [0.55, 0.35, -0.6], 'io'], [T_HIGH + 0.1, [0.25, 0.5, 1.95], 'out3'], [T_END - 0.08, [0.25, 0.5, 1.85]], [T_END, [0.4, 0.35, -0.8], 'io']],
    // the off hand: on the neck from the swing on; up with the guitar over his head on the last beat
    hW: [[0, [0.2, 0.35, -1.6]], [T_STOMP + 0.2, [0.3, 0.6, -1.2], 'io'], [T_STOMP + 0.4, [0.65, 0.95, 0.15], 'out3'], [T_UP, [0.65, 0.95, 0.3]], [T_CHORD, [0.7, 1.0, 0.35], 'snap'],
      [T_HIGH - 0.08, [0.65, 0.95, 0.2]], [T_HIGH + 0.1, [0.25, 0.95, 2.0], 'out3'], [T_END - 0.08, [0.25, 0.95, 1.9]], [T_END, [0.65, 0.95, 0.15], 'io']],
    pS: [[0, 1], [T_END, 1]], pW: [[0, 1], [T_END, 1]],
    fS: [[0, [0.05, 0.5, 0]], [T_STOMP, [0.2, 0.8, 0], 'snap'], [T_RIFF, [0.05, 0.7, 0.9], 'io'], [T_UP, [0.1, 0.6, 0.3]], [T_CHORD, [0.3, 1.05, 0], 'snap'], [T_END, [0.15, 0.85, 0], 'io']],
    fW: [[0, [-0.05, 0.5, 0]], [T_STOMP, [-0.15, 0.8, 0], 'snap'], [T_UP, [-0.1, 0.6, 0.2]], [T_CHORD, [-0.3, 1.05, 0], 'snap'], [T_END, [-0.15, 0.85, 0], 'io']],
    fSon: [[0, 0], [0.3, 1], [T_END - 0.2, 1], [T_END, 0]], fWon: [[0, 0], [0.3, 1], [T_END - 0.2, 1], [T_END, 0]],
  },

  // ---------------------------------------------------------------- the camera: one cut a beat; the cut wide on the chord
  lens: {
    follow: 0.65, followZ: 0.45,
    z: [[0, 1], [0.3, 0.86, 'crit'], [T_STOMP - 0.01, 0.88], [T_STOMP, 1.3, HOLD], [T_STRUM - 0.01, 1.36], [T_STRUM, 1.62, HOLD], [T_RIFF - 0.01, 1.66], [T_RIFF, 1.42, HOLD], [T_CHORD - 0.02, 1.52, 'io'], [T_CHORD, 0.96, HOLD], [T_HIGH - 0.01, 1.04, 'out3'], [T_HIGH, 1.22, HOLD], [T_END - 0.06, 1, 'io']],
    target: [[0, 'hero'], [0.3, 'pair:defender', 'crit'], [T_STOMP - 0.01, 'pair:defender'], [T_STOMP, 'hero', HOLD], [T_CHORD, 'hero'], [T_CHORD + 0.01, 'pair:defender', HOLD], [T_HIGH - 0.01, 'pair:defender'], [T_HIGH, 'hero', HOLD], [T_END - 0.06, 'hero']],
    ox: [[0, 0], [T_STOMP, -0.04, HOLD], [T_STRUM, 0.07, HOLD], [T_RIFF, -0.05, HOLD], [T_CHORD, 0, HOLD], [T_END, 0]],
    oy: [[0, 0], [T_STRUM, 0.05, HOLD], [T_RIFF, -0.02, HOLD], [T_UP + 0.15, -0.07, 'out3'], [T_CHORD, 0, HOLD], [T_END, 0]],
    roll: [[0, 0], [T_STOMP, -1.2, HOLD], [T_STRUM, 1.6, HOLD], [T_RIFF, -1.0, HOLD], [T_UP + 0.2, -2.4, 'io'], [T_CHORD, 0, HOLD], [T_HIGH, 0.8, HOLD], [T_END - 0.06, 0, 'io']],
    fz: [[0, 3.2], [T_STRUM, 2.6, HOLD], [T_RIFF, 3.4, HOLD], [T_UP + 0.16, 4.6, 'out3'], [T_CHORD, 3.0, HOLD], [T_HIGH, 4.2, HOLD], [T_END, 3.2, 'io']],
  },
  kick: [{ t: T_STOMP, amp: 2.2, dir: 'down', f: 12 }, { t: T_STRUM, amp: 1.2, dir: 'side', f: 14 }, { t: T_RIFF, amp: 1.2, dir: -Math.PI / 2, f: 14 }, { t: T_CHORD, amp: 8, dir: 'down', f: 9, damp: 0.5, roll: 1 }, { t: T_HIGH, amp: 1.6, dir: 'up', f: 12 }],
  shake: [{ t: T_STOMP, amp: 0.8, f: 16, d: 14 }, { t: T_CHORD + 0.01, amp: 2.4, f: 15, d: 9 }],

  // ---------------------------------------------------------------- light: the house goes dark; the show is the light
  stage: {
    col: '#0b0618',
    dark: [[0, 0], [0.14, 0.88, 'out3'], [T_CHORD - 0.01, 0.88], [T_CHORD, 0.55, HOLD], [T_HIGH, 0.7, 'io'], [T_END - 0.2, 0.45], [T_END - 0.02, 0, 'io']],
    pool: [[0, 60], [0.12, 20, 'snap'], [T_STOMP, 26, HOLD], [T_STRUM, 30, HOLD], [T_CHORD, 52, HOLD], [T_HIGH, 44], [T_END - 0.02, 80]],
    bars: [[0, 0], [0.2, 0.1, 'out5'], [T_END - 0.2, 0.1], [T_END - 0.02, 0, 'io']],
    wash: { col: '#d8fff6', a: [[0, 0], [T_CHORD - 0.001, 0], [T_CHORD, 0.22, HOLD], [T_CHORD + 0.05, 0, 'out']] },
    rimCol: P.turq, rim: [[0, 0], [0.1, 1, 'snap'], [T_CHORD, 1, HOLD], [T_END - 0.3, 0.5], [T_END - 0.02, 0]],
    floorCol: P.pink, floor: [[0, 0], [T_STOMP, 0.35, 'snap'], [T_CHORD - 0.01, 0.45], [T_CHORD, 0.9, 'snap'], [T_END - 0.4, 0.35], [T_END - 0.02, 0]],
    floorR: [[0, 1.5], [T_STOMP, 3, 'io'], [T_CHORD - 0.01, 3.5], [T_CHORD, 8, 'snap'], [T_END, 6]],
    vignCol: '#05020c', vign: [[0, 0], [0.2, 0.75], [T_END - 0.2, 0.75], [T_END - 0.02, 0]],
  },
  aura: {
    k: [[T_STOMP, 0], [T_STRUM, 0.45, 'in'], [T_CHORD, 1.1, 'snap'], [T_HIGH + 0.3, 0.7, 'out'], [T_END - 0.04, 0, 'io']],
    h: 16, amp: 1.3, speed: 2.0, side: 3, w: 2, alpha: 0.75, cols: [P.core, P.pale, P.pink, P.turq, P.violet, P.deep],
  },
  plant: { sfx: 'live.popstar.step', v: 0.5 },

  cues: [
    { t: 0, sfx: 'live.popstar.track', v: 1 },
    { t: T_SPOT, sfx: 'live.popstar.spot', v: 0.9 },
    { t: T_STOMP, sfx: 'live.popstar.stomp', v: 0.9 },
    { t: T_STOMP + 0.25, sfx: 'live.popstar.spot', v: 0.6, pitch: 1.12 },
    { t: T_STOMP + 0.2, sfx: 'live.popstar.swing', v: 0.6 },
    { t: T_UP, sfx: 'live.popstar.swing', v: 0.8, pitch: 0.8 },
    { t: T_CHORD, sfx: 'live.popstar.chord', v: 1 },
    { t: T_HIGH, sfx: 'live.popstar.crowd', v: 0.8 },
    // the jump's spin leaves two pale copies in the air
    { t: T_UP + 0.12, ghost: { col: P.turq, tint: 0.6, life: 0.35, alpha: 0.45, add: true } },
    { t: T_UP + 0.24, ghost: { col: P.pink, tint: 0.6, life: 0.35, alpha: 0.45, add: true } },
  ],

  fx: [
    // -- beat 1: THE spotlight from straight above him (on until the chord), its pool on the boards
    { t: T_SPOT, d: T_END, pass: 'back', tag: 'light', fn: (g, lt, C) => {
      const k = sat(lt / 0.06) * (lt < T_CHORD ? 1 : 0.6) * (1 - sat((lt - (T_END - 0.35)) / 0.3));
      cone(g, C.x, C.y - 0.2, 26, C.x, C.y, 0.35, 2.1, P.pale, 0.55 * k, P.core);
    } },
    // -- beat 2: two side spotlights snap on, one per half beat, slanting in from the dark at either side
    ...[0, 1].map((i) => ({ t: T_STOMP + i * BEAT / 2, d: T_END - T_STOMP - i * BEAT / 2, pass: 'back', tag: 'light', fn: (g, lt, C) => {
      const T = lt + T_STOMP + i * BEAT / 2, s = i ? 1 : -1;
      // at the chord they swing onto him (they had stood a step off to his side)
      const on = sat((T - T_CHORD + 0.06) / 0.06), off = (1 - on) * 1.6;
      const k = sat(lt / 0.04) * (1 - sat((T - (T_END - 0.35)) / 0.3)) * (0.75 + 0.25 * pulse(T));
      cone(g, C.x + s * 9, C.y - 1.5, 24, C.x + s * off, C.y + 0.2 * (1 - on), 0.3, 1.6, i ? P.turq : P.pink, 0.42 * k, P.pale);
    } })),
    // -- the chord: two more cones from behind swing in, then all of them pulse on the beat to the end
    ...[0, 1].map((i) => ({ t: T_CHORD - 0.08, d: T_END - T_CHORD + 0.08, pass: 'back', tag: 'light', fn: (g, lt, C) => {
      const T = lt + T_CHORD - 0.08, s = i ? 1 : -1, u = EASE.out3(sat(lt / 0.12)), k = sat(lt / 0.04) * (1 - sat((T - (T_END - 0.35)) / 0.3)) * (0.6 + 0.4 * pulse(T));
      cone(g, C.x + s * 5, C.y - 7, 26, C.x + s * lerp(4, 0.2, u), C.y - lerp(3, 0.2, u), 0.3, 1.5, i ? P.violet : P.cyan, 0.4 * k, P.pale);
    } })),
    // -- the floor tiles: a chase on beat 2, a ring a beat stepping out on beats 3-4, all of them outward on the chord
    { t: T_STOMP, d: T_END - T_STOMP - 0.1, pass: 'ground', tag: 'ground', fn: (g, lt, C) => {
      const T = lt + T_STOMP, pb = pulse(T, 5), end = 1 - sat((T - (T_END - 0.45)) / 0.35);
      if (T < T_STRUM) tiles(g, C.x, C.y, 5, (i, j) => ((i + j + Math.floor(T / (BEAT / 4))) % 4 === 0 ? 0.7 : 0), [P.pink, P.violet]);
      else if (T < T_CHORD) { const ring = 1.6 + Math.floor((T - T_STRUM) / (BEAT / 2)) * 1.1; tiles(g, C.x, C.y, 6.5, (i, j, d) => (Math.abs(d - ring) < 0.7 ? 0.8 * (0.5 + 0.5 * pb) : 0), [P.pink, P.turq, P.violet]); }
      else { const front = (T - T_CHORD) * 26; tiles(g, C.x, C.y, 11, (i, j, d) => (d < front ? (0.35 + 0.5 * pb) * (d > front - 3 ? 1.3 : 1) * end : 0), [P.pink, P.turq, P.violet, P.cyan]); }
    } },
    // -- the guitar between his hands from the swing on (it comes round from behind him on beat 2)
    { t: T_STOMP + 0.2, d: T_END - T_STOMP - 0.2, pass: 'front', tag: 'props', fn: (g, lt, C) => {
      const T = lt + T_STOMP + 0.2, k = sat(lt / 0.08) * (1 - sat((T - T_END + 0.1) / 0.1));
      const s = T > T_STRUM && T < T_CHORD + 0.3 ? Math.exp(-6 * ((T / (BEAT / 2)) % 1)) : 0;
      guitar(g, C, k, s);
    } },
    // -- beat 3: on every half-beat strum, turquoise waveforms run off the guitar's body both ways
    { t: T_STRUM, d: B(2) + 0.2, pass: 'front', tag: 'waves', fn: (g, lt, C) => {
      const T = lt + T_STRUM; if (T > T_CHORD + 0.2) return;
      const hs = jt(C, 'handS', J2, 3);
      for (let n = 0; n < 4; n++) {
        const u = (lt - n * BEAT / 2) / 0.4; if (u <= 0 || u >= 1) continue;
        for (const d of [1, -1]) {
          const off = (0.6 + 3.2 * EASE.out3(u)) * d;
          g.waveform({ x: hs.x + off, y: hs.y, z: hs.z - 0.2 + n * 0.15, len: g.PPF * (1.2 + 1.6 * u), amp: 3.2 * (1 - u) + 1, cyc: 2.5, ph: lt * 28 * d, ang: 0, w: 1, col: n % 2 ? P.turq : P.cyan, alpha: 0.95 * (1 - u) });
        }
      }
    } },
    // -- beat 4: the riff - waveforms run along the boards from his feet in four directions
    { t: T_RIFF, d: BEAT + 0.15, pass: 'ground', tag: 'waves', fn: (g, lt, C) => {
      const k = 1 - sat((lt - BEAT) / 0.15);
      for (let i = 0; i < 4; i++) {
        const a = i * TAU / 4 + TAU / 8, u = sat(lt / 0.45), r = 1 + 4.5 * u;
        g.waveform({ x: C.x + Math.cos(a) * r, y: C.y + Math.sin(a) * r * GSQ, z: 0.03, len: g.PPF * 2.6, amp: 2.5, cyc: 3, ph: lt * 30, ang: Math.atan2(Math.sin(a) * GSQ, Math.cos(a)), w: 1, col: i % 2 ? P.turq : P.pink, alpha: 0.9 * k });
      }
    } },
    // -- the jump: a turquoise streak round him on the spin, and his shadow on the boards
    { t: T_UP, d: T_CHORD - T_UP, pass: 'split', tag: 'sparks', fn: (g, lt, C) => {
      const u = lt / (T_CHORD - T_UP), z = C.hz + 3.2;
      g.curved({ x: C.hx, y: C.hy, z, r: 1.4, a0: -u * TAU * 1.0 - 0.6, span: 2.2, w: 2, sq: 0.45, col: P.turq, alpha: 0.85 * Math.sin(Math.PI * u) });
      g.curved({ x: C.hx, y: C.hy, z: z - 0.8, r: 1.2, a0: -u * TAU * 1.0 + 2.2, span: 1.6, w: 1, sq: 0.45, col: P.pink, alpha: 0.7 * Math.sin(Math.PI * u) });
    } },
    // -- THE CHORD (beat 5): a turquoise ring of sound that wobbles like a waveform runs out over the court, a pink one
    //    behind it, a second on the half beat; star sparks off the guitar
    { t: T_CHORD, d: 0.7, pass: 'ground', tag: 'waves', fn: (g, lt, C) => {
      for (let n = 0; n < 2; n++) {
        const u = (lt - n * BEAT / 2) / 0.6; if (u <= 0 || u >= 1) continue;
        const r = lerp(0.8, 13, EASE.out3(u)), a = 1 - u;
        waveRing(g, C.x, C.y, r, 0.35 * (1 - u) + 0.1, 9, lt * 18, n ? P.cyan : P.turq, 0.95 * a, 2);
        waveRing(g, C.x, C.y, r * 0.86, 0.25 * (1 - u), 7, -lt * 14, P.pink, 0.6 * a, 1);
      }
    } },
    { t: T_CHORD, d: 0.6, pass: 'split', tag: 'sparks', fn: (g, lt, C) => { const hs = jt(C, 'handS', J2, 3); g.parts({ x: hs.x, y: hs.y, z: hs.z, lt, n: 16, seed: C.seed + 1, shape: 'star', speed: [3, 7], up: [1.5, 4], grav: 5, drag: 1.5, life: [0.35, 0.55], size: 2, cols: [P.core, P.turq, P.pink, P.gold], split: true }); } },
    { t: T_CHORD, d: 0.4, pass: 'ground', tag: 'dust', fn: (g, lt, C) => g.dust({ x: C.x, y: C.y, lt, n: 12, seed: C.seed + 2, r0: [0.3, 0.8], r1: [2.5, 4], life: [0.3, 0.5], size: [2, 3], cols: ['#fff0fb', '#c0247e', '#2a1250'], alpha: 0.45, rise: 0.15, split: false }) },
    // -- beat 6: glitter falls through the lights
    { t: T_HIGH - 0.1, d: 1.1, pass: 'split', tag: 'sparks', fn: (g, lt, C) => g.parts({ x: C.x, y: C.y, z: [7, 11], lt, n: 30, seed: C.seed + 4, shape: 'card', r: [0.4, 5.5], speed: [0.4, 1.5], up: [-1, 0.3], grav: 3, drag: 2.4, life: [0.8, 1.1], size: 2, spin: 9, cols: [P.gold, P.pink, P.turq, P.white], split: true }) },
  ],

  sounds: {
    // the track, on one grid: a kick on every beat, a hat on every off-beat, a clap on 2 and 4, a bass on the beats,
    // the strummed chords from beat 3 (C - G - A minor - F, an original line), the riff on beat 4 (sixteenths), a tom
    // fill into the chord. The chord itself is its own recipe (live.popstar.chord) so it can sit on the hit.
    'live.popstar.track': (s) => {
      for (let i = 0; i < 6; i++) {
        const t = i * BEAT;
        if (i !== 4) s.osc('sine', 150, 48, 0.2, { gain: 0.42, at: t, attack: 0.002 });
        s.noise(0.03, { type: 'highpass', f0: 7500, gain: 0.05, at: t + BEAT / 2 });
        if (i % 2 === 1) s.noise(0.09, { type: 'bandpass', f0: 1500, q: 0.9, gain: 0.12, at: t, attack: 0.002 });
        if (i >= 1) s.osc('square', i % 2 ? 98 : 65.4, i % 2 ? 98 : 65.4, BEAT * 0.45, { gain: 0.045, lp: 420, at: t, attack: 0.01 });
      }
      const chords = [[262, 330, 392], [196, 247, 294]];
      for (let h = 0; h < 2; h++) {                                    // beat 3: two strums a beat, down-up
        const ch = chords[h], t0 = T_STRUM + h * BEAT / 2;
        ch.forEach((f, j) => s.osc('sawtooth', f, f, 0.3, { gain: 0.035, lp: 2400, at: t0 + j * 0.012, attack: 0.003 }));
      }
      const riff = [220, 262, 330, 392];                                // beat 4: the riff in sixteenths (A minor up)
      riff.forEach((f, j) => { s.osc('square', f, f, 0.1, { gain: 0.03, lp: 1800, at: T_RIFF + j * BEAT / 4, attack: 0.003 }); });
      [196, 165, 131].forEach((f, j) => s.osc('sine', f, f * 0.7, 0.12, { gain: 0.25, at: T_UP + 0.15 + j * 0.08, attack: 0.002 }));    // the tom fill
      return 6 * BEAT + 0.3;
    },
    // the spotlight: a heavy switch clunk and the lamp's hum
    'live.popstar.spot': (s) => { s.noise(0.03, { type: 'lowpass', f0: 900, gain: 0.32, attack: 0.001 }); s.noise(0.012, { type: 'highpass', f0: 3000, gain: 0.1, attack: 0.0005 }); s.osc('sine', 120, 120, 0.5, { gain: 0.03, attack: 0.05 }); return 0.55; },
    'live.popstar.stomp': (s) => { s.noise(0.05, { type: 'lowpass', f0: 500, gain: 0.4, attack: 0.001 }); s.noise(0.025, { type: 'bandpass', f0: 2200, q: 2, gain: 0.08, attack: 0.001 }); return 0.1; },
    'live.popstar.step': (s) => { s.noise(0.03, { type: 'bandpass', f0: 900, q: 1.5, gain: 0.06, attack: 0.002 }); s.noise(0.01, { type: 'highpass', f0: 4000, gain: 0.03 }); return 0.05; },
    'live.popstar.swing': (s) => { s.sweep(500, 2400, 0.22, { gain: 0.06, q: 2 }); s.noise(0.2, { type: 'bandpass', f0: 1200, f1: 2600, q: 1.5, gain: 0.04, attack: 0.05 }); return 0.25; },
    // the power chord on the landing: a crash cymbal, the open chord (a detuned stack), the kick - no sub drop
    'live.popstar.chord': (s) => {
      s.osc('sine', 150, 50, 0.25, { gain: 0.5, attack: 0.002 });
      s.noise(1.1, { type: 'highpass', f0: 5000, gain: 0.12, attack: 0.002 });
      s.noise(0.5, { type: 'bandpass', f0: 3200, q: 0.8, gain: 0.05, attack: 0.002 });
      for (const f of [131, 196, 262, 330]) { s.osc('sawtooth', f, f, 1.0, { gain: 0.04, lp: 2600, attack: 0.008 }); s.osc('sawtooth', f * 1.007, f * 1.007, 1.0, { gain: 0.03, lp: 2600, attack: 0.008 }); }
      return 1.15;
    },
    // the glitter: a bright swell (no voices) and a high bell
    'live.popstar.crowd': (s) => { s.noise(0.9, { type: 'bandpass', f0: 2400, q: 0.7, gain: 0.05, attack: 0.25 }); s.bell(2093, 0.5, { gain: 0.03, index: 0.8, ratio: 2, at: 0.1 }); return 0.95; },
  },
};

// ---------------------------------------------------------------- the ultimate overlay (BEAM)
// Riding with him while it lasts: one spotlight cone on him and the boards' tiles pulsing on the beat. The charge (one
// beat, the guitar raised): side spotlights swing in onto him and the guitar is up over his head between his hands.
// The beam (step / hit): turquoise waveform rings run out over the whole floor, the tiles light outward in sequence,
// crossing searchlights. The finish (an encore): glitter. No ring + shards + glint, no flat frame.
const it = (t, d, pass, fn, tag) => ({ t, d, pass, fn, tag });
const now = (C, lt) => (C.T ?? 0) + lt;
export function ultKit() {
  // the commit (the charge) and the resolve (the beam) both send 'hit': the beam is the resolved one (C.ok, per run)
  return {
    stage: { dark: 0.55, pool: 30, rim: 1, rimCol: P.turq, floor: 0.3, floorCol: P.pink },
    trail: { col: P.turq, tint: 0.6, life: 0.3, alpha: 0.4 },
    fx: [
      { t: 0, pass: 'back', tag: 'light', fn: (g, lt, C) => { if (C.env > 0.03) cone(g, C.hx, C.hy - 0.2, 24, C.hx, C.hy, 0.3, 1.7, P.pale, 0.45 * C.env, P.core); } },
      { t: 0, pass: 'ground', tag: 'ground', fn: (g, lt, C) => { if (C.env > 0.05) { const pb = pulse(now(C, lt), 5); tiles(g, C.hx, C.hy, 3.2, (i, j) => ((i + j) % 2 ? 0.55 * pb * C.env : 0.2 * C.env), [P.pink, P.turq, P.violet]); } } },
    ],
    start: () => { return [
      it(0, 0.6, 'back', (g, lt, C, b) => { const u = EASE.out3(sat(lt / 0.3)), k = 1 - sat((lt - 0.45) / 0.15); for (const s of [-1, 1]) cone(g, b.x + s * 8, b.y - 1.5, 22, b.x + s * lerp(5, 0.2, u), b.y, 0.3, 1.4, s > 0 ? P.turq : P.pink, 0.45 * k, P.pale); }, 'light'),
      it(0, 0.55, 'front', (g, lt, C, b) => guitar(g, C, sat(lt / 0.06) * (1 - sat((lt - 0.45) / 0.1)), 0.5 + 0.5 * Math.sin(lt * 40), C.who), 'props'),
    ]; },
    step: () => [],
    hit: (C) => (!C?.ok ? [] : [
      // the beam: two waveform rings and the tiles outward
      it(0, 0.75, 'ground', (g, lt, C, b) => { for (let n = 0; n < 2; n++) { const u = (lt - n * 0.12) / 0.6; if (u <= 0 || u >= 1) continue; const r = lerp(0.8, 15, EASE.out3(u)); waveRing(g, b.x, b.y, r, 0.4 * (1 - u) + 0.1, 10, lt * 20, n ? P.cyan : P.turq, 0.95 * (1 - u), 2); waveRing(g, b.x, b.y, r * 0.88, 0.25 * (1 - u), 7, -lt * 15, P.pink, 0.6 * (1 - u), 1); } }, 'waves'),
      it(0, 0.9, 'ground', (g, lt, C, b) => { const front = lt * 22, k = 1 - sat((lt - 0.6) / 0.3); tiles(g, b.x, b.y, 12, (i, j, d) => (d < front && d > front - 4 ? 0.8 * k : 0), [P.pink, P.turq, P.violet, P.cyan]); }, 'ground'),
      it(0, 0.8, 'back', (g, lt, C, b) => { const k = sat(lt / 0.05) * (1 - sat((lt - 0.5) / 0.3)); for (let i = 0; i < 2; i++) { const a = lt * 3 * (i ? 1 : -1); cone(g, b.x + (i ? 7 : -7), b.y - 5, 24, b.x + Math.sin(a) * 4, b.y + Math.cos(a) * 2, 0.3, 1.3, i ? P.violet : P.cyan, 0.4 * k, P.pale); } }, 'light'),
    ]),
    finish: () => [it(0, 1.0, 'split', (g, lt, C, b) => g.parts({ x: b.x, y: b.y, z: [6, 9], lt, n: 22, seed: b.seed + 4, shape: 'card', r: [0.4, 4], speed: [0.4, 1.4], up: [-1, 0.3], grav: 3, drag: 2.4, life: [0.7, 1.0], size: 2, spin: 9, cols: [P.gold, P.pink, P.turq, P.white], split: true }), 'sparks')],
    // a dash: the tiles light one after another along the path
    dash: () => [it(0, 0.5, 'ground', (g, lt, C, b) => { const L = Math.hypot(b.x1 - b.x, b.y1 - b.y); if (L < 0.3) return; const n = Math.ceil(L / 1.25); for (let i = 0; i <= n; i++) { const u = i / n, k = sat((lt * 3 - u) * 4) * (1 - sat((lt - 0.3 - u * 0.1) / 0.15)); if (k > 0.04) g.poly({ x: lerp(b.x, b.x1, u), y: lerp(b.y, b.y1, u), z: 0.02, r: 0.5, sq: GSQ, n: 4, rot: TAU / 8, col: i % 2 ? P.turq : P.pink, alpha: 0.8 * k }); } }, 'ground')],
  };
}
