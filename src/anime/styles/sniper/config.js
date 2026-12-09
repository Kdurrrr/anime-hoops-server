// SNIPER (Agent 05): every number of the Style, each with its source and unit.
//
// Sources: wiki = docs/research/anime-styles-wiki.md s.3 (RG-S, SK-REF, SK-GOLD, WS as cited there);
// video = docs/research/anime-styles-video.md "SNIPER"; directive = docs/requests/06-anime-styles.md s.7;
// invented = ours (the reason beside it). Times are SIM seconds unless marked real; distances are feet; angles degrees.
import { PROT, PROT_KIND } from '../../play/contracts.js';
const DEG = Math.PI / 180;

export const CFG = {
  // ------------------------------------------------------------ identity (wiki RG-S: Legendary, Shooting Guard, Offensive)
  rarity: 'legendary',                    // wiki
  // the passive: a shooter's hands. invented (the wiki lists no passive): small, so the abilities stay the point
  passive: {
    'shotSkill.three': { add: 0.04 },     // invented (0..1 skill)
    'shotSkill.deep': { add: 0.05 },      // invented (0..1 skill)
    shotRange: { mul: 1.05 },             // invented (x the athlete's comfortable range)
  },
  facingTol: 80 * DEG,                    // (rad) "while facing the hoop" (wiki); the tolerance is invented (directive:
                                          // "configurable"): wide enough that a dribbler squared-up-ish qualifies

  // ------------------------------------------------------------ Perfect Arc (C)
  arc: {
    cooldown: 40,                         // (s) wiki RG-S
    cooldownAwake: 20,                    // (s) wiki SK-REF "reduced cooldowns" in the Awakening; the amount (x0.5) is invented
    minDist: 8,                           // (ft) invented: inside 8 ft the engine's own finishes (layups, dunks) take over;
                                          // the wiki's "from anywhere on the opponent's half" is kept everywhere else
    aim: 0.16,                            // (s) the anticipation before the shot starts (invented: "silence before the release")
    arcDeg: 64,                           // (deg) invented: the highest launch the engine allows (calibration.js CAL.launch.max);
                                          // the video's near-vertical ~3.25 s flight needs more (a request to the lead)
    followT: 0.95,                        // (s) the held follow-through (invented; directive "exaggerated follow-through")
    masteryStep: 0.08,                    // (x) each make speeds the next one up by 8% (directive: 2nd 8%, 3rd 16%, 4th 24%)
    masteryCap: 0.28,                     // (x) capped (directive "~24-30%, capped"; SK-REF: "up to a set cap", value not given)
    awakeSpeed: 0.2,                      // (x) a further 20% quicker while awakened (wiki SK-REF "increased speed"; amount invented)
    timingMin: 0.45,                      // (frac of the rise) a sped-up release never goes earlier than this (invented; planShot's own floor)
    watch: 12,                            // (s) longest a Perfect Arc is followed to its result (invented; the world judges by 6 s)
  },

  // ------------------------------------------------------------ Quick Release (V)
  quick: {
    cooldown: 50,                         // (s) wiki RG-S
    cooldownAwake: 25,                    // (s) wiki SK-REF "reduced cooldowns"; x0.5 invented
    minDist: 7,                           // (ft) invented (as Perfect Arc: the rim is the engine's finishing game)
    snap: 0.05,                           // (s) the reticle snap before the motion (invented: "sudden")
    // the release motion, set on the engine's own shot plan (invented to reach the directive's 60-150 ms preparation):
    gatherT: 0.03,                        // (s) gather (a normal jumper: ~0.1)
    loadT: 0.06,                          // (s) jump load (normal ~0.12-0.2)
    timingFrac: 0.32,                     // (frac of the rise) let go early on the way up (normal ~0.82-0.99)
    extT: 0.045,                          // (s) the arm's push (normal 0.05-0.13)
    awakeSpeed: 0.25,                     // (x) awakened: 25% quicker again (wiki SK-REF "increased speed"; amount invented)
  },

  // ------------------------------------------------------------ Awakening: TOTAL STAR ALIGNMENT (G)
  awaken: {
    dur: 30,                              // (s) invented (= balance AWAKEN.dur; the wiki gives no duration)
    cineDur: 3.9,                         // (real s) invented: the video's ~9 s cutscene kept to the brief's 3-5 s, same beats
  },

  // ------------------------------------------------------------ Full Court (B, awakened, one use)
  full: {
    uses: 1,                              // wiki RG-S "one use"
    gather: 0.6,                          // (s) the glasses-adjusting turn before the release (wiki: the turn; video: the ball
                                          // catches flame ~1 s before the release; ours shorter, invented)
    min1v1: 33,                           // (ft) invented: the 1v1 is a half court (the other half is out), so "your own half"
                                          // becomes the deep band near the half-court line (41.75 ft from the rim)
    arcDeg: 64,                           // (deg) the highest launch the engine allows (invented, as Perfect Arc)
  },

  // ------------------------------------------------------------ chemical reaction: STAR RELAY (Sniper x All, team modes)
  relay: {
    call: 1.0,                            // (s) the call window: the teammate has this long to throw (invented)
    flight: 1.2,                          // (s) the longest the pass may fly after the call (invented)
    cooldown: 2,                          // (s) invented: a call nobody answered can be made again after this
    jumpLead: 0.45,                       // (s) jump this long before the ball arrives: the jump's load ~0.15 + the rise ~0.3 (invented)
    catchGrace: 0.3,                      // (s) a catch this soon after landing still fires (invented)
    passStyle: 'hard',                    // a rope (invented: the directive's "thin emerald pass trail")
    passZ: 6.4,                           // (ft) the pass aimed at the leaping Sniper's chest (invented; engine default 4.2)
    shotWindow: 0.5,                      // (s) the STAR SHOT follow-up's window (it is fired at once on the catch)
    tPref: 0.05,                          // (s) the star shot leaves the hands this soon after the catch (WS: "super fast 3")
    extT: 0.045,                          // (s) its arm push (invented)
  },

  // ------------------------------------------------------------ Zones
  limitless: {
    dur: 20,                              // (s) invented (= balance ZONE.dur; the wiki gives none)
    // wiki RG-LIM: "greatly improved aim assist, shots from further distance (center circle edge to a step behind the
    // throw-in line)" - ~36-40 ft. All amounts invented to reach that through the accuracy and range mechanics:
    caps: {
      shotRange: { mul: 1.45 },           // (x) range 31 ft -> ~45 ft: the range term starts past ~36 ft
      shotVmax: { mul: 1.3 },             // (x) the arms reach that far without a heave
      'shotSkill.mid': { add: 0.15 },     // (0..1)
      'shotSkill.three': { add: 0.15 },   // (0..1)
      'shotSkill.deep': { add: 0.2 },     // (0..1)
      shotComp: { add: 0.25 },            // (0..1) "aim assist": the release compensates for the body's motion
      shotBalance: { add: 0.2 },          // (0..1) and for being off balance
    },
  },
  quickDraw: {
    dur: 20,                              // (s) invented (= balance ZONE.dur)
    // wiki RG-QD: "slight aim-assist, shots release quicker and the ball moves faster"; ~2x release speed
    caps: {
      shotPrep: { mul: 0.6 },             // (x) the gather-to-release scale (balance STACK_CAPS floor 0.6)
      loadTime: { mul: 0.6 },             // (x) the jump load (STACK_CAPS floor 0.6)
      'shotSkill.mid': { add: 0.05 },     // (0..1) slight aim assist (invented amount)
      'shotSkill.three': { add: 0.05 },   // (0..1)
      shotComp: { add: 0.08 },            // (0..1)
    },
    timingK: 0.55,                        // (x) the release comes earlier in the rise (invented: with the caps ~2x quicker)
    extK: 0.6,                            // (x) a shorter arm push (invented)
    flatterDeg: 5,                        // (deg) a flatter, faster ball (wiki "the ball moves faster"; amount invented)
  },
};

