// HONORED ONE - every number of the Style in one place (request 11 §22; docs/anime/honoredone.md). Units: feet, seconds
// (sim time), ft/s, radians. Each value carries one evidence tag (STYLES3-PLAN "Ground rules"):
//   official    the game showed it as text                     observed   frames looked at (research file)
//   community   a wiki / guide (Fandom Honored One, rblxguide) estimate   a derivation (method given)
//   unknown     no source settles it: a provisional placeholder   adaptation an original top-down choice
// Evidence: docs/research/bbz-styles4-honoredone.md. Reference (community + observed z2Df5AP6sos): C Lapse Dribble (ball,
// 70 s) -> Lapse Shot / Lapse Pull (no ball, 70 s); V Reversal Dribble (ball, 65 s) / Hollow Dash (no ball, 65 s).
// Awakened (THE STRONGEST OF TODAY, without the ball): C Maximum Dribble (ball, once), V Hollow Shot (ball, once - twice
// if used again at once), B Infinity Dunk (once, an opponent near).
import { PROT, PROT_KIND } from '../../play/contracts.js';

export const ID = 'honoredone';

// ---------------------------------------------------------------- identity (request §22: Blue attraction, Red
// repulsion, Purple the two combined; observed: a blue orb on the pull and Maximum Dribble, red on Reversal Dribble)
export const PALETTE = {
  main: '#3A6BFF',        // request: deep royal blue (Blue)
  cyan: '#5CE6FF',        // request: electric cyan
  blueCore: '#E6F7FF',    // request: white-blue core
  red: '#FF2B3C',         // request: saturated scarlet (Red)
  crimson: '#8C0A20',     // request: deep crimson
  redCore: '#FFE9E6',     // request: white-red core
  violet: '#9B3CFF',      // request: violet (Purple)
  magenta: '#E23CFF',     // request: magenta
  purpleCore: '#F7E8FF',  // request: white-purple core
  deep: '#160A2E',        // request: dark spatial distortion
  ink: '#08061A',         // adaptation: the domain's dark
};

// ---------------------------------------------------------------- C (ball): LAPSE DRIBBLE -> LAPSE SHOT
export const LAPSE = {
  cooldown: 70,           // community "70 seconds if Lapse Shot isn't used right after" (one cooldown for the pair)
  dist: 11,               // estimate: ft of the calm dribble past (observed: about two body lengths past the man)
  dur: 0.7,               // adaptation: s - slower than a Flash burst on purpose ("lazily dribbles past")
  stunR: 9,               // estimate: ft - "stuns nearby opponents" (observed: the man beside him at the centre circle)
  stun: 1.1,              // unknown: s
  window: 3,              // adaptation: s the key stays LAPSE SHOT after the dribble
};
export const LSHOT = {
  maxD: 47,               // community "can be used from half court" + observed "doesn't work behind the half field"
  minD: 15,               // community "cannot be too close to the hoop" - estimate: ft
  far: 'Too far away from hoop!',     // adaptation (the reference's wording for Ordinary Shot, same game)
  near: 'Too close to the hoop!',     // adaptation
  jump: 0.35,             // community "a short jump" - adaptation: s from the press to the release
  hop: 9,                 // adaptation: ft/s - the small hop's takeoff speed (about 1.3 ft up)
  relZ: 8.5,              // adaptation: ft above his feet where the ball leaves
  bend: 0.13,             // adaptation: the curve's widest bulge, x the shot distance (at a third of the flight) -
                          //   the ball leaves ~40 deg off the rim line, the way he faces, and comes back on line at the rim
  arc: 1.25,              // adaptation: x the ordinary flight time for the distance
  blockFlight: 0.3,       // adaptation: share of the flight an ordinary jump can still meet (the curve's start, along his facing)
  drift: 2,               // adaptation: ft the hop carries him along his facing (the ball goes where he faces)
  base: 0.82,             // adaptation: the make chance before a contest (observed: three of four made in the clip)
  // community "blockable but your opponents must jump directly towards where you're facing or the shot will still
  // curve in": the ball leaves along his facing (the curve's tangent), so a jump on the straight rim line misses it
};

// ---------------------------------------------------------------- C (no ball): LAPSE PULL
export const PULL = {
  cooldown: 70,           // community
  r: 36,                  // observed "the range is insane", "almost" half field - estimate: ft
  cone: 0.55,             // adaptation: rad either side of where he looks
  speed: 42,              // adaptation: ft/s the man is drawn in at
  stopAt: 3,              // adaptation: ft from him where the pull stops (never into him)
  stun: 0.9,              // community "stunning them shortly" - unknown: s
  cast: 0.2,              // adaptation: s the hand comes up
  none: 'No one to pull!',            // adaptation
};

// ---------------------------------------------------------------- V (ball): REVERSAL DRIBBLE
export const REV = {
  cooldown: 65,           // community "65 Seconds"
  steps: 3,               // community "multiple fast dribbles forward" - adaptation: three crossovers
  stepD: 4.5,             // estimate: ft each
  stepT: 0.13,            // adaptation: s each
  zig: 1.0,               // adaptation: rad off the line per crossover - side to side, little ground gained (so Red still finds the man in front)
  dash: 7,                // community "dashing forward slightly" - estimate: ft
  dashT: 0.16,            // adaptation
  pushR: 7,               // estimate: ft - "pushes back nearby opponents"
  push: 7,                // estimate: ft they are pushed back
  pushSpeed: 30,          // adaptation: ft/s
  stun: 0.6,              // observed "and it stuns player" - unknown: s
};

