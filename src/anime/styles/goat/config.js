// GOAT - every number of the Style in one place (request 13 section 10; docs/anime/goat.md; evidence:
// docs/research/bbz-styles4-goat.md). Units: feet, seconds (sim time), ft/s, radians. Each value carries one tag:
//   official   shown in the game (a toast, a tile)        observed   frames looked at (the research file's timestamps)
//   community  the wiki / guide / a narrator              estimate   a derivation (method given)
//   unknown    no source settles it: a placeholder         adaptation an original top-down choice
// Reference: Basketball: Zero "Goat" (Limited, Stephen Curry). C Goat Dribble (on ball; then Sky Lob Layup in C) /
// Goat Charge (off ball); V Sleep Shot; awakening THE GOAT (passive True Goat) -> C Full Court Green, V Sleep Shot,
// B Moon Shot; Zone Chef (observed tiles, -wU9EjUqFhw).
// Scale: a run is 15 ft/s, the rim 10 ft up, the arc 23.75 ft, half court ~42 ft from the rim, a body ~2 ft across.

export const ID = 'goat';

// ---------------------------------------------------------------- identity (request s.10 "Visual identity")
export const PALETTE = {
  main: '#f2c230',       // adaptation: golden yellow (request palette), the card / HUD colour
  gold: '#f2c230',       // adaptation
  light: '#fff3b0',      // adaptation: the gold's hot core
  blue: '#2f63e0',       // adaptation: royal blue
  sky: '#9cc8ff',        // adaptation: the blue's lit edge
  white: '#f8fbff',      // adaptation
  navy: '#121c3a',       // adaptation: dark navy
  green: '#5fe08a',      // adaptation: the small success accent (the "green")
};

// ---------------------------------------------------------------- C on ball: GOAT DRIBBLE
export const DRIBBLE = {
  cooldown: 70,          // community: 70 s (wiki)
  cross: 0.2,            // adaptation: s - the low crossover (the ball changes hands, the shoulders sell the other way)
  crossLen: 1.3,         // adaptation: ft of the sideways shoulder fake during the crossover
  dash: 0.34,            // adaptation: s of the burst
  dashLen: 10,           // estimate: ft in open space ("a decent amount of distance"; observed t=94-98 about the
                         //   width of the centre circle and a step in ~1 s of video, burst included)
  longLen: 15,           // estimate: ft with a defender ahead (community: "longer if an opponent is directly in front")
  ahead: 9,              // adaptation: ft - how far ahead a defender still counts as "directly in front"
  cone: 0.6,             // adaptation: rad either side of the burst's line
  passR: 2.4,            // adaptation: ft - the burst knocks down the defender it passes this close to
  pastBy: 3.5,           // adaptation: ft the long burst ends beyond the defender
  sideBy: 1.6,           // adaptation: ft the long burst passes beside him (shoulder to shoulder)
  knockTier: 'light',    // community: "knocks opponents down" (parity dunk.knock light: a short fall)
  settle: 0.12,          // adaptation
  margin: 1.5,           // adaptation: ft kept from the court's edges
  skyMaxD: 27.5,         // community: Sky Lob Layup is given only if the burst ends "near the 3-point line" (here: at
                         //   or inside a step and a half behind the arc, 23.75 + 3.75 ft)
  skyWindow: 16,         // observed: the C tile stayed "Sky Lob Layup" from 33:02 to 32:46 of game clock (>= 16 s)
};

// ---------------------------------------------------------------- C follow-up: SKY LOB LAYUP
export const SKY = {
  maxD: 15,              // community: "only inside the paint" (here the paint or within 15 ft of the rim)
  toast: 'Too far away from hoop!',   // official (observed toast t=108-110)
  step: 0.2,             // adaptation: s per euro step
  fwd: 2.4,              // adaptation: ft forward per step
  lat: 1.7,              // adaptation: ft sideways per step (one side, then across)
  rise: 0.36,            // adaptation: s of the soft lob layup's rise (an elevated one-hand release)
};

// ---------------------------------------------------------------- C off ball: GOAT CHARGE
export const CHARGE = {
  cooldown: 70,          // community: 70 s (wiki)
  morph: 0.18,           // adaptation: s of the transformation pulse
  dur: 2.4,              // estimate: s as a goat (observed t=63-65: about 2-3 s before reverting)
  speed: 26,             // estimate: ft/s (observed: centre circle to the far arc in ~2 s: 25-30 ft/s)
  accel: 90,             // adaptation: ft/s2 to reach the charge speed
  turn: 3.2,             // adaptation: rad/s - steerable ("by rotating the camera"): the stick turns the charge
  hitR: 2.3,             // estimate: ft between centres for a contact (two bodies and the horns)
  victimTier: 'medium',  // community: "knocks opponents down" (parity dunk.knock medium: thrown and down)
  push: 3,               // adaptation: ft the victim is thrown along the charge
  knockSpeed: 14,        // adaptation: ft/s the knocked ball flies along the charge
  knockUp: 5,            // adaptation: ft/s up
  kickR: 1.6,            // adaptation: ft - a free ball this close to the goat is knocked on, never picked up
  kickZ: 3,              // adaptation: ft - only a ball at the legs
  kickEvery: 0.3,        // adaptation: s between two kicks of the same ball
  reform: 0.2,           // adaptation: s of the white-gold reformation flash
};

