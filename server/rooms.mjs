// A room on the main thread: its worker (the sim), its members (sessions: players, spectators, people waiting),
// who owns which seat, the tick log of the current game (for joiners) and the broadcast of ticks, hashes, view
// snapshots and roster events. One tick is encoded into one WebSocket frame once and the same bytes are written
// to every member.
//
// This is the legacy match room (directive 09: plays at once, AI fills the seats, a new game after the results). The
// world's rooms and plazas (directive 11) are server/world.mjs WorldRoom, a subclass: the hooks it overrides are
// marked "(hook)". Every game is a segment numbered `seg` (worker messages carry it, so nothing of an old segment
// reaches a new one).

import crypto from 'node:crypto';
import { encodeFrame } from './ws.mjs';
import {
  T, REASON, LIMITS, encodeJson, encodeTick, encodeHash, encodeAck, encodeChunk, chunkFit, encodeViewSnap, cleanName,
} from '../src/anime/net/protocol.js';

const u32 = () => crypto.randomBytes(4).readUInt32LE(0);

export class RoomHost {
  constructor(server, { id, name, mode, difficulty = 'normal', isPublic = true, owner = null, seed, ai = 'fill', kind = 'legacy', game = null, humans = [] }) {
    this.server = server;
    const cfg = (this.cfg = server.cfg);
    this.id = id;
    this.kind = kind;                // 'legacy' | 'world' | 'plaza'
    this.name = cleanName(name || '', LIMITS.maxRoomName) || `${cfg.serverName} ${id.slice(1).padStart(2, '0')}`;
    this.mode = mode;
    this.isPublic = isPublic;
    this.owner = owner;
    this.created = Date.now();
    this.game = game || { mode, seed: seed === undefined ? u32() : seed >>> 0, styles: undefined, difficulty };
    this.seg = 0;                    // the segment the members were told about (ticks of another one are dropped)
    this.wseg = 0;                   // the segment last posted to the worker
    this.nextStyles = {};
    // seats whose AI is off (an open seat stands and waits for a player); a room made with ai 'open' starts with all of them
    this.open = new Set(); this.openAll = ai === 'open';
    this.wasWaiting = false; this.startTimer = null;
    this.waiting = [];               // members waiting for a seat the room is growing for
    this.growing = 0;                // the team size asked of the room, 0 = none
    this.styleIds = null;
    this.members = new Map();        // session id -> member
    this.seats = [];                 // [{ slot, team, pos, styleId, controller }] as of the last tick
    this.seatOwner = [];             // slot -> session id | null
    this.log = []; this.logBytes = 0; this.startTick = 0; this.nextTick = 0;
    this.lastView = null; this.stats = null; this.summaryData = null;
    this.state = 'starting';
    this.emptySince = Date.now();
    this.threadId = null;
    this.games = 0;
    // (the room's sim: a worker_thread on the PC, a runner in this realm where there are no threads - server.spawnRoom)
    this.worker = server.spawnRoom({
      roomModule: server.roomModulePath, preload: server.preloadPaths, game: this.game, open: this.openAll ? 'all' : [], humans, seg: 0,
      tickHz: cfg.sim.tickHz, hashEvery: cfg.sim.hashEvery,
      viewEvery: cfg.sim.viewHz > 0 ? Math.max(1, Math.round(cfg.sim.tickHz / cfg.sim.viewHz)) : 0,
      maxCatchupTicks: cfg.sim.maxCatchupTicks, inputQueue: cfg.sim.inputQueue,
    });
    this.worker.on('message', (m) => this._onWorker(m));
    this.worker.on('error', (e) => { server.log(`room ${id}: worker error ${e && e.message}`); this.close(REASON.ROOM_ERROR); });
    this.worker.on('exit', (code) => { if (this.state !== 'closed') { server.log(`room ${id}: worker exited ${code}`); this.close(REASON.ROOM_ERROR); } });
  }

