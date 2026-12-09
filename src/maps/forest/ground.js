// Paints the forgotten court's ground once, per pixel: the forest floor (loam, leaf litter, moss), the
// clearing's grass, the packed-dirt trail with its pebbles, bedrock at the rim, the old stone court
// (irregular slabs, fractured, mossed over, grass in every seam, faded paint, missing slabs gone to
// dirt), and the cliff face dropping away below the rim. Over the drop the canvas is transparent so
// the valley (vista.js) shows through. The pure part (paintPixels) runs in Node for timing / checks.
import { PPF, WORLD, COURT, HOOPS } from '../../config.js';
import {
  FM, hash, vnoise, fbm, rng, materialFn, rimSdf, trailDist, reclaim, TREES, STEPS, BOULDERS, LOGS, WALL, RUBBLE, TRAILS, segDist, inClearing,
} from './layout.js';

const hex = (h) => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];
const mix = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
const mul = (a, k) => [a[0] * k, a[1] * k, a[2] * k];

export const PALETTE = {
  loam: ['#3d3123', '#463826', '#4f3f2b', '#3a2e21'].map(hex),
  leaf: ['#7d6440', '#8a7048', '#6b5636', '#94784c', '#5f6a34', '#706a3a', '#9a7a44', '#7a5034', '#a08a52'].map(hex),
  under: ['#33582a', '#3d672f', '#2b4d25', '#47733a', '#3a5f2b', '#527f3c'].map(hex), underL: hex('#6d9a48'),
  moss: ['#3f6a2c', '#4b7a32', '#5a8c38', '#6c9e40', '#36602a'].map(hex),
  grass: ['#4f8a36', '#589440', '#62a043', '#6dab49', '#47802f'].map(hex),
  grassD: hex('#3a6b2a'), grassL: hex('#86bc58'),
  dirt: ['#8b6a47', '#977452', '#80603f', '#a07c55'].map(hex), dirtD: hex('#6b5034'), dirtL: hex('#b39169'),
  peb: ['#bdb3a2', '#9d958a', '#d2c8b6', '#7d766c'].map(hex),
  slab: ['#a39f93', '#aba699', '#979387', '#b3ae9f', '#8f8c82', '#a8a296'].map(hex),
  slabWarm: hex('#b5a58a'), slabCool: hex('#8f959a'),
  seam: hex('#4c4a42'), seamMoss: hex('#3e6328'),
  lichen: ['#b9b970', '#9fae5c', '#c7a25a', '#d5d0a8'].map(hex),
  paint: hex('#e8e2cf'),
  rock: ['#7f8188', '#878990', '#74767e', '#8e9096', '#6c6e75'].map(hex), rockD: hex('#4d4f57'), rockL: hex('#a8aab0'),
  face: ['#6f6b6a', '#787472', '#65615f', '#817c78', '#5c5856'].map(hex), faceD: hex('#3c3a3c'),
  flower: ['#fff6e6', '#b9a3f0', '#8f7be0', '#ffd65a', '#f7b6d2'].map(hex),
};
const P = PALETTE;

