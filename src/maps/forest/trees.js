// The forest's trees. Every tree is a trunk (a depth-sorted drawable: people walk behind it), its limbs,
// and a crown drawn over everything (you're under it). Broadleaf crowns are built from leaf clumps,
// each a pre-rendered sprite lit from the upper left with a leaf-cell texture and a ragged outline;
// conifers from tiers of drooping, needled branches. In the wind every clump moves on its own spring
// of the shared wind field (wind.js): small trees bend more than big ones, the tops more than the
// bottoms, and gusts roll through the canopy instead of everything swaying in step. The same clumps,
// as silhouettes with gaps in them, are the dappled shadow on the ground, so the light patches move
// when the leaves do. The light shafts through the gaps are the compositor's ray pass (rays.js).
import { PPF, HZ, SUN } from '../../config.js';
import { windAt, WIND_DIR } from '../../wind.js';
import { sky } from '../../sky.js';
import { TREES, rng, hash, vnoise, CARVED } from './layout.js';

const mk = (w, h) => { const c = document.createElement('canvas'); c.width = Math.max(1, Math.ceil(w)); c.height = Math.max(1, Math.ceil(h)); return c; };
const Pt = (x, y, z = 0) => ({ x: x * PPF, y: (y - z * HZ) * PPF });
const rgb = (h) => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];
const css = (c) => `rgb(${c[0] | 0},${c[1] | 0},${c[2] | 0})`;

// leaf colours: outline, darkest, dark, mid, light, highlight
const LEAF = {
  oak: ['#14281a', '#1f3d22', '#2b5428', '#3c6e31', '#56893b', '#7fae4e'],
  beech: ['#16301b', '#244a26', '#33642d', '#4a8338', '#66a044', '#97c862'],
  young: ['#18361c', '#2a5628', '#3d7631', '#57953d', '#76b24c', '#a6d670'],
  pine: ['#0f2620', '#173a2c', '#215038', '#2f6845', '#468256', '#6a9e6a'],
  spruce: ['#0d221d', '#143428', '#1c4733', '#285c3f', '#3c7550', '#5e9165'],
};
const BARK = {
  oak: ['#2c2118', '#3e3022', '#52402c', '#665036', '#7d6545'],
  beech: ['#4a4a46', '#66655e', '#807e74', '#99968a', '#b3b0a2'],
  young: ['#3a2e22', '#4e3e2c', '#625038', '#776246', '#8c7654'],
  pine: ['#3a2218', '#55321f', '#6f4429', '#8a5734', '#a36d44'],
  spruce: ['#2e2019', '#432f22', '#58402c', '#6e5238', '#846446'],
  snag: ['#3e3a34', '#57524a', '#706a60', '#898276', '#a29a8c'],
};

