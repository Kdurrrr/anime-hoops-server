// fx/prim2d.js - the shared pixel shape library (request 14 s.12): stateless drawers in SCREEN PIXELS, whole-pixel
// fills only (no strokes, no gradients, flat alpha set by the caller). Every shape is a pure function of its arguments
// (a time `t` and a `seed` where it moves or varies), so the live cinematics (pure functions of T), the dunk impact
// (analytic in its age) and the fx2 pool (prims.js) can all draw the same shapes.
//
//   taper(c, x0, y0, x1, y1, w0, w1, cols)          a thin tapered spark / blade: w0 px at the head (x0, y0) -> w1 at the
//                                                   tail; cols = one colour or [head, body, tail] along the length
//   curvedFrag(c, x, y, r, a0, span, w, sq)         a curved energy fragment: an arc sliver, thick in the middle, sharp
//                                                   at both ends (sq = y squash: 1 upright, 0.6 lying on the floor)
//   wisp(c, x, y, h, w, t, seed, cols)              an irregular smoke wisp rising h px from (x, y): curling, breaking up
//                                                   and thinning toward the top; cols [dark, mid, light]
//   digital(c, x, y, w, h, t, seed, cols, split)    a digital fragment: a pixel slab with dropped scanlines, row shifts
//                                                   that re-roll 15x a second, and a chromatic split (two offset copies)
//   seam(c, x0, y0, x1, y1, open, wpx, cols, t, seed)  a dimensional seam with apparent depth: a lens-shaped opening
//                                                   (open 0..1), a void inside, an inner wall that parallaxes, a far
//                                                   glint, a lit lip and a shadowed lip; cols [lip, wall, void, glint, shadow]
//   waveform(c, x, y, len, amp, cyc, ph, ang, w)    a musical waveform particle: a sine segment `cyc` cycles long,
//                                                   rotated to `ang`, amplitude amp px (a beat pulses amp)
//   tendril(c, rx, ry, tx, ty, o) -> [x, y]         a shared organic appendage from a root to a target: it tapers, curves
//                                                   (o.bend), goes taut (o.tension 0 slack .. 1 straight), extends and
//                                                   retracts (o.extend 0..1), and lives (o.t, o.amp); returns the tip.
//                                                   o: { w0, w1, bend, tension, extend, t, amp, freq, segs, seed,
//                                                   cols: [outline, body, light], rootR (a root bulb, px), barbs }
//   elastic(c, x0, y0, x1, y1, o)                   an elastic ribbon: overshoots and rings like a spring after o.t s
//                                                   (o.k rad/s, o.damp 1/s, o.sag px), thins as it stretches (o.rest =
//                                                   rest length px), o.w px, cols [edge, body]
//   bolt2(c, x0, y0, x1, y1, seed, disp, w, cols)   a small jagged lightning branch (midpoint displacement)
//   sring(c, X, Y, rpx, o)                          a shaped ring: circle, n-gon, star, waveform, dashed, jagged, arc,
//                                                   biased along a direction; o { w, sides, star, rot, wave: [amp, freq,
//                                                   phase], jag, gap, dash, seed, arc: [a0, a1], sq, bias: [ang, k] }
import { hash01 } from './prng.js';
import { Q } from './quality.js';
import { line, disc, tri } from './raster.js';

const TAU = Math.PI * 2;
const R = Math.round;
const h1 = (s, i) => hash01((s + Math.imul(i + 1, 7919)) | 0);

// a w x w stamped line in fewer rects (axis lines are one rect)
export function tl(c, x0, y0, x1, y1, w = 1) {
  w = w < 1 ? 1 : R(w);
  const dx = x1 - x0, dy = y1 - y0, adx = Math.abs(dx), ady = Math.abs(dy), o = (w - 1) >> 1, n = adx > ady ? adx : ady;
  if (n < 1) { c.fillRect(R(x0) - o, R(y0) - o, w, w); return; }
  if (ady < 0.5) { c.fillRect(R(Math.min(x0, x1)) - o, R(y0) - o, R(adx) + w, w); return; }
  if (adx < 0.5) { c.fillRect(R(x0) - o, R(Math.min(y0, y1)) - o, w, R(ady) + w); return; }
  if (w === 1) { line(c, x0, y0, x1, y1, 1); return; }
  const st = w - 1, steps = Math.ceil(n / st);
  for (let i = 0; i <= steps; i++) { const t = i / steps; c.fillRect(R(x0 + dx * t) - o, R(y0 + dy * t) - o, w, w); }
}

