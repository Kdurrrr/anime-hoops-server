// BASKETBALLGOD through the play layer (request 11; docs/anime/basketballgod.md). Used only when the play layer is on
// (makeSim({ play: true }), the multiplayer page, anime.html?play=1); with it off, index.js takes the Styles-layer path
// (engine recipes) or refuses cleanly. The same helpers as ACE's bridge (styles/ace/play.js), kept here so the
// Style folder stands alone.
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
// protection windows of the run's own (not tied to the action slot: Instinct Dash keeps the slot free so a jump can
// start mid-dash); closed when the run ends
export function protectRun(ctx, cats, { dur, kind, tag = 'prot' } = {}) {
  const pl = playOf(ctx.layer);
  if (!pl) return null;
  const source = `${ctx.ab.id}#${tag}@${ctx.run?.seq ?? ''}${ctx.layer.now().toFixed(4)}`;
  for (const cat of cats) pl.protect.open(ctx.p, cat, { dur, kind, source, act: ctx.ab.id });
  ctx.onEnd(() => playOf(ctx.layer)?.protect.closeSource(ctx.p, source, 'ability end'));
  return source;
}