// ------------------------------------------------------------ the play layer (directive 07 §21.3, §22; play.js)
// Only with the play layer on. The phases of a Sniper shot in the action slot: aim (the ability's anticipation, held
// open until it resolves; aimHold is only the ceiling) -> prep (on the floor) -> rise (takeoff to release) -> follow.
// 'parity' = the universal shot's own value (parity shoot.prep / shoot.release / shoot.follow, with the athlete's pp.*
// caps: QUICK DRAW speeds these up too). prep and rise are multiplied by the shot's speed-up (mastery, Awakening).
// protect: [category, kind, phase] windows (play/contracts.js PROT, PROT_KIND). blockable: the phases whose held ball a
// block volume can touch; blockFlight: s after the release the free ball still can. No kind is unblockable.
CFG.play = {
  aimHold: 2,                           // (s) ceiling of the anticipation phase (the ability's own aim / snap / turn ends it)
  arc: {
    prep: 'parity', rise: 'parity',     // the universal shot's motion (eekyMZ 3:44.9-3:45.6, play-shoot.md), sped up by mastery
    follow: 0.95,                       // (s) = arc.followT: the held follow-through (invented, as the old path)
    flightT: 3.25,                      // (s) video ("near-vertical, ~3.25 s"): the play launch has no 64 deg cap
    blockable: ['rise'],                // the held ball from takeoff to release (universal shoot.blockFrom 'rise', community)
    blockFlight: 0.25,                  // (s) invented: just off the fingertips it is still reachable; then it is far above
    protect: [],                        // none: guaranteed, never protected (directive §21.3 "do not make every shot unstoppable")
  },
  quick: {
    prep: 0.04, rise: 0.08,             // (s) invented: 0.05 snap + 0.04 + 0.08 = a 170 ms release (directive 60-150 ms prep)
    follow: 0.3,                        // (s) invented
    flightK: 0.85,                      // (x) of the universal flight time (play shoot.flight): flatter, quicker (invented)
    blockable: ['rise'],                // blockable, but the rise is only 80 ms (the counterplay: be in the air already)
    blockFlight: 0,
    protect: [],
  },
  full: {
    prep: 0.15, rise: 'parity',         // (s) invented: the flame catches, then the universal rise
    follow: 0.6,                        // (s) invented
    flightT: 3.4,                       // (s) invented: a touch longer than Perfect Arc from 50-80 ft
    fullCourt: true,                    // the 1v1's other-half-is-out rule lifted while it flies (as the old path)
    blockable: ['rise'],                // directive §22: "protected during one phase and blockable during another"
    blockFlight: 0.25,                  // (s) invented
    protect: [                          // the turn and the flame (invented: the awakened ultimate's anticipation can't be
      [PROT.BLOCK, PROT_KIND.IFRAME, 'aim'], [PROT.BLOCK_ABILITY, PROT_KIND.IFRAME, 'aim'],   // swatted or poked)
      [PROT.STEAL, PROT_KIND.IFRAME, 'aim'], [PROT.STEAL_ABILITY, PROT_KIND.IFRAME, 'aim'],
      [PROT.BLOCK, PROT_KIND.IFRAME, 'prep'], [PROT.BLOCK_ABILITY, PROT_KIND.IFRAME, 'prep'],
      [PROT.STEAL, PROT_KIND.IFRAME, 'prep'], [PROT.STEAL_ABILITY, PROT_KIND.IFRAME, 'prep'],
    ],
  },
  star: {
    prep: 0, rise: 0.05,                // (s) = relay.tPref: caught in the air, gone at once (WS "super fast 3")
    follow: 0.3,                        // (s) invented
    air: false,                         // already in the air (the leap): no takeoff
    flightK: 1,
    blockable: ['rise'],                // a defender who jumped with him can still get it
    blockFlight: 0.15,                  // (s) invented
    protect: [],
  },
};
// the Zones on the universal shot's parity keys (pp.* caps, only in play mode; parity/shoot.js). LIMITLESS: wiki
// RG-LIM "from the center circle edge to a step behind the throw-in line" (~36-40 ft), "greatly improved aim assist";
// QUICK DRAW: wiki RG-QD "~2x the release speed, slight aim assist". Amounts invented to reach those.
CFG.limitless.pp = {
  'pp.shoot.range.max': { mul: 1.45 },  // (x) 28 -> 40.6 ft: the edge moves, it is not a global buff (play-shoot.md)
  'pp.shoot.make.deep': { add: 0.25 },  // (frac) odds at the new edge 0.6 -> 0.85
  'pp.shoot.aimAssist': { add: 0.5 },   // (frac) half the aim error forgiven
  'pp.shoot.aimBox': { mul: 1.5 },      // (x) 3 -> 4.5 ft
};
CFG.quickDraw.pp = {
  'pp.shoot.prep': { mul: 0.5 },        // (x) 0.2 -> 0.1 s (ACT.SHOOT's prep never goes under shoot.tapMax)
  'pp.shoot.release': { mul: 0.5 },     // (x) the rise 0.35 -> 0.175 s: ~2x the release speed
  'pp.shoot.aimAssist': { add: 0.15 },  // (frac) slight aim assist
};

// the Style's palette (video research + directive 7)
export const PAL = {
  emerald: '#36e78c', mint: '#a1ffdc', white: '#f4fff9', forest: '#0c553d', teal: '#092e36', paleGold: '#e8e3a0',   // directive
  gold: '#f2c24a', glint: '#fff4c0', trail: '#3cff5a', rim: '#a0d8ff', flame: '#40e040', flameY: '#e8f040', red: '#ff5050',   // video
  ink: '#05090a',
};
