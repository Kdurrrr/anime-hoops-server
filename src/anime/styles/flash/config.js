// FLASH - every number of the Style in one place (brief s.2). Units: feet, seconds (sim time), ft/s, radians.
// Each value says where it comes from:
//   wiki   docs/research/anime-styles-wiki.md s.5 (RG-F, BZW-F, RG-AWK, SK-REF, GS)
//   video  docs/research/anime-styles-video.md "FLASH" (kr2D, Ba4t)
//   spec   docs/requests/06-anime-styles.md s.9 (a suggested range we stayed inside)
//   invented  ours: the sources give nothing; chosen to sit sanely next to the street game's physics
// The street game for scale: a sprint is ~15-17 ft/s (dribble/tuning.js tiers), the half court is 47 x 50 ft, a body
// is ~2 ft across, the 3-point arc 23.75 ft (shoot/calibration.js).

import { PROT, PROT_KIND } from '../../play/contracts.js';

export const ID = 'flash';

// ---------------------------------------------------------------- identity (pick screen, HUD)
export const PALETTE = {
  main: '#ffd23a',        // video: gold lightning #FFD23A
  awaken: '#40c8f0',      // video: cyan bolts mixed in during the awakening (Ba4t)
  zone: '#fffbe0',        // spec 9.1: white-hot electricity
  gold: '#ffae19',        // spec 9.1: bright gold
  amber: '#f0a020',       // video: amber #F0A020
  orange: '#f57d19',      // spec 9.1: warm orange
  dark: '#8d4d0a',        // spec 9.1: dark amber
  dust: '#a0602a',        // video: orange-brown dust smear
  core: '#fffbe0',        // spec 9.1: white-hot core
  cyan: '#40c8f0',        // video
  violet: '#c8a8ff',      // video: the white-violet flash as the Quickstep reaches the paint
};

// ---------------------------------------------------------------- passive (always on while equipped)
// invented: Flash "visibly accelerates and plants" (spec 9 intro) - a small edge in getting going and cutting, never
// top speed (the abilities are where Flash is fast)
export const PASSIVE = { accel: 1.05, cut: 1.04 };

// ---------------------------------------------------------------- Dash (C)
export const DASH = {
  cooldown: 50,           // wiki: 50 s (RG-F, BZW-F); no stamina cost since 2025-10-03 (SK-REF)
  // the movement curve (spec 9.3: compression, very rapid acceleration, burst, controlled deceleration, foot plant).
  // video: instant, ~0.3 s, one white body frame, a burst of ~3-4 body lengths
  prep: 0.06,             // invented (video: "anticipation: none; instant" - one white frame; spec asks for a brief compression)
  accel: 0.05,            // invented: s at accelK x speed
  burst: 0.22,            // invented: s at full speed
  decel: 0.08,            // invented: s at decelK x speed
  plant: 0.14,            // invented: the foot plant (no drive; the body brakes to its own top speed)
  speed: 52,              // invented: ft/s at full burst (~3x a street sprint: supernatural, still readable at 0.3 s)
  accelK: 0.5,            // invented
  decelK: 0.42,           // invented
  // total ~ 52*(0.05*0.5 + 0.22 + 0.08*0.42) = 14.5 ft (invented; video ~3-4 body lengths, spec "relative to court
  // dimensions": about a third of the half court's width)
  phase: true,            // invented: Flash slips through bodies during accel + burst (core: addBodyPairFilter)...
  solidVs: ['field'],     // ...except an opponent holding a status of these categories (a LOCK Hands Up field
                          //   holder stands his ground: directive s.12 "Lock can protect driving lanes")
  // SHOOT! unlock (wiki RG-F: "must follow a Dash near the 3-point line"; awakened only)
  threeNear: 4,           // invented: ft from the 3-point line (either side) where the dash ends
  shootWindow: 4,         // invented: s the SHOOT! follow-up stays in the C slot (spec 9.6 "temporarily unlock")
};

