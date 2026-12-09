// fx/dunk/variants.js - the data of the dunk impact (directive 09 s.18-26): tiers, court materials and the Style
// variants. Pure data plus three lookups. Nothing here draws.
//
//   TIERS[tier]            sizes (D), lifetimes, counts and camera strength per tier
//   materialOf(surface)    'court' | 'wood' -> wood, 'concrete' -> concrete, 'stone' | 'forest' | 'grass' -> stone
//   variantFor(style, originStyle, combo)   the Style's look; a borrowed dunk (style 'copycat' + originStyle) keeps the
//                                    origin Style's identity and gets Copycat's gold overlay (gold: true); a stolen one
//                                    (style 'thief' + originStyle) gets the corrupted overlay (corrupt: true); combo =
//                                    a linked partner's Style (Phantom x Star: both waves, own colours, own speeds)
import { GIANT_PALETTES, GIANT_CONFIG, EMPEROR_PAL, COPYCAT_PAL, PHANTOM_PAL } from '../profiles2.js';
import { vol4Variants, upgrades } from './vol4.js';

export const TIER_ORDER = ['ordinary', 'power', 'super', 'ultimate'];
// r = crater radius in D (s.20.3), life = crater life in seconds (s.20.5), frag / deb = large fragments and small debris
// (s.22.1-2), dust / spark = particles, ribbon = impact ribbons (s.22.5), shake px at the dunker, zoom = peak camera zoom,
// frame = impact-frame seconds (s.24.3: 0 = none), shock/shock2 = primary / pressure wave lifetimes (s.21), boom = loudness
export const TIERS = {
  ordinary: { n: 0, r: [1.5, 2.5], life: [3.0, 3.5], frag: [8, 12], deb: [20, 26], dust: [8, 10], spark: [10, 14], ribbon: 0, cracks: [5, 7], shock: [0.18, 0.2], shock2: [0.3, 0.34], shake: 2.2, zoom: 0, frame: 0, boom: 0.6, flash: 0.5, litter: 6 },
  power: { n: 1, r: [2.5, 3.5], life: [3.5, 4.3], frag: [12, 16], deb: [26, 34], dust: [10, 14], spark: [16, 22], ribbon: 2, cracks: [7, 10], shock: [0.22, 0.26], shock2: [0.36, 0.44], shake: 3.6, zoom: 0, frame: 0.03, boom: 0.8, flash: 0.7, litter: 10 },
  super: { n: 2, r: [3.5, 5], life: [4.3, 5.2], frag: [16, 24], deb: [34, 42], dust: [14, 18], spark: [24, 32], ribbon: 4, cracks: [9, 13], shock: [0.26, 0.3], shock2: [0.46, 0.54], shake: 5.2, zoom: 0.06, frame: 0.06, boom: 1.0, flash: 0.9, litter: 16 },
  ultimate: { n: 3, r: [5, 7], life: [5.2, 6.0], frag: [24, 30], deb: [42, 60], dust: [18, 24], spark: [34, 48], ribbon: 7, cracks: [12, 16], shock: [0.3, 0.35], shock2: [0.55, 0.65], shake: 7, zoom: 0.1, frame: 0.09, boom: 1.25, flash: 1, litter: 24 },
};
export const tierOf = (t) => (TIERS[t] ? t : 'ordinary');

// fragment shapes (draw.js fragShape)
export const SH = { SHARD: 0, PLANK: 1, CHIP: 2, HEX: 3, STAR: 4, CARD: 5, LEAF: 6, KNIFE: 7, BLOCK: 8 };

