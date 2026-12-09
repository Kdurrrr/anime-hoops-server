// SYMBIOTE - every number of the Style in one place (request 12 §12; docs/anime/symbiote.md). Units: feet, seconds
// (sim time), ft/s, radians. Each value carries one evidence tag (STYLES3-PLAN "Ground rules"):
//   official    the game showed it as text (a toast, a tile, a counter)       observed   frames looked at (stage 1)
//   community   a wiki / guide / narrator / caption                           estimate   a derivation (method given)
//   unknown     no source settles it: a provisional placeholder               adaptation an original top-down choice
// Research: docs/research/bbz-styles4-symbiote.md (the UltraHands showcase watched as contact sheets of one frame per
// 8 s: "sym" below; rblxguide's page, a mirror of the Fandom wiki). The request's palette and VFX are art direction.
import { PROT, PROT_KIND } from '../../play/contracts.js';

export const ID = 'symbiote';

// the frozen ids (docs/anime/STYLES4-P2.md "Frozen ids")
export const IDS = {
  tendrilDribble: 'symbiote.tendrilDribble', tendrilSnatch: 'symbiote.tendrilSnatch', tendrilEvade: 'symbiote.tendrilEvade',
  tendrilPull: 'symbiote.tendrilPull', parasite: 'symbiote.parasite', tendrilSwing: 'symbiote.tendrilSwing', rahhh: 'symbiote.rahhh',
  zone: 'symbiote.darkness', awaken: 'symbiote.awaken', cine: 'symbiote.weAreVenom',
};

// ---------------------------------------------------------------- identity (request §12 palette)
export const PALETTE = {
  main: '#29213B',        // adaptation: request §12 dark purple
  black: '#090A10',       // adaptation: near-black
  purple: '#29213B',      // adaptation: dark purple
  blue: '#121928',        // adaptation: deep blue-black
  violet: '#A5A0C9',      // adaptation: pale violet
  white: '#F2F2F8',       // adaptation: white highlights
  mid: '#4A3E6B',         // adaptation: a lighter purple step for the ramps
  awaken: '#A5A0C9', zone: '#29213B',
};

// ---------------------------------------------------------------- refusal toasts
export const TOAST = {
  tooFarBall: 'The ball is too far away!',                 // official (sym 2:16, Tendril Snatch)
  evadeOn: 'EVADE STEAL FOR 4 SECONDS (one time)',          // official (sym 2:32)
  needNoBall: 'Must not have ball for this style to awaken!',  // official (sym 3:44)
  tooFarHoop: 'Too far away from hoop!',                   // official (sym 5:36, RAHHHHH)
  enemyClose: 'An enemy must be close to you!',            // official (sym 6:48, Tendril Swing)
  enemyFront: 'An enemy must be in front of you!',         // adaptation: Parasite's refusal (no toast was seen)
};

// ---------------------------------------------------------------- C (on ball): TENDRIL DRIBBLE
export const DRIB = {
  cooldown: 60,           // community (rblxguide 60 s)
  reach: 0.16,            // adaptation: s - the tendril shoots out
  latch: 0.14,            // adaptation: s - attached; the defender goes down
  dash: 0.34,             // estimate: s - "grabs the opponent then dashes" (caption sym 1:12): one 8 s frame
  dist: 13,               // estimate: ft - about a lane width past the defender (sym 1:28)
  settle: 0.1,            // adaptation: s
  range: 14,              // estimate: ft - caption "The range is good" (sym 1:52; which move it describes is unclear)
  cone: 0.6,              // adaptation: rad - "an opponent in front"
  down: 1.1,              // unknown: s of the defender's ragdoll ('light' tier length class)
  // adaptation: the ball is protected through the move as the request reads the reference (a dribble's frames)
  protect: [[PROT.STEAL, PROT_KIND.DRIBBLE, 'dash'], [PROT.STEAL_ABILITY, PROT_KIND.DRIBBLE, 'dash']],
};

// ---------------------------------------------------------------- C (off ball): TENDRIL SNATCH
export const SNATCH = {
  cooldown: 60,           // community (rblxguide 60 s)
  range: 8,               // estimate: ft - "but u gotta be very close" with the toast (sym 2:16)
  reach: 0.18,            // adaptation: s - the tendril reaches the ball
  reel: 0.22,             // adaptation: s - the ball comes back
  pierce: [PROT_KIND.IFRAME],   // community: "bypasses I-Frames but can be dribbled" (rblxguide): i-frames are cut,
                          //   dribble frames still ankle him
};

