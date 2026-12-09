// EMPEROR - every number of the Style in one place (directive 08 s.5; docs/anime/emperor.md). Units: feet, seconds
// (sim time), ft/s, radians, fractions of a meter. Every value carries an evidence tag:
//   official    the game showed it as text (toasts, tiles) or the developer said it
//   observed    read off the rework showcase frames (docs/research/bbz-styles-vol2.md s.3, clip roBQPDnfOLY)
//   community   a wiki / guide said it (rblxguide, 2026 wiki edits)
//   estimate    derived from the above (the method is in the comment)
//   unknown     no source settles it: a provisional value, labelled, to be replaced when evidence turns up
//   adaptation  an original top-down choice of ours (the reference is a 3D game)
// Reference version: the Emperor Rework, live 2026-08-01 (bbz-styles-vol2.md s.1). Seed: bbz-styles-vol2-parity-seed.md.
// For scale: a body is ~2 ft across (D ~1.7 ft), the 3-point arc 23.75 ft, a sprint ~15-20 ft/s, the half court 47 ft.
import { PROT, PROT_KIND } from '../../play/contracts.js';

export const ID = 'emperor';

// ---------------------------------------------------------------- identity (directive s.5.2 technical-art targets)
export const PALETTE = {
  main: '#dc153a',        // directive 5.2 imperial crimson (observed footage: crimson / blood red)
  scarlet: '#ff3151',     // directive 5.2
  blood: '#780d2d',       // directive 5.2
  burgundy: '#350c20',    // directive 5.2
  white: '#fff1f2',       // directive 5.2 white-hot impact
  gold: '#ffc951',        // directive 5.2 imperial gold (rare, successes)
  black: '#160a18',       // directive 5.2 near-black violet
  awaken: '#ff3151',
  zone: '#ff3151',
};

// ---------------------------------------------------------------- base cooldowns
export const BASE_CD = 70;                 // community: rblxguide "every base move 70 s" (wiki edit 2026-10-11)

// ---------------------------------------------------------------- C: the three-stage chain (one slot)
export const CHAIN = {
  id: 'emperor.chain',
  stages: ['emperor.dribble', 'emperor.drive', 'emperor.fade'],
  // unknown: whether the 70 s starts at stage 1 or at the chain's end (seed: "chain end or timeout (suggested)").
  // We start it when the chain ends (done, failed, the Fade's gate refused, or a window ran out): the chain's whole
  // point is that its stages follow each other.
  cooldown: BASE_CD,
  // observed (min) / estimate: the shortest gap seen 0.6 s, the tile stayed "Emperor's Drive" >= 4 s (0:52 -> 0:56)
  window: 4,
};

// Emperor's Dribble (stage 1)
export const DRIBBLE = {
  range: 9,               // estimate: official toast "Enemy player must be close to you!"; the defender stood 1-2 body
                          //   lengths away (observed 0:35) -> ~9 ft centre to centre at most
  cone: 1.15,             // estimate: rad half-angle - the defender he is confronting is in front of him
  acquireWindow: 0.3,     // adaptation (directive 09 §16.3): a press before the defender closes in waits this long for him
  facing: 1.6,            // adaptation: rad - the victim must be roughly facing Emperor (guarding him), not turned away
  // the timeline (directive 5.4 suggested 0-500 ms; observed burst ~0.6 s, whole move ~1.5 s with the lingering VFX)
  set: 0.09,              // directive 5.4: 0-90 ms stance compression
  eye: 0.06,              // directive 5.4: 90-150 ms predictive eye
  back: 0.19,             // directive 5.4: 150-340 ms the backward dribble
  brk: 0.16,              // directive 5.4: 340-500 ms settle (the ankle break lands as it begins)
  settle: 0.3,            // observed: burst 0.6 s total (62.8 -> 63.4), next stage seen 0.6 s later
  backDist: 6.5,          // observed: "the camera and player move back about 1 body length" (0:35.0-36.6) -> ~6.5 ft
  runOut: 2.5,            // adaptation: the slide after the backward dribble, kept inside the lines with backDist
  lineMargin: 1.5,        // adaptation: the landing stays this far inside the boundary (never carried out of bounds)
  brake: 0.2,             // adaptation (old path): the speed kept when the backward dribble sets (a hard stop)
  victimDown: 1.6,        // estimate: old path knockdown (the play layer uses the universal ankle break's parity time)
};

