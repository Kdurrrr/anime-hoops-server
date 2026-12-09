// fx/corrupt.js - fx3 (directive 10 s.9.2 "copied-ability presentation"): the stolen / corrupted overlay, and each
// Style's signature, the few origin-coloured accents that make a borrowed or stolen move recognisable when its origin
// Style has no fx3 cue handler (the volume I and II Styles' fx.js only draw for their wearer).
//
//   corrupt(base[, { k = 0.4, v2 }])   keeps the stolen effect WHOLE (its own colours and shapes) and adds a dark
//                                      corrupted layer: a dark violet fragmented outline ring, violet-black afterimages,
//                                      black-violet fragments and an inward absorption accent. Never a full recolour.
//     base: an action list (v2.play / fx.play)  -> the same list + corrupted accents
//           an fx2 profile (aura3)               -> a copy: the outline's outer tone darkened toward black-violet (the
//                                                   inner, origin tone kept), broken violet arcs, inward fragments; its
//                                                   reactions and impacts corrupted too
//           a classic aura profile (aura.js)     -> a copy: darker outer outline tone, a violet glint layer
//           a function fn(at, who)               -> fn that also plays the accents through v2
//   CORRUPT_PAL                         the overlay's colours (THIEF's palette)
//   signatureOf(styleId)                a short origin-coloured action list for any of the twelve Styles
//   overlayActs(mode)                   the accents alone: 'stolen' -> corrupted, 'borrowed' -> Copycat's gold
import { defineV, DEFS } from './prims.js';
import { definePreset } from './particles.js';
import { mix } from './raster.js';
import { profile2, goldLayer, GIANT_CONFIG } from './profiles2.js';
import { profile3, defineAll3 } from './profiles3.js';
import { defineMat } from './materials.js';

export const CORRUPT_PAL = { black: '#100E16', violet: '#7530A8', crimson: '#8B1748', edge: '#B98AD8', ghost: '#2a1438', pale: '#F2DFEA' };
const C = CORRUPT_PAL;
let made = false;
function defineAll() {
  if (made) return; made = true;
  defineV('corrupt.ring', { kind: 'fring', gaps: 7, colors: [C.violet, C.crimson, C.black], core: C.edge, life: [0.3, 0.4], size: [0.85, 0.7], sizeCurve: 'easeOut', w: 0.03, spin: [0.5, 1], alpha: 'flickerOut', layer: 'groundAura' });
  defineMat('corrupt.frag', 'tornShadow', { colors: [C.black, C.violet, C.crimson], edge: C.edge, spawn: { kind: 'ring', r: 0.9, z: [0.4, 2] }, attract: 10 });
  defineV('corrupt.absorb', { kind: 'spark', colors: [C.pale, C.edge, C.violet], life: [0.25, 0.45], size: [0.015, 0.03], speed: [0.1, 0.3], spawn: { kind: 'ring', r: 1.0, z: [0.4, 2.2] }, attract: 14, consume: 0.12, blend: 'add', alpha: 'fadeOutSoft', layer: 'air' });
  defineV('corrupt.ghost', { kind: 'afterimage', colors: [C.ghost], life: [0.22, 0.3], alphaMax: 0.8 });
  defineV('corrupt.edge', { kind: 'crack', colors: [C.crimson], dark: C.black, life: [0.4, 0.6], size: [0.4, 0.7], branches: 3, w: 0.02, alpha: 'hold', layer: 'decal' });
  definePreset('corrupt.mote', { shape: 'dot', colors: [C.edge, C.violet, C.black], life: [0.25, 0.5], size: [1, 2], up: [0.2, 0.8], speed: [0.1, 0.4], drag: 1.5, alpha: 'bell' });
  // signature accents of the volume I Styles (their fx.js draw only for their wearer)
  defineMat('sig.flash.bolt', 'lightning', { colors: ['#ffffff', '#fffbe0', '#ffd52a'], len: [0.4, 0.8] });
  defineMat('sig.flash.spark', 'spark', { colors: ['#ffffff', '#ffd52a', '#f57d19'] });
  defineMat('sig.jackpot.spark', 'spark', { colors: ['#e8fff0', '#22e978', '#087a47'] });
  defineV('sig.jackpot.ring', { kind: 'fring', gaps: 6, colors: ['#ffc84d', '#22e978'], life: [0.3, 0.36], size: [0.85, 1], sizeCurve: 'easeOutCubic', w: 0.03, layer: 'groundAura' });
  defineV('sig.sniper.ring', { kind: 'shock', colors: ['#f4fff9', '#a1ffdc', '#0b9a66'], life: [0.3, 0.36], size: [0.85, 1], sizeCurve: 'easeOutCubic', w: 0.02, layer: 'groundAura' });
  defineMat('sig.sniper.spark', 'spark', { colors: ['#f4fff9', '#a1ffdc'] });
  defineV('sig.lock.hex', { kind: 'poly', sides: 6, colors: ['#e2caff', '#a44dff', '#5b28d7'], life: [0.35, 0.45], size: [0.8, 0.95], sizeCurve: 'easeOut', w: 0.025, alpha: 'fadeOut', layer: 'groundAura' });
  defineMat('sig.lock.spark', 'spark', { colors: ['#f6ecff', '#a44dff'] });
  defineMat('sig.emperor.glint', 'glint', { colors: ['#FFF1F2', '#FF3151', '#DC153A'] });
}

