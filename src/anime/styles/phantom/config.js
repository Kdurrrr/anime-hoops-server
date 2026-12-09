// PHANTOM - every number of the Style in one place (directive 08 §8; docs/anime/phantom.md). Units: feet, seconds (sim
// time), ft/s, radians. Each value carries one evidence tag (STYLES2-PLAN "Ground rules"):
//   official    the game showed it as text (a toast, a tile, a counter)        observed   frames looked at (A02)
//   community   a wiki / guide / narrator (docs/research/bbz-styles-vol2.md §6) estimate   a derivation (method given)
//   unknown     no source settles it: a provisional placeholder                adaptation an original top-down choice
// Reference version: post-rework Phantom (2025-07-21 rework, J_2i3UrJWps; wiki edits 2026-08-20 / 2026-08-27):
// C = "Phantom" (Phantom First, off ball) / "Phantom Drive" (on ball), V = Bullet Pass, awakening Vanishing Point ->
// B = Phantom Oop. The 2025 Misdirection / Invisible Drive are kept only as discrepancy notes in docs/anime/phantom.md.
// Scale: a sprint is ~15-20 ft/s (parity move.run 15), a body ~2 ft across, the paint 16 x 19 ft (team/court.js).
import { PROT, PROT_KIND, PASS_CAT } from '../../play/contracts.js';

export const ID = 'phantom';

// ---------------------------------------------------------------- identity (directive 08 §8.2; fx/profiles2.js PHANTOM_PAL)
export const PALETTE = {
  main: '#54d8f1',        // directive §8.2 soft cyan
  ice: '#a7e8ff',         // directive §8.2 ice blue
  deep: '#255b8c',        // directive §8.2 deep blue
  teal: '#3dabb9',        // directive §8.2 transparent teal
  white: '#e6faff',       // directive §8.2 pale white-blue
  gray: '#698b9c',        // directive §8.2 desaturated gray-blue
  puff: '#8f8fe8',        // observed (A02 §6.2: the 2025 vanish puff is blue-violet)
};

// ---------------------------------------------------------------- passive
// none: the sources give Phantom no passive (community, rblxguide moveset lists only the moves). Kept explicit.
export const PASSIVE = null;

// ---------------------------------------------------------------- C off ball: PHANTOM FIRST (tile "Phantom")
export const FIRST = {
  cooldown: 60,           // community: 60 s (rblxguide phantom; basketballzerowiki 2026-08-20)
  fade: 0.25,             // adaptation: s of the disappearance (directive §8.4 "Suggested duration: 150-350 ms")
  fadeAlpha: 0.45,        // adaptation: what opponents still see of him during the fade (translucent, then gone)
  // the hidden state ends on ANY ball contact (catch, interception, loose ball), on his Zone, on stuns
  // (community: basketballzerowiki 2026-08-20 "The effect ends when the user contacts the ball"; "activating your Zone
  // ends it"; "Some stunning moves can affect it")
  maxHidden: 8,           // unknown: no source states a maximum (A02 §7 item 4); the seed's suggested 8 s is a
                          //   safety cap so overlapping effects can never make him permanently invisible
                          //   (core/visibility.js caps any hide at 20 s on top)
  selfAlpha: 0.45,        // adaptation: the hider sees himself as a ghost (directive §8.3 "comfortable control")
  mateAlpha: 0.45,        // adaptation: teammates see a ghost too (reference: unknown; A03 default)
  // the touch pass on contact: "you reappear and immediately pass to whoever you're looking at" (community, rg)
  touchCategory: PASS_CAT.ENHANCED,   // adaptation: an ordinary-rules pass flagged as an ability pass (no source says
                          //   the redirect is protected)
  touchSpeedMul: 1.2,     // estimate: "immediately" - a one-touch pass a little faster than parity pass.speed (50 ft/s)
  fallback: 'direction',  // unknown -> adaptation (directive 09 section 15.6): no teammate under the aim = a human's
                          //   redirect is a free pass along his aim; an AI keeps the ball, revealed (ordinary
                          //   possession; never lost, never deleted). Documented in phantom.md "No valid teammate"
  aimCone: 0.6,           // adaptation: rad, the Styles-layer-only path's "teammate under the aim" cone (the play
                          //   layer uses its own highlight: parity pass.cone)
  aimRange: 45,           // adaptation: ft, the same path's reach
};

