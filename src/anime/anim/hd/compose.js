// anim/hd/compose.js - composition for the HD cinematics (Agent 12): letterbox bars that slam in, diagonal manga
// cut-in panels with thick ink borders that slide and overshoot, split screens, the game frame as a backdrop (frozen,
// pre-blurred once for depth of field, graded), vignette, colour grading, camera shake. Device-pixel coordinates.
import { clamp, lerp, ease, rgba, makeCanvas, hexOr } from './core.js';
import { poly, linGrad, radGrad } from './paint.js';

// ---------------------------------------------------------------- letterbox
// k: 0..1 how far in; size: fraction of H per bar. Slams: outExpo in, a 2-frame overshoot
export function letterbox(g, W, H, k, size = 0.11, col = '#000000') {
  if (k <= 0) return;
  const bh = Math.round(H * size * k);
  g.fillStyle = col; g.fillRect(0, 0, W, bh); g.fillRect(0, H - bh, W, bh);
}
// the bars' amount at time t of a shot of length dur (in over a, out over b)
export const barsK = (t, dur, a = 0.22, b = 0.25) => Math.min(ease.outExpo(t / a) * (t < a ? 1.06 : 1), 1 - ease.inCubic((t - (dur - b)) / b));

// ---------------------------------------------------------------- panels
// a quad panel from a rect [x, y, w, h] (px) with slanted edges: sl = [top, right, bottom, left] slant px
export function quad(x, y, w, h, sl = [0, 0, 0, 0]) {
  return [[x + (sl[3] > 0 ? sl[3] : 0), y + (sl[0] < 0 ? -sl[0] : 0)], [x + w - (sl[1] < 0 ? -sl[1] : 0), y + (sl[0] > 0 ? sl[0] : 0)],
    [x + w - (sl[1] > 0 ? sl[1] : 0), y + h - (sl[2] < 0 ? -sl[2] : 0)], [x + (sl[3] < 0 ? -sl[3] : 0), y + h - (sl[2] > 0 ? sl[2] : 0)]];
}
// draw a manga panel: the polygon pts, content(g) clipped inside it, then the white gutter and the ink border.
// o: { ink, gutter (px), border (px), dx, dy (slide offset px), alpha, shadow }
export function panel(g, pts, content, o = {}) {
  const dx = o.dx || 0, dy = o.dy || 0, P = pts.map(([x, y]) => [x + dx, y + dy]);
  g.save();
  if (o.alpha != null) g.globalAlpha = clamp(o.alpha, 0, 1);
  if (o.shadow !== false) { g.fillStyle = rgba('#000000', 0.45); g.beginPath(); poly(g, P.map(([x, y]) => [x + (o.border ?? 8) * 1.6, y + (o.border ?? 8) * 1.6])); g.fill(); }
  g.save(); g.beginPath(); poly(g, P); g.clip();
  g.translate(dx, dy);
  try { content(g); } finally { g.restore(); }
  g.lineJoin = 'miter';
  if ((o.gutter ?? 10) > 0) { g.strokeStyle = o.gutterCol || '#f4efe6'; g.lineWidth = (o.border ?? 8) + (o.gutter ?? 10) * 2; g.beginPath(); poly(g, P); g.stroke(); }
  g.strokeStyle = o.ink || '#0b0710'; g.lineWidth = o.border ?? 8; g.beginPath(); poly(g, P); g.stroke();
  g.restore();
}
// the slide offset of a panel entering from a side with an overshoot: dir 'left' | 'right' | 'up' | 'down'
export function slideIn(t, dur, dir, W, H, s = 1.5) {
  const k = 1 - ease.outBack(t / Math.max(0.01, dur), s);
  const d = dir === 'left' ? [-W, 0] : dir === 'right' ? [W, 0] : dir === 'up' ? [0, -H] : dir === 'down' ? [0, H] : [0, 0];
  return [d[0] * k, d[1] * k];
}

