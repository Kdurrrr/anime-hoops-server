// THIEF - every number of the Style in one place (directive 10 §9; docs/anime/thief.md). Units: feet, seconds (sim
// time), ft/s, radians, Zone meter fractions (0..1). Each value carries one evidence tag (STYLES3-PLAN "Ground rules"):
//   official    the game showed it as text (a toast, a tile, a counter, a banner)   observed   frames looked at (A02)
//   community   a wiki / guide / narrator / caption                                 estimate   a derivation (method given)
//   unknown     no source settles it: a provisional placeholder                     adaptation an original top-down choice
// Reference version: the release of 2026-06-06 (update log "Thief Update"; showcases 7101GC5-GoU and EXbYX90txjg, the
// one public match with real cooldowns is EXbYX90txjg 3:28-14:29). Research: docs/research/bbz-styles-vol3.md §6 and
// bbz-styles-vol3-parity-seed.md "THIEF". The directive's palettes and VFX numbers are art direction (adaptation).
import { PROT, PROT_KIND } from '../../play/contracts.js';

export const ID = 'thief';

// the frozen ids (STYLES3-PLAN "Frozen ids")
export const IDS = {
  pillage: 'thief.pillage', stolenDribble: 'thief.stolenDribble', stolenDrive: 'thief.stolenDrive', roughPlay: 'thief.roughPlay',
  totalTheft: 'thief.totalTheft', itsMine: 'thief.itsMine', devour: 'thief.devour',
  awaken: 'thief.awaken', cine: 'thief.usurpation', sharedV: 'thief.v',
};

// ---------------------------------------------------------------- identity (directive §9.2; fx/profiles3.js THIEF_PAL)
export const PALETTE = {
  main: '#7530A8',        // adaptation: directive §9.2 corrupted violet
  black: '#100E16',       // adaptation: directive §9.2 near-black
  burgundy: '#4E1029',    // adaptation: directive §9.2 deep burgundy
  crimson: '#8B1748',     // adaptation: directive §9.2 dark crimson
  violet: '#7530A8',      // adaptation: directive §9.2 corrupted violet
  pale: '#F2DFEA',        // adaptation: directive §9.2 pale white impact
  edge: '#B98AD8',        // adaptation: A08's pale violet edge accent (fx/corrupt.js CORRUPT_PAL.edge)
  awaken: '#7530A8', zone: '#8B1748',
};

// ---------------------------------------------------------------- refusal toasts
export const TOAST = {
  noMove: 'Opponent must have used an ability!',          // official (7101 1:04, 5:28)
  limited: "Can't pillage limited styles!",              // official (7101 2:16-2:20)
  awakened: "Can't pillage awakened moves!",             // adaptation (observed: refused, no toast read - caption 7101 3:16-3:48)
  excluded: "Can't pillage this style!",                 // adaptation (the exclusion lists are community; no toast seen)
  stolen: 'That move is already stolen!',                // adaptation (directive §9.6 recursion prevention)
  notStealable: "That move can't be pillaged!",          // adaptation
  noTarget: 'No opponent to pillage!',                   // adaptation
  unusedFirst: 'Use the stolen move first!',             // adaptation of the narrator's "you must use one ability before you
                                                          //   can steal the next one" (EXb 3:03-3:07)
  itsMineNoMove: 'Enemy player must have just used an ability!',   // official (EXb 2:02; 7101 5:56)
  itsMineBall: 'Not usable with ball!',                  // official (7101 2:00)
  itsMineNoBall: 'The enemy must have the ball!',        // adaptation (the wiki: "intercepts and grabs the ball")
  devoured: (pct) => `DEVOURED: ${pct}% ZONE INCREASE!`, // official text (EXb 1:26), the number from the configured rule
};

// ---------------------------------------------------------------- passive: MOVE VIEWER
export const VIEWER = {
  memory: 'last',         // community (wiki): the last move only, no list
  everyone: true,         // observed: a label above EVERY opponent at once (EXb 0:40, 1:13; 7101 1:04-1:12)
  showX: true,            // community + observed: "X" above an opponent who used nothing
};

