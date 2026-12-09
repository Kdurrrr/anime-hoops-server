// UNCLE SAM - every number of the Style in one place (request 13 section 15; docs/anime/unclesam.md; evidence:
// docs/research/bbz-styles4-unclesam.md). Units: feet, seconds (sim time), ft/s, radians. Each value carries one tag:
//   official   shown in the game (a toast, a tile)        observed   frames looked at (the research file's timestamps)
//   community  the wiki / guide / a narrator              estimate   a derivation (method given)
//   unknown    no source settles it: a placeholder         adaptation an original top-down choice
// Reference: Basketball: Zero "Uncle Sam" (4th of July Limited). C Declaration (on ball) -> the pair Eagle Drive /
// Star Shot; V Cannon Pass; awakening I want YOU for Basketball: Zero (no ball needed) -> B Freedom!; Zone President.
// A basketball spectacle: no weapons, no combat, no damage. The launcher is a fictional basketball prop and the
// basketball is the only thing it ever sends anywhere.
// Scale: a run is 15 ft/s, the rim 10 ft up, the arc 23.75 ft, half court ~41 ft from the rim, a body about 2 ft across.

export const ID = 'unclesam';

// ---------------------------------------------------------------- identity (request s.15 "Visual identity")
export const PALETTE = {
  main: '#d8283a',       // adaptation: red (request palette)
  red: '#d8283a',        // adaptation
  deep: '#8e1324',       // adaptation: the red's shadow
  white: '#f6f6f2',      // adaptation: white
  blue: '#2a4fd0',       // adaptation: blue
  navy: '#142a6e',       // adaptation: the blue's shadow
  gold: '#f0c24a',       // adaptation: gold outline
  pale: '#fff4cc',       // adaptation: the gold's hot core
  silver: '#b9c2cc',     // adaptation: silver (the launcher's metal)
  steel: '#5b6470',      // adaptation: its shadow
  paper: '#efe2bd',      // adaptation: the document's parchment
  ink: '#6a4a26',        // adaptation: its writing (lines, never words)
};

// ---------------------------------------------------------------- C on ball: DECLARATION
export const DECL = {
  cooldown: 70,          // community: 70 s (the follow-ups share it: "70 Seconds")
  drib: 0.5,             // adaptation: s - the dribble while the document comes out (observed: a short dribble, then the choice wheel)
  read: 0.25,            // adaptation: s - the gesture with the document held up
  window: 4,             // unknown: s the pair stays in C / V (the wheel in the reference waits; 4 s here)
  step: 1.6,             // adaptation: ft of the dribble forward
};

// ---------------------------------------------------------------- C (pair): EAGLE DRIVE
export const EAGLE = {
  toast: 'Must be near the three-point line!',   // adaptation (community: "Can only be used near the 3-point line")
  minD: 16,              // estimate: ft from the rim - "near the 3-point line" (the arc 23.75 ft) (request 14: widened - an estimate band, not the reference)
  maxD: 33,              // estimate: ft - a step and a half behind it (request 14: widened - an estimate band, not the reference)
  gather: 0.22,          // adaptation: s - the gather while the wings of light open
  glide: 0.5,            // adaptation: s - carried toward the rim, low over the floor
  runTo: 7,              // adaptation: ft from the rim the glide ends (the dunk's own rise does the rest)
  lift: 1.4,             // adaptation: ft the body rides above the floor in the glide (presentation of the carry)
  rise: 0.42,            // adaptation: s of the dunk's rise
  hang: 0.2,             // adaptation: s at the rim
  // points: the shared dunk's 2 (observed: 14 -> 16 and 16 -> 18 after Eagle Drive, VclloB2qqw4 ~3:00-3:20); blockable (community)
};

