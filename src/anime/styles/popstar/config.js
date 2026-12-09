// POPSTAR - every number of the Style in one place (request 13 section 17; docs/anime/popstar.md; evidence:
// docs/research/bbz-styles4-popstar.md). Units: feet, seconds (sim time), ft/s, radians. Each value carries one tag:
//   official   shown in the game (a toast, a tile)        observed   frames looked at (the research file's timestamps)
//   community  the wiki / guide / a narrator              estimate   a derivation (method given)
//   unknown    no source settles it: a placeholder         adaptation an original top-down choice
// Reference: Basketball: Zero "Popstar". C Flip Dunk (on ball); V Music Fling (on ball) / Soul Strings (off ball);
// awakening Long-Awaited Performance (no ball) -> C Guitar Slam, V as before, B Beam; Zone Melodical.
// All music and sound is original synthesis on one shared tempo (beat.js): nothing recorded, nothing quoted.
// Scale: a run is 15 ft/s, the rim 10 ft up, the arc 23.75 ft, half court ~41 ft from the rim, a body about 2 ft across.

export const ID = 'popstar';

// ---------------------------------------------------------------- identity (request s.17 "Visual identity")
export const PALETTE = {
  main: '#ff4fb4',       // adaptation: stage pink
  pink: '#ff4fb4',       // adaptation
  magenta: '#c0247e',    // adaptation: the pink's shadow
  cyan: '#4fe0ff',       // adaptation: spotlight cyan
  violet: '#7a4cff',     // adaptation: stage violet
  deep: '#2a1250',       // adaptation: the dark stage
  white: '#fbf6ff',      // adaptation
  gold: '#ffd35a',       // adaptation: glitter gold
  pale: '#fff0fb',       // adaptation: a hot core
  wood: '#a0522d',       // adaptation: the guitar body
  dark: '#3a1d0f',       // adaptation: its edge / neck
};

// ---------------------------------------------------------------- the one tempo (beat.js reads it)
export const TEMPO = {
  bpm: 120,              // adaptation: beats per minute of every Popstar visual pulse and sound loop
};

// ---------------------------------------------------------------- C on ball: FLIP DUNK
export const FLIP = {
  cooldown: 65,          // community: 65 s
  toast: 'Must be near the three-point line!',  // adaptation (the reference's arc rule; its toast is not legible)
  minD: 16,              // estimate: ft from the rim ("from the 3 point line") (request 14: widened - an estimate band, not the reference)
  maxD: 33,              // estimate: ft (request 14: widened - an estimate band, not the reference)
  gather: 0.2,           // adaptation: s - the gather
  run: 0.42,             // adaptation: s - the bounding approach
  runTo: 6.5,            // adaptation: ft from the rim where he leaves the floor
  rise: 0.46,            // adaptation: s up to the rim (the flip turns in it: presentation)
  hang: 0.18,            // adaptation: s at the rim
  flip: 0.42,            // adaptation: s of the visual turn
  groove: 0.03,          // community: "+3% dribbling speed" per successful Flip Dunk
  grooveMax: 0.15,       // community: "max of 15%"
  grooveToast: 'Nice work! +3% dribbling speed',  // observed
};

// ---------------------------------------------------------------- V on ball: MUSIC FLING
export const FLING = {
  cooldown: 60,          // community: 60 s
  dur: 3,                // community: "3 second auto dribble"
  toast: 'Flings enemy when you ankle break them!',  // observed
  slide: 9,              // estimate: ft the ankle-broken opponent is flung along his facing
  slideT: 0.45,          // adaptation: s of that slide
  down: 1.6,             // estimate: s down after the fling (the ordinary failed-steal ankle break's length)
};

// ---------------------------------------------------------------- V off ball: SOUL STRINGS
export const STRINGS = {
  cooldown: 60,          // community: 60 s
  strum: 0.6,            // adaptation: s of the strum (the guitar out)
  drain: 0.1,            // community: "drains 10% of all opponents' zone meter" (read as 0.10 of a full meter)
  r: 18,                 // estimate: ft - the slow reaches this far
  slow: 0.4,             // estimate: x run speed taken away at his feet (falls to 0 at r): "slowed by proximity"
  dur: 4,                // observed: s the red ring stays under the slowed players ("lasts a while")
};

// ---------------------------------------------------------------- awakening: LONG-AWAITED PERFORMANCE
export const AWAKEN = {
  name: 'LONG-AWAITED PERFORMANCE',          // community
  cine: 'popstar.longAwaitedPerformance',    // adaptation: the live cinematic's id
  requiresNoBall: true,                      // community: "you must not have the ball"
  hold: 3.0,                                 // adaptation: s of the live cinematic (six beats at TEMPO.bpm)
  dur: 45,                                   // unknown: the awakened time is not documented (the Styles' common 45 s)
  line: 'THE SHOW STARTS NOW!',              // adaptation: the title card
};

// ---------------------------------------------------------------- awakened C: GUITAR SLAM (once)
export const SLAM = {
  uses: 1,               // community: "One-Time Use"
  toast: 'Only usable from your half of the court',  // observed (the toast, partly legible)
  toastBall: 'Need the ball (or be close to it)!',   // adaptation
  near: 6,               // estimate: ft - "can use without the ball if close to it"
  strum: 0.4,            // adaptation: s - the guitar up
  leap: 0.5,             // adaptation: s - the leap of light down the court
  landFrom: 5,           // adaptation: ft from the rim where the leap lands him (then the dunk)
  rise: 0.4,             // adaptation: s up to the rim
  hang: 0.25,            // adaptation: s at the rim
};

// ---------------------------------------------------------------- awakened B: BEAM (once)
export const BEAM = {
  uses: 1,               // community: "One-Time Use"
  charge: 0.5,           // adaptation: s - one beat: the guitar raised
  beam: 0.5,             // adaptation: s - one beat: the beam
  down: 2.5,             // community: "a few seconds" - everyone falls, ankles broken
  speedDur: 20,          // community: 20 s speed buff
  speed: 1.2,            // unknown: x run speed of the buff
};

// ---------------------------------------------------------------- T: Zone MELODICAL
export const MELO = {
  dur: 18,               // unknown: no Zone length documented (the Zones' common 18 s)
  unblockT: 1.6,         // adaptation: s - a dunk started in the Zone cannot be blocked by ordinary jumps for this long
  ragR: 4.5,             // estimate: ft - an opponent jumping at his dunk this close is knocked down (ragdolled)
  ragDown: 1.4,          // estimate: s down
  chainR: 16,            // estimate: ft - the second opponent an ankle break takes down must be this close
  toast: 'Your teammate failed, and so shall you.',  // observed
};
