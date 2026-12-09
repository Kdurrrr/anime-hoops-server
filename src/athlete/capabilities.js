// Derived capabilities: the physical / technical numbers the simulation actually runs on, computed
// from an athlete's attributes. Systems never read raw attributes; they read these.
//
// Every formula below is PROVISIONAL (pending the official statistics index). Rules:
//   - each capability reads attributes only through A.v / A.n and other capabilities through C,
//     so its real inputs are RECORDED automatically (inspector "why", isolation tests)
//   - multipliers use around(): exactly 1 for the baseline athlete, so the default gray athlete
//     keeps the tuning the movement systems were built with
//   - attributes have distinct responsibilities: e.g. crossover proficiency feeds crossover
//     execution only, never sprint speed
import { SCHEMA, MOVE_NAMES, SHOT_TECHS, FINISH_TECHS, DUNK_TECHS } from './schema.js';
import { around, mix, lerp, clamp01 } from './curves.js';
import { withBackground } from './backgrounds.js';

const S0 = 60 / 99;                    // a 60 on the provisional 0-99 scale (the baseline level)

// ------------------------------------------------------------ attribute resolution
export function resolveAttrs(raw = {}) {
  raw = withBackground(raw);              // (an athletic background is a starting profile: athlete/backgrounds.js)
  const A = {};
  for (const [id, def] of Object.entries(SCHEMA)) if (!def.auto) A[id] = raw[id] ?? (typeof def.default === 'object' ? { ...def.default } : def.default);
  for (const [id, def] of Object.entries(SCHEMA)) if (def.auto) A[id] = raw[id] ?? def.auto(A);
  // side: 'R' / 'L' / 1 / -1
  A.dominantHand = A.dominantHand === 'L' || A.dominantHand === -1 ? -1 : 1;
  // unknown attributes are kept (shown as unused, ready for the future index)
  for (const [id, v] of Object.entries(raw)) if (!(id in A)) A[id] = v;
  return A;
}

export function normOf(id, v) {
  const def = SCHEMA[id];
  if (!def || !def.range || typeof v !== 'number') return v;
  const [lo, hi] = def.range;
  return clamp01((v - lo) / (hi - lo));
}

// ------------------------------------------------------------ the capability list (in dependency order)
const CAPS = [];
const cap = (key, f, desc = '', unit = '') => CAPS.push({ key, f, desc, unit });

// ---- body (from measurements) -------------------------------------------------
cap('H', (A) => A.v('heightIn') / 12, 'height', 'ft');
cap('mass', (A) => A.v('weightLb') / 205, 'mass relative to the 205 lb reference', 'x');
cap('kH', (A, C) => C('H') / 6.5, 'body scale vs the reference 6\'6"', 'x');
cap('hipZ', (A, C) => C('H') * A.v('legRatio'), 'hip height', 'ft');
cap('chestZ', (A, C) => C('H') * 0.7, 'chest height', 'ft');
cap('shoulderZ', (A, C) => C('H') * 0.8, 'shoulder height', 'ft');
cap('headZ', (A, C) => C('H') * 0.92, 'head height', 'ft');
cap('headR', (A, C) => 0.44 * C('kH'), 'head radius', 'ft');
cap('shoulderHalf', (A) => A.v('shoulderWidthIn') / 24, 'half shoulder width', 'ft');
cap('hipHalf', (A) => A.v('hipWidthIn') / 24, 'half hip width', 'ft');
cap('armLen', (A, C) => Math.max(1.2, A.v('wingspanIn') / 24 - C('shoulderHalf')), 'shoulder to hand (wingspan minus shoulders)', 'ft');
cap('upperArm', (A, C) => C('armLen') * (0.185 / 0.385), 'upper arm', 'ft');
cap('foreArm', (A, C) => C('armLen') * (0.2 / 0.385), 'forearm + hand', 'ft');
cap('thigh', (A, C) => C('hipZ') * (0.265 / 0.52), 'thigh', 'ft');
cap('shin', (A, C) => C('hipZ') * (0.265 / 0.52), 'shin', 'ft');
cap('footLen', (A) => A.v('footLenIn') / 12, 'foot length', 'ft');
cap('legScale', (A, C) => (C('thigh') + C('shin')) / 3.445, 'leg length vs reference', 'x');
cap('armScale', (A, C) => C('armLen') / 2.5025, 'arm length vs reference', 'x');
cap('hipScale', (A, C) => C('hipHalf') / 0.4875, 'hip width vs reference', 'x');
cap('handScale', (A) => A.v('handSpanIn') / 9.126, 'hand size vs reference', 'x');
cap('ankleZ', (A, C) => 0.28 * C('kH'), 'ankle joint height', 'ft');
cap('bodyR', (A, C) => 0.85 * (0.6 * C('shoulderHalf') / 0.845 + 0.4 * Math.sqrt(C('mass'))), 'body collision radius', 'ft');
cap('legR', (A, C) => 0.14 * (0.6 + 0.4 * Math.sqrt(C('mass'))) * Math.sqrt(C('kH')), 'leg thickness (ball contact)', 'ft');

