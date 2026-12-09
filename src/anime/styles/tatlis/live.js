// TATLIS's Awakening, "KING OF THE UNDEAD", as a live cinematic with the real player, and his live ultimate overlay.
// Pure data + draw functions, registered by registerLive(anime) from the Style's install() - the page only. Nothing in
// src/anime/live is edited. Presentation only: no body, ball or score is touched.
//
// (q14) The idea: a SLY PREDATOR who walks between the living and the dead. He looks at his prey, sinks into his own
// shadow, phantom-steps twice (each step leaves an ink copy of him), the dead gather round him as dark copies of his
// own body, and he paints one stroke across the court - the dead are pulled into him. Observed (If0a_7-0RPQ
// 04:13-04:39, quality/research/tatlis.md): deep blue, ice cyan and black ink; blue snow motes; translucent dead
// crowding round the player; ink tendrils; a cyan-white blast; skeleton hands from the dark (ADAPTED: no skeleton, no
// face, no creature - the dead are his own silhouette; the hands are torn ink ribbons).
// The six phases (2.8 s, the hold):
//   ESTABLISHMENT 0 - 0.5    pull-out to 0.8 on 'pair:defender' (his prey); he turns his head to it; the light drains
//   ANTICIPATION  0.5 - 1.0  he sinks into a forward prowl, the hips turn to the prey; his shadow spreads as ink and
//                            torn ribbons rise out of it; the snow starts
//   ESCALATION    1.0 - 1.86 two phantom steps (left, right: a snap of the body, an ink copy left behind, a roll of the
//                            camera each way); the world loses its colour; four dark copies of him fade in and circle
//   CLIMAX        1.88       THE STROKE: the strong hand sweeps from high on the weak side to low on the strong side,
//                            the hips whip, the foot plants - a crimson-black brush stroke is laid on the court from
//                            the hand, the copies are pulled into him, one sideways kick; THE GREAT STROKE: the
//                            same sweep laid huge across the whole frame through him (black, a crimson heart, a dry
//                            broken tail) in a fully drained world - held, then it breaks up (no flash, no flat frame)
//   AFTERMATH     1.95 - 2.5 he rises tall, chin up (the king); ink drips down the stroke, an ice ring rolls out
//   RETURN        2.5 - 2.8  camera, light and body home
// Its own: the slowest light drain, the only Style whose camera swings with side kicks (no stomp, no rumble), the
// only one with a crowd of his own copies (shade.js), and a brush stroke as the climax.
import { registerLiveScript } from '../../live/scripts/index.js';
import { registerUlt } from '../../live/ult.js';
import { TAU, sat, lerp, qa, hsh, rampAt } from '../../live/kit.js';
import { AWAKEN } from './config.js';
import { shade, stamp } from './shade.js';

const P = { core: '#E8F4FF', hot: '#BFEFFF', mid: '#7FD8F0', deep: '#1E2A4A', ice: '#7FD8F0', violet: '#9B5CFF', crimson: '#C0182E', wine: '#5A0F24', ink: '#05060C', dark: '#121628', bright: '#7FD8F0' };
const INK = ['#05060C', '#0E1222', '#1E2A4A'];                       // ink: black lit faintly blue
const SNOW = ['#E8F4FF', '#BFEFFF', '#7FD8F0'];
const EDGE = '#4F7FA8';                                             // the cold light on an ink edge
const DUR = AWAKEN.hold;                                             // 2.8
const T_LOOK = 0.45, T_SINK = 0.95, T_S1 = 1.08, T_S2 = 1.44, T_HOME = 1.8, T_STROKE = 1.88, T_TITLE = 2.0;
const GSQ = 0.62;
const REST = [0.2, 0.5, -1.9];
const J = {};
const jt = (C, name, z) => (C.joint ? C.joint(name, J) : { x: C.hx, y: C.hy, z });
const mir = (C) => C.m || 1;

