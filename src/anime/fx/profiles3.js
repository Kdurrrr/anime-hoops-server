// fx3 profiles for Styles volume III (directive 10 s.5, 6.2, 7.2, 8.2, 9.2 and each ability's VFX paragraph): ACE,
// STAR, GOLD, THIEF, their awakened forms and the Zone looks. Plain data on top of fx2 (aura3.js components,
// prims.js primitives, materials.js materials) plus a `motion` block that v3.js drives from the athlete's real motion.
// The directive's palettes and particle numbers are art direction (evidence tag: adaptation).
//
//   ACE    wild, irregular cobalt flame tongues that bend and stretch hard backward, secondary short blue lightning,
//          irregular arcs, short floor cracks; tears into fragments on a direction change; 'ribbon' trail
//   STAR   red-orange meteor fire with a golden core, embers that fall, dark red smoke, rare cosmic star fragments;
//          on a jump the fire elongates and embers rain, on the way down it compresses into a meteor envelope;
//          'flame' trail that keeps its height
//   GOLD   black and gold, controlled: angular (geometric) tongues, broken gold arcs, precise frames, black shadow
//          particles, metallic glints; black silhouette afterimages on direction changes; 'blade' trail
//   THIEF  near-black / violet / crimson flames, alpha blended (dark), whose particles are PULLED INWARD and consumed;
//          torn shadow slivers, broken chain-like rings, inward-curving ribbons; 'torn' trail; the stolen Style's
//          colour comes in through setAccents
// Awakened (s.6.2: complexity and stretch before counts): longer, more bent, more stretched tongues, extra layers,
// lower motion thresholds and bigger motion reactions; emission rates at most x1.2.
//
//   profile3(id)          'ace' 'aceAwake' 'star' 'starAwake' 'gold' 'goldAwake' 'thief' 'thiefAwake', a Zone look
//                         ('zone.streetDribbler' 'zone.formless' 'zone.animalistic' 'zone.animalisticStar'
//                         'zone.goldVision' 'zone.devour') or a frozen Zone ability id ('gold.vision' ...); cached
//   PAL3[id]              the palettes;  ACCENT3[id] each Style's accent (Copycat prisms, Thief's stolen colour)
//   impacts               every profile's choreography lists (v2.impact / v3.cue): docs/anime/fx.md s.17
import { defineV } from './prims.js';
import { defineMat } from './materials.js';

// ---------------------------------------------------------------- palettes (directive s.6.2, 7.2, 8.2, 9.2, 7.12)
export const ACE_PAL = { cobalt: '#1948D2', blue: '#387FFF', cyan: '#CCEDFF', navy: '#081634', indigo: '#252063', core: '#EAF7FF' };
export const STAR_PAL = { red: '#F23839', orange: '#FF791B', gold: '#FFC94A', white: '#FFF1CF', maroon: '#4A1425', space: '#21162F' };
export const GOLD_PAL = { gold: '#E4AA24', yellow: '#FFD746', cream: '#FFF0B5', bronze: '#6D4310', black: '#100E12', amber: '#F6A61B' };
export const THIEF_PAL = { black: '#100E16', burgundy: '#4E1029', crimson: '#8B1748', violet: '#7530A8', pale: '#F2DFEA', edge: '#B98AD8' };
export const ANIMAL_PAL = { white: '#F6FFE0', lime: '#C8E04A', green: '#5FCB3A', gold: '#E8C547', purple: '#5B2A86', dark: '#2A1240' };
export const PAL3 = { ace: ACE_PAL, star: STAR_PAL, gold: GOLD_PAL, thief: THIEF_PAL, animalistic: ANIMAL_PAL };
export const ACCENT3 = { ace: ACE_PAL.blue, star: STAR_PAL.orange, gold: GOLD_PAL.gold, thief: THIEF_PAL.violet };
export const PROFILE3_IDS = ['ace', 'star', 'gold', 'thief'];
export const ZONE3_IDS = ['zone.streetDribbler', 'zone.formless', 'zone.animalistic', 'zone.animalisticStar', 'zone.goldVision', 'zone.devour'];
// the frozen Zone ability ids -> the look (a Style's fx.js may pass either)
export const ZONE_LOOK = { 'ace.streetDribbler': 'zone.streetDribbler', 'ace.formless': 'zone.formless', 'star.animalistic': 'zone.animalistic', 'gold.vision': 'zone.goldVision', 'thief.devour': 'zone.devour' };