// ---------------------------------------------------------------- sprites
// a leaf clump: a lumpy mass of leaf clusters, radius r px. Shading is cellular: each pixel belongs to
// the nearest of a handful of little clusters, lit as a whole (the clump's dome) and as itself (the
// cluster's own bump), with dark creases where clusters meet - the leafy look of hand-drawn foliage.
// No outline here: the whole crown gets one (drawCrowns). Returns { cv, sh, r, S }.
function clumpSprite(r, pal, seed) {
  const S = Math.ceil(r * 2 + 4), c = mk(S, S), s = mk(S, S), cx = S / 2, cy = S / 2;
  const g = c.getContext('2d'), gs = s.getContext('2d');
  const C = pal.map(rgb), img = g.createImageData(S, S), simg = gs.createImageData(S, S);
  const L = { x: -0.55, y: -0.7 }, ph = seed * 1.7, R = rng(seed + 1);
  const edgeR = (a) => r * (1 + 0.12 * Math.sin(a * 5 + ph) + 0.08 * Math.sin(a * 9 + ph * 2.3) + 0.05 * Math.sin(a * 14 + ph));
  const n = Math.max(4, Math.round((r * r) / 11)), rs = r / Math.sqrt(n) * 1.25;
  const subs = Array.from({ length: n }, () => { const a = R() * Math.PI * 2, d = Math.sqrt(R()) * r * 0.92; return { x: cx + Math.cos(a) * d, y: cy + Math.sin(a) * d / 1.1 }; });
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
    const dx = x + 0.5 - cx, dy = (y + 0.5 - cy) * 1.1, d = Math.hypot(dx, dy), a = Math.atan2(dy, dx), er = edgeR(a);
    if (d > er) continue;
    let d1 = 1e9, d2 = 1e9, nb = null;
    for (const q of subs) { const e = Math.hypot(x + 0.5 - q.x, (y + 0.5 - q.y) * 1.1); if (e < d1) { d2 = d1; d1 = e; nb = q; } else if (e < d2) d2 = e; }
    const gx = dx / er, gy = dy / er, gz = Math.sqrt(Math.max(0, 1 - gx * gx - gy * gy));
    const lx = Math.max(-1, Math.min(1, (x + 0.5 - nb.x) / rs)), ly = Math.max(-1, Math.min(1, (y + 0.5 - nb.y) * 1.1 / rs)), lz = Math.sqrt(Math.max(0, 1 - lx * lx - ly * ly));
    const cell = hash(Math.floor((x + (y >> 1)) / 2), y >> 1, seed);
    const lit = (gx * L.x + gy * L.y + gz * 0.45) * 0.55 + (lx * L.x + ly * L.y + lz * 0.4) * 0.5 + (cell - 0.5) * 0.28;
    let k = lit > 0.62 ? 4 : lit > 0.34 ? 3 : lit > 0.06 ? 2 : 1;
    if (d2 - d1 < 1.1 && k > 1) k--;                                          // the crease between clusters
    if (d > er - 1.4 && (gy > 0.25 || gx > 0.5)) k = Math.min(k, 1);         // the clump's shaded underside
    if (k >= 3 && lz > 0.75 && hash(x, y, seed + 7) > 0.85) k = 5;            // a bright leaf on a cluster's crown
    if (k <= 2 && hash(x, y, seed + 8) > 0.96) k = 0;                         // a gap into the dark inside
    const o = (y * S + x) * 4, col = C[k];
    img.data[o] = col[0]; img.data[o + 1] = col[1]; img.data[o + 2] = col[2]; img.data[o + 3] = 255;
    // the shadow: solid, with holes where light gets through (more toward the edge)
    const hole = hash(x >> 1, y >> 1, seed + 9) < 0.08 + (d / er) * 0.22;
    if (!hole) simg.data[o + 3] = 255;
  }
  g.putImageData(img, 0, 0); gs.putImageData(simg, 0, 0);
  return { cv: c, sh: s, r, S };
}

// a conifer tier: drooping branches radiating, needles, lit upper-left
function tierSprite(r, pal, seed) {
  const S = Math.ceil(r * 2 + 6), c = mk(S, S), s = mk(S, S), cx = S / 2, cy = S / 2 - 1;
  const g = c.getContext('2d'), gs = s.getContext('2d');
  const C = pal.map(rgb), img = g.createImageData(S, S), simg = gs.createImageData(S, S);
  const n = 9 + (seed % 3), ph = seed * 0.37;
  const edgeR = (a) => { const k = ((a + ph) / (Math.PI * 2)) * n; const f = k - Math.floor(k); return r * (0.62 + 0.38 * Math.pow(1 - Math.abs(f - 0.5) * 2, 0.7)); };
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
    const dx = x + 0.5 - cx, dy = (y + 0.5 - cy) * 1.15, d = Math.hypot(dx, dy), a = Math.atan2(dy, dx), er = edgeR(a);
    if (d > er) continue;
    const nx = dx / r, ny = dy / r;
    const needle = hash(x, y >> 1, seed);
    // each branch is a ridge: lighter along its spine, darker between branches
    const k2 = ((a + ph) / (Math.PI * 2)) * n, f = k2 - Math.floor(k2), spine = 1 - Math.abs(f - 0.5) * 2;
    let lit = -nx * 0.55 - ny * 0.75 + spine * 0.35 - (d / r) * 0.15 + (needle - 0.5) * 0.35;
    let k = lit > 0.45 ? 4 : lit > 0.12 ? 3 : lit > -0.22 ? 2 : 1;
    if (d > er - 1.3 && ny > -0.1) k = Math.min(k, 1);
    if (k >= 3 && needle > 0.94) k = 5;
    const o = (y * S + x) * 4, col = C[k];
    img.data[o] = col[0]; img.data[o + 1] = col[1]; img.data[o + 2] = col[2]; img.data[o + 3] = 255;
    if (hash(x >> 1, y >> 1, seed + 3) > 0.12 + (d / er) * 0.25) simg.data[o + 3] = 255;
  }
  g.putImageData(img, 0, 0); gs.putImageData(simg, 0, 0);
  return { cv: c, sh: s, r, S };
}

