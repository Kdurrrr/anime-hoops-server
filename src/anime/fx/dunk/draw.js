// fx/dunk/draw.js - shared whole-pixel helpers for the dunk fx (pixel art only: fillRect spans, flat quantized alpha,
// no gradients, no strokes). Built on fx/raster.js.
import { tri, disc, star4, line, mix, bitmap, BITMAPS } from '../raster.js';
import { SH } from './variants.js';

export const TAU = Math.PI * 2;
export const GSQ = 0.8;                       // floor shapes are squashed a little in y (the oblique view of the floor)
export const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
export const lerp = (a, b, k) => a + (b - a) * k;
export const sstep = (t) => { t = t < 0 ? 0 : t > 1 ? 1 : t; return t * t * (3 - 2 * t); };
export const easeOut = (t) => { t = t < 0 ? 0 : t > 1 ? 1 : t; return 1 - (1 - t) * (1 - t) * (1 - t); };
export const qa = (a) => (a <= 0 ? 0 : a >= 1 ? 1 : Math.round(a * 8) / 8);       // flat quantized alpha (eighths)
export { mix, tri, disc, line, star4, bitmap, BITMAPS };

// an offscreen canvas (OffscreenCanvas where there is one, else a DOM canvas); null when neither exists (headless)
export function mkCanvas(w, h) {
  try {
    if (typeof OffscreenCanvas !== 'undefined') return new OffscreenCanvas(w, h);
    if (typeof document !== 'undefined' && document.createElement) { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; }
  } catch { /* (no canvas) */ }
  return null;
}
export function ctxOf(cv) { try { const c = cv && cv.getContext && cv.getContext('2d'); if (c) c.imageSmoothingEnabled = false; return c || null; } catch { return null; } }

// a thick line in far fewer fillRects than raster.line: w x w stamps spaced w-1 apart (they still touch), axis-aligned
// lines are one rect. For the big rings and ribbons, where per-pixel stamping costs hundreds of rects.
export function tline(c, x0, y0, x1, y1, w = 1) {
  w = w < 1 ? 1 : Math.round(w);
  const dx = x1 - x0, dy = y1 - y0, adx = Math.abs(dx), ady = Math.abs(dy), o = (w - 1) >> 1;
  const n = adx > ady ? adx : ady;
  if (n < 1) { c.fillRect(Math.round(x0) - o, Math.round(y0) - o, w, w); return; }
  if (ady < 0.5) { const a = Math.round(Math.min(x0, x1)); c.fillRect(a - o, Math.round(y0) - o, Math.round(adx) + w, w); return; }
  if (adx < 0.5) { const a = Math.round(Math.min(y0, y1)); c.fillRect(Math.round(x0) - o, a - o, w, Math.round(ady) + w); return; }
  const st = w > 1 ? w - 1 : 1, steps = Math.ceil(n / st);
  for (let i = 0; i <= steps; i++) { const t = i / steps; c.fillRect(Math.round(x0 + dx * t) - o, Math.round(y0 + dy * t) - o, w, w); }
}

// even-odd polygon fill by scanlines; xs/ys in canvas pixels
const IX = new Float32Array(64);
export function fillPoly(c, xs, ys, n) {
  let y0 = 1e9, y1 = -1e9;
  for (let i = 0; i < n; i++) { if (ys[i] < y0) y0 = ys[i]; if (ys[i] > y1) y1 = ys[i]; }
  y0 = Math.round(y0); y1 = Math.round(y1);
  if (y1 - y0 > 600) return;
  for (let y = y0; y <= y1; y++) {
    const yc = y + 0.001;
    let m = 0;
    for (let i = 0, j = n - 1; i < n; j = i++) {
      const ay = ys[j], by = ys[i];
      if ((ay <= yc) !== (by <= yc) && m < 62) IX[m++] = xs[j] + ((yc - ay) * (xs[i] - xs[j])) / (by - ay);
    }
    for (let a = 1; a < m; a++) { const v = IX[a]; let b = a - 1; while (b >= 0 && IX[b] > v) { IX[b + 1] = IX[b]; b--; } IX[b + 1] = v; }
    for (let a = 0; a + 1 < m; a += 2) { const l = Math.round(IX[a]), r = Math.round(IX[a + 1]); c.fillRect(l, y, Math.max(1, r - l), 1); }
  }
}

