// Parity: live rosters (A04 owns this file; directive 09 sections 6-11, 30; docs/anime/play-roster.md). Every number is an
// original design for the anime game's multiplayer rooms, not a B:Z value: tagged 'adaptation', src = the directive
// section it adapts. Format and rules: parity/index.js. Read by play/roster.js.
const e = (v, unit, ev, src, note = '') => ({ v, unit, ev, src, note });

export default {
  // ---------------------------------------------------------------- seats
  'roster.maxTeam':        e(5, 'count', 'adaptation', 'directive 09 section 6.1 (maximum active players per team); the 5v5 mode row', 'the most athletes a team may have after a live join or a resize'),
  'roster.slotStride':     e(8, 'count', 'adaptation', 'directive 09 section 6 (stable roster slots); MP-AUDIT c.4 (u8 slot on the wire)', 'slot = team * stride + index for the first stride seats of a team; later joins take 16, 17, ... (a slot is never reused in one match)'),

  // ---------------------------------------------------------------- controller changes (takeover, leave, recovery)
  'roster.recovery.grace': e(45, 's', 'adaptation', 'directive 09 section 10.2 (reconnect grace 30-60 s suggested)', "a dropped human's seat stays 'recovery' (AI plays it, reserved for him) this long, then it is an ordinary 'ai' seat"),
  'roster.deferMax':       e(12, 's', 'adaptation', 'directive 09 section 9.3 (preserve the committed action until the safe transfer point)', 'a deferred controller change waits at most this long; then it is applied at the next tick even if the athlete is still busy (a guard: the longest measured deferral is far below it)'),

  // ---------------------------------------------------------------- live join and expansion
  'roster.join.clearBody': e(6, 'ft', 'adaptation', 'directive 09 section 11.1 (avoid spawning inside another character)', 'a new athlete spawns at least this far from every other body when such a spot exists'),
  'roster.join.clearBall': e(14, 'ft', 'adaptation', 'directive 09 section 11.1 (avoid the ball trajectory; no unfair immediate steal)', 'and at least this far from the ball (held or free) and from the line of a pass or shot in flight'),
  'roster.join.clearImpact': e(10, 'ft', 'adaptation', 'directive 09 section 11.1 (avoid an active dunk impact)', 'and this far from the centre of a dunk impact still on the court (play.impacts.recent())'),
  'roster.join.grace':     e(1, 's', 'adaptation', 'directive 09 section 11.1 (brief safe-entry transition; no unfair immediate steal)', 'for this long after he appears a new athlete cannot start a steal'),
  'roster.join.deferMax':  e(15, 's', 'adaptation', 'directive 09 sections 7.3, 11.1 (join at the earliest appropriate moment, never stop the others)', 'a join waiting for a safe moment (no shot at the rim, no cinematic, no inbound) is forced in after this long'),
};