// ---------------------------------------------------------------- the slab pattern
// Rows of slabs 3-4.6 ft deep, each row cut into slabs 2.4-5.2 ft long; seams wander a little (old
// stone settling). Built once over the court's footprint.
const SL = (() => {
  const R = rng(77), y0 = COURT.y - 8, y1 = COURT.y + COURT.h + 8, x0 = COURT.x - 8, x1 = COURT.x + COURT.w + 8;
  const rows = []; let y = y0;
  while (y < y1) { const h = 3.2 + R() * 2.2; const cols = []; let x = x0 - R() * 3; while (x < x1) { const w = 2.6 + R() * 3.6; cols.push(x); x += w; } cols.push(x); rows.push({ y, h, cols }); y += h; }
  return { rows, y0, y1, x0, x1 };
})();
// which slab a point (ft) is in, and how far (ft) it is from the nearest seam
function slabAt(fx, fy) {
  const jy = fy + (vnoise(fx / 1.7, fy / 9, 83) - 0.5) * 0.8;
  let ri = 0; while (ri < SL.rows.length - 1 && SL.rows[ri + 1].y <= jy) ri++;
  const row = SL.rows[ri];
  const jx = fx + (vnoise(fx / 9, fy / 1.6, 84 + ri) - 0.5) * 0.8;
  let ci = 0; while (ci < row.cols.length - 2 && row.cols[ci + 1] <= jx) ci++;
  const top = jy - row.y, bot = row.y + row.h - jy, left = jx - row.cols[ci], right = row.cols[ci + 1] - jx;
  return { id: ri * 64 + ci, ri, ci, top, bot, left, right, seam: Math.min(top, bot, left, right), u: left / (row.cols[ci + 1] - row.cols[ci]), v: top / row.h };
}

// ---------------------------------------------------------------- court paint (faded): geometry in ft
function onLine(fx, fy) {
  const tol = 0.5 / PPF, { x, y, w, h } = COURT, my = y + h / 2;
  const near = (a, b) => Math.abs(a - b) < tol;
  if (fx >= x - tol && fx <= x + w + tol && (near(fy, y) || near(fy, y + h))) return true;
  if (fy >= y && fy <= y + h && (near(fx, x) || near(fx, x + w) || near(fx, x + w / 2))) return true;
  const dc = Math.hypot(fx - (x + w / 2), fy - my);
  if (near(dc, 6) || near(dc, 2)) return true;
  for (const hp of HOOPS) {
    const d = hp.dir, base = d > 0 ? x : x + w, keyFar = base + d * 19;
    const kx0 = Math.min(base, keyFar), kx1 = Math.max(base, keyFar);
    if (fx >= kx0 && fx <= kx1 && (near(fy, my - 8) || near(fy, my + 8))) return true;
    if (fy >= my - 8 && fy <= my + 8 && near(fx, keyFar)) return true;
    const dk = Math.hypot(fx - keyFar, fy - my);
    if (near(dk, 6) && ((fx - keyFar) * d > 0 || Math.floor(Math.atan2(fy - my, fx - keyFar) * 6 / 0.7) % 2 === 0)) return true;
    const cornerDy = 22, R3 = 23.75, cornerEnd = hp.x + d * Math.sqrt(R3 * R3 - cornerDy * cornerDy);
    for (const sy of [my - cornerDy, my + cornerDy]) if (near(fy, sy) && fx >= Math.min(base, cornerEnd) && fx <= Math.max(base, cornerEnd)) return true;
    const dh = Math.hypot(fx - hp.x, fy - my);
    if (near(dh, R3) && Math.abs(fy - my) <= cornerDy && (fx - hp.x) * d > 0) return true;
    if (near(dh, 4) && (fx - hp.x) * d > 0) return true;
  }
  return false;
}

// ---------------------------------------------------------------- per-pixel paint
function treeShade(fx, fy) {
  // (ambient occlusion under the canopies, baked: the floor is darker where it never dries)
  let s = 0;
  for (const t of TREES) { const d = Math.hypot(fx - t.x, (fy - t.y) * 1.15); if (d < t.r * 1.2) s += (1 - d / (t.r * 1.2)) * (t.type === 'young' ? 0.25 : 0.6); }
  return Math.min(1, s);
}

