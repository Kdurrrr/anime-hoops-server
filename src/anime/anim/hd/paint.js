// anim/hd/paint.js - vector drawing primitives for the HD cinematic layer (Agent 12). Anti-aliased canvas paths:
// tapered strokes, smooth closed shapes, inked fills with variable-weight line art, hard-edged cel shadows, rim light,
// additive glows and screentone. Every function takes the 2D context first and restores what it changes.
import { cached, rgba, rgb, clamp, lerp } from './core.js';

export const TAU = Math.PI * 2;

// ---------------------------------------------------------------- paths
// polygon from [[x, y], ...]
export function poly(g, pts, close = true) {
  if (!pts.length) return;
  g.moveTo(pts[0][0], pts[0][1]);
  for (let i = 1; i < pts.length; i++) g.lineTo(pts[i][0], pts[i][1]);
  if (close) g.closePath();
}
// a smooth curve through points (Catmull-Rom as cubic beziers); closed or open; tension k (0.5 default)
export function spline(g, pts, close = true, k = 0.5, move = true) {
  const n = pts.length;
  if (n < 2) return;
  const P = (i) => (close ? pts[(i + n) % n] : pts[clamp(i, 0, n - 1)]);
  if (move) g.moveTo(pts[0][0], pts[0][1]);
  const last = close ? n : n - 1;
  for (let i = 0; i < last; i++) {
    const p0 = P(i - 1), p1 = P(i), p2 = P(i + 1), p3 = P(i + 2), f = k / 3;
    g.bezierCurveTo(p1[0] + (p2[0] - p0[0]) * f, p1[1] + (p2[1] - p0[1]) * f, p2[0] - (p3[0] - p1[0]) * f, p2[1] - (p3[1] - p1[1]) * f, p2[0], p2[1]);
  }
  if (close) g.closePath();
}
// sample a quadratic bezier into n+1 points
export function quadPts(x0, y0, cx, cy, x1, y1, n = 10) {
  const out = [];
  for (let i = 0; i <= n; i++) { const t = i / n, a = (1 - t) * (1 - t), b = 2 * (1 - t) * t, c = t * t; out.push([a * x0 + b * cx + c * x1, a * y0 + b * cy + c * y1]); }
  return out;
}
// a tapered stroke along a polyline: width w(u) = profile from w0 to w1 (mid bulge wm), filled as one polygon.
// With fill: its own path, filled. Without: only adds the subpath (a builder for inked / within / cel).
export function taper(g, pts, w0, w1, wm = null, fill = null) {
  const n = pts.length;
  if (n < 2) return;
  const L = [], R = [];
  for (let i = 0; i < n; i++) {
    const a = pts[Math.max(0, i - 1)], b = pts[Math.min(n - 1, i + 1)];
    let dx = b[0] - a[0], dy = b[1] - a[1];
    const d = Math.hypot(dx, dy) || 1; dx /= d; dy /= d;
    const u = i / (n - 1);
    let w = lerp(w0, w1, u);
    if (wm != null) w = u < 0.5 ? lerp(w0, wm, u * 2) : lerp(wm, w1, (u - 0.5) * 2);
    w *= 0.5;
    L.push([pts[i][0] - dy * w, pts[i][1] + dx * w]); R.push([pts[i][0] + dy * w, pts[i][1] - dx * w]);
  }
  if (fill) g.beginPath();
  g.moveTo(L[0][0], L[0][1]);
  for (let i = 1; i < n; i++) g.lineTo(L[i][0], L[i][1]);
  for (let i = n - 1; i >= 0; i--) g.lineTo(R[i][0], R[i][1]);
  g.closePath();
  if (fill) { g.fillStyle = fill; g.fill(); }
}
// a tapered quadratic stroke (lashes, strands, speed lines, cracks)
export function taperQ(g, x0, y0, cx, cy, x1, y1, w0, w1, fill, wm = null, n = 10) { taper(g, quadPts(x0, y0, cx, cy, x1, y1, n), w0, w1, wm, fill); }

