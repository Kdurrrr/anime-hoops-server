// KING OF NYC - every number of the Style in one place (request 13 section 12; docs/anime/kingnyc.md; evidence:
// docs/research/bbz-styles4-kingnyc.md). Units: feet, seconds (sim time), ft/s, radians. Each value carries one tag:
//   official   shown in the game (a toast, a tile)        observed   frames looked at (the research file's timestamps)
//   community  the wiki / guide / a narrator              estimate   a derivation (method given)
//   unknown    no source settles it: a placeholder         adaptation an original top-down choice
// Reference: Basketball: Zero "King Of NYC" (Limited, Jalen Brunson; update 2026-06-20). C Redline (on ball), V Counter
// Step (on ball) / Clash (off ball); awakening KING OF NEW YORK -> C Liberty Drive (then Liberty Floater) on ball /
// Liberty Crown off ball, V as base, B Clutch; Zone Liberty.
// Scale: a run is 15 ft/s, the rim 10 ft up, the arc 23.75 ft, a body about 2 ft across.

export const ID = 'kingnyc';

// ---------------------------------------------------------------- identity (request s.12 "Visual identity")
export const PALETTE = {
  main: '#f58426',       // community: Knicks orange (the wiki's colours)
  orange: '#f58426',     // community
  hot: '#ffc27a',        // adaptation: the orange's hot core
  blue: '#016bb6',       // community: Knicks blue
  sky: '#5fb0ee',        // adaptation: the blue's lit edge
  navy: '#0b1f3a',       // adaptation: dark navy (request palette)
  gold: '#d9b44a',       // adaptation: the small metallic gold accents
  white: '#fbfbf7',      // adaptation
};

// ---------------------------------------------------------------- global cooldown (B:Z locks a Style's other moves)
export const GCD = {
  dur: 3,                // estimate: the toast "Ability on global cooldown! Ready in 1 seconds" seen ~2 s after a move (JFGtqid3CUk ~80 s); 3 s
};

// ---------------------------------------------------------------- C on ball: REDLINE
export const REDLINE = {
  cooldown: 60,          // community: 60 s (wiki)
  toast: 'Must be near the three-point line!',   // adaptation (the wiki: "near the 3-point line"; no toast seen)
  minD: 16,              // estimate: ft from the rim - "near the three-point line" (the arc 23.75 ft) (request 14: widened - an estimate band, not the reference)
  maxD: 33,              // estimate: ft - a step and a half behind the arc (request 14: widened - an estimate band, not the reference)
  cross: 0.16,           // observed: s per crossover (JFGtqid3CUk 46-52 s: two quick hand changes in about a third of a second)
  setLen: 1.2,           // adaptation: ft of the first (setup) crossover, away from the final side
  crossLen: 2.0,         // adaptation: ft of the second crossover, back across
  plant: 0.08,           // adaptation: s - the plant foot
  dash: 0.22,            // adaptation: s of the lateral dash
  dashLen: 6.5,          // estimate: ft - about three body widths (frames 46-52 s)
  back: 0.25,            // adaptation: share of the dash that drifts away from the rim (keeps the shot at the arc)
  stunR: 7,              // estimate: ft - "briefly stuns opponents" near him (frames: the defender beside him)
  stunCone: 1.6,         // adaptation: rad either side of his rim line (in front and beside, not behind)
  stun: 0.9,             // community: "briefly stuns"
  assist: 0.3,           // adaptation: the share of every miss chance forgiven for this one shot (the wiki calls it
                         //   underwhelming: a small help, not a sure make)
  sureDur: 1.6,          // adaptation: s the assist status lives
};