  // ------------------------------------------------------------------------------------------- worker messages
  _onWorker(m) {
    switch (m.t) {
      case 'ready': this.styleIds = m.styleIds; this.threadId = m.threadId; this.server.noteRegistry?.(m); return;
      case 'controlRefused': case 'rosterRefused': return this._onRefused(m);
      case 'game': return this._onGame(m);
      case 'tick': return this._onTick(m);
      case 'stats': this.stats = m; if (m.summary) this.summaryData = m.summary; return;
      case 'resizeRefused': {
        this.growing = 0;
        for (const mem of this.waiting.splice(0)) if (this.members.get(mem.s.id) === mem && mem.seat < 0) this.server.reject(mem.s, REASON.NO_FREE_SEAT, T.SLOT_REQUEST, m.reason);
        return;
      }
      case 'inputReject': { const mem = this.members.get(m.session); if (mem) this.server.reject(mem.s, REASON.BAD_FRAME, T.INPUT, m.reason, true); return; }
      case 'error':
        this.server.log(`room ${this.id}: ${m.boot ? 'failed to start' : 'sim error'}: ${m.message}`);
        if (this.server.cfg.log && m.stack) this.server.log(m.stack.split('\n').slice(0, 6).join('\n'));
        return this.close(REASON.ROOM_ERROR);
      default:
    }
  }

  /** (hook) the worker could not apply a controller change or a roster event */
  _onRefused(m) { this.server.log(`room ${this.id}: ${m.t} ${JSON.stringify(m.ev || { slot: m.slot, kind: m.kind })}: ${m.reason}`); }

  _onGame(m) {
    if (this.nextGameTimer) { clearTimeout(this.nextGameTimer); this.nextGameTimer = null; }
    if (m.seg !== undefined) this.seg = m.seg;
    this.game = m.game; this.startTick = m.startTick; this.nextTick = m.startTick;
    this.seats = m.seats; this.lastView = m.view;
    if (this.seatOwner.length !== this.seats.length) this.seatOwner = this.seats.map((_, i) => this.seatOwner[i] || null);
    this.log = []; this.logBytes = 0; this.games++;
    const first = this.state === 'starting';
    this.state = 'playing';
    if (first && this.openAll) this.open = new Set(this.seats.map((x) => x.slot));
    if (this.startTimer) { clearTimeout(this.startTimer); this.startTimer = null; }
    { const n = this.teamSize(); if (n) this.mode = `${n}v${n}`; }
    this.growing = 0;
    for (const mem of this.members.values()) {
      if (!mem.s.conn) continue;
      this.sendJoinState(mem);
      if (first && mem.pendingSeat !== undefined) { const want = mem.pendingSeat; delete mem.pendingSeat; const r = this.requestSeat(mem, want); if (r) this.server.reject(mem.s, r, T.SLOT_REQUEST); }
    }
    // (whoever was waiting for the room to grow when the game changed asks again)
    for (const mem of this.waiting.splice(0)) {
      if (this.members.get(mem.s.id) !== mem || mem.seat >= 0) continue;
      const r = this.requestSeat(mem, 'auto', mem.waitTeam);
      if (r) this.server.reject(mem.s, r, T.SLOT_REQUEST);
    }
    this.wasWaiting = this.isWaiting();
  }

