// PHANTOM's geometry helpers (pure; no randomness, no side effects). Units: feet, radians.
import { where as courtWhere, MID_X } from '../../../team/court.js';

export const unit = (x, y) => { const l = Math.hypot(x, y); return l > 1e-9 ? { x: x / l, y: y / l } : { x: 0, y: 0 }; };
export const fwdOf = (a) => ({ x: Math.cos(a), y: Math.sin(a) });
export const rgtOf = (a) => ({ x: -Math.sin(a), y: Math.cos(a) });
export const D2 = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
export const angleBetween = (u, v) => {
  const a = Math.hypot(u.x, u.y), b = Math.hypot(v.x, v.y);
  if (a < 1e-9 || b < 1e-9) return 0;
  return Math.acos(Math.max(-1, Math.min(1, (u.x * v.x + u.y * v.y) / (a * b))));
};
// the direction p means: the stick (intent.dir), else the play layer's aim, else the facing
export function aimOf(p, intent = null, pl = null) {
  const d = intent?.dir;
  if (d && (d.x || d.y)) return unit(d.x, d.y);
  const a = pl?.input?.aim?.(p)?.ang;
  if (a != null) return fwdOf(a);
  return fwdOf(p.facing ?? p.bodyFacing ?? 0);
}
// inside the paint of p's attacking basket (team/court.js where: 16 ft wide, to the free-throw line)
export function inPaint(p, E) {
  const h = E.attackHoop(p);
  return !!h && courtWhere(h, p.pos.x, p.pos.y).paint;
}
// beyond the 3-point arc of hoop h (or around midcourt)
export function beyondArc(h, x, y) { return !!h && (courtWhere(h, x, y).three || Math.abs(x - MID_X) < 6); }
export function insideArc(h, x, y) { return !!h && !courtWhere(h, x, y).three; }
// the defender in front of p for Phantom Drive: the nearest opponent within range inside the cone around dir
export function defenderInFront(p, E, status, dir, { range, cone }) {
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
