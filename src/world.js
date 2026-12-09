// The park, laid out like a real public space: Art Deco hotels and Ocean Drive along the
// top, a landscaped park with the court in the middle (stands on its north side, a juice
// kiosk plaza + fitness corner to the west, a shade pavilion to the east), the paver
// Beachwalk promenade, dunes with three beach access boardwalks, the beach and the ocean.
// Everything else (ground painting, colliders, the walking network, places people go)
// is generated from the data in this file.
import { WORLD, COURT, SHORE_Y, HOOPS, FOREST } from './config.js';
import * as FX from './maps/forest/layout.js';

export const M = { SAND: 0, COURT: 1, PAVER: 2, CONCRETE: 3, ASPHALT: 4, LAWN: 5, WOOD: 6, WATER: 7, RUBBER: 8, WETSAND: 9, APRON: 10, SOIL: 11, STONE: 12, PROM: 13, ...FX.FM };
export const SURFACE_NAME = ['sand', 'court', 'pavers', 'concrete', 'asphalt', 'grass', 'wood', 'water', 'rubber', 'sand', 'court', 'grass', 'concrete', 'pavers', ...FX.FOREST_SURFACES];

export const promY = (x) => 129 + 2.2 * Math.sin(x * 0.04 + 0.6);
export const STREET = { y0: 28, y1: 40 };
export const BUILDING_FRONT = 22;

// ---------------------------------------------------------------- placements
export const STANDS = FOREST ? { x0: -900, x1: -890, front: -900, tiers: 1, depth: 1, rise: 1, stairW: 1 } : { x0: 86, x1: 140, front: 60, tiers: 4, depth: 2, rise: 1.4, stairW: 3.5 };
export const PLANTERS = FOREST ? [] : [
  { x0: 8, y0: 48, x1: 24, y1: 62 }, { x0: 42, y0: 98, x1: 56, y1: 112 }, { x0: 5, y0: 82, x1: 17, y1: 94 },
  { x0: 170, y0: 48, x1: 184, y1: 62 }, { x0: 201, y0: 98, x1: 216, y1: 114 }, { x0: 167, y0: 105, x1: 179, y1: 117 },
];
export const PALMS = FOREST ? [] : [
  // planters
  [15, 54, -0.25], [49, 104, 0.2], [176, 54, 0.2], [208, 105, -0.2],
  // Ocean Drive tree grates
  [12, 25.5, 0.1], [58, 25.5, -0.1], [104, 25.5, 0.15], [150, 25.5, -0.15], [198, 25.5, 0.1],
  // promenade grates
  [35, promY(35) - 6.5, 0.2], [95, promY(95) - 6.5, -0.2], [135, promY(135) - 6.5, 0.25], [168, promY(168) - 6.5, -0.15],
  // lawn + dunes
  [4, 72, 0.3], [216, 72, -0.3], [8, 139, 0.3], [78, 140, -0.2], [158, 139, 0.25], [214, 140, -0.3],
].map(([x, y, lean], i) => ({ x, y, lean, h: 18 + ((i * 7) % 8), seed: i * 1.37, fronds: 11 + (i % 3) }));

export const BUSHES = FOREST ? [] : [
  [11, 51, 3, 'hib'], [20, 58, 3, 'hib'], [21, 50, 2.4, 'fern'], [45, 101, 2.6, 'bop'], [53, 109, 3, 'hib'],
  [8, 86, 3, 'hib'], [14, 91, 2.5, 'fern'], [173, 59, 3, 'hib'], [181, 51, 2.5, 'bop'], [204, 111, 3, 'hib'],
  [213, 101, 2.6, 'fern'], [170, 108, 3, 'fern'], [176, 114, 2.5, 'hib'], [80, 55, 2.4, 'hib'], [146, 55, 2.4, 'hib'],
  [9, 67, 2.2, 'bop'], [3, 47.5, 2.4, 'fern'], [217, 47.5, 2.4, 'fern'], [62, 47.5, 2.2, 'hib'], [164, 47.5, 2.2, 'hib'],
  [27, 133.5, 2.4, 'fern'], [70, 134.5, 2.2, 'hib'], [150, 134.5, 2.4, 'fern'], [210, 133.5, 2.2, 'hib'],
].map(([x, y, r, kind], i) => ({ x, y, r, kind, seed: i * 2.1 }));

