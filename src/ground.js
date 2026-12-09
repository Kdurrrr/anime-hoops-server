// Paints the whole ground once, per pixel, from the material map in world.js: sand with
// ripples and drift, lawn, pink paver paths in running bond, the wavy Beachwalk, concrete
// with expansion joints, asphalt, boardwalk planks, rubber matting, raised coral-stone
// planters. Transitions are organic (sand creeps onto paths, grass overhangs edges),
// with large-scale discoloration, wear, leaves, cracks, gum spots and footprints.
import { PPF, WORLD, SHORE_Y, FOREST } from './config.js';
import { buildForestGround } from './maps/forest/ground.js';
import { M, rasterize, PLANTERS, STREET, promY, ACCESS, STANDS, BUILDING_FRONT } from './world.js';
import { drawCourt, PAL } from './court.js';
import { rect, line, ellipse, rng } from './pixel.js';

const hex = (h) => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];
function hash(x, y, s = 0) {
  let h = (x * 374761393 + y * 668265263 + s * 982451653) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}
function vnoise(x, y, s) {
  const xi = Math.floor(x), yi = Math.floor(y), fx = x - xi, fy = y - yi;
  const u = fx * fx * (3 - 2 * fx), v = fy * fy * (3 - 2 * fy);
  const a = hash(xi, yi, s), b = hash(xi + 1, yi, s), c = hash(xi, yi + 1, s), d = hash(xi + 1, yi + 1, s);
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}

const C = {
  sand: hex('#efd6a0'), sandD: hex('#ddbf85'), sandL: hex('#f8e8c2'), wet: hex('#cba970'), wetD: hex('#b8955f'),
  lawn: [hex('#5f9a3e'), hex('#66a242'), hex('#58913a'), hex('#73ab4a')], lawnD: hex('#4c8535'),
  paver: [hex('#e7a59a'), hex('#dc958d'), hex('#efb9a8'), hex('#d4877f')], mortar: hex('#b98078'),
  prom: [[hex('#f4c7b0'), hex('#eab79f')], [hex('#e9a3a6'), hex('#dd9095')], [hex('#f6e1c4'), hex('#ecd2ae')]],
  conc: hex('#d9d3c8'), concD: hex('#c3bcb0'), joint: hex('#a9a296'), asph: hex('#4a4b58'), asphL: hex('#5d5e6c'),
  wood: [hex('#c08a5c'), hex('#b07b50')], woodGap: hex('#6e4630'), rubber: hex('#3f6f74'), soil: hex('#5b4130'), soilL: hex('#6d5038'),
  stone: hex('#eadfc7'), apron: hex(PAL.apron), court: hex(PAL.court),
};

