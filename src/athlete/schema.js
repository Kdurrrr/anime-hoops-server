// The attribute registry. EVERYTHING here is provisional until the official statistics index is
// provided: names, groups, scales, defaults and ranges can all change without touching the systems
// that consume them (they read derived capabilities, never raw attributes).
//
// kinds:
//   rating  - a skill/ability on the scale given by `range` (0-99 for now)
//   length  - a body measurement (inches)
//   mass    - pounds
//   ratio   - a proportion (dimensionless)
//   time    - milliseconds (lower = quicker)
//   side    - 'R' / 'L' (1 / -1 accepted)
//   style   - a preference, -1..1 (or 0..1): HOW the athlete likes to do things, not how well
//   map     - a free map (e.g. favoured moves -> weight)
// `auto` gives a default computed from other attributes (e.g. wingspan defaults to ~height).
// The baseline gray athlete is exactly these defaults; it reproduces the pre-attribute tuning.

const R = [0, 99];
const rating = (group, def, desc, extra = {}) => ({ group, kind: 'rating', range: R, default: def, desc, ...extra });

export const SCHEMA = {
  // ------------------------------------------------------------ physical measurements
  heightIn: { group: 'measurements', kind: 'length', unit: 'in', range: [54, 92], default: 78, desc: 'standing height' },
  weightLb: { group: 'measurements', kind: 'mass', unit: 'lb', range: [90, 360], default: 205, desc: 'body weight' },
  wingspanIn: { group: 'measurements', kind: 'length', unit: 'in', range: [50, 100], auto: (A) => A.heightIn * 1.03, desc: 'fingertip to fingertip' },
  shoulderWidthIn: { group: 'measurements', kind: 'length', unit: 'in', range: [12, 26], auto: (A) => A.heightIn * 0.26, desc: 'shoulder to shoulder (joint centres)' },
  hipWidthIn: { group: 'measurements', kind: 'length', unit: 'in', range: [8, 18], auto: (A) => A.heightIn * 0.15, desc: 'hip joint to hip joint' },
  legRatio: { group: 'measurements', kind: 'ratio', range: [0.44, 0.6], default: 0.52, desc: 'hip height / height (long legs vs long torso)' },
  handSpanIn: { group: 'measurements', kind: 'length', unit: 'in', range: [6, 12], auto: (A) => A.heightIn * 0.117, desc: 'thumb to pinky, spread' },
  footLenIn: { group: 'measurements', kind: 'length', unit: 'in', range: [7, 15], auto: (A) => A.heightIn * 0.15, desc: 'foot length' },

  // ------------------------------------------------------------ athletic capabilities
  speed: rating('athletic', 60, 'top running speed'),
  accel: rating('athletic', 60, 'initial acceleration'),
  decel: rating('athletic', 60, 'braking / stopping power'),
  lateral: rating('athletic', 60, 'lateral quickness (cuts, slides)'),
  agility: rating('athletic', 60, 'turning, footwork, change of direction'),
  footSpeed: rating('athletic', 60, 'how quickly the feet turn over'),
  explosiveness: rating('athletic', 60, 'burst out of a plant / first step'),
  strength: rating('athletic', 60, 'resists contact, braking power'),
  vertical: rating('athletic', 60, 'jump height'),
  balance: rating('athletic', 60, 'stays upright, recovers from instability'),
  bodyControl: rating('athletic', 60, 'controls the body in awkward positions'),
  coordination: rating('athletic', 60, 'limb timing, smoothness of overlapping movements'),
  rotation: rating('athletic', 60, 'rotational control (spins, in the air)'),
  landing: rating('athletic', 60, 'absorbs landings'),
  stamina: rating('athletic', 60, 'general stamina: the default for every conditioning rating below that a profile leaves unset'),

  // ------------------------------------------------------------ conditioning (athlete/condition.js)
  // Separate from athleticism (speed, vertical, strength) and from basketball skill: a soccer player can
  // run all day and be hopeless with the ball; a sprinter can be fast and gassed in a minute. 60 = an
  // average NBA player. Unset ratings follow `stamina` (so old profiles keep their meaning).
  cardio: { ...rating('conditioning', 60, 'cardiovascular endurance: the pace that can be held for minutes (critical speed)'), auto: (A) => A.stamina },
  sprintEndurance: { ...rating('conditioning', 60, 'sprint endurance: the size of the immediate-energy store (how long a hard burst lasts)'), auto: (A) => A.stamina },
  repeatSprint: { ...rating('conditioning', 60, 'repeated sprint ability: how quickly the store refills between efforts'), auto: (A) => A.stamina },
  muscularEndurance: { ...rating('conditioning', 60, 'muscular endurance: how slowly legs, core and arms tire under repeated force'), auto: (A) => A.stamina },
  repeatJump: { ...rating('conditioning', 60, 'repeat jumping: how little each jump takes out of the legs'), auto: (A) => A.stamina },
  efficiency: rating('conditioning', 60, 'movement efficiency: the energy every movement costs (running economy, no wasted motion)'),
  sportFitness: { ...rating('conditioning', 60, 'basketball conditioning: how cheaply slides, cuts, stops, jumps and contact come (separate from general fitness)'), auto: (A) => A.stamina },
  recovery: { ...rating('conditioning', 60, 'recovery rate: how fast immediate energy and breathing come back'), auto: (A) => A.stamina },
  longRecovery: { ...rating('conditioning', 60, 'long-term recovery: how fast muscle fatigue and accumulated exhaustion fade'), auto: (A) => A.stamina },
  conditioning: { ...rating('conditioning', 60, 'athletic conditioning: how much total work before exhaustion accumulates'), auto: (A) => A.stamina },
  fatigueTolerance: rating('conditioning', 60, 'fatigue tolerance: how much being tired costs execution (shots, handles, footwork)'),
  energyIQ: rating('conditioning', 60, 'energy management: knows when effort pays and when to save it (AI pacing)'),
  bodyAwareness: rating('conditioning', 60, 'body awareness: recognises its own limits before hitting them'),
  pacing: rating('conditioning', 60, 'effort discipline: avoids exhausting itself for nothing'),
  mentalToughness: rating('conditioning', 60, 'mental toughness: competes through discomfort, resists mental fatigue'),
  competitiveness: rating('conditioning', 60, 'competitiveness: raises effort when the moment matters'),
  experience: rating('conditioning', 60, 'game experience: pacing, positioning, efficient habits (60 = an NBA regular)'),
  // effort personality: what they CHOOSE to spend (never what their body can do)
  motor: { group: 'conditioning', kind: 'style', range: [0, 1], default: 0.5, desc: 'work rate: coasts (0) <-> never stops moving, chases everything (1)' },
  reckless: { group: 'conditioning', kind: 'style', range: [0, 1], default: 0.15, desc: 'measured (0) <-> burns itself out for nothing: sprints everywhere, big dunks when gassed (1)' },
  motivation: { group: 'conditioning', kind: 'style', range: [-1, 1], default: 0.2, desc: "can't be bothered (-1) <-> eager, wants to be out there (+1)" },

  // ------------------------------------------------------------ ball handling
  ballHandle: rating('handling', 60, 'general ball control'),
  dribbleSpeed: rating('handling', 60, 'how fast the ball can be worked'),
  dribbleAccuracy: rating('handling', 60, 'where the bounce goes vs where it was meant to'),
  weakHand: rating('handling', 50, 'off-hand control relative to the dominant hand'),
  protection: rating('handling', 60, 'shielding the ball'),
  highSpeedHandling: rating('handling', 60, 'keeping control at full speed'),
  transfer: rating('handling', 60, 'hand-to-hand transfer coordination'),
  ballRecovery: rating('handling', 60, 'getting a loose / bad bounce back'),
  combo: rating('handling', 60, 'stringing moves together'),

  // ------------------------------------------------------------ individual move proficiency
  prof_crossover: rating('moves', 60, 'crossover'),
  prof_betweenLegs: rating('moves', 60, 'between the legs'),
  prof_behindBack: rating('moves', 60, 'behind the back'),
  prof_spin: rating('moves', 60, 'spin dribble'),
  prof_hesitation: rating('moves', 60, 'hesitation'),
  prof_inout: rating('moves', 60, 'in-and-out'),
  prof_retreat: rating('moves', 60, 'retreat / pullback'),
  prof_fake: rating('moves', 60, 'directional fakes (selling)'),

  // ------------------------------------------------------------ cognition / reaction
  reactionMs: { group: 'cognition', kind: 'time', unit: 'ms', range: [100, 450], default: 220, desc: 'physical reaction time of the BODY (never delays your input)' },
  anticipation: rating('cognition', 60, 'reading play: how far ahead the athlete sees what an opponent is about to do'),
  composure: rating('cognition', 60, 'keeping skills together under pressure (a hand in the face, contact)'),
  offIQ: rating('cognition', 60, 'offensive decisions: shot selection (open vs contested, in range or not), patience with the clock, reading the defender'),

  // ------------------------------------------------------------ shooting (how WELL: provisional list)
  shotClose: rating('shooting', 60, 'short jumpers / touch shots inside ~9 ft'),
  shotMid: rating('shooting', 60, 'mid-range jump shots'),
  shotThree: rating('shooting', 60, 'three-point shots'),
  shotDeep: rating('shooting', 60, 'deep range (well beyond the arc) and shot power'),
  shotConsistency: rating('shooting', 60, 'repeatable release'),
  releaseQuick: rating('shooting', 60, 'how fast the ball gets from gather to release'),
  shotTouch: rating('shooting', 60, 'soft touch: backspin, soft rim contacts'),
  pullUp: rating('shooting', 60, 'pulling up off the dribble'),
  fadeaway: rating('shooting', 60, 'fading away'),
  stepback: rating('shooting', 60, 'step-back jumpers'),
  sideStep: rating('shooting', 60, 'side-step jumpers'),
  turnaround: rating('shooting', 60, 'turnaround jumpers'),
  movingShot: rating('shooting', 60, 'compensating for body motion when shooting'),
  offBalance: rating('shooting', 60, 'shooting off balance / from awkward airborne positions'),
  comboShot: rating('shooting', 60, 'shooting right out of dribble moves'),
  contestedShot: rating('shooting', 60, 'shooting over a contest: a hand in the face disturbs this shooter less'),

  // ------------------------------------------------------------ finishing (provisional list)
  layup: rating('finishing', 60, 'ordinary layups'),
  finishWeak: rating('finishing', 50, 'weak-hand finishing'),
  reverse: rating('finishing', 60, 'reverse layups'),
  fingerRoll: rating('finishing', 60, 'finger rolls'),
  scoop: rating('finishing', 60, 'scoop / underhand finishes'),
  floater: rating('finishing', 60, 'floaters and runners'),
  euroStep: rating('finishing', 60, 'euro-step finishes'),
  hopStep: rating('finishing', 60, 'hop-step finishes'),
  spinFinish: rating('finishing', 60, 'spin layups'),
  rotFinish: rating('finishing', 60, '360 / heavily rotated finishes'),
  aerial: rating('finishing', 60, 'adjusting the finish in the air'),
  finishConsistency: rating('finishing', 60, 'repeatable finishing touch'),

  // ------------------------------------------------------------ dunking (how WELL: provisional list)
  // (whether an athlete CAN dunk is physical: reach, jump, approach. These say how well they do it.)
  dunk: rating('dunking', 60, 'general dunking: control and timing of the slam'),
  dunkTomahawk: rating('dunking', 60, 'tomahawk / cock-back dunks'),
  dunkWindmill: rating('dunking', 60, 'windmill dunks'),
  dunkReverse: rating('dunking', 60, 'reverse dunks'),
  dunkRotate: rating('dunking', 60, '180 / 360 dunks'),
  dunkBetweenLegs: rating('dunking', 60, 'between-the-legs dunks'),
  dunkBehindBack: rating('dunking', 60, 'behind-the-back dunks'),
  dunkCradle: rating('dunking', 60, 'cradle / rock-the-cradle dunks'),
  dunkClutch: rating('dunking', 60, 'double clutch / switching hands in the air'),

  // ------------------------------------------------------------ dunk tendencies (how they LIKE to dunk)
  dunkTendency: { group: 'dunkStyle', kind: 'style', range: [-1, 1], default: 0, desc: 'lays it in (-1) <-> dunks whenever possible (+1)' },
  dunkPower: { group: 'dunkStyle', kind: 'style', range: [-1, 1], default: 0, desc: 'finesse (-1) <-> power (+1)' },
  dunkFlash: { group: 'dunkStyle', kind: 'style', range: [-1, 1], default: 0, desc: 'efficient (-1) <-> spectacular (+1)' },
  dunkHands: { group: 'dunkStyle', kind: 'style', range: [-1, 1], default: 0, desc: 'one hand (-1) <-> two hands (+1)' },
  rimHang: { group: 'dunkStyle', kind: 'style', range: [-1, 1], default: 0, desc: 'lets go at once (-1) <-> loves hanging (+1)' },
  favoredDunk: { group: 'dunkStyle', kind: 'map', default: {}, desc: 'dunk -> preference weight (-1..1)' },

  // ------------------------------------------------------------ shooting FORM (how it looks, never how well)
  formMotion: { group: 'form', kind: 'style', range: [-1, 1], default: 0, desc: 'two-motion (-1, set then shoot) <-> one-motion (+1, one flow)' },
  setPoint: { group: 'form', kind: 'style', range: [-1, 1], default: 0, desc: 'low, forehead (-1) <-> high, over the head (+1) set point' },
  releaseTiming: { group: 'form', kind: 'style', range: [-1, 1], default: 0, desc: 'on the way up (-1) <-> at the top (0) <-> hanging (+1)' },
  arc: { group: 'form', kind: 'style', range: [-1, 1], default: 0, desc: 'flat (-1) <-> high arc (+1)' },
  shotTempo: { group: 'form', kind: 'style', range: [-1, 1], default: 0, desc: 'deliberate (-1) <-> quick trigger (+1)' },
  dip: { group: 'form', kind: 'style', range: [-1, 1], default: 0, desc: 'no dip (-1) <-> deep ball dip (+1) on the gather' },
  elbowFlare: { group: 'form', kind: 'style', range: [0, 1], default: 0.2, desc: 'elbow tucked (0) <-> flared out (1)' },
  stagger: { group: 'form', kind: 'style', range: [-1, 1], default: 0, desc: 'square feet (-1) <-> staggered, shooting foot forward (+1)' },
  drift: { group: 'form', kind: 'style', range: [-1, 1], default: 0, desc: 'straight up (-1) <-> drifts forward (+1)' },
  legKick: { group: 'form', kind: 'style', range: [0, 1], default: 0.5, desc: 'fades: legs together (0) <-> big one-leg kick (1)' },
  followHold: { group: 'form', kind: 'style', range: [-1, 1], default: 0, desc: 'quick drop (-1) <-> holds the follow-through (+1)' },
  bank: { group: 'form', kind: 'style', range: [-1, 1], default: 0, desc: 'avoids the glass (-1) <-> loves the glass (+1)' },
  takeoffPref: { group: 'form', kind: 'style', range: [-1, 1], default: 0, desc: 'two-foot jumper (-1) <-> one-foot jumper (+1)' },
  favoredShot: { group: 'form', kind: 'map', default: {}, desc: 'shot technique -> preference weight (-1..1)' },
  favoredFinish: { group: 'form', kind: 'map', default: {}, desc: 'finish technique -> preference weight (-1..1)' },

  // ------------------------------------------------------------ defense (each attribute owns one job)
  onBallD: rating('defense', 60, 'on-ball defense technique: stance, angles, staying in front, slide footwork'),
  interiorD: rating('defense', 60, 'interior defense: holding position in the paint, walling up, verticality'),
  defIQ: rating('defense', 60, 'defensive awareness: spacing for the matchup, cut-off angles, recovering the right way'),
  discipline: rating('defense', 60, 'resists fakes, stays down, keeps hands clean (fewer bites, gambles, fouls)'),
  steal: rating('defense', 60, 'steal technique: timing and accuracy of swipes, pokes and jumped dribbles'),
  block: rating('defense', 60, 'shot-blocking technique: timing the jump, getting the hand to the ball'),
  contest: rating('defense', 60, 'contesting shots: hand up early, on the shooter-rim line, without fouling'),
  hustle: rating('defense', 60, 'effort plays: diving on loose balls, chasing down from behind, never giving up'),
  helpD: rating('defense', 60, 'help / team defense: rotating, protecting the paint for someone else (defense/assignment.js; 1v1 has no help)'),
  // the finer defensive techniques (realism-02): each defaults to the broader rating it refines, so a profile
  // that only sets the broad one behaves exactly as before
  perimeterD: { ...rating('defense', 60, 'perimeter defense: staying in front of guards away from the basket'), auto: (A) => A.onBallD },
  postD: { ...rating('defense', 60, 'post defense: holding ground against a back-down, fronting, sealing'), auto: (A) => A.interiorD },
  defFootwork: { ...rating('defense', 60, 'defensive footwork: slide steps, drop steps, opening the hips cleanly'), auto: (A) => A.onBallD },
  handSpeed: { ...rating('defense', 60, 'hand speed: how fast a hand gets to the ball on a swipe or a poke'), auto: (A) => A.steal },
  closeout: { ...rating('defense', 60, 'closeouts: arriving under control with a hand up, not flying by'), auto: (A) => A.onBallD },
  ballTracking: { ...rating('defense', 60, 'ball tracking: following where the ball actually is (dribbles, misses, deflections)'), auto: (A) => A.anticipation },
  concentration: { ...rating('defense', 60, 'concentration: keeping the read on the man (less misjudging where they are going)'), auto: (A) => A.defIQ },

  // ------------------------------------------------------------ team play (nba-01, spec 05 section 4): what a team game
  // needs that one-on-one never did. Each defaults to the abilities it grows out of, so a profile that never sets
  // them plays exactly as it always did (strangers don't roll them either: athlete/stranger.js)
  passAccuracy: { ...rating('team', 60, 'passing accuracy: the ball arrives where it was meant to, at the right speed'), auto: (A) => 0.4 * A.offIQ + 0.3 * A.coordination + 0.3 * A.ballHandle },
  passVision: { ...rating('team', 60, 'court vision: seeing the open man, the cutter behind the defense, the weak side'), auto: (A) => 0.7 * A.offIQ + 0.3 * A.anticipation },
  passCreativity: { ...rating('team', 60, 'creative passing: the pass nobody else would see or try'), auto: (A) => 0.5 * A.offIQ + 0.5 * A.ballHandle },
  catchShoot: { ...rating('team', 60, 'catch-and-shoot: ready on the catch, feet set, quick release'), auto: (A) => 0.6 * A.shotThree + 0.4 * A.releaseQuick },
  screenSet: { ...rating('team', 60, 'setting screens: the angle, holding still, the timing of the roll'), auto: (A) => 0.6 * A.strength + 0.4 * A.offIQ },
  offRebound: { ...rating('team', 60, 'offensive rebounding: reading the miss and getting past the box-out'), auto: (A) => A.rebound },
  freeThrow: { ...rating('team', 60, 'free throws'), auto: (A) => 0.5 * A.shotMid + 0.5 * A.shotConsistency },
  // what they're INCLINED to do (0..1 each; missing = read from what they're good at, team/roster.js): three, mid,
  // rim, drive, iso, post, pass, pnr, cut, crash, transition, help, gamble
  tendencies: { group: 'team', kind: 'map', default: {}, desc: 'team-play tendencies (0..1): three, mid, rim, drive, iso, post, pass, pnr, cut, crash, transition' },

  // ------------------------------------------------------------ rebounding
  rebound: rating('rebounding', 60, 'rebounding: reading where the miss goes, timing the jump, securing it'),
  boxOut: rating('rebounding', 60, 'boxing out: finding the opponent, sealing, holding the spot'),

  // ------------------------------------------------------------ defensive style (HOW, not how well)
  defPressure: { group: 'defStyle', kind: 'style', range: [-1, 1], default: 0, desc: 'sags off and contains (-1) <-> crowds and pressures the ball (+1)' },
  gamble: { group: 'defStyle', kind: 'style', range: [-1, 1], default: 0, desc: 'conservative (-1) <-> gambles for steals and blocks (+1)' },
  blockStyle: { group: 'defStyle', kind: 'style', range: [-1, 1], default: 0, desc: 'keeps blocks in play (-1) <-> swats them away (+1)' },
  defStance: { group: 'defStyle', kind: 'style', range: [-1, 1], default: 0, desc: 'upright (-1) <-> very low (+1) defensive stance' },
  dirty: { group: 'defStyle', kind: 'style', range: [-1, 1], default: -0.2, desc: 'plays clean (-1) <-> will use illegal technique: reaching through arms, hand checks (+1)' },
  physicality: { group: 'defStyle', kind: 'style', range: [-1, 1], default: 0, desc: 'avoids body contact (-1) <-> looks for it (+1)' },

  // ------------------------------------------------------------ style & preference (HOW, not how well)
  dominantHand: { group: 'style', kind: 'side', default: 'R', desc: 'preferred dribbling / shooting hand' },
  tempo: { group: 'style', kind: 'style', range: [-1, 1], default: 0, desc: 'patient (-1) <-> quick (+1) rhythm' },
  width: { group: 'style', kind: 'style', range: [-1, 1], default: 0, desc: 'compact (-1) <-> wide, exaggerated (+1) moves' },
  dribbleHeight: { group: 'style', kind: 'style', range: [-1, 1], default: 0, desc: 'low (-1) <-> high (+1) dribble' },
  aggression: { group: 'style', kind: 'style', range: [-1, 1], default: 0, desc: 'subtle (-1) <-> explosive, all-in (+1)' },
  flair: { group: 'style', kind: 'style', range: [0, 1], default: 0, desc: 'showmanship in the body' },
  risk: { group: 'style', kind: 'style', range: [-1, 1], default: 0, desc: 'safe (-1) <-> risky (+1) choices' },
  stance: { group: 'style', kind: 'style', range: [-1, 1], default: 0, desc: 'narrow (-1) <-> wide (+1) stance' },
  favored: { group: 'style', kind: 'map', default: {}, desc: 'move -> preference weight (-1..1)' },

  // ------------------------------------------------------------ personality (provisional: WHAT they choose
  // to try and how they carry themselves - never how well anything works; neutral defaults change nothing)
  ego: { group: 'persona', kind: 'style', range: [-1, 1], default: 0, desc: 'humble, efficient (-1) <-> arrogant, plays to embarrass and to answer (+1)' },
  temper: { group: 'persona', kind: 'style', range: [0, 1], default: 0.35, desc: 'lets things go (0) <-> takes everything personally: frustration, the need to answer (1)' },
  expressive: { group: 'persona', kind: 'style', range: [0, 1], default: 0.35, desc: 'stoic (0) <-> wears it on the sleeve: celebrations, body language (1)' },
  selfBelief: { group: 'persona', kind: 'style', range: [-1, 1], default: 0, desc: 'doubts itself (-1) <-> unshakeable self-belief (+1): where confidence settles' },
  // how they talk and carry themselves on the court (src/talk: taunts, jokes, daps, give-backs) - choices
  // and presentation only; the defaults are a quiet, fair regular
  trash: { group: 'persona', kind: 'style', range: [0, 1], default: 0.15, desc: 'never says a word at you (0) <-> relentless, mean trash talk (1)' },
  humor: { group: 'persona', kind: 'style', range: [0, 1], default: 0.3, desc: 'takes it all seriously (0) <-> jokes around, laughs at itself (1)' },
  respect: { group: 'persona', kind: 'style', range: [0, 1], default: 0.6, desc: 'sore, disrespectful (0) <-> sportsmanlike: compliments, daps, owns its fouls (1)' },
  serious: { group: 'persona', kind: 'style', range: [-1, 1], default: 0.3, desc: 'unserious, just messing around (-1) <-> dead-serious tryhard (+1)' },
  chatty: { group: 'persona', kind: 'style', range: [0, 1], default: 0.35, desc: 'silent (0) <-> never stops talking (1)' },
  hype: { group: 'persona', kind: 'style', range: [0, 1], default: 0.35, desc: 'flat (0) <-> loud about everything, even your good plays (1)' },
  erratic: { group: 'persona', kind: 'style', range: [0, 1], default: 0, desc: 'steady (0) <-> wildcard: mood swings, outbursts, talks to itself, random choices (1)' },
  petty: { group: 'persona', kind: 'style', range: [0, 1], default: 0.3, desc: 'lets it go (0) <-> keeps score of every slight, answers long after (1)' },
  restless: { group: 'persona', kind: 'style', range: [0, 1], default: 0.3, desc: 'still between plays (0) <-> always fidgeting, bouncing, shaking out (1)' },
  spanglish: { group: 'persona', kind: 'style', range: [0, 1], default: 0, desc: 'how much Miami Spanglish / slang is in its mouth' },
  // ------------------------------------------------------------ who they are (provisional)
  background: { group: 'bio', kind: 'tag', default: '', desc: 'athletic background (athlete/backgrounds.js: nba, college, soccer, distance, sprinter, strength, hooper, casual, untrained): a starting physical profile; any attribute the profile sets wins' },
  age: { group: 'bio', kind: 'years', unit: 'yr', range: [9, 75], default: 27, desc: 'age in years: voice and a few choices (patience, flash); never a rating by itself' },
};

