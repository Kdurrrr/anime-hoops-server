// Styles and Zones: the registries, and equipping a Style on an athlete (CONTRACTS s.5).
//
//   registerStyle({ id, name, title, rarity, desc, palette, passive: { caps }, slots: { a1, a2, a3? },
//                   awakening: { id, name, requires, dur, slots: { a1?, a2?, a3 }, cine, check?, start?, end? } | null,
//                   zones: [zoneId, ...], aura, sfx, ai, hidden })
//   registerZone({ id, name, style, dur, outcomes: { key: weight } | null, outcomeNames, requires?, check?,
//                  start(ctx), step(ctx, h), end(ctx, why) })      ctx.outcome: the roll, made once at activation
//   equipStyle(p, id, { zone, slots })   (through the athlete's layer: layer.equip) - the passive becomes the athlete
//                                        modifier 'anime.style'; zone picks one of the Style's zones; slots overrides
//                                        the slot map (dev and tests)
//   unequipStyle(p)
// A Style is data: future Styles register the same way and need no change to the framework.
// Directive 10 (docs/anime/styles3-core.md §5): registerStyle({ limited: true }) marks a Limited Style (theft policies
// read it); registerZone({ hidden: true }) keeps a Zone off the standard pool (ACE's Formless) until
// setZoneEnabled(id, true) or equip(p, id, { zone, allowHidden: true }); zonePool(styleId) lists what may be picked.
// Directive 11 (W4; docs/anime/zones.md): Style and Zone are independent. Any selectable Zone (registered, not hidden or
// enabled, its own Style registered and not hidden) goes with any Style; a Style's zones[] is only its `recommended` list.
//   registerZone({ components: [{ id, text, kind: 'general'|'style', tag, needs?: { ability } | { style } }] })
//   zoneComponents(zoneId, styleId) -> [{ id, text, kind, tag, active, why }]    (why: null, or what is missing)
//   zonesFor(styleId) -> [{ id, name, blurb, style, recommended, limited }]       (recommended first)
//   validLoadout({ style, zone }) -> { style, zone, ok, recommended, why }       (a cleaned loadout: never throws)
import { getAbility, entryIds, canCopy } from './ability.js';
import { SKILL_MAX } from '../balance.js';

const STYLES = new Map(), ZONES = new Map();
export const STYLE_MOD = 'anime.style';

export function registerStyle(def) {
  if (!def?.id) throw new Error('registerStyle: an id is required');
  const S = {
    name: def.id.toUpperCase(), title: '', rarity: 'common', desc: '', palette: {}, passive: null, slots: {}, awakening: null,
    zones: [], aura: def.id, sfx: def.id, hidden: false, ...def,
  };
  if (S.awakening) S.awakening = { id: `${S.id}.awaken`, name: 'AWAKENING', requires: null, dur: null, slots: {}, cine: null, ...S.awakening };
  STYLES.set(S.id, S);
  return S;
}
export function registerZone(def) {
  if (!def?.id) throw new Error('registerZone: an id is required');
  const Z = { name: def.id, style: def.id.split('.')[0], dur: null, outcomes: null, outcomeNames: {}, hidden: false, ...def };
  if (Z.outcomes && !Object.keys(Z.outcomes).length) Z.outcomes = null;
  ZONES.set(Z.id, Z);
  return Z;
}
// (styles4-p1-05) a test that registered a stand-in puts the registry back: the Style that was there (getStyle's
// value before) or no entry at all. Tests only; the game never unregisters.
export function restoreStyle(id, prev = null) { if (prev) STYLES.set(id, prev); else STYLES.delete(id); return getStyle(id); }
export const getStyle = (id) => STYLES.get(id) || null;
export const getZone = (id) => ZONES.get(id) || null;
export const listStyles = ({ hidden = false } = {}) => [...STYLES.values()].filter((s) => hidden || !s.hidden);
export const listZones = (style = null, { hidden = true } = {}) => [...ZONES.values()].filter((z) => (!style || z.style === style) && (hidden || !z.hidden || ENABLED.has(z.id)));
// hidden Zones (directive 10 §6.11): off the standard pool unless enabled by an explicit configuration
const ENABLED = new Set();
export function setZoneEnabled(id, on = true) { if (on) ENABLED.add(id); else ENABLED.delete(id); return ENABLED.has(id); }
export const zoneAllowed = (id, { allowHidden = false } = {}) => { const Z = ZONES.get(id); return !!Z && (!Z.hidden || allowHidden || ENABLED.has(id)); };
// the Zones a player of styleId may pick: its zones[] (plus any registered for it) minus hidden-and-not-enabled ones
export function zonePool(styleId) {
  const S = STYLES.get(styleId);
  const ids = [...new Set([...(S?.zones || []), ...listZones(styleId).map((z) => z.id)])];
  return ids.filter((id) => zoneAllowed(id));
}

