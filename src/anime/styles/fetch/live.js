// FETCH's Awakening, "APEX PREDATOR", as a live cinematic with the real player, and his live ultimate overlay
// (Catch). Pure data + draw functions, registered by registerLive(anime) from the Style's install() - the page only
// (registerLiveScript, live.addScript for its sounds, registerUlt; Catch joins the overlay's EXTRA set at runtime):
// the sim / the room server never import this file. Nothing in src/anime/live is edited. Presentation only: no body,
// ball or score is touched (the dive is the pose proxy's slide: the real athlete never moves).
//
// (q14) The idea: HUNT AND RETRIEVE. He rolls his own ball out across the floor (a whistle: fetch), drops onto all
// fours and stalks it - two slow prowling steps, low smoke rolling at the feet (dithered, shaded puffs), three claw
// tears opening in the air in front of him - then the POUNCE: a full-length dive at it, the ball snatched off the floor, three long claw gouges
// torn along the path of the dive, a spin round on the floor to one knee with the ball clutched to his chest, the
// title; a black cut and he is back where he started. No animal is drawn: the predator is the body and the marks.
// Reference: observed 36OohJUiGvA 22:14-22:58 (research file s.2: a dark cutscene, slashes round the ball); the colour
// is the request's dark green (an adaptation).
// The six phases (beat grid: the ball's bounces 0.84 / 1.06, the stalk's steps 0.3 s apart, then the dive's 0.16 s):
//   ESTABLISHMENT 0 - 0.5    wide on him and his defender; the light drops
//   ANTICIPATION  0.5 - 1.2  the whistle, the roll-out (the ball bounces twice and rolls to rest ahead), the camera on
//                            the ball, he sinks onto all fours
//   ESCALATION    1.2 - 1.95 two prowling steps (plants), smoke at the feet, a growl, three claw tears open
//   CLIMAX        1.98 - 2.16 the pounce: the dive, the snatch - and the CLAWS RIP THE PICTURE: three giant gashes torn
//                            across the whole frame behind him (pale lips, black depth), the gouges along the dive
//   AFTERMATH     2.16 - 2.95 the spin round on the floor to one knee, the ball clutched, dust, the title
//   RETURN        2.95 - 3.4 a black cut; he is back on his spot; camera and light home
import { registerLiveScript } from '../../live/scripts/index.js';
import { registerUlt, EXTRA } from '../../live/ult.js';
import { sat, hsh, lerp, TAU } from '../../live/kit.js';
import { AWAKEN } from './config.js';

const P = { core: '#F4FFF4', hot: '#D8F5DC', mid: '#2F8A4A', forest: '#4E7A5A', deep: '#14381F', dark: '#070D09', ink: '#030604', bright: '#2F8A4A' };
const DUR = AWAKEN.hold;                                    // 3.4 (= the room's hold)
const T_WHISTLE = 0.5, T_THROW = 0.64, T_STEP = [1.42, 1.72], T_TEAR = 1.78, T_POUNCE = 1.98, T_CATCH = 2.14, T_TITLE = 2.5, T_CUT = 2.96;
const FLOOR = 0.4, REST = 4.4, DIVE = 3.6, STEP = [0.3, 0.6];   // ft: where the ball comes to rest, the dive's length
// the ball (f = ft ahead of him): the roll-out bounces and rolls to rest at REST (it stays put while he closes on it:
// f = REST - slide, keyed on the same eases as the slide), snatched on the catch, clutched to the chest
const BALL = [
  [0, [0.5, 0.6, 2.6, 1]], [0.56, [0.2, 0.6, 2.0, 1], 'io'], [T_THROW, [0.8, 0.5, 1.4, 1], 'snap'],
  [0.84, [2.1, 0.4, FLOOR, 0], 'in'], [0.95, [2.9, 0.3, 1.3, 0], 'out'], [1.06, [3.5, 0.25, FLOOR, 0], 'in'], [1.12, [3.75, 0.2, 0.7, 0], 'out'],
  [1.18, [3.95, 0.2, FLOOR, 0], 'in'], [1.3, [REST, 0.2, FLOOR, 0], 'out'],
  [T_STEP[0], [REST - STEP[0], 0.2, FLOOR, 0], 'io'], [T_STEP[1], [REST - STEP[1], 0.2, FLOOR, 0], 'io'], [T_POUNCE, [REST - STEP[1], 0.2, FLOOR, 0]],
  [T_CATCH, [REST - STEP[1] - DIVE, 0.2, FLOOR, 1], 'out'], [2.3, [0.55, 0.3, 1.6, 1], 'out'], [2.6, [0.45, 0.2, 2.3, 1], 'io'], [DUR, [0.5, 0.6, 2.6, 1], 'io'],
];

