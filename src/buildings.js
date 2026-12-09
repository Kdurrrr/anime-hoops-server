// Ocean Drive: pastel Art Deco hotels (pre-rendered facades with eyebrow ledges, pilasters,
// porthole windows, neon signs that light up at night) and vintage cars cruising the street.
import { PPF, HZ, SUN, WORLD, P } from './config.js';
import { BUILDINGS, BUILDING_FRONT, STREET } from './world.js';
import { rect, disc, ellipse, line, shade, rng } from './pixel.js';
import { pixelText, textWidth } from './court.js';
import { glow, pool } from './lighting.js';
import { sky } from './sky.js';

const F = (v) => v * PPF;
const OUT = '#2a2238';
const facades = [];

function buildFacade(b, idx) {
  const w = Math.round(F(b.x1 - b.x0)), hpx = Math.round(b.h * HZ * PPF), roof = 22;
  const cv = document.createElement('canvas');
  cv.width = w; cv.height = hpx + roof;
  const ctx = cv.getContext('2d');
  const R = rng(100 + idx);
  const base = b.c, dk = shade(base, -0.18), lt = shade(base, 0.25), trim = b.trim;
  // roof deck + parapet
  rect(ctx, 0, 0, w, roof, shade(base, -0.05));
  for (let i = 0; i < 4; i++) { const ax = 8 + R() * (w - 30); rect(ctx, ax, 4 + R() * 8, 10, 6, '#b9bcc6'); rect(ctx, ax, 4, 10, 1, '#dfe3ea'); }
  rect(ctx, 0, roof - 3, w, 3, lt);
  // facade
  rect(ctx, 0, roof, w, hpx, base);
  rect(ctx, 0, roof, 2, hpx, dk); rect(ctx, w - 2, roof, 2, hpx, dk);
  const floors = Math.max(2, Math.floor(b.h / 9));
  const fh = (hpx - 16) / floors;
  // vertical deco fins / pilasters
  const fins = b.style === 1 ? [Math.round(w / 2)] : b.style === 0 ? [10, w - 12] : [];
  for (const fx of fins) { rect(ctx, fx - 3, roof - 6, 6, hpx + 6 - 14, lt); rect(ctx, fx + 2, roof - 6, 1, hpx - 8, dk); rect(ctx, fx - 3, roof - 8, 6, 2, trim); }
  for (let f = 0; f < floors; f++) {
    const y = roof + 4 + f * fh;
    rect(ctx, 0, y + fh - 4, w, 2, lt);            // eyebrow ledge
    rect(ctx, 0, y + fh - 2, w, 1, dk);
    for (let x = 8; x < w - 10; x += 14) {
      if (fins.some((fx) => Math.abs(x + 3 - fx) < 7)) continue;
      if (b.style === 2 && f % 2) { disc(ctx, x + 4, y + fh / 2 - 1, 3, OUT); disc(ctx, x + 4, y + fh / 2 - 1, 2, '#6fa8d6'); continue; }
      rect(ctx, x, y + 2, 8, fh - 8, OUT); rect(ctx, x + 1, y + 3, 6, fh - 10, '#6fa8d6');
      rect(ctx, x + 1, y + 3, 2, fh - 10, '#a8d4f2');
    }
  }
  // racing stripes + ground floor shopfront with awning
  rect(ctx, 0, roof + hpx - 16, w, 2, trim);
  rect(ctx, 0, roof + hpx - 12, w, 12, shade(base, -0.08));
  for (let x = 6; x < w - 12; x += 18) { rect(ctx, x, roof + hpx - 11, 12, 11, OUT); rect(ctx, x + 1, roof + hpx - 10, 10, 10, '#3f5f7f'); }
  for (let x = 0; x < w; x += 6) rect(ctx, x, roof + hpx - 18, 6, 4, (x / 6) % 2 ? trim : '#fff6e8');
  return { b, cv, ox: F(b.x0), oy: F(BUILDING_FRONT) - hpx - roof, hpx, windows: collectWindows(b, w, hpx, roof, floors, fh, fins, R) };
}

function collectWindows(b, w, hpx, roof, floors, fh, fins, R) {
  const out = [];
  for (let f = 0; f < floors; f++) for (let x = 8; x < w - 10; x += 14) {
    if (fins.some((fx) => Math.abs(x + 3 - fx) < 7)) continue;
    if (R() < 0.45) out.push({ x: x + 4, y: roof + 4 + f * fh + fh / 2, warm: R() < 0.7 });
  }
  return out;
}

