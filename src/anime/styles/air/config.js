// AIR - every number of the Style in one place (request 13 section 8; docs/anime/air.md; evidence:
// docs/research/bbz-styles4-air.md). Units: feet, seconds (sim time), ft/s, radians. Each value carries one tag:
//   official   shown in the game (a toast, a tile)        observed   frames looked at (the research file's timestamps)
//   community  the wiki / guide / a narrator              estimate   a derivation (method given)
//   unknown    no source settles it: a placeholder         adaptation an original top-down choice (the request's VFX
//                                                                    timelines and palettes are art direction: adaptation)
// Reference: Basketball: Zero "Air" (Limited, King vs Air event 2025-11-22). C Fadeaway; V Air Dribble (on ball) / Air
// Freeze (off ball); awakening THE CHAMPION. -> C Flying Dunk, V as before, B Trophy; Zone Flight (observed tiles).
// Scale: a run is 15 ft/s, the rim 10 ft up, the arc 23.75 ft, a body about 2 ft across (D), hand reach 8.5 ft.

export const ID = 'air';

// ---------------------------------------------------------------- identity (request s.8 "Visual identity")
export const PALETTE = {
  main: '#e32948',       // adaptation: crimson (request palette), the card / HUD colour
  crimson: '#e32948',    // adaptation
  white: '#f8f8ff',      // adaptation
  charcoal: '#15161d',   // adaptation
  gold: '#e7c369',       // adaptation: metallic gold
  deep: '#7a0f24',       // adaptation: the crimson's shadow
  pink: '#ff9fb0',       // adaptation: the hot edge of a crimson ribbon
};

// every Air move locks his other moves for a while (B:Z's global cooldown; play.js globalCooldown)
export const GCD = {
  dur: 5,                // estimate: 5 s (the owner's stage-3 brief: "Air 5 s"); not read on the showcase's HUD
};

// ---------------------------------------------------------------- C: FADEAWAY (on ball)
export const FADE = {
  cooldown: 60,          // community: 60 s (wiki)
  maxD: 42,              // community "usable from half court": ft from the rim to the half-court line (94 / 2 - 5.25)
  toast: 'Too far away from hoop!',   // adaptation: the shared B:Z wording for an out-of-range shot (no Air toast found)
  fake: 0.16,            // adaptation: the fake pass (request timeline 0-120 ms, a little longer to read top-down)
  plant: 0.12,           // adaptation: the leading foot plants (request 120-250 ms)
  fakeLen: 1.1,          // adaptation: ft the ball is shown toward the fake pass side
  stepBack: 1.2,         // adaptation: ft of the gather step back before the jump
  stunR: 7,              // estimate: ft - "stuns one nearby opponent once you turn" (a defender in arm's reach + a step)
  stun: 1.0,             // unknown: the stun length is not documented; 1 s
  stunCone: 1.6,         // adaptation: rad half-angle in front of Air (the man guarding him, not one behind his back)
  // the shot: the universal jump shot with a BACK fade (the shoot module's own backward drift and fade block factor),
  // the miss chances forgiven (narration "automatic three-pointer"); blockable (community: "blockable")
  assist: 1,             // community (narration): an automatic make unless blocked
  sureDur: 1.6,          // adaptation: s the assist status lives (prep + rise)
  shotMax: 2.2,          // adaptation: s the ability waits for the shot to leave
};

// ---------------------------------------------------------------- V on ball: AIR DRIBBLE
export const DRIBBLE = {
  cooldown: 65,          // community: 65 s (wiki)
  step: 0.14,            // adaptation: each side step (request: "rapid side steps")
  stepLen: 2.2,          // adaptation: ft of the first side step (the second crosses back twice as far)
  plant: 0.08,           // adaptation: the feet plant again before the dash
  dash: 0.3,             // adaptation: s of the final directional dash
  dashLen: 11,           // estimate: ft (observed ~2-3 body widths of after-images, then a dash "left or right")
  dashFwd: 0.35,         // adaptation: the dash's forward share (mostly sideways, a little toward the rim)
  stunR: 6,              // estimate: ft - the nearby opponent the steps ankle-break ("breaking ankles without even moving forward")
  margin: 1.2,           // adaptation: ft kept from the court edge
};

