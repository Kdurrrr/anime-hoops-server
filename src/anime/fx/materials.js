// fx/materials.js - fx3 (directive 10 s.5.2): material-specific particle behaviour. A material is a base fx2 primitive
// spec (prims.js) that moves like what it is; a Style gives it colours (and may override anything) and gets a named
// primitive back. Sizes are in D, speeds in D/s, times in seconds. All presentation; all seeded (prims.js).
//
//   defineMat(name, material, overrides) -> name       e.g. defineMat('ace.flame', 'fire', { colors: [...] })
//   MATERIALS[material]                                 the base specs (read-only; copy to change)
//   MATERIAL_IDS                                        fire ember dust lightning spark shadow tornShadow goldShard
//                                                       glass smoke streak glint starFrag
//
// How they differ (not recolours of one emitter):
//   fire        ribbon flames that RISE (up 1.6-3.2 D/s), lick (two turbulence frequencies + curl), stretch back
//               against the motion (inherit -0.35), grow then shrink ('flame' size), additive
//   ember       tiny points thrown up that FALL (gravity 3.2), long-biased lives, curl drift, flicker out, additive
//   dust        low dithered clouds pushed out radially, heavy drag (3.2), slow swell, never additive, floor layer
//   lightning   jagged branches that live 35-90 ms and re-jitter 30 times a second, additive, 1 px
//   spark       short elongated sparks (velocity stretch), very high drag, a hot head
//   shadow      dark dithered lobes born on a ring (1 D) and PULLED INWARD to their owner (attract), consumed there
//   tornShadow  thin dark slivers aligned to their velocity, pulled inward, flickering out
//   goldShard   angular metal facets that spin, glint (a white pixel as the facet turns), settle with light gravity
//   glass       clear facets that fall hard (gravity 9), bounce, spin fast and glint; nearly opaque, short arc
//   smoke       slow rising dithered puffs that curl, long lives
//   streak      speed / slash lines along a direction, 60-140 ms
//   glint       a thin HORIZONTAL light streak (the directive's "eye" motifs become this, never a drawn eye)
//   starFrag    a tiny 1-2 px sparkle orbiting its owner slowly, long life (a cosmic fragment, not an icon)
import { defineV } from './prims.js';

export const MATERIALS = {
  fire: { kind: 'ribbon', life: [0.18, 0.5], lifeDist: 'mid', size: [0.05, 0.11], sizeCurve: 'flame', up: [1.6, 3.2], speed: [0.2, 0.8], drag: 1.6, turb: 1.4, turbFreq: 3.2, curl: 1.2, curlFreq: 0.9, noise: 0.03, noiseFreq: 5, alpha: 'flame', blend: 'add', inherit: -0.35, layer: 'bodyAura', vary: 0.6 },
  ember: { kind: 'spark', life: [0.15, 0.65], lifeDist: 'long', size: [0.015, 0.04], sizeCurve: 'fadeOutSoft', speed: [0.3, 1.2], up: [1.2, 2.6], gravity: 3.2, drag: 0.9, curl: 0.9, curlFreq: 1.4, alpha: 'flickerOut', blend: 'add', layer: 'air', vary: 0.7 },
  dust: { kind: 'smoke', life: [0.5, 1.1], lifeDist: 'long', size: [0.12, 0.3], sizeCurve: 'smoke', speed: [0.6, 1.8], dir: 'radial', up: [0.05, 0.2], drag: 3.2, alphaMax: 0.45, alpha: 'bell', layer: 'env', vary: 0.5 },
  lightning: { kind: 'bolt', life: [0.035, 0.09], lifeDist: 'short', len: [0.25, 0.6], size: [0.02, 0.03], w: 0.012, branches: 1, alpha: 'spike', blend: 'add', layer: 'air', vary: 0.5 },
  spark: { kind: 'dspark', life: [0.08, 0.3], lifeDist: 'short', size: [0.015, 0.045], speed: [2.5, 6], up: [0.4, 1.6], drag: 4, gravity: 2, stretch: 0.07, alpha: 'spikeFade', blend: 'add', layer: 'air', vary: 0.6 },
  shadow: { kind: 'mist', life: [0.4, 0.9], size: [0.15, 0.3], sizeCurve: 'fadeOutSoft', speed: [0.1, 0.4], spawn: { kind: 'ring', r: 1.0, z: [0.3, 2] }, attract: 7, consume: 0.12, noise: 0.04, curl: 0.5, alphaMax: 0.6, alpha: 'bell', layer: 'lower', vary: 0.5 },
  tornShadow: { kind: 'shard', life: [0.25, 0.6], size: [0.05, 0.12], aspect: [0.12, 0.25], speed: [0.3, 1.0], spawn: { kind: 'ring', r: 0.9, z: [0.4, 2] }, attract: 9, consume: 0.1, alignVel: true, drag: 1, alpha: 'flickerOut', layer: 'air', vary: 0.7 },
  goldShard: { kind: 'shard', life: [0.35, 0.8], size: [0.03, 0.08], aspect: [0.25, 0.45], speed: [1, 2.6], up: [0.3, 1.2], dir: 'radial', spin: [3, 8], drag: 2.2, gravity: 1.2, glint: true, alpha: 'hold', layer: 'air', vary: 0.5 },
  glass: { kind: 'shard', life: [0.5, 1.0], size: [0.04, 0.1], aspect: [0.5, 0.9], speed: [1.5, 4], up: [1.5, 3.5], dir: 'radial', spin: [6, 14], gravity: 9, floor: 'bounce', drag: 0.6, glint: true, alpha: 'hold', alphaMax: 0.85, layer: 'air', vary: 0.7 },
  smoke: { kind: 'smoke', life: [0.6, 1.2], lifeDist: 'long', size: [0.15, 0.3], sizeCurve: 'smoke', up: [0.4, 0.9], speed: [0.1, 0.4], drag: 1.4, curl: 0.8, alphaMax: 0.5, alpha: 'bell', layer: 'air', vary: 0.5 },
  streak: { kind: 'streak', life: [0.06, 0.14], len: [0.8, 1.6], speed: [12, 20], dir: 'dir', spread: 0.2, alpha: 'spikeFade', blend: 'add', layer: 'fore' },
  glint: { kind: 'streak', life: [0.12, 0.2], len: [0.28, 0.42], speed: [0, 0], dir: 'dir', spread: 0, alpha: 'spikeFade', blend: 'add', layer: 'fore', vary: 0.2 },
  starFrag: { kind: 'orbit', symbol: 'star', orbitR: 0.75, orbit: 1.1, life: [0.8, 1.6], lifeDist: 'long', size: [0.02, 0.035], space: 'local', spawn: { z: [1, 3] }, alpha: 'bell', blend: 'add', layer: 'bodyAura', rot: [0, 6.28] },
};
export const MATERIAL_IDS = Object.keys(MATERIALS);

export function defineMat(name, material, over = {}) {
  const base = MATERIALS[material];
  if (!base) throw new Error(`fx3: unknown material ${material}`);
  defineV(name, { ...base, ...over, spawn: { ...(base.spawn || {}), ...(over.spawn || {}) } });
  return name;
}
