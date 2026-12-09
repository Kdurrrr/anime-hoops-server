// GHOUL's Awakening with the real player (live/index.js plays it on the athlete himself), and his live ultimate kit.
// (q14) The idea: A BODY THAT HUNTS. He does not charge up - he stalks. The footage (Xfp8qbrhZDo 4:07-4:17): a high
// wide shot, the player crouched, a solid dark-red silhouette of him on a white page, a black-red eruption, four
// red-black segmented kagune fanning out of his lower back and curling, then the low shot of him with them spread.
// Ours keeps that order on the real body: he stalks two steps toward the defender on a heartbeat, doubles over with
// hunger, the world drains to red-black around him (the footage's red-on-white page, turned so he keeps his colours),
// then the spine arches and the four kagune burst
// out of the lower back (drawn from his real hip joint every frame: tapering, segmented, red and black, no head, no
// eyes - limbs, not a creature), and he drops into a predator's crouch with the tips turned on the defender.
//
// Six phases (3.0 s = awakening.hold):
//   ESTABLISHMENT 0 - 0.5    wide and tilted on him and his prey ('pair:defender', z 0.82, a dutch roll); a breath
//   ANTICIPATION  0.5 - 1.25 the stalk: low, two prowling steps (real foot plants: a soft thud, dark dust), the hips
//                            rolling, the hands low and clawed; the camera steps in with each plant; the heart quickens
//   ESCALATION    1.25 - 1.6  the hunger: doubled over, a shudder, red drawn into the lower back, the floor creeps;
//                            1.6 - 1.74 the spine arches: the world drains to red-black (the predator's sight; he keeps
//                            his colours), the kagune bursting
//   CLIMAX        1.74       the four kagune whip out half again as long, filling the frame over the red-black world,
//                            four segmented welts are struck into the floor round him; the camera pulls BACK to hold them
//                            (not a punch-in), one upward kick, black-red flecks (no flat frames, no radial lines)
//   AFTERMATH     1.85 - 2.55 a predator's crouch; the kagune curl and turn their tips on the defender; spider-lily
//                            petals drift; the frame opens on predator and prey; the title
//   RETURN        2.55 - 3.0 the kagune draw back into him; the body, light and camera home
import { sat, lerp, EASE } from '../../live/kit.js';
import { tendril, FOUR } from './kagune.js';

const P = { core: '#f5e8ef', red: '#ff325a', crimson: '#b50932', burg: '#43091b', black: '#100b12', page: '#f2ece4', lily: '#e01848', ink: '#0a0407' };
const T_STEP1 = 0.78, T_STEP2 = 1.08, T_HUNGER = 1.25, T_ERUPT = 1.6, T_HIT = 1.74, T_SET = 2.05, T_AIM = 2.2, T_BACK = 2.55, T_END = 3.0;
const HOLD = 'hold';
const REST = [0.2, 0.5, -1.9];
const CLAW = [0.5, 0.85, -2.25];
const J = {}, F = {};
const SMOKE = ['#5a2030', '#2a0a14', '#120509'];

