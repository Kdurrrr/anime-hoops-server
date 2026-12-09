// Parity: the ball, loose balls, rebounds and walls (A6 owns this file; directive §7, §19, §5.3). Seeded 2026-12-04 from docs/research/bbz-parity-seed.md
// and bbz-gameplay.md, each entry keeping the research's evidence tag; 'provisional' only where the research gives
// nothing. estimate / unknown / provisional are not B:Z values (parity/index.js isProvisional). Format and rules:
// parity/index.js. Units: 'court' = fraction of the 94 ft court length; one body width is about 2 ft.
// Used by play/ball.js (the authority), play/loose.js (collection, walls) and play/pass.js (the catch). docs/anime/play-ball.md.
const e = (v, unit, ev, src, note = '') => ({ v, unit, ev, src, note });
const prov = (v, unit, note = '') => ({ v, unit, ev: 'provisional', src: '', note });

export default {
  // ---- collection (loose balls, rebounds, a missed pass): assisted radii, not the engine's hand reach
  'ball.collect.r':     e(3, 'ft', 'unknown', 'bbz-gameplay §15: rebound / loose-ball pickup radius unknown', 'loose ball / rebound collection radius (horizontal, from the body centre)'),
  'ball.collect.z1':    prov(8, 'ft', 'highest ball a standing player collects (above his feet: a jumper reaches p.z + this, or his block reach volume)'),
  'ball.collect.shot':  prov('offIron', 'enum', "a live shot is nobody's until it is judged or has come off the iron / glass and is dropping ('offIron') | 'judged'"),
  'ball.catch.gather':  prov(0.1, 's', 'the catch action after any change of hands: presses in it are buffered (matrix catch.*.* = B), so catch-and-dribble works'),
  'ball.mark.show':     prov(0.25, 's', 'how long the ball reads BLOCKED / DEFLECTED before it is plainly LOOSE (state only, no physics)'),

  // ---- walls (no out of bounds)
  'ball.walls':         e(true, 'bool', 'observed', 'no out-of-bounds whistle or inbound in any clip (absence only)', 'walls contain the ball; no out of bounds'),
  'ball.wall.rest':     e(0.6, 'frac', 'estimate', 'bbz-parity-seed', 'wall restitution'),
  'ball.wall.inset':    prov(4, 'ft', 'walls this far past the lines (court.js should put its colliders on the same box: play.loose.walls())'),
  'ball.wall.h':        prov(40, 'ft'),
  'ball.wall.stuckT':   prov(1.5, 's', 'a ball resting at a wall gets nudged in after this'),
  'ball.wall.nudge':    prov(6, 'ft/s', 'the anti-trap nudge, toward the court centre'),
  'ball.wall.contested': e(true, 'bool', 'community', 'eekyMZ 12:51 loose-ball chases', 'a ball off the wall is anybody\'s'),
  'ball.wall.judge':    e(true, 'bool', 'estimate', 'YlSS captions 4:02-4:07 (wall pass = shoot at the wall) + eekyMZ 12:51 (anybody\'s after)', 'a shot that hits a wall is judged a miss there: its bounce is a loose ball for either team'),
};
