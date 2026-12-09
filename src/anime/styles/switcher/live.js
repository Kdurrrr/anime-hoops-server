// SWITCHER's Awakening, "MY POOKIE", as a live cinematic with the real player, and his live ultimate overlay. Pure
// data + draw functions, registered by registerLive(anime) from the Style's install() - the page only. Nothing in
// src/anime/live is edited. Presentation only: no body, ball or score is touched.
//
// (q14) The idea: TWO PLACES AT ONCE. A silver glint leaves his chest and lands beside him; the friend stands there
// (his OWN real body, re-posed every frame and tinted - never a drawn person), moving in perfect sync with him. They
// trade places on a small clap, wind up together, and trade back on the big one. Reference (quality/research/
// switcher.md, OBSERVED 04:04-04:11): the falling locket, the friend leaning in beside him, the burst on return; the
// Brothers notes: both bodies SWAP places with a white crossing streak and a clap spark at each swap.
// The six phases (2.6 s, the Style's hold):
//   ESTABLISHMENT 0 - 0.45   pull out to 0.8 on him and the defender, light still up; the glint arcs from his chest to
//                            the friend's spot and lands there with a ring
//   ANTICIPATION  0.45 - 1.0 the friend fades in at the spot (his real body, in sync); the hips turn to him; both wind
//                            up, arms spread back; a creeping push in; a thread of light runs between the two spots
//   ESCALATION    1.0 - 1.42 SWAP ONE on a small chest clap: he is at the friend's spot, the friend at his; crossing
//                            paths at two heights; a bigger wind-up, the weak foot steps out wide (a twin plant)
//   CLIMAX        1.42       THE CLAP overhead and SWAP TWO (both home) - THE SPLIT: the frame cut in two at the point
//                            between them (a torn seam standing there), his half of the world deep violet, the friend's
//                            warm crimson, both bodies flashing white as one; a long X across both spots, twin shock
//                            rings, a flat spray off the meeting hands, a sideways kick (no flash, no flat frame)
//   AFTERMATH     1.5 - 2.2  the two stand side by side, in sync, under counter-turning rings; the title; the frame
//                            opens on the defender
//   RETURN        2.2 - 2.6  the friend thins out, camera, light and body home
import { registerLiveScript } from '../../live/scripts/index.js';
import { registerUlt } from '../../live/ult.js';
import { sat, lerp, qa } from '../../live/kit.js';
import { AWAKEN, FRIEND, PALETTE as K } from './config.js';

const P = { core: K.white, hot: '#FFFFFF', mid: K.main, deep: K.deep, gold: K.glow, glow: K.glow, pink: K.crimson, pinkLo: K.redBlack, silver: '#DDE3EE', ink: '#0C0614', dark: '#120A1C', bright: K.glow };
const DUR = AWAKEN.hold;                      // 2.6
const D = -3.8;                               // ft from his spot to the friend's, along his facing side (negative: the friend
                                              // stands at his back, on the open side, away from the defender he faces)
const T_GLINT = 0.12, T_LAND = 0.45, T_SW1 = 1.0, T_CLAP = 1.42, T_OPEN = 1.9, T_FADE = 2.2;
const J = {};                                 // (a scratch point for C.joint)
const rnd = (s) => { const x = Math.sin(s * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); };
// where the two are at script time T (world feet): `me` = the body, `fr` = the friend. Between the swaps he stands on
// the friend's spot and the friend on his.
const swapped = (T) => T >= T_SW1 && T < T_CLAP;
const spots = (C, T) => { const A = { x: C.x, y: C.y }, B = { x: C.x + (C.m || 1) * D, y: C.y }; return swapped(T) ? { me: B, fr: A } : { me: A, fr: B }; };
const chestOf = (C) => (C.joint ? C.joint('chest', J) : { x: C.hx, y: C.hy, z: 4.2 });

// a pixel line between two points in the air (world feet), drawn up to u (0..1), w px
function seg(g, x0, y0, z0, x1, y1, z1, u, col, a, w = 1) {
  if (a <= 0 || u <= 0) return;
  g.lineW(x0, y0, z0, lerp(x0, x1, u), lerp(y0, y1, u), lerp(z0, z1, u), col, w, a);
}
// the crossing paths of an exchange: two thin lines A->B and B->A at different heights that cross between them
function crossing(g, lt, C, big) {
  const A = { x: C.x, y: C.y }, B = { x: C.x + (C.m || 1) * D, y: C.y }, u = sat(lt / 0.05), a = 1 - sat((lt - 0.08) / (big ? 0.4 : 0.22));
  const zl = 1.1, zh = big ? 5.2 : 4.2;
  seg(g, A.x, A.y, zl, B.x, B.y, zh, u, P.hot, a, big && lt < 0.12 ? 2 : 1);
  seg(g, B.x, B.y, zl, A.x, A.y, zh, u, P.glow, a, big && lt < 0.12 ? 2 : 1);
  if (big) { const e = Math.sign(B.x - A.x || 1) * 2.4; seg(g, A.x - e, A.y + 0.3, 0.05, B.x + e, B.y - 0.3, 0.05, u, P.core, a * 0.8); seg(g, A.x - e, A.y - 0.3, 0.05, B.x + e, B.y + 0.3, 0.05, u, P.pink, a * 0.8); }
}
// the silver glint (the locket): a 3 px diamond with a 1 px sparkle
function glintPx(g, x, y, z, a, big) {
  const c = g.c, X = Math.round(g.X(x)), Y = Math.round(g.Y(y, z));
  c.globalAlpha = a; c.fillStyle = P.silver;
  c.fillRect(X, Y - 1, 1, 3); c.fillRect(X - 1, Y, 3, 1);
  c.fillStyle = P.hot; c.fillRect(X, Y, 1, 1);
  if (big) { c.globalAlpha = a * 0.7; c.fillRect(X, Y - 3, 1, 1); c.fillRect(X, Y + 3, 1, 1); c.fillRect(X - 3, Y, 1, 1); c.fillRect(X + 3, Y, 1, 1); }
  c.globalAlpha = 1;
}

