// CURSE KING - every number of the Style in one place (request 11 §23; docs/anime/curseking.md). Units: feet, seconds
// (sim time), ft/s, radians. Each value carries one evidence tag (STYLES3-PLAN "Ground rules"):
//   official    the game showed it as text                     observed   frames looked at (research file)
//   community   a wiki / guide (Fandom Curse King, rblxguide)  estimate   a derivation (method given)
//   unknown     no source settles it: a provisional placeholder   adaptation an original top-down choice
// Evidence: docs/research/bbz-styles4-curseking.md. Reference (community + observed uOFvY-U1Rag): C Rebound (no ball,
// 60 s) -> Slash Layup / World Red Slash (ball, 60 s); V Dismantle (no ball, 65 s) / Red Line Dribble (ball, 65 s) ->
// Red Line Shot. Awakened (THE STRONGEST IN HISTORY, with the ball): C The King of Curses (ball, once), V Cleave Throw
// (ball, once), B Malevolent Dunk (once, an opponent near, their half).
import { PROT, PROT_KIND } from '../../play/contracts.js';

export const ID = 'curseking';

// ---------------------------------------------------------------- identity (request §23: deep crimson, blood red,
// black, pale red-white highlights, dark burgundy; observed: thin red slash lines, a dark red awakening)
export const PALETTE = {
  main: '#B0102A',        // request: blood red
  crimson: '#6E0A1C',     // request: deep crimson
  burgundy: '#3A0712',    // request: dark burgundy
  pale: '#FFE3E3',        // request: pale red-white highlight
  black: '#0B0506',       // request: black
  ember: '#FF4A3A',       // adaptation: the hot edge of a slash
};

// ---------------------------------------------------------------- C (no ball): REBOUND -> SLASH LAYUP
export const REBOUND = {
  openWindow: 1.5,           // adaptation (request 14 §16 F-D): s - pressed before the miss: the pull waits for it (a shot is in the air a second or more); it expires by the whiff rule
  cooldown: 60,           // community "60s cooldown"
  r: 35,                  // estimate: ft from the ball (observed: taken from the wing on a miss off the far side)
  wind: 0.15,             // adaptation: s
  maxT: 0.7,              // adaptation: s the ball takes to fly into his hands at most
  speed: 48,              // adaptation: ft/s at most
  snap: 1.2,              // adaptation: ft - the hands close on it
  handZ: 4.5,             // adaptation: ft
  window: 3,              // adaptation: s the key stays SLASH LAYUP
  none: 'No missed shot to rebound!',  // adaptation: the refusal toast
};
export const SLASH = {
  stopAt: 5,              // adaptation: ft from the rim where the layup starts
  speed: 38,              // estimate: ft/s of the slash drive (observed: a red streak from the elbow to the rim)
  maxT: 0.9,              // adaptation: s
  arc: 'Must be inside the arc!',      // community "must be in 2-point area"
};

// ---------------------------------------------------------------- C (ball): WORLD RED SLASH
export const WSLASH = {
  cooldown: 60,           // community "60s"
  r: 14,                  // estimate: ft - "nearby enemies" (observed: the two men around him at the top of the key)
  max: 4,                 // community "teleport in front of four nearby enemies"
  per: 0.14,              // adaptation: s at each man
  stun: 0.6,              // community "stun them momentarily" / "barely stuns" - estimate
  gap: 2.2,               // adaptation: ft in front of each man
  near: 'Requires an opponent nearby!', // community "requires a nearby opponent"
};

// ---------------------------------------------------------------- V (no ball): DISMANTLE
export const DISMANTLE = {
  openWindow: 0.8,           // adaptation (request 14 §16 F-D): s - "as soon as the opponent shoots": the cut waits for the shot or pass; it expires by the whiff rule
  cooldown: 65,           // community "65s"
  r: 24,                  // estimate: ft (observed: from the corner to the shooter at the elbow)
  recent: 0.4,            // adaptation: s after a release the shot can still be cut ("as soon as the opponent shoots")
  pass: 0.3,              // adaptation: s after a pass leaves the hand it can still be cut (observed: a pump-fake pass cut)
  hold: 0.3,              // adaptation: s the cut (an ability block volume) waits at the ball
  vr: 3.2,                // adaptation: ft radius of the cut
  gap: 1.8,               // adaptation: ft in front of the shooter
  stun: 1.2,              // unknown: s the shooter stays cut
  none: 'No shot to dismantle!',        // adaptation: the refusal toast ("must be used as soon as opponent shoots")
};

