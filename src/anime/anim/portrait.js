// anim/portrait.js - procedural pixel close-ups for cinematics (Agent 09). Original art, built from an athlete's
// look (skin, hair, hairStyle, eyes, jersey, trim) at a whole-number scale k (4x-8x: one art pixel = k x k screen
// pixels). Everything is fillRect on integers: no arcs, no smoothing, no filters. Drawn live each frame (a few
// hundred rects), so a panel can animate (tint, speed lines, sparkle) with no caches to invalidate.
//
//   drawPortrait(ctx, kind, look, x, y, w, h, t, opts)     kind: 'face' | 'eye' | 'silhouette' | 'hands'
//     the art is centred in the screen rect (x, y, w, h) at the largest whole k that fits 80% of its height (opts.fit;
//     opts.k forces one, 2..8);
//     the rect is filled with opts.bg first (null = transparent) and optional radial speed lines (opts.lines).
//   opts (all optional):
//     face:       bg, lines, shadow (0..1, hair shadow over the eyes; default 1), glint (eye colour in the shadow,
//                 e.g. '#ffffff'), mouth ('set' | 'grin' | 'open')
//     eye:        tint (0 grey .. 1 flooded), col (flood colour), bolt (true: a lightning streak across the pupil),
//                 sparkle (true: a 4-point star in the pupil), lines (default true), look (-1..1 gaze shift)
//     silhouette: bg (the colour behind), eyes (slit colour, default '#ffffff'), grin (true), lines
//     hands:      bg, col (rim light colour), lines
//   A panel frame (border + gutter): drawPanelFrame(ctx, x, y, w, h, { ink, gutter }).
import { cell, ellC, discC, lineC, pxTri, mix, hexOr, clamp } from './util.js';

const OUT = '#120c18', BALL = '#e8742a', BALL_D = '#b5531c', BALL_L = '#ff9a52', SEAM = '#2a1410';
export const ART = { face: [64, 40], eye: [64, 32], silhouette: [64, 40], hands: [64, 40] };
const R = { ctx: null, ox: 0, oy: 0, k: 4 };

// a filled triangle in cells
function triC(R, ax, ay, bx, by, cx, cy, col) {
  const y0 = Math.floor(Math.min(ay, by, cy)), y1 = Math.ceil(Math.max(ay, by, cy));
  for (let y = y0; y <= y1; y++) {
    let lo = 1e9, hi = -1e9;
    const yc = y + 0.5;
    for (let e = 0; e < 3; e++) {
      const x1 = e === 0 ? ax : e === 1 ? bx : cx, y1_ = e === 0 ? ay : e === 1 ? by : cy, x2 = e === 0 ? bx : e === 1 ? cx : ax, y2 = e === 0 ? by : e === 1 ? cy : ay;
      if ((yc < Math.min(y1_, y2)) || (yc > Math.max(y1_, y2)) || y1_ === y2) continue;
      const x = x1 + (x2 - x1) * ((yc - y1_) / (y2 - y1_));
      if (x < lo) lo = x; if (x > hi) hi = x;
    }
    if (hi >= lo) cell(R, Math.round(lo), y, Math.max(1, Math.round(hi) - Math.round(lo)), 1, col);
  }
}
// grey of a colour (luminance), cached by mix()'s cache via a key trick
const greyCache = new Map();
function grey(c) {
  let g = greyCache.get(c);
  if (g) return g;
  const v = /^#[0-9a-f]{6}$/i.test(c) ? Math.round(parseInt(c.slice(1, 3), 16) * 0.3 + parseInt(c.slice(3, 5), 16) * 0.55 + parseInt(c.slice(5, 7), 16) * 0.15) : 128;
  g = '#' + v.toString(16).padStart(2, '0').repeat(3);
  greyCache.set(c, g);
  return g;
}

// radial speed lines over a screen rect (deterministic per 2-frame bucket)
export function speedLines(ctx, x, y, w, h, cx, cy, col, t = 0, n = 34, inner = 0.32) {
  const bucket = Math.floor(t * 30) >> 1, Rr = Math.hypot(w, h);
  ctx.save(); ctx.beginPath(); ctx.rect(x, y, w, h); ctx.clip();
  for (let i = 0; i < n; i++) {
    const r1 = hash(i * 7 + bucket * 131), r2 = hash(i * 13 + bucket * 71 + 5);
    const a = (i / n) * Math.PI * 2 + r1 * 0.12, wdt = 0.012 + r2 * 0.03, rin = Rr * (inner + r2 * 0.25);
    const ax = cx + Math.cos(a) * rin, ay = cy + Math.sin(a) * rin;
    const bx = cx + Math.cos(a - wdt) * Rr, by = cy + Math.sin(a - wdt) * Rr, ex = cx + Math.cos(a + wdt) * Rr, ey = cy + Math.sin(a + wdt) * Rr;
    pxTri(ctx, ax, ay, bx, by, ex, ey, col);
  }
  ctx.restore();
}
function hash(n) { n = (n ^ 61) ^ (n >>> 16); n = Math.imul(n, 9); n ^= n >>> 4; n = Math.imul(n, 0x27d4eb2d); n ^= n >>> 15; return (n >>> 0) / 4294967296; }

