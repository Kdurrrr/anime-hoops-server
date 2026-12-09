// ALIEN - every number of the Style in one place (request 13 section 11; docs/anime/alien.md; evidence:
// docs/research/bbz-styles4-alien.md). Units: feet, seconds (sim time), ft/s, radians. Each value carries one tag:
//   official   shown in the game (a toast, a tile)        observed   frames looked at (the research file's timestamps)
//   community  the wiki / guide / a narrator              estimate   a derivation (method given)
//   unknown    no source settles it: a placeholder         adaptation an original top-down choice
// Reference: Basketball: Zero "Alien" (Limited, Victor Wembanyama). Passive Supernatural (taller); C Alien Dribble (on
// ball; then Alien Shift x2); V Dominance (on ball; then C Layup / V Hot Step) / The Reach (off ball); awakening OUT
// OF THIS WORLD (no possession) -> C Alley, V The Reach, B Poster; Zone Extraterrestrial (vprpoSoXOgA).
// Scale: a run is 15 ft/s, the rim 10 ft up, the arc 23.75 ft, half court ~42 ft from the rim, a body ~2 ft across.

export const ID = 'alien';

// ---------------------------------------------------------------- identity (request s.11 "Visual identity")
export const PALETTE = {
  main: '#5cff8a',       // adaptation: extraterrestrial green (request palette), the card / HUD colour
  green: '#5cff8a',      // adaptation
  lime: '#b8ffcc',       // adaptation: the green's hot core
  cyan: '#4ee6f0',       // adaptation
  ice: '#c8fbff',        // adaptation: the cyan's lit edge
  silver: '#b8c4cc',     // adaptation
  white: '#f4fff8',      // adaptation
  black: '#06100c',      // adaptation
  deep: '#0d3a26',       // adaptation: the green's shadow
};

// ---------------------------------------------------------------- passive: SUPERNATURAL (a real body)
export const SUPER = {
  form: 'alien.supernatural',   // adaptation: the play.forms id of the taller body
  height: 1.18,          // estimate: x standing height (observed ~276 s: 97 px vs 84 px = 1.15; "significantly taller")
  wingspan: 1.22,        // adaptation: x wingspan (Wembanyama's reach: the arms grow a little more than the height)
  hand: 1.12,            // adaptation: x hand span (long hands)
  maxHeightIn: 92,       // adaptation: the athlete schema's top of the height range
  maxWingspanIn: 100,    // adaptation: the athlete schema's top of the wingspan range
  // (shoulders, hips, feet and weight are kept as they were: the collision footprint never grows - request s.11)
};

// ---------------------------------------------------------------- C on ball: ALIEN DRIBBLE, then ALIEN SHIFT
export const DRIBBLE = {
  cooldown: 60,          // community: 60 s
  toastBall: 'Not usable without ball!',   // official (observed ~76 s)
  dur: 0.55,             // adaptation: s of the small dribble (observed ~46-60 s: low, in place, creeping)
  creep: 3,              // estimate: ft he creeps the way he steers ("very small" - never a dash)
  stunR: 5,              // estimate: ft - an opponent this close in front is briefly stunned
  stunCone: 1.1,         // adaptation: rad either side of his heading
  stun: 0.6,             // estimate: s ("briefly stuns")
  shiftWindow: 6,        // adaptation: s Alien Shift stays in C
  shiftUses: 2,          // community: "two uses" ("shift left twice, right twice, or one each")
};
export const SHIFT = {
  dur: 0.32,             // adaptation: s of the sideways shift
  len: 5.5,              // estimate: ft (observed: a short lateral hop of 1-2 body widths, plus the reach of his legs)
  ballLead: 0.4,         // adaptation: ft the loose ball lands past where he arrives (he steps into it)
  ballUp: 3.2,           // adaptation: ft/s up as the ball leaves his hand (a low bounce, not a lob)
  noCatch: 0.12,         // adaptation: s his own hands stay off the ball as he lets it go
  recover: 0.45,         // adaptation: s after the shift he may still be the one to pick it up (then it's anybody's)
  reachZ: 4.5,           // adaptation: ft - a ball this low he can scoop as he arrives (waist to the floor)
  reachPad: 0.6,         // adaptation: ft past his arm's length (the step into it)
  stunR: 3.2,            // estimate: ft - a defender this close as he goes is briefly stunned
  stun: 0.45,            // estimate: s ("can briefly stun opponents")
};

