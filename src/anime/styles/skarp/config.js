// SKARP - every number of the Style in one place (request 13 section 18; docs/anime/skarp.md; evidence:
// docs/research/bbz-styles4-skarp.md). Units: feet, seconds (sim time), ft/s, radians. Each value carries one tag:
//   official   shown in the game (a toast, a tile)        observed   frames looked at (the research file's timestamps)
//   community  the wiki / guide / a narrator              estimate   a derivation (method given)
//   unknown    no source settles it: a placeholder         adaptation an original top-down choice
// Reference: Basketball: Zero "Skarp" (Exclusive, a developer / staff Style, not in spins). C Lightning Slap (off
// ball) / Thunder Swarm (on ball; follow-up Rumble and Flash); V Dash (on ball) / Thunder Clap and Flash (off ball);
// NO Awakening ("There is no awakening": none is invented); Zone PapayaVision (staff only).
// Access: a restricted Style (access.js): never dealt, never listed, refused by the server unless the room's host
// enabled it in a private room (request s.18 "Access policy").
// Scale: a run is 15 ft/s, the rim 10 ft up, the arc 23.75 ft, half court ~41 ft from the rim, a body about 2 ft across.

export const ID = 'skarp';

// ---------------------------------------------------------------- identity (request s.18 "Visual identity")
export const PALETTE = {
  main: '#ffe143',       // adaptation: the request's proposed electric yellow
  white: '#f4faff',      // adaptation: the request's proposed white-hot
  yellow: '#ffe143',     // adaptation: the request's electric yellow
  orange: '#ff982e',     // adaptation: the request's deep orange
  black: '#111217',      // adaptation: the request's black (the contours)
  cyan: '#bfefff',       // adaptation: the request's "pale cyan secondary highlights"
  steel: '#3a3f4c',      // adaptation: the black's lit edge
  papaya: '#ff8a3d',     // adaptation: PapayaVision's warm orange
  papayaPale: '#ffd9b0', // adaptation: its hot core
};

// ---------------------------------------------------------------- C off ball: LIGHTNING SLAP
export const SLAP = {
  cooldown: 60,          // community: 60 s (the guide's tile)
  toastBall: 'Not usable with the ball',     // adaptation (the reference's toast is not legible)
  toastFar: 'No ball handler close enough',  // adaptation
  reach: 9,              // estimate: ft to the ball handler at the press (the request: "Skarp approaches" - a lunge, not a dash)
  contact: 2.4,          // estimate: ft hand to body at the contact (an arm's swing)
  antic: 0.12,           // adaptation: s - arcs gather at the hand, the torso winds
  approach: 0.16,        // adaptation: s - the lunge in
  swing: 0.08,           // adaptation: s - the arm through the contact (the contact at its end)
  follow: 0.3,           // adaptation: s - the follow-through
  ragTier: 'heavy',      // adaptation: the victim is thrown and lies (a ragdoll, not an ankle break)
  ragDur: 3.4,           // estimate: s - "ragdolls the victim for a long time": ~1.7x an ankle break's 2.0 s
  throwDist: 4,          // estimate: ft the slap moves the victim along the swing
  ballSpeed: 8,          // estimate: ft/s - the ball knocked loose along the swing (it stays a free ball: "exposed")
  ballUp: 6,             // estimate: ft/s up
  whiffCd: 6,            // adaptation: s - a slap that met a protection or nobody costs this much, not 60
};

// ---------------------------------------------------------------- C on ball: THUNDER SWARM (-> Rumble and Flash)
export const SWARM = {
  cooldown: 60,          // community: 60 s
  crouch: 0.1,           // adaptation: s - the low driving stance, electricity at the feet
  burst: 0.16,           // estimate: s of the first explosive leg ("high-speed drive")
  burstLen: 10,          // estimate: ft (~62 ft/s: about 4x a run)
  cut: 0.12,             // estimate: s of the change of direction
  cutLen: 6,             // estimate: ft
  cutAng: 0.8,           // adaptation: rad the cut turns off the drive line (toward the side away from the nearest defender)
  drive: 0.16,           // estimate: s of the last leg toward the rim
  driveLen: 9,           // estimate: ft
  settle: 0.08,          // adaptation: s
  ghosts: 4,             // adaptation: real-avatar afterimages (the request: three to five)
  window: 3,             // estimate: s Rumble and Flash stays in C after the drive
  margin: 2,             // adaptation: ft the route keeps inside the court
};

