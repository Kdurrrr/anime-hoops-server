// The anime game's network client (directive 09, Agent 14). The spec is docs/anime/MP-PLAN.md "The client
// contract"; how it works, with the numbers, is docs/anime/net-client.md.
//
// Authoritative deterministic input replication: the server broadcasts one tick frame per 1/60 s; this client runs
// a replica room (createRoom({ ...joinState.config, authority: false })) and applies the same frames in order,
// through a jitter buffer; it compares the server's state hash every hashEvery ticks and resyncs on a mismatch.
// A joiner fast-forwards from the tick log, muted, while `cover` (the server's view snapshots) is drawn.
//
// No DOM and no globals: the WebSocket class, the clock (now() in ms) and the storage ({ get, set, remove }) are
// injected (timers too, defaulting to the host's setTimeout), so this same file runs in the page and in Node tests.
// The wire format is src/anime/net/protocol.js; this file never re-implements it.
//
// ================================================================================== THE CLIENT API (directive 11)
// W5 (the phone) and the page code against this list. Every request returns true if it was sent (connected and
// welcomed), false if not; the server's answer comes back as state + events. A refusal is a 'reject' event
// { reason, ref, detail } with a REASON code from protocol.js (listed below).
//
//   const client = createClient({ url, WebSocket, createRoom, inputPolicy, now, storage, name, build, fetchBuild })
//   await client.connect()            hello (or resume); the client is NOT in the world yet (legacy pages stay as before)
//   client.close()                    clean close: leaves at once, never reconnects
//
// The world
//   enterWorld()                      into a plaza (the public waiting area: lobby forever, the Court, 12 a shard).
//                                     From then on: leaving a room puts you back in a plaza; the room list is pushed.
//   createRoom({ name, stage, format, maxPlayers, public, jerseys, aiReplace, midJoin, loadoutPolicy, plan })
//                                     a world room in its lobby; you are its host. stage 'court' | 'beach' | 'forest';
//                                     format '1v1' | '2v2' | '3v3' | '5v5'; maxPlayers 1..12; loadoutPolicy
//                                     'deadBall' | 'never'; plan [{ team: 0|1, pos?, ctl: 'ai' | 'vacant' | 'open' }]
//   joinRoom(id, { spectate })        join a room by id (private rooms: by id only); spectate = watch, no athlete
//   leaveRoom()                       leave (a world client goes back to a plaza; leaving the plaza leaves the world)
//   requestSlot(slot = 'auto', team)  lobby: claim plan slot `slot` (its index) for the next match; mid-match: take a
//                                     free seat (AI or vacant) if the room allows mid-match joins
//   releaseSlot()                     lobby: give up your claim; mid-match: give up your seat (AI or vacant takes it)
//   spectate(on = true)               watch (lobby: no athlete; match: give up your seat) / stop watching.
//                                     (spectate('r3', { light }) with a room id still joins a room as a watcher)
//   setProfile({ name?, outfit? })    your name and Closet outfit (court.fit: { wear, socks, number }); shown to members
//   setLoadout({ style, zone })       Style and Zone, independent. Lobby: applied at once; match: per the room's
//                                     loadoutPolicy ('deadBall': at the next dead ball; 'never': refused, loadout-locked)
// Host only (NOT_HOST otherwise)
//   setConfig({ name?, stage?, format?, jerseys?, aiReplace?, midJoin?, loadoutPolicy?, maxPlayers?, public? })
//                                     stage outside the lobby: kept as nextStage (reject 'stage-queued', not an error)
//   setSlots(plan)                    the organized match's plan (lobby only)
//   startMatch()                      lobby -> starting -> match (needs a claimed slot, or AI on both teams)
//   endMatch()                        match -> results -> lobby (starting -> lobby)
//   transferHost(sessionId)
//   assign(sessionId, team | null)    host, lobby: put a member on a team for the next match
//   chat(text)                        a chat line to your room / plaza; arrives as 'chat' { from, name, text, t, self }
//   setSeatAI(slot, on)               mid-match: the AI of a free seat on, or off (vacant, benched)
// Legacy (anime-19/20 pages): create({ mode, ... }), join(room, { seat, light, mode }), leave(), pickStyle(id), list()
//
// State                              client.state (the connection, as before: phase offline | connecting | lobby
//                                     (= connected, in no room) | joining | catchup | live; room, seat, roster, ...)
//                                     client.world: { entered, kind: null | 'plaza' | 'world' | 'legacy', room, name,
//                                       phase: 'lobby' | 'starting' | 'match' | 'results', stage, nextStage, host,
//                                       isHost, config { format, jerseys, aiReplace, midJoin, loadoutPolicy,
//                                       maxPlayers, public, name, stage }, plan [{ slot, team, pos, ctl, claim, name }],
//                                       members [{ id, name, outfit, loadout, seat, joinedAt, host, spectator,
//                                       watching, connected }], list [room list entries], inMs, score, profile }
// Events (client.on(name, fn) -> off)
//   'world'  (world)                  anything in client.world changed
//   'room'   (info)                   the room's info (ROOM_INFO): phase, stage, host, config, plan
//   'phase'  ({ phase, prev, stage, nextStage, inMs })        the room's phase changed (or its stage)
//   'host'   ({ host, isHost, name }) the host changed
//   'members' (members, delta)        the member list (delta: { full } | { set } | { gone })
//   'list'   (rooms)                  the room list (pushed when it changes, once in the world)
//   'reject' ({ reason, ref, detail }) a refusal; ref is the message type (protocol.js T)
//   'roster' (roster, event)          roster events (seat.add / seat.remove / seats / controller / game.over /
//                                     match.starting / match.cancelled / host / seat.taken / ...)
//   'protocolError' ({ type, kind, message, phase })   (I1) a server message this client could not decode (also an
//                                     'error' event; client.state.protocolError keeps the last one). A JOIN_STATE that
//                                     fails leaves the phase on 'joining': the page should show it, not wait forever
//   plus the existing: 'state', 'welcome', 'joined', 'live', 'left', 'close', 'expired', 'desync', 'resync', ...
// Room list entry (world): { id, kind: 'world', name, host, players, max, stage, phase, format, score, openSlots,
//   aiSlots, spectators, jerseys, public, mode }   (legacy rooms: kind 'legacy', the old fields)
// Reason codes the world adds: not-host, not-world-room, wrong-phase, stage-queued, bad-config, bad-plan, plan-empty,
//   cannot-shrink, mid-join-off, bad-outfit, bad-loadout, loadout-locked, no-such-member (and the old: room-full,
//   server-full, no-such-room, seat-taken, bad-seat, no-free-seat, rate-limit, ...)

import * as P from './protocol.js';
import { TickStore, ArrivalJitter, Playout, TICK_MS } from './jitter.js';
import { ClockSync } from './clocksync.js';
import { Lane, mulberry32 } from './netsim.js';

