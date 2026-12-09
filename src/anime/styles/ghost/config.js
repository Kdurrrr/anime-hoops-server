// GHOST - every number of the Style in one place (request 12 §9, the October 31 2026 rework; docs/anime/ghost.md).
// Units: feet, seconds (sim time), ft/s, radians, Zone meter fractions (0..1). Each value carries one evidence tag
// (STYLES3-PLAN "Ground rules"):
//   official    the game showed it as text (a toast, a tile, a counter)       observed   frames looked at (stage 1)
//   community   a wiki / guide / narrator / caption                           estimate   a derivation (method given)
//   unknown     no source settles it: a provisional placeholder               adaptation an original top-down choice
// Research: docs/research/bbz-styles4-ghost.md (the rework showcase tun_ikGRiTY watched as 8 s contact sheets, the
// pre-rework showcase XbK00Gm_YzE, the treyex and rblxguide pages). The request's palette and VFX numbers are art
// direction (adaptation).
import { PROT, PROT_KIND } from '../../play/contracts.js';

export const ID = 'ghost';

// the frozen ids (docs/anime/STYLES4-P2.md "Frozen ids")
export const IDS = {
  ghostDash: 'ghost.ghostDash', fromTheDead: 'ghost.fromTheDead', outOfBody: 'ghost.outOfBody',
  phantomTwin: 'ghost.phantomTwin', incomingCall: 'ghost.incomingCall', spooky: 'ghost.spooky',
  awaken: 'ghost.awaken', cine: 'ghost.wazzup',
};

// ---------------------------------------------------------------- identity (request §9 palette)
export const PALETTE = {
  main: '#78FFB5',        // adaptation: request §9 spectral green
  green: '#78FFB5',       // adaptation: spectral green
  mint: '#CCFFE6',        // adaptation: pale mint
  forest: '#18362B',      // adaptation: dark forest
  charcoal: '#101619',    // adaptation: charcoal
  white: '#F0FFF7',       // adaptation: ghost-white
  deep: '#2F8F66',        // adaptation: a mid green between spectral and forest (the ramps need a middle step)
  awaken: '#78FFB5', zone: '#CCFFE6',
};

// ---------------------------------------------------------------- refusal toasts
export const TOAST = {
  globalCd: (n) => `Ability is on global cooldown! Ready in ${n} seconds`,   // official text (tun 1:36-1:40); the room's
                          //   global cooldown is the layer's, not Ghost's: kept here for the doc only
  ownSide: 'Only usable on your side of the court!',     // official (tun 6:28; which move showed it is ambiguous: given
                          //   to Phantom Twin, the only half-court-bound move of the kit)
  noHolder: 'An enemy with the ball must be close to you!',   // adaptation (no From the Dead refusal was seen)
  callBall: 'Not usable with ball!',                      // adaptation (Thief's official wording for the same rule)
  callNoBall: 'The enemy must have the ball!',            // adaptation
  awakenBall: 'Must not have ball for this style to awaken!', // community (rblxguide: WAZZUP "must NOT have ball")
};

// ---------------------------------------------------------------- C (on ball): GHOST DASH
export const DASH = {
  cooldown: 60,           // unknown: the tile's timer was never read; B:Z base moves run 60 s (the old Fear Aura was 70)
  gather: 0.1,            // adaptation: s - the body thins before it goes
  dash: 0.45,             // estimate: s - the green-white streak crosses ~a quarter of the floor in under half a second
                          //   (tun 2:16-2:24, two sheets 8 s apart: the streak is drawn in one frame, the dash is fast)
  dist: 24,               // estimate: ft - about a quarter of the 94 ft court (tun 2:16-2:24)
  settle: 0.18,           // adaptation: s
  cutWindow: 0.6,         // adaptation: share of the dash in which the stick may cut it once
  cutAngle: 0.6,          // adaptation: rad - a stick this far off the line cuts the dash (one cut)
  alpha: 0.45,            // adaptation: how see-through the body is while it dashes (everyone sees it)
  // a ghost can't be grabbed: ordinary steals fail into the dash (ability steals still land: the counterplay)
  protect: [[PROT.STEAL, PROT_KIND.IFRAME, 'dash']],      // adaptation (treyex: "dash down the court as a ghost")
  phase: true,            // adaptation: passes through bodies while it dashes (a ghost)
};

