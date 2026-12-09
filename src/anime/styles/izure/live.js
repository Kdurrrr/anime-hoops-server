// IZURE's Awakening, "SPEED DEMON", as a live cinematic with the real player, and his live ultimate overlay (Try
// Harder). Pure data + draw functions, registered by registerLive(anime) from the Style's install() - the page only.
// Nothing in src/anime/live is edited. Presentation only: no body, ball or score is touched (the route is the pose
// proxy's slide: the real athlete never moves).
//
// (q14) The idea: TOO FAST TO FOLLOW - the picture itself cannot keep him. Not a lap (Quick) and not a blast of
// electricity (Flash): the request's timeline (request 11 s.15, 0-250 / 250-650 / 650-1200 / 1200-1550 / 1550-1800 ms)
// played as a dribble that the CAMERA LOSES. A low crossover between his real hands; then five displacements, each one
// a teleport of the body to a new place in a new stance, and each one a JUMP CUT of the camera (a new zoom and a new
// tilt, no easing - the frame is always a beat late). Every place keeps his afterimage, joined by thin jagged violet
// lines. He stops dead; the five afterimages are pulled back INTO him; and the climax is an INTERRUPTION of the
// picture: thin neon scan lines across the frame, a band of the frame torn sideways (skipped with reduced distortion),
// a narrow white-blue slit through his body and yellow sparks. No flat impact frame, no full-screen flash (request 11
// s.15 forbids intense flashing). Showcase colours (3yoPvg6NclI 4:03-4:12): blue / violet lightning, yellow sparks.
// The six phases (2.3 s, the Style's hold):
//   ESTABLISHMENT 0 - 0.28    wide on him and the defender (z 0.8); thin neon threads crawl at his feet
//   ANTICIPATION  0.28 - 0.65 the low crossover: the ball snaps hand to hand twice (ballSide), the hips snap with it,
//                             two afterimages split off to each side; the camera creeps in
//   ESCALATION    0.65 - 1.2  five displacements (slide 'hold' cuts), five stances, five camera jump cuts; afterimages at
//                             every stop joined by violet lines; the ball whipped through the legs and back
//   CLIMAX        1.2 - 1.55  dead stop on his spot, the afterimages pulled into him, the air drawn in; 1.55 the
//                             interruption (scan lines, a torn band, the slit, sparks, violet split waves)
//   AFTERMATH     1.6 - 2.0   the title; a residual crackle between his hands; the five floor marks cool
//   RETURN        2.0 - 2.3   camera, light and body home
import { registerLiveScript } from '../../live/scripts/index.js';
import { registerUlt } from '../../live/ult.js';
import { sat, hsh } from '../../live/kit.js';
import { distortN } from '../../fx/quality.js';
import { AWAKEN } from './config.js';

const P = { core: '#FFFFFF', hot: '#EEF4FF', mid: '#2E9BFF', cyan: '#5FF0FF', violet: '#9A5CFF', deep: '#24206A', dark: '#14123A', ink: '#0A0A24', bright: '#2E9BFF', spark: '#FFE45C' };
const DUR = AWAKEN.hold;                      // 2.3
const T_WIDE = 0.28, T_X1 = 0.4, T_X2 = 0.54, T_SEG = 0.65, T_STOP = 1.2, T_HIT = 1.55, T_TITLE = 1.62, T_HOME = 2.0;
// the route's stops (stage feet: x toward the side he faced, y toward the camera), one stance each
const ROUTE = [[-3.4, 1.2], [2.6, -1.8], [-1.2, -3.0], [3.6, 1.8], [-2.4, 3.0]];
const TS = ROUTE.map((_, i) => T_SEG + i * 0.11);
const STANCE = [                                // [crouch, lean f, lean r, face, hip, ballSide]
  [0.85, 0.5, 0.25, 0.9, 0.4, 1], [0.6, 0.75, -0.3, -0.7, -0.45, -1], [0.9, 0.3, 0.1, 2.2, 0.35, 1], [0.55, 0.8, 0.3, 0.3, -0.4, -1], [0.8, 0.45, -0.25, -1.4, 0.5, 1],
];
const BOLT = [P.core, P.cyan, P.violet];
const cut = (fn, end) => [...TS.map((t, i) => [t, fn(i), 'hold']), [T_STOP, end, 'hold']];