// ---------------------------------------------------------------- V on ball: COUNTER STEP
export const COUNTER = {
  cooldown: 60,          // community: 60 s (wiki)
  toast: 'No opponent in front!',   // adaptation
  range: 8,              // estimate: ft - "the opponent in front of you" (frames 76-82 s: about two strides)
  cone: 0.9,             // adaptation: rad either side of his facing
  turn: 0.12,            // adaptation: s - the hips turn, the lead foot plants
  wrap: 0.3,             // adaptation: s - around his side
  out: 0.2,              // adaptation: s - away past him
  wrapR: 3.4,            // adaptation: ft beside the defender's centre the wrap passes
  outLen: 4.5,           // adaptation: ft past the defender
  stun: 1.2,             // community: "stunning only them" (length unknown; 1.2 s)
  speed: 1.25,           // unknown: "a short speed boost" -> run x1.25
  speedDur: 2.5,         // unknown: s
  open: 8,               // adaptation (request 14 §16): ft - with nobody in front the step still goes this far along the
                         //   aim (the stick, else the rim line); the first defender met on the way is the one stunned
};

// ---------------------------------------------------------------- V off ball: CLASH (a movement QTE)
export const CLASH = {
  cooldown: 60,          // community: 60 s (wiki)
  toastNone: 'Ball must be on enemy player!',   // adaptation (the shared wording of B:Z's holder-target toasts)
  toastFar: 'Too far away!',                     // adaptation
  range: 18,             // estimate: ft - the dash at the holder covers about this (frames 78-82 s)
  speed: 34,             // adaptation: ft/s of the approach (a burst, a little over two runs)
  reach: 3.4,            // estimate: ft between centres at which the steal lands (arms' length)
  keys: ['W', 'A', 'S', 'D'],   // observed: one WASD key circled over the player (~81.5 s: "S")
  beat: 0.45,            // adaptation: s after the press the key must be hit (the approach's arrival)
  early: 0.3,            // adaptation: s before the beat the window opens (the ring starts closing 0.8 s ahead)
  late: 0.35,            // adaptation: s after the beat it stays open
  perfect: 0.08,         // adaptation
  aiHit: 0.6,            // unknown: an AI's chance to hit it (seeded; the shared challenge's 'skill' policy)
  clash: 1.05,           // adaptation: s of the clash phase (the challenge ends inside it)
  take: 0.12,            // adaptation: s - the hand goes in
  dashFwd: 9,            // estimate: ft - on a success "steal and dash forward" (frames 82-84 s)
  dashDur: 0.3,          // adaptation
  // a fail: the user trips - the shared ankle-break (CAUSE.FAILED_STEAL_ANKLE: the shared length and fall)
};

// ---------------------------------------------------------------- the Awakening: KING OF NEW YORK
export const AWAKEN = {
  name: 'KING OF NEW YORK',   // official (awakening title "King of New York.")
  cine: 'kingnyc.kingOfNewYork',   // adaptation: the live cinematic's id
  hold: 3.0,             // adaptation: s of the live cinematic
  dur: 45,               // unknown: the awakened time is not documented (the Styles' common 45 s)
  requiresBall: true,    // community: "Must have possession of the ball"
  line: 'The cosmos has its aliens, but New York has its King.',   // community (the in-game description)
};

// ---------------------------------------------------------------- awakened C on ball: LIBERTY DRIVE -> LIBERTY FLOATER
export const DRIVE = {
  uses: 1,               // community: "One use"
  toast: 'Must be near the three-point line!',   // adaptation
  minD: 15,              // estimate: ft (the wiki: "near the 3-point line") (request 14: widened - an estimate band, not the reference)
  maxD: 34,              // estimate: ft (request 14: widened - an estimate band, not the reference)
  len: 9,                // estimate: ft forward (frames 146 s: about four body widths)
  dur: 0.3,              // adaptation: s
  window: 3,             // adaptation: s the floater stays offered
};
export const FLOATER = {
  toastSide: 'Wrong side of court!',   // observed (JFGtqid3CUk ~196 s)
  gather: 0.12,          // adaptation: s
  hop: 3.4,              // adaptation: ft of the hop (a big floater: higher than the zone's)
  hang: 0.12,            // adaptation
  drift: 7,              // adaptation: ft/s he may drift in the air, any direction (the stick)
  arc: 1.35,             // adaptation: x the shared flight time (a high, soft arc)
  assist: 0.65,          // unknown: "a big floater that works anywhere": most misses forgiven
  knockR: 5,             // estimate: ft - "knocks opponents over" (frames 178-182 s: the defender beside him falls)
  knockTier: 'light',    // adaptation: parity dunk.knock light (a short fall)
  knockPush: 2.5,        // adaptation: ft
  air: 1.6,              // adaptation: s cap on the air phase
};