// ---------------------------------------------------------------- C on ball: PHANTOM DRIVE
export const DRIVE = {
  cooldown: 60,           // observed + community: 57.8 s two s after a use, 60.0 s at 4:13 (J_2i3UrJWps 0:16, 4:13)
  toast: 'Someone must be infront of you!',   // official: the game's own refusal toast (2025 2:36; rework 4:04)
  frontRange: 9,          // estimate: ft - "a defender standing in front of you" (community); about 4 body lengths
  frontCone: 0.75,        // estimate: rad half-angle around the aim / facing ("less useful when beside or behind")
  acquireWindow: 0.3,     // adaptation (directive 09 §16.3): a press before the defender is in front waits this long for him
  feint: 0.15,            // adaptation: s - the dribble feint, a false silhouette left at the start
  slip: 0.36,             // adaptation: s - the bypass (Phantom faded for the defender)
  reappear: 0.12,         // adaptation: s - the reappearance
  behind: 4.5,            // estimate: ft past the defender the bypass ends ("dash invisibly behind a defender", 2025)
  side: 3.2,              // estimate: ft beside him ("usually go side and some pop forward": the aim side)
  speed: 26,              // adaptation: ft/s of the bypass (~1.7x a sprint; it covers ~9 ft in the slip)
  fadeAlpha: 0.18,        // adaptation: what opponents see of him during the slip (translucent: the ball stays drawn)
  lost: 0.55,             // adaptation: s the defender stands "lost" (engine.stun, name LOST): he suddenly realizes
                          //   Phantom has already passed (directive §8.5; no reference number)
  margin: 1.5,            // adaptation: ft the exit must stay inside the court lines
  minExit: 5,             // adaptation: ft - an exit squeezed shorter than this by the lines is no bypass: refused
};

// ---------------------------------------------------------------- V: BULLET PASS
export const BULLET = {
  cooldown: 75,           // observed + community: 74.7 s just after a use (J_2i3UrJWps 0:24, 1:14; 73.4 s at 3:44)
  flip: 0.32,             // adaptation: s - the acrobatic flip before the release (community "flips"; directive §8.6)
  release: 0.04,          // adaptation
  recover: 0.16,          // adaptation
  speed: 120,             // estimate: ft/s - "a fast pass that arrives instantly" (community 2026): 2.4x parity
                          //   pass.speed 50; a half court in ~0.4 s
  // the reference version: the 2026 wiki "The ball can't be stolen during or after the animation" (community) over the
  // 2025-07 narrator's "its pass can get intercepted" (A02 §6.2 discrepancy). Category 'protected': no interception
  // of any kind (LOCK's INTERCEPT and Jackpot Steal tables say false for protected, contracts.js PASS_COUNTERS)
  category: PASS_CAT.PROTECTED,
  reference: '2026-wiki',  // the tag of the chosen rule ('2025-narrator' would be PASS_CAT.ENHANCED)
  range: 70,              // adaptation: ft - a long pass (the reaction's passer is "around midcourt")
  cone: 0.6,              // adaptation: rad, the Styles-layer-only path's aim cone
};

// ---------------------------------------------------------------- Awakening: VANISHING POINT
export const AWAKEN = {
  name: 'VANISHING POINT', // community (rblxguide)
  dur: 45,                // estimate: one 2025 clip's bar 95 % -> 66 % in 13 s (U7ppQfbudAo) gives ~45 s
  cine: 3.3,              // adaptation: s of the cinematic, inside directive §8.7's 2.5-3.8 s
  // no ball requirement (the 2026 page lists none; directive §8.7 "no additional possession restriction")
};

// ---------------------------------------------------------------- B (awakened): PHANTOM OOP
export const OOP = {
  uses: 1,                // community: one use per Awakening (rg)
  // community: "You need the ball and must be inside the paint"; "a random teammate" finishes (rg)
  call: 0.3,              // adaptation: s - the call (camera on Phantom, the teammate silhouette)
  lob: 0.06,              // adaptation: s - the release
  flight: 1.6,            // adaptation: s the run waits for the catch and the finish to start
  finish: 1.4,            // adaptation: s the finish has to score before the run lets go
  lobSpeed: 34,           // adaptation: ft/s - a soft lob (slower than a pass: the receiver runs onto it)
  runSpeed: 24,           // adaptation: ft/s - the receiver's cut to the rim
  land: 3,                // adaptation: ft from the rim where he takes it (inside parity dunk.maxD)
  unblockable: 2.2,       // estimate: s - a cutscene finish can't be contested (community "cutscene alley-oop"):
                          //   play.block.unblockable by: 'all' on the finisher from the catch
  // with nobody to throw to (1v1, practice): Phantom finishes his own lob as a layup - the play layer's own rule
  // "in 1v1 [alley-oops] become layups" (parity oop.universal note, play.finish.alleyOop solo). An adaptation: the
  // reference's 1v1 behaviour is unknown. No fake teammate is ever made.
  solo: 'selfLayup',      // adaptation ('refuse' turns it off)
};