const A = ACE_PAL, S = STAR_PAL, G = GOLD_PAL, T = THIEF_PAL, N = ANIMAL_PAL;
const HEAD = 3.4, CHEST = 2.6, HAND = 1.9;           // heights in D (a 1.7 ft D: head ~5.8 ft, chest ~4.5, hands ~3.2)
let made = false;
function defineAll() {
  if (made) return; made = true;
  // ---- ACE: dense, violent, irregular; blue lightning secondary to the flame
  defineMat('ace.spark', 'spark', { colors: [A.core, A.cyan, A.blue], speed: [2, 5] });
  defineMat('ace.flame', 'fire', { colors: [A.cyan, A.blue, A.cobalt, A.indigo], inherit: -0.55, turb: 2.2, turbFreq: 4.5, curl: 1.6 });
  defineMat('ace.ribbon', 'fire', { colors: [A.blue, A.cobalt, A.navy], size: [0.08, 0.14], life: [0.3, 0.55], up: [0.6, 1.4], inherit: -0.7, turb: 0.9, turbFreq: 2, blend: 'alpha', alpha: 'heavy', layer: 'lower' });
  defineMat('ace.bolt', 'lightning', { colors: [A.core, A.blue, A.cobalt], len: [0.2, 0.45] });
  defineMat('ace.boltLong', 'lightning', { colors: [A.core, A.blue], len: [0.6, 1.1], life: [0.05, 0.09], w: 0.016, branches: 2, essential: true });
  defineMat('ace.converge', 'tornShadow', { colors: [A.cyan, A.blue, A.cobalt], spawn: { kind: 'ring', r: 0.9, z: [0.8, 1.6] }, attract: 14, consume: 0.12, life: [0.18, 0.35] });
  defineMat('ace.glint', 'glint', { colors: [A.core, A.cyan, A.blue] });
  defineMat('ace.streak', 'streak', { colors: [A.core, A.cyan, A.blue] });
  defineV('ace.tear', { kind: 'shard', colors: [A.cyan, A.blue, A.cobalt, A.navy], edge: A.core, life: [0.15, 0.35], lifeDist: 'short', size: [0.05, 0.11], aspect: [0.15, 0.3], speed: [2, 4.5], up: [0.2, 0.8], alignVel: true, drag: 3, alpha: 'flickerOut', layer: 'air', vary: 0.7 });
  defineV('ace.crack', { kind: 'crack', colors: [A.blue], dark: A.navy, life: [0.25, 0.4], size: [0.3, 0.6], branches: 3, w: 0.02, alpha: 'fadeOutFast', layer: 'decal' });
  defineV('ace.ring', { kind: 'shock', colors: [A.core, A.cyan, A.blue], core: A.core, life: [0.18, 0.24], size: [0.75, 0.9], sizeCurve: 'easeOutCubic', w: 0.03, layer: 'groundAura', alpha: 'fadeOut' });
  defineV('ace.press', { kind: 'fring', gaps: 5, colors: [A.cobalt, A.indigo, A.navy], core: A.cyan, life: [0.28, 0.34], size: [0.9, 1.1], sizeCurve: 'easeOut', w: 0.05, layer: 'groundAura', alpha: 'fadeOut' });
  defineV('ace.shock', { kind: 'shock', colors: [A.core, A.blue, A.cobalt], core: A.core, life: [0.45, 0.55], size: [3.2, 4.2], sizeCurve: 'easeOutCubic', w: 0.14, fill: true, alpha: 'fadeOut', layer: 'groundAura', cine: true });
  defineV('ace.flash', { kind: 'flare', colors: [A.core, A.cyan], core: '#ffffff', life: [0.1, 0.14], size: [0.35, 0.45], alpha: 'spikeFade', blend: 'add', flash: true, layer: 'air' });
  defineV('ace.ghost', { kind: 'afterimage', colors: [A.cobalt], life: [0.22, 0.3], alphaMax: 0.75 });
  defineV('ace.ghostDark', { kind: 'afterimage', colors: [A.navy], life: [0.12, 0.16], alphaMax: 0.9 });

  // ---- STAR: meteor fire, golden core, embers that fall, cosmic fragments
  defineMat('star.ember', 'ember', { colors: [S.white, S.gold, S.orange, S.red] });
  defineMat('star.flame', 'fire', { colors: [S.white, S.gold, S.orange, S.red, S.maroon], up: [2, 3.8], inherit: -0.45, life: [0.15, 0.4] });
  defineMat('star.plasma', 'fire', { colors: [S.gold, S.orange, S.red], dir: 'tangent', speed: [0.8, 1.6], up: [0.3, 0.9], turb: 2.4, turbFreq: 2.2, life: [0.25, 0.45], spawn: { kind: 'ring', r: 0.55, z: [0.6, 2] } });
  defineMat('star.smoke', 'smoke', { colors: [S.maroon, '#2a0f18'], alphaMax: 0.4, layer: 'lower' });
  defineMat('star.frag', 'starFrag', { colors: [S.white, S.gold] });
  defineMat('star.fall', 'ember', { colors: [S.white, S.gold, S.orange], up: [0, 0.4], gravity: 7, life: [0.3, 0.6] });
  defineMat('star.glass', 'glass', { colors: ['#ffffff', S.white, '#d8ecff'], edge: '#ffffff' });
  defineMat('star.streak', 'streak', { colors: [S.white, S.gold, S.orange] });
  defineMat('star.dust', 'dust', { colors: ['#c9b08a', '#8f7a5c'] });
  defineV('star.flare', { kind: 'dspark', colors: [S.white, S.gold, S.orange], life: [0.12, 0.25], size: [0.03, 0.05], speed: [0.2, 0.8], up: [6, 10], drag: 2, stretch: 0.05, alpha: 'spikeFade', blend: 'add', layer: 'air' });
  defineV('star.envelope', { kind: 'fring', gaps: 7, colors: [S.white, S.gold, S.orange], core: S.white, life: [0.12, 0.18], size: [0.75, 0.55], sizeCurve: 'easeOut', w: 0.04, squash: 1, alpha: 'fadeOut', layer: 'air', blend: 'add' });
  defineV('star.groundStreak', { kind: 'streak', colors: [S.gold, S.orange, S.red], life: [0.1, 0.2], len: [0.4, 0.8], speed: [3, 6], dir: 'back', spread: 0.5, alpha: 'fadeOut', blend: 'add', layer: 'groundAura' });
  defineV('star.meteorMark', { kind: 'arc', colors: [S.orange, S.red, S.maroon], life: [0.35, 0.6], size: [0.6, 0.9], w: 0.03, span: 1.3, spin: [0.5, 1.2], alpha: 'fadeOut', layer: 'groundAura' });
  defineV('star.press', { kind: 'shock', colors: [S.red, S.maroon], core: S.orange, life: [0.3, 0.36], size: [1, 1.2], sizeCurve: 'easeOut', w: 0.06, fill: true, alpha: 'fadeOut', layer: 'groundAura' });
  defineV('star.pulse', { kind: 'shock', colors: [S.white, S.gold, S.orange, S.red], core: S.white, life: [0.3, 0.38], size: [1.6, 2], sizeCurve: 'easeOutCubic', w: 0.1, fill: true, alpha: 'fadeOut', layer: 'groundAura' });
  defineV('star.shock', { kind: 'shock', colors: [S.white, S.gold, S.orange, S.red], core: S.white, life: [0.5, 0.6], size: [3.5, 4.5], sizeCurve: 'easeOutCubic', w: 0.16, fill: true, alpha: 'fadeOut', layer: 'groundAura', cine: true });
  defineV('star.ring', { kind: 'shock', colors: [S.gold, S.orange, S.red], core: S.white, life: [0.3, 0.36], size: [0.8, 1], sizeCurve: 'easeOutCubic', w: 0.04, alpha: 'fadeOut', layer: 'groundAura' });
  defineV('star.crack', { kind: 'crack', colors: [S.gold], dark: S.maroon, life: [0.6, 1.0], size: [0.6, 1.1], branches: 4, w: 0.03, alpha: 'hold', layer: 'decal' });
  defineV('star.debris', { kind: 'debris', colors: [S.orange], dark: S.maroon, life: [0.7, 1.2], size: [0.05, 0.1], speed: [1, 2.6], dir: 'radial', up: [2, 4], gravity: 9, floor: 'bounce', spin: [3, 8], alpha: 'hold', layer: 'air', vary: 0.6 });
  defineV('star.flash', { kind: 'flare', colors: [S.white, S.gold], core: '#ffffff', life: [0.12, 0.16], size: [0.4, 0.55], alpha: 'spikeFade', blend: 'add', flash: true, layer: 'air' });
  defineV('star.ripple', { kind: 'shock', colors: ['#ffffff', S.white, S.gold], core: '#ffffff', life: [0.22, 0.28], size: [0.9, 1.1], sizeCurve: 'easeOutCubic', w: 0.03, squash: 1, alpha: 'fadeOut', layer: 'air', essential: true });
  defineV('star.wrap', { kind: 'ribbon', colors: [S.white, S.gold, S.red], life: [0.2, 0.32], size: [0.04, 0.07], speed: [2, 3], dir: 'tangent', spawn: { kind: 'ring', r: 0.3 }, attract: 10, drag: 1, blend: 'add', alpha: 'fadeOut', layer: 'air' });
  defineV('star.ghost', { kind: 'afterimage', colors: [S.red], life: [0.25, 0.35], alphaMax: 0.7 });

  // ---- GOLD: sharp, dark, controlled; thin lines, angular shards, black silhouettes
  defineMat('gold.shard', 'goldShard', { colors: [G.cream, G.yellow, G.gold, G.amber], edge: '#ffffff', core: '#ffffff' });
  defineMat('gold.flame', 'fire', { colors: [G.cream, G.yellow, G.gold, G.bronze], turb: 0.6, curl: 0.4, noise: 0.01, inherit: -0.25, life: [0.2, 0.42] });
  defineMat('gold.shadow', 'smoke', { colors: [G.black, '#241a10'], up: [0.1, 0.3], alphaMax: 0.55, layer: 'lower', curl: 0.3 });
  defineMat('gold.line', 'streak', { colors: [G.cream, G.yellow, G.gold], life: [0.2, 0.4], len: [0.5, 0.9], speed: [1, 2], dir: 'back', spread: 0.15, layer: 'air' });
  defineMat('gold.diag', 'streak', { colors: [G.yellow, G.gold], life: [0.08, 0.16], len: [0.3, 0.5], speed: [3, 5], dir: 'random', layer: 'air' });
  defineMat('gold.glint', 'glint', { colors: ['#ffffff', G.cream, G.yellow] });
  defineMat('gold.slash', 'streak', { colors: ['#ffffff', G.yellow, G.gold], life: [0.1, 0.16], len: [1.6, 2.4], speed: [14, 20], spread: 0.12, essential: true });
  defineV('gold.converge', { kind: 'streak', colors: [G.cream, G.gold], life: [0.12, 0.2], len: [0.3, 0.5], speed: [-4, -3], dir: 'radial', spawn: { kind: 'ring', r: 0.8 }, alpha: 'spikeFade', blend: 'add', layer: 'air' });
  defineV('gold.metal', { kind: 'spark', colors: ['#ffffff', G.cream], core: '#ffffff', life: [0.08, 0.14], size: [0.03, 0.05], alpha: 'spike', blend: 'add', layer: 'bodyAura' });
  defineV('gold.ring', { kind: 'fring', gaps: 6, colors: [G.cream, G.yellow, G.gold], core: '#ffffff', life: [0.3, 0.36], size: [0.9, 1.05], sizeCurve: 'easeOutCubic', w: 0.02, alpha: 'fadeOut', layer: 'groundAura' });
  defineV('gold.frac', { kind: 'fring', gaps: 4, colors: [G.gold, G.bronze], core: G.yellow, life: [0.35, 0.45], size: [0.7, 0.8], sizeCurve: 'easeOut', w: 0.04, alpha: 'holdIn', layer: 'groundAura' });
  defineV('gold.frame', { kind: 'poly', sides: 6, colors: [G.yellow, G.gold], life: [0.3, 0.45], size: [0.9, 1.1], sizeCurve: 'easeOut', spin: [0.4, 0.8], w: 0.015, alpha: 'fadeOut', layer: 'groundAura' });
  defineV('gold.press', { kind: 'shock', colors: [G.gold, G.bronze, G.black], core: G.yellow, life: [0.3, 0.36], size: [1, 1.2], sizeCurve: 'easeOut', w: 0.05, fill: true, alpha: 'fadeOut', layer: 'groundAura' });
  defineV('gold.shock', { kind: 'shock', colors: [G.cream, G.yellow, G.gold], core: '#ffffff', life: [0.45, 0.55], size: [3, 3.8], sizeCurve: 'easeOutCubic', w: 0.06, alpha: 'fadeOut', layer: 'groundAura', cine: true });
  defineV('gold.beam', { kind: 'beam', colors: [G.cream, G.gold], core: '#ffffff', life: [0.12, 0.16], size: [0.03, 0.04], sizeCurve: 'fadeOut', alpha: 'fadeOutFast', blend: 'add', layer: 'air', essential: true });
  defineV('gold.flash', { kind: 'flare', colors: ['#ffffff', G.yellow], core: '#ffffff', life: [0.08, 0.12], size: [0.25, 0.32], alpha: 'spikeFade', blend: 'add', flash: true, layer: 'air' });
  defineV('gold.absorb', { kind: 'spark', colors: ['#ffffff', G.cream, G.yellow], life: [0.2, 0.35], size: [0.02, 0.04], speed: [0.2, 0.6], spawn: { kind: 'ring', r: 0.7 }, attract: 16, consume: 0.08, blend: 'add', alpha: 'fadeOutSoft', layer: 'air' });
  defineV('gold.ghost', { kind: 'afterimage', colors: [G.black], life: [0.25, 0.35], alphaMax: 0.85 });

  // ---- THIEF: dark flames that pull inward, torn shadows, broken chains (alpha blended: dark can't be additive)
  defineMat('thief.flame', 'fire', { colors: [T.edge, T.violet, T.crimson, T.burgundy, T.black], blend: 'alpha', attract: 3, inherit: -0.2, up: [1, 2], turb: 1.8, turbFreq: 5 });
  defineMat('thief.shadow', 'shadow', { colors: [T.black, T.burgundy, T.violet] });
  defineMat('thief.torn', 'tornShadow', { colors: [T.black, T.burgundy, T.crimson], edge: T.edge });
  defineMat('thief.flick', 'tornShadow', { colors: [T.violet, T.crimson, T.black], attract: 0, speed: [0.6, 1.6], life: [0.1, 0.25], dir: 'radial' });
  defineMat('thief.streak', 'streak', { colors: [T.pale, T.crimson, T.burgundy] });
  defineV('thief.mote', { kind: 'spark', colors: [T.pale, T.edge, T.violet], life: [0.3, 0.55], size: [0.015, 0.03], speed: [0.1, 0.3], attract: 12, consume: 0.15, blend: 'add', alpha: 'fadeOutSoft', layer: 'air', vary: 0.5 });
  defineV('thief.stolen', { kind: 'spark', colors: [T.edge, T.violet], life: [0.3, 0.5], size: [0.02, 0.035], speed: [0.1, 0.3], attract: 14, consume: 0.15, blend: 'add', alpha: 'bell', layer: 'air' });
  defineV('thief.ribbon', { kind: 'ribbon', colors: [T.edge, T.violet, T.crimson, T.burgundy], life: [0.3, 0.5], size: [0.04, 0.07], speed: [1.2, 2], dir: 'tangent', attract: 8, consume: 0.15, drag: 0.6, alpha: 'fadeOut', layer: 'air' });
  defineV('thief.chain', { kind: 'fring', gaps: 9, colors: [T.violet, T.crimson, T.burgundy], core: T.edge, life: [0.4, 0.55], size: [0.85, 0.7], sizeCurve: 'easeOut', w: 0.025, spin: [0.6, 1.2], alpha: 'flickerOut', layer: 'groundAura' });
  defineV('thief.ring', { kind: 'shock', colors: [T.pale, T.violet, T.burgundy], core: T.pale, life: [0.3, 0.36], size: [1, 1.2], sizeCurve: 'easeOut', w: 0.05, fill: true, alpha: 'fadeOut', layer: 'groundAura' });
  defineV('thief.collapse', { kind: 'shock', colors: [T.edge, T.violet, T.burgundy], core: T.pale, life: [0.25, 0.3], size: [1.4, 1.6], sizeCurve: [[0, 1], [1, 0.15]], w: 0.04, alpha: 'fadeIn', layer: 'groundAura' });
  defineV('thief.field', { kind: 'shock', colors: [T.black, T.burgundy], core: T.violet, life: [0.6, 0.7], size: [3.2, 3.6], sizeCurve: 'easeOut', w: 0.06, fill: true, alpha: 'heavy', layer: 'groundAura', cine: true });
  defineV('thief.thread', { kind: 'beam', colors: [T.crimson, T.burgundy], core: T.violet, life: [0.35, 0.5], size: [0.02, 0.03], alpha: 'holdIn', layer: 'air', essential: true });
  defineV('thief.core', { kind: 'flare', colors: [T.pale, T.edge], core: '#ffffff', life: [0.1, 0.14], size: [0.3, 0.4], alpha: 'spikeFade', blend: 'add', flash: true, layer: 'air' });
  defineV('thief.frag', { kind: 'shard', colors: [T.violet, T.crimson, T.black], edge: T.edge, life: [0.25, 0.45], size: [0.05, 0.1], aspect: [0.3, 0.5], speed: [2, 4], up: [0.2, 0.8], spin: [3, 7], drag: 2.5, alpha: 'hold', layer: 'air' });
  defineV('thief.ghost', { kind: 'afterimage', colors: ['#2a1438'], life: [0.25, 0.35], alphaMax: 0.8 });
  defineV('thief.smear', { kind: 'smear', colors: [T.violet, T.burgundy, T.black], life: [0.18, 0.26], size: [0.25, 0.35], len: [0.6, 1], stretch: 0.03, alphaMax: 0.7, alpha: 'fadeOut', layer: 'lower' });

  // ---- Zones
  defineMat('zone.sd.spark', 'spark', { colors: [A.core, A.blue, A.cobalt], speed: [1, 2.5], size: [0.012, 0.03], life: [0.06, 0.18] });
  defineMat('zone.sd.bolt', 'lightning', { colors: [A.cyan, A.blue], len: [0.12, 0.25] });
  defineMat('zone.fm.flame', 'fire', { colors: [A.cyan, A.blue, A.cobalt, A.navy], size: [0.03, 0.06], up: [0.6, 1.4], turb: 2.6, turbFreq: 6, curl: 2, life: [0.12, 0.3] });
  defineMat('zone.an.flame', 'fire', { colors: [N.white, N.lime, N.gold, N.green, N.purple], up: [1.8, 3], turb: 1.6, life: [0.2, 0.45] });
  defineMat('zone.an.spark', 'spark', { colors: [N.white, N.lime, N.gold], speed: [1.5, 3.5] });
  defineMat('zone.an.dust', 'dust', { colors: ['#c9b08a', '#8f7a5c'], life: [0.4, 0.8] });
  defineV('zone.an.claw', { kind: 'streak', colors: [N.white, N.lime, N.green], life: [0.12, 0.2], len: [0.5, 0.8], speed: [4, 6], dir: 'back', spread: 0.35, alpha: 'spikeFade', blend: 'add', layer: 'groundAura' });
  defineV('zone.an.ring', { kind: 'fring', gaps: 5, colors: [N.lime, N.green, N.purple], core: N.white, life: [0.25, 0.3], size: [0.8, 0.95], sizeCurve: 'easeOutCubic', w: 0.04, alpha: 'fadeOut', layer: 'groundAura' });
  defineV('zone.gv.ring', { kind: 'fring', gaps: 8, colors: [G.cream, G.gold], core: '#ffffff', life: [0.3, 0.4], size: [0.7, 0.85], sizeCurve: 'easeOutCubic', w: 0.015, alpha: 'fadeOut', layer: 'groundAura', essential: true });
  defineV('zone.dv.mark', { kind: 'fring', gaps: 5, colors: [T.violet, T.burgundy], core: T.edge, life: [0.5, 0.6], size: [0.5, 0.45], w: 0.02, spin: [0.8, 1.2], alpha: 'holdIn', layer: 'groundAura', essential: true });
}

