// Paths that go around things. The walking network (world.js NODES, nav.js route) knows the big picture -
// the sidewalks, the crosswalks, the stairs up the stands - but not the bench, the bin or the lamp post
// between a person and the node they're walking to. This is the small picture: a 0.5 ft occupancy grid
// built once from world.js COLLIDERS (grown by a body's radius), the sea past SHORE_Y, and a dynamic layer
// for things people put down (their bags on the floor). Both maps build theirs the same way.
//   los(a, b)              a clear straight walk from a to b?
//   planPath(a, b, opts)   points from a to b around everything (A* + string-pulling), or null
//   blockedAt(x, y)        is this spot taken by something solid?
//   setDynamic(key, x, y, r) / clearDynamic(key)   a thing on the floor people walk round
import { COLLIDERS, materialAt, SURFACE_NAME } from './world.js';
import { WORLD, SHORE_Y } from './config.js';

const CELL = 0.5, BODY = 0.85;          // feet per cell, how far a body keeps its centre from anything solid
const COST = { court: 1.15, concrete: 1, pavers: 1, asphalt: 1, wood: 1, rubber: 1.05, grass: 1.3, sand: 1.6 };
let G = null;

function build() {
  const W = Math.ceil(WORLD.w / CELL), H = Math.ceil(WORLD.h / CELL);
  const block = new Uint8Array(W * H), cost = new Float32Array(W * H), dyn = new Uint8Array(W * H);
  const mark = (x0, y0, x1, y1, inside) => {
    const i0 = Math.max(0, Math.floor(x0 / CELL)), i1 = Math.min(W - 1, Math.ceil(x1 / CELL));
    const j0 = Math.max(0, Math.floor(y0 / CELL)), j1 = Math.min(H - 1, Math.ceil(y1 / CELL));
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) if (inside((i + 0.5) * CELL, (j + 0.5) * CELL)) block[j * W + i] = 1;
  };
  for (const c of COLLIDERS) {
    if (c.c === 1) { const r = c.r + BODY; mark(c.x - r, c.y - r, c.x + r, c.y + r, (x, y) => (x - c.x) ** 2 + (y - c.y) ** 2 <= r * r); }
    else mark(c.x0 - BODY, c.y0 - BODY, c.x1 + BODY, c.y1 + BODY, (x, y) => {
      const dx = Math.max(c.x0 - x, 0, x - c.x1), dy = Math.max(c.y0 - y, 0, y - c.y1);
      return dx * dx + dy * dy <= BODY * BODY;
    });
  }
  for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) {
    const x = (i + 0.5) * CELL, y = (j + 0.5) * CELL, k = j * W + i;
    const s = SURFACE_NAME[materialAt(x, y)];
    if (y > SHORE_Y - 0.5 || s === 'water') block[k] = 1;
    cost[k] = COST[s] ?? 1.1;
  }
  G = { W, H, block, cost, dyn, things: new Map() };
  return G;
}
export const navGrid = () => G || build();

const cellOf = (x, y) => [Math.floor(x / CELL), Math.floor(y / CELL)];
function solid(g, i, j) { if (i < 0 || j < 0 || i >= g.W || j >= g.H) return true; const k = j * g.W + i; return g.block[k] === 1 || g.dyn[k] > 0; }
export function blockedAt(x, y) { const g = navGrid(), [i, j] = cellOf(x, y); return solid(g, i, j); }

// a straight walk: every cell the segment passes is clear (cells within `free` feet of either end don't
// count - a seat sits inside its own bench's footprint, and you start wherever you are)
export function los(a, b, free = 0.9) {
  const g = navGrid(), d = Math.hypot(b.x - a.x, b.y - a.y), n = Math.max(1, Math.ceil(d / (CELL * 0.5)));
  for (let s = 0; s <= n; s++) {
    const t = s / n, x = a.x + (b.x - a.x) * t, y = a.y + (b.y - a.y) * t;
    if (t * d < free || (1 - t) * d < free) continue;
    const [i, j] = cellOf(x, y);
    if (solid(g, i, j)) return false;
  }
  return true;
}

// the nearest clear cell to a point (within maxR feet), as a point at the cell's centre
function nearestFree(g, x, y, maxR = 4) {
  const [ci, cj] = cellOf(x, y); if (!solid(g, ci, cj)) return { x, y, i: ci, j: cj };
  const R = Math.ceil(maxR / CELL);
  for (let r = 1; r <= R; r++) for (let dj = -r; dj <= r; dj++) for (let di = -r; di <= r; di++) {
    if (Math.max(Math.abs(di), Math.abs(dj)) !== r) continue;
    const i = ci + di, j = cj + dj; if (!solid(g, i, j)) return { x: (i + 0.5) * CELL, y: (j + 0.5) * CELL, i, j };
  }
  return null;
}

