// Profiles and loadouts on the server (directive 11, W1; WORLD-PLAN s.2 "Appearance", s.4 "Loadout"): a member's
// { name, outfit } and { style, zone }, validated before anyone else sees them. They travel as JSON member info only,
// never in tick frames or movement packets.
//
// ADAPTERS (TODO W4): the plan gives the checks to W4 - validOutfit(o) and validLoadout({ style, zone }), pure, in
// src/anime/profile/*. loadAdapters() picks them up when those files exist and load in Node; until then (or if they
// throw on import) the local checks below are used, so the server and its tests work now:
//   - outfit: the Closet's court.fit shape { wear: { slot: { id, c: [#hex], v? } }, socks, number } with sane limits;
//     item ids are checked for shape only (W4 checks them against the wardrobe catalog);
//   - loadout: the Style among the room realm's Style ids, the Zone among its registered non-hidden Zones (the room
//     worker reports both at boot: core/style.js listZones; the fake room exports static lists).
// validLoadout from W4 is used only as an extra filter: on the main thread the Style registries are empty (the Styles
// load inside the room workers), so the ids themselves come from the workers' registry.

import { STYLE_IDS as FAKE_STYLES, ZONE_IDS as FAKE_ZONES, HIDDEN_ZONE_IDS as FAKE_HIDDEN } from './fake-room.mjs';

const W4 = { validOutfit: null, validLoadout: null, from: [] };

/** Imports W4's validators if they exist. Never throws; -> the list of what was loaded. */
export async function loadAdapters() {
  for (const [file, names] of [['outfit.js', ['validOutfit']], ['loadout.js', ['validLoadout']], ['index.js', ['validOutfit', 'validLoadout']]]) {
    try {
      const m = await import(new URL(`../src/anime/profile/${file}`, import.meta.url).href);
      for (const n of names) if (!W4[n] && typeof m[n] === 'function') { W4[n] = m[n]; W4.from.push(`${n} (profile/${file})`); }
    } catch { /* not there yet, or not loadable in Node: the local check */ }
  }
  return W4.from;
}
export const adapters = () => ({ validOutfit: !!W4.validOutfit, validLoadout: !!W4.validLoadout, from: [...W4.from] });

// ------------------------------------------------------------------------------------------------- outfits
export const OUTFIT_SLOTS = Object.freeze(['top', 'outer', 'bottom', 'shoes', 'head', 'eyes', 'ears', 'neck', 'arms', 'legs', 'bag', 'held']);
const HEX = /^#(?:[0-9a-fA-F]{3}|[0-9a-fA-F]{6}|[0-9a-fA-F]{8})$/;
const ITEM_ID = /^[A-Za-z0-9_-]{1,32}$/;
const V_KEY = /^[A-Za-z0-9_]{1,16}$/;
const MAX_OUTFIT_BYTES = 4096;

/** The local outfit check: a cleaned copy, or null. */
export function localOutfit(o) {
  if (!o || typeof o !== 'object' || Array.isArray(o)) return null;
  const W = o.wear;
  if (!W || typeof W !== 'object' || Array.isArray(W)) return null;
  const keys = Object.keys(W);
  if (keys.length > OUTFIT_SLOTS.length) return null;
  const wear = {};
  for (const k of keys) {
    if (!OUTFIT_SLOTS.includes(k)) return null;
    const w = W[k];
    if (!w || typeof w !== 'object' || Array.isArray(w) || typeof w.id !== 'string' || !ITEM_ID.test(w.id)) return null;
    if (!Array.isArray(w.c) || w.c.length > 6 || !w.c.every((c) => c === null || (typeof c === 'string' && HEX.test(c)))) return null;
    const piece = { id: w.id, c: [...w.c] };
    if (w.v !== undefined && w.v !== null) {
      if (typeof w.v !== 'object' || Array.isArray(w.v)) return null;
      const vk = Object.keys(w.v);
      if (vk.length > 8) return null;
      const v = {};
      for (const x of vk) {
        const y = w.v[x];
        if (!V_KEY.test(x)) return null;
        if (typeof y === 'string' ? y.length > 32 : typeof y === 'number' ? !Number.isFinite(y) : typeof y !== 'boolean' && y !== null) return null;
        v[x] = y;
      }
      piece.v = v;
    }
    wear[k] = piece;
  }
  const socks = o.socks === undefined ? null : o.socks;
  if (socks !== null && !(typeof socks === 'string' && HEX.test(socks))) return null;
  const number = o.number === undefined ? null : o.number;
  if (number !== null && !(Number.isInteger(number) && number >= 0 && number <= 99)) return null;
  const out = { wear, socks, number };
  if (JSON.stringify(out).length > MAX_OUTFIT_BYTES) return null;
  return out;
}

/** -> a cleaned outfit or null (W4's validOutfit when present, else the local check). */
export function cleanOutfit(o) {
  if (W4.validOutfit) { try { const r = W4.validOutfit(o); return r && typeof r === 'object' && JSON.stringify(r).length <= MAX_OUTFIT_BYTES ? r : null; } catch { return null; } }
  return localOutfit(o);
}

// ------------------------------------------------------------------------------------------------ loadouts
/** The ids the room realms registered: { styles: [id], zones: [{ id, style, hidden }] } (the fake's lists until a worker reports). */
export function defaultRegistry() {
  return { styles: [...FAKE_STYLES], zones: [...FAKE_ZONES.map((id) => ({ id, style: id.split('.')[0], hidden: false })), ...FAKE_HIDDEN.map((id) => ({ id, style: id.split('.')[0], hidden: true }))], from: 'static' };
}

/** -> { style, zone } cleaned, or null. Style and Zone are independent (WORLD-PLAN s.2): any non-hidden Zone with any Style. */
export function cleanLoadout(l, reg) {
  if (!l || typeof l !== 'object' || typeof l.style !== 'string' || typeof l.zone !== 'string') return null;
  if (!reg.styles.includes(l.style)) return null;
  const z = reg.zones.find((x) => x.id === l.zone);
  if (!z || z.hidden) return null;
  let out = { style: l.style, zone: l.zone };
  if (W4.validLoadout) {
    try { const r = W4.validLoadout(out); if (r && r.style === out.style && r.zone === out.zone) out = { style: r.style, zone: r.zone }; } catch { /* (its registries are empty on this thread: the ids above decide) */ }
  }
  return out;
}

/** The same as loadAdapters() where the files cannot be imported by path (a bundle): useAdapters([['outfit.js', module], ...]). */
export function useAdapters(mods) {
  for (const [file, m] of mods) for (const n of ['validOutfit', 'validLoadout']) if (m && !W4[n] && typeof m[n] === 'function') { W4[n] = m[n]; W4.from.push(`${n} (profile/${file})`); }
  return W4.from;
}
