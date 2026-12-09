// Parity: shooting, pump fakes and fadeaways (A5 owns this file; directive §11-13). Seeded 2026-12-04 from docs/research/bbz-parity-seed.md
// and bbz-gameplay.md, each entry keeping the research's evidence tag; 'provisional' only where the research gives
// nothing. estimate / unknown / provisional are not B:Z values (parity/index.js isProvisional). Format and rules:
// parity/index.js. Units: 'court' = fraction of the 94 ft court length; one body width is about 2 ft.
// Numeric keys read with P(key, p) take the athlete's pp.* caps: a range Zone is pp.shoot.range.max, an aim-assist Zone
// pp.shoot.aimBox / pp.shoot.aimAssist (docs/anime/play-shoot.md §4).
const e = (v, unit, ev, src, note = '') => ({ v, unit, ev, src, note });
const prov = (v, unit, note = '') => ({ v, unit, ev: 'provisional', src: '', note });

export default {
  // ---- the input: hold = a shot, tap = a pump fake, no meter, the release is automatic
  'shoot.input':        e('hold', 'enum', 'official', 'game page and HUD "SHOOT (HOLD)"', 'held = a shot; tapped = a pump fake'),
  'shoot.tapMax':       e(0.18, 's', 'estimate', 'hold vs tap is official; the threshold is unknown', 'released before this = a pump fake'),
  'shoot.meter':        e(false, 'bool', 'observed', 'bbz-gameplay §9: no release meter on any HUD frame', 'no timing meter, no green window'),
  // ---- the green meter (the user's request 2026-12-06, the street game's 2K-style meter: not a B:Z feature).
  // A human's held shot shows the horn filling from the press to the release (the release stays automatic, at the apex);
  // letting go of K inside the green window just before the top halves the miss chance. Early / late / held through /
  // a tap: the shooter's own odds, nothing lost. Never for the AI.
  'shoot.greenMeter':         e(true, 'bool', 'adaptation', "the user's request (2026-12-06): the street game's shot meter", 'off = the meterless B:Z shot'),
  'shoot.greenMeter.window':  e(0.04, 's', 'adaptation', 'street meter-02: a 60 gets +-0.024 s, a 99 +-0.046 s', 'half width of the green window, centred one half width before the release'),
  'shoot.greenMeter.boost':   e(0.15, 'x', 'adaptation', "the user's request (2026-12-07): \"if green its odds of going in are a lot higher\" (was the street 0.5)", 'a green multiplies the miss chance by this (odds 0.4 -> 0.91)'),
  // the user's request (2026-12-07): "able to shoot full court shots but ofc SUPER unlikely UNLESS there is a buzzer beater"
  'shoot.heave':              e(true, 'bool', 'adaptation', "the user's request (2026-12-07)", 'a shot past shoot.range.max can go in (a heave) instead of always falling short'),
  'shoot.heave.odds':         e(0.015, 'frac', 'adaptation', "the user's request: super unlikely", "a heave's chance from the range edge, falling to half of it at full court; a green does not help"),
  'shoot.heave.buzzer':       e(0.35, 'frac', 'adaptation', "the user's request: unless it is a buzzer beater", "a heave's chance with shoot.heave.buzzerT s or less on the game clock (a green helps this one)"),
  'shoot.heave.buzzerT':      e(2.5, 's', 'adaptation', 'a buzzer beater: the last seconds of the game clock', 'the game clock left (s) that makes a heave a buzzer beater'),
  'shoot.greenMeter.contest': e(1.6, 'x', 'adaptation', 'street GREEN.contest 1.6', 'the window / (1 + this x the contest penalty / contest max)^2: a closeout shrinks it'),

  // ---- the shot's timeline (phases prep / rise / follow of ACT.SHOOT)
  'shoot.prep':         e(0.2, 's', 'estimate', 'unknown in B:Z', 'press to takeoff (phase prep; never shorter than shoot.tapMax, so a tap never leaves the floor)'),
  'shoot.release':      e(0.35, 's', 'observed', 'eekyMZ 3:44.9 takeoff -> ~3:45.3 release', 'takeoff to release, near the apex (phase rise)'),
  'shoot.follow':       e(0.35, 's', 'observed', 'eekyMZ 3:45.3 -> landing 3:45.6 (airtime 0.7 s)', 'release to landing (phase follow)'),
  'shoot.relZ':         e(8, 'ft', 'estimate', 'DtMO 0:29.4: the block meets the ball just above the shooter, at release height', 'ball height above the shooter\'s feet at the release (plus the jump: ~10 ft at the apex)'),
  'shoot.blockFrom':    e('rise', 'enum', 'community', 'eekyMZ 12:00; DtMO 3:18: jump when the shooter leaves the ground', 'the held ball is blockable from the takeoff to the release (then the free ball is)'),
  'shoot.carry':        prov(0.5, 'x', 'a forward-moving jump shot keeps this share of its run speed through the rise'),

  // ---- the flight: one solved arc to the rim centre, its time scaled by distance
  'shoot.flight':       e({ min: 1.0, max: 1.9 }, 'table', 'observed', 'eekyMZ 3:45.3-3:47.2 (one sample, 1.9 s incl. banner lag)', 's: min at the rim, max at shoot.range.max'),

  // ---- range (ft from the rim centre, horizontal). Accuracy "depends on distance, contest, and movement"
  // (basketballzero.wiki, community): an open set shot on target is very likely, falling with distance (make.close at
  // .close -> make.three at .three -> make.deep at .max); beyond .max the ball cannot get there ("too far away ... I
  // will not land even if I aim precisely")
  'shoot.range.close':  e(8, 'ft', 'estimate', 'bbz-parity-seed bands (ours)', 'band edge: close'),
  'shoot.range.mid':    e(18, 'ft', 'estimate', 'bbz-parity-seed bands (ours)', 'band edge: mid-range'),
  'shoot.range.three':  e(23.75, 'ft', 'estimate', 'the arc (court lines, NBA scale assumed): reliable to here', 'band edge: three'),
  'shoot.range.max':    e(28, 'ft', 'estimate', 'eekyMZ 4:35 "too far away"; range Zones reach "from the centre circle" (anime-styles-wiki), so the base ends inside it', 'the farthest a shot can go in (pp.shoot.range.max = a range Zone)'),
  'shoot.make.close':   prov(0.95, 'frac', 'open, set, on target, at shoot.range.close or nearer. Accuracy "depends on distance" (basketballzero.wiki) and narrators complain "the game making me miss" (bbz-gameplay §9), so misses exist; the amount is ours'),
  'shoot.make.three':   prov(0.82, 'frac', 'open, set, on target, at the arc (linear from make.close). Rebounds after misses are in the footage; the amount is ours'),
  'shoot.make.deep':    prov(0.6, 'frac', 'make odds at shoot.range.max (linear from make.three at the arc): range falloff, "too far away" past it (eekyMZ 4:35). Every shot rolls once on the seeded stream play.shoot'),
  'shoot.missOff':      prov(1.0, 'ft', 'a rolled miss is aimed this far long or short of the rim centre: off the iron'),
  'shoot.shortMin':     prov(2.5, 'ft', 'a shot from beyond shoot.range.max lands at least this short of the rim'),

  // ---- contest: a defender CLOSE and IN FRONT at the release, never a passive aura (directive §11.3). "Depends on
  // contest" (basketballzero.wiki, community); the shape and amounts are ours. odds x (1 - contest.max * k), k = 1 at
  // contest.near or closer, 0 at contest.far, and only inside contest.cone of the line from the release to the rim
  'shoot.contest.near': prov(3, 'ft', 'full contest at this distance from the release spot or nearer (= block.r, a hand on the ball)'),
  'shoot.contest.far':  prov(6, 'ft', 'no contest beyond this (about three body widths)'),
  'shoot.contest.cone': prov(0.79, 'rad', 'half-angle (45 deg) around the release-to-rim line: a defender beside or behind does not contest'),
  'shoot.contest.max':  prov(0.45, 'frac', 'the share of the odds a full contest takes (a hand in the face: about a coin flip at mid-range)'),

  // ---- movement: "depends on ... movement" (basketballzero.wiki, community); amounts ours. odds x (1 - move.max * k),
  // k = 0 at move.free or slower, 1 at move.full, from the run speed at the press (a forward shot carries it); a fade
  // (the drift is the move) takes move.fade instead
  'shoot.move.free':    prov(5, 'ft/s', 'a walk or a set shot: no penalty at this speed or under'),
  'shoot.move.full':    prov(16, 'ft/s', 'a full run: the whole movement penalty'),
  'shoot.move.max':     prov(0.3, 'frac', 'the share of the odds a full-speed pull-up loses'),
  'shoot.move.fade':    prov(0.08, 'frac', 'the share of the odds a fade loses (it buys separation from the block, not accuracy: harder to block, mxX9)'),

  // ---- aim: the player's own. On target when the aim line passes within aimBox of the rim (the backboard box)
  'shoot.aimBox':       e(3, 'ft', 'estimate', 'eekyMZ 4:56: "align this point with anywhere near that box"; half an NBA backboard (6 ft)', 'lateral miss of the aim line at the rim that still counts as on target'),
  'shoot.aimAssist':    e(0, 'frac', 'community', 'eekyMZ 4:56: aim the reticle at the backboard box', 'none: the aim is the player\'s (a Zone adds: the share of the aim error forgiven, and the same share of every miss chance - distance, contest, movement; 1 = a sure shot, FLASH SHOOT!)'),
  'shoot.scoreRef':     e('release', 'enum', 'community', 'WFr 0:00, 10:59; 81QI 9:52', "2 or 3 is decided where the ball leaves the hand ('release' | 'takeoff')"),
  'shoot.wallPass':     e(true, 'bool', 'official', 'YlSS captions 4:02-4:07 "shoot at wall"', 'a wall pass is a shot aimed at a wall'),

  // ---- fades
  'fade.dirs':          e(['left', 'right', 'back'], 'list', 'community', 'eekyMZ 5:17; YlSS captions 1:10-1:45', 'a forward-moving shot is a normal jump shot'),
  'fade.dist':          e(0.053, 'court', 'estimate', 'unknown in B:Z; about one dribble length', '5 ft during the rise'),
  'fade.dur':           e(0.35, 's', 'estimate', 'the rise (shoot.release)', 'the drift lasts the rise'),
  'fade.minStick':      prov(0.3, 'frac', 'the stick must be pushed this far at the press for a fade'),
  'fade.blockMul':      prov(0.7, 'x', 'block volume against a fade (harder to block, not unblockable: mxX9, basketballzero.fun)'),

  // ---- pump fakes
  'fake.dur':           e(0.45, 's', 'estimate', 'unknown in B:Z', 'the fake motion from the press (phase fake)'),
  'fake.root':          e(true, 'bool', 'community', 'eekyMZ 3:31 "you cannot move anymore to either shoot or to pass"', 'after the fake: rooted until a shot or a pass (phase root)'),
  'fake.rootMax':       prov(0, 's', '0 = no limit (B:Z reports none)'),
  'fake.protect':       e(true, 'bool', 'community', 'fandom glossary snippet (weak)', 'i-frames through the fake: a steal fails and nobody is ankle-broken'),
  'fake.chain':         e(1, 'count', 'estimate', 'eekyMZ 3:31: after a fake only a shot or a pass', 'fakes in a row; a tap past it does nothing (rooted, no new i-frames)'),
};
