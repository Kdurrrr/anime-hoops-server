// Dressing people: who someone is -> a fit (fits.js) -> an outfit (catalog items + colours) -> their look.
// Seeded, never Math.random: the same person always comes in the same kind of clothes, and a regular owns
// a few outfits they rotate through (ctx.day picks one) plus a signature piece they always wear.
//
//   dressPerson(look, person, role, ctx)   a court visitor (src/population person; role player|kid|crew|fan)
//   dressPasser(look, kind, ctx, seed, who) someone passing through (people.js kinds: walker, jogger ...)
//   dressYou(look, profile, ctx)           you
//   ctx: { map: 'beach'|'forest', hour, raining, intent (their visit's), day, fit (force one) }
//
// `look` is the body look from looks.js (skin, hair, eyes, chibi ...). The result is a new look with:
//   - the classic clothing fields (top/bottom/jersey/trim/shorts/shoes/shoeAccent/socks/hat/headband/glasses/
//     headphones/number/item) filled from the outfit, so the plain puppet still draws something sensible
//   - look.wear = { slot: { id, c: [colours], v: { print, dir ... } } } for src/wardrobe/draw.js
//   - look.fit = the fit's key
import { ITEMS, SLOTS, LEGACY_ITEMS } from './catalog.js';
import { FITS, fitWeights, passerWeights } from './fits.js';
import { C, TEAMS, PRINTS, paletteFor } from './colors.js';

