// LUH - every number of the Style in one place (request 13 section 20; docs/anime/luh.md; evidence:
// docs/research/bbz-styles4-luh.md, video PiRnDiC3G_U). Units: feet, seconds (sim time), ft/s, radians. Tags:
//   official   shown in the game (a toast, a tile, the Zone card)    observed   frames looked at (the research file)
//   community  the wiki / guide / a narrator                          estimate   a derivation (method given)
//   unknown    no source settles it: a placeholder                    adaptation an original top-down choice
// Only the 3 s global cooldown was readable in the footage: every other cooldown is an estimate or unknown.

export const ID = 'luh';

export const PALETTE = {
  main: '#9d49f5',       // adaptation: the request's electric purple; observed violet-magenta trails (1:01, 2:27)
  purple: '#9d49f5',     // adaptation
  violet: '#d24cff',     // observed: the hot violet of the dribble trail and the Mosh Pit dome (1:18.5, 4:21)
  lime: '#c8ff38',       // adaptation: the request's lime; observed lime equaliser bars (2:27) and sparks (5:48.5)
  black: '#111115',      // adaptation: the request's deep black; observed black shards in the trail (1:01)
  white: '#f5f7ff',      // adaptation: the request's white energy
  silver: '#acb0c2',     // adaptation: the request's metallic silver; observed silver jagged ring (3:48)
  gold: '#e0a838',       // observed: the bell's gold (5:53.5)
  teal: '#3ff2e0',       // observed: the Zone's teal rings (7:09-7:19)
};

// ---------------------------------------------------------------- the Style's global cooldown
export const GCD = {
  dur: 3,                // official: "Ability on global cooldown! Ready in 3 seconds" (toast, 1:59)
};

// ---------------------------------------------------------------- C on ball: RHYTHM DRIBBLE (+ follow-up FADEAWAY)
export const RHYTHM = {
  cooldown: 5,           // estimate: reused 5.5 s apart (1:06 -> 1:11.5)
  wind: 0.1,             // adaptation: s - the settle into the stance (shoulders on the beat)
  dash: 0.45,            // estimate: s - one dash between two frames 0.5 s apart (1:00.5-1:01)
  len: 14,               // estimate: ft - 2-3 body lengths per dash
  beats: 2,              // adaptation: two ball contacts (the dash's start and the reversal accent)
  fadeWindow: 4,         // estimate: s - the C tile read Fadeaway 1:19 -> 1:24
  toastSide: 'Wrong side of court!',   // official (toast, 1:02)
};
export const FADE = {
  back: 0.22,            // adaptation: s - the hop back
  len: 3.5,              // adaptation: ft
  maxD: 30,              // estimate: ft - "how close to hop to use the fadeaway" (both made from about the arc)
  assist: 1,             // community (narrator): "Which does an auto goal" - full assist on his own odds (blockable)
  toastFar: 'Too far away from hoop!',  // adaptation: the Bell's official toast reused for the distance rule
};

// ---------------------------------------------------------------- C off ball: SOUND ATTRACTION
export const ATTRACT = {
  cooldown: 14,          // unknown
  range: 30,             // estimate: ft - pulls from ~ 15-25 ft, "Ball is too far away!" beyond the arc (2:19)
  wind: 0.16,            // adaptation: s - the waves close in before the ball turns
  speed: 34,             // estimate: ft/s - the pull took about a second (2:12 -> 2:13)
  maxT: 1.6,             // adaptation: s - the pull gives up after this
  reach: 2.6,            // adaptation: ft - from his hands: caught
  toastHeld: 'Ability missed.',            // official (toast, 1:47): pressed while the ball was held
  toastFar: 'Ball is too far away!',       // official (toast, 2:19)
  toastSide: 'Wrong side of court!',       // official (toast, 2:25)
};

// ---------------------------------------------------------------- V on ball: BACK 2 ME (+ the recall)
export const BACK = {
  cooldown: 12,          // unknown
  wind: 0.14,            // adaptation: s
  dist: 22,              // estimate: ft - the throw (2:27, 2:33)
  up: 16,                // estimate: ft/s - it went up high (2:34)
  noCatch: 0.35,         // adaptation: s - his own hands stay off the ball as it leaves them
  window: 3,             // estimate: s - recalled 1-2 s after the throw
  range: 45,             // estimate: ft - past it the recall refuses
  speed: 38,             // estimate: ft/s - the stream back (2:28 -> 2:28.5)
  maxT: 1.8,             // adaptation: s
  reach: 2.6,            // adaptation: ft
  toastFar: 'Ball has travelled too far!',   // official (toast, 2:25) - its move is our assignment (adaptation)
  toastHeld: 'Can\'t get the ball back!',    // official (toast, 3:01.5) - adaptation: shared with Tonka Car
};

