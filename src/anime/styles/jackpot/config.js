// JACKPOT: every number of the Style (directive section 6; docs/anime/jackpot.md). Each one says where it comes from:
//   wiki    docs/research/anime-styles-wiki.md (RG-J, RG-777, BZW-J...): confirmed by a text source
//   video   docs/research/anime-styles-video.md: seen in the footage
//   spec    the directive's own proposal (docs/requests/06-anime-styles.md)
//   invented ours: no source settles it; chosen to sit sanely next to the street game's physics
// Units: s = sim seconds, ft = feet, ft/s, x = a multiplier, rad = radians, w = a weight (relative odds).
// Court for scale: 94 x 50 ft (half court 47 ft); a sprint tops out near 17-22 ft/s; the 1v1 is played on one half.

// ---------------------------------------------------------------- Lucky Bounce (C)
export const BOUNCE = {
  cooldown: 35,            // s      wiki (RG-J, BZW-J: 35 s)
  whiffCooldown: 4,        // s      invented: a bounce that resolves without its defender costs this, not 35 s
  range: 9,                // ft     invented: how far the defender in front may be (no source gives a range)
  cone: 1.0,               // rad    invented: half-angle round the stick (or facing) the defender must be in
  // directive 09 §16.3 acquisition (docs/anime/abilities-audit.md); tag adaptation = an original top-down choice
  touch: 2.2,              // ft     adaptation: a defender this close counts whatever the angle (bodies touching)
  lead: 0.15,              // s      adaptation: a defender who will be in the cone this soon counts (prediction)
  acquireWindow: 0.3,      // s      adaptation: a press with no defender there yet waits this long for one
  minRange: 1.5,           // ft     invented: closer than this there is no room to bounce it past him
  // the route round him (directive 6.2 steps 3-9): the player swings round one side, the ball the other
  sideGap: 3.0,            // ft     invented: how far beside the defender the player passes
  beyond: 3.6,             // ft     invented: how far past him the player comes out
  exitLat: 0.9,            // ft     invented: the exit is this far to the player's side of the line through him
  ballGap: 1.5,            // ft     invented: the ball bounces this far beside him, on the other side
  edge: 1.5,               // ft     invented: the route and the exit stay this far inside the legal area
  ballEdge: 0.6,           // ft     invented: the ball's bounce point stays this far inside it
  stickSide: 0.25,         // x      invented: a stick this far sideways (of 1) picks the side; less = the safest side
  // timing (directive 6.2 "suggested animation timing": prep 120 ms, bounce 100, bypass 220-350, recovery 100 + 100-150)
  prep: 0.12,              // s      spec
  bounceT: 0.10,           // s      spec
  bypass: 0.30,            // s      spec (220-350 ms)
  catchT: 0.10,            // s      spec (ball recovery 100 ms)
  recover: 0.12,           // s      spec (100-150 ms)
  impactAt: 0.5,           // x      invented: the defender reacts halfway through the bypass (as the player passes him)
  ballBounceAt: 0.42,      // x      invented: the ball hits the floor this far through bounce + bypass
  stun: 1.0,               // s      invented: "briefly stuns them" (wiki RG-J) gives no time
};

// ---------------------------------------------------------------- Lucky Pass (C after a Bounce; V after a steal)
export const PASS = {
  window: 6,               // s      invented (= the framework's follow-up window): how long the follow-up waits
  cooldown: 0,             // s      invented: the slot's own cooldown (Bounce's 35 s / Steal's 40 s) keeps running underneath
  style: 'hard',           // -      the engine's rope pass (game/wire.js: ~40 ft/s, at the chest) = "exceptionally fast"
  cone: 0.8,               // rad    invented: a teammate within this of the stick is "the one you aim at" (wiki)
  minD: 3, maxD: 70,       // ft     invented: a pass's range (the team modes' own PASS.minD / maxD)
  windup: 0.08,            // s      invented: the card seal behind the ball
  release: 0.22,           // s      invented: the engine releases a pass ~0.14 s after it is asked for
  protect: 1.8,            // s      invented: how long the thrown ball is out of ordinary hands (the engine's pass
                           //        belongs to its receiver 1.6 s; Lock's Intercept still takes it: directive 6.3)
};

