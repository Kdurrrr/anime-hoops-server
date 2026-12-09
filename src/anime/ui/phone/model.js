// The phone's view of the multiplayer world (directive 11, W5). The phone never talks to the wire: it reads the client's
// state (src/anime/net/client.js) through these functions and calls the client's methods. W1 is growing the client
// (rooms with phases, a plaza, a host, room config, slot plans, profiles, loadouts) while this is written, so every
// read here takes the field names the plan uses (docs/anime/WORLD-PLAN.md section 4) and the older ones the client
// has today, and every call goes through call() with a fallback to today's method where one exists.
//
//   readWorld(client)        one normalized snapshot: { conn, where, plaza, room, members, slots, rooms, me }
//   normListRoom(r)          one room of the room list, normalized
//   filterRooms(list, q, f)  the Rooms app's search and filters
//   friendly(reason)         a reject reason code as a sentence for people
//   applyWhen(world, rule)   when a Style or Zone change takes effect ('now' | 'deadBall' | 'nextMatch')
//   validateCreate(form)     the create-a-room form: { ok, errors: { field: text }, opts }
//   call(client, name, ...)  a client method, or its older equivalent, or { missing: name }

export const MAPS = Object.freeze([
  { id: 'beach', name: 'Beach', note: 'south beach park by the sea' },
  { id: 'forest', name: 'Forest', note: 'the forgotten court in the woods' },
  { id: 'court', name: 'Court', note: 'the hardwood arena' },
]);
export const FORMATS = Object.freeze(['1v1', '2v2', '3v3']);
export const FORMAT_SEATS = { '1v1': 2, '2v2': 4, '3v3': 6, '5v5': 10 };
export const PHASE_LABEL = { lobby: 'lobby', starting: 'starting', match: 'in match', results: 'results' };
export const POLICIES = Object.freeze([['deadBall', 'Dead ball', 'a change waits for the next dead ball'], ['never', 'Next match', 'a change waits for the next match']]);
export const AI_PLANS = Object.freeze([['fill', 'AI fills', 'every free slot plays with the AI'], ['open', 'Wait', 'free slots wait for players'], ['vacant', 'Empty', 'free slots stay empty']]);
export const MAX_PLAYERS = 12;
export const NAME_MAX = 16;
const NAME_RE = /^[A-Za-z0-9 _'.-]*$/;

// ---------------------------------------------------------------- reasons, for people
const REASONS = {
  'room-full': 'that room is full', 'server-full': 'the server is full - try again soon', 'no-such-room': 'that room is gone',
  'room-closed': 'that room just closed', 'room-limit': 'too many rooms on this server right now',
  'build-mismatch': 'the game was updated - reload the page', 'protocol-version': 'the game was updated - reload the page',
  'already-seated': 'you already have a slot', 'seat-taken': 'someone just took that slot', 'slot-taken': 'someone just took that slot',
  'no-free-seat': 'no free slot right now', 'bad-seat': 'that slot does not exist', 'bad-slot': 'that slot does not exist',
  'not-your-seat': 'that is not your slot', 'not-seated': 'you do not have a slot', 'team-choice-off': 'this server picks your team',
  'rate-limit': 'slow down a little', auth: 'the server refused you', 'resume-expired': 'your slot was given up',
  'not-in-room': 'join a room first', 'bad-style': 'that Style is not available', 'bad-zone': 'that Zone is not available',
  'bad-loadout': 'that Style and Zone are not available', spectator: 'spectators cannot do that', 'admin-disabled': 'admin tools are off',
  'not-admin': 'admin only', already: 'already done', 'room-error': 'the room hit a problem', malformed: 'the server did not understand that',
  'tick-window': 'too far behind - catching up', 'bad-frame': 'that input was refused', 'hello-first': 'still connecting - try again',
  'ai-control-off': 'take a slot to change the AI',
  // the world (W1, directive 11)
  'not-host': 'only the host can do that', 'in-match': 'not while a match is on', 'not-in-match': 'there is no match on',
  'not-lobby': 'only in the lobby', 'bad-map': 'that map is not available', 'bad-config': 'the room refused that setting',
  'bad-format': 'that format is not available', 'bad-plan': 'that slot plan does not work', 'too-few': 'not enough players for that format',
  'max-players': 'the room is at its player limit', 'bad-profile': 'the server refused that outfit', 'bad-name': 'that name is not allowed',
  'plaza': 'not in the plaza', 'no-host': 'the room has no host', 'not-member': 'that player is not in the room',
  'human-slot': 'a player is in that slot', 'loadout-locked': 'loadouts are locked until the next match',
  'not-world-room': 'not in this kind of room', 'wrong-phase': 'not right now', 'stage-queued': 'map queued: it loads after the match',
  'plan-empty': 'claim a slot or put AI on both teams first', 'cannot-shrink': 'too many players for that', 'mid-join-off': 'the host turned off joining mid-match',
  'bad-outfit': 'the server refused that outfit', 'no-such-member': 'that player left',
  missing: 'not available yet',
};
/** Answers that aren't failures (shown in gold, not red). */
export const SOFT = new Set(['stage-queued', 'already']);
export function friendly(r) {
  const reason = typeof r === 'string' ? r : r?.reason;
  if (!reason) return 'something went wrong';
  return REASONS[reason] || String(reason).replace(/[-_]+/g, ' ').toLowerCase().slice(0, 40);
}

// ---------------------------------------------------------------- small readers
const num = (v, d = 0) => (Number.isFinite(+v) && v !== null && v !== '' ? +v : d);
const str = (v, max = 24, d = '') => { const s = String(v ?? '').replace(/[\u0000-\u001f\u007f]/g, '').trim(); return (s || d).slice(0, max); };
const phaseOf = (p, fallback = 'lobby') => {
  const s = String(p || '').toLowerCase();
  if (s === 'live' || s === 'match' || s === 'playing' || s === 'ingame') return 'match';
  if (s === 'over' || s === 'ended' || s === 'results') return 'results';
  if (s === 'starting' || s === 'countdown') return 'starting';
  if (s === 'lobby' || s === 'waiting' || s === 'open') return 'lobby';
  return fallback;
};
export const mapName = (id) => MAPS.find((m) => m.id === id)?.name || str(id, 12, 'Court');
const scoreOf = (s) => (Array.isArray(s) && s.length >= 2 ? [num(s[0]), num(s[1])] : null);

/** One room of the room list (W1's roomList entry, or today's). */
export function normListRoom(r) {
  const seats = r?.seats || {}, max = Math.max(1, Math.min(MAX_PLAYERS, num(r?.maxPlayers ?? r?.max, MAX_PLAYERS))), players = Math.max(0, num(r?.players ?? r?.members));
  const fmt = str(r?.format ?? (r?.mode !== 'lobby' ? r?.mode : '') ?? '', 4, '');
  const open = Math.max(0, num(r?.openSlots ?? r?.open ?? seats.open ?? seats.vacant));
  return {
    id: String(r?.id ?? ''), name: str(r?.name, NAME_MAX, 'room'), host: str(r?.hostName ?? (typeof r?.host === 'string' ? r.host : r?.host?.name), NAME_MAX, ''),
    players, max, map: str(r?.map ?? r?.stage, 12, 'court').toLowerCase(), phase: phaseOf(r?.phase ?? r?.state), format: fmt || '3v3',
    score: scoreOf(r?.score), clock: Number.isFinite(r?.clock) ? r.clock : null, open, ai: Math.max(0, num(r?.aiSlots ?? seats.ai)),
    spectators: Math.max(0, num(r?.spectators)), jerseys: !!(r?.jerseys ?? r?.rules?.jerseys), pub: r?.public !== false,
    full: players >= max, positions: Array.isArray(r?.openPositions) ? r.openPositions.map((p) => str(p, 3)) : [],
  };
}

/** The Rooms app's search (name, host or id) and filters ({ space, map, format, phase, positions }). */
export function filterRooms(list, q = '', f = {}) {
  const needle = String(q || '').trim().toLowerCase();
  return list.filter((r) => {
    if (needle && !(r.name.toLowerCase().includes(needle) || r.host.toLowerCase().includes(needle) || r.id.toLowerCase().includes(needle))) return false;
    if (f.space && r.full) return false;
    if (f.map && f.map !== 'any' && r.map !== f.map) return false;
    if (f.format && f.format !== 'any' && r.format !== f.format) return false;
    if (f.phase && f.phase !== 'any' && (f.phase === 'lobby' ? r.phase !== 'lobby' : r.phase !== 'match')) return false;
    if (f.positions && r.open <= 0 && !r.positions.length) return false;
    return true;
  });
}

// the controller of a roster seat, as the phone names it
const SLOT_KIND = { human: 'human', recovery: 'human', ai: 'ai', vacant: 'vacant', open: 'open' };

/** Everything the phone shows, from the client (W1's client.world first, the older client.state fields second). */
export function readWorld(client) {
  const st = client?.state || {}, W = client?.world || null;
  const conn = String(st.phase || 'offline');
  const connected = conn !== 'offline' && conn !== 'connecting';
  const session = st.session || null;
  const info = W || st.roomInfo || {};
  const kind = W ? W.kind : st.world?.plaza ? 'plaza' : st.room ? 'world' : null;
  const roomId = W ? W.room : st.room;
  const where = !connected ? 'offline' : kind === 'plaza' ? 'plaza' : roomId && kind !== 'legacy' ? 'room' : 'none';
  const memberList = Array.isArray(W?.members) && (W.members.length || !Array.isArray(st.members)) ? W.members : Array.isArray(st.members) ? st.members : [];
  const plaza = where === 'plaza' ? { id: String(roomId ?? 'plaza'), name: str(W?.name ?? st.world?.plaza?.name, 16, 'the plaza'), people: memberList.length } : null;
  const C = info.config || {};

  let room = null;
  if (where === 'room') {
    const rules = { jerseys: true, aiReplace: true, midJoin: true, loadoutPolicy: 'deadBall', ...(info.rules || {}) };
    for (const k of ['jerseys', 'aiReplace', 'midJoin', 'loadoutPolicy']) { if (C[k] !== undefined) rules[k] = C[k]; else if (info[k] !== undefined) rules[k] = info[k]; }
    const phase = phaseOf(info.phase ?? st.roomPhase, st.mode && st.mode !== 'lobby' && st.roster?.length ? 'match' : 'lobby');
    const hostSession = info.host ?? null;
    room = {
      id: String(roomId), name: str(info.name || C.name || st.roomName, NAME_MAX, 'room'), phase,
      map: str(info.stage ?? C.stage ?? info.map, 12, 'court').toLowerCase(), nextMap: info.nextStage || info.nextMap ? String(info.nextStage || info.nextMap) : null,
      format: str(C.format ?? info.format ?? (st.mode !== 'lobby' ? st.mode : ''), 4, '') || '3v3',
      maxPlayers: Math.max(1, Math.min(MAX_PLAYERS, num(C.maxPlayers ?? info.maxPlayers, MAX_PLAYERS))), pub: (C.public ?? info.public) !== false,
      host: hostSession, isHost: !!(W ? W.isHost : hostSession && hostSession === session), rules,
      score: scoreOf(info.score?.length ? info.score : Array.isArray(info.score?.teams) ? info.score.teams : info.score), clock: Number.isFinite(info.clock) ? info.clock : null,
      inMs: num(info.inMs),
    };
  }
  const inMatch = room && (room.phase === 'match' || room.phase === 'results');

  const members = memberList.map((m) => {
    const id = String(m.id ?? m.session ?? '');
    return {
      id, name: str(m.name, NAME_MAX, 'player'), host: !!(m.host || (room?.host && id === room.host)),
      seat: Number.isInteger(m.seat) ? m.seat : -1, watching: !!m.watching, spectator: !!(m.watching || (inMatch && m.spectator) || m.light),
      connected: m.connected !== false, loadout: m.loadout || null, outfit: m.outfit || null, you: id === session,
    };
  });

  // the slots: in a match, the live roster; in the lobby, the host's plan (claims are next match's players)
  const slots = [];
  const plan = Array.isArray(info.plan) && info.plan.length ? info.plan : Array.isArray(info.slots) ? info.slots : null;
  const useRoster = (inMatch || room?.phase === 'starting' && !plan || !plan) && Array.isArray(st.roster) && st.roster.length;
  if (room && useRoster) {
    for (const r of st.roster) {
      let k = SLOT_KIND[r.controller] || 'vacant';
      if (r.pending && r.pending !== r.controller) k = 'pending';
      const mine = !!session && (r.session === session || (r.session == null && r.slot === st.seat && st.seat >= 0));
      slots.push({ slot: r.slot, team: num(r.team), pos: str(r.pos, 3, ''), kind: k, to: r.pending || null, name: str(r.name, NAME_MAX, ''), session: r.session || null, mine, style: r.styleId || null });
    }
  } else if (room && plan) {
    plan.forEach((p, i) => {
      const ctl = String(p.ctl ?? p.controller ?? 'open');
      const claim = p.claim ?? p.member ?? null;
      const mem = claim ? members.find((m) => m.id === claim) : null;
      const k = p.pending ? 'pending' : ctl === 'ai' ? 'ai' : ctl === 'vacant' ? 'vacant' : claim ? 'reserved' : 'open';
      slots.push({ slot: Number.isInteger(p.slot) ? p.slot : i, team: num(p.team), pos: str(p.pos, 3, ''), kind: k, to: p.pending || null, name: str(p.name || mem?.name, NAME_MAX, ''), session: claim, mine: !!session && claim === session, style: mem?.loadout?.style || null });
    });
  }

  const rawList = Array.isArray(W?.list) && W.list.length ? W.list : Array.isArray(st.rooms) ? st.rooms : [];
  const rooms = rawList.filter((r) => r && r.kind !== 'plaza' && r.kind !== 'legacy').map(normListRoom);
  const meMember = members.find((m) => m.you) || null;
  const mySlot = slots.find((s) => s.mine) || null;
  const me = {
    session, name: str(W?.profile?.name || client?.name || meMember?.name, NAME_MAX, 'you'), slot: mySlot ? mySlot.slot : -1, seat: mySlot ? mySlot.slot : -1,
    loadout: W?.profile?.loadout || meMember?.loadout || st.loadout || null, nextLoadout: st.nextLoadout || null,
    spectator: !!meMember?.watching || (inMatch && !mySlot), watching: !!meMember?.watching,
  };
  const rtt = num(st.rtt);
  const bars = !connected ? 0 : rtt <= 0 ? 3 : rtt < 60 ? 4 : rtt < 120 ? 3 : rtt < 250 ? 2 : 1;
  return { conn, connected, bars, rtt, jitter: num(st.jitter), server: st.server || null, entered: !!W?.entered, where, plaza, room, members, slots, rooms, me, reject: st.lastReject || null };
}

/** When a Style / Zone change applies: 'now' in the lobby or plaza, else by the room's rule. */
export function applyWhen(w) {
  if (!w.room || w.room.phase === 'lobby' || w.room.phase === 'results') return 'now';
  if (w.me.seat < 0) return 'now';                                       // (a spectator plays no one: it waits for your next slot)
  return w.room.rules.loadoutPolicy === 'never' ? 'nextMatch' : 'deadBall';
}
export const WHEN_TEXT = { now: 'applies now', deadBall: 'applies at the next dead ball', nextMatch: 'locked until the next match' };

// ---------------------------------------------------------------- the create-a-room form
export function validateCreate(f) {
  const errors = {};
  const name = String(f.name ?? '').trim();
  if (name.length > NAME_MAX) errors.name = `${NAME_MAX} letters at most`;
  else if (!NAME_RE.test(name)) errors.name = 'letters, numbers and spaces only';
  if (!MAPS.some((m) => m.id === f.map)) errors.map = 'pick a map';
  if (!FORMATS.includes(f.format)) errors.format = 'pick a format';
  const max = num(f.maxPlayers, 0);
  if (!Number.isInteger(max) || max < 2 || max > MAX_PLAYERS) errors.maxPlayers = `2 to ${MAX_PLAYERS} players`;
  else if (f.aiPlan !== 'fill' && max < (FORMAT_SEATS[f.format] || 2)) errors.maxPlayers = `${f.format} needs ${FORMAT_SEATS[f.format]} players without AI`;
  if (!AI_PLANS.some(([v]) => v === f.aiPlan)) errors.aiPlan = 'pick who plays the free slots';
  const ok = !Object.keys(errors).length;
  // W1's createRoom({ name, stage, format, maxPlayers, public, jerseys, plan })
  const opts = ok ? { name: name || null, stage: f.map, format: f.format, maxPlayers: max, public: !!f.pub, jerseys: !!f.jerseys, plan: defaultPlan(f.format, f.aiPlan).map(({ team, pos, ctl }) => ({ team, pos, ctl })) } : null;
  if (opts && !opts.name) delete opts.name;
  return { ok, errors, opts };
}

/** The default slot plan for a format and an AI plan: two teams, positions as labels. */
const POS = { 1: ['PG'], 2: ['PG', 'SF'], 3: ['PG', 'SF', 'C'], 5: ['PG', 'SG', 'SF', 'PF', 'C'] };
export function defaultPlan(format, aiPlan = 'fill') {
  const n = (FORMAT_SEATS[format] || 6) / 2, ctl = aiPlan === 'fill' ? 'ai' : aiPlan === 'vacant' ? 'vacant' : 'open';
  const out = [];
  for (let t = 0; t < 2; t++) for (let i = 0; i < n; i++) out.push({ slot: t * n + i, team: t, pos: (POS[n] || POS[3])[i] || '', ctl });
  return out;
}

// ---------------------------------------------------------------- calls (new API first, older equivalents second)
const FALLBACK = {
  createRoom: (c, o = {}) => c.create?.({ mode: o.format || '3v3', name: o.name, public: o.public, seat: 'auto', ai: (o.plan || []).some((p) => p.ctl === 'ai') ? 'fill' : 'open' }),
  joinRoom: (c, id, o = {}) => (o.spectate ? c.spectate?.(id, { light: false }) : c.join?.(id, { seat: 'none' })),
  leaveRoom: (c) => c.leave?.(),
  spectate: (c, on = true) => (on ? c.releaseSlot?.() : undefined),
  setLoadout: (c, l) => c.pickStyle?.(l.style),
};
export function call(client, name, ...args) {
  if (!client) return { missing: name };
  if (typeof client[name] === 'function') return client[name](...args);
  if (FALLBACK[name] && (name !== 'setLoadout' || typeof client.pickStyle === 'function')) {
    const r = FALLBACK[name](client, ...args);
    return r === undefined ? { missing: name } : r;
  }
  return { missing: name };
}
export const has = (client, name) => !!client && (typeof client[name] === 'function' || (!!FALLBACK[name] && (name !== 'setLoadout' || typeof client.pickStyle === 'function')));