// ---------------------------------------------------------------- V: SLEEP SHOT
export const SLEEP = {
  cooldown: 60,          // community: 60 s (wiki)
  toastHalf: 'Only shootable from your half of the court!',   // official (observed toast t=184)
  toastPaint: 'Too close to the hoop!',   // adaptation (community: "shoot from anywhere outside the paint")
  maxD: 44,              // estimate: ft - the attacking half (half court is ~42 ft from the rim; the arc's side a bit more)
  quickMaxD: 27,         // adaptation: ft - up to here the three-point variant (quick release), beyond it the half-court fadeaway
  gather: 0.06,          // adaptation: s - "minimal gather"
  quickPrep: 0.5,        // adaptation: the quick release's prep and rise multipliers (parity shoot.prep / shoot.release)
  quickRise: 0.7,        // adaptation
  longGather: 0.22,      // adaptation: s - the long variant's "more visible preparation"
  assist: 1,             // community: "guaranteed to score, no conditions" (trivia) - still blockable
  earlyR: 12,            // adaptation: ft - an opponent this close who jumps before the shooter leaves the floor
  early: 'They fall down for jumping too early!',   // official (observed toast t=164-165)
  earlyTier: 'light',    // community: "opponents who jump too early fall down"
  restQuick: 1.0,        // estimate: s lying down after the quick variant (observed ~1-3 s total)
  restLong: 1.4,         // estimate: s after the half-court variant
};

// ---------------------------------------------------------------- the Awakening: THE GOAT (passive True Goat)
export const AWAKEN = {
  name: 'THE GOAT',      // official (tile "The Goat.")
  cine: 'goat.theGoat',  // adaptation: the live cinematic's id
  hold: 2.9,             // adaptation: s of the live cinematic (request timeline 0-2900 ms)
  dur: 45,               // unknown: observed ~2-2.5 min of game clock in an edited video; the Styles' common 45 s
  requiresBall: true,    // community: "requires the ball"
  line: 'SPEED BOOST! GOATED!',   // official (toast t=216)
  speed: 1.18,           // unknown: True Goat's "faster running speed" (no number) -> move.run / ballRun / runSpeed x1.18
};

// ---------------------------------------------------------------- awakened C: FULL COURT GREEN (one use)
export const GREEN = {
  uses: 1,               // community
  toastSide: 'Wrong side of court!',   // official (observed toast t=234-238): from the attacking half it is refused
  charge: 0.5,           // adaptation: s - the feet stabilize, gold-blue energy concentrates
  maxMul: 4.2,           // adaptation: the range stretch reaches the far baseline (~89 ft from the rim)
  assist: 1,             // community: a sure shot; only enhanced counters stop it (Emperor's Reach, Sky Leap, Snatch
                         //   Block, Lockdown Target - all ability blocks): ordinary jump blocks are refused
  prot: 3.2,             // adaptation: s the ordinary-block protection lasts (the whole flight)
  counters: ['emperor.reach', 'giant.snatch', 'genius.lockdownTarget'],   // request 14: the only blocks that reach it
};

// ---------------------------------------------------------------- awakened B: MOON SHOT (one use)
export const MOON = {
  uses: 1,               // community
  toastFar: 'Too far away from hoop!',   // official (observed toast t=290-296)
  toastClose: 'Too close to the hoop!',  // adaptation: it is a three-point fadeaway
  toastBall: 'Not usable without ball!',   // official (observed "...sable without ball!" t=284)
  minD: 19,              // adaptation: ft - a three (the arc's corner is 22 ft) (request 14: widened - an estimate band, not the reference)
  maxD: 44,              // community: "usable from half court"
  spin: 1.5,             // adaptation: s of the lunar beat (the ball spun on a finger) under a reservation
  pts: 3,                // community: "scoring a 3" - a special scoring transaction, registered once
};

// ---------------------------------------------------------------- T: Zone CHEF
export const CHEF = {
  dur: 18,               // unknown: no Zone length documented (the Zones' common 18 s)
  convert: 0.1,          // community: "10% chance for ball to go in when you would normally miss" (one seeded roll per
                         //   qualifying miss: an on-target, in-range jump shot whose make roll failed)
  pts: 3,                // community: the converted shot is "a guaranteed 3"
  speed: 0.85,           // community: "slightly increased shooting speed" (a side update: to "normal") -> prep x0.85
  range: 1.2,            // unknown: "increased shooting range" -> parity shoot.range.three / max x1.2
  aim: 0.25,             // unknown: "improved aim assist" -> parity shoot.aimAssist +0.25
  flight: 1.25,          // adaptation: s the converted ball's new flight takes to the rim
};