// ---------------------------------------------------------------- C follow-up: RUMBLE AND FLASH
export const RUMBLE = {
  cooldown: 0,           // community: the guide's 60 s is the C slot's (Thunder Swarm's), started at the drive
  layupR: 9,             // estimate: ft from the rim - inside this the finish is the layup ("near the rim")
  maxD: 32,              // estimate: ft - beyond this no finish (deep threes are allowed: "from range")
  assist: 1,             // community: "a perfection-style shot" - every miss chance forgiven (still blockable)
  gather: 0.12,          // adaptation: s - the quick gather, the energy compressing
  rise: 1.05,            // adaptation: the layup's rise factor (finish.alleyOop)
  toast: 'Too far for Rumble and Flash',    // adaptation
};

// ---------------------------------------------------------------- V on ball: DASH
export const DASH = {
  cooldown: 60,          // community: 60 s
  antic: 0.05,           // adaptation: s - the push-off
  dur: 0.28,             // estimate: s - "very fast dash" (the dev showcase's streak crosses ~a third of the court in a blink)
  dist: 26,              // estimate: ft (~93 ft/s)
  layupR: 10,            // estimate: ft from the rim - reaching this (or starting inside it) turns the dash into the layup
  unblockT: 1.8,         // adaptation: s the layup cannot be blocked (ordinary or ability) - "automatic unblockable layup"
  rise: 1.0,             // adaptation: the layup's rise factor
  margin: 2,             // adaptation: ft
};

// ---------------------------------------------------------------- V off ball: THUNDER CLAP AND FLASH
export const CLAP = {
  cooldown: 60,          // community: 60 s
  toastBall: 'Not usable with the ball',     // adaptation
  toastNone: 'No ball handler to take',      // adaptation
  toastCommitted: 'Too late: the shot is up', // adaptation (scoring already committed: nothing is undone)
  toastFar: 'Too far',   // adaptation
  range: 70,             // estimate: ft - "from across the court" (a 94 ft court: anywhere but corner to corner)
  gather: 0.08,          // adaptation: the request's timeline, 0-80 ms (electricity gathers, the body lowers)
  flash: 0.07,           // adaptation: the request's 80-150 ms (the origin flash, the start of the travel)
  travel: 0.1,           // adaptation: the request's 150-250 ms (the path between origin and destination)
  arrive: 0.06,          // adaptation: s - the possession interaction
  recover: 0.3,          // adaptation: s - residual lightning fades
  stopShort: 2.2,        // estimate: ft short of the target's body (arms' reach for the take)
  steady: 0.6,           // adaptation: the arrival is controlled - his balance is held at most this stumbled from the
                         //   take to the end of the recovery (the engine fumbles a dribble at 0.95)
  arriveR: 4.5,          // estimate: ft - farther than this at the arrival (the path was blocked) and nothing is taken
  staggerTier: 'light',  // adaptation: the target stumbles (he is robbed, not thrown)
  prio: 9,               // adaptation: interruption priority (the highest an ability has; the reservations' prio is 0-3)
  whiffCd: 6,            // adaptation: s
};

// ---------------------------------------------------------------- T: Zone PAPAYAVISION (staff only)
export const PAPAYA = {
  dur: 18,               // unknown: no Zone length documented (the Zones' common 18 s)
  toast: 'Papaya Rules.', // community: the Zone's in-game description
  uses: 3,               // community: "automatic ankle breaks up to three times"
  ankleR: 4.5,           // estimate: ft - a defender this close in front of him (a guard's contest distance)
  ankleCone: 1.1,        // estimate: rad either side of the line to the rim ("in front")
  ankleGap: 0.6,         // adaptation: s between two automatic breaks (one at a time)
  threeIn: 0.5,          // estimate: ft inside the arc still counted as the three-point area (a toe on the line)
  maxD: 34,              // estimate: ft from the rim - the no-look shot's area ends here (a deep three, not half court)
  assist: 1,             // community: "essentially guarantees an accurate shot" (still blockable)
  rangeMul: 1.5,         // estimate: x his three range for that shot, so a deep no-look three is not a range miss
};
