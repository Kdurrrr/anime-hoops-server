// GOLD - every number of the Style in one place (directive 10 §8; docs/anime/gold.md). Units: feet, seconds (sim
// time), ft/s, radians. Each value carries one evidence tag (STYLES3-PLAN "Ground rules"):
//   official    the game showed it as text (a toast, a tile, a counter)        observed   frames looked at (A02)
//   community   a wiki / guide / narrator / caption                            estimate   a derivation (method given)
//   unknown     no source settles it: a provisional placeholder                adaptation an original top-down choice
// Reference version: the 2026-07-04 rework (docs/research/bbz-styles-vol3.md §5, parity seed "GOLD"): C = Street
// Dribble -> Elbow Pass -> Return Pass (id gold.forcePass); V = Needle Pass (ball) / Pressure -> Catch (no ball);
// Awakening ON A DIFFERENT LEVEL -> C Chain Handles (-> Drive, or the 2025 Fake Drive), V Golden Eye, B I'm Better;
// Zone Gold Vision. Scale: a sprint is ~15 ft/s (parity move.run 15), a pass 50 ft/s (parity pass.speed), a body
// ~2 ft across, "PL" (a player length) ~5 ft (A02's convention).
import { PROT, PROT_KIND, PASS_CAT } from '../../play/contracts.js';

export const ID = 'gold';

// ---------------------------------------------------------------- identity (directive §8.2; fx/profiles3.js PAL3.gold)
export const PALETTE = {
  main: '#e4aa24',        // official (directive §8.2 palette): metallic gold
  yellow: '#ffd746',      // official (directive §8.2 palette): radiant yellow
  cream: '#fff0b5',       // official (directive §8.2 palette): pale cream
  bronze: '#6d4310',      // official (directive §8.2 palette): dark bronze
  black: '#100e12',       // official (directive §8.2 palette): deep black
  amber: '#f6a61b',       // official (directive §8.2 palette): electric amber
  white: '#fffbe8',       // adaptation: the white-gold core of flashes and pass trails
};

// ---------------------------------------------------------------- passive: none (community: the wiki lists only moves)
export const PASSIVE = null;

// ---------------------------------------------------------------- C chain: STREET DRIBBLE -> ELBOW PASS -> RETURN PASS
export const CHAIN = {
  id: 'gold.street',       // adaptation: the chain's id (frozen in the plan)
  cooldown: 75,           // community: 75 s for the whole C chain (wiki; rg); applied to Street Dribble when it ends
};
export const STREET = {
  // community: "two crossovers and a spin; ankle-breaks nearby opponents" (wiki)
  cross1: 0.4,            // unknown: the seed's suggested whole move is 1.6 s (cross 0.4 + cross 0.4 + spin 0.5 + settle 0.3)
  cross2: 0.4,            // unknown (same)
  spin: 0.5,              // unknown (same)
  settle: 0.3,            // unknown (same); Elbow Pass unlocks as it begins
  crossSide: 2.4,         // adaptation: ft each crossover carries the body sideways (a believable threat, not a teleport)
  crossFwd: 1.2,          // adaptation: ft each crossover gains forward
  spinFwd: 4.5,           // adaptation: ft the spin advances along the route
  ankleRadius: 8,         // unknown: the seed's suggested 8 ft ("nearby"); only real opponents inside it, once each
  // dribble frames through the whole move: an ordinary or ability steal into them fails and ankle-breaks the stealer
  // (B:Z's evasive-dribble rule, contracts.js PROT_KIND.DRIBBLE) - adaptation: no source names Street Dribble's frames
  protect: [[PROT.STEAL, PROT_KIND.DRIBBLE, 'cross1'], [PROT.STEAL, PROT_KIND.DRIBBLE, 'cross2'], [PROT.STEAL, PROT_KIND.DRIBBLE, 'spin']],
};
export const ELBOW = {
  window: 4,              // unknown: the seed's suggested 4 s after Street Dribble to press it
  range: 70,              // adaptation: ft - "nearest teammate (auto)" (community) inside a long pass
  turn: 0.12,             // adaptation: s - the torso turn before the release (directive §8.4: "briefly redirect")
  release: 0.04,          // adaptation
  recover: 0.12,          // adaptation: "recover rapidly"
  speedMul: 2.4,          // estimate: "extremely fast" - 2.4x the passer's pass.speed (50 ft/s -> 120; Vision x1.5 on top)
  maxSpeed: 170,          // adaptation: ft/s cap (Vision x Elbow)
  // community: "unblockable and uninterceptable" -> PROTECTED (no interception of any kind, not even LOCK's INTERCEPT:
  // directive §13 "don't let Lock counter every enhanced pass" - this one is more than enhanced)
  category: PASS_CAT.PROTECTED,
  // community (caption "u gotta have a team m8", vFG1-VX_fgU 1:08): it needs a teammate. Safe fallback (adaptation):
  // refused with this toast, nothing spent, the chain's window keeps running; ordinary passing is never touched
  noMate: 'You need a teammate!',   // community / adaptation (see above)
  flightWindow: 2.0,      // adaptation: s the link waits for the catch
};
export const FORCE = {
  name: 'RETURN PASS',    // official: the tile reads "Return Pass" (vFG1-VX_fgU 1:16); the id stays gold.forcePass
  window: 4,              // unknown: the seed's suggested 4 s after the catch
  call: 0.1,              // adaptation: s - Gold calls for it
  throw: 0.05,            // adaptation
  wait: 0.8,              // adaptation: s the run stays to watch the return flight (cosmetic: freeFrom)
  speedMul: 2.2,          // estimate: "forced" - a fast return, the receiver's pass.speed x2.2
  maxSpeed: 160,          // adaptation: ft/s cap
  category: PASS_CAT.PROTECTED,   // adaptation: the return is part of the same protected exchange (no source)
  catchWindow: 2.0,       // adaptation: s the return flight may take
  // adaptation: the refusals (no source text): the receiver lost THAT ball, or he is in the middle of a shot / finish
  noBall: 'Teammate must still have the ball!',
  busy: 'Teammate is busy!',       // adaptation
};

