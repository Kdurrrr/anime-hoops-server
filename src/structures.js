// Park furniture and structures. Each draws itself in the oblique view, casts a sun
// shadow, and (at night) gives off light. Positions all come from world.js.
import { PPF, HZ, SUN, P } from './config.js';
import { STANDS, BENCHES, LAMPS, FLOODS, TRASH, BIKE_RACKS, FOUNTAIN, KIOSK, CAFE_TABLES, FITNESS, PAVILION } from './world.js';
import { rect, disc, ellipse, line, tri, rng } from './pixel.js';
import { pixelText, textWidth } from './court.js';
import { glow, pool } from './lighting.js';
import { windAt } from './wind.js';
import { sky } from './sky.js';

const F = (v) => v * PPF;
const OUT = '#2a2238';
const AO = 'rgba(30,24,40,0.32)';   // contact shadow, always present (not sun dependent)

// ---------------------------------------------------------------- stands
function drawStands(ctx) {
  const S = STANDS, back = S.front - S.tiers * S.depth;
  const conc = '#d3cee0', concTop = '#f1eef8', riser = '#8a83a8', dark = '#5d5878';
  // back wall face visible behind the top tier
  const bw0 = P(S.x0 - S.stairW, back, 0), bw1 = P(S.x1 + S.stairW, back, S.tiers * S.rise);
  rect(ctx, bw0.x, bw1.y, bw1.x - bw0.x, bw0.y - bw1.y, dark);
  for (let k = S.tiers - 1; k >= 0; k--) {
    const y0 = S.front - (k + 1) * S.depth, y1 = S.front - k * S.depth, z = (k + 1) * S.rise;
    const t0 = P(S.x0, y0, z), t1 = P(S.x1, y1, z);
    rect(ctx, t0.x, t0.y, t1.x - t0.x, t1.y - t0.y, conc);                       // seat surface
    rect(ctx, t0.x, t0.y, t1.x - t0.x, 1, concTop);
    for (let x = t0.x + 7; x < t1.x; x += 13) rect(ctx, x, t0.y + 1, 1, t1.y - t0.y - 1, '#bdb8cc');   // joints
    const f0 = P(S.x0, y1, z), f1 = P(S.x1, y1, z - S.rise);
    rect(ctx, f0.x, f0.y, f1.x - f0.x, f1.y - f0.y, riser);                        // riser face
    rect(ctx, f0.x, f0.y, f1.x - f0.x, 1, '#ffffff');                               // worn bright nosing
    rect(ctx, f0.x, f1.y - 1, f1.x - f0.x, 1, dark);
    rect(ctx, f0.x, f1.y, f1.x - f0.x, 2, 'rgba(40,30,60,0.28)');                   // contact shadow on the tier below
    for (let x = f0.x + 5; x < f1.x; x += 23) rect(ctx, x, f0.y + 1, 1, f1.y - f0.y - 2, dark);
  }
  // stairs on both ends: steps + cheek walls + pipe handrails
  for (const [sx0, sx1] of [[S.x0 - S.stairW, S.x0], [S.x1, S.x1 + S.stairW]]) {
    const steps = S.tiers * 2;
    for (let i = steps - 1; i >= 0; i--) {
      const y0 = S.front - ((i + 1) / steps) * S.tiers * S.depth, y1 = S.front - (i / steps) * S.tiers * S.depth;
      const z = ((i + 1) / steps) * S.tiers * S.rise;
      const a = P(sx0, y0, z), b = P(sx1, y1, z), fb = P(sx0, y1, z - (S.tiers * S.rise) / steps);
      rect(ctx, a.x, a.y, b.x - a.x, b.y - a.y, '#d8d4e2');
      rect(ctx, a.x, b.y, b.x - a.x, fb.y - b.y, '#a8a2bd');
    }
    for (const rx of [sx0 + 0.3, sx1 - 0.3]) {
      const lo = P(rx, S.front - 0.3, 3), hi = P(rx, back + 0.3, S.tiers * S.rise + 3);
      line(ctx, lo.x, lo.y, hi.x, hi.y, '#e6e9ef', 1);
      for (const s of [0, 0.5, 1]) { const q = P(rx, S.front - 0.3 - s * (S.tiers * S.depth - 0.6), s * S.tiers * S.rise); const qt = P(rx, S.front - 0.3 - s * (S.tiers * S.depth - 0.6), s * S.tiers * S.rise + 3); line(ctx, q.x, q.y, qt.x, qt.y, '#8d93a3', 1); }
    }
  }
  // back railing + the banner
  const topZ = S.tiers * S.rise;
  const r0 = P(S.x0 - S.stairW, back + 0.2, topZ + 3.2), r1 = P(S.x1 + S.stairW, back + 0.2, topZ + 3.2);
  line(ctx, r0.x, r0.y, r1.x, r1.y, '#e6e9ef', 1);
  for (let x = S.x0 - S.stairW; x <= S.x1 + S.stairW; x += 4) { const a = P(x, back + 0.2, topZ), b = P(x, back + 0.2, topZ + 3.2); line(ctx, a.x, a.y, b.x, b.y, '#8d93a3', 1); }
  const bx0 = S.x0 + 12, bx1 = S.x1 - 12;
  const b0 = P(bx0, back - 0.1, topZ + 7.5), b1 = P(bx1, back - 0.1, topZ + 4.5);
  for (const x of [bx0 + 1, bx1 - 1]) { const a = P(x, back, topZ), c = P(x, back, topZ + 7.6); line(ctx, a.x, a.y, c.x, c.y, '#4a4466', 2); }
  rect(ctx, b0.x - 1, b0.y - 1, b1.x - b0.x + 2, b1.y - b0.y + 2, OUT);
  rect(ctx, b0.x, b0.y, b1.x - b0.x, b1.y - b0.y, '#4d3f86');
  rect(ctx, b0.x, b0.y, b1.x - b0.x, 1, '#7d6cb5');
  const txt = 'SOUTH BEACH', neon = sky.lamps > 0.3 ? '#ff9ac0' : '#ffd6e4';
  pixelText(ctx, txt, Math.round((b0.x + b1.x) / 2 - textWidth(txt, 2) / 2), Math.round((b0.y + b1.y) / 2 - 5), 2, neon);
  for (const side of [-1, 1]) drawPalmIcon(ctx, (b0.x + b1.x) / 2 + side * (textWidth(txt, 2) / 2 + 10), (b0.y + b1.y) / 2);
}
function drawPalmIcon(ctx, x, y) {
  line(ctx, x, y + 5, x + 1, y - 2, '#ffb347', 1);
  for (const [dx, dy] of [[-4, -1], [4, -1], [-3, -4], [3, -4], [0, -5]]) line(ctx, x + 1, y - 2, x + 1 + dx, y - 2 + dy + 2, '#ff7aa2', 1);
}