// ---- locomotion ---------------------------------------------------------------
cap('walkSpeed', (A, C) => lerp(4.2, 5.2, A.n('speed')) * Math.pow(C('legScale'), 0.3), 'natural walking speed', 'ft/s');
// (widened 2026-11-27 so an elite athlete clearly outruns a beginner: 8.5 ft/s at 0, the same 13.73 at
// the baseline 60, 17 at 99 - sprinting x1.32 on top)
cap('runSpeed', (A) => { const x = A.n('speed'); return x <= S0 ? lerp(8.5, 13.727272727272727, x / S0) : lerp(13.727272727272727, 17, (x - S0) / (1 - S0)); }, 'running speed', 'ft/s');
cap('sprintMul', () => 1.32, 'sprint over run (universal for now)', 'x');
cap('accel', (A, C) => lerp(20, 40, mix([A.n('accel'), 0.7], [A.n('explosiveness'), 0.3])) / Math.sqrt(C('mass')), 'acceleration', 'ft/s2');
cap('decel', (A, C) => lerp(32, 58, mix([A.n('decel'), 0.5], [A.n('strength'), 0.5])) / Math.sqrt(C('mass')), 'braking', 'ft/s2');
cap('cut', (A) => lerp(0.75, 1.3, mix([A.n('agility'), 0.5], [A.n('lateral'), 0.5])), 'lateral grip when changing direction', 'x');
cap('turnRate', (A) => lerp(7, 12, A.n('agility')), 'hip turn rate', 'rad/s');
cap('cadence', (A, C) => lerp(0.9, 1.15, mix([A.n('footSpeed'), 0.5], [A.n('agility'), 0.5])) / Math.sqrt(C('legScale')), 'step turnover (longer legs = slower)', 'x');
cap('twist', (A) => lerp(0.9, 1.25, A.n('agility')), 'shoulder-hip twist limit', 'rad');
cap('slideMul', (A) => 0.68 * around(A.n('lateral'), 0.82, 1.15), 'defensive slide speed fraction', 'x');
cap('backpedalMul', (A) => 0.58 * around(mix([A.n('agility'), 0.5], [A.n('lateral'), 0.5]), 0.82, 1.15), 'backpedal speed fraction', 'x');
cap('stanceK', (A) => 1 + 0.25 * A.v('stance'), 'stance width preference', 'x');
// speed tiers relative to THIS athlete's running speed (were fixed 5.6 / 11 / 15.3 ft/s)
cap('tierJog', (A, C) => 0.408 * C('runSpeed'), 'jog threshold', 'ft/s');
cap('tierRun', (A, C) => 0.801 * C('runSpeed'), 'run threshold', 'ft/s');
cap('tierSprint', (A, C) => 1.114 * C('runSpeed'), 'sprint threshold', 'ft/s');

// ---- balance & body control ---------------------------------------------------
cap('balance', (A) => A.n('balance'), 'balance (0..1)');
cap('recover', (A) => lerp(0.45, 1.25, mix([A.n('balance'), 0.5], [A.n('coordination'), 0.5])), 'stumble recovery', '/s');
cap('stability', (A, C) => lerp(0.75, 1.35, mix([A.n('strength'), 0.5], [A.n('balance'), 0.5])) * Math.sqrt(C('mass')), 'resistance to shoves', 'x');
cap('landing', (A) => A.n('landing'), 'landing (0..1)');
cap('coordination', (A) => A.n('coordination'), 'coordination (0..1)');
cap('bodyControl', (A) => A.n('bodyControl'), 'body control (0..1)');
cap('reactionTime', (A) => A.v('reactionMs') / 1000, 'body reaction time', 's');
cap('reactScore', (A) => clamp01(S0 + (220 - A.v('reactionMs')) / 300), 'reaction as 0..1 (baseline .606)');
cap('getupK', (A) => 0.85 + 0.15 * A.v('reactionMs') / 220, 'getup time scale from reaction', 'x');

// ---- offense: decisions with the ball (offIQ; every one is exactly today's AI at 60)
cap('off.openK', (A) => 0.35 * around(A.n('offIQ'), 1.9, 0.75), 'how much a contested look still counts (higher = takes contested shots)', 'x');
cap('off.openNeed', (A) => 0.5 * around(A.n('offIQ'), 0.2, 1.15), 'how open a look has to be before they take it', '');
cap('off.rangeFt', (A) => 4 * around(A.n('offIQ'), 2.2, 0.85), 'how far past their range a shot still looks fine', 'ft');
cap('off.hurryAt', (A) => 6 * around(A.n('offIQ'), 0.55, 1.15), 'when the possession clock starts to press', 's');
cap('off.forceAt', (A) => 9 * around(A.n('offIQ'), 0.7, 1.1), 'when they just throw it up', 's');
cap('off.misread', (A) => Math.max(0, (S0 - A.n('offIQ')) * 0.9), 'how wrong they read a look (shot-quality noise, 0 from 60 up)');
cap('off.moveEvery', (A) => 1.1 * around(A.n('ballHandle'), 1.6, 0.85), 'seconds between dribble moves when creating', 's');
// (realism-04: reading the defender with the ball - ai/offense/attack.js)
cap('off.iq', (A) => A.n('offIQ'), 'offensive decision-making (0..1)');
cap('off.read', (A) => mix([A.n('offIQ'), 0.6], [A.n('anticipation'), 0.4]), 'how well the handler reads what the defender is doing (0..1)');
cap('off.ballAware', (A) => mix([A.n('ballHandle'), 0.35], [A.n('highSpeedHandling'), 0.3], [A.n('offIQ'), 0.35]), 'knowing how fast the dribble can safely go (0..1)');
cap('off.protect', (A) => mix([A.n('protection'), 0.6], [A.n('offIQ'), 0.4]), 'how readily the handler protects the ball under pressure (0..1)');