// ---------------------------------------------------------------- fragments (crater layer 4, flying pieces, style shapes)
// s = size in px (half length), rot radians. fillStyle is set by the caller to the body colour; hi = lit-edge colour.
const KITE = [1, 0, 0.05, 0.62, -0.75, 0.12, -0.1, -0.55];
export function fragShape(c, shape, X, Y, s, rot, hi) {
  const ca = Math.cos(rot), sa = Math.sin(rot);
  if (s < 1.2) { c.fillRect(Math.round(X), Math.round(Y), 1, 1); return; }
  switch (shape) {
    case SH.PLANK: {
      const l = s, w = Math.max(1, s * 0.34);
      const ax = X + ca * l - sa * w, ay = Y + sa * l + ca * w, bx = X + ca * l + sa * w, by = Y + sa * l - ca * w;
      const cx2 = X - ca * l + sa * w, cy2 = Y - sa * l - ca * w, dx = X - ca * l - sa * w, dy = Y - sa * l + ca * w;
      tri(c, ax, ay, bx, by, cx2, cy2); tri(c, ax, ay, cx2, cy2, dx, dy);
      if (hi) { c.fillStyle = hi; line(c, ax, ay, bx, by, 1); }
      break;
    }
    case SH.CHIP: { disc(c, X, Y, s * 0.62, s * 0.62 * GSQ); if (hi) { c.fillStyle = hi; c.fillRect(Math.round(X) - 1, Math.round(Y), 3, 1); c.fillRect(Math.round(X), Math.round(Y) - 1, 1, 3); } break; }
    case SH.HEX: {
      const px = IXY[0], py = IXY[1];
      for (let i = 0; i < 6; i++) { const a = rot + (i / 6) * TAU; px[i] = X + Math.cos(a) * s * 0.8; py[i] = Y + Math.sin(a) * s * 0.8; }
      fillPoly(c, px, py, 6);
      if (hi) { c.fillStyle = hi; c.fillRect(Math.round(X), Math.round(Y), 1, 1); }
      break;
    }
    case SH.STAR: { star4(c, X, Y, s * 0.9); if (hi) { c.fillStyle = hi; c.fillRect(Math.round(X), Math.round(Y), 1, 1); } break; }
    case SH.CARD: {
      const w = s * 0.5, l = s * 0.78;
      const p = (u, v) => [X + ca * u - sa * v, Y + sa * u + ca * v];
      const A = p(-l, -w), B = p(l, -w), C = p(l, w), Dd = p(-l, w);
      tri(c, A[0], A[1], B[0], B[1], C[0], C[1]); tri(c, A[0], A[1], C[0], C[1], Dd[0], Dd[1]);
      if (hi) { c.fillStyle = hi; c.fillRect(Math.round(X), Math.round(Y), 1, 1); }
      break;
    }
    case SH.KNIFE: {                                                // a long thin blade: a narrow diamond, a lit edge, a dark grip end
      const l = s * 1.25, w = Math.max(0.8, s * 0.16);
      const tx = X + ca * l, ty = Y + sa * l, bx = X - ca * l * 0.55, by = Y - sa * l * 0.55;
      tri(c, tx, ty, X - sa * w, Y + ca * w, X + sa * w, Y - ca * w); tri(c, bx, by, X - sa * w, Y + ca * w, X + sa * w, Y - ca * w);
      if (hi) { c.fillStyle = hi; line(c, tx, ty, X - sa * w, Y + ca * w, 1); }
      c.fillStyle = '#1a1410'; line(c, bx, by, bx - ca * s * 0.35, by - sa * s * 0.35, 1);
      break;
    }
    case SH.BLOCK: {                                                // a digital block: axis-aligned square, lit top-left, dark bottom-right
      const k = Math.max(2, Math.round(s * 0.9)), x0 = Math.round(X - k / 2), y0 = Math.round(Y - k / 2), body = c.fillStyle;
      c.fillRect(x0, y0, k, k);
      if (hi) { c.fillStyle = hi; c.fillRect(x0, y0, k, 1); c.fillRect(x0, y0, 1, k); }
      const ga = c.globalAlpha; c.fillStyle = '#000000'; c.globalAlpha = ga * 0.5; c.fillRect(x0 + 1, y0 + k - 1, k - 1, 1); c.fillRect(x0 + k - 1, y0 + 1, 1, k - 1); c.globalAlpha = ga;
      c.fillStyle = body;
      break;
    }
    case SH.LEAF: {
      const A = [X + ca * s, Y + sa * s], B = [X - ca * s, Y - sa * s], w = Math.max(1, s * 0.45);
      tri(c, A[0], A[1], X - sa * w, Y + ca * w, B[0], B[1]); tri(c, A[0], A[1], X + sa * w, Y - ca * w, B[0], B[1]);
      break;
    }
    default: {                                                      // SHARD: an angular kite with a lit edge
      const x0 = X + (KITE[0] * ca - KITE[1] * sa) * s, y0 = Y + (KITE[0] * sa + KITE[1] * ca) * s;
      const x1 = X + (KITE[2] * ca - KITE[3] * sa) * s, y1 = Y + (KITE[2] * sa + KITE[3] * ca) * s;
      const x2 = X + (KITE[4] * ca - KITE[5] * sa) * s, y2 = Y + (KITE[4] * sa + KITE[5] * ca) * s;
      const x3 = X + (KITE[6] * ca - KITE[7] * sa) * s, y3 = Y + (KITE[6] * sa + KITE[7] * ca) * s;
      tri(c, x0, y0, x1, y1, x2, y2); tri(c, x0, y0, x2, y2, x3, y3);
      if (hi && s > 2.2) { c.fillStyle = hi; line(c, x0, y0, x1, y1, 1); }
    }
  }
}
const IXY = [new Float32Array(8), new Float32Array(8)];

