// PSYCHIC - every number of the Style in one place (request 11 §24; docs/anime/psychic.md). Units: feet, seconds
// (sim time), ft/s, radians. Each value carries one evidence tag (STYLES3-PLAN "Ground rules"):
//   official    the game showed it as text                     observed   frames looked at (research file)
//   community   a wiki / guide (Fandom Psychic, rblxguide)     estimate   a derivation (method given)
//   unknown     no source settles it: a provisional placeholder   adaptation an original top-down choice
// Evidence: docs/research/bbz-styles4-psychic.md. Reference (community + observed mIY5XeE5R3U): C Ordinary Shot (ball) /
// Teleport (no ball), V Teleport Pass (ball) / Confusion (no ball), all 60 s. Awakened (YO, BUDDY!, with the ball,
// to center court): C Self Pass (ball, two uses) / Psychic Blitz (no ball), 80 s; B True Power (one use).
import { PROT, PROT_KIND } from '../../play/contracts.js';

export const ID = 'psychic';

// ---------------------------------------------------------------- identity (request: pink-magenta, electric violet,
// pale cyan, white, deep purple; observed: a pink-white burst with thin violet lightning on the Teleport, a pink-white
// orb on the Teleport Pass, magenta streaks on the Self Pass)
export const PALETTE = {
  main: '#FF4FD8',        // request / observed: pink-magenta (the psychic light)
  violet: '#9A5CFF',      // request: electric violet
  cyan: '#9FF4FF',        // request: pale cyan (secondary highlights)
  white: '#FFF4FD',       // request: white (the cores)
  deep: '#3A1466',        // request: deep purple
  ink: '#140A24',         // adaptation: the deep purple's shadow
};

const FAR = 'Too far away from hoop!';                 // observed (Ordinary Shot past the centre circle, 1:12)

// ---------------------------------------------------------------- C (ball): ORDINARY SHOT
export const SHOT = {
  cooldown: 60,           // community "60 Seconds"
  maxD: 49,               // community "usable from right past the half-court center circle" + observed (made from the
                          //   centre circle, refused "Too far away from hoop!" a little deeper) - estimate: ft to the rim
  far: FAR,
  lift: 0.5,              // adaptation: s the ball rises out of his hand before it flies (the subtle gesture; held,
                          //   an ordinary jump block can still reach it there)
  relZ: 9.5,              // adaptation: ft above his feet where it leaves (no jump: it floats up)
  arc: 1.9,               // observed "a very high shot", community "significantly slower" after the nerf: x the
                          //   ordinary flight time for the distance (estimate)
  arcMin: 2.0,            // adaptation: s at least
  base: 0.8,              // adaptation: the make chance before a contest (observed: three of three made in the clip;
                          //   still a shot - never a sure make)
  blockFlight: 0.3,       // adaptation: share of the flight the rising ball is still within a jumping block's reach
  // the counter categories: "Unblockable by base abilities. (Still blockable by regular blocks.)" (community; observed
  // toast "Abilities can't block the shot!" 1:52) - the ability-block window is open from the lift to the judgment
  protect: [PROT.BLOCK_ABILITY],
};

// ---------------------------------------------------------------- C (no ball): TELEPORT
export const TELE = {
  cooldown: 60,           // community
  dist: 22,               // observed (2:12: centre circle to past the arc, ~20-25 ft) - estimate
  compress: 0.08,         // adaptation: s the silhouette compresses before he is gone
  appear: 0.14,           // adaptation: s of the reappearance (no long animation for an instant move)
  margin: 1.5,            // adaptation: ft kept inside the lines
};

// ---------------------------------------------------------------- V (ball): TELEPORT PASS
export const TPASS = {
  cooldown: 60,           // community
  r: 70,                  // adaptation: ft (anywhere on the court; the clip passes from the arc to the far wing)
  cone: 0.9,              // adaptation: rad either side of the aim where the intended mate is looked for first
  gather: 0.2,            // adaptation: s the rings close round the ball
  none: 'No teammate to pass to!',   // adaptation (a targeted move: it needs a teammate)
};

// ---------------------------------------------------------------- V (no ball): CONFUSION
export const CONF = {
  cooldown: 60,           // community
  dur: 4,                 // community "for 4 seconds"
  r: 30,                  // estimate: ft (observed 2:44-3:20: cast from the centre circle at a man near the arc)
  cone: 0.7,              // adaptation: rad either side of where he looks ("the opponent you are looking at")
  cast: 0.2,              // adaptation: s
  none: 'No one to confuse!',        // adaptation
  ball: 'Cannot use on an opponent with the ball!',   // community "Cannot use on opponent with the ball." (wording adapted)
  toast: 'INVERTED ENEMY MOVEMENT',  // observed (2:48)
};