export function drawPanelFrame(ctx, x, y, w, h, { ink = OUT, gutter = '#f2efe6', g = 2 } = {}) {
  ctx.fillStyle = gutter;
  ctx.fillRect(x - g - 1, y - g - 1, w + 2 * g + 2, g); ctx.fillRect(x - g - 1, y + h + 1, w + 2 * g + 2, g);
  ctx.fillRect(x - g - 1, y - 1, g, h + 2); ctx.fillRect(x + w + 1, y - 1, g, h + 2);
  ctx.fillStyle = ink;
  ctx.fillRect(x - 1, y - 1, w + 2, 1); ctx.fillRect(x - 1, y + h, w + 2, 1); ctx.fillRect(x - 1, y, 1, h); ctx.fillRect(x + w, y, 1, h);
}

export function drawPortrait(ctx, kind, look = {}, x, y, w, h, t = 0, o = {}) {
  const art = ART[kind] || ART.face;
  const k = o.k ? clamp(Math.round(o.k), 2, 8) : clamp(Math.floor(Math.min(w / art[0], (h * (o.fit ?? 0.8)) / art[1])), 2, 8);
  x = Math.round(x); y = Math.round(y); w = Math.round(w); h = Math.round(h);
  R.ctx = ctx; R.k = k; R.ox = x + ((w - art[0] * k) >> 1); R.oy = y + ((h - art[1] * k) >> 1);
  ctx.save(); ctx.beginPath(); ctx.rect(x, y, w, h); ctx.clip();
  try {
    if (kind === 'eye') eyePanel(ctx, look, x, y, w, h, t, o, k);
    else if (kind === 'silhouette') silhouettePanel(ctx, look, x, y, w, h, t, o);
    else if (kind === 'hands') handsPanel(ctx, look, x, y, w, h, t, o);
    else facePanel(ctx, look, x, y, w, h, t, o);
  } finally { ctx.restore(); }
  return k;
}

function bgAndLines(ctx, x, y, w, h, t, o, bgDef, lineDef, cxCell, cyCell) {
  const bg = o.bg === undefined ? bgDef : o.bg;
  if (bg) { ctx.fillStyle = bg; ctx.fillRect(x, y, w, h); }
  const lines = o.lines === undefined ? lineDef : o.lines;
  if (lines) speedLines(ctx, x, y, w, h, R.ox + cxCell * R.k, R.oy + cyCell * R.k, typeof lines === 'string' ? lines : OUT, t, o.n || 40, o.inner ?? 0.2);
}

