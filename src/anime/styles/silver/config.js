// SILVER - every number of the Style in one place (request 11 §17, the July 2026 rework; docs/anime/silver.md). Units:
// feet, seconds (sim time), ft/s, radians. Each value carries one evidence tag (STYLES3-PLAN "Ground rules"):
//   official    the game showed it as text                     observed   frames looked at (research file)
//   community   a wiki / guide (rblxguide silver, read 2026-12-08)  estimate   a derivation (method given)
//   unknown     no source settles it: a provisional placeholder   adaptation an original top-down choice
// Evidence: docs/research/bbz-styles4-silver.md. Reference (community, the rework): Miracle; C Skyhand (65 s, no ball:
// a large jump that blocks any shot and sends it to the other side, not grabbable until the far 3-point line) ->
// Juggernaut (sprint where you look, a short hop); C Silver Push (65 s, ball: pins the enemy in front, unlocks Push
// Fade and Dribble Push); V Dirty Shove (65 s, no ball: a near-instant shove, the holder is stunned and drops it; can
// be dribbled past with no ankle break); V Titan Smash (65 s, ball: a quick, almost unblockable dunk from the free
// throw line that stuns a nearby enemy); Awakening A TRUE MONSTER (no ball) -> C Earthshake (one use, no ball: a
// charged jump that keeps a blocked ball), C Monster Ascend (one use, ball: a very high jump, an unblockable 3 from half
// court), B Silver Posterizer (one use, ball: a cutscene dunk over a defender); Zone MONSTER (dunk range, block range).
import { PROT, PROT_KIND } from '../../play/contracts.js';
import { GUARD_CATS } from '../../play/guard.js';

export const ID = 'silver';

// ---------------------------------------------------------------- identity (observed H8kdKVLHi8A: the rework's effects
// are a toxic green with dark smoke over a charcoal / silver-white body; the request's deep violet kept as the outer ribbon)
export const PALETTE = {
  main: '#3DFF8A',        // observed: the toxic green streaks (Juggernaut 1:15-1:30, Dribble Push 2:24)
  deep: '#14A050',        // observed: the green's darker body
  dark: '#26242A',        // request: dark charcoal
  ink: '#121114',         // adaptation: outlines, smoke
  silver: '#E8ECF2',      // request: silver-white
  steel: '#A8AEB8',       // adaptation: the silver's shade
  violet: '#5B2A86',      // request: deep violet (the outer ribbon)
  violetHi: '#9A6AD0',    // request: cold purple highlights
  core: '#F4FFF8',        // adaptation: the hot core of a hit
};

const NEAR = 'Enemy player must be close to you!';     // observed (H8kdKVLHi8A, Silver Push)
const FAR = 'Too far away from hoop!';                 // observed (the Posterizer / Monster Ascend part)
const NO_BALL = 'Not usable without ball!';            // observed (the awakened part)

// ---------------------------------------------------------------- C (no ball): SKYHAND -> JUGGERNAUT
export const SKY = {
  cooldown: 65,           // community
  load: 0.14,             // adaptation: s of the crouch (the arms and shoulders load)
  air: 1.3,               // adaptation: s the jump may last at most (the body lands by itself sooner)
  land: 0.25,             // adaptation
  apex: 5.4,              // adaptation: ft - "a large jump" (GIANT's Snatch 4.6, the universal jump ~2)
  reach: 11.8,            // adaptation: ft above his feet the swatting hand reaches
  z0: 2.5,                // adaptation: ft above his feet where the block volume starts
  r: 4.6,                 // adaptation: ft - "crazy range" (observed caption 1:10); the ordinary block 3
  activeFrom: 0.05,       // adaptation
  lunge: 16,              // estimate: ft/s at most toward the ball's predicted point
  aimR: 18,               // adaptation: ft - with nobody shooting he jumps toward a ball in the air this close
  kinds: ['shot', 'fade', 'layup', 'dunk'],   // community: "blocks any shot"
  // the swat: the ball flies to the far end, nobody may take it until it is inside the far 3-point line
  speed: 58,              // estimate: ft/s across the court (observed 0:45-1:00: it crosses in about a second)
  short: 12,              // adaptation: ft before the far rim where the swat aims it to land (inside the far arc)
  lockMax: 3.2,           // adaptation: s - the fallback: the restriction never outlives this
  slow: 3,                // adaptation: ft/s - a ball nearly stopped outside the region (a wall) is freed early
  follow: 4,              // adaptation: s Juggernaut stays in the slot after a successful block
};
export const JUG = {
  dist: 22,               // estimate: ft (observed 1:15-1:30: a long green dash)
  dur: 0.62,              // adaptation: s
  hop: 0.32,              // adaptation: s - "ending in a short hop forward"
  hopDist: 4,             // adaptation: ft
  hopVz: 9,               // adaptation: ft/s up
};