// ---------------------------------------------------------------- the trees
const flexOf = { oak: 0.35, beech: 0.55, young: 1.2, pine: 0.5, spruce: 0.45, snag: 0.1 };
export const forestTrees = TREES.map((t) => {
  const R = rng(t.seed), T = { ...t, clumps: [], limbs: [], flex: flexOf[t.type] * (12 / Math.max(6, t.h)) * 0.9 + 0.15 };
  if (t.type === 'pine' || t.type === 'spruce') {
    // tiers from a third of the way up to the top
    const n = t.type === 'spruce' ? 7 : 6, z0 = t.h * (t.type === 'spruce' ? 0.22 : 0.45);
    for (let i = 0; i < n; i++) {
      const s = i / (n - 1), z = z0 + (t.h - z0) * s, rr = t.r * (1 - s * 0.82) + 0.6;
      T.clumps.push({ dx: (R() - 0.5) * 0.4, dy: (R() - 0.5) * 0.3, dz: z - t.h, z, k: s, spr: tierSprite(rr * PPF, LEAF[t.type], t.seed + i * 13), ph: R() * 6.3 });
    }
  } else if (t.type !== 'snag') {
    // a crown: clumps over a dome, more of them (and bigger) on a big tree
    const n = Math.round(t.type === 'oak' ? 16 + t.r : t.type === 'beech' ? 10 + t.r * 0.8 : 6);
    for (let i = 0; i < n; i++) {
      const a = R() * Math.PI * 2, rr = Math.sqrt(R()) * t.r * 0.72;
      const cr = (t.type === 'young' ? 1.6 : 2.6) + R() * (t.type === 'oak' ? 2.6 : t.type === 'young' ? 1 : 1.8);
      const dome = 1 - (rr / t.r) ** 2;
      T.clumps.push({ dx: Math.cos(a) * rr + t.lx * (0.5 + dome * 0.5), dy: Math.sin(a) * rr * 0.85 + t.ly * 0.5, dz: dome * t.r * 0.42 + R() * 1.2, k: dome, spr: clumpSprite(cr * PPF, LEAF[t.type], (t.seed + i * 31) % 997), ph: R() * 6.3 });
      T.clumps[T.clumps.length - 1].z = t.h + T.clumps[T.clumps.length - 1].dz;
    }
    // painter's order: the low, near-the-edge clumps first, the top of the dome last
    T.clumps.sort((A, B) => (A.dz - B.dz) * 1 + (A.dy - B.dy) * 0.12);
    // limbs from the upper trunk out toward some of the clumps (seen through gaps in the crown)
    for (const c of T.clumps.slice(0, Math.min(6, T.clumps.length))) T.limbs.push({ dx: c.dx * 0.8, dy: c.dy * 0.8, z: t.h + c.dz * 0.4 - 1.5, w: Math.max(1, t.trunkW * PPF * 0.28) });
  } else {
    // a snag: bare, broken branches
    for (let i = 0; i < 5; i++) { const a = R() * Math.PI * 2, l = 2 + R() * 3; T.limbs.push({ dx: Math.cos(a) * l, dy: Math.sin(a) * l * 0.7, z: t.h * (0.55 + R() * 0.4), w: 2, bare: true, z0: t.h * (0.4 + R() * 0.4) }); }
  }
  return T;
});

// how far a clump has moved (ft) in the wind now: its own spring along the travelling gusts
function sway(T, c, t) {
  const w = windAt(T.x + c.dx, T.y + c.dy, t) - 0.35;
  const k = T.flex * (0.4 + Math.max(0, c.k) * 0.8) * (0.55 + (c.z / (T.h + 6)) * 0.6);
  const flutter = Math.sin(t * (2.3 + c.ph * 0.2) + c.ph) * 0.09 * (1 + w);
  return { x: WIND_DIR.x * w * k + flutter, y: WIND_DIR.y * w * k * 0.6 + flutter * 0.4 };
}
function trunkTop(T, t) {
  const w = windAt(T.x, T.y, t) - 0.35, k = T.flex * 0.35;
  return { x: T.x + T.lx * 0.6 + WIND_DIR.x * w * k, y: T.y + T.ly * 0.4 + WIND_DIR.y * w * k * 0.6 };
}

