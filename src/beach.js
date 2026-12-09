// Beach-side pieces: the low railing along the Beachwalk, umbrellas, towels, lifeguard tower.
import { PPF, SUN, WORLD, P } from './config.js';
import { promY, ACCESS, UMBRELLAS, TOWELS, TOWER } from './world.js';
import { rect, disc, ellipse, line } from './pixel.js';
import { glow } from './lighting.js';
import { windAt } from './wind.js';
import { sky } from './sky.js';

const F = (v) => v * PPF;
const OUT = '#2a2238';

function drawRailSpan(ctx, x0, x1) {
  let prev = null;
  for (let x = x0; x <= x1 + 0.01; x += 2) {
    const y = promY(x) + 5.9;
    const b = P(x, y, 0), t = P(x, y, 2.6);
    if (Math.round(x) % 4 === 0) { line(ctx, b.x, b.y, t.x, t.y, '#e9e6f2', 2); rect(ctx, b.x, b.y, 1, 1, '#8d93a3'); }
    if (prev) { line(ctx, prev.x, prev.y, t.x, t.y, '#ffffff', 1); line(ctx, prev.x, prev.y + 4, t.x, t.y + 4, '#c9cfdc', 1); }
    prev = t;
  }
}

export function beachDrawables(view, t) {
  const out = [];
  if (view.y1 > 128 && view.y0 < 140) {
    // the rail is split into spans between access gaps; each span sorts by its own y
    const gaps = [-10, ...ACCESS, WORLD.w + 10];
    for (let i = 0; i < gaps.length - 1; i++) {
      const a = Math.max(gaps[i] + 4, Math.floor(view.x0 / 4) * 4), b = Math.min(gaps[i + 1] - 4, view.x1 + 4);
      for (let x = a; x < b; x += 8) out.push({ y: promY(x + 4) + 5.9, draw: (c) => drawRailSpan(c, x, Math.min(x + 8, b)) });
    }
  }
  for (const um of UMBRELLAS) if (um.x > view.x0 - 6 && um.x < view.x1 + 6 && um.y > view.y0 - 4 && um.y < view.y1 + 10) out.push({ y: um.y, draw: (c) => drawUmbrella(c, um, t) });
  if (TOWER.y > view.y0 - 6 && TOWER.y < view.y1 + 14) out.push({ y: TOWER.y + 2.2, draw: (c) => drawTower(c, t) });
  return out;
}

export function drawTowels(ctx) {
  for (const tw of TOWELS) {
    for (let i = 0; i < Math.max(tw.w, tw.h); i++) {
      const c = i % 2 ? tw.c1 : tw.c2;
      if (tw.w > tw.h) rect(ctx, F(tw.x + i), F(tw.y), PPF, F(tw.h), c); else rect(ctx, F(tw.x), F(tw.y + i), F(tw.w), PPF, c);
    }
    rect(ctx, F(tw.x), F(tw.y + tw.h), F(tw.w), 1, 'rgba(60,40,20,0.3)');
  }
}

function drawUmbrella(ctx, um, t) {
  const b = P(um.x, um.y, 0), top = P(um.x, um.y, 7);
  const tilt = (windAt(um.x, um.y, t) - 0.35) * 2;
  ellipse(ctx, b.x, b.y + 1, 3, 1.5, 0, 'rgba(40,30,20,0.35)');
  line(ctx, b.x, b.y, top.x + tilt, top.y, '#f3efe6', 1);
  ellipse(ctx, top.x + tilt, top.y, F(3.3) + 1, F(3.1) + 1, 0, OUT);
  ellipse(ctx, top.x + tilt, top.y, F(3.3), F(3.1), 0, (u, v) => {
    const seg = Math.floor(((Math.atan2(v, u) + Math.PI) / (Math.PI * 2)) * 8);
    if (u * -0.6 + v * -0.8 > 0.55) return '#ffffff';
    const base = seg % 2 ? um.c1 : um.c2;
    return u * 0.6 + v * 0.8 > 0.55 ? (seg % 2 ? '#c94f78' : '#d9cfd2') : base;
  });
  disc(ctx, top.x + tilt, top.y, 1, '#f3efe6');
}

function drawTower(ctx, t) {
  const { x, y } = TOWER, z = 7;
  ellipse(ctx, F(x), F(y) + 2, F(3.2), F(1.5), 0, 'rgba(40,30,20,0.3)');
  for (const [lx, ly] of [[-2.2, -2.2], [2.2, -2.2], [-2.2, 2.2], [2.2, 2.2]]) { const a = P(x + lx, y + ly, 0), b = P(x + lx, y + ly, z); line(ctx, a.x, a.y, b.x, b.y, '#e9e3d8', 2); }
  const d = P(x, y, z);
  rect(ctx, d.x - F(2.7), d.y - F(2.7), F(5.4), F(5.4), '#f7f1e6');
  rect(ctx, d.x - F(2.7), d.y + F(2.7) - 3, F(5.4), 3, '#cfc3ad');
  for (let i = 0; i < 7; i++) { const r = P(x, y + 2.7 + i * 0.8, z * (1 - (i + 1) / 8)); rect(ctx, r.x - F(1), r.y, F(2), 2, i % 2 ? '#d9cbb3' : '#c8b796'); }
  // hut: pastel walls + striped roof
  const h0 = P(x - 2.2, y - 2.2, z + 3.2), h1 = P(x + 2.2, y + 2.2, z);
  rect(ctx, h0.x, P(x, y + 2.2, z + 3.2).y, h1.x - h0.x, h1.y - P(x, y + 2.2, z + 3.2).y, '#7fe0d0');
  rect(ctx, h0.x + 6, P(x, y + 2.2, z + 2.6).y, h1.x - h0.x - 12, 6, '#3f5f7f');
  const roof = P(x, y, z + 3.6);
  rect(ctx, roof.x - F(2.6), roof.y - F(2.6), F(5.2), F(5.2), '#ff8fae');
  for (let i = 0; i < 5; i++) rect(ctx, roof.x - F(2.6), roof.y - F(2.6) + i * F(1.05), F(5.2), 3, '#ffd4df');
  rect(ctx, roof.x - F(2.6), roof.y + F(2.6) - 1, F(5.2), 1, '#c45f7c');
  const pole = P(x + 2.6, y - 2.6, z + 6.5), w = windAt(x, y, t);
  line(ctx, roof.x + F(2.6), roof.y - F(2.6), pole.x, pole.y, '#3f3470', 1);
  for (let i = 0; i < 6; i++) rect(ctx, pole.x + 1 + i, pole.y + Math.sin(t * 7 - i * 0.9) * w * 1.2, 1, 4, i % 2 ? '#ff4a4a' : '#ffd25a');
}

export function beachShadows(sctx) {
  const g = (x, y, z) => ({ x: (x + z * SUN.x) * PPF, y: (y + z * SUN.y) * PPF });
  for (const um of UMBRELLAS) { const c = g(um.x, um.y, 7); ellipse(sctx, c.x, c.y, F(3.3), F(3.1), 0, '#000'); }
  const tw = g(TOWER.x, TOWER.y, 8.5);
  rect(sctx, tw.x - F(2.7), tw.y - F(2.7), F(5.4), F(5.4), '#000');
}

export function beachLights(lctx, t) {
  if (sky.lamps < 0.05) return;
  const p = P(TOWER.x, TOWER.y, 10.5);
  glow(lctx, p.x, p.y, 10, [255, 120, 110], 0.6 * sky.lamps * (0.6 + 0.4 * Math.sin(t * 2)));
}
