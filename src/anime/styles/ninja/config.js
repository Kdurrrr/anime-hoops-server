// NINJA - every number of the Style in one place (request 13 section 19; docs/anime/ninja.md; evidence:
// docs/research/bbz-styles4-ninja.md, video YwR5Rrso9vQ). Units: feet, seconds (sim time), ft/s, radians. Each value
// carries one tag:
//   official   shown in the game (a toast, a tile)        observed   frames looked at (the research file's timestamps)
//   community  the wiki / guide / a narrator              estimate   a derivation (method given)
//   unknown    no source settles it: a placeholder         adaptation an original top-down choice
// No cooldown was readable in the footage except Nine Tails' (~3-4 s on the HUD): every other cooldown is unknown.
// Scale: a run is 15 ft/s, the rim 10 ft up, the arc 23.75 ft, a body about 2 ft across.

export const ID = 'ninja';

export const PALETTE = {
  main: '#ff9c2e',       // adaptation: the request's chakra orange (#FF9C2E)
  orange: '#ff9c2e',     // adaptation
  gold: '#ffd85a',       // adaptation: the request's golden yellow
  core: '#fff8dc',       // adaptation: the request's white energy core
  crimson: '#c83132',    // adaptation: the request's deep crimson (Tail Bomb's sphere: observed red-black-orange)
  charcoal: '#24201f',   // adaptation: the request's dark charcoal
  blue: '#7fc8ff',       // observed: the blue-white swirl of Ninja Step / the relay copy's burst (1:36, 3:09)
  smoke: '#e8e4dc',      // observed: the white smoke of the copies
};

// ---------------------------------------------------------------- C on ball: CLONE BLITZ
export const BLITZ = {
  cooldown: 22,          // unknown: not readable in the footage
  gather: 0.14,          // adaptation: s - the low stance and the pulse
  dash: 0.42,            // estimate: s - the burst lasts about half a second (1:09-1:10, 2 fps)
  len: 13,               // estimate: ft - he ends about three body lengths further on
  side: 0.45,            // estimate: share of the burst that goes sideways (forward-sideways in the frames)
  clones: 4,             // observed: four copies beside him (five bodies in the row, 1:10)
  gap: 2.6,              // estimate: ft between the bodies of the row
  pop: 0.25,             // adaptation: s - the copies burst in smoke after the burst ends
  recover: 0.1,          // adaptation: s
  stepD: 22,             // estimate: ft from the rim - "Ninja step shows if u use the move near the hop" (inside the arc)
  stepWindow: 3,         // estimate: s - Ninja Step was used within ~2 s each time
};
// ---------------------------------------------------------------- C follow-up: NINJA STEP
export const STEP = {
  swirl: 0.22,           // adaptation: s - the blue swirl in his hand
  backD: 25,             // observed: he stands beyond the arc after it (the make counted 3, 1:40)
  assist: 0.7,           // estimate: both shown went in - a strong assist, still his own odds (not a sure make)
  pts: 3,                // observed: 0->3 and 3->6
};

// ---------------------------------------------------------------- C off ball: SHADOW BLOCK
export const SHADOW = {
  cooldown: 25,          // unknown
  range: 24,             // estimate: ft - "The ball is too far away!" beyond about the arc's distance
  maxZ: 14,              // estimate: ft - "The ball is too high!" near the shot's apex
  vortex: 0.18,          // observed: s - the smoke vortex before he appears at the ball (2:22-2:23, one frame at 2 fps)
  margin: 1.6,           // adaptation: ft - he appears this far short of the ball, toward its shooter
  knock: 14,             // adaptation: ft/s - the ball knocked away
  recover: 0.25,         // adaptation: s
  toastHeld: 'The ball must not be on a player!',   // official (toast, 2:14)
  toastHigh: 'The ball is too high!',               // official (toast)
  toastFar: 'The ball is too far away!',            // official (toast)
  toastSide: 'Wrong side of court!',                // official (toast)
};