// ---------------------------------------------------------------- (a) the face, hair shadowing the eyes
function facePanel(ctx, L, x, y, w, h, t, o) {
  const skin = hexOr(L.skin, '#d39a72'), hair = hexOr(L.hair, '#1d1714'), jersey = hexOr(L.jersey, '#3a3c46'), trim = hexOr(L.trim, '#ffffff');
  const skinD = mix(skin, '#2a1020', 0.3), skinDD = mix(skin, '#120818', 0.6), hairD = mix(hair, '#000000', 0.4), hairH = mix(hair, '#ffffff', 0.35);
  bgAndLines(ctx, x, y, w, h, t, o, '#1a1424', false, 32, 18);
  const style = L.hairStyle || 'short';
  // shoulders and collar
  for (let r = 0; r < 8; r++) cell(R, 14 - r * 2, 33 + r, 36 + r * 4, 1, jersey);
  triC(R, 26, 32, 38, 32, 32, 38, trim); triC(R, 28, 32, 36, 32, 32, 36, skinD);
  // neck
  cell(R, 26, 26, 12, 8, skinD); cell(R, 26, 26, 4, 8, skin);
  // long hair behind the face
  if (style === 'long') { cell(R, 15, 8, 8, 26, hairD); cell(R, 41, 8, 8, 26, hairD); }
  // the face (outline, then fill), the jaw, the far-side shade
  ellC(R, 32, 18, 14, 15, OUT); ellC(R, 32, 25, 10, 8, OUT);
  ellC(R, 32, 18, 13, 14, skin); ellC(R, 32, 25, 9, 7, skin);
  for (let r = 0; r < 18; r++) cell(R, 40 + (r > 12 ? -(r - 12) : 0), 12 + r, 5 - (r > 12 ? 1 : 0), 1, skinD);
  // ears
  cell(R, 17, 17, 2, 5, skinD); cell(R, 45, 17, 2, 5, skinD);
  // the hair shadow band over the eyes (the anime "eyes hidden" beat)
  const sh = clamp(o.shadow ?? 1, 0, 1);
  if (sh > 0) { cell(R, 19, 13, 26, Math.round(3 + sh * 5), sh > 0.6 ? skinDD : skinD); }
  // eyes in the shadow: narrow and hard; a glint if asked
  const ey = 17, gl = o.glint || null;
  if (sh < 0.6 || gl) {
    for (const ex of [25, 36]) {
      cell(R, ex, ey, 5, 1, OUT);
      if (gl) { cell(R, ex + 1, ey + 1, 3, 1, gl); cell(R, ex + 2, ey + 1, 1, 1, '#ffffff'); }
      else { cell(R, ex + 1, ey + 1, 3, 1, hexOr(L.eyes, '#3a2a1a')); cell(R, ex + 1, ey + 1, 1, 1, '#ffffff'); }
    }
  }
  // nose and mouth
  cell(R, 33, 21, 1, 3, skinD); cell(R, 32, 24, 2, 1, skinD);
  const m = o.mouth || 'set';
  if (m === 'grin') { cell(R, 27, 28, 10, 1, OUT); cell(R, 28, 29, 8, 1, '#f4f0e8'); cell(R, 29, 30, 6, 1, OUT); cell(R, 26, 27, 1, 1, OUT); cell(R, 37, 27, 1, 1, OUT); }
  else if (m === 'open') { cell(R, 30, 28, 5, 3, OUT); cell(R, 31, 30, 3, 1, '#7a2030'); }
  else cell(R, 29, 28, 6, 1, OUT);
  // hair on top (by style), bangs falling over the eyes
  hairCap(style, hair, hairD, hairH, L);
}
function hairCap(style, hair, hairD, hairH, L) {
  if (style === 'cap') {
    const cap = hexOr(L.hat, hexOr(L.jersey, '#2b2a4a'));
    ellC(R, 32, 8, 16, 8, OUT); ellC(R, 32, 8, 15, 7, cap); cell(R, 14, 12, 36, 3, mix(cap, '#000000', 0.35)); cell(R, 14, 12, 36, 1, OUT);
    return;
  }
  if (style === 'afro') { ellC(R, 32, 7, 21, 11, OUT); ellC(R, 32, 7, 20, 10, hair); for (let i = 0; i < 14; i++) cell(R, 16 + ((i * 11) % 32), 2 + ((i * 5) % 9), 1, 1, hairD); cell(R, 19, 13, 26, 2, hair); return; }
  if (style === 'buzz') { ellC(R, 32, 9, 14, 6, hair); cell(R, 19, 12, 26, 1, hairD); return; }
  ellC(R, 32, 8, 17, 9, OUT); ellC(R, 32, 8, 16, 8, hair);
  if (style === 'spiky') for (let i = 0; i < 7; i++) { const bx = 18 + i * 4.6; triC(R, bx - 3, 6, bx + 3, 6, bx + (i - 3) * 1.6, -3 + (i % 2) * 3, i % 2 ? hairD : hair); }
  if (style === 'bun' || style === 'ponytail') { discC(R, 32, 0, 4, OUT); discC(R, 32, 0, 3, hair); }
  // bangs: spikes over the forehead into the shadow band
  for (let i = 0; i < 6; i++) {
    const bx = 19 + i * 5, tip = 15 + ((i * 3) % 4);
    triC(R, bx - 1, 10, bx + 5, 10, bx + 2 + (i - 2.5) * 0.6, tip, i % 2 ? hairD : hair);
  }
  cell(R, 22, 4, 5, 1, hairH); cell(R, 21, 5, 2, 1, hairH);
}

