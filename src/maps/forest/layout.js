// The Forgotten Court: an old stone court in a clearing on a mountain ridge, decades out of use and
// most of the way back to forest. The ridge falls away to the east and south-east in a cliff; below
// it, a valley of forest, a river and a lake. A hiking trail comes down the ridge from the north,
// passes the clearing on its west side, sends a spur to the overlook and drops away south down
// stone steps. People here are hikers - the court is something they come across, not why they came.
//
// Everything is placed by hand (deterministic): this file is the map's composition. ground.js
// paints it, trees.js / props.js draw what stands on it, vista.js is the valley below.
// The court itself keeps the game's exact court (config.js COURT / HOOPS) so play is unchanged.
import { WORLD, COURT, PPF } from '../../config.js';

// ---------------------------------------------------------------- materials (extend world.js M)
// Physics only ever sees names the game already knows (ballctl REST, audio, particles): the stone
// court plays like concrete even under the moss; the forest floor plays like grass.
export const FM = { FLOOR: 14, MEADOW: 15, TRAIL: 16, SLAB: 17, STEP: 18, ROCK: 19, VOID: 20, LITTER: 21 };
export const FOREST_SURFACES = ['grass', 'grass', 'grass', 'concrete', 'concrete', 'concrete', 'grass', 'grass'];

// ---------------------------------------------------------------- shared noise
export function hash(x, y, s = 0) {
  let h = (x * 374761393 + y * 668265263 + s * 982451653) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}
export function vnoise(x, y, s) {
  const xi = Math.floor(x), yi = Math.floor(y), fx = x - xi, fy = y - yi;
  const u = fx * fx * (3 - 2 * fx), v = fy * fy * (3 - 2 * fy);
  const a = hash(xi, yi, s), b = hash(xi + 1, yi, s), c = hash(xi, yi + 1, s), d = hash(xi + 1, yi + 1, s);
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}
export const fbm = (x, y, s) => vnoise(x, y, s) * 0.55 + vnoise(x * 2.1, y * 2.1, s + 1) * 0.3 + vnoise(x * 4.3, y * 4.3, s + 2) * 0.15;
export function rng(seed = 1) { let s = seed >>> 0 || 1; return () => { s = (s + 0x6d2b79f5) >>> 0; let t = s; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

// ---------------------------------------------------------------- the cliff rim
// Ground is west / north of this line; beyond it the drop. Runs north -> south-west. The bulge at
// y 76-112 is the overlook promontory east of the court.
export const RIM = [
  [207, -8], [204, 12], [201, 30], [198, 46], [194, 60], [193, 72], [197, 80], [201, 90], [201, 101],
  [196, 111], [188, 120], [178, 128], [166, 134], [153, 140], [140, 147], [128, 154], [117, 162], [108, 172], [101, 182], [97, 196],
];
const segDist = (px, py, ax, ay, bx, by) => {
  const dx = bx - ax, dy = by - ay, L2 = dx * dx + dy * dy || 1;
  const t = Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / L2));
  return Math.hypot(px - ax - dx * t, py - ay - dy * t);
};
const VOID_POLY = [...RIM, [400, 196], [400, -8]];
function inPoly(x, y, poly) {
  let c = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [xi, yi] = poly[i], [xj, yj] = poly[j];
    if ((yi > y) !== (yj > y) && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) c = !c;
  }
  return c;
}
// signed distance to the rim in feet: > 0 on solid ground, < 0 over the drop (with a ragged, eroded
// edge from noise so it never reads as a drawn line)
export function rimSdfExact(x, y) {
  let d = 1e9;
  for (let i = 1; i < RIM.length; i++) d = Math.min(d, segDist(x, y, RIM[i - 1][0], RIM[i - 1][1], RIM[i][0], RIM[i][1]));
  return (inPoly(x, y, VOID_POLY) ? -d : d) + (fbm(x / 9, y / 9, 31) - 0.5) * 3.2;
}

