// fx/overlay.js - whole-screen cinematic overlays. Simple immediate functions (Agent 09's cinematic player calls these
// directly inside draw.screen) plus a small timed manager for fire-and-forget use (fx.screen(kind, opts)).
// Screen space (identity transform), whole pixels; translucency by dither patterns or flat alpha, never gradients.
//
//   dim(c, W, H, a, col, dither)       vignette(c, W, H, k, col)       flood(c, W, H, col, a, mode='color')
//   mono(c, W, H, k, tint)             black(c, W, H)                  flashFill(c, W, H, col, a)
//   letterbox(c, W, H, k, bar)         (k 0..1 slides the bars in; bar = height in px, default 12% of H)
//   fx.screen('dim'|'vignette'|'flood'|'mono'|'black'|'flash'|'letterbox', { life, in, out, a, col, ... }) -> { end() }
import { pattern, rect } from './raster.js';

// a dark fill, translucent (flat alpha) or dithered (Bayer: reads as pixel art over a busy frame)
export function dim(c, W, H, a = 0.5, col = '#000000', dither = false) {
  if (a <= 0) return;
  if (dither) { const f = pattern(col, a); if (!f) return; c.fillStyle = f; c.fillRect(0, 0, W, H); return; }
  c.globalAlpha = Math.min(1, a); c.fillStyle = col; c.fillRect(0, 0, W, H); c.globalAlpha = 1;
}
// dithered elliptical vignette, cached per size/colour/strength (8 levels): built once, one drawImage per frame
const vcache = new Map();
export function vignette(c, W, H, k = 0.6, col = '#000000') {
  const lv = Math.max(0, Math.min(8, Math.round(k * 8)));
  if (!lv) return;
  const key = `${W}x${H}${col}${lv}`;
  let cv = vcache.get(key);
  if (!cv) {
    if (vcache.size > 12) vcache.delete(vcache.keys().next().value);
    cv = document.createElement('canvas'); cv.width = W; cv.height = H;
    const x = cv.getContext('2d'); x.imageSmoothingEnabled = false;
    const bands = 6, hw = W / 2, hh = H / 2;
    for (let b = 0; b < bands; b++) {
      const e = 0.62 + b * 0.085, f = pattern(col, ((b + 1) / bands) * (lv / 8));
      if (!f) continue;
      x.fillStyle = f;
      for (let y = 0; y < H; y++) {
        const ny = (y + 0.5 - hh) / hh, q = e * e - ny * ny;
        if (q <= 0) { x.fillRect(0, y, W, 1); continue; }
        const xh = Math.round(Math.sqrt(q) * hw * 1.06);
        if (hw - xh > 0) { x.fillRect(0, y, Math.round(hw - xh), 1); x.fillRect(Math.round(hw + xh), y, W - Math.round(hw + xh), 1); }
      }
    }
    vcache.set(key, cv);
  }
  c.drawImage(cv, 0, 0);
}
// a colour flood: 'color' keeps the frame's light and swaps its hue (a violet flood), 'source-over' paints over it
export function flood(c, W, H, col, a = 1, mode = 'color') {
  if (a <= 0) return;
  c.globalCompositeOperation = mode; c.globalAlpha = Math.min(1, a); c.fillStyle = col; c.fillRect(0, 0, W, H);
  c.globalAlpha = 1; c.globalCompositeOperation = 'source-over';
}
// monochrome: drain the saturation (k 0..1), then an optional tint (multiply) for a manga/sepia frame
export function mono(c, W, H, k = 1, tint = null) {
  if (k <= 0) return;
  c.globalCompositeOperation = 'saturation'; c.globalAlpha = Math.min(1, k); c.fillStyle = '#808080'; c.fillRect(0, 0, W, H);
  if (tint) { c.globalCompositeOperation = 'multiply'; c.fillStyle = tint; c.fillRect(0, 0, W, H); }
  c.globalAlpha = 1; c.globalCompositeOperation = 'source-over';
}
export function black(c, W, H) { c.fillStyle = '#000000'; c.fillRect(0, 0, W, H); }
export function flashFill(c, W, H, col = '#ffffff', a = 1) { dim(c, W, H, a, col); }
export function letterbox(c, W, H, k = 1, bar = 0, col = '#000000') {
  const b = Math.round((bar || Math.round(H * 0.12)) * Math.max(0, Math.min(1, k)));
  if (b <= 0) return;
  c.fillStyle = col; rect(c, 0, 0, W, b); rect(c, 0, H - b, W, b);
}

// ---------------------------------------------------------------- timed overlays (real time)
export function createOverlays(core) {
  const list = [];
  function screen(kind, o = {}) {
    const e = { kind, age: 0, life: o.life ?? 0.4, fin: o.in ?? 0.06, fout: o.out ?? 0.15, a: o.a ?? (kind === 'dim' ? 0.55 : 1), col: o.col, mode: o.mode, tint: o.tint, dither: o.dither, bar: o.bar, ended: false, end() { this.ended = true; this.age = Math.max(this.age, this.life - this.fout); } };
    if (o.hold) e.life = Infinity;
    list.push(e);
    return e;
  }
  function update(dtR) {
    for (let i = list.length - 1; i >= 0; i--) {
      const e = list[i];
      if (e.life === Infinity && e.ended) { e.life = e.age + e.fout; }
      e.age += dtR;
      if (e.age >= e.life) list.splice(i, 1);
    }
  }
  // draw: under = everything but letterbox (before impacts/type), bars = letterbox (after impacts)
  function draw(c, W, H, bars = false) {
    const rf = core.Q.reducedFlash;
    for (const e of list) {
      if ((e.kind === 'letterbox') !== bars) continue;
      const kin = e.fin > 0 ? Math.min(1, e.age / e.fin) : 1, kout = e.life === Infinity ? 1 : e.fout > 0 ? Math.min(1, (e.life - e.age) / e.fout) : 1;
      const k = Math.max(0, Math.min(kin, kout));
      switch (e.kind) {
        case 'dim': dim(c, W, H, e.a * k, e.col || '#000000', !!e.dither); break;
        case 'vignette': vignette(c, W, H, e.a * k, e.col || '#000000'); break;
        case 'flood': flood(c, W, H, e.col || '#7434c8', (rf ? Math.min(0.3, e.a) : e.a) * k, e.mode || 'color'); break;
        case 'mono': mono(c, W, H, e.a * k, e.tint); break;
        case 'black': if (rf) dim(c, W, H, 0.6 * k); else if (k > 0.5) black(c, W, H); else dim(c, W, H, k * 2); break;
        case 'flash': dim(c, W, H, (rf ? Math.min(0.25, e.a) : e.a) * k, e.col || '#ffffff', rf); break;
        case 'letterbox': letterbox(c, W, H, k, e.bar); break;
        default: break;
      }
    }
  }
  return { screen, update, draw, get count() { return list.length; }, clear() { list.length = 0; } };
}