const { T, REASON, CLOSE_APP } = P;
const OPEN = 1;                                     // WebSocket.OPEN
const JOIN_REFS = new Set([T.ROOM_JOIN, T.ROOM_CREATE, T.SPECTATE, T.WORLD_ENTER]);
const CONFIG_KEYS = ['name', 'stage', 'format', 'jerseys', 'aiReplace', 'midJoin', 'loadoutPolicy', 'maxPlayers', 'public'];
const freshWorld = (w = {}) => ({
  entered: !!w.entered, kind: null, room: null, name: '', phase: null, stage: null, nextStage: null, host: null, isHost: false,
  config: null, plan: [], members: [], list: w.list || [], inMs: 0, score: null, profile: w.profile || { name: '', outfit: null, loadout: null },
});
const STOP_CODES = new Set([CLOSE_APP.AUTH, CLOSE_APP.REPLACED, CLOSE_APP.KICKED]);

export const PHASES = Object.freeze(['offline', 'connecting', 'lobby', 'joining', 'catchup', 'live']);

/** A storage that forgets on reload (Node tests, or a page that wants no persistence). */
export function memoryStorage() {
  const m = new Map();
  return { get: (k) => (m.has(k) ? m.get(k) : null), set: (k, v) => { m.set(k, String(v)); }, remove: (k) => { m.delete(k); } };
}

const DEFAULTS = Object.freeze({
  catchupBudgetMs: 8,        // ms of replica work per update() while fast-forwarding
  pingMs: 1000,              // app ping period (the server allows 4 a second)
  reconnectBaseMs: 500,      // first reconnect delay, doubled per attempt ...
  reconnectMaxMs: 8000,      // ... up to this, then jittered x0.75..1.25
  autoReconnect: true,
  redundancy: 3,             // older frames repeated in every input packet (protocol max: 3, 4 frames a packet)
  maxStampPerUpdate: 8,      // ticks stamped in one update() at most; a bigger jump starts a new run
  minTarget: 1, maxTarget: 6, // jitter buffer target bounds (ticks)
  fastForwardTicks: 60,      // live: more than this buffered (about 1 s) -> fast-forward muted
  shrinkAfterMs: 4000,       // jitter buffer: calm time before the target shrinks by one tick
  reorderWindow: 16,         // ticks a hole may span before it is a gap (only the debug reorder makes holes)
  holeMs: 1000,              // ms a hole may last before it is a gap
  maxResyncsPerMinute: 3,    // more than this and the client stops replaying and degrades to the cover view
  maxInputPerSec: 80,        // input packets a second at most (the server allows 90, burst 180)
  sendEvery: 0,              // one input packet every this many ticks, each carrying the ticks since the last one
                             // (0 = what the server asks for in welcome.limits.inputEvery, else 1: a packet a tick)
  tokenKey: 'anime.net.token',
});

export function createClient(opts) { return new NetClient(opts); }

class NetClient {
  constructor(o = {}) {
    if (!o.url) throw new Error('createClient: url required');
    if (!o.WebSocket) throw new Error('createClient: WebSocket class required (inject it)');
    this.url = o.url;
    this.WS = o.WebSocket;
    this.makeRoom = o.createRoom || null;       // the replica factory (net/room.js createRoom)
    this.now = o.now || (() => Date.now());
    this.storage = o.storage || memoryStorage();
    this.name = P.cleanName(o.name || '');
    this.pageBuild = o.build || null;      // the build this page's code is (from /__build at load)
    this.build = o.build || null;          // the build sent in hello
    this.fetchBuild = o.fetchBuild || null;
    this.policy = o.inputPolicy || null;
    this.setTimeout = o.setTimeout || ((f, ms) => globalThis.setTimeout(f, ms));
    this.clearTimeout = o.clearTimeout || ((h) => globalThis.clearTimeout(h));
    this.opt = { ...DEFAULTS };
    for (const k of Object.keys(DEFAULTS)) if (o[k] !== undefined) this.opt[k] = o[k];
    this.seed = (o.seed !== undefined ? o.seed : P.fnv1a(new TextEncoder().encode(`${this.name}|${o.url}`))) >>> 0;

    this.state = {
      phase: 'offline', session: null, server: null, room: null, roomName: '', role: 'none', seat: -1, light: false,
      roster: [], members: [], rtt: 0, jitter: 0, serverTick: 0, tick: 0, behind: 0, hashOk: true,
      lastReject: null, rooms: [], admin: false, reconnectIn: 0, attempt: 0, loss: 0, mode: null,
    };
    this.world = freshWorld();
    this.replica = null;
    this.cover = null;
    this.lastView = null;
    this.muted = false;
    this.listeners = new Map();

    // debug knobs (directive section 34): read live by both lanes; `in` / `out` override per direction
    this._debug = { latencyMs: 0, jitterMs: 0, lossPct: 0, reorderPct: 0, seed: this.seed, in: null, out: null };
    // the names the net UI's dev panel uses (ui/net/dev.js): latency / jitter in ms, loss / reorder as 0..1, desync()
    const alias = (name, key, k) => Object.defineProperty(this._debug, name, { enumerable: true, get: () => this._debug[key] / k, set: (v) => { this._debug[key] = (Number(v) || 0) * k; } });
    alias('latency', 'latencyMs', 1); alias('jitter', 'jitterMs', 1); alias('loss', 'lossPct', 100); alias('reorder', 'reorderPct', 100);
    Object.defineProperty(this._debug, 'desync', { enumerable: false, value: () => this.forceDesync() });
    const knobs = (dir) => () => { const d = this._debug, x = d[dir] || {}; return { latencyMs: x.latencyMs ?? d.latencyMs, jitterMs: x.jitterMs ?? d.jitterMs, lossPct: x.lossPct ?? d.lossPct, reorderPct: x.reorderPct ?? d.reorderPct }; };
    const timers = { now: this.now, setTimeout: this.setTimeout, clearTimeout: this.clearTimeout };
    this.inLane = new Lane('in', { ...timers, cfg: knobs('in'), seed: this.seed ^ 0x1234567, deliver: (it) => this._fromLane(it) });
    this.outLane = new Lane('out', { ...timers, cfg: knobs('out'), seed: this.seed ^ 0x7654321, deliver: (it) => this._toSocket(it) });

    this.store = new TickStore();
    this.arrival = new ArrivalJitter();
    this.playout = new Playout(this.opt);
    this.clock = new ClockSync();
    this.stats = {
      bytesIn: 0, bytesOut: 0, bytesInTotal: 0, bytesOutTotal: 0, ticksPerSec: 0, applied: 0, loss: 0,
      buffered: 0, target: this.playout.target, underruns: 0, rate: 1, rateMin: 1, rateMax: 1,
      lateInputs: 0, late: 0, windowRejects: 0, inputsSent: 0, packetsSent: 0, inputThrottled: 0,
      resyncs: 0, desyncs: 0, hashChecks: 0, hashMismatches: 0, protocolErrors: 0, gapErrors: 0, applyErrors: 0,
      rtt: 0, jitter: 0, arrivalJitter: 0, lead: 0, reconnects: 0, connects: 0,
      catchup: null, debug: { outDropped: 0, outStalled: 0, inStalled: 0, reordered: 0 },
    };
    this._win = { at: -1, bytesIn: 0, bytesOut: 0, applied: 0 };

    this.ws = null; this.gen = 0; this.welcomed = false;
    this.closing = false; this.stopped = true; this.attempt = 0; this.reconnectTimer = null; this.pingTimer = null;
    this.hashEvery = 60;
    this.resyncing = null;            // { why } while a resync's leave + join is in flight
    this.joinNowTick = 0; this.joinAt = 0; this.catchWork = 0; this.catchTicks = 0;
    this.mine = new Map(); this.theirs = new Map();
    this.corruptNext = false;
    this.resyncTimes = []; this.degraded = false;
    this.inputTimes = [];
    this.pings = new Map();           // ping t (u32 ms) -> sent at, waiting for its pong
    this.pingFate = [];               // the last 20 settled pings: true = lost (no pong in time)
    this.lastRoom = null; this.lastSeat = -1;
    this._resetInput();
  }

