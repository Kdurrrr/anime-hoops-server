// REFEREE's live ultimate overlay (3-STEP SHOT, awakened): registered by fx.js on the page (registerUlt), never imported
// by the sim. (q14) The Awakening's own grammar carried into play: the OFFICIAL'S COUNT. The whistle hangs on its
// lanyard on his real chest the whole move; each of the three steps leaves a white tally stroke chalked on the floor
// at his real foot (one, two, three - the travel he is allowed); the gather paints a short black-and-white stripe at
// his feet; and the make is the CALL: the whistle up to his mouth, a waveform blown out of it, a band of referee
// stripes sweeping out across the floor both ways from him and the three tallies struck through. No flat finish frame
// (impactFrames: false), no ring, no gavel, no pillars.
import { sat } from '../../live/kit.js';
import { whistle, LIVE_PAL as LP } from './live.js';

const it = (t, d, pass, fn, tag) => ({ t, d, pass, fn, tag });
const J = {};
const jnt = (C, n, b) => (C.joint ? C.joint(n, J) : null) || { x: b ? b.x : C.hx, y: b ? b.y : C.hy, z: 3.2 };

// a band of black and white blocks on the floor centred on (cx, cy), half-length `half` ft, 0.5 ft blocks
function band(g, cx, cy, half, hh, a) {
  if (a <= 0.02 || half <= 0) return;
  const c = g.c, n = Math.ceil(half / 0.5), Y0 = Math.round(g.Y(cy - hh, 0)), Y1 = Math.round(g.Y(cy + hh, 0));
  c.globalAlpha = Math.round(a * 8) / 8;
  for (let i = -n; i < n; i++) {
    const x0 = cx + i * 0.5, X0 = Math.round(g.X(Math.max(cx - half, x0))), X1 = Math.round(g.X(Math.min(cx + half, x0 + 0.5)));
    if (X1 <= X0) continue;
    c.fillStyle = (i & 1) ? '#f0f0ec' : '#101012'; c.fillRect(X0, Y0, X1 - X0, Math.max(1, Y1 - Y0));
  }
  c.globalAlpha = 1;
}

export function ULT_KIT(P) {
  // a tally stroke chalked on the floor at the foot he just stepped with
  const tally = (t, d) => it(t, d, 'ground', (g, lt, C, b) => {
    const f = jnt(C, (b.seed & 1) ? 'footS' : 'footW', b), u = sat(lt / 0.06), a = 1 - sat((lt - d + 0.25) / 0.25);
    g.lineW(f.x + 0.4, f.y - 0.45, 0, f.x + 0.4 + 0.1 * u, f.y - 0.45 + 0.9 * u, 0, LP.core, 2, a);
  }, 'ground');
  return {
    stage: { dark: 0.4, pool: 44, rim: 0.8, rimCol: '#ffffff', floor: 0.2, floorCol: '#ffffff' },
    trail: { col: '#9a9a9e', tint: 0.8, life: 0.3, alpha: 0.35 },
    // the whistle on his chest through the whole move
    fx: [{ t: 0, pass: 'front', tag: 'props', fn: (g, lt, C) => { if (C.env > 0.03) whistle(g, C, 0, C.env); } }],
    start: () => [tally(0, 1.4), it(0, 0.18, 'front', (g, lt, C, b) => { const h = jnt(C, 'head', b); g.waveform({ x: h.x + C.m * (0.6 + lt * 8), y: h.y + 0.12, z: h.z - 0.25, len: 10, amp: 2, cyc: 3, ph: lt * 40, ang: C.m > 0 ? 0 : Math.PI, w: 1, col: LP.core, alpha: 1 - lt / 0.18 }); }, 'waves')],
    step: () => [tally(0, 1.4)],
    // the gather: a short stripe painted at his feet, snapping out
    hit: () => [it(0, 0.6, 'ground', (g, lt, C, b) => band(g, b.x, b.y + 0.5, 1.6 * sat(lt / 0.08), 0.25, 0.85 * (1 - sat((lt - 0.35) / 0.25))), 'ground')],
    // the make: the call
    finish: () => [
      it(0, 1.1, 'ground', (g, lt, C, b) => band(g, C.hx, C.hy + 0.6, 7 * Math.pow(sat(lt / 0.3), 0.6), 0.45, 0.8 * (1 - sat((lt - 0.8) / 0.3))), 'ground'),
      it(0, 0.5, 'front', (g, lt, C) => whistle(g, C, 0.4, 1 - sat((lt - 0.42) / 0.08)), 'props'),
      it(0.02, 0.5, 'front', (g, lt, C, b) => {
        const h = jnt(C, 'head', b);
        for (let i = 0; i < 3; i++) { const u = ((lt * 2.4 + i / 3) % 1); g.waveform({ x: h.x + C.m * (0.7 + u * 4), y: h.y + 0.12, z: h.z - 0.25, len: 10 + 6 * u, amp: 3 - u, cyc: 4, ph: i, ang: C.m > 0 ? 0 : Math.PI, w: 1, col: LP.core, alpha: 0.9 * (1 - u) * (1 - sat((lt - 0.4) / 0.1)) }); }
      }, 'waves'),
      // the three tallies, struck through
      it(0.06, 1.0, 'ground', (g, lt, C) => {
        const x = C.hx - C.m * 1.6, y = C.hy + 1.4, a = 1 - sat((lt - 0.75) / 0.25), u = sat((lt - 0.12) / 0.1);
        for (let i = 0; i < 3; i++) g.lineW(x + i * 0.35, y - 0.45, 0, x + i * 0.35 + 0.1, y + 0.45, 0, LP.core, 2, a * sat((lt - i * 0.04) / 0.04));
        if (u > 0) g.lineW(x - 0.25, y + 0.25, 0, x - 0.25 + 1.35 * u, y - 0.25 * u + 0.25 * (1 - u), 0, LP.core, 2, a);
      }, 'ground'),
    ],
    dash: () => [it(0, 0.4, 'ground', (g, lt, C, b) => { const a = 1 - sat(lt / 0.4); g.taper({ x0: b.x1, y0: b.y1, z0: 0, x1: b.x, y1: b.y, z1: 0, w0: 2, w1: 1, cols: [LP.core, LP.silver], alpha: a }); }, 'waves')],
    impactFrames: false,
  };
}
