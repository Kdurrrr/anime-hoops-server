// The nearby host (docs/anime/PUBLIC.md, "Nearby play"): with no game server in reach, one of the two pages is the
// server. It runs the AUTHORITY room (net/room.js createRoom({ authority: true })) at 60 ticks a second and speaks the
// game's own wire protocol (net/protocol.js) to two unchanged net clients (net/client.js): its own page's, through an
// in-memory pipe, and the other device's, through a WebRTC data channel (p2p/socket.js). Both pages are therefore
// replicas of one authority, exactly as with the real server: the same tick frames, the same hash every 60 ticks,
// the same join log, the same resync when a hash disagrees.
//
// It is the LEGACY match room of the real server (server/rooms.mjs RoomHost + server/room-runner.mjs), cut down to
// what a nearby game needs: one room ('nearby'), plays at once with the AI on the free seats, a new game after the
// results; hello / welcome, join (a seat, or watching), leave, input (the tick window, the redundant copies), style
// pick for the next game, ping. No world (plaza, phone rooms), no admin, no resume (a page that drops is gone; its
// seat goes back to the AI). Its frames and hashes are the authority room's own: a page cannot tell it from the server.
//
//   const host = createNearbyHost({ createRoom, inputPolicy, build, game: { mode, seed, styles, difficulty, rules } })
//   host.attach(conn, { label })   a connection (p2p/socket.js pipe().conn or channelConn(dc))
//   host.start()                   the room loop on the page's timers (or { manual: true } and host.run(n): tests)
//   host.stop()                    every connection closed, the room disposed
//   host.stats / host.room / host.members

import * as P from '../net/protocol.js';

const { T, REASON, CLOSE_APP, LIMITS } = P;
export const ROOM_ID = 'nearby';
const DEFAULTS = Object.freeze({
  tickHz: 60, hashEvery: 60, resultsMs: 12000, inputLateTicks: 30, inputAheadTicks: 30, inputQueue: 16,
  maxCatchupTicks: 30,            // a busy or hidden host page catches up this many ticks at once, then drops the rest
  maxMembers: 4,                  // the two players, and room for a page that rejoins (a resync) before its old self is gone
  maxPlayers: 0,                  // a player server's cap on seated people (0: every seat); the rest watch
});
const rand32 = () => (globalThis.crypto.getRandomValues(new Uint32Array(1))[0] >>> 0);
const token = () => { const b = globalThis.crypto.getRandomValues(new Uint8Array(18)); return btoa(String.fromCharCode(...b)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''); };