  // --------------------------------------------------------------------- open seats, waiting for a player
  /** A team with nobody on it (every seat open and free): the room is waiting for a player. */
  isWaiting() {
    for (const t of [0, 1]) {
      const team = this.seats.filter((x) => x.team === t);
      if (team.length && team.every((x) => !this.seatOwner[x.slot] && this.open.has(x.slot))) return true;
    }
    return false;
  }
  /** After a seat filled: a room that was waiting and now has both sides starts a fresh game (0-0) shortly. */
  _filled() {
    const now = this.isWaiting();
    if (this.wasWaiting && !now && this.state === 'playing' && !this.startTimer) {
      const ms = this.cfg.rooms.startMs;
      this.broadcast(T.ROSTER_EVENT, { tick: this.nextTick, kind: 'game.starting', inMs: ms });
      this.startTimer = setTimeout(() => { this.startTimer = null; if (this.state === 'playing' && !this.isWaiting()) this.newGame(); }, ms);
      this.startTimer.unref?.();
    }
    this.wasWaiting = now;
  }
  /** A member turns the AI of a free seat on or off (off = open: it stands and waits for a player). -> REASON | null */
  seatAi(mem, slot, on) {
    const who = this.cfg.rooms.aiControl;
    if (who === 'off' || (who === 'owner' ? mem.s.id !== this.owner : mem.seat < 0 && mem.s.id !== this.owner)) return REASON.AI_CONTROL;
    if (this.state !== 'playing' || !Number.isInteger(slot) || slot < 0 || slot >= this.seats.length) return REASON.BAD_SEAT;
    if (this.seatOwner[slot]) return REASON.SEAT_TAKEN;
    if (on) this.open.delete(slot); else this.open.add(slot);
    this.control(slot, on ? 'ai' : 'vacant');
    this.broadcast(T.ROSTER_EVENT, { tick: this.nextTick, kind: 'seat.ai', slot, on: !!on, session: mem.s.id, name: mem.s.name });
    this._filled();
    return null;
  }

  /** The log and the broadcast of one tick. -> false for a tick of another segment (dropped). */
  _tickCore(m) {
    if (m.seg !== undefined && m.seg !== this.seg) return false;
    const payload = Buffer.from(m.frame.buffer, m.frame.byteOffset, m.frame.byteLength);
    if (m.tick !== this.startTick + this.log.length) { this.server.log(`room ${this.id}: tick gap ${m.tick} vs ${this.startTick + this.log.length}`); }
    this.log.push(payload); this.logBytes += payload.length; this.nextTick = m.tick + 1;
    const tickFrame = encodeFrame(encodeTick(m.tick, payload));
    const hashFrame = m.hash !== undefined ? encodeFrame(encodeHash(m.tick, m.hash)) : null;
    let viewFrame = null;
    if (m.view) { this.lastView = m.view; try { viewFrame = encodeFrame(encodeViewSnap(m.tick, m.view)); } catch { viewFrame = null; } }
    const ackNow = m.tick % 6 === 0;
    for (const mem of this.members.values()) {
      const c = mem.s.conn;
      if (!c) continue;
      if (mem.waitJoin) continue;                 // (no joinState for this segment yet: nothing it could apply)
      if (mem.cursor !== null) { this.pump(mem); }
      else if (!mem.light) { c.sendFrame(tickFrame); if (hashFrame) c.sendFrame(hashFrame); }
      if (viewFrame && mem.views) c.sendFrame(viewFrame);
      if (ackNow && mem.ackDirty && mem.seat >= 0) { mem.ackDirty = false; c.send(encodeAck(mem.lastSeq, m.tick)); }
    }
    return true;
  }

