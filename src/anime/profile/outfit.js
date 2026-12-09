// An outfit checked before anyone else sees it (directive 11, W4; docs/anime/zones.md "Appearance"). Pure and
// Node-safe: the server validates a member's `profile` message with the same function the client saves with.
//
//   validOutfit(o) -> a cleaned outfit { wear, socks, number } | null
//     wear     { slot: { id, c: ['#rrggbb', ...], v: { print? } } } - only the Closet's slots (src/wardrobe/closet.js
//              CLOSET_SLOTS: no carried things), each id a catalog item of that slot (src/wardrobe/catalog.js ITEMS),
//              at most MAX_COLOURS colours, each '#rrggbb' (lower-cased), a print only by a catalog print name
//              (src/wardrobe/colors.js PRINTS) and then with that print's colours; the required slots (top, bottom,
//              shoes) must be there; the Closet's own fitting rules applied (a hood needs a hooded top, leg gear needs
//              shorts, over-ear headphones go round the neck under a hood or a helmet: closet.js restyle -> normalize)
//     socks    one of the Closet's sock colours (closet.js SOCKS: white, black, grey), one the wardrobe rolls (colors.js
//              white / black / earth: the street game's usual outfit), or null (none showing)
//     number   null, or a whole number 0-99
//     anything else (other keys, other `v` fields) is dropped; anything wrong in what is kept -> null (refused)
//   outfitBytes(o) -> the outfit's size as UTF-8 JSON (Infinity if it can't be written); a valid outfit is at most
//   MAX_OUTFIT_BYTES; anything over twice that is refused before it is looked at
// catalog.js, colors.js and closet.js (with dress.js and fits.js under it) are data and rules only: they load in Node
// (closet.js touches localStorage only inside loadMine / saveMine, in a try).
import { ITEMS } from '../../wardrobe/catalog.js';
import { C, PRINTS } from '../../wardrobe/colors.js';
import { CLOSET_SLOTS, REQUIRED, SOCKS, restyle } from '../../wardrobe/closet.js';

export const MAX_COLOURS = 4;                 // (the most a catalog piece uses: a base colour and a three-colour print)
export const MAX_OUTFIT_BYTES = 2048;         // (11 slots of the longest ids, four colours and a print: ~1.2 KB)
// the Closet's sock swatches, and the sock colours the wardrobe rolls (dress.js rollOutfit: white, black, earth lists) - a
// Closet save keeps the socks of the outfit you started from (closet.js outfitOf), so both must pass
export const SOCK_COLOURS = [...new Set([...SOCKS.map(([c]) => c), ...C.white, ...C.black, ...C.earth])];
const HEX = /^#[0-9a-f]{6}$/;
const own = (o, k) => o != null && Object.prototype.hasOwnProperty.call(o, k);
const isObj = (o) => !!o && typeof o === 'object' && !Array.isArray(o);

export function outfitBytes(o) {
  let s;
  try { s = JSON.stringify(o); } catch { return Infinity; }
  if (s == null) return 0;
  return typeof TextEncoder !== 'undefined' ? new TextEncoder().encode(s).length : s.length;
}

function piece(slot, w) {
  if (!isObj(w) || typeof w.id !== 'string' || !own(ITEMS, w.id) || ITEMS[w.id].slot !== slot) return null;
  const it = ITEMS[w.id], c = w.c ?? [];
  if (!Array.isArray(c) || c.length > MAX_COLOURS) return null;
  const cols = [];
  for (const x of c) { if (typeof x !== 'string') return null; const h = x.toLowerCase(); if (!HEX.test(h)) return null; cols.push(h); }
  if ((it.c || []).length && !cols.length) return null;                 // (a piece that takes a colour has one)
  const v = {};
  if (w.v != null && !isObj(w.v)) return null;
  if (w.v?.print != null) {
    const pr = w.v.print;
    if (typeof pr !== 'string' || !own(PRINTS, pr)) return null;
    if (cols.length < PRINTS[pr][0].length) return null;               // (a print carries its colours)
    v.print = pr;
  }
  return { id: w.id, c: cols, v };
}

export function validOutfit(o) {
  if (!isObj(o) || outfitBytes(o) > MAX_OUTFIT_BYTES * 2) return null;
  if (!isObj(o.wear)) return null;
  const wear = {};
  for (const [slot, w] of Object.entries(o.wear)) {
    if (!CLOSET_SLOTS.includes(slot)) return null;
    if (w == null) continue;                                             // (an empty slot)
    const p = piece(slot, w);
    if (!p) return null;
    wear[slot] = p;
  }
  for (const s of REQUIRED) if (!wear[s]) return null;
  const socks = o.socks === undefined ? null : o.socks;
  if (!SOCK_COLOURS.includes(typeof socks === 'string' ? socks.toLowerCase() : socks)) return null;
  const number = o.number === undefined ? null : o.number;
  if (number !== null && !(Number.isInteger(number) && number >= 0 && number <= 99)) return null;
  // the Closet's fitting rules (what doesn't go with what comes off), exactly as the Closet applies them
  const out = restyle({ wear, socks: typeof socks === 'string' ? socks.toLowerCase() : null, number }, 'top', wear.top);
  const clean = { wear: out.wear, socks: out.socks, number: out.number };
  return outfitBytes(clean) <= MAX_OUTFIT_BYTES ? clean : null;
}