// the friend: his own real body, stamped every 0.05 s at the friend's spot (the pose of that instant: they move as one)
const FR_COL = FRIEND.tint;
const friendCues = [];
for (let t = 0.48; t <= T_FADE + 0.12; t += 0.05) {
  const T = +t.toFixed(3), dx = swapped(T) ? -D : D;
  const a = 0.78 * sat((T - 0.46) / 0.3) * (1 - sat((T - T_FADE) / 0.14));
  if (a > 0.02) friendCues.push({ t: T, ghost: { col: FR_COL, tint: 0.5, life: 0.085, hold: 0.05, alpha: a, dx }, at: T });
}

// THE SPLIT (the climax picture, 1.42 - 1.75): two places at once - the frame is cut down the middle at the point
// between the two spots, a torn seam standing there from the floor up, and each half of the world takes its own
// light: his half sinks into deep violet night, the friend's half goes warm and pale crimson (behind both bodies; the two of them
// stay as they are, clapping as one). Held a beat, then the halves close back into one court.
function split(g, C, lt) {
  const a = lt < 0.26 ? 1 : 1 - sat((lt - 0.26) / 0.3);
  if (a <= 0.02) return;
  const c = g.c, cam = g.cam, W = g.W, H = g.H, mx = C.x + (C.m || 1) * D * 0.5, sx = Math.round(g.X(mx));
  const x0 = Math.floor(cam.x) - 2, x1 = x0 + W + 4, y0 = Math.floor(cam.y) - 2, y1 = y0 + H + 4, meLeft = (C.m || 1) * D > 0;
  const open = 1 - Math.pow(1 - sat(lt / 0.05), 3), gap = Math.round(2 * open);
  c.globalAlpha = qa(0.66 * a); c.fillStyle = P.deep;                                       // his half: night
  if (meLeft) c.fillRect(x0, y0, sx - gap - x0, y1 - y0); else c.fillRect(sx + gap, y0, x1 - sx - gap, y1 - y0);
  for (const [col, k] of [[P.pink, 0.36], [P.core, 0.2]]) {                                 // the friend's half: warm light
    c.globalAlpha = qa(k * a); c.fillStyle = col;
    if (meLeft) c.fillRect(sx + gap, y0, x1 - sx - gap, y1 - y0); else c.fillRect(x0, y0, sx - gap - x0, y1 - y0);
  }
  c.globalAlpha = 1;
  // the seam: a torn opening standing at the cut, from the floor up through the frame
  g.seam({ x0: mx, y0: C.y - 9, x1: mx, y1: C.y + 4, z: 0, open: open * a, w: 5, lt, seed: C.seed + 31, cols: [P.hot, P.glow, P.ink, P.silver, P.dark] });
}