// ---------------------------------------------------------------- awakened C off ball: LIBERTY CROWN
export const CROWN = {
  uses: 1,               // community: "One use"
  dur: 30,               // official: "BOOSTS END IN 30 SECONDS." (JFGtqid3CUk ~252 s)
  warn: 5,               // official: the countdown "N SECONDS LEFT." 4..0 then "BOOST ENDED" (~276 s)
  run: 1.22,             // unknown: "big speed" -> run x1.22
  ballRun: 1.22,         // unknown
  dribble: 1.35,         // unknown: "dribbling-speed buffs" -> parity dribble.speedMul x1.35
  toastOn: 'INCREASED DRIBBLING SPEED. BOOSTS END IN 30 SECONDS.',   // official (~252 s)
  toastOff: 'BOOST ENDED',   // official (~276 s)
};

// ---------------------------------------------------------------- awakened B: CLUTCH
export const CLUTCH = {
  uses: 1,               // community: "One use"
  toastSpot: 'Must be near the three-point line!',   // adaptation
  toastNone: 'No opponent in front!',                // adaptation
  minD: 16,              // estimate: ft (the wiki: "near the 3-point line") (request 14: widened - an estimate band, not the reference)
  maxD: 33,              // estimate: ft (request 14: widened - an estimate band, not the reference)
  range: 11,             // estimate: ft - the defender in front (the standoff)
  cone: 0.9,             // adaptation: rad
  hesi: 0.35,            // adaptation: s - the hesitation
  bounce: 0.17,          // adaptation: s per pressure dribble
  bounces: 3,            // observed: three dribbles before the cross (JFGtqid3CUk 218-225 s)
  bounceLen: 0.7,        // adaptation: ft each side
  cross: 0.18,           // adaptation: s - the sharp crossover
  crossLen: 2.4,         // adaptation: ft
  slow: 0.35,            // adaptation: the defender's time scale through the dribbles and the cross (play.time)
  step: 0.26,            // adaptation: s - the step back
  stepLen: 4,            // adaptation: ft - always ends behind the arc (min stepOut beyond it)
  stepOut: 0.9,          // adaptation: ft behind the arc the step back ends at least
  pts: 3,                // observed: +3 (21 -> 24, ~226 s)
};

// ---------------------------------------------------------------- T: Zone LIBERTY
export const LIBERTY = {
  dur: 18,               // unknown: no Zone length documented (the Zones' common 18 s)
  dribble: 1.25,         // unknown: "faster dribbling" -> parity dribble.speedMul x1.25
  layup: 0.75,           // unknown: "quicker layups" -> parity layup.gather and layup.rise x0.75
  inside: 1.12,          // unknown: "with a speed boost" (inside the two-point area) -> run x1.12
  hop: 2.6,              // adaptation: ft of the floater's hop (the converted ordinary shot)
  hang: 0.08,            // adaptation
  drift: 8,              // adaptation: ft/s - "free-moving": any direction mid-shot
  arc: 1.3,              // adaptation: x the shared flight time (the floater's high arc)
  assist: 0.3,           // unknown: "count as layups": a share of the miss chance forgiven
  gather: 0.1,           // adaptation: s from the converted shot to the hop
  air: 1.4,              // adaptation: s cap on the air time
};