// ---- air ----------------------------------------------------------------------
// (body mass shifts jump height only mildly: a 95 lb athlete doesn't get a 4 ft vertical)
// standing vertical: 1.6 ft at 0, 2.8 at the baseline 60, 3.2 at 99 (the elite end: ~38 in standing,
// ~48-50 in with a run-up - the top of what's been measured; the curve flattens near it)
const vert = (x) => (x <= S0 ? lerp(1.6, 2.81, x / S0) : lerp(2.81, 3.2, (x - S0) / (1 - S0)));
cap('jumpVel', (A, C) => Math.sqrt(2 * 32 * vert(mix([A.n('vertical'), 0.8], [A.n('explosiveness'), 0.2])) / Math.pow(Math.max(0.75, C('mass')), 0.35)), 'takeoff speed', 'ft/s');
cap('loadTime', (A) => lerp(0.2, 0.12, mix([A.n('vertical'), 0.5], [A.n('explosiveness'), 0.5])), 'jump load', 's');
cap('spinRate', (A) => lerp(9, 17, A.n('rotation')), 'rotation in the air', 'rad/s');
cap('groundSpinRate', (A) => lerp(9, 17, mix([A.n('rotation'), 0.4], [A.n('agility'), 0.3], [A.n('prof_spin'), 0.3])), 'spin-move rotation on the floor', 'rad/s');

// ---- team play (nba-01): d.team.* (0..1 skills) - passing, vision, catch-and-shoot, screens, offensive boards, free throws
cap('team.passAcc', (A) => A.n('passAccuracy'), 'passing accuracy (0..1)');
cap('team.vision', (A) => A.n('passVision'), 'court vision (0..1)');
cap('team.creativity', (A) => A.n('passCreativity'), 'creative passing (0..1)');
cap('team.catchShoot', (A) => A.n('catchShoot'), 'catch-and-shoot (0..1)');
cap('team.screen', (A) => A.n('screenSet'), 'screen setting (0..1)');
cap('team.offReb', (A) => A.n('offRebound'), 'offensive rebounding (0..1)');
cap('team.ft', (A) => A.n('freeThrow'), 'free throws (0..1)');

// ---- ball handling ------------------------------------------------------------
cap('handle', (A) => A.n('ballHandle'), 'general ball control (0..1)');
cap('hand', (A) => A.v('dominantHand'), 'dominant hand (+1 right)');
cap('weakHand', (A) => A.n('weakHand'), 'weak hand (0..1)');
cap('weakK', (A) => around(A.n('weakHand'), 1.35, 0.9, 50 / 99), 'weak-hand slowdown/inaccuracy (1 = baseline)', 'x');
cap('weakEager', (A) => Math.max(0, Math.min(0.7, (50 / 99 - A.n('weakHand')) * 1.4)), 'extra turn needed before auto-moving the ball to the weak hand', 'rad');
// (realism-04) the weak hand's own dribble: how fast it can go before the bounces wander, how much its fingertips can
// correct a ball knocked or pushed off line (1 at the default weak hand, 50)
cap('weakCtl', (A) => around(A.n('weakHand'), 0.72, 1.06, 50 / 99), 'weak-hand dribble control speed (x the strong hand)', 'x');
cap('weakSteer', (A) => around(A.n('weakHand'), 0.6, 1.1, 50 / 99), 'weak-hand fingertip correction budget (x)', 'x');
// (realism-04) how much of a sprint survives bouncing the ball at it: high-speed handling, then general handling and
// coordination (0.95 for the 60 reference - the old flat value - from ~0.86 to ~0.99); the weak hand costs a little more
cap('ballSprintK', (A) => 0.95 * around(mix([A.n('highSpeedHandling'), 0.6], [A.n('ballHandle'), 0.25], [A.n('coordination'), 0.15]), 0.9, 1.045), 'share of sprint speed kept while dribbling', 'x');
cap('weakSprintK', (A, C) => Math.min(1, 1 - 0.3 * (1 - C('weakCtl'))), 'extra sprint kept with the ball in the weak hand', 'x');
cap('pushPower', (A) => lerp(1.0, 1.35, mix([A.n('ballHandle'), 0.6], [A.n('dribbleSpeed'), 0.4])), 'push strength', 'x');
cap('moveSpeed', (A) => lerp(0.82, 1.2, A.n('ballHandle')), 'toss tempo', 'x');
cap('handSpeed', (A, C) => 34 * around(mix([A.n('ballHandle'), 0.5], [A.n('coordination'), 0.25], [A.n('dribbleSpeed'), 0.25]), 0.75, 1.2) * Math.pow(C('armScale'), 0.3), 'fastest a hand moves the ball', 'ft/s');
cap('handSpeedLive', (A, C) => C('handSpeed') * (42 / 34), 'hand speed while live handling', 'ft/s');
cap('livePeriod', (A) => lerp(0.3, 0.24, mix([A.n('dribbleSpeed'), 0.6], [A.n('ballHandle'), 0.4])) * (1 - 0.1 * A.v('tempo')), 'pound-dribble period', 's');
cap('liveLow', (A) => 0.35 * (1 - 0.35 * A.v('dribbleHeight')), 'how low the live dribble works', 'ft');
cap('relaxLift', (A) => 0.25 * (1 + 0.6 * A.v('dribbleHeight')), 'relaxed dribble height add', 'ft');
cap('protectDrop', (A, C) => 0.7 * C('kH') * around(A.n('protection'), 0.85, 1.1), 'protect dribble height drop', 'ft');
cap('minDribbleZ', (A, C) => 1.25 * C('kH'), 'lowest dribble height', 'ft');
cap('reachSide', (A, C) => 0.42 * C('armScale'), 'ball out beyond the shoulder', 'ft');
cap('reachProtect', (A, C) => 0.6 * C('armScale') * around(A.n('protection'), 0.9, 1.1), 'ball out beyond the shoulder when protecting', 'ft');
cap('handFwd', (A, C) => 0.45 * C('armScale'), 'ball ahead of the hips', 'ft');
cap('sprintPush', (A, C) => 0.55 * C('armScale'), 'ball pushed ahead when sprinting', 'ft');
cap('intercept', (A, C) => 1.3 * C('armScale') * around(mix([A.n('ballHandle'), 0.5], [C('reactScore'), 0.5]), 0.8, 1.15), 'how far down the hand grabs a rising ball early', 'ft');
cap('catchPad', (A, C) => 0.35 * C('handScale'), 'catch window beyond arm reach (hand size)', 'ft');
cap('lossPatience', (A, C) => 0.35 * around(mix([A.n('ballRecovery'), 0.5], [A.n('coordination'), 0.3], [C('reactScore'), 0.2]), 0.7, 1.4), 'time chasing an out-of-reach ball before it is loose', 's');
cap('scoopHold', (A) => 0.18 * Math.sqrt(A.v('reactionMs') / 220), 'time to secure a scooped ball', 's');
cap('scoopReach', (A, C) => 0.6 * C('armScale'), 'extra reach for scooping a dead dribble', 'ft');
// going after a stray dribble: how much the body bends its path toward a ball that got away from the
// hand (a lean, a recovery step) - ball recovery, coordination and quick reactions
cap('ballChase', (A, C) => clamp01(0.55 * around(mix([A.n('ballRecovery'), 0.55], [A.n('coordination'), 0.25], [C('reactScore'), 0.2]), 0.55, 1.45)), 'how strongly the body goes after a stray dribble (0..1)');
cap('steerOnset', (A) => Math.max(0, (A.v('reactionMs') - 220) / 1000) * 0.6, 'delay before fingertips correct a bounce', 's');
cap('moveControlSpeed', (A, C) => C('runSpeed') * (0.728 + 0.51 * mix([A.n('ballHandle'), 0.7], [A.n('highSpeedHandling'), 0.3])), 'speed above which move quality drops', 'ft/s');
cap('dribbleControlSpeed', (A, C) => C('runSpeed') * (1.0 + 0.55 * mix([A.n('highSpeedHandling'), 0.6], [A.n('ballHandle'), 0.4])), 'speed above which plain dribbling loses precision', 'ft/s');
cap('plainPrecision', (A) => around(mix([A.n('dribbleAccuracy'), 0.6], [A.n('ballHandle'), 0.4]), 2.0, 0.5), 'plain dribble bounce error scale', 'x');
cap('comboK', (A) => around(mix([A.n('combo'), 0.5], [A.n('coordination'), 0.25], [A.n('transfer'), 0.25]), 1.8, 0.55), 'how much chaining costs (1 = baseline)', 'x');

