// fx2 profiles for Styles volume II (directive 08 s.5.2, 6.2, 7.2, 8.2, 13): EMPEROR, COPYCAT, GIANT, PHANTOM.
// Data plus small helpers. Each one differs in emission shapes, motion, lifetime distribution, blending, rhythm, impact
// timing and trail: they are not recolours of one emitter.
//
//   EMPEROR  crimson, crisp angular geometry (triangles, ticks, incomplete arcs), rotating arcs, threads that dart at
//            threats; restrained by default (restrain 1.8: rates ~ K^1.8), alpha-blended fragments, short spark lives,
//            angular 'segments' trail; impacts are instant and controlled (black-red frame, one fractured ring)
//   COPYCAT  gold, mirror shards, reflection silhouettes, prism orbiters in the borrowed Style's accent colour; long
//            drifting lives; 'shards' trail; goldLayer(baseFx) puts a golden accent over another Style's effect
//   GIANT    dense and heavy: pressure shadow, slow expanding rings, dust, debris, floor cracks, wide curved bands;
//            slow clocks (no electric flicker), long lives, alpha blending, thick dithered 'smear' trail; impacts land
//            in two beats (the shock, then the pressure 0.12 s later). Palette: GIANT_CONFIG.palette
//   PHANTOM  cyan, low visibility: sparse mist behind the body, almost nothing bright; restrain 2.4; ultra-fast 1 px
//            'thread' trails (0.12 s); subtle reappear rings; a layered noise mist field for cinematics (mistField)
//
// Evidence (docs/research/bbz-styles-vol2.md): colours from compressed frames are approximate. EMPEROR's 2025 clips are
// crimson/blood red with black flecks and pink-red floods. GIANT's 2025 Post-Form and awakening read red/pink/magenta,
// not the directive's purple (both palettes below). One Emperor Vision clip showed a teal-green aura, likely cosmetic.
import { defineV } from './prims.js';
import { definePreset } from './particles.js';
import { mix } from './raster.js';

// ---------------------------------------------------------------- palettes
export const EMPEROR_PAL = { crimson: '#DC153A', scarlet: '#FF3151', blood: '#780D2D', burgundy: '#350C20', white: '#FFF1F2', gold: '#FFC951', black: '#160A18' };
export const COPYCAT_PAL = { gold: '#FFD34E', pale: '#FFF1A1', white: '#FFFBEA', amber: '#B87313', orange: '#ED9D27' };
export const PHANTOM_PAL = { cyan: '#54D8F1', ice: '#A7E8FF', deep: '#255B8C', teal: '#3DABB9', white: '#E6FAFF', gray: '#698B9C', puff: '#8f8fe8' };
// GIANT: directive 08 s.7.2 asks for purple. The 2025 footage (research s.5: Post-Form 2:44-2:50, the awakening
// cutscene 3:21-3:43, Posterizer 3:50-4:07) shows red / pink / magenta instead; a 2026 recolour can't be ruled out.
// Both are kept; GIANT_CONFIG.palette picks. The lead chose 'footage2025' (the directive says to adjust its proposed
// palette to the footage); 'directive' (the spec's purple) stays available.
export const GIANT_PALETTES = {
  directive: { deep: '#47208E', main: '#8B3DFF', light: '#BBA0FF', dark: '#1E123B', core: '#F4E9FF' },
  footage2025: { deep: '#7A1240', main: '#E0307A', light: '#FF9CC8', dark: '#2A0A1C', core: '#FFF0F6' },
};
export const GIANT_CONFIG = { palette: 'footage2025', dust: ['#b8a68a', '#7d6d58'] };   // dust: the anime arena's floor tones
// EMPEROR VISION's colour: crimson by the directive; one clip (research s.3.4, 7:14-8:06) showed a teal-green flame
// aura on the zone, most likely the player's cosmetic. 'observedTeal' keeps that look available.
export const EMPEROR_VISION_PALETTES = { crimson: { main: EMPEROR_PAL.scarlet, deep: EMPEROR_PAL.crimson }, observedTeal: { main: '#3ff0b8', deep: '#11866a' } };
// the borrowed Style's accent, for Copycat's prism / reflections (a Style may pass its own via au.setAccents)
export const ACCENT_OF = { jackpot: '#22e978', sniper: '#a1ffdc', lock: '#a44dff', flash: '#ffd52a', emperor: EMPEROR_PAL.crimson, giant: GIANT_PALETTES.footage2025.main, phantom: PHANTOM_PAL.cyan, copycat: COPYCAT_PAL.gold };

