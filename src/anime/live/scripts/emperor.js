// live/scripts/emperor.js - EMPEROR's Awakening, "King of the Court", with the real player.
// The idea: CONTROL. He does not strain. The picture is overexposed and then black with one red line in it; he lifts a
// hand and the court answers with thin lines to everyone on it, as if he has already seen the possession. A held
// breath. Then he lowers the hand and everything he pointed at is marked.
// Reference (docs/research/cine-vfx-breakdown.md s.4, observed): 3 frames of white overexposure, black frames, mostly
// monochrome with red used only twice, a 0.25 s black frame with one neon line, a red flood at the end, red at the feet.
// Adapted: the predictive floor lines, the lock-on marks and the standing beams are ours (the directive). No eyes.
import { TAU, ev, sat, lerp } from '../kit.js';
import { nearest } from './util.js';

const P = { core: '#fff1d6', hot: '#ffcf5a', mid: '#e0263a', deep: '#7a0f1f', dark: '#12050a', ink: '#070103', bright: '#ffcf5a' };
const T_LINE = 0.13, T_HAND = 0.5, T_STILL = 1.5, T_DECREE = 1.92;
const HOLD = 'hold';
// who the lines go to: the nearest opponents, then the rim he attacks (found once per run)
function marks(C) {
  if (C.R.marks) return C.R.marks;
  const out = nearest(C, 3).map((a) => ({ x: a.pos.x, y: a.pos.y, foe: true }));
  let h = null; try { h = C.anime.layer?.engine?.attackHoop?.(C.who); } catch { /* (no hoop) */ }
  if (h && Number.isFinite(h.x)) out.push({ x: h.x, y: h.y, hoop: true });
  while (out.length < 3) { const a = 0.6 + out.length * 2.1; out.push({ x: C.x + Math.cos(a) * 7, y: C.y + Math.sin(a) * 4 }); }
  return (C.R.marks = out);
}
const LT = [0.56, 0.74, 0.92, 1.1];                              // when each line starts to draw

