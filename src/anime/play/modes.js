// Match modes (A7; directive §31; docs/anime/play-match.md). Every rule of every mode is a row of parity
// 'match.modes' (parity/match.js) with its own evidence; nothing here invents a number.
// B:Z casual: a 7:20 clock, no score cap, the scored-on team gets the ball (POSS.SCORED_ON). The full-court 5v5 is the
// baseline; half-court rows (1v1, ranked 1v1 / 2v2) are the only ones with a clear-back (directive §31).
//
//   MODES                    the names ('5v5', '3v3', '2v2', '1v1', 'ranked1v1', 'ranked2v2', 'ranked3v3', 'practice')
//   mode(name) -> row|null   the parity row as written
//   rules(name, over) -> {}  the row with the match-wide parity values filled in and `over` applied on top: what an
//                            AnimeMatch runs by (null for an unknown mode). clearBack is forced off on a full court.
//   resized(R, size) -> {}    the fields a live resize changes (size, inbound, name): play/roster.js
//   install(play) -> play.modes { list(), mode, rules, resized, isHalf(name), isLobby(name) }
// directive 11 (W2; docs/anime/WORLD-PLAN.md): mode('lobby') is the free-roam lobby (parity 'match.lobby', not a row of
// match.modes: MODES stays the match formats). Its rules: no clock, no score, no inbound, no clear-back, rules.lobby true.
import { P } from '../parity/index.js';
import { POSS } from './contracts.js';

export const MODES = Object.freeze(Object.keys(P('match.modes')));
export const LOBBY = 'lobby';
export const mode = (name) => P('match.modes')[name] || (name === LOBBY ? P('match.lobby') : null);
export const isLobby = (name) => name === LOBBY;

export function rules(name, over = {}) {
  const r = mode(name);
  if (!r) return null;
  const R = {
    name, court: r.court, size: r.size, clock: r.clock, scoreTo: r.scoreTo, afterScore: r.afterScore,
    clearBack: r.clearBack, reposition: r.reposition ?? P('match.reposition'),
    abilities: r.abilities, zones: r.zones, awaken: r.awaken,
    mercy: P('match.mercy'), intro: P('match.intro'), scoreReset: P('match.scoreReset'), clockPause: P('match.clockPause'),
    overtime: P('match.overtime'), buzzer: P('match.buzzer'), buzzerWait: P('match.buzzerWait'), points: { ...P('match.points') },
    startPoss: P('match.startPoss'), restarter: P('match.restarter'), clearOnOffReb: P('match.clear.onOffReb'),
    inbound: P('match.inbound'),
    ev: r.ev, prov: [...(r.prov || [])],
    ...over,
  };
  // casual rows take the casual parity keys (so tuning 'match.clock' / 'match.afterScore' moves every casual mode)
  if (r.ev === 'observed' && !('clock' in over)) R.clock = r.clock === 440 ? P('match.clock') : r.clock;
  if (r.ev === 'observed' && !('scoreTo' in over) && r.scoreTo === 0) R.scoreTo = P('match.scoreCap');
  if (r.ev === 'observed' && !('afterScore' in over) && r.afterScore === POSS.SCORED_ON) R.afterScore = P('match.afterScore');
  if (R.court !== 'half') R.clearBack = false;          // never on a full court (directive §31)
  R.inboundRule = R.inbound;                              // (the rule asked for, before the size turns it off: resized())
  if (R.court === 'half' || R.size < 2) R.inbound = 'off'; // the inbound needs a full court and a team-mate to pass to
  if (r.lobby) { R.lobby = true; R.inbound = 'off'; R.inboundRule = 'off'; R.clearBack = false; R.clock = 0; R.scoreTo = 0; R.reposition = false; }
  return R;
}
// the rules of a running match after a live resize (play/roster.js; directive 09 section 11): the same rules with the
// new size, the inbound back on (or off) by the same rule as rules(), the name 'NvN' when that row exists on this court
export function resized(R, size) {
  const name = `${size}v${size}`, row = mode(name);
  const out = { size, inbound: R.court === 'half' || size < 2 ? 'off' : (R.inboundRule ?? R.inbound) };
  if (/^[0-9]+v[0-9]+$/.test(R.name) && row && row.court === R.court) out.name = name;
  return out;
}
export const isHalf = (name) => mode(name)?.court === 'half';

export function install() {
  return { list: () => [...MODES], mode, rules, resized, isHalf, isLobby, reset() {}, dispose() {} };
}
