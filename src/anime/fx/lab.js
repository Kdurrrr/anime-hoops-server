// fx/lab.js - anime.html?lab=fx: the fx toolkit on the running game, with a keyboard showcase (dev only).
// The four profiles below are DEMOS that prove the aura engine can make four clearly different looks; they are not
// the Styles' official auras (Agents 04-07 write those in styles/<id>/fx.js).
//
// Keys (digits and punctuation only, so the game's keys still play):
//   1 particle shapes   2 lightning        3 shockwaves      4 decals + glyphs   5 impact frame (cycles)
//   6 typography (cycles)   7 overlays (cycles)   8 afterimage dash   9 cycle demo auras on both players
//   0 cycle aura level      - fire 'steal' + 'ankle' reactions      ' stress burst (3 s of heavy effects)
//   [ quality   ] reduced flash   \ reduced motion   ; sound tour   ` stats overlay
//   fx2 (directive 08):  = cycle the volume II auras (emperor, copycat, giant, phantom, vision, copycat awake,
//   giant 2025 palette, pairs)   , fire the next impact of your aura   . reduced cinematic   / phantom vanish +
//   screen mist + reappear
//   dunk impacts (directive 09 A09):  Home cycle Style (neutral + 8)   PageUp / PageDown tier up / down   End fire an impact
//   at your feet   Insert cycle floor material (wood, concrete, stone)   window.fxLab.dunkCost(frames) -> ms per frame
//   window.fxLab.bench(seconds) -> { mean, p95, max } ms of fx work per frame (with the current auras)
//   window.fxLab.setV2(i) / fxLab.v2Cost(i, frames) (hidden-page safe: pumps anime.tick)
import { install as installFx, definePreset, rampOf } from './index.js';
import { pixelText } from '../../render/pixelfont.js';