// ---------------------------------------------------------------- trails
// [points], half-width (ft). The main trail comes down the ridge from the north, passes west of the
// clearing, branches to the overlook and descends south; a ridge path runs north along the cliff.
export const TRAILS = [
  { id: 'main', w: 2.3, pts: [[22, 6], [25, 22], [27, 38], [22, 54], [27, 70], [26, 86], [23, 100], [30, 114], [44, 124], [52, 134], [42, 148], [48, 162], [44, 176], [46, 192]] },
  { id: 'court', w: 1.8, pts: [[26, 86], [40, 88], [54, 91], [63, 91]] },
  { id: 'overlook', w: 1.9, pts: [[44, 124], [62, 127], [84, 127.5], [108, 128.5], [132, 128], [152, 125], [168, 118], [180, 110], [187, 103]] },
  { id: 'ridge', w: 1.6, pts: [[158, 64], [166, 54], [176, 46], [186, 36], [192, 22], [196, 6]] },
];
// stone steps where the trail is steep: [x, y, along-angle, count]
export const STEPS = [
  { pts: [[25, 22], [27, 38]], n: 6 },
  { pts: [[42, 148], [48, 162]], n: 5 },
  { pts: [[48, 162], [44, 176]], n: 5 },
  { pts: [[186, 36], [192, 22]], n: 5 },
];
export function trailDistExact(x, y) {
  let d = 1e9, w = 2;
  for (const T of TRAILS) for (let i = 1; i < T.pts.length; i++) {
    const s = segDist(x, y, T.pts[i - 1][0], T.pts[i - 1][1], T.pts[i][0], T.pts[i][1]) - T.w;
    if (s < d) { d = s; w = T.w; }
  }
  return { d, w };
}

// ---------------------------------------------------------------- the clearing and the court
export const CLEARING = { cx: 113, cy: 92, rx: 66, ry: 43 };
// the slabs cover the court and an old apron around it; the edge is eaten by the forest
export const SLAB_PAD = 4;
export { segDist, inPoly };
export function onSlabs(x, y) {
  const nx = Math.max(COURT.x - x, x - COURT.x - COURT.w, 0), ny = Math.max(COURT.y - y, y - COURT.y - COURT.h, 0);
  return Math.hypot(nx, ny) < SLAB_PAD - 1.6 + fbm(x / 6, y / 6, 41) * 2.6;
}
// how far the forest has taken the court back here (0 stone .. 1 covered): stronger at the edges,
// in drifts where seed and water collected, and near the big roots
export function reclaim(x, y) {
  const ex = Math.min(x - COURT.x, COURT.x + COURT.w - x), ey = Math.min(y - COURT.y, COURT.y + COURT.h - y);
  const edge = 1 - Math.min(1, Math.max(0, Math.min(ex, ey)) / 11);
  const drift = fbm(x / 13, y / 11, 47);
  let r = edge * 0.62 + (drift - 0.4) * 1.35;
  for (const t of TREES) if (t.big) { const d = Math.hypot(x - t.x, y - t.y); r += Math.max(0, 1 - d / (t.r * 1.5)) * 0.5; }
  return Math.max(0, Math.min(1, r));
}