// ---------------------------------------------------------------- drawing: trunks (sorted)
function drawTrunk(ctx, T, t) {
  const B = BARK[T.type].map(rgb), tp = trunkTop(T, t);
  const zTop = T.type === 'pine' || T.type === 'spruce' ? T.h * 0.9 : T.type === 'snag' ? T.h : T.h + 0.5;
  const base = Pt(T.x, T.y, 0), top = Pt(tp.x, tp.y, zTop);
  const w0 = T.trunkW * PPF, rows = Math.max(2, Math.round(base.y - top.y));
  // root flare: a few lumps where the roots go into the ground
  if (T.type !== 'young') for (const [ox, oy, s] of [[-0.55, 0.15, 0.55], [0.6, 0.2, 0.5], [0, 0.35, 0.45], [-0.25, -0.2, 0.4]]) {
    const p = Pt(T.x + ox * T.trunkW, T.y + oy * T.trunkW, 0), rw = Math.max(2, w0 * s), rh = Math.max(2, rw * 0.55);
    ctx.fillStyle = css(B[1]); ctx.fillRect(Math.round(p.x - rw / 2), Math.round(p.y - rh), Math.round(rw), Math.round(rh));
    ctx.fillStyle = css(B[3]); ctx.fillRect(Math.round(p.x - rw / 2), Math.round(p.y - rh), Math.round(rw * 0.5), 1);
  }
  for (let i = 0; i <= rows; i++) {
    const s = i / rows, y = Math.round(base.y - i), x = base.x + (top.x - base.x) * s;
    const flare = 1 + Math.max(0, 0.18 - s) * 3.2, w = Math.max(1, Math.round(w0 * flare * (1 - s * 0.22)));
    const x0 = Math.round(x - w / 2);
    for (let j = 0; j < w; j++) {
      const u = (j + 0.5) / w;                                             // 0 left (lit) .. 1 right (shade)
      let k = u < 0.22 ? 3 : u < 0.6 ? 2 : u < 0.85 ? 1 : 0;
      const hb = hash(x0 + j, Math.floor(y / (T.type === 'beech' ? 6 : 2)), T.seed);
      if (T.type === 'oak' || T.type === 'pine') { if (hb > 0.78) k = Math.max(0, k - 1); if (hash(x0 + j, y >> 2, T.seed + 1) > 0.9 && u < 0.6) k = Math.min(4, k + 1); }
      else if (T.type === 'beech') { if (hash(x0 + j >> 1, y, T.seed + 2) > 0.985) k = 0; if (hb > 0.93) k = Math.min(4, k + 1); }
      else if (hb > 0.85) k = Math.max(0, k - 1);
      if (u < 0.12 && hb > 0.4) k = 4;
      // moss on the lower trunk, ivy up the shaded side
      let col = B[k];
      if (s < 0.25 && hash(x0 + j, y, T.seed + 4) < (0.25 - s) * 2.2 && T.type !== 'snag') col = rgb(['#3f6a2c', '#4b7a32', '#5a8c38'][(x0 + j + y) % 3]);
      if (T.ivy && u > 0.45 && hash((x0 + j) >> 1, y >> 1, T.seed + 5) < 0.3 * (1 - s)) col = rgb(['#2d5a26', '#3f7a32', '#5c9a3e'][(j + y) % 3]);
      ctx.fillStyle = css(col); ctx.fillRect(x0 + j, y, 1, 1);
    }
  }
  // initials carved in the big oak by the bench, long ago
  if (T.carved) {
    const p = Pt(T.x - 0.3, T.y, 4.2);
    ctx.fillStyle = '#8a7654';
    for (const [dx, dy] of [[0, 0], [0, 1], [0, 2], [-1, 2], [2, 0], [2, 1], [3, 1], [4, 0], [4, 1], [4, 2], [6, 0], [6, 1], [6, 2], [7, 1], [8, 0], [8, 1], [8, 2]]) ctx.fillRect(Math.round(p.x - 4 + dx), Math.round(p.y + dy), 1, 1);
    ctx.fillStyle = '#9c8662'; ctx.fillRect(Math.round(p.x - 1), Math.round(p.y + 4), 3, 1); ctx.fillRect(Math.round(p.x), Math.round(p.y + 5), 1, 1);
  }
  // limbs
  for (const L of T.limbs) {
    const a = Pt(T.x + (tp.x - T.x) * ((L.z0 ?? L.z - 2) / zTop), T.y, L.z0 ?? Math.max(1, L.z - 3)), b = Pt(tp.x + L.dx, tp.y + L.dy, L.z);
    const n = Math.max(1, Math.round(Math.hypot(b.x - a.x, b.y - a.y)));
    for (let i = 0; i <= n; i++) {
      const s = i / n, w = Math.max(1, Math.round(L.w * (1 - s * 0.6)));
      const x = Math.round(a.x + (b.x - a.x) * s), y = Math.round(a.y + (b.y - a.y) * s);
      ctx.fillStyle = css(B[1]); ctx.fillRect(x, y, w, w);
      ctx.fillStyle = css(B[3]); ctx.fillRect(x, y, Math.max(1, w - 1), 1);
    }
    if (L.bare) { ctx.fillStyle = css(B[0]); ctx.fillRect(Math.round(b.x), Math.round(b.y), 1, 1); }
  }
  // a snag's broken top
  if (T.type === 'snag') { ctx.fillStyle = css(B[4]); ctx.fillRect(Math.round(top.x - w0 / 2), Math.round(top.y), Math.round(w0 * 0.6), 1); ctx.fillRect(Math.round(top.x), Math.round(top.y - 2), 1, 2); }
}
forestTrees.forEach((T, i) => { T.carved = i === CARVED.tree; T.ivy = hash(i, 1, 77) < 0.35 && T.type !== 'snag'; });