let made = false;
const E = EMPEROR_PAL, CC = COPYCAT_PAL, PH = PHANTOM_PAL;
function defineAll() {
  if (made) return; made = true;
  // ---- EMPEROR: crisp, angular, short-lived, mostly alpha blended (additive only for the hot sparks)
  defineV('emperor.spark', { kind: 'dspark', colors: [E.white, E.scarlet, E.crimson], life: [0.12, 0.35], lifeDist: 'short', size: [0.015, 0.05], speed: [1.2, 3.5], up: [0.4, 1.6], drag: 3, stretch: 0.06, blend: 'add', alpha: 'spikeFade', layer: 'bodyAura', vary: 0.6, inherit: -0.15 });
  defineV('emperor.frag', { kind: 'poly', sides: 3, fill: true, colors: [E.scarlet, E.crimson, E.blood], edge: E.white, life: [0.35, 0.9], size: [0.03, 0.08], speed: [0.5, 1.4], dir: 'radial', spin: [2, 5], drag: 1.6, alpha: 'holdIn', layer: 'air', vary: 0.5 });
  defineV('emperor.shape', { kind: 'poly', sides: 4, colors: [E.scarlet, E.crimson], life: [0.4, 0.7], size: [0.15, 0.35], spin: [1, 2.2], alpha: 'bell', layer: 'air', w: 0.012 });
  defineV('emperor.groundFrag', { kind: 'shard', colors: [E.scarlet, E.crimson, E.blood], life: [0.25, 0.6], size: [0.03, 0.07], aspect: [0.25, 0.4], speed: [1, 2.4], dir: 'radial', spawn: { kind: 'ring', r: 0.45 }, alignVel: true, drag: 2, layer: 'groundAura', alpha: 'fadeOut' });
  defineV('emperor.strand', { kind: 'ribbon', colors: [E.white, E.scarlet, E.crimson, E.burgundy], life: [0.18, 0.4], size: [0.04, 0.08], up: [1.4, 2.6], inherit: -0.3, drag: 1.5, blend: 'add', alpha: 'fadeOut', layer: 'bodyAura' });
  defineV('emperor.gold', { kind: 'spark', colors: [E.white, E.gold], life: [0.2, 0.45], size: [0.02, 0.05], speed: [1, 3], up: [1, 3], gravity: 4, blend: 'add', alpha: 'spikeFade' });
  defineV('emperor.slash', { kind: 'streak', colors: [E.white, E.scarlet, E.crimson], life: [0.08, 0.16], len: [0.8, 1.6], speed: [10, 16], dir: 'dir', spread: 0.5, blend: 'add', alpha: 'spikeFade', layer: 'fore' });
  defineV('emperor.shock', { kind: 'fring', gaps: 6, colors: [E.white, E.scarlet, E.crimson], core: E.white, life: [0.32, 0.38], size: [1.3, 1.5], sizeCurve: 'easeOutCubic', w: 0.05, layer: 'groundAura', alpha: 'fadeOut' });
  defineV('emperor.crown', { kind: 'orbit', symbol: 'crown', orbitR: 0, colors: [E.gold, E.scarlet], core: E.white, life: [0.7, 0.9], size: [0.1, 0.12], alpha: 'holdIn', layer: 'air', spawn: { z: [3.9, 3.9] } });
  defineV('emperor.eye', { kind: 'flare', colors: [E.white, E.scarlet], core: '#ffffff', life: [0.22, 0.28], size: [0.25, 0.32], alpha: 'spikeFade', blend: 'add', flash: true, layer: 'air' });
  defineV('emperor.reticle', { kind: 'fring', gaps: 4, colors: [E.scarlet, E.crimson], life: [0.6, 0.8], size: [0.55, 0.45], sizeCurve: 'easeOut', w: 0.02, spin: [1.5, 2], alpha: 'holdIn', layer: 'groundAura' });

  // ---- COPYCAT: drifting gold light, mirror shards, reflections, prism orbiters
  defineV('copycat.mote', { kind: 'shard', colors: [CC.white, CC.pale, CC.gold], life: [0.8, 1.6], lifeDist: 'long', size: [0.03, 0.07], aspect: [0.3, 0.6], speed: [0.1, 0.45], dir: 'radial', up: [0.35, 0.9], drag: 0.8, spin: [0.5, 2], noise: 0.05, alpha: 'bell', blend: 'add', layer: 'bodyAura', vary: 0.5 });
  defineV('copycat.mirror', { kind: 'shard', colors: [CC.white, CC.pale, CC.gold, CC.amber], edge: '#ffffff', life: [0.4, 0.8], size: [0.07, 0.15], aspect: [0.5, 0.8], speed: [0.4, 1.4], up: [0.3, 1], spin: [1, 3], drag: 1.2, gravity: 0.6, alpha: 'hold', layer: 'air', vary: 0.6 });
  defineV('copycat.prism', { kind: 'orbit', symbol: 'diamond', orbitR: 0.75, orbit: 1.8, colors: [CC.white, CC.gold], core: '#ffffff', life: [1.2, 2], size: [0.04, 0.06], space: 'local', spawn: { z: [0.8, 2.4] }, alpha: 'bell', blend: 'add', layer: 'bodyAura', rot: [0, 6.28] });
  defineV('copycat.reflect', { kind: 'distort', colors: [CC.gold], amp: 0.04, orbitR: 0.35, mirror: true, life: [0.45, 0.6], alphaMax: 0.35, alpha: 'bell', layer: 'lower' });
  defineV('copycat.dup', { kind: 'afterimage', colors: [CC.gold], life: [0.22, 0.28], alphaMax: 0.8, blend: 'add' });
  defineV('copycat.ring', { kind: 'fring', gaps: 8, colors: [CC.white, CC.gold, CC.amber], life: [0.35, 0.4], size: [1, 1.15], sizeCurve: 'easeOutCubic', w: 0.03, layer: 'groundAura' });
  defineV('copycat.frame', { kind: 'poly', sides: 4, colors: [CC.white, CC.gold], life: [0.4, 0.55], size: [0.35, 0.55], sizeCurve: 'easeOut', spin: [0.8, 1.4], w: 0.02, alpha: 'fadeOut', layer: 'air' });
  defineV('copycat.flame', { kind: 'ribbon', colors: [CC.white, CC.pale, CC.gold, CC.orange], life: [0.2, 0.42], size: [0.05, 0.1], up: [1.8, 3.2], inherit: -0.25, drag: 1.2, noise: 0.04, blend: 'add', alpha: 'fadeOut', layer: 'bodyAura' });
  // a classic preset too: goldLayer() can add a golden glint to a classic aura profile
  definePreset('copycat.goldGlint', { shape: 'star4', colors: [CC.white, CC.gold, CC.amber], life: [0.25, 0.5], size: [1, 2.2], up: [0.5, 1.5], speed: [0.2, 0.8], drag: 1.5, blend: 'add', alpha: 'bell' });

  // ---- PHANTOM: low visibility; mist sits behind the body, almost nothing bright
  defineV('phantom.mist', { kind: 'mist', colors: [PH.ice, PH.teal, PH.deep], life: [0.9, 1.6], lifeDist: 'long', size: [0.25, 0.45], sizeCurve: 'smoke', speed: [0.05, 0.2], up: [0.05, 0.25], turb: 0.5, noise: 0.1, alphaMax: 0.32, alpha: 'bell', layer: 'lower', squash: 0.8 });
  defineV('phantom.mistFront', { kind: 'mist', colors: [PH.ice, PH.teal], life: [0.7, 1.2], size: [0.2, 0.35], sizeCurve: 'smoke', up: [0.05, 0.2], turb: 0.5, alphaMax: 0.22, alpha: 'bell', layer: 'bodyAura', squash: 0.8 });
  defineV('phantom.mote', { kind: 'spark', colors: [PH.white, PH.cyan], life: [0.3, 0.6], size: [0.012, 0.02], up: [0.3, 0.8], drag: 1, alpha: 'bell', blend: 'add', layer: 'bodyAura' });
  defineV('phantom.ring', { kind: 'shock', colors: [PH.white, PH.ice, PH.cyan], life: [0.32, 0.38], size: [0.85, 0.95], sizeCurve: 'easeOutCubic', w: 0.02, alphaMax: 0.6, layer: 'groundAura' });
  defineV('phantom.ringAir', { kind: 'fring', gaps: 6, colors: [PH.white, PH.ice], life: [0.2, 0.26], size: [1.1, 1.25], sizeCurve: 'easeOutCubic', w: 0.02, alphaMax: 0.7, layer: 'air', squash: 0.75 });
  defineV('phantom.shard', { kind: 'shard', colors: [PH.white, PH.ice, PH.cyan], edge: '#ffffff', life: [0.15, 0.3], lifeDist: 'short', size: [0.05, 0.1], speed: [3, 6], up: [0.5, 1.5], alignVel: true, drag: 4, blend: 'add', alpha: 'fadeOut' });
  defineV('phantom.distort', { kind: 'distort', colors: [PH.ice], amp: 0.09, life: [0.3, 0.4], alphaMax: 0.4, alpha: 'fadeOut', layer: 'lower' });
  defineV('phantom.puff', { kind: 'mist', colors: [PH.white, PH.puff, PH.deep], life: [0.5, 0.9], size: [0.3, 0.5], sizeCurve: 'smoke', speed: [0.5, 1.2], dir: 'tangent', spawn: { kind: 'ring', r: 0.3, z: [0.5, 2] }, drag: 2.5, turb: 1, alphaMax: 0.55, alpha: 'fadeOut', layer: 'air' });
  defineV('phantom.beam', { kind: 'beam', colors: [PH.white, PH.cyan], core: '#ffffff', life: [0.1, 0.13], size: [0.05, 0.06], sizeCurve: 'fadeOut', alpha: 'fadeOutFast', blend: 'add', layer: 'air' });
  defineV('phantom.streak', { kind: 'streak', colors: [PH.white, PH.cyan, PH.teal], life: [0.06, 0.12], len: [1.2, 2], speed: [20, 30], dir: 'dir', spread: 0.15, blend: 'add', layer: 'air' });
}