// ---------------------------------------------------------------- V on ball: DOMINANCE, then LAYUP / HOT STEP
export const DOM = {
  cooldown: 60,          // community: 60 s
  toastFar: 'Need to be closer to hoop!',  // official (observed ~96 s)
  toastClose: 'Too close to the hoop!',    // official (observed ~120 s)
  maxD: 24,              // estimate: ft (inside the arc and a step: the toast fired from about the arc)
  minD: 8,               // estimate: ft (the toast fired from inside the paint)
  grabR: 7,              // estimate: ft - the defender in front who gets "stuck" to him (observed "gets stuck to me")
  grabCone: 1.0,         // adaptation: rad
  hold: 1.1,             // adaptation: s of the back-down
  speed: 5,              // estimate: ft/s - a slow, heavy push toward the rim
  stuckGap: 2.3,         // adaptation: ft the stuck defender stays in front of him
  stopD: 7,              // adaptation: ft from the rim the push stops
  window: 4,             // adaptation: s the pair (C Layup / V Hot Step) stays up
};
export const DLAYUP = {
  toastFar: 'Need to be closer to hoop!',  // official (the Dominance band)
  toastClose: 'Too close to the hoop!',    // official ("doesn't work when u get too close", ~150 s)
  maxD: 16,              // estimate: ft
  minD: 2.5,             // estimate: ft
  approach: 0.42,        // adaptation: s of the slow approach (community "slowly moves towards the hoop")
  speed: 6,              // estimate: ft/s
  rise: 0.2,             // adaptation: s - the fast finish's rise
};
export const HOTSTEP = {
  toastFar: 'Need to be closer to hoop!',  // official (the Dominance band)
  maxD: 18,              // estimate: ft
  approach: 0.22,        // adaptation: s toward the rim before the hops
  hop1: 1.6,             // adaptation: ft forward-side of the first hop (weight transfer)
  hop2: 2.4,             // adaptation: ft of the second hop (the gather)
  hopT: 0.22,            // adaptation: s per hop
  rise: 0.24,            // adaptation: s - the dunk's rise
  hang: 0.12,            // adaptation
  // community: "normally unblockable" -> ordinary (jump) blocks refused for the move; ability blocks still count
  unblock: 2.2,          // adaptation: s the protection holds
};

// ---------------------------------------------------------------- V off ball: THE REACH (a real defensive volume)
export const REACH = {
  cooldown: 60,          // community: 60 s
  startText: 'The Reach activated.',       // official (observed toast)
  gcd: 7,                // community: "global cooldown of 7 seconds" after The Reach (a video toast once read 9 s)
  dur: 10,               // estimate: s (observed 11-13 s per sphere in an edited video)
  r: 12,                 // estimate: ft radius (observed ~15 studs; tightened so the 2v2 court stays playable)
  kinds: ['shot', 'layup', 'dunk'],         // community: shots and layups (narrator: also layups); dunks: adaptation
  pump: true,            // community: pump-fake passes inside it are knocked away; normal passes are not
  pumpSpeed: 12,         // adaptation: ft/s the deflected pump pass is knocked aside
  // the outcome: a block makes a LOOSE ball (request: "do not automatically award possession")
};

// ---------------------------------------------------------------- the Awakening: OUT OF THIS WORLD
export const AWAKEN = {
  name: 'OUT OF THIS WORLD',   // official (cinematic title)
  cine: 'alien.outOfThisWorld',   // adaptation: the live cinematic's id
  hold: 2.9,             // adaptation: s of the live cinematic (request s.11: 0-2900 ms)
  dur: 45,               // unknown: the awakened time is not documented (the Styles' common 45 s)
  requiresBall: false,   // community: "you cannot have the ball"
  line: 'This era... is mine.',   // community (the cinematic's line)
  jump: 1.08,            // unknown: "my jumps feel a little higher" (~280 s, unverified) -> pp.jump.height x1.08
};
export const ALLEY = {
  uses: 1,               // community: one use
  toastFar: 'Too far away from hoop!',     // official (observed ~340 s)
  toastBall: 'Not usable without ball!',   // official
  toastMate: "Can't use abilities right now. Teammate must have the ball!",   // official (observed ~348 s)
  toastNear: 'Must be closer to the ball!',   // official (observed ~380 s)
  maxD: 28,              // estimate: ft ("a large forward leap from the three-point line")
  minD: 10,              // adaptation: ft (closer is just a dunk)
  mateR: 34,             // estimate: ft - the teammate with the ball must be this close
  leap: 5.2,             // adaptation: ft of the leap
  hang: 0.16,            // adaptation
  endBack: 2.2,          // adaptation: ft in front of the rim where the leap ends
  passSpeed: 52,         // adaptation: ft/s of the teammate's alley pass
  passLead: 0.5,         // adaptation: s after takeoff the pass leaves (it meets him near the apex)
  catchR: 3,             // estimate: ft - his hands in the air
};
export const POSTER = {
  uses: 1,               // community: one use
  toastSide: 'Only usable on the opponent\'s side!',   // adaptation (community: "anywhere on the opponent's side")
  toastBall: 'Not usable without ball!',   // official (the Alley's toast; the wiki: "with the ball")
  speed: 44,             // adaptation: ft/s of the drive
  launchD: 6.5,          // adaptation: ft from the rim where he rises
  victimR: 16,           // adaptation: ft - the defender (between him and the rim, or nearest the rim) he rises over
  rise: 0.3,             // adaptation: s - a big rise
  hang: 0.22,            // adaptation
  victimTier: 'medium',  // adaptation: the defender under the dunk is put down (a controlled ragdoll)
  quake: 9,              // adaptation: ft - other opponents this close to the rim stagger (a light ragdoll)
};

// ---------------------------------------------------------------- T: Zone EXTRATERRESTRIAL
export const ZONE = {
  dur: 18,               // unknown: no Zone length documented (the Zones' common 18 s)
  blockR: 1.3,           // unknown: "bigger block hitbox" -> parity block.r x1.3
  blockTime: 1.25,       // unknown: "block time is longer" -> parity block.active.to x1.25
  steal: 1.35,           // unknown: "steal range significantly increased" -> parity steal.range x1.35
  jump: 1.15,            // unknown: "increased jump height" -> parity jump.height x1.15
  range: 1.15,           // unknown: "increased shooting range" -> parity shoot.range.three / max x1.15
};
