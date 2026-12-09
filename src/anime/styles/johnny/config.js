// JOHNNY - every number of the Style in one place (request 12 §19; docs/anime/johnny.md). Units: feet, seconds (sim
// time), ft/s, radians. Each value carries one evidence tag (STYLES3-PLAN "Ground rules"):
//   official    the game showed it as text (a toast, a tile, a counter)       observed   frames looked at
//   community   a wiki / guide / narrator / caption                           estimate   a derivation (method given)
//   unknown     no source settles it: a provisional placeholder               adaptation an original top-down choice
// Research: docs/research/bbz-styles4-johnny.md (rblxguide's page, a mirror of the Fandom wiki: "rbx" below; no video
// was watched this stage). The request's palette, VFX and the Awakening's beat sheet are art direction (adaptation).
export const ID = 'johnny';

// the frozen ids (docs/anime/STYLES4-P2.md "Frozen ids"); the two follow-ups are new ids of this Style
export const IDS = {
  wormholeDribble: 'johnny.wormholeDribble', wormholePass: 'johnny.wormholePass', undergroundWormhole: 'johnny.undergroundWormhole', emerge: 'johnny.emerge',
  wormholeShot: 'johnny.wormholeShot', horseLaunch: 'johnny.horseLaunch', tuskDribble: 'johnny.tuskDribble', chimimin: 'johnny.chimimin',
  goldenRotation: 'johnny.goldenRotation', zone: 'johnny.goldenSpin', awaken: 'johnny.awaken', cine: 'johnny.goldenRatio',
};

// ---------------------------------------------------------------- identity (request §19 palette)
export const PALETTE = {
  main: '#F2C230',        // adaptation: request §19 golden yellow
  gold: '#F2C230',        // adaptation: golden yellow
  orange: '#F08A3C',      // adaptation: warm orange
  pink: '#F4B8C8',        // adaptation: pale pink
  white: '#FFF8EC',       // adaptation: white (a warm white)
  purple: '#3A1E52',      // adaptation: dark purple
  awaken: '#F2C230', zone: '#F2C230',
};

// ---------------------------------------------------------------- refusal / state toasts
export const TOAST = {
  noBall: 'Not usable without ball!',                 // adaptation: the game's wording on other Styles (no Johnny toast read)
  withBall: 'Not usable with ball!',                  // adaptation: the game's wording on other Styles
  noMate: 'No teammate to pass to!',                  // adaptation
  noHolder: 'No ball holder close enough!',           // adaptation (rbx: Emerge "on a ball holder")
  noOpp: 'No opponent close enough!',                 // adaptation (rbx: CHIMIMIN! "while near an opponent")
  line: 'Must be near the three-point line!',         // adaptation (rbx: Wormhole Shot / Golden Rotation near the 3-pt line)
  awakenBall: 'Must have ball to awaken!',            // adaptation: the shared wording of the ball-awakening Styles (rbx: needs the ball)
};

// ---------------------------------------------------------------- C (on ball): WORMHOLE DRIBBLE
// a low stance, then several short spatial transitions forward (request §19 "Movement"); unlocks Wormhole Pass
export const WORM = {
  cooldown: 70,           // community (rbx 70 s)
  stance: 0.12,           // adaptation: s - he lowers into the dribble, the spiral opens at the ball
  hops: 3,                // adaptation: the short spatial transitions ("several", request)
  hop: 8,                 // estimate: ft per transition - "travels a great distance forward" (rbx): ~24 ft in all
  hopT: 0.12,             // adaptation: s per transition
  hitR: 3.4,              // estimate: ft from his path - the defenders he passes through
  down: 1.2,              // unknown: s on the floor ("knocks down", rbx; no counter readable)
  window: 3,              // adaptation: s Wormhole Pass stays on C afterwards
};

// ---------------------------------------------------------------- C follow-up: WORMHOLE PASS
export const WPASS = {
  cooldown: 0,            // adaptation: rbx lists 70 s for the add-on too - read as Wormhole Dribble's, which runs underneath
  enter: 0.25,            // adaptation: s - the ball contracts into the opening (the sender's hands protected)
  emerge: 0.1,            // adaptation: s - the receiver's opening forms, the ball comes out
  minD: 4,                // adaptation: ft
  maxD: 90,               // estimate: ft - any teammate on the floor (rbx "to the teammate you look at")
  cone: 0.7,              // adaptation: rad - his stick picks the receiver inside this cone
};

// ---------------------------------------------------------------- C (off ball): UNDERGROUND WORMHOLE
export const UNDER = {
  cooldown: 70,           // community (rbx 70 s)
  sink: 0.25,             // adaptation: s - the opening, he goes down through it
  dur: 4,                 // unknown: s underground ("free movement", rbx; the request: a temporary state)
  run: 1.3,               // adaptation: x run speed underground (rbx "move freely"; the request: a faster route)
  emergeR: 9,             // estimate: ft - Emerge reaches a holder this close
  rise: 0.18,             // adaptation: s - the portal expands, he rises
  strike: 0.08,           // adaptation: s - the steal attempt
  out: 1.2,               // adaptation: ft beside the holder where he rises
  surface: 0.2,           // adaptation: s - the closing when the time runs out without an Emerge
};

