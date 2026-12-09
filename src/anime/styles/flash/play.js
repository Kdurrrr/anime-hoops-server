// FLASH through the play layer (directive 07 §21.5, §22; docs/anime/flash.md §8). Used only when the play layer is on
// (makeSim({ play: true }), anime.html?play=1); with it off, index.js keeps the old path and nothing here runs.
//
// Each ability takes the play action slot ('ability:<id>', play.actions.occupy) for the part of its run that owns the
// body, with its own protection windows (config.js *.play.protect), and gives it back the moment the body is free
// again: so the matrix decides what can follow (a dribble during a Dash runs alongside, 'ability.*.dribble' = C; a dunk
// or a shot waits for the slot to be given back).
import { ABILITY_PREFIX } from '../../play/contracts.js';

// the play layer this Styles layer runs with (null = the old path). The lead attaches it as layer.play.
export const playOf = (L) => { const pl = L?.play || L?.world?.play || null; return pl && !pl.disposed ? pl : null; };
export const slotId = (abId) => ABILITY_PREFIX + abId;
const declare = (list) => (list || []).map(([cat, kind, phase]) => ({ cat, kind, phase }));

// can this ability take the slot now? null = yes, else the reason (the press is refused, nothing is spent)
export function slotBusy(ctx) {
  const pl = playOf(ctx.layer);
  if (!pl) return null;
  const c = pl.actions.can(ctx.p, slotId(ctx.ab.id));
  return c.ok ? null : c.reason || 'busy';
}
// take the slot for these phases (seconds) with these windows; given back by release() or when the ability ends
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
