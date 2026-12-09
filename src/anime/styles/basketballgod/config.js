// BASKETBALL GOD - every number of the Style in one place (request 11 §21; docs/anime/basketballgod.md). Units: feet,
// seconds (sim time), ft/s, radians. Each value carries one evidence tag (STYLES3-PLAN "Ground rules"):
//   official    the game showed it as text                     observed   frames looked at (research file)
//   community   a wiki / guide (rblxguide, bloxinformer)       estimate   a derivation (method given)
//   unknown     no source settles it: a provisional placeholder   adaptation an original top-down choice
// Evidence: docs/research/bbz-styles4-basketballgod.md. Reference (community + observed OrI09ASLm8Y): C Reverse Dunk
// (inside the arc, four thunderous dribbles then the dunk, i-frames, blockable, 70 s); V Shammgod (two uses, 70 s,
// ankle-breaking, NO i-frames against a steal from behind). Awakened (REAL BASKETBALL, no ball): C Dunk Over Heaven
// (centre court, one use, guaranteed), B God's 3 (inside the arc, a close opponent ankle-broken, the shot banked off
// the Jeep, one use, guaranteed 3).
import { PROT, PROT_KIND } from '../../play/contracts.js';

export const ID = 'basketballgod';

// ---------------------------------------------------------------- identity (request: golden yellow, white, electric
// amber, deep charcoal; observed: gold lightning, gold music-note sparks, a white SUV with gold rims)
export const PALETTE = {
  main: '#FFC92E',        // observed: the gold lightning / request: golden yellow
  white: '#FFF8E6',       // request: white (warm)
  amber: '#FF9A1F',       // request: electric amber
  hot: '#FFF2B0',         // adaptation: the lightning's core
  deep: '#B87A0E',        // adaptation: the gold's shadow
  ink: '#1E1C22',         // request: deep charcoal
  steel: '#3A3842',       // adaptation: the charcoal's light side (fenders, grille)
  jeep: '#F4F2EE',        // observed: the white SUV
  jeepSh: '#C8C4BE',      // adaptation: its shaded sides
  glass: '#2A3440',       // adaptation: tinted windows
};

const FRONT = 'Someone must be infront of you!';      // community / official (God's 3)
const ARC = 'Must be inside the 3 point line!';       // community "inside the 3-point line only" (wording: adaptation)

// ---------------------------------------------------------------- C (ball): REVERSE DUNK
export const REVERSE = {
  cooldown: 70,           // community "70 s"
  arc: ARC,
  beats: [0.24, 0.22, 0.22, 0.26],   // adaptation: s each - four thunderous dribbles (request §21: dribble one..four)
  lean: 0.32,             // adaptation: rad the dribble legs swing either side of the rim line (the ball changes sides)
  step: 3.6,              // adaptation: ft max per dribble (the legs close the distance to `to`)
  to: 6,                  // adaptation: ft from the rim where the dunk takes off
  rise: 0.42,             // adaptation: s of the dunk's rise (a powerful leap)
  hang: 0.22,             // adaptation: s at the rim
};

// ---------------------------------------------------------------- V (ball): SHAMMGOD
export const SHAMMGOD = {
  cooldown: 70,           // community "70 s"
  charges: 2,             // community "two uses before cooldown"
  push: [0.14, 1.4],      // adaptation: [s, ft] the ball pushed out ahead to one side (the bait)
  pull: [0.12, 1.6],      // adaptation: [s, ft] pulled back across with the other hand (the body turns)
  cut: [0.22, 5.0],       // adaptation: [s, ft] the burst into the new route
  side: 1.0,              // adaptation: rad off the line for the push (and the cut goes the other way)
  ankleR: 7,              // estimate: ft - the defender in front it breaks
  cone: 1.0,              // adaptation: rad
  exposed: ['rear'],      // community "no I-Frames if stolen from behind": the dribble frames don't cover the rear
};

