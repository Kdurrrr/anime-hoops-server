// RUBBERMAN - every number of the Style in one place (request 12 §13; docs/anime/rubberman.md). Units: feet, seconds
// (sim time), ft/s, radians. Each value carries one evidence tag (STYLES3-PLAN "Ground rules"):
//   official    the game showed it as text (a toast, a tile, a counter)       observed   frames looked at (stage 2)
//   community   a wiki / guide / narrator / caption                           estimate   a derivation (method given)
//   unknown     no source settles it: a provisional placeholder               adaptation an original top-down choice
// Research: docs/research/bbz-styles4-rubberman.md (the UltraHands showcase LddVw9coBIU watched as contact sheets of one
// frame per 4 s plus 1-2 fps strips of the toasts: "rub" below; rblxguide's page, a mirror of the Fandom wiki). The
// request's palette, VFX and the Liberation timeline are art direction (adaptation).
export const ID = 'rubberman';

// the frozen ids (docs/anime/STYLES4-P2.md "Frozen ids")
export const IDS = {
  gearSwitch: 'rubberman.gearSwitch', gumBlock: 'rubberman.gumBlock', observe: 'rubberman.observe', gumSlap: 'rubberman.gumSlap',
  undeterminedShot: 'rubberman.undeterminedShot', liberationDribble: 'rubberman.liberationDribble', drums: 'rubberman.drums',
  zone: 'rubberman.rubber', awaken: 'rubberman.awaken', cine: 'rubberman.liberation',
};

// ---------------------------------------------------------------- identity (request §13 palette)
export const PALETTE = {
  main: '#E8323C',        // adaptation: request §13 warm red
  red: '#E8323C',         // adaptation: warm red
  gold: '#FFB43C',        // adaptation: golden orange
  white: '#FFF8EE',       // adaptation: white
  lavender: '#C9B8F0',    // adaptation: pale lavender (shades the white cloud shapes)
  charcoal: '#1E1A22',    // adaptation: dark charcoal
  deep: '#8A1420',        // adaptation: a dark red step for the ramps (the defensive gear's pulse)
  awaken: '#FFF8EE', zone: '#FFB43C',
};

// ---------------------------------------------------------------- refusal / state toasts
export const TOAST = {
  offense: "You've swapped gears, new gear: Offensive",   // official (rub 2:32)
  defense: "You've swapped gears, new gear: Defensive",   // adaptation: the defensive twin of the official toast
  tooFar: 'The ball is too far away!',                    // official (rub 1:40-1:44, Gum Block)
  onPlayer: 'The ball must not be on a player!',          // official (rub 1:44-1:48, Gum Block)
  enemyShot: 'Ball must have been shot by an enemy player!', // official (rub 1:56, Gum Block)
  wrongSide: 'Wrong side of court!',                      // official (rub 1:48, Gum Block)
  observe: 'Auto dribble activated for 4 seconds',        // official (rub 2:36, 2:52)
  hoopFar: 'You are too far away from the hoop!',         // official (rub 3:04, Undetermined Shot)
  green: 'Press ability again when green!',               // official (rub 4:17, 4:28)
  late: 'Too late!',                                      // official (rub 4:16-4:18)
  early: 'Too early!',                                    // official (rub 4:36)
  noBall: 'Not usable without ball!',                     // official (rub 4:22, Liberation Dribble)
  drumsFar: 'Too far away from hoop!',                    // official (rub 6:16, DRUMS OF BASKETBALL)
  drumsBall: 'An enemy must have the ball near you!',     // adaptation: no refusal of the reference was readable
  slapReady: 'Gum Slap ability ready!',                   // official (rub 6:40)
};

// ---------------------------------------------------------------- C: GEAR SWITCH (the two gears)
export const GEAR = {
  cooldown: 15,           // community (rblxguide 15 s, both ways)
  start: 'defense',       // observed: the HUD shows Gear Switch / Gum Block / Gum Slap after the spin (rub 0:56-1:16)
  shift: 0.3,             // adaptation: s - the posture change (energy compresses, the stance turns over)
  // the gears' slot maps: V and B hold one move of the gear (rblxguide; observed HUD "Gear Switch / Observe / ..." 2:36)
};