export const GROUPS = ['measurements', 'athletic', 'conditioning', 'handling', 'moves', 'cognition', 'shooting', 'finishing', 'dunking', 'defense', 'rebounding', 'team', 'form', 'dunkStyle', 'defStyle', 'style', 'persona', 'bio'];
// dunks -> the proficiency attribute that owns each (null: plain dunking skill)
export const DUNK_TECHS = { oneHand: null, twoHand: null, standing: null, dropIn: null, power: null, extend: null, reverse: 'dunkReverse', tomahawk: 'dunkTomahawk', cockBack: 'dunkTomahawk', windmill: 'dunkWindmill', d180: 'dunkRotate', d360: 'dunkRotate', betweenLegs: 'dunkBetweenLegs', behindBack: 'dunkBehindBack', cradle: 'dunkCradle', clutch: 'dunkClutch', switchHands: 'dunkClutch', backscratcher: 'dunkTomahawk', liberty: null, sideArm: null };
export const MOVE_NAMES = ['crossover', 'betweenLegs', 'behindBack', 'spin', 'hesitation', 'inout', 'retreat'];
// shot techniques -> the proficiency attribute that owns each (null: plain shooting)
export const SHOT_TECHS = { set: null, pullUp: 'pullUp', fade: 'fadeaway', stepback: 'stepback', sideStep: 'sideStep', turnaround: 'turnaround', moving: 'movingShot', air: 'offBalance' };
export const SHOT_CATS = ['layup', 'close', 'mid', 'three', 'deep'];
// finishes (layup family) -> the proficiency attribute that owns each (null: an ordinary layup)
export const FINISH_TECHS = { layup: null, power: null, fingerRoll: 'fingerRoll', scoop: 'scoop', extend: 'aerial', reverse: 'reverse', euro: 'euroStep', hop: 'hopStep', spinLayup: 'spinFinish', r360: 'rotFinish', floater: 'floater', airLayup: 'aerial' };
