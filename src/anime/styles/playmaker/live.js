// PLAYMAKER's Awakening, "YOU CAN'T STOP ME", as a live cinematic with the real player, and his live ultimate overlay
// (Push Off). Pure data + draw functions, registered by registerLive(anime) from the Style's install() - the page only
// (registerLiveScript, live.addScript for its sounds, registerUlt): the sim / the room server never import this file.
// Nothing in src/anime/live is edited. Presentation only: no body, ball or score is touched.
//
// (q14) The idea: VISION. The court becomes a board - a dotted lattice under him, and every look he takes draws a
// passing lane on it (to the wing, to the rim, through the defender's legs). He reads, handles on the board's nodes,
// then throws a no-look bank pass: the ball runs out along a lane, banks off a node on the floor and comes back to his
// other hand along a second lane (the angle is the trick). Straight lines, ticks, nodes, diamonds and chevrons: no
// rings, no fire. (The orange of the showcase cutscene stays in the awakened aura only.)
// The six phases (beat grid: three looks 0.26 s apart, three bounces 0.2 s apart, the pass on the next beat):
//   ESTABLISHMENT 0 - 0.5   the frame pulls out on him and the defender ('pair:defender', z 0.74); the board fades in
//   ANTICIPATION  0.5 - 1.2 the read: head snaps wing / rim / defender (the hips pivot under it), a lane per look
//   ESCALATION    1.2 - 1.9 the handle on the board: between the legs, behind the back, each bounce lights a node
//   CLIMAX        1.92      the no-look pass along the nutmeg lane, the bank off the node (2.02: a kick) - THE PLAY
//                           DIAGRAM: the court drains and glazes dark teal (the coach's board) and the play is chalked
//                           on it: an O round him, a big X through the defender's spot, a chalk arrow out to the bank
//                           diamond and one back to his hand - held to 2.2; the ball back into his weak hand (2.13)
//   AFTERMATH     2.13-2.62 he hands it across, points at the defender, chin up; the lanes erase from their tips
//   RETURN        2.62-3.0  camera, light, feet and hands home
import { registerLiveScript } from '../../live/scripts/index.js';
import { registerUlt } from '../../live/ult.js';
import { sat, hsh, lerp } from '../../live/kit.js';
import { stagePt } from '../../live/scripts/util.js';
import { AWAKEN } from './config.js';

const P = { core: '#FFFFFF', hot: '#F2FFFC', mid: '#1FC8B4', turq: '#5CF2E0', deep: '#0B5E5A', dark: '#06302C', ink: '#041A18', bright: '#1FC8B4',
  fire0: '#FFF2D8', fire1: '#FFC46A', fire2: '#FF9A3A', fire3: '#C2501A' };
const DUR = AWAKEN.hold;                                    // 3.0 (= the room's hold)
const LOOK = [0.62, 0.88, 1.14];                            // the read: wing, rim, defender
const BOUNCE = [1.32, 1.52, 1.72];                          // the handle: between the legs, back, behind the back
const T_PASS = 1.92, T_BANK = 2.02, T_BACK = 2.13, T_TITLE = 2.22, T_ERASE = 2.3, T_DIAG = 2.2;   // the diagram holds to 2.2
const FACE_P = 1.15;                                        // the stage angle he passes along (toward the side he faced)
const FLOOR = 0.4;
const BANK = [4.2, -1.5];                                   // [f, r] of the bank node (feet, his frame at FACE_P)
// the ball: [f, r, z (ft), grip]; held at the chest for the read, three handle bounces, out to the bank node, back
const BALL = [
  [0, [0.55, 0.2, 3.0, 1]], [1.2, [0.55, 0.25, 3.0, 1]], [1.25, [0.6, 0.7, 2.4, 1], 'io'],
  [BOUNCE[0], [0.25, 0.0, FLOOR, 0], 'in'], [1.42, [0.5, -0.7, 2.2, 1], 'out'],
  [BOUNCE[1], [0.55, -0.8, FLOOR, 0], 'in'], [1.62, [0.45, -0.6, 2.2, 1], 'out'],
  [BOUNCE[2], [-0.2, 0.1, FLOOR, 0], 'in'], [1.82, [0.55, 0.75, 2.4, 1], 'out'],
  [1.88, [0.45, 0.6, 2.7, 1], 'io'], [T_PASS, [0.9, 0.35, 2.2, 0.2], 'snap'],
  [T_BANK, [BANK[0], BANK[1], FLOOR, 0], 'lin'], [T_BACK, [0.6, -0.7, 2.5, 1], 'out'],
  [2.4, [0.55, 0.3, 3.0, 1], 'io'], [DUR, [0.55, 0.25, 3.0, 1], 'io'],
];
const SIDE = [[0, 0.2], [1.2, 0.2], [1.25, 1, 'io'], [1.42, -1, 'snap'], [1.62, -1], [1.82, 1, 'snap'], [T_PASS, 1], [T_BANK, -1, 'hold'], [T_BACK, -1], [2.36, 0.4, 'io'], [DUR, 0.2, 'io']];

