// Layered pixel water: depth bands with dithered edges, sky-tinted colour, caustics in the
// shallows, rolling wave crests, a breaking foam line with swash, and glints that follow
// the sun (or moon). Drawn per screen column inside the camera view only.
import { PPF, WORLD, SHORE_Y } from './config.js';
import { sky } from './sky.js';
import { glow } from './lighting.js';

const F = (v) => v * PPF;
const mix = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);
const css = (c) => `rgb(${c[0] | 0},${c[1] | 0},${c[2] | 0})`;

const DAY = { swash: [200, 244, 236], lagoon: [124, 222, 210], shallow: [72, 196, 204], mid: [44, 150, 196], deep: [30, 106, 168], crest: [190, 236, 240], glint: [255, 255, 240] };
const DUSK = { swash: [240, 214, 200], lagoon: [150, 170, 190], shallow: [110, 130, 180], mid: [84, 96, 160], deep: [60, 64, 130], crest: [250, 190, 160], glint: [255, 196, 120] };
const NIGHT = { swash: [120, 150, 170], lagoon: [40, 96, 120], shallow: [30, 74, 108], mid: [20, 52, 90], deep: [12, 34, 70], crest: [80, 120, 160], glint: [200, 220, 255] };

function palette() {
  const out = {};
  for (const k of Object.keys(DAY)) {
    let c = mix(DAY[k], DUSK[k], sky.golden * 0.85);
    c = mix(c, NIGHT[k], sky.night);
    out[k] = c;
  }
  out.caustic = mix(out.lagoon, [255, 255, 250], 0.45);
  return out;
}

function hash(x, y, s) {
  let h = (x * 374761393 + y * 668265263 + s * 2147483647) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

export function shoreAt(xf, t) {
  const swash = Math.sin(t * 0.55) * 1.6;
  return SHORE_Y + swash + Math.sin(xf * 0.13 + t * 0.7) * 0.7 + Math.sin(xf * 0.041 - t * 0.3) * 1.1;
}

export function drawWater(ctx, lctx, t, cam, viewW, viewH) {
  const top = F(SHORE_Y - 4);
  if (cam.y + viewH < top) return;
  const pal = palette(), C = {};
  for (const k of Object.keys(pal)) C[k] = css(pal[k]);
  const x0 = Math.max(0, Math.floor(cam.x)), x1 = Math.min(F(WORLD.w), Math.ceil(cam.x + viewW));
  const yMax = Math.min(F(WORLD.h), cam.y + viewH);
  const bands = [['lagoon', F(2)], ['shallow', F(3.5)], ['mid', F(5)], ['deep', 9999]];
  const tick = Math.floor(t * 5);

  for (let x = x0; x < x1; x++) {
    const xf = x / PPF;
    const sy0 = Math.round(F(shoreAt(xf, t)));
    ctx.fillStyle = 'rgba(90,70,40,0.16)'; ctx.fillRect(x, sy0 - 5, 1, 5);            // damp sand
    ctx.fillStyle = C.swash; ctx.fillRect(x, sy0, 1, 3);
    let y = sy0 + 3;
    for (let b = 0; b < bands.length && y < yMax; b++) {
      const [name, h] = bands[b];
      const end = Math.min(yMax, y + h);
      ctx.fillStyle = C[name]; ctx.fillRect(x, y, 1, end - y);
      // dithered seam into the next band
      if (b < bands.length - 1 && end < yMax && (x + end) % 2 === 0) { ctx.fillStyle = C[bands[b + 1][0]]; ctx.fillRect(x, end - 1, 1, 1); }
      y = end;
    }
    // caustic web in the shallows
    const cEnd = Math.min(yMax, sy0 + 3 + F(5.5));
    ctx.fillStyle = C.caustic;
    for (let yy = sy0 + 4; yy < cEnd; yy++) {
      const yf = yy / PPF;
      const v = Math.sin(xf * 2.6 + t * 1.3 + Math.sin(yf * 2.2 + t)) + Math.sin(yf * 3.1 - t * 1.1 + Math.sin(xf * 1.7 - t * 0.7));
      if (v > 1.5) ctx.fillRect(x, yy, 1, 1);
    }
    // rolling crests heading for the beach
    ctx.fillStyle = C.crest;
    for (let yy = sy0 + F(4); yy < yMax; yy++) {
      const d = (yy - sy0) / PPF + t * 0.9 + Math.sin(xf * 0.07 + t * 0.2) * 1.4;
      if (d % 5.5 < 0.14 && Math.sin(xf * 0.8 + yy * 0.1 + t) > -0.35) ctx.fillRect(x, yy, 1, 1);
    }
    // breaking foam: broken white lace with bubbles trailing
    if (Math.sin(xf * 1.7 + t * 2.1) + Math.sin(xf * 0.6 - t) > -0.7) { ctx.fillStyle = '#ffffff'; ctx.fillRect(x, sy0, 1, 1); }
    if (hash(x, 1, tick) < 0.18) { ctx.fillStyle = '#ffffff'; ctx.fillRect(x, sy0 + 2 + Math.floor(hash(x, 2, tick) * 4), 1, 1); }
  }
  // glints: sparkle more toward the sun/moon side and at low angles
  const n = 26 + Math.round(sky.golden * 30);
  ctx.fillStyle = C.glint;
  for (let i = 0; i < n; i++) {
    const gx = x0 + hash(i, 3, tick) * (x1 - x0);
    const gy = F(SHORE_Y + 5) + hash(i, 4, tick) * (F(WORLD.h) - F(SHORE_Y + 5));
    if (gy > yMax) continue;
    const w = hash(i, 5, tick) < 0.3 ? 3 : 2;
    ctx.fillRect(Math.round(gx), Math.round(gy), w, 1);
    if (sky.night > 0.5 || sky.golden > 0.4) glow(lctx, gx, gy, 5, sky.night > 0.5 ? [150, 180, 255] : [255, 180, 110], 0.25);
  }
}
