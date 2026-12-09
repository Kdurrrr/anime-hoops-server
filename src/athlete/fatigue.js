// Fatigue, as the older callers know it (the HUD's legs bar, the talk and call-out triggers, the AI's
// self-model, the frame loop): a thin view over the physical condition (athlete/condition.js), which is
// the only place stamina is simulated. It is stepped inside every athlete's own update (rig.js, each
// 1/120 s substep), so nothing here spends or recovers anything.
//   p.fatigue.energy  what's in the legs now (0..1)       p.fatigue.cap    the ceiling accumulated fatigue leaves
//   p.fatigue.f       how tired (0..1)                    p.fatigue.stage  0 fresh .. 5 extreme
import { condOf, conditionReset, conditionSet, legsView } from './condition.js';

// the view, kept current on the athlete (callers read p.fatigue.energy directly)
export function fatigueOf(p) {
  const v = legsView(p);
  return (p.fatigue = Object.assign(p.fatigue || {}, v, { level: v.f }));
}

// (the frame loop calls this once a frame for the players in a game: the condition already stepped)
export function fatigueUpdate(p) { condOf(p); return fatigueOf(p); }

// a direct fatigue level 0..1 (tests and tools): spends the store and loads the legs to match
export function applyFatigue(p, f) {
  if (f <= 0) { conditionReset(p, { ready: 1 }); fatigueOf(p); return; }
  conditionSet(p, { imm: 1 - f, legs: 0.7 * f, exh: 0.6 * f, breath: Math.min(1, 0.3 + 0.6 * f), hr: 0.4 + 0.5 * f, mental: 0.4 * f });
  fatigueOf(p);
}

// A new game used to make everyone fresh. A body doesn't work like that: whatever the last game took
// stays taken (accumulated exhaustion, heavy legs). Only the view is refreshed; `hard` really resets.
export function fatigueReset(p, hard = false) { if (hard) conditionReset(p, { ready: 1 }); fatigueOf(p); }
