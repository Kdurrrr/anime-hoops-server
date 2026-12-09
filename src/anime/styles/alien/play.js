// ALIEN through the play layer (docs/anime/alien.md). The slot helpers every Style folder keeps for itself (the same as
// STAR's / PHANTOM's bridge, so the folder stands alone), plus the assisted universal shot.
import { ABILITY_PREFIX } from '../../play/contracts.js';
import { ppMods } from '../../parity/index.js';
import { getAbility } from '../../core/ability.js';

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
export const SURE = 'alien.sure';
export function assistedShot(ctx, p, { hoop, assist = 1, dur = 1.6, dir = null, source }) {
  const pl = playOf(ctx.layer);
  const c = hoop.rimCenter ? hoop.rimCenter() : hoop;
  const D = Math.hypot(c.x - p.pos.x, c.y - p.pos.y), three = pl.P('shoot.range.three'), mul = Math.min(3, Math.max(1, (D + 2) / three));
  ctx.layer.status.apply(p, { id: SURE, name: null, cat: 'buff', family: SURE, show: false, dur, source: source || ctx.ab.id, by: ctx.p,
    caps: { 'pp.shoot.range.three': { mul }, 'pp.shoot.range.max': { mul }, 'pp.shoot.aimAssist': { add: assist } } });
  pl.rec(p).mods = ppMods(p);                        // (now: the shot reads them at its release)
  const r = pl.shoot.begin(p, { aim: { x: c.x, y: c.y }, hold: true, dir: dir || { x: 0, y: 0 } });
  if (!r.ok && !r.buffered) ctx.layer.status.remove(p, SURE, 'refused');
  return r;
}

// the Style's GLOBAL COOLDOWN (copied from kingnyc/play.js; B:Z: "Ability on global cooldown! Ready in N seconds"): after one of p's moves, every
// OTHER move of p's own Style (base and awakened slots, both sides of a contextual slot; follow-ups excepted) waits s
// seconds. Local and HUD-honest: a ready move goes on an ordinary s-second cooldown (the slot shows the number and the
// drain); a move already cooling for less than s is held to s (its own drain kept); a longer cooldown is untouched.
// (Not abilities.suppress: the HUD draws a suppressed slot as STOLEN, which reads as an opponent's doing.)
export function globalCooldown(ctx, s) {
  const L = ctx.layer, p = ctx.p, S = L.styleOf?.(p);
  if (!S || !(s > 0)) return 0;
  const ids = new Set();
  const add = (e) => { if (!e) return; if (typeof e === 'string') ids.add(e); else if (typeof e === 'object') for (const v of Object.values(e)) add(v); };
  for (const e of Object.values(S.slots || {})) add(e);
  for (const e of Object.values(S.awakening?.slots || {})) add(e);
  if (!ids.has(ctx.ab.id)) return 0;               // a borrowed move (Copycat) leaves the borrower's own moves alone
  ids.delete(ctx.ab.id);
  let n = 0;
  for (const id of ids) {
    const ab = getAbility(id);
    if (!ab || ab.kind === 'followup') continue;
    if (Number.isFinite(ab.uses) && L.abilities.usesLeft(p, id) <= 0) continue;
    const st = L.abilities.stateOf(p, ab);
    if (st.charges >= st.chargesMax) { L.abilities.startCooldown(p, id, s); n++; }
    else if (st.cd < s) { st.cd = s; n++; }
  }
  return n;
}
