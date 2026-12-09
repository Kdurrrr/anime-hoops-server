// Parity: match flow, modes, court and teams (A7 owns this file; directive §5, §31). Seeded 2026-12-04 from
// docs/research/bbz-parity-seed.md and bbz-gameplay.md §15-16, each entry keeping the research's evidence tag;
// 'provisional' only where the research gives nothing. estimate / unknown / provisional are not B:Z values
// (parity/index.js isProvisional). Format and rules: parity/index.js. Units: 'court' = fraction of the 94 ft court
// length, 'courtW' of its 50 ft width; one body width is about 2 ft. Docs: docs/anime/play-match.md.
// (The walls' inset and height are A6's 'ball.wall.inset' / 'ball.wall.h' (parity/ball.js): play/court.js reads them.)
const e = (v, unit, ev, src, note = '') => ({ v, unit, ev, src, note });
const prov = (v, unit, note = '') => ({ v, unit, ev: 'provisional', src: '', note });

// a mode row. ev/src: the row's evidence; prov: the fields of the row that are our pick (no source gives them)
const row = (r) => Object.freeze(r);

export default {
  // ---------------------------------------------------------------- the court
  'court.scale':      prov(1, 'x', 'the court is the arena NBA court (94 x 50 ft); B:Z courts look NBA-proportioned (not proven)'),
  'court.wall.thick': prov(6, 'ft', 'the containment walls\' thickness: thick enough that no ball (60 ft/s = 0.5 ft a substep) gets its centre inside'),

  // ---------------------------------------------------------------- the clock and the end
  'match.clock':      e(440, 's', 'observed', 'eekyMZ, pV6f 9:00-9:10: 7:20 at 0-0', 'casual: 7:20 counting down'),
  'match.scoreCap':   e(0, 'pts', 'observed', 'pV6f 27-75, 38-82', 'casual: none (0), the clock ends it'),
  'match.mercy':      e(0, 'pts', 'observed', 'pV6f contradicts eekyMZ 3:53 (+20)', 'off (0); a number > 0 ends the game at that lead'),
  'match.intro':      e(3, 's', 'observed', 'Ip16 1:25-1:28; AJsu 2:35-2:41', 'MATCH STARTED, the versus intro, then play (the clock is not running)'),
  'match.clockPause': prov(false, 'bool', 'whether dead balls (the score reset) stop the clock (unknown: the footage is edited)'),
  'match.overtime':   prov(false, 'enum', "a tie at 0:00: false = it stands (a draw); 'sudden' = play on, the next basket wins"),
  'match.buzzer':     prov('release', 'enum', "'release' = a shot released before 0:00 counts if it goes in; 'none' = 0:00 ends it at once"),
  'match.buzzerWait': prov(6, 's', 'the longest the ending waits for a shot in the air (the world judges every shot within 6 s)'),

  // ---------------------------------------------------------------- scoring
  'match.points':     e({ inside: 2, beyond: 3 }, 'table', 'community', 'basketballzero.fun/guide/how-to-play; bbz-gameplay §9 (observed scores)', '2 inside the arc, 3 outside; layups and dunks 2'),
  'match.scorePos':   e('release', 'enum', 'community', 'WFr 0:00, 10:59; 81QI 9:52 (bbz-gameplay §9)', 'the 2 / 3 is decided where the ball left the hand, not where it lands'),
  'match.scoreReset': e(2.5, 's', 'observed', 'Ip16, eekyMZ SCORE card length (the restart itself an estimate)', 'dead time after a basket'),

  // ---------------------------------------------------------------- possession
  'match.afterScore': e('scoredOn', 'enum', 'community', 'WFr 3:07; basketballzero.wiki', 'the team scored on gets the ball'),
  'match.startPoss':  prov('random', 'enum', "who has the first ball: 'random' (seeded stream world|play.match.tip) | 'home' | 'away'"),
  'match.reposition': e(true, 'bool', 'estimate', 'WFr 3:07 "the game resets" after a score (read as: players back to their spots)', 'after a score everyone goes back to the restart formation'),
  'match.restarter':  prov('slot0', 'enum', "who gets the ball at a restart: 'slot0' (the team's first player, the PG)"),
  // the inbound (the user's rule, 2026-12-05: after a score the ball is passed in at the basket, the other team waits
  // in its spots on its own court and can run up; corrected the same day: "it's not make it take it, the team that
  // gets scored on throws the ball in"). Full court with team-mates only (play/modes.js); there it replaces
  // match.restarter, and 'scorer' also overrides match.afterScore.
  'match.inbound':       e('scoredOn', 'enum', 'adaptation', "the user's rule, 2026-12-05", "'scoredOn' = the team scored on passes it in from under its own basket, the inbounder rooted until he does; 'scorer' = the scoring team keeps it and its scorer passes it in (make-it-take-it); 'off' = match.afterScore + match.restarter"),
  'match.inbound.who':   e('rotate', 'enum', 'adaptation', "our pick for the user's rule, 2026-12-05", "who passes it in for the scored-on team: 'rotate' = the players take turns, from the last slot down to slot 0 (so nobody always has the ball); 'slot0'"),
  'match.inbound.spot':  e([-0.03, 0.17], 'table', 'adaptation', "the user's rule, 2026-12-05", 'where the inbounder stands, from his own basket [depth of the court length, side of its width]: at the baseline beside the rim'),
  'match.inbound.max':   e(5, 's', 'adaptation', "the user's rule, 2026-12-05 (the limit is our pick)", 'the longest he may hold it; then it is passed for him to the nearest team-mate'),
  'match.inbound.grace': e(1.2, 's', 'adaptation', "our pick for the user's rule, 2026-12-05", 'if the forced pass has not left by then, the ball is handed to that team-mate'),
  'match.inbound.aiHold': e(0.6, 's', 'adaptation', "our pick for the user's rule, 2026-12-05", 'an AI inbounder looks for this long before he passes (plus his thinking time)'),
  'match.inbound.meet':  e(24, 'ft', 'adaptation', "our pick for the user's rule, 2026-12-05", 'how far up the court the nearest AI team-mate comes to meet the pass'),
  'match.joinMidMatch': e(true, 'bool', 'observed', 'AJsu, mxX9 "I just joined"', 'casual servers are joined mid-match (match.join)'),
  // clear-back (half court only): a team that gets the ball by anything but a restart (a steal, a defensive rebound, a
  // block it recovers) must take it beyond the arc before its basket counts
  'match.clear.line': e('arc', 'enum', 'community', 'basketballzero.wiki (ranked 2v2: clear back behind the arc after a miss or block)', 'the line to clear'),
  'match.clear.onOffReb': prov(false, 'bool', 'whether an offensive rebound must be cleared too (the wiki says after a miss or block, not whose)'),

  // ---------------------------------------------------------------- spawns (court-relative: depth along the court as a
  // fraction of its length from the basket, side across as a fraction of its width). Full court: from the team's OWN
  // (defended) basket, in its own half. Half court: from the attacked basket, the offense (off) and the defense (def).
  'match.spawn.full': prov({
    5: [[0.42, 0], [0.36, -0.3], [0.36, 0.3], [0.26, -0.16], [0.26, 0.16]],
    3: [[0.42, 0], [0.34, -0.28], [0.34, 0.28]],
    2: [[0.42, 0], [0.34, 0.24]],
    1: [[0.42, 0]],
  }, 'table', 'each team in its own half, the PG (slot 0) a few feet behind the half-court line'),
  'match.spawn.half': prov({
    off: [[0.28, 0], [0.17, -0.41], [0.17, 0.41], [0.05, -0.47], [0.05, 0.47]],
    def: [[0.19, 0], [0.12, -0.3], [0.12, 0.3], [0.04, -0.3], [0.04, 0.3]],
  }, 'table', 'offense beyond the arc (top 26 ft, wings and corners), defense between them and the basket'),

  // ---------------------------------------------------------------- team identity (directive §5.1: readable through auras)
  'match.team.colors': prov(['#e2483a', '#3a7fe2'], 'list', 'home red, away blue (the legacy team modes\' TEAM_COLS)'),
  'match.team.markers': prov({ you: 'arrow', mate: 'ring', foe: 'tri', holder: 'ball' }, 'table', 'marker kinds A8 draws under / over each player'),

  // ---------------------------------------------------------------- the modes. casual = B:Z casual public / lobby (observed);
  // ranked rows from the wikis (community). Each row: court 'full' | 'half', size (per team), clock (s, 0 = none),
  // scoreTo (0 = none), afterScore (POSS), clearBack (half court only), reposition, abilities / zones / awaken,
  // ev + src (the row's evidence) and prov (the row's fields nobody sources).
  'match.modes':      e({
    '5v5': row({ court: 'full', size: 5, clock: 440, scoreTo: 0, afterScore: 'scoredOn', clearBack: false, reposition: true, abilities: true, zones: true, awaken: true,
      ev: 'observed', src: 'official 5v5 casual; eekyMZ, pV6f, Ip16 (bbz-gameplay §16)', prov: ['reposition'] }),
    '3v3': row({ court: 'full', size: 3, clock: 440, scoreTo: 0, afterScore: 'scoredOn', clearBack: false, reposition: true, abilities: true, zones: true, awaken: true,
      ev: 'observed', src: 'casual servers hold up to 5v5 (bbz-gameplay §16)', prov: ['reposition'] }),
    '2v2': row({ court: 'full', size: 2, clock: 440, scoreTo: 0, afterScore: 'scoredOn', clearBack: false, reposition: true, abilities: true, zones: true, awaken: true,
      ev: 'observed', src: 'casual servers hold up to 5v5 (bbz-gameplay §16)', prov: ['reposition'] }),
    '1v1': row({ court: 'half', size: 1, clock: 440, scoreTo: 0, afterScore: 'scoredOn', clearBack: true, reposition: true, abilities: true, zones: true, awaken: true,
      ev: 'observed', src: 'pV6f lobby 1v1: 7:20 timer, no cap, abilities on', prov: ['court', 'afterScore', 'clearBack', 'reposition'] }),
    'ranked1v1': row({ court: 'half', size: 1, clock: 0, scoreTo: 5, afterScore: 'scoredOn', clearBack: true, reposition: true, abilities: false, zones: true, awaken: false,
      ev: 'community', src: 'basketballzero.wiki; rbxscoop (first to 5, abilities off, zone only)', prov: ['afterScore', 'reposition'] }),
    'ranked2v2': row({ court: 'half', size: 2, clock: 440, scoreTo: 0, afterScore: 'scorer', clearBack: true, reposition: true, abilities: true, zones: true, awaken: true,
      ev: 'community', src: 'basketballzero.wiki (make-it-take-it, clear back behind the arc)', prov: ['clock', 'scoreTo', 'reposition'] }),
    'ranked3v3': row({ court: 'full', size: 3, clock: 440, scoreTo: 0, afterScore: 'scoredOn', clearBack: false, reposition: true, abilities: true, zones: true, awaken: true,
      ev: 'community', src: 'basketballzero.wiki (full court, possession changes on a score)', prov: ['clock', 'scoreTo', 'reposition'] }),
    'practice': row({ court: 'full', size: 1, clock: 0, scoreTo: 0, afterScore: 'scorer', clearBack: false, reposition: false, abilities: true, zones: true, awaken: true,
      ev: 'provisional', src: '', prov: ['court', 'size', 'clock', 'scoreTo', 'afterScore', 'clearBack', 'reposition', 'abilities', 'zones', 'awaken'] }),
  }, 'table', 'community', 'casual: observed (eekyMZ, pV6f, Ip16); ranked: basketballzero.wiki, rbxscoop', 'per-row ev / src / prov inside; ranked score caps other than 1v1 unknown (0 here; clock 7:20 provisional so they end)'),

  // ---------------------------------------------------------------- the lobby (directive 11, W2; docs/anime/WORLD-PLAN.md):
  // free roam on a stage between matches. Humans only, one ball anyone may pick up, no clock, no score, no end; every
  // athlete is his own side for steals, blocks and contests, and a pass goes to whoever catches it. Not a row of
  // match.modes (MODES lists the match formats); play/modes.js mode('lobby') reads this row.
  'match.lobby': prov(row({ court: 'roam', size: 12, clock: 0, scoreTo: 0, afterScore: 'none', clearBack: false, reposition: false, abilities: true, zones: true, awaken: true, lobby: true,
    ev: 'provisional', src: '', prov: ['court', 'size', 'clock', 'scoreTo', 'afterScore', 'clearBack', 'reposition', 'abilities', 'zones', 'awaken'] }), 'table', 'the free-roam lobby row (the user\'s directive 11: casual basketball between real players only)'),
  'match.lobby.max':         prov(12, 'count', 'the most athletes in a lobby (a room holds 12 humans)'),
  'match.lobby.ball.out':    prov(0.5, 's', 'a free ball outside the stage roam bounds this long is put back at the stage ball spot'),
  'match.lobby.ball.rest':   prov(3, 's', 'a free ball resting out of reach (higher than match.lobby.ball.reachZ, slower than match.lobby.ball.still) this long is put back'),
  'match.lobby.ball.reachZ': prov(9, 'ft', 'a resting ball higher than this is out of everyone\'s reach (on a rim, a backboard, a prop)'),
  'match.lobby.ball.still':  prov(1, 'ft/s', 'a ball slower than this is resting'),
  // the ball machine (the user's request 2026-12-07: "a basketball machine that throws balls at the people in the
  // lobby ... for every map, not in-game"): it takes the lobby ball once it has settled and nobody goes for it, and
  // throws it to the next person in turn
  'match.lobby.balls.multi':   prov(true, 'bool', 'a lobby has as many balls as people ask for (the machine makes a new one on E)'),
  'match.lobby.balls.max':     prov(16, 'count', 'the most balls in a lobby, held and free; past it the machine reuses the longest-idle one'),
  'match.lobby.balls.idle':    prov(20, 's', 'a free ball lying with nobody near this long rolls back to the machine (one is always kept)'),
  'match.lobby.balls.near':    prov(10, 'ft', 'somebody this close keeps a lying ball from rolling back'),
  'match.lobby.machine':       prov(true, 'bool', 'lobbies have a ball machine at the side of the court'),
  'match.lobby.machine.wait':  prov(1.2, 's', 'a free ball settled (slow, low) this long with nobody near is taken by the machine'),
  'match.lobby.machine.near':  prov(7, 'ft', 'somebody this close to the free ball is going for it: the machine waits'),
  'match.lobby.machine.cool':  prov(2.5, 's', 'the least time between two throws'),
  'match.lobby.machine.reload': prov(0.6, 's', 'a called-for ball (E with no ball) goes this soon after the last throw'),
  'match.lobby.machine.solid': prov(3, 'ft', 'nobody stands closer than this to the centre of the machine (it is solid)'),
  'match.lobby.machine.speed': prov(34, 'ft/s', 'the ground speed of a throw (flight 0.6 .. 1.8 s)'),
  'match.lobby.roam.margin': prov(1, 'ft', 'bodies are held this far inside the stage roam bounds (knockback, ragdolls, dashes and teleports included)'),
  'match.lobby.spawn.clearBody': prov(3.5, 'ft', 'a lobby arrival stands at least this far from every other body when such a spot exists'),
  'match.lobby.spawn.clearBall': prov(5, 'ft', 'and at least this far from the ball'),
};
