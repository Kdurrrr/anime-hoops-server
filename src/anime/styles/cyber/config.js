// CYBER - every number of the Style in one place (request 12 §10; docs/anime/cyber.md). Units: feet, seconds (sim
// time), ft/s, radians, percent for the Psycho meter. Each value carries one evidence tag (STYLES3-PLAN "Ground rules"):
//   official    the game showed it as text (a toast, a tile, a counter)       observed   frames looked at
//   community   a wiki / guide / narrator / caption                           estimate   a derivation (method given)
//   unknown     no source settles it: a provisional placeholder               adaptation an original top-down choice
// Research: docs/research/bbz-styles4-cyber.md (one captioned showcase, YQOKw73obDI, watched as contact sheets of one
// frame per 3 s: "cy" below; rblxguide's page, a mirror of the Fandom wiki). The request's palette, VFX and the
// cinematic timeline are art direction (adaptation).
export const ID = 'cyber';

// the frozen ids (docs/anime/STYLES4-P2.md "Frozen ids")
export const IDS = {
  implant: 'cyber.implant', projectile: 'cyber.projectile', dashThrough: 'cyber.dashThrough', tryMe: 'cyber.tryMe', mine: 'cyber.mine',
  theMoon: 'cyber.theMoon', hyperthought: 'cyber.hyperthought', zone: 'cyber.shock', awaken: 'cyber.awaken', cine: 'cyber.bigLeagues',
};
// the four implants (request §10 "State architecture"): each tracked on its own
export const LIMBS = ['armL', 'armR', 'legL', 'legR'];
export const isArm = (k) => k === 'armL' || k === 'armR';

// ---------------------------------------------------------------- identity (request §10 palette; cyan and yellow lead)
export const PALETTE = {
  main: '#27F2FF',        // adaptation: request §10 neon cyan
  cyan: '#27F2FF',
  yellow: '#EDFF42',      // adaptation: electric yellow
  magenta: '#FF39B8',     // adaptation: digital magenta (the RGB split only)
  graphite: '#141923',    // adaptation: dark graphite (the implant plates)
  white: '#E8FCFF',       // adaptation: white energy core
  steel: '#3A4A5C',       // adaptation: a lighter graphite step for the plates' edge
  red: '#FF4A4A',         // adaptation: the Psycho warning (cy 2:31-2:37 shows a red warning line)
  awaken: '#EDFF42', zone: '#27F2FF',
};

// ---------------------------------------------------------------- toasts
export const TOAST = {
  noBall: 'You must not have the ball!',                          // official (cy 1:33, Implant with the ball)
  newAbility: 'You have recieved a new ability: ',                 // official (cy 1:36, the game's spelling) + the move
  shootUp: 'You have recieved increased shooting speed!',          // official (cy 1:39)
  speedUp: 'You have recieved a speed boost!',                    // official (cy 2:33)
  allIn: 'All implants installed!',                                // adaptation: the fifth Implant adds Psycho only
  needArm: 'Needs an arm implant!',                                // adaptation: Projectile comes with an arm implant
  needLeg: 'Needs a leg implant!',                                 // adaptation: Dash Through comes with a leg implant
  tooFar: 'You are too far away from the hoop!',                   // adaptation: the game's shared shot toast
  tryMe: 'Make enemy player steal the ball!',                      // official (cy 3:57)
  tryFail: 'Failed to get attacked..',                             // official (cy 4:05)
  mineClose: 'An enemy player with the ball must be close to you!', // official (cy 5:24)
  wrongSide: 'Wrong side of court!',                               // official (cy 5:18, Mine)
  awakenBall: 'Must not have ball for at least 2 seconds to awaken', // official (cy 6:27)
  psycho: 'PSYCHO BAR LIMIT REACHED',                              // observed (cy 2:31, red line, partly readable)
  crash: 'PSYCHO CRASH',                                           // adaptation: the exhaustion's own line
  notAwake: 'not awakened',                                        // adaptation: request §10 / STYLES4-P2 cross-part rule
};

