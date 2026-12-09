// PERFECTION (V2) - every number of the Style in one place (request 11 §18; docs/anime/perfection.md). Units: feet,
// seconds (sim time), ft/s, radians. Each value carries one evidence tag (STYLES3-PLAN "Ground rules"):
//   official    the game showed it as text                     observed   frames looked at (research file)
//   community   a wiki / guide (rblxguide perfection-v2, gamestratwiki)   estimate   a derivation (method given)
//   unknown     no source settles it: a provisional placeholder   adaptation an original top-down choice
// Evidence: docs/research/bbz-styles4-perfection.md. V2 ONLY: the original Perfection's Blink, Evolution and Perfect
// Play are not here. Reference (observed hotbar, pNu5JyAP5Sw): with the ball C Perfect Dribble, V The Perfect Shot;
// without it C Instant Grab, V Perfect Defense; after Perfect Dribble C / V become Perfect Move / Perfect Slam.
// Awakened (no ball): C Unwilling Run (press again: Unwilling Assist), V Perfect Defense, B Perfect Self Alley.
import { PROT, PROT_KIND } from '../../play/contracts.js';
import { GUARD_CATS } from '../../play/guard.js';

export const ID = 'perfection';

// ---------------------------------------------------------------- identity (request palette; observed: a lime green
// crackling dome and magenta ground light in the Awakening, green-and-black spotted energy in the Self Alley)
export const PALETTE = {
  main: '#9BFF3C',        // request: bright lime green
  gold: '#FFD23C',        // request: golden yellow
  core: '#FBFFF0',        // request: white-hot core
  deep: '#0F6B3A',        // request: dark emerald
  ink: '#0A0F0A',         // request: black contour
  pink: '#FF4FC8',        // observed: the magenta ground light (Awakening, 3:00-3:10)
  pale: '#D8FF9E',        // adaptation: the lime's highlight
};

const NO_BALL = 'Not usable with ball!';              // observed (Unwilling Run, 3:20)
const FAR = 'Too far away from hoop!';                // observed (Perfect Shot 2:25, Self Alley 4:00)
const FRONT = 'Someone must be infront of you!';      // observed (1:35)

// ---------------------------------------------------------------- C (ball): PERFECT DRIBBLE -> PERFECT MOVE / SLAM
export const DRIB = {
  cooldown: 40,           // unknown (not shown): placeholder in line with the vol IV dribble moves
  dist: 10,               // observed 1:30: a quick short dash (estimate: ft)
  dur: 0.2,               // adaptation: s
  window: 3,              // adaptation: s the two follow-ups stay in C / V ("after using it these 2 moves show up")
};
export const MOVE = {
  dist: 14,               // observed 1:45 "it does another dash" (estimate: ft, longer than the first)
  dur: 0.26,              // adaptation
  away: 0.55,             // adaptation: how much of the dash bends away from the nearest defender
};
export const SLAM = {
  dunkD: 16,              // community "near the 2-point line or paint": a dunk inside this (estimate: ft from the rim)
  maxD: 30,               // adaptation: the shot variant's reach (the observed toast for deep tries)
  far: FAR,
  gather: 0.14,           // adaptation: s
  to: 5.5,                // adaptation: ft from the rim where the drive takes off
  speed: 36,              // adaptation: ft/s - an explosive approach
  stunR: 8,               // adaptation: ft - the destructive impact rocks the nearest enemy under the rim
  stun: 0.8,              // unknown
};

// ---------------------------------------------------------------- V (ball): THE PERFECT SHOT
export const SHOT = {
  cooldown: 30,           // unknown
  maxD: 30,               // observed: "Too far away from hoop!" beyond a deep three (2:25); estimate ft
  far: FAR,
  releaseK: 0.55,         // community "very fast": x the jump shot's rise to the release (adaptation)
  followK: 0.8,           // adaptation
  assist: 0.6,            // community "almost always turns green": aim assist added (adaptation: never a guarantee)
  blockBy: 'ordinary',    // community "hard to block": the ordinary block can't; an ability block still can
};

// ---------------------------------------------------------------- C (no ball): INSTANT GRAB
export const GRAB = {
  openWindow: 1,             // adaptation (request 14 §16 F-D): s - pressed before the ball is loose: the grab waits for it; it expires by the whiff rule
  cooldown: 25,           // unknown
  r: 30,                  // observed 0:50 caption "range is HUGE" (estimate: ft)
  none: 'No loose ball!', // adaptation (not seen)
  wind: 0.1,              // adaptation: s the filaments reach out
  maxT: 0.55,             // adaptation: s the pull may take at most
  speed: 55,              // adaptation: ft/s the ball flies in (the ball visibly moves)
  handZ: 3.6,             // adaptation: ft - his hands
  snap: 1.6,              // adaptation: ft - close enough: it is his
};