// ---------------------------------------------------------------- V off ball: TONKA CAR
export const TONKA = {
  cooldown: 16,          // unknown
  range: 40,             // estimate: ft - the longest ride shown (3:02.5-3:04.5)
  speed: 30,             // estimate: ft/s - across ~ half the court in ~ 2 s
  maxT: 1.8,             // adaptation: s - the ride ends here, ball or not
  reach: 3,              // adaptation: ft - the ball's floor spot within this: he takes it
  maxZ: 7,               // adaptation: ft - a ball higher than this is not taken from the car
  every: 0.15,           // adaptation: s - the car re-aims at the ball this often (homing, not steering)
  toastHeld: 'Can\'t get the ball back!',    // official (toast, 3:01.5)
  toastFar: 'Ball is too far away!',         // adaptation: Sound Attraction's official toast reused
};

// ---------------------------------------------------------------- G: the Awakening (no name shown)
export const AWAKEN = {
  name: 'LUH',                           // adaptation: the cutscene shows "LÜH" lettering, no title; pixel font has no Ü
  cine: 'luh.awaken',                    // adaptation: the live cinematic (registered from index.js)
  hold: 3.0,                             // adaptation: the footage's cutscene runs ~ 20 s (3:41-4:02); ours is 3 s
  dur: 45,                               // unknown: the Styles' common Awakening length
};

// ---------------------------------------------------------------- awakened C: MOSH PIT
export const MOSH = {
  cooldown: 30,          // unknown
  wind: 0.3,             // adaptation: s - the activation (the three waves go out)
  r: 18,                 // estimate: ft - the dome held both players ~ 15 ft apart (4:51)
  fuse: 4,               // official: "the ball holder inside has 4 seconds to get rid of it" (toast, 4:29)
  speed: 36,             // estimate: ft/s - the ball pulled to him at the fuse (4:54.5 -> 4:55)
  maxT: 1.6,             // adaptation: s
  reach: 2.6,            // adaptation: ft
  toastBall: 'Not usable with ball!',    // official (toast, 4:17)
  toastStart: 'Mosh Pit started, the ball holder inside has 4 seconds to get rid of it.',   // official (toast, 4:29)
};

// ---------------------------------------------------------------- awakened B: BELL
export const BELL = {
  cooldown: 40,          // unknown: used twice in one Awakening (5:41, 6:23) - not one-use
  maxD: 30,              // estimate: ft - both from about the arc; "doesn't work that far" from mid-court (6:21)
  ring: 0.8,             // adaptation: s - the bell drops and rings ("KRANK", 5:53.5-5:57 in the cutscene)
  r: 11,                 // estimate: ft - the defenders in front were thrown back (6:37)
  stun: 1.4,             // estimate: s - they were still down as he slammed it
  push: 7,               // adaptation: ft/s - the push away from him
  rise: 0.55,            // adaptation: the alley-oop rise of the slam
  hang: 0.12,            // adaptation: s
  pts: 3,                // observed: 3 -> 6 (6:05) and 6 -> 9 (second use)
  toastBall: 'Not usable without ball!',  // official (toast, 6:13)
  toastFar: 'Too far away from hoop!',    // official (toast, 6:17)
};

// ---------------------------------------------------------------- T: Zone FLAWLESS
export const FLAWLESS = {
  dur: 18,               // unknown: the Zones' common 18 s
  shotPrep: 0.7,         // estimate: "Your shooting speed increases" (official card) - prep x0.7
  shotRise: 0.8,         // estimate: the rise x0.8
  ankleR: 7,             // estimate: ft - a defender this close in front who bites on his fake falls
  ankleCone: 1.0,        // adaptation: rad either side of his facing
  ankleDown: 1.2,        // estimate: s - a shorter fall than an ordinary ankle break (1.4 s)
};