// ---------------------------------------------------------------- C (off ball): FROM THE DEAD
export const DEAD = {
  cooldown: 60,           // unknown (as Ghost Dash)
  range: 30,              // estimate: ft - the figures rose around a holder at mid range (tun 1:44, ~a third of the court)
  ring: 4.5,              // adaptation: ft - the circle of rising hands; the holder must be inside it at the grab
  call: 0.2,              // adaptation: s - the circle follows the holder (it locks at the end of the call)
  rise: 0.55,             // adaptation: s - the spirits rise: the holder's window to run out of the circle
  grab: 0.15,             // adaptation: s
  sink: 0.35,             // adaptation: s
  knock: 8,               // adaptation: ft/s - the ball pops out, away from the circle's centre
  knockUp: 7,             // adaptation: ft/s
  // community (treyex): "summons the dead from the ground to knock the ball loose" - loose, never possession, no stun
};

// ---------------------------------------------------------------- V: OUT OF BODY
export const OOB = {
  cooldown: 60,           // community (rblxguide, the pre-rework kit; the rework kept the move)
  leave: 0.25,            // adaptation: s - the spirit lifts out
  dur: 6,                 // estimate: s - the spirit left at the 2:40 frame and had run in and scored by the 3:12 one
                          //   (tun, 8 s frames); no timer was read
  ret: 1.5,               // adaptation: s - the longest the return waits for a landing / a shot to leave the hands
  alpha: 0.5,             // adaptation: the spirit is see-through to everyone
  bodyAlpha: 0.9,         // adaptation: the body left standing (a snapshot of the real player)
  run: 1.12,              // adaptation: the spirit is a little lighter on its feet (pp.move.run / ballRun)
  // observed (tun 3:12, caption "the moment u score u return to ur body"): a score sends the spirit home at once
  // observed (tun 4:08, caption "he can steal the ghost but not the body"): the spirit has no steal protection
};

// ---------------------------------------------------------------- G: WAZZZZZUUUUUPPPP!!!!
export const AWAKEN = {
  name: 'WAZZZZZUUUUUPPPP!!!!',   // community (rblxguide)
  dur: 60,                // unknown: the framework's Awakening length (as the other Styles)
  hold: 3.0,              // adaptation: s - the room's hold = the live cinematic's length (live.js dur)
};

// ---------------------------------------------------------------- C (awakened): PHANTOM TWIN
export const TWIN = {
  uses: 1,                // community (rblxguide 'One use'); observed: one twin shot per Awakening (tun, after 5:00)
  split: 0.3,             // adaptation: s - the twin steps out beside him
  rise: 0.35,             // adaptation: s - both go up
  release: 0.05,          // adaptation: s
  flightMax: 2.2,         // adaptation: s - the longest the run waits for the ball to be judged
  fade: 0.35,             // adaptation: s
  side: 3.4,              // adaptation: ft beside Ghost where the twin stands
  relZ: 8.2,              // adaptation: ft - the twin's release height (a jumper's)
  hop: 1.6,               // adaptation: ft - Ghost's own little rise beside it
  entrySlope: 0.85,       // adaptation: the arc that drops clean (ACE's missile, probed on the engine's rim)
  flightMin: 0.6,         // adaptation: s
  sure: true,             // observed: every twin shot seen went in (captions "splashes the jumper", "unblockable half
                          //   court shot"; tun, the awakened part after 5:00)
  unblockable: 'all',     // observed: "unblockable half court shot" (a caption, tun after 5:00): ordinary and ability blocks
};

// ---------------------------------------------------------------- B (awakened): INCOMING CALL
export const CALL = {
  uses: 1,                // community (rblxguide 'One use')
  range: Infinity,        // observed: "a steal move that works from everywhere!!" (a caption, tun after 5:00); community
                          //   (rblxguide): "guaranteed steal"
  ring: 0.5,              // adaptation: s - the phone rings: the holder can still pass or shoot (the counterplay)
  answer: 0.45,           // adaptation: s - he answers (held: a reservation)
  appear: 0.2,            // adaptation: s - Ghost is beside him
  take: 0.15,             // adaptation: s
  hang: 0.4,              // adaptation: s
  side: 2.4,              // adaptation: ft beside the holder where Ghost appears
  victimStun: 1.0,        // adaptation: s - the holder is left holding the phone
  // the game's cutscene draws a mask face: we never draw faces (the owner's rule) - a pixel phone and a green line only
};

// ---------------------------------------------------------------- T: Zone SPOOKY
export const SPOOKY = {
  dur: 20,                // unknown: the framework's Zone length (as the other Styles)
  passMul: 1.25,          // unknown: "increased pass speed" (community, both guides); the size is ours
  dunkGuard: 1.6,         // adaptation: s - each dunk of his is unblockable by ordinary blocks for this long
  ankleImmune: true,      // community: "ankle break immunity" (rblxguide), "ankle breaks" (treyex, unclear side)
  family: 'ghost.spooky.pass',
};

// ---------------------------------------------------------------- statuses
export const STATUS = { dashPhase: 'ghost.dash.phase', callStun: 'ghost.call.stun', spookyImmune: 'ghost.spooky.immune', oobRun: 'ghost.oob.run' };
