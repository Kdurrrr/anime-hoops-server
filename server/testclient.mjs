// A minimal Node WebSocket client of our own (RFC 6455 client role over node:net), for tools/mp-server-test.mjs and
// for anyone poking the server from a script. It speaks the protocol of src/anime/net/protocol.js, can craft
// malformed frames on purpose, and has fault knobs for outbound input (delay, jitter, reorder, drop) to see what
// latency does to the server (it must never break hash agreement: only inputs arrive late).
//
//   const c = await TestClient.open('ws://127.0.0.1:5173/ws');
//   await c.hello({ build });  await c.json(T.ROOM_JOIN, { room: '*' });  const js = await c.next('joinState');

import net from 'node:net';
import crypto from 'node:crypto';
import { WsConn, encodeFrame, OP, acceptKey } from './ws.mjs';
import * as P from '../src/anime/net/protocol.js';

const { T } = P;
const STREAM_KINDS = new Set(['tick', 'hash', 'joinChunk', 'viewSnap', 'inputAck', 'pong']);

/** Opens a TCP connection and performs the client handshake. -> { status, conn?, socket, body } */
export function handshake(url, { origin, version = '13', key, headers = {}, autoPong = true, timeoutMs = 4000, path: pathOverride } = {}) {
  const u = new URL(url);
  const k = key || crypto.randomBytes(16).toString('base64');
  return new Promise((resolve, reject) => {
    const socket = net.connect({ host: u.hostname.replace(/^\[|\]$/g, ''), port: Number(u.port) });
    socket.setNoDelay(true);
    let buf = Buffer.alloc(0), done = false;
    const timer = setTimeout(() => { if (!done) { done = true; socket.destroy(); reject(new Error('handshake timeout')); } }, timeoutMs);
    socket.on('error', (e) => { if (!done) { done = true; clearTimeout(timer); reject(e); } });
    socket.on('connect', () => {
      let req = `GET ${pathOverride || u.pathname + u.search} HTTP/1.1\r\nHost: ${u.host}\r\nUpgrade: websocket\r\nConnection: Upgrade\r\nSec-WebSocket-Key: ${k}\r\nSec-WebSocket-Version: ${version}\r\n`;
      if (origin) req += `Origin: ${origin}\r\n`;
      for (const [hk, hv] of Object.entries(headers)) req += `${hk}: ${hv}\r\n`;
      socket.write(req + '\r\n');
    });
    const onData = (d) => {
      buf = Buffer.concat([buf, d]);
      const end = buf.indexOf('\r\n\r\n');
      if (end < 0) return;
      const head = buf.subarray(0, end).toString();
      const rest = buf.subarray(end + 4);
      const status = Number(head.split(' ')[1]);
      socket.off('data', onData);
      clearTimeout(timer); done = true;
      if (status !== 101) {
        let body = rest.toString();
        socket.on('data', (x) => { body += x.toString(); });
        socket.on('close', () => resolve({ status, body, head }));
        return;
      }
      const accept = /sec-websocket-accept:\s*(\S+)/i.exec(head);
      if (!accept || accept[1] !== acceptKey(k)) { socket.destroy(); return reject(new Error('bad Sec-WebSocket-Accept')); }
      const conn = new WsConn(socket, { role: 'client', maxPayload: 16 * 1024 * 1024, maxBuffered: 64 * 1024 * 1024, autoPong, maxControlFramesPerSec: 1e9 });
      if (rest.length) conn._onData(rest);
      resolve({ status, conn, socket, head });
    };
    socket.on('data', onData);
  });
}