// ---------------------------------------------------------------- benches
// Two kinds (world.js BENCHES): the park bench (6 ft, three seats: wooden slats with grain on a steel
// frame, armrests, a backrest leaning back) and the courtside team bench (8 ft, four seats, backless:
// ribbed aluminium planks on a teal steel frame). Each is painted per pixel once, the first time it's
// drawn (per bench, so the wear differs): the bench is a set of boxes in its own frame (u along it, v
// across it - +v is the way you face sitting on it - z up), every sprite pixel casts the camera's ray
// (screen y = y - z*HZ) against them, and the nearest hit is shaded by its face (tops lit from the upper
// left, fronts in shade), its material, grain and wear (sun-bleached patches, a replaced slat, end grain,
// knots, bolts, chipped paint, shoe scuffs, a scuffed tag, gum), with a crease wherever a nearer part
// meets it, a 1-px outline, weeds at the feet and a contact shadow.
// Then it's cut into parts that are depth-sorted on their own, so whoever sits on it shows: the seat
// (and a backrest on the far side) just before the sitters, a backrest on the camera side after them.
// A bench seen side-on (running north-south) is cut into one band per seat, each drawn just before its
// own sitter, plus its near end. The sun shadow is cast per pixel through the same boxes (slat gaps too).
const rgbH = (h) => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];
const BPAL = Object.fromEntries(Object.entries({
  wood: ['#3a2216', '#583420', '#784a2b', '#986237', '#b67b45', '#d0985a', '#e6b679'],
  fresh: ['#43201a', '#672f22', '#8b412c', '#ab5836', '#c77244', '#de9157', '#efb377'],   // a replaced slat, not yet weathered
  bleach: ['#3b3330', '#584e47', '#776b5f', '#968978', '#b2a48f', '#cbbda5', '#e0d4bd'],  // sun-bleached grey wood
  steel: ['#111918', '#1b2624', '#273532', '#364944', '#4a6159', '#698077'],
  teal: ['#0e3432', '#164c49', '#1f6964', '#2a8982', '#3ea89f', '#6bcabf'],
  alu: ['#454b59', '#626978', '#808795', '#9ea5b0', '#bbc0c8', '#d7dae0', '#eef0f3'],
}).map(([k, v]) => [k, v.map(rgbH)]));
const WEED = ['#2d5a26', '#3b7a30', '#4f963c', '#6db24e', '#93cc66'].map(rgbH);
const MARKER = [[26, 20, 34], [236, 236, 242], [255, 96, 160], [86, 196, 255]];
const bhash = (x, y, s) => { let n = Math.imul(x | 0, 374761393) + Math.imul(y | 0, 668265263) + Math.imul(s | 0, 1442695041); n = Math.imul(n ^ (n >>> 13), 1274126177); return ((n ^ (n >>> 16)) >>> 0) / 4294967296; };
const bnoise = (x, y, s) => {
  const xi = Math.floor(x), yi = Math.floor(y), fx = x - xi, fy = y - yi, u = fx * fx * (3 - 2 * fx), v = fy * fy * (3 - 2 * fy);
  const a = bhash(xi, yi, s), b = bhash(xi + 1, yi, s), c = bhash(xi, yi + 1, s), d = bhash(xi + 1, yi + 1, s);
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
};

// the boxes of a bench in its own frame: [u0,u1] along it, [v0,v1] across (+v = forward), [z0,z1] up
function benchModel(b) {
  const team = b.kind === 'team', hl = (b.len || (team ? 8 : 6)) / 2, boxes = [], frames = [];
  const add = (u0, u1, v0, v1, z0, z1, mat, tag, part = 'base') => boxes.push({ u0, u1, v0, v1, z0, z1, mat, tag, part });
  if (team) {
    for (const [v0, v1] of [[-0.6875, -0.3125], [-0.1875, 0.1875], [0.3125, 0.6875]]) add(-hl, hl, v0, v1, 1.25, 1.5, 'alu', 'plank');
    for (const [v0, v1] of [[-0.75, -0.6875], [0.6875, 0.75]]) add(-hl, hl, v0, v1, 1.0, 1.5, 'alu', 'lip');   // the folded edge of the seat
    for (const uc of [-hl + 0.5, 0, hl - 0.5]) {
      frames.push(uc);
      add(uc - 0.125, uc + 0.125, -0.75, 0.75, 1.0625, 1.25, 'teal', 'rail');                  // cross rail under the planks
      add(uc - 0.125, uc + 0.125, -0.375, 0.375, 0.375, 0.5, 'teal', 'rail');                  // brace
      for (const vc of [-0.5, 0.5]) {
        add(uc - 0.125, uc + 0.125, vc - 0.125, vc + 0.125, 0.125, 1.0625, 'teal', 'leg');
        add(uc - 0.25, uc + 0.25, vc - 0.25, vc + 0.25, 0, 0.125, 'teal', 'foot');              // foot plate
      }
    }
  } else {
    for (const [v0, v1] of [[-0.875, -0.375], [-0.25, 0.25], [0.375, 0.875]]) add(-hl, hl, v0, v1, 1.25, 1.5, 'wood', 'slat');
    add(-hl + 0.125, hl - 0.125, -1.0, -0.75, 2.125, 2.625, 'wood', 'slat', 'back');            // backrest, leaning back
    add(-hl + 0.125, hl - 0.125, -1.25, -1.0, 3.125, 3.625, 'wood', 'slat', 'back');
    for (const uc of [-hl + 0.375, 0, hl - 0.375]) {
      const end = uc !== 0;
      frames.push(uc);
      add(uc - 0.125, uc + 0.125, 0.5, 0.75, 0, 1.25, 'steel', 'leg');                         // front leg
      add(uc - 0.125, uc + 0.125, -0.875, -0.625, 0, 1.25, 'steel', 'leg');                    // rear leg
      add(uc - 0.125, uc + 0.125, -1.125, 0.875, 1.125, 1.25, 'steel', 'rail');                 // seat rail
      add(uc - 0.125, uc + 0.125, -1.125, -1.0, 1.25, 2.75, 'steel', 'post', 'back');           // backrest upright
      add(uc - 0.125, uc + 0.125, -1.375, -1.25, 2.75, 3.75, 'steel', 'post', 'back');
      if (end) {
        add(uc - 0.125, uc + 0.125, 0.5, 0.75, 1.5, 2.125, 'steel', 'post');                    // armrest post
        add(uc - 0.1875, uc + 0.1875, -1.0, 0.9375, 2.125, 2.3125, 'steel', 'arm');             // armrest
        add(uc - 0.125, uc + 0.125, -0.625, 0.5, 0.25, 0.375, 'steel', 'rail');                 // foot stretcher
      }
    }
  }
  return { boxes, frames, hl };
}