// Emperor Drive (stage 2): feint left, drive right (community: "a feint left, then a dribble right, with a red aura")
export const DRIVE = {
  side: 'right',          // community: always right after a feint left. 'stick' = the stick's side (adaptation, off)
  feint: 0.18,            // estimate: the lean left (observed carry 1.4-1.6 s in all)
  feintDist: 1.4,         // adaptation: ft the body leans into the false route (a short, readable sway)
  ghostDist: 3.2,         // adaptation: ft the false afterimage travels left (presentation reads it)
  cut: 0.07,              // estimate: the plant and redirect
  drive: 0.8,             // estimate: s of the real drive
  speed: 21,              // estimate: ft/s (~1.3x a sprint) -> ~17 ft: "a fast lateral and forward carry" (observed)
  angle: 0.85,            // adaptation: rad off the line to the hoop toward the right (forward and across)
  plant: 0.35,            // estimate: s to settle (observed total 1.4-1.6 s)
  threeNear: 4.5,         // estimate: ft from the 3-point line where the Drive must end to open the Fade
                          //   (community "must end near the 3-point line"; caption "u gotta get close")
};

// Emperor's Fade (stage 3): forward, flash-step back, fadeaway (community: blockable)
export const FADE = {
  step: 0.12,             // estimate: s of the forward lean
  stepDist: 1.6,          // adaptation: ft forward (the believable drive cue)
  flash: 0.1,             // estimate: the backward flash-step (observed red streak backwards, 1:07.0)
  flashDist: 5,           // estimate: ft back (separation is the move's advantage)
  set: 0.12,              // estimate: square up before the shot
  redFlash: 0.3,          // observed: the screen floods pink-red 0.2-0.4 s (1:07.2) - presentation only
  sure: true,             // estimate: no release error (the observed fade scored; the move is "supernatural"); the
                          //   shot stays blockable in its rise (community "Blockable")
  sureDur: 1.6,           // adaptation: s the certainty status lasts on the play layer (prep + rise ~0.6 s)
  range: 30,              // adaptation: ft - a fade needs a real shot from where you are
};

// ---------------------------------------------------------------- V on ball: Ultimate Pass
export const UPASS = {
  cooldown: BASE_CD,      // community: 70 s
  prep: 0.25,             // estimate: "a dribble, then a forceful pass" (observed red flash then the pass, 2:38)
  range: 45,              // adaptation: ft to the receiver
  cone: 1.0,              // adaptation: rad - the aimed teammate (the stick / facing) is preferred
  flightMax: 2.5,         // adaptation: s the run waits for the catch
  speed: 46,              // estimate: ft/s pass speed (observed "a normal-looking pass" with force)
  // a powerful pass: ordinary (jump) interceptions refused, an ability interception (LOCK's INTERCEPT) can still take
  // it (community best-miracle-style: "only countered by styles that can stop Lock")
  category: 'resistOrdinaryIntercept',
  zoneGain: 0.2,          // community: "the receiver gets about 20 (+30) zone meter" -> 20 % of the bar on the catch
  bonusGain: 0.3,         // community "+30": its condition is unknown. Our reading (estimate): the +30 % comes when the
  bonusWhen: 'followupScores', //   pass's follow-up (Forced Shot / Ultimate Layup) scores. 'never' turns it off.
  window: 5,              // unknown: s Forced Shot / Ultimate Layup stay on C / V after the catch (tiles seen 2:26-2:30)
};

// C after Ultimate Pass: Forced Shot (the receiver shoots)
export const FORCED = {
  maxHoopDist: 26,        // official toast "Team-mate too far away from hoop!"; threshold unknown -> seed estimate:
                          //   3-point range + 2 ft
  facingTol: 1.2,         // estimate: rad - "he gotta face the hoop or else it will flop" (caption 3:44; miss 4:26)
  link: 0.14,             // estimate: s of the eye link before the receiver goes up
  shotMax: 3.2,           // adaptation: s the run waits for the shot to be judged
  emperorStun: 1.5,       // unknown: Emperor's stun when it is blocked (community "Emperor is stunned"); seed 1.5 s
  // "very hard to block, not universally unblockable" (community): ordinary jump blocks are refused for the shot
  // (PROT.BLOCK), ability block volumes (LOCK's dome, Emperor's Reach, a Snatch) still land. Adaptation of "very hard".
  unblockableBy: 'ordinary',
  protectDur: 2,          // adaptation: s the ordinary-block protection covers (the shot's prep + rise + flight start)
  sureDur: 2,             // adaptation: s the receiver's aim-assist certainty lasts
};