// ---------------------------------------------------------------- glyphs that flip like a card (Jackpot's symbols)
export function glyphFlip(c, name, X, Y, k, phase) {
  const rows = BITMAPS[name];
  if (!rows) return;
  const sx = Math.cos(phase), aw = Math.max(1, Math.round(k * Math.abs(sx))), W = rows[0].length * k, H = rows.length * k;
  for (let j = 0; j < rows.length; j++) {
    const r = rows[j];
    for (let i = 0; i < r.length; i++) if (r.charCodeAt(i) === 35) c.fillRect(Math.round(X - (W * Math.abs(sx)) / 2 + i * k * Math.abs(sx)), Math.round(Y - H / 2 + j * k), aw, k);
  }
}

// ---------------------------------------------------------------- dust puffs: baked once, drawn as one drawImage
// A puff = three overlapping lobes with a dithered rim; 4 rotations, 7 sizes, per colour. null when there is no canvas.
const PUFFS = new Map();
const SIZES_PX = [3, 5, 7, 10, 14, 19, 26];
export const puffSizeIdx = (r) => { for (let i = 0; i < SIZES_PX.length; i++) if (r <= SIZES_PX[i]) return i; return SIZES_PX.length - 1; };
export function puff(col, idx, rot) {
  const key = col + idx + '/' + (rot & 3);
  let p = PUFFS.get(key);
  if (p !== undefined) return p;
  const r = SIZES_PX[idx], S = r * 2 + 4;
  const cv = mkCanvas(S, S), c = ctxOf(cv);
  if (!c) { PUFFS.set(key, null); return null; }
  c.fillStyle = col;
  const cx = S / 2, cy = S / 2, a0 = ((rot & 3) / 4) * TAU * 0.5;
  // three lobes: a half-alpha shell, then a solid core (disc spans: a few dozen fillRects, not a pixel loop)
  for (let pass = 0; pass < 2; pass++) {
    c.globalAlpha = pass ? 1 : 0.5;
    for (let l = 0; l < 3; l++) {
      const a = a0 + (l / 3) * TAU, lx = cx + Math.cos(a) * r * 0.32, ly = cy + Math.sin(a) * r * 0.32, lr = r * 0.7 * (pass ? 0.78 : 1);
      disc(c, lx, ly, lr, lr);
    }
  }
  c.globalAlpha = 1;
  if (PUFFS.size > 160) PUFFS.clear();
  PUFFS.set(key, cv);
  return cv;
}
export const puffPx = (idx) => SIZES_PX[idx] * 2 + 4;
export function clearPuffs() { PUFFS.clear(); }
