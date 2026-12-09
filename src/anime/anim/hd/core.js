// anim/hd/core.js - the HD cinematic layer's base (Agent 12): the full-resolution overlay canvas, the settings, colour,
// easing and the offscreen-canvas cache. Everything here no-ops safely in Node (no document: no overlay, no canvases).
//
//   overlay(anime) -> O | null     the overlay: { cv, g, W, H (device px), dpr, s (device px per game px), game }
//                                  created on first use above #game (position fixed, pointer-events none), sized to the
//                                  game canvas's CSS box x devicePixelRatio, re-sized when the window or the game canvas
//                                  changes. show(O, on) toggles it (display none when no cinematic plays: zero cost).
//   hdSettings()                   { on, reducedMotion, reducedFlash, quality } from localStorage 'anime.fx' (cineHD ===
//                                  false turns the HD layer off: the old pixel renderer draws everything)
//   makeCanvas(w, h) / cached(key, w, h, draw)   offscreen canvases (null headless; a factory can be injected for tests)
import { fxSettings } from '../util.js';

export const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
export const lerp = (a, b, t) => a + (b - a) * t;
export const sat = (t) => clamp(t, 0, 1);
export const smooth = (t) => { t = sat(t); return t * t * (3 - 2 * t); };
export const ease = {
  linear: (t) => sat(t),
  outCubic: (t) => { t = sat(t); return 1 - (1 - t) ** 3; },
  inCubic: (t) => { t = sat(t); return t * t * t; },
  inOutCubic: (t) => { t = sat(t); return t < 0.5 ? 4 * t * t * t : 1 - ((-2 * t + 2) ** 3) / 2; },
  outExpo: (t) => { t = sat(t); return t >= 1 ? 1 : 1 - 2 ** (-10 * t); },
  inExpo: (t) => { t = sat(t); return t <= 0 ? 0 : 2 ** (10 * t - 10); },
  outBack: (t, s = 1.70158) => { t = sat(t); const c3 = s + 1; return 1 + c3 * (t - 1) ** 3 + s * (t - 1) ** 2; },
  outQuint: (t) => { t = sat(t); return 1 - (1 - t) ** 5; },
  inQuad: (t) => { t = sat(t); return t * t; },
  outElastic: (t) => { t = sat(t); if (t === 0 || t === 1) return t; return 2 ** (-10 * t) * Math.sin((t * 10 - 0.75) * ((2 * Math.PI) / 3)) + 1; },
};
// an in/out envelope over [0, dur]: rises over a, falls over b at the end
export const env = (t, dur, a = 0.1, b = 0.1) => Math.min(a > 0 ? smooth(t / a) : 1, b > 0 ? smooth((dur - t) / b) : 1) * (t >= 0 && t <= dur ? 1 : 0);
// 0..1 progress of t inside [t0, t1]
export const span = (t, t0, t1) => sat((t - t0) / Math.max(1e-6, t1 - t0));

// ---------------------------------------------------------------- colour ('#rrggbb' in, css strings out; cached)
const RGB = new Map();
export function rgb(hex) {
  let v = RGB.get(hex);
  if (v) return v;
  const h = typeof hex === 'string' && /^#[0-9a-f]{6}$/i.test(hex) ? hex : '#ff00ff';
  v = [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];
  if (RGB.size > 4000) RGB.clear();
  RGB.set(hex, v);
  return v;
}
const hx2 = (n) => Math.round(clamp(n, 0, 255)).toString(16).padStart(2, '0');
export const toHex = (r, g, b) => `#${hx2(r)}${hx2(g)}${hx2(b)}`;
export function mixHex(a, b, k) { const A = rgb(a), B = rgb(b); k = sat(k); return toHex(A[0] + (B[0] - A[0]) * k, A[1] + (B[1] - A[1]) * k, A[2] + (B[2] - A[2]) * k); }
export function rgba(hex, a = 1) { const c = rgb(hex); return `rgba(${c[0]},${c[1]},${c[2]},${+clamp(a, 0, 1).toFixed(3)})`; }
export const darker = (hex, k) => mixHex(hex, '#000000', k);
export const lighter = (hex, k) => mixHex(hex, '#ffffff', k);
export const lum = (hex) => { const c = rgb(hex); return (c[0] * 0.3 + c[1] * 0.59 + c[2] * 0.11) / 255; };
export const isHex = (c) => typeof c === 'string' && /^#[0-9a-f]{6}$/i.test(c);
export const hexOr = (c, fb) => (isHex(c) ? c : fb);
// a colour pushed toward a hue's shadow: darker and cooler/warmer (cel shadow tones look better than plain black mixes)
export const shadeOf = (hex, k = 0.32, toward = '#2a1638') => mixHex(hex, toward, k);

