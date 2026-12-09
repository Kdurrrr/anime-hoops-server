// anim/hd/energy.js - energy for the HD cinematics (Agent 12): radial / linear speed lines with tapered strokes, focus
// lines, ink splashes, impact frames, light rays, lens flares, lightning with glow, flame / aura tongues from animated
// beziers, floating particles with depth (embers, petals, cards, coins, stars, mist), cracks. Device-pixel coordinates.
// Randomness: fx/prng.js seeded per call (frame buckets of 1/24 s where lines should "boil" like hand-drawn animation).
import { clamp, lerp, rgba, mixHex, lighter, darker, ease } from './core.js';
import { TAU, poly, spline, taper, taperQ, quadPts, glow, softSprite, sprite, linGrad, radGrad } from './paint.js';
import { prng } from '../../fx/prng.js';

const boil = (t, fps = 24) => Math.floor(t * fps);

// radial speed lines converging on (cx, cy): n tapered wedges from beyond the frame to an inner radius
// o: { n, inner (px), col, w (max width px), t, seed, fps, alpha, jitter, mode ('source-over'|'lighter') }
export function speedLines(g, cx, cy, W, H, o = {}) {
  const n = o.n ?? 90, R = prng((o.seed ?? 1) * 977 + boil(o.t ?? 0, o.fps ?? 24) * 131), far = Math.hypot(W, H) * 0.75;
  const inner = o.inner ?? Math.min(W, H) * 0.28, wmax = o.w ?? Math.max(4, W / 220);
  g.save(); g.globalAlpha = o.alpha ?? 1; g.globalCompositeOperation = o.mode || 'source-over'; g.fillStyle = o.col || '#000000';
  g.beginPath();
  for (let i = 0; i < n; i++) {
    const a = (i / n) * TAU + (R() - 0.5) * (TAU / n) * 1.6, r0 = inner * (0.75 + R() * 0.7), w = wmax * (0.25 + R() * R() * 1.4);
    const ca = Math.cos(a), sa = Math.sin(a), nx = -sa, ny = ca;
    const x0 = cx + ca * r0, y0 = cy + sa * r0, x1 = cx + ca * far, y1 = cy + sa * far;
    g.moveTo(x0, y0); g.lineTo(x1 + nx * w, y1 + ny * w); g.lineTo(x1 - nx * w, y1 - ny * w); g.closePath();
  }
  g.fill();
  g.restore();
}
// parallel streaks (a dash, a fall): angle a (rad, the direction of travel), across the whole frame
export function streaks(g, W, H, a, o = {}) {
  const n = o.n ?? 60, R = prng((o.seed ?? 3) * 733 + boil(o.t ?? 0, o.fps ?? 24) * 97), L = Math.hypot(W, H);
  const ca = Math.cos(a), sa = Math.sin(a), nx = -sa, ny = ca, cx = W / 2, cy = H / 2;
  g.save(); g.globalAlpha = o.alpha ?? 1; g.globalCompositeOperation = o.mode || 'source-over'; g.fillStyle = o.col || '#ffffff';
  g.beginPath();
  for (let i = 0; i < n; i++) {
    const off = (R() - 0.5) * L, along = (R() - 0.5) * L * 0.6, len = L * (0.08 + R() * 0.3) * (o.len ?? 1), w = (o.w ?? 3) * (0.3 + R());
    const x = cx + nx * off + ca * along, y = cy + ny * off + sa * along;
    g.moveTo(x, y); g.lineTo(x - ca * len + nx * w, y - sa * len + ny * w); g.lineTo(x - ca * len - nx * w, y - sa * len - ny * w); g.closePath();
  }
  g.fill();
  g.restore();
}
// an ink splash: a blobby body with droplets, seeded
export function inkSplash(g, x, y, r, o = {}) {
  const R = prng(o.seed ?? 11), pts = [], n = 22;
  for (let i = 0; i < n; i++) { const a = (i / n) * TAU, k = i % 2 ? 0.55 + R() * 0.25 : 0.85 + R() * 0.6; pts.push([x + Math.cos(a) * r * k, y + Math.sin(a) * r * k * (o.squash ?? 1)]); }
  g.save(); g.fillStyle = o.col || '#0b0710'; g.globalAlpha = o.alpha ?? 1;
  g.beginPath(); spline(g, pts, true, 0.7); g.fill();
  for (let i = 0; i < (o.drops ?? 9); i++) { const a = R() * TAU, d = r * (1.2 + R() * 1.1), s = r * (0.04 + R() * 0.1); g.beginPath(); g.arc(x + Math.cos(a) * d, y + Math.sin(a) * d * (o.squash ?? 1), s, 0, TAU); g.fill(); }
  for (let i = 0; i < 6; i++) { const a = R() * TAU, d0 = r * 0.8, d1 = r * (1.3 + R() * 0.8); taperQ(g, x + Math.cos(a) * d0, y + Math.sin(a) * d0, x + Math.cos(a + 0.1) * (d0 + d1) / 2, y + Math.sin(a + 0.1) * (d0 + d1) / 2, x + Math.cos(a) * d1, y + Math.sin(a) * d1, r * 0.16, 0.5, o.col || '#0b0710'); }
  g.restore();
}
// god rays from a point: n soft wedges, slowly turning, additive
export function rays(g, cx, cy, o = {}) {
  const n = o.n ?? 14, R = prng(o.seed ?? 5), len = o.len ?? 1400, t = o.t ?? 0, col = o.col || '#ffffff';
  g.save(); g.globalCompositeOperation = o.mode || 'lighter';
  for (let i = 0; i < n; i++) {
    const a = (i / n) * TAU + R() * 0.3 + t * (o.spin ?? 0.08), w = (o.w ?? 0.06) * (0.4 + R()), L = len * (0.6 + R() * 0.5);
    g.globalAlpha = (o.alpha ?? 0.35) * (0.4 + R() * 0.6);
    g.fillStyle = radGrad(g, cx, cy, 0, L, [[0, col, 1], [0.6, col, 0.25], [1, col, 0]]);
    g.beginPath(); g.moveTo(cx, cy); g.arc(cx, cy, L, a - w, a + w); g.closePath(); g.fill();
  }
  g.restore();
}
// an anamorphic lens flare: a long thin horizontal streak, a hot core, a few ghosts along the axis
export function flare(g, x, y, o = {}) {
  const len = o.len ?? 900, col = o.col || '#ffffff', a = o.alpha ?? 1, th = o.th ?? 6;
  g.save(); g.globalCompositeOperation = 'lighter'; g.globalAlpha = clamp(a, 0, 1);
  g.fillStyle = linGrad(g, x - len, y, x + len, y, [[0, col, 0], [0.42, col, 0.35], [0.5, '#ffffff', 1], [0.58, col, 0.35], [1, col, 0]]);
  g.beginPath(); g.ellipse(x, y, len, th, o.rot ?? 0, 0, TAU); g.fill();
  g.fillStyle = linGrad(g, x - len * 0.4, y, x + len * 0.4, y, [[0, col, 0], [0.5, '#ffffff', 0.9], [1, col, 0]]);
  g.beginPath(); g.ellipse(x, y, len * 0.4, th * 0.35, o.rot ?? 0, 0, TAU); g.fill();
  g.restore();
  glow(g, x, y, (o.core ?? 60), col, a);
  glow(g, x, y, (o.core ?? 60) * 0.35, '#ffffff', a);
  if (o.ghosts !== false) for (const [k, r] of [[-0.6, 0.06], [-0.25, 0.03], [0.4, 0.045]]) glow(g, x + (o.gx ?? 0) * k, y + (o.gy ?? 0) * k, len * r, col, a * 0.35);
}
// a four-point star glint (sparkles, star flares)
export function glint(g, x, y, r, col = '#ffffff', a = 1, rot = 0) {
  g.save(); g.globalCompositeOperation = 'lighter'; g.globalAlpha = clamp(a, 0, 1); g.translate(x, y); g.rotate(rot); g.fillStyle = col;
  for (let i = 0; i < 2; i++) { g.beginPath(); g.ellipse(0, 0, i ? r * 0.08 : r, i ? r : r * 0.08, 0, 0, TAU); g.fill(); }
  g.restore();
  glow(g, x, y, r * 0.5, col, a);
}
// lightning between two points with branches and glow. o: { col, w, seed, t, fps, branches, jag }
export function lightning(g, x0, y0, x1, y1, o = {}) {
  const R = prng((o.seed ?? 9) * 613 + boil(o.t ?? 0, o.fps ?? 30) * 17), d = Math.hypot(x1 - x0, y1 - y0), n = Math.max(4, Math.round(d / (o.step ?? 40)));
  const jag = (o.jag ?? 0.12) * d, col = o.col || '#ffe14a', w = o.w ?? 4;
  const main = [];
  const nx = -(y1 - y0) / (d || 1), ny = (x1 - x0) / (d || 1);
  for (let i = 0; i <= n; i++) { const u = i / n, j = i && i < n ? (R() - 0.5) * jag * Math.sin(u * Math.PI) * 2 : 0; main.push([lerp(x0, x1, u) + nx * j, lerp(y0, y1, u) + ny * j]); }
  const paths = [[main, w]];
  for (let b = 0; b < (o.branches ?? 3); b++) {
    const i = 1 + Math.floor(R() * (n - 1)), p = main[i], a = Math.atan2(y1 - y0, x1 - x0) + (R() < 0.5 ? -1 : 1) * (0.5 + R() * 0.6), L = d * (0.15 + R() * 0.25), br = [p];
    for (let k = 1; k <= 4; k++) br.push([p[0] + Math.cos(a) * L * (k / 4) + (R() - 0.5) * L * 0.25, p[1] + Math.sin(a) * L * (k / 4) + (R() - 0.5) * L * 0.25]);
    paths.push([br, w * 0.5]);
  }
  g.save(); g.lineJoin = 'miter'; g.lineCap = 'round'; g.globalCompositeOperation = 'lighter';
  for (const [pts, ww] of paths) {
    g.globalAlpha = 0.28; g.strokeStyle = col; g.lineWidth = ww * 5; g.beginPath(); poly(g, pts, false); g.stroke();
    g.globalAlpha = 0.9; g.lineWidth = ww * 1.8; g.beginPath(); poly(g, pts, false); g.stroke();
    g.globalAlpha = 1; g.strokeStyle = '#ffffff'; g.lineWidth = ww * 0.7; g.beginPath(); poly(g, pts, false); g.stroke(); g.strokeStyle = col;
  }
  g.restore();
  return main;
}
// flame / aura tongues rising from a base ellipse (cx, cy, rx, ry): layered animated beziers, additive
// o: { col, core, t, n, h (px tall), seed, alpha, lean }
export function aura(g, cx, cy, rx, o = {}) {
  const n = o.n ?? 18, t = o.t ?? 0, h = o.h ?? rx * 2.4, col = o.col || '#ffd23a', core = o.core || lighter(col, 0.75), R = prng(o.seed ?? 21);
  g.save(); g.globalCompositeOperation = o.mode || 'lighter';
  for (let layer = 0; layer < 3; layer++) {
    const c = layer === 0 ? darker(col, 0.15) : layer === 1 ? col : core, aa = (o.alpha ?? 0.8) * (layer === 0 ? 0.35 : layer === 1 ? 0.5 : 0.6), sc = layer === 0 ? 1.15 : layer === 1 ? 0.9 : 0.55;
    g.fillStyle = c; g.globalAlpha = aa;
    g.beginPath();
    for (let i = 0; i < n; i++) {
      const u = (i + 0.5) / n, x = cx + (u - 0.5) * rx * 2 * sc, ph = R() * TAU, sp = 2 + R() * 3;
      const life = (t * (0.9 + R() * 0.8) + R()) % 1, hh = h * sc * (0.45 + R() * 0.75) * Math.sin(life * Math.PI) * (1 - Math.abs(u - 0.5) * 0.9);
      const wv = rx * (0.13 + R() * 0.1) * sc, sway = Math.sin(t * sp + ph) * wv * 1.4 + (o.lean ?? 0) * hh;
      const by = cy + (Math.cos((u - 0.5) * Math.PI) * 0.2) * rx * 0.1;
      g.moveTo(x - wv, by);
      g.bezierCurveTo(x - wv, by - hh * 0.45, x + sway - wv * 0.2, by - hh * 0.7, x + sway, by - hh);
      g.bezierCurveTo(x + sway + wv * 0.25, by - hh * 0.7, x + wv, by - hh * 0.45, x + wv, by);
      g.closePath();
    }
    g.fill();
  }
  g.restore();
}
// floating particles with depth (3 planes: far, mid, near). kind: 'ember' | 'star' | 'mist' | 'petal' | 'coin' |
// 'card' | 'shard' | 'dust'. o: { n, col, col2, t, seed, W, H, dir (rad of drift), speed, size, alpha, focus (the
// sharp plane: 0 far .. 2 near) }
export function particles(g, kind, W, H, o = {}) {
  const n = o.n ?? 40, t = o.t ?? 0, R = prng(o.seed ?? 31), col = o.col || '#ffd23a', col2 = o.col2 || lighter(col, 0.6);
  const dir = o.dir ?? -Math.PI / 2, sp = o.speed ?? 80, sz = o.size ?? Math.max(3, W / 320);
  const spr = softSprite(col, col2);
  for (let i = 0; i < n; i++) {
    const depth = i % 3, dk = [0.45, 0.8, 1.6][depth], x0 = R() * W, y0 = R() * H, ph = R() * TAU, life = R();
    const v = sp * dk * (0.6 + R() * 0.8), wob = Math.sin(t * (1 + R() * 2) + ph);
    let x = x0 + Math.cos(dir) * v * t + wob * sz * 3, y = y0 + Math.sin(dir) * v * t + Math.cos(t * 1.3 + ph) * sz * 2;
    x = ((x % (W + 80)) + W + 80) % (W + 80) - 40; y = ((y % (H + 80)) + H + 80) % (H + 80) - 40;
    const s = sz * dk * (0.6 + R() * 0.9), a = (o.alpha ?? 1) * (depth === 0 ? 0.45 : depth === 1 ? 0.75 : 0.95) * (0.6 + 0.4 * Math.sin(t * 3 + ph * 2) ** 2);
    const blurry = Math.abs(depth - (o.focus ?? 1)) > 0.5;
    switch (kind) {
      case 'ember': case 'dust': sprite(g, spr, x, y, s * (blurry ? 3.2 : 1.8), a); break;
      case 'star': if (blurry) sprite(g, spr, x, y, s * 2.4, a * 0.6); else glint(g, x, y, s * 3, col2, a, t * 0.5 + ph); break;
      case 'mist': { g.save(); g.globalAlpha = a * 0.22; g.globalCompositeOperation = o.mode || 'screen'; g.fillStyle = radGrad(g, x, y, 0, s * 26, [[0, col, 0.9], [1, col, 0]]); g.fillRect(x - s * 26, y - s * 26, s * 52, s * 52); g.restore(); break; }
      case 'petal': case 'shard': case 'card': case 'coin': {
        const rot = t * (1 + R() * 3) * (R() < 0.5 ? -1 : 1) + ph, flip = Math.cos(t * (2 + R() * 4) + ph);
        g.save(); g.translate(x, y); g.rotate(rot); g.scale(1, Math.abs(flip) * 0.9 + 0.1); g.globalAlpha = a;
        if (kind === 'coin') {
          const r = s * 2.6;
          g.fillStyle = darker(col, 0.35); g.beginPath(); g.arc(0, r * 0.12, r, 0, TAU); g.fill();
          g.fillStyle = flip > 0 ? col : mixHex(col, '#7a5a10', 0.35); g.beginPath(); g.arc(0, 0, r, 0, TAU); g.fill();
          g.strokeStyle = rgba(col2, 0.9); g.lineWidth = r * 0.14; g.beginPath(); g.arc(0, 0, r * 0.66, 0, TAU); g.stroke();
          g.fillStyle = rgba('#ffffff', 0.8); g.beginPath(); g.ellipse(-r * 0.35, -r * 0.4, r * 0.25, r * 0.12, -0.6, 0, TAU); g.fill();
        } else if (kind === 'card') {
          const w = s * 3.4, h = s * 4.8;
          g.fillStyle = '#0b0710'; g.fillRect(-w / 2 - 2, -h / 2 - 2, w + 4, h + 4);
          g.fillStyle = flip > 0 ? '#fbf6ec' : col; g.fillRect(-w / 2, -h / 2, w, h);
          g.strokeStyle = col2; g.lineWidth = Math.max(1, s * 0.3); g.strokeRect(-w / 2 + s * 0.4, -h / 2 + s * 0.4, w - s * 0.8, h - s * 0.8);
          if (flip > 0) { g.fillStyle = (i % 2) ? '#d0203a' : '#0b0710'; g.font = `900 ${Math.round(h * 0.5)}px Georgia, serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(i % 3 ? '7' : 'A', 0, 0); }
        } else if (kind === 'shard') {
          g.fillStyle = col; g.beginPath(); poly(g, [[0, -s * 3], [s * 1.6, s * 0.4], [-s * 0.4, s * 2.4], [-s * 1.4, -s * 0.6]]); g.fill();
          g.fillStyle = rgba('#ffffff', 0.7); g.beginPath(); poly(g, [[0, -s * 3], [s * 0.6, -s * 0.5], [-s * 0.6, -s * 0.2]]); g.fill();
        } else {
          g.fillStyle = col; g.beginPath(); g.ellipse(0, 0, s * 2.2, s * 1.1, 0, 0, TAU); g.fill();
          g.fillStyle = rgba(col2, 0.7); g.beginPath(); g.ellipse(-s * 0.4, -s * 0.2, s * 1.2, s * 0.4, 0, 0, TAU); g.fill();
        }
        g.restore();
        break;
      }
      default: sprite(g, spr, x, y, s * 2, a);
    }
    void life;
  }
}
// cracks spreading from a point (a floor breaking): tapered jagged lines, a light core in the crack
export function cracks(g, cx, cy, o = {}) {
  const n = o.n ?? 9, R = prng(o.seed ?? 41), L = o.len ?? 600, grow = clamp(o.grow ?? 1, 0, 1), sq = o.squash ?? 0.45;
  g.save();
  for (let i = 0; i < n; i++) {
    let a = (i / n) * TAU + (R() - 0.5) * 0.5, x = cx, y = cy;
    const len = L * (0.5 + R() * 0.7) * grow, steps = 6, pts = [[x, y]];
    for (let k = 0; k < steps; k++) { a += (R() - 0.5) * 0.7; const l = len / steps; x += Math.cos(a) * l; y += Math.sin(a) * l * sq; pts.push([x, y]); }
    taper(g, pts, (o.w ?? 14), 1, null, o.col || '#0b0710');
    if (o.glow) { g.save(); g.globalCompositeOperation = 'lighter'; taper(g, pts, (o.w ?? 14) * 0.35, 0.5, null, rgba(o.glow, 0.95)); g.restore(); }
    if (R() < 0.6) { const j = 2 + Math.floor(R() * 3), p = pts[j], b = a + (R() < 0.5 ? -1 : 1) * 0.9, l2 = len * 0.3; taperQ(g, p[0], p[1], p[0] + Math.cos(b) * l2 * 0.5, p[1] + Math.sin(b) * l2 * 0.5 * sq, p[0] + Math.cos(b + 0.2) * l2, p[1] + Math.sin(b + 0.2) * l2 * sq, (o.w ?? 14) * 0.5, 0.5, o.col || '#0b0710'); }
  }
  g.restore();
}
// an impact frame: two tones (bg, ink) with harsh black spikes converging on (cx, cy) and an optional subject drawn
// by fn(g) in ink. Only 1-3 frames long; reduced flash shows nothing here (the caller veils instead).
export function impactFrame(g, W, H, cx, cy, o = {}) {
  const R = prng((o.seed ?? 61) + boil(o.t ?? 0, 30) * 7), bg = o.bg || '#ffffff', ink = o.ink || '#0b0710';
  g.save();
  g.fillStyle = bg; g.fillRect(0, 0, W, H);
  // the spikes: long black wedges from the edges to near the centre
  g.fillStyle = ink; g.beginPath();
  const n = o.n ?? 26, far = Math.hypot(W, H);
  for (let i = 0; i < n; i++) {
    const a = (i / n) * TAU + (R() - 0.5) * 0.25, r0 = Math.min(W, H) * (0.12 + R() * 0.25), w = 0.035 + R() * 0.07;
    g.moveTo(cx + Math.cos(a) * r0, cy + Math.sin(a) * r0); g.lineTo(cx + Math.cos(a - w) * far, cy + Math.sin(a - w) * far); g.lineTo(cx + Math.cos(a + w) * far, cy + Math.sin(a + w) * far); g.closePath();
  }
  g.fill();
  if (o.subject) o.subject(g);
  if (o.ring !== false) { g.strokeStyle = ink; g.lineWidth = Math.max(4, W / 160); g.beginPath(); g.arc(cx, cy, Math.min(W, H) * (0.08 + R() * 0.03), 0, TAU); g.stroke(); }
  g.restore();
}
// a soft additive bloom spot (the cached sprite: no per-frame blur)
export function bloom(g, x, y, r, col, a = 1) { sprite(g, softSprite(col, '#ffffff'), x, y, r, a); }
// a shockwave ring (ellipse) with a bright edge, additive
export function shock(g, cx, cy, r, o = {}) {
  const col = o.col || '#ffffff', sq = o.squash ?? 0.42, a = o.alpha ?? 1, w = o.w ?? r * 0.08;
  g.save(); g.globalCompositeOperation = 'lighter'; g.globalAlpha = clamp(a, 0, 1);
  g.strokeStyle = rgba(col, 0.35); g.lineWidth = w * 3; g.beginPath(); g.ellipse(cx, cy, r, r * sq, 0, 0, TAU); g.stroke();
  g.strokeStyle = rgba(col, 0.9); g.lineWidth = w; g.beginPath(); g.ellipse(cx, cy, r, r * sq, 0, 0, TAU); g.stroke();
  g.strokeStyle = '#ffffff'; g.lineWidth = w * 0.3; g.beginPath(); g.ellipse(cx, cy, r, r * sq, 0, 0, TAU); g.stroke();
  g.restore();
}
export { ease, quadPts };