// ---------------------------------------------------------------- seeded randomness
export function rngOf(seed) {
  let s = (seed >>> 0) || 1;
  const R = () => { s = (s + 0x6d2b79f5) >>> 0; let t = s; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  const pick = (a) => a[Math.floor(R() * a.length)];
  const wpick = (o) => {
    let s2 = 0; for (const k in o) s2 += Math.max(0, o[k]);
    if (s2 <= 0) return null;
    let x = R() * s2;
    for (const k in o) { x -= Math.max(0, o[k]); if (x <= 0) return k; }
    return Object.keys(o).pop();
  };
  return { R, pick, wpick, chance: (p) => R() < p };
}
const hashStr = (str) => [...String(str)].reduce((h, c) => (Math.imul(h, 31) + c.charCodeAt(0)) >>> 0, 7);
const mix = (a, b) => (Math.imul((a >>> 0) ^ 0x9e3779b9, 2654435761) + Math.imul((b >>> 0) + 1, 0x85ebca6b)) >>> 0;

// ---------------------------------------------------------------- rolling one outfit
const SHORTS = (it) => it && (it.base?.bottom === 'shorts' || it.base?.bottom === 'skirt');
const SET_TOPS = new Set(['hoodie', 'zipHoodie', 'crewneck', 'tee', 'boxyTee', 'longSleeve', 'jersey', 'tank', 'scrubsTop', 'sleevelessHoodie']);
const BARE_TOPS = new Set(['sportsBra', 'bikiniTop', 'shirtless']);
const HAIR_LONG = new Set(['long', 'ponytail', 'bun']);

// weights for one slot, after who they are, the weather and what they already have on
function slotWeights(F, slot, o, who, ctx) {
  const w = { ...(F[slot] || { none: 1 }) };
  const cool = ctx.map === 'forest' || ctx.hour < 8 || ctx.hour > 21;
  const hot = ctx.map !== 'forest' && ctx.hour >= 11 && ctx.hour <= 17 && !ctx.raining;
  const top = o.top && ITEMS[o.top.id], outer = o.outer && ITEMS[o.outer.id], bottom = o.bottom && ITEMS[o.bottom.id];
  const hoodOn = outer && !outer.waist ? !!outer.hood : !!top?.hood;      // (the outermost layer's hood)
  for (const id of Object.keys(w)) {
    if (id === 'none') continue;
    const it = ITEMS[id];
    if (!it) { delete w[id]; continue; }
    w[id] *= it.sex?.[who.sex] ?? 1;
    // age
    if (who.age >= 45 && (id === 'durag' || id === 'chunkySneakers' || id === 'parachutePants' || id === 'airbrushTee')) w[id] *= 0.25;
    if (who.age >= 40 && (id === 'cropTop' || id === 'bikeShorts' || id === 'cutoffs')) w[id] *= 0.3;
    if (who.age < 18 && (id === 'loafers' || id === 'panama' || id === 'guayabera' || id === 'slacks')) w[id] *= 0.1;
    // hair under hats
    if (HAIR_LONG.has(who.hairStyle) && (id === 'durag' || id === 'bandana')) w[id] *= 0.25;
    // weather and time
    if (cool) { if (id === 'hoodie' || id === 'longSleeve' || id === 'crewneck' || id === 'zipHoodie' || id === 'beanie' || id === 'fisherBeanie' || id === 'sweatpants' || id === 'joggers') w[id] *= 1.6; if (id === 'shirtless' || id === 'bikiniTop' || id === 'tank') w[id] *= 0.6; }
    if (hot) { if (id === 'hoodie' || id === 'crewneck' || id === 'beanie' || id === 'pufferVest' || id === 'fleece' || id === 'sweatpants') w[id] *= 0.4; if (id === 'tank' || id === 'shirtless' || id === 'shades') w[id] *= 1.3; }
    if (ctx.raining && (id === 'windbreaker' || id === 'hoodie' || id === 'zipHoodie')) w[id] *= 3;
    // what they already have on
    if (slot === 'outer' && top && BARE_TOPS.has(top.id) && !it.waist) w[id] = 0;
    if (slot === 'head' && it.needsHood) w[id] = hoodOn ? w[id] * (ctx.raining ? 8 : 1) : 0;
    if (slot === 'arms' && id === 'compression' && top && (top.sleeves === 'long' || (outer && !outer.waist && outer.sleeves === 'long'))) w[id] = 0;
    if (slot === 'arms' && outer && !outer.waist && outer.sleeves === 'long') w[id] *= 0.2;
    if (slot === 'legs' && !SHORTS(bottom)) w[id] = 0;
    if (slot === 'ears' && o.head && (ITEMS[o.head.id].needsHood || o.head.id === 'helmet' || o.head.id === 'sunHat') && id === 'headphones') w[id] = 0;
    if (slot === 'bag' && o.held && (o.held.id === 'skateboard' || o.held.id === 'surfboard') && id === 'duffel') w[id] = 0;
  }
  // rain: a hood if there is one, an umbrella for whoever's out in it without
  if (ctx.raining && slot === 'head' && hoodOn && !('hood' in w)) w.hood = 14;
  if (ctx.raining && slot === 'held' && !who.playing) w.umbrella = (w.umbrella || 0) + 3;
  if (ctx.raining && slot === 'outer' && F.outer !== undefined) w.windbreaker = (w.windbreaker || 0) + 1;
  return w;
}

// a colour from a source spec (see catalog.js)
function colourOf(spec, P, R, o, slot = 'top') {
  if (spec === 'M') return slot === 'top' || slot === 'outer' ? P.main1 : R.pick([P.main1, P.main2, P.main2, P.accent1, P.neutral1]);
  if (spec === 'M2') return P.main2;
  if (spec === 'N') return P.neutral1;
  if (spec === 'A') return P.accent1;
  if (spec === 'T') return P.team[0];
  if (spec === 'T2') return P.team[1];
  if (spec === 'same') return o.top?.c?.[0] || P.main1;
  if (spec === 'skinTone') return P.skin;
  const list = C[spec];
  return list ? R.pick(list) : P.main1;
}
function coloursFor(it, P, R, o, slot) {
  let specs = it.c || [];
  const v = {};
  if (it.alt && R.chance(0.35)) specs = [R.pick(it.alt), ...specs.slice(1)];
  // a whole print
  const pr = specs.find((s) => s.startsWith('print:'));
  if (pr && !(it.solid && R.chance(it.solid))) {
    const name = pr.slice(6);
    const c = R.pick(PRINTS[name]);
    v.print = name;
    return { c: specs[0] === pr ? [...c] : [colourOf(specs[0], P, R, o, slot), ...c], v };
  }
  const c = specs.map((s) => (s.startsWith('print:') ? colourOf('M', P, R, o, slot) : colourOf(s, P, R, o, slot)));
  // keep two neighbours apart: a bottom the same colour as the top reads as a onesie, unless it's a set
  if (slot === 'bottom' && c[0] === o.top?.c?.[0] && !it.set) c[0] = P.neutral1 === c[0] ? P.neutral2 : P.neutral1;
  return { c, v };
}

// roll one outfit for a fit. who: { sex, age, hairStyle, skin, loud (-1..1), playing }
export function rollOutfit(fitKey, seed, who = {}, ctx = {}) {
  const F = FITS[fitKey] || FITS.street, R = rngOf(seed);
  // the person's loudness can push the fit's tone (a loud old head, a quiet streetballer)
  let tone = F.tone;
  if (F.loud && who.loud) { if (who.loud > 0 && R.chance(who.loud * F.loud * 0.8)) tone = 'loud'; else if (who.loud < 0 && R.chance(-who.loud * F.loud * 0.8)) tone = 'muted'; }
  const pal = paletteFor(tone, { map: ctx.map, night: ctx.hour != null && (ctx.hour < 6 || ctx.hour > 20) });
  const main = F.colors?.main && tone === F.tone ? F.colors.main : pal.main, neutral = F.colors?.neutral || pal.neutral, accent = F.colors?.accent || pal.accent;
  const main1 = R.pick(main);
  let main2 = R.pick(main); if (main2 === main1 && main.length > 1) main2 = main[(main.indexOf(main1) + 1) % main.length];
  const neutral1 = R.pick(neutral); let neutral2 = R.pick(neutral); if (neutral2 === neutral1) neutral2 = neutral[(neutral.indexOf(neutral1) + 1) % neutral.length];
  const P = { main1, main2, neutral1, neutral2, accent1: R.pick(accent), team: R.pick(TEAMS), skin: who.skin || '#d39a72' };
  const o = {};
  for (const slot of SLOTS) {
    const id = R.wpick(slotWeights(F, slot, o, who, ctx));
    if (!id || id === 'none') continue;
    const it = ITEMS[id];
    o[slot] = { id, ...coloursFor(it, P, R, o, slot) };
  }
  // a matching set (sweatsuit, tracksuit, kit, scrubs)
  const setTop = o.outer && ITEMS[o.outer.id].id === 'trackJacket' ? o.outer : o.top && SET_TOPS.has(o.top.id) ? o.top : null;
  if (o.bottom && ITEMS[o.bottom.id].set && setTop && (R.chance(F.match || 0) || o.bottom.id === 'scrubsPants')) o.bottom.c[0] = setTop.c[0];
  if (o.bottom?.id === 'scrubsPants' && o.top?.id !== 'scrubsTop') o.bottom.c[0] = R.pick(C.scrubs);
  if (o.bottom?.id === 'bikiniBottom') o.bottom.c[0] = o.top?.id === 'bikiniTop' ? o.top.c[0] : P.main1;
  // a hood up is the hooded garment's colour
  if (o.head?.id === 'hood') { const hooded = o.outer && ITEMS[o.outer.id].hood && !ITEMS[o.outer.id].waist ? o.outer : o.top; o.head.c = [hooded.c[0], hooded.c[1] || hooded.c[0]]; }
  if (o.held?.id === 'umbrella') o.held.v = { ...o.held.v, open: !!ctx.raining };
  // socks: white / black crew socks, or none showing
  const sk = R.wpick(F.socks || { white: 1 });
  const socks = sk === 'none' || o.shoes?.id === 'barefoot' ? null : sk === 'white' ? R.pick(C.white) : sk === 'black' ? R.pick(C.black) : R.pick(C[sk] || C.white);
  const top = o.top && ITEMS[o.top.id];
  const number = top?.number && R.chance(top.number) ? 1 + Math.floor(R.R() * 35) : null;
  return { fit: F.key, tone, wear: o, socks, number };
}

// ---------------------------------------------------------------- the outfit onto a look
const CAP_LIKE = new Set(['cap', 'capBack', 'capSide', 'trucker', 'visor']);
const OVERRIDES = ['thighW', 'shinW', 'shortsLen', 'shortsW', 'legCol', 'upperArm', 'foreArm', 'armW', 'torsoGrow'];
export function applyOutfit(look, outfit) {
  const W = outfit.wear, L = { ...look };
  for (const k of OVERRIDES) delete L[k];
  const top = W.top && ITEMS[W.top.id], outer = W.outer && ITEMS[W.outer.id];
  const covers = outer && !outer.waist;
  const sleeves = covers && outer.sleeves ? outer.sleeves : top?.sleeves || 'short';
  L.top = !top ? 'tee' : covers ? (sleeves === 'long' ? 'hoodie' : sleeves === 'none' ? 'tank' : 'tee') : top.base.top;
  if (covers && L.top === 'tank') L.top = 'tee';
  L.jersey = covers ? W.outer.c[0] : W.top?.c?.[0] || '#f5f3ee';
  L.trim = (covers ? W.outer.c[1] : W.top?.c?.[1]) || '#f5f3ee';
  const bot = W.bottom && ITEMS[W.bottom.id];
  L.bottom = bot ? bot.base.bottom : 'shorts';
  L.shorts = W.bottom?.c?.[0] || '#3a3550';
  if (bot && W.bottom.c[1]) L.trim = L.top === 'jersey' || L.top === 'tank' ? L.trim : W.bottom.c[1];
  const sh = W.shoes && ITEMS[W.shoes.id];
  L.shoes = !sh || sh.bare ? null : W.shoes.c[0];
  L.shoeAccent = W.shoes?.c?.[1] || L.shoes || '#f5f3ee';
  L.socks = outfit.socks || look.skin;
  const head = W.head?.id;
  L.hat = CAP_LIKE.has(head) ? W.head.c[0] : head === 'bucket' ? 'bucket' : null;
  L.headband = head === 'headband' ? W.head.c[0] : null;
  L.glasses = W.eyes?.id === 'shades' || W.eyes?.id === 'sportShades';
  L.glassesTint = L.glasses ? W.eyes.c[0] : null;
  L.headphones = !!W.ears && !ITEMS[W.ears.id].neck;
  L.number = outfit.number;
  const held = W.held && ITEMS[W.held.id];
  L.item = held ? held.item : null;
  L.itemColors = held ? W.held.c : null;
  // what the plain puppet draws itself, through its override fields (draw-player.js): leg widths, how
  // long the shorts are, the colour of bare legs under shorts (tights), sleeve colours, a bigger torso
  const skin = look.skin || '#d39a72';
  if (bot) {
    if (bot.base.bottom === 'pants') { L.thighW = bot.w[0]; L.shinW = bot.w[1]; }
    else { L.shortsLen = Math.min(bot.len, 1); L.shortsW = bot.w[0]; }
  }
  if (W.legs?.id === 'tights') L.legCol = W.legs.c[0];
  const tc = W.top?.c?.[0] || skin, ts = top?.sleeves || 'none';
  let up = ts === 'none' ? skin : tc, fore = ts === 'long' ? tc : skin;
  if (covers && outer.sleeves) { up = W.outer.c[0]; fore = W.outer.c[0]; if (outer.id === 'varsityJacket') up = fore = W.outer.c[1]; }
  if (W.arms?.id === 'compression') { if (up === skin) up = W.arms.c[0]; if (fore === skin) fore = W.arms.c[0]; }
  L.upperArm = up; L.foreArm = fore;
  L.torsoGrow = (covers ? outer.grow : top?.grow) || 0;
  L.wear = W;
  L.fit = outfit.fit;
  L.outfit = outfit;
  return L;
}

// ---------------------------------------------------------------- who they are -> the outfit
const LOUD_FAMILY = { hype: 0.6, trash: 0.6, wildcard: 0.7, goof: 0.5, joker: 0.3, stoic: -0.6, shy: -0.6, tryhard: -0.2, fair: 0, regular: 0, hothead: 0.2, clueless: 0 };
function whoOf(person, look, role, ctx) {
  const id = person.identity || {}, T = person.personality;
  const loud = T ? Math.max(-1, Math.min(1, (LOUD_FAMILY[T.family] ?? 0) + ((T.traits?.expressive ?? 0.4) - 0.4) * 0.8)) : 0;
  return { sex: id.sex || 'm', age: id.age ?? 25, hairStyle: look.hairStyle, skin: look.skin, loud, playing: role === 'player' && ctx.intent !== 'watch' && ctx.intent !== 'hesitate' };
}
const seedOf = (person) => (person.seed != null ? person.seed >>> 0 : hashStr(person.id || 'x'));

// A person's wardrobe: the fit they usually wear, a few outfits they rotate through, and a signature piece.
// (outfits are rolled on demand: wardrobeOf(...).outfit(day))
const SIGNATURE_SLOTS = ['head', 'shoes', 'arms', 'neck', 'eyes', 'bag', 'legs'];
export function wardrobeOf(person, role = 'player', ctx = {}, look = {}) {
  const seed = seedOf(person), R = rngOf(mix(seed, 101));
  const who = whoOf(person, look, role, ctx);
  const weights = ctx.fit ? { [ctx.fit]: 1 } : fitWeights(person, role, ctx);
  const usual = R.wpick(weights) || 'street';
  // how many outfits they own (visitors pack light; regulars rotate a few)
  const n = person.life?.visitor || role !== 'player' ? 1 : 2 + Math.floor(R.R() * 3);
  // the signature: one piece from their usual outfit they wear every time
  const first = rollOutfit(usual, mix(seed, 1), who, { ...ctx, raining: false });
  const slots = SIGNATURE_SLOTS.filter((s) => first.wear[s] && ITEMS[first.wear[s].id].slot === s);
  const sigSlot = slots.length && role === 'player' ? R.pick(slots) : null;
  const signature = sigSlot ? { slot: sigSlot, ...first.wear[sigSlot] } : null;
  const outfit = (day = 0) => {
    const k = n > 1 ? mix(seed, 7 + day) % n : 0;
    // mostly their usual fit; now and then something else that fits their life (came straight from work)
    const RF = rngOf(mix(seed, 300 + k));
    const fit = k === 0 || ctx.fit ? usual : RF.chance(0.7) ? usual : RF.wpick(weights) || usual;
    const o = rollOutfit(fit, mix(seed, 1 + k * 977), who, ctx);
    if (signature && !(signature.slot === 'shoes' && o.wear.shoes?.id === 'barefoot')) o.wear[signature.slot] = { id: signature.id, c: signature.c, v: signature.v };
    if (signature?.slot === 'legs' && !SHORTS(ITEMS[o.wear.bottom?.id])) delete o.wear.legs;
    return o;
  };
  return { usual, n, signature, outfit, weights };
}

export function dressPerson(look, person, role = 'player', ctx = {}) {
  const W = wardrobeOf(person, role, ctx, look);
  return applyOutfit(look, W.outfit(ctx.day || 0));
}

// someone passing through. who: { sex, age } when the caller knows them (otherwise guessed from the hair)
export function dressPasser(look, kind, ctx = {}, seed = 1, who = {}) {
  const R = rngOf(mix(seed, 55));
  const sex = who.sex || (HAIR_LONG.has(look.hairStyle) ? (R.chance(0.8) ? 'f' : 'm') : R.chance(0.2) ? 'f' : 'm');
  const fit = ctx.fit || R.wpick(passerWeights(kind, ctx)) || 'street';
  const W = { sex, age: who.age ?? (kind === 'kid' ? 10 : 18 + Math.floor(R.R() * 45)), hairStyle: look.hairStyle, skin: look.skin, loud: (R.R() - 0.5) * 1.2, playing: kind === 'hooper' };
  return applyOutfit(look, rollOutfit(fit, mix(seed, 9), W, ctx));
}

// you: a hooper by default (a clean, steady look: the same every load), any fit with ctx.fit
export function dressYou(look, profile = {}, ctx = {}) {
  const seed = ctx.seed ?? hashStr(profile.id || 'you');
  const who = { sex: profile.bio?.female ? 'f' : 'm', age: profile.attrs?.age ?? 22, hairStyle: look.hairStyle, skin: look.skin, loud: 0, playing: true };
  return applyOutfit(look, rollOutfit(ctx.fit || 'hooper', seed, who, ctx));
}

// The same person, ready to play: the bag goes down (benches: spot.stuff), nothing in their hands, the
// jacket comes off, over-ear headphones go round the neck, shades and sun hats come off, a hood goes down.
// Use it when someone steps on the court (promote / promoteShooter, your game); their look comes back after.
const OFF_HEAD = new Set(['hood', 'sunHat', 'panama', 'shadesUp', 'helmet']);
export function playingLook(look) {
  if (!look?.wear || !look.outfit) return look;
  const W = { ...look.wear };
  delete W.held; delete W.bag;
  if (W.outer && !ITEMS[W.outer.id].waist) delete W.outer;
  if (W.ears && !ITEMS[W.ears.id].neck) W.ears = { ...W.ears, id: 'headphonesNeck' };
  if (W.eyes?.id === 'shades') delete W.eyes;
  if (W.head && OFF_HEAD.has(W.head.id)) delete W.head;
  if (W.shoes?.id === 'barefoot' || W.shoes?.id === 'clogs' || W.shoes?.id === 'sandals') W.shoes = { id: 'sneakers', c: ['#f5f3ee', W.shoes.c?.[0] || '#9a9aa6'] };
  const out = applyOutfit(look, { ...look.outfit, wear: W, socks: look.outfit.socks || '#f5f3ee' });
  out.item = null; out.itemColors = null;
  return out;
}

// one item in its usual colours (the lookbook): { id, c, v }
export function sampleItem(id, seed = 1, tone = 'miami') {
  const R = rngOf(mix(seed, 3)), pal = paletteFor(tone, {});
  const P = { main1: R.pick(pal.main), main2: R.pick(pal.main), neutral1: '#45475a', neutral2: '#9a9aa6', accent1: R.pick(pal.accent), team: R.pick(TEAMS), skin: '#d39a72' };
  return { id, ...coloursFor(ITEMS[id], P, R, {}, ITEMS[id].slot) };
}

// ---------------------------------------------------------------- describing what someone has on
// ("the one in the red durag"): short colour names for the lookbook, the inspector, talk and recognition
const NAMED = [['black', '#1f2030'], ['white', '#f5f3ee'], ['grey', '#9a9aa6'], ['cream', '#efe6d2'], ['khaki', '#c9b48a'], ['brown', '#6a4a30'], ['olive', '#6b6e3a'],
  ['navy', '#22305a'], ['blue', '#2f5fd0'], ['light blue', '#8ec9ff'], ['teal', '#36b5ad'], ['mint', '#9fe0a8'], ['green', '#2a7a4a'], ['lime', '#c8ff3a'],
  ['yellow', '#ffd36e'], ['gold', '#ffc65a'], ['orange', '#ff7a1a'], ['coral', '#ff9a6a'], ['red', '#d8323c'], ['maroon', '#7a2a3a'], ['pink', '#ff6f9a'],
  ['hot pink', '#ff3fa4'], ['lavender', '#c6a8ff'], ['purple', '#5a2a8a'], ['denim', '#4f78b0']];
const rgb = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
export function colourName(hex) {
  if (!hex || hex[0] !== '#') return '';
  const a = rgb(hex); let best = '', bd = 1e9;
  for (const [n, h] of NAMED) { const b = rgb(h), d = (a[0] - b[0]) ** 2 * 0.3 + (a[1] - b[1]) ** 2 * 0.59 + (a[2] - b[2]) ** 2 * 0.11; if (d < bd) { bd = d; best = n; } }
  return best;
}
const NO_COLOUR = new Set(['phone', 'cup', 'camera', 'towel', 'surfboard', 'shirtless', 'barefoot', 'chain', 'gimbal']);
export function describeWear(look) {
  const W = look.wear; if (!W) return [];
  const out = [];
  for (const slot of SLOTS) {
    const w = W[slot]; if (!w) continue;
    const it = ITEMS[w.id];
    const col = w.v?.print ? (it.label.includes(w.v.print) ? '' : `${w.v.print} `) : w.c?.[0] && !NO_COLOUR.has(w.id) ? colourName(w.c[0]) + ' ' : '';
    out.push((col + it.label.replace(/ \(.*\)$/, '')).trim());
  }
  return out;
}
export { ITEMS, FITS, LEGACY_ITEMS };