export function createNearbyHost(o) {
  const cfg = { ...DEFAULTS, ...(o.cfg || {}) };
  const { createRoom, inputPolicy: policy = {} } = o;
  if (typeof createRoom !== 'function') throw new Error('createNearbyHost: createRoom required');
  const now = o.now || (() => performance.now());
  const setT = o.setTimeout || ((f, ms) => setTimeout(f, ms)), clearT = o.clearTimeout || ((h) => clearTimeout(h));
  const serverName = o.name || 'NEARBY GAME';
  const build = String(o.build || '0');

  let game = { mode: '1v1', difficulty: 'normal', ...(o.game || {}) };
  if (game.seed === undefined) game.seed = rand32();
  let room = null, startTick = 0, log = [], seats = [], over = false, nextGameTimer = null, timer = null, running = false, stopped = false;
  let t0 = 0, done = 0, sessionSeq = 0;
  const members = new Map();                    // session id -> member
  const seatOwner = [];                         // slot -> session id | null
  const pending = new Map(), last = new Map(), human = new Set();
  let nextStyles = {};
  let prevCtrl = new Map();
  const stats = { ticks: 0, skipped: 0, missing: 0, late: 0, merged: 0, invalid: 0, overflow: 0, games: 0, bytesOut: 0, bytesIn: 0, hashes: 0, conns: 0 };

  // ------------------------------------------------------------------ sending
  const sendBytes = (m, bytes) => { if (m.conn && m.conn.open && m.conn.send(bytes)) stats.bytesOut += bytes.length; };
  const sendJson = (m, type, obj) => sendBytes(m, P.encodeJson(type, obj));
  const broadcast = (type, obj, except = null) => { const b = P.encodeJson(type, obj); for (const m of members.values()) if (m.inRoom && m !== except) sendBytes(m, b); };
  const reject = (m, reason, ref = 0, detail = '') => sendJson(m, T.REJECT, { reason, ref, ...(detail ? { detail: String(detail).slice(0, LIMITS.maxDetail) } : {}) });
  const nameOf = (sid) => members.get(sid)?.name || '';
  const nextTick = () => startTick + log.length;

  // ------------------------------------------------------------------ the room
  const seatsOut = () => room.seats.map((s) => ({ slot: s.slot, team: s.team, pos: s.pos, styleId: s.styleId, controller: s.controller }));
  const rosterOut = () => seats.map((s) => { const sid = seatOwner[s.slot] || null; return { ...s, session: sid, name: sid ? nameOf(sid) : '' }; });
  const membersOut = () => [...members.values()].filter((m) => m.inRoom).map((m) => ({ session: m.id, name: m.name, seat: m.seat, light: false, connected: !!m.conn?.open }));
  const teamSize = () => Math.max(seats.filter((s) => s.team === 0).length, seats.filter((s) => s.team === 1).length);

  function newGame(g) {
    if (room) { try { room.dispose(); } catch { /* (gone) */ } }
    if (nextGameTimer) { clearT(nextGameTimer); nextGameTimer = null; }
    game = g;
    room = createRoom({ ...game, authority: true });
    startTick = room.tick >>> 0; log = []; over = false;
    pending.clear(); last.clear();
    for (const slot of human) if (room.seats.some((s) => s.slot === slot)) room.setController(slot, 'human');
    seats = seatsOut();
    prevCtrl = new Map(room.seats.map((s) => [s.slot, s.controller]));
    while (seatOwner.length < seats.length) seatOwner.push(null);
    stats.games++;
    for (const m of members.values()) if (m.inRoom) sendJoin(m);
  }
  function sendJoin(m) {
    const n = teamSize();
    sendJson(m, T.JOIN_STATE, {
      room: ROOM_ID, name: serverName, sim: 'real', mode: n ? `${n}v${n}` : game.mode, kind: 'legacy',
      config: { ...game, rulesVersion: 1 }, roster: rosterOut(), members: membersOut(),
      startTick, nowTick: nextTick(), logTicks: log.length, tickRate: cfg.tickHz, hashEvery: cfg.hashEvery,
      role: m.seat >= 0 ? 'player' : 'spectator', seat: m.seat, light: false, view: null,
    });
    for (let i = 0; i < log.length;) {
      const k = P.chunkFit(log, i, LIMITS.maxMessage);
      sendBytes(m, P.encodeChunk(startTick + i, log.slice(i, i + k)));
      i += k;
    }
    m.lastSeq = -1;
  }
  function frameFor(slot, Tk) {
    const q = pending.get(slot);
    let due = null;
    if (q && q.length) { let i = 0; while (i < q.length && q[i].tick <= Tk) i++; if (i) due = q.splice(0, i); }
    if (due) {
      for (const f of due) if (f.tick < Tk) stats.late++;
      let f;
      if (due.length === 1) f = due[0].bytes;
      else { stats.merged += due.length - 1; f = policy.merge ? policy.merge(due.map((d) => d.bytes)) : due[due.length - 1].bytes; }
      last.set(slot, f);
      return f;
    }
    const l = last.get(slot);
    if (!l) return null;
    stats.missing++;
    const r = policy.repeat ? policy.repeat(l) : l;
    last.set(slot, r);
    return r;
  }
  function step() {
    const Tk = room.tick >>> 0, hm = new Map();
    for (const s of room.seats) {
      if (s.controller !== 'human' || !human.has(s.slot)) continue;
      const f = frameFor(s.slot, Tk);
      if (f) hm.set(s.slot, policy.decode ? policy.decode(f) : f);
    }
    const frame = room.produce(hm);
    room.apply(frame);
    const payload = frame.slice();
    log.push(payload);
    stats.ticks++;
    const tickBytes = P.encodeTick(Tk, payload), hashBytes = Tk % cfg.hashEvery === 0 ? P.encodeHash(Tk, room.hash() >>> 0) : null;
    if (hashBytes) stats.hashes++;
    for (const m of members.values()) {
      if (!m.inRoom) continue;
      sendBytes(m, tickBytes);
      if (hashBytes) sendBytes(m, hashBytes);
      if (Tk % 6 === 0 && m.ackDirty && m.seat >= 0) { m.ackDirty = false; sendBytes(m, P.encodeAck(m.lastSeq >>> 0, Tk)); }
    }
    // controller changes (a seat handed over, the sim's own 'cinematic')
    for (const s of room.seats) {
      if (s.controller === prevCtrl.get(s.slot)) continue;
      prevCtrl.set(s.slot, s.controller);
      const r = seats.find((x) => x.slot === s.slot); if (r) r.controller = s.controller;
      const sid = seatOwner[s.slot] || null;
      broadcast(T.ROSTER_EVENT, { tick: Tk, kind: 'controller', slot: s.slot, controller: s.controller, session: sid, name: sid ? nameOf(sid) : '' });
    }
    if (room.over && !over) {
      over = true;
      broadcast(T.ROSTER_EVENT, { tick: Tk, kind: 'game.over', nextInMs: cfg.resultsMs });
      if (!o.manual) nextGameTimer = setT(() => { nextGameTimer = null; if (!stopped) rematch(); }, cfg.resultsMs);
    }
  }
  /** The next game: a new seed, the same size, each seat's picked Style (or the one it had). */
  function rematch() {
    const styles = seats.map((s) => nextStyles[s.slot] || s.styleId);
    nextStyles = {};
    newGame({ ...game, seed: rand32(), styles });
  }
  function loop() {
    timer = null;
    if (!running || stopped) return;
    const period = 1000 / cfg.tickHz;
    let due = Math.floor((now() - t0) / period) + 1 - done;
    if (due > cfg.maxCatchupTicks) { stats.skipped += due - cfg.maxCatchupTicks; done += due - cfg.maxCatchupTicks; due = cfg.maxCatchupTicks; }
    try { for (let i = 0; i < due; i++) { step(); done++; } } catch (e) { running = false; api.error = e; o.onError?.(e); return; }
    timer = setT(loop, Math.max(0, t0 + done * period - now()));
  }

  // ------------------------------------------------------------------ seats
  function chooseSeat() {
    const humans = [0, 0];
    seats.forEach((s) => { if (seatOwner[s.slot]) humans[s.team]++; });
    for (const t of humans[0] <= humans[1] ? [0, 1] : [1, 0]) {
      for (const want of ['ai', 'recovery', 'vacant', 'cinematic']) {
        const s = seats.find((x) => x.team === t && !seatOwner[x.slot] && x.controller === want);
        if (s) return s.slot;
      }
    }
    return -1;
  }
  function takeSeat(m, slot) {
    if (m.seat >= 0) return REASON.ALREADY_SEATED;
    if (cfg.maxPlayers > 0 && seatOwner.filter(Boolean).length >= cfg.maxPlayers) return REASON.NO_FREE_SEAT;
    if (slot === 'auto') { slot = chooseSeat(); if (slot < 0) return REASON.NO_FREE_SEAT; }
    else if (!Number.isInteger(slot) || slot < 0 || slot >= seats.length) return REASON.BAD_SEAT;
    else if (seatOwner[slot]) return REASON.SEAT_TAKEN;
    seatOwner[slot] = m.id; m.seat = slot; m.lastSeq = -1;
    human.add(slot); pending.delete(slot); last.delete(slot);
    room.setController(slot, 'human');
    roomState(m);
    broadcast(T.ROSTER_EVENT, { tick: nextTick(), kind: 'seat.taken', slot, session: m.id, name: m.name });
    return null;
  }
  function releaseSeat(m) {
    const slot = m.seat;
    if (slot < 0) return REASON.NOT_SEATED;
    seatOwner[slot] = null; m.seat = -1;
    human.delete(slot); pending.delete(slot); last.delete(slot);
    room.setController(slot, 'ai');
    broadcast(T.ROSTER_EVENT, { tick: nextTick(), kind: 'seat.released', slot, session: m.id, name: m.name });
    return null;
  }
  const roomState = (m) => sendJson(m, T.ROOM_STATE, m.inRoom ? { room: ROOM_ID, name: serverName, kind: 'legacy', role: m.seat >= 0 ? 'player' : 'spectator', seat: m.seat, light: false } : { room: null, role: 'none', seat: -1 });

  function join(m, seat) {
    if (m.inRoom) return REASON.ALREADY;
    if ([...members.values()].filter((x) => x.inRoom).length >= cfg.maxMembers) return REASON.ROOM_FULL;
    m.inRoom = true;
    roomState(m);
    broadcast(T.ROSTER_EVENT, { tick: nextTick(), kind: 'member.join', session: m.id, name: m.name }, m);
    sendJoin(m);
    if (seat !== 'none' && seat !== undefined) { const r = takeSeat(m, seat); if (r) reject(m, r, T.SLOT_REQUEST); }
    return null;
  }
  function leave(m, { quiet = false } = {}) {
    if (!m.inRoom) return;
    if (m.seat >= 0) releaseSeat(m);
    m.inRoom = false;
    if (!quiet) roomState(m);
    broadcast(T.ROSTER_EVENT, { tick: nextTick(), kind: 'member.leave', session: m.id, name: m.name });
  }

  // ------------------------------------------------------------------ messages
  function input(m, msg) {
    if (m.seat < 0) return REASON.NOT_SEATED;
    if (msg.slot !== m.seat) return REASON.NOT_YOUR_SEAT;
    const n = msg.frames.length, lo = nextTick() - cfg.inputLateTicks, hi = nextTick() + cfg.inputAheadTicks;
    let q = pending.get(m.seat); if (!q) pending.set(m.seat, (q = []));
    let took = 0, outside = 0;
    for (let i = 0; i < n; i++) {
      const seq = msg.seq - (n - 1 - i), tick = msg.tick - (n - 1 - i);
      if (seq <= m.lastSeq) continue;
      if (tick < lo || tick > hi) { outside++; continue; }
      const bytes = new Uint8Array(msg.frames[i]);
      const why = policy.validate ? policy.validate(bytes) : null;
      m.lastSeq = seq;
      if (why) { stats.invalid++; reject(m, REASON.BAD_FRAME, T.INPUT, why); continue; }
      q.push({ seq, tick, bytes }); took++;
    }
    q.sort((a, b) => a.seq - b.seq);
    while (q.length > cfg.inputQueue) { q.shift(); stats.overflow++; }
    if (took) m.ackDirty = true;
    return outside && !took ? REASON.TICK_WINDOW : null;
  }
  function onMessage(m, bytes) {
    stats.bytesIn += bytes.length;
    let msg;
    try { msg = P.decode(bytes, 'client'); } catch (e) { reject(m, REASON.MALFORMED, bytes[0] || 0, e.code || 'malformed'); return; }
    if (!m.welcomed) {
      if (msg.type === T.RESUME) { m.conn.close(CLOSE_APP.RESUME_EXPIRED, 'no resume here'); return; }
      if (msg.type !== T.HELLO) { reject(m, REASON.HELLO_FIRST, msg.type); return; }
      const d = msg.data;
      if (d.v !== P.PROTOCOL_VERSION) { m.conn.close(CLOSE_APP.PROTOCOL_VERSION, 'protocol'); return; }
      if (d.build !== build) { m.conn.close(CLOSE_APP.BUILD_MISMATCH, 'different game version'); return; }
      m.welcomed = true; m.name = P.cleanName(d.name || '') || m.label;
      sendJson(m, T.WELCOME, {
        session: m.id, token: token(), protocol: P.PROTOCOL_VERSION, build, tickRate: cfg.tickHz, substeps: 2, hashEvery: cfg.hashEvery,
        viewHz: 0, sim: 'real', server: { name: serverName, url: null }, resumed: false, room: null, seat: -1, admin: false,
        limits: { maxInputFrames: LIMITS.maxInputFrames, maxFrameBytes: LIMITS.maxFrameBytes, inputLateTicks: cfg.inputLateTicks, inputAheadTicks: cfg.inputAheadTicks, inputEvery: 1, graceMs: 0, maxMembers: cfg.maxMembers },
        world: { version: 1, entered: false, legacy: 'nearby', resultsMs: cfg.resultsMs },
        profile: { name: m.name, outfit: null, loadout: null },
      });
      sendJson(m, T.ROOM_LIST, listOut());
      return;
    }
    let r = null;
    switch (msg.type) {
      case T.PING: sendBytes(m, P.encodePong(msg.t, nextTick())); return;
      case T.INPUT: r = input(m, msg); if (r) reject(m, r, T.INPUT); return;
      case T.LIST: sendJson(m, T.ROOM_LIST, listOut()); return;
      case T.ROOM_JOIN: case T.SPECTATE: {
        const d = msg.data, id = d.room;
        if (id !== undefined && id !== ROOM_ID && id !== '*') { reject(m, REASON.NO_SUCH_ROOM, msg.type); return; }
        r = join(m, msg.type === T.SPECTATE ? 'none' : d.seat ?? 'none');
        if (r) reject(m, r, msg.type);
        return;
      }
      case T.ROOM_LEAVE: if (!m.inRoom) reject(m, REASON.NOT_IN_ROOM, msg.type); else leave(m); return;
      case T.SLOT_REQUEST: if (!m.inRoom) { reject(m, REASON.NOT_IN_ROOM, msg.type); return; } r = takeSeat(m, msg.data.slot); if (r) reject(m, r, msg.type); return;
      case T.SLOT_RELEASE: r = releaseSeat(m); if (r) reject(m, r, msg.type); else roomState(m); return;
      case T.STYLE_PICK: {
        const d = msg.data;
        if (m.seat !== d.slot) { reject(m, REASON.NOT_YOUR_SEAT, msg.type); return; }
        if (o.styleIds && !o.styleIds.includes(d.styleId)) { reject(m, REASON.BAD_STYLE, msg.type); return; }
        nextStyles[d.slot] = d.styleId;
        broadcast(T.ROSTER_EVENT, { tick: nextTick(), kind: 'style.next', slot: d.slot, styleId: d.styleId, session: m.id });
        return;
      }
      case T.VIEW_SUB: return;                    // (no view snapshots here: a replica that cannot follow resyncs from the log)
      case T.SEAT_AI: reject(m, REASON.AI_CONTROL, msg.type); return;
      case T.HELLO: reject(m, REASON.ALREADY, msg.type); return;
      default: reject(m, REASON.NOT_WORLD, msg.type);
    }
  }
  const listOut = () => ({ rooms: [{ id: ROOM_ID, kind: 'legacy', name: serverName, mode: game.mode, players: [...members.values()].filter((x) => x.seat >= 0).length, max: cfg.maxMembers, public: false }] });

  const api = {
    get room() { return room; }, get members() { return members; }, get game() { return game; }, stats, error: null,
    get seats() { return rosterOut(); }, get running() { return running; },
    /** (player servers) people seated / in the room */
    get players() { return seatOwner.filter(Boolean).length; }, get inRoom() { return [...members.values()].filter((m) => m.inRoom).length; }, get name() { return serverName; },
    /** A connection (p2p/socket.js). label: the name it has until its hello says another. */
    attach(conn, { label = 'PLAYER' } = {}) {
      const m = { id: `n${++sessionSeq}`, conn, label, name: label, welcomed: false, inRoom: false, seat: -1, lastSeq: -1, ackDirty: false };
      members.set(m.id, m); stats.conns++;
      conn.onMessage((bytes) => { try { onMessage(m, bytes); } catch (e) { o.onError?.(e); } });
      conn.onClose(() => { if (!members.has(m.id)) return; leave(m, { quiet: true }); members.delete(m.id); o.onLeave?.(m); });
      return m;
    },
    start() { if (running || stopped) return; running = true; t0 = now(); done = 0; if (!o.manual) loop(); },
    /** (tests) run n ticks now; with { manual: true } this is the only clock, and the next game follows game.over at once */
    run(n = 1) { for (let i = 0; i < n; i++) { step(); if (o.manual && over && !nextGameTimer) { if (o.manualRematch) rematch(); else break; } } },
    rematch,
    stop() {
      if (stopped) return;
      stopped = true; running = false;
      if (timer) clearT(timer); if (nextGameTimer) clearT(nextGameTimer);
      for (const m of members.values()) { try { m.conn.close(1001, 'the host left'); } catch { /* (gone) */ } }
      members.clear();
      try { room && room.dispose(); } catch { /* (gone) */ }
      room = null;
    },
  };
  newGame(game);
  return api;
}
