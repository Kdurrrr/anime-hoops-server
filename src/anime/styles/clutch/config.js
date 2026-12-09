// CLUTCH - every number of the Style in one place (request 11 §11; docs/anime/clutch.md). Units: feet, seconds (sim
// time), ft/s, radians. Each value carries one evidence tag (STYLES3-PLAN "Ground rules"):
//   official    the game showed it as text                     observed   frames / narration looked at (research file)
//   community   a wiki / guide (rblxguide clutch, read 2026-12-08)          estimate   a derivation (method given)
//   unknown     no source settles it: a provisional placeholder           adaptation an original top-down choice
// Evidence: docs/research/bbz-styles4-clutch.md. Reference: rblxguide: C Jump Stop 50 s (toward the hoop and shoot, can
// score 3, on-ball, blockable), V Pressure Defense 40 s (slide to the loose ball or handler and knock it away; dribbled
// past = an ankle break), Awakening CLUTCH UP (ball) -> B Clutch 3 (one use: a fadeaway from the 2-point line that
// lands as a 3), Zone HUSTLE ("Slightly Faster speed while the ball is Loose").
import { PROT, PROT_KIND } from '../../play/contracts.js';

export const ID = 'clutch';

// ---------------------------------------------------------------- identity (request §11 "Proposed palette")
export const PALETTE = {
  main: '#D8283A',        // adaptation: crimson
  warm: '#FF7A2E',        // adaptation: warm orange
  white: '#FFF4EE',       // adaptation: white
  core: '#FFFFFF',        // adaptation: the release's white-hot core
  char: '#2A2426',        // adaptation: dark charcoal
  deep: '#7A1020',        // adaptation: the dark crimson edge
  ink: '#120C0E',         // adaptation: the darkest shade
};

// ---------------------------------------------------------------- C: JUMP STOP
export const JUMP = {
  cooldown: 50,           // community: 50 s (rblxguide)
  // the choreography (observed DtMOXWilAh0 0:20-0:43: "jump forward toward the net, then another jump to shoot";
  // block it right before the first hop ends): gather, a forward hop, a two-foot stop, the universal jump shot
  gather: 0.12,           // adaptation: s the dribble is picked up (the ball comes to the hands)
  hop: 0.32,              // estimate: s of the forward hop (frames 0:24-0:27: about a third of a second)
  stick: 0.05,            // adaptation: s before touchdown the push stops (the stop compresses the momentum)
  stop: 0.12,             // adaptation: s of the jump-stop plant before the shot rises
  dist: 5,                // estimate: ft of the forward hop (about two and a half body widths in the clip)
  range: 28,              // estimate: ft - parity shoot.range.max, checked where the shot goes up
  assist: 0.2,            // adaptation: share of the miss chance forgiven (a sharp, set shot; still a shot)
  tooFar: 'Too far away from hoop!',   // adaptation: the shared range refusal
  margin: 1.2,
  follow: 3.0,            // adaptation: s the (freed) run follows the shot to its judgment (its events)
};

// ---------------------------------------------------------------- V: PRESSURE DEFENSE
export const PRESSURE = {
  cooldown: 40,           // community: 40 s (rblxguide)
  stance: 0.12,           // adaptation: s of the low stance (the center of gravity drops)
  slide: 0.34,            // adaptation: s of the defensive slide
  contact: 0.1,           // adaptation: s of the sweep at the ball
  recover: 0.25,          // adaptation: s back to guarding
  reach: 12,              // estimate: ft the slide covers at most (a quick slide, not a sprint)
  slideSpeed: 30,         // adaptation: ft/s cap
  touch: 3.2,             // estimate: ft - within this of the handler at the sweep, the ball is knocked away
  seek: 22,               // estimate: ft - a loose ball / an enemy handler this close is what it slides at
  deflect: 13,            // adaptation: ft/s the ball is knocked aside (loose: nobody's yet)
  deflectZ: 4,            // adaptation: ft/s up
  noCatch: 0.4,           // adaptation: s Clutch's own hands are off the knocked ball (the knock is not a steal)
  ankle: 1.2,             // estimate: s the countered Clutch is down (the universal failed-steal ankle break is used)
  whiffDist: 6,           // adaptation: ft the slide goes with nothing to slide at (the stick, else facing)
};

// ---------------------------------------------------------------- Awakening: CLUTCH UP
export const AWAKEN = {
  name: 'CLUTCH UP',      // community
  cine: 'clutch.clutchUp',
  hold: 3.2,              // adaptation: s the room holds for it (= the live script's dur)
  requiresBall: true,     // community: "Must be holding the ball to awaken"
  dur: 60,                // unknown: as the other Styles
  endOnSpent: true,       // adaptation: the Awakening ends once Clutch 3 is spent
  line: 'A RELIABLE ALL-ROUNDER WITH A CLUTCH SHOOTER\'S MENTALITY',  // community: the in-game description (quoted)
};

// ---------------------------------------------------------------- B (awakened): CLUTCH 3
export const THREE = {
  uses: 1,                // community: "One use"
  pts: 3,                 // community: "lands as a 3" (a special scoring transaction: never the spot's own value)
  // "from the 2-point line": inside the arc counts 3; beyond it the shot was a three already. Too close in is refused
  minD: 5,                // estimate: ft - a fadeaway needs room (a layup range spot is not "the 2-point line") (request 14: our own "too close", cut to the rim area)
  tooClose: 'Too close to the hoop!',  // adaptation
  range: 28,              // estimate: ft - where the fade lands, checked before it starts
  tooFar: 'Too far away from hoop!',
  // the choreography (request): a forward threat, the plant, backward separation, the fade, a controlled landing
  jab: 0.16,              // adaptation: s of the forward threat
  jabDist: 1.4,           // adaptation: ft
  plant: 0.1,             // adaptation: s of the plant
  fadeBack: 5,            // estimate: ft the universal back fade drifts during the rise (parity fade.dist ~5 ft; measured
                          //   5.0 ft in play-clutch, no stumble on landing: the drift stops before touchdown)
  assist: 0.55,           // adaptation: share of the miss chance forgiven (a signature shot: not automatic)
  // "Can sometimes fail to work" (community): not recreated - no source says it is designed; it reads as a bug
  follow: 3.2,            // adaptation: s the run follows the shot
};

// ---------------------------------------------------------------- Zone: HUSTLE
export const HUSTLE = {
  dur: 20,                // unknown: the framework's default
  speed: 1.08,            // unknown: "Slightly Faster" (community) - a modest x1.08 run speed while the ball is loose
  family: 'speed',        // the vol II rule: one speed family, no stacking with other speed buffs
};

// ---------------------------------------------------------------- the play layer: protection windows per phase
const steal = (kind, phase) => [[PROT.STEAL, kind, phase], [PROT.STEAL_ABILITY, kind, phase]];
export const PLAY = {
  // Jump Stop: the gather and the hop carry the ball in both hands (no dribble to beat): an ordinary steal can take it
  jumpProtect: [],
  // Clutch 3: the jab protects the ball (a held-ball jab), the fade is the universal shot (blockable)
  threeProtect: [...steal(PROT_KIND.DRIBBLE, 'jab')],
};

// ---------------------------------------------------------------- status ids
export const STATUS = { jumpShot: 'clutch.jump.shot', threeShot: 'clutch.three.shot', hustle: 'clutch.hustle.speed' };