// ---------------------------------------------------------------- where things are (worked out once per run, from
// the real places at the start: the defender, the rim he attacks; a fallback point when there is none)
const SP = { x: 0, y: 0, z: 0 };
function plan(C) {
  const R = C.R; if (R.pmk) return R.pmk;
  const hero = { x: C.x, y: C.y };
  const foe = (C.foes ? C.foes() : []).map((a) => [a, Math.hypot(a.pos.x - C.x, a.pos.y - C.y)]).sort((a, b) => a[1] - b[1])[0]?.[0];
  const fp = foe ? { x: foe.pos.x, y: foe.pos.y } : stagePt(R, 3, 0, FACE_P);
  const rim = C.subject ? C.subject('rim', SP) : null, rp = rim && Math.hypot(rim.x - C.x, rim.y - C.y) > 2 ? { x: rim.x, y: rim.y } : stagePt(R, 9, 1.5, 0.9);
  const out = (p, extra, max) => { const dx = p.x - hero.x, dy = p.y - hero.y, d = Math.hypot(dx, dy) || 1, L = Math.min(max, d + extra); return { x: hero.x + (dx / d) * L, y: hero.y + (dy / d) * L, ux: dx / d, uy: dy / d, L }; };
  const lanes = [out(stagePt(R, 5.5, 0, 0.5), 0, 6), out(rp, 0, 8.5), out(fp, 2.6, 7)];
  const bank = stagePt(R, BANK[0], BANK[1], FACE_P), back = stagePt(R, 0.6, -0.7, FACE_P);
  // the board: a lattice laid along the nutmeg lane (v) and across it (u)
  const v = { x: lanes[2].ux, y: lanes[2].uy }, u = { x: -v.y, y: v.x };
  return (R.pmk = { hero, fp, lanes, bank, back, v, u, nodes: BOUNCE.map((t, i) => stagePt(R, [0.25, 0.55, -0.2][i], [0, -0.8, 0.1][i], ev0(t))) });
}
const ev0 = (t) => (t < 1.4 ? 0.55 : t < 1.6 ? 0.5 : 0.6);   // (the face near each bounce, for its node)
// the pass's path (the V: out to the bank node, back to his weak hand), world feet at time T
const BP0 = { x: 0, y: 0, z: 0 }, BP1 = { x: 0, y: 0, z: 0 };
function ballAt(C, T, o) {
  const k = plan(C), R = C.R, s0 = R.pmS || (R.pmS = stagePt(R, 0.9, 0.35, FACE_P));
  if (T <= T_BANK) { const u = sat((T - T_PASS) / (T_BANK - T_PASS)); o.x = lerp(s0.x, k.bank.x, u); o.y = lerp(s0.y, k.bank.y, u); o.z = lerp(2.2, FLOOR, u); }
  else { const u = sat((T - T_BANK) / (T_BACK - T_BANK)), e = 1 - (1 - u) * (1 - u); o.x = lerp(k.bank.x, k.back.x, e); o.y = lerp(k.bank.y, k.back.y, e); o.z = lerp(FLOOR, 2.5, e); }
  return o;
}
// a chevron on the floor at (x, y) pointing along (ux, uy)
function chev(g, x, y, ux, uy, s, col, a, w = 1) {
  const px = -uy, py = ux;
  g.lineW(x - ux * s + px * s * 0.7, y - uy * s + py * s * 0.7, 0, x, y, 0, col, w, a);
  g.lineW(x - ux * s - px * s * 0.7, y - uy * s - py * s * 0.7, 0, x, y, 0, col, w, a);
}
// a node: a small floor diamond (an outline, a hot centre when lit)
function node(g, x, y, r, col, a, hot) {
  g.ring({ x, y, r, w: 1, col, alpha: a, kind: 'poly', n: 4, rot: 0 });
  if (hot) g.lineW(x - 0.08, y, 0, x + 0.08, y, 0, hot, 1, a);
}

// THE PLAY DIAGRAM (the climax picture, 2.02): the play chalked on the board as a coach draws it - an O round his
// feet (the offence), a big X struck through the defender's spot (beaten), the pass as a thick chalk arrow out to the
// bank node and a second arrow back to his hand, each with its arrowhead; the bank node a large diamond. Drawn on in
// one beat, held still, rubbed out from the X.
function diagram(g, C, lt) {
  const k = plan(C), draw = 1 - Math.pow(1 - sat(lt / 0.07), 3), a = lt < 0.26 ? 1 : 1 - sat((lt - 0.26) / 0.34);
  if (a <= 0.02) return;
  const chalk = P.hot, ch2 = P.turq;
  // the O round his feet
  g.ring({ x: k.hero.x, y: k.hero.y, r: 1.7, w: 2, col: chalk, alpha: a * draw });
  // the X through the defender's spot (two strokes, the second a beat later)
  const X = 1.1, f = k.fp, d2 = sat((lt - 0.03) / 0.05);
  g.lineW(f.x - X, f.y - X * 0.62, 0, lerp(f.x - X, f.x + X, draw), lerp(f.y - X * 0.62, f.y + X * 0.62, draw), 0, chalk, 3, a);
  if (d2 > 0) g.lineW(f.x + X, f.y - X * 0.62, 0, lerp(f.x + X, f.x - X, d2), lerp(f.y - X * 0.62, f.y + X * 0.62, d2), 0, chalk, 3, a);
  // the pass arrows: out to the bank node, back to his weak-hand side; arrowheads at both ends
  const arrow = (x0, y0, x1, y1, col, u) => {
    const dx = x1 - x0, dy = y1 - y0, L = Math.hypot(dx, dy) || 1, ux = dx / L, uy = dy / L, xe = x0 + dx * u, ye = y0 + dy * u;
    g.lineW(x0 + ux * 1.2, y0 + uy * 1.2, 0, xe, ye, 0, col, 2, a);
    if (u >= 1) { chev(g, xe, ye, ux, uy, 0.55, col, a, 2); }
  };
  arrow(k.hero.x, k.hero.y, k.bank.x, k.bank.y, chalk, draw);
  arrow(k.bank.x, k.bank.y, k.back.x + (k.back.x - k.bank.x) * 0.15, k.back.y + (k.back.y - k.bank.y) * 0.15, ch2, sat((lt - 0.05) / 0.06));
  // the bank node: a large diamond, a bright centre
  node(g, k.bank.x, k.bank.y, 0.75, chalk, a * draw, P.core);
}