function paintBench(b, seed) {
  const R = rng(9100 + seed * 131), team = b.kind === 'team';
  const f = { x: Math.round(Math.cos(b.a)), y: Math.round(Math.sin(b.a)) }, g = { x: -f.y, y: f.x }, along = f.x !== 0;
  const bx = Math.round(b.x * PPF) / PPF, by = Math.round(b.y * PPF) / PPF;     // (snapped: slats land on whole pixels)
  const M = benchModel(b);
  if (!team && R() < 0.35) { const s = M.boxes.filter((q) => q.tag === 'slat' && q.part === 'base'); s[Math.floor(R() * s.length)].mat = 'fresh'; }
  const boxes = M.boxes.map((m) => {
    const xs = [], ys = [];
    for (const u of [m.u0, m.u1]) for (const v of [m.v0, m.v1]) { xs.push(bx + g.x * u + f.x * v); ys.push(by + g.y * u + f.y * v); }
    return { ...m, x0: Math.min(...xs), x1: Math.max(...xs), y0: Math.min(...ys), y1: Math.max(...ys), pal: BPAL[m.mat] };
  });
  let mx0 = 1e9, mx1 = -1e9, my0 = 1e9, my1 = -1e9, zTop = 0;
  for (const q of boxes) { mx0 = Math.min(mx0, q.x0); mx1 = Math.max(mx1, q.x1); my0 = Math.min(my0, q.y0 - q.z1 * HZ); my1 = Math.max(my1, q.y1); zTop = Math.max(zTop, q.z1); }
  const X0 = Math.floor(mx0 * PPF) - 3, Y0 = Math.floor(my0 * PPF) - 3, W = Math.ceil(mx1 * PPF) + 3 - X0, H = Math.ceil(my1 * PPF) + 5 - Y0, N = W * H;
  const hit = new Int16Array(N).fill(-1), top = new Uint8Array(N), zA = new Float32Array(N), wyA = new Float32Array(N), dep = new Float32Array(N);
  // ---- the camera's ray through every pixel, against every box (the nearest hit is the highest z on the ray)
  for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) {
    const wx = (X0 + i + 0.5) / PPF, sy = (Y0 + j + 0.5) / PPF;
    let best = -1, bz = -1e9, bt = 0;
    for (let k = 0; k < boxes.length; k++) {
      const q = boxes[k];
      if (wx < q.x0 || wx >= q.x1) continue;
      const zt = (q.y1 - sy) / HZ, zf = Math.min(q.z1, zt), zl = Math.max(q.z0, (q.y0 - sy) / HZ);
      if (zf < zl || zf <= bz) continue;
      best = k; bz = zf; bt = zt >= q.z1 ? 1 : 0;
    }
    const o = j * W + i;
    hit[o] = best;
    if (best >= 0) { zA[o] = bz; top[o] = bt; wyA[o] = sy + bz * HZ; dep[o] = wyA[o] * HZ + bz; }
  }
  // ---- which part each pixel goes in (and when that part is drawn)
  const slotYs = (b.spots && b.spots.length ? b.spots.map((s) => s.y) : [by + f.y * 0.15]).slice().sort((p, q) => p - q);
  let keys, partOf;
  if (along) {
    const n = slotYs.length, last = slotYs[n - 1];
    keys = [...slotYs.map((y) => y - 0.05), last + 1.0];
    partOf = (q, wy) => { if (wy > last + 0.6) return n; let bi = 0; for (let k = 1; k < n; k++) if (Math.abs(wy - slotYs[k]) < Math.abs(wy - slotYs[bi])) bi = k; return bi; };
  } else {
    const farBack = f.y > 0;                    // facing south: the backrest is on the far side of the sitters
    keys = [slotYs[0] - 0.05, farBack ? by - 1.1 : by + 1.3];
    const first = keys[1] < keys[0] ? 1 : 0;
    partOf = (q) => (!q ? first : q.part === 'back' ? 1 : 0);
  }
  const img = new Uint8ClampedArray(N * 4), part = new Int8Array(N).fill(-1);
  const put = (o, c, a = 255) => { img[o * 4] = c[0]; img[o * 4 + 1] = c[1]; img[o * 4 + 2] = c[2]; img[o * 4 + 3] = a; };
  const get = (o) => [img[o * 4], img[o * 4 + 1], img[o * 4 + 2]];
  const mix = (a, c, k) => [a[0] + (c[0] - a[0]) * k, a[1] + (c[1] - a[1]) * k, a[2] + (c[2] - a[2]) * k];
  const at = (i, j) => (i < 0 || j < 0 || i >= W || j >= H ? -1 : hit[j * W + i]);
  const local = (o) => { const x = (X0 + (o % W) + 0.5) / PPF, y = wyA[o]; return { u: (x - bx) * g.x + (y - by) * g.y, v: (x - bx) * f.x + (y - by) * f.y }; };
  // ---- shading
  for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) {
    const o = j * W + i, k = hit[o];
    if (k < 0) continue;
    const q = boxes[k], n = q.pal.length, isTop = top[o] === 1, { u, v } = local(o);
    let pal = q.pal, t = isTop ? n - 3 : n > 6 ? 2 : 1;
    const up = at(i, j - 1), dn = at(i, j + 1), lf = at(i - 1, j), rt = at(i + 1, j);
    if (isTop) { if (up !== k) t++; if (lf !== k) t++; if (rt !== k) t--; }
    else { if (up === k && top[o - W]) t++; if (dn !== k) t--; if (lf !== k) t++; if (rt !== k) t--; }
    for (const [ii, jj] of [[i, j - 1], [i - 1, j], [i + 1, j], [i, j + 1]]) { const kk = at(ii, jj); if (kk >= 0 && kk !== k && dep[jj * W + ii] > dep[o] + 0.25) { t--; break; } }   // crease
    let col = null;
    if (q.tag === 'slat') {
      const gr = bnoise(u * 1.4, v * 8 + q.v0 * 13, seed);              // grain runs along the slat
      if (gr > 0.7) t--; else if (gr < 0.18 && isTop) t++;
      if (isTop && q.mat === 'wood' && bnoise(u * 0.6 + 7, v * 1.6 + q.v0 * 5, seed + 1) > 0.62) pal = BPAL.bleach;
      if (u < q.u0 + 0.13 || u > q.u1 - 0.13) t--;                        // end grain
      if (isTop && bhash(Math.round(u * 8), Math.round(v * 8), seed + 3) < 0.006) t -= 2;   // a knot
    } else if (q.tag === 'plank' || q.tag === 'lip') {
      if (isTop && q.tag === 'plank' && Math.floor((v - q.v0) * 8) === 1) t--;   // the rib down the middle of each plank
      if (bnoise(u * 1.1, v * 2.2, seed + 5) > 0.76) t--;                  // dull shoe scuffs
      if (u < q.u0 + 0.13 || u > q.u1 - 0.13) col = isTop ? [44, 42, 52] : [28, 26, 34];   // rubber end caps
    } else if ((isTop || q.tag === 'leg') && q.mat !== 'alu') {
      const hh = bhash(X0 + i, Y0 + j, seed + 7);
      if (hh > 0.95) col = q.mat === 'teal' ? [158, 166, 168] : [118, 126, 118];        // chipped paint, bare metal
      else if (hh > 0.93 && q.mat === 'steel') col = [122, 74, 46];                     // a rust spot
    }
    if ((q.tag === 'slat' || q.tag === 'plank') && isTop && q.part === 'base') {
      for (const uc of M.frames) if (Math.abs(u - uc) < 0.07 && Math.abs(v - (q.v0 + q.v1) / 2) < 0.07) col = q.tag === 'plank' ? [64, 68, 78] : [40, 46, 44];   // bolts
    }
    put(o, col || pal[Math.max(0, Math.min(n - 1, t))]);
    part[o] = partOf(q, wyA[o]);
  }
  // ---- wear: a scuffed tag, gum
  const seatTop = (o) => { const k = hit[o]; return k >= 0 && top[o] && (boxes[k].tag === 'slat' || boxes[k].tag === 'plank') && boxes[k].part === 'base'; };
  const tagOk = !team && !along ? (o) => { const k = hit[o]; return k >= 0 && boxes[k].tag === 'slat' && boxes[k].part === 'back'; } : seatTop;
  const pool = []; for (let o = 0; o < N; o++) if (tagOk(o)) pool.push(o);
  if (pool.length && R() < 0.7) {
    const c = MARKER[Math.floor(R() * MARKER.length)], a0 = pool[Math.floor(R() * pool.length)];
    let i = a0 % W, j = Math.floor(a0 / W);
    const len = 9 + Math.floor(R() * 6), j0 = j;
    for (let s = 0; s < len; s++) {
      const o = j * W + i;
      if (i >= 0 && i < W && j >= 0 && j < H && tagOk(o) && R() > 0.22) put(o, mix(c, get(o), 0.3));
      if (R() < 0.3) { const o2 = (j + (R() < 0.5 ? -1 : 1)) * W + i; if (o2 >= 0 && o2 < N && tagOk(o2)) put(o2, mix(c, get(o2), 0.3)); }   // a loop / downstroke
      // (written along the slat: across the screen on a bench seen front-on, down it on one seen side-on)
      if (along) { j += 1; if (R() < 0.4) i += R() < 0.5 ? -1 : 1; }
      else { i += 1; j = Math.max(j0 - 1, Math.min(j0 + 1, j + (R() < 0.33 ? -1 : R() < 0.5 ? 1 : 0))); }
    }
  }
  const seats = []; for (let o = 0; o < N; o++) if (seatTop(o)) seats.push(o);
  for (let g2 = R() < 0.75 ? 1 + Math.floor(R() * 2) : 0; g2 > 0 && seats.length; g2--) {
    const o = seats[Math.floor(R() * seats.length)], gc = R() < 0.5 ? [212, 152, 172] : [170, 162, 170];
    put(o, gc); if (seatTop(o + 1)) put(o + 1, mix(gc, [255, 255, 255], 0.25));
  }
  // ---- outline: softer where the bench is lit (above / left of it), darker below and right
  const edge = new Uint8Array(N);
  for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) {
    const o = j * W + i;
    if (hit[o] >= 0) continue;
    let bk = -1, bd = -1e9, lowRight = false;
    for (const [ii, jj, lr] of [[i - 1, j, true], [i, j - 1, true], [i + 1, j, false], [i, j + 1, false]]) {
      const kk = at(ii, jj); if (kk < 0) continue;
      if (lr) lowRight = true;
      const oo = jj * W + ii; if (dep[oo] > bd) { bd = dep[oo]; bk = oo; }
    }
    if (bk < 0) continue;
    put(o, lowRight ? [24, 18, 30] : mix(boxes[hit[bk]].pal[0], [24, 18, 30], 0.4));
    part[o] = part[bk]; edge[o] = 1;
  }
  // ---- weeds at the feet
  const legs = boxes.filter((q) => q.tag === 'leg' || q.tag === 'foot');
  for (let w = 2 + Math.floor(R() * 3); w > 0 && legs.length; w--) {
    const q = legs[Math.floor(R() * legs.length)], gy = q.y1 + 0.0625, jg = Math.floor(gy * PPF) - Y0;
    const ic = Math.floor(((q.x0 + q.x1) / 2) * PPF) - X0 + Math.round((R() - 0.5) * 5);
    for (let s = 0, nb = 3 + Math.floor(R() * 3); s < nb; s++) {
      const i0 = ic + Math.round((R() - 0.5) * 4), h = 2 + Math.floor(R() * 3), lean = R() < 0.5 ? -1 : 1;
      for (let e = 0; e < h; e++) {
        const i = i0 + (e >= 2 ? lean : 0), j = jg - e, o = j * W + i;
        if (i < 0 || i >= W || j < 0 || j >= H || (hit[o] >= 0 && zA[o] > 0.45)) continue;
        put(o, WEED[Math.min(WEED.length - 1, e + (s % 2))]);
        part[o] = partOf(null, gy); edge[o] = 1;
      }
    }
  }
  // ---- contact shadow on the ground (always there, whatever the sun is doing)
  const low = boxes.filter((q) => q.z0 < 1.6);
  const fx0 = Math.min(...low.map((q) => q.x0)), fx1 = Math.max(...low.map((q) => q.x1)), fy0 = Math.min(...low.map((q) => q.y0)), fy1 = Math.max(...low.map((q) => q.y1));
  for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) {
    const o = j * W + i;
    if (hit[o] >= 0 || edge[o]) continue;
    const gx = (X0 + i + 0.5) / PPF, gy = (Y0 + j + 0.5) / PPF;
    const dx = Math.max(fx0 - gx, 0, gx - fx1), dy = Math.max(fy0 - gy, 0, gy - fy1);
    let a = 0;
    if (dx === 0 && dy === 0) a = 84; else if (dx < 0.25 && dy < 0.25 && (i + j) % 2 === 0) a = 70;
    for (const q of legs) if (gx > q.x0 - 0.15 && gx < q.x1 + 0.15 && gy > q.y0 - 0.15 && gy < q.y1 + 0.2) a = 150;
    if (a) { put(o, [30, 24, 40], a); part[o] = partOf(null, gy); }
  }
  // ---- cut into parts (each its own small canvas, at its place in world pixels)
  const parts = [];
  for (let p = 0; p < keys.length; p++) {
    let i0 = W, i1 = -1, j0 = H, j1 = -1;
    for (let o = 0; o < N; o++) if (part[o] === p) { const i = o % W, j = (o / W) | 0; if (i < i0) i0 = i; if (i > i1) i1 = i; if (j < j0) j0 = j; if (j > j1) j1 = j; }
    if (i1 < 0) continue;
    const w = i1 - i0 + 1, h = j1 - j0 + 1, cv = document.createElement('canvas'); cv.width = w; cv.height = h;
    const c2 = cv.getContext('2d'), id = c2.createImageData(w, h);
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) { const o = j * W + i; if (part[o] !== p) continue; const d = ((j - j0) * w + (i - i0)) * 4; for (let c = 0; c < 4; c++) id.data[d + c] = img[o * 4 + c]; }
    c2.putImageData(id, 0, 0);
    parts.push({ key: keys[p], front: keys[p] > slotYs[slotYs.length - 1], cv, x: X0 + i0, y: Y0 + j0 });
  }
  // ---- the sun's shadow, cast per pixel through the same boxes
  const SX0 = Math.floor(mx0 * PPF) - 1, SY0 = Math.floor(Math.min(...boxes.map((q) => q.y0)) * PPF) - 1;
  const SW = Math.ceil((mx1 + SUN.x * zTop) * PPF) + 2 - SX0, SH = Math.ceil((my1 + SUN.y * zTop) * PPF) + 2 - SY0;
  const scv = document.createElement('canvas'); scv.width = SW; scv.height = SH;
  const sc = scv.getContext('2d'), sd = sc.createImageData(SW, SH);
  for (let j = 0; j < SH; j++) for (let i = 0; i < SW; i++) {
    const gx = (SX0 + i + 0.5) / PPF, gy = (SY0 + j + 0.5) / PPF;
    for (const q of boxes) {
      const za = Math.max(q.z0, (gx - q.x1) / SUN.x, (gy - q.y1) / SUN.y), zb = Math.min(q.z1, (gx - q.x0) / SUN.x, (gy - q.y0) / SUN.y);
      if (za <= zb) { sd.data[(j * SW + i) * 4 + 3] = 255; break; }
    }
  }
  sc.putImageData(sd, 0, 0);
  return { parts, shadow: { cv: scv, x: SX0, y: SY0 } };
}
const benchArt = new Map();
const artFor = (b, i) => { let a = benchArt.get(b); if (!a) benchArt.set(b, a = paintBench(b, i)); return a; };

