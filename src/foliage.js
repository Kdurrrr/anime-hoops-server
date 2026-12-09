// Palms, bushes and rocks. Palm canopies and bushes are rendered into their own little
// cached canvases and refreshed a few times a second (staggered), so the scene can hold a
// lot of lush, layered foliage while it still sways with the travelling wind waves.
import { PPF, HZ, SUN } from './config.js';
import { PALMS, BUSHES, ROCKS } from './world.js';
import { rect, disc, ellipse, line, tri, shade } from './pixel.js';
import { windAt, WIND_DIR } from './wind.js';

const P = (x, y, z) => ({ x: x * PPF, y: (y - z * HZ) * PPF });
const mk = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };

// ---------------------------------------------------------------- palms
function crown(p, t) {
  const sway = (windAt(p.x, p.y, t) - 0.35) * 0.9;
  return { x: p.x + p.lean * p.h * 0.2 + WIND_DIR.x * sway, y: p.y + WIND_DIR.y * sway * 0.6, z: p.h };
}

function frondPoints(p, t, i, layer) {
  const c = crown(p, t), w = windAt(p.x, p.y, t);
  const n = p.fronds;
  let a = (i / n) * Math.PI * 2 + p.seed + layer * (Math.PI / n);
  a += Math.sin(Math.atan2(WIND_DIR.y, WIND_DIR.x) - a) * 0.22 * w;
  const len = (layer ? 5.6 : 7.2) + ((i * 5) % 3) * 0.6;
  const droop = layer ? 0.4 : 0.62;
  const along = p.x * WIND_DIR.x + p.y * WIND_DIR.y;
  const pts = [];
  for (let k = 0; k <= 8; k++) {
    const s = k / 8;
    const wave = Math.sin(t * 3.1 - s * 4.5 - along * 0.11 + i * 0.7) * 0.5 * s * w;
    pts.push({ x: c.x + Math.cos(a) * len * s, y: c.y + Math.sin(a) * len * s * 0.9, z: c.z + (layer ? 0.9 : 0.5) * s - len * droop * s * s + wave, s });
  }
  return { pts, a, layer };
}

function frondShape(pts, a, grow, ox, oy) {
  const px = -Math.sin(a), py = Math.cos(a) * 0.9;
  const rib = pts.map((q) => { const r = P(q.x, q.y, q.z); return { x: r.x - ox, y: r.y - oy }; });
  const width = (s) => (Math.sin(Math.min(1, s * 1.15) * Math.PI) * 0.85 + 0.15) * 7 + grow;
  const side = (sd) => rib.map((r, k) => {
    const w = width(pts[k].s) * (k === 0 ? 0.2 : 1);
    // serrated edge: leaflets give the outline a ragged, hand-drawn look
    const jag = k > 1 && k % 2 ? 1.6 : 0;
    return { x: r.x + px * sd * (w + jag) - Math.cos(a) * w * 0.35, y: r.y + py * sd * (w + jag) + w * 0.45 };
  });
  return { rib, L: side(-1), R: side(1) };
}

function fillStrip(ctx, rib, edge, color, dy = 0) {
  for (let k = 1; k < rib.length; k++) {
    tri(ctx, rib[k - 1].x, rib[k - 1].y + dy, edge[k - 1].x, edge[k - 1].y + dy, edge[k].x, edge[k].y + dy, color);
    tri(ctx, rib[k - 1].x, rib[k - 1].y + dy, edge[k].x, edge[k].y + dy, rib[k].x, rib[k].y + dy, color);
  }
}

const palmCache = PALMS.map((p, i) => ({ p, cv: mk(150, 130), at: -1, slot: i % 4 }));