// ---------------------------------------------------------------- inked shapes
// fill a shape and give it anime line art: a thicker ink on the shadow side (offset), a thin one all round.
// build(g) adds the path (no beginPath inside). o: { ink, w (line weight), off: [dx, dy] (the heavy side), alpha }
export function inked(g, build, fill, o = {}) {
  const ink = o.ink || '#0b0710', w = o.w ?? 3, off = o.off || [w * 0.35, w * 0.45];
  g.save();
  g.lineJoin = 'round'; g.lineCap = 'round'; g.strokeStyle = ink;
  if (w > 0) {
    g.beginPath(); build(g);
    g.translate(off[0], off[1]); g.lineWidth = w * 1.5; g.stroke(); g.translate(-off[0], -off[1]);
    g.lineWidth = w; g.stroke();
  }
  if (fill) { g.beginPath(); build(g); g.fillStyle = fill; g.fill(); }
  g.restore();
}
// clip to a shape, run fn (cel shadows, highlights, rim light inside the shape), restore
export function within(g, build, fn) {
  g.save(); g.beginPath(); build(g); g.clip();
  try { fn(g); } finally { g.restore(); }
}
// the canvas's own rectangle in the current local coordinates (the outer ring of an evenodd cut-out). A huge rect
// costs a software rasteriser dearly under a zoomed transform; the canvas's corners are all that is ever seen.
function frameRect(g) {
  const m = typeof g.getTransform === 'function' ? g.getTransform() : null, cv = g.canvas;
  if (!m || !cv || typeof m.inverse !== 'function') { g.rect(-1e5, -1e5, 2e5, 2e5); return; }
  const iv = m.inverse(), W = cv.width + 2, H = cv.height + 2;
  const P = (x, y) => [iv.a * x + iv.c * y + iv.e, iv.b * x + iv.d * y + iv.f];
  const a = P(-2, -2), b = P(W, -2), c = P(W, H), d = P(-2, H);
  g.moveTo(a[0], a[1]); g.lineTo(b[0], b[1]); g.lineTo(c[0], c[1]); g.lineTo(d[0], d[1]); g.closePath();
}
// a hard cel shadow: the shape shifted by (dx, dy) cut out of the shape = the band on the far side, in col
export function cel(g, build, col, dx, dy, extra = null) {
  within(g, build, () => {
    g.beginPath(); frameRect(g);
    g.translate(dx, dy); build(g); g.translate(-dx, -dy);
    g.fillStyle = col; g.fill('evenodd');
    if (extra) extra(g);
  });
}
// rim light: the crescent of the shape not covered by the shape shifted toward (dx, dy) (away from the light)
export function rim(g, build, col, dx, dy, alpha = 1, mode = 'source-over') {
  within(g, build, () => {
    g.beginPath(); frameRect(g);
    g.translate(dx, dy); build(g); g.translate(-dx, -dy);
    g.globalAlpha = alpha; g.globalCompositeOperation = mode;
    g.fillStyle = col; g.fill('evenodd');
  });
}

// ---------------------------------------------------------------- light
// an additive radial glow (no shadowBlur: a gradient)
export function glow(g, x, y, r, col, a = 1, mode = 'lighter') {
  if (!(r > 0) || a <= 0) return;
  g.save();
  g.globalCompositeOperation = mode; g.globalAlpha = clamp(a, 0, 1);
  const gr = g.createRadialGradient(x, y, 0, x, y, r);
  gr.addColorStop(0, rgba(col, 1)); gr.addColorStop(0.25, rgba(col, 0.55)); gr.addColorStop(1, rgba(col, 0));
  g.fillStyle = gr; g.fillRect(x - r, y - r, r * 2, r * 2);
  g.restore();
}
// a cached soft round sprite (pre-blurred once) drawn at any size: bokeh, embers, bloom spots
export function softSprite(col, core = null) {
  return cached(`soft:${col}:${core}`, 64, 64, (c) => {
    const gr = c.createRadialGradient(32, 32, 0, 32, 32, 32);
    gr.addColorStop(0, rgba(core || col, 1)); gr.addColorStop(0.18, rgba(col, 0.9)); gr.addColorStop(0.5, rgba(col, 0.28)); gr.addColorStop(1, rgba(col, 0));
    c.fillStyle = gr; c.fillRect(0, 0, 64, 64);
  });
}
export function sprite(g, img, x, y, r, a = 1, mode = 'lighter') {
  if (!img || r <= 0 || a <= 0) return;
  const pa = g.globalAlpha, pm = g.globalCompositeOperation;
  g.globalAlpha = clamp(a, 0, 1); g.globalCompositeOperation = mode;
  g.drawImage(img, x - r, y - r, r * 2, r * 2);
  g.globalAlpha = pa; g.globalCompositeOperation = pm;
}

// ---------------------------------------------------------------- screentone (halftone dots)
// a pattern of dots (period p px, dot radius r px) in col, cached per (col, p, r)
export function tone(g, col, p = 8, r = 2, angle = 0.4) {
  const P = Math.max(3, Math.round(p));
  const tile = cached(`tone:${col}:${P}:${r.toFixed(2)}`, P, P, (c) => {
    c.fillStyle = col;
    c.beginPath(); c.arc(P / 2, P / 2, r, 0, TAU); c.fill();
    for (const [x, y] of [[0, 0], [P, 0], [0, P], [P, P]]) { c.beginPath(); c.arc(x, y, r * 0.7, 0, TAU); c.fill(); }
  });
  if (!tile || !g.createPattern) return null;
  const pat = g.createPattern(tile, 'repeat');
  if (pat?.setTransform && typeof DOMMatrix === 'function') { const m = new DOMMatrix(); m.rotateSelf((angle * 180) / Math.PI); pat.setTransform(m); }
  return pat;
}
// fill a shape with screentone (shadow dots), graded: denser toward the 'to' point
export function toneFill(g, build, col, p, r, alpha = 1) {
  const pat = tone(g, col, p, r);
  if (!pat) return;
  g.save(); g.globalAlpha = alpha; g.beginPath(); build(g); g.fillStyle = pat; g.fill(); g.restore();
}

// ---------------------------------------------------------------- gradients
export function linGrad(g, x0, y0, x1, y1, stops) {
  const gr = g.createLinearGradient(x0, y0, x1, y1);
  for (const [o, c, a = 1] of stops) gr.addColorStop(clamp(o, 0, 1), rgba(c, a));
  return gr;
}
export function radGrad(g, x, y, r0, r1, stops) {
  const gr = g.createRadialGradient(x, y, r0, x, y, r1);
  for (const [o, c, a = 1] of stops) gr.addColorStop(clamp(o, 0, 1), rgba(c, a));
  return gr;
}
export { rgba, rgb };