// ---- GIANT, per palette (defs are named giant.<palette>.*)
const giantMade = new Set();
function defineGiant(name) {
  const G = GIANT_PALETTES[name] || GIANT_PALETTES.directive, D2 = GIANT_CONFIG.dust, k = `giant.${name}`;
  if (giantMade.has(name)) return k;
  giantMade.add(name);
  defineV(`${k}.dust`, { kind: 'smoke', colors: [D2[0], D2[1]], life: [0.8, 1.6], lifeDist: 'long', size: [0.2, 0.45], sizeCurve: 'smoke', speed: [0.3, 0.9], dir: 'radial', spawn: { kind: 'ring', r: 0.35 }, drag: 1.2, alphaMax: 0.55, alpha: 'bell', layer: 'env' });
  defineV(`${k}.frag`, { kind: 'shard', colors: [G.light, G.main, G.deep], life: [0.9, 1.6], lifeDist: 'long', size: [0.06, 0.14], aspect: [0.4, 0.7], speed: [0.2, 0.6], dir: 'radial', up: [0.1, 0.4], spin: [0.3, 1], drag: 1.2, alpha: 'heavy', layer: 'air' });
  defineV(`${k}.debris`, { kind: 'debris', colors: [D2[0]], dark: '#3a3028', life: [0.8, 1.4], size: [0.05, 0.12], speed: [0.8, 2], dir: 'radial', up: [1.5, 3.5], gravity: 9, floor: 'bounce', spin: [2, 6], alpha: 'hold', layer: 'air', vary: 0.6 });
  defineV(`${k}.crack`, { kind: 'crack', colors: [G.main], dark: G.dark, life: [0.9, 1.4], size: [0.6, 1.0], branches: 4, w: 0.03, alpha: 'hold', layer: 'decal' });
  defineV(`${k}.press`, { kind: 'shock', colors: [G.light, G.main, G.deep], core: G.core, life: [0.55, 0.65], size: [1.4, 1.8], sizeCurve: 'easeOut', w: 0.12, fill: true, alpha: 'heavy', layer: 'groundAura' });
  defineV(`${k}.bigShock`, { kind: 'shock', colors: [G.core, G.light, G.main], core: G.core, life: [0.65, 0.75], size: [3.2, 4.2], sizeCurve: 'easeOutCubic', w: 0.2, fill: true, alpha: 'fadeOut', layer: 'groundAura', cine: true });
  defineV(`${k}.flame`, { kind: 'ribbon', colors: [G.light, G.main, G.deep], life: [0.4, 0.7], lifeDist: 'long', size: [0.12, 0.2], up: [0.8, 1.6], inherit: -0.2, drag: 1, alpha: 'heavy', layer: 'bodyAura' });
  defineV(`${k}.smear`, { kind: 'smear', colors: [G.main, G.deep], life: [0.2, 0.3], size: [0.3, 0.45], len: [0.6, 1.1], stretch: 0.03, alphaMax: 0.7, alpha: 'fadeOut', layer: 'lower' });
  return k;
}