// ---------------------------------------------------------------- his own marks (pure functions of lt and a seed)
// a torn ink ribbon rooted on the floor: tapering, swaying, with gaps that grow toward the tip and flicker
function tendril(g, bx, by, lt, i, h, w, cols, a, seed, edge = EDGE) {
  if (!(h > 0.2) || !(a > 0.02)) return;
  const N = Math.max(6, Math.round(h * 5)), seg = Math.ceil((g.HZ * g.PPF * h) / N) + 1;
  for (let k = 0; k < N; k++) {
    const s = k / N, z = s * h;
    if (hsh(seed, k, Math.floor(lt * 9)) < 0.06 + 0.45 * s * s) continue;
    const x = bx + Math.sin(s * 4.2 + lt * 2.1 + i * 1.7) * 0.55 * s + Math.sin(s * 9 + lt * 3.3 + i) * 0.14 * s;
    const wd = Math.max(1, Math.round(w * Math.pow(1 - s, 0.8))), px = Math.round(g.X(x)) - (wd >> 1), py = Math.round(g.Y(by, z)) - seg + 1;
    g.c.globalAlpha = qa(a); g.c.fillStyle = rampAt(cols, s); g.c.fillRect(px, py, wd, seg);
    if (edge) { g.c.fillStyle = edge; g.c.fillRect(px - 1, py, 1, seg); }                       // lit from one side
  }
  g.c.globalAlpha = 1;
}
// the brush stroke on the floor: seven bristles along an arc (cx, cy, R) from angle a0 to a1, drawn to `head` (0..1),
// dry at the tail, drips running toward the camera
function brush(g, cx, cy, R, a0, a1, head, lt, a, seed, front) {
  if (!(a > 0.02)) return;
  for (let k = -4; k <= 4; k++) {
    const Rk = R + k * 0.1, st = hsh(seed, k + 9, 1) * 0.08, en = 1 - hsh(seed, k + 9, 2) * 0.16, top = Math.min(en, head);
    const ak = Math.abs(k), col = ak <= 1 ? P.crimson : ak === 2 ? '#8E1426' : ak === 3 ? P.wine : P.ink, sz = ak <= 1 ? 2 : 1;
    g.c.fillStyle = col; g.c.globalAlpha = qa(a * (ak === 4 ? 0.8 : 1));
    for (let s = st; s <= top; s += 1 / 70) {
      if (s > 0.62 && hsh(seed, k + 20, Math.round(s * 70)) < (s - 0.62) * 2.2) continue;     // the dry tail
      const ang = lerp(a0, a1, s), x = cx + Math.cos(ang) * Rk, y = cy + Math.sin(ang) * Rk * GSQ;
      if (front != null && (y > cy - 0.05) !== front) continue;
      g.c.fillRect(Math.round(g.X(x)), Math.round(g.Y(y, 0)), sz, sz);
    }
  }
  for (let j = 0; j < 9; j++) {                                      // the drips
    const s = 0.08 + hsh(seed, j, 7) * 0.8; if (s > head) continue;
    const ang = lerp(a0, a1, s), x = cx + Math.cos(ang) * R, y = cy + Math.sin(ang) * R * GSQ;
    if (front != null && (y > cy - 0.05) !== front) continue;
    const L = (0.25 + hsh(seed, j, 8) * 0.7) * sat((lt - 0.1 - hsh(seed, j, 9) * 0.3) / 0.8);
    if (L > 0.05) g.lineW(x, y, 0, x, y + L, 0, hsh(seed, j, 10) < 0.6 ? P.crimson : P.wine, 1, a);
  }
  g.c.globalAlpha = 1;
}
// ink blots: a dithered pool and small satellite drops round it
function blots(g, x, y, r, a, seed, n = 6) {
  g.pool({ x, y, r, col: P.ink, alpha: a, dither: a < 0.9 });
  for (let i = 0; i < n; i++) {
    const ang = hsh(seed, i, 1) * TAU, d = r * (1.05 + hsh(seed, i, 2) * 0.7), rr = r * (0.12 + hsh(seed, i, 3) * 0.2);
    g.pool({ x: x + Math.cos(ang) * d, y: y + Math.sin(ang) * d * GSQ, r: rr, col: P.ink, alpha: a });
  }
}

// the stroke's arc: in front of him, from his weak side across to his strong side (the hand's sweep)
const STROKE = (C) => { const m = mir(C) * (C.s || 1); return { cx: C.x, cy: C.y + 0.45, R: 3.1, a0: m > 0 ? Math.PI * 1.04 : -0.04, a1: m > 0 ? -0.04 : Math.PI * 1.04 }; };

// THE GREAT STROKE (the climax picture, 1.88): the sweep of his hand made huge - one calligraphic brush stroke laid
// across the whole frame, from high on his weak side down through him to low on his strong side, in the drained
// world: a black body with a crimson heart, ragged bristle edges, a full loaded head that thins to a dry, broken tail,
// drawn in 0.07 s, held, then it breaks up into dry gaps and is gone. Behind him (his own body stays whole).
function greatStroke(g, C, lt) {
  const head = 1 - Math.pow(1 - sat(lt / 0.07), 3), fade = sat((lt - 0.34) / 0.36);
  if (fade >= 1) return;
  const c = g.c, m = mir(C) * (C.s || 1), hx = g.X(C.hx), hy = g.Y(C.hy, 3.2), W = g.W, H = g.H;
  const ax = hx - m * W * 0.62, ay = hy - H * 0.42, bx = hx + m * W * 0.62, by = hy + H * 0.36;
  const L = Math.hypot(bx - ax, by - ay), ux = (bx - ax) / L, uy = (by - ay) / L, nx = -uy, ny = ux, STEP = 2;
  const n = Math.floor((L * head) / STEP);
  for (let i = 0; i <= n; i++) {
    const t = (i * STEP) / L, bow = Math.sin(t * Math.PI) * H * 0.05 * m;            // a slight belly in the stroke
    const w = 8 + 40 * Math.pow(Math.sin(Math.min(1, t * 1.15) * Math.PI * 0.5 + 0.35), 2) * (1 - 0.7 * t);
    const cx = ax + ux * i * STEP + nx * bow, cy = ay + uy * i * STEP + ny * bow;
    for (let k = -w / 2; k <= w / 2; k += STEP) {
      // bristles: each row of the stroke is one bristle; its dry gaps run ALONG the stroke (streaks, not noise)
      const row = Math.round(k / STEP), e = Math.abs(k) / (w / 2), h1 = hsh(C.seed + 61, row + 40, Math.floor(i / 7)), h2 = hsh(C.seed + 63, row + 40, 1);
      if (t > 0.5 && h1 < (t - 0.5) * 1.9 * (0.35 + e)) continue;                        // the dry tail
      if (e > 0.72 && h2 < 0.45 && h1 < 0.6) continue;                                      // ragged bristle edges
      if (fade > 0 && hsh(C.seed + 62, i, Math.round(k)) < fade) continue;                  // breaking up
      c.fillStyle = e < 0.22 ? P.crimson : e < 0.4 ? '#8E1426' : e > 0.86 ? P.wine : P.ink;
      c.fillRect(Math.round(cx + nx * k), Math.round(cy + ny * k), STEP, STEP);
    }
  }
}

