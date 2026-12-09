// DEALER - every number of the Style in one place (request 12 §20; docs/anime/dealer.md). Units: feet, seconds (sim
// time), ft/s, radians. Each value carries one evidence tag (STYLES3-PLAN "Ground rules"):
//   official    the game showed it as text (a toast, a tile, a tooltip)     observed   frames looked at
//   community   a wiki / guide / narrator / caption                         estimate   a derivation (method given)
//   unknown     no source settles it: a provisional placeholder             adaptation an original top-down choice
// Research: docs/research/bbz-styles4-dealer.md ("rbx" = rblxguide's page, a mirror of the Fandom wiki). No video was
// watched for Dealer: nothing is tagged observed. The request's palette, VFX and beat sheet are art direction
// (adaptation). The real player animates every move; cards are plain pixel rectangles: no likeness of anyone is drawn.
export const ID = 'dealer';

// the frozen ids (docs/anime/STYLES4-P2.md "Frozen ids"). The slots follow the guide (rbx): C False Deal (on ball) with
// its follow-ups C High Stakes and V No-Look Deal; V Deck Break (on ball) / Blink Deal (off ball)
export const IDS = {
  falseDeal: 'dealer.falseDeal', highStakes: 'dealer.highStakes', noLookDeal: 'dealer.noLookDeal',
  deckBreak: 'dealer.deckBreak', blinkDeal: 'dealer.blinkDeal',
  finalCut: 'dealer.finalCut', cardFlick: 'dealer.cardFlick',
  zone: 'dealer.wildcard', awaken: 'dealer.awaken', cine: 'dealer.poker',
};

// ---------------------------------------------------------------- identity (request §20 palette)
export const PALETTE = {
  main: '#E0408A',        // adaptation: request §20 magenta
  pink: '#F7B6D2',        // adaptation: pale pink
  purple: '#6A2C8C',      // adaptation: purple
  white: '#FFF4FA',       // adaptation: white
  ink: '#140A12',         // adaptation: black
  gold: '#E8C25A',        // adaptation: gold card accents
  awaken: '#E0408A', zone: '#E0408A',
};

// ---------------------------------------------------------------- refusal / state toasts
export const TOAST = {
  noBall: 'Not usable without ball!',                 // adaptation: the shared wording of the on-ball moves
  noTarget: 'No opponent close enough!',              // adaptation
  noMate: 'No teammate to pass to!',                  // adaptation
  arc: 'Must be at the 3-point line!',                // adaptation (rbx "from the 3-point line")
  noDefender: 'Needs a defender in front!',           // adaptation (rbx "needs ... a defender in front")
  noHolder: 'Opponent must have the ball on their half!', // adaptation (rbx "the ball holder on their own half")
};

// ---------------------------------------------------------------- C on ball: FALSE DEAL
// a backward dribble that unlocks High Stakes (C) and No-Look Deal (V); "similar to Luka's Isolation" (rbx)
export const FALSE = {
  cooldown: 65,           // community (rbx "65 s")
  threat: 0.14,           // adaptation: s - the forward threat (the leading foot plants)
  threatDist: 1.6,        // adaptation: ft
  pull: 0.2,              // adaptation: s - the ball pulls back, separation
  pullDist: 6,            // estimate: ft - "backward dribble" read as a real separation step (about two strides)
  settle: 0.1,            // adaptation: s
  window: 3,              // adaptation: s the follow-ups stay in the slots
};

// ---------------------------------------------------------------- C follow-up: HIGH STAKES
// a spinning jump shot at a very high angle from the 3-point line; blockable; a long windup (rbx)
export const HIGH = {
  cooldown: 70,           // community (rbx "70 s"): spent when it is used
  minD: 19,               // estimate: ft from the rim - "from the 3-point line" (rbx): the arc (~23.75) - 4.75 (request 14: widened - an estimate band, not the reference)
  maxD: 34,               // adaptation: ft - a few steps behind the arc still counts (request 14: widened - an estimate band, not the reference)
  spin: 0.55,             // estimate: s - "a long windup" (rbx): the rotation before the rise; kept long (the counterplay)
  rise: 0.3,              // adaptation: s - he elevates
  follow: 0.6,            // adaptation: s after the release the rising flight can still be blocked
  relZ: 10,               // adaptation: ft - the release high over his head
  entrySlope: 1.9,        // adaptation: the "very high angle" arc (an ordinary jumper is about 1)
  flightMin: 1.35,        // adaptation: s the shortest flight
  missBy: 2.4,            // adaptation: ft beside the rim a miss is aimed
};

// ---------------------------------------------------------------- V follow-up: NO-LOOK DEAL
// an instant unblockable pass to the closest teammate (rbx); the body stays turned away (request §20)
export const NOLOOK = {
  cooldown: 70,           // community (rbx "70 s")
  flick: 0.06,            // adaptation: s - "instant": one short flick
  speed: 70,              // adaptation: ft/s
  range: 70,              // unknown: ft - "the closest teammate" (rbx): any on the court
};

