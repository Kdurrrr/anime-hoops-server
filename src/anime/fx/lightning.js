// fx/lightning.js - procedural bolts: midpoint displacement with subdivisions, 1-4 branches, tapering, a white-hot core
// over a coloured glow (additive), short lives and regeneration at intervals. Geometry is cached in the bolt's own
// frame (u along A->B, v across, both as fractions of |AB|), so a bolt between two moving things (two hands, a hand
// and the ball) follows them every frame and is only rebuilt when it regenerates, never per frame.
//
//   fx.bolt(a, b, opts)          between two anchors (athletes with opts.jA / opts.jB joints, balls, {x,y,z} points)
//   fx.arcs(athlete, opts)       n short arcs jumping around a body (rest crackle; Flash)
//   fx.crawl(x, y, opts)         a branching discharge crawling along the floor (ground layer)
//   fx.strike(x, y, opts)        a column from the sky to the floor
// opts: life [0.04, 0.12] s, regen [0.035, 0.1] s (re-shape interval), branches [1, 3], disp 0.22 (jaggedness),
//   w 2 (px at the root), cols [core, colour, glow], layer 'air'|'ground', rt (real-time clock), offA/offB {x,y,z} ft,
//   stretch 0 (0..1: a high-speed bolt's kinks lean back along the bolt), alpha 1,
//   dark null (a colour: a dark contour drawn under the bolt, normal blend, 2 px wider - SKARP's forceful bolts read on
//   any floor; null = as before)
import { Pool } from './pool.js';
import { line } from './raster.js';
import { R, TAU, anchorAt, pt } from './util.js';

const MAXP = 128;
const DEF_COLS = ['#fffbe0', '#ffd52a', '#f57d19'];
const slot = () => ({ ref: null, joint: null, ox: 0, oy: 0, oz: 0 });

