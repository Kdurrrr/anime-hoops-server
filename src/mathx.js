// Small shared math for the body/ball simulation.
export const G = 32;            // ft/s^2
export const BALL_R = 0.39;     // ft

export const lerp = (a, b, t) => a + (b - a) * t;
export const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
export const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
export const smooth = (t) => { t = clamp(t, 0, 1); return t * t * (3 - 2 * t); };
export const approach = (v, target, rate, dt) => v + (target - v) * Math.min(1, rate * dt);
export const fwd = (a) => ({ x: Math.cos(a), y: Math.sin(a) });
export const rgt = (a) => ({ x: -Math.sin(a), y: Math.cos(a) });
export const len = (x, y) => Math.hypot(x, y);
export const turnToward = (a, target, maxStep) => wrap(a + clamp(wrap(target - a), -maxStep, maxStep));

export function distToSegment(px, py, ax, ay, bx, by) {
  const dx = bx - ax, dy = by - ay, L2 = dx * dx + dy * dy;
  const t = L2 > 1e-6 ? clamp(((px - ax) * dx + (py - ay) * dy) / L2, 0, 1) : 0;
  return Math.hypot(px - ax - dx * t, py - ay - dy * t);
}

// Two-bone IK in 3D. Returns the middle joint (elbow/knee) and the reachable end point.
export function ik(a, b, l1, l2, hint) {
  let dx = b.x - a.x, dy = b.y - a.y, dz = b.z - a.z;
  let d = Math.hypot(dx, dy, dz);
  if (d < 1e-5) { dx = 0; dy = 0; dz = -1; d = 1; }
  const ux = dx / d, uy = dy / d, uz = dz / d;
  const dc = clamp(d, Math.abs(l1 - l2) + 1e-3, (l1 + l2) * 0.999);
  const along = (l1 * l1 - l2 * l2 + dc * dc) / (2 * dc);
  const h = Math.sqrt(Math.max(0, l1 * l1 - along * along));
  let hx = hint.x, hy = hint.y, hz = hint.z;
  const dot = hx * ux + hy * uy + hz * uz;
  hx -= ux * dot; hy -= uy * dot; hz -= uz * dot;
  const hl = Math.hypot(hx, hy, hz) || 1;
  return {
    mid: { x: a.x + ux * along + (hx / hl) * h, y: a.y + uy * along + (hy / hl) * h, z: a.z + uz * along + (hz / hl) * h },
    end: { x: a.x + ux * dc, y: a.y + uy * dc, z: a.z + uz * dc },
  };
}