// ---------------------------------------------------------------- Quickstep Drive (V)
export const QUICK = {
  cooldown: 40,           // wiki: 40 s (RG-F, BZW-F)
  // timeline (video kr2D 0:31.3: "two gold bursts in a zigzag ~0.4 s apart ... ~1 s total")
  plant: 0.1,             // invented: the first foot plant (burst 1; the arrow press for the dribble engine's move)
  cross: 0.3,             // invented: the ball crosses (the dribble engine's own move) -> burst 2 at 0.4 s (video)
  burst: 0.26,            // invented: s of the drive to the new side
  decel: 0.08,            // invented
  recover: 0.12,          // invented
  speed: 34,              // invented: ft/s on the burst (~2x a sprint; ~8.8 ft)
  decelK: 0.5,            // invented
  crossAngle: 0.96,       // invented: rad off the facing toward the new side (55 deg: across and past)
  burstAngle: 0.61,       // invented: rad for the diagonal burst (35 deg)
  backSpeed: 26,          // invented: ft/s on the back dribble's retreat (~6 ft: "immediate shooting or passing space")
  backAngle: 0.26,        // invented: rad the retreat bends away from the defender
  // variant choice from the stick (WASD) direction relative to the body's facing (spec 9.4 "from the player's movement,
  // orientation, opponent position, and distance to the basket"): all invented
  fwdMax: 0.35,           // |angle| below: straight ahead (cross away from a defender in front, else a diagonal burst)
  diagMax: 0.96,          // below: a diagonal burst that way
  sideMax: 2.18,          // below: a crossover that way; beyond: the back dribble
  frontRange: 8,          // ft: a defender this close and in front makes "straight ahead" a crossover away from him
  frontCone: 0.7,         // rad half-angle for "in front"
  // near-rim Eurostep (wiki RG-F: "near the hoop it does a layup"; video caption "Using near the basket, it auto layup")
  rimRange: 12,           // invented: ft from the attacking hoop
  rimMin: 3,              // invented: closer than this is a putback, not a Eurostep
  rimCone: 1.4,           // invented: rad - the hoop must be within this of the stick / facing
  attackSpeed: 26,        // invented: ft/s
  attackMin: 9,           // invented: ft/s - never slower: the gather must be a running one for the engine's Eurostep
  gatherLead: 0.57,       // engine (shoot/finish.js driveRead): ~s of travel it projects from the gather to the release
  gatherPad: 1.5,         // invented: ft short of the rim that projected release should land
  finish: 1.2,            // invented: s the run waits for the shot to start (then the engine's finish owns the body)
  // the defender reaction (spec 9.4: "brief ankle-break or off-balance ... start around 0.8-1.2 s")
  ankleR: 6.5,            // invented: ft - eligible defenders within this of the handler...
  ankleCone: 1.3,         // invented: ...inside this half-angle (rad) in front of the handler...
  ankleFacing: 1.25,      // invented: ...and facing the handler within this (rad): only someone guarding him bites
  ankleRead: 2.5,         // invented: ft - a defender already this far onto the new side read it: no ankle
  ankleMax: [1.2, 0.8],   // spec range: s down at 0 ft .. at ankleR
  offBalance: 0.6,        // invented: s of the back dribble's off-balance stun (a standing wobble, no fall)
  leanV: 3,               // invented: ft/s a defender must be moving the wrong way for a straight burst to drop him
  maxVictims: 2,          // invented: never more than this many in one move (3v3) - "not every opponent nearby"
  dribbleWait: 0.55,      // invented: s the dribble engine has to take the press before the run stops watching
};

