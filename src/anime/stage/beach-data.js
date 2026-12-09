// The beach park's solid world and ground materials as pure data (directive 11, W3), built WITHOUT the ?map= flag.
//
// world.js builds the park once at load and only when the page is the beach (its placement lists are
// `FOREST ? [] : [...]`), so an anime page opened with ?map=forest - or any page that wants the beach and the forest
// at once - can't read the beach from it. This file is the same data and the same two builders (the colliders block
// and the material raster), copied from world.js and flag-free. The constants world.js exports unconditionally
// (promY, STREET, BUILDING_FRONT, KIOSK, FITNESS, PAVILION, FOUNTAIN, TOWER, M, SURFACE_NAME) are imported from it.
//
// Kept honest by src/anime/tests/world-stage.test.js: beachWorldColliders() must equal world.js COLLIDERS and
// beachMaterialAt() world.js materialAt on every foot of the world, with Node loading world.js as the beach.
// Change the park in world.js and that test tells you to change it here too.
import { WORLD, COURT, HOOPS } from '../../config.js';
import { promY, STREET, BUILDING_FRONT, FOUNTAIN, KIOSK, FITNESS, PAVILION, TOWER, M, SURFACE_NAME } from '../../world.js';

export const BEACH_SHORE_Y = 164;          // config.js SHORE_Y on the beach (it is 181 when the page is the forest)

// ---------------------------------------------------------------- placements (world.js, the beach branch)
export const STANDS = { x0: 86, x1: 140, front: 60, tiers: 4, depth: 2, rise: 1.4, stairW: 3.5 };
export const PLANTERS = [
  { x0: 8, y0: 48, x1: 24, y1: 62 }, { x0: 42, y0: 98, x1: 56, y1: 112 }, { x0: 5, y0: 82, x1: 17, y1: 94 },
  { x0: 170, y0: 48, x1: 184, y1: 62 }, { x0: 201, y0: 98, x1: 216, y1: 114 }, { x0: 167, y0: 105, x1: 179, y1: 117 },
];
export const PALMS = [
  [15, 54], [49, 104], [176, 54], [208, 105],
  [12, 25.5], [58, 25.5], [104, 25.5], [150, 25.5], [198, 25.5],
  [35, promY(35) - 6.5], [95, promY(95) - 6.5], [135, promY(135) - 6.5], [168, promY(168) - 6.5],
  [4, 72], [216, 72], [8, 139], [78, 140], [158, 139], [214, 140],
].map(([x, y], i) => ({ x, y, h: 18 + ((i * 7) % 8) }));
const ROCKS = [[25.5, 64, 1.1], [57, 97, 1.3], [166, 102, 1.2], [70, 141, 1.5], [150, 141, 1.3], [101, 142.5, 1.0], [30, 141, 1.2]];
const BENCHES = [
  { x: 22, y: 64, a: 0 }, { x: 41, y: 95, a: Math.PI }, { x: 19, y: 112, a: 0 }, { x: 199, y: 69, a: Math.PI }, { x: 177, y: 93, a: 0 },
  { x: 60, y: promY(60) + 4.2, a: Math.PI / 2 }, { x: 108, y: promY(108) + 4.2, a: Math.PI / 2 }, { x: 150, y: promY(150) + 4.2, a: Math.PI / 2 },
  { x: 204, y: promY(204) + 4.2, a: Math.PI / 2 },
  { x: 86, y: 120.6, a: -Math.PI / 2, kind: 'team' }, { x: 140, y: 120.6, a: -Math.PI / 2, kind: 'team' },
].map((b) => ({ kind: 'park', ...b, len: b.kind === 'team' ? 8 : 6 }));
const LAMPS = [
  ...[20, 55, 90, 125, 160, 196].map((x) => [x, 44.6]),
  ...[10, 45, 80, 115, 150, 185, 215].map((x) => [x, promY(x) - 4.6]),
  [37, 73], [192, 96],
];
const FLOODS = [[60, 60], [166, 60], [60, 122], [166, 122]];
const TRASH = [[26.5, 61.5], [44.5, 91], [64.5, promY(64.5) + 4.2], [112.5, promY(112.5) + 4.2], [154.5, promY(154.5) + 4.2], [195.5, 65], [40, 78.5], [172, 95], [96, 44.6], [146, 44.6]];
const BIKE_RACKS = [{ x: 46, y: 46.8, n: 3 }, { x: 172, y: 46.8, n: 2 }];
const CAFE_TABLES = [[31, 72], [35, 86]];
const UMBRELLAS = [{ x: 60, y: 151 }, { x: 86, y: 155 }, { x: 172, y: 152 }];
export const ACCESS = [42, 120, 196];

