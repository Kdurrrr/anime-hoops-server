// STAR - every number of the Style in one place (directive 10 section 7; docs/anime/star.md). Units: feet, seconds (sim
// time), ft/s, radians. Each value carries one evidence tag (STYLES3-PLAN "Ground rules"):
//   official    the game showed it as text (a toast, a tile, a counter)        observed   frames looked at (A02)
//   community   a wiki / guide / narrator (docs/research/bbz-styles-vol3.md s.4) estimate   a derivation (method given)
//   unknown     no source settles it: a provisional placeholder                adaptation an original top-down choice
// Reference version: the Star rework (live 2025-05-16; wiki page 2026-11-28). C = Super Dunk (on ball) / Sky Leap (off
// ball), V = Drive (on ball) / Sprint (off ball; the 2025 tile read "Dash"), awakening THE BRIGHTEST STAR -> C Meteor
// Strike, V Star Drive -> Star Pass, B Self-oop (official tiles, kRB5wUYMEiQ 0:44, 1:18, 1:38, 1:51). Newer evidence wins:
// Star Drive is "up to 5 times" (2026 wiki) over the 2025 "Star Drive 64.5s" tile.
// Scale: a run is 15 ft/s (parity move.run), the parity jump apex ~1.96 ft (jump.air 0.7 s), standing hand reach 8.5 ft,
// the rim 10 ft up, the arc 23.75 ft, a body ~2 ft across (D).
import { PASS_CAT } from '../../play/contracts.js';

export const ID = 'star';

// ---------------------------------------------------------------- identity (directive s.7.2; fx/profiles3.js draws it)
export const PALETTE = {
  main: '#f23839',       // adaptation: the card / HUD / roster colour (= red, the directive's meteor red)
  red: '#f23839',        // adaptation (directive s.7.2 meteor red)
  orange: '#ff791b',     // adaptation (burning orange)
  gold: '#ffc94a',       // adaptation (solar gold)
  core: '#fff1cf',       // adaptation (white-hot core)
  maroon: '#4a1425',     // adaptation (deep cosmic maroon)
  violet: '#21162f',     // adaptation (dark space violet)
  green: '#9fd24a',      // adaptation (Animalistic's gold-green accent; community "gold, green, purplish fiery aura")
  purple: '#6a3a8c',     // adaptation (Animalistic's purplish fire)
};

// ---------------------------------------------------------------- C off ball: SKY LEAP
export const SKY = {
  cooldown: 65,          // community: 65 s (wiki; rblxguide)
  windup: 0.6,           // community "Sky Leap has a long windup" (wiki weakness) -> estimate 0.6 s (the seed's value);
                         //   kept as a real weakness: the crouch can't be skipped, a stun in it ends the move (paid)
  airTime: 1.4,          // unknown: the seed's suggestion (no air time in the inspected frames)
  // apex above the floor from the air time with the engine gravity (G = 32 ft/s2): h = G * T^2 / 8 = 7.84 ft (estimate,
  // the seed's "about 2.5x a normal jump, hand reach ~16 ft": 8.5 + 7.84 = 16.3 ft). Scaled by the athlete's own
  // pp.jump.height (Animalistic) through the actual vertical simulation
  catchZMin: 3,          // estimate: the lowest hand above the feet (a ball under the waist is "too low")
  catchZMax: 9.5,        // estimate: parity body.reachStanding 8.5 ft + ~1 ft of stretch: the highest hand above the feet
  catchR: 3,             // estimate: horizontal reach = parity ball.collect.r (no "large top-down radius")
  drift: 10,             // unknown: "leap to a half-court shot" (wiki tech) - the seed's 10 ft of horizontal drift at most
  land: 0.22,            // adaptation: s of the landing (heavy but athletic) before control returns
  // the catch window is the whole airborne phase (community: "able to catch the ball ... you need perfect timing")
};

