// Everything else that stands on the forest floor, depth-sorted with the people: mossy boulders, fallen
// logs (one hollow, mushrooms along it), the old dry-stone wall behind the court, its weathered bench,
// the overlook railing (one rail rotted through and hanging), the trail sign and blaze posts, a flat old
// ball in the grass - and the undergrowth: ferns, bushes, lupines, daisies, mushrooms, scattered by rule
// (shade, the clearing's edge, the rim) rather than at random. Undergrowth sways in the wind and is
// pushed aside by whoever walks through it, then springs back.
import { PPF, HZ, SUN, COURT } from '../../config.js';
import { windAt, WIND_DIR } from '../../wind.js';
import { pixelText } from '../../court.js';
import {
  BOULDERS, LOGS, WALL, BENCH, RAIL, SIGN, MARKERS, OLD_BALL, TREES, FM, materialFn, rimSdf, trailDist, inClearing, reclaim, rng, hash, fbm,
} from './layout.js';

const mk = (w, h) => { const c = document.createElement('canvas'); c.width = Math.max(1, Math.ceil(w)); c.height = Math.max(1, Math.ceil(h)); return c; };
const Pt = (x, y, z = 0) => ({ x: x * PPF, y: (y - z * HZ) * PPF });
const F = (v) => Math.round(v * PPF);
const box = (g, x, y, w, h, c) => { g.fillStyle = c; g.fillRect(Math.round(x), Math.round(y), Math.max(1, Math.round(w)), Math.max(1, Math.round(h))); };
const px = (g, x, y, c) => { g.fillStyle = c; g.fillRect(Math.round(x), Math.round(y), 1, 1); };
const MOSS = ['#3f6a2c', '#4b7a32', '#5a8c38', '#6c9e40'];

// ---------------------------------------------------------------- boulders
function boulderSprite(b, seed) {
  const r = b.r * PPF, hgt = b.r * 1.1 * HZ * PPF * 1.6, W = Math.ceil(r * 2 + 6), H = Math.ceil(r * 1.2 + hgt + 6);
  const cv = mk(W, H), g = cv.getContext('2d'), cx = W / 2, by = H - 3;
  const img = g.createImageData(W, H), C = ['#454750', '#666a72', '#83878e', '#9ea2a8', '#b6b9bd', '#cfd1d3'].map((h) => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)]);
  const M = MOSS.map((h) => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)]);
  // a lumpy dome: footprint ellipse r x r*0.6, height hgt
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const dx = (x + 0.5 - cx) / r, a = Math.atan2(y - by, x - cx);
    const lump = 1 + 0.1 * Math.sin(a * 4 + seed) + 0.06 * Math.sin(a * 7 + seed * 2);
    // the silhouette: the dome's outline seen from the oblique camera
    const top = by - r * 0.6 * Math.sqrt(Math.max(0, 1 - dx * dx)) - hgt * Math.sqrt(Math.max(0, 1 - (dx / lump) ** 2));
    const bottom = by + r * 0.0 + 1;
    if (Math.abs(dx) > lump || y < top || y > bottom) continue;
    const v = (y - top) / Math.max(1, bottom - top);                        // 0 top .. 1 base
    const nx = dx / lump, lit = -nx * 0.5 - (1 - v) * 0.7 + 0.25 + (hash(x >> 1, y >> 1, seed) - 0.5) * 0.3;
    let k = lit > 0.55 ? 5 : lit > 0.3 ? 4 : lit > 0.05 ? 3 : lit > -0.25 ? 2 : 1;
    if (y - top < 1 || Math.abs(dx) > lump - 0.06) k = Math.min(k, nx > 0 || v > 0.6 ? 0 : 2);
    if (Math.abs((x * 0.7 + y) % 9 - 4) < 0.5 && hash(x, y >> 2, seed + 1) > 0.5) k = Math.max(0, k - 2);   // cracks
    let col = C[k];
    // moss on the top and the shaded side (the more moss, the further down it reaches)
    if (v < b.moss * 0.55 + (nx > 0 ? 0.1 : 0) && hash(x, y, seed + 2) < 0.88) col = M[Math.min(3, Math.max(0, Math.round(lit * 3 + 1.5)))];
    if (hash(x, y, seed + 3) > 0.985) col = [196, 196, 120];               // lichen
    const o = (y * W + x) * 4; img.data[o] = col[0]; img.data[o + 1] = col[1]; img.data[o + 2] = col[2]; img.data[o + 3] = 255;
  }
  g.putImageData(img, 0, 0);
  return { cv, ox: cx, oy: by, hgt };
}
const boulders = BOULDERS.map((b, i) => ({ ...b, spr: boulderSprite(b, 17 + i * 13) }));