// where the dive happens (once per run): his spot, and the way he dives (away from the side he faced)
function plan(C) {
  const R = C.R; if (R.fch) return R.fch;
  return (R.fch = { x: C.x, y: C.y, m: -(C.m || 1) });
}
// three parallel tears along the floor (the gouges): from u0 to u1 of the dive path, opening to `open`
function gouges(g, C, x0, x1, y, open, lt, a, w) {
  if (open <= 0.02 || a <= 0.02) return;
  const ca = g.c.globalAlpha;
  for (let i = 0; i < 3; i++) {
    const dy = (i - 1) * 0.42, sk = (i - 1) * 0.25;
    g.seam({ x0: x0 + sk, y0: y + dy, x1: x1 - sk * 0.5, y1: y + dy + 0.12, z: 0, open: open * (i === 1 ? 1 : 0.8), w, lt, seed: C.seed + 40 + i, cols: [P.hot, P.deep, P.ink, P.mid, '#000000'], alpha: a });
  }
  g.c.globalAlpha = ca;
}

// THE CLIMAX: the claws rip the picture. Three huge parallel gashes torn diagonally across the whole frame behind him
// (the swipe runs the way he dives), each opened along its length in turn: pale torn lips, a green inner wall, black
// depth. (cx, cy) the centre in world px, L the length in px, u 0..1 how far the swipe has run, open 0..1, dir +-1.
function rip(g, cx, cy, L, u, open, dir, lt, seed, a) {
  if (open <= 0.02 || u <= 0.02 || a <= 0.02) return;
  const PPF = g.PPF || 8, ang = dir > 0 ? 1.05 : Math.PI - 1.05, ux = Math.cos(ang), uy = Math.sin(ang), nx = -uy, ny = ux;
  for (let i = 0; i < 3; i++) {
    const o = (i - 1) * 30, ui = sat(u * 1.25 - i * 0.12); if (ui <= 0.02) continue;
    const l = L * (i === 1 ? 1 : 0.86), x0 = cx + nx * o - ux * l / 2, y0 = cy + ny * o - uy * l / 2 - 40;
    const x1 = x0 + ux * l * ui, y1 = y0 + uy * l * ui;
    g.seam({ x0: x0 / PPF, y0: y0 / PPF, x1: x1 / PPF, y1: y1 / PPF, z: 0, open: open * (i === 1 ? 1 : 0.82), w: i === 1 ? 24 : 18, lt, seed: seed + i, cols: [P.core, P.mid, P.ink, P.hot, '#000000'], alpha: a });
  }
}
// low smoke for the stalk: puffs drawn as dithered, shaded blobs (a lit top, a dark underside, a broken edge) that
// roll out along the floor, swell, rise a little and thin out; split behind / in front of him
const SM = ['#6f9478', '#3e5c48', '#1f3226', '#0c160f'];
function smoke(g, C, x, y, lt, n, seed, a) {
  if (a <= 0.02) return;
  const c = g.c, fr = Math.floor(lt * 20);
  for (let i = 0; i < n; i++) {
    const per = 0.7 + 0.4 * hsh(seed, i, 1), ph = (lt / per + hsh(seed, i, 2)) % 1, gen = Math.floor(lt / per + hsh(seed, i, 2));
    const ang = (hsh(seed + gen, i, 3) - 0.5) * 2.6 + (hsh(seed + gen, i, 4) < 0.5 ? 0 : Math.PI), d = 0.3 + ph * (1.2 + 1.2 * hsh(seed, i, 5));
    const wx = x + Math.cos(ang) * d, wy = y + Math.sin(ang) * d * 0.5;
    if ((g.pass === 'back') !== (wy < y)) continue;
    const r = (3 + 5 * hsh(seed, i, 6)) * (0.5 + 0.7 * ph), rr = Math.max(1, Math.round(r)), hh = Math.max(1, Math.round(r * 0.6));
    const al = a * Math.sin(Math.PI * ph) * 0.9; if (al <= 0.05) continue;
    const px = Math.round(g.X(wx)), py = Math.round(g.Y(wy, 0.25 + ph * 0.5));
    c.globalAlpha = Math.round(al * 8) / 8;
    for (let yy = -hh; yy <= hh; yy++) for (let xx = -rr; xx <= rr; xx++) {
      const e = (xx * xx) / (rr * rr) + (yy * yy) / (hh * hh); if (e > 1) continue;
      if (e > 0.55 && ((xx + yy + fr + i) & 1)) continue;                  // the dithered, broken edge
      const v = yy / hh - 0.35 * xx / rr;                                  // lit from the upper left
      c.fillStyle = SM[v < -0.45 ? 0 : v < 0.1 ? 1 : v < 0.6 ? 2 : 3];
      c.fillRect(px + xx, py + yy, 1, 1);
    }
  }
  c.globalAlpha = 1;
}