// the ball: low between the hands (it hits the floor at each crossover), whipped round during the route, slammed in
const BALL = [
  [0, [0.55, 0.6, 2.2, 1]], [T_WIDE, [0.55, 0.6, 2.0, 1]], [T_X1 - 0.05, [0.6, 0, 0.35, 1], 'in'], [T_X1 + 0.05, [0.55, 0.6, 1.8, 1], 'out'],
  [T_X2 - 0.05, [0.6, 0, 0.35, 1], 'in'], [T_X2 + 0.05, [0.55, 0.6, 1.8, 1], 'out'],
  ...TS.map((t, i) => [t, [i % 2 ? 0.2 : 0.65, 0.6, i % 2 ? 0.9 : 1.7, 1], 'hold']),
  [T_STOP, [0.6, 0.6, 2.3, 1], 'hold'], [T_HIT - 0.05, [0.6, 0, 0.35, 1], 'in'], [T_HIT + 0.06, [0.55, 0.6, 2.0, 1], 'out'], [DUR, [0.55, 0.6, 2.2, 1], 'io'],
];
const J = {}, J2 = {};
const jnt = (C, n, o = J) => (C.joint ? C.joint(n, o) : { x: C.hx, y: C.hy, z: 3 });
const at = (C, st) => [C.x + C.m * st[0], C.y + st[1]];

// the INTERRUPTION: thin neon scan lines across the frame round him, and (distortion allowed) a few bands of the frame
// torn sideways for a moment - a dropout of the picture, not a flash
function interrupt(g, C, lt, k, seed) {
  const c = g.c, y0 = g.Y(C.hy, 3), span = 260;
  if (distortN() > 0 && lt < 0.09) {
    try {
      const T = c.getTransform ? c.getTransform() : null;
      if (T) for (let i = 0; i < 4; i++) {
        const yb = Math.round(y0 + (hsh(seed, i) - 0.5) * 90), h = 3 + Math.round(hsh(seed, i, 1) * 7), dx = Math.round((hsh(seed, i, 2) - 0.5) * 2 * 14 * k), x0 = Math.round(g.X(C.hx) - span);
        if (dx) c.drawImage(c.canvas, T.a * x0 + T.e, T.d * yb + T.f, T.a * span * 2, T.d * h, x0 + dx, yb, span * 2, h);
      }
    } catch { /* (a tainted / headless canvas: lines only) */ }
  }
  const cols = [P.cyan, P.core, P.violet, P.cyan];
  for (let i = 0; i < 4; i++) {
    const born = i * 0.025, tau = lt - born; if (tau < 0 || tau > 0.22) continue;
    const yy = Math.round(y0 + (hsh(seed, i, 4) - 0.5) * 70 + tau * (i % 2 ? 40 : -40)), a = (1 - tau / 0.22) * k;
    c.globalAlpha = Math.round(a * 8) / 8; c.fillStyle = cols[i]; c.fillRect(Math.round(g.X(C.hx) - span), yy, span * 2, 1);
    c.fillStyle = P.ink; c.fillRect(Math.round(g.X(C.hx) - span), yy + 1, span * 2, 1);
  }
  c.globalAlpha = 1;
}

