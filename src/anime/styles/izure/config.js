// IZURE - every number of the Style in one place (request 11 §15; docs/anime/izure.md). Units: feet, seconds (sim
// time), ft/s, radians. Each value carries one evidence tag (STYLES3-PLAN "Ground rules"):
//   official    the game showed it as text                     observed   frames looked at (research file)
//   community   a wiki / guide (rblxguide izure, read 2026-12-08)           estimate   a derivation (method given)
//   unknown     no source settles it: a provisional placeholder           adaptation an original top-down choice
// Evidence: docs/research/bbz-styles4-izure.md. Reference (community): C Instinct I / II / III, 15 s each (one chain:
// I builds the meter, II an erratic teleporting dribble, III blinds nearby opponents and fills the meter quickly);
// V Fast Step (no ball: a dash, stuns, never steals) / Last Push (ball: a 3 s auto dribble that counters steals, ending
// in a corner shot, a 2-point wraparound or a dash); Awakening SPEED DEMON (the meter built by the Instinct chain) ->
// C Fakeout, B Try Harder (one use: a cutscene, 3 points); Zone TOMOWARE.
import { PROT, PROT_KIND } from '../../play/contracts.js';
import { GUARD_CATS } from '../../play/guard.js';

export const ID = 'izure';

// ---------------------------------------------------------------- identity (request §15 palette, refined by the
// showcase: a cyan ring under him, the cutscene's blue / violet lightning with yellow sparks - 3yoPvg6NclI 4:03-4:12)
export const PALETTE = {
  main: '#2E9BFF',        // observed: neon blue
  cyan: '#5FF0FF',        // observed: the aura ring's cyan
  violet: '#9A5CFF',      // observed: electric violet
  white: '#EEF4FF',       // adaptation: pale white
  core: '#FFFFFF',
  deep: '#24206A',        // adaptation: dark indigo
  ink: '#0A0A24',
  spark: '#FFE45C',       // observed: the cutscene's yellow sparks (accents only)
};

const NO_BALL = 'Not usable without ball!';   // observed: B:Z's toast (3yoPvg6NclI 4:30)

// ---------------------------------------------------------------- C: the Instinct chain (one shared cooldown)
export const CHAIN = {
  cooldown: 15,           // community: 15 s each (one record shared by the three: registerSharedCooldown)
  expire: 30,             // adaptation: s without the next Instinct - the chain (and its meter) start again from I
  noBall: NO_BALL,
  // the Awakening meter each step leaves (set, never added: only a completed Instinct moves it)
  level: [0.22, 0.52, 1],  // observed: 22% after Instinct I (3yoPvg6NclI 0:57); II and III: estimate (III "quickly" fills it)
};
export const I1 = {
  cut: 0.12,              // adaptation: s of the burst - "very low end lag"
  dist: 6,                // estimate: ft (about three body widths in the clip, 0:20-0:27)
  tail: 0.04,             // adaptation: s of recovery (nearly none)
};
export const I2 = {
  segs: 4,                // estimate: four short displacements (frames 0:57-1:06)
  seg: 0.12,              // adaptation: s per displacement
  segDist: 4.2,           // estimate: ft per displacement
  turn: [0.45, 1.25],     // adaptation: rad off the intended direction, alternating sides (seeded: "unpredictable")
  tail: 0.06,
};
export const I3 = {
  burst: 0.22,            // adaptation: s
  dist: 8,                // estimate: ft
  blindR: 14,             // estimate: ft - "nearby opponents"
  blind: 1.6,             // unknown: s "briefly blinds"
  blindAmt: 0.85,         // adaptation: a strong desaturation and a dark vignette on those observers only (no flashing)
  tail: 0.08,
};

// ---------------------------------------------------------------- V (no ball): FAST STEP
export const FAST = {
  cooldown: 30,           // unknown
  dist: 18,               // estimate: ft (a long reposition dash, 0:27-0:51)
  dur: 0.26,              // adaptation: s
  hitR: 2.6,              // adaptation: ft of the swept body
  stun: 0.9,              // unknown: s ("can stun"; never steals: observed 0:27-0:51)
  tail: 0.1,
  hands: 0.45,            // adaptation: s after the dash his hands stay off a ball it shook loose
};

