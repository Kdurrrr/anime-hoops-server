// GOAT through the play layer (docs/anime/goat.md). The slot helpers every Style folder keeps for itself (the same as
// STAR's / PHANTOM's bridge, so the folder stands alone), plus the assisted universal shot.
import { ABILITY_PREFIX } from '../../play/contracts.js';
import { ppMods } from '../../parity/index.js';

export const playOf = (L) => { const pl = L?.play || L?.world?.play || null; return pl && !pl.disposed ? pl : null; };
export const slotId = (abId) => ABILITY_PREFIX + abId;
const declare = (list) => (list || []).map(([cat, kind, phase]) => ({ cat, kind, phase }));

// can this ability take the action slot now? null = yes, else the reason (nothing is spent)
export function slotBusy(ctx) {
  const pl = playOf(ctx.layer);
  if (!pl) return null;
  const c = pl.actions.can(ctx.p, slotId(ctx.ab.id));
  return c.ok ? null : c.reason || 'busy';
}
// take the slot for these phases with these protection windows; given back by release() or when the ability ends
export function occupy(ctx, phases, { protect = [], move = 'free' } = {}) {
  const pl = playOf(ctx.layer);
  if (!pl) return null;
  const r = pl.actions.occupy(ctx.p, ctx.ab.id, { phases, protect: declare(protect), move });
  if (r.ok) { ctx.data.slot = true; ctx.onEnd(() => release(ctx, 'ability end')); } else ctx.data.slotWhy = r.reason || 'busy';
  return r;
}
export function release(ctx, why = 'done') {
  if (!ctx.data.slot) return;
  ctx.data.slot = false;
  playOf(ctx.layer)?.actions.release(ctx.p, ctx.ab.id, why);
}
// p's universal jump shot at the rim with a share of every miss chance forgiven for this one shot (a short status of
// pp caps; the range stretched to his spot so a deep release is not a range miss). dir: the stick at the press (a
// direction away from the rim = the shoot module's BACK fade). -> the shoot.begin result
export const SURE = 'goat.sure';
export function assistedShot(ctx, p, { hoop, assist = 1, dur = 1.6, dir = null, source, maxMul = 3, caps = null }) {
  const pl = playOf(ctx.layer);
  const c = hoop.rimCenter ? hoop.rimCenter() : hoop;
  const D = Math.hypot(c.x - p.pos.x, c.y - p.pos.y), three = pl.P('shoot.range.three'), mul = Math.min(maxMul, Math.max(1, (D + 2) / three));
  ctx.layer.status.apply(p, { id: SURE, name: null, cat: 'buff', family: SURE, show: false, dur, source: source || ctx.ab.id, by: ctx.p,
    caps: { 'pp.shoot.range.three': { mul }, 'pp.shoot.range.max': { mul }, 'pp.shoot.aimAssist': { add: assist }, ...(caps || {}) } });
  pl.rec(p).mods = ppMods(p);                        // (now: the shot reads them at its release)
  const r = pl.shoot.begin(p, { aim: { x: c.x, y: c.y }, hold: true, dir: dir || { x: 0, y: 0 } });
  if (!r.ok && !r.buffered) ctx.layer.status.remove(p, SURE, 'refused');
  return r;
}