  _onTick(m) {
    if (!this._tickCore(m)) return;
    // the room grew (2v2 -> 3v3, live): the new seats, then whoever was waiting for one sits down
    if (m.seats) {
      this.seats = m.seats;
      while (this.seatOwner.length < this.seats.length) this.seatOwner.push(null);
      const n = this.teamSize();
      this.mode = `${n}v${n}`; this.growing = 0;
      this.broadcast(T.ROSTER_EVENT, { tick: m.tick, kind: 'resize', mode: this.mode, size: n, roster: this.rosterOut() });
      for (const mem of this.waiting.splice(0)) {
        if (this.members.get(mem.s.id) !== mem || mem.seat >= 0) continue;
        const r = this.requestSeat(mem, 'auto', mem.waitTeam);
        if (r) this.server.reject(mem.s, r, T.SLOT_REQUEST);
      }
    }
    if (m.events) {
      for (const e of m.events) {
        if (this.seats[e.slot]) this.seats[e.slot].controller = e.controller;
        const sid = this.seatOwner[e.slot];
        this.broadcast(T.ROSTER_EVENT, { tick: m.tick, kind: 'controller', slot: e.slot, controller: e.controller, session: sid || null, name: sid ? this.server.sessions.get(sid)?.name || '' : '' });
      }
    }
    // the game ended (room.over): the results stay up, then the next game starts as a new log segment
    if (m.over && !this.nextGameTimer) {
      this.broadcast(T.ROSTER_EVENT, { tick: m.tick, kind: 'game.over', nextInMs: this.cfg.rooms.resultsMs });
      this.nextGameTimer = setTimeout(() => { this.nextGameTimer = null; if (this.state === 'playing') this.newGame(); }, this.cfg.rooms.resultsMs);
      this.nextGameTimer.unref?.();
    }
    if (this.logBytes > this.cfg.rooms.maxLogBytes) { this.server.log(`room ${this.id}: log cap reached, new game`); this.newGame(); }
  }

  // ------------------------------------------------------------------------------------------------- members
  broadcast(type, obj, except = null) {
    const frame = encodeFrame(encodeJson(type, obj));
    for (const mem of this.members.values()) if (mem.s.conn && mem.s !== except) mem.s.conn.sendFrame(frame);
  }
  send(mem, type, obj) { if (mem.s.conn) mem.s.conn.send(encodeJson(type, obj)); }

  rosterOut() {
    return this.seats.map((s) => {
      const sid = this.seatOwner[s.slot];
      return { slot: s.slot, team: s.team, pos: s.pos, styleId: s.styleId, controller: s.controller, session: sid || null, name: sid ? this.server.sessions.get(sid)?.name || '' : '' };
    });
  }
  membersOut() { return [...this.members.values()].slice(0, LIMITS.maxArray).map((m) => ({ session: m.s.id, name: m.s.name, seat: m.seat, light: m.light, connected: !!m.s.conn })); }
  roomState(mem) { this.send(mem, T.ROOM_STATE, { room: this.id, name: this.name, kind: this.kind, role: mem.seat >= 0 ? 'player' : 'spectator', seat: mem.seat, light: mem.light }); }
  /** (hook) extra joinState fields */
  joinExtra() { return {}; }

  sendJoinState(mem) {
    this.send(mem, T.JOIN_STATE, {
      room: this.id, name: this.name, sim: this.server.simKind, mode: this.mode,
      config: { ...this.game, rulesVersion: 1 }, roster: this.rosterOut(), members: this.membersOut(),
      startTick: this.startTick, nowTick: this.nextTick, logTicks: this.log.length,
      tickRate: this.cfg.sim.tickHz, hashEvery: this.cfg.sim.hashEvery,
      role: mem.seat >= 0 ? 'player' : 'spectator', seat: mem.seat, light: mem.light, view: this.lastView, kind: this.kind,
      ...this.joinExtra(),
    });
    mem.waitJoin = false;
    if (mem.light) { mem.cursor = null; return; }
    mem.cursor = 0;
    this.pump(mem);
  }

  /** Streams the log to a joiner without letting its send buffer grow past the high-water mark. */
  pump(mem) {
    const c = mem.s.conn;
    if (!c) return;
    while (mem.cursor !== null) {
      if (mem.cursor >= this.log.length) { mem.cursor = null; break; }   // caught up with the room: live from now on
      if (c.buffered > this.cfg.ws.streamHighWater) return;               // resumed on 'drain'
      const n = chunkFit(this.log, mem.cursor, LIMITS.maxMessage);
      if (!c.send(encodeChunk(this.startTick + mem.cursor, this.log.slice(mem.cursor, mem.cursor + n)))) return;
      mem.cursor += n;
    }
  }