const script = {
  id: 'playmaker', name: AWAKEN.cine, dur: DUR, tail: 2.0, pal: P,
  title: { t: T_TITLE, d: 0.75, text: AWAKEN.name, scale: 2, y: 0.8, pal: ['#ffffff', P.turq], bar: P.deep },

  // ---------------------------------------------------------------- the body: the read, the handle, the pass, the point
  body: {
    face: [[0, 0.4], [0.5, 0.45], [LOOK[0], 0.15, 'snap'], [LOOK[1], 0.7, 'snap'], [LOOK[2], 1.05, 'snap'], [1.3, 0.55, 'io'], [1.72, 0.65], [1.86, FACE_P, 'snap'], [T_BACK, FACE_P], [2.45, 0.7, 'io'], [DUR, 0.45, 'io']],
    // the head reads first (the eyes lead), then a no-look: he looks AWAY as the ball goes, then right at the defender
    turn: [[0, 0], [0.58, 0], [LOOK[0] + 0.02, -0.55, 'snap'], [LOOK[1] - 0.04, -0.5], [LOOK[1] + 0.02, 0.25, 'snap'], [LOOK[2] - 0.04, 0.2], [LOOK[2] + 0.02, 0.45, 'snap'], [1.3, 0, 'io'], [1.88, 0], [1.95, -0.85, 'snap'], [T_BACK, -0.8], [2.32, 0.35, 'io'], [2.7, 0.3], [DUR, 0, 'io']],
    hip: [[0, 0], [0.58, 0], [LOOK[0] + 0.04, -0.22, 'snap'], [LOOK[1] + 0.04, 0.16, 'snap'], [LOOK[2] + 0.04, 0.1, 'snap'], [1.3, 0, 'io'], [1.86, -0.3, 'io'], [1.95, 0.32, 'snap'], [2.35, 0, 'out3']], hipFollow: 0.6,
    crouch: [[0, 0.4], [0.5, 0.55, 'io'], [1.22, 0.58], [BOUNCE[0], 0.74, 'io'], [1.42, 0.6], [BOUNCE[1], 0.72], [1.62, 0.6], [BOUNCE[2], 0.78], [1.86, 0.82, 'io'], [1.95, 0.55, 'snap'], [T_BACK, 0.62, 'io'], [2.42, 0.28, 'out3'], [DUR, 0.4, 'io']],
    lf: [[0, 0.12], [1.22, 0.16], [1.86, 0.32, 'io'], [1.95, 0.55, 'snap'], [2.2, 0.08, 'out3'], [DUR, 0.12]],
    lr: [[0, 0], [1.22, 0], [BOUNCE[0], 0.1, 'io'], [BOUNCE[1], -0.13, 'io'], [BOUNCE[2], 0.1, 'io'], [1.9, 0, 'io']],
    wide: [[0, 0.3], [0.5, 0.42, 'io'], [1.9, 0.48], [2.42, 0.3, 'io'], [DUR, 0.3]],
    nod: [[0, 0.1], [0.58, -0.05, 'io'], [1.22, 0.2, 'io'], [1.9, 0.28], [2.3, -0.12, 'out3'], [2.7, -0.06], [DUR, 0.08, 'io']],
    // the weak hand: on the ball for the read, the guard bar for the handle, then the point at the defender
    hW: [[0, [0.55, 0.25, -0.3]], [1.2, [0.55, 0.25, -0.3]], [1.28, [0.8, 0.35, -0.6], 'io'], [T_BACK, [0.8, 0.35, -0.6]], [2.32, [1.75, 0.15, 0.25], 'back'], [2.7, [1.7, 0.15, 0.2]], [DUR, [0.55, 0.3, -0.35], 'io']],
    pW: [[0, 1]],
    // the step-through into the pass: the weak foot goes out and plants (its node and squeak come from that foot)
    fW: [[0, [-0.05, 0.5, 0]], [1.8, [-0.05, 0.5, 0]], [1.88, [0.35, 0.62, 0.42], 'out3'], [1.95, [0.85, 0.62, 0], 'in3'], [2.6, [0.7, 0.55, 0]], [2.95, [-0.05, 0.5, 0], 'io']],
    fS: [[0, [0.05, 0.5, 0]], [DUR, [0.05, 0.5, 0]]],
    fSon: [[0, 0], [0.3, 1], [2.75, 1], [DUR, 0]], fWon: [[0, 0], [0.3, 1], [2.75, 1], [DUR, 0]],
    ball: BALL, ballOn: [[0, 1]], ballSide: SIDE,
    ballRot: [[0, 0], [0.5, 0], [LOOK[2], 1.6, 'io'], [1.2, 1.6], [T_BANK, 6, 'lin'], [T_BACK, 7.5, 'out'], [DUR, 7.5]],
  },

  // ---------------------------------------------------------------- the camera: wide on him and the defender, a creeping
  // read, a dolly along the lane for the pass, wide again for the point
  lens: {
    z: [[0, 1], [0.42, 0.74, 'crit'], [0.56, 0.76], [1.2, 1.25, 'push'], [1.78, 1.5, 'io'], [T_PASS, 1.42, 'snap'], [T_BANK, 1.62, 'snap'], [T_BACK, 1.55], [2.36, 1.15, 'crit'], [2.62, 1.12], [DUR - 0.06, 1, 'io']],
    target: [[0, 'hero'], [0.42, 'pair:defender', 'crit'], [0.56, 'pair:defender'], [1.1, 'hero', 'io'], [1.86, 'hero'], [T_BANK, 'pair:ball', 'crit'], [T_BACK, 'hero', 'io'], [2.3, 'pair:defender', 'crit'], [2.62, 'pair:defender'], [DUR - 0.08, 'hero', 'io']],
    ox: [[0, 0], [1.22, 0], [BOUNCE[0], 0.012], [BOUNCE[1], -0.012], [BOUNCE[2], 0.012], [1.9, 0]],
    roll: [[0, 0], [1.86, 0], [T_BANK, -1.1, 'snap'], [2.4, 0, 'out3']],
    fz: [[0, 3.0], [1.22, 3.1], [BOUNCE[0], 2.4, 'io'], [1.9, 2.6], [2.4, 3.1, 'io'], [DUR, 3.0]],
  },
  shake: [{ t: T_BANK, amp: 0.7, f: 24, d: 14 }],
  kick: [{ t: 1.95, amp: 1.6, dir: 'side', f: 12 }, { t: T_BANK, amp: 3.4, dir: 'side', f: 11, roll: 0.6 }, { t: T_BACK, amp: 1.4, dir: 'down', f: 13 }],

  // ---------------------------------------------------------------- light: a dark floor so the board reads, no fire
  stage: {
    col: '#030b0a',
    dark: [[0, 0], [0.42, 0.45, 'out'], [0.56, 0.5], [1.2, 0.78, 'io'], [T_PASS, 0.84], [T_BANK, 0.6, 'hold'], [2.1, 0.8], [2.62, 0.62], [DUR - 0.06, 0, 'io']],
    pool: [[0, 70], [0.56, 84], [1.2, 46, 'io'], [1.86, 36], [T_BANK, 60, 'hold'], [2.4, 56], [DUR - 0.06, 80]],
    poolSq: 0.6,
    bars: [[0, 0], [0.3, 0.09, 'out3'], [2.62, 0.09], [DUR - 0.06, 0, 'io']],
    rimCol: P.turq, rim: [[0, 0], [0.5, 0.35], [1.2, 0.5], [T_PASS, 0.9], [2.4, 0.5], [DUR - 0.06, 0]],
    floorCol: P.deep, floor: [[0, 0], [0.5, 0.15], [1.2, 0.3], [T_BANK, 0.55, 'snap'], [2.6, 0.2], [DUR, 0]],
    floorR: [[0, 3], [1.2, 4.5], [T_BANK, 6, 'snap'], [DUR, 4]],
    vignCol: '#020606', vign: [[0, 0], [0.5, 0.45], [2.62, 0.45], [DUR - 0.06, 0]],
    // THE PLAY DIAGRAM (2.02 - 2.2): the court turns into the coach's board - colour drained, a dark teal glaze laid
    // over it (the world stays drawn under it, not a flat frame), while the play is chalked on it
    mono: [[0, 0], [T_PASS, 0], [T_BANK, 0.85, 'snap'], [T_DIAG, 0.85], [2.42, 0, 'io']],
    wash: { col: '#0B3A36', a: [[0, 0], [T_PASS, 0], [T_BANK, 0.5, 'snap'], [T_DIAG, 0.5], [2.42, 0, 'io']] },
  },
  aura: {
    k: [[0, 0], [1.2, 0.12, 'io'], [1.86, 0.3, 'io'], [T_BANK, 0.65, 'snap'], [2.5, 0.35], [DUR - 0.04, 0, 'io']],
    h: 8, amp: 0.6, speed: 2.2, side: 1, w: 1, alpha: 0.6, cols: [P.core, P.turq, P.mid, P.deep],
  },
  // (no flat frame, no flash, no speed lines: the climax is THE PLAY DIAGRAM - see the fx and the stage's wash)
  lines: [],

  plants: [{ t: 1.95, foot: 'W' }],
  plant: { only: 'W', sfx: 'live.playmaker.squeak', v: 0.7,
    fx: [{ d: 0.5, pass: 'back', tag: 'waves', fn: (g, lt, C, it) => g.wave({ x: it.x, y: it.y, lt, dur: 0.32, r0: 0.25, r1: 1.3, w0: 1, w1: 1, ease: 'out3', kind: 'poly', n: 4, cols: [P.core, P.turq, P.deep] }) }] },
  cues: [
    { t: 0.0, sfx: 'live.playmaker.room', v: 0.8 },
    ...LOOK.map((t, i) => ({ t, sfx: 'live.playmaker.look', v: 0.7, pitch: [1, 1.26, 1.5][i] })),
    ...BOUNCE.map((t, i) => ({ t, sfx: 'live.playmaker.dribble', v: 0.65 + i * 0.1 })),
    { t: 1.42, ghost: { col: P.mid, life: 0.26, alpha: 0.35, hold: 0.03 }, at: 1.4 },
    { t: 1.82, ghost: { col: P.mid, life: 0.26, alpha: 0.35, hold: 0.03 }, at: 1.8 },
    { t: T_PASS, sfx: 'live.playmaker.pass', v: 0.9 },
    { t: T_BANK, sfx: 'live.playmaker.bank', v: 1 },
    { t: T_BACK, sfx: 'live.playmaker.catch', v: 0.9 },
    { t: T_TITLE, sfx: 'live.playmaker.title', v: 0.85 },
  ],

  // ---------------------------------------------------------------- effects: the board, the lanes, the nodes
  fx: [
    // -- the board: a dotted lattice laid along the nutmeg lane, fading in from him outward, erased at the end
    { t: 0.15, d: DUR - 0.15 + 0.6, pass: 'back', tag: 'ground', fn: (g, lt, C) => {
      const k = plan(C), T = lt + 0.15, out = 1 - sat((T - T_ERASE) / 0.7);
      for (let i = -4; i <= 4; i++) for (let j = -2; j <= 5; j++) {
        const x = k.hero.x + k.u.x * i * 1.4 + k.v.x * j * 1.4, y = k.hero.y + k.u.y * i * 1.4 + k.v.y * j * 1.4, d = Math.hypot(i, j) * 1.4;
        if (d > 7) continue;
        const a = sat((T - 0.15 - d * 0.05) / 0.25) * (0.75 - d * 0.07) * out * (T > T_BANK && T < T_BANK + 0.12 ? 1.6 : 1);
        if (a <= 0.05) continue;
        const col = (i + j) % 2 ? P.mid : P.deep;
        g.lineW(x - 0.1, y, 0, x + 0.1, y, 0, col, 1, a); g.lineW(x, y - 0.16, 0, x, y + 0.16, 0, col, 1, a);
      }
      // two faint rails along the nutmeg lane (the board's guide)
      for (const sd of [-1, 1]) {
        const a = 0.35 * sat((T - 0.3) / 0.4) * out;
        g.floorLine({ x0: k.hero.x + k.u.x * sd * 0.7, y0: k.hero.y + k.u.y * sd * 0.7, x1: k.hero.x + k.u.x * sd * 0.7 + k.v.x * 6, y1: k.hero.y + k.u.y * sd * 0.7 + k.v.y * 6, u: sat((T - 0.3) / 0.5), col: P.deep, w: 1, dash: 0.5, alpha: a });
      }
    } },
    // -- the read: each look draws a lane from his feet with ticks every foot, a node and a chevron at its end
    ...LOOK.map((t, i) => ({ t, d: DUR - t + 0.5, pass: 'back', tag: 'waves', fn: (g, lt, C) => {
      const k = plan(C), L = k.lanes[i], T = lt + t, draw = sat(lt / 0.14);
      const erase = sat((T - T_ERASE - i * 0.08) / 0.4), hot = i === 2 && T > T_PASS - 0.1 && T < T_BACK + 0.1;
      const x0 = lerp(k.hero.x, L.x, erase), y0 = lerp(k.hero.y, L.y, erase);
      if (erase >= 1) return;
      g.floorLine({ x0, y0, x1: L.x, y1: L.y, u: draw, col: hot ? P.core : i === 2 ? P.turq : P.mid, w: hot ? 2 : 1, ticks: 1, glow: P.mid, alpha: (lt < 0.2 ? 1 : 0.8) * (1 - erase * 0.5) });
      if (draw >= 1) { node(g, L.x, L.y, 0.42 + 0.25 * (1 - sat((lt - 0.14) / 0.2)), hot ? P.core : P.turq, 1 - erase, P.core); chev(g, L.x - L.ux * 0.7, L.y - L.uy * 0.7, L.ux, L.uy, 0.32, P.turq, 0.9 * (1 - erase)); }
    } })),
    // a tick mark on the head's side at each look (the read lands): a short white glint at the eyes
    ...LOOK.map((t) => ({ t, d: 0.16, pass: 'front', tag: 'light', fn: (g, lt, C) => { const h = C.joint ? C.joint('head', SP) : { x: C.hx, y: C.hy, z: 5.4 }; g.glint({ x: h.x, y: h.y, z: h.z + 0.2, lt, dur: 0.16, r: 3, col: P.core, glow: P.turq }); } })),
    // -- the handle: every bounce lands on a node of the board, which lights and squares out
    ...BOUNCE.map((t, i) => ({ t, d: 0.4, pass: 'back', tag: 'waves', fn: (g, lt, C) => {
      const n = plan(C).nodes[i];
      g.wave({ x: n.x, y: n.y, lt, dur: 0.3, r0: 0.15, r1: 1.0 + i * 0.25, w0: 1, w1: 1, ease: 'out3', kind: 'poly', n: 4, cols: [P.core, P.turq, P.deep] });
      node(g, n.x, n.y, 0.3, P.core, 1 - sat((lt - 0.15) / 0.25), P.core);
    } })),
    // -- the pass: the lane out to the bank node flashes white behind the ball, then the lane back to his weak hand
    { t: T_PASS, d: 0.9, pass: 'back', tag: 'waves', fn: (g, lt, C) => {
      const k = plan(C), u1 = sat(lt / (T_BANK - T_PASS)), u2 = sat((lt - (T_BANK - T_PASS)) / (T_BACK - T_BANK)), fade = 1 - sat((lt - 0.4) / 0.5);
      g.floorLine({ x0: k.hero.x, y0: k.hero.y, x1: k.bank.x, y1: k.bank.y, u: u1, col: P.core, w: 2, glow: P.turq, alpha: fade });
      if (u2 > 0) g.floorLine({ x0: k.bank.x, y0: k.bank.y, x1: k.back.x, y1: k.back.y, u: u2, col: P.turq, w: 1, ticks: 0.6, glow: P.turq, alpha: fade });
    } },
    // the ball's own streak along its path (thin, in front: the eye follows the ball)
    { t: T_PASS, d: T_BACK - T_PASS + 0.04, pass: 'front', tag: 'sparks', fn: (g, lt, C) => {
      const a = ballAt(C, T_PASS + lt - 0.05, BP0), b = ballAt(C, T_PASS + lt, BP1);
      g.lineW(a.x, a.y, a.z, b.x, b.y, b.z, P.turq, 1, 0.8);
      g.lineW(a.x, a.y, a.z + 0.15, b.x, b.y, b.z + 0.15, P.deep, 1, 0.5);
    } },
    // -- THE PLAY DIAGRAM (2.02 - 2.6): the O, the X, the two arrows, the bank diamond
    { t: T_BANK, d: 0.62, pass: 'back', tag: 'ground', fn: (g, lt, C) => diagram(g, C, lt) },
    // -- the bank (2.02): the node squares out big, four chevrons point out along the board, diamond chips fly low
    { t: T_BANK, d: 0.5, pass: 'back', tag: 'waves', fn: (g, lt, C) => { const b = plan(C).bank; g.wave({ x: b.x, y: b.y, lt, dur: 0.42, r0: 0.3, r1: 3.2, w0: 2, w1: 1, ease: 'out3', kind: 'poly', n: 4, cols: [P.core, P.hot, P.turq, P.deep], glow: P.turq, glowA: 0.25 }); } },
    { t: T_BANK + 0.05, d: 0.5, pass: 'back', tag: 'waves', fn: (g, lt, C) => { const b = plan(C).bank; g.wave({ x: b.x, y: b.y, lt, dur: 0.45, r0: 0.2, r1: 2.0, w0: 1, w1: 1, ease: 'out3', kind: 'poly', n: 4, rot: Math.PI / 4, cols: [P.turq, P.mid, P.deep] }); } },
    { t: T_BANK, d: 0.45, pass: 'back', tag: 'waves', fn: (g, lt, C) => {
      const k = plan(C), b = k.bank, r = 0.6 + 2.2 * (1 - Math.pow(1 - sat(lt / 0.35), 3)), a = 1 - sat((lt - 0.2) / 0.25);
      for (const [ux, uy] of [[k.v.x, k.v.y], [-k.v.x, -k.v.y], [k.u.x, k.u.y], [-k.u.x, -k.u.y]]) chev(g, b.x + ux * r, b.y + uy * r, ux, uy, 0.4, P.core, a, 1);
    } },
    { t: T_BANK, d: 0.7, pass: 'split', tag: 'sparks', fn: (g, lt, C) => { const b = plan(C).bank; g.parts({ x: b.x, y: b.y, z: [0.1, 0.4], lt, n: 12, seed: C.seed + 2, shape: 'diamond', speed: [3, 7], up: [1, 3.5], drag: 2.4, grav: 9, life: [0.3, 0.6], size: [1, 2], cols: [P.core, P.turq, P.mid], core: P.core, split: true }); } },
    { t: T_BANK, d: 0.2, pass: 'front', tag: 'light', fn: (g, lt, C) => { const b = plan(C).bank; g.glint({ x: b.x, y: b.y, z: 0.6, lt, dur: 0.2, r: 6, col: P.core, glow: P.turq }); } },
    // -- the catch: a glint at the real weak hand, a short square at his feet
    { t: T_BACK, d: 0.2, pass: 'front', tag: 'light', fn: (g, lt, C) => { const h = C.joint ? C.joint('handW', SP) : { x: C.hx, y: C.hy, z: 3 }; g.glint({ x: h.x, y: h.y, z: h.z, lt, dur: 0.2, r: 4, col: P.core, glow: P.turq }); } },
    // -- the point (2.32): a thin lane from his hand to the defender, drawn on and held through the title
    { t: 2.3, d: 0.75, pass: 'front', tag: 'light', fn: (g, lt, C) => {
      const h = C.joint ? C.joint('handW', SP) : { x: C.hx, y: C.hy, z: 3.6 }, L = plan(C).lanes[2], u = sat(lt / 0.12), a = 0.7 * (1 - sat((lt - 0.45) / 0.3));
      g.lineW(h.x, h.y, h.z, lerp(h.x, L.x, u * 0.85), lerp(h.y, L.y, u * 0.85), lerp(h.z, 3.4, u), P.turq, 1, a);
    } },
    // (the tail: four small nodes left where the play was drawn, fading)
    { t: T_BACK, d: DUR - T_BACK + 1.6, pass: 'ground', tag: 'ground', fn: (g, lt, C) => {
      const k = plan(C), a = 0.6 * (1 - sat((lt - 1.0) / 1.2));
      for (let i = 0; i < 3; i++) node(g, k.lanes[i].x, k.lanes[i].y, 0.3, P.mid, a * (0.6 + 0.4 * hsh(C.seed, i)), null);
      node(g, k.bank.x, k.bank.y, 0.36, P.turq, a, P.core);
    } },
  ],

  // ---------------------------------------------------------------- sound: plucked, wooden, glassy (a marimba and a court)
  sounds: {
    'live.playmaker.room': (s) => { s.osc('triangle', 196, 196, 1.2, { gain: 0.018, attack: 0.35 }); s.noise(1.1, { type: 'bandpass', f0: 320, q: 0.7, gain: 0.02, attack: 0.4 }); return 1.2; },
    'live.playmaker.look': (s) => { s.osc('triangle', 784, 784, 0.16, { gain: 0.07 }); s.osc('sine', 1568, 1568, 0.07, { gain: 0.025 }); s.noise(0.01, { type: 'highpass', f0: 5000, gain: 0.04, attack: 0.0005 }); return 0.18; },
    'live.playmaker.dribble': (s) => { s.osc('sine', 175, 92, 0.08, { gain: 0.24 }); s.noise(0.025, { type: 'lowpass', f0: 900, gain: 0.12, attack: 0.0005 }); s.osc('triangle', 523, 523, 0.06, { gain: 0.03, at: 0.005 }); return 0.1; },
    'live.playmaker.squeak': (s) => { s.osc('square', 2300, 2650, 0.045, { gain: 0.025, lp: 5200 }); s.osc('square', 2050, 2400, 0.04, { gain: 0.02, lp: 5200, at: 0.05 }); return 0.1; },
    'live.playmaker.pass': (s) => { s.sweep(900, 3200, 0.12, { gain: 0.08, q: 1.2, attack: 0.02 }); s.arp([523, 659, 784, 988], 0.025, { type: 'triangle', gain: 0.045, dur: 0.12 }); return 0.22; },
    'live.playmaker.bank': (s) => { s.osc('sine', 150, 72, 0.12, { gain: 0.28 }); s.noise(0.03, { type: 'lowpass', f0: 1400, gain: 0.16, attack: 0.0004 }); s.osc('triangle', 1175, 1175, 0.2, { gain: 0.05, at: 0.01 }); s.osc('triangle', 1760, 1760, 0.14, { gain: 0.03, at: 0.03 }); return 0.26; },
    'live.playmaker.catch': (s) => { s.osc('sine', 190, 115, 0.05, { gain: 0.22 }); s.noise(0.02, { type: 'lowpass', f0: 1300, gain: 0.14, attack: 0.0004 }); s.osc('triangle', 1319, 1319, 0.09, { gain: 0.035, at: 0.02 }); return 0.11; },
    'live.playmaker.title': (s) => { s.arp([392, 494, 587, 784], 0.03, { type: 'triangle', gain: 0.05, dur: 0.4 }); s.osc('sine', 98, 98, 0.45, { gain: 0.16, attack: 0.01 }); return 0.55; },
  },
};

