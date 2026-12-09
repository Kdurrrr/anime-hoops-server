// Runtime movesets (Styles vol IV, anime-34; docs/anime/styles4-core.md §11): an athlete plays another Style's kit
// for a while (Chrollo's Creator's Secret) WITHOUT changing what he wears. His equipped Style, his Zone, his meters,
// the Awakening state and the history's 'style' stay his; only what his slots resolve to changes (rt.base reads the
// moveset before the slot map), so the HUD, the AI and every press see the borrowed kit at once. The abilities are
// the registered defs of that Style - never duplicated - running as HIS instances: his own cooldown records (fresh
// and ready by default), his RNG streams, his Zone. A Style that isn't loaded is refused ('not loaded'): Creator's
// Secret shows that choice as unavailable.
//
//   layer.moveset.set(p, styleId, { source, by, dur, awaken = 'own' | 'kit' | 'end', passive = false, fresh = true,
//                     slots = ['a1', 'a2'] }) -> { ok, reason, M }
//       awaken 'own': p's own awakened slots win while he is awake (default); 'kit': the borrowed Style's awakened
//       slots; 'end': the moveset ends when p awakens. passive: the kit's passive caps as a status for the duration.
//       slots: which slots the kit takes (a3 included only if listed).
//   layer.moveset.end(p, why) -> bool ; of(p) -> { style, source, by, left, slots, awaken } | null
//   Events: 'moveset:start' { who, style, source }, 'moveset:end' { who, style, why }
// Ends: dur, end(), p's equip / unequip, layer.reset, 'source:cleanup' of `by` when by isn't p, and (awaken 'end') the
// Awakening. A takeover keeps it (the athlete's runtime stays on the athlete). Running moves finish normally.
import { getStyle } from './style.js';

export const MOVESET = Object.freeze({ maxDur: 120 });

export function createMoveset(layer) {
  const bus = layer.bus, now = () => layer.now();
  function set(p, styleId, o = {}) {
    const rec = p?.anime;
    if (!rec || rec.layer !== layer || !rec.style) return { ok: false, reason: 'no style' };
    const S = getStyle(styleId);
    if (!S || S.hidden && !o.allowHidden) return { ok: false, reason: 'not loaded' };
    if (rec.moveset) end(p, 'replaced');
    const take = o.slots || ['a1', 'a2'];
    const slots = {};
    for (const s of take) if (S.slots?.[s] != null) slots[s] = S.slots[s];
    const M = { style: S, source: o.source || null, by: o.by || p, t0: now(), until: now() + Math.min(o.dur ?? MOVESET.maxDur, MOVESET.maxDur), slots,
      kitAwaken: S.awakening?.slots ? { ...S.awakening.slots } : null, awaken: o.awaken || 'own', passive: null };
    if (o.fresh !== false) for (const e of Object.values(slots)) for (const id of [].concat(typeof e === 'string' ? e : Object.values(e || {}))) rec.abil.delete(id);
    if (o.passive && S.passive?.caps) M.passive = layer.status.apply(p, { id: `moveset.${S.id}`, source: M.source || 'moveset', by: M.by, cat: 'buff', dur: M.until - now(), caps: S.passive.caps, family: 'moveset' });
    rec.moveset = M;
    layer.gate?.one?.(p);
    bus.emit('moveset:start', { who: p, style: S.id, source: M.source, by: M.by, slots: Object.keys(slots) });
    return { ok: true, reason: null, M };
  }
  function end(p, why = 'ended') {
    const rec = p?.anime, M = rec?.moveset;
    if (!M) return false;
    rec.moveset = null;
    if (M.passive) layer.status.remove?.(p, M.passive.id ?? `moveset.${M.style.id}`);
    bus.emit('moveset:end', { who: p, style: M.style.id, source: M.source, why });
    return true;
  }
  // the slot entry a moveset gives (null: none for this slot)
  function entry(rec, slot) {
    const M = rec?.moveset; if (!M) return undefined;
    if (rec.awaken?.active) {
      if (M.awaken === 'kit' && M.kitAwaken?.[slot] != null) return M.kitAwaken[slot];
      if (M.awaken === 'own' && rec.awaken.slots?.[slot] != null) return rec.awaken.slots[slot];
    }
    return M.slots[slot];
  }
  function step() {
    const t = now();
    for (const rec of layer.recs()) {
      const M = rec.moveset; if (!M) continue;
      if (t >= M.until - 1e-9) end(rec.p, 'time');
      else if (M.awaken === 'end' && rec.awaken?.active) end(rec.p, 'awaken');
    }
  }
  const offs = [
    bus.on('style:unequip', (e) => end(e.who, 'unequip')),
    bus.on('source:cleanup', (e) => { for (const rec of layer.recs()) if (rec.moveset && rec.moveset.by === e.who && rec.p !== e.who) end(rec.p, e.why || 'cleanup'); }),
    bus.on('layer:reset', () => { for (const rec of layer.recs()) end(rec.p, 'reset'); }),
  ];
  return {
    set, end, entry, step,
    of(p) { const M = p?.anime?.moveset; return M ? { style: M.style.id, source: M.source, by: M.by, left: Math.max(0, M.until - now()), slots: { ...M.slots }, awaken: M.awaken } : null; },
    dispose() { for (const o of offs) o(); },
  };
}