// ---------------------------------------------------------------- the four Style profiles
function aceProfile() {
  return {
    id: 'ace', blend: 4, restrain: 1.1, style: 'ace', palette: A,
    clocks: { fast: 14, med: 2.2, slow: 0.14, slowDepth: 0.18, expand: 0.14 },
    base: {
      outline: { cols: [A.navy, A.blue], thick: [0.3, 0.8], pulse: 1.6, protrude: [1, 5], alpha: [0.5, 1], add: true },
      tongues: [
        { variant: 'flame', rate: [3, 12], max: [2, 7], len: [1.0, 2.0], w: [1, 3], life: [0.18, 0.4], cols: [A.cyan, A.blue, A.cobalt], rise: 0.9, bend: 2.6, spread: 0.9, curl: 1.6, stretch: 0.6, h: [0.4, 0.95], front: 0.5 },
        { variant: 'electric', rate: [0, 4], max: [0, 3], len: [0.5, 1.0], w: [1, 1], life: [0.05, 0.1], cols: [A.core, A.blue, A.indigo], h: [0.5, 0.9], front: 0.4 },
      ],
      light: { col: A.cobalt, r: [1, 2], k: [0.1, 0.35] },
    },
    comps: [
      { type: 'pressureDisc', r: [0.6, 0.95], col: A.navy, col2: A.indigo, density: [0.3, 0.65] },
      { type: 'arcs', n: 3, r: [0.55, 0.9], span: [0.6, 1.2], spin: 0.25, w: 0.03, cols: [A.blue, A.cobalt, A.cyan], alpha: [0.5, 1] },
      { type: 'marks', n: 6, r: [0.45, 0.7], len: 0.12, spin: 0.15, col: A.cobalt, shape: 'tick', detail: 0.6 },
      { type: 'emit', def: 'ace.spark', rate: [8, 45], at: 'shoulders', clock: 'fast' },
      { type: 'emit', def: 'ace.flame', rate: [4, 18], at: 'body', clock: 'med', speedRate: 1.2 },
      { type: 'emit', def: 'ace.bolt', rate: [2, 10], at: 'ring', r: 0.6, z: [0.8, 3], clock: 'fast' },
      { type: 'emit', def: 'ace.crack', rate: [0.5, 4], at: 'feet', clock: 'fast', detail: 0.5 },
      { type: 'emit', def: 'ace.tear', rate: [0, 5], at: 'body', minK: 0.5, clock: 'fast' },
    ],
    trail: { style: 'ribbon', joint: 'body', cols: [A.cyan, A.blue, A.cobalt, A.navy], core: A.core, width: 0.28, life: 0.26, minSpeed: 3, maxSpeed: 10, k: [0.3, 1] },
    // v3.js: accel = speeding up (ft/s^2), tear = heading change (rad/s) at speed, rise / descend = vertical speed
    motion: {
      accel: { thr: 22, every: 0.08, acts: [{ v: 'ace.flame', n: 3, dir: 'back', spread: 0.5, speed: 2 }, { v: 'ace.ribbon', n: 1, dir: 'back' }] },
      tear: { thr: 2.4, minSpeed: 8, every: 0.14, acts: [{ v: 'ace.tear', n: 6, dir: 'with', spread: 2.4, z: 1.6 }, { v: 'ace.bolt', n: 2, z: 1.4 }] },
    },
    react: {
      footPlant: [{ v: 'ace.crack', scale: 0.6, chance: 0.6 }, { v: 'ace.spark', n: 3, dir: 'back', spread: 1 }],
      hardStop: [{ v: 'ace.press' }, { v: 'ace.bolt', n: 3, z: 0.4 }, { v: 'ace.tear', n: 5, dir: 'with', spread: 1.6, z: 1.5 }],
      takeoff: [{ v: 'ace.ring', scale: 0.7 }],
      land: [{ v: 'ace.ring' }, { v: 'ace.crack' }],
      dribble: [{ v: 'ace.spark', n: 3, z: 0.3 }],
    },
    impacts: {
      // Athletic Drive (s.6.3)
      driveStart: [{ v: 'ace.press', scale: 0.6 }, { v: 'ace.bolt', n: 3, z: 0.3 }, { v: 'ace.converge', n: 8 }],
      firstStep: [{ v: 'ace.ring' }, { v: 'ace.spark', n: 15, dir: 'with', spread: 0.6, speed: 1.6, z: 0.3 }, { v: 'ace.crack' }, { v: 'ace.ghostDark', n: 1 }, { impact: { dur: 0.04, who: 'self', silCol: A.navy } }],
      drive: [{ v: 'ace.ghost', n: 1 }, { v: 'ace.flame', n: 4, dir: 'back', spread: 0.6 }, { v: 'ace.bolt', n: 2, z: 0.6 }],
      ankle: [{ v: 'ace.press', scale: 0.9 }, { v: 'ace.tear', n: 8, z: 1 }, { v: 'ace.streak', n: 5, dir: 'random', z: 1.4 }, { impact: { dur: 0.05, bg: A.navy, who: 'self', silCol: A.blue, lines: { n: 16, col: A.cyan, inner: 0.35 } } }, { shake: 1.5 }],
      // Instinct Dash (s.6.4): the "eye-like highlight" is a thin horizontal glint
      instinctPrep: [{ v: 'ace.glint', n: 1, dir: 0, z: HEAD }, { v: 'ace.glint', n: 1, dir: Math.PI, z: HEAD }, { v: 'ace.streak', n: 1, dir: 'with', spread: 0, z: CHEST }],
      instinctTurn: [{ v: 'ace.bolt', n: 3, z: 1.2 }, { v: 'ace.tear', n: 4, dir: 'with', spread: 1.2, z: 1.2 }],
      instinctJump: [{ v: 'ace.ring', scale: 0.8 }, { v: 'ace.press', scale: 0.6 }],
      intercept: [{ v: 'ace.flash', n: 1, z: HAND }, { v: 'ace.spark', n: 10, z: HAND }],
      whiff: [{ v: 'ace.tear', n: 6, z: 1.2 }],
      // Athletic Fade (s.6.5)
      cross1: [{ v: 'ace.ribbon', n: 2, dir: 'with', spread: 1.4 }, { v: 'ace.spark', n: 4, z: 0.1 }],
      cross2: [{ v: 'ace.boltLong', n: 2, z: 0.8 }, { v: 'ace.tear', n: 5, z: 1.2 }],
      fadeDash: [{ v: 'ace.streak', n: 4, dir: 'back', spread: 0.3, z: 1.4 }, { v: 'ace.spark', n: 6, dir: 'back', spread: 0.8, z: 1 }],
      release: [{ v: 'ace.flash', n: 1, z: HEAD }, { v: 'ace.tear', n: 6, z: HEAD }],
      // Missile (s.6.9)
      missileCharge: [{ v: 'ace.converge', n: 12, z: 0.4 }, { v: 'ace.glint', n: 1, dir: 0, z: HEAD }, { v: 'ace.glint', n: 1, dir: Math.PI, z: HEAD }],
      missileRelease: [{ v: 'ace.flash', n: 1, z: HEAD }, { impact: { dur: 0.05, bg: A.navy, who: 'self', silCol: '#000000', lines: { n: 20, col: A.cyan, inner: 0.3 } } }, { v: 'ace.streak', n: 8, dir: 'with', spread: 0.25, z: HEAD }, { v: 'ace.spark', n: 8, dir: 'with', spread: 0.5, z: HEAD }],
      missileScore: [{ v: 'ace.ring', scale: 1.2 }, { v: 'ace.boltLong', n: 3 }, { v: 'ace.spark', n: 12 }],
      // 100% Drive turns / plants (the route ribbon itself is v3.route)
      routeTurn: [{ v: 'ace.boltLong', n: 2, z: 0.6 }, { v: 'ace.flash', n: 1, z: 1 }],
      routePlant: [{ v: 'ace.crack' }, { v: 'ace.spark', n: 6, z: 0.2 }],
      // the Awakening's burst (s.6.6, 2.15 s): impact frame, cobalt shockwave, flames, branches
      awaken: [{ impact: { dur: 0.08, bg: '#000000', who: 'self', silCol: A.core, lines: { n: 24, col: A.blue, inner: 0.3 } } }, { v: 'ace.shock' }, { v: 'ace.press', scale: 2.4, at: 0.06 }, { v: 'ace.flame', n: 18 }, { v: 'ace.boltLong', n: 6, z: 0.6 }, { shake: 3 }],
    },
  };
}

