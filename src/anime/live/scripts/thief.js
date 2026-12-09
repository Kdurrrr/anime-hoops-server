// live/scripts/thief.js - THIEF's Awakening, "Usurpation", with the real player.
// The idea: everything is pulled INWARD and taken. He reaches a hand out across the court, and the light itself drains
// toward it: streaks from far out, thin violet threads from every opponent's place on the floor to his open hand, the
// court going darker, the sound thinning, the pool of light shrinking to nothing. A held beat in near-black: his rim
// outline and one small crimson point in his fist. Then he closes the fist and pulls it to his chest: an implosion, a
// jagged release, black shards edged in crimson, and an aura that is black-violet with a thin crimson core.
// NOTHING IS TAKEN HERE. The threads are light only; no player, ball or score is touched or drawn on.
// Reference (docs/research/cine-vfx-breakdown.md s.8, observed): court blacked out with the avatar alone, thin
// forked lines wrapping the head, a ring arc, only two effect colours, short with hard cuts at both ends.
// Adapted: the reach, the drain, the near-black hold and the implosion are ours; the colours are violet and crimson.
// (q14) The six phases (3.3 s = awakening.hold):
//   ESTABLISHMENT 0 - 0.55   wide on him and his man ('pair:defender', z 0.8): the court still lit, the others there
//   ANTICIPATION  0.55 - 1.0 a step in (the weak foot planted) and the reach, from the real hand
//   ESCALATION    1.0 - 2.2  the drain: threads from every opponent's place to his open hand, the light going out;
//                            near-black, one crimson point in his fist; the other hand comes over (hand over hand)
//   CLIMAX        2.2 - 2.35 THE TAKING: both hands yank in, the hips counter, a step back (planted); a dark pool blooms
//                            under each opponent, edged in crimson (their light is gone), the threads come back as crimson
//                            VEINS along the floor running from them into his feet, and his aura erupts. No flat
//                            silhouette frame.
//   AFTERMATH     2.35 - 3.0 the title; the veins hold and cool; the camera opens on him and his man
//   RETURN        3.0 - 3.3  home
import { TAU, ev, sat, lerp, hsh, win } from '../kit.js';
import { stagePt, nearest } from './util.js';
import { line } from '../../fx/raster.js';

const P = { core: '#f4e6ff', hot: '#c08cff', mid: '#8a3ff0', deep: '#3d1480', dark: '#0f0620', ink: '#030108', bright: '#c08cff' };
const CRIM = '#ff2a55', CRIM2 = '#a8102e';
const HOLD = 'hold';
const T_REACH = 1.0, T_DRAIN = 1.0, T_HELD = 1.92, T_CLOSE = 2.2, T_REL = 2.3;
const SQ = 0.62;
const JH = {};

const FACE = [[0, 0.2], [0.6, 0.6, 'io'], [3.0, 0.6, 'io'], [3.3, 0.2]];
// the open hand: reaches forward, creeps on, then closes and comes to his chest
const HS = [[0, [0.2, 0.5, -1.9]], [0.55, [0.2, 0.5, -1.9]], [0.78, [0.0, 0.75, -0.9], 'io'], [T_REACH, [1.95, 0.3, 0.2], 'out3'], [T_CLOSE, [2.2, 0.3, 0.3], 'io'], [T_REL, [0.35, 0.3, 0.35], 'snap'], [3.0, [0.35, 0.35, 0.3]], [3.3, [0.2, 0.5, -1.9], 'io']];

