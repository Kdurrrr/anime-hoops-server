// LAZY WORKER's Awakening, "EMPLOYEE OF THE MONTH", with the real player (live/index.js plays it on the athlete; registered
// by index.js, script id = the Style id, length = the room's hold, AWAKEN.hold), and his live ultimate kit (registered
// from fx.js). No portrait, no likeness, no drawn props: the comedy is in the real body and the timing.
// (q14) The idea: EFFORTLESS. The work light buzzes and flickers over him; he slouches with the ball on his hip and does
// as little as possible - a huge slow YAWN (one arm up, head back, a breath of steam), a slow LEAN back until he should
// fall, one lazy bounce of the ball, caught one-handed without looking - and then, without warning, THE LAZY 360: one
// full turn in a quarter of a second that lands EXACTLY in the same slouch, on the click of the time clock. The work
// light snaps fully on, the reflective bands on his body catch it, the steam he was giving off is whipped once round
// him and hangs. He scratches his head. Nothing explodes, nothing flashes the screen: no impact frame, no radial lines,
// no pressure wave, no mug, no award frame.
//
// Six phases (2.8 s = awakening.hold), a slow grid (the clock ticks every 0.25 s) that one beat breaks:
//   ESTABLISHMENT 0 - 0.5    wide and low on him and the defender ('pair:defender', z 0.8); the light flickers on,
//                            the hum, the clock ticking; the slouch, the ball on the weak hip
//   ANTICIPATION  0.5 - 1.3  THE YAWN: the strong arm up and over, head back, a breath of steam; the camera drifts in
//                            lazily (no cut, no snap)
//   ESCALATION    1.3 - 1.85 THE SLOW LEAN: back, back, further than he should; one lazy bounce off the weak hand (1.55),
//                            caught one-handed in the strong hand (1.72) without looking; the camera sinks to the ball
//   CLIMAX        1.85 - 2.13 THE LAZY 360 (0.28 s) back into the identical slouch, on the beat: the time-clock CLICK and
//                            bell (2.13), the work light fully on, the reflective bands on his chest and hips flare, the
//                            steam whipped round him in a helix; one short down kick, then stillness
//   AFTERMATH     2.13 - 2.5 the freeze, then the head scratch; the title
//   RETURN        2.5 - 2.8  the slouch again, the light back to a buzz, the camera home
import { sat, lerp, EASE, qa } from '../../live/kit.js';

const P = { core: '#ffffff', orange: '#f08a24', rust: '#a4511a', yellow: '#f2d23c', pale: '#fff6c8', gray: '#8d939a', slate: '#4a5058', cream: '#e9d8b4', steam: '#d8d4c8', white: '#f4f4ee', lamp: '#fff2b0' };
const HOLD = 'hold';
const T_YAWN = 0.55, T_TOP = 0.95, T_LEAN = 1.3, T_BOUNCE = 1.55, T_CATCH = 1.72, T_SPIN = 1.85, T_CLICK = 2.13, T_SCRATCH = 2.28, T_RET = 2.5, DUR = 2.8;
const TICKS = [0.1, 0.35, 0.6, 0.85, 1.1, 1.35, 1.6];     // the clock, a slow even beat (it stops for the spin)
const FLOOR = 0.4;
const TAU = Math.PI * 2;

