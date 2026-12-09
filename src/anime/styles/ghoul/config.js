// GHOUL - every number of the Style in one place (request 13 section 21; docs/anime/ghoul.md; evidence:
// docs/research/bbz-styles4-ghoul.md, video Xfp8qbrhZDo). Units: feet, seconds (sim time), ft/s, radians. Tags:
//   official   shown in the game (a toast, a tile)        observed   frames looked at (the research file's timestamps)
//   community  the wiki / guide / a narrator              estimate   a derivation (method given)
//   unknown    no source settles it: a placeholder         adaptation an original top-down choice
// No cooldown was readable in the footage: every cooldown is unknown.

export const ID = 'ghoul';

export const PALETTE = {
  main: '#b50932',       // adaptation: the request's deep crimson (#B50932); observed crimson kagune (4:12)
  crimson: '#b50932',    // adaptation
  red: '#ff325a',        // adaptation: the request's hot red
  burgundy: '#43091b',   // adaptation: the request's dark burgundy
  black: '#100b12',      // adaptation: the request's near-black (observed: black segments in the kagune, 4:14)
  pale: '#f5e8ef',       // adaptation: the request's pale white
};

// ---------------------------------------------------------------- C on ball: TENDRIL RAMPAGE
export const RAMPAGE = {
  cooldown: 24,          // unknown
  range: 10,             // estimate: ft - "Someone must be infront of you!" (the defender was within ~ 3 body lengths, 2:02)
  cone: 0.8,             // adaptation: rad either side of the rim line
  lash: 0.18,            // adaptation: s - the tendrils lash out first
  dash: 0.34,            // estimate: s - the dash past him (2:04-2:05)
  past: 6,               // estimate: ft beyond the defender
  side: 3,               // adaptation: ft to the side of him
  stun: 1.0,             // estimate: s - the defender stood while he went by (2:05); kept short
  fadeD: 20,             // estimate: ft - "Tendril Fade" came up near the hoop (2:24)
  fadeWindow: 2.5,       // estimate: s
  toastFront: 'Someone must be infront of you!',   // official (toast, 2:00)
  toastSide: 'Wrong side of court!',               // official (toast)
};
export const TFADE = {
  back: 0.24,            // adaptation: s
  len: 4,                // adaptation: ft
  assist: 0.6,           // estimate: the one shown dropped in - an assist on his own odds
};

// ---------------------------------------------------------------- C off ball: HUNGERED PRESSURE
export const PRESSURE = {
  cooldown: 22,          // unknown
  range: 12,             // estimate: ft - "doesn't work from that far" (~20 ft) / "works from medium range" (~8-12 ft)
  lunge: 0.22,           // adaptation: s - the kagune burst at him (1:12)
  dash: 0.35,            // estimate: s - "it does an insane dash after stealing"
  len: 14,               // estimate: ft of the dash after the steal
  toast: 'Enemy with the ball is too far!',   // adaptation (the narrator's misses: no toast was readable)
};

// ---------------------------------------------------------------- V: KAGUNE LEAP (+ follow-up KAGUNE DRIVE)
export const LEAP = {
  cooldown: 26,          // unknown
  wind: 0.12,            // adaptation: s
  dash: 0.42,            // estimate: s - "a long dash!" (2:52-2:53)
  len: 22,               // estimate: ft - about a third of the court
  reach: 5,              // estimate: ft - the steal at the end of the dash ("from an insane range as well")
  driveWindow: 2.5,      // estimate: s - "turns to kagune drive after stealing"
  toastSide: 'Wrong side of court!',   // official (toast, 2:58)
};
export const DRIVE = {
  dash: 0.36,            // estimate: s - "it does another dash forward"
  len: 16,               // estimate: ft
  stunR: 6,              // estimate: ft
  stun: 1.2,             // unknown: "stuns enemy as well" - 1.2 s
};

// ---------------------------------------------------------------- G: the Awakening (no name shown)
export const AWAKEN = {
  name: 'GHOUL',                         // adaptation: no Awakening name is shown in the footage
  cine: 'ghoul.awaken',                  // the live emergence (registered from index.js)
  hold: 3.0,                             // adaptation: the footage's cinematic runs ~ 10 s (4:07-4:17); ours is 3 s
  dur: 45,                               // unknown: the Styles' common Awakening length
  kagune: 4,                             // observed: four segmented kagune from the back (4:14)
};

// ---------------------------------------------------------------- awakened C: PREDATOR'S GRASP
export const GRASP = {
  cooldown: 30,          // unknown
  range: 14,             // estimate: ft - "Enemy with the ball must be close!" (the grasp reached ~ 4 body lengths, 4:52)
  reach: 0.3,            // adaptation: s - the kagune shoot out
  pull: 0.22,            // adaptation: s - the ball pulled back to him
  toast: 'Enemy with the ball must be close!',   // official (toast, 4:45)
};

// ---------------------------------------------------------------- awakened B: CENTIPEDE FASTBREAK
export const CENTIPEDE = {
  cooldown: 35,          // unknown: it was used twice in the showcase (5:40, 6:30) - not one-use
  range: 14,             // estimate: ft - the kagune grabbed a carrier close to him (5:33)
  grab: 0.5,             // adaptation: s - the kagune take the ball
  turn: 0.35,            // adaptation: s - he turns to the far rim
  pts: 3,                // observed: 8->11 and 11->14 ("from way downtown", "from half court")
  assist: 1,             // estimate: both shown went in - full assist on his own stretched odds
  maxMul: 4.5,           // adaptation: the shot's range stretched to the far rim (up to ~ 105 ft)
  toastBall: 'Not usable with ball!',   // official (toast, 5:27)
  toastSide: 'Wrong side of court!',    // official (toast, 5:29)
  toastClose: 'Enemy with the ball must be close!',   // adaptation (Predator's Grasp's toast)
};

// ---------------------------------------------------------------- T: Zone HUNGER
export const HUNGER = {
  dur: 18,               // unknown: the Zones' common 18 s
  speed: 1.15,           // unknown: "increased speed overall"
  chance: 0.15,          // community (narrator): "15% chance"
  share: 0.15,           // official (tile): "removes 15% of your cooldown and adds it onto your opponent"
};
