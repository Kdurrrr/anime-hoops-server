// KING - every number of the Style in one place (request 13 section 9; docs/anime/king.md; evidence:
// docs/research/bbz-styles4-king.md). Units: feet, seconds (sim time), ft/s, radians. Each value carries one tag:
//   official   shown in the game (a toast, a tile)        observed   frames looked at (the research file's timestamps)
//   community  the wiki / guide / a narrator              estimate   a derivation (method given)
//   unknown    no source settles it: a placeholder         adaptation an original top-down choice
// Reference: Basketball: Zero "King" (Limited, King vs Air event 2025-11-21). C No Look Pass (on ball) / Flop (off
// ball); V Self Alley; awakening THE KING -> C Turnover, V Self Alley, B King's Block; Zone Majestic (observed tiles).
// Scale: a run is 15 ft/s, the rim 10 ft up, the arc 23.75 ft, a body about 2 ft across, hand reach 8.5 ft.

export const ID = 'king';

// ---------------------------------------------------------------- identity (request s.9 "Visual identity")
export const PALETTE = {
  main: '#e0b02c',       // adaptation: royal gold (request palette), the card / HUD colour
  gold: '#e0b02c',       // adaptation
  amber: '#ff9f1a',      // adaptation: the amber highlight
  light: '#fff1b8',      // adaptation: the gold's hot core
  purple: '#4a1f6e',     // adaptation: dark royal purple
  violet: '#7d3fb0',     // adaptation: the purple's lit edge
  white: '#fbf8ef',      // adaptation
  black: '#120d18',      // adaptation
};

// ---------------------------------------------------------------- C on ball: NO LOOK PASS
export const NOLOOK = {
  cooldown: 60,          // community: 60 s (wiki)
  look: 0.22,            // adaptation: s - he looks the other way (the false cue), the arm comes across
  recover: 0.18,         // adaptation
  speed: 78,             // adaptation: ft/s - a fast pass (the shared pass is ~55); PROTECTED category (community: "unblockable")
  toastNone: 'No teammate to pass to!',   // adaptation
  // the forced shot (community): a teammate who catches it near the three-point line shoots at once
  forceMin: 20.5,        // estimate: ft from the rim - "near the three-point line" (the arc is 23.75 ft; the corner 22)
  forceMax: 27.5,        // estimate: ft - a step and a half behind the arc
  forceWindow: 2.5,      // adaptation: s after the release the catch still counts as this pass's
  makeOwnHalf: 0.8,      // community: "80% to go in if the pass came from your own half" (one seeded roll, ctx.rng)
  // from the other half no number is given (unknown): the shooter's own odds (no assist)
  sureDur: 1.6,          // adaptation: s the make status lives
};

// ---------------------------------------------------------------- C off ball: FLOP
export const FLOP = {
  cooldown: 60,          // community: 60 s (wiki)
  toastNone: 'Ball must be on enemy player!',   // observed (juzI8 ~58 s on Turnover; the guide: Flop needs an enemy holder)
  set: 0.15,             // adaptation: s - the stance
  window: 1.5,           // unknown: the active window is not documented; 1.5 s
  contact: 2.6,          // estimate: ft between the two bodies' centres (two 2 ft bodies touching + a step)
  minSpeed: 5,           // estimate: ft/s toward him - "runs directly into you" (a third of a run)
  cone: 0.6,             // estimate: rad - how "directly": the runner's velocity within this of the line to King
  failStun: 1.0,         // community: "stunned for a second"
  fall: 0.55,            // adaptation: s of King's exaggerated fall (cosmetic: the presentation's fall; he keeps the ball)
  skid: 2.2,             // adaptation: ft King skids back
  victimTier: 'light',   // adaptation: the runner falls (parity dunk.knock light: a short stumble to the floor)
};

