// UNCLE SAM's Awakening, "I WANT YOU FOR BASKETBALL: ZERO", with the real player (live/index.js plays it on the athlete;
// registered by index.js, script id = the Style id, length = the room's hold, AWAKEN.hold), and his live ultimate kit
// (registered from fx.js). No portrait, no likeness: the customised player himself is the recruiter.
// (q14) The idea: THE RECRUITER. A parade, not a power-up: a snare roll, three marching stomps in place (a bass drum and
// a small white star kicked up off every boot), the hat off in the weak hand and raised high on a bugle call while
// stars gather to it, the hat slapped back on - and THE POINT: he turns to the side he faces and the strong arm snaps
// straight out, and the stripes unroll along the floor from his boots to the recruit's spot, red and white, rippling
// like cloth, stars popping off the crests. A ring of white stars drops onto the spot: YOU. The top hat (his passive, Top Hat
// of Freedom) is a prop with volume and a shadow (hat.js), on his real head and in his real hand. Stars and stripes are
// shapes, never a flag: no canton, no pole, no eagle, no figures.
//
// Six phases (2.9 s = awakening.hold), a marching grid that stops dead:
//   ESTABLISHMENT 0 - 0.5    at attention: wide and low on him and the defender ('pair:defender', z 0.8), a snare
//                            roll, navy dark coming in
//   ANTICIPATION  0.5 - 1.15 the march in place: stomps at 0.55 (S), 0.80 (W), 1.05 (S), arms swinging; a bass drum,
//                            a white star off each boot, a small kick down; the camera tracks sideways like a parade
//   ESCALATION    1.15 - 1.72 the hat: the weak hand takes it (1.3), raises it overhead (1.5) on a bugle call; stars
//                            spiral in to the raised hat, the camera cranes up to it
//   CLIMAX        1.72 - 2.0 the hat slapped back on (1.72), THE POINT (1.8): the arm straight out, a hard push in on
//                            him, a crash and a drum; the stripes unroll 7 ft to the recruit's spot, the camera eases
//                            out along them
//   AFTERMATH     2.0 - 2.5  drafted: a ring of white stars drops on the spot and turns; the title; the arm holds
//   RETURN        2.5 - 2.9  the arm down, the stripes roll away, light and camera home
import { sat, lerp, EASE } from '../../live/kit.js';
import { PPF, HZ } from '../../../config.js';
import { drawHat, star5 } from './hat.js';

const P = { core: '#ffffff', red: '#d8283a', deep: '#8e1324', white: '#f6f6f2', blue: '#2a4fd0', navy: '#142a6e', ink: '#0a0c18', pale: '#e8ecf8', gold: '#f0c24a', dust: '#9a948a' };
const HOLD = 'hold';
const MARCH = [0.55, 0.8, 1.05];
const T_REACH = 1.18, T_DOFF = 1.3, T_SALUTE = 1.5, T_ON = 1.72, T_POINT = 1.8, T_DRAFT = 1.98, T_DOWN = 2.45, DUR = 2.9;

