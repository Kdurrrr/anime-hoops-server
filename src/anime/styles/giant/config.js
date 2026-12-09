// GIANT - every number of the Style in one place (directive 08 s.7; docs/anime/giant.md). Units: feet, seconds (sim
// time), ft/s, radians. Each value carries one evidence tag (directive 08 s.2; research docs/research/bbz-styles-vol2.md
// s.5 and the parity seed bbz-styles-vol2-parity-seed.md "GIANT"):
//   official    the developer said it (2025 dev showcase 45XWB5nK3y4 narration) or the game showed it as text
//   observed    seen in footage by the research agent (clip + timestamp in the ledger)
//   community   the 2026 wiki / rblxguide (rg) and guides
//   estimate    derived (the method is in the comment)
//   unknown     no source: a provisional value, labelled, to replace when better evidence turns up
//   adaptation  an original top-down choice of ours (no B:Z equivalent, or a translation of a 3D effect)
// Scale: a body is ~2 ft across, the half court 47 x 50 ft, the 3-point arc 23.75 ft, a run 15 ft/s (parity move.run),
// the play layer's Space dunk reaches 14 ft from the rim (parity dunk.maxD), the layup 4 ft (layup.maxD).
import { PROT, PROT_KIND } from '../../play/contracts.js';

export const ID = 'giant';

// ---------------------------------------------------------------- identity
// The directive (s.7.2) proposes purple; the 2025 footage (research s.5.4, Post-Form 2:44-2:50, the awakening
// 3:21-3:43) shows red / pink / magenta. The lead decided (directive 08 brief to A06): the default is the FOOTAGE
// palette, purple kept as an option. PALETTE_ID picks the fx2 profile (fx/profiles2.js GIANT_PALETTES) and the HUD
// colours below. 'directive' = purple.
export const PALETTE_ID = 'footage2025';
export const PALETTES = {
  footage2025: { main: '#e0307a', deep: '#7a1240', light: '#ff9cc8', dark: '#2a0a1c', core: '#fff0f6', awaken: '#ff2f55', zone: '#ff9cc8', eye: '#ff2030' },   // observed (research s.5.2/5.4: red-pink whirlwind, red visor eyes, crimson / magenta floods)
  directive: { main: '#8b3dff', deep: '#47208e', light: '#bba0ff', dark: '#1e123b', core: '#f4e9ff', awaken: '#bba0ff', zone: '#bba0ff', eye: '#c8a0ff' },          // directive s.7.2 (proposed)
};
export const PALETTE = { ...PALETTES[PALETTE_ID], dust: '#b8a68a', dust2: '#7d6d58' };   // dust: the anime arena floor (fx2 GIANT_CONFIG.dust)

// ---------------------------------------------------------------- the controlled displacement system (s.7.3)
// Every way GIANT moves another body, with explicit eligibility and duration (displace.js). Nobody is launched by
// physics: each is a scripted path (engine.blink per substep: it collides with the arena and carries a held ball),
// clamped inside the legal court and ended on a spot no other body stands on (minSep). Causes are the immunity
// causes (play/contracts.js CAUSE): an athlete immune to the cause is not displaced.
export const DISPLACE = {
  minSep: 2.2,            // adaptation: ft between the end spots of two bodies (a body is ~2 ft across)
  margin: 1.2,            // adaptation: ft inside the legal court edge
  kinds: {
    // a body held in contact and walked back by the post-up: as long as the move (Post-Form's push); keeps control
    // (he may jump: the escape) but his position follows GIANT's
    pushback:  { cause: 'knockback', control: true, slow: 0.25 },                       // adaptation (s.7.3 "controlled pushback")
    // a short shove: slides `dist` ft over `slide` s, then staggers (no control) for `stagger` s
    knockback: { cause: 'knockback', dist: 3, slide: 0.18, stagger: 0.7 },              // adaptation (numbers ours; s.7.3 "short knockback")
    // knocked off the feet (B:Z "ragdolls"): a short slide, then down; dur = down + get-up
    ragdoll:   { cause: 'knockback', dist: 1.6, slide: 0.15, dur: 1.2 },                // community "ragdolls opponents" (rg); dur unknown (seed suggests 1.2)
    // moved by a cinematic (Contact Dunk's pull, Nothing Against Me's pin): no control for its length, then released
    cine:      { cause: 'cine', slide: 0.22 },                                          // community "teleports the nearest opponent to Giant" (rg); time adaptation
    // GIANT never ankle-breaks (that is the dribblers' reaction) and ordinary collision is the engine's own: listed so
    // the table is complete (s.7.3 asks to distinguish them)
    ankle:     null,
    collision: null,
  },
};

