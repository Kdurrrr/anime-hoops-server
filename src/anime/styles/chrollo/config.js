// CHROLLO (V2) - every number of the Style in one place (request 11 §19; docs/anime/chrollo.md). Units: feet, seconds
// (sim time), ft/s, radians. Each value carries one evidence tag (STYLES3-PLAN "Ground rules"):
//   official    the game showed it as text                     observed   frames looked at (research file)
//   community   a wiki / guide (rblxguide Chrollo V2)          estimate   a derivation (method given)
//   unknown     no source settles it: a provisional placeholder   adaptation an original top-down choice
// Evidence: docs/research/bbz-styles4-chrollo.md. Reference (community: every base move 65 s): C Creator's Dribble
// (ball, two uses) / Creator's Cut -> Cut Back (no ball); V Creator Cloak -> Snatchback / Delayed Floater (ball) /
// Creator Intercept (no ball). Awakened (CREATOR, without the ball): C Time Erasure -> Time Skip, V Creator Counter
// (ball), B Creator's Secret - each once.
import { PROT, PROT_KIND } from '../../play/contracts.js';

export const ID = 'chrollo';

// ---------------------------------------------------------------- identity (request: black, crimson, deep burgundy,
// dark violet, white-red highlights; observed: violet-black streaks on the Cut, a dark orb on the Cloak, a pink-violet
// time grade on Time Erasure)
export const PALETTE = {
  main: '#E0203C',        // request: crimson (the creator's light)
  burgundy: '#6A0F24',    // request: deep burgundy
  violet: '#5A2A86',      // request / observed: dark violet
  white: '#FFE6EA',       // request: white-red highlights (the cores)
  ink: '#0C0610',         // request: black (the orb, the shadows)
  red: '#FF5A6E',         // adaptation: the bright red edge
};

const FAR = 'Too far away from hoop!';                 // observed (Delayed Floater, 3:47)

// ---------------------------------------------------------------- C (ball): CREATOR'S DRIBBLE (two uses)
export const DRIB = {
  cooldown: 65,           // community "65s"
  charges: 2,             // community "2 uses"
  fwd: 7,                 // observed: a short burst forward (estimate: ft)
  fwdT: 0.18,             // estimate: s
  side: 6.5,              // observed "+ u can control where it goes": the lateral step (estimate: ft)
  sideT: 0.18,            // estimate: s
  stunR: 9,               // observed "it stuns": the first use stuns the opponents within this (estimate: ft)
  oneR: 7,                // observed "2nd dribble only works near players": the second use's single target (estimate)
  stun: 1.1,              // unknown: s
  near: 'Nobody close enough!',   // adaptation (no longer used: the second use runs with nobody near - request 14 n89)
};

// ---------------------------------------------------------------- C (no ball): CREATOR'S CUT -> CUT BACK
export const CUT = {
  cooldown: 65,           // community
  dur: 0.5,               // observed "cool dash" (estimate: s of the burst)
  run: 2.1,               // estimate: x his run speed during the burst (about 14 ft in 0.5 s), steered by his stick
  back: 2,                // community "return to Cut start within 2 s"
  backT: 0.16,            // adaptation: the clap, then the return (s)
};

// ---------------------------------------------------------------- V (ball): CREATOR CLOAK -> SNATCHBACK / DELAYED FLOATER
export const CLOAK = {
  cooldown: 65,           // community
  dur: 6,                 // unknown: s as the orb (the follow-ups' window)
  run: 1.18,              // community "speed boost while dribbling" (amount unknown)
};
export const SNATCH = {
  back: 4,                // observed: a quick step back / fake (estimate: ft)
  backT: 0.16,            // estimate
  speed: 1.35,            // official "Increased speed on next dribble" (amount unknown)
  dist: 1.35,             // observed "it makes ur dribble travel wider" (amount unknown)
  hold: 4,                // adaptation: s the buff waits for the next dribble
};
export const FLOAT = {
  delay: 0.45,            // community "delayed floater": the held beat before the release (estimate)
  paint: 15,              // community "floater in paint (or 3 if positioned)": ft a floater reaches (estimate)
  maxD: 27,               // observed "Too far away from hoop!" (estimate: a step past the arc)
  far: FAR,
  relZ: 8.5,              // adaptation: ft the release
  arc: 1.45,              // adaptation: x the plain flight time (a floater's loft)
  base: 0.62,             // adaptation: the make before a contest (blockable, contested)
};

// ---------------------------------------------------------------- V (no ball): CREATOR INTERCEPT
export const ICPT = {
  openWindow: 1,             // adaptation (request 14 §16 F-D): s - pressed before the pass: the intercept waits for it; it expires by the whiff rule
  cooldown: 65,           // community
  recency: 0.9,           // official "Ball must have been just passed!" (estimate: s since the release)
  r: 24,                  // official "Ball is too far away!" / community "good range" (estimate: ft)
  lunge: 0.22,            // estimate: s to the ball
  boost: 1.25,            // community "moderate speed boost" (amount unknown)
  boostT: 3,              // unknown: s
  pass: 'Ball must have been just passed!',     // official (2:01)
  farMsg: 'Ball is too far away!',              // official (2:01)
  prot: 'That pass is protected!',              // adaptation
};