// ---------------------------------------------------------------- V on ball: SHADOW RELAY
export const RELAY = {
  cooldown: 24,          // unknown
  flash: 0.12,           // observed: s - the white flash before the toss (3:09.6, 8 fps)
  len: 15,               // estimate: ft - the toss lands about five body lengths ahead
  apex: 9,               // estimate: ft - the toss goes up-forward over the defender
  catchR: 3.2,           // adaptation: ft - the catch volume round him at the landing
  catchZ: 5.5,           // adaptation: ft - the hands take it on its way down at chest height (near the landing)
  window: 1.6,           // adaptation: s - the toss must be caught in this time (else the ball is anybody's)
  run: 1.15,             // adaptation: the dash under the toss is a little quicker than the toss
  burstR: 6,             // observed: orange fire bursts at the defender he passes (3:10) - cosmetic (no stun seen)
  fadeD: 20,             // community (narrator): "move 2 only near the hoop" - Shadow Launch inside about this many ft
  followWindow: 2.2,     // community (narrator): "for ~2 s" the V shows the two moves (3:12-3:14)
};
export const FADE = {
  back: 0.24,            // adaptation: s - the fade step back
  len: 4,                // adaptation: ft
  assist: 0.5,           // estimate: "a further shot" that went in - an assisted fade, his own odds
};
export const LAUNCH = {
  maxD: 20,              // community (narrator): only near the hoop (the same rule as RELAY.fadeD)
  rise: 0.42,            // adaptation: s - the long rise of the dunk
  hang: 0.2,             // adaptation: s
};

// ---------------------------------------------------------------- V off ball: NINJA RUN
export const RUN = {
  cooldown: 18,          // unknown
  dur: 6,                // observed: it kept going about 6 s on screen (4:55-5:01) before he stopped
  speed: 1.35,           // unknown: "an inf run move" - faster than his run; x1.35
};

// ---------------------------------------------------------------- G: the Awakening (no name shown)
export const AWAKEN = {
  name: 'NINJA',                         // adaptation: no Awakening name is shown in the footage
  cine: 'ninja.awaken',                  // the live flare (registered from index.js)
  hold: 1.2,                             // observed: "shortest awaken ever" - about a second (5:30)
  dur: 45,                               // unknown: the Styles' common Awakening length
  toastBall: 'Must not have ball for this style to awaken!',   // official (toast, 5:27)
};

// ---------------------------------------------------------------- awakened C off ball: STEAL CUTSCENE
export const CUTSCENE = {
  cooldown: 40,          // unknown
  hoopD: 18,             // estimate: ft - "The enemy must be closer to the hoop!" (the carrier near the hoop Ninja defends)
  range: 30,             // adaptation: ft - Ninja anywhere near the play
  slash: 0.35,           // adaptation: s - the red slash (6:16)
  swarm: 1.6,            // adaptation: s - the copies round the hoop (6:18-6:28 in the game: ours is short)
  copies: 4,             // observed: four or more copies round the hoop (6:20)
  smash: 0.4,            // adaptation: s - "SMASH" and he has it
  toast: 'The enemy must be closer to the hoop!',   // official (toast, 6:12)
};
// ---------------------------------------------------------------- awakened C on ball: TAIL DRIBBLE
export const TAILDRIB = {
  cooldown: 30,          // unknown
  dur: 10,               // observed: the tails stay about 10 s (6:58-7:08)
  speed: 1.3,            // unknown: "it gives speed boost" - x1.3 run and ball run
  dribble: 1.25,         // unknown: "plus custom dribbles" - dribble moves x1.25 quicker
  tails: 3,              // observed: a few orange tails behind him (not nine)
};
// ---------------------------------------------------------------- awakened B: NINE TAILS (+ C TAIL BOMB)
export const NINE = {
  cooldown: 4,           // observed: the HUD showed it ready again after about 3-4 s (7:58)
  dur: 10,               // official: the V slot counts "Ninja 10.0s" down (7:38)
  tails: 9,              // adaptation: nine energy tails (the name); no creature is drawn
  speed: 1.2,            // unknown: the form moves quick in the frames; x1.2
  toastBall: 'Not usable with ball!',   // official (toast, 7:33)
};
export const BOMB = {
  cooldown: 3,           // unknown
  charge: 0.45,          // observed: the sphere gathers before it flies (8:12)
  fly: 0.4,              // adaptation: s
  len: 14,               // estimate: ft ahead
  r: 7,                  // unknown: "the move ain't doing anything" - ours stuns inside 7 ft (flagged, not seen)
  stun: 0.8,             // unknown: s
};

// ---------------------------------------------------------------- T: Zone CLONE
export const CLONE = {
  dur: 18,               // unknown: the Zones' common 18 s
  speed: 1.15,           // unknown: "increased speed overall"
  dribble: 1.2,          // unknown: "increased dribbling speed"
  gap: 3,                // adaptation: ft - the shooting copy stands beside him
  life: 1.1,             // adaptation: s - the copy's shot and its smoke
};
