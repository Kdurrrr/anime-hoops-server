// The world's rooms (directive 11, W1; docs/anime/WORLD-PLAN.md): a WorldRoom is a RoomHost with a phase, a stage and
// a host. Two kinds:
//   'world'  a room someone made: lobby (free roam, humans only, casual ball) -> starting -> match -> results -> lobby
//            ...; the host (owner) configures it and starts / ends matches; never starts a match by itself.
//   'plaza'  the public waiting area: lobby forever on the Court, no host, not listed, PLAZA_MAX_MEMBERS (12) humans.
//
// Segments. The room's sim restarts as a new segment at each phase or stage change (lobby -> match -> lobby, a new
// stage in the lobby). Each is a fresh room in the worker (createRoom with the WORLD-PLAN s.4 config) with its own
// tick log from 0, so a late joiner replays only the current one. The segment is numbered (`seg`): the worker drops
// inputs and controller / roster messages stamped for another one, and this side drops its ticks.
//
// Two views of the seats. `this.w` is the seats as the WORKER will see them (updated the moment a message is posted,
// so later messages are numbered right); members' `mem.seat` and `this.seatOwner` are what CLIENTS were told (they
// switch when the worker acknowledges a new segment with its 'game' message). Inputs use mem.seat and the announced
// segment; everything posted to the worker uses this.w and this.wseg.
//
// Lobby seats: every member who is not watching gets one as they join (seat.add, lowest free number 0..15) and loses
// it as they leave or start watching (seat.remove). Match seats come from the host's plan: plan slot i = seat i,
// teams in order (home first). Members with no claimed slot are spectators during the match.
//
// The bench (I1): a match seat is benched exactly while its controller is 'vacant' (net/room.js: setController
// 'vacant' benches the body at its safe point, any other controller brings it back), so the worker gets controller
// changes only; rosterOut() reports benched = controller 'vacant'.
//
// The lobby roll (I1; docs/anime/net-world.md): a lobby (a plaza, a world room between matches) whose log reached
// LOBBY_MAX_TICKS (or MAX_LOG_BYTES) rolls into a new lobby segment WITHOUT disrupting anybody: same stage, same
// people, each athlete where he stands with his facing, Style and Zone, the ball where it lies. The worker picks the
// moment (a quiet tick: nobody holds the ball, nothing in the air, nobody mid-move; LOBBY_ROLL_WAIT ticks at most) and
// builds the new room from the old one's carry() in the same breath (server/room-worker.mjs tryRoll). Seats are
// renumbered 0..n-1 in their old order; a joiner then replays at most LOBBY_MAX_TICKS of log. An empty plaza rolls the
// same way (nothing to carry).

import crypto from 'node:crypto';
import { RoomHost } from './rooms.mjs';
import { T, REASON, LIMITS, MODES, POSITIONS, cleanName, encodeJson } from '../src/anime/net/protocol.js';

const u32 = () => crypto.randomBytes(4).readUInt32LE(0);
const POS_BY_SIZE = { 1: ['PG'], 2: ['PG', 'SF'], 3: ['PG', 'SG', 'PF'], 5: ['PG', 'SG', 'SF', 'PF', 'C'] };
export const sizeOf = (format) => (MODES[format] || 0) / 2;
const MAX_SEATS = LIMITS.maxSlots;          // lobby seat numbers 0..15

/** The default plan for a format: every slot open for a human. */
export function defaultPlan(format) {
  const n = sizeOf(format), out = [];
  for (const team of [0, 1]) for (let k = 0; k < n; k++) out.push({ team, pos: POS_BY_SIZE[n][k], ctl: 'open', claim: null });
  return out;
}
/** A host's plan for a format: n slots a team, home first (stable), positions defaulted. -> plan | null */
export function normPlan(plan, format) {
  const n = sizeOf(format);
  if (!Array.isArray(plan) || plan.length !== 2 * n) return null;
  const out = [];
  for (const team of [0, 1]) {
    const mine = plan.filter((p) => p && p.team === team);
    if (mine.length !== n) return null;
    mine.forEach((p, k) => out.push({ team, pos: POSITIONS.includes(p.pos) ? p.pos : POS_BY_SIZE[n][k], ctl: p.ctl, claim: null }));
  }
  return out;
}

// restricted Styles (server/config.js rooms.special / specialPolicy; docs/anime/skarp.md): a host's list cleaned to the
// ids this server knows; and who may turn them on (the same rules as styles/skarp/access.js refusal) -> null | reason
export function cleanSpecial(list, cfg) {
  if (!Array.isArray(list) || cfg.rooms.specialPolicy === 'off') return [];
  return [...new Set(list.filter((id) => typeof id === 'string' && (cfg.rooms.special || []).includes(id)))].slice(0, 4);
}
export function specialRefusal(cfg, room, who) {
  const policy = cfg.rooms.specialPolicy;
  if (policy === 'off') return 'restricted Styles are off on this server';
  if (room?.kind !== 'world') return 'only in a world room';
  if (room.isPublic) return 'only in a private room';
  if (policy === 'admin' && !who?.admin) return 'needs an authenticated developer session';
  if (!who?.host && !who?.admin) return 'only the room host';
  return null;
}