// the root (the lower back: the real hip joint this frame), else a point on the body
function root(C, out) {
  if (C.joint) { C.joint('body', out); out.z = Math.max(1.6, out.z - 0.15); return out; }
  out.x = C.hx; out.y = C.hy; out.z = 2.6 + (C.hz || 0); return out;
}
function foeOf(C, out) {
  let best = null, bd = Infinity;
  for (const a of (C.foes ? C.foes() : [])) { const d = Math.hypot(a.pos.x - C.x, a.pos.y - C.y); if (d > 1 && d < bd) { bd = d; best = a; } }
  if (best && bd < 30) { out.x = best.pos.x; out.y = best.pos.y; out.ok = true; } else { out.x = C.x + 6 * (C.m || 1); out.y = C.y; out.ok = false; }
  return out;
}
// spider-lily petals: small red pixel pairs that drift down slowly round (x, y), turning as they fall (never blood)
function petals(g, x, y, lt, seed, n, life, a = 1, R = 4) {
  const c = g.c;
  for (let i = 0; i < n; i++) {
    const h = (k) => { const v = Math.sin((seed + i * 17 + k * 131) * 12.9898) * 43758.5453; return v - Math.floor(v); };
    const age = lt - h(1) * life * 0.4, L = life * (0.6 + 0.4 * h(2));
    if (age < 0 || age > L) continue;
    const ang = h(3) * Math.PI * 2, r = 0.5 + h(4) * R, px = x + Math.cos(ang) * r + Math.sin(age * 3 + h(5) * 6) * 0.4, py = y + Math.sin(ang) * r * 0.6;
    const pz = Math.max(0, (3 + h(6) * 5) - age * (2.2 + h(7) * 1.4)), turn = Math.sin(age * 9 + h(8) * 6) > 0;
    c.globalAlpha = a * (1 - Math.max(0, (age - L + 0.25) / 0.25));
    c.fillStyle = i % 3 ? P.lily : P.red;
    const X = Math.round(g.X(px)), Y = Math.round(g.Y(py, pz));
    if (turn) c.fillRect(X, Y, 2, 1); else c.fillRect(X, Y, 1, 2);
    if (i % 4 === 0) { c.fillStyle = P.core; c.fillRect(X, Y, 1, 1); }
  }
  c.globalAlpha = 1;
}
// THE CLIMAX's world: the predator's sight. Everything but him and his kagune drained and laid in red-black (a real
// 'saturation' fill, then a crimson 'multiply'), drawn before him so he keeps his own colours. k 0..1.
function hunger(g, k) {
  if (!(k > 0.02)) return;
  const c = g.c, cam = g.cam || { x: 0, y: 0 }, x0 = Math.floor(cam.x) - 2, y0 = Math.floor(cam.y) - 2, W = (g.W || 640) + 4, H = (g.H || 360) + 4;
  try {
    c.globalCompositeOperation = 'saturation'; c.globalAlpha = k; c.fillStyle = '#808080'; c.fillRect(x0, y0, W, H);
    c.globalCompositeOperation = 'multiply'; c.globalAlpha = 0.85 * k; c.fillStyle = '#ff2a48'; c.fillRect(x0, y0, W, H);
  } catch { /* (no blend modes: the dark wash alone) */ }
  c.globalCompositeOperation = 'source-over'; c.globalAlpha = 0.18 * k; c.fillStyle = P.ink; c.fillRect(x0, y0, W, H);
  c.globalAlpha = 1;
}
// the burst's marks: where each kagune struck the floor as it burst, a curling, SEGMENTED welt (the kagune's own
// segments pressed into the court: dark ridges across a red-cored track), not a straight line
function welts(g, C, lt) {
  const m = C.m || 1, u = Math.pow(sat(lt / 0.14), 0.6), a = 1 - sat((lt - 0.6) / 0.7);
  if (a <= 0.02) return;
  for (let i = 0; i < 4; i++) {
    const side = i < 2 ? -1 : 1, a0 = (m > 0 ? Math.PI : 0) + side * (i % 2 ? 1.25 : 0.55) * m, curl = side * 0.09 * m, L = 5.5 + 1.2 * (i % 2);
    let x = C.x + Math.cos(a0) * 0.9, y = C.y + Math.sin(a0) * 0.55, ang = a0;
    const n = Math.max(1, Math.floor(14 * u));
    for (let k = 0; k < n; k++) {
      const st = L / 14, nx = x + Math.cos(ang) * st, ny = y + Math.sin(ang) * st * 0.62, w = Math.max(1, Math.round(3 * (1 - k / 14)));
      g.lineW(x, y + 0.08, 0, nx, ny + 0.08, 0, P.black, w + 1, a);
      g.lineW(x, y, 0, nx, ny, 0, k < 3 && lt < 0.3 ? P.core : P.crimson, w, a);
      if (k % 2 === 0) { const px = -Math.sin(ang) * 0.32, py = Math.cos(ang) * 0.32 * 0.62; g.lineW(nx - px, ny - py, 0, nx + px, ny + py, 0, P.black, 1, a); }
      x = nx; y = ny; ang += curl * (1 + k * 0.12);
    }
  }
}
// how far out the kagune are at script time T (0 in him .. 1.08 the burst's overshoot .. 1 held .. 0 drawn back)
const growAt = (T) => (T < T_ERUPT ? 0 : T < T_ERUPT + 0.12 ? 1.1 * EASE.out5((T - T_ERUPT) / 0.12) : T < T_ERUPT + 0.26 ? lerp(1.1, 1, EASE.io((T - T_ERUPT - 0.12) / 0.14)) : T < T_BACK ? 1 : 1 - EASE.in3(sat((T - T_BACK) / 0.32)));
// (q14 signal) the Awakening's kagune carry the frame in grey: a hot red core, a pale lit spine and pale tips round
// the black outline (light on the red-black world, not dark on dark)
const KAW = { out: '#100b12', core: '#e0244c', hi: '#ffd6e0', plate: '#6a0f2a', tip: '#ffe8ee' };
const BEATS = [0.18, 0.62, 0.95, 1.2, 1.36, 1.49];
const pulse = (T) => { let k = 0; for (const b of BEATS) if (T >= b) k = Math.max(k, Math.exp(-(T - b) / 0.2)); return k; };
// (q14 signal) THE HUNGER LEAKING: before the burst the kagune twitch half out of his lower back on every heartbeat
// (the two low ones in the stalk, all four in the hunger), a little further each time, and are drawn back in
function twitch(g, C, T) {
  const r = root(C, J), map = (dx, dy, dz) => [g.X(r.x + dx), g.Y(r.y + dy, r.z + dz)], hun = sat((T - T_HUNGER) / 0.2);
  const gr = (0.5 + 0.2 * sat((T - 0.6) / 0.9)) * (0.6 + 0.4 * pulse(T)) + 0.15 * hun;
  for (let i = 0; i < 4; i++) { if (i % 2 && hun <= 0) continue; tendril(g.c, map, { ...FOUR[i], n: 7, L: 6.5 * FOUR[i].L, grow: gr * (i % 2 ? hun : 1), t: T, sway: 0.6, w0: 9, back: 0.3, cols: KAW }); }
}
// the four kagune, from the real lower back (always behind him: the hero stays readable); `aim` turns their tips on
// the defender in the aftermath
function four(g, C, T) {
  const r = root(C, J), gr = growAt(T);
  if (gr <= 0.01) return;
  const f = foeOf(C, F), aimK = f.ok ? 0.42 * sat((T - T_AIM) / 0.25) * (1 - sat((T - T_BACK) / 0.15)) : 0;
  const map = (dx, dy, dz) => [g.X(r.x + dx), g.Y(r.y + dy, r.z + dz)];
  for (let i = 0; i < 4; i++) {
    const K = FOUR[i];
    const toFoe = f.ok ? { dx: (f.x - r.x) * 0.9, dy: (f.y - r.y) * 0.9, dz: 1.5 - r.z + (i % 2) * 1.2 } : null;
    // (the climax: at the burst they whip out half again as long, filling the frame, then settle)
    const big = 1 + 0.55 * sat((T - T_ERUPT) / 0.12) * (1 - EASE.io(sat((T - T_HIT - 0.12) / 0.35)));
    tendril(g.c, map, { ...K, n: 7, L: 5.6 * K.L * big, grow: gr, t: T, sway: T < T_ERUPT + 0.3 ? 0.4 : 0.24, w0: 10, back: 0.3, cols: KAW, aim: toFoe, aimK: aimK * (K.side * (f.x - C.x) >= 0 ? 1 : 0.55) });
  }
}