// ---------------------------------------------------------------- C on ball: SUPER DUNK
export const SUPER = {
  cooldown: 65,          // community: 65 s, shares C (wiki)
  // "this is used in the 2-point line" (wiki): anywhere inside the arc on the attacking half; refused beyond it
  toast: 'Must be inside the 3-point line!',   // adaptation: no reference toast text was found for this refusal
  minD: 2.5,             // adaptation: ft from the rim; right under it there is no room to leap
  gather: 0.2,           // adaptation: the controlled gathering step (knees bend, ball to the finishing hand)
  riseSpeed: 30,         // adaptation: ft/s of the flight to the rim (rise = distance / riseSpeed, clamped below)
  riseMin: 0.45,         // = parity dunk.rise (a close Super Dunk is never slower than an ordinary dunk)
  riseMax: 0.68,         // adaptation: a 2-point-area leap tops out at ~7.4 ft (G * T^2 / 2): high, not absurd
  hang: 0.22,            // adaptation: the 360 / one-hand pose held at the rim
  // "does not actually perform a dunk but instead qualifies as a shot" (wiki): it goes through the shared finish and
  // scoring (a real dunk run: blockable from the front like any dunk, 2 points once, the shared DunkImpact)
};

// ---------------------------------------------------------------- V off ball: SPRINT (2025 tile "Dash")
export const SPRINT = {
  cooldown: 60,          // community: 60 s (wiki)
  dur: 3,                // community "a speed boost for a few seconds" -> estimate 3 s (the seed)
  speed: 1.5,            // unknown: the seed's x1.5 (status family 'speed': never stacks with another speed buff)
  prep: 0.08,            // adaptation: the burst under the leading foot
  contactR: 2.4,         // estimate: body contact = two ~1 ft bodies + the hands (ft between centres)
  // "If they come into contact with an opposing player, they will automatically steal the ball (Can be ankle-broken)"
  // (community, wiki 2026): the steal is play.steal.resolveAbility (an ABILITY steal): dribble frames ankle-break STAR
  // (the weakness: "Sprint is dribbleable"), i-frames refuse it. Older wording "When coming in contact with the ball, the
  // move is cancelled": Sprint ends at the first contact, whatever its outcome (one attempt, never one per frame)
  endOnContact: true,    // community (see above): one contact, one attempt
};

// ---------------------------------------------------------------- V on ball: DRIVE
export const DRIVE = {
  cooldown: 60,          // community: 60 s, shares V (wiki)
  frontRange: 9,         // estimate: "an opponent in front" (as PHANTOM DRIVE: ~4 body lengths)
  frontCone: 0.8,        // estimate: rad half-angle around the drive direction
  // defender variant: "dribble past them" (community): the crossover, then the bypass past his side
  cross: 0.3,            // adaptation: s of the crossover (both variants)
  behind: 4.5,           // estimate: ft past the defender the bypass ends
  side: 3.2,             // estimate: ft beside him
  bypassSpeed: 26,       // adaptation: ft/s
  // no-defender variant: "a short 1-2 second dribble sequence ... a forward crossover, a dash with a spin" (community)
  // and observed ~2 s (kRB5wUYMEiQ 1:02-1:05)
  spinDist: 16,          // adaptation: ft of the spin dash
  spinSpeed: 22,         // adaptation: ft/s (16 ft in ~0.73 s; with the crossover and the carry ~1.6 s)
  carry: 0.6,            // adaptation: s after the dash in which the auto dunk may still start
  autoDunkD: 12,         // unknown: the seed's 9 ft; 12 keeps it inside parity dunk.maxD 14 (a legitimate dunk spot)
  margin: 1.5,           // adaptation: ft inside the court lines the route must stay
  crossSide: 3,          // adaptation: ft of the crossover's lateral step
  // a protected dribble while it runs (dribble frames: a steal into it ankle-breaks the stealer) - adaptation: the
  // reference says nothing; a drive is a dribble (parity dribble.protect)
  protect: true,         // adaptation (see above)
};

// ---------------------------------------------------------------- Awakening: THE BRIGHTEST STAR
export const AWAKEN = {
  name: 'THE BRIGHTEST STAR', // community (wiki)
  requiresBall: true,    // community: "must have the ball" (wiki)
  dur: 60,               // unknown: the seed's 60 s (the private-server bars jump)
  cine: 'star.brightestStar', // A09's id (anim.md s.13.6, AWAKEN_HOLD 3.3 s); observed cutscene ~8 s (1:26-1:34)
  line: 'Not a single one of you can stop me!',   // community (the cutscene line, wiki)
};