export class WorldRoom extends RoomHost {
  constructor(server, { id, name, kind = 'world', owner = null, isPublic = true, stage = 'court', format = '2v2', jerseys = true, aiReplace = true,
    midJoin = true, loadoutPolicy = 'deadBall', maxPlayers = 12, plan = null, special = [] }) {
    const cfg = server.cfg;
    const conf = { format, jerseys, aiReplace, midJoin, loadoutPolicy, maxPlayers: Math.min(maxPlayers, cfg.rooms.maxMembers),
      special: kind === 'world' && !isPublic ? cleanSpecial(special, cfg) : [] };
    const game = { mode: 'lobby', stage, seed: u32(), seats: [], rules: WorldRoom.rulesOf(conf, cfg), difficulty: 'normal', humans: [] };
    super(server, { id, name, mode: 'lobby', isPublic: kind === 'plaza' ? false : isPublic, owner: kind === 'plaza' ? null : owner, kind, game, humans: [] });
    this.phase = 'lobby';
    this.stage = stage;
    this.nextStage = null;
    this.conf = conf;
    this.plan = (plan && normPlan(plan, format)) || defaultPlan(format);
    this.w = { mode: 'lobby', of: new Map(), owner: new Map() };     // the worker's view: session -> seat, seat -> session
    this.segPending = true;                                          // a segment was posted and not acknowledged yet
    this.pendingPhase = 'lobby';
    this.benched = new Set();                                        // match seats benched (the worker's view)
    this.phaseTimer = null; this.phaseAt = 0;
  }

  static rulesOf(conf, cfg) {
    const r = { jerseys: conf.jerseys, aiReplace: conf.aiReplace, loadoutPolicy: conf.loadoutPolicy };
    if (cfg.rooms.matchTicks > 0) r.matchTicks = cfg.rooms.matchTicks;
    if (conf.special?.length) r.special = [...conf.special];
    return r;
  }
  rules() { return WorldRoom.rulesOf(this.conf, this.cfg); }
  capacity() { return this.kind === 'plaza' ? this.cfg.rooms.plazaMax : Math.min(this.conf.maxPlayers, this.cfg.rooms.maxMembers); }
  isHost(mem) { return this.kind === 'world' && !!mem && mem.s.id === this.owner; }

  // ------------------------------------------------------------------------------------------ to the worker
  _post(m) { try { this.worker.postMessage(m); } catch { /* (closing) */ } }
  _roster(ev) { this._post({ t: 'roster', seg: this.wseg, ev }); }
  _control(seat, kind) { this._post({ t: 'control', seg: this.wseg, slot: seat, kind }); }
  control(slot, kind) { this._control(slot, kind); }
  // (the worker's view of the bench: 'vacant' is the bench - the controller message itself benches; nothing else to post)
  _bench(seat, on) { if (on) this.benched.add(seat); else this.benched.delete(seat); }

  /** Posts a new segment. assign: Map session -> seat (the worker's view from now on). roll: a lobby roll (see the head). */
  _segment(game, assign, open, phaseOnAck, roll = false) {
    this.wseg++;
    this.w = { mode: game.mode, of: new Map(assign), owner: new Map([...assign].map(([sid, seat]) => [seat, sid])) };
    this.benched = new Set(game.mode === 'lobby' ? [] : game.seats.map((x, i) => (x.ctl === 'vacant' ? i : -1)).filter((i) => i >= 0));
    const humans = [...assign].filter(([sid]) => this.members.get(sid)?.s.conn).map(([, seat]) => seat);
    game.humans = humans;
    this.segPending = true; this.pendingPhase = phaseOnAck;
    if (roll) this._post({ t: 'roll', seg: this.wseg, game, humans, maxWait: this.cfg.rooms.lobbyRollWait });
    else this._post({ t: 'newGame', seg: this.wseg, game, open, humans });
  }

  /** The lobby roll: the same lobby as a new segment, everybody kept where they are (see the head of this file). */
  _rollLobby() {
    if (this.segPending || this.w.mode !== 'lobby') return;
    const live = [...this.w.of].sort((a, b) => a[1] - b[1]);                  // [session, seat] in seat order
    const seats = live.map(([sid, from], i) => {
      const mem = this.members.get(sid);
      return { seat: i, team: i % 2, pos: null, ctl: mem?.s.conn ? 'human' : 'vacant', member: sid, loadout: mem?.s.loadout || null, from };
    });
    this.rolls = (this.rolls || 0) + 1;
    this._segment({ mode: 'lobby', stage: this.stage, seed: u32(), seats, rules: this.rules(), difficulty: 'normal' }, new Map(live.map(([sid], i) => [sid, i])), [], 'lobby', true);
  }

  _lobbySegment(stage) {
    const order = [...this.members.values()].filter((m) => !m.watch).sort((a, b) => a.joined - b.joined).slice(0, Math.min(MAX_SEATS, this.capacity()));
    const seats = order.map((mem, i) => ({ seat: i, team: i % 2, pos: null, ctl: mem.s.conn ? 'human' : 'vacant', member: mem.s.id, loadout: mem.s.loadout || null }));
    this.stage = stage;
    this._clearTimer();
    this._segment({ mode: 'lobby', stage, seed: u32(), seats, rules: this.rules(), difficulty: 'normal' }, new Map(order.map((m, i) => [m.s.id, i])), [], 'lobby');
  }