// V after Ultimate Pass: Ultimate Layup (a protected return pass and a quick layup)
export const ULAYUP = {
  maxHoopDist: 22,        // official toast "Too far away from hoop!"; threshold unknown -> seed estimate 22 ft
  call: 0.1,              // estimate: s before the teammate lets it go
  returnMax: 2.2,         // adaptation: s the run waits for the return pass to arrive
  finishMax: 2.6,         // adaptation: s it waits for the finish to be judged
  category: 'protected',  // community: "the return pass is unblockable" -> no interception of any kind
  runTo: 3,               // adaptation: ft from the rim Emperor runs to while the ball comes back (a layup spot)
  runSpeed: 24,           // adaptation: ft/s of that cut
};

// ---------------------------------------------------------------- V off ball: Emperor's Reach, then Nutmeg
export const REACH = {
  cooldown: BASE_CD,      // community: 70 s
  ready: 0.15,            // estimate: s to settle into the stance
  dur: 7,                 // observed: activated 1:34 -> ended 1:41 (and 1:44 -> 1:51, 1:54 -> 2:00), +-1 s
  range: 6.5,             // unknown: ft - how far from Emperor a shot / dunk ball is caught. Provisional, small on
                          //   purpose: "do not capture every basketball anywhere" (directive 5.10)
  z1: 13,                 // adaptation: ft - top of the catch volume (a raised arm's reach plus a little)
  lookCone: 1.05,         // estimate: rad - official toast "Blocks everything while looking at opponent with ball."
  kinds: ['shot', 'fade', 'layup', 'dunk'],   // community: "blocks and catches a shot or dunk"
  iframes: true,          // community: "Grants I-Frames" -> no stuns, knockbacks or ankle breaks during the stance
  nutmegWindow: 3.5,      // unknown: s Nutmeg stays on V after a catch
};
export const NUTMEG = {
  range: 9,               // adaptation: ft - the opponent he nutmegs must be this close and in front
  cone: 1.3,              // adaptation: rad
  acquireWindow: 0.3,     // adaptation (directive 09 §16.3): a press before the opponent is in front waits this long
  low: 0.1,               // estimate: s - the ball lowered
  slip: 0.32,             // estimate: s through the legs and past
  speed: 26,              // estimate: ft/s -> ~8 ft: observed "about 2-3 body lengths" (1:58-2:04)
  past: 3,                // adaptation: ft beyond the defender he ends
  recover: 0.15,          // estimate
  victimStun: 0.5,        // adaptation: s the defender is turned around (a nutmeg leaves him facing nothing)
};

// ---------------------------------------------------------------- the Awakening: King Of The Court
export const AWAKEN = {
  name: 'KING OF THE COURT', // community (rg)
  dur: 30,                // unknown: the engine default (balance.js AWAKEN.dur); research estimate for Vol II ~45 s
  requiresBall: true,     // official toast "Must have ball to awaken!" (4:54)
};

// B off ball: Emperor's Defense (once per Awakening; sphere or paint variant, decided at activation)
export const DEFENSE = {
  uses: 1,                // community: every awakened move is one use
  // sphere: transparent, blocks the TARGET's shots and passes inside its area (community; observed red flash + the
  // opponent's screen greyscale 6:02-6:10). Spatial relationship unknown: we anchor it where the target stood at
  // activation (adaptation) - an explicit area he can leave.
  range: 24,              // adaptation: ft - the target must be this close to Emperor
  radius: 9,              // unknown: ft (provisional)
  height: 12,             // adaptation: ft - the shell's top
  dur: 6,                 // unknown: s (provisional; the observed grey lasted ~8 s of edited footage)
  // paint: an opponent in Emperor's paint with the ball -> stopped, a guaranteed steal, then Nutmeg (observed 5:30-5:52)
  paintDepth: 19,         // adaptation: ft from the baseline-side rim line (the 16 ft lane + the rim's offset)
  paintHalfW: 8,          // adaptation: ft (the lane is 16 ft wide)
  paintRange: 14,         // adaptation: ft from Emperor to the driver
  step: 0.18,             // estimate: s - Emperor steps into the decisive spot
  victimStun: 0.9,        // adaptation: s the driver is stopped
  nutmegWindow: 3.5,      // unknown: s Nutmeg stays on V after the steal
};

