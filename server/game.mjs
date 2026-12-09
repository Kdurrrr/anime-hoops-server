// The game server on the main thread: WebSocket upgrades (origin allow-list, connection limits), sessions
// (hello, build check, auth hook, tokens, resume within the grace time), per-session rate limits and strikes,
// room discovery and quick-join, and the dispatch of every client message. The sims run in the rooms' workers.
//
// The server is the only authority: no client message carries a position, a score, a possession or any outcome.
// A client sends input frames for the one seat it owns and requests (join, take a seat, leave, pick a Style for
// the next game). Everything else is decided by the room's sim and reaches the client as tick frames.
//
// The world (directive 11, W1; docs/anime/WORLD-PLAN.md): `world.enter` puts a session in a plaza (not automatic on
// hello, so a legacy client - the anime-19 page, the tools - sees exactly the old server); from then on it is a world
// client: leaving a room puts it back in a plaza and the room list is pushed to it when it changes. room.create
// without a `mode` makes a world room (server/world.mjs) whose creator is its host. Profiles ({ name, outfit }) and
// loadouts ({ style, zone }) live on the session and travel as JSON member info (server/profile.mjs validates them).

import crypto from 'node:crypto';
import net from 'node:net';
import {
  T, REASON, CLOSE_APP, PROTOCOL_VERSION, LIMITS, ProtocolError, decode, encodeJson, encodePong, cleanName,
} from '../src/anime/net/protocol.js';
import { checkUpgrade, rejectUpgrade, completeUpgrade, CLOSE } from './ws.mjs';
import { RoomHost } from './rooms.mjs';
import { WorldRoom, normPlan, specialRefusal } from './world.mjs';
import { isLoopback, defaultAuth } from './config.js';
import { extraOrigins, matchOrigin } from '../deploy/cloudflare/origins.js';
import { loadAdapters, cleanOutfit, cleanLoadout, defaultRegistry } from './profile.mjs';

class Bucket {
  constructor(rate, burst) { this.rate = rate; this.burst = burst; this.tokens = burst; this.t = Date.now(); }
  take(n = 1) {
    const now = Date.now();
    this.tokens = Math.min(this.burst, this.tokens + ((now - this.t) / 1000) * this.rate); this.t = now;
    if (this.tokens < n) return false;
    this.tokens -= n; return true;
  }
}

const token = () => crypto.randomBytes(24).toString('base64url');
const sid = () => 's' + crypto.randomBytes(5).toString('hex');

export class GameServer {
  /**
   * spawnRoom(workerData) -> a worker-like object (server/room-node.mjs: a thread per room, or all rooms in this realm;
   * deploy/cloudflare/game.js: the Durable Object's). adapters: a promise in place of loadAdapters() where the profile
   * validators cannot be imported by path.
   */
  constructor(cfg, { build, simKind, roomModulePath, preloadPaths, auth, spawnRoom, adapters }) {
    this.cfg = cfg;
    this.build = build;
    this.simKind = simKind;
    this.roomModulePath = roomModulePath;
    this.preloadPaths = preloadPaths;
    if (typeof spawnRoom !== 'function') throw new Error('GameServer: spawnRoom is required (server/room-node.mjs spawnThread)');
    this.spawnRoom = spawnRoom;
    this.auth = auth || cfg.auth || defaultAuth;
    this.conns = new Set();
    this.perAddr = new Map();
    this.sessions = new Map();        // id -> session (connected or in grace)
    this.byToken = new Map();
    this.rooms = new Map();
    this.roomSeq = 0; this.plazaSeq = 0;
    this.counters = { upgrades: 0, refused: {}, protocolErrors: 0, rejects: {}, strikeouts: 0, slow: 0 };
    this.registry = defaultRegistry();       // the Style and Zone ids loadouts are checked against (the room workers report theirs)
    this.adaptersReady = adapters || loadAdapters();     // W4's validOutfit / validLoadout when they exist (server/profile.mjs)
    this.closing = false;
    this.since = Date.now();
    this.lastList = '';
    this.timer = setInterval(() => this._housekeep(), 1000);
    this.timer.unref?.();
    this.listTimer = setInterval(() => this._pushList(), cfg.rooms.listPushMs);
    this.listTimer.unref?.();
  }

  /** A room worker's ids (core/style.js registries in its realm): the loadout check uses them from now on. */
  noteRegistry(m) {
    if (Array.isArray(m.zones) && m.zones.length) this.registry = { styles: Array.isArray(m.styleIds) ? [...m.styleIds] : this.registry.styles, zones: m.zones, from: 'worker' };
  }

  log(...a) { if (this.cfg.log) console.log('[mp]', ...a); }