const script = {
  id: 'switcher', name: AWAKEN.cine, dur: DUR, tail: 1.4, pal: P,
  title: { t: 1.56, d: 0.62, text: AWAKEN.name, scale: 2, y: 0.22, pal: ['#ffffff', P.glow], bar: P.ink },
  body: {
    // he looks at the friend's side, then at the friend's NEW side after the swap, the camera on the clap, the friend
    face: [[0, 0.1], [0.45, -0.45, 'io'], [T_SW1 - 0.01, -0.4], [T_SW1, 0.4, 'hold'], [1.36, 0.22], [T_CLAP, 0, 'snap'], [1.9, -0.32, 'io'], [2.45, 0.05, 'io'], [DUR, 0]],
    hip: [[0, 0], [0.45, -0.3, 'io'], [0.9, -0.18], [T_SW1, 0.32, 'snap'], [1.34, 0.1], [T_CLAP, -0.22, 'snap'], [1.8, 0, 'out3']], hipLag: 0.07, hipFollow: 0.6,
    crouch: [[0, 0.1], [0.3, 0.12], [0.62, 0.22], [0.92, 0.32, 'io'], [0.98, 0.15, 'snap'], [1.08, 0.28, 'out3'], [1.36, 0.48, 'io'], [T_CLAP, 0.04, 'snap'], [1.62, 0.3, 'back'], [2.2, 0.18], [DUR, 0.1]],
    lift: [[0, 0], [1.37, 0], [T_CLAP, 0.3, 'snap'], [1.47, 0.32], [1.58, 0, 'in3'], [DUR, 0]],
    lf: [[0, 0], [0.92, -0.14, 'io'], [0.98, 0.24, 'snap'], [1.08, 0, 'out3'], [1.36, -0.26, 'io'], [T_CLAP, 0.36, 'snap'], [1.62, 0.08, 'back'], [DUR, 0, 'io']],
    lr: [[0, 0], [0.45, -0.12, 'io'], [T_SW1, 0.12, 'snap'], [T_CLAP, 0, 'snap'], [1.9, -0.08, 'io'], [DUR, 0]],
    nod: [[0, 0], [0.3, 0.35, 'io'], [0.5, -0.12, 'out3'], [0.92, 0.3, 'io'], [T_SW1, 0.05, 'snap'], [1.36, 0.4, 'io'], [T_CLAP, -0.3, 'snap'], [1.7, 0.05, 'out3'], [DUR, 0, 'io']],
    wide: [[0, 0], [0.62, 0.3], [0.92, 0.45, 'io'], [0.98, 0.28, 'snap'], [1.36, 0.6, 'io'], [T_CLAP, 0.3, 'snap'], [1.62, 0.42, 'back'], [2.3, 0.3], [DUR, 0, 'io']],
    // the hands: to the chest (the locket), a toss toward the spot, spread back, a small clap, spread back and up, THE
    // CLAP overhead in front, a slow parting
    hS: [[0, [0.2, 0.5, -1.9]], [0.28, [0.4, 0.2, -0.7], 'io'], [T_LAND - 0.05, [0.75, 1.0, 0.2], 'snap'], [0.62, [0.3, 1.3, -0.6], 'out3'], [0.92, [-0.35, 1.45, -0.2], 'io'], [0.98, [0.55, 0.05, -0.25], 'snap'], [1.06, [0.5, 0.25, -0.4], 'out3'], [1.36, [-0.45, 1.6, 0.6], 'io'], [T_CLAP, [0.62, 0.0, 0.95], 'snap'], [1.5, [0.7, 0.05, 1.05]], [1.85, [0.45, 0.7, -0.5], 'io'], [2.3, [0.3, 0.6, -1.4], 'io'], [DUR, [0.2, 0.5, -1.9], 'io']],
    hW: [[0, [0.2, 0.5, -1.9]], [0.3, [0.25, 0.55, -1.6], 'io'], [0.62, [0.3, 1.2, -0.7], 'io'], [0.92, [-0.35, 1.45, -0.2], 'io'], [0.98, [0.55, 0.05, -0.25], 'snap'], [1.06, [0.5, 0.25, -0.4], 'out3'], [1.36, [-0.45, 1.6, 0.6], 'io'], [T_CLAP, [0.62, 0.0, 0.95], 'snap'], [1.5, [0.7, 0.05, 1.05]], [1.85, [0.45, 0.7, -0.5], 'io'], [2.3, [0.3, 0.6, -1.4], 'io'], [DUR, [0.2, 0.5, -1.9], 'io']],
    pS: [[0, 1]], pW: [[0, 1]],
    // the weak foot steps out wide in the escalation (a plant), and he lands the clap's hop (a plant)
    fW: [[0, [-0.05, 0.5, 0]], [1.1, [-0.05, 0.5, 0]], [1.17, [-0.08, 0.72, 0.5], 'out3'], [1.26, [-0.1, 0.92, 0], 'in3'], [2.25, [-0.1, 0.9, 0]], [DUR, [-0.05, 0.5, 0]]],
    fS: [[0, [0.05, 0.5, 0]], [1.1, [0.05, 0.5, 0]], [1.36, [0.1, 0.75, 0], 'io'], [2.25, [0.1, 0.75, 0]], [DUR, [0.05, 0.5, 0]]],
    fSon: [[0, 0], [0.3, 1], [2.3, 1], [DUR, 0]], fWon: [[0, 0], [0.3, 1], [2.3, 1], [DUR, 0]],
    // the exchange: he is at the friend's spot between the two claps (a cut, both ways)
    slide: [[0, [0, 0]], [T_SW1, [D, 0], 'hold'], [T_CLAP, [0, 0], 'hold'], [DUR, [0, 0]]],
    hair: 1.2,
    ballOn: [[0, 0]],
  },
  lens: {
    follow: 0.5,
    z: [[0, 1], [0.38, 0.8, 'crit'], [0.5, 0.82], [0.95, 1.45, 'push'], [T_SW1, 1.58, 'snap'], [1.12, 1.5, 'out3'], [1.38, 1.72, 'push'], [T_CLAP, 1.95, 'snap'], [1.6, 1.6, 'crit'], [T_OPEN, 1.18, 'io'], [2.2, 1.14], [2.55, 1, 'io']],
    target: [[0, 'hero'], [0.38, 'pair:defender', 'crit'], [0.5, 'pair:defender'], [0.9, 'hero', 'io'], [1.75, 'hero'], [T_OPEN + 0.05, 'pair:defender', 'crit'], [2.2, 'pair:defender'], [2.5, 'hero', 'io']],
    // keep the pair centred: before and after the swaps the friend is at his back side (ox +), between them the camera
    // already sits half-way (follow 0.5)
    ox: [[0, 0], [0.5, 0], [0.9, 0.05, 'io'], [T_SW1, 0, 'hold'], [T_CLAP, 0.055, 'hold'], [1.75, 0.045], [T_OPEN + 0.05, 0, 'io']],
    oy: [[0, 0], [0.95, 0.04], [T_CLAP, 0.07, 'snap'], [1.9, 0.02], [2.55, 0]],
    roll: [[0, 0], [0.95, 0], [T_SW1, 2.2, 'snap'], [1.3, 0.5, 'out3'], [T_CLAP, -2.6, 'snap'], [1.85, 0, 'out3']],
    fz: [[0, 3.3], [1.38, 3.8], [T_CLAP, 3.1, 'snap'], [2.0, 3.3]],
  },
  shake: [{ t: T_SW1, amp: 0.9, f: 24, d: 14 }, { t: T_CLAP, amp: 2.0, f: 26, d: 11, f2: 41 }],
  // the exchange throws the frame sideways: once one way, once (harder) the other
  kick: [{ t: T_SW1, amp: 3.2, dir: 0, f: 11 }, { t: T_CLAP, amp: 7, dir: Math.PI, f: 9, damp: 0.5, roll: -1.4 }, { t: 1.58, amp: 1.6, dir: 'down', f: 10 }],
  stage: {
    col: '#06030C',
    dark: [[0, 0], [0.38, 0.3, 'out'], [0.5, 0.45], [0.92, 0.85, 'io'], [T_SW1 - 0.005, 0.88], [T_SW1, 0.55, 'hold'], [1.1, 0.86], [1.4, 0.92], [T_CLAP, 0.6, 'hold'], [1.7, 0.8, 'out3'], [2.2, 0.7], [2.55, 0, 'io']],
    pool: [[0, 70], [0.5, 66], [0.92, 48, 'io'], [1.4, 36, 'io'], [T_CLAP, 58, 'hold'], [2.2, 64], [2.55, 80]],
    bars: [[0, 0], [0.3, 0.1, 'out3'], [2.2, 0.1], [2.55, 0, 'io']],
    rimCol: P.glow, rim: [[0, 0], [0.5, 0.3], [0.95, 0.8], [T_CLAP, 1, 'hold'], [1.8, 0.6], [2.3, 0.3], [2.55, 0]],
    floorCol: P.mid, floor: [[0, 0], [0.5, 0.2], [1.4, 0.4], [T_CLAP, 0.75, 'hold'], [2.2, 0.3], [DUR, 0]],
    floorR: [[0, 2.5], [1.4, 2.5], [T_CLAP, 6, 'hold'], [DUR, 4]],
    vignCol: P.ink, vign: [[0, 0], [0.5, 0.4], [0.95, 0.72], [2.2, 0.72], [2.55, 0]],
  },
  aura: {
    k: [[0.4, 0], [0.92, 0.35, 'io'], [T_SW1, 0.9, 'hold'], [1.2, 0.5], [1.4, 0.75], [T_CLAP, 1.2, 'hold'], [1.8, 0.8], [2.5, 0, 'io']],
    h: 10, amp: 1.2, speed: 1.6, side: 2, w: 2, alpha: 0.75, cols: [P.core, P.glow, P.mid, P.deep],
  },
  // (no flash, no flat frame, no radial lines: the climax is THE SPLIT - the world cut in two at the seam between
  // them, his half and the friend's half each in its own light; see split() and the seam item)
  lines: [],
  // every plant is a twin: dust at his foot AND at the same foot of the friend (they move as one)
  plant: {
    sfx: 'live.switcher.step', v: 0.7,
    fx: [
      { d: 0.7, pass: 'split', tag: 'dust', fn: (g, lt, C, it) => { const dx = (swapped(it.plant.t) ? -1 : 1) * (C.m || 1) * D; for (let k = 0; k < 2; k++) g.dust({ x: it.x + k * dx, y: it.y, lt, n: 5, seed: C.seed + 70 + it.plant.i * 3 + k, r0: [0.2, 0.4], r1: [1, 2], life: [0.35, 0.6], size: [2, 3], cols: ['#4a3466', '#2a1c3c', '#140c1e'], alpha: 0.5, rise: 0.3, split: true }); } },
      { d: 0.24, pass: 'ground', tag: 'waves', fn: (g, lt, C, it) => { const dx = (swapped(it.plant.t) ? -1 : 1) * (C.m || 1) * D; for (let k = 0; k < 2; k++) g.wave({ x: it.x + k * dx, y: it.y, lt, dur: 0.22, r0: 0.2, r1: 1.6, w0: 1, w1: 1, cols: [P.core, P.mid] }); } },
    ],
  },
  cues: [
    { t: 0.0, sfx: 'live.switcher.hum', v: 0.6 },
    { t: T_LAND, sfx: 'live.switcher.call', v: 0.8 },
    { t: 0.47, ghost: { col: '#ffffff', tint: 1, life: 0.16, alpha: 0.7, add: true, dx: D }, at: 0.47 },
    { t: 0.62, sfx: 'live.switcher.wind', v: 0.7 },
    { t: T_SW1, sfx: 'live.switcher.swap', v: 0.85 },
    // the exchange: both bodies flash white at once, where they now stand
    { t: T_SW1, ghost: { col: '#ffffff', tint: 1, life: 0.1, alpha: 0.85, add: true }, at: T_SW1 },
    { t: T_SW1, ghost: { col: '#ffffff', tint: 1, life: 0.1, alpha: 0.85, add: true, dx: -D }, at: T_SW1 },
    { t: 1.1, sfx: 'live.switcher.wind', v: 0.9, pitch: 1.25 },
    { t: T_CLAP, sfx: 'live.switcher.clap', v: 1 },
    { t: T_CLAP, ghost: { col: '#ffffff', tint: 1, life: 0.14, alpha: 0.9, add: true }, at: T_CLAP },
    { t: T_CLAP, ghost: { col: '#ffffff', tint: 1, life: 0.14, alpha: 0.9, add: true, dx: D }, at: T_CLAP },
    { t: 1.62, sfx: 'live.switcher.after', v: 0.7 },
    ...friendCues,
  ],
  fx: [
    // -- ESTABLISHMENT: the glint leaves his chest and arcs to the friend's spot
    { t: T_GLINT, d: T_LAND - T_GLINT, pass: 'front', tag: 'props', fn: (g, lt, C) => {
      const u = sat(lt / (T_LAND - T_GLINT)), c0 = C.R.ch0 || (C.R.ch0 = { ...chestOf(C) }), bx = C.x + (C.m || 1) * D;
      const x = lerp(c0.x, bx, u), y = lerp(c0.y, C.y, u), z = lerp(c0.z, 0.1, u) + Math.sin(u * Math.PI) * 3.2;
      glintPx(g, x, y, z, 1, (lt * 14) % 2 < 1);
      g.glow(x, y, z, 6, P.glow, 0.5, 1, 2);
    } },
    { t: T_GLINT, d: T_LAND - T_GLINT + 0.1, pass: 'front', tag: 'sparks', fn: (g, lt, C) => g.parts({ x: C.x + (C.m || 1) * D * 0.5, y: C.y, z: [2, 5], lt, n: 6, seed: C.seed + 1, shape: 'px', r: [0.2, 1.6], radial: false, up: [-1, 1], life: [0.2, 0.35], stagger: 0.3, cols: [P.silver, P.glow], alpha: 0.8 }) },
    // the landing: a ring and light where the friend will stand
    { t: T_LAND, d: 0.4, pass: 'ground', tag: 'waves', fn: (g, lt, C) => g.wave({ x: C.x + (C.m || 1) * D, y: C.y, lt, dur: 0.36, r0: 0.2, r1: 2.4, w0: 2, w1: 1, cols: [P.hot, P.silver, P.glow, P.mid], glow: P.glow }) },
    { t: T_LAND, d: 0.2, pass: 'front', tag: 'light', fn: (g, lt, C) => g.glint({ x: C.x + (C.m || 1) * D, y: C.y, z: 0.4, lt, dur: 0.18, r: 6, col: P.hot, glow: P.glow }) },
    // -- the two spots, the whole time they are a pair: rings under both, turning against each other
    { t: T_LAND + 0.05, d: DUR - T_LAND + 0.6, pass: 'ground', tag: 'ground', fn: (g, lt, C) => {
      const T = lt + T_LAND + 0.05, S = spots(C, T), a = 0.75 * sat(lt / 0.25) * (1 - sat((T - T_FADE) / 0.6));
      g.ring({ x: S.me.x, y: S.me.y, r: 1.05, w: 1, col: P.glow, alpha: a, kind: 'dash', n: 6, frac: 0.55, rot: T * 2.2 });
      g.ring({ x: S.fr.x, y: S.fr.y, r: 1.05, w: 1, col: P.glow, alpha: a, kind: 'dash', n: 6, frac: 0.55, rot: -T * 2.2 });
      g.floorLight(S.fr.x, S.fr.y, 1.6, P.mid, 0.5 * a);
    } },
    // -- ANTICIPATION: a thread between the spots, two motes running it in opposite directions (they will cross)
    { t: 0.55, d: T_CLAP - 0.55, pass: 'ground', tag: 'energy', fn: (g, lt, C) => {
      const A = { x: C.x, y: C.y }, B = { x: C.x + (C.m || 1) * D, y: C.y }, a = 0.55 * sat(lt / 0.2);
      g.floorLine({ x0: A.x, y0: A.y, x1: B.x, y1: B.y, u: 1, col: P.mid, dash: 0.35, alpha: a });
      for (let k = 0; k < 2; k++) { const u = ((lt * 1.6 + k * 0.5) % 1), v = k ? 1 - u : u; glintPx(g, lerp(A.x, B.x, v), A.y, 0.05, a + 0.3, false); }
    } },
    { t: 0.6, d: 0.4, pass: 'split', tag: 'energy', fn: (g, lt, C) => { const S = spots(C, 0.6); for (let k = 0; k < 2; k++) { const p = k ? S.fr : S.me; g.gather({ x: p.x, y: p.y, z: 3.4, lt, n: 7, seed: C.seed + 2 + k, r: [1.4, 2.6], z0: [0, 5], dur: [0.25, 0.38], loop: 0.38, until: 0.1, swirl: k ? -1.3 : 1.3, len: 0.05, cols: [P.deep, P.mid, P.glow], core: P.core, split: true }); } } },
    // -- SWAP ONE: crossing paths, a compression then a release ring at both spots, a glint at both chests
    { t: T_SW1, d: 0.32, pass: 'front', tag: 'sparks', fn: (g, lt, C) => crossing(g, lt, C, false) },
    { t: T_SW1 - 0.06, d: 0.38, pass: 'ground', tag: 'waves', fn: (g, lt, C) => { const S = spots(C, T_SW1); for (const p of [S.me, S.fr]) { if (lt < 0.06) g.wave({ x: p.x, y: p.y, lt, dur: 0.06, r0: 1.6, r1: 0.3, ease: 'in3', w0: 1, w1: 2, cols: [P.mid, P.glow] }); else g.wave({ x: p.x, y: p.y, lt: lt - 0.06, dur: 0.3, r0: 0.3, r1: 2.8, w0: 2, w1: 1, cols: [P.hot, P.glow, P.mid] }); } } },
    { t: T_SW1, d: 0.14, pass: 'front', tag: 'light', fn: (g, lt, C) => { const S = spots(C, T_SW1); for (const p of [S.me, S.fr]) g.glint({ x: p.x, y: p.y, z: 3.6, lt, dur: 0.13, r: 6, col: P.hot, glow: P.glow }); } },
    // -- the bigger wind-up: the air between them pulls in to the midpoint
    { t: 1.08, d: T_CLAP - 1.08, pass: 'split', tag: 'energy', fn: (g, lt, C) => g.gather({ x: C.x + (C.m || 1) * D * 0.5, y: C.y, z: 3.8, lt, n: 18, seed: C.seed + 4, r: [2.6, 4.6], z0: [0, 7], dur: [0.2, 0.3], loop: 0.3, until: 0.2, swirl: 0.4, bothWays: true, pow: 2.6, len: 0.06, cols: [P.deep, P.mid, P.glow, P.core], core: P.core, glow: P.mid, split: true }) },
    // -- THE SPLIT (1.42 - 1.75): the frame cut in two between them, each half in its own light, the seam
    { t: T_CLAP, d: 0.6, pass: 'back', tag: 'light', fn: (g, lt, C) => split(g, C, lt) },
    // -- THE CLAP (1.42): the long X, twin shock rings, the flat spray off the meeting hands, a star of light
    { t: T_CLAP, d: 0.55, pass: 'front', tag: 'sparks', fn: (g, lt, C) => crossing(g, lt, C, true) },
    { t: T_CLAP, d: 0.5, pass: 'split', tag: 'waves', fn: (g, lt, C) => { const S = spots(C, T_CLAP); g.wave({ x: S.me.x, y: S.me.y, lt, dur: 0.46, r0: 0.3, r1: 6.5, w0: 3, w1: 1, cols: [P.hot, P.core, P.glow, P.mid], split: true, glow: P.glow, glowA: 0.3 }); g.wave({ x: S.fr.x, y: S.fr.y, lt, dur: 0.46, r0: 0.3, r1: 6.5, w0: 3, w1: 1, cols: [P.hot, P.core, P.glow, P.mid], split: true }); } },
    { t: T_CLAP + 0.05, d: 0.55, pass: 'ground', tag: 'waves', fn: (g, lt, C) => g.wave({ x: C.x + (C.m || 1) * D * 0.5, y: C.y, lt, dur: 0.5, r0: 1, r1: 9, w0: 2, w1: 1, cols: [P.pink, P.mid, P.deep], kind: 'dash', n: 16, frac: 0.4, rot: lt * 2 }) },
    { t: T_CLAP, d: 0.6, pass: 'split', tag: 'sparks', fn: (g, lt, C) => { const h = C.joint ? C.joint('handS', J) : { x: C.hx, y: C.hy, z: 5.4 }; for (let k = 0; k < 2; k++) g.parts({ x: h.x, y: h.y, z: h.z, lt, n: 14, seed: C.seed + 5 + k, shape: 'streak', dir: k ? Math.PI : 0, spread: 0.35, speed: [9, 22], up: [-2, 4], grav: 6, drag: 3, life: [0.18, 0.42], len: 0.05, size: [1, 2], cols: [P.hot, P.core, P.glow, P.pink], core: P.hot, glow: P.glow, split: true }); } },
    { t: T_CLAP, d: 0.22, pass: 'front', tag: 'light', fn: (g, lt, C) => { const h = C.joint ? C.joint('handS', J) : { x: C.hx, y: C.hy, z: 5.4 }, k = 1 - sat(lt / 0.22); g.glint({ x: h.x, y: h.y, z: h.z, lt, dur: 0.2, r: 11, col: P.hot, glow: P.glow }); g.glow(h.x, h.y, h.z, 34 * k + 4, P.glow, 0.8 * k, 0.6); } },
    { t: T_CLAP, d: 1.1, pass: 'split', tag: 'debris', fn: (g, lt, C) => g.parts({ x: C.x + (C.m || 1) * D * 0.5, y: C.y, z: 0.2, lt, n: 14, seed: C.seed + 7, shape: 'shard', r: [0.3, 2.4], speed: [2, 7], up: [4, 9], grav: 22, rest: 0.3, life: [0.6, 1.0], size: [1, 2], spin: 10, cols: [P.mid, P.deep, P.pinkLo], colMode: 'random', core: P.core, shadow: true, split: true }) },
    // -- AFTERMATH: violet and crimson motes falling round both, the line between them fading
    { t: 1.55, d: 1.2, pass: 'split', tag: 'sparks', fn: (g, lt, C) => { const S = spots(C, 1.6); for (let k = 0; k < 2; k++) { const p = k ? S.fr : S.me; g.parts({ x: p.x, y: p.y, lt, n: 9, seed: C.seed + 8 + k, shape: 'ember', radial: false, r: [0.3, 1.6], z: [3, 6.5], up: [-1.6, -0.6], grav: 0, turb: 0.25, life: [0.5, 0.9], loop: 0.6, until: 0.6, size: [1, 1], cols: [P.core, P.glow, P.pink, P.mid], alpha: 0.85, split: true }); } } },
    { t: T_CLAP + 0.1, d: 1.2, pass: 'ground', tag: 'ground', fn: (g, lt, C) => { const a = 0.7 * (1 - sat(lt / 1.1)); g.floorLine({ x0: C.x, y0: C.y, x1: C.x + (C.m || 1) * D, y1: C.y, u: 1, col: P.core, alpha: a }); g.floorLine({ x0: C.x, y0: C.y + 0.12, x1: C.x + (C.m || 1) * D, y1: C.y + 0.12, u: 1, col: P.pink, alpha: a * 0.6 }); } },
    // -- RETURN: the friend's spot breathes out once as he leaves
    { t: T_FADE + 0.04, d: 0.28, pass: 'ground', tag: 'waves', fn: (g, lt, C) => g.wave({ x: C.x + (C.m || 1) * D, y: C.y, lt, dur: 0.26, r0: 0.4, r1: 2.0, w0: 1, w1: 1, cols: [P.core, P.glow, P.mid] }) },
    { t: T_FADE, d: 0.5, pass: 'split', tag: 'sparks', fn: (g, lt, C) => g.parts({ x: C.x + (C.m || 1) * D, y: C.y, z: [0.5, 5.5], lt, n: 12, seed: C.seed + 9, shape: 'px', radial: false, r: [0.2, 0.9], up: [1.5, 3.5], turb: 0.2, life: [0.3, 0.5], stagger: 0.2, cols: [P.core, P.glow, P.mid], split: true }) },
  ],
  sounds: {
    // the hum: two detuned tones that beat (two of them, one breath)
    'live.switcher.hum': (s) => { s.osc('sine', 196, 196, 0.9, { gain: 0.022, attack: 0.25 }); s.osc('sine', 199, 199, 0.9, { gain: 0.02, attack: 0.3 }); return 0.9; },
    // the call: the glint lands - a small two-note chime, a fifth
    'live.switcher.call': (s) => { s.bell(1318, 0.45, { gain: 0.03, index: 1.2 }); s.bell(1976, 0.35, { gain: 0.018, index: 0.8 }); return 0.45; },
    // the wind-up: air pulled in between them (a rising band of noise)
    'live.switcher.wind': (s) => { s.noise(0.38, { type: 'bandpass', f0: 500, f1: 2600, q: 2.5, gain: 0.05, attack: 0.3 }); s.osc('sine', 180, 260, 0.38, { gain: 0.02, attack: 0.3 }); return 0.4; },
    // a swap: two glissandi CROSSING (one up, one down at once) and a short double transient (two places, one moment)
    'live.switcher.swap': (s) => { s.osc('triangle', 420, 1260, 0.12, { gain: 0.05 }); s.osc('triangle', 1260, 420, 0.12, { gain: 0.05 }); s.noise(0.02, { type: 'bandpass', f0: 2400, q: 1.4, gain: 0.12, attack: 0.001 }); return 0.14; },
    // the clap: a hard double-palm transient, the crossing glissandi a size up, a sub knock under it
    'live.switcher.clap': (s) => { s.noise(0.035, { type: 'bandpass', f0: 1900, q: 1.1, gain: 0.24, attack: 0.001 }); s.noise(0.05, { type: 'bandpass', f0: 3300, q: 1.6, gain: 0.12, attack: 0.012 }); s.osc('triangle', 300, 1500, 0.18, { gain: 0.05 }); s.osc('triangle', 1500, 300, 0.18, { gain: 0.05 }); s.osc('sine', 110, 46, 0.3, { gain: 0.26 }); return 0.32; },
    // the step: a soft doubled footfall
    'live.switcher.step': (s) => { s.osc('sine', 150, 70, 0.08, { gain: 0.1 }); s.noise(0.04, { type: 'lowpass', f0: 900, gain: 0.05, attack: 0.002 }); s.osc('sine', 150, 70, 0.08, { gain: 0.06, at: 0.03 }); return 0.12; },
    // after: the two-note chime answered, lower
    'live.switcher.after': (s) => { s.bell(988, 0.6, { gain: 0.03, index: 1.4 }); s.bell(659, 0.7, { gain: 0.025, index: 1.1 }); s.osc('sine', 82, 80, 0.6, { gain: 0.04, attack: 0.05 }); return 0.7; },
  },
};