// ---------------------------------------------------------------- C (ball): SILVER PUSH -> PUSH FADE / DRIBBLE PUSH
export const PUSH = {
  cooldown: 65,           // community ("65 s" beside the move)
  r: 7,                   // estimate: ft - "the enemy in front of you" (observed 1:50-2:10: body to body)
  cone: 1.1,              // adaptation: rad
  near: NEAR,
  grip: 0.22,             // adaptation: s to the contact
  tail: 0.12,
  pin: 2.4,               // estimate: s "stuck" (observed 2:00-2:10, the caption "makes him stuck"); also the window
};
export const FADE = {
  minD: 16, maxD: 32,     // estimate: ft from the rim - "must be near the 3-point line" (community) (request 14: widened - an estimate band, not the reference)
  notNear: 'Must be near the 3-point line!',     // adaptation (not seen)
  shove: 0.16,            // adaptation: s
  push: 6,                // adaptation: ft the defender is driven back (a light knockback)
  pushDur: 0.7,           // adaptation: s of that knockback
  back: 0.24,             // adaptation: s of the backward step
  backDist: 2.5,          // adaptation: ft (the shared fade adds its own 5 ft drift)
};
export const DPUSH = {
  shove: 0.14,            // adaptation: s
  aside: 5,               // observed 2:24-2:30: the defender is thrown aside (adaptation: ft)
  asideDur: 0.8,          // adaptation: s
  dist: 18,               // observed: a long green burst past him toward the rim (estimate: ft)
  dur: 0.42,              // adaptation: s
  minRim: 4,              // adaptation: ft - the burst stops short of the rim
};

// ---------------------------------------------------------------- V (no ball): DIRTY SHOVE
export const SHOVE = {
  cooldown: 65,           // community
  r: 7,                   // estimate: ft - "a nearby enemy" (observed 3:20-3:40: body to body)
  near: 'Must be close to the ball',             // observed (H8kdKVLHi8A)
  wind: 0.08,             // community: "near-instant"
  tail: 0.25,
  stun: 1.4,              // unknown: s
  popOut: 8,              // adaptation: ft/s the dropped ball rolls on along the shove
  popUp: 5,               // adaptation: ft/s up
};

// ---------------------------------------------------------------- V (ball): TITAN SMASH
export const TITAN = {
  cooldown: 65,           // community
  maxD: 15.5,             // official toast "Only usable past the free throw line!" (observed 4:20); the line 15 ft
  far: 'Only usable past the free throw line!',
  gather: 0.14,           // adaptation: s (the body compresses)
  to: 6,                  // adaptation: ft from the rim where the drive takes off
  speed: 34,              // adaptation: ft/s - "quick"
  stunR: 9,               // estimate: ft from the rim
  stun: 1.2,              // unknown: s
  blockBy: 'harden',      // community "quick, almost unblockable": request 14 reads "almost" as hardened, not immune -
                          //   an ordinary block only from the front at the apex with half the reach; ability blocks can
  harden: { mul: 0.5, needApex: 0.75, needSide: 'front' },   // adaptation: the hardened block's terms
};