  // --------------------------------------------------------------------------------------------- connections
  handleUpgrade(req, socket, head) {
    const cfg = this.cfg;
    this.counters.upgrades++;
    const refuse = (status, why, headers) => { this.counters.refused[why] = (this.counters.refused[why] || 0) + 1; rejectUpgrade(socket, status, why, headers); };
    socket.on('error', () => {});
    let pathname;
    try { pathname = new URL(req.url || '/', 'http://x').pathname; } catch { return refuse(400, 'url'); }
    if (pathname !== cfg.ws.path) return refuse(404, 'path');
    const chk = checkUpgrade(req);
    if (!chk.ok) return refuse(chk.status, chk.reason, chk.headers);
    const origin = req.headers.origin;
    if (!this.originOk(origin)) return refuse(403, 'origin');
    let address = socket.remoteAddress || '';
    if (cfg.http.trustProxy && isLoopback(address)) {
      // behind a local tunnel (PUBLIC=1) every player arrives from 127.0.0.1: the per-address limit counts the address
      // the tunnel saw, the last X-Forwarded-For entry (the one the tunnel added; anything before it is the client's own claim)
      const xff = String(req.headers['x-forwarded-for'] || '').split(',').map((x) => x.trim()).filter(Boolean).pop() || '';
      if (net.isIP(xff)) address = xff;
    }
    const full = this.fullFor(address);
    if (full) return refuse(full.status, full.why);

    const conn = completeUpgrade(socket, head, chk.key, {
      maxPayload: cfg.ws.maxPayload, maxBuffered: cfg.ws.maxBuffered, maxControlFramesPerSec: cfg.ws.maxControlFramesPerSec,
    });
    this.attach(conn, { address, origin: origin || '', headers: req.headers });
  }

  /** Is this Origin header allowed to open a socket here? */
  originOk(origin) {
    if (!origin) return this.cfg.ws.allowNoOrigin;
    const o = String(origin).toLowerCase();
    return this.cfg.ws.origins.includes(o) || extraOrigins({ EXTRA_ORIGINS: this.cfg.ws.extraOrigins }).some((p) => matchOrigin(p, o));
  }
  /** Who is here, for the other servers' players (GET /__presence, docs/anime/SERVERS.md): display names in each
   *  plaza, the public rooms (as the room list shows them) and a head count. Nothing else about anyone. */
  presence() {
    const plazas = [...this.rooms.values()].filter((r) => r.kind === 'plaza' && r.state !== 'closed').slice(0, 16)
      .map((r) => ({ room: r.id, name: r.name, members: [...r.members.values()].slice(0, 64).map((m) => m.s.name) }));
    return { server: this.cfg.serverName, build: this.build, players: this.sessions.size, plazas, rooms: this.roomList().rooms };
  }
  /** The connection limits: null, or { status, why } for a refusal. */
  fullFor(address) {
    if (this.conns.size >= this.cfg.ws.maxConnections) return { status: 503, why: 'server-full' };
    if ((this.perAddr.get(address) || 0) >= this.cfg.ws.maxPerAddress) return { status: 429, why: 'per-address' };
    return null;
  }

  /**
   * An open connection joins the server (after the checks above). conn: the interface of ws.mjs WsConn - send,
   * sendFrame, close, fail, terminate, ping, on, open, lastSeen, lastPing, closeReceived, closeCode (the Cloudflare
   * server passes its own, deploy/cloudflare/conn.js).
   */
  attach(conn, { address, origin = '', headers = {} }) {
    const cfg = this.cfg;
    this.conns.add(conn);
    this.perAddr.set(address, (this.perAddr.get(address) || 0) + 1);
    conn.lastPing = Date.now();
    const pre = { conn, address, origin, headers, state: 'hello', session: null, strikes: 0, strikeT: Date.now(),
      buckets: this._buckets() };
    conn.pre = pre;
    pre.helloTimer = setTimeout(() => { if (pre.state === 'hello') { this._rejectPre(pre, REASON.HELLO_FIRST, 'hello timeout'); conn.close(CLOSE_APP.HELLO_TIMEOUT, 'hello timeout'); } }, cfg.ws.helloTimeoutMs);
    conn.on('message', (data, binary) => this._onMessage(pre, data, binary));
    conn.on('slow', () => { this.counters.slow++; this.log(`slow consumer cut off (${address}, ${pre.session ? pre.session.id : '-'})`); });
    conn.on('protocolError', () => { this.counters.protocolErrors++; });
    conn.on('close', () => {
      clearTimeout(pre.helloTimer);
      this.conns.delete(conn);
      const n = (this.perAddr.get(address) || 1) - 1;
      if (n <= 0) this.perAddr.delete(address); else this.perAddr.set(address, n);
      const s = pre.session;
      // a clean close (1000, the client said goodbye) leaves at once; anything else (1001 page unload, a dead
      // network, a kill) keeps the seat in 'recovery' for the grace time so the same token can come back
      if (s && s.conn === conn) this._dropped(s, conn.closeReceived && conn.closeCode === CLOSE.NORMAL);
    });
  }

  _buckets() {
    const r = this.cfg.rate;
    const pr = this.cfg.rooms.profilePerSec;
    return { input: new Bucket(r.inputPerSec, r.inputBurst), control: new Bucket(r.controlPerSec, r.controlBurst), ping: new Bucket(r.pingPerSec, r.pingBurst), reject: new Bucket(r.rejectsPerSec, r.rejectsPerSec * 2), profile: new Bucket(pr, Math.max(1, pr)) };
  }