// where his hand is now, in the world (feet): from the same tracks that pose him
function hand(C, T) {
  if (C.joint && Math.abs(T - (C.T ?? T)) < 1e-6) { const j = C.joint('handS', JH); return { x: j.x, y: j.y, z: j.z }; }
  const v = ev(HS, T), f = v[0], r = v[1], z = v[2], p = stagePt(C, f, r, ev(FACE, T));
  return { x: p.x, y: p.y, z: 5.6 + z };
}
// who the threads come from: the nearest opponents' places on the floor (found once per run); light only
function sources(C) {
  if (C.R.src) return C.R.src;
  const out = nearest(C, 4).map((a) => ({ x: a.pos.x, y: a.pos.y, real: true }));
  while (out.length < 2) { const s = out.length ? -1 : 1; out.push({ x: C.x + s * 9, y: C.y + s * 2.5 }); }
  return (C.R.src = out);
}
// a thread of light from (x0, y0, z0) to (x1, y1, z1): hard pixels, wobbling; `u` how much is drawn; a bright pulse runs along it
function thread(g, x0, y0, z0, x1, y1, z1, T, sd, u, a, pulse) {
  const c = g.c, ax = g.X(x0), ay = g.Y(y0, z0), bx = g.X(x1), by = g.Y(y1, z1), L = Math.hypot(bx - ax, by - ay);
  if (L < 2 || u <= 0) return;
  const nx = -(by - ay) / L, ny = (bx - ax) / L, N = Math.max(3, Math.ceil(L / 6)), n1 = Math.max(1, Math.floor(N * u));
  let px = ax, py = ay;
  c.globalAlpha = a;
  for (let i = 1; i <= n1; i++) {
    const t = Math.min(u, i / N), env = Math.sin(Math.PI * (i / N)), w = Math.round(Math.sin(T * 17 + i * 1.7 + sd) * 1.7 * env + Math.sin(T * 7.3 + i * 0.6 + sd) * 0.9 * env);
    const x = ax + (bx - ax) * t + nx * w, y = ay + (by - ay) * t + ny * w;
    const d = pulse != null ? (i / N) - pulse : 9, hotp = d > 0 && d < 0.07;
    c.fillStyle = hotp ? P.core : (i % 4 === 2 ? P.hot : P.mid);
    line(c, px, py, x, y, 1);
    px = x; py = y;
  }
  c.globalAlpha = 1;
}