// ---------------------------------------------------------------- lamps (with fluttering banners) + floods
function drawLamp(ctx, x, y, t) {
  const b = P(x, y, 0), top = P(x, y, 11.5);
  ellipse(ctx, b.x, b.y + 1, 4, 2, 0, AO);
  rect(ctx, b.x - 2, b.y - 3, 5, 4, '#2c2a40');
  line(ctx, b.x, b.y, top.x, top.y, '#34324c', 2);
  line(ctx, b.x - 1, b.y, top.x - 1, top.y, '#5d5a80', 1);
  // lantern head
  rect(ctx, top.x - 3, top.y - 7, 7, 2, '#2c2a40');
  rect(ctx, top.x - 2, top.y - 5, 5, 5, sky.lamps > 0.3 ? '#fff3c4' : '#d9e3e6');
  rect(ctx, top.x - 2, top.y - 5, 1, 5, '#ffffff');
  rect(ctx, top.x - 3, top.y, 7, 1, '#2c2a40');
  // banner hanging off an arm, rippling in the wind
  const arm = P(x + 0.2, y, 9.5), w = windAt(x, y, t);
  line(ctx, arm.x, arm.y, arm.x + 9, arm.y, '#34324c', 1);
  for (let i = 0; i < 9; i++) {
    const ph = Math.sin(t * 6 - i * 0.7 + x) * w * 1.3;
    const col = i < 1 ? '#34324c' : (x | 0) % 2 ? '#ff7aa2' : '#36b5ad';
    rect(ctx, arm.x + 1 + i, arm.y + 1 + ph * (i / 9), 1, 14, col);
    if (i === 4) { rect(ctx, arm.x + 1 + i, arm.y + 5 + ph * 0.45, 1, 5, '#fff1f4'); }
  }
}
function drawFlood(ctx, x, y) {
  const b = P(x, y, 0), top = P(x, y, 24);
  ellipse(ctx, b.x, b.y + 1, 5, 2.5, 0, AO);
  rect(ctx, b.x - 3, b.y - 3, 7, 5, '#33354a');
  line(ctx, b.x, b.y, top.x, top.y, '#4b5068', 3);
  line(ctx, b.x - 1, b.y, top.x - 1, top.y, '#7a809e', 1);
  rect(ctx, top.x - 6, top.y - 4, 13, 5, '#2a2c3c');
  for (let i = 0; i < 3; i++) rect(ctx, top.x - 5 + i * 4, top.y - 3, 3, 3, sky.lamps > 0.3 ? '#fffbe6' : '#9aa6b4');
}

