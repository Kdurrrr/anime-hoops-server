// live/scripts/star.js - STAR's Awakening, "Brightest Star", with the real player.
// The idea: A JUMP AND A LANDING. He coils with his arms thrown back and the floor lights up under him, leaps six feet
// into a dark sky of drifting stars, and HANGS: a spiral of fire stands under him like a meteor's tail, a ring of
// four-point stars turns slowly round his chest, embers fall away. Then he comes down hard. A scorch, a ring of fire
// that runs out along the floor and stands there, a fountain, heavy embers raining down after.
// Reference (docs/research/cine-vfx-breakdown.md s.5, observed): a gold flame sheet at floor level that falls to a ring
// round the feet, black debris thrown with it, gold four-point glints, a dark violet starfield. Adapted: the jump, the
// hang and the meteor trail are ours (the directive). No face, no eyes.
// (q14) The six phases (3.3 s):
//   ESTABLISHMENT 0 - 0.45    pulled out wide on him and the rim he will land toward ('pair:rim', z 0.8); light still up
//   ANTICIPATION  0.45 - 0.84 the coil: the hips wind back, arms thrown back low, fire is drawn out of the floor into him
//   ESCALATION    0.84 - 1.9  the leap (fire jets off the real soles), the sky, the HANG among turning stars
//   CLIMAX        1.9 - 2.15  THE METEOR: he comes down as the head of a long burning wedge out of the sky; the landing
//                             throws a sheet of fire along the floor and burns a long scorch toward the rim (no flash,
//                             no flat-colour silhouette frame, no radial lines)
//   AFTERMATH     2.15 - 2.95 the ring of fire stands and burns down, the frame opens on the scorch and the rim, embers rain
//   RETURN        2.95 - 3.3  camera, light and body home
import { TAU, ev, sat, lerp, EASE } from '../kit.js';

const P = { core: '#fff4d0', hot: '#ffd24a', mid: '#ff7a1a', deep: '#c4300a', dark: '#2a0a04', ink: '#120402', bright: '#ffd24a' };
const FIRE = [P.core, P.hot, P.mid, P.deep];
const SMOKE = ['#d8823a', '#5c2a16', '#1e0e08'];                     // smoke lit from below by the fire
const SKY = [P.core, P.hot, '#ff9a60', '#c8a8ff', P.core];
const T_LEAP = 0.84, T_TOP = 1.34, T_FALL = 1.9, T_LAND = 2.1;
const HOLD = 'hold';
const J = {}, SJ = {};
// where he lands (the real plant the runner dates from the tracks), and the direction to the rim he faced
const land = (C) => C.R.sl || (C.R.sl = C.plantAt?.(T_LAND + 0.05) || { x: C.x, y: C.y });
const rimDir = (C) => {
  if (C.R.sr != null) return C.R.sr;
  const r = C.subject ? C.subject('rim', SJ) : null;
  return (C.R.sr = r && Math.hypot(r.x - C.x, r.y - C.y) > 2 ? Math.atan2(r.y - C.y, r.x - C.x) : (C.m || 1) > 0 ? Math.PI : 0);
};
// the meteor: a long burning wedge from a point high in the dark behind him down to his body as he falls; the head is
// his body, the tail stays where the sky was. Once he is down the head pulls back up the wedge and it thins away.
function meteor(g, lt, C) {
  const T1 = T_LAND - T_FALL, a = lt < T1 + 0.03 ? sat(lt / 0.05) : 1 - sat((lt - T1 - 0.03) / 0.16);
  if (a <= 0.02) return;
  const f = C.joint ? C.joint('base', J) : { x: C.hx, y: C.hy, z: C.hz }, d = rimDir(C), bx = -Math.cos(d), by = -Math.sin(d);
  const tx = f.x + bx * 7, ty = f.y + by * 2, tz = f.z + 20, gone = lt > T1 ? sat((lt - T1) / 0.2) : 0;
  const hx = lerp(f.x, tx, gone * 0.9), hy = lerp(f.y, ty, gone * 0.9), hz = lerp(f.z + 0.6, tz, gone * 0.9);
  g.taper({ x0: hx, y0: hy, z0: hz, x1: tx, y1: ty, z1: tz, w0: 20, w1: 2, cols: [P.deep, P.deep, P.dark], alpha: a * 0.8 });
  g.taper({ x0: hx, y0: hy, z0: hz, x1: tx, y1: ty, z1: tz, w0: 13, w1: 1, cols: [P.hot, P.mid, P.mid, P.deep], alpha: a });
  g.taper({ x0: hx, y0: hy, z0: hz + 0.2, x1: lerp(hx, tx, 0.55), y1: lerp(hy, ty, 0.55), z1: lerp(hz, tz, 0.55), w0: 6, w1: 1, cols: [P.core, P.core, P.hot], alpha: a });
}
// the scorch toward the rim: a long burnt streak (a row of shrinking dark pools) with flame tongues standing along it
function scorch(g, lt, C, fire) {
  const p = land(C), d = rimDir(C), cx = Math.cos(d), cy = Math.sin(d), N = 9;
  for (let i = 0; i < N; i++) {
    const k = i / (N - 1), u = sat((lt - k * 0.16) / 0.06); if (u <= 0) continue;
    const off = 0.6 + k * 8.5, x = p.x + cx * off, y = p.y + cy * off * 0.9, r = lerp(1.7, 0.45, k);
    if (!fire) {
      const cool = 1 - sat((lt - 2.0) / 1.2);
      g.pool({ x, y, r: r * u, col: '#160503', alpha: 0.65 * cool, dither: true });
      g.pool({ x, y, r: r * 0.55 * u, col: '#ff6a14', alpha: 0.75 * (1 - sat((lt - k * 0.2) / 1.1)), dither: true });
    } else {
      const k2 = (lt < 0.25 ? 1 : 1 - sat((lt - 0.25) / 1.1)) * u;
      if (k2 > 0.03 && (g.pass === 'back') === (cy < 0)) g.flames({ x, y, r: 0.4, n: 3, h: lerp(9, 3, k), seed: C.seed + 300 + i, lt, cols: [P.core, P.hot, P.mid, P.deep], w: 4, amp: 2, speed: 1.6, k: k2, alpha: 0.95 });
    }
  }
}
// the molten groove along the scorch (drawn over the dark, on the floor): a wide deep-red line with a hot core that
// runs out toward the rim and cools from its far end back to his feet
function groove(g, lt, C) {
  const p = land(C), d = rimDir(C), cx = Math.cos(d), cy = Math.sin(d) * 0.9, L = 10.5, run = L * (1 - Math.pow(1 - sat(lt / 0.2), 2));
  const a = 1 - sat((lt - 1.6) / 0.8); if (a <= 0 || run <= 0.2) return;
  const x0 = p.x + cx * 0.6, y0 = p.y + cy * 0.6, x1 = p.x + cx * (0.6 + run), y1 = p.y + cy * (0.6 + run), hot = 1 - sat((lt - 0.2) / 1.0);
  g.lineW(x0, y0 + 0.12, 0, x1, y1 + 0.12, 0, '#1a0603', 5, a);
  g.lineW(x0, y0, 0, x1, y1, 0, P.deep, 3, a);
  const hx = lerp(x0, x1, 0.25 + 0.75 * hot), hy = lerp(y0, y1, 0.25 + 0.75 * hot);
  g.lineW(x0, y0, 0, hx, hy, 0, hot > 0.4 ? P.hot : P.mid, 1, a);
  if (g.l) g.glow((x0 + hx) / 2, (y0 + hy) / 2, 0, 18 + 30 * hot, P.mid, 0.35 * a * (0.4 + 0.6 * hot), 0.5, 3);
}