function starProfile() {
  return {
    id: 'star', blend: 3.5, restrain: 1.15, style: 'star', palette: S,
    clocks: { fast: 10, med: 1.6, slow: 0.11, slowDepth: 0.2, expand: 0.12, hue: { period: 6, amount: 0.2 } },
    base: {
      outline: { cols: [S.maroon, S.red], thick: [0.3, 0.9], pulse: 1.2, protrude: [1, 6], alpha: [0.5, 1], add: true },
      tongues: [
        { variant: 'flame', rate: [3, 13], max: [2, 7], len: [1.1, 2.3], w: [2, 4], life: [0.2, 0.45], cols: [S.white, S.gold, S.orange], rise: 1.3, bend: 1.6, spread: 0.8, curl: 0.8, stretch: 0.5, h: [0.3, 0.95], front: 0.5 },
        { variant: 'flame', rate: [1, 6], max: [1, 4], len: [1.4, 2.6], w: [3, 5], life: [0.3, 0.55], cols: [S.orange, S.red, S.maroon], rise: 1, bend: 1.2, spread: 1.1, curl: 0.6, stretch: 0.4, h: [0.1, 0.7], front: 0.3 },
      ],
      light: { col: S.red, r: [1.2, 2.4], k: [0.12, 0.4] },
    },
    comps: [
      { type: 'pressureDisc', r: [0.65, 1.0], col: S.maroon, col2: S.red, density: [0.25, 0.55] },
      { type: 'ring', period: 1.4, n: 1, r0: 0.5, r1: [0.9, 1.3], w: 0.05, col: S.red, alpha: [0.4, 0.9] },
      { type: 'emit', def: 'star.ember', rate: [10, 50], at: 'body', clock: 'fast' },
      { type: 'emit', def: 'star.flame', rate: [4, 20], at: 'body', clock: 'med', speedRate: 1 },
      { type: 'emit', def: 'star.plasma', rate: [0, 5], at: 'body', minK: 0.4, clock: 'med' },
      { type: 'emit', def: 'star.smoke', rate: [0.5, 3], at: 'body', clock: 'slow', detail: 0.5 },
      { type: 'emit', def: 'star.frag', rate: [0, 1.2], at: 'feet', minK: 0.5 },
      { type: 'emit', def: 'star.groundStreak', rate: [1, 6], at: 'feet', speedRate: 1.5 },
      { type: 'emit', def: 'star.meteorMark', rate: [0, 1], at: 'feet', minK: 0.5, detail: 0.6 },
    ],
    trail: { style: 'flame', joint: 'body', cols: [S.white, S.gold, S.orange, S.red, S.maroon], core: S.white, width: 0.32, life: 0.34, minSpeed: 3, maxSpeed: 10, k: [0.3, 1] },
    motion: {
      accel: { thr: 22, every: 0.1, acts: [{ v: 'star.flame', n: 3, dir: 'back', spread: 0.6, speed: 2 }] },
      rise: { thr: 3, every: 0.07, acts: [{ v: 'star.fall', n: 3, z: 1.2 }, { v: 'star.flare', n: 2, z: 0.6 }] },
      descend: { thr: 3, minZ: 1.2, every: 0.06, acts: [{ v: 'star.envelope', n: 1, z: 1.4 }, { v: 'star.flame', n: 2, up: 1.4, z: 1 }] },
    },
    react: {
      footPlant: [{ v: 'star.ember', n: 3 }],
      hardStop: [{ v: 'star.press', scale: 0.8 }, { v: 'star.ember', n: 6 }],
      takeoff: [{ v: 'star.press' }, { v: 'star.ember', n: 8 }, { v: 'star.flare', n: 4 }],
      land: [{ v: 'star.ring' }, { v: 'star.dust', n: 4 }, { v: 'star.ember', n: 5 }],
    },
    impacts: {
      // Sky Leap (s.7.3)
      skyWindup: [{ v: 'star.press', scale: 0.7 }, { v: 'star.wrap', n: 4, z: 0.4 }, { v: 'star.dust', n: 3 }],
      skyLaunch: [{ v: 'star.flash', n: 1, z: 0.6 }, { v: 'star.pulse' }, { v: 'star.flame', n: 10, up: 1.5 }, { v: 'star.flare', n: 8 }, { v: 'star.dust', n: 6 }, { shake: 2 }],
      skyAir: [{ v: 'star.ember', n: 6, z: 1.5 }, { v: 'star.envelope', n: 1, z: 1.6 }],
      skyCatch: [{ v: 'star.flash', n: 1, z: HAND + 1 }, { v: 'star.wrap', n: 6, z: HAND + 1 }, { v: 'star.ember', n: 8, z: HAND + 1 }],
      skyLand: [{ v: 'star.ring' }, { v: 'star.dust', n: 6 }, { v: 'star.ember', n: 6 }],
      // Super Dunk (s.7.4); the impact is the shared dunk system (fx/dunk 'star')
      dunkTakeoff: [{ v: 'star.pulse', scale: 1.2 }, { v: 'star.ember', n: 16 }, { v: 'star.streak', n: 3, dir: 'with', spread: 0.3, z: 0.6 }],
      // Sprint (s.7.5)
      sprintPrep: [{ v: 'star.press', scale: 0.5 }, { v: 'star.ember', n: 4 }],
      steal: [{ v: 'star.flash', n: 1, z: HAND }, { v: 'star.ring', scale: 0.8 }, { v: 'star.ember', n: 8, z: HAND }],
      stumble: [{ v: 'star.ember', n: 10, z: 0.6 }, { v: 'star.dust', n: 4 }],
      // Drive (s.7.6)
      cross: [{ v: 'star.plasma', n: 2 }, { v: 'star.ember', n: 5 }],
      spin: [{ v: 'star.plasma', n: 4 }, { v: 'star.ghost', n: 1 }, { v: 'star.ember', n: 6 }],
      // Meteor Strike (s.7.8): the throw and the launch; the backboard is v3.backboard
      meteorThrow: [{ v: 'star.flash', n: 1, z: HAND + 0.6 }, { v: 'star.streak', n: 3, dir: 'with', spread: 0.2, z: HAND + 0.6 }, { v: 'star.ghost', n: 1 }],
      meteorLaunch: [{ v: 'star.pulse', scale: 1.4 }, { v: 'star.flame', n: 14, up: 1.6 }, { v: 'star.flare', n: 10 }, { shake: 2.5 }],
      // Self-Oop / Star Pass (s.7.9-7.10)
      selfOopJump: [{ v: 'star.flare', n: 10 }, { v: 'star.pulse' }, { v: 'star.ghost', n: 1 }],
      passLink: [{ v: 'star.flash', n: 1, z: HAND }, { v: 'star.wrap', n: 3, z: HAND }],
      // the Awakening's burst (s.7.7, 2.20 s): solar frame, expanding shockwave, flame ribbons
      awaken: [{ impact: { dur: 0.08, bg: S.space, who: 'self', silCol: S.white, lines: { n: 24, col: S.orange, inner: 0.3 } } }, { v: 'star.shock' }, { v: 'star.pulse', scale: 2, at: 0.08 }, { v: 'star.flame', n: 18, up: 1.4 }, { v: 'star.ember', n: 20 }, { v: 'star.frag', n: 4 }, { shake: 3 }],
    },
  };
}