// ---------------------------------------------------------------- (b) the huge eye
function eyePanel(ctx, L, x, y, w, h, t, o, k) {
  const tint = clamp(o.tint ?? 0, 0, 1), col = hexOr(o.col, '#ff3b3b');
  const tone = (c, flood = 0.5) => mix(grey(c), mix(c, col, flood), tint);
  const paper = mix('#d8d4cc', col, tint);
  bgAndLines(ctx, x, y, w, h, t, o, paper, o.lines === undefined ? OUT : o.lines, 32, 16);
  const skin = tone(hexOr(L.skin, '#d39a72'), 0.35), skinD = mix(skin, '#000000', 0.3);
  const iris = tint > 0 ? mix(grey(hexOr(L.eyes, '#3a2a1a')), mix(col, '#ffffff', 0.15), tint) : grey(hexOr(L.eyes, '#3a2a1a'));
  const irisD = mix(iris, '#000000', 0.45), white = tone('#f4f2ee', 0.12);
  // skin around the eye, the brow
  ellC(R, 32, 17, 31, 13, skin);
  for (let i = 0; i < 26; i++) cell(R, 18 + i, 3 + Math.round(Math.abs(i - 13) * 0.18), 1, 2, tone(hexOr(L.hair, '#1d1714'), 0.2));
  // the almond: per column white / iris / pupil runs (3-5 rects a column)
  const gx = clamp(o.look ?? 0, -1, 1) * 3, icx = 32 + gx, icy = 16, ir = 7.5, pr = 3.4;
  for (let cx = -23; cx <= 23; cx++) {
    const u = cx / 23, s = Math.sqrt(Math.max(0, 1 - u * u));
    const top = Math.round(icy - 8.5 * s + Math.max(0, u) * 1.5), bot = Math.round(icy + 4.5 * s);
    if (bot <= top) continue;
    const X = 32 + cx, dx = X + 0.5 - icx;
    cell(R, X, top, 1, bot - top, white);
    const hi = Math.sqrt(Math.max(0, ir * ir - dx * dx));
    if (hi > 0) {
      const a = Math.max(top, Math.round(icy - hi)), b = Math.min(bot, Math.round(icy + hi));
      if (b > a) { cell(R, X, a, 1, b - a, iris); cell(R, X, a, 1, Math.min(3, b - a), irisD); }
      const ph = Math.sqrt(Math.max(0, pr * pr - dx * dx));
      if (ph > 0) { const pa = Math.max(top, Math.round(icy - ph)), pb = Math.min(bot, Math.round(icy + ph)); if (pb > pa) cell(R, X, pa, 1, pb - pa, OUT); }
    }
    // the upper lid: a heavy ink line, lashes flicking out at the outer corner
    cell(R, X, top - 2, 1, 2 + (cx > 14 ? 1 : 0), OUT);
    if (cx > 17) cell(R, X + 1, top - 3 - (cx - 17), 1, 1, OUT);
    cell(R, X, bot, 1, 1, skinD);
  }
  // the iris ring and highlights
  cell(R, Math.round(icx) - 4, icy - 3, 2, 2, '#ffffff'); cell(R, Math.round(icx) + 3, icy + 2, 1, 1, '#ffffff');
  // the lightning streak across the pupil
  if (o.bolt) {
    const pts = [[-12, -2], [-5, 1], [-2, -2], [3, 2], [6, -1], [13, 1]], c1 = mix(col, '#ffffff', 0.8);
    for (let i = 0; i < pts.length - 1; i++) {
      const [ax, ay] = pts[i], [bx, by] = pts[i + 1];
      lineC(R, icx + ax, icy + ay, icx + bx, icy + by, OUT, 3);
    }
    for (let i = 0; i < pts.length - 1; i++) {
      const [ax, ay] = pts[i], [bx, by] = pts[i + 1];
      lineC(R, icx + ax, icy + ay, icx + bx, icy + by, c1, 1);
    }
  }
  // the sparkle: a 4-point star that breathes
  if (o.sparkle) {
    const s = 2 + Math.round((Math.sin(t * 14) * 0.5 + 0.5) * 3), sx = Math.round(icx) - 2, sy = icy - 1;
    cell(R, sx - s, sy, s * 2 + 1, 1, '#ffffff'); cell(R, sx, sy - s, 1, s * 2 + 1, '#ffffff'); cell(R, sx - 1, sy - 1, 3, 3, '#ffffff');
  }
  void k;
}