  // ---------------------------------------------------------------------------------------------- events
  on(ev, fn) {
    let s = this.listeners.get(ev); if (!s) this.listeners.set(ev, (s = new Set()));
    s.add(fn);
    return () => s.delete(fn);
  }
  emit(ev, ...a) {
    const s = this.listeners.get(ev);
    if (!s || !s.size) return;
    for (const fn of [...s]) { try { fn(...a); } catch (e) { if (ev !== 'error') this.emit('error', e); } }
  }
  _phase(p) { if (this.state.phase !== p) { this.state.phase = p; this.emit('state', this.state); } }
  _changed() { this.emit('state', this.state); }

  // ------------------------------------------------------------------------------------------- debug knobs
  get debug() { return this._debug; }
  set debug(v) { Object.assign(this._debug, v || {}); }
  /** Tests: corrupt the next recorded hash so the desync -> resync path runs. */
  forceDesync() { this.corruptNext = true; }

  // --------------------------------------------------------------------------------------------- connection
  /** Connects (hello, or resume with the stored token). Resolves at the first welcome; rejects if it stops first. */
  connect() {
    if (!this.stopped) return this._welcomeP;
    this.closing = false; this.stopped = false; this.attempt = 0;
    this._welcomeP = new Promise((ok, no) => { this._welcomeOk = ok; this._welcomeNo = no; });
    this._welcomeP.catch(() => {});
    this._connect();
    return this._welcomeP;
  }

  /** Clean close (1000): the server frees the seat at once. Never reconnects. */
  close() {
    this.closing = true; this.stopped = true;
    if (this.reconnectTimer !== null) { this.clearTimeout(this.reconnectTimer); this.reconnectTimer = null; }
    this._stopPing();
    this.inLane.clear(); this.outLane.clear();
    const ws = this.ws; this.ws = null; this.gen++;
    if (ws) { try { ws.close(1000, 'bye'); } catch {} }
    this._leftRoom(false);
    this.welcomed = false;
    this._phase('offline');
    if (this._welcomeNo) { this._welcomeNo(new Error('closed')); this._welcomeNo = null; }
  }

  async _connect() {
    this.reconnectTimer = null;
    if (this.stopped) return;
    this._phase('connecting');
    if (this.fetchBuild) {
      let b;
      try { b = await this.fetchBuild(); } catch (e) { return this._scheduleReconnect(); }
      if (this.stopped) return;
      if (b) {
        if (this.pageBuild && b !== this.pageBuild) return this._reload(`the server runs build ${b}, this page is ${this.pageBuild}`);
        this.build = b; if (!this.pageBuild) this.pageBuild = b;
      }
    }
    let ws;
    try { ws = new this.WS(this.url); } catch (e) { return this._scheduleReconnect(); }
    const gen = ++this.gen;
    this.ws = ws; this.welcomed = false; this.stats.connects++;
    this.inLane.clear(); this.outLane.clear();
    ws.binaryType = 'arraybuffer';
    ws.onopen = () => { if (gen === this.gen) this._onOpen(); };
    ws.onmessage = (e) => {
      if (gen !== this.gen) return;
      const d = e.data;
      const bytes = d instanceof ArrayBuffer ? new Uint8Array(d) : ArrayBuffer.isView(d) ? new Uint8Array(d.buffer, d.byteOffset, d.byteLength) : null;
      if (!bytes) { this.stats.protocolErrors++; return; }
      this.stats.bytesInTotal += bytes.length;
      this.inLane.push({ bytes });
    };
    ws.onclose = (e) => { if (gen === this.gen) this.inLane.push({ close: { code: e.code, reason: e.reason || '' } }); };
    ws.onerror = () => {};
  }

  _onOpen() {
    const token = this.storage.get(this.opt.tokenKey);
    if (!this.build) { this.stats.protocolErrors++; this._sendJson(T.HELLO, { v: P.PROTOCOL_VERSION, build: '0', name: this.name }); return; }
    if (token) this._sendJson(T.RESUME, { v: P.PROTOCOL_VERSION, build: this.build, token });
    else this._sendJson(T.HELLO, { v: P.PROTOCOL_VERSION, build: this.build, name: this.name || 'Player' });
  }

  _fromLane(it) {
    if (it.close) return this._onClose(it.close.code, it.close.reason);
    let m;
    try { m = P.decode(it.bytes, 'server'); } catch (e) {
      // (surfaced, never swallowed: a join state the client can't read would otherwise leave it on 'joining' forever)
      this.stats.protocolErrors++;
      const type = it.bytes && it.bytes.length ? it.bytes[0] : -1;
      const info = { type, kind: Object.keys(T).find((k) => T[k] === type) || String(type), message: String(e && e.message || e), phase: this.state.phase };
      this.state.protocolError = info;
      this.emit('protocolError', info);
      this.emit('error', Object.assign(new Error(`protocol: ${info.kind} ${info.message}`), { protocol: info }));
      return;
    }
    this._onMessage(m);
  }
  _toSocket(it) {
    const ws = this.ws;
    if (!ws || ws.readyState !== OPEN) return;
    try { ws.send(it.bytes); this.stats.bytesOutTotal += it.bytes.length; } catch {}
  }
  _send(bytes) { if (!this.ws) return false; this.outLane.push({ bytes }); return true; }
  _sendJson(type, obj) { return this._send(P.encodeJson(type, obj)); }