const J0 = {}, J1 = {}, J2 = {}, S0 = {}, F0 = {};
const jt = (C, name, out, z = 3) => (C.joint ? C.joint(name, out) : ((out.x = C.hx), (out.y = C.hy), (out.z = z), (out.px = C.hx * PPF), (out.py = (C.hy - z * HZ) * PPF), out));
const wx = (x) => Math.round(x * PPF), wy = (y, z = 0) => Math.round((y - z * HZ) * PPF);
const hash = (n) => { const s = Math.sin(n * 127.1 + 311.7) * 43758.5453; return s - Math.floor(s); };
// the man he drafts (the defender), or a spot in front of him
function foe(C, out) {
  const s = C.subject ? C.subject('defender', S0) : null;
  if (s && Number.isFinite(s.x) && Math.hypot(s.x - C.x, s.y - C.y) > 1.5 && Math.hypot(s.x - C.x, s.y - C.y) < 30) { out.x = s.x; out.y = s.y; out.ok = true; return out; }
  out.x = C.x + 7 * (C.m || 1); out.y = C.y; out.ok = false; return out;
}
// the recruit's spot: where he points - out to the side he faces, a few strides off, on the floor
const SPOT = 7;
function spot(C, out) { out.x = C.x + (C.m || 1) * SPOT; out.y = C.y + 0.4; out.ok = true; return out; }
// a five-pointed pixel star at a world point (feet), k = pixel scale
function star(g, x, y, z, col, a, k = 1) {
  if (a <= 0.03) return;
  // (q14 signal) a dark copy one step down-right under it (its edge), so a white star reads on the lit floor in grey too
  const c = g.c; c.globalAlpha = Math.round(Math.min(1, a) * 8) / 8; c.fillStyle = P.ink; star5(c, wx(x) + k, wy(y, z) + k, k); c.fillStyle = col; star5(c, wx(x), wy(y, z), k); c.globalAlpha = 1;
}
// the hat: on the head (the 'top' joint) or held by the brim in the weak hand; part 'shadow' (ground pass) or 'hat'
function hatAt(g, C, T, part) {
  const a = sat(T / 0.08) * (1 - sat((T - DUR + 0.06) / 0.06)), b = jt(C, 'base', J2, 0);
  let bx, by, lift = 0;
  if (T < T_DOFF || T >= T_ON) { const h = jt(C, 'top', J0, 6); bx = h.px; by = h.py + 2; }
  else { const h = jt(C, 'handW', J1, 6); bx = h.px; by = h.py - 1; lift = sat((T - T_DOFF) / 0.15) * (1 - sat((T - T_ON + 0.1) / 0.1)); }
  drawHat(g.c, bx, by, { s: 1, a, floorY: b.py + 1, lift, part });
}
// the stripes: seven bands, red and white, from (ax, ay) toward (bx, by), unrolled to u, rippling like cloth
function stripes(g, ax, ay, bx, by, u, a, T, n = 7, half = 1.05, flare = 1, bw = 2) {
  if (u <= 0.01 || a <= 0.02) return;
  const L = Math.hypot(bx - ax, by - ay) || 1, ux = (bx - ax) / L, uy = (by - ay) / L, nx = -uy, ny = ux, segs = 16;
  for (let i = 0; i < n; i++) {
    const off = -half + (2 * half * i) / (n - 1), col = i % 2 ? P.white : P.red;
    let px = 0, py = 0;
    for (let s = 0; s <= segs; s++) {
      const d = (s / segs) * L * u, rip = 0.16 * Math.sin(d * 1.9 - T * 10 + i * 0.35) * sat(d / 1.5), w = off * (0.55 + 0.45 * sat(d / 2)) * (1 + (flare - 1) * (d / L));
      const x = ax + ux * d + nx * (w + rip), y = ay + uy * d + ny * (w + rip);
      if (s) g.floorLine({ x0: px, y0: py, x1: x, y1: y, u: 1, col, w: bw, alpha: a * (i % 2 ? 0.8 : 0.9) });
      px = x; py = y;
    }
  }
  // the unrolling edge: a white crease
  const d = L * u, ex = ax + ux * d, ey = ay + uy * d;
  const hf = half * flare; if (u < 0.999) g.floorLine({ x0: ex - nx * hf, y0: ey - ny * hf, x1: ex + nx * hf, y1: ey + ny * hf, u: 1, col: P.core, w: 1, alpha: a });
}

