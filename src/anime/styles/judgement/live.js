// JUDGEMENT's Awakening, "DEADLY SENTENCING", with the real player (live/index.js plays it on the athlete himself),
// and his live ultimate kit. (q14) The idea: THE COURT IS IN SESSION. Not a power-up - a procedure. He calls the court
// to order with two measured knocks of the gavel into his open palm (each knock a cut of the camera, each one laying
// down half of the court's square on the floor), raises it overhead and holds it there while the sky answers with one
// bolt onto its head, then drops to one knee and brings it down ON THE FLOOR: the strike stamps a seal of nested gold
// squares into the boards from the point of contact, straight cracks run out along its axes and diagonals, and the
// four pillars of light at the square's corners come down out of the sky at once. Then the verdict: gold brackets close
// on the defender and a fifth, narrow pillar falls on him. The gavel is a real prop with volume (gavel.js: a turned
// handle, a barrel head with a lit side, gold caps, a shadow on the floor), held by his real hand every frame (its
// handle follows his forearm). No faces, no figures, no courtroom drawn: the boundaries are the court.
//
// Six phases (2.9 s = awakening.hold), a deliberate grid: knock, knock, raise, hold, STRIKE, verdict:
//   ESTABLISHMENT 0 - 0.55   wide on him and the accused ('pair:defender', z 0.84): gold motes assemble the gavel in
//                            his hand, chin up, the court greyed (formal, sepia)
//   ANTICIPATION  0.55 - 1.3 knock (0.78), knock (1.08): cut in by a step each; the square's sides drawn, the pillars rise
//   ESCALATION    1.3 - 1.76 the gavel overhead, held still and trembling; the thunderbolt onto its head (1.52)
//   CLIMAX        1.78       down on one knee, the gavel on the floor: the seal, the cracks, the four pillars from
//                            the sky, a heavy downward kick, the camera cut out to hold the whole square
//   AFTERMATH     1.85 - 2.5 the verdict: brackets close on the defender, a pillar falls on him; the title; he rises,
//                            the gavel to his shoulder
//   RETURN        2.5 - 2.9  the pillars burn out top-down, the gavel back to gold motes, light and camera home
import { sat, lerp, EASE } from '../../live/kit.js';
import { drawGavel } from './gavel.js';

const P = { core: '#fff6e0', gold: '#f2c14e', main: '#c8962e', amber: '#ffb347', brown: '#4a2e1a', violet: '#3b2457', ink: '#120d0a', deep: '#2a1a0c' };
const HOLD = 'hold';
const GSQ = 0.62;
const REST = [0.2, 0.5, -1.9];
const T_FORM = 0.2, T_K1 = 0.78, T_K2 = 1.08, T_RAISE = 1.3, T_BOLT = 1.52, T_HIT = 1.78, T_VERD = 2.08, T_RISE = 2.2, T_BACK = 2.5, DUR = 2.9;
const BOLT = [P.core, P.gold, P.amber, P.main];
const SQ_R = 4.6;                      // the court's square round him: half-side, ft
const PALM = [0.55, -0.02, -0.72];     // the weak palm held open in front of the chest

// the seal's centre: the floor where the gavel lands (in front of him, strong side)
const SC = { x: 0, y: 0 };
const seal = (C) => { SC.x = C.x + (C.m || 1) * 1.4; SC.y = C.y + 0.45; return SC; };
// the court's square: centred on where he stands
const CT = { x: 0, y: 0 };
const court = (C) => { CT.x = C.x; CT.y = C.y + 0.2; return CT; };
// a square on the floor round (x, y), half-side r: its four corners (squashed like every floor shape)
const corner = (x, y, r, i) => [x + (i === 0 || i === 3 ? -r : r), y + (i < 2 ? -r : r) * GSQ];
function floorSquare(g, x, y, r, u, col, w, a) {
  if (u <= 0.01 || a <= 0.02) return;
  for (let i = 0; i < 4; i++) {
    const e = sat(u * 4 - i); if (e <= 0) continue;
    const A = corner(x, y, r, i), B = corner(x, y, r, (i + 1) % 4);
    g.lineW(A[0], A[1], 0.03, lerp(A[0], B[0], e), lerp(A[1], B[1], e), 0.03, col, w, a);
  }
}
const J0 = {}, J1 = {}, J2 = {}, F0 = {};
const jt = (C, name, out, z = 3.4) => (C.joint ? C.joint(name, out) : ((out.x = C.hx), (out.y = C.hy), (out.z = z), (out.px = C.hx * 10), (out.py = (C.hy - z) * 10), out));
// the gavel in the real strong hand: the handle runs along the forearm (elbow -> hand), drawn in world pixels
function gavel(g, C, a, glow) {
  const h = jt(C, 'handS', J0, 3), e = jt(C, 'elbowS', J1, 3.8), b = jt(C, 'base', J2, 0);
  let ux = h.px - e.px, uy = h.py - e.py;
  if (Math.hypot(ux, uy) < 1) { ux = C.m || 1; uy = -0.3; }
  return drawGavel(g.c, h.px, h.py, ux, uy, { s: 1.3, a, floorY: b.py + 3, glow });
}
function foeOf(C, out) {
  let best = null, bd = Infinity;
  for (const f of (C.foes ? C.foes() : [])) { const d = Math.hypot(f.pos.x - C.x, f.pos.y - C.y); if (d > 1 && d < bd) { bd = d; best = f; } }
  if (best && bd < 30) { out.x = best.pos.x; out.y = best.pos.y; out.ok = true; } else { out.x = C.x - 6 * (C.m || 1); out.y = C.y; out.ok = false; }
  return out;
}
// the gavel's head now (world feet), for effects at it
const HEAD = { x: 0, y: 0, z: 0 };
function headAt(C) {
  const h = jt(C, 'handS', J0, 3), e = jt(C, 'elbowS', J1, 3.8);
  let dx = h.x - e.x, dy = h.y - e.y, dz = h.z - e.z; const n = Math.hypot(dx, dy, dz) || 1;
  HEAD.x = h.x + (dx / n) * 1.3; HEAD.y = h.y + (dy / n) * 1.3; HEAD.z = h.z + (dz / n) * 1.3;
  return HEAD;
}

