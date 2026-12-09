// LUKA (Luka Doncic) - every number of the Style in one place (request 12 §23; docs/anime/luka.md). Units: feet,
// seconds (sim time), ft/s, radians. Each value carries one evidence tag (STYLES3-PLAN "Ground rules"):
//   official    the game showed it as text (a toast, a tile, a tooltip)     observed   frames looked at
//   community   a wiki / guide / narrator / caption                         estimate   a derivation (method given)
//   unknown     no source settles it: a provisional placeholder             adaptation an original top-down choice
// Research: docs/research/bbz-styles4-luka.md ("rbx" = rblxguide's page, a mirror of the Fandom wiki; "UH" = the
// UltraHands full showcase, frames looked at every 6 s). The request's palette, VFX and the Awakening's beat sheet are
// art direction (adaptation). The real player animates every move: no likeness of the real athlete is drawn.
export const ID = 'luka';

// the frozen ids (docs/anime/STYLES4-P2.md "Frozen ids"); the four passes are new ids of this Style
export const IDS = {
  isolation: 'luka.isolation', stepback: 'luka.stepback', magicDrive: 'luka.magicDrive', floater: 'luka.floater', sneakPass: 'luka.magicSneakPass',
  illusion: 'luka.illusion', fullPass: 'luka.magicFullPass', bouncePass: 'luka.magicBouncePass',
  trick: 'luka.trick', angleStepback: 'luka.angleStepback', fakeStepback: 'luka.fakeStepback', vision: 'luka.vision',
  zone: 'luka.lukaMagic', awaken: 'luka.awaken', cine: 'luka.oneAndOnly',
};

// ---------------------------------------------------------------- identity (request §23 palette)
export const PALETTE = {
  main: '#E8B84A',        // adaptation: request §23 gold
  gold: '#E8B84A',        // adaptation: gold
  hot: '#FFE7A8',         // adaptation: a pale gold for cores
  white: '#F6F4EE',       // adaptation: white
  ink: '#26262B',         // adaptation: dark charcoal
  blue: '#4F6FD8',        // adaptation: soft royal-blue accents
  awaken: '#E8B84A', zone: '#E8B84A',
};

// ---------------------------------------------------------------- refusal / state toasts
export const TOAST = {
  noBall: 'Not usable without ball!',                 // official (UH 0:50 toast on Isolation)
  noMate: 'No teammate to pass to!',                  // adaptation
  far: 'Too far from the rim!',                       // adaptation (rbx: Floater "usable at the 3-point line")
  side: 'Only usable from other side of the court.',  // official (UH ~4:00 toast on Luka Vision)
  enemyFar: 'Enemy player too far away!',             // official (UH ~4:06 toast on Luka Vision)
  noHolder: 'No enemy has the ball!',                 // adaptation
  awakenBall: 'Must have ball to awaken!',            // adaptation: the shared wording of the ball-awakening Styles (rbx: needs the ball)
  illusion: 'In Luka Illusion!',                      // adaptation: no dribble or shot during Illusion (rbx)
};

// ---------------------------------------------------------------- C: ISOLATION (with the ball)
// a relaxed high dribble, a low hesitation, the ball across the body, a forward threat, a sharp pullback; the defenders
// in front are stunned to the floor; then C = Stepback, V = Magic Drive (UH 0:54: both shown at once)
export const ISO = {
  cooldown: 60,           // community (rbx 60 s)
  read: 0.22,             // adaptation: s - the high dribble, he studies the defender
  hesi: 0.16,             // adaptation: s - the low hesitation, torso forward
  cross: 0.14,            // adaptation: s - the ball across the body
  crossSide: 1.2,         // adaptation: ft - the small lateral shift of the crossover
  threat: 0.14,           // adaptation: s - the forward threat
  threatDist: 1.8,        // adaptation: ft
  pull: 0.16,             // adaptation: s - the sharp pullback
  pullDist: 2.4,          // adaptation: ft
  react: 0.18,            // adaptation: s - the defenders react
  r: 8,                   // estimate: ft - "nearby players" (rbx); UH 1:00 the stunned defender stands about 6 ft away
  cone: 1.4,              // adaptation: rad - in front or beside him (never behind his back)
  down: 1.4,              // unknown: s on the floor ("knocks down", rbx; UH 1:00 "the move do stun the player")
  grey: 0.85,             // adaptation: the black-and-white screen's strength (rbx "in a black-and-white screen")
  window: 4,              // adaptation: s Stepback / Magic Drive stay on C / V
};

// ---------------------------------------------------------------- C follow-up: STEPBACK
// the eight-beat footwork of request §23: a forward threat, the lead foot plants, the hips shift, a first hop back, a
// controlled landing, a second separation step, the gather, the release from the final spot
export const STEP = {
  jab: 0.12,              // adaptation: s - the forward threatening step
  jabDist: 1.2,           // adaptation: ft
  plant: 0.07,            // adaptation: s - the lead foot plants, the hips shift
  hop1: 0.17,             // adaptation: s - the first backward hop
  hop1Dist: 3.6,          // estimate: ft - "multiple step-backs" (rbx); UH 1:05 about a body length each
  land: 0.07,             // adaptation: s - the controlled landing
  hop2: 0.13,             // adaptation: s - the additional separation step
  hop2Dist: 2.4,          // estimate: ft
  gather: 0.08,           // adaptation: s - the ball gathered
  assist: 0.35,           // estimate: the aim error forgiven (rbx "a shot with more aim assist"; no number)
  assistDur: 1.6,         // adaptation: s the assist lives (this shot only: removed at the release)
};