// ---------------------------------------------------------------- small furniture
function drawTrash(ctx, x, y) {
  const b = P(x, y, 0), t = P(x, y, 3);
  ellipse(ctx, b.x, b.y + 1, 7, 3, 0, AO);
  rect(ctx, b.x - 6, t.y, 12, b.y - t.y, OUT);
  rect(ctx, b.x - 5, t.y + 1, 10, b.y - t.y - 1, '#2f8f7c');
  rect(ctx, b.x - 5, t.y + 1, 2, b.y - t.y - 1, '#4fb59e');
  for (let yy = t.y + 4; yy < b.y - 1; yy += 3) rect(ctx, b.x - 5, yy, 10, 1, '#257463');
  ellipse(ctx, t.x, t.y, 6, 2.5, 0, '#2a6b5e'); ellipse(ctx, t.x, t.y - 1, 4, 1.5, 0, '#1b4a40');
}
function drawBikeRack(ctx, r) {
  const n = r.bikes.length;
  const a = P(r.x, r.y, 2.6), e = P(r.x + n * 2.4, r.y, 2.6);
  for (let i = 0; i <= n; i++) { const q = P(r.x + i * 2.4, r.y, 0), qt = P(r.x + i * 2.4, r.y, 2.6); line(ctx, q.x, q.y, qt.x, qt.y, '#9aa3b4', 1); }
  line(ctx, a.x, a.y, e.x, e.y, '#c9d1dc', 1);
  r.bikes.forEach((c, i) => drawBike(ctx, r.x + 1.2 + i * 2.4, r.y + 0.2, Math.PI / 2, c, 0));
}
export function drawBike(ctx, x, y, a, color, pedal) {
  const f = { x: Math.cos(a), y: Math.sin(a) };
  const w0 = P(x - f.x * 1.6, y - f.y * 1.6, 1.1), w1 = P(x + f.x * 1.6, y + f.y * 1.6, 1.1);
  const vert = Math.abs(f.y) > 0.7;
  for (const w of [w0, w1]) {
    if (vert) { rect(ctx, w.x - 1, w.y - 5, 3, 10, OUT); rect(ctx, w.x, w.y - 4, 1, 8, '#9aa3b4'); }
    else { ellipse(ctx, w.x, w.y, 5, 5, 0, OUT); ellipse(ctx, w.x, w.y, 4, 4, 0, '#cfd6e0'); ellipse(ctx, w.x, w.y, 3, 3, 0, OUT); }
  }
  const seat = P(x - f.x * 0.4, y - f.y * 0.4, 3), bar = P(x + f.x * 1.2, y + f.y * 1.2, 3.4), crank = P(x, y, 1.1);
  line(ctx, w0.x, w0.y, seat.x, seat.y, color, 2); line(ctx, seat.x, seat.y, bar.x, bar.y, color, 2);
  line(ctx, bar.x, bar.y, w1.x, w1.y, color, 2); line(ctx, w0.x, w0.y, crank.x, crank.y, color, 2); line(ctx, crank.x, crank.y, bar.x, bar.y, color, 1);
  rect(ctx, seat.x - 1, seat.y - 1, 3, 1, OUT);
  line(ctx, bar.x - f.y * 4, bar.y + f.x * 3, bar.x + f.y * 4, bar.y - f.x * 3, '#3a3550', 1);
  const pd = P(x + Math.cos(pedal) * 0.5 * f.x, y + Math.cos(pedal) * 0.5 * f.y, 1.1 + Math.sin(pedal) * 0.5);
  rect(ctx, pd.x - 1, pd.y, 2, 1, OUT);
}
function drawFountain(ctx, t) {
  const { x, y } = FOUNTAIN, b = P(x, y, 0), top = P(x, y, 3.1);
  ellipse(ctx, b.x, b.y + 1, 9, 4, 0, AO);
  rect(ctx, b.x - 4, top.y + 2, 8, b.y - top.y - 2, '#7d8aa0'); rect(ctx, b.x - 4, top.y + 2, 2, b.y - top.y - 2, '#a9b6ca');
  ellipse(ctx, top.x, top.y + 2, 8, 4, 0, OUT); ellipse(ctx, top.x, top.y + 2, 7, 3, 0, '#c3ccd9'); ellipse(ctx, top.x, top.y + 2, 4, 1.5, 0, '#5fb5d6');
  for (let i = 0; i < 4; i++) { const s = ((t * 2 + i / 4) % 1); rect(ctx, top.x + 1 - s * 3, top.y - Math.sin(s * Math.PI) * 4, 1, 1, '#d8f4ff'); }
}
function drawKiosk(ctx, t) {
  const K = KIOSK, h = 9;
  const a = P(K.x0, K.y0, h), e = P(K.x1, K.y1, 0), roofA = P(K.x0 - 0.6, K.y0 - 0.6, h), roofE = P(K.x1 + 0.6, K.y1 + 0.6, h);
  ellipse(ctx, (a.x + e.x) / 2, e.y + 2, F(7), 4, 0, AO);
  // front (south) face and east face
  const sf0 = P(K.x0, K.y1, h), sf1 = P(K.x1, K.y1, 0);
  rect(ctx, sf0.x, sf0.y, sf1.x - sf0.x, sf1.y - sf0.y, '#fff1c9');
  for (let x = sf0.x + 4; x < sf1.x; x += 8) rect(ctx, x, sf0.y + 4, 1, sf1.y - sf0.y - 4, '#f1d9a0');
  rect(ctx, sf0.x, sf1.y - 6, sf1.x - sf0.x, 6, '#ff9a4d');
  // roof slab
  rect(ctx, roofA.x - 1, roofA.y - 1, roofE.x - roofA.x + 2, roofE.y - roofA.y + 2, OUT);
  rect(ctx, roofA.x, roofA.y, roofE.x - roofA.x, roofE.y - roofA.y, '#ffe6b0');
  rect(ctx, roofA.x, roofE.y - 3, roofE.x - roofA.x, 3, '#ff9a4d');
  // striped awning over the serving window (east side)
  const w0 = P(K.x1, K.y0 + 1, 8), w1 = P(K.x1 + 3.2, K.y1 - 1, 6.2);
  for (let y = w0.y; y < w1.y + (w1.y - w0.y > 0 ? 0 : 0); y += 1) {
    const stripe = Math.floor((y - w0.y) / 5) % 2;
    rect(ctx, w0.x, y, w1.x - w0.x, 1, stripe ? '#ffffff' : '#ff6f9a');
  }
  rect(ctx, w0.x, w1.y, w1.x - w0.x, 2, '#c94f78');
  // sign on the roof
  const sg = P((K.x0 + K.x1) / 2, K.y0 + 2, h + 3.5);
  rect(ctx, sg.x - 16, sg.y - 6, 32, 11, OUT); rect(ctx, sg.x - 15, sg.y - 5, 30, 9, '#36b5ad');
  pixelText(ctx, K.name, sg.x - textWidth(K.name, 2) / 2, sg.y - 4, 2, sky.lamps > 0.3 ? '#fff6a8' : '#fff6e8');
  // counter with cups and a fruit bowl
  const c0 = P(K.x1, K.y0 + 2, 3.4), c1 = P(K.x1 + 0.8, K.y1 - 2, 3.4);
  rect(ctx, c0.x, c0.y, c1.x - c0.x + 1, c1.y - c0.y, '#c99462');
  for (let i = 0; i < 3; i++) { rect(ctx, c0.x + 1, c0.y + 4 + i * 7, 2, 3, '#ffffff'); rect(ctx, c0.x + 1, c0.y + 4 + i * 7, 2, 1, ['#ff6f9a', '#ffc65a', '#7fd36c'][i]); }
}
function drawCafeTable(ctx, x, y, t) {
  const b = P(x, y, 0), top = P(x, y, 2.6), um = P(x, y, 7.5);
  ellipse(ctx, b.x, b.y + 1, 10, 4, 0, AO);
  for (const [dx, dy] of [[-1.6, 0], [1.6, 0]]) { const c = P(x + dx, y + dy, 1.5); ellipse(ctx, c.x, c.y, 3, 2, 0, OUT); ellipse(ctx, c.x, c.y, 2, 1.3, 0, '#e8e4dc'); }
  line(ctx, b.x, b.y, top.x, top.y, '#3a3550', 1);
  ellipse(ctx, top.x, top.y, 8, 4, 0, OUT); ellipse(ctx, top.x, top.y, 7, 3, 0, '#f4f0e8');
  line(ctx, top.x, top.y, um.x, um.y, '#e8e4dc', 1);
  const sway = Math.sin(t * 1.3 + x) * 0.5;
  ellipse(ctx, um.x + sway, um.y, F(2.6) + 1, F(2.3) + 1, 0, OUT);
  ellipse(ctx, um.x + sway, um.y, F(2.6), F(2.3), 0, (u, v) => (Math.floor(((Math.atan2(v, u) + Math.PI) / (Math.PI * 2)) * 8) % 2 ? '#36b5ad' : '#fff6e8'));
}
function drawFitness(ctx) {
  const [x0, y0, x1, y1] = FITNESS.pullup;
  for (const x of [x0, x1]) { const a = P(x, y0, 0), b = P(x, y0, 8); line(ctx, a.x, a.y, b.x, b.y, '#3a3d4f', 2); }
  const t0 = P(x0, y0, 8), t1 = P(x1, y1, 8); line(ctx, t0.x, t0.y, t1.x, t1.y, '#c9d1dc', 1);
  const [bx0, by, bx1] = FITNESS.bars;
  for (const dy of [0, 1.6]) {
    for (const x of [bx0, bx1]) { const a = P(x, by + dy, 0), b = P(x, by + dy, 3.5); line(ctx, a.x, a.y, b.x, b.y, '#3a3d4f', 2); }
    const a = P(bx0, by + dy, 3.5), b = P(bx1, by + dy, 3.5); line(ctx, a.x, a.y, b.x, b.y, '#c9d1dc', 1);
  }
}
function drawPavilionBase(ctx) {
  for (const [x, y] of PAVILION.tables) {
    const a = P(x - 2.5, y - 0.9, 2.6), e = P(x + 2.5, y + 0.9, 2.6);
    for (const dy of [-1.9, 1.9]) { const s0 = P(x - 2.5, y + dy - 0.3, 1.5), s1 = P(x + 2.5, y + dy + 0.3, 1.5); rect(ctx, s0.x, s0.y, s1.x - s0.x, s1.y - s0.y + 2, '#9a6a44'); }
    rect(ctx, a.x - 1, a.y - 1, e.x - a.x + 2, e.y - a.y + 4, OUT); rect(ctx, a.x, a.y, e.x - a.x, e.y - a.y, '#c08a5c'); rect(ctx, a.x, e.y, e.x - a.x, 2, '#8a5a3c');
  }
  for (const [x, y] of [[PAVILION.x0, PAVILION.y0], [PAVILION.x1, PAVILION.y0], [PAVILION.x0, PAVILION.y1], [PAVILION.x1, PAVILION.y1]]) {
    const a = P(x, y, 0), b = P(x, y, 10); line(ctx, a.x, a.y, b.x, b.y, '#6b4a2f', 3); line(ctx, a.x - 1, a.y, b.x - 1, b.y, '#9a6a44', 1);
  }
}
// Thatched palapa roof: drawn above everyone, fades when the player is underneath.
export function drawPavilionRoof(ctx, t, playerUnder) {
  const X0 = PAVILION.x0 - 2, X1 = PAVILION.x1 + 2, Y0 = PAVILION.y0 - 2, Y1 = PAVILION.y1 + 2, z = 10.5;
  const a = P(X0, Y0, z), e = P(X1, Y1, z), apex = P((X0 + X1) / 2, (Y0 + Y1) / 2, z + 5);
  ctx.globalAlpha = playerUnder ? 0.35 : 1;
  tri(ctx, a.x, e.y, e.x, e.y, apex.x, apex.y, '#a77a3f');
  tri(ctx, a.x, a.y, e.x, a.y, apex.x, apex.y, '#c79a55');
  tri(ctx, a.x, a.y, a.x, e.y, apex.x, apex.y, '#b98a49');
  tri(ctx, e.x, a.y, e.x, e.y, apex.x, apex.y, '#8f6634');
  for (let i = 0; i < 40; i++) { const s = i / 40; const x = a.x + (e.x - a.x) * s; line(ctx, x, e.y + (i % 3), apex.x + (x - apex.x) * 0.15, apex.y + 3, i % 2 ? '#d9b06a' : '#8f6634', 1); }
  for (let x = a.x; x < e.x; x += 2) rect(ctx, x, e.y + Math.round(Math.sin(x * 0.7 + t * 2) * 0.6), 1, 3, '#7a5428');
  ctx.globalAlpha = 1;
}