const J0 = {}, J1 = {}, J2 = {};
const jt = (C, name, out, z = 3) => (C.joint ? C.joint(name, out) : ((out.x = C.hx), (out.y = C.hy), (out.z = z), out));
const hash = (n) => { const s = Math.sin(n * 127.1 + 311.7) * 43758.5453; return s - Math.floor(s); };
// the work light's flicker: a stepped buzz before the climax (on a 0.06 s grid), steady after it
const flick = (T) => (T >= T_CLICK ? 1 : T < 0.32 ? (hash(Math.floor(T / 0.05)) > 0.45 ? 0.9 : 0.15) : 0.72 + 0.28 * (hash(Math.floor(T / 0.06) + 9) > 0.12 ? 1 : -1.4));
// steam: three strands wound round him in a helix, turned by a; k fades it; rise lifts it
function helix(g, C, a, k, rise, seed) {
  if (k <= 0.02) return;
  const b = jt(C, 'base', J2, 0);
  for (let s = 0; s < 3; s++) {
    let px = 0, py = 0, pz = 0;
    for (let i = 0; i < 14; i++) {
      const an = a + i * 0.42 + s * (TAU / 3), r = 1.05 + 0.25 * Math.sin(i * 0.7 + seed), z = 0.4 + i * 0.36 + rise;
      const x = b.x + Math.cos(an) * r, y = b.y + Math.sin(an) * r * 0.5;
      if (i) g.lineW(px, py, pz, x, y, z, i % 3 ? P.white : P.core, i < 9 ? 2 : 1, k * (0.95 - i * 0.045) * (Math.sin(an) > 0 ? 1 : 0.55));
      px = x; py = y; pz = z;
    }
  }
}
// (review r3) the work light made visible: a shaft of light falling from the fixture high above onto him, a sparse
// ordered dither of lamp-yellow rows widening to the floor pool (the floor shows through), denser at its two edges;
// it buzzes with the same flicker and fills in at the click
const BAY = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5].map((v) => (v + 0.5) / 16);
function shaft(g, C, T, k) {
  if (k <= 0.02) return;
  const b = jt(C, 'base', J2, 0), c = g.c, on = T >= T_CLICK, R = on ? 3.4 : 2.8, TOP = 19;
  const X0 = g.X(b.x), Yb = Math.round(g.Y(b.y, 0)), Yt = Math.round(g.Y(b.y, TOP)), H = Math.max(1, Yb - Yt);
  c.fillStyle = P.lamp; c.globalAlpha = 0.8;
  for (let Y = Yt; Y <= Yb; Y++) {
    // (q14 signal) denser and wider (a cone you can see in grey), the edges a solid dither
    const u = (Y - Yt) / H, hw = Math.round((0.7 + (R - 0.7) * u) * g.PPF), den = k * (0.2 + 0.3 * u);
    for (let dx = -hw; dx <= hw; dx++) {
      const X = Math.round(X0) + dx, e = Math.abs(dx) / (hw || 1), d = den * (e > 0.86 ? 2.2 : 1);
      if (BAY[(Y & 3) * 4 + (X & 3)] < d) c.fillRect(X, Y, 1, 1);
    }
  }
  c.globalAlpha = 1;
  // (q14 signal) the fixture itself at the top of the shaft: a long tube light in a dark housing (volume: the housing's
  // lit top edge, the tube under it, a darker underside), the tube buzzing with the flicker
  const hw = Math.round(1.1 * g.PPF), xa = Math.round(X0) - hw, y0 = Yt - 3;
  c.fillStyle = '#1a1c20'; c.fillRect(xa - 1, y0 - 1, hw * 2 + 2, 5);
  c.fillStyle = P.slate; c.fillRect(xa, y0 - 1, hw * 2, 1);
  c.fillStyle = k > 0.6 ? P.core : P.lamp; c.globalAlpha = qa(Math.min(1, 0.35 + 0.65 * k)); c.fillRect(xa + 1, y0 + 2, hw * 2 - 2, 2);
  c.globalAlpha = 1;
}
// (review r3) the time clock on the floor round him, its face the rim of the work light's pool (inside it the additive
// light washes lines out): twelve ticks at 3.3 ft and one hand from his feet that steps on
// each tick of the clock (a twelfth a beat), sweeps a whole turn WITH him in the lazy 360 and stops dead on twelve at
// the click (white, thick), then the face fades
function clockFace(g, C, T) {
  const b = jt(C, 'base', J2, 0), on = T >= T_CLICK, k = sat((T - 0.12) / 0.2) * (1 - sat((T - T_RET) / 0.3));
  if (k <= 0.02) return;
  const R = 4.4, SQ = 0.62;
  // (q14 signal) the face's bezel: a dark rim with a pale inner edge, so the clock reads on the lit floor in grey
  g.ring({ x: b.x, y: b.y, r: R + 0.3, w: 4, col: '#16171a', alpha: 0.85 * k });
  g.ring({ x: b.x, y: b.y, r: R + 0.05, w: 1, col: on ? P.core : P.pale, alpha: 0.9 * k });
  for (let i = 0; i < 12; i++) {
    const a = -Math.PI / 2 + (i * TAU) / 12, L = i % 3 ? 0.45 : 0.9, ca = Math.cos(a), sa = Math.sin(a) * SQ;
    g.floorLine({ x0: b.x + ca * R, y0: b.y + sa * R, x1: b.x + ca * (R - L), y1: b.y + sa * (R - L), u: 1, col: on && i === 0 ? P.core : i % 3 ? P.yellow : P.pale, w: i % 3 ? 2 : 3, alpha: k * (on ? 1 : 0.85) });
  }
  let n = 0; for (const t of TICKS) if (T >= t) n++;
  let a = -Math.PI / 2 + (n * TAU) / 12;
  if (T >= T_SPIN && !on) a += EASE.io3(sat((T - T_SPIN) / (T_CLICK - T_SPIN))) * (TAU - (n * TAU) / 12);
  if (on) a = -Math.PI / 2;
  // (q14 signal) the hand: a dark iron bar with a lit edge (reads on the bright pool), a pale tip
  const L = 4.0, hx = b.x + Math.cos(a) * L, hy = b.y + Math.sin(a) * L * SQ;
  g.floorLine({ x0: b.x, y0: b.y + 0.08, x1: hx, y1: hy + 0.08, u: 1, col: '#0d0e10', w: on ? 7 : 6, alpha: 0.9 * k });
  g.floorLine({ x0: b.x, y0: b.y, x1: hx, y1: hy, u: 1, col: P.rust, w: on ? 4 : 3, alpha: k });
  g.floorLine({ x0: b.x, y0: b.y, x1: hx, y1: hy, u: 1, col: on ? P.core : P.yellow, w: 1, alpha: k });
  g.pool({ x: hx, y: hy, r: 0.22, col: on ? P.core : P.pale, alpha: k });
}
// the reflective bands of his work vest catching the light: across the chest and across the hips, joint-anchored
function bands(g, C, k) {
  if (k <= 0.02) return;
  const ch = jt(C, 'chest', J0, 4), bo = jt(C, 'body', J1, 3), w = 0.75;
  for (const [J, i] of [[ch, 0], [bo, 1]]) {
    g.lineW(J.x - w, J.y + 0.3, J.z, J.x + w, J.y + 0.3, J.z, k > 0.7 ? P.core : P.yellow, 2, k);
    g.lineW(J.x - w * 0.8, J.y + 0.3, J.z - 0.18 - i * 0.02, J.x + w * 0.8, J.y + 0.3, J.z - 0.18 - i * 0.02, P.yellow, 1, k * 0.7);
  }
}

