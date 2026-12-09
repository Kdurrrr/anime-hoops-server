// Seagulls. Flyers move as a boids flock (separation / alignment / cohesion + a slowly
// wandering goal), so nobody animates their paths. Some peck around on the sand and take
// off into the flock when you get close; flyers occasionally peel off and land.
import { PPF, HZ, WORLD, SHORE_Y, SUN } from './config.js';
import { materialAt, M } from './world.js';
import { ellipse, line, rect } from './pixel.js';
import { sky } from './sky.js';

const F = (v) => v * PPF;
const rand = (a, b) => a + Math.random() * (b - a);
const OUT = '#2a2c36';

function sandSpot() {
  for (let i = 0; i < 200; i++) {
    const x = rand(4, WORLD.w - 4), y = rand(140, SHORE_Y - 1);
    const m = materialAt(x, y);
    if (m === M.SAND || m === M.WETSAND) return { x, y };
  }
  return { x: WORLD.w / 2, y: SHORE_Y - 4 };
}

export function makeGulls() {
  const g = [];
  for (let i = 0; i < 9; i++) g.push({ mode: 'fly', x: rand(40, 180), y: rand(110, 170), z: rand(24, 34), vx: rand(-6, 6), vy: rand(-6, 6), ph: rand(0, 6), glide: 0, landIn: rand(15, 50), zt: rand(24, 34) });
  for (let i = 0; i < 4; i++) {
    const s = sandSpot();
    g.push({ mode: 'ground', x: s.x, y: s.y, z: 0, vx: 0, vy: 0, hd: rand(0, 6.28), ph: rand(0, 6), peck: 0, walkT: rand(1, 4), walking: 0 });
  }
  return g;
}

export function updateGulls(gulls, dt, t, threats) {
  // the flock's goal drifts around the beach; at night it heads off out to sea
  const goal = sky.night > 0.6
    ? { x: WORLD.w / 2 + Math.cos(t * 0.05) * 30, y: WORLD.h + 60 }
    : { x: WORLD.w / 2 + Math.cos(t * 0.045) * 70, y: 120 + Math.sin(t * 0.07) * 40 };
  const flyers = gulls.filter((g) => g.mode === 'fly');
  for (const g of gulls) {
    g.ph += dt;
    if (g.mode === 'fly') {
      let sx = 0, sy = 0, ax = 0, ay = 0, cx = 0, cy = 0, n = 0;
      for (const o of flyers) {
        if (o === g) continue;
        const dx = o.x - g.x, dy = o.y - g.y, d = Math.hypot(dx, dy);
        if (d < 3.5) { sx -= dx / (d + 0.1); sy -= dy / (d + 0.1); }
        if (d < 14) { ax += o.vx; ay += o.vy; cx += o.x; cy += o.y; n++; }
      }
      let fx = sx * 4, fy = sy * 4;
      if (n) { fx += (ax / n - g.vx) * 0.6 + (cx / n - g.x) * 0.25; fy += (ay / n - g.vy) * 0.6 + (cy / n - g.y) * 0.25; }
      fx += (goal.x - g.x) * 0.06; fy += (goal.y - g.y) * 0.06;
      g.vx += fx * dt; g.vy += fy * dt;
      const sp = Math.hypot(g.vx, g.vy), cl = Math.max(7, Math.min(13, sp));
      g.vx *= cl / (sp || 1); g.vy *= cl / (sp || 1);
      g.x += g.vx * dt; g.y += g.vy * dt;
      if (Math.random() < dt * 0.3) g.zt = rand(22, 36);
      g.z += (g.zt - g.z) * dt * 0.5;
      g.glide = Math.sin(g.ph * 0.5) > 0.15 ? 1 : 0;
      g.landIn -= dt;
      if (g.landIn < 0 && sky.night < 0.3) { const s = sandSpot(); g.mode = 'landing'; g.tx = s.x; g.ty = s.y; }
    } else if (g.mode === 'landing') {
      const dx = g.tx - g.x, dy = g.ty - g.y, d = Math.hypot(dx, dy);
      const sp = Math.max(3, Math.min(11, d * 0.7));
      g.vx += ((dx / (d || 1)) * sp - g.vx) * dt * 2.5; g.vy += ((dy / (d || 1)) * sp - g.vy) * dt * 2.5;
      g.x += g.vx * dt; g.y += g.vy * dt;
      g.z = Math.max(0, Math.min(g.z, d * 0.9));
      if (d < 0.5 || g.z <= 0.05) { g.mode = 'ground'; g.z = 0; g.hd = Math.atan2(g.vy, g.vx); g.walkT = rand(1, 3); g.walking = 0; }
    } else if (g.mode === 'takeoff') {
      g.x += g.vx * dt; g.y += g.vy * dt; g.z += 10 * dt;
      g.vx *= 1 + dt; g.vy *= 1 + dt;
      if (g.z > 20) { g.mode = 'fly'; g.landIn = rand(20, 60); g.zt = rand(24, 34); }
    } else {
      g.peck = Math.max(0, g.peck - dt);
      g.walkT -= dt;
      if (g.walkT < 0) { if (Math.random() < 0.5) g.peck = 0.35; else { g.hd += rand(-1.2, 1.2); g.walking = rand(0.4, 1.2); } g.walkT = rand(0.8, 3); }
      if (g.walking > 0) { g.walking -= dt; g.x += Math.cos(g.hd) * 1.6 * dt; g.y += Math.sin(g.hd) * 1.6 * dt; }
      for (const th of threats) {
        const dx = g.x - th.x, dy = g.y - th.y;
        if (dx * dx + dy * dy < 64) { g.mode = 'takeoff'; const a = Math.atan2(dy, dx) + rand(-0.4, 0.4); g.vx = Math.cos(a) * 6; g.vy = Math.sin(a) * 6; break; }
      }
    }
  }
}