// ---- shooting & finishing -------------------------------------------------------
// Category skill (0..1) sizes the base release error (shoot/calibration.js turns it into sigmas).
// Categories are separate on purpose: layup skill never feeds a three, and the reverse.
cap('shotSkill.layup', (A) => mix([A.n('layup'), 0.8], [A.n('finishConsistency'), 0.2]), 'layup category skill (0..1)');
cap('shotSkill.close', (A) => mix([A.n('shotClose'), 0.75], [A.n('shotConsistency'), 0.15], [A.n('shotTouch'), 0.1]), 'close shot skill (0..1)');
cap('shotSkill.mid', (A) => mix([A.n('shotMid'), 0.8], [A.n('shotConsistency'), 0.2]), 'mid-range skill (0..1)');
cap('shotSkill.three', (A) => mix([A.n('shotThree'), 0.8], [A.n('shotConsistency'), 0.2]), 'three-point skill (0..1)');
cap('shotSkill.deep', (A) => mix([A.n('shotDeep'), 0.5], [A.n('shotThree'), 0.35], [A.n('shotConsistency'), 0.15]), 'deep-range skill (0..1)');
// comfortable range: how far the athlete can shoot before the push becomes an effort (strength + range)
// the fastest release this body and technique can make (realism-03): arms, legs and the kinetic chain - past it
// the ball physically falls short (shoot/controller.js launch); the baseline reaches a 27-ft three with room
cap('shotVmax', (A, C) => pw(mix([A.n('strength'), 0.35], [A.n('shotDeep'), 0.4], [A.n('shotThree'), 0.25]), 24, 35.5, 44) * (0.95 + 0.05 * C('kH')), 'maximum release speed', 'ft/s');
cap('shotRange', (A, C) => lerp(19.5, 31, mix([A.n('strength'), 0.3], [A.n('shotDeep'), 0.45], [A.n('shotThree'), 0.25])) * (0.94 + 0.06 * C('kH')), 'comfortable shooting range', 'ft');
cap('shotComp', (A) => mix([A.n('movingShot'), 0.5], [A.n('coordination'), 0.25], [A.n('bodyControl'), 0.25]), 'compensating for body motion in the release (0..1)');
cap('shotBalance', (A) => mix([A.n('offBalance'), 0.5], [A.n('balance'), 0.25], [A.n('bodyControl'), 0.25]), 'keeping the release together off balance (0..1)');
cap('shotPrep', (A) => around(mix([A.n('releaseQuick'), 0.75], [A.n('coordination'), 0.25]), 1.4, 0.7) * (1 - 0.12 * A.v('shotTempo')), 'gather -> release time scale (<1 quicker)', 'x');
cap('shotSpin', (A) => A.n('shotTouch'), 'touch (0..1): backspin, soft rim contacts');
cap('shotCombo', (A) => around(mix([A.n('comboShot'), 0.7], [A.n('coordination'), 0.3]), 1.5, 0.75), 'release error multiplier right after a dribble move', 'x');
cap('fadePush', (A) => lerp(2.5, 6.5, mix([A.n('fadeaway'), 0.4], [A.n('explosiveness'), 0.35], [A.n('balance'), 0.25])), 'backward drift a fade can create at takeoff', 'ft/s');
cap('hopPush', (A) => lerp(5, 11, mix([A.n('explosiveness'), 0.5], [A.n('lateral'), 0.25], [A.n('stepback'), 0.25])), 'step-back / side-step hop speed', 'ft/s');
cap('shotTurn', (A) => lerp(6, 13, mix([A.n('turnaround'), 0.4], [A.n('agility'), 0.3], [A.n('rotation'), 0.3])), 'how fast a turnaround squares up', 'rad/s');
// finishing (layups): the weak hand, taking off on the "wrong" foot, turning run speed into lift
cap('weakFinish', (A) => A.n('finishWeak'), 'weak-hand finishing (0..1)');
cap('wrongFoot', (A) => around(mix([A.n('layup'), 0.35], [A.n('coordination'), 0.45], [A.n('bodyControl'), 0.2]), 1.7, 0.8), 'error multiplier for a wrong-foot finish', 'x');
cap('jumpOne', (A, C) => C('jumpVel') * (1 + 0.06 * A.v('takeoffPref')), 'one-foot (running) takeoff speed', 'ft/s');
cap('jumpConvert', (A) => { const x = mix([A.n('explosiveness'), 0.6], [A.n('vertical'), 0.4]); return x <= S0 ? lerp(0.05, 0.116, x / S0) : lerp(0.116, 0.122, (x - S0) / (1 - S0)); }, 'share of run speed turned into lift on a one-foot takeoff', 'x');
cap('euroPush', (A) => lerp(4, 9, mix([A.n('lateral'), 0.4], [A.n('euroStep'), 0.4], [A.n('explosiveness'), 0.2])), 'how hard a euro step moves the body sideways', 'ft/s');
for (const [t, attr] of Object.entries(FINISH_TECHS)) {
  cap(`sh.${t}.skill`, (A) => (attr ? mix([A.n(attr), 0.6], [A.n('finishConsistency'), 0.2], [A.n('coordination'), 0.2]) : mix([A.n('finishConsistency'), 0.6], [A.n('coordination'), 0.4])), `${t} finish: technique skill (0..1)`);
  cap(`sh.${t}.sig`, (A, C) => (attr ? around(C(`sh.${t}.skill`), 1.7, 0.62) : 1), `${t} finish: release error multiplier (1 = ordinary layup)`, 'x');
  cap(`sh.${t}.prep`, (A, C) => around(C(`sh.${t}.skill`), 1.3, 0.8), `${t} finish: preparation time scale`, 'x');
  cap(`sh.${t}.demand`, (A) => around(mix([A.n('balance'), 0.4], [A.n('bodyControl'), 0.4], [A.n('landing'), 0.2]), 1.5, 0.65), `${t} finish: instability it costs`, 'x');
  cap(`sh.${t}.comfort`, (A) => 0.85 + (attr ? 0.35 * (A.n(attr) - S0) : 0) + 0.2 * Math.max(-1, Math.min(1, (A.v('favoredFinish') || {})[t] || 0)), `${t} finish: how much the athlete likes it`);
}
// ---- dunking ----------------------------------------------------------------------
// CAN they dunk is physics (reach + jump + approach, worked out live in dunk/reach.js); these say how.
// (reaching overhead lifts the shoulder blade: about 0.35 ft of reach on top of the arm itself)
cap('shrug', (A, C) => 0.35 * C('kH'), 'shoulder lift when reaching overhead', 'ft');
cap('standReach', (A, C) => C('shoulderZ') + C('shrug') + C('armLen') * 0.99, 'standing reach (palm, arm straight up)', 'ft');
cap('dunkSkill', (A) => mix([A.n('dunk'), 0.7], [A.n('coordination'), 0.15], [A.n('bodyControl'), 0.15]), 'dunking skill (0..1)');
cap('palmGrip', (A) => Math.max(0, Math.min(1.4, (A.v('handSpanIn') - 7.6) / 2.6 + 0.2 * (A.n('strength') - 0.5) + 0.15 * (A.n('ballHandle') - 0.5))), 'how well one hand holds the ball (1 = palms it easily)');
cap('slamSpeed', (A) => lerp(9, 25, mix([A.n('strength'), 0.35], [A.n('explosiveness'), 0.35], [A.n('dunk'), 0.3])), 'how hard the ball is driven down through the rim', 'ft/s');
cap('windUp', (A) => around(mix([A.n('dunk'), 0.5], [A.n('coordination'), 0.3], [A.n('bodyControl'), 0.2]), 1.4, 0.75), 'time scale for airborne ball movement (<1 quicker)', 'x');
cap('hangGrip', (A) => lerp(0.8, 4, A.n('strength')), 'how long the athlete can comfortably hang', 's');
for (const [t, attr] of Object.entries(DUNK_TECHS)) {
  cap(`dk.${t}.skill`, (A) => (attr ? mix([A.n(attr), 0.55], [A.n('dunk'), 0.25], [A.n('coordination'), 0.2]) : mix([A.n('dunk'), 0.7], [A.n('coordination'), 0.3])), `${t} dunk: technique skill (0..1)`);
  cap(`dk.${t}.sig`, (A, C) => around(C(`dk.${t}.skill`), 1.8, 0.55), `${t} dunk: placement error multiplier`, 'x');
  cap(`dk.${t}.time`, (A, C) => around(C(`dk.${t}.skill`), 1.3, 0.8), `${t} dunk: wind-up time scale`, 'x');
  cap(`dk.${t}.demand`, (A) => around(mix([A.n('balance'), 0.35], [A.n('bodyControl'), 0.4], [A.n('landing'), 0.25]), 1.5, 0.65), `${t} dunk: instability it costs`, 'x');
  cap(`dk.${t}.comfort`, (A) => 0.85 + (attr ? 0.4 * (A.n(attr) - S0) : 0.1 * (A.n('dunk') - S0)) + 0.2 * Math.max(-1, Math.min(1, (A.v('favoredDunk') || {})[t] || 0)), `${t} dunk: how much the athlete likes it`);
}
for (const [t, attr] of Object.entries(SHOT_TECHS)) {
  cap(`sh.${t}.skill`, (A) => (attr ? mix([A.n(attr), 0.6], [A.n('shotConsistency'), 0.2], [A.n('coordination'), 0.2]) : mix([A.n('shotConsistency'), 0.6], [A.n('coordination'), 0.4])), `${t} shot: technique skill (0..1)`);
  cap(`sh.${t}.sig`, (A, C) => (attr ? around(C(`sh.${t}.skill`), 1.7, 0.62) : 1), `${t} shot: release error multiplier (1 = plain jumper)`, 'x');
  cap(`sh.${t}.prep`, (A, C) => around(C(`sh.${t}.skill`), 1.3, 0.8), `${t} shot: preparation time scale`, 'x');
  cap(`sh.${t}.demand`, (A) => around(mix([A.n('balance'), 0.4], [A.n('bodyControl'), 0.4], [A.n('landing'), 0.2]), 1.5, 0.65), `${t} shot: instability it costs`, 'x');
  cap(`sh.${t}.comfort`, (A) => 0.85 + (attr ? 0.35 * (A.n(attr) - S0) : 0) + 0.2 * Math.max(-1, Math.min(1, (A.v('favoredShot') || {})[t] || 0)), `${t} shot: how much the athlete likes it`);
}

