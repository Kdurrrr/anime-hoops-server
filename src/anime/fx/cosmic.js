// fx/cosmic.js - fx3 (directive 10 s.7.3, s.7.11): the cosmic backdrop of STAR's Awakening (and Meteor Strike). A
// translucent dark overlay in the screen layer, never opaque: the court, the players and the ball stay readable under
// it (the overlay's dither never passes 0.5, the ball keep-out is cut out of every pass), with a red-purple dithered
// gradient band, faint value-noise nebula cells and small stars drifting outward from the centre. Real time (a
// cinematic may freeze the sim), deterministic (its own prng stream, seeded from the athlete's name).
//
//   const cz = v3.cosmic({ center: star, dur: 2.4, alpha: 0.45 })   center: an athlete, a point { x, y } (ft) or null
//                                                                    (the screen centre); dur 0 = until end()
//   cz.end()   fades out over 0.35 s; cz.alive; cz.t
//
// Quality: stars = budget cosmicStars (40 / 90 / 160); reduced cinematics halves the overlay and drops the nebula;
// reduced motion slows the drift to 0.35x; low keeps the overlay, the band and the stars, drops the nebula.
import { STAR_PAL } from './profiles3.js';
import { prng, seedOf, noise2 } from './prng.js';
import { dith } from './prims.js';
import { LAYER } from './layers.js';
import { cineScale, motionScale } from './quality.js';
import { TAU } from './util.js';

const S = STAR_PAL;
export const COSMIC_PAL = { space: S.space, deep: '#120C1E', red: '#5A1830', purple: '#3A1F5C', star: '#FFF1CF', hot: '#FFC94A', blue: '#BFD8FF' };
const MAXS = 160;

export function createCosmic(core, deps) {
  const list = [];
  const C = COSMIC_PAL;
  let made = 0;

  function cosmic(o = {}) {
    const seed = seedOf('cosmic', o.center && o.center.name, made++);
    const r = prng(seed);
    const st = new Float32Array(MAXS * 5);                    // angle, radius (0..1 of the screen half-diagonal), speed, size, tint
    for (let i = 0; i < MAXS; i++) { st[i * 5] = r() * TAU; st[i * 5 + 1] = r(); st[i * 5 + 2] = 0.04 + r() * 0.12; st[i * 5 + 3] = r() < 0.12 ? 2 : 1; st[i * 5 + 4] = r(); }
    const H = { o, seed, st, t: 0, k: 0, ending: false, alive: true, dur: o.dur ?? 0, alpha: Math.min(0.5, o.alpha ?? 0.45), end() { H.ending = true; return H; } };
    list.push(H);
    return H;
  }

  function update(dtR) {
    for (let i = list.length - 1; i >= 0; i--) {
      const H = list[i];
      H.t += dtR;
      if (H.dur > 0 && H.t >= H.dur) H.ending = true;
      H.k = H.ending ? Math.max(0, H.k - dtR / 0.35) : Math.min(1, H.k + dtR / 0.25);
      if (H.ending && H.k <= 0) { H.alive = false; list.splice(i, 1); }
    }
  }

  function centre(H, Pr) {
    const c = H.o.center;
    if (c && c.pos) return [Pr.PX(c.pos.x), Pr.PY(c.pos.y, 2)];
    if (c && typeof c.x === 'number') return [Pr.PX(c.x), Pr.PY(c.y, c.z || 0)];
    return [Pr.W() / 2, Pr.H() / 2];
  }

  function draw(c, L) {
    if (!list.length || L !== LAYER.screen) return;
    const Pr = deps.prims;
    Pr.setupProj();
    const W = Pr.W(), Hh = Pr.H(), cs = cineScale(), ms = motionScale(), B = core.Q.budget;
    const clipped = Pr.clipBalls(c);
    for (const H of list) {
      const K = H.k, a = H.alpha * K * (cs < 1 ? 0.5 : 1);
      if (a <= 0.02) continue;
      const [cx, cy] = centre(H, Pr);
      // 1 the dark overlay (dithered, never opaque)
      if (dith(c, C.deep, a)) c.fillRect(0, 0, W, Hh);
      // 2 the red-purple gradient band: horizontal stripes, denser toward the centre line
      const bands = 8;
      for (let b = 0; b < bands; b++) {
        const y0 = Math.round((b / bands) * Hh), y1 = Math.round(((b + 1) / bands) * Hh), m = 1 - Math.abs((b + 0.5) / bands - cy / Math.max(1, Hh)) * 1.6;
        if (m <= 0) continue;
        if (dith(c, b % 2 ? C.purple : C.red, Math.min(0.4, a * m * 0.6))) c.fillRect(0, y0, W, y1 - y0);
      }
      // 3 faint nebula cells (8 px value-noise blocks), drifting slowly; not on low or reduced cinematics
      if (cs >= 1 && core.Q.quality !== 'low') {
        const cell = 8, drift = H.t * 0.15 * ms;
        for (let y = 0; y < Hh; y += cell) for (let x = 0; x < W; x += cell) {
          const n = noise2(H.seed & 1023, x * 0.018 + drift, y * 0.022);
          if (n < 0.35) continue;
          if (dith(c, n > 0.6 ? C.red : C.purple, Math.min(0.3, (n - 0.35) * a))) c.fillRect(x, y, cell, cell);
        }
      }
      // 4 the stars, drifting outward from the centre; the bright few get a 1 px cross
      const n = Math.min(MAXS, B.cosmicStars), R = Math.hypot(W, Hh) * 0.6, st = H.st;
      c.globalAlpha = Math.round(Math.min(1, K * 1.2) * 8) / 8;
      for (let i = 0; i < n; i++) {
        const k = i * 5, rr = ((st[k + 1] + H.t * st[k + 2] * ms) % 1), ang = st[k] + H.t * 0.02 * ms;
        const x = Math.round(cx + Math.cos(ang) * rr * R), y = Math.round(cy + Math.sin(ang) * rr * R * 0.8);
        if (x < 0 || y < 0 || x >= W || y >= Hh) continue;
        const tw = Math.sin(H.t * (3 + st[k + 4] * 5) + st[k] * 7) > -0.6;
        if (!tw) continue;
        c.fillStyle = st[k + 4] < 0.15 ? C.hot : st[k + 4] < 0.3 ? C.blue : C.star;
        c.fillRect(x, y, 1, 1);
        if (st[k + 3] > 1) { c.fillRect(x - 1, y, 3, 1); c.fillRect(x, y - 1, 1, 3); }
      }
    }
    if (clipped) c.restore();
    c.globalAlpha = 1;
  }
  return { cosmic, update, draw, list, get count() { return list.length; }, clear() { list.length = 0; } };
}