// ---------------------------------------------------------------- the profiles
export function emperorProfile({ vision = false, visionPalette = 'crimson' } = {}) {
  defineAll();
  const VP = EMPEROR_VISION_PALETTES[visionPalette] || EMPEROR_VISION_PALETTES.crimson;
  const P = {
    id: vision ? `emperor.vision.${visionPalette}` : 'emperor', blend: 3, restrain: 1.8,
    clocks: { fast: 16, med: 1.4, slow: 0.09, slowDepth: 0.22, expand: 0.06, hue: { period: 9, amount: 0.25 } },
    base: {
      outline: { cols: [E.blood, E.crimson], thick: [0.15, 0.6], pulse: 1.1, protrude: [0, 4], alpha: [0.45, 1], add: true },
      tongues: [{ variant: 'flame', rate: [1, 7], max: [1, 5], len: [0.9, 1.8], w: [1, 3], life: [0.25, 0.45], cols: [E.scarlet, E.crimson, E.burgundy], rise: 0.8, bend: 1.8, spread: 0.5, curl: 0.4, stretch: 0.25, h: [0.62, 0.85], front: 0.45 }],
      light: { col: E.blood, r: [1, 1.8], k: [0.08, 0.28] },
    },
    comps: [
      { type: 'pressureDisc', r: [0.55, 0.95], col: E.black, col2: E.burgundy, density: [0.25, 0.6] },
      { type: 'arcs', n: 4, r: [0.6, 0.95], span: [1.1, 1.9], spin: 0.06, w: 0.05, cols: [E.crimson, E.scarlet, E.blood], alpha: [0.5, 1] },
      { type: 'marks', n: 12, r: [0.75, 1.1], len: 0.08, spin: -0.02, col: E.blood, shape: 'tick', detail: 0.6 },
      { type: 'frame', sides: 3, r: [0.9, 1.25], spin: 0.01, col: E.burgundy, alpha: [0.2, 0.6], detail: 0.8 },
      { type: 'emit', def: 'emperor.spark', rate: [4, 34], at: 'shoulders', clock: 'fast' },
      { type: 'emit', def: 'emperor.spark', rate: [0, 10], at: 'arms', clock: 'fast' },
      { type: 'emit', def: 'emperor.strand', rate: [1, 9], at: 'shoulders', clock: 'med', speedRate: 1 },
      { type: 'emit', def: 'emperor.frag', rate: [1, 12], at: 'ring', r: 0.8, z: [0.4, 2.2], clock: 'med' },
      { type: 'emit', def: 'emperor.groundFrag', rate: [1, 8], at: 'feet', clock: 'med' },
      { type: 'emit', def: 'emperor.shape', rate: [0, 0.8], at: 'ring', r: 0.9, z: [1, 3], minK: 0.6 },
      { type: 'threads', rate: [0.3, 3], max: 3, reach: [0.5, 0.85], life: [0.15, 0.3], col: E.scarlet, core: E.white, range: 18 },
    ],
    trail: { style: 'segments', joint: 'body', cols: [E.white, E.scarlet, E.crimson, E.blood], core: E.white, width: 0.1, life: 0.32, minSpeed: 4, maxSpeed: 10, k: [0.2, 1] },
    react: {
      footPlant: [{ v: 'emperor.groundFrag', n: 3 }],
      hardStop: [{ v: 'emperor.shock', scale: 0.7 }, { v: 'emperor.slash', n: 3, dir: 'with', spread: 0.6 }],
      success: [{ v: 'emperor.gold', n: 8, z: 1.5 }, { v: 'emperor.crown', n: 1 }],
      predict: [{ v: 'emperor.eye', n: 1, z: 2.7 }, { v: 'emperor.reticle', n: 1 }],
    },
    impacts: {
      steal: [{ impact: { dur: 0.06, bg: E.black, who: 'self', silCol: E.crimson, lines: { n: 18, col: E.scarlet, inner: 0.35 } } }, { v: 'emperor.shock' }, { v: 'emperor.slash', n: 6, dir: 'with', spread: 0.8 }, { v: 'emperor.spark', n: 14, z: 1.4 }, { v: 'emperor.gold', n: 5, at: 0.06, z: 1.4 }, { shake: 1.5 }],
      block: [{ impact: { dur: 0.07, bg: E.black, who: 'self', silCol: E.scarlet } }, { v: 'emperor.shock', scale: 1.3 }, { v: 'emperor.frag', n: 12, z: 1.5 }, { shake: 2 }],
      pass: [{ v: 'emperor.slash', n: 4, dir: 'with', spread: 0.25, z: 2 }, { v: 'emperor.spark', n: 8, z: 2 }],
      awaken: [{ v: 'emperor.shock', scale: 3 }, { v: 'emperor.shock', scale: 4.5, at: 0.1 }, { v: 'emperor.frag', n: 24, z: 1.5 }, { v: 'emperor.crown', n: 1 }, { v: 'emperor.eye', n: 1, z: 2.7 }, { shake: 2.5 }],
    },
  };
  if (vision) {
    P.comps = P.comps.concat([
      { type: 'arcs', n: 2, r: [1.3, 1.6], span: [0.6, 0.9], spin: -0.1, w: 0.03, cols: [VP.main, VP.deep], alpha: [0.4, 0.9] },
      { type: 'marks', n: 4, r: [1.2, 1.5], len: 0.25, spin: 0.08, col: VP.main, shape: 'tri' },
    ]);
    P.base = { ...P.base, outline: { ...P.base.outline, cols: [VP.deep, VP.main] } };
  }
  return P;
}

