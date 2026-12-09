// fx/dunk/cracks4.js - the request-14 crater geometry (s.19 "crater architecture"): depression shapes, raised-edge
// geometry and one fracture pattern per Style. Pure and deterministic: everything comes from the crater's own prng
// stream (crater.js passes it in), in feet, centred on the impact. Nothing here draws (crater.js bakes it).
//
//   depPoly(cp, r, Rd, rot0, dirA)        -> { n, x, y, ang, rad }  the depression outline
//   edgeSlabs(cp, dep, r, dirA, LIGHT)     -> slabs [{ x1..y4, lit, spike, form }]  the raised, broken edge
//   cracks4(kind, X)                       pushes into X.cr: cracks [{ pts, w, br, en, taper, dash }], rings
//                                          (segments, arcs, or { pl: polyline }), seams [{ x1, y1, x2, y2, w }],
//                                          pits [{ x, y, r, d }], skids [{ x1, y1, x2, y2, w }]; false = unknown kind
// Crack polylines start near the depression edge and run outward; `taper: 'both'` thins both ends (a cut), `dash: n`
// leaves every other run of n segments out (a stutter).
const TAU = Math.PI * 2;
const lerp = (a, b, k) => a + (b - a) * k;

// ---------------------------------------------------------------- the depression
export function depPoly(cp, r, Rd, rot0, dirA) {
  const shape = cp.dep || 'round';
  const xs = [], ys = [];
  const push = (a, rr) => { xs.push(Math.cos(a) * rr); ys.push(Math.sin(a) * rr); };
  if (shape === 'crescent') {
    // an outer arc around the back and an inner arc that bites in: thick in the middle, sharp at the tips
    const g = 0.7, n = 11, R1 = Rd * 1.15;
    for (let i = 0; i < n; i++) { const t = i / (n - 1); push(dirA + g + t * (TAU - 2 * g), R1 * (1 + 0.04 * (r() * 2 - 1))); }
    for (let i = n - 2; i > 0; i--) { const t = i / (n - 1); push(dirA + g + t * (TAU - 2 * g), R1 * (1 - 0.72 * Math.sin(Math.PI * t))); }
  } else {
    let N = 10 + r.int(5), f = () => 1 + (0.14 + 0.18 * r()) * (r() * 2 - 1), rot = rot0;
    const irr = 0.12 + 0.16 * r();
    switch (shape) {
      case 'perfect': N = 20; f = () => 1; break;
      case 'round': f = () => 1 + irr * (r() * 2 - 1); break;
      case 'deep': N = 11 + r.int(4); f = () => 1 + 0.1 * (r() * 2 - 1); break;
      case 'shallow': N = 16; f = () => 1.25 * (1 + 0.08 * (r() * 2 - 1)); break;
      case 'terrace': N = 16; f = () => 1 + 0.05 * (r() * 2 - 1); break;
      case 'pit': N = 12; f = () => 1 + 0.1 * (r() * 2 - 1); break;
      case 'poly': N = 7; f = () => 1.05 + 0.08 * (r() * 2 - 1); break;
      case 'oval': N = 16; f = () => 1 + 0.06 * (r() * 2 - 1); break;
      case 'square': N = 4; rot = dirA + Math.PI / 4; f = () => 1.3; break;
      case 'diamond': N = 4; rot = dirA; f = () => 1.2; break;
      case 'star5': N = 10; rot = dirA; f = (i) => (i & 1 ? 0.58 : 1.32); break;
      case 'star': N = 10; f = (i) => (i & 1 ? 0.5 + 0.2 * r() : 1.1 + 0.35 * r()); break;
      case 'scallop': N = 28; f = (i, a) => 0.86 + 0.22 * Math.abs(Math.sin(3.5 * (a - rot0))); break;
      case 'twin': N = 24; rot = dirA; f = (i, a) => 0.5 + 0.7 * Math.cos(a - dirA - Math.PI / 2) ** 2; break;
      case 'lopsided': { N = 13; const side = r() * TAU; f = (i, a) => (0.8 + 0.5 * Math.max(0, Math.cos(a - side))) * (1 + 0.1 * (r() * 2 - 1)); break; }
      default: break;
    }
    for (let i = 0; i < N; i++) { const a = rot + (i / N) * TAU; push(a, Rd * f(i, a)); }
  }
  // stretch along the dunk (or across it: a negative stretch) and shift the hole along it
  const st = cp.stretch || 1, sh = (cp.shift || 0) * Rd, ux = Math.cos(dirA), uy = Math.sin(dirA);
  const n = xs.length, x = new Float32Array(n), y = new Float32Array(n), ang = new Float32Array(n), rad = new Float32Array(n);
  const kAl = st > 0 ? Math.pow(st, 0.8) : 1 / Math.pow(Math.abs(st), 0.35), kAc = st > 0 ? 1 / Math.pow(st, 0.35) : Math.pow(Math.abs(st), 0.8);
  for (let i = 0; i < n; i++) {
    const al = xs[i] * ux + ys[i] * uy, ac = -xs[i] * uy + ys[i] * ux, A = al * kAl + sh, C = ac * kAc;
    x[i] = A * ux - C * uy; y[i] = A * uy + C * ux; ang[i] = Math.atan2(y[i], x[i]); rad[i] = Math.hypot(x[i], y[i]);
  }
  return { n, x, y, ang, rad };
}

