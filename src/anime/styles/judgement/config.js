// JUDGEMENT - every number of the Style in one place (request 12 §18; docs/anime/judgement.md). Units: feet, seconds
// (sim time), ft/s, radians. Each value carries one evidence tag (STYLES3-PLAN "Ground rules"):
//   official    the game showed it as text (a toast, a tile, a tooltip)     observed   frames looked at
//   community   a wiki / guide / narrator / caption                         estimate   a derivation (method given)
//   unknown     no source settles it: a provisional placeholder             adaptation an original top-down choice
// Research: docs/research/bbz-styles4-judgement.md ("rbx" = rblxguide's page, a mirror of the Fandom wiki). No video
// was watched for Judgement: nothing is tagged observed. The request's palette, VFX and beat sheet are art direction
// (adaptation). The real player animates every move; the gavel is a plain pixel prop: no likeness of anyone is drawn.
export const ID = 'judgement';

// the frozen ids (docs/anime/STYLES4-P2.md "Frozen ids"; judgementDrive is the C follow-up rbx lists)
export const IDS = {
  judgementDribble: 'judgement.judgementDribble', judgementDrive: 'judgement.judgementDrive', judgementSwap: 'judgement.judgementSwap',
  gavelStrike: 'judgement.gavelStrike', gavelSlam: 'judgement.gavelSlam',
  thunderCall: 'judgement.thunderCall', guilty: 'judgement.guilty',
  zone: 'judgement.justice', awaken: 'judgement.awaken', cine: 'judgement.deadlySentencing',
};

// ---------------------------------------------------------------- identity (request §18 palette)
export const PALETTE = {
  main: '#C8962E',        // adaptation: request §18 warm gold
  gold: '#F2C14E',        // adaptation: bright gold
  amber: '#FFB347',       // adaptation: amber highlights
  white: '#FFF6E0',       // adaptation: warm white
  brown: '#4A2E1A',       // adaptation: dark brown
  violet: '#3B2457',      // adaptation: deep violet
  ink: '#120D0A',         // adaptation: black
  awaken: '#C8962E', zone: '#C8962E',
};

// ---------------------------------------------------------------- refusal / state toasts
export const TOAST = {
  noBall: 'Not usable without ball!',                 // adaptation: the shared wording of the on-ball moves
  noTarget: 'No opponent close enough!',              // adaptation
  noHolder: 'Opponent must have the ball!',           // adaptation (rbx: "the opponent must hold the ball")
  inVote: 'A trial is already running!',              // adaptation
};

// ---------------------------------------------------------------- C on ball: JUDGEMENT DRIBBLE
// a short dribble in place; one nearby opponent is knocked down and stunned; unlocks Judgement Drive (rbx)
export const JDRIB = {
  cooldown: 60,           // community (rbx "60 s")
  r: 9,                   // estimate: ft - "one nearby opponent" (rbx): about two steps
  bounce: 0.34,           // adaptation: s - the compact dribble across the body
  strike: 0.1,            // adaptation: s - the decisive beat
  down: 1.6,              // unknown: s on the floor ("knocks down and stuns", rbx)
  window: 3,              // adaptation: s the follow-up stays in the slot
};

// ---------------------------------------------------------------- C follow-up: JUDGEMENT DRIVE
// fast side-to-side dribbling, then a launch forward (rbx); a controlled sequence (request §18)
export const JDRIVE = {
  side: 0.13,             // adaptation: s per lateral dribble
  sideDist: 3.5,          // adaptation: ft per lateral dribble (the reversal goes twice as far)
  gather: 0.08,           // adaptation: s the short ball gather
  launch: 0.3,            // adaptation: s the forward launch
  dist: 20,               // estimate: ft - "a launch forward" read as a long drive (rbx "a long-distance dribble")
  edge: 2,                // adaptation: ft kept inside the court
};

// ---------------------------------------------------------------- C off ball: JUDGEMENT SWAP
// stuns the highlighted opponent for 2 s and he drops the ball; fails if he is dribbling (rbx)
export const SWAP = {
  cooldown: 60,           // community (rbx "60 s")
  range: 30,              // unknown: ft - how far the highlight reaches
  cast: 0.28,             // adaptation: s - the targeting brackets close
  stun: 2,                // community (rbx "2 seconds")
  looseSpeed: 8,          // adaptation: ft/s the dropped ball rolls
};