export default {
  id: 'lazyworker', name: 'lazyworker.employeeOfTheMonth', dur: DUR, tail: 1.4, pal: P,
  title: { t: T_SCRATCH - 0.12, d: 0.62, text: 'EMPLOYEE OF THE MONTH', scale: 2, y: 0.8, pal: [P.yellow, P.orange], bar: P.slate },

  // ---------------------------------------------------------------- the body: the slouch, the yawn, the lean, the 360
  body: {
    face: [[0, 0.35], [T_YAWN, 0.25, 'io'], [T_TOP, 0.1, 'io'], [T_LEAN, 0.3, 'io'], [T_SPIN, 0.35], [T_CLICK, 0.35], [DUR, 0.35]],
    // THE LAZY 360: one full turn, slow out of the slouch, fast through the back, settling exactly where it began
    spin: [[0, 0], [T_SPIN, 0], [T_CLICK, TAU, 'io3'], [DUR, TAU]],
    crouch: [[0, 0.12], [T_YAWN, 0.1], [T_TOP, -0.05, 'io'], [T_LEAN, 0.08, 'io'], [1.75, 0.18, 'io'], [T_SPIN, 0.16], [2.0, 0.06, 'io'], [T_CLICK, 0.12, 'snap'], [DUR, 0.12]],
    // the slouch leans back; the lean goes further than balance allows; the spin straightens him for a moment
    lf: [[0, -0.12], [T_YAWN, -0.15], [T_TOP, -0.3, 'io'], [T_LEAN, -0.15, 'io'], [1.75, -0.48, 'io'], [T_SPIN, -0.45], [2.0, -0.05, 'io'], [T_CLICK, -0.12, 'snap'], [DUR, -0.12]],
    lr: [[0, 0.1], [T_TOP, 0.18, 'io'], [T_LEAN, 0.05, 'io'], [1.75, 0.12, 'io'], [T_SPIN, 0.1], [2.0, 0, 'io'], [T_CLICK, 0.1, 'snap'], [DUR, 0.1]],
    hip: [[0, 0.15], [T_TOP, 0.05, 'io'], [T_LEAN, 0.2, 'io'], [T_CLICK, 0.15, 'snap'], [DUR, 0.15]], hipLag: 0.12,
    // head down (bored), back for the yawn, down again; up for the scratch
    nod: [[0, 0.2], [T_YAWN, 0.15, 'io'], [T_TOP, -0.4, 'io'], [1.15, -0.35], [T_LEAN, 0.05, 'io'], [1.75, -0.1, 'io'], [T_SPIN, 0], [T_CLICK, 0.2, 'snap'], [T_SCRATCH, 0.3, 'io'], [T_RET, 0.25], [DUR, 0.2, 'io']],
    twist: [[0, 0.1], [T_TOP, -0.15, 'io'], [T_LEAN, 0.05, 'io'], [T_CLICK, 0.1, 'snap'], [DUR, 0.1]],
    wide: [[0, 0.3], [T_LEAN, 0.3], [1.75, 0.45, 'io'], [T_SPIN, 0.4], [T_CLICK, 0.3, 'snap'], [DUR, 0.3]],
    jit: [[0, 0], [DUR, 0]],
    slide: [[0, [0, 0]], [T_LEAN, [0, 0]], [1.78, [-0.7, 0], 'io'], [T_SPIN, [-0.7, 0]], [T_CLICK, [0, 0], 'io'], [DUR, [0, 0]]],
    // the ball: on the weak hip, one lazy bounce, caught in the strong hand and kept there
    ball: [[0, [0.25, 0.8, 2.9, 1]], [1.42, [0.3, 0.8, 2.85, 1], 'io'], [T_BOUNCE, [0.6, 0.35, FLOOR, 0], 'in'], [T_CATCH, [0.35, 0.75, 2.75, 1], 'out'], [T_SPIN, [0.3, 0.8, 2.85, 1], 'io'], [DUR, [0.3, 0.8, 2.85, 1]]],
    ballOn: [[0, 1]],
    ballSide: [[0, -1], [1.62, -1], [1.64, 1, 'snap'], [DUR, 1]],
    ballRot: [[0, 0], [1.42, 0], [T_CATCH, 2.5, 'out'], [DUR, 2.5]],
    // the strong arm: hanging; the yawn - up and over, slow; down; it takes the bounce without looking; scratch? no:
    // it keeps the ball. The weak arm holds the ball on the hip, lets it go, then scratches the head.
    hS: [[0, [0.05, 0.45, -1.95]], [T_YAWN, [0.1, 0.45, -1.9], 'io'], [0.8, [0.0, 0.55, 1.6], 'io'], [T_TOP, [-0.25, 0.35, 2.4], 'out'], [1.15, [-0.3, 0.3, 2.3], 'io'],
      [T_LEAN, [0.1, 0.5, -1.7], 'io'], [1.62, [0.2, 0.55, -2.1], 'io'], [T_CATCH, [0.35, 0.75, -2.05], 'out'], [T_SPIN, [0.3, 0.8, -1.95], 'io'], [DUR, [0.3, 0.8, -1.95]]],
    hW: [[0, [0.2, 0.75, -1.95]], [1.42, [0.25, 0.75, -1.95], 'io'], [1.5, [0.45, 0.4, -2.2], 'io'], [1.62, [0.3, 0.6, -1.9], 'out'],
      [T_SPIN, [0.1, 0.6, -1.9], 'io'], [T_CLICK, [0.1, 0.6, -1.9]], [T_SCRATCH, [0.0, 0.3, 1.3], 'io'], [2.32, [0.05, 0.25, 1.35]], [2.36, [-0.05, 0.3, 1.3]], [2.4, [0.05, 0.25, 1.38]], [2.44, [-0.05, 0.3, 1.3]],
      [2.68, [0.15, 0.6, -1.9], 'io'], [DUR, [0.15, 0.6, -1.95]]],
    pS: [[0, 0], [T_CATCH - 0.05, 0], [T_CATCH, 1, 'snap'], [DUR, 1]], pW: [[0, 1], [1.5, 0, 'io'], [T_SCRATCH, 0], [DUR, 0]],
    // the feet barely move: one lazy shuffle into the lean, the pivot under the spin, flat again
    fS: [[0, [0.1, 0.45, 0]], [1.4, [0.1, 0.45, 0]], [1.48, [0.3, 0.5, 0.18], 'io'], [1.58, [0.35, 0.5, 0], 'snap'], [DUR, [0.35, 0.5, 0]]],
    fW: [[0, [-0.15, 0.45, 0]], [DUR, [-0.15, 0.45, 0]]],
    fSon: [[0, 0], [0.12, 1], [2.72, 1], [DUR, 0]], fWon: [[0, 0], [0.12, 1], [2.72, 1], [DUR, 0]],
  },

  // ---------------------------------------------------------------- the camera: lazy - it drifts, sinks, and only once moves
  lens: {
    follow: 0.85, followZ: 0.3,
    z: [[0, 1], [0.32, 0.8, 'crit'], [T_YAWN, 0.84], [T_LEAN, 1.18, 'io'], [T_SPIN, 1.3, 'io'], [T_CLICK, 1.3], [T_CLICK + 0.02, 1.42, 'snap'], [T_RET, 1.42], [2.74, 1, 'io'], [DUR, 1]],
    target: [[0, 'hero'], [0.32, 'pair:defender', 'crit'], [T_YAWN, 'pair:defender'], [0.95, 'hero', 'io'], [DUR - 0.06, 'hero']],
    ox: [[0, 0], [T_YAWN, 0], [T_LEAN, 0.06, 'io'], [T_SPIN, 0.02, 'io'], [T_CLICK, 0], [DUR, 0]],
    oy: [[0, 0], [DUR, 0]], roll: [[0, 0], [DUR, 0]],
    fz: [[0, 3], [T_YAWN, 3], [T_TOP, 4.2, 'io'], [T_LEAN, 3.2, 'io'], [T_BOUNCE, 2, 'io'], [T_SPIN, 2.8, 'io'], [T_CLICK, 3.4, 'snap'], [DUR, 3, 'io']],
  },
  shake: [],
  kick: [{ t: T_BOUNCE, amp: 0.5, dir: 'down', f: 12 }, { t: T_CLICK, amp: 1.6, dir: 'down', f: 14 }],

  // ---------------------------------------------------------------- light: a buzzing work light, fully on at the click
  stage: {
    col: '#0d0e10',
    dark: [[0, 0], [0.3, 0.55, 'io'], [T_SPIN, 0.62, 'io'], [T_CLICK - 0.01, 0.62], [T_CLICK, 0.3, HOLD], [T_RET, 0.3], [DUR - 0.05, 0, 'io']],
    pool: [[0, 90], [0.3, 40, 'io'], [T_SPIN, 30, 'io'], [T_CLICK - 0.01, 30], [T_CLICK, 60, HOLD], [DUR, 90]],
    rimCol: P.lamp, rim: [[0, 0], [0.4, 0.4], [T_CLICK - 0.01, 0.4], [T_CLICK, 1, HOLD], [T_RET, 0.4], [DUR - 0.05, 0]],
    floorCol: P.lamp, floor: [[0, 0], [0.3, 0.2], [T_CLICK - 0.01, 0.2], [T_CLICK, 0.6, HOLD], [T_RET, 0.25], [DUR, 0]],
    floorR: [[0, 2.4], [T_CLICK - 0.01, 2.4], [T_CLICK, 3.4, HOLD], [DUR, 3]],
    vignCol: '#08080a', vign: [[0, 0], [0.3, 0.45], [T_CLICK - 0.01, 0.55], [T_CLICK, 0.3, HOLD], [DUR - 0.05, 0, 'io']],
  },
  aura: { k: [[0, 0], [DUR, 0]], h: 4, amp: 0.2, speed: 0.4, side: 1, w: 1, alpha: 0.3, cols: [P.pale, P.yellow, P.orange, P.slate] },
  cues: [
    { t: 0.02, sfx: 'live.lazyworker.hum', v: 0.8 },
    ...TICKS.map((t, i) => ({ t, sfx: 'live.lazyworker.tick', v: 0.55, pitch: i % 2 ? 0.9 : 1 })),
    { t: 0.6, sfx: 'live.lazyworker.yawn', v: 0.8 },
    { t: T_LEAN, sfx: 'live.lazyworker.lean', v: 0.6 },
    { t: T_BOUNCE, sfx: 'live.lazyworker.bounce', v: 0.7 },
    { t: T_SPIN + 0.04, sfx: 'live.lazyworker.spin', v: 0.8 },
    { t: T_CLICK, sfx: 'live.lazyworker.clock', v: 1 },
    { t: T_SCRATCH, sfx: 'live.lazyworker.scratch', v: 0.5 },
  ],

  fx: [
    // -- the work light over him: a buzzing, flickering pool from above (steady and bright from the click)
    { t: 0.1, d: DUR - 0.15, pass: 'ground', tag: 'light', fn: (g, lt, C) => {
      const T = 0.1 + lt, b = jt(C, 'base', J2, 0), on = T >= T_CLICK, k = sat(lt / 0.15) * (1 - sat((T - T_RET) / 0.3));
      g.floorLight(b.x, b.y, on ? 2.8 : 2.1, P.lamp, (on ? 0.45 * (1 - 0.4 * sat((T - T_CLICK) / 0.3)) : 0.22 * flick(T)) * k);
    } },
    // -- the work light's shaft from above, and the time clock on the floor round him (review r3)
    { t: 0.1, d: DUR - 0.15, pass: 'back', tag: 'light', fn: (g, lt, C) => { const T = 0.1 + lt, on = T >= T_CLICK; shaft(g, C, T, sat(lt / 0.15) * (1 - sat((T - T_RET) / 0.3)) * (on ? 1.6 - 0.6 * sat((T - T_CLICK) / 0.3) : flick(T))); } },
    { t: 0.1, d: DUR - 0.15, pass: 'back', tag: 'ground', fn: (g, lt, C) => clockFace(g, C, 0.1 + lt) },
    // -- the yawn's breath: a slow puff of steam off the head, rising, lazy
    { t: 0.75, d: 1.2, pass: 'split', tag: 'mist', fn: (g, lt, C) => { const h = jt(C, 'head', J0, 5.6); for (let i = 0; i < 3; i++) { const q = sat((lt - i * 0.16) / 0.9); if (q <= 0 || q >= 1) continue; g.wisp({ x: h.x + (i - 1) * 0.25, y: h.y, z: h.z + 0.7 + q * 1.8, h: 12 + 8 * q, w: 4, lt: lt + i, seed: C.seed + 5 + i, cols: [P.gray, P.steam, P.core], alpha: 0.85 * Math.sin(Math.PI * q) }); } } },
    // -- the lazy bounce: a soft ring where the ball meets the floor
    { t: T_BOUNCE, d: 0.4, pass: 'ground', tag: 'waves', fn: (g, lt, C) => { const b = jt(C, 'ball', J1, FLOOR); g.ring({ x: b.x, y: b.y, r: 0.3 + 0.6 * EASE.out3(sat(lt / 0.3)), w: 1, col: P.pale, alpha: 0.6 * (1 - sat(lt / 0.4)) }); } },
    // -- the bounce kicks up a pinch of dust, slowly
    { t: T_BOUNCE, d: 0.6, pass: 'split', tag: 'dust', fn: (g, lt, C) => { const b = jt(C, 'ball', J1, FLOOR); g.parts({ x: b.x, y: b.y, z: 0.05, lt: lt * 0.6, n: 4, seed: C.seed + 7, shape: 'px', speed: [0.5, 1.2], up: [0.3, 0.8], grav: 3, drag: 2, life: [0.3, 0.36], size: 1, cols: [P.cream, P.gray], split: true }); } },
    // -- the mark: two ticks on the floor at his old spot while he spins back to it - at the click he lands on them exactly
    { t: T_SPIN, d: T_RET - T_SPIN, pass: 'ground', tag: 'ground', fn: (g, lt, C) => {
      const T = T_SPIN + lt, b = C, on = T >= T_CLICK, a = (on ? 1 - sat((T - T_CLICK - 0.12) / 0.25) : 0.4) * sat(lt / 0.05);
      for (const s of [-1, 1]) g.floorLine({ x0: b.x + s * 0.45, y0: b.y - 0.3, x1: b.x + s * 0.45, y1: b.y + 0.3, u: 1, col: on ? P.core : P.pale, w: on ? 2 : 1, alpha: a });
    } },
    // -- THE LAZY 360: the steam whipped round him in a helix turning with the body, then hanging and drifting up
    { t: T_SPIN, d: 0.85, pass: 'split', tag: 'mist', fn: (g, lt, C) => {
      const T = T_SPIN + lt, u = EASE.io3(sat(lt / (T_CLICK - T_SPIN))), k = sat(lt / 0.06) * (1 - sat((T - T_CLICK - 0.3) / 0.4));
      helix(g, C, u * TAU * 1.3, k, T > T_CLICK ? (T - T_CLICK) * 0.9 : 0, 1);
    } },
    // -- THE CLICK: the reflective bands on his chest and hips catch the light
    { t: T_CLICK, d: 0.45, pass: 'front', tag: 'light', fn: (g, lt, C) => bands(g, C, 1 - sat((lt - 0.08) / 0.37)) },
    { t: T_CLICK, d: 0.3, pass: 'front', tag: 'light', fn: (g, lt, C) => { const ch = jt(C, 'chest', J0, 4); g.glint({ x: ch.x + 0.5, y: ch.y + 0.3, z: ch.z, lt, dur: 0.24, r: 3, col: P.core, glow: P.yellow }); } },
    // -- the steam he leaves hanging after the turn, drifting off slowly
    { t: T_CLICK, d: 0.65, pass: 'split', tag: 'mist', fn: (g, lt, C) => { const b = jt(C, 'base', J2, 0); g.parts({ x: b.x, y: b.y, z: [1, 4], r: [0.8, 1.3], lt: lt * 0.5, n: 8, seed: C.seed + 9, shape: 'wisp', speed: [0.2, 0.6], up: [0.3, 0.8], grav: -0.3, drag: 1, life: [0.4, 0.5], size: [2, 3], cols: [P.steam, P.pale], dark: P.gray, alphaC: [0.7, 0.5, 0], split: true }); } },
  ],

  // the break room at the end of a shift: a buzz, a clock, a yawn, a sleepy chord, and one precise CLICK
  sounds: {
    // the fluorescent tube: a low buzz with a flutter in it and two little starter clicks
    'live.lazyworker.hum': (s) => { s.osc('square', 120, 120, 2.6, { gain: 0.012, lp: 700, attack: 0.1 }); s.osc('sine', 240, 240, 2.6, { gain: 0.01, attack: 0.2 }); s.noise(0.01, { type: 'highpass', f0: 3000, gain: 0.08 }); s.noise(0.01, { type: 'highpass', f0: 3000, gain: 0.06, at: 0.12 }); return 2.6; },
    // a woodblock tick: the clock on the wall
    'live.lazyworker.tick': (s) => { s.osc('sine', 1250, 1150, 0.04, { gain: 0.07, attack: 0.001 }); s.noise(0.01, { type: 'bandpass', f0: 2400, q: 3, gain: 0.05 }); return 0.05; },
    // the yawn: a voiced glide up and slowly down, through a soft filter, with breath
    'live.lazyworker.yawn': (s) => { s.osc('sawtooth', 170, 310, 0.35, { gain: 0.025, lp: 900, attack: 0.08 }); s.osc('sawtooth', 310, 140, 0.45, { gain: 0.025, lp: 700, at: 0.35 }); s.noise(0.8, { type: 'bandpass', f0: 900, f1: 500, q: 0.8, gain: 0.025, attack: 0.2 }); return 0.85; },
    // the lean: a sleepy electric-piano chord, rolled slowly (soft FM bells)
    'live.lazyworker.lean': (s) => { [174.6, 220, 261.6, 329.6].forEach((f, i) => s.bell(f, 0.9, { ratio: 1, index: 1.2, gain: 0.035, at: i * 0.06 })); return 1.0; },
    'live.lazyworker.bounce': (s) => { s.noise(0.012, { type: 'bandpass', f0: 900, q: 2.5, gain: 0.22, attack: 0.0005 }); s.osc('sine', 180, 105, 0.1, { gain: 0.22 }); return 0.12; },
    // the 360: one lazy whoosh round
    'live.lazyworker.spin': (s) => { s.sweep(300, 1300, 0.16, { gain: 0.06, q: 1.2 }); s.sweep(1300, 500, 0.14, { gain: 0.05, q: 1.2, at: 0.16 }); return 0.3; },
    // THE CLICK: the time clock's stamp (a hard metallic click) and its bell
    'live.lazyworker.clock': (s) => { s.noise(0.015, { type: 'highpass', f0: 2500, gain: 0.35, attack: 0.0005 }); s.metal(880, 0.08, { gain: 0.08 }); s.osc('sine', 120, 70, 0.1, { gain: 0.25 }); s.bell(1760, 0.9, { gain: 0.06, at: 0.04 }); return 0.95; },
    'live.lazyworker.scratch': (s) => { for (let i = 0; i < 4; i++) s.noise(0.03, { type: 'bandpass', f0: 3200, q: 1.5, gain: 0.03, at: i * 0.045, attack: 0.004 }); return 0.2; },
  },
};