export function treeDrawables(view, t) {
  const out = [];
  for (const T of forestTrees) {
    if (T.x < view.x0 - 6 || T.x > view.x1 + 6 || T.y < view.y0 - 2 || T.y > view.y1 + T.h * HZ + 4) continue;
    out.push({ y: T.y, draw: (ctx) => drawTrunk(ctx, T, t) });
  }
  return out;
}

// ---------------------------------------------------------------- drawing: crowns (overhead)
// Each crown is composed into its own canvas a few times a second (staggered across trees): the clumps
// at their swayed positions, then one dark outline around the whole silhouette. Per frame it's one
// image per tree. The crown is also cut out of the shadow mask: it's up in the light, not under the
// shadows painted on the ground below it.
const inView = (T, view) => T.x + T.r + 4 > view.x0 && T.x - T.r - 4 < view.x1 && T.y - T.h * HZ - T.r - 4 < view.y1 && T.y + T.r > view.y0 - 2;
let tmp = null, frame = 0;
forestTrees.forEach((T, i) => { T.slot = i % 3; });
function composeCrown(T, t) {
  const tp = trunkTop(T, t), o = Pt(tp.x, tp.y, T.h);
  const pad = 14, ext = T.r * PPF + pad, up = (T.type === 'pine' || T.type === 'spruce' ? T.h * HZ * 0.6 : T.r * 0.6) * PPF + T.r * PPF + pad;
  const W = Math.ceil(ext * 2 + Math.abs(T.lx) * PPF * 2), H = Math.ceil(up + ext);
  if (!T.cache) { T.cache = mk(W, H); T.sil = mk(W, H); }
  const g = T.cache.getContext('2d'); g.clearRect(0, 0, W, H);
  T.ox = Math.round(o.x - W / 2); T.oy = Math.round(o.y - up);
  for (const c of T.clumps) {
    const s = sway(T, c, t), p = Pt(tp.x + c.dx + s.x, tp.y + c.dy + s.y, c.z);
    g.drawImage(c.spr.cv, Math.round(p.x - c.spr.S / 2 - T.ox), Math.round(p.y - c.spr.S / 2 - T.oy));
  }
  // the outline: the silhouette in the darkest leaf colour, one pixel out all round (and two below)
  const sg = T.sil.getContext('2d'); sg.clearRect(0, 0, W, H); sg.globalCompositeOperation = 'source-over'; sg.drawImage(T.cache, 0, 0);
  sg.globalCompositeOperation = 'source-in'; sg.fillStyle = LEAF[T.type === 'snag' ? 'oak' : T.type][0]; sg.fillRect(0, 0, W, H);
  sg.globalCompositeOperation = 'source-over';
  g.globalCompositeOperation = 'destination-over';
  for (const [dx, dy] of [[1, 0], [-1, 0], [0, -1], [0, 1], [1, 1], [0, 2]]) g.drawImage(T.sil, dx, dy);
  g.globalCompositeOperation = 'source-over';
  T.at = t; T.alphaAt = null;
}
// see: points (screen px, camera space) that must stay visible - the player, the ball. A crown over
// one of them gets a soft see-through hole there. mask: the shadow canvas (crowns are cut out of it).
export function drawCrowns(ctx, view, t, see = [], mask = null) {
  frame++;
  for (const T of forestTrees) {
    if (!inView(T, view) || !T.clumps.length) continue;
    if (!T.cache || (frame + T.slot) % 3 === 0) composeCrown(T, t);
    const W = T.cache.width, H = T.cache.height;
    const hit = see.find((p) => p.x > T.ox && p.x < T.ox + W && p.y > T.oy && p.y < T.oy + H && insideCrown(T, p));
    if (mask) { mask.globalCompositeOperation = 'destination-out'; mask.drawImage(T.cache, T.ox, T.oy); mask.globalCompositeOperation = 'source-over'; }
    if (!hit) { ctx.drawImage(T.cache, T.ox, T.oy); continue; }
    if (!tmp || tmp.width < W || tmp.height < H) tmp = mk(Math.max(W, tmp?.width || 0), Math.max(H, tmp?.height || 0));
    const g = tmp.getContext('2d'); g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, tmp.width, tmp.height);
    g.drawImage(T.cache, 0, 0);
    // a dithered hole (pixel art, no blur): solid in the middle, checkered at the edge
    g.globalCompositeOperation = 'destination-out'; g.fillStyle = '#000';
    const hx = hit.x - T.ox, hy = hit.y - T.oy - 6, R = 15;
    for (let y = -R; y <= R; y++) for (let x = -R; x <= R; x++) {
      const d = Math.hypot(x, y * 1.2) / R;
      if (d < 0.62 || (d < 0.85 && ((x + y) & 1) === 0) || (d < 1 && (x & 1) === 0 && (y & 1) === 0)) g.fillRect(Math.round(hx + x), Math.round(hy + y), 1, 1);
    }
    g.globalCompositeOperation = 'source-over';
    ctx.drawImage(tmp, 0, 0, W, H, T.ox, T.oy, W, H);
  }
}
// is this screen point actually under leaves (not just inside the crown's box)? (read back at most
// once per crown refresh, and only when somebody is inside the box)
function insideCrown(T, p) {
  const x = Math.round(p.x - T.ox), y = Math.round(p.y - 6 - T.oy);
  if (x < 0 || y < 0 || x >= T.cache.width || y >= T.cache.height) return false;
  if (!T.alphaAt) T.alphaAt = T.cache.getContext('2d').getImageData(0, 0, T.cache.width, T.cache.height).data;
  return T.alphaAt[(y * T.cache.width + x) * 4 + 3] > 0;
}