// ---------------------------------------------------------------- V (pair): STAR SHOT
export const STAR = {
  toastSide: 'Wrong side of court!',   // adaptation (community: "Can only be used on your opponent's side")
  toastClose: 'Too close to hoop!',    // adaptation (community: "a half-court shot, or near the 3-point line")
  minD: 15,              // estimate: ft - "near the 3-point line" or further (request 14: widened - an estimate band, not the reference)
  maxD: 47,              // estimate: ft - "half-court shot": half court ~41 ft, a few ft past it
  brace: 0.5,            // adaptation: s - the launcher appears, the ball goes in, he braces and leans back (the blockable moment)
  recoil: 0.3,           // adaptation: s - the recoil after the release
  muzzle: 2.2,           // adaptation: ft - the launcher's mouth in front of his chest, toward the rim
  muzzleZ: 6.2,          // adaptation: ft - the height the ball leaves it
  loadF: 1.0,            // adaptation: ft - the loaded ball in the launcher, in front of his shoulder (the brace's block point)
  loadZ: 5.4,            // adaptation: ft - its height there
  loadR: 0.6,            // estimate: ft - added to a jumper's hand radius (the launcher's mouth is wider than the ball)
  arc: 1.25,             // adaptation: x the ordinary flight time (a noticeably higher, upward trajectory than a shot)
  pts: 3,                // observed: 0 -> 3 and 3 -> 6 after Star Shot (VclloB2qqw4 ~1:50-2:10)
};

// ---------------------------------------------------------------- V: CANNON PASS
export const CANNON = {
  cooldown: 55,          // community: 55 s
  toast: 'No teammate to pass to!',   // adaptation (community: "aims at the nearest teammate"; no solo behaviour documented)
  load: 0.32,            // adaptation: s - the launcher appears, the ball is loaded, the torso turns
  look: 0.12,            // adaptation: s - "looks back" (community) before the shot
  recover: 0.2,          // adaptation: s
  range: 70,             // estimate: ft - "the nearest teammate": anyone on the floor (the pass flies at the ordinary speed)
  // community: "Pass is unblockable. However, it can be intercepted by abilities and has a regular passing speed":
  // the play layer's resistOrdinaryIntercept category (PROT.INTERCEPT: ordinary jump interceptions refused)
};

// ---------------------------------------------------------------- the Awakening: I WANT YOU FOR BASKETBALL: ZERO
export const AWAKEN = {
  name: 'I WANT YOU FOR BASKETBALL: ZERO',   // community / official (the cinematic title)
  cine: 'unclesam.iWantYou',                 // adaptation: the live cinematic's id
  requiresNoBall: false,                     // community: "Doesn't Require the ball" (with or without)
  hold: 2.9,                                 // adaptation: s of the live cinematic (request s.15 beat list 0-2900 ms)
  dur: 45,                                   // unknown: the awakened time is not documented (the Styles' common 45 s)
  line: 'AMERICA NEEDS US!',                 // community (his line in the cutscene)
};

// ---------------------------------------------------------------- awakened B: FREEDOM!
export const FREEDOM = {
  uses: 1,               // community: "One-Time Use"
  line: 'This is a full-court declaration!',   // community (his line)
  line2: 'FIRE, BOYS!',                        // community
  declare: 0.6,          // adaptation: s - Phase A: the document, the court darkens
  arrive: 0.9,           // adaptation: s - Phase B: the shadows cross the floor, the dust
  build: 0.8,            // adaptation: s - Phase C: the ribbons run down the court, the ball lifts off
  strike: 0.5,           // adaptation: s - Phase D: the energy column falls on the far rim with the ball in it
  settle: 0.7,           // adaptation: s - Phase E/F: the score, the recovery
  liftZ: 26,             // adaptation: ft above the rim the ball falls from (the column's top)
  fallT: 0.42,           // adaptation: s of the ball's fall through the column (straight down through the ring)
  pts: 3,                // community: "scoring a 3"
};

// ---------------------------------------------------------------- T: Zone PRESIDENT
export const PRES = {
  dur: 18,               // unknown: no Zone length documented (the Zones' common 18 s)
  meter: 0.2,            // community: "Gains 20% zone bar when you activate it" / "increases their zone by 20%" (teammates;
                         //   the user's own meter is being spent by the Zone itself, so he is not included)
  prep: 0.8,             // estimate: x the shot's press-to-takeoff ("Whole team's shooting speed is increased")
  release: 0.85,         // estimate: x takeoff-to-release
  range: 999,            // adaptation: ft - the whole team, wherever they stand ("Whole team")
};
