// Score marks (marks-01): when you score, a small hand-drawn scribble draws itself over your head - ink strokes
// laid down one after another, a marker fill a pixel off from them (the doodle look), a few flicks round it, then
// it floats up and goes. Subtle: about the size of a head, a second and a half. Which one is the bucket's:
//   crown      a three (and the game winner, bigger)        splash    a swish three
//   check      a green release (shoot/green.js)             eagle     a dunk
//   flame      three in a row (you're on fire)              star      a tough make over a hand in your face
//   swirl      a fancy finish, or a bucket right off a move  feather   a floater, a finger roll, a scoop
//   dollar     a mid-range jumper (money)                   bolt      a layup
//   ice        a bucket at game point
// Pixel art in the UI's palette, on the call-out layer; main.js calls show() from the shot's judging and update()
// every frame. Presentation only. Setup: "score marks".
import { U, canvas, show } from '../ui/pixkit.js';

const px = (v) => `${v * U}px`;
let styled = false;
function style() {
  if (styled) return; styled = true;
  const s = document.createElement('style'); s.id = 'sm-style';
  s.textContent = `
#sm-layer{position:absolute;inset:0;pointer-events:none}
.sm{position:absolute;left:0;top:0;translate:-50% -100%;filter:drop-shadow(0 ${px(1)} 0 rgba(4,3,12,.35))}
`;
  document.head.append(s);
}

