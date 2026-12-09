// EMPEROR gameplay helpers (headless): court geometry and who an ability may target. Pure functions of the sim state;
// nothing here draws, rolls dice or changes possession.
import { COURT } from '../../../config.js';
import { CAL } from '../../../shoot/calibration.js';
import { FRONT, PICK } from '../../core/targeting.js';

export const MID_X = COURT.x + COURT.w / 2;
export const unit = (x, y) => { const l = Math.hypot(x, y); return l > 1e-9 ? { x: x / l, y: y / l } : { x: 1, y: 0 }; };
export const fwdOf = (a) => ({ x: Math.cos(a), y: Math.sin(a) });
export const rgtOf = (a) => ({ x: -Math.sin(a), y: Math.cos(a) });      // the athlete's right (screen y points down)
export const rot = (v, a) => ({ x: v.x * Math.cos(a) - v.y * Math.sin(a), y: v.x * Math.sin(a) + v.y * Math.cos(a) });
export const angleBetween = (u, v) => Math.acos(Math.max(-1, Math.min(1, (u.x * v.x + u.y * v.y) / ((Math.hypot(u.x, u.y) * Math.hypot(v.x, v.y)) || 1))));
export const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
export const at = (p) => ({ x: p.pos.x, y: p.pos.y });
export const rimOf = (h) => (h?.rimCenter ? h.rimCenter() : h);

// distance (ft) from a point to the 3-point line of `hoop` (CAL.three: the arc and the straight corner lines)
export function threeLineDist(x, y, hoop) {
  const r = CAL.three.r, cy = CAL.three.cornerY, dx = x - hoop.x, dy = y - hoop.y;
  const along = dx * (hoop.dir || Math.sign(MID_X - hoop.x) || 1), xm = Math.sqrt(Math.max(0, r * r - cy * cy));
  if (along <= xm) return Math.abs(Math.abs(dy) - cy);
  return Math.abs(Math.hypot(dx, dy) - r);
}
export const inHalfOf = (x, hoop) => (x < MID_X) === (hoop.x < MID_X);

// p looks at q (his body facing within `cone` of the line to q)
export function looksAt(p, q, cone) {
  const dx = q.pos.x - p.pos.x, dy = q.pos.y - p.pos.y;
  if (Math.hypot(dx, dy) < 0.5) return true;
  return angleBetween(fwdOf(p.bodyFacing ?? p.facing ?? 0), { x: dx, y: dy }) <= cone;
}
// the opponents of p in play, on their feet, inside `R` and the cone around `dir` (default the facing), closest first.
// Request 14 F-A (q14-protect3, n68): the same forgiveness as core/targeting.js pickFront - the cone at least
// FRONT.minCone, a body within PICK.touch counts at any angle, PICK.lead s of his motion counts, fallen bodies skipped
export function opponentsInFront(p, E, status, { R, cone, dir = null, needFacing = null, noBall = false, minCone = FRONT.minCone } = {}) {
  const F = dir ? unit(dir.x, dir.y) : fwdOf(p.bodyFacing ?? p.facing ?? 0), out = [];
  const C = cone != null ? Math.max(cone, minCone) : null;
  for (const q of E.opponentsOf(p)) {
    if (!E.inPlay(q) || q.down || status?.noControl?.(q) || status?.hasFlag?.(q, 'fallen')) continue;
    if (noBall && q.ball) continue;
    const dx = q.pos.x - p.pos.x, dy = q.pos.y - p.pos.y, d = Math.hypot(dx, dy);
    if (d > R || d < 1e-6) continue;
    if (C != null && d > PICK.touch) {
      const fx = dx + (q.vel?.x || 0) * PICK.lead, fy = dy + (q.vel?.y || 0) * PICK.lead;
      if (Math.min(angleBetween(F, { x: dx, y: dy }), angleBetween(F, { x: fx, y: fy })) > C) continue;
    }
    if (needFacing != null && angleBetween(fwdOf(q.facing ?? 0), { x: -dx, y: -dy }) > needFacing) continue;
    out.push({ q, d });
  }
  out.sort((a, b) => a.d - b.d);
  return out;
}
// teammates of p in play, inside R; the one nearest the aim line (stick / facing) inside `cone` first, else the closest
export function pickTeammate(p, E, { R, cone, dir = null, who = null } = {}) {
  const mates = E.teammatesOf(p).filter((q) => E.inPlay(q) && !q.down && Math.hypot(q.pos.x - p.pos.x, q.pos.y - p.pos.y) <= R);
  if (who && mates.includes(who)) return who;
  if (!mates.length) return null;
  const F = dir && (dir.x || dir.y) ? unit(dir.x, dir.y) : fwdOf(p.bodyFacing ?? p.facing ?? 0);
  let best = null, bs = Infinity;
  for (const q of mates) {
    const v = { x: q.pos.x - p.pos.x, y: q.pos.y - p.pos.y }, a = angleBetween(F, v), d = Math.hypot(v.x, v.y);
    const s = (a <= cone ? 0 : 1000) + a * 20 + d * 0.2;
    if (s < bs) { bs = s; best = q; }
  }
  return best;
}
// is p inside the paint in front of `hoop` (the lane: depth from the rim line toward the court, half width)?
export function inPaint(p, hoop, depth, halfW) {
  const dir = hoop.dir || Math.sign(MID_X - hoop.x) || 1, along = (p.pos.x - hoop.x) * dir, lat = Math.abs(p.pos.y - hoop.y);
  return along > -3 && along <= depth && lat <= halfW;
}