// ---------------------------------------------------------------- demo presets
function presets() {
  // Jackpot-ish: emerald flame motes, gold sparks, cards, coins, chips, dice, sevens
  definePreset('lab.jp.mote', { shape: 'ember', colors: ['#e8fff0', '#22e978', '#087a47'], life: [0.5, 1.0], size: [1, 2.2], up: [1.5, 3.2], speed: [0.2, 1], drag: 1.2, turb: 3, blend: 'add', alpha: 'fadeOutSoft', flicker: 0.12, spawn: { kind: 'disc', r: 0.3 } });
  definePreset('lab.jp.gold', { shape: 'spark', colors: ['#fff6c0', '#ffc84d', '#b8860b'], life: [0.2, 0.45], speed: [4, 9], up: [2, 6], gravity: 18, drag: 2, stretch: 0.035, blend: 'add', alpha: 'spikeFade' });
  definePreset('lab.jp.card', { shape: 'card', colors: ['#ffc84d', '#ffe9a3'], core: '#fff8e8', back: '#5a2a9a', outline: '#7434c8', size: [3, 4.2], life: [0.9, 1.5], speed: [1, 3], up: [1.5, 3.5], gravity: 1.5, drag: 1.4, spin: [1, 3], flip: [4, 9], alpha: 'holdIn' });
  definePreset('lab.jp.coin', { shape: 'coin', colors: ['#f2c230'], back: '#b8860b', core: '#fff6c0', size: [2, 3], life: [0.9, 1.3], speed: [2, 5], up: [5, 9], gravity: 24, flip: [8, 14], floor: 'bounce', alpha: 'hold' });
  definePreset('lab.jp.chip', { shape: 'chip', colors: ['#d01818', '#22e978', '#7434c8', '#2a2a3a'], colorMode: 'random', back: '#101313', size: [2.5, 3.5], life: [0.9, 1.3], speed: [3, 6], up: [4, 8], gravity: 22, spin: [2, 6], floor: 'bounce', alpha: 'hold' });
  definePreset('lab.jp.die', { shape: 'die', colors: ['#f4f0ff'], core: '#f4f0ff', outline: '#2a1c36', size: [3, 3.8], life: [1, 1.4], speed: [2, 4], up: [5, 8], gravity: 24, spin: [2, 5], flip: [6, 10], floor: 'bounce', alpha: 'hold' });
  definePreset('lab.jp.seven', { shape: 'glyph7', colors: ['#ffe9a3', '#ffc84d', '#d08a10'], outline: '#101313', size: [5, 7.5], life: [0.8, 1.1], up: [3, 5], speed: [0.5, 1.5], gravity: 5, alpha: 'holdIn' });
  definePreset('lab.jp.frag', { shape: 'shard', colors: ['#e8fff0', '#22e978', '#087a47'], size: [1.4, 2.4], life: [0.25, 0.5], speed: [3, 7], up: [1, 3], spin: [6, 12], gravity: 10, drag: 2, blend: 'add' });
  definePreset('lab.jp.confetti', { shape: 'shard', colors: ['#ffc84d', '#22e978', '#ff4f7a', '#c8ffdc', '#7434c8'], colorMode: 'random', size: [1.2, 2], life: [1, 1.6], speed: [3, 7], up: [6, 10], gravity: 9, drag: 1.5, turb: 5, spin: [4, 10], alpha: 'hold' });
  // Sniper-ish: quiet stars, orbiting points, star bursts
  definePreset('lab.sn.star', { shape: 'star4', colors: ['#f4fff9', '#a1ffdc', '#36e78c'], life: [0.7, 1.3], size: [1, 2.6], speed: [0.1, 0.4], up: [0.2, 0.6], drag: 1, blend: 'add', alpha: 'bell', flicker: 0.08 });
  definePreset('lab.sn.orbit', { shape: 'sigil', colors: ['#f4fff9', '#a1ffdc'], core: '#ffffff', life: [1.4, 2.2], size: [1, 2.2], orbit: 2.4, follow: true, spawn: { kind: 'ring', r: 1.5, z: [2.2, 5] }, blend: 'add', alpha: 'bell' });
  definePreset('lab.sn.burst', { shape: 'spark', colors: ['#ffffff', '#a1ffdc', '#36e78c'], dir: 'random', life: [0.15, 0.3], speed: [8, 14], drag: 6, stretch: 0.04, blend: 'add', alpha: 'spikeFade' });
  definePreset('lab.sn.dust', { shape: 'px', colors: ['#e8e3a0', '#a1ffdc'], life: [0.6, 1], size: 1, up: [0.3, 0.8], speed: [0.1, 0.3], drag: 1, blend: 'add', alpha: 'bell' });
  // Lock-ish: heavy violet shards, hex panels, dark pressure smoke
  definePreset('lab.lk.shard', { shape: 'shard', colors: ['#f6ecff', '#a44dff', '#5b28d7'], size: [1.5, 3], life: [0.7, 1.2], speed: [0.4, 1.2], up: [0.2, 0.7], spin: [0.6, 1.6], drag: 2, blend: 'add', alpha: 'heavy' });
  definePreset('lab.lk.hex', { shape: 'hex', colors: ['#e2caff', '#a44dff', '#5b28d7'], size: [2, 3.4], life: [0.6, 1], up: [0.4, 1], spin: [0.3, 0.8], blend: 'add', alpha: 'bell' });
  definePreset('lab.lk.press', { shape: 'smoke', colors: ['#2a1450', '#170c2c'], size: [2.5, 5], sizeCurve: 'smoke', life: [0.8, 1.4], speed: [0.4, 1.1], dir: 'radial', spawn: { kind: 'ring', r: 0.6 }, alphaMax: 0.75, layer: 'ground', alpha: 'bell' });
  definePreset('lab.lk.impact', { shape: 'shard', colors: ['#ffffff', '#e2caff', '#a44dff', '#5b28d7'], count: [16, 30], size: [1.5, 3], life: [0.25, 0.55], speed: [6, 14], drag: 4, spin: [4, 10], blend: 'add' });
  // Flash-ish: sparks, bolt fragments, ions, dust
  definePreset('lab.fl.spark', { shape: 'spark', colors: ['#fffbe0', '#ffd52a', '#f57d19'], life: [0.12, 0.3], speed: [6, 14], up: [1, 4], gravity: 14, drag: 3, stretch: 0.03, blend: 'add', alpha: 'spikeFade' });
  definePreset('lab.fl.bolt', { shape: 'bolt', colors: ['#fffbe0', '#ffd52a'], core: '#ffffff', size: [2, 3.5], life: [0.06, 0.14], speed: [0.5, 2], blend: 'add', alpha: 'one' });
  definePreset('lab.fl.ion', { shape: 'ember', colors: ['#fffbe0', '#ffd52a', '#8d4d0a'], trail: 4, life: [0.2, 0.4], size: [1, 1.8], speed: [1, 3], up: [0.5, 2], drag: 2, blend: 'add' });
  definePreset('lab.fl.dust', { shape: 'smoke', colors: ['#a0602a', '#8d4d0a'], size: [2, 4], sizeCurve: 'smoke', life: [0.3, 0.6], speed: [1, 3], layer: 'ground', alphaMax: 0.6, alpha: 'fadeOut' });
  // generic showcase shapes
  definePreset('lab.smoke', { shape: 'smoke', colors: ['#cfd6ff', '#6a6a8a'], size: [2, 4], sizeCurve: 'smoke', life: [0.8, 1.2], up: [1, 2], speed: [0.3, 1], drag: 1, alphaMax: 0.8, alpha: 'bell' });
  definePreset('lab.notes', { shape: 'note', colors: ['#ffe9a3', '#ffc84d'], size: [3, 4], life: [0.9, 1.3], up: [2, 3], speed: [0.3, 0.8], drag: 1, turb: 2, alpha: 'holdIn' });
  definePreset('lab.star5', { shape: 'star5', colors: ['#ffffff', '#ffd52a'], size: [2, 4], life: [0.5, 0.9], spin: [2, 4], up: [1, 2], blend: 'add', alpha: 'bell' });
  definePreset('lab.diamond', { shape: 'diamond', colors: ['#bff4ff', '#40c8f0'], size: [1.5, 3], life: [0.5, 0.9], up: [1, 3], gravity: 3, blend: 'add' });
  definePreset('lab.arc', { shape: 'arc', colors: ['#ffffff', '#ffd52a'], size: [3, 6], sizeCurve: 'grow', life: [0.3, 0.5], spin: [4, 8], blend: 'add' });
  definePreset('lab.ring', { shape: 'ring', colors: ['#ffffff', '#a1ffdc'], size: [1, 5], sizeCurve: 'grow', life: [0.4, 0.6], blend: 'add' });
}