// ---------------------------------------------------------------- V follow-up: MAGIC DRIVE
// a controlled hesitation, then an aggressive forward burst on a slight angle; close to the rim it finishes (a layup
// or a dunk, the play layer's own finish); farther out C = Floater, V = Magic Sneak Pass (UH 1:40)
export const DRIVE = {
  hesi: 0.14,             // adaptation: s - the controlled hesitation
  burst: 0.42,            // adaptation: s
  dist: 17,               // estimate: ft - "rapid dribbles forward" (rbx); UH 1:28 about the free-throw line to the rim
  angle: 0.22,            // adaptation: rad - the slight lateral angle (toward the open side)
  stopShort: 3,           // adaptation: ft - the burst stops this far from the rim
  settle: 0.1,            // adaptation: s
  window: 3,              // adaptation: s Floater / Sneak Pass stay on C / V
  hang: 0.3,              // adaptation: s - the finish's hang
};

// ---------------------------------------------------------------- C follow-up: FLOATER
// gather, a slight carry forward, rise, a soft one-handed release (the universal shot: own odds, "doesn't score from
// far", UH 2:20); hard to block: ordinary jump blocks can't touch it for its first FLOAT.guard s
export const FLOAT = {
  gather: 0.1,            // adaptation: s
  carry: 1,               // adaptation: ft - the forward movement continues slightly
  maxD: 25.5,             // estimate: ft from the rim - "usable at the 3-point line" (rbx): the arc + 1.5 ft
  prep: 0.7,              // adaptation: x shot prep (a quick soft release)
  guard: 0.32,            // estimate: s ordinary-unblockable from the press (rbx "hard to block" yet "blockable")
  assist: 0.15,           // adaptation: aim error forgiven
  dur: 1.4,               // adaptation: s the floater caps live (this shot only)
};

// ---------------------------------------------------------------- V follow-up: MAGIC SNEAK PASS
// a convincing floater gather, then the arm redirects: a protected pass to a teammate at any range
export const SNEAK = {
  fake: 0.24,             // adaptation: s - the floater opening
  turn: 0.08,             // adaptation: s - the arm and torso redirect
  speed: 75,              // estimate: ft/s - "unlimited range" (rbx): fast enough to cross the floor in ~1 s
  cone: 0.8,              // adaptation: rad - his stick picks the receiver inside this cone
  range: 100,             // community: ft - "unlimited range" (rbx, UH 3:24): the whole floor
};

// ---------------------------------------------------------------- V: LUKA ILLUSION
// others move slower for 5 s; he can't dribble or shoot; at the end the opponents return to where they were when it
// began (position only: never the score, the clock, the ball). V meanwhile = Magic Full Pass (in his back court) or
// Magic Bounce Pass (in the front court) (UH 2:40 "turns to a pass")
export const ILLUS = {
  cooldown: 60,           // community (rbx 60 s)
  cast: 0.2,              // adaptation: s - the gold time ripple
  dur: 5,                 // community (rbx "slow time for 5 seconds")
  scale: 0.5,             // unknown: the others' time scale ("move slower", rbx; no number)
  restore: 0.25,          // adaptation: s - the return transition
  window: 5,              // adaptation: s the pass follow-ups stay (the Illusion itself)
  who: 'opponents',       // adaptation: only opponents are slowed and returned (rbx says "others": a teammate slowed hurts him)
};

// ---------------------------------------------------------------- V (in Illusion): MAGIC FULL PASS / MAGIC BOUNCE PASS
export const FULL = {
  windup: 0.12,           // adaptation: s
  speed: 85,              // estimate: ft/s - "aggressive throw ... unlimited range" (rbx)
  hitR: 3.2,              // estimate: ft from the ball's path - opponents it knocks down (rbx "knocks opponents down")
  down: 1.2,              // unknown: s on the floor
  fly: 2.4,               // adaptation: s the pass's flight is watched at most
};
export const BOUNCE = {
  windup: 0.12,           // adaptation: s
  speed: 70,              // estimate: ft/s
  at: 0.58,               // adaptation: share of the way where the ball meets the floor
  floorZ: 0.55,           // estimate: ft - the ball's centre this high is on the floor (the ball's radius + a margin)
  hitR: 3,                // estimate: ft
  down: 1.2,              // unknown: s
  fly: 2.6,               // adaptation: s
};

// ---------------------------------------------------------------- G: THE ONE AND ONLY (the Awakening)
export const AWAKEN = {
  name: 'THE ONE AND ONLY', // community (rbx)
  dur: 60,                // unknown: the framework's Awakening length (as the other Styles)
  hold: 2.9,              // adaptation: s - the request's 0-2900 ms beat sheet = the live cinematic's length
};