// ---------------------------------------------------------------- tapered spark
export function taper(c, x0, y0, x1, y1, w0 = 2, w1 = 1, cols = null) {
  const L = Math.hypot(x1 - x0, y1 - y0), n = Math.max(1, Math.min(8, Math.ceil(L / 3)));
  for (let i = 0; i < n; i++) {
    const s0 = i / n, s1 = (i + 1) / n, w = Math.max(1, R(w0 + (w1 - w0) * (s0 + s1) * 0.5));
    if (cols && typeof cols !== 'string') c.fillStyle = cols[Math.min(cols.length - 1, (s0 * cols.length) | 0)];
    else if (cols) c.fillStyle = cols;
    tl(c, x0 + (x1 - x0) * s0, y0 + (y1 - y0) * s0, x0 + (x1 - x0) * s1, y0 + (y1 - y0) * s1, w);
  }
}

// ---------------------------------------------------------------- curved fragment (an arc sliver)
export function curvedFrag(c, x, y, r, a0, span, w = 2, sq = 1) {
  const n = Math.max(4, Math.min(24, Math.ceil(Math.abs(span) * r * 0.7)));
  let px = x + Math.cos(a0) * r, py = y + Math.sin(a0) * r * sq;
  for (let i = 1; i <= n; i++) {
    const s = i / n, a = a0 + span * s, qx = x + Math.cos(a) * r, qy = y + Math.sin(a) * r * sq;
    tl(c, px, py, qx, qy, Math.max(1, R(w * Math.sin(Math.PI * (s - 0.5 / n)))));
    px = qx; py = qy;
  }
}

// ---------------------------------------------------------------- smoke wisp
export function wisp(c, x, y, h, w, t, seed, cols) {
  const n = Math.max(3, Math.min(14, R(h / 2.5)));
  const ph = h1(seed, 1) * TAU, curl = 0.6 + h1(seed, 2) * 0.8, lean = (h1(seed, 3) - 0.5) * 0.6;
  const a0 = c.globalAlpha;
  for (let i = 0; i < n; i++) {
    const s = i / (n - 1), yy = y - s * h;
    if (s > 0.35 && h1(seed + ((t * 6) | 0), i) < s * 0.45) continue;                      // it breaks up toward the top
    const xo = Math.sin(s * 5.5 * curl + t * 3.1 + ph) * w * 0.9 * s + lean * s * h;
    const ww = Math.max(1, w * (1 - s * 0.75) * (0.75 + 0.5 * h1(seed, i + 9)));
    c.globalAlpha = Math.round(a0 * (1 - s * 0.6) * 8) / 8;
    if (c.globalAlpha <= 0) continue;
    c.fillStyle = cols[s < 0.3 ? 0 : s < 0.7 ? 1 : Math.min(2, cols.length - 1)] || cols[0];
    c.fillRect(R(x + xo - ww / 2), R(yy), R(ww), Math.max(1, R(h / n) + 1));
  }
  c.globalAlpha = a0;
}

// ---------------------------------------------------------------- digital fragment
export function digital(c, x, y, w, h, t, seed, cols, split = 1) {
  const tick = (t * 15) | 0, W = Math.max(1, R(w)), H = Math.max(1, R(h)), X = R(x - W / 2), Y = R(y - H / 2);
  const a0 = c.globalAlpha;
  if (split > 0 && cols.length > 2 && !Q.reducedDistort) {                                    // the chromatic split (off with reduced distortion)
    c.globalAlpha = a0 * 0.75;
    c.fillStyle = cols[1]; c.fillRect(X - split, Y, W, H);
    c.fillStyle = cols[2]; c.fillRect(X + split, Y, W, H);
    c.globalAlpha = a0;
  }
  c.fillStyle = cols[0];
  for (let j = 0; j < H; j++) {
    const k = h1(seed + tick * 31, j);
    if (H > 2 && k < 0.18) continue;                                                          // a dropped scanline
    const sh = k > 0.86 ? (k > 0.93 ? 1 : -1) * Math.max(1, R(W * 0.25)) : 0;                // a shifted row
    c.fillRect(X + sh, Y + j, W, 1);
  }
}