// ---------------------------------------------------------------- settings
// (re-read at most twice a second, like util.js fxSettings, and at once when another tab writes it)
const HS = { on: true, reducedMotion: false, reducedFlash: false, quality: 'high', shake: true };
let hsRead = -1e9;
export function hdSettings(now = (globalThis.performance?.now?.() ?? 0)) {
  if (now - hsRead < 500) return HS;
  hsRead = now;
  const f = fxSettings(now);
  // (live cinematics, src/anime/live: the drawn overlay is OFF unless a setting asks for it - cinematics show the real
  // player; cineHD === true brings the old illustrated scenes back for comparison)
  let on = false;
  try { const s = JSON.parse(globalThis.localStorage?.getItem?.('anime.fx') || 'null'); if (s && s.cineHD === true) on = true; } catch { /* (no storage) */ }
  HS.on = on; HS.reducedMotion = !!f.reducedMotion; HS.reducedFlash = !!f.reducedFlash; HS.quality = f.quality || 'high'; HS.shake = f.shake !== false;
  return HS;
}
export function hdSettingsDirty() { hsRead = -1e9; }
if (typeof addEventListener === 'function') addEventListener('storage', (e) => { if (e.key === 'anime.fx') hsRead = -1e9; });

// ---------------------------------------------------------------- canvases
let factory = null;
export function setCanvasFactory(fn) { factory = fn; }
const hasDom = () => typeof document !== 'undefined' && !!document?.createElement && !!document?.body;
export function makeCanvas(w, h) {
  w = Math.max(1, Math.ceil(w)); h = Math.max(1, Math.ceil(h));
  if (factory) return factory(w, h);
  if (hasDom()) { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; }
  if (typeof OffscreenCanvas === 'function') return new OffscreenCanvas(w, h);
  return null;
}
// the cache of static layers (pre-blurred glows, tone tiles, title plates, rendered busts): LRU by key
const CACHE = new Map(); let CACHE_PX = 0;
const CACHE_MAX_PX = 1920 * 1080 * 10;
export function cached(key, w, h, draw) {
  let e = CACHE.get(key);
  if (e) { CACHE.delete(key); CACHE.set(key, e); return e.c; }
  const c = makeCanvas(w, h);
  if (!c) return null;
  const g = c.getContext('2d', { willReadFrequently: true });
  try { draw(g, c.width, c.height); } catch (err) { report(err, 'anim.hd.cache'); }
  e = { c, px: c.width * c.height };
  CACHE.set(key, e); CACHE_PX += e.px;
  while (CACHE_PX > CACHE_MAX_PX && CACHE.size > 1) { const [k, v] = CACHE.entries().next().value; CACHE.delete(k); CACHE_PX -= v.px; }
  return c;
}
export const cacheStats = () => ({ n: CACHE.size, mpx: +(CACHE_PX / 1e6).toFixed(2) });
export function clearCache() { CACHE.clear(); CACHE_PX = 0; }
export const report = (e, where) => { try { (globalThis.__reportError || console.error)(e, where || 'anim.hd'); } catch { /* (fine) */ } };