export function drawGullShadows(ctx, gulls) {
  for (const g of gulls) {
    const x = F(g.x + g.z * SUN.x), y = F(g.y + g.z * SUN.y);
    const hd = g.mode === 'ground' ? g.hd : Math.atan2(g.vy, g.vx);
    if (g.mode === 'ground') { ellipse(ctx, x + 1, y + 1, F(0.5), F(0.25), hd, '#000'); continue; }
    const span = F(1.9) * (g.glide ? 1 : 0.6 + 0.4 * Math.abs(Math.sin(g.ph * 9)));
    const px = -Math.sin(hd), py = Math.cos(hd);
    line(ctx, x - px * span, y - py * span, x + px * span, y + py * span, '#000', 2);
  }
}

export function groundGullDrawables(gulls) {
  return gulls.filter((g) => g.mode === 'ground').map((g) => ({ y: g.y, draw: (ctx) => drawGull(ctx, g) }));
}
export function drawFlyingGulls(ctx, gulls) {
  for (const g of gulls) if (g.mode !== 'ground') drawGull(ctx, g);
}

function drawGull(ctx, g) {
  const x = F(g.x), y = F(g.y - g.z * HZ) - (g.mode === 'ground' ? 2 : 0);
  const hd = g.mode === 'ground' ? g.hd : Math.atan2(g.vy, g.vx);
  const fx = Math.cos(hd), fy = Math.sin(hd), px = -fy, py = fx;
  if (g.mode === 'ground') {
    rect(ctx, x - 1, y + 2, 1, 2, '#f0a03a'); rect(ctx, x + 1, y + 2, 1, 2, '#f0a03a');
    ellipse(ctx, x, y, F(0.55) + 1, F(0.3) + 1, hd, OUT);
    ellipse(ctx, x, y, F(0.55), F(0.3), hd, (u, v) => (u < -0.45 ? '#3a3e4c' : v * Math.sign(py || 1) > 0.3 ? '#c8cad2' : '#f6f6f2'));
    const bob = g.peck > 0 ? Math.sin(g.peck * 18) * 1.5 + 1 : 0;
    const hx = x + fx * (4 + bob), hy = y + fy * (4 + bob) - 1 + bob;
    rect(ctx, hx - 2, hy - 2, 4, 4, OUT); rect(ctx, hx - 1, hy - 1, 2, 2, '#ffffff');
    rect(ctx, hx + fx * 2, hy + fy * 2, 1, 1, '#f0b03a');
    return;
  }
  const flap = g.glide ? 0.15 : Math.sin(g.ph * 9);
  const span = F(1.9) * (g.glide ? 1 : 0.65 + 0.35 * Math.abs(flap));
  const sweep = flap * 2;
  for (const s of [-1, 1]) {
    const mx = x + px * s * span * 0.5 - fx * sweep * 0.3, my = y + py * s * span * 0.5 - fy * sweep * 0.3 - flap * 2;
    const ex = x + px * s * span - fx * (2 + sweep), ey = y + py * s * span - fy * (2 + sweep) - flap * 3;
    line(ctx, x, y, mx, my, '#e4e6ec', 2);
    line(ctx, mx, my, ex, ey, '#c8cad2', 1);
    rect(ctx, ex, ey, 1, 1, OUT);
  }
  ellipse(ctx, x, y, F(0.6), F(0.24), hd, '#fbfbf7');
  rect(ctx, x + fx * 4, y + fy * 4, 1, 1, '#f0b03a');
}
