// JOKER's Awakening, "ONE HELL OF A TIME", with the real player (live/index.js plays it on the athlete himself).
// (q14) The idea: THE PUNCHLINE. Not the request-13 push-to-2.0 skeleton and not a smoke bomb: a stand-up bit told by
// the body. He slouches in, crooked, the ball balanced on his raised palm and a fanned hand of cards in the other. Then
// THE LAUGH - six "HA"s on an accelerating beat (0.26 0.20 0.16 0.12 0.09 s apart): each one throws his head back,
// jerks his hips the other way, flicks one card spinning onto the floor round him and tips the camera further off
// level; on the last three he glitches a step sideways, leaving his own body where he was. A dead stop (the silence
// before the joke). The climax is the punchline: a jump spin, and at its top he flings the whole deck - and on the
// record scratch the FRAME FREEZES: the world drains to a sick acid grey, he and forty cards hang dead still in the
// air, the camera crooked eight degrees. Then it all drops: he lands, the cards flutter down round him and stick to the
// court, and he takes a deep theatrical bow in a narrow spotlight (ba-dum-tss). The joke is the timing.
// No face, no grin, no figures on the cards: pale card faces with acid pips, violet backs with a lime border.
// The six phases (2.9 s = awakening.hold):
//   ESTABLISHMENT 0 - 0.45   wide on him and his man ('pair:defender', z 0.78), already crooked (-2.5 deg); a lazy
//                            bounce, the hand of cards fans out
//   ANTICIPATION  0.45 - 0.6  the ball up onto his palm, spun; the camera cuts in on him
//   ESCALATION    0.6 - 1.46  THE LAUGH (HA at 0.6 0.86 1.06 1.22 1.34 1.43): head back, hips jerk, a card flicked
//                            out each time, the camera rolled further each way; glitch-steps on the last three
//   (BEAT)        1.46 - 1.6  dead still, head down, the light closes in
//   CLIMAX        1.6 - 2.14  the jump spin, the deck flung at the top (1.7), the FREEZE FRAME 1.86 - 2.06 (acid grey,
//                            everything hangs, the camera tilted -8), the drop and the landing (2.08)
//   AFTERMATH     2.14 - 2.5 the cards rain down and stick to the court; the bow in a narrow spotlight; the frame opens
//                            on him and his man; the title
//   RETURN        2.5 - 2.9  a little hop, a shrug, the cards fade, light and camera home
import { TAU, sat, hsh } from '../../live/kit.js';

const P = { core: '#ffffff', pale: '#f2efe6', lime: '#b8ff9a', green: '#39ff14', deepG: '#127a08', violet: '#bf00ff', purple: '#5a1a86', black: '#0c0a10', yellow: '#ffd23a', red: '#ff2a4a', edge: '#1a1420', bright: '#39ff14', mid: '#39ff14', hot: '#b8ff9a', deep: '#5a1a86', dark: '#07040c', ink: '#05020a' };
const DUR = 2.9;
const T_BOUNCE = 0.22, T_UP = 0.5, HA = [0.6, 0.86, 1.06, 1.22, 1.34, 1.43], T_STILL = 1.46, T_JUMP = 1.6, T_FLING = 1.7;
const T_FRZ0 = 1.86, T_FRZ1 = 2.06, T_LAND = 2.14, T_BOW = 2.3, T_TITLE = 2.2, T_HOP = 2.66;
const FLOOR = 0.4;
const alt = (i, a, b) => (i % 2 ? b : a);
// a laugh beat on a track: snap to `on` at each HA, ease back toward `off` halfway to the next
const laugh = (on, off, from = 0) => HA.slice(from).flatMap((t, k) => { const i = k + from, nx = HA[i + 1] ?? T_STILL; return [[t, typeof on === 'function' ? on(i) : on, 'snap'], [(t + nx) / 2, typeof off === 'function' ? off(i) : off, 'io']]; });
// the frozen frame: a track that stops dead between T_FRZ0 and T_FRZ1
const J = {};
const jnt = (C, n) => (C.joint ? C.joint(n, J) : { x: C.hx, y: C.hy, z: 3.5 });