// ---------------------------------------------------------------- C: PILLAGE
export const PILLAGE = {
  range: 40,              // unknown: the seed's "any visible opponent" (40 ft); Thief must see him (core/visibility.js)
  aimWeight: 12,          // adaptation: the opponent closest to the aim line wins (angle x 12 vs distance x 0.04)
  focus: 0.12,            // adaptation: s - the thin violet circle on the target, his move symbol shows
  rip: 0.18,              // adaptation: s - the move is torn away (the theft happens at the start of this phase)
  absorb: 0.2,            // adaptation: s - the energy converges into Thief
  // Pillage's own cooldown starts when the stolen move is USED (observed: C reverts to Pillage, then ~60 s, twice live:
  // EXb 57.9 s at 11:04 -> ready ~12:02; 59.1 s at 13:16 -> 7.1 s at 14:08). The wiki says it "depends on the
  // opponent's style": cooldownRule 'stolen' uses the stolen move's own base cooldown instead (estimate)
  cooldownRule: 'fixed',  // observed ('fixed') | 'stolen' (community/estimate)
  cooldown: 60,           // observed (twice, live)
  hold: 20,               // unknown: how long an unused stolen move stays in C (the seed's 20 s; held >= 4 s, EXb 0:46-0:50)
  unusedCooldown: 15,     // adaptation: Pillage's cooldown when the stolen move ran out unused (no source)
  suppressExtra: 15,      // unknown: the victim loses the move "for a short duration on top of their cooldowns"
                          //   (community, EXb 2:23-2:35) -> his remaining cooldown + this (the seed's suggestion); the shared
                          //   machinery caps one continuous suppression at 45 s (core/ability.js SUPPRESS.maxChain)
  suppressScope: 'ability',   // unknown -> adaptation: only the stolen move (wiki "disable it for them"); a chain stage
                          //   suppresses its whole chain ('chain'). Contextual siblings stay (directive §9.5: Ace keeps Drive)
  awakenedExpandsLimited: false,   // community (wiki): "unless awakened or if you have the Devour zone". Lead decision
                          //   (STYLES3-PLAN): Limited only with Devour / Total Theft. true restores the wiki reading
  acquireWindow: 0.25,    // adaptation (directive 09 §16.3): a press a moment early waits this long for a target
};

// the exclusion tables, one per acquisition mode, kept separate (directive §9.5: "Do not collapse them"). Styles not
// built in this game are kept by id so a future one is excluded the day it registers. Copycat and Thief are excluded
// in all three (lead decision, directive §9.6); Pillage / Total Theft can never be stolen (steals: true, recursion).
export const EXCLUDE = {
  // ordinary Pillage refuses every Limited Style anyway (official toast); excluded on top: Copycat, Thief (community)
  ordinary: ['copycat', 'thief'],
  // community (Devour wiki): "follows the same restrictions as Copycat's Copy ability"
  devour: ['perfection', 'basketballgod', 'unclesam', 'cyber', 'psychic', 'rubberman', 'luka', 'dealer', 'valentine', 'copycat', 'thief'],
  // community (Thief wiki, basketballzerowiki): the same list WITHOUT Copycat. Lead decision: Copycat stays excluded
  // (TOTAL_THEFT.allowCopycat false); true follows the wiki
  totalTheft: ['perfection', 'basketballgod', 'unclesam', 'cyber', 'psychic', 'rubberman', 'luka', 'dealer', 'valentine', 'thief'],
  abilities: [],          // single moves never stealable (none known)
};
export const POLICY = { ordinary: 'thief.ordinary', devour: 'thief.devour', totalTheft: 'thief.totalTheft' };

