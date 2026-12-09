// JOKER's live ultimate overlay (DUCKY, awakened): registered by fx.js on the page (registerUlt), never imported by the
// sim. (q14) The Awakening's own device carried into play: CARDS THROWN ABOUT, NOT DEALT. The lazy start is a hand of
// cards fanned out of his weak hand and a lime giggle off his head; every beat after it (the duck shown, thrown,
// caught) flicks a card spinning off his hand onto the court, where it lies; the make is the PUNCHLINE: a fountain of
// the deck bursting up where it ended, hanging a beat in the air and then fluttering down to lie on the court, with an
// acid flicker on the floor under it. Unlike the Dealer's cards (dealt, flat, in order, rotating in a ring) these are
// flung, tumbling, and they land where they land. No flat finish frame (impactFrames: false), no ring.
import { sat, hsh, TAU } from '../../live/kit.js';
import { card, LIVE_PAL as LP } from './live.js';

const it = (t, d, pass, fn, tag) => ({ t, d, pass, fn, tag });
const J = {};
const jnt = (C, n, b) => (C.joint ? C.joint(n, J) : null) || { x: b ? b.x : C.hx, y: b ? b.y : C.hy, z: 3.4 };

export function ULT_KIT(P) {
  // one card flicked from his weak hand to a spot on the court, then lying there (front or back of him by where it is)
  const flick = (t, k) => it(t, 1.6, 'split', (g, lt, C, b) => {
    const h0 = jnt(C, 'handW', b), a = TAU * hsh(b.seed, k, 1), r = 1.8 + 1.4 * hsh(b.seed, k, 2), u = sat(lt / 0.3);
    const tx = b.x + Math.cos(a) * r, ty = b.y + Math.sin(a) * r * 0.62;
    const x = h0.x + (tx - h0.x) * u, y = h0.y + (ty - h0.y) * u, z = u < 1 ? h0.z * (1 - u) + 1.8 * Math.sin(Math.PI * u) : 0;
    if ((g.pass === 'back') !== (y < C.hy)) return;
    card(g, x, y, z, lt * 24 + k, 5, 7, (b.seed + k) & 7, 1 - sat((lt - 1.3) / 0.3), u >= 1);
  }, 'props');
  // the giggle: lime and violet flecks off his real head
  const giggle = (t, n) => it(t, 0.4, 'split', (g, lt, C, b) => { const h = jnt(C, 'top', b); g.parts({ x: h.x, y: h.y, z: h.z, lt, n, seed: b.seed + 20, shape: 'px', speed: [2, 4.5], up: [2, 5], grav: 18, life: [0.18, 0.34], size: 1, cols: [LP.core, LP.lime, LP.green, LP.violet], split: true }); }, 'sparks');
  // an acid flicker on the floor: a violet dithered patch with a jagged lime edge, stuttering
  const acid = (t, d, r) => it(t, d, 'ground', (g, lt, C, b) => {
    const k = (1 - sat(lt / d)) * (Math.floor(lt * 30) % 3 === 1 ? 0.4 : 1);
    g.pool({ x: b.x, y: b.y, r, col: LP.purple, alpha: 0.45 * k, dither: true });
    g.ring({ x: b.x, y: b.y, r: r * 1.05, w: 1, col: LP.lime, alpha: 0.7 * k, kind: 'jagged', jag: 0.35, n: 16, seed: b.seed + Math.floor(lt * 14) });
  }, 'ground');
  // THE PUNCHLINE: the deck bursts up, hangs, flutters down and lies there
  const N = 30;
  const fountain = () => it(0, 2.2, 'split', (g, lt, C, b) => {
    const out = 1 - sat((lt - 1.85) / 0.35);
    for (let i = 0; i < N; i++) {
      const a = TAU * hsh(b.seed, i, 1), sp = 4 + 6 * hsh(b.seed, i, 2), up = 16 + 12 * hsh(b.seed, i, 3), k = 4;
      const d = (sp * (1 - Math.exp(-k * lt))) / k * 1.6;
      // up fast, the air takes it (a hang at the top), then a slow flutter down
      const zr = (up * (1 - Math.exp(-3 * lt))) / 3, fall = 5 * Math.pow(Math.max(0, lt - 0.42), 1.3);
      const z = Math.max(0, 0.6 + zr - fall), x = b.x + Math.cos(a) * d + Math.sin(lt * 6 + i) * 0.25 * sat((lt - 0.3) / 0.3), y = b.y + Math.sin(a) * d * 0.7;
      if ((g.pass === 'back') !== (y < b.y)) continue;
      card(g, x, y, z, lt * (5 + 8 * hsh(b.seed, i, 4)) + i, 5, 7, i, out, z <= 0);
    }
  }, 'props');
  return {
    stage: { dark: 0.45, pool: 42, rim: 0.7, rimCol: P.green ?? LP.green, floor: 0.25, floorCol: LP.violet },
    trail: { col: LP.violet, tint: 0.7, life: 0.24, alpha: 0.4 },
    fx: [],
    // the lazy start: the hand of cards fanned out, a giggle, the floor goes sick under him
    start: () => [acid(0, 0.5, 1.5), giggle(0, 8), it(0, 0.5, 'front', (g, lt, C, b) => {
      const h = jnt(C, 'handW', b), open = sat(lt / 0.12), a = 1 - sat((lt - 0.38) / 0.12);
      for (let i = 0; i < 5; i++) { const o = (i - 2) * 0.17 * open; card(g, h.x + o * C.m, h.y + 0.1, h.z + 0.3 - Math.abs(o) * 0.4, 0.2, 5, 7, i, a, false); }
    }, 'props')],
    // a beat: one card flicked off his hand, a short giggle
    step: () => [flick(0, 0), giggle(0, 4)],
    hit: () => [flick(0, 1), flick(0.05, 2), giggle(0, 6), acid(0, 0.3, 1.1)],
    // the make: the punchline
    finish: () => [fountain(), acid(0, 0.7, 2.4), giggle(0.02, 10), it(0, 0.16, 'front', (g, lt, C, b) => g.glint({ x: b.x, y: b.y, z: 1.2, lt, dur: 0.16, r: 6, col: LP.core, glow: LP.lime }), 'light')],
    dash: () => [it(0, 0.45, 'ground', (g, lt, C, b) => { const a = 1 - sat(lt / 0.45); g.taper({ x0: b.x1, y0: b.y1, z0: 0, x1: b.x, y1: b.y, z1: 0, w0: 3, w1: 1, cols: [LP.lime, LP.violet], alpha: a }); }, 'waves')],
    impactFrames: false,
  };
}