function renderCanopy(pc, t) {
  const { p, cv } = pc, ctx = cv.getContext('2d');
  ctx.clearRect(0, 0, cv.width, cv.height);
  const c = crown(p, t), cp = P(c.x, c.y, c.z);
  const ox = cp.x - cv.width / 2, oy = cp.y - cv.height / 2 + 10;
  pc.ox = ox; pc.oy = oy;
  const fr = [];
  for (const layer of [0, 1]) for (let i = 0; i < (layer ? p.fronds - 4 : p.fronds); i++) fr.push(frondPoints(p, t, i, layer));
  fr.sort((A, B) => (A.layer - B.layer) || (Math.sin(A.a) - Math.sin(B.a)));
  for (const { pts, a, layer } of fr) {
    const lit = Math.cos(a - Math.PI * 1.25) > -0.2;
    const S = frondShape(pts, a, 0, ox, oy), O = frondShape(pts, a, 1.3, ox, oy);
    const top = layer ? (lit ? '#7ccf5f' : '#59b052') : lit ? '#56b052' : '#3c8d47';
    const under = layer ? (lit ? '#4ea24b' : '#3a8a44') : lit ? '#367f40' : '#286435';
    const out = '#163a25';
    fillStrip(ctx, O.rib, O.L, out, 2); fillStrip(ctx, O.rib, O.R, out, 2);
    fillStrip(ctx, O.rib, O.L, out); fillStrip(ctx, O.rib, O.R, out);
    fillStrip(ctx, S.rib, S.L, top); fillStrip(ctx, S.rib, S.R, under);
    for (let k = 2; k < S.rib.length; k++) {
      line(ctx, S.rib[k].x, S.rib[k].y, (S.rib[k].x + S.L[k].x) / 2 + 1, (S.rib[k].y + S.L[k].y) / 2 + 1, under, 1);
      line(ctx, S.rib[k].x, S.rib[k].y, (S.rib[k].x + S.R[k].x) / 2 + 1, (S.rib[k].y + S.R[k].y) / 2 + 1, shade(under, -0.2), 1);
    }
    const hi = layer ? '#b7ef8e' : lit ? '#8fd870' : '#5fae58';
    for (let k = 1; k < S.rib.length - 1; k++) line(ctx, S.rib[k - 1].x, S.rib[k - 1].y, S.rib[k].x, S.rib[k].y, hi, 1);
  }
  const cx = cp.x - ox, cy = cp.y - oy;
  for (const [dx, dy] of [[-2, 2], [2, 1], [0, 3], [3, 3]]) { disc(ctx, cx + dx, cy + dy, 1.8, '#3d2a1a'); disc(ctx, cx + dx, cy + dy, 1.2, '#6b4a2f'); rect(ctx, cx + dx - 1, cy + dy - 1, 1, 1, '#a57b4e'); }
}

export function updateFoliage(t, frameNo, view) {
  for (const pc of palmCache) {
    const p = pc.p;
    if (p.x < view.x0 - 14 || p.x > view.x1 + 14 || p.y < view.y0 - 8 || p.y > view.y1 + 30) continue;
    if (pc.at < 0 || (frameNo + pc.slot) % 4 === 0) { renderCanopy(pc, t); pc.at = frameNo; }
  }
  for (const bc of bushCache) {
    const b = bc.b;
    if (b.x < view.x0 - 6 || b.x > view.x1 + 6 || b.y < view.y0 - 6 || b.y > view.y1 + 8) continue;
    if (bc.at < 0 || (frameNo + bc.slot) % 3 === 0 || Math.abs(b.push) > 0.02) { renderBush(bc, t); bc.at = frameNo; }
  }
}

export function drawPalmTrunk(ctx, p, t) {
  const c = crown(p, t), n = Math.ceil(p.h / 0.5);
  // contact shadow at the base
  ellipse(ctx, p.x * PPF, p.y * PPF + 1, 6, 3, 0, 'rgba(30,25,30,0.3)');
  for (let k = 0; k < n; k++) {
    const s = k / n, bend = Math.sin(s * Math.PI * 0.9) * 0.6 * p.lean;
    const x = p.x + (c.x - p.x) * s * s + bend, y = p.y + (c.y - p.y) * s;
    const q = P(x, y, p.h * s);
    const w = Math.round(5 - s * 2.2);
    const ring = k % 3 === 0;
    rect(ctx, q.x - w / 2, q.y - 2, w, 2, ring ? '#7a4f33' : '#a87249');
    rect(ctx, q.x - w / 2, q.y - 2, 1, 2, ring ? '#9a6844' : '#c99462');
    rect(ctx, q.x + w / 2 - 1, q.y - 2, 1, 2, '#5e3b26');
  }
}