// the ring of four-point stars round him at the apex: turns slowly, tilted (a back half and a front half)
const starRing = (g, lt, C, n, R, z, spin, r0, tint) => {
  const k = sat(lt / 0.25) * (1 - sat((lt - 0.5) / 0.2));
  for (let i = 0; i < n; i++) {
    const a = (i / n) * TAU + lt * spin, s = Math.sin(a), back = s < 0;
    if ((g.pass === 'back') !== back) continue;
    const pulse = 0.75 + 0.25 * Math.sin(lt * 5 + i * 1.9), r = Math.max(1, Math.round(r0 * pulse * (0.7 + 0.3 * k)));
    g.star({ x: C.hx + Math.cos(a) * R, y: C.hy + s * R * 0.45, z: C.hz + z + s * 0.5, r, col: i % 3 === 0 ? P.core : tint, alpha: k });
    if (g.l && k > 0.2) g.glow(C.hx + Math.cos(a) * R, C.hy + s * R * 0.45, C.hz + z, 5, P.mid, 0.3 * k, 1, 2);
  }
};
// the fire ring: flames stand at points round the landing spot; the ring runs out fast, then stands and burns down
const fireRing = (g, lt, C) => {
  const N = 16, R = lerp(0.8, 6.2, EASE.out3(sat(lt / 0.38))), tall = lerp(11, 5.5, sat(lt / 0.8)), k = (lt < 0.3 ? 1 : 1 - 0.4 * sat((lt - 0.3) / 1.2)) * (1 - sat((lt - 1.6) / 0.7));
  if (k <= 0.02) return;
  for (let i = 0; i < N; i++) {
    const a = (i / N) * TAU + 0.2, s = Math.sin(a);
    if ((g.pass === 'back') !== (s < 0)) continue;
    // lower at the front of the ring so it never stands in front of him
    const front = s >= 0 ? 0.6 : 1;
    g.flames({ x: C.x + Math.cos(a) * R, y: C.y + s * R * 0.62, r: 0.4, n: 3, h: tall * front, seed: C.seed + 200 + i, lt, cols: [P.core, P.hot, P.mid, P.deep], w: 4, amp: 2.2, speed: 1.5, k, alpha: 0.95 });
  }
};