// ---- defense --------------------------------------------------------------------------
// (PROVISIONAL: every number here waits for the official statistics index. The systems read only
// these capabilities; physics - reach, height, mass, speed - does the rest.)
// perception: how late the athlete sees what an opponent does (decision lag, NOT the body's reaction
// time and never the human player's input), and how far ahead they can read it
cap('def.lag', (A) => lerp(0.34, 0.1, mix([clamp01(S0 + (220 - A.v('reactionMs')) / 300), 0.5], [A.n('anticipation'), 0.3], [A.n('defIQ'), 0.2])), 'perception lag: how late an opponent\'s motion is seen', 's');
cap('def.read', (A) => lerp(0.05, 0.4, mix([A.n('anticipation'), 0.7], [A.n('defIQ'), 0.3])), 'how far ahead an opponent\'s path is extrapolated', 's');
cap('def.noise', (A) => lerp(1.6, 0.25, mix([A.n('anticipation'), 0.5], [A.n('defIQ'), 0.3], [A.n('concentration'), 0.2])), 'misjudging where an opponent is going (perception noise scale)', 'x');
// fakes: how much of a fake's motion the defender believes (1 = all of it)
cap('def.bite', (A) => around(A.n('discipline'), 1.6, 0.4), 'how strongly fakes and selling moves are believed', 'x');
cap('def.patience', (A) => around(mix([A.n('discipline'), 0.7], [A.n('defIQ'), 0.3]), 0.5, 1.6), 'how long the defender waits before committing to a read', 'x');
// on the ball
cap('def.contain', (A) => mix([A.n('onBallD'), 0.45], [A.n('perimeterD'), 0.2], [A.n('defIQ'), 0.2], [A.n('lateral'), 0.15]), 'on-ball containment technique (0..1)');
cap('def.gap', (A, C) => 4.2 * (1 - 0.18 * A.v('defPressure')) * around(C('def.contain'), 1.15, 0.92), 'preferred distance off the ball handler (before reading the threat)', 'ft');
cap('def.stanceDrop', (A, C) => 0.42 * C('kH') * (1 + 0.25 * A.v('defStance')) * around(mix([A.n('onBallD'), 0.6], [A.n('strength'), 0.4]), 0.7, 1.15), 'how far the hips drop in a defensive stance', 'ft');
cap('def.hipTurn', (A) => lerp(0.3, 0.13, mix([A.n('agility'), 0.4], [A.n('lateral'), 0.3], [A.n('onBallD'), 0.15], [A.n('defFootwork'), 0.15])), 'time to open the hips and turn to run', 's');
cap('def.closeout', (A) => mix([A.n('onBallD'), 0.2], [A.n('closeout'), 0.2], [A.n('discipline'), 0.3], [A.n('decel'), 0.3]), 'closeout control: arriving balanced, hand up (0..1)');
cap('def.interior', (A) => mix([A.n('interiorD'), 0.5], [A.n('postD'), 0.2], [A.n('defIQ'), 0.15], [A.n('strength'), 0.15]), 'interior position defense (0..1)');
cap('def.vertical', (A) => mix([A.n('interiorD'), 0.4], [A.n('discipline'), 0.35], [A.n('bodyControl'), 0.25]), 'keeps the arms straight up when contesting at the rim (0..1)');
// hands
cap('def.steal', (A) => mix([A.n('steal'), 0.7], [A.n('anticipation'), 0.075], [A.n('ballTracking'), 0.075], [A.n('coordination'), 0.15]), 'steal technique: aim and timing (0..1)');
cap('def.swipe', (A) => lerp(16, 30, mix([A.n('steal'), 0.3], [A.n('handSpeed'), 0.2], [A.n('coordination'), 0.3], [clamp01(S0 + (220 - A.v('reactionMs')) / 300), 0.2])), 'how fast a hand swipes at the ball', 'ft/s');
cap('def.handsClean', (A) => mix([A.n('discipline'), 0.6], [A.n('defIQ'), 0.25], [A.n('steal'), 0.15]), 'pulls the hands back before body contact (fewer reach-ins) (0..1)');
cap('def.gambleK', (A, C) => clamp01(0.3 + 0.35 * A.v('gamble') + 0.25 * (C('def.steal') - S0) - 0.3 * (A.n('discipline') - S0)), 'appetite for going for a steal or block (0..1)');
cap('def.block', (A) => mix([A.n('block'), 0.7], [A.n('anticipation'), 0.15], [A.n('coordination'), 0.15]), 'shot-blocking technique (0..1)');
cap('def.blockTiming', (A, C) => lerp(0.14, 0.025, C('def.block')), 'block jump timing error (sd)', 's');
cap('def.contest', (A) => mix([A.n('contest'), 0.7], [A.n('onBallD'), 0.15], [A.n('anticipation'), 0.15]), 'contest technique: hand placement and timing (0..1)');
cap('def.contestEarly', (A, C) => lerp(0.05, 0.3, C('def.contest')), 'how early the hand goes up before a release', 's');
cap('def.hustle', (A) => A.n('hustle'), 'effort plays: loose balls, chase-downs (0..1)');
// crowding an inactive, exposed dribbler (ai/defense/contain.js): reading that a handler standing still
// isn't a drive threat this instant, and liking to pressure - an appetite, never extra reach or speed
cap('def.crowd', (A) => clamp01(0.62 + 0.22 * A.v('defPressure') + 0.25 * (A.n('defIQ') - S0) + 0.2 * (A.n('anticipation') - S0) + 0.1 * A.v('gamble')), 'how readily the defender closes on an inactive dribbler (0..1)');
cap('def.help', (A) => mix([A.n('helpD'), 0.6], [A.n('defIQ'), 0.4]), 'help-defense reading: when to leave a man for the ball (defense/assignment.js) (0..1)');
// tendencies (style, not skill): willing to break the rules / looking for contact - distinct from how
// aggressive (defPressure, gamble), how disciplined, how strong
cap('def.dirty', (A) => clamp01(0.5 + 0.5 * A.v('dirty')), 'willingness to use illegal technique (0..1)');
cap('def.physical', (A) => clamp01(0.5 + 0.5 * A.v('physicality')), 'looks for body contact (0..1)');
// rebounding
cap('reb.read', (A) => lerp(3.2, 0.5, mix([A.n('rebound'), 0.6], [A.n('anticipation'), 0.2], [A.n('ballTracking'), 0.2])), 'error reading where a miss will come off', 'ft');
cap('reb.timing', (A) => lerp(0.16, 0.03, mix([A.n('rebound'), 0.7], [A.n('coordination'), 0.3])), 'rebound jump timing error (sd)', 's');
cap('reb.boxOut', (A) => mix([A.n('boxOut'), 0.6], [A.n('strength'), 0.25], [A.n('defIQ'), 0.15]), 'finding and sealing the opponent (0..1)');
cap('reb.secure', (A, C) => clamp01(mix([A.n('rebound'), 0.5], [A.n('ballRecovery'), 0.3], [A.n('strength'), 0.2]) * (0.85 + 0.15 * C('handScale'))), 'securing a contested rebound (0..1)');
// contact (any athlete, either end): bracing against it, how much it costs the hands
cap('ct.mass', (A, C) => C('mass') * around(mix([A.n('strength'), 0.8], [A.n('balance'), 0.2]), 0.82, 1.22), 'how heavy the body is in a contact (mass, held rigid by strength)', 'x');
cap('ct.brace', (A, C) => C('stability') * (0.8 + 0.4 * mix([A.n('interiorD'), 0.3], [A.n('balance'), 0.4], [A.n('strength'), 0.3])), 'how solidly a set athlete absorbs contact', 'x');
cap('ct.grip', (A, C) => clamp01(mix([A.n('protection'), 0.4], [A.n('strength'), 0.3], [A.n('ballHandle'), 0.3]) * (0.8 + 0.2 * C('handScale'))), 'holding on to the ball through a swipe (0..1)');
// the shooter's side: how much a contest disturbs THIS shooter (1 = baseline)
cap('sh.contestK', (A) => around(mix([A.n('contestedShot'), 0.6], [A.n('composure'), 0.4]), 1.45, 0.6), 'how much a contest disturbs the shot (1 = baseline)', 'x');

