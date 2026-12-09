// QUICK - every number of the Style in one place (request 11 §12; docs/anime/quick.md). Units: feet, seconds (sim
// time), ft/s, radians. Each value carries one evidence tag (STYLES3-PLAN "Ground rules"):
//   official    the game showed it as text                     observed   frames / narration looked at (research file)
//   community   a wiki / guide (rblxguide quick, sprinter)     estimate   a derivation (method given)
//   unknown     no source settles it: a provisional placeholder           adaptation an original top-down choice
// Evidence: docs/research/bbz-styles4-quick.md. Reference: rblxguide: C Dash 50 s (off-ball, steerable, ~a quarter of
// the court, raises block range, ignores movement debuffs), V Boost 50 s (3 s walk-speed boost, on or off the ball,
// not under a movement debuff), Awakening LET ME BE SPEED (G, no extra condition) -> B Speed (one use, 20 s, a large
// speed boost + automatic dribbling when opponents try to steal, stacks with Boost). Zone Sprinter.
// Scale: a sprint is 15 ft/s, the court 94 ft long (parity: fade.dist 0.053 court = 5 ft), parity block.r 3 ft.
import { PROT, PROT_KIND } from '../../play/contracts.js';

export const ID = 'quick';

// ---------------------------------------------------------------- identity (request §12 "Proposed palette")
export const PALETTE = {
  main: '#E8307A',        // adaptation: magenta (request; the clip's Dash trail reads cyan-white - observed, research §2)
  rose: '#FF5A78',        // adaptation: rose-red
  pale: '#FFC6D8',        // adaptation: pale pink
  white: '#FFF6FA',       // adaptation: white
  core: '#FFFFFF',        // adaptation: the streak's core
  deep: '#6A1030',        // adaptation: dark burgundy
  ink: '#14060C',         // adaptation: the darkest shade
};

// ---------------------------------------------------------------- C: DASH (off the ball)
export const DASH = {
  cooldown: 50,           // community: 50 s (rblxguide)
  // with the ball: refused by requires.ball 'none' - the framework's toast "not with the ball" (official, the clip's
  //   toast reads "not usable with the ball", 36OohJUiGvA 1:12)
  lean: 0.08,             // adaptation: s the body leans into it
  dur: 0.8,               // estimate: s of the steerable run (0.25 x 94 ft at 29 ft/s)
  speed: 29,              // estimate: ft/s -> ~23 ft (request "approximately 0.25L")
  settle: 0.14,           // adaptation: s of the controlled stop (the momentum bleeds, never a dead stop)
  turnRate: 6.5,          // adaptation: rad/s the heading follows the stick (a curve, not a snap: the trail bends)
  seg: 0.05,              // adaptation: s between steering updates
  margin: 1.2,            // adaptation: ft the dash stays inside the legal court
  blockAdd: 1.5,          // estimate: ft added to the block volume's radius (parity block.r 3 ft) - "raises block range"
  blockTail: 0.35,        // adaptation: s the block bonus outlives the dash (a jump at its end still counts)
  // "ignores movement debuffs" (community): the dash's speed is set directly (a slow can't touch it) and it starts
  // under one
};

// ---------------------------------------------------------------- V: BOOST
export const BOOST = {
  cooldown: 50,           // community: 50 s
  dur: 3,                 // community: "3-second walk-speed boost"
  speed: 1.3,             // unknown: the multiplier (estimate: a clear but bounded boost)
  family: 'quick.boost',  // its own family: Speed stacks with it (community "stacks with Boost")
  slowed: 'Slowed!',      // adaptation: the refusal under a movement debuff ("does not work under a movement debuff")
  burst: 0.12,            // adaptation: s of the activation burst (no fixed dash: the player keeps control)
};

// ---------------------------------------------------------------- Awakening: LET ME BE SPEED
export const AWAKEN = {
  name: 'LET ME BE SPEED',    // community (rblxguide)
  cine: 'quick.letMeBeSpeed', // the live cinematic's id (live.js) and the room's hold name
  hold: 3.2,              // adaptation: s the room holds for it (= the live script's dur)
  requiresBall: false,    // community: "no extra condition listed"
  dur: 60,                // unknown: as the other Styles (the framework's awakened window)
  endOnSpent: true,       // adaptation: the Awakening ends once Speed is used (Speed itself runs its 20 s)
  line: 'I AM SPEEEEEEEEEEEEED',   // community: the in-game blurb as quoted
};

// ---------------------------------------------------------------- B (awakened): SPEED
export const SPEED = {
  uses: 1,                // community: "One use"
  dur: 20,                // community: "20 seconds"
  speed: 1.35,            // unknown: "a large speed boost" (bounded by the status stack caps)
  family: 'quick.speed',  // its own family: stacks with Boost
  // the automatic dribble: on a real steal attempt against him (an ordinary steal pressed, or an opponent's steal
  // ability started) within reach, his handle opens dribble frames - the steal meets them and the stealer's ankles
  // break (the universal failed-steal ankle). Never every frame: one per attempt, at most one per `every`.
  reach: 8,               // estimate: ft - an attempt from further than this can't reach him (parity steal.range ~5)
  win: 0.45,              // estimate: s the dribble frames stay open for an ordinary steal (startup 0.15 + active 0.2)
  winAbility: 0.9,        // adaptation: s for a steal ability (their own windups are longer)
  every: 0.5,             // unknown: s between automatic dribbles ("research charge consumption": not documented)
  burst: 0.15,            // adaptation: s of the activation burst
};

// ---------------------------------------------------------------- Zone: SPRINTER
export const SPRINTER = {
  dur: 20,                // unknown: the framework's default
  speed: 1.08,            // unknown: "Slightly Faster" (community) - the same x1.08 as Hustle, always on
  family: 'speed',        // the vol II rule: one speed family, no stacking with other speed buffs
};

// ---------------------------------------------------------------- the play layer
const steal = (kind) => [PROT.STEAL, PROT.STEAL_ABILITY].map((cat) => ({ cat, kind }));
export const PLAY = { autoDribble: steal(PROT_KIND.DRIBBLE) };
export const STATUS = { dashBlock: 'quick.dash.block', boost: 'quick.boost', speed: 'quick.speed', sprinter: 'quick.sprinter.speed' };