// ---------------------------------------------------------------- V off ball: ROUGH PLAY (shared 65 s timer with Stolen Dribble)
export const ROUGH = {
  cooldown: 65,           // observed (live: 63.2 s at EXb 7:28, 63.6 s at 9:36, 64.2 s at 13:20) + community
  lower: 0.15,            // adaptation: s - the shoulder drops, the aura gathers at the leading shoulder
  charge: 0.45,           // adaptation: s of the charge
  speed: 30,              // adaptation: ft/s (a sprint is ~15-20) -> ~13.5 ft, near the seed's 15 ft (3 player lengths)
  recover: 0.3,           // adaptation: s
  contactR: 2.6,          // adaptation: ft centre to centre (two bodies touching, shoulder first)
  contactCone: 1.2,       // adaptation: rad around the charge direction (the shoulder leads)
  ballR: 2.4,             // adaptation: ft - a loose ball this close is nudged ("slightly knocks the ball around if loose", wiki)
  ballMaxZ: 3.5,          // adaptation: ft - a ball above this is out of the shoulder's reach
  nudge: 8,               // adaptation: ft/s added to a loose ball along the charge
  knock: 13,              // adaptation: ft/s the ball leaves the carrier's hands along the charge
  knockUp: 3,             // adaptation: ft/s up
  stun: 1.0,              // unknown: the seed's 1.0 s ("stuns the opponent", wiki)
  // countered by a protected dribble (dribble frames): research conflicts - narrator (EXb 1:16-1:22) "they don't actually
  // lose the ball, but you also don't get ankle broken" vs caption (7101 4:20) "he will get stunned". Default 'keep':
  // the ball stays, nobody falls, the charge breaks. 'stunDribbler' also stuns the dribbler (he keeps the ball)
  dribbleCounter: 'keep', // community (conflict; seed default)
  counterStun: 0.6,       // adaptation: the 'stunDribbler' variant's stun
  // "sometimes it makes him do an auto pass" (caption 7101 4:52): not built (0); the ball goes loose instead
  forcedPassChance: 0,    // community (not built)
  hitCarrierOnly: true,   // adaptation: the shoulder only resolves on the ball carrier (or a loose ball); other bodies
                          //   just collide (no stun without the ball - the wiki describes a ball move)
};

// ---------------------------------------------------------------- V on ball: STOLEN DRIBBLE -> STOLEN DRIVE
export const DRIBBLE = {
  cooldown: 65,           // observed (live 63.9 s at EXb 4:52) + community; ONE timer with Rough Play (observed 8 s later)
  gather: 0.08,           // adaptation: s
  btw1: 0.28,             // adaptation: s - the first rough between-the-legs dribble
  dist1: 6,               // adaptation: ft forward
  btw2: 0.26,             // adaptation: s - the second, harder
  dist2: 7.5,             // adaptation: ft
  settle: 0.12,           // adaptation: s
  zig: 0.22,              // adaptation: rad - the two dribbles lean left then right of the line (rough, not elegant)
  // community: "2 'between the legs' dribbles whilst moving forward" (wiki); the narrator (EXb 0:19-0:27) describes a press
  // per dribble. Adaptation: one press plays both (directive §9.8), the stick steers the second ("Direction can be
  // controlled", wiki)
  presses: 1,
  window: 3,              // unknown: Stolen Drive's window after it (seed 3 s)
};
export const DRIVE = {
  spin: 0.3,              // adaptation: s - the spin dribble
  spinSpeed: 9,           // adaptation: ft/s of drift through the spin
  nutmeg: 0.32,           // adaptation: s - the ball through his legs, Thief around him
  recover: 0.2,           // adaptation: s
  range: 10,              // adaptation: ft - who can be nutmegged (in front)
  cone: 0.8,              // adaptation: rad
  stunMin: 3,             // community "stuns the opponent if distanced correctly" (wiki); estimate: 3-7 ft (seed)
  stunMax: 7,             // estimate (seed)
  stun: 1.2,              // unknown (seed 1.2 s)
  behind: 4,              // adaptation: ft past him the nutmeg ends
  side: 1.4,              // adaptation: ft beside his line (the ball goes under, the body goes round)
  burst: 7,               // adaptation: ft forward with nobody to nutmeg (the movement still runs; no stun)
  margin: 1.5,            // adaptation: ft inside the lines
};

// ---------------------------------------------------------------- Awakening: USURPATION
export const AWAKEN = {
  name: 'USURPATION',     // community (wiki)
  dur: 60,                // estimate: bar 94 % -> 2 % over ~60 s of play (EXb 11:56-13:04, ~1.6-1.75 %/s)
  // the cutscene: A09's 'thief.usurpation' (3.3 s hold, net/hold.js AWAKEN_HOLD) - adaptation of the directive's timeline
};