// ---------------------------------------------------------------- logs
function logSprite(l, seed) {
  const a = Pt(l.x0, l.y0, l.r), b = Pt(l.x1, l.y1, l.r), r = l.r * PPF;
  const x0 = Math.min(a.x, b.x) - r - 4, y0 = Math.min(a.y, b.y) - r - 6, W = Math.abs(b.x - a.x) + r * 2 + 8, H = Math.abs(b.y - a.y) + r * 2 + 12;
  const cv = mk(W, H), g = cv.getContext('2d'), R = rng(seed);
  const n = Math.ceil(Math.hypot(b.x - a.x, b.y - a.y));
  const bark = ['#2e241a', '#45362a', '#5c4a36', '#735e45', '#8a7458'];
  for (let i = 0; i <= n; i++) {
    const s = i / n, cx = a.x + (b.x - a.x) * s - x0, cy = a.y + (b.y - a.y) * s - y0;
    for (let k = -r; k <= r; k++) {
      const v = k / r;                                                       // -1 top .. 1 bottom
      let c = bark[v < -0.55 ? 3 : v < 0 ? 2 : v < 0.6 ? 1 : 0];
      if (hash(i >> 1, k + 20, seed) > 0.85) c = bark[Math.max(0, (v < 0 ? 2 : 1) - 1)];
      if (v < -0.2 + l.moss * 0.4 && v < 0.1 && hash(i, k + 40, seed + 1) < 0.85) c = MOSS[Math.floor(hash(i >> 1, k, seed + 2) * 4)];
      px(g, cx, cy + k, c);
    }
  }
  // the ends: the hollow one is a dark mouth, the other a cut ring
  const end = (p, hollow) => {
    const cx = p.x - x0, cy = p.y - y0;
    for (let y = -r; y <= r; y++) for (let x = -r * 0.5; x <= r * 0.5; x++) {
      const d = Math.hypot(x / (r * 0.5), y / r); if (d > 1) continue;
      px(g, cx + x, cy + y, hollow ? (d < 0.65 ? '#1a130d' : '#5c4a36') : d > 0.8 ? '#5c4a36' : (Math.round(d * 6) % 2 ? '#a08560' : '#8a7050'));
    }
  };
  end(a, l.hollow); end(b, false);
  // mushrooms along the side, a fern tucked against it
  for (let i = 0; i < 6; i++) {
    const s = 0.15 + R() * 0.7, cx = a.x + (b.x - a.x) * s - x0, cy = a.y + (b.y - a.y) * s - y0 + r * (0.2 + R() * 0.5);
    box(g, cx, cy, 1, 2, '#e9e0c8'); box(g, cx - 1, cy - 1, 3, 1, R() < 0.5 ? '#c96a3a' : '#d9c39a'); px(g, cx, cy - 2, R() < 0.5 ? '#e07a45' : '#efe0bc');
  }
  return { cv, x0, y0, y: Math.max(l.y0, l.y1) };
}
const logs = LOGS.map((l, i) => ({ ...l, spr: logSprite(l, 91 + i * 7) }));