  _beginMatch() {
    this._clearTimer();
    const assign = new Map();
    const seats = this.plan.map((p, i) => {
      const mem = p.claim ? this.members.get(p.claim) : null;
      if (mem) { assign.set(mem.s.id, i); return { team: p.team, pos: p.pos, ctl: mem.s.conn ? 'human' : this.conf.aiReplace ? 'ai' : 'vacant', member: mem.s.id, loadout: mem.s.loadout || null }; }
      return { team: p.team, pos: p.pos, ctl: p.ctl === 'ai' ? 'ai' : 'vacant', loadout: null };
    });
    const open = seats.map((x, i) => (x.ctl === 'vacant' ? i : -1)).filter((i) => i >= 0);
    const game = { mode: this.conf.format, stage: this.stage, seed: u32(), seats, rules: this.rules(), difficulty: 'normal', styles: seats.map((x) => x.loadout?.style || null) };
    this._segment(game, assign, open, 'match');
  }

  // -------------------------------------------------------------------------------------- worker messages
  _onWorker(m) {
    if (m.t === 'resizeRefused') {
      const host = this.members.get(this.owner);
      if (host) this.server.reject(host.s, REASON.BAD_CONFIG, T.ROOM_CONFIG, `the match cannot grow: ${m.reason}`, false);
      return;
    }
    super._onWorker(m);
  }
  _onRefused(m) {
    super._onRefused(m);
    // (a roster event the room has no support for yet - W2: the seat stays as it was; the host hears why)
    if (m.t === 'rosterRefused' && m.ev && (m.ev.type === 'loadout')) {
      const sid = this.w.owner.get(m.ev.seat), mem = sid && this.members.get(sid);
      if (mem) this.server.reject(mem.s, REASON.BAD_LOADOUT, T.LOADOUT_SET, `the room did not take it: ${m.reason}`, false);
    }
  }

  /**
   * A member who never chose a loadout gets the Style (and Zone) the room dealt his athlete - kept on his session from
   * then on, so the next segment (a stage change, a match, a roll, another room) gives him the same one instead of
   * dealing again (I2: every lobby segment re-picked it). Only a human's own seat; an AI seat's Style is the room's.
   */
  _adoptDealt(seats) {
    for (const x of seats || []) {
      if (!x || !x.styleId || x.controller === 'gone') continue;
      const sid = this.w.owner.get(x.slot), mem = sid && this.members.get(sid);
      if (!mem || mem.s.loadout) continue;
      mem.s.loadout = x.zoneId ? { style: x.styleId, zone: x.zoneId } : { style: x.styleId };
      this.memberSet(mem);
    }
  }

  _onGame(m) {
    if (m.seg !== this.wseg) return;                 // (a segment posted and replaced before it started)
    this.seg = m.seg;
    this.game = m.game; this.startTick = m.startTick; this.nextTick = m.startTick;
    this.seats = m.seats; this.lastView = m.view;
    this._adoptDealt(m.seats);
    this.log = []; this.logBytes = 0; this.games++;
    this.state = 'playing';
    this.segPending = false;
    // (a countdown started while this lobby segment was on its way keeps running: 'starting' is a lobby phase)
    if (!(this.pendingPhase === 'lobby' && this.phase === 'starting')) this.phase = this.pendingPhase;
    this.mode = this.game.mode;
    this.seatOwner = [];
    for (const [seat, sid] of this.w.owner) this.seatOwner[seat] = sid;
    const until = Date.now() + 2000;
    for (const mem of this.members.values()) {
      const seat = this.w.of.has(mem.s.id) ? this.w.of.get(mem.s.id) : -1;
      if (mem.seat !== seat) { mem.seat = seat; mem.lastSeq = -1; }
      mem.graceUntil = until;
      if (!mem.s.conn) continue;
      this.roomState(mem);
      this.sendJoinState(mem);
    }
    this.broadcast(T.MEMBERS, { room: this.id, full: true, members: this.membersOut() });
    this.pushInfo();
  }

  _onTick(m) {
    if (!this._tickCore(m)) return;
    if (m.seats) {
      this.seats = m.seats;
      this._adoptDealt(m.seats);
      const n = this.teamSize();
      if (this.w.mode !== 'lobby' && n) this.mode = `${n}v${n}`;
      this.broadcast(T.ROSTER_EVENT, { tick: m.tick, kind: this.w.mode === 'lobby' ? 'seats' : 'resize', mode: this.mode, size: n, roster: this.rosterOut() });
    }
    if (m.events) {
      for (const e of m.events) {
        const s = this.seats.find((x) => x.slot === e.slot);
        if (s) s.controller = e.controller;
        const sid = this.seatOwner[e.slot];
        this.broadcast(T.ROSTER_EVENT, { tick: m.tick, kind: 'controller', slot: e.slot, controller: e.controller, session: sid || null, name: sid ? this.server.sessions.get(sid)?.name || '' : '' });
      }
    }
    if (this.segPending) return;
    if (m.over && this.phase === 'match') return this._results('final');
    const capped = this.logBytes > this.cfg.rooms.maxLogBytes;
    if (this.phase === 'lobby' && (capped || this.log.length >= this.cfg.rooms.lobbyMaxTicks)) return this._rollLobby();
    if (capped && this.phase === 'match') { this.server.log(`room ${this.id}: log cap reached, the match ends`); this._results('log-cap'); }
  }