// ---------------------------------------------------------------- Jackpot Steal (V)
export const STEAL = {
  cooldown: 40,            // s      wiki (RG-J: V, 40 s)
  whiffCooldown: 20,       // s      invented: a steal that comes up empty costs half
  range: 14,               // ft     invented: how far the ball may be when you start (wiki: "fails if you are too far")
  acquireWindow: 0.25,     // s      adaptation (directive 09 §16.3): a press a moment early waits this long for the ball to come in range
  windup: 0.15,            // s      invented: "short wind-up dash toward the ball" (wiki)
  track: 0.36,             // s      invented
  strike: 0.06,            // s      invented
  recover: 0.22,           // s      invented
  speed: 34,               // ft/s   invented: the tracking dash (a sprint is ~22)
  brakeSpeed: 6,           // ft/s   invented: the dash plants on the ball (a jog), never coasting through the carrier
  lead: 0.3,               // s      invented: the most it leads a moving ball
  reaims: 3,               // -      invented: the dash re-aims this many times while tracking ("controlled tracking limits")
  turnMax: 0.8,            // rad    invented: the most one re-aim may turn it
  reach: 3.0,              // ft     invented: base reach at the strike, plus reachSkill x the user's def.steal (0..1)
  reachSkill: 1.2,         // ft     invented
  reachZ: 9.5,             // ft     invented: a ball in the air higher than this is out of reach
  stumbleR: 5,             // ft     invented: a dribbler this close when it misses crosses you up ...
  stumble: 0.9,            // s      invented: ... a failed-steal ankle break (cause 'failedStealAnkle': Lock's
                           //        Unbreakable resists it, directive 8.6)
  window: 6,               // s      invented: how long the follow-up it unlocks waits
  // the follow-up rolled once when a steal succeeds (directive 6.4: "start with equal weights")
  weights: { dash: 1, stun: 1, pass: 1 },   // w  spec (equal); Lucky Pass gets 0 with no teammate, Lucky Stun 0
                                            //    with nobody stolen from (documented rules: jackpot.md)
};

// ---------------------------------------------------------------- Lucky Dash (V after a steal)
export const DASH = {
  cooldown: 0,             // s      invented: the steal's 40 s keeps running underneath
  dist: 36,                // ft     invented: "nearly half the court" (wiki RG-J) = 0.77 of our 47 ft half
  speed: 36,               // ft/s   invented: ~1.6x a sprint, 1 s of travel
  plant: 0.08,             // s      invented
  stop: 0.16,              // s      invented: the foot plant at the end
  // directive 09 §16.2: never refused for its direction - toward a wall it takes the nearest turn with room
  room: 3,                 // ft     invented (the old 'no room' probe): this much legal floor ahead = room to go
  turns: [0, Math.PI / 4, -Math.PI / 4, Math.PI / 2, -Math.PI / 2, (3 * Math.PI) / 4, (-3 * Math.PI) / 4, Math.PI],   // rad  adaptation: the turns tried, nearest first (slide along the wall)
};

// ---------------------------------------------------------------- Lucky Stun (V after a steal)
export const STUN = {
  dur: 3,                  // s      wiki (RG-J: 3 s)
  range: 30,               // ft     invented: the stolen-from player must still be this close
  gesture: 0.14,           // s      invented
  cast: 0.1,               // s      invented
  endLag: 0.4,             // s      wiki ("noticeable end lag", no time given): ours 0.4 s
  endLagSpeed: 0.6,        // x      invented: run speed during the end lag
};

// ---------------------------------------------------------------- the Awakening: ALL IN
export const AWAKEN = {
  dur: 30,                 // s      invented (the wiki gives no timer for Jackpot's awakening; = the framework default)
  iframes: 1.0,            // s      wiki ("some iframes after the ball to prevent instant stealing", Rubber Man
                           //        update): ours 1 s of no-strip as play resumes
};

// ---------------------------------------------------------------- Loaded Dice (C, awakened)
export const DICE = {
  cooldown: 10,            // s      invented (the wiki lists no limit for the gamble moves)
  odds: { shot: 1, pull: 1 },   // w wiki (RG-J: equal odds)
  roll: 0.45,              // s      invented: the dice tumble (sim time; the presentation slows them to the result)
  window: 8,               // s      invented: how long the revealed move waits
};

export const SHOT = {
  cooldown: 0,             // s      invented
  gather: 0.12,            // s      invented
  timeout: 3,              // s      invented: the engine gives a shot this long to start
};

export const PULL = {
  cooldown: 0,             // s      invented
  range: 90,               // ft     wiki ("from anywhere"): the whole floor
  acquireWindow: 0.3,      // s      adaptation (directive 09 §16.3): a press a moment before the ball comes free waits this long
  sigil: 0.14,             // s      invented
  pull: 1.8,               // s      invented: the longest a pull lasts
  speed0: 16,              // ft/s   invented: the ball's pull speed at the start ...
  speed1: 42,              // ft/s   invented: ... rising to this as it comes in ("increase the pull intensity")
  steer: 9,                // 1/s    invented: how fast its velocity turns toward you (a curve, never a snap)
  catchZ: 4.2,             // ft     invented: it comes in at chest height
  dunkR: 7,                // ft     invented: an airborne dunk this close to the rim can be pulled (wiki: "can work
                           //        against dunks")
};