export function createLightning(core) {
  const pool = new Pool(() => ({ A: slot(), B: slot(), u: new Float32Array(MAXP), v: new Float32Array(MAXP), segS: new Int16Array(6), segN: new Int16Array(6), nseg: 0, age: 0, life: 0.1, regen: 0.06, regenT: 0, opts: null, cols: DEF_COLS, w: 2, layer: 0, rt: false, alpha: 1, depth: 4, nb: 2, disp: 0.22, stretch: 0, dark: null }), 64);
  const PA = pt(), PB = pt();
  const su = new Float32Array(MAXP), sv = new Float32Array(MAXP);

  // midpoint displacement from (u0,v0) to (u1,v1) into b.u/b.v starting at index k; returns the point count
  function polyline(b, k, u0, v0, u1, v1, depth, disp) {
    su[0] = u0; sv[0] = v0; su[1] = u1; sv[1] = v1;
    let n = 2;
    for (let d = 0; d < depth && n * 2 - 1 <= MAXP - k; d++) {
      // expand in place from the back
      for (let i = n - 1; i >= 0; i--) { su[i * 2] = su[i]; sv[i * 2] = sv[i]; }
      const amp = disp * 0.5 ** d;
      for (let i = 1; i < n * 2 - 1; i += 2) {
        const ua = su[i - 1], va = sv[i - 1], ub = su[i + 1], vb = sv[i + 1];
        // displaced across the sub-segment; a stretched bolt's kinks also slip back toward its root
        const q = (Math.random() - 0.5) * 2 * amp, back = b.stretch * 0.3 * Math.random();
        su[i] = (ua + ub) / 2 - (vb - va) * q - (ub - ua) * back;
        sv[i] = (va + vb) / 2 + (ub - ua) * q - (vb - va) * back;
      }
      n = n * 2 - 1;
    }
    for (let i = 0; i < n; i++) { b.u[k + i] = su[i]; b.v[k + i] = sv[i]; }
    return n;
  }
  function shape(b) {
    const depth = Math.min(b.depth, core.Q.budget.boltDepth);
    let n = polyline(b, 0, 0, 0, 1, 0, depth, b.disp);
    b.segS[0] = 0; b.segN[0] = n; b.nseg = 1;
    let k = n;
    for (let j = 0; j < b.nb && b.nseg < 6; j++) {
      const i = Math.floor(n * (0.15 + Math.random() * 0.6));
      const ang = (Math.random() < 0.5 ? -1 : 1) * (0.35 + Math.random() * 0.6), L = 0.18 + Math.random() * 0.35;
      const u0 = b.u[i], v0 = b.v[i];
      const m = polyline(b, k, u0, v0, u0 + Math.cos(ang) * L, v0 + Math.sin(ang) * L, Math.max(1, depth - 2), b.disp * 1.2);
      if (m < 2) break;
      b.segS[b.nseg] = k; b.segN[b.nseg] = m; b.nseg++; k += m;
    }
  }
  function setSlot(s, ref, joint, off) {
    s.ref = ref; s.joint = joint || (ref && ref.J ? 'chest' : null);
    s.ox = off ? off.x || 0 : 0; s.oy = off ? off.y || 0 : 0; s.oz = off ? off.z || 0 : 0;
  }
  function bolt(a, bb, o = {}) {
    const b = pool.n < core.Q.budget.bolts ? pool.get() : null;
    if (!b) return null;
    setSlot(b.A, a, o.jA, o.offA); setSlot(b.B, bb, o.jB, o.offB);
    b.age = 0; b.life = R(o.life || [0.04, 0.12]); b.regen = R(o.regen || [0.035, 0.1]); b.regenT = b.regen;
    b.cols = o.cols || DEF_COLS; b.w = o.w || 2; b.layer = o.layer === 'ground' ? 1 : 0; b.rt = !!o.rt; b.alpha = o.alpha ?? 1;
    b.depth = o.depth || 5; b.nb = Math.round(R(o.branches ?? [1, 3])); b.disp = o.disp ?? 0.22; b.stretch = o.stretch || 0; b.dark = o.dark || null;
    shape(b);
    return b;
  }
  // short arcs around a body: between two points on a loose cylinder around the athlete
  function arcs(p, o = {}) {
    const n = o.n || 1, r = o.r || 1.1, H = (p.d && p.d.H) || 6.4;
    let k = 0;
    for (let i = 0; i < n; i++) {
      const a0 = Math.random() * TAU, a1 = a0 + (Math.random() < 0.5 ? -1 : 1) * (0.6 + Math.random() * 1.4);
      const z0 = (o.z ? R(o.z) : Math.random() * H * 0.9), z1 = Math.max(0, z0 + (Math.random() - 0.5) * H * 0.5);
      const r0 = r * (0.6 + Math.random() * 0.5), r1 = r * (0.6 + Math.random() * 0.5);
      OA.x = Math.cos(a0) * r0; OA.y = Math.sin(a0) * r0 * 0.7; OA.z = z0;
      OB.x = Math.cos(a1) * r1; OB.y = Math.sin(a1) * r1 * 0.7; OB.z = z1;
      AO.life = o.life || BASE_ARC.life; AO.branches = o.branches ?? BASE_ARC.branches; AO.w = o.w || 1; AO.disp = o.disp ?? 0.35;
      AO.depth = o.depth || 3; AO.cols = o.cols; AO.layer = o.layer; AO.rt = o.rt; AO.alpha = o.alpha; AO.regen = o.regen; AO.stretch = o.stretch;
      if (bolt(p, p, AO)) k++;
    }
    return k;
  }
  const OA = { x: 0, y: 0, z: 0 }, OB = { x: 0, y: 0, z: 0 }, BASE_ARC = { life: [0.05, 0.1], branches: [0, 1] };
  const AO = { jA: 'feet', jB: 'feet', offA: OA, offB: OB, life: null, branches: null, w: 1, disp: 0.35, depth: 3, cols: null, layer: null, rt: false, alpha: 1, regen: null, stretch: 0 };
  const fixed = (x, y, z) => ({ x, y, z });
  function crawl(x, y, o = {}) {
    const n = o.n || 3, len = o.len || 3;
    for (let i = 0; i < n; i++) {
      const d = (o.dir ?? Math.random() * TAU) + (n > 1 ? (i - (n - 1) / 2) * (o.fan ?? 1.2) : 0) + (Math.random() - 0.5) * 0.4;
      const L = len * (0.6 + Math.random() * 0.5);
      bolt(fixed(x, y, 0), fixed(x + Math.cos(d) * L, y + Math.sin(d) * L, 0), { life: [0.08, 0.18], branches: [1, 3], disp: 0.3, w: 1, layer: 'ground', ...o });
    }
  }
  function strike(x, y, o = {}) {
    return bolt(fixed(x + (Math.random() - 0.5) * 2, y - 2, o.h || 26), fixed(x, y, 0), { life: [0.12, 0.2], regen: [0.03, 0.05], branches: [2, 4], disp: 0.12, w: 3, depth: 5, ...o });
  }

  function update(dtR, dtS) {
    for (let i = pool.n - 1; i >= 0; i--) {
      const b = pool.items[i], d = b.rt ? dtR : dtS;
      if (d === 0) continue;
      b.age += d;
      if (b.age >= b.life) { b.A.ref = b.B.ref = null; pool.kill(i); continue; }
      b.regenT -= d;
      if (b.regenT <= 0) { b.regenT = b.regen; shape(b); }
    }
  }
  function resolve(s, out) {
    if (!anchorAt(s.ref, s.joint, out)) return false;
    out.x += s.ox; out.y += s.oy; out.z += s.oz;
    return true;
  }
  // ctx in camera transform; layer 'air' | 'ground'
  function draw(c, layer) {
    const L = layer === 'ground' ? 1 : 0, PPF = core.PPF, HZ = core.HZ;
    let any = false;
    for (let i = 0; i < pool.n; i++) {
      const b = pool.items[i];
      if (b.layer !== L) continue;
      if (!resolve(b.A, PA) || !resolve(b.B, PB)) continue;
      if (!any) { any = true; c.globalCompositeOperation = 'lighter'; }
      const ax = PA.x * PPF, ay = (PA.y - PA.z * HZ) * PPF, dx = PB.x * PPF - ax, dy = (PB.y - PB.z * HZ) * PPF - ay;
      // flicker: a fresh bolt is full bright, then it stutters
      const fl = b.age < 0.02 ? 1 : 0.55 + Math.random() * 0.45, A = Math.round(fl * b.alpha * 8) / 8;
      if (b.dark) {
        // the dark contour (normal blend), under the glow
        c.globalCompositeOperation = 'source-over'; c.fillStyle = b.dark; c.globalAlpha = Math.min(1, A * 0.85);
        for (let s = 0; s < b.nseg; s++) {
          const st = b.segS[s], n = b.segN[s], w0 = (s === 0 ? b.w : Math.max(1, b.w - 1)) + 2;
          let px = ax + dx * b.u[st] - dy * b.v[st], py = ay + dy * b.u[st] + dx * b.v[st];
          for (let k = 1; k < n; k++) {
            const u = b.u[st + k], v = b.v[st + k], x = ax + dx * u - dy * v, y = ay + dy * u + dx * v;
            line(c, px, py, x, y, Math.max(2, Math.round(w0 * (0.45 + 0.55 * (1 - k / n)))));
            px = x; py = y;
          }
        }
        c.globalCompositeOperation = 'lighter';
      }
      for (let layerPass = 0; layerPass < 3; layerPass++) {
        c.fillStyle = b.cols[2 - layerPass];
        c.globalAlpha = layerPass === 0 ? A * 0.5 : A;
        for (let s = 0; s < b.nseg; s++) {
          const st = b.segS[s], n = b.segN[s], w0 = s === 0 ? b.w : Math.max(1, b.w - 1);
          let px = ax + dx * b.u[st] - dy * b.v[st], py = ay + dy * b.u[st] + dx * b.v[st];
          for (let k = 1; k < n; k++) {
            const u = b.u[st + k], v = b.v[st + k], x = ax + dx * u - dy * v, y = ay + dy * u + dx * v;
            const taper = 1 - k / n, w = layerPass === 2 ? 1 : Math.max(1, Math.round(w0 * (0.45 + 0.55 * taper)) + (layerPass === 0 ? 2 : 0));
            if (layerPass === 2 && taper < 0.25 && s > 0) { px = x; py = y; continue; }
            line(c, px, py, x, y, w);
            px = x; py = y;
          }
        }
      }
    }
    if (any) { c.globalCompositeOperation = 'source-over'; c.globalAlpha = 1; }
  }
  return { bolt, arcs, crawl, strike, update, draw, get count() { return pool.n; }, clear() { for (let i = 0; i < pool.n; i++) pool.items[i].A.ref = pool.items[i].B.ref = null; pool.clear(); } };
}