// ---------------------------------------------------------------- Awakening: A TRUE MONSTER (no ball)
export const AWAKEN = {
  name: 'A TRUE MONSTER', // community
  cine: 'silver.trueMonster',
  hold: 2.8,              // adaptation: s of the live cinematic
  dur: 60,                // unknown: as the other Styles
  endOnSpent: false,      // adaptation: Dirty Shove / Titan Smash stay in it
};

// ---------------------------------------------------------------- awakened C (no ball): EARTHSHAKE (one use)
export const EARTH = {
  uses: 1,                // community
  charge: 0.45,           // adaptation: s of the heavy compression ("charged")
  air: 1.5, land: 0.3,    // adaptation
  apex: 6.2,              // adaptation: ft (a heavier jump than Skyhand's)
  lunge: 12,              // adaptation: ft/s along his movement ("in your moving direction"): ~15 ft over the jump
  reach: 12.5, z0: 2.5, r: 5.0, activeFrom: 0.05,
  kinds: ['shot', 'fade', 'layup', 'dunk'],
};

// ---------------------------------------------------------------- awakened C (ball): MONSTER ASCEND (one use)
export const ASCEND = {
  uses: 1,                // community
  minD: 22,               // adaptation: ft - a three
  near: 'Get behind the 3-point line!',          // adaptation (not seen)
  maxD: 50,               // estimate: ft - "from half court" (observed 6:12-6:30)
  far: FAR, noBall: NO_BALL,
  gather: 0.4,            // adaptation: s of the deep compression
  jumpK: 2.0,             // adaptation: x the jump shot's rise + follow (a far higher, longer jump: apex ~8 ft)
  pts: 3,                 // observed: scored 3 (14 -> 17)
};

// ---------------------------------------------------------------- awakened B (ball): SILVER POSTERIZER (one use)
export const POSTER = {
  uses: 1,                // community
  maxD: 24,               // estimate: ft
  far: FAR, noBall: NO_BALL,
  front: 'Someone must be infront of you!',      // observed (6:36-6:57)
  frontR: 14, cone: 1.0,  // estimate
  frame: 0.4,             // adaptation: s - the defender framed, he sets to stop it
  gather: 0.3,            // adaptation: s - the attack at him
  launchD: 9,             // adaptation: ft from the rim where he rises over him
  speed: 30,              // adaptation: ft/s
  pts: 3,                 // observed: scored 3 (20 -> 23, 6:33-6:57)
  knock: 9,               // adaptation: ft the defender is thrown (heavy knockback)
  knockDur: 2.2,          // adaptation: s
};

// ---------------------------------------------------------------- Zone: MONSTER
export const MONSTER = {
  dur: 20,                // unknown
  dunk: 5,                // unknown: +ft of dunk range ("increased dunk range")
  blockR: 1.4,            // unknown: x block volume radius ("increased block range")
  reach: 1.5,             // unknown: +ft block reach
};

// ---------------------------------------------------------------- the play layer: protection windows per phase
const steal = (kind, phase) => [[PROT.STEAL, kind, phase], [PROT.STEAL_ABILITY, kind, phase]];
export const PLAY = {
  dpush: [...steal(PROT_KIND.IFRAME, 'burst')],
  titan: [...steal(PROT_KIND.IFRAME, 'gather'), ...steal(PROT_KIND.IFRAME, 'drive')],
  ascend: [...steal(PROT_KIND.IFRAME, 'gather')],
  poster: [...steal(PROT_KIND.IFRAME, 'frame'), ...steal(PROT_KIND.IFRAME, 'gather'), [GUARD_CATS.KNOCK, PROT_KIND.IFRAME, 'gather']],
};

export const STATUS = { lock: 'silver.skyLock', zone: 'silver.monster', ascend: 'silver.ascend', poster: 'silver.poster' };