export default {
  id: 'unclesam', name: 'unclesam.iWantYou', dur: DUR, tail: 1.6, pal: P,
  title: { t: T_DRAFT + 0.04, d: 0.62, text: 'AMERICA NEEDS US!', scale: 2, y: 0.8, pal: [P.white, P.red], bar: P.navy },

  // ---------------------------------------------------------------- the body: at attention, the march, the hat, the point
  body: {
    face: [[0, 0.3], [0.5, 0.25, 'io'], [T_REACH, 0.35, 'io'], [T_SALUTE, 0.45, 'io'], [T_ON, 0.3, 'io'], [T_POINT, 1.1, 'snap'], [T_DOWN, 1.05], [DUR, 0.25, 'io']],
    crouch: [[0, 0.05], [MARCH[0] - 0.08, 0.02, 'io'], [MARCH[0], 0.16, 'snap'], [MARCH[1] - 0.08, 0.04, 'io'], [MARCH[1], 0.16, 'snap'], [MARCH[2] - 0.08, 0.04, 'io'], [MARCH[2], 0.18, 'snap'],
      [T_DOFF, 0.06, 'io'], [T_SALUTE, 0.0, 'io'], [T_ON, 0.12, 'snap'], [T_POINT, 0.3, 'snap'], [T_DRAFT, 0.22, 'out3'], [T_DOWN, 0.2], [DUR, 0.05, 'io']],
    lf: [[0, 0], [T_SALUTE, -0.08, 'io'], [T_ON, 0.02, 'snap'], [T_POINT, 0.32, 'snap'], [T_DOWN, 0.25], [DUR, 0, 'io']],
    lr: [[0, 0], [MARCH[0], 0.06, 'snap'], [MARCH[1], -0.06, 'snap'], [MARCH[2], 0.06, 'snap'], [T_DOFF, -0.05, 'io'], [T_SALUTE, -0.1, 'io'], [T_POINT, 0, 'snap'], [DUR, 0]],
    twist: [[0, 0], [MARCH[0], 0.08, 'snap'], [MARCH[1], -0.08, 'snap'], [MARCH[2], 0.08, 'snap'], [T_SALUTE, -0.15, 'io'], [T_ON + 0.04, -0.25, 'io'], [T_POINT, 0.3, 'snap'], [T_DOWN, 0.2], [DUR, 0, 'io']],
    nod: [[0, -0.05], [MARCH[2], 0, 'io'], [T_SALUTE, -0.18, 'io'], [T_ON, 0.08, 'snap'], [T_POINT, -0.05, 'snap'], [T_DOWN, -0.05], [DUR, 0, 'io']],
    wide: [[0, 0.2], [0.5, 0.2], [T_ON, 0.25, 'io'], [T_POINT, 0.75, 'snap'], [T_DOWN, 0.65], [DUR, 0.3, 'io']],
    hip: [[0, 0], [MARCH[0], 0.1, 'snap'], [MARCH[1], -0.1, 'snap'], [MARCH[2], 0.1, 'snap'], [T_DOFF, 0, 'io'], [T_POINT, 0.25, 'snap'], [T_DOWN, 0.15], [DUR, 0, 'io']], hipLag: 0.05,
    jit: [[0, 0], [DUR, 0]],
    ballOn: [[0, 0]],
    // the strong arm: swinging with the march, cocked back under the hat-slap, then THE POINT - straight out, shoulder high
    hS: [[0, [0.15, 0.4, -1.9]], [0.45, [0.1, 0.4, -1.9], 'io'],
      [MARCH[0], [-0.3, 0.4, -1.65], 'snap'], [MARCH[1], [0.55, 0.4, -1.35], 'io'], [MARCH[2], [-0.3, 0.4, -1.65], 'io'],
      [T_DOFF, [0.1, 0.5, -1.7], 'io'], [T_SALUTE, [0.05, 0.5, -1.75], 'io'], [T_ON, [-0.35, 0.55, -0.5], 'io'],
      [T_POINT, [1.8, 0.05, 0.35], 'snap'], [T_DRAFT, [1.75, 0.05, 0.38], 'out3'], [T_DOWN, [1.68, 0.08, 0.3]],
      [2.7, [0.25, 0.45, -1.7], 'io'], [DUR, [0.15, 0.4, -1.9], 'io']],
    // the weak arm: swinging with the march, up to the brim, the hat raised overhead, back down onto the head, to the hip
    hW: [[0, [0.15, 0.4, -1.9]], [0.45, [0.1, 0.4, -1.9], 'io'],
      [MARCH[0], [0.55, 0.4, -1.35], 'snap'], [MARCH[1], [-0.3, 0.4, -1.65], 'io'], [MARCH[2], [0.55, 0.4, -1.35], 'io'],
      [T_REACH, [0.25, 0.25, 0.4], 'io'], [T_DOFF, [0.15, 0.12, 1.15], 'out'], [1.4, [0.0, 0.3, 2.2], 'io'], [T_SALUTE, [-0.1, 0.35, 2.6], 'back'],
      [1.62, [-0.1, 0.4, 2.5], 'io'], [T_ON - 0.02, [0.15, 0.12, 1.15], 'in'], [T_ON, [0.15, 0.12, 1.05], 'snap'],
      [T_POINT + 0.06, [0.2, 0.3, 0.2], 'io'], [2.1, [0.05, 0.6, -1.35], 'io'], [T_DOWN, [0.05, 0.6, -1.4]], [DUR, [0.15, 0.4, -1.9], 'io']],
    pS: [[0, 0], [T_ON, 0], [T_POINT, 1, 'snap'], [T_DOWN, 1], [DUR, 0]], pW: [[0, 0], [T_REACH, 1], [T_ON + 0.1, 1], [T_POINT + 0.1, 0], [DUR, 0]],
    // the boots: knee up, stamp; the lunge into the point; one step home
    fS: [[0, [0.05, 0.42, 0]], [0.38, [0.1, 0.42, 0]], [0.47, [0.3, 0.45, 0.55], 'out'], [MARCH[0], [0.1, 0.45, 0], 'snap'],
      [0.88, [0.1, 0.45, 0]], [0.97, [0.3, 0.45, 0.55], 'out'], [MARCH[2], [0.1, 0.45, 0], 'snap'],
      [T_ON, [0.1, 0.45, 0]], [1.76, [0.4, 0.5, 0.3], 'out'], [T_POINT, [0.7, 0.55, 0], 'snap'],
      [2.55, [0.7, 0.55, 0]], [2.66, [0.35, 0.5, 0.3], 'io'], [2.74, [0.05, 0.42, 0], 'snap'], [DUR, [0.05, 0.42, 0]]],
    fW: [[0, [-0.05, 0.42, 0]], [0.63, [-0.05, 0.42, 0]], [0.72, [0.2, 0.45, 0.55], 'out'], [MARCH[1], [-0.05, 0.45, 0], 'snap'],
      [T_POINT, [-0.05, 0.45, 0]], [T_POINT + 0.04, [-0.3, 0.5, 0], 'io'], [DUR, [-0.05, 0.42, 0], 'io']],
    fSon: [[0, 0], [0.12, 1], [2.82, 1], [DUR, 0]], fWon: [[0, 0], [0.12, 1], [2.82, 1], [DUR, 0]],
  },

  // ---------------------------------------------------------------- the camera: a parade track, a crane to the hat, a cut
  lens: {
    follow: 0.8, followZ: 0.35,
    z: [[0, 1], [0.3, 0.8, 'crit'], [0.5, 0.82], [0.62, 1.02, 'io'], [1.12, 1.12, 'lin'], [T_DOFF, 1.3, 'io'], [T_SALUTE, 1.5, 'io'], [T_ON, 1.55], [T_POINT, 1.7, 'snap'], [T_DRAFT, 1.2, 'out3'], [T_DOWN, 1.15], [2.78, 1, 'io'], [DUR, 1]],
    target: [[0, 'hero'], [0.3, 'pair:defender', 'crit'], [0.5, 'pair:defender'], [0.62, 'hero', 'io'], [T_ON, 'hero'], [DUR - 0.05, 'hero']],
    ox: [[0, 0], [0.55, 0], [0.62, -0.05, 'io'], [1.12, 0.05, 'lin'], [T_DOFF, 0, 'io'], [T_POINT - 0.01, 0], [T_DRAFT, 0.16, 'out3'], [T_DOWN, 0.16], [2.8, 0, 'io'], [DUR, 0]],
    oy: [[0, 0], [DUR, 0]], roll: [[0, 0], [DUR, 0]],
    fz: [[0, 3], [0.5, 3], [0.62, 2.4, 'io'], [1.12, 2.4], [T_DOFF, 4.4, 'io'], [T_SALUTE, 5.8, 'io'], [T_ON, 5.4], [T_POINT, 4.4, 'snap'], [T_DRAFT, 3, 'out3'], [DUR, 3, 'io']],
  },
  shake: [],
  kick: [...MARCH.map((t, i) => ({ t, amp: 1 + i * 0.25, dir: 'down', f: 14 })), { t: T_ON, amp: 0.9, dir: 'down', f: 16 }, { t: T_POINT, amp: 3.4, dir: 'back', f: 10, damp: 0.5 }],

  // ---------------------------------------------------------------- light: navy dusk, a white rim, the floor lit at the cut
  stage: {
    col: '#070a1a',
    // thin bars held through the whole run: the HUD steps aside on the bars too, so it no longer shows for a frame
    // where the zoom passes through 1 - 1.12 (its fade ramp) between the pull-out and the push-in (review r3)
    bars: [[0, 0], [0.22, 0.04, 'io'], [DUR - 0.2, 0.04], [DUR - 0.04, 0, 'io']],
    dark: [[0, 0], [0.3, 0.42, 'io'], [1.12, 0.52, 'io'], [T_SALUTE, 0.74, 'io'], [T_ON, 0.74], [T_POINT, 0.46, HOLD], [T_DOWN, 0.42], [DUR - 0.05, 0, 'io']],
    pool: [[0, 90], [0.3, 64], [1.12, 46, 'io'], [T_SALUTE, 30, 'io'], [T_ON, 30], [T_POINT, 80, HOLD], [DUR, 90]],
    rimCol: P.pale, rim: [[0, 0], [0.4, 0.45], [T_SALUTE, 1, 'io'], [T_ON, 1], [T_POINT, 0.7, HOLD], [T_DOWN, 0.4], [DUR - 0.05, 0]],
    floorCol: P.blue, floor: [[0, 0], [0.4, 0.22], [T_ON, 0.3], [T_POINT, 0.45, HOLD], [T_DOWN, 0.25], [DUR, 0]],
    floorR: [[0, 2.6], [T_ON, 2.6], [T_POINT, 3.4, HOLD], [DUR, 3]],
    vignCol: '#04061a', vign: [[0, 0], [0.3, 0.45], [T_SALUTE, 0.65, 'io'], [T_ON, 0.65], [T_POINT, 0.4, HOLD], [DUR - 0.05, 0, 'io']],
  },
  aura: {
    k: [[0, 0], [T_POINT - 0.01, 0], [T_POINT, 0.1, HOLD], [T_DOWN, 0.05], [DUR - 0.05, 0, 'io']],
    h: 5, amp: 0.3, speed: 0.6, side: 1, w: 1, alpha: 0.5, cols: [P.core, P.pale, P.red, P.navy],
  },
  // every stamp of a boot: a scuff, a little parade-ground dust, and a white star kicked up off the boot
  plant: { fx: [{ t: 0, d: 0.6, pass: 'split', tag: 'sparks', fn: (g, lt, C, it) => {
    const T = it.plant?.t ?? 0, big = T < T_POINT + 0.1 && T > 0.4, a = 1 - sat(lt / 0.45);
    g.parts({ x: it.x, y: it.y, z: 0.05, lt, n: big ? 6 : 3, seed: C.seed + 50 + ((it.plant?.i | 0) * 7), shape: 'px', speed: [0.8, 2], up: [0.3, 1], grav: 5, drag: 2, life: [0.25, 0.4], size: 1, cols: [P.dust, '#6c675f'], split: true });
    if (!big) return;
    const u = EASE.out3(sat(lt / 0.4)), side = it.foot === 'S' ? 1 : -1;
    star(g, it.x + side * 0.25 * (C.m || 1) * u, it.y + 0.05, 0.3 + 2.2 * u, lt < 0.05 ? P.core : P.white, a, 2);
    g.ring({ x: it.x, y: it.y, r: 0.2 + 0.7 * EASE.out3(sat(lt / 0.2)), w: 1, col: P.white, alpha: 0.6 * (1 - sat(lt / 0.3)) });
  } }] },
  cues: [
    { t: 0.02, sfx: 'live.unclesam.snare', v: 0.8 },
    ...MARCH.map((t, i) => ({ t, sfx: 'live.unclesam.stomp', v: 0.8 + i * 0.1, pitch: 1 + i * 0.03 })),
    { t: T_REACH, sfx: 'live.unclesam.doff', v: 0.7 },
    { t: 1.36, sfx: 'live.unclesam.bugle', v: 0.85 },
    { t: T_ON, sfx: 'live.unclesam.hat', v: 0.8 },
    { t: T_POINT, sfx: 'live.unclesam.point', v: 1 },
    { t: T_DRAFT, sfx: 'live.unclesam.drafted', v: 0.7 },
    { t: 2.62, sfx: 'live.unclesam.settle', v: 0.5 },
  ],

  fx: [
    // -- the hat: its shadow on the floor (ground) and the hat itself (front), on the head or in the hand, the whole time
    { t: 0, d: DUR, pass: 'ground', tag: 'props', fn: (g, lt, C) => hatAt(g, C, lt, 'shadow') },
    { t: 0, d: DUR, pass: 'front', tag: 'props', fn: (g, lt, C) => hatAt(g, C, lt, 'hat') },
    // -- the man in front of him under a cold light while he sizes him up (out by the salute)
    { t: 0.25, d: 1.1, pass: 'ground', tag: 'light', fn: (g, lt, C) => { const f = foe(C, F0); if (!f.ok) return; g.floorLight(f.x, f.y, 2, P.pale, 0.2 * sat(lt / 0.3) * (1 - sat((lt - 0.8) / 0.3))); } },
    // -- the recruit's spot lit once he points (where YOU stand)
    { t: T_POINT, d: DUR - T_POINT - 0.05, pass: 'ground', tag: 'light', fn: (g, lt, C) => { const f = spot(C, F0), T = T_POINT + lt; g.floorLight(f.x, f.y, 2.2, '#9fb4ff', 0.3 * sat(lt / 0.2) * (1 - sat((T - T_DOWN) / 0.35))); } },
    // -- the salute: stars spiral in to the raised hat
    { t: T_DOFF + 0.06, d: T_ON - T_DOFF - 0.04, pass: 'front', tag: 'sparks', fn: (g, lt, C) => {
      const h = jt(C, 'handW', J1, 6), T = T_DOFF + 0.06 + lt, out = 1 - sat((T - T_ON + 0.12) / 0.1);
      for (let i = 0; i < 9; i++) {
        const p = (lt * 2.4 + i / 9) % 1, r = 4.6 * Math.pow(1 - p, 1.6), a0 = hash(i) * 6.283 + lt * 2.2, k = sat(p * 5) * (1 - sat((p - 0.86) / 0.14)) * out * sat(lt / 0.12);
        star(g, h.x + Math.cos(a0) * r, h.y + Math.sin(a0) * r * 0.5, h.z + 0.9 + (1 - p) * 1.4, i % 3 ? P.white : P.gold, k, p < 0.5 ? 2 : 1);
      }
    } },
    { t: T_SALUTE - 0.04, d: 0.3, pass: 'front', tag: 'light', fn: (g, lt, C) => { const h = jt(C, 'handW', J1, 6); g.glint({ x: h.x, y: h.y, z: h.z + 1.3, lt, dur: 0.26, r: 3, col: P.core, glow: P.pale }); } },
    // -- the hat back on: a small puff of dust off the brim
    { t: T_ON, d: 0.35, pass: 'split', tag: 'sparks', fn: (g, lt, C) => { const h = jt(C, 'top', J0, 6); g.parts({ x: h.x, y: h.y, z: h.z + 0.1, lt, n: 5, seed: C.seed + 20, shape: 'px', speed: [1, 2.2], up: [-0.2, 0.4], grav: 3, drag: 3, life: [0.2, 0.3], size: 1, cols: [P.pale, P.dust], split: true }); } },
    // -- THE POINT: a tick of light at the fingertip
    { t: T_POINT, d: 0.3, pass: 'front', tag: 'light', fn: (g, lt, C) => { const h = jt(C, 'handS', J0, 4); g.glint({ x: h.x, y: h.y, z: h.z, lt, dur: 0.25, r: 4, col: P.core, glow: P.red }); } },
    // -- (q14 signal) THE PARADE GROUND: each stomp of the march lays the stripes down a stride further behind him, to
    // his boots (a parade carpet he stands at the head of); the point then unrolls them on ahead to the recruit
    { t: MARCH[0], d: DUR - MARCH[0] - 0.04, pass: 'ground', tag: 'ground', fn: (g, lt, C) => {
      const T = MARCH[0] + lt, m = C.m || 1;
      let L = 0; for (let i = 0; i < MARCH.length; i++) L += 2.2 * EASE.out3(sat((T - MARCH[i]) / 0.14));
      const a = 0.95 * (1 - EASE.io(sat((T - T_DOWN - 0.05) / 0.35)));
      if (L < 0.1) return;
      stripes(g, C.x + m * 0.5, C.y + 0.15, C.x + m * 0.5 - m * L, C.y + 0.15, 1, a, T, 7, 1.3, 1, 4);
    } },
    // -- THE STRIPES: from his boots to the drafted man's feet, unrolling, rippling; rolled away in the return
    { t: T_POINT, d: DUR - T_POINT - 0.04, pass: 'ground', tag: 'ground', fn: (g, lt, C) => {
      const f = spot(C, F0), T = T_POINT + lt, m = C.m || 1, ex = f.x - m * 1.3, ey = f.y;
      const u = EASE.out3(sat(lt / 0.22)) * (1 - EASE.io(sat((T - T_DOWN - 0.05) / 0.35)));
      stripes(g, C.x + m * 0.5, C.y + 0.15, ex, ey, u, 0.95 * (1 - sat((T - DUR + 0.2) / 0.16)), T, 7, 1.3, 1.5, 4);
    } },
    // -- stars popping off the crests as the stripes pass under them
    { t: T_POINT, d: 0.9, pass: 'split', tag: 'sparks', fn: (g, lt, C) => {
      const f = spot(C, F0), L = Math.hypot(f.x - C.x, f.y - C.y) || 1, ux = (f.x - C.x) / L, uy = (f.y - C.y) / L;
      for (let j = 0; j < 6; j++) {
        const s = (j + 1) / 7, t0 = Math.max(0, Math.log(1 - Math.min(0.999, s)) / -6) * 0.22 * 0.6, q = lt - t0;     // (when the unroll passes s)
        if (q < 0) continue;
        const u = EASE.out3(sat(q / 0.45)), side = j % 2 ? 1 : -1, x = C.x + ux * L * s * 0.8 - uy * side * (0.5 + 0.5 * s), y = C.y + 0.2 + uy * L * s * 0.8 + ux * side * (0.5 + 0.5 * s);
        star(g, x, y, 0.2 + 2.6 * u, q < 0.05 ? P.core : P.white, 1 - sat((q - 0.25) / 0.3), 2);
      }
    } },
    // -- YOU: white stars drop in a ring on the recruit's spot at the end of the stripes and turn
    { t: T_DRAFT, d: DUR - T_DRAFT - 0.05, pass: 'split', tag: 'sparks', fn: (g, lt, C) => {
      const f = spot(C, F0), T = T_DRAFT + lt, out = 1 - sat((T - 2.6) / 0.22);
      for (let i = 0; i < 7; i++) {
        const q = sat((lt - i * 0.035) / 0.22), a0 = (i / 7) * 6.283 + lt * 1.4, z = lerp(3.2, 0.25, EASE.out3(q));
        star(g, f.x + Math.cos(a0) * 1.8, f.y + Math.sin(a0) * 1.0, z, q < 1 && q > 0.9 ? P.core : P.white, (q > 0 ? 1 : 0) * out, 2);
      }
    } },
    { t: T_DRAFT + 0.2, d: 0.5, pass: 'ground', tag: 'waves', fn: (g, lt, C) => { const f = spot(C, F0); g.ring({ x: f.x, y: f.y, r: 1.4 + 0.5 * EASE.out3(sat(lt / 0.3)), w: 1, col: P.white, alpha: 0.7 * (1 - sat(lt / 0.5)) }); } },
  ],

  // a parade band, original: snare, bass drum, a bugle, a crash cymbal, cloth and felt
  sounds: {
    // a snare roll building in: fast taps of bright noise, quiet to loud
    'live.unclesam.snare': (s) => { for (let i = 0; i < 16; i++) { const at = i * 0.028, g = 0.04 + 0.12 * (i / 15); s.noise(0.03, { type: 'bandpass', f0: 2600, q: 1.2, gain: g, at, attack: 0.001 }); s.noise(0.02, { type: 'lowpass', f0: 400, gain: g * 0.4, at }); } return 0.5; },
    // a stamp: a bass drum, a snare rim, a boot on wood
    'live.unclesam.stomp': (s) => { s.osc('sine', 95, 42, 0.22, { gain: 0.55, attack: 0.002 }); s.noise(0.06, { type: 'bandpass', f0: 1900, q: 1.4, gain: 0.22, attack: 0.001 }); s.noise(0.03, { type: 'lowpass', f0: 500, gain: 0.25, at: 0.004 }); return 0.25; },
    // the hat lifted: a cloth flutter (short noise puffs through a moving band)
    'live.unclesam.doff': (s) => { for (let i = 0; i < 5; i++) s.noise(0.04, { type: 'bandpass', f0: 900 + i * 180, q: 1.5, gain: 0.05, at: i * 0.035, attack: 0.008 }); return 0.22; },
    // the bugle: a four-note call on the open notes (G C E G), a bright reed through a low-pass, the last note held
    'live.unclesam.bugle': (s) => {
      [[392, 0, 0.09], [523, 0.1, 0.09], [659, 0.2, 0.09], [784, 0.3, 0.3]].forEach(([f, at, d]) => { s.osc('sawtooth', f * 0.995, f, d, { gain: 0.05, lp: 2400, at, attack: 0.012 }); s.osc('triangle', f, f, d, { gain: 0.04, at, attack: 0.01 }); });
      return 0.62;
    },
    // the hat back on: a felt thump
    'live.unclesam.hat': (s) => { s.noise(0.05, { type: 'lowpass', f0: 700, gain: 0.25, attack: 0.001 }); s.osc('sine', 170, 110, 0.07, { gain: 0.2 }); return 0.08; },
    // THE POINT: bass drum and crash cymbal together, the bugle's top note again, held
    'live.unclesam.point': (s) => {
      s.osc('sine', 100, 38, 0.4, { gain: 0.75, attack: 0.002 });
      s.noise(1.1, { type: 'highpass', f0: 5200, gain: 0.16, attack: 0.002 }); s.metal(420, 0.9, { gain: 0.07 });
      s.osc('sawtooth', 784, 784, 0.55, { gain: 0.05, lp: 2600, at: 0.02, attack: 0.015 }); s.osc('triangle', 1046, 1046, 0.5, { gain: 0.025, at: 0.03 });
      return 1.1;
    },
    // drafted: three glockenspiel pings, high
    'live.unclesam.drafted': (s) => { [1568, 2093, 2637].forEach((f, i) => s.bell(f, 0.4, { gain: 0.05, at: i * 0.07 })); return 0.6; },
    // the settle: one snare tap and a soft drum
    'live.unclesam.settle': (s) => { s.noise(0.04, { type: 'bandpass', f0: 2400, q: 1.2, gain: 0.08, attack: 0.001 }); s.osc('sine', 80, 45, 0.18, { gain: 0.25, at: 0.01 }); return 0.2; },
  },
};