// ---------------------------------------------------------------- C (awakened): LUKA TRICK (once), then the stepbacks
// rapid left-right footwork; opponents near the path go down; off the ball it ends on the holder for a steal (the
// shared ability-steal rule: a protected dribble refuses it). Afterwards C is ANGLE STEPBACK while he moves and FAKE
// AND STEPBACK while he stands (UH 7:10, each once)
export const TRICK = {
  uses: 1,                // community (rbx "one use")
  left: 0.13,             // adaptation: s - the strong leftward threat
  leftDist: 3,            // adaptation: ft
  right: 0.15,            // adaptation: s - the rapid rightward correction
  rightDist: 5.5,         // adaptation: ft
  final: 0.14,            // adaptation: s - the final separation (on ball) / acquisition (off ball)
  finalDist: 4,           // adaptation: ft
  hitR: 3.4,              // estimate: ft from his path - opponents knocked down (rbx "knocks down opponents")
  down: 1.6,              // unknown: s
  stealR: 9,              // estimate: ft - off the ball, a holder this close is the target of the final step
  recover: 0.15,          // adaptation: s
};
export const ANGLE = {
  uses: 1,                // community (rbx "one use")
  moving: 3,              // adaptation: ft/s - faster than this counts as "moving" (UH 7:20)
  decel: 0.1,             // adaptation: s - he decelerates
  plant: 0.07,            // adaptation: s
  back: 0.15,             // adaptation: s
  backDist: 3.2,          // estimate: ft
  side: 0.14,             // adaptation: s - the lateral step, along his movement
  sideDist: 3.2,          // estimate: ft
  gather: 0.08,           // adaptation: s
  assist: 0.3,            // estimate: (rbx "blockable"; the stepback's assist)
};
export const FAKE = {
  uses: 1,                // community (rbx "one use")
  fake: 0.3,              // adaptation: s - the ball raised like a real shot (the universal pump-fake look)
  cancel: 0.08,           // adaptation: s
  back: 0.15,             // adaptation: s
  backDist: 3.2,          // estimate: ft
  side: 0.14,             // adaptation: s - the lateral step (seeded side: "random direction", rbx)
  sideDist: 3.2,          // estimate: ft
  gather: 0.08,           // adaptation: s
  assist: 0.3,            // estimate
};

// ---------------------------------------------------------------- B (awakened): LUKA VISION (once)
// an opposing holder on HIS half; the ball is taken (the shared ability steal), he advances, an alley-oop finishes it
// (a teammate when there is one, else his own); afterwards 30 s of assisted passing
export const VISION = {
  uses: 1,                // community (rbx "one use")
  range: 45,              // estimate: ft - "Enemy player too far away!" (UH 4:06; no number readable)
  read: 0.6,              // adaptation: s - monochrome, the gold predictive paths
  take: 0.12,             // adaptation: s - the ball interaction
  runSpeed: 46,           // adaptation: ft/s - the cinematic advance
  runMax: 1.4,            // adaptation: s
  lobAt: 19,              // adaptation: ft from the rim - where he lobs to a teammate
  dunkAt: 7,              // adaptation: ft from the rim - where he takes off himself (no teammate)
  lob: 0.2,               // adaptation: s
  lobSpeed: 40,           // adaptation: ft/s
  mateRun: 30,            // adaptation: ft/s - the receiver's cut to the rim
  hang: 0.35,             // adaptation: s
  passDur: 30,            // community (rbx "about 30 seconds"; UH 4:20 toast "Luka vision wears off in 30 seconds")
  passAssist: 1,          // adaptation: "your passes are always perfect" (UH 4:20 toast): the assist to 1 (still interceptable)
  passCorrect: 2.5,       // adaptation: x the in-flight correction a pass gets
};

// ---------------------------------------------------------------- T: Zone LUKA MAGIC
// official tooltip (UH 8:10): "Dribbles pushes opponents that are in front of you and stuns them for half a second.
// Increased dribbling speed. Increased shooting range." One push per new dribble burst, one per target per lockout.
export const ZONE = {
  dur: 20,                // unknown: the framework's Zone length (as the other Styles)
  stun: 0.5,              // official ("stuns them for half a second")
  r: 5,                   // estimate: ft - "in front of you"
  cone: 0.9,              // adaptation: rad
  push: 1.6,              // estimate: ft - the nudge
  pushT: 0.12,            // adaptation: s
  lock: 1.2,              // adaptation: s - one push per target per this long (never a stun loop)
  dribble: 1.25,          // estimate: x dribble execution speed ("increased dribbling speed")
  range: 1.15,            // estimate: x shooting range ("increased shooting range")
};

// ---------------------------------------------------------------- statuses / mods
export const STATUS = {
  step: 'luka.stepback.assist', float: 'luka.floater.soft', angle: 'luka.angleStepback.assist', fake: 'luka.fakeStepback.assist',
  illus: 'luka.illusion.hands', vision: 'luka.vision.passes', zone: 'luka.lukaMagic.base', zstun: 'luka.lukaMagic.stun',
};
