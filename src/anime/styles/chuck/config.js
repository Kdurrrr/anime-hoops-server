// CHUCK - every number of the Style in one place (request 11 §10; docs/anime/chuck.md). Units: feet, seconds (sim
// time), ft/s, radians. Each value carries one evidence tag (STYLES3-PLAN "Ground rules"):
//   official    the game showed it as text                     observed   frames / narration looked at (research file)
//   community   a wiki / guide (rblxguide chuck, wiki edited 2026-07-14)   estimate   a derivation (method given)
//   unknown     no source settles it: a provisional placeholder           adaptation an original top-down choice
// Evidence: docs/research/bbz-styles4-chuck.md. Reference: rblxguide (Fandom wiki copy, edited 2026-07-14): C Heat
// Check 40 s, V Dribble King 50 s (50% losing version), Awakening THE WORST EGOIST (G, no extra condition) -> B Let Me
// Cook! (one use, 50% losing version, defender in front, opponent's half). No Zone.
// Scale: a sprint is 15 ft/s, a body ~2 ft across, the arc 23.75 ft, parity shoot.range.max 28 ft.
import { PROT, PROT_KIND } from '../../play/contracts.js';

export const ID = 'chuck';

// ---------------------------------------------------------------- identity (request §10 "Proposed visual palette")
export const PALETTE = {
  main: '#FF8A1F',        // adaptation: warm orange (request; the reference ball glow is green - observed, research §2)
  gold: '#FFC83A',        // adaptation: golden yellow
  white: '#FFF6E0',       // adaptation: white highlight
  core: '#FFFDF4',        // adaptation: the hottest core
  brown: '#5A2410',       // adaptation: dark reddish-brown accent
  ember: '#C2401A',       // adaptation: the red edge of the orange
  ink: '#1C0A04',         // adaptation: the darkest shade (impact frames, the cinematic's darkness)
};

// ---------------------------------------------------------------- C: HEAT CHECK
export const HEAT = {
  cooldown: 40,           // community: 40 s (rblxguide)
  // the choreography (request §10 "Movement choreography"; observed DtMOXWilAh0 2:42-3:03: "jump back before
  // shooting", "always face the net when jumping back and shooting")
  gather: 0.1,            // adaptation: s the ball is lowered and the warm energy gathers (request VFX 0-100 ms)
  hop: 0.34,              // estimate: s of the backward hop (request 100-260 ms is the separation; ours lands too)
  stick: 0.06,            // adaptation: s before touchdown the push stops (he lands still, on two feet)
  land: 0.07,             // adaptation: s of the plant before the shot rises
  backDist: 6,            // estimate: ft of backward separation (the clip's jump back crosses ~3 body widths)
  // then the universal jump shot (its prep 0.2 s + release 0.35 s): release ~0.86 s after the press (observed ~1 s)
  // the range progression: a per-player value raised only by a confirmed make of a Heat Check shot
  range0: 28,             // estimate: ft from the rim - the first Heat Check reaches as far as any shot (parity
                          //   shoot.range.max); each make pushes the NEXT one past it
  step: 4,                // unknown: ft added per make ("each make extends the range of the next", community)
  maxStacks: 3,           // unknown: makes that count (request: "do not assume unlimited range") -> 40 ft at most
  resetOnMiss: true,      // adaptation: a Heat Check that misses (or is blocked) cools him off: back to range0
  resetOnStyle: true,     // adaptation: the counter lives on the ability's per-athlete record (a new Style / game clears it)
  assist: 0.35,           // adaptation: share of the miss chance the move forgives (the "dependable tool", community);
  assistStep: 0.05,       //   + this per stack (modest: the heat is visible, the shot stays a shot)
  tooFar: 'Too far away from hoop!',   // adaptation: the shared refusal text other Styles show for range
  margin: 1.2,            // adaptation: ft the hop stays inside the legal court
  follow: 3.2,            // adaptation: s the (freed) run follows the shot to its judgment (the progression)
};

// ---------------------------------------------------------------- V: DRIBBLE KING
export const KING = {
  cooldown: 50,           // community: 50 s (rblxguide)
  loseChance: 0.5,        // community: "a 50% chance to turn into the losing version" (rblxguide)
  stance: 0.14,           // adaptation: s of the exaggerated low stance
  crossA: 0.3,            // adaptation: s of the first half of the crossovers (both outcomes look the same here)
  crossB: 0.3,            // adaptation: s of the second half (the losing version fumbles as it starts: "halfway")
  burst: 0.24,            // adaptation: s of the separation burst (winning)
  recover: 0.2,           // adaptation: s back to ordinary dribbling
  crossDist: 1.3,         // adaptation: ft each crossover shifts the body (very fast: 4 in 0.6 s)
  burstDist: 5.5,         // adaptation: ft of the final separation
  knockR: 5,              // estimate: ft - the defender knocked down is the one in front within this
  knockCone: 0.95,        // adaptation: rad half-angle around the line to the rim
  fumbleSpeed: 9,         // adaptation: ft/s the escaping ball leaves at ("in the wrong direction", request)
  fumbleZ: 5.5,           // adaptation: ft/s up
  stun: 1.1,              // estimate: s Chuck is stunned after the fumble ("briefly stunned", community)
  noCatch: 0.6,           // adaptation: s his own hands are off the loose ball (no instant self-recovery)
};