export function initBuildings() { BUILDINGS.forEach((b, i) => facades.push(buildFacade(b, i))); }

export function buildingDrawables(view) {
  const out = [];
  for (const f of facades) {
    if (f.b.x1 < view.x0 - 4 || f.b.x0 > view.x1 + 4 || view.y0 > BUILDING_FRONT + 4) continue;
    out.push({ y: BUILDING_FRONT, draw: (ctx) => {
      ctx.drawImage(f.cv, f.ox, f.oy);
      // neon sign: vertical letters on a blade sign
      if (f.b.sign) {
        const sx = f.ox + (f.b.style === 1 ? f.cv.width / 2 - 4 : 18), sy = f.oy + 30;
        const on = sky.lamps > 0.3, flick = on && Math.sin(performance.now() * 0.013 + f.ox) > -0.97;
        rect(ctx, sx - 2, sy - 2, 11, f.b.sign.length * 12 + 2, OUT);
        [...f.b.sign].forEach((ch, i) => pixelText(ctx, ch, sx, sy + i * 12, 2, flick ? '#ffe9f4' : on ? '#7a5868' : f.b.trim));
      }
    } });
  }
  return out;
}

export function buildingLights(lctx, t) {
  const on = sky.lamps;
  if (on < 0.02) return;
  for (const f of facades) {
    for (const w of f.windows) glow(lctx, f.ox + w.x, f.oy + w.y, 7, w.warm ? [255, 200, 130] : [150, 200, 255], 0.55 * on);
    if (f.b.sign) {
      const sx = f.ox + (f.b.style === 1 ? f.cv.width / 2 : 22), sy = f.oy + 30;
      for (let i = 0; i < f.b.sign.length; i++) glow(lctx, sx, sy + i * 12 + 4, 14, [255, 110, 190], 0.6 * on);
    }
    for (let x = f.ox + 10; x < f.ox + f.cv.width - 10; x += 18) pool(lctx, x + 6, F(BUILDING_FRONT) + 10, 16, 8, [255, 190, 130], 0.45 * on);
  }
}

// ---------------------------------------------------------------- cars
const CAR_COLORS = ['#ff8fae', '#7fe0d0', '#ffd27a', '#c7b3ff', '#ffffff', '#ff7a5a'];
export const cars = Array.from({ length: 5 }, (_, i) => ({ lane: i % 2, x: (i * 53) % WORLD.w, v: 0, vmax: 22 + (i * 7) % 10, color: CAR_COLORS[i], len: 15, wait: 0 }));
const laneY = (l) => (l ? 36.8 : 31.2);

export function updateCars(dt, crossers) {
  for (const c of cars) {
    const dir = c.lane ? -1 : 1;
    let target = c.vmax;
    // stop for anyone in a crosswalk ahead
    for (const cx of [30, 186]) {
      const ahead = (cx - c.x) * dir;
      if (ahead > 0 && ahead < 28 && crossers.some((p) => Math.abs(p.x - cx) < 4 && p.y > STREET.y0 - 1 && p.y < STREET.y1 + 1)) target = Math.min(target, Math.max(0, (ahead - 9) * 1.2));
    }
    // keep distance to the car in front
    for (const o of cars) {
      if (o === c || o.lane !== c.lane) continue;
      const gap = (o.x - c.x) * dir;
      if (gap > 0 && gap < 30) target = Math.min(target, Math.max(0, (gap - 18) * 1.5));
    }
    c.v += Math.max(-30 * dt, Math.min(12 * dt, target - c.v));
    c.x += c.v * dir * dt;
    if (c.x > WORLD.w + 30) c.x = -30; if (c.x < -30) c.x = WORLD.w + 30;
  }
}

export function carDrawables(view) {
  if (view.y0 > STREET.y1 + 4) return [];
  return cars.filter((c) => c.x > view.x0 - 20 && c.x < view.x1 + 20).map((c) => ({ y: laneY(c.lane) + 3, draw: (ctx) => drawCar(ctx, c) }));
}

// Rounded rectangle in pixels (corners clipped), for car bodies.
function rrect(ctx, x, y, w, h, r, c) {
  x = Math.round(x); y = Math.round(y); w = Math.round(w); h = Math.round(h);
  ctx.fillStyle = c;
  for (let i = 0; i < h; i++) {
    const k = i < r ? r - i : i >= h - r ? i - (h - r - 1) : 0;
    ctx.fillRect(x + k, y + i, w - k * 2, 1);
  }
}