// ---------------------------------------------------------------- the drawings
// In a 40 x 32 box (UI pixels). strokes: polylines of ink, laid down in order; fills: polygons (or a fat stroke,
// `pen`) in the mark's colour, a pixel off the ink; dots: little filled blobs; flicks: short dashes round it, last.
const W = 40, H = 32, PADX = 4, PADY = 4, CWID = W + PADX * 2, CHGT = H + PADY * 2;
const circle = (cx, cy, r, n = 10) => Array.from({ length: n + 1 }, (_, i) => [cx + r * Math.cos((i / n) * Math.PI * 2), cy + r * Math.sin((i / n) * Math.PI * 2)]);
const star = (cx, cy, R, r) => Array.from({ length: 11 }, (_, i) => { const a = -Math.PI / 2 + (i * Math.PI) / 5, q = i % 2 ? r : R; return [cx + q * Math.cos(a), cy + q * Math.sin(a)]; });
const spiral = (cx, cy, r0, turns, n = 40) => Array.from({ length: n + 1 }, (_, i) => { const u = i / n, a = u * turns * Math.PI * 2, r = r0 * (1 - u * 0.9); return [cx + r * Math.cos(a), cy + r * Math.sin(a) * 0.8]; });
const flicks4 = [[[3, 10], [6, 12]], [[37, 10], [34, 12]], [[2, 20], [6, 20]], [[38, 20], [34, 20]]];
const CROWN = [[8, 25], [6, 12], [13, 18], [20, 7], [27, 18], [34, 11], [32, 25], [8, 25]];
export const MARKS = {
  crown: { col: ['#ffc531', '#e89a12'], fills: [CROWN], strokes: [CROWN, [[7, 29], [33, 28]]], dots: [[6, 9], [20, 4], [34, 8]], flicks: flicks4 },
  check: { col: ['#46e07e', '#1f9d4e'], pen: [[[8, 17], [16, 25], [33, 6]]], strokes: [[[8, 17], [16, 25], [33, 6]]], flicks: [[[4, 8], [7, 10]], [[36, 20], [33, 19]], [[30, 28], [28, 26]]] },
  splash: { col: ['#4cc3ff', '#1f7fc2'], fills: [[[12, 6], [9, 13], [12, 16], [15, 13], [12, 6]], [[21, 2], [18, 9], [21, 12], [24, 9], [21, 2]], [[30, 6], [27, 13], [30, 16], [33, 13], [30, 6]]],
    strokes: [[[12, 6], [9, 13], [12, 16], [15, 13], [12, 6]], [[21, 2], [18, 9], [21, 12], [24, 9], [21, 2]], [[30, 6], [27, 13], [30, 16], [33, 13], [30, 6]], [[4, 25], [10, 21], [16, 25], [22, 21], [28, 25], [34, 21], [37, 23]]], flicks: [[[3, 17], [6, 18]], [[37, 15], [34, 16]]] },
  eagle: (() => {
    const L = [[20, 21], [14, 13], [8, 9], [2, 8], [6, 12], [2, 15], [8, 16], [5, 20], [13, 21], [20, 23]], Rw = L.map(([x, y]) => [40 - x, y]);
    return { col: ['#f2b544', '#b5761e'], fills: [L, Rw], strokes: [L, Rw, [[17, 18], [20, 13], [23, 18]]], flicks: [[[2, 27], [6, 26]], [[38, 27], [34, 26]]] };
  })(),
  flame: { col: ['#ff8a2a', '#e0480f'], fills: [[[12, 27], [8, 18], [13, 10], [15, 15], [20, 3], [24, 13], [27, 9], [32, 18], [28, 27], [12, 27]]],
    strokes: [[[12, 27], [8, 18], [13, 10], [15, 15], [20, 3], [24, 13], [27, 9], [32, 18], [28, 27], [12, 27]], [[17, 26], [15, 21], [19, 15], [21, 19], [24, 17], [25, 22], [23, 26]]], flicks: [[[5, 8], [7, 11]], [[35, 7], [33, 10]], [[20, 30], [20, 30]]] },
  star: { col: ['#ffe27a', '#e8a91c'], fills: [star(20, 16, 13, 5.5)], strokes: [star(20, 16, 13, 5.5)], flicks: [[[3, 6], [6, 8]], [[37, 6], [34, 8]], [[4, 26], [7, 24]], [[36, 26], [33, 24]]] },
  swirl: { col: ['#b48cff', '#7a52d6'], pen: [spiral(20, 16, 12, 2.2)], strokes: [spiral(20, 16, 12, 2.2)], dots: [[33, 5], [6, 27]], flicks: [[[35, 12], [38, 11]], [[2, 18], [5, 19]]] },
  feather: { col: ['#eae6ff', '#a9a2d6'], fills: [[[9, 29], [10, 21], [15, 13], [23, 6], [32, 3], [31, 10], [26, 18], [18, 25], [9, 29]]],
    strokes: [[[9, 29], [10, 21], [15, 13], [23, 6], [32, 3], [31, 10], [26, 18], [18, 25], [9, 29]], [[6, 32], [29, 6]]], flicks: [[[35, 14], [38, 13]], [[3, 22], [6, 21]]] },
  dollar: { col: ['#46e07e', '#1f9d4e'], pen: [[[28, 9], [22, 7], [15, 8], [13, 12], [16, 15], [24, 17], [27, 21], [24, 25], [16, 25], [11, 23]], [[20, 3], [20, 29]]],
    strokes: [[[28, 9], [22, 7], [15, 8], [13, 12], [16, 15], [24, 17], [27, 21], [24, 25], [16, 25], [11, 23]], [[20, 3], [20, 29]]], flicks: [[[5, 10], [8, 12]], [[35, 22], [32, 21]]] },
  bolt: { col: ['#ffd23f', '#e09a10'], fills: [[[23, 3], [12, 17], [19, 17], [15, 29], [29, 12], [21, 12], [26, 3], [23, 3]]], strokes: [[[23, 3], [12, 17], [19, 17], [15, 29], [29, 12], [21, 12], [26, 3], [23, 3]]], flicks: [[[5, 14], [9, 14]], [[33, 22], [37, 22]], [[7, 22], [10, 21]]] },
  ice: { col: ['#bdf3ff', '#5fc7e6'], pen: [[[20, 3], [20, 29]], [[9, 9], [31, 23]], [[31, 9], [9, 23]]],
    strokes: [[[20, 3], [20, 29]], [[9, 9], [31, 23]], [[31, 9], [9, 23]], [[17, 5], [20, 8], [23, 5]], [[17, 27], [20, 24], [23, 27]], [[8, 13], [12, 12], [10, 8]], [[32, 19], [28, 20], [30, 24]]], flicks: [[[3, 16], [5, 16]], [[37, 16], [35, 16]]] },
};
export const MARK_KINDS = Object.keys(MARKS);

