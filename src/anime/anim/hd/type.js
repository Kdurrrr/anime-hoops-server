// anim/hd/type.js - anime title cards for the HD cinematics (Agent 12). Heavy italic display type from the system font
// stack (no font files): a thick ink outline, an outer outline in the Style colour, an inner gradient, a hard drop
// shadow, a shear, a per-letter slam-in with scale overshoot and a shake on landing, a subtitle line and an optional
// vertical accent line. Never the pixel font.
import { clamp, ease, rgba, lighter, darker, mixHex } from './core.js';
import { linGrad } from './paint.js';

export const DISPLAY = "Impact, 'Arial Black', Haettenschweiler, 'Franklin Gothic Heavy', 'Segoe UI Black', sans-serif";
export const TEXT = "'Segoe UI', 'Helvetica Neue', Arial, sans-serif";

// title(g, W, H, text, o): o = {
//   t (s since the card started), dur, x (0..1, default 0.5), y (0..1), size (px cap height-ish; default fits W),
//   col (main colour: the inner gradient), hi (the gradient's light end), ink, edge (outer outline colour),
//   shear (-0.2 italic lean), stagger (s per letter), slam (true), rm (reduced motion), sub, subCol, accent (colour of
//   a vertical accent line), track (letter spacing, em), align ('center' | 'left'), out (fade over the last s) }
export function title(g, W, H, text, o = {}) {
  const t = o.t ?? 1, rm = !!o.rm, str = String(text || '');
  if (!str) return;
  const font = (px) => `italic 900 ${Math.round(px)}px ${DISPLAY}`;
  let size = o.size ?? Math.min(H * 0.2, W * 0.12);
  g.save();
  g.font = font(size);
  const track = (o.track ?? 0.02) * size;
  const ws = [...str].map((ch) => g.measureText(ch).width + track);
  let total = ws.reduce((a, b) => a + b, 0) - track;
  const maxW = W * (o.maxW ?? 0.86);
  if (total > maxW) { const k = maxW / total; size *= k; g.font = font(size); for (let i = 0; i < ws.length; i++) ws[i] *= k; total *= k; }
  const cx = (o.x ?? 0.5) * W, cy = (o.y ?? 0.45) * H, shear = o.shear ?? -0.18;
  const col = o.col || '#ffffff', hi = o.hi || lighter(col, 0.85), lo = o.lo || darker(col, 0.25), ink = o.ink || '#0b0710', edge = o.edge || col;
  const stagger = o.stagger ?? 0.035, slamT = 0.16, outT = o.out ?? 0.12, dur = o.dur ?? 99;
  const fadeOut = clamp((dur - t) / outT, 0, 1);
  let x = (o.align === 'left' ? cx : cx - total / 2);
  // the accent: a vertical line through the title's left side, and a horizontal bar behind it
  if (o.accent) {
    const k = rm ? 1 : ease.outExpo(t / 0.25);
    g.globalAlpha = fadeOut;
    g.fillStyle = rgba(o.accent, 0.9);
    g.save(); g.translate(cx, cy - size * 0.36); g.transform(1, 0, shear, 1, 0, 0);
    g.fillRect(-total / 2 - size * 0.35, -size * 1.1 * k, size * 0.08, size * 2.2 * k);
    g.fillRect(-W, size * 0.52, W * 2 * k, size * 0.05);
    g.restore();
  }
  g.textBaseline = 'alphabetic'; g.textAlign = 'left';
  g.lineJoin = 'round'; g.miterLimit = 2;
  const grad = linGrad(g, 0, cy - size * 0.75, 0, cy + size * 0.05, [[0, hi], [0.48, col], [0.52, lo], [1, col]]);
  const chars = [...str];
  for (let i = 0; i < chars.length; i++) {
    const ch = chars[i], w = ws[i], lt = t - i * stagger;
    if (lt < 0) { x += w; continue; }
    let sc = 1, a = 1, jx = 0, jy = 0;
    if (!rm && o.slam !== false) {
      const u = clamp(lt / slamT, 0, 1);
      sc = 1 + 2.4 * (1 - ease.outBack(u, 2.2));
      a = clamp(u * 3, 0, 1);
      if (lt > slamT && lt < slamT + 0.14) { const s = (1 - (lt - slamT) / 0.14) * size * 0.05; jx = Math.sin(lt * 211 + i) * s; jy = Math.cos(lt * 173 + i * 2) * s; }
    } else a = clamp(lt / 0.12, 0, 1);
    g.save();
    g.globalAlpha = a * fadeOut;
    g.translate(x + w / 2 + jx, cy + jy - size * 0.36);
    g.transform(1, 0, shear, 1, 0, 0);
    g.scale(sc, sc);
    g.translate(-w / 2, size * 0.36);
    // hard drop shadow, the outer edge, the ink, the fill, a top-light sliver
    g.fillStyle = rgba(darker(edge, 0.75), 0.95); g.fillText(ch, size * 0.07, size * 0.09);
    g.strokeStyle = edge; g.lineWidth = size * 0.26; g.strokeText(ch, 0, 0);
    g.strokeStyle = ink; g.lineWidth = size * 0.13; g.strokeText(ch, 0, 0);
    g.fillStyle = grad; g.fillText(ch, 0, 0);
    g.restore();
    x += w;
  }
  // the subtitle line under the title
  if (o.sub) {
    const st = t - (o.subAt ?? 0.18);
    if (st > 0) {
      const ss = Math.max(12, size * (o.subSize ?? 0.22));
      g.font = `italic 700 ${Math.round(ss)}px ${TEXT}`;
      g.textAlign = 'center'; g.textBaseline = 'top';
      g.globalAlpha = clamp(st / 0.15, 0, 1) * fadeOut;
      const sy = cy + size * 0.22, sx = cx + (rm ? 0 : (1 - ease.outCubic(st / 0.3)) * size * 0.8);
      g.lineWidth = ss * 0.28; g.strokeStyle = ink; g.strokeText(String(o.sub), sx, sy);
      g.fillStyle = o.subCol || '#ffffff'; g.fillText(String(o.sub), sx, sy);
    }
  }
  g.restore();
}