// ---------------------------------------------------------------- the overlay
let O = null;
export function overlay(anime) {
  if (O) { fit(O); return O; }
  if (!hasDom() || !anime?.ctx?.canvas) return null;
  const game = anime.ctx.canvas;
  if (!game.style) return null;
  const cv = document.createElement('canvas');
  cv.id = 'cine-hd';
  cv.setAttribute('aria-hidden', 'true');
  Object.assign(cv.style, { position: 'fixed', left: '0px', top: '0px', pointerEvents: 'none', zIndex: '8', display: 'none' });
  document.body.appendChild(cv);
  const g = cv.getContext('2d');
  if (!g) { cv.remove(); return null; }
  O = { cv, g, game, W: 0, H: 0, dpr: 1, s: 1, cssW: 0, cssH: 0, shown: false, key: '', dirty: false };
  fit(O);
  return O;
}
// match the game canvas's CSS box (main.js sizes it to a whole multiple of the logical size), at device resolution
function fit(o) {
  const dpr = globalThis.devicePixelRatio || 1, gs = o.game.style;
  const cssW = parseFloat(gs.width) || o.game.clientWidth || o.game.width, cssH = parseFloat(gs.height) || o.game.clientHeight || o.game.height;
  const key = `${cssW}x${cssH}@${dpr}:${o.game.width}x${o.game.height}`;
  if (key === o.key) return;
  o.key = key; o.dpr = dpr; o.cssW = cssW; o.cssH = cssH;
  const sz = overlaySize(cssW, cssH, dpr, o.game.width, o.game.height);
  o.W = sz.W; o.H = sz.H; o.k = sz.k;
  o.cv.width = o.W; o.cv.height = o.H;
  o.cv.style.width = `${cssW}px`; o.cv.style.height = `${cssH}px`;
  o.cv.style.imageRendering = 'pixelated';                   // (the last device step is nearest too, as the game's own)
  o.s = o.W / Math.max(1, o.game.width);
  o.g.imageSmoothingEnabled = false;
}
// The overlay's backing store is the game canvas times a WHOLE number k (k = the device scale rounded), so the
// buffer -> overlay upscale is an integer nearest-neighbour one: one pixel size for the whole frame. The browser then
// shows it in the game's CSS box with image-rendering: pixelated, exactly as it shows the game canvas.
export function overlaySize(cssW, cssH, dpr, gw, gh) {
  const k = Math.max(1, Math.round((cssW * dpr) / Math.max(1, gw)));
  return { W: Math.max(1, gw) * k, H: Math.max(1, gh) * k, k };
}
export function show(o, on) {
  if (!o || o.shown === on) return;
  o.shown = on;
  o.cv.style.display = on ? 'block' : 'none';
  if (!on) { o.g.setTransform(1, 0, 0, 1, 0, 0); o.g.clearRect(0, 0, o.W, o.H); }
}
export const overlayOf = () => O;