// ---------------------------------------------------------------- V (ball): LAST PUSH
export const LAST = {
  cooldown: 45,           // unknown
  dur: 3,                 // official: "Special auto dribble for 3 seconds!" (3yoPvg6NclI 2:33)
  speed: 1.1,             // adaptation: x run speed while it runs (family 'speed')
  reach: 7,               // adaptation: ft - a steal attempt within this meets the auto dribble
  evade: 2.6,             // adaptation: ft of the evasive sidestep
  evadeDur: 0.12,
  every: 0.35,            // adaptation: s between two evasions
  near: 10,               // estimate: ft - "no player near" ends it in the dash (observed 2:36)
  cornerSide: 15,         // estimate: ft off the rim line that counts as the corner (observed 3:39)
  wrapMaxD: 21,           // estimate: ft - the 2-point area: the wraparound (observed 3:09, scored 2)
  dashDist: 12,           // estimate: ft
  dashDur: 0.3,
  lane: 3.5,              // adaptation: ft - a body this close to the dash line bends it
  bend: 0.7,              // adaptation: rad the dash bends past that body (to his open side)
  wrapDist: 7,            // adaptation: ft of each wraparound leg
  wrapDur: 0.16,
  follow: 3,
};

// ---------------------------------------------------------------- Awakening: SPEED DEMON
export const AWAKEN = {
  name: 'SPEED DEMON',    // community
  cine: 'izure.speedDemon',
  hold: 2.3,              // adaptation: the request's 0-2300 ms timeline
  dur: 60,                // unknown: as the other Styles
  endOnSpent: true,
};

// ---------------------------------------------------------------- awakened C: FAKEOUT
export const FAKE = {
  cooldown: 20,           // unknown
  noBall: NO_BALL,
  // the route (request §15: false lateral, reversal, forward threat, backward correction, final separation):
  // [side (x the lateral unit), forward, dist ft, dur s]
  legs: [[1, 0, 2.4, 0.08], [-1, 0, 4.2, 0.1], [0, 1, 2.0, 0.08], [0, -1, 2.4, 0.08], [-0.6, -0.8, 4.5, 0.12]],
  stunR: 9,               // estimate: ft - the defender it disorients
  stun: 0.8,              // unknown: s
  range: 30,              // estimate: ft - parity shoot.range.max plus the separation
  tooFar: 'Too far away from hoop!',
  assist: 0.25,           // adaptation: share of the miss chance forgiven (an open shot; still a shot)
  follow: 3,
};

// ---------------------------------------------------------------- awakened B: TRY HARDER
export const TRY = {
  uses: 1,                // community
  range: 30,              // estimate: ft (refused farther: "Too far away from hoop!", observed 5:09)
  tooFar: 'Too far away from hoop!',
  noBall: NO_BALL,
  pts: 3,                 // community + observed: scored 3 (5:09-5:27)
  step: 0.18,             // adaptation: s of the first step (the afterimage stays in front of the defender)
  stepDist: 5,
  cuts: [[1, 0.6, 3.2, 0.1], [-1, 0.4, 3.6, 0.1], [0.8, -0.6, 3.0, 0.1]],   // [side, forward, ft, s]
  set: 0.12,              // adaptation: s - he plants for the release
  stun: 2.2,              // adaptation: s - the defender, beaten, holds still
  defR: 14,               // estimate: ft
  follow: 3.2,
};

// ---------------------------------------------------------------- Zone: TOMOWARE
export const TOMOWARE = {
  dur: 20,                // unknown
  charges: 1,             // unknown: +1 dribble move charge ("stronger dribbling")
  speedMul: 1.2,          // unknown: x dribble move speed ("faster dribbling")
  window: 0.6,            // adaptation: s of each protection window, renewed while he holds the ball
};

// ---------------------------------------------------------------- the play layer: protection windows per phase
const steal = (kind, phase) => [[PROT.STEAL, kind, phase], [PROT.STEAL_ABILITY, kind, phase]];
export const PLAY = {
  i1: [...steal(PROT_KIND.IFRAME, 'cut')],
  i2: [...steal(PROT_KIND.IFRAME, 'blur')],
  i3: [...steal(PROT_KIND.IFRAME, 'burst')],
  fake: [...steal(PROT_KIND.DRIBBLE, 'route')],
  try: [...steal(PROT_KIND.IFRAME, 'step'), ...steal(PROT_KIND.IFRAME, 'cuts'), ...steal(PROT_KIND.IFRAME, 'set'),
    [PROT.BLOCK, PROT_KIND.IFRAME, 'set'], [PROT.BLOCK_ABILITY, PROT_KIND.IFRAME, 'set'], [GUARD_CATS.SCORE_CINE, PROT_KIND.IFRAME, 'set']],
  // Last Push's auto dribble and Tomoware: an ability steal or a knock meets the dribble (the stealer's ankles break)
  last: [PROT.STEAL, PROT.STEAL_ABILITY, GUARD_CATS.EVADE],
  tomoware: [PROT.STEAL_ABILITY, GUARD_CATS.KNOCK],
};

export const STATUS = { last: 'izure.lastPush', fakeShot: 'izure.fake.shot', tomoware: 'izure.tomoware', fastSlow: 'izure.fast.stun' };
export const RNG = { i2: 'izure.instinct2' };