function pick(m, x, y, map, W) {
  const n = vnoise(x / 60, y / 60, 3) * 0.12 - 0.06;          // big soft discoloration
  const h = hash(x, y, 1);
  let c;
  switch (m) {
    case M.SAND: {
      const rip = Math.sin(y * 0.55 + Math.sin(x * 0.045) * 3 + vnoise(x / 30, y / 30, 5) * 4);
      c = rip > 0.82 ? C.sandD : rip < -0.9 ? C.sandL : C.sand;
      if (h < 0.06) c = C.sandD; else if (h > 0.985) c = C.sandL; else if (h > 0.9993) c = hex('#fff2f0');
      break;
    }
    case M.WETSAND: {
      const k = Math.min(1, Math.max(0, (y / PPF - (SHORE_Y - 6)) / 6));
      c = h < 0.1 ? C.wetD : C.wet;
      c = c.map((v, i) => v * (1 - k * 0.1) + C.wetD[i] * k * 0.1);
      break;
    }
    case M.LAWN: case M.SOIL: {
      if (m === M.SOIL) { c = h < 0.2 ? C.soilL : C.soil; break; }
      // short grass: per-pixel blade noise, soft larger clumps, the odd daisy
      const clump = vnoise(x / 14, y / 14, 7) * 0.7 + vnoise(x / 5, y / 5, 8) * 0.3;
      c = C.lawn[Math.floor(h * 4)];
      if (clump < 0.3 && h < 0.7) c = C.lawnD; else if (clump > 0.72 && h > 0.45) c = C.lawn[3];
      if (h > 0.9992) c = hex('#fff6e0');
      break;
    }
    case M.PAVER: {
      const row = Math.floor(y / 4), off = row % 2 ? 3 : 0, col = Math.floor((x + off) / 6);
      const mortar = y % 4 === 0 || (x + off) % 6 === 0;
      c = mortar ? C.mortar : C.paver[Math.floor(hash(col, row, 2) * 4)];
      break;
    }
    case M.PROM: {
      const band = Math.floor((y / PPF - promY(x / PPF) + 4.5 + Math.sin(x * 0.03) * 1.4) / 1.6);
      const row = Math.floor(y / 4), off = row % 2 ? 3 : 0, col = Math.floor((x + off) / 6);
      const mortar = y % 4 === 0 || (x + off) % 6 === 0;
      const pal = C.prom[((band % 3) + 3) % 3];
      c = mortar ? pal[1].map((v) => v * 0.9) : pal[hash(col, row, 4) < 0.5 ? 0 : 1];
      break;
    }
    case M.CONCRETE: case M.STONE: {
      if (m === M.STONE) { c = h < 0.15 ? C.concD : C.stone; break; }
      const joint = x % 40 === 0 || y % 40 === 0;
      c = joint ? C.joint : h < 0.08 ? C.concD : C.conc;
      break;
    }
    case M.ASPHALT: c = h < 0.12 ? C.asphL : C.asph; break;
    case M.WOOD: { const r = Math.floor(y / 5); c = y % 5 === 4 ? C.woodGap : C.wood[r % 2]; if (h < 0.05) c = C.woodGap; break; }
    case M.RUBBER: c = h < 0.06 ? hex(['#ff6f9a', '#ffc65a', '#e8f0ff'][Math.floor(h * 50) % 3]) : C.rubber; break;
    case M.APRON: c = C.apron; break;
    case M.COURT: c = C.court; break;
    default: c = C.sand;
  }
  // sand blown onto hard surfaces near the beach/dunes, grass creeping over path edges
  if (m !== M.SAND && m !== M.WETSAND && m !== M.LAWN && m !== M.COURT && m !== M.APRON && m !== M.SOIL) {
    let sandNear = 0, lawnNear = 0;
    for (const [dx, dy] of [[4, 0], [-4, 0], [0, 4], [0, -4], [8, 0], [-8, 0], [0, 8], [0, -8]]) {
      const xx = x + dx, yy = y + dy;
      if (xx < 0 || yy < 0 || xx >= W || yy >= map.length / W) continue;
      const mm = map[yy * W + xx];
      if (mm === M.SAND || mm === M.WETSAND) sandNear++;
      if (mm === M.LAWN) lawnNear++;
    }
    if (sandNear && hash(x, y, 9) < sandNear * 0.13 + vnoise(x / 7, y / 7, 8) * 0.25) c = h < 0.5 ? C.sand : C.sandD;
    if (lawnNear && hash(x, y, 10) < lawnNear * 0.09) c = C.lawn[Math.floor(h * 3)];
  }
  return [c[0] * (1 + n), c[1] * (1 + n), c[2] * (1 + n)];
}

