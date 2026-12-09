// GIANT through the play layer (directive 07 §21.5, directive 08 §10; docs/anime/giant.md §8). Used only when the play
// layer is on (anime.html?play=1, makeSim({ play: true })); with it off, index.js takes the Styles-layer path and nothing
// here runs.
//
// Each ability takes the play action slot ('ability:<id>', play.actions.occupy) for the part of its run that owns the
// body, with its own protection windows (config.js *.protect), and gives it back the moment the body is free again
// (a dunk, a shot or a hook can follow at once). The multi-player moves (Post-Form, Contact Dunk, Nothing Against Me)
// reserve their participants through play.reserve (A03) so nothing contradictory starts on top of them.
import { ABILITY_PREFIX, ACT } from '../../play/contracts.js';

export const playOf = (L) => { const pl = L?.play || L?.world?.play || null; return pl && !pl.disposed ? pl : null; };
export const slotId = (abId) => ABILITY_PREFIX + abId;
const declare = (list) => (list || []).map(([cat, kind, phase]) => ({ cat, kind, phase }));

// can this ability take the slot now? null = yes, else the reason. `except`: ability ids whose occupation doesn't count
// (a Post-Form finish takes over the Post-Form's slot)
export function slotBusy(ctx, except = []) {
  const pl = playOf(ctx.layer);
  if (!pl) return null;
  const all = pl.actions.runs(ctx.p), others = all.filter((r) => !except.some((id) => r.id === slotId(id)));
  if (others.length < all.length && !others.length) return null;      // only the excepted occupation: it is handed over
  const c = pl.actions.can(ctx.p, slotId(ctx.ab.id));
  return c.ok ? null : c.reason || 'busy';
}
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
// take over another ability's occupation (the Post-Form's, for its finish)
export function releaseOf(layer, p, abId, why = 'handover') { playOf(layer)?.actions.release(p, abId, why); }

// every GIANT ability: a reserved GIANT may still take the action slot for them (a Post-Form finish)
export const GIANT_SLOTS = ['giant.postForm', 'giant.postDunk', 'giant.postHook', 'giant.postStep', 'giant.charge', 'giant.snatch', 'giant.nam', 'giant.contactDunk'];
// a reservation of GIANT and his victims (none without the play layer). Returns R or null; refused -> { refused }
export function reserve(ctx, who, { kind, prio = 0, ball = false, allow = [], stunOk = [], dur = Infinity } = {}) {
  const pl = playOf(ctx.layer);
  if (!pl?.reserve?.take) return { R: null };
  const r = pl.reserve.take({
    by: ctx.p, who, ball, kind, prio, dur, guard: false, preempt: false,
    allow: [ACT.JUMP, ACT.STEAL, ACT.DUNK, ACT.LAYUP, ACT.SHOOT, ACT.PASS, ACT.DRIBBLE, ...GIANT_SLOTS.map(slotId), ...allow],
    // the abilities stay free: a reservation here says "these bodies are in one synchronized action", not "silenced"
    allowAbilities: ['a1', 'a2', 'a3', 'zone', 'awaken'],
    cancelOn: ['leave', 'dead'], stunOk,
  });
  return r.ok ? { R: r.R } : { R: null, refused: r.reason || 'reserved' };
}
// a finish through the universal dunk: Space where it reads 'dunk'; closer than the layup arc an ability dunk
// (finish.alleyOop with ability: no gather, the rise from where he stands). -> { ok, reason }
// (request 14: protect - play/finish.js protectFinish windows the dunk carries through its own phases)
export function dunkNow(pl, p, protect = null) {
  const k = pl.finish.kind(p);
  if (k === 'dunk') { const r = pl.input.press(p, ACT.DUNK, protect ? { protect } : {}); return { ok: !!(r.ok || r.buffered), reason: r.reason }; }
  if (k === 'layup') { const r = pl.finish.alleyOop(p, { ability: true, kind: 'dunk', protect }); return { ok: !!r.ok, reason: r.reason }; }
  return { ok: false, reason: 'too far' };
}
