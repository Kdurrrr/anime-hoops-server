// Static collision: circles + boxes in a uniform grid. People are circles that get pushed
// out of anything solid; balls also check the collider's height so they fly over benches.
import { WORLD } from './config.js';
import { COLLIDERS } from './world.js';

const CELL = 8;
const GW = Math.ceil((WORLD.w + 20) / CELL), GH = Math.ceil((WORLD.h + 20) / CELL);
const cells = Array.from({ length: GW * GH }, () => []);
const ci = (x) => Math.max(0, Math.min(GW - 1, Math.floor((x + 10) / CELL)));
const cj = (y) => Math.max(0, Math.min(GH - 1, Math.floor((y + 10) / CELL)));

function index(list) {
  for (const c of list) {
    const x0 = c.c ? c.x - c.r : c.x0, x1 = c.c ? c.x + c.r : c.x1, y0 = c.c ? c.y - c.r : c.y0, y1 = c.c ? c.y + c.r : c.y1;
    for (let j = cj(y0); j <= cj(y1); j++) for (let i = ci(x0); i <= ci(x1); i++) cells[j * GW + i].push(c);
  }
}
index(COLLIDERS);
// (anime-01) another game on this engine brings its own solid world: the anime game (src/anime) plays in an
// arena, not the park, so the park's benches, stands and palms mustn't stand invisible round its court. The
// street game never calls this: its grid is the park's COLLIDERS, built once at load, as before.
export function setColliders(list) { for (const c of cells) c.length = 0; index(list); }

function near(x, y, r) {
  const out = new Set();
  for (let j = cj(y - r); j <= cj(y + r); j++) for (let i = ci(x - r); i <= ci(x + r); i++) for (const c of cells[j * GW + i]) out.add(c);
  return out;
}

// Push a circle out of solids. `skip(c)` lets callers ignore some (e.g. people walking the stands).
export function resolveCircle(x, y, r, skip) {
  let hit = null, nx = 0, ny = 0;
  for (let pass = 0; pass < 2; pass++) {
    for (const c of near(x, y, r + 1)) {
      if (skip && skip(c)) continue;
      if (c.c) {
        const dx = x - c.x, dy = y - c.y, d = Math.hypot(dx, dy), m = r + c.r;
        if (d < m && d > 1e-6) { x = c.x + (dx / d) * m; y = c.y + (dy / d) * m; hit = c; nx = dx / d; ny = dy / d; }
      } else {
        const qx = Math.max(c.x0, Math.min(x, c.x1)), qy = Math.max(c.y0, Math.min(y, c.y1));
        const dx = x - qx, dy = y - qy, d = Math.hypot(dx, dy);
        if (d < r) {
          if (d > 1e-6) { x = qx + (dx / d) * r; y = qy + (dy / d) * r; nx = dx / d; ny = dy / d; }
          else {
            // centre inside the box: leave by the nearest side
            const L = x - c.x0, Rr = c.x1 - x, T = y - c.y0, B = c.y1 - y, m = Math.min(L, Rr, T, B);
            if (m === L) { x = c.x0 - r; nx = -1; ny = 0; } else if (m === Rr) { x = c.x1 + r; nx = 1; ny = 0; } else if (m === T) { y = c.y0 - r; nx = 0; ny = -1; } else { y = c.y1 + r; nx = 0; ny = 1; }
          }
          hit = c;
        }
      }
    }
  }
  return { x, y, hit, nx, ny };
}

// Is a straight line between two points blocked (for people deciding to cut across)?
export function blocked(x0, y0, x1, y1, r, skip) {
  const n = Math.ceil(Math.hypot(x1 - x0, y1 - y0) / 1.5);
  for (let i = 1; i < n; i++) {
    const x = x0 + ((x1 - x0) * i) / n, y = y0 + ((y1 - y0) * i) / n;
    const res = resolveCircle(x, y, r, skip);
    if (res.hit) return true;
  }
  return false;
}

// Ball vs static world: bounce off anything taller than the ball's bottom.
export function collideBall(b, R, restitution = 0.6) {
  let hit = false;
  for (const c of near(b.x, b.y, R + 1)) {
    if (b.z - R > c.h) continue;
    if (c.c) {
      const dx = b.x - c.x, dy = b.y - c.y, d = Math.hypot(dx, dy), m = R + c.r;
      if (d < m && d > 1e-6) {
        const nx = dx / d, ny = dy / d;
        b.x = c.x + nx * m; b.y = c.y + ny * m;
        const vn = b.vx * nx + b.vy * ny;
        if (vn < 0) { b.vx -= (1 + restitution) * vn * nx; b.vy -= (1 + restitution) * vn * ny; hit = Math.max(hit || 0, -vn); }
      }
    } else {
      const qx = Math.max(c.x0, Math.min(b.x, c.x1)), qy = Math.max(c.y0, Math.min(b.y, c.y1));
      const dx = b.x - qx, dy = b.y - qy, d = Math.hypot(dx, dy);
      if (d < R) {
        // ball dropping onto a low top (bench, planter wall): land on it instead of bouncing sideways
        if (b.z - R > c.h - 0.5 && b.vz < 0) { b.z = c.h + R; b.vz = -b.vz * restitution; hit = Math.max(hit || 0, 1); continue; }
        const nx = d > 1e-6 ? dx / d : 0, ny = d > 1e-6 ? dy / d : -1;
        b.x = qx + nx * R; b.y = qy + ny * R;
        const vn = b.vx * nx + b.vy * ny;
        if (vn < 0) { b.vx -= (1 + restitution) * vn * nx; b.vy -= (1 + restitution) * vn * ny; hit = Math.max(hit || 0, -vn); }
      }
    }
  }
  return hit;
}
