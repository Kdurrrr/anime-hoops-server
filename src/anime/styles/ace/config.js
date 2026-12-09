// ACE - every number of the Style in one place (directive 10 §6; docs/anime/ace.md). Units: feet, seconds (sim time),
// ft/s, radians. Each value carries one evidence tag (STYLES3-PLAN "Ground rules"):
//   official    the game showed it as text (a toast, a tile, a counter)        observed   frames looked at (A02)
//   community   a wiki / guide / narrator (docs/research/bbz-styles-vol3.md §3) estimate   a derivation (method given)
//   unknown     no source settles it: a provisional placeholder                adaptation an original top-down choice
// Reference version: the Ace rework live 2025-06-06 (IKRLCZYPQKI; wiki page edited 2026-09-24): C = Athletic Drive (on
// ball) / Instinct Dash (off ball), one cooldown; V = Athletic Fade; awakening THE BEST OF THE BEST -> C 100% Drive,
// V Too Easy, B Missile (one use each). Zones: Street Dribbler (Mythic), Formless (Limited, off the pool).
// Cooldowns read on the private test server (~10 s) are ignored (research §3.4): 60 / 60 / 50 s.
// Scale: a sprint is 15 ft/s (parity move.run), a body ~2 ft across, the paint 16 x 19 ft, the arc 23.75 ft.
import { PROT, PROT_KIND, CAUSE } from '../../play/contracts.js';

export const ID = 'ace';

// ---------------------------------------------------------------- identity (directive §6.2; fx/profiles3.js ACE_PAL)
export const PALETTE = {
  main: '#387FFF',        // adaptation: directive §6.2 electric blue
  cobalt: '#1948D2',      // adaptation: directive §6.2 deep cobalt
  cyan: '#CCEDFF',        // adaptation: directive §6.2 cyan-white
  navy: '#081634',        // adaptation: directive §6.2 midnight navy
  indigo: '#252063',      // adaptation: directive §6.2 dark indigo
  core: '#EAF7FF',        // adaptation: directive §6.2 pale blue impact core
};

// ---------------------------------------------------------------- C (on ball): ATHLETIC DRIVE
export const DRIVE = {
  cooldown: 60,           // community: 60 s (wiki; rblxguide) - shared with Instinct Dash (one C cooldown)
  // the phases (directive §6.3: loose stance, first acceleration, extended drive, finishing check)
  loose: 0.14,            // adaptation: s of the loose stance (ball into an odd spot, shoulders relaxed)
  step: 0.2,              // adaptation: s of the aggressive first step
  drive: 1.75,            // unknown: the seed suggests 2.2 s total (loose + step + drive + recover ~ 2.2 s)
  recover: 0.12,          // adaptation: s of the plant back into ordinary dribbling
  stepSpeed: 27,          // adaptation: ft/s of the first step (~1.8x a sprint)
  speed: 22,              // estimate: ft/s of the drive - the seed's 30 ft over ~1.4 s of travel, rounded up to a
                          //   "get across the field seamlessly" pace (wiki): ~5.4 + 38 = ~44 ft at most
  seg: 0.1,               // adaptation: s per drive leg (the heading is re-read between legs)
  turnRate: 2.6,          // adaptation: rad/s the drive's heading may turn toward the stick ("allow appropriate
                          //   directional influence", directive §6.3; the wiki gives no steering rule) - the AI's drive
  freeSteer: true,        // adaptation (the user's request 2026-12-06): "the player can freely walk around while doing it" - a human's
                          //   drive goes where the stick points the moment it points there, stops when the stick is let
                          //   go (the drive's frames and protection keep running), and a court edge stops him instead of
                          //   ending the move
  freeSeg: 0.05,          // adaptation: s per steering leg in free steering (the stick is re-read this often)
  iFrames: true,          // community: "I-frames" (wiki) - steals refused for the whole drive...
  stealAnkle: true,       // community: "...ankle-breaking anybody who attempts to steal" (wiki): DRIBBLE frames, so an
                          //   ordinary or an ability steal into them ankle-breaks the stealer (play/protect.js)
  immune: [CAUSE.ABILITY_ANKLE],   // adaptation: the i-frames also shrug off another Style's ability ankle break
                          //   (never a stun, a knockback or a cinematic: Ace must not win every interaction)
  knockMax: 1,            // community: "Knocks down one opponent in front" (wiki)
  knockR: 2.6,            // estimate: ft centre to centre - body contact (~1.3 body widths)
  knockCone: 0.8,         // adaptation: rad half-angle around the run's heading ("in front")
  knockCause: CAUSE.ABILITY_ANKLE, // adaptation: the knockdown is the universal ankle-break fall (play.ankle)
  autoDunkRange: 9,       // community + estimate: "finishing this move near the net" (wiki); the seed's 9 ft
  autoDunkMin: 2.5,       // adaptation: ft - closer than this (under the rim) the dunk has no room: no auto-dunk
  margin: 1.2,            // adaptation: ft the drive stays inside the legal court
};