// ---------------------------------------------------------------- trees
// type: oak (massive, broad), beech (smooth grey bark, mid), young (sapling under the big ones),
// pine (tall conifer), spruce (dense dark conifer), snag (dead, bare). h = trunk height to the
// canopy (ft), r = canopy radius (ft). lean pushes the crown (ft at the top).
export const TREES = [
  // north edge of the clearing (the wall's old shade trees) and the ridge forest behind
  { type: 'oak', x: 57, y: 52, h: 15, r: 15, big: true, lx: 2, ly: 1 },
  { type: 'beech', x: 84, y: 41, h: 15, r: 10 },
  { type: 'oak', x: 113, y: 46, h: 17, r: 14, big: true, lx: 0, ly: 1.5 },
  { type: 'pine', x: 137, y: 33, h: 27, r: 7 },
  { type: 'beech', x: 151, y: 50, h: 14, r: 10, lx: 1, ly: 1 },
  { type: 'young', x: 129, y: 55, h: 7, r: 4.5 },
  { type: 'young', x: 97, y: 53, h: 6, r: 4 },
  { type: 'spruce', x: 172, y: 42, h: 22, r: 7 },
  { type: 'pine', x: 189, y: 26, h: 25, r: 6 },
  { type: 'oak', x: 29, y: 35, h: 16, r: 13 },
  { type: 'beech', x: 8, y: 52, h: 13, r: 9 },
  { type: 'pine', x: 45, y: 27, h: 26, r: 6.5 },
  { type: 'spruce', x: 66, y: 27, h: 21, r: 7 },
  { type: 'beech', x: 98, y: 26, h: 14, r: 10 },
  { type: 'oak', x: 125, y: 20, h: 16, r: 13 },
  { type: 'spruce', x: 158, y: 24, h: 23, r: 7 },
  { type: 'snag', x: 75, y: 34, h: 13, r: 4 },
  { type: 'young', x: 143, y: 41, h: 6, r: 4 },
  { type: 'spruce', x: 12, y: 24, h: 21, r: 7 },
  // west: between the trail and the clearing, and the deep forest past the trail
  { type: 'oak', x: 42, y: 76, h: 15, r: 12, big: true, lx: 1.5, ly: 0 },
  { type: 'beech', x: 12, y: 96, h: 13, r: 9 },
  { type: 'pine', x: 6, y: 72, h: 24, r: 6 },
  { type: 'young', x: 50, y: 104, h: 6, r: 4 },
  { type: 'spruce', x: 37, y: 113, h: 20, r: 6.5 },
  { type: 'oak', x: 11, y: 132, h: 15, r: 12 },
  { type: 'snag', x: 16, y: 64, h: 11, r: 3 },
  { type: 'young', x: 35, y: 98, h: 5.5, r: 3.5 },
  // south of the clearing, toward the steps and the rim
  { type: 'beech', x: 64, y: 140, h: 13, r: 10 },
  { type: 'young', x: 88, y: 138, h: 6, r: 4 },
  { type: 'pine', x: 30, y: 156, h: 24, r: 6.5 },
  { type: 'oak', x: 74, y: 166, h: 15, r: 13 },
  { type: 'spruce', x: 18, y: 176, h: 21, r: 7 },
  { type: 'beech', x: 96, y: 155, h: 12, r: 8 },
  { type: 'young', x: 112, y: 142, h: 5.5, r: 3.5 },
  { type: 'pine', x: 58, y: 178, h: 22, r: 6 },
  // the cliff: a beech leaning out over the drop, small pines that grew from the rock
  { type: 'beech', x: 183, y: 66, h: 13, r: 9, lx: 4, ly: 1 },
  { type: 'pine', x: 176, y: 126, h: 14, r: 4.5, lx: 1.5, ly: 1 },
  { type: 'young', x: 193, y: 54, h: 5, r: 3.2, lx: 1, ly: 0 },
];
TREES.forEach((t, i) => { t.seed = 1000 + i * 97; t.lx ??= 0; t.ly ??= 0; t.trunkW = { oak: 2.6, beech: 1.6, young: 0.55, pine: 1.3, spruce: 1.2, snag: 1.1 }[t.type]; });