  // ------------------------------------------------------------------------------------------- phases
  _clearTimer() { if (this.phaseTimer) { clearTimeout(this.phaseTimer); this.phaseTimer = null; } this.phaseAt = 0; }
  _timer(ms, fn) {
    this._clearTimer();
    this.phaseAt = Date.now() + ms;
    this.phaseTimer = setTimeout(() => { this.phaseTimer = null; this.phaseAt = 0; if (this.state !== 'closed') fn(); }, ms);
    this.phaseTimer.unref?.();
  }
  _results(why) {
    this.phase = 'results';
    const ms = this.cfg.rooms.resultsMs;
    this.broadcast(T.ROSTER_EVENT, { tick: this.nextTick, kind: 'game.over', nextInMs: ms, why, score: this.lastView?.score ?? null, next: 'lobby' });
    this._timer(ms, () => { const st = this.nextStage || this.stage; this.nextStage = null; this._lobbySegment(st); });
    this.pushInfo();
  }
  _closing() { this._clearTimer(); }

  // ------------------------------------------------------------------------------------------ members
  memberOut(mem) {
    const s = mem.s;
    return { id: s.id, session: s.id, name: s.name, outfit: s.outfit || null, loadout: s.loadout || null, seat: mem.seat >= 0 ? mem.seat : null,
      joinedAt: mem.joined, host: s.id === this.owner, spectator: mem.seat < 0, watching: !!mem.watch, connected: !!s.conn };
  }
  membersOut() { return [...this.members.values()].slice(0, LIMITS.maxArray).map((m) => this.memberOut(m)); }
  memberSet(mem, except = null) { this.broadcast(T.MEMBERS, { room: this.id, set: [this.memberOut(mem)] }, except); }

  planOut() {
    return this.plan.map((p, i) => ({ slot: i, team: p.team, pos: p.pos, ctl: p.ctl, claim: p.claim, name: p.claim ? this.server.sessions.get(p.claim)?.name || '' : '' }));
  }
  info() {
    const host = this.owner ? this.server.sessions.get(this.owner) : null;
    return {
      room: this.id, kind: this.kind, name: this.name, phase: this.phase, stage: this.stage, nextStage: this.nextStage,
      host: this.owner, hostName: host ? host.name : '', public: this.isPublic, seg: this.seg, mode: this.mode,
      config: { ...this.conf, stage: this.stage, public: this.isPublic, name: this.name },
      plan: this.kind === 'world' ? this.planOut() : [],
      inMs: this.phaseAt ? Math.max(0, this.phaseAt - Date.now()) : 0,
      score: this.phase === 'match' || this.phase === 'results' ? this.lastView?.score ?? this.summaryData?.score ?? null : null,
      capacity: this.capacity(), members: this.members.size,
    };
  }
  pushInfo() { this.broadcast(T.ROOM_INFO, this.info()); }
  joinExtra() { return { phase: this.phase, stage: this.stage, nextStage: this.nextStage, host: this.owner }; }
  rosterOut() {
    // (a lobby's tombstones - controller 'gone', someone who left - are not athletes: not in the roster; a lobby seat
    // has no team: null, protocol.js seatObj)
    return this.seats.filter((s) => s.controller !== 'gone').map((s) => {
      const sid = this.seatOwner[s.slot];
      return { slot: s.slot, team: s.team ?? null, pos: s.pos, styleId: s.styleId, controller: s.controller, session: sid || null, name: sid ? this.server.sessions.get(sid)?.name || '' : '', benched: s.controller === 'vacant' || undefined };
    });
  }

  _freeLobbySeat() { for (let i = 0; i < MAX_SEATS; i++) if (!this.w.owner.has(i)) return i; return -1; }
  _addLobbySeat(mem) {
    const sid = mem.s.id;
    if (this.w.of.has(sid)) return;
    const seat = this._freeLobbySeat();
    if (seat < 0) { mem.watch = true; return; }
    this.w.of.set(sid, seat); this.w.owner.set(seat, sid);
    this._roster({ type: 'seat.add', seat, member: sid, loadout: mem.s.loadout || null });
    if (!this.segPending) { mem.seat = seat; this.seatOwner[seat] = sid; mem.lastSeq = -1; mem.graceUntil = Date.now() + 2000; }
    this.broadcast(T.ROSTER_EVENT, { tick: this.nextTick, kind: 'seat.add', slot: seat, session: sid, name: mem.s.name });
  }
  _removeLobbySeat(mem) {
    const sid = mem.s.id, seat = this.w.of.get(sid);
    if (seat === undefined) return;
    this.w.of.delete(sid); this.w.owner.delete(seat);
    this._roster({ type: 'seat.remove', seat });
    if (!this.segPending && mem.seat === seat) { this.seatOwner[seat] = null; mem.seat = -1; }
    this.broadcast(T.ROSTER_EVENT, { tick: this.nextTick, kind: 'seat.remove', slot: seat, session: sid, name: mem.s.name });
  }
  /** A match seat let go (left, gave it up, watching): the AI takes it if aiReplace, else it is vacant and benched. */
  _releaseMatchSeat(mem) {
    const sid = mem.s.id, seat = this.w.of.get(sid);
    if (seat === undefined) return false;
    this.w.of.delete(sid); this.w.owner.delete(seat);
    const to = this.conf.aiReplace ? 'ai' : 'vacant';
    this._control(seat, to);
    if (to === 'vacant') this._bench(seat, true);
    if (!this.segPending) { this.seatOwner[seat] = null; if (mem.seat === seat) mem.seat = -1; }
    this.broadcast(T.ROSTER_EVENT, { tick: this.nextTick, kind: 'seat.released', slot: seat, session: sid, name: mem.s.name, to });
    return true;
  }
  _unclaim(sid) { let any = false; for (const p of this.plan) if (p.claim === sid) { p.claim = null; any = true; } return any; }

