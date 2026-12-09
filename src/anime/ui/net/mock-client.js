// ui/net/mock-client.js - a scriptable stand-in for the real client (src/anime/net/client.js), with the client
// contract's shape: state, on(), list / create / join / leave / requestSlot / releaseSlot / setSeatAI / pickStyle / spectate,
// stats, debug. Every method call is recorded in `calls` ({ fn, args }); a test or the lab sets `state` directly
// (mock.set({...})) and fires events (mock.emit('reject', {...})). Nothing here touches a network.
export function createMockClient(init = {}) {
  const handlers = new Map();
  const calls = [];
  const m = {
    calls,
    state: {
      phase: 'lobby', session: 's-you', server: { name: 'LOCAL SERVER 01', url: 'ws://localhost:5173' }, room: null, role: 'none', seat: null,
      roster: [], members: 0, rtt: 12, jitter: 2, serverTick: 0, tick: 0, behind: 0, hashOk: true, lastReject: null, rooms: [],
      ...init,
    },
    stats: { bytesIn: 0, bytesOut: 0, buffered: 0, target: 3, underruns: 0, late: 0, resyncs: 0, ...(init.stats || {}) },
    debug: { latency: 0, jitter: 0, loss: 0, reorder: 0, desync() { calls.push({ fn: 'debug.desync', args: [] }); }, ...(init.debug || {}) },
    replica: null, cover: null, muted: false,
    on(ev, fn) { if (!handlers.has(ev)) handlers.set(ev, new Set()); handlers.get(ev).add(fn); return () => handlers.get(ev)?.delete(fn); },
    emit(ev, payload) { for (const fn of [...(handlers.get(ev) || [])]) fn(payload); },
    set(patch) { Object.assign(m.state, patch); m.emit('state', m.state); return m; },
    reject(reason, ref = 6, detail = '') { m.state.lastReject = { reason, ref, detail }; m.emit('reject', m.state.lastReject); return m; },
    connect() { calls.push({ fn: 'connect', args: [] }); }, close() { calls.push({ fn: 'close', args: [] }); },
    list() { calls.push({ fn: 'list', args: [] }); }, create(o) { calls.push({ fn: 'create', args: [o] }); },
    join(id, o) { calls.push({ fn: 'join', args: [id, o] }); }, leave() { calls.push({ fn: 'leave', args: [] }); },
    requestSlot(slot, team) { calls.push({ fn: 'requestSlot', args: [slot, team] }); }, releaseSlot() { calls.push({ fn: 'releaseSlot', args: [] }); },
    setSeatAI(slot, on) { calls.push({ fn: 'setSeatAI', args: [slot, on] }); },
    pickStyle(id) { calls.push({ fn: 'pickStyle', args: [id] }); }, spectate(id, o) { calls.push({ fn: 'spectate', args: [id, o] }); },
    setInput() {}, update() { return 0; },
    last(fn) { for (let i = calls.length - 1; i >= 0; i--) if (calls[i].fn === fn) return calls[i]; return null; },
    count(fn) { return calls.filter((c) => c.fn === fn).length; },
  };
  return m;
}

// ---------------------------------------------------------------- shapes of data the server sends (net-server.md 3 and 4)
// a roomList entry
export function room(over = {}) {
  return {
    id: 'r1', name: 'STREET 01', mode: '3v3', sim: 'real', state: 'live', public: true, members: 6, max: 12, spectators: 1,
    seats: { total: 6, human: 4, ai: 2, recovery: 0, vacant: 0, other: 0 }, score: [12, 9], clock: 221, tick: 40210, tickMs: 4.2, ...over,
  };
}
// a roster entry
export function seat(slot, team, pos, styleId, controller = 'ai', name = '', session = '') {
  return { slot, team, pos, styleId, controller, session: session || (controller === 'human' ? 's-' + name : ''), name };
}
export const STYLE_IDS = ['neutral', 'jackpot', 'sniper', 'lock', 'flash', 'emperor', 'copycat', 'giant', 'phantom', 'ace', 'star', 'gold', 'thief'];
// a 3v3 roster: you (slot 1) and one other human on team 0, a reconnecting human and two AI on team 1
export function roster3v3() {
  return [
    seat(0, 0, 'PG', 'flash', 'human', 'KAI'), seat(1, 0, 'SG', 'sniper', 'human', 'YOU', 's-you'), seat(2, 0, 'C', 'giant', 'ai'),
    seat(3, 1, 'PG', 'jackpot', 'ai'), seat(4, 1, 'SF', 'lock', 'recovery', 'MIRA', 's-mira'), seat(5, 1, 'C', 'emperor', 'ai'),
  ];
}
