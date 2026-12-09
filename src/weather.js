// Weather: clear / cloudy / windy / tropical shower, drifting from one to the next. It dims
// and cools the sun, thickens cloud shadows, strengthens the wind field, and showers bring
// rain streaks, splashes, a wet sheen with puddles that reflect the sky, and send people
// running for cover.
import { PPF, WORLD, SUN } from './config.js';
import { WIND } from './wind.js';
import { rect, ellipse } from './pixel.js';
import { sky } from './sky.js';

const KINDS = {
  clear: { cover: 0.08, rain: 0, wind: 1 },
  cloudy: { cover: 0.7, rain: 0, wind: 1.15 },
  windy: { cover: 0.3, rain: 0, wind: 2.1 },
  shower: { cover: 0.95, rain: 1, wind: 1.7 },
};
export const weather = { kind: 'clear', cover: 0.08, rain: 0, wet: 0, timer: 90 };

export function setWeather(kind) { weather.kind = kind; weather.timer = kind === 'shower' ? 40 + Math.random() * 40 : 70 + Math.random() * 120; }
export function cycleWeather() { const k = Object.keys(KINDS); setWeather(k[(k.indexOf(weather.kind) + 1) % k.length]); }

export function updateWeather(dt) {
  weather.timer -= dt;
  if (weather.timer < 0) {
    const r = Math.random();
    setWeather(weather.kind === 'shower' ? 'cloudy' : r < 0.45 ? 'clear' : r < 0.7 ? 'cloudy' : r < 0.85 ? 'windy' : 'shower');
  }
  const k = KINDS[weather.kind];
  weather.cover += (k.cover - weather.cover) * Math.min(1, dt * 0.15);
  weather.rain += (k.rain - weather.rain) * Math.min(1, dt * 0.25);
  WIND.mul += (k.wind - WIND.mul) * Math.min(1, dt * 0.2);
  weather.wet = Math.max(0, Math.min(1, weather.wet + (weather.rain > 0.3 ? dt * 0.06 : -dt * 0.012)));
  // overcast: less direct sun, softer shadows, cooler and darker ambient
  const c = weather.cover;
  sky.direct = sky.direct.map((v) => v * (1 - c * 0.75));
  sky.shadowDepth *= 1 - c * 0.7;
  sky.ambient = sky.ambient.map((v, i) => v * (1 - c * 0.18) + [0, 0.01, 0.04][i] * c);
  if (weather.rain > 0.3) sky.lamps = Math.max(sky.lamps, Math.min(1, (weather.rain - 0.3) * 1.2) * 0.8);
}
export const isRaining = () => weather.rain > 0.35;

// ---- drawing
const PUDDLES = [[30, 86, 3.5], [42, 66, 2.5], [95, 124, 4], [140, 124, 3], [186, 64, 3], [60, 130, 3.5], [120, 128, 4], [175, 131, 3], [70, 44, 3], [150, 42.5, 3.5]];
export function drawWetGround(ctx, view) {
  if (weather.wet < 0.02) return;
  ctx.fillStyle = `rgba(30,40,80,${weather.wet * 0.16})`;
  ctx.fillRect(view.x0 * PPF, view.y0 * PPF, (view.x1 - view.x0) * PPF, (view.y1 - view.y0) * PPF);
  for (const [x, y, r] of PUDDLES) {
    if (x < view.x0 - 5 || x > view.x1 + 5 || y < view.y0 - 5 || y > view.y1 + 5) continue;
    const k = Math.min(1, weather.wet * 1.5);
    ellipse(ctx, x * PPF, y * PPF, r * PPF * k, r * 0.5 * PPF * k, 0.1, `rgba(150,175,215,${0.55 * k})`);
    ellipse(ctx, x * PPF - 2, y * PPF - 1, r * PPF * k * 0.5, r * 0.18 * PPF * k, 0.1, `rgba(230,240,255,${0.35 * k})`);
  }
}

const drops = Array.from({ length: 260 }, () => ({ x: Math.random(), y: Math.random(), s: 0.7 + Math.random() * 0.6 }));
const splashes = [];
export function drawRain(ctx, W, H, dt) {
  const n = Math.floor(drops.length * weather.rain);
  if (!n) return;
  const slant = WIND.mul * 2.2;
  ctx.fillStyle = 'rgba(205,225,255,0.55)';
  for (let i = 0; i < n; i++) {
    const d = drops[i];
    d.y += dt * 2.6 * d.s; d.x += dt * 0.12 * WIND.mul;
    if (d.y > 1) { d.y -= 1; d.x = Math.random(); if (Math.random() < 0.5) splashes.push({ x: d.x * W, y: Math.random() * H, t: 0.18 }); }
    if (d.x > 1) d.x -= 1;
    const x = Math.round(d.x * W), y = Math.round(d.y * H);
    for (let k = 0; k < 5; k++) ctx.fillRect(x + Math.round(slant * k * 0.4), y + k * 2, 1, 2);
  }
  ctx.fillStyle = 'rgba(220,235,255,0.6)';
  for (let i = splashes.length - 1; i >= 0; i--) {
    const s = splashes[i]; s.t -= dt;
    if (s.t <= 0) { splashes.splice(i, 1); continue; }
    const r = Math.round((0.18 - s.t) * 18);
    ctx.fillRect(s.x - r, s.y, 1, 1); ctx.fillRect(s.x + r, s.y, 1, 1); ctx.fillRect(s.x, s.y - 1, 1, 1);
  }
}

// Cloud shadows count as sun occlusion (they go into the shadow buffer).
export function cloudShadows(sctx, t) {
  const n = 2 + Math.round(weather.cover * 6);
  sctx.globalAlpha = 0.25 + weather.cover * 0.3;
  sctx.fillStyle = '#000';
  for (let i = 0; i < n; i++) {
    const x = ((i * 41 + t * 1.6 * (0.6 + WIND.mul * 0.4)) % (WORLD.w + 80)) - 40, y = 30 + ((i * 53) % 140);
    for (const [ox, oy, k] of [[0, 0, 1], [10, 1.5, 0.6], [-9, 1, 0.55], [4, -3, 0.5]]) {
      sctx.beginPath(); sctx.ellipse(Math.round((x + ox) * PPF), Math.round((y + oy) * PPF), 15 * k * PPF, 7 * k * PPF, 0.12, 0, Math.PI * 2); sctx.fill();
    }
  }
  sctx.globalAlpha = 1;
  void SUN; void rect;
}