// ---------------------------------------------------------------- the wall
function wallSprite(w, seed) {
  const L = (w.x1 - w.x0) * PPF, faceH = Math.round(w.h * HZ * PPF), depth = Math.round(1.6 * PPF), W = Math.ceil(L + 4), H = faceH + depth + 14;
  const cv = mk(W, H), g = cv.getContext('2d'), R = rng(seed);
  const stone = ['#8c887d', '#9a968a', '#7d796f', '#a8a397', '#857f73'];
  // top surface (seen from above): irregular capstones, mostly mossed over
  for (let x = 0; x < L; ) { const bw = 5 + R() * 9; box(g, x, 8, bw - 1, depth, stone[Math.floor(R() * 5)]); box(g, x, 8, bw - 1, 1, '#c4bfb2'); x += bw; }
  for (let i = 0; i < L * 1.6; i++) { const x = R() * L, y = 8 + R() * depth; if (fbm(x / 9, 0.5, seed) > 0.38) px(g, x, y, MOSS[Math.floor(R() * 4)]); }
  // the face: courses of rough stones, dark joints, the lit top edge of each
  let y = 8 + depth;
  while (y < 8 + depth + faceH) {
    const ch = 3 + Math.floor(R() * 3);
    for (let x = -R() * 6; x < L; ) {
      const bw = 4 + R() * 8, c = stone[Math.floor(R() * 5)];
      box(g, x, y, bw - 1, ch - 1, c); box(g, x, y, bw - 1, 1, '#b5b0a3'); box(g, x + bw - 1, y, 1, ch, '#4a473f');
      x += bw;
    }
    box(g, 0, y + ch - 1, L, 1, '#4a473f');
    y += ch;
  }
  // ivy hanging down the face, a fallen gap, grass along the foot
  for (let i = 0; i < L / 5; i++) { const x = R() * L, len = 2 + R() * faceH * 0.9; if (fbm(x / 11, 1.5, seed + 1) < 0.45) continue; for (let k = 0; k < len; k++) px(g, x + Math.sin(k * 0.6 + i) * 0.8, 8 + depth + k, MOSS[(k + i) % 4]); }
  for (let x = 0; x < L; x++) if (R() < 0.5) box(g, x, 8 + depth + faceH - 1 - R() * 3, 1, 2 + R() * 3, ['#4f8a36', '#62a043', '#3a6b2a'][Math.floor(R() * 3)]);
  return { cv, x: F(w.x0), y: F(w.y - 0.8) - 8 - Math.round(w.h * HZ * PPF) + Math.round(w.h * HZ * PPF) - faceH };
}
const walls = WALL.map((w, i) => ({ ...w, spr: wallSprite(w, 300 + i) }));

// ---------------------------------------------------------------- bench, rail, sign, markers, old ball
function drawBench(g) {
  const { x, y, w } = BENCH, L = Pt(x - w / 2, y, 0), Rr = Pt(x + w / 2, y, 0), len = Rr.x - L.x;
  const wood = ['#5b4c3b', '#75644e', '#8f7d64', '#a89679'], seatZ = 1.5;
  // legs (stone blocks), the seat (three planks, one split), the backrest (north side)
  for (const lx of [x - w / 2 + 0.7, x + w / 2 - 0.7]) { const a = Pt(lx, y, seatZ); box(g, a.x - 3, a.y, 6, seatZ * HZ * PPF + 1, '#7d796f'); box(g, a.x - 3, a.y, 6, 1, '#a8a397'); box(g, a.x + 2, a.y, 1, seatZ * HZ * PPF, '#5a564e'); }
  const s = Pt(x - w / 2, y - 0.6, seatZ);
  for (let k = 0; k < 3; k++) {
    const yy = s.y + k * 3;
    box(g, s.x, yy, len, 2, wood[k === 1 ? 2 : 1]); box(g, s.x, yy, len, 1, wood[3]);
    if (k === 1) { box(g, s.x + len * 0.55, yy, 2, 2, '#2a2219'); box(g, s.x + len * 0.57, yy + 1, len * 0.25, 1, '#3a2f22'); }
  }
  box(g, s.x, s.y + 9, len, 1, '#2a2219');
  const bk = Pt(x - w / 2, y - 0.75, seatZ + 2.2);
  box(g, bk.x, bk.y, len, 3, wood[1]); box(g, bk.x, bk.y, len, 1, wood[3]); box(g, bk.x, bk.y + 4, len, 2, wood[0]);
  for (const lx of [x - w / 2 + 0.3, x + w / 2 - 0.5]) { const a = Pt(lx, y - 0.75, seatZ + 2.4), b = Pt(lx, y - 0.75, seatZ); box(g, a.x, a.y, 2, b.y - a.y, wood[0]); }
  const R = rng(55);
  for (let i = 0; i < 40; i++) px(g, s.x + R() * len, s.y + R() * 9, R() < 0.6 ? MOSS[Math.floor(R() * 4)] : '#b9b970');
  for (let i = 0; i < 14; i++) px(g, bk.x + R() * len, bk.y + R() * 5, MOSS[Math.floor(R() * 4)]);
}