// ---------------------------------------------------------------- the backdrop: the game frame, upscaled, held
// The game canvas copied into a small offscreen once per `key` (a hold freezes the sim: one copy for the whole hold),
// optionally pre-blurred (depth of field) and desaturated with ctx.filter on the SMALL canvas (cheap), then drawn
// scaled to the overlay. key null: copy every frame (live), no filter.
const SNAP = { c: null, key: undefined, f: '' };
export function backdrop(g, O, o = {}) {
  const gc = O.game, gw = gc.width, gh = gc.height;
  const filter = [o.blur ? `blur(${o.blur}px)` : '', o.mono ? `grayscale(${o.mono})` : '', o.contrast ? `contrast(${o.contrast})` : '', o.bright ? `brightness(${o.bright})` : ''].filter(Boolean).join(' ');
  if (!SNAP.c || SNAP.c.width !== gw || SNAP.c.height !== gh) { SNAP.c = makeCanvas(gw, gh); SNAP.key = undefined; }
  const sc = SNAP.c;
  if (!sc) return false;
  if (o.key == null || o.key !== SNAP.key || filter !== SNAP.f) {
    const s = sc.getContext('2d', { willReadFrequently: true });
    s.setTransform(1, 0, 0, 1, 0, 0); s.clearRect(0, 0, gw, gh);
    if (filter && 'filter' in s) s.filter = filter;
    // (a blur pulls in transparent edges: draw a little oversized so the edges stay filled)
    const m = o.blur ? o.blur * 2 : 0;
    s.drawImage(gc, -m, -m, gw + m * 2, gh + m * 2);
    if ('filter' in s) s.filter = 'none';
    SNAP.key = o.key; SNAP.f = filter;
  }
  const z = o.zoom ?? 1, cx = o.cx ?? O.W / 2, cy = o.cy ?? O.H / 2;
  g.save();
  g.imageSmoothingEnabled = !!o.blur || o.smooth === true;
  g.globalAlpha = o.alpha ?? 1;
  g.translate(cx, cy); g.scale(z, z); g.translate(-cx, -cy);
  g.drawImage(sc, 0, 0, gw, gh, 0, 0, O.W, O.H);
  g.restore();
  return true;
}
export const resetBackdrop = () => { SNAP.key = undefined; };

// ---------------------------------------------------------------- grading and vignette
export function vignette(g, W, H, o = {}) {
  const col = o.col || '#000000', a = o.alpha ?? 0.75, inner = o.inner ?? 0.35, cx = o.cx ?? W / 2, cy = o.cy ?? H / 2;
  const R = Math.hypot(Math.max(cx, W - cx), Math.max(cy, H - cy));
  g.save(); g.globalCompositeOperation = o.mode || 'source-over';
  g.fillStyle = radGrad(g, cx, cy, R * inner, R, [[0, col, 0], [0.55, col, a * 0.6], [1, col, a]]);
  g.fillRect(0, 0, W, H);
  g.restore();
}
// colour grade: a full-frame colour through a blend mode ('soft-light', 'overlay', 'color', 'multiply', 'screen')
export function grade(g, W, H, col, mode = 'soft-light', a = 0.5) {
  if (a <= 0) return;
  g.save(); g.globalCompositeOperation = mode; g.globalAlpha = clamp(a, 0, 1); g.fillStyle = hexOr(col, '#000000'); g.fillRect(0, 0, W, H); g.restore();
}
// a vertical two-colour grade (top -> bottom) through a blend mode
export function gradeV(g, W, H, top, bot, mode = 'soft-light', a = 0.6) {
  g.save(); g.globalCompositeOperation = mode; g.globalAlpha = clamp(a, 0, 1);
  g.fillStyle = linGrad(g, 0, 0, 0, H, [[0, top], [1, bot]]); g.fillRect(0, 0, W, H); g.restore();
}
// a dark backdrop field with a light gradient (for full-screen panels)
export function field(g, W, H, top, bot) { g.fillStyle = linGrad(g, 0, 0, 0, H, [[0, top], [1, bot]]); g.fillRect(0, 0, W, H); }

// ---------------------------------------------------------------- shake: a decaying deterministic offset (px)
export function shakeAt(t, amp, freq = 38, decay = 6) {
  if (amp <= 0 || t < 0) return [0, 0];
  const e = Math.exp(-t * decay) * amp;
  return [Math.sin(t * freq * 1.13 + 1.7) * e, Math.cos(t * freq * 0.91 + 0.3) * e * 0.8];
}
export { lerp };
