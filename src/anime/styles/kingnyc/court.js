// KING OF NYC geometry helpers (pure; no randomness, no side effects). Units: feet, radians.
import { where as courtWhere, THREE_R } from '../../../team/court.js';

export const unit = (x, y) => { const l = Math.hypot(x, y); return l > 1e-9 ? { x: x / l, y: y / l } : { x: 0, y: 0 }; };
export const D2 = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
export const fwdOf = (a) => ({ x: Math.cos(a), y: Math.sin(a) });
export const angDiff = (a, b) => { let d = (a - b) % (2 * Math.PI); if (d > Math.PI) d -= 2 * Math.PI; if (d < -Math.PI) d += 2 * Math.PI; return d; };
export { THREE_R };
export const rimOf = (h) => (h?.rimCenter ? h.rimCenter() : { x: h.x, y: h.y, z: 10 });
// where p (or a point) stands relative to the basket p attacks: { h, D, depth, side, three, front, paint } | null
export function spot(p, E, at = null) {
  const h = E.attackHoop(p);
  if (!h) return null;
  const x = at ? at.x : p.pos.x, y = at ? at.y : p.pos.y;
  return { h, ...courtWhere(h, x, y) };
}
export const rimDist = (p, E) => { const h = E.attackHoop(p); return h ? Math.hypot(p.pos.x - h.x, p.pos.y - h.y) : Infinity; };
// q stands on p's side of the court: the half of the basket p defends (= the half q attacks)
export function onSideOf(p, q, E) { const h = E.attackHoop(q); return !!h && courtWhere(h, q.pos.x, q.pos.y).front && !E.sameTeam(p, q); }
// the nearest standing opponent within range inside the cone around dir (ang)
export function opponentInFront(p, E, ang, { range, cone }) {
  let best = null, bd = Infinity;
  for (const q of E.opponentsOf(p)) {
    if (!E.inPlay(q) || q.down) continue;
    const dx = q.pos.x - p.pos.x, dy = q.pos.y - p.pos.y, d = Math.hypot(dx, dy);
    if (d > range || d < 0.2) continue;
    if (Math.abs(angDiff(Math.atan2(dy, dx), ang)) > cone) continue;
    if (d < bd) { bd = d; best = q; }
  }
  return best ? { q: best, d: bd } : null;
}
