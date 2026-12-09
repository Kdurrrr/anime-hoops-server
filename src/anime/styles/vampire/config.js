// VAMPIRE - every number of the Style in one place (request 12 §14; docs/anime/vampire.md). Units: feet, seconds (sim
// time), ft/s, radians. Each value carries one evidence tag (STYLES3-PLAN "Ground rules"):
//   official    the game showed it as text (a toast, a tile, a counter)       observed   frames looked at
//   community   a wiki / guide / narrator / caption                           estimate   a derivation (method given)
//   unknown     no source settles it: a provisional placeholder               adaptation an original top-down choice
// Research: docs/research/bbz-styles4-vampire.md (rblxguide's page, a mirror of the Fandom wiki: "rbx" below; no video
// was watched this stage). The request's palette, VFX and the Awakening's beat sheet are art direction (adaptation).
export const ID = 'vampire';

// the frozen ids (docs/anime/STYLES4-P2.md "Frozen ids"; Go Back is the follow-up's own id)
export const IDS = {
  timeSkipDribble: 'vampire.timeSkipDribble', goBack: 'vampire.goBack', timeSkipDash: 'vampire.timeSkipDash', freeze: 'vampire.freeze',
  timeStop: 'vampire.timeStop', steamRoller: 'vampire.steamRoller', zone: 'vampire.vampiric', awaken: 'vampire.awaken', cine: 'vampire.itWasMe',
};

// ---------------------------------------------------------------- identity (request §14 palette)
export const PALETTE = {
  main: '#C9A23A',        // adaptation: request §14 rich gold
  gold: '#E2B23C',        // adaptation: rich gold
  green: '#1F5A3A',       // adaptation: deep green
  burgundy: '#5E1A2A',    // adaptation: dark burgundy
  white: '#F6F2E4',       // adaptation: white (warm)
  charcoal: '#1C1B1F',    // adaptation: charcoal
  pale: '#D8F0D8',        // adaptation: the pale white-green of the freeze contact
  awaken: '#E2B23C', zone: '#5E1A2A',
};

// ---------------------------------------------------------------- refusal / state toasts
export const TOAST = {
  noBall: 'Not usable without ball!',                     // adaptation: the game's toast wording on other Styles (no Vampire toast read)
  front: 'Someone must be in front of you',               // adaptation: the game's wording on other Styles
  awakenBall: 'Must not have ball for this style to awaken!', // community (rbx: "must NOT have the ball"; wording as Scary Monster's official toast)
  gone: 'Too far to go back!',                            // adaptation
  stop: 'TIME STOP',                                      // adaptation: the title of the stopped time
};

// ---------------------------------------------------------------- C (on ball): TIME SKIP DRIBBLE
export const TSD = {
  cooldown: 60,           // community (rbx 60 s)
  range: 14,              // estimate: ft - "the opponent in front of you" (rbx): a defender a few strides off
  cone: 0.75,             // adaptation: rad - "in front"
  behind: 3.4,            // estimate: ft behind the defender's back (one body depth past him)
  compress: 0.08,         // adaptation: s - the golden-white compression at the origin
  skip: 0.05,             // adaptation: s - the skipped frames (he is simply elsewhere)
  recover: 0.18,          // adaptation: s
  guard: 0.35,            // adaptation: s of dribble frames over the skip (a real dribble: a steal into it ankles)
  window: 6,              // unknown: s Go Back stays on C after the skip
  open: 8,                // adaptation (request 14 §16): ft - with nobody in front the skip still happens, this far
                          //   along the aim (a defender on that line is skipped past; nobody: the whiff rule)
  lane: 2.2,              // adaptation: ft - how close to the open skip's line a defender counts as skipped past
};

// ---------------------------------------------------------------- C follow-up: GO BACK
export const BACK = {
  cooldown: 60,           // community (rbx 60 s)
  fold: 0.12,             // adaptation: s - the avatar collapses into a short echo
  recover: 0.15,          // adaptation: s
  maxD: 60,               // adaptation: ft - the stored origin must still be on this court within this distance
};

