// Lightweight particle system: sand kicked by feet, dust from bounces, sea spray, palm
// leaves drifting down, fireflies at night, sun motes by day, sparks. All drawn as pixels.
import { PPF, HZ, SHORE_Y, WORLD, COURT, FOREST } from './config.js';
import { windAt, WIND_DIR } from './wind.js';
import { glow } from './lighting.js';

const list = [];
const MAX = 900;
const rand = (a, b) => a + Math.random() * (b - a);
const pick = (a) => a[Math.floor(Math.random() * a.length)];

const PRESETS = {
  sand:  { grav: 30, drag: 1.5, life: [0.35, 0.7], colors: ['#d9bb82', '#e9cf98', '#c7a46c'], settle: true },
  dust:  { grav: -1.5, drag: 3, life: [0.4, 0.8], colors: ['#d8e8e4', '#c0d8d2'], alpha: 0.55 },
  spray: { grav: 26, drag: 0.6, life: [0.4, 0.8], colors: ['#ffffff', '#d9f7f2', '#a9e8de'] },
  leaf:  { grav: 1.6, drag: 1.2, life: [8, 12], colors: ['#3f9a52', '#5cb85d', '#9a8a3a', '#b59b4c'], settle: true, flutter: true, windy: 1, size: 2 },
  firefly: { grav: 0, drag: 0.8, life: [4, 9], colors: ['#f6ff9a'], light: [190, 255, 120], wander: true },
  mote:  { grav: -0.15, drag: 0.4, life: [2, 4], colors: ['#fff8d8'], twinkle: true, windy: 0.6 },
  spark: { grav: 14, drag: 2, life: [0.25, 0.5], colors: ['#fff4b0', '#ffd25a', '#ffffff'], light: [255, 200, 120] },
  splash: { grav: 30, drag: 0.8, life: [0.3, 0.6], colors: ['#ffffff', '#c9f3ee'] },
};

export function emit(type, x, y, z, opts = {}) {
  if (list.length >= MAX) list.shift();
  const P = PRESETS[type];
  const life = rand(P.life[0], P.life[1]);
  list.push({
    type, x, y, z,
    vx: opts.vx ?? 0, vy: opts.vy ?? 0, vz: opts.vz ?? 0,
    life, max: life, color: opts.color || pick(P.colors), size: opts.size || P.size || 1,
    seed: Math.random() * 100, landed: false,
  });
}

// ---- emitters used by gameplay
export function footstep(x, y, surface, speed) {
  if (surface === 'sand') {
    const n = 2 + Math.floor(speed / 4);
    for (let i = 0; i < n; i++) emit('sand', x, y, 0.05, { vx: rand(-2, 2), vy: rand(-2, 2), vz: rand(2.5, 4.5) });
  } else if (surface === 'court' && speed > 9) {
    emit('dust', x, y, 0.1, { vx: rand(-1, 1), vy: rand(-1, 1), vz: 0.6 });
  } else if (surface === 'water') {
    for (let i = 0; i < 4; i++) emit('splash', x, y, 0.1, { vx: rand(-2.5, 2.5), vy: rand(-2.5, 2.5), vz: rand(3, 6) });
  }
}

export function bounceDust(x, y, surface, power = 1) {
  const n = Math.round(5 * power);
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2;
    if (surface === 'sand') emit('sand', x, y, 0.05, { vx: Math.cos(a) * 3 * power, vy: Math.sin(a) * 3 * power, vz: rand(2, 4) * power });
    else emit('dust', x, y, 0.05, { vx: Math.cos(a) * 2.2, vy: Math.sin(a) * 2.2, vz: 0.4 });
  }
}

export function sparks(x, y, z, n = 10) {
  for (let i = 0; i < n; i++) emit('spark', x, y, z, { vx: rand(-6, 6), vy: rand(-6, 6), vz: rand(2, 9) });
}

