// Your own clothes: what the phone's Closet app (src/ui/closet.js) lets you put on, and how it's kept. Data and
// rules only, no drawing. Your outfit is the same shape the rest of the wardrobe uses ({ wear, socks, number },
// dress.js applyOutfit); it's kept in the browser like the other prefs ('court.fit') and main.js youLook puts it
// on you. Nothing here runs in the test harness (it keeps the mannequin).
//
//   CLOSET_SLOTS              the slots you can change, in the app's order (no carried things: your hands are for the ball)
//   loadMine() / saveMine(o)  your saved outfit (null: the usual one main.js rolls for you)
//   outfitOf(look)            the outfit someone has on, as one you can edit
//   piecesFor(slot, sex)      what the catalog has for a slot (its sex weights: 0 = never)
//   fitsNow(o, id)            whether a piece can go on over what you have on (a hood needs a hooded top ...)
//   pieceFor(o, slot, id, ctx) the piece as it would come: your colours carried over where it takes any colour
//   equip(o, slot, id, ctx)   put it on (id null: take it off) - what doesn't go with it any more comes off
//   colourRows(w, ctx)        the colour choices for a piece you have on: rows of swatches
import { ITEMS } from './catalog.js';
import { C, PRINTS } from './colors.js';
import { sampleItem } from './dress.js';

export const CLOSET_SLOTS = ['top', 'outer', 'bottom', 'shoes', 'head', 'eyes', 'ears', 'neck', 'arms', 'legs', 'bag'];
export const SLOT_LABEL = { top: 'top', outer: 'layer', bottom: 'bottom', shoes: 'shoes', head: 'head', eyes: 'eyes', ears: 'ears', neck: 'neck', arms: 'arms', legs: 'legs', bag: 'bag' };
// (always something on: no shirt and barefoot are pieces of their own)
export const REQUIRED = new Set(['top', 'bottom', 'shoes']);
const DEFAULTS = { top: 'tee', bottom: 'meshShorts', shoes: 'sneakers' };
const KEY = 'court.fit';

// ---------------------------------------------------------------- kept in the browser
const validWear = (W) => W && typeof W === 'object' && Object.entries(W).every(([s, w]) => CLOSET_SLOTS.includes(s) && ITEMS[w?.id]?.slot === s && Array.isArray(w.c));
export function loadMine() {
  try {
    const o = JSON.parse(localStorage.getItem(KEY) || 'null');
    return o && validWear(o.wear) ? normalize({ wear: o.wear, socks: o.socks ?? null, number: o.number ?? null }) : null;
  } catch { return null; }
}
export function saveMine(o) {
  try { if (o) localStorage.setItem(KEY, JSON.stringify({ wear: o.wear, socks: o.socks ?? null, number: o.number ?? null })); else localStorage.removeItem(KEY); } catch { /* (no storage: it lasts this visit) */ }
}

// ---------------------------------------------------------------- what you have on
const copyPiece = (w) => ({ id: w.id, c: [...(w.c || [])], v: { ...(w.v || {}) } });
export function outfitOf(look) {
  const W = {};
  for (const s of CLOSET_SLOTS) { const w = look?.wear?.[s]; if (w && ITEMS[w.id]?.slot === s) W[s] = copyPiece(w); }
  return normalize({ wear: W, socks: look?.outfit ? look.outfit.socks ?? null : '#f5f3ee', number: look?.outfit?.number ?? null });
}
export function piecesFor(slot, sex = 'm') {
  return Object.values(ITEMS).filter((it) => it.slot === slot && (it.sex?.[sex] ?? 1) > 0).map((it) => it.id);
}

// what goes with what (the same rules dress.js rolls outfits by): the outermost layer's hood, leg gear only
// with shorts or a skirt on, over-ear headphones not under a hood, a helmet or a sun hat
const hooded = (W) => { const o = W.outer && ITEMS[W.outer.id]; return o && !o.waist ? (o.hood ? W.outer : null) : ITEMS[W.top?.id]?.hood ? W.top : null; };
const shortsOn = (W) => { const b = ITEMS[W.bottom?.id]?.base?.bottom; return b === 'shorts' || b === 'skirt'; };
const coversEars = (W) => { const h = W.head && ITEMS[W.head.id]; return !!h && (h.needsHood || h.id === 'helmet' || h.id === 'sunHat'); };
export function fitsNow(o, id) {
  const it = ITEMS[id], W = o.wear;
  if (!it) return false;
  if (it.needsHood) return !!hooded(W);
  if (it.slot === 'legs') return shortsOn(W);
  if (id === 'headphones') return !coversEars(W);
  return true;
}
export const whyNot = (id) => (ITEMS[id]?.needsHood ? 'needs a hoodie' : ITEMS[id]?.slot === 'legs' ? 'with shorts on' : 'not with that on your head');

function normalize(o) {
  const W = { ...o.wear };
  for (const s of REQUIRED) if (!W[s]) W[s] = sampleItem(DEFAULTS[s], 7);
  const h = hooded(W);
  if (W.head && ITEMS[W.head.id].needsHood) { if (h) W.head = { ...W.head, c: [h.c[0], h.c[1] || h.c[0]] }; else delete W.head; }
  if (W.legs && !shortsOn(W)) delete W.legs;
  if (W.ears?.id === 'headphones' && coversEars(W)) W.ears = { ...W.ears, id: 'headphonesNeck' };
  return { ...o, wear: W };
}

