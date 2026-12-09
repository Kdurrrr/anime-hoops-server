// Parity: the Basketball: Zero AI (A9 owns this file; directive 07 §27, §28; docs/anime/play-ai.md).
// Difficulty is DECISION QUALITY only (§28.3): reaction time, premature steals, fake susceptibility, ability use and
// positioning. Never an immunity, never a speed, never a hidden read. The community meta (docs/research/bbz-gameplay.md)
// is carried as rules: wait for the third dribble, steal from the side or behind, jump the lane at the third
// dribble, bait jumps with pump fakes, block dunks from the front, dribble once on the catch.
// The numbers themselves are ours (no source measures an AI): 'estimate' where a method is given, else 'provisional'.
// Each difficulty table is { easy, normal, hard }. Registered by src/anime/ai/play/difficulty.js (define('ai', ...)),
// so parity/index.js needs no change; the lead may also add `define('ai', ai)` there (the define is guarded).
const e = (v, unit, ev, src, note = '') => ({ v, unit, ev, src, note });
const prov = (v, unit, note = '') => ({ v, unit, ev: 'provisional', src: '', note });
const T = (easy, normal, hard) => ({ easy, normal, hard });

export default {
  // ---- the meta (rules the brain follows; on/off switches)
  'ai.meta.waitThird':    e(true, 'bool', 'community', 'bbz-gameplay §8 (eekyMZ 10:14, 12:51; n6XQ 0:41): defenders time steals to the third dribble', 'defenders count the dribbles they saw and wait out the charges'),
  'ai.meta.stealSide':    e(true, 'bool', 'community', 'bbz-gameplay §9 (rbxscoop beginner guide): steal from the side or behind, not head-on', 'the on-ball defender works to the handler\'s side before he reaches'),
  'ai.meta.laneAtThird':  e(true, 'bool', 'community', 'bbz-gameplay §8 (eekyMZ 12:51): pass-jumps are timed to the third dribble', 'help defenders step into the lane when the handler is out of dribbles'),
  'ai.meta.fakeBait':     e(true, 'bool', 'community', 'bbz-gameplay §10 (mxX9 transcript): pump fakes bait the jump, then shoot', 'handlers fake a set, grounded defender with his jump ready'),
  'ai.meta.dunkFront':    e(true, 'bool', 'community', 'bbz-gameplay §13 (basketball-zero.wiki; basketballzero.fun): dunks are blocked from the front', 'rim protectors get between the driver and the rim'),
  'ai.meta.catchDribble': e(true, 'bool', 'community', 'bbz-gameplay §8, §18 (rbxscoop): dribble once on the catch to beat an instant steal', 'a handler who catches with a defender rushing him dribbles at once'),
  'ai.meta.duoDelay':     e(0.35, 's', 'estimate', 'bbz-gameplay §9 (basketball-zero.wiki): the second defender follows "slightly delayed"; value = a little under one dribble burst (dribble.active 0.45)', 'how long the second defender of a double team waits after the protection he saw ends'),
  'ai.meta.wallPass':     e(true, 'bool', 'community', 'bbz-gameplay §15 (YlSS captions): the wall pass when trapped', 'a trapped handler with no dribbles and no pass throws it off the wall and chases'),

  // ---- perception (seen state only, through delays)
  'ai.react':        e(T(0.36, 0.27, 0.2), 'table', 'estimate', 'docs/anime/ai.md §3 Styles AI bases (0.43 / 0.32 / 0.22 s), a little faster for plain basketball reads', 's from a visible event to the brain knowing it'),
  'ai.reactSpread':  e(T(0.07, 0.05, 0.03), 'table', 'estimate', 'docs/anime/ai.md §3 spreads', '+- s, seeded per brain and event'),
  'ai.think':        prov(T(0.16, 0.11, 0.07), 'table', 's between decisions (movement is every frame)'),

  // ---- defense decision quality
  'ai.stealRush':    prov(T(0.6, 0.1, 0.03), 'table', 'per second: the chance rate of reaching at a handler who still has dribbles (a premature steal). Lowered for QA F4 (6.5 steals and 7.7 ankle breaks a clock minute in 5v5; ankle banners are rare in the footage)'),
  'ai.protRespect':  prov(T(0.7, 0.94, 0.99), 'table', 'chance of NOT reaching into a dribble window the defender has seen'),
  'ai.fakeBite':     prov(T(0.85, 0.5, 0.18), 'table', 'chance of jumping at the first shot motion seen (a fake looks the same until the rise)'),
  'ai.fakeAfter':    prov(T(0.6, 0.85, 0.97), 'table', 'chance of jumping at a shot motion right after a seen fake (a rooted faker must shoot or pass)'),
  'ai.fadeRead':     prov(T(0, 0.45, 0.85), 'table', 'how much of a fade\'s drift the defender leads his block spot by'),
  'ai.laneRead':     prov(T(0.15, 0.45, 0.8), 'table', 'chance of jumping a passing lane ahead of the pass when the handler is trapped with no dribbles'),
  'ai.posErr':       prov(T(3.5, 1.8, 0.6), 'table', 'ft of seeded error on every spot the brain moves to (spacing, help, lanes)'),
  'ai.gap':          prov(T(3.2, 3.6, 3.9), 'table', 'ft the on-ball defender keeps from a handler who still has dribbles'),

  // ---- offense decision quality
  'ai.anticipate':   prov(T(0.45, 0.75, 0.92), 'table', 'chance the handler dribbles away from a defender rushing into steal range (with charges left)'),
  'ai.conserve':     prov(T(0.35, 0.75, 0.95), 'table', 'chance the handler keeps his charges against a defender who waits in range'),
  'ai.abilityEff':   prov(T(0.35, 0.7, 0.95), 'table', 'chance an out-of-dribbles handler under a steal threat uses a ready evasive Style ability'),
  'ai.passVision':   prov(T(0.5, 0.75, 0.95), 'table', 'chance per decision of seeing (and taking) a good pass'),
  'ai.shotSel':      prov(T(0.55, 0.8, 0.95), 'table', 'chance of passing up a contested shot for a better option'),

  // ---- team
  'ai.chasers':      prov(2, 'count', 'loose balls: at most this many per team chase (the nearest); the rest hold their spots'),
  'ai.spacing':      prov(15, 'ft', 'teammates without the ball keep at least this far from the handler and each other'),
  'ai.breakT':       prov(3, 's', 'a fast break: this long after a change of possession, off-ball players run ahead'),
  'ai.stealD':       prov(6.5, 'ft', 'a defender starts closing for a steal inside this distance'),
  'ai.duelPress':    prov(0.2, 'frac', 'per second, 1v1: added to the premature-reach rate (ai.stealRush) - no help defense, so the on-ball defender pressures more (QA F1: the duel needs the dribble / steal exchange)'),
  'ai.teamHold':     prov(1.2, 's', 'team modes: after a steal attempt by a teammate, the others hold this long (shadow, no second lunge) unless the handler is out of dribbles (QA F4)'),
  'ai.turnoverCalm': prov(4, 's', 'team modes: after a change of possession, the new defenders play this long without premature reaches (QA F4: possessions ~12 s in the footage)'),

  // ---- offense choices (QA F1, F5)
  'ai.setup':       prov(7, 's', 'team modes: after gaining the ball (no break on), the handler brings it up and the team swings it this long before attacking (QA F4: possessions ~12 s in the footage)'),
  'ai.sizeUp':      prov(2, 's', '1v1: once past the arc, the handler sizes his man up this long (walks it in, keeps his dribbles for threats) before he attacks, unless wide open (QA F1)'),
  'ai.setupD':      prov(24, 'ft', 'where the set-up handler waits: this far from the rim'),
  'ai.layupDrive':   prov(0.5, 'frac', 'per possession: the chance a driver keeps going past dunk range to a layup (B:Z footage shows both)'),
  'ai.createSpace':  prov(T(0.35, 0.55, 0.7), 'table', 'a contested handler with charges: the chance (per second) he dribbles to create space when he does not fake (QA F1: the 1v1 mind game)'),
};