// ---------------------------------------------------------------- V: SELF ALLEY
export const ALLEY = {
  cooldown: 60,          // community: 60 s (wiki)
  maxD: 22,              // community: "inside the two-point area" (the arc 23.75 ft; a little inside it)
  toast: 'Too far away from hoop.',   // observed (juzI8 ~4:13 match clock)
  drive: 0.32,           // adaptation: s - the drive with the ball toward the launch spot
  launchD: 8,            // adaptation: ft from the rim where he tosses it up (he drives in to here)
  driveMax: 46,          // adaptation: ft/s cap on the drive (a long drive just gets him closer)
  apexZ: 11.6,           // adaptation: ft - the toss's apex, a little over the rim
  apexBack: 1.4,         // adaptation: ft in front of the rim (toward King) the apex sits
  handZ: 4.6,            // adaptation: ft - the ball leaves his hands at the chest
  catchZMin: 3, catchZMax: 10, catchR: 2.8,  // estimate: the hands in the air (the shared aerial catch volume)
  window: 1.4,           // adaptation: s the tossed ball stays his (the reservation)
  catchAt: 0.85,         // adaptation: the hands open at this share of the toss's rise (he catches it high, near the apex)
  leap: 5.6,             // adaptation: ft of the leap at the ball
  hang: 0.18,            // adaptation
  unblockDur: 1.2,       // adaptation: s the ordinary-block protection holds from the toss (the side rule replaces it)
  // community: "blockable only from the side": ordinary jump blocks count only from the side band (parity
  // block.dunk front..side measured from his heading); front and rear are refused
};

// ---------------------------------------------------------------- the Awakening: THE KING
export const AWAKEN = {
  name: 'THE KING',      // official (cinematic "The King.")
  cine: 'king.theKing',  // adaptation: the live cinematic's id
  hold: 2.9,             // adaptation: s of the live cinematic
  dur: 45,               // unknown: the awakened time is not documented (the Styles' common 45 s)
  requiresBall: true,    // community: "you must have the ball"
  line: 'Give it up for the... BASKETBALL KING!',   // observed (commentator, juzI8)
};

// ---------------------------------------------------------------- awakened C: TURNOVER (one use)
export const TURNOVER = {
  uses: 1,               // community
  toastBall: 'Not usable with ball!',            // observed (juzI8 ~58 s)
  toastNone: 'Ball must be on enemy player!',    // observed (juzI8 ~60 s)
  toastSide: 'Opponent must be on your side of the court!',   // community (narrator 2:40)
  toastFar: 'Too far away!',                     // adaptation
  range: 30,             // unknown: not documented; ft from King to the handler
  lock: 0.45,            // adaptation: s the handler is locked down
  strip: 0.12,           // adaptation: the fumble
  runSpeed: 44,          // adaptation: ft/s of King's run up the court (a transition sprint, about 3x a run)
  runMax: 2.2,           // adaptation: s cap on the run
  stopD: 9,              // adaptation: ft from the rim where the run ends and the dunk begins
  passAt: 0.12,          // adaptation: s into the run the teammate gives it back
  passSpeed: 70,         // adaptation: ft/s of the give-back (cinematic category)
  dunkRise: 0.42, dunkHang: 0.16,   // adaptation
  unblockDur: 1.4,       // adaptation: s of ordinary-block protection for the dunk (ability blocks still can)
};

// ---------------------------------------------------------------- awakened B: KING'S BLOCK (one use)
export const KBLOCK = {
  uses: 1,               // community
  toast: 'Opponent must be dunking near the hoop!',   // adaptation
  range: 20,             // unknown: not documented; ft from King to the dunker
  close: 0.2,            // adaptation: s of the chase-down burst
  closeMax: 90,          // adaptation: ft/s cap of the burst
  slow: 0.3,             // adaptation: the dunker's time scale during the burst (the moment stretches: request
                         //   "manga panels"), through play.time (guarded)
  behind: 1.4,           // adaptation: ft behind the dunker the burst ends (a chase-down from behind)
  swat: 0.12,            // adaptation
  land: 0.3,             // adaptation
  rise: 3.2,             // adaptation: ft of King's leap at the swat
  victimTier: 'medium',  // adaptation: the blocked player is ragdolled (parity dunk.knock medium)
  victimPush: 3,         // adaptation: ft
};

// ---------------------------------------------------------------- T: Zone MAJESTIC
export const MAJESTIC = {
  dur: 18,               // unknown: no Zone length documented (the Zones' common 18 s)
  blockR: 1.35,          // unknown: "increased block range" -> parity block.r x1.35
  passSpeed: 1.5,        // unknown: "significantly increased passing speed" -> parity pass.speed x1.5
  // community: "immune to unblockable dunks" -> his jump blocks reach dunks protected only against ORDINARY blocks
  // (PROT.BLOCK); a dunk protected against ability blocks, the ball or a cinematic stays out of reach
};
