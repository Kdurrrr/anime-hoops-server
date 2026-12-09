// The valley below the cliff, seen from the ridge: forested hills (hill-shaded from a height field, lit
// from the upper left like everything else), a river winding through them, a lake, meadows, and the
// haze that makes it far away. It sits hundreds of feet down, so it scrolls slower than the ground
// (parallax) - that, the mist banks drifting through it at their own depths, clouds passing *below*
// you with their shadows sliding over the hills, and birds circling down there, is what sells the
// height. The ground canvas is transparent over the drop; this is drawn first, behind it.
import { PPF, WORLD } from '../../config.js';
import { sky } from '../../sky.js';
import { WIND } from '../../wind.js';
import { vnoise, fbm, hash, rng } from './layout.js';

const mk = (w, h) => { const c = document.createElement('canvas'); c.width = Math.ceil(w); c.height = Math.ceil(h); return c; };
export const DEPTH = { floor: 0.42, mist: 0.5, ridge: 0.42, cloud: 0.62, birds: 0.7 };
const MAXW = 720, MAXH = 405;
const SC = 2;                                         // the valley is painted at half resolution: far = softer

// valley coordinates are vista pixels at full res; (0,0) lines up with the world's origin when the camera
// is at (0,0). The drop starts at x ~1540 px (east rim) / y ~1100 px (south rim) in world pixels; scaled
// by the depth those land at about 650 / 460 in valley pixels - the river and lake sit just past that.
const VW = Math.ceil(WORLD.w * PPF * DEPTH.floor + MAXW + 40), VH = Math.ceil(WORLD.h * PPF * DEPTH.floor + MAXH + 40);
const RIVER = (v) => 690 + Math.sin(v / 120) * 70 + Math.sin(v / 47 + 1) * 18;          // river centre x at valley y=v
const LAKE = { x: 980, y: 560, rx: 150, ry: 70 };

let floorCv = null, waterMask = null, mistCv = null;
const hex = (h) => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];
const mix = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];

function height(u, v) {
  // ridges running roughly north-south, cut by the river valley, rising away from it
  const base = fbm(u / 260, v / 200, 201) * 1.0 + fbm(u / 90, v / 80, 202) * 0.35 + fbm(u / 30, v / 30, 203) * 0.08;
  const rd = Math.abs(u - RIVER(v)) / 220;
  const lake = Math.hypot((u - LAKE.x) / LAKE.rx, (v - LAKE.y) / LAKE.ry);
  return base * Math.min(1, 0.25 + rd) - Math.max(0, 1.2 - lake) * 0.25 + Math.min(0.6, rd * 0.35);
}

function paintFloor() {
  const W = Math.ceil(VW / SC), H = Math.ceil(VH / SC), cv = mk(W, H), g = cv.getContext('2d'), img = g.createImageData(W, H), d = img.data;
  const wm = new Uint8Array(W * H);
  const forest = ['#1f3f26', '#28502c', '#325f34', '#3d6e3c', '#25482c', '#47783f'].map(hex), meadow = hex('#7aa252'), rockC = hex('#9a9c9c');
  const haze = hex('#a6bccd'), water = hex('#3f7499'), waterL = hex('#7aa8c8'), sand = hex('#b9b08a');
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const u = x * SC, v = y * SC, h = height(u, v);
    // hill shade: light from the upper left
    const dx = height(u + SC, v) - height(u - SC, v), dy = height(u, v + SC) - height(u, v - SC);
    const shade = Math.max(-1, Math.min(1, (-dx * 0.7 - dy * 0.7) * 34));
    const rx = Math.abs(u - RIVER(v)), rw = 7 + vnoise(v / 40, 1, 204) * 6 + Math.max(0, (v - 300) / 60);
    const lake = Math.hypot((u - LAKE.x) / LAKE.rx, (v - LAKE.y) / LAKE.ry) + (vnoise(u / 40, v / 40, 205) - 0.5) * 0.25;
    let c, isWater = false;
    if (rx < rw || lake < 1) {
      // water: the far shore's forest reflected near the bank, sky in the open middle, ripples
      const e = Math.min(rx / rw, lake);
      c = e > 0.82 ? mix(water, forest[1], 0.55) : mix(water, waterL, Math.max(0, 0.55 - e * 0.5));
      if (hash(x, y >> 1, 209) > 0.93) c = mix(c, waterL, 0.6);
      isWater = true;
    }
    else if (rx < rw + 3 || (lake < 1.06)) c = sand;
    else {
      // canopy seen from far above: tiny tree crowns, each a lit and a dark pixel
      const cell = hash(x >> 1, y >> 1, 206), open = fbm(u / 70, v / 70, 207);
      c = forest[Math.floor(cell * forest.length)];
      if ((x + (y >> 1)) % 2 === 0 && cell > 0.5) c = mix(c, hex('#5d8f4a'), 0.5);
      if (open > 0.66 && h < 0.7) c = mix(meadow, c, (0.72 - open) * 6);
      if (h > 0.78 && fbm(u / 20, v / 20, 208) > 0.55) c = mix(c, rockC, 0.6);      // bare rock on the high ridges
      c = c.map((k) => k * (1 + shade * 0.5));
    }
    // distance haze: everything is far, the low ground is furthest (and mistiest)
    c = mix(c, haze, 0.2 + Math.max(0, 0.45 - h) * 0.3);
    const o = (y * W + x) * 4; d[o] = c[0]; d[o + 1] = c[1]; d[o + 2] = c[2]; d[o + 3] = 255;
    if (isWater) wm[y * W + x] = 1;
  }
  g.putImageData(img, 0, 0);
  return { cv, wm, W, H };
}