  join(s, { watch = false, light = false } = {}) {
    if (this.state === 'closed') return REASON.ROOM_CLOSED;
    if (this.members.size >= this.capacity()) return REASON.ROOM_FULL;
    const mem = { s, seat: -1, light: !!light, views: true, cursor: null, lastSeq: -1, ackDirty: false, conn: s.conn, onDrain: null, joined: Date.now(), watch: this.kind === 'world' && !!watch, waitJoin: true };
    this.members.set(s.id, mem);
    s.room = this; s.member = mem;
    this.emptySince = null;
    this._attach(mem);
    if (!mem.watch && this.w.mode === 'lobby') this._addLobbySeat(mem);
    this.roomState(mem);
    this.broadcast(T.ROSTER_EVENT, { tick: this.nextTick, kind: 'member.join', session: s.id, name: s.name }, s);
    this.send(mem, T.ROOM_INFO, this.info());
    this.send(mem, T.MEMBERS, { room: this.id, full: true, members: this.membersOut() });
    this.memberSet(mem, s);
    if (this.state === 'playing' && !this.segPending) this.sendJoinState(mem);
    return null;
  }

  leave(s, { quiet = false } = {}) {
    const mem = this.members.get(s.id);
    if (!mem) return;
    if (this.w.mode === 'lobby') this._removeLobbySeat(mem); else this._releaseMatchSeat(mem);
    const planChanged = this._unclaim(s.id);
    this._detach(mem);
    this.members.delete(s.id);
    s.room = null; s.member = null;
    if (!quiet && s.conn) s.conn.send(encodeRoomGone());
    this.broadcast(T.ROSTER_EVENT, { tick: this.nextTick, kind: 'member.leave', session: s.id, name: s.name });
    this.broadcast(T.MEMBERS, { room: this.id, gone: [s.id] });
    if (s.id === this.owner) this._migrateHost();
    else if (planChanged) this.pushInfo();
    if (this.members.size === 0) this.emptySince = Date.now();
  }

  disconnect(s) {
    const mem = this.members.get(s.id);
    if (!mem) return;
    this._detach(mem);
    mem.cursor = null;
    const seat = this.w.of.get(s.id);
    if (seat !== undefined) this._control(seat, this.w.mode === 'lobby' ? 'vacant' : 'recovery');
    this.broadcast(T.ROSTER_EVENT, { tick: this.nextTick, kind: 'member.dropped', session: s.id, name: s.name, slot: seat === undefined ? -1 : seat });
    this.memberSet(mem);
  }
  resume(s) {
    const mem = this.members.get(s.id);
    if (!mem) return;
    mem.conn = s.conn; this._attach(mem);
    mem.lastSeq = -1;
    const seat = this.w.of.get(s.id);
    if (seat !== undefined) { this._bench(seat, false); this._control(seat, 'human'); }
    this.roomState(mem);
    this.send(mem, T.ROOM_INFO, this.info());
    this.send(mem, T.MEMBERS, { room: this.id, full: true, members: this.membersOut() });
    if (this.state === 'playing' && !this.segPending) this.sendJoinState(mem);
    this.broadcast(T.ROSTER_EVENT, { tick: this.nextTick, kind: 'member.resumed', session: s.id, name: s.name, slot: seat === undefined ? -1 : seat }, s);
    this.memberSet(mem, s);
  }

  /** ROOM_JOIN of the room you are in: its state again, in place (a client's resync; the seat, claim and host stay). */
  rejoin(mem) {
    this.roomState(mem);
    this.send(mem, T.ROOM_INFO, this.info());
    this.send(mem, T.MEMBERS, { room: this.id, full: true, members: this.membersOut() });
    if (this.state === 'playing' && !this.segPending) this.sendJoinState(mem); else mem.waitJoin = true;
    return null;
  }

  _setHost(sid) {
    const old = this.owner;
    this.owner = sid;
    for (const x of [old, sid]) { const m = x && this.members.get(x); if (m) this.memberSet(m); }
    const s = sid ? this.server.sessions.get(sid) : null;
    this.broadcast(T.ROSTER_EVENT, { tick: this.nextTick, kind: 'host', session: sid, name: s ? s.name : '' });
    this.pushInfo();
  }
  /** The host left: the longest-connected remaining human (connected ones first) becomes host. */
  _migrateHost() {
    if (this.kind !== 'world') return;
    const c = [...this.members.values()].sort((a, b) => (b.s.conn ? 1 : 0) - (a.s.conn ? 1 : 0) || a.joined - b.joined);
    this._setHost(c.length ? c[0].s.id : null);
  }

