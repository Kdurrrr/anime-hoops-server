// fx/util.js - small shared helpers for the fx toolkit (cosmetic only: Math.random is fine here, never gameplay).
//
//   V(spec, k)        a value that scales with aura intensity: number, or [atLow, atHigh] lerped by k (0..1)
//   R(spec)           a random pick: number, or [lo, hi] uniform
//   anchorAt(a, joint, out)   where an athlete / ball / point / function is this frame (feet + height z)
export const TAU = Math.PI * 2;
export const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
export const lerp = (a, b, k) => a + (b - a) * k;
export const rnd = (a, b) => a + Math.random() * (b - a);
export const R = (s) => (typeof s === 'number' ? s : s ? s[0] + Math.random() * (s[1] - s[0]) : 0);
export const V = (s, k) => (typeof s === 'number' ? s : s ? s[0] + (s[1] - s[0]) * k : 0);
export const approach = (v, target, rate, dt) => target + (v - target) * Math.exp(-rate * dt);
export const angDiff = (a, b) => Math.atan2(Math.sin(a - b), Math.cos(a - b));

// a stable cosmetic hash 0..1 (for shapes that re-jitter on a clock, e.g. a bolt fragment every 25 ms)
export function hash(n) {
  n |= 0; n = (n ^ 61) ^ (n >>> 16); n = Math.imul(n, 9); n ^= n >>> 4; n = Math.imul(n, 0x27d4eb2d); n ^= n >>> 15;
  return (n >>> 0) / 4294967296;
}

// ---------------------------------------------------------------- anchors
// An anchor is an athlete (has .J and .pos), a ball or a point (has .x/.y, optional .z), or fn(out) -> fills out.
// joint (athletes only): 'feet' (on the floor under them, default), 'base' (pos at jump height), 'body' (hips),
// 'chest', 'head', 'hand' (dominant), 'handL', 'handR', 'footL', 'footR', 'ball' (the held ball, else the hand).
export const isAthlete = (a) => !!(a && a.J && a.pos);
export function footOf(a, side) {
  const F = a.feet;
  if (!F) return null;
  for (let i = 0; i < F.length; i++) if (F[i].side === side) return F[i];
  return F[0] || null;
}
export function anchorAt(a, joint, out) {
  if (!a) return false;
  if (typeof a === 'function') return a(out) !== false;
  if (a.J && a.pos) {
    const J = a.J;
    out.vx = a.vel ? a.vel.x : 0; out.vy = a.vel ? a.vel.y : 0; out.vz = a.vz || 0;
    let j = null, dz = 0;
    switch (joint) {
      case 'base': out.x = a.pos.x; out.y = a.pos.y; out.z = Math.max(0, a.z || 0); return true;
      case 'body': j = J.hipC; break;
      case 'chest': j = J.chest; break;
      case 'head': j = J.head; dz = 0.5; break;
      case 'hand': j = J.hand && J.hand[(a.d && a.d.hand) || 1]; break;
      case 'handL': j = J.hand && J.hand[-1]; break;
      case 'handR': j = J.hand && J.hand[1]; break;
      case 'footL': j = footOf(a, -1); break;
      case 'footR': j = footOf(a, 1); break;
      case 'ball': j = a.ball || (J.hand && J.hand[(a.d && a.d.hand) || 1]); break;
      default: out.x = a.pos.x; out.y = a.pos.y; out.z = 0; return true;     // 'feet'
    }
    if (!j) { out.x = a.pos.x; out.y = a.pos.y; out.z = a.z || 0; return true; }
    out.x = j.x; out.y = j.y; out.z = (j.z || 0) + dz; return true;
  }
  if (typeof a.x === 'number') {
    out.x = a.x; out.y = a.y; out.z = a.z || 0; out.vx = a.vx || 0; out.vy = a.vy || 0; out.vz = a.vz || 0;
    return true;
  }
  return false;
}
export const pt = () => ({ x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0 });