function paintMist() {
  // a tileable-ish band texture: soft strands, mostly transparent; dithered alpha (no blur)
  const W = 512, H = 320, cv = mk(W, H), g = cv.getContext('2d'), img = g.createImageData(W, H), d = img.data;
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const n = fbm(x / 70 + Math.sin(y / 40) * 0.4, y / 22, 211) * 0.75 + fbm(x / 20, y / 12, 212) * 0.25;
    const a = Math.max(0, (n - 0.56) * 3.6);
    const lvl = Math.floor(a * 4 + ((x + y * 2) % 4) / 4);                         // 4 dithered levels
    if (lvl <= 0) continue;
    const o = (y * W + x) * 4; d[o] = 228; d[o + 1] = 236; d[o + 2] = 244; d[o + 3] = Math.min(4, lvl) * 46;
  }
  g.putImageData(img, 0, 0);
  return cv;
}

// clouds below the ridge: chunky pixel puffs with a lit top and a shaded belly
function cloudSprite(R) {
  const W = 90 + R() * 70, H = 40 + R() * 16, cv = mk(W, H), g = cv.getContext('2d');
  const blobs = Array.from({ length: 6 + Math.floor(R() * 4) }, () => ({ x: W * (0.15 + R() * 0.7), y: H * (0.45 + R() * 0.3), r: 9 + R() * 14 }));
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    let inside = false, top = 1;
    for (const b of blobs) { const d = Math.hypot(x - b.x, (y - b.y) * 1.3) / b.r; if (d < 1) { inside = true; top = Math.min(top, (y - (b.y - b.r / 1.3)) / (2 * b.r / 1.3)); } }
    if (!inside || y > H * 0.82) continue;
    g.fillStyle = top < 0.25 ? '#ffffff' : top < 0.55 ? '#eef3f8' : y > H * 0.7 ? '#b9c6d6' : '#d7e0ea';
    g.fillRect(x, y, 1, 1);
  }
  return cv;
}
const clouds = [];
const birds = [];
{
  const R = rng(515);
  for (let i = 0; i < 5; i++) clouds.push({ x: R() * VW, y: 260 + R() * (VH - 300), spr: null, R: rng(600 + i), v: 2 + R() * 3 });
  for (let i = 0; i < 4; i++) birds.push({ cx: 700 + R() * 600, cy: 450 + R() * 400, r: 40 + R() * 90, ph: R() * 6.3, w: (R() < 0.5 ? -1 : 1) * (0.08 + R() * 0.12), size: R() < 0.3 ? 2 : 1 });
}

export function initVista() {
  if (floorCv) return;
  const f = paintFloor();
  floorCv = f.cv; waterMask = f;
  mistCv = paintMist();
  for (const c of clouds) {
    c.spr = cloudSprite(c.R);
    c.sh = mk(c.spr.width, c.spr.height); const g = c.sh.getContext('2d');
    g.drawImage(c.spr, 0, 0); g.globalCompositeOperation = 'source-in'; g.fillStyle = '#0a1420'; g.fillRect(0, 0, c.sh.width, c.sh.height);
  }
}

// mist: thick on early mornings and after rain, a thin band otherwise
function mistAmount(wet) {
  const h = sky.hour;
  const morning = h > 4.5 && h < 10 ? Math.sin(((h - 4.5) / 5.5) * Math.PI) : 0;
  const evening = h > 18.5 && h < 23 ? Math.sin(((h - 18.5) / 4.5) * Math.PI) * 0.45 : 0;
  return Math.min(1, 0.1 + morning * 0.85 + evening + wet * 0.4);
}