// ---------------------------------------------------------------- C (off ball): INSTINCT DASH
export const INSTINCT = {
  cooldown: 60,           // community: 60 s, shares C with Athletic Drive (wiki)
  prep: 0.08,             // adaptation: s of the glint and the backward compression
  maxDur: 2,              // community: "toward the ball for 2 seconds" (grindnstrat 2025-06-06)
  speed: 30,              // unknown: the seed's suggested 2.0x run speed (15 ft/s)
  turnRate: 3.2,          // adaptation: rad/s - pursuit updated "within controlled limits" (directive §6.4)
  seg: 0.1,               // adaptation: s per pursuit leg
  reachBall: 2.0,         // adaptation: ft - "instantly ends upon reaching the ball" (wiki): within this of the ball
  reachCarrier: 2.4,      // adaptation: ft - reaching the carrier ends it too (then an ordinary steal is his choice)
  lead: 0.25,             // adaptation: s of ball travel predicted (a flight is chased where it will be)
  iFrames: true,          // community: "I-frames" (wiki) - ordinary and ability steals... (no ball: kept for parity)
  immune: [CAUSE.ABILITY_ANKLE, CAUSE.FAILED_STEAL_ANKLE],   // adaptation: what the i-frames shrug off while dashing
  dribbleable: true,      // community: "Dribbleable" (wiki): the carrier's evasive dribble breaks the pursuit...
  dribbleR: 7,            // adaptation: ...when Ace is this close to him as the dribble bursts (Ace loses the track)
  jumpOk: true,           // community: "Can jump mid-dash to block" (wiki) - the compatibility rule: the dash never
                          //   takes the action slot, so ACT.JUMP (and its block window) starts during it
};

// ---------------------------------------------------------------- V: ATHLETIC FADE
export const FADE = {
  cooldown: 50,           // community: 50 s (wiki; rblxguide)
  // observed: crossovers 6:40.2-6:40.6, a blue burst 6:40.8, the dash 6:41.0-6:41.6, release ~6:41.6 (IKRLCZYPQKI)
  cross: 0.3,             // observed: s per crossover (two in ~0.6 s)
  dash: 0.32,             // observed (~0.6 s seen incl. the gather; ours is shorter: the universal shot's prep adds 0.2)
  set: 0.06,              // adaptation: the plant before the release
  // total startup to release ~ 0.3 + 0.3 + 0.32 + 0.06 + shoot.prep 0.2 + shoot.release 0.35 = 1.53 s (observed 1.4 +-0.1)
  crossDist: 2.2,         // adaptation: ft each crossover shifts the body ("2 crossovers in one direction", wiki)
  dashDist: 11,           // unknown: the seed's suggested 12 ft
  dashBack: 0.35,         // adaptation: share of the dash that goes away from the rim (a fade)
  range: 36,              // adaptation: ft from the rim - usable "around or beyond the arc" (wiki "works from a little
                          //   bit further distance"); past the arc's reach the universal shot's own range rule applies
  assistFrom: 20.5,       // community + adaptation: "enhanced auto aim near and past the 3 point line" (wiki): the
                          //   release spot at least this far from the rim (the arc 23.75 ft less ~3 ft)
  assist: 0.6,            // estimate: share of the miss chance the auto aim forgives (pp.shoot.aimAssist; 1 would be
                          //   a sure shot: the fade stays a shot - contest and range still count)
  assistDur: 1.6,         // adaptation: s the assist status lasts (covers the shot's prep and rise)
  iFrames: true,          // community: "I-frames" (wiki): steals refused through the crosses and the dash
  knockMax: 1,            // community: "knocks down one opponent in front" (wiki)
  knockR: 2.4,            // estimate (as the drive)
  knockCone: 0.8,         // adaptation
  margin: 1.2,
};

