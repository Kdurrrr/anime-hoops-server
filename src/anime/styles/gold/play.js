// GOLD through the play layer (directive 07 / 10; docs/anime/gold.md §7). Used only when the play layer is on
// (makeSim({ play: true }), anime.html?play=1); with it off, index.js takes the Styles-layer path (engine recipes) or
// refuses cleanly. The same helpers as PHANTOM's / EMPEROR's bridges, kept here so the Style folder stands alone.
import { ABILITY_PREFIX, CAUSE } from '../../play/contracts.js';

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
// a velocity drive with the ball palmed (play.move.dash, else engine.drive) -> handle | null
export function dash(ctx, p, { dir = null, to = null, speed, dur = null, dist = null, face = null, plant = false, protect = [] }) {
  const pl = playOf(ctx.layer);
  // (move.dash ignores dist when dur is given: a dash never runs past its distance, so dur is capped at dist / speed)
  if (dist != null && dur != null && speed > 0) dur = Math.min(dur, dist / speed);
  const r = pl
    ? pl.move.dash(p, { dir, to, speed, dur, dist, ball: 'carry', act: p === ctx.p ? slotId(ctx.ab.id) : 'dash', face: face ?? undefined, plant, protect })
    : ctx.engine.drive(p, { dir, to, speed, dur, dist, ball: 'carry' });
  return r?.ok ? r.handle : null;
}
export function stopDash(h, why) { if (h && !h.done) h.stop?.(why); }
// an ankle break on q by p: the universal one on the play layer (cause, immunity, re-stacking by its rules), the engine
// knockdown otherwise -> { ok, reason }
export function ankle(ctx, q, p, { dir = null, cause = CAUSE.ABILITY_ANKLE, dur = 2.0, name = 'ANKLES' } = {}) {
  const pl = playOf(ctx.layer);
  if (pl) { const a = pl.ankle.trigger(q, p, { cause, dir, source: ctx.ab.id }); return { ok: !!a.ok, reason: a.reason ?? null }; }
  const s = ctx.engine.knockdown(q, dur, dir, { by: p, source: ctx.ab.id, name, cause });
  return { ok: !!s, reason: s ? null : 'resisted' };
}
