// fx/afterimage.js - athlete silhouettes: one athlete drawn by the engine's own drawPlayers into a small canvas, then
// tinted ('source-in'). Used for afterimages (here), the outline energy (outline.js) and impact frames (impact.js).
//
//   fx.afterimage(p, col, opts)            snapshot now: a ghost that fades where the athlete is this frame
//   fx.afterimages(p, opts) -> handle      follow: ghosts while fast; handle.stop(), handle.on = false to pause
// opts: life 0.25 s, alpha 0.5, add false ('lighter' ghosts), every 0.05 s (follow), minSpeed 12 ft/s (follow),
//   dx / dy (feet: the ghost drawn displaced, e.g. a false silhouette in the faked direction),
//   col '#7fe8ff', replaceEngine true (follow: hides the engine's stick-figure ghosts on that athlete, P17), rt
// Each snapshot costs ~0.3 ms: the quality budget caps canvases (4/8/14) and snapshots per frame (1/2/3).
import { Pool } from './pool.js';

export const SIL_W = 64, SIL_H = 96, SIL_FOOT = 84;
const mk = () => { const c = document.createElement('canvas'); c.width = SIL_W; c.height = SIL_H; const x = c.getContext('2d'); x.imageSmoothingEnabled = false; return x; };

export function createSilhouettes(core) {
  const proxies = new WeakMap();
  // a draw-only stand-in: everything reads through to the real athlete, minus the engine's ghosts and the contact
  // shadow (drawn at baseZ, pushed far off the little canvas)
  function proxy(p) { let q = proxies.get(p); if (!q) { q = Object.create(p); q.ghosts = null; q.baseZ = -500; proxies.set(p, q); } return q; }
  const cam = { x: 0, y: 0 };
  // draw p into x (a SIL_W x SIL_H context), tinted col; returns false if it can't be drawn. Writes the box's world
  // pixel origin to out.x/out.y
  function render(x, p, col, out) {
    if (!p || !p.J || !p.J.hip || !core.drawPlayers) return false;
    cam.x = Math.round(p.pos.x * core.PPF) - (SIL_W >> 1); cam.y = Math.round(p.pos.y * core.PPF) - SIL_FOOT;
    x.globalCompositeOperation = 'source-over'; x.globalAlpha = 1; x.setTransform(1, 0, 0, 1, 0, 0);
    x.clearRect(0, 0, SIL_W, SIL_H);
    core.drawPlayers(x, [proxy(p)], cam);
    x.setTransform(1, 0, 0, 1, 0, 0);
    if (col) { x.globalCompositeOperation = 'source-in'; x.fillStyle = col; x.fillRect(0, 0, SIL_W, SIL_H); x.globalCompositeOperation = 'source-over'; }
    out.x = cam.x; out.y = cam.y;
    return true;
  }
  // a second tint of the same silhouette (x already holds a silhouette): copy into y, tinted
  function retint(src, dst, col) {
    dst.globalCompositeOperation = 'copy'; dst.drawImage(src.canvas, 0, 0);
    dst.globalCompositeOperation = 'source-in'; dst.fillStyle = col; dst.fillRect(0, 0, SIL_W, SIL_H);
    dst.globalCompositeOperation = 'source-over';
  }
  return { render, retint, proxy, mk };
}

export function createAfterimages(core, sil) {
  const pool = new Pool(() => ({ x: mk(), ox: 0, oy: 0, age: 0, life: 0.25, a0: 0.5, add: false, owner: null, rt: false }), 14);
  const followers = [];
  let snapsThisFrame = 0;
  const o2 = { x: 0, y: 0 };

  function afterimage(p, col = '#7fe8ff', o = {}) {
    if (!core.Q.afterimages || snapsThisFrame >= core.Q.budget.snapsPerFrame) return false;
    pool.setCap(core.Q.budget.afterimages);
    let g = pool.get();
    if (!g) {
      // full: recycle the oldest ghost
      let oi = 0; for (let i = 1; i < pool.n; i++) if (pool.items[i].age / pool.items[i].life > pool.items[oi].age / pool.items[oi].life) oi = i;
      if (!pool.n) return false;
      g = pool.items[oi];
    }
    if (!sil.render(g.x, p, col, o2)) { return false; }
    snapsThisFrame++;
    g.ox = o2.x + Math.round((o.dx || 0) * core.PPF); g.oy = o2.y + Math.round((o.dy || 0) * core.PPF); g.age = 0; g.life = o.life || 0.25; g.a0 = o.alpha ?? 0.5; g.add = !!o.add; g.owner = p; g.rt = !!o.rt;
    return true;
  }
  function afterimages(p, o = {}) {
    const f = { p, o: { every: 0.05, minSpeed: 12, col: '#7fe8ff', replaceEngine: true, ...o }, t: 0, on: true, alive: true, stop() { this.alive = false; } };
    followers.push(f);
    return f;
  }
  function update(dtR, dtS) {
    snapsThisFrame = 0;
    for (let i = pool.n - 1; i >= 0; i--) {
      const g = pool.items[i], d = g.rt ? dtR : dtS;
      g.age += d;
      if (g.age >= g.life) { g.owner = null; pool.kill(i); }
    }
    for (let i = followers.length - 1; i >= 0; i--) {
      const f = followers[i];
      if (!f.alive) { followers.splice(i, 1); continue; }
      const d = f.o.rt ? dtR : dtS;
      if (!f.on || d === 0) continue;
      const v = f.p.vel, sp = v ? Math.hypot(v.x, v.y) : 0;
      f.t -= d;
      if (sp >= f.o.minSpeed && f.t <= 0 && afterimage(f.p, f.o.col, f.o)) f.t = f.o.every;
    }
  }
  // the engine's own ghosts (draw-player recordGhosts) on athletes we follow: cleared just before they'd be drawn
  function suppressEngine() { for (const f of followers) if (f.on && f.o.replaceEngine && f.p.ghosts) f.p.ghosts.length = 0; }
  // ctx in camera transform; rigs = the athletes of the group being drawn (null = everyone)
  function draw(c, rigs) {
    let any = false;
    for (let i = 0; i < pool.n; i++) {
      const g = pool.items[i];
      if (rigs && rigs.indexOf(g.owner) < 0) continue;
      const k = 1 - g.age / g.life, a = Math.round(g.a0 * k * k * 8) / 8;     // oldest fades first and fastest
      if (a <= 0) continue;
      any = true;
      c.globalCompositeOperation = g.add ? 'lighter' : 'source-over';
      c.globalAlpha = a;
      c.drawImage(g.x.canvas, g.ox, g.oy);
    }
    if (any) { c.globalAlpha = 1; c.globalCompositeOperation = 'source-over'; }
  }
  return { afterimage, afterimages, update, draw, suppressEngine, get count() { return pool.n; }, clear() { pool.clear(); followers.length = 0; } };
}