// ---------------------------------------------------------------- pixel drawing
const INK = [21, 17, 29], HALO = [255, 255, 255];
const hex = (c) => [parseInt(c.slice(1, 3), 16), parseInt(c.slice(3, 5), 16), parseInt(c.slice(5, 7), 16)];
const len = (pts) => { let L = 0; for (let i = 1; i < pts.length; i++) L += Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]); return L; };
// the first `frac` of a polyline (by length)
function cut(pts, frac) {
  const L = len(pts) * frac, out = [pts[0]]; let acc = 0;
  for (let i = 1; i < pts.length; i++) {
    const a = pts[i - 1], b = pts[i], d = Math.hypot(b[0] - a[0], b[1] - a[1]);
    if (acc + d >= L) { const k = d ? (L - acc) / d : 0; out.push([a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k]); return out; }
    acc += d; out.push(b);
  }
  return out;
}
// a frame of a mark: t 0..1 through its drawing-on (strokes over the first 70%, the fill pops at 35-55%, the flicks
// last); jit: the hand's wobble (a seeded offset per point, the same for the whole showing)
export function markCanvas(kind, t, jit = null) {
  const M = MARKS[kind]; if (!M) return null;
  const c = canvas(CWID, CHGT), x = c.getContext('2d'), img = x.createImageData(CWID, CHGT), d = img.data;
  const mask = new Uint8Array(CWID * CHGT);          // 1 fill, 2 ink, 3 fill dark
  const J = (pts, si) => pts.map((p, i) => [p[0] + PADX + (jit ? jit(si * 31 + i) : 0), p[1] + PADY + (jit ? jit(si * 31 + i + 500) : 0)]);
  const dot = (cx, cy, v, r = 1) => { for (let j = -r; j < r; j++) for (let i = -r; i < r; i++) { const X = Math.round(cx + i), Y = Math.round(cy + j); if (X >= 0 && Y >= 0 && X < CWID && Y < CHGT && (v === 2 || mask[Y * CWID + X] !== 2)) mask[Y * CWID + X] = v; } };
  const line = (pts, v, r) => { for (let i = 1; i < pts.length; i++) { const [a, b] = [pts[i - 1], pts[i]], n = Math.max(1, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) * 2)); for (let k = 0; k <= n; k++) dot(a[0] + ((b[0] - a[0]) * k) / n, a[1] + ((b[1] - a[1]) * k) / n, v, r); } };
  const poly = (pts, v) => {
    for (let Y = 0; Y < CHGT; Y++) {
      const xs = [];
      for (let i = 1; i < pts.length; i++) { const [a, b] = [pts[i - 1], pts[i]]; if ((a[1] <= Y + 0.5) !== (b[1] <= Y + 0.5)) xs.push(a[0] + ((Y + 0.5 - a[1]) / (b[1] - a[1])) * (b[0] - a[0])); }
      xs.sort((p, q) => p - q);
      for (let k = 0; k + 1 < xs.length; k += 2) for (let X = Math.ceil(xs[k] - 0.5); X <= Math.floor(xs[k + 1] - 0.5); X++) if (X >= 0 && X < CWID && mask[Y * CWID + X] !== 2) mask[Y * CWID + X] = (X + Y) % 5 === 0 ? 3 : 1;
    }
  };
  // the fill, a pixel down and right of where the ink goes (the marker doodle look), in once the outline is half there
  const fk = Math.min(1, Math.max(0, (t - 0.35) / 0.2));
  if (fk > 0) {
    const off = (pts) => pts.map((p) => [p[0] + 1.4, p[1] + 1]);
    for (const [si, f] of (M.fills || []).entries()) poly(off(J(f, si + 40)), 1);
    for (const [si, f] of (M.pen || []).entries()) line(cut(off(J(f, si + 60)), fk), 1, 2);
  }
  // the ink, stroke after stroke
  const S = M.strokes, total = S.reduce((a, s) => a + len(s), 0), drawn = Math.min(1, t / 0.7) * total;
  let acc = 0;
  for (const [si, s] of S.entries()) {
    const L = len(s); if (acc >= drawn) break;
    line(cut(J(s, si), Math.min(1, (drawn - acc) / L)), 2, 1);
    acc += L;
  }
  if (t > 0.55) for (const [cx, cy] of M.dots || []) dot(cx + PADX, cy + PADY, 2, 1.5);
  const fl = Math.min(1, Math.max(0, (t - 0.62) / 0.2));
  if (fl > 0) for (const [si, f] of (M.flicks || []).entries()) line(cut(J(f, si + 80), fl), 2, 0.6);
  // pixels: the fill (two tones), the ink, and a pale hairline round it all so it reads on the night court too
  const [c1, c2] = M.col.map(hex);
  for (let n = 0; n < mask.length; n++) {
    const v = mask[n]; if (!v) continue;
    const o = n * 4, col = v === 2 ? INK : v === 3 ? c2 : c1;
    d[o] = col[0]; d[o + 1] = col[1]; d[o + 2] = col[2]; d[o + 3] = 255;
  }
  for (let Y = 0; Y < CHGT; Y++) for (let X = 0; X < CWID; X++) {
    const n = Y * CWID + X; if (mask[n]) continue;
    if ((X > 0 && mask[n - 1] === 2) || (X < CWID - 1 && mask[n + 1] === 2) || (Y > 0 && mask[n - CWID] === 2) || (Y < CHGT - 1 && mask[n + CWID] === 2)) { const o = n * 4; d[o] = HALO[0]; d[o + 1] = HALO[1]; d[o + 2] = HALO[2]; d[o + 3] = 110; }
  }
  x.putImageData(img, 0, 0);
  return c;
}