// subtitle(g, W, H, text, o): a clean spoken line typed on (bottom), with an ink outline. o: { t, dur, y, cps, col, size }
export function subtitle(g, W, H, text, o = {}) {
  const t = o.t ?? 0, s = String(text || ''), n = Math.min(s.length, Math.floor(t * (o.cps ?? 45)) + 1);
  if (!s) return;
  const size = o.size ?? Math.max(14, H * 0.036), y = (o.y ?? 0.92) * H, dur = o.dur ?? 99;
  g.save();
  g.font = `italic 600 ${Math.round(size)}px ${TEXT}`;
  g.textAlign = 'left'; g.textBaseline = 'middle';
  const full = g.measureText(s).width, x0 = W / 2 - full / 2;
  g.globalAlpha = clamp((dur - t) / 0.15, 0, 1) * clamp(t / 0.06, 0, 1);
  g.lineJoin = 'round'; g.lineWidth = size * 0.22; g.strokeStyle = 'rgba(8,4,12,0.95)';
  const part = s.slice(0, n);
  g.strokeText(part, x0, y);
  g.fillStyle = o.col || '#f6f2ff'; g.fillText(part, x0, y);
  // a thin accent dash before the line (anime subtitle style)
  if (o.dash) { g.fillStyle = o.dash; g.fillRect(x0 - size * 1.4, y - size * 0.06, size * 0.9, size * 0.12); }
  g.restore();
}

// caption(g, W, H, text, o): top-centre caps, letter-spaced, a thin rule each side (s = { t, dur, col, rule, y })
export function caption(g, W, H, text, o = {}) {
  const t = o.t ?? 0, dur = o.dur ?? 99, size = o.size ?? Math.max(14, H * 0.034), y = (o.y ?? 0.08) * H, s = String(text || '').toUpperCase();
  if (!s) return;
  g.save();
  g.font = `900 ${Math.round(size)}px ${TEXT}`;
  const sp = size * 0.22, chars = [...s], ws = chars.map((c) => g.measureText(c).width + sp), total = ws.reduce((a, b) => a + b, 0) - sp;
  const a = clamp(t / 0.12, 0, 1) * clamp((dur - t) / 0.18, 0, 1);
  g.globalAlpha = a; g.textBaseline = 'middle'; g.textAlign = 'left';
  let x = W / 2 - total / 2;
  const rl = size * 3 * ease.outCubic(t / 0.3);
  g.fillStyle = o.rule || '#ffffff'; g.fillRect(x - size * 0.8 - rl, y - 1, rl, 2); g.fillRect(x + total + size * 0.8, y - 1, rl, 2);
  g.lineJoin = 'round'; g.lineWidth = size * 0.25; g.strokeStyle = 'rgba(8,4,12,0.9)';
  for (let i = 0; i < chars.length; i++) { g.strokeText(chars[i], x, y); g.fillStyle = o.col || '#ffffff'; g.fillText(chars[i], x, y); x += ws[i]; }
  g.restore();
}
export { mixHex };