// ---- conditioning (athlete/condition.js): what effort costs THIS body and how it comes back ----------
// Demand is measured in units of the athlete's own critical speed (cs): 1 = the hardest pace they can hold
// for minutes. Above it the immediate store drains; below it, it refills. All provisional.
const pw = (x, lo, mid, hi) => (x <= S0 ? lerp(lo, mid, x / S0) : lerp(mid, hi, (x - S0) / (1 - S0)));
cap('cond.cs', (A, C) => pw(A.n('cardio'), 6.0, 12.9, 16.0) * Math.pow(C('mass'), -0.15), 'critical speed: the fastest pace held for minutes (heavier bodies a little lower)', 'ft/s');
cap('cond.store', (A) => 34 * around(mix([A.n('sprintEndurance'), 0.75], [A.n('conditioning'), 0.25]), 0.45, 1.6), 'immediate-energy store (critical-speed seconds above the sustainable pace)', 's');
cap('cond.tauImm', (A) => 32 * around(mix([A.n('recovery'), 0.6], [A.n('repeatSprint'), 0.4]), 1.9, 0.6), 'immediate-energy refill time constant at rest', 's');
cap('cond.econ', (A) => around(A.n('efficiency'), 1.22, 0.85), 'movement cost multiplier (economy)', 'x');
cap('cond.sport', (A) => around(mix([A.n('sportFitness'), 0.7], [A.n('experience'), 0.3]), 1.35, 0.85), 'basketball-movement cost multiplier (slides, cuts, stance, jumps, contact)', 'x');
cap('cond.legEnd', (A) => around(mix([A.n('muscularEndurance'), 0.6], [A.n('strength'), 0.2], [A.n('conditioning'), 0.2]), 1.6, 0.6), 'leg fatigue rate from stops, cuts and running', 'x');
cap('cond.jumpEnd', (A) => around(mix([A.n('repeatJump'), 0.7], [A.n('muscularEndurance'), 0.3]), 1.6, 0.6), 'leg fatigue rate per jump', 'x');
cap('cond.upperEnd', (A) => around(mix([A.n('muscularEndurance'), 0.5], [A.n('strength'), 0.5]), 1.6, 0.6), 'upper-body / core fatigue rate (contact, hanging, post battles)', 'x');
cap('cond.muscRec', (A) => 420 * around(mix([A.n('longRecovery'), 0.5], [A.n('recovery'), 0.5]), 1.6, 0.65), 'muscle fatigue fade time constant at rest', 's');
cap('cond.exhRate', (A) => around(mix([A.n('conditioning'), 0.6], [A.n('cardio'), 0.4]), 1.7, 0.6), 'accumulated-exhaustion rate', 'x');
cap('cond.exhRec', (A) => 1500 * around(A.n('longRecovery'), 1.6, 0.6), 'accumulated-exhaustion fade time constant at rest', 's');
cap('cond.hrTau', (A) => 26 * around(A.n('cardio'), 1.3, 0.75), 'cardiovascular response time constant', 's');
cap('cond.calm', (A) => 12 * around(mix([A.n('cardio'), 0.6], [A.n('recovery'), 0.4]), 1.7, 0.6), 'breathing settle time constant', 's');
cap('cond.tol', (A) => around(A.n('fatigueTolerance'), 1.35, 0.7), 'how much fatigue costs execution (1 = baseline)', 'x');
cap('cond.mental', (A) => around(mix([A.n('mentalToughness'), 0.7], [A.n('composure'), 0.3]), 1.6, 0.6), 'mental-fatigue rate', 'x');
cap('cond.warm', (A) => 80 * around(A.n('experience'), 1.3, 0.75), 'warm-up time constant (moderate activity)', 's');
cap('cond.iq', (A) => mix([A.n('energyIQ'), 0.6], [A.n('experience'), 0.25], [A.n('bodyAwareness'), 0.15]), 'energy-management intelligence (0..1)');
cap('cond.pacing', (A) => A.n('pacing'), 'effort discipline (0..1)');
cap('cond.compete', (A) => A.n('competitiveness'), 'competitiveness (0..1)');
cap('cond.tough', (A) => A.n('mentalToughness'), 'mental toughness (0..1)');
cap('cond.aware', (A) => A.n('bodyAwareness'), 'body awareness (0..1)');

