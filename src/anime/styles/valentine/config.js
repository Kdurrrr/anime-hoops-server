// VALENTINE - every number of the Style in one place (request 12 §17; docs/anime/valentine.md). Units: feet, seconds
// (sim time), ft/s, radians. Each value carries one evidence tag (STYLES3-PLAN "Ground rules"):
//   official    the game showed it as text (a toast, a tile, a counter)       observed   frames looked at
//   community   a wiki / guide / narrator / caption                           estimate   a derivation (method given)
//   unknown     no source settles it: a provisional placeholder               adaptation an original top-down choice
// Research: docs/research/bbz-styles4-valentine.md (rblxguide's page, a mirror of the Fandom wiki: "rbx" below; no video
// was watched this stage). The request's palette, VFX and the Awakening's beat sheet are art direction (adaptation).
export const ID = 'valentine';

// the frozen ids (docs/anime/STYLES4-P2.md "Frozen ids"). Research moved the awakened slots (rbx: Duplication is C,
// Dirty Dunks is B); the ids are unchanged.
export const IDS = {
  flagBreaker: 'valentine.flagBreaker', flagSlam: 'valentine.flagSlam', invertedWorld: 'valentine.invertedWorld', skyBlock: 'valentine.skyBlock',
  dirtyDeeds: 'valentine.dirtyDeeds', duplication: 'valentine.duplication', zone: 'valentine.loveTrain', awaken: 'valentine.awaken', cine: 'valentine.dojyaan',
};

// ---------------------------------------------------------------- identity (request §17 palette)
export const PALETTE = {
  main: '#E86AA0',        // adaptation: request §17 rose-pink
  pink: '#F07AAE',        // adaptation: rose-pink
  lav: '#B9A2E8',         // adaptation: lavender
  gold: '#E8C25A',        // adaptation: gold
  white: '#FFF6FA',       // adaptation: white (a pink-warm white)
  indigo: '#25184A',      // adaptation: deep indigo
  awaken: '#F07AAE', zone: '#E8C25A',
};

// ---------------------------------------------------------------- refusal / state toasts
export const TOAST = {
  noBall: 'Not usable without ball!',                 // adaptation: the game's wording on other Styles (no Valentine toast read)
  withBall: 'Not usable with ball!',                  // adaptation: the game's wording on other Styles
  noHolder: 'No ball holder close enough!',           // adaptation (rbx: Flag Slam "must be close")
  noShooter: 'No shooter close enough!',              // adaptation (rbx: Sky Block "must be near the shooter")
  awakenBall: 'Must have ball to awaken!',            // adaptation: the shared wording of the ball-awakening Styles (rbx: needs the ball)
  far: 'Too far from the hoop!',                      // adaptation
};

// ---------------------------------------------------------------- C (on ball): FLAG BREAKER
// left, sharp right, a forward threat, then the dash (request §17 "Movement"; rbx "zig-zag dribbles into a dash")
export const FLAG = {
  cooldown: 60,           // community (rbx 60 s)
  legs: [[-1, 0.4], [1, 0.4], [0, 1]], // adaptation: [side sign, forward share] of the three dribble legs - left, right, forward
  leg: 0.16,              // estimate: s per dribble leg (a crossover's plant to plant)
  side: 3.4,              // estimate: ft sideways per zig (one long lateral step)
  fwd: 2.4,               // estimate: ft forward per full-forward leg
  dash: 15,               // estimate: ft - "a substantial dash" (rbx): about the Time-Skip / Ghost Dash family's reach
  dashT: 0.3,             // adaptation: s
  hitR: 3.6,              // estimate: ft from his path - the defenders he brushes past
  down: 1.3,              // unknown: s on the floor ("knocks down", rbx; no counter readable)
  guard: 0.45,            // adaptation: s of dribble frames per leg window (a real dribble: a steal into it ankles)
};

// ---------------------------------------------------------------- C (off ball): FLAG SLAM
export const SLAM = {
  cooldown: 60,           // community (rbx 60 s)
  range: 20,              // estimate: ft - "must be close" (rbx)
  seam: 0.18,             // adaptation: s - the seam opens, the duplicate steps out
  travel: 0.5,            // adaptation: s - the duplicate tracks the holder (rbx "auto-tracks")
  speed: 46,              // estimate: ft/s - covers the range in the travel time
  steer: 0.35,            // adaptation: share of his stick in the duplicate's heading (rbx "directional control")
  hitR: 2.6,              // estimate: ft - the flag's reach at contact
  down: 1.6,              // unknown: s - "ragdolls the holder" (rbx)
  settle: 0.25,           // adaptation: s
};