// ---------------------------------------------------------------- the ultimate overlay: everything happens TWICE
// Switcher's language: a mark where it happened and its twin across from it (mirrored through his body), joined by
// two crossing paths. The finish is a clap: two rings closing on him from both sides, a long X on the floor, a flat
// spray, a white snap. (Switcher has no a3 ultimate in play; the kit answers any overlay run the same way.)
const TW = 2.6;                                         // ft to the twin mark
function twinOf(b, C) { const m = C.m || 1; return { x: b.x - m * TW, y: b.y }; }
const SW = {
  pair: (t, d, r, cols) => ({ t, d, pass: 'ground', tag: 'waves', fn: (g, lt, C, b) => { const o = twinOf(b, C), u = sat(lt / d); for (const p of [b, o]) g.ring({ x: p.x, y: p.y, r: lerp(r * 0.2, r, 1 - Math.pow(1 - u, 3)), w: u < 0.3 ? 2 : 1, col: cols[Math.min(cols.length - 1, Math.floor(u * cols.length))], alpha: 1 - u, kind: 'dash', n: 6, frac: 0.6, rot: (p === b ? 1 : -1) * u * 3 }); } }),
  cross: (t, d, h) => ({ t, d, pass: 'front', tag: 'sparks', fn: (g, lt, C, b) => { const o = twinOf(b, C), z = b.z || 0, u = sat(lt / 0.05), a = 1 - sat((lt - 0.05) / (d - 0.05)); g.lineW(b.x, b.y, z + 1, lerp(b.x, o.x, u), b.y, z + 1 + (h - 1) * u, P.hot, 1, a); g.lineW(o.x, o.y, z + 1, lerp(o.x, b.x, u), o.y, z + 1 + (h - 1) * u, P.glow, 1, a); } }),
};
function kit(P2) {
  return {
    stage: { dark: 0.42, pool: 48, rim: 0.6, rimCol: P2.glow, floor: 0.22, floorCol: K.main },
    trail: { col: P2.glow, tint: 0.55, life: 0.16, alpha: 0.5, step: 1.4 },
    fx: [{ t: 0, pass: 'ground', tag: 'ground', fn: (g, lt, C) => { if (C.env > 0.03) { const m = C.m || 1; g.ring({ x: C.hx, y: C.hy, r: 0.9, w: 1, col: P2.glow, alpha: 0.5 * C.env, kind: 'dash', n: 4, frac: 0.5, rot: lt * 2.4 }); g.ring({ x: C.hx - m * TW, y: C.hy, r: 0.9, w: 1, col: P2.mid, alpha: 0.35 * C.env, kind: 'dash', n: 4, frac: 0.5, rot: -lt * 2.4 }); } } }],
    start: () => [SW.pair(0, 0.4, 2.4, [P2.hot, P2.glow, P2.mid]), SW.cross(0, 0.3, 3.4)],
    step: () => [SW.pair(0, 0.24, 1.2, [P2.core, P2.mid])],
    hit: () => [SW.cross(0, 0.26, 4), SW.pair(0, 0.3, 1.8, [P2.hot, P2.glow, P2.mid]), { t: 0, d: 0.14, pass: 'front', tag: 'light', fn: (g, lt, C, b) => { const o = twinOf(b, C); g.glint({ x: b.x, y: b.y, z: (b.z || 0) + 3.4, lt, dur: 0.13, r: 5, col: P2.hot, glow: P2.glow }); g.glint({ x: o.x, y: o.y, z: 3.4, lt, dur: 0.13, r: 5, col: P2.hot, glow: P2.glow }); } }],
    finish: () => [
      // two rings closing on him from both sides (the clap), then the snap outward
      { t: 0, d: 0.5, pass: 'ground', tag: 'waves', fn: (g, lt, C, b) => { const m = C.m || 1; if (lt < 0.1) { const k = lt / 0.1; for (const sd of [-1, 1]) g.ring({ x: b.x + sd * m * lerp(3.2, 0, k * k), y: b.y, r: 1.2, w: 2, col: P2.hot, alpha: 0.9, kind: 'dash', n: 5, frac: 0.6, rot: sd * k * 3 }); } else g.wave({ x: b.x, y: b.y, lt: lt - 0.1, dur: 0.4, r0: 0.5, r1: 6, w0: 3, w1: 1, cols: [P2.hot, P2.glow, P2.mid, P2.deep], glow: P2.glow }); } },
      // the long X on the floor through him
      { t: 0.1, d: 0.9, pass: 'ground', tag: 'ground', fn: (g, lt, C, b) => { const a = 0.9 * (1 - sat((lt - 0.2) / 0.7)), u = sat(lt / 0.06); for (const sy of [-1, 1]) g.floorLine({ x0: b.x - 4, y0: b.y - sy * 1.1, x1: b.x + 4, y1: b.y + sy * 1.1, u, col: sy > 0 ? P2.core : P2.pink, alpha: a }); } },
      // the flat spray off the clap, both ways
      { t: 0.1, d: 0.6, pass: 'split', tag: 'sparks', fn: (g, lt, C, b) => { for (let k = 0; k < 2; k++) g.parts({ x: b.x, y: b.y, z: (b.z || 0) + 3.6, lt, n: 12, seed: b.seed + k, shape: 'streak', dir: k ? Math.PI : 0, spread: 0.3, speed: [8, 20], up: [-2, 5], grav: 8, drag: 3, life: [0.18, 0.4], len: 0.05, cols: [P2.hot, P2.core, P2.glow, P2.pink], core: P2.hot, glow: P2.glow, split: true }); } },
      { t: 0.1, d: 0.24, pass: 'front', tag: 'light', fn: (g, lt, C, b) => { const k = 1 - sat(lt / 0.24); g.glint({ x: b.x, y: b.y, z: (b.z || 0) + 4.2, lt, dur: 0.22, r: 10, col: P2.hot, glow: P2.glow }); g.glow(b.x, b.y, (b.z || 0) + 4, 30 * k + 4, P2.glow, 0.7 * k, 0.6); } },
      SW.pair(0.12, 0.6, 3.2, [P2.core, P2.glow, P2.mid, P2.deep]),
    ],
    // a blink: the two crossing paths between where he was and where he is
    dash: () => [{ t: 0, d: 0.32, pass: 'ground', tag: 'waves', fn: (g, lt, C, b) => { const a = 1 - sat(lt / 0.32), dx = b.x1 - b.x, dy = b.y1 - b.y, L = Math.hypot(dx, dy) || 1, nx = -dy / L * 0.45, ny = dx / L * 0.45; g.floorLine({ x0: b.x + nx, y0: b.y + ny, x1: b.x1 - nx, y1: b.y1 - ny, u: sat(lt / 0.05), col: P2.hot, alpha: a }); g.floorLine({ x0: b.x - nx, y0: b.y - ny, x1: b.x1 + nx, y1: b.y1 + ny, u: sat(lt / 0.05), col: P2.glow, alpha: a }); } }],
  };
}
void rnd;

let done = false;
export function registerLive(anime) {
  if (done) return script;
  done = true;
  registerLiveScript(script, [AWAKEN.cine]);
  try { anime?.live?.addScript?.(script); } catch (e) { anime?.layer?.report?.(e, 'switcher live sfx'); }
  registerUlt('switcher', kit, { impactFrames: false });
  return script;
}
export default script;