// ---------------------------------------------------------------- Awakening: THE BEST OF THE BEST
export const AWAKEN = {
  name: 'THE BEST OF THE BEST',   // community (wiki; rblxguide)
  cine: 'ace.bestOfTheBest',      // A09's scene / hold id (anim.md §13.6: the room holds 3.2 s)
  requiresBall: true,     // community: "Requires Ball" (wiki)
  dur: 60,                // unknown: the seed suggests 60 s (Thief's measured ~60 s)
  endOnSpent: true,       // adaptation: the Awakening ends once all three one-use moves are spent
  line: 'THE ONLY ONE THAT CAN FINISH THIS, IS ME.',   // official subtitle (IKRLCZYPQKI 7:20-7:21), the caption
};

// ---------------------------------------------------------------- C (awakened): 100% DRIVE
export const HUNDRED = {
  uses: 1,                // official tiles + community: one use per Awakening
  wrongSide: 'Wrong side of court!',        // official toast (IKRLCZYPQKI 7:32-7:33)
  prompt: 'MOVE AROUND TO SELECT DIRECTION!', // official prompt (7:37.7-7:42.0)
  // own half only (community wiki "Must be on your side of the court"). On a HALF-court game (1v1) there is no own half
  // to start from: adaptation - "your side" is behind the 3-point line by this margin (the back of the half court)
  halfcourtDepth: 24.5,   // adaptation: ft from the rim
  // the planning hold (play.plan; A07 parity abilities3.js gives the defaults; ours are the Style's own choice)
  timeout: 6,             // estimate: 4.3 s of planning seen; a timeout shorter than the 10 s takeover wait (play.plan
                          //   clamps any value to 9 s)
  maxLen: 47,             // estimate: "~ half a court" (route seen from the halfway circle to the paint)
  grow: 11,               // estimate: 47 ft over the ~4.3 s of planning seen
  turnRate: 1.8,          // unknown: rad/s - the route's curvature limit ("left/right controls", wiki)
  minLen: 8,              // adaptation: ft - a shorter route is invalid: the move ends safely, nothing run
  inset: 1.5,             // adaptation: ft the route stays inside the court lines
  policy: { leave: 'cancel', release: 'cancel', takeover: 'cancel' },   // adaptation (directive §6.7 / §11): a disconnect
                          //   or a controller swap during the planning cancels it safely (nothing is spent)
  exec: 2.7,              // observed: execution ~2.7 s (+-0.17) for a full route (7:42.0-7:44.7)
  minSpeed: 12,           // adaptation: ft/s - a short route still runs at least this fast (a full route: len / exec)
  maxSpeed: 30,           // adaptation: ft/s - and never faster than a dash
  knockR: 2.6,            // estimate: ft - defenders the route runs through are knocked down (once each)
  points: 2,              // community + observed: ending in the paint = a cutscene dunk, 2 points (0->2 at 7:49)
  finish: 2.2,            // adaptation: s the dunk has to land before the move lets go
  counter: 'judgement.gavelSlam',   // community: the one named counter (Judgement is not in this game: none applies)
};

