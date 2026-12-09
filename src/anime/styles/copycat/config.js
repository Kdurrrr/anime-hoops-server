// COPYCAT - every number of the Style in one place (directive 08 s.6; docs/anime/copycat.md). Units: feet, seconds
// (sim time), ft/s, radians. Every value carries an evidence tag (docs/research/bbz-styles-vol2.md, the parity seed
// bbz-styles-vol2-parity-seed.md "COPYCAT"):
//   official    the developer said it (Chrollo dev showcase 8RgaJ55daIk) or the game showed it as text (tiles, toasts)
//   observed    seen in the footage (clip + timestamp)
//   community   a wiki / guide said it (rblxguide copycat, wiki edit 2026-07-18; tier list 2026-10-25)
//   estimate    ours, derived; the method is given
//   unknown     no source settles it: a provisional value, labelled
//   adaptation  an original top-down choice where the reference has nothing to copy
// The street game for scale: a sprint is ~15-17 ft/s, the half court 47 x 50 ft, a body ~2 ft across.

import { PROT, PROT_KIND } from '../../play/contracts.js';

export const ID = 'copycat';

// ---------------------------------------------------------------- identity (directive s.6.2 palette)
export const PALETTE = {
  main: '#ffd34e',        // directive s.6.2: radiant gold
  pale: '#fff1a1',        // directive s.6.2: pale yellow
  white: '#fffbea',       // directive s.6.2: white-hot gold
  amber: '#b87313',       // directive s.6.2: deep amber
  orange: '#ed9d27',      // directive s.6.2: warm orange
  dark: '#2a1c08',        // adaptation: the dark backing of frames and the menu
  green: '#3ee07a',       // observed (8RgaJ55daIk 1:35, 3:00): the green energy burst of a Copy
};
// the copied Style's accent (prisms, reflections, the reveal): fx/profiles2.js ACCENT_OF, mirrored here so the
// gameplay side never imports fx (headless). A Style that isn't listed gets gold.
export const ACCENT = { jackpot: '#22e978', sniper: '#a1ffdc', lock: '#a44dff', flash: '#ffd52a', emperor: '#dc153a', giant: '#8b3dff', phantom: '#54d8f1', copycat: '#ffd34e',
  // directive 10 (fx/profiles3.js ACCENT3, mirrored)
  ace: '#387FFF', star: '#FF791B', gold: '#E4AA24', thief: '#7530A8' };

// the toasts the reference shows (official: dev clip 8RgaJ55daIk; reused as refusal reasons, HUD-short)
export const TOAST = {
  front: 'Someone must be infront of you!',      // official 1:55 (Flowstep, 2025): kept as BURST's / Copy Chain's refusal
  ready: 'Flowstep ability ready!',               // official 2:00
  awakenBall: 'Must have ball to awaken!',        // official 2:14
  hoop: 'Too far away from hoop!',                // observed 2:37 behind the 100% Copy menu (a copied move's own rule)
};

// ---------------------------------------------------------------- All Seeing (passive)
export const ALL = {
  max: 3,                 // community: "for up to 2-3 players on screen" - the top of the range (3v3 shows a whole side)
  range: 46,              // estimate: ~ the half court's length, what the anime camera shows around you ("on screen")
  cone: 1.4,              // estimate: rad half-angle around the aim the labels favour (nearest to the aim first)
  showCls: 'burst',       // community: the Shooter / Slasher tag shows "while BURST is available" ('burst' | 'always')
};