// ---------------------------------------------------------------- dimensional seam
const SW = new Float32Array(40);
export function seam(c, x0, y0, x1, y1, open, wpx, cols, t = 0, seed = 0) {
  if (open <= 0) return;
  const dx = x1 - x0, dy = y1 - y0, L = Math.hypot(dx, dy) || 1, nx = -dy / L, ny = dx / L;
  const n = Math.max(4, Math.min(38, R(L / 3))), hw = wpx * open * 0.5;
  // the lens profile with a jagged edge (the same jag on both lips: a tear, not a smooth slot)
  for (let i = 0; i <= n; i++) { const s = i / n; SW[i] = hw * Math.pow(Math.sin(Math.PI * s), 0.8) * (1 + (h1(seed, i) - 0.5) * 0.4); }
  const lit = nx * -0.62 + ny * -0.78 > 0 ? 1 : -1;            // which lip faces the light (up-left)
  for (let i = 1; i <= n; i++) {
    const s0 = (i - 1) / n, s1 = i / n, w0 = SW[i - 1], w1 = SW[i];
    const px = x0 + dx * s0, py = y0 + dy * s0, qx = x0 + dx * s1, qy = y0 + dy * s1;
    // the void between the lips
    c.fillStyle = cols[2];
    tri(c, px + nx * w0, py + ny * w0, qx + nx * w1, qy + ny * w1, qx - nx * w1, qy - ny * w1);
    tri(c, px + nx * w0, py + ny * w0, qx - nx * w1, qy - ny * w1, px - nx * w0, py - ny * w0);
    // the inner wall: a band hugging the shadow lip that drifts slowly (parallax = depth)
    if (w1 >= 1.5 && cols[1]) { const par = -lit * (0.45 + 0.2 * Math.sin(t * 2 + s1 * 4)); c.fillStyle = cols[1]; tl(c, px + nx * w0 * par, py + ny * w0 * par, qx + nx * w1 * par, qy + ny * w1 * par, w1 >= 4 ? 2 : 1); }
    // a far glint deep inside (the other side of the seam)
    if (w1 >= 3 && cols[3]) { const q = lit * (0.1 + 0.12 * Math.sin(t * 3 + s1 * 9)); c.fillStyle = cols[3]; tl(c, px + nx * w0 * q, py + ny * w0 * q, qx + nx * w1 * q, qy + ny * w1 * q, 1); }
    // the lit lip and the shadowed lip
    c.fillStyle = cols[0]; tl(c, px + nx * w0 * lit, py + ny * w0 * lit, qx + nx * w1 * lit, qy + ny * w1 * lit, 1);
    if (cols[4]) { c.fillStyle = cols[4]; tl(c, px - nx * (w0 + 1) * lit, py - ny * (w0 + 1) * lit, qx - nx * (w1 + 1) * lit, qy - ny * (w1 + 1) * lit, 1); }
  }
}

// ---------------------------------------------------------------- waveform particle
export function waveform(c, x, y, len, amp, cyc = 1.5, ph = 0, ang = 0, w = 1) {
  const n = Math.max(4, Math.min(40, R(len))), ca = Math.cos(ang), sa = Math.sin(ang);
  let px = 0, py = 0;
  for (let i = 0; i <= n; i++) {
    const s = i / n, u = (s - 0.5) * len, env = Math.sin(Math.PI * s), v = Math.sin(s * cyc * TAU + ph) * amp * env;
    const qx = x + ca * u - sa * v, qy = y + sa * u + ca * v;
    if (i) tl(c, px, py, qx, qy, w);
    px = qx; py = qy;
  }
}

