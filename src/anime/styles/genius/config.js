// GENIUS - every number of the Style in one place (request 12 §22; docs/anime/genius.md). Units: feet, seconds (sim
// time), ft/s, radians. Each value carries one evidence tag (STYLES3-PLAN "Ground rules"):
//   official    the game showed it as text (a toast, a tile, a tooltip)     observed   frames looked at
//   community   a wiki / guide / narrator / caption                         estimate   a derivation (method given)
//   unknown     no source settles it: a provisional placeholder             adaptation an original top-down choice
// Research: docs/research/bbz-styles4-genius.md ("rbx" = rblxguide's page, a mirror of the Fandom wiki; "vid" = the
// full showcase 0_yn4u5VqzI, looked at as contact sheets with its captions). The request's palette, VFX and beat sheet
// are art direction (adaptation). Cerebral, not loud: thin lines, grids, target marks; the real player animates.
export const ID = 'genius';

// the frozen ids (docs/anime/STYLES4-P2.md "Frozen ids"); the slots follow the guide (rbx): C Target Pass (on ball) /
// Lockdown Target (off ball); V Slow IQ (on ball) / Screen (off ball); awakened C Disable, B Decline
export const IDS = {
  targetPass: 'genius.targetPass', lockdownTarget: 'genius.lockdownTarget', slowIq: 'genius.slowIq', screen: 'genius.screen',
  disable: 'genius.disable', decline: 'genius.decline',
  zone: 'genius.control', awaken: 'genius.awaken', cine: 'genius.impossible',
};

// ---------------------------------------------------------------- identity (request §22 palette)
export const PALETTE = {
  main: '#39FF7A',        // adaptation: request §22 neon green
  dark: '#0E5A2E',        // adaptation: dark green
  white: '#F2FFF6',       // adaptation: white (a green cast)
  ink: '#04140A',         // adaptation: black
  cyan: '#5CF2FF',        // adaptation: cyan accents
  mid: '#1FB45A',         // adaptation: the line between neon and dark
  awaken: '#39FF7A', zone: '#1FB45A',
};

// ---------------------------------------------------------------- refusals (the toasts)
export const TOAST = {
  noBall: 'Not usable without ball!',                 // adaptation: the shared wording of the on-ball moves
  withBall: 'Not usable with ball!',                  // official (vid: an off-ball move pressed with the ball)
  noHolder: 'Ball must be on enemy player!',          // official (vid: Lockdown Target with nobody holding it)
  holderFar: 'Enemy player too far away!',            // adaptation (the wording other Styles' "too far" toasts use)
  noFront: 'Someone must be infront of you!',         // official (vid 0:29, Slow IQ alone; the game's spelling)
  noMate: 'No teammate to pass to!',                  // adaptation (Target Pass with nobody to pass to)
};

// ---------------------------------------------------------------- C on ball: TARGET PASS
// "Charge a pass to the teammate you look at; unblockable, and a longer charge means a faster ball and more
// knockback" (rbx). The charge is the ability key held (C): released, the ball goes; AI and tests ask a charge time
export const TARGET = {
  cooldown: 70,           // community (rbx "70 s")
  minCharge: 0.12,        // adaptation: s - a tap still gathers (the pass never leaves without the gather)
  maxCharge: 1.2,         // estimate: s - full charge (vid 0:17-0:21: the hold before the throw is about a second)
  autoRelease: 1.6,       // adaptation: s - held past this, the ball goes on its own (no holding the ball forever)
  aiCharge: 0.6,          // adaptation: s - the AI's default charge when the view gives none
  speedMin: 45,           // estimate: ft/s at no charge - a sharp chest pass (the shared pass is ~40)
  speedMax: 95,           // estimate: ft/s at full charge - "faster ball" (a near-straight line over half court)
  cone: 0.6,              // adaptation: rad - "the teammate you look at": the aim cone
  range: 70,              // adaptation: ft - a teammate past this is not "looked at"
  knockFrom: 0.35,        // adaptation: the charge share (0..1) from which the ball knocks back what it passes through
  laneR: 1.6,             // adaptation: ft - the ball passes THROUGH a body (its centre this close to the ball's path)
  laneZ: 7,               // adaptation: ft - only below head height
  pushMin: 3,             // adaptation: ft of knockback at knockFrom
  pushMax: 8,             // adaptation: ft of knockback at full charge
  stunMin: 0.4,           // adaptation: s on the floor at knockFrom
  stunMax: 1.2,           // adaptation: s at full charge
};

// ---------------------------------------------------------------- C off ball: LOCKDOWN TARGET
// "Automatically follow the ball holder and play a wheel-timing challenge until you fail or they throw; cannot catch
// the ball from Target Pass" (rbx); "Can grab passes up close" (rbx strengths)
export const LOCK = {
  cooldown: 70,           // community (rbx "70 s")
  range: 30,              // adaptation: ft - the holder must be this close to start
  gap: 4.5,               // adaptation: ft he keeps between the holder and the hoop he defends (a guarding distance)
  near: 0.6,              // adaptation: ft - closer than this to his spot he stands (no jitter)
  sprintAt: 4,            // adaptation: ft - farther than this from his spot he sprints to it
  period: 1.1,            // estimate: s per turn of the wheel (the shared challenge's default is 1.2; a "read" is quick)
  zone: [0.62, 0.78],     // adaptation: the green arc (fractions of a turn): about a sixth of the wheel
  key: 'C',               // adaptation: press the ability key again on green (no new control)
  aiHit: 0.7,             // adaptation: the AI's odds per wheel (never a guaranteed hit)
  maxDur: 10,             // adaptation: s - the shared forced-input cap; it ends there at the latest
  grab: 3.5,              // adaptation: ft round him a pass by his target is taken ("grab passes up close")
  grabWin: 0.4,           // adaptation: s after the throw the grab is live
};

