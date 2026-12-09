// fx/shot/index.js - the made-shot wave's presentation (lead; the user's request 2026-12-05): installShotFx(anime)
// listens to the play bus and, for every `play:shot.impact` event (play/shotwave.js), draws
//   - on the rim: a lightning strike from above the screen into the net - a thin jagged path with forks, a white-hot
//     core in a glow of his Style's colour, redrawn every few frames so it crackles - a flare and sparks where it
//     lands, wind rings and streaks blown out along the floor, a spiral up the net, and a two-frame blink of the view
//   - on the shooter: short arcs crawling over him, and a flare ring at his feet out to the gust's radius
// (the user's calls, 2026-12-05: no wind spirit, no cartoon bolt icon: real lightning)
// and plays a whoosh. Presentation only: nothing here is read by the sim; the knockback is the sim's (the event).
//
// Pixel art only: every shape is whole-pixel fillRect spans and stamps (fx/raster.js), translucency is a Bayer
// dither, there are no curves, gradients or filters. Sizes are in feet times PPF, so the pixels are the game's own.
// Determinism: every random choice comes from the event's seed (fx/prng.js); the same id never draws twice.
//
//   const shot = installShotFx(anime, { fx })     // fx/index.js does this on install; it is anime.fx.shot
//   shot.test({ cls: 'three', style: 'flash' })   // a synthetic event at the player and his hoop (the lab, the lead)
import { PPF as PPF0, HZ as HZ0 } from '../../../config.js';
import { prng, seedOf } from '../prng.js';
import { dunkQ } from '../quality.js';
import { defineSfx, playSfx } from '../sfx.js';
import { variantFor } from '../dunk/variants.js';
import { ring as ringPx, pattern, line as linePx } from '../raster.js';

const TAU = Math.PI * 2, GSQ = 0.8;
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const easeOut = (t) => { t = clamp(t, 0, 1); return 1 - (1 - t) * (1 - t) * (1 - t); };
const sstep = (t) => { t = clamp(t, 0, 1); return t * t * (3 - 2 * t); };

// per class: how long it lives (s), the wind streaks and extra rings on the floor, the strike's forks and core
// thickness (px), the arcs on the shooter, the sparks and flare (px) where it lands, the view's blink (alpha)
export const SHOT_FX = Object.freeze({
  mid:   { life: 0.8, streaks: 8,  rings: 1, forks: 1, thick: 1, arcs: 3, sparks: 8,  flare: 5, flash: 0 },
  three: { life: 0.9, streaks: 14, rings: 2, forks: 3, thick: 1, arcs: 4, sparks: 14, flare: 7, flash: 0.1 },
  deep:  { life: 1.0, streaks: 20, rings: 3, forks: 5, thick: 2, arcs: 6, sparks: 22, flare: 10, flash: 0.18 },
});
const classOf = (c) => (SHOT_FX[c] ? c : 'mid');

defineSfx('shot.wave', (s, o = {}) => {
  const k = o.k ?? 0.5;                                  // 0 mid .. 1 deep
  s.noise(0.5 + 0.3 * k, { type: 'bandpass', f0: 500, f1: 2600 + 900 * k, q: 0.8, gain: 0.26 + 0.14 * k, attack: 0.04 });
  s.noise(0.32, { type: 'highpass', f0: 3200, gain: 0.08 + 0.06 * k, attack: 0.02, at: 0.05 });
  s.osc('sine', 150 - 40 * k, 46, 0.3 + 0.2 * k, { gain: 0.3 + 0.35 * k });
  if (k > 0.4) s.bell(1318, 0.5, { gain: 0.06, at: 0.04, index: 2 });
  return 0.9 + 0.3 * k;
});