export default {
  id: 'star', name: 'star.brightestStar', dur: 3.3, tail: 3.2, pal: P,
  title: { t: 2.4, d: 0.8, text: 'BRIGHTEST STAR', scale: 2, y: 0.8, pal: ['#ffffff', P.hot], bar: P.mid },

  // ---------------------------------------------------------------- the body: coil, leap, hang, land, rise
  body: {
    face: [[0, 0.25], [0.7, 0.55, 'io'], [T_LEAP + 0.12, 0.3, 'snap'], [T_TOP, 0.5, 'io'], [T_FALL, 0.4], [T_LAND, 0.1, 'in'], [2.8, 0.15, 'io'], [3.3, 0.1]],
    // the leap: lift in feet; fast out of the floor, slowing to a hang with a slow drift upward, then gravity
    lift: [[0, 0], [T_LEAP - 0.02, 0], [T_TOP, 6.5, 'out3'], [T_FALL, 6.9, 'io'], [T_LAND, 0, 'in3'], [3.3, 0]],
    crouch: [[0, 0.1], [0.12, 0.03, 'io'], [0.72, 0.95, 'io'], [T_LEAP - 0.02, 0.95], [T_LEAP + 0.1, 0.1, 'snap'], [1.2, 0.45, 'io'], [T_FALL, 0.5], [T_FALL + 0.12, 0.25, 'io'], [T_LAND - 0.01, 0.2], [T_LAND + 0.05, 1, 'snap'], [2.3, 0.96], [2.75, 0.4, 'back'], [3.05, 0.3], [3.3, 0.12]],
    drop: [[T_LAND - 0.01, 0], [T_LAND + 0.05, 0.55, 'snap'], [2.3, 0.5], [2.65, 0, 'out3']],
    lf: [[0, 0], [0.72, 0.5, 'io'], [T_LEAP + 0.12, -0.28, 'snap'], [T_FALL, -0.2], [T_LAND - 0.01, 0.1], [T_LAND + 0.05, 0.72, 'snap'], [2.3, 0.6], [2.75, -0.05, 'back'], [3.3, 0]],
    // the hips wind back in the coil and lead the leap (the shoulders 0.07 s behind), turn into the landing
    hip: [[0, 0], [0.45, 0], [0.72, -0.4, 'io'], [T_LEAP + 0.08, 0.34, 'snap'], [T_TOP, 0.1, 'io'], [T_LAND + 0.05, -0.22, 'snap'], [2.8, 0, 'out3']], hipFollow: 0.7,
    twist: [[0, 0], [0.72, -0.28, 'io'], [T_LEAP + 0.12, 0.3, 'snap'], [T_TOP, 0.1], [T_LAND + 0.05, 0.2, 'snap'], [2.8, 0, 'out3']],
    nod: [[0, 0.1], [0.5, 0.85, 'io'], [T_LEAP, 0.85], [T_LEAP + 0.12, -0.6, 'snap'], [T_FALL, -0.5], [T_LAND - 0.02, 0.1], [T_LAND + 0.05, 0.95, 'snap'], [2.4, 0.8], [2.8, 0, 'out3'], [3.3, 0.1]],
    wide: [[0, 0], [0.72, 0.62, 'io'], [T_LEAP + 0.12, 0.1, 'snap'], [1.3, 0.35], [T_LAND - 0.01, 0.5], [T_LAND + 0.05, 0.9, 'snap'], [2.7, 0.4, 'out3'], [3.05, 0.34], [3.3, 0]],
    jit: [[0.3, 0], [0.72, 0.045], [T_LEAP, 0.05], [T_LEAP + 0.02, 0, HOLD], [T_TOP, 0.012], [T_FALL, 0.02], [T_LAND, 0, HOLD], [T_LAND + 0.04, 0.07, HOLD], [2.6, 0.014], [3.05, 0.01], [3.3, 0]],
    // arms: swung back low in the coil, thrown up and back in the leap, held there, then slammed down and out
    hS: [[0, [0.2, 0.5, -1.9]], [0.4, [-0.5, 0.9, -1.4], 'io'], [0.72, [-1.1, 1.0, -0.9], 'io'], [T_LEAP - 0.02, [-1.1, 1.0, -0.9]], [T_LEAP + 0.16, [-0.5, 0.85, 2.5], 'snap'], [T_FALL, [-0.7, 0.95, 2.6], 'io'], [T_FALL + 0.1, [-0.2, 1.1, 1.2], 'io'], [T_LAND + 0.05, [0.8, 1.6, -2.1], 'snap'], [2.4, [0.7, 1.7, -1.9]], [2.8, [0.3, 1.35, -0.9], 'back'], [3.05, [0.3, 1.2, -1.1]], [3.3, [0.2, 0.5, -1.9]]],
    hW: [[0, [0.2, 0.5, -1.9]], [0.4, [-0.4, 0.85, -1.5], 'io'], [0.72, [-1.0, 1.05, -0.8], 'io'], [T_LEAP - 0.02, [-1.0, 1.05, -0.8]], [T_LEAP + 0.16, [-0.4, 0.95, 2.3], 'snap'], [T_FALL, [-0.6, 1.05, 2.4], 'io'], [T_FALL + 0.1, [-0.1, 1.2, 1.0], 'io'], [T_LAND + 0.05, [0.6, 1.7, -1.9], 'snap'], [2.4, [0.55, 1.8, -1.8]], [2.8, [0.3, 1.4, -0.9], 'back'], [3.05, [0.3, 1.25, -1.1]], [3.3, [0.2, 0.5, -1.9]]],
    pS: [[0, 1], [0.4, 2], [T_LEAP + 0.16, 2], [T_LAND, 1, HOLD]], pW: [[0, 1], [0.4, 2], [T_LEAP + 0.16, 2], [T_LAND, 1, HOLD]],
    // feet: planted wide in the coil; tucked up under him in the air; planted again on the landing
    fS: [[0, [0.05, 0.5, 0]], [0.4, [0.05, 0.8, 0]], [0.72, [0.1, 0.85, 0]], [T_LEAP + 0.1, [0.15, 0.6, 0.3], 'snap'], [1.2, [0.7, 0.5, 1.9], 'io'], [T_FALL, [0.75, 0.45, 2.1], 'io'], [T_FALL + 0.12, [0.3, 0.6, 1.0], 'io'], [T_LAND + 0.02, [0.1, 0.9, 0], 'snap'], [3.05, [0.2, 0.75, 0], 'io'], [3.3, [0.05, 0.5, 0]]],
    fW: [[0, [-0.05, 0.5, 0]], [0.4, [-0.05, 0.8, 0]], [0.72, [-0.1, 0.85, 0]], [T_LEAP + 0.1, [-0.1, 0.6, 0.3], 'snap'], [1.2, [0.3, 0.5, 1.5], 'io'], [T_FALL, [0.35, 0.45, 1.7], 'io'], [T_FALL + 0.12, [0.1, 0.6, 0.8], 'io'], [T_LAND + 0.02, [-0.1, 0.9, 0], 'snap'], [3.05, [-0.2, 0.75, 0], 'io'], [3.3, [-0.05, 0.5, 0]]],
    fSon: [[0, 0], [0.3, 1], [3.1, 1], [3.3, 0]], fWon: [[0, 0], [0.3, 1], [3.1, 1], [3.3, 0]],
  },

  // ---------------------------------------------------------------- the camera: low, then up with him, out at the top, a slam
  lens: {
    follow: 0.6, followZ: 0.55,
    // establishment: out wide on him and the rim; the coil is a push in that accelerates into the leap; up with him and
    // out at the top; the fall is a fast push; the landing punches in; the aftermath opens on the scorch and the rim
    z: [[0, 1], [0.3, 0.8, 'crit'], [0.45, 0.82], [0.8, 1.75, 'push'], [T_LEAP, 1.75], [1.15, 1.5, 'out3'], [T_TOP + 0.12, 1.28, 'io'], [T_FALL - 0.05, 1.3], [T_LAND - 0.05, 1.5, 'push'], [T_LAND + 0.04, 1.95, 'snap'], [2.4, 1.45, 'crit'], [2.6, 1.0, 'io'], [2.95, 0.98], [3.22, 1, 'io']],
    target: [[0, 'hero'], [0.3, 'pair:rim', 'crit'], [0.45, 'pair:rim'], [0.75, 'hero', 'io'], [2.4, 'hero'], [2.62, 'pair:rim', 'crit'], [2.95, 'pair:rim'], [3.2, 'hero', 'io']],
    ox: [[0, 0], [0.45, 0], [0.75, -0.06, 'io'], [T_TOP, -0.03, 'io'], [T_LAND + 0.04, 0.03, 'snap'], [2.5, 0, 'io'], [3.2, 0]],
    oy: [[0, 0], [0.45, 0], [0.75, 0.07, 'io'], [T_LEAP, 0.05], [T_TOP, -0.04, 'io'], [T_FALL, -0.04], [T_LAND + 0.04, 0.14, 'snap'], [2.5, 0.02, 'io'], [3.2, 0]],
    roll: [[0, 0], [0.45, 0], [0.72, -1.2, 'io'], [T_LEAP + 0.1, 1.4, 'snap'], [T_TOP + 0.2, 0.6, 'io'], [T_FALL, 0.9], [T_LAND + 0.04, -2.6, 'snap'], [2.7, 0.5, 'out3'], [3.15, 0]],
    fz: [[0, 3.3], [0.45, 3.3], [0.72, 2.6, 'io'], [T_TOP, 4.2, 'io'], [T_FALL, 4.4], [T_LAND + 0.04, 2.4, 'snap'], [3.0, 3.3]],
  },
  // a heavy landing, tighter and faster than Giant's (higher frequency, dies sooner); a thud as he leaves
  shake: [
    { t: 0.72, amp: 1.4, f: 15, d: 8 },
    { t: T_LEAP + 0.04, amp: 3.2, f: 18, d: 10, ang: Math.PI / 2 },
    { t: T_LAND + 0.02, amp: 7, f: 15, d: 7.5, f2: 33, roll: 1.4 },
    { t: 2.34, amp: 2.4, f: 13, d: 8 },
  ],

  // ---------------------------------------------------------------- light: a warm black, fire on the floor, then a sky
  stage: {
    col: '#0e0306',
    dark: [[0, 0], [0.3, 0.38, 'out'], [0.45, 0.45], [0.62, 0.84, 'io'], [0.72, 0.9], [T_LEAP, 0.55, HOLD], [1.0, 0.9, 'out3'], [T_FALL, 0.93], [T_LAND, 0.62, HOLD], [2.45, 0.78, 'out3'], [2.95, 0.6], [3.18, 0, 'io']],
    pool: [[0, 54], [0.45, 70], [0.62, 32, 'io'], [0.72, 20, 'io'], [T_LEAP, 48, HOLD], [T_TOP, 30, 'io'], [T_FALL, 26], [T_LAND, 56, HOLD], [3.0, 40], [3.18, 80]],
    bars: [[0, 0], [0.16, 0.11, 'out5'], [3.0, 0.11], [3.18, 0, 'io']],
    rimCol: P.hot, rim: [[0, 0], [0.5, 0.5], [0.72, 0.9], [T_LEAP, 1, HOLD], [1.6, 0.7], [T_LAND, 1, HOLD], [3.0, 0.5], [3.18, 0]],
    floorCol: P.mid, floor: [[0, 0], [0.4, 0.25], [0.72, 0.55], [T_LEAP, 0.9, HOLD], [T_TOP, 0.2], [T_FALL, 0.12], [T_LAND, 0.95, HOLD], [2.7, 0.45], [3.0, 0.25], [3.18, 0]],
    floorR: [[0, 2.5], [0.72, 4], [T_LEAP, 6.5, HOLD], [T_TOP, 3], [T_LAND, 8.5, HOLD], [3.18, 5]],
    vignCol: '#050102', vign: [[0, 0], [0.45, 0.3], [0.65, 0.72], [3.0, 0.72], [3.18, 0]],
  },
  // fire: taller and slower than Ace's, hot and gold at the core
  aura: {
    k: [[0.3, 0], [0.72, 0.55, 'in'], [T_LEAP + 0.08, 1.35, 'snap'], [T_TOP, 1.0, 'out'], [T_FALL, 1.1], [T_LAND - 0.01, 0.5], [T_LAND, 1.65, HOLD], [2.6, 1.1, 'out'], [3.0, 0.8], [3.16, 0, 'io']],
    h: 30, amp: 3.4, speed: 1.4, side: 4, w: 3, alpha: 0.95, cols: [P.core, P.hot, P.hot, P.mid, P.deep, P.dark],
  },
  // (q14) no flash, no flat-colour frame, no radial lines: the meteor and the fire on the floor are the climax
  flash: [], impact: [], lines: [],
  kick: [{ t: T_LEAP, amp: 3, dir: 'up', f: 11 }, { t: T_LAND, amp: 9, dir: 'down', f: 9, damp: 0.5, roll: 1.2 }],

  cues: [
    { t: 0.0, sfx: 'live.star.gather', v: 0.85 },
    { t: T_LEAP, sfx: 'live.star.leap', v: 1 },
    { t: T_TOP + 0.04, sfx: 'live.star.hang', v: 0.8 },
    { t: T_FALL + 0.03, sfx: 'live.star.fall', v: 0.8 },
    { t: T_LAND, sfx: 'live.star.land', v: 1 },
    { t: T_LAND + 0.05, ghost: { col: P.hot, tint: 0.85, life: 0.3, alpha: 0.6, add: true }, at: T_LAND - 0.06 },
    { t: 2.5, sfx: 'live.star.embers', v: 0.75 },
  ],

  // ---------------------------------------------------------------- effects
  fx: [
    // -- the coil (0.1 - 0.84): fire gathers from the floor into him; the floor cracks and glows
    { t: 0.1, d: 0.74, pass: 'split', tag: 'energy', fn: (g, lt, C) => g.gather({ x: C.x, y: C.y, z: 0.5, lt, n: 26, seed: C.seed + 1, loop: 0.34, until: 0.5, dur: [0.18, 0.32], r: [4, 8], z0: [0.05, 0.6], swirl: 0.35, bothWays: true, pow: 2.3, len: 0.07, cols: [P.deep, P.mid, P.hot, P.core], core: P.core, glow: P.mid, split: true }) },
    { t: 0.25, d: 0.6, pass: 'back', tag: 'ground', fn: (g, lt, C) => g.fracture({ x: C.x, y: C.y, lt, dur: 0.5, r: 3.4, n: 8, seed: C.seed + 2, cols: [P.hot, P.mid, P.ink], life: 99, hot: 99, glow: true }) },
    { t: 0.2, d: 0.7, pass: 'split', tag: 'sparks', fn: (g, lt, C) => g.parts({ x: C.x, y: C.y, lt, n: 22, seed: C.seed + 3, shape: 'ember', radial: false, r: [0.4, 3.2], z: [0, 0.4], up: [2, 6], turb: 0.25, life: [0.4, 0.8], loop: 0.6, until: 0.5, size: [1, 2], cols: [P.core, P.hot, P.mid, P.deep], glow: P.mid, split: true }) },
    { t: 0.45, d: 0.4, pass: 'split', tag: 'waves', fn: (g, lt, C) => g.wave({ x: C.x, y: C.y, lt, dur: 0.36, r0: 6.5, r1: 1.0, ease: 'in3', w0: 1, w1: 3, cols: [P.deep, P.mid, P.hot], split: true, glow: P.mid }) },

    // -- the leap (0.84): the floor throws him up
    { t: T_LEAP, d: 0.4, pass: 'split', tag: 'waves', fn: (g, lt, C) => g.wave({ x: C.x, y: C.y, lt, dur: 0.34, r0: 0.5, r1: 7.5, w0: 4, cols: [P.core, P.hot, P.mid, P.deep], kind: 'jagged', jag: 0.14, seed: C.seed + 4, split: true, glow: P.mid, glowA: 0.4 }) },
    { t: T_LEAP, d: 0.5, pass: 'back', tag: 'ground', fn: (g, lt, C) => g.fracture({ x: C.x, y: C.y, lt, dur: 0.14, r: 5.5, n: 9, seed: C.seed + 5, cols: [P.core, P.mid, P.ink], life: 1.6, hot: 0.3, glow: true }) },
    { t: T_LEAP, d: 0.6, pass: 'split', tag: 'sparks', fn: (g, lt, C) => g.parts({ x: C.x, y: C.y, z: 0.2, lt, n: 24, seed: C.seed + 6, shape: 'streak', speed: [2, 12], up: [6, 24], grav: 38, drag: 1.8, life: [0.25, 0.6], len: 0.045, size: [1, 2], cols: [P.core, P.hot, P.mid, P.deep], core: P.core, glow: P.hot, split: true }) },
    // the thrust off the real feet: a short jet of fire down out of each sole as they leave the floor
    ...['footS', 'footW'].map((ft, i) => ({ t: T_LEAP, d: 0.45, pass: 'split', tag: 'energy', fn: (g, lt, C) => { const f = C.joint ? C.joint(ft, J) : { x: C.hx, y: C.hy, z: C.hz }; g.parts({ x: f.x, y: f.y, z: f.z, lt, n: 14, seed: C.seed + 40 + i, shape: 'streak', radial: false, r: [0, 0.3], speed: [0, 1.5], up: [-14, -6], drag: 3, life: [0.12, 0.3], loop: 0.12, until: 0.3, len: 0.05, size: [1, 2], cols: FIRE, core: P.core, glow: P.hot, split: true }); } })),
    { t: T_LEAP, d: 1.0, pass: 'split', tag: 'dust', fn: (g, lt, C) => g.dust({ x: C.x, y: C.y, lt, n: 12, seed: C.seed + 7, r0: [0.5, 1.2], r1: [2.5, 6], life: [0.5, 1.0], size: [2, 5], cols: SMOKE, alpha: 0.6, rise: 1.4, split: true }) },
    { t: T_LEAP, d: 0.6, pass: 'back', tag: 'energy', fn: (g, lt, C) => g.column({ x: C.x, y: C.y, lt, r: 1.0, h: 10, n: 26, seed: C.seed + 8, speed: 26, len: 10, k: 1 - sat(lt / 0.55), cols: FIRE, core: P.core }) },
    { t: T_LEAP, d: 0.3, pass: 'front', tag: 'light', fn: (g, lt, C) => { const k = 1 - sat(lt / 0.3); g.glow(C.x, C.y, 0.5, 46 * (0.5 + 0.5 * k), P.mid, 0.8 * k, 0.8, 4); } },

    // -- the sky: a slow field of tiny stars in the darkness, and one faint diagonal streak (back pass: behind him)
    { t: 0.95, d: 1.35, pass: 'back', tag: 'props', fn: (g, lt, C) => {
      const a = sat(lt / 0.3) * (1 - sat((lt - 1.0) / 0.35));
      g.parts({ x: C.x, y: C.y, lt, n: 64, seed: C.seed + 9, shape: 'px', radial: false, r: [1, 26], rsq: 0.02, z: [2, 30], dir: Math.PI, spread: 0.1, speed: [0.25, 0.9], life: [3, 4], size: [1, 1.6], cols: SKY, colMode: 'random', alpha: a, fade: false });
      g.parts({ x: C.x, y: C.y, lt, n: 16, seed: C.seed + 10, shape: 'star', radial: false, r: [2, 24], rsq: 0.02, z: [4, 28], dir: Math.PI, spread: 0.1, speed: [0.2, 0.6], life: [3, 4], size: [1.5, 2.6], cols: SKY, colMode: 'random', alpha: a * 0.9, fade: false, glow: P.mid, glowK: 0.4 });
      const sx = 1.2 * lt;
      g.lineW(C.x + 19 - sx, C.y - 2, 30, C.x - 12 - sx, C.y - 2, 5, '#c8a8ff', 1, 0.45 * a);
      g.lineW(C.x + 21 - sx, C.y - 2, 29.5, C.x + 4 - sx, C.y - 2, 14, P.hot, 1, 0.35 * a);
    } },

    // -- the hang (1.34 - 1.9): the meteor's tail under him, a ring of stars, embers falling away
    { t: 0.9, d: T_FALL - 0.9 + 0.1, pass: 'split', tag: 'energy', fn: (g, lt, C) => {
      const top = Math.max(0.3, C.hz - 0.6), w = lt < 0.4 ? 5 : 4;
      g.ribbon({ x: C.hx, y: C.hy, r0: 1.1, r1: 0.35, z0: 0, z1: top, turns: 2.6, a0: lt * 9, head: 1, tail: 1, w, cols: [P.core, P.hot, P.mid, P.deep], res: 110, glow: P.mid, split: true });
      g.column({ x: C.hx, y: C.hy, lt, r: 0.8, h: top + 0.5, n: 30, seed: C.seed + 15, speed: 15, len: 9, k: 1, cols: [P.core, P.hot, P.mid, P.deep], core: P.core, split: true });
      g.ribbon({ x: C.hx, y: C.hy, r0: 1.9, r1: 0.5, z0: 0, z1: top, turns: 1.7, a0: -lt * 6 + 2, head: 1, tail: 1, w: 3, cols: [P.hot, P.mid, P.deep, P.dark], res: 80, alpha: 0.85, split: true });
    } },
    { t: T_TOP - 0.1, d: T_FALL - T_TOP + 0.2, pass: 'split', tag: 'sparks', fn: (g, lt, C) => g.parts({ x: C.hx, y: C.hy, z: [Math.max(0, C.hz - 1.2), C.hz + 0.6], lt, n: 24, seed: C.seed + 11, shape: 'streak', radial: false, r: [0.2, 1.2], speed: [0, 0.6], up: [-16, -8], life: [0.25, 0.5], loop: 0.4, len: 0.05, size: 1, cols: [P.core, P.hot, P.mid, P.deep], core: P.core, glow: P.mid, split: true }) },
    { t: T_TOP - 0.1, d: T_FALL - T_TOP + 0.2, pass: 'split', tag: 'sparks', fn: (g, lt, C) => g.parts({ x: C.hx, y: C.hy, z: [Math.max(0, C.hz - 0.8), C.hz + 3], lt, n: 20, seed: C.seed + 12, shape: 'ember', radial: false, r: [0.3, 2.2], up: [-3.4, -1.2], turb: 0.3, life: [0.7, 1.3], loop: 0.9, size: [1, 2], cols: [P.core, P.hot, P.mid, P.deep], glow: P.mid, split: true }) },
    { t: T_TOP, d: T_FALL - T_TOP + 0.1, pass: 'split', tag: 'props', fn: (g, lt, C) => starRing(g, lt, C, 10, 4.4, 3.6, 1.0, 4, P.hot) },
    { t: T_TOP + 0.04, d: 0.3, pass: 'front', tag: 'light', fn: (g, lt, C) => g.glint({ x: C.hx - C.s * 0.6, y: C.hy, z: C.hz + 7.2, lt, dur: 0.3, r: 6, col: P.core, glow: P.hot }) },
    // -- THE METEOR (1.9 - 2.1): he comes down as the head of a burning wedge out of the sky
    { t: T_FALL, d: T_LAND - T_FALL + 0.25, pass: 'back', tag: 'energy', fn: (g, lt, C) => meteor(g, lt, C) },
    { t: T_FALL, d: T_LAND - T_FALL, pass: 'split', tag: 'energy', fn: (g, lt, C) => { const f = C.joint ? C.joint('base', J) : { x: C.hx, y: C.hy, z: C.hz }; g.flames({ x: f.x, y: f.y, z: f.z, r: 0.7, n: 5, h: 4, seed: C.seed + 50, lt, cols: FIRE, w: 3, amp: 1.6, speed: 2.4, k: sat(lt / 0.06), lean: 0.4, split: true }); } },
    // (the pull before the fall: everything leans toward the floor)
    { t: T_FALL - 0.1, d: 0.2, pass: 'split', tag: 'energy', fn: (g, lt, C) => g.gather({ x: C.x, y: C.y, z: 0.4, lt, n: 18, seed: C.seed + 14, dur: [0.12, 0.2], stagger: 0.06, r: [3, 7], z0: [0.1, 1], pow: 2.4, len: 0.06, cols: [P.deep, P.mid, P.hot], core: P.core, split: true }) },

    // -- THE LANDING (2.1)
    // the scorch on the floor: a hot patch that cools, a dark one that stays; cracks
    { t: T_LAND, d: 3.2, pass: 'ground', tag: 'ground', fn: (g, lt, C) => {
      g.pool({ x: C.x, y: C.y, r: 3.0 * sat(lt / 0.1), col: '#160503', alpha: 0.6 * (1 - sat((lt - 2.2) / 1.0)), dither: true });
      g.pool({ x: C.x, y: C.y, r: 1.8 * sat(lt / 0.08), col: '#ff6a14', alpha: 0.7 * (1 - sat(lt / 1.4)), dither: true });
      g.fracture({ x: C.x, y: C.y, lt, dur: 0.14, r: 8, n: 11, seed: C.seed + 20, cols: [P.core, P.mid, '#120402'], life: 3.0, hot: 0.6 });
    } },
    { t: T_LAND, d: 0.5, pass: 'front', tag: 'light', fn: (g, lt, C) => { const k = 1 - sat(lt / 0.5); g.glow(C.x, C.y, 0.5, 60 * (0.4 + 0.6 * sat(lt / 0.06)) * (0.5 + 0.5 * k), P.mid, 0.7 * k, 0.8, 4); g.glow(C.x, C.y, 0.4, 16 * k + 4, P.core, 0.8 * k, 0.8); } },
    { t: T_LAND, d: 0.36, pass: 'split', tag: 'waves', fn: (g, lt, C) => g.wave({ x: C.x, y: C.y, lt, dur: 0.32, r0: 0.5, r1: 10, w0: 4, cols: [P.core, P.core, P.hot, P.mid, P.deep], kind: 'jagged', jag: 0.12, seed: C.seed + 21, split: true, glow: P.mid, glowA: 0.4 }) },
    { t: T_LAND + 0.06, d: 0.5, pass: 'split', tag: 'waves', fn: (g, lt, C) => g.wave({ x: C.x, y: C.y, lt, dur: 0.46, r0: 0.6, r1: 13.5, w0: 2, cols: [P.hot, P.mid, P.deep], kind: 'dash', n: 24, frac: 0.55, rot: lt * 2.4, split: true }) },
    // the ring of fire: runs outward, stands, burns down
    { t: T_LAND + 0.02, d: 2.3, pass: 'split', tag: 'aura', fn: (g, lt, C) => fireRing(g, lt, C) },
    // the fountain: fast, high, gold; and a flat spray along the floor
    { t: T_LAND, d: 0.8, pass: 'split', tag: 'sparks', fn: (g, lt, C) => g.parts({ x: C.x, y: C.y, z: 0.25, lt, n: 80, seed: C.seed + 22, shape: 'streak', speed: [3, 21], up: [10, 36], grav: 46, drag: 1.6, life: [0.3, 0.8], len: 0.045, size: [1, 2], cols: [P.core, P.core, P.hot, P.mid, P.deep], core: P.core, glow: P.hot, glowK: 0.7, rest: 0.25, split: true }) },
    { t: T_LAND, d: 0.5, pass: 'split', tag: 'sparks', fn: (g, lt, C) => g.parts({ x: C.x, y: C.y, z: 0.1, lt, n: 30, seed: C.seed + 23, shape: 'streak', speed: [14, 34], up: [0, 3], grav: 10, drag: 4, ysq: 0.62, life: [0.15, 0.4], len: 0.03, cols: [P.core, P.hot, P.mid], core: P.core, split: true }) },
    { t: T_LAND, d: 0.7, pass: 'split', tag: 'energy', fn: (g, lt, C) => g.column({ x: C.hx, y: C.hy, lt, r: 1.6, h: 14, n: 34, seed: C.seed + 24, speed: 30, len: 12, k: lt < 0.4 ? 1 : 1 - sat((lt - 0.4) / 0.3), cols: FIRE, core: P.core, split: true }) },
    // heavy things: dark chunks and big embers thrown up that come down and bounce
    { t: T_LAND, d: 1.8, pass: 'split', tag: 'debris', fn: (g, lt, C) => g.parts({ x: C.x, y: C.y, lt, n: 14, seed: C.seed + 25, shape: 'chunk', r: [0.3, 1.8], z: 0.2, speed: [3, 13], up: [8, 22], grav: 46, rest: 0.28, life: [1.0, 1.7], cols: ['#1c0c06', '#120804', '#3a1a0c'], colMode: 'random', dark: '#0a0402', core: '#6a2c12', size: [1, 2], shadow: true, split: true }) },
    { t: T_LAND, d: 2.4, pass: 'split', tag: 'sparks', fn: (g, lt, C) => g.parts({ x: C.x, y: C.y, lt, n: 22, seed: C.seed + 26, shape: 'ember', r: [0.3, 1.6], z: 0.3, speed: [2, 9], up: [12, 26], grav: 22, rest: 0.4, life: [1.6, 2.4], size: 2, cols: [P.core, P.hot, P.mid, P.deep, P.dark], glow: P.mid, glowK: 0.8, split: true, fixed: true }) },
    { t: T_LAND + 0.02, d: 1.9, pass: 'split', tag: 'dust', fn: (g, lt, C) => g.dust({ x: C.x, y: C.y, lt, n: 22, seed: C.seed + 27, r0: [0.8, 1.6], r1: [5, 11], life: [0.9, 1.8], size: [3, 7], cols: SMOKE, alpha: 0.7, rise: 1.9, split: true }) },
    // after: embers rain down from the dark (the sky he left) and settle; the aura smoulders
    { t: 2.3, d: 2.6, pass: 'split', tag: 'sparks', fn: (g, lt, C) => g.parts({ x: C.x, y: C.y, lt, n: 36, seed: C.seed + 28, shape: 'ember', radial: false, r: [0.5, 8], z: [5, 15], up: [-4.2, -2.2], turb: 0.35, life: [1.2, 2.4], loop: 1.6, until: 1.0, size: [1, 2], cols: [P.core, P.hot, P.mid, P.deep, P.dark], glow: P.mid, split: true }) },
    // the scorch toward the rim: burnt along the floor where the fire ran, flames standing along it
    { t: T_LAND, d: 3.2, pass: 'ground', tag: 'ground', fn: (g, lt, C) => scorch(g, lt, C, false) },
    { t: T_LAND, d: 2.4, pass: 'back', tag: 'ground', fn: (g, lt, C) => groove(g, lt, C) },
    { t: T_LAND + 0.02, d: 1.5, pass: 'split', tag: 'aura', fn: (g, lt, C) => scorch(g, lt, C, true) },
  ],

  sounds: {
    // anticipation: the floor starts to burn under a low note
    'live.star.gather': (s) => {
      s.osc('sine', 52, 96, 0.85, { gain: 0.35, attack: 0.55 });
      s.noise(0.85, { type: 'bandpass', f0: 400, f1: 1700, q: 0.8, gain: 0.1, attack: 0.55 });
      s.crackle(0.85, { rate: 55, gain: 0.1, f0: 2500 });
      return 0.9;
    },
    // accumulation: ignition, the thrust, the whoosh up
    'live.star.leap': (s) => {
      s.noise(0.03, { type: 'highpass', f0: 3000, gain: 0.45, attack: 0.001 });
      s.sweep(300, 3800, 0.5, { gain: 0.22, q: 2, attack: 0.05 });
      s.osc('sine', 80, 210, 0.3, { gain: 0.5, attack: 0.004 });
      s.osc('sawtooth', 110, 330, 0.4, { gain: 0.04, attack: 0.05, lp: 1400 });
      s.crackle(0.5, { rate: 80, gain: 0.15, f0: 3000 });
      return 0.6;
    },
    // the hang: a held shimmer of high bells over a low note, almost no noise
    'live.star.hang': (s) => {
      s.bell(1568, 1.2, { gain: 0.06, index: 1.2, ratio: 2 });
      s.bell(2093, 1.2, { gain: 0.045, index: 1.0, ratio: 2, at: 0.08 });
      s.bell(2637, 1.1, { gain: 0.035, index: 0.9, ratio: 2, at: 0.16 });
      s.osc('sine', 110, 104, 0.9, { gain: 0.12, attack: 0.3 });
      return 1.3;
    },
    'live.star.fall': (s) => {
      s.sweep(3400, 300, 0.24, { gain: 0.18, q: 2, attack: 0.02 });
      s.osc('sine', 640, 110, 0.22, { gain: 0.1, attack: 0.01 });
      return 0.26;
    },
    // climax: crack, boom, a fire's whump and the rubble, a star's ring on top
    'live.star.land': (s) => {
      s.noise(0.035, { type: 'highpass', f0: 2600, gain: 0.8, attack: 0.0005 });
      s.osc('sine', 100, 28, 1.0, { gain: 1.0, attack: 0.003 });
      s.osc('triangle', 180, 50, 0.35, { gain: 0.4, attack: 0.003 });
      s.noise(0.9, { type: 'lowpass', f0: 900, f1: 120, gain: 0.45, attack: 0.006 });
      s.noise(0.4, { type: 'bandpass', f0: 600, f1: 2400, q: 0.9, gain: 0.15, attack: 0.02, at: 0.02 });
      s.crackle(0.9, { rate: 70, gain: 0.25, f0: 2400, at: 0.04 });
      s.bell(2093, 0.9, { gain: 0.05, index: 1.0, ratio: 2, at: 0.05 });
      return 1.2;
    },
    // aftermath: embers ticking, fire breathing
    'live.star.embers': (s) => {
      s.noise(1.2, { type: 'bandpass', f0: 1500, f1: 900, q: 0.6, gain: 0.05, attack: 0.3 });
      s.crackle(1.2, { rate: 30, gain: 0.12, f0: 2000 });
      s.osc('sine', 55, 48, 0.8, { gain: 0.2, attack: 0.03 });
      return 1.3;
    },
  },
};
void ev;
