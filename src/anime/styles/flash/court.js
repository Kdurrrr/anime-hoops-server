// FLASH gameplay helpers (headless): court geometry, the dribble engine's arrow press, and who a Quickstep fools.
// Pure functions of the sim state; nothing here draws, rolls dice or changes possession.
import { COURT } from '../../../config.js';
import { CAL } from '../../../shoot/calibration.js';
import { ARROWS } from '../../../dribble/gestures.js';
import { FRONT, PICK } from '../../core/targeting.js';

export const MID_X = COURT.x + COURT.w / 2;
export const unit = (x, y) => { const l = Math.hypot(x, y); return l > 1e-9 ? { x: x / l, y: y / l } : { x: 1, y: 0 }; };
export const fwdOf = (a) => ({ x: Math.cos(a), y: Math.sin(a) });
export const rgtOf = (a) => ({ x: -Math.sin(a), y: Math.cos(a) });      // the athlete's right (screen y points down)
export const rot = (v, a) => ({ x: v.x * Math.cos(a) - v.y * Math.sin(a), y: v.x * Math.sin(a) + v.y * Math.cos(a) });
export const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
export const angleBetween = (u, v) => Math.acos(Math.max(-1, Math.min(1, (u.x * v.x + u.y * v.y) / ((Math.hypot(u.x, u.y) * Math.hypot(v.x, v.y)) || 1))));

// distance (ft) from a point to the 3-point line of `hoop` (shoot/calibration.js CAL.three: the arc r, the straight
// corner lines at |dy| = cornerY). Hoops face the court along x (hoop.dir +1 / -1).
export function threeLineDist(x, y, hoop) {
  const r = CAL.three.r, cy = CAL.three.cornerY, dx = x - hoop.x, dy = y - hoop.y;
  const along = dx * (hoop.dir || Math.sign(MID_X - hoop.x) || 1), xm = Math.sqrt(Math.max(0, r * r - cy * cy));
  if (along <= xm) return Math.abs(Math.abs(dy) - cy);
  return Math.abs(Math.hypot(dx, dy) - r);
}
// is (x, y) in the half of the court that holds `hoop`?
export const inHalfOf = (x, hoop) => (x < MID_X) === (hoop.x < MID_X);

// ---------------------------------------------------------------- the dribble engine's arrows
// "the ball goes where you point" (dribble/gestures.js): a press is a world (screen) direction, resolved into a move at
// the next hand contact against the body and the ball hand. Keys are the four arrows; two pressed together (inside the
// chord window) make a diagonal, so a press has 8 directions. Returns the gesture entry the brain will consume (its
// `entry` identity tells us later which move the engine made of it), or null if this body has no dribble brain.
const CODES = [['ArrowRight'], ['ArrowRight', 'ArrowDown'], ['ArrowDown'], ['ArrowLeft', 'ArrowDown'], ['ArrowLeft'], ['ArrowLeft', 'ArrowUp'], ['ArrowUp'], ['ArrowRight', 'ArrowUp']];
export function arrowCodes(dir) {
  const a = Math.atan2(dir.y, dir.x), i = ((Math.round(a / (Math.PI / 4)) % 8) + 8) % 8;
  return CODES[i];
}
// through the adapter (engine.dribbleArrow): a diagonal is its two codes pressed in the same instant
export function pressArrow(E, p, dir) {
  let entry = null;
  for (const c of arrowCodes(dir)) if (ARROWS[c]) entry = E.dribbleArrow(p, c) ?? entry;
  // (the gesture's press() returns nothing, so the adapter's result can be null: the entry is the gesture's last)
  return entry || p?.db?.gest?.last || null;
}

// ---------------------------------------------------------------- who a Quickstep fools
// Eligible: an opponent in play, on his feet, without the ball, inside `R` of the handler, in front of him (cone around
// the handler's facing), facing the handler (only someone guarding him bites), and not already onto the new side
// (`read` ft: he read it). Closest first, at most `max`.
// (request 14 F-A, q14-protect3 n68: "in front" with core/targeting.js pickFront's forgiveness - the cone at least
// FRONT.minCone, a body within PICK.touch at any angle, PICK.lead s of his motion; fallen bodies skipped)
export function eligibleDefenders(p, E, status, { R, cone, facing, read, max, side = null }) {
  const F = fwdOf(p.bodyFacing), out = [], C = Math.max(cone, FRONT.minCone);
  for (const q of E.opponentsOf(p)) {
    if (!E.inPlay(q) || q.down || !q.grounded || q.ball || status.noControl(q) || status.hasFlag?.(q, 'fallen')) continue;
    const dx = q.pos.x - p.pos.x, dy = q.pos.y - p.pos.y, d = Math.hypot(dx, dy);
    if (d > R || d < 1e-6) continue;
    if (d > PICK.touch && Math.min(angleBetween(F, { x: dx, y: dy }), angleBetween(F, { x: dx + (q.vel?.x || 0) * PICK.lead, y: dy + (q.vel?.y || 0) * PICK.lead })) > C) continue;
    if (angleBetween(fwdOf(q.facing), { x: -dx, y: -dy }) > facing) continue;
    let lat = 0;
    if (side) { lat = dx * side.x + dy * side.y; if (lat > read) continue; }
    out.push({ q, d, lat });
  }
  out.sort((a, b) => a.d - b.d);
  return out.slice(0, max);
}

// the nearest opponent in play (or null) and its distance
export function nearestOpp(p, E) {
  let best = null, bd = Infinity;
  for (const q of E.opponentsOf(p)) { if (!E.inPlay(q)) continue; const d = Math.hypot(q.pos.x - p.pos.x, q.pos.y - p.pos.y); if (d < bd) { bd = d; best = q; } }
  return best ? { q: best, d: bd } : null;
}