export default {
  id: 'judgement', name: 'judgement.deadlySentencing', dur: DUR, tail: 1.4, pal: P,
  title: { t: T_VERD + 0.06, d: 0.7, text: 'DEADLY SENTENCING', scale: 2, y: 0.8, pal: [P.core, P.gold], bar: P.ink },

  // ---------------------------------------------------------------- the body: upright and formal, two knocks, the kneel
  body: {
    face: [[0, 0.2], [0.5, 0.15, 'io'], [T_RAISE, 0.2], [T_HIT, 0.45, 'snap'], [T_RISE, 0.45], [T_BACK, 0.3, 'io'], [DUR, 0.2, 'io']],
    crouch: [[0, 0.04], [T_K1 - 0.02, 0.04], [T_K1, 0.1, 'snap'], [T_K1 + 0.12, 0.04, 'out3'], [T_K2 - 0.02, 0.04], [T_K2, 0.11, 'snap'], [T_K2 + 0.12, 0.04, 'out3'], [T_RAISE + 0.2, 0.0, 'io'], [T_HIT - 0.05, 0.08, 'in'], [T_HIT, 0.95, 'snap'], [T_RISE, 0.9], [T_BACK, 0.2, 'io'], [DUR, 0.04, 'io']],
    lf: [[0, 0], [0.4, -0.06, 'io'], [T_RAISE + 0.2, -0.14, 'io'], [T_HIT - 0.05, -0.1], [T_HIT, 0.5, 'snap'], [T_RISE, 0.45], [T_BACK, 0.05, 'io'], [DUR, 0, 'io']],
    nod: [[0, 0], [0.4, -0.15, 'io'], [T_K1 - 0.02, -0.12], [T_K1, 0.05, 'snap'], [T_K1 + 0.12, -0.12, 'out3'], [T_K2 - 0.02, -0.12], [T_K2, 0.06, 'snap'], [T_K2 + 0.12, -0.14, 'out3'], [T_RAISE + 0.2, -0.38, 'io'], [T_HIT - 0.04, -0.3], [T_HIT, 0.35, 'snap'], [T_VERD, 0.2], [T_RISE + 0.15, -0.15, 'io'], [DUR, 0, 'io']],
    twist: [[0, 0], [T_K1 - 0.15, 0.08, 'io'], [T_K1, -0.04, 'snap'], [T_K2 - 0.15, 0.1, 'io'], [T_K2, -0.04, 'snap'], [T_RAISE + 0.2, 0.18, 'io'], [T_HIT, -0.2, 'snap'], [T_RISE, -0.1], [DUR, 0, 'io']],
    hip: [[0, 0], [T_RAISE + 0.2, 0.12, 'io'], [T_HIT, -0.25, 'snap'], [T_RISE, -0.15], [DUR, 0, 'io']],
    wide: [[0, 0.3], [0.5, 0.38, 'io'], [T_HIT, 0.75, 'snap'], [T_RISE, 0.7], [T_BACK, 0.35, 'io'], [DUR, 0.3, 'io']],
    jit: [[0, 0], [T_BOLT - 0.1, 0], [T_BOLT, 0.05, 'snap'], [T_HIT - 0.04, 0.03], [T_HIT, 0, 'snap'], [DUR, 0]],
    // the gavel hand: up to the chest as it forms, two knocks into the weak palm, overhead and still, down to the
    // floor; then it rises to rest on the shoulder. The weak hand: the open palm for the knocks, out for balance, then
    // braced on the knee
    hS: [[0, REST], [0.42, [0.4, 0.4, -0.7], 'out3'], [0.66, [0.35, 0.3, 0.15], 'io'], [T_K1, [0.6, 0.06, -0.6], 'snap'], [0.96, [0.35, 0.3, 0.2], 'io'], [T_K2, [0.6, 0.06, -0.58], 'snap'], [T_K2 + 0.1, [0.55, 0.1, -0.5]], [T_RAISE + 0.2, [0.05, 0.3, 2.3], 'out3'], [T_HIT - 0.06, [0.0, 0.3, 2.4]], [T_HIT, [1.35, 0.3, -2.75], 'snap'], [T_RISE, [1.3, 0.3, -2.7]], [T_BACK, [-0.05, 0.4, 0.35], 'io'], [DUR, REST, 'io']],
    hW: [[0, REST], [0.5, [0.35, 0.2, -1.2], 'io'], [0.62, PALM, 'io'], [T_K2 + 0.12, PALM], [T_RAISE + 0.2, [0.15, 1.1, -0.5], 'io'], [T_HIT - 0.06, [0.15, 1.15, -0.45]], [T_HIT, [0.7, -0.2, -2.0], 'snap'], [T_RISE, [0.7, -0.2, -2.0]], [T_BACK, [0.2, 0.45, -1.6], 'io'], [DUR, REST, 'io']],
    pS: [[0, 0], [0.4, 1], [T_BACK, 1], [DUR, 0]], pW: [[0, 0], [0.6, 1], [T_K2 + 0.15, 1], [T_RAISE + 0.2, 0], [DUR, 0]],
    // the strong foot steps forward into the kneel (a plant), the weak knee goes down behind
    fS: [[0, [0.1, 0.45, 0]], [T_HIT - 0.12, [0.1, 0.45, 0]], [T_HIT - 0.06, [0.35, 0.5, 0.45], 'out3'], [T_HIT, [0.6, 0.5, 0], 'snap'], [T_RISE, [0.6, 0.5, 0]], [T_BACK, [0.1, 0.45, 0], 'io'], [DUR, [0.1, 0.45, 0], 'io']],
    fW: [[0, [-0.1, 0.45, 0]], [T_HIT - 0.05, [-0.1, 0.45, 0]], [T_HIT, [-0.65, 0.5, 0], 'snap'], [T_RISE, [-0.65, 0.5, 0]], [T_BACK, [-0.1, 0.45, 0], 'io'], [DUR, [-0.1, 0.45, 0], 'io']],
    fSon: [[0, 0], [0.3, 1], [2.7, 1], [DUR, 0]], fWon: [[0, 0], [0.3, 1], [2.7, 1], [DUR, 0]],
  },

  // ---------------------------------------------------------------- the camera: never rolls; it CUTS, step by step
  lens: {
    follow: 0.5, followZ: 0.2,
    z: [[0, 1], [0.35, 0.84, 'crit'], [T_K1 - 0.001, 0.86], [T_K1, 1.12, HOLD], [T_K2 - 0.001, 1.14], [T_K2, 1.38, HOLD], [T_RAISE, 1.4], [T_HIT - 0.02, 1.78, 'push'], [T_HIT, 1.06, HOLD], [T_VERD, 1.02], [2.35, 0.9, 'crit'], [T_BACK + 0.05, 0.92], [DUR - 0.06, 1, 'io']],
    target: [[0, 'hero'], [0.35, 'pair:defender', 'crit'], [T_K1 - 0.001, 'pair:defender'], [T_K1, 'hero', HOLD], [T_HIT, 'hero'], [T_VERD, 'hero'], [2.35, 'pair:defender', 'crit'], [T_BACK + 0.05, 'pair:defender'], [DUR - 0.08, 'hero', 'io']],
    ox: [[0, 0], [DUR, 0]], oy: [[0, 0], [DUR, 0]], roll: [[0, 0], [DUR, 0]],
    fz: [[0, 3], [T_K2, 3.2], [T_RAISE + 0.2, 4.6, 'io'], [T_HIT - 0.02, 4.8], [T_HIT, 1.8, HOLD], [T_VERD, 2.2], [T_BACK, 2.8, 'io'], [DUR, 3, 'io']],
  },
  shake: [{ t: T_BOLT, amp: 1.2, f: 22, d: 7 }, { t: T_HIT, amp: 2.4, f: 8.5, d: 4.5 }],
  kick: [{ t: T_K1, amp: 1.6, dir: 'down', f: 14 }, { t: T_K2, amp: 1.8, dir: 'down', f: 14 }, { t: T_HIT, amp: 10, dir: 'down', f: 7, damp: 0.45 }, { t: T_VERD + 0.07, amp: 3, dir: 'foe', f: 10 }],

  // ---------------------------------------------------------------- light: a sepia court, the sky closing, the strike opens it
  stage: {
    col: '#0a0806',
    mono: [[0, 0], [0.45, 0.6, 'io'], [T_BACK, 0.6], [DUR - 0.05, 0, 'io']],
    dark: [[0, 0], [0.5, 0.42, 'io'], [T_K1, 0.55, HOLD], [T_K2, 0.66, HOLD], [T_RAISE + 0.2, 0.9, 'io'], [T_HIT - 0.01, 0.92], [T_HIT, 0.5, HOLD], [T_VERD, 0.62], [T_BACK, 0.5], [DUR - 0.05, 0, 'io']],
    pool: [[0, 70], [T_K1, 40, HOLD], [T_K2, 30, HOLD], [T_RAISE + 0.2, 20, 'io'], [T_HIT, 90, HOLD], [T_BACK, 70], [DUR, 90]],
    wash: { col: '#fff1c8', a: [[0, 0], [T_BOLT - 0.001, 0], [T_BOLT, 0.42, HOLD], [T_BOLT + 0.05, 0, 'out']] },
    rimCol: P.gold, rim: [[0, 0], [0.4, 0.4], [T_RAISE, 0.7], [T_BOLT, 1, HOLD], [T_HIT, 1], [T_BACK, 0.4], [DUR - 0.05, 0]],
    floorCol: P.amber, floor: [[0, 0], [T_K2, 0.2], [T_HIT - 0.01, 0.2], [T_HIT, 1, 'snap'], [T_BACK, 0.4], [DUR, 0]],
    floorR: [[0, 2], [T_HIT, 2], [T_HIT + 0.12, 8, 'out3'], [DUR, 6]],
    vignCol: '#080604', vign: [[0, 0], [0.5, 0.55, 'io'], [T_BACK, 0.55], [DUR - 0.05, 0, 'io']],
  },
  // a still, low gold edge: no flicker (authority does not fidget); it flares only at the strike
  aura: {
    k: [[0.3, 0], [T_K2, 0.2], [T_RAISE + 0.2, 0.4], [T_HIT - 0.01, 0.45], [T_HIT, 1.0, 'snap'], [T_VERD, 0.5], [T_BACK, 0.3], [DUR - 0.05, 0, 'out']],
    h: 6, amp: 0.25, speed: 0.6, side: 1, w: 1, alpha: 0.6, cols: [P.core, P.gold, P.main, P.brown, P.ink],
  },
  plant: { only: 'S', sfx: 'live.judgement.step', v: 0.8 },
  cues: [
    { t: 0.05, sfx: 'live.judgement.session', v: 0.7 },
    { t: T_K1, sfx: 'live.judgement.knock', v: 0.9 },
    { t: T_K2, sfx: 'live.judgement.knock', v: 1, pitch: 0.94 },
    { t: T_RAISE, sfx: 'live.judgement.raise', v: 0.7 },
    { t: T_BOLT, sfx: 'live.judgement.thunder', v: 0.9 },
    { t: T_HIT, sfx: 'live.judgement.strike', v: 1 },
    { t: T_VERD, sfx: 'live.judgement.verdict', v: 0.8 },
    { t: T_BACK, sfx: 'live.judgement.adjourn', v: 0.5 },
  ],

  fx: [
    // -- the gavel assembling: gold motes drawn into the hand, then the prop itself (front), every frame from the hand
    { t: 0.08, d: 0.4, pass: 'split', tag: 'energy', fn: (g, lt, C) => { const h = jt(C, 'handS', J0, 3); g.gather({ x: h.x, y: h.y, z: h.z, lt, n: 14, seed: C.seed + 1, dur: [0.14, 0.24], stagger: 0.12, r: [1.6, 2.8], z0: [0.5, 4], swirl: 0, pow: 2, cols: [P.brown, P.main, P.gold, P.core], core: P.core, split: true, y0: h.y }); } },
    { t: T_FORM, d: DUR - T_FORM - 0.12, pass: 'front', tag: 'props', fn: (g, lt, C) => {
      const T = T_FORM + lt, a = sat(lt / 0.2) * (1 - sat((T - (T_BACK + 0.12)) / 0.22));
      gavel(g, C, a, T >= T_BOLT && T < T_HIT ? 0.6 + 0.4 * Math.sin(T * 90) : T < T_HIT + 0.15 && T >= T_HIT ? 1 : 0);
    } },
    // -- at the end it breaks back into gold motes from the hand
    { t: T_BACK + 0.15, d: 0.4, pass: 'split', tag: 'sparks', fn: (g, lt, C) => { const h = headAt(C); g.parts({ x: h.x, y: h.y, z: h.z, lt, n: 10, seed: C.seed + 2, shape: 'px', speed: [0.4, 1.4], up: [1, 2.4], drag: 1.2, grav: -0.5, life: [0.25, 0.4], size: 1, cols: [P.core, P.gold, P.main], split: true }); } },
    // -- each knock: a small square ring stamped at the palm, and half of the court's square laid on the floor
    ...[T_K1, T_K2].map((t) => ({ t, d: 0.3, pass: 'split', tag: 'waves', fn: (g, lt, C) => { const h = headAt(C); g.ring({ x: h.x, y: h.y, z: h.z, r: 0.4 + 1.6 * EASE.out3(sat(lt / 0.2)), sq: 1, w: 1, col: lt < 0.05 ? P.core : P.gold, alpha: 1 - sat(lt / 0.3), kind: 'poly', n: 4, rot: 0.785 }); } })),
    { t: T_K1, d: DUR - T_K1 - 0.08, pass: 'back', tag: 'ground', fn: (g, lt, C) => {
      const T = T_K1 + lt, s = court(C), fade = 1 - sat((T - T_BACK) / 0.3);
      const u = T < T_K2 ? 0.5 * sat(lt / 0.12) : 0.5 + 0.5 * sat((T - T_K2) / 0.12);
      floorSquare(g, s.x, s.y, SQ_R, u, T >= T_HIT && T < T_HIT + 0.08 ? P.core : P.gold, T >= T_HIT ? 2 : 1, 0.9 * fade);
    } },
    // -- the pillars at the corners: thin from the second knock, then down out of the sky full and wide at the strike
    ...[0, 1, 2, 3].map((i) => ({ t: T_K2, d: DUR - T_K2 - 0.05, pass: i < 2 ? 'back' : 'front', tag: 'light', fn: (g, lt, C) => {
      const T = T_K2 + lt, s = court(C), [x, y] = corner(s.x, s.y, SQ_R, i);
      if (T < T_HIT) { const h = 7 * EASE.out3(sat(lt / 0.3)); g.beam({ x, y, z0: 0, z1: h, w: 1, cols: [P.core, P.main], alpha: 0.6 }); return; }
      const k = T - T_HIT, fall = EASE.in3(sat(k / 0.07)), top = 40, burn = sat((T - T_BACK) / 0.35);
      g.beam({ x, y, z0: lerp(top, 0, fall), z1: top * (1 - burn), w: k < 0.08 ? 6 : 4, cols: [P.core, P.gold, P.main], alpha: 0.85 * (1 - sat((T - T_BACK - 0.2) / 0.2)) });
      if (k < 0.3) g.floorLight(x, y, 1.2, P.gold, 0.8 * (1 - k / 0.3));
    } })),
    // -- the charge: thunder from the sky onto the raised gavel's head, crackle round it while he holds
    { t: T_BOLT, d: 0.2, pass: 'front', tag: 'lightning', fn: (g, lt, C) => { const h = headAt(C); g.bolt({ x0: h.x + 1.5 * (C.m || 1), y0: h.y, z0: h.z + 30, x1: h.x, y1: h.y, z1: h.z + 0.3, seed: C.seed + 7, regen: 0.04, disp: 0.12, depth: 5, branches: 2, w: lt < 0.05 ? 2 : 1, cols: BOLT, alpha: 1 - sat((lt - 0.08) / 0.12) }); } },
    { t: T_BOLT, d: T_HIT - T_BOLT, pass: 'front', tag: 'lightning', fn: (g, lt, C) => { const h = headAt(C); for (let i = 0; i < 2; i++) { const a = lt * 13 + i * 3.1; g.bolt({ x0: h.x, y0: h.y, z0: h.z, x1: h.x + Math.cos(a) * 1.1, y1: h.y, z1: h.z + Math.sin(a) * 1.1, seed: C.seed + 9 + i, regen: 0.05, disp: 0.18, depth: 3, branches: 0, w: 1, cols: BOLT, alpha: 0.9 }); } } },
    // -- THE STRIKE: the seal (nested squares out from the contact), straight cracks along its axes and diagonals,
    //    chips, low pressure dust pushed out along the floor
    { t: T_HIT, d: DUR - T_HIT - 0.05, pass: 'back', tag: 'ground', fn: (g, lt, C) => {
      const s = seal(C), fade = 1 - sat((T_HIT + lt - T_BACK) / 0.35);
      for (let i = 0; i < 3; i++) { const st = lt - i * 0.04, R = [0.7, 1.6, 2.8][i]; if (st < 0) continue; floorSquare(g, s.x, s.y, R * EASE.out5(sat(st / 0.08)), 1, st < 0.06 ? P.core : i % 2 ? P.main : P.gold, i ? 1 : 2, fade * (i === 2 ? 0.7 : 0.95)); }
    } },
    { t: T_HIT, d: DUR - T_HIT - 0.05, pass: 'ground', tag: 'crater', fn: (g, lt, C) => {
      const s = seal(C), u = EASE.out3(sat(lt / 0.12)), a = 1 - sat((T_HIT + lt - T_BACK) / 0.35);
      for (let i = 0; i < 8; i++) {
        const d = i % 2 ? Math.SQRT2 : 1, ax = [1, 1, 0, -1, -1, -1, 0, 1][i], ay = [0, 1, 1, 1, 0, -1, -1, -1][i], L = SQ_R * (i % 2 ? 1 : 0.98) * d * (i % 2 ? 0.7 : 1);
        const x1 = s.x + (ax / d) * L * u * d, y1 = s.y + (ay / d) * L * u * d * GSQ;
        g.floorLine({ x0: s.x, y0: s.y + 0.08, x1, y1: y1 + 0.08, u: 1, col: P.ink, w: 2, alpha: a });
        g.floorLine({ x0: s.x, y0: s.y, x1, y1, u: 1, col: lt < 0.08 ? P.core : P.amber, w: 1, alpha: a, glow: P.gold });
      }
    } },
    { t: T_HIT, d: 1.1, pass: 'split', tag: 'debris', fn: (g, lt, C) => { const s = seal(C); g.parts({ x: s.x, y: s.y, z: 0.2, lt, n: 12, seed: C.seed + 30, shape: 'chip', speed: [3, 8], up: [4, 9], grav: 30, rest: 0.3, life: [0.6, 1.0], size: [1, 2], spin: 8, cols: [P.brown, P.main, P.ink], shadow: true, split: true }); } },
    { t: T_HIT, d: 0.9, pass: 'split', tag: 'dust', fn: (g, lt, C) => { const s = seal(C); g.dust({ x: s.x, y: s.y, lt, n: 16, seed: C.seed + 31, r0: [0.3, 0.8], r1: [3.6, 5.2], life: [0.5, 0.85], size: [2, 3], cols: ['#d8c49a', '#8a7454', '#4a3a28'], alpha: 0.55, rise: 0.15, split: true }); } },
    { t: T_HIT, d: 0.35, pass: 'front', tag: 'sparks', fn: (g, lt, C) => { const s = seal(C); g.parts({ x: s.x, y: s.y, z: 0.3, lt, n: 14, seed: C.seed + 32, shape: 'streak', speed: [8, 16], up: [1, 4], grav: 14, drag: 3, life: [0.15, 0.3], len: 0.04, cols: [P.core, P.gold, P.amber], core: P.core, split: true }); } },
    // -- THE VERDICT: four gold brackets close on the defender, a narrow pillar falls on him
    { t: T_VERD, d: T_BACK - T_VERD + 0.3, pass: 'back', tag: 'waves', fn: (g, lt, C) => {
      const f = foeOf(C, F0); if (!f.ok) return;
      const r = lerp(3, 1.2, EASE.out5(sat(lt / 0.12))), a = 1 - sat((lt - (T_BACK - T_VERD)) / 0.3);
      for (let i = 0; i < 4; i++) { const [x, y] = corner(f.x, f.y, r, i), sx = i === 0 || i === 3 ? 1 : -1, sy = i < 2 ? 1 : -1; g.lineW(x, y, 0.03, x + sx * 0.5, y, 0.03, P.gold, 2, a); g.lineW(x, y, 0.03, x, y + sy * 0.5 * GSQ, 0.03, P.gold, 2, a); }
    } },
    { t: T_VERD + 0.06, d: T_BACK - T_VERD + 0.2, pass: 'front', tag: 'light', fn: (g, lt, C) => {
      const f = foeOf(C, F0); if (!f.ok) return;
      const fall = EASE.in3(sat(lt / 0.06)), a = 1 - sat((lt - 0.35) / 0.4);
      g.beam({ x: f.x, y: f.y, z0: lerp(30, 0, fall), z1: 30, w: lt < 0.08 ? 4 : 2, cols: [P.core, P.gold], alpha: 0.75 * a });
      if (lt < 0.3) g.floorLight(f.x, f.y, 1.5, P.gold, 0.7 * (1 - lt / 0.3));
    } },
  ],

  // formal and heavy: a low court drone, wood knocks, a brass swell, thunder, the wood-and-stone strike with the
  // seal's ring, a two-note low brass verdict, a closing knock
  sounds: {
    'live.judgement.session': (s) => { const v = s.osc('sawtooth', 55, 55, 2.4, { gain: 0.05, lp: 260, attack: 0.4 }); s.trem(v, 3, 0.3); s.osc('sine', 110, 110, 2.2, { gain: 0.03, attack: 0.5 }); s.noise(0.5, { type: 'highpass', f0: 5000, gain: 0.02, attack: 0.3 }); return 2.4; },
    'live.judgement.knock': (s) => { s.noise(0.018, { type: 'bandpass', f0: 1500, q: 4, gain: 0.5, attack: 0.0004 }); s.osc('sine', 260, 150, 0.09, { gain: 0.22 }); s.osc('sine', 95, 70, 0.16, { gain: 0.18, at: 0.005 }); return 0.2; },
    'live.judgement.step': (s) => { s.noise(0.03, { type: 'lowpass', f0: 700, gain: 0.25, attack: 0.001 }); s.osc('sine', 90, 55, 0.12, { gain: 0.15 }); return 0.13; },
    'live.judgement.raise': (s) => { s.osc('sawtooth', 73, 110, 0.45, { gain: 0.06, lp: 700, attack: 0.25 }); s.osc('sawtooth', 110, 165, 0.45, { gain: 0.03, lp: 900, attack: 0.3 }); return 0.47; },
    'live.judgement.thunder': (s) => { s.noise(0.025, { type: 'highpass', f0: 2600, gain: 0.45, attack: 0.0003 }); s.crackle(0.22, { f0: 3500, gain: 0.18, rate: 90 }); s.noise(0.9, { type: 'lowpass', f0: 600, f1: 80, gain: 0.2, attack: 0.02, at: 0.04 }); return 1.0; },
    'live.judgement.strike': (s) => {
      s.noise(0.025, { type: 'bandpass', f0: 1100, q: 3, gain: 0.55, attack: 0.0004 });          // wood on the boards
      s.osc('sine', 62, 24, 1.0, { gain: 0.6, attack: 0.002 });                                  // the boom
      s.noise(0.9, { type: 'lowpass', f0: 500, f1: 90, gain: 0.2, attack: 0.01, at: 0.03 });     // the floor
      s.metal(196, 0.9, { gain: 0.06, hp: 1400 });                                               // the seal rings
      s.osc('sawtooth', 55, 55, 0.9, { gain: 0.05, lp: 300, attack: 0.05, at: 0.05 });
      return 1.05;
    },
    'live.judgement.verdict': (s) => { s.osc('sawtooth', 147, 147, 0.32, { gain: 0.07, lp: 900, attack: 0.02 }); s.osc('sawtooth', 98, 98, 0.6, { gain: 0.08, lp: 700, attack: 0.02, at: 0.3 }); s.osc('sine', 49, 49, 0.6, { gain: 0.1, at: 0.3 }); return 0.92; },
    'live.judgement.adjourn': (s) => { s.noise(0.015, { type: 'bandpass', f0: 1600, q: 4, gain: 0.25, attack: 0.0004 }); s.osc('sine', 220, 150, 0.08, { gain: 0.1 }); s.osc('sine', 98, 98, 0.5, { gain: 0.03, attack: 0.1 }); return 0.52; },
  },
};