// A '50s-style convertible/sedan seen from above and a little from the side.
function drawCar(ctx, c) {
  const dir = c.lane ? -1 : 1, y = laneY(c.lane), L = c.len, Wd = 6.2;
  const x0 = c.x - L / 2;
  const top = P(x0, y - Wd / 2, 3.0), side = P(x0, y + Wd / 2, 3.0), bot = P(x0, y + Wd / 2, 0.7);
  const wpx = L * PPF, dpx = Wd * PPF, hpx = bot.y - side.y;
  ellipse(ctx, F(c.x), F(y + Wd / 2) + 1, wpx / 2 + 2, 6, 0, 'rgba(20,20,30,0.35)');
  // wheels with whitewalls peeking under the body
  for (const wx of [x0 + 2.6, x0 + L - 2.6]) { const w = P(wx, y + Wd / 2, 1.0); rrect(ctx, w.x - 7, w.y - 6, 14, 10, 3, '#16161c'); rrect(ctx, w.x - 4, w.y - 3, 8, 5, 2, '#e8e4dc'); rect(ctx, w.x - 1, w.y - 1, 2, 2, '#9aa3b4'); }
  const base = c.color, dark = shade(base, -0.25), light = shade(base, 0.3);
  rrect(ctx, top.x - 1, top.y - 1, wpx + 2, dpx + hpx + 2, 5, OUT);
  rrect(ctx, side.x, side.y, wpx, hpx, 3, dark);                       // side panel
  rect(ctx, side.x + 3, side.y + 2, wpx - 6, 1, '#ffffff');           // chrome trim
  rrect(ctx, top.x, top.y, wpx, dpx, 5, base);                        // hood, cabin, trunk from above
  rect(ctx, top.x + 4, top.y + 2, wpx - 8, 2, light);                 // highlight down the length
  // hood/trunk seams
  const hood = dir > 0 ? top.x + wpx * 0.68 : top.x + wpx * 0.32;
  rect(ctx, hood, top.y + 3, 1, dpx - 6, dark);
  // cabin: windscreen, roof, rear window
  const cab0 = top.x + wpx * (dir > 0 ? 0.3 : 0.32), cabW = wpx * 0.36;
  rrect(ctx, cab0, top.y + 4, cabW, dpx - 8, 3, shade(base, 0.12));
  rect(ctx, dir > 0 ? cab0 + cabW - 5 : cab0, top.y + 5, 5, dpx - 10, '#6fa8d6');
  rect(ctx, dir > 0 ? cab0 + cabW - 4 : cab0 + 1, top.y + 6, 1, dpx - 14, '#c9e6ff');
  rect(ctx, dir > 0 ? cab0 : cab0 + cabW - 3, top.y + 6, 3, dpx - 12, '#4f7fa8');
  // lights + bumpers
  const nose = dir > 0 ? top.x + wpx - 2 : top.x, tail = dir > 0 ? top.x : top.x + wpx - 2;
  rect(ctx, nose, top.y + 3, 2, 3, sky.lamps > 0.3 ? '#fff6c0' : '#f4f0e0'); rect(ctx, nose, top.y + dpx - 6, 2, 3, sky.lamps > 0.3 ? '#fff6c0' : '#f4f0e0');
  rect(ctx, tail, top.y + 3, 2, 3, '#ff4a4a'); rect(ctx, tail, top.y + dpx - 6, 2, 3, '#ff4a4a');
  rect(ctx, dir > 0 ? top.x + wpx : top.x - 2, side.y, 2, hpx, '#d9dde6');
}

export function carLights(lctx) {
  if (sky.lamps < 0.05) return;
  for (const c of cars) {
    const dir = c.lane ? -1 : 1, hx = c.x + (dir * c.len) / 2, hy = laneY(c.lane) + 3;
    pool(lctx, F(hx + dir * 9), F(hy - 1), F(9), F(3.5), [255, 240, 200], 0.6 * sky.lamps);
    glow(lctx, F(hx - dir * c.len), F(hy), 6, [255, 60, 60], 0.5 * sky.lamps);
  }
}
export function carShadows(sctx) {
  for (const c of cars) { const y = laneY(c.lane); rect(sctx, F(c.x - c.len / 2 + 3.5 * SUN.x), F(y - 3 + 3.5 * SUN.y), F(c.len), F(6), '#000'); }
}