// ---------------------------------------------------------------- colliders (world.js's block, verbatim in effect)
// circle: {c:1,x,y,r,h}  box: {c:0,x0,y0,x1,y1,h}
export function beachWorldColliders() {
  const C = [];
  const box = (x0, y0, x1, y1, h, extra = {}) => C.push({ c: 0, x0, y0, x1, y1, h, ...extra });
  const circ = (x, y, r, h, extra = {}) => C.push({ c: 1, x, y, r, h, ...extra });
  box(-10, -10, WORLD.w + 10, BUILDING_FRONT, 40);
  for (const [a, b] of [[-10, 27], [33, 183], [189, WORLD.w + 10]]) box(a, STREET.y0 + 0.5, b, STREET.y1 - 0.3, 0.6, { street: true });
  const S = STANDS, back = S.front - S.tiers * S.depth;
  box(S.x0, back, S.x1, S.front, S.tiers * S.rise + 3, { stands: true });
  box(S.x0 - S.stairW - 0.6, back, S.x0 - S.stairW, S.front, 3.5, { rail: true });
  box(S.x1 + S.stairW, back, S.x1 + S.stairW + 0.6, S.front, 3.5, { rail: true });
  box(S.x0 - S.stairW, back - 0.6, S.x1 + S.stairW, back, 8, { rail: true });
  for (const p of PLANTERS) box(p.x0, p.y0, p.x1, p.y1, 1.4, { planter: true });
  for (const p of PALMS) circ(p.x, p.y, 0.75, p.h);
  for (const [x, y] of LAMPS) circ(x, y, 0.4, 11);
  for (const [x, y] of FLOODS) circ(x, y, 0.6, 24);
  for (const [x, y] of TRASH) circ(x, y, 0.85, 3);
  for (const [x, y, r] of ROCKS) circ(x, y, r * 0.85, r);
  for (const b of BENCHES) {
    const along = Math.abs(Math.cos(b.a)) > 0.5;
    const hl = b.len / 2, hd = b.kind === 'team' ? 0.75 : 1, h = b.kind === 'team' ? 1.6 : 2.8;
    if (along) box(b.x - hd, b.y - hl, b.x + hd, b.y + hl, h, { bench: true }); else box(b.x - hl, b.y - hd, b.x + hl, b.y + hd, h, { bench: true });
  }
  for (const r of BIKE_RACKS) box(r.x - 0.5, r.y - 1.2, r.x + r.n * 2.4 + 0.5, r.y + 1.2, 3);
  circ(FOUNTAIN.x, FOUNTAIN.y, 1.1, 3);
  box(KIOSK.x0, KIOSK.y0, KIOSK.x1, KIOSK.y1, 11, { kiosk: true });
  for (const [x, y] of CAFE_TABLES) circ(x, y, 1.4, 2.6);
  for (const [x, y] of [[FITNESS.pullup[0], FITNESS.pullup[1]], [FITNESS.pullup[2], FITNESS.pullup[3]]]) circ(x, y, 0.35, 8);
  box(FITNESS.bars[0], FITNESS.bars[1] - 0.2, FITNESS.bars[2], FITNESS.bars[3] + 1.8, 3.5);
  for (const [x, y] of [[PAVILION.x0, PAVILION.y0], [PAVILION.x1, PAVILION.y0], [PAVILION.x0, PAVILION.y1], [PAVILION.x1, PAVILION.y1]]) circ(x, y, 0.55, 11);
  for (const [x, y] of PAVILION.tables) box(x - 2.5, y - 1.4, x + 2.5, y + 1.4, 2.6);
  for (const [lx, ly] of [[-2.2, -2.2], [2.2, -2.2], [-2.2, 2.2], [2.2, 2.2]]) circ(TOWER.x + lx, TOWER.y + ly, 0.35, 7);
  for (const u of UMBRELLAS) circ(u.x, u.y, 0.25, 7);
  for (const h of HOOPS) circ(h.x - h.dir * 8.75, h.y, 0.7, 12);
  for (let x = 0; x < WORLD.w; x += 4) {
    if (ACCESS.some((a) => Math.abs(x + 2 - a) < 5)) continue;
    box(x, promY(x + 2) + 5.6, x + 4, promY(x + 2) + 6.2, 2.5, { rail: true });
  }
  return C;
}