// ---------------------------------------------------------------- SHOOT! (awakened follow-up of Dash)
export const SHOOT = {
  cooldown: 40,           // wiki: 40 s (RG-F, RG-AWK)
  side: 'right',          // wiki: "always teleports to the right" (RG-F, BZW-F) - reference-faithful default.
                          //   'right' / 'left' are relative to the shooter facing the hoop; 'open' (adaptation, spec
                          //   9.6) picks the side away from the nearest defender. Documented in docs/anime/flash.md.
  dist: 7,                // invented: ft of the lateral reposition
  minDist: 2.5,           // invented: if the sideline leaves less than this, the move goes the other way (documented)
  spark: 0.06,            // invented: s - the afterimage forms at the start point
  zip: 0.09,              // invented: s - the lateral streak (three blinks: whole-body moves with collision)
  zipSteps: 3,            // invented
  set: 0.1,               // invented: s - arrive in a white-gold flash, square up (the defender sees the move: no shot yet)
  range: 30,              // invented: ft - SHOOT! needs a real shot from where you are
  timeout: 1.2,           // invented: s the shot may take to start (engine.launchExact)
};

// ---------------------------------------------------------------- I HAVE ALREADY WON (awakened B)
export const WON = {
  uses: 1,                // wiki: one use (RG-F) - per Awakening (`uses`; the awakening has endOnSpent: false)
  range: 30,              // invented: ft to the ball carrier
  // video kr2D 1:14-1:21: "holds still for ~3 s before the strike (stillness sells speed)"; in play ours is short
  still: 0.22,            // invented: s - the energy compresses, the aura dims (the one tell: a quick pass beats it)
  zip: 0.14,              // invented: s - the zigzag (whole-body blinks with collision)
  zipSteps: 4,            // invented
  zigWidth: 3,            // invented: ft the zigzag swings off the line
  reveal: 0.16,           // invented: s - the silhouette behind the carrier; the delayed impact
  strike: 0.06,           // invented
  recover: 0.45,          // invented: s of the recovery dash to the ball
  behind: 2.4,            // invented: ft behind the carrier's back (or beside him when behind is blocked)
  knockSpeed: 7,          // invented: ft/s the ball pops toward the recovery side
  knockUp: 3,             // invented: ft/s up
  knockTo: 4.5,           // invented: ft from the carrier the ball is aimed at (inside the legal court)
  noCatch: 0.8,           // invented: s the carrier can't re-catch it (engine default 0.6)
  victimStun: 0.45,       // invented: s the carrier stands stunned (video: "frozen in his smile, left empty-handed")
  recoverSpeed: 34,       // invented: ft/s
};

// ---------------------------------------------------------------- Awakening: I AM SPEED
export const AWAKEN = {
  dur: 30,                // invented: the wiki gives no timer (RG-AWK); the framework's default, kept explicit
  // invented "energized movement" (spec 9.5 phase 4): a modest edge in getting going and cutting while awakened
  caps: { accel: 1.12, cut: 1.1, sprintMul: 1.05 },
  cine: 3.6,              // invented within the brief: s of the cinematic (video ~9.3 s; ours 3-5 s, same beats)
};

// ---------------------------------------------------------------- Zone: SPEED DRIBBLE
// wiki (RG-SD): "Dribbles travel much further, making you faster while dribbling." Numbers: not given.
export const ZONE = {
  dur: 20,                // invented: no source gives a zone time (balance.js ZONE.dur default, kept explicit)
  exit: 1.4,              // spec 9.8: dribble displacement 1.30-1.50 - each move's push-off out of the plant (mv.*.exit)
  width: 1.3,             // spec 9.8 (low end): how far the ball travels across in a move (mv.*.width)
  push: 1.4,              // spec 9.8: how far ahead the ball is pushed at speed (sprintPush)
  run: 1.2,               // spec 9.8: on-ball movement 1.15-1.25 (runSpeed, only while holding the ball)
  control: 1.2,           // invented: the speed the hands stay clean at scales with it (moveControlSpeed, dribbleControlSpeed)
};