function floorColor(px, py, fx, fy, litter) {
  // the floor is mostly low green growth (moss, clover, seedlings) with drifts of last year's leaves
  // and bare loam where the canopy is thickest; leaves and plants both in small staggered cells
  const row = Math.floor(py / 2), off = (row * 7) % 3, cx = Math.floor((px + off) / 3);
  const hc = hash(cx, row, 5), h = hash(px, py, 6);
  const drift = fbm(fx / 9, fy / 9, 94) + (litter ? 0.16 : 0);
  let c;
  if (drift > 0.56) {
    // a leaf drift: leaf cells over loam
    if (hc < 0.4 + (drift - 0.56) * 2) {
      c = P.leaf[Math.floor(hash(cx, row, 7) * P.leaf.length)];
      if ((px + off) % 3 === 2 || (py % 2 === 1 && h < 0.4)) c = mul(c, 0.8);
    } else c = P.loam[Math.floor(h * 4)];
  } else {
    // undergrowth: green cells, darker between, a few bright new leaves
    c = P.under[Math.floor(hash(cx, row, 8) * P.under.length)];
    if ((px + off) % 3 === 2 || (py % 2 === 1 && h < 0.35)) c = mul(c, 0.78);
    if (h > 0.96) c = P.underL;
    if (hc > 0.93) c = P.loam[Math.floor(h * 4)];
    if (drift > 0.5 && hc < (drift - 0.5) * 6) c = P.leaf[Math.floor(hash(cx, row, 7) * P.leaf.length)];
  }
  if (fbm(fx / 6, fy / 6, 91) > 0.66) { const m = P.moss[Math.floor(hash(px >> 1, py >> 1, 9) * P.moss.length)]; if (h < 0.85) c = m; }
  if (h > 0.996) c = P.flower[Math.floor(h * 1000) % 5];
  if (hash(px >> 2, py, 12) > 0.997) c = [70, 52, 36];
  return c;
}

function grassColor(px, py, fx, fy) {
  // short grass: vertical 1x2-3 blades (seen from above at an angle), clumps, clover, wildflowers
  const blade = hash(px, Math.floor((py + (px * 7) % 3) / 3), 21);
  const clump = fbm(fx / 5, fy / 5, 23);
  let c = P.grass[Math.floor(blade * 5)];
  if (clump < 0.36 && blade < 0.6) c = P.grassD;
  else if (clump > 0.66 && blade > 0.55) c = P.grassL;
  if ((py + (px * 7) % 3) % 3 === 0 && blade < 0.5) c = mul(c, 0.86);
  const h = hash(px, py, 24);
  if (h > 0.997) c = P.flower[Math.floor(hash(px, py, 25) * 5)];
  else if (h < 0.004) c = P.dirt[0];
  return c;
}

function trailColor(px, py, fx, fy, edge) {
  const h = hash(px, py, 31), n = fbm(fx / 3, fy / 3, 33);
  let c = P.dirt[Math.floor(h * 4)];
  if (n < 0.38) c = mix(c, P.dirtD, 0.5); else if (n > 0.7) c = mix(c, P.dirtL, 0.35);
  // pebbles: 1-2 px stones with a dark underside
  const pc = hash(px >> 1, py >> 1, 34);
  if (pc > 0.975) c = P.peb[Math.floor(hash(px >> 1, py >> 1, 35) * 4)];
  else if (hash(px >> 1, (py - 1) >> 1, 34) > 0.975 && py % 2 === 0) c = mul(c, 0.7);
  // the edge: grass and leaves creeping in
  if (edge > -0.9 && hash(px, py, 36) < (edge + 0.9) * 0.9) c = hash(px, py, 37) < 0.5 ? grassColor(px, py, fx, fy) : floorColor(px, py, fx, fy, true);
  return c;
}

function rockColor(px, py, fx, fy) {
  const h = hash(px, py, 41), n = fbm(fx / 4, fy / 4, 43);
  let c = P.rock[Math.floor(h * 5)];
  c = mul(c, 0.86 + n * 0.28);
  const crack = Math.abs(vnoise(fx / 2.4, fy / 2.4, 44) - 0.5) < 0.025;
  if (crack) c = P.rockD;
  else if (Math.abs(vnoise(fx / 2.4, (fy - 1 / PPF) / 2.4, 44) - 0.5) < 0.025) c = P.rockL;   // the lit lip of a crack
  const li = fbm(fx / 2, fy / 2, 45);
  if (li > 0.72 && h < 0.7) c = P.lichen[Math.floor(hash(px >> 1, py >> 1, 46) * 4)];
  if (hash(px, py, 47) > 0.992) c = P.moss[2];
  return c;
}