// ---------------------------------------------------------------- the four demo profiles
const JACKPOT = {
  id: 'lab.jackpot', blend: 3.5, pulse: { rate: 1.6, depth: 0.16 },
  ground: [
    { type: 'disc', r: [0.9, 1.7], col: '#087a47', density: [0.18, 0.42] },
    { type: 'flameRing', r: [1.0, 1.7], teeth: 9, jag: [0.25, 0.55], cols: ['#22e978', null], w: 1, spin: 0.9 },
    { type: 'arcs', r: [1.7, 2.3], n: 2, span: 0.6, spin: -1.4, col: '#ffc84d', w: 1, detail: 0.7 },
  ],
  light: { col: '#22e978', r: [1.6, 3], k: [0.25, 0.65] },
  outline: { cols: ['#087a47', '#22e978'], thick: [0.25, 0.9], pulse: 1.6, protrude: [1, 10], alpha: [0.5, 1], add: true },
  tongues: [
    { variant: 'flame', rate: [3, 10], max: [2, 6], len: [1.6, 3.2], w: [3, 5], life: [0.4, 0.7], cols: ['#1aa860', '#0b6a3e', '#063a22'], rise: 0.9, bend: 1.2, spread: 0.8, curl: 0.8, add: false },
    { variant: 'flame', rate: [5, 22], max: [3, 12], len: [1.2, 2.8], w: [2, 4], life: [0.3, 0.6], cols: ['#e8fff0', '#22e978', '#0f8f6a'], rise: 1, bend: 1.3, spread: 0.6, curl: 1.4 },
  ],
  particles: [
    { preset: 'lab.jp.mote', rate: [3, 16], at: 'feet', r: 1 },
    { preset: 'lab.jp.gold', rate: [0, 5], at: 'body', layer: 'air' },
    { preset: 'lab.jp.card', rate: [0, 0.9], at: 'ring', r: 1.5, z: [2, 5] },
  ],
  trail: { joint: 'body', cols: ['#e8fff0', '#22e978', '#087a47'], width: 5, life: 0.32, minSpeed: 8, breakPreset: 'lab.jp.frag', breakAngle: 0.8 },
  afterimage: { col: '#22e978', minK: 0.7, every: 0.07, minSpeed: 14, life: 0.22, alpha: 0.4, add: true },
  react: {
    footPlant: [{ burst: 'lab.jp.mote', n: 3 }],
    bounce: [{ ring: { kind: 'ellipse', r0: 0.2, r1: 1.3, life: 0.22, w: 2, cols: ['#ffffff', '#ffc84d', '#b8860b'] } }, { burst: 'lab.jp.gold', n: 4 }],
    hardStop: [{ ring: { kind: 'crescent', r0: 0.6, r1: 2.6, life: 0.3, w: 3, arc: 2.6, cols: ['#ffffff', '#c8ffdc', '#22e978'], dir: 'with' } }, { burst: 'lab.jp.frag', n: 10, dir: 'with', spread: 1.6 }, { pulse: 0.35 }],
    accel: [{ decal: 'streak', alongDir: true, r: 2.2, col: '#22e978', life: 0.5, w: 1 }],
    steal: [{ impact: { dur: 0.06, flash: { r: 2.5, col: '#c8ffdc' }, ring: { r1: 5, col: '#22e978' } } }, { pulses: { kind: 'jagged', n: 3, gap: 0.06, r1: 4, cols: ['#ffffff', '#22e978', '#087a47'], w: 3 } }, { burst: 'lab.jp.card', n: 6 }, { burst: 'lab.jp.coin', n: 8 }, { burst: 'lab.jp.seven', n: 3, at: 0.08 }, { sfx: 'chime' }, { pulse: 0.6 }, { flash: '#ffffff' }],
    ankle: [{ crawl: { n: 4, len: 2.5, cols: ['#ffffff', '#22e978', '#7434c8'] } }, { burst: 'lab.jp.chip', n: 8 }, { text: 'CRASH!', as: 'stamp', pal: ['#ffe9a3', '#ffc84d'], rim: '#087a47' }, { pulses: { kind: 'ellipse', n: 2, r1: 3.5, cols: ['#ffffff', '#22e978'] } }, { sfx: 'shatter' }, { shake: 2 }],
  },
};
const SNIPER = {
  id: 'lab.sniper', blend: 2.5, pulse: { rate: 0.5, depth: 0.1 },
  ground: [
    { type: 'glyph', glyph: 'reticle', r: [1.2, 1.7], spin: 0.25, col: '#36e78c', alpha: [0.5, 0.9] },
    { type: 'glyph', glyph: 'ticks', r: [1.9, 2.4], spin: -0.12, col: '#a1ffdc', n: 24, alpha: [0.35, 0.7], detail: 0.6 },
    { type: 'glyph', glyph: 'constellation', r: [1.5, 2.1], spin: 0.06, col: '#e8e3a0', n: 7, seed: 11, alpha: [0.3, 0.8], detail: 0.8 },
  ],
  light: { col: '#36e78c', r: [1.2, 2], k: [0.15, 0.35] },
  outline: { cols: ['#0c553d', '#a1ffdc'], thick: [0.05, 0.35], pulse: 0.6, protrude: [0, 2], alpha: [0.35, 0.8], add: true },
  tongues: { variant: 'geometric', rate: [1, 5], max: [2, 6], len: [1, 2], w: [1.5, 3], life: [0.8, 1.4], cols: ['#f4fff9', '#36e78c', '#0c553d'], rise: 0.5, spread: 0.9, spin: 0.4 },
  particles: [
    { preset: 'lab.sn.orbit', rate: [0.6, 3], at: 'feet', layer: 'body' },
    { preset: 'lab.sn.star', rate: [0.5, 4], at: 'ring', r: 1.4, z: [1, 6] },
    { preset: 'lab.sn.dust', rate: [1, 5], at: 'body' },
  ],
  trail: { joint: 'body', cols: ['#ffffff', '#a1ffdc', '#36e78c'], width: 2, life: 0.45, minSpeed: 10, taper: 1.5, breakAngle: 2.5 },
  react: {
    footPlant: [{ ring: { kind: 'circle', r0: 0.1, r1: 0.6, life: 0.2, w: 1, squash: 0.6, cols: ['#ffffff', '#a1ffdc'] } }],
    bounce: [{ burst: 'lab.sn.star', n: 2 }],
    hardStop: [{ ring: { kind: 'star', n: 8, r0: 0.5, r1: 2.2, life: 0.3, w: 1, cols: ['#ffffff', '#a1ffdc', '#36e78c'] } }],
    release: [{ impact: { dur: 0.05, flash: { r: 1.5, col: '#f4fff9' }, star: { r: 3 } } }, { burst: 'lab.sn.burst', n: 14 }, { sfx: 'chime' }],
    steal: [{ ring: { kind: 'star', n: 8, r1: 3, cols: ['#ffffff', '#a1ffdc', '#36e78c'] } }, { burst: 'lab.sn.burst', n: 16 }, { decal: 'glyph', glyph: 'reticle', r: 2.2, col: '#36e78c', life: 1, spin: 1 }, { sfx: 'chime' }],
    ankle: [{ decal: 'glyph', glyph: 'constellation', r: 2.5, n: 8, col: '#e8e3a0', life: 1.2 }, { burst: 'lab.sn.star', n: 10 }, { text: 'TOO SLOW', as: 'stamp', pal: ['#f4fff9', '#36e78c'], rim: '#0c553d' }],
  },
};
const LOCK = {
  id: 'lab.lock', blend: 1.8, pulse: { rate: 0.7, depth: 0.22 },
  ground: [
    { type: 'disc', r: [1.2, 2.2], col: '#05020c', density: [0.35, 0.7], add: false, stretch: 0.1 },
    { type: 'hexgrid', r: [1.4, 2.4], cell: 5, col: '#5b28d7', alpha: [0.4, 0.8] },
    { type: 'pressure', r0: 0.8, r1: [2.2, 3.2], n: 3, rate: 0.45, col: '#a44dff', w: 2 },
    { type: 'glyph', glyph: 'hexring', r: [1.5, 2.6], spin: 0.15, col: '#e2caff', alpha: [0.3, 0.7], detail: 0.7 },
  ],
  light: { col: '#5b28d7', r: [2, 3.4], k: [0.2, 0.5] },
  outline: { cols: ['#54225f', '#a44dff'], thick: [0.5, 1], pulse: 0.8, protrude: [0, 4], alpha: [0.6, 1], add: true },
  tongues: [
    { variant: 'pressure', rate: [1, 4], max: [2, 5], len: [1.2, 2.4], w: [2, 4], life: [0.8, 1.3], cols: ['#f6ecff', '#a44dff', '#54225f'], h: [0, 0.2], front: 0.8 },
    { variant: 'flame', rate: [2, 8], max: [2, 7], len: [1.0, 2.0], w: [2, 4], life: [0.6, 1.0], cols: ['#e2caff', '#a44dff', '#5b28d7'], rise: 0.8, bend: 0.3, spread: 0.7, curl: 0.6, stretch: 0.1, front: 0.35 },
  ],
  particles: [
    { preset: 'lab.lk.shard', rate: [1, 6], at: 'ring', r: 1.6, z: [0.5, 4] },
    { preset: 'lab.lk.hex', rate: [0, 1.5], at: 'body' },
    { preset: 'lab.lk.press', rate: [1, 4], at: 'feet', layer: 'ground' },
  ],
  react: {
    footPlant: [{ ring: { kind: 'hex', r0: 0.3, r1: 1.2, life: 0.35, w: 2, cols: ['#e2caff', '#a44dff', '#5b28d7'] } }, { decal: 'crack', r: 0.9, branches: 3, life: 0.8, col: '#2a1450', w: 1 }],
    hardStop: [{ pulses: { kind: 'hex', n: 2, gap: 0.1, r1: 3, w: 3, life: 0.45, cols: ['#ffffff', '#a44dff', '#54225f'], radius: 'heavy' } }, { sfx: 'thud' }],
    block: [{ impact: { dur: 0.08, flash: { r: 2, col: '#f6ecff' }, ring: { r1: 4, col: '#a44dff', w: 4 } } }, { burst: 'lab.lk.impact' }, { ring: { kind: 'hex', r0: 0.5, r1: 3.5, w: 3, cols: ['#ffffff', '#a44dff'] } }, { sfx: 'thud' }, { sfx: 'shatter' }, { shake: 3 }, { pulse: 0.8 }, { flash: '#f6ecff' }],
    steal: [{ decal: 'crack', r: 2.4, branches: 6, life: 2, col: '#170c2c', col2: '#a44dff', w: 1 }, { burst: 'lab.lk.impact', n: 18 }, { sfx: 'thud' }, { shake: 2.5 }],
    ankle: [{ decal: 'crack', r: 2.8, branches: 7, life: 2.4, col: '#170c2c', col2: '#e2caff', w: 2 }, { text: 'LOCKED', as: 'stamp', pal: ['#f6ecff', '#a44dff'], rim: '#170c2c' }, { pulses: { kind: 'hex', n: 3, r1: 4, cols: ['#ffffff', '#a44dff'] } }, { sfx: 'thud' }],
  },
};
const FLASH = {
  id: 'lab.flash', blend: 6, flicker: 0.25,
  ground: [
    { type: 'pulse', r: [1, 1.6], rate: 2.5, col: '#ffd52a', w: 1 },
    { type: 'streaks', n: 5, len: [1.6, 3.2], col: '#ffd52a' },
    { type: 'crackle', rate: [0.5, 4], len: [1, 2], n: 2, cols: ['#fffbe0', '#ffd52a', '#f57d19'] },
  ],
  light: { col: '#ffae19', r: [1.4, 2.6], k: [0.2, 0.5] },
  outline: { cols: ['#f57d19', '#ffd52a'], thick: [0.1, 0.6], pulse: 3, protrude: [2, 14], alpha: [0.4, 1], add: true },
  tongues: { variant: 'electric', rate: [3, 16], max: [2, 8], len: [0.8, 1.8], w: [1, 2], life: [0.06, 0.14], cols: ['#ffffff', '#ffd52a', '#f57d19'], rise: 0.5, bend: 1.6, spread: 0.9 },
  bolts: { rate: [2, 14], r: 1.3, cols: ['#fffbe0', '#ffd52a', '#f57d19'], w: 1, life: [0.05, 0.12], branches: [0, 2] },
  particles: [
    { preset: 'lab.fl.ion', rate: [2, 12], at: 'body', layer: 'air' },
    { preset: 'lab.fl.bolt', rate: [0, 4], at: 'ring', r: 1.2, z: [0.5, 5], layer: 'air' },
  ],
  trail: { joint: 'body', cols: ['#ffffff', '#ffd52a', '#f57d19'], width: 4, life: 0.4, minSpeed: 6, maxSpeed: 22, taper: 0.9, breakPreset: 'lab.fl.spark', breakAngle: 0.7, breakN: 8 },
  afterimage: { col: '#ffd52a', minK: 0.45, every: 0.045, minSpeed: 11, life: 0.2, alpha: 0.5, add: true },
  react: {
    footPlant: [{ burst: 'lab.fl.spark', n: 5, dir: 'back', spread: 1.5 }, { crawl: { n: 1, len: 1.2, life: [0.05, 0.1] }, chance: 0.5 }],
    hardStop: [{ crawl: { n: 5, len: 2.4 } }, { ring: { kind: 'jagged', r0: 0.4, r1: 2.6, life: 0.25, w: 2, cols: ['#ffffff', '#ffd52a', '#f57d19'] } }, { burst: 'lab.fl.spark', n: 14 }, { burst: 'lab.fl.dust', n: 6 }, { sfx: 'zap' }],
    accel: [{ decal: 'streak', alongDir: true, r: 3, col: '#ffd52a', life: 0.4, w: 1 }, { burst: 'lab.fl.dust', n: 4, dir: 'back', spread: 0.8 }, { sfx: 'whoosh', v: 0.6 }],
    steal: [{ strike: {} }, { impact: { dur: 0.06, flash: { r: 2.5, col: '#fffbe0' }, lines: { n: 18, col: '#ffd52a', inner: 0.35 } } }, { burst: 'lab.fl.spark', n: 20 }, { sfx: 'zap' }, { pulse: 0.7 }],
    ankle: [{ crawl: { n: 6, len: 3 } }, { text: 'TOO SLOW', as: 'stamp', pal: ['#fffbe0', '#ffd52a'], rim: '#8d4d0a' }, { sfx: 'zap' }, { shake: 2 }],
  },
};
export const DEMO_PROFILES = { jackpot: JACKPOT, sniper: SNIPER, lock: LOCK, flash: FLASH };

