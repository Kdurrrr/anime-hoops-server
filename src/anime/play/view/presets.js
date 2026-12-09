// play/view/presets.js - the particle presets of ordinary basketball (A8; directive 07 §29.3). Restrained on purpose:
// small counts, short lives, few colours, so a Style's supernatural effect always reads bigger (play/view/levels.js).
// Prefix 'play.' (fx.md §2 naming). Presentation only.
import { definePreset, rampOf } from '../../fx/index.js';

export const COL = Object.freeze({
  white: '#ffffff', ink: '#101320', dust: '#c9b79a', dustDark: '#8a7a62', ball: '#f08a24', ballHi: '#ffd08a',
  protect: '#bff6ff', protectDim: '#5fc8e8', iframe: '#d8d8f0', gold: '#ffd34d', fail: '#ff6a6a', failHi: '#ffc0c0',
  zone: '#7fd6ff', you: '#fff1a8',
});

// foot-plant dust: a low brown puff that stops on the floor
definePreset('play.dust', {
  shape: 'smoke', count: [3, 5], life: [0.28, 0.5], size: [1, 2], sizeCurve: 'grow', alpha: 'fadeOut', alphaMax: 0.8,
  colors: ['#e8dcc4', COL.dust, COL.dustDark], spawn: { kind: 'disc', r: 0.35 }, dir: 'random', speed: [1.5, 4.5], up: [0.4, 1.4],
  gravity: 3, drag: 4, layer: 'ground', floor: 'stop',
});
// short motion streaks behind a burst (dir = the way the streaks fly: opposite the motion)
definePreset('play.streak', {
  shape: 'streak', count: [2, 4], life: [0.1, 0.18], size: [1, 1], alpha: 'fadeOutFast',
  colors: ['#ffffff', '#d8f4ff', '#8fc8e8'], spawn: { kind: 'disc', r: 0.6, z: [1.2, 4.2] }, dir: 'dir', spread: 0.25, speed: [12, 18],
  drag: 5, layer: 'air', trail: 5, stretch: 0.03,
});
// a sharp radial burst of sparks (a steal's impact, a rim hit)
definePreset('play.spark', {
  shape: 'spark', count: [5, 8], life: [0.12, 0.26], size: [1, 1], alpha: 'fadeOutFast',
  colors: ['#ffffff', '#fff2b8', '#ffc24d'], spawn: { kind: 'point' }, dir: 'radial', speed: [9, 16], up: [-2, 3],
  drag: 6, layer: 'air', stretch: 0.03, core: '#ffffff',
});
// angular fragments (the ankle break's burst at the feet, a block's energy fragments)
definePreset('play.shard', {
  shape: 'shard', count: [4, 7], life: [0.22, 0.42], size: [1, 2], alpha: 'fadeOut',
  colors: ['#ffffff', '#e6f4ff', '#8fb8ff'], spawn: { kind: 'disc', r: 0.25 }, dir: 'dir', spread: 1.6, speed: [6, 12], up: [2, 6],
  gravity: 22, drag: 2, spin: [-12, 12], layer: 'air', floor: 'die',
});
// small energy fragments dissipating upward (the ankle-broken defender, while down)
definePreset('play.frag', {
  shape: 'px', count: [1, 2], life: [0.35, 0.65], size: [1, 1], alpha: 'fadeOut', flicker: 0.25,
  colors: ['#ffffff', '#cfe6ff', '#6f8fd8'], spawn: { kind: 'disc', r: 0.8, z: [0.2, 1.4] }, dir: 'random', speed: [0.3, 1.2], up: [1.2, 2.6],
  drag: 1.5, layer: 'air',
});
// the net: a few white bits falling out of the rim
definePreset('play.net', {
  shape: 'px', count: [4, 6], life: [0.25, 0.45], size: [1, 1], alpha: 'fadeOut',
  colors: ['#ffffff', '#f0f0f0', '#b8c0d0'], spawn: { kind: 'ring', r: 0.55, z: [-0.4, 0] }, dir: 'random', speed: [0.4, 1.4], up: [-3, -1],
  gravity: 10, layer: 'air',
});
// the ball highlight on a steal: small diamonds around the ball
definePreset('play.chip', {
  shape: 'diamond', count: [4, 6], life: [0.18, 0.3], size: [1, 2], alpha: 'fadeOutFast',
  colors: ['#ffffff', '#ffe7a8', '#ffb627'], spawn: { kind: 'ring', r: 0.4 }, dir: 'radial', speed: [5, 9], up: [-1, 2],
  drag: 7, layer: 'air',
});
// a landing / take-off puff (bigger ring of dust)
definePreset('play.puff', {
  shape: 'smoke', count: [5, 8], life: [0.3, 0.55], size: [1, 2], sizeCurve: 'grow', alpha: 'fadeOut', alphaMax: 0.75,
  colors: ['#efe6d2', COL.dust, COL.dustDark], spawn: { kind: 'ring', r: 0.5 }, dir: 'radial', speed: [3, 6], up: [0.3, 1],
  gravity: 2, drag: 4, layer: 'ground', floor: 'stop',
});

// team-coloured ramps for the possession cue (cached by colour)
const RAMPS = new Map();
export function teamRamp(col) {
  let r = RAMPS.get(col);
  if (!r) RAMPS.set(col, r = rampOf(['#ffffff', col]));
  return r;
}
