// SCARY MONSTER - every number of the Style in one place (request 12 §16; docs/anime/scarymonster.md). Units: feet,
// seconds (sim time), ft/s, radians. Each value carries one evidence tag (STYLES3-PLAN "Ground rules"):
//   official    the game showed it as text (a toast, a tile, a counter)       observed   frames looked at
//   community   a wiki / guide / narrator / caption                           estimate   a derivation (method given)
//   unknown     no source settles it: a provisional placeholder               adaptation an original top-down choice
// Research: docs/research/bbz-styles4-scarymonster.md (one captioned showcase, u489Ig_KjJk, watched as contact sheets
// of one frame per 4 s: "scary" below; rblxguide's page, a mirror of the Fandom wiki). The request's palette, VFX and
// the transformation timeline are art direction (adaptation).
export const ID = 'scarymonster';

// the frozen ids (docs/anime/STYLES4-P2.md "Frozen ids")
export const IDS = {
  timeSkipCrossover: 'scarymonster.timeSkipCrossover', revolverPass: 'scarymonster.revolverPass', legShot: 'scarymonster.legShot',
  bulletPressure: 'scarymonster.bulletPressure', predatorsReach: 'scarymonster.predatorsReach', tailForm: 'scarymonster.tailForm',
  theWorld: 'scarymonster.theWorld', zone: 'scarymonster.dinosaur', awaken: 'scarymonster.awaken', cine: 'scarymonster.scaryMonsters',
};

// ---------------------------------------------------------------- identity (request §16 palette)
export const PALETTE = {
  main: '#2F6B3A',        // adaptation: request §16 dark reptilian green
  green: '#2F6B3A',       // adaptation: dark reptilian green
  lime: '#B6E34A',        // adaptation: lime highlights
  gold: '#C9A23A',        // adaptation: earthy gold
  black: '#0E120C',       // adaptation: black (a green-black)
  white: '#F2F4E8',       // adaptation: pale white
  deep: '#17361D',        // adaptation: a darker green step for the ramps (the pressure under him)
  awaken: '#B6E34A', zone: '#C9A23A',
};

// ---------------------------------------------------------------- refusal / state toasts
export const TOAST = {
  noBall: 'Not usable without ball!',                     // official (scary 1:36, Time Skip Crossover)
  front: 'Someone must be in front of you',               // official (scary 2:12, Leg Shot)
  wrongSide: 'Wrong side of court!',                      // official (scary 3:16, Bullet Pressure)
  tooUp: 'Ball is too far up!',                           // official (scary 3:20, Bullet Pressure)
  tooFar: 'Ball is too far away!',                        // official (scary 3:20, Bullet Pressure)
  awakenBall: 'Must not have ball for this style to awaken!', // official (scary 3:56)
  dribbling: 'They are dribbling!',                       // adaptation: no refusal of the reference was readable
  noMate: 'No teammate to pass to!',                      // adaptation: the follow-up needs a receiver
  world: 'THE WORLD',                                     // official (scary 6:08, the inverted title)
};

// ---------------------------------------------------------------- C: TIME SKIP CROSSOVER
export const TSKIP = {
  cooldown: 15,           // community (rblxguide 15 s)
  range: 9,               // estimate: ft - the defender he flicks stood about a stride and a half off him (scary 1:20)
  cone: 0.9,              // adaptation: rad - "in front" for the flick
  stun: 0.9,              // unknown: s - "stuns briefly" (rblxguide); no counter was readable
  skip: 0.12,             // adaptation: s - the skip itself (the frames that are "skipped": he is simply elsewhere)
  flick: 0.18,            // adaptation: s - the hand-to-hand change
  recover: 0.14,          // adaptation: s
  shift: 3.2,             // estimate: ft - the sideways skip ("a cool dribble", scary 1:12: about one body width)
  distMul: 1.15,          // adaptation: x - the evasive dribble that carries the ball across with him
  guard: 0.3,             // adaptation: s of dribble frames over the skip and the flick (it is a real dribble)
};

// ---------------------------------------------------------------- C follow-up: REVOLVER PASS
export const REV = {
  cooldown: 15,           // community (rblxguide 15 s)
  window: 2.5,            // adaptation: s the follow-up stays on C after a Time Skip (the HUD showed it, scary 1:28)
  draw: 0.14,             // adaptation: s - the energy revolver out
  fire: 0.05,             // adaptation: s
  speed: 95,              // estimate: ft/s - "very high speed" (rblxguide); the ordinary pass is ~55
  minD: 6,                // adaptation: ft
  maxD: 70,               // adaptation: ft
  cone: 0.6,              // adaptation: rad - the stick picks the receiver inside this cone
  prep: 0.7,              // adaptation: x shot prep for the receiver - "opening an easy shot" (rblxguide): a quicker
                          //   catch-and-shoot, never an awarded basket
  release: 0.85,          // adaptation: x shot release time for the receiver
  boost: 2.5,             // adaptation: s the receiver keeps it after the catch
};

