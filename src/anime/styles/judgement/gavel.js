// JUDGEMENT's gavel (q14): one drawing used by the live Awakening, the ult overlay and the in-game prop on the real
// hand. A prop with volume: a turned wooden handle (a lit edge and a shaded edge), a barrel head drawn as a cylinder
// (an ink outline, a highlight band toward the light, a shaded underside, gold-capped faces at both ends, a gold band
// round the middle) and a soft stepped shadow on the floor under the head. Pixel art: integer rects only. Pure.
const COL = { ink: '#160d07', wood0: '#3a2214', wood1: '#6e3f22', wood2: '#a8703e', wood3: '#d49a5c', cap0: '#7a5418', cap1: '#c8962e', cap2: '#f2c14e', band: '#ffe3a0', shadow: '#000000' };

// a 1-px pixel line in canvas pixels
function pline(c, x0, y0, x1, y1, w = 1) {
  const dx = x1 - x0, dy = y1 - y0, n = Math.max(1, Math.ceil(Math.max(Math.abs(dx), Math.abs(dy))));
  const o = Math.floor(w / 2);
  for (let i = 0; i <= n; i++) c.fillRect(Math.round(x0 + (dx * i) / n) - o, Math.round(y0 + (dy * i) / n) - o, w, w);
}

// gx, gy: the grip (the hand) in canvas pixels; ux, uy: the handle's direction (unit, from the grip to the head);
// s: scale (1 = the game's size, 10 px to the foot); a: alpha; floorY: canvas y of the floor under the head (null: no
// shadow); hz: the head's height over the floor in px (the shadow fades and spreads with it); glow: 0..1 a charged rim
export function drawGavel(c, gx, gy, ux, uy, { s = 1, a = 1, floorY = null, glow = 0, cols = COL } = {}) {
  if (a <= 0.02) return null;
  const n = Math.hypot(ux, uy) || 1; ux /= n; uy /= n;
  const vx = -uy, vy = ux;                                     // the head's axis (across the handle)
  const L = 11 * s, HL = 10 * s, HT = Math.max(3, Math.round(4 * s));
  const hx = gx + ux * (L + HT / 2), hy = gy + uy * (L + HT / 2);
  c.save(); c.globalAlpha = Math.round(a * 8) / 8;
  // the shadow on the floor: under the head, flattened, stepped (softer and wider the higher the head)
  if (floorY != null) {
    const up = Math.max(0, floorY - hy), k = Math.max(0.15, 1 - up / 60), w = HL * (0.8 + up / 90), h = Math.max(1, Math.round(w * 0.28));
    c.globalAlpha = Math.round(a * 0.45 * k * 8) / 8; c.fillStyle = cols.shadow;
    for (let r = -h; r <= h; r++) { const hw = Math.round(w * 0.5 * Math.sqrt(1 - (r * r) / (h * h + 0.01))); c.fillRect(Math.round(hx - hw), Math.round(floorY + r), hw * 2, 1); }
    c.globalAlpha = Math.round(a * 8) / 8;
  }
  // the handle: ink outline, wood, a lit edge on the side toward the top-left light
  const lit = vy < 0 || (vy === 0 && vx < 0) ? 1 : -1, bx = gx - ux * 3 * s, by = gy - uy * 3 * s, ex = gx + ux * L, ey = gy + uy * L;
  c.fillStyle = cols.ink; pline(c, bx, by, ex, ey, 3);
  c.fillStyle = cols.wood1; pline(c, bx, by, ex, ey, 2);
  c.fillStyle = cols.wood2; pline(c, bx + vx * lit, by + vy * lit, ex + vx * lit, ey + vy * lit, 1);
  c.fillStyle = cols.wood3; c.fillRect(Math.round(bx) - 1, Math.round(by) - 1, 2, 2);                  // the knob
  // the head: outline first, then bands along the handle direction (highlight toward the light, shade under)
  const half = HL / 2;
  c.fillStyle = cols.ink;
  for (let k = -HT / 2 - 1; k <= HT / 2 + 1; k += 0.5) pline(c, hx + ux * k - vx * (half + 1), hy + uy * k - vy * (half + 1), hx + ux * k + vx * (half + 1), hy + uy * k + vy * (half + 1), 1);
  const litU = uy > 0 ? -1 : 1;                                // which side of the head faces up
  for (let k = -HT / 2; k <= HT / 2; k += 0.5) {
    const f = (k * litU) / (HT / 2);                           // +1 lit .. -1 shaded
    c.fillStyle = f > 0.6 ? cols.wood3 : f > 0.1 ? cols.wood2 : f > -0.5 ? cols.wood1 : cols.wood0;
    pline(c, hx + ux * k - vx * half, hy + uy * k - vy * half, hx + ux * k + vx * half, hy + uy * k + vy * half, 1);
  }
  // the gold caps (the faces of the barrel) and the gold band
  for (const e of [-1, 1]) {
    const cx = hx + vx * half * e, cy = hy + vy * half * e;
    c.fillStyle = cols.cap0; pline(c, cx - ux * HT / 2, cy - uy * HT / 2, cx + ux * HT / 2, cy + uy * HT / 2, 2);
    c.fillStyle = cols.cap2; pline(c, cx + ux * (HT / 2) * litU, cy + uy * (HT / 2) * litU, cx, cy, 1);
  }
  c.fillStyle = cols.cap1; pline(c, hx - ux * HT / 2, hy - uy * HT / 2, hx + ux * HT / 2, hy + uy * HT / 2, 1);
  c.fillStyle = cols.band; c.fillRect(Math.round(hx + ux * (HT / 2 - 1) * litU), Math.round(hy + uy * (HT / 2 - 1) * litU), 1, 1);
  // a charged rim (thunder on the gavel): a gold line hugging the lit side
  if (glow > 0.05) {
    c.globalAlpha = Math.round(a * glow * 8) / 8; c.fillStyle = cols.band;
    pline(c, hx + ux * (HT / 2 + 1) * litU - vx * (half + 1), hy + uy * (HT / 2 + 1) * litU - vy * (half + 1), hx + ux * (HT / 2 + 1) * litU + vx * (half + 1), hy + uy * (HT / 2 + 1) * litU + vy * (half + 1), 1);
  }
  c.restore();
  return { x: hx, y: hy, ax: vx, ay: vy, half, ht: HT };
}
export const GAVEL_COL = COL;