function railSegment(g, a, b, broken, seed) {
  const R = rng(seed), wood = ['#3a3026', '#5e5040', '#7d6c56', '#9e8b70'], out = '#241c15';
  const post = (p) => {
    const lo = Pt(p[0], p[1], 0), hi = Pt(p[0], p[1], 3.8), h = lo.y - hi.y;
    box(g, lo.x - 3, hi.y - 2, 6, h + 3, out);
    box(g, lo.x - 2, hi.y - 1, 4, h + 1, wood[1]); box(g, lo.x - 2, hi.y - 1, 1, h + 1, wood[3]); box(g, lo.x + 1, hi.y - 1, 1, h + 1, wood[0]);
    box(g, lo.x - 2, hi.y - 1, 4, 1, wood[3]);
    if (R() < 0.7) { px(g, lo.x - 1, hi.y, MOSS[2]); px(g, lo.x, hi.y, MOSS[1]); }
    box(g, lo.x - 3, lo.y, 7, 1, 'rgba(20,14,10,0.5)');
  };
  const rail = (z0, z1, droop = 0) => {
    const p0 = Pt(a[0], a[1], z0), p1 = Pt(b[0], b[1], z1 - droop), n = Math.ceil(Math.hypot(p1.x - p0.x, p1.y - p0.y));
    for (let i = 0; i <= n; i++) { const s = i / n, x = p0.x + (p1.x - p0.x) * s, y = p0.y + (p1.y - p0.y) * s; box(g, x, y - 1, 1, 4, out); box(g, x, y, 1, 2, wood[2]); px(g, x, y, wood[3]); if (hash(i, seed, 3) > 0.93) px(g, x, y + 1, MOSS[1]); }
  };
  post(a);
  if (broken) { rail(3.2, 3.2, 3.0); rail(1.4, 0.2, 0.2); }       // rotted through: one rail hanging, one on the ground
  else { rail(3.3, 3.3); rail(1.6, 1.6); }
}

function drawSign(g) {
  const { x, y } = SIGN, lo = Pt(x, y, 0), hi = Pt(x, y, 5.2);
  box(g, lo.x - 2, hi.y, 4, lo.y - hi.y, '#5b4c3b'); box(g, lo.x - 2, hi.y, 1, lo.y - hi.y, '#8f7d64');
  const bw = 46, bh = 17, bx = lo.x - bw / 2, by = hi.y - 4;
  box(g, bx - 1, by - 1, bw + 2, bh + 2, '#2e261d'); box(g, bx, by, bw, bh, '#8a7656'); box(g, bx, by, bw, 1, '#ab9772');
  for (let i = 0; i < 4; i++) box(g, bx, by + 4 + i * 4, bw, 1, '#7a6749');
  pixelText(g, SIGN.lines[0], bx + 2, by + 2, 1, '#3a2f22');
  pixelText(g, 'LOOKOUT', bx + 2, by + 9, 1, '#3a2f22');
  box(g, bx + 33, by + 11, 6, 1, '#3a2f22'); box(g, bx + 37, by + 10, 1, 3, '#3a2f22');            // the arrow
  const R = rng(66); for (let i = 0; i < 16; i++) px(g, bx + R() * bw, by + R() * bh, R() < 0.5 ? MOSS[2] : '#b9b970');
}

function drawMarker(g, x, y, i) {
  const lo = Pt(x, y, 0), hi = Pt(x, y, 3.2);
  box(g, lo.x - 1.5, hi.y, 3, lo.y - hi.y, '#6b5a45'); box(g, lo.x - 1.5, hi.y, 1, lo.y - hi.y, '#8f7d64');
  box(g, lo.x - 1.5, hi.y + 3, 3, 4, i % 2 ? '#d9b24a' : '#4f86c6'); box(g, lo.x - 1.5, hi.y + 3, 3, 1, i % 2 ? '#f0d27a' : '#7fb0e6');
}

function drawOldBall(g) {
  // flat, sun-faded, a split along a seam, grass growing over its far side
  const c = Pt(OLD_BALL.x, OLD_BALL.y, 0.25);
  for (let y = -3; y <= 3; y++) for (let x = -6; x <= 6; x++) {
    const d = Math.hypot(x / 6, y / 3.2); if (d > 1) continue;
    let col = y < -1 ? '#b98a5e' : y < 1 ? '#a8774c' : '#8c603c';
    if (Math.abs(x - y * 1.5) < 0.6 || Math.abs(y + 0.3) < 0.4 && x > -3) col = '#3a2a1e';
    px(g, c.x + x, c.y + y, col);
  }
  for (let i = 0; i < 9; i++) box(g, c.x - 5 + i * 1.3, c.y - 4 - (i % 3), 1, 3 + (i % 2), ['#4f8a36', '#62a043', '#3a6b2a'][i % 3]);
}