// ---------------------------------------------------------------- V (on ball): LEG SHOT
export const LEG = {
  cooldown: 20,           // community (rblxguide 20 s)
  range: 30,              // estimate: ft - the slowed defender stood a few strides off (scary 2:04-2:24)
  cone: 0.55,             // adaptation: rad - "Someone must be in front of you" (official)
  aim: 0.22,              // adaptation: s - the energy revolver out, aimed low
  fire: 0.08,             // adaptation: s
  slow: 0.6,              // estimate: x run speed - a clear slow ("5 s slow", rblxguide); no meter was readable
  dur: 5,                 // community (rblxguide 5 s)
  bullet: 180,            // adaptation: ft/s of the drawn shot (presentation: the slow lands at the fire)
};

// ---------------------------------------------------------------- V (off ball): BULLET PRESSURE
export const BULLET = {
  cooldown: 25,           // community (rblxguide 25 s)
  range: 55,              // estimate: ft - "very long-range" (rblxguide), "CRAZY RANGE" (caption scary 3:04); past it
                          //   "Ball is too far away!" (official)
  zMax: 9,                // estimate: ft - a ball higher than this (a lob, a shot at its peak) is "too far up" (official)
  aim: 0.3,               // adaptation: s
  fire: 0.06,             // adaptation: s
  still: 6,               // estimate: ft/s - a holder slower than this and not in a dribble move is "stationary"; a
                          //   moving holder is mid-dribble and the shot fails (rblxguide "fails against a mid-dribble
                          //   opponent")
  back: 34,               // adaptation: ft/s - the ball knocked loose flies back toward him ("and ball comes to me!!")
  backMin: 0.45,          // adaptation: s - the flight back, shortest
  backMax: 1.6,           // adaptation: s - the flight back, longest
  catchR: 3.6,            // adaptation: ft - his catch volume for the ball coming back
};

// ---------------------------------------------------------------- passive: PREDATOR'S REACH
// Descriptive only: the guide names it with no number, and the request says not to invent a hidden steal. It is the
// kit's identity (stationary holders, loose balls) and the AI's preference.
export const REACH = {
  numeric: false,         // community (rblxguide lists it as a passive with a description, no value)
};

// ---------------------------------------------------------------- G: SCARY MONSTERS (the Awakening, the dinosaur form)
export const AWAKEN = {
  name: 'SCARY MONSTERS', // community (rblxguide)
  dur: 60,                // unknown: the framework's Awakening length (as the other Styles)
  hold: 2.9,              // adaptation: s - the request's 0-2900 ms beat sheet = the live cinematic's length
  run: 1.15,              // estimate: x run speed - "it gives speed boost" (caption scary 4:32): visibly faster
  stealR: 12,             // estimate: ft - "steals ball also" (caption scary 4:36): the holder stood close to him
  look: { tint: '#1F4A26', tintA: 0.32, outline: '#B6E34A', glow: '#2F6B3A' },   // adaptation: scaled green over his
                          //   own body, a lime rim (request §16: never a drawn creature)
  tail: { n: 1, h: 3.4 }, // adaptation: the tail prop (one long tail from the back, ft)
};

// ---------------------------------------------------------------- awakened passive: TAIL FORM
export const TAIL = {
  ballRun: 1.2,           // estimate: x on-ball run speed - "INCREASED DRIBBLE SPEED / SPEED" (official text, scary 5:00)
  dribble: 1.3,           // estimate: x dribble speed (dribble.speedMul: faster execution, not longer moves)
};

// ---------------------------------------------------------------- B (awakened): THE WORLD
export const WORLD = {
  uses: 1,                // community (rblxguide 'One use')
  stop: 0.35,             // adaptation: s - the activation (green-gold pulse, the inversion)
  dur: 5,                 // community (rblxguide 5 s; caption scary 6:16 "spam time skip for 5s")
  restore: 0.3,           // adaptation: s - the restoration pulse
};

// ---------------------------------------------------------------- T: Zone DINOSAUR
export const ZONE = {
  dur: 20,                // unknown: the framework's Zone length (as the other Styles)
  cdMul: 0.9,             // official (Zone text, scary 6:52-7:16: "10% less cooldown on abilities")
  d0: 12,                 // estimate: ft from the ball where the speed starts to grow ("when i get closer to ball i get
                          //   slower", caption scary 7:40)
  d1: 60,                 // estimate: ft where it stops growing (the request: "not infinitely faster")
  runMax: 1.22,           // estimate: x run speed at d1 and beyond
  step: 0.02,             // adaptation: x - the speed is re-applied when it moves by this much
  dribble: 1.3,           // estimate: x dribble speed after picking up a loose ball (official Zone text, no number)
  pickup: 4,              // unknown: s the faster dribble lasts after the pickup
};

// ---------------------------------------------------------------- statuses
export const STATUS = { tskipStun: 'scarymonster.timeSkip.stun', legSlow: 'scarymonster.legShot', revBoost: 'scarymonster.revolver', tail: 'scarymonster.tailForm', form: 'scarymonster.dino', world: 'scarymonster.theWorld', zoneRun: 'scarymonster.dinosaur.run', zonePick: 'scarymonster.dinosaur.pickup' };
