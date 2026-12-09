// fx/impact.js - impact frames (spec 5.3): 30-100 ms of graphic punctuation, drawn in screen space on REAL time
// (so they play through a hit-stop). Any mix of:
//   bg       a flat colour over the whole frame (the high-contrast frame) - with who: [...] = the athletes as solid
//            silhouettes (silCol) on top of it, the rest of the world gone
//   lines    radial ink speed lines from the focus ({ n, col, inner } inner = clear radius as a fraction of the screen)
//   flash    a localized white (or coloured) dithered burst ({ r ft, col })
//   invert   colour inversion of a disc ({ r ft }) or of the half-plane ahead of dir ({ half: true, dir })
//   desat    desaturate a disc ({ r ft })
//   ring     a sharp expanding ring ({ r1 ft, col, w })
//   shake    camera shake px, kick {dx, dy} px impulse, hitStop s (whole-sim freeze; big moments only)
//
//   fx.impact({ x, y, z, dur: 0.07, bg: '#f04040', who: [p], silCol: '#101313', lines: { n: 22 }, flash: { r: 2 },
//               ring: { r1: 4 }, shake: 3 })
// Reduced flash: no full-frame colour, no inversion, flashes capped; reduced motion: still lines, no shake/kick.
import { line, tri, ring as ringPx, disc, pattern } from './raster.js';
import { hash, TAU } from './util.js';

const FL = [[1, 0.35], [0.7, 0.7], [0.42, 1]];
export function createImpacts(core, sil) {
  const list = [];
  const S = sil.mk(), O = { x: 0, y: 0 };
  function impact(o = {}) {
    const e = { ...o, age: 0, dur: o.dur ?? 0.07, seed: (Math.random() * 1e6) | 0 };
    if (e.dur > 0.2 && !o.long) e.dur = 0.2;
    list.push(e);
    if (e.shake) core.shake(e.shake, Math.max(0.12, e.dur * 2));
    if (e.kick) core.kick(e.kick.dx || 0, e.kick.dy || 0);
    if (e.hitStop) core.hitStop(e.hitStop);
    if (list.length > 6) list.shift();
    return e;
  }
  function update(dtR) { for (let i = list.length - 1; i >= 0; i--) { list[i].age += dtR; if (list[i].age >= list[i].dur) list.splice(i, 1); } }
  function draw(c, W, H) {
    const cam = core.cam, PPF = core.PPF, rf = core.Q.reducedFlash, rm = core.Q.reducedMotion;
    for (const e of list) {
      const t = e.age / e.dur;
      const X = e.sx ?? Math.round((e.x ?? 0) * PPF - cam.x), Y = e.sy ?? Math.round(((e.y ?? 0) - (e.z || 0) * core.HZ) * PPF - cam.y);
      if (e.bg) {
        if (rf) { c.globalAlpha = 0.3; c.fillStyle = '#000000'; c.fillRect(0, 0, W, H); c.globalAlpha = 1; }
        else { c.fillStyle = e.bg; c.fillRect(0, 0, W, H); }
      }
      if (e.desat) { c.globalCompositeOperation = 'saturation'; c.fillStyle = '#808080'; disc(c, X, Y, e.desat.r * PPF, e.desat.r * PPF * 0.8); c.globalCompositeOperation = 'source-over'; }
      if (e.invert && !rf) {
        c.globalCompositeOperation = 'difference'; c.fillStyle = '#ffffff';
        if (e.invert.half) {
          // the half of the screen ahead of dir, through the focus
          const d = e.invert.dir || 0, nx = Math.cos(d), ny = Math.sin(d), L = W + H;
          const ax = X - ny * L, ay = Y + nx * L, bx = X + ny * L, by = Y - nx * L;
          tri(c, ax, ay, bx, by, bx + nx * L, by + ny * L, 0, H); tri(c, ax, ay, bx + nx * L, by + ny * L, ax + nx * L, ay + ny * L, 0, H);
        } else disc(c, X, Y, (e.invert.r || 3) * PPF * (0.7 + 0.3 * t), (e.invert.r || 3) * PPF * (0.7 + 0.3 * t));
        c.globalCompositeOperation = 'source-over';
      }
      if (e.who) for (const p of e.who) {
        if (!sil.render(S, p, e.silCol || '#101313', O)) continue;
        c.drawImage(S.canvas, O.x - cam.x, O.y - cam.y);
      }
      if (e.lines) {
        const L = e.lines, n = L.n || 22, inner = (L.inner ?? 0.3) * Math.min(W, H), roll = rm ? 0 : (e.age * 30) | 0;
        c.fillStyle = L.col || '#101313';
        for (let i = 0; i < n; i++) {
          const a = (i / n) * TAU + (hash(e.seed + i * 7 + roll * 131) - 0.5) * (TAU / n) * 0.9;
          const r0 = inner * (0.85 + hash(e.seed + i + roll) * 0.5), r1 = Math.max(W, H), w = 1 + hash(e.seed + i * 3) * 3;
          const ca = Math.cos(a), sa = Math.sin(a);
          tri(c, X + ca * r0, Y + sa * r0, X + ca * r1 - sa * w * 2, Y + sa * r1 + ca * w * 2, X + ca * r1 + sa * w * 2, Y + sa * r1 - ca * w * 2, 0, H);
        }
      }
      if (e.flash) {
        const r = (e.flash.r || 2) * PPF * (0.6 + 0.6 * t), k = (rf ? 0.35 : 1) * (1 - t * 0.7), col = e.flash.col || '#ffffff';
        for (let i = 0; i < 3; i++) { const pf = pattern(col, FL[i][1] * k); if (pf) { c.fillStyle = pf; disc(c, X, Y, r * FL[i][0], r * FL[i][0]); } }
      }
      if (e.ring) {
        const r = ((e.ring.r0 ?? 0.5) + ((e.ring.r1 ?? 4) - (e.ring.r0 ?? 0.5)) * (1 - (1 - t) ** 3)) * PPF;
        c.fillStyle = e.ring.col || '#ffffff';
        ringPx(c, X, Y, r, r * (e.ring.squash ?? 1), Math.max(1, Math.round((e.ring.w || 3) * (1 - t * 0.6))));
      }
      if (e.star) {
        // a 4-point glint crossing the focus (the reference's star-glint beat)
        const s = (e.star.r || 3) * PPF * (t < 0.5 ? t * 2 : 2 - t * 2);
        c.fillStyle = e.star.col || '#ffffff';
        line(c, X - s, Y, X + s, Y, 1); line(c, X, Y - s * 1.4, X, Y + s * 1.4, 1);
        if (s > 6) { line(c, X - s * 0.4, Y, X + s * 0.4, Y, 3); line(c, X, Y - s * 0.5, X, Y + s * 0.5, 3); }
      }
    }
  }
  return { impact, update, draw, get count() { return list.length; }, clear() { list.length = 0; } };
}
