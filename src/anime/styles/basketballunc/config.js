// BASKETBALL UNC - every number of the Style in one place (request 11 §16; docs/anime/basketballunc.md). Units: feet,
// seconds (sim time), ft/s, radians. Each value carries one evidence tag (STYLES3-PLAN "Ground rules"):
//   official    the game showed it as text                     observed   frames looked at (research file)
//   community   a wiki / guide (rblxguide basketball-unc, read 2026-12-08)  estimate   a derivation (method given)
//   unknown     no source settles it: a provisional placeholder           adaptation an original top-down choice
// Evidence: docs/research/bbz-styles4-basketballunc.md. Reference (community): Miracle; C Cane Effect (60 s: off-ball
// two slams near the holder, 50% he drops it; on-ball knocks a near enemy down, no shot right after), V Unc Relay
// (60 s, ball: a pass the team-mate must return, protected; solo a layup) / Wheelchair Dash (60 s, no ball: steerable,
// slows, stops at the ball or the holder); Awakening OLD-SCHOOL BASKETBALL (ball) -> B Still Got It in Me (one use: a
// cutscene dribble past the defender and a dunk off a car), C Unc Block (one use: the cane near your hoop pulls a shot
// down loose by the basket); Zone OLDSCHOOL.
import { PROT, PROT_KIND } from '../../play/contracts.js';
import { GUARD_CATS } from '../../play/guard.js';

export const ID = 'basketballunc';

// ---------------------------------------------------------------- identity (request §16: warm gold, sepia, muted
// white, dark brown; the showcase's cane burst is pink-white / orange - mDyCLOokWtM 0:51-1:03 - kept as the hot core)
export const PALETTE = {
  main: '#E8B44A',        // request: warm gold
  sepia: '#A07848',       // request: sepia
  white: '#EFE6CF',       // request: muted white
  brown: '#3A2618',       // request: dark brown
  core: '#FFF6DE',        // observed: the burst's hot white core
  hot: '#FFB070',         // observed: the burst's orange
  ink: '#1A100A',
  // the props (adaptation: plain materials)
  wood: '#6B4423', woodHi: '#A06A3A', tip: '#2A1A10', steel: '#B8BCC4', steelHi: '#E4E8EE', seat: '#5A2E22', tyre: '#1E1C1E',
  car: '#4E7A4C', carHi: '#78A472', carDk: '#2E4A30', glass: '#9FC2C8', chrome: '#D8D8D0', lamp: '#FFF0B0',   // observed: an old green car (2:57-3:12)
};

const NEAR = 'Enemy player must be close to you!';    // observed: B:Z's toast (seen in the Silver showcase H8kdKVLHi8A)
const FAR = 'Too far away from hoop!';                // observed: the Unc Block toasts (mDyCLOokWtM, the awakened part)

// ---------------------------------------------------------------- C: CANE EFFECT (both variants, one cooldown)
export const CANE = {
  cooldown: 60,           // community
  // off the ball: two slams near the opposing handler
  offR: 9,                // estimate: ft - "near the holder" (the clip: about two body lengths)
  offNear: 'Enemy with the ball must be close!',  // adaptation (not seen)
  tap1: 0.3,              // adaptation: s - posture, the first contact (small)
  tap2: 0.3,              // adaptation: s - the forceful second contact (resolves)
  tail: 0.25,
  drop: 0.5,              // community: "a 50% chance he drops the ball" (seeded, the sim's own stream)
  popOut: 7,              // adaptation: ft/s the dropped ball rolls away from Unc
  popUp: 6,               // adaptation: ft/s up
  // on the ball: one strike that knocks a near enemy down
  onR: 8,                 // estimate: ft (mDyCLOokWtM 0:51-1:03: a burst that reaches a defender a few feet off)
  onNear: NEAR,
  strike: 0.35,           // adaptation: s (windup to the contact)
  down: 2.0,              // community: "knocked down for a few seconds" (estimate: the B:Z ankle length)
  noShoot: 1.2,           // community: "you can't shoot right after" (unknown: how long)
  cane: { w: 0.18, h: 3.1 },   // adaptation: ft - the prop held at the right hand
};

// ---------------------------------------------------------------- V (ball): UNC RELAY
export const RELAY = {
  cooldown: 60,           // community
  range: 40,              // estimate: ft - a team-mate within an ordinary pass
  speed: 52,              // adaptation: ft/s - "rapid" (above the ordinary pass)
  returnSpeed: 52,
  hold: 0.08,             // adaptation: s the team-mate holds it before the forced return
  maxT: 3.2,              // adaptation: s - the relay's whole window (then whatever is left is ordinary play)
  // solo (no eligible team-mate): the layup
  soloRange: 24,          // estimate: ft (refused farther: "You are too far away from the hoop!", observed 1:15-1:39)
  soloFar: 'You are too far away from the hoop!',
  soloTo: 4,              // adaptation: ft from the rim where the drive gathers
  soloSpeed: 26,          // adaptation: ft/s
  follow: 3,
};

