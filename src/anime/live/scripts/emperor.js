// live/scripts/emperor.js - EMPEROR's Awakening, "King of the Court", with the real player.
// The idea: HE HAS ALREADY SEEN IT. He does not strain. The court drains to grey; one overexposed frame and then black
// with one red line in it; he lifts a hand and thin measured lines run to everyone on the court. Then the FUTURE is
// shown, not the present: the defender's next steps appear on the floor as crimson footprints, ending in a stumble, and
// a faint crimson copy of Emperor himself stands where he will be a moment from now, already past. A held breath. The
// hand comes down and it HAPPENS: the ball crosses to the other hand, the hips snap, a single crimson cut runs across
// the defender's path at his ankles, the footprints flare and the defender's lock closes to a point.
// Reference (docs/research/cine-vfx-breakdown.md s.4, observed): 3 frames of white overexposure, black frames, mostly
// monochrome with red used only twice, a 0.25 s black frame with one neon line, a red flood at the end, red at the feet.
// Adapted: the predictive floor lines, the lock-on marks, the footprints and the future copy are ours. No eyes, no crown
// (gold and crowns are King's), no columns of light.
// (q14) The six phases (3.2 s):
//   ESTABLISHMENT 0 - 0.4     wide on him and the defender ('pair:defender', z 0.8) while the colour drains out
//   ANTICIPATION  0.4 - 1.3   the white frame, black with one red line, the hand rises, the lines and locks
//   ESCALATION    1.3 - 1.98  THE FUTURE: framed on the pair, the defender's footprints step out one by one to a stumble,
//                             his own future copy appears past the defender; then stillness
//   CLIMAX        1.98        THE DECREE: a crossover (the ball changes hands, the hips snap), the cut across the
//                             defender's path, the prints flare, his lock collapses; red, once. No flat-colour frame.
//   AFTERMATH     2.1 - 2.85  the frame opens on the defender: the cut and the prints cool, the seal at Emperor's feet
//   RETURN        2.85 - 3.2  camera, light and body home
import { TAU, ev, sat, lerp } from '../kit.js';
import { nearest } from './util.js';

const P = { core: '#fff1d6', hot: '#ffcf5a', mid: '#e0263a', deep: '#7a0f1f', dark: '#12050a', ink: '#070103', bright: '#ffcf5a' };
const T_WHITE = 0.4, T_LINE = 0.48, T_HAND = 0.75, T_STILL = 1.78, T_DECREE = 1.98;
const HOLD = 'hold';
const J = {}, J2 = {};
const PR = [1.36, 1.48, 1.6, 1.72];                              // the defender's predicted footprints, one by one
const LT = [0.86, 0.99, 1.12, 1.25];                             // when each line starts to draw
// who the lines go to: the nearest opponents, then the rim he attacks (found once per run)
function marks(C) {
  if (C.R.marks) return C.R.marks;
  const out = nearest(C, 3).map((a) => ({ x: a.pos.x, y: a.pos.y, foe: true }));
  let h = null; try { h = C.anime.layer?.engine?.attackHoop?.(C.who); } catch { /* (no hoop) */ }
  if (h && Number.isFinite(h.x)) out.push({ x: h.x, y: h.y, hoop: true });
  while (out.length < 3) { const a = 0.6 + out.length * 2.1; out.push({ x: C.x + Math.cos(a) * 7, y: C.y + Math.sin(a) * 4 }); }
  return (C.R.marks = out);
}
// the defender's predicted steps: sideways across the line from Emperor to him (the way he will be sent), feet
// alternating, the last one a stumble (turned, doubled). Cached per run.
function prints(C) {
  if (C.R.fp) return C.R.fp;
  const mk = marks(C)[0], dx = mk.x - C.x, dy = mk.y - C.y, L = Math.hypot(dx, dy) || 1, ux = dx / L, uy = dy / L, s = -(C.m || 1);
  const px = -uy * s, py = ux * s, out = [];
  for (let i = 0; i < 4; i++) {
    const side = i % 2 ? 0.4 : -0.4, d = 1.0 + i * 1.15;
    out.push({ x: mk.x + px * d + ux * side, y: mk.y + (py * d + uy * side) * 0.62, a: Math.atan2(py, px) + (i === 3 ? 1.1 : 0) });
  }
  return (C.R.fp = { list: out, mk, ux, uy, px, py });
}
// one footprint: a short pill along its step direction (a sole), lit hot when fresh
function print(g, f, col, a, w = 3) {
  const L = 0.42, cx = Math.cos(f.a) * L, cy = Math.sin(f.a) * L * 0.62;
  g.lineW(f.x - cx, f.y - cy, 0, f.x + cx, f.y + cy, 0, col, w, a);
}