const script = {
  id: 'tatlis', name: AWAKEN.cine, dur: DUR, tail: 1.8, pal: P,
  title: { t: T_TITLE, d: 0.72, text: AWAKEN.name, scale: 2, y: 0.8, pal: [P.core, P.ice], bar: P.crimson },

  // ---------------------------------------------------------------- the body: a prowl, two phantom steps, one stroke
  body: {
    face: [[0, 0], [T_LOOK, 0.22, 'io'], [2.5, 0.22], [2.78, 0, 'io']],
    turn: [[0, 0], [0.32, 0.38, 'io'], [0.9, 0.12], [T_S1, -0.25, 'snap'], [T_S2, 0.28, 'snap'], [T_HOME, -0.3, 'snap'], [T_STROKE, 0.12, 'snap'], [2.4, 0, 'out3']],
    crouch: [[0, 0.1], [0.5, 0.15], [T_SINK, 0.62, 'io'], [1.04, 0.7], [T_S1, 0.42, 'snap'], [1.36, 0.62, 'io'], [T_S2, 0.42, 'snap'], [1.72, 0.66, 'io'], [T_STROKE - 0.02, 0.78], [T_STROKE + 0.04, 0.55, 'snap'], [2.15, 0.35, 'out3'], [2.5, 0.02, 'io'], [DUR, 0.05]],
    wide: [[0, 0.1], [T_SINK, 0.38, 'io'], [T_STROKE, 0.5, 'snap'], [2.5, 0.3], [DUR, 0.1]],
    lf: [[0, 0], [T_SINK, 0.42, 'io'], [1.8, 0.48], [T_STROKE, 0.62, 'snap'], [2.15, 0.2, 'out3'], [2.5, -0.06, 'io'], [DUR, 0]],
    lr: [[0, 0], [1.0, 0], [T_S1, -0.24, 'snap'], [1.38, 0, 'io'], [T_S2, 0.24, 'snap'], [1.74, 0, 'io'], [T_STROKE, 0.22, 'snap'], [2.3, 0, 'out3']],
    // the phantom steps: the body is gone to one side and the other in one frame (an ink copy stays where he stood)
    slide: [[0, [0, 0]], [T_S1 - 0.04, [0, 0]], [T_S1, [-1.5, 0.4], 'snap'], [T_S2 - 0.04, [-1.5, 0.4]], [T_S2, [1.45, -0.3], 'snap'], [T_HOME - 0.04, [1.45, -0.3]], [T_HOME, [0, 0.15], 'snap'], [2.4, [0, 0], 'io'], [DUR, [0, 0]]],
    // the hips lead every move (the shoulders follow 0.07 s later), whip through the stroke
    hip: [[0, 0], [0.5, 0.22, 'io'], [1.0, 0.28], [T_S1, -0.3, 'snap'], [T_S2, 0.34, 'snap'], [1.82, -0.46, 'io'], [T_STROKE + 0.04, 0.48, 'snap'], [2.45, 0, 'out3']], hipFollow: 0.85,
    nod: [[0, 0], [0.5, 0.15], [T_SINK, 0.55, 'io'], [1.82, 0.62], [T_STROKE + 0.02, 0.3, 'snap'], [2.25, -0.26, 'out3'], [2.55, -0.12], [DUR, 0]],
    jit: [[0, 0], [1.1, 0], [1.6, 0.012], [1.85, 0.02], [1.9, 0], [DUR, 0]],
    // the strong hand: loose and low in the prowl, trailing on the steps, up high across his body, then THE SWEEP
    hS: [[0, REST], [T_SINK, [0.55, 0.45, -1.35], 'io'], [T_S1, [0.2, 0.9, -1.2], 'snap'], [T_S2, [0.25, 0.2, -1.0], 'snap'], [1.82, [0.35, -0.45, 0.95], 'io'], [T_STROKE + 0.04, [0.95, 1.45, -0.95], 'snap'], [2.15, [0.85, 1.35, -1.05]], [2.5, [0.4, 0.7, -1.6], 'out3'], [DUR, REST]],
    hW: [[0, REST], [T_SINK, [0.5, 0.5, -1.4], 'io'], [T_S1, [0.1, 0.4, -1.1], 'snap'], [T_S2, [0.25, 0.9, -1.2], 'snap'], [1.82, [0.2, 0.65, -1.6], 'io'], [T_STROKE + 0.04, [-0.15, 0.75, -1.15], 'snap'], [2.5, [0.1, 0.55, -1.75], 'out3'], [DUR, REST]],
    pS: [[0, 1]], pW: [[0, 1]],
    // the stroke foot: lifted on the wind-up, planted forward with the sweep
    fS: [[0, [0.05, 0.5, 0]], [1.7, [0.05, 0.5, 0]], [1.82, [0.0, 0.55, 0.32], 'io'], [T_STROKE + 0.03, [0.6, 0.62, 0], 'snap'], [2.45, [0.1, 0.52, 0], 'io'], [DUR, [0.05, 0.5, 0]]],
    fSon: [[0, 0], [0.3, 1], [2.5, 1], [DUR, 0]],
    ballOn: [[0, 0]],
  },

  // ---------------------------------------------------------------- the camera: it stalks with him
  lens: {
    follow: 0.62,
    z: [[0, 1], [T_LOOK, 0.8, 'crit'], [0.6, 0.82], [1.0, 1.36, 'io'], [T_S1, 1.46, 'snap'], [1.4, 1.5], [T_S2, 1.6, 'snap'], [1.78, 1.64], [T_STROKE, 1.92, 'snap'], [2.1, 1.62, 'crit'], [2.45, 1.34, 'io'], [2.74, 1, 'io']],
    target: [[0, 'hero'], [T_LOOK, 'pair:defender', 'crit'], [0.62, 'pair:defender'], [1.0, 'hero', 'io'], [2.74, 'hero']],
    roll: [[0, 0], [0.6, 0], [1.0, -1.3, 'io'], [T_S1, 1.8, 'snap'], [T_S2, -2.1, 'snap'], [1.78, -0.7], [T_STROKE, 2.6, 'snap'], [2.4, 0.4, 'out3'], [2.74, 0, 'io']],
    oy: [[0, 0], [1.0, 0.04], [2.45, 0.04], [2.74, 0]],
    fz: [[0, 2.8], [1.0, 2.4], [2.2, 3.2], [DUR, 3.0]],
  },
  kick: [{ t: T_S1, amp: 2.6, dir: 'side', f: 11 }, { t: T_S2, amp: 2.6, dir: Math.PI, f: 11 }, { t: T_STROKE, amp: 6, dir: 'side', f: 8, damp: 0.5, roll: 1.3 }],
  shake: [{ t: T_STROKE + 0.02, amp: 0.9, f: 5.5, d: 4.5 }],

  // ---------------------------------------------------------------- light: the slowest, darkest drain of the three
  stage: {
    col: '#03050c',
    dark: [[0, 0], [T_LOOK, 0.32, 'out'], [0.7, 0.55], [1.0, 0.86, 'io'], [1.86, 0.9], [T_STROKE, 0.68, 'hold'], [2.1, 0.86], [2.5, 0.7], [2.74, 0, 'io']],
    pool: [[0, 60], [0.7, 46], [1.0, 26, 'io'], [1.86, 24], [T_STROKE, 44, 'hold'], [2.4, 40], [2.74, 80]],
    // the world drains through the escalation and goes fully colourless under the great stroke (only the crimson
    // of the stroke and he keep colour), then the colour seeps back
    mono: [[0, 0], [T_SINK, 0], [1.1, 0.72, 'io'], [1.86, 0.72], [T_STROKE, 1, 'snap'], [2.2, 1], [2.55, 0, 'io'], [DUR, 0]],
    bars: [[0, 0], [0.3, 0.12, 'out3'], [2.5, 0.12], [2.74, 0, 'io']],
    rimCol: P.violet, rim: [[0, 0], [0.9, 0.5], [1.86, 0.9], [T_STROKE, 1, 'snap'], [2.5, 0.6], [2.74, 0]],
    floorCol: '#2F7FB0', floor: [[0, 0], [0.6, 0.2], [1.0, 0.5], [1.86, 0.5], [T_STROKE, 0.7, 'snap'], [2.5, 0.3], [DUR, 0]],
    floorR: [[0, 3], [1.0, 5.5], [1.86, 6.5], [T_STROKE, 8, 'snap'], [DUR, 5]],
    vignCol: '#020309', vign: [[0, 0], [0.7, 0.6], [2.5, 0.7], [2.74, 0]],
  },
  // the aura: ink smoke off his outline, slow and wide (not a flame)
  aura: {
    k: [[0, 0], [0.9, 0.35, 'io'], [1.86, 0.7], [T_STROKE, 1.25, 'snap'], [2.4, 0.75], [2.76, 0, 'io']],
    h: 13, amp: 2.4, speed: 0.7, side: 3, w: 2, alpha: 0.85, cols: ['#3A4470', '#1E2A4A', '#0E1222', '#05060C'],
  },
  // (no flash, no flat frame, no radial lines: the climax is THE GREAT STROKE - one calligraphic brush stroke of ink
  // and crimson laid across the whole frame through him, in a drained world; see greatStroke())
  lines: [],

  plants: [{ t: T_S1 + 0.02, foot: 'W' }, { t: T_S2 + 0.02, foot: 'S' }],
  plant: {
    sfx: 'live.tatlis.pad', v: 0.6,
    fx: [{ d: 0.9, pass: 'back', tag: 'ground', fn: (g, lt, C, it) => blots(g, it.x, it.y, 0.45 + 0.2 * sat(lt / 0.15), 0.75 * (1 - sat((lt - 0.4) / 0.5)), C.seed + 70 + it.plant.i, 5) }],
  },
  cues: [
    { t: 0.0, sfx: 'live.tatlis.hush', v: 0.9 },
    { t: T_SINK, sfx: 'live.tatlis.crowd', v: 0.8 },
    { t: T_S1, ghost: { col: P.ink, tint: 0.88, life: 0.75, alpha: 0.8, hold: 0.12 }, at: T_S1 - 0.05 }, { t: T_S1, sfx: 'live.tatlis.step', v: 0.9 },
    { t: T_S2, ghost: { col: P.ink, tint: 0.88, life: 0.75, alpha: 0.8, hold: 0.12 }, at: T_S2 - 0.05 }, { t: T_S2, sfx: 'live.tatlis.step', v: 0.9, pitch: 0.84 },
    { t: T_HOME, ghost: { col: P.ink, tint: 0.88, life: 0.5, alpha: 0.7, hold: 0.06 }, at: T_HOME - 0.05 },
    { t: T_STROKE - 0.02, sfx: 'live.tatlis.stroke', v: 1 },
    { t: T_TITLE, sfx: 'live.tatlis.toll', v: 0.9 },
  ],

  // ---------------------------------------------------------------- effects
  fx: [
    // -- THE GREAT STROKE (1.88): the calligraphic stroke across the whole frame, behind him
    { t: T_STROKE, d: 0.72, pass: 'back', tag: 'energy', fn: (g, lt, C) => greatStroke(g, C, lt) },
    // -- his shadow spreads into an ink pool (with satellite drops), and stays a while after
    { t: 0.5, d: DUR - 0.5 + 1.6, pass: 'back', tag: 'ground', fn: (g, lt, C) => { const T = 0.5 + lt; blots(g, C.x, C.y, 0.6 + 2.0 * sat(lt / 0.55), 0.7 * (1 - sat((T - 2.6) / 1.6)), C.seed + 1, 7); } },
    // -- torn ink ribbons rise out of the pool (behind and in front of him), sway, and sink again
    { t: 0.6, d: DUR - 0.6 + 0.8, pass: 'split', tag: 'energy', fn: (g, lt, C) => {
      const T = 0.6 + lt, grow = sat(lt / 0.5) * (T < T_STROKE ? 1 : 1 + 0.5 * sat((T - T_STROKE) / 0.1)) * (1 - sat((T - 2.4) / 0.9));
      for (let i = 0; i < 5; i++) {
        const ang = 0.5 + i * (TAU / 5) + hsh(C.seed, i, 4) * 0.5, R = 1.5 + hsh(C.seed, i, 5) * 0.9, bx = C.x + Math.cos(ang) * R, by = C.y + Math.sin(ang) * R * GSQ;
        if ((g.pass === 'back') !== (by < C.y)) continue;
        tendril(g, bx, by, lt, i, (2.8 + hsh(C.seed, i, 6) * 2.8) * grow, 4, INK, 0.95, C.seed + 10 + i);
      }
    } },
    // -- the snow: ice motes falling slowly through the dark round him
    { t: 0.75, d: DUR - 0.75 + 0.6, pass: 'split', tag: 'sparks', fn: (g, lt, C) => g.parts({ x: C.x, y: C.y, z: [5.5, 9], lt, n: 22, seed: C.seed + 3, loop: 1.3, until: DUR - 0.9, life: [1.1, 1.5], radial: false, r: [0.4, 4.6], up: [-4.2, -2.4], speed: [0.1, 0.4], turb: 0.25, shape: 'px', size: [1, 1], cols: SNOW, alpha: 0.85, split: true }) },
    // -- the dead: four dark copies of HIS OWN body fade in round him, circle, and are pulled into him at the stroke
    { t: T_SINK, d: T_STROKE + 0.06 - T_SINK, pass: 'split', tag: 'aura', fn: (g, lt, C) => {
      const T = T_SINK + lt, sh = shade(C, '#1A2238', '#6A9CC0'); if (!sh) return;
      const k = sat((T - 1.76) / 0.12), pull = k * k * k, a = 0.62 * sat(lt / 0.4) * (1 - sat((T - 1.84) / 0.06));
      for (let i = 0; i < 4; i++) {
        const ang = 0.75 + i * (TAU / 4) + lt * 0.22, R = (5.6 + 1.0 * hsh(C.seed, i, 7)) * (1 - pull);
        const dx = Math.cos(ang) * R, dy = Math.sin(ang) * R * GSQ;
        if ((g.pass === 'back') !== (dy < 0)) continue;
        const fl = 0.85 + 0.15 * hsh(C.seed, i, Math.floor(T * 14));
        stamp(g.c, sh, dx * g.PPF, dy * g.PPF, qa(a * fl), { flip: i % 2 === 1, sx: 0.84, sy: 0.84 + 0.1 * hsh(C.seed, i, 8) });
        if (k > 0 && k < 1) g.lineW(C.hx + dx, C.hy + dy, 2.6, C.hx + dx * 0.3, C.hy + dy * 0.3, 2.6, P.ice, 1, 0.8);
      }
    } },
    // -- (escalation) cold breath at each phantom step: a small ice jag where he lands
    ...[T_S1, T_S2].map((t, i) => ({ t, d: 0.3, pass: 'split', tag: 'waves', fn: (g, lt, C) => g.wave({ x: C.hx, y: C.hy, lt, dur: 0.28, r0: 0.3, r1: 2.4, w0: 1, cols: [P.core, P.ice, P.deep], kind: 'jagged', jag: 0.2, seed: C.seed + 30 + i, split: true }) })),

    // -- THE STROKE (1.88): crimson and ink laid on the court from the sweeping hand
    { t: T_STROKE - 0.02, d: DUR - T_STROKE + 1.8, pass: 'split', tag: 'ground', fn: (g, lt, C) => {
      const S = STROKE(C), T = T_STROKE - 0.02 + lt, head = sat(lt / 0.12), a = 1 - sat((T - 3.2) / 1.2);
      brush(g, S.cx, S.cy, S.R, S.a0, S.a1, head, lt, a, C.seed + 40, g.pass === 'front');
    } },
    // the hand trails ice: a few streaks off the real strong hand through the sweep
    { t: 1.8, d: 0.4, pass: 'front', tag: 'sparks', fn: (g, lt, C) => { const h = jt(C, 'handS', 3.2); g.parts({ x: h.x, y: h.y, z: [h.z - 0.2, h.z + 0.2], lt, n: 12, seed: C.seed + 5, stagger: 0.12, shape: 'streak', speed: [3, 8], up: [-2, 2], drag: 3, life: [0.15, 0.3], len: 0.05, cols: [P.core, P.ice, P.deep], core: P.core }); } },
    // the ink thrown off the stroke: dark smoke low along it, and black drops
    { t: T_STROKE, d: 1.4, pass: 'back', tag: 'dust', fn: (g, lt, C) => g.dust({ x: C.x, y: C.y - 0.4, lt, n: 10, seed: C.seed + 6, r0: [1.2, 2], r1: [2.6, 4.2], life: [0.7, 1.2], size: [2, 4], cols: INK, alpha: 0.6, rise: 1.6 }) },
    { t: T_STROKE, d: 0.9, pass: 'split', tag: 'debris', fn: (g, lt, C) => g.parts({ x: C.x, y: C.y + 0.4, lt, n: 16, seed: C.seed + 7, z: [0.4, 1.6], r: [0.8, 2.4], radial: true, speed: [3, 8], up: [3, 7], grav: 26, rest: 0.1, life: [0.5, 0.8], shape: 'px', size: [1, 2], cols: [P.ink, P.wine, P.crimson], colMode: 'random', shadow: true, split: true }) },
    // the ice ring the blast leaves (observed cyan-white energy across the screen)
    { t: T_STROKE + 0.04, d: 0.55, pass: 'split', tag: 'waves', fn: (g, lt, C) => g.wave({ x: C.x, y: C.y, lt, dur: 0.52, r0: 0.6, r1: 9.5, w0: 2, w1: 1, ease: 'out3', cols: [P.core, P.ice, P.deep], kind: 'jagged', jag: 0.08, seed: C.seed + 8, split: true, glow: P.ice, glowA: 0.22 }) },
    { t: T_STROKE, d: 0.22, pass: 'front', tag: 'light', fn: (g, lt, C) => { const h = jt(C, 'handS', 2.6), k = 1 - sat(lt / 0.22); g.glow(h.x, h.y, h.z, 24 * k + 4, P.ice, 0.7 * k, 1); } },
    // -- after: a dashed ice ring under him, turning slowly, gone with the tail
    { t: 2.05, d: DUR - 2.05 + 1.6, pass: 'ground', tag: 'ground', fn: (g, lt, C) => g.ring({ x: C.x, y: C.y, r: 1.15, w: 1, col: P.ice, alpha: 0.6 * sat(lt / 0.2) * (1 - sat((lt - 1.0) / 1.2)), kind: 'dash', n: 9, frac: 0.35, rot: -lt * 0.5 }) },
  ],
  sounds: {
    // breath and hollow cold: whispers (narrow noise), slow detuned saws that beat, a wet brush, never a bell
    'live.tatlis.hush': (s) => { s.noise(1.8, { type: 'bandpass', f0: 1900, f1: 650, q: 7, gain: 0.07, attack: 0.7 }); s.osc('sawtooth', 55, 52, 1.8, { gain: 0.04, lp: 210, attack: 0.5 }); s.osc('sawtooth', 55.9, 52.6, 1.8, { gain: 0.04, lp: 210, attack: 0.5 }); return 1.8; },
    'live.tatlis.crowd': (s) => { const a = s.osc('triangle', 196, 185, 1.0, { gain: 0.03, attack: 0.4 }); s.trem(a, 5.5, 0.8); s.osc('triangle', 207.6, 196, 1.0, { gain: 0.025, attack: 0.45 }); s.osc('sine', 2350, 2400, 0.9, { gain: 0.006, attack: 0.5 }); s.noise(0.9, { type: 'bandpass', f0: 900, f1: 2600, q: 6, gain: 0.03, attack: 0.5 }); return 1.0; },
    'live.tatlis.step': (s) => { s.noise(0.16, { type: 'bandpass', f0: 420, f1: 2600, q: 3, gain: 0.12, attack: 0.13 }); s.osc('sine', 62, 44, 0.16, { gain: 0.24, at: 0.13 }); return 0.32; },
    'live.tatlis.pad': (s) => { s.noise(0.08, { type: 'lowpass', f0: 500, gain: 0.08, attack: 0.004 }); s.osc('sine', 70, 50, 0.1, { gain: 0.1 }); return 0.12; },
    'live.tatlis.stroke': (s) => { s.noise(0.3, { type: 'bandpass', f0: 2800, f1: 420, q: 1.6, gain: 0.2, attack: 0.02 }); s.noise(0.22, { type: 'lowpass', f0: 380, gain: 0.14, attack: 0.01 }); s.osc('sine', 118, 38, 0.45, { gain: 0.34, at: 0.03 }); return 0.5; },
    'live.tatlis.toll': (s) => { s.osc('sine', 49, 47, 0.9, { gain: 0.2, attack: 0.01 }); s.osc('triangle', 73.5, 70, 0.8, { gain: 0.06 }); s.noise(0.7, { type: 'bandpass', f0: 1200, f1: 400, q: 5, gain: 0.04, attack: 0.05 }); return 0.9; },
  },
};