// ---------------------------------------------------------------- the raised edge
export function edgeSlabs(cp, dep, r, dirA, LIGHT) {
  const out = [], form = cp.edge || 'slab', n = dep.n, { x, y } = dep;
  if (form === 'none' || form === 'clean') return out;
  for (let i = 0; i < n; i++) {
    const j = (i + 1) % n, mx = (x[i] + x[j]) / 2, my = (y[i] + y[j]) / 2, ml = Math.hypot(mx, my) || 1, nx = mx / ml, ny = my / ml;
    const lit = nx * LIGHT.x + ny * LIGHT.y, fw = Math.cos(Math.atan2(ny, nx) - dirA);
    if (form === 'spike') {
      if (r() < 0.25) continue;
      const tl = 1.45 + 0.75 * r(), bx = (x[i] + mx) / 2, by = (y[i] + my) / 2, ex = (x[j] + mx) / 2, ey = (y[j] + my) / 2, sk = (r() - 0.5) * 0.4;
      out.push({ x1: bx, y1: by, x2: ex, y2: ey, x3: mx * tl - ny * ml * sk, y3: my * tl + nx * ml * sk, x4: mx * tl - ny * ml * sk, y4: my * tl + nx * ml * sk, lit, spike: 0, form: 'spike' });
      continue;
    }
    if (form === 'blocks') {
      const k = 2 + (r() < 0.5 ? 1 : 0);
      for (let q = 0; q < k; q++) {
        if (r() < 0.25) continue;
        const s = (q + 0.5) / k, px = lerp(x[i], x[j], s) * (1.1 + 0.12 * r()), py = lerp(y[i], y[j], s) * (1.1 + 0.12 * r()), h = ml * (0.09 + 0.08 * r());
        out.push({ x1: px - h, y1: py - h, x2: px + h, y2: py - h, x3: px + h, y3: py + h, x4: px - h, y4: py + h, lit, spike: 0, form: 'block' });
      }
      continue;
    }
    if (form === 'plow' && fw < -0.15) continue;
    const skip = form === 'thick' ? 0.08 : form === 'lip' ? 0 : form === 'plow' ? 0.05 : 0.22;
    if (r() < skip) continue;
    let o1, o2;
    if (form === 'lip') { o1 = 1.2 + 0.05 * r(); o2 = 1.2 + 0.05 * r(); }
    else if (form === 'thick') { o1 = 1.3 + 0.7 * r(); o2 = 1.3 + 0.7 * r(); }
    else if (form === 'plow') { const k = 1.22 + 0.95 * Math.max(0, fw) * (0.6 + 0.4 * r()); o1 = k; o2 = k * (0.9 + 0.2 * r()); }
    else { o1 = 1.18 + 0.5 * r(); o2 = 1.18 + 0.5 * r(); }
    out.push({ x1: x[i], y1: y[i], x2: x[j], y2: y[j], x3: x[j] * o2, y3: y[j] * o2, x4: x[i] * o1, y4: y[i] * o1, lit, spike: form === 'slab' && r() < 0.35 ? 1.25 + r() * 0.5 : 0, form: form === 'plow' ? 'thick' : form });
  }
  return out;
}

// ---------------------------------------------------------------- fracture patterns
// helpers on a crack: C(pts, w, en) / br(c, pts, w)
const C = (pts, w, en, o) => ({ pts, w, br: [], en: !!en, ...(o || {}) });
// a polyline from a function s -> [x, y] (k segments)
const path = (k, f) => { const p = []; for (let i = 0; i <= k; i++) { const q = f(i / k); p.push(q[0], q[1]); } return p; };
// a straight run from radius r0 to r1 at angle a (k segments, sideways jitter j)
const ray = (r, a, r0, r1, k, j = 0) => path(k, (s) => { const rr = lerp(r0, r1, s), o = j * (r() * 2 - 1) * (s > 0 && s < 1 ? 1 : 0.3); return [Math.cos(a) * rr - Math.sin(a) * o, Math.sin(a) * rr + Math.cos(a) * o]; });
const seg = (x1, y1, x2, y2, w = 1, en = false) => ({ x1, y1, x2, y2, w, en });
const arc = (rr, a1, a2, w = 1, en = false) => ({ arc: true, rr, a1, a2, w, en });