  _housekeep() {
    const now = Date.now(), ws = this.cfg.ws;
    for (const c of this.conns) {
      if (now - c.lastSeen > ws.idleTimeoutMs) { c.terminate(); continue; }
      if (now - c.lastPing >= ws.pingIntervalMs) { c.lastPing = now; c.ping(); }
    }
    // (empty plazas close too, except the first PLAZA_KEEP of them)
    let keep = this.cfg.rooms.plazaKeep;
    for (const r of [...this.rooms.values()]) {
      if (r.kind === 'plaza' && keep > 0) { keep--; continue; }
      if (r.members.size === 0 && r.emptySince && now - r.emptySince >= this.cfg.rooms.emptyCloseMs) r.close(REASON.ROOM_CLOSED);
    }
  }

  /** World clients get the room list whenever it changed (at most every LIST_PUSH_MS). */
  _pushList() {
    let any = false;
    for (const s of this.sessions.values()) if (s.world && s.conn) { any = true; break; }
    if (!any) return;
    const list = this.roomList(), key = JSON.stringify(list.rooms);
    if (key === this.lastList) return;
    this.lastList = key;
    const msg = encodeJson(T.ROOM_LIST, { ...list, push: true });
    for (const s of this.sessions.values()) if (s.world && s.conn) s.conn.send(msg);
  }

  // ------------------------------------------------------------------------------------------------ replies
  send(s, type, obj) { if (s.conn) s.conn.send(encodeJson(type, obj)); }
  /** A refusal. Rate-limited per session (never amplifies a flood); strike = counts toward a close. */
  reject(s, reason, ref = 0, detail = '', strike = true) {
    const pre = s.pre || s;
    this.counters.rejects[reason] = (this.counters.rejects[reason] || 0) + 1;
    if (s.conn && pre.buckets.reject.take()) s.conn.send(encodeJson(T.REJECT, { reason, ref, detail: String(detail || '').slice(0, LIMITS.maxDetail) }));
    if (strike) this._strike(pre);
  }
  _rejectPre(pre, reason, detail = '') {
    this.counters.rejects[reason] = (this.counters.rejects[reason] || 0) + 1;
    if (pre.buckets.reject.take()) pre.conn.send(encodeJson(T.REJECT, { reason, ref: 0, detail }));
  }
  _strike(pre) {
    const now = Date.now();
    pre.strikes = Math.max(0, pre.strikes - (now - pre.strikeT) / 1000);   // one strike forgiven per second
    pre.strikeT = now;
    pre.strikes += 1;
    if (pre.strikes >= this.cfg.rate.maxStrikes && pre.conn.open) {
      this.counters.strikeouts++;
      pre.conn.send(encodeJson(T.REJECT, { reason: REASON.RATE_LIMIT, ref: 0, detail: 'too many refused messages' }));
      pre.conn.close(CLOSE_APP.STRIKES, 'strikes');
    }
  }

  roomList() {
    return { rooms: [...this.rooms.values()].filter((r) => r.isPublic && r.kind !== 'plaza' && r.state !== 'closed').slice(0, LIMITS.maxArray).map((r) => r.summary()),
      maxRooms: this.cfg.rooms.maxRooms, modes: this.cfg.rooms.modes, server: this.cfg.serverName };
  }

  // ----------------------------------------------------------------------------------------------- messages
  _onMessage(pre, data, binary) {
    if (!binary) { this.counters.protocolErrors++; return pre.conn.fail(CLOSE.UNSUPPORTED, 'binary messages only'); }
    let m;
    try { m = decode(data, 'client'); } catch (e) {
      if (!(e instanceof ProtocolError)) throw e;
      this.counters.protocolErrors++;
      const s = pre.session;
      if (s) return this.reject(s, REASON.MALFORMED, data[0] || 0, e.code);
      this._rejectPre(pre, REASON.MALFORMED, e.code); return this._strike(pre);
    }
    const b = pre.buckets;
    const ok = m.type === T.INPUT ? b.input.take() : m.type === T.PING ? b.ping.take() : b.control.take();
    if (!ok) { if (pre.session) return this.reject(pre.session, REASON.RATE_LIMIT, m.type); this._rejectPre(pre, REASON.RATE_LIMIT); return this._strike(pre); }

    if (pre.state === 'hello') {
      if (m.type === T.HELLO) return void this._hello(pre, m.data);
      if (m.type === T.RESUME) return void this._resume(pre, m.data);
      this._rejectPre(pre, REASON.HELLO_FIRST); return this._strike(pre);
    }
    if (pre.state !== 'ready') return;      // auth in progress: ignore
    const s = pre.session;
    try { this._dispatch(s, m); } catch (e) { this.log(`dispatch error: ${e && e.stack || e}`); this.reject(s, REASON.MALFORMED, m.type, 'server error', false); }
  }

