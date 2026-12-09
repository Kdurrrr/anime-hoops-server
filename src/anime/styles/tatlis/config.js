// TATLIS (V2) - every number of the Style in one place (request 11 §19; docs/anime/tatlis.md). Units: feet, seconds
// (sim time), ft/s, radians. Each value carries one evidence tag (STYLES3-PLAN "Ground rules"):
//   official    the game showed it as text                     observed   frames looked at (research file)
//   community   a wiki / guide (rblxguide tatlis-v2)           estimate   a derivation (method given)
//   unknown     no source settles it: a provisional placeholder   adaptation an original top-down choice
// Evidence: docs/research/bbz-styles4-tatlis.md. V2 ONLY. Reference (community + observed If0a_7-0RPQ): C Phantom Step
// (on and off the ball, two uses, 65 s); V Soul Walk (ball) / Soul Catch (no ball), 65 s; three Soul Catch steals fill
// the Stare Down bar, then V is STARE DOWN (a QTE: the steal variant off the ball, the half-court dunk with it).
// Awakened (KING OF THE UNDEAD, no ball): C Death Painting (no ball, one use), B Deadly Distance (ball, one use) /
// Scream (no ball, one use).
import { PROT, PROT_KIND } from '../../play/contracts.js';

export const ID = 'tatlis';

// ---------------------------------------------------------------- identity (request: undead, death, shadow, souls -
// near-black, deep violet, ghost white, crimson; observed: black smoke, purple souls, red eyes NOT drawn)
export const PALETTE = {
  main: '#9B5CFF',        // request: deep violet (the soul light)
  ghost: '#E8E4F4',       // request: ghost white
  crimson: '#D0203A',     // request: crimson
  wine: '#5A0F24',        // request: burgundy
  deep: '#2A1048',        // adaptation: the violet's shadow
  ink: '#08060C',         // request: near-black
  smoke: '#1A1622',       // observed: black smoke
};

const FRONT = 'Someone must be infront of you!';      // community / official (Phantom Step)
const CLOSE = 'Must be close to the ball!';           // observed (Soul Catch 1:10, Death Painting 3:40)

// ---------------------------------------------------------------- C (both): PHANTOM STEP
export const PHANTOM = {
  cooldown: 65,           // community "65 s"
  charges: 2,             // community "two uses"
  front: FRONT,
  r: 10,                  // estimate: ft - the man in front it steps around
  cone: 1.1,              // adaptation: rad either side of the facing / the rim line
  behind: 3.2,            // adaptation: ft past him where the step ends
  side: 2.6,              // adaptation: ft the arc bends out to his side
  dur: 0.3,               // adaptation: s
  ghosts: 3,              // adaptation: afterimages left along the arc
  open: 9,                // adaptation (request 14 §16): ft - with nobody in front the ghost step still goes this far
                          //   along the aim (same i-frames and afterimages; the research's evidence is community only)
};

// ---------------------------------------------------------------- V (ball): SOUL WALK
export const SOULWALK = {
  cooldown: 65,           // community
  front: FRONT,
  r: 9,                   // estimate: ft - the defender it holds
  hold: 1.0,              // community "holds the defender": a bounded freeze (s, unknown)
  dur: 4,                 // adaptation: s of the shadow form (he moves on; shadows mark where he was)
  speed: 1.12,            // adaptation: on-ball speed during the walk
  every: 0.22,            // adaptation: s between the shadow figures he leaves
};

// ---------------------------------------------------------------- V (no ball): SOUL CATCH -> the Stare Down bar
export const SOULCATCH = {
  cooldown: 65,           // community
  r: 8,                   // observed "Must be close to the ball" (estimate: ft)
  close: CLOSE,
  dash: 0.18,             // adaptation: s of the lunge to him
  choke: 0.35,            // adaptation: s the choke holds before the throw
  throw: 6,               // adaptation: ft the victim is thrown
  throwDur: 1.0,
  need: 3,                // community "each steal 33%: three steals fill the bar"
};