function slabColor(px, py, fx, fy) {
  const S = slabAt(fx, fy), id = S.id, hs = hash(id, 3, 51), h = hash(px, py, 52);
  const r = reclaim(fx, fy), fine = fbm(fx / 2.3, fy / 2.3, 53);
  // a slab that's gone: dirt and grass where it was
  const missing = hs < 0.035 + r * 0.06;
  if (missing) { const g = fbm(fx / 2, fy / 2, 54); return g > 0.45 ? grassColor(px, py, fx, fy) : trailColor(px, py, fx, fy, -2); }
  // moss and grass taking it back: past this the stone is simply under the turf (seams and all)
  const cover = r * 1.2 + (fine - 0.5) * 0.9 - 0.02;
  if (cover > 0.55) return grassColor(px, py, fx, fy);
  const seamPx = S.seam * PPF;
  if (seamPx < 1.05) {
    // seams: dark joints, grass and moss growing in them the more the forest has the court
    return hash(px, py, 55) < 0.35 + r * 0.9 ? (hash(px, py, 56) < 0.5 ? P.seamMoss : P.grass[Math.floor(h * 5)]) : P.seam;
  }
  // the stone: per-slab tone, a soft tilt (each slab settled its own way), speckle, weathering
  let c = P.slab[Math.floor(hash(id, 4, 57) * P.slab.length)];
  c = mix(c, hs < 0.5 ? P.slabWarm : P.slabCool, 0.25 * hash(id, 5, 58));
  const tilt = (hash(id, 6, 59) - 0.5) * 0.14;
  c = mul(c, 1 + tilt * (S.u - 0.5) * 2 + (vnoise(fx / 5, fy / 5, 60) - 0.5) * 0.12);
  if (h < 0.1) c = mul(c, 0.9); else if (h > 0.95) c = mul(c, 1.08);
  // relief: the top edge catches the light, the bottom edge is in its own shadow
  if (S.top * PPF < 2) c = mul(c, 1.12); else if (S.bot * PPF < 2) c = mul(c, 0.8);
  if (S.left * PPF < 1.6) c = mul(c, 1.06); else if (S.right * PPF < 1.6) c = mul(c, 0.86);
  // a fracture across the slab
  if (hs > 0.72) {
    const a = hash(id, 7, 61) * Math.PI, cx = 0.5 + (hash(id, 8, 62) - 0.5) * 0.4;
    const d = (S.u - cx) * Math.sin(a) - (S.v - 0.5) * Math.cos(a) + (vnoise(fx * 2, fy * 2, 63) - 0.5) * 0.12;
    if (Math.abs(d) < 0.03) return r > 0.25 && h < 0.6 ? P.seamMoss : P.seam;
    if (d > 0 && d < 0.07) c = mul(c, 0.88);
  }
  // paint: old, chalky, most of it worn off
  if (onLine(fx, fy) && fine > 0.22 && hash(px >> 1, py >> 1, 64) > 0.12) c = mix(c, P.paint, 0.62 + hash(px, py, 65) * 0.25);
  // lichen rosettes and weathering stains
  if (fbm(fx / 1.4, fy / 1.4, 66) > 0.79 && hash(px, py, 67) < 0.7) c = mix(c, P.lichen[Math.floor(hash(px >> 1, py >> 1, 67) * 4)], 0.45);
  if (fbm(fx / 7, fy / 3, 68) < 0.3) c = mul(c, 0.9);
  // moss on the stone (patch edges ragged at pixel scale)
  if (cover > 0.3 + (h - 0.5) * 0.12) return mix(P.moss[Math.floor(hash(px >> 1, py >> 1, 69) * P.moss.length)], c, cover > 0.4 ? 0 : 0.35);
  // seams breed moss a pixel or two out onto the stone
  if (seamPx < 2.2 && hash(px, py, 70) < r * 0.8) return P.moss[Math.floor(h * 4)];
  return c;
}