  // ------------------------------------------------------------------------------------------ players
  /** Lobby: claim a plan slot (slot = plan index or 'auto'). Match: take a free seat (the existing takeover). */
  requestSeat(mem, slot, team) {
    if (this.kind !== 'world') return REASON.NOT_WORLD;
    if (this.phase === 'lobby' || this.phase === 'starting') {
      // any slot nobody else claimed: a player's claim beats the slot's plan (an AI slot is played by him, a vacant
      // one filled - _beginMatch reads the claim first). QA (WORLD-QA.md bug 1): the default plan is all AI.
      const free = (p) => !p.claim || p.claim === mem.s.id;
      let i = -1;
      if (slot === 'auto') {
        for (const ctl of ['open', 'ai', 'vacant']) { i = this.plan.findIndex((p) => p.ctl === ctl && (team === undefined || p.team === team) && free(p)); if (i >= 0) break; }
        if (i < 0) return REASON.NO_FREE_SEAT;
      } else {
        if (!Number.isInteger(slot) || !this.plan[slot]) return REASON.BAD_SEAT;
        if (!free(this.plan[slot])) return REASON.SEAT_TAKEN;
        i = slot;
      }
      this._unclaim(mem.s.id);
      this.plan[i].claim = mem.s.id;
      if (mem.watch) { mem.watch = false; if (this.w.mode === 'lobby') this._addLobbySeat(mem); this.memberSet(mem); }
      this.pushInfo();
      return null;
    }
    if (this.phase !== 'match' || this.segPending) return REASON.WRONG_PHASE;
    if (!this.conf.midJoin) return REASON.MID_JOIN_OFF;
    if (this.w.of.has(mem.s.id)) return REASON.ALREADY_SEATED;
    const taken = (x) => this.w.owner.has(x.slot);
    let s;
    if (slot === 'auto') {
      const teams = team === undefined ? [0, 1] : [team];
      for (const want of ['vacant', 'ai']) { s = this.seats.find((x) => teams.includes(x.team) && !taken(x) && x.controller === want); if (s) break; }
      if (!s) return REASON.NO_FREE_SEAT;
    } else {
      s = Number.isInteger(slot) ? this.seats.find((x) => x.slot === slot) : null;
      if (!s) return REASON.BAD_SEAT;
      if (taken(s)) return REASON.SEAT_TAKEN;
    }
    if (mem.light) { mem.light = false; this.sendJoinState(mem); }
    const seat = s.slot;
    this.w.of.set(mem.s.id, seat); this.w.owner.set(seat, mem.s.id);
    this.seatOwner[seat] = mem.s.id; mem.seat = seat; mem.lastSeq = -1; mem.watch = false;
    this._bench(seat, false);
    this._control(seat, 'human');
    this.roomState(mem);
    this.broadcast(T.ROSTER_EVENT, { tick: this.nextTick, kind: 'seat.taken', slot: seat, session: mem.s.id, name: mem.s.name });
    this.memberSet(mem);
    return null;
  }

  /** The host puts a member on a team for the next match (the user's request 2026-12-07: "for host, they can set
   *  teams or other players"); lobby only. team undefined: unassigned (he takes any free slot himself, or the match
   *  fills him in). A full team: the member who claimed its last slot latest swaps over. */
  assignSeat(host, to, team) {
    if (this.kind !== 'world') return REASON.NOT_WORLD;
    if (!this.isHost(host)) return REASON.NOT_HOST;
    if (this.phase !== 'lobby' && this.phase !== 'starting') return REASON.WRONG_PHASE;
    const mem = this.members.get(to);
    if (!mem) return REASON.NO_SUCH_MEMBER;
    const sid = mem.s.id;
    if (team === undefined || team === null) { if (this._unclaim(sid)) this.pushInfo(); return null; }
    if (this.plan.some((p) => p.claim === sid && p.team === team)) return null;
    const mine = this.plan.findIndex((p) => p.claim === sid);
    let i = -1;
    for (const ctl of ['open', 'ai', 'vacant']) { i = this.plan.findIndex((p) => p.team === team && p.ctl === ctl && !p.claim); if (i >= 0) break; }
    if (i < 0) {
      // full: swap with a member on that team (into this member's old slot, else unassigned)
      i = this.plan.findIndex((p) => p.team === team && p.claim);
      if (i < 0) return REASON.NO_FREE_SEAT;
      const other = this.plan[i].claim;
      this.plan[i].claim = null;
      if (mine >= 0) this.plan[mine].claim = other;
    }
    if (mine >= 0 && this.plan[mine].claim === sid) this.plan[mine].claim = null;
    this.plan[i].claim = sid;
    if (mem.watch) { mem.watch = false; if (this.w.mode === 'lobby') this._addLobbySeat(mem); this.memberSet(mem); }
    this.pushInfo();
    return null;
  }

  releaseSeat(mem) {
    if (this.kind !== 'world') return REASON.NOT_WORLD;
    if (this.phase === 'lobby' || this.phase === 'starting') { if (!this._unclaim(mem.s.id)) return REASON.NOT_SEATED; this.pushInfo(); return null; }
    if (this.phase !== 'match' || this.segPending) return REASON.WRONG_PHASE;
    if (!this._releaseMatchSeat(mem)) return REASON.NOT_SEATED;
    this.roomState(mem); this.memberSet(mem);
    return null;
  }

  /** Watch (on) or stop watching. Lobby: a watcher has no athlete; match: a watcher gives up their seat. */
  spectate(mem, on = true) {
    if (this.kind !== 'world') return REASON.NOT_WORLD;
    if (on) {
      mem.watch = true;
      if (this._unclaim(mem.s.id)) this.pushInfo();
      if (this.w.mode === 'lobby') this._removeLobbySeat(mem); else this._releaseMatchSeat(mem);
    } else {
      mem.watch = false;
      if (this.w.mode === 'lobby') this._addLobbySeat(mem);
    }
    if (!this.segPending) this.roomState(mem);
    this.memberSet(mem);
    return null;
  }