// ---------------------------------------------------------------- shadows
export function treeShadows(sctx, view, t) {
  for (const T of forestTrees) {
    if (T.x < view.x0 - 30 || T.x > view.x1 + 30 || T.y < view.y0 - 30 || T.y > view.y1 + 30) continue;
    const tp = trunkTop(T, t), zTop = T.type === 'pine' || T.type === 'spruce' ? T.h * 0.9 : T.h;
    // the trunk: from its foot along the sun's offset
    const a = Pt(T.x, T.y), b = Pt(tp.x + SUN.x * zTop, tp.y + SUN.y * zTop);
    sctx.strokeStyle = '#000'; sctx.lineWidth = Math.max(1, T.trunkW * PPF * 0.9); sctx.beginPath(); sctx.moveTo(a.x, a.y); sctx.lineTo(b.x, b.y); sctx.stroke();
    for (const c of T.clumps) {
      const s = sway(T, c, t), gx = tp.x + c.dx + s.x + SUN.x * c.z, gy = tp.y + c.dy + s.y + SUN.y * c.z;
      const p = Pt(gx, gy, 0);
      sctx.drawImage(c.spr.sh, Math.round(p.x - c.spr.S / 2), Math.round(p.y - c.spr.S / 2));
    }
  }
}

// the canopy's footprint on the ground (each clump where the sun projects it; solid, optionally a bit
// enlarged): the light shafts' source mask (rays.js)
export function footprintSprites(g, view, t, grow = 1) {
  for (const T of forestTrees) {
    if (T.x < view.x0 - 30 || T.x > view.x1 + 30 || T.y < view.y0 - 30 || T.y > view.y1 + 30) continue;
    const tp = trunkTop(T, t);
    for (const c of T.clumps) {
      const s = sway(T, c, t), p = Pt(tp.x + c.dx + s.x + SUN.x * c.z, tp.y + c.dy + s.y + SUN.y * c.z, 0), S = c.spr.S * grow;
      g.drawImage(c.spr.cv, Math.round(p.x - S / 2), Math.round(p.y - S / 2), Math.round(S), Math.round(S));
    }
  }
}

void vnoise; void sky;