// ---------------------------------------------------------------- C (off ball): TIME SKIP DASH
export const DASH = {
  cooldown: 60,           // community (rbx 60 s)
  dist: 9,                // estimate: ft - "small forward teleport" (rbx), "short and unreliable" (rbx weaknesses)
  radius: 7,              // estimate: ft around where he lands - "anyone in range" (rbx)
  freeze: 1.8,            // unknown: s - the freeze ("leaving them open to steals", rbx); no counter was readable
  charge: 0.12,           // adaptation: s
  skip: 0.05,             // adaptation: s
  recover: 0.2,           // adaptation: s
};

// ---------------------------------------------------------------- V (on ball): FREEZE
export const FREEZE = {
  cooldown: 60,           // community (rbx 60 s)
  window: 2,              // community (rbx "2 seconds to catch someone")
  reach: 6,               // estimate: ft - an opponent who "stands on you" (rbx): steal.range 4.5 + the 1.5 lunge
  dur: 2.5,               // unknown: s - "a short stun" (rbx)
  gcd: 6,                 // community (rbx "6 second global cooldown"): read as his OTHER abilities locked for 6 s after
                          //   a catch (the game's "global cooldown" wording on other Styles); interpretation, see the doc
  grab: 0.15,             // adaptation: s - the reach to the defender
  release: 0.2,           // adaptation: s
};

// ---------------------------------------------------------------- G: IT WAS ME, BALLER! (the Awakening)
export const AWAKEN = {
  name: 'IT WAS ME, BALLER!', // community (rbx)
  dur: 60,                // unknown: the framework's Awakening length (as the other Styles)
  hold: 2.9,              // adaptation: s - the request's 0-2900 ms beat sheet = the live cinematic's length
};

// ---------------------------------------------------------------- C (awakened, off ball): STEAM ROLLER
export const ROLLER = {
  cooldown: 30,           // community (rbx 30 s)
  range: 30,              // estimate: ft - "the opponent you face" (rbx)
  cone: 0.55,             // adaptation: rad
  lock: 0.3,              // adaptation: s - the impact spot is fixed this long before the impact (the shadow stops
                          //   following: a step out of it dodges)
  fall: 0.7,              // adaptation: s - the roller's fall (the growing shadow)
  hitR: 3.2,              // estimate: ft - the roller's footprint (a road roller drum ~ 6 ft wide, top-down)
  stun: 2,                // unknown: s - "stunning them" (rbx); no counter was readable
  settle: 0.5,            // adaptation: s - the prop sits on the floor
  lift: 0.3,              // adaptation: s - it lifts away (no obstacle left)
};

// ---------------------------------------------------------------- V (awakened): TIME STOP
export const STOP = {
  cooldown: 50,           // community (rbx 50 s)
  dribble: 0.45,          // adaptation: s - "dribble briefly, then stun all opponents" (rbx)
  dur: 5,                 // community (rbx 5 s)
  ankleR: 6,              // estimate: ft - "dribbling near one ankle-breaks them afterward" (rbx): a dribble within
                          //   a stride and a half of a frozen opponent
  restore: 0.3,           // adaptation: s - the gold-white pulse, then the deferred ankle breaks
};

// ---------------------------------------------------------------- T: Zone VAMPIRIC
export const ZONE = {
  dur: 20,                // unknown: the framework's Zone length (as the other Styles)
  ankleMul: 0.5,          // unknown: x - "faster recovery from ankle breaks" (rbx, no number): half the time down
  stealStep: 0.06,        // unknown: x run speed per steal - "walk speed stacks from successful steals" (rbx, no number)
  stacks: 3,              // adaptation: the cap (the request: "do not allow infinite movement acceleration")
  cdMul: 0.8,             // unknown: x - "shorter cooldowns on the time abilities" (rbx, no number): his time moves only
};

// ---------------------------------------------------------------- statuses
export const STATUS = { dashFreeze: 'vampire.timeSkipDash.freeze', freeze: 'vampire.freeze.hold', roller: 'vampire.steamRoller.stun', stop: 'vampire.timeStop', zoneRun: 'vampire.vampiric.run' };