  _onClose(code, reason) {
    const wasRoom = this.state.room, wasSeat = this.state.seat;
    this.ws = null; this.welcomed = false; this.gen++;
    this._stopPing();
    this.pings.clear();
    this.inLane.clear(); this.outLane.clear();
    this._disposeReplica();
    this._resetInput();
    this.resyncing = null;
    if (this.closing) { this._phase('offline'); return; }
    if (wasRoom) { this.lastRoom = wasRoom; this.lastSeat = wasSeat; }
    this.emit('close', { code, reason });
    if (code === CLOSE_APP.BUILD_MISMATCH || code === CLOSE_APP.PROTOCOL_VERSION) return this._reload(reason || `closed ${code}`);
    if (code === CLOSE_APP.RESUME_EXPIRED) {
      // the token is dead (grace over, or the server restarted): a fresh session with hello; the room is the UI's
      // call (we never take a seat by ourselves)
      this.storage.remove(this.opt.tokenKey);
      this._leftRoom(false);
      this.emit('expired', { room: this.lastRoom, seat: this.lastSeat });
      return this._scheduleReconnect(0);
    }
    if (STOP_CODES.has(code)) { this.stopped = true; this._leftRoom(false); this._phase('offline'); if (this._welcomeNo) { this._welcomeNo(new Error(`closed ${code}`)); this._welcomeNo = null; } return; }
    this._scheduleReconnect();
  }

  _scheduleReconnect(delay) {
    if (this.stopped || !this.opt.autoReconnect) { this.stopped = true; this._phase('offline'); return; }
    if (delay === undefined) {
      const a = this.attempt++;
      const base = Math.min(this.opt.reconnectMaxMs, this.opt.reconnectBaseMs * Math.pow(2, a));
      delay = Math.round(base * (0.75 + 0.5 * mulberry32((this.seed + Math.imul(a + 1, 0x9e3779b1)) >>> 0)()));
    }
    this.stats.reconnects++;
    this.state.reconnectIn = delay;
    this.state.attempt = Math.max(1, this.attempt);
    this._phase('connecting');
    this._changed();
    this.reconnectTimer = this.setTimeout(() => this._connect(), delay);
  }

  _reload(why) {
    this.stopped = true;
    if (this.reconnectTimer !== null) { this.clearTimeout(this.reconnectTimer); this.reconnectTimer = null; }
    this._leftRoom(false);
    this._phase('offline');
    this.emit('reload', { why });
    if (this._welcomeNo) { this._welcomeNo(new Error('reload')); this._welcomeNo = null; }
  }

  _startPing() {
    this._stopPing();
    const tick = () => {
      this.pingTimer = this.setTimeout(tick, this.opt.pingMs);
      if (this.ws && this.welcomed) {
        const t = this.now();
        this._settlePings(t);
        const k = Math.floor(t) >>> 0;
        this.pings.set(k, t);
        this._send(P.encodePing(k));
      }
    };
    tick();
  }
  /**
   * state.loss: the share of the last 20 pings with no pong within max(3 s, 4 x srtt). Over a real WebSocket (TCP) a
   * lost packet is retransmitted, so this mostly shows the debug loss knob, a dead link, or pongs so late they count
   * as lost; real TCP loss shows up as RTT and jitter instead.
   */
  _settlePings(now) {
    const wait = Math.max(3000, 4 * this.clock.srtt);
    for (const [k, at] of this.pings) if (now - at > wait) { this.pings.delete(k); this._pingFate(true); }
  }
  _pingFate(lost) {
    this.pingFate.push(lost); if (this.pingFate.length > 20) this.pingFate.shift();
    const n = this.pingFate.filter(Boolean).length;
    this.state.loss = this.stats.loss = Math.round((n / this.pingFate.length) * 100) / 100;
  }
  _stopPing() { if (this.pingTimer !== null && this.pingTimer !== undefined) this.clearTimeout(this.pingTimer); this.pingTimer = null; }

  // ------------------------------------------------------------------------------------------------ requests
  _ready() { return !!(this.ws && this.welcomed); }
  list() { return this._ready() && this._sendJson(T.LIST, {}); }
  create({ mode = '3v3', name, difficulty, public: pub, seat, ai } = {}) {
    if (!this._ready()) return false;
    const o = { mode }; if (name) o.name = name; if (difficulty) o.difficulty = difficulty; if (pub !== undefined) o.public = !!pub; if (seat !== undefined) o.seat = seat;
    if (ai === 'open' || ai === 'fill') o.ai = ai;          // ('open': the free seats wait for players instead of the AI playing them)
    if (!this.state.room) this._phase('joining');
    return this._sendJson(T.ROOM_CREATE, o);
  }
  join(room, { seat, light, mode } = {}) {
    if (!this._ready()) return false;
    const o = { room: String(room) }; if (seat !== undefined) o.seat = seat; if (light !== undefined) o.light = !!light; if (mode) o.mode = mode;
    if (!this.state.room) this._phase('joining');
    return this._sendJson(T.ROOM_JOIN, o);
  }
  spectate(room, { light } = {}) {
    if (!this._ready()) return false;
    const o = { room: String(room) }; if (light !== undefined) o.light = !!light;
    if (!this.state.room) this._phase('joining');
    return this._sendJson(T.SPECTATE, o);
  }
  leave() { return this._ready() && !!this.state.room && this._sendJson(T.ROOM_LEAVE, {}); }
  requestSlot(slot = 'auto', team) { if (!this._ready()) return false; const o = { slot }; if (team !== undefined) o.team = team; return this._sendJson(T.SLOT_REQUEST, o); }
  releaseSlot() { return this._ready() && this._sendJson(T.SLOT_RELEASE, {}); }
  /** The AI of a free seat on or off (off = an open seat: it stands and waits for a player). */
  setSeatAI(slot, on) { return this._ready() && !!this.state.room && this._sendJson(T.SEAT_AI, { slot: slot | 0, on: !!on }); }
  pickStyle(styleId) { return this._ready() && this.state.seat >= 0 && this._sendJson(T.STYLE_PICK, { slot: this.state.seat, styleId }); }