// ---------------------------------------------------------------- V (defense): GUM BLOCK
export const BLOCK = {
  cooldown: 60,           // community (rblxguide 60 s)
  range: 36,              // estimate: ft - "long range" (rblxguide); "The ball is too far away!" with the ball past
                          //   the far three-point line (rub 1:40), a catch from about the arc worked (rub 1:56)
  wind: 0.12,             // adaptation: s - the shoulder rotates back (anticipation)
  extend: 120,            // adaptation: ft/s - the arm's tip
  reachMax: 0.5,          // adaptation: s the tip may take to reach the ball (a 36 ft reach at 120 ft/s is 0.3 s)
  pullSpeed: 34,          // adaptation: ft/s - the ball comes back with the hand
  pullMin: 0.28,          // adaptation: s - the shortest way back (a ball right in front of him)
  pullMax: 0.7,           // adaptation: s - the window for the ball to reach his hands (else it is anybody's)
  catchR: 3.4,            // adaptation: ft - his catch volume round the body on the way back
  handZ: 4.2,             // adaptation: ft - where the ball is thrown back to (chest height)
  recover: 0.18,          // adaptation: s
  // no protection at all: the ball is stealable the moment it is in his hands, and on its way back anybody can take it
  protect: [],            // community (rblxguide "can be stolen mid-animation")
};

// ---------------------------------------------------------------- B (defense): GUM SLAP
export const SLAP = {
  cooldown: 60,           // community (rblxguide 60 s)
  range: 15,              // estimate: ft - the slap reached a holder about two body lengths away (rub 2:00-2:12)
  cone: 0.7,              // adaptation: rad - half-angle of the swipe round his aim
  twist: 0.14,            // adaptation: s - the torso rotates
  swipe: 0.2,             // adaptation: s - the arm goes out along its curve
  snap: 0.22,             // adaptation: s - the snap back
  extend: 110,            // adaptation: ft/s
  knock: 13,              // adaptation: ft/s - the ball knocked loose along the swipe
  knockUp: 6,             // adaptation: ft/s
  // community (rblxguide "can be dribbled past"): dribble frames dodge it (no ankle: he is a body length away);
  // i-frames refuse it; it never grants possession (request §13 "Do not automatically grant possession")
};

// ---------------------------------------------------------------- V (offense): OBSERVE
export const OBSERVE = {
  cooldown: 60,           // community (rblxguide 60 s)
  ready: 0.1,             // adaptation: s - the calm stance
  dur: 4,                 // official (the toast "Auto dribble activated for 4 seconds")
  watch: 9,               // adaptation: ft - a steal started within this is answered by the dodge
  gap: 0.3,               // adaptation: s - one dodge animation at a time (the protection itself never gaps:
                          //   caption "makes u invincible against steals for 4 seconds", rub 2:40)
  window: 0.45,           // adaptation: s - each dodge's dribble frames (inside the 4 s window that covers it all)
};

// ---------------------------------------------------------------- B (offense): UNDETERMINED SHOT
export const USHOT = {
  cooldown: 60,           // community (rblxguide 60 s)
  maxD: 42,               // estimate: ft from the rim - "on the opponent's half only" (rblxguide): half court is
                          //   ~41.75 ft from the rim; "You are too far away from the hoop!" past it (rub 3:04)
  gather: 0.15,           // adaptation: s
  tossVz: 24,             // adaptation: ft/s - the toss straight up (from the dribble hand, ~9 ft up: over his head)
  tossFwd: 1.2,           // adaptation: ft/s - it leans toward the rim
  catchZMin: 6.8,         // adaptation: ft - the punch meets the ball above his head on its way up (no fake ball:
  catchZMax: 14,          //   the real ball is struck where it is)
  catchR: 5,              // adaptation: ft - the stretched arm reaches round him
  strikeDelay: 0.26,      // adaptation: s after the toss before the fist can meet it (the arm pulls back first)
  window: 0.9,            // adaptation: s - the toss's catch window (a ball he never meets is loose for anybody)
  entrySlope: 0.85,       // adaptation: the arc that drops clean on the engine's rim (as Ghost's twin; 0.34 and 0.6 met the front rim)
  flightMin: 0.5,         // adaptation: s
  // community: "blockable early" (rblxguide) - the struck ball is an ordinary shot with no block protection; it
  // leaves from his hands' height, so a defender in front of him can block it in its first moments
  // observed: 0-0 -> 3-0 from beyond the arc (rub 2:44-2:56): the points are the spot's (2 or 3), as any shot
};

