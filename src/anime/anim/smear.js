// anim/smear.js - motion smears, the route ghost and the light glint (Agent 09, directive 10 s.5.3, s.6.7;
// docs/anime/anim.md s.13.5). Page only, pixel only (whole-pixel fills, no smoothing, no gradients). They draw in
// WORLD pixels under the camera transform (the 'air' layer) and read the POSED body (pose.js rigFor), so a smear
// follows the drawn hand and the drawn ball, not the engine's.
//
//   smearPass(ctx, p, st, o)   one athlete's smear frame: for each part (ball, hands, feet) that moved more than
//                              o.min px since the last frame, a tapered wedge from where it was to where it is, and
//                              for the ball o.copies stepped copies along the way (the classic multiple-ball smear).
//                              st = a state object you keep per athlete (smearState()). o: { col, parts, min, copies, PPF }
//   routeGhostPass(ctx, p, pts, o)   the 100% Drive planning preview: the route as a stepped dotted line, the body's
//                              ghost at a few points along it (fx.afterimage displaced when the fx layer is there,
//                              else a flat body-shaped mark), and the endpoint marker (o.ok: the qualifying finish)
//   glintPass(ctx, x, y, z, o)   a thin horizontal light streak with a hard 4-point spark: the "eye" motif done as light
// Timeline shots (present.js): smear {who, col, parts, min, copies}, routeGhost {who, route, ok, col, okCol, n},
// glint {who | at, col, len, z}.
import { rigFor } from './pose.js';
import { clamp, mix, hexOr, pxLine, pxTri } from './util.js';

const HZ = 0.42;                                   // the game's z-to-screen factor (ft up -> ft up the screen)
export const smearState = () => ({ last: new Map(), t: -1 });
const at = (q, k) => ({ x: q.x * k, y: (q.y - (q.z || 0) * HZ) * k });

// the parts of a posed body to smear: the drawn ball, the hands, the feet
function parts(p, want) {
  const r = rigFor(p), out = [];
  if (want.includes('ball') && r.ball) out.push(['ball', r.ball]);
  if (want.includes('hands') && r.J?.hand) { if (r.J.hand[-1]) out.push(['hL', r.J.hand[-1]]); if (r.J.hand[1]) out.push(['hR', r.J.hand[1]]); }
  if (want.includes('feet') && r.feet) r.feet.forEach((f, i) => out.push([`f${i}`, f]));
  return out;
}
export function smearPass(ctx, p, st, o = {}) {
  if (!ctx || !p?.pos || !st) return 0;
  const k = o.PPF || 8, col = hexOr(o.col, '#ffffff'), min = o.min ?? 3, copies = o.copies ?? 2, want = o.parts || ['ball', 'hands'];
  let n = 0;
  for (const [key, q] of parts(p, want)) {
    const c = at(q, k), prev = st.last.get(key);
    st.last.set(key, c);
    if (!prev) continue;
    const dx = c.x - prev.x, dy = c.y - prev.y, L = Math.hypot(dx, dy);
    if (L < min || L > 40 * k) continue;           // (a teleport is a cut, not a smear)
    const w = key === 'ball' ? 3 : 2, nx = -dy / L * w, ny = dx / L * w;
    // the wedge: wide at the part, a point where it was
    pxTri(ctx, prev.x, prev.y, c.x + nx, c.y + ny, c.x - nx, c.y - ny, key === 'ball' ? mix(col, '#000000', 0.15) : col);
    pxLine(ctx, prev.x, prev.y, c.x, c.y, '#ffffff');
    if (key === 'ball') for (let i = 1; i <= copies; i++) {
      const u = i / (copies + 1), x = Math.round(prev.x + dx * u), y = Math.round(prev.y + dy * u);
      ctx.fillStyle = i % 2 ? '#e07a2a' : col; ctx.fillRect(x - 2, y - 2, 5, 5); ctx.fillRect(x - 3, y - 1, 7, 3);
    }
    n++;
  }
  return n;
}

