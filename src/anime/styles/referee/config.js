// REFEREE - every number of the Style in one place (request 13 section 14; docs/anime/referee.md; evidence:
// docs/research/bbz-styles4-referee.md). Units: feet, seconds (sim time), ft/s, radians. Each value carries one tag:
//   official   shown in the game (a toast, a tile)        observed   frames looked at (the research file's timestamps)
//   community  the wiki / guide / a narrator              estimate   a derivation (method given)
//   unknown    no source settles it: a placeholder         adaptation an original top-down choice
// Reference: Basketball: Zero "Referee" (Limited, previously Miracle; The Great Rebalance, 2025-10-03). C Book Dunk (on
// ball) / Foul (off ball), V Bench; awakening REF DO SOMETHING! (without the ball) -> C You Ladies Alright? (on ball),
// Foul (off ball), V Bench, B 3-Step Shot; Zone Technical.
// A playable Style: no administrative authority of any kind (request s.14).
// Scale: a run is 15 ft/s, the rim 10 ft up, the arc 23.75 ft, half court ~41 ft from the rim, a body about 2 ft across.

export const ID = 'referee';

// ---------------------------------------------------------------- identity (request s.14 "Visual identity")
export const PALETTE = {
  main: '#f4f4f0',       // adaptation: the official's white
  white: '#f4f4f0',      // adaptation
  black: '#0d0d10',      // adaptation: black (request palette)
  silver: '#aeb4bb',     // adaptation: silver (request palette)
  steel: '#5d636b',      // adaptation: the silver's shadow
  gold: '#e8c25a',       // adaptation: yellow-gold (request palette)
  pale: '#fff3c4',       // adaptation: the gold's hot core
  red: '#e2353a',        // adaptation: the small red warning accents (request palette)
  book: '#7a1f24',       // adaptation: the rulebook's cover (a deep red)
  page: '#f3ead2',       // adaptation: its pages
};

// ---------------------------------------------------------------- C on ball: BOOK DUNK
export const BOOK = {
  cooldown: 60,          // community: 60 s
  toast: 'Must be near the three-point line!',   // adaptation (the wiki: "Usable from 3-point line"; no toast seen)
  minD: 16,              // estimate: ft from the rim - "from the 3-point line" (the arc 23.75 ft) (request 14: widened - an estimate band, not the reference)
  maxD: 33,              // estimate: ft - a step and a half behind it (request 14: widened - an estimate band, not the reference)
  drib: 0.42,            // adaptation: s of the quick dribble forward (seen ~0:57: a few fast bounces, then the book)
  runTo: 11,             // adaptation: ft from the rim the dribble ends (the book is set down there)
  plant: 0.14,           // adaptation: s - the book lands, the foot plants on it
  bookUp: 0.7,           // adaptation: ft the book lifts his takeoff (presentation: the prop's thickness)
  rise: 0.5,             // adaptation: s of the flight to the rim
  hang: 0.2,             // adaptation: s at the rim
  bookLife: 1.4,         // adaptation: s the book prop stays on the floor before it fades
  // points: the shared dunk's 2 (observed: 0 -> 2 after Book Dunk, xuk5UHsAPt4 ~1:00)
};

// ---------------------------------------------------------------- C off ball: FOUL (the defensive sphere)
export const FOUL = {
  cooldown: 60,          // community: 60 s
  toastOn: 'Stop a nearby shot or pass.',   // official (the toast, xuk5UHsAPt4 ~1:20-1:50)
  toastOff: 'Ability ended.',               // official (the toast ~2 s later)
  dur: 2.5,              // estimate: s - "Ability ended." about 2-3 s after "Stop a nearby shot or pass." (~1:25)
  r: 9,                  // estimate: ft radius - the white sphere reaches about two body lengths round him (frames ~1:20-1:50);
                         //   the wiki's weakness: "Small radius of defensive ability"
  kinds: ['shot', 'layup', 'dunk'],   // community: "Stops any shot" (layups and dunks are shots of the ball holder too)
  pass: true,            // official: "Stop a nearby shot or pass." - a pass thrown from inside it is stopped too
  once: true,            // adaptation: it stops ONE shot or pass, then it is spent (the toast is singular)
  passKnock: 5,          // adaptation: ft/s the stopped pass drops away from the passer (a dead drop, not a throw)
  // the outcome: the ball drops loose at the shooter / passer (no possession awarded: request "Resulting ball state")
};