// ---------------------------------------------------------------- which one
// rec: the shot record (shoot/controller.js); o: how it went in; ctx: { streak (makes in a row, this one
// counted), tough, afterMove, winner, gamePoint }
const SOFT = new Set(['floater', 'fingerRoll', 'scoop']), FANCY = new Set(['euro', 'reverse', 'spinLayup', 'r360', 'hop']);
export function pickMark(rec, o = {}, ctx = {}) {
  if (ctx.winner) return 'crown';
  if (rec.cat === 'dunk') return 'eagle';
  if (ctx.streak >= 3) return 'flame';
  if (rec.green) return 'check';
  if (ctx.gamePoint) return 'ice';
  if (rec.pts === 3) return o.kind === 'swish' ? 'splash' : 'crown';
  if (ctx.tough) return 'star';
  if (ctx.afterMove) return 'swirl';
  if (rec.cat === 'layup') return SOFT.has(rec.tech) ? 'feather' : FANCY.has(rec.tech) ? 'swirl' : 'bolt';
  return 'dollar';
}

// ---------------------------------------------------------------- on screen
const DUR = 1.55, DRAW = 0.55;           // (seconds: the whole showing; the drawing-on part of it)
export class ScoreMarks {
  constructor({ layer }) {
    style();
    this.box = document.createElement('div'); this.box.id = 'sm-layer'; layer.appendChild(this.box);
    this.list = []; this.on = true; this.log = [];
  }
  // somebody's bucket: the mark over them (big: the game winner, half again as large)
  show(who, kind, { big = false } = {}) {
    if (!this.on || !MARKS[kind]) return;
    const seed = (Math.random() * 1e9) | 0, jit = (i) => { let h = Math.imul(seed ^ (i * 2654435761), 1597334677); h ^= h >>> 15; return ((h & 1023) / 1023 - 0.5) * 1.3; };
    const el = document.createElement('div'); el.className = 'sm';
    this.box.appendChild(el);
    this.list.push({ who, kind, big, jit, el, t: 0, key: -1 });
    this.log.push({ kind, big }); if (this.log.length > 30) this.log.shift();
  }
  update(fx, view, dt) {
    if (!fx.rect) return;
    const R = fx.rect;
    for (const m of this.list) {
      m.t += dt;
      const t = Math.min(1, m.t / DRAW), key = Math.round(t * 24);
      if (key !== m.key) { m.key = key; const c = markCanvas(m.kind, key / 24, m.jit); if (c) { show(c, U * (m.big ? 1.5 : 1)); m.el.replaceChildren(c); } }
      // over the head, drifting up a little; gone by the end
      const p = m.who, h = fx.head(p.pos ? p : p.rig || p, view, 1.2), rise = Math.min(1, m.t / DUR) * fx.px(1) * 8;
      m.el.style.left = `${Math.round(h.x - R.left)}px`; m.el.style.top = `${Math.round(h.y - R.top - rise)}px`;
      m.el.style.opacity = m.t > DUR - 0.35 ? String(Math.max(0, (DUR - m.t) / 0.35)) : '1';
    }
    for (const m of this.list) if (m.t >= DUR) m.el.remove();
    this.list = this.list.filter((m) => m.t < DUR);
  }
}
