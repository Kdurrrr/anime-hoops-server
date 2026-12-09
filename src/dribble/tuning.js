// Every threshold the dribble system uses, in one place (feet, seconds, radians).
const D = Math.PI / 180;

export const TUNE = {
  // keyboard intent
  settle: 0.05,            // a new WASD direction must persist this long to count (filters W->W+D->D jitter)
  chord: 0.07,             // arrows pressed within this window form one diagonal
  rollSeq: 0.18,           // back tap then off-side tap within this = spin
  // Layer A (automatic)
  veer: 50 * D,            // direction changes up to here are steering, never a move
  cutMax: 135 * D,
  reversal: 150 * D,
  walkCut: 85 * D,         // walking: only a real (~90deg) cut switches hands
  cutLife: 0.6,            // a cut is acted on at the next hand contact if it happened within this
  decelSpeed: 11,          // hesitation-from-braking needs at least run speed
  goWindow: 0.7,           // re-accelerate within this after a hesitation to explode out
  // Layer B (arrows)
  bufferLife: 0.9,         // hard cap on how long an arrow press can wait
  bufferSeen: 2,           // ... or this many hand contacts
  lateRedirect: 0.06,      // pressed this soon after a push: re-plan the push itself
  hesiHoldMax: 0.9,
  retreatHoldMax: 3,       // dribbles
  // speed tiers (ft/s)
  jog: 5.6, run: 11, sprint: 15.3,
  // ball
  handSpeed: 34,           // fastest a hand can carry the ball (ft/s)
  handSpeedLive: 42,       // ...when actively handling (quick rides between moves)
  // live handling: once you start working the ball, the dribble gets low and quick (pound dribble)
  liveDecay: 1.2,          // seconds for 'live' to fade back to the relaxed stride-synced dribble
  livePeriod: [0.3, 0.24], // pound dribble period, poor -> great handle
  liveLow: 0.35,           // how much lower the hand works when live
  intercept: 1.3,          // with a move waiting, the hand reaches this far below normal to grab the rising ball
  footWait: 0.08,          // a move waits for its preferred plant foot only if it lands within this
  // eager automatic layer: a real direction change puts the ball in the new lead hand
  eager: 60 * D,
  wantLife: 0.8,
  shuffleLat: 0.6,         // facing up / barely moving: this much sideways = moving to that side
  graze: -0.06,            // an automatic move may brush a leg this much (ft) rather than give up
  legR: 0.14,              // leg capsule radius for ball/leg contact
  legE: 0.25,              // restitution of a ball off a shin (a shin deadens a ball more than it bounces it)
};