export function cracks4(kind, X) {
  const { cr, r, R, Rd, rot0, dirA, tn, v, mk } = X, thick = v.thick || 1, en = () => r() < v.energyP;
  const nC = Math.round(X.nC * (v.cp?.frac || 1));
  const P = cr.cracks, Rg = cr.rings;
  const ux = Math.cos(dirA), uy = Math.sin(dirA);
  switch (kind) {
    // STAR: a forward splash of long cracks, a few short ones behind (the streak is the oval depression)
    case 'streak': {
      for (let i = 0; i < nC; i++) { const fwd = i < nC * 0.7, a = dirA + (fwd ? (r() - 0.5) * 2.2 : Math.PI + (r() - 0.5) * 1.6), L = R * (fwd ? 0.8 + 0.5 * r() : 0.4 + 0.2 * r()); P.push(mk(a, L, 4 + r.int(3), 0.9, 2 * thick * (0.7 + 0.5 * r()), 1 + r.int(2), 0)); }
      for (let i = 0; i < 5; i++) { if (r() < 0.25) continue; const a0 = dirA + Math.PI + (i - 2) * 0.32; Rg.push(arc(Rd * 1.3, a0, a0 + 0.22, 1, true)); }
      break;
    }
    // GIANT: long straight fractures far past the crater, short square branches
    case 'longline': {
      const n = 6 + tn;
      for (let i = 0; i < n; i++) { const a = rot0 + (i / n) * TAU + (r() - 0.5) * 0.25, c2 = C(ray(r, a, Rd * 0.9, R * (1.25 + 0.4 * r()), 4, 0.03 * R), 3.4 * (0.8 + 0.4 * r()), en()); const at = 2 + r.int(2), bx = c2.pts[at * 2], by = c2.pts[at * 2 + 1], ba = a + (r() < 0.5 ? 1 : -1) * (1.3 + 0.3 * r()), bl = R * (0.18 + 0.15 * r()); c2.br.push({ pts: [bx, by, bx + Math.cos(ba) * bl, by + Math.sin(ba) * bl], w: 2 }); P.push(c2); }
      break;
    }
    // AIR: thin clean radial lines with short feather barbs, a clean ring
    case 'feather': {
      const n = Math.max(8, Math.round(nC * 1.2));
      for (let i = 0; i < n; i++) {
        const a = rot0 + (i / n) * TAU + (r() - 0.5) * 0.15, L = R * (0.7 + 0.45 * r()), c2 = C(ray(r, a, Rd * 0.95, Rd * 0.95 + L, 4, 0.01 * R), 1, en());
        for (let q = 1; q <= 2; q++) { const s = 0.35 + q * 0.22, rr = Rd * 0.95 + L * s, bx = Math.cos(a) * rr, by = Math.sin(a) * rr, bl = R * 0.1 * (1 - s * 0.5); for (const sg of [-1, 1]) c2.br.push({ pts: [bx, by, bx + Math.cos(a + sg * 0.55) * bl, by + Math.sin(a + sg * 0.55) * bl], w: 1 }); }
        P.push(c2);
      }
      Rg.push(arc(Rd * 1.45, 0, TAU, 1, true));
      break;
    }
    // SILVER: few, very thick fractures, a broken compression ring
    case 'heavy': {
      const n = Math.max(4, Math.round(nC * 0.55));
      for (let i = 0; i < n; i++) P.push(mk(rot0 + (i / n) * TAU + (r() - 0.5) * 0.5, R * (0.75 + 0.35 * r()), 3, 0.5, 3.4 * thick, 1, 0));
      for (let i = 0; i < 7; i++) { if (r() < 0.3) continue; const a0 = rot0 + (i / 7) * TAU; Rg.push(arc(Rd * 1.55, a0, a0 + 0.6, 2, false)); }
      break;
    }
    // BASKETBALL GOD: terraced steps (full rings) and many radial cracks
    case 'terrace': {
      for (let i = 0; i < Math.round(nC * 1.2); i++) P.push(mk(rot0 + (i / Math.round(nC * 1.2)) * TAU + (r() - 0.5) * 0.3, R * (0.7 + 0.5 * r()), 4, 0.7, 2.4 * thick, 1 + r.int(2), 0));
      for (const k of [1.4, 1.9, 2.5]) { const a0 = r() * TAU; Rg.push(arc(Rd * k, a0, a0 + TAU - 0.4, k < 2 ? 2 : 1, r() < 0.5)); }
      break;
    }
    // HONORED ONE: fractures curled hard inward (all one way), a clean shell ring, a straight seam through the centre
    case 'pinch': {
      for (let i = 0; i < nC; i++) {
        const a = rot0 + (i / nC) * TAU, L = R * (0.7 + 0.35 * r()), c2 = mk(a, L, 7, 0.2, 1.6 * thick, 1, 0), sw = 2.1;
        const curl = (p) => { for (let j = 0; j < p.length; j += 2) { const rr = Math.hypot(p[j], p[j + 1]), th = Math.atan2(p[j + 1], p[j]) + sw * Math.pow(rr / R, 1.3); p[j] = Math.cos(th) * rr; p[j + 1] = Math.sin(th) * rr; } };
        curl(c2.pts); for (const b of c2.br) curl(b.pts); c2.en = true; P.push(c2);
      }
      Rg.push(arc(Rd * 1.25, 0, TAU, 1, true));
      const sa = dirA + Math.PI / 2;
      cr.seams.push({ x1: -Math.cos(sa) * R * 1.05, y1: -Math.sin(sa) * R * 1.05, x2: Math.cos(sa) * R * 1.05, y2: Math.sin(sa) * R * 1.05, w: Rd * 0.22 });
      break;
    }
    // CURSE KING: straight cut-lines across the crater (chords), tapered at both ends, short cross-cuts
    case 'slash': {
      const n = 3 + tn + r.int(2);
      for (let i = 0; i < n; i++) {
        const th = rot0 + (i / n) * Math.PI + (r() - 0.5) * 0.3, d = (r() - 0.5) * Rd * 0.9, L = R * (1.05 + 0.35 * r());
        const cx = -Math.sin(th) * d, cy = Math.cos(th) * d, ca = Math.cos(th), sa = Math.sin(th);
        P.push(C(path(6, (s) => [cx + ca * L * (s * 2 - 1), cy + sa * L * (s * 2 - 1)]), 2.2 * thick, true, { taper: 'both' }));
        if (r() < 0.7) { const s = (r() - 0.5) * 1.2, px = cx + ca * L * s, py = cy + sa * L * s, l2 = R * 0.16; Rg.push(seg(px - sa * l2, py + ca * l2, px + sa * l2, py - ca * l2, 1, false)); }
      }
      break;
    }
    // NINJA: spiral arms all turning one way (a swirl), a spiral ring
    case 'swirl': {
      const n = Math.max(6, nC);
      for (let i = 0; i < n; i++) { const a0 = rot0 + (i / n) * TAU, L = R * (0.65 + 0.3 * r()); P.push(C(path(8, (s) => { const rr = Rd * 0.6 + L * s, th = a0 + 1.7 * s; return [Math.cos(th) * rr, Math.sin(th) * rr]; }), 2.1 * thick, en())); }
      Rg.push({ pl: path(40, (s) => { const th = rot0 + s * TAU * 1.5, rr = Rd * (0.9 + 0.9 * s); return [Math.cos(th) * rr, Math.sin(th) * rr]; }), w: 1, en: true });
      break;
    }
    // POPSTAR: equaliser-bar ticks around the rim following a waveform, two sinusoidal rings
    case 'wave': {
      const n = 22 + 4 * tn;
      for (let i = 0; i < n; i++) { const a = rot0 + (i / n) * TAU, L = R * (0.12 + 0.38 * Math.pow(Math.abs(Math.sin(i * 0.9 + rot0)), 1.5)); P.push(C(ray(r, a, Rd * 1.05, Rd * 1.05 + L, 2, 0), 2, i % 3 === 0)); }
      for (const [k, f, w] of [[1.55, 8, 1], [2.1, 12, 1]]) Rg.push({ pl: path(64, (s) => { const th = s * TAU, rr = Rd * k * (1 + 0.07 * Math.sin(th * f + rot0)); return [Math.cos(th) * rr, Math.sin(th) * rr]; }), w, en: true });
      break;
    }
    // CYBER: staircase (manhattan) fractures and square cells
    case 'grid': {
      const n = Math.max(6, nC);
      for (let i = 0; i < n; i++) {
        const a = rot0 + (i / n) * TAU, step = R * (0.12 + 0.05 * r()), steps = 4 + r.int(3);
        let x = Math.cos(a) * Rd * 0.9, y = Math.sin(a) * Rd * 0.9;
        const pts = [x, y], hx = Math.cos(a) > 0 ? 1 : -1, hy = Math.sin(a) > 0 ? 1 : -1, horiz = Math.abs(Math.cos(a)) > Math.abs(Math.sin(a));
        for (let q = 0; q < steps; q++) { if ((q & 1) === (horiz ? 0 : 1)) x += hx * step * (0.8 + 0.6 * r()); else y += hy * step * (0.5 + 0.6 * r()); pts.push(x, y); }
        P.push(C(pts, 1.6, en()));
      }
      for (let i = 0; i < 4 + tn * 2; i++) { const a = r() * TAU, rr = Rd * (1.5 + r()), cx = Math.cos(a) * rr, cy = Math.sin(a) * rr, h = R * (0.07 + 0.05 * r()); const e = r() < v.energyP; Rg.push(seg(cx - h, cy - h, cx + h, cy - h, 1, e), seg(cx + h, cy - h, cx + h, cy + h, 1, e), seg(cx + h, cy + h, cx - h, cy + h, 1, e), seg(cx - h, cy + h, cx - h, cy - h, 1, e)); }
      break;
    }
    // GHOUL: thick curved thorns all bending one way, with short barbs
    case 'thorn': {
      const n = 5 + r.int(2) + Math.min(2, tn), bend = r() < 0.5 ? 1 : -1;
      for (let i = 0; i < n; i++) {
        const a0 = rot0 + (i / n) * TAU + (r() - 0.5) * 0.4, L = R * (0.85 + 0.45 * r());
        const c2 = C(path(7, (s) => { const rr = Rd * 0.85 + L * s, th = a0 + bend * 0.75 * s * s; return [Math.cos(th) * rr, Math.sin(th) * rr]; }), 3.8 * thick, en());
        for (const s of [0.35, 0.6]) { const j = Math.round(s * 7) * 2, bx = c2.pts[j], by = c2.pts[j + 1], ba = Math.atan2(by, bx) - bend * 2.4, bl = R * 0.14; c2.br.push({ pts: [bx, by, bx + Math.cos(ba) * bl, by + Math.sin(ba) * bl], w: 2 }); }
        P.push(c2);
      }
      break;
    }
    // SPIDER: straight radials and sagging concentric strands between them (a web)
    case 'web': {
      const n = 8 + (tn >= 2 ? 2 : 0), aa = [];
      for (let i = 0; i < n; i++) { const a = rot0 + (i / n) * TAU + (r() - 0.5) * 0.2; aa.push(a); P.push(C(ray(r, a, Rd * 0.9, R * 1.15, 3, 0), 1.3, en())); }
      for (const k of [1.35, 1.8, 2.3]) for (let i = 0; i < n; i++) {
        if (r() < 0.12) continue;
        const a1 = aa[i], a2 = aa[(i + 1) % n] + (i === n - 1 ? TAU : 0), rr = Rd * k, mid = (a1 + a2) / 2, sag = rr * 0.9;
        Rg.push({ pl: [Math.cos(a1) * rr, Math.sin(a1) * rr, Math.cos(mid) * sag, Math.sin(mid) * sag, Math.cos(a2) * rr, Math.sin(a2) * rr], w: 1, en: false });
      }
      break;
    }
    // SYMBIOTE: long wavy sinews with curling branches
    case 'sinew': {
      const n = 5 + Math.min(3, tn);
      for (let i = 0; i < n; i++) {
        const a = rot0 + (i / n) * TAU + (r() - 0.5) * 0.5, L = R * (0.85 + 0.5 * r()), ph = r() * TAU, amp = R * 0.1;
        const c2 = C(path(12, (s) => { const rr = Rd * 0.85 + L * s, o = Math.sin(s * TAU * 1.6 + ph) * amp * s; return [Math.cos(a) * rr - Math.sin(a) * o, Math.sin(a) * rr + Math.cos(a) * o]; }), 3 * thick, en());
        const j = 12, bx = c2.pts[j], by = c2.pts[j + 1], sg = r() < 0.5 ? 1 : -1;
        c2.br.push({ pts: path(5, (s) => { const th = a + sg * (0.6 + 1.6 * s), rr = R * 0.25 * s; return [bx + Math.cos(th) * rr, by + Math.sin(th) * rr]; }), w: 2 });
        P.push(c2);
      }
      break;
    }
    // CHROLLO: tight concentric compression rings and short radials (space squeezed)
    case 'compress': {
      for (let q = 0; q < 4 + Math.min(2, tn); q++) { const rr = Rd * (1.12 + q * 0.17), a0 = r() * TAU; for (let i = 0; i < 3; i++) { const s1 = a0 + (i / 3) * TAU, s2 = s1 + (TAU / 3) * (0.55 + 0.3 * r()); Rg.push(arc(rr, s1, s2, q < 2 ? 2 : 1, q === 0)); } }
      for (let i = 0; i < nC; i++) P.push(mk(rot0 + (i / nC) * TAU + (r() - 0.5) * 0.3, R * (0.35 + 0.25 * r()), 3, 0.4, 1.8 * thick, 0, 0));
      break;
    }
    // TATLIS: wavy cracks that end in ink blots
    case 'ink': {
      for (let i = 0; i < nC; i++) { const a = rot0 + (i / nC) * TAU + (r() - 0.5) * 0.6, L = R * (0.6 + 0.5 * r()), c2 = mk(a, L, 5, 1.2, 2.2 * thick, 1, 0); P.push(c2); const p = c2.pts, k = p.length - 2; if (r() < 0.75) cr.pits.push({ x: p[k], y: p[k + 1], r: R * (0.06 + 0.06 * r()), d: 1 }); }
      break;
    }
    // PSYCHIC: smooth concentric ripple arcs, a few soft curved cracks
    case 'ripple': {
      for (let q = 0; q < 4; q++) { const rr = Rd * (1.3 + q * 0.42), a0 = r() * TAU; for (let i = 0; i < 2; i++) { const s1 = a0 + i * Math.PI, s2 = s1 + Math.PI * (0.55 + 0.3 * r()); Rg.push(arc(rr, s1, s2, 1, q < 2)); } }
      for (let i = 0; i < Math.round(nC * 0.5); i++) { const a = rot0 + (i / Math.round(nC * 0.5)) * TAU, L = R * (0.4 + 0.3 * r()); P.push(C(path(6, (s) => { const rr = Rd * 0.9 + L * s, th = a + 0.5 * s; return [Math.cos(th) * rr, Math.sin(th) * rr]; }), 1.4, en())); }
      break;
    }
    // SWITCHER: two fracture fans from the two lobes and a seam between them
    case 'twin': {
      const px = -uy, py = ux;
      for (const sg of [-1, 1]) {
        const cx = px * Rd * 0.75 * sg, cy = py * Rd * 0.75 * sg;
        for (let i = 0; i < Math.ceil(nC / 2); i++) { const a = Math.atan2(py * sg, px * sg) + (r() - 0.5) * 2.6, L = R * (0.45 + 0.35 * r()); P.push(C(ray(r, a, Rd * 0.4, Rd * 0.4 + L, 4, 0.05 * R).map((q, j) => q + (j & 1 ? cy : cx)), 1.8 * thick, en())); }
      }
      cr.seams.push({ x1: -px * Rd * 1.05, y1: -py * Rd * 1.05, x2: px * Rd * 1.05, y2: py * Rd * 1.05, w: Rd * 0.16 });
      break;
    }
    // GHOST: thin, smoothly winding cracks (wisps on the floor)
    case 'wisp': {
      for (let i = 0; i < nC; i++) { const a = rot0 + (i / nC) * TAU + (r() - 0.5) * 0.4, L = R * (0.6 + 0.5 * r()), sw = (r() < 0.5 ? 1 : -1) * (0.8 + 0.6 * r()); P.push(C(path(9, (s) => { const rr = Rd * 0.9 + L * s, th = a + Math.sin(s * Math.PI) * sw * 0.5; return [Math.cos(th) * rr, Math.sin(th) * rr]; }), 1, true)); }
      break;
    }
    // RUBBERMAN: short soft cracks and bulging arcs around the scalloped hole
    case 'scallop': {
      for (let i = 0; i < Math.round(nC * 0.6); i++) P.push(mk(rot0 + (i / Math.round(nC * 0.6)) * TAU, R * (0.3 + 0.2 * r()), 3, 0.5, 2.2, 0, 0));
      for (let i = 0; i < 7; i++) { const a0 = rot0 + (i / 7) * TAU; Rg.push(arc(Rd * 1.35, a0 + 0.1, a0 + TAU / 7 - 0.1, 2, false)); }
      break;
    }
    // VAMPIRE: equal straight daggers (thick at the base, a sharp point), a frozen dashed ring
    case 'daggers': {
      const n = 8;
      for (let i = 0; i < n; i++) { const a = rot0 + (i / n) * TAU; P.push(C(ray(r, a, Rd * 0.95, R * 1.05, 3, 0), 3 * thick, i % 2 === 0)); }
      for (let i = 0; i < 16; i += 2) { const a0 = rot0 + (i / 16) * TAU; Rg.push(arc(R * 0.82, a0, a0 + TAU / 16, 1, true)); }
      break;
    }
    // KIRA: a scorched blast (dense short radials) around a small diamond mark in the centre
    case 'blast2': {
      for (let i = 0; i < Math.round(nC * 1.4); i++) P.push(mk(rot0 + (i / Math.round(nC * 1.4)) * TAU + (r() - 0.5) * 0.25, R * (0.4 + 0.35 * r()), 3, 0.8, 1.8 * thick, r.int(2), 0));
      const m = Rd * 0.3;
      Rg.push(seg(0, -m, m, 0, 1, true), seg(m, 0, 0, m, 1, true), seg(0, m, -m, 0, 1, true), seg(-m, 0, 0, -m, 1, true));
      break;
    }
    // SCARY MONSTER: a long curved swipe gouge on one side, stomp pits behind, short radials
    case 'swipe': {
      for (let i = 0; i < Math.round(nC * 0.7); i++) P.push(mk(rot0 + (i / Math.round(nC * 0.7)) * TAU, R * (0.45 + 0.3 * r()), 4, 1, 2 * thick, 1, 0));
      const side = r() < 0.5 ? 1 : -1, a0 = dirA + side * 0.4;
      P.push(C(path(10, (s) => { const th = a0 + side * (s - 0.5) * 2.2, rr = R * (0.95 + 0.15 * Math.sin(Math.PI * s)); return [Math.cos(th) * rr, Math.sin(th) * rr]; }), 4, true, { taper: 'both' }));
      for (let i = 1; i <= 3; i++) cr.pits.push({ x: -ux * Rd * (1.3 + i * 0.75) + (i & 1 ? -uy : uy) * Rd * 0.35, y: -uy * Rd * (1.3 + i * 0.75) + (i & 1 ? ux : -ux) * Rd * 0.35, r: Rd * 0.28, d: 0.8 });
      break;
    }
    // VALENTINE: radial cracks crossed by two parallel dimensional seams
    case 'seams': {
      for (let i = 0; i < nC; i++) P.push(mk(rot0 + (i / nC) * TAU + (r() - 0.5) * 0.4, R * (0.5 + 0.4 * r()), 4, 0.8, 1.8 * thick, 1, 0));
      const sa = rot0, ca = Math.cos(sa), sn = Math.sin(sa);
      for (const o of [-0.55, 0.6]) { const ox = -sn * Rd * o, oy = ca * Rd * o, L = R * (0.95 + 0.2 * r()); cr.seams.push({ x1: ox - ca * L, y1: oy - sn * L, x2: ox + ca * L, y2: oy + sn * L, w: Rd * 0.2 }); }
      break;
    }
    // JUDGEMENT: diagonals from the square's corners and concentric square boundaries
    case 'square': {
      const rot = dirA + Math.PI / 4;
      for (let i = 0; i < 4; i++) { const a = rot + (i / 4) * TAU; P.push(C(ray(r, a, Rd * 1.25, R * 1.25, 3, 0), 2.4 * thick, true)); }
      for (let i = 0; i < 4; i++) { const a = rot + (i / 4) * TAU + Math.PI / 4; P.push(C(ray(r, a, Rd * 0.95, R * 0.7, 2, 0), 1.4, false)); }
      for (const k of [1.6, 2.15]) { const h = Rd * k; for (let i = 0; i < 4; i++) { const a1 = rot + (i / 4) * TAU, a2 = a1 + TAU / 4; if (r() < 0.15) continue; Rg.push(seg(Math.cos(a1) * h, Math.sin(a1) * h, Math.cos(a2) * h, Math.sin(a2) * h, k < 2 ? 2 : 1, k < 2)); } }
      break;
    }
    // JOHNNY: one (two on big dunks) golden spiral grooves, a dashed circle
    case 'goldspiral': {
      const arms = tn >= 2 ? 2 : 1, b = 0.3063;                   // the golden spiral: r = a e^(b th), b = ln(phi) / (pi / 2)
      for (let k = 0; k < arms; k++) { const a0 = rot0 + k * Math.PI; P.push(C(path(36, (s) => { const th = s * TAU * 1.6, rr = Rd * 0.35 * Math.exp(b * th); return [Math.cos(a0 + th) * Math.min(rr, R * 1.25), Math.sin(a0 + th) * Math.min(rr, R * 1.25)]; }), 2.2, true)); }
      for (let i = 0; i < 12; i += 2) { const a1 = rot0 + (i / 12) * TAU; Rg.push(arc(Rd * 1.7, a1, a1 + TAU / 12, 1, true)); }
      break;
    }
    // DEALER: a forward fan of straight cracks (a spread hand of cards), a rhombus boundary
    case 'fan': {
      const n = 5 + Math.min(2, tn);
      for (let i = 0; i < n; i++) { const a = dirA + (i / (n - 1) - 0.5) * 1.7; P.push(C(ray(r, a, Rd * 1.05, R * (1.0 + 0.15 * (i & 1)), 3, 0), 1.6, i === (n >> 1))); }
      const h = Rd * 1.9, w = Rd * 1.25, q = [[ux * h, uy * h], [-uy * w, ux * w], [-ux * h, -uy * h], [uy * w, -ux * w]];
      for (let i = 0; i < 4; i++) Rg.push(seg(q[i][0], q[i][1], q[(i + 1) % 4][0], q[(i + 1) % 4][1], 1, i < 2));
      break;
    }
    // ECLIPSE: crescent-shaped curved cracks sweeping around the bite
    case 'crescent': {
      for (let i = 0; i < Math.max(5, nC - 2); i++) { const a0 = dirA + Math.PI + (r() - 0.5) * 3, rr = R * (0.6 + 0.45 * r()), span = 0.9 + 0.5 * r(); P.push(C(path(10, (s) => { const th = a0 + span * (s - 0.5), k = rr * (1 - 0.18 * Math.sin(Math.PI * s)); return [Math.cos(th) * k, Math.sin(th) * k]; }), 2.2, en(), { taper: 'both' })); }
      for (let i = 0; i < 3; i++) P.push(mk(dirA + (r() - 0.5) * 1.2, R * (0.4 + 0.3 * r()), 3, 0.4, 1.5, 0, 0));
      break;
    }
    // GENIUS: a polar grid: equal radials, concentric circles
    case 'polar': {
      for (let i = 0; i < 12; i++) { const a = rot0 + (i / 12) * TAU; P.push(C(ray(r, a, Rd * 0.95, R * (i % 3 === 0 ? 1.2 : 0.95), 2, 0), 1, i % 3 === 0)); }
      for (const k of [1.35, 1.8, 2.3]) Rg.push(arc(Rd * k, 0, TAU, 1, k > 2));
      break;
    }
    // LUKA: a natural crack network (wandering, many fine branches) and two shoe skids behind
    case 'natural': {
      for (let i = 0; i < Math.round(nC * 1.1); i++) P.push(mk(rot0 + (i / Math.round(nC * 1.1)) * TAU + (r() - 0.5) * 0.7, R * (0.45 + 0.55 * r()), 5 + r.int(3), 1.15, (1 + 1.4 * r()) * thick, 2 + r.int(2), 0));
      for (const sg of [-1, 1]) { const sx = -ux * Rd * 1.4 + -uy * sg * Rd * 0.35, sy = -uy * Rd * 1.4 + ux * sg * Rd * 0.35, L = R * (0.5 + 0.2 * r()); cr.skids.push({ x1: sx, y1: sy, x2: sx - ux * L, y2: sy - uy * L, w: Rd * 0.13 }); }
      break;
    }
    // KING: a long forward fan, a short back: the crater was plowed forward
    case 'plow': {
      for (let i = 0; i < nC; i++) { const fwd = i < nC * 0.75, a = dirA + (fwd ? (r() - 0.5) * 1.8 : Math.PI + (r() - 0.5) * 2), L = R * (fwd ? 0.9 + 0.45 * r() : 0.3 + 0.2 * r()); P.push(mk(a, L, 4, 0.7, 2.6 * thick, 1, 0)); }
      break;
    }
    // GOAT: nested half arcs opening toward the dunk, short ticks
    case 'arcs': {
      for (const k of [1.3, 1.75, 2.25]) Rg.push(arc(Rd * k, dirA - 1.25, dirA + 1.25, k < 2 ? 2 : 1, true), arc(Rd * k * 0.92, dirA + Math.PI - 0.6, dirA + Math.PI + 0.6, 1, false));
      for (let i = 0; i < nC; i++) P.push(mk(rot0 + (i / nC) * TAU, R * (0.25 + 0.2 * r()), 2, 0.3, 1.6, 0, 0));
      break;
    }
    // ALIEN: a crop circle: perfect rings, a ring of round pits, no cracks to speak of
    case 'crop': {
      for (const k of [1.35, 2.0]) Rg.push(arc(Rd * k, 0, TAU, k < 2 ? 2 : 1, true));
      const n = 8 + 2 * Math.min(2, tn);
      for (let i = 0; i < n; i++) { const a = rot0 + (i / n) * TAU; cr.pits.push({ x: Math.cos(a) * Rd * 1.68, y: Math.sin(a) * Rd * 1.68, r: Rd * 0.13, d: 0.7 }); }
      for (let i = 0; i < 3; i++) { const a = rot0 + (i / 3) * TAU + 0.3; P.push(C(ray(r, a, Rd * 2.05, R * 1.25, 2, 0), 1, true)); }
      break;
    }
    // KING OF NYC: fractures run sideways (lateral cuts both ways), short forward ones
    case 'lateral': {
      for (let i = 0; i < nC; i++) { const side = i & 1 ? 1 : -1, lat = i < nC * 0.7, a = lat ? dirA + side * Math.PI / 2 + (r() - 0.5) * 0.7 : dirA + (r() - 0.5) * 0.8, L = R * (lat ? 0.85 + 0.45 * r() : 0.35 + 0.2 * r()); P.push(mk(a, L, 4, 0.6, 2 * thick, 1, 0)); }
      break;
    }
    // JOKER: chaotic zigzags with sharp random turns
    case 'scatter': {
      for (let i = 0; i < nC; i++) {
        let a = rot0 + (i / nC) * TAU + (r() - 0.5), rr = Rd * 0.9, x = Math.cos(a) * rr, y = Math.sin(a) * rr;
        const pts = [x, y], k = 4 + r.int(3), L = R * (0.5 + 0.6 * r());
        for (let q = 0; q < k; q++) { a += (r() < 0.5 ? 1 : -1) * (0.7 + 0.7 * r()); const st = L / k; x += Math.cos(a) * st + Math.cos(rot0 + (i / nC) * TAU) * st * 0.9; y += Math.sin(a) * st + Math.sin(rot0 + (i / nC) * TAU) * st * 0.9; pts.push(x, y); }
        P.push(C(pts, 1.8 * thick, en()));
      }
      break;
    }
    // REFEREE: parallel stripes across the crater (perpendicular to the dunk) and one line along it
    case 'stripes': {
      const n = 5 + Math.min(2, tn), px = -uy, py = ux;
      for (let i = 0; i < n; i++) { const o = (i / (n - 1) - 0.5) * 2 * R * 0.85, hl = Math.sqrt(Math.max(0, (R * 0.9) ** 2 - o * o)); P.push(C([ux * o - px * hl, uy * o - py * hl, ux * o + px * hl, uy * o + py * hl], i & 1 ? 1 : 1.6, i === (n >> 1), { taper: 'none' })); }
      P.push(C([-ux * R * 1.15, -uy * R * 1.15, ux * R * 1.15, uy * R * 1.15], 1, true, { taper: 'none' }));
      break;
    }
    // UNCLE SAM: straight cracks out of the five star points, a striped arc ring
    case 'star5': {
      for (let i = 0; i < 5; i++) { const a = dirA + (i / 5) * TAU; P.push(C(ray(r, a, Rd * 1.32, R * 1.2, 3, 0.02 * R), 2.4 * thick, true)); }
      for (let i = 0; i < 10; i++) { const a0 = dirA + (i / 10) * TAU + 0.05; Rg.push(arc(Rd * 1.75, a0, a0 + TAU / 10 - 0.1, i & 1 ? 1 : 2, i % 2 === 0)); }
      break;
    }
    // LAZY WORKER: three or four hairlines, nothing else
    case 'hairline': {
      for (let i = 0; i < 3 + (tn >= 2 ? 1 : 0); i++) P.push(mk(rot0 + (i / 3.5) * TAU + (r() - 0.5) * 0.5, R * (0.3 + 0.3 * r()), 4, 0.8, 1, 0, 0));
      break;
    }
    // SKARP: long straight white-hot fractures that split into a fork at the end
    case 'fork': {
      for (let i = 0; i < Math.max(6, nC); i++) {
        const a = rot0 + (i / Math.max(6, nC)) * TAU + (r() - 0.5) * 0.3, L = R * (0.8 + 0.45 * r()), c2 = C(ray(r, a, Rd * 0.9, Rd * 0.9 + L, 4, 0.025 * R), 1.6, true);
        const ex = c2.pts[8], ey = c2.pts[9], fl = R * (0.14 + 0.08 * r());
        for (const d of [-0.55, 0, 0.55]) c2.br.push({ pts: [ex, ey, ex + Math.cos(a + d) * fl, ey + Math.sin(a + d) * fl], w: 1 });
        P.push(c2);
      }
      break;
    }
    // LUH: short thick equaliser bars around a heavy ring
    case 'eq': {
      const n = 16 + 4 * Math.min(2, tn);
      for (let i = 0; i < n; i++) { const a = rot0 + (i / n) * TAU, L = R * (0.15 + 0.3 * Math.abs(Math.sin(i * 2.3 + rot0 * 3))); P.push(C(ray(r, a, Rd * 1.3, Rd * 1.3 + L, 1, 0), 3.2, i % 4 === 0, { taper: 'none' })); }
      Rg.push(arc(Rd * 1.18, 0, TAU, 3, false));
      break;
    }
    // CHUCK: lopsided: one side shoots long cracks, the other barely cracks
    case 'lopsided': {
      const side = r() * TAU;
      for (let i = 0; i < nC; i++) { const a = rot0 + (i / nC) * TAU + (r() - 0.5) * 0.4, k = 0.3 + 0.9 * Math.max(0, Math.cos(a - side)); P.push(mk(a, R * (0.3 + 0.75 * k), 4, 1.1, 2 * thick, k > 0.6 ? 2 : 0, 0)); }
      break;
    }
    // CLUTCH: a clean plus: four straight cracks on the dunk's axes, one small branch each
    case 'cross': {
      for (let i = 0; i < 4; i++) { const a = dirA + (i / 4) * TAU, c2 = C(ray(r, a, Rd * 0.95, R * (i & 1 ? 0.9 : 1.15), 3, 0), 2.2, i === 0); const bx = c2.pts[4], by = c2.pts[5], ba = a + (r() < 0.5 ? 0.6 : -0.6); c2.br.push({ pts: [bx, by, bx + Math.cos(ba) * R * 0.18, by + Math.sin(ba) * R * 0.18], w: 1 }); P.push(c2); }
      break;
    }
    // QUICK: long skid lines along the dunk (speed), offset sideways
    case 'skid': {
      const px = -uy, py = ux, n = 5 + Math.min(3, tn);
      for (let i = 0; i < n; i++) { const o = (i / (n - 1) - 0.5) * 2 * Rd * 1.1, b0 = -R * (0.8 + 0.5 * r()), b1 = R * (0.4 + 0.6 * r()); P.push(C(path(4, (s) => { const al = lerp(b0, b1, s), j = (r() - 0.5) * R * 0.03; return [ux * al + px * (o + j), uy * al + py * (o + j)]; }), i === (n >> 1) ? 2.4 : 1.4, i === (n >> 1), { taper: 'both' })); }
      break;
    }
    // FETCH: three parallel curved gouges raked across the crater
    case 'rake': {
      const px = -uy, py = ux, bend = r() < 0.5 ? 1 : -1;
      for (let i = -1; i <= 1; i++) P.push(C(path(8, (s) => { const al = (s - 0.5) * R * 1.9, lat = i * Rd * 0.55 + bend * Math.sin(Math.PI * s) * R * 0.25; return [px * al + ux * lat, py * al + uy * lat]; }), 3, i === 0, { taper: 'both' }));
      for (let i = 0; i < Math.round(nC * 0.5); i++) P.push(mk(rot0 + (i / Math.round(nC * 0.5)) * TAU, R * (0.3 + 0.2 * r()), 3, 0.8, 1.4, 0, 0));
      break;
    }
    // PLAYMAKER: pass routes: straight out, one sharp cut, a node at the end
    case 'route': {
      const n = 4 + Math.min(2, tn);
      for (let i = 0; i < n; i++) {
        const a = rot0 + (i / n) * TAU, L1 = R * (0.4 + 0.25 * r()), b = a + (r() < 0.5 ? 1 : -1) * (0.8 + 0.4 * r()), L2 = R * (0.35 + 0.25 * r());
        const x1 = Math.cos(a) * (Rd * 0.9 + L1), y1 = Math.sin(a) * (Rd * 0.9 + L1), x2 = x1 + Math.cos(b) * L2, y2 = y1 + Math.sin(b) * L2;
        P.push(C([Math.cos(a) * Rd * 0.9, Math.sin(a) * Rd * 0.9, x1, y1, x2, y2], 1.8, true, { taper: 'none', dash: 1 }));
        cr.pits.push({ x: x2, y: y2, r: Rd * 0.12, d: 0.6 });
      }
      break;
    }
    // IZURE: regular zigzags broken into segments (a stutter)
    case 'zigzag': {
      for (let i = 0; i < nC; i++) { const a = rot0 + (i / nC) * TAU, L = R * (0.6 + 0.45 * r()), z = R * 0.08, k = 8; P.push(C(path(k, (s) => { const rr = Rd * 0.9 + L * s, o = (Math.round(s * k) & 1 ? 1 : -1) * z; return [Math.cos(a) * rr - Math.sin(a) * o, Math.sin(a) * rr + Math.cos(a) * o]; }), 1.8, en(), { dash: 2 })); }
      break;
    }
    // BASKETBALL UNC: a deep cane poke in the centre, two cracked rings, short radials
    case 'poke': {
      cr.pits.push({ x: 0, y: 0, r: Rd * 0.3, d: 1.4 });
      for (const k of [1.3, 1.75]) { const a0 = r() * TAU; for (let i = 0; i < 4; i++) { if (r() < 0.25) continue; const s1 = a0 + (i / 4) * TAU, s2 = s1 + TAU / 4 * (0.6 + 0.3 * r()); Rg.push(arc(Rd * k, s1, s2, 1, false)); } }
      for (let i = 0; i < Math.round(nC * 0.7); i++) P.push(mk(rot0 + (i / Math.round(nC * 0.7)) * TAU, R * (0.3 + 0.35 * r()), 4, 1.3, 1.6, 1, 0));
      break;
    }
    // PERFECTION: six equal straight cracks with symmetric branch pairs (a snowflake), perfectly placed
    case 'symmetric': {
      for (let i = 0; i < 6; i++) {
        const a = rot0 + (i / 6) * TAU, L = R * 0.95, c2 = C(ray(r, a, Rd * 0.95, Rd * 0.95 + L, 3, 0), 1.8, true);
        for (const s of [0.45, 0.75]) { const rr = Rd * 0.95 + L * s, bx = Math.cos(a) * rr, by = Math.sin(a) * rr, bl = R * 0.2 * (1.1 - s); for (const sg of [-1, 1]) c2.br.push({ pts: [bx, by, bx + Math.cos(a + sg * 1.05) * bl, by + Math.sin(a + sg * 1.05) * bl], w: 1 }); }
        P.push(c2);
      }
      Rg.push(arc(Rd * 1.3, 0, TAU, 1, true));
      break;
    }
    default: return false;
  }
  return true;
}
