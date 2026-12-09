// fx/mist.js - layered noise mist fields (Phantom's cinematic mist dome, low ground mist, any fog). Each field is up to
// 3 octaves of 2-D value noise (prng.js noise2) sampled on a coarse cell grid, banded into 3 tones and drawn as Bayer-
// dithered cells: whole pixels, no gradients, no filters. Octaves drift at different speeds and directions, so the
// mist churns instead of sliding. Quality sets the cell size and the octave count (budget.mistCell, mistLayers);
// reduced cinematic halves the density, reduced motion slows the drift.
//
//   const m = v2.mist({ x, y, r: 6 (D), cols: [deep, mid, light], density: 0.6, life: 3, in: 0.4, out: 0.6 })  world
//   const m = v2.mist({ screen: true, cols, density, hold: true })     the whole screen (a cinematic), m.end() to fade
//   m.density = 0.3; m.end(); m.alive
// opts: x, y (world centre, ft), r (radius in D of opts.d / the owner, or rFt in feet), screen, cols, density 0..1,
//   scale (noise feature size, ft; screen: px), drift [dx, dy] ft/s (or px/s on screen), life, in, out, hold, rt,
//   layer 'env' (default world) | 'screen' (default screen), cine (default true: x cineScale), seed, d, owner
import { Pool } from './pool.js';
import { noise2, seedOf } from './prng.js';
import { dOf } from './dscale.js';
import { layerIndex, LAYER } from './layers.js';
import { cineScale, motionScale } from './quality.js';
import { dith } from './prims.js';