// ---------------------------------------------------------------- V on ball: GAVEL STRIKE (shot / dunk variant)
// a short sideways teleport, then the gavel strikes the ball at the hoop; blockable, can brick (rbx). Near the rim:
// the ball thrown ahead, a teleport to the hoop and a gavel dunk; blockable (rbx "2-point area")
export const STRIKE = {
  cooldown: 70,           // community (rbx "70 s")
  side: 5.5,              // estimate: ft - "slightly sideways" (rbx)
  gather: 0.16,           // adaptation: s
  blink: 0.1,             // adaptation: s the displacement
  swing: 0.2,             // adaptation: s the gavel swing before the release
  dunkR: 15,              // adaptation: ft from the rim inside which it is the dunk variant ("2-point area", rbx)
  toss: 0.22,             // adaptation: s the ball thrown ahead
  stopShort: 3,           // adaptation: ft from the rim where the teleport ends
  hang: 0.25,             // adaptation: s at the rim
  knockR: 7,              // adaptation: ft round the rim the dunk's impact reaches
  knock: 1.2,             // adaptation: s the impact's knockdown ("strong controlled knockback")
};

// ---------------------------------------------------------------- V off ball: GAVEL SLAM
// jump, slam the gavel: nearby opponents ragdolled about 2 s and they drop the ball; ignores steal immunity (rbx)
export const SLAM = {
  cooldown: 70,           // community (rbx "70 s")
  raise: 0.3,             // adaptation: s the gavel goes up, the knees compress
  jump: 0.34,             // adaptation: s in the air before the contact
  hop: 2.4,               // adaptation: ft the jump rises
  r: 10,                  // unknown: ft - "nearby" (rbx)
  down: 2,                // community (rbx "2 seconds")
  looseSpeed: 10,         // adaptation: ft/s the ball flies out
  after: 0.25,            // adaptation: s recovery
};

// ---------------------------------------------------------------- G: DEADLY SENTENCING (the Awakening)
export const AWAKEN = {
  name: 'DEADLY SENTENCING', // community (rbx)
  dur: 60,                // unknown: the framework's Awakening length (as the other Styles)
  hold: 2.9,              // adaptation: s - the request's 0-2900 ms beat sheet = the live cinematic's length
};

// ---------------------------------------------------------------- C (awakened): THUNDER CALL (once)
// charge the gavel and fly up as thunder ragdolls all opponents for 5 s (rbx)
export const THUNDER = {
  uses: 1,                // community (rbx "One use")
  charge: 0.9,            // adaptation: s the gavel charges, lightning converges
  rise: 0.45,             // adaptation: s he elevates
  lift: 4,                // adaptation: ft he rises
  down: 5,                // community (rbx "5 seconds")
  looseSpeed: 9,          // adaptation: ft/s a holder's ball flies out
  after: 0.5,             // adaptation: s recovery
};

// ---------------------------------------------------------------- B (awakened): GUILTY (the vote)
// a courtroom vote decides who gets the ball; the opponent must hold the ball (rbx). The voting rules are not in the
// sources: every one below is an adaptation, kept here so it can be changed in one place.
export const GUILTY = {
  cooldown: 60,           // community (rbx "60 s")
  range: 60,              // unknown: ft - the holder he can charge (a courtroom: most of the court)
  call: 0.6,              // adaptation: s the court darkens, the gavel is raised
  vote: 4,                // adaptation: s the jury has to vote (then the votes cast count)
  verdict: 0.7,           // adaptation: s the result, the gavel strike
  jury: 'others',         // adaptation: everyone in the game but the two parties votes; with nobody else, the two parties
  loyal: 0.7,             // adaptation: an AI juror votes his own team's way this often (seeded), else the other
  tie: 'coin',            // adaptation: a tie (or no vote) is a seeded coin flip, never a free win for Judgement
  stun: 1.2,              // adaptation: s the convicted holder is stunned as the ball changes hands
  dark: 0.35,             // adaptation: the court's darkening for everyone during the trial
};

// ---------------------------------------------------------------- T: Zone JUSTICE
export const ZONE = {
  dur: 20,                // unknown: the framework's Zone length (as the other Styles)
  r: 22,                  // unknown: ft - "opponents in range" (rbx)
  cdScale: 0.8,           // community (rbx "25% longer cooldowns"): cooldowns tick at 1 / 1.25; entries never stack
  refresh: 0.25,          // adaptation: s between range checks (an entry lasts twice this: leaving range ends it)
  punish: 0.33,           // community (rbx "33% chance")
  punishDown: 1.5,        // unknown: s the ankle-breaker is struck down
  looseSpeed: 8,          // adaptation: ft/s his ball rolls out
};

// ---------------------------------------------------------------- statuses / mods
export const STATUS = {
  gavel: 'judgement.gavel', swap: 'judgement.judgementSwap.stun', guilty: 'judgement.guilty.stun', justice: 'judgement.justice.cd',
};