// The whole ground as RGBA (Node-safe). Returns { data, W, H }.
export function paintPixels() {
  const W = Math.ceil(WORLD.w * PPF), H = Math.ceil(WORLD.h * PPF);
  const data = new Uint8ClampedArray(W * H * 4);
  const mat = new Uint8Array(W * H);
  for (let py = 0; py < H; py++) {
    const fy = (py + 0.5) / PPF;
    for (let px = 0; px < W; px++) {
      const fx = (px + 0.5) / PPF, m = materialFn(fx, fy), i = py * W + px;
      mat[i] = m;
      if (m === FM.VOID) continue;
      let c;
      switch (m) {
        case FM.SLAB: c = slabColor(px, py, fx, fy); break;
        case FM.TRAIL: case FM.STEP: c = trailColor(px, py, fx, fy, trailDist(fx, fy)); break;
        case FM.ROCK: c = rockColor(px, py, fx, fy); break;
        case FM.MEADOW: c = grassColor(px, py, fx, fy); if (hash(px >> 3, py >> 3, 71) < 0.08) c = mix(c, floorColor(px, py, fx, fy, true), 0.6); break;
        case FM.LITTER: c = floorColor(px, py, fx, fy, true); break;
        default: c = floorColor(px, py, fx, fy, false);
      }
      // where the forest meets the clearing, the grass thins into litter
      if (m === FM.FLOOR || m === FM.LITTER) { if (inClearing(fx + (hash(px, py, 72) - 0.5) * 3, fy + (hash(px, py, 73) - 0.5) * 3)) c = grassColor(px, py, fx, fy); }
      // shade: damp, darker floor under the canopies; the rock rim bleaches pale in the sun
      const sh = m === FM.SLAB || m === FM.MEADOW ? treeShade(fx, fy) * 0.35 : treeShade(fx, fy);
      const n = (vnoise(fx / 40, fy / 40, 3) - 0.5) * 0.1;
      const k = (1 - sh * 0.22) * (1 + n);
      const o = i * 4;
      data[o] = c[0] * k; data[o + 1] = c[1] * k; data[o + 2] = c[2] * k; data[o + 3] = 255;
    }
  }
  paintCliff(data, mat, W, H);
  return { data, W, H, mat };
}