// ---------------------------------------------------------------- V (awakened): TOO EASY
export const TOO_EASY = {
  uses: 1,                // official tiles + community: one use per Awakening
  needClose: 'Opponent must be close!',   // community: "Opponent must be close" (wiki note)
  needPaint: 'Must be inside the paint!', // community: "Must be inside the paint" (wiki note)
  close: 8,               // estimate: the seed's <= 8 ft
  lock: 0.3,              // adaptation: = A09's template 'lock'
  // the seven escalating crossovers (A09's TOO_EASY_SEGMENTS lengths x the template's tempo, anim/templates3.js)
  beats: [0.273, 0.32, 0.323, 0.276, 0.252, 0.272, 0.3],   // adaptation: s each (2.02 s in all)
  // adaptation: each beat's body shift [forward, right] in ft, relative to the line Ace -> defender (directive §6.8:
  // low left + shoulder fake, aggressive right, between the legs, a short backward hesitation, a forward feint, a sharp
  // lateral, the explosive change into the takeoff) - never seven identical left-rights
  moves: [[0, -1.1], [0.2, 1.7], [0, -0.7], [-1.0, 0], [0.9, 0.2], [0, -1.6], [0.5, 0.9]],
  lockDur: 0,             // adaptation: computed below (the defender's cinematic hold = lock + the seven beats + takeoff)
  takeoff: 0.25,          // adaptation: = the template's takeoff
  rise: 0.55,             // adaptation: s of the leap (the dunk's rise: real elevation over the defender)
  hang: 0.3,              // adaptation: s on the rim
  after: 0.5,             // adaptation
  points: 2,              // estimate: a dunk
};

// ---------------------------------------------------------------- B (awakened): MISSILE
export const MISSILE = {
  uses: 1,                // official tiles + community
  tooFar: 'Too far away from hoop!',      // official toast (IKRLCZYPQKI 7:56.8-7:57.2)
  range: 30,              // unknown: the seed's 30 ft (just beyond the arc; failed from ~half court)
  hop: 0.26,              // observed: the short diagonal dash ~8:00.2 (activation ~8:00.0)
  hopDist: 5.5,           // adaptation: ft of the hop (forward-left: "a quick jump forwards to the left", wiki)
  hopSide: 0.75,          // adaptation: share of the hop that is sideways (A or D picks the side; default left)
  hopUp: 6,               // adaptation: ft/s of vertical take-off speed (a little jump: real elevation, ~0.6 ft)
  windup: 0.1,            // adaptation: s the ball is held at the odd spot before the throw
  // the flight: the fastest arc that still drops cleanly through the ring - its entry slope (tan of the descent angle)
  // fixes the time: tau = sqrt(2 (slope D + (rim z - release z)) / g). ~1.0 s from 18 ft (measured), more from the arc, where
  // an ordinary jump shot flies 1.6-1.8 s (parity shoot.flight). A flatter "laser" clanks off the rim in the engine's
  // ball physics (tried: 0.6 s from 18 ft hits the front of the ring)
  entrySlope: 0.85,       // adaptation: probed on the engine's rim - 0.62 clanks off the back iron, 0.8 and 1.0 drop clean
  flightMin: 0.5,         // adaptation: s
  flightMax: 1.25,        // adaptation: s (the run's flight phase waits this long at most for the judge)
  // observed: activation to score ~1.0 s (IKRLCZYPQKI 8:00.0 -> 8:01); ours: hop 0.26 + windup 0.1 + ~1.0 = 1.34 s (measured)
  recover: 0.25,          // adaptation
  relZ: 7.5,              // adaptation: ft above the feet at the release - a throw from the shoulder in the hop
  // counterplay (community: "Can be blocked with abilities"): ordinary block jumps can't touch it (PROT.BLOCK through
  // the windup and the flight); an ABILITY block volume (Lock's Hands Up, Giant's Snatch Block stance, Emperor's
  // Reach) can, on the held ball and on the flight's first part
  blockableFlight: 0.6,   // adaptation: share of the flight an ability volume may still touch (the rising part)
  sure: true,             // adaptation: the reference scored every time it was seen (2->4); the throw has no release
                          //   error (it is the move), but blocks by abilities still count. Set false to roll the
                          //   universal odds instead
  missBy: 2.2,            // adaptation: ft the aim point moves off the rim on a rolled miss (sure: false only)
};

