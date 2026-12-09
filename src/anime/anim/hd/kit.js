// anim/hd/kit.js - the anime camera language for the cutscenes (Agent 13, docs/anime/anim.md s.12), pixel-art only:
// everything here draws into the game-sized buffer with hard edges (the pixel pass snaps the rest), no gradients, no
// blur. Floods are concentric hard bands, washes are ordered dithers, glows are banded rings.
//
//   F(R, cam, look, pose, o)           the hero (hero.js) under a stage camera (stage.js withCam)
//   flood(g, W, H, cols, cx, cy)       a colour flood: hard concentric bands, outer -> inner
//   bandsV(g, W, H, cols)              hard horizontal bands top -> bottom (a sky, a floor glow)
//   burst(g, cx, cy, r0, r1, n, col)   a jagged star burst (impact shapes)
//   speedDir(g, W, H, ang, t, col)     directional speed lines (streaks across the frame)
//   speedRad(g, W, H, cx, cy, t, col)  radial speed lines toward a focus (stage.speed, re-rolled at 24 fps)
//   impact(R, lt, draw, o)             the 2-3 frame impact: white / black / accent, the subject as a silhouette,
//                                      jagged bursts and speed lines (reduced flash: dark frames only)
//   eyeSlit(R, cam, look, pose, o)     the horizontal eye-slit cut-in panel over the frame
//   split(R, panels, lt)               diagonal split panels (each its own clip and shot), white gutters, slide-in
//   halftone(g, x, y, w, h, col, k)    screen-tone dots (a pixel pattern) over a rect (clip it to a shape first)
//   sfx(g, text, x, y, o)              bold stylised sound-effect lettering (kana), ink outline, tilted
//   afterimages(R, cam, look, poses, cols)  the smear / afterimage trail of a fast move
import { clamp, lerp, mixHex, darker, lighter, rgba, keep, dither, veil, makeCanvas } from './core.js';
import { withCam } from './stage.js';
import { heroC as hero } from './hero.js';
import { prng } from '../../fx/prng.js';

const TAU = Math.PI * 2;