  // --------------------------------------------------------------------------------- the world (directive 11)
  get isHost() { return this.world.isHost; }
  enterWorld() {
    if (!this._ready()) return false;
    this.world.entered = true;
    if (!this.state.room) this._phase('joining');
    return this._sendJson(T.WORLD_ENTER, {});
  }
  createRoom(opts = {}) {
    if (!this._ready()) return false;
    const o = {};
    for (const k of CONFIG_KEYS) if (opts[k] !== undefined) o[k] = opts[k];
    if (Array.isArray(opts.plan)) o.plan = opts.plan.map((p) => { const x = { team: p.team, ctl: p.ctl }; if (p.pos) x.pos = p.pos; return x; });
    if (!this.state.room) this._phase('joining');
    return this._sendJson(T.ROOM_CREATE, o);
  }
  joinRoom(id, { spectate = false, light } = {}) {
    if (!this._ready()) return false;
    const o = { room: String(id) }; if (light !== undefined) o.light = !!light;
    if (!this.state.room) this._phase('joining');
    return this._sendJson(spectate ? T.SPECTATE : T.ROOM_JOIN, o);
  }
  leaveRoom() { return this.leave(); }
  setConfig(patch = {}) {
    const o = {}; for (const k of CONFIG_KEYS) if (patch[k] !== undefined) o[k] = patch[k];
    return this._ready() && !!this.state.room && this._sendJson(T.ROOM_CONFIG, o);
  }
  setSlots(plan) {
    if (!Array.isArray(plan)) return false;
    return this._ready() && !!this.state.room && this._sendJson(T.ROOM_SLOTS, { plan: plan.map((p) => { const x = { team: p.team, ctl: p.ctl }; if (p.pos) x.pos = p.pos; return x; }) });
  }
  startMatch() { return this._ready() && !!this.state.room && this._sendJson(T.MATCH_START, {}); }
  endMatch() { return this._ready() && !!this.state.room && this._sendJson(T.MATCH_END, {}); }
  transferHost(to) { return this._ready() && !!this.state.room && this._sendJson(T.HOST_TRANSFER, { to: String(to) }); }
  // the host puts a member on team 0 / 1 for the next match (null: unassigned)
  assign(to, team = null) { const o = { to: String(to) }; if (team === 0 || team === 1) o.team = team; return this._ready() && !!this.state.room && this._sendJson(T.ROOM_ASSIGN, o); }
  // a chat line to your room or plaza (trimmed to LIMITS.maxChat)
  chat(text) { const t = String(text || '').trim().slice(0, P.LIMITS.maxChat); return !!t && this._ready() && !!this.state.room && this._sendJson(T.CHAT, { text: t }); }
  setProfile({ name, outfit } = {}) {
    const o = {}; if (name !== undefined) o.name = P.cleanName(name); if (outfit !== undefined) o.outfit = outfit;
    if (o.name !== undefined) { this.name = o.name; this.world.profile.name = o.name; }
    if (o.outfit !== undefined) this.world.profile.outfit = o.outfit;
    return this._ready() && this._sendJson(T.PROFILE_SET, o);
  }
  setLoadout({ style, zone } = {}) {
    if (typeof style !== 'string' || typeof zone !== 'string') return false;
    return this._ready() && this._sendJson(T.LOADOUT_SET, { style, zone });
  }

  _onRoomInfo(d) {
    const w = this.world, prev = w.phase, prevStage = w.stage, prevHost = w.host;
    if (this.state.room && d.room !== this.state.room) return;     // (a late one from the room we just left)
    w.room = d.room; w.kind = d.kind || 'world'; w.name = d.name || ''; w.phase = d.phase; w.stage = d.stage || null; w.nextStage = d.nextStage || null;
    w.host = d.host || null; w.isHost = !!d.host && d.host === this.state.session;
    w.config = d.config || null; w.plan = Array.isArray(d.plan) ? d.plan : []; w.inMs = d.inMs || 0; w.score = d.score ?? null;
    this.emit('room', d);
    if (prev !== w.phase || prevStage !== w.stage) this.emit('phase', { phase: w.phase, prev, stage: w.stage, nextStage: w.nextStage, inMs: w.inMs });
    if (prevHost !== w.host) this.emit('host', { host: w.host, isHost: w.isHost, name: d.hostName || '' });
    this.emit('world', w);
  }
  _onMembers(d) {
    const w = this.world;
    if (this.state.room && d.room !== this.state.room) return;
    const key = (x) => x.id || x.session;
    if (d.full) w.members = (d.members || []).map((x) => ({ ...x }));
    for (const x of d.set || []) { const i = w.members.findIndex((y) => key(y) === key(x)); if (i >= 0) w.members[i] = { ...x }; else w.members.push({ ...x }); }
    for (const id of d.gone || []) { const i = w.members.findIndex((y) => key(y) === id); if (i >= 0) w.members.splice(i, 1); }
    const me = w.members.find((x) => key(x) === this.state.session);
    if (me) w.profile = { name: me.name, outfit: me.outfit ?? null, loadout: me.loadout ?? null };
    this.emit('members', w.members, d);
    this.emit('world', w);
  }

  // ------------------------------------------------------------------------------------------------ messages
  _onMessage(m) {
    switch (m.kind) {
      case 'welcome': return this._onWelcome(m.data);
      case 'roomList': this.state.rooms = m.data.rooms; this.world.list = m.data.rooms; this.emit('rooms', this.state.rooms); this.emit('list', this.world.list); return this.emit('world', this.world);
      case 'roomInfo': return this._onRoomInfo(m.data);
      case 'members': return this._onMembers(m.data);
      case 'chatLine': { const d = m.data || {}; this.emit('chat', { from: d.from, name: d.name || 'player', text: d.text, t: d.t, self: d.from === this.state.session }); return; }
      case 'roomState': return this._onRoomState(m.data);
      case 'joinState': return this._onJoinState(m.data);
      case 'joinChunk': {
        if (!this.replica) return;
        for (let i = 0; i < m.frames.length; i++) { const err = this.store.put(m.firstTick + i, m.frames[i]); if (err) return this._protocolError(err); }
        return;
      }
      case 'tick': {
        const now = this.now();
        this.clock.onTick(m.tick, now);
        if (!this.replica) return;
        const err = this.store.put(m.tick, m.payload);
        if (err) return this._protocolError(err);
        this.arrival.sample(m.tick, now);
        return;
      }
      case 'hash': return this._onHash(m.tick, m.hash);
      case 'viewSnap': {
        if (m.fmt !== P.VIEW_FMT.JSON) return;
        this.lastView = m.view;
        if (!this.replica || this.state.phase !== 'live') this.cover = m.view;
        return this.emit('view', m.view, m.tick);
      }
      case 'rosterEvent': return this._onRoster(m.data);
      case 'reject': return this._onReject(m.data);
      case 'pong': {
        if (this.pings.delete(m.t)) this._pingFate(false);
        const rtt = this.clock.onPong(m.t, m.serverTick, this.now(), !!this.state.room);
        if (rtt >= 0) { this.state.rtt = this.stats.rtt = Math.round(this.clock.srtt * 10) / 10; this.state.jitter = this.stats.jitter = Math.round(this.clock.rttvar * 10) / 10; }
        return;
      }
      case 'inputAck': if (m.seq > this.ackSeq || this.ackSeq === undefined) this.ackSeq = m.seq; return;
      case 'adminReply': return this.emit('admin', m.data);
      default:
    }
  }