// ---------------------------------------------------------------- undergrowth
// kinds: fern, bush, lupine, daisy, mushroom, sapling-tuft. Each has a sprite (or two) and sways
// from its foot up; a mover close by pushes it (spring), it rebounds.
function fernSprite(R, big) {
  const S = big ? 34 : 24, cv = mk(S, S), g = cv.getContext('2d'), cx = S / 2, cy = S - 3;
  const greens = ['#2f5f2a', '#3f7a32', '#55963e', '#76b24e'];
  const n = 6 + Math.floor(R() * 4);
  for (let i = 0; i < n; i++) {
    const a = Math.PI * (1.05 + (i / (n - 1)) * 0.9) + (R() - 0.5) * 0.2, len = (big ? 14 : 9) + R() * 4;
    for (let s = 0; s <= len; s++) {
      const u = s / len, droop = u * u * len * 0.35;
      const x = cx + Math.cos(a) * s, y = cy + Math.sin(a) * s * 0.75 + droop;
      px(g, x, y, greens[1]);
      if (s % 2 === 0 && u > 0.1 && u < 0.95) { const w = Math.round((1 - u) * 3 + 1); for (let k = 1; k <= w; k++) { px(g, x - Math.sin(a) * k, y + Math.cos(a) * k * 0.6 + 0.5, greens[u < 0.5 ? 2 : 3]); px(g, x + Math.sin(a) * k, y - Math.cos(a) * k * 0.6 + 0.5, greens[0]); } }
    }
  }
  return { cv, ox: cx, oy: cy };
}
function bushSprite(R, kind) {
  const S = 30, cv = mk(S, S), g = cv.getContext('2d'), cx = S / 2, cy = S - 3;
  const pal = kind === 'berry' ? ['#173018', '#244a24', '#356a2e', '#4c8a3a', '#6aa84a', '#8fca62'] : ['#183018', '#25482a', '#336234', '#47803e', '#62a04a', '#86c264'];
  const n = 4 + Math.floor(R() * 3);
  const blobs = Array.from({ length: n }, () => ({ x: cx + (R() - 0.5) * 14, y: cy - 6 - R() * 8, r: 4 + R() * 4 })).sort((a, b) => a.y - b.y);
  for (const b of blobs) for (let y = -b.r - 1; y <= b.r + 1; y++) for (let x = -b.r - 1; x <= b.r + 1; x++) {
    const d = Math.hypot(x, y * 1.1) / b.r; if (d > 1 + 0.12 * Math.sin(Math.atan2(y, x) * 5 + b.x)) continue;
    const lit = -x / b.r * 0.5 - y / b.r * 0.7 + (hash(x + 99, y + 99, b.x | 0) - 0.5) * 0.5;
    let k = lit > 0.55 ? 4 : lit > 0.15 ? 3 : lit > -0.25 ? 2 : 1; if (d > 0.92) k = y > 0 ? 0 : 1;
    if (k >= 3 && hash(x, y, (b.y | 0) + 5) > 0.92) k = 5;
    px(g, b.x + x, b.y + y, pal[k]);
  }
  if (kind === 'berry') for (let i = 0; i < 6; i++) { const b = blobs[Math.floor(R() * n)]; px(g, b.x + (R() - 0.5) * b.r, b.y + (R() - 0.5) * b.r, R() < 0.5 ? '#c43a4a' : '#3a2a6a'); }
  if (kind === 'flower') for (let i = 0; i < 8; i++) { const b = blobs[Math.floor(R() * n)]; px(g, b.x + (R() - 0.6) * b.r, b.y + (R() - 0.7) * b.r, '#f2eadb'); }
  return { cv, ox: cx, oy: cy };
}
function lupineSprite(R) {
  const S = 20, cv = mk(S, S + 6), g = cv.getContext('2d'), cx = S / 2, cy = S + 3;
  const n = 2 + Math.floor(R() * 3), pur = R() < 0.75 ? ['#4f3a8e', '#6a52b4', '#8f7be0', '#b9a3f0'] : ['#8e3a6a', '#b4528a', '#e07bb0', '#f0b0d0'];
  for (let i = 0; i < 4; i++) { const a = Math.PI * (1.1 + R() * 0.8); for (let s = 0; s < 5; s++) px(g, cx + Math.cos(a) * s, cy + Math.sin(a) * s * 0.5, '#3f7a32'); }
  for (let i = 0; i < n; i++) {
    const x = cx + (i - (n - 1) / 2) * 3 + (R() - 0.5), h = 9 + R() * 8;
    box(g, x, cy - h * 0.4, 1, h * 0.4, '#3f7a32');
    for (let s = 0; s < h * 0.6; s++) { const y = cy - h * 0.4 - s, k = Math.min(3, Math.floor((s / (h * 0.6)) * 4)); px(g, x, y, pur[k]); if (s % 2 === 0 && s < h * 0.5) { px(g, x - 1, y, pur[Math.max(0, k - 1)]); px(g, x + 1, y, pur[Math.max(0, k - 1)]); } }
  }
  return { cv, ox: cx, oy: cy };
}
function daisySprite(R) {
  const S = 16, cv = mk(S, S), g = cv.getContext('2d'), cx = S / 2, cy = S - 2;
  for (let i = 0; i < 5; i++) {
    const x = cx + (R() - 0.5) * 10, h = 3 + R() * 5;
    box(g, x, cy - h, 1, h, '#4b8a36');
    const y = cy - h; px(g, x, y, '#ffd65a'); for (const [dx, dy] of [[-1, 0], [1, 0], [0, -1], [0, 1]]) px(g, x + dx, y + dy, '#fff6e6');
  }
  for (let i = 0; i < 6; i++) px(g, cx + (R() - 0.5) * 12, cy - R() * 2, '#3f7a32');
  return { cv, ox: cx, oy: cy };
}
function mushroomSprite(R) {
  const S = 12, cv = mk(S, S), g = cv.getContext('2d'), cx = S / 2, cy = S - 2;
  const cap = R() < 0.4 ? ['#a8452a', '#d86a3e', '#f1e2c4'] : ['#8a6a46', '#b8946a', '#efe0c2'];
  for (let i = 0; i < 2 + Math.floor(R() * 3); i++) {
    const x = cx + (R() - 0.5) * 7, h = 2 + Math.floor(R() * 3), w = 2 + Math.floor(R() * 2);
    box(g, x, cy - h, 1, h, '#ece3cf');
    box(g, x - w + 1, cy - h - 1, w * 2 - 1, 2, cap[0]); box(g, x - w + 2, cy - h - 2, w * 2 - 3, 1, cap[1]);
    if (cap[0] === '#a8452a') px(g, x - 1, cy - h - 1, cap[2]);
  }
  return { cv, ox: cx, oy: cy };
}
function tuftSprite(R) {
  const S = 14, cv = mk(S, S), g = cv.getContext('2d'), cx = S / 2, cy = S - 1;
  for (let i = 0; i < 9; i++) { const a = Math.PI * (1.15 + R() * 0.7), h = 3 + R() * 6; for (let s = 0; s < h; s++) px(g, cx + Math.cos(a) * s * 0.6, cy + Math.sin(a) * s, s > h * 0.6 ? '#86c264' : '#4f8a36'); }
  return { cv, ox: cx, oy: cy };
}

