// ACE's geometry helpers (pure; no randomness, no side effects). Units: feet, radians.
import { where as courtWhere } from '../../../team/court.js';
import { rimOf } from '../../play/shoot.js';

export const unit = (x, y) => { const l = Math.hypot(x, y); return l > 1e-9 ? { x: x / l, y: y / l } : { x: 0, y: 0 }; };
export const fwdOf = (a) => ({ x: Math.cos(a), y: Math.sin(a) });
export const D2 = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
export const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
export const angleBetween = (u, v) => {
  const a = Math.hypot(u.x, u.y), b = Math.hypot(v.x, v.y);
  if (a < 1e-9 || b < 1e-9) return 0;
  return Math.acos(Math.max(-1, Math.min(1, (u.x * v.x + u.y * v.y) / (a * b))));
};
// turn heading h toward want by at most m radians
export function turnToward(h, want, m) { const d = wrap(want - h); return h + Math.max(-m, Math.min(m, d)); }
// the direction p means: the stick (intent.dir), else the play layer's aim, else the facing
export function aimOf(p, intent = null, pl = null) {
  const d = intent?.dir;
  if (d && (d.x || d.y)) return unit(d.x, d.y);
  const a = pl?.input?.aim?.(p)?.ang;
  if (a != null) return fwdOf(a);
  return fwdOf(p.facing ?? p.bodyFacing ?? 0);
}
// the rim centre of p's attacking basket and the distance to it (feet, on the floor plane)
export function rimOfP(p, E) { const h = E.attackHoop(p); return h ? rimOf(h) : null; }
export function rimDist(p, E, at = p.pos) { const c = rimOfP(p, E); return c ? Math.hypot(at.x - c.x, at.y - c.y) : Infinity; }
export function whereOf(p, E, at = p.pos) { const h = E.attackHoop(p); return h ? courtWhere(h, at.x, at.y) : null; }
// inside the paint of p's attacking basket (team/court.js where: 16 ft wide, to the free-throw line)
export function inPaint(p, E, at = p.pos) { return !!whereOf(p, E, at)?.paint; }
// in front of the attacked basket (not behind the backboard's plane)
export function inFront(p, E, at = p.pos) { const w = whereOf(p, E, at); return !!w && w.depth > 0.5; }
// the nearest opponent of p inside the cone around dir within range (null = none)
export function opponentInFront(p, E, dir, { range, cone, skip = null }) {
  let best = null, bd = Infinity;
  for (const q of E.opponentsOf(p)) {
    if (!E.inPlay(q) || q.down || (skip && skip.has(q))) continue;
    const dx = q.pos.x - p.pos.x, dy = q.pos.y - p.pos.y, d = Math.hypot(dx, dy);
    if (d > range || d < 0.2) continue;
    if (angleBetween(dir, { x: dx, y: dy }) > cone) continue;
    if (d < bd) { bd = d; best = q; }
  }
  return best ? { q: best, d: bd } : null;
}
// the nearest standing opponent within range (any direction)
export function nearestOpponent(p, E, range = Infinity) {
  let best = null, bd = range;
  for (const q of E.opponentsOf(p)) {
    if (!E.inPlay(q) || q.down) continue;
    const d = D2(p.pos, q.pos);
    if (d <= bd) { bd = d; best = q; }
  }
  return best ? { q: best, d: bd } : null;
}
// a route's length (ft)
export function routeLen(pts) { let L = 0; for (let i = 1; i < pts.length; i++) L += D2(pts[i], pts[i - 1]); return L; }
// "your side of the court" for 100% Drive (community: "Must be on your side of the court"): on a full court the
// defending half; on a half court (the 1v1 match: there is no own half to stand in) the back of the half court -
// at least `depth` ft from the rim (adaptation, docs/anime/ace.md §5)
export function ownSide(p, E, depth) {
  const B = E.bounds?.(), full = !B || (B.x1 - B.x0) > 60;
  if (full) return E.half(p) === 'defend';
  return rimDist(p, E) >= depth;
}