export function drawPalmCanopy(ctx, p) {
  const pc = palmCache[PALMS.indexOf(p)];
  if (pc.at >= 0) ctx.drawImage(pc.cv, Math.round(pc.ox), Math.round(pc.oy));
}

export function palmShadows(sctx, t, view) {
  const g = (x, y, z) => ({ x: (x + z * SUN.x) * PPF, y: (y + z * SUN.y) * PPF });
  for (const p of PALMS) {
    const sx = p.x + p.h * SUN.x, sy = p.y + p.h * SUN.y;
    if (sx < view.x0 - 12 || sx > view.x1 + 12 || sy < view.y0 - 12 || sy > view.y1 + 12) continue;
    const c = crown(p, t), base = g(p.x, p.y, 0), top = g(c.x, c.y, c.z);
    line(sctx, base.x, base.y, top.x, top.y, '#000', 3);
    for (let i = 0; i < p.fronds; i++) {
      const { pts } = frondPoints(p, t, i, 0);
      for (let k = 1; k < pts.length; k++) {
        const A = g(pts[k - 1].x, pts[k - 1].y, pts[k - 1].z), B = g(pts[k].x, pts[k].y, pts[k].z);
        line(sctx, A.x, A.y, B.x, B.y, '#000', Math.max(1, Math.round(Math.sin(pts[k].s * Math.PI) * 9 + 1)));
      }
    }
  }
}

// ---------------------------------------------------------------- bushes
const LEAF = {
  hib: { out: '#173b24', base: '#2f6b35', mid: '#3f8a3e', hi: '#6cbf55', flower: ['#ff4f7a', '#ff8fae', '#e8304a'], center: '#ffd25a' },
  bop: { out: '#173b24', base: '#2c6640', mid: '#3c8452', hi: '#68b07a', flower: ['#ff8a2a', '#ffb347'], center: '#4a5fd6' },
  fern: { out: '#173b24', base: '#2e6a2f', mid: '#4a9440', hi: '#86cc5c', flower: null },
};

const bushCache = BUSHES.map((b, i) => {
  const blobs = [];
  let s = b.seed * 1000;
  const rnd = () => { s = (s * 16807 + 11) % 2147483647; return s / 2147483647; };
  const n = Math.round(b.r * 7);
  for (let k = 0; k < n; k++) {
    const a = rnd() * Math.PI * 2, d = Math.sqrt(rnd()) * b.r;
    const x = Math.cos(a) * d, y = Math.sin(a) * d * 0.75, z = (1 - d / b.r) * b.r * 0.75 + 0.5;
    blobs.push({ x, y, z, r: 0.55 + rnd() * 0.55, fl: rnd() < 0.3, fc: Math.floor(rnd() * 3) });
  }
  blobs.sort((A, B) => (A.y + A.z * 0.3) - (B.y + B.z * 0.3));
  b.push = 0; b.pushV = 0;
  return { b, blobs, cv: mk(Math.ceil(b.r * 2 * PPF + 24), Math.ceil(b.r * 2 * PPF + 30)), at: -1, slot: i % 3 };
});

function renderBush(bc, t) {
  const { b, blobs, cv } = bc, ctx = cv.getContext('2d'), L = LEAF[b.kind];
  ctx.clearRect(0, 0, cv.width, cv.height);
  const ox = cv.width / 2, oy = cv.height - 10;
  const w = windAt(b.x, b.y, t), along = b.x * WIND_DIR.x + b.y * WIND_DIR.y;
  const pos = blobs.map((q) => {
    const sway = (Math.sin(t * 2.2 - along * 0.11 + q.x) * 0.12 * w + b.push) * q.z;
    return { x: ox + (q.x + WIND_DIR.x * sway) * PPF, y: oy + (q.y - q.z * HZ * 1.6) * PPF, r: q.r * PPF, q };
  });
  for (const p of pos) disc(ctx, p.x, p.y + 1, p.r + 1, L.out);
  for (const p of pos) {
    disc(ctx, p.x, p.y, p.r, L.base);
    disc(ctx, p.x - 1, p.y - 1, p.r * 0.75, L.mid);
    if (b.kind === 'fern') { line(ctx, p.x - p.r, p.y, p.x + p.r, p.y - 2, L.hi, 1); line(ctx, p.x, p.y + 1, p.x - 1, p.y - p.r, L.hi, 1); }
    else rect(ctx, p.x - p.r * 0.5, p.y - p.r * 0.55, 2, 1, L.hi);
  }
  if (L.flower) for (const p of pos) {
    if (!p.q.fl) continue;
    const fx = Math.round(p.x + 1), fy = Math.round(p.y - 1), col = L.flower[p.q.fc % L.flower.length];
    if (b.kind === 'bop') { tri(ctx, fx - 2, fy, fx + 3, fy - 1, fx + 1, fy - 3, col); rect(ctx, fx, fy - 1, 1, 1, L.center); }
    else { rect(ctx, fx - 1, fy, 3, 1, col); rect(ctx, fx, fy - 1, 1, 3, col); rect(ctx, fx, fy, 1, 1, L.center); }
  }
  bc.dx = b.x * PPF - ox; bc.dy = b.y * PPF - oy;
}