function goldProfile() {
  return {
    id: 'gold', blend: 3, restrain: 1.5, style: 'gold', palette: G,
    clocks: { fast: 6, med: 1.0, slow: 0.09, slowDepth: 0.12, expand: 0.06 },
    base: {
      outline: { cols: [G.black, G.gold], thick: [0.2, 0.6], pulse: 0.7, protrude: [2, 7], alpha: [0.55, 1], add: false },
      tongues: [{ variant: 'geometric', rate: [1, 8], max: [1, 5], len: [0.8, 1.6], w: [1, 2], life: [0.25, 0.45], cols: [G.yellow, G.gold, G.bronze], rise: 0.7, bend: 0.6, spread: 0.6, curl: 0.2, stretch: 0.3, h: [0.4, 0.95], front: 0.45 }],
      light: { col: G.amber, r: [1, 1.8], k: [0.08, 0.3] },
    },
    comps: [
      { type: 'pressureDisc', r: [0.6, 0.95], col: G.black, col2: G.bronze, density: [0.35, 0.7] },
      { type: 'arcs', n: 4, r: [0.65, 1.0], span: [0.5, 0.9], spin: 0.05, w: 0.02, cols: [G.gold, G.yellow, G.bronze], alpha: [0.5, 1] },
      { type: 'marks', n: 8, r: [0.8, 1.05], len: 0.1, spin: 0.03, col: G.gold, shape: 'tri', detail: 0.6 },
      { type: 'frame', sides: 4, r: [0.85, 1.1], spin: -0.02, col: G.bronze, alpha: [0.25, 0.6], w: 0.012, detail: 0.7 },
      { type: 'emit', def: 'gold.shard', rate: [2, 12], at: 'ring', r: 0.8, z: [0.4, 2.2], clock: 'med' },
      { type: 'emit', def: 'gold.diag', rate: [1, 8], at: 'body', clock: 'fast' },
      { type: 'emit', def: 'gold.shadow', rate: [0.5, 4], at: 'feet', clock: 'slow' },
      { type: 'emit', def: 'gold.metal', rate: [0.5, 3], at: 'body', clock: 'fast' },
      { type: 'emit', def: 'gold.flame', rate: [1, 8], at: 'shoulders', clock: 'med' },
    ],
    trail: { style: 'blade', joint: 'body', cols: [G.cream, G.yellow, G.gold, G.bronze], core: '#ffffff', width: 0.16, life: 0.3, minSpeed: 3, maxSpeed: 9, k: [0.3, 1] },
    motion: {
      accel: { thr: 24, every: 0.12, acts: [{ v: 'gold.line', n: 3, z: 0.6 }] },
      tear: { thr: 2.6, minSpeed: 7, every: 0.2, acts: [{ v: 'gold.ghost', n: 1 }, { v: 'gold.frac', scale: 0.6 }, { v: 'gold.shard', n: 3, z: 0.6 }] },
    },
    react: {
      footPlant: [{ v: 'gold.diag', n: 2, z: 0.1 }],
      hardStop: [{ v: 'gold.frac', scale: 0.8 }, { v: 'gold.shard', n: 4, z: 0.4 }],
      dribble: [{ v: 'gold.metal', n: 1, z: 0.1 }, { v: 'gold.shard', n: 2, z: 0.1 }],
    },
    impacts: {
      // Street Dribble (s.8.3)
      cross1: [{ v: 'gold.line', n: 3, dir: 'with', spread: 1, z: 0.4 }, { v: 'gold.metal', n: 2, z: 0.1 }],
      cross2: [{ v: 'gold.ghost', n: 1 }, { v: 'gold.frac', scale: 0.7 }, { v: 'gold.shard', n: 4, z: 1 }],
      spin: [{ v: 'gold.flame', n: 6 }, { v: 'gold.shard', n: 6, z: 1.2 }, { v: 'gold.ring', scale: 0.8 }],
      react: [{ impact: { dur: 0.05, bg: G.black, who: 'self', silCol: G.gold, lines: { n: 16, col: G.yellow, inner: 0.35 } } }, { v: 'gold.frac' }, { shake: 1.2 }],
      // Needle / Elbow / Force (Return) pass (s.8.4-8.6): the ball's trail is v3.passTrail(ball, 'gold')
      passPrep: [{ v: 'gold.converge', n: 8, z: HAND }],
      passRelease: [{ v: 'gold.flash', n: 1, z: HAND }, { v: 'gold.shard', n: 5, dir: 'with', spread: 0.6, z: HAND }],
      receive: [{ v: 'gold.ring', scale: 0.9 }, { v: 'gold.metal', n: 3, z: 1.5 }],
      // Pressure / Catch (s.8.7-8.8)
      pressure: [{ v: 'gold.press' }, { v: 'gold.diag', n: 4, z: 1 }],
      // Chain Handles / Drive / Fake Drive (s.8.10-8.12)
      chainBeat: [{ v: 'gold.metal', n: 1, z: 0.1 }, { v: 'gold.line', n: 2, z: 0.3 }, { v: 'gold.shard', n: 2, z: 0.2 }],
      decisive: [{ v: 'gold.glint', n: 1, dir: 0, z: HEAD }, { v: 'gold.glint', n: 1, dir: Math.PI, z: HEAD }],
      feint: [{ v: 'gold.line', n: 3, dir: 'with', spread: 0.2, z: 0.6 }],
      snatch: [{ v: 'gold.slash', n: 1, dir: 'back', z: 1.4 }, { v: 'gold.frac' }, { v: 'gold.shard', n: 6, z: 0.4 }],
      shot: [{ v: 'gold.flash', n: 1, z: HEAD }, { v: 'gold.shard', n: 4, z: HEAD }],
      // Golden Eye (gold.goldenEye, plan "Decisions after research"): a gold glint snaps to the ball, a thin gold line
      // pulls it in, a gold-white absorption burst. at = Gold, tx/ty/tz = the ball (feet)
      goldenEyeLock: [{ v: 'gold.glint', n: 1, dir: 0, z: HEAD }, { v: 'gold.glint', n: 1, dir: Math.PI, z: HEAD }, { v: 'gold.beam', toTarget: true, z: HAND }],
      goldenEye: [{ v: 'gold.beam', toTarget: true, z: HAND }, { v: 'gold.flash', n: 1, z: HAND }, { v: 'gold.absorb', n: 12, z: HAND }, { v: 'gold.ring', scale: 0.8 }],
      // the Awakening's burst
      awaken: [{ impact: { dur: 0.07, bg: G.black, who: 'self', silCol: G.yellow, lines: { n: 22, col: G.gold, inner: 0.3 } } }, { v: 'gold.shock' }, { v: 'gold.frame', scale: 2.6, at: 0.05 }, { v: 'gold.ring', scale: 2, at: 0.1 }, { v: 'gold.shard', n: 18, z: 1.2 }, { shake: 2.5 }],
    },
  };
}