// ---------------------------------------------------------------- V on ball: NEEDLE PASS
export const NEEDLE = {
  cooldown: 60,           // community: 60 s (wiki)
  prep: 0.22,             // adaptation: s - the lines converge around the ball
  release: 0.04,          // adaptation
  recover: 0.16,          // adaptation
  flight: 1.6,            // adaptation: s the run (cosmetic tail, freeFrom) waits for the catch to hand out the boost
  speedMul: 2.0,          // estimate: "powerful", narrow and fast - 2x pass.speed (100 ft/s; Vision x1.5 on top)
  maxSpeed: 160,          // adaptation: ft/s cap
  range: 70,              // adaptation: ft, a teammate inside it (highlight first, else the nearest)
  // community: "unblockable" -> PROTECTED (no interception of any kind)
  category: PASS_CAT.PROTECTED,
  ankleRadius: 8,         // community / estimate: "ankle-breaks 1 nearby opponent" (suggest within 8 ft)
  ankleMax: 1,            // community: one opponent, the nearest; never needed (directive §8.6)
  boost: 1.2,             // estimate: the seed's suggested x1.2 move speed (size unknown)
  boostDur: 5,            // community: 5 s
  family: 'speed',        // adaptation: the shared speed family - a new Needle refreshes, never stacks (one status
                          //   per (family, source) in play.mods; other speed buffs: the strongest counts)
};

// ---------------------------------------------------------------- V off ball: PRESSURE -> CATCH
export const PRESSURE = {
  cooldown: 60,           // community: 60 s (shares V)
  toast: 'Enemy player must have the ball!',   // official (vFG1-VX_fgU 2:24)
  reach: 7,               // estimate: ft - the seed's suggested range; the lunge covers it (a farther handler: a whiff)
  close: 0.25,            // adaptation: s - Gold closes the space
  contact: 0.06,          // adaptation
  recover: 0.3,           // adaptation
  touch: 3.2,             // adaptation: ft - the reach at the contact (body to body)
  lungeSpeed: 30,         // adaptation: ft/s of the close (~2x a sprint)
  // community: "a dribble counters it; no ankle break on Gold" -> play.protect.stealOutcome, read as an ordinary steal
  // (the handler's dribble frames guard PROT.STEAL) and as an ability steal (i-frames): either = countered (no
  // possession, no Catch, the cooldown runs); Gold never falls from it
  deflect: 12,            // adaptation: ft/s the ball is knocked aside, past the handler (a LOOSE ball, not a steal)
  deflectZ: 6,            // adaptation: ft/s upward
  noCatch: 0.3,           // adaptation: s Gold's own hands can't collect it (the engine's knock-loose rule gives the
                          //   handler 0.6 s): the ball really is loose, and Catch is how Gold recovers it
};
export const CATCH = {
  toast: 'Must be close to the ball!',   // official (1:20, 1:52, 3:36)
  window: 3,              // unknown: the seed's suggested 3 s after Pressure
  range: 20,              // estimate: the seed's 20 ft (4 PL; "LOOK AT THE RANGE" 3:16-3:24)
  dash: 0.24,             // adaptation: s - the recovery dash
  grab: 0.05,             // adaptation
  settle: 0.15,           // adaptation
  speedMax: 70,           // adaptation: ft/s cap of the dash
  grabR: 4.5,             // adaptation: ft - the pull's reach at the resolve (play.loose.pull maxD)
};