  /** Mid-match, the host only: the AI of a seat nobody holds on, or off (vacant, benched). */
  seatAi(mem, slot, on) {
    if (this.kind !== 'world') return REASON.NOT_WORLD;
    if (!this.isHost(mem)) return REASON.NOT_HOST;
    if (this.phase !== 'match' || this.segPending) return REASON.WRONG_PHASE;
    if (!Number.isInteger(slot) || !this.seats.some((x) => x.slot === slot)) return REASON.BAD_SEAT;
    if (this.w.owner.has(slot)) return REASON.SEAT_TAKEN;
    if (on) { this._bench(slot, false); this._control(slot, 'ai'); } else { this._control(slot, 'vacant'); this._bench(slot, true); }
    this.broadcast(T.ROSTER_EVENT, { tick: this.nextTick, kind: 'seat.ai', slot, on: !!on, session: mem.s.id, name: mem.s.name });
    return null;
  }
  stylePick() { return REASON.NOT_WORLD; }        // (world rooms: loadout.set)
  /**
   * Input. A world room moves people between seats all the time (lobby -> match -> results -> lobby, stage changes,
   * rolls, benching, watchers): a client's frames for a seat it just lost are in flight at every switch. Those are
   * dropped quietly - never a reject, never a strike (I2 saw 'not-seated' at every phase change). Frames for a seat
   * that is somebody else's are dropped the same way; the base rules (tick window, dedup) apply to the rest.
   */
  input(mem, msg) {
    if (this.segPending || mem.seat < 0 || msg.slot !== mem.seat) return null;
    // (frames from a client whose page stalled - the forest's first paint is ~3.5 s - arrive past the tick window: the
    // room has already run those ticks with his last input; dropped quietly too, counted, the client catches up by
    // itself. A reject here only told the player 'too far behind' for something that fixes itself)
    const r = super.input(mem, msg);
    if (r === REASON.TICK_WINDOW) { mem.lateDropped = (mem.lateDropped || 0) + 1; return null; }
    return r;
  }
  newGame() { /* (legacy only: a world room changes segments through its phases) */ }
  isWaiting() { return false; }

  /** A loadout of a restricted Style (not in the server's registry): taken only when this room's host enabled it
   *  (conf.special) - the room's sim checks it again against its segment's rules. -> { style, zone } | null */
  specialLoadout(d) {
    if (this.kind !== 'world' || this.isPublic || !d || typeof d.style !== 'string' || !(this.conf.special || []).includes(d.style)) return null;
    const zone = typeof d.zone === 'string' && d.zone.startsWith(d.style + '.') ? d.zone : '';
    return { style: d.style, zone };
  }
  /** loadout.set mid-match with loadoutPolicy 'never' on a seated player: refused. */
  loadoutLocked(mem) { return this.kind === 'world' && this.phase === 'match' && this.w.mode !== 'lobby' && this.w.of.has(mem.s.id) && this.conf.loadoutPolicy === 'never'; }
  /** The member's loadout changed (already stored on the session): a roster event for their athlete, if they have one. */
  loadoutChanged(mem) {
    const seat = this.w.of.get(mem.s.id), l = mem.s.loadout;
    this.memberSet(mem);
    if (seat === undefined || !l || this.phase === 'results') return;            // (the next segment's config carries it)
    if (this.w.mode === 'lobby' || this.conf.loadoutPolicy !== 'never') this._roster({ type: 'loadout', seat, style: l.style, zone: l.zone, policy: this.conf.loadoutPolicy });
  }
  profileChanged(mem) { this.memberSet(mem); }