export function copycatProfile({ awakened = false } = {}) {
  defineAll();
  return {
    id: awakened ? 'copycat.awake' : 'copycat', blend: 4, restrain: 1.2,
    clocks: { fast: 12, med: 1.8, slow: 0.15, slowDepth: 0.18, expand: 0.05, hue: { period: 7, amount: 0.3 } },
    base: {
      outline: { cols: [CC.amber, CC.gold], thick: [0.05, awakened ? 0.8 : 0.4], pulse: 1.4, protrude: [0, awakened ? 8 : 2], alpha: [0.4, 1], add: true },
      tongues: awakened ? [{ variant: 'flame', rate: [2, 12], max: [2, 8], len: [1.2, 2.4], w: [2, 4], life: [0.3, 0.55], cols: [CC.white, CC.gold, CC.orange], rise: 1, bend: 1.4, spread: 0.8, curl: 1.3, front: 0.5 }] : null,
      light: { col: CC.amber, r: [1, 2.2], k: [0.1, 0.4] },
    },
    comps: [
      { type: 'frame', sides: 4, r: [0.7, 1.0], spin: 0.02, col: CC.gold, alpha: [0.2, 0.5] },
      { type: 'frame', sides: 4, r: [0.55, 0.8], spin: -0.015, phase: Math.PI / 4, col: CC.amber, alpha: [0.15, 0.4], detail: 0.7 },
      { type: 'emit', def: 'copycat.mote', rate: [2, 14], at: 'body', clock: 'med' },
      { type: 'emit', def: 'copycat.flame', rate: [0, awakened ? 16 : 3], at: 'shoulders', clock: 'fast', minK: 0.5 },
      { type: 'emit', def: 'copycat.prism', rate: [0, 1.6], at: 'feet', minK: 0.5, accent: true, col: CC.gold },
      { type: 'emit', def: 'copycat.dup', rate: [0, 1.4], at: 'feet', minK: 0.75 },
      { type: 'reflect', def: 'copycat.reflect', every: awakened ? [1, 2] : [2.5, 4.5], accent: true, col: CC.gold, minK: 0.2 },
    ],
    trail: { style: 'shards', joint: 'body', cols: [CC.white, CC.pale, CC.gold, CC.amber], core: CC.white, width: 0.12, life: 0.3, minSpeed: 3, maxSpeed: 9, k: [0.25, 1], spawn: { def: 'copycat.mirror', every: 3, chance: 0.5 } },
    react: {
      footPlant: [{ v: 'copycat.mote', n: 2 }],
      hardStop: [{ v: 'copycat.ring', scale: 0.7 }, { v: 'copycat.mirror', n: 4, dir: 'with', spread: 1.2, z: 1 }],
      copy: [{ v: 'copycat.frame', n: 1, z: 2 }, { v: 'copycat.ring' }, { v: 'copycat.mirror', n: 10, z: 1.5 }, { v: 'copycat.dup', n: 1 }],
    },
    impacts: {
      copy: [{ v: 'copycat.frame', n: 2, z: 2 }, { v: 'copycat.ring' }, { v: 'copycat.ring', scale: 1.5, at: 0.08 }, { v: 'copycat.mirror', n: 14, z: 1.5 }, { v: 'copycat.dup', n: 1 }, { v: 'copycat.dup', n: 1, at: 0.08 }],
      awaken: [{ impact: { dur: 0.08, bg: '#2a1c08', who: 'self', silCol: CC.gold, lines: { n: 20, col: CC.pale, inner: 0.35 } } }, { v: 'copycat.ring', scale: 3 }, { v: 'copycat.mirror', n: 24, z: 1.5 }, { v: 'copycat.frame', n: 3, z: 2.5 }, { shake: 2 }],
    },
  };
}