// B on ball: the ultimate "Emperor." (once per Awakening)
export const ULT = {
  uses: 1,                // community
  front: 16,              // official toast "Someone must be infront of you!": ft (estimate)
  frontCone: 1.2,         // estimate: rad
  hoopRange: 34,          // official toast "Too far away from hoop!": threshold unknown (estimate: past the arc)
  maxDefenders: 3,        // community: "breaks past three defenders"
  pickRange: 34,          // adaptation: ft - who can be pulled into the sequence
  victimDown: 1.8,        // adaptation: s each beaten defender stays down on the old path (finite: never left stuck)
  points: 'start',        // observed 17 -> 20 at 6:38 (a three): the basket counts from where the sequence began
                          //   ('start', adaptation) or from the release spot ('release')
  maxRun: 9,              // adaptation: s the run may last (the sequence is ~3-5 s of sim time; a guard)
  flightMax: 2.5,         // adaptation
};

// ---------------------------------------------------------------- the Zone: Emperor Vision
export const VISION = {
  dur: 32,                // unknown for this zone; the zone-wide observed duration (parity meters.zone.dur, AJsu)
  missChance: 0.25,       // official (dev 2025) + community (rg)
  radius: 12,             // unknown ("nearby"; caption "if a player shoots and u near him"); seed suggestion 12 ft
  appliesTo: ['shot'],    // community (rg 2026): "normal shots". The dev (2025) also said dunks: add 'layup', 'dunk'
  extraDribble: 1,        // official (dev 2025): 3 -> 4
  ankleImmune: true,      // official (dev 2025): "impossible to be ankle broken" (ankle causes only; stuns still land)
  teamDribbleSpeed: 1.15, // community (rg) + caption 7:18; the size is ours (seed suggestion x1.15, estimate)
  caption: 'THEY SHALL FEAR YOU.',   // observed (7:56-8:00) on the Emperor's screen
  oppCaption: 'FEAR THE EMPEROR',    // community: the opponent's screen
  nudge: 3.2,             // adaptation (old path only): ft/s of sideways speed given to a ball Vision makes miss
};

// ---------------------------------------------------------------- the play layer (?play=1) windows
export const PLAY = {
  dribble: {
    // the backward evasive dribble IS the universal evasive dribble (play.dribble.evade, free: no charge), so its
    // dribble frames protect the ball (a steal into it ankle-breaks the stealer)
    protect: [],
  },
  drive: {
    // the drive carries the ball palmed (play.move.dash); a body moving like that can't be poked (ordinary steals)
    protect: [[PROT.STEAL, PROT_KIND.IFRAME, 'feint'], [PROT.STEAL, PROT_KIND.IFRAME, 'cut'], [PROT.STEAL, PROT_KIND.IFRAME, 'drive']],
  },
  // the slip through the legs: [category, kind, phase] windows on the slot (play/actions.js)
  nutmeg: { protect: [[PROT.STEAL, PROT_KIND.IFRAME, 'low'], [PROT.STEAL, PROT_KIND.IFRAME, 'slip'], [PROT.STEAL_ABILITY, PROT_KIND.IFRAME, 'slip']] },
  ult: { prio: 3 },
};

// ---------------------------------------------------------------- dev forces (layer.dev.force)
export const FORCE = { driveSide: 'emperor.drive.side', vision: 'emperor.vision.roll' };

// ---------------------------------------------------------------- copy metadata (directive 08 s.6.4; decided here)
export const COPY = {
  'emperor.dribble': { ok: true, followups: 'none', why: 'the ankle-break dribble works alone; no source shows a copy carrying the Drive / Fade chain, so the next stages are withheld' },
  'emperor.ultimatePass': { ok: true, followups: 'none', why: 'the empowered pass and its Zone gain work alone; the C / V conversion (Forced Shot, Ultimate Layup) rewrites Emperor\'s own slots and is withheld' },
  'emperor.reach': { ok: true, followups: 'none', why: 'the stance works on any wearer; Nutmeg (its follow-up) is withheld' },
  'emperor.defense': { ok: true, followups: 'none', why: 'awakened, one use (100% Copy pool); the paint steal\'s Nutmeg is withheld' },
  'emperor.emperor': { ok: true, followups: 'none', why: 'awakened, one use; the sequence works on any wearer with the ball' },
};