// ---------------------------------------------------------------- Awakening: THE WORST EGOIST
export const AWAKEN = {
  name: 'THE WORST EGOIST',   // community (rblxguide)
  cine: 'chuck.worstEgoist',  // the live cinematic's id (live.js) and the room's hold name
  hold: 3.4,              // adaptation: s the room holds for it (= the live script's dur)
  requiresBall: false,    // community: "the wiki gives no extra condition for Chuck"
  dur: 60,                // unknown: as Ace / Thief (the framework's awakened window)
  endOnSpent: true,       // adaptation: the Awakening ends once Let Me Cook! is spent
  line: 'THE EGOIST THAT MISSES 50% OF THEIR SHOTS',   // community: the in-game blurb as quoted (the caption)
};

// ---------------------------------------------------------------- B (awakened): LET ME COOK!
export const COOK = {
  uses: 1,                // community: "One use"
  loseChance: 0.5,        // community: "50% chance variant"
  needFront: 'Need a defender in front!',     // adaptation (community: "needs a defender in front")
  needHalf: "Must be on the opponent's half!",  // adaptation (community: "opponent's half")
  front: 9,               // estimate: ft - the defender in front (a guarding distance)
  cone: 1.0,              // adaptation: rad half-angle
  lock: 0.25,             // adaptation: s the defender is caught in the lock
  // winning: six fast distinct crossovers, the defender gives up, a step back into a sure shot
  winBeats: [0.17, 0.16, 0.15, 0.14, 0.13, 0.13],          // adaptation: s each (accelerating)
  winMoves: [[0, -1.1], [0.15, 1.6], [0, -1.2], [-0.4, 0.9], [0.2, -1.4], [0.3, 1.1]],   // adaptation: [forward, right] ft
  giveUp: 0.3,            // adaptation: s the defender folds (he goes down: an ability ankle break)
  stepBack: 0.28,         // adaptation: s of the step back into space
  stepBackDist: 4.5,      // adaptation: ft
  // losing: four slow awkward beats, a poor release, the ball off the front iron back onto his head; he keeps it.
  // The losing timeline fills exactly the winning one's (six beats + giveUp + stepBack = 1.46 s): beats + windup
  loseBeats: [0.32, 0.34, 0.3, 0.32],                      // adaptation: s each (slow; 1.28 s + windup 0.18 = 1.46 s)
  loseMoves: [[0, -0.5], [-0.2, 0.4], [0.1, -0.3], [-0.3, 0.2]],
  windup: 0.18,           // adaptation: s before the release
  relZ: 7.2,              // adaptation: ft - the release height above his feet
  // the made shot: the flight time by distance (play/shoot flightTime) x this
  flightK: 0.92,          // adaptation
  flightMax: 2.6,         // adaptation: s the move waits for the judge
  // the brick: to a point short of the front iron, then back onto his head
  brickShort: 1.25,       // adaptation: ft short of the rim centre (outside RIM_R 0.75: it never drops in)
  brickRedirect: 1.4,     // adaptation: ft from that point where the ball "hits the iron" and comes back
  backTau: 0.8,           // adaptation: s of the bounce back to his head
  headZ: 6.4,             // adaptation: ft - where the ball comes down on him
  catchR: 1.8,            // adaptation: ft - within this of his head the ball is his again ('rebound')
  backMax: 3.2,           // adaptation: s the move waits for the ball to come back before letting it go loose
  bonk: 0.35,             // adaptation: s he staggers after the ball lands on him (no injury imagery)
};

// ---------------------------------------------------------------- the play layer: protection windows per phase
const steal = (kind, phase) => [[PROT.STEAL, kind, phase], [PROT.STEAL_ABILITY, kind, phase]];
export const PLAY = {
  // Dribble King: dribble frames through the stance and the crossovers (the same for both outcomes: nothing gives the
  // roll away before the fumble), i-frames in the burst
  kingProtect: [...steal(PROT_KIND.DRIBBLE, 'stance'), ...steal(PROT_KIND.DRIBBLE, 'crossA'), ...steal(PROT_KIND.DRIBBLE, 'crossB'), ...steal(PROT_KIND.IFRAME, 'burst')],
  // Heat Check: nothing protects the hop (a steal can still take it), the shot is the universal (blockable) jump shot
  heatProtect: [],
};

// ---------------------------------------------------------------- dev forces / rng streams / status ids
export const FORCE = { king: 'chuck.dribbleKing.roll', cook: 'chuck.letMeCook.roll' };
export const RNG = { king: 'chuck.dribbleKing.roll', cook: 'chuck.letMeCook.roll', fumble: 'chuck.fumble' };
export const STATUS = { heatShot: 'chuck.heat.shot', heat: 'chuck.heat', cookLock: 'chuck.letMeCook.lock', stun: 'chuck.fumble.stun' };
