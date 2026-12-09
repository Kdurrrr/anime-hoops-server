// JACKPOT's bridge to the play layer (directive 07 §21-22; docs/anime/GAMEPLAY-PLAN.md §2.10). With the play layer
// off (no layer.play) nothing here does anything and every ability runs its old path unchanged.
//
//   playOf(ctx | athlete) -> the play layer the Styles layer carries (layer.play), or null
//   slotted(def, { until, move }) -> def      the ability takes the shared action slot ('ability:<id>') while the play
//                                              layer is on: check() asks play.actions.can first (the matrix, cooldowns
//                                              of the slot, control), start() occupies the slot, and the slot is
//                                              released when the run ends or, with `until`, when that phase begins
import { ABILITY_PREFIX } from '../../play/contracts.js';

export function playOf(x) {
  const L = x?.layer || x?.anime?.layer || x?.p?.anime?.layer || null;
  const P = L?.play;
  return P && !P.disposed ? P : null;
}

export function slotted(def, { until = null, move = null } = {}) {
  const check0 = def.check, start0 = def.start, enter0 = def.enter || {};
  const id = ABILITY_PREFIX + def.id;
  const release = (ctx, why) => {
    if (!ctx.data.slotHeld) return;
    ctx.data.slotHeld = false;
    playOf(ctx)?.actions.release(ctx.p, def.id, why);
  };
  const out = {
    ...def,
    check(ctx) {
      const play = playOf(ctx);
      if (play) { const c = play.actions.can(ctx.p, id); if (!c.ok) return c.reason; }
      return check0 ? check0(ctx) : null;
    },
    start(ctx) {
      start0?.(ctx);
      const play = playOf(ctx);
      if (!play) return;
      const r = play.actions.occupy(ctx.p, def.id, { phases: [['active', Infinity]], move });
      if (!r.ok) return;
      ctx.data.slotHeld = true;
      ctx.onEnd((why) => release(ctx, why || 'end'));
    },
  };
  if (until) out.enter = { ...enter0, [until](ctx) { release(ctx, until); enter0[until]?.(ctx); } };
  return out;
}