// ---------------------------------------------------------------- V (on ball): WORMHOLE SHOT
export const SHOT = {
  cooldown: 60,           // community (rbx 60 s)
  band: [-5, 5],          // estimate: ft from the three-point arc (rbx "near the 3-pt line")
  gather: 0.14,           // adaptation: s - the spiral develops round the ball
  prep: 0.55,             // estimate: x shot prep (rbx "quick shot")
  release: 0.65,          // estimate: x shot release
  boost: 1.2,             // adaptation: s the quick-shot caps live (this shot only)
};

// ---------------------------------------------------------------- V (off ball): HORSE LAUNCH
// the horse is abstracted (the standing art rule: no creature): golden horseshoe arcs, dust and a spiral
export const HORSE = {
  cooldown: 60,           // community (rbx 60 s)
  call: 0.2,              // adaptation: s - the prop appears under him
  dist: 30,               // estimate: ft - "flung a great distance forward" (rbx): about a third of the court
  dur: 0.5,               // adaptation: s
  land: 0.2,              // adaptation: s - the landing pressure
};

// ---------------------------------------------------------------- G: THE GOLDEN RATIO (the Awakening)
export const AWAKEN = {
  name: 'THE GOLDEN RATIO', // community (rbx)
  dur: 60,                // unknown: the framework's Awakening length (as the other Styles)
  hold: 2.9,              // adaptation: s - the request's 0-2900 ms beat sheet = the live cinematic's length
};

// ---------------------------------------------------------------- C (awakened, on ball): TUSK DRIBBLE (once)
export const TUSK = {
  uses: 1,                // community (rbx "one use")
  dist: 42,               // community (rbx "nearly half court"): 47 ft is half
  dur: 0.7,               // adaptation: s
  wind: 0.12,             // adaptation: s
  settle: 0.15,           // adaptation: s - the endpoint pressure
};

// ---------------------------------------------------------------- C (awakened, off ball): CHIMIMIN! (once)
// an abstract dimensional presence round him (no creature): it deflects qualifying opposing shots and passes
export const CHIM = {
  uses: 1,                // community (rbx "one use")
  open: 0.25,             // adaptation: s - the golden opening
  dur: 6,                 // unknown: s the presence lasts (rbx gives none)
  r: 7,                   // estimate: ft - shots of opponents whose ball passes this close are knocked loose (rbx "wide area")
  passR: 8,               // estimate: ft - opposing passes through this reach are deflected
  near: 14,               // estimate: ft - an opponent this close (rbx "while you are near an opponent")
  z1: 13,                 // adaptation: ft - the presence's top
};

// ---------------------------------------------------------------- B (awakened): GOLDEN ROTATION (once)
export const GOLD = {
  uses: 1,                // community (rbx "one use")
  band: [-6, 6],          // estimate: ft from the three-point arc (rbx "near the 3-pt line")
  call: 0.3,              // adaptation: s - golden rotation begins, the prop appears
  ride: 0.6,              // adaptation: s - he advances on the arc
  rideDist: 8,            // estimate: ft along the arc
  gather: 0.2,            // adaptation: s - the spiral round the ball, the shooting action
  guard: 2.4,             // adaptation: s - unblockable through the shot (the cinematic is protected)
  sureDur: 2.4,           // adaptation: s the sure-shot caps live (this shot only)
  assist: 1,              // adaptation: the aim error forgiven (rbx: it "ends with a shot into the hoop")
};

// ---------------------------------------------------------------- T: Zone GOLDENSPIN
// qualifying events: his own shot or pass releases (one shared stack: unknown whether B:Z keeps two); every stack
// multiplies the pass speed by PHI and divides the shot's prep and release by PHI. The cap is ours, not canonical.
export const ZONE = {
  dur: 20,                // unknown: the framework's Zone length (as the other Styles)
  phi: 1.618,             // community (rbx: x1.618 "each time you shoot or pass")
  maxStacks: 2,           // adaptation: SAFE CAP (no source gives one): 1.618^2 = 2.62x, inside the pp clamp (3x)
  passMax: 120,           // adaptation: ft/s - the pass speed never goes past this (a ball the receiver can still catch)
  shotFloor: 0.45,        // adaptation: the shot's prep / release never shorter than this share
  dribble: 1,             // community (rbx "an extra dribble")
  run: 1.1,               // estimate: x off-ball run speed ("faster off-ball movement", rbx; no number)
};

// ---------------------------------------------------------------- statuses / mods
export const STATUS = {
  under: 'johnny.undergroundWormhole.run', shot: 'johnny.wormholeShot.quick', sure: 'johnny.goldenRotation.sure',
  spin: 'johnny.goldenSpin.stack', base: 'johnny.goldenSpin.base',
};