  _checkVersion(pre, d) {
    if (d.v !== PROTOCOL_VERSION) { this._rejectPre(pre, REASON.PROTOCOL_VERSION, `server speaks ${PROTOCOL_VERSION}`); pre.conn.close(CLOSE_APP.PROTOCOL_VERSION, 'protocol version'); return false; }
    if (this.cfg.protocol.requireBuild && d.build !== this.build) { this._rejectPre(pre, REASON.BUILD_MISMATCH, `server build ${this.build}: reload the page`); pre.conn.close(CLOSE_APP.BUILD_MISMATCH, 'build mismatch'); return false; }
    return true;
  }

  async _hello(pre, d) {
    if (!this._checkVersion(pre, d)) return;
    pre.state = 'auth';
    let verdict;
    try { verdict = await this.auth({ name: d.name || '', address: pre.address, origin: pre.origin, headers: pre.headers, hello: d, loopback: isLoopback(pre.address) }); }
    catch (e) { verdict = { ok: false, reason: 'auth error' }; this.log(`auth hook threw: ${e && e.message}`); }
    if (verdict === true) verdict = { ok: true };
    if (!verdict || !verdict.ok) { this._rejectPre(pre, REASON.AUTH, (verdict && verdict.reason) || ''); pre.conn.close(CLOSE_APP.AUTH, 'auth'); return; }
    if (!pre.conn.open) return;
    const s = {
      id: sid(), token: token(), name: cleanName(verdict.name || d.name || '') || 'Player', address: pre.address,
      conn: pre.conn, pre, room: null, member: null, admin: this._isAdmin(pre, d), created: new Set(), graceTimer: null, since: Date.now(),
      world: false, outfit: null, loadout: null,
    };
    while (this.sessions.has(s.id)) s.id = sid();
    pre.session = s; pre.state = 'ready'; clearTimeout(pre.helloTimer);
    this.sessions.set(s.id, s); this.byToken.set(s.token, s);
    this._welcome(s, false);
  }

  _isAdmin(pre, d) {
    const a = this.cfg.admin;
    if (!a.enabled) return false;
    if (a.token) {
      const got = Buffer.from(String(d.admin || '')), want = Buffer.from(a.token);
      return got.length === want.length && crypto.timingSafeEqual(got, want);
    }
    return isLoopback(pre.address);
  }

  _welcome(s, resumed) {
    this.send(s, T.WELCOME, {
      session: s.id, token: s.token, protocol: PROTOCOL_VERSION, build: this.build, tickRate: this.cfg.sim.tickHz, substeps: 2,
      hashEvery: this.cfg.sim.hashEvery, viewHz: this.cfg.sim.viewHz, sim: this.simKind, server: { name: this.cfg.serverName, url: this.cfg.publicUrl || null },
      resumed, room: s.room ? s.room.id : null, seat: s.member ? s.member.seat : -1, admin: s.admin,
      limits: { maxInputFrames: LIMITS.maxInputFrames, maxFrameBytes: LIMITS.maxFrameBytes, inputLateTicks: this.cfg.sim.inputLateTicks, inputAheadTicks: this.cfg.sim.inputAheadTicks, inputEvery: this.cfg.sim.inputEvery, graceMs: this.cfg.rooms.graceMs, maxMembers: this.cfg.rooms.maxMembers },
      world: { version: 1, entered: !!s.world, legacy: this.cfg.rooms.legacy, resultsMs: this.cfg.rooms.resultsMs, matchStartMs: this.cfg.rooms.matchStartMs },
      profile: { name: s.name, outfit: s.outfit, loadout: s.loadout },
    });
    this.send(s, T.ROOM_LIST, this.roomList());
  }

  _resume(pre, d) {
    if (!this._checkVersion(pre, d)) return;
    const s = this.byToken.get(d.token);
    if (!s) { this._rejectPre(pre, REASON.RESUME_EXPIRED); pre.conn.close(CLOSE_APP.RESUME_EXPIRED, 'resume expired'); return; }
    if (s.address !== pre.address && !(isLoopback(s.address) && isLoopback(pre.address))) this.log(`resume ${s.id} from a new address`);
    if (s.conn) {   // the old connection is still open (the server had not noticed it died): this one replaces it
      const old = s.conn; s.conn = null; old.pre.session = null;
      old.close(CLOSE_APP.REPLACED, 'replaced');
      if (s.room) s.room.disconnect(s);
    }
    clearTimeout(s.graceTimer); s.graceTimer = null; s.expire = null;
    this.byToken.delete(s.token);
    s.token = token(); this.byToken.set(s.token, s);
    s.conn = pre.conn; s.pre = pre; pre.session = s; pre.state = 'ready'; clearTimeout(pre.helloTimer);
    this._welcome(s, true);
    if (s.room) s.room.resume(s);
  }