// ---------------------------------------------------------------- V off ball: AIR FREEZE
export const FREEZE = {
  openWindow: 0.8,           // adaptation (request 14 §16 F-D): s - pressed before the shot: the freeze waits for it; it expires by the whiff rule
  cooldown: 65,          // community: 65 s (wiki)
  toast: 'Ball must just have been shot by an enemy player!',   // observed (4GdDyxQiupY ~0:14-0:18 subtitle)
  fresh: 1.0,            // estimate: s after the release a shot still counts as "just shot"
  range: 24,             // unknown: no range is documented; ft from Air to the ball (a shooter he could contest)
  acquire: 0.35,         // adaptation: a press just before the release waits this long for the shot
  freeze: 0.32,          // adaptation: s of the frozen beat (the ball pinned, the shooter frozen) before the leap
  handReach: 8.5,        // = parity body.reachStanding: the hand above the feet
  maxLeap: 7.5,          // estimate: ft - the highest leap (a ball higher than reach + this is out of his reach)
  minLeap: 1.5,          // adaptation: ft
  touchR: 2.6,           // estimate: ft between the hand and the ball for the contact (hands + ball)
  airMax: 1.4,           // adaptation: s the air phase may last
  slam: 24,              // adaptation: ft/s of the slammed ball along Air's facing
  slamDown: -12,         // adaptation: ft/s down ("the basketball is driven downward")
  shooterStun: 1.0,      // unknown: "stuns the blocked opponent" (community); 1 s
  land: 0.2,             // adaptation
  flySpeed: 40,          // adaptation: ft/s - the fastest drift of the leap at the ball (a ball much further is out of reach)
};

// ---------------------------------------------------------------- the Awakening: THE CHAMPION
export const AWAKEN = {
  name: 'THE CHAMPION',  // official (cinematic title "The Champion.")
  cine: 'air.champion',  // adaptation: the live cinematic's id
  hold: 2.8,             // adaptation: s of the live cinematic (request 0-2800 ms)
  dur: 45,               // unknown: the awakened time is not documented (the Styles' common 45 s)
  requiresBall: true,    // community: "you must have the ball"
  line: 'Ladies and gentlemen... AIR!',   // observed (announcer subtitle, shortened)
};

// ---------------------------------------------------------------- awakened C: FLYING DUNK (one use)
export const FLYING = {
  uses: 1,               // community
  // own variant (community: "must have the ball"; the teammate's brick is scripted inside the B:Z cutscene): from the
  // free-throw-line region a long gliding takeoff to the rim; putback variant (request: a REAL missed shot of a
  // teammate): his hands catch the actual rebound in the air and slam it
  minD: 8,               // estimate: ft from the rim (inside this the leap has no glide; the free-throw line is 15 ft) (request 14: widened - an estimate band, not the reference)
  maxD: 26,              // estimate: ft - the free-throw line (15) plus the elbows / a long stride (request 14: widened - an estimate band, not the reference)
  toast: 'Must be near the free-throw line!',   // adaptation
  gather: 0.24,          // adaptation: the power first step and the plant
  rise: 0.78,            // adaptation: s of the flight to the rim (a long glide, request "convincing vertical separation")
  hang: 0.26,            // adaptation: the reach at the rim
  pts: 3,                // observed (subtitle "miraculous putback dunk for 3"): a special scoring transaction
  putR: 20,              // estimate: ft from Air to a teammate's missed ball for the putback variant
  putWindow: 2.2,        // adaptation: s after the miss the rebound counts
  catchZMin: 3, catchZMax: 10, catchR: 3,   // estimate: the hands in the air (as STAR's catch volume)
  leap: 6,               // adaptation: ft of the putback leap
  airMax: 24,            // adaptation: ft/s of horizontal drift in the putback leap
  minBallZ: 3.5,         // adaptation: ft - a rebound lower than this is a ground ball (no putback)
  belowRim: 0.4,         // adaptation: ft under the rim a falling shot must be to count as missed (before the world judges it)
  offRim: 1.3,           // adaptation: ft from the rim centre (rim radius 0.75 + the ball) - outside it the ball can't drop in
};

// ---------------------------------------------------------------- awakened B: TROPHY (one use)
export const TROPHY = {
  uses: 1,               // community
  range: 11,             // estimate: ft (observed: the target 1-2 body lengths in front of Air)
  toastSide: 'Opponent must be on your side of the court!',   // community ("opponent must be on your side")
  toastNone: 'Ball must be on an enemy player!',   // adaptation (B:Z's wording on King's Turnover)
  toastFar: 'Too far away!',   // adaptation
  show: 0.5,             // adaptation: s - Air produces the trophy
  reach: 0.45,           // adaptation: s - the opponent reaches for it (frozen in the reservation)
  take: 0.3,             // adaptation: s - the dodge and the take
};

// ---------------------------------------------------------------- T: Zone FLIGHT
export const FLIGHT = {
  dur: 18,               // unknown: no Zone length documented (the Zones' common 18 s)
  // unknown: "much harder to block when moving backwards" (community) -> ordinary jump blocks refused for that shot
  // (fade.blockMul is a global parity value, not per player, so the shot is opened to ability blocks only)
  fadeProt: 1.2,         // adaptation: s the ordinary-block protection lasts from the press (covers prep + release)
  backSpeed: 4,          // adaptation: ft/s away from the rim at the press that counts as a backward shot
  dunkRange: 1.6,        // unknown: "significantly increased dunk range" -> parity dunk.maxD x1.6 (14 -> 22.4 ft)
  // "immune to ankle breaks" (community): ability and failed-steal ankle breaks are refused while it lasts
};