// ---------------------------------------------------------------- Copy (C)
export const COPY = {
  cooldown: 45,           // community: 45 s (rblxguide copycat 2026)
  range: 40,              // estimate: the player you look at, anywhere he can be seen on your side of the camera
  cone: 0.7,              // estimate: rad half-angle around the aim for "the player you look at"
  // acquisition (directive s.6.4: "quick enough for live gameplay"); observed burst 1:35-1:36 ~1 s incl. the flourish
  focus: 0.1,             // estimate: s - the gold frame lands on the target
  scan: 0.18,             // estimate: s - the scan bands cross the silhouette (the commit)
  absorb: 0.12,           // estimate: s - the shards converge, the C tile changes (the resolve)
  iframes: true,          // community: "Grants I-frames" (rblxguide 2026); length unknown -> the acquisition itself
  // what a copy is and how Copy comes back (research s.7 unknown 2: single use or persistent, cooldown at the copy or
  // at the use). The policy (adaptation, configurable, tests cover it):
  uses: 1,                // unknown -> one use (the parity seed's suggestion), then C is Copy again
  window: 40,             // adaptation: s an unused copy is kept, so Copycat never sits on a move he can't use
  cooldownFrom: 'copy',   // unknown -> 'copy': Copy's 45 s starts when the copy is made ('use': when the copy ends)
  keepOnAwaken: false,    // adaptation: Perfect Copy's C is 100% Copy (observed 2:32), so a base copy still held ends
  // the draw: "copy a random ability of the style that you targeted" (official 8RgaJ55daIk 1:30) - one of the
  // target Style's base moves that the copy metadata allows, uniformly on Copycat's own seeded stream
  pick: 'uniform',
  // the exclusion list (community 2026-10-25: Copycat, Uncle Sam, Cyber, Psychic, Rubberman "among others"; the full
  // list is unknown). Styles not built here are listed so a future one is excluded the day it registers.
  excludeStyles: ['copycat', 'unclesam', 'cyber', 'psychic', 'rubberman'],
  // (directive 10: ACE, STAR, GOLD and THIEF are not Limited and no source excludes them; their own abilities say
  // what can't be copied - THIEF's Pillage and Total Theft are copiers, refused by their copy metadata and by the
  // theft recursion guard, core/theft.js)
  // single abilities Copycat can't run borrowed (each with its reason in docs/anime/copycat.md "Asks of the lead")
  excludeAbilities: [],
};

// ---------------------------------------------------------------- Flowstep (V)
export const FLOW = {
  cooldown: 50,           // community: 50 s
  needFront: false,       // official 2025 toast "Someone must be infront of you!"; the 2026 wording drops it -> off
                          //   (the 2026 reference is the one chosen; set true for the 2025 rule)
  frontRange: 12,         // estimate: ft - "in front" for needFront
  // the two-step dribble (official: "a two-step dribbling move"; community 2026 "dribbles in your moving direction")
  gather: 0.08,           // estimate: s - the low stance, gold gathers at the planted foot
  step1: 0.18,            // estimate: s - the first step
  step2: 0.18,            // estimate: s - the second step
  endLag: 0.34,           // estimate: s - the recovery: no protection, movement locked ("Can be stolen at the end")
  stepMax: 0.75,          // adaptation: s a step may last at most on the play layer, where each step is the universal
                          //   evasive dribble and lasts as long as its burst (parity dribble.startup + active); the next
                          //   step chains in its recovery (parity dribble.chainMul) and the end lag follows the second
  dist1: 6.5,             // estimate: ft - ~ the universal evasive dribble's reach (parity dribble.dist.*)
  dist2: 6.5,             // estimate: ft
  zig: 0.38,              // estimate: rad each step bends off the stick line (step 1 one way, step 2 the other)
  // the defender who bites (observed 2025: "ANKLE BREAKER" banner 1:58 on the defender)
  ankle: true,            // observed (2025); 2026 unknown
  ankleR: 6.5,            // estimate: ft
  ankleCone: 1.2,         // estimate: rad
  ankleFacing: 1.25,      // estimate: rad - only someone guarding him
  ankleDur: 1.0,          // estimate (spec range 0.8-1.2 s)
  burstWindow: 3,         // community: "grants BURST for 3 seconds"
};

// ---------------------------------------------------------------- BURST (V, after Flowstep)
export const BURST = {
  cooldown: 50,           // community: BURST 50 s
  range: 10,              // estimate: ft - "the targeted opponent", in front
  cone: 0.85,             // estimate: rad
  acquireWindow: 0.3,     // adaptation (directive 09 §16.3): a press before the opponent is in front waits this long
  load: 0.05,             // estimate: s
  dash: 0.22,             // estimate: s
  carry: 0.55,            // estimate: s - the shot window: the body still moving, the slot given back ("can shoot mid-move")
  slasher: { speed: 46, back: 1.2 },   // estimate: ft/s (~10 ft: through and past); ft the end is set past the target
  shooter: { speed: 38, back: 0.35 },  // estimate: ft/s (~8.4 ft sideways); back = how much the line leans away from him
  stun: 0.8,              // unknown -> the parity seed's suggestion 0.8 s
  push: 3.5,              // unknown -> estimate: ft the target is displaced (slasher: out of the lane, shooter: back)
  through: true,          // community: "dashes forward" past the target: the slasher slips through his body
};