// ---------------------------------------------------------------- V on ball: SLOW IQ
// "Nutmeg through the opponent in front, stunning them and regenerating your dribbles" (rbx); "Someone must be
// infront of you!" (vid 0:29)
export const SLOWIQ = {
  cooldown: 70,           // community (rbx "70 s")
  range: 9,               // adaptation: ft - "in front of you": this close
  cone: 0.9,              // adaptation: rad - and within this of his aim
  read: 0.12,             // adaptation: s - he reads the man (the ball drops low)
  tossSpeed: 18,          // adaptation: ft/s along the floor - the ball under the man
  tossVz: 2,              // adaptation: ft/s up from the dribble hand (a low skip: it never rises above the knees)
  side: 3.4,              // adaptation: ft - his step round the defender's shoulder
  sideDur: 0.16,          // adaptation: s
  chase: 26,              // adaptation: ft/s - he runs onto the ball
  catchR: 3,              // adaptation: ft - the hands reach a low ball this far
  catchZ: 4.5,            // adaptation: ft - up to the waist
  window: 1.1,            // adaptation: s - not caught by then, the ball is anybody's
  stun: 1.6,              // unknown: s the nutmegged man is stunned ("stunning them")
  after: 0.12,            // adaptation: s - the recovery
};

// ---------------------------------------------------------------- V off ball: SCREEN
// "Create a shield that knocks back and stuns anyone who touches it and gives you a speed boost; you cannot move while
// using it" (rbx). The boost comes after (he cannot move during it): our reading
export const SCREEN = {
  cooldown: 70,           // community (rbx "70 s")
  raise: 0.18,            // adaptation: s - the shield forms
  dur: 2.5,               // unknown: s the shield stands (vid 0:38-0:42: about two to three seconds)
  r: 3.6,                 // adaptation: ft - the hexagon's corner radius (the drawn shield is this same polygon)
  push: 4.5,              // adaptation: ft of knockback
  stun: 1.2,              // unknown: s ("stuns anyone who touches it")
  boost: 1.25,            // estimate: move.run x after the shield - "a speed boost"
  boostDur: 3,            // unknown: s
};

// ---------------------------------------------------------------- G: the Awakening IMPOSSIBLE!
export const AWAKEN = {
  name: 'IMPOSSIBLE!',    // community (rbx "Impossible!")
  dur: 60,                // unknown: s - the framework's default awakening length (as the other Styles)
  hold: 2.9,              // adaptation: s - the live cinematic (request §22 beat sheet: 0-2900 ms)
};

// ---------------------------------------------------------------- C (awakened): DISABLE
// "Court becomes a neon green grid for 15 seconds; the other team's abilities are disabled and you get a speed boost.
// One use" (rbx); "you get speed, increase dribbling power, and disable abilities" (vid 1:06 narration)
export const DISABLE = {
  uses: 1,                // community (rbx "One use")
  dur: 15,                // community (rbx "15 seconds"; vid 1:06: the countdown runs from about 13 when first seen)
  cast: 0.3,              // adaptation: s - the grid unfolds
  tick: 0.25,             // adaptation: s - a slot that gains an ability (a ball change) is locked within this
  run: 1.2,               // estimate: move.run x - "a speed boost"
  dribble: 1.15,          // estimate: dribble.speedMul x - "increase dribbling power" (vid narration)
};

// ---------------------------------------------------------------- B (awakened): DECLINE
// "Cutscene where you read the opponent's throw, attract the ball and run past them. One use" (rbx)
export const DECLINE = {
  uses: 1,                // community (rbx "One use")
  range: 28,              // adaptation: ft - the holder must be this close (vid 1:19: used from about a lane away)
  read: 0.55,             // adaptation: s - the reading lines (request §22 cinematic)
  throwSpeed: 30,         // adaptation: ft/s - the throw he reads (an ordinary pass)
  dash: 0.18,             // adaptation: s - he cuts into the lane
  cut: 0.45,              // adaptation: share of the way along the throw he meets it
  pull: 4,                // adaptation: ft - the ball is "attracted" from this far
  past: 9,                // adaptation: ft - he runs past the thrower
  pastDur: 0.3,           // adaptation: s
  holderStun: 0.5,        // adaptation: s - the thrower, beaten, stands
};

// ---------------------------------------------------------------- T: Zone CONTROL
// "Pumpfakes become stealable and highlighted, some unblockable passes become blockable, faster dribble after steals
// and larger block range" (rbx Control page). Which passes: the plain enhanced ones (ordinary, enhanced, resist-
// ordinary); protected, cinematic and uninterruptible passes stay out of reach (adaptation: never every pass)
export const ZONE = {
  dur: 20,                // unknown: the framework's Zone length (as the other Styles)
  blockR: 1.3,            // estimate: block.r x - "larger block range"
  stealDribble: 1.3,      // estimate: dribble.speedMul x after a steal - "faster dribble after steals"
  stealDur: 4,            // unknown: s
  laneR: 3.5,             // adaptation: ft - his jumping reach round a pass he may now take
};

// ---------------------------------------------------------------- statuses / mods
export const STATUS = {
  knock: 'genius.targetPass.knock', nutmeg: 'genius.slowIq.stun', screen: 'genius.screen.stun', screenBoost: 'genius.screen.boost',
  disabled: 'genius.disable.lock', disableRun: 'genius.disable.run', declined: 'genius.decline.beaten', zone: 'genius.control', stealRush: 'genius.control.steal',
};