export function giantProfile({ palette = GIANT_CONFIG.palette } = {}) {
  defineAll();
  const k = defineGiant(palette), G = GIANT_PALETTES[palette] || GIANT_PALETTES.directive;
  return {
    id: `giant.${palette}`, blend: 1.6, restrain: 1.2, palette: G,
    clocks: { fast: 4, med: 0.9, slow: 0.07, slowDepth: 0.3, expand: 0.12 },
    base: {
      outline: { cols: [G.deep, G.main], thick: [0.6, 1], pulse: 0.6, protrude: [0, 3], alpha: [0.6, 1], add: false },
      tongues: [{ variant: 'pressure', rate: [1, 5], max: [2, 6], len: [1.4, 2.6], w: [3, 6], life: [0.8, 1.3], cols: [G.light, G.main, G.deep], h: [0, 0.3], front: 0.7 }],
      light: { col: G.deep, r: [1.6, 3], k: [0.15, 0.4] },
    },
    comps: [
      { type: 'pressureDisc', r: [0.8, 1.4], col: G.dark, col2: G.deep, density: [0.35, 0.75] },
      { type: 'ring', period: 1.8, n: 2, r0: 0.5, r1: [1.2, 1.8], w: 0.08, col: G.main, alpha: [0.4, 0.9] },
      { type: 'emit', def: `${k}.dust`, rate: [1, 6], at: 'feet', clock: 'slow' },
      { type: 'emit', def: `${k}.frag`, rate: [0.5, 4], at: 'ring', r: 1.1, z: [0.3, 2], clock: 'med' },
      { type: 'emit', def: `${k}.debris`, rate: [0, 1.5], at: 'feet', minK: 0.4 },
      { type: 'emit', def: `${k}.flame`, rate: [1, 6], at: 'shoulders', clock: 'med' },
      { type: 'bands', n: 2, r: [0.75, 0.95], w: 0.09, spin: 0.04, span: 2.4, col: G.main, col2: G.deep, z: 0.9, alpha: [0.4, 0.9], detail: 0.6 },
    ],
    trail: { style: 'smear', joint: 'body', cols: [G.light, G.main, G.deep], width: 0.5, life: 0.28, minSpeed: 3, maxSpeed: 8, taper: 1.6, blend: 'alpha', layer: 'groundAura', k: [0.4, 1] },
    react: {
      footPlant: [{ v: `${k}.crack`, scale: 0.6, chance: 0.5 }, { v: `${k}.dust`, n: 3 }],
      land: [{ v: `${k}.press` }, { v: `${k}.dust`, n: 8 }, { v: `${k}.debris`, n: 4 }, { v: `${k}.crack` }],
      hardStop: [{ v: `${k}.press`, scale: 0.8 }, { v: `${k}.dust`, n: 5 }],
    },
    impacts: {
      // two beats: the shock lands, the pressure follows 0.12 s later
      dunk: [{ impact: { dur: 0.1, bg: G.dark, who: 'self', silCol: G.main, lines: { n: 22, col: G.light, inner: 0.3 } } }, { v: `${k}.bigShock` }, { v: `${k}.press`, at: 0.12, scale: 1.4 }, { v: `${k}.crack`, scale: 2 }, { v: `${k}.debris`, n: 12 }, { v: `${k}.dust`, n: 14 }, { shake: 4 }],
      contact: [{ v: `${k}.press`, scale: 0.9 }, { v: `${k}.dust`, n: 6 }, { v: `${k}.debris`, n: 4, at: 0.05 }, { shake: 2 }],
      block: [{ v: `${k}.press`, scale: 1.2, z: 3 }, { v: `${k}.frag`, n: 10, z: 2 }, { shake: 2.5 }],
    },
  };
}