// ---------------------------------------------------------------- C awakened: METEOR STRIKE
export const METEOR = {
  uses: 1,               // community: one use per Awakening (wiki)
  points: 2,             // observed: 0-10 -> 0-12 (kRB5wUYMEiQ 2:19) - a dunk's 2 through the shared scoring
  toast: 'Must be inside the 3-point line!',   // adaptation (the 2-point area: community "2-point area")
  minDepth: 3,           // adaptation: ft in front of the rim plane (a throw from behind the glass can't hit its face)
  minD: 2.5,             // adaptation: ft from the rim (too close: nothing to throw against) (request 14: our own "too close" cut to the rim itself)
  windup: 0.22,          // adaptation: s - the ball gathers white-orange energy
  throwT: 0.1,           // adaptation: s - the release
  aimZ: 12,              // estimate: ft - the glass face above the rim (board 9.5-13.5 ft, hoop.js)
  speed: 34,             // adaptation: ft/s of the throw (an "aggressive" throw)
  catchZ: 10.2,          // estimate: ft - the rebound is met just above rim height
  leap: 6,               // adaptation: ft - Star's apex for the chase (hands from 6 + catchZMin to 6 + catchZMax)
  catchZMin: 2.5,        // estimate: ft above the feet (the hands reach down for a rebound)
  catchZMax: 9.5,        // estimate: = SKY.catchZMax
  catchR: 3.5,           // estimate: ft (an athlete flying at the ball: a little more than a standing catch)
  window: 2.4,           // adaptation: s the self-pass waits for the catch before the ball is anybody's
  chaseMax: 2.6,         // adaptation: s the run waits in the chase
  runSpeed: 26,          // adaptation: ft/s Star covers on the floor before the leap
  airMax: 30,            // adaptation: ft/s of the steering in the air
  dunkRise: 0.24,        // adaptation: s from the catch to the slam (he is already up there)
  hang: 0.2,             // adaptation: s held at the rim
  finishMax: 1.4,        // adaptation: s the run waits for the slam after the catch
};

// ---------------------------------------------------------------- B awakened: SELF-OOP
export const SELFOOP = {
  uses: 1,               // community: one use per Awakening (wiki)
  // "Usable in the 3-point area" (community): beyond the arc on the attacking half, at most maxD from the rim
  toast: 'Must be outside the 3-point line!',  // adaptation
  farToast: 'Too far away from hoop!',         // official text, borrowed from Ace's Missile refusal (research s.3); the
                                               //   Self-oop's own range toast is unknown
  maxD: 36,              // estimate: ~10 ft past the arc (a "longer approach", not a half-court move) (request 14: widened - an estimate band, not the reference)
  // observed: +2 from around the 3-point line (0-12 -> 0-14 at 2:22): a dunk is 2, never 3 for the start spot
  points: 2,
  windup: 0.18,          // adaptation
  throwT: 0.1,           // adaptation
  aimZ: 12.5,            // estimate: a higher spot on the glass (a longer, softer pass)
  speed: 38,             // adaptation: ft/s - the long-distance pass
  catchZ: 10.5,          // estimate
  leap: 5.5,             // adaptation: ft - the jump at the end of the run
  catchZMin: 2.5, catchZMax: 9.5, catchR: 3.5,   // estimate (= Meteor Strike)
  window: 2.8,           // adaptation: s
  chaseMax: 3,           // adaptation: s
  runSpeed: 28,          // adaptation: ft/s - the longer running approach (faster than a sprint)
  airMax: 30,            // adaptation
  dunkRise: 0.3,         // adaptation: a rotational / reverse finish takes a moment longer
  hang: 0.24,            // adaptation
  finishMax: 1.6,        // adaptation
};