// ---------------------------------------------------------------- V: BENCH
export const BENCH = {
  cooldown: 60,          // community: 60 s
  toast: 'Need the ball!',   // adaptation
  sit: 0.22,             // adaptation: s - "He sits in a bench" (narrator, xuk5UHsAPt4 ~2:30): the bench appears, he drops on it
  dash: 0.3,             // adaptation: s - the fast low dribble off it
  len: 5,                // estimate: ft (the wiki: "similar to Gold's Street Dribble" - a short burst)
  stunR: 6,              // estimate: ft - "stuns nearby opponents"
  stun: 0.9,             // community: "for a short time" (0.9 s)
  recover: 0.12,         // adaptation: s
  benchLife: 1.0,        // adaptation: s the bench prop stays behind him
};

// ---------------------------------------------------------------- the Awakening: REF DO SOMETHING!
export const AWAKEN = {
  name: 'REF DO SOMETHING!',             // community / official (the cinematic title)
  cine: 'referee.refDoSomething',        // adaptation: the live cinematic's id
  requiresNoBall: true,                  // community: "Must not have the ball"
  hold: 2.9,                             // adaptation: s of the live cinematic (request s.14 beat list)
  dur: 45,                               // unknown: the awakened time is not documented (the Styles' common 45 s)
  line: 'You can\'t do that!',           // community (his line in the cutscene)
};

// ---------------------------------------------------------------- awakened C on ball: YOU LADIES ALRIGHT?
export const LADIES = {
  uses: 1,               // community: "One-Time Use"
  toastFar: 'Too far away from hoop!',   // observed (the toast stack before it, xuk5UHsAPt4 ~4:00)
  toastSide: 'Wrong side of court!',     // observed (~2:37)
  minD: 16,              // adaptation: ft - room to beat two defenders before the rim
  maxD: 46,              // community: "usable from half court" (half court ~41 ft from the rim, a few ft past it)
  look: 0.35,            // adaptation: s - he turns his head back ("You Ladies Alright?")
  pass1: 0.32,           // adaptation: s - past the first defender
  cut: 0.16,             // adaptation: s - the fast direction change
  pass2: 0.32,           // adaptation: s - past the second
  gather: 0.14,          // adaptation: s
  range: 26,             // adaptation: ft - the defenders he goes past (the two nearest within it, in front of him)
  side: 3.2,             // adaptation: ft beside a defender the route passes
  stun: 0.8,             // adaptation: s - a beaten defender reacts (a stagger; guarded)
  rise: 0.42,            // adaptation: s of the flight to the rim
  hang: 0.22,            // adaptation: s at the rim
  pts: 3,                // observed: 6 -> 9, 9 -> 12 and 12 -> 15 after it (xuk5UHsAPt4 ~4:05-4:40)
  line: 'You Ladies Alright?',           // community
  line2: 'Don\'t foul! Watch your feet!', // community
  line3: 'Aaaand... SCORE!',             // community
};

// ---------------------------------------------------------------- awakened B: 3-STEP SHOT
export const STEP3 = {
  uses: 1,               // community: "One-Time Use"
  toastSide: 'Wrong side of court!',   // observed
  toastClose: 'Too close to hoop!',    // official (the B:Z toast family; community: "Can NOT be too close to hoop")
  minD: 16,              // estimate: ft - "not too close to hoop" (inside the free-throw line's distance is too close)
  step: 0.17,            // adaptation: s per dribble (community: "three quick dribbles"; seen xuk5UHsAPt4 ~4:45-5:20)
  fwd: 1.6,              // adaptation: ft - dribble one, the forward threat
  lat: 1.9,              // adaptation: ft - dribble two, the lateral shift
  back: 0.6,             // adaptation: ft - dribble three, the gather (a small step back)
  pts: 3,                // observed: 15 -> 18, 18 -> 21, 21 -> 24 after it
};

// ---------------------------------------------------------------- T: Zone TECHNICAL
export const TECH = {
  dur: 18,               // unknown: no Zone length documented (the Zones' common 18 s)
  chance: 1 / 3,         // community: "33.3% Chance to disable an opponent's ability for 5 seconds when they attempt to
                         //   use it" (an older video's card reads 25%: xuk5UHsAPt4 ~6:00)
  disable: 5,            // community / official: "has been disabled for 5 seconds" (the toast, ~6:20)
  r: 22,                 // estimate: ft - the opponents in range of the call (no range documented; most of a half court)
  defR: 10,              // estimate: ft - "increased speed when defending": near the enemy ball handler
  defSpeed: 1.12,        // unknown: x1.12 run near him
  cdMul: 0.9,            // community: "10% less cooldowns on abilities"
  toast: (name) => `Opponent's ${name} ability has been disabled for 5 seconds.`,   // official (~6:20)
};
