// The play layer's shared names (lead). Every play module, the AI and the presentation use these, never string
// literals of their own. docs/anime/GAMEPLAY-PLAN.md part 2.

// the authoritative ball's states (part 2.2)
export const BALL = Object.freeze({
  DEAD: 'dead', HELD: 'held', DRIBBLE: 'dribble', EVASIVE: 'evasive', SHOT_PREP: 'shotPrep', PUMP_FAKE: 'pumpFake',
  PASS_FLIGHT: 'passFlight', SHOT_FLIGHT: 'shotFlight', FINISH: 'finish', BLOCKED: 'blocked', DEFLECTED: 'deflected',
  LOOSE: 'loose', RECOVERING: 'recovering', SCORED: 'scored',
});

// the universal actions (part 2.3). A Style ability running in the action slot is 'ability:<abilityId>'.
// B:Z rules (docs/research/bbz-gameplay.md): the shoot key HELD is a shot and TAPPED is a pump fake (shoot.js turns a
// shoot run released before parity 'shoot.tapMax' into a pumpFake); after a fake the faker is rooted (phase 'root',
// movement locked) until they shoot or pass. A wall pass is a SHOT aimed at a wall (no action of its own). Space with
// the ball picks by distance to the rim (spaceKind below): layup inside the small arc, dunk out to the dunk range,
// a plain jump beyond.
export const ACT = Object.freeze({
  DRIBBLE: 'dribble', SHOOT: 'shoot', PUMP_FAKE: 'pumpFake', LAYUP: 'layup', DUNK: 'dunk', PASS: 'pass',
  REQUEST: 'requestBall', STEAL: 'steal', JUMP: 'jump', ANKLE: 'ankleBroken', CATCH: 'catch',
});
export const ABILITY_PREFIX = 'ability:';
export const actFamily = (id) => (id && id.startsWith(ABILITY_PREFIX) ? 'ability' : id);

// the abstract inputs (part 2.6). Movement and aim are continuous; the rest are presses.
export const INPUT = Object.freeze({
  MOVE: 'move', AIM: 'aim', SPRINT: 'sprint', SHOOT: 'shoot', SHOOT_UP: 'shootRelease', PUMP_FAKE: 'pumpFake',
  DRIBBLE: 'dribble', STEAL: 'steal', JUMP: 'jump', PASS: 'pass', REQUEST: 'requestBall',
  FACE_LOCK: 'faceLock', A1: 'a1', A2: 'a2', A3: 'a3', ZONE: 'zone', AWAKEN: 'awaken',
});

// protection categories (part 2.5): what can't target this athlete during a window. BALL = the ball can't be
// touched at all (some ability shots before they fire).
export const PROT = Object.freeze({
  STEAL: 'steal.ordinary', STEAL_ABILITY: 'steal.ability', RECOVER_ABILITY: 'recover.ability',
  BLOCK: 'block.ordinary', BLOCK_ABILITY: 'block.ability', INTERCEPT: 'intercept.ordinary',
  INTERCEPT_ABILITY: 'intercept.ability', BALL: 'ball.touch', CINE: 'cine',
});
// the two kinds of protection B:Z names (bbz-gameplay.md §6). A steal into DRIBBLE frames (an evasive dribble, dribble
// skills) fails AND ankle-breaks the stealer; a steal into IFRAMES (a pump fake, some ability windows) just fails.
// Some abilities pierce a kind (protect.stealOutcome's `pierce`). Request 14 (play/contest.js): HARDEN - a block window
// that does not refuse an ordinary block but makes it hard (a smaller reach, the front only, at the jump's apex: the
// "difficult to block" class of docs/anime/play-defense.md §8).
export const PROT_KIND = Object.freeze({ DRIBBLE: 'dribbleFrames', IFRAME: 'iframes', HARDEN: 'hardened' });
// a steal attempt's outcome against a target (protect.stealOutcome)
export const STEAL_OUT = Object.freeze({ OPEN: 'open', ANKLE: 'ankle', REFUSED: 'refused' });