  _attach(mem) {
    const c = mem.s.conn;
    if (!c) return;
    mem.conn = c;
    mem.onDrain = () => { if (mem.cursor !== null) this.pump(mem); };
    c.on('drain', mem.onDrain);
  }
  _detach(mem) { if (mem.conn && mem.onDrain) mem.conn.off('drain', mem.onDrain); mem.onDrain = null; mem.conn = null; }

  /** -> null on success, else a REASON */
  join(s, { seat = 'none', light = false } = {}) {
    if (this.state === 'closed') return REASON.ROOM_CLOSED;
    if (this.members.size >= this.cfg.rooms.maxMembers) return REASON.ROOM_FULL;
    const mem = { s, seat: -1, light: !!light, views: true, cursor: null, lastSeq: -1, ackDirty: false, conn: s.conn, onDrain: null, joined: Date.now() };
    this.members.set(s.id, mem);
    s.room = this; s.member = mem;
    this.emptySince = null;
    this._attach(mem);
    this.roomState(mem);
    this.broadcast(T.ROSTER_EVENT, { tick: this.nextTick, kind: 'member.join', session: s.id, name: s.name }, s);
    if (this.state === 'playing') {
      this.sendJoinState(mem);
      if (seat !== 'none') { const r = this.requestSeat(mem, seat); if (r) this.server.reject(s, r, T.SLOT_REQUEST); }
    } else if (seat !== 'none') mem.pendingSeat = seat;
    return null;
  }

  leave(s, { quiet = false } = {}) {
    const mem = this.members.get(s.id);
    if (!mem) return;
    if (mem.seat >= 0) this.releaseSeat(mem, { quiet: true });
    this._detach(mem);
    this.members.delete(s.id);
    s.room = null; s.member = null;
    if (!quiet && s.conn) s.conn.send(encodeJson(T.ROOM_STATE, { room: null, role: 'none', seat: -1 }));
    this.broadcast(T.ROSTER_EVENT, { tick: this.nextTick, kind: 'member.leave', session: s.id, name: s.name });
    if (this.members.size === 0) this.emptySince = Date.now();
  }

  /** A dropped connection: the seat goes to 'recovery' and stays reserved for the grace time. */
  disconnect(s) {
    const mem = this.members.get(s.id);
    if (!mem) return;
    this._detach(mem);
    mem.cursor = null;
    if (mem.seat >= 0) this.control(mem.seat, 'recovery');
    this.broadcast(T.ROSTER_EVENT, { tick: this.nextTick, kind: 'member.dropped', session: s.id, name: s.name, slot: mem.seat });
  }
  /** The same token came back within the grace time: same seat, current state (the log again), human again. */
  resume(s) {
    const mem = this.members.get(s.id);
    if (!mem) return;
    mem.conn = s.conn; this._attach(mem);
    mem.lastSeq = -1;
    if (mem.seat >= 0) this.control(mem.seat, 'human');
    this.roomState(mem);
    if (this.state === 'playing') this.sendJoinState(mem);
    this.broadcast(T.ROSTER_EVENT, { tick: this.nextTick, kind: 'member.resumed', session: s.id, name: s.name, slot: mem.seat }, s);
  }

  control(slot, kind) { this.worker.postMessage({ t: 'control', slot, kind }); }

  teamSize() { return Math.max(this.seats.filter((s) => s.team === 0).length, this.seats.filter((s) => s.team === 1).length); }
  /** No free seat: ask the room for one more a side (directive 09 s.11), and the member waits for it. */
  grow(mem, team) {
    const n = this.teamSize(), max = this.cfg.rooms.expandTo;
    if (!(max > n) || n < 2 || this.server.simKind !== 'real') return false;   // (a 1v1 stays a 1v1: more people watch)
    if (!this.waiting.includes(mem)) { mem.waitTeam = team; this.waiting.push(mem); }
    if (!this.growing) {
      this.growing = n + 1;
      this.worker.postMessage({ t: 'resize', size: n + 1 });
      this.broadcast(T.ROSTER_EVENT, { tick: this.nextTick, kind: 'resize.pending', size: n + 1, session: mem.s.id, name: mem.s.name });
    }
    return true;
  }