const script = {
  id: 'izure', name: AWAKEN.cine, dur: DUR, tail: 1.8, pal: P,
  title: { t: T_TITLE, d: 0.6, text: AWAKEN.name, scale: 2, y: 0.82, pal: ['#ffffff', P.cyan], bar: P.ink },
  body: {
    face: [[0, 0.15], [T_WIDE, 0.3], [T_X1, 0.05, 'snap'], [T_X2, 0.4, 'snap'], ...cut((i) => STANCE[i][3], 0.1), [T_HIT, 0.25, 'snap'], [DUR, 0.1, 'io']],
    slide: [[0, [0, 0]], ...cut((i) => ROUTE[i], [0, 0]), [DUR, [0, 0]]],
    crouch: [[0, 0.35], [T_WIDE, 0.55, 'io'], [T_X1, 0.75, 'snap'], [T_X2, 0.8, 'snap'], ...cut((i) => STANCE[i][0], 0.95), [T_HIT, 0.55, 'snap'], [1.85, 0.45, 'out3'], [DUR, 0.35, 'io']],
    lf: [[0, 0.15], [T_WIDE, 0.35, 'io'], ...cut((i) => STANCE[i][1], 0.1), [T_HIT, 0.55, 'snap'], [1.9, 0.25, 'out3'], [DUR, 0.1, 'io']],
    lr: [[0, 0], [T_X1, 0.2, 'snap'], [T_X2, -0.2, 'snap'], ...cut((i) => STANCE[i][2], 0), [T_HIT, -0.15, 'snap'], [1.9, 0, 'out3']],
    hip: [[0, 0], [T_X1, 0.4, 'snap'], [T_X2, -0.4, 'snap'], ...cut((i) => STANCE[i][4], 0), [T_HIT, 0.3, 'snap'], [1.95, 0, 'out3']], hipLag: 0.04, hipFollow: 0.9,
    nod: [[0, 0.1], [T_WIDE, 0.3], [T_SEG, 0.2], [T_STOP, 0.45, 'hold'], [T_HIT, -0.15, 'snap'], [DUR, 0.05, 'io']],
    wide: [[0, 0.35], [T_X1, 0.55, 'snap'], ...cut((i) => 0.5 + (i % 2) * 0.35, 0.7), [T_HIT, 0.6], [DUR, 0.35, 'io']],
    jit: [[0, 0], [T_STOP, 0.05, 'hold'], [T_HIT - 0.02, 0.06], [T_HIT, 0.015], [1.9, 0.01], [DUR, 0]],
    hW: [[0, [0.6, 0.45, -1.5]], [T_X1, [0.6, 0.45, -1.3], 'snap'], ...cut((i) => (i % 2 ? [0.2, 0.9, -1.0] : [0.5, 0.6, -1.6]), [0.4, 0.7, -1.2]), [T_HIT, [0.35, 0.9, -0.8], 'snap'], [DUR, [0.6, 0.45, -1.5], 'io']],
    pW: [[0, 1]],
    ball: BALL, ballOn: [[0, 1]],
    ballSide: [[0, 1], [T_X1, -1, 'snap'], [T_X2, 1, 'snap'], ...cut((i) => STANCE[i][5], 1), [T_HIT, -1, 'snap'], [1.95, 1, 'io']],
    ballRot: [[0, 0], [T_STOP, 9, 'lin'], [DUR, 11, 'out3']],
    hair: 1.6,
  },
  lens: {
    // wide on the pair; a creep in on the crossover; five JUMP CUTS (each a new zoom and tilt, 'hold': no easing,
    // the frame a beat late on him: follow is low); a crit find on the stop; one hard punch at the interruption
    follow: 0.5,
    z: [[0, 1], [0.22, 0.8, 'crit'], [T_WIDE, 0.82], [T_SEG - 0.02, 1.3, 'push'], [TS[0], 1.55, 'hold'], [TS[1], 1.2, 'hold'], [TS[2], 1.7, 'hold'], [TS[3], 1.15, 'hold'], [TS[4], 1.6, 'hold'], [T_STOP, 1.35, 'hold'], [T_HIT - 0.02, 1.62, 'crit'], [T_HIT, 1.9, 'snap'], [1.75, 1.45, 'crit'], [2.24, 1, 'io']],
    target: [[0, 'hero'], [0.22, 'pair:defender', 'crit'], [T_WIDE, 'pair:defender'], [0.5, 'hero', 'crit'], [1.8, 'hero'], [1.95, 'pair:defender', 'crit'], [2.08, 'pair:defender'], [2.25, 'hero', 'io']],
    roll: [[0, 0], [T_SEG, 0], [TS[0], -3, 'hold'], [TS[1], 2.6, 'hold'], [TS[2], -1.8, 'hold'], [TS[3], 3.4, 'hold'], [TS[4], -4, 'hold'], [T_STOP, 0, 'hold'], [T_HIT, 1.6, 'snap'], [1.8, 0, 'out3']],
    fz: [[0, 2.4], [T_X1, 1.6, 'io'], [T_SEG, 2.2], [T_STOP, 1.8, 'hold'], [T_HIT, 2.8, 'snap'], [DUR, 2.6, 'io']],
  },
  kick: [{ t: T_X1, amp: 1.5, dir: 'side', f: 16 }, { t: T_X2, amp: 1.5, dir: -1.57, f: 16 }, ...TS.map((t, i) => ({ t, amp: 2.4, dir: i % 2 ? 'side' : Math.PI, f: 18, damp: 0.7 })), { t: T_HIT, amp: 6, dir: 'side', f: 20, damp: 0.6, roll: -1.2 }],
  stage: {
    col: '#05061a',
    dark: [[0, 0], [0.22, 0.3, 'crit'], [T_WIDE, 0.34], [T_SEG, 0.72, 'io'], [T_STOP, 0.9, 'hold'], [T_HIT, 0.72, 'snap'], [1.85, 0.78], [T_HOME, 0.6], [2.25, 0, 'io']],
    pool: [[0, 70], [T_WIDE, 62], [T_SEG, 46, 'io'], [T_STOP, 26, 'hold'], [T_HIT, 48, 'snap'], [T_HOME, 62], [2.25, 80]],
    rimCol: P.cyan, rim: [[0, 0], [T_WIDE, 0.3], [T_SEG, 0.8], [T_STOP, 1, 'hold'], [1.9, 0.6], [2.25, 0]],
    floorCol: P.mid, floor: [[0, 0], [T_SEG, 0.15], [T_STOP, 0.05, 'hold'], [T_HIT, 0.5, 'snap'], [T_HOME, 0.15], [DUR, 0]],
    floorR: [[0, 2.5], [T_HIT, 4, 'snap'], [DUR, 3]],
    vignCol: '#03030e', vign: [[0, 0], [T_WIDE, 0.25], [T_SEG, 0.55], [T_HOME, 0.55], [2.25, 0]],
  },
  aura: {
    k: [[0, 0.05], [T_WIDE, 0.15], [T_SEG, 0], [T_STOP, 0, 'hold'], [T_STOP + 0.02, 0.4], [T_HIT, 0.95, 'snap'], [1.95, 0.45], [2.26, 0, 'io']],
    h: 9, amp: 2.2, speed: 3.4, side: 2, w: 1, alpha: 0.75, cols: [P.core, P.cyan, P.mid, P.violet],
  },
  cues: [
    { t: 0.0, sfx: 'live.izure.whine', v: 0.8 },
    { t: T_X1 - 0.05, sfx: 'live.izure.bounce', v: 0.8 }, { t: T_X2 - 0.05, sfx: 'live.izure.bounce', v: 0.85 },
    { t: T_X1, ghost: { col: P.mid, tint: 0.6, life: 0.4, alpha: 0.6, dx: -1.6, vx: -2 }, at: T_X1 - 0.02 },
    { t: T_X2, ghost: { col: P.violet, tint: 0.6, life: 0.4, alpha: 0.6, dx: 1.6, vx: 2 }, at: T_X2 - 0.02 },
    // the displacements: an afterimage left at each stop, held until the stop; then all pulled back into him
    ...TS.map((t, i) => ({ t: t + 0.1, ghost: { col: i % 2 ? P.violet : P.mid, tint: 0.55, life: T_STOP - t - 0.1 + 0.02, hold: T_STOP - t - 0.1, alpha: 0.8 }, at: t + 0.04 })),
    ...TS.map((t, i) => ({ t: T_STOP, ghost: { col: i % 2 ? P.violet : P.cyan, tint: 0.7, life: T_HIT - T_STOP, alpha: 0.7, add: true, vx: -ROUTE[i][0] / (T_HIT - T_STOP), vy: -ROUTE[i][1] / (T_HIT - T_STOP) }, at: t + 0.04 })),
    ...TS.map((t, i) => ({ t, sfx: 'live.izure.cut', v: 0.7 + i * 0.05, pitch: 1 + (i % 2) * 0.12 + i * 0.04 })),
    { t: T_STOP, sfx: 'live.izure.draw', v: 0.85 },
    { t: T_HIT - 0.04, sfx: 'live.izure.tear', v: 1 },
  ],
  fx: [
    // -- ESTABLISHMENT: thin neon threads crawling on the floor at his feet
    { t: 0, d: T_SEG, pass: 'ground', tag: 'lightning', fn: (g, lt, C) => { const a = sat(lt / 0.15) * (1 - sat((lt - T_SEG + 0.1) / 0.1)); for (let i = 0; i < 3; i++) { const an = hsh(C.seed, i) * 6.283 + lt * (i % 2 ? 2 : -2), r = 0.8 + hsh(C.seed, i, 1) * 0.8; g.bolt({ x0: C.x + Math.cos(an) * 0.4, y0: C.y + Math.sin(an) * 0.25, z0: 0, x1: C.x + Math.cos(an + 0.7) * r * 1.6, y1: C.y + Math.sin(an + 0.7) * r, z1: 0, seed: C.seed + 20 + i, regen: 0.06, disp: 0.2, depth: 3, branches: 0, w: 1, cols: BOLT, alpha: a * 0.8 }); } } },
    // -- ANTICIPATION: a white-blue floor tick where the ball hits on each crossover
    ...[T_X1 - 0.05, T_X2 - 0.05].map((t, i) => ({ t, d: 0.22, pass: 'ground', tag: 'waves', fn: (g, lt, C) => { const b = jnt(C, 'ball'); g.wave({ x: b.x, y: b.y, lt, dur: 0.2, r0: 0.15, r1: 0.9 + i * 0.3, w0: 1, w1: 1, ease: 'out3', kind: 'dash', n: 6, frac: 0.5, rot: i, cols: [P.core, P.cyan, P.mid] }); } })),
    // -- ESCALATION: thin jagged violet lines joining the route (from his spot through each stop), held to the stop
    ...TS.map((t, i) => ({ t, d: T_HIT + 0.05 - t, pass: 'front', tag: 'lightning', fn: (g, lt, C) => {
      const a = at(C, i ? ROUTE[i - 1] : [0, 0]), b = at(C, ROUTE[i]), T = t + lt, k = T < T_STOP ? (lt < 0.05 ? 1 : 0.6) : 1 - sat((T - T_STOP) / (T_HIT - T_STOP));
      g.bolt({ x0: a[0], y0: a[1], z0: 1.2, x1: b[0], y1: b[1], z1: 1.2, seed: C.seed + 10 + i, regen: 0.04, disp: 0.12, depth: 4, branches: 1, w: 1, cols: BOLT, alpha: k });
    } })),
    // each stop: a white-blue floor mark (a dashed tick ring) that stays and cools, a few violet chips
    ...TS.map((t, i) => ({ t, d: 1.4, pass: 'ground', tag: 'ground', fn: (g, lt, C) => { const b = at(C, ROUTE[i]), a = lt < 0.08 ? 1 : 0.55 * (1 - sat((lt - 0.4) / 1.0)); g.ring({ x: b[0], y: b[1], r: 0.7 + Math.min(lt, 0.1) * 3, w: 1, col: lt < 0.08 ? P.core : P.violet, alpha: a, kind: 'dash', n: 8, frac: 0.45, rot: i }); } })),
    ...TS.map((t, i) => ({ t, d: 0.3, pass: 'split', tag: 'sparks', fn: (g, lt, C) => { const b = at(C, ROUTE[i]); g.parts({ x: b[0], y: b[1], z: [0.5, 3], lt, n: 6, seed: C.seed + 30 + i, shape: 'shard', speed: [3, 7], up: [0.5, 2.5], drag: 3, grav: 6, life: [0.12, 0.24], size: [1, 2], cols: [P.core, P.violet, P.deep], core: P.core, split: true }); } })),
    // -- CLIMAX build: the air drawn in to his chest from the route (streaks pulled to the point)
    { t: T_STOP, d: T_HIT - T_STOP, pass: 'split', tag: 'energy', fn: (g, lt, C) => { const ch = jnt(C, 'chest'); g.gather({ x: ch.x, y: ch.y, z: ch.z, lt, n: 18, seed: C.seed + 2, r: [2, 4.5], z0: [0, 5], dur: [0.2, 0.32], stagger: 0.05, swirl: 0.6, pow: 3, len: 0.05, cols: [P.violet, P.mid, P.cyan], core: P.core, split: true }); } },
    // -- CLIMAX (1.55): the interruption, the slit through his body, violet split waves, yellow sparks
    { t: T_HIT, d: 0.26, pass: 'front', tag: 'light', fn: (g, lt, C) => interrupt(g, C, lt, 1, C.seed + 40) },
    { t: T_HIT, d: 0.3, pass: 'split', tag: 'light', fn: (g, lt, C) => { const w = lt < 0.05 ? 4 : lt < 0.12 ? 2 : 1; g.beam({ x: C.hx, y: C.hy, z0: 0, z1: 14, w, cols: [P.core, P.cyan], alpha: 1 - sat((lt - 0.1) / 0.2) }); } },
    ...[0, 0.05, 0.11].map((d, k) => ({ t: T_HIT + d, d: 0.4, pass: 'ground', tag: 'waves', fn: (g, lt, C) => g.wave({ x: C.x, y: C.y, lt, dur: 0.34, r0: 0.4, r1: 4.2 - k * 0.8, w0: 2 - (k > 0), w1: 1, ease: 'out3', kind: 'dash', n: 5 + k, frac: 0.7, rot: k * 0.9, cols: k ? [P.violet, P.deep] : [P.core, P.cyan, P.violet] }) })),
    { t: T_HIT, d: 0.6, pass: 'split', tag: 'sparks', fn: (g, lt, C) => { const b = jnt(C, 'ball'); g.parts({ x: b.x, y: b.y, z: [0.2, 1.4], lt, n: 20, seed: C.seed + 3, shape: 'streak', speed: [6, 13], up: [1, 5], drag: 3, grav: 9, life: [0.2, 0.42], len: 0.03, size: [1, 1], cols: [P.core, P.spark, P.spark, P.cyan], core: P.core, split: true }); } },
    { t: T_HIT, d: 0.45, pass: 'split', tag: 'sparks', fn: (g, lt, C) => { const ch = jnt(C, 'chest'); for (let i = 0; i < 6; i++) g.digital({ x: ch.x + (hsh(C.seed, i, 9) - 0.5) * 5, y: ch.y + (hsh(C.seed, i, 10) - 0.5) * 2, z: 1 + hsh(C.seed, i, 11) * 4, w: 6 + hsh(C.seed, i, 12) * 10, h: 2, lt: lt + i * 0.03, seed: C.seed + i, cols: [P.cyan, P.violet, P.core], alpha: 1 - sat(lt / 0.4) }); } },
    // -- AFTERMATH: a residual crackle between his hands (the ball still live in them)
    { t: T_HIT + 0.05, d: 0.6, pass: 'front', tag: 'lightning', fn: (g, lt, C) => { const a = jnt(C, 'handS'), b = jnt(C, 'handW', J2); if ((Math.floor(lt * 14) % 3) === 2) return; g.bolt({ x0: a.x, y0: a.y, z0: a.z, x1: b.x, y1: b.y, z1: b.z, seed: C.seed + 50, regen: 0.05, disp: 0.3, depth: 3, branches: 1, w: 1, cols: BOLT, alpha: 1 - sat((lt - 0.3) / 0.3) }); } },
  ],
  sounds: {
    // a thin neon whine under everything (it rises; it never resolves)
    'live.izure.whine': (s) => { s.osc('sawtooth', 1760, 2350, 1.5, { gain: 0.006, lp: 5000, attack: 0.3 }); s.osc('sine', 110, 116, 1.4, { gain: 0.02, attack: 0.2 }); return 1.5; },
    // a real ball bounce, a zip on top
    'live.izure.bounce': (s) => { s.osc('sine', 180, 90, 0.07, { gain: 0.24 }); s.noise(0.03, { type: 'lowpass', f0: 900, gain: 0.1, attack: 0.001 }); s.sweep(2600, 5200, 0.05, { gain: 0.03, q: 2.4, at: 0.02 }); return 0.09; },
    // a jump cut: a digital stutter (three clipped square blips) and an electric tick
    'live.izure.cut': (s) => { for (let i = 0; i < 3; i++) s.osc('square', 1800 + i * 600, 1800 + i * 600, 0.012, { gain: 0.016, lp: 7000, at: i * 0.016 }); s.noise(0.02, { type: 'bandpass', f0: 5600, q: 2, gain: 0.08, attack: 0.0004 }); s.osc('sine', 140, 80, 0.04, { gain: 0.1 }); return 0.06; },
    // the stop: everything pulled in - a reversed zip climbing to a pinch
    'live.izure.draw': (s) => { s.noise(0.34, { type: 'bandpass', f0: 600, f1: 6200, q: 3, gain: 0.05, attack: 0.3 }); s.osc('sine', 220, 880, 0.34, { gain: 0.02, attack: 0.3 }); return 0.36; },
    // the interruption: a dropout (the whine cut), then a torn crack - detuned squares and a short low knock
    'live.izure.tear': (s) => { s.osc('square', 3100, 900, 0.09, { gain: 0.03, lp: 8000, at: 0.04 }); s.osc('square', 3170, 870, 0.09, { gain: 0.03, lp: 8000, at: 0.04 }); s.noise(0.035, { type: 'highpass', f0: 3000, gain: 0.28, attack: 0.0003, at: 0.04 }); s.osc('sine', 120, 55, 0.22, { gain: 0.26, at: 0.04 }); s.noise(0.2, { type: 'bandpass', f0: 4800, f1: 2400, q: 1.5, gain: 0.04, at: 0.08 }); return 0.3; },
  },
};