// ---------------------------------------------------------------- organic appendage
const TP = [0, 0];
export function tendril(c, rx, ry, tx, ty, o = {}) {
  const ext = Math.max(0, Math.min(1, o.extend ?? 1)), segs = Math.max(4, Math.min(24, o.segs || 12));
  const dx = (tx - rx) * ext, dy = (ty - ry) * ext, L = Math.hypot(dx, dy);
  if (L < 0.5) { TP[0] = rx; TP[1] = ry; return TP; }
  const nx = -dy / L, ny = dx / L, slack = 1 - Math.max(0, Math.min(1, o.tension ?? 0.4));
  const bend = (o.bend ?? 0.3) * L * slack, amp = (o.amp ?? 2) * slack, fr = o.freq ?? 2.2, t = o.t || 0, sd = o.seed | 0;
  const w0 = o.w0 ?? 4, w1 = o.w1 ?? 1, cols = o.cols || ['#101018', '#3a3048', '#8a80b0'];
  const P = (s, out) => {
    // a bow (bend), a travelling wave that grows toward the tip (life), the tip lags (retraction curls it)
    const bow = Math.sin(Math.PI * s) * bend, wv = Math.sin(s * fr * TAU - t * 6 + h1(sd, 1) * TAU) * amp * s, curl = (1 - ext) * s * s * L * 0.35;
    out[0] = rx + dx * s + nx * (bow + wv + curl); out[1] = ry + dy * s + ny * (bow + wv + curl);
  };
  const A = [0, 0], B = [0, 0];
  // three passes: dark outline, body, a lit spine on the upper side (volume)
  for (let pass = 0; pass < 3; pass++) {
    c.fillStyle = cols[pass];
    P(0, A);
    for (let i = 1; i <= segs; i++) {
      const s = i / segs;
      P(s, B);
      const w = w0 + (w1 - w0) * Math.pow(s, 0.8), ww = pass === 0 ? w + 2 : pass === 1 ? w : Math.max(1, w * 0.3);
      if (pass === 2 && w < 2) { A[0] = B[0]; A[1] = B[1]; continue; }
      const oy = pass === 2 ? -Math.max(0, R(w * 0.25)) : 0;
      tl(c, A[0], A[1] + oy, B[0], B[1] + oy, Math.max(1, R(ww)));
      if (pass === 1 && o.barbs && i % 3 === 0 && s < 0.85) { const bl = w * 1.6, sg = i & 4 ? 1 : -1; c.fillStyle = cols[0]; tl(c, B[0], B[1], B[0] + nx * bl * sg + dx / L * bl, B[1] + ny * bl * sg + dy / L * bl, 1); c.fillStyle = cols[1]; }
      A[0] = B[0]; A[1] = B[1];
    }
  }
  if (o.rootR) { c.fillStyle = cols[0]; disc(c, rx, ry + 1, o.rootR + 1, (o.rootR + 1) * 0.6); c.fillStyle = cols[1]; disc(c, rx, ry, o.rootR, o.rootR * 0.6); }
  TP[0] = B[0]; TP[1] = B[1];
  return TP;
}

// ---------------------------------------------------------------- elastic ribbon
export function elastic(c, x0, y0, x1, y1, o = {}) {
  const dx = x1 - x0, dy = y1 - y0, L = Math.hypot(dx, dy) || 1, nx = -dy / L, ny = dx / L;
  const t = Math.max(0, o.t || 0), k = o.k ?? 26, damp = o.damp ?? 5, sag = o.sag ?? 6;
  const osc = Math.exp(-damp * t) * Math.cos(k * t), rest = o.rest || L, stretch = Math.max(0.4, L / rest);
  const w = Math.max(1, (o.w ?? 3) / Math.sqrt(stretch)), n = Math.max(6, Math.min(30, R(L / 3))), cols = o.cols || ['#7a2050', '#ff6aa8'];
  let px = x0, py = y0;
  for (let i = 1; i <= n; i++) {
    const s = i / n, d = Math.sin(Math.PI * s) * sag * osc + Math.sin(TAU * s) * sag * 0.3 * osc * Math.sin(k * 1.7 * t);
    const qx = x0 + dx * s + nx * d, qy = y0 + dy * s + ny * d, ww = Math.max(1, R(w * (0.6 + 0.4 * Math.sin(Math.PI * s))));
    c.fillStyle = cols[0]; tl(c, px, py + 1, qx, qy + 1, ww);
    c.fillStyle = cols[1]; tl(c, px, py, qx, qy, Math.max(1, ww - 1));
    px = qx; py = qy;
  }
}

