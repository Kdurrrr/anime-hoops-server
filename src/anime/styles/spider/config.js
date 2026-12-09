// SPIDER - every number of the Style in one place (request 12 §11; docs/anime/spider.md). Units: feet, seconds (sim
// time), ft/s, radians. Each value carries one evidence tag (STYLES3-PLAN "Ground rules"):
//   official    the game showed it as text (a toast, a tile, a counter)       observed   frames looked at (stage 1)
//   community   a wiki / guide / narrator / caption                           estimate   a derivation (method given)
//   unknown     no source settles it: a provisional placeholder               adaptation an original top-down choice
// Research: docs/research/bbz-styles4-spider.md (the UltraHands showcase watched as contact sheets of one frame per 8 s: "spi" below; rblxguide's
// page, a mirror of the Fandom wiki). The request's palette and VFX numbers are art direction (adaptation).
import { PROT, PROT_KIND } from '../../play/contracts.js';

export const ID = 'spider';

// the frozen ids (docs/anime/STYLES4-P2.md "Frozen ids")
export const IDS = {
  rollAway: 'spider.rollAway', shotSense: 'spider.shotSense', sayHi: 'spider.sayHi', teamwork: 'spider.teamwork',
  senses: 'spider.senses', catch: 'spider.catch', zone: 'spider.sensesZone', awaken: 'spider.awaken', cine: 'spider.ownThing',
};

// ---------------------------------------------------------------- identity (request §11 palette)
export const PALETTE = {
  main: '#FF2A3D',        // adaptation: request §11 electric red
  red: '#FF2A3D',         // adaptation: electric red
  white: '#F4F6FF',       // adaptation: white
  charcoal: '#16171D',    // adaptation: dark charcoal
  cyan: '#46D6FF',        // adaptation: cyan-blue highlights
  web: '#E6ECF5',         // adaptation: pale web strands
  deep: '#8E1020',        // adaptation: a dark red step for the ramps
  awaken: '#FF2A3D', zone: '#46D6FF',
};

// ---------------------------------------------------------------- refusal toasts
export const TOAST = {
  usesLeft: (n) => `${n} Uses remaining! Ball can be stolen, be careful`,   // official (spi 0:56-1:04: "1 Uses remaining!",
                          //   "0 Uses remaining!" with "Ball can be stolen, be careful" under it)
  senseOn: 'Shot sense activated for 3 seconds!',          // official (spi 2:24, 2:48)
  ragdoll: 'A ragdolled enemy must be close to you!',       // official (spi 3:04)
  teammate: 'A teammate must be close to you!',            // observed: the toast's first words "A teammate must be"
                          //   were readable (spi 4:08); the rest is ours (adaptation)
  enemyBall: 'An enemy must have the ball!',              // adaptation: caption "ball must be with enemy for this to work"
  sensesOn: 'SENSES ACTIVATED FOR 30 SECONDS',              // official (spi 7:20)
  noFlight: 'The ball must be shot or passed!',            // adaptation: caption "it works from anywhere as long as the
                          //   ball is being shot/passed" (spi 6:24)
};

// ---------------------------------------------------------------- C (on ball): ROLL AWAY
export const ROLL = {
  cooldown: 60,           // community (rblxguide 60 s)
  charges: 2,             // official: the "N Uses remaining!" toast counts two rolls (spi 0:56-1:04)
  tuck: 0.06,             // adaptation: s - the ball shifts, the body lowers
  roll: 0.3,              // estimate: s - one roll is over between two 8 s frames; a sideways roll reads ~0.3 s
  dist: 10,               // estimate: ft - about two body widths sideways (spi 0:56)
  settle: 0.12,           // adaptation: s
  // official (the toast "Ball can be stolen, be careful"; caption "But you can get stolen while using it", spi 1:12):
  // NO steal protection - rblxguide's "grants I-Frames" is contradicted by the game's own text: the game wins
  protect: [],
  finish: true,           // community: caption "From the 2 pointer area u can score with it" (spi 1:36): inside the arc
                          //   the roll goes at the rim and finishes (a layup near it, a spinning dunk farther out)
  finishRoll: 0.26,       // adaptation: s - the roll toward the rim before the take-off
  finishDist: 8,          // adaptation: ft - the roll's length toward the rim (never past the dunk spot)
  dunkRise: 0.42,         // adaptation: s - the spinning dunk's rise
  hang: 0.12,             // adaptation: s
};

// ---------------------------------------------------------------- C (off ball): SHOT SENSE
export const SENSE = {
  cooldown: 60,           // community (rblxguide 60 s)
  ready: 0.12,            // adaptation: s - he lowers, the senses open
  dur: 3,                 // official (the toast "Shot sense activated for 3 seconds!")
  range: 6,               // estimate: ft - caption "But you need to be close to the ball" (spi 2:16): the catch is a
                          //   reach, not the court (Emperor's Reach is the stated model: 7 ft there)
  z1: 12,                 // adaptation: ft - the top of the stance (a shot at its release, not at its apex)
  passR: 4.5,             // adaptation: ft - the pass catch cylinder (a pass flying past within his reach)
  kinds: ['shot', 'dunk', 'layup'],   // community: "blocks shots and passes" (caption spi 1:52; rblxguide)
  move: 'slow:0.8',       // adaptation: he can still drift toward the ball ("3s to get near the ball", caption)
};