export function drawVista(ctx, cam, W, H, t, env = {}) {
  initVista();
  // the valley floor
  const fx = -cam.x * DEPTH.floor, fy = -cam.y * DEPTH.floor;
  ctx.imageSmoothingEnabled = false;
  ctx.drawImage(floorCv, Math.round(fx), Math.round(fy), floorCv.width * SC, floorCv.height * SC);
  // water: a slow shimmer (sun glints along the low-sun path; the sky's colour at dusk)
  const glint = (sky.golden > 0.1 || sky.night > 0.5) ? 1 : 0.4;
  for (let i = 0; i < 60; i++) {
    const u = Math.floor(hash(i, Math.floor(t * 2 + i * 0.37), 220) * waterMask.W), v = Math.floor(hash(i, Math.floor(t * 2 + i * 0.37), 221) * waterMask.H);
    if (!waterMask.wm[v * waterMask.W + u]) continue;
    ctx.fillStyle = sky.night > 0.5 ? 'rgba(200,215,255,0.8)' : sky.golden > 0.3 ? 'rgba(255,214,150,0.9)' : 'rgba(230,245,255,0.8)';
    ctx.fillRect(Math.round(fx + u * SC), Math.round(fy + v * SC), 2 * glint, 1);
  }
  // cloud shadows on the hills, then mist, then the clouds themselves (higher = more parallax)
  const drift = t * (1.5 + WIND.mul);
  const cx = -cam.x * DEPTH.cloud, cy = -cam.y * DEPTH.cloud;
  for (const c of clouds) {
    const x = ((c.x + drift * c.v) % (VW + 300)) - 150;
    ctx.globalAlpha = 0.16;
    ctx.drawImage(c.sh, Math.round(fx + (x + 60) * DEPTH.floor / DEPTH.cloud * 0.9), Math.round(fy + (c.y + 70) * DEPTH.floor / DEPTH.cloud * 0.9));
    ctx.globalAlpha = 1;
  }
  const m = mistAmount(env.wet || 0);
  const mx = -cam.x * DEPTH.mist, my = -cam.y * DEPTH.mist;
  for (const [k, sp, oy, a] of [[1, 6, 380, 0.9], [1.3, 11, 620, 0.7], [0.8, 4, 820, 0.8]]) {
    ctx.globalAlpha = Math.min(1, m * a);
    const ox = ((t * sp) % 512 + 512) % 512;
    for (let x = -512; x < W + 1024; x += 512) ctx.drawImage(mistCv, Math.round(mx * k + x - ox), Math.round(my * k + oy - 160));
  }
  ctx.globalAlpha = 1;
  for (const c of clouds) {
    const x = ((c.x + drift * c.v) % (VW + 300)) - 150;
    ctx.globalAlpha = 0.92; ctx.drawImage(c.spr, Math.round(cx + x), Math.round(cy + c.y)); ctx.globalAlpha = 1;
  }
  // birds wheeling below the ridge (not at night)
  if (sky.night < 0.6) {
    const bx = -cam.x * DEPTH.birds, by = -cam.y * DEPTH.birds;
    for (const b of birds) {
      const a = b.ph + t * b.w, x = bx + b.cx + Math.cos(a) * b.r, y = by + b.cy + Math.sin(a) * b.r * 0.6, flap = Math.sin(t * 7 + b.ph) > 0;
      ctx.fillStyle = '#2a2a34';
      ctx.fillRect(Math.round(x), Math.round(y), 1, 1);
      ctx.fillRect(Math.round(x - 1 - b.size), Math.round(y + (flap ? -1 : 0)), b.size, 1); ctx.fillRect(Math.round(x + 1), Math.round(y + (flap ? -1 : 0)), b.size, 1);
    }
  }
  void hash; void vnoise;
}

// at night: the moon's path on the lake and the river, faint stars reflected in still water
export function vistaLights(lctx, cam, t) {
  if (!floorCv) return;
  const fx = cam.x - cam.x * DEPTH.floor, fy = cam.y - cam.y * DEPTH.floor;   // (lctx is in camera space)
  if (sky.night > 0.6) {
    for (let i = 0; i < 40; i++) {
      const u = Math.floor(hash(i, 3, 230) * waterMask.W), v = Math.floor(hash(i, 4, 231) * waterMask.H);
      if (!waterMask.wm[v * waterMask.W + u]) continue;
      const tw = 0.3 + 0.3 * Math.sin(t * 2 + i);
      lctx.fillStyle = `rgba(180,200,255,${tw})`; lctx.fillRect(Math.round(fx + u * SC), Math.round(fy + v * SC), 1, 1);
    }
  }
}