// ---------------------------------------------------------------- rocks, logs, ruins, furniture
export const BOULDERS = [
  { x: 71, y: 57, r: 2.6, moss: 0.7 }, { x: 44, y: 62, r: 3.2, moss: 0.8 }, { x: 165, y: 58, r: 2.2, moss: 0.5 },
  { x: 23, y: 120, r: 2.8, moss: 0.9 }, { x: 101, y: 136, r: 1.9, moss: 0.6 }, { x: 58, y: 152, r: 3.1, moss: 0.8 },
  { x: 154, y: 121, r: 1.7, moss: 0.4 }, { x: 140, y: 140, r: 2.0, moss: 0.3 }, { x: 33, y: 172, r: 2.4, moss: 0.7 },
  { x: 6, y: 112, r: 2.2, moss: 0.9 }, { x: 87, y: 151, r: 1.5, moss: 0.5 }, { x: 120, y: 34, r: 2.4, moss: 0.8 },
  // the overlook's seating rocks
  { x: 186, y: 99, r: 1.6, moss: 0.2, seat: true }, { x: 192, y: 112, r: 1.4, moss: 0.25, seat: true }, { x: 181, y: 117, r: 1.5, moss: 0.3, seat: true },
];
export const LOGS = [
  { x0: 36, y0: 138, x1: 51, y1: 145, r: 1.15, moss: 0.8, hollow: true },
  { x0: 146, y0: 30, x1: 162, y1: 36, r: 1.0, moss: 0.6 },
  { x0: 80, y0: 160, x1: 90, y1: 168, r: 0.8, moss: 0.9 },
];
// the old retaining wall behind the court's north end (dry stone, partly fallen)
export const WALL = [
  { x0: 84, x1: 103, y: 59.5, h: 2.6 }, { x0: 107, x1: 123, y: 59, h: 3.0 }, { x0: 127, x1: 140, y: 59.5, h: 2.2 },
];
export const RUBBLE = [[104.5, 61, 0.8], [105.8, 62.2, 0.6], [124.8, 61.2, 0.7], [141.5, 61.5, 0.9], [82.5, 61, 0.6]];
export const BENCH = { x: 115, y: 62.6, w: 7 };                         // weathered, facing the court
// the overlook railing (posts + two rails), with a section that has rotted through
export const RAIL = { pts: [], broken: [4] };      // (filled in below, once the rim is known: 2.3 ft in from the edge)
export const SIGN = { x: 47, y: 120.5, lines: ['RIDGE TRAIL', 'OVERLOOK  >', 'SUMMIT  ^'] };
export const MARKERS = [[24.6, 46], [30, 108.5], [47.5, 168], [178, 48]];    // blazes: painted posts
export const OLD_BALL = { x: 63.5, y: 118.4 };                            // flat, faded, half in the grass
export const CARVED = { tree: 2 };                                         // initials on the big oak by the bench

// ---------------------------------------------------------------- tall grass (grass.js, interactive)
export const GRASS_PATCHES = [
  [70, 124, 4.2], [150, 123, 3.6], [167, 96, 4.2], [175, 73, 3.8], [59, 109, 3.2], [93, 62.5, 2.6], [134, 63.5, 2.4],
  [187, 104, 2.4], [41, 99, 3.2], [112, 140, 4.4], [30, 128, 3.0], [165, 108, 2.6], [82, 140, 3.0], [124, 136, 3.4],
  [178, 58, 3.0], [16, 84, 3.4],
  // through the cracks, on the court itself (where the slabs are gone)
  [99, 75, 1.8], [129, 108, 2.0], [80, 112, 1.6], [152, 72, 2.0], [70, 70, 2.2],
];

// ---------------------------------------------------------------- per-foot material grid
let FIELD = null;
function fields() {
  if (FIELD) return FIELD;
  const W = WORLD.w + 1, H = WORLD.h + 1;
  const rim = new Float32Array(W * H), trail = new Float32Array(W * H);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { rim[y * W + x] = rimSdfExact(x, y); trail[y * W + x] = trailDistExact(x, y).d; }
  FIELD = { W, H, rim, trail };
  return FIELD;
}
const bilerp = (arr, W, H, x, y) => {
  const xi = Math.max(0, Math.min(W - 2, Math.floor(x))), yi = Math.max(0, Math.min(H - 2, Math.floor(y))), fx = Math.min(1, Math.max(0, x - xi)), fy = Math.min(1, Math.max(0, y - yi));
  const a = arr[yi * W + xi], b = arr[yi * W + xi + 1], c = arr[(yi + 1) * W + xi], d = arr[(yi + 1) * W + xi + 1];
  return a + (b - a) * fx + (c - a) * fy + (a - b - c + d) * fx * fy;
};
export const rimSdf = (x, y) => { const F = fields(); return bilerp(F.rim, F.W, F.H, x, y); };
export const trailDist = (x, y) => { const F = fields(); return bilerp(F.trail, F.W, F.H, x, y) + (vnoise(x / 2.2, y / 2.2, 53) - 0.5) * 1.1; };
export const inClearing = (x, y) => ((x - CLEARING.cx) / CLEARING.rx) ** 2 + ((y - CLEARING.cy) / CLEARING.ry) ** 2 < 0.8 + (fbm(x / 10, y / 10, 61) - 0.5) * 0.7;