// ---------------------------------------------------------------- V (bar full): STARE DOWN (QTE)
export const STARE = {
  r: 14,                  // adaptation: ft - the carrier the steal variant reaches
  close: CLOSE,
  half: 'Only shootable from your half of the court!',   // observed (the dunk variant)
  keys: ['W', 'A', 'S', 'D'],   // observed: one WASD prompt in a circle (D seen); the key is seeded per use
  beatAt: 0.55,           // adaptation: s after the screen goes black and white
  early: 0.25, late: 0.25,      // adaptation: the window
  ai: 'skill',            // the AI's QTE policy (the challenge's seeded odds)
  aiHit: 0.7,             // adaptation
  freeze: 1.2,            // adaptation: s the stared-down carrier can't move (the steal variant)
  dunkSpeed: 60,          // adaptation: ft/s - the half-court dunk's flight in
  to: 5.5,                // adaptation: ft from the rim where the dunk takes off
};

// ---------------------------------------------------------------- Awakening: KING OF THE UNDEAD
export const AWAKEN = {
  name: 'KING OF THE UNDEAD',   // community
  cine: 'tatlis.kingOfTheUndead',
  hold: 2.8,              // adaptation: s of the live cinematic
  dur: 60,                // unknown
  endOnSpent: false,
};

// ---------------------------------------------------------------- awakened C (no ball): DEATH PAINTING
export const PAINT = {
  uses: 1,
  r: 14,                  // observed "Must be close to the ball" (estimate: ft)
  close: CLOSE,
  iframes: 'Ball is on iframes!',                  // observed (3:45)
  side: 'Only usable on your side of the court!',  // observed (3:50)
  vanish: 0.35,           // adaptation: s he disappears
  behind: 1.6,            // adaptation: ft behind the victim where he reappears
  grip: 0.5,              // adaptation: s the victim is held before the forced throw
  pts: 3,                 // observed: 14 -> 17 for Tatlis's team
  arcK: 30,               // adaptation: ft/s - the flight time is dist / arcK + 0.6, clamped [0.9, 2.2]
  apex: 18,               // adaptation: ft - the forced shot's arc
  after: 1.2,             // adaptation: s the victim stays held after the throw
};

// ---------------------------------------------------------------- awakened B (no ball): SCREAM
export const SCREAM = {
  uses: 1,
  r: 40,                  // community "works from anywhere / on all players on the field" (adaptation: a 40 ft reach)
  wind: 0.35,             // adaptation: s the scream gathers
  push: 6,                // adaptation: ft the victims are thrown
  dur: 1.2,
};

// ---------------------------------------------------------------- awakened B (ball): DEADLY DISTANCE
export const DEADLY = {
  uses: 1,
  maxD: 50,               // observed "Too far away from hoop!" beyond half court (estimate: ft)
  far: 'Too far away from hoop!',
  gather: 0.45,           // adaptation: s
  T: 0.5,                 // adaptation: s the ball takes to the rim (it "teleports" through the dark)
  apex: 16,
  pts: 3,                 // observed: scored 3 (announced DUNK)
};

// ---------------------------------------------------------------- Zone: DEATH
export const DEATH = {
  dur: 20,                // unknown
  run: 1.12,              // official "increased speed without ball" (amount unknown)
  stealCd: 0.7,           // official "increased steal speed": x the steal cooldown (amount unknown)
  dribble: 1.25,          // official "increased dribbling speed on steal": x dribble speed (amount unknown)
  dribbleDur: 4,          // adaptation: s after his steal
};

// ---------------------------------------------------------------- the play layer: protection windows per phase
const steal = (kind, phase) => [[PROT.STEAL, kind, phase], [PROT.STEAL_ABILITY, kind, phase]];
export const PLAY = {
  phantom: [...steal(PROT_KIND.IFRAME, 'step')],
  stare: [...steal(PROT_KIND.IFRAME, 'drive')],
  deadly: [...steal(PROT_KIND.IFRAME, 'gather')],
};

export const STATUS = { walk: 'tatlis.soulWalk', held: 'tatlis.held', zone: 'tatlis.death', dribble: 'tatlis.deathDribble', stare: 'tatlis.stare' };
