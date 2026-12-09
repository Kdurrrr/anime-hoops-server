// GIANT gameplay helpers (headless): geometry, the rim, the 2-point area and who is eligible. Pure functions of the sim
// state; nothing here draws, rolls dice or changes possession.
import { COURT } from '../../../config.js';
import { CAL } from '../../../shoot/calibration.js';

export const MID_X = COURT.x + COURT.w / 2;
export const unit = (x, y) => { const l = Math.hypot(x, y); return l > 1e-9 ? { x: x / l, y: y / l } : { x: 1, y: 0 }; };
export const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
export const fwdOf = (a) => ({ x: Math.cos(a), y: Math.sin(a) });
export const rgtOf = (a) => ({ x: -Math.sin(a), y: Math.cos(a) });      // the athlete's right (screen y points down)
export const at = (p) => ({ x: p.pos.x, y: p.pos.y });
// the rim centre of a hoop (street Hoop objects have rimCenter(); anything else is its own point)
export const rimOf = (h) => (h?.rimCenter ? h.rimCenter() : h ? { x: h.x, y: h.y, z: 10 } : null);
export const rimDist = (p, h) => { const c = rimOf(h); return c ? Math.hypot(p.pos.x - c.x, p.pos.y - c.y) : Infinity; };

// inside the 2-point area of `hoop`: inside the 3-point line (the arc of r, the straight corner lines at |dy| = cornerY),
// on that hoop's side of half court (shoot/calibration.js CAL.three)
export function inTwoPoint(x, y, hoop) {
  if (!hoop) return false;
  if ((x < MID_X) !== (hoop.x < MID_X)) return false;
  const r = CAL.three.r, cy = CAL.three.cornerY, dx = x - hoop.x, dy = y - hoop.y;
  const dir = hoop.dir || Math.sign(MID_X - hoop.x) || 1, along = dx * dir, xm = Math.sqrt(Math.max(0, r * r - cy * cy));
  if (along <= xm) return Math.abs(dy) < cy;
  return Math.hypot(dx, dy) < r;
}

// is q an opponent GIANT may act on at all: in the game, an opponent, on his feet (unless `down` is allowed)
export function opponentOk(p, q, E, { down = false } = {}) {
  if (!q || q === p || E.sameTeam(p, q) || !E.inPlay(q)) return false;
  if (!down && q.down) return false;
  return true;
}
// the nearest opponent in play matching `ok` (or null) and its distance
export function nearestOpp(p, E, ok = () => true) {
  let best = null, bd = Infinity;
  for (const q of E.opponentsOf(p)) { if (!E.inPlay(q) || !ok(q)) continue; const d = dist(q.pos, p.pos); if (d < bd) { bd = d; best = q; } }
  return best ? { q: best, d: bd } : null;
}
// the distance from point c to the segment a-b, and how far along it (0..1)
export function segDist(a, b, c) {
  const vx = b.x - a.x, vy = b.y - a.y, L2 = vx * vx + vy * vy;
  const k = L2 > 1e-12 ? Math.max(0, Math.min(1, ((c.x - a.x) * vx + (c.y - a.y) * vy) / L2)) : 0;
  return { d: Math.hypot(a.x + vx * k - c.x, a.y + vy * k - c.y), k };
}
// the live stick of p (world.frameInputs: the controller's or the gate's input this frame), or null
export function stickOf(p, world) {
  const d = world?.frameInputs?.get(p)?.dir;
  return d && Math.hypot(d.x, d.y) > 0.2 ? unit(d.x, d.y) : null;
}
