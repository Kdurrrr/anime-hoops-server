// Hard-edged raster helpers. Everything snaps to whole pixels so the upscaled image
// stays crisp pixel art (no canvas anti-aliasing on shapes).

let warned = 0;
function badCoords(where) {
  if (warned++ < 3) console.warn(`pixel.${where}: non-finite coordinates skipped`, new Error().stack);
}

export function rect(ctx, x, y, w, h, c) {
  ctx.fillStyle = c;
  ctx.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h));
}

export function px(ctx, x, y, c) {
  ctx.fillStyle = c;
  ctx.fillRect(Math.round(x), Math.round(y), 1, 1);
}

// Filled circle drawn as horizontal spans.
export function disc(ctx, cx, cy, r, c) {
  ctx.fillStyle = c;
  const x0 = Math.round(cx), y0 = Math.round(cy);
  if (r < 0.75) { ctx.fillRect(x0, y0, 1, 1); return; }
  const R = Math.round(r);
  for (let dy = -R; dy <= R; dy++) {
    const half = Math.floor(Math.sqrt(Math.max(0, r * r - dy * dy)) + 0.35);
    if (half < 0) continue;
    ctx.fillRect(x0 - half, y0 + dy, half * 2 + 1, 1);
  }
}

// 1px circle outline.
export function ring(ctx, cx, cy, r, c) {
  ctx.fillStyle = c;
  const steps = Math.max(12, Math.ceil(r * 7));
  let lx = null, ly = null;
  for (let i = 0; i <= steps; i++) {
    const a = (i / steps) * Math.PI * 2;
    const x = Math.round(cx + Math.cos(a) * r), y = Math.round(cy + Math.sin(a) * r);
    if (x !== lx || y !== ly) ctx.fillRect(x, y, 1, 1);
    lx = x; ly = y;
  }
}

// Rotated, filled ellipse. `fill` is a colour or fn(u, v) -> colour|null where u,v in [-1,1]
// are coordinates in the ellipse's own frame (u along `ang`). Runs of equal colour are merged.
export function ellipse(ctx, cx, cy, a, b, ang, fill) {
  if (!Number.isFinite(cx + cy + a + b + ang) || a > 400 || b > 400) { badCoords('ellipse'); return; }
  const ca = Math.cos(ang), sa = Math.sin(ang);
  const ext = Math.ceil(Math.max(a, b)) + 1;
  const x0 = Math.round(cx), y0 = Math.round(cy);
  const fx = cx - x0, fy = cy - y0;
  const fn = typeof fill === 'function' ? fill : null;
  for (let dy = -ext; dy <= ext; dy++) {
    let runStart = 0, runColor = null;
    for (let dx = -ext; dx <= ext + 1; dx++) {
      let col = null;
      if (dx <= ext) {
        const rx = dx - fx, ry = dy - fy;
        const u = (rx * ca + ry * sa) / a, v = (-rx * sa + ry * ca) / b;
        if (u * u + v * v <= 1) col = fn ? fn(u, v) : fill;
      }
      if (col !== runColor) {
        if (runColor) { ctx.fillStyle = runColor; ctx.fillRect(x0 + runStart, y0 + dy, dx - runStart, 1); }
        runColor = col; runStart = dx;
      }
    }
  }
}

// Thick line by stamping squares along a Bresenham walk.
export function line(ctx, x0, y0, x1, y1, c, w = 1) {
  if (!Number.isFinite(x0 + y0 + x1 + y1)) { badCoords('line'); return; }
  ctx.fillStyle = c;
  x0 = Math.round(x0); y0 = Math.round(y0); x1 = Math.round(x1); y1 = Math.round(y1);
  const dx = Math.abs(x1 - x0), dy = -Math.abs(y1 - y0);
  const stx = x0 < x1 ? 1 : -1, sty = y0 < y1 ? 1 : -1;
  const o = Math.floor(w / 2);
  let err = dx + dy;
  for (;;) {
    ctx.fillRect(x0 - o, y0 - o, w, w);
    if (x0 === x1 && y0 === y1) break;
    const e2 = 2 * err;
    if (e2 >= dy) { err += dy; x0 += stx; }
    if (e2 <= dx) { err += dx; y0 += sty; }
  }
}

// Filled triangle, pixel centres tested against the three edges.
export function tri(ctx, ax, ay, bx, by, cx, cy, c) {
  if (!Number.isFinite(ax + ay + bx + by + cx + cy)) { badCoords('tri'); return; }
  ctx.fillStyle = c;
  const x0 = Math.floor(Math.min(ax, bx, cx)), x1 = Math.ceil(Math.max(ax, bx, cx));
  const y0 = Math.floor(Math.min(ay, by, cy)), y1 = Math.ceil(Math.max(ay, by, cy));
  const area = (bx - ax) * (cy - ay) - (by - ay) * (cx - ax);
  if (Math.abs(area) < 0.01) return;
  const s = area > 0 ? 1 : -1;
  for (let y = y0; y <= y1; y++) {
    let run = -1;
    for (let x = x0; x <= x1 + 1; x++) {
      const px = x + 0.5, py = y + 0.5;
      const inside = x <= x1 &&
        s * ((bx - ax) * (py - ay) - (by - ay) * (px - ax)) >= 0 &&
        s * ((cx - bx) * (py - by) - (cy - by) * (px - bx)) >= 0 &&
        s * ((ax - cx) * (py - cy) - (ay - cy) * (px - cx)) >= 0;
      if (inside && run < 0) run = x;
      if (!inside && run >= 0) { ctx.fillRect(run, y, x - run, 1); run = -1; }
    }
  }
}

// Dashed/dotted pixel line (every `on` px drawn, `off` skipped).
export function dashed(ctx, x0, y0, x1, y1, c, on = 2, off = 2) {
  const len = Math.hypot(x1 - x0, y1 - y0);
  const n = Math.max(1, Math.round(len));
  ctx.fillStyle = c;
  for (let i = 0; i <= n; i++) {
    if (i % (on + off) >= on) continue;
    const t = i / n;
    ctx.fillRect(Math.round(x0 + (x1 - x0) * t), Math.round(y0 + (y1 - y0) * t), 1, 1);
  }
}

// Deterministic RNG so the background art is the same every load.
export function rng(seed = 1) {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function shade(hex, amt) {
  // amt in [-1,1]: darken toward navy or lighten toward cream (pixel-art style hue shift)
  const n = parseInt(hex.slice(1), 16);
  let r = (n >> 16) & 255, g = (n >> 8) & 255, b = n & 255;
  if (amt < 0) { const k = -amt; r = r * (1 - k) + 20 * k; g = g * (1 - k) + 24 * k; b = b * (1 - k) + 60 * k; }
  else { const k = amt; r = r + (255 - r) * k; g = g + (250 - g) * k; b = b + (225 - b) * k; }
  return '#' + ((1 << 24) | (Math.round(r) << 16) | (Math.round(g) << 8) | Math.round(b)).toString(16).slice(1);
}