const script = {
  id: 'fetch', name: AWAKEN.cine, dur: DUR, tail: 1.8, pal: P,
  title: { t: T_TITLE, d: 0.8, text: AWAKEN.name, scale: 2, y: 0.8, pal: ['#ffffff', P.mid], bar: P.deep },

  // ---------------------------------------------------------------- the body: the throw, the stalk, the dive, the spin round
  body: {
    // he turns his back on the defender and throws away from him (the dive goes the other way: x < 0 in the slide)
    face: [[0, 0.55], [0.5, -0.6, 'io'], [T_THROW, -1.5, 'snap'], [T_CUT, -1.5], [T_CUT + 0.01, 0.55, 'hold'], [DUR, 0.55]],
    // the stalk's two steps, the dive, held, then the cut puts him back
    slide: [[0, [0, 0]], [1.2, [0, 0]], [T_STEP[0], [-STEP[0], 0], 'io'], [T_STEP[1], [-STEP[1], 0], 'io'], [T_POUNCE, [-STEP[1], 0]],
      [T_CATCH, [-STEP[1] - DIVE, 0], 'out'], [T_CUT, [-STEP[1] - DIVE, 0]], [T_CUT + 0.01, [0, 0], 'hold'], [DUR, [0, 0]]],
    lift: [[0, 0], [T_POUNCE, 0], [2.05, 1.1, 'out'], [T_CATCH, 0.1, 'in'], [DUR, 0]],
    // the spin round on the floor after the landing (one full turn, slowing)
    spin: [[0, 0], [T_CATCH, 0], [2.55, TAU, 'out3'], [T_CUT, TAU], [T_CUT + 0.01, 0, 'hold'], [DUR, 0]],
    crouch: [[0, 0.3], [0.5, 0.45, 'io'], [T_THROW, 0.6, 'snap'], [0.9, 0.55], [1.2, 1, 'out3'], [T_STEP[0], 0.9], [T_STEP[1], 1], [1.92, 1, 'io'], [T_POUNCE, 0.2, 'snap'],
      [T_CATCH, 1, 'snap'], [2.6, 0.9], [2.8, 0.82, 'io'], [T_CUT, 0.82], [T_CUT + 0.01, 0.4, 'hold'], [DUR, 0.3, 'io']],
    drop: [[0, 0], [0.9, 0], [1.2, 0.35, 'out3'], [1.92, 0.4], [T_POUNCE, 0, 'snap'], [T_CATCH, 0.4, 'snap'], [2.6, 0.3], [T_CUT, 0.3], [T_CUT + 0.01, 0, 'hold'], [DUR, 0]],
    lf: [[0, 0.1], [T_THROW, 0.5, 'snap'], [0.9, 0.3], [1.2, 0.75, 'out3'], [1.92, 0.85], [T_POUNCE, 1, 'snap'], [T_CATCH, 1], [2.4, 0.4, 'out3'], [T_CUT, 0.35], [T_CUT + 0.01, 0.15, 'hold'], [DUR, 0.1, 'io']],
    wide: [[0, 0.25], [1.2, 0.6, 'out3'], [1.92, 0.75], [T_POUNCE, 0.2, 'snap'], [T_CATCH, 0.7, 'snap'], [2.6, 0.55], [DUR, 0.25, 'io']],
    nod: [[0, 0.1], [1.2, 0.5, 'io'], [1.92, 0.6], [T_POUNCE, 0.3, 'snap'], [T_CATCH, 0.4], [2.6, -0.1, 'io'], [T_CUT, -0.1], [DUR, 0.1, 'io']],
    lr: [[0, 0], [T_CATCH, 0], [T_CATCH + 0.04, 0.3, 'snap'], [2.55, 0.05, 'out3'], [DUR, 0, 'io']],
    // the hips prowl (it dies out before the pounce); the shoulders follow late
    hip: [[0, 0], [1.2, 0], [1.32, 0.22, 'io'], [T_STEP[0], -0.2, 'io'], [1.6, 0.22, 'io'], [T_STEP[1], -0.2, 'io'], [1.9, 0, 'io'], [DUR, 0]], hipLag: 0.12, hipFollow: 0.7,
    // the hands: the roll-out (underhand, the strong hand low and through), on the floor for the stalk, both thrown
    // ahead for the dive, both round the ball on the chest after it
    hS: [[0, [0.5, 0.6, -1.2]], [0.56, [0.15, 0.7, -1.6], 'io'], [T_THROW, [0.95, 0.55, -1.7], 'snap'], [0.9, [0.8, 0.6, -1.5], 'out3'],
      [1.2, [0.85, 0.5, -2.5], 'io'], [T_STEP[0], [0.95, 0.45, -2.5]], [T_STEP[1], [0.85, 0.5, -2.5]], [1.92, [0.7, 0.5, -2.5]],
      [T_POUNCE, [1.7, 0.35, 0.3], 'snap'], [T_CATCH, [1.4, 0.3, -1.6], 'out'], [2.3, [0.55, 0.3, -0.5], 'out'], [T_CUT, [0.55, 0.3, -0.5]], [T_CUT + 0.01, [0.5, 0.6, -1.2], 'hold'], [DUR, [0.5, 0.6, -1.4]]],
    hW: [[0, [0.4, 0.5, -1.5]], [1.2, [0.85, 0.55, -2.5], 'io'], [T_STEP[0], [0.75, 0.6, -2.5]], [T_STEP[1], [0.95, 0.55, -2.5]], [1.92, [0.7, 0.55, -2.5]],
      [T_POUNCE, [1.7, 0.45, 0.2], 'snap'], [T_CATCH, [1.4, 0.4, -1.6], 'out'], [2.3, [0.55, 0.35, -0.6], 'out'], [T_CUT, [0.55, 0.35, -0.6]], [T_CUT + 0.01, [0.4, 0.5, -1.5], 'hold'], [DUR, [0.4, 0.5, -1.6]]],
    pS: [[0, 1]], pW: [[0, 1]],
    ball: BALL, ballOn: [[0, 1]],
    ballRot: [[0, 0], [T_THROW, 0], [1.3, 9, 'out'], [T_CATCH, 9], [DUR, 9]],
  },
  plants: [{ t: T_STEP[0], foot: 'S' }, { t: T_STEP[1], foot: 'W' }],
  plant: { sfx: 'live.fetch.pad', v: 0.7,
    fx: [{ d: 0.7, pass: 'back', tag: 'dust', fn: (g, lt, C, it) => g.dust({ x: it.x, y: it.y, lt, n: 5, seed: C.seed + 20 + it.plant.i, r0: [0.1, 0.3], r1: [0.6, 1.2], life: [0.4, 0.7], size: [2, 3], cols: [P.deep, P.dark], alpha: 0.55, rise: 0.15 }) }] },

  // ---------------------------------------------------------------- the camera: wide, onto the ball, low behind the stalk, the dive
  lens: {
    z: [[0, 1], [0.4, 0.8, 'crit'], [0.5, 0.82], [0.95, 0.95, 'io'], [1.3, 1.25, 'io'], [1.92, 1.55, 'io'], [T_POUNCE, 1.4, 'snap'], [T_CATCH, 1.6, 'push'], [2.5, 1.45, 'crit'], [T_CUT, 1.4], [T_CUT + 0.01, 1.15, 'hold'], [DUR - 0.06, 1, 'io']],
    target: [[0, 'hero'], [0.4, 'pair:defender', 'crit'], [0.56, 'pair:defender'], [0.9, 'pair:ball', 'io'], [1.92, 'pair:ball'], [T_CATCH, 'hero', 'crit'], [T_CUT, 'hero'], [DUR - 0.08, 'hero']],
    roll: [[0, 0], [1.9, 0], [T_POUNCE, 1.2, 'snap'], [T_CATCH, -2.2, 'snap'], [2.5, 0, 'out3']],
    fz: [[0, 3.0], [1.2, 1.6, 'io'], [1.92, 1.4], [T_CATCH, 2.2, 'snap'], [2.6, 2.6, 'io'], [DUR, 3.0]],
  },
  shake: [{ t: T_CATCH, amp: 1.2, f: 18, d: 8 }],
  kick: [{ t: 0.84, amp: 0.6, dir: 'down', f: 9 }, { t: T_STEP[0], amp: 0.6, dir: 'down', f: 8 }, { t: T_STEP[1], amp: 0.6, dir: 'down', f: 8 }, { t: T_CATCH, amp: 4, dir: 'side', f: 12, damp: 0.5 }],

  // ---------------------------------------------------------------- light: a dark green hunt; the cut is black
  stage: {
    col: '#020604',
    dark: [[0, 0], [0.4, 0.45, 'out'], [0.95, 0.6, 'io'], [1.92, 0.8, 'io'], [T_CATCH, 0.62, 'snap'], [2.6, 0.7], [T_CUT, 0.7], [DUR - 0.06, 0, 'io']],
    pool: [[0, 80], [0.95, 60, 'io'], [1.92, 34, 'io'], [T_CATCH, 60, 'snap'], [T_CUT, 54], [DUR - 0.06, 80]],
    poolSq: 0.6,
    mono: [[0, 0], [1.9, 0], [1.94, 0.8, 'snap'], [T_POUNCE, 0, 'snap']],
    bars: [[0, 0], [0.3, 0.12, 'out3'], [T_CUT, 0.12], [DUR - 0.06, 0, 'io']],
    rimCol: P.mid, rim: [[0, 0], [0.95, 0.3], [1.92, 0.5], [T_CATCH, 1, 'snap'], [2.7, 0.5], [DUR - 0.06, 0]],
    floorCol: P.deep, floor: [[0, 0], [1.2, 0.2, 'io'], [1.92, 0.35], [T_CATCH, 0.6, 'snap'], [2.7, 0.2], [DUR, 0]],
    floorR: [[0, 3], [T_CATCH, 5, 'snap'], [DUR, 3]],
    vignCol: '#000000', vign: [[0, 0], [0.5, 0.5], [1.92, 0.85, 'io'], [T_CATCH, 0.55, 'snap'], [T_CUT, 0.6], [DUR - 0.06, 0]],
  },
  aura: {
    k: [[0, 0], [1.2, 0], [1.92, 0.25, 'io'], [T_POUNCE, 0.8, 'snap'], [2.6, 0.35], [T_CUT, 0.3], [DUR - 0.04, 0, 'io']],
    h: 7, amp: 0.9, speed: 1.6, side: 2, w: 1, alpha: 0.5, cols: [P.core, P.hot, P.mid, P.forest],
  },
  // the cut: a black frame that hides him going home
  flash: [{ t: T_CUT - 0.02, d: 0.08, col: '#000000', a: 1 }],
  // (no flat frame: the climax is the claws ripping the picture behind him - rip())
  cues: [
    { t: 0.0, sfx: 'live.fetch.room', v: 0.8 },
    { t: T_WHISTLE, sfx: 'live.fetch.whistle', v: 0.8 },
    { t: T_THROW, sfx: 'live.fetch.throw', v: 0.6 },
    { t: 0.84, sfx: 'live.fetch.bounce', v: 0.6 }, { t: 1.06, sfx: 'live.fetch.bounce', v: 0.45, pitch: 1.1 }, { t: 1.18, sfx: 'live.fetch.bounce', v: 0.3, pitch: 1.2 },
    { t: 1.25, sfx: 'live.fetch.growl', v: 0.8 },
    { t: T_TEAR, sfx: 'live.fetch.claw', v: 0.85 },
    { t: T_POUNCE, sfx: 'live.fetch.pounce', v: 0.9 },
    { t: T_POUNCE + 0.02, ghost: { col: P.mid, tint: 0.7, life: 0.3, alpha: 0.5, hold: 0.02 }, at: T_POUNCE + 0.04 },
    { t: T_POUNCE + 0.08, ghost: { col: P.deep, tint: 0.7, life: 0.3, alpha: 0.45, hold: 0.02 }, at: T_POUNCE + 0.1 },
    { t: T_CATCH, sfx: 'live.fetch.catch', v: 1 },
    { t: T_CATCH + 0.05, sfx: 'live.fetch.skid', v: 0.7 },
    { t: T_TITLE, sfx: 'live.fetch.title', v: 0.85 },
    { t: T_CUT - 0.02, sfx: 'live.fetch.cut', v: 0.7 },
  ],

  // ---------------------------------------------------------------- effects: anchored on the ball, his feet, the dive's path
  fx: [
    // -- the roll-out: the ball's two bounces mark the floor (small pale rings) and it leaves a faint rolling line
    ...[0.84, 1.06].map((t, i) => ({ t, d: 0.4, pass: 'back', tag: 'waves', fn: (g, lt, C) => {
      const b = C.joint ? C.joint('ball', { x: 0, y: 0, z: 0 }) : { x: C.x + C.m * 2, y: C.y };
      g.wave({ x: b.x, y: b.y, lt, dur: 0.3, r0: 0.1, r1: 0.9 - i * 0.2, w0: 1, w1: 1, ease: 'out3', cols: [P.hot, P.forest] });
    } })),
    // the ball at rest: a soft pale glint on it and a small ring under it, pulsing (the prey)
    { t: 1.3, d: T_POUNCE - 1.3, pass: 'front', tag: 'light', fn: (g, lt, C) => {
      const k = plan(C), bx = k.x + k.m * REST, a = 0.5 + 0.5 * Math.sin(lt * 9);
      g.ring({ x: bx, y: k.y + 0.2, r: 0.6 + 0.1 * a, w: 1, col: P.hot, alpha: 0.35 + 0.3 * a, kind: 'dash', n: 8, frac: 0.5, rot: lt });
    } },
    // -- the stalk: low smoke rolling round his hands and feet (shaded, dithered puffs - not a flat dark mass)
    { t: 1.15, d: T_POUNCE - 1.15 + 0.3, pass: 'split', tag: 'mist', fn: (g, lt, C) => smoke(g, C, C.hx, C.hy, lt, 14, C.seed + 2, sat(lt / 0.3) * (1 - sat((lt - 0.8) / 0.3))) },
    // -- THE CLIMAX: the snatch rips the picture - three giant claw gashes across the frame behind him, swiped the way
    // he dives (0.08 s), held open through the skid, closing as he comes round
    { t: T_CATCH - 0.03, d: 0.62, pass: 'back', tag: 'energy', fn: (g, lt, C) => {
      const V = C.anime && C.anime.view, W0 = V && V.k > 1 ? V.W0 : g.W || 480, k = plan(C);
      const u = sat(lt / 0.09), open = sat(lt / 0.05) * (1 - 0.25 * sat((lt - 0.12) / 0.3)) * (1 - sat((lt - 0.44) / 0.16));
      rip(g, g.X(C.hx), g.Y(C.hy, 2), 1.3 * W0 / 1.6, Math.pow(u, 0.6), open, k.m, lt, C.seed + 60, 1);
    } },
    // -- three claw tears opening in the air in front of him (diagonal, parallel), held, then gone as he pounces
    { t: T_TEAR, d: 0.5, pass: 'front', tag: 'energy', fn: (g, lt, C) => {
      const k = plan(C), cx = C.x + k.m * 1.4, open = sat(lt / 0.1) * (1 - sat((lt - 0.3) / 0.15));
      for (let i = 0; i < 3; i++) {
        const o = sat((lt - i * 0.04) / 0.08) * open; if (o <= 0.02) continue;
        const dx = (i - 1) * 0.45;
        g.seam({ x0: cx + dx - k.m * 0.5, y0: C.y + 0.1, x1: cx + dx + k.m * 0.5, y1: C.y + 0.1, z: 0, open: o, w: 5, lt, seed: C.seed + 50 + i, cols: [P.core, P.mid, P.ink, P.hot, P.dark] });
        // (the seam lies on the floor; lift it into the air: a second, vertical tear above it)
        g.taper({ x0: cx + dx - k.m * 0.35, y0: C.y, z0: 5.2 - i * 0.15, x1: cx + dx + k.m * 0.45, y1: C.y, z1: 2.0 - i * 0.15, w0: 3 * o, w1: 1, col: P.hot, cols: [P.core, P.hot, P.mid] });
      }
    } },
    // -- the pounce: dark streaks behind him off his back foot
    { t: T_POUNCE, d: 0.4, pass: 'split', tag: 'energy', fn: (g, lt, C) => g.parts({ x: C.hx, y: C.hy, z: [0.5, 3.5], lt, n: 10, seed: C.seed + 6, shape: 'streak', dir: plan(C).m > 0 ? Math.PI : 0, spread: 0.25, speed: [6, 12], drag: 4, life: [0.15, 0.3], len: 0.05, cols: [P.hot, P.mid, P.deep], core: P.core, split: true }) },
    // -- the gouges: three long claw tears along the floor, from where he left the floor to where he took the ball
    { t: T_POUNCE + 0.04, d: T_CUT - T_POUNCE - 0.04 + 1.4, pass: 'back', tag: 'ground', fn: (g, lt, C) => {
      const k = plan(C), T = lt + T_POUNCE + 0.04, u = sat((T - T_POUNCE - 0.04) / (T_CATCH - T_POUNCE - 0.02));
      const x0 = k.x + k.m * (STEP[1] + 0.4), x1 = k.x + k.m * lerp(STEP[1] + 0.6, STEP[1] + DIVE + 0.3, u);
      const open = sat(u * 1.3) * (1 - 0.35 * sat((T - T_CATCH) / 0.3)), a = 1 - sat((T - (T_CUT + 0.5)) / 0.9);
      gouges(g, C, k.m > 0 ? x0 : x1, k.m > 0 ? x1 : x0, k.y + 0.1, open, lt, a, 4);
    } },
    // the snatch: torn chips and a dust burst where the ball was taken
    { t: T_CATCH, d: 0.9, pass: 'split', tag: 'debris', fn: (g, lt, C) => { const k = plan(C); g.parts({ x: k.x + k.m * (STEP[1] + DIVE), y: k.y, z: 0.1, lt, n: 16, seed: C.seed + 7, shape: 'chip', dir: k.m > 0 ? 0 : Math.PI, spread: 1.2, speed: [2, 6], up: [2, 5], grav: 20, rest: 0.25, life: [0.4, 0.7], size: [1, 2], cols: [P.hot, P.forest, P.deep], shadow: true, split: true }); } },
    { t: T_CATCH, d: 1.1, pass: 'split', tag: 'dust', fn: (g, lt, C) => { const k = plan(C); g.dust({ x: k.x + k.m * (STEP[1] + DIVE * 0.8), y: k.y, lt, n: 10, seed: C.seed + 8, r0: [0.2, 0.8], r1: [1.4, 2.8], life: [0.6, 1.0], size: [2, 4], cols: ['#3a4a3e', '#18241c'], alpha: 0.6, rise: 0.4, split: true }); } },
    // the spin round on the floor: a low arc of skid dust round him
    { t: T_CATCH + 0.05, d: 0.6, pass: 'back', tag: 'dust', fn: (g, lt, C) => g.dust({ x: C.x, y: C.y, lt, n: 8, seed: C.seed + 9, r0: [0.5, 0.9], r1: [1.0, 1.6], life: [0.35, 0.55], size: [2, 3], cols: [P.forest, P.deep], alpha: 0.45, rise: 0.15 }) },
    // the catch: a pale glint on the ball in his hands
    { t: T_CATCH, d: 0.22, pass: 'front', tag: 'light', fn: (g, lt, C) => { const b = C.joint ? C.joint('ball', { x: 0, y: 0, z: 0 }) : { x: C.hx, y: C.hy, z: 1.5 }; g.glint({ x: b.x, y: b.y, z: b.z + 0.3, lt, dur: 0.22, r: 5, col: P.core, glow: P.mid }); } },
    // (the tail: the gouges' middle line, fading)
    { t: T_CUT, d: DUR - T_CUT + 1.6, pass: 'ground', tag: 'ground', fn: (g, lt, C) => { const k = plan(C); g.floorLine({ x0: k.x + k.m * (STEP[1] + 0.4), y0: k.y + 0.1, x1: k.x + k.m * (STEP[1] + DIVE + 0.3), y1: k.y + 0.2, u: 1, col: P.deep, w: 1, alpha: 0.6 * (1 - sat((lt - 0.6) / 1.2)) }); } },
  ],

  // ---------------------------------------------------------------- sound: a whistle, a growl, claws, a thud (no animal voice)
  sounds: {
    'live.fetch.room': (s) => { s.noise(1.6, { type: 'lowpass', f0: 260, gain: 0.04, attack: 0.5 }); s.osc('sine', 46, 46, 1.6, { gain: 0.03, attack: 0.6 }); return 1.6; },
    // the whistle: two notes, up then a long fall (a call)
    'live.fetch.whistle': (s) => { s.osc('sine', 1900, 2500, 0.12, { gain: 0.05 }); s.osc('sine', 2600, 1500, 0.3, { gain: 0.05, at: 0.15, glide: 0.28 }); s.noise(0.4, { type: 'bandpass', f0: 2300, q: 6, gain: 0.01, attack: 0.02 }); return 0.46; },
    'live.fetch.throw': (s) => { s.sweep(400, 1200, 0.16, { gain: 0.05, q: 1.2 }); s.osc('sine', 150, 90, 0.05, { gain: 0.08 }); return 0.18; },
    'live.fetch.bounce': (s) => { s.osc('sine', 130, 75, 0.1, { gain: 0.2 }); s.noise(0.02, { type: 'lowpass', f0: 900, gain: 0.08, attack: 0.001 }); return 0.11; },
    // the growl: detuned low saws through a lowpass, trembling (abstract, not a voice)
    'live.fetch.growl': (s) => { const a = s.osc('sawtooth', 58, 52, 0.75, { gain: 0.06, lp: 260, attack: 0.15 }); s.trem(a, 23, 0.8); const b = s.osc('sawtooth', 61, 55, 0.75, { gain: 0.04, lp: 240, attack: 0.2, detune: 18 }); s.trem(b, 17, 0.6); s.noise(0.7, { type: 'lowpass', f0: 180, gain: 0.04, attack: 0.2 }); return 0.78; },
    'live.fetch.pad': (s) => { s.osc('sine', 90, 55, 0.07, { gain: 0.12 }); s.noise(0.04, { type: 'lowpass', f0: 500, gain: 0.06, attack: 0.003 }); return 0.08; },
    'live.fetch.claw': (s) => { for (let i = 0; i < 3; i++) s.noise(0.06, { type: 'bandpass', f0: 4200 - i * 600, f1: 1600, q: 2, gain: 0.07, attack: 0.002, at: i * 0.04 }); s.osc('sawtooth', 900, 300, 0.12, { gain: 0.012, lp: 2000 }); return 0.22; },
    'live.fetch.pounce': (s) => { s.noise(0.18, { type: 'bandpass', f0: 700, f1: 2600, q: 1, gain: 0.09, attack: 0.02 }); s.osc('sine', 70, 110, 0.1, { gain: 0.08 }); return 0.2; },
    'live.fetch.catch': (s) => { s.osc('sine', 80, 38, 0.4, { gain: 0.34 }); s.noise(0.04, { type: 'lowpass', f0: 2400, gain: 0.26, attack: 0.0005 }); s.osc('sine', 190, 110, 0.05, { gain: 0.16 }); s.crackle(0.15, { rate: 50, f0: 3000, gain: 0.08 }); return 0.42; },
    'live.fetch.skid': (s) => { s.noise(0.35, { type: 'bandpass', f0: 1400, f1: 600, q: 1.4, gain: 0.07, attack: 0.01 }); s.osc('square', 1500, 1200, 0.1, { gain: 0.012, lp: 3000 }); return 0.36; },
    'live.fetch.title': (s) => { s.osc('sine', 73, 37, 0.5, { gain: 0.24 }); s.noise(0.06, { type: 'bandpass', f0: 3200, f1: 1400, q: 2, gain: 0.05, attack: 0.002 }); return 0.5; },
    'live.fetch.cut': (s) => { s.osc('sine', 55, 40, 0.12, { gain: 0.14 }); s.noise(0.03, { type: 'lowpass', f0: 300, gain: 0.08, attack: 0.002 }); return 0.13; },
  },
};