// A* over the grid (8 neighbours, no corner cutting), then pulled tight. opts.avoidCourt: the court costs
// a lot (somebody's playing on it). Returns [{ x, y }, ...] ending at b, or null when there's no way.
let heapK, heapF, heapN;
export function planPath(a, b, { avoidCourt = false, budget = 200000 } = {}) {
  if (los(a, b)) return [{ x: b.x, y: b.y }];
  const g = navGrid(), W = g.W;
  const s = nearestFree(g, a.x, a.y), e = nearestFree(g, b.x, b.y);
  if (!s || !e) return null;
  const N = W * g.H;
  if (!heapK || heapK.length < N) { heapK = new Int32Array(N); heapF = new Float32Array(N); heapN = 0; }
  const gs = new Float32Array(N).fill(Infinity), from = new Int32Array(N).fill(-1), closed = new Uint8Array(N);
  const start = s.j * W + s.i, goal = e.j * W + e.i;
  const hx = (k) => { const i = k % W, j = (k / W) | 0, dx = Math.abs(i - e.i), dy = Math.abs(j - e.j); return (Math.max(dx, dy) + 0.414 * Math.min(dx, dy)) * CELL * 1.25; };          // (a touch greedy: quick, near-shortest)
  heapN = 0;
  const push = (k, f) => { let n = heapN++; while (n > 0) { const p = (n - 1) >> 1; if (heapF[p] <= f) break; heapK[n] = heapK[p]; heapF[n] = heapF[p]; n = p; } heapK[n] = k; heapF[n] = f; };
  const pop = () => { const top = heapK[0], lk = heapK[--heapN], lf = heapF[heapN]; let n = 0; for (;;) { let c = 2 * n + 1; if (c >= heapN) break; if (c + 1 < heapN && heapF[c + 1] < heapF[c]) c++; if (heapF[c] >= lf) break; heapK[n] = heapK[c]; heapF[n] = heapF[c]; n = c; } heapK[n] = lk; heapF[n] = lf; return top; };
  gs[start] = 0; push(start, hx(start));
  const courtK = avoidCourt ? 4 : 1;
  let found = false, used = 0;
  while (heapN > 0 && used++ < budget) {
    const k = pop(); if (closed[k]) continue; closed[k] = 1;
    if (k === goal) { found = true; break; }
    const i = k % W, j = (k / W) | 0;
    for (let dj = -1; dj <= 1; dj++) for (let di = -1; di <= 1; di++) {
      if (!di && !dj) continue;
      const ni = i + di, nj = j + dj; if (solid(g, ni, nj)) continue;
      if (di && dj && (solid(g, i + di, j) || solid(g, i, j + dj))) continue;          // (no squeezing past a corner)
      const nk = nj * W + ni; if (closed[nk]) continue;
      let c = g.cost[nk]; if (avoidCourt && c === COST.court) c *= courtK;
      const ng = gs[k] + (di && dj ? 1.414 : 1) * CELL * c;
      if (ng < gs[nk]) { gs[nk] = ng; from[nk] = k; push(nk, ng + hx(nk)); }
    }
  }
  if (!found) return null;
  const cells = [];
  for (let k = goal; k >= 0; k = from[k]) { cells.push({ x: ((k % W) + 0.5) * CELL, y: (((k / W) | 0) + 0.5) * CELL }); if (k === start) break; }
  cells.reverse();
  // pull it tight: from each point, the furthest point you can walk to in a straight line
  const out = []; let cur = { x: a.x, y: a.y }, idx = 0;
  while (idx < cells.length - 1) {
    let far = idx + 1;
    for (let q = cells.length - 1; q > idx + 1; q--) if (los(cur, cells[q], 0.3)) { far = q; break; }
    out.push(cells[far]); cur = cells[far]; idx = far;
  }
  if (!out.length || Math.hypot(out[out.length - 1].x - b.x, out[out.length - 1].y - b.y) > 0.01) out.push({ x: b.x, y: b.y });
  return out;
}

// Mend a route (a list of points, e.g. the walking network's): any leg you can't walk straight gets a way
// round. Legs marked `stairs` are left alone (the climb up the stands is its own business).
export function mendRoute(from, pts, opts = {}) {
  const out = [], g = navGrid(); let cur = from;
  for (let k = 0; k < pts.length; k++) {
    let p = pts[k];
    // (a waypoint on the way - not where they're going - that sits right against something: the nearest clear spot instead)
    if (k < pts.length - 1 && !p.stairs && blockedAt(p.x, p.y)) { const f = nearestFree(g, p.x, p.y, 3); if (f) p = { ...p, x: f.x, y: f.y }; }
    if (!p.stairs && !los(cur, p)) {
      const way = planPath(cur, p, opts);
      if (way) for (const q of way.slice(0, -1)) out.push({ x: q.x, y: q.y, tag: p.tag || '' });
    }
    out.push(p); cur = p;
  }
  return out;
}

// things on the floor (a bag, a cooler): people walk round them
export function setDynamic(key, x, y, r = 0.6) {
  const g = navGrid(); clearDynamic(key);
  const cells = [], R = r + BODY * 0.7, [i0, j0] = cellOf(x - R, y - R), [i1, j1] = cellOf(x + R, y + R);
  for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
    if (i < 0 || j < 0 || i >= g.W || j >= g.H) continue;
    if (((i + 0.5) * CELL - x) ** 2 + ((j + 0.5) * CELL - y) ** 2 > R * R) continue;
    const k = j * g.W + i; g.dyn[k]++; cells.push(k);
  }
  g.things.set(key, cells);
}
export function clearDynamic(key) { const g = navGrid(), cells = g.things.get(key); if (!cells) return; for (const k of cells) g.dyn[k] = Math.max(0, g.dyn[k] - 1); g.things.delete(key); }