function mulberry(seed) { let s = seed >>> 0; return () => { s = (s + 0x6d2b79f5) >>> 0; let t = Math.imul(s ^ (s >>> 15), s | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

export class TestClient {
  static async open(url, opts = {}) {
    const h = await handshake(url, opts);
    if (h.status !== 101) { const e = new Error(`handshake refused: ${h.status} ${h.body.trim()}`); e.status = h.status; throw e; }
    return new TestClient(h.conn, opts);
  }

  constructor(conn, opts = {}) {
    this.conn = conn;
    this.name = opts.name || '';
    this.queue = [];
    this.waiters = [];
    this.protoErrors = 0;
    this.counts = {};
    this.handlers = {};
    this.faults = { delayMs: 0, jitterMs: 0, dropRate: 0, reorderRate: 0, ...(opts.faults || {}) };
    this.rand = mulberry(opts.seed || 12345);
    this.held = null;          // a held-back input (reorder)
    this.sentInputs = 0; this.droppedInputs = 0;
    this.closeInfo = null;
    this.closed = new Promise((ok) => conn.on('close', (code, reason) => { this.closeInfo = { code, reason }; ok(this.closeInfo); for (const w of this.waiters.splice(0)) w.fail(new Error(`closed ${code} ${reason}`)); }));
    conn.on('message', (data, binary) => this._onMessage(data, binary));
    this.replica = null;
  }

  get bytesIn() { return this.conn.bytesIn; }
  get bytesOut() { return this.conn.bytesOut; }

  _onMessage(data, binary) {
    if (!binary) { this.protoErrors++; return; }
    let m;
    try { m = P.decode(data, 'server'); } catch (e) { this.protoErrors++; this.lastProtoError = String(e && e.message || e); if (!(e instanceof P.ProtocolError)) throw e; return; }
    this.counts[m.kind] = (this.counts[m.kind] || 0) + 1;
    if (m.kind === 'welcome') { this.session = m.data.session; this.token = m.data.token; }
    if (m.kind === 'roomState') { this.room = m.data.room; this.seat = m.data.seat; }
    if (m.kind === 'roomInfo') this.info = m.data;
    if (this.replica) this.replica.onMessage(m);
    const h = this.handlers[m.kind];
    if (h) h(m);
    if (STREAM_KINDS.has(m.kind) && !this.keepStream) return;
    for (let i = 0; i < this.waiters.length; i++) { const w = this.waiters[i]; if (w.pred(m)) { this.waiters.splice(i, 1); clearTimeout(w.timer); w.ok(m); return; } }
    this.queue.push(m);
    if (this.queue.length > 2000) this.queue.splice(0, 1000);
  }

  /** Waits for the next message matching kind (string) or a predicate; consumes it. */
  next(kindOrPred, timeoutMs = 4000) {
    const pred = typeof kindOrPred === 'function' ? kindOrPred : (m) => m.kind === kindOrPred;
    const i = this.queue.findIndex(pred);
    if (i >= 0) return Promise.resolve(this.queue.splice(i, 1)[0]);
    if (this.closeInfo) return Promise.reject(new Error(`closed ${this.closeInfo.code}`));
    return new Promise((ok, fail) => {
      const w = { pred, ok, fail, timer: setTimeout(() => { this.waiters.splice(this.waiters.indexOf(w), 1); fail(new Error(`timeout waiting for ${typeof kindOrPred === 'string' ? kindOrPred : 'message'}`)); }, timeoutMs) };
      this.waiters.push(w);
    });
  }
  /** Like next() but resolves null on timeout. */
  async maybe(kindOrPred, timeoutMs = 500) { try { return await this.next(kindOrPred, timeoutMs); } catch { return null; } }
  drain() { this.queue.length = 0; }

  send(bytes) {
    if (bytes[0] === T.INPUT && (this.faults.dropRate || this.faults.delayMs || this.faults.jitterMs || this.faults.reorderRate)) return this._faulty(bytes);
    if (bytes[0] === T.INPUT) this.sentInputs++;
    return this.conn.send(bytes);
  }
  _faulty(bytes) {
    const f = this.faults;
    if (this.rand() < f.dropRate) { this.droppedInputs++; return true; }
    const go = (b) => { const d = f.delayMs + this.rand() * f.jitterMs; this.sentInputs++; if (d <= 0) this.conn.send(b); else setTimeout(() => this.conn.send(b), d); };
    if (this.held) { const h = this.held; this.held = null; go(bytes); go(h); return true; }
    if (this.rand() < f.reorderRate) { this.held = bytes; return true; }
    go(bytes); return true;
  }
  json(type, obj) { return this.send(P.encodeJson(type, obj)); }
  async hello({ build, v = P.PROTOCOL_VERSION, name = this.name || 'tester', admin } = {}) {
    const o = { v, build, name }; if (admin !== undefined) o.admin = admin;
    this.json(T.HELLO, o);
    return this.next((m) => m.kind === 'welcome' || m.kind === 'reject');
  }
  sendFrame(payload, opts) { return this.conn.sendRaw(encodeFrame(payload, { mask: true, ...opts })); }
  close(code = 1000, reason = '') { this.conn.close(code, reason); return this.closed; }
  kill() { this.conn.terminate(); return this.closed; }

  /**
   * Keeps a replica of the room: built from joinState.config with createRoom(authority false), fed every join
   * chunk and live tick in order; each hash message is checked against replica.hash().
   */
  attachReplica(createRoom, { digests = true } = {}) {
    const r = {
      room: null, nextTick: -1, applied: 0, hashOk: 0, hashBad: 0, gaps: 0, restarts: 0, joinStates: 0, firstLive: -1,
      digest: digests ? new Map() : null, frames: digests ? new Map() : null, keepFrames: false, error: null,
      onFrame: null,
      apply: (tick, payload) => {
        if (!r.room || r.error) return;
        if (tick !== r.nextTick) { r.gaps++; r.error = `tick ${tick} but expected ${r.nextTick}`; return; }
        const kept = r.keepFrames ? Uint8Array.prototype.slice.call(payload) : null;     // (a copy: payload may be a Buffer view)
        try { r.room.apply(payload); } catch (e) { r.error = String(e.message || e); return; }
        r.nextTick++; r.applied++;
        if (r.digest) r.digest.set(tick, P.fnv1a(payload));
        if (kept) r.frames.set(tick, kept);
        if (r.onFrame) r.onFrame(tick, payload);
      },
      onMessage: (m) => {
        if (m.kind === 'joinState') {
          r.joinStates++; if (r.room) { r.restarts++; r.room.dispose(); }
          const c = m.data.config;
          r.nextTick = m.data.startTick; r.nowTick = m.data.nowTick; r.joinedAt = Date.now(); r.liveAt = 0; r.error = null;
          try { r.room = createRoom({ ...c, authority: false }); }     // (the whole segment config: a world segment has stage, seats, rules)
          catch (e) { r.room = null; r.error = `createRoom: ${e && e.stack || e}`; }
        } else if (m.kind === 'joinChunk') { m.frames.forEach((f, i) => r.apply(m.firstTick + i, f)); }
        else if (m.kind === 'tick') { if (r.firstLive < 0) r.firstLive = m.tick; r.apply(m.tick, m.payload); }
        else if (m.kind === 'hash') {
          if (!r.room || r.nextTick !== m.tick + 1) return;
          if ((r.room.hash() >>> 0) === m.hash) { r.hashOk++; if (!r.liveAt) r.liveAt = Date.now(); } else { r.hashBad++; r.error ||= `hash mismatch at tick ${m.tick}`; }
        }
      },
    };
    this.replica = r;
    return r;
  }

  /** Sends one input frame per live tick for `slot`, stamped `lead` ticks ahead, with `redundant` older copies. */
  startInput(slot, { lead = 2, redundant = 3, frame } = {}) {
    let seq = 0; const hist = [];
    const make = frame || ((t) => Uint8Array.of([0, 1, 2, 4, 8, 9, 12, 16 | 8][(t >> 5) & 7], (t % 47 === 0 ? 1 : 0) | (t % 113 === 0 ? 2 : 0)));
    this.inputSlot = slot;
    this.handlers.tick = (m) => {
      if (this.inputSlot === null) return;
      const t = m.tick + lead;
      hist.push(make(t)); if (hist.length > redundant + 1) hist.shift();
      this.send(P.encodeInput({ slot: this.inputSlot, seq: seq++, tick: t, frames: hist.slice() }));
    };
    return () => { this.inputSlot = null; };
  }
}

export const wsUrl = (port, host = '127.0.0.1', path = '/ws') => `ws://${host.includes(':') ? `[${host}]` : host}:${port}${path}`;
export { OP };