export default {
  id: 'thief', name: 'thief.usurpation', dur: 3.3, tail: 2.4, pal: P,
  title: { t: 2.5, d: 0.8, text: 'USURPATION', scale: 2, y: 0.8, pal: ['#ffffff', P.hot], bar: CRIM },

  // ---------------------------------------------------------------- the body: patient, then taken
  body: {
    face: FACE,
    crouch: [[0, 0.1], [0.5, 0.14, 'io'], [0.9, 0.3, 'io'], [1.1, 0.22, 'io'], [2.1, 0.3, 'io'], [T_REL, 0.58, 'snap'], [2.75, 0.4, 'back'], [3.1, 0.3], [3.3, 0.1]],
    lf: [[0, 0], [0.55, -0.1, 'io'], [0.95, 0.12, 'out3'], [2.1, 0.2, 'io'], [T_REL, -0.1, 'snap'], [2.8, -0.05, 'out3'], [3.3, 0]],
    lr: [[0, 0], [T_REL, 0], [2.42, 0.22, 'out3'], [3.0, 0.17], [3.3, 0]],                 // (afterwards he leans, uneven)
    twist: [[0, 0], [0.9, 0.15, 'io'], [2.1, 0.25, 'io'], [T_REL, -0.3, 'snap'], [2.9, -0.15], [3.3, 0]],
    nod: [[0, 0.5], [0.6, 0.3, 'io'], [1.2, 0.1, 'io'], [2.1, 0.2, 'io'], [T_REL, 0.55, 'snap'], [3.0, 0.4], [3.3, 0.1]],
    wide: [[0, 0.05], [0.9, 0.25, 'io'], [T_REL, 0.4], [3.0, 0.35], [3.3, 0]],
    // (while he drains, the reach trembles very slightly)
    fn: (Pm, p, T) => { const k = win(T, 1.2, T_CLOSE, 0.3, 0.02); Pm.lf += Math.sin(T * 31) * 0.012 * k; },
    hS: HS,
    // (hand over hand: the weak hand comes over to join the reach just before the yank)
    hW: [[0, [0.2, 0.5, -1.9]], [0.9, [0.0, 1.0, -1.3], 'io'], [1.98, [0.1, 0.9, -1.4]], [2.12, [1.85, 0.75, 0.1], 'out3'], [T_CLOSE, [1.9, 0.6, 0.2]], [T_REL, [0.2, 0.5, -0.5], 'snap'], [3.0, [0.2, 0.7, -1.2]], [3.3, [0.2, 0.5, -1.9], 'io']],
    pS: [[0, 1]], pW: [[0, 1]],
    // the hips: turned into the reach, then countering hard on the yank
    hip: [[0, 0], [0.9, 0.18, 'io'], [2.1, 0.28, 'io'], [T_REL, -0.46, 'snap'], [2.9, -0.15, 'out3'], [3.3, 0, 'io']], hipFollow: 0.8,
    // a step in with the reach (the weak foot down at 0.9); a step back on the yank (the strong foot down at 2.34)
    fS: [[0, [0.05, 0.5, 0]], [0.9, [0.3, 0.45, 0], 'io'], [2.2, [0.3, 0.45, 0]], [2.27, [0.05, 0.55, 0.28], 'out'], [T_REL + 0.04, [-0.3, 0.6, 0], 'in'], [3.0, [-0.25, 0.55, 0]], [3.3, [0.05, 0.5, 0]]],
    fW: [[0, [-0.05, 0.5, 0]], [0.7, [-0.05, 0.5, 0]], [0.8, [-0.2, 0.5, 0.24], 'out'], [0.9, [-0.35, 0.5, 0], 'in'], [3.0, [-0.3, 0.55, 0]], [3.3, [-0.05, 0.5, 0]]],
    fSon: [[0, 0], [0.4, 1], [3.0, 1], [3.3, 0]], fWon: [[0, 0], [0.4, 1], [3.0, 1], [3.3, 0]],
  },

  // ---------------------------------------------------------------- the camera: a creep inward, then a hard cut wider
  lens: {
    follow: 0,
    z: [[0, 1], [0.22, 0.8, 'crit'], [0.55, 0.82], [1.0, 1.4, 'push'], [2.29, 1.98, 'io'], [T_REL, 1.34, HOLD], [2.6, 1.3, 'out3'], [2.8, 1.1, 'crit'], [3.05, 1.08], [3.26, 1, 'io']],
    target: [[0, 'hero'], [0.22, 'pair:defender', 'crit'], [0.55, 'pair:defender'], [1.0, 'hero', 'io'], [2.6, 'hero'], [2.8, 'pair:defender', 'crit'], [3.05, 'pair:defender'], [3.26, 'hero', 'io']],
    ox: [[0, 0], [0.55, 0], [1.0, -0.04, 'io'], [2.29, -0.09, 'io'], [T_REL, 0.05, HOLD], [2.9, 0.03], [3.26, 0, 'io']],
    oy: [[0, 0], [0.55, 0], [1.0, 0.04, 'io'], [2.29, 0.06], [T_REL, 0.07, HOLD], [3.26, 0, 'io']],
    roll: [[0, 0], [2.29, 0.7, 'io'], [T_REL, -1.1, HOLD], [3.2, 0, 'io']],
    fz: [[0, 3.3], [2.29, 3.9, 'io'], [T_REL, 3.3, HOLD], [3.2, 3.3]],
  },
  shake: [{ t: T_REL, amp: 6, f: 21, d: 11, ang: 0.7, roll: 0.5 }],                // none until the release; then one sharp one

  // ---------------------------------------------------------------- light: it is taken out of the court
  stage: {
    col: '#030108',
    dark: [[0, 0], [0.22, 0.4, 'io'], [0.55, 0.5], [1.0, 0.9, 'io'], [1.2, 0.94, 'io'], [1.9, 0.985, 'io'], [T_REL, 0.985], [T_REL + 0.01, 0.9, HOLD], [2.8, 0.92], [3.26, 0, 'io']],
    pool: [[0, 80], [0.4, 46, 'io'], [1.0, 40, 'io'], [1.85, 14, 'io'], [2.12, 0, 'io'], [T_REL, 0, 'hold'], [T_REL + 0.01, 62, HOLD], [2.9, 44], [3.26, 90, 'io']],
    mono: [[0, 0], [0.22, 0.3, 'io'], [0.55, 0.35], [1.0, 0.75, 'io'], [3.0, 0.75], [3.26, 0, 'io']],
    bars: [[0, 0], [0.5, 0.1, 'io'], [3.0, 0.1], [3.26, 0, 'io']],
    rimCol: P.hot, rim: [[0, 0], [0.6, 0.5, 'io'], [1.5, 0.7, 'io'], [1.95, 0.9, 'io'], [T_REL, 0.9], [T_REL + 0.02, 1, HOLD], [3.0, 0.45], [3.26, 0]],
    // the body fades with the light; at the held beat he is mostly his outline
    heroTint: '#07030f', heroTintA: [[0, 0], [1.2, 0], [1.85, 0.62, 'io'], [2.1, 0.94, 'io'], [T_REL, 0.94], [T_REL + 0.02, 0, HOLD], [3.3, 0]],
    floorCol: P.mid, floor: [[0, 0], [0.5, 0.14, 'io'], [1.9, 0.05, 'io'], [2.1, 0, 'io'], [T_REL + 0.01, 0.55, HOLD], [2.9, 0.22], [3.3, 0]],
    floorR: [[0, 3], [T_REL + 0.01, 7, HOLD], [3.3, 4]],
    vignCol: '#010004', vign: [[0, 0], [0.22, 0.35, 'io'], [0.55, 0.4], [1.0, 0.75, 'io'], [1.9, 0.92, 'io'], [3.0, 0.75], [3.26, 0, 'io']],
  },
  aura: {
    k: [[0, 0], [T_REL, 0, 'hold'], [T_REL + 0.02, 1.3, HOLD], [2.9, 0.9], [3.2, 0, 'io']],
    h: 20, amp: 3.2, speed: 0.45, side: 4, w: 2, alpha: 0.95, cols: [CRIM, '#7a2cc8', '#3b1470', '#150833', '#05020c'],
  },
  // (no flat silhouette frame: the climax is the taking - the pools, the veins, the aura)
  flash: [{ t: T_REL, d: 0.03, col: '#efe0ff', a: 0.35 }],
  lines: [],
  kick: [{ t: T_REL, amp: 6, dir: 'foe', f: 12, damp: 0.7, roll: 0.6 }],
  plant: { sfx: 'live.thief.step', v: 0.5, fx: [{ d: 0.5, pass: 'ground', tag: 'ground', fn: (g, lt, C, it) => g.pool({ x: it.x, y: it.y, r: 0.3 + 0.8 * sat(lt / 0.12), col: '#07030f', alpha: 0.6 * (1 - sat((lt - 0.2) / 0.3)) }) }] },

  cues: [
    { t: 0.0, sfx: 'live.thief.hush', v: 0.9 },
    { t: 0.72, sfx: 'live.thief.reach', v: 0.8 },
    { t: 1.02, sfx: 'live.thief.drain', v: 1 },
    { t: 1.94, sfx: 'live.thief.beat', v: 0.7 },
    { t: 2.08, sfx: 'live.thief.beat', v: 0.45, pitch: 0.9 },
    { t: T_CLOSE, sfx: 'live.thief.suck', v: 0.9 },
    { t: T_REL, sfx: 'live.thief.release', v: 1 },
    { t: 2.55, sfx: 'live.thief.after', v: 0.7 },
  ],

  // ---------------------------------------------------------------- effects
  fx: [
    // -- the reach (0.7 - 1.0): a faint dashed ring on the floor starts to turn under him
    // -- the drain (1.0 - 2.15): light pulled in from far out, a thread from every opponent's place to his hand
    { t: T_DRAIN, d: T_CLOSE - T_DRAIN - 0.05, pass: 'split', tag: 'energy', fn: (g, lt, C, it) => {
      const h = hand(C, it.t + lt), k = 1 - sat((lt - 1.0) / 0.12);
      g.gather({ x: h.x, y: h.y, z: h.z, lt, n: 14 + Math.round(34 * sat(lt / 1.0)), seed: C.seed + 31, r: [5, 17], z0: [0, 7], dur: [0.5, 0.95], pow: 2.2, len: 0.1, swirl: 1.2, bothWays: true, cols: [P.deep, P.mid, P.hot, P.core], core: P.core, glow: P.mid, loop: 0.9, until: 1.1, alpha: k, split: true });
    } },
    { t: T_DRAIN, d: 0.6, pass: 'back', tag: 'ground', fn: (g, lt, C) => g.ring({ x: C.x, y: C.y, r: lerp(7, 2.4, sat(lt / 0.6)), w: 1, col: P.mid, alpha: 0.7 * sat(lt / 0.2), kind: 'dash', n: 20, frac: 0.4, rot: lt * 0.5 }) },
    { t: T_DRAIN + 0.5, d: T_CLOSE - T_DRAIN - 0.55, pass: 'back', tag: 'ground', fn: (g, lt, C) => {
      const k = 1 - sat((lt - 0.6) / 0.15), r = lerp(7, 1.5, ((x) => x * x * (3 - 2 * x))(sat(lt / 0.65)));
      g.ring({ x: C.x, y: C.y, r, w: 1, col: P.mid, alpha: 0.8 * k, kind: 'dash', n: 24, frac: 0.35, rot: -lt * 0.7 });
    } },
    ...[0, 1, 2, 3].map((i) => ({ t: T_DRAIN + i * 0.1, d: T_CLOSE - T_DRAIN - i * 0.1 + 0.1, pass: 'front', tag: 'lightning', fn: (g, lt, C, it) => {
      const S = sources(C)[i]; if (!S) return;
      const T = it.t + lt, h = hand(C, T);
      const dx = h.x - S.x, dy = h.y - S.y, L = Math.hypot(dx, dy) || 1, ox = S.x + (dx / L) * 1.0, oy = S.y + (dy / L) * 1.0;      // (it starts beside him, not on him)
      const u = sat(lt / 0.35), k = T >= T_CLOSE - 0.17 ? (hsh(C.seed + 61, i, Math.floor(T * 30)) > 0.4 ? 1 : 0) : 1;
      if (T > T_CLOSE - 0.05) return;
      thread(g, ox, oy, 2.8, h.x, h.y, h.z, T, C.seed + i * 13, u, k, u >= 1 ? ((lt * 1.3 + i * 0.27) % 1) : null);
    } })),
    // a pinprick of light at each place a thread starts, going out as it is drained
    ...[0, 1, 2, 3].map((i) => ({ t: T_DRAIN + i * 0.1, d: 1.0, pass: 'back', tag: 'light', fn: (g, lt, C) => {
      const S = sources(C)[i]; if (!S) return;
      const k = 1 - sat((lt - 0.6) / 0.4), c = g.c, x = Math.round(g.X(S.x)), y = Math.round(g.Y(S.y, 0));
      c.globalAlpha = k * sat(lt / 0.15); c.fillStyle = P.mid; c.fillRect(x - 2, y, 5, 1); c.fillRect(x, y - 1, 1, 3); c.globalAlpha = 1;
    } })),
    // (thin dark motes lift off the floor and are pulled up toward the hand)
    { t: 1.1, d: 0.9, pass: 'split', tag: 'sparks', fn: (g, lt, C, it) => { const h = hand(C, it.t + lt); g.parts({ x: C.x, y: C.y, z: [0, 1], lt, n: 18, seed: C.seed + 32, shape: 'vline', radial: false, r: [1, 6], up: [2, 6], life: [0.3, 0.6], loop: 0.6, until: 0.6, len: 3, size: 1, cols: [P.mid, P.hot, P.core], split: true }); void h; } },

    // -- the held beat (1.92 - 2.2): almost nothing. One crimson point in his fist.
    { t: T_HELD - 0.1, d: T_CLOSE - T_HELD + 0.1, pass: 'front', tag: 'light', fn: (g, lt, C, it) => {
      const T = it.t + lt, h = hand(C, T), c = g.c, x = Math.round(g.X(h.x)), y = Math.round(g.Y(h.y, h.z)), k = sat(lt / 0.1), pu = (Math.floor(T * 7) & 1) ? 1 : 0;
      c.globalAlpha = k; c.fillStyle = CRIM2; c.fillRect(x - 1 - pu, y - 1 - pu, 3 + pu * 2, 3 + pu * 2);
      c.fillStyle = CRIM; c.fillRect(x - 1, y - 1, 2, 2); c.fillStyle = P.core; c.fillRect(x - 1, y - 1, 1, 1); c.globalAlpha = 1;
      if (g.l) { g.l.globalAlpha = 0.35 * k; g.l.fillStyle = CRIM; g.l.fillRect(x - 3, y - 3, 7, 7); g.l.globalAlpha = 1; }
    } },

    // -- the close (2.2) and the implosion: everything is pulled into one point on his chest
    { t: T_CLOSE, d: T_REL - T_CLOSE + 0.02, pass: 'back', tag: 'waves', fn: (g, lt, C) => {
      g.wave({ x: C.hx, y: C.hy, z: 3.5, lt, dur: T_REL - T_CLOSE, r0: 3.6, r1: 0.25, w0: 1, w1: 2, ease: 'in', sq: 1, cols: [P.mid, P.hot, P.core], kind: 'dash', n: 10, frac: 0.5, rot: lt * 6 });
      g.wave({ x: C.x, y: C.y, lt, dur: T_REL - T_CLOSE, r0: 5, r1: 0.4, w0: 1, w1: 2, ease: 'in', cols: [P.deep, P.mid, P.hot], kind: 'dash', n: 16, frac: 0.5, rot: -lt * 5 });
    } },
    // (the threads are drawn in, white, for three frames, as the light arrives)
    ...[0, 1, 2, 3].map((i) => ({ t: T_CLOSE, d: T_REL - T_CLOSE + 0.04, pass: 'front', tag: 'lightning', fn: (g, lt, C) => {
      const S = sources(C)[i]; if (!S) return;
      const u = sat(lt / (T_REL - T_CLOSE)), k = 1 - u, h = { x: C.hx, y: C.hy, z: 3.6 }, c = g.c;
      c.globalAlpha = 1; c.fillStyle = P.core;
      const ax = g.X(lerp(S.x, h.x, u * 0.8)), ay = g.Y(lerp(S.y, h.y, u * 0.8), lerp(2.8, 3.6, u * 0.8)), bx = g.X(lerp(S.x, h.x, Math.min(1, u * 0.8 + 0.2 * k))), by = g.Y(lerp(S.y, h.y, Math.min(1, u * 0.8 + 0.2 * k)), lerp(2.8, 3.6, u));
      line(c, ax, ay, bx, by, 1);
    } })),

    // -- THE TAKING (2.3): a dark pool blooms under every opponent (their light is gone), edged in crimson
    ...[0, 1, 2, 3].map((i) => ({ t: T_REL, d: 3.3 - T_REL, pass: 'ground', tag: 'ground', fn: (g, lt, C) => {
      const S = sources(C)[i]; if (!S || !S.real) return;
      const u = 1 - Math.pow(1 - sat((lt - i * 0.03) / 0.16), 3), k = 1 - sat((lt - 0.6) / 0.35);
      g.pool({ x: S.x, y: S.y, r: 0.3 + 1.7 * u, col: '#07030f', alpha: 0.75 * k, dither: true });
      g.ring({ x: S.x, y: S.y, r: 0.3 + 1.7 * u, w: 1, col: lt < 0.12 ? CRIM : CRIM2, alpha: k, kind: 'jagged', jag: 0.18, seed: C.seed + 70 + i, regen: 0.08 });
    } })),
    // the threads come back as crimson VEINS along the floor, from each of them into his feet (they run toward him)
    ...[0, 1, 2, 3].map((i) => ({ t: T_REL - 0.02, d: 3.3 - T_REL, pass: 'ground', tag: 'energy', fn: (g, lt, C) => {
      const S = sources(C)[i]; if (!S || !S.real) return;
      const u = sat(lt / 0.16), k = 1 - sat((lt - 0.5) / 0.4), N = 9, pts = [];
      for (let j = 0; j <= N; j++) { const f = j / N, w = j && j < N ? (hsh(C.seed + 75, i, j) - 0.5) * 0.9 : 0, dx = C.x - S.x, dy = C.y - S.y, L = Math.hypot(dx, dy) || 1; pts.push([S.x + dx * f - dy / L * w, S.y + dy * f + dx / L * w * SQ]); }
      const n = Math.floor(u * N);
      for (let j = 0; j < n; j++) g.lineW(pts[j][0], pts[j][1], 0, pts[j + 1][0], pts[j + 1][1], 0, lt < 0.2 && j >= n - 2 ? '#ffd0dc' : j % 3 ? CRIM : CRIM2, lt < 0.25 ? 2 : 1, k);
      if (u < 1) { const q = pts[n], c = g.c, x = Math.round(g.X(q[0])), y = Math.round(g.Y(q[1], 0)); c.globalAlpha = 1; c.fillStyle = '#ffffff'; c.fillRect(x - 1, y - 1, 2, 2); }
    } })),
    // -- the release out of his chest: a jagged wave, violet-white then crimson
    { t: T_REL, d: 0.5, pass: 'back', tag: 'waves', fn: (g, lt, C) => {
      g.wave({ x: C.hx, y: C.hy, z: 3.5, lt, dur: 0.42, r0: 0.3, r1: 6.4, w0: 3, w1: 1, ease: 'out5', sq: 0.9, cols: [P.core, P.core, P.hot, CRIM, CRIM2], kind: 'jagged', jag: 0.2, seed: C.seed + 41, regen: 0.05 });
      g.wave({ x: C.x, y: C.y, lt, dur: 0.46, r0: 0.5, r1: 9.5, w0: 2, w1: 1, ease: 'out3', cols: [P.core, P.hot, P.mid, CRIM2], kind: 'jagged', jag: 0.16, seed: C.seed + 42, regen: 0.05 });
    } },
    { t: T_REL + 0.06, d: 0.5, pass: 'back', tag: 'waves', fn: (g, lt, C) => g.wave({ x: C.x, y: C.y, lt, dur: 0.44, r0: 0.5, r1: 6.4, w0: 1, ease: 'out3', cols: [CRIM, CRIM2, P.deep], kind: 'dash', n: 28, frac: 0.5 }) },
    { t: T_REL, d: 0.3, pass: 'front', tag: 'light', fn: (g, lt, C) => g.glint({ x: C.hx, y: C.hy + 0.2, z: 3.6, lt, dur: 0.3, r: 9, col: P.core, glow: P.hot }) },
    // black shards, crimson-edged (the crimson one a size larger underneath, the same flight)
    { t: T_REL, d: 1.0, pass: 'split', tag: 'debris', fn: (g, lt, C) => g.parts({ x: C.x, y: C.y, z: [0.4, 3.5], lt, n: 22, seed: C.seed + 43, shape: 'shard', r: [0.4, 1.3], speed: [4, 14], up: [2, 9], grav: 30, drag: 1.7, ysq: SQ, spin: 4, life: [0.5, 0.95], size: [4, 7], cols: [CRIM, CRIM2], core: P.core, split: true, fixed: true }) },
    { t: T_REL, d: 1.0, pass: 'split', tag: 'debris', fn: (g, lt, C) => g.parts({ x: C.x, y: C.y, z: [0.4, 3.5], lt, n: 22, seed: C.seed + 43, shape: 'shard', r: [0.4, 1.3], speed: [4, 14], up: [2, 9], grav: 30, drag: 1.7, ysq: SQ, spin: 4, life: [0.5, 0.95], size: [3, 5.6], cols: [P.ink], split: true, fixed: true }) },
    { t: T_REL, d: 0.6, pass: 'split', tag: 'sparks', fn: (g, lt, C) => g.parts({ x: C.x, y: C.y, z: [0.5, 3.8], lt, n: 22, seed: C.seed + 44, shape: 'streak', r: [0.4, 1], speed: [7, 20], up: [1, 9], grav: 22, drag: 2.5, ysq: SQ, life: [0.2, 0.45], len: 0.035, cols: [P.core, P.hot, P.mid, CRIM2], core: P.core, glow: P.mid, glowK: 0.6, split: true }) },
    { t: T_REL, d: 1.0, pass: 'ground', tag: 'ground', fn: (g, lt, C) => g.fracture({ x: C.x, y: C.y, lt, dur: 0.12, r: 4.2, n: 12, seed: C.seed + 45, cols: [P.core, CRIM, P.deep], life: 0.95, hot: 0.2, glow: lt < 0.5 }) },

    // -- the aftermath (2.5 - 3.2): what he took leaves him slowly: dark violet motes and a few crimson embers rising
    { t: T_REL + 0.2, d: 1.0, pass: 'split', tag: 'sparks', fn: (g, lt, C) => g.parts({ x: C.x, y: C.y, lt, n: 16, seed: C.seed + 46, shape: 'ember', radial: false, r: [0.3, 2.6], z: [0, 1.5], up: [1.2, 3.2], turb: 0.07, life: [0.6, 1.1], loop: 0.7, until: 0.7, size: 1, cols: [CRIM, CRIM2, P.deep], glow: CRIM2, glowK: 0.4, split: true }) },
    { t: T_REL + 0.1, d: 0.9, pass: 'split', tag: 'sparks', fn: (g, lt, C) => g.parts({ x: C.x, y: C.y, lt, n: 12, seed: C.seed + 47, shape: 'vline', radial: false, r: [0.5, 3], z: [0, 1], up: [3, 7], life: [0.3, 0.6], loop: 0.5, until: 0.5, len: 4, size: 1, cols: [P.core, P.hot, P.mid], split: true }) },
  ],
  // ---- sound: everything is pulled in. It thins to two heartbeats, then one violet-white hit.
  sounds: {
    // the room loses its air
    'live.thief.step': (s) => {
      s.osc('sine', 120, 60, 0.08, { gain: 0.22 });
      s.noise(0.04, { type: 'lowpass', f0: 900, gain: 0.08, attack: 0.002 });
      return 0.1;
    },
    'live.thief.hush': (s) => {
      s.sweep(2400, 200, 0.5, { gain: 0.08, q: 2 });
      s.osc('sine', 80, 40, 0.6, { gain: 0.25, attack: 0.1 });
      return 0.65;
    },
    // the hand goes out
    'live.thief.reach': (s) => {
      s.sweep(500, 1400, 0.25, { gain: 0.08, attack: 0.18 });
      s.osc('triangle', 196, 233, 0.3, { gain: 0.06, attack: 0.15 });
      return 0.32;
    },
    // accumulation: a long pull that rises and narrows
    'live.thief.drain': (s) => {
      s.noise(1.1, { type: 'bandpass', f0: 300, f1: 2600, q: 5, gain: 0.12, attack: 0.9 });
      s.osc('sine', 55, 110, 1.1, { gain: 0.22, attack: 0.8 });
      s.osc('sawtooth', 220, 247, 1.1, { gain: 0.03, attack: 0.9, lp: 900, detune: 14 });
      s.crackle(1.0, { rate: 16, gain: 0.05, f0: 2400 });
      return 1.15;
    },
    // the held beat: a heart, nothing else
    'live.thief.beat': (s) => {
      s.osc('sine', 58, 36, 0.16, { gain: 0.5, attack: 0.008 });
      s.noise(0.05, { type: 'lowpass', f0: 160, gain: 0.1 });
      return 0.18;
    },
    // the fist closes: the last of it goes in
    'live.thief.suck': (s) => {
      s.sweep(300, 5200, 0.11, { gain: 0.2, q: 4, attack: 0.1 });
      s.osc('sine', 60, 220, 0.11, { gain: 0.2, attack: 0.09 });
      return 0.12;
    },
    // climax: a crack, a low body, a torn tail and one sour bell
    'live.thief.release': (s) => {
      s.noise(0.04, { type: 'highpass', f0: 4200, gain: 0.5, attack: 0.001 });
      s.osc('sine', 160, 34, 0.5, { gain: 0.7, attack: 0.003 });
      s.osc('sawtooth', 311, 147, 0.4, { gain: 0.1, lp: 1600 });
      s.noise(0.5, { type: 'bandpass', f0: 2600, f1: 400, q: 1.5, gain: 0.2, attack: 0.01 });
      s.bell(466, 0.9, { gain: 0.1, ratio: 1.41, index: 4 });
      return 0.95;
    },
    // aftermath: embers and a low floor
    'live.thief.after': (s) => {
      s.osc('sine', 46, 40, 0.9, { gain: 0.2, attack: 0.3 });
      s.crackle(0.8, { rate: 14, gain: 0.05, f0: 1800 });
      s.noise(0.9, { type: 'lowpass', f0: 300, f1: 120, gain: 0.06, attack: 0.3 });
      return 0.95;
    },
  },
};
void TAU;