// ---------------------------------------------------------------- registries
export function structureDrawables(view, t) {
  const inV = (x, y, m = 6) => x > view.x0 - m && x < view.x1 + m && y > view.y0 - m && y < view.y1 + m + 12;
  const out = [];
  // (the stands sort at their BACK edge: nothing of them is ever in front of the people sitting on the tiers
  // or climbing the stairs - their legs hang over the riser and their feet rest on the tier below - so they
  // draw before all of them; keyed at the front, every tier was drawn over everyone sitting on it)
  if (inV((STANDS.x0 + STANDS.x1) / 2, STANDS.front, 40)) out.push({ y: STANDS.front - STANDS.tiers * STANDS.depth - 0.05, stands: true, draw: drawStands });
  // (someone lying along a bench (people.js b.lier) is sorted at their hips, but their body covers the
  // whole seat: everything that goes under sitters goes under them too; the near end stays in front)
  BENCHES.forEach((b, i) => {
    if (!inV(b.x, b.y)) return;
    const ly = b.lier ? b.lier.rig.pos.y - 0.05 : Infinity;
    for (const p of artFor(b, i).parts) out.push({ y: p.front ? p.key : Math.min(p.key, ly), bench: b, draw: (c) => c.drawImage(p.cv, p.x, p.y) });
  });
  for (const [x, y] of LAMPS) if (inV(x, y)) out.push({ y, draw: (c) => drawLamp(c, x, y, t) });
  for (const [x, y] of FLOODS) if (inV(x, y)) out.push({ y, draw: (c) => drawFlood(c, x, y) });
  for (const [x, y] of TRASH) if (inV(x, y)) out.push({ y, draw: (c) => drawTrash(c, x, y) });
  for (const r of BIKE_RACKS) if (inV(r.x, r.y)) out.push({ y: r.y, draw: (c) => drawBikeRack(c, r) });
  if (inV(FOUNTAIN.x, FOUNTAIN.y)) out.push({ y: FOUNTAIN.y, draw: (c) => drawFountain(c, t) });
  if (inV(KIOSK.x0, KIOSK.y1, 16)) out.push({ y: KIOSK.y1, draw: (c) => drawKiosk(c, t) });
  for (const [x, y] of CAFE_TABLES) if (inV(x, y)) out.push({ y, draw: (c) => drawCafeTable(c, x, y, t) });
  if (inV(FITNESS.x0, FITNESS.y0, 20)) out.push({ y: FITNESS.pullup[1], draw: drawFitness });
  if (inV(PAVILION.x0, PAVILION.y0, 20)) out.push({ y: PAVILION.y0, draw: drawPavilionBase });
  return out;
}