export function F(R, cam, look, pose, o = {}) {
  withCam(R.g, R.W, R.H, cam, () => hero(R.g, look, pose, { t: R.t, ...o }));
}
export function flood(g, W, H, cols, cx = W / 2, cy = H / 2, k = 1) {
  keep(...cols);
  const n = cols.length, Rr = Math.hypot(W, H) * 0.62 * k;
  g.fillStyle = cols[0]; g.fillRect(0, 0, W, H);
  for (let i = 1; i < n; i++) {
    const r = Rr * (1 - i / n);
    g.fillStyle = cols[i]; g.beginPath(); g.ellipse(Math.round(cx), Math.round(cy), Math.round(r * 1.25), Math.round(r * 0.9), 0, 0, TAU); g.fill();
  }
}
export function bandsV(g, W, H, cols, y0 = 0, y1 = H) {
  keep(...cols);
  const n = cols.length, h = (y1 - y0) / n;
  for (let i = 0; i < n; i++) { g.fillStyle = cols[i]; g.fillRect(0, Math.round(y0 + i * h), W, Math.ceil(h) + 1); }
}
export function burst(g, cx, cy, r0, r1, n, col, seed = 1, rot = 0) {
  keep(col);
  const Rn = prng(seed);
  g.fillStyle = col; g.beginPath();
  for (let i = 0; i < n * 2; i++) {
    const a = rot + (i / (n * 2)) * TAU + (Rn() - 0.5) * 0.12, r = i % 2 ? r0 * (0.8 + Rn() * 0.4) : r1 * (0.65 + Rn() * 0.5);
    g[i ? 'lineTo' : 'moveTo'](cx + Math.cos(a) * r, cy + Math.sin(a) * r);
  }
  g.closePath(); g.fill();
}
export function speedDir(g, W, H, ang, t, col, { n = 26, seed = 7, w = 2, len = 0.5 } = {}) {
  keep(col);
  const Rn = prng(seed * 31 + Math.floor(t * 24)), c = Math.cos(ang), s = Math.sin(ang), L = Math.hypot(W, H);
  g.fillStyle = col;
  for (let i = 0; i < n; i++) {
    const off = (Rn() - 0.5) * L, along = (Rn() - 0.5) * L, l = L * len * (0.3 + Rn() * 0.7), ww = w * (0.5 + Rn());
    const x = W / 2 + c * along - s * off, y = H / 2 + s * along + c * off;
    g.beginPath(); g.moveTo(x, y); g.lineTo(x + c * l - s * ww, y + s * l + c * ww); g.lineTo(x + c * l * 1.02, y + s * l * 1.02); g.closePath(); g.fill();
  }
}
export function speedRad(g, W, H, cx, cy, t, col, { n = 40, inner = 0.3, w = 3, seed = 5 } = {}) {
  keep(col);
  const Rn = prng(seed * 31 + Math.floor(t * 24)), Rr = Math.hypot(W, H);
  g.fillStyle = col;
  for (let i = 0; i < n; i++) {
    const an = Rn() * TAU, r0 = Rr * (inner + Rn() * 0.22), ww = w * (0.4 + Rn());
    const c = Math.cos(an), s = Math.sin(an);
    g.beginPath(); g.moveTo(cx + c * r0, cy + s * r0); g.lineTo(cx + c * Rr - s * ww, cy + s * Rr + c * ww); g.lineTo(cx + c * Rr + s * ww, cy + s * Rr - c * ww); g.fill();
  }
}
// the impact frame: f 0 white + ink, f 1 ink + white (inverted), f 2 the accent; the subject drawn as a silhouette
export function impact(R, lt, draw, o = {}) {
  const { g, W, H } = R, fd = o.fd ?? 0.034, cx = o.cx ?? W / 2, cy = o.cy ?? H * 0.45;
  const acc = o.col || '#ff3048', ink = '#0c0610';
  let f = Math.floor(lt / fd) % 3;
  if (R.fx.rf) f = 3;                                     // reduced flash: one dark frame, no strobe
  const bg = [ '#ffffff', ink, acc, darker(acc, 0.78)][f], fg = [ink, '#ffffff', ink, acc][f];
  keep(bg, fg);
  g.fillStyle = bg; g.fillRect(0, 0, W, H);
  speedRad(g, W, H, cx, cy, R.t, fg, { n: 46, inner: 0.16, w: 6, seed: 9 + f });
  burst(g, cx, cy, Math.min(W, H) * 0.16, Math.min(W, H) * 0.46, 13, f === 2 ? '#ffffff' : fg, 41 + f, lt * 2);
  burst(g, cx, cy, Math.min(W, H) * 0.1, Math.min(W, H) * 0.3, 11, bg, 43 + f, -lt * 3);
  if (draw) draw(f === 1 ? '#ffffff' : f === 3 ? acc : ink, f);
}
// the horizontal eye-slit cut-in: a band across the frame showing the eyes, black above and below
export function eyeSlit(R, cam, look, pose, o = {}) {
  const { g, W, H } = R, y0 = Math.round(H * (o.y0 ?? 0.36)), y1 = Math.round(H * (o.y1 ?? 0.62));
  const k = o.open ?? 1, my = (y0 + y1) / 2, hh = Math.max(1, Math.round(((y1 - y0) / 2) * k));
  if (o.bars !== false) { g.fillStyle = '#000000'; g.fillRect(0, 0, W, H); }
  g.save(); g.beginPath(); g.rect(0, my - hh, W, hh * 2); g.clip();
  if (o.bg) o.bg(g, W, H);
  withCam(g, W, H, cam, () => hero(g, look, pose, { t: R.t, ...(o.hero || {}) }));
  if (o.over) o.over(g, W, H);
  g.restore();
  keep('#ffffff', '#000000');
  g.fillStyle = o.edge || '#ffffff'; g.fillRect(0, my - hh - 2, W, 2); g.fillRect(0, my + hh, W, 2);
}
// diagonal split panels: panels = [{ pts: [[x, y] fractions], draw(g, W, H, lt), at (s), from: [dx, dy] }]
export function split(R, panels, lt, o = {}) {
  const { g, W, H } = R;
  g.fillStyle = o.gutter || '#f4f0ea'; g.fillRect(0, 0, W, H);
  for (const p of panels) {
    const u = clamp((lt - (p.at || 0)) / 0.12, 0, 1);
    if (u <= 0) continue;
    const e = R.fx.rm ? 1 : 1 - (1 - u) ** 3, dx = (p.from?.[0] ?? -1) * W * 0.5 * (1 - e), dy = (p.from?.[1] ?? 0) * H * 0.5 * (1 - e);
    g.save(); g.translate(Math.round(dx), Math.round(dy));
    g.beginPath(); p.pts.forEach(([x, y], i) => g[i ? 'lineTo' : 'moveTo'](Math.round(x * W), Math.round(y * H))); g.closePath();
    g.save(); g.clip(); p.draw(g, W, H, lt - (p.at || 0)); g.restore();
    g.strokeStyle = '#000000'; g.lineWidth = 2; g.stroke();
    g.restore();
  }
}
// screen tone: a pixel dot pattern (2 px dots on a 4 px grid, staggered), in buffer pixels
const TONES = new Map();
export function halftone(g, x, y, w, h, col, dense = 0) {
  keep(col);
  const key = `${col}|${dense}`;
  let p = TONES.get(key);
  if (p === undefined) {
    const c = makeCanvas(8, 8); p = null;
    if (c) { const cg = c.getContext('2d', { willReadFrequently: true }); cg.fillStyle = col; const s = dense ? 4 : 8; for (let yy = 0; yy < 8; yy += s / 2) for (let xx = ((yy / (s / 2)) % 2) * (s / 2); xx < 8; xx += s) cg.fillRect(xx, yy, dense ? 2 : 2, dense ? 2 : 2); p = g.createPattern?.(c, 'repeat') || null; }
    TONES.set(key, p);
  }
  if (!p) return;
  g.save(); g.setTransform(1, 0, 0, 1, 0, 0); g.fillStyle = p; g.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h)); g.restore();
}
// bold sound-effect lettering: the kana in a heavy face, a thick ink edge, tilted; o: { size, col, edge, rot, a, t }
const SFXC = new Map();
export function sfx(g, text, x, y, o = {}) {
  const size = Math.round(o.size ?? 28), col = o.col || '#ffffff', edge = o.edge || '#000000';
  keep(col, edge);
  const k = o.t != null ? clamp(o.t / 0.08, 0, 1) : 1;
  if (k >= 1 && typeof document !== 'undefined') {                // settled: one cached sprite (text costs a rasteriser)
    const key = `${text}|${size}|${col}|${edge}|${o.rot ?? -0.12}`;
    let e = SFXC.get(key);
    if (!e) {
      const n = Math.ceil(size * (String(text).length + 1) * 1.3), c = makeCanvas(n, n), cg = c?.getContext('2d', { willReadFrequently: true });
      if (cg) { cg.translate(n / 2, n / 2); drawSfx(cg, text, size, col, edge, o.rot ?? -0.12, 1); e = { c, h: n / 2 }; SFXC.set(key, e); if (SFXC.size > 40) SFXC.delete(SFXC.keys().next().value); }
    }
    if (e) { g.drawImage(e.c, Math.round(x) - e.h, Math.round(y) - e.h); return; }
  }
  g.save(); g.translate(Math.round(x), Math.round(y)); drawSfx(g, text, size, col, edge, o.rot ?? -0.12, 1 + (1 - k) * 0.8); g.restore();
}
function drawSfx(g, text, size, col, edge, rot, sc) {
  g.rotate(rot); g.scale(sc, sc);
  g.font = `900 ${size}px "Yu Gothic UI", "Yu Gothic", "Meiryo", "MS Gothic", sans-serif`;
  g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineJoin = 'round';
  g.strokeStyle = edge; g.lineWidth = Math.max(3, size * 0.22); g.strokeText(text, 0, 0);
  g.fillStyle = col; g.fillText(text, 0, 0);
}
// the afterimage trail of a fast move: copies of the pose behind, each in a flat accent colour (a smear)
export function afterimages(R, cam, look, list, o = {}) {
  for (const it of list) F(R, cam, look, it.pose, { sil: it.col, x: it.x ?? 0, y: it.y ?? 0, ...(o.hero || {}) });
}
// a dithered veil over the frame (a translucent wash the pixel way)
export const wash = (R, col, a) => veil(R.g, 0, 0, R.W, R.H, col, a);
// a banded glow: concentric rings of the colour, fewer pixels lit toward the edge (a dithered falloff)
export function glowRings(g, x, y, r, col, a = 1) {
  keep(col, lighter(col, 0.5));
  for (const [k, al] of [[1, 0.25], [0.7, 0.5], [0.45, 0.75]]) {
    const f = dither(g, col, al * a); if (!f) continue;
    g.save(); const m = g.getTransform?.(); g.setTransform(1, 0, 0, 1, 0, 0);
    const [cx, cy] = m ? [m.a * x + m.c * y + m.e, m.b * x + m.d * y + m.f] : [x, y], rr = m ? r * Math.hypot(m.a, m.b) : r;
    g.fillStyle = f; g.beginPath(); g.arc(Math.round(cx), Math.round(cy), Math.round(rr * k), 0, TAU); g.fill(); g.restore();
  }
  g.fillStyle = lighter(col, 0.5); g.beginPath(); g.arc(x, y, r * 0.2, 0, TAU); g.fill();
}
// pixel puffs of smoke / mist (two tones, hard edged), drifting
// smoke / mist: banks of cloud clusters (overlapping circles), three cel tones drawn pass by pass so the clusters merge
// into one bank: the shadow underneath, the body, a lighter top
export function puffs(g, W, H, t, col, { n = 14, seed = 91, y0 = 0.55, a = 1, sp = 24 } = {}) {
  const lo = darker(col, 0.22), hi = lighter(col, 0.22);
  keep(col, lo, hi);
  const Rn = prng(seed), list = [];
  for (let i = 0; i < n; i++) {
    const x = ((Rn() * W + t * (sp * 0.6 + Rn() * sp)) % (W + 120)) - 60, y = H * (y0 + Rn() * (1 - y0)) - Math.sin(t * 0.8 + i) * 3, r = 10 + Rn() * 16, on = Rn() <= a;
    if (on) list.push([x, y, r]);
  }
  const LOBES = [[-1.0, 0.2, 0.55], [-0.45, -0.25, 0.8], [0.25, -0.4, 0.9], [0.9, -0.05, 0.7], [1.4, 0.25, 0.5]];
  const pass = (fill, dy, k, dx = 0) => {
    g.fillStyle = fill; g.beginPath();
    for (const [x, y, r] of list) for (const [lx, ly, lr] of LOBES) { const cx = x + (lx + dx) * r, cy = y + (ly + dy) * r, rr = lr * r * k; g.moveTo(cx + rr, cy); g.arc(cx, cy, rr, 0, TAU); }
    g.fill();
  };
  pass(lo, 0.22, 1); pass(col, 0, 1); pass(hi, -0.2, 0.62, -0.12);
}
export { rgba, mixHex, darker, lighter, lerp };