// ---------------------------------------------------------------- Awakening: REAL BASKETBALL
export const AWAKEN = {
  name: 'REAL BASKETBALL',      // community
  cine: 'basketballgod.realBasketball',
  hold: 2.8,              // adaptation: s of the live cinematic
  dur: 60,                // unknown
  endOnSpent: false,
};

// ---------------------------------------------------------------- awakened C (ball): DUNK OVER HEAVEN
export const HEAVEN = {
  uses: 1,
  centre: 'Must be at center court!',   // community "must be at center court" (wording: adaptation)
  r: 12,                  // estimate: ft around the centre spot (full court); a half court: rimDist >= minD
  minD: 26,               // adaptation: ft from the rim on a one-basket court
  gather: 0.5,            // adaptation: s the energy gathers
  rise: 0.95,             // adaptation: s of the flight to the rim (apex G*rise^2/2 = 14 ft: "through the sky")
  hang: 0.35,             // adaptation: s at the rim
};

// ---------------------------------------------------------------- awakened B (ball): GOD'S 3
export const GODS3 = {
  uses: 1,
  front: FRONT,
  arc: ARC,
  r: 8,                   // estimate: ft - the close opponent it ankle-breaks
  cone: 1.1,
  drib: 0.35,             // adaptation: s of the dribble before the break
  jeep: 0.35,             // adaptation: s the Jeep takes to arrive
  throwAt: 0.15,          // adaptation: s of the release
  via: 0.38,              // adaptation: s the ball takes to the Jeep
  T: 1.25,                // adaptation: s from the hands to the rim (via the Jeep)
  apex: 15,               // adaptation: ft - the rebound's arc
  pts: 3,                 // community "guaranteed 3"
  ahead: 0.45,            // adaptation: the Jeep sits this far along the line to the rim (x the distance, max 11 ft)
  aside: 6.5,             // adaptation: ft to the side of the line
  len: 9,                 // adaptation: ft - the Jeep's length (a boxy SUV, about 15 ft real: scaled to the court)
  roof: 5.2,              // adaptation: ft - its roof (where the ball banks)
  ankle: 1.4,             // adaptation: s the defender is down
};

// ---------------------------------------------------------------- Zone: REAL BASKETBALL
export const ZONE = {
  dur: 20,                // unknown
  range: 5,               // community "longer shooting range" (slightly less than 777's): ft added to shoot.range.max
                          // (5 = the parity cap on a combined add, parity/index.js PP_CAPS: 28 -> 33 ft)
  speed: 1.1,             // community "faster speed" (amount unknown)
  dunkBy: 'all',          // community "unblockable dunks": every block is refused but the documented special counters
                          // (request §21 "preserve documented special counter exceptions"; q14-protect3, n37 - it
                          // used to be 'ordinary', so EVERY ability volume reached the Zone's dunks)
  counters: ['king.majestic', 'lock.unbreakable'],   // the counters that still go through: King's MAJESTIC (his jump
                          // blocks reach dunks other blockers can't) and Lock's UNBREAKABLE (audit-protection.md S8 /
                          // Real Basketball row; request 14 §15 "Majestic and other specialized defensive interactions")
  dunkDur: 2.0,           // adaptation: s the window covers from a dunk's start (gather + rise + finish)
};

// ---------------------------------------------------------------- the play layer: protection windows per phase
const steal = (kind, phase) => [[PROT.STEAL, kind, phase], [PROT.STEAL_ABILITY, kind, phase]];
export const PLAY = {
  reverse: ['d1', 'd2', 'd3', 'd4'].flatMap((ph) => steal(PROT_KIND.IFRAME, ph)),
  heaven: [...steal(PROT_KIND.IFRAME, 'gather')],
  gods3: [...steal(PROT_KIND.IFRAME, 'drib'), ...steal(PROT_KIND.IFRAME, 'jeep'), ...steal(PROT_KIND.IFRAME, 'throw')],
};

export const STATUS = { zone: 'basketballgod.realBasketball', ankle: 'basketballgod.ankle' };
export const FORM = { jeep: 'basketballgod.jeep', aura: 'basketballgod.aura' };