export default {
  id: 'emperor', name: 'emperor.awaken', dur: 3.2, tail: 2.2, pal: P,
  title: { t: 2.25, d: 0.85, text: 'KING OF THE COURT', scale: 2, y: 0.8, pal: ['#ffffff', P.mid], bar: P.mid },

  // ---------------------------------------------------------------- the body: tall, slow, exact; one crossover
  body: {
    face: [[0, 0.3], [0.45, 0, 'io'], [3.2, 0]],
    crouch: [[0, 0.1], [0.4, 0, 'io'], [T_STILL, 0.04], [T_DECREE, 0.36, 'snap'], [2.5, 0.12, 'out3'], [3.2, 0.1]],
    lf: [[0, 0], [0.5, -0.08, 'io'], [T_STILL, -0.1], [T_DECREE, 0.22, 'snap'], [2.6, -0.04, 'out3'], [3.2, 0]],
    lr: [[0, 0], [T_STILL, 0.05], [T_DECREE, -0.2, 'snap'], [2.6, 0, 'out3']],
    nod: [[0, 0.5], [0.12, 0.85], [0.5, 0.8], [1.2, -0.12, 'io3'], [T_STILL, -0.15], [T_DECREE, 0.2, 'snap'], [2.6, -0.1, 'out3'], [3.2, 0.05]],
    // the hips: square while he reads, wound a little as the hand holds, then the crossover snaps them across (the
    // shoulders 0.07 s behind, the head after)
    hip: [[0, 0], [1.3, 0], [T_STILL, 0.18, 'io'], [T_DECREE, -0.42, 'snap'], [2.5, -0.12, 'out3'], [3.1, 0, 'io']], hipFollow: 0.8,
    twist: [[0, 0], [0.5, 0], [1.3, 0.12, 'io'], [T_STILL, 0.12], [T_DECREE, -0.1, 'snap'], [2.7, 0, 'out3']],
    wide: [[0, 0], [0.5, 0.08], [T_STILL, 0.08], [T_DECREE, 0.45, 'snap'], [2.7, 0.15, 'out3'], [3.2, 0]],
    // the ball (if he holds it): strong hand, then across to the weak hand on the decree, home at the end
    ballSide: [[0, 1], [T_STILL, 1], [T_DECREE + 0.05, -1, 'snap'], [2.7, -1], [3.1, 1, 'io']],
    // the strong hand rises, open, to shoulder height in front of him and holds; then comes down like a verdict
    hS: [[0, [0.2, 0.5, -1.9]], [T_HAND, [0.2, 0.5, -1.9]], [1.3, [1.35, 0.3, 0.25], 'io3'], [T_DECREE - 0.04, [1.38, 0.3, 0.3]], [T_DECREE + 0.02, [0.7, 0.2, -1.7], 'snap'], [2.6, [0.35, 0.6, -1.8], 'out3'], [3.2, [0.2, 0.5, -1.9]]],
    // the weak hand behind the back, out to take the ball on the decree
    hW: [[0, [0.2, 0.5, -1.9]], [0.9, [-0.55, 0.12, -1.5], 'io'], [T_STILL, [-0.55, 0.12, -1.5]], [T_DECREE + 0.03, [0.5, 0.7, -1.6], 'snap'], [2.7, [0.35, 0.6, -1.7], 'out3'], [3.2, [0.2, 0.5, -1.9]]],
    pS: [[0, 1]], pW: [[0, 2], [T_STILL, 2], [T_DECREE, 1, HOLD]],
    // the jab: the weak foot steps across on the decree (a real plant), then comes back
    fS: [[0, [0.05, 0.5, 0]], [0.5, [0.12, 0.42, 0], 'io'], [3.0, [0.12, 0.42, 0]], [3.2, [0.05, 0.5, 0]]],
    fW: [[0, [-0.05, 0.5, 0]], [0.5, [-0.12, 0.42, 0], 'io'], [T_STILL, [-0.12, 0.42, 0]], [1.9, [0.1, 0.7, 0.4], 'io'], [T_DECREE, [0.35, 0.95, 0], 'in3'], [2.7, [0.2, 0.7, 0], 'io'], [3.0, [-0.12, 0.42, 0]], [3.2, [-0.05, 0.5, 0]]],
    fSon: [[0, 0], [0.4, 1], [3.0, 1], [3.2, 0]], fWon: [[0, 0], [0.4, 1], [3.0, 1], [3.2, 0]],
  },

  // ---------------------------------------------------------------- the camera: wide, black, the future framed, a cut
  lens: {
    z: [[0, 1], [0.3, 0.8, 'crit'], [T_WHITE, 0.8], [T_WHITE + 0.01, 1.42, HOLD], [1.3, 1.6, 'io'], [1.5, 1.2, 'io'], [T_STILL, 1.25], [T_DECREE - 0.02, 1.38, 'push'], [T_DECREE + 0.03, 1.66, 'snap'], [2.25, 1.0, 'crit'], [2.85, 0.96], [3.16, 1, 'io']],
    target: [[0, 'hero'], [0.3, 'pair:defender', 'crit'], [T_WHITE, 'pair:defender'], [T_WHITE + 0.01, 'hero', HOLD], [1.3, 'hero'], [1.5, 'pair:defender', 'io'], [T_STILL, 'pair:defender'], [T_DECREE, 'hero', 'snap'], [2.1, 'hero'], [2.3, 'pair:defender', 'crit'], [2.85, 'pair:defender'], [3.12, 'hero', 'io']],
    ox: [[0, 0], [T_WHITE, 0], [T_WHITE + 0.01, 0.06, HOLD], [1.3, 0.02, 'io'], [1.5, 0, 'io'], [3.16, 0]],
    oy: [[0, 0], [T_WHITE, 0], [T_WHITE + 0.01, 0.06, HOLD], [1.3, 0.05], [1.5, 0, 'io'], [T_DECREE, 0.08, 'snap'], [2.3, 0, 'io'], [3.16, 0]],
    roll: [[0, 0], [T_STILL, -0.7, 'io'], [T_DECREE + 0.03, 1.2, 'snap'], [2.4, 0, 'out3']],
    fz: [[0, 3.3], [1.3, 4.2, 'io'], [T_STILL, 3.6, 'io'], [T_DECREE, 3.0, 'snap'], [2.6, 3.3, 'out3'], [3.2, 3.3]],
  },
  shake: [],                                                        // he does not shake: two kicks, one each way
  kick: [{ t: T_DECREE, amp: 6, dir: 'side', f: 11, damp: 0.5, roll: 0.5 }, { t: T_DECREE + 0.1, amp: 3, dir: 'foe', f: 10 }],

  // ---------------------------------------------------------------- light: grey, white, black, and red when he says so
  stage: {
    col: '#050102',
    dark: [[0, 0], [0.3, 0.22, 'io'], [T_WHITE, 0.25], [T_WHITE + 0.01, 1, HOLD], [T_HAND, 0.97], [1.1, 0.86, 'io'], [1.5, 0.78, 'io'], [T_STILL, 0.88, 'io'], [T_DECREE, 0.58, HOLD], [2.3, 0.72, 'out3'], [2.85, 0.55], [3.16, 0, 'io']],
    pool: [[0, 70], [T_WHITE, 70], [T_WHITE + 0.01, 0, HOLD], [T_HAND, 0], [T_HAND + 0.01, 14, HOLD], [1.1, 26, 'io'], [1.5, 38, 'io'], [T_STILL, 22, 'io'], [T_DECREE, 46, HOLD], [2.85, 44], [3.16, 80]],
    mono: [[0, 0], [0.3, 0.9, 'io'], [T_WHITE, 1], [T_DECREE - 0.01, 1], [T_DECREE, 0.3, HOLD], [2.6, 0, 'io']],
    wash: { col: P.mid, a: [[T_DECREE, 0], [T_DECREE + 0.01, 0.3, HOLD], [2.4, 0.08, 'out3'], [2.9, 0]] },
    bars: [[0, 0], [0.3, 0.06, 'io'], [T_WHITE + 0.01, 0.12, HOLD], [2.9, 0.12], [3.16, 0, 'io']],
    rimCol: '#ffffff', rim: [[0, 0], [T_WHITE + 0.01, 1, HOLD], [0.9, 0.7], [T_STILL, 0.9], [T_DECREE, 1, HOLD], [2.6, 0.6], [2.9, 0.5], [3.16, 0]],
    floorCol: P.mid, floor: [[0, 0], [T_DECREE - 0.01, 0], [T_DECREE, 0.6, HOLD], [2.5, 0.3], [3.0, 0.15], [3.2, 0]],
    floorR: [[0, 3], [T_DECREE, 5, HOLD], [3.2, 4]],
    vignCol: '#000000', vign: [[0, 0], [0.3, 0.3], [T_WHITE + 0.01, 0.85, HOLD], [2.9, 0.75], [3.16, 0]],
  },
  aura: {
    k: [[0.6, 0], [T_STILL, 0.25, 'io'], [T_DECREE - 0.01, 0.3], [T_DECREE, 0.9, HOLD], [2.5, 0.7, 'out'], [2.9, 0.5], [3.14, 0, 'io']],
    h: 17, amp: 0.5, speed: 0.6, side: 2, w: 2, cols: [P.core, P.mid, P.mid, P.deep, P.deep, P.dark, P.ink],
  },
  // three frames of overexposure; the red comes in once, at the decree (a wash, not a flat frame)
  flash: [{ t: T_WHITE, d: 0.08, col: '#ffffff', a: 1, fade: false }],
  impact: [],
  lines: [],

  cues: [
    { t: 0.0, sfx: 'live.emperor.pad', v: 0.6 },
    { t: T_WHITE, sfx: 'live.emperor.flash', v: 0.9 },
    { t: T_LINE, sfx: 'live.emperor.line', v: 0.8 },
    ...LT.map((t, i) => ({ t, sfx: 'live.emperor.line', v: 0.45, pitch: 1.1 + i * 0.12 })),
    ...LT.map((t, i) => ({ t: t + 0.22, sfx: 'live.emperor.lock', v: 0.45, pitch: 1 + i * 0.06 })),
    ...PR.map((t, i) => ({ t, sfx: 'live.emperor.step', v: 0.6, pitch: 1 - i * 0.05 })),
    { t: 1.45, sfx: 'live.emperor.future', v: 0.6 },
    // his own future, shown now: the pose he will hold after the decree, a few feet on, past the defender
    { t: 1.45, ghost: { col: P.mid, tint: 0.88, life: 0.62, hold: 0.36, alpha: 0.42, dx: 4.2, dy: 0.5 }, at: 2.12 },
    { t: T_DECREE, sfx: 'live.emperor.cut', v: 1 },
    { t: 2.3, sfx: 'live.emperor.settle', v: 0.7 },
  ],
  plant: { only: 'W', sfx: 'live.emperor.step', v: 0.5, pitch: 0.7 },

  // ---------------------------------------------------------------- effects
  fx: [
    // -- black, and one neon line through where he stands
    { t: T_LINE, d: 0.5, pass: 'back', tag: 'energy', fn: (g, lt, C) => {
      const u = sat(lt / 0.1), k = 1 - sat((lt - 0.3) / 0.2);
      g.floorLine({ x0: C.x - 30 * u, y0: C.y + 0.4, x1: C.x + 30 * u, y1: C.y + 0.4, u: 1, col: lt < 0.14 ? P.core : P.mid, w: lt < 0.14 ? 2 : 1, alpha: k, glow: P.mid });
    } },
    { t: T_LINE, d: 0.2, pass: 'front', tag: 'light', fn: (g, lt, C) => g.glint({ x: C.x, y: C.y + 0.4, z: 0, lt, dur: 0.2, r: 7, col: P.core, glow: P.mid }) },

    // -- the reading: a ring of measure at his feet, and a line to everyone on the court
    { t: 0.8, d: T_DECREE + 1.2 - 0.8, pass: 'back', tag: 'ground', fn: (g, lt, C) => {
      const a = sat(lt / 0.3) * (1 - sat((lt - (T_DECREE - 0.8) - 0.6) / 0.5));
      g.ring({ x: C.x, y: C.y, r: 1.7, w: 1, col: P.mid, alpha: a });
      g.ring({ x: C.x, y: C.y, r: 2.25, w: 1, col: P.deep, alpha: a, kind: 'dash', n: 24, frac: 0.5, rot: -lt * 0.3 });
    } },
    ...LT.map((t, i) => ({ t, d: T_DECREE + 0.5 - t, pass: 'back', tag: 'energy', fn: (g, lt, C) => {
      const mk = marks(C)[i]; if (!mk) return;
      const dx = mk.x - C.x, dy = mk.y - C.y, L = Math.hypot(dx, dy) || 1, ux = dx / L, uy = dy / L, u = sat(lt / 0.22);
      const after = lt - (T_DECREE - t), k = after > 0 ? 1 - sat((after - 0.1) / 0.3) : 1;
      g.floorLine({ x0: C.x + ux * 1.7, y0: C.y + uy * 1.7 * 0.62, x1: mk.x, y1: mk.y, u, col: P.mid, w: 1, ticks: 2, node: P.core, alpha: k, glow: P.mid });
      if (u >= 1 && i > 0) g.floorLine({ x0: mk.x, y0: mk.y, x1: mk.x + ux * 5, y1: mk.y + uy * 5, u: sat((lt - 0.22) / 0.3), col: P.deep, dash: 0.5, alpha: k * 0.9 });
    } })),
    // (the lock on each mark: a square that closes down on it and turns; on the decree the defender's collapses to a
    // point, the others let go)
    ...LT.map((t, i) => ({ t: t + 0.22, d: T_DECREE + 0.8 - t - 0.22, pass: 'back', tag: 'energy', fn: (g, lt, C) => {
      const mk = marks(C)[i]; if (!mk) return;
      const cl = sat(lt / 0.24), after = lt - (T_DECREE - t - 0.22), k = after > 0 ? 1 - sat((after - (i === 0 ? 0.3 : 0.1)) / 0.25) : 1;
      let r = lerp(3.2, mk.hoop ? 1.0 : 1.25, 1 - Math.pow(1 - cl, 3));
      if (after > 0 && i === 0) r *= 1 - 0.9 * sat(after / 0.08);
      g.ring({ x: mk.x, y: mk.y, r, w: 1, col: after > 0 && i === 0 ? P.core : P.mid, alpha: k, kind: 'poly', n: 4, rot: TAU / 8 + (1 - cl) * 1.4 });
      if (cl >= 1 && after <= 0) g.ring({ x: mk.x, y: mk.y, r: r * 0.62, w: 1, col: P.core, alpha: k * (0.5 + 0.3 * Math.sin(lt * 9)), kind: 'dash', n: 4, frac: 0.4, rot: TAU / 8 });
    } })),

    // -- THE FUTURE: the defender's next steps, one footprint at a time, to a stumble
    { t: PR[0], d: T_DECREE + 0.9 - PR[0], pass: 'back', tag: 'energy', fn: (g, lt, C) => {
      const F = prints(C), T = PR[0] + lt, after = T - T_DECREE;
      for (let i = 0; i < F.list.length; i++) {
        const age = T - PR[i]; if (age < 0) continue;
        const flare = after > 0 && after < 0.16 + i * 0.03, k = after > 0 ? 1 - sat((after - 0.4) / 0.5) : 1;
        print(g, F.list[i], flare ? P.core : age < 0.08 ? P.core : P.mid, k);
        if (i === 3) print(g, { ...F.list[i], x: F.list[i].x + 0.18, a: F.list[i].a - 2.0 }, flare ? P.core : P.deep, k);
        if (age < 0.08 || flare) g.glint({ x: F.list[i].x, y: F.list[i].y, z: 0, lt: flare ? after : age, dur: flare ? 0.16 : 0.08, r: 3, col: P.core, glow: P.mid });
      }
      // the line of the path, faint, dashed: where the steps go
      const a = F.list[0], b = F.list[3], u = sat((T - PR[0]) / (PR[3] - PR[0])), k = after > 0 ? 1 - sat(after / 0.3) : 0.6;
      g.floorLine({ x0: a.x, y0: a.y, x1: b.x, y1: b.y, u, col: P.deep, dash: 0.35, alpha: k });
    } },

    // -- the still beat: one glint on the open hand. Nothing else moves.
    { t: T_STILL - 0.02, d: 0.22, pass: 'front', tag: 'light', fn: (g, lt, C) => { const h = C.joint ? C.joint('handS', J) : { x: C.hx, y: C.hy, z: 5.2 }; g.glint({ x: h.x, y: h.y, z: h.z, lt, dur: 0.22, r: 6, col: P.core, glow: P.mid }); } },

    // -- THE DECREE: the cut across the defender's path, at his ankles; red, once
    { t: T_DECREE, d: 1.4, pass: 'back', tag: 'energy', fn: (g, lt, C) => {
      const F = prints(C), mk = F.mk, cx = F.ux, cy = F.uy * 0.62, h = 2.6 * (1 - Math.pow(1 - sat(lt / 0.06), 3)), k = 1 - sat((lt - 0.8) / 0.6);
      const x = mk.x + F.px * 0.55, y = mk.y + F.py * 0.55 * 0.62;
      g.lineW(x - cx * h, y - cy * h + 0.06, 0, x + cx * h, y + cy * h + 0.06, 0, P.ink, 3, k);
      g.lineW(x - cx * h, y - cy * h, 0, x + cx * h, y + cy * h, 0, lt < 0.12 ? P.core : P.mid, lt < 0.12 ? 3 : 2, k);
      if (g.l) g.glow(x, y, 0, 26 * (1 - sat(lt / 0.5)) + 4, P.mid, 0.5 * k, 0.5, 3);
    } },
    // the hand-off: a thin crimson slash from hand to hand (the ball's way across), and short tapered sparks off it
    { t: T_DECREE, d: 0.3, pass: 'front', tag: 'energy', fn: (g, lt, C) => {
      const a = C.joint ? C.joint('handS', J) : { x: C.hx + 0.5, y: C.hy, z: 2.4 }, b = C.joint ? C.joint('handW', J2) : { x: C.hx - 0.5, y: C.hy, z: 2.4 }, k = 1 - sat(lt / 0.3);
      g.taper({ x0: b.x, y0: b.y, z0: b.z, x1: a.x, y1: a.y, z1: a.z, w0: 3, w1: 1, cols: [P.core, P.mid, P.deep], alpha: k });
    } },
    { t: T_DECREE, d: 0.5, pass: 'split', tag: 'sparks', fn: (g, lt, C) => { const h = C.joint ? C.joint('handW', J2) : { x: C.hx, y: C.hy, z: 2.4 }; g.parts({ x: h.x, y: h.y, z: h.z, lt, n: 10, seed: C.seed + 5, shape: 'taper', speed: [4, 10], up: [-1, 3], grav: 8, drag: 3, life: [0.18, 0.36], size: [1, 2], cols: [P.core, P.mid, P.deep], split: true }); } },
    { t: T_DECREE, d: 0.42, pass: 'split', tag: 'waves', fn: (g, lt, C) => g.wave({ x: C.x, y: C.y, lt, dur: 0.4, r0: 1.7, r1: 7, w0: 1, w1: 1, ease: 'out3', cols: [P.core, P.mid, P.deep], split: true }) },
    // (the court keeps the mark: a thin eight-sided seal at his feet, and fine cracks under the planted foot)
    { t: T_DECREE, d: 3.3, pass: 'ground', tag: 'ground', fn: (g, lt, C) => {
      const k = 1 - sat((lt - 2.2) / 1.0), u = sat(lt / 0.1);
      g.ring({ x: C.x, y: C.y, r: 2.9 * u, w: 1, col: P.deep, alpha: k, kind: 'poly', n: 8, rot: 0 });
      g.ring({ x: C.x, y: C.y, r: 1.7, w: 2, col: P.mid, alpha: k });
    } },
    { t: T_DECREE, d: 3.0, pass: 'back', tag: 'ground', fn: (g, lt, C) => { const f = C.plantAt?.(T_DECREE + 0.02, 'W') || { x: C.x, y: C.y }; g.fracture({ x: f.x, y: f.y, lt, dur: 0.08, r: 2.4, n: 9, seed: C.seed + 4, cols: [P.core, P.mid, P.dark], life: 2.9, hot: 0.15 }); } },
    { t: T_DECREE + 0.2, d: 1.8, pass: 'split', tag: 'sparks', fn: (g, lt, C) => g.parts({ x: C.x, y: C.y, lt, n: 10, seed: C.seed + 6, shape: 'ember', radial: false, r: [0.3, 3], z: [0, 1], up: [1, 2.4], turb: 0.06, life: [0.6, 1.1], loop: 0.8, until: 1.0, size: 1, cols: [P.core, P.mid, P.deep], split: true }) },
  ],

  // his own sounds here (the pad, flash, line and lock are in live/sound.js): dry clock-like ticks for the predicted
  // steps, a reversed swell for the future, a sneaker-bite and a blade for the cut, one low tone after
  sounds: {
    'live.emperor.step': (s) => { s.noise(0.012, { type: 'bandpass', f0: 2600, q: 4, gain: 0.22, attack: 0.0005 }); s.osc('sine', 1320, 1180, 0.04, { gain: 0.05 }); return 0.06; },
    'live.emperor.future': (s) => { s.osc('sine', 330, 660, 0.5, { gain: 0.06, attack: 0.45 }); s.noise(0.5, { type: 'bandpass', f0: 600, f1: 3000, q: 2, gain: 0.04, attack: 0.45 }); return 0.52; },
    'live.emperor.cut': (s) => {
      s.noise(0.06, { type: 'bandpass', f0: 3400, f1: 1800, q: 5, gain: 0.25, attack: 0.002 });           // the sole bites
      s.sweep(6000, 900, 0.14, { gain: 0.16, q: 3, attack: 0.003 });                                     // the cut
      s.metal(2400, 0.25, { gain: 0.04, at: 0.01 });
      s.osc('sine', 92, 40, 0.5, { gain: 0.6, attack: 0.004 });
      return 0.55;
    },
    'live.emperor.settle': (s) => { s.osc('sine', 73.4, 73.4, 0.9, { gain: 0.18, attack: 0.15 }); s.osc('sine', 146.8, 146.8, 0.6, { gain: 0.05, attack: 0.2 }); [0, 0.32, 0.7].forEach((a) => s.noise(0.01, { type: 'bandpass', f0: 2200, q: 4, gain: 0.08, attack: 0.0005, at: a })); return 0.95; },
  },
};
void ev;
