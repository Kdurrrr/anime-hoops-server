// Movement VFX, all pixel-crisp and physically triggered (never decorative loops):
//   skid marks  - rubber scuffs left on the court by braking chop steps and hard cuts
//   rings       - ground shockwaves from takeoffs, landings, falls and hard dribbles
//   streaks     - air streaks peeling off a sprinting body
//   shake       - a couple of pixels of camera kick on heavy impacts
import { PPF, HZ } from './config.js';
import { ring as ringPx, line, rect } from './pixel.js';

const rings = [], skids = [], streaks = [];
export const shake = { amt: 0, x: 0, y: 0 };

export function ring(x, y, r0, r1, life = 0.35, color = '#ffffff', alpha = 0.55) { rings.push({ x, y, r0, r1, life, max: life, color, alpha }); }
export function skid(x, y, ang, len, life = 9, alpha = 0.32) {
  skids.push({ x, y, ang, len, life, max: life, alpha });
  if (skids.length > 120) skids.shift();
}
export function addShake(a) { shake.amt = Math.min(4, shake.amt + a); }

// Sprinting bodies shed short streaks of displaced air behind the torso.
export function speedLines(p, dt) {
  const sp = Math.hypot(p.vel.x, p.vel.y);
  if (sp < 14.5 || !p.grounded && sp < 16) return;
  p._streakT = (p._streakT || 0) - dt;
  if (p._streakT > 0) return;
  p._streakT = 0.035;
  const hx = p.vel.x / sp, hy = p.vel.y / sp, px = -hy, py = hx;
  const side = (Math.random() - 0.5) * 1.6, z = 1.2 + Math.random() * 4.2;
  streaks.push({ x: p.pos.x - hx * (0.6 + Math.random() * 0.6) + px * side, y: p.pos.y - hy * (0.6 + Math.random() * 0.6) + py * side, z, hx, hy, len: 0.6 + (sp - 14) * 0.12, life: 0.22, max: 0.22 });
}

export function updateVfx(dt) {
  for (const list of [rings, skids, streaks]) for (let i = list.length - 1; i >= 0; i--) { list[i].life -= dt; if (list[i].life <= 0) list.splice(i, 1); }
  shake.amt = Math.max(0, shake.amt - dt * 10);
  shake.x = Math.round((Math.random() - 0.5) * 2 * shake.amt); shake.y = Math.round((Math.random() - 0.5) * 2 * shake.amt);
}

// Ground layer (ctx in world pixels): skid marks under everything, then rings.
export function drawGroundVfx(ctx, view) {
  const inV = (x, y) => x > view.x0 - 4 && x < view.x1 + 4 && y > view.y0 - 4 && y < view.y1 + 4;
  for (const s of skids) {
    if (!inV(s.x, s.y)) continue;
    ctx.globalAlpha = s.alpha * Math.min(1, s.life / (s.max * 0.5));
    const dx = Math.cos(s.ang) * s.len * 0.5, dy = Math.sin(s.ang) * s.len * 0.5;
    line(ctx, (s.x - dx) * PPF, (s.y - dy) * PPF, (s.x + dx) * PPF, (s.y + dy) * PPF, '#24222e', 2);
  }
  for (const r of rings) {
    if (!inV(r.x, r.y)) continue;
    const u = 1 - r.life / r.max;
    ctx.globalAlpha = r.alpha * (1 - u);
    const rad = (r.r0 + (r.r1 - r.r0) * Math.sqrt(u)) * PPF;
    ringPx(ctx, r.x * PPF, r.y * PPF, rad, r.color);
    if (rad > 6) ringPx(ctx, r.x * PPF, r.y * PPF, rad - 1.5, r.color);
  }
  ctx.globalAlpha = 1;
}

// Air layer: streaks at their height.
export function drawAirVfx(ctx) {
  for (const s of streaks) {
    const u = 1 - s.life / s.max;
    ctx.globalAlpha = 0.45 * (1 - u);
    const x0 = s.x * PPF, y0 = (s.y - s.z * HZ) * PPF;
    line(ctx, x0, y0, x0 - s.hx * s.len * PPF, y0 - s.hy * s.len * PPF, '#ffffff', 1);
  }
  ctx.globalAlpha = 1;
  void rect;
}