// ---------------------------------------------------------------- the ultimate overlay (Catch): claws and gouges
// The start tears three claws in the air over him; each step skids and scratches; the hit cross-slashes; the catch
// rips three long gouges along the floor with pale lips, a dark jagged ring and pale shards thrown forward.
const it = (t, d, pass, fn, tag) => ({ t, d, pass, fn, tag });
const claws = (t, d, z) => it(t, d, 'front', (g, lt, C, b) => {
  const o = sat(lt / 0.08) * (1 - sat((lt - d * 0.6) / (d * 0.4)));
  for (let i = 0; i < 3; i++) { const dx = (i - 1) * 0.45; g.taper({ x0: b.x + dx - 0.4, y0: b.y, z0: b.z + z + 1.4, x1: b.x + dx + 0.4, y1: b.y, z1: b.z + z - 1.4, w0: 3 * o, w1: 1, col: P.hot, cols: [P.core, P.hot, P.mid] }); }
}, 'energy');
const cross = (t, d) => it(t, d, 'front', (g, lt, C, b) => {
  const o = sat(lt / 0.06) * (1 - sat((lt - d * 0.5) / (d * 0.5)));
  for (const s of [-1, 1]) g.taper({ x0: b.x - 1.1 * s, y0: b.y, z0: b.z + 4.4, x1: b.x + 1.1 * s, y1: b.y, z1: b.z + 1.6, w0: 3 * o, w1: 1, col: P.core, cols: [P.core, P.hot, P.mid] });
}, 'energy');
const rips = (t, d, L) => it(t, d, 'ground', (g, lt, C, b) => {
  const u = sat(lt / 0.14), a = 1 - sat((lt - d * 0.6) / (d * 0.4)), dir = hsh(b.seed, 3) < 0.5 ? -1 : 1;
  for (let i = 0; i < 3; i++) { const dy = (i - 1) * 0.42; g.seam({ x0: b.x - dir * 0.4, y0: b.y + dy, x1: b.x + dir * L * u, y1: b.y + dy + 0.1, z: 0, open: u * (i === 1 ? 1 : 0.8), w: 4, lt, seed: b.seed + i, cols: [P.hot, P.deep, P.ink, P.mid, '#000000'], alpha: a }); }
}, 'ground');
const chips = (t, d, o) => it(t, d, 'split', (g, lt, C, b) => g.parts({ x: b.x, y: b.y, lt, split: true, ...o, seed: b.seed + (o.sd || 0), z: Array.isArray(o.z) ? [o.z[0] + b.z, o.z[1] + b.z] : (o.z ?? 0) + b.z }), 'debris');
function kit(P2) {
  return {
    stage: { dark: 0.42, pool: 44, rim: 0.5, rimCol: P2.mid, floor: 0.25, floorCol: P2.deep },
    trail: { col: P2.deep, tint: 0.6, life: 0.26, alpha: 0.5 },
    fx: [],
    start: () => [claws(0, 0.4, 3.2), chips(0, 0.3, { n: 5, z: [2, 4], shape: 'shard', speed: [1, 3], up: [0.5, 1.5], drag: 3, life: [0.2, 0.35], size: [1, 1], cols: [P2.hot, P2.mid] })],
    step: () => [it(0, 0.4, 'back', (g, lt, C, b) => g.dust({ x: b.x, y: b.y, lt, n: 4, seed: b.seed, r0: [0.1, 0.3], r1: [0.5, 1], life: [0.3, 0.5], size: [2, 3], cols: [P2.deep, '#18241c'], alpha: 0.5, rise: 0.15 }), 'dust'), rips(0, 0.45, 0.8)],
    hit: () => [cross(0, 0.3), chips(0, 0.45, { n: 8, z: [1, 3], shape: 'chip', speed: [2, 5], up: [1, 3], grav: 14, life: [0.3, 0.5], size: [1, 2], cols: [P2.hot, P2.forest, P2.deep] })],
    finish: () => [
      // the catch rips the picture: the three gashes across the screen behind him (no flat finish frame)
      it(0, 0.55, 'back', (g, lt, C, b) => rip(g, g.X(b.x), g.Y(b.y, b.z + 2), (g.W || 480) * 0.8, Math.pow(sat(lt / 0.09), 0.6), sat(lt / 0.05) * (1 - sat((lt - 0.38) / 0.16)), hsh(b.seed, 3) < 0.5 ? -1 : 1, lt, b.seed + 60, 1), 'energy'),
      rips(0, 1.5, 3.4),
      it(0.02, 0.5, 'ground', (g, lt, C, b) => g.wave({ x: b.x, y: b.y, lt, dur: 0.4, r0: 0.4, r1: 3.4, w0: 3, w1: 1, ease: 'out3', kind: 'jagged', jag: 0.35, seed: b.seed + 5, cols: [P2.forest, P2.deep, '#000000'] }), 'waves'),
      chips(0, 0.8, { n: 16, z: [0.1, 1], shape: 'shard', dir: 0, spread: 1.4, speed: [3, 7], up: [1, 4], grav: 16, rest: 0.25, life: [0.4, 0.7], size: [1, 2], cols: [P2.core, P2.hot, P2.forest], core: P2.core, shadow: true }),
      it(0, 1.0, 'split', (g, lt, C, b) => g.dust({ x: b.x, y: b.y, lt, n: 10, seed: b.seed + 6, r0: [0.2, 0.8], r1: [1.4, 2.8], life: [0.6, 1.0], size: [2, 4], cols: ['#3a4a3e', '#18241c'], alpha: 0.55, rise: 0.45, split: true }), 'dust'),
    ],
    dash: () => [it(0, 0.5, 'ground', (g, lt, C, b) => {
      const a = 1 - sat(lt / 0.5), dx = b.x1 - b.x, dy = b.y1 - b.y, L = Math.hypot(dx, dy) || 1, nx = -dy / L, ny = dx / L;
      for (let i = 0; i < 3; i++) { const o = (i - 1) * 0.35; g.floorLine({ x0: b.x + nx * o, y0: b.y + ny * o, x1: b.x1 + nx * o, y1: b.y1 + ny * o, u: 1, col: i === 1 ? P2.hot : P2.forest, w: 1, alpha: a }); }
    }, 'waves')],
  };
}

let done = false;
export function registerLive(anime) {
  if (done) return script;
  done = true;
  registerLiveScript(script, [AWAKEN.cine]);
  try { anime?.live?.addScript?.(script); } catch (e) { anime?.layer?.report?.(e, 'fetch live sfx'); }
  // (no shared flat finish frame: the catch rips the picture instead)
  registerUlt('fetch', kit, { impactFrames: false });
  // Catch is the awakened C (slot a1), not an a3: it joins the overlay's awakened specials
  EXTRA.add('fetch.catch');
  return script;
}
export default script;