// ---------------------------------------------------------------- C: Post-Form (on ball, with a defender)
export const POST = {
  cooldown: 70,           // community (rg giant)
  range: 7,               // estimate: ft to the defender it engages ("close-range power move against a defender", rg)
  acquireWindow: 0.3,     // adaptation (directive 09 §16.3): a press with no defender in range yet waits this long for one
  engage: 0.25,           // estimate: s - the back turns into the defender (the dev demo's activation burst is 0.8-1.0 s
                          //   of VFX, observed 2:44.3-2:45.1; play resumes under it)
  push: 2.0,              // official: "push him back for two seconds" (dev 2025)
  speed: 3.2,             // estimate: ft/s backing down (6.4 ft over the push: a post-up, not a dash)
  sep: 2.4,               // adaptation: ft body to body during the push (in contact)
  recover: 0.15,          // adaptation
  // the follow-up in C during the push (official: "your C move will change to either post dunk or post hook, which
  // depends on where you are on the court")
  dunkR: 6,               // official "super close or under the rim"; the number is an estimate (seed: 6 ft)
  hookR: 14,              // estimate: beyond this the hook gives way to the step-back (= parity dunk.maxD)
  stepAway: -0.5,         // adaptation: the stick pointed away from the rim (cos below this) picks the step-back
                          //   outside dunk range. The step-back's trigger is UNKNOWN (research s.5.2): we chose
                          //   "beyond hook range, or the stick away from the rim", deterministic, never random.
  // protection: i-frames against steals while engaged (community "i-frames" (rg); length = the push, estimate)
  protect: [[PROT.STEAL, PROT_KIND.IFRAME, 'engage'], [PROT.STEAL, PROT_KIND.IFRAME, 'push'], [PROT.STEAL_ABILITY, PROT_KIND.IFRAME, 'push']],
  // the jump escape: the directive asks for it if the reference supports it; research found NO evidence
  // (research s.5.2, unknown). Our judgement: ON, so not every post-up is inescapable - one jump that leaves the floor
  // inside the timing window breaks the engagement (too early or too late does nothing). Off: false.
  escape: { on: true, from: 0.5, to: 1.5 },   // unknown -> adaptation (s from the start of the push)
};
export const POST_DUNK = {
  shove: 0.16,            // adaptation: s - the defender is displaced (knockback, sideways and back) before the takeoff
  rise: 1.1,              // adaptation: s the run waits for the dunk to finish (the universal dunk: gather 0.15 + rise
                          //   0.45 + finish 0.15)
};
export const POST_HOOK = {
  windup: 0.32,           // adaptation: s - plant, rotate the torso, the arm extends away from the defender
  follow: 0.3,            // adaptation
  relZ: 9.6,              // adaptation: ft - the release point above the floor (a hook is released high, arm extended)
  relSide: 1.3,           // adaptation: ft the release point sits off the body, away from the defender
  arc: 1.4,               // adaptation: the flight time vs a jump shot's at that distance (a higher, softer arc)
  odds: [[6, 0.78], [10, 0.66], [14, 0.54], [20, 0.38]],   // estimate: make chance by distance (ft), the universal
                          //   jump shot's band shape (parity shoot.make) slightly better close in (a protected hook)
};
export const POST_STEP = {
  back: 0.3,              // adaptation: s of the step back
  speed: 15,              // adaptation: ft/s (~4.5 ft of separation: "a powerful player suddenly disengaging")
  plant: 0.08,            // adaptation: s - the heavy foot plant before the shot
  shot: 1.2,              // adaptation: s the run waits for the shot to go
};

// ---------------------------------------------------------------- V on ball: Charge
export const CHARGE = {
  cooldown: 45,           // community (rg)
  lower: 0.14,            // adaptation: s - the stance lowers, the shoulder leans
  dash: 0.32,             // estimate: s of the dash ("short dash", rg)
  speed: 28,              // estimate: ft/s (~9 ft: about two body lengths past a defender)
  plant: 0.3,             // adaptation: s - the endpoint recovery (the plant ring)
  hitR: 1.8,              // adaptation: ft - centre to centre at which the moving body meets another (2 x ~0.9)
  look: 0.35,             // adaptation: ft looked ahead of the body every substep (the hit lands before contact)
  corridor: 0.5,          // adaptation: the hit must be ahead of the body's centre (cos of the angle off the path)
  protect: [[PROT.STEAL, PROT_KIND.IFRAME, 'lower'], [PROT.STEAL, PROT_KIND.IFRAME, 'dash'], [PROT.STEAL_ABILITY, PROT_KIND.IFRAME, 'dash']],   // community i-frames (rg)
};