export const ROCKS = FOREST ? [] : [[25.5, 64, 1.1], [57, 97, 1.3], [166, 102, 1.2], [70, 141, 1.5], [150, 141, 1.3], [101, 142.5, 1.0], [30, 141, 1.2]];
export const GRASS_PATCHES = FOREST ? FX.GRASS_PATCHES : [
  [12, 138, 5], [28, 139, 4.5], [58, 138.5, 6], [86, 139, 5], [102, 138.5, 4.5], [140, 139, 6], [160, 138.5, 4.5],
  [178, 139, 5], [212, 138.5, 4.5], [20, 116, 2.5], [210, 90, 3], [60, 120, 2.2], [166, 126, 2.2],
];
export const BENCHES = FOREST ? [] : [
  { x: 22, y: 64, a: 0 }, { x: 41, y: 95, a: Math.PI }, { x: 19, y: 112, a: 0 }, { x: 199, y: 69, a: Math.PI }, { x: 177, y: 93, a: 0 },
  { x: 60, y: promY(60) + 4.2, a: Math.PI / 2 }, { x: 108, y: promY(108) + 4.2, a: Math.PI / 2 }, { x: 150, y: promY(150) + 4.2, a: Math.PI / 2 },
  { x: 204, y: promY(204) + 4.2, a: Math.PI / 2 },
  // courtside: backless 8-ft team benches facing the court (structures.js paints both kinds)
  { x: 86, y: 120.6, a: -Math.PI / 2, kind: 'team' }, { x: 140, y: 120.6, a: -Math.PI / 2, kind: 'team' },
].map((b) => ({ kind: 'park', ...b, len: b.kind === 'team' ? 8 : 6, seats: b.kind === 'team' ? 4 : 3, spots: [] }));
export const LAMPS = FOREST ? [] : [
  ...[20, 55, 90, 125, 160, 196].map((x) => [x, 44.6]),
  ...[10, 45, 80, 115, 150, 185, 215].map((x) => [x, promY(x) - 4.6]),
  [37, 73], [192, 96],
];
export const FLOODS = FOREST ? [] : [[60, 60], [166, 60], [60, 122], [166, 122]];
export const TRASH = FOREST ? [] : [[26.5, 61.5], [44.5, 91], [64.5, promY(64.5) + 4.2], [112.5, promY(112.5) + 4.2], [154.5, promY(154.5) + 4.2], [195.5, 65], [40, 78.5], [172, 95], [96, 44.6], [146, 44.6]];
export const BIKE_RACKS = FOREST ? [] : [{ x: 46, y: 46.8, bikes: ['#ff6f9a', '#36b5ad', '#ffc65a'] }, { x: 172, y: 46.8, bikes: ['#5a4a8e', '#ff9a4d'] }];
export const FOUNTAIN = { x: 46, y: 62 };
export const KIOSK = { x0: 11, y0: 70, x1: 23, y1: 82, name: 'JUGO' };
export const CAFE_TABLES = FOREST ? [] : [[31, 72], [35, 86]];
export const FITNESS = { x0: 3, y0: 97, x1: 21, y1: 116, pullup: [7, 102, 14, 102], bars: [14, 109, 19, 109] };
export const PAVILION = { x0: 184, y0: 76, x1: 201, y1: 90, tables: [[189, 81], [196, 85]] };
export const TOWER = { x: 128, y: 150 };
export const UMBRELLAS = FOREST ? [] : [{ x: 60, y: 151, c1: '#ff6f9a', c2: '#fff1f4' }, { x: 86, y: 155, c1: '#36b5ad', c2: '#fff1f4' }, { x: 172, y: 152, c1: '#ffc65a', c2: '#ff6f9a' }];
export const TOWELS = FOREST ? [] : [{ x: 55, y: 154, w: 3, h: 6, c1: '#5a4a8e', c2: '#ffc65a' }, { x: 90, y: 157.5, w: 6, h: 3, c1: '#ff6f9a', c2: '#fff1f4' }, { x: 176, y: 155, w: 3, h: 6, c1: '#36b5ad', c2: '#fff6e8' }];
export const ACCESS = FOREST ? [] : [42, 120, 196];   // beach access boardwalks (x)
export const BUILDINGS = FOREST ? [] : [
  { x0: -4, x1: 26, h: 30, c: '#ffd1dc', trim: '#ff6f9a', sign: 'HOTEL', style: 0 },
  { x0: 28, x1: 62, h: 38, c: '#bff0e6', trim: '#36b5ad', sign: 'CAFE', style: 1 },
  { x0: 64, x1: 94, h: 28, c: '#fff1c9', trim: '#ff9a4d', sign: '', style: 2 },
  { x0: 96, x1: 134, h: 40, c: '#e3d4ff', trim: '#7d6cb5', sign: 'HOTEL', style: 1 },
  { x0: 136, x1: 168, h: 32, c: '#ffdcc2', trim: '#ff7aa2', sign: 'DELI', style: 0 },
  { x0: 170, x1: 196, h: 27, c: '#cfeaff', trim: '#2f6fd6', sign: '', style: 2 },
  { x0: 198, x1: 226, h: 35, c: '#ffe0ef', trim: '#36b5ad', sign: 'HOTEL', style: 1 },
];