  // --------------------------------------------------------------------------------------------- host
  /** room.config. -> null | { reason, detail } (a queued stage is a reason too: stage-queued, never a strike) */
  configure(mem, d) {
    if (!this.isHost(mem)) return { reason: REASON.NOT_HOST };
    let out = null;
    if (d.name !== undefined) { const n = cleanName(d.name, LIMITS.maxRoomName); if (n) this.name = n; }
    if (d.special !== undefined) {
      const why = specialRefusal(this.cfg, { kind: this.kind, isPublic: d.public ?? this.isPublic }, { host: true, admin: !!mem.s.admin });
      if (why && d.special.length) return { reason: REASON.BAD_CONFIG, detail: why };
    }
    if (d.public !== undefined) this.isPublic = d.public;
    for (const k of ['jerseys', 'aiReplace', 'midJoin', 'loadoutPolicy']) if (d[k] !== undefined) this.conf[k] = d[k];
    // restricted Styles: the host's list (checked above); a room made public drops them. The running segment keeps
    // the rules it started with; the lobby rolls at once so they apply there now, a match from its next segment.
    const sp0 = (this.conf.special || []).join(',');
    if (d.special !== undefined) this.conf.special = cleanSpecial(d.special, this.cfg);
    if (this.isPublic) this.conf.special = [];
    if ((this.conf.special || []).join(',') !== sp0 && this.phase === 'lobby') this._rollLobby();
    if (d.maxPlayers !== undefined) this.conf.maxPlayers = Math.min(d.maxPlayers, this.cfg.rooms.maxMembers);
    if (d.format !== undefined && d.format !== this.conf.format) {
      if (this.phase === 'match') {
        const n = sizeOf(d.format), now = this.teamSize();
        if (n < now) out = { reason: REASON.CANNOT_SHRINK, detail: `this match is ${now}v${now}; a match only grows` };
        else { this.conf.format = d.format; this.plan = this._replan(d.format); if (n > now) { this._post({ t: 'resize', size: n }); this.broadcast(T.ROSTER_EVENT, { tick: this.nextTick, kind: 'resize.pending', size: n, session: mem.s.id, name: mem.s.name }); } }
      } else { this.conf.format = d.format; this.plan = this._replan(d.format); }
    }
    if (d.stage !== undefined) {
      if (d.stage === this.stage) this.nextStage = null;
      else if (this.phase === 'lobby') { this.nextStage = null; this._lobbySegment(d.stage); }
      else { this.nextStage = d.stage; out = out || { reason: REASON.STAGE_QUEUED, detail: `the stage changes to ${d.stage} after the ${this.phase === 'starting' ? 'match' : this.phase}` }; }
    }
    this.pushInfo();
    return out;
  }
  _replan(format) {
    const next = defaultPlan(format), old = this.plan;
    for (let i = 0; i < old.length; i++) {
      const p = old[i];
      if (!p.claim || !this.members.has(p.claim)) continue;
      let j = i < next.length && next[i].team === p.team && !next[i].claim ? i : next.findIndex((q) => q.team === p.team && !q.claim);
      if (j < 0) j = next.findIndex((q) => !q.claim);
      if (j >= 0) next[j].claim = p.claim;
    }
    return next;
  }
  setPlan(mem, plan) {
    if (!this.isHost(mem)) return REASON.NOT_HOST;
    if (this.phase !== 'lobby') return REASON.WRONG_PHASE;
    const next = normPlan(plan, this.conf.format);
    if (!next) return REASON.BAD_PLAN;
    this.plan.forEach((p, i) => { if (p.claim && next[i] && next[i].team === p.team && this.members.has(p.claim)) next[i].claim = p.claim; });
    this.plan = next;
    this.pushInfo();
    return null;
  }
  startMatch(mem) {
    if (!this.isHost(mem)) return REASON.NOT_HOST;
    if (this.phase !== 'lobby') return REASON.WRONG_PHASE;
    if (this.plan.length !== 2 * sizeOf(this.conf.format)) return REASON.BAD_PLAN;
    const claimed = this.plan.some((p) => p.claim && this.members.has(p.claim));
    const aiBoth = [0, 1].every((t) => this.plan.some((p) => p.team === t && p.ctl === 'ai'));
    if (!claimed && !aiBoth) return REASON.PLAN_EMPTY;
    this.phase = 'starting';
    const ms = this.cfg.rooms.matchStartMs;
    this._timer(ms, () => { if (this.phase === 'starting') this._beginMatch(); });
    this.broadcast(T.ROSTER_EVENT, { tick: this.nextTick, kind: 'match.starting', inMs: ms, format: this.conf.format });
    this.pushInfo();
    return null;
  }
  endMatch(mem) {
    if (!this.isHost(mem)) return REASON.NOT_HOST;
    if (this.phase === 'starting') { this._clearTimer(); this.phase = 'lobby'; this.broadcast(T.ROSTER_EVENT, { tick: this.nextTick, kind: 'match.cancelled' }); this.pushInfo(); return null; }
    if (this.phase !== 'match' || this.segPending) return REASON.WRONG_PHASE;
    this._results('ended');
    return null;
  }
  transferHost(mem, to) {
    if (!this.isHost(mem)) return REASON.NOT_HOST;
    const t = this.members.get(to);
    if (!t || !t.s.conn) return REASON.NO_SUCH_MEMBER;
    if (to !== this.owner) this._setHost(to);
    return null;
  }

  // --------------------------------------------------------------------------------------------- the list
  summary() {
    const lobbyish = this.phase === 'lobby' || this.phase === 'starting';
    const free = (x) => !this.seatOwner[x.slot];
    let openSlots, aiSlots;
    if (lobbyish) { openSlots = this.plan.filter((p) => !p.claim).length; aiSlots = this.plan.filter((p) => p.ctl === 'ai' && !p.claim).length; }
    else {
      openSlots = this.conf.midJoin && this.phase === 'match' ? this.seats.filter((x) => free(x) && (x.controller === 'vacant' || x.controller === 'ai')).length : 0;
      aiSlots = this.seats.filter((x) => free(x) && x.controller === 'ai').length;
    }
    let spectators = 0; for (const m of this.members.values()) if (m.watch || !this.w.of.has(m.s.id)) spectators++;   // (the worker view: right while a segment is on its way)
    const host = this.owner ? this.server.sessions.get(this.owner) : null;
    const sum = this.summaryData || {};
    return {
      id: this.id, kind: this.kind, name: this.name, host: host ? host.name : '', mode: lobbyish ? 'lobby' : this.mode, sim: this.server.simKind, state: this.state,
      public: this.isPublic, phase: this.phase, stage: this.stage, format: this.conf.format, jerseys: this.conf.jerseys,
      players: this.members.size, members: this.members.size, max: this.capacity(), spectators, openSlots, aiSlots,
      score: this.phase === 'match' || this.phase === 'results' ? sum.score ?? null : null, waiting: false, tick: this.nextTick,
      tickMs: this.stats ? +this.stats.tickMs.mean.toFixed(3) : null,
    };
  }
}

// the 'you left the room' roomState (the base sends the same)
const encodeRoomGone = () => encodeJson(T.ROOM_STATE, { room: null, role: 'none', seat: -1 });