// ---------------------------------------------------------------- a small lightning branch
const BX = new Float32Array(17), BY = new Float32Array(17);
export function bolt2(c, x0, y0, x1, y1, seed, disp = 0.22, w = 1, cols = null) {
  const n = 16;
  BX[0] = x0; BY[0] = y0; BX[n] = x1; BY[n] = y1;
  let step = n, amp = Math.hypot(x1 - x0, y1 - y0) * disp;
  while (step > 1) {
    const half = step >> 1;
    for (let i = half; i < n; i += step) {
      const nx = -(BY[i + half] - BY[i - half]), ny = BX[i + half] - BX[i - half], nl = Math.hypot(nx, ny) || 1, k = (h1(seed, i * 7 + step) - 0.5) * 2 * amp;
      BX[i] = (BX[i - half] + BX[i + half]) / 2 + (nx / nl) * k; BY[i] = (BY[i - half] + BY[i + half]) / 2 + (ny / nl) * k;
    }
    step = half; amp *= 0.55;
  }
  if (cols) c.fillStyle = cols[1] || cols[0];
  for (let i = 0; i < n; i++) tl(c, BX[i], BY[i], BX[i + 1], BY[i + 1], w + (cols && i < n * 0.6 ? 1 : 0));
  if (cols && cols[0]) { c.fillStyle = cols[0]; for (let i = 0; i < n; i++) tl(c, BX[i], BY[i], BX[i + 1], BY[i + 1], 1); }
}

// ---------------------------------------------------------------- shaped ring
const RX = new Float32Array(200), RY = new Float32Array(200);
export function sring(c, X, Y, rpx, o = {}) {
  if (!(rpx >= 0.5)) return 0;
  const sides = o.sides || 0, rot = o.rot || 0, sq = o.sq ?? 0.8, w = Math.max(1, R(o.w ?? 1)), seed = o.seed | 0;
  let n = 0;
  if (sides >= 3) {
    // corners (a star alternates between rpx and rpx * star), each edge subdivided so gaps and waves still work
    const nv = o.star ? sides * 2 : sides, sub = Math.max(1, Math.min(8, R((rpx * TAU) / nv / 5)));
    for (let v = 0; v < nv && n < 196; v++) {
      const a1 = rot + (v / nv) * TAU, a2 = rot + ((v + 1) / nv) * TAU, r1 = o.star && v & 1 ? rpx * o.star : rpx, r2 = o.star && !(v & 1) ? rpx * o.star : rpx;
      const ax = Math.cos(a1) * r1, ay = Math.sin(a1) * r1, bx = Math.cos(a2) * r2, by = Math.sin(a2) * r2;
      for (let s = 0; s < sub && n < 196; s++) { RX[n] = ax + (bx - ax) * (s / sub); RY[n] = ay + (by - ay) * (s / sub); n++; }
    }
  } else {
    const a0 = o.arc ? o.arc[0] : 0, a1 = o.arc ? o.arc[1] : TAU;
    n = Math.max(10, Math.min(o.arc ? 199 : 196, R(Math.abs(a1 - a0) * rpx * 0.55)));
    for (let i = 0; i < n + (o.arc ? 1 : 0); i++) { const a = a0 + ((a1 - a0) * i) / n; RX[i] = Math.cos(a) * rpx; RY[i] = Math.sin(a) * rpx; }
    if (o.arc) n++;
  }
  // modulate: a waveform, jag, a directional bias
  for (let i = 0; i < n; i++) {
    const a = Math.atan2(RY[i], RX[i]);
    let m = 1;
    if (o.wave) m *= 1 + o.wave[0] * Math.sin(a * o.wave[1] + (o.wave[2] || 0));
    if (o.jag) m *= 1 + o.jag * (h1(seed, i) - 0.5) * 2;
    if (o.bias) { const bc = Math.cos(a - o.bias[0]); m *= 1 + o.bias[1] * (bc > 0 ? bc * bc : 0); }
    RX[i] *= m; RY[i] *= m;
  }
  const closed = !o.arc;
  let drawn = 0;
  for (let i = 0; i < (closed ? n : n - 1); i++) {
    const j = (i + 1) % n;
    if (o.gap && h1(seed + 101, i) < o.gap) continue;
    if (o.dash && ((i / o.dash) | 0) & 1) continue;
    tl(c, X + RX[i], Y + RY[i] * sq, X + RX[j], Y + RY[j] * sq, w);
    drawn++;
  }
  return drawn;
}
