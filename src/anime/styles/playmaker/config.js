// PLAYMAKER - every number of the Style in one place (request 11 §14; docs/anime/playmaker.md). Units: feet, seconds
// (sim time), ft/s, radians. Each value carries one evidence tag (STYLES3-PLAN "Ground rules"):
//   official    the game showed it as text                     observed   frames looked at (research file)
//   community   a wiki / guide (rblxguide playmaker, read 2026-12-08)       estimate   a derivation (method given)
//   unknown     no source settles it: a provisional placeholder           adaptation an original top-down choice
// Evidence: docs/research/bbz-styles4-playmaker.md. Reference (community): C Nutmeg 40 s "Throw the ball under the
// opponent, stun them briefly, run past and catch it; can pass to any teammate who touches it"; V Alley Oop 50 s
// "Bounce the ball off the backboard to a teammate in the 2-point area for an alley-oop; the dunker can be blocked";
// Awakening YOU CAN'T STOP ME (no condition) -> B Push Off, one use "Dribble backward, stunning nearby players, then
// finish with a fadeaway"; Zone LOCKDOWN "shorter normal steal cooldown, a small speed boost close to an enemy with
// the ball".
import { PROT, PROT_KIND } from '../../play/contracts.js';

export const ID = 'playmaker';

// ---------------------------------------------------------------- identity (request §14 palette; the court aura in
// the showcase is a teal ring, the Awakening cutscene burns orange: kept for the Awakening only)
export const PALETTE = {
  main: '#1FC8B4',        // adaptation: teal
  turq: '#5CF2E0',        // adaptation: turquoise
  white: '#F2FFFC',       // adaptation: white
  core: '#FFFFFF',
  deep: '#0B5E5A',        // adaptation: deep blue-green
  ink: '#062624',         // adaptation: the darkest shade
  fire: '#FF9A3A',        // observed: the Awakening cutscene's orange (BxJYljHwR-c 1:45-1:48)
};

// ---------------------------------------------------------------- C: NUTMEG
export const NUTMEG = {
  cooldown: 40,           // community: 40 s
  range: 10,              // estimate: ft - the defender must be close in front (a pass "under" him)
  cone: 1.0,              // adaptation: rad half-angle of "in front"
  noTarget: 'Someone must be infront of you!',   // observed: B:Z's own toast for an in-front move (H8kdKVLHi8A 3:30)
  low: 0.12,              // adaptation: s - the dribble drops low, the body leans to one side
  throw: 0.06,            // adaptation: s - the ball leaves on a low bounce between his feet
  around: 0.42,           // adaptation: s - the curved run around the defender
  open: 1.4,              // adaptation: s - after the run, the ball is still exposed: his (or a team-mate's) to collect
  behind: 5,              // estimate: ft past the defender the bounce pass is aimed at
  speed: 24,              // adaptation: ft/s of the bounce pass along the floor plane
  relZ: 1.6,              // adaptation: ft - released low (the lowered dribble)
  vz: -5,                 // adaptation: ft/s down: one bounce under the defender
  side: 3.2,              // estimate: ft - how wide the run swings around him
  runSpeed: 24,           // adaptation: ft/s cap of the run
  stun: 0.9,              // unknown: s "stun them briefly"
  catchR: 2.6,            // adaptation: ft - his hands' reach for the bounce (and a team-mate's: the Nutmeg Pass)
  catchZ: 4.5,            // adaptation: ft above the feet
};

// ---------------------------------------------------------------- V: ALLEY OOP
export const OOP = {
  cooldown: 50,           // community: 50 s
  noMate: 'No teammate in the 2-point area!',    // adaptation: the requirement as a toast
  maxD: 21,               // estimate: ft from the rim - the 2-point area (inside the arc) a dunker can reach in time
  range: 44,              // estimate: ft - the farthest team-mate it looks for (a throw at the glass, not a heave)
  wind: 0.16,             // adaptation: s of the wind-up
  aimZ: 12.2,             // estimate: ft - the glass above the rim the throw is aimed at
  speed: 34,              // adaptation: ft/s of the throw
  catchZ: 9.6,            // estimate: ft - where the dunker meets it off the glass (on its way down)
  window: 2.6,            // adaptation: s the ball is the dunker's to catch; after that it is a loose ball
  approach: 27,           // adaptation: ft/s the dunker runs at the spot (a sprint)
  catchR: 3.2,            // adaptation: ft - the dunker's hands around his body
  follow: 3.2,            // adaptation: s the (freed) run follows the dunk to its judgment (events only)
};

// ---------------------------------------------------------------- Awakening: YOU CAN'T STOP ME
export const AWAKEN = {
  name: "YOU CAN'T STOP ME",   // community
  cine: 'playmaker.cantStopMe',
  hold: 3.0,              // adaptation: s the room holds for it (= the live script's dur)
  requiresBall: false,    // community: no condition listed
  dur: 60,                // unknown: as the other Styles
  endOnSpent: true,       // adaptation: it ends once Push Off is spent
  line: 'A CREATIVE PLAYMAKER THAT WILL SURELY PULL OFF SOME OUTSMARTING PLAYS',   // community: the in-game blurb
};

// ---------------------------------------------------------------- B (awakened): PUSH OFF
export const PUSH = {
  uses: 1,                // community: one use
  jab: 0.14,              // adaptation: s of the forward threat (a false step)
  jabDist: 1.3,           // adaptation: ft
  plant: 0.08,            // adaptation: s - the lead foot planted
  pull: 0.26,             // adaptation: s of the backward dribble
  pullDist: 5.5,          // estimate: ft "dribble backward"
  stunR: 8,               // estimate: ft - "stunning nearby players" around him at the plant
  stun: 1.1,              // unknown: s
  range: 28,              // estimate: ft - parity shoot.range.max, checked where the fade will go up
  tooFar: 'Too far away from hoop!',             // observed: B:Z's range toast (3yoPvg6NclI 5:15)
  assist: 0.35,           // adaptation: share of the miss chance forgiven (a signature fade; still a shot)
  follow: 3.2,
};

// ---------------------------------------------------------------- Zone: LOCKDOWN
export const LOCKDOWN = {
  dur: 20,                // unknown: the framework's default
  stealCd: 0.6,           // unknown: x the ordinary steal cooldown ("shorter")
  near: 12,               // estimate: ft - "close to an enemy with the ball"
  speed: 1.07,            // unknown: x run speed ("a small speed boost")
  family: 'speed',
};

// ---------------------------------------------------------------- the play layer: protection windows per phase
const steal = (kind, phase) => [[PROT.STEAL, kind, phase], [PROT.STEAL_ABILITY, kind, phase]];
export const PLAY = {
  nutmegProtect: [...steal(PROT_KIND.IFRAME, 'low')],                    // the lowered dribble: a steal just fails
  pushProtect: [...steal(PROT_KIND.DRIBBLE, 'jab'), ...steal(PROT_KIND.DRIBBLE, 'plant'), ...steal(PROT_KIND.DRIBBLE, 'pull')],
};

export const STATUS = { pushShot: 'playmaker.push.shot', lockdown: 'playmaker.lockdown', lockdownSpeed: 'playmaker.lockdown.speed' };
export const RNG = { push: 'playmaker.push' };
