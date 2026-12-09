// STAR's geometry helpers (pure; no randomness, no side effects). Units: feet, radians.
import { where as courtWhere, THREE_R } from '../../../team/court.js';

export const unit = (x, y) => { const l = Math.hypot(x, y); return l > 1e-9 ? { x: x / l, y: y / l } : { x: 0, y: 0 }; };
export const D2 = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
export const fwdOf = (a) => ({ x: Math.cos(a), y: Math.sin(a) });
export const angleBetween = (u, v) => {
  const a = Math.hypot(u.x, u.y), b = Math.hypot(v.x, v.y);
  if (a < 1e-9 || b < 1e-9) return 0;
  return Math.acos(Math.max(-1, Math.min(1, (u.x * v.x + u.y * v.y) / (a * b))));
};
export { THREE_R };
// where p stands relative to the basket he attacks: { h, D, depth, three, front (attacking half), paint } | null
export function spot(p, E, at = null) {
  const h = E.attackHoop(p);
  if (!h) return null;
  const x = at ? at.x : p.pos.x, y = at ? at.y : p.pos.y;
  return { h, ...courtWhere(h, x, y) };
}
// the two-point area of p's attacking basket: inside the arc, on the attacking half
export function inTwo(p, E, at = null) { const s = spot(p, E, at); return !!s && s.front && !s.three; }
// the three-point area: beyond the arc (or in a corner), on the attacking half
export function inThree(p, E, at = null) { const s = spot(p, E, at); return !!s && s.front && s.three; }
export const toHoop = (p, h) => unit(h.x - p.pos.x, h.y - p.pos.y);
// the nearest standing opponent within range inside the cone around dir
export function defenderInFront(p, E, dir, { range, cone }) {
  let best = null, bd = Infinity;
  for (const q of E.opponentsOf(p)) {
    if (!E.inPlay(q) || q.down) continue;
    const dx = q.pos.x - p.pos.x, dy = q.pos.y - p.pos.y, d = Math.hypot(dx, dy);
    if (d > range || d < 0.3) continue;
    if (angleBetween(dir, { x: dx, y: dy }) > cone) continue;
    if (d < bd) { bd = d; best = q; }
  }
  return best ? { q: best, d: bd } : null;
}
// the direction p means: the stick (intent.dir), else the play layer's aim, else the facing
export function aimOf(p, intent = null, pl = null) {
  const d = intent?.dir;
  if (d && (d.x || d.y)) return unit(d.x, d.y);
  const a = pl?.input?.aim?.(p)?.ang;
  if (a != null) return fwdOf(a);
  return fwdOf(p.facing ?? p.bodyFacing ?? 0);
}