// ---------------------------------------------------------------- V off ball: Snatch Block
export const SNATCH = {
  cooldown: 45,           // community (rg)
  lockRange: 16,          // unknown -> estimate: ft to the shooter it can lock onto as his shot starts
  // official "usable when someone else is shooting" (kept); a press a moment before the shot starts waits this long
  // for it and fires as it starts (directive 09 §16.3 acquisition window, the human press buffer)
  acquireWindow: 0.3,     // adaptation
  load: 0.1,              // estimate: s of the crouch (parity jump.load 0.1)
  air: 1.25,              // adaptation: s the jump may last at most (the body lands by itself sooner; was 0.95 - the user's 4.6 ft apex flies ~1.07 s, and a move cut off in the air stalled 1v1 games: qa.pairings1v1)
  land: 0.25,             // adaptation: s of the landing
  // the user's tuning (2026-12-06): "make the snatch just higher and clear a bigger area; while in air he can snatch
  // anything near like passes and shots; he can do it whenever"
  apex: 4.6,              // adaptation (the user's request): higher (was 3.2 ft; the universal jump's apex is ~2 ft)
  reach: 11.6,            // adaptation (the user's request): ft above his feet the hands reach (at the apex 16.2 ft, well over a rim)
  z0: 2.5,                // adaptation: ft above his feet where the catch volume starts
  r: 5.0,                 // adaptation (the user's request): a bigger area (was 3.2 ft, the ordinary block's 3 ft with a longer arm)
  anytime: true,          // adaptation (the user's request): no shot needed to jump (was official "usable when someone else is shooting")
  grabPasses: true,       // adaptation (the user's request): an opponent's pass in the air inside the volume is snatched (an interception)
  grabLoose: true,        // adaptation (the user's request): a loose ball inside the volume is snatched too
  aimR: 16,               // adaptation: ft - with no shooter to lock onto, he jumps toward a ball in the air this close
  lunge: 15,              // estimate: ft/s at most toward the ball's predicted point
  activeFrom: 0.05,       // adaptation: s after takeoff the hands are up
  kinds: ['shot', 'fade', 'layup', 'dunk'],   // official: "This also works with dunks and layups"
};

// ---------------------------------------------------------------- the Awakening (needs the ball)
export const AWAKEN = {
  dur: 45,                // estimate: research s.7.7 (~45 s from one 2025 awakening bar; Giant's own is unknown)
  cine: 3.8,              // adaptation: s of the cinematic (directive s.7.10: about 3-4 s)
};

// ---------------------------------------------------------------- awakened C: Nothing Against Me (one use)
export const NAM = {
  uses: 1,                // community (rg)
  range: 8,               // estimate: ft to the defender it overpowers
  maxRim: 24,             // estimate: ft from the rim it may start (the defender is driven back to the rim)
  engage: 0.3,            // adaptation
  speed: 18,              // adaptation: ft/s driving the defender back (the "domination")
  toRim: 3.2,             // adaptation: ft from the rim the drive ends (where the dunk starts)
  dominateMax: 1.1,       // adaptation: s at most
  dunk: 1.0,              // adaptation: s the run waits for the dunk
  pin: 1.6,               // adaptation: s the defender stays pinned under the hoop (community "flattened against the hoop")
};

// ---------------------------------------------------------------- awakened B: Contact Dunk (two uses)
export const CONTACT = {
  uses: 2,                // community: "Usable twice per awakening" (rg)
  cooldown: 2.5,          // adaptation: s between the two uses (a breath; never restores a use)
  pullRange: 40,          // community "the nearest opponent" (rg): any distance on the floor; ours: 40 ft
  maxRim: 14,             // estimate: ft from the rim it may start (= the Space dunk's range, parity dunk.maxD)
  acquire: 0.18,          // adaptation: s - turn toward him, the targeting pulse
  pull: 0.22,             // adaptation: s - his controlled reposition in front of GIANT
  front: 2.4,             // adaptation: ft in front of GIANT (toward the rim) he is put
  dunk: 1.0,              // adaptation: s the run waits for the dunk
  down: 1.0,              // adaptation: s the victim is down after the slam ("dunked on")
};

// ---------------------------------------------------------------- Zone: POSTERIZER
export const ZONE = {
  dur: 20,                // unknown: the framework default (balance ZONE.dur)
  speed: 1.1,             // community "increased speed boost in the 2-point area", later "reduced"; size unknown,
                          //   seed suggests x1.1 (estimate)
  dunkGuard: 1.0,         // adaptation: s the ordinary-block immunity stays open from a dunk's start
};

// ---------------------------------------------------------------- the play layer (?play=1)
export const PLAY = {
  posterizer: { by: 'ordinary' },   // community "dunks UNBLOCKABLE": ordinary blocks; ability volumes (LOCK's
                                    //   UNBREAKABLE dunk volume, Emperor's Reach, Snatch) still count (s.7.13)
  contactDunk: { by: 'ordinary' },  // adaptation: the victim is held; ordinary blocks can't stop it, ability ones can
  nam: { by: 'all' },               // adaptation: a cinematic finish - nothing blocks it (official: "a dunk on someone")
  reservePrio: { postForm: 1, contactDunk: 2, nam: 3 },   // adaptation: a higher prio never preempts (preempt off)
};

// ---------------------------------------------------------------- dev forces (layer.dev.force, DEV.on only)
export const FORCE = { variant: 'giant.post.variant' };