// ---- individual moves: separate execution factors (not one multiplier) ---------
const SUPPORT = { crossover: 'transfer', betweenLegs: 'coordination', behindBack: 'transfer', spin: 'bodyControl', hesitation: 'bodyControl', inout: 'prof_fake', retreat: 'protection' };
for (const m of MOVE_NAMES) {
  cap(`mv.${m}.skill`, (A) => mix([A.n(`prof_${m}`), 0.5], [A.n('ballHandle'), 0.3], [A.n(SUPPORT[m]), 0.2]), `${m}: technical skill (0..1)`);
  cap(`mv.${m}.tempo`, (A, C) => around(mix([C(`mv.${m}.skill`), 0.5], [A.n('dribbleSpeed'), 0.5]), 1.4, 0.75) * (1 - 0.12 * A.v('tempo')), `${m}: time scale (<1 quicker)`, 'x');
  cap(`mv.${m}.precision`, (A, C) => around(mix([C(`mv.${m}.skill`), 0.5], [A.n('dribbleAccuracy'), 0.3], [A.n('coordination'), 0.2]), 2.2, 0.45), `${m}: bounce error scale`, 'x');
  cap(`mv.${m}.width`, (A, C) => (1 + 0.22 * A.v('width')) * around(C(`mv.${m}.skill`), 1.12, 0.94) * Math.sqrt(C('armScale')), `${m}: amplitude of ball path`, 'x');
  cap(`mv.${m}.sell`, (A) => (1 + 0.25 * A.v('aggression') + 0.15 * A.v('flair')) * around(mix([A.n('bodyControl'), 0.6], [A.n('prof_fake'), 0.4]), 0.85, 1.12), `${m}: body commitment / selling`, 'x');
  cap(`mv.${m}.exit`, (A) => around(mix([A.n('explosiveness'), 0.4], [A.n('lateral'), 0.3], [A.n('accel'), 0.3]), 0.6, 1.4), `${m}: push-off out of the plant`, 'x');
  cap(`mv.${m}.demand`, (A) => around(mix([A.n('balance'), 0.5], [A.n('bodyControl'), 0.5]), 1.6, 0.6), `${m}: instability the move costs`, 'x');
  cap(`mv.${m}.recover`, (A, C) => around(mix([A.n('ballRecovery'), 0.5], [A.n('coordination'), 0.3], [C('reactScore'), 0.2]), 0.6, 1.4), `${m}: fingertip correction budget`, 'x');
  cap(`mv.${m}.comfort`, (A) => 0.85 + 0.35 * (A.n(`prof_${m}`) - S0) + 0.2 * Math.max(-1, Math.min(1, (A.v('favored') || {})[m] || 0)), `${m}: how much the athlete likes using it`);
}

export const CAP_LIST = CAPS;

// ------------------------------------------------------------ evaluate (recording real inputs)
export function deriveCaps(rawAttrs) {
  const attrs = resolveAttrs(rawAttrs);
  const values = {}, deps = {};
  for (const c of CAPS) {
    const used = new Set();
    const A = {
      v: (id) => { used.add(id); return attrs[id]; },
      n: (id) => { used.add(id); return normOf(id, attrs[id]); },
    };
    const C = (key) => { for (const id of deps[key] || []) used.add(id); return values[key]; };
    values[c.key] = c.f(A, C);
    deps[c.key] = used;
  }
  return { attrs, values, deps };
}
