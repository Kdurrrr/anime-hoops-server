// fx/pathtrail.js - motion trails built from the real path (directive 08 s.4.5). Each trail records a history of
// samples (position, birth time = age, speed, facing, colour shift, width, opacity, curvature, visibility) and draws
// the segments between them, so a curved run leaves a curved trail, never a straight line behind the facing.
//
//   const tr = v2.trail(anchor, opts)   anchor: an athlete (joint), the ball, a point or fn(out)
//   tr.stop()  tr.on = false (pause recording)  tr.widthMul / tr.alphaMul / tr.tint (0..1 colour drift)  tr.count
// opts:
//   style   'ribbon' (filled band) | 'thread' (1 px, ultra fast) | 'smear' (thick dithered, heavy) |
//           'segments' (angular decimated polyline with chevrons) | 'shards' (thin band + mirror glints) |
//           fx3 (directive 10): 'flame' (a band whose width licks per sample, with tongues curling off the edges:
//           STAR) | 'torn' (a band torn into offset fragments with gaps: THIEF) | 'blade' (a crisp tapered edge with a
//           hot core and glints, no turbulence: GOLD)
//   joint 'body', cols [head ... tail] (a gradient over age), width D, life s, minSpeed D/s (slower = not drawn),
//   maxSpeed D/s (full width), minDist D (sample spacing), taper (age exponent), curvWidth (narrower in tight turns),
//   layer 'groundAura' | 'air' (default), rt, owner (an object with .visible), observerVisible(p) -> bool,
//   spawn { def, chance, every } (fx2 prims dropped along the path, e.g. Copycat's mirror shards), core (head colour)
import { ramp as mkRamp, line, tri, diamond } from './raster.js';
import { Pool } from './pool.js';
import { dOf } from './dscale.js';
import { layerIndex } from './layers.js';
import { jointAt, dith } from './prims.js';
import { pt, angDiff } from './util.js';
import { hash01 } from './prng.js';

const F = 10;                              // floats per sample: x y z born speed facing tint width alpha curv | vis in V
const rampCache = new Map();
const rampOf = (cols) => { const k = String(cols); let r = rampCache.get(k); if (!r) rampCache.set(k, r = mkRamp(cols, 16)); return r; };
const STYLE = { ribbon: 0, thread: 1, smear: 2, segments: 3, shards: 4, flame: 5, torn: 6, blade: 7 };