  chooseSeat(team) {
    const free = (i) => !this.seatOwner[i];
    const humans = [0, 0];
    this.seats.forEach((s, i) => { if (this.seatOwner[i]) humans[s.team]++; });
    const teams = team === undefined ? (humans[0] <= humans[1] ? [0, 1] : [1, 0]) : [team];
    for (const t of teams) {
      // an AI seat first (the match keeps its size), a vacant one after
      for (const want of ['ai', 'recovery', 'vacant', 'cinematic']) {
        const s = this.seats.find((x, i) => x.team === t && free(i) && x.controller === want);
        if (s) return s.slot;
      }
    }
    return -1;
  }

  /** -> null on success, else a REASON */
  requestSeat(mem, slot, team) {
    if (this.state !== 'playing') { mem.pendingSeat = slot; return null; }
    if (mem.seat >= 0) return REASON.ALREADY_SEATED;
    if (slot === 'auto') {
      if (team !== undefined && this.cfg.rooms.teamChoice !== 'free') return REASON.TEAM_CHOICE;
      slot = this.chooseSeat(team);
      if (slot < 0) return this.grow(mem, team) ? null : REASON.NO_FREE_SEAT;
    } else {
      if (this.cfg.rooms.teamChoice !== 'free') return REASON.TEAM_CHOICE;
      if (!Number.isInteger(slot) || slot < 0 || slot >= this.seats.length) return REASON.BAD_SEAT;
      if (this.seatOwner[slot]) return REASON.SEAT_TAKEN;
    }
    if (mem.light) { mem.light = false; this.sendJoinState(mem); }
    this.seatOwner[slot] = mem.s.id;
    mem.seat = slot; mem.lastSeq = -1;
    this.control(slot, 'human');
    this.roomState(mem);
    this.broadcast(T.ROSTER_EVENT, { tick: this.nextTick, kind: 'seat.taken', slot, session: mem.s.id, name: mem.s.name });
    this._filled();
    return null;
  }

  releaseSeat(mem, { quiet = false } = {}) {
    const slot = mem.seat;
    if (slot < 0) return REASON.NOT_SEATED;
    this.seatOwner[slot] = null;
    mem.seat = -1;
    this.control(slot, this.open.has(slot) ? 'vacant' : 'ai');      // (an open seat waits for the next player)
    this.wasWaiting = this.isWaiting();
    if (!quiet) this.roomState(mem);
    this.broadcast(T.ROSTER_EVENT, { tick: this.nextTick, kind: 'seat.released', slot, session: mem.s.id, name: mem.s.name });
    return null;
  }

  /** Input from a member. Validates ownership and the tick window, dedups the redundant copies. -> REASON | null */
  input(mem, msg) {
    // (just after a segment change the client may still send for its old seat: dropped quietly, never a strike)
    if ((mem.seat < 0 || msg.slot !== mem.seat) && mem.graceUntil && Date.now() < mem.graceUntil) return null;
    if (mem.seat < 0) return REASON.NOT_SEATED;
    if (msg.slot !== mem.seat) return REASON.NOT_YOUR_SEAT;
    const n = msg.frames.length, lo = this.nextTick - this.cfg.sim.inputLateTicks, hi = this.nextTick + this.cfg.sim.inputAheadTicks;
    const frames = [];
    let outside = 0;
    for (let i = 0; i < n; i++) {
      const seq = msg.seq - (n - 1 - i), tick = msg.tick - (n - 1 - i);
      if (seq <= mem.lastSeq) continue;                // a redundant copy we already have
      if (tick < lo || tick > hi) { outside++; continue; }
      frames.push({ seq, tick, bytes: new Uint8Array(msg.frames[i]) });
      mem.lastSeq = seq;
    }
    if (frames.length) { this.worker.postMessage({ t: 'input', seg: this.seg, slot: mem.seat, session: mem.s.id, frames }); mem.ackDirty = true; }
    if (outside && !frames.length) return REASON.TICK_WINDOW;
    return null;
  }