// ---------------------------------------------------------------- the ultimate (Deadly Distance / Scream): ink
// He leaves ink copies where he runs, an ink pool and torn ribbons ride with him; a hit splashes ink and flicks a
// short crimson stroke; the finish PAINTS: a crimson brush stroke laid through the spot, black blots splattered round
// it, three ribbons torn up out of the floor, drips, ice motes. No ring-and-shards, no glint.
const it = (t, d, pass, fn, tag) => ({ t, d, pass, fn, tag });
function kit(P2) {
  const strokeAt = (b, R, sd) => { const flip = hsh(b.seed, sd, 1) < 0.5; return { cx: b.x, cy: b.y + 0.3, R, a0: flip ? Math.PI * 1.04 : -0.04, a1: flip ? -0.04 : Math.PI * 1.04 }; };
  return {
    stage: { dark: 0.6, pool: 34, rim: 0.8, rimCol: P2.violet, floor: 0.22, floorCol: '#2F7FB0' },
    trail: { col: P2.ink, tint: 0.9, life: 0.45, alpha: 0.6, step: 1.8 },
    fx: [
      { t: 0, pass: 'ground', tag: 'ground', fn: (g, lt, C) => { if (C.env > 0.03) g.pool({ x: C.hx, y: C.hy, r: 1.5, col: P2.ink, alpha: 0.55 * C.env, dither: true }); } },
      { t: 0, pass: 'split', tag: 'energy', fn: (g, lt, C) => {
        if (C.env < 0.03) return;
        for (let i = 0; i < 3; i++) { const ang = i * 2.1 + 0.6, bx = C.hx + Math.cos(ang) * 1.1, by = C.hy + Math.sin(ang) * 1.1 * GSQ; if ((g.pass === 'back') !== (by < C.hy)) continue; tendril(g, bx, by, lt, i, (1.6 + 0.6 * Math.sin(lt * 1.3 + i)) * C.env, 2, INK, 0.9 * C.env, C.seed + 20 + i); }
      } },
    ],
    start: () => [
      it(0, 1.2, 'ground', (g, lt, C, b) => blots(g, b.x, b.y, 0.5 + 1.6 * sat(lt / 0.3), 0.75 * (1 - sat((lt - 0.7) / 0.5)), b.seed, 6), 'ground'),
      it(0, 0.42, 'ground', (g, lt, C, b) => g.wave({ x: b.x, y: b.y, lt, dur: 0.4, r0: 4.2, r1: 0.5, ease: 'in3', w0: 1, w1: 2, cols: [P2.deep, P2.ice, P2.core], kind: 'jagged', jag: 0.18, seed: b.seed }), 'waves'),
      it(0, 0.9, 'split', (g, lt, C, b) => g.dust({ x: b.x, y: b.y, lt, n: 9, seed: b.seed + 1, r0: 0.4, r1: 2.6, life: [0.6, 0.9], size: [2, 4], cols: INK, alpha: 0.6, split: true }), 'dust'),
    ],
    step: () => [it(0, 0.6, 'ground', (g, lt, C, b) => blots(g, b.x, b.y, 0.35, 0.6 * (1 - sat((lt - 0.2) / 0.4)), b.seed, 3), 'ground')],
    hit: () => [
      it(0, 0.9, 'ground', (g, lt, C, b) => blots(g, b.x, b.y, 0.6, 0.7 * (1 - sat((lt - 0.4) / 0.5)), b.seed, 5), 'ground'),
      it(0, 1.0, 'split', (g, lt, C, b) => { const S = strokeAt(b, 1.4, 2); brush(g, S.cx, S.cy, S.R, S.a0, lerp(S.a0, S.a1, 0.55), sat(lt / 0.08), lt, 1 - sat((lt - 0.6) / 0.4), b.seed + 3, g.pass === 'front'); }, 'ground'),
      it(0, 0.4, 'split', (g, lt, C, b) => g.parts({ x: b.x, y: b.y, z: [b.z + 1, b.z + 3], lt, n: 10, seed: b.seed + 4, shape: 'px', speed: [3, 7], up: [1, 5], grav: 22, life: [0.25, 0.4], size: [1, 2], cols: [P2.ink, P2.wine, P2.crimson], colMode: 'random', split: true }), 'debris'),
    ],
    finish: () => [
      it(0, 2.6, 'split', (g, lt, C, b) => { const S = strokeAt(b, 2.6, 5); brush(g, S.cx, S.cy, S.R, S.a0, S.a1, sat(lt / 0.14), lt, 1 - sat((lt - 1.8) / 0.8), b.seed + 6, g.pass === 'front'); }, 'ground'),
      it(0, 2.2, 'ground', (g, lt, C, b) => { for (let i = 0; i < 5; i++) { const ang = hsh(b.seed, i, 11) * TAU, d = 1.2 + hsh(b.seed, i, 12) * 2.4; blots(g, b.x + Math.cos(ang) * d, b.y + Math.sin(ang) * d * GSQ, (0.25 + hsh(b.seed, i, 13) * 0.4) * sat(lt / 0.1), 0.8 * (1 - sat((lt - 1.4) / 0.8)), b.seed + 30 + i, 4); } }, 'ground'),
      it(0, 1.6, 'split', (g, lt, C, b) => { for (let i = 0; i < 3; i++) { const ang = 1 + i * 2.1, bx = b.x + Math.cos(ang) * 1.6, by = b.y + Math.sin(ang) * 1.6 * GSQ; if ((g.pass === 'back') !== (by < b.y)) continue; tendril(g, bx, by, lt, i, 5.5 * sat(lt / 0.18) * (1 - sat((lt - 0.8) / 0.8)), 3, INK, 0.95, b.seed + 40 + i); } }, 'energy'),
      it(0, 1.4, 'split', (g, lt, C, b) => g.parts({ x: b.x, y: b.y, z: [5, 8], lt, n: 18, seed: b.seed + 7, radial: false, r: [0.4, 3.4], up: [-4, -2.4], speed: [0.1, 0.4], turb: 0.2, life: [0.9, 1.3], stagger: 0.3, shape: 'px', size: [1, 1], cols: SNOW, split: true }), 'sparks'),
      it(0, 1.2, 'split', (g, lt, C, b) => g.dust({ x: b.x, y: b.y, lt, n: 12, seed: b.seed + 8, r0: 0.6, r1: 4, life: [0.7, 1.1], size: [3, 5], cols: INK, alpha: 0.7, rise: 1.4, split: true }), 'dust'),
    ],
    dash: () => [it(0, 0.5, 'ground', (g, lt, C, b) => g.floorLine({ x0: b.x, y0: b.y, x1: b.x1, y1: b.y1, u: 1, col: P2.violet, w: 1, dash: 0.45, alpha: 1 - sat(lt / 0.5) }), 'waves')],
  };
}

let done = false;
export function registerLive(anime) {
  if (done) return script;
  done = true;
  registerLiveScript(script, [AWAKEN.cine]);
  try { anime?.live?.addScript?.(script); } catch (e) { anime?.layer?.report?.(e, 'tatlis live sfx'); }
  registerUlt('tatlis', kit, { impactFrames: false });
  return script;
}
export default script;