// ---------------------------------------------------------------- V on ball: DECK BREAK
// dribble forward, dash back and forth, release a card that stuns the nearest opponent (rbx)
export const DECK = {
  cooldown: 65,           // community (rbx "65 s")
  fwd: 0.16, fwdDist: 3.5,    // adaptation: s / ft - the first forward dribble
  back: 0.14, backDist: 2.5,  // adaptation: the quick backward movement
  re: 0.14, reDist: 3,        // adaptation: the sudden re-acceleration
  side: 0.1, sideDist: 1.4,   // adaptation: the short lateral correction
  flick: 0.08,            // adaptation: s - the card leaves his hand
  range: 30,              // unknown: ft - "the nearest opponent" (rbx): the card's reach
  speed: 70,              // adaptation: ft/s the card flies (a visible flight, never instant)
  stun: 1.6,              // unknown: s ("stuns", rbx)
};

// ---------------------------------------------------------------- V off ball: BLINK DEAL
// a dash that can steal the ball or snatch it mid-pass (rbx); "less effective than it looks" (rbx)
export const BLINK = {
  cooldown: 65,           // community (rbx "65 s")
  windup: 0.08,           // adaptation: s
  dash: 0.2,              // adaptation: s
  dist: 14,               // estimate: ft - a short burst (it is not a teleport across the court)
  reach: 3,               // adaptation: ft from his path the ball is taken (a holder or a pass)
  reachZ: 9,              // adaptation: ft - how high a pass can be snatched
  after: 0.18,            // adaptation: s recovery
};

// ---------------------------------------------------------------- G: POKER (the Awakening)
export const AWAKEN = {
  name: 'POKER',          // community (rbx)
  dur: 60,                // unknown: the framework's Awakening length (as the other Styles)
  hold: 2.9,              // adaptation: s - the request's 0-2900 ms beat sheet = the live cinematic's length
};

// ---------------------------------------------------------------- C (awakened): FINAL CUT (once)
// "Bungee Gum" shot from the 3-point line that pulls the blocked ball back into the hoop; needs the ball and a
// defender in front (rbx). The no-block branch is not in the sources: adaptation (the elastic guides it in)
export const CUT = {
  uses: 1,                // community (rbx "One use")
  minD: 20.5,             // estimate: ft - "from the 3-point line" (rbx): the arc - 3.25
  maxD: 30,               // adaptation
  defR: 12,               // adaptation: ft - the defender "in front" (rbx)
  defCone: 1.0,           // adaptation: rad either side of the line to the rim
  set: 0.35,              // adaptation: s - he prepares the shot, the elastic is attached
  rise: 0.25,             // adaptation: s
  relZ: 9,                // adaptation: ft
  entrySlope: 1.2,        // adaptation: a high, soft arc
  flightMin: 1.0,         // adaptation: s
  tetherLen: 60,          // adaptation: ft the elastic stretches before it lets go (never in a normal shot)
  pullDelay: 0.3,         // adaptation: s after the block: the elastic stretches, then he pulls
  reEntry: 1.0,           // adaptation: the pulled ball's arc back to the rim
  reFlight: 0.75,         // adaptation: s the shortest flight back
  watch: 3.2,             // adaptation: s the move waits for a block / the score before it lets go
};

// ---------------------------------------------------------------- B (awakened): CARD FLICK (once)
// cards knock down the ball holder on their own half so you take the ball (rbx)
export const FLICK = {
  uses: 1,                // community (rbx "One use")
  range: 60,              // unknown: ft - most of the court (the cards fly)
  prep: 0.35,             // adaptation: s - he fans the cards
  speed: 80,              // adaptation: ft/s the cards fly
  down: 1.8,              // unknown: s on the floor ("knock down", rbx)
  looseSpeed: 0,          // adaptation: the ball is not knocked away: it is his ("so you take the ball", rbx)
};

// ---------------------------------------------------------------- T: Zone WILDCARD
// a card on activation, 50/50: Joker slows opponents, Ace extends his range to half court (rbx). Drawn by the sim
// (seeded), never both (request §20)
export const ZONE = {
  dur: 20,                // unknown: the framework's Zone length (as the other Styles)
  odds: 0.5,              // community (rbx "50/50")
  slow: 0.85,             // unknown: opponents' run speed under the Joker ("slows opponents", rbx)
  range: 1.68,            // estimate: shoot.range.max x1.68 = about 47 ft = half court (rbx "to half court")
  reveal: 0.6,            // adaptation: s the card reveal on screen
};

// ---------------------------------------------------------------- statuses / mods
export const STATUS = {
  deck: 'dealer.deckBreak.stun', joker: 'dealer.wildcard.joker', ace: 'dealer.wildcard.ace',
};