// immunity causes, lowest to highest (§10.5; parity 'immunity.order'). Immunity lives in the Styles layer's statuses
// (immune: { cause: true }); protect.immune(p, cause) reads it.
export const CAUSE = Object.freeze({
  FAILED_STEAL_ANKLE: 'failedStealAnkle', ABILITY_ANKLE: 'abilityAnkle', STUN: 'stun', KNOCKBACK: 'knockback', CINE: 'cine',
});

// why an action did not happen (§30 failed-action feedback): short words for the HUD
export const REASON = Object.freeze({
  NO_BALL: 'no ball', HAS_BALL: 'has the ball', NO_CHARGES: 'no dribbles', NO_TARGET: 'no target', COOLDOWN: 'cooldown',
  BAD_SPOT: 'bad spot', BUSY: 'busy', DEAD: 'dead ball', DOWN: 'down', AIR: 'in the air', GROUND: 'on the floor',
  CINE: 'cinematic', CONTROL: 'no control', UNKNOWN: 'unknown action', NOT_BUILT: 'not built', EXPIRED: 'expired',
  ROOTED: 'rooted', NO_HIGHLIGHT: 'no teammate', RESERVED: 'reserved', INBOUND: 'pass it in',
  // live rosters (play/roster.js; directive 09 sections 6-11)
  NO_SEAT: 'no such seat', SEAT_TAKEN: 'seat taken', POS_TAKEN: 'position taken', BAD_POS: 'bad position', TEAM_FULL: 'team full',
  HUMANS: 'humans seated', NO_AI: 'no ai', LAST: 'last player', JOINING: 'joining', BAD_KIND: 'bad controller',
});

// pass categories (directive 08 §8.4-8.6; docs/anime/styles2-core.md §5). Each is a set of flight protections (PROT)
// plus flags the flight keeps (F.category). Lowest to highest:
//   ordinary                 anything may intercept it (a jumping defender, an ability)
//   enhanced                 an ability's pass on the ordinary rules (fx / counters may read the category)
//   resistOrdinaryIntercept  a jumping defender can't take it; an ability interception can (LOCK's INTERCEPT)
//   protected                no interception of any kind; still dies if the receiver can't catch
//   cinematic                protected, and the flight survives the receiver's stun (caught if he has control back)
//   uninterruptible          cinematic, never ends on the floor or the clock, and the receiver catches it even stunned
export const PASS_CAT = Object.freeze({
  ORDINARY: 'ordinary', ENHANCED: 'enhanced', RESIST: 'resistOrdinaryIntercept', PROTECTED: 'protected', CINEMATIC: 'cinematic', UNINTERRUPTIBLE: 'uninterruptible',
});
export const PASS_ORDER = Object.freeze([PASS_CAT.ORDINARY, PASS_CAT.ENHANCED, PASS_CAT.RESIST, PASS_CAT.PROTECTED, PASS_CAT.CINEMATIC, PASS_CAT.UNINTERRUPTIBLE]);
export const PASS_PROTECT = Object.freeze({
  ordinary: Object.freeze([]),
  enhanced: Object.freeze([]),
  resistOrdinaryIntercept: Object.freeze([PROT.INTERCEPT]),
  protected: Object.freeze([PROT.INTERCEPT, PROT.INTERCEPT_ABILITY, PROT.BALL]),
  cinematic: Object.freeze([PROT.INTERCEPT, PROT.INTERCEPT_ABILITY, PROT.BALL, PROT.CINE]),
  uninterruptible: Object.freeze([PROT.INTERCEPT, PROT.INTERCEPT_ABILITY, PROT.BALL, PROT.CINE]),
});
// special counters vs pass categories: may this counter take a pass of this category? (pass.counterAllowed; a Style
// registers its own with pass.registerCounter). LOCK's INTERCEPT reads lanes: it pierces the ordinary resistance.
export const PASS_COUNTERS = {
  'lock.intercept': { ordinary: true, enhanced: true, resistOrdinaryIntercept: true, protected: false, cinematic: false, uninterruptible: false },
  'jackpot.jackpotSteal': { ordinary: true, enhanced: true, resistOrdinaryIntercept: true, protected: false, cinematic: false, uninterruptible: false },
};

