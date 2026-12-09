// ECLIPSE geometry (the same helpers as the other Style folders, kept here so the folder stands alone).
// Pure: no randomness, no side effects. Units: feet, radians.
import { pickFront } from '../../core/targeting.js';
export const unit = (x, y) => { const l = Math.hypot(x, y); return l > 1e-9 ? { x: x / l, y: y / l } : { x: 1, y: 0 }; };
export const D2 = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
export const fwdOf = (a) => ({ x: Math.cos(a), y: Math.sin(a) });
export const rot = (v, a) => ({ x: v.x * Math.cos(a) - v.y * Math.sin(a), y: v.x * Math.sin(a) + v.y * Math.cos(a) });
export const angleBetween = (a, b) => { const la = Math.hypot(a.x, a.y), lb = Math.hypot(b.x, b.y); if (la < 1e-9 || lb < 1e-9) return 0; return Math.acos(Math.max(-1, Math.min(1, (a.x * b.x + a.y * b.y) / (la * lb)))); };
export const at = (p) => ({ x: p.pos.x, y: p.pos.y });

const playOfLayer = (L) => { const pl = L?.play || L?.world?.play || null; return pl && !pl.disposed ? pl : null; };

// where p points: an explicit stick (intent.dir) first, then the play layer's aim, then the body's facing
export function aimOf(layer, p, intent = {}) {
  const d = intent?.dir;
  if (d && (d.x || d.y)) return unit(d.x, d.y);
  const a = playOfLayer(layer)?.input?.aim?.(p);
  if (a && Number.isFinite(a.ang)) return fwdOf(a.ang);
  return fwdOf(p.bodyFacing ?? p.facing ?? 0);
}
// the human's stick right now (the same read play/plan.js makes), else null
export function stickOf(layer, p) {
  const inp = layer.gate?.rawInput?.(p) || layer.world?.frameInputs?.get?.(p);
  const d = inp?.dir;
  return d && Math.hypot(d.x, d.y) > 0.1 ? unit(d.x, d.y) : null;
}
// the way p means to go: the stick (intent.dir), else his running direction, else his facing
export function moveDir(layer, p, intent = {}) {
  const d = intent?.dir;
  if (d && (d.x || d.y)) return unit(d.x, d.y);
  const s = stickOf(layer, p);
  if (s) return s;
  if (Math.hypot(p.vel.x, p.vel.y) > 2) return unit(p.vel.x, p.vel.y);
  return fwdOf(p.bodyFacing ?? p.facing ?? 0);
}
// can observer see q (core/visibility.js)? A hidden player is never targeted, labelled or read
export function seen(layer, observer, q) {
  const V = layer.visibility;
  if (!V?.canSee) return true;
  try { return !!V.canSee(observer, q); } catch { return true; }
}
// the opponents p can see, in the game, within range; sorted closest to the aim line first. -> [{ q, d, ang }]
export function aimedOpps(layer, p, dir, { range = 40, weight = 12 } = {}) {
  const E = layer.engine, out = [];
  for (const q of E.opponentsOf(p)) {
    if (!E.inPlay(q) || q === p) continue;
    const v = { x: q.pos.x - p.pos.x, y: q.pos.y - p.pos.y }, d = Math.hypot(v.x, v.y);
    if (d > range) continue;
    if (!seen(layer, p, q)) continue;
    out.push({ q, d, ang: d < 0.5 ? 0 : angleBetween(dir, v) });
  }
  out.sort((a, b) => (a.ang * weight + a.d * 0.04) - (b.ang * weight + b.d * 0.04) || a.d - b.d);
  return out;
}
// the opponent in front of p: nearest inside the cone, standing, seen -> { q, d } | null
// (request 14 F-A: a thin wrapper over core/targeting.js pickFront - a touch radius, prediction, line-of-sight
// priority, cones of at least 0.8 rad, fallen bodies skipped; the same { q, d } shape)
export function frontOpp(layer, p, dir, range, cone) {
  return pickFront(p, layer.engine, { dir, range, cone, status: layer.status, filter: (q) => layer.world.athletes.includes(q) && seen(layer, p, q) });
}
// Tri-Slash's field: is pt inside the triangle (A, B, C), its edges widened by `edge` ft? The test is the polygon's own
// (the signed distance to each edge), never a circle round it.
export function inTri(pt, A, B, C, edge = 0) {
  const s = Math.sign((B.x - A.x) * (C.y - A.y) - (B.y - A.y) * (C.x - A.x)) || 1;
  for (const [P, Q] of [[A, B], [B, C], [C, A]]) {
    const ex = Q.x - P.x, ey = Q.y - P.y, l = Math.hypot(ex, ey) || 1;
    // signed distance of pt from the edge, positive inside
    const d = s * (ex * (pt.y - P.y) - ey * (pt.x - P.x)) / l;
    if (d < -edge) return false;
  }
  return true;
}
export const triArea = (A, B, C) => Math.abs((B.x - A.x) * (C.y - A.y) - (B.y - A.y) * (C.x - A.x)) / 2;