// ---------------------------------------------------------------- ground materials (world.js materialShapes + rasterize at 1 cell / ft)
function materialShapes() {
  const S = [];
  const rect = (m, x0, y0, x1, y1) => S.push({ k: 'rect', m, x0, y0, x1, y1 });
  const path = (m, pts, w) => S.push({ k: 'path', m, pts, w });
  const disc = (m, x, y, r) => S.push({ k: 'disc', m, x, y, r });
  rect(M.LAWN, 0, 45, WORLD.w, 126);
  rect(M.CONCRETE, 0, 0, WORLD.w, STREET.y0);
  rect(M.ASPHALT, 0, STREET.y0, WORLD.w, STREET.y1);
  rect(M.CONCRETE, 0, STREET.y1, WORLD.w, 45.5);
  rect(M.CONCRETE, 57, 45.5, 169, 125);
  const prom = []; for (let x = -6; x <= WORLD.w + 6; x += 4) prom.push([x, promY(x)]);
  rect(M.SAND, 0, 126, WORLD.w, WORLD.h);
  path(M.PROM, prom, 9);
  rect(M.WETSAND, 0, BEACH_SHORE_Y - 6, WORLD.w, WORLD.h);
  for (const ax of ACCESS) rect(M.WOOD, ax - 3, promY(ax) + 3.5, ax + 3, 148);
  path(M.PAVER, [[30, 44], [28, 55], [33, 67], [36, 80], [32, 93], [27, 106], [25, 118], [25, 129]], 6);
  path(M.PAVER, [[36, 80], [48, 86], [58, 90]], 5);
  path(M.PAVER, [[33, 67], [46, 64], [58, 62]], 5);
  path(M.PAVER, [[186, 44], [186, 58], [190, 72], [192, 83], [189, 96], [185, 110], [182, 129]], 6);
  path(M.PAVER, [[190, 72], [178, 70], [168, 72]], 5);
  path(M.PAVER, [[189, 96], [178, 100], [168, 101]], 5);
  disc(M.PAVER, 35, 79, 11);
  rect(M.PAVER, PAVILION.x0 - 2, PAVILION.y0 - 2, PAVILION.x1 + 2, PAVILION.y1 + 2);
  rect(M.RUBBER, FITNESS.x0, FITNESS.y0, FITNESS.x1, FITNESS.y1);
  rect(M.CONCRETE, KIOSK.x0 - 1, KIOSK.y0 - 2, KIOSK.x1 + 3, KIOSK.y1 + 2);
  for (const p of PLANTERS) { rect(M.STONE, p.x0, p.y0, p.x1, p.y1); rect(M.SOIL, p.x0 + 1, p.y0 + 1, p.x1 - 1, p.y1 - 1); }
  rect(M.APRON, COURT.x - 5, COURT.y - 5, COURT.x + COURT.w + 5, COURT.y + COURT.h + 5);
  rect(M.COURT, COURT.x, COURT.y, COURT.x + COURT.w, COURT.y + COURT.h);
  return S;
}
function rasterize(scale) {
  const W = Math.ceil(WORLD.w * scale), H = Math.ceil(WORLD.h * scale);
  const map = new Uint8Array(W * H);
  const set = (x, y, m) => { if (x >= 0 && y >= 0 && x < W && y < H) map[y * W + x] = m; };
  for (const s of materialShapes()) {
    if (s.k === 'rect') {
      const x0 = Math.max(0, Math.round(s.x0 * scale)), x1 = Math.min(W, Math.round(s.x1 * scale));
      const y0 = Math.max(0, Math.round(s.y0 * scale)), y1 = Math.min(H, Math.round(s.y1 * scale));
      for (let y = y0; y < y1; y++) map.fill(s.m, y * W + x0, y * W + x1);
    } else if (s.k === 'disc') {
      const r = s.r * scale, cx = s.x * scale, cy = s.y * scale;
      for (let y = Math.floor(cy - r); y <= cy + r; y++) for (let x = Math.floor(cx - r); x <= cx + r; x++) if ((x + 0.5 - cx) ** 2 + (y + 0.5 - cy) ** 2 <= r * r) set(x, y, s.m);
    } else {
      const hw = (s.w / 2) * scale;
      for (let i = 1; i < s.pts.length; i++) {
        const ax = s.pts[i - 1][0] * scale, ay = s.pts[i - 1][1] * scale, bx = s.pts[i][0] * scale, by = s.pts[i][1] * scale;
        const dx = bx - ax, dy = by - ay, L2 = dx * dx + dy * dy || 1;
        for (let y = Math.floor(Math.min(ay, by) - hw); y <= Math.max(ay, by) + hw; y++) {
          for (let x = Math.floor(Math.min(ax, bx) - hw); x <= Math.max(ax, bx) + hw; x++) {
            const px = x + 0.5, py = y + 0.5;
            const t = Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / L2));
            if ((px - ax - dx * t) ** 2 + (py - ay - dy * t) ** 2 <= hw * hw) set(x, y, s.m);
          }
        }
      }
    }
  }
  return { map, W, H };
}
let GRID = null;
export function beachMaterialAt(x, y) {
  if (y >= BEACH_SHORE_Y + 0.5) return M.WATER;
  const G = GRID || (GRID = rasterize(1));
  const gx = Math.floor(x), gy = Math.floor(y);
  if (gx < 0 || gy < 0 || gx >= G.W || gy >= G.H) return M.SAND;
  return G.map[gy * G.W + gx];
}
export const beachSurfaceName = (x, y) => SURFACE_NAME[beachMaterialAt(x, y)];
export { M as BEACH_M };
