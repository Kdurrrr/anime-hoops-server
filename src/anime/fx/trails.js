// fx/trails.js - energy ribbons from the REAL position history of an athlete's body/feet/hand or a ball.
// Samples are taken by DISTANCE (one every `step` ft, interpolated when a frame covers several), so the ribbon is
// the same shape at 30, 60 or 144 fps; each sample ages on its own clock and the ribbon tapers to the oldest one.
//
//   const tr = fx.trail(athlete, { joint: 'body', cols: [core, inner, outer], width: 5, life: 0.3 })
//   tr.widthMul = k;   tr.stop();  (a stopped trail fades out, then frees itself)
// opts: joint ('body' 'chest' 'feet' 'hand' 'ball' ... or any anchor), step 0.3 ft, life 0.3 s, width 4 px (at full
//   speed), minSpeed 6, maxSpeed 24 (ft/s: width ramps between), taper 1.2, cols [core, inner, outer], add true
//   (additive), layer 'ground'|'air', breakAngle 1.0 rad (sharper turns tear the ribbon), breakPreset (particles
//   thrown along the old direction at a tear), breakN 6, rt (real-time clock), minWidth 0 (px even when slow)
import { Pool } from './pool.js';
import { line } from './raster.js';
import { anchorAt, pt, angDiff } from './util.js';