// ---------------------------------------------------------------- the ultimate overlay kit (registered from fx.js)
// Guilty is played, not watched: riding with him, a still gold square at his feet (the gavel is the game's prop); each
// step of the trial lays one side of a square round the place; a hit is a knock (a small square stamped and a short
// pillar); the finish is the sentence - a pillar of light down from the sky onto the place, the nested-square seal
// stamped into the floor with straight cracks, and four corner pillars (no ring burst, no glint).
const it = (t, d, pass, fn, tag) => ({ t, d, pass, fn, tag });
export function ultKit() {
  return {
    stage: { dark: 0.5, pool: 40, rim: 0.8, rimCol: P.gold, floor: 0.25, floorCol: P.amber },
    trail: { col: P.main, tint: 0.7, life: 0.22, alpha: 0.45 },
    fx: [
      { t: 0, pass: 'back', tag: 'ground', fn: (g, lt, C) => { if (C.env > 0.03) floorSquare(g, C.hx, C.hy, 1.3, 1, P.gold, 1, 0.7 * C.env); } },
    ],
    start: () => [
      it(0, 0.6, 'back', (g, lt, C, b) => floorSquare(g, b.x, b.y, 3, sat(lt / 0.2), P.gold, 2, 1 - sat((lt - 0.3) / 0.3)), 'ground'),
      it(0, 0.3, 'front', (g, lt, C, b) => g.bolt({ x0: b.x + 1, y0: b.y, z0: 30, x1: b.x, y1: b.y, z1: 5, seed: b.seed, regen: 0.04, disp: 0.12, depth: 5, branches: 1, w: 1, cols: BOLT, alpha: 1 - sat((lt - 0.1) / 0.2) }), 'lightning'),
    ],
    step: () => [it(0, 0.8, 'back', (g, lt, C, b) => { const k = (b.seed | 0) & 3, A = corner(b.x, b.y, 2.2, k), B = corner(b.x, b.y, 2.2, (k + 1) & 3), u = sat(lt / 0.1); g.lineW(A[0], A[1], 0.03, lerp(A[0], B[0], u), lerp(A[1], B[1], u), 0.03, P.gold, 1, 1 - sat((lt - 0.4) / 0.4)); }, 'ground')],
    hit: () => [
      it(0, 0.3, 'split', (g, lt, C, b) => g.ring({ x: b.x, y: b.y, z: (b.z || 0) + 2.5, r: 0.4 + 1.4 * EASE.out3(sat(lt / 0.2)), sq: 1, w: 1, col: lt < 0.05 ? P.core : P.gold, alpha: 1 - sat(lt / 0.3), kind: 'poly', n: 4, rot: 0.785 }), 'waves'),
      it(0, 0.35, 'front', (g, lt, C, b) => g.beam({ x: b.x, y: b.y, z0: lerp(12, 0, EASE.in3(sat(lt / 0.06))), z1: 12, w: 2, cols: [P.core, P.gold], alpha: 0.7 * (1 - sat((lt - 0.1) / 0.25)) }), 'light'),
    ],
    finish: () => [
      it(0, 0.9, 'front', (g, lt, C, b) => g.beam({ x: b.x, y: b.y, z0: lerp(36, 0, EASE.in3(sat(lt / 0.07))), z1: 36, w: lt < 0.1 ? 6 : 3, cols: [P.core, P.gold, P.main], alpha: 0.85 * (1 - sat((lt - 0.4) / 0.5)) }), 'light'),
      it(0.05, 1.8, 'back', (g, lt, C, b) => { const a = 1 - sat((lt - 1.2) / 0.6); for (let i = 0; i < 3; i++) { const st = lt - i * 0.05; if (st > 0) floorSquare(g, b.x, b.y, [0.8, 1.8, 3][i] * EASE.out5(sat(st / 0.08)), 1, st < 0.06 ? P.core : P.gold, i ? 1 : 2, a); } }, 'ground'),
      it(0.05, 1.6, 'ground', (g, lt, C, b) => { const u = EASE.out3(sat(lt / 0.12)), a = 1 - sat((lt - 1.0) / 0.6); for (let i = 0; i < 4; i++) { const an = (i * Math.PI) / 2, x1 = b.x + Math.cos(an) * 3.4 * u, y1 = b.y + Math.sin(an) * 3.4 * u * GSQ; g.floorLine({ x0: b.x, y0: b.y + 0.08, x1, y1: y1 + 0.08, u: 1, col: P.ink, w: 2, alpha: a }); g.floorLine({ x0: b.x, y0: b.y, x1, y1, u: 1, col: P.amber, w: 1, alpha: a, glow: P.gold }); } }, 'crater'),
      ...[0, 1, 2, 3].map((i) => it(0.08, 1.2, i < 2 ? 'back' : 'front', (g, lt, C, b) => { const [x, y] = corner(b.x, b.y, 3, i); g.beam({ x, y, z0: lerp(24, 0, EASE.in3(sat(lt / 0.07))), z1: 24, w: 3, cols: [P.core, P.gold, P.main], alpha: 0.8 * (1 - sat((lt - 0.6) / 0.6)) }); }, 'light')),
      it(0.05, 0.9, 'split', (g, lt, C, b) => g.dust({ x: b.x, y: b.y, lt, n: 12, seed: b.seed + 4, r0: [0.3, 0.8], r1: [3, 4.6], life: [0.5, 0.85], size: [2, 3], cols: ['#d8c49a', '#8a7454', '#4a3a28'], alpha: 0.55, rise: 0.15, split: true }), 'dust'),
    ],
    // a blink: a straight gold line ruled along the floor between the two places, square ends
    dash: () => [it(0, 0.4, 'back', (g, lt, C, b) => { const a = 1 - sat(lt / 0.4); g.lineW(b.x, b.y, 0.03, b.x1, b.y1, 0.03, P.gold, 2, a); floorSquare(g, b.x, b.y, 0.5, 1, P.core, 1, a); floorSquare(g, b.x1, b.y1, 0.5, 1, P.core, 1, a); }, 'ground')],
  };
}
