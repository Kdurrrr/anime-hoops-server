// The inbound after a basket (the user's rule, 2026-12-05; docs/anime/play-match.md "The inbound").
//
// On a full court with team-mates (rules.inbound; parity match.inbound): the team that was SCORED ON gets the ball,
// and one of its players passes it in from under its own (defended) basket; they take turns (match.inbound.who).
// Both teams are back in their own halves (match.formation), so the team that scored has to run up to him.
// ('scorer' instead keeps the ball with the scoring team and its scorer passes it in: make-it-take-it.)
// Until the ball leaves his hands the inbounder
//   - can't move (movement mode 'locked'; he can still turn and aim),
//   - can't dribble, shoot, fake, jump, dunk or use an ability: only pass (every other press is refused with
//     REASON.INBOUND, 'pass it in'),
//   - can't be stolen from (protection windows 'ball.touch' and 'steal.*', source 'inbound'). The pass itself is an
//     ordinary pass: it can be intercepted.
// If he holds it past match.inbound.max seconds the ball is passed for him to his nearest team-mate; if that pass
// can't start within match.inbound.grace more seconds, the ball is handed over. So a scorer can't keep the ball to
// himself, and a restart never hangs.
//
// install(play) -> play.inbound
//   begin(match, p, team) -> the inbound | null     AnimeMatch.restart calls it, after the ball is in p's hands
//   place(match, p, team)                           p to the inbound spot (match.inbound.spot), facing up the court
//   step(match)                                     once a frame from AnimeMatch.update: the end and the time limit
//   current() -> { id, who, team, t0, max, forced } | null;  is(p);  left() -> seconds before the forced pass
//   log (the last 64), reset(), dispose()
// Events on the Styles bus: 'match:inbound' { who, team, max, spot } and 'match:inboundEnd' { who, team, why, held,
// forced }; why: 'passed' | 'forced' (passed for him) | 'handed' | 'lost' (the ball left his hands another way) |
// 'dead' (the play ended) | 'alone' (no team-mate) | 'reset'.
import { REASON, EV, ACT, PROT, actFamily } from './contracts.js';
import { teleport } from './match.js';

const SOURCE = 'inbound';
const ALLOW = new Set([ACT.PASS, ACT.CATCH, ACT.ANKLE]);

export function install(play) {
  const P = play.P, now = () => play.now();
  let cur = null, seq = 0;
  const log = [];

  function end(why) {
    if (!cur) return;
    const c = cur; cur = null;
    try { play.protect.closeSource(c.who, SOURCE, 'inbound over'); } catch (e) { play.report(e, 'inbound end'); }
    const held = now() - c.t0;
    log.push({ id: c.id, who: c.who?.name ?? null, team: c.team, t0: c.t0, held, why, forced: c.forced });
    if (log.length > 64) log.shift();
    if (why !== 'reset') play.emit(EV.MATCH + 'inboundEnd', { who: c.who, team: c.team, why, held, forced: c.forced });
  }
  function nearestMate(m, p) {
    let best = null, bd = Infinity;
    for (const q of m.teammatesOf(p)) {
      if (!play.world.athletes.includes(q)) continue;
      const d = Math.hypot(q.pos.x - p.pos.x, q.pos.y - p.pos.y) + (q.down ? 1000 : 0);
      if (d < bd) { bd = d; best = q; }
    }
    return best;
  }

  // ---------------------------------------------------------------- the gates (only while somebody is inbounding)
  const can0 = play.actions.can, mode0 = play.actions.moveMode;
  play.actions.can = function (p, id, args = {}, o = {}) {
    if (cur && cur.who === p && !o.force && !ALLOW.has(actFamily(id))) return { ok: false, reason: REASON.INBOUND, cell: null };
    return can0.call(this, p, id, args, o);
  };
  play.actions.moveMode = function (p) {
    if (cur && cur.who === p) return { mode: 'locked', k: 0 };
    return mode0.call(this, p);
  };
  const offGate = play.layer?.addGate ? play.layer.addGate((p) => (!play.disposed && cur && cur.who === p ? REASON.INBOUND : null)) : () => {};

  const api = {
    log,
    current: () => cur,
    is: (p) => !!cur && cur.who === p,
    left: () => (cur ? Math.max(0, cur.max - (now() - cur.t0)) : 0),
    place(m, p, team) {
      const s = P('match.inbound.spot'), own = m.halfCourt ? m.attack[0] : m.attack[1 - team], att = m.attack[team];
      // (the side alternates with the baskets scored, so it isn't always the same corner)
      const side = m.log.length % 2 ? -1 : 1, spot = play.court.place(own, s[0], s[1] * side);
      const up = att && att !== own ? Math.atan2(att.y - spot.y, att.x - spot.x) : Math.atan2(-spot.y + own.y, (own.dir || 1));
      teleport(p, spot.x, spot.y, up);
      return spot;
    },
    begin(m, p, team) {
      end('reset');
      if (!p || !p.ball) return null;
      cur = { id: ++seq, who: p, team, match: m, t0: now(), max: P('match.inbound.max'), forced: false, pressT: -Infinity };
      play.protect.open(p, PROT.BALL, { source: SOURCE });
      play.protect.open(p, 'steal.*', { source: SOURCE });
      play.emit(EV.MATCH + 'inbound', { who: p, team, max: cur.max, spot: { x: p.pos.x, y: p.pos.y } });
      return cur;
    },
    step(m) {
      if (!cur) return;
      const c = cur, p = c.who;
      if (c.match !== m || m.state !== 'live' || !m.isIn(p)) { end('dead'); return; }
      if (!p.ball) { end(c.forced ? 'forced' : play.actions.is(p, ACT.PASS) || play.ball?.flight?.() ? 'passed' : 'lost'); return; }
      const t = now() - c.t0;
      if (t < c.max) return;
      // held too long: the ball goes to the nearest team-mate
      const q = nearestMate(m, p);
      if (!q) { end('alone'); return; }
      c.forced = true;
      if (t < c.max + P('match.inbound.grace')) {
        if (now() - c.pressT >= 0.25 && !play.actions.is(p, ACT.PASS)) {
          c.pressT = now();
          try { play.input.setAim(p, { x: q.pos.x, y: q.pos.y }); play.input.press(p, ACT.PASS, { to: q }); } catch (e) { play.report(e, 'inbound forced pass'); }
        }
        return;
      }
      end('handed');
      m.give(q, 'restart');
    },
    reset() { end('reset'); },
    dispose() { end('reset'); offGate?.(); play.actions.can = can0; play.actions.moveMode = mode0; },
  };
  return api;
}