// ---------------------------------------------------------------- Shooter / Slasher classification (12 Styles)
// community: "Players show a Shooter or Slasher tag" (2026); the per-Style table is not published -> estimates from each
// kit's scoring identity. A Style may declare its own (registerStyle({ burstClass })); that wins over this table.
// An athlete without a Style (or a Style missing here) is classified from his kit's metadata (index.js classOf).
export const CLASS = {
  jackpot: 'slasher',     // estimate: a driving dribble kit (Lucky Bounce)
  sniper: 'shooter',      // estimate: a jump-shot kit (Perfect Arc, Quick Release)
  lock: 'shooter',        // estimate: a perimeter defender with no drive move
  flash: 'slasher',       // estimate: Dash / Quickstep Drive
  emperor: 'slasher',     // estimate: the dribble chain and Ultimate Layup
  copycat: 'slasher',     // estimate: Flowstep's drive
  giant: 'slasher',       // estimate: interior power (Post-Form, Charge)
  phantom: 'shooter',     // estimate: a perimeter passer, no finishing move
  // directive 10 (estimates, as above; a Style's own burstClass wins)
  ace: 'slasher',         // estimate: Athletic Drive, Instinct Dash, 100% Drive
  star: 'slasher',        // estimate: the dunker (Super Dunk, Drive, Meteor Strike)
  gold: 'slasher',        // estimate: Street Dribble into Drive / Chain Handles
  thief: 'slasher',       // estimate: Stolen Dribble / Stolen Drive
};

// ---------------------------------------------------------------- Perfect Copy (Awakening)
export const AWAKEN = {
  name: 'PERFECT COPY',   // community
  dur: 30,                // unknown (research s.7.7): the framework's default, kept explicit
  endOnSpent: false,      // adaptation: a move 100% Copy took keeps its chance after 100% Copy and Copy Chain are spent
  cine: 3.2,              // directive s.6.8: 2.8-3.8 s (observed 2:05-2:20 is ~15 s, edited)
};

// ---------------------------------------------------------------- 100% Copy (C, awakened)
export const COPY100 = {
  uses: 1,                // community: one use (per Awakening)
  menu: 8,                // adaptation: s the menu stays open (the match never pauses; directive s.6.9)
  take: 0.22,             // estimate: s from the pick to the C tile showing it
  kinds: ['awakened', 'ultimate'],   // official "any awakening ability" (dev 2:30) + observed menu 2:37: awakened moves only
  mates: true,            // official "each player on the court" (dev 2:30): teammates' Styles count too
};

// ---------------------------------------------------------------- Copy Chain (B, awakened)
export const CHAIN = {
  uses: 1,                // community: one use
  range: 18,              // estimate: ft - "needs an opponent in front of you"
  cone: 0.9,              // estimate: rad
  finishD: 6,             // estimate: ft from the rim the 360 dunk takes off (inside parity dunk.maxD 14, outside layup.maxD 4)
  after: 0.45,            // estimate: s a beaten defender stays stunned past the dunk's release
  maxDur: 14,             // adaptation: s the run waits for the timeline (observed cinematic ~10 s, edited)
  pace: 1,                // adaptation: the template's pace (anim/templates.js)
  refundOnCancel: true,   // adaptation: a chain cut short before the dunk gives its use back
  steadyMax: 0.6,         // adaptation: the stumble the scripted run is held under (play.move burstSteady precedent)
};

// ---------------------------------------------------------------- the play layer (directive 07; play.js)
// protect: [category, kind, phase] windows on the ability's action slot (play/contracts.js)
const IF = (phase) => [[PROT.STEAL, PROT_KIND.IFRAME, phase], [PROT.STEAL_ABILITY, PROT_KIND.IFRAME, phase]];
export const PLAY = {
  copy: { protect: [...IF('focus'), ...IF('scan'), ...IF('absorb')] },   // community: Copy grants i-frames
  // the two steps are the universal evasive dribble (free: dribble frames protect them); the end lag has nothing
  flow: { protect: [] },
  burst: { protect: [] },                 // unknown: no protection is documented for BURST
  chain: { protect: [[PROT.STEAL, PROT_KIND.IFRAME, 'chain'], [PROT.STEAL_ABILITY, PROT_KIND.IFRAME, 'chain'], [PROT.BLOCK, PROT_KIND.IFRAME, 'chain'], [PROT.BLOCK_ABILITY, PROT_KIND.IFRAME, 'chain']] },   // adaptation: a cinematic ultimate
};

// ---------------------------------------------------------------- dev forces (layer.dev.force, DEV.on only)
export const FORCE = { pick: 'copycat.copy.pick', cls: 'copycat.burst.class' };