  _onWelcome(d) {
    this.welcomed = true; this.attempt = 0; this.state.reconnectIn = 0; this.state.attempt = 0;
    this.storage.set(this.opt.tokenKey, d.token);
    this.state.session = d.session;
    this.state.admin = !!d.admin;
    this.state.server = { name: d.server && d.server.name, url: d.server && d.server.url, sim: d.sim, build: d.build, tickRate: d.tickRate, hashEvery: d.hashEvery, viewHz: d.viewHz, limits: d.limits || null, world: d.world || null };
    if (d.profile) this.world.profile = { name: d.profile.name || '', outfit: d.profile.outfit ?? null, loadout: d.profile.loadout ?? null };
    if (d.world) this.world.entered = !!d.world.entered;
    if (d.hashEvery) this.hashEvery = d.hashEvery;
    // (a server that counts messages - the Cloudflare one - asks for fewer, bigger input packets: every tick's frame
    // still goes out exactly as stamped, up to maxInputFrames a packet)
    this.sendEvery = Math.max(1, Math.min(P.LIMITS.maxInputFrames, Math.floor(Number(this.opt.sendEvery || (d.limits && d.limits.inputEvery) || 1)) || 1));
    this._startPing();
    if (d.resumed && d.room) {
      // same session, same room and seat; the server re-streams the current game (roomState + joinState follow)
      this.state.room = d.room; this.state.seat = d.seat; this._phase('joining');
    } else {
      this._leftRoom(false);
      this._phase('lobby');
    }
    this.emit('welcome', { resumed: !!d.resumed, session: d.session });
    this._changed();
    if (this._welcomeOk) { this._welcomeOk(this.state); this._welcomeOk = null; this._welcomeNo = null; }
  }

  _onRoomState(d) {
    if (d.room === null || d.room === undefined) {
      if (this.resyncing) return;            // the leave half of a resync: the join follows
      return this._leftRoom(true);
    }
    const st = this.state;
    if (st.seat !== d.seat) this._resetInput();
    // (another room - the world moves you between a plaza and rooms without a 'left': the old replica goes now)
    if (st.room && st.room !== d.room) { this._disposeReplica(); this.cover = null; this.world = freshWorld(this.world); this._phase('joining'); }
    st.room = d.room; st.roomName = d.name || ''; st.role = d.role; st.seat = d.seat; st.light = !!d.light;
    if (st.phase === 'lobby' || st.phase === 'connecting') this._phase('joining');
    this._changed();
  }

  _leftRoom(emit) {
    const st = this.state, was = st.room;
    this._disposeReplica();
    this.cover = null; this.lastView = null;
    st.room = null; st.roomName = ''; st.role = 'none'; st.seat = -1; st.light = false; st.roster = []; st.members = []; st.mode = null;
    st.tick = 0; st.behind = 0; st.hashOk = true;
    this._resetInput();
    this.resyncing = null;
    const hadWorld = !!this.world.room;
    this.world = freshWorld(this.world);
    if (emit && hadWorld) this.emit('world', this.world);
    if (emit) {
      if (this.welcomed) this._phase('lobby');
      if (was) this.emit('left', { room: was });
      this.emit('roster', st.roster);
      this._changed();
    }
  }

  _onJoinState(d) {
    const st = this.state, now = this.now();
    const sameRoom = st.room === d.room && !!this.replica;
    const newGame = sameRoom && d.startTick === 0 && !this.resyncing;
    const why = this.resyncing ? 'resync' : newGame ? 'newGame' : 'join';
    this._disposeReplica();
    this.resyncing = null; this.degraded = false;
    st.room = d.room; st.roomName = d.name || st.roomName; st.role = d.role || st.role; st.seat = d.seat ?? st.seat; st.light = !!d.light;
    st.roster = (d.roster || []).map((r) => ({ ...r }));
    st.members = (d.members || []).map((x) => ({ ...x }));
    if (d.hashEvery) this.hashEvery = d.hashEvery;
    st.mode = d.mode || (d.config && d.config.mode) || st.mode;      // (d.mode: the size now - a game may have grown)
    this.cover = d.view || null; this.lastView = this.cover;
    this.mine.clear(); this.theirs.clear();
    this.clock.onJoin(d.nowTick, now);
    this.arrival.reset();
    this._resetInput();
    this.joinNowTick = d.nowTick; this.joinAt = now; this.catchWork = 0; this.catchTicks = 0;
    this.store.reset(d.startTick);
    if (d.light || !this.makeRoom) {
      this.replica = null;
      this._phase('live');
    } else {
      try { this.replica = this.makeRoom({ ...d.config, authority: false }); }
      catch (e) { this.replica = null; this.stats.applyErrors++; this.emit('error', e); this._phase('live'); return; }
      if ((this.replica.tick >>> 0) !== d.startTick) this.store.reset(this.replica.tick >>> 0);
      this.playout.acc = 0;
      this._phase('catchup');
    }
    this.emit('joined', { room: d.room, why, startTick: d.startTick, nowTick: d.nowTick, light: !!d.light, role: st.role, seat: st.seat });
    this.emit('roster', st.roster);
    this._changed();
  }

  _disposeReplica() {
    if (this.replica) { try { this.replica.dispose(); } catch {} }
    this.replica = null;
    this.store.reset(0);
    this.mine.clear(); this.theirs.clear();
  }

  _onRoster(d) {
    const st = this.state, r = d.slot !== undefined ? st.roster.find((x) => x.slot === d.slot) || null : null;
    const mem = d.session ? st.members.find((x) => x.session === d.session) : null;
    // r.pending: the controller a seat is waiting for (the server asked the room; the tick that hands over has not run)
    const want = (c) => { if (!r) return; if (r.controller === c) delete r.pending; else r.pending = c; };
    switch (d.kind) {
      case 'controller': if (r) { r.controller = d.controller; if (r.pending === d.controller) delete r.pending; } break;
      case 'seat.taken': if (r) { r.session = d.session; r.name = d.name || ''; want('human'); } if (mem) mem.seat = d.slot; break;
      case 'seat.released': if (r && r.session === d.session) { r.session = null; r.name = ''; want(d.to === 'vacant' ? 'vacant' : 'ai'); } if (mem) mem.seat = -1; break;
      case 'member.join': if (!mem && d.session) st.members.push({ session: d.session, name: d.name || '', seat: -1, light: false, connected: true }); break;
      case 'member.leave': if (mem) st.members.splice(st.members.indexOf(mem), 1); break;
      case 'member.dropped': if (mem) mem.connected = false; if (r && d.slot >= 0) want('recovery'); break;
      case 'member.resumed': if (mem) mem.connected = true; if (r && d.slot >= 0) want('human'); break;
      case 'style.next': if (r) r.nextStyleId = d.styleId; break;
      case 'seat.ai': if (r && !r.session) want(d.on ? 'ai' : 'vacant'); break;
      // the room grew live (2v2 -> 3v3): the whole seat list again; the replica got its new seats from the tick frames
      case 'resize': case 'seats': if (Array.isArray(d.roster)) st.roster = d.roster.map((x) => ({ ...x })); if (d.mode) st.mode = d.mode; break;
      default:
    }
    this.emit('roster', st.roster, d);
  }

  _onReject(d) {
    this.state.lastReject = { reason: d.reason, ref: d.ref, detail: d.detail || '', at: this.now() };
    if (d.reason === REASON.TICK_WINDOW) this.stats.windowRejects++;
    this.emit('reject', this.state.lastReject);
    if (d.reason === REASON.BUILD_MISMATCH || d.reason === REASON.PROTOCOL_VERSION) return;   // the close (4002/4001) follows
    if (JOIN_REFS.has(d.ref) && !/^redirected/.test(d.detail || '') && d.reason !== REASON.ALREADY) {
      if (this.resyncing) { this.resyncing = null; return this._leftRoom(true); }
      if (!this.state.room && this.welcomed && this.state.phase === 'joining') this._phase('lobby');
    }
    this._changed();
  }