// ---------------------------------------------------------------- putting something on
const FREE = new Set(['M', 'M2', 'N', 'A', 'T', 'T2']);              // (pieces that take any colour)
const hashId = (s) => [...s].reduce((h, ch) => (h * 31 + ch.charCodeAt(0)) >>> 0, 7);
export function pieceFor(o, slot, id, ctx = {}) {
  const cur = o.wear[slot];
  if (cur?.id === id) return cur;
  const it = ITEMS[id], s = sampleItem(id, hashId(id));
  const w = { id, c: [...s.c], v: { ...(s.v || {}) } };
  // your colour stays on when you try another shape (a red tank, then a red tee); denim stays denim, a print a print
  const was = cur && ITEMS[cur.id];
  if (was && !cur.v?.print && !w.v.print) for (let i = 0; i < 2; i++) if (FREE.has(it.c?.[i]) && cur.c?.[i] && was.c?.[i] !== 'skinTone') w.c[i] = cur.c[i];
  const top = o.wear.top;
  if (it.c?.[0] === 'same' && top) w.c[0] = top.c[0];
  if (it.c?.[0] === 'skinTone') w.c = [ctx.skin || w.c[0]];
  return w;
}
export function equip(o, slot, id, ctx = {}) {
  const W = { ...o.wear };
  if (!id) { if (!REQUIRED.has(slot)) delete W[slot]; }
  else W[slot] = pieceFor(o, slot, id, ctx);
  return normalize({ ...o, wear: W });
}
export function restyle(o, slot, w) { return normalize({ ...o, wear: { ...o.wear, [slot]: w } }); }

// ---------------------------------------------------------------- colours
// the swatches: neutrals, then the beach brights (colors.js), two rows of twelve
export const SOLIDS = ['#1f2030', '#45475a', '#9a9aa6', '#f5f3ee', '#efe6d2', '#c9b48a', '#6a4a30', '#6b6e3a', '#22305a', '#2f5fd0', '#8ec9ff', '#4f78b0',
  '#36b5ad', '#9fe0a8', '#2a7a4a', '#c8ff3a', '#ffd36e', '#ff7a1a', '#ff9a6a', '#d8323c', '#7a2a3a', '#ff6f9a', '#c6a8ff', '#5a2a8a'];
export const SOCKS = [['#f5f3ee', 'white'], ['#1f2030', 'black'], ['#9a9aa6', 'grey'], [null, 'none']];
const uniq = (a) => [...new Set(a)];
// a piece's own colours first (denim washes, khaki, gold ...), then every swatch - 24 at most
function solidsFor(it, spec) {
  const own = [];
  if (spec && !FREE.has(spec) && C[spec] && spec !== 'skinTone') own.push(...C[spec]);
  for (const a of it.alt || []) if (C[a]) own.push(...C[a]);
  if (spec === 'gold') own.push(...C.silver);
  if (spec === 'lens') own.push(...C.lensLoud);
  return uniq([...own, ...SOLIDS]).slice(0, 24);
}
// rows: { label, opts: [{ cols (what the swatch shows), on (is it what you have on), apply(w) -> w }] }
export function colourRows(w) {
  const it = ITEMS[w.id], specs = it.c || [];
  if (!specs.length || it.bare || specs[0] === 'skinTone') return [];
  const rows = [], c = w.c || [], v = w.v || {};
  const isPrint = (s) => !!s && s.startsWith('print:');
  const prints = uniq([...specs, ...(it.alt || [])].filter(isPrint).map((s) => s.slice(6)));
  const same = (a, b) => a.length === b.length && a.every((x, i) => x === b[i]);
  // one colour: colour i of the piece (plain: it replaces a print - the piece goes plain)
  const solid = (i, col, plain) => ({
    cols: [col], on: (!plain || !v.print) && c[i] === col,
    apply: (x) => { if (plain) { const vv = { ...x.v }; delete vv.print; return { ...x, c: [col], v: vv }; } const cc = [...x.c]; cc[i] = col; return { ...x, c: cc }; },
  });
  // a print's colourway (base: it sits on the piece's own first colour - the airbrushed tee, the swim trunks)
  const print = (name, cols, base) => ({
    cols, on: v.print === name && same(c.slice(base ? 1 : 0), cols),
    apply: (x) => ({ ...x, c: base ? [x.c[0], ...cols] : [...cols], v: { ...x.v, print: name } }),
  });
  if (prints.length && !isPrint(specs[0]) && isPrint(specs[1])) {
    rows.push({ label: 'colour', opts: solidsFor(it, specs[0]).map((col) => solid(0, col, false)) });
    rows.push({ label: prints[0], opts: PRINTS[prints[0]].map((cols) => print(prints[0], cols, true)) });
    return rows;
  }
  if (prints.length) {
    // a print, and plain colours after it for pieces that also come plain (a camp shirt, cargo pants in camo)
    const opts = prints.flatMap((n) => PRINTS[n].map((cols) => print(n, cols, false)));
    if (it.solid || !isPrint(specs[0])) opts.push(...solidsFor(it, isPrint(specs[0]) ? null : specs[0]).map((col) => solid(0, col, true)));
    rows.push({ label: 'colour', opts: opts.slice(0, 24) });
    return rows;
  }
  rows.push({ label: 'colour', opts: solidsFor(it, specs[0]).map((col) => solid(0, col, false)) });
  if (specs.length > 1 && c.length > 1) rows.push({ label: it.slot === 'shoes' ? 'sole and trim' : 'trim', opts: solidsFor(it, specs[1]).map((col) => solid(1, col, false)) });
  return rows;
}

// the name a piece goes by in the app ("low sneakers (runners, skate shoes, slip-ons)" -> "low sneakers")
export const shortName = (id) => (ITEMS[id]?.label || id).replace(/ \(.*\)$/, '').replace(/ \/ .*$/, '');
