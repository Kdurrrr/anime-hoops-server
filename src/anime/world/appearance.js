// world/appearance.js - who wears what in the multiplayer world (directive 11, wave 2; docs/anime/WORLD-PLAN.md
// "Appearance"). Presentation only: it writes an athlete's LOOK (p.look / p.dress, never read by the sim, never in the
// tick frames or the room hash) and nothing else.
//
//   memberOfSeat(seat, members)       the member behind a room seat (seat.member is the member's session id; else the
//                                     member whose seat number is this one), or null (an AI seat)
//   defaultOutfit(bodySeed)           what a member who never opened the Closet wears (the street game's usual hooper
//                                     fit on their body, rolled from their own seed: everyone sees the same)
//   lookSpec({ seat, member, match, jerseys, cols })   the pure decision: null (keep the kit uniform: the AI) or
//                                     { bodySeed, outfit, jersey: null | { col, trim, number } }; jerseys only in a match
//                                     segment with the room's rules.jerseys on, in the seat's team colour
//   createAppearance({ dress, jersey }) -> { sync(seats, members, opts) -> n changed, forget(), stats }
//                                     dresses each seat's athlete when its member, the phase or the jersey rule changed
//                                     (cheap when nothing did: compares the member object and a small key)
import { dressAthlete, setJersey, bodyLook, usualOutfit } from '../profile/look.js';
import { bodySeedOf } from '../profile/index.js';
import { validOutfit } from '../profile/outfit.js';

export const TEAM_COLS = Object.freeze(['#e2483a', '#3a7fe2']);
const idOf = (m) => m?.id ?? m?.session ?? null;

export function memberOfSeat(seat, members) {
  if (!seat || !Array.isArray(members)) return null;
  if (seat.member != null && seat.member !== '') { const m = members.find((x) => idOf(x) === seat.member); if (m) return m; }
  return members.find((x) => x.seat != null && x.seat >= 0 && x.seat === seat.slot && !x.watching) || null;
}

const DEFAULTS = new Map();
export function defaultOutfit(bodySeed) {
  if (DEFAULTS.has(bodySeed)) return DEFAULTS.get(bodySeed);
  let o = null;
  try { o = validOutfit(usualOutfit(bodyLook(bodySeed), { id: bodySeed }, { map: 'beach' })); } catch { o = null; }
  if (DEFAULTS.size > 64) DEFAULTS.clear();
  DEFAULTS.set(bodySeed, o);
  return o;
}

export function lookSpec({ seat, member, match = false, jerseys = false, cols = TEAM_COLS } = {}) {
  if (!member) return null;
  const bodySeed = bodySeedOf(member.name);
  const outfit = (member.outfit && validOutfit(member.outfit)) || defaultOutfit(bodySeed);
  const team = seat?.team;
  const jersey = match && jerseys && (team === 0 || team === 1)
    ? { col: cols[team] || TEAM_COLS[team], trim: '#ffffff', number: Number.isInteger(outfit?.number) ? outfit.number : (seat.slot ?? 0) + 1 }
    : null;
  return { bodySeed, outfit, jersey };
}

export function createAppearance({ dress = dressAthlete, jersey = setJersey } = {}) {
  let seen = new WeakMap();
  const stats = { dressed: 0, jerseys: 0, skipped: 0 };
  return {
    stats,
    forget() { seen = new WeakMap(); },
    // seats: room.seats; members: client.world.members; opts: { match, jerseys, cols(seat) | cols }
    sync(seats, members, { match = false, jerseys = false, cols = TEAM_COLS } = {}) {
      let n = 0;
      for (const s of seats || []) {
        const a = s?.athlete; if (!a || s.gone) continue;
        const m = memberOfSeat(s, members);
        if (!m) { stats.skipped++; continue; }                 // (an AI seat keeps its kit uniform)
        const c = typeof cols === 'function' ? cols(s) : cols;
        const jKey = match && jerseys ? `${s.team}|${c?.[s.team] ?? ''}` : '-';
        const was = seen.get(a);
        // (unchanged - and nobody else put another look on him since: a new game's uniform gets dressed again)
        if (was && was.m === m && was.j === jKey && a.dress && a.look === was.look) continue;
        const spec = lookSpec({ seat: s, member: m, match, jerseys, cols: c || TEAM_COLS });
        if (was && a.dress && a.look === was.look && was.m === m && was.seed === spec.bodySeed) { jersey(a, spec.jersey); stats.jerseys++; }
        else { dress(a, spec); stats.dressed++; }
        seen.set(a, { m, j: jKey, seed: spec.bodySeed, look: a.look });
        n++;
      }
      return n;
    },
  };
}
