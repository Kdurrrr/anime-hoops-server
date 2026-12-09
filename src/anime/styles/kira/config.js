// KIRA - every number of the Style in one place (request 12 §15; docs/anime/kira.md). Units: feet, seconds (sim
// time), ft/s, radians. Each value carries one evidence tag (STYLES3-PLAN "Ground rules"):
//   official    the game showed it as text (a toast, a tile, a tooltip)     observed   frames looked at
//   community   a wiki / guide / narrator / caption                         estimate   a derivation (method given)
//   unknown     no source settles it: a provisional placeholder             adaptation an original top-down choice
// Research: docs/research/bbz-styles4-kira.md ("rbx" = rblxguide's page, a mirror of the Fandom wiki). No video was
// watched for Kira: nothing is tagged observed. The request's palette, VFX and beat sheet are art direction
// (adaptation). The real player animates every move: no likeness of the source character is drawn.
export const ID = 'kira';

// the frozen ids (docs/anime/STYLES4-P2.md "Frozen ids")
export const IDS = {
  writtenFate: 'kira.writtenFate', heartAttack: 'kira.heartAttack', deathDrive: 'kira.deathDrive', causeOfDeath: 'kira.causeOfDeath',
  newWorld: 'kira.newWorld', finalJudgment: 'kira.finalJudgment',
  zone: 'kira.manipulator', awaken: 'kira.awaken', cine: 'kira.godOfNewWorld',
};

// ---------------------------------------------------------------- identity (request §15 palette)
export const PALETTE = {
  main: '#B3122B',        // adaptation: request §15 dark crimson
  red: '#E0283C',         // adaptation: blood-red energy
  hot: '#FF8A8A',         // adaptation: a pale red for cores
  violet: '#4B1F6E',      // adaptation: deep violet
  ink: '#121014',         // adaptation: black
  paper: '#EFE6D2',       // adaptation: pale parchment white
  awaken: '#B3122B', zone: '#B3122B',
};

// ---------------------------------------------------------------- refusal / state toasts
export const TOAST = {
  noBall: 'Not usable without ball!',                 // adaptation: the shared wording of the on-ball moves
  noTarget: 'No opponent close enough!',              // adaptation
  noHolder: 'Nobody to mark!',                        // adaptation
  moving: 'Target is moving!',                        // adaptation (rbx: "only works when they are standing still or not dribbling")
  marked: 'Already marked!',                          // adaptation
  needBall: 'Must have ball!',                        // adaptation: Final Judgment's free bucket needs the ball here
};

// ---------------------------------------------------------------- C on ball: WRITTEN FATE
// a writing gesture, the opponent in front is marked and knocked down; Kira keeps the ball (rbx)
export const WRITE = {
  cooldown: 45,           // unknown: rbx lists none ("Unknown")
  r: 9,                   // estimate: ft - "close-range" (rbx)
  cone: 1.3,              // adaptation: rad either side of the facing
  write: 0.32,            // adaptation: s - the writing gesture (i-frames for the ball)
  mark: 0.14,             // adaptation: s - the mark lands, then the fall
  down: 1.8,              // unknown: s on the floor ("knocks them down", rbx)
};

// ---------------------------------------------------------------- V on ball: DEATH DRIVE
// a long fast straight-line dash with the ball ("from half court to the 3-point line in an instant", rbx)
export const DRIVE = {
  cooldown: 40,           // unknown: rbx lists none
  crouch: 0.12,           // adaptation: s - the low compression
  dist: 26,               // estimate: ft - half court (47 ft from the baseline) to just outside the arc (~29 ft) on a full court is ~18 ft; "long" in a Roblox court reads longer: 26 ft
  dur: 0.32,              // estimate: s - "in an instant" (81 ft/s)
  settle: 0.1,            // adaptation: s
  edge: 2,                // adaptation: ft kept inside the court (no out-of-bounds glitch, request §15)
};

