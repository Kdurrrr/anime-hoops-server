// fx/shapes.js - shockwaves, concentric pulses, rotating arc fragments, ground glyphs, cracks, scorch and streak
// marks. All cosmetic (never colliders), pooled, whole-pixel. Ground shapes are squashed 0.6 in y by default (the
// floor read of the engine's own markers); air shapes are round.
//
//   fx.ring(x, y, z, { kind, r0, r1, life, w, cols, ... })     kinds: 'circle' 'ellipse' 'hex' 'jagged' 'crescent'
//                                                               'directional' 'arcs' 'star' 'rays'
//   fx.pulses(x, y, z, { n: 3, gap: 0.08, ...ring })            concentric pulses
//   fx.decal(kind, x, y, opts)                                  kinds: 'crack' 'scorch' 'streak' 'glyph'
//   drawGlyph(c, kind, X, Y, rpx, squash, rot, n, seed)         (fillStyle set) 'circle' 'ticks' 'reticle' 'hexgrid'
//                                                               'hexring' 'card' 'star' 'constellation' 'seven' 'dice'
// ring opts: r0 0.3, r1 3 (ft), life 0.35, delay 0, w 2 (px), cols ['#fff', col] (a life ramp; the head colour is the
//   bright core), squash (0.6 ground / 1 air), dir 0 + arc 2.4 (crescent, directional), n (hex/jagged/arcs/star/rays),
//   spin (rad/s), rot, layer 'ground'|'air', add true, rt, radius 'easeOutCubic', alpha 'fadeOut', thin 0.6
import { Pool } from './pool.js';
import { curve, at } from './curves.js';
import { line, ring as ringPx, crescent, poly, star4, bitmap, BITMAPS, diamond, pattern, disc } from './raster.js';
import { TAU, hash } from './util.js';
import { rampOf } from './particles.js';

const KINDS = { circle: 0, ellipse: 1, hex: 2, jagged: 3, crescent: 4, directional: 5, arcs: 6, star: 7, rays: 8 };
const DCK = { crack: 0, scorch: 1, streak: 2, glyph: 3 };
const LUTS = new Map();
const lut = (s) => { if (s instanceof Float32Array) return s; let l = LUTS.get(s); if (!l) LUTS.set(s, l = curve(s)); return l; };