export default {
  id: 'ghoul', name: 'ghoul.awaken', dur: T_END, tail: 1.8, pal: P,
  title: { t: 2.12, d: 0.7, text: 'GHOUL', scale: 2, y: 0.8, pal: ['#ffffff', P.red], bar: P.burg },

  // ---------------------------------------------------------------- the body: a predator, never standing still
  body: {
    face: [[0, 0.2], [0.5, 0.5, 'io'], [T_HUNGER, 0.55], [T_ERUPT, 0.2, 'snap'], [T_SET, 0.6, 'io'], [T_BACK, 0.6], [T_END, 0.2, 'io']],
    // two prowling steps toward the prey (the slide is home again by the end)
    slide: [[0, [0, 0]], [0.55, [0, 0]], [T_STEP1, [0.45, 0.12], 'io'], [T_STEP2, [0.85, 0.2], 'io'], [T_BACK, [0.85, 0.2]], [T_END, [0, 0], 'io']],
    crouch: [[0, 0.15], [0.5, 0.3, 'io'], [0.66, 0.62, 'io'], [T_STEP1, 0.55], [0.95, 0.66], [T_STEP2, 0.58], [T_HUNGER, 0.7, 'io'], [1.5, 0.9, 'io'], [T_ERUPT - 0.02, 0.92], [T_ERUPT, 0.18, 'snap'], [1.9, 0.3, 'out3'], [T_SET, 0.62, 'back'], [T_BACK, 0.58], [T_END, 0.15, 'io']],
    lf: [[0, 0], [0.5, 0.2], [0.66, 0.55, 'io'], [T_HUNGER, 0.6], [1.5, 0.9, 'io'], [T_ERUPT - 0.02, 0.92], [T_ERUPT, -0.48, 'snap'], [1.95, -0.3, 'out3'], [T_SET, 0.45, 'io'], [T_BACK, 0.4], [T_END, 0, 'io']],
    // the hips roll with each step, the shoulders follow late (a prowl), then a shudder in the hunger
    hip: [[0, 0], [0.6, 0], [T_STEP1, 0.28, 'io'], [T_STEP2, -0.26, 'io'], [T_HUNGER, 0.05, 'io'], [T_ERUPT, 0, 'snap'], [T_SET, 0.12, 'io'], [T_END, 0, 'io']], hipLag: 0.1, hipFollow: 0.9,
    lr: [[0, 0], [1.3, 0], [1.36, 0.1, 'snap'], [1.42, -0.08, 'snap'], [1.48, 0.12, 'snap'], [1.54, -0.06, 'snap'], [T_ERUPT, 0, 'snap'], [T_END, 0]],
    nod: [[0, 0], [0.45, 0.65, 'io'], [0.6, 0.2, 'io'], [T_HUNGER, 0.25], [1.5, 1.0, 'io'], [T_ERUPT - 0.02, 1.0], [T_ERUPT, -0.65, 'snap'], [1.98, -0.4, 'out3'], [T_SET, 0.15, 'io'], [T_BACK, 0.12], [T_END, 0, 'io']],
    wide: [[0, 0.2], [0.66, 0.55, 'io'], [T_HUNGER, 0.5], [T_ERUPT, 0.75, 'snap'], [T_SET, 0.7], [T_BACK, 0.65], [T_END, 0.2, 'io']],
    lift: [[0, 0], [T_ERUPT - 0.01, 0], [T_ERUPT + 0.06, 0.3, 'snap'], [1.92, 0, 'in3']],
    jit: [[0, 0], [T_HUNGER, 0.01], [1.5, 0.05], [1.56, 0.08], [T_ERUPT, 0, HOLD], [T_END, 0]],
    // the hands: hanging, then low and clawed for the stalk, clutched at the belly in the hunger, flung out and back by
    // the eruption, then wide and forward in the crouch
    hS: [[0, REST], [0.5, [0.3, 0.6, -2.0]], [0.66, CLAW, 'io'], [T_STEP1, [0.65, 0.8, -2.15]], [T_STEP2, [0.35, 0.95, -2.3]], [T_HUNGER, CLAW], [1.5, [0.45, 0.18, -1.45], 'io'], [T_ERUPT - 0.02, [0.42, 0.12, -1.4]], [T_ERUPT, [-0.45, 1.35, -1.0], 'snap'], [1.98, [-0.3, 1.25, -1.2], 'out3'], [T_SET, [0.85, 0.95, -1.55], 'io'], [T_BACK, [0.8, 0.95, -1.6]], [T_END, REST, 'io']],
    hW: [[0, REST], [0.5, [0.3, 0.6, -2.0]], [0.66, CLAW, 'io'], [T_STEP1, [0.35, 0.95, -2.3]], [T_STEP2, [0.65, 0.8, -2.15]], [T_HUNGER, CLAW], [1.5, [0.45, 0.18, -1.45], 'io'], [T_ERUPT - 0.02, [0.42, 0.12, -1.4]], [T_ERUPT, [-0.45, 1.35, -1.0], 'snap'], [1.98, [-0.3, 1.25, -1.2], 'out3'], [T_SET, [0.7, 1.05, -1.75], 'io'], [T_BACK, [0.65, 1.05, -1.8]], [T_END, REST, 'io']],
    pS: [[0, 1]], pW: [[0, 1]],
    // the stalk's two steps: the weak foot, then the strong one, lifted and put down (real plants)
    fW: [[0, [-0.05, 0.5, 0]], [0.6, [-0.1, 0.6, 0]], [0.7, [0.2, 0.62, 0.45], 'out3'], [T_STEP1, [0.35, 0.65, 0], 'in3'], [T_HUNGER, [0.3, 0.65, 0]], [T_ERUPT, [0.1, 0.85, 0], 'snap'], [T_BACK, [0.15, 0.8, 0]], [T_END, [-0.05, 0.5, 0], 'io']],
    fS: [[0, [0.05, 0.5, 0]], [0.9, [-0.1, 0.55, 0]], [1.0, [0.15, 0.6, 0.45], 'out3'], [T_STEP2, [0.3, 0.62, 0], 'in3'], [T_HUNGER, [0.25, 0.62, 0]], [T_ERUPT, [-0.15, 0.9, 0], 'snap'], [T_BACK, [-0.1, 0.85, 0]], [T_END, [0.05, 0.5, 0], 'io']],
    fSon: [[0, 0], [0.4, 1], [2.75, 1], [T_END, 0]], fWon: [[0, 0], [0.4, 1], [2.75, 1], [T_END, 0]],
  },

  // ---------------------------------------------------------------- the camera: tilted, stepping in, pulling back
  lens: {
    follow: 0.7, followZ: 0.35,
    z: [[0, 1], [0.36, 0.82, 'crit'], [0.55, 0.84], [T_STEP1, 1.12, 'snap'], [0.98, 1.16], [T_STEP2, 1.42, 'snap'], [T_HUNGER, 1.48], [T_ERUPT - 0.02, 1.95, 'push'], [T_ERUPT, 1.5, HOLD], [T_HIT, 1.52], [T_HIT + 0.12, 1.22, 'out3'], [T_SET, 1.3], [T_AIM + 0.15, 0.96, 'crit'], [T_BACK, 0.98], [T_END - 0.05, 1, 'io']],
    target: [[0, 'hero'], [0.36, 'pair:defender', 'crit'], [0.55, 'pair:defender'], [0.9, 'hero', 'io'], [T_SET, 'hero'], [T_AIM + 0.15, 'pair:defender', 'crit'], [T_BACK, 'pair:defender'], [T_END - 0.08, 'hero', 'io']],
    ox: [[0, 0], [T_END, 0]],
    oy: [[0, 0], [T_HUNGER, 0.05, 'io'], [T_ERUPT, -0.03, 'snap'], [T_SET, 0, 'io']],
    roll: [[0, 0], [0.36, -2.2, 'crit'], [0.6, -2.0], [T_HUNGER, -1.0, 'io'], [T_ERUPT - 0.02, -3.2, 'push'], [T_ERUPT, 0, HOLD], [T_HIT, 0], [T_HIT + 0.03, 1.8, 'snap'], [T_SET, 0, 'out3'], [T_END, 0]],
    fz: [[0, 3.2], [T_HUNGER, 2.5, 'io'], [T_ERUPT - 0.02, 2.4], [T_ERUPT, 3.4, HOLD], [T_HIT, 3.5], [T_HIT + 0.03, 4.2, 'snap'], [T_SET, 3.6, 'io'], [T_END, 3.2, 'io']],
  },
  shake: [{ t: 1.3, amp: 0.5, f: 24, d: 6 }, { t: T_HIT, amp: 2.4, f: 13, d: 5.5, f2: 27, roll: 0.4 }],
  kick: [{ t: T_STEP1, amp: 1.6, dir: 'down', f: 10 }, { t: T_STEP2, amp: 2.0, dir: 'down', f: 10 }, { t: T_HIT, amp: 8, dir: 'up', f: 8, damp: 0.5, roll: 1.2 }],

  // ---------------------------------------------------------------- light: dark round a red rim, one white page
  stage: {
    col: '#0a0407',
    dark: [[0, 0], [0.5, 0.34, 'out'], [T_HUNGER, 0.8, 'io'], [T_ERUPT - 0.02, 0.92], [T_ERUPT, 0.42, HOLD], [T_HIT, 0.45], [2.1, 0.7, 'out3'], [T_BACK, 0.66], [T_END - 0.05, 0, 'io']],
    pool: [[0, 70], [0.5, 56], [T_HUNGER, 30, 'io'], [T_ERUPT - 0.02, 20], [T_ERUPT, 70, HOLD], [T_HIT, 64], [2.1, 52, 'out3'], [T_BACK, 50], [T_END, 80]],
    // (q14 climax pass: no white page and no solid-red silhouette of him - the climax is the predator's sight, hunger())
    rimCol: P.red, rim: [[0, 0], [0.6, 0.3], [T_HUNGER, 0.9], [T_ERUPT - 0.02, 1], [T_HIT, 1], [T_BACK, 0.6], [T_END, 0]],
    floorCol: P.crimson, floor: [[0, 0], [T_HUNGER, 0.3], [T_HIT - 0.02, 0.4], [T_HIT, 1, 'snap'], [T_BACK, 0.4], [T_END, 0]],
    floorR: [[0, 1.6], [T_HUNGER, 2.2], [T_HIT, 2.2], [T_HIT + 0.14, 7, 'out3'], [T_END, 5]],
    vignCol: '#120207', vign: [[0, 0], [T_HIT, 0], [T_HIT + 0.2, 0.55, 'out3'], [T_BACK, 0.55], [T_END - 0.05, 0]],
  },
  // the aura: low and smouldering in the stalk, nearly gone while he holds in the hunger, ragged after the burst
  aura: {
    k: [[0.3, 0], [T_STEP1, 0.18, 'in'], [T_HUNGER, 0.3], [T_ERUPT - 0.02, 0.12], [T_ERUPT, 0, HOLD], [T_HIT, 0], [T_HIT + 0.03, 0.75, 'snap'], [T_SET, 0.4], [T_BACK, 0.32], [T_END, 0, 'out']],
    h: 7, amp: 1.4, speed: 2.8, side: 1, w: 1, alpha: 0.65, cols: [P.red, P.crimson, P.burg, P.black],
  },
  // (no flash, no flat frames, no radial lines: see the CLIMAX items in fx)

  plant: {
    sfx: 'live.ghoul.pad', v: 0.8,
    fx: [{ d: 0.9, pass: 'split', tag: 'dust', fn: (g, lt, C, it) => g.dust({ x: it.x, y: it.y, lt, n: 6, seed: C.seed + 50 + it.plant.i, r0: [0.2, 0.4], r1: [1.2, 2.2], life: [0.4, 0.8], size: [2, 3], cols: SMOKE, alpha: 0.55, rise: 0.25, split: true }) }],
  },
  cues: [
    { t: 0.0, sfx: 'live.ghoul.breath', v: 0.8 },
    ...[0.18, 0.62, 0.95, 1.2, 1.36, 1.49].map((t, i) => ({ t, sfx: 'live.ghoul.beat', v: 0.55 + i * 0.07, pitch: 1 + i * 0.03 })),
    { t: T_HUNGER, sfx: 'live.ghoul.growl', v: 0.85 },
    { t: T_ERUPT, sfx: 'live.ghoul.lashes', v: 0.9 },
    { t: T_HIT, sfx: 'live.ghoul.erupt', v: 1 },
    { t: T_HIT + 0.02, ghost: { col: P.red, tint: 0.55, life: 0.3, alpha: 0.5, add: true }, at: T_HUNGER + 0.25 },
    { t: T_AIM, sfx: 'live.ghoul.coil', v: 0.75 },
    { t: T_BACK, sfx: 'live.ghoul.retract', v: 0.7 },
  ],

  fx: [
    // -- the stalk: a dark pool under him that follows the steps
    { t: 0.2, d: T_END - 0.3, pass: 'ground', tag: 'ground', fn: (g, lt, C) => { const k = sat(lt / 0.4) * (1 - sat((lt - 2.3) / 0.4)); g.pool({ x: C.hx, y: C.hy, r: lerp(1, 2.4, sat(lt / 1.2)), col: P.burg, alpha: 0.42 * k, dither: true }); } },
    // -- the hunger: red drawn into the lower back, the floor creeping open under him
    { t: T_HUNGER, d: T_ERUPT - T_HUNGER, pass: 'split', tag: 'energy', fn: (g, lt, C) => { const r = root(C, J); g.gather({ x: r.x, y: r.y, z: r.z, lt, n: 22, seed: C.seed + 2, loop: 0.18, until: 0.24, dur: [0.12, 0.2], r: [2.5, 5], z0: [0, 4], swirl: -1.1, pow: 2.4, cols: [P.burg, P.crimson, P.red, P.core], core: P.core, split: true, y0: r.y }); } },
    { t: T_HUNGER, d: T_END - T_HUNGER, pass: 'ground', tag: 'ground', fn: (g, lt, C) => g.fracture({ x: C.hx, y: C.hy, lt, dur: 0.45, r: 2.6, n: 6, seed: C.seed + 3, cols: [P.red, P.crimson, P.black], life: 99, hot: -1, glow: lt > 0.45 }) },
    // -- THE CLIMAX: the predator's sight - the world drained to red-black the instant the spine arches (he and the
    // kagune keep their colours), held through the burst, the colour seeping back as he settles into the crouch
    { t: T_ERUPT, d: T_SET - T_ERUPT + 0.3, pass: 'back', tag: 'light', fn: (g, lt, C) => hunger(g, sat(lt / 0.03) * (1 - sat((lt - (T_SET - T_ERUPT)) / 0.3))) },
    // the four segmented welts the kagune strike into the floor round him at the burst
    { t: T_HIT, d: 1.4, pass: 'ground', tag: 'ground', fn: (g, lt, C) => welts(g, C, lt) },
    // -- (q14 signal) the hunger leaking out before the burst: the kagune twitch out on the heartbeat
    { t: 0.58, d: T_ERUPT - 0.58, pass: 'back', tag: 'props', fn: (g, lt, C) => twitch(g, C, 0.58 + lt) },
    // the floor creeping open under each prowling step (black-red cracks that stay), wider in the hunger
    ...[T_STEP1, T_STEP2].map((t, i) => ({ t, d: T_END - t - 0.1, pass: 'ground', tag: 'ground', fn: (g, lt, C) => g.fracture({ x: C.hx, y: C.hy, lt, dur: 0.3, r: 3.2 + i * 1.4, n: 7, seed: C.seed + 31 + i, cols: [P.core, P.red, P.black], life: 99, hot: 0.2, glow: false }) })),
    // -- THE KAGUNE: from the real lower back, every frame, behind him
    { t: T_ERUPT, d: T_END - T_ERUPT, pass: 'back', tag: 'props', fn: (g, lt, C) => four(g, C, T_ERUPT + lt) },
    // -- the burst: black-red flecks and chips thrown off the hips, dark smoke rolling out, a hard red glow
    { t: T_HIT, d: 0.6, pass: 'split', tag: 'sparks', fn: (g, lt, C) => { const r = root(C, J); g.parts({ x: r.x, y: r.y, z: r.z, lt, n: 18, seed: C.seed + 6, shape: 'streak', speed: [9, 20], up: [3, 10], grav: 26, drag: 2.6, life: [0.2, 0.42], len: 0.045, cols: [P.core, P.red, P.crimson, P.black], core: P.core, split: true }); } },
    { t: T_HIT, d: 1.3, pass: 'split', tag: 'debris', fn: (g, lt, C) => { const r = root(C, J); g.parts({ x: r.x, y: r.y, z: r.z, lt, n: 8, seed: C.seed + 7, shape: 'chip', speed: [3, 9], up: [5, 11], grav: 30, rest: 0.3, life: [0.8, 1.2], size: [1, 2], spin: 10, cols: [P.black, P.burg, P.crimson], shadow: true, split: true }); } },
    { t: T_HIT, d: 1.1, pass: 'split', tag: 'dust', fn: (g, lt, C) => g.dust({ x: C.hx, y: C.hy, lt, n: 16, seed: C.seed + 5, r0: [0.6, 1.2], r1: [3.5, 6.5], life: [0.6, 1.0], size: [2, 4], cols: SMOKE, alpha: 0.6, rise: 0.7, split: true }) },
    { t: T_HIT, d: 0.4, pass: 'front', tag: 'light', fn: (g, lt, C) => { const r = root(C, J), k = 1 - sat(lt / 0.4); g.glow(r.x, r.y, r.z, 40 * (0.5 + 0.5 * k), P.red, 0.5 * k, 0.8, 4); } },
    { t: T_HIT, d: 2.0, pass: 'back', tag: 'ground', fn: (g, lt, C) => g.fracture({ x: C.hx, y: C.hy, lt, dur: 0.14, r: 9, n: 12, seed: C.seed + 11, cols: [P.core, P.red, P.black], life: 1.9, hot: 0.3, glow: true }) },
    // -- the aftermath: spider-lily petals drifting down round him (red pixel petals, never blood)
    { t: T_HIT + 0.05, d: T_END - T_HIT - 0.05, pass: 'front', tag: 'sparks', fn: (g, lt, C) => petals(g, C.hx, C.hy, lt, C.seed + 9, 24, 1.25) },
  ],
  sounds: {
    'live.ghoul.breath': (s) => { s.noise(0.9, { type: 'bandpass', f0: 380, f1: 520, q: 0.8, gain: 0.05, attack: 0.5 }); s.osc('sine', 41, 39, 2.6, { gain: 0.1, attack: 0.6 }); return 2.6; },
    'live.ghoul.beat': (s) => { s.osc('sine', 62, 38, 0.13, { gain: 0.45, attack: 0.004 }); s.osc('sine', 55, 36, 0.12, { gain: 0.3, attack: 0.004, at: 0.16 }); s.noise(0.04, { type: 'lowpass', f0: 180, gain: 0.12, at: 0.002 }); return 0.3; },
    'live.ghoul.pad': (s) => { s.noise(0.05, { type: 'lowpass', f0: 420, gain: 0.2, attack: 0.002 }); s.osc('sine', 90, 50, 0.1, { gain: 0.12 }); return 0.12; },
    'live.ghoul.growl': (s) => { const v = s.osc('sawtooth', 68, 58, 0.5, { gain: 0.07, lp: 340, attack: 0.08 }); s.trem(v, 19, 0.8); for (let i = 0; i < 4; i++) s.noise(0.02, { type: 'bandpass', f0: 900 + i * 220, q: 5, gain: 0.12, at: 0.08 + i * 0.09 }); return 0.5; },
    // the page: four lashes out of the silence, a thin high ring over them
    'live.ghoul.lashes': (s) => { for (let i = 0; i < 4; i++) s.noise(0.035, { type: 'highpass', f0: 2300 + i * 200, gain: 0.3, attack: 0.0005, at: i * 0.03 }); s.osc('sine', 2900, 2800, 0.14, { gain: 0.025, attack: 0.002 }); return 0.16; },
    'live.ghoul.erupt': (s) => {
      s.osc('sine', 78, 28, 0.9, { gain: 0.75, attack: 0.003 });
      s.noise(0.7, { type: 'lowpass', f0: 650, f1: 180, gain: 0.22, attack: 0.01 });
      s.sweep(2600, 500, 0.32, { gain: 0.06, q: 3, at: 0.04 });
      return 0.95;
    },
    'live.ghoul.coil': (s) => { for (let i = 0; i < 6; i++) s.noise(0.018, { type: 'bandpass', f0: 700 + i * 160, q: 6, gain: 0.14, at: i * 0.05 }); return 0.35; },
    'live.ghoul.retract': (s) => { s.sweep(1500, 380, 0.3, { gain: 0.07, q: 2 }); s.noise(0.02, { type: 'bandpass', f0: 1100, q: 4, gain: 0.18, at: 0.28 }); return 0.32; },
  },
};

