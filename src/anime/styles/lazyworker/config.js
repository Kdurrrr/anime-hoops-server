// LAZY WORKER - every number of the Style in one place (request 13 section 16; docs/anime/lazyworker.md; evidence:
// docs/research/bbz-styles4-lazyworker.md). Units: feet, seconds (sim time), ft/s, radians. Each value carries one tag:
//   official   shown in the game (a toast, a tile)        observed   frames looked at (the research file's timestamps)
//   community  the wiki / guide / a narrator              estimate   a derivation (method given)
//   unknown    no source settles it: a placeholder         adaptation an original top-down choice
// Reference: Basketball: Zero "Lazy Worker". C Trap (off ball); V Catch Me (on ball); awakening Employee of the Month
// (needs the ball) -> C Cook (off ball: burger or fries), V Catch Me, B I'll Be In The Next Game. NO Zone: none is
// documented, none is invented (request s.16).
// Scale: a run is 15 ft/s, the rim 10 ft up, the arc 23.75 ft, half court ~41 ft from the rim, a body about 2 ft across.

export const ID = 'lazyworker';

// ---------------------------------------------------------------- identity (request s.16 "Visual identity")
export const PALETTE = {
  main: '#f08a24',       // adaptation: safety orange (a hi-vis vest)
  orange: '#f08a24',     // adaptation
  rust: '#a4511a',       // adaptation: the orange's shadow
  yellow: '#f2d23c',     // adaptation: hi-vis yellow (the reflective stripe)
  pale: '#fff6c8',       // adaptation: its hot core
  gray: '#8d939a',       // adaptation: work-shirt gray
  slate: '#4a5058',      // adaptation: its shadow
  coffee: '#6b4226',     // adaptation: coffee brown (the break-room mug)
  cream: '#e9d8b4',      // adaptation: the steam / the paper bag
  white: '#f4f4ee',      // adaptation
  green: '#7ad36a',      // adaptation: the fries' speed (lettuce green on the burger)
  red: '#d8483a',        // adaptation: ketchup red
};

// ---------------------------------------------------------------- C off ball: TRAP
export const TRAP = {
  openWindow: 1,             // adaptation (request 14 §16 F-D): s - pressed before the ball is in the air: the pounce waits for it; it expires by the whiff rule
  cooldown: 70,          // community: 70 s
  toastBall: 'Not usable with the ball',     // observed (the toast at 0:02)
  toastAir: 'Ball must be in the air!',      // observed (paraphrase of the toast: the ball has to be flying)
  toastFar: 'Need to be close to hoop!',     // observed
  toastHigh: 'Ball is too high up in the air',  // observed
  reach: 11,             // estimate: ft from him to the flying ball (the video's grabs are a few strides away)
  maxZ: 9,               // estimate: ft - higher than this the ball is "too high" (a standing reach plus a hop)
  hoopR: 24,             // estimate: ft - a loose ball counts only this close to the rim he attacks ("near opponent hoop")
  passMin: 18,           // estimate: ft - a pass counts in the band round the arc on their side ("near the 3-point line")
  passMax: 31,           // estimate: ft
  pounce: 0.22,          // adaptation: s - the lunge to where the ball will be
  grab: 0.16,            // adaptation: s - the trap: both hands closing on it
  grabR: 4.2,            // estimate: ft - the trap closes on a ball this close (horizontal) at the end of the lunge
  pounceSpeed: 32,       // adaptation: ft/s cap of the lunge
  assist: 0.85,          // estimate: share of the miss chance forgiven on the quick shot after the trap
  whiffCd: 5,            // adaptation: s - a trap that closes on nothing (the ball moved) costs a short cooldown only
};

// ---------------------------------------------------------------- V on ball: CATCH ME
export const CATCH = {
  cooldown: 60,          // community: 60 s
  toast: 'Must be at the three-point line!',  // adaptation (the reference's arc rule; its toast is not legible)
  minD: 17.5,            // estimate: ft from the rim - at the arc (the back step takes him past it) (request 14: widened - an estimate band, not the reference)
  maxD: 33,              // estimate: ft (request 14: widened - an estimate band, not the reference)
  antic: 0.12,           // adaptation: s - the lazy lean before it
  back: 0.22,            // observed: s - the dribble back (0:11-0:12)
  backDist: 3.2,         // estimate: ft
  side: 0.18,            // observed: s - the side dribble
  sideDist: 3,           // estimate: ft (the stick picks the side; none: his strong hand's side)
  assist: 1,             // community: "a 360 shot for 3" that went in every time in the footage (still blockable)
  spin: 0.5,             // adaptation: s of the visual 360 (presentation: the body turns once while he rises)
};

// ---------------------------------------------------------------- awakening: EMPLOYEE OF THE MONTH
export const AWAKEN = {
  name: 'EMPLOYEE OF THE MONTH',             // community
  cine: 'lazyworker.employeeOfTheMonth',     // adaptation: the live cinematic's id
  requiresBall: true,                        // community: "Requires the ball"
  hold: 2.8,                                 // adaptation: s of the live cinematic
  dur: 45,                                   // unknown: the awakened time is not documented (the Styles' common 45 s)
  line: 'EMPLOYEE OF THE MONTH',             // adaptation: the title card
};

// ---------------------------------------------------------------- awakened C: COOK (once)
export const COOK = {
  uses: 1,               // community: "One-Time Use"
  toastBall: 'Not usable with the ball',     // observed (the same toast as Trap)
  cook: 0.7,             // adaptation: s - the cooking beat
  burger: 0.5,           // unknown: the chance of the burger (the other half: fries) - an even, seeded coin
  burgerToast: 'BURGER! ANY NORMAL SHOT YOU MAKE IS 100% TO GO IN! (blockable, one time only)',  // official (the toast)
  friesToast: 'FRIES! SPEED BOOST!',         // adaptation (the fries' toast is not legible in the footage)
  burgerDur: 45,         // adaptation: s - the burger keeps until his next shot or the Awakening ends (cap)
  burgerRange: 3,        // estimate: x his range for that one shot (the footage's burger shot went in from full court)
  friesDur: 15,          // unknown: s of the speed
  friesRun: 1.3,         // unknown: x run speed
  friesBall: 1.3,        // unknown: x run speed with the ball
};

// ---------------------------------------------------------------- awakened B: I'LL BE IN THE NEXT GAME
export const NEXT = {
  uses: 2,               // observed: used twice in one Awakening (0:34, 0:38); community "usable twice with correct timing"
  cooldown: 2,           // observed: s between the two uses (the guide's 36 s is read as the Awakening's own span)
  toastBall: 'Not usable with ball',         // observed
  toastAir: 'Ball must be in the air!',      // observed (paraphrase: he had to throw it away first)
  toastSpot: 'Must be at the three-point line!',  // community: "at the 3 point line"
  minD: 16,              // estimate: ft from the rim he attacks (request 14: widened - an estimate band, not the reference)
  maxD: 33,              // estimate: ft (request 14: widened - an estimate band, not the reference)
  reach: 26,             // estimate: ft - how far away the flying ball may be (it comes to his hand)
  pull: 0.3,             // adaptation: s - the ball flies to his hand
  toss: 0.28,            // adaptation: s - the lazy one-hand toss
  tau: 1.15,             // adaptation: s of the toss's flight to the rim
  pts: 2,                // community: "worth 2" (request s.16: 2, not 3)
};