// ---------------------------------------------------------------- the ultimate overlay (TRY HARDER): CUTS
// Izure's language in a played move: each cut leaves a jagged neon crack on the floor in a new direction (never a
// ring), the release is a narrow white-blue slit up from the ball, and the score INTERRUPTS the picture round him (neon
// scan lines, a torn band, digital fragments, yellow sparks). A crackle between his hands rides the whole move.
const it = (t, d, pass, fn, tag) => ({ t, d, pass, fn, tag });
const UJ = {}, UJ2 = {};
function kit(P2) {
  const crack = (n, len) => it(0, 0.5, 'ground', (g, lt, C, b) => { const a = 1 - sat((lt - 0.15) / 0.35); for (let i = 0; i < n; i++) { const an = hsh(b.seed, i) * 6.283, L = len * (0.6 + 0.4 * hsh(b.seed, i, 1)); g.bolt({ x0: b.x, y0: b.y, z0: 0, x1: b.x + Math.cos(an) * L, y1: b.y + Math.sin(an) * L * 0.62, z1: 0, seed: b.seed + i, regen: 1, disp: 0.18, depth: 3, branches: 1, w: 1, cols: [P2.core, P2.cyan || P2.mid, P2.violet || P2.deep], alpha: a }); } }, 'lightning');
  return {
    stage: { dark: 0.4, pool: 46, rim: 0.6, rimCol: P2.cyan || P2.mid, floor: 0.18, floorCol: P2.mid },
    trail: { col: P2.violet || P2.mid, tint: 0.6, life: 0.2, alpha: 0.55, step: 2.2 },
    fx: [{ t: 0, pass: 'front', tag: 'lightning', fn: (g, lt, C) => { if (C.env <= 0.03 || (Math.floor(lt * 12) % 4) === 3) return; const a = C.joint ? C.joint('handS', UJ) : null, b2 = C.joint ? C.joint('handW', UJ2) : null; if (!a || !b2) return; g.bolt({ x0: a.x, y0: a.y, z0: a.z, x1: b2.x, y1: b2.y, z1: b2.z, seed: C.seed + 7, regen: 0.06, disp: 0.3, depth: 3, branches: 0, w: 1, cols: [P2.core, P2.cyan || P2.mid, P2.violet || P2.deep], alpha: 0.7 * C.env }); } }],
    start: () => [crack(3, 2.4), it(0, 0.3, 'split', (g, lt, C, b) => g.beam({ x: b.x, y: b.y, z0: 0, z1: 9, w: lt < 0.06 ? 3 : 1, cols: [P2.core, P2.cyan || P2.mid], alpha: 1 - sat(lt / 0.3) }), 'light')],
    step: () => [crack(2, 1.8), it(0, 0.25, 'split', (g, lt, C, b) => g.parts({ x: b.x, y: b.y, z: [0.5, 3], lt, n: 6, seed: b.seed + 3, shape: 'shard', speed: [3, 7], up: [0.5, 2.5], drag: 3, grav: 6, life: [0.12, 0.22], size: [1, 2], cols: [P2.core, P2.violet || P2.mid, P2.deep], core: P2.core, split: true }), 'sparks')],
    hit: () => [it(0, 0.32, 'split', (g, lt, C, b) => { const z = (b.z || 0) + 3; g.beam({ x: b.x, y: b.y, z0: z, z1: z + 12, w: lt < 0.05 ? 4 : lt < 0.14 ? 2 : 1, cols: [P2.core, P2.cyan || P2.mid], alpha: 1 - sat((lt - 0.12) / 0.2) }); g.parts({ x: b.x, y: b.y, z, lt, n: 10, seed: b.seed + 4, shape: 'streak', speed: [4, 9], up: [2, 6], drag: 3, grav: 6, life: [0.18, 0.32], len: 0.03, cols: [P2.core, P2.spark || P2.hot], core: P2.core, split: true }); }, 'light')],
    finish: () => [
      it(0, 0.28, 'front', (g, lt, C, b) => interrupt(g, { hx: b.x, hy: b.y }, lt, 1, b.seed + 40), 'light'),
      crack(5, 3.2),
      it(0, 0.5, 'split', (g, lt, C, b) => { for (let i = 0; i < 8; i++) g.digital({ x: b.x + (hsh(b.seed, i, 9) - 0.5) * 6, y: b.y + (hsh(b.seed, i, 10) - 0.5) * 2.4, z: 1 + hsh(b.seed, i, 11) * 5, w: 6 + hsh(b.seed, i, 12) * 12, h: 2, lt: lt + i * 0.03, seed: b.seed + i, cols: [P2.cyan || P2.mid, P2.violet || P2.deep, P2.core], alpha: 1 - sat(lt / 0.45) }); }, 'sparks'),
      it(0, 0.7, 'split', (g, lt, C, b) => g.parts({ x: b.x, y: b.y, z: [0.3, 3], lt, n: 22, seed: b.seed + 5, shape: 'streak', speed: [6, 13], up: [1, 6], drag: 3, grav: 9, life: [0.2, 0.45], len: 0.03, cols: [P2.core, P2.spark || P2.hot, P2.cyan || P2.mid], core: P2.core, split: true }), 'sparks'),
    ],
    dash: () => [it(0, 0.35, 'ground', (g, lt, C, b) => g.bolt({ x0: b.x, y0: b.y, z0: 0.6, x1: b.x1, y1: b.y1, z1: 0.6, seed: b.seed, regen: 1, disp: 0.1, depth: 4, branches: 1, w: 1, cols: [P2.core, P2.cyan || P2.mid, P2.violet || P2.deep], alpha: 1 - sat(lt / 0.35) }), 'lightning')],
  };
}

let done = false;
export function registerLive(anime) {
  if (done) return script;
  done = true;
  registerLiveScript(script, [AWAKEN.cine]);
  try { anime?.live?.addScript?.(script); } catch (e) { anime?.layer?.report?.(e, 'izure live sfx'); }
  registerUlt('izure', kit, { impactFrames: false });
  return script;
}
export default script;