// a flat body-shaped mark (the fallback ghost when the fx silhouettes are not there): feet, legs, torso, head
function bodyMark(ctx, x, y, k, col) {
  const h = 6.2 * HZ * k, w = Math.max(2, Math.round(k * 0.9));
  ctx.fillStyle = col;
  ctx.fillRect(Math.round(x - w), Math.round(y - h * 0.45), w * 2, Math.round(h * 0.45));          // legs
  ctx.fillRect(Math.round(x - w - 1), Math.round(y - h * 0.85), w * 2 + 2, Math.round(h * 0.42));  // torso
  ctx.fillRect(Math.round(x - w + 1), Math.round(y - h - 1), w * 2 - 2, Math.max(2, Math.round(h * 0.16)));   // head
}
export function routeGhostPass(ctx, p, pts, o = {}) {
  if (!ctx || !pts || pts.length < 2) return 0;
  const k = o.PPF || 8, col = hexOr(o.col, '#7fb4ff'), okCol = hexOr(o.okCol, '#eaf7ff'), ok = !!o.ok, t = o.t || 0;
  // the dotted route: 2 px dots every 6 px of route, marching forward
  let acc = (t * 30) % 6, n = 0;
  for (let i = 1; i < pts.length; i++) {
    const a = pts[i - 1], b = pts[i], ax = a.x * k, ay = a.y * k, bx = b.x * k, by = b.y * k, L = Math.hypot(bx - ax, by - ay);
    for (let d = acc; d < L; d += 6) { const u = d / L; ctx.fillStyle = col; ctx.fillRect(Math.round(ax + (bx - ax) * u) - 1, Math.round(ay + (by - ay) * u) - 1, 2, 2); n++; }
    acc = (acc - L % 6 + 6) % 6;
  }
  // the body's ghost at n points along the route (the fx layer's displaced silhouette when there, else a mark)
  const G = o.n ?? 4, total = pts.reduce((s, q, i) => (i ? s + Math.hypot(q.x - pts[i - 1].x, q.y - pts[i - 1].y) : 0), 0);
  for (let g = 1; g <= G; g++) {
    const q = pointAlong(pts, total * g / (G + 1));
    if (o.ghost && p) o.ghost(p, q.x - p.pos.x, q.y - p.pos.y, mix(col, '#000000', 0.2 * (G - g) / G));
    else bodyMark(ctx, q.x * k, q.y * k, k, mix(col, '#081634', 0.45 - 0.3 * (g / G)));
  }
  // the endpoint: a pixel ring (bright and doubled when the finish qualifies)
  const e = pts[pts.length - 1], ex = Math.round(e.x * k), ey = Math.round(e.y * k), r = Math.round(k * (ok ? 1.6 : 1.1) + Math.sin(t * 8) * (ok ? 1 : 0));
  ring(ctx, ex, ey, r, ok ? okCol : mix(col, '#808080', 0.5));
  if (ok) { ring(ctx, ex, ey, r + 3, col); ctx.fillStyle = okCol; ctx.fillRect(ex - 1, ey - r - 5, 2, 3); ctx.fillRect(ex - 1, ey + r + 2, 2, 3); }
  return n;
}
function ring(ctx, cx, cy, r, col) {
  ctx.fillStyle = col;
  const n = Math.max(12, r * 6);
  for (let i = 0; i < n; i++) { const a = (i / n) * Math.PI * 2; ctx.fillRect(Math.round(cx + Math.cos(a) * r), Math.round(cy + Math.sin(a) * r * 0.55), 1, 1); }
}
export function pointAlong(pts, d) {
  for (let i = 1; i < pts.length; i++) {
    const a = pts[i - 1], b = pts[i], L = Math.hypot(b.x - a.x, b.y - a.y);
    if (d <= L || i === pts.length - 1) { const u = L > 0 ? clamp(d / L, 0, 1) : 1; return { x: a.x + (b.x - a.x) * u, y: a.y + (b.y - a.y) * u }; }
    d -= L;
  }
  return { ...pts[pts.length - 1] };
}
// the light glint: a 1 px horizontal streak that opens and closes, a hard spark in the middle (no eye is drawn)
export function glintPass(ctx, x, y, u, o = {}) {
  const col = hexOr(o.col, '#ffffff'), len = Math.round((o.len ?? 18) * Math.sin(clamp(u, 0, 1) * Math.PI)), X = Math.round(x), Y = Math.round(y);
  if (len < 1) return;
  pxLine(ctx, X - len, Y, X + len, Y, col);
  pxLine(ctx, X - Math.round(len * 0.4), Y - 1, X + Math.round(len * 0.4), Y - 1, mix(col, '#ffffff', 0.5));
  const sp = Math.max(1, Math.round(len * 0.25));
  ctx.fillStyle = '#ffffff'; ctx.fillRect(X, Y - sp, 1, sp * 2 + 1); ctx.fillRect(X - 1, Y - 1, 3, 3);
}