// ---------------------------------------------------------------- his live ultimate (I'll Be In The Next Game): no hurry
const it = (t, d, pass, fn, tag) => ({ t, d, pass, fn, tag });
export function ultKit() {
  return {
    stage: { dark: 0.38, pool: 46, rim: 0.6, rimCol: P.lamp, floor: 0.3, floorCol: P.lamp },
    trail: { col: P.steam, tint: 0.7, life: 0.4, alpha: 0.3 },
    fx: [
      // the work light over him while the stage is his: a steady pool, a faint buzz in its edge
      { t: 0, pass: 'ground', tag: 'light', fn: (g, lt, C) => { if (C.env < 0.03) return; g.floorLight(C.hx, C.hy, 2.2, P.lamp, 0.25 * C.env * (0.85 + 0.15 * (hash(Math.floor(lt / 0.07)) > 0.2 ? 1 : -1))); } },
      // steam rising off his head, lazy
      { t: 0, pass: 'split', tag: 'mist', fn: (g, lt, C) => { if (C.env < 0.05) return; const h = jt(C, 'head', J0, 5.6); g.parts({ x: h.x, y: h.y, z: h.z + 0.4, lt, n: 3, seed: C.seed + 3, loop: 0.5, shape: 'wisp', r: [0, 0.3], speed: [0.05, 0.2], up: [0.4, 0.8], grav: -0.2, drag: 1, life: [0.8, 1.1], size: 2, cols: [P.steam, P.pale], dark: P.gray, alphaC: [0, 0.5 * C.env, 0.4 * C.env, 0], split: true }); } },
    ],
    // the start: a puff of steam off him as he gets going (slowly)
    start: () => [it(0, 1.2, 'split', (g, lt, C, b) => g.parts({ x: b.x, y: b.y, z: [1, 3.5], r: [0.3, 1], lt: lt * 0.6, n: 8, seed: b.seed + 1, shape: 'wisp', speed: [0.2, 0.6], up: [0.3, 0.8], grav: -0.3, drag: 1, life: [0.6, 0.7], size: [2, 3], cols: [P.steam, P.pale], dark: P.gray, alphaC: [0, 0.7, 0.5, 0], split: true }), 'mist')],
    // a step: a single lazy scuff
    step: () => [it(0, 0.5, 'ground', (g, lt, C, b) => { const a = 1 - sat(lt / 0.5); g.floorLine({ x0: b.x - 0.35, y0: b.y, x1: b.x + 0.35, y1: b.y, u: EASE.out3(sat(lt / 0.2)), col: P.pale, w: 1, alpha: 0.5 * a }); }, 'ground')],
    // a hit: the reflective bands flare
    hit: () => [it(0, 0.35, 'front', (g, lt, C) => bands(g, C, 1 - sat((lt - 0.06) / 0.29)), 'light')],
    // the finish: the clock-out - a big slow cloud of steam rolling up, three reflective bars sliding apart on the floor,
    // a yellow ring, the light fully on
    finish: () => [
      it(0, 2.0, 'split', (g, lt, C, b) => g.parts({ x: b.x, y: b.y, z: [0.5, 3], r: [0.4, 2.6], radial: false, lt: lt * 0.45, n: 18, seed: b.seed + 7, shape: 'wisp', speed: [0.3, 0.9], up: [0.6, 1.4], grav: -0.4, drag: 0.8, life: [0.85, 0.95], size: [3, 4], cols: [P.steam, P.pale, P.cream], dark: P.gray, colMode: 'random', alphaC: [0, 0.8, 0.7, 0.4, 0], split: true }), 'mist'),
      it(0, 1.0, 'ground', (g, lt, C, b) => { const u = EASE.out3(sat(lt / 0.5)), a = 0.85 * (1 - sat((lt - 0.4) / 0.6)); for (let i = -1; i <= 1; i++) { const y = b.y + i * (0.5 + 0.9 * u), w = 1.2 + 1.4 * u; g.floorLine({ x0: b.x - w, y0: y, x1: b.x + w, y1: y, u: 1, col: i ? P.yellow : P.core, w: 2, alpha: a }); } }, 'ground'),
      it(0.05, 0.8, 'ground', (g, lt, C, b) => g.ring({ x: b.x, y: b.y, r: 0.6 + 2.4 * EASE.out3(sat(lt / 0.6)), w: 1, col: P.yellow, alpha: 0.7 * (1 - sat(lt / 0.8)) }), 'waves'),
      it(0, 1.2, 'ground', (g, lt, C, b) => g.floorLight(b.x, b.y, 3, P.lamp, 0.4 * (1 - sat((lt - 0.3) / 0.9))), 'light'),
    ],
    // a blink: a pale smear along the line, steam hanging over it
    dash: () => [
      it(0, 0.6, 'ground', (g, lt, C, b) => g.floorLine({ x0: b.x, y0: b.y, x1: b.x1, y1: b.y1, u: EASE.out3(sat(lt / 0.12)), col: P.pale, w: 2, alpha: 0.6 * (1 - sat((lt - 0.2) / 0.4)) }), 'ground'),
      it(0, 1.0, 'split', (g, lt, C, b) => { for (let i = 0; i < 4; i++) { const u = (i + 0.5) / 4; g.parts({ x: lerp(b.x, b.x1, u), y: lerp(b.y, b.y1, u), z: [1, 3], lt: lt * 0.5, n: 2, seed: b.seed + 20 + i, shape: 'wisp', speed: [0.1, 0.3], up: [0.3, 0.6], grav: -0.2, drag: 1, life: [0.45, 0.5], size: 2, cols: [P.steam, P.pale], dark: P.gray, alphaC: [0, 0.6, 0], split: true }); } }, 'mist'),
    ],
  };
}