// ---------------------------------------------------------------- T: STREET DRIBBLER (Mythic Zone)
export const STREET = {
  dur: 20,                // unknown: the framework's default
  extraDribble: 1,        // community: "an extra dribble" (in-game text quoted on the wiki): a 4th ordinary charge
  ballSpeed: 1.15,        // unknown: the seed's suggested x1.15 ("makes you faster with the ball")
  family: 'speed',        // vol II rule: one speed family, no stacking with other speed buffs
  // "The movement speed doesn't effect the dribble speed" (community, wiki): no dribble.speedMul
};

// ---------------------------------------------------------------- T (hidden): FORMLESS (Limited, off the pool)
export const FORMLESS = {
  enabled: false,         // community: Limited, "permanently unobtainable" - registered hidden, on only by config
  version: 'current',     // community (wiki 2026-10-11): 'current' = normal shot speed + full no-look aim assist inside
                          //   the 2-point area; 'legacy' = the old near-instant release + full assist everywhere.
                          //   Never both (directive §6.11)
  dur: 20,                // unknown: the framework's default
  assist: 1,              // community: "full aim assist" (pp.shoot.aimAssist)
  legacyPrep: 0.35,       // community "near-instant wind-up" -> estimate: x0.35 of shoot.prep / shoot.release
};

// ---------------------------------------------------------------- the play layer: protection windows per phase
const steal = (kind, phase) => [[PROT.STEAL, kind, phase], [PROT.STEAL_ABILITY, kind, phase]];
export const PLAY = {
  driveProtect: [...steal(PROT_KIND.DRIBBLE, 'loose'), ...steal(PROT_KIND.DRIBBLE, 'step'), ...steal(PROT_KIND.DRIBBLE, 'drive')],
  fadeProtect: [...steal(PROT_KIND.DRIBBLE, 'cross1'), ...steal(PROT_KIND.DRIBBLE, 'cross2'), ...steal(PROT_KIND.IFRAME, 'dash'), ...steal(PROT_KIND.IFRAME, 'set')],
  // Instinct Dash protects through play.move.dash's own windows (the dash never takes the action slot)
  instinctProtect: [PROT.STEAL, PROT.STEAL_ABILITY],
  streetPP: { 'pp.move.ballRun': { mul: STREET.ballSpeed } },
  streetCharges: { 'pp.dribble.charges': { add: STREET.extraDribble } },
};

TOO_EASY.lockDur = TOO_EASY.lock + TOO_EASY.beats.reduce((s, b) => s + b, 0) + TOO_EASY.takeoff;

// ---------------------------------------------------------------- dev forces / rng streams / status ids
export const FORCE = { fadeSide: 'ace.fade.side', missileSide: 'ace.missile.side' };
export const RNG = { missile: 'ace.missile.roll', loose: 'ace.loose' };
export const STATUS = {
  driveImmune: 'ace.drive.iframes', instinctImmune: 'ace.instinct.iframes', fadeAssist: 'ace.fade.assist',
  tooEasyLock: 'ace.tooEasy.lock', streetSpeed: 'ace.streetDribbler.speed', streetHands: 'ace.streetDribbler.hands',
  formless: 'ace.formless.aim',
};