// ---------------------------------------------------------------- V (no ball): HOLLOW DASH
export const HDASH = {
  cooldown: 65,           // community "65 Secs"
  dist: 40,               // community "dash goes almost half-court" (half court = 47 ft) - estimate
  charge: 0.3,            // adaptation: s - Blue and Red form and meet
  dur: 0.55,              // adaptation: s of the dash
};

// ---------------------------------------------------------------- Awakening: THE STRONGEST OF TODAY
export const AWAKEN = {
  name: 'THE STRONGEST OF TODAY',   // community "The Strongest Of Today."
  cine: 'honoredone.strongestToday',
  hold: 3.0,              // adaptation: s of the live cinematic (the request's 0-3000 ms timeline)
  dur: 60,                // unknown
  endOnSpent: false,
};

// ---------------------------------------------------------------- awakened C (ball): MAXIMUM DRIBBLE
export const MAXD = {
  uses: 1,                // community "One-Time Use"
  r: 15,                  // estimate: ft - "pulling any nearby opponents in"
  gather: 0.5,            // adaptation: s the Blue core forms and draws them in (attraction first)
  pullTo: 3.2,            // adaptation: ft from him where they stop
  pullSpeed: 34,          // adaptation: ft/s
  burst: 0.15,            // adaptation: s - the outward burst (repulsion second)
  throw: 9,               // estimate: ft they are thrown
  throwDur: 1.0,          // adaptation: s on the floor
  run: 30,                // community "dribbles a great distance forward" - estimate: ft
  runT: 0.85,             // adaptation: s
};

// ---------------------------------------------------------------- awakened V (ball): HOLLOW SHOT
export const HSHOT = {
  uses: 2,                // community "One-Time Use (Two times if used immediately)": a second use only inside `again`
  again: 2.5,             // unknown: s after the first release in which the second use is offered ("immediately")
  maxD: 70,               // adaptation: ft - "fires the ball across the court" (any spot of his attacking half and beyond)
  charge: 0.9,            // adaptation: s - he floats, Blue and Red flow round him, the cores merge
  rise: 1.6,              // adaptation: ft he floats up during the charge
  relZ: 7.5,              // adaptation: ft above his feet
  arc: 0.85,              // adaptation: x the ordinary flight time - a fast line that still drops through the rim (0.55 came in flat and rattled out)
  arcMin: 0.8,            // adaptation: s at least
  // community "unblockable by any normal means, blockable with moves like Perfection's Blink, Emperor's Reach, Gum
  // Block": ordinary jump blocks refused (PROT.BLOCK on him and on the flying ball); ability volumes still stop it
  protect: [PROT.BLOCK],
};

// ---------------------------------------------------------------- awakened B: INFINITY DUNK
export const IDUNK = {
  uses: 1,                // community "One-Time Use"
  r: 16,                  // community "requires an opponent to be nearby" - estimate: ft
  near: 'Requires an opponent nearby!',   // adaptation
  domain: 0.7,            // adaptation: s - the domain opens, the defender is caught in it
  freeze: 3.2,            // adaptation: s the defender stands staggered (the cinematic state; ends at the dunk)
  walkSpeed: 26,          // adaptation: ft/s - "moves calmly past"
  walkMax: 1.6,           // adaptation: s at most
  to: 5.5,                // adaptation: ft from the rim where he takes off
  pts: 3,                 // observed (z2Df5AP6sos ~6:32: 15 -> 18 on the dunk)
  dark: 0.75,             // adaptation: the domain's darkness for every observer (presentation)
  knock: 6,               // adaptation: ft the defender is thrown at the slam
  knockDur: 1.2,
};

// ---------------------------------------------------------------- Zone: INFINITY VISION
export const INFINITY = {
  dur: 20,                // unknown
  // community "Untouchable, other players cannot make contact, increased dribbling speed and increased shooting speed"
  // (observed "this zone makes players unable to touch u"). Scope (adaptation): ordinary steals and shoves are refused
  // (PROT.STEAL); ability steals, blocks and the loose ball are untouched
  dribble: 1.2,           // unknown: x dribble speed
  shoot: 0.82,            // unknown: x shot prep and release time (faster)
};

// ---------------------------------------------------------------- the play layer: protection windows per phase
const steal = (kind, phase) => [[PROT.STEAL, kind, phase], [PROT.STEAL_ABILITY, kind, phase]];
const block = (kind, phase) => [[PROT.BLOCK, kind, phase], [PROT.BLOCK_ABILITY, kind, phase]];
export const PLAY = {
  lapse: [[PROT.STEAL, PROT_KIND.IFRAME, 'past']],                               // adaptation: the calm dribble keeps it
  rev: [...steal(PROT_KIND.IFRAME, 'step'), ...steal(PROT_KIND.IFRAME, 'dash')], // adaptation: Ace-like afterimage frames
  maxRun: [...steal(PROT_KIND.IFRAME, 'run')],
  idunk: [...steal(PROT_KIND.IFRAME, 'walk'), ...block(PROT_KIND.IFRAME, 'walk')],
};

export const STATUS = { stun: 'honoredone.stun', pulled: 'honoredone.pulled', zone: 'honoredone.infinity', domain: 'honoredone.domain', again: 'honoredone.again' };
export const RNG = { lapse: 'honoredone.lapseShot.roll' };