// ---------------------------------------------------------------- materials
// Shapes painted in order; later ones win. Used for the 1-ft surface grid and the
// per-pixel ground paint, so footsteps/ball bounces always match what you see.
export function materialShapes() {
  const S = [];
  const rect = (m, x0, y0, x1, y1) => S.push({ k: 'rect', m, x0, y0, x1, y1 });
  const path = (m, pts, w) => S.push({ k: 'path', m, pts, w });
  const disc = (m, x, y, r) => S.push({ k: 'disc', m, x, y, r });
  rect(M.LAWN, 0, 45, WORLD.w, 126);
  rect(M.CONCRETE, 0, 0, WORLD.w, STREET.y0);
  rect(M.ASPHALT, 0, STREET.y0, WORLD.w, STREET.y1);
  rect(M.CONCRETE, 0, STREET.y1, WORLD.w, 45.5);
  rect(M.CONCRETE, 57, 45.5, 169, 125);                       // deck around the court + stands
  const prom = []; for (let x = -6; x <= WORLD.w + 6; x += 4) prom.push([x, promY(x)]);
  rect(M.SAND, 0, 126, WORLD.w, WORLD.h);
  path(M.PROM, prom, 9);
  rect(M.WETSAND, 0, SHORE_Y - 6, WORLD.w, WORLD.h);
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

// Rasterise shapes into a material map at `scale` cells per foot.
export function rasterize(scale) {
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
  return { map, W, H, scale };
}

const grid = FOREST ? FX.rasterizeForest(1) : rasterize(1);
export function materialAt(x, y) {
  if (!FOREST && y >= SHORE_Y + 0.5) return M.WATER;
  const gx = Math.floor(x), gy = Math.floor(y);
  if (gx < 0 || gy < 0 || gx >= grid.W || gy >= grid.H) return FOREST ? M.FLOOR : M.SAND;
  return grid.map[gy * grid.W + gx];
}
export const surfaceAt = (x, y) => SURFACE_NAME[materialAt(x, y)];

// ---------------------------------------------------------------- stands geometry
// Tier k (0 = front/lowest) occupies y in [front-(k+1)*depth, front-k*depth] at height (k+1)*rise.
export function standsHeightAt(x, y) {
  const S = STANDS;
  const back = S.front - S.tiers * S.depth;
  if (y > S.front || y < back - 0.01) return 0;
  const onStairs = (x >= S.x0 - S.stairW && x < S.x0) || (x > S.x1 && x <= S.x1 + S.stairW);
  if (!onStairs && (x < S.x0 || x > S.x1)) return 0;
  const k = Math.min(S.tiers - 1, Math.floor((S.front - y) / S.depth));
  if (onStairs) return ((S.front - y) / (S.tiers * S.depth)) * S.tiers * S.rise;   // a smooth ramp of steps
  return (k + 1) * S.rise;
}

// ---------------------------------------------------------------- colliders
// circle: {c:1,x,y,r,h}  box: {c:0,x0,y0,x1,y1,h}. h = height (feet) for balls; people hit anything.
export const COLLIDERS = [];
if (!FOREST) {
  const C = COLLIDERS;
  const box = (x0, y0, x1, y1, h, extra = {}) => C.push({ c: 0, x0, y0, x1, y1, h, ...extra });
  const circ = (x, y, r, h, extra = {}) => C.push({ c: 1, x, y, r, h, ...extra });
  box(-10, -10, WORLD.w + 10, BUILDING_FRONT, 40);                     // hotels
  // the street is only crossable at the two crosswalks
  for (const [a, b] of [[-10, 27], [33, 183], [189, WORLD.w + 10]]) box(a, STREET.y0 + 0.5, b, STREET.y1 - 0.3, 0.6, { street: true });
  const S = STANDS, back = S.front - S.tiers * S.depth;
  box(S.x0, back, S.x1, S.front, S.tiers * S.rise + 3, { stands: true });
  box(S.x0 - S.stairW - 0.6, back, S.x0 - S.stairW, S.front, 3.5, { rail: true });   // stair side rails
  box(S.x1 + S.stairW, back, S.x1 + S.stairW + 0.6, S.front, 3.5, { rail: true });
  box(S.x0 - S.stairW, back - 0.6, S.x1 + S.stairW, back, 8, { rail: true });        // back rail + sign
  for (const p of PLANTERS) box(p.x0, p.y0, p.x1, p.y1, 1.4, { planter: true });
  for (const p of PALMS) circ(p.x, p.y, 0.75, p.h);
  for (const [x, y] of LAMPS) circ(x, y, 0.4, 11);
  for (const [x, y] of FLOODS) circ(x, y, 0.6, 24);
  for (const [x, y] of TRASH) circ(x, y, 0.85, 3);
  for (const [x, y, r] of ROCKS) circ(x, y, r * 0.85, r);
  for (const b of BENCHES) {
    const along = Math.abs(Math.cos(b.a)) > 0.5;   // facing east/west -> bench runs north-south
    const hl = b.len / 2, hd = b.kind === 'team' ? 0.75 : 1, h = b.kind === 'team' ? 1.6 : 2.8;
    if (along) box(b.x - hd, b.y - hl, b.x + hd, b.y + hl, h, { bench: true }); else box(b.x - hl, b.y - hd, b.x + hl, b.y + hd, h, { bench: true });
  }
  for (const r of BIKE_RACKS) box(r.x - 0.5, r.y - 1.2, r.x + r.bikes.length * 2.4 + 0.5, r.y + 1.2, 3);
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
  // low rail between promenade and dunes, open at the beach access points
  for (let x = 0; x < WORLD.w; x += 4) {
    if (ACCESS.some((a) => Math.abs(x + 2 - a) < 5)) continue;
    box(x, promY(x + 2) + 5.6, x + 4, promY(x + 2) + 6.2, 2.5, { rail: true });
  }
}

// ---------------------------------------------------------------- walking network
// Nodes on paths/sidewalks; people plan routes over this graph and steer locally.
export const NODES = [];
export const EDGES = [];
const node = (x, y, tag = '') => { NODES.push({ id: NODES.length, x, y, tag, nb: [] }); return NODES.length - 1; };
const link = (a, b, tag = '') => { EDGES.push([a, b, tag]); NODES[a].nb.push({ to: b, tag }); NODES[b].nb.push({ to: a, tag }); };
const chain = (ids, tag) => { for (let i = 1; i < ids.length; i++) link(ids[i - 1], ids[i], tag); return ids; };
const nearestNode = (x, y, filter = () => true) => {
  let best = -1, bd = 1e9;
  for (const n of NODES) { if (!filter(n)) continue; const d = (n.x - x) ** 2 + (n.y - y) ** 2; if (d < bd) { bd = d; best = n.id; } }
  return best;
};
export { nearestNode };
if (!FOREST) {
  const north = chain([-4, 12, 30, 46, 64, 86, 113, 140, 160, 172, 186, 205, WORLD.w + 4].map((x) => node(x, 42.6, x < 0 || x > WORLD.w ? 'exit' : 'north')));
  const side = chain([-4, 30, 80, 140, 186, WORLD.w + 4].map((x) => node(x, 25.2, x < 0 || x > WORLD.w ? 'exit' : 'side')));
  link(side[1], north[2], 'cross'); link(side[4], north[10], 'cross');
  const prom = chain([-4, 12, 25, 42, 60, 80, 100, 120, 140, 160, 182, 196, 210, WORLD.w + 4].map((x) => node(x, promY(x), x < 0 || x > WORLD.w ? 'exit' : 'prom')));
  const west = chain([[28, 55], [33, 67], [36, 80], [32, 93], [27, 106], [25, 118]].map(([x, y]) => node(x, y, 'park')));
  link(north[2], west[0]); link(west[5], prom[2]);
  const wc = chain([node(48, 86, 'park'), node(58, 90, 'park')]); link(west[2], wc[0]);
  const wn = chain([node(46, 64, 'park'), node(58, 62, 'park')]); link(west[1], wn[0]);
  const east = chain([[186, 58], [190, 72], [192, 83], [189, 96], [185, 110]].map(([x, y]) => node(x, y, 'park')));
  link(north[10], east[0]); link(east[4], prom[10]);
  const ec = chain([node(178, 70, 'park'), node(168, 72, 'park')]); link(east[1], ec[0]);
  const ec2 = chain([node(178, 100, 'park'), node(168, 101, 'park')]); link(east[3], ec2[0]);
  // deck around the court
  const xs = [60, 76, 100, 126, 150, 166];
  const top = chain(xs.map((x) => node(x, 62, 'deck')));
  const bot = chain(xs.map((x) => node(x, 122.5, 'deck')));
  link(top[0], wn[1]); link(top[5], ec[1]);
  const wd = chain([top[0], node(59, 76, 'deck'), wc[1], node(59, 106, 'deck'), bot[0]]);
  const ed = chain([top[5], node(167, 86, 'deck'), ec2[1], bot[5]]);
  void wd; void ed;
  for (const [b, x] of [[bot[1], 80], [bot[3], 120], [bot[4], 140]]) link(b, nearestNode(x, promY(x), (n) => n.tag === 'prom'));
  link(bot[0], prom[4]); link(bot[5], prom[9]);
  // stands stairs from the deck + north walk to the deck past the stands' ends
  link(top[1], node(STANDS.x0 - STANDS.stairW / 2, 61.6, 'stairs')); link(top[4], node(STANDS.x1 + STANDS.stairW / 2, 61.6, 'stairs'));
  link(north[4], top[0]); link(north[8], top[5]);
  // crossing the court when it's clear (people check for the player before using it)
  link(top[2], bot[2], 'court'); link(top[3], bot[3], 'court');
  // beach access + beach
  const beach = chain([-4, 20, 42, 70, 100, 120, 150, 175, 196, WORLD.w + 4].map((x) => node(x, 150, x < 0 || x > WORLD.w ? 'exit' : 'beach')));
  for (const ax of ACCESS) {
    const p = nearestNode(ax, promY(ax), (n) => n.tag === 'prom');
    const mid = node(ax, 140, 'access');
    link(p, mid); link(mid, nearestNode(ax, 150, (n) => n.tag === 'beach'));
  }
  void beach;
}

// ---------------------------------------------------------------- places to be
// Each spot: where to stand/sit, which way to face, what it's for.
export const SPOTS = [];
const spot = (kind, x, y, a, extra = {}) => SPOTS.push({ kind, x, y, a, taken: null, ...extra });
if (!FOREST) {
for (const b of BENCHES) {
  // one spot per seat (slot 0.. along +x / +y), each knowing its bench; a slot holds a sitter or stuff (spot.stuff)
  const along = Math.abs(Math.cos(b.a)) > 0.5, gap = b.len / b.seats;
  for (let i = 0; i < b.seats; i++) {
    const o = (i - (b.seats - 1) / 2) * gap;
    spot('bench', b.x + (along ? 0 : o) + Math.cos(b.a) * 0.15, b.y + (along ? o : 0) + Math.sin(b.a) * 0.15, b.a, { seatZ: 1.5, watch: b.kind === 'team', bench: b, slot: i, row: b.spots });
    b.spots.push(SPOTS[SPOTS.length - 1]);
  }
}
// (each tier of the stands is a row of seats like a bench's: row = the seats in it, slot = place along it)
for (let k = 0; k < STANDS.tiers; k++) {
  const row = [];
  for (let x = STANDS.x0 + 2; x < STANDS.x1 - 1; x += 3.4) { spot('stand', x, STANDS.front - (k + 0.5) * STANDS.depth + 0.25, Math.PI / 2, { seatZ: (k + 1) * STANDS.rise, tier: k, watch: true, slot: row.length, row }); row.push(SPOTS[SPOTS.length - 1]); }
}
for (let x = 66; x <= 160; x += 5.5) if (x < STANDS.x0 - 5 || x > STANDS.x1 + 5) spot('rail', x, 61.6, Math.PI / 2, { watch: true });
for (let y = 70; y <= 112; y += 5) { spot('rail', 59.8, y, 0, { watch: true }); spot('rail', 166.2, y, Math.PI, { watch: true }); }
for (let x = 70; x <= 156; x += 6) spot('rail', x, 122.6, -Math.PI / 2, { watch: true });
spot('kiosk', KIOSK.x1 + 1.6, 75, Math.PI); spot('kiosk', KIOSK.x1 + 1.6, 77.5, Math.PI);
spot('fountain', FOUNTAIN.x, FOUNTAIN.y + 1.7, -Math.PI / 2);
spot('pullup', 10.5, 102.4, -Math.PI / 2); spot('bars', 16.5, 109.8, 0);
for (const [x, y] of [[6, 110], [10, 113.5], [18, 99.5]]) spot('stretch', x, y, -Math.PI / 2 + Math.random());
for (const x of [14, 50, 72, 104, 140, 168, 190, 208]) spot('ocean', x, SHORE_Y - 3, Math.PI / 2);
for (const x of [25, 90, 150, 205]) spot('promview', x, promY(x) + 4.6, Math.PI / 2);
for (const [x, y] of PAVILION.tables) { spot('picnic', x - 1.2, y - 1.9, Math.PI / 2, { seatZ: 1.5, shelter: true }); spot('picnic', x + 1.2, y + 1.9, -Math.PI / 2, { seatZ: 1.5, shelter: true }); }
for (const [x, y] of [[186.5, 79], [198.5, 88], [192, 88.5]]) spot('shelter', x, y, Math.PI / 2, { shelter: true });
for (const [x, y] of [[KIOSK.x1 + 1.2, 71.5], [KIOSK.x1 + 1.2, 80.5]]) spot('shelter', x, y, 0, { shelter: true });
for (const [x, y] of [[36, 84], [44, 60], [150, 46.5], [96, 47]]) spot('photo', x, y, Math.random() * 6);
}
// the forgotten court (src/maps/forest/layout.js) builds its own colliders, walking network and spots
if (FOREST) {
  FX.buildForestWorld({
    box: (x0, y0, x1, y1, h, extra = {}) => COLLIDERS.push({ c: 0, x0, y0, x1, y1, h, ...extra }),
    circ: (x, y, r, h, extra = {}) => COLLIDERS.push({ c: 1, x, y, r, h, ...extra }),
    node, link, chain, spot, nearestNode, NODES,
  });
}

export const EXITS = NODES.filter((n) => n.tag === 'exit').map((n) => n.id);
