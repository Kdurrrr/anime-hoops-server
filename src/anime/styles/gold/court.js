// GOLD's geometry helpers (pure: no randomness, no side effects, nothing drawn). Units: feet, radians.
import { where as courtWhere } from '../../../team/court.js';

export const unit = (x, y) => { const l = Math.hypot(x, y); return l > 1e-9 ? { x: x / l, y: y / l } : { x: 0, y: 0 }; };
export const fwdOf = (a) => ({ x: Math.cos(a), y: Math.sin(a) });
export const D2 = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
export const at = (p) => ({ x: p.pos.x, y: p.pos.y });
export const angleBetween = (u, v) => {
  const a = Math.hypot(u.x, u.y), b = Math.hypot(v.x, v.y);
  if (a < 1e-9 || b < 1e-9) return 0;
  return Math.acos(Math.max(-1, Math.min(1, (u.x * v.x + u.y * v.y) / (a * b))));
};
export const rimOf = (h) => (h?.rimCenter ? h.rimCenter() : h);
// ft from p to the rim of the basket he attacks (Infinity without one)
export function hoopDist(p, E) { const h = E.attackHoop(p), c = rimOf(h); return c ? Math.hypot(c.x - p.pos.x, c.y - p.pos.y) : Infinity; }
// the unit direction from p to the rim he attacks (his facing without one)
export function toHoop(p, E) {
  const c = rimOf(E.attackHoop(p));
  if (!c) return fwdOf(p.bodyFacing ?? p.facing ?? 0);
  const u = unit(c.x - p.pos.x, c.y - p.pos.y);
  return u.x || u.y ? u : fwdOf(p.facing ?? 0);
}
// the direction p means: a stick (dir), else the route to his basket
export function routeOf(p, E, dir = null) {
  if (dir && (dir.x || dir.y)) return unit(dir.x, dir.y);
  return toHoop(p, E);
}
export function inPaint(p, E) { const h = E.attackHoop(p); return !!h && courtWhere(h, p.pos.x, p.pos.y).paint; }
export function beyondArc(p, E) { const h = E.attackHoop(p); return !!h && courtWhere(h, p.pos.x, p.pos.y).three; }

// an opponent Gold may affect: in the game, on his feet, under control
const fit = (q, E, status) => !!q && E.inPlay(q) && !q.down && !status?.noControl?.(q);
// the opponents of p inside R, closest first ({ q, d })
export function opponentsNear(p, E, status, R) {
  const out = [];
  for (const q of E.opponentsOf(p)) {
    if (!fit(q, E, status)) continue;
    const d = D2(q.pos, p.pos);
    if (d <= R) out.push({ q, d });
  }
  out.sort((a, b) => a.d - b.d);
  return out;
}
// the opponents of p inside R and the cone around dir, closest first
export function opponentsInFront(p, E, status, dir, { R, cone }) {
  return opponentsNear(p, E, status, R).filter(({ q }) => angleBetween(dir, { x: q.pos.x - p.pos.x, y: q.pos.y - p.pos.y }) <= cone);
}
// a teammate p may pass to: in the game, standing, a teammate
export const mateOk = (p, q, E) => !!q && q !== p && E.inPlay(q) && !q.down && E.sameTeam(p, q);
// the nearest valid teammate inside R (the Elbow Pass's "nearest teammate (auto)")
export function nearestMate(p, E, R) {
  let best = null, bd = Infinity;
  for (const q of E.teammatesOf(p)) {
    if (!mateOk(p, q, E)) continue;
    const d = D2(q.pos, p.pos);
    if (d <= R && d < bd) { bd = d; best = q; }
  }
  return best;
}
// how far p's free ball is (the game's ball, held by nobody) -> { b, d } | null
export function freeBall(p, E, balls) {
  let best = null, bd = Infinity;
  for (const b of balls || []) {
    if (!b || b.heldBy) continue;
    const d = Math.hypot(b.x - p.pos.x, b.y - p.pos.y);
    if (d < bd) { bd = d; best = b; }
  }
  return best ? { b: best, d: bd } : null;
}
// a point along the segment a->b at its closest to c: the distance of c to the route
export function offRoute(a, b, c) {
  const dx = b.x - a.x, dy = b.y - a.y, L2 = dx * dx + dy * dy;
  if (L2 < 1e-9) return D2(a, c);
  const t = Math.max(0, Math.min(1, ((c.x - a.x) * dx + (c.y - a.y) * dy) / L2));
  return Math.hypot(a.x + dx * t - c.x, a.y + dy * t - c.y);
}