// ---------------------------------------------------------------- the ultimate overlay (Push Off): the play diagram
// Every beat draws on the floor like a coach's board: lanes with ticks, nodes, chevrons, diamonds - never a ring.
const it = (t, d, pass, fn, tag) => ({ t, d, pass, fn, tag });
const DIRS = [[1, 0], [0.5, 0.86], [-0.5, 0.86], [-1, 0], [-0.5, -0.86], [0.5, -0.86]];
// lanes out from the beat: n lanes, length L ft, drawn over `dr` s, held, erased from the beat outward
const lanes = (t, d, o) => it(t, d, 'ground', (g, lt, C, b) => {
  const draw = sat(lt / (o.dr || 0.12)), erase = sat((lt - d * 0.55) / (d * 0.45));
  for (let i = 0; i < o.n; i++) {
    const a = (o.a0 || 0) + (i / o.n) * Math.PI * 2 + (hsh(b.seed, i) - 0.5) * 0.3, ux = Math.cos(a), uy = Math.sin(a), L = o.L * (0.75 + 0.25 * hsh(b.seed, i, 1));
    const x1 = b.x + ux * L, y1 = b.y + uy * L;
    g.floorLine({ x0: lerp(b.x, x1, erase), y0: lerp(b.y, y1, erase), x1, y1, u: draw, col: o.col, w: o.w || 1, ticks: o.ticks, glow: o.glow, alpha: 1 - erase * 0.6 });
    if (draw >= 1 && o.node) node(g, x1, y1, 0.3, o.node, 1 - erase, P.core);
    if (draw >= 1 && o.chev) chev(g, x1 - ux * 0.5, y1 - uy * 0.5, ux, uy, 0.3, o.chev, 1 - erase);
  }
}, 'waves');
const square = (t, dur, o) => it(t, dur, 'ground', (g, lt, C, b) => g.wave({ x: b.x, y: b.y, lt, dur, kind: 'poly', n: 4, w0: o.w0 || 1, w1: 1, ease: 'out3', ...o }), 'waves');
const chips = (t, d, o) => it(t, d, 'split', (g, lt, C, b) => g.parts({ x: b.x, y: b.y, lt, split: true, shape: 'diamond', ...o, seed: b.seed + (o.sd || 0), z: Array.isArray(o.z) ? [o.z[0] + b.z, o.z[1] + b.z] : (o.z ?? 0) + b.z }), 'sparks');
const glint = (t, dur, o) => it(t, dur, 'front', (g, lt, C, b) => g.glint({ x: b.x + (o.dx || 0), y: b.y, z: b.z + (o.z ?? 3.6), lt, dur, r: o.r ?? 5, col: o.col, glow: o.glow }), 'light');
function kit(P2) {
  return {
    stage: { dark: 0.4, pool: 52, rim: 0.55, rimCol: P2.turq, floor: 0.18, floorCol: P2.deep },
    trail: { col: P2.mid, tint: 0.55, life: 0.2, alpha: 0.4 },
    // what rides with him: a few lattice dots on the floor around his feet, shifting with him (the board under him)
    fx: [{ t: 0, pass: 'ground', tag: 'ground', fn: (g, lt, C) => {
      if (!(C.env > 0.03)) return;
      for (let i = -2; i <= 2; i++) for (let j = -1; j <= 1; j++) {
        const x = Math.round((C.hx + i * 1.4) / 1.4) * 1.4, y = Math.round((C.hy + j * 1.4) / 1.4) * 1.4, d = Math.hypot(x - C.hx, y - C.hy);
        if (d > 3) continue;
        g.lineW(x - 0.07, y, 0, x + 0.07, y, 0, P2.mid, 1, 0.6 * C.env * (1 - d / 3));
      }
    } }],
    start: () => [lanes(0, 0.8, { n: 3, L: 4.5, a0: 0.3, col: P2.mid, ticks: 1, node: P2.turq, glow: P2.mid }), square(0, 0.35, { r0: 0.2, r1: 1.6, cols: [P2.core, P2.turq, P2.deep] }), glint(0.02, 0.18, { col: P2.core, glow: P2.turq, r: 4 })],
    step: () => [square(0, 0.28, { r0: 0.15, r1: 0.9, cols: [P2.core, P2.turq] })],
    hit: () => [lanes(0, 0.5, { n: 2, L: 3, a0: 1.2, col: P2.core, w: 1, chev: P2.turq }), square(0, 0.3, { r0: 0.2, r1: 1.8, cols: [P2.core, P2.turq, P2.deep], rot: Math.PI / 4 })],
    finish: () => [
      // the play, chalked where it ended: an O round the spot, an X struck behind him (the man he beat), a chalk
      // arrow from the X's side round to the O with its head - the board's own finish (no flat frame)
      it(0, 1.4, 'ground', (g, lt, C, b) => {
        const f = C.who?.bodyFacing ?? C.who?.facing ?? 0, ux = Math.cos(f), uy = Math.sin(f) * 0.62, draw = 1 - Math.pow(1 - sat(lt / 0.08), 3), a = 1 - sat((lt - 0.8) / 0.6);
        const xx = b.x - ux * 3.2, xy = b.y - uy * 3.2, X = 0.9, d2 = sat((lt - 0.04) / 0.06);
        g.ring({ x: b.x, y: b.y, r: 1.3, w: 2, col: P2.hot, alpha: a * draw });
        g.lineW(xx - X, xy - X * 0.62, 0, lerp(xx - X, xx + X, draw), lerp(xy - X * 0.62, xy + X * 0.62, draw), 0, P2.hot, 3, a);
        if (d2 > 0) g.lineW(xx + X, xy - X * 0.62, 0, lerp(xx + X, xx - X, d2), lerp(xy - X * 0.62, xy + X * 0.62, d2), 0, P2.hot, 3, a);
        const u = sat((lt - 0.08) / 0.1), sx = xx + uy * 1.6, sy = xy - ux * 1.0, ex = b.x - ux * 1.5, ey = b.y - uy * 1.5;
        if (u > 0) { g.lineW(sx, sy, 0, lerp(sx, ex, u), lerp(sy, ey, u), 0, P2.turq, 2, a); if (u >= 1) { const L = Math.hypot(ex - sx, ey - sy) || 1; chev(g, ex, ey, (ex - sx) / L, (ey - sy) / L, 0.5, P2.turq, a, 2); } }
      }, 'ground'),
      lanes(0, 1.2, { n: 6, L: 5.5, a0: 0.1, dr: 0.1, col: P2.core, w: 1, ticks: 0.8, glow: P2.turq, node: P2.turq, chev: P2.turq }),
      square(0, 0.45, { r0: 0.3, r1: 3.4, w0: 2, cols: [P2.core, P2.hot, P2.turq, P2.deep], glow: P2.turq, glowA: 0.22 }),
      square(0.06, 0.5, { r0: 0.2, r1: 2.2, rot: Math.PI / 4, cols: [P2.turq, P2.mid, P2.deep], sd: 1 }),
      chips(0, 0.8, { n: 14, z: [0.2, 1.4], speed: [3, 7], up: [1, 4], drag: 2.4, grav: 8, life: [0.35, 0.65], size: [1, 2], cols: [P2.core, P2.turq, P2.mid], core: P2.core }),
      glint(0, 0.24, { col: P2.core, glow: P2.turq, r: 6 }), glint(0.1, 0.2, { col: P2.core, glow: P2.turq, r: 4, dx: 1.4, z: 1.2 }),
    ],
    dash: () => [it(0, 0.4, 'ground', (g, lt, C, b) => { const a = 1 - sat(lt / 0.4); g.floorLine({ x0: b.x, y0: b.y, x1: b.x1, y1: b.y1, u: 1, col: P2.turq, w: 1, ticks: 0.7, alpha: a, glow: P2.mid }); node(g, b.x1, b.y1, 0.3, P2.core, a, P2.core); }, 'waves')],
  };
}

let done = false;
export function registerLive(anime) {
  if (done) return script;
  done = true;
  registerLiveScript(script, [AWAKEN.cine]);
  try { anime?.live?.addScript?.(script); } catch (e) { anime?.layer?.report?.(e, 'playmaker live sfx'); }
  // no flat finish frame: the finish is the play chalked on the floor (an O, the X, the arrow; see finish())
  registerUlt('playmaker', kit, { impactFrames: false });
  return script;
}
export default script;