export function buildGround() {
  if (FOREST) return buildForestGround();      // the forgotten court paints its own (src/maps/forest/ground.js)
  const { map, W, H } = rasterize(PPF);
  const cv = document.createElement('canvas');
  cv.width = W; cv.height = H;
  const ctx = cv.getContext('2d');
  const img = ctx.createImageData(W, H), d = img.data;
  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      const m = map[y * W + x];
      const c = pick(m, x, y, map, W);
      // hard edge where two surfaces meet (curb lip), darker on the lower/right side
      let edge = false;
      if (m === M.PAVER || m === M.PROM || m === M.CONCRETE || m === M.WOOD) {
        const r = x + 1 < W ? map[y * W + x + 1] : m, b = y + 1 < H ? map[(y + 1) * W + x] : m;
        edge = (r !== m && r !== M.PAVER && r !== M.PROM) || (b !== m && b !== M.PAVER && b !== M.PROM);
      }
      const i = (y * W + x) * 4, k = edge ? 0.82 : 1;
      d[i] = Math.min(255, c[0] * k); d[i + 1] = Math.min(255, c[1] * k); d[i + 2] = Math.min(255, c[2] * k); d[i + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);
  const F = (v) => Math.round(v * PPF);
  const R = rng(5);

  drawCourt(ctx);

  // Ocean Drive: lane lines, crosswalks, curbs
  for (let x = 0; x < W; x += 28) { rect(ctx, x, F(34) - 1, 16, 1, '#ffd25a'); rect(ctx, x, F(34) + 1, 16, 1, '#ffd25a'); }
  for (const cx of [30, 186]) for (let y = F(STREET.y0) + 4; y < F(STREET.y1) - 4; y += 8) rect(ctx, F(cx - 3), y, F(6), 4, '#f2efe8');
  rect(ctx, 0, F(STREET.y0) - 2, W, 2, '#9c968c'); rect(ctx, 0, F(STREET.y1), W, 2, '#9c968c');
  rect(ctx, 0, F(BUILDING_FRONT), W, 2, '#8f897f');

  // raised planters: coral-stone wall with a lit top edge and a shaded front face
  for (const p of PLANTERS) {
    const lift = Math.round(1.3 * 0.42 * PPF);
    rect(ctx, F(p.x0), F(p.y1) - lift, F(p.x1 - p.x0), lift, '#bfae8e');
    rect(ctx, F(p.x0), F(p.y1) - lift, F(p.x1 - p.x0), 1, '#f7eedb');
    for (let x = F(p.x0) + 3; x < F(p.x1); x += 9) rect(ctx, x, F(p.y1) - lift + 1, 1, lift - 1, '#a8977a');
    rect(ctx, F(p.x0), F(p.y0) - lift, F(p.x1 - p.x0), 2, '#f7eedb');
    ellipse(ctx, F((p.x0 + p.x1) / 2), F(p.y1) + 1, F((p.x1 - p.x0) / 2), 3, 0, 'rgba(40,30,30,0.25)');
  }
  // stands footing + the gap under the lowest tier
  rect(ctx, F(STANDS.x0 - STANDS.stairW - 1), F(STANDS.front), F(STANDS.x1 - STANDS.x0 + STANDS.stairW * 2 + 2), 2, 'rgba(30,25,40,0.35)');

  // beach access: rope posts on the dune edge
  for (const ax of ACCESS) for (const sx of [-3.3, 3.3]) for (let y = promY(ax) + 6; y < 147; y += 3) rect(ctx, F(ax + sx), F(y), 2, 2, '#7a5236');

  // fallen palm leaves, seed pods, gum spots, paver cracks
  for (let i = 0; i < 260; i++) {
    const x = R() * W, y = F(45 + R() * 90);
    const a = R() * Math.PI, l = 3 + R() * 4;
    line(ctx, x, y, x + Math.cos(a) * l, y + Math.sin(a) * l, R() < 0.5 ? '#9a8a3a' : '#7f9a3e', 1);
  }
  for (let i = 0; i < 160; i++) rect(ctx, R() * W, F(41 + R() * 92), 1, 1, R() < 0.6 ? '#6e6a68' : '#3a3438');
  // footprint trails in the sand between the promenade and the water
  for (let t = 0; t < 14; t++) {
    let x = R() * W, y = F(142 + R() * 18), a = (R() < 0.5 ? 0 : Math.PI) + (R() - 0.5) * 0.8;
    for (let s = 0; s < 50; s++) {
      a += (R() - 0.5) * 0.22;
      const side = s % 2 ? 1 : -1;
      rect(ctx, x + Math.cos(a + Math.PI / 2) * side * 2, y + Math.sin(a + Math.PI / 2) * side * 2, 2, 1, 'rgba(150,115,70,0.45)');
      x += Math.cos(a) * 5; y += Math.sin(a) * 5;
    }
  }
  // shells near the tide line
  for (let i = 0; i < 90; i++) rect(ctx, R() * W, F(SHORE_Y - 9 + R() * 8), 1, 1, R() < 0.5 ? '#fff6ea' : '#f7b6b6');
  void WORLD;
  return cv;
}
