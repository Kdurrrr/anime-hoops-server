// The persistent player profile (directive 11, W4; docs/anime/zones.md "Profile"): { name, outfit, loadout: { style,
// zone } }. One store per field, each where it already lives - no second store:
//   name     localStorage 'anime.name'
//   outfit   the street game's Closet: localStorage 'court.fit' through src/wardrobe/closet.js loadMine / saveMine
//            (the street game and the anime game wear the same clothes)
//   loadout  localStorage 'anime.kit' (the Style) and 'anime.zone' (the Zone), kept apart: changing the Style never
//            touches the saved Zone (directive 11: Style and Zone are picked independently)
// Works in Node (no localStorage: everything reads as unset, saves are dropped).
//
//   loadProfile() -> { name, outfit, loadout: { style, zone } }   (outfit: validOutfit(loadMine()) or null)
//   saveName(name) -> name | null;  saveOutfit(o) -> cleaned | null;  saveLoadout({ style?, zone? })  (a field left
//   out is kept)
//   cleanName(s) -> 1-16 printable characters | null;  bodySeedOf(name) -> the body seed (profile/look.js)
//   profileMessage(profile) -> { name, outfit, loadout }   what a client sends as its `profile` (W1 validates it again)
//
// Migration note (future server profiles): the shape above is the contract. When accounts exist the server keeps
// { v: 1, name, outfit, loadout } per account, validated with the same validOutfit / validLoadout; on the first sign-in
// a client uploads its local profile (these keys) once, and from then on the local keys are a cache the server's copy
// overwrites on load. 'court.fit' must keep the Closet's format ({ wear, socks, number }) so the street game, which reads
// it directly, never needs to know about accounts. The body stays derived from the name (bodySeedOf): never stored.
import { loadMine, saveMine } from '../../wardrobe/closet.js';
import { validOutfit } from './outfit.js';

export const KEYS = Object.freeze({ name: 'anime.name', style: 'anime.kit', zone: 'anime.zone', outfit: 'court.fit' });
export const DEFAULT_NAME = 'You';
const store = () => { try { return globalThis.localStorage || null; } catch { return null; } };
const get = (k) => { try { return store()?.getItem(k) ?? null; } catch { return null; } };
const set = (k, v) => { try { const S = store(); if (!S) return; if (v == null || v === '') S.removeItem(k); else S.setItem(k, v); } catch { /* (no storage: this visit only) */ } };

export function cleanName(s) {
  if (typeof s !== 'string') return null;
  const n = s.replace(/[\u0000-\u001f\u007f]/g, '').replace(/\s+/g, ' ').trim().slice(0, 16);
  return n || null;
}
// the body comes from the name (the default 'You' keeps the body 'you' always had on the anime page)
export const bodySeedOf = (name) => (cleanName(name) || DEFAULT_NAME).toLowerCase();

export function loadProfile() {
  return {
    name: cleanName(get(KEYS.name)) || DEFAULT_NAME,
    outfit: validOutfit(loadMine()),
    loadout: { style: get(KEYS.style) || null, zone: get(KEYS.zone) || null },
  };
}
export function saveName(name) { const n = cleanName(name); set(KEYS.name, n); return n; }
export function saveOutfit(o) {
  if (o == null) { saveMine(null); return null; }
  const c = validOutfit(o);
  if (c) saveMine(c);
  return c;
}
export function saveLoadout(lo = {}) {
  if ('style' in lo) set(KEYS.style, lo.style || null);
  if ('zone' in lo) set(KEYS.zone, lo.zone || null);
}
export const profileMessage = (P) => ({ name: P.name, outfit: P.outfit, loadout: { style: P.loadout?.style ?? null, zone: P.loadout?.zone ?? null } });