export function materialFn(x, y) {
  const r = rimSdf(x, y);
  if (r < 0) return FM.VOID;
  if (x >= COURT.x - 3 && x <= COURT.x + COURT.w + 3 && y >= COURT.y - 3 && y <= COURT.y + COURT.h + 3) return FM.SLAB;   // (plays as stone)
  if (onSlabs(x, y)) return FM.SLAB;
  for (const s of STEPS) { const [a, b] = s.pts; if (segDist(x, y, a[0], a[1], b[0], b[1]) < 1.9) return FM.STEP; }
  if (trailDist(x, y) < 0) return FM.TRAIL;
  if (r < 3.2) return FM.ROCK;
  if (inClearing(x, y)) return FM.MEADOW;
  return vnoise(x / 7, y / 7, 71) > 0.62 ? FM.LITTER : FM.FLOOR;
}
export function rasterizeForest(scale) {
  const W = Math.ceil(WORLD.w * scale), H = Math.ceil(WORLD.h * scale);
  const map = new Uint8Array(W * H);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) map[y * W + x] = materialFn((x + 0.5) / scale, (y + 0.5) / scale);
  return { map, W, H, scale };
}

// ---------------------------------------------------------------- colliders, walking network, spots
// helpers come from world.js (box, circ, node, link, chain, spot, nearestNode) so the shapes are the
// same kind as the beach's: people and balls collide with them the same way.
export function buildForestWorld(H) {
  const { box, circ, node, link, chain, spot, nearestNode } = H;
  // the drop: a chain of invisible walls just inside the rim (balls too: h 30), and the railing
  for (let i = 1; i < RIM.length; i++) {
    const [ax, ay] = RIM[i - 1], [bx, by] = RIM[i];
    const L = Math.hypot(bx - ax, by - ay), n = Math.ceil(L / 2.5);
    for (let k = 0; k <= n; k++) {
      const s = k / n, x = ax + (bx - ax) * s, y = ay + (by - ay) * s;
      let nx = -(by - ay) / L, ny = (bx - ax) / L;                       // a normal; flip it to point inland
      if (inPoly(x + nx * 3, y + ny * 3, VOID_POLY)) { nx = -nx; ny = -ny; }
      circ(x + nx * 0.4, y + ny * 0.4, 1.6, 30, { rim: true });
    }
  }
  for (const t of TREES) circ(t.x, t.y, Math.max(0.35, t.trunkW * 0.5), t.h + 4, { tree: true });
  for (const b of BOULDERS) circ(b.x, b.y, b.r * 0.8, b.r * 1.1, { rock: true });
  for (const l of LOGS) { const n = Math.ceil(Math.hypot(l.x1 - l.x0, l.y1 - l.y0) / 1.6); for (let k = 0; k <= n; k++) circ(l.x0 + (l.x1 - l.x0) * (k / n), l.y0 + (l.y1 - l.y0) * (k / n), l.r, l.r * 1.6, { log: true }); }
  for (const w of WALL) box(w.x0, w.y - 0.8, w.x1, w.y + 0.8, w.h, { wall: true });
  box(BENCH.x - BENCH.w / 2, BENCH.y - 0.7, BENCH.x + BENCH.w / 2, BENCH.y + 0.7, 2.6, { bench: true });
  circ(SIGN.x, SIGN.y, 0.4, 6);
  for (const [x, y] of MARKERS) circ(x, y, 0.3, 3.5);
  // the walking network: trail nodes (tag 'trail'), clearing nodes ('park'), the court's edge ('deck'),
  // across the court ('court'), and where the trails leave the map ('exit')
  const ids = {};
  for (const T of TRAILS) {
    ids[T.id] = T.pts.map(([x, y], i) => {
      const off = x < 0 || x > WORLD.w || y < 0 || y > WORLD.h;
      const near = nearestNode(x, y);
      if (near >= 0 && Math.hypot(H.NODES[near].x - x, H.NODES[near].y - y) < 1.5) return near;     // shared junction
      return node(x, y, off || (i === 0 && T.id === 'main') || (i === T.pts.length - 1 && (T.id === 'main' || T.id === 'ridge')) ? 'exit' : 'trail');
    });
    chain(ids[T.id], 'trail');
  }
  // the court's edge (the slabs around it): watchers / people waiting stand here
  const xs = [62, 78, 100, 126, 148, 163];
  const top = chain(xs.map((x) => node(x, 63, 'deck')));
  const bot = chain(xs.map((x) => node(x, 119.5, 'deck')));
  const w = chain([top[0], node(62, 80, 'deck'), node(62, 100, 'deck'), bot[0]]);
  const e = chain([top[5], node(163.5, 80, 'deck'), node(164, 100, 'deck'), bot[5]]);
  void w; void e;
  link(top[2], bot[2], 'court'); link(top[3], bot[3], 'court');
  link(w[1] ?? top[0], ids.court[ids.court.length - 1]);
  link(bot[1], nearestNode(78, 127, (n) => n.tag === 'trail'));
  link(bot[4], nearestNode(152, 125, (n) => n.tag === 'trail'));
  link(top[5], ids.ridge[0]);
  // the overlook: out to the rail
  const ov = chain([nearestNode(180, 110, (n) => n.tag === 'trail'), node(188, 106, 'view'), node(190, 112, 'view')]);
  void ov;
  // places to be
  const seat = (x, y, a, extra) => spot('bench', x, y, a, { seatZ: 1.5, ...extra });
  for (const o of [-2.4, 0, 2.4]) seat(BENCH.x + o, BENCH.y - 0.2, Math.PI / 2, { watch: true });
  for (const b of BOULDERS) if (b.seat) spot('rock', b.x, b.y, 0.4, { seatZ: b.r * 0.9, view: true });
  for (const [x, y] of [[48, 123], [27, 109], [33, 60]]) spot('rest', x, y, Math.PI / 2);
  // at the rail, looking out (facing east / south-east)
  const R = RAIL.pts;
  for (let i = 1; i < R.length; i++) {
    if (RAIL.broken.includes(i)) continue;
    const [ax, ay] = R[i - 1], [bx, by] = R[i], mx = (ax + bx) / 2, my = (ay + by) / 2, L = Math.hypot(bx - ax, by - ay);
    const nx = (by - ay) / L, ny = -(bx - ax) / L;                 // outward (toward the drop)
    spot('overlook', mx - nx * 1.4, my - ny * 1.4, Math.atan2(ny, nx), { view: true });
  }
  // standing around the court's edge (the people who stop to watch, or wait for next)
  for (let x = 70; x <= 156; x += 7) { spot('rail', x, 62.8, Math.PI / 2, { watch: true }); spot('rail', x, 119.8, -Math.PI / 2, { watch: true }); }
  for (let y = 72; y <= 110; y += 7) { spot('rail', 61.8, y, 0, { watch: true }); spot('rail', 164.2, y, Math.PI, { watch: true }); }
  spot('sign', SIGN.x + 0.6, SIGN.y + 1.6, -Math.PI / 2);
  for (const [x, y] of [[188, 106], [44, 124], [172, 52], [24, 92]]) spot('photo', x, y, Math.random() * 6);
  // shelter from the rain: under the big trees
  for (const t of TREES) if (t.big) spot('shelter', t.x + 2.5, t.y + 3, Math.PI / 2, { shelter: true });
}