// ---------------------------------------------------------------- V awakened: STAR DRIVE -> STAR PASS
export const STARDRIVE = {
  uses: 5,               // community: "Usable up to 5 times" (wiki 2026; rblxguide) - one shared counter (use group)
  group: 'star.drive5',
  cooldown: 8,           // unknown: whether a cooldown also gates the uses (the seed's 8 s between uses); the 2025 tile
                         //   showed a 65 s cooldown move instead ("Star Drive 64.5s", 2:05) - superseded
  // when a use is spent: at the commit of Star Drive (the pass is thrown). An intercepted / dropped pass KEEPS the use
  // spent (adaptation following the seed's suggestion "consumed at the first pass"; the wiki only says the ability
  // "cancels"; consistent with the shared history rule: a committed move was revealed and paid). Refused presses
  // (no teammate) spend nothing.
  spendOnFail: true,     // adaptation (see above)
  toastNoMate: 'No teammate to pass to!',     // adaptation
  toastFollow: 'Use ability again to force passes at you!',   // official (1:48-1:49, after the first pass)
  windup: 0.12,          // adaptation: s - the pass motion
  passSpeed: 55,         // adaptation: ft/s - a quick pass (parity pass.speed 50)
  category: PASS_CAT.ENHANCED,   // adaptation: an ability pass under ORDINARY interception rules: "Cancels ability if
                                 //   pass isn't caught" (community) - an interception is possible and keeps its result
  catchWindow: 2.2,      // adaptation: s for the first pass to be caught
  follow: 6,             // unknown: the seed's 5 s follow-up window -> 6 s (both run up the floor first)
  advanceMul: 1.3,       // adaptation: "both sprint forward" - a speed buff on both (family 'speed')
};
export const STARPASS = {
  toast: 'Ball must be on team-mate!',        // official (1:52-1:53)
  toastNoLink: 'Use Star Drive first!',       // adaptation
  call: 0.1,             // adaptation: s - the call for the return
  returnSpeed: 48,       // adaptation: ft/s of the forced return pass
  category: PASS_CAT.CINEMATIC,   // adaptation: the reference shows the return as a cutscene (nothing intercepts it)
  returnWindow: 2,       // adaptation: s for the return to be caught
  // the finish: "an under-the-legs dunk" when Star caught it within a legitimate dunk range (inside the arc on the
  // attacking half, at most finishD from the rim); else he simply keeps the ball (no score is forced)
  finishD: 22,           // adaptation: ft - inside the arc
  riseSpeed: 30, riseMin: 0.45, riseMax: 0.7,   // adaptation (as Super Dunk)
  hang: 0.24,            // adaptation: the under-the-leg pose held
  finishMax: 1.6,        // adaptation
  points: 2,             // observed: +2 (1:53-1:59)
};

// ---------------------------------------------------------------- Zone: ANIMALISTIC (Mythic zone, made for Star)
// In-game text (wiki): "Increases jump height, faster speed and longer blocking window." No numbers (unknown).
export const ANIMAL = {
  dur: 20,               // unknown: the framework's default zone time
  jump: 1.2,             // unknown: the seed's x1.2 jump height (pp.jump.height: the real takeoff speed, apex, air time)
  speed: 1.1,            // unknown: the seed's x1.1 (status family 'speed': no stacking with Sprint / other speed Zones)
  // longer blocking window: unknown x1.5 (seed) -> pp.block.active.to x1.36: the window 0.15-0.55 s (0.4 s) becomes
  // 0.15-0.75 s (0.6 s = 1.5x), still inside the longer jump (air ~0.77 s at x1.2 height). No extra catch reach.
  blockTo: 1.36,         // unknown (see above): x1.5 window length -> x1.36 on the window's end
};

// ---------------------------------------------------------------- Phantom x Star chemical reaction (the partner side)
export const REACTION = {
  id: 'star-phantom',    // official: the frozen reaction id (STYLES3-PLAN)
  // community (Star wiki 2026-11-28): "a teammate must Bullet Pass to you while you are using Star Dash to the
  // opponent's hoop. Then a cutscene ... and then you dunk the ball." Detector: play/reactions.js + styles/phantom
  rise: 0.55,            // adaptation: s of the elevation to the rim after the catch
  hang: 0.26,            // adaptation
  riseFar: 0.75,         // adaptation: the rise from far out (a catch more than 15 ft from the rim)
  finishD: 30,           // adaptation: ft - a catch farther than this from the rim is a catch, not a dunk
  points: 2,             // observed (vol II, 0-14 -> 0-16)
  combo: 'phantom',      // A08 (fx.md s.17.8): the dunk event's combo draws Phantom's cyan wave beside Star's orange one
};

// ---------------------------------------------------------------- the play layer
export const PLAY = {
  // the reservation kinds the shared dunk impact classifies (parity dunk.source rows)
  meteorKind: 'star.meteor', selfOopKind: 'star.selfOop', reactionKind: 'star-phantom',   // official: frozen ids
};
// the seeded streams (layer.rng.for(p, key)): Star rolls nothing today; kept for the dev forces
export const FORCE = { driveSide: 'star.drive.side' };