// ---------------------------------------------------------------- G: the Awakening CREATOR (without the ball)
export const AWAKEN = {
  name: 'CREATOR',
  cine: 'chrollo.creator',
  hold: 3.2,              // adaptation: s of the live cinematic
  dur: 60,                // unknown (the meter drains over a minute in the clip)
  noBall: 'Must not have ball for this style to awaken!',   // official (4:25)
};

// ---------------------------------------------------------------- awakened C: TIME ERASURE -> TIME SKIP
export const ERASE = {
  uses: 1,                // community
  dur: 5,                 // observed "3 SECONDS LEFT", "2 SECONDS LEFT" (estimate: 5 s)
  scale: 0.3,             // observed "it do freeze all players making them slow" (estimate)
  run: 1.35,              // community "speed boost" (amount unknown)
  markR: 4.5,             // community "passing opponents marks them" (estimate: ft)
  maxMarks: 5,            // adaptation: a cap on the skip's hops
};
export const SKIP = {
  hop: 0.2,               // adaptation: s per marked opponent
  front: 2.6,             // community "teleport in front of each marked" (estimate: ft)
  stun: 1.4,              // community "stun" (unknown: s)
};

// ---------------------------------------------------------------- awakened V: CREATOR COUNTER (ball)
export const COUNTER = {
  uses: 1,                // community
  dur: 15,                // official "AUTOMATICALLY COUNTERS STEALS AND BLOCKS FOR 15 SECONDS"
  steals: 1,              // observed "only one steal / 1 block"
  blocks: 1,
  knock: 5,               // adaptation: the countered stealer is thrown (ft)
  knockDur: 1.0,
  noBall: 'Not usable without ball!',          // official (4:14)
  stealMsg: 'STEAL COUNTERED!',                 // official
  blockMsg: 'BLOCK COUNTERED!',                 // official
};

// ---------------------------------------------------------------- awakened B: CREATOR'S SECRET
export const SECRET = {
  uses: 1,                // community
  // community: Tatlis, Luka Doncic, Cyber, Psychic, Perfection - V2 kits only (the project's policy); each offered only
  // when its Style is registered (Cyber and Luka are part 2)
  choices: ['tatlis', 'perfection', 'psychic', 'cyber', 'luka'],
  meter: 0.5,             // community "awakening meter set to 50%": the Awakening's time left becomes half its length
  dur: 120,               // adaptation: the borrowed kit stays this long (the moveset's cap) - "keeps moveset after
                          //   awakening" (community), its base moves once the Awakening ends
  first: 'Not usable until the other two awakening abilities have been used!',   // official (4:04)
  none: 'No Style to choose!',                  // adaptation (no choice registered)
};

// ---------------------------------------------------------------- Zone: CRIMSON
export const CRIMSON = {
  dur: 20,                // unknown
  ballRun: 1.15,          // official "Increased speed with ball" (amount unknown)
  stealCd: 0.7,           // official "increased steal speed" (amount unknown)
  prep: 0.6,              // official "time skip shooting": the jumper's prep is skipped this much (amount unknown)
  fade: 2.5,              // community "teleporting fadeaway": ft he blinks back as the jumper goes up (estimate)
  // official "but you can't pumpfake": the fake press is taken out of his input, and the shoot key has no tap window
  // (parity shoot.tapMax 0.18 - 1 s, under any held time even a one-frame tap's -1: a K tap is a jumper, never a
  // fake). That window also floored the prep at 0.18 s, so the 0.6 skip above only cut 0.02 s before (q14 zones:
  // windup 0.55 -> 0.533 s measured)
  tapCut: 1,
};

// ---------------------------------------------------------------- the play layer: protection windows per phase
const steal = (kind, phase) => [[PROT.STEAL, kind, phase], [PROT.STEAL_ABILITY, kind, phase]];
export const PLAY = {
  drib: steal(PROT_KIND.IFRAME, 'fwd').concat(steal(PROT_KIND.IFRAME, 'side')),   // community "i-frames"
  skip: steal(PROT_KIND.IFRAME, 'skip'),
};

export const STATUS = {
  zone: 'chrollo.crimson', cloak: 'chrollo.cloak', snatch: 'chrollo.snatch', cut: 'chrollo.cut', boost: 'chrollo.boost',
  erase: 'chrollo.erase', mark: 'chrollo.marked', counter: 'chrollo.counter', stun: 'chrollo.stun',
};
export const RNG = { float: 'chrollo.delayedFloater.roll', secret: 'chrollo.creatorsSecret.pick' };