// People brushing through bushes push them; they wobble back.
export function pushBushes(pushers, dt) {
  for (const bc of bushCache) {
    const b = bc.b;
    let f = 0;
    for (const p of pushers) {
      const dx = b.x - p.x, dy = b.y - p.y, d = Math.hypot(dx, dy);
      if (d < b.r + 0.8) f += (dx > 0 ? 1 : -1) * (1 - d / (b.r + 0.8)) * Math.min(1, p.speed / 6) * 0.35;
    }
    b.pushV += ((f - b.push) * 60 - b.pushV * 6) * dt;
    b.push += b.pushV * dt;
  }
}
export function bushNear(x, y) { return bushCache.find((bc) => Math.hypot(bc.b.x - x, bc.b.y - y) < bc.b.r + 0.5)?.b; }

export function foliageDrawables(view, t) {
  const out = [];
  for (const p of PALMS) if (p.x > view.x0 - 10 && p.x < view.x1 + 10 && p.y > view.y0 - 4 && p.y < view.y1 + 30) out.push({ y: p.y, draw: (ctx) => drawPalmTrunk(ctx, p, t) });
  for (const bc of bushCache) {
    const b = bc.b;
    if (bc.at < 0 || b.x < view.x0 - 6 || b.x > view.x1 + 6 || b.y < view.y0 - 6 || b.y > view.y1 + 8) continue;
    out.push({ y: b.y + b.r * 0.5, draw: (ctx) => { ellipse(ctx, b.x * PPF, b.y * PPF + 3, b.r * PPF, b.r * PPF * 0.45, 0, 'rgba(25,30,25,0.3)'); ctx.drawImage(bc.cv, Math.round(bc.dx), Math.round(bc.dy)); } });
  }
  for (const [x, y, r] of ROCKS) {
    if (x < view.x0 - 4 || x > view.x1 + 4 || y < view.y0 - 4 || y > view.y1 + 4) continue;
    out.push({ y, draw: (ctx) => drawRock(ctx, x, y, r) });
  }
  return out;
}

export function bushShadows(sctx, view) {
  for (const bc of bushCache) {
    const b = bc.b;
    if (b.x < view.x0 - 8 || b.x > view.x1 + 8 || b.y < view.y0 - 8 || b.y > view.y1 + 8) continue;
    ellipse(sctx, (b.x + b.r * 0.7 * SUN.x) * PPF, (b.y + b.r * 0.7 * SUN.y) * PPF, b.r * PPF, b.r * 0.7 * PPF, 0, '#000');
  }
}

function drawRock(ctx, x, y, r) {
  const c = P(x, y, r * 0.35);
  ellipse(ctx, x * PPF, y * PPF + 2, r * PPF, r * PPF * 0.4, 0, 'rgba(30,25,30,0.3)');
  ellipse(ctx, c.x, c.y, r * PPF + 1, r * PPF * 0.7 + 1, 0, '#3a3430');
  ellipse(ctx, c.x, c.y, r * PPF, r * PPF * 0.7, 0, (u, v) => (u * -0.6 + v * -0.8 > 0.35 ? '#c9bfae' : u * 0.6 + v * 0.8 > 0.45 ? '#7d7266' : '#a39684'));
  rect(ctx, c.x - 2, c.y - 1, 1, 1, '#ddd4c4');
}