// ---------------------------------------------------------------- Awakening: ON A DIFFERENT LEVEL
export const AWAKEN = {
  name: 'ON A DIFFERENT LEVEL',   // community + official prompt ("On A Different Level.", "PRESS G TO AWAKEN")
  cine: 'gold.differentLevel',    // A09's cine id (anim.md §13.6; net/hold.js AWAKEN_HOLD 3.3 s)
  dur: 60,                // unknown: the seed's suggested 60 s
  requiresBall: true,     // community + official prompt
  toast: 'Must have ball to awaken!',   // adaptation (the shared wording of the ball-awakening Styles)
};

// ---------------------------------------------------------------- awakened C: CHAIN HANDLES -> DRIVE / FAKE DRIVE
export const HANDLES = {
  cooldown: 30,           // official: the counter read 29.1 s at 4:36
  start: 0.1,             // adaptation: s - the first bounce
  dur: 3.5,               // community / estimate: "very long" - the seed's 3.5 s of handles (the protection window)
  out: 0.08,              // adaptation
  beat: 0.36,             // adaptation: s per dribble segment (A09's GOLD_CHAIN segments are 0.3-0.38 s)
  step: 2.6,              // adaptation: ft each segment carries the body (a controlled dribble, not a sprint)
  burst: 4.2,             // adaptation: ft of a forward burst (stick toward the route)
  // community: "the ball can't be stolen normally during the combo" - ordinary steals only, as dribble frames
  // (a stealer into them is ankle-broken: B:Z's evasive-dribble rule); ability steals still read their own rules
  protectCat: PROT.STEAL,
  protectKind: PROT_KIND.DRIBBLE,
  // official tile + caption (4:48-5:20): "C turns into Drive while it runs". The branch follows the stick: toward the
  // basket or sideways = Drive; away from it = Fake Drive (the 2025 branch, kept: STYLES3-PLAN decision)
  branchGrace: 0.6,       // adaptation: s the branch stays pressable after the handles end
  backCos: -0.35,         // adaptation: the stick counts as "away from the basket" below this cosine
  // the segment names (A09's GOLD_CHAIN, anim/dribble3.js) kept here so the sim never imports the anim module
  seg: { forward: 'burst', back: 'pullback', left: 'crossRL', right: 'crossLR', neutral: 'hesitation', alt: ['btwLegs', 'spin', 'feint'] },
};
export const DRIVE = {
  cooldown: 30,           // community: 30 s
  go: 0.05,               // adaptation
  dur: 1.25,              // adaptation: s of the side-to-side drive (a handful of zig-zags)
  zig: 0.25,              // adaptation: s per side-to-side leg
  side: 2.2,              // adaptation: ft of each lateral swing
  speed: 22,              // adaptation: ft/s along the drive (~1.5x a sprint)
  stunRadius: 7,          // unknown: the seed's suggested 7 ft; only real nearby opponents, each once
  stun: 1.2,              // unknown: the seed's suggested 1.2 s
  // community: "automatic contact dunk in the 2-point zone" - near the rim (inside parity dunk.maxD as the play layer
  // measures it) the drive turns into the shared dunk; farther, it just ends (no conjured finish)
  finish: 0.9,            // adaptation: s the run waits for the dunk to land
  unblockable: 1.4,       // adaptation: s - the contact dunk can't be blocked (it goes through its defender)
  protect: [[PROT.STEAL, PROT_KIND.DRIBBLE, 'drive'], [PROT.STEAL_ABILITY, PROT_KIND.IFRAME, 'drive']],   // adaptation
};
export const FAKE = {
  enabled: true,          // community (2025) + STYLES3-PLAN decision: kept as a Chain Handles branch; the 2026 footage
                          //   shows no tile (A02: observed absence) - false hides the branch
  cooldown: 30,           // community (legacy): 30 s
  feint: 0.22,            // adaptation: s of the forward threat
  snatch: 0.3,            // adaptation: s of the snatchback
  shoot: 0.9,             // adaptation: s the run stays for the shot
  feintDist: 2.5,         // adaptation: ft forward
  backDist: 7,            // adaptation: ft back toward the arc ("snatchback to the 3-point line")
  knockR: 8,              // adaptation: ft - the defender who bit on the feint (nearest in front) falls
  knockDur: 1.6,          // adaptation: s on the floor (CAUSE.KNOCKBACK through the universal ankle rule)
  // community (legacy): "a shot worth 3 if close enough" - the shot is the universal jump shot from where the snatchback
  // lands (its points by the line, its make chance its own: never a guaranteed three)
};