// ---- ambient spawning around the camera
export function ambientEmit(dt, t, view, sky, palms) {
  const { x0, y0, x1, y1 } = view;   // feet
  const night = sky.night;
  // fireflies over the dunes/grass at night
  if (night > 0.5 && Math.random() < dt * 6 * night) {
    const x = rand(x0, x1), y = rand(y0, y1);
    const onCourt = x > COURT.x && x < COURT.x + COURT.w && y > COURT.y && y < COURT.y + COURT.h;
    if (!onCourt && y < SHORE_Y - 2) emit('firefly', x, y, rand(0.8, 4), { vx: rand(-1, 1), vy: rand(-1, 1) });
  }
  // sun motes in daylight
  if (sky.sunElev > 0.05 && Math.random() < dt * 5) emit('mote', rand(x0, x1), rand(y0, y1), rand(1, 7), { vx: rand(-0.3, 0.3), vy: rand(-0.3, 0.3) });
  // sea spray along the foam line
  if (!FOREST && y1 > SHORE_Y - 3 && Math.random() < dt * 10) {
    const x = rand(x0, x1);
    for (let i = 0; i < 3; i++) emit('spray', x, SHORE_Y + rand(0, 2), 0.1, { vx: rand(-1, 1), vy: rand(-2.5, -0.5), vz: rand(3, 6) });
  }
  // palm leaves let go in gusts
  for (const p of palms) {
    if (p.x < x0 - 10 || p.x > x1 + 10 || p.y < y0 - 10 || p.y > y1 + 25) continue;
    if (Math.random() < dt * 0.05 * windAt(p.x, p.y, t)) emit('leaf', p.x + rand(-3, 3), p.y + rand(-2, 2), p.h - 1, { vx: WIND_DIR.x * 2, vy: WIND_DIR.y * 2 });
  }
}

export function updateParticles(dt, t) {
  for (let i = list.length - 1; i >= 0; i--) {
    const p = list[i], P = PRESETS[p.type];
    p.life -= dt;
    if (p.life <= 0 || p.x < -5 || p.x > WORLD.w + 5) { list.splice(i, 1); continue; }
    if (p.landed) continue;
    const w = P.windy ? windAt(p.x, p.y, t) * P.windy * 3 : 0;
    p.vx += (WIND_DIR.x * w - p.vx * P.drag) * dt;
    p.vy += (WIND_DIR.y * w - p.vy * P.drag) * dt;
    p.vz -= P.grav * dt;
    if (P.flutter) { p.vx += Math.sin(t * 3 + p.seed) * dt * 4; p.vz -= p.vz * dt * 2; }
    if (P.wander) { p.vx += Math.sin(t * 1.7 + p.seed) * dt * 3; p.vy += Math.cos(t * 1.3 + p.seed * 2) * dt * 3; p.vz = Math.sin(t * 2 + p.seed) * 0.5; }
    p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt;
    if (p.z <= 0) {
      p.z = 0;
      if (P.settle) { p.landed = true; p.life = Math.min(p.life, p.type === 'leaf' ? 6 : 0.6); } else p.life = 0;
    }
  }
}

// Ground-lying particles go under everything; flying ones on top.
export function drawParticles(ctx, lctx, grounded) {
  for (const p of list) {
    const onGround = p.landed || p.z < 0.15;
    if (onGround !== grounded) continue;
    const P = PRESETS[p.type];
    const x = Math.round(p.x * PPF), y = Math.round((p.y - p.z * HZ) * PPF);
    let a = Math.min(1, p.life / Math.min(0.4, p.max * 0.5)) * (P.alpha ?? 1);
    if (P.twinkle) a *= 0.4 + 0.6 * Math.abs(Math.sin(p.life * 5 + p.seed));
    if (p.type === 'firefly') a *= 0.5 + 0.5 * Math.sin(p.life * 3 + p.seed);
    ctx.globalAlpha = Math.max(0, a);
    ctx.fillStyle = p.color;
    if (p.type === 'leaf') {
      const s = Math.sin(p.life * 4 + p.seed) > 0 ? 1 : 0;
      ctx.fillRect(x, y, 2 - s, 1 + s);
    } else ctx.fillRect(x, y, p.size, p.size);
    if (P.light && lctx) glow(lctx, x, y, p.type === 'firefly' ? 7 : 5, P.light, a * 0.55);
  }
  ctx.globalAlpha = 1;
}