export const decor = [];
{
  const R = rng(2468);
  const nearTree = (x, y) => { let best = 1e9, T = null; for (const t of TREES) { const d = Math.hypot(x - t.x, y - t.y); if (d < best) { best = d; T = t; } } return { d: best, T }; };
  const blocked = (x, y, r) => BOULDERS.some((b) => Math.hypot(x - b.x, y - b.y) < b.r + r) || LOGS.some((l) => { const dx = l.x1 - l.x0, dy = l.y1 - l.y0, L2 = dx * dx + dy * dy, s = Math.max(0, Math.min(1, ((x - l.x0) * dx + (y - l.y0) * dy) / L2)); return Math.hypot(x - l.x0 - dx * s, y - l.y0 - dy * s) < l.r + r * 0.6; }) || TREES.some((t) => Math.hypot(x - t.x, y - t.y) < t.trunkW * 0.8 + r) || WALL.some((w) => x > w.x0 - 1 && x < w.x1 + 1 && Math.abs(y - w.y) < 1.6) || Math.hypot(x - BENCH.x, y - BENCH.y) < 4.5 || Math.hypot(x - SIGN.x, y - SIGN.y) < 2 || RAIL.pts.some(([rx, ry]) => Math.hypot(x - rx, y - ry) < 5) || (x > 176 && y > 88 && y < 126 && rimSdf(x, y) < 12);
  for (let gy = 24; gy < 184; gy += 2.2) for (let gx = 0; gx < 220; gx += 2.2) {
    const x = gx + (R() - 0.5) * 2.2, y = gy + (R() - 0.5) * 2.2;
    const m = materialFn(x, y), rim = rimSdf(x, y), td = trailDist(x, y);
    if (m === FM.VOID || m === FM.STEP || td < 0.6) continue;
    const onCourt = x > COURT.x - 2 && x < COURT.x + COURT.w + 2 && y > COURT.y - 2 && y < COURT.y + COURT.h + 2;
    const { d: tdist, T } = nearTree(x, y), shade = T && tdist < T.r, clear = inClearing(x, y);
    let kind = null, r = R();
    if (onCourt) { if (reclaim(x, y) > 0.55 && r < 0.05) kind = R() < 0.5 ? 'daisy' : 'tuft'; }
    else if (m === FM.ROCK || rim < 4) { if (r < 0.18) kind = R() < 0.55 ? 'tuft' : R() < 0.6 ? 'daisy' : 'lupine'; }
    else if (clear || m === FM.MEADOW) { if (r < 0.1) kind = R() < 0.45 ? 'lupine' : R() < 0.6 ? 'daisy' : 'tuft'; }
    else if (shade) { if (r < 0.34) kind = R() < 0.55 ? 'fern' : R() < 0.55 ? 'bush' : R() < 0.5 ? 'mushroom' : 'fernBig'; }
    else if (r < 0.3) kind = R() < 0.4 ? 'bush' : R() < 0.45 ? 'fern' : R() < 0.5 ? 'lupine' : R() < 0.5 ? 'tuft' : 'fernBig';
    if (!kind) continue;
    // keep the play area and the walk-around free of anything that would hide the ball
    if (!onCourt && x > COURT.x - 4 && x < COURT.x + COURT.w + 4 && y > COURT.y - 4 && y < COURT.y + COURT.h + 4 && kind !== 'daisy' && kind !== 'tuft') continue;
    if (blocked(x, y, 1)) continue;
    const spr = kind === 'fern' ? fernSprite(R, false) : kind === 'fernBig' ? fernSprite(R, true) : kind === 'bush' ? bushSprite(R, R() < 0.25 ? 'berry' : R() < 0.3 ? 'flower' : 'plain') : kind === 'lupine' ? lupineSprite(R) : kind === 'daisy' ? daisySprite(R) : kind === 'mushroom' ? mushroomSprite(R) : tuftSprite(R);
    const stiff = { fern: 0.8, fernBig: 0.7, bush: 0.35, lupine: 1.2, daisy: 1.4, mushroom: 0, tuft: 1.5 }[kind];
    decor.push({ kind, x, y, spr, stiff, bx: 0, vx: 0, ph: R() * 6.3 });
  }
  // mushrooms at the foot of the logs and the snags
  for (const l of LOGS) for (let i = 0; i < 3; i++) { const s = R(); decor.push({ kind: 'mushroom', x: l.x0 + (l.x1 - l.x0) * s + (R() - 0.5), y: l.y0 + (l.y1 - l.y0) * s + l.r + 0.4, spr: mushroomSprite(R), stiff: 0, bx: 0, vx: 0, ph: 0 }); }
}