export function phantomProfile() {
  defineAll();
  return {
    id: 'phantom', blend: 2.5, restrain: 2.4,
    clocks: { fast: 8, med: 0.7, slow: 0.1, slowDepth: 0.25, expand: 0.05 },
    base: {
      outline: { cols: [PH.deep, PH.cyan], thick: [0, 0.2], pulse: 0.5, protrude: [0, 1], alpha: [0.15, 0.5], add: true },
      light: { col: PH.deep, r: [0.8, 1.2], k: [0, 0.1] },
    },
    comps: [
      { type: 'emit', def: 'phantom.mist', rate: [0.5, 3], at: 'body', clock: 'med' },
      { type: 'emit', def: 'phantom.mistFront', rate: [0, 1.5], at: 'body', clock: 'med', detail: 0.6 },
      { type: 'emit', def: 'phantom.mote', rate: [0, 1.5], at: 'hands', clock: 'fast' },
    ],
    trail: { style: 'thread', joint: 'body', cols: [PH.white, PH.ice, PH.cyan, PH.deep], core: PH.white, width: 0.04, life: 0.12, minSpeed: 8, maxSpeed: 14, k: [0.3, 1] },
    // the ball's trail on a Bullet Pass: v2.trail(ball, phantomPassTrail()) and stop it on the catch
    passTrail: { style: 'thread', joint: 'ball', cols: [PH.white, PH.cyan, PH.teal], core: '#ffffff', width: 0.05, life: 0.14, minSpeed: 0, maxSpeed: 1, minDist: 0.1 },
    react: {
      reappear: [{ v: 'phantom.ring' }, { v: 'phantom.distort', n: 1 }, { v: 'phantom.mote', n: 4, z: 1.5 }],
      vanish: [{ v: 'phantom.puff', n: 10 }, { v: 'phantom.distort', n: 1 }],
    },
    impacts: {
      pass: [{ v: 'phantom.beam', toTarget: true, z: 2.2 }, { v: 'phantom.ringAir', z: 2.2 }, { v: 'phantom.shard', n: 8, z: 2.2 }, { v: 'phantom.streak', n: 3, dir: 'with', z: 2.2 }],
      dime: [{ v: 'phantom.ringAir', z: 2.2 }, { v: 'phantom.ringAir', z: 2.2, at: 0.06, scale: 1.4 }, { v: 'phantom.shard', n: 12, z: 2.2 }],
      vanishingPoint: [{ mist: { screen: true, density: 0.6, life: 3, in: 0.5, out: 0.8, cols: [PH.deep, PH.teal, PH.ice] } }, { v: 'phantom.puff', n: 14 }],
    },
  };
}
export const phantomPassTrail = () => phantomProfile().passTrail;

