// LUH's shared bass drawings (q14), used by his live Awakening (live.js) and his live ultimate (ult.js). Pure draw
// functions on the live kit's `g` (world feet; no state, no randomness beyond the seeded hash): sound made visible.
//   spectrum  a spectrum analyser standing on the floor in a straight line (lime bars, white caps, black outline and
//             gaps, a shadow), each bar its own frequency: the low bars swing slow and tall, the high ones fast and short
//   scope     an oscilloscope trace: one horizontal line through the frame at a height, a decaying bass wave on it
//   thump     a bass pressure DIAMOND on the floor (a square speaker pulse, a thick translucent body, a bright leading
//             edge, a black outer contour) - his bass is square, never a round ring
//   car       the black car in the dark behind him: a body with volume and a shadow, a silver roof line, two red tail
//             lights and their pool on the floor; it squats on the bass (suspension)
import { sat, hsh } from '../../live/kit.js';

export const LP = { core: '#f5f7ff', violet: '#d24cff', purple: '#9d49f5', lime: '#c8ff38', black: '#111115', silver: '#acb0c2', red: '#ff3b3b', ink: '#07060a', gold: '#e0a838' };

// n bars from x0 to x1 (feet) on the floor line y; k: overall height 0..1; lt: clock; beat: 0..1 kick envelope
export function spectrum(g, o) {
  const c = g.c, n = o.n || 20, k = o.k ?? 1; if (k <= 0.02) return;
  for (let i = 0; i < n; i++) {
    const u = i / (n - 1), x = o.x0 + (o.x1 - o.x0) * u, px = Math.round(g.X(x)), py = Math.round(g.Y(o.y, 0));
    const low = 1 - u, f = 3 + u * 14, wob = Math.abs(Math.sin(o.lt * f + hsh(o.seed | 0, i) * 6.283));
    const h = Math.round(((4 + 30 * low + 8 * u) * (0.35 + 0.65 * wob) * (0.4 + 0.6 * (o.beat ?? 0.5)) + 3) * k);
    if (h < 2) continue;
    c.globalAlpha = 0.35 * k; c.fillStyle = LP.ink; c.fillRect(px - 2, py, 6, 2);                     // its shadow
    c.globalAlpha = 1; c.fillStyle = LP.black; c.fillRect(px - 3, py - h - 1, 6, h + 1);
    c.fillStyle = o.col || LP.lime; c.fillRect(px - 2, py - h, 4, h);
    c.fillStyle = LP.core; c.fillRect(px - 2, py - h, 4, 1);
    c.fillStyle = LP.black; for (let j = 4; j < h; j += 4) c.fillRect(px - 2, py - j, 4, 1);
  }
  c.globalAlpha = 1;
}

// a horizontal trace at (x, y, z) spanning +-half feet: amp px, decaying wave; cols [core, main, contour]
export function scope(g, o) {
  const c = g.c, a = o.alpha ?? 1; if (a <= 0.02) return;
  const x0 = g.X(o.x - o.half), x1 = g.X(o.x + o.half), y = g.Y(o.y, o.z), n = Math.max(8, Math.round((x1 - x0) / 2));
  const cols = o.cols || [LP.core, LP.lime, LP.black];
  for (let pass = 2; pass >= 0; pass--) {
    c.globalAlpha = Math.round(a * (pass === 2 ? 0.8 : 1) * 8) / 8; c.fillStyle = cols[pass];
    let pyv = null;
    for (let i = 0; i <= n; i++) {
      const u = i / n, X = x0 + (x1 - x0) * u, env = Math.sin(Math.PI * u) * (1 - 0.6 * Math.abs(u - 0.5)), v = Math.sin(u * (o.cyc ?? 9) * 6.283 + o.ph) * o.amp * env;
      const Y = Math.round(y + v);
      if (pyv != null) { const lo = Math.min(Y, pyv), hi = Math.max(Y, pyv); c.fillRect(Math.round(X) - (pass === 2 ? 1 : 0), lo - (pass === 2 ? 1 : 0), pass === 2 ? 4 : pass === 1 ? 2 : 1, hi - lo + (pass === 2 ? 3 : 1)); }
      pyv = Y;
    }
  }
  c.globalAlpha = 1;
}

// a square pressure pulse on the floor (a diamond seen from above): r0 -> r1 ft over dur
export function thump(g, o) {
  const u = sat(o.lt / o.dur); if (u >= 1) return;
  const e = 1 - Math.pow(1 - u, 3), r = o.r0 + (o.r1 - o.r0) * e, a = (1 - u) * (o.alpha ?? 1), w = Math.max(1, Math.round((o.w ?? 4) * (1 - u * 0.7)));
  const rot = o.rot ?? Math.PI / 4;
  g.ring({ x: o.x, y: o.y, r: r + 0.12, w: w + 2, col: LP.black, alpha: a * 0.8, kind: 'poly', n: 4, rot });
  g.ring({ x: o.x, y: o.y, r, w, col: o.col || LP.purple, alpha: a * 0.55, kind: 'poly', n: 4, rot });
  g.ring({ x: o.x, y: o.y, r: r - 0.02, w: 1, col: o.edge || LP.core, alpha: a, kind: 'poly', n: 4, rot });
}

// the car behind him (cx, cy floor feet; bounce: ft of squat; k: fade)
export function car(g, cx, cy, k, bounce = 0) {
  if (k <= 0.02) return;
  const c = g.c, x0 = Math.round(g.X(cx - 3.2)), x1 = Math.round(g.X(cx + 3.2)), sq = bounce;
  const yb = Math.round(g.Y(cy, 0.35 - sq * 0.3)), yt = Math.round(g.Y(cy, 1.6 - sq)), yr = Math.round(g.Y(cy - 1.6, 2.3 - sq));
  g.pool({ x: cx, y: cy + 0.4, r: 3.6, col: LP.ink, alpha: 0.5 * k, dither: true });                     // the shadow
  g.pool({ x: cx, y: cy + 1.4, r: 3.2, col: LP.red, alpha: 0.2 * k, dither: true });                     // the lights' pool
  c.globalAlpha = k; c.fillStyle = '#050507'; c.fillRect(x0, yr, x1 - x0, yb - yr);
  c.fillStyle = LP.black; c.fillRect(x0 + 1, yt, x1 - x0 - 2, yb - yt);
  c.fillStyle = '#1c1c24'; c.fillRect(x0 + 1, yt, x1 - x0 - 2, 2);                                       // the trunk lid's lit edge
  c.fillStyle = LP.silver; c.fillRect(x0 + 3, yr, x1 - x0 - 6, 1);
  c.fillStyle = '#0a0a0e'; c.fillRect(x0 + 2, yb - 3, x1 - x0 - 4, 3);                                    // the bumper
  for (const s of [-1, 1]) {
    const lx = Math.round(g.X(cx + s * 2.4)) - 3, ly = Math.round(g.Y(cy, 1.05 - sq * 0.8));
    c.fillStyle = LP.red; c.fillRect(lx, ly, 7, 3); c.fillStyle = '#ffd0d0'; c.fillRect(lx + 2, ly + 1, 3, 1);
    g.glow(cx + s * 2.4, cy, 1.05, 9, LP.red, 0.45 * k, 0.6, 3);
  }
  c.globalAlpha = 1;
}
