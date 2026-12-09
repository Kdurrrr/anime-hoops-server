// The Styles registry (lead-owned; directive 08 added four, directive 10 four more: ace, star, gold, thief; anime-34
// registered every Styles vol IV id - docs/requests/11, 12, 13, docs/anime/ROSTER.md - before their folders exist).
// Each styles/<id>/index.js registers its Style, abilities and Zones on import (gameplay only, headless-safe) and
// exports install(anime) for its presentation (aura, VFX, sound, cinematics).
// A Style whose folder isn't there yet is skipped (the page still runs); any other error is reported. Either way the id
// is taken out of STYLE_IDS IN PLACE when loadStyles() finishes, so a room never deals, and a menu never lists, a Style
// that did not load (ALL_STYLE_IDS keeps the full, frozen list; missingStyles() names what was dropped and why).
// The parts that build Styles never edit this list: their folder appearing is what turns their id on.
// (one literal list below: tools/mp-det.mjs reads this assignment to lint every Style module)
export const STYLE_IDS = ['jackpot', 'sniper', 'lock', 'flash', 'emperor', 'copycat', 'giant', 'phantom', 'ace', 'star', 'gold', 'thief',
  'chuck', 'clutch', 'quick', 'fetch', 'playmaker', 'izure', 'basketballunc', 'silver', 'perfection', 'chrollo', 'tatlis', 'basketballgod', 'honoredone', 'curseking', 'psychic', 'switcher',
  'ghost', 'cyber', 'spider', 'symbiote', 'rubberman', 'vampire', 'kira', 'scarymonster', 'valentine', 'judgement', 'johnny', 'dealer', 'eclipse', 'genius', 'luka',
  'air', 'king', 'goat', 'alien', 'kingnyc', 'joker', 'referee', 'unclesam', 'lazyworker', 'popstar', 'skarp', 'ninja', 'luh', 'ghoul'];
export const ALL_STYLE_IDS = Object.freeze([...STYLE_IDS]);
// the twelve of volumes I-III (directives 06-10): the older suites test exactly these; vol IV's Styles test themselves
export const VOL123_IDS = Object.freeze(ALL_STYLE_IDS.slice(0, 12));
const MISSING = new Map();          // id -> 'missing' | 'error: ...'
export const missingStyles = () => Object.fromEntries(MISSING);
// (a browser's 404, Node's, and a bundle's: wrangler / esbuild's glob import says 'Module not found in bundle')
export const NOT_THERE = /Failed to fetch|Cannot find module|ERR_MODULE_NOT_FOUND|404|error loading dynamically|Importing a module script failed|not found in bundle/i;
// (a page: every folder is asked for at once, so the ids still without one cost one round trip, not one each; the
// modules then load in the list's order, as before - registration order never depends on the network)
async function absentOnPage(ids) {
  if (typeof document === 'undefined' || typeof fetch !== 'function') return new Set();
  const r = await Promise.all(ids.map((id) => fetch(new URL(`./${id}/index.js`, import.meta.url), { method: 'HEAD', cache: 'no-store' }).then((x) => (x.status === 404 ? id : null), () => null)));
  return new Set(r.filter(Boolean));
}

export async function loadStyles(report = (e) => console.error(e)) {
  const mods = [], errors = [];
  for (const id of await absentOnPage(ALL_STYLE_IDS.filter((x) => !MISSING.has(x)))) MISSING.set(id, 'missing');
  for (const id of ALL_STYLE_IDS) {
    if (MISSING.has(id)) continue;
    try { mods.push({ id, mod: await import(`./${id}/index.js`) }); }
    catch (e) {
      const missing = NOT_THERE.test(String(e?.message || e));
      MISSING.set(id, missing ? 'missing' : `error: ${e?.message || e}`);
      if (!missing) errors.push([e, id]);
    }
  }
  // (in place: every module that imported STYLE_IDS sees the pruned list)
  for (let i = STYLE_IDS.length - 1; i >= 0; i--) if (MISSING.has(STYLE_IDS[i])) STYLE_IDS.splice(i, 1);
  for (const [e, id] of errors) report(e, `style ${id}`);
  return mods;
}