  // ------------------------------------------------------------------------------------------- hash and resync
  _record(tick, h) {
    if (this.corruptNext) { h = (h ^ 0x5bd1e995) >>> 0; this.corruptNext = false; }
    const theirs = this.theirs.get(tick);
    if (theirs !== undefined) { this.theirs.delete(tick); return this._compare(tick, h, theirs); }
    this.mine.set(tick, h);
    if (this.mine.size > 32) this.mine.delete(this.mine.keys().next().value);
  }
  _onHash(tick, h) {
    if (!this.replica) return;
    const mine = this.mine.get(tick);
    if (mine !== undefined) { this.mine.delete(tick); return this._compare(tick, mine, h); }
    if (tick >= this.store.next) { this.theirs.set(tick, h); if (this.theirs.size > 256) this.theirs.delete(this.theirs.keys().next().value); }
  }
  _compare(tick, mine, theirs) {
    this.stats.hashChecks++;
    if (mine === theirs) { if (!this.state.hashOk) { this.state.hashOk = true; this._changed(); } return; }
    this.stats.hashMismatches++; this.stats.desyncs++;
    this.state.hashOk = false;
    this.emit('desync', { tick, mine, theirs });
    this._resync('desync');
  }
  _protocolError(why) {
    this.stats.gapErrors++;
    this._resync(why);
  }
  /** Leave and rejoin the room (same seat): the server re-streams the game, the replica replays it from the log. */
  _resync(why) {
    if (this.resyncing || !this.state.room || !this._ready()) return;
    const st = this.state, t = this.now();
    this.resyncTimes = this.resyncTimes.filter((x) => t - x < 60000);
    if (this.resyncTimes.length >= this.opt.maxResyncsPerMinute) return this._degrade(why);
    this.resyncTimes.push(t);
    this.stats.resyncs++;
    this.resyncing = { why };
    this._disposeReplica();
    this._phase('joining');
    this.emit('resync', { why, room: st.room, seat: st.seat });
    // (a world room or plaza re-sends its state in place: leaving it would give up the seat, the claim, the host)
    if (this.world.room === st.room && this.world.kind && this.world.kind !== 'legacy') { this._sendJson(T.ROOM_JOIN, { room: st.room, light: false }); return; }
    this._sendJson(T.ROOM_LEAVE, {});
    this._sendJson(T.ROOM_JOIN, { room: st.room, seat: st.seat >= 0 ? st.seat : 'none', light: false });
  }

  /**
   * Too many resyncs in a minute: this replica cannot follow (a build or dmath problem a resync will not fix).
   * Stop replaying, show the server's view snapshots (cover) instead, and tell the page ('resync-failed'). The next
   * joinState (a new game, or the page rejoining) builds a replica again.
   */
  _degrade(why) {
    if (this.degraded) return;
    this.degraded = true;
    this._disposeReplica();
    this.cover = this.lastView;
    this._sendJson(T.VIEW_SUB, { on: true });
    this._phase('live');
    this.emit('resync-failed', { why, resyncs: this.resyncTimes.length });
    this._changed();
  }

  // ------------------------------------------------------------------------------------------------- input
  _resetInput() {
    this.inputQueue = [];              // setInput frames since the last stamped tick (merged into the next)
    this.lastFrame = null;             // the last frame stamped (repeated, edges dropped, when the display is slow)
    this.lastStamp = -1;               // the newest tick stamped
    this.hist = [];                    // [{ seq, tick, bytes }] stamped and sent, oldest first
    this.held = 0;                     // the newest frames of hist no packet has carried yet (sendEvery > 1)
    this.lead = 0;
    if (this.seq === undefined) this.seq = 0;    // never reset: the server dedups by seq
    this.ackSeq = -1;
  }

  /** This display frame's local InputFrame (the room codec's bytes, 1-16 B). The client stamps and sends it. */
  setInput(bytes) {
    if (!(bytes instanceof Uint8Array) || bytes.length < 1 || bytes.length > P.LIMITS.maxFrameBytes) return false;
    if (this.state.seat < 0) { this.inputQueue.length = 0; return false; }
    this.inputQueue.push(bytes.slice());
    if (this.inputQueue.length > 32) this.inputQueue.splice(0, this.inputQueue.length - 32);
    return true;
  }

  _repeat(f) { return this.policy && this.policy.repeat ? this.policy.repeat(f) : f; }
  _merged() {
    const q = this.inputQueue;
    let f = null;
    if (q.length === 1) f = q[0];
    else if (q.length > 1) f = this.policy && this.policy.merge ? this.policy.merge(q) : q[q.length - 1];
    else if (this.lastFrame) f = this._repeat(this.lastFrame);
    this.inputQueue = [];
    return f;
  }

  _stamp(now) {
    const st = this.state;
    if (st.seat < 0 || !this._ready() || !st.room || !this.clock.known || this.resyncing || st.phase === 'joining') { this.inputQueue.length = 0; return; }
    // (a frame that waits for its packet leaves up to sendEvery - 1 ticks later: stamped that much further ahead, it
    // is as early at the server as a frame sent on its own)
    const leadWant = this.clock.leadFor() + ((this.sendEvery || 1) - 1);
    this.lead = this.lead ? this.lead + (leadWant - this.lead) * 0.1 : leadWant;
    this.stats.lead = Math.round(this.lead * 100) / 100;
    const want = Math.floor(this.clock.serverTick(now) + this.lead);
    if (!this.inputQueue.length && !this.lastFrame) return;          // the page never gave us a frame
    if (this.lastStamp < 0 || want - this.lastStamp > this.opt.maxStampPerUpdate || want < this.lastStamp - 30) { this._flushHeld(now); this.lastStamp = want - 1; }
    const k = want - this.lastStamp;
    if (k <= 0) return;                // the display ran ahead of the ticks: keep merging into the next one
    for (let i = 0; i < k; i++) {
      const f = i === 0 ? this._merged() : this._repeat(this.lastFrame);
      if (!f) return;
      this._sendFrame(this.lastStamp + 1, f, now);
    }
  }

  _sendFrame(tick, bytes, now) {
    const e = { seq: this.seq++, tick, bytes, at: now };
    this.hist.push(e); if (this.hist.length > 64) this.hist.shift();
    this.lastStamp = tick; this.lastFrame = bytes;
    this.stats.inputsSent++;
    if (tick <= this.store.max && this.replica) this.stats.lateInputs++;    // the server has already run that tick
    // (sendEvery > 1: this frame waits for the packet of a later tick, which carries it)
    if ((this.sendEvery || 1) > 1 && this.held + 1 < this.sendEvery) { this.held++; this.emit('input', e); return; }
    this._sendPacket(now);
    this.emit('input', e);
  }

