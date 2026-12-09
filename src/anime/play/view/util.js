// play/view/util.js - small read-only helpers for the play view (A8). Nothing here writes to an athlete, the ball or
// the play layer: the view must never create p.play (play.rec does), so it reads p.play directly.
import { P } from '../../parity/index.js';
import { HZ as HZ0, PPF as PPF0 } from '../../../config.js';

export const HZ = HZ0, PPF = PPF0;
export const TAU = Math.PI * 2;
export const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);

// a parity value, or the fallback when the key isn't there yet (agents still building their files)
export function PP(key, p = null, dflt = null) { try { return P(key, p); } catch { return dflt; } }

// world feet -> screen px for a camera {x, y}
export const sx = (x, cam) => Math.round(x * PPF - cam.x);
export const sy = (y, z, cam) => Math.round((y - (z || 0) * HZ) * PPF - cam.y);
// world feet -> world px (the camera-transform layers: draw.ground / draw.air)
export const wx = (x) => Math.round(x * PPF);
export const wy = (y, z = 0) => Math.round((y - z * HZ) * PPF);

// which hand holds p's ball: -1 | 1 (the nearer hand), or the dominant hand
export function ballSide(p) {
  const b = p?.ball, J = p?.J;
  if (b && J?.hand?.[-1] && J.hand[1]) {
    const d = (s) => (J.hand[s].x - b.x) ** 2 + (J.hand[s].y - b.y) ** 2 + (J.hand[s].z - b.z) ** 2;
    return d(-1) < d(1) ? -1 : 1;
  }
  return p?.d?.hand === -1 ? -1 : 1;
}
// p's running play action (read only), or null
export function runOf(p, id) { const rs = p?.play?.runs; if (!rs) return null; for (const r of rs) if (r.id === id && !r.done) return r; return null; }
export const phaseOf = (run) => run?.phases?.[run.i]?.[0] ?? null;

// the top of the head (feet), for markers over a body
export function headTop(p) { const h = p?.J?.head; return h ? (h.z || 0) + 0.9 : (p?.z || 0) + 7; }
export function headXY(p) { const h = p?.J?.head; return h ? h : p.pos; }

// the angle a direction-ish value points: radians | {x, y} | null
export function angOf(d, dflt = 0) {
  if (typeof d === 'number' && Number.isFinite(d)) return d;
  if (d && (d.x || d.y)) return Math.atan2(d.y, d.x);
  return dflt;
}
// fall direction relative to the victim's facing -> 'back' | 'side' | 'front' (the ankle break's variants)
export function fallVariant(p, ang) {
  const a = Math.atan2(Math.sin(ang - (p.facing ?? 0)), Math.cos(ang - (p.facing ?? 0))), A = Math.abs(a);
  return A > 2.2 ? 'back' : A > 0.9 ? (a > 0 ? 'right' : 'left') : 'front';
}

// is a world point inside the camera view (with a margin in feet)? cam may be missing (headless): always true
export function onScreen(view, x, y, margin = 6) {
  const cam = view?.cam, W = view?.W, H = view?.H;
  if (!cam || !W || !H) return true;
  const X = x * PPF - cam.x, Y = y * PPF - cam.y, m = margin * PPF;
  return X > -m && X < W + m && Y > -m && Y < H + m;
}