// ---------------------------------------------------------------- V (on ball): TENDRIL EVADE
export const EVADE = {
  cooldown: 60,           // community (rblxguide 60 s)
  dur: 4,                 // official (the toast "EVADE STEAL FOR 4 SECONDS (one time)")
  swing: 0.32,            // adaptation: s - the forward swing after an evaded steal
  swingDist: 12,          // estimate: ft - "swinging forward if you do" (rblxguide); one frame (sym 2:48)
};

// ---------------------------------------------------------------- V (off ball): TENDRIL PULL
export const PULL = {
  cooldown: 60,           // community (rblxguide 60 s)
  range: 45,              // estimate: ft - "testing the range", "it's huge", "that's the limit i guess" with the
                          //   target about half a court away (sym 3:12-3:36)
  reach: 0.2,             // adaptation: s - the tendril becomes taut
  speed: 70,              // adaptation: ft/s cap of the pull
  minDur: 0.2,            // adaptation: s
  stopAt: 2.2,            // adaptation: ft - he stops this close to a held ball's holder
};

// ---------------------------------------------------------------- G: WE ARE VENOM
export const AWAKEN = {
  name: 'WE ARE VENOM',   // community (rblxguide)
  dur: 60,                // unknown: the framework's Awakening length (as the other Styles)
  hold: 2.9,              // adaptation: s - the request's 0-2900 ms beat sheet = the live cinematic's length
  look: { tint: '#090A10', tintA: 0.62, outline: '#A5A0C9', glow: '#29213B' },   // adaptation: the suit as a material
                          //   overlay on his own body (request §12: never a monster face)
};

// ---------------------------------------------------------------- C (awakened, on ball): PARASITE
export const PARASITE = {
  cooldown: 40,           // community (rblxguide 40 s)
  range: 12,              // estimate: ft - the stunned defender stood a few steps in front (sym 6:08-6:24)
  cone: 0.55,             // adaptation: rad - "the opponent you are looking at"
  reach: 0.18,            // adaptation: s
  stun: 2,                // unknown: s
};

// ---------------------------------------------------------------- C (awakened, off ball): TENDRIL SWING
export const SWING = {
  cooldown: 40,           // community (rblxguide 40 s)
  range: 30,              // estimate: ft - the official toast says "close"; the swing seen covered about a third of the
                          //   half (sym 6:32-6:56)
  reach: 0.16,            // adaptation: s
  speed: 65,              // adaptation: ft/s cap
  minDur: 0.22,           // adaptation: s
  stopAt: 3,              // adaptation: ft - he lands this far from the holder (the steal is still his own press)
};

// ---------------------------------------------------------------- B (awakened): RAHHHHH
export const RAHHH = {
  uses: 1,                // community (rblxguide 'One use')
  maxD: 47,               // estimate: ft - "usable from half court" (rblxguide) = the half line (court 94 ft)
  legs: 3,                // adaptation: three dribble moves (the request's choreography: dribble, another, gather)
  leg: 0.3,               // adaptation: s each
  side: 6,                // adaptation: ft - each leg cuts this far to a side
  stopAt: 7,              // adaptation: ft from the rim where the take-off starts
  dunkRise: 0.32,         // adaptation: s
  hang: 0.12,             // adaptation: s
  pts: 3,                 // observed: the score went 6-2 -> 9-2 on a RAHHHHH dunk (sym 5:04 -> 5:28)
};

// ---------------------------------------------------------------- T: Zone DARKNESS
export const ZONE = {
  dur: 20,                // unknown: the framework's Zone length (as the other Styles)
  ballRun: 1.15,          // unknown: "faster with the ball" (rblxguide); the size is ours
  dunkReach: 1.3,         // unknown: "increased dunk range" (rblxguide); the size is ours (x parity dunk.maxD)
  dribbles: 1,            // community: "an additional dribble" (rblxguide)
  family: 'symbiote.zone',
};

// ---------------------------------------------------------------- statuses
export const STATUS = { phase: 'symbiote.phase', evade: 'symbiote.evade' };