export function createPathTrails(core, deps) {
  const MAXP = 48;
  const list = new Pool(() => ({ a: null, o: null, buf: new Float32Array(MAXP * F), vis: new Uint8Array(MAXP), head: 0, n: 0, t: 0, alive: false, h: null, style: 0, ramp: null, L: 0, d: 1, cap: 16, lx: 0, ly: 0, lt: 0, lh: 0, has: false, k: 0 }), 48);
  const tmp = pt();
  let samples = 0;

  function trail(anchor, o = {}) {
    const T = list.get();
    if (!T) return { stop() {}, on: false, alive: false, widthMul: 1, alphaMul: 1, tint: 0, count: 0 };
    T.a = anchor; T.o = o; T.cap = Math.max(4, Math.min(MAXP, core.Q.budget.trailPts)); T.head = 0; T.n = 0; T.t = 0; T.alive = true; T.has = false; T.k = 0;
    T.style = STYLE[o.style || 'ribbon'] ?? 0; T.ramp = rampOf(o.cols || ['#ffffff', '#888888']);
    T.L = layerIndex(o.layer || 'air'); T.d = o.d || dOf(anchor && anchor.J ? anchor : o.owner && o.owner.p);
    const h = T.h || (T.h = { T: null, on: true, widthMul: 1, alphaMul: 1, tint: 0, stop() { if (this.T) this.T.alive = false; this.T = null; }, get alive() { return !!this.T; }, get count() { return this.T ? this.T.n : 0; } });
    h.T = T; h.on = true; h.widthMul = 1; h.alphaMul = 1; h.tint = 0;
    return h;
  }

  function push(T, x, y, z, speed, facing, vis, curv) {
    const cap = T.cap;
    const i = T.head, b = T.buf, k = i * F;
    b[k] = x; b[k + 1] = y; b[k + 2] = z; b[k + 3] = T.t; b[k + 4] = speed; b[k + 5] = facing;
    b[k + 6] = T.h.tint; b[k + 7] = T.h.widthMul; b[k + 8] = T.h.alphaMul; b[k + 9] = curv;
    T.vis[i] = vis ? 1 : 0;
    T.head = (i + 1) % cap; T.n = Math.min(cap, T.n + 1);
    samples++;
    const sp = T.o.spawn;
    if (sp && vis && deps.prims && (++T.k % (sp.every || 1)) === 0 && deps.rng() < (sp.chance ?? 1)) deps.prims.burst(sp.def, x, y, z, { n: sp.n || 1, dir: facing, owner: T.o.owner, rng: deps.rng, d: T.d, rt: T.o.rt });
  }
  // the i-th newest sample's buffer offset (0 = newest)
  const idx = (T, i) => (((T.head - 1 - i) % T.cap) + T.cap) % T.cap;

  function update(dtR, dtS) {
    for (let j = list.n - 1; j >= 0; j--) {
      const T = list.items[j], o = T.o, dt = o.rt ? dtR : dtS;
      if (dt === 0) continue;
      T.t += dt;
      const life = o.life ?? 0.35;
      // drop expired samples off the tail
      while (T.n > 0 && T.t - T.buf[idx(T, T.n - 1) * F + 3] > life) T.n--;
      if (!T.alive) { if (T.n === 0) { if (T.h) T.h.T = null; T.a = null; list.kill(j); } continue; }
      if (!T.h.on || !jointAt(T.a, o.joint || 'body', deps.rng, tmp)) continue;
      const p = T.a, vis = visibleOf(o, p);
      if (!T.has) { T.has = true; T.lx = tmp.x; T.ly = tmp.y; T.lt = T.t; T.lh = 0; push(T, tmp.x, tmp.y, tmp.z, 0, p && p.facing || 0, vis, 0); continue; }
      const dx = tmp.x - T.lx, dy = tmp.y - T.ly, dist = Math.hypot(dx, dy);
      const minDist = (o.minDist ?? 0.18) * T.d;
      if (dist < minDist && !(T.t - T.lt > 0.08 && dist > minDist * 0.25)) continue;
      const heading = Math.atan2(dy, dx), segDt = Math.max(1e-3, T.t - T.lt);
      const speed = dist / segDt / T.d;                                       // D per second
      const curv = T.n > 1 ? Math.abs(angDiff(heading, T.lh)) / Math.max(0.05, dist) : 0;   // rad per foot
      push(T, tmp.x, tmp.y, tmp.z, speed, p && typeof p.facing === 'number' ? p.facing : heading, vis, curv);
      T.lx = tmp.x; T.ly = tmp.y; T.lt = T.t; T.lh = heading;
    }
  }
  function visibleOf(o, p) {
    if (o.owner && o.owner.visible === false) return false;
    const f = o.observerVisible || deps.observerVisible;
    return !f || !p || !p.J ? true : f(p) !== false;
  }

  // ---------------------------------------------------------------- drawing (identity transform, prims' projection)
  function draw(c, L) {
    let k = 0;
    for (let j = 0; j < list.n; j++) { const T = list.items[j]; if (T.L === L && T.n > 1) { if (!k) deps.prims.setupProj(); k++; drawTrail(c, T); } }
    return k;
  }
  const PX = (x) => deps.prims.PX(x), PY = (y, z) => deps.prims.PY(y, z);
  function drawTrail(c, T) {
    const o = T.o, b = T.buf, life = o.life ?? 0.35, S = deps.prims.S(), taper = o.taper ?? 1;
    const minS = o.minSpeed ?? 2, maxS = o.maxSpeed ?? 10, W = (o.width ?? 0.2) * T.d * S, cw = o.curvWidth ?? 0.6;
    c.globalCompositeOperation = o.blend === 'alpha' ? 'source-over' : 'lighter';
    let pX = 0, pY = 0, pW = 0, pOk = false, kept = 0;
    for (let i = 0; i < T.n; i++) {
      const q = idx(T, i) * F;
      const age = (T.t - b[q + 3]) / life;
      if (age >= 1) break;
      const X = PX(b[q]), Y = PY(b[q + 1], b[q + 2]);
      const spd = b[q + 4], fade = Math.pow(1 - age, taper);
      const sk = spd < minS ? 0 : Math.min(1, (spd - minS) / Math.max(0.01, maxS - minS) + 0.25);
      const w = W * sk * b[q + 7] / (1 + b[q + 9] * cw) * fade;
      const a = Math.round(Math.min(1, fade * b[q + 8] * (o.alpha ?? 1) * (sk > 0 ? 1 : 0)) * 8) / 8;
      const ok = T.vis[idx(T, i)] === 1 && a > 0 && w > 0.2;
      const ci = Math.min(15, Math.max(0, Math.round((age * 0.85 + b[q + 6] * 0.15) * 15)));
      if (ok && pOk) {
        const col = T.ramp[ci];
        switch (T.style) {
          case 0: case 4: {                                       // ribbon / shards: a filled band
            const dx = X - pX, dy = Y - pY, l = Math.hypot(dx, dy) || 1, nx = -dy / l, ny = dx / l, h0 = Math.max(0.5, pW / 2), h1 = Math.max(0.5, w / 2);
            c.globalAlpha = a; c.fillStyle = col;
            if (h0 < 1 && h1 < 1) line(c, pX, pY, X, Y, 1);
            else { tri(c, pX + nx * h0, pY + ny * h0, pX - nx * h0, pY - ny * h0, X - nx * h1, Y - ny * h1); tri(c, pX + nx * h0, pY + ny * h0, X - nx * h1, Y - ny * h1, X + nx * h1, Y + ny * h1); }
            if (i < T.n * 0.4) { c.fillStyle = o.core || T.ramp[0]; line(c, pX, pY, X, Y, 1); }
            if (T.style === 4 && (i & 3) === 0) { c.fillStyle = o.core || '#ffffff'; diamond(c, X, Y, 1, 2); }
            break;
          }
          case 1: c.globalAlpha = a; c.fillStyle = i < 2 ? (o.core || T.ramp[0]) : col; line(c, pX, pY, X, Y, i === 0 && w > 1.5 ? 2 : 1); break;   // thread
          case 2: if (dith(c, col, a * 0.85)) line(c, pX, pY, X, Y, Math.max(1, Math.round(w))); break;                                            // smear
          case 3: {                                               // segments: every 3rd sample, straight, chevrons
            if (i % 3 !== 0 && i !== 1) { pOk = true; continue; }
            c.globalAlpha = a; c.fillStyle = col; line(c, pX, pY, X, Y, w > 2.5 ? 2 : 1);
            const hd = Math.atan2(Y - pY, X - pX), cl = Math.max(2, Math.min(5, w * 1.5));
            c.fillStyle = o.core || T.ramp[0];
            line(c, X, Y, X + Math.cos(hd + 2.6) * cl, Y + Math.sin(hd + 2.6) * cl, 1); line(c, X, Y, X + Math.cos(hd - 2.6) * cl, Y + Math.sin(hd - 2.6) * cl, 1);
            break;
          }
          case 5: {                                               // flame: licking width, tongues off the edges
            const hs = hash01(((b[q + 3] * 997) | 0) + T.k), dx = X - pX, dy = Y - pY, l = Math.hypot(dx, dy) || 1, nx = -dy / l, ny = dx / l;
            const lick = 0.55 + 0.9 * hs, h0 = Math.max(0.5, pW / 2 * lick), h1 = Math.max(0.5, w / 2 * lick);
            c.globalAlpha = a; c.fillStyle = col;
            if (h0 < 1 && h1 < 1) line(c, pX, pY, X, Y, 1);
            else { tri(c, pX + nx * h0, pY + ny * h0, pX - nx * h0, pY - ny * h0, X - nx * h1, Y - ny * h1); tri(c, pX + nx * h0, pY + ny * h0, X - nx * h1, Y - ny * h1, X + nx * h1, Y + ny * h1); }
            if (hs > 0.55 && w > 2) {                             // a tongue: out from one edge and back along the path
              const sg = hs > 0.78 ? 1 : -1, tl = w * (0.6 + hs), ex = X + nx * sg * h1, ey = Y + ny * sg * h1;
              c.fillStyle = T.ramp[Math.min(15, ci + 3)]; line(c, ex, ey, ex + nx * sg * tl * 0.5 + dx / l * tl, ey + ny * sg * tl * 0.5 + dy / l * tl, 1);
            }
            if (i < T.n * 0.35) { c.fillStyle = o.core || T.ramp[0]; line(c, pX, pY, X, Y, w > 4 ? 2 : 1); }
            break;
          }
          case 6: {                                               // torn: fragments with gaps, offset sideways
            const hs = hash01(((b[q + 3] * 1009) | 0) + 17);
            if (hs < 0.3) break;                                  // a tear
            const dx = X - pX, dy = Y - pY, l = Math.hypot(dx, dy) || 1, nx = -dy / l, ny = dx / l, off = (hs - 0.65) * w * 0.8;
            const h = Math.max(0.5, w / 2 * (0.5 + hs * 0.6)), ax = pX + nx * off, ay = pY + ny * off, bx = X + nx * off * 0.4, by = Y + ny * off * 0.4;
            c.globalAlpha = a; c.fillStyle = col;
            if (h < 1) line(c, ax, ay, bx, by, 1);
            else { tri(c, ax + nx * h, ay + ny * h, ax - nx * h * 0.4, ay - ny * h * 0.4, bx, by); }
            if (o.edge && hs > 0.8) { c.fillStyle = o.edge; line(c, ax + nx * h, ay + ny * h, bx, by, 1); }
            break;
          }
          case 7: {                                               // blade: a crisp tapered edge, a hot core, glints
            const dx = X - pX, dy = Y - pY, l = Math.hypot(dx, dy) || 1, nx = -dy / l, ny = dx / l, h = Math.max(0.5, w / 2);
            c.globalAlpha = a; c.fillStyle = col;
            if (h >= 1) tri(c, pX, pY, X + nx * h, Y + ny * h, X, Y);    // one-sided: a cutting edge, not a tube
            c.fillStyle = o.core || T.ramp[0]; line(c, pX, pY, X, Y, 1);
            if ((i % 5) === 2 && i < T.n * 0.6) diamond(c, X, Y, 1, 1);
            break;
          }
          default: break;
        }
        kept++;
      }
      pX = X; pY = Y; pW = w; pOk = ok;
    }
    c.globalCompositeOperation = 'source-over'; c.globalAlpha = 1;
    return kept;
  }

  return {
    trail, update, draw,
    get count() { return list.n; }, get samples() { return samples; },
    clear(owner) { for (let j = 0; j < list.n; j++) { const T = list.items[j]; if (!owner || T.a === owner || T.o.owner === owner) T.alive = false; if (!owner) T.n = 0; } },
    // the recorded path, newest first: [{ x, y, z, age, speed, facing, width, alpha, curv, vis }] (tests, tools)
    path(h) { const T = h && h.T; if (!T) return []; const out = []; for (let i = 0; i < T.n; i++) { const q = idx(T, i) * F, b = T.buf; out.push({ x: b[q], y: b[q + 1], z: b[q + 2], age: T.t - b[q + 3], speed: b[q + 4], facing: b[q + 5], width: b[q + 7], alpha: b[q + 8], curv: b[q + 9], vis: T.vis[idx(T, i)] === 1 }); } return out; },
  };
}