// which side of a finisher a blocker is on (dunk blocks: front yes, side sometimes, rear never - parity 'block.dunk').
// `facing` is the finisher's heading (toward the rim on a drive); front/side are half-angles in radians.
export function approachSide(finisher, blocker, facing, { front, side }) {
  const a = Math.abs(angDiff(Math.atan2(blocker.y - finisher.y, blocker.x - finisher.x), facing));
  return a <= front ? 'front' : a <= side ? 'side' : 'rear';
}
// what Space does with the ball at distance d (ft) from the rim: 'layup' inside layupMax (the small arc), 'dunk' out
// to dunkMax, 'jump' beyond (parity 'layup.maxD', 'dunk.maxD')
export const spaceKind = (d, { layupMax, dunkMax }) => (d <= layupMax ? 'layup' : d <= dunkMax ? 'dunk' : 'jump');
// possession after a score (parity 'match.afterScore' and the mode table)
export const POSS = Object.freeze({ SCORED_ON: 'scoredOn', SCORER: 'scorer' });

// movement modes an action phase can set (part 2.3); move.js applies them
export const MOVE = Object.freeze({ FREE: 'free', SLOW: 'slow', LOCKED: 'locked', SCRIPTED: 'scripted' });

// matrix cells (parity 'matrix')
export const CELL = Object.freeze({ CANCEL: 'A', BUFFER: 'B', REFUSE: 'X', CONCURRENT: 'C' });

// the resolve pass's slots, in order (part 2.8)
export const SLOT = Object.freeze(['block', 'steal', 'intercept', 'collect', 'finish', 'custom']);

// bus events the play layer emits (payloads always carry t and who)
export const EV = Object.freeze({
  ACT_START: 'act:start', ACT_PHASE: 'act:phase', ACT_COMMIT: 'act:commit', ACT_END: 'act:end', ACT_FAIL: 'act:fail',
  ACT_BUFFER: 'act:buffer', PROT_OPEN: 'prot:open', PROT_CLOSE: 'prot:close', RESOLVE: 'play:resolve',
  TRANSFER: 'play:transfer', STEAL: 'play:act.steal', BLOCK: 'play:act.block', ANKLE: 'play:ankle', INTEGRITY: 'play:integrity',
  CHARGES: 'play:charges', HIGHLIGHT: 'play:passTarget', FAKE: 'play:fake', LOOSE: 'play:loose',
  DRIBBLE: 'play:dribble',
  // the ball and passing (A6); STEAL/BLOCK above are not 'play:steal'/'play:block', which the Styles layer emits for
  // its meters (core/layer.js)
  BALL_STATE: 'play:ball.state', BALL_RELEASE: 'play:ball.release', BALL_SCORE: 'play:ball.score',
  WALL_NUDGE: 'play:ball.wallNudge', PASS_REQUEST: 'play:pass.request', PASS_INTERCEPT: 'play:pass.intercept',
  PASS_CATCH: 'play:pass.catch',
  // directive 08 (docs/anime/styles2-core.md): reservations, reactions, the touch pass
  RESERVE_START: 'reserve:start', RESERVE_END: 'reserve:end', RESERVE_REFUSED: 'reserve:refused',
  REACTION: 'reaction:trigger', TOUCH_PASS: 'play:pass.touch',
  MATCH: 'match:', // + state
});

// small shared geometry
export const angDiff = (a, b) => Math.atan2(Math.sin(a - b), Math.cos(a - b));
export const norm = (x, y) => { const l = Math.hypot(x, y); return l > 1e-9 ? { x: x / l, y: y / l } : { x: 0, y: 0 }; };
export const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
// a direction relative to an aim angle: 'forward' | 'back' | 'left' | 'right' | 'diag' | 'neutral'
export function relDir(dir, aim) {
  if (!dir || (!dir.x && !dir.y)) return 'neutral';
  const d = angDiff(Math.atan2(dir.y, dir.x), aim), a = Math.abs(d);
  if (a < Math.PI / 8) return 'forward';
  if (a > (Math.PI * 7) / 8) return 'back';
  if (a > (Math.PI * 3) / 8 && a < (Math.PI * 5) / 8) return d > 0 ? 'right' : 'left';
  return 'diag';
}