export function structureShadows(sctx) {
  const g = (x, y, z) => ({ x: (x + z * SUN.x) * PPF, y: (y + z * SUN.y) * PPF });
  const S = STANDS, back = S.front - S.tiers * S.depth;
  for (let k = 0; k < S.tiers; k++) {
    const z = (k + 1) * S.rise, a = g(S.x0 - S.stairW, S.front - (k + 1) * S.depth, z), b = g(S.x1 + S.stairW, S.front - k * S.depth, z);
    rect(sctx, a.x, a.y, b.x - a.x, b.y - a.y + 2, '#000');
  }
  const bn = g(S.x0 + 12, back, S.tiers * S.rise + 6);
  rect(sctx, bn.x, bn.y - 2, F(S.x1 - S.x0 - 24), 5, '#000');
  for (const [x, y] of LAMPS) { const a = g(x, y, 0), b = g(x, y, 11.5); line(sctx, a.x, a.y, b.x, b.y, '#000', 2); }
  for (const [x, y] of FLOODS) { const a = g(x, y, 0), b = g(x, y, 24); line(sctx, a.x, a.y, b.x, b.y, '#000', 3); rect(sctx, b.x - 6, b.y - 2, 13, 4, '#000'); }
  BENCHES.forEach((b, i) => { const s = artFor(b, i).shadow; sctx.drawImage(s.cv, s.x, s.y); });
  const K = KIOSK, k0 = g(K.x0, K.y0, 9), k1 = g(K.x1, K.y1, 9);
  rect(sctx, k0.x, k0.y, k1.x - k0.x, k1.y - k0.y, '#000');
  for (const [x, y] of CAFE_TABLES) { const c = g(x, y, 7.5); ellipse(sctx, c.x, c.y, F(2.6), F(2.3), 0, '#000'); }
  const p0 = g(PAVILION.x0 - 2, PAVILION.y0 - 2, 11), p1 = g(PAVILION.x1 + 2, PAVILION.y1 + 2, 11);
  rect(sctx, p0.x, p0.y, p1.x - p0.x, p1.y - p0.y, '#000');
  for (const [x, y] of TRASH) { const c = g(x, y, 1.5); ellipse(sctx, c.x, c.y, 6, 4, 0, '#000'); }
}