// ---------------------------------------------------------------- the cliff face
// Below every south-facing stretch of rim the rock face drops away (seen from the camera's oblique
// angle, a wall of stone under the edge); it ends in mist where it meets the valley (vista.js). East-
// facing rim gets only a dark lip: a wall facing sideways is edge-on in this view.
function paintCliff(data, mat, W, H) {
  for (let px = 0; px < W; px++) {
    let lastGround = -1e9;
    const fx = (px + 0.5) / PPF;
    const FH = Math.round((40 + fbm(fx / 14, 0.5, 81) * 26) * 0.42 * PPF);      // visible face height (px)
    for (let py = 0; py < H; py++) {
      const i = py * W + px;
      if (mat[i] !== FM.VOID) { lastGround = py; continue; }
      const d = py - lastGround, o = i * 4;
      // east-facing edge: a ground pixel just to the left (and no face from above)
      if (d > FH) {
        let left = 0; for (let k = 1; k <= 3; k++) if (px - k >= 0 && mat[i - k] !== FM.VOID) { left = k; break; }
        if (left) { const c = left === 1 ? P.rockD : mul(P.faceD, 0.8); data[o] = c[0]; data[o + 1] = c[1]; data[o + 2] = c[2]; data[o + 3] = left === 3 ? 140 : 255; }
        continue;
      }
      const fy = (lastGround + d) / PPF, depth = d / FH;                  // 0 at the lip .. 1 at the mist
      // strata: bands that follow the lip, warped; vertical fractures; ledges with plants
      const band = Math.floor((d + vnoise(fx / 3, d / 30, 85) * 6) / 7);
      let c = P.face[Math.floor(hash(band, Math.floor(px / 23), 86) * P.face.length)];
      const vf = vnoise(fx * 1.3, d / 22, 87);
      if (Math.abs(vf - 0.5) < 0.03) c = P.faceD; else if (Math.abs(vf - 0.47) < 0.012) c = mul(c, 1.2);
      if ((d + Math.round(vnoise(fx / 3, d / 30, 85) * 6)) % 7 === 0) c = mul(c, 0.72);         // band joints
      else if ((d + Math.round(vnoise(fx / 3, d / 30, 85) * 6)) % 7 === 1) c = mul(c, 1.1);       // the lit lip of each band
      const h = hash(px, py, 88);
      if (h > 0.9) c = mul(c, 0.88);
      // plants on the ledges, and hanging from the lip
      const ledge = fbm(fx / 5, d / 12, 89);
      if (ledge > 0.68 && (d % 7 < 3)) c = P.moss[Math.floor(h * 4)];
      if (d < 10 && hash(px, 0, 90) > 0.6 && d < 3 + hash(px, 1, 91) * 9) c = P.grass[Math.floor(h * 5)];
      const vine = hash(Math.floor(px / 2), 2, 92);
      if (vine > 0.93 && d < vine * 160 - 115 && (px + Math.floor(d / 3)) % 2 === 0) c = P.moss[(d >> 2) % 4];
      // the lip itself: bright rock edge, then the overhang's shadow just below
      if (d <= 1) c = P.rockL; else if (d <= 5) c = mul(c, 0.55 + d * 0.06);
      // depth darkening, then mist: dithered fade into the valley
      c = mul(c, 1 - depth * 0.45);
      c = mix(c, [176, 196, 214], Math.max(0, depth - 0.55) * 1.1);
      const fade = depth > 0.72 ? (depth - 0.72) / 0.28 : 0;
      if (fade > 0 && hash(px, py, 93) < fade) continue;                  // (transparent: the valley shows)
      data[o] = c[0]; data[o + 1] = c[1]; data[o + 2] = c[2]; data[o + 3] = 255;
      void fy;
    }
  }
}

// ---------------------------------------------------------------- the canvas (browser)
export function buildForestGround() {
  const { data, W, H } = paintPixels();
  const cv = document.createElement('canvas');
  cv.width = W; cv.height = H;
  const ctx = cv.getContext('2d');
  ctx.putImageData(new ImageData(data, W, H), 0, 0);
  paintDetails(ctx);
  return cv;
}

const F = (v) => Math.round(v * PPF);
const px1 = (ctx, x, y, c) => { ctx.fillStyle = c; ctx.fillRect(Math.round(x), Math.round(y), 1, 1); };
const box = (ctx, x, y, w, h, c) => { ctx.fillStyle = c; ctx.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h)); };