export function installShotFx(anime, opts = {}) {
  const A = anime || {};
  const getFx = () => opts.fx || A.fx || null;
  const PPF = () => A.engine?.PPF ?? getFx()?.core?.PPF ?? PPF0, HZ = () => getFx()?.core?.HZ ?? HZ0;
  const camOf = () => A.cam || getFx()?.core?.cam || { x: 0, y: 0 };
  const recs = [], seen = new Map();
  const stats = { ingested: 0, deduped: 0, frames: 0, ms: 0 };
  let bus = null, offs = [], hooksOn = [], disposed = false, tests = 0;
  const nowOf = () => (opts.now ? opts.now() : A.t ?? A.world?.clock ?? 0);

  function ingest(ev) {
    if (disposed || !ev) return null;
    if (seen.has(ev.id)) { stats.deduped++; return null; }
    seen.set(ev.id, 1); if (seen.size > 128) seen.delete(seen.keys().next().value);
    // (q14) not over the shooter's own live Awakening or ult overlay: there the Style's own finish is the make's moment
    try { if (ev.who && A.live?.staging?.(ev.who)) { stats.staged = (stats.staged || 0) + 1; return null; } } catch { /* (no live layer) */ }
    const cls = classOf(ev.cls), F = SHOT_FX[cls], v = variantFor(ev.style || 'neutral'), seed = (ev.seed >>> 0) || 1, r = prng(seedOf(seed, 'shot'));
    const inten = clamp(+ev.intensity || 0, 0, 1), k = cls === 'deep' ? 1 : cls === 'three' ? 0.55 : 0.15;
    const dx = ev.dir?.x ?? 1, dy = ev.dir?.y ?? 0;
    const rec = {
      id: ev.id, cls, F, v, seed, age: 0, life: F.life * (0.9 + 0.2 * inten), who: ev.who || null, inten, clutch: !!ev.clutch,
      ax: ev.aura?.pos?.x ?? ev.who?.pos?.x ?? 0, ay: ev.aura?.pos?.y ?? ev.who?.pos?.y ?? 0, ar: ev.aura?.radius ?? 5,
      rx: ev.rim?.pos?.x ?? 0, ry: ev.rim?.pos?.y ?? 0, rr: ev.rim?.radius ?? 7, rz: ev.hoop?.rimCenter ? ev.hoop.rimCenter().z : 10,
      dirX: dx, dirY: dy, lean: Math.round((r() - 0.5) * 70),
      sparks: Array.from({ length: F.sparks }, () => { const an = -Math.PI * (0.1 + 0.8 * r()), sp = 40 + r() * 110; return { vx: Math.cos(an) * sp, vy: Math.sin(an) * sp, life: 0.2 + r() * 0.25 }; }),
      streaks: Array.from({ length: F.streaks }, () => ({ a: r() * TAU, d: r() * 0.12, l: 0.7 + r() * 0.9, s: 0.75 + r() * 0.5 })),
      sway: r() * TAU, spin: r() < 0.5 ? 1 : -1,
    };
    recs.push(rec); if (recs.length > 6) recs.shift();
    stats.ingested++;
    const q = dunkQ();
    if (q.vol > 0) { try { playSfx('shot.wave', rec.rx, rec.ry, { v: 0.7 * q.vol, k }); } catch { /* (no audio) */ } }
    return rec;
  }

  function bindBus() {
    if (bus) return true;
    bus = opts.bus || A.layer?.bus || A.play?.bus || null;
    if (!bus) return false;
    offs = [bus.on('play:shot.impact', (e) => ingest(e)), bus.on('layer:reset', () => clear())];
    return true;
  }
  function update(dtR, dtS) {
    if (disposed) return;
    if (!bus) bindBus();
    const dt = dtS ?? dtR ?? 0;
    for (let i = recs.length - 1; i >= 0; i--) { const r = recs[i]; r.age += dt; if (r.age >= r.life) recs.splice(i, 1); }
    stats.frames++;
  }

  // ---------------------------------------------------------------- draw
  const toCam = (c) => { const cam = camOf(); c.setTransform(1, 0, 0, 1, -cam.x, -cam.y); };
  const fill = (c, col, dens) => { const p = pattern(col, dens); if (!p) return false; c.fillStyle = p; return true; };
  // where the shooter stands now (the ring and the arcs follow him)
  const auraAt = (r) => (r.who?.pos ? { x: r.who.pos.x, y: r.who.pos.y } : { x: r.ax, y: r.ay });

  function ground(c) {
    if (disposed || !recs.length) return;
    const q = dunkQ(); if (q.vis <= 0) return;
    const t0 = performance.now(), P = PPF();
    toCam(c); c.globalAlpha = 1;
    for (const r of recs) {
      const v = r.v;
      // ---- the swish: rings out from under the rim
      const X = Math.round(r.rx * P), Y = Math.round(r.ry * P);
      for (let n = 0; n < r.F.rings + 1; n++) {
        const t = (r.age - n * 0.09) / 0.55;
        if (t < 0 || t >= 1) continue;
        const e = easeOut(t), rad = r.rr * (n ? 1 - 0.18 * n : 1.05) * e * P, w = Math.max(1, Math.round(3 * (1 - t)));
        if (fill(c, n ? v.main : v.hot, 1 - sstep(t))) ringPx(c, X, Y, rad, rad * GSQ, w);
        // broken arcs behind the ring: the wind turning
        if (fill(c, v.main, 0.7 * (1 - t))) for (let k = 0; k < 3; k++) { const a0 = r.sway + r.spin * r.age * 5 + (k * TAU) / 3; ringPx(c, X, Y, rad * 0.78, rad * 0.78 * GSQ, 1, a0, a0 + 0.9); }
      }
      // ---- wind streaks along the floor, away from the rim
      for (const s of r.streaks) {
        const t = (r.age - s.d) / (0.5 / s.s);
        if (t < 0 || t >= 1) continue;
        const e = easeOut(t), r0 = (0.15 + 0.9 * e) * r.rr * P, len = s.l * P * (1 - t) * 1.6;
        const ca = Math.cos(s.a), sa = Math.sin(s.a) * GSQ;
        if (fill(c, t < 0.35 ? v.hot : v.main, 1 - t)) linePx(c, X + ca * r0, Y + sa * r0, X + ca * (r0 + len), Y + sa * (r0 + len), 1);
      }
      // ---- the aura's flare ring at the shooter's feet
      const a = auraAt(r), AX = Math.round(a.x * P), AY = Math.round(a.y * P);
      {
        const t = r.age / 0.5;
        if (t < 1) {
          const rad = r.ar * easeOut(t) * P, w = Math.max(1, Math.round(4 * (1 - t)));
          if (fill(c, v.hot, 1 - sstep(t))) ringPx(c, AX, AY, rad, rad * GSQ, w);
          if (fill(c, v.main, 0.8 * (1 - t))) ringPx(c, AX, AY, rad * 0.72, rad * 0.72 * GSQ, 1);
        }
        // a glow disc of dither under him while he is charged
        const g = clamp(1 - r.age / 0.5, 0, 1);
        if (g > 0 && fill(c, v.main, 0.35 * g)) {
          const rx = Math.round(1.5 * P), ry = Math.round(1.5 * P * GSQ);
          for (let j = -ry; j <= ry; j++) { const w = Math.round(rx * Math.sqrt(Math.max(0, 1 - (j * j) / (ry * ry)))); c.fillRect(AX - w, AY + j, w * 2 + 1, 1); }
        }
      }
    }
    c.globalAlpha = 1;
    stats.ms = performance.now() - t0;
  }

  // ---------------------------------------------------------------- lightning
  // A strike is a jagged path made by midpoint displacement (seeded), drawn as a thin white-hot core inside a
  // coloured glow, with forks. It is redrawn with a new path every few frames while it lives, so it crackles.
  const PX = new Float32Array(66), PY = new Float32Array(66);
  function path(x0, y0, x1, y1, rnd, levels, jag) {
    let n = 1; PX[0] = x0; PY[0] = y0; PX[1] = x1; PY[1] = y1;
    for (let l = 0; l < levels; l++) {
      for (let i = n; i > 0; i--) { PX[i * 2] = PX[i]; PY[i * 2] = PY[i]; }
      for (let i = 0; i < n; i++) {
        const ax = PX[i * 2], ay = PY[i * 2], bx = PX[i * 2 + 2], by = PY[i * 2 + 2];
        const dx = bx - ax, dy = by - ay, len = Math.hypot(dx, dy) || 1, off = (rnd() - 0.5) * len * jag;
        PX[i * 2 + 1] = (ax + bx) / 2 + (-dy / len) * off; PY[i * 2 + 1] = (ay + by) / 2 + (dx / len) * off;
      }
      n *= 2;
    }
    return n;
  }
  const strokePath = (c, n, w) => { for (let i = 0; i < n; i++) linePx(c, Math.round(PX[i]), Math.round(PY[i]), Math.round(PX[i + 1]), Math.round(PY[i + 1]), w); };
  // one strike from (x0, y0) down to (x1, y1). k: 0..1 brightness; forks: how many branches
  function strike(c, v, x0, y0, x1, y1, seed, k, forks, thick) {
    const rnd = prng(seed);
    const n = path(x0, y0, x1, y1, rnd, 5, 0.34);
    // keep the main path: the forks reuse the buffers
    const mx = Array.from(PX.subarray(0, n + 1)), my = Array.from(PY.subarray(0, n + 1));
    const draw = (w0, bright) => {
      if (bright >= 0.7 && fill(c, v.deep, 0.5 * bright)) strokePath(c, n, w0 + 4);      // the outer halo, dithered
      if (fill(c, v.main, Math.min(1, bright * 1.2))) strokePath(c, n, w0 + 2);          // the glow
      if (bright >= 0.45) { c.fillStyle = '#ffffff'; strokePath(c, n, w0); }             // the core
    };
    draw(thick, k);
    for (let f = 0; f < forks; f++) {
      const i = 4 + Math.floor(rnd() * (n - 10)), side = rnd() < 0.5 ? -1 : 1, len = (0.12 + rnd() * 0.2) * Math.hypot(x1 - x0, y1 - y0);
      const fx = mx[i] + side * len * (0.5 + rnd() * 0.5), fy = my[i] + len * (0.5 + rnd() * 0.6);
      const m = path(mx[i], my[i], fx, fy, rnd, 3, 0.4);
      if (fill(c, v.main, Math.min(1, k))) strokePath(c, m, 1);
      if (k >= 0.6 && fill(c, v.hot, k * 0.8)) { const h = m >> 1; for (let j = 0; j < h; j++) linePx(c, Math.round(PX[j]), Math.round(PY[j]), Math.round(PX[j + 1]), Math.round(PY[j + 1]), 1); }
    }
  }
  // the strike's brightness over its life: a faint leader, the flash, a gap, a second flash, an afterglow
  const strikeK = (t) => (t < 0 ? 0 : t < 0.03 ? 0.35 : t < 0.12 ? 1 : t < 0.15 ? 0 : t < 0.23 ? 0.8 : t < 0.42 ? 0.4 * (1 - (t - 0.23) / 0.19) : 0);
  // where it lands: a four-point flare and sparks thrown up and out
  function impact(c, r, X, Y, t) {
    const v = r.v;
    if (t < 0 || t > 0.45) return;
    if (t < 0.14) {
      const L = Math.round((r.F.flare) * (t < 0.06 ? 1 : 0.6));
      c.fillStyle = '#ffffff'; c.fillRect(X - L, Y, L * 2 + 1, 1); c.fillRect(X, Y - L, 1, L * 2 + 1); c.fillRect(X - 1, Y - 1, 3, 3);
      if (fill(c, v.main, 1)) { const d = L >> 1; for (let i = 2; i <= d; i++) { c.fillRect(X - i, Y - i, 1, 1); c.fillRect(X + i, Y - i, 1, 1); c.fillRect(X - i, Y + i, 1, 1); c.fillRect(X + i, Y + i, 1, 1); } }
    }
    for (const sp of r.sparks) {
      const u = t / sp.life;
      if (u >= 1) continue;
      const x = X + Math.round(sp.vx * t), y = Y + Math.round(sp.vy * t + 220 * t * t);
      if (fill(c, u < 0.35 ? '#ffffff' : u < 0.7 ? v.hot : v.main, 1 - u * 0.6)) c.fillRect(x, y, u < 0.5 ? 2 : 1, u < 0.5 ? 2 : 1);
    }
  }

  function air(c) {
    if (disposed || !recs.length) return;
    const q = dunkQ(); if (q.vis <= 0) return;
    const P = PPF(), hz = HZ(), cam = camOf();
    toCam(c); c.globalAlpha = 1;
    for (const r of recs) {
      const v = r.v;
      // ---- the strike on the rim: from above the screen into the net; a new path every 3 frames (it crackles)
      const RX = Math.round(r.rx * P), RY = Math.round((r.ry - r.rz * hz) * P) + 3;
      {
        const k = strikeK(r.age);
        if (k > 0) {
          const step = Math.floor(r.age / 0.05), topY = Math.round(cam.y) - 6;
          strike(c, v, RX + r.lean, topY, RX, RY, seedOf(r.seed, 'rim', step), k, k >= 0.8 ? r.F.forks : k >= 0.4 ? 1 : 0, r.F.thick);
        }
        impact(c, r, RX, RY, r.age - 0.03);
      }
      // ---- the charge on the shooter: short arcs crawling over him
      {
        const a = auraAt(r), AX = Math.round(a.x * P), AY = Math.round((a.y - 2.6 * hz) * P), t = r.age / 0.6;
        if (t < 1) {
          const step = Math.floor(r.age / 0.05), n = t < 0.5 ? r.F.arcs : Math.max(1, r.F.arcs - 2);
          for (let i = 0; i < n; i++) {
            const rnd = prng(seedOf(r.seed, 'arc', step, i)), a0 = rnd() * TAU, a1 = a0 + (0.8 + rnd() * 1.6) * (rnd() < 0.5 ? -1 : 1);
            const R0 = (0.9 + rnd() * 0.7) * P, R1 = (0.9 + rnd() * 1.1) * P;
            const m = path(AX + Math.cos(a0) * R0, AY + Math.sin(a0) * R0 * 1.5, AX + Math.cos(a1) * R1, AY + Math.sin(a1) * R1 * 1.5, rnd, 3, 0.55);
            if (fill(c, v.main, 1 - t * 0.5)) strokePath(c, m, 2);
            c.fillStyle = '#ffffff'; strokePath(c, m, 1);
          }
        }
      }
      // ---- the spiral up through the net
      {
        const t = r.age / 0.7;
        if (t < 1) {
          const X = Math.round(r.rx * P), Yf = r.ry * P, top = r.rz + 3, n = 26;
          for (let i = 0; i < n; i++) {
            const u = i / n, zz = u * top * easeOut(t * 1.4);
            if (u > t * 1.6) break;
            const ang = r.sway + r.spin * (u * 9 + r.age * 10), rad = (0.35 + 1.5 * (1 - u)) * P * (1 - 0.5 * t);
            const x = X + Math.round(Math.cos(ang) * rad), y = Math.round(Yf - zz * hz * P + Math.sin(ang) * rad * 0.35);
            if (fill(c, u < 0.3 ? v.main : v.hot, (1 - t) * (0.5 + 0.5 * Math.sin(ang) * 0.5 + 0.25))) c.fillRect(x, y, Math.sin(ang) > 0 ? 2 : 1, 1);
          }
        }
      }
    }
    c.globalAlpha = 1;
  }
  // the whole view blinks for two frames when the strike lands (never with reduced flashes)
  function post(c, W, H) {
    if (disposed || !recs.length) return;
    const q = dunkQ(); if (q.vis <= 0 || q.flash < 1) return;
    let a = 0;
    for (const r of recs) { const t = r.age - 0.03; if (t >= 0 && t < 0.07) a = Math.max(a, r.F.flash); }
    if (a <= 0) return;
    c.setTransform(1, 0, 0, 1, 0, 0); c.globalAlpha = a; c.fillStyle = '#ffffff'; c.fillRect(0, 0, W, H); c.globalAlpha = 1;
  }

  // ---------------------------------------------------------------- dev
  function test(o = {}) {
    const me = A.you || A.player || A.world?.athletes?.[0] || null;
    const who = o.who || me || { name: 'test', pos: { x: 100, y: 91 } };
    const hoops = A.hoops || [], hoop = o.hoop || hoops[0] || { x: who.pos.x + 20, y: who.pos.y };
    const rc = hoop.rimCenter ? hoop.rimCenter() : { x: hoop.x, y: hoop.y, z: 10 };
    const d = Math.hypot(rc.x - who.pos.x, rc.y - who.pos.y) || 1, cls = classOf(o.cls || 'three');
    const R = { mid: [8, 5.5], three: [11, 7], deep: [13, 8.5] }[cls];
    const ev = {
      id: o.id ?? `shot-test:${++tests}`, t: nowOf(), who, hoop, cls, pts: cls === 'mid' ? 2 : 3, D: d, intensity: o.intensity ?? 0.6, clutch: !!o.clutch,
      style: o.style || 'neutral', seed: (o.seed ?? ((Math.random() * 4294967296) >>> 0)) >>> 0,
      from: { x: who.pos.x, y: who.pos.y }, dir: { x: (rc.x - who.pos.x) / d, y: (rc.y - who.pos.y) / d },
      rim: { pos: { x: rc.x, y: rc.y }, radius: o.rimR ?? R[0], affected: [] }, aura: { pos: { x: who.pos.x, y: who.pos.y }, radius: o.auraR ?? R[1], affected: [] },
    };
    if (o.viaBus && bus) bus.emit('play:shot.impact', ev); else ingest(ev);
    return ev;
  }
  function clear() { recs.length = 0; }

  const api = {
    ingest, test, update, drawGround: ground, drawAir: air, post, clear, stats, bindBus,
    get recs() { return recs; },
    uninstall() {
      if (disposed) return;
      disposed = true;
      for (const f of offs) f(); offs = [];
      for (const [list, f] of hooksOn) { const i = list.indexOf(f); if (i >= 0) list.splice(i, 1); }
      hooksOn = []; clear();
    },
  };
  const H = A.hooks;
  if (H && !opts.noHooks) {
    const add = (list, f) => { list.push(f); hooksOn.push([list, f]); };
    add(H.frame, (dt, sdt) => update(dt, sdt));
    add(H.draw.ground, (c) => ground(c));
    add(H.draw.air, (c) => air(c));
    add(H.post, (c, W, H2) => post(c, W, H2));
  }
  bindBus();
  return api;
}