// ---------------------------------------------------------------- glyphs (ground marks, aura ground, decals)
const GX = new Float32Array(24), GY = new Float32Array(24);
export function drawGlyph(c, kind, X, Y, r, sq, rot, n = 12, seed = 1) {
  switch (kind) {
    case 'circle': ringPx(c, X, Y, r, r * sq, 1); break;
    case 'ticks': {
      ringPx(c, X, Y, r, r * sq, 1);
      for (let i = 0; i < n; i++) { const a = rot + (i / n) * TAU, l = i % 3 === 0 ? 3 : 1.5; line(c, X + Math.cos(a) * (r + 1), Y + Math.sin(a) * (r + 1) * sq, X + Math.cos(a) * (r + 1 + l), Y + Math.sin(a) * (r + 1 + l) * sq, 1); }
      break;
    }
    case 'reticle': {
      for (let i = 0; i < 4; i++) { const a = rot + (i / 4) * TAU + 0.2; ringPx(c, X, Y, r, r * sq, 1, a, a + TAU / 4 - 0.4); }
      ringPx(c, X, Y, r * 0.45, r * 0.45 * sq, 1);
      for (let i = 0; i < 4; i++) { const a = rot + (i / 4) * TAU; line(c, X + Math.cos(a) * r * 0.75, Y + Math.sin(a) * r * 0.75 * sq, X + Math.cos(a) * (r + 2), Y + Math.sin(a) * (r + 2) * sq, 1); }
      c.fillRect(Math.round(X), Math.round(Y), 1, 1);
      break;
    }
    case 'hexgrid': {
      const s = Math.max(3, n), h = s * Math.sqrt(3);
      const cols = Math.ceil(r / (s * 1.5)) + 1, rows = Math.ceil(r / h) + 1;
      for (let i = -cols; i <= cols; i++) for (let j = -rows; j <= rows; j++) {
        const cx = i * s * 1.5, cy = (j + (i & 1 ? 0.5 : 0)) * h;
        if (cx * cx + cy * cy > r * r) continue;
        poly(c, X + cx, Y + cy * sq, s, s * sq, 6, 0, 1);
      }
      break;
    }
    case 'hexring': poly(c, X, Y, r, r * sq, 6, rot, 1); poly(c, X, Y, r * 0.7, r * 0.7 * sq, 6, rot + Math.PI / 6, 1); break;
    case 'card': {
      const ca = Math.cos(rot), sa = Math.sin(rot), hw = r * 0.6, hh = r;
      const px = (u, v) => X + ca * u - sa * v, py = (u, v) => Y + (sa * u + ca * v) * sq;
      line(c, px(-hw, -hh), py(-hw, -hh), px(hw, -hh), py(hw, -hh)); line(c, px(hw, -hh), py(hw, -hh), px(hw, hh), py(hw, hh));
      line(c, px(hw, hh), py(hw, hh), px(-hw, hh), py(-hw, hh)); line(c, px(-hw, hh), py(-hw, hh), px(-hw, -hh), py(-hw, -hh));
      diamond(c, X, Y, Math.max(1, r * 0.22), Math.max(1, r * 0.32 * sq));
      break;
    }
    case 'star': {
      const k = Math.max(4, n);
      for (let i = 0; i < k * 2; i++) { const a = rot + (i / (k * 2)) * TAU, rr = i & 1 ? r * 0.42 : r; GX[i] = X + Math.cos(a) * rr; GY[i] = Y + Math.sin(a) * rr * sq; }
      for (let i = 0; i < k * 2; i++) line(c, GX[i], GY[i], GX[(i + 1) % (k * 2)], GY[(i + 1) % (k * 2)], 1);
      break;
    }
    case 'constellation': {
      const k = Math.min(10, Math.max(3, n));
      for (let i = 0; i < k; i++) { const a = rot + hash(seed + i * 3) * TAU, d = r * (0.3 + 0.7 * hash(seed + i * 3 + 1)); GX[i] = X + Math.cos(a) * d; GY[i] = Y + Math.sin(a) * d * sq; }
      for (let i = 1; i < k; i++) line(c, GX[i - 1], GY[i - 1], GX[i], GY[i], 1);
      if (k > 4) line(c, GX[0], GY[0], GX[(k / 2) | 0], GY[(k / 2) | 0], 1);
      for (let i = 0; i < k; i++) star4(c, GX[i], GY[i], hash(seed + i) < 0.4 ? 2 : 1);
      break;
    }
    case 'seven': { const k = Math.max(1, Math.round(r / 5)); ringPx(c, X, Y, r, r * sq, 1); bitmap(c, BITMAPS.seven, X - 1.5 * k, Y - 2.5 * k, k); break; }
    case 'dice': { const k = Math.max(2, Math.round(r * 0.5)); line(c, X - k, Y - k * sq, X + k, Y - k * sq); line(c, X + k, Y - k * sq, X + k, Y + k * sq); line(c, X + k, Y + k * sq, X - k, Y + k * sq); line(c, X - k, Y + k * sq, X - k, Y - k * sq); c.fillRect(Math.round(X), Math.round(Y), 1, 1); c.fillRect(Math.round(X - k / 2), Math.round(Y - k * sq / 2), 1, 1); c.fillRect(Math.round(X + k / 2), Math.round(Y + k * sq / 2), 1, 1); break; }
    default: ringPx(c, X, Y, r, r * sq, 1);
  }
}

