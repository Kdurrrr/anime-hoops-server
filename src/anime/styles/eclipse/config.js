// ECLIPSE - every number of the Style in one place (request 12 §21; docs/anime/eclipse.md). Units: feet, seconds (sim
// time), ft/s, radians. Each value carries one evidence tag (STYLES3-PLAN "Ground rules"):
//   official    the game showed it as text (a toast, a tile, a tooltip)     observed   frames looked at
//   community   a wiki / guide / narrator / caption                         estimate   a derivation (method given)
//   unknown     no source settles it: a provisional placeholder             adaptation an original top-down choice
// Research: docs/research/bbz-styles4-eclipse.md ("rbx" = rblxguide's page, a mirror of the Fandom wiki; "vid" = the
// full showcase vdaz9lkNtF8, looked at as contact sheets, one frame every 3 s). The request's palette, VFX and beat
// sheet are art direction (adaptation). The real player animates every move; clones are his own rendered silhouette.
export const ID = 'eclipse';

// the frozen ids (docs/anime/STYLES4-P2.md "Frozen ids"); the slots follow the guide (rbx): C Sky Katana; V Tri-Slash
// (on ball) / Blade Dash (off ball); awakened C Spirit Shot, B Clone Steal
export const IDS = {
  skyKatana: 'eclipse.skyKatana', triSlash: 'eclipse.triSlash', bladeDash: 'eclipse.bladeDash',
  spiritShot: 'eclipse.spiritShot', cloneSteal: 'eclipse.cloneSteal',
  zone: 'eclipse.samurai', awaken: 'eclipse.awaken', cine: 'eclipse.truePower',
};

// ---------------------------------------------------------------- identity (request §21 palette)
export const PALETTE = {
  main: '#3A2F8C',        // adaptation: request §21 dark indigo
  violet: '#6B3FA8',      // adaptation: deep violet
  pale: '#EEEAF8',        // adaptation: pale white
  silver: '#B9BCD0',      // adaptation: silver
  ink: '#0B0816',         // adaptation: black
  glow: '#9C86E8',        // adaptation: the lit edge of a slash (indigo-violet, lighter)
  awaken: '#6B3FA8', zone: '#3A2F8C',
};

// ---------------------------------------------------------------- refusal / state toasts
export const TOAST = {
  noBall: 'Not usable without ball!',                 // adaptation: the shared wording of the on-ball moves
  withBall: 'Not usable with ball!',                  // adaptation: the shared wording of the off-ball moves
  paint: 'Enemy player too far away from hoop.',      // official (vid 1:00-1:09, Sky Katana with nobody in the paint)
  hoopFar: 'Too far away from hoop.',                 // official (vid 5:33, Spirit Shot from too deep)
  arc: 'Must be at the 3-point line!',                // adaptation (rbx "usable from the 3-point line"; too close in)
  noHolder: 'Ball must be on enemy player!',          // adaptation (rbx "the opponent must have the ball")
  holderFar: 'Enemy player too far away!',            // official (vid 5:15, Clone Steal from far)
};

// ---------------------------------------------------------------- C: SKY KATANA
// jump off an opponent's head into a dunk; the opponent must be in the paint; usable from the 3-point line;
// blockable (rbx). It scores 2 (vid 1:18, 1:30: 0-2, 2-4)
export const SKY = {
  cooldown: 60,           // community (rbx "60 s")
  minD: 14,               // adaptation: ft from the rim - inside this he is past "the 3-point region" (request 14: widened - an estimate band, not the reference)
  maxD: 31,               // estimate: ft - the arc (23.75) plus a long step; deeper refuses (the vid toasts "too far")
  paintD: 16,             // estimate: ft from the rim - the lane is 19 ft from the baseline, the rim 5.25 ft off it
  paintW: 8,              // official: ft - half the 16 ft lane (the court's own lines)
  gather: 0.15,           // adaptation: s - he gathers the ball
  approach: 0.3,          // adaptation: s - he closes on the defender
  stopShort: 2.2,         // adaptation: ft in front of the defender the approach ends (the take-off step)
  rise: 0.62,             // adaptation: s - the vault over the defender to the rim (an "extraordinary jump")
  hang: 0.22,             // adaptation: s on the rim
  stepStun: 0.4,          // adaptation: s - the defender used as the step dips under him (a short stun, no fall)
  impactR: 7,             // adaptation: ft round the rim a MADE dunk's pressure wave reaches
  knock: 0.9,             // adaptation: s on the floor (a controlled ragdoll, light)
};

