// FETCH - every number of the Style in one place (request 11 §13; docs/anime/fetch.md). Units: feet, seconds (sim
// time), ft/s, radians. Each value carries one evidence tag (STYLES3-PLAN "Ground rules"):
//   official    the game showed it as text                     observed   frames / narration looked at (research file)
//   community   a wiki / guide (rblxguide fetch)               estimate   a derivation (method given)
//   unknown     no source settles it: a provisional placeholder           adaptation an original top-down choice
// Evidence: docs/research/bbz-styles4-fetch.md. Reference: rblxguide: C Dive 55 s (a loose ball within jump height,
// not guaranteed), V Floater 45 s (a euro-step, high-arcing floater; the ball, inside the paint, blockable, 2 pts),
// Awakening APEX PREDATOR (G, must hold the ball) -> awakened C Catch (one use: dives after an opponent's shot or
// pass and intercepts it). No Zone.
// Scale: a sprint is 15 ft/s, a body ~2 ft across, standing reach ~8.1 ft (pp d.standReach), parity block.r 3 ft.
export const ID = 'fetch';

// ---------------------------------------------------------------- identity (request §13 "Proposed palette")
export const PALETTE = {
  main: '#2F8A4A',        // adaptation: dark green (request; the reference Awakening reads red-black - observed, research §2)
  forest: '#4E7A5A',      // adaptation: desaturated forest green
  pale: '#D8F5DC',        // adaptation: pale green-white (impact highlights)
  core: '#F4FFF4',        // adaptation: the hottest core
  deep: '#14381F',        // adaptation: the darkest green
  black: '#070D09',       // adaptation: black (the predator's shadow)
  ink: '#030604',         // adaptation: the darkest shade (the impact frame)
};

// ---------------------------------------------------------------- C: DIVE (no ball)
export const DIVE = {
  cooldown: 55,           // community: 55 s (rblxguide)
  noBall: 'Ball must have been just blocked or just missed',   // observed: the toast as read aloud (36OohJUiGvA 12:22-12:27)
  // which balls: a loose ball (a miss off the rim, a block, a knock-away, a fumble - never one in a player's hands or
  // still in a shot's or a pass's flight) inside `seek`; an unreachable one (too high, too far) is a whiff, not a refusal
  seek: 26,               // estimate: ft - the farthest ball worth a dive (the dive's reach + what it covers rolling)
  crouch: 0.12,           // adaptation: s the torso drops and the legs load
  speed: 25,              // estimate: ft/s of the dive (a little under 2x a sprint: a lunge, not a dash)
  maxDur: 0.62,           // estimate: s at most in the air -> ~15.5 ft
  lift: 0.32,             // adaptation: s of the airborne arc's half (a low, flat dive: apex ~1.6 ft)
  turnRate: 3.5,          // adaptation: rad/s the dive can bend toward the ball (it reads the bounce a little)
  seg: 0.05,              // adaptation: s between the re-aims
  capture: 1.8,           // estimate: ft - the outstretched hands' radius around the reach point ahead of the body
  handAhead: 1.4,         // estimate: ft the reach point leads the body's centre (arms out in front)
  hop: 1.8,               // estimate: ft the dive adds to his standing reach ("within jump height", community)
  roll: 0.3,              // adaptation: s of the roll on the floor after the dive (rolls with the momentum)
  rollSlide: 0.45,        // adaptation: share of the dive's speed the roll keeps
  recover: 0.2,           // adaptation: s back on his feet (a dive costs him: no steal, no block while down)
  margin: 1.2,            // adaptation: ft the dive stays inside the legal court
  // "jumping during a Dive can alter the movement" (request): no reference shows it - not built (research §3)
};