  _dropped(s, clean = false) {
    s.conn = null;
    if (clean) {
      if (s.room) s.room.leave(s, { quiet: true });
      this.sessions.delete(s.id); this.byToken.delete(s.token);
      return;
    }
    if (s.room) s.room.disconnect(s);
    const expire = () => {
      clearTimeout(s.graceTimer); s.graceTimer = null; s.expire = null;
      if (s.conn) return;
      if (s.room) s.room.leave(s, { quiet: true });
      this.sessions.delete(s.id); this.byToken.delete(s.token);
    };
    if (this.cfg.rooms.graceMs <= 0) return expire();
    s.expire = expire; s.droppedAt = Date.now();
    s.graceTimer = setTimeout(expire, this.cfg.rooms.graceMs); s.graceTimer.unref?.();
    // ghosts are bounded: one address may hold at most maxPerAddress sessions in grace (a reconnect loop must not
    // fill rooms with reserved seats); the oldest goes first
    const ghosts = [...this.sessions.values()].filter((x) => !x.conn && x.expire && x.address === s.address).sort((a, b) => a.droppedAt - b.droppedAt);
    while (ghosts.length > this.cfg.ws.maxPerAddress) ghosts.shift().expire();
  }

  _dispatch(s, m) {
    const d = m.data;
    const room = s.room, mem = s.member;
    const need = () => { if (!room || !mem) { this.reject(s, REASON.NOT_IN_ROOM, m.type); return false; } return true; };
    switch (m.type) {
      case T.PING: return s.conn.send(encodePong(m.t, room ? room.nextTick : 0));
      case T.INPUT: {
        if (!need()) return;
        const r = room.input(mem, m);
        if (r) this.reject(s, r, m.type, '', r !== REASON.TICK_WINDOW);
        return;
      }
      case T.HELLO: case T.RESUME: return this.reject(s, REASON.ALREADY, m.type);
      case T.LIST: return this.send(s, T.ROOM_LIST, this.roomList());
      case T.ROOM_CREATE: return this._create(s, d);
      case T.ROOM_JOIN: return this._join(s, d.room, { seat: d.seat === undefined ? 'none' : d.seat, light: !!d.light, mode: d.mode });
      case T.SPECTATE: {
        if (d.room !== undefined) return this._join(s, d.room, { seat: 'none', light: !!d.light, watch: true });
        if (!need()) return;
        if (room.kind === 'legacy') return this.reject(s, REASON.ALREADY, m.type, 'already in this room', false);
        const r = room.spectate(mem, d.on !== false); if (r) this.reject(s, r, m.type, '', false); return;
      }
      case T.ROOM_LEAVE: {
        if (!need()) return;
        const was = room.kind;
        room.leave(s, { quiet: s.world && was !== 'plaza' });
        if (s.world && was !== 'plaza') this._enterWorld(s);         // (leaving a room puts a world client back in a plaza)
        else if (was === 'plaza') s.world = false;                    // (leaving the plaza leaves the world)
        return;
      }
      case T.WORLD_ENTER: return this._enterWorld(s, true);
      case T.ROOM_CONFIG: case T.ROOM_SLOTS: case T.MATCH_START: case T.MATCH_END: case T.HOST_TRANSFER: {
        if (!need()) return;
        if (room.kind === 'legacy') return this.reject(s, REASON.NOT_WORLD, m.type, '', false);
        let r;
        if (m.type === T.ROOM_CONFIG) { const o = room.kind === 'plaza' ? { reason: REASON.NOT_HOST } : room.configure(mem, d); if (o) this.reject(s, o.reason, m.type, o.detail || '', false); return; }
        if (room.kind === 'plaza') r = REASON.NOT_HOST;
        else if (m.type === T.ROOM_SLOTS) r = room.setPlan(mem, d.plan);
        else if (m.type === T.MATCH_START) r = room.startMatch(mem);
        else if (m.type === T.MATCH_END) r = room.endMatch(mem);
        else r = room.transferHost(mem, d.to);
        if (r) this.reject(s, r, m.type, '', false);
        return;
      }
      case T.PROFILE_SET: return this._profile(s, d, m.type);
      case T.LOADOUT_SET: return this._loadout(s, d, m.type);
      case T.SLOT_REQUEST: { if (!need()) return; const r = room.requestSeat(mem, d.slot, d.team); if (r) this.reject(s, r, m.type, '', false); return; }
      case T.SLOT_RELEASE: { if (!need()) return; const r = room.releaseSeat(mem); if (r) this.reject(s, r, m.type, '', false); return; }
      case T.STYLE_PICK: { if (!need()) return; const r = room.stylePick(mem, d.slot, d.styleId); if (r) this.reject(s, r, m.type, '', false); return; }
      case T.VIEW_SUB: if (!need()) return; mem.views = d.on; return;
      case T.SEAT_AI: { if (!need()) return; const r = room.seatAi(mem, d.slot, d.on); if (r) this.reject(s, r, m.type, '', false); return; }
      case T.ROOM_ASSIGN: {
        if (!need()) return;
        const r = typeof room.assignSeat === 'function' && room.kind === 'world' ? room.assignSeat(mem, d.to, d.team) : REASON.NOT_WORLD;
        if (r) this.reject(s, r, m.type, '', false);
        return;
      }
      case T.CHAT: return this._chat(s, room, d.text, m.type);
      case T.ADMIN: return this._admin(s, d);
      default: return this.reject(s, REASON.MALFORMED, m.type, 'unhandled');
    }
  }

  /** Rooms people made (legacy and world): MAX_ROOMS counts these, never the plazas. */
  madeRooms() { let n = 0; for (const r of this.rooms.values()) if (r.kind !== 'plaza') n++; return n; }