export function createMist(core, deps) {
  const list = new Pool(() => ({ o: null, t: 0, life: 0, alive: false, ending: 0, h: null, L: 0, seed: 0, rFt: 0, k: 0 }), 8);
  const grid = new Float32Array(160 * 100);
  let cells = 0;
  // the offscreen buffer (page only) and the Bayer thresholds
  let bctx = null, img = null, u32 = null;
  const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];
  function imageFor(w, h) {
    if (typeof document === 'undefined' || typeof ImageData === 'undefined' || w <= 0 || h <= 0) return null;
    if (!bctx) { const cv = document.createElement('canvas'); cv.width = 512; cv.height = 320; bctx = cv.getContext('2d'); if (!bctx || !bctx.putImageData) { bctx = null; return null; } }
    if (bctx.canvas.width < w || bctx.canvas.height < h) { bctx.canvas.width = Math.max(w, bctx.canvas.width); bctx.canvas.height = Math.max(h, bctx.canvas.height); }
    if (!img || img.width !== w || img.height !== h) { img = new ImageData(w, h); u32 = new Uint32Array(img.data.buffer); } else u32.fill(0);
    return img;
  }
  const rgbOf = new Map();
  // an opaque pixel as one little-endian 32-bit word (ABGR)
  function rgbc(col) { let v = rgbOf.get(col); if (v === undefined) { const n = parseInt(col.slice(1), 16); v = ((255 << 24) | ((n & 255) << 16) | (n & 0xff00) | ((n >> 16) & 255)) >>> 0; rgbOf.set(col, v); } return v; }
  // pixels of cells in [lo, hi) light up where the band's density beats the Bayer threshold (screen-anchored dither)
  function stampBand(im, gw, gh, cell, lo, hi, col, a, X0, Y0, w, h) {
    const lv = Math.round(Math.min(1, a) * 16);
    if (lv <= 0) return;
    const px = rgbc(col), d = u32, ox = Math.round(X0), oy = Math.round(Y0);
    for (let gy = 0; gy < gh; gy++) for (let gx = 0; gx < gw; gx++) {
      const n = grid[gy * gw + gx];
      if (n < lo || n >= hi) continue;
      const px0 = gx * cell, py0 = gy * cell, px1 = Math.min(w, px0 + cell), py1 = Math.min(h, py0 + cell);
      for (let y = py0; y < py1; y++) {
        const by = ((y + oy) & 3) << 2;
        let k = y * w + px0;
        for (let x = px0; x < px1; x++, k++) if (BAYER[by | ((x + ox) & 3)] < lv) d[k] = px;
      }
    }
  }

  // at most one screen field (a new one takes over the live one) and budget.mistLayers world fields (oldest ends)
  function mist(o = {}) {
    if (o.screen) for (let i = 0; i < list.n; i++) {
      const q = list.items[i];
      if (q.o.screen && !q.ending) { q.o = { ...q.o, ...o }; q.life = o.hold ? Infinity : q.t + (o.life ?? 3); q.h.density = Math.max(q.h.density, o.density ?? 0.6); return q.h; }
    }
    else {
      let n = 0, old = null;
      for (let i = 0; i < list.n; i++) { const q = list.items[i]; if (!q.o.screen && !q.ending) { n++; if (!old || q.t > old.t) old = q; } }
      if (old && n >= core.Q.budget.mistLayers) old.ending = 1e-6;
    }
    const m = list.get();
    if (!m) return { end() {}, alive: false, density: 0 };
    m.o = o; m.t = 0; m.alive = true; m.ending = 0; m.life = o.hold ? Infinity : (o.life ?? 3);
    m.L = layerIndex(o.layer || (o.screen ? 'screen' : 'env'));
    m.seed = o.seed ?? seedOf('mist', deps.rng() * 1e9);
    m.rFt = o.rFt ?? (o.r ?? 5) * (o.d || dOf(o.owner && o.owner.p));
    const h = m.h || (m.h = { m: null, density: 0.6, end() { if (this.m && !this.m.ending) this.m.ending = 1e-6; }, get alive() { return !!this.m; } });
    h.m = m; h.density = o.density ?? 0.6;
    return h;
  }
  function update(dtR, dtS) {
    for (let i = list.n - 1; i >= 0; i--) {
      const m = list.items[i], dt = m.o.rt || m.L === LAYER.screen ? dtR : dtS;
      m.t += dt;
      if (m.ending) m.ending += dt;
      const fin = m.ending ? Math.max(0, 1 - m.ending / (m.o.out ?? 0.6)) : m.t > m.life ? 0 : 1;
      m.k = Math.min(1, m.t / Math.max(0.01, m.o.in ?? 0.4)) * Math.min(1, fin * 1.0001);
      if (m.k <= 0 && (m.ending || m.t > m.life)) { m.h.m = null; list.kill(i); }
    }
  }
  // draw the fields of layer L (identity transform)
  function draw(c, L) {
    let any = false;
    for (let i = 0; i < list.n; i++) {
      const m = list.items[i];
      if (m.L !== L || m.k <= 0) continue;
      if (!any) { any = true; deps.prims.setupProj(); }
      drawField(c, m);
    }
    return any;
  }
  function drawField(c, m) {
    const o = m.o, B = core.Q.budget, cs = B.mistCell, nL = Math.min(o.layers ?? 3, B.mistLayers);
    const P = deps.prims, S = P.S(), W = P.W(), H = P.H();
    const dens = m.h.density * m.k * ((o.cine ?? true) ? cineScale() : 1);
    if (dens <= 0.02) return;
    const cols = o.cols || ['#255B8C', '#3DABB9', '#E6FAFF'];
    // the region: the whole screen, or the screen box around a world disc
    let x0 = 0, y0 = 0, x1 = W, y1 = H, cx = 0, cy = 0, R = 0;
    if (!o.screen) {
      cx = P.PX(o.x); cy = P.PY(o.y, 0); R = m.rFt * S;
      x0 = Math.max(0, cx - R); x1 = Math.min(W, cx + R); y0 = Math.max(0, cy - R * 0.6); y1 = Math.min(H, cy + R * 0.6);
      if (x1 <= x0 || y1 <= y0) return;
    }
    const clipped = m.L === LAYER.screen || m.L === LAYER.air ? P.clipBalls(c) : false;
    // the page: every band is Bayer-dithered per pixel into one ImageData, then drawn with a single drawImage (pattern
    // fills over thousands of cells are slow in Chrome); headless: dithered rects
    const img = imageFor(Math.ceil(x1 - x0), Math.ceil(y1 - y0));
    const ms = motionScale(), drift = o.drift || [0.6, 0.25], scale = o.scale ?? (o.screen ? 60 : 2.2);
    for (let l = 0; l < nL; l++) {
      const cell = cs * (l === 0 ? 2 : l === 1 ? 1.5 : 1) | 0, gw = Math.ceil((x1 - x0) / cell), gh = Math.ceil((y1 - y0) / cell);
      if (gw * gh > grid.length) continue;
      const fq = (1 << l) / scale, t = m.t * ms, dx = drift[0] * (l % 2 ? -0.7 : 1) * (1 + l * 0.6) * t, dy = drift[1] * (1 + l * 0.4) * t;
      // sample (world fields in world feet, so the mist stays on the court while the camera moves)
      for (let gy = 0; gy < gh; gy++) for (let gx = 0; gx < gw; gx++) {
        const sx = x0 + (gx + 0.5) * cell, sy = y0 + (gy + 0.5) * cell;
        let u, v, fall = 1;
        if (o.screen) { u = sx; v = sy; }
        else {
          const ex = (sx - cx) / R, ey = (sy - cy) / (R * 0.6), rr = ex * ex + ey * ey;
          if (rr > 1) { grid[gy * gw + gx] = -9; continue; }
          fall = 1 - rr * rr;
          u = (sx - P.W() / 2) / S + (core.cam ? core.cam.x / core.PPF : 0); v = (sy - P.H() / 2) / S + (core.cam ? core.cam.y / core.PPF : 0);
        }
        grid[gy * gw + gx] = (noise2(m.seed + l * 101, (u + dx) * fq, (v + dy) * fq) * 0.5 + 0.5) * fall;
        cells++;
      }
      // three tone bands
      // (coarse octaves cover less and sit fainter, so the fine octave carries the shape; bands thin out toward white)
      const la = dens * (0.3 + 0.17 * l);
      for (let band = 0; band < 3; band++) {
        const lo = 0.46 + band * 0.12 + (nL - 1 - l) * 0.05 - dens * 0.15, hi = band === 2 ? 9 : lo + 0.12, col = cols[Math.min(cols.length - 1, band)], ba = la * (0.55 + band * 0.15);
        if (img) { stampBand(img, gw, gh, cell, lo, hi, col, ba, x0, y0, x1 - x0, y1 - y0); continue; }
        if (!dith(c, col, ba)) continue;                    // headless / no ImageData: dithered rects
        for (let gy = 0; gy < gh; gy++) for (let gx = 0; gx < gw; gx++) {
          const n = grid[gy * gw + gx];
          if (n >= lo && n < hi) c.fillRect(Math.round(x0 + gx * cell), Math.round(y0 + gy * cell), cell, cell);
        }
      }
    }
    if (img) { bctx.putImageData(img, 0, 0); c.globalAlpha = 1; c.drawImage(bctx.canvas, 0, 0, img.width, img.height, Math.round(x0), Math.round(y0), img.width, img.height); }
    c.globalAlpha = 1;
    if (clipped) c.restore();
  }
  return {
    mist, update, draw,
    get count() { return list.n; }, get cells() { return cells; },
    clear() { for (let i = list.n - 1; i >= 0; i--) { const m = list.items[i]; if (m.h) m.h.m = null; list.kill(i); } },
  };
}