// ---------------------------------------------------------------- V (on ball): INVERTED WORLD
export const INV = {
  cooldown: 65,           // community (rbx 65 s)
  r: 14,                  // estimate: ft - "nearby opponents" (rbx): a defender's closing distance
  dur: 4,                 // unknown: s the region stays round him
  each: 3,                // unknown: s an opponent's view stays flipped (the effect must expire, request)
  invert: 0.85,           // adaptation: the inversion's strength (reduced flash: half, eased in - fx/v4.js)
  cast: 0.4,              // adaptation: s the region takes to open
};

// ---------------------------------------------------------------- V (off ball): SKY BLOCK
export const SKY = {
  openWindow: 1,             // adaptation (request 14 §16 F-D): s - a timed block window: it waits for a shooter close enough; it expires by the whiff rule
  cooldown: 65,           // community (rbx 65 s)
  reach: 16,              // estimate: ft from the shooter - "must be near the shooter" (rbx)
  late: 0.35,             // adaptation: s after the release the ball can still be met near the shooter
  lateR: 9,               // adaptation: ft from the shooter a released ball can still be met
  seam: 0.1,              // adaptation: s - the opening
  block: 0.5,             // adaptation: s the duplicate's block volume lives
  r: 2.2,                 // estimate: ft - the duplicate's hands round the ball
  fade: 0.3,              // adaptation: s
  gcd: 10,                // community (rbx "10 s global cooldown"): his other moves wait 10 s after a Sky Block
};

// ---------------------------------------------------------------- G: DOJYAAAAN! (the Awakening)
export const AWAKEN = {
  name: 'DOJYAAAAN!',     // community (rbx)
  dur: 60,                // unknown: the framework's Awakening length (as the other Styles)
  hold: 2.9,              // adaptation: s - the request's 0-2900 ms beat sheet = the live cinematic's length
};

// ---------------------------------------------------------------- C (awakened): DUPLICATION (once)
export const DUP = {
  uses: 1,                // community (rbx "one use")
  open: 0.3,              // adaptation: s - the seams open, the duplicates step out
  pass: 0.28,             // adaptation: s per drawn transfer
  passes: 4,              // adaptation: transfers round the ring (the last one home)
  close: 0.3,             // adaptation: s
  ring: 5,                // estimate: ft - the duplicates round him (an arm's pass away)
  n: 3,                   // adaptation: duplicates
  dur: 30,                // community (rbx 30 s)
  dribble: 1.25,          // unknown: x dribble speed for the team (rbx "dribble speed buff", no number)
};

// ---------------------------------------------------------------- B (awakened): DIRTY DUNKS DONE DIRT CHEAP
export const DIRTY = {
  cooldown: 65,           // community (rbx 65 s; with a 60 s Awakening: once per Awakening)
  maxD: 46,               // estimate: ft from the rim - his half's attack range
  open: 0.35,             // adaptation: s - stage 1 (the opening, duplicate one)
  stage: 0.32,            // adaptation: s - stages 2 and 3 (each pass, each duplicate)
  go: 0.2,                // adaptation: s - stage 4 (he takes the last spot, gathers)
  spot: 5.5,              // estimate: ft from the rim where the last duplicate waits (a dunk gather)
  guard: 1.6,             // adaptation: s - unblockable through the rise and the slam
  blastR: 7,              // estimate: ft - the dunk's knockdown round the rim
  down: 1.4,              // unknown: s
};

// ---------------------------------------------------------------- T: Zone LOVETRAIN
export const ZONE = {
  dur: 20,                // unknown: the framework's Zone length (as the other Styles)
  hops: 2,                // adaptation: the redirect chain's limit (request: "a recursion limit")
  dunkGuard: 1.4,         // adaptation: s - his dunks are unblockable (rbx)
  backDelay: 0.12,        // adaptation: s after a block of his shot
  backR: 16,              // estimate: ft - the blocked ball must still be this close to come back
  hop: 4,                 // estimate: ft - the hop back with the ball (rbx "hops back with the ball")
  hopT: 0.2,              // adaptation: s
  backCd: 4,              // adaptation: s between two returns
};

// ---------------------------------------------------------------- statuses / mods
export const STATUS = { inverted: 'valentine.invertedWorld.seen', immune: 'valentine.loveTrain.immune', dup: 'valentine.duplication.dribble' };