  _newRoom(s, { mode, name, difficulty, isPublic = true, ai = 'fill' }) {
    if (!this.cfg.rooms.modes.includes(mode)) return [null, REASON.MALFORMED];
    if (this.madeRooms() >= this.cfg.rooms.maxRooms) return [null, REASON.SERVER_FULL];
    if (s) { for (const id of s.created) if (!this.rooms.has(id)) s.created.delete(id); if (s.created.size >= this.cfg.rooms.maxRoomsPerSession) return [null, REASON.ROOM_LIMIT]; }
    const id = 'r' + (++this.roomSeq);
    const r = new RoomHost(this, { id, name, mode, difficulty, isPublic, owner: s ? s.id : null, ai });
    this.rooms.set(id, r);
    if (s) s.created.add(id);
    this.log(`room ${id} "${r.name}" ${mode} created${s ? ` by ${s.id}` : ''} (sim: ${this.simKind})`);
    return [r, null];
  }

  _create(s, d) {
    if (d.mode === undefined) return this._createWorld(s, d);
    if (!this.cfg.rooms.legacy) return this.reject(s, REASON.NOT_WORLD, T.ROOM_CREATE, 'legacy rooms are off (LEGACY_ROOMS=0): send no mode', false);
    const [r, why] = this._newRoom(s, { mode: d.mode, name: d.name, difficulty: d.difficulty || 'normal', isPublic: d.public !== false, ai: d.ai || 'fill' });
    if (!r) return this.reject(s, why, T.ROOM_CREATE, '', false);
    if (s.room) s.room.leave(s);
    const j = r.join(s, { seat: d.seat === undefined ? 'auto' : d.seat });
    if (j) this.reject(s, j, T.ROOM_CREATE, '', false);
  }

  /** room.create without a mode: a world room in its lobby; the creator is its host (no AI anywhere). */
  _createWorld(s, d) {
    const fmt = d.format || '2v2';
    if (!this.cfg.rooms.modes.includes(fmt)) return this.reject(s, REASON.BAD_CONFIG, T.ROOM_CREATE, `format ${fmt} is off on this server`, false);
    if (this.madeRooms() >= this.cfg.rooms.maxRooms) return this.reject(s, REASON.SERVER_FULL, T.ROOM_CREATE, '', false);
    for (const id of s.created) if (!this.rooms.has(id)) s.created.delete(id);
    if (s.created.size >= this.cfg.rooms.maxRoomsPerSession) return this.reject(s, REASON.ROOM_LIMIT, T.ROOM_CREATE, '', false);
    if (d.plan !== undefined && !normPlanOk(d.plan, fmt)) return this.reject(s, REASON.BAD_PLAN, T.ROOM_CREATE, '', false);
    // restricted Styles (docs/anime/skarp.md): only a private room, only under the server's policy (the creator hosts it)
    if (d.special?.length) { const why = specialRefusal(this.cfg, { kind: 'world', isPublic: d.public !== false }, { host: true, admin: !!s.admin }); if (why) return this.reject(s, REASON.BAD_CONFIG, T.ROOM_CREATE, why, false); }
    const id = 'r' + (++this.roomSeq);
    const r = new WorldRoom(this, { id, name: d.name, kind: 'world', owner: s.id, isPublic: d.public !== false, stage: d.stage || 'court', format: fmt,
      jerseys: d.jerseys ?? true, aiReplace: d.aiReplace ?? true, midJoin: d.midJoin ?? true, loadoutPolicy: d.loadoutPolicy || 'deadBall',
      maxPlayers: d.maxPlayers ?? this.cfg.rooms.maxMembers, plan: d.plan || null, special: d.special || [] });
    this.rooms.set(id, r);
    s.created.add(id);
    s.world = true;
    this.log(`world room ${id} "${r.name}" (${r.stage}, ${fmt}) created by ${s.id}`);
    if (s.room) s.room.leave(s, { quiet: true });
    const j = r.join(s, {});
    if (j) this.reject(s, j, T.ROOM_CREATE, '', false);
  }

  /** world.enter: a plaza with room (the fullest that is not full), or a new shard. */
  _enterWorld(s, asked = false) {
    s.world = true;
    if (s.room && s.room.kind === 'plaza') { if (asked) this.reject(s, REASON.ALREADY, T.WORLD_ENTER, 'already in a plaza', false); return; }
    let best = null;
    for (const r of this.rooms.values()) {
      if (r.kind !== 'plaza' || r.state === 'closed' || r.members.size >= r.capacity()) continue;
      if (!best || r.members.size > best.members.size) best = r;
    }
    if (!best) {
      let n = 0; for (const r of this.rooms.values()) if (r.kind === 'plaza') n++;
      if (n >= this.cfg.rooms.plazaShards) { if (s.room) s.room.leave(s); return this.reject(s, REASON.SERVER_FULL, T.WORLD_ENTER, 'every plaza is full', false); }
      const id = 'p' + (++this.plazaSeq);
      best = new WorldRoom(this, { id, name: `PLAZA ${this.plazaSeq}`, kind: 'plaza', stage: 'court' });
      this.rooms.set(id, best);
      this.log(`plaza ${id} opened`);
    }
    if (s.room) s.room.leave(s, { quiet: true });
    const j = best.join(s, {});
    if (j) return this.reject(s, j, T.WORLD_ENTER, '', false);
    if (asked) this.send(s, T.ROOM_LIST, { ...this.roomList(), push: true });
  }