// ---------------------------------------------------------------- the Psycho meter (p.anime.cyber.psycho, 0..100)
export const PSY = {
  max: 100,               // official ("PSYCHO BAR 0%" ... "PSYCHO BAR 90%", cy 1:30-2:21)
  gain: 15,               // estimate: every Cyber move he starts adds it (cy: 0 -> 15 after the first Implant; 60 and
                          //   90 a few moves later; "a psycho bar that fills up when using moves", caption cy 2:12)
  burst: 6,               // estimate: s of the Psycho burst at 100 (cy 2:31-2:37: the green screen, two sheets)
  run: 1.3,               // estimate: x run - "a quick overall stat boost that's super strong" (official tooltip, cy 2:43)
  ballRun: 1.3,           // estimate: x on-ball run
  prep: 0.75,             // estimate: x shot prep
  release: 0.8,           // estimate: x shot release
  dribble: 1.25,          // estimate: x dribble speed
  stun: 5,                // community (rblxguide: "stunned for 5 seconds"; cy 2:39-2:45 the blurred screen)
  warn: 1.5,              // adaptation: s before the crash the warning shows
};

// ---------------------------------------------------------------- C: IMPLANTS
export const IMPLANT = {
  cooldown: 40,           // community (rblxguide 40 s)
  brace: 0.3,             // adaptation: s - he braces, the camera-side scan starts
  scan: 0.7,              // adaptation: s - the scan lines travel over the limb, fragments assemble
  attach: 0.2,            // adaptation: s - the cyan-white flash at the attachment point
  stand: 0.25,            // adaptation: s - back to his stance
  armPrep: 0.88,          // estimate: x shot prep per arm implant ("increased shooting speed", official), max 2
  armRelease: 0.9,        // estimate: x shot release per arm implant
  legRun: 1.06,           // estimate: x run per leg implant ("a speed boost", official), max 2
  legBallRun: 1.06,       // estimate: x on-ball run per leg implant
};

// ---------------------------------------------------------------- V (on ball): PROJECTILE
export const PROJ = {
  cooldown: 40,           // community (rblxguide 40 s; shared with Dash Through: "exclusive")
  minD: 0,                // adaptation: ft from the rim (request 14: our own "too close" removed - the projectile works anywhere in range)
  maxD: 50,               // estimate: ft - "fires the ball into the hoop from about half court" (rblxguide): 47 ft + a step
  gather: 0.22,           // adaptation: s - the ball to the augmented arm
  charge: 0.35,           // adaptation: s - the arm forward, the energy at the hand, the torso braced
  fire: 0.05,             // adaptation: s
  recoil: 0.25,           // adaptation: s
  relZ: 6.2,              // adaptation: ft - the launch point at the forward hand
  entrySlope: 0.7,        // adaptation: a flatter, faster arc than a jumper (Rubberman's probe: below ~0.6 meets the rim)
  flightMin: 0.55,        // adaptation: s
};

// ---------------------------------------------------------------- V (off ball): DASH THROUGH
export const DASH = {
  cooldown: 40,           // community (rblxguide 40 s; shared with Projectile)
  dist: 42,               // estimate: ft - "half a court's distance" (rblxguide): the court is ~94 ft
  crouch: 0.16,           // adaptation: s - the sprinter's pose
  dur: 0.42,              // estimate: s - one blink across in the showcase (cy 1:45, one sheet frame)
  settle: 0.2,            // adaptation: s
};

// ---------------------------------------------------------------- B (on ball): TRY ME
export const TRY = {
  cooldown: 55,           // community (rblxguide 55 s)
  window: 4,              // estimate: s - the toast stays ~4 s before "Failed to get attacked.." (cy 3:57-4:05)
  watch: 9,               // adaptation: ft - a steal started at him from this close meets the counter
  stun: 2,                // estimate: s - "it freezes him when he tried to steal" (caption cy 3:52): about 2 s
  run: 1.25,              // estimate: x run - "a speed boost" (rblxguide)
  boost: 4,               // adaptation: s
  lock: 3,                // adaptation: s - unused: he must pass or shoot (rblxguide) - no dribble, no moving with it,
                          //   until he passes / shoots or this runs out
  lockRun: 0.12,          // adaptation: x on-ball run while he must pass or shoot (a pivot, never a run)
};