// ---------------------------------------------------------------- the pixel pass (A13: pixel art ONLY)
// Every cutscene frame is drawn into the game-sized buffer and then made into clean pixel art before the nearest-
// neighbour upscale: (1) alpha is thresholded (each pixel fully on or off); (2) a limited palette is built: the
// colours the frame registered (keep(): the figure's tones, the Style's colours) plus the frame's flat colour areas
// (2x2 blocks of one colour), merged greedily so near shades collapse into hard bands; every other pixel (the
// canvas's anti-aliased edge blends, any gradient step) snaps to its nearest palette colour; (3) a snapped pixel whose
// four neighbours agree is an orphan and takes their colour. The result has hard-edged cel bands, clean outlines and
// no soft pixel anywhere. Headless (a stub canvas without real image data) it does nothing.
export const FRAME_PAL = new Set();
export function keep(...cols) { for (const c of cols) if (isHex(c)) FRAME_PAL.add(c); }
const QZ = { snap: null, pr: null, pg: null, pb: null, pv: null, n: 0, stats: { pal: 0, snapped: 0, orphans: 0 } };
const QMAX = 56, QMERGE = 20 * 20 * 3;
const qd = (r, g, b, i) => { const dr = r - QZ.pr[i], dg = g - QZ.pg[i], db = b - QZ.pb[i]; return 2 * dr * dr + 4 * dg * dg + 3 * db * db; };
function palPush(v) {
  const i = QZ.n++;
  QZ.pr[i] = v & 255; QZ.pg[i] = (v >>> 8) & 255; QZ.pb[i] = (v >>> 16) & 255; QZ.pv[i] = v;
}
// two open-addressing hash tables in typed arrays (colour -> count, colour -> snapped colour), cleared by generation
const QHB = 14, QHS = 1 << QHB, QHM = QHS - 1, HFULL = (QHS * 0.7) | 0;
const HT = { k: new Uint32Array(QHS), v: new Uint32Array(QHS), g: new Uint32Array(QHS), gen: 0, fill: 0 };
const HC = { k: new Uint32Array(QHS), v: new Int32Array(QHS), g: new Uint32Array(QHS), gen: 0, fill: 0 };
const hslot = (T, key) => { let h = Math.imul(key ^ (key >>> 13), 0x5bd1e995) >>> (32 - QHB); while (T.g[h] === T.gen && T.k[h] !== key) h = (h + 1) & QHM; return h; };
function hreset(T) { T.gen = (T.gen + 1) >>> 0; if (!T.gen) { T.g.fill(0); T.gen = 1; } T.fill = 0; }
function nearest(v) {
  const r = v & 255, gg = (v >>> 8) & 255, b = (v >>> 16) & 255;
  let best = 0, bd = Infinity;
  for (let k = 0; k < QZ.n; k++) { const dd = qd(r, gg, b, k); if (dd < bd) { bd = dd; best = k; } }
  return QZ.pv[best];
}
export function pixelize(g, W, H) {
  let img = null;
  try { img = g.getImageData(0, 0, W, H); } catch { return null; }
  if (!img?.data || img.data.length < W * H * 4 || !img.data.buffer) return null;
  const d = new Uint32Array(img.data.buffer, img.data.byteOffset, W * H), n = W * H;
  if (!QZ.pr) { const m = QMAX + 96; QZ.pr = new Int32Array(m); QZ.pg = new Int32Array(m); QZ.pb = new Int32Array(m); QZ.pv = new Uint32Array(m); }
  // (1) alpha: on or off (row 0 now, each next row just before the row above it is counted)
  const fixRow = (y) => { for (let i = y * W, e = i + W; i < e; i++) { const v = d[i]; if (v < 0xff000000) d[i] = v >= 0x80000000 ? (v | 0xff000000) >>> 0 : 0; } };
  fixRow(0);
  // (2) the flat colour areas (runs of 2x2 blocks), counted
  hreset(HC);
  const CK = HC.k, CV = HC.v, CG = HC.g;
  const bump = (key, c) => { if (HC.fill >= HFULL) return; const h = hslot(HC, key); if (CG[h] !== HC.gen) { CG[h] = HC.gen; CK[h] = key; CV[h] = 0; HC.fill++; } CV[h] += c; };
  for (let y = 0; y < H - 1; y++) {
    fixRow(y + 1);
    let run = 0, rv = 0;
    for (let x = 0, i = y * W; x < W - 1; x++, i++) {
      const v = d[i];
      if (v !== 0 && v === d[i + 1] && v === d[i + W] && v === d[i + W + 1]) { if (v === rv) run++; else { if (run) bump(rv, run); rv = v; run = 1; } }
    }
    if (run) bump(rv, run);
  }
  // the palette: the registered colours first, then the flat areas by size, merging near shades
  QZ.n = 0;
  hreset(HT);
  const TK = HT.k, TV = HT.v, TG = HT.g;
  const put = (key, out) => { const h = hslot(HT, key); if (TG[h] !== HT.gen) { TG[h] = HT.gen; TK[h] = key; HT.fill++; } TV[h] = out; };
  const inPal = (key) => { const h = hslot(HT, key); return TG[h] === HT.gen; };
  for (const c of FRAME_PAL) { if (QZ.n >= 90) break; const [r, gg, b] = rgb(c), v = (0xff000000 | (b << 16) | (gg << 8) | r) >>> 0; if (!inPal(v)) { put(v, v); palPush(v); } }
  const fixed = QZ.n;
  const flat = [];
  for (let h = 0; h < QHS; h++) if (CG[h] === HC.gen && CV[h] >= 3) flat.push(h);
  flat.sort((a, b) => CV[b] - CV[a]);
  for (const h of flat) {
    if (QZ.n >= fixed + QMAX) break;
    const v = CK[h];
    if (inPal(v)) continue;
    const r = v & 255, gg = (v >>> 8) & 255, b = (v >>> 16) & 255;
    let near = false;
    for (let i = 0; i < QZ.n; i++) if (qd(r, gg, b, i) < QMERGE) { near = true; break; }
    if (near) continue;
    put(v, v); palPush(v);
  }
  if (!QZ.n) { g.putImageData(img, 0, 0); return null; }
  // (3) snap everything else to its nearest palette colour (each colour looked up once: the table remembers it)
  if (!QZ.snap || QZ.snap.length !== n) QZ.snap = new Uint8Array(n);
  const snap = QZ.snap;
  let pin = 0, pout = 0, psn = 0, snapped = 0;
  for (let i = 0; i < n; i++) {
    const v = d[i];
    if (v === pin) { d[i] = pout; snap[i] = psn; snapped += psn; continue; }
    let out = 0;
    if (v === 0) out = 0;
    else {
      const h = hslot(HT, v);
      if (TG[h] === HT.gen) out = TV[h];
      else { out = nearest(v); if (HT.fill < HFULL) { TG[h] = HT.gen; TK[h] = v; TV[h] = out; HT.fill++; } }
    }
    pin = v; pout = out; psn = out !== v ? 1 : 0; d[i] = out; snap[i] = psn; snapped += psn;
  }
  // (4) orphans: a snapped pixel whose four neighbours agree takes their colour
  let orph = 0;
  for (let y = 1; y < H - 1; y++) for (let x = 1, i = y * W + 1; x < W - 1; x++, i++) {
    if (!snap[i]) continue;
    const l = d[i - 1];
    if (l !== d[i] && l === d[i + 1] && l === d[i - W] && l === d[i + W]) { d[i] = l; orph++; }
  }
  g.putImageData(img, 0, 0);
  QZ.stats.pal = QZ.n; QZ.stats.snapped = snapped; QZ.stats.orphans = orph;
  return QZ.stats;
}
export const pixelStats = () => ({ ...QZ.stats });
// a dithered veil: a translucent wash done the pixel way (an ordered 4x4 Bayer pattern of fully-on pixels), a = 0..1.
// Returns a fillStyle (the colour itself when a ~ 1, null when a ~ 0).
const DITH = new Map();
const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];
export function dither(g, col, a) {
  const lvl = Math.round(clamp(a, 0, 1) * 16);
  if (lvl <= 0) return null;
  if (lvl >= 16) return col;
  const key = `${col}|${lvl}`;
  let p = DITH.get(key);
  if (p === undefined) {
    const c = makeCanvas(4, 4);
    p = col;
    if (c) {
      const cg = c.getContext('2d', { willReadFrequently: true });
      cg.fillStyle = col;
      for (let i = 0; i < 16; i++) if (BAYER[i] < lvl) cg.fillRect(i % 4, (i / 4) | 0, 1, 1);
      p = g.createPattern?.(c, 'repeat') || col;
    }
    DITH.set(key, p);
    if (DITH.size > 600) DITH.delete(DITH.keys().next().value);
  }
  return p;
}
// (in buffer pixels: the pattern must sit on the buffer's own grid, so the transform is reset)
export function veil(g, x, y, w, h, col, a) {
  const f = dither(g, col, a); if (!f) return;
  g.save(); g.setTransform(1, 0, 0, 1, 0, 0); g.fillStyle = f; g.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h)); g.restore();
}