// ---------------------------------------------------------------- G: LIBERATION
export const AWAKEN = {
  name: 'LIBERATION',     // community (rblxguide "Liberation")
  dur: 60,                // unknown: the framework's Awakening length (as the other Styles)
  hold: 2.9,              // adaptation: s - the room's hold = the live cinematic's length (request timeline 0-2900 ms)
};

// ---------------------------------------------------------------- C (awakened): LIBERATION DRIBBLE
export const LIB = {
  cooldown: 120,          // community (rblxguide "120 seconds")
  tries: 4,               // community (rblxguide "Grants Four Tries (Cancels when failing)")
  // the four timing rings: a ring closes on him and turns green - "Press ability again when green!" (official). The
  // reference's four rings came within about 2-3 s of the first press (rub 4:16-4:18 one ring a second at most)
  beats: [0.85, 1.5, 2.15, 2.8],   // estimate: s after the first press
  early: 0.12,            // estimate: s - the green shows for ~a quarter second (rub 4:28, one 2 fps frame)
  late: 0.14,             // estimate: s
  perfect: 0.05,          // adaptation: s
  stun: 2.5,              // unknown: s - "it stuns everyone" / "everyone on the field gets down" (captions rub 4:24-4:32)
  burst: 0.55,            // adaptation: s - feet planted, the energy compresses, the wave goes out
  beatGuard: 0.4,         // adaptation: s of dribble frames after each good press (each stage is a real dribble)
  // the AI's odds per ring by the driver's difficulty (the challenge's seeded 'skill' policy): never guaranteed
  aiHit: { easy: 0.62, normal: 0.8, hard: 0.9, custom: 0.8 },   // adaptation
};

// ---------------------------------------------------------------- V (awakened): DRUMS OF BASKETBALL
export const DRUMS = {
  uses: 1,                // community (rblxguide 'One use')
  pts: 3,                 // community (rblxguide "dunk for 3 points"; request §13 "Register three points exactly
                          //   once"). The Aug 2025 showcase scored +2 on two of them (13 -> 15 -> 17, rub 6:20-6:56):
                          //   the request and the guide win (the showcase is older than the 3-point rule)
  maxD: 44,               // estimate: ft from the rim - "usable from half court" (rblxguide), "Only from half field"
                          //   (caption rub 6:20) with "Too far away from hoop!" (official) past it
  grab: 26,               // estimate: ft - the arm took the ball off a holder a few strides away (rub 6:00, 6:24)
  reach: 0.3,             // adaptation: s - the arm out to the ball
  extend: 130,            // adaptation: ft/s
  windup: 0.16,           // adaptation: s - the ball comes back, he turns to the glass
  throwT: 0.1,            // adaptation: s
  aimZ: 12,               // estimate: ft - the glass face above the rim (board 9.5-13.5 ft)
  speed: 36,              // adaptation: ft/s of the throw at the glass
  catchZ: 10.2,           // estimate: ft - the rebound is met just above rim height
  leap: 6,                // adaptation: ft - his rise for the catch (the elastic body reaches the rest)
  catchZMin: 2.5,         // estimate: ft above his feet
  catchZMax: 10,          // adaptation: ft - his stretched arms
  catchR: 4.2,            // adaptation: ft
  window: 2.6,            // adaptation: s the toss waits for his catch before the ball is anybody's
  runSpeed: 34,           // adaptation: ft/s - the exaggerated elastic advance
  airMax: 30,             // adaptation: ft/s of the steering in the air
  dunkRise: 0.24,         // adaptation: s from the catch to the slam
  hang: 0.22,             // adaptation: s
  blastR: 8,              // adaptation: ft - the slam's shockwave ragdolls opponents this close to his landing
};

// ---------------------------------------------------------------- T: Zone RUBBER
export const ZONE = {
  dur: 20,                // unknown: the framework's Zone length (as the other Styles)
  ankleImmune: true,      // community (rblxguide "Cannot be ankle broken"; caption rub 7:24)
  stunR: 12,              // estimate: ft from the fallen player - "stuns a nearby enemy" (rblxguide)
  stun: 1.5,              // unknown: s
  gap: 1,                 // adaptation: s - one extra stun per second at most (no chain: a stun is not an ankle break)
};

// ---------------------------------------------------------------- statuses
export const STATUS = { zoneImmune: 'rubberman.rubber.immune', zoneStun: 'rubberman.rubber.stun', libStun: 'rubberman.liberation.stun', drumsBlast: 'rubberman.drums.blast' };