// ---------------------------------------------------------------- his live ultimate (Freedom!): the parade on the move
const it = (t, d, pass, fn, tag) => ({ t, d, pass, fn, tag });
export function ultKit() {
  return {
    stage: { dark: 0.4, pool: 48, rim: 0.7, rimCol: P.pale, floor: 0.25, floorCol: P.blue },
    trail: { col: P.pale, tint: 0.6, life: 0.26, alpha: 0.35 },
    fx: [
      // a slow crown of small white stars turning over his hat while the stage is his
      { t: 0, pass: 'front', tag: 'sparks', fn: (g, lt, C) => { if (C.env < 0.05) return; const h = jt(C, 'top', J0, 6); for (let i = 0; i < 5; i++) { const a0 = (i / 5) * 6.283 + lt * 1.1; star(g, h.x + Math.cos(a0) * 0.9, h.y + Math.sin(a0) * 0.35, h.z + 1.9 + Math.sin(a0) * 0.12, P.white, 0.8 * C.env * (0.6 + 0.4 * Math.sin(a0)), 1); } } },
    ],
    // the start: a short run of stripes laid under him, stars kicked up
    start: () => [
      it(0, 0.8, 'ground', (g, lt, C, b) => { const m = C.m || 1, u = EASE.out3(sat(lt / 0.2)); stripes(g, b.x - m * 1.2, b.y, b.x + m * 2.4, b.y, u, 0.85 * (1 - sat((lt - 0.4) / 0.4)), lt * 2, 5, 0.6); }, 'ground'),
      it(0, 0.6, 'split', (g, lt, C, b) => { for (let i = 0; i < 5; i++) { const u = EASE.out3(sat((lt - i * 0.04) / 0.4)), a0 = hash(b.seed + i) * 6.283; star(g, b.x + Math.cos(a0) * 1.2 * u, b.y + Math.sin(a0) * 0.6 * u, 0.3 + 2.4 * u, P.white, (u > 0 ? 1 : 0) * (1 - sat((lt - 0.3) / 0.3)), 1); } }, 'sparks'),
    ],
    // a step: a stamp - a star off the boot, a scuff of dust
    step: () => [it(0, 0.5, 'split', (g, lt, C, b) => { const u = EASE.out3(sat(lt / 0.35)); star(g, b.x, b.y, 0.3 + 1.4 * u, P.white, 1 - sat((lt - 0.2) / 0.3), 1); g.parts({ x: b.x, y: b.y, z: 0.05, lt, n: 4, seed: b.seed + 2, shape: 'px', speed: [0.8, 2], up: [0.3, 1], grav: 5, drag: 2, life: [0.2, 0.35], size: 1, cols: [P.dust, '#6c675f'], split: true }); }, 'sparks')],
    // a hit: a big star at the contact with a red and a white ring
    hit: () => [
      it(0, 0.35, 'front', (g, lt, C, b) => { star(g, b.x, b.y, (b.z || 0) + 2.4, lt < 0.06 ? P.core : P.white, 1 - sat((lt - 0.15) / 0.2), 2); }, 'light'),
      it(0, 0.4, 'ground', (g, lt, C, b) => { const u = EASE.out3(sat(lt / 0.3)), a = 1 - sat(lt / 0.4); g.ring({ x: b.x, y: b.y, r: 0.4 + 1.2 * u, w: 2, col: P.red, alpha: 0.8 * a }); g.ring({ x: b.x, y: b.y, r: 0.3 + 0.9 * u, w: 1, col: P.white, alpha: 0.9 * a }); }, 'waves'),
    ],
    // the finish: a ticker-tape parade - red, white and blue paper fluttering down over the place, stars rising out of it,
    // the stripes fanned out on the floor
    finish: () => [
      it(0, 2.0, 'split', (g, lt, C, b) => g.parts({ x: b.x, y: b.y, z: [6, 11], r: [0.2, 3.4], radial: false, lt, n: 34, seed: b.seed + 7, shape: 'card', spin: 7, speed: [0.2, 0.8], up: [-0.3, 0.3], grav: 2.2, drag: 3, life: [1.6, 2.0], size: [2, 3], cols: [P.red, P.white, P.blue, P.white], colMode: 'random', back: P.pale, alphaC: [0, 1, 1, 1, 0.8, 0], split: true }), 'sparks'),
      it(0.05, 1.2, 'split', (g, lt, C, b) => { for (let i = 0; i < 6; i++) { const q = sat((lt - i * 0.06) / 0.9), a0 = hash(b.seed + 30 + i) * 6.283, r = 0.6 + 1.6 * hash(b.seed + 40 + i); star(g, b.x + Math.cos(a0) * r, b.y + Math.sin(a0) * r * 0.5, 0.5 + 5 * EASE.out3(q), P.white, (q > 0 ? 1 : 0) * (1 - sat((q - 0.6) / 0.4)), 1); } }, 'sparks'),
      it(0, 1.3, 'ground', (g, lt, C, b) => { const u = EASE.out3(sat(lt / 0.3)), a = 0.85 * (1 - sat((lt - 0.8) / 0.5)), m = C.m || 1; for (let k = -1; k <= 1; k++) { const an = (m > 0 ? 0 : Math.PI) + k * 0.55; stripes(g, b.x, b.y, b.x + Math.cos(an) * 4, b.y + Math.sin(an) * 2.4, u, a, lt + k, 5, 0.45); } }, 'ground'),
    ],
    // a blink: the stripes laid along the line he crossed
    dash: () => [it(0, 0.7, 'ground', (g, lt, C, b) => stripes(g, b.x, b.y, b.x1, b.y1, EASE.out3(sat(lt / 0.15)), 0.85 * (1 - sat((lt - 0.3) / 0.4)), lt * 2, 5, 0.5), 'ground')],
  };
}
