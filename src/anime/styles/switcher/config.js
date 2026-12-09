// SWITCHER - every number of the Style in one place (request 11 §25; docs/anime/switcher.md). Units: feet, seconds
// (sim time), ft/s, radians. Each value carries one evidence tag (STYLES3-PLAN "Ground rules"):
//   official    the game showed it as text                     observed   frames looked at (research file)
//   community   a wiki / guide (Fandom Switcher, rblxguide)    estimate   a derivation (method given)
//   unknown     no source settles it: a provisional placeholder   adaptation an original top-down choice
// Evidence: docs/research/bbz-styles4-switcher.md. Reference (community + observed udI7Qg38Mn4): C Cursed Dash (ball or
// not, 50 s), V Switch (60 s, a teammate you look at). Awakened (MY POOKIE, without the ball): C Brothers (ball, once,
// half court, a dunk), V Imagination (ball, once, half court, three points). No personalized Zone (the ordinary pool).
import { PROT, PROT_KIND } from '../../play/contracts.js';

export const ID = 'switcher';

// ---------------------------------------------------------------- identity (request §25: dark violet, red-black, white,
// warm crimson accents; observed: a violet flash on the clap, dark red trails on the dash)
export const PALETTE = {
  main: '#5B2A9E',        // request: dark violet
  deep: '#2A1046',        // adaptation: the violet's shadow
  redBlack: '#2B0A10',    // request: red-black
  crimson: '#C8323C',     // request: warm crimson accent
  white: '#F4EEFF',       // request: white (a violet-white)
  glow: '#A879FF',        // adaptation: the lit violet of a flash
};

// ---------------------------------------------------------------- C (ball or not): CURSED DASH
export const CDASH = {
  cooldown: 50,           // community "50s"
  dist: 40,               // community "travels about half the court" (47 ft) - estimate 40 ft along the line
  dur: 0.7,               // adaptation: s
  r: 2.5,                 // adaptation: ft - a man this close to his path is "encountered"
  chance: 0.5,            // community (Fandom, rblxguide) 50%; the older in-game text showed 25% (research file): current value
  trip: 0.9,              // unknown: s the tripped man is down
  knock: 2.5,             // adaptation: ft he stumbles on
};

// ---------------------------------------------------------------- V: SWITCH
export const SWITCH = {
  cooldown: 60,           // community "60s"
  r: 60,                  // estimate: ft (observed: a swap from the arc to the far corner worked; "too far" past it)
  cone: 0.6,              // adaptation: rad - "look at the person"; generous assistance (no pixel-perfect aim)
  far: 'Your target is too far away!',          // observed toast
  look: 'Look at person you wanna switch with!', // observed toast
  dribbling: 'Cannot switch with a dribbling player!', // community "cannot switch with one dribbling" - adaptation text
  protectedMsg: 'Your target is protected!',    // community "or with ball iFrame" - adaptation text
};

// ---------------------------------------------------------------- the Awakening: MY POOKIE
export const AWAKEN = {
  name: 'MY POOKIE',      // official (the Awakening's name in the game)
  cine: 'switcher.myPookie',
  hold: 2.6,              // adaptation: s of the cinematic
  dur: 60,                // unknown: s
  endOnSpent: false,
};
// the friend: a cosmetic companion drawn with HIS OWN renderer (play.actors), tinted - never an extra player
export const FRIEND = { tint: '#A879FF', tintA: 0.45, alpha: 0.85, side: 7 };
// awakened C: BROTHERS
export const BROTHERS = {
  uses: 1,                // community "one use"
  half: 47,               // community "half court": within his attacking half (ft from the rim)
  far: 'Must be on the half court!',
  run: 0.45,              // adaptation: s of the first run
  runD: 12,               // adaptation: ft
  swaps: 2,               // adaptation: exchanges with the friend on the way in
  swapT: 0.12,            // adaptation: s per exchange
  to: 5,                  // adaptation: ft from the rim where the dunk starts
  speed: 34,              // adaptation: ft/s of the last run
  maxT: 1.2,              // adaptation: s
  pts: 2,                 // community "ends in a dunk" (a dunk is two)
  r: 7,                   // adaptation: ft - the men near the rim knocked back by the dunk
  knock: 4, knockDur: 0.8,
};
// awakened V: IMAGINATION
export const IMAGINE = {
  uses: 1,                // community "one use"
  half: 47,               // community "half court"
  far: 'Must be on the half court!',
  run: 0.35,              // adaptation: s per run leg
  runD: 7,                // adaptation: ft per run leg
  swaps: 3,               // community "several position exchanges" - adaptation
  T: 1.0,                 // adaptation: s of the shot's flight
  apex: 15,               // adaptation: ft
  pts: 3,                 // observed: 9 -> 12 on the scoreboard
  spotD: 24,              // adaptation: ft from the rim - the three-point spot he finishes on
};

// ---------------------------------------------------------------- the play layer: protection windows per phase
const steal = (kind, phase) => [[PROT.STEAL, kind, phase], [PROT.STEAL_ABILITY, kind, phase]];
export const PLAY = {
  dash: [[PROT.STEAL, PROT_KIND.IFRAME, 'dash']],                     // adaptation: a long dash keeps the ball from ordinary hands
  combo: [...steal(PROT_KIND.IFRAME, 'run'), ...steal(PROT_KIND.IFRAME, 'swap'), ...steal(PROT_KIND.IFRAME, 'drive')],
};

export const STATUS = { trip: 'switcher.trip' };
export const RNG = { trip: 'switcher.cursedDash.trip' };