  /** A new run of ticks is about to start: the frames still waiting for a packet go out now (they could not ride in a later one). */
  _flushHeld(now) { if (this.held > 0 && this.hist.length && this._ready() && this.state.seat >= 0) this._sendPacket(now); this.held = 0; }

  /** One input packet ending at the newest stamped frame. */
  _sendPacket(now) {
    const e = this.hist[this.hist.length - 1];
    // the frames no packet has carried yet come first (never dropped for the redundancy limit); then up to
    // `redundancy` older ones: consecutive (seq and tick) and not yet acknowledged
    const frames = [e.bytes], must = this.held;
    this.held = 0;
    for (let i = this.hist.length - 2, prev = e; i >= 0 && frames.length < P.LIMITS.maxInputFrames && (frames.length <= must || frames.length <= this.opt.redundancy); i--) {
      const h = this.hist[i];
      if (h.seq !== prev.seq - 1 || h.tick !== prev.tick - 1 || h.seq <= this.ackSeq) break;
      frames.unshift(h.bytes); prev = h;
    }
    // the server's rate limit: over maxInputPerSec in the last second, skip this packet (the frame still rides in
    // the next packets as redundancy)
    while (this.inputTimes.length && now - this.inputTimes[0] >= 1000) this.inputTimes.shift();
    if (this.inputTimes.length >= this.opt.maxInputPerSec) { this.stats.inputThrottled++; return; }
    this.inputTimes.push(now);
    this._send(P.encodeInput({ slot: this.state.seat, seq: e.seq, tick: e.tick, frames }));
    this.stats.packetsSent++;
  }

  /** The frames sent whose tick the replica has not applied yet, oldest first: [{ seq, tick, bytes }]. */
  pendingInputs() {
    const at = this.replica ? this.replica.tick >>> 0 : this.store.next;
    return this.hist.filter((e) => e.tick >= at).map((e) => ({ seq: e.seq, tick: e.tick, bytes: e.bytes }));
  }
  /** Ticks between a local input and the replica showing it (lead + one-way latency + jitter buffer), measured. */
  get localDelayTicks() {
    if (this.lastStamp >= 0 && this.replica) return Math.max(0, this.lastStamp + 1 - (this.replica.tick >>> 0));
    return Math.round(this.clock.leadFor() + this.playout.target);
  }

  // ------------------------------------------------------------------------------------------------ update
  /** Once per display frame (dtReal in seconds). -> ticks applied to the replica. */
  update(dtReal) {
    const now = this.now();
    const dtMs = Math.max(0, Math.min(250, (Number(dtReal) || 0) * 1000));
    this.muted = false;
    let n = 0;
    this._stamp(now);
    if (this.replica) {
      const err = this.store.checkHole(now, { window: this.opt.reorderWindow, maxMs: this.opt.holeMs });
      if (err) this._protocolError(err);
      else if (this.state.phase === 'catchup') n = this._catchup();
      else if (this.state.phase === 'live') n = this._live(dtMs, now);
    }
    this._numbers(now);
    return n;
  }

  _applyOne() {
    const tick = this.store.next, payload = this.store.take(), r = this.replica;
    try { r.apply(payload); } catch (e) { this.stats.applyErrors++; this._resync(`apply failed at tick ${tick}: ${e && e.message}`); return false; }
    this.stats.applied++;
    if (this.listeners.has('tick')) this.emit('tick', tick, payload);
    if (tick % this.hashEvery === 0) this._record(tick, r.hash() >>> 0);
    return this.replica === r;
  }

  _catchup() {
    const t0 = this.now(), budget = this.opt.catchupBudgetMs, target = this.playout.target;
    let n = 0;
    this.muted = true;
    while (this.replica && this.store.buffered > 0) {
      if (this.store.next >= this.joinNowTick && this.store.buffered <= target) break;
      if (!this._applyOne()) break;
      n++;
      if (this.now() - t0 >= budget) break;
    }
    const t1 = this.now();
    this.catchWork += t1 - t0; this.catchTicks += n;
    if (this.replica && this.store.next >= this.joinNowTick && this.store.buffered <= target) this._goLive(t1);
    return n;
  }

  _goLive(now) {
    const ticksPerSec = this.catchWork > 0 ? Math.round(this.catchTicks / (this.catchWork / 1000)) : null;
    this.stats.catchup = { ticks: this.catchTicks, workMs: Math.round(this.catchWork * 10) / 10, wallMs: Math.round(now - this.joinAt), ticksPerSec };
    this.cover = null;
    this.playout.acc = 0;
    this._phase('live');
    this._sendJson(T.VIEW_SUB, { on: false });
    this.emit('live', { ...this.stats.catchup });
  }

  _live(dtMs, now) {
    const a = this.arrival;
    const jit = a.lastAt >= 0 ? a.peak * Math.pow(0.5, Math.max(0, now - a.lastAt) / a.halfLifeMs) : 0;
    this.playout.adapt(jit, now);
    const plan = this.playout.plan(dtMs, this.store.buffered, now);
    let n = 0;
    if (plan.fastForward) {
      const t0 = this.now();
      this.muted = true;
      while (n < plan.n && this.replica && this.store.buffered > 0) { if (!this._applyOne()) break; n++; if (this.now() - t0 >= this.opt.catchupBudgetMs) break; }
    } else {
      while (n < plan.n && this.replica) { if (!this._applyOne()) break; n++; }
    }
    return n;
  }

  _numbers(now) {
    const st = this.state, s = this.stats, w = this._win;
    st.tick = this.replica ? this.replica.tick >>> 0 : 0;
    st.serverTick = Math.floor(this.clock.serverTick(now));
    st.behind = this.replica ? Math.max(0, st.serverTick - st.tick) : 0;
    s.buffered = this.store.buffered; s.target = this.playout.target; s.underruns = this.playout.underruns;
    s.rate = this.playout.rate; s.rateMin = this.playout.rateMin; s.rateMax = this.playout.rateMax; s.rateTime = this.playout.rateTime;
    s.arrivalJitter = Math.round(this.arrival.peak * 10) / 10;
    s.debug.outDropped = this.outLane.dropped; s.debug.outStalled = this.outLane.stalled; s.debug.inStalled = this.inLane.stalled;
    s.debug.reordered = this.inLane.reordered + this.outLane.reordered;
    s.late = s.lateInputs;
    if (w.at < 0) { w.at = now; w.bytesIn = s.bytesInTotal; w.bytesOut = s.bytesOutTotal; w.applied = s.applied; return; }
    const dt = now - w.at;
    if (dt >= 1000) {
      s.bytesIn = Math.round((s.bytesInTotal - w.bytesIn) * 1000 / dt);
      s.bytesOut = Math.round((s.bytesOutTotal - w.bytesOut) * 1000 / dt);
      s.ticksPerSec = Math.round((s.applied - w.applied) * 10000 / dt) / 10;
      w.at = now; w.bytesIn = s.bytesInTotal; w.bytesOut = s.bytesOutTotal; w.applied = s.applied;
    }
  }
}
