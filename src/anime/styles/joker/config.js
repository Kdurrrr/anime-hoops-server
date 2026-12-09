// JOKER - every number of the Style in one place (request 13 section 13; docs/anime/joker.md; evidence:
// docs/research/bbz-styles4-joker.md). Units: feet, seconds (sim time), ft/s, radians. Each value carries one tag:
//   official   shown in the game (a toast, a tile)        observed   frames looked at (the research file's timestamps)
//   community  the wiki / guide / a narrator              estimate   a derivation (method given)
//   unknown    no source settles it: a placeholder         adaptation an original top-down choice
// Reference: Basketball: Zero "Joker" (Limited; the JOKER update, 17-18 Oct 2025). C Smoke Trick (on ball) / Wild Card
// (off ball), V Laugh Breaker; awakening ONE HELL OF A TIME (needs the ball) -> C Trick Mirror, V as base, B DUCKY;
// Zone Haha.
// Scale: a run is 15 ft/s, the rim 10 ft up, the arc 23.75 ft, a body about 2 ft across, the centre circle 6 ft.

export const ID = 'joker';

// ---------------------------------------------------------------- identity (request s.13 "Visual identity")
export const PALETTE = {
  main: '#39ff14',       // community: the wiki's toxic green (#39FF14)
  green: '#39ff14',      // community
  lime: '#b8ff9a',       // adaptation: the green's pale hot core
  violet: '#bf00ff',     // community: the wiki's violet (#BF00FF)
  purple: '#5a1a86',     // adaptation: the dark purple of the smoke
  black: '#0c0a10',      // adaptation: black (request palette)
  pale: '#f2efe6',       // adaptation: pale white
  yellow: '#ffd23a',     // adaptation: the small yellow accents (and the rubber duck)
  orange: '#ff8a1f',     // adaptation: the duck's beak
};

// ---------------------------------------------------------------- C on ball: SMOKE TRICK
export const SMOKE = {
  cooldown: 60,          // community: 60 s
  dur: 2,                // community: "Lasts for 2 seconds"
  puff: 0.2,             // adaptation: s - the smoke contracts round him before he fades
  speed: 1.3,            // unknown: "movement speed is increased" -> run and ball run x1.3
  selfAlpha: 0.45,       // adaptation: what he sees of himself (a ghost he can still steer)
  mateAlpha: 0.5,        // adaptation: what his teammates see
  reveal: 0.2,           // adaptation: s - the fade back in when revealed
  toastBall: 'Need the ball!',   // adaptation
};

// ---------------------------------------------------------------- C off ball: WILD CARD
export const WILD = {
  cooldown: 60,          // community: 60 s
  window: 5,             // community: "Can only be used within 5 seconds from losing the ball"
  chance: 0.5,           // community: "There is a 50% chance that the ball will be teleported to the player"
  gather: 0.35,          // adaptation: s - the energy gathers round the ball before the one roll
  toastWindow: 'Only within 5 seconds of losing the ball!',   // adaptation
  toastOk: 'You thought you could keep that?',               // community (the line the wiki quotes)
  toastFail: 'Wild Card Failed!',                            // adaptation
};

// ---------------------------------------------------------------- V: LAUGH BREAKER
export const LAUGH = {
  cooldown: 60,          // community: 60 s
  duck: 0.16,            // adaptation: s - the torso drops ("Duck and Cover!")
  dash: 0.3,             // adaptation: s - the low dash with the ball across the body
  len: 6,                // estimate: ft (the wiki: "similar to Referee's Bench" - a short dribble)
  back: 0.25,            // adaptation: share of the dash that goes back from the rim (a cover, not a drive)
  stunR: 7,              // estimate: ft - "a dribble that stuns opponents" (those close round him)
  stun: 1.0,             // unknown: s
  recover: 0.14,         // adaptation: s
  toast: 'Duck and Cover!',   // community (his line)
};

// ---------------------------------------------------------------- G: the Awakening ONE HELL OF A TIME
export const AWAKEN = {
  name: 'ONE HELL OF A TIME',            // community
  cine: 'joker.oneHellOfATime',          // the live cinematic (registered from index.js)
  requiresBall: true,                    // community: "Must have the ball"
  hold: 2.9,                             // adaptation: s - the request's beat sheet (0 - 2.9 s)
  dur: 45,                               // unknown: not documented (the Styles' common Awakening length)
  line: 'Miss me, sunshine?',            // community (his first line in the Awakening)
};

// ---------------------------------------------------------------- awakened C: TRICK MIRROR
export const MIRROR = {
  cooldown: 50,          // community: 50 s
  gap: 5,                // observed: the clone stands about two body widths beside him (Az5a4V3juAA, the Trick Mirror clip)
  dur: 15,               // unknown: no length documented ("until you shoot"); 15 s so it cannot stand all game
  touchR: 2.2,           // observed: an opponent who reaches it pops it ("Thats not me, silly!")
  alpha: 0.95,           // adaptation: what opponents see - as solid as the real one
  mateAlpha: 0.45,       // adaptation: what he and his team see (a tinted copy: no confusion for the owner)
  toastOn: 'Which one is real? Take a guess.',   // observed (his line, Az5a4V3juAA)
  toastPop: 'Thats not me, silly!',              // observed
};

// ---------------------------------------------------------------- awakened B: DUCKY
export const DUCKY = {
  uses: 1,               // community: "One-Time Use"
  toastSide: 'Wrong side of court!',   // observed (the toast stack, Az5a4V3juAA)
  toastClose: 'Too close to hoop!',    // observed
  minD: 24,              // estimate: ft - "Too close to hoop!" inside the arc; usable from beyond it on their half
  throwR: 30,            // adaptation: ft - the opponent the duck is thrown at (nearest within it; none: the floor)
  lazy: 0.7,             // adaptation: s - the lazy dribble ("Lets play a game, shall we?")
  show: 0.3,             // adaptation: s - the duck appears in his hand
  fly: 0.45,             // adaptation: s - each flight of the duck (there and back)
  hold: 0.5,             // adaptation: s - the opponent has it (the reference: he throws it back)
  morph: 0.2,            // adaptation: s - the duck becomes the ball
  creep: 1.2,            // adaptation: ft he drifts forward through the lazy dribble
  stand: 3.0,            // adaptation: s - at most, the target stands after throwing it back (until the release)
  standAfter: 0.25,      // adaptation: s - he stays put that long after the release (no block on the shot he fed)
  pts: 2,                // observed: the scoreboard 0 -> 2 after DUCKY (Az5a4V3juAA, the end of the showcase)
  line: 'You ever play with toys?',   // community
  lineBack: 'Guess not!',             // community
};

// ---------------------------------------------------------------- T: Zone HAHA
export const HAHA = {
  dur: 18,               // unknown: no Zone length documented (the Zones' common 18 s)
  fakes: 1,              // community: "You can now pumpfake twice" -> parity fake.chain +1 (still no endless fakes)
  jump: 1.15,            // unknown: "increased jump height" -> parity jump.height x1.15
  dunk: 1.3,             // unknown: "increased dunk range" -> parity dunk.maxD x1.3
  cdMul: 1.25,           // community: "opponents in range get 25% longer cooldowns"
  r: 6,                  // community: "the same size as the Center Circle" (6 ft radius)
};
