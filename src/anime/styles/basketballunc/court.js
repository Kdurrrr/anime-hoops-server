// BASKETBALLUNC's geometry helpers (pure; no randomness, no side effects). Units: feet, radians. (The shape of ACE's court.js,
// kept here so the Style folder stands alone.)
import { where as courtWhere } from '../../../team/court.js';
import { rimOf } from '../../play/shoot.js';

export const unit = (x, y) => { const l = Math.hypot(x, y); return l > 1e-9 ? { x: x / l, y: y / l } : { x: 0, y: 0 }; };
export const D2 = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
export const at = (p) => ({ x: p.pos.x, y: p.pos.y });
export const r2 = (v) => Math.round(v * 100) / 100;
export const angleBetween = (u, v) => {
  const a = Math.hypot(u.x, u.y), b = Math.hypot(v.x, v.y);
  if (a < 1e-9 || b < 1e-9) return 0;
  return Math.acos(Math.max(-1, Math.min(1, (u.x * v.x + u.y * v.y) / (a * b))));
};
// the rim centre of p's attacking basket and the distance to it (feet, on the floor plane)
export function rimOfP(p, E) { const h = E.attackHoop(p); return h ? rimOf(h) : null; }
export function rimDist(p, E, pos = p.pos) { const c = rimOfP(p, E); return c ? Math.hypot(pos.x - c.x, pos.y - c.y) : Infinity; }
export function toRim(p, E) { const c = rimOfP(p, E); return c ? unit(c.x - p.pos.x, c.y - p.pos.y) : { x: Math.cos(p.facing || 0), y: Math.sin(p.facing || 0) }; }
export function whereOf(p, E, pos = p.pos) { const h = E.attackHoop(p); return h ? courtWhere(h, pos.x, pos.y) : null; }
// the nearest standing opponent of p inside the cone around dir within range (null = none)
export function opponentInFront(p, E, dir, { range, cone, skip = null, reserve = null }) {
  let best = null, bd = Infinity;
  for (const q of E.opponentsOf(p)) {
    if (!E.inPlay(q) || q.down || (skip && skip.has(q)) || (reserve && reserve.of?.(q))) continue;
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
// in the painted area of p's attacking end / beyond the arc (court/where)
export function inPaint(p, E, pos = p.pos) { return !!whereOf(p, E, pos)?.paint; }
export function beyondArc(p, E, pos = p.pos) { return !!whereOf(p, E, pos)?.three; }
export const fwdOf = (a) => ({ x: Math.cos(a), y: Math.sin(a) });
export const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
// turn heading h toward want by at most m radians
export function turnToward(h, want, m) { const d = wrap(want - h); return h + Math.max(-m, Math.min(m, d)); }
// a movement debuff on p: a 'slow' status, or a debuff that cuts a movement value (runSpeed, accel, pp.move.*)
const MOVE_KEY = /^(runSpeed|walkSpeed|accel|sprintMul|pp\.move\.)/;
export function slowed(p) {
  for (const s of p?.anime?.statuses || []) {
    if (s.cat === 'slow') return true;
    if (s.cat === 'debuff' && s.caps && Object.entries(s.caps).some(([k, v]) => MOVE_KEY.test(k) && v && v.mul != null && v.mul < 1)) return true;
  }
  return false;
}