// ---------------------------------------------------------------- C awakened: TOTAL THEFT
export const TOTAL_THEFT = {
  window: 15,             // official banner "TOTAL THEFT ENDS IN 15 SECONDS OR WHEN AWAKENING ENDS." (EXb 2:47-2:50)
  open: 0.25,             // adaptation: s of the activation (the aura surges; a steal on the aimed opponent if any)
  uses: 1,                // lead decision: once per Awakening (the tile shows a 120 s lock after the window: lockAfter)
  lockAfter: 120,         // official counter "Total Theft 119.3s" (EXb 3:01; live 119.0 s at 12:08) - recorded, not used
  countdownFrom: 4,       // official "4 SECONDS LEFT." ... "0 SECONDS LEFT." then "TOTAL THEFT ENDED." (EXb 2:57-3:02)
  // an unused stolen move when a new steal comes (by the optional pick digit): research says it BLOCKS (narrator EXb
  // 3:03, caption 7101 5:32); the lead's brief asks for a bounded REPLACE. Default 'replace' (lead); 'block' = research
  unused: 'replace',
  allowCopycat: false,    // lead decision (see EXCLUDE.totalTheft)
  // "NO COOLDOWNS WHEN STEALING." (official): Pillage has no cooldown in the window; its own earlier cooldown is paused
  // and resumes afterwards (adaptation: the legitimate state is kept)
};

// ---------------------------------------------------------------- B awakened: IT'S MINE
export const ITS_MINE = {
  uses: 1,                // community (one use; the tile counts 120 s after it: 104.7 s at EXb 12:36)
  lockAfter: 120,         // official counter - recorded, not used (one use per Awakening)
  grace: 0.35,            // adaptation: s after the enemy's move ended that it still counts ("before his move finish, it
                          //   will work", caption 7101 6:36; the seed suggests <= 1.5 s)
  maxAge: 4,              // adaptation: s - a long-running move (a 15 s window) stops counting as "just used" after this
  range: 45,              // unknown (it teleports; seed 45 ft)
  // the sim beats, matched to A09's itsMine template (1.9 s; the reference cutscene ran 12-14 s, EXb 2:06-2:20)
  observe: 0.35, blackout: 0.35, appear: 0.3, take: 0.35, reveal: 0.55,
  side: 2.4,              // adaptation: ft beside the victim where Thief appears
  victimStun: 0.8,        // adaptation: s - the victim's reaction (the wiki shows him robbed, no number)
};

// ---------------------------------------------------------------- Zone: DEVOUR
export const DEVOUR = {
  dur: 20,                // unknown: the framework's Zone length, as the other Styles (a full B:Z bar is ~62.5 s, estimate)
  enemyDrain: 0.10,       // community (wiki): "the entire enemy team's zone bar is reduced by 10% each", once, >= 0
  // the user's gain: the wiki formula (lead decision) - 2 % per enemy, min 12 % with at least one enemy, max 20 % -
  // or the observed flat 20 % ("DEVOURED: 20% ZONE INCREASE!", EXb 1:26, a private server with a few players)
  gainRule: 'wiki',       // community ('wiki') | official text ('flat')
  perEnemy: 0.02, min: 0.12, max: 0.20, flat: 0.20,
  // the gain goes to Thief's Zone meter through core/meters.js add(..., { force: true }) while Devour is on (A07's
  // contract): it counts toward his next Zone. (B:Z's bar drains during a Zone, so there it lengthens the Zone - a
  // reading our meter model doesn't have; recorded in thief.md)
  blockMul: 0.75,         // unknown: "disrupt their blocking range" (official card); the seed's x0.75
  family: 'devour.blockr',// community: "does not stack with other player's zones" -> one family (play.mods: no stacking,
                          //   lasts until the last source ends)
  enablesLimited: true,   // official card + community infobox
};

// ---------------------------------------------------------------- the play layer
export const PLAY = {
  dribbleProtect: [[PROT.STEAL, PROT_KIND.DRIBBLE, 'btw1'], [PROT.STEAL, PROT_KIND.DRIBBLE, 'btw2']],     // adaptation: dribble frames
  driveProtect: [[PROT.STEAL, PROT_KIND.DRIBBLE, 'spin'], [PROT.STEAL, PROT_KIND.DRIBBLE, 'nutmeg']],     // adaptation
};

// ---------------------------------------------------------------- statuses and the seeded streams
export const STATUS = { roughStun: 'thief.rough.stun', counterStun: 'thief.rough.counter', nutmeg: 'thief.nutmeg.stun', mineStun: 'thief.itsMine.stun', iframes: 'thief.iframes' };