// ---------------------------------------------------------------- Awakening: YO, BUDDY!
export const AWAKEN = {
  name: 'YO, BUDDY!',     // community
  cine: 'psychic.yoBuddy',
  hold: 3.4,              // adaptation: s of the live cinematic
  dur: 60,                // unknown
  endOnSpent: false,
  centreMinD: 40,         // adaptation: on a one-basket court "center court" is this far from the rim (the half line)
};

// ---------------------------------------------------------------- awakened C (no ball): PSYCHIC BLITZ
export const BLITZ = {
  cooldown: 80,           // community "80 Seconds"
  dist: 16,               // observed (6:30-6:50: a slide of ~15 ft) - estimate
  dur: 0.5,               // adaptation: s of the slide
  hitR: 2.8,              // adaptation: ft either side of his path that knocks a man up
  knock: 4,               // adaptation: ft a knocked man is thrown
  knockDur: 1.1,          // adaptation: s
  // the dunk branch (community "if the player grabs the opponent with the ball they will fly to the opponents hoop and
  // dunk"; observed: 2 points, the floor broken, from full court too)
  flySpeed: 70,           // adaptation: ft/s of the flight to the rim
  flyMax: 1.4,            // adaptation: s at most
  to: 5.5,                // adaptation: ft from the rim where the dunk takes off
};

// ---------------------------------------------------------------- awakened C (ball): SELF PASS
export const SELF = {
  cooldown: 80,           // community
  charges: 2,             // community "2 uses before cooldown"; observed toast "You can only use it twice"
  dist: 18,               // adaptation: ft the toss carries forward
  apex: 7,                // adaptation: ft the ball rises above the release
  teleT: 0.3,             // adaptation: s after the toss when he teleports under it
  catchZ: 4.2,            // adaptation: ft - the ball is caught on its way down at chest height
  window: 1.6,            // adaptation: s the ball stays reserved to him
};

// ---------------------------------------------------------------- awakened B: TRUE POWER
export const TRUE = {
  uses: 1,                // community "One-time Use"
  r: 16,                  // community "Opponent with ball must be close to you" - estimate: ft
  close: 'The ball must be with an enemy player close to you!',   // observed "ball must be with an enemy player" (4:46, a caption)
  side: "Doesn't work from your part of the field!",              // observed caption (6:08): "must be near hoop / on opponents side"
  sideD: 47,              // estimate: ft - his attacking half (within this of the rim he attacks)
  raise: 0.35,            // adaptation: s the hand rises
  pullSpeed: 30,          // adaptation: ft/s the carrier is pulled at
  pullMax: 0.9,           // adaptation: s at most
  stopAt: 1.6,            // adaptation: ft from him where the pull stops
  flySpeed: 55,           // adaptation: ft/s of the flight to the rim
  flyMax: 1.6,            // adaptation: s at most
  to: 5.5,                // adaptation
  pts: 3,                 // observed: 12 -> 15 (4:58) and 15 -> 18
  knock: 6,               // adaptation: ft the victim is thrown at the slam
  knockDur: 1.3,
};

// ---------------------------------------------------------------- Zone: ORDINARY
export const ORDINARY = {
  dur: 20,                // unknown
  cdMul: 0.85,            // official "Abilities have 15% less cooldown" (in-game text quoted by the wiki): applied to
                          //   every ability with a cooldown at its commit; one-use moves (no cooldown) are untouched
  dribbles: 1,            // official "extra dribble"
  run: 1.12,              // official "faster run speed off ball" (amount unknown)
};

// ---------------------------------------------------------------- the play layer: protection windows per phase
const steal = (kind, phase) => [[PROT.STEAL, kind, phase], [PROT.STEAL_ABILITY, kind, phase]];
const block = (kind, phase) => [[PROT.BLOCK, kind, phase], [PROT.BLOCK_ABILITY, kind, phase]];
export const PLAY = {
  blitzFly: [...steal(PROT_KIND.IFRAME, 'fly'), ...block(PROT_KIND.IFRAME, 'fly')],
  trueFly: [...steal(PROT_KIND.IFRAME, 'fly'), ...block(PROT_KIND.IFRAME, 'fly')],
  // request 14: the Ordinary Shot's lift - the ball floats up out of his hand, out of an ordinary steal's reach (only an
  // ordinary jump block reaches it, while it rises: the documented counter)
  lift: [[PROT.STEAL, PROT_KIND.IFRAME, 'lift']],
};

export const STATUS = { confused: 'psychic.confused', zone: 'psychic.ordinary', pulled: 'psychic.pulled' };
export const RNG = { shot: 'psychic.ordinaryShot.roll' };   // the Ordinary Shot's make / miss (its own seeded stream)