// the overlook railing: along the rim from the promontory's north side round to its south side, set back
// from the (eroded) edge so its posts stand on rock
{
  const pts = [];
  for (let i = 0; i <= 10; i++) {
    const s = i / 10, y0 = 84 + s * 40;
    // walk the rim polyline to the point at this height, then step inland until the edge is 2.3 ft away
    let px = 0, py = y0, nx = -1, ny = 0;
    for (let k = 1; k < RIM.length; k++) { const [ax, ay] = RIM[k - 1], [bx, by] = RIM[k]; if ((ay - y0) * (by - y0) <= 0 && ay !== by) { const u = (y0 - ay) / (by - ay); px = ax + (bx - ax) * u; const L = Math.hypot(bx - ax, by - ay); nx = -(by - ay) / L; ny = (bx - ax) / L; break; } }
    if (inPoly(px + nx * 3, py + ny * 3, VOID_POLY)) { nx = -nx; ny = -ny; }
    let x = px, y = py; for (let step = 0; step < 60 && rimSdfExact(x, y) < 2.3; step++) { x += nx * 0.2; y += ny * 0.2; }
    pts.push([+x.toFixed(2), +y.toFixed(2)]);
  }
  RAIL.pts.push(...pts);
}

// pixel helpers for drawing modules
export const F = (v) => Math.round(v * PPF);
