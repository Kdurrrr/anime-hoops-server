// anim/util.js - small shared pieces for the anim module (Agent 09): easing, the anime.fx settings, a pixel raster
// in "cells" (a k x k block per art pixel) and the Bayer dither. Nothing here allocates per frame.

export const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
export const lerp = (a, b, t) => a + (b - a) * t;
export const smooth = (t) => { t = clamp(t, 0, 1); return t * t * (3 - 2 * t); };
export const easeOut = (t) => { t = clamp(t, 0, 1); return 1 - (1 - t) * (1 - t) * (1 - t); };
export const easeIn = (t) => { t = clamp(t, 0, 1); return t * t * t; };
export const wrapAng = (a) => Math.atan2(Math.sin(a), Math.cos(a));

// ---------------------------------------------------------------- settings: localStorage['anime.fx']
// { quality, reducedMotion, reducedFlash, shake, volume, mute } (CONTRACTS.md s.11). Re-read at most twice a
// second, and at once when another tab writes it.
const FX = { quality: 'high', reducedMotion: false, reducedFlash: false, shake: true };
let fxRead = -1e9;
export function fxSettings(now = performance.now()) {
  if (now - fxRead < 500) return FX;
  fxRead = now;
  let s = null;
  try { s = JSON.parse(localStorage.getItem('anime.fx') || 'null'); } catch { s = null; }
  FX.quality = s?.quality === 'low' || s?.quality === 'medium' ? s.quality : s?.quality === 'med' ? 'medium' : 'high';
  FX.reducedMotion = !!s?.reducedMotion;
  FX.reducedFlash = !!s?.reducedFlash;
  FX.shake = s?.shake !== false && !FX.reducedMotion;
  return FX;
}
if (typeof addEventListener === 'function') addEventListener('storage', (e) => { if (e.key === 'anime.fx') fxRead = -1e9; });

// ---------------------------------------------------------------- Bayer 4x4 (pixel-honest fades)
const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];
export const dither = (x, y, t) => t * 16 > BAYER[((y & 3) << 2) | (x & 3)] + 0.5;

// ---------------------------------------------------------------- a cell raster: art pixels of k x k screen pixels
// R = { ctx, ox, oy, k }: every call is whole screen pixels (fillRect on integers), no arcs, no strokes.
export function cell(R, x, y, w, h, col) {
  if (w <= 0 || h <= 0) return;
  R.ctx.fillStyle = col;
  R.ctx.fillRect(R.ox + Math.round(x) * R.k, R.oy + Math.round(y) * R.k, Math.round(w) * R.k, Math.round(h) * R.k);
}
// filled ellipse by spans (a, b radii in cells)
export function ellC(R, cx, cy, a, b, col) {
  const B = Math.round(b);
  for (let dy = -B; dy <= B; dy++) {
    const t = 1 - (dy * dy) / ((b + 0.35) * (b + 0.35));
    if (t <= 0) continue;
    const half = Math.floor(a * Math.sqrt(t) + 0.35);
    cell(R, Math.round(cx) - half, Math.round(cy) + dy, half * 2 + 1, 1, col);
  }
}
export const discC = (R, cx, cy, r, col) => ellC(R, cx, cy, r, r, col);
// a 1-cell line (Bresenham), optional thickness in cells
export function lineC(R, x0, y0, x1, y1, col, w = 1) {
  x0 = Math.round(x0); y0 = Math.round(y0); x1 = Math.round(x1); y1 = Math.round(y1);
  const dx = Math.abs(x1 - x0), dy = -Math.abs(y1 - y0), sx = x0 < x1 ? 1 : -1, sy = y0 < y1 ? 1 : -1, o = (w - 1) >> 1;
  let err = dx + dy, n = 0;
  for (;;) {
    cell(R, x0 - o, y0 - o, w, w, col);
    if ((x0 === x1 && y0 === y1) || n++ > 4000) break;
    const e2 = 2 * err;
    if (e2 >= dy) { err += dy; x0 += sx; }
    if (e2 <= dx) { err += dx; y0 += sy; }
  }
}
// screen-pixel line (k = 1), for speed lines and bolts on the game canvas
const R1 = { ctx: null, ox: 0, oy: 0, k: 1 };
export function pxLine(ctx, x0, y0, x1, y1, col, w = 1) { R1.ctx = ctx; lineC(R1, x0, y0, x1, y1, col, w); }
// a filled triangle by spans (screen pixels), for wedge speed lines
export function pxTri(ctx, ax, ay, bx, by, cx, cy, col) {
  ctx.fillStyle = col;
  const y0 = Math.round(Math.min(ay, by, cy)), y1 = Math.round(Math.max(ay, by, cy));
  for (let y = y0; y <= y1; y++) {
    let lo = Infinity, hi = -Infinity;
    const edge = (x1, y1_, x2, y2) => {
      if ((y < Math.min(y1_, y2) - 0.5) || (y > Math.max(y1_, y2) + 0.5)) return;
      const t = y2 === y1_ ? 0 : clamp((y - y1_) / (y2 - y1_), 0, 1), x = x1 + (x2 - x1) * t;
      if (x < lo) lo = x; if (x > hi) hi = x;
    };
    edge(ax, ay, bx, by); edge(bx, by, cx, cy); edge(cx, cy, ax, ay);
    if (hi >= lo) ctx.fillRect(Math.round(lo), y, Math.max(1, Math.round(hi) - Math.round(lo) + 1), 1);
  }
}

// colours: '#rrggbb' mix and shade (returns '#rrggbb'), cached
const mixCache = new Map();
const hx = (c, i) => parseInt(c.slice(i, i + 2), 16);
export function mix(a, b, k) {
  k = Math.round(clamp(k, 0, 1) * 16) / 16;
  const key = a + b + k;
  let v = mixCache.get(key);
  if (v) return v;
  if (!/^#[0-9a-f]{6}$/i.test(a) || !/^#[0-9a-f]{6}$/i.test(b)) return a;
  v = '#' + [1, 3, 5].map((i) => Math.round(hx(a, i) + (hx(b, i) - hx(a, i)) * k).toString(16).padStart(2, '0')).join('');
  if (mixCache.size > 2000) mixCache.clear();
  mixCache.set(key, v);
  return v;
}
export const hexOr = (c, fb) => (typeof c === 'string' && /^#[0-9a-f]{6}$/i.test(c) ? c : fb);