  /** A room closed with people in it: world clients go back to a plaza (never when the plaza itself failed). */
  roomClosed(room, sessions) {
    if (this.closing || room.kind === 'plaza') return;
    for (const s of sessions) if (s.world && s.conn && !s.room) this._enterWorld(s);
  }

  _profile(s, d, ref) {
    if (!s.pre.buckets.profile.take()) return this.reject(s, REASON.RATE_LIMIT, ref);
    let outfit = s.outfit, name = s.name;
    if (d.outfit !== undefined) { outfit = d.outfit === null ? null : cleanOutfit(d.outfit); if (d.outfit !== null && !outfit) return this.reject(s, REASON.BAD_OUTFIT, ref, '', false); }
    if (d.name !== undefined) { const n = cleanName(d.name); if (n) name = n; }
    s.outfit = outfit; s.name = name;
    if (s.room && s.room.profileChanged) s.room.profileChanged(s.member);
  }
  _loadout(s, d, ref) {
    if (!s.pre.buckets.profile.take()) return this.reject(s, REASON.RATE_LIMIT, ref);
    // (a restricted Style is not in the registry: only a room whose host enabled it takes it - WorldRoom.specialLoadout)
    const l = cleanLoadout(d, this.registry) || s.room?.specialLoadout?.(d) || null;
    if (!l) return this.reject(s, REASON.BAD_LOADOUT, ref, '', false);
    if (s.room && s.room.loadoutLocked && s.room.loadoutLocked(s.member)) return this.reject(s, REASON.LOADOUT_LOCKED, ref, 'this room changes loadouts between matches only', false);
    s.loadout = l;
    if (s.room && s.room.loadoutChanged) s.room.loadoutChanged(s.member);
  }

  /** Quick-join: a public, playing room with a free member place, preferring one with a free AI seat and the most humans. */
  _pickRoom(mode, except) {
    let best = null, bestScore = -1;
    for (const r of this.rooms.values()) {
      if (r === except || r.kind !== 'legacy' || !r.isPublic || r.state === 'closed' || r.members.size >= this.cfg.rooms.maxMembers) continue;
      if (mode && r.mode !== mode) continue;
      const sum = r.summary();
      const score = (sum.seats.vacant > 0 ? 2000 : 0) + (sum.seats.ai > 0 ? 1000 : 0) + sum.seats.human * 10 + (r.state === 'playing' ? 1 : 0);   // (a room waiting for a player first)
      if (score > bestScore) { best = r; bestScore = score; }
    }
    return best;
  }

  _join(s, roomId, { seat, light, mode, watch = false }) {
    let r;
    if (roomId === '*') {
      r = this._pickRoom(mode, null);
      if (!r) { const [nr, why] = this._newRoom(null, { mode: mode || this.cfg.rooms.defaultMode, difficulty: 'normal' }); if (!nr) return this.reject(s, why, T.ROOM_JOIN, '', false); r = nr; }
      if (seat === 'none' && !light) seat = 'auto';
    } else {
      r = this.rooms.get(roomId);
      if (!r || r.state === 'closed' || (r.kind === 'plaza' && s.room !== r)) return this.reject(s, REASON.NO_SUCH_ROOM, T.ROOM_JOIN, '', false);
    }
    if (s.room === r) return r.kind === 'legacy' ? this.reject(s, REASON.ALREADY, T.ROOM_JOIN, '', false) : r.rejoin(s.member);
    if (r.kind === 'world') {
      // (a world room: its own capacity (maxPlayers); private ones are joined by id only - they are not listed)
      if (r.members.size >= r.capacity()) { this.reject(s, REASON.ROOM_FULL, T.ROOM_JOIN, '', false); return this.send(s, T.ROOM_LIST, this.roomList()); }
      if (s.room) s.room.leave(s, { quiet: true });
      s.world = true;
      const why = r.join(s, { watch, light });
      if (why) { this.reject(s, why, T.ROOM_JOIN, '', false); if (!s.room) this._enterWorld(s); }
      return;
    }
    if (r.members.size >= this.cfg.rooms.maxMembers) {
      if (this.cfg.rooms.overflow !== 'redirect') { this.reject(s, REASON.ROOM_FULL, T.ROOM_JOIN, '', false); return this.send(s, T.ROOM_LIST, this.roomList()); }
      const alt = this._pickRoom(r.mode, r) || this._newRoom(null, { mode: r.mode, difficulty: 'normal' })[0];
      if (!alt) return this.reject(s, REASON.SERVER_FULL, T.ROOM_JOIN, '', false);
      this.reject(s, REASON.ROOM_FULL, T.ROOM_JOIN, `redirected to ${alt.id}`, false);
      r = alt;
    }
    if (s.room) s.room.leave(s);
    const why = r.join(s, { seat, light });
    if (why) this.reject(s, why, T.ROOM_JOIN, '', false);
  }

