// The Styles layer's shared tunables (docs/anime/CONTRACTS.md s.4, s.6). Only numbers every Style shares live here:
// meter gains and windows, the default Zone / Awakening durations, the follow-up window, and the stacking caps the
// status system clamps each capability key to. A Style's own numbers live in styles/<id>/config.js.
//
// Everything is in sim seconds (CONTRACTS s.1). Changing a number here changes every Style at once.

// the dev switch: force(), refill() and resetCooldowns() only work while it is on (the dev panel turns it on)
export const DEV = { on: false, log: [] };

// a follow-up replaces its origin's slot for this long unless the ability says otherwise (followupWindow)
export const FOLLOWUP_WINDOW = 6;

// a rejected press (no target, on cooldown...) blocks the same slot this long, so a held-down key or an AI that asks
// every frame doesn't spam failure events (0 = off). It never starts a cooldown.
export const REJECT_LOCK = 0.2;

// the Awakening and the Zone (CONTRACTS s.6)
export const AWAKEN = {
  dur: 30,                 // default awakened time when the Style gives none (the wiki gives no timer for most)
  resetCooldowns: true,    // "Ability cooldowns get reset when you awaken" (wiki: GS, Update 2)
};
export const ZONE = {
  dur: 20,                 // default zone time when the zone gives none (no source states it)
};

// meter gains from real play. Each kind of play has diminishing returns inside `window` seconds: the n-th gain of the
// same kind within the window is worth gain * diminish^n (no farming one move). Values are fractions of a full meter.
export const METERS = {
  window: 12,
  diminish: 0.55,
  awaken: { score: 0.14, three: 0.05, assist: 0.12, steal: 0.16, block: 0.16, rebound: 0.07, stop: 0.08, ankle: 0.18 },
  zone: { score: 0.07, three: 0.03, assist: 0.06, steal: 0.08, block: 0.08, rebound: 0.04, stop: 0.04, ankle: 0.09, trickle: 1 / 150 },
};

// Stacking caps per capability key (CONTRACTS s.4): after the families multiply, the status modifier's mul is clamped
// to `mul` and its add to `add`. Keys not listed use `default`. (The kit / Style passive is a separate modifier and is
// not clamped here.)
export const STACK_CAPS = {
  default: { mul: [0.5, 1.5], add: [-0.3, 0.3] },
  runSpeed: { mul: [0.5, 1.35] },
  sprintMul: { mul: [0.7, 1.25] },
  accel: { mul: [0.5, 1.5] },
  decel: { mul: [0.5, 1.5] },
  cut: { mul: [0.5, 1.5] },
  turnRate: { mul: [0.5, 1.5] },
  jumpVel: { mul: [0.75, 1.25] },
  loadTime: { mul: [0.6, 1.4] },
  shotPrep: { mul: [0.6, 1.4] },
  shotRange: { mul: [0.6, 1.6] },
  shotVmax: { mul: [0.7, 1.4] },
  stability: { mul: [0.5, 2] },
  getupK: { mul: [0.5, 1.6] },
  handSpeed: { mul: [0.6, 1.4] },
  moveControlSpeed: { mul: [0.6, 1.4] },
  comboK: { mul: [0.6, 1.5] },
  'def.steal': { mul: [0.4, 1.6], add: [-0.3, 0.3] },
  'def.swipe': { mul: [0.6, 1.4] },
  'def.block': { mul: [0.4, 1.6], add: [-0.3, 0.3] },
  'def.lag': { mul: [0.6, 1.8] },
  'ct.grip': { mul: [0.5, 1.6] },
};

// a status whose caps add to a 0..1 skill key never pushes that key past this (what a 99 gives: kits.js SKILL_MAX)
export const SKILL_MAX = 1;
