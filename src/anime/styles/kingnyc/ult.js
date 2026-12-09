// KING OF NYC's live ultimate overlay (Clutch, slot a3): registered by fx.js on the page (registerUlt), never imported
// by the sim. (q14) The finish is the Awakening's own device, not a ring: THE TRAIN. The standoff is street footwork
// on concrete - each pressure dribble a grit puff and a skid off the real feet, the cross an orange-blue swoosh at the
// real ball - and the make is the A train passing under a sidewalk grate at his feet: the windows sweep through the
// slots, shafts of their light thrown up past him, grit jumping off the steel, phones flashing round the court, two red
// tail lights running off. No flat finish frame (impactFrames: false), no ring, no radial lines.
import { sat, hsh, TAU } from '../../live/kit.js';
import { lit, grateAt, T_TRAIN, TV, TLEN, GX0, GX1, GY0, GY1 } from './live.js';

const it = (t, d, pass, fn, tag) => ({ t, d, pass, fn, tag });
const J = {};
const ballAt = (C) => (C.joint ? C.joint('ball', J) : null) || { x: C.hx, y: C.hy, z: 2.2 };
const footAt = (C, f) => (C.joint ? C.joint(f, J) : null) || { x: C.hx, y: C.hy, z: 0 };

export function ULT_KIT(P) {
  const grit = (t, d, n, o = {}) => it(t, d, 'split', (g, lt, C, b) => g.parts({ x: o.hero ? C.hx : b.x, y: o.hero ? C.hy : b.y, lt, n, seed: b.seed + (o.sd || 0), shape: 'chip', z: 0.05, speed: o.speed || [1.5, 3.5], up: o.up || [2, 4.5], grav: 24, rest: 0.3, life: [0.3, 0.55], size: [1, 1.5], spin: 12, cols: [P.concrete, P.grit, P.steelHi], shadow: true, split: true }), 'debris');
  const dust = (t, d, n) => it(t, d, 'split', (g, lt, C, b) => g.dust({ x: b.x, y: b.y, lt, n, seed: b.seed + 3, r0: [0.1, 0.3], r1: [0.8, 1.6], life: [0.3, 0.55], size: [1, 2], cols: [P.concrete, P.grit], alpha: 0.5, rise: 0.25, split: true }), 'dust');
  // a skid off the real foot, orange from the strong foot or blue from the weak one (alternating with the beat's seed)
  const skid = (t, d) => it(t, d, 'ground', (g, lt, C, b) => {
    const S = hsh(b.seed, 1) < 0.5, f = footAt(C, S ? 'footS' : 'footW'), a0 = TAU * hsh(b.seed, 2), a = 1 - sat(lt / d);
    g.taper({ x0: f.x, y0: f.y, z0: 0, x1: f.x - Math.cos(a0) * 1.5, y1: f.y - Math.sin(a0) * 0.9, z1: 0, w0: 3, w1: 1, cols: [P.core, S ? P.orange : P.sky], alpha: a });
  }, 'waves');
  // the cross: two curved strokes round the real ball, blue going out, orange coming back
  const swoosh = (t, d) => it(t, d, 'front', (g, lt, C, b) => {
    const p = ballAt(C), u = sat(lt / d), sd = hsh(b.seed, 4) < 0.5 ? 1 : -1;
    g.curved({ x: p.x, y: p.y + 0.2, z: Math.max(0.6, p.z), r: 0.9, a0: (sd > 0 ? 0.3 : Math.PI + 0.3) + u * 0.8 * sd, span: 1.4, w: 2, col: sd > 0 ? P.hot : P.sky, alpha: 1 - u });
    g.curved({ x: p.x, y: p.y + 0.2, z: Math.max(0.6, p.z), r: 1.15, a0: (sd > 0 ? 0.2 : Math.PI + 0.2) + u * 0.8 * sd, span: 1.1, w: 1, col: sd > 0 ? P.orange : P.blue, alpha: 0.8 * (1 - u) });
  }, 'energy');
  // THE TRAIN at his feet: the grate in (a short headlight first), the windows through it, out
  const train = () => [
    it(0, 0.95, 'ground', (g, lt, C, b) => { const T = T_TRAIN - 0.14 + lt, a = sat(lt / 0.08) * (1 - sat((lt - 0.75) / 0.2)); grateAt(g, C.hx, C.hy, b.seed, T, a); }, 'props'),
    it(0.14, 0.62, 'back', (g, lt, C) => {
      const T = T_TRAIN + lt;
      for (let i = 0; i < 40; i++) {
        const xa = GX0 + (i + 0.5) * ((GX1 - GX0) / 40); if (lit(T, xa) < 0.5) continue;
        if (i % 3 === 0) g.beam({ x: C.hx + xa, y: C.hy + GY0 + 0.15, z0: 0, z1: 2.2 + 1.4 * hsh(C.seed, i, 5), w: 1, cols: [P.core, P.hot], alpha: 0.45 });
        if (i % 2 === 0) g.glow(C.hx + xa, C.hy + 0.2, 0.1, 9, P.hot, 0.32, 0.5, 2);
      }
    }, 'light'),
    it(0.14, 0.9, 'split', (g, lt, C, b) => g.parts({ x: C.hx, y: C.hy + 0.2, lt, n: 20, seed: b.seed + 11, shape: 'chip', radial: false, r: [0.2, 4], rsq: 0.3, z: 0.05, speed: [0.5, 2], up: [3, 7], grav: 22, rest: 0.25, life: [0.5, 0.85], size: [1, 2], spin: 14, cols: [P.hot, P.orange, P.concrete, P.grit], shadow: true, split: true }), 'debris'),
    it(0.14 + (TLEN + GX1 - GX0 - 2) / TV - 0.04, 0.45, 'back', (g, lt, C) => {
      const x = C.hx + GX1 + 0.2 + lt * 9, a = 1 - sat(lt / 0.45);
      for (const dy of [GY0 + 0.5, GY1 - 0.5]) { g.lineW(x - 0.5, C.hy + dy, 0, x, C.hy + dy, 0, P.red, 2, a); g.glow(x, C.hy + dy, 0, 5, P.red, 0.4 * a, 0.6, 2); }
    }, 'light'),
    // the crowd you never see: phones flashing round him
    it(0.18, 0.7, 'front', (g, lt, C, b) => {
      for (let i = 0; i < 8; i++) { const t0 = hsh(b.seed, i, 3) * 0.45, a = TAU * hsh(b.seed, i, 1), r = 5.5 + 3 * hsh(b.seed, i, 2); g.glint({ x: C.hx + Math.cos(a) * r, y: C.hy + Math.sin(a) * r * 0.55, z: 4.2 + hsh(b.seed, i, 4), lt: lt - t0, dur: 0.12, r: 3, col: P.core, glow: '#cfe4ff' }); }
    }, 'light'),
  ];
  return {
    stage: { dark: 0.48, pool: 44, rim: 0.7, rimCol: P.hot, floor: 0.2, floorCol: P.orange },
    trail: { col: P.sky, tint: 0.7, life: 0.26, alpha: 0.4 },
    fx: [],
    // the standoff: grit off the concrete, a cold glint on the ball (the hesitation)
    start: () => [dust(0, 0.6, 6), grit(0, 0.5, 5, { hero: true }), it(0.05, 0.24, 'front', (g, lt, C) => { const p = ballAt(C); g.glint({ x: p.x, y: p.y, z: p.z + 0.5, lt, dur: 0.24, r: 4, col: P.core, glow: P.sky }); }, 'light')],
    // a pressure dribble: a skid and grit off the floor
    step: () => [skid(0, 0.4), grit(0, 0.45, 4, { hero: true, sd: 5 })],
    // the cross / the release: the swoosh, grit off the plant
    hit: () => [swoosh(0, 0.22), skid(0.02, 0.42), grit(0, 0.5, 5, { hero: true, sd: 7 })],
    // the make: the train under him
    finish: () => train(),
    dash: () => [it(0, 0.42, 'ground', (g, lt, C, b) => { const a = 1 - sat(lt / 0.42); g.taper({ x0: b.x1, y0: b.y1, z0: 0, x1: b.x, y1: b.y, z1: 0, w0: 3, w1: 1, cols: [P.core, P.orange], alpha: a }); g.taper({ x0: b.x1, y0: b.y1 + 0.3, z0: 0, x1: b.x, y1: b.y + 0.3, z1: 0, w0: 2, w1: 1, col: P.sky, alpha: a * 0.8 }); }, 'waves')],
    impactFrames: false,
  };
}