// ---------------------------------------------------------------- the lab
export function install(anime) {
  presets();
  const fx = installFx(anime);
  // (lab convenience: skip the kit pick once, whenever it first shows up - the page opens it after loading profiles)
  let started = false;
  const skipPick = () => { if (!started && anime.hud?.picking && anime.player) { started = true; anime.hud.closePick(); anime.startGame(); } };
  const CYCLE = [null, ['jackpot', 'jackpot'], ['sniper', 'sniper'], ['lock', 'lock'], ['flash', 'flash'], ['flash', 'lock'], ['jackpot', 'sniper']];
  const LEVELS = ['hint', 'active', 'awakened', 'max'];
  let ci = 0, li = 2, impI = 0, typeI = 0, ovI = 0, showStats = true, stress = 0, statStr = '', statT = 0;
  const att = new Map();                            // athlete -> aura
  // fx2 profiles (directive 08): [yours, theirs] as fx.v2.profile ids (or [id, opts])
  const V2CYCLE = [null, ['emperor', 'emperor'], ['copycat', 'copycat'], ['giant', 'giant'], ['phantom', 'phantom'], ['emperorVision', 'emperor'], ['copycatAwake', 'phantom'], [['giant', { palette: 'footage2025' }], ['giant', { palette: 'directive' }]], ['emperor', 'phantom'], ['giant', 'copycat']];
  let v2i = 0, impN = 0;
  const att2 = new Map();
  function applyV2() {
    for (const a of att2.values()) a.detach(true);
    att2.clear();
    const c = V2CYCLE[v2i];
    if (!c) return;
    const ps = [you(), them()];
    ps.forEach((p, i) => {
      if (!p) return;
      const [id, opts] = Array.isArray(c[i]) ? c[i] : [c[i], undefined];
      const other = ps[1 - i];
      const au = fx.v2.aura(p, id, LEVELS[li], { profileOpts: opts, threats: () => (other ? [other] : []) });
      if (au && id.startsWith('copycat')) au.setAccents(['#22e978', '#a44dff']);
      if (au) att2.set(p, au);
    });
  }
  const you = () => anime.player, them = () => anime.match?.opponent;
  function applyAuras() {
    for (const a of att.values()) a.detach(true);
    att.clear();
    const c = CYCLE[ci];
    if (!c) return;
    const ps = [you(), them()];
    ps.forEach((p, i) => { if (p) att.set(p, fx.aura(p, DEMO_PROFILES[c[i]], LEVELS[li])); });
  }
  const P = () => { const p = you(); return { x: p.pos.x, y: p.pos.y, z: 0, dir: p.facing || 0 }; };
  const ahead = (d) => { const p = you(), f = p.facing || 0; return { x: p.pos.x + Math.cos(f) * d, y: p.pos.y + Math.sin(f) * d, z: 0, dir: f }; };
  const ACTIONS = {
    Digit1() {
      const p = you(), list = ['lab.jp.card', 'lab.jp.coin', 'lab.jp.chip', 'lab.jp.die', 'lab.jp.seven', 'lab.sn.star', 'lab.lk.shard', 'lab.lk.hex', 'lab.fl.bolt', 'lab.fl.spark', 'lab.smoke', 'lab.notes', 'lab.star5', 'lab.diamond', 'lab.arc', 'lab.ring', 'lab.jp.confetti', 'lab.fl.ion'];
      list.forEach((n, i) => { const a = (i / list.length) * Math.PI * 2; fx.burst(n, p.pos.x + Math.cos(a) * 5, p.pos.y + Math.sin(a) * 3.2, 2, { n: 6 }); });
      fx.label('PARTICLES', p.pos.x, p.pos.y, 8);
    },
    Digit2() {
      const p = you(), o = them();
      if (o) fx.bolt(p, o, { jA: 'hand', jB: 'chest', life: [0.5, 0.6], regen: [0.04, 0.07], branches: [2, 4], w: 2 });
      fx.arcs(p, { n: 5, cols: ['#fffbe0', '#bff4ff', '#40c8f0'] });
      fx.crawl(p.pos.x, p.pos.y, { n: 5, len: 3.5 });
      const a = ahead(6); fx.strike(a.x, a.y, { cols: ['#ffffff', '#ffd52a', '#f57d19'] }); fx.glow(a.x, a.y, 0, { r: 3, col: '#ffd52a', life: 0.3 });
      fx.sfx('zap', a.x, a.y);
    },
    Digit3() {
      const kinds = ['circle', 'ellipse', 'hex', 'jagged', 'crescent', 'directional', 'arcs', 'star', 'rays'], p = you();
      kinds.forEach((k, i) => fx.ring(p.pos.x - 16 + i * 4, p.pos.y + 4, i % 2 ? 0 : 3, { kind: k, r0: 0.3, r1: 1.8, life: 1.2, w: 2, dir: -Math.PI / 2, spin: 1.5, cols: ['#ffffff', ['#a1ffdc', '#ffd52a', '#a44dff'][i % 3], '#087a47'] }));
      fx.pulses(p.pos.x, p.pos.y, 0, { kind: 'ellipse', n: 4, gap: 0.1, r1: 4, life: 0.6, cols: ['#ffffff', '#22e978'] });
      fx.sfx('impact', p.pos.x, p.pos.y);
    },
    Digit4() {
      const p = you(), g = ['ticks', 'reticle', 'hexgrid', 'hexring', 'card', 'star', 'constellation', 'seven', 'dice'];
      g.forEach((k, i) => fx.decal('glyph', p.pos.x - 16 + i * 4, p.pos.y - 5, { glyph: k, r: 1.6, n: k === 'hexgrid' ? 4 : k === 'star' ? 5 : 12, col: ['#a1ffdc', '#ffd52a', '#a44dff'][i % 3], life: 3, spin: 0.6 }));
      fx.decal('crack', p.pos.x - 6, p.pos.y + 5, { r: 2.6, branches: 6, life: 3, col: '#170c2c', col2: '#a44dff', w: 1 });
      fx.decal('scorch', p.pos.x, p.pos.y + 5, { r: 1.8, col: '#140c08', life: 3 });
      fx.decal('streak', p.pos.x + 4, p.pos.y + 5, { r: 5, rot: 0, col: '#ffd52a', life: 3, w: 1 });
    },
    Digit5() {
      const p = you(), o = them(), v = impI++ % 4;
      if (v === 0) fx.impact({ x: p.pos.x, y: p.pos.y, z: 3, dur: 0.09, bg: '#f04040', who: o ? [p, o] : [p], silCol: '#101313', lines: { n: 26, col: '#101313', inner: 0.3 }, shake: 3 });
      if (v === 1) fx.impact({ x: p.pos.x, y: p.pos.y, z: 3, dur: 0.1, flash: { r: 3 }, invert: { r: 4 }, ring: { r1: 6, col: '#ffffff' }, kick: { dx: 4, dy: 0 } });
      if (v === 2) fx.impact({ x: p.pos.x, y: p.pos.y, z: 3, dur: 0.1, desat: { r: 7 }, invert: { half: true, dir: p.facing || 0 }, shake: 2 });
      if (v === 3) fx.impact({ x: p.pos.x, y: p.pos.y, z: 4, dur: 0.1, bg: '#ffc84d', who: [p], silCol: '#101313', lines: { n: 20, col: '#ffffff', inner: 0.4 }, star: { r: 4 } });
      fx.sfx('impact', p.pos.x, p.pos.y);
    },
    Digit6() {
      const p = you(), o = them() || p, v = typeI++ % 6;
      if (v === 0) { fx.title('ALL IN', { pal: ['#d6ffe0', '#22e978'], rim: '#087a47' }); fx.sfx('charge'); }
      if (v === 1) { fx.title('777', { pal: ['#fff6c0', '#ffc84d'], rim: '#d01818' }); fx.sfx('coin'); }
      if (v === 2) { fx.title('I AM SPEED', { pal: ['#fffbe0', '#ffd52a'], rim: '#8d4d0a' }); fx.sfx('zap'); }
      if (v === 3) { fx.moveName('LUCKY BOUNCE', { pal: ['#d6ffe0', '#22e978'] }); fx.sfx('cardFlick'); }
      if (v === 4) { fx.stamp('CRASH!', o.pos.x, o.pos.y, 6); fx.label('+2', p.pos.x, p.pos.y, 7, { pal: ['#fff6c0', '#ffc84d'] }); fx.sfx('impact', o.pos.x, o.pos.y); }
      if (v === 5) { fx.banner('SCORE', { band: '#22e978', pal: ['#ffffff', '#e8fff0'] }); fx.sfx('chime'); }
    },
    Digit7() {
      const v = ovI++ % 5;
      if (v === 0) fx.screen('letterbox', { life: 1.6, in: 0.2, out: 0.25 });
      if (v === 1) { fx.screen('dim', { life: 1.2, a: 0.5 }); fx.screen('vignette', { life: 1.2, a: 0.8 }); }
      if (v === 2) fx.screen('flood', { life: 1, col: '#7434c8', a: 0.8 });
      if (v === 3) fx.screen('mono', { life: 1.2, a: 1, tint: '#e8e0ff' });
      if (v === 4) { fx.screen('black', { life: 0.12, in: 0, out: 0.04 }); fx.screen('flash', { life: 0.12, col: '#ffffff', in: 0, out: 0.08 }); }
    },
    Digit8() {
      const p = you(), acts = [0, 0.05, 0.1, 0.15, 0.2, 0.25].map((t) => ({ afterimage: '#ffd52a', at: t, life: 0.35, alpha: 0.55, add: true }));
      fx.play(acts, P(), p);
      const tr = fx.trail(p, { joint: 'hand', cols: ['#ffffff', '#ffd52a', '#f57d19'], width: 3, life: 0.35, minSpeed: 0, minWidth: 2 });
      setTimeout(() => tr.stop(), 2500);
      fx.sfx('whoosh', p.pos.x, p.pos.y);
    },
    Digit9() { ci = (ci + 1) % CYCLE.length; applyAuras(); fx.label(CYCLE[ci] ? CYCLE[ci].join(' / ').toUpperCase() : 'AURAS OFF', you().pos.x, you().pos.y, 8); },
    Digit0() { li = (li + 1) % LEVELS.length; for (const a of att.values()) a.setLevel(LEVELS[li]); for (const a of att2.values()) a.setLevel(LEVELS[li]); fx.label(LEVELS[li].toUpperCase(), you().pos.x, you().pos.y, 8); },
    Equal() { v2i = (v2i + 1) % V2CYCLE.length; applyV2(); const c = V2CYCLE[v2i]; fx.label(c ? c.map((x) => (Array.isArray(x) ? `${x[0]} ${x[1].palette}` : x)).join(' / ').toUpperCase() : 'FX2 OFF', you().pos.x, you().pos.y, 8); },
    Comma() {
      const p = you(), o = them(), au = att2.get(p);
      if (!au) return;
      const names = Object.keys(au.prof.impacts || {}), name = names[impN++ % Math.max(1, names.length)];
      if (!name) return;
      fx.v2.impact(au.prof, name, { x: p.pos.x, y: p.pos.y, z: 0, dir: p.facing || 0, tx: o ? o.pos.x : p.pos.x + 8, ty: o ? o.pos.y : p.pos.y, tz: 4 }, p, au);
      if (au.prof.react?.success && name === 'steal') au.react('success');
      fx.label(name.toUpperCase(), p.pos.x, p.pos.y, 8);
    },
    Period() { fx.setFx({ reducedCine: !fx.Q.reducedCine }); fx.label(`CINE ${fx.Q.reducedCine ? 'REDUCED' : 'FULL'}`, you().pos.x, you().pos.y, 8); },
    Slash() {
      const p = you();
      let au = att2.get(p);
      if (!au) { au = fx.v2.aura(p, 'phantom', 'active'); att2.set(p, au); }
      const at = { x: p.pos.x, y: p.pos.y, z: 0, dir: p.facing || 0 };
      fx.v2.play(fx.v2.profile('phantom').react.vanish, at, p, au);
      fx.v2.impact('phantom', 'vanishingPoint', at, p, au);
      fx.v2.play([{ at: 1.4, v: 'phantom.ring' }, { at: 1.4, v: 'phantom.distort', n: 1 }], at, p, au);
      fx.label('VANISHING POINT', p.pos.x, p.pos.y, 8);
    },
    Minus() { const p = you(), o = them(); for (const [q, a] of att) { a.react('steal', { x: q.pos.x, y: q.pos.y, z: 2, dir: q.facing || 0 }); a.react('block', { x: q.pos.x, y: q.pos.y, z: 4, dir: q.facing || 0 }); } const a = att.get(p); if (a && o) a.react('ankle', { x: o.pos.x, y: o.pos.y, z: 0, dir: p.facing || 0 }); },
    Quote() { stress = 3; },
    BracketLeft() { fx.label(`QUALITY ${fx.cycleQuality().toUpperCase()}`, you().pos.x, you().pos.y, 8); },
    BracketRight() { fx.setFx({ reducedFlash: !fx.Q.reducedFlash }); fx.label(`FLASH ${fx.Q.reducedFlash ? 'REDUCED' : 'FULL'}`, you().pos.x, you().pos.y, 8); },
    Backslash() { fx.setFx({ reducedMotion: !fx.Q.reducedMotion }); fx.label(`MOTION ${fx.Q.reducedMotion ? 'REDUCED' : 'FULL'}`, you().pos.x, you().pos.y, 8); },
    Semicolon() { ['whoosh', 'impact', 'chime', 'zap', 'thud', 'shatter', 'coin', 'cardFlick', 'reelTick', 'charge'].forEach((n, i) => setTimeout(() => { fx.sfx(n); fx.label(n.toUpperCase(), you().pos.x, you().pos.y, 8, { lower: false }); }, i * 450)); },
    Backquote() { showStats = !showStats; },
    // dunk impacts: Home = Style, PageUp / PageDown = tier, End = fire at your feet, Insert = floor material
    Home() { dk.si = (dk.si + 1) % DK_STYLES.length; fx.label(`DUNK ${DK_STYLES[dk.si].toUpperCase()}`, you().pos.x, you().pos.y, 8); },
    PageUp() { dk.ti = Math.min(3, dk.ti + 1); fx.label(`TIER ${DK_TIERS[dk.ti].toUpperCase()}`, you().pos.x, you().pos.y, 8); },
    PageDown() { dk.ti = Math.max(0, dk.ti - 1); fx.label(`TIER ${DK_TIERS[dk.ti].toUpperCase()}`, you().pos.x, you().pos.y, 8); },
    Insert() { dk.mi = (dk.mi + 1) % DK_MATS.length; fx.dunk?.setSurface(DK_SURF[DK_MATS[dk.mi]]); fx.label(`FLOOR ${DK_MATS[dk.mi].toUpperCase()}`, you().pos.x, you().pos.y, 8); },
    End() { fireDunk(); },
  };
  const DK_STYLES = ['neutral', 'emperor', 'copycat', 'giant', 'phantom', 'flash', 'lock', 'sniper', 'jackpot'], DK_TIERS = ['ordinary', 'power', 'super', 'ultimate'];
  const DK_MATS = ['wood', 'concrete', 'stone'], DK_SURF = { wood: 'court', concrete: 'concrete', stone: 'stone' }, dk = { si: 0, ti: 1, mi: 0 };
  function fireDunk() {
    const p = you();
    if (!p || !fx.dunk) return null;
    const style = DK_STYLES[dk.si];
    return fx.dunk.test({ pos: { x: p.pos.x + Math.cos(p.facing || 0) * 3, y: p.pos.y + Math.sin(p.facing || 0) * 3 }, dir: { x: Math.cos(p.facing || 0), y: Math.sin(p.facing || 0) }, tier: DK_TIERS[dk.ti], style, originStyle: style === 'copycat' ? 'flash' : undefined, seed: (Math.random() * 4294967296) >>> 0 });
  }
  addEventListener('keydown', (e) => {
    if (e.repeat || anime.hud?.picking || !ACTIONS[e.code] || !you()) return;
    e.preventDefault();
    fx.initSfx();
    try { ACTIONS[e.code](); } catch (err) { window.__reportError?.(err, 'fx lab'); }
  });
  // keep the demo auras on whoever is playing (a new game makes new athletes)
  anime.hooks.frame.push((dt, sdt) => {
    skipPick();
    if (CYCLE[ci] && (!att.has(you()) || (them() && !att.has(them())))) applyAuras();
    if (V2CYCLE[v2i] && (!att2.has(you()) || (them() && !att2.has(them())))) applyV2();
    if (stress > 0) {
      stress -= dt;
      const p = you();
      if (p && Math.random() < 0.5) {
        const a = Math.random() * 6.28, x = p.pos.x + Math.cos(a) * 4, y = p.pos.y + Math.sin(a) * 3;
        fx.burst(['lab.jp.card', 'lab.jp.coin', 'lab.lk.impact', 'lab.fl.spark', 'lab.jp.confetti', 'lab.sn.burst'][(Math.random() * 6) | 0], x, y, 2, { n: 20 });
        fx.ring(x, y, 0, { kind: 'jagged', r1: 3, cols: ['#ffffff', '#ffd52a'] }); fx.crawl(x, y, { n: 2, len: 2 }); fx.decal('crack', x, y, { r: 1.5, life: 1 });
      }
    }
    statT -= dt;
    if (statT <= 0) {
      statT = 0.5;
      const c = fx.counts(), s = fx.stats;
      const v = fx.v2.counts();
      statStr = `FX2 P ${v.particles} A ${v.auras} T ${v.trails} U ${fx.v2.stats.update.toFixed(2)} D ${fx.v2.stats.drawMs.toFixed(2)}  FX ${s.frameMs.toFixed(2)}MS  U ${s.update.toFixed(2)} G ${s.ground.toFixed(2)} B ${(s.under + s.over).toFixed(2)} A ${s.air.toFixed(2)} S ${s.screen.toFixed(2)}  P ${c.particles} T ${c.tongues} L ${c.bolts}  DK ${fx.dunk ? fx.dunk.stats.frameMs.toFixed(2) : '-'}MS ${fx.dunk ? fx.dunk.recs.length : 0}R ${fx.dunk ? fx.dunk.particles.count : 0}P  ${fx.Q.quality.toUpperCase()}${fx.Q.reducedFlash ? ' RF' : ''}${fx.Q.reducedMotion ? ' RM' : ''}`;
    }
  });
  anime.hooks.draw.screen.push((c, W) => {
    if (!showStats) return;
    c.setTransform(1, 0, 0, 1, 0, 0);
    const t = pixelText(statStr || 'FX', ['#ffffff', '#cfd6ff']), t2 = pixelText('1 PARTS 2 BOLTS 3 RINGS 4 DECALS 5 IMPACT 6 TYPE 7 SCREEN 8 GHOSTS 9 AURAS 0 LEVEL - REACT [ Q ] F \\ M ; SFX = FX2 , HIT . CINE / MIST HOME STYLE PGUP PGDN TIER END DUNK INS FLOOR', ['#c4bfe4', '#a29cc9']);
    c.drawImage(t, 4, 4); c.drawImage(t2, 4, 15);
  });
  // performance: mean / p95 / max of everything fx did per frame, over `sec` seconds of real frames
  const bench = (sec = 4) => new Promise((res) => {
    const xs = [], end = performance.now() + sec * 1000;
    const f = () => { xs.push(fx.stats.frameMs); if (performance.now() < end) requestAnimationFrame(f); else { xs.sort((a, b) => a - b); res({ frames: xs.length, mean: +(xs.reduce((a, b) => a + b, 0) / xs.length).toFixed(3), p95: +xs[Math.floor(xs.length * 0.95)].toFixed(3), max: +xs[xs.length - 1].toFixed(3), counts: fx.counts(), quality: fx.Q.quality }); } };
    requestAnimationFrame(f);
  });
  // fx2 cost: profile pair i at the current level, `frames` frames pumped through anime.tick (works on a hidden page),
  // with the pair's impacts fired every 0.5 s; returns fx-only ms per frame (mean, p95) and the fx2 share
  const v2Cost = (i, frames = 240) => {
    v2i = i; applyV2();
    const xs = [], v2s = [];
    for (let f = 0; f < frames; f++) {
      if (f % 30 === 0) ACTIONS.Comma();
      anime.tick(1);
      xs.push(fx.stats.frameMs); v2s.push(fx.v2.stats.update + fx.v2.stats.drawMs);
    }
    xs.sort((a, b) => a - b); v2s.sort((a, b) => a - b);
    const mean = (a) => a.reduce((s2, x) => s2 + x, 0) / a.length;
    return { pair: V2CYCLE[i], level: LEVELS[li], quality: fx.Q.quality, frames, fxMean: +mean(xs).toFixed(3), fxP95: +xs[Math.floor(xs.length * 0.95)].toFixed(3), fx2Mean: +mean(v2s).toFixed(3), fx2P95: +v2s[Math.floor(v2s.length * 0.95)].toFixed(3), counts: fx.v2.counts() };
  };
  // dunk impact cost: `frames` frames pumped through anime.tick with one impact of every tier x Style fired in turn
  const dunkCost = (frames = 240) => {
    const xs = [];
    for (let f = 0; f < frames; f++) {
      if (f % 40 === 0) { dk.si = ((f / 40) | 0) % DK_STYLES.length; dk.ti = 3; fireDunk(); }
      anime.tick(1);
      xs.push(fx.dunk ? fx.dunk.stats.frameMs : 0);
    }
    xs.sort((a, b) => a - b);
    return { frames, mean: +(xs.reduce((a, b) => a + b, 0) / xs.length).toFixed(3), p95: +xs[Math.floor(xs.length * 0.95)].toFixed(3), max: +xs[xs.length - 1].toFixed(3), recs: fx.dunk ? fx.dunk.recs.length : 0 };
  };
  window.fxLab = { fx, ACTIONS, dunkCost, DEMO_PROFILES, bench, v2Cost, V2CYCLE, setAuras(i) { ci = i; applyAuras(); }, setV2(i) { v2i = i; applyV2(); }, setLevel(i) { li = i; for (const a of att.values()) a.setLevel(LEVELS[li]); for (const a of att2.values()) a.setLevel(LEVELS[li]); }, att, att2, rampOf };
  return fx;
}