// ---------------------------------------------------------------- V (on ball): SAY HI
export const HI = {
  cooldown: 70,           // community (rblxguide 70 s)
  range: 12,              // estimate: ft - the ankle-broken defender was a few steps away when it worked (spi 3:44)
  web: 0.18,              // adaptation: s - the web shoots to the fallen defender
  yank: 0.3,              // adaptation: s - up he goes
  dash: 0.45,             // adaptation: s - Spider is off toward the enemy hoop
  dashDist: 26,           // estimate: ft - from the ankle break near the arc to the paint (spi 3:44-3:52)
  rimStop: 7,             // adaptation: ft - the dash stops this far from the rim (a finish is his own press)
  extend: 1.6,            // unknown: s added to the ragdoll ("a longer ragdoll", rblxguide); the size is ours
  lift: 9,                // adaptation: ft - how high the fallen defender is drawn going up (visual)
  protect: [[PROT.STEAL, PROT_KIND.IFRAME, 'dash']],   // adaptation: nobody can be in reach of a web-pulled dash
};

// ---------------------------------------------------------------- V (off ball): TEAMWORK
export const TEAM = {
  cooldown: 70,           // community (rblxguide 70 s)
  mateRange: 12,          // estimate: ft - "a teammate must be close to you" (official toast's first words)
  holderRange: 40,        // adaptation: ft - how far the teammate can be thrown at the holder
  web: 0.2,               // adaptation: s - the web grabs the teammate
  swing: 0.25,            // adaptation: s - Spider winds him round
  fly: 0.45,              // adaptation: s - the teammate flies at the ball
  flySpeed: 60,           // adaptation: ft/s cap of the throw
  reach: 4,               // adaptation: ft - he must end this close to the holder to swipe
  // community (rblxguide): "can be ankle-broken if the opponent is on the ball" - a dribble's frames ankle the
  // thrown teammate (the steal goes through play.steal.resolveAbility: the same rules as any ability steal)
};

// ---------------------------------------------------------------- G: IMMA DO MY OWN THING
export const AWAKEN = {
  name: 'IMMA DO MY OWN THING.',  // community (rblxguide "Imma Do My Own Thing.")
  dur: 60,                // unknown: the framework's Awakening length (as the other Styles)
  hold: 2.7,              // adaptation: s - the room's hold = the live cinematic's length (live.js dur)
};

// ---------------------------------------------------------------- C (awakened): SENSES
export const SENSES = {
  cooldown: 120,          // community (rblxguide 120 s)
  dur: 30,                // official (the toast "SENSES ACTIVATED FOR 30 SECONDS")
  autoGap: 1.2,           // adaptation: s - after an automatic dribble the next one needs this long (the counterplay:
                          //   two quick steals in a row - "Do not continuously refresh dribbles", request §11)
  watch: 9,               // adaptation: ft - a steal started within this of him is answered
  // off the ball the state is Shot Sense (the same stance and pass catch); "it did the animation but didn't block
  // anything" (caption spi 7:04) is the game's bug: ours catches
};

// ---------------------------------------------------------------- B (awakened): CATCH
export const CATCH = {
  uses: 1,                // community (rblxguide 'One use')
  range: Infinity,        // community: caption "it works from anywhere as long as the ball is being shot/passed"
  web: 0.32,              // estimate: s - the web reaches the ball (the cutscene's first beat, spi 5:28)
  flip: 0.55,             // adaptation: s - the backflip down court with the ball
  flipSpeed: 70,          // adaptation: ft/s cap of the flip's travel
  spotD: 9,               // adaptation: ft from the rim where the flip ends and the self-oop starts
  tossVz: 21,             // adaptation: ft/s - the self-pass straight up (probed on the engine: caught on the way down)
  tossFwd: 3,             // adaptation: ft/s - the self-pass leans toward the rim
  rise: 4.8,              // adaptation: ft - his leap to the ball
  rimCut: 6,              // adaptation: ft - a shot this close to its rim is taken at once (the web's reel cut short):
                          //   a judged shot can't be taken back
  catchWin: 1.6,          // adaptation: s - the self-pass window (a miss leaves the ball loose for anybody)
  dunkRise: 0.28,         // adaptation: s
  hang: 0.1,              // adaptation: s
  pts: 3,                 // observed: the score went 6-3 -> 9-3 on a Catch dunk (spi 5:20 -> 5:44)
};

// ---------------------------------------------------------------- T: Zone SENSES
export const ZONE = {
  dur: 20,                // unknown: the framework's Zone length (as the other Styles)
  run: 1.12,              // unknown: "faster overall" (rblxguide); the size is ours
  shoot: 0.85,            // unknown: "faster shooting" (rblxguide): the prep and release take this share of the time
  dribbles: 1,            // community: "an extra dribble" (rblxguide)
  family: 'spider.zone',
};

// ---------------------------------------------------------------- statuses
export const STATUS = { senseGuard: 'spider.sense.guard', hiLift: 'spider.sayHi.lift', zone: 'spider.zone' };