function thiefProfile() {
  return {
    id: 'thief', blend: 3, restrain: 1.3, style: 'thief', palette: T,
    clocks: { fast: 11, med: 1.3, slow: 0.12, slowDepth: 0.25, expand: -0.1 },
    base: {
      outline: { cols: [T.black, T.violet], thick: [0.3, 0.8], pulse: 1.3, protrude: [1, 5], alpha: [0.55, 1], add: false },
      tongues: [
        { variant: 'flame', rate: [2, 10], max: [2, 6], len: [0.9, 1.8], w: [1, 3], life: [0.2, 0.42], cols: [T.edge, T.violet, T.burgundy], rise: 0.5, bend: 2.0, spread: 0.9, curl: 1.8, stretch: 0.3, h: [0.35, 0.95], front: 0.4 },
        { variant: 'flame', rate: [1, 5], max: [1, 3], len: [1.2, 2.2], w: [3, 5], life: [0.3, 0.5], cols: [T.crimson, T.burgundy, T.black], rise: 0.4, bend: 1.4, spread: 1.2, curl: 1.4, h: [0.1, 0.7], front: 0.25, add: false },
      ],
      light: { col: T.burgundy, r: [1, 1.8], k: [0.06, 0.25] },
    },
    comps: [
      { type: 'pressureDisc', r: [0.65, 1.0], col: T.black, col2: T.burgundy, density: [0.35, 0.7] },
      { type: 'arcs', n: 3, r: [0.7, 1.0], span: [0.4, 0.8], spin: -0.08, w: 0.025, cols: [T.violet, T.crimson, T.burgundy], alpha: [0.4, 0.9] },
      { type: 'emit', def: 'thief.shadow', rate: [2, 12], at: 'ring', r: 1.0, z: [0.3, 2], clock: 'med' },
      { type: 'emit', def: 'thief.torn', rate: [1, 8], at: 'ring', r: 1.2, z: [0.5, 2.5], clock: 'fast' },
      { type: 'emit', def: 'thief.mote', rate: [2, 14], at: 'ring', r: 1.1, z: [0.3, 2.6], clock: 'fast' },
      { type: 'emit', def: 'thief.flame', rate: [2, 10], at: 'body', clock: 'med' },
      { type: 'emit', def: 'thief.ribbon', rate: [0, 3], at: 'ring', r: 1.0, z: [0.6, 2], minK: 0.4 },
      { type: 'emit', def: 'thief.chain', rate: [0, 0.8], at: 'feet', minK: 0.3, detail: 0.6 },
      // the stolen Style's colour ripped into the aura (au.setAccents([colour]) / v3 wrapper .setAccent)
      { type: 'emit', def: 'thief.stolen', rate: [0, 6], at: 'ring', r: 1.0, z: [0.5, 2.4], accent: true, col: T.violet, minK: 0.2 },
    ],
    trail: { style: 'torn', joint: 'body', cols: [T.violet, T.crimson, T.burgundy, T.black], core: T.pale, edge: T.edge, width: 0.3, life: 0.3, minSpeed: 3, maxSpeed: 9, blend: 'alpha', k: [0.3, 1] },
    motion: {
      accel: { thr: 24, every: 0.1, acts: [{ v: 'thief.smear', n: 1, dir: 'with' }, { v: 'thief.flick', n: 2, z: 1 }] },
      tear: { thr: 2.6, minSpeed: 7, every: 0.18, acts: [{ v: 'thief.flick', n: 5, z: 1.2 }, { v: 'thief.ghost', n: 1 }] },
    },
    react: {
      footPlant: [{ v: 'thief.flick', n: 2, z: 0.2 }],
      hardStop: [{ v: 'thief.collapse', scale: 0.7 }, { v: 'thief.torn', n: 5, z: 1 }],
    },
    impacts: {
      // Pillage (s.9.5): pillageTarget / pillageTear at the victim with tx.. = Thief; absorb at Thief
      pillageTarget: [{ v: 'zone.dv.mark', scale: 1.4 }, { v: 'thief.thread', toTarget: true, z: CHEST }],
      pillageTear: [{ v: 'thief.torn', n: 10, toTarget: true, z: 1.4 }, { v: 'thief.frag', n: 6, z: 1.4 }],
      absorb: [{ v: 'thief.collapse' }, { v: 'thief.ghost', n: 1 }, { v: 'thief.core', n: 1, z: CHEST }, { v: 'thief.mote', n: 12, z: 1.4 }],
      suppress: [{ v: 'thief.flick', n: 6, z: HEAD }],
      // Rough Play (s.9.7)
      roughStart: [{ v: 'thief.collapse', scale: 0.6 }, { v: 'thief.flame', n: 6, z: 0.4 }],
      roughMove: [{ v: 'thief.smear', n: 1, dir: 'with' }, { v: 'thief.flick', n: 2, z: 0.8 }, { v: 'star.dust', n: 1 }],
      contact: [{ impact: { dur: 0.05, bg: '#ffffff', who: 'self', silCol: '#000000', lines: { n: 14, col: T.violet, inner: 0.35 } } }, { v: 'thief.core', n: 1, z: CHEST }, { v: 'thief.frag', n: 8, z: 1.4 }, { v: 'thief.ring' }, { shake: 1.6 }],
      // Stolen Dribble / Stolen Drive (s.9.8-9.9)
      dribble1: [{ v: 'thief.ring', scale: 0.4 }, { v: 'thief.flick', n: 3, z: 0.2 }],
      dribble2: [{ v: 'thief.core', n: 1, z: 0.4 }, { v: 'thief.ribbon', n: 2 }, { v: 'thief.ghost', n: 1 }],
      spin: [{ v: 'thief.ribbon', n: 4 }, { v: 'thief.ghost', n: 1 }, { v: 'thief.frag', n: 6, z: 1 }],
      nutmeg: [{ v: 'thief.streak', n: 2, dir: 'with', spread: 0.2, z: 0.3 }, { v: 'thief.ring', scale: 0.4 }],
      stun: [{ v: 'thief.chain', scale: 1.1 }, { v: 'thief.shadow', n: 6 }],
      recover: [{ v: 'thief.collapse', scale: 0.5 }],
      // Total Theft (s.9.11): each theft, instability flicker, expiry
      theft: [{ v: 'thief.collapse', scale: 1.4 }, { v: 'thief.core', n: 1, z: CHEST }, { impact: { dur: 0.04, bg: '#ffffff', who: 'self', silCol: '#000000' } }],
      unstable: [{ v: 'thief.flick', n: 4, z: 1.5 }],
      expire: [{ v: 'thief.collapse', scale: 1.2 }, { v: 'thief.shadow', n: 8 }],
      // It's Mine (s.9.12): at Thief, tx.. = the ball
      itsMine: [{ v: 'thief.thread', toTarget: true, z: CHEST }, { v: 'thief.core', n: 1, z: CHEST }, { v: 'thief.torn', n: 12, z: 1.4 }, { shake: 2 }],
      // the Awakening's burst
      awaken: [{ impact: { dur: 0.08, bg: '#000000', who: 'self', silCol: T.pale, lines: { n: 22, col: T.violet, inner: 0.3 } } }, { v: 'thief.field' }, { v: 'thief.collapse', scale: 2.4, at: 0.05 }, { v: 'thief.torn', n: 16, z: 1.4 }, { v: 'thief.core', n: 1, z: CHEST }, { shake: 2.5 }],
    },
  };
}