// ---------------------------------------------------------------- awakened V: GOLDEN EYE (STYLES3-PLAN decision)
export const GOLDEN_EYE = {
  uses: 1,                // official counter ~120 s lock after use (117.1 s about 3 s after it, 5:52) -> one use per
                          //   Awakening (the plan's model; the 120 s reading recorded in gold.md)
  lockObserved: 120,      // official (recorded, not used: the Awakening's 60 s ends first)
  toastPass: 'Ball must have been just passed by enemy player!',   // official
  toastFar: 'Ball is too far away!',                               // official
  toastProtected: "That pass can't be read!",   // adaptation: a protected / cinematic pass (no interception of any kind)
  recency: 1.0,           // unknown: the seed's suggested 1.0 s since the enemy's release
  range: 25,              // unknown: the seed's suggested 25 ft (5 PL) from Gold to the ball
  glint: 0.12,            // adaptation: the lock; the snatch lands right after it, while the pass is still in the air
                          //   (A09's goldenEye template plays glint, lunge, snatch, settle ~0.8 s; its snatch gate opens
                          //   on the sim's catch)
  lunge: 0.12,            // adaptation: s of Gold's step at the ball (through the glint)
  snatch: 0.06,           // adaptation
  settle: 0.3,            // adaptation
  lungeMax: 60,           // adaptation: ft/s cap of the lunge (the snatch pulls the ball the rest of the way, on the beam)
  lungeFrac: 0.5,         // adaptation: the share of the gap the lunge closes
};

// ---------------------------------------------------------------- awakened B: I'M BETTER (ultimate, one use)
export const IM_BETTER = {
  uses: 1,                // community: one use
  toastFront: 'Someone must be infront of you!',   // official
  toastFar: 'Too far away from hoop!',             // official
  frontRange: 10,         // estimate: ft - "an opponent in front" (2 PL)
  frontCone: 0.8,         // estimate: rad half-angle around the line to the basket
  maxHoopDist: 26,        // unknown: the seed's suggested 26 ft (the 3-point line + 2 ft)
  acquireWindow: 0.3,     // adaptation (directive 09 §16.3): a press a moment early waits for the defender
  // adaptation: the phases (A09's imBetter template, 3.45 s; the reference cutscene ~14 s - ours is shorter, play goes on)
  challenge: 0.45, deception: 0.45, control: 0.95, gather: 0.3, reverse: 1.0, destruction: 0.3,
  deceptionSide: 3.0,     // adaptation: ft of the first deception's side step
  beatR: 6,               // adaptation: ft - a defender this close to the route falls on a beat (ankle break)
  dunkSpot: 3.0,          // adaptation: ft from the rim the gather ends (inside parity dunk.maxD)
  speed: 26,              // adaptation: ft/s of the route
  blastR: 8,              // adaptation: ft - "nearby eligible players are blown outward" at the destruction
  blastDur: 1.4,          // adaptation: s down
  unblockable: 2.2,       // adaptation: s - the reverse dunk can't be contested
  // the points rule (observed: +2 seen once - the reverse dunk, 6:59; +3 seen once - a jumper, 7:40): we take the
  // reverse dunk the directive describes, so it scores the shared dunk's 2. The +3 reading is a discrepancy in gold.md
  points: 2,              // observed (the reverse dunk's +2)
};

// ---------------------------------------------------------------- Zone: GOLD VISION (the 2026-07-04 values)
export const VISION = {
  dur: 20,                // unknown: the framework's default zone time (as the other Styles)
  passSpeed: 1.5,         // community: x1.50 (was x1.35; update log 2026-07-04)
  dribbleSpeed: 1.25,     // community: x1.25 (was x1.15)
  extraDribble: 1,        // official card + community: +1 charge
  dribbleDist: 1.2,       // community / estimate: "much farther" - the seed's suggested x1.2 (a separate key from speed)
  legacyForcedDunkPass: false,   // community: removed (wiki trivia) - not built
  family: 'gold.vision',  // play.mods family
};

// ---------------------------------------------------------------- randomness: none
// GOLD rolls nothing: input and geometry decide every outcome (the neutral-stick Chain Handles segments cycle in a
// fixed order). No seeded stream is needed, so none is declared.