// ---------------------------------------------------------------- V: FLOATER (ball)
export const FLOATER = {
  cooldown: 45,           // community: 45 s
  notPaint: 'Must be in the paint!',   // adaptation (community: "must be inside the paint")
  // the euro: a step toward one side, then a long step back across (the ball moves to the finishing hand), a short
  // rise and a high soft release
  step1: 0.2,             // adaptation: s of the first step (the sell)
  step1Dist: 2.6,         // adaptation: ft (forward-left or forward-right, toward the rim)
  step1Ang: 0.75,         // adaptation: rad off the line to the rim
  step2: 0.22,            // adaptation: s of the second step (the lateral change)
  step2Dist: 3.2,         // adaptation: ft
  step2Ang: 1.05,         // adaptation: rad off the line, the other side
  rise: 0.24,             // adaptation: s of the short jump to the release (the apex at its end)
  follow: 0.3,            // adaptation: s of the landing
  relZ: 7.4,              // adaptation: ft - the release height above his feet (one hand, high)
  arc: 1.25,              // estimate: x the ordinary flight time for the distance -> a noticeably high arc (from 8 ft
                          //   the apex is ~19 ft, an ordinary jumper's ~15.5 ft)
  arcMin: 1.3,            // adaptation: s at least (a floater from 5 ft still hangs)
  assist: 0.35,           // adaptation: share of the miss chance forgiven (a practised touch shot; still a shot)
  blockFrom: 'step2',     // observed: "block after the first step" (DtMOXWilAh0 0:47-1:04)
  blockFlight: 0.3,       // adaptation: share of the flight the rising ball is still blockable (it goes up high)
  pts: 2,                 // community: "scores 2"
  follow2: 2.4,           // adaptation: s the freed run follows the shot to its judgment
};

// ---------------------------------------------------------------- Awakening: APEX PREDATOR
export const AWAKEN = {
  name: 'APEX PREDATOR',      // community (rblxguide)
  cine: 'fetch.apexPredator', // the live cinematic's id (live.js) and the room's hold name
  hold: 3.4,              // adaptation: s the room holds for it (= the live script's dur)
  requiresBall: true,     // community: "Must hold the ball to awaken"
  dur: 60,                // unknown: as the other Styles (the framework's awakened window)
  endOnSpent: true,       // adaptation: the Awakening ends once Catch is spent
  line: 'HE IS..HIM.',    // community: the in-game blurb's last words, as quoted
};

// ---------------------------------------------------------------- awakened C: CATCH (no ball)
export const CATCH = {
  openWindow: 1,             // adaptation (request 14 §16 F-D): s - pressed before the shot: the catch waits for it; it expires by the whiff rule
  uses: 1,                // community: "One use"
  noShot: 'Ball must have been just shot by enemy player',   // observed: the toast as read aloud (36OohJUiGvA 22:33-22:39)
  // what it takes: an opponent's shot still in its flight (unjudged) or a pass in the air, met on its path within the
  // dive's reach; "catches any shot or pass" (community) - the reach is generous, never unlimited
  range: 30,              // estimate: ft - the farthest ball in the air it reads
  plant: 0.08,            // adaptation: s of the acquisition (the targeting streak)
  speed: 30,              // estimate: ft/s of the dive (the fastest thing he does)
  maxDur: 0.8,            // estimate: s at most in the air -> 24 ft
  horizon: 0.9,           // adaptation: s of the ball's future path searched for the meeting point (plant + the dive)
  capture: 2.2,           // estimate: ft - the hands' radius (a full-stretch dive)
  hop: 8,                 // adaptation: ft above his standing reach (a full leaping dive) -> ~16 ft for a 8.1 ft reach:
                          //   a jumper's early rise and its fall at the rim are in reach, its apex is not
  leapMax: 4.5,           // adaptation: ft the body itself leaves the floor at most (the arms do the rest)
  roll: 0.32,             // adaptation: s of the roll after it
  recover: 0.22,          // adaptation: s back up
  margin: 1.2,            // adaptation
};

// ---------------------------------------------------------------- rng streams / dev forces / status ids
export const RNG = { floater: 'fetch.floater.roll' };       // the floater's make / miss (its own seeded stream)
export const FORCE = { floater: 'fetch.floater.roll' };     // dev / tests: layer.rng.force(p, key, 'make' | 'miss')
export const STATUS = { down: 'fetch.dive.down' };