  // -------------------------------------------------------------------------------------------------- admin
  /** A chat line (the user's request 2026-12-07): control characters out, spaces folded, at most 3 lines in 4 s and
   *  one every 0.5 s per session; relayed to everybody in the sender's room or plaza (the sender included). */
  _chat(s, room, text, type) {
    if (!room) return this.reject(s, REASON.NOT_IN_ROOM, type);
    const clean = String(text || '').replace(/[\u0000-\u001f\u007f-\u009f\u200b-\u200f\u2028-\u202e\u2060-\u206f\ufeff]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, LIMITS.maxChat);
    if (!clean) return;
    const now = Date.now(), c = s.chat || (s.chat = []);
    while (c.length && now - c[0] > 4000) c.shift();
    if (c.length >= 3 || (c.length && now - c[c.length - 1] < 500)) return this.reject(s, REASON.RATE_LIMIT, type, 'chat', false);
    c.push(now);
    room.broadcast(T.CHAT_LINE, { room: room.id, from: s.id, name: s.name || 'player', text: clean, t: now });
  }

  _admin(s, d) {
    if (!this.cfg.admin.enabled) return this.reject(s, REASON.ADMIN_DISABLED, T.ADMIN);
    if (!s.admin) return this.reject(s, REASON.NOT_ADMIN, T.ADMIN);
    const reply = (ok, data) => this.send(s, T.ADMIN_REPLY, { op: d.op, ok, data });
    const room = d.room ? this.rooms.get(d.room) : null;
    if (d.room && !room) return reply(false, { reason: REASON.NO_SUCH_ROOM });
    switch (d.op) {
      case 'stats': return reply(true, this.stats());
      case 'sessions': return reply(true, [...this.sessions.values()].map((x) => ({ id: x.id, name: x.name, address: x.address, connected: !!x.conn, room: x.room ? x.room.id : null, seat: x.member ? x.member.seat : -1, admin: x.admin, strikes: +(x.pre ? x.pre.strikes : 0).toFixed(2) })));
      case 'newGame': if (!room) return reply(false, { reason: 'room?' }); if (room.kind !== 'legacy') return reply(false, { reason: 'a world room changes games through its phases' }); room.newGame(d.seed); return reply(true, {});
      case 'seat': {
        if (!room || d.slot === undefined || !d.controller) return reply(false, { reason: 'room, slot, controller' });
        if (room.seatOwner[d.slot]) return reply(false, { reason: REASON.SEAT_TAKEN });
        if (d.controller === 'human') return reply(false, { reason: 'humans take seats themselves' });
        room.control(d.slot, d.controller); return reply(true, {});
      }
      case 'kick': case 'drop': {
        const t = this.sessions.get(d.session);
        if (!t || !t.conn) return reply(false, { reason: 'no such connected session' });
        if (d.op === 'kick') { this.reject(t, 'kicked', 0, '', false); t.conn.close(CLOSE_APP.KICKED, 'kicked'); } else t.conn.terminate();
        return reply(true, {});
      }
      case 'closeRoom': if (!room) return reply(false, { reason: 'room?' }); room.close(REASON.ROOM_CLOSED); return reply(true, {});
      case 'flood': {
        // dev/test only: queue this many bytes to the caller, to prove a reader that stalls is cut off
        const pad = 'x'.repeat(30000);
        for (let sent = 0; sent < (d.bytes || 0) && s.conn && s.conn.open; sent += 30000) this.send(s, T.ADMIN_REPLY, { op: 'flood', ok: true, data: pad });
        return;
      }
      default: return reply(false, { reason: 'op?' });
    }
  }

  stats() {
    const mem = typeof process.memoryUsage === 'function' ? process.memoryUsage() : {};
    return {
      uptimeS: Math.round((Date.now() - this.since) / 1000), conns: this.conns.size, sessions: this.sessions.size, build: this.build, sim: this.simKind,
      memory: { rss: mem.rss, heapUsed: mem.heapUsed, external: mem.external, arrayBuffers: mem.arrayBuffers },
      counters: this.counters,
      rooms: [...this.rooms.values()].map((r) => ({ ...r.summary(), threadId: r.threadId, logFrames: r.log.length, logBytes: r.logBytes, games: r.games,
        worker: r.stats ? { tickMs: r.stats.tickMs, gapMs: r.stats.gapMs, counters: r.stats.counters, heapUsed: r.stats.heapUsed, tick: r.stats.tick } : null })),
    };
  }

  async close() {
    this.closing = true;
    clearInterval(this.timer); clearInterval(this.listTimer);
    for (const r of [...this.rooms.values()]) r.close(REASON.ROOM_CLOSED);
    for (const c of this.conns) c.close(CLOSE.GOING_AWAY, 'server shutting down');
    await new Promise((ok) => setTimeout(ok, 50));
    for (const c of this.conns) c.terminate();
  }
}

const normPlanOk = (plan, format) => !!normPlan(plan, format);
