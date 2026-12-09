// world/nameplates.js - the names over people in the world (directive 11, wave 2): every member's athlete in the lobby
// and the match, and the watchers' figures; your own marked. With jerseys off in a match the plate carries the team
// colour (profile/look.js teamAccent) - with them on, the jersey says it already and the plate keeps the team edge.
// The AI get no plate. Drawn by the net UI's tag painter (ui/net/nethud.js tags): this only makes the list.
//
//   plates({ seats, members, figures, me, match, jerseys, cols, toScreen }) -> [{ x, y, text, kind, team, self, edge }]
//     seats: room.seats; members: client.world.members; figures: spectators.js list ({ rig, member }); me: your session
//     id; toScreen(rig) -> { x, y } above the head (game pixels) or null (off screen)
import { memberOfSeat, TEAM_COLS } from './appearance.js';
import { teamAccent } from '../profile/look.js';

const idOf = (m) => m?.id ?? m?.session ?? null;
export const LOBBY_EDGE = '#6a6598', WATCH_EDGE = '#3a3658', SELF_EDGE = '#ffb627';

export function plates({ seats = [], members = [], figures = [], me = null, match = false, jerseys = false, cols = TEAM_COLS, toScreen } = {}) {
  const out = [];
  for (const s of seats) {
    const a = s?.athlete; if (!a || s.gone || s.benched) continue;
    const m = memberOfSeat(s, members); if (!m) continue;
    const p = toScreen(a); if (!p || !Number.isFinite(p.x) || !Number.isFinite(p.y)) continue;
    const self = me != null && idOf(m) === me, team = match && (s.team === 0 || s.team === 1) ? s.team : -1;
    let edge = LOBBY_EDGE;
    if (team >= 0) { const acc = teamAccent(a, cols); edge = acc.col || cols[team] || TEAM_COLS[team]; }
    out.push({ x: p.x, y: p.y, text: m.name || 'PLAYER', kind: m.connected === false ? 'recovery' : 'human', team, self, edge: self && team < 0 ? SELF_EDGE : edge, accent: team >= 0 && !jerseys });
  }
  for (const f of figures) {
    const p = toScreen(f.rig); if (!p || !Number.isFinite(p.x) || !Number.isFinite(p.y)) continue;
    const self = me != null && idOf(f.member) === me;
    out.push({ x: p.x, y: p.y, text: f.member?.name || 'FAN', kind: 'watch', team: -1, self, edge: self ? SELF_EDGE : WATCH_EDGE });
  }
  return out;
}