  stylePick(mem, slot, styleId) {
    if (mem.seat !== slot) return REASON.NOT_YOUR_SEAT;
    if (this.styleIds && !this.styleIds.includes(styleId)) return REASON.BAD_STYLE;
    this.nextStyles[slot] = styleId;
    this.broadcast(T.ROSTER_EVENT, { tick: this.nextTick, kind: 'style.next', slot, styleId, session: mem.s.id });
    return null;
  }

  newGame(seed) {
    // a game that grew (its new seats follow the old ones) starts the next one at its new size, the seats team by
    // team again: owners, members and the worker's human seats follow the same map
    const order = [...this.seats.keys()].sort((a, b) => this.seats[a].team - this.seats[b].team || a - b);
    const remap = []; order.forEach((old, now) => { remap[old] = now; });
    const moved = remap.some((now, old) => now !== old);
    const styles = order.map((old) => this.nextStyles[old] || this.seats[old].styleId);
    this.nextStyles = {};
    const n = this.teamSize(), mode = `${n}v${n}`;
    if (moved) {
      this.open = new Set([...this.open].map((old) => remap[old]).filter((x) => Number.isInteger(x)));
      this.seatOwner = order.map((old) => this.seatOwner[old] || null);
      for (const mem of this.members.values()) if (mem.seat >= 0) { mem.seat = remap[mem.seat]; mem.lastSeq = -1; this.roomState(mem); }
    }
    this.mode = mode;
    this.worker.postMessage({ t: 'newGame', seg: ++this.wseg, game: { ...this.game, mode, seed: seed === undefined ? u32() : seed >>> 0, styles, ...(moved ? { remap } : {}) }, open: [...this.open] });
  }

  summary() {
    const seats = { total: this.seats.length, human: 0, ai: 0, recovery: 0, vacant: 0, other: 0 };
    this.seats.forEach((s, i) => {
      if (this.seatOwner[i]) seats.human++;
      else if (s.controller === 'ai') seats.ai++;
      else if (s.controller === 'recovery') seats.recovery++;
      else if (s.controller === 'vacant') seats.vacant++;
      else seats.other++;
    });
    let spectators = 0; for (const m of this.members.values()) if (m.seat < 0) spectators++;
    const sum = this.summaryData || {};
    return {
      id: this.id, kind: this.kind, name: this.name, mode: this.mode, sim: this.server.simKind, state: this.state, public: this.isPublic, waiting: this.isWaiting(),
      members: this.members.size, max: this.cfg.rooms.maxMembers, spectators, seats,
      score: sum.score ?? null, clock: sum.clock ?? null, tick: this.nextTick,
      tickMs: this.stats ? +this.stats.tickMs.mean.toFixed(3) : null,
    };
  }

  close(reason = REASON.ROOM_CLOSED) {
    if (this.state === 'closed') return;
    this.state = 'closed';
    if (this.nextGameTimer) { clearTimeout(this.nextGameTimer); this.nextGameTimer = null; }
    if (this.startTimer) { clearTimeout(this.startTimer); this.startTimer = null; }
    this._closing?.();
    const out = [];
    for (const mem of [...this.members.values()]) {
      out.push(mem.s);
      const s = mem.s;
      if (s.conn) { this.server.reject(s, reason, 0, '', false); s.conn.send(encodeJson(T.ROOM_STATE, { room: null, role: 'none', seat: -1 })); }
      this._detach(mem);
      s.room = null; s.member = null;
    }
    this.members.clear();
    try { this.worker.postMessage({ t: 'stop' }); } catch {}
    setTimeout(() => this.worker.terminate().catch(() => {}), 1000).unref?.();
    this.server.rooms.delete(this.id);
    this.server.log(`room ${this.id} closed (${reason})`);
    this.server.roomClosed?.(this, out);
  }
}