// ---------------------------------------------------------------- C off ball: HEART ATTACK
// marks an opponent; three dribbles, a pump fake or a shot and he collapses for a forced turnover (rbx)
export const HEART = {
  cooldown: 45,           // unknown: rbx lists none
  range: 40,              // unknown: ft - how far he can mark
  cast: 0.28,             // adaptation: s - the writing gesture
  dur: 15,                // unknown: s the mark lasts if nothing triggers it
  dribbles: 3,            // community (rbx "three dribbles")
  pumpFakes: 1,           // community (rbx "a pump fake")
  shots: 1,               // community (rbx "or shoot")
  down: 2,                // unknown: s collapsed
  looseSpeed: 9,          // adaptation: ft/s the ball rolls out of his hands
};

// ---------------------------------------------------------------- V off ball: CAUSE OF DEATH
// a heavy strike that flattens a standing opponent (rbx: a truck; here an abstract crossing streak, no vehicle drawn)
export const CAUSE = {
  cooldown: 50,           // unknown: rbx lists none
  range: 40,              // unknown: ft
  still: 3,               // adaptation: ft/s - "standing still"
  warn: 0.55,             // adaptation: s - the approach cue before the strike
  dodge: 3.5,             // adaptation: ft - moved this far from the marked spot by the strike: it misses
  down: 2.2,              // unknown: s on the floor
  push: 6,                // adaptation: ft the hit carries him
  strike: 0.12,           // adaptation: s the streak takes to cross
};

// ---------------------------------------------------------------- G: GOD OF THE NEW WORLD (the Awakening)
export const AWAKEN = {
  name: 'GOD OF THE NEW WORLD', // community (rbx)
  dur: 60,                // unknown: the framework's Awakening length (as the other Styles)
  hold: 2.9,              // adaptation: s - the request's 0-2900 ms beat sheet = the live cinematic's length
};

// ---------------------------------------------------------------- C (awakened): NEW WORLD
// the court goes dark with red lightning; a large speed / dribble boost; opponents who move too much keep tripping
export const WORLD = {
  uses: 1,                // adaptation: once per Awakening (rbx lists its length, 15 s, not a cooldown)
  dur: 15,                // community (rbx "15 seconds")
  run: 1.3,               // estimate: x run speed ("large speed boost")
  dribble: 1.3,           // estimate: x dribble burst speed ("dribbling boost")
  prep: 0.85,             // estimate: x shot prep ("animation boost")
  charges: 1,             // estimate: + dribble charges
  dark: 0.45,             // adaptation: the opponents' darkened view (a visibility effect)
  step: 12,               // unknown: ft an opponent may cover before he trips ("move too much")
  trip: 0.7,              // unknown: s on the floor per trip
  immune: 1.5,            // adaptation: s after a trip before he can trip again (the count restarts)
  maxTrips: 3,            // adaptation: trips per opponent per New World (never permanently unable to move)
};

// ---------------------------------------------------------------- B (awakened): FINAL JUDGMENT (once)
// the whole enemy team is frozen and he gets a free bucket (rbx)
export const FINAL = {
  uses: 1,                // community (rbx "One use")
  write: 0.6,             // adaptation: s - the gesture (opponents frozen from its start)
  freeze: 3.4,            // adaptation: s the opponents are frozen (long enough for the run and the dunk)
  runSpeed: 50,           // adaptation: ft/s to the rim
  stopShort: 3,           // adaptation: ft from the rim where the run ends
  runMax: 1.6,            // adaptation: s cap on the run
  hang: 0.3,              // adaptation: s at the rim
  guard: 2.2,             // adaptation: s nothing can block the finish
};

// ---------------------------------------------------------------- T: Zone MANIPULATOR
export const ZONE = {
  dur: 20,                // unknown: the framework's Zone length (as the other Styles)
  prep: 0.85,             // estimate: x team shot prep ("whole-team shooting speed up", rbx)
  release: 0.9,           // estimate: x team shot release
  slow: 0.88,             // estimate: x opponents' run speed ("opponents are slowed", rbx)
  passWindow: 0.25,       // adaptation: s after a catch in which the dunk is forced
  lock: 4,                // adaptation: s between two forced dunks for one receiver
  guard: 1.4,             // adaptation: s the forced dunk is unblockable ("forced unblockable dunks", rbx)
};

// ---------------------------------------------------------------- statuses / mods
export const STATUS = {
  marked: 'kira.heartAttack.mark', world: 'kira.newWorld.boost', worldSlow: 'kira.newWorld.dark', team: 'kira.manipulator.team', slow: 'kira.manipulator.slow',
};