// the volume III Styles' signatures use their own defs; volume II's come from profiles2 (defined on first use)
export function signatureOf(style) {
  defineAll(); defineAll3();
  switch (style) {
    case 'flash': return [{ v: 'sig.flash.bolt', n: 3, z: 0.8 }, { v: 'sig.flash.spark', n: 8, z: 1 }];
    case 'jackpot': return [{ v: 'sig.jackpot.ring' }, { v: 'sig.jackpot.spark', n: 8, z: 1 }];
    case 'sniper': return [{ v: 'sig.sniper.ring' }, { v: 'sig.sniper.spark', n: 6, z: 1.5 }];
    case 'lock': return [{ v: 'sig.lock.hex' }, { v: 'sig.lock.spark', n: 6, z: 1 }];
    case 'emperor': profile2('emperor'); return [{ v: 'emperor.slash', n: 3, dir: 'with', spread: 0.6, z: 1.4 }, { v: 'emperor.frag', n: 6, z: 1.4 }, { v: 'sig.emperor.glint', n: 1, dir: 0, z: 3.4 }, { v: 'sig.emperor.glint', n: 1, dir: Math.PI, z: 3.4 }];
    case 'copycat': profile2('copycat'); return [{ v: 'copycat.ring', scale: 0.8 }, { v: 'copycat.mirror', n: 6, z: 1.2 }];
    case 'giant': { profile2('giant'); const k = `giant.${GIANT_CONFIG.palette}`; return [{ v: `${k}.press`, scale: 0.8 }, { v: `${k}.dust`, n: 4 }]; }
    case 'phantom': profile2('phantom'); return [{ v: 'phantom.ring' }, { v: 'phantom.mote', n: 4, z: 1.5 }, { v: 'phantom.mist', n: 2, z: 0.6 }];
    case 'ace': profile3('ace'); return [{ v: 'ace.bolt', n: 3, z: 0.8 }, { v: 'ace.spark', n: 8, z: 1 }, { v: 'ace.ring', scale: 0.8 }];
    case 'star': profile3('star'); return [{ v: 'star.ring', scale: 0.8 }, { v: 'star.ember', n: 10, z: 1 }, { v: 'star.flame', n: 4 }];
    case 'gold': profile3('gold'); return [{ v: 'gold.ring', scale: 0.8 }, { v: 'gold.shard', n: 6, z: 1 }, { v: 'gold.metal', n: 2, z: 1.5 }];
    case 'thief': profile3('thief'); return [{ v: 'thief.collapse', scale: 0.7 }, { v: 'thief.torn', n: 6, z: 1.2 }];
    default: return [];
  }
}

const accents = (k) => {
  const n = (x) => Math.max(1, Math.round((x * k) / 0.4));
  return [{ v: 'corrupt.ring', at: 0.03 }, { v: 'corrupt.frag', n: n(5) }, { v: 'corrupt.absorb', n: n(6) }, { v: 'corrupt.ghost', n: 1, at: 0.05 }, { v: 'corrupt.edge', scale: 0.7, chance: 0.6 }];
};
export function overlayActs(mode, k = 0.4) {
  defineAll();
  if (mode === 'stolen') return accents(k);
  if (mode === 'borrowed') return goldLayer([], { k: Math.min(0.35, k) });
  return [];
}

export function corrupt(base, { k = 0.4, v2 = null } = {}) {
  defineAll();
  if (!base || base.__corrupt) return base;
  const acts = accents(k);
  if (Array.isArray(base)) { const out = base.concat(acts); out.__corrupt = true; return out; }
  if (typeof base === 'function') {
    const f = (at, who, ...rest) => { const r = base(at, who, ...rest); if (v2 && at) v2.play(acts, at, who); return r; };
    f.__corrupt = true; return f;
  }
  if (base.comps) {                                           // an fx2 profile
    const out = { ...base, id: `${base.id}+corrupt`, __corrupt: true };
    if (base.base && base.base.outline) out.base = { ...base.base, outline: { ...base.base.outline, cols: [mix(base.base.outline.cols[0], C.black, 0.6), base.base.outline.cols[1]] } };
    out.comps = base.comps.concat([
      { type: 'arcs', n: 3, r: [0.95, 1.2], span: [0.3, 0.6], spin: -0.12, w: 0.02, cols: [C.violet, C.crimson, C.black], alpha: [0.3, 0.8 * k / 0.4] },
      { type: 'emit', def: 'corrupt.frag', rate: [0.5, 5 * k / 0.4], at: 'ring', r: 1.0, z: [0.4, 2] },
      { type: 'emit', def: 'corrupt.absorb', rate: [1, 8 * k / 0.4], at: 'ring', r: 1.1, z: [0.4, 2.2] },
    ]);
    if (base.react) { out.react = {}; for (const [kk, v] of Object.entries(base.react)) out.react[kk] = corrupt(v, { k: k * 0.6 }); }
    if (base.impacts) { out.impacts = {}; for (const [kk, v] of Object.entries(base.impacts)) out.impacts[kk] = corrupt(v, { k }); }
    return out;
  }
  // a classic aura profile (aura.js)
  const out = { ...base, id: `${base.id || 'aura'}+corrupt`, __corrupt: true };
  out.particles = (base.particles || []).concat([{ preset: 'corrupt.mote', rate: [0.5, 4 * k / 0.4], at: 'body', layer: 'body' }]);
  if (base.outline) out.outline = { ...base.outline, cols: [mix(base.outline.cols[0], C.black, 0.6), base.outline.cols[1]] };
  if (base.react) {
    out.react = {};
    const extra = [{ burst: 'corrupt.mote', n: 5 }, { ring: { kind: 'circle', r0: 0.4, r1: 2, life: 0.3, w: 1, cols: [C.edge, C.violet] }, at: 0.03 }];
    for (const [kk, v] of Object.entries(base.react)) out.react[kk] = (Array.isArray(v) ? v : [v]).concat(extra);
  }
  return out;
}
export const corruptDefined = () => { defineAll(); return DEFS.has('corrupt.ring'); };