// ---------------------------------------------------------------- a playing card (pixel; a face or a back; no figures)
// x, y, z world ft; flip (rad) turns it edge-on (the width is |cos|); w, h px; flat: lying on the court
function card(g, x, y, z, flip, w, h, pip, a, flat) {
  if (a <= 0.03) return;
  const c = g.c, px = Math.round(g.X(x)), py = Math.round(g.Y(y, z)), q = Math.round(a * 8) / 8, f = Math.cos(flip);
  const cw = flat ? w : Math.max(1, Math.round(Math.abs(f) * w)), ch = flat ? Math.max(2, Math.round(h * 0.55)) : h, face = flat ? hsh(pip, 7) > 0.35 : f >= 0;
  const x0 = px - (cw >> 1), y0 = py - (ch >> 1);
  c.globalAlpha = q;
  c.fillStyle = P.edge; c.fillRect(x0 - 1, y0 - 1, cw + 2, ch + 2);
  c.fillStyle = face ? P.pale : P.purple; c.fillRect(x0, y0, cw, ch);
  if (cw >= 3) {
    if (face) { c.fillStyle = [P.green, P.violet, P.red, P.green][pip & 3]; c.fillRect(px - (cw > 4 ? 1 : 0), py - 1, cw > 4 ? 2 : 1, ch > 3 ? 2 : 1); if (ch > 5) { c.fillRect(x0 + 1, y0 + 1, 1, 1); c.fillRect(x0 + cw - 2, y0 + ch - 2, 1, 1); } }
    else { c.fillStyle = P.lime; c.fillRect(x0, y0, cw, 1); c.fillRect(x0, y0 + ch - 1, cw, 1); c.fillRect(x0, y0, 1, ch); c.fillRect(x0 + cw - 1, y0, 1, ch); if (ch > 4) { c.fillStyle = P.green; c.fillRect(px, py, 1, 1); } }
  }
  if (flat) { c.globalAlpha = q * 0.5; c.fillStyle = '#000000'; c.fillRect(x0, y0 + ch + 1, cw + 1, 1); }
  c.globalAlpha = 1;
}
// where the weak hand is (cards come from it)
const HANDW = (C) => (C.joint ? C.joint('handW', J) : { x: C.hx - C.m * 0.5, y: C.hy + 0.2, z: 3.4 });
// the six cards flicked out on the laugh: from his hand to a spot on the court round him (a quick spinning arc)
const FLICK = HA.map((t, i) => ({ t: t + 0.02, a: 0.4 + i * 2.1 + 0.6 * (i % 2), r: 2.2 + 0.25 * i }));
// the deck: 40 cards flung from the top of the spin; their own clock stops in the freeze frame
const NDECK = 40;
const deckTau = (T) => (T < T_FRZ0 ? T - T_FLING : T < T_FRZ1 ? T_FRZ0 - T_FLING : T - T_FLING - (T_FRZ1 - T_FRZ0));
function deckCard(C, i, tau, out) {
  const a = TAU * hsh(C.seed, i, 1), sp = 20 + 18 * hsh(C.seed, i, 2), up = 4 + 10 * hsh(C.seed, i, 3), k = 6;
  const d = (sp * (1 - Math.exp(-k * tau))) / k;                               // fast out, then the air takes it
  const z0 = 6.2, zUp = (up * (1 - Math.exp(-5 * tau))) / 5, fall = 3.6 * Math.pow(Math.max(0, tau - 0.16), 1.25);
  out.x = C.x + Math.cos(a) * d + Math.sin(tau * 7 + i) * 0.2 * sat(tau / 0.3);
  out.y = C.y + Math.sin(a) * d * 0.7;
  out.z = z0 + zUp - fall;
  out.flip = tau * (6 + 8 * hsh(C.seed, i, 4)) + i;
  return out;
}
const DC = { x: 0, y: 0, z: 0, flip: 0 };