export function createShapes(core) {
  const rings = new Pool(() => ({ kind: 0, x: 0, y: 0, z: 0, r0: 0, r1: 1, life: 0.3, age: 0, delay: 0, w: 2, ramp: null, squash: 1, rot: 0, spin: 0, dir: 0, arc: 2.4, n: 6, seed: 0, layer: 0, add: true, rt: false, radC: null, alphaC: null, thin: 0.6 }), 160);
  const decals = new Pool(() => ({ kind: 0, glyph: 'circle', x: 0, y: 0, life: 2, age: 0, fade: 0.4, grow: 0.08, a0: 1, col: '#000', col2: null, r: 1, rot: 0, spin: 0, n: 12, seed: 0, sq: 0.6, w: 1, add: false, seg: new Float32Array(160), ns: 0, rt: false }), 80);

  function ring(x, y, z = 0, o = {}) {
    rings.setCap(core.Q.budget.rings);
    const r = rings.get();
    if (!r) return null;
    const layer = o.layer || (z > 0.5 ? 'air' : 'ground');
    r.kind = KINDS[o.kind || 'ellipse'] ?? 1; r.x = x; r.y = y; r.z = z;
    r.r0 = o.r0 ?? 0.3; r.r1 = o.r1 ?? 3; r.life = o.life ?? 0.35; r.age = 0; r.delay = o.delay || 0; r.w = o.w ?? 2;
    r.ramp = o.cols ? rampOf(o.cols) : rampOf(['#ffffff', '#9fffe0', '#22e978']);
    r.squash = o.squash ?? (r.kind === 0 ? 1 : layer === 'ground' ? 0.6 : 1); r.rot = o.rot ?? Math.random() * TAU; r.spin = o.spin || 0;
    r.dir = o.dir || 0; r.arc = o.arc ?? 2.4; r.n = o.n || (r.kind === 3 ? 18 : r.kind === 6 ? 3 : r.kind === 7 ? 8 : r.kind === 8 ? 12 : 6);
    r.seed = (Math.random() * 1e6) | 0; r.layer = layer === 'ground' ? 1 : 0; r.add = o.add ?? true; r.rt = !!o.rt;
    r.radC = lut(o.radius || 'easeOutCubic'); r.alphaC = lut(o.alpha || 'fadeOut'); r.thin = o.thin ?? 0.6;
    return r;
  }
  function pulses(x, y, z = 0, o = {}) {
    const n = o.n || 3, gap = o.gap ?? 0.08;
    for (let i = 0; i < n; i++) { const r = ring(x, y, z, o); if (r) { r.delay = (o.delay || 0) + i * gap; r.r1 *= 1 - i * 0.12; } }
  }
  function decal(kind, x, y, o = {}) {
    decals.setCap(core.Q.budget.decals);
    const d = decals.get();
    if (!d) return null;
    d.kind = DCK[kind] ?? 3; d.glyph = o.glyph || 'circle'; d.x = x; d.y = y; d.life = o.life ?? (kind === 'glyph' ? 1.2 : 2.5); d.age = 0;
    d.fade = o.fade ?? 0.5; d.grow = o.grow ?? 0.08; d.a0 = o.alpha ?? 1; d.col = o.col || (kind === 'crack' ? '#1a1024' : '#22e978');
    d.col2 = o.col2 || null; d.r = o.r ?? 2; d.rot = o.rot ?? Math.random() * TAU; d.spin = o.spin || 0; d.n = o.n || 12;
    d.seed = (Math.random() * 1e6) | 0; d.sq = o.squash ?? 0.6; d.w = o.w || 1; d.add = !!o.add; d.rt = !!o.rt; d.ns = 0;
    if (d.kind === 0) buildCrack(d, o.branches || 5);
    return d;
  }
  // cracks: random walks out from the centre with a few side branches, in feet offsets (x0,y0,x1,y1 per segment)
  function buildCrack(d, nb) {
    const seg = d.seg, max = seg.length / 4;
    let k = 0;
    const walk = (x, y, a, len, steps, depth) => {
      for (let s = 0; s < steps && k < max; s++) {
        a += (Math.random() - 0.5) * 0.9;
        const l = (len / steps) * (0.6 + Math.random() * 0.8), nx = x + Math.cos(a) * l, ny = y + Math.sin(a) * l;
        seg[k * 4] = x; seg[k * 4 + 1] = y; seg[k * 4 + 2] = nx; seg[k * 4 + 3] = ny; k++;
        if (depth < 1 && Math.random() < 0.3) walk(nx, ny, a + (Math.random() < 0.5 ? -1 : 1) * (0.6 + Math.random() * 0.6), len * 0.4, 2, depth + 1);
        x = nx; y = ny;
      }
    };
    for (let i = 0; i < nb; i++) walk(0, 0, (i / nb) * TAU + Math.random() * 0.8, d.r * (0.6 + Math.random() * 0.6), 4, 0);
    d.ns = k;
  }
  function update(dtR, dtS) {
    for (let i = rings.n - 1; i >= 0; i--) {
      const r = rings.items[i], d = r.rt ? dtR : dtS;
      if (r.delay > 0) { r.delay -= d; continue; }
      r.age += d; r.rot += r.spin * d;
      if (r.age >= r.life) rings.kill(i);
    }
    for (let i = decals.n - 1; i >= 0; i--) {
      const q = decals.items[i], d = q.rt ? dtR : dtS;
      q.age += d; q.rot += q.spin * d;
      if (q.age >= q.life) decals.kill(i);
    }
  }
  function drawRing(c, r) {
    const t = r.age / r.life, PPF = core.PPF;
    const a = Math.round(at(r.alphaC, t) * 8) / 8;
    if (a <= 0) return;
    const X = Math.round(r.x * PPF), Y = Math.round((r.y - r.z * core.HZ) * PPF);
    const rad = (r.r0 + (r.r1 - r.r0) * at(r.radC, t)) * PPF, ry = rad * r.squash;
    const w = Math.max(1, Math.round(r.w * (1 - t * r.thin)));
    const col = r.ramp[Math.min(15, ((t * 15.99) | 0) + 3)], hot = r.ramp[(t * 8) | 0];
    c.globalAlpha = a;
    for (let pass = 0; pass < 2; pass++) {
      if (pass === 1 && w < 2 && r.kind !== 8) break;
      c.fillStyle = pass ? hot : col;
      const ww = pass ? 1 : w;
      switch (r.kind) {
        case 0: case 1: ringPx(c, X, Y, rad, ry, ww); break;
        case 2: poly(c, X, Y, rad, ry, 6, r.rot, ww); break;
        case 3: {
          const tick = (r.age * 20) | 0, n = r.n;
          let px = 0, py = 0, fx0 = 0, fy0 = 0;
          for (let i = 0; i <= n; i++) {
            const k = i % n, an = r.rot + (k / n) * TAU, jr = rad * (0.82 + 0.36 * hash(r.seed + k * 13 + tick * 101));
            const x = X + Math.cos(an) * jr, y = Y + Math.sin(an) * jr * r.squash;
            if (i === 0) { fx0 = x; fy0 = y; } else line(c, px, py, i === n ? fx0 : x, i === n ? fy0 : y, ww);
            px = x; py = y;
          }
          break;
        }
        case 4: crescent(c, X, Y, rad, ry, pass ? 1 : w + 1, r.dir - r.arc / 2, r.dir + r.arc / 2); break;
        case 5: {
          // a wave pushed along dir: longer in front, its centre carried forward
          const f = 0.35 * rad, cx = X + Math.cos(r.dir) * f, cy = Y + Math.sin(r.dir) * f * r.squash;
          crescent(c, cx, cy, rad * 1.15, ry * 1.15, pass ? 1 : w + 1, r.dir - r.arc / 2, r.dir + r.arc / 2);
          ringPx(c, X, Y, rad * 0.7, ry * 0.7, 1, r.dir + Math.PI - 0.8, r.dir + Math.PI + 0.8);
          break;
        }
        case 6: for (let k = 0; k < r.n; k++) { const a0 = r.rot + (k / r.n) * TAU; ringPx(c, X, Y, rad, ry, ww, a0, a0 + (TAU / r.n) * 0.45); } break;
        case 7: {
          const n = r.n;
          for (let k = 0; k < n * 2; k++) { const an = r.rot + (k / (n * 2)) * TAU, rr = k & 1 ? rad * 0.55 : rad; GX[k] = X + Math.cos(an) * rr; GY[k] = Y + Math.sin(an) * rr * r.squash; }
          for (let k = 0; k < n * 2; k++) line(c, GX[k], GY[k], GX[(k + 1) % (n * 2)], GY[(k + 1) % (n * 2)], ww);
          break;
        }
        case 8: {
          if (pass) break;
          for (let k = 0; k < r.n; k++) {
            const an = r.rot + (k / r.n) * TAU + (hash(r.seed + k) - 0.5) * 0.3, inr = rad * 0.55, outr = rad * (0.85 + hash(r.seed + k * 7) * 0.4);
            line(c, X + Math.cos(an) * inr, Y + Math.sin(an) * inr * r.squash, X + Math.cos(an) * outr, Y + Math.sin(an) * outr * r.squash, 1);
          }
          c.fillStyle = hot;
          break;
        }
        default: break;
      }
    }
  }
  // ctx in camera transform
  function draw(c, layer) {
    const L = layer === 'ground' ? 1 : 0;
    if (L === 1) drawDecals(c);
    let mode = '';
    for (let i = 0; i < rings.n; i++) {
      const r = rings.items[i];
      if (r.layer !== L || r.delay > 0) continue;
      const m = r.add ? 'lighter' : 'source-over';
      if (m !== mode) { c.globalCompositeOperation = mode = m; }
      drawRing(c, r);
    }
    c.globalAlpha = 1; c.globalCompositeOperation = 'source-over';
  }
  function drawDecals(c) {
    const PPF = core.PPF;
    for (let i = 0; i < decals.n; i++) {
      const d = decals.items[i], t = d.age / d.life;
      const fadeK = t > 1 - d.fade ? (1 - t) / d.fade : 1, a = Math.round(d.a0 * fadeK * 8) / 8;
      if (a <= 0) continue;
      const X = Math.round(d.x * PPF), Y = Math.round(d.y * PPF), grow = d.grow > 0 ? Math.min(1, d.age / d.grow) : 1;
      c.globalCompositeOperation = d.add ? 'lighter' : 'source-over';
      switch (d.kind) {
        case 0: {                                                                       // crack: dark line + a lit lip
          const n = Math.ceil(d.ns * grow);
          c.globalAlpha = a;
          if (d.col2) { c.fillStyle = d.col2; for (let k = 0; k < n; k++) line(c, X + d.seg[k * 4] * PPF, Y + d.seg[k * 4 + 1] * PPF * d.sq + 1, X + d.seg[k * 4 + 2] * PPF, Y + d.seg[k * 4 + 3] * PPF * d.sq + 1, 1); }
          c.fillStyle = d.col;
          for (let k = 0; k < n; k++) line(c, X + d.seg[k * 4] * PPF, Y + d.seg[k * 4 + 1] * PPF * d.sq, X + d.seg[k * 4 + 2] * PPF, Y + d.seg[k * 4 + 3] * PPF * d.sq, k < d.ns / 3 ? d.w + 1 : d.w);
          break;
        }
        case 1: { const f = pattern(d.col, a * 0.6); if (f) { c.globalAlpha = 1; c.fillStyle = f; disc(c, X, Y, d.r * PPF * grow, d.r * PPF * d.sq * grow); } break; }   // scorch
        case 2: {                                                                       // streak: a dithered floor smear along rot
          const f = pattern(d.col, a * 0.7); if (!f) break;
          c.globalAlpha = 1; c.fillStyle = f;
          const L = d.r * PPF * grow;
          line(c, X, Y, X + Math.cos(d.rot) * L, Y + Math.sin(d.rot) * L * d.sq, d.w + 1);
          break;
        }
        default: c.globalAlpha = a; c.fillStyle = d.col; drawGlyph(c, d.glyph, X, Y, d.r * PPF * (0.6 + 0.4 * grow), d.sq, d.rot, d.n, d.seed);
      }
    }
    c.globalAlpha = 1; c.globalCompositeOperation = 'source-over';
  }
  return { ring, pulses, decal, update, draw, get count() { return rings.n + decals.n; }, clear() { rings.clear(); decals.clear(); } };
}