// ---------------------------------------------------------------- Zone: DIME
export const DIME = {
  dur: 20,                // unknown: no zone time given (the framework's default, as for the other Styles)
  boost: 1.15,            // estimate: "a speed boost" - the seed's suggested x1.15 (A02 parity seed, dime)
  boostDur: 3,            // estimate: "for a few seconds" - the seed's 3 s
  // community: "Doesn't stack with other speed zones": the boost lives in the status family 'speed' (core/status.js:
  // inside a family only the strongest buff counts), the family core/test-style.js already uses for speed Zones
  family: 'speed',
  // refresh policy (unknown -> adaptation): a new qualifying pass to someone already boosted refreshes the timer back
  // to boostDur (status stack 'refresh'); never a second modifier
  refresh: 'refresh',
  // which passes qualify (unknown -> adaptation): every completed pass of the Dime user to a teammate - ordinary
  // passes, the touch pass, Bullet Pass, the Oop's lob
};

// ---------------------------------------------------------------- Zone: SHADOW (limited 2026 event, off by default)
export const SHADOW = {
  enabled: false,         // community: "Limited (2026-05-02 quest), now unobtainable": not in the standard pool
  dur: 20,                // unknown: the framework's default
  extraDribble: 1,        // community: "Four very fast dribbles plus one extra" -> one more dribble charge
  passSpeed: 1.5,         // estimate: "significantly increased passing speed" (the seed's x1.5)
  dribbleActive: 0.6,     // estimate: each dribble "a short teleport": the burst plays in 60 % of the time
  vanishAlpha: 0.25,      // adaptation: what anyone sees of him during a Shadow dribble (vanish, reappear)
};

// ---------------------------------------------------------------- Star x Phantom chemical reaction (registered, unavailable)
export const REACTION = {
  id: 'star-phantom',
  partnerStyle: 'star',
  // directive 10 (frozen id, STYLES3-PLAN): the partner move is Star's Sprint (off-ball V). Community (Star wiki
  // 2026-11-28, Phantom wiki 2026-08-27): "Bullet Pass released to a Star teammate in active Sprint, Star on the
  // opponent's half heading to that hoop"
  partnerAbility: 'star.sprint',
  window: 0.75,           // adaptation: s - the partner started Sprint this recently (or is still sprinting)
  headingCos: 0.5,        // estimate: "heading to that hoop" = moving within 60 degrees of the line to the hoop
  hoopGate: false,        // community (old, May 2025: "inside the key"): the partner inside the arc - off by default
  passerGate: false,      // directive 08's merged rule (the passer outside the arc) - superseded, off by default
  cinematic: 7,           // observed: ~7 s (kRB5wUYMEiQ 2:51.5-2:58.5)
  points: 2,              // observed: 0-14 -> 0-16
  handoffWindow: 3,       // s: the cinematic pass must be caught this soon, else the reaction is over
  // consumes Phantom's Bullet Pass cooldown (its own commit) AND Star's Sprint cooldown (both wiki pages)
};

// ---------------------------------------------------------------- the play layer (directive 07; play.js)
export const PLAY = {
  // Bullet Pass: "can't be stolen during the animation" (community 2026): both steal kinds refused (i-frames)
  bulletProtect: [[PROT.STEAL, PROT_KIND.IFRAME, 'flip'], [PROT.STEAL_ABILITY, PROT_KIND.IFRAME, 'flip'], [PROT.STEAL, PROT_KIND.IFRAME, 'release'], [PROT.STEAL_ABILITY, PROT_KIND.IFRAME, 'release']],
  driveProtect: [],       // none documented
  dimePP: { 'pp.move.run': { mul: DIME.boost }, 'pp.move.ballRun': { mul: DIME.boost } },
  shadowPP: { 'pp.dribble.charges': { add: SHADOW.extraDribble }, 'pp.pass.speed': { mul: SHADOW.passSpeed }, 'pp.dribble.active': { mul: SHADOW.dribbleActive } },
};

// ---------------------------------------------------------------- dev forces (layer.dev.force: the next roll)
export const FORCE = { oopPick: 'phantom.oop.pick', driveSide: 'phantom.drive.side' };
// the seeded stream the Oop's teammate is rolled on (layer.rng.for(p, key)): Phantom's own
export const RNG = { oop: 'phantom.oop.pick' };
// the visibility sources (core/visibility.js `source`), so a cleanup never touches anyone else's entries
export const VSRC = { first: 'phantom.first', fade: 'phantom.first.fade', drive: 'phantom.drive', shadow: 'phantom.shadow' };