// ---------------------------------------------------------------- awakened: complexity and stretch before counts
function awakenOf(P, extra) {
  const tg = P.base.tongues.map((t) => ({ ...t, len: t.len.map((x) => x * 1.35), stretch: (t.stretch ?? 0.3) * 1.7, bend: (t.bend ?? 1) * 1.3, curl: (t.curl ?? 0.5) * 1.25, rate: t.rate.map((x) => x * 1.15) }));
  const out = {
    ...P, id: `${P.id}.awake`, awakened: true,
    base: { ...P.base, tongues: tg, outline: { ...P.base.outline, protrude: P.base.outline.protrude.map((x) => x * 1.6), thick: P.base.outline.thick.map((x) => x * 1.2) } },
    comps: P.comps.map((c) => (c.type === 'emit' ? { ...c, rate: c.rate.map((x) => x * 1.2) } : c)).concat(extra),
    trail: { ...P.trail, width: P.trail.width * 1.3, life: P.trail.life * 1.35 },
    motion: {},
  };
  for (const [k, m] of Object.entries(P.motion || {})) out.motion[k] = { ...m, thr: m.thr * 0.7, acts: m.acts.map((a) => ({ ...a, scale: (a.scale || 1) * 1.3, speed: (a.speed || 1) * 1.25 })) };
  return out;
}
const AWAKE_EXTRA = {
  ace: [
    { type: 'arcs', n: 2, r: [1.1, 1.4], span: [0.4, 0.8], spin: -0.4, w: 0.02, cols: [A.cyan, A.blue], alpha: [0.4, 0.9] },
    { type: 'ring', period: 1.1, n: 2, r0: 0.5, r1: [1.2, 1.6], w: 0.04, col: A.indigo, alpha: [0.3, 0.8] },
    { type: 'emit', def: 'ace.ribbon', rate: [1, 5], at: 'shoulders', clock: 'med' },
  ],
  star: [
    { type: 'emit', def: 'star.plasma', rate: [1, 4], at: 'body', clock: 'fast' },
    { type: 'emit', def: 'star.frag', rate: [0.5, 1.5], at: 'feet' },
    { type: 'ring', period: 0.9, n: 2, r0: 0.6, r1: [1.3, 1.7], w: 0.05, col: S.orange, alpha: [0.3, 0.8] },
  ],
  gold: [
    { type: 'frame', sides: 8, r: [1.15, 1.35], spin: 0.03, col: G.gold, alpha: [0.25, 0.6], w: 0.012 },
    { type: 'marks', n: 16, r: [1.2, 1.4], len: 0.08, spin: -0.05, col: G.yellow, shape: 'tick' },
    { type: 'emit', def: 'gold.ring', rate: [0.3, 0.8], at: 'feet' },
  ],
  thief: [
    { type: 'arcs', n: 2, r: [1.2, 1.5], span: [0.3, 0.6], spin: 0.12, w: 0.02, cols: [T.crimson, T.violet], alpha: [0.3, 0.8] },
    { type: 'emit', def: 'thief.ribbon', rate: [1, 4], at: 'ring', r: 1.4, z: [0.6, 2.4] },
    { type: 'emit', def: 'thief.chain', rate: [0.3, 1], at: 'feet' },
  ],
};