// the four, by id (cached; giant with the configured palette)
const CACHE = new Map();
export function profile2(id, opts) {
  const key = `${id}:${JSON.stringify(opts || {})}`;
  let p = CACHE.get(key);
  if (!p) {
    p = id === 'emperor' ? emperorProfile(opts) : id === 'emperorVision' ? emperorProfile({ ...opts, vision: true }) : id === 'copycat' ? copycatProfile(opts) : id === 'copycatAwake' ? copycatProfile({ ...opts, awakened: true }) : id === 'giant' ? giantProfile(opts) : id === 'phantom' ? phantomProfile(opts) : null;
    if (p) CACHE.set(key, p);
  }
  return p;
}
export const PROFILE_IDS = ['emperor', 'copycat', 'giant', 'phantom'];

// ---------------------------------------------------------------- goldLayer: Copycat over a borrowed Style's effect
// Keeps the base effect whole (its own colours and shapes) and adds a subtle golden Copycat layer: mirror shards, a
// thin golden fractured ring, drifting gold light. k (0..1, default 0.35) sets how much gold; never a full recolour.
//   goldLayer(actions[, { k }])          an fx.play / v2.play action list -> the same list + golden accents
//   goldLayer(classicAuraProfile)        a classic aura profile -> a copy with a golden glint layer and outline accent
//   goldLayer(fx2Profile)                an fx2 profile -> a copy with golden frames, motes, reflections
//   goldLayer(fn, { v2 })                a reaction fn(at, who) -> fn that also plays the golden accents through v2
export function goldLayer(base, { k = 0.35, v2 = null } = {}) {
  defineAll();
  if (!base || base.__gold) return base;
  const n = (x) => Math.max(1, Math.round(x * k / 0.35));
  const acts = [{ v: 'copycat.mirror', n: n(4), dir: 'with', spread: 2.2, z: 1.2 }, { v: 'copycat.ring', scale: 0.8, at: 0.04 }, { v: 'copycat.mote', n: n(3), z: 1 }];
  if (Array.isArray(base)) { const out = base.concat(acts); out.__gold = true; return out; }
  if (typeof base === 'function') {
    const f = (at, who, ...rest) => { const r = base(at, who, ...rest); if (v2 && at) v2.play(acts, at, who); return r; };
    f.__gold = true; return f;
  }
  if (base.comps) {                                           // an fx2 profile
    const out = { ...base, id: `${base.id}+gold`, __gold: true };
    out.comps = base.comps.concat([
      { type: 'frame', sides: 4, r: [0.85, 1.15], spin: 0.02, col: COPYCAT_PAL.gold, alpha: [0.15 * k / 0.35, 0.45 * k / 0.35] },
      { type: 'emit', def: 'copycat.mote', rate: [0.5, 5 * k / 0.35], at: 'body' },
      { type: 'reflect', def: 'copycat.reflect', every: [3, 5], col: COPYCAT_PAL.gold, minK: 0.3 },
    ]);
    if (base.react) { out.react = {}; for (const [kk, v] of Object.entries(base.react)) out.react[kk] = goldLayer(v, { k: k * 0.6 }); }
    if (base.impacts) { out.impacts = {}; for (const [kk, v] of Object.entries(base.impacts)) out.impacts[kk] = goldLayer(v, { k }); }
    return out;
  }
  // a classic aura profile (aura.js): keep it, add a glint layer and a narrow golden outer outline tone
  const out = { ...base, id: `${base.id || 'aura'}+gold`, __gold: true };
  out.particles = (base.particles || []).concat([{ preset: 'copycat.goldGlint', rate: [0.5, 4 * k / 0.35], at: 'body', layer: 'body' }]);
  if (base.outline) out.outline = { ...base.outline, cols: [mix(base.outline.cols[0], COPYCAT_PAL.gold, 0.5 * k / 0.35), base.outline.cols[1]] };
  if (base.react) {
    out.react = {};
    const gold = [{ burst: 'copycat.goldGlint', n: n(5) }, { ring: { kind: 'circle', r0: 0.4, r1: 2.2, life: 0.3, w: 1, cols: [COPYCAT_PAL.white, COPYCAT_PAL.gold] }, at: 0.04 }];
    for (const [kk, v] of Object.entries(base.react)) out.react[kk] = (Array.isArray(v) ? v : [v]).concat(gold);
  }
  return out;
}
