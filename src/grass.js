// Interactive dune grass. Every blade is a little spring: wind bends it with travelling
// gusts, players push it aside as they walk through, and it wobbles back when they leave.
// Blades are grouped into 1-ft rows so a player standing in a patch is hidden behind the
// blades in front of them and drawn over the ones behind.
import { PPF, HZ, SUN } from './config.js';
import { windAt, WIND_DIR } from './wind.js';
import { rng, ellipse } from './pixel.js';
import { GRASS_PATCHES } from './world.js';

const PATCHES = GRASS_PATCHES;
const BASE = ['#1f4d2a', '#285c2e', '#2f6534'];
const MID = ['#3f8a3c', '#4c9a40', '#5aa845'];
const TIP = ['#86cf58', '#9edb66', '#b5e27a'];

const blades = [];
const rows = new Map();   // key "patch:row" -> blade list

export function initGrass() {
  const R = rng(42);
  PATCHES.forEach(([cx, cy, r], pi) => {
    const seed = R() * 6;
    const area = Math.PI * r * r;
    const n = Math.floor(area * 11);
    for (let i = 0; i < n; i++) {
      const a = R() * Math.PI * 2, d = Math.sqrt(R()) * r;
      const edge = 0.72 + 0.18 * Math.sin(a * 3 + seed) + 0.1 * Math.sin(a * 5 + seed * 2);
      if (d / r > edge) continue;
      const x = cx + Math.cos(a) * d, y = cy + Math.sin(a) * d * 0.8;
      const centre = 1 - (d / r) / edge;
      const b = { x, y, h: 1.4 + R() * 1.0 + centre * 1.6, c: Math.floor(R() * 3), bx: 0, by: 0, vx: 0, vy: 0, ph: R() * 6, dry: R() < 0.08 };
      blades.push(b);
      const key = `${pi}:${Math.floor(y)}`;
      if (!rows.has(key)) rows.set(key, { y: Math.floor(y) + 0.5, list: [] });
      rows.get(key).list.push(b);
    }
  });
  for (const r of rows.values()) r.list.sort((a, b) => a.y - b.y);
}

// Dark rooty ground under each blade (baked into the background once), so the patch has
// the same organic outline as its blades instead of a flat disc.
export function paintGrassGround(ctx) {
  for (const b of blades) {
    ctx.fillStyle = '#2c4a26';
    ctx.fillRect(Math.round(b.x * PPF) - 1, Math.round(b.y * PPF), 3, 2);
  }
  for (const b of blades) {
    ctx.fillStyle = '#3d6a30';
    ctx.fillRect(Math.round(b.x * PPF), Math.round(b.y * PPF), 1, 1);
  }
}

export function updateGrass(dt, t, pushers, view) {
  const k = 70, c = 7;
  for (const b of blades) {
    if (b.x < view.x0 - 4 || b.x > view.x1 + 4 || b.y < view.y0 - 4 || b.y > view.y1 + 8) continue;
    const w = windAt(b.x, b.y, t) * 0.32 * b.h;
    let tx = WIND_DIR.x * w + Math.sin(t * 2.2 + b.ph) * 0.04, ty = WIND_DIR.y * w;
    for (const p of pushers) {
      const dx = b.x - p.x, dy = b.y - p.y, dd = dx * dx + dy * dy;
      if (dd > p.r * p.r) continue;
      const d = Math.sqrt(dd) || 0.01, s = 1 - d / p.r;
      tx += (dx / d) * s * 1.3 * b.h; ty += (dy / d) * s * 1.3 * b.h;
    }
    b.vx += ((tx - b.bx) * k - b.vx * c) * dt;
    b.vy += ((ty - b.by) * k - b.vy * c) * dt;
    b.bx += b.vx * dt; b.by += b.vy * dt;
  }
}

function drawRow(ctx, row) {
  for (const b of row.list) {
    const bend = Math.min(1, Math.hypot(b.bx, b.by) / b.h);
    const h = b.h * (1 - bend * 0.45);
    const x0 = Math.round(b.x * PPF), y0 = Math.round(b.y * PPF);
    const mx = Math.round((b.x + b.bx * 0.35) * PPF), my = Math.round((b.y + b.by * 0.35 - h * 0.55 * HZ) * PPF);
    const tx = Math.round((b.x + b.bx) * PPF), ty = Math.round((b.y + b.by - h * HZ) * PPF);
    ctx.fillStyle = BASE[b.c];
    ctx.fillRect(x0, Math.min(y0, my), 1, Math.abs(y0 - my) + 1);
    ctx.fillStyle = b.dry ? '#cdbb72' : MID[b.c];
    stroke(ctx, mx, my, Math.round((mx + tx) / 2), Math.round((my + ty) / 2));
    ctx.fillStyle = b.dry ? '#eadc9a' : TIP[b.c];
    stroke(ctx, Math.round((mx + tx) / 2), Math.round((my + ty) / 2), tx, ty);
  }
}

function stroke(ctx, x0, y0, x1, y1) {
  const n = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0), 1);
  for (let i = 0; i <= n; i++) ctx.fillRect(Math.round(x0 + ((x1 - x0) * i) / n), Math.round(y0 + ((y1 - y0) * i) / n), 1, 1);
}

export function grassDrawables(view) {
  const out = [];
  for (const row of rows.values()) {
    if (row.y < view.y0 - 3 || row.y > view.y1 + 6) continue;
    out.push({ y: row.y, draw: (ctx) => drawRow(ctx, row) });
  }
  return out;
}

export function grassShadows(sctx, view) {
  // a soft clump shadow per patch is enough; individual blades are too thin to cast one
  for (const [cx, cy, r] of PATCHES) {
    if (cy < view.y0 - 10 || cy > view.y1 + 10) continue;
    ellipse(sctx, (cx + 1.5 * SUN.x) * PPF, (cy + 1.5 * SUN.y) * PPF, r * 0.85 * PPF, r * 0.62 * PPF, 0, '#000');
  }
}