// ---------------------------------------------------------------- Zone looks (attached as a second aura)
function zoneProfile(id) {
  switch (id) {
    case 'zone.streetDribbler': return {     // s.6.10: blue at the hands and feet, light; never Awakening-sized
      id, blend: 4, restrain: 1.4, zone: true, clocks: { fast: 12, med: 1.8, slow: 0.15, slowDepth: 0.15 },
      comps: [
        { type: 'emit', def: 'zone.sd.spark', rate: [2, 10], at: 'hands', clock: 'fast' },
        { type: 'emit', def: 'zone.sd.spark', rate: [1, 6], at: 'feet', clock: 'fast', speedRate: 1.5 },
        { type: 'emit', def: 'zone.sd.bolt', rate: [0, 3], at: 'hands', clock: 'fast', minK: 0.4 },
      ],
      trail: { style: 'thread', joint: 'body', cols: [A.cyan, A.blue, A.cobalt], core: A.core, width: 0.05, life: 0.16, minSpeed: 6, maxSpeed: 12, k: [0.4, 1] },
      motion: { accel: { thr: 20, every: 0.12, acts: [{ v: 'zone.sd.spark', n: 3, dir: 'back', spread: 0.6 }] } },
      react: { dribble: [{ v: 'zone.sd.spark', n: 4, z: 0.2 }, { v: 'zone.sd.bolt', n: 1, z: 0.3 }] },
      impacts: { on: [{ v: 'ace.ring', scale: 0.8 }, { v: 'zone.sd.spark', n: 10, z: HAND }] },
    };
    case 'zone.formless': return {           // s.6.11: irregular blue at the shooting arm
      id, blend: 4, restrain: 1.2, zone: true, clocks: { fast: 15, med: 2.5, slow: 0.17, slowDepth: 0.2 },
      comps: [
        { type: 'emit', def: 'zone.fm.flame', rate: [3, 12], at: 'arms', clock: 'fast' },
        { type: 'emit', def: 'zone.fm.flame', rate: [1, 6], at: 'hands', clock: 'fast' },
        { type: 'emit', def: 'ace.ghostDark', rate: [0, 0.6], at: 'feet', minK: 0.6 },
      ],
      impacts: { on: [{ v: 'ace.ring', scale: 0.7 }, { v: 'zone.fm.flame', n: 8, z: HAND }], release: [{ v: 'ace.flash', n: 1, z: HEAD }, { v: 'zone.fm.flame', n: 6, z: HEAD }, { v: 'ace.ghostDark', n: 1 }] },
    };
    case 'zone.animalistic': case 'zone.animalisticStar': {
      // s.7.12: gold-green flames, dark purple, angular (beast-like contours: geometric tongues and a jagged outline,
      // never a drawn creature); on STAR it is restrained: Star's red stays primary, only green-gold accents
      const onStar = id === 'zone.animalisticStar';
      return {
        id, blend: 4, restrain: onStar ? 1.8 : 1.15, zone: true, clocks: { fast: 9, med: 1.5, slow: 0.13, slowDepth: 0.18 },
        base: onStar ? null : {
          outline: { cols: [N.dark, N.green], thick: [0.3, 0.8], pulse: 1.3, protrude: [3, 8], alpha: [0.5, 1], add: false },
          tongues: [
            { variant: 'geometric', rate: [2, 10], max: [2, 6], len: [1.0, 2.0], w: [1, 3], life: [0.2, 0.4], cols: [N.white, N.lime, N.green], rise: 1, bend: 1.4, spread: 1, curl: 0.4, stretch: 0.5, h: [0.4, 0.95], front: 0.5 },
            { variant: 'flame', rate: [1, 5], max: [1, 3], len: [1.2, 2.2], w: [2, 4], life: [0.3, 0.5], cols: [N.gold, N.purple, N.dark], rise: 0.9, bend: 1, spread: 1.2, h: [0.1, 0.6], front: 0.3 },
          ],
          light: { col: N.green, r: [1, 1.8], k: [0.08, 0.3] },
        },
        comps: onStar ? [
          { type: 'emit', def: 'zone.an.spark', rate: [1, 5], at: 'shoulders', clock: 'fast' },
          { type: 'marks', n: 6, r: [0.9, 1.1], len: 0.12, spin: 0.08, col: N.lime, shape: 'tri', alpha: [0.3, 0.6] },
        ] : [
          { type: 'pressureDisc', r: [0.6, 0.9], col: N.dark, col2: N.purple, density: [0.25, 0.55] },
          { type: 'marks', n: 6, r: [0.8, 1.0], len: 0.16, spin: 0.08, col: N.lime, shape: 'tri' },
          { type: 'emit', def: 'zone.an.flame', rate: [3, 14], at: 'body', clock: 'med', speedRate: 1 },
          { type: 'emit', def: 'zone.an.spark', rate: [2, 10], at: 'shoulders', clock: 'fast' },
        ],
        react: {
          footPlant: onStar ? [{ v: 'zone.an.claw', n: 1 }] : [{ v: 'zone.an.claw', n: 2 }, { v: 'zone.an.dust', n: 2 }],
          takeoff: [{ v: 'zone.an.ring' }, { v: 'zone.an.dust', n: onStar ? 2 : 5 }],
          land: [{ v: 'zone.an.ring', scale: 1.2 }, { v: 'zone.an.dust', n: onStar ? 3 : 6 }, { v: 'zone.an.claw', n: 3 }],
        },
        impacts: { on: [{ v: 'zone.an.ring', scale: 1.4 }, { v: 'zone.an.spark', n: onStar ? 6 : 12, z: 1.5 }] },
      };
    }
    case 'zone.goldVision': return {         // s.8.14: thin gold ground geometry, glints, sharper pass lines
      id, blend: 4, restrain: 1.3, zone: true, clocks: { fast: 6, med: 0.9, slow: 0.08, slowDepth: 0.1 },
      comps: [
        { type: 'frame', sides: 4, r: [1.0, 1.25], spin: 0.04, col: G.gold, alpha: [0.3, 0.7], w: 0.01 },
        { type: 'frame', sides: 4, r: [0.8, 1.0], spin: -0.06, phase: Math.PI / 4, col: G.yellow, alpha: [0.2, 0.5], w: 0.01, detail: 0.6 },
        { type: 'marks', n: 16, r: [1.25, 1.4], len: 0.06, spin: 0.02, col: G.gold, shape: 'tick', detail: 0.5 },
        { type: 'emit', def: 'gold.glint', rate: [0.2, 0.8], at: 'head' },
        { type: 'emit', def: 'gold.diag', rate: [1, 5], at: 'feet', speedRate: 1.5 },
      ],
      passTrail: { style: 'blade', joint: 'ball', cols: ['#ffffff', G.cream, G.yellow, G.gold], core: '#ffffff', width: 0.08, life: 0.18, minSpeed: 0, maxSpeed: 1, minDist: 0.1, spawn: { def: 'gold.line', every: 4, chance: 0.7 } },
      impacts: { on: [{ v: 'zone.gv.ring', scale: 1.4 }, { v: 'gold.glint', n: 1, dir: 0, z: HEAD }, { v: 'gold.glint', n: 1, dir: Math.PI, z: HEAD }], receive: [{ v: 'zone.gv.ring' }, { v: 'gold.metal', n: 2, z: 1.5 }] },
    };
    case 'zone.devour': return {             // s.9.13: a dark field, inward particles, occasional bright central pulses
      id, blend: 3, restrain: 1.2, zone: true, clocks: { fast: 10, med: 1.2, slow: 0.1, slowDepth: 0.25, expand: -0.12 },
      comps: [
        { type: 'pressureDisc', r: [1.2, 1.6], col: T.black, col2: T.burgundy, density: [0.3, 0.6] },
        { type: 'arcs', n: 4, r: [1.3, 1.6], span: [0.3, 0.6], spin: -0.06, w: 0.02, cols: [T.crimson, T.violet], alpha: [0.3, 0.8] },
        { type: 'emit', def: 'thief.mote', rate: [4, 14], at: 'ring', r: 1.6, z: [0.2, 2.6], clock: 'fast' },
        { type: 'emit', def: 'thief.core', rate: [0.15, 0.5], at: 'chest' },
      ],
      impacts: {
        on: [{ v: 'thief.field' }, { v: 'thief.core', n: 1, z: CHEST }, { v: 'thief.flame', n: 10 }],
        // at = the opponent, tx.. = Thief: colour pulled out of their Zone and flying to Thief
        pull: [{ v: 'thief.thread', toTarget: true, z: CHEST }, { v: 'thief.stolen', n: 6, toTarget: true, z: 1.5 }],
        expire: [{ v: 'thief.shadow', n: 8 }, { v: 'thief.collapse' }],
      },
    };
    default: return null;
  }
}

// ---------------------------------------------------------------- lookups
const BUILD = { ace: aceProfile, star: starProfile, gold: goldProfile, thief: thiefProfile };
const CACHE = new Map();
export function profile3(id, opts = {}) {
  defineAll();
  let base = ZONE_LOOK[id] || id, awake = !!opts.awakened;
  if (base.endsWith('Awake')) { base = base.slice(0, -5); awake = true; }
  const key = `${base}:${awake ? 1 : 0}`;
  let p = CACHE.get(key);
  if (p) return p;
  if (BUILD[base]) { p = BUILD[base](); if (awake) p = awakenOf(p, AWAKE_EXTRA[base]); }
  else p = zoneProfile(base);
  if (p) CACHE.set(key, p);
  return p;
}
export const defineAll3 = defineAll;