// a mover nearby pushes a plant (spring), it rebounds; the wind sways it from the foot up
export function updateUndergrowth(dt, movers, view) {
  for (const d of decor) {
    if (!d.stiff || d.x < view.x0 - 3 || d.x > view.x1 + 3 || d.y < view.y0 - 3 || d.y > view.y1 + 6) continue;
    let push = 0;
    for (const m of movers) { const dx = d.x - m.x, dy = d.y - m.y, dd = dx * dx + dy * dy; if (dd < 2.6) push += Math.sign(dx || 1) * (1 - Math.sqrt(dd) / 1.6) * (1.5 + Math.min(3, Math.hypot(m.vx, m.vy) * 0.3)); }
    d.vx += (push * 6 - d.bx * 40 - d.vx * 5) * dt; d.bx += d.vx * dt;
  }
}
function drawPlant(g, d, t) {
  const p = Pt(d.x, d.y), w = d.stiff ? (windAt(d.x, d.y, t) - 0.35) * d.stiff * 1.6 * WIND_DIR.x + Math.sin(t * 2.4 + d.ph) * 0.25 * d.stiff + d.bx * 2.2 : 0;
  const S = d.spr, H = S.cv.height, x0 = Math.round(p.x - S.ox), y0 = Math.round(p.y - S.oy);
  if (!w || Math.abs(w) < 0.4) { g.drawImage(S.cv, x0, y0); return; }
  // three bands: the foot stays, the middle leans, the top leans most
  const b1 = Math.round(H * 0.4), b2 = Math.round(H * 0.72);
  g.drawImage(S.cv, 0, 0, S.cv.width, b1, x0 + Math.round(w), y0, S.cv.width, b1);
  g.drawImage(S.cv, 0, b1, S.cv.width, b2 - b1, x0 + Math.round(w * 0.5), y0 + b1, S.cv.width, b2 - b1);
  g.drawImage(S.cv, 0, b2, S.cv.width, H - b2, x0, y0 + b2, S.cv.width, H - b2);
}

