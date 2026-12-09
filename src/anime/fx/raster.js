// fx/raster.js - whole-pixel drawing for the fx toolkit. No canvas arc/stroke/ellipse/fillText, no gradients, no
// filters: every shape is fillRect spans and stamps, so the upscaled image stays crisp pixel art.
//
// Every draw function uses the CURRENT ctx.fillStyle (set it once, draw many) and takes canvas coordinates; the fx
// modules draw in camera transform (world pixels, cam.x/cam.y are whole numbers) so rounding here = whole screen
// pixels. Colours are '#rrggbb' strings. Dithered translucency = a Bayer 4x4 pattern as the fillStyle (pattern()).
const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];
export const bayerOn = (x, y, t) => t * 16 > BAYER[((y & 3) << 2) | (x & 3)] + 0.5;

// ---------------------------------------------------------------- colours
const rgbCache = new Map();
export function rgb(c) {
  let v = rgbCache.get(c);
  if (v) return v;
  if (c[0] === '#') {
    v = c.length === 4 ? [1, 2, 3].map((i) => parseInt(c[i] + c[i], 16)) : [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16));
  } else {
    const m = c.match(/(\d+)\D+(\d+)\D+(\d+)/);
    v = m ? [+m[1], +m[2], +m[3]] : [255, 255, 255];
  }
  rgbCache.set(c, v);
  return v;
}
const h2 = (n) => { n = n < 0 ? 0 : n > 255 ? 255 : Math.round(n); return (n < 16 ? '0' : '') + n.toString(16); };
export const hex = (r, g, b) => `#${h2(r)}${h2(g)}${h2(b)}`;
export function mix(a, b, k) { const A = rgb(a), B = rgb(b); return hex(A[0] + (B[0] - A[0]) * k, A[1] + (B[1] - A[1]) * k, A[2] + (B[2] - A[2]) * k); }
export const lighten = (c, k) => mix(c, '#ffffff', k);
export const darken = (c, k) => mix(c, '#000000', k);
// n colours evenly through the stops (a life ramp: ramp[0] at birth, ramp[n-1] at death)
export function ramp(stops, n = 16) {
  if (typeof stops === 'string') stops = [stops];
  const out = new Array(n);
  for (let i = 0; i < n; i++) {
    if (stops.length === 1) { out[i] = stops[0]; continue; }
    const t = (i / (n - 1)) * (stops.length - 1), j = Math.min(stops.length - 2, Math.floor(t));
    out[i] = mix(stops[j], stops[j + 1], t - j);
  }
  return out;
}

// ---------------------------------------------------------------- dither patterns (cached, made once per colour+level)
const pats = new Map();
let patCtx = null;
// returns a fillStyle: null (invisible), the colour itself (solid) or a 4x4 Bayer pattern at that density
export function pattern(col, t) {
  const level = t <= 0 ? 0 : t >= 1 ? 16 : Math.round(t * 16);
  if (level === 0) return null;
  if (level === 16) return col;
  const key = col + level;
  let p = pats.get(key);
  if (p) return p;
  const cv = document.createElement('canvas'); cv.width = 4; cv.height = 4;
  const c = cv.getContext('2d'); c.fillStyle = col;
  for (let y = 0; y < 4; y++) for (let x = 0; x < 4; x++) if (BAYER[(y << 2) | x] < level) c.fillRect(x, y, 1, 1);
  if (!patCtx) patCtx = document.createElement('canvas').getContext('2d');
  p = patCtx.createPattern(cv, 'repeat');
  pats.set(key, p);
  return p;
}

// ---------------------------------------------------------------- primitives (fillStyle already set)
export function rect(c, x, y, w, h) { c.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h)); }
export function stamp(c, x, y, s) { const o = (s - 1) >> 1; c.fillRect(Math.round(x) - o, Math.round(y) - o, s, s); }

// Bresenham line, w x w square stamps
export function line(c, x0, y0, x1, y1, w = 1) {
  x0 = Math.round(x0); y0 = Math.round(y0); x1 = Math.round(x1); y1 = Math.round(y1);
  w = w < 1 ? 1 : Math.round(w);
  const o = (w - 1) >> 1;
  if (y0 === y1) { const a = Math.min(x0, x1); c.fillRect(a - o, y0 - o, Math.abs(x1 - x0) + w, w); return; }
  if (x0 === x1) { const a = Math.min(y0, y1); c.fillRect(x0 - o, a - o, w, Math.abs(y1 - y0) + w); return; }
  const dx = Math.abs(x1 - x0), dy = -Math.abs(y1 - y0), sx = x0 < x1 ? 1 : -1, sy = y0 < y1 ? 1 : -1;
  let err = dx + dy, n = 0;
  for (;;) {
    c.fillRect(x0 - o, y0 - o, w, w);
    if ((x0 === x1 && y0 === y1) || ++n > 2000) break;
    const e2 = 2 * err;
    if (e2 >= dy) { err += dy; x0 += sx; }
    if (e2 <= dx) { err += dx; y0 += sy; }
  }
}

// filled ellipse as horizontal spans (rx, ry in pixels)
export function disc(c, cx, cy, rx, ry = rx) {
  const x0 = Math.round(cx), y0 = Math.round(cy);
  if (rx < 0.75 && ry < 0.75) { c.fillRect(x0, y0, 1, 1); return; }
  if (ry < 0.5) ry = 0.5;
  const R = Math.round(ry);
  for (let dy = -R; dy <= R; dy++) {
    const q = 1 - (dy * dy) / (ry * ry);
    if (q < 0) continue;
    const half = Math.floor(rx * Math.sqrt(q) + 0.35);
    c.fillRect(x0 - half, y0 + dy, half * 2 + 1, 1);
  }
}