export function structureLights(lctx, t) {
  const on = sky.lamps;
  if (on < 0.02) return;
  for (const [x, y] of LAMPS) { const top = P(x, y, 11.5); glow(lctx, top.x, top.y - 2, 14, [255, 210, 150], 0.9 * on); pool(lctx, F(x), F(y + 1.5), F(9), F(6.5), [255, 190, 130], 0.55 * on); }
  for (const [x, y] of FLOODS) {
    const top = P(x, y, 24); glow(lctx, top.x, top.y, 18, [255, 250, 225], 0.95 * on);
    // each flood throws a big pool toward the centre so the whole court is evenly lit
    const px = x + (113 - x) * 0.5, py = y + (91 - y) * 0.5;
    pool(lctx, F(px), F(py), F(48), F(34), [255, 246, 220], 0.42 * on);
    pool(lctx, F(x + (113 - x) * 0.2), F(y + (91 - y) * 0.2), F(16), F(12), [255, 246, 220], 0.3 * on);
  }
  const S = STANDS, back = S.front - S.tiers * S.depth, flick = 0.85 + 0.15 * Math.sin(t * 13) * Math.sin(t * 7.3);
  for (let x = S.x0 + 16; x <= S.x1 - 16; x += 5) { const p = P(x, back, S.tiers * S.rise + 6); glow(lctx, p.x, p.y, 16, [255, 90, 160], 0.5 * on * flick); }
  const K = KIOSK, kp = P(K.x1 + 1.6, (K.y0 + K.y1) / 2, 6);
  glow(lctx, kp.x, kp.y, 22, [255, 200, 120], 0.8 * on);
  pool(lctx, F(K.x1 + 5), F((K.y0 + K.y1) / 2 + 2), F(8), F(6), [255, 180, 110], 0.5 * on);
  const sg = P((K.x0 + K.x1) / 2, K.y0 + 2, 12.5); glow(lctx, sg.x, sg.y, 14, [90, 255, 230], 0.6 * on);
  const pv = P((PAVILION.x0 + PAVILION.x1) / 2, (PAVILION.y0 + PAVILION.y1) / 2, 9);
  glow(lctx, pv.x, pv.y, 20, [255, 190, 120], 0.7 * on);
  pool(lctx, F((PAVILION.x0 + PAVILION.x1) / 2), F((PAVILION.y0 + PAVILION.y1) / 2), F(11), F(9), [255, 180, 110], 0.45 * on);
}