function paintDetails(ctx) {
  const R = rng(909);
  // stone steps: worn blocks set into the trail, lit top edge, dark riser below each
  for (const s of STEPS) {
    const [a, b] = s.pts, L = Math.hypot(b[0] - a[0], b[1] - a[1]), ux = (b[0] - a[0]) / L, uy = (b[1] - a[1]) / L;
    for (let k = 0; k < s.n; k++) {
      const t = (k + 0.5) / s.n, cx = a[0] + (b[0] - a[0]) * t, cy = a[1] + (b[1] - a[1]) * t;
      const w = 3.6 + R() * 0.8, d = 1.5;
      const x0 = F(cx - w / 2 + (R() - 0.5) * 0.4), y0 = F(cy - d / 2);
      const ww = F(w), dd = F(d);
      const base = ['#9a968c', '#a8a397', '#8e8a80'][Math.floor(R() * 3)];
      box(ctx, x0 - 1, y0 - 1, ww + 2, dd + 3, '#4a3e30');
      box(ctx, x0, y0, ww, dd, base);
      box(ctx, x0, y0, ww, 1, '#c8c3b5');
      box(ctx, x0, y0 + dd, ww, 2, '#5f5b53');
      for (let i = 0; i < 6; i++) px1(ctx, x0 + R() * ww, y0 + 1 + R() * (dd - 1), R() < 0.5 ? '#7c786f' : '#b5b0a3');
      if (R() < 0.6) for (let i = 0; i < 5; i++) px1(ctx, x0 + (R() < 0.5 ? R() * 3 : ww - R() * 3), y0 + R() * dd, ['#4b7a32', '#5a8c38'][i % 2]);
      void ux; void uy;
    }
  }
  // roots: the big trees' roots run out over the floor and up onto the slabs, cracking them
  for (const t of TREES) {
    const n = t.type === 'oak' ? 7 : t.type === 'beech' ? 4 : t.type === 'snag' ? 3 : t.type === 'young' ? 0 : 3;
    const Rt = rng(t.seed);
    for (let k = 0; k < n; k++) {
      let a = (k / n) * Math.PI * 2 + Rt() * 0.8, x = t.x, y = t.y, w = t.trunkW * (0.45 + Rt() * 0.2) * PPF;
      const len = (t.big ? 9 : 5) + Rt() * (t.big ? 10 : 5);
      // big trees reach for the court (water collects under the slabs)
      if (t.big) a = a * 0.5 + Math.atan2(91 - t.y, 113 - t.x) * 0.5 + (Rt() - 0.5) * 1.4;
      for (let s = 0; s < len; s += 0.25) {
        a += (Rt() - 0.5) * 0.25;
        x += Math.cos(a) * 0.25; y += Math.sin(a) * 0.25 * 0.85;
        const ww = Math.max(1, w * (1 - s / len)), X = F(x), Y = F(y);
        box(ctx, X - ww / 2, Y - ww / 2 + 1, ww + 1, ww * 0.6 + 1, 'rgba(25,18,12,0.45)');   // its shadow / the soil it lifted
        box(ctx, X - ww / 2, Y - ww / 2, ww, ww * 0.6, t.type === 'beech' ? '#8e8b80' : t.type === 'pine' || t.type === 'spruce' ? '#6a4b35' : '#5d4733');
        if (ww > 2) box(ctx, X - ww / 2 + 1, Y - ww / 2, ww - 2, 1, t.type === 'beech' ? '#b5b2a6' : '#86684a');
        if (Rt() < 0.04 && ww > 2) px1(ctx, X, Y, '#5a8c38');
        // cracks it opened in the stone
        if (Rt() < 0.05 && x > COURT.x - 3 && x < COURT.x + COURT.w + 3 && y > COURT.y - 3 && y < COURT.y + COURT.h + 3) {
          let cx = X, cy = Y, ca = Rt() * Math.PI * 2;
          for (let i = 0; i < 10 + Rt() * 12; i++) { ca += (Rt() - 0.5) * 0.9; cx += Math.cos(ca) * 1.5; cy += Math.sin(ca) * 1.5; px1(ctx, cx, cy, '#4c4a42'); }
        }
      }
    }
  }
  // the wall's footing shadow and the rubble that fell off it
  for (const w of WALL) box(ctx, F(w.x0) - 2, F(w.y + 0.8), F(w.x1 - w.x0) + 4, 3, 'rgba(30,24,18,0.4)');
  for (const [x, y, r] of RUBBLE) for (let i = 0; i < 4; i++) {
    const X = F(x + (R() - 0.5) * r * 2), Y = F(y + (R() - 0.5) * r), s = 2 + Math.floor(R() * 3);
    box(ctx, X, Y + 1, s + 1, s, 'rgba(30,24,18,0.45)'); box(ctx, X, Y, s, s - 1, ['#9a968c', '#878379', '#a8a397'][i % 3]); box(ctx, X, Y, s, 1, '#c8c3b5');
  }
  // fallen leaves blown onto the court and the trail, twigs, the odd pine cone
  for (let i = 0; i < 900; i++) {
    const x = COURT.x - 6 + R() * (COURT.w + 12), y = COURT.y - 6 + R() * (COURT.h + 12);
    if (R() < 0.55 && reclaim(x, y) < 0.3 && R() < 0.7) continue;
    leaf(ctx, F(x), F(y), R);
  }
  for (const T of TRAILS) for (let k = 1; k < T.pts.length; k++) for (let i = 0; i < 18; i++) {
    const [a, b] = [T.pts[k - 1], T.pts[k]], s = R();
    leaf(ctx, F(a[0] + (b[0] - a[0]) * s + (R() - 0.5) * T.w * 2), F(a[1] + (b[1] - a[1]) * s + (R() - 0.5) * T.w * 2), R);
  }
  for (let i = 0; i < 140; i++) {
    const x = R() * WORLD.w, y = 24 + R() * (WORLD.h - 24);
    if (rimSdf(x, y) < 1 || (x > COURT.x && x < COURT.x + COURT.w && y > COURT.y && y < COURT.y + COURT.h)) continue;
    const a = R() * Math.PI, l = 4 + R() * 9, X = F(x), Y = F(y);
    for (let s = 0; s < l; s++) px1(ctx, X + Math.cos(a) * s, Y + Math.sin(a) * s * 0.7, s % 5 === 3 ? '#6e5338' : '#56402b');
    if (R() < 0.5) { const s = 1 + R() * (l - 2); for (let q = 0; q < 3; q++) px1(ctx, X + Math.cos(a) * s + q * Math.cos(a + 0.9), Y + Math.sin(a) * s * 0.7 + q * Math.sin(a + 0.9), '#56402b'); }
  }
  for (const t of TREES) if (t.type === 'pine' || t.type === 'spruce') for (let i = 0; i < 7; i++) {
    const a = R() * 6.28, d = 1.5 + R() * t.r * 0.9, X = F(t.x + Math.cos(a) * d), Y = F(t.y + Math.sin(a) * d * 0.8);
    box(ctx, X, Y, 2, 3, '#6b4a2f'); px1(ctx, X, Y, '#8a643f'); px1(ctx, X + 1, Y + 2, '#4a321f');
  }
  // contact shading where boulders and logs sit in the ground
  for (const b of BOULDERS) { ctx.fillStyle = 'rgba(20,16,12,0.35)'; ctx.beginPath(); ctx.ellipse(F(b.x + 0.3), F(b.y + b.r * 0.35), F(b.r * 1.05), F(b.r * 0.45), 0, 0, Math.PI * 2); ctx.fill(); }
  for (const l of LOGS) { ctx.strokeStyle = 'rgba(20,16,12,0.35)'; ctx.lineWidth = F(l.r * 1.6); ctx.beginPath(); ctx.moveTo(F(l.x0), F(l.y0 + l.r * 0.5)); ctx.lineTo(F(l.x1), F(l.y1 + l.r * 0.5)); ctx.stroke(); }
  void segDist; void reclaim;
}

function leaf(ctx, X, Y, R) {
  const c = ['#b5823c', '#c99a48', '#9c6a34', '#8a4f2c', '#d6b55a', '#7a8a3a', '#a8642e'][Math.floor(R() * 7)];
  const o = R() < 0.5;
  box(ctx, X, Y + 1, o ? 3 : 2, o ? 1 : 2, 'rgba(30,22,14,0.35)');
  if (o) { px1(ctx, X, Y, c); px1(ctx, X + 1, Y, c); px1(ctx, X + 2, Y - (R() < 0.5 ? 1 : 0), c); px1(ctx, X + 1, Y - 1, c); }
  else { px1(ctx, X, Y, c); px1(ctx, X + 1, Y, c); px1(ctx, X, Y - 1, c); px1(ctx, X + 1, Y + 1, c); }
}
