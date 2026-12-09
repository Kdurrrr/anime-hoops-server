// COPYCAT geometry and lookups shared by index.js and ai.js. Pure: no randomness, no side effects.
import { getStyle } from '../../core/style.js';
import { getAbility, entryIds } from '../../core/ability.js';
import { CLASS } from './config.js';
import { pickFront } from '../../core/targeting.js';

export const unit = (x, y) => { const l = Math.hypot(x, y); return l > 1e-9 ? { x: x / l, y: y / l } : { x: 1, y: 0 }; };
export const D2 = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
export const fwdOf = (a) => ({ x: Math.cos(a), y: Math.sin(a) });
export const rot = (v, a) => ({ x: v.x * Math.cos(a) - v.y * Math.sin(a), y: v.x * Math.sin(a) + v.y * Math.cos(a) });
export const angleBetween = (a, b) => { const la = Math.hypot(a.x, a.y), lb = Math.hypot(b.x, b.y); if (la < 1e-9 || lb < 1e-9) return 0; return Math.acos(Math.max(-1, Math.min(1, (a.x * b.x + a.y * b.y) / (la * lb)))); };
export const at = (p) => ({ x: p.pos.x, y: p.pos.y });

const playOfLayer = (L) => { const pl = L?.play || L?.world?.play || null; return pl && !pl.disposed ? pl : null; };

// where p is looking: an explicit stick (intent.dir) first, then the play layer's aim (mouse / set / context), then the
// body's facing. (The page passes the stick as intent.dir every press: a zero stick means "no stick".)
export function aimOf(layer, p, intent = {}) {
  const d = intent?.dir;
  if (d && (d.x || d.y)) return unit(d.x, d.y);
  const pl = playOfLayer(layer);
  const a = pl?.input?.aim?.(p);
  if (a && Number.isFinite(a.ang)) return fwdOf(a.ang);
  return fwdOf(p.bodyFacing ?? p.facing ?? 0);
}

// can observer see q (the shared visibility, directive 08 s.8.3)? A hidden player is never seen, targeted or labelled.
export function seen(layer, observer, q) {
  const V = layer.visibility;
  if (!V?.canSee) return true;
  try { return !!V.canSee(observer, q); } catch { return true; }
}

// the athletes p could aim at: in the game, not p, inside range, seen by p; sorted by how close to the aim line, then
// by distance. -> [{ q, d, ang }]
export function aimed(layer, p, dir, { range = 40, cone = Math.PI, teams = 'both', styled = false } = {}) {
  const E = layer.engine, out = [];
  for (const q of E.participants()) {
    if (q === p || !layer.world.athletes.includes(q)) continue;
    if (teams === 'opp' && E.sameTeam(p, q)) continue;
    if (teams === 'mate' && !E.sameTeam(p, q)) continue;
    if (styled && !layer.styleOf(q)) continue;
    const v = { x: q.pos.x - p.pos.x, y: q.pos.y - p.pos.y }, d = Math.hypot(v.x, v.y);
    if (d > range) continue;
    const ang = d < 0.5 ? 0 : angleBetween(dir, v);
    if (ang > cone) continue;
    if (!seen(layer, p, q)) continue;
    out.push({ q, d, ang });
  }
  // closest to the line of sight first: angular distance weighed against range (a player far off the aim loses to a
  // nearer one only when he is well off the line)
  out.sort((a, b) => (a.ang * 12 + a.d * 0.04) - (b.ang * 12 + b.d * 0.04) || a.d - b.d);
  return out;
}

// the opponent in front of p (BURST, Copy Chain, Flowstep's needFront): nearest inside the cone, standing, seen
// (request 14 F-A: a thin wrapper over core/targeting.js pickFront - a touch radius, prediction, line-of-sight
// priority, cones of at least 0.8 rad, fallen bodies skipped; the same { q, d } shape)
export function frontOpp(layer, p, dir, range, cone) {
  return pickFront(p, layer.engine, { dir, range, cone, status: layer.status, filter: (q) => layer.world.athletes.includes(q) && seen(layer, p, q) });
}

// the opponent in front of p, by any reading of "front" (q14-protect3, n68 - Copy Chain refused with the rival in
// front: the aim was the mouse, pointing somewhere else): the aim (stick / mouse), then the body's facing, then the
// way to the rim he attacks -> { q, d, dir } | null (dir: the aim that found him)
export function frontOppAny(layer, p, intent, range, cone) {
  const h = layer.engine.attackHoop?.(p), c = h ? (h.rimCenter ? h.rimCenter() : h) : null;
  const dirs = [aimOf(layer, p, intent), fwdOf(p.bodyFacing ?? p.facing ?? 0)];
  if (c) dirs.push(unit(c.x - p.pos.x, c.y - p.pos.y));
  for (const dir of dirs) { const f = frontOpp(layer, p, dir, range, cone); if (f) return { ...f, dir }; }
  return null;
}

// Shooter or Slasher (BURST): from metadata, never random. The Style's own declaration (burstClass) first, then the
// evidence-tagged table (config.js CLASS), then the kit: more shot abilities than drives -> shooter.
export function classOf(layer, q) {
  const S = layer.styleOf(q);
  if (S?.burstClass === 'shooter' || S?.burstClass === 'slasher') return { cls: S.burstClass, src: 'style' };
  if (S && CLASS[S.id]) return { cls: CLASS[S.id], src: 'table' };
  let shot = 0, drive = 0;
  const ids = S ? [...Object.values(S.slots || {}), ...Object.values(S.awakening?.slots || {})].flatMap(entryIds) : [];
  for (const id of ids) { const c = getAbility(id)?.ai?.cat; if (c === 'shot') shot++; else if (c === 'move') drive++; }
  return { cls: shot > drive ? 'shooter' : 'slasher', src: S ? 'kit' : 'default' };
}

export const styleName = (S) => (S ? S.name || S.id.toUpperCase() : null);
export { getStyle };
