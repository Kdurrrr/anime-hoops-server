// fx/glow.js - light, the pixel way: dithered concentric discs (Bayer 4x4 densities, no gradients, no blur) drawn
// into the page's light buffer `lctx`, which main.js adds ('lighter') over the world after the air layer.
//
//   fx.glow(x, y, z, { r: 2, col, k: 1, life: 0.25, squash: 1, curve: 'spikeFade', rt })   a timed light (flashes)
//   glowDisc(c, X, Y, rx, ry, col, k)        immediate (aura floor light, ctx = lctx in camera transform)
// Draw timed glows only from world layers (ground/under/over/air): the buffer is composited before 'screen'.
import { Pool } from './pool.js';
import { pattern, disc, darken } from './raster.js';
import { curve, at } from './curves.js';

// (radius fraction, density, brightness) rings, outside in: additive light is built from DIM tones at high density
// (a soft lift of the floor), not sparse full-bright dots
const LV = [[1, 0.5, 0.22], [0.68, 0.75, 0.42], [0.38, 1, 0.7]];
const tones = new Map();
const toneOf = (col, i) => { let t = tones.get(col); if (!t) tones.set(col, t = LV.map((l) => darken(col, 1 - l[2]))); return t[i]; };
export function glowDisc(c, X, Y, rx, ry, col, k) {
  if (k <= 0.02 || rx < 1) return;
  for (let i = 0; i < 3; i++) {
    const f = pattern(toneOf(col, i), Math.min(1, LV[i][1] * (0.35 + 0.65 * k)) * Math.min(1, k * 2.2));
    if (!f) continue;
    c.fillStyle = f;
    disc(c, X, Y, rx * LV[i][0], ry * LV[i][0]);
  }
}
export function createGlow(core) {
  const pool = new Pool(() => ({ x: 0, y: 0, z: 0, r: 2, col: '#fff', k: 1, life: 0.25, age: 0, sq: 1, c: null, rt: false }), 48);
  const C = new Map();
  function glow(x, y, z = 0, o = {}) {
    if (!core.Q.budget.glow) return null;
    const g = pool.get();
    if (!g) return null;
    g.x = x; g.y = y; g.z = z; g.r = o.r ?? 2; g.col = o.col || '#ffffff'; g.k = o.k ?? 1; g.life = o.life ?? 0.25; g.age = 0;
    g.sq = o.squash ?? (z < 0.3 ? 0.6 : 1); g.rt = !!o.rt;
    const cn = o.curve || 'spikeFade'; g.c = C.get(cn) || (C.set(cn, curve(cn)), C.get(cn));
    if (core.Q.reducedFlash) g.k *= 0.5;
    return g;
  }
  function update(dtR, dtS) {
    for (let i = pool.n - 1; i >= 0; i--) { const g = pool.items[i]; g.age += g.rt ? dtR : dtS; if (g.age >= g.life) pool.kill(i); }
  }
  // into the light buffer, camera transform
  function draw(l) {
    if (!pool.n || !l) return;
    const PPF = core.PPF;
    for (let i = 0; i < pool.n; i++) {
      const g = pool.items[i], k = g.k * at(g.c, g.age / g.life);
      glowDisc(l, Math.round(g.x * PPF), Math.round((g.y - g.z * core.HZ) * PPF), g.r * PPF, g.r * PPF * g.sq, g.col, k);
    }
  }
  return { glow, update, draw, get count() { return pool.n; }, clear() { pool.clear(); } };
}
