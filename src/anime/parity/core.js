// Parity: the play layer's own numbers (lead). Input buffer, simultaneous-input priority, the action
// compatibility matrix (directive §23), the immunity hierarchy (§10.5). Seeded 2026-12-04, all provisional
// until docs/research/bbz-gameplay.md / bbz-parity-seed.md land.
const prov = (v, unit, note = '') => ({ v, unit, ev: 'provisional', src: 'GAMEPLAY-PLAN F0 seed', note });

export default {
  // ---- input (§24)
  'input.buffer':    prov(0.15, 's', 'a press that cannot start yet is kept this long, re-tried every substep'),
  'input.chord':     prov(0.04, 's', 'two arrows inside this = one diagonal dribble'),
  'input.bufferPass': { v: 0.5, unit: 's', ev: 'adaptation', src: 'directive 09 section 16.5 (dribble into pass)', note: "a human's pass pressed during a dribble move waits this long for the burst (0.45 s) to end, then is thrown" },
  'input.bufferHeld': prov(1.0, 's', 'a buffered press whose key is still held keeps waiting this long (K held through a dribble burst still shoots)'),
  'input.mouseIdle': prov(2.0, 's', 'the mouse aims while it moved within this'),
  'input.stealGuard': prov(0.5, 's', 'after the steal key wins the ball, more taps of it are dropped until this long after the last one (they would be a pump fake, which roots you); 0 = off. Our pick, not a B:Z value'),
  // same-frame presses, first wins (movement always combines)
  'input.priority':  prov(['ability', 'dunk', 'layup', 'shoot', 'pumpFake', 'pass', 'dribble', 'jump', 'steal', 'requestBall'], 'list'),

  // ---- the action compatibility matrix (§23). Cells: A = cancel the current action and start; B = buffer until it
  // ends; X = refused ('busy'); C = start alongside (both run). Keys 'from.phase.to' with '*' wildcards, looked up
  // most specific first (from.phase.to, from.phase.*, from.*.to, from.*.*, *.*.to); no match = B. 'ability' is any
  // Style ability.
  'matrix': prov({
    'dribble.startup.*': 'B',
    'dribble.active.*': 'B',
    'dribble.active.dribble': 'B',   // a press late in a burst chains as soon as it ends (A3)
    'dribble.recovery.*': 'A',
    // shoot: prep (press to takeoff), rise (takeoff to release), follow (release to landing). A pass pressed before
    // the release turns the shot into a pump pass (bbz-gameplay.md §14).
    'shoot.prep.pass': 'A',
    'shoot.rise.pass': 'A',
    'shoot.prep.*': 'X',
    'shoot.rise.*': 'X',
    'shoot.follow.*': 'B',
    // pumpFake: fake (the motion), then root - movement locked until a shot or a pass (bbz-gameplay.md §11)
    'pumpFake.*.shoot': 'A',
    'pumpFake.*.pass': 'A',
    'pumpFake.*.ability': 'A',
    'pumpFake.*.*': 'X',
    'pass.*.*': 'X',
    'steal.*.steal': 'X',
    'steal.recovery.*': 'B',
    'jump.*.steal': 'C',
    'jump.*.jump': 'X',
    'catch.*.ability': 'A',          // an ability cancels the catch gather / the jump (SNIPER's STAR SHOT off a catch)
    'jump.*.ability': 'A',
    'catch.*.*': 'B',
    'ankleBroken.*.*': 'X',
    'ability.*.dribble': 'C',        // ability into dribble, and abilities that call dribble.evade themselves (A3)
    'ability.*.*': 'X',
  }, 'table'),

  // ---- immunity hierarchy (§10.5), lowest to highest. Each cause is its own immunity; `implies` lets an immunity
  // also cover lower causes if research shows it (none by default).
  'immunity.order':   prov(['failedStealAnkle', 'abilityAnkle', 'stun', 'knockback', 'cine'], 'list'),
  'immunity.implies': prov({}, 'table'),
};