export default {
  id: 'emperor', name: 'emperor.awaken', dur: 3.2, tail: 2.2, pal: P,
  title: { t: 2.25, d: 0.85, text: 'KING OF THE COURT', scale: 2, y: 0.8, pal: ['#ffffff', P.hot], bar: P.mid },

  // ---------------------------------------------------------------- the body: tall, slow, exact
  body: {
    face: [[0, 0.3], [0.45, 0, 'io'], [3.2, 0]],
    crouch: [[0, 0.1], [0.4, 0, 'io'], [T_DECREE, 0], [2.0, 0.16, 'snap'], [2.5, 0.04, 'out3'], [3.2, 0.1]],
    lf: [[0, 0], [0.5, -0.08, 'io'], [T_DECREE, -0.1], [2.0, 0.06, 'snap'], [2.6, -0.05, 'out3'], [3.2, 0]],
    nod: [[0, 0.5], [0.12, 0.85], [0.5, 0.8], [1.2, -0.12, 'io3'], [T_DECREE, -0.15], [2.0, 0.2, 'snap'], [2.6, -0.1, 'out3'], [3.2, 0.05]],
    twist: [[0, 0], [0.5, 0], [1.3, 0.12, 'io'], [T_DECREE, 0.12], [2.0, -0.1, 'snap'], [2.7, 0, 'out3']],
    wide: [[0, 0], [0.5, 0.08], [3.0, 0.08], [3.2, 0]],
    // the strong hand rises, open, to shoulder height in front of him and holds; then comes down like a verdict
    hS: [[0, [0.2, 0.5, -1.9]], [T_HAND, [0.2, 0.5, -1.9]], [1.3, [1.35, 0.3, 0.25], 'io3'], [T_DECREE - 0.04, [1.38, 0.3, 0.3]], [2.0, [0.7, 0.75, -1.7], 'snap'], [2.6, [0.35, 0.7, -1.8], 'out3'], [3.2, [0.2, 0.5, -1.9]]],
    // the weak hand goes behind the back
    hW: [[0, [0.2, 0.5, -1.9]], [0.9, [-0.55, 0.12, -1.5], 'io'], [2.7, [-0.55, 0.12, -1.5]], [3.2, [0.2, 0.5, -1.9]]],
    pS: [[0, 1]], pW: [[0, 2]],
    fS: [[0, [0.05, 0.5, 0]], [0.5, [0.12, 0.42, 0], 'io'], [3.0, [0.12, 0.42, 0]], [3.2, [0.05, 0.5, 0]]],
    fW: [[0, [-0.05, 0.5, 0]], [0.5, [-0.12, 0.42, 0], 'io'], [3.0, [-0.12, 0.42, 0]], [3.2, [-0.05, 0.5, 0]]],
    fSon: [[0, 0], [0.4, 1], [3.0, 1], [3.2, 0]], fWon: [[0, 0], [0.4, 1], [3.0, 1], [3.2, 0]],
  },

  // ---------------------------------------------------------------- the camera: one slow push and one settle
  lens: {
    z: [[0, 1], [0.03, 1.45, HOLD], [T_STILL, 1.72, 'io'], [T_DECREE - 0.02, 1.8], [T_DECREE + 0.04, 1.5, 'snap'], [2.7, 1.42, 'out3'], [3.16, 1, 'io']],
    ox: [[0, 0], [0.03, 0.06, HOLD], [T_STILL, 0.02, 'io'], [3.16, 0]],
    oy: [[0, 0], [0.03, 0.06, HOLD], [T_DECREE, 0.1], [3.16, 0]],
    roll: [[0, 0], [T_STILL, -0.7, 'io'], [T_DECREE + 0.04, 0, 'snap']],
    fz: [[0, 3.3], [T_STILL, 4.2, 'io'], [2.2, 3.4, 'out3'], [3.2, 3.3]],
  },
  shake: [{ t: T_DECREE, amp: 3.6, f: 6.5, d: 6.5, roll: 0.4 }],             // one low thud. He does not shake.

  // ---------------------------------------------------------------- light: black and white, and red when he says so
  stage: {
    col: '#050102',
    dark: [[0, 0], [0.1, 0, HOLD], [0.11, 1, HOLD], [0.42, 0.97], [0.8, 0.86, 'io'], [T_STILL, 0.9], [T_DECREE, 0.6, HOLD], [2.3, 0.8, 'out3'], [2.8, 0.66], [3.16, 0, 'io']],
    pool: [[0, 0], [0.42, 0], [0.43, 14, HOLD], [0.9, 26, 'io'], [T_STILL, 20, 'io'], [T_DECREE, 46, HOLD], [2.8, 36], [3.16, 80]],
    mono: [[0, 0], [0.1, 1, HOLD], [T_DECREE - 0.01, 1], [T_DECREE, 0, HOLD]],
    wash: { col: P.mid, a: [[T_DECREE, 0], [T_DECREE + 0.01, 0.42, HOLD], [2.45, 0.12, 'out3'], [3.0, 0]] },
    bars: [[0, 0], [0.11, 0.12, HOLD], [2.9, 0.12], [3.16, 0, 'io']],
    rimCol: P.hot, rim: [[0, 0], [0.11, 1, HOLD], [0.6, 0.7], [T_STILL, 0.9], [T_DECREE, 1, HOLD], [2.9, 0.5], [3.16, 0]],
    floorCol: P.mid, floor: [[0, 0], [T_DECREE - 0.01, 0], [T_DECREE, 0.8, HOLD], [2.5, 0.36], [3.0, 0.2], [3.2, 0]],
    floorR: [[0, 3], [T_DECREE, 6.5, HOLD], [3.2, 4]],
    vignCol: '#000000', vign: [[0, 0], [0.11, 0.85, HOLD], [2.9, 0.8], [3.16, 0]],
  },
  aura: {
    k: [[0.6, 0], [T_STILL, 0.3, 'io'], [T_DECREE - 0.01, 0.34], [T_DECREE, 1.3, HOLD], [2.5, 1.05, 'out'], [2.9, 0.8], [3.14, 0, 'io']],
    h: 19, amp: 0.7, speed: 0.75, side: 2, w: 2, cols: [P.core, P.hot, P.mid, P.mid, P.deep, P.dark, P.ink],
  },
  // three frames of overexposure; then the red comes in once, at the decree
  flash: [{ t: 0, d: 0.1, col: '#ffffff', a: 1, fade: false }, { t: T_DECREE, d: 0.05, col: '#ffffff', a: 0.9 }],
  impact: [{ t: T_DECREE + 0.05, d: 0.1, n: 22, frames: [{ bg: P.mid, sil: P.ink, others: P.ink }, { bg: '#050102', sil: P.hot, others: P.deep, lines: P.mid }] }],
  lines: [],

  cues: [
    { t: 0.0, sfx: 'live.emperor.flash', v: 0.9 },
    { t: T_LINE, sfx: 'live.emperor.line', v: 0.8 },
    { t: 0.4, sfx: 'live.emperor.pad', v: 0.8 },
    ...LT.map((t, i) => ({ t, sfx: 'live.emperor.line', v: 0.45, pitch: 1.1 + i * 0.12 })),
    ...LT.map((t, i) => ({ t: t + 0.26, sfx: 'live.emperor.lock', v: 0.5, pitch: 1 + i * 0.06 })),
    { t: T_DECREE, sfx: 'live.emperor.decree', v: 1 },
    { t: 2.3, sfx: 'live.emperor.crown', v: 0.7 },
  ],

  // ---------------------------------------------------------------- effects
  fx: [
    // -- black, and one neon line through where he stands (0.13 - 0.5)
    { t: T_LINE, d: 0.5, pass: 'back', tag: 'energy', fn: (g, lt, C) => {
      const u = sat(lt / 0.1), k = 1 - sat((lt - 0.3) / 0.2);
      g.floorLine({ x0: C.x - 30 * u, y0: C.y + 0.4, x1: C.x + 30 * u, y1: C.y + 0.4, u: 1, col: lt < 0.14 ? P.core : P.mid, w: lt < 0.14 ? 2 : 1, alpha: k, glow: P.mid });
    } },
    { t: T_LINE, d: 0.2, pass: 'front', tag: 'light', fn: (g, lt, C) => g.glint({ x: C.x, y: C.y + 0.4, z: 0, lt, dur: 0.2, r: 7, col: P.core, glow: P.mid }) },

    // -- the reading (0.5 - 1.5): a ring of measure at his feet, and a line to everyone on the court
    { t: 0.45, d: T_DECREE - 0.45, pass: 'back', tag: 'ground', fn: (g, lt, C) => {
      const a = sat(lt / 0.3);
      g.ring({ x: C.x, y: C.y, r: 1.7, w: 1, col: P.mid, alpha: a });
      g.ring({ x: C.x, y: C.y, r: 2.25, w: 1, col: P.deep, alpha: a, kind: 'dash', n: 24, frac: 0.5, rot: -lt * 0.3 });
      g.ring({ x: C.x, y: C.y, r: 2.9 * sat(lt / 0.5), w: 1, col: P.deep, alpha: a * 0.8, kind: 'poly', n: 8, rot: lt * 0.12 });
    } },
    ...LT.map((t, i) => ({ t, d: T_DECREE + 0.5 - t, pass: 'back', tag: 'energy', fn: (g, lt, C) => {
      const mk = marks(C)[i]; if (!mk) return;
      const dx = mk.x - C.x, dy = mk.y - C.y, L = Math.hypot(dx, dy) || 1, ux = dx / L, uy = dy / L, u = sat(lt / 0.22);
      const after = lt - (T_DECREE - t), k = after > 0 ? 1 - sat((after - 0.2) / 0.3) : 1, hot = after > 0 && after < 0.2;
      // the line itself, measured off in ticks, from the ring at his feet to the mark
      g.floorLine({ x0: C.x + ux * 1.7, y0: C.y + uy * 1.7 * 0.62, x1: mk.x, y1: mk.y, u, col: hot ? P.core : P.mid, w: hot ? 2 : 1, ticks: 2, node: P.hot, alpha: k, glow: P.mid });
      // and past it: where he has already decided the play goes (dashed, fainter)
      if (u >= 1) g.floorLine({ x0: mk.x, y0: mk.y, x1: mk.x + ux * 5, y1: mk.y + uy * 5, u: sat((lt - 0.22) / 0.3), col: P.deep, dash: 0.5, alpha: k * 0.9 });
    } })),
    // (the lock on each mark: a square that closes down on it and turns, once the line arrives)
    ...LT.map((t, i) => ({ t: t + 0.22, d: T_DECREE + 0.5 - t - 0.22, pass: 'split', tag: 'energy', fn: (g, lt, C) => {
      const mk = marks(C)[i]; if (!mk) return;
      const cl = sat(lt / 0.24), r = lerp(3.2, mk.hoop ? 1.0 : 1.25, 1 - (1 - cl) ** 3), after = lt - (T_DECREE - t - 0.22), k = after > 0 ? 1 - sat((after - 0.25) / 0.25) : 1;
      g.ring({ x: mk.x, y: mk.y, r, w: 1, col: after > 0 && after < 0.2 ? P.core : P.mid, alpha: k, kind: 'poly', n: 4, rot: TAU / 8 + (1 - cl) * 1.4, split: false });
      if (cl >= 1) g.ring({ x: mk.x, y: mk.y, r: r * 0.62, w: 1, col: P.hot, alpha: k * (0.6 + 0.4 * Math.sin(lt * 9)), kind: 'dash', n: 4, frac: 0.4, rot: TAU / 8 });
    } })),
    ...LT.map((t, i) => ({ t: t + 0.22, d: 0.22, pass: 'front', tag: 'light', fn: (g, lt, C) => { const mk = marks(C)[i]; if (mk) g.glint({ x: mk.x, y: mk.y, z: 0.1, lt, dur: 0.22, r: 4, col: P.hot, glow: P.mid }); } })),

    // -- the still beat (1.5 - 1.92): one glint on the open hand. Nothing else moves.
    { t: 1.56, d: 0.26, pass: 'front', tag: 'light', fn: (g, lt, C) => g.glint({ x: C.hx + C.m * 0.5, y: C.hy + 0.6, z: 5.2, lt, dur: 0.26, r: 7, col: P.core, glow: P.hot }) },
    { t: T_STILL, d: T_DECREE - T_STILL, pass: 'split', tag: 'sparks', fn: (g, lt, C) => g.parts({ x: C.x, y: C.y, lt, n: 12, seed: C.seed + 3, shape: 'vline', radial: false, r: [1.4, 1.9], z: 0, up: [2.5, 3.5], life: [0.3, 0.42], stagger: 0.12, len: 3, size: 1, cols: [P.hot, P.mid, P.deep], split: true }) },

    // -- THE DECREE (1.92): the hand comes down. Red, once.
    { t: T_DECREE, d: 0.5, pass: 'split', tag: 'waves', fn: (g, lt, C) => g.wave({ x: C.x, y: C.y, lt, dur: 0.48, r0: 1.7, r1: 12, w0: 3, w1: 1, ease: 'out3', cols: [P.core, P.hot, P.mid, P.mid, P.deep], split: true, glow: P.mid, glowA: 0.35 }) },
    { t: T_DECREE + 0.08, d: 0.5, pass: 'split', tag: 'waves', fn: (g, lt, C) => g.wave({ x: C.x, y: C.y, lt, dur: 0.48, r0: 1.7, r1: 9, w0: 1, ease: 'out3', cols: [P.hot, P.hot, P.deep], split: true }) },
    { t: T_DECREE, d: 0.4, pass: 'front', tag: 'light', fn: (g, lt, C) => { const k = 1 - sat(lt / 0.4); g.glow(C.x, C.y, 0.3, 60 * (0.5 + 0.5 * k), P.mid, 0.7 * k, 0.75, 4); } },
    // (the court keeps the mark: an eight-pointed seal burned around his feet, and red thrown out along the boards)
    { t: T_DECREE, d: 3.3, pass: 'ground', tag: 'ground', fn: (g, lt, C) => {
      const k = 1 - sat((lt - 2.2) / 1.0), u = sat(lt / 0.1);
      g.ring({ x: C.x, y: C.y, r: 2.9 * u, w: 1, col: P.deep, alpha: k, kind: 'poly', n: 8, rot: 0 });
      g.ring({ x: C.x, y: C.y, r: 2.9 * u, w: 1, col: P.deep, alpha: k, kind: 'poly', n: 8, rot: TAU / 16 });
      g.ring({ x: C.x, y: C.y, r: 1.7, w: 2, col: P.mid, alpha: k });
    } },
    { t: T_DECREE, d: 3.0, pass: 'back', tag: 'ground', fn: (g, lt, C) => g.fracture({ x: C.x, y: C.y, lt, dur: 0.1, r: 3.6, n: 14, seed: C.seed + 4, cols: [P.core, P.mid, P.dark], life: 2.9, hot: 0.2, glow: lt < 0.8 }) },
    { t: T_DECREE, d: 0.6, pass: 'split', tag: 'debris', fn: (g, lt, C) => g.parts({ x: C.x, y: C.y, z: 0.1, lt, n: 26, seed: C.seed + 5, shape: 'shard', r: [0.6, 1.6], speed: [5, 15], up: [1, 7], grav: 30, drag: 2.4, ysq: 0.62, spin: 5, life: [0.25, 0.55], size: [1, 3], cols: [P.core, P.mid, P.mid, P.deep], core: P.core, glow: P.mid, glowK: 0.6, split: true }) },
    // (beams: one stands on every mark, and eight stand around him, raised in order, not all at once)
    ...LT.map((t, i) => ({ t: T_DECREE + 0.02 + i * 0.03, d: 0.7, pass: 'split', tag: 'energy', fn: (g, lt, C) => { const mk = marks(C)[i]; if (!mk) return; if ((g.pass === 'back') !== (mk.y < C.y)) return; g.beam({ x: mk.x, y: mk.y, z0: 0, z1: 24 * sat(lt / 0.08), w: lt < 0.1 ? 5 : lt < 0.3 ? 3 : 1, cols: [P.core, P.mid], alpha: 1 - sat((lt - 0.3) / 0.4) }); } })),
    { t: T_DECREE + 0.04, d: 1.0, pass: 'split', tag: 'energy', fn: (g, lt, C) => {
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * TAU + TAU / 16, y = C.y + Math.sin(a) * 2.9 * 0.62, l2 = lt - i * 0.035; if (l2 < 0) continue;
        if ((g.pass === 'back') !== (y < C.y)) continue;
        g.beam({ x: C.x + Math.cos(a) * 2.9, y, z0: 0, z1: 15 * sat(l2 / 0.1), w: l2 < 0.12 ? 3 : 1, cols: [P.core, P.hot], alpha: 1 - sat((l2 - 0.35) / 0.4) });
      }
    } },
    // (gold, in ranks: sparks that go straight up from the seal's points and nowhere else)
    { t: T_DECREE + 0.05, d: 1.6, pass: 'split', tag: 'sparks', fn: (g, lt, C) => {
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * TAU + TAU / 16, x = C.x + Math.cos(a) * 2.9, y = C.y + Math.sin(a) * 2.9 * 0.62;
        if ((g.pass === 'back') !== (y < C.y)) continue;
        g.parts({ x, y, z: 0, lt, n: 5, seed: C.seed + 20 + i, shape: 'diamond', radial: false, r: 0.08, up: [5, 9], drag: 0.8, life: [0.5, 0.9], loop: 0.3, until: 0.9, size: [1, 2], cols: [P.core, P.hot, P.hot, P.mid], glow: P.hot, glowK: 0.5 });
      }
    } },
    { t: T_DECREE + 0.2, d: 1.8, pass: 'split', tag: 'sparks', fn: (g, lt, C) => g.parts({ x: C.x, y: C.y, lt, n: 16, seed: C.seed + 6, shape: 'ember', radial: false, r: [0.3, 3.4], z: [0, 1], up: [1.2, 3], turb: 0.06, life: [0.6, 1.1], loop: 0.8, until: 1.0, size: 1, cols: [P.core, P.hot, P.mid, P.deep], glow: P.deep, split: true }) },
  ],
};
void ev;
