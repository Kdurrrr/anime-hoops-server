// Court guides for your game: what the 1v1 rules want next (game/possession.js), shown on the floor in
// pixels, never as text. Only your own game shows them; a visitor game on the other half doesn't.
//   check   the ball is checked up at the top of the key: the check spot glows (a ring where the ball
//           handler stands; a small mark a step toward the rim where the defender takes the check). The
//           side that has to do something next is bright, the other dim.
//   clear   after a steal or a defensive rebound the ball has to go back out beyond the arc first: the
//           three-point line glows, with chevrons drifting outward, until it's out. Yellow when it's you
//           taking it back, blue when it's them.
//   bounds  the half court's edges show faintly where the ball or the ball handler is near them, and flash
//           red where the ball went out (a whistle 'out of bounds': it's the other side's ball now).
// Drawn in camera space (world pixels) right after the ground, under everyone's shadows and bodies.
import { PPF, COURT } from '../config.js';
import { CAL } from '../shoot/calibration.js';
import { rect } from '../pixel.js';

const YOU = '#ffe14d', THEM = '#8fb6ff', OUT = '#ff5a4a';
const flashes = [];                     // { x, y, t } out-of-bounds calls, for a second and a half

// the three-point line around a hoop as world-foot points (the corner lines and the arc between them)
function threeLine(h, step = 1 / PPF) {            // (a point per pixel)
  const r = CAL.three.r, cy = CAL.three.cornerY, dx = Math.sqrt(Math.max(0, r * r - cy * cy)), base = h.dir > 0 ? COURT.x : COURT.x + COURT.w;
  const pts = [];
  for (const s of [-1, 1]) for (let x = base; (x - (h.x + h.dir * dx)) * h.dir < 0; x += h.dir * step) pts.push({ x, y: h.y + s * cy, n: { x: 0, y: s } });
  const a0 = Math.atan2(cy, dx);
  for (let a = -a0; a <= a0; a += step / r) pts.push({ x: h.x + h.dir * Math.cos(a) * r, y: h.y + Math.sin(a) * r, n: { x: h.dir * Math.cos(a), y: Math.sin(a) } });
  return pts;
}
const cache = new Map();
const lineOf = (h) => { let L = cache.get(h); if (!L) cache.set(h, (L = threeLine(h))); return L; };

// a pixel ring on the floor (world feet), pulsing; `dots` leaves gaps that chase round
function ring(ctx, x, y, r, color, alpha, t, dots = 0, px = 1) {
  const n = Math.max(12, Math.round(r * PPF * 2.4 / px));
  ctx.globalAlpha = Math.min(1, alpha);
  for (let i = 0; i < n; i++) {
    if (dots && (i + Math.floor(t * 10)) % dots === 0) continue;
    const a = (i / n) * Math.PI * 2;
    rect(ctx, (x + Math.cos(a) * r) * PPF - (px >> 1), (y + Math.sin(a) * r) * PPF - (px >> 1), px, px, color);
  }
  ctx.globalAlpha = 1;
}
// a soft dithered disc on the floor (a checkerboard of pixels, so it reads as a glow, not a sticker)
function glowDisc(ctx, x, y, r, color, alpha) {
  const R = Math.round(r * PPF), cx = Math.round(x * PPF), cy = Math.round(y * PPF);
  ctx.globalAlpha = Math.min(1, alpha); ctx.fillStyle = color;
  for (let j = -R; j <= R; j++) for (let i = -R; i <= R; i++) if (((i + j) & 1) === 0 && i * i + j * j <= R * R) ctx.fillRect(cx + i, cy + j, 1, 1);
  ctx.globalAlpha = 1;
}

// a whistle on the event bus: remember where the ball went out
export function noteWhistle(e, ball) {
  if (e.kind !== 'out of bounds' || !ball) return;
  flashes.push({ x: ball.x, y: ball.y, t: 0 });
  if (flashes.length > 4) flashes.shift();
}