// ---------------------------------------------------------------- court materials (s.20.4)
// depr = the depression's three depth shades (rim to centre), edge / edgeDark = exposed material on the raised rim,
// crack = fracture colour, frag = loose pieces, dust = low cloud, deb = small debris
export const MATERIALS = {
  wood: {
    id: 'wood', depr: ['#6b4220', '#4d2e15', '#2c1a0b'], edge: '#e2b27a', edgeDark: '#8a5a2c', crack: '#1e1108', moss: null,
    frag: ['#c98d52', '#d39a5d', '#a8713c', '#e2b27a', '#6d4520'], shapes: [SH.PLANK, SH.PLANK, SH.SHARD],
    dust: ['#d8b98a', '#b8935e'], deb: ['#c98d52', '#a8713c', '#e2b27a', '#6d4520'], dustMul: 1, litter: null,
  },
  concrete: {
    id: 'concrete', depr: ['#5b5d63', '#43454b', '#232328'], edge: '#b9bcc4', edgeDark: '#6f7279', crack: '#141418', moss: null,
    frag: ['#8e9199', '#a9acb4', '#6f7279', '#cfd2d8', '#4c4e54'], shapes: [SH.SHARD, SH.SHARD, SH.PLANK],
    dust: ['#c4c4c8', '#8f8f93'], deb: ['#8e9199', '#a9acb4', '#cfd2d8'], dustMul: 1.35, litter: null,
  },
  stone: {
    id: 'stone', depr: ['#4d5246', '#363b30', '#1f221b'], edge: '#a9b09a', edgeDark: '#5c6353', crack: '#10120c', moss: '#5f8a3c',
    frag: ['#7d8473', '#98a08a', '#5c6353', '#a9b09a', '#5f8a3c'], shapes: [SH.SHARD, SH.SHARD, SH.PLANK],
    dust: ['#a8a18a', '#7d7863'], deb: ['#7d8473', '#98a08a', '#5f8a3c', '#5c6353'], dustMul: 1.15, litter: ['#6a8f43', '#8aa83c', '#b5832c', '#7a5a2a'],
  },
};
export function materialOf(surface) {
  switch (String(surface || 'court').toLowerCase()) {
    case 'court': case 'wood': case 'hardwood': case 'gym': case 'floor': return MATERIALS.wood;
    case 'concrete': case 'asphalt': case 'street': case 'cement': return MATERIALS.concrete;
    case 'stone': case 'forest': case 'grass': case 'moss': case 'dirt': case 'ground': return MATERIALS.stone;
    default: return MATERIALS.wood;
  }
}