// ---------------------------------------------------------------- V (no ball): WHEELCHAIR DASH
export const WHEEL = {
  cooldown: 60,           // community
  v0: 30,                 // adaptation: ft/s - the strong push off
  vMin: 8,                // adaptation: ft/s - it never quite stops on its own
  tau: 0.9,               // adaptation: s - v = vMin + (v0 - vMin) e^(-t / tau) ("gradually slows")
  turn: 3.2,              // adaptation: rad/s - steerable, not twitchy
  dur: 2.6,               // estimate: s (the clip, 2:21-2:45: a few seconds a run)
  stopR: 3.2,             // adaptation: ft - stops at the ball or its holder
  chair: { w: 2.6, h: 2.8 },   // adaptation: ft - the prop under him
};

// ---------------------------------------------------------------- Awakening: OLD-SCHOOL BASKETBALL (ball)
export const AWAKEN = {
  name: 'OLD-SCHOOL BASKETBALL',   // community
  cine: 'basketballunc.oldSchool',
  hold: 2.6,              // adaptation: s of the live cinematic
  dur: 60,                // unknown: as the other Styles
  endOnSpent: true,
};

// ---------------------------------------------------------------- awakened B: STILL GOT IT IN ME (one use)
export const STILL = {
  uses: 1,                // community
  minD: 18,               // estimate: ft - "near the 3-point line" (the clip starts it at the arc, 4:39-4:51)
  maxD: 30,               // estimate: ft
  far: FAR, near: 'Get to the 3-point line!',      // adaptation (the second: not seen)
  front: 'Someone must be infront of you!',        // observed: B:Z's toast (mDyCLOokWtM 4:39-4:51)
  frontR: 11, frontCone: 1.0,                      // estimate: ft, rad
  jab: [0.75, 0.25, 3.2, 0.16],    // adaptation: [side, forward, ft, s] - the deceptive crossover
  cross: [-1, 0.55, 5.4, 0.2],     // adaptation: back across, past him
  beat: 1.8,              // adaptation: s the beaten defender stays stunned
  carSpeed: 26,           // adaptation: ft/s the car carries him at the rim
  launchD: 9,             // adaptation: ft from the rim where he leaves the roof
  rideMax: 1.4,           // adaptation: s cap on the ride
  pts: 3,                 // observed: scored 3 (4:39-4:51)
  car: { w: 9.5, h: 4.0 }, // adaptation: ft - an old sedan, scaled to the game's figures (not real-world size)
  follow: 3,
};

// ---------------------------------------------------------------- awakened C (no ball): UNC BLOCK (one use)
export const UBLOCK = {
  uses: 1,                // community
  hoopR: 18,              // estimate: ft from his own rim ("near your hoop")
  far: FAR,
  notEnemy: 'Ball must have been shot from enemy!',   // observed (mDyCLOokWtM, the Unc Block part)
  notAir: 'Ball must be in the air',                  // observed (the same part)
  swing: 0.16,            // adaptation: s of the cane swing (resolves at its end)
  tail: 0.3,
  dropOut: 5,             // adaptation: ft from the rim (along the rim -> shooter line) where the ball comes down
  dropT: 0.55,            // adaptation: s the pulled ball takes to land there
};

// ---------------------------------------------------------------- Zone: OLDSCHOOL
export const OLDSCHOOL = {
  dur: 20,                // unknown
  ankle: 2,               // community: failed opposing steals: a 2 s ankle break
  whiffR: 6,              // adaptation: ft - a whiffed steal this close to him while he has the ball counts as failed
  range: 3,               // unknown: +ft of shooting range ("increased")
  charges: 2,             // community: two additional dribbles
  ballRun: 0.88,          // unknown: x on-ball run speed ("reduced")
};

// ---------------------------------------------------------------- the play layer: protection windows per phase
const steal = (kind, phase) => [[PROT.STEAL, kind, phase], [PROT.STEAL_ABILITY, kind, phase]];
export const PLAY = {
  still: [...steal(PROT_KIND.IFRAME, 'jab'), ...steal(PROT_KIND.IFRAME, 'cross'), ...steal(PROT_KIND.IFRAME, 'ride'),
    [GUARD_CATS.SCORE_CINE, PROT_KIND.IFRAME, 'ride'], [GUARD_CATS.KNOCK, PROT_KIND.IFRAME, 'ride']],
  solo: [...steal(PROT_KIND.DRIBBLE, 'drive')],
  // (q14-protect4) Cane Effect on the ball: the strike's windup is locked with the ball in his hands and needs an enemy
  // within 8 ft - "it floors whoever crowds him", so an ordinary steal into the windup just fails (i-frames); an
  // ability steal (a special counter) still meets it
  caneBall: [[PROT.STEAL, PROT_KIND.IFRAME, 'tap1'], [PROT.STEAL, PROT_KIND.IFRAME, 'tap2']],
};

export const STATUS = { noShoot: 'basketballunc.noShoot', zone: 'basketballunc.oldschool', still: 'basketballunc.still' };
export const FORM = { cane: 'basketballunc.cane', chair: 'basketballunc.chair', car: 'basketballunc.car' };
export const RNG = { cane: 'basketballunc.cane' };
