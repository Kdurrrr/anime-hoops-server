// The Jeep (request 11 §21; observed OrI09ASLm8Y: a boxy white SUV with gold rims and gold lightning) - a pixel
// drawer only: no body, no collider, no ball. Used by God's 3 (a form prop of his, fx.v4.registerProp) and by the
// REAL BASKETBALL live cinematic (live.js). Projected boxes in the game's own top-down camera (x, y on the floor, z up
// x HZ), whole-pixel scanline fills with ink outlines so it reads at game scale - the shape of BASKETBALL UNC's car
// (styles/basketballunc/fx.js), a different vehicle.
//   drawJeep(c, x, y, pr, k)   x, y = the floor pixel under its centre; pr.rot = heading (rad), pr.w = length (ft),
//                              pr.h = roof (ft), pr.col / pr.col2 = body / trim; k = { PPF, HZ, e (s since it was
//                              placed), life (s it lasts), arrive (s to drive in) } - e / life come from the form when
//                              drawn as a prop (k.form.left)
import { PALETTE as C } from './config.js';

const sat = (v) => Math.max(0, Math.min(1, v));
const easeOut = (u) => 1 - (1 - u) * (1 - u) * (1 - u);
// a filled polygon, scanline by scanline on whole pixels (crisp edges: no anti-aliasing)
export function poly(c, P, col) {
  let y0 = Infinity, y1 = -Infinity;
  for (const [, y] of P) { y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
  c.fillStyle = col;
  for (let y = Math.floor(y0); y <= Math.ceil(y1); y++) {
    const yc = y + 0.5, xs = [];
    for (let i = 0; i < P.length; i++) {
      const [ax, ay] = P[i], [bx, by] = P[(i + 1) % P.length];
      if ((ay <= yc && by > yc) || (by <= yc && ay > yc)) xs.push(ax + (yc - ay) / (by - ay) * (bx - ax));
    }
    xs.sort((a, b) => a - b);
    for (let k = 0; k + 1 < xs.length; k += 2) { const a = Math.round(xs[k]), b = Math.round(xs[k + 1]); if (b > a) c.fillRect(a, y, b - a, 1); }
  }
}
export function pline(c, x0, y0, x1, y1, col) {
  c.fillStyle = col;
  x0 = Math.round(x0); y0 = Math.round(y0); x1 = Math.round(x1); y1 = Math.round(y1);
  const dx = Math.abs(x1 - x0), dy = -Math.abs(y1 - y0), sx = x0 < x1 ? 1 : -1, sy = y0 < y1 ? 1 : -1;
  let e = dx + dy, n = 0;
  for (;;) { c.fillRect(x0, y0, 1, 1); if ((x0 === x1 && y0 === y1) || ++n > 400) break; const e2 = 2 * e; if (e2 >= dy) { e += dy; x0 += sx; } if (e2 <= dx) { e += dx; y0 += sy; } }
}
const outline = (c, pts, col) => { for (let i = 0; i < pts.length; i++) { const A = pts[i], B = pts[(i + 1) % pts.length]; pline(c, A[0], A[1], B[0], B[1], col); } };

// where it is at e: driving in along its heading (eased), a settle bob on arrival, driving off at the end
export function jeepMotion(e, { arrive = 0.35, life = Infinity, run = 14, leave = 0.35 } = {}) {
  const u = sat(e / Math.max(1e-6, arrive));
  let along = -(1 - easeOut(u)) * run, lift = 0, alpha = 1;
  if (u >= 1) { const s = e - arrive; lift = Math.max(0, Math.sin(s * 22) * 0.25 * Math.exp(-s * 7)); }
  const out = life - e;
  if (out < leave) { const v = sat(1 - out / leave); along += v * v * run * 0.8; alpha = 1 - v; }
  return { along, lift, alpha, arrived: u >= 1 };
}

export function drawJeep(c, x, y, pr, k) {
  const PPF = k.PPF, HZ = k.HZ, a = pr.rot ?? 0, L = (pr.w ?? 9) / 2, W = 2.0, roof = pr.h ?? 5.2;
  const life = k.life ?? pr.dur ?? Infinity, e = k.e ?? (k.form && pr.dur != null ? pr.dur - k.form.left : 10);
  const M = jeepMotion(e, { arrive: k.arrive ?? pr.arrive ?? 0.35, life, run: pr.run ?? 14 });
  if (M.alpha <= 0.02) return;
  const F = { x: Math.cos(a), y: Math.sin(a) }, S = { x: -F.y, y: F.x };
  const ox = F.x * M.along, oy = F.y * M.along, lift = M.lift;
  const P = (fx, sx, z) => [x + (ox + F.x * fx + S.x * sx) * PPF, y + (oy + F.y * fx + S.y * sx - (z + (z > 0.5 ? lift : 0)) * HZ) * PPF];
  const body = pr.col || C.jeep, side = C.jeepSh, trim = pr.col2 || C.main, ink = C.ink, steel = C.steel;
  const A0 = c.globalAlpha;
  c.globalAlpha = A0 * M.alpha;
  // the shadow (dithered) under it
  poly(c, [P(-L - 0.3, -W - 0.4, 0), P(L + 0.3, -W - 0.4, 0), P(L + 0.3, W + 0.4, 0), P(-L - 0.3, W + 0.4, 0)], 'rgba(12,10,8,0.38)');
  const near = S.y >= 0 ? 1 : -1;
  const wheel = (fx, sd) => {
    const w = [], r = []; for (let i = 0; i < 16; i++) { const t = (i / 16) * Math.PI * 2; w.push(P(fx + Math.cos(t) * 0.95, sd * (W + 0.05), 0.95 + Math.sin(t) * 0.95)); r.push(P(fx + Math.cos(t) * 0.55, sd * (W + 0.12), 0.95 + Math.sin(t) * 0.55)); }
    poly(c, w, ink); poly(c, r, trim); outline(c, r, C.deep);
    const hb = P(fx, sd * (W + 0.15), 0.95); c.fillStyle = C.hot; c.fillRect(Math.round(hb[0]), Math.round(hb[1]), 1, 1);
  };
  // the spare on the tailgate (a disc in the side plane: tyre, gold rim)
  const spare = () => {
    const w = [], r = []; for (let i = 0; i < 16; i++) { const t = (i / 16) * Math.PI * 2; w.push(P(-L - 0.25, Math.cos(t) * 0.85, 2.3 + Math.sin(t) * 0.85)); r.push(P(-L - 0.3, Math.cos(t) * 0.5, 2.3 + Math.sin(t) * 0.5)); }
    poly(c, w, ink); poly(c, r, trim);
  };
  // a projected box from fx x0..x1, sx s0..s1, z z0..z1: the faces sorted far to near, ink outlines, the top last
  const box = (x0, x1, s0, s1, z0, z1, top, sideCol, end, edge = ink) => {
    const faces = [
      { pts: [P(x0, s0, z0), P(x1, s0, z0), P(x1, s0, z1), P(x0, s0, z1)], col: sideCol, d: P((x0 + x1) / 2, s0, 0)[1] },
      { pts: [P(x0, s1, z0), P(x1, s1, z0), P(x1, s1, z1), P(x0, s1, z1)], col: sideCol, d: P((x0 + x1) / 2, s1, 0)[1] },
      { pts: [P(x0, s0, z0), P(x0, s1, z0), P(x0, s1, z1), P(x0, s0, z1)], col: end, d: P(x0, (s0 + s1) / 2, 0)[1] },
      { pts: [P(x1, s0, z0), P(x1, s1, z0), P(x1, s1, z1), P(x1, s0, z1)], col: end, d: P(x1, (s0 + s1) / 2, 0)[1] },
    ].sort((A, B) => A.d - B.d);
    for (const f of faces) { poly(c, f.pts, f.col); outline(c, f.pts, edge); }
    const T = [P(x0, s0, z1), P(x1, s0, z1), P(x1, s1, z1), P(x0, s1, z1)];
    poly(c, T, top); outline(c, T, edge);
  };
  const quad = (x0, x1, s0, s1, z, col) => poly(c, [P(x0, s0, z), P(x1, s0, z), P(x1, s1, z), P(x0, s1, z)], col);
  const seg = (A, B, col) => { const a2 = P(...A), b2 = P(...B); pline(c, a2[0], a2[1], b2[0], b2[1], col); };
  const rearNear = P(-L, 0, 0)[1] > P(L, 0, 0)[1];
  const wx = L - 1.45, shoulder = 2.7;
  wheel(-wx, -near); wheel(wx, -near);
  if (!rearNear) spare();
  // the bumpers (charcoal, proud of the body at both ends)
  box(L - 0.1, L + 0.3, -W - 0.05, W + 0.05, 0.65, 1.3, steel, steel, ink);
  box(-L - 0.3, -L + 0.1, -W - 0.05, W + 0.05, 0.65, 1.3, steel, steel, ink);
  // the fender flares over the wheels (charcoal; the far pair under the body, the near pair over it)
  const flares = (sd) => { for (const fx of [-wx, wx]) box(fx - 1.15, fx + 1.15, sd > 0 ? W - 0.05 : -W - 0.2, sd > 0 ? W + 0.2 : -W + 0.05, 1.25, 2.05, steel, steel, steel, ink); };
  flares(-near);
  // the lower body: white to the shoulder line, the hood ahead of the cabin
  box(-L, L, -W, W, 0.85, shoulder, body, side, side);
  flares(near);
  // the grille and the lamps (the front face), the hood's crease
  const fr = (sx, z) => P(L + 0.02, sx, z);
  poly(c, [fr(-W + 0.55, 1.45), fr(W - 0.55, 1.45), fr(W - 0.55, 2.5), fr(-W + 0.55, 2.5)], steel);
  for (let i = -2; i <= 2; i++) { const g0 = fr(i * 0.28, 1.6), g1 = fr(i * 0.28, 2.35); pline(c, g0[0], g0[1], g1[0], g1[1], body); }
  for (const sd of [-1, 1]) { const h = fr(sd * (W - 0.3), 2.1); c.fillStyle = C.hot; c.fillRect(Math.round(h[0]) - 1, Math.round(h[1]) - 1, 2, 2); c.fillStyle = trim; c.fillRect(Math.round(h[0]), Math.round(h[1]), 1, 1); }
  // the cabin: upright and square (the boxy SUV), set in from the body so its shoulder shows all round, glass sides
  const cx0 = -L + 0.35, cx1 = L - 2.7, cw = W - 0.3;
  seg([cx1 + 0.4, 0, shoulder], [L - 0.25, 0, shoulder], side);
  for (const sd of [-1, 1]) seg([cx1 + 0.3, sd * (cw - 0.2), shoulder], [L - 0.3, sd * (W - 0.4), shoulder], side);
  box(cx0, cx1, -cw, cw, shoulder, roof, body, C.glass, C.glass);
  for (const sd of [-1, 1]) for (const fx of [cx0 + 0.05, (cx0 + cx1) / 2 - 0.2, cx1 - 0.05]) seg([fx, sd * cw, shoulder], [fx, sd * cw, roof], body);
  // on the roof: the windshield band at the front, the rear window at the back, two rails, a gold pinstripe
  quad(cx1 - 0.75, cx1 - 0.1, -cw + 0.12, cw - 0.12, roof, C.glass);
  quad(cx0 + 0.1, cx0 + 0.45, -cw + 0.12, cw - 0.12, roof, C.glass);
  for (const sd of [-1, 1]) { seg([cx0 + 0.7, sd * (cw - 0.4), roof + 0.05], [cx1 - 1.0, sd * (cw - 0.4), roof + 0.05], side); }
  seg([cx0 + 0.7, 0, roof + 0.02], [cx1 - 1.0, 0, roof + 0.02], trim);
  // the gold lightning decal along the near side (a zigzag, crisp pixels)
  const zz = [[-L + 0.6, 2.35], [-L + 2.0, 1.6], [-L + 2.6, 2.15], [-L + 4.4, 1.4], [-L + 5.0, 1.95], [L - 0.8, 1.35]];
  for (let i = 0; i + 1 < zz.length; i++) { const A = P(zz[i][0], near * (W + 0.02), zz[i][1]), B = P(zz[i + 1][0], near * (W + 0.02), zz[i + 1][1]); pline(c, A[0], A[1], B[0], B[1], trim); pline(c, A[0], A[1] + 1, B[0], B[1] + 1, C.amber); }
  if (rearNear) spare();
  wheel(-wx, near); wheel(wx, near);
  // the dust it throws up arriving (a few pixels behind the near wheels, seeded by position, gone in 0.5 s)
  const dk = M.arrived ? sat(1 - (e - (k.arrive ?? pr.arrive ?? 0.35)) / 0.5) : 0.6;
  if (dk > 0) {
    c.fillStyle = '#C8B89A';
    for (let i = 0; i < 9; i++) {
      const s = Math.sin(i * 12.9898 + 4.1) * 43758.5453, f = s - Math.floor(s), d = P(-wx - 1.2 - f * 2.2, (near) * (W + 0.3 - f * 1.4), 0.2 + f * 1.4 * dk);
      c.globalAlpha = A0 * M.alpha * dk * 0.8; c.fillRect(Math.round(d[0]), Math.round(d[1]), 2, 1);
    }
    c.globalAlpha = A0 * M.alpha;
  }
  c.globalAlpha = A0;
}