export function drawCourtGuides(ctx, match, player, ball, t, dt) {
  for (let i = flashes.length - 1; i >= 0; i--) if ((flashes[i].t += dt) > 1.6) flashes.splice(i, 1);
  if (!match || match.visitorsOnly || !match.poss || !match.opponent) { flashes.length = 0; return; }
  const P = match.poss, h = match.hoop, s = P.state, mine = P.off === player;
  const pulse = 0.78 + 0.22 * Math.sin(t * 5);
  // ---- check it up at the top
  if (s === 'check' || (s === 'dead' && P.off)) {
    const c = match.checkSpot, d = { x: c.x - h.dir * 4, y: c.y };
    const handler = s === 'check' && !P.checkStage;                     // (walking it up: the spot is where to go)
    const k1 = mine ? 1 : 0.5, on = handler ? 1 : 0.75;
    glowDisc(ctx, c.x, c.y, 1.5, mine ? YOU : THEM, 0.3 * k1 * on * pulse);
    ring(ctx, c.x, c.y, 1.6, mine ? YOU : THEM, k1 * on, t, 6, 2);                 // (solid pixels: the core)
    ring(ctx, c.x, c.y, 2.4, mine ? YOU : THEM, 0.5 * k1 * pulse, t);
    // the defender's spot: an X a step toward the rim
    const k2 = mine ? 0.45 : 1;
    ctx.globalAlpha = k2 * on;
    for (let k = -4; k <= 4; k++) { rect(ctx, d.x * PPF + k, d.y * PPF + k, 2, 1, mine ? THEM : YOU); rect(ctx, d.x * PPF + k, d.y * PPF - k, 2, 1, mine ? THEM : YOU); }
    ctx.globalAlpha = 1;
  }
  // ---- take it back beyond the arc
  if (s === 'clear') {
    const col = mine ? YOU : THEM, L = lineOf(h), wave = (t * 1.2) % 1;
    for (const q of L) {
      const px = q.x * PPF, py = q.y * PPF;
      ctx.globalAlpha = mine ? 1 : 0.6; rect(ctx, px, py, mine ? 2 : 1, mine ? 2 : 1, col);
      // the soft band just outside the line, dithered
      ctx.globalAlpha = (mine ? 0.3 : 0.16) * pulse;
      for (let k = 2; k <= 6; k++) if (((Math.round(px) + Math.round(py) + k) & 1) === 0) { ctx.globalAlpha = (mine ? 0.34 : 0.18) * pulse * (1 - (k - 2) / 6); rect(ctx, px + q.n.x * k, py + q.n.y * k, 1, 1, col); }
    }
    // chevrons drifting outward from the line, spaced along it
    ctx.globalAlpha = (mine ? 0.7 : 0.35) * (1 - wave);
    for (let i = 20; i < L.length; i += 48) {
      const q = L[i], o = 1 + wave * 3, cx = q.x + q.n.x * o, cy = q.y + q.n.y * o, tx = -q.n.y, ty = q.n.x;
      for (let k = -2; k <= 2; k++) rect(ctx, cx * PPF + tx * k - q.n.x * Math.abs(k), cy * PPF + ty * k - q.n.y * Math.abs(k), 1, 1, col);
    }
    ctx.globalAlpha = 1;
  }
  // ---- the edges of the half court, near the ball / the ball handler
  const H = match.half, near = [ball, P.holder?.pos].filter(Boolean);
  if (s !== 'check' && s !== 'dead' && s !== 'over') {
    const edges = [
      { a: { x: H.x0, y: H.y0 }, b: { x: H.x1, y: H.y0 } }, { a: { x: H.x0, y: H.y1 }, b: { x: H.x1, y: H.y1 } },
      { a: { x: H.x0, y: H.y0 }, b: { x: H.x0, y: H.y1 } }, { a: { x: H.x1, y: H.y0 }, b: { x: H.x1, y: H.y1 } },
    ];
    for (const E of edges) for (const q of near) {
      const vx = E.b.x - E.a.x, vy = E.b.y - E.a.y, L = Math.hypot(vx, vy), u = Math.max(0, Math.min(1, ((q.x - E.a.x) * vx + (q.y - E.a.y) * vy) / (L * L)));
      const fx = E.a.x + vx * u, fy = E.a.y + vy * u, d = Math.hypot(q.x - fx, q.y - fy);
      if (d > 6) continue;
      // a dashed stretch of the line either side of the nearest point, brighter the closer
      ctx.globalAlpha = 0.5 * (1 - d / 6);
      for (let k = -40; k <= 40; k++) { if ((k & 3) === 3) continue; const x = fx + (vx / L) * k * 0.125, y = fy + (vy / L) * k * 0.125; if ((x - E.a.x) * vx + (y - E.a.y) * vy < 0 || (x - E.b.x) * vx + (y - E.b.y) * vy > 0) continue; rect(ctx, x * PPF, y * PPF, 1, 1, '#ffffff'); }
      ctx.globalAlpha = 1;
    }
  }
  for (const f of flashes) {
    const a = Math.max(0, 1 - f.t / 1.6) * (0.6 + 0.4 * Math.sin(f.t * 18));
    ring(ctx, f.x, f.y, 1.2 + f.t * 1.5, OUT, a * 0.8, t);
    ring(ctx, f.x, f.y, 0.6 + f.t, OUT, a * 0.5, t);
  }
}