// ---------------------------------------------------------------- (c) the black silhouette with glowing slits
function silhouettePanel(ctx, L, x, y, w, h, t, o) {
  const bg = o.bg === undefined ? '#d01818' : o.bg, eyes = hexOr(o.eyes, '#ffffff');
  bgAndLines(ctx, x, y, w, h, t, o, bg, o.lines === undefined ? mix(hexOr(bg, '#d01818'), '#000000', 0.45) : o.lines, 32, 18);
  const ink = '#06040a', style = L.hairStyle || 'short';
  for (let r = 0; r < 10; r++) cell(R, 12 - r * 2, 31 + r, 40 + r * 4, 1, ink);
  cell(R, 26, 24, 12, 9, ink);
  ellC(R, 32, 17, 14, 15, ink); ellC(R, 32, 24, 10, 8, ink);
  if (style === 'afro') ellC(R, 32, 7, 21, 11, ink);
  else ellC(R, 32, 8, 17, 9, ink);
  if (style === 'spiky' || style === 'short') for (let i = 0; i < 7; i++) { const bx = 17 + i * 5; triC(R, bx - 3, 7, bx + 3, 7, bx + (i - 3) * 2.2, -4 + (i % 2) * 3, ink); }
  if (style === 'long') { cell(R, 15, 8, 6, 26, ink); cell(R, 43, 8, 6, 26, ink); }
  // the eyes: two slanted slits with a 1-cell glow of the background colour around them
  const glow = mix(eyes, hexOr(bg, '#ffffff'), 0.5), blink = (t % 2.6) < 0.08;
  for (const s of [-1, 1]) {
    const ex = 32 + s * 7;
    for (let i = 0; i < 6; i++) {
      const cx = ex + s * (i - 2) - (s < 0 ? 1 : 0), cy = 17 + Math.round(i * 0.5) * (s > 0 ? 1 : 1) - (i > 3 ? 1 : 0);
      if (!blink) { cell(R, cx, cy - 1, 1, 3, glow); cell(R, cx, cy, 1, 1, eyes); }
    }
  }
  if (o.grin) {
    for (let i = -8; i <= 8; i++) {
      const cy = 25 + Math.round((1 - (i / 8) * (i / 8)) * 3);
      cell(R, 32 + i, cy - 1, 1, 2, glow); cell(R, 32 + i, cy, 1, 1, (i + 8) % 3 === 0 ? glow : eyes);
    }
  }
}

// ---------------------------------------------------------------- (d) the hands on the ball
function handsPanel(ctx, L, x, y, w, h, t, o) {
  const skin = hexOr(L.skin, '#d39a72'), skinD = mix(skin, '#2a1020', 0.32), band = hexOr(L.jersey, '#ffffff');
  bgAndLines(ctx, x, y, w, h, t, o, '#141020', false, 30, 22);
  const bx = 28, by = 23, br = 15;
  // the ball: outline, body, shading, seams
  discC(R, bx, by, br + 1, OUT); discC(R, bx, by, br, BALL);
  ellC(R, bx + 4, by + 5, br - 5, br - 6, BALL_D); ellC(R, bx - 4, by - 5, 5, 4, BALL_L);
  lineC(R, bx, by - br, bx, by + br, SEAM); lineC(R, bx - br, by, bx + br, by, SEAM);
  for (let i = -br + 2; i <= br - 2; i++) { const yy = by + i, xx = Math.sqrt(Math.max(0, (br - 1) ** 2 - i * i)); cell(R, Math.round(bx - xx * 0.55 - 4), yy, 1, 1, SEAM); cell(R, Math.round(bx + xx * 0.55 + 4), yy, 1, 1, SEAM); }
  if (o.col) for (let i = -10; i <= 10; i++) { const yy = by + i, xx = Math.sqrt(Math.max(0, br * br - i * i)); cell(R, Math.round(bx - xx), yy, 1, 1, o.col); }
  // the forearm from the lower right, the wristband, the palm on top of the ball, fingers spread over it
  const arm = (col, g) => { triC(R, 46 - g, 44, 64 + g, 44, 50 - g, 18 - g, col); triC(R, 64 + g, 44, 62 + g, 22 - g, 50 - g, 18 - g, col); };
  arm(OUT, 1); arm(skin, 0);
  triC(R, 52, 26, 63, 30, 60, 22, skinD);
  cell(R, 49, 22, 13, 4, band); cell(R, 49, 22, 13, 1, mix(band, '#ffffff', 0.4));
  ellC(R, 43, 14, 8, 6, OUT); ellC(R, 43, 14, 7, 5, skin);
  const fingers = [[36, 11, 20, 6], [37, 13, 18, 12], [38, 16, 19, 18], [40, 18, 25, 23]];
  for (const [ax, ay, ex, ey] of fingers) lineC(R, ax, ay, ex, ey, OUT, 4);
  for (const [ax, ay, ex, ey] of fingers) { lineC(R, ax, ay, ex, ey, skin, 2); cell(R, ex - 1, ey - 1, 2, 1, skinD); }
  lineC(R, 47, 18, 41, 30, OUT, 4); lineC(R, 47, 18, 41, 30, skin, 2);
  cell(R, 40, 10, 6, 1, mix(skin, '#ffffff', 0.25));
  // a tremble in the grip
  void t;
}
