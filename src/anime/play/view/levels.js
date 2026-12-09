// play/view/levels.js - the effect hierarchy (directive 07 §29.3) as data, and the crowd budget (5v5).
// Presentation only (A8): nothing here is read by the sim, the AI or the rules.
//
//   LEVELS[0..6]          what an effect of that level may use (particles per event, rings, afterimage snapshots,
//                         impact frames, camera impulse, screen-wide frames, sound gain)
//   ACTION_LEVEL          every reaction the play view fires -> its level (ordinary basketball is 0-2; 3-6 belong to
//                         the Styles, which keep their own looks and only read this table)
//   lv(name)              the caps for a named reaction (ACTION_LEVEL), scaled by the crowd factor
//   crowdFactor(n)        1 for 1v1/2v2, down to 0.55 for 5v5 (10 athletes): per-player budgets shrink with the count
//   applyCrowd(n) / restoreCrowd()   scale fx's per-player budgets (aura particles, tongues) in Q.budget for n
//                         athletes; restored on dispose and re-applied after any fx setting change
import { Q, onFx } from '../../fx/index.js';
import { BUDGETS } from '../../fx/quality.js';

// caps per level. particles: the most one event may spawn (before the crowd factor); rings: shapes per event;
// ghosts: afterimage snapshots per event; impact: an fx.impact frame allowed (localized: flash / ring / star /
// invert disc only); lines: radial ink lines (screen-wide) allowed; impulse: camera impulse px (0 = none);
// shake: px; hitStop: always 0 below Level 5 (a hit-stop freezes the sim clock: never from ordinary play); gain: sfx.
export const LEVELS = Object.freeze([
  Object.freeze({ level: 0, name: 'ordinary movement', particles: 3, rings: 0, ghosts: 0, impact: false, lines: false, impulse: 0, shake: 0, hitStop: 0, gain: 0.35 }),
  Object.freeze({ level: 1, name: 'basic basketball action', particles: 8, rings: 1, ghosts: 2, impact: false, lines: false, impulse: 0, shake: 0, hitStop: 0, gain: 0.6 }),
  Object.freeze({ level: 2, name: 'successful high-impact interaction', particles: 16, rings: 2, ghosts: 2, impact: true, lines: false, impulse: 4, shake: 1, hitStop: 0, gain: 0.9 }),
  Object.freeze({ level: 3, name: 'base Style ability', particles: 30, rings: 3, ghosts: 3, impact: true, lines: false, impulse: 6, shake: 2, hitStop: 0, gain: 1 }),
  Object.freeze({ level: 4, name: 'active Zone', particles: 45, rings: 4, ghosts: 4, impact: true, lines: false, impulse: 8, shake: 3, hitStop: 0, gain: 1 }),
  Object.freeze({ level: 5, name: 'Awakening', particles: 70, rings: 6, ghosts: 6, impact: true, lines: true, impulse: 12, shake: 4, hitStop: 0.12, gain: 1 }),
  Object.freeze({ level: 6, name: 'ultimate / major supernatural event', particles: 120, rings: 8, ghosts: 8, impact: true, lines: true, impulse: 16, shake: 6, hitStop: 0.2, gain: 1 }),
]);

// every reaction the play view fires, by level (ordinary play never above 2)
export const ACTION_LEVEL = Object.freeze({
  bounce: 0, run: 0, land: 0, shadow: 0,
  dribbleBurst: 1, dribblePlant: 1, stealTry: 1, stealWhiff: 1, stealRefused: 1, shotPrep: 1, pumpFake: 1, shot: 1,
  fade: 1, layup: 1, pass: 1, catch: 1, request: 1, jump: 1, dunkTakeoff: 1, rimIn: 1, swish: 1,
  steal: 2, intercept: 2, ankle: 2, block: 2, dunkRim: 2, possession: 2,
});

export function crowdFactor(n) {
  if (!(n > 2)) return 1;
  if (n <= 4) return 0.85;
  if (n <= 6) return 0.72;
  return 0.55;
}

let crowdN = 0;
export const crowd = () => crowdN;
export function lv(name) {
  const L = LEVELS[ACTION_LEVEL[name] ?? 1];
  return L;
}
// particles for one event of reaction `name`: the base count clamped by its level, times the crowd factor (at least 1)
export function count(name, base) {
  const L = lv(name);
  return Math.max(1, Math.round(Math.min(base, L.particles) * crowdFactor(crowdN)));
}

// ---------------------------------------------------------------- per-player fx budgets in a crowd
// fx/ reads Q.budget live (aura.js, particles.js, afterimage.js), so a scaled copy is swapped in; the quality's own
// table is never edited. The total particle pool is left alone (it is already shared by everyone).
let applied = null, offFx = null;
function scaled(n) {
  const base = BUDGETS[Q.quality] || BUDGETS.high, k = crowdFactor(n);
  if (k >= 1) return base;
  // energy outlines are the costly part of an aura (a silhouette render and ~20 additive blits each): in a crowd only
  // the strongest few are drawn (fx/outline.js keeps the human's first)
  // (measured on the page: ~2 ms each at high quality, so 5v5 keeps one - yours, or the strongest)
  const outlines = n >= 8 ? 1 : n >= 6 ? 2 : n >= 4 ? 3 : undefined;
  return Object.freeze({ ...base, outlines, auraParticles: Math.max(10, Math.round(base.auraParticles * k)), tongues: Math.max(3, Math.round(base.tongues * k)), crowd: k });
}
export function applyCrowd(n) {
  crowdN = n | 0;
  if (!offFx) offFx = onFx(() => { if (applied) { applied = scaled(crowdN); Q.budget = applied; } });
  applied = scaled(crowdN);
  Q.budget = applied;
  return applied;
}
export function restoreCrowd() {
  if (offFx) { offFx(); offFx = null; }
  applied = null; crowdN = 0;
  Q.budget = BUDGETS[Q.quality] || BUDGETS.high;
}