// ---------------------------------------------------------------- V (no ball): PERFECT DEFENSE
export const DEF = {
  cooldown: 35,           // unknown
  window: 1.1,            // adaptation: s the stance waits for a shot ("mistimed use: Ability Missed")
  r: 30,                  // estimate: ft - the shooter it may teleport to
  gap: 2.4,               // adaptation: ft in front of the shooter (between him and his rim)
  blockR: 3.4,            // adaptation: ft - the contest volume around him after the teleport
  blockZ: 12,             // adaptation: ft
  hold: 0.55,             // adaptation: s the volume lives after the teleport
  missLock: 0.5,          // adaptation: s of "Ability Missed" (the energy collapses; he can't act)
  toast: 'Pumpfakes are stealable and some unblockable passes are blockable.',   // official (2:45)
};

// ---------------------------------------------------------------- Awakening: YOU'RE EITHER PERFECT OR YOU'RE NOT
export const AWAKEN = {
  name: "YOU'RE EITHER PERFECT OR YOU'RE NOT",   // community
  cine: 'perfection.eitherPerfect',
  hold: 2.8,              // adaptation: s of the live cinematic
  dur: 60,                // unknown: as the other Styles
  endOnSpent: false,
};

// ---------------------------------------------------------------- awakened C (no ball): UNWILLING RUN -> ASSIST
export const UNW = {
  uses: 1,                // adaptation: one use, as every awakened move of the vol IV Styles
  r: 24,                  // estimate: ft - the ball carrier he takes over ("do it on the enemy field": close)
  noBall: NO_BALL,
  none: 'No ball carrier near you!',             // adaptation (not seen)
  run: 4,                 // adaptation: s the carrier runs with him at most (then the pass comes by itself)
  side: 4,                // adaptation: ft beside him the carrier runs
  passSpeed: 42,          // adaptation: ft/s
  catchR: 2.2,            // adaptation: ft - the pass reaches his hands (claimed through the reservation)
  after: 1.4,             // adaptation: s the carrier stays held after the pass (the uncontested score)
  wind: 0.2,              // adaptation: s the connection forms
};

// ---------------------------------------------------------------- awakened B (ball): PERFECT SELF ALLEY
export const ALLEY = {
  uses: 1,
  maxD: 30,               // observed: "Too far away from hoop!" (4:00) - estimate ft
  far: FAR,
  gather: 0.3,            // adaptation: s
  launch: 6,              // adaptation: ft from the rim where he reappears under the toss
  apex: 15,               // adaptation: ft the toss rises to
  catchZ: 10.5,           // adaptation: ft - the ball met on its way down
  rise: 4.2,              // adaptation: ft of his leap
  window: 2.4,            // adaptation: s the toss is his
  pts: 3,                 // observed: scored 3 twice (24 -> 27, 27 -> 30)
  knock: 7,               // adaptation: ft the nearest defender is thrown
  knockDur: 1.6,
};

// ---------------------------------------------------------------- Zone: EVOLVED
export const EVOLVED = {
  dur: 20,                // unknown
  charges: 1,             // official "Extra dribble": one more dribble charge (the shared charge system)
  speed: 1.1,             // official "increased speed" (amount unknown)
  blockTo: 1.3,           // official "bigger blocking window": x the block window's end (amount unknown)
  near: 1.2,              // adaptation: ft from the ball where the post-block teleport puts him
};

// ---------------------------------------------------------------- the play layer: protection windows per phase
const steal = (kind, phase) => [[PROT.STEAL, kind, phase], [PROT.STEAL_ABILITY, kind, phase]];
export const PLAY = {
  drib: [...steal(PROT_KIND.DRIBBLE, 'dash')],
  move: [...steal(PROT_KIND.DRIBBLE, 'dash')],
  slam: [...steal(PROT_KIND.IFRAME, 'gather'), ...steal(PROT_KIND.IFRAME, 'drive')],
  alley: [...steal(PROT_KIND.IFRAME, 'gather'), [GUARD_CATS.KNOCK, PROT_KIND.IFRAME, 'gather']],
};

export const STATUS = { shot: 'perfection.shot', zone: 'perfection.evolved', missed: 'perfection.missed', held: 'perfection.held' };