// ---------------------------------------------------------------- V on ball: TRI-SLASH
// dribble round to draw a triangle that speeds up allies and slows opponents inside it, darkening their screens (rbx).
// The field in vid 3:12-3:24 spans most of a lane's width per side
export const TRI = {
  cooldown: 60,           // community (rbx "60 s")
  side: 13,               // estimate: ft - a side of the triangle (vid 3:12: about the free-throw circle's width x2)
  leg: 0.17,              // adaptation: s per dribble leg (three legs: the triangle closes where he started)
  settle: 0.08,           // adaptation: s - the corners flash, the field opens
  dur: 8,                 // unknown: s the field stays
  mateRun: 1.18,          // unknown: teammates' run / ball-run speed inside (rbx "speeds up allies")
  mateDribble: 1.15,      // unknown: teammates' dribble speed inside (vid 3:21 caption "cleaner, quicker dribbles")
  oppRun: 0.78,           // unknown: opponents' run speed inside (rbx "slows opponents")
  dark: 0.6,              // adaptation: the darkening amount of an opponent's own view inside (rbx "darkening their screens")
  edge: 0.3,              // adaptation: ft - the edge belongs to the field (a body on the line is inside)
};

// ---------------------------------------------------------------- V off ball: BLADE DASH
// a near-instant dash toward the opponent that can steal; it can be ankle-broken (rbx); from far it doesn't steal (vid
// 2:21 caption)
export const BLADE = {
  cooldown: 60,           // community (rbx "60 s")
  windup: 0.05,           // adaptation: s
  dash: 0.1,              // adaptation: s - "near-instant" (rbx)
  dist: 16,               // estimate: ft - a burst, not a teleport: a holder farther than dist + reach is out of reach
  reach: 3,               // adaptation: ft from the dash's end the holder is stolen from
  look: 24,               // adaptation: ft - the opponent it dashes toward is picked within this
  after: 0.16,            // adaptation: s recovery
};

// ---------------------------------------------------------------- G: THE TRUE POWER OF ECLIPSE (the Awakening)
export const AWAKEN = {
  name: 'THE TRUE POWER OF ECLIPSE', // community (rbx)
  dur: 60,                // unknown: the framework's Awakening length (as the other Styles)
  hold: 2.9,              // adaptation: s - the request's 0-2900 ms beat sheet = the live cinematic's length
};

// ---------------------------------------------------------------- C (awakened): SPIRIT SHOT (once)
// four clones, he shuffles among them and shoots or passes; he cannot move; at the 3-point line (rbx). In vid 5:36-6:06
// the five stand abreast across the line to the rim and the shot goes in for 3 (8-11 at 5:42, 13-16 at 6:06); only the real one can
// be stolen from (vid 6:21 caption)
export const SPIRIT = {
  uses: 1,                // community (rbx "One use")
  minD: 16,               // adaptation: ft - "at the 3-point line" (rbx), the 3-point family's band (quality-02: Popstar,
                          // Referee, King NYC, Uncle Sam 16-33 ft); was 19 (the arc - 4.75; request 14 n96)
  maxD: 30,               // estimate: ft - deeper toasts "Too far away from hoop." (vid 5:33)
  n: 4,                   // community (rbx "four clones")
  gap: 4.2,               // observed: ft between the five abreast (vid 5:36, about a body and a half apart)
  form: 0.35,             // adaptation: s - the clones step out
  swaps: 3,               // adaptation: shuffles of the real one among the slots
  swap: 0.24,             // adaptation: s per shuffle
  set: 0.2,               // adaptation: s - the final set before the release
  relZ: 8.6,              // adaptation: ft - the release over his head
  entrySlope: 1.0,        // adaptation: an ordinary jump-shot arc
  flightMin: 1.0,         // adaptation: s
  passSpeed: 60,          // adaptation: ft/s the pass when he passes instead
  missBy: 2.2,            // adaptation: ft beside the rim a miss is aimed
};

// ---------------------------------------------------------------- B (awakened): CLONE STEAL (once)
// two clones deal with the enemy team while you strike and steal; the opponent must have the ball (rbx)
export const CLONE = {
  uses: 1,                // community (rbx "One use")
  range: 40,              // estimate: ft - farther toasts "Enemy player too far away!" (vid 5:15 from about half court)
  emerge: 0.3,            // adaptation: s - the two clones emerge
  run: 0.35,              // adaptation: s - they reach their marks while he closes in
  strike: 0.12,           // adaptation: s - the steal
  stopShort: 1.6,         // adaptation: ft from the holder his approach ends
  disrupt: 1.5,           // unknown: s the clones' marks are stunned ("deal with the enemy team", rbx)
  holderStun: 0.6,        // adaptation: s the holder is struck after the steal (he can't take it straight back)
};

// ---------------------------------------------------------------- T: Zone SAMURAI
// "Significantly increased dribble speed, but you lose a dribble." (in-game text via rbx) - the drawback is kept
export const ZONE = {
  dur: 20,                // unknown: the framework's Zone length (as the other Styles)
  dribbleSpeed: 1.35,     // estimate: dribble.speedMul - "significantly increased" read as about a third faster
  ballRun: 1.1,           // estimate: move.ballRun - the run with the ball follows the dribble a little
  charges: -1,            // community (rbx "you lose one dribble")
};

// ---------------------------------------------------------------- statuses / mods
export const STATUS = {
  triMate: 'eclipse.triSlash.mate', triOpp: 'eclipse.triSlash.opp', step: 'eclipse.skyKatana.step',
  disrupt: 'eclipse.cloneSteal.disrupt', struck: 'eclipse.cloneSteal.struck', zone: 'eclipse.samurai',
};