// ---------------------------------------------------------------- JACKPOT (B, awakened ultimate)
export const JACKPOT = {
  odds: { win: 75, lose: 25 },   // w  wiki (RG-J: 75% / 25%)
  spin: 0.3,               // s      invented: sim time from the roll to the result (the slot cinematic plays frozen in
                           //        between on the page; headless it is just this)
  reveal: 0.1,             // s      invented
  // win (wiki: 30 s, dribbles ankle-break nearby opponents, steals guaranteed)
  winDur: 30,              // s      wiki
  winSpeed: 1.25,          // x      spec (1.20-1.30; "the actual multiplier is not established")
  winSteal: 1.6,           // x      invented: def.steal (ordinary steals) at the stacking cap ...
  winStealAdd: 0.3,        // +      invented: ... plus the cap's add: as near "guaranteed" as the hands allow
  ankleR: 6,               // ft     invented: "nearby" opponents
  ankleCone: 2.0,          // rad    invented: in front or beside you (not behind)
  ankleDur: 1.4,           // s      invented: how long the dribble's victim is down
  ankleLock: 3,            // s      invented: the per-target retrigger lockout (directive 6.9)
  // lose (wiki: -10% movement speed for 10 s)
  loseDur: 10,             // s      wiki
  loseSpeed: 0.9,          // x      wiki
};

// ---------------------------------------------------------------- the 777 Zone
export const ZONE777 = {
  dur: 20,                 // s      invented (no source states a zone duration; = the framework default)
  odds: { blue: 1, yellow: 1, triple: 1 },   // w  wiki (RG-777: 33% each)
  speed: 1.2,              // x      spec (+20%) - BLUE FLASH and 777
  range: 1.55,             // x      invented: shotRange; a good shooter's comfortable range reaches about half
                           //        court ("from the center of the court to a few steps behind the throw-in
                           //        lines", wiki RG-777)
  vmax: 1.25,              // x      invented: shotVmax, so the ball can get there
  comboK: 0.6,             // x      invented: "two extra dribbles" (wiki) as the existing combo system - chaining
                           //        costs 40% less, so a 3-move chain stretches to about 5 at the same penalty
};

// ---------------------------------------------------------------- the play layer (directive 07, layer.play)
// Only read with the play layer on. Anything that scales a universal mechanic is a pp.* cap on a parity key
// (docs/anime/GAMEPLAY-PLAN.md §2.12); these are the Style-specific values behind those caps.
export const PLAY = {
  passSpeed: 40,           // ft/s   invented: = the engine's 'hard' rope pass the old path throws (game/wire.js ~40 ft/s)
  winStealRange: 1.5,      // x      invented: pp.steal.range in the WIN - "steals guaranteed" (wiki RG-J); B:Z ordinary
                           //        steals have no roll, so the WIN widens their reach instead
  winStealCone: 1.4,       // x      invented: pp.steal.cone in the WIN (same source)
  zoneRange: 1.75,         // x      wiki (RG-777 "from the center of the court to a few steps behind the throw-in
                           //        lines"): pp.shoot.range.max, centre court 47 ft / parity 28 ft = 1.68, plus a step
  zoneDribbles: 2,         // count  wiki (RG-777 "two extra dribbles"); community (bbz-gameplay.md §8: "777 jackpot: 5"
                           //        charges): pp.dribble.charges +2 on the parity 3
};

// the dev panel's forces (directive section 18): every Jackpot outcome, keyed to the stream that rolls it
export const FORCES = [
  { label: 'Lucky Dash', key: 'jackpot.jackpotSteal', value: 'dash' },
  { label: 'Lucky Stun', key: 'jackpot.jackpotSteal', value: 'stun' },
  { label: 'Lucky Pass', key: 'jackpot.jackpotSteal', value: 'pass' },
  { label: 'Lucky Shot', key: 'jackpot.loadedDice', value: 'shot' },
  { label: 'Lucky Pull', key: 'jackpot.loadedDice', value: 'pull' },
  { label: 'JACKPOT win', key: 'jackpot.jackpot', value: 'win' },
  { label: 'JACKPOT lose', key: 'jackpot.jackpot', value: 'lose' },
  { label: 'Blue Flash', key: 'jackpot.777', value: 'blue' },
  { label: 'Yellow Card', key: 'jackpot.777', value: 'yellow' },
  { label: '777', key: 'jackpot.777', value: 'triple' },
];

// the palette (video research where it was measured; the directive's proposals otherwise)
export const PAL = {
  green: '#22e978',        // spec emerald
  teal: '#2fe0a8',         // video aura teal
  deep: '#087a47',         // spec deep green
  mint: '#c8ffdc',         // spec mint-white
  flash: '#7fffe0',        // video mint flash
  gold: '#ffc84d',         // spec / video gold
  gold2: '#e8a812',        // video
  coin: '#f2c230', coinRim: '#b8860b',   // video
  red: '#d01818',          // video slot red
  lose: '#ff2030',         // video lose red
  purple: '#7434c8',       // spec
  violet: '#8a3cff',       // video dice purple
  magenta: '#b8339f',      // spec
  bill: '#d8c690',         // video banknote tan
  ink: '#101313',          // spec near-black
  blue: '#40c8f0', blue2: '#bff4ff',     // invented: BLUE FLASH (a cool variant)
  yellow: '#ffe24a',       // invented: YELLOW CARD
};