// ---------------------------------------------------------------- directive 11: Style and Zone picked independently
// a Zone anyone may pick: registered, allowed (not hidden, or enabled), and its own Style registered and not hidden
// (the framework's test Style keeps its test Zone out of every menu; layer.equip still takes it: zoneAllowed)
export function zoneSelectable(id) {
  const Z = ZONES.get(id);
  if (!Z || !zoneAllowed(id)) return false;
  const S = STYLES.get(Z.style);
  return !!S && !S.hidden;
}
// a Style's recommended Zones: its own zones[] that may be picked (a UI hint, never a restriction)
export const recommendedZones = (styleId) => (STYLES.get(styleId)?.zones || []).filter((z) => zoneSelectable(z));
// every selectable Zone for a Style: its recommended ones first (in its order), then the rest (registration order)
export function zonesFor(styleId) {
  const rec = recommendedZones(styleId);
  const rest = [...ZONES.keys()].filter((id) => zoneSelectable(id) && !rec.includes(id));
  return [...rec, ...rest].map((id) => {
    const Z = ZONES.get(id);
    return { id, name: Z.name, blurb: Z.blurb || '', style: Z.style, recommended: rec.includes(id), limited: !!Z.limited };
  });
}
// every ability id a Style can put in a slot (base and Awakening; context tables resolved to all their ids)
export function styleAbilityIds(styleId) {
  const S = STYLES.get(styleId);
  if (!S) return [];
  return [...new Set([...Object.values(S.slots || {}), ...Object.values(S.awakening?.slots || {})].flatMap(entryIds))];
}
// a Zone's components as they apply to a Style: general ones always; a Style-specific one only when the Style has what it
// needs (an ability in its slots, or the Style itself). Inactive ones are no-ops in the Zone's code: nothing is created.
export function zoneComponents(zoneId, styleId) {
  const Z = ZONES.get(zoneId);
  if (!Z) return [];
  const own = styleAbilityIds(styleId);
  return (Z.components || []).map((c) => {
    let active = true, why = null;
    if (c.kind === 'style') {
      const n = c.needs || {};
      if (n.ability && !own.includes(n.ability)) {
        const ab = getAbility(n.ability), by = STYLES.get(ab?.style)?.name || ab?.style || '?';
        active = false; why = `needs ${by}'s ${ab?.name || n.ability}`;
      } else if (n.style && n.style !== styleId) {
        active = false; why = `needs the ${STYLES.get(n.style)?.name || n.style} Style`;
      }
    }
    return { id: c.id, text: c.text, kind: c.kind === 'style' ? 'style' : 'general', tag: c.tag || null, active, why };
  });
}
// a loadout cleaned for a room or a save: { ok, style, zone, recommended, why }. An unknown or hidden Style is refused
// (style null); no Zone asked -> the Style's first recommended one (or none: COPYCAT); an unknown, hidden or disabled
// Zone is refused (ok false, zone = that default). A valid pair is returned exactly as asked.
export function validLoadout(lo = {}) {
  const sid = typeof lo?.style === 'string' ? lo.style : null, S = sid ? STYLES.get(sid) : null;
  if (!S || S.hidden) return { ok: false, style: null, zone: null, recommended: false, why: sid ? `style ${sid} is not available` : 'no style' };
  const rec = recommendedZones(sid), dflt = rec[0] || null;
  const z = lo.zone == null || lo.zone === '' ? null : lo.zone;
  if (z == null) return { ok: true, style: sid, zone: dflt, recommended: !!dflt, why: null };
  if (typeof z !== 'string' || !zoneSelectable(z)) return { ok: false, style: sid, zone: dflt, recommended: !!dflt, why: `zone ${String(z)} is not available` };
  return { ok: true, style: sid, zone: z, recommended: rec.includes(z), why: null };
}