// ---------------------------------------------------------------- the play layer (directive 07 §21.5, §22; play.js)
// Only with the play layer on. protect: [category, kind, phase] windows on the ability's slot (play/contracts.js PROT,
// PROT_KIND; i-frames: a steal into them just fails). Distances in ft; everything else as above.
export const PLAY = {
  dash: {
    // Dash = play.move.dash in the same segments (walls, the slot, steady footing); the slot covers prep..decel and
    // is given back at the foot plant, so a dunk, a shot or a dribble can follow at once
    protect: [[PROT.STEAL, PROT_KIND.IFRAME, 'accel'], [PROT.STEAL, PROT_KIND.IFRAME, 'burst']],   // invented: a body
                          //   that slips through others can't be poked while it does (ordinary steals only: ability steals
                          //   and blocks still land)
    crashGap: 2.2,        // invented: ft centre to centre where a dash into a solid field holder (LOCK's dome) plants
    crashLead: 0.03,      // invented: s of travel looked ahead (a substep or two at burst speed)
  },
  quick: {
    // Quickstep = the universal evasive dribble (play.dribble.evade, free: the ability pays no charge), its own
    // distance per variant; the dribble's own frames protect it (dribble frames: a steal into them ankle-breaks)
    dist: { left: 9, right: 9, burstLeft: 9, burstRight: 9, back: 6 },   // invented (= the old burst lengths)
    euroTo: 3,            // invented: ft from the rim the Eurostep's dribble ends (inside layup.maxD 4 ft: a layup)
    euroMax: 9,           // invented: the Eurostep dribble's longest reach
    protect: [],          // the plant: none (the dribble's own frames start with its burst)
  },
  shoot: {
    // SHOOT! = the blinks, then the universal shot (play.shoot.begin, still blockable in its rise) with a short-lived
    // status that makes it certain: pp caps on the universal range and aim keys (no release error, wiki RG-F)
    sureDur: 1.5,         // invented: s the certainty lasts (the shot's prep + rise is ~0.55 s)
    sureAssist: 1,        // (frac) pp.shoot.aimAssist: the whole aim error forgiven
    protect: [],          // none: the reposition is visible, the shot is blockable
  },
  won: {
    // I HAVE ALREADY WON = play.steal.resolveAbility at the strike (the steal and protect rules, the ball by
    // play.ball.transfer): a protected dribble beats it (dribble frames: Flash is ankle-broken), a pump fake's
    // i-frames refuse it, a pass in time beats it
    protect: [],
  },
  // I AM SPEED and SPEED DRIBBLE on the universal movement and dribble keys (pp.* caps; parity move.* / dribble.*)
  awakenPP: { 'pp.move.accel': { mul: 1.12 }, 'pp.move.decel': { mul: 1.1 } },   // = AWAKEN.caps accel / cut (invented)
  zonePP: {               // spec 9.8 "dribbles travel 1.3-1.5x": ZONE.exit on each direction's distance
    'pp.dribble.dist.forward': { mul: 1.4 }, 'pp.dribble.dist.back': { mul: 1.4 },
    'pp.dribble.dist.side': { mul: 1.4 }, 'pp.dribble.dist.diag': { mul: 1.4 },
  },
  zoneBallPP: { 'pp.move.ballRun': { mul: 1.2 } },   // = ZONE.run, only while holding the ball (spec 9.8)
};

// ---------------------------------------------------------------- lightning (presentation; spec 9.2)
export const BOLT = {
  life: [0.04, 0.12],     // spec 9.2: 40-120 ms
  regen: [0.035, 0.1],    // spec 9.2: 35-100 ms
  branches: [1, 4],       // spec 9.2: 1-4 secondary branches
  ghostLife: [0.15, 0.4], // spec 9.3: afterimages 150-400 ms
};

// ---------------------------------------------------------------- dev
// the dev panel's forces (layer.dev.force: the next "roll" of that key returns the value). Flash has no random
// outcomes; these force the contextual choices instead (DEV.on only).
export const FORCE = { variant: 'flash.quickstep.variant', side: 'flash.shoot.side' };