// ---------------------------------------------------------------- Style variants (s.26)
// crack: radial | hex | celestial | lightning | imperial | mirror | thick | air | cobalt | meteor | fracture | devour (crater.js)
//        + the request-14 kinds of cracks4.js (one per vol IV Style, streak for Star, longline for Giant)
// shock: jagged | rings | hex | electric | imperial | mirror | heavy | air | flame | geometric | inward          (waves.js)
// shapeP = share of large fragments in the Style's own shape; glyphs = raster BITMAPS names that fly out (Jackpot)
// frame = the impact frame (bg flash, silhouette colour, speed-line colour); sfx = the audio accent (sfx.js)
const NEUTRAL = {
  id: 'neutral', main: '#cfd6ff', hot: '#ffffff', deep: '#6a6a8a', dark: '#1a1830', alt: '#ffe9a3',
  crack: 'radial', shock: 'jagged', shape: SH.SHARD, shapeP: 0, glyphs: null, sfx: 'neutral',
  frame: { bg: '#f6f0ff', sil: '#14101e', lines: '#14101e' },
  thick: 1, rMul: 1, dustMul: 1, fragMul: 1, sparkMul: 1, fragSize: 1, bass: 1, wobble: 1, energyP: 0.3, ribbonMul: 1, gold: false,
  // request 14 (vol4.js): cp = the crater composition, k4 = the Style's own marks, own = they replace the shared waves,
  // p4 = particle features. null on the variants that predate it (their dunk draws exactly as before)
  cp: null, k4: null, own: false, p4: null,
};
const BASE = {
  neutral: NEUTRAL,
  jackpot: { ...NEUTRAL, id: 'jackpot', main: '#22e978', hot: '#e8fff0', deep: '#087a47', dark: '#04301c', alt: '#ffc84d', crack: 'radial', shock: 'jagged', shape: SH.CHIP, shapeP: 0.45, glyphs: ['spade', 'heart', 'club', 'diamondS', 'seven', 'dollar'], sfx: 'jackpot', frame: { bg: '#fff6c0', sil: '#052414', lines: '#0b6b3a' }, energyP: 0.55, flames: true },
  sniper: { ...NEUTRAL, id: 'sniper', main: '#a1ffdc', hot: '#f4fff9', deep: '#0b9a66', dark: '#06281e', alt: '#36e78c', crack: 'celestial', shock: 'rings', shape: SH.STAR, shapeP: 0.5, sfx: 'sniper', frame: { bg: '#eafff6', sil: '#06281e', lines: '#0b9a66' }, thick: 0.6, wobble: 0.2, energyP: 0.4, star: true },
  lock: { ...NEUTRAL, id: 'lock', main: '#a44dff', hot: '#f6ecff', deep: '#5b28d7', dark: '#1a0b33', alt: '#e2caff', crack: 'hex', shock: 'hex', shape: SH.HEX, shapeP: 0.55, sfx: 'lock', frame: { bg: '#efe0ff', sil: '#1a0b33', lines: '#5b28d7' }, thick: 1.3, bass: 1.3, wobble: 0.3, energyP: 0.3 },
  flash: { ...NEUTRAL, id: 'flash', main: '#ffd52a', hot: '#fffbe0', deep: '#f57d19', dark: '#3a2400', alt: '#ffffff', crack: 'lightning', shock: 'electric', shape: SH.SHARD, shapeP: 0, sfx: 'flash', frame: { bg: '#fffbe0', sil: '#14100a', lines: '#14100a' }, sparkMul: 1.6, wobble: 1.6, energyP: 0.6, bolts: true },
  emperor: { ...NEUTRAL, id: 'emperor', main: '#FF3151', hot: EMPEROR_PAL.white, deep: EMPEROR_PAL.crimson, dark: EMPEROR_PAL.black, alt: EMPEROR_PAL.gold, crack: 'imperial', shock: 'imperial', shape: SH.SHARD, shapeP: 0, sfx: 'emperor', frame: { bg: '#2a0008', sil: '#000000', lines: '#DC153A' }, wobble: 0, sparkMul: 0.8, dustMul: 0.7, energyP: 0.4 },
  copycat: { ...NEUTRAL, id: 'copycat', main: COPYCAT_PAL.gold, hot: COPYCAT_PAL.white, deep: COPYCAT_PAL.amber, dark: '#3a2400', alt: COPYCAT_PAL.pale, crack: 'mirror', shock: 'mirror', shape: SH.SHARD, shapeP: 0.6, sfx: 'copycat', frame: { bg: '#fff1a1', sil: '#2a1a00', lines: '#B87313' }, energyP: 0.4 },
  phantom: { ...NEUTRAL, id: 'phantom', main: PHANTOM_PAL.cyan, hot: PHANTOM_PAL.white, deep: PHANTOM_PAL.deep, dark: '#0d2438', alt: PHANTOM_PAL.ice, crack: 'air', shock: 'air', shape: SH.SHARD, shapeP: 0.3, sfx: 'phantom', frame: { bg: '#e6faff', sil: '#255B8C', lines: '#54D8F1' }, thick: 0.6, wobble: 0.5, energyP: 0.8, mist: true, dust: ['#cfeaf5', '#9fc6d4'] },
};
// volume III (directive 10 s.6.9, 7.6, 8.12, 9.14): ACE Blue Devastation, STAR Meteor Impact, GOLD Black-Gold Fracture,
// THIEF Devour Impact. crackGlow = the energy-crack colour when it differs from main; auraBurst / meteor / coreDark /
// fracture / torn = each one's own air and ground marks (waves.js) and particles (particles.js)
Object.assign(BASE, {
  ace: { ...NEUTRAL, id: 'ace', main: '#387FFF', hot: '#EAF7FF', deep: '#1948D2', dark: '#081634', alt: '#CCEDFF', crack: 'cobalt', shock: 'electric', shape: SH.SHARD, shapeP: 0.2, sfx: 'ace', frame: { bg: '#081634', sil: '#EAF7FF', lines: '#387FFF' }, thick: 1.2, sparkMul: 1.5, wobble: 1.4, energyP: 0.65, bolts: true, auraBurst: true },
  star: { ...NEUTRAL, id: 'star', main: '#FF791B', hot: '#FFF1CF', deep: '#F23839', dark: '#4A1425', alt: '#FFC94A', crackGlow: '#FFC94A', crack: 'meteor', shock: 'flame', shape: SH.SHARD, shapeP: 0.25, sfx: 'star', frame: { bg: '#FFF1CF', sil: '#4A1425', lines: '#F23839' }, rMul: 1.05, dustMul: 1.2, sparkMul: 1.3, energyP: 0.7, ribbonMul: 1.4, flames: true, meteor: true },
  gold: { ...NEUTRAL, id: 'gold', main: '#E4AA24', hot: '#FFF0B5', deep: '#6D4310', dark: '#100E12', alt: '#FFD746', crack: 'fracture', shock: 'geometric', shape: SH.SHARD, shapeP: 0.6, sfx: 'gold', frame: { bg: '#100E12', sil: '#FFD746', lines: '#E4AA24' }, thick: 0.9, wobble: 0.15, energyP: 0.5, sparkMul: 0.9, fragSize: 1.15, coreDark: true, fracture: true },
  thief: { ...NEUTRAL, id: 'thief', main: '#7530A8', hot: '#F2DFEA', deep: '#4E1029', dark: '#100E16', alt: '#B98AD8', crackGlow: '#8B1748', crack: 'devour', shock: 'inward', shape: SH.SHARD, shapeP: 0.3, sfx: 'thief', frame: { bg: '#000000', sil: '#F2DFEA', lines: '#7530A8' }, wobble: 1.1, energyP: 0.45, sparkMul: 0.8, torn: true, dust: ['#3a2a40', '#241a2c'] },
});
// request 14: the 45 Styles vol IV (each its own composition) and the upgrades of Star and Emperor (Giant below)
Object.assign(BASE, vol4Variants(NEUTRAL, SH));
const UP = upgrades(SH);
for (const id of ['star', 'emperor']) BASE[id] = { ...BASE[id], ...UP[id] };
// the stolen overlay (Thief's theft): the origin's look kept whole, dark violet accents on top (fx/corrupt.js)
export const CORRUPT = { col: '#5a2380', hot: '#B98AD8', dark: '#100E16', edge: '#8B1748' };
// a linked dunk's partner (Phantom x Star): the partner's wave in its own colour, at its own speed (never mixed)
export const COMBOS = {
  'star+phantom': { id: 'phantom', col: '#54D8F1', hot: '#e6faff', speed: 1.45, scale: 1.08 },
  'phantom+star': { id: 'star', col: '#FF791B', hot: '#FFF1CF', speed: 0.72, scale: 0.94 },
};
// the GIANT palette follows GIANT_CONFIG.palette ('footage2025' red-magenta by default, 'directive' purple): read live
function giantVariant() {
  const P = GIANT_PALETTES[GIANT_CONFIG.palette] || GIANT_PALETTES.footage2025;
  return {
    ...NEUTRAL, id: 'giant', main: P.main, hot: P.core, deep: P.deep, dark: P.dark, alt: P.light, crack: 'thick', shock: 'heavy', shape: SH.PLANK, shapeP: 0.35, sfx: 'giant',
    frame: { bg: P.dark, sil: P.light, lines: P.main }, thick: 2, rMul: 1.12, dustMul: 2, fragMul: 1.15, fragSize: 1.5, bass: 1.6, wobble: 0.7, energyP: 0.3, sparkMul: 0.7, dust: GIANT_CONFIG.dust, heavy: true,
    ...UP.giant,
  };
}
export const STYLE_IDS = ['neutral', 'jackpot', 'sniper', 'lock', 'flash', 'emperor', 'copycat', 'giant', 'phantom', 'ace', 'star', 'gold', 'thief',
  'chuck', 'clutch', 'quick', 'fetch', 'playmaker', 'izure', 'basketballunc', 'silver', 'perfection', 'chrollo', 'tatlis', 'basketballgod', 'honoredone', 'curseking', 'psychic', 'switcher',
  'ghost', 'cyber', 'spider', 'symbiote', 'rubberman', 'vampire', 'kira', 'scarymonster', 'valentine', 'judgement', 'johnny', 'dealer', 'eclipse', 'genius', 'luka',
  'air', 'king', 'goat', 'alien', 'kingnyc', 'joker', 'referee', 'unclesam', 'lazyworker', 'popstar', 'skarp', 'ninja', 'luh', 'ghoul'];