// every id a Style names must be registered (a quick self-check for Style agents and the gate). A slot entry may be
// a context table { onBall, offBall } (directive 08): each id in it is checked; a function entry can't be.
export function validateStyle(id) {
  const S = getStyle(id), bad = [];
  if (!S) return [`style ${id} is not registered`];
  for (const [slot, e] of Object.entries(S.slots || {})) for (const a of entryIds(e)) if (!getAbility(a)) bad.push(`${slot}: ability ${a} is not registered`);
  for (const [slot, e] of Object.entries(S.awakening?.slots || {})) for (const a of entryIds(e)) if (!getAbility(a)) bad.push(`awakened ${slot}: ability ${a} is not registered`);
  for (const z of S.zones || []) if (!getZone(z)) bad.push(`zone ${z} is not registered`);
  for (const a of [...Object.values(S.slots || {}), ...Object.values(S.awakening?.slots || {})].flatMap(entryIds)) {
    const ab = getAbility(a); if (!ab) continue;
    for (const f of [ab.followups?.ok, ab.followups?.fail].filter(Boolean)) if (!getAbility(f)) bad.push(`${a}: follow-up ${f} is not registered`);
  }
  return bad;
}

// the abilities of a Style a copier may borrow (directive 08 §6.4 steps 2-4): kind 'base' = the Style's slots,
// 'awakened' = its Awakening's slots, 'any' = both; ids that fail canCopy (metadata, exclusions, recursion) are left
// out, each with its reason in .refused. -> { ids: [...], refused: [{ id, reason }] }
export function copyPool(styleId, { kind = 'base', by = null } = {}) {
  const S = getStyle(styleId), ids = [], refused = [];
  if (!S) return { ids, refused: [{ id: styleId, reason: 'unknown style' }] };
  const entries = [...(kind !== 'awakened' ? Object.values(S.slots || {}) : []), ...(kind !== 'base' ? Object.values(S.awakening?.slots || {}) : [])];
  for (const id of entries.flatMap(entryIds)) {
    if (ids.includes(id) || refused.some((r) => r.id === id)) continue;
    const why = canCopy(id, { by });
    if (why) refused.push({ id, reason: why }); else ids.push(id);
  }
  return { ids, refused };
}

// the passive as the athlete modifier 'anime.style' (positive adds to 0..1 skills stop at SKILL_MAX, as kits do)
export function applyPassive(p, S) {
  if (!p.ath) return;
  const caps = {};
  for (const [k, e] of Object.entries(S?.passive?.caps || {})) {
    const base = p.ath.base?.[k];
    let add = e.add ?? 0;
    if (add > 0 && typeof base === 'number' && base <= 1) add = Math.max(0, Math.min(add, SKILL_MAX - base * (e.mul ?? 1)));
    caps[k] = { mul: e.mul ?? 1, add };
  }
  if (Object.keys(caps).length) p.ath.addMod({ id: STYLE_MOD, source: S.id, caps });
  else p.ath.removeMod(STYLE_MOD);
}

export const equipStyle = (p, id, opts) => { const l = p?.anime?.layer; if (!l) throw new Error('equipStyle: the athlete has no Styles layer (layer.equip(p, ...))'); return l.equip(p, id, opts); };
export const unequipStyle = (p) => p?.anime?.layer?.unequip(p);