// ---------------------------------------------------------------- V (ball): RED LINE DRIBBLE -> RED LINE SHOT
export const RLD = {
  cooldown: 65,           // community "65s"
  legs: 4,                // adaptation: steering points of the line
  legD: 9,                // estimate: ft per leg (observed: about the free-throw line to the rim in two legs)
  legT: 0.22,             // adaptation: s per leg
  range: 27,              // community "if the dribble ends within default shooting range" - the arc plus a step
  window: 3,              // adaptation: s the key stays RED LINE SHOT
};
export const RLS = {
  back: 8,                // community "teleports backward" - estimate ft
  prep: 0.3,              // adaptation: s the held ball is in the air with him (blockable: community "can be blocked")
  hop: 10,                // adaptation: ft/s of the jump
  relZ: 8.5,              // adaptation: ft
  arc: 1.1,               // adaptation: x the ordinary flight time
  base: 0.8,              // estimate: the make chance open (a set shot from his range), the contest takes its share
};

// ---------------------------------------------------------------- the Awakening: THE STRONGEST IN HISTORY
export const AWAKEN = {
  name: 'THE STRONGEST IN HISTORY', // official (the Awakening's name in the game)
  cine: 'curseking.strongestHistory',
  hold: 2.8,              // adaptation: s of the cinematic (request §23 timeline)
  dur: 60,                // unknown: s (the Awakenings of the set run about a minute)
  endOnSpent: false,
};
// awakened C: THE KING OF CURSES (id added in styles4-p1-05: not in the frozen table, the wiki lists it)
export const KING = {
  uses: 1,                // community "one use"
  dur: 20,                // community "auto-dribble and increased speed for 20 seconds"
  run: 1.18,              // estimate: x running speed with the ball
  dribble: 1.2,           // estimate: x dribble speed
  r: 40,                  // adaptation: ft - "all enemies ragdolled briefly" (every opponent on the court side)
  knock: 4,               // adaptation: ft thrown
  knockDur: 0.8,          // community "briefly"
};
// awakened V: CLEAVE THROW
export const CLEAVE = {
  uses: 1,                // community "one use" (rblxguide also lists 110 s: within one Awakening it comes once)
  maxD: 47,               // adaptation: ft - from his attacking half
  far: 'Too far away from hoop!',
  dribble: 0.8,           // observed: he dribbles in place before the throw
  T: 1.1,                 // adaptation: s of the flight
  apex: 15,               // adaptation: ft
  r: 8,                   // estimate: ft - "ragdolls nearby players"
  knock: 6,               // adaptation: ft thrown
  knockDur: 1.0,          // adaptation: s
};
// awakened B: MALEVOLENT DUNK
export const MDUNK = {
  uses: 1,                // community "one use"
  r: 16,                  // estimate: ft - "requires a nearby opponent"
  near: 'Requires an opponent nearby!',
  half: 47,               // community "on the opponent's court": within his attacking half (ft from the rim)
  halfMsg: "Must be on the opponent's court!",
  shrine: 0.6,            // adaptation: s - the domain opens (dark, red lines)
  behind: 2.5,            // adaptation: ft behind the defender
  knock: 7,               // adaptation: ft
  knockDur: 1.4,          // adaptation: s
  speed: 40,              // adaptation: ft/s of the flight to the rim
  to: 5,                  // adaptation: ft from the rim where the dunk starts
  maxT: 1.4,              // adaptation: s
  pts: 3,                 // observed: 10 -> 13 on the scoreboard after the dunk
  dark: 0.6,              // adaptation: the domain's darkening
};

// ---------------------------------------------------------------- Zone: MALEVOLENT VISION
export const MALEVOLENT = {
  dur: 20,                // unknown: s (the Zones of the set)
  blockR: 1.4,            // community "larger block range" - estimate x
  jumpCd: 0.5,            // community "much reduced block cooldown" - estimate x
  kneel: 1.6,             // community "enemies kneel when you block them (long stun)" - estimate s
  line: 'THEY KNEEL FOR THE KING OF CURSES.', // observed pop-up
};

// ---------------------------------------------------------------- the play layer: protection windows per phase
const steal = (kind, phase) => [[PROT.STEAL, kind, phase], [PROT.STEAL_ABILITY, kind, phase]];
const block = (kind, phase) => [[PROT.BLOCK, kind, phase], [PROT.BLOCK_ABILITY, kind, phase]];
export const PLAY = {
  wslash: [...steal(PROT_KIND.IFRAME, 'slash'), ...steal(PROT_KIND.IFRAME, 'back')],   // adaptation: he is never there to steal from
  rld: [[PROT.STEAL, PROT_KIND.IFRAME, 'line']],                                      // adaptation: a teleport-fast line (abilities still reach)
  slash: [],                                                                           // community "vulnerable to steals"
  mdunk: [...steal(PROT_KIND.IFRAME, 'fly'), ...block(PROT_KIND.IFRAME, 'fly')],
};

export const STATUS = { stun: 'curseking.stun', kneel: 'curseking.kneel', king: 'curseking.king', zone: 'curseking.malevolent' };
export const RNG = { rls: 'curseking.redLineShot.roll' };