const CAP = 48;
export function createTrails(core) {
  const pool = new Pool(() => ({
    x: new Float32Array(CAP), y: new Float32Array(CAP), z: new Float32Array(CAP), age: new Float32Array(CAP), w: new Float32Array(CAP), brk: new Uint8Array(CAP),
    n: 0, src: null, joint: null, o: null, alive: false, lastDir: 0, hasDir: false, handle: null, sp: 0,
  }), 48);
  const P = pt();

  function push(t, x, y, z, w, brk) {
    if (t.n >= CAP) { t.x.copyWithin(0, 1); t.y.copyWithin(0, 1); t.z.copyWithin(0, 1); t.age.copyWithin(0, 1); t.w.copyWithin(0, 1); t.brk.copyWithin(0, 1); t.n--; }
    const i = t.n++;
    t.x[i] = x; t.y[i] = y; t.z[i] = z; t.age[i] = 0; t.w[i] = w; t.brk[i] = brk;
  }
  function dropOldest(t, k) {
    if (k <= 0) return;
    t.x.copyWithin(0, k, t.n); t.y.copyWithin(0, k, t.n); t.z.copyWithin(0, k, t.n); t.age.copyWithin(0, k, t.n); t.w.copyWithin(0, k, t.n); t.brk.copyWithin(0, k, t.n);
    t.n -= k;
  }
  function trail(src, opts = {}) {
    const t = pool.get();
    if (!t) return { stop() {}, widthMul: 1, alive: false };
    const o = { joint: 'body', step: 0.3, life: 0.3, width: 4, minSpeed: 6, maxSpeed: 24, taper: 1.2, cols: ['#ffffff', '#9fffcf', '#22e978'], add: true, layer: 'ground', breakAngle: 1.0, breakPreset: null, breakN: 6, rt: false, minWidth: 0, ...opts };
    t.src = src; t.joint = o.joint; t.o = o; t.n = 0; t.alive = true; t.hasDir = false; t.sp = 0;
    const h = { t, widthMul: 1, stop() { if (this.t) this.t.alive = false; }, get alive() { return !!this.t; } };
    t.handle = h;
    return h;
  }
  function update(dtR, dtS) {
    for (let i = pool.n - 1; i >= 0; i--) {
      const t = pool.items[i], o = t.o, d = o.rt ? dtR : dtS;
      if (d === 0) continue;
      let k = 0;
      for (let j = 0; j < t.n; j++) { t.age[j] += d; if (t.age[j] > o.life) k = j + 1; }
      dropOldest(t, k);
      if (t.alive && !anchorAt(t.src, t.joint, P)) t.alive = false;
      if (!t.alive) { if (t.n === 0) { if (t.handle) t.handle.t = null; t.src = null; pool.kill(i); } continue; }
      const sp = Math.hypot(P.vx, P.vy);
      t.sp = sp;
      const wk = Math.max(o.minWidth / (o.width || 1), Math.min(1, (sp - o.minSpeed) / Math.max(1, o.maxSpeed - o.minSpeed)));
      if (t.n === 0) { push(t, P.x, P.y, P.z, wk, 1); continue; }
      let lx = t.x[t.n - 1], ly = t.y[t.n - 1], lz = t.z[t.n - 1];
      let dist = Math.hypot(P.x - lx, P.y - ly);
      if (dist > 12) { push(t, P.x, P.y, P.z, wk, 1); t.hasDir = false; continue; }     // a teleport: no streak across
      let guard = 0;
      while (dist >= o.step && guard++ < 16) {
        const f = o.step / dist, nx = lx + (P.x - lx) * f, ny = ly + (P.y - ly) * f, nz = lz + (P.z - lz) * f;
        const dir = Math.atan2(ny - ly, nx - lx);
        let brk = 0;
        if (t.hasDir && Math.abs(angDiff(dir, t.lastDir)) > o.breakAngle && sp > o.minSpeed) {
          brk = 1;
          if (o.breakPreset && core.fx) core.fx.burst(o.breakPreset, lx, ly, lz, { n: o.breakN, dir: t.lastDir, spread: 0.9, vx: Math.cos(t.lastDir) * sp * 0.4, vy: Math.sin(t.lastDir) * sp * 0.4, rt: o.rt });
        }
        t.lastDir = dir; t.hasDir = true;
        push(t, nx, ny, nz, wk, brk);
        lx = nx; ly = ny; lz = nz; dist = Math.hypot(P.x - lx, P.y - ly);
      }
    }
  }
  // ctx in camera transform
  function draw(c, layer) {
    if (!core.Q.trails) return;
    const PPF = core.PPF, HZ = core.HZ, nl = core.Q.budget.trailLayers;
    for (let i = 0; i < pool.n; i++) {
      const t = pool.items[i], o = t.o;
      if ((o.layer === 'air') !== (layer === 'air') || t.n < 1) continue;
      const wm = (t.handle ? t.handle.widthMul : 1) * o.width;
      if (wm <= 0) continue;
      const live = t.alive && anchorAt(t.src, t.joint, P);
      c.globalCompositeOperation = o.add ? 'lighter' : 'source-over';
      // passes: outer (wide, faint), inner, core (thin, bright)
      for (let pass = 3 - nl; pass < 3; pass++) {
        c.fillStyle = o.cols[2 - pass] || o.cols[o.cols.length - 1];
        let px = t.x[0] * PPF, py = (t.y[0] - t.z[0] * HZ) * PPF;
        const last = live ? t.n : t.n - 1;
        for (let j = 1; j <= last; j++) {
          const head = j === t.n;
          const x = head ? P.x : t.x[j], y = head ? P.y : t.y[j], z = head ? P.z : t.z[j];
          const X = x * PPF, Y = (y - z * HZ) * PPF;
          if (!head && t.brk[j]) { px = X; py = Y; continue; }
          const age = head ? 0 : t.age[j], k = 1 - age / o.life;
          if (k <= 0) { px = X; py = Y; continue; }
          const ww = wm * (head ? t.w[t.n - 1] : t.w[j]) * k ** o.taper;
          const w = pass === 0 ? ww + 2 : pass === 1 ? ww : ww - 2;
          if (w < (pass === 2 ? 1 : 0.6)) { px = X; py = Y; continue; }
          c.globalAlpha = Math.round((pass === 0 ? 0.45 * k : pass === 1 ? Math.sqrt(k) : 1) * 8) / 8;
          line(c, px, py, X, Y, Math.max(1, Math.round(w)));
          px = X; py = Y;
        }
      }
      c.globalAlpha = 1; c.globalCompositeOperation = 'source-over';
    }
  }
  return { trail, update, draw, get count() { return pool.n; }, clear() { for (let i = 0; i < pool.n; i++) { const t = pool.items[i]; if (t.handle) t.handle.t = null; t.src = null; } pool.clear(); } };
}