const script = {
  id: 'joker', name: 'joker.oneHellOfATime', dur: DUR, tail: 2.2, pal: P,
  title: { t: T_TITLE, d: 0.75, text: 'ONE HELL OF A TIME', scale: 2, y: 0.8, pal: ['#ffffff', P.green], bar: P.purple },

  // ---------------------------------------------------------------- the body: a slouch, the laugh, the spin, the bow
  body: {
    face: [[0, 0.3], [T_UP, 0.15, 'io'], ...laugh((i) => alt(i, 0.55, -0.35), 0.1), [T_STILL, 0.25, 'snap'], [T_LAND, 0.25], [T_BOW, 0.2, 'io'], [DUR, 0.3, 'io']],
    // the jump spin: three quarters of a turn up into the freeze, the last quarter as he drops
    spin: [[0, 0], [T_JUMP, 0], [T_FRZ0, TAU * 0.75, 'out'], [T_FRZ1, TAU * 0.75], [T_LAND, TAU, 'in'], [DUR, TAU]],
    slide: [[0, [0, 0]], [HA[3] - 0.01, [0, 0]], [HA[3], [0, 0.7], 'hold'], [HA[4] - 0.01, [0, 0.7]], [HA[4], [0.3, -0.45], 'hold'], [HA[5] - 0.01, [0.3, -0.45]], [HA[5], [0, 0], 'hold'], [DUR, [0, 0]]],
    lift: [[0, 0], [T_JUMP, 0], [T_FRZ0, 1.1, 'out'], [T_FRZ1, 1.1], [T_LAND, 0, 'in'], [2.6, 0], [T_HOP, 0.28, 'out'], [2.74, 0, 'in'], [DUR, 0]],
    crouch: [[0, 0.1], [T_BOUNCE, 0.28, 'io'], [0.36, 0.1], [T_UP, 0.05], ...laugh(0.38, 0.12), [T_STILL, 0.22, 'snap'], [T_JUMP - 0.05, 0.62, 'io'], [T_JUMP + 0.02, 0.0, 'snap'], [T_FRZ0, 0.15], [T_FRZ1, 0.15], [T_LAND, 0.6, 'snap'], [T_BOW, 0.35, 'out3'], [2.5, 0.35], [2.62, 0.45, 'io'], [2.74, 0.1, 'out'], [DUR, 0.2, 'io']],
    // leaning back (he can't stop laughing), hunched in the silence, a deep bow
    lf: [[0, -0.25], [T_UP, -0.3], ...laugh(-0.5, -0.15), [T_STILL, 0.25, 'snap'], [T_JUMP, 0.1], [T_FRZ0, -0.2, 'out'], [T_FRZ1, -0.2], [T_LAND, 0.2, 'snap'], [T_BOW, 0.75, 'out3'], [2.48, 0.75], [2.66, -0.1, 'io'], [DUR, 0, 'io']],
    lr: [[0, 0.1], ...laugh((i) => alt(i, 0.25, -0.25), 0), [T_STILL, 0, 'snap'], [DUR, 0]],
    twist: [[0, 0.1], ...laugh((i) => alt(i, 0.4, -0.4), 0), [T_STILL, 0, 'snap'], [T_FRZ0, -0.3, 'out'], [T_FRZ1, -0.3], [T_LAND, 0, 'io'], [T_BOW, 0.25, 'out3'], [2.5, 0.25], [DUR, 0, 'io']],
    // the hips popped out lazily, then jerked the other way on every HA
    hip: [[0, 0.35], [T_UP, 0.25], ...laugh((i) => alt(i, -0.35, 0.35), 0), [T_STILL, 0, 'snap'], [T_BOW, 0.15], [2.6, 0.25, 'io'], [DUR, 0, 'io']], hipLag: 0.05, hipFollow: 0.9,
    // the head: thrown back on each HA; down and turned at his man in the silence; up for the fling; down in the bow
    nod: [[0, -0.1], [T_UP, -0.2], ...laugh(-0.55, -0.1), [T_STILL, 0.45, 'snap'], [T_JUMP, 0.2], [T_FRZ0, -0.35, 'out'], [T_FRZ1, -0.35], [T_LAND, 0.1, 'io'], [T_BOW, 0.45, 'out3'], [2.5, 0.45], [2.7, -0.15, 'io'], [DUR, 0, 'io']],
    turn: [[0, 0.25], ...laugh((i) => alt(i, -0.3, 0.3), 0), [T_STILL, 0.55, 'snap'], [T_JUMP, 0.1, 'io'], [T_FRZ1, 0.1], [2.5, 0.2], [DUR, 0, 'io']],
    wide: [[0, 0.35], ...laugh(0.55, 0.4), [T_STILL, 0.3, 'snap'], [T_JUMP - 0.05, 0.6], [T_FRZ0, 0.2, 'out'], [T_FRZ1, 0.2], [T_LAND, 0.75, 'snap'], [T_BOW, 0.6], [2.6, 0.5], [DUR, 0.35, 'io']],
    // a tremble that grows through the laugh, gone in the silence and dead still in the freeze
    jit: [[0, 0], [HA[0], 0.01], [HA[5], 0.05], [T_STILL, 0, 'snap'], [DUR, 0]],
    // the ball: a lazy bounce, then up on his palm (spun), held high through the laugh and the jump, behind his back in
    // the bow, back in front for the return
    ball: [[0, [0.5, 0.55, 2.0, 1]], [T_BOUNCE, [0.6, 0.6, FLOOR, 0], 'in'], [0.36, [0.45, 0.5, 2.2, 1], 'out'], [T_UP, [0.3, 0.4, 6.4, 1], 'out3'], [T_FRZ1, [0.28, 0.45, 6.5, 1]], [T_LAND, [0.25, 0.55, 5.2, 1], 'in'], [T_BOW, [-0.4, 0.35, 2.6, 1], 'out3'], [2.5, [-0.4, 0.35, 2.6, 1]], [2.72, [0.5, 0.55, 2.0, 1], 'io'], [DUR, [0.5, 0.55, 2.0, 1]]],
    ballOn: [[0, 1]],
    ballRot: [[0, 0], [T_UP, 1], [T_FRZ0, 16, 'lin'], [T_FRZ1, 16], [DUR, 22, 'out']],
    hS: [[0, [0.45, 0.5, -1.75]], [T_BOUNCE, [0.55, 0.55, -2.2], 'in'], [0.36, [0.45, 0.5, -1.6], 'out'], [T_UP, [0.3, 0.4, 1.3], 'out3'],
      ...laugh([0.25, 0.45, 1.5], [0.3, 0.4, 1.25]), [T_STILL, [0.3, 0.4, 1.2], 'snap'], [T_FRZ0, [0.25, 0.5, 1.5], 'out'], [T_FRZ1, [0.25, 0.5, 1.5]],
      [T_LAND, [0.2, 0.55, 0.4], 'in'], [T_BOW, [-0.45, 0.3, -1.6], 'out3'], [2.5, [-0.45, 0.3, -1.6]], [2.72, [0.45, 0.5, -1.7], 'io'], [DUR, [0.45, 0.5, -1.75], 'io']],
    // the weak hand: the fan of cards at the chest, a flick out on each HA, down for the jump, the fling, out for the bow
    hW: [[0, [0.25, 0.45, -1.6]], [0.3, [0.5, 0.45, -0.9], 'io'], ...laugh([0.6, 0.95, -0.4], [0.5, 0.45, -0.9]), [T_STILL, [0.45, 0.4, -1.2], 'snap'],
      [T_JUMP, [0.3, 0.5, -1.7], 'io'], [T_FLING, [0.45, 1.0, 1.2], 'snap'], [T_FRZ0, [0.45, 1.05, 1.3]], [T_FRZ1, [0.45, 1.05, 1.3]], [T_LAND, [0.4, 0.9, -0.3], 'in'],
      [T_BOW, [0.5, 1.45, -0.2], 'out3'], [2.5, [0.5, 1.45, -0.15]], [2.72, [0.25, 0.5, -1.7], 'io'], [DUR, [0.25, 0.45, -1.8], 'io']],
    pS: [[0, 0]], pW: [[0, 1]],
    // the feet: a stamp on each HA (alternating feet), together for the jump, the bow's step back, the hop
    fS: [[0, [0.05, 0.55, 0]], ...HA.flatMap((t, i) => (i % 2 ? [] : [[t - 0.06, [0.1, 0.6, 0.22], 'out'], [t, [0.08, 0.6, 0], 'snap']])), [T_STILL, [0.05, 0.5, 0]], [T_LAND, [0.12, 0.7, 0], 'io'], [T_BOW, [0.2, 0.65, 0], 'io'], [DUR, [0.05, 0.55, 0], 'io']],
    fW: [[0, [-0.05, 0.55, 0]], ...HA.flatMap((t, i) => (i % 2 ? [[t - 0.06, [-0.05, 0.6, 0.22], 'out'], [t, [-0.08, 0.6, 0], 'snap']] : [])), [T_STILL, [-0.05, 0.5, 0]], [T_LAND, [-0.12, 0.7, 0], 'io'],
      [T_LAND + 0.06, [-0.25, 0.65, 0.25], 'out'], [T_BOW, [-0.55, 0.6, 0], 'in'], [2.5, [-0.55, 0.6, 0]], [DUR, [-0.05, 0.55, 0], 'io']],
    fSon: [[0, 0], [0.3, 1], [2.82, 1], [DUR, 0]], fWon: [[0, 0], [0.3, 1], [2.82, 1], [DUR, 0]],
    hair: [[0, 1], [T_FRZ0 - 0.01, 1], [T_FRZ0, 0, 'hold'], [T_FRZ1, 0], [T_FRZ1 + 0.01, 1.6, 'hold'], [2.4, 1], [DUR, 1]],
  },

  // ---------------------------------------------------------------- the camera: crooked from the start, rolled further
  // each way on every HA, still in the silence, tilted dead -8 in the freeze, a pull-out on the bow
  lens: {
    follow: 0.7,
    z: [[0, 1], [0.3, 0.78, 'crit'], [0.45, 0.8], [HA[0], 1.3, 'crit'], [HA[5], 1.65, 'push'], [T_STILL, 1.75, 'snap'], [T_JUMP, 1.6, 'io'], [T_FRZ0, 1.9, 'snap'], [T_FRZ1, 1.9], [T_LAND, 1.7, 'snap'], [2.36, 0.95, 'crit'], [2.55, 0.95], [2.86, 1, 'io']],
    target: [[0, 'hero'], [0.3, 'pair:defender', 'crit'], [0.45, 'pair:defender'], [HA[0], 'hero', 'crit'], [2.22, 'hero'], [2.36, 'pair:defender', 'crit'], [2.55, 'pair:defender'], [2.84, 'hero', 'io']],
    roll: [[0, 0], [0.3, -2.5, 'crit'], [0.58, -1.5], ...HA.map((t, i) => [t, alt(i, 1, -1) * (3 + 0.8 * i), 'snap']), [T_STILL, 0, 'snap'], [T_FRZ0, -8, 'snap'], [T_FRZ1, -8], [T_LAND, 2, 'snap'], [2.3, -2, 'crit'], [2.6, -1], [2.86, 0, 'io']],
    ox: [[0, 0], ...HA.map((t, i) => [t, alt(i, 0.03, -0.03), 'snap']), [T_STILL, 0, 'snap'], [DUR, 0]],
    fz: [[0, 3.0], [T_UP, 4.2, 'io'], [HA[5], 4.0], [T_STILL, 3.2, 'snap'], [T_FRZ0, 4.8, 'out'], [T_FRZ1, 4.8], [T_LAND, 3.2, 'in'], [DUR, 3.0]],
  },
  // the laugh bounces the frame up; the record scratch jolts it once; the landing drops it
  kick: [...HA.map((t, i) => ({ t, amp: 1 + 0.35 * i, dir: 'up', f: 9, damp: 0.6 })), { t: T_FRZ0, amp: 2.2, dir: 'side', f: 22, damp: 0.9 }, { t: T_LAND, amp: 4, dir: 'down', f: 8 }],

  // ---------------------------------------------------------------- light: acid flickers on the laugh, the freeze frame
  // in sick grey, a narrow spotlight for the bow
  stage: {
    col: '#07040c',
    dark: [[0, 0], [0.3, 0.35, 'out'], [HA[0], 0.6, 'io'], [HA[5], 0.78], [T_STILL, 0.9, 'snap'], [T_FRZ0 - 0.01, 0.9], [T_FRZ0, 0.55, 'hold'], [T_FRZ1, 0.55], [T_FRZ1 + 0.01, 0.75, 'hold'], [2.22, 0.86, 'snap'], [2.48, 0.86], [2.62, 0.4, 'io'], [2.86, 0, 'io']],
    pool: [[0, 80], [HA[0], 50, 'io'], [HA[5], 38], [T_STILL, 22, 'snap'], [T_FRZ0, 70, 'hold'], [T_FRZ1, 70], [T_FRZ1 + 0.01, 46, 'hold'], [2.22, 28, 'snap'], [2.48, 28], [2.62, 70, 'io'], [2.86, 80]],
    mono: [[0, 0], [T_FRZ0 - 0.01, 0], [T_FRZ0, 0.85, 'hold'], [T_FRZ1, 0.85], [T_FRZ1 + 0.01, 0, 'hold']],
    wash: { col: '#b8ff9a', a: [[0, 0], ...HA.flatMap((t) => [[t - 0.005, 0], [t, 0.14, 'hold'], [t + 0.06, 0, 'io']]), [T_FRZ0 - 0.01, 0], [T_FRZ0, 0.12, 'hold'], [T_FRZ1, 0.12], [T_FRZ1 + 0.01, 0, 'hold']] },
    rimCol: P.green, rim: [[0, 0], [HA[0], 0.5], [HA[5], 0.8], [T_STILL, 1, 'snap'], [T_FRZ1, 1], [2.3, 0.7], [2.62, 0.5], [2.86, 0]],
    floorCol: P.violet, floor: [[0, 0], [HA[0], 0.3], [HA[5], 0.5], [T_STILL, 0.12, 'snap'], [T_FRZ0, 0.8, 'hold'], [T_FRZ1, 0.8], [2.22, 0.55, 'io'], [2.5, 0.45], [2.86, 0]],
    floorR: [[0, 3], [T_FRZ0, 5, 'hold'], [2.22, 2.6, 'snap'], [2.86, 3.5]],
    vignCol: '#05020a', vign: [[0, 0], [0.4, 0.5], [T_STILL, 0.85, 'snap'], [T_FRZ1, 0.85], [2.3, 0.55], [2.86, 0]],
  },
  aura: {
    k: [[0, 0], [HA[0], 0.3], [HA[5], 0.6], [T_STILL, 0, 'snap'], [T_FRZ1, 0], [T_FRZ1 + 0.01, 0.9, 'hold'], [2.4, 0.4], [2.86, 0, 'io']],
    h: 10, amp: 1.6, speed: 3.2, side: 2, w: 1, alpha: 0.7, cols: [P.core, P.lime, P.green, P.violet, P.purple, P.black],
  },

  // a laugh stamp: toxic green flecks off the stamping foot
  plant: { fx: [{ d: 0.4, pass: 'split', tag: 'sparks', fn: (g, lt, C, it) => g.parts({ x: it.x, y: it.y, lt, n: 4, seed: C.seed + 50 + it.plant.i, shape: 'px', z: 0.05, speed: [1, 3], up: [1.5, 3], grav: 14, life: [0.2, 0.35], size: 1, cols: [P.lime, P.green, P.violet], split: true }) }] },
  cues: [
    { t: 0.0, sfx: 'live.joker.room', v: 0.8 },
    { t: 0.28, sfx: 'live.joker.riffle', v: 0.7 },
    { t: T_UP, sfx: 'live.joker.spin', v: 0.6 },
    ...HA.map((t, i) => ({ t, sfx: 'live.joker.ha', v: 0.8 + i * 0.04, pitch: 1 + i * 0.07 })),
    ...FLICK.map((f) => ({ t: f.t, sfx: 'live.joker.flick', v: 0.6 })),
    { t: T_JUMP, sfx: 'live.joker.boing', v: 0.8 },
    { t: T_FLING, sfx: 'live.joker.riffle', v: 1, pitch: 1.3 },
    { t: T_FRZ0, sfx: 'live.joker.scratch', v: 1 },
    { t: T_LAND, sfx: 'live.joker.rimshot', v: 1 },
    { t: T_BOW + 0.06, sfx: 'live.joker.honk', v: 0.8 },
    // the glitch-steps: his own body left where he was, violet then green
    { t: HA[3], ghost: { col: P.violet, tint: 0.75, life: 0.3, alpha: 0.55, hold: 0.04 }, at: HA[3] - 0.02 },
    { t: HA[4], ghost: { col: P.green, tint: 0.75, life: 0.3, alpha: 0.55, hold: 0.04 }, at: HA[4] - 0.02 },
    { t: HA[5], ghost: { col: P.violet, tint: 0.75, life: 0.3, alpha: 0.5, hold: 0.04 }, at: HA[5] - 0.02 },
  ],

  fx: [
    // -- an acid puddle under him: violet dithered, a lime edge that wobbles with the laugh
    { t: 0.3, d: DUR - 0.3, pass: 'ground', tag: 'ground', fn: (g, lt, C) => {
      const T = 0.3 + lt, k = sat(lt / 0.4) * (1 - sat((T - 2.55) / 0.3)); let e = 0; for (const t of HA) { const d = T - t; if (d >= 0 && d < 0.15) e = Math.max(e, 1 - d / 0.15); }
      g.pool({ x: C.x, y: C.y, r: 1.6 + 0.5 * e, col: P.purple, alpha: 0.45 * k, dither: true });
      g.ring({ x: C.x, y: C.y, r: 1.7 + 0.5 * e, w: 1, col: P.lime, alpha: 0.5 * k * (0.4 + 0.6 * e), kind: 'jagged', jag: 0.25 + 0.3 * e, n: 16, seed: C.seed + Math.floor(T * 12) });
    } },
    // -- the fanned hand of cards in his weak hand (one fewer after each flick), until the jump
    { t: 0.26, d: T_JUMP - 0.26, pass: 'front', tag: 'props', fn: (g, lt, C) => {
      const T = 0.26 + lt, h = HANDW(C), left = 6 - FLICK.filter((f) => T >= f.t).length, open = sat(lt / 0.18), m = C.m;
      for (let i = 0; i < left; i++) { const o = (i - (left - 1) / 2) * 0.16 * open; card(g, h.x + o * m, h.y + 0.1, h.z + 0.25 - Math.abs(o) * 0.4, 0.2, 4, 6, i, 1, false); }
    } },
    // -- the six flicked cards: a spinning arc from his hand to the court, then lying there
    ...FLICK.map((f, i) => ({ t: f.t, d: DUR - f.t, pass: 'split', tag: 'props', fn: (g, lt, C) => {
      const sx = C.x - C.m * 0.5, sy = C.y + 0.2, tx = C.x + Math.cos(f.a) * f.r, ty = C.y + Math.sin(f.a) * f.r * 0.62, u = sat(lt / 0.26);
      const T = f.t + lt, out = 1 - sat((T - 2.6) / 0.25);
      const x = sx + (tx - sx) * u, y = sy + (ty - sy) * u, z = u < 1 ? 3.4 * (1 - u) + 2.2 * Math.sin(Math.PI * u) : 0;
      if ((g.pass === 'back') !== (y < C.y)) return;
      card(g, x, y, z, lt * 22 + i, 5, 7, i + 1, out, u >= 1);
    } })),
    // -- the laugh made visible: toxic flecks off his head on each HA (from the real head)
    ...HA.map((t, i) => ({ t, d: 0.35, pass: 'split', tag: 'sparks', fn: (g, lt, C) => { const h = jnt(C, 'top'); g.parts({ x: h.x, y: h.y, z: h.z, lt, n: 5 + i, seed: C.seed + 20 + i, shape: 'px', speed: [2, 4.5], up: [2, 5], grav: 18, life: [0.18, 0.32], size: 1, cols: [P.core, P.lime, P.green, P.violet], split: true }); } })),
    // -- the silence: a thin lime line closing round him on the floor (the room holds its breath)
    { t: T_STILL, d: T_JUMP - T_STILL + 0.04, pass: 'back', tag: 'waves', fn: (g, lt, C) => g.wave({ x: C.x, y: C.y, lt, dur: T_JUMP - T_STILL, r0: 3.5, r1: 1.0, ease: 'in3', w0: 1, cols: [P.violet, P.lime], kind: 'dash', n: 20, frac: 0.4 }) },
    // -- THE DECK: flung from his hand at the top of the spin, frozen dead in the freeze frame, fluttering down after,
    // lying on the court round him (front and back of the body by where they are)
    { t: T_FLING, d: DUR - T_FLING, pass: 'split', tag: 'props', fn: (g, lt, C) => {
      const T = T_FLING + lt, tau = deckTau(T), out = 1 - sat((T - 2.6) / 0.25), frozen = T >= T_FRZ0 && T < T_FRZ1;
      for (let i = 0; i < NDECK; i++) {
        const d = deckCard(C, i, tau, DC), flat = d.z <= 0;
        if ((g.pass === 'back') !== (d.y < C.y)) continue;
        card(g, d.x, d.y, Math.max(0, d.z), frozen ? i * 0.7 : d.flip, 5, 7, i, out * (tau < 0.02 ? 0.5 : 1), flat);
      }
    } },
    // the freeze frame: lime glints frozen on the edges of a few cards, and a thin acid frame line at the ball
    { t: T_FRZ0, d: T_FRZ1 - T_FRZ0, pass: 'front', tag: 'light', fn: (g, lt, C) => {
      for (let i = 0; i < 6; i++) { const d = deckCard(C, i * 6, T_FRZ0 - T_FLING, DC); g.glint({ x: d.x, y: d.y, z: d.z + 0.3, lt: 0.1, dur: 0.2, r: 3, col: P.core, glow: P.lime }); }
      const b = jnt(C, 'ball'); g.ring({ x: b.x, y: b.y, z: b.z, sq: 1, r: 0.55, w: 1, col: P.lime, alpha: 0.8, kind: 'dash', n: 6, frac: 0.5 });
    } },
    // -- the landing: a small violet puff low round his feet (not a smoke bomb) and a few cards kicked up
    { t: T_LAND, d: 0.7, pass: 'split', tag: 'dust', fn: (g, lt, C) => g.dust({ x: C.x, y: C.y, lt, n: 8, seed: C.seed + 9, r0: [0.4, 1], r1: [1.8, 3.2], life: [0.4, 0.7], size: [2, 3], cols: [P.purple, '#2a0f40', P.black], alpha: 0.45, rise: 0.3, split: true }) },
    // -- the bow: a spotlight edge on the floor (a white ring at the pool's edge), the ball's glint behind his back
    { t: 2.22, d: 0.32, pass: 'ground', tag: 'light', fn: (g, lt, C) => { const a = sat(lt / 0.05) * (1 - sat((lt - 0.3) / 0.08)); g.floorLight(C.x, C.y, 2.6, P.pale, 0.5 * a); } },
  ],

  sounds: {
    // a club room: a low hum, a far murmur
    'live.joker.room': (s) => { s.osc('sine', 58, 58, 1.4, { gain: 0.04, attack: 0.4 }); s.noise(1.2, { type: 'bandpass', f0: 700, q: 0.8, gain: 0.015, attack: 0.4 }); return 1.4; },
    // a riffle of cards: a burst of tiny paper ticks
    'live.joker.riffle': (s) => { for (let i = 0; i < 14; i++) s.noise(0.006, { type: 'highpass', f0: 3200 + i * 90, gain: 0.08, at: i * 0.012, attack: 0.0004 }); return 0.2; },
    // the ball spun on his palm: a dry whirr
    'live.joker.spin': (s) => { s.noise(0.3, { type: 'bandpass', f0: 1400, f1: 1900, q: 4, gain: 0.04, attack: 0.05 }); s.osc('triangle', 520, 610, 0.3, { gain: 0.012, attack: 0.05 }); return 0.32; },
    // HA: a short voiced bark (a saw through a vowel band, the pitch falling), a breath after it
    'live.joker.ha': (s) => { s.osc('sawtooth', 240, 190, 0.09, { gain: 0.05, lp: 1300, attack: 0.006 }); s.noise(0.08, { type: 'bandpass', f0: 820, q: 4, gain: 0.07, attack: 0.006 }); s.noise(0.05, { type: 'bandpass', f0: 1250, q: 5, gain: 0.03, at: 0.01 }); s.noise(0.05, { type: 'highpass', f0: 3000, gain: 0.015, at: 0.08 }); return 0.14; },
    // a card flicked: a snap of paper
    'live.joker.flick': (s) => { s.noise(0.01, { type: 'bandpass', f0: 2800, q: 3, gain: 0.14, attack: 0.0003 }); s.noise(0.04, { type: 'highpass', f0: 5000, gain: 0.03, at: 0.01 }); return 0.06; },
    // the jump: a slide whistle up
    'live.joker.boing': (s) => { s.osc('sine', 420, 1500, 0.16, { gain: 0.07, glide: 0.15 }); s.osc('triangle', 840, 3000, 0.16, { gain: 0.015, glide: 0.15 }); return 0.18; },
    // THE FREEZE FRAME: a record scratch, then nothing
    'live.joker.scratch': (s) => { s.noise(0.09, { type: 'bandpass', f0: 1800, f1: 600, q: 2.2, gain: 0.2, attack: 0.003 }); s.osc('sawtooth', 300, 90, 0.09, { gain: 0.05, lp: 2400 }); s.noise(0.07, { type: 'bandpass', f0: 700, f1: 2000, q: 2, gain: 0.12, at: 0.09 }); return 0.18; },
    // the landing: ba-dum-tss (two toms and a cymbal)
    'live.joker.rimshot': (s) => { s.osc('sine', 190, 150, 0.12, { gain: 0.32 }); s.osc('sine', 140, 105, 0.16, { gain: 0.36, at: 0.13 }); s.noise(0.5, { type: 'highpass', f0: 6500, gain: 0.07, at: 0.27, attack: 0.002 }); s.metal(540, 0.35, { gain: 0.02, at: 0.27 }); return 0.8; },
    // the bow: a clown horn, twice
    'live.joker.honk': (s) => { s.osc('square', 330, 300, 0.12, { gain: 0.035, lp: 1500 }); s.noise(0.12, { type: 'bandpass', f0: 900, q: 3, gain: 0.04 }); s.osc('square', 330, 300, 0.12, { gain: 0.035, lp: 1500, at: 0.17 }); s.noise(0.12, { type: 'bandpass', f0: 900, q: 3, gain: 0.04, at: 0.17 }); return 0.32; },
  },
};

export { card, P as LIVE_PAL };
export default script;