const cache = new Map();
// a borrowed dunk keeps the origin Style's identity: style 'copycat' with originStyle 'flash' = Flash's variant with
// the gold overlay (never one generic yellow explosion); a stolen one (style 'thief' + originStyle) = the origin's
// variant with the corrupted overlay (corrupt: true). combo = the linked partner's Style ('phantom' on a Star dunk)
export function variantFor(style, originStyle = null, combo = null) {
  const borrowed = style === 'copycat' && originStyle && originStyle !== 'copycat';
  const stolen = style === 'thief' && originStyle && originStyle !== 'thief';
  const id = borrowed || stolen ? originStyle : (originStyle && !BASE[style] ? originStyle : style);
  const cb = combo && COMBOS[`${id}+${combo}`] ? COMBOS[`${id}+${combo}`] : null;
  const key = (id || 'neutral') + (borrowed ? '+gold' : '') + (stolen ? '+corrupt' : '') + (cb ? `+${combo}` : '');
  if (id !== 'giant') { const c = cache.get(key); if (c) return c; }
  const base = id === 'giant' ? giantVariant() : BASE[id] || BASE.neutral;
  let v = borrowed ? { ...base, gold: true, goldCol: COPYCAT_PAL.gold, goldHot: COPYCAT_PAL.white, borrowedFrom: base.id } : base;
  if (stolen) v = { ...base, corrupt: true, goldCol: CORRUPT.col, goldHot: CORRUPT.hot, corruptDark: CORRUPT.dark, corruptEdge: CORRUPT.edge, stolenFrom: base.id };
  if (cb) v = { ...v, combo: cb };
  if (id !== 'giant') cache.set(key, v);
  return v;
}