// ---------------------------------------------------------------- the drawables
export function propDrawables(view, t) {
  const out = [], vis = (x, y, m = 6) => x > view.x0 - m && x < view.x1 + m && y > view.y0 - 2 && y < view.y1 + m + 6;
  for (const b of boulders) if (vis(b.x, b.y)) out.push({ y: b.y, draw: (g) => { const p = Pt(b.x, b.y); g.drawImage(b.spr.cv, Math.round(p.x - b.spr.ox), Math.round(p.y - b.spr.oy)); } });
  for (const l of logs) if (vis((l.x0 + l.x1) / 2, (l.y0 + l.y1) / 2, 14)) out.push({ y: l.spr.y, draw: (g) => g.drawImage(l.spr.cv, Math.round(l.spr.x0), Math.round(l.spr.y0)) });
  for (const w of walls) if (vis((w.x0 + w.x1) / 2, w.y, 16)) out.push({ y: w.y + 0.8, draw: (g) => g.drawImage(w.spr.cv, F(w.x0), F(w.y - 0.8) - 8 - Math.round(w.h * HZ * PPF)) });
  if (vis(BENCH.x, BENCH.y)) out.push({ y: BENCH.y, draw: drawBench });
  const Rp = RAIL.pts;
  for (let i = 1; i < Rp.length; i++) if (vis(Rp[i][0], Rp[i][1], 8)) out.push({ y: Math.max(Rp[i - 1][1], Rp[i][1]), draw: (g) => railSegment(g, Rp[i - 1], Rp[i], RAIL.broken.includes(i), 70 + i) });
  if (vis(Rp[Rp.length - 1][0], Rp[Rp.length - 1][1])) out.push({ y: Rp[Rp.length - 1][1], draw: (g) => railSegment(g, Rp[Rp.length - 1], Rp[Rp.length - 1], false, 99) });
  if (vis(SIGN.x, SIGN.y)) out.push({ y: SIGN.y, draw: drawSign });
  MARKERS.forEach(([x, y], i) => { if (vis(x, y)) out.push({ y, draw: (g) => drawMarker(g, x, y, i) }); });
  if (vis(OLD_BALL.x, OLD_BALL.y)) out.push({ y: OLD_BALL.y - 0.5, draw: drawOldBall });
  for (const d of decor) if (vis(d.x, d.y, 3)) out.push({ y: d.y, draw: (g) => drawPlant(g, d, t) });
  return out;
}

export function propShadows(sctx, view) {
  const k = (z) => ({ x: SUN.x * z, y: SUN.y * z });
  for (const b of boulders) { if (b.x < view.x0 - 10 || b.x > view.x1 + 10) continue; const o = k(b.r * 1.1); sctx.fillStyle = '#000'; sctx.beginPath(); sctx.ellipse(F(b.x + o.x * 0.6), F(b.y + o.y * 0.6), F(b.r * 0.95), F(b.r * 0.55), 0, 0, Math.PI * 2); sctx.fill(); }
  for (const w of WALL) { const o = k(w.h); sctx.fillStyle = '#000'; sctx.beginPath(); sctx.moveTo(F(w.x0), F(w.y)); sctx.lineTo(F(w.x1), F(w.y)); sctx.lineTo(F(w.x1 + o.x), F(w.y + o.y)); sctx.lineTo(F(w.x0 + o.x), F(w.y + o.y)); sctx.fill(); }
  { const o = k(3.7); sctx.fillStyle = '#000'; sctx.fillRect(F(BENCH.x - BENCH.w / 2 + o.x), F(BENCH.y - 0.7 + o.y * 0.5), F(BENCH.w), F(1.6)); }
  for (const l of LOGS) { sctx.strokeStyle = '#000'; sctx.lineWidth = F(l.r * 1.4); sctx.beginPath(); sctx.moveTo(F(l.x0 + SUN.x * l.r), F(l.y0 + SUN.y * l.r)); sctx.lineTo(F(l.x1 + SUN.x * l.r), F(l.y1 + SUN.y * l.r)); sctx.stroke(); }
  for (const d of decor) if ((d.kind === 'bush' || d.kind === 'fernBig') && d.x > view.x0 - 4 && d.x < view.x1 + 4 && d.y > view.y0 - 4 && d.y < view.y1 + 6) { sctx.fillStyle = '#000'; sctx.beginPath(); sctx.ellipse(F(d.x + SUN.x * 1.2), F(d.y + SUN.y * 1.2), F(1.3), F(0.8), 0, 0, Math.PI * 2); sctx.fill(); }
}