// ellipse outline (or an arc a0..a1, radians, 0 = +x, going clockwise on screen), w x w stamps
export function ring(c, cx, cy, rx, ry, w = 1, a0 = 0, a1 = Math.PI * 2) {
  w = w < 1 ? 1 : Math.round(w);
  const o = (w - 1) >> 1, span = a1 - a0;
  const steps = Math.max(6, Math.ceil(Math.abs(span) * Math.max(rx, ry) * 1.15));
  let lx = 1e9, ly = 1e9;
  for (let i = 0; i <= steps; i++) {
    const a = a0 + (span * i) / steps;
    const x = Math.round(cx + Math.cos(a) * rx), y = Math.round(cy + Math.sin(a) * ry);
    if (x !== lx || y !== ly) { c.fillRect(x - o, y - o, w, w); lx = x; ly = y; }
  }
}

// an arc band whose thickness tapers to 1 at both ends (crescents, pressure bands)
export function crescent(c, cx, cy, rx, ry, w, a0, a1) {
  const span = a1 - a0, steps = Math.max(6, Math.ceil(Math.abs(span) * Math.max(rx, ry) * 1.15));
  let lx = 1e9, ly = 1e9;
  for (let i = 0; i <= steps; i++) {
    const s = i / steps, a = a0 + span * s, ww = Math.max(1, Math.round(w * Math.sin(Math.PI * s)));
    const x = Math.round(cx + Math.cos(a) * rx), y = Math.round(cy + Math.sin(a) * ry);
    if (x !== lx || y !== ly || ww > 1) { const o = (ww - 1) >> 1; c.fillRect(x - o, y - o, ww, ww); lx = x; ly = y; }
  }
}

// filled triangle, scanline (pixel centres)
// ymin/ymax clip the scanlines (screen-space callers pass 0, H so full-screen shapes draw); unclipped spans over
// 1200 px are refused (a runaway coordinate, not a shape)
export function tri(c, ax, ay, bx, by, cx, cy, ymin = -1e9, ymax = 1e9) {
  const y0 = Math.max(ymin, Math.round(Math.min(ay, by, cy))), y1 = Math.min(ymax, Math.round(Math.max(ay, by, cy)));
  if (y1 - y0 > 1200) return;
  for (let y = y0; y <= y1; y++) {
    const yc = y + 0.0001;
    let lo = 1e9, hi = -1e9;
    // three edges
    if ((ay <= yc) !== (by <= yc)) { const x = ax + ((yc - ay) * (bx - ax)) / (by - ay); if (x < lo) lo = x; if (x > hi) hi = x; }
    if ((by <= yc) !== (cy <= yc)) { const x = bx + ((yc - by) * (cx - bx)) / (cy - by); if (x < lo) lo = x; if (x > hi) hi = x; }
    if ((cy <= yc) !== (ay <= yc)) { const x = cx + ((yc - cy) * (ax - cx)) / (ay - cy); if (x < lo) lo = x; if (x > hi) hi = x; }
    if (hi < lo) continue;
    const l = Math.round(lo), r = Math.round(hi);
    c.fillRect(l, y, Math.max(1, r - l + 1), 1);
  }
}

// a diamond (rhombus) r pixels from centre to tip
export function diamond(c, cx, cy, r, ry = r) {
  const x0 = Math.round(cx), y0 = Math.round(cy), R = Math.round(ry);
  for (let dy = -R; dy <= R; dy++) {
    const half = Math.round(r * (1 - Math.abs(dy) / (ry || 1)));
    c.fillRect(x0 - half, y0 + dy, half * 2 + 1, 1);
  }
}

// regular polygon outline (n corners, radius rx/ry, rotation rot)
export function poly(c, cx, cy, rx, ry, n, rot, w = 1) {
  let px = cx + Math.cos(rot) * rx, py = cy + Math.sin(rot) * ry;
  for (let i = 1; i <= n; i++) {
    const a = rot + (i / n) * Math.PI * 2, x = cx + Math.cos(a) * rx, y = cy + Math.sin(a) * ry;
    line(c, px, py, x, y, w); px = x; py = y;
  }
}

// a 4-point star (cross with a lit centre), arms r px; a 5-point star = rays
export function star4(c, cx, cy, r) {
  const x = Math.round(cx), y = Math.round(cy), R = Math.max(1, Math.round(r));
  c.fillRect(x - R, y, R * 2 + 1, 1); c.fillRect(x, y - R, 1, R * 2 + 1);
  if (R >= 3) { c.fillRect(x - 1, y - 1, 3, 3); }
}
export function starN(c, cx, cy, r, n, rot) {
  for (let i = 0; i < n; i++) { const a = rot + (i / n) * Math.PI * 2; line(c, cx, cy, cx + Math.cos(a) * r, cy + Math.sin(a) * r, 1); }
}

// tiny bitmaps (glyphs drawn as fillRects; scale k whole pixels)
export const BITMAPS = {
  seven: ['###', '..#', '.#.', '.#.', '.#.'],
  note: ['.##', '.#.', '.#.', '##.', '##.'],
  heart: ['#.#', '###', '###', '.#.'],
  spade: ['.#.', '###', '###', '.#.'],
  club: ['.#.', '###', '.#.', '###'],
  diamondS: ['.#.', '###', '.#.'],
  plus: ['.#.', '###', '.#.'],
  bang: ['#', '#', '#', '.', '#'],
  dollar: ['.#.', '###', '#..', '###', '..#', '###', '.#.'],
};
export function bitmap(c, rows, x, y, k = 1) {
  x = Math.round(x); y = Math.round(y);
  for (let j = 0; j < rows.length; j++) {
    const r = rows[j];
    for (let i = 0; i < r.length; i++) if (r.charCodeAt(i) === 35) c.fillRect(x + i * k, y + j * k, k, k);
  }
}