// ---------------------------------------------------------------- B (off ball): MINE
export const MINE = {
  cooldown: 55,           // community (rblxguide 55 s)
  range: 30,              // estimate: ft - "the range is huge" (caption cy 5:24): the dash crossed about a third of
                          //   the court; past it "An enemy player with the ball must be close to you!" (official)
  speed: 80,              // estimate: ft/s - one blink in the showcase (cy 5:03)
  reach: 3.2,             // adaptation: ft - the arm extends to the ball from here
  lock: 0.12,             // adaptation: s - acquiring the target (the brackets)
  run: 1.25,              // estimate: x run after a steal - "grants a speed boost" (rblxguide)
  boost: 4,               // adaptation: s
  stagger: 0.6,           // adaptation: s - the recovery after a refused steal (the digital trail breaks)
};

// ---------------------------------------------------------------- G: THE BIG LEAGUES (the Awakening)
export const AWAKEN = {
  name: 'THE BIG LEAGUES', // community (rblxguide)
  dur: 60,                // unknown: the framework's Awakening length (as the other Styles)
  hold: 2.7,              // adaptation: s - the request's 0-2700 ms beat sheet = the live cinematic's length
  noBallFor: 2,           // official ("Must not have ball for at least 2 seconds to awaken", cy 6:27)
  look: { outline: '#27F2FF', glow: '#27F2FF' },   // adaptation: the persistent enhanced state (no tint over him)
};

// ---------------------------------------------------------------- C (awakened): THE MOON
export const MOON = {
  uses: 1,                // community (rblxguide 'One use')
  brace: 0.35,            // adaptation: s - the braced stance, cyan energy at the limbs
  build: 0.45,            // adaptation: s - dark mechanical fragments assemble, yellow-white lines light the structure
  rise: 0.25,             // adaptation: s - he rises, the shockwave
  dur: 40,                // community (rblxguide "40 seconds"; caption cy 7:42 "It do last for like 40s")
  run: 1.2,               // estimate: x run on top of all four implants - "an insane speed boost" (caption cy 7:30)
  ballRun: 1.2,           // estimate: x on-ball run
  warn: 5,                // adaptation: s before the end the lights flicker and the warning shows
  stun: 8,                // estimate: s - "then a longer stun when the bar empties" (rblxguide): longer than 5
  look: { tint: '#141923', tintA: 0.42, outline: '#27F2FF', glow: '#EDFF42' },  // adaptation: dark plating on his own body
};

// ---------------------------------------------------------------- B (awakened): HYPERTHOUGHT
export const HYPER = {
  cooldown: 80,           // community (rblxguide 80 s)
  cast: 0.3,              // adaptation: s - the activation (the colour separation sweeps in)
  freeze: 4,              // estimate: s - "it freezes all players for a moment" (caption cy 8:30): about two sheets
  dunkR: 32,              // estimate: ft from the rim - "frozen defenders at the 3-point line as you dash past them"
                          //   (rblxguide): the ball must be held on the opposing court
  dunkFrom: 8,            // adaptation: ft from the rim where the dash ends and the dunk starts
  dashSpeed: 75,          // adaptation: ft/s - the dash to the rim
  dunkRise: 0.34,         // adaptation: s
  hang: 0.2,              // adaptation: s
};

// ---------------------------------------------------------------- T: Zone SHOCK
export const ZONE = {
  dur: 20,                // unknown: the framework's Zone length (as the other Styles)
  drain: 1,               // community: % of the Psycho meter per second ("drains the Psycho Bar 1% per second")
  dribble: 1,             // community: one extra dribble charge ("adds an extra dribble")
  range: 1.1,             // estimate: x the longest shot's range ("longer shooting range", community; no number)
  assist: 0.12,           // estimate: + aim assist ("stronger shooting assist", community; no number)
};

// ---------------------------------------------------------------- statuses and mod families
export const STATUS = {
  implant: 'cyber.implant', psycho: 'cyber.psycho', crash: 'cyber.crash', tryLock: 'cyber.tryMe.lock', tryBoost: 'cyber.tryMe.boost', tryStun: 'cyber.tryMe.stun',
  mineBoost: 'cyber.mine.boost', mineStagger: 'cyber.mine.stagger', moon: 'cyber.moon', moonCaps: 'cyber.moon.caps', awake: 'cyber.awake', zone: 'cyber.shock',
};
export const RNG = { implant: 'cyber.implant' };