// ---------------------------------------------------------------- the ultimate overlay kit (registered from fx.js)
// Centipede Fastbreak and the awakened kit: the kagune are what is drawn. Riding with him: two short kagune swaying
// off the lower back. A hit: one lashes out at the place. The finish: three kagune whip from his lower back to the
// place and back, a three-claw scar torn into the floor there, petals and dark smoke - no ring burst, no glint.
const it = (t, d, pass, fn, tag) => ({ t, d, pass, fn, tag });
function lash(g, C, b, lt, d, n, seed) {
  const r = root(C, J), out = lt < d * 0.35 ? EASE.out3(lt / (d * 0.35)) : 1 - EASE.in3(sat((lt - d * 0.55) / (d * 0.45)));
  if (out <= 0.02) return;
  const map = (dx, dy, dz) => [g.X(r.x + dx), g.Y(r.y + dy, r.z + dz)];
  const aim = { dx: b.x - r.x, dy: b.y - r.y, dz: (b.z || 0) + 0.6 - r.z }, D = Math.hypot(aim.dx, aim.dy) + 0.5;
  for (let i = 0; i < n; i++) {
    const side = Math.sign(aim.dx || 1) * (i % 2 ? -1 : 1);
    tendril(g.c, map, { n: 8, L: Math.min(16, D) * 1.05, grow: out, side, elev: 0.5 + i * 0.25, curl: 0.4, back: 0.1, t: lt + seed, f: 1.4, ph: i * 2, sway: 0.12, w0: 3, aim, aimK: 0.9 });
  }
}
function scar(g, b, lt, life, seed) {
  const a = 1 - sat((lt - life * 0.6) / (life * 0.4)), u = sat(lt / 0.1);
  if (a <= 0.02) return;
  for (let i = -1; i <= 1; i++) {
    const ang = 0.5 + (((seed >> 3) % 7) - 3) * 0.08, ca = Math.cos(ang), sa = Math.sin(ang), off = i * 0.7;
    const x0 = b.x - ca * 2.2 - sa * off, y0 = b.y - sa * 2.2 * 0.7 + ca * off * 0.7, x1 = b.x + ca * 2.2 - sa * off, y1 = b.y + sa * 2.2 * 0.7 + ca * off * 0.7;
    g.floorLine({ x0, y0: y0 + 0.08, x1, y1: y1 + 0.08, u, col: P.black, w: 2, alpha: a * 0.9 });
    g.floorLine({ x0, y0, x1, y1, u, col: lt < 0.1 ? P.core : P.red, w: 1, alpha: a, glow: P.crimson });
  }
}
export function ultKit() {
  return {
    stage: { dark: 0.5, pool: 40, rim: 0.8, rimCol: P.red, floor: 0.3, floorCol: P.crimson },
    trail: { col: P.crimson, tint: 0.75, life: 0.26, alpha: 0.5 },
    fx: [
      { t: 0, pass: 'back', tag: 'props', fn: (g, lt, C) => {
        if (C.env <= 0.03) return;
        const r = root(C, J), map = (dx, dy, dz) => [g.X(r.x + dx), g.Y(r.y + dy, r.z + dz)];
        for (let i = 0; i < 2; i++) tendril(g.c, map, { ...FOUR[i * 2 + 1], n: 6, L: 2.4, grow: C.env, t: lt, sway: 0.3, w0: 3, a: 1 });
      } },
      { t: 0, pass: 'ground', tag: 'waves', fn: (g, lt, C) => { if (C.env > 0.03) g.pool({ x: C.hx, y: C.hy, r: 1.6, col: P.burg, alpha: 0.35 * C.env, dither: true }); } },
    ],
    start: () => [
      it(0, 0.5, 'back', (g, lt, C) => { const r = root(C, J), map = (dx, dy, dz) => [g.X(r.x + dx), g.Y(r.y + dy, r.z + dz)], gr = lt < 0.12 ? 1.1 * EASE.out5(lt / 0.12) : 1.1 - 1.1 * EASE.in3(sat((lt - 0.2) / 0.3)); for (let i = 0; i < 4; i++) tendril(g.c, map, { ...FOUR[i], n: 7, L: 3.3 * FOUR[i].L, grow: gr, t: lt, sway: 0.4, w0: 4 }); }, 'props'),
      it(0, 0.9, 'split', (g, lt, C, b) => g.dust({ x: b.x, y: b.y, lt, n: 10, seed: b.seed + 1, r0: [0.4, 0.9], r1: [2.5, 4.5], life: [0.5, 0.9], size: [2, 3], cols: SMOKE, alpha: 0.55, rise: 0.5, split: true }), 'dust'),
    ],
    step: () => [it(0, 0.9, 'front', (g, lt, C, b) => petals(g, b.x, b.y, lt, b.seed + 2, 6, 0.9, 1, 2), 'sparks')],
    hit: () => [
      it(0, 0.32, 'front', (g, lt, C, b) => lash(g, C, b, lt, 0.32, 1, b.seed), 'props'),
      it(0, 0.3, 'split', (g, lt, C, b) => g.parts({ x: b.x, y: b.y, z: (b.z || 0) + 2, lt, n: 10, seed: b.seed + 3, shape: 'streak', speed: [6, 14], up: [1, 6], grav: 20, drag: 3, life: [0.14, 0.28], len: 0.04, cols: [P.core, P.red, P.crimson], core: P.core, split: true }), 'sparks'),
    ],
    finish: () => [
      it(0, 0.5, 'front', (g, lt, C, b) => lash(g, C, b, lt, 0.5, 3, b.seed), 'props'),
      it(0.12, 2.0, 'ground', (g, lt, C, b) => scar(g, b, lt, 2.0, b.seed | 0), 'ground'),
      it(0.12, 1.4, 'front', (g, lt, C, b) => petals(g, b.x, b.y, lt, b.seed + 4, 18, 1.3, 1, 3.5), 'sparks'),
      it(0.12, 1.2, 'split', (g, lt, C, b) => g.dust({ x: b.x, y: b.y, lt, n: 12, seed: b.seed + 5, r0: [0.4, 1], r1: [3, 5.5], life: [0.6, 1.1], size: [2, 4], cols: SMOKE, alpha: 0.6, rise: 0.6, split: true }), 'dust'),
      it(0.12, 0.4, 'split', (g, lt, C, b) => g.parts({ x: b.x, y: b.y, z: 0.4, lt, n: 22, seed: b.seed + 6, shape: 'streak', speed: [8, 18], up: [2, 9], grav: 26, drag: 2.6, life: [0.18, 0.38], len: 0.045, cols: [P.core, P.red, P.crimson, P.black], core: P.core, split: true }), 'sparks'),
    ],
    // a dash leaves a segmented red-black line on the floor (the centipede's track)
    dash: () => [it(0, 0.4, 'ground', (g, lt, C, b) => { const a = 1 - sat(lt / 0.4); g.floorLine({ x0: b.x, y0: b.y + 0.06, x1: b.x1, y1: b.y1 + 0.06, u: 1, col: P.black, w: 2, alpha: a }); g.floorLine({ x0: b.x, y0: b.y, x1: b.x1, y1: b.y1, u: 1, col: P.red, w: 1, ticks: 0.8, alpha: a, glow: P.crimson }); }, 'waves')],
  };
}
