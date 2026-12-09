// PHANTOM through the play layer (directive 07; docs/anime/phantom.md §7). Used only when the play layer is on
// (makeSim({ play: true }), anime.html?play=1); with it off, index.js takes the Styles-layer path (engine recipes).
// The same helpers as FLASH's bridge (styles/flash/play.js), kept here so the Style folder stands alone.
import { ABILITY_PREFIX } from '../../play/contracts.js';

// the play layer this Styles layer runs with (null = the old path)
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
