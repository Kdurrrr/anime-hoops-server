// A small RFC 6455 WebSocket implementation (no dependency), used by the game server (role 'server') and by the
// test client (role 'client'). Handshake helpers, an incremental frame parser with every check the RFC makes a
// MUST (masking direction, reserved bits, opcodes, control-frame size and FIN, fragmentation order, UTF-8 of text
// and close reasons, close codes), a maximum message size enforced BEFORE buffering, ping/pong, the close
// handshake, and backpressure: a peer that does not read is cut off once our send buffer passes maxBuffered.
// No extensions (permessage-deflate is not negotiated), no subprotocols.

import crypto from 'node:crypto';
import { EventEmitter } from 'node:events';

const GUID = '258EAFA5-E914-47DA-95CA-C5AB0DC85B11';
export const OP = { CONT: 0, TEXT: 1, BINARY: 2, CLOSE: 8, PING: 9, PONG: 10 };
export const CLOSE = { NORMAL: 1000, GOING_AWAY: 1001, PROTOCOL: 1002, UNSUPPORTED: 1003, NO_STATUS: 1005, ABNORMAL: 1006, INVALID_DATA: 1007, POLICY: 1008, TOO_BIG: 1009, INTERNAL: 1011 };
const utf8 = new TextDecoder('utf-8', { fatal: true });

export const acceptKey = (key) => crypto.createHash('sha1').update(key + GUID).digest('base64');

function validCloseCode(c) {
  // RFC 6455 7.4 + the IANA registry: 1004-1006 and 1015 must never appear on the wire
  return (c >= 1000 && c <= 1003) || (c >= 1007 && c <= 1014) || (c >= 3000 && c <= 4999);
}

/** Checks an HTTP upgrade request. -> { ok: true, key } | { ok: false, status, reason, headers? } */
export function checkUpgrade(req) {
  const h = req.headers;
  if (req.method !== 'GET') return { ok: false, status: 405, reason: 'method' };
  const [maj, min] = String(req.httpVersion || '0.0').split('.').map(Number);
  if (!(maj > 1 || (maj === 1 && min >= 1))) return { ok: false, status: 400, reason: 'http-version' };
  if (String(h.upgrade || '').toLowerCase() !== 'websocket') return { ok: false, status: 400, reason: 'upgrade' };
  if (!String(h.connection || '').toLowerCase().split(',').map((s) => s.trim()).includes('upgrade')) return { ok: false, status: 400, reason: 'connection' };
  if (String(h['sec-websocket-version'] || '') !== '13') return { ok: false, status: 426, reason: 'version', headers: { 'Sec-WebSocket-Version': '13' } };
  const key = String(h['sec-websocket-key'] || '');
  if (!/^[A-Za-z0-9+/]{22}==$/.test(key) || Buffer.from(key, 'base64').length !== 16) return { ok: false, status: 400, reason: 'key' };
  return { ok: true, key };
}

const STATUS_TEXT = { 400: 'Bad Request', 403: 'Forbidden', 404: 'Not Found', 405: 'Method Not Allowed', 426: 'Upgrade Required', 429: 'Too Many Requests', 503: 'Service Unavailable' };
/** Answers a refused upgrade with a plain HTTP response and closes the socket. */
export function rejectUpgrade(socket, status, reason = '', headers = {}) {
  if (socket.destroyed) return;
  const body = reason ? `${reason}\n` : '';
  let head = `HTTP/1.1 ${status} ${STATUS_TEXT[status] || 'Error'}\r\nConnection: close\r\nContent-Type: text/plain\r\nContent-Length: ${Buffer.byteLength(body)}\r\n`;
  for (const [k, v] of Object.entries(headers)) head += `${k}: ${v}\r\n`;
  try { socket.end(head + '\r\n' + body); } catch { socket.destroy(); }
  setTimeout(() => socket.destroy(), 1000).unref();
}

/** Completes a checked upgrade: writes the 101 and returns the connection. */
export function completeUpgrade(socket, head, key, opts) {
  socket.write(`HTTP/1.1 101 Switching Protocols\r\nUpgrade: websocket\r\nConnection: Upgrade\r\nSec-WebSocket-Accept: ${acceptKey(key)}\r\n\r\n`);
  const conn = new WsConn(socket, { ...opts, role: 'server' });
  if (head && head.length) conn._onData(head);
  return conn;
}

/** Builds one complete frame. Server frames are unmasked; client frames are masked with a random key. */
export function encodeFrame(payload, { opcode = OP.BINARY, fin = true, mask = false, rsv = 0, maskKey = null } = {}) {
  const data = payload ? Buffer.from(payload.buffer ? payload.buffer : payload, payload.byteOffset || 0, payload.byteLength ?? payload.length) : Buffer.alloc(0);
  const len = data.length;
  const ext = len < 126 ? 0 : len < 65536 ? 2 : 8;
  const out = Buffer.allocUnsafe(2 + ext + (mask ? 4 : 0) + len);
  out[0] = (fin ? 0x80 : 0) | ((rsv & 7) << 4) | (opcode & 0x0f);
  out[1] = (mask ? 0x80 : 0) | (ext === 0 ? len : ext === 2 ? 126 : 127);
  let p = 2;
  if (ext === 2) { out.writeUInt16BE(len, p); p += 2; } else if (ext === 8) { out.writeUInt32BE(Math.floor(len / 2 ** 32), p); out.writeUInt32BE(len >>> 0, p + 4); p += 8; }
  if (mask) {
    const k = maskKey || crypto.randomBytes(4); k.copy ? k.copy(out, p) : out.set(k, p); p += 4;
    for (let i = 0; i < len; i++) out[p + i] = data[i] ^ out[p - 4 + (i & 3)];
  } else data.copy(out, p);
  return out;
}

export class WsConn extends EventEmitter {
  /**
   * opts: role 'server' | 'client', maxPayload (bytes per message), maxBuffered (send buffer limit, bytes),
   * maxControlFramesPerSec, autoPong (default true)
   */
  constructor(socket, opts = {}) {
    super();
    this.socket = socket;
    this.role = opts.role || 'server';
    this.maxPayload = opts.maxPayload || 65536;
    this.maxBuffered = opts.maxBuffered || 1024 * 1024;
    this.maxControl = opts.maxControlFramesPerSec || 50;
    this.autoPong = opts.autoPong !== false;
    this.buf = null;            // unparsed bytes
    this.frag = null;           // { op, parts, size } while a fragmented message is open
    this.closeSent = false; this.closeReceived = false; this.closed = false;
    this.closeCode = CLOSE.ABNORMAL; this.closeReason = '';
    this.lastSeen = Date.now();
    this.bytesIn = 0; this.bytesOut = 0;
    this._ctl = { t: 0, n: 0 };
    socket.on('data', (d) => this._onData(d));
    socket.on('drain', () => this.emit('drain'));
    socket.on('error', () => {});
    socket.on('close', () => this._finish());
    socket.on('end', () => { if (!this.closeReceived) { this.closeCode = CLOSE.ABNORMAL; } try { socket.end(); } catch {} });
  }

  get buffered() { return this.socket.writableLength; }
  get open() { return !this.closed && !this.closeSent && !this.socket.destroyed; }

  _finish() {
    if (this.closed) return;
    this.closed = true;
    clearTimeout(this._closeTimer);
    this.emit('close', this.closeCode, this.closeReason);
  }

  /** Protocol failure: send a close with this code (best effort) and drop the connection. */
  fail(code, reason = '') {
    if (this.closed) return;
    this.emit('protocolError', code, reason);
    this.closeCode = code; this.closeReason = reason;
    if (!this.closeSent) { this.closeSent = true; this._write(encodeFrame(closePayload(code, reason), { opcode: OP.CLOSE, mask: this.role === 'client' })); }
    this.buf = null;
    try { this.socket.end(); } catch {}
    this._closeTimer = setTimeout(() => this.socket.destroy(), 500); this._closeTimer.unref?.();
  }

  /** Drops the TCP connection without a close handshake. */
  terminate() { this.socket.destroy(); }

  _onData(d) {
    if (this.closed) return;
    this.lastSeen = Date.now();
    this.bytesIn += d.length;
    if (this.closeReceived) return;      // nothing is valid after a close frame
    this.buf = this.buf && this.buf.length ? Buffer.concat([this.buf, d]) : d;
    try { this._parse(); } catch (e) { this.fail(CLOSE.INTERNAL, 'parser'); this.emit('error', e); }
  }

  _parse() {
    while (this.buf && this.buf.length >= 2 && !this.closed) {
      const b = this.buf, b0 = b[0], b1 = b[1];
      const fin = (b0 & 0x80) !== 0, rsv = b0 & 0x70, op = b0 & 0x0f, masked = (b1 & 0x80) !== 0;
      let len = b1 & 0x7f, p = 2;
      if (rsv) return this.fail(CLOSE.PROTOCOL, 'reserved bits');
      if (![0, 1, 2, 8, 9, 10].includes(op)) return this.fail(CLOSE.PROTOCOL, 'opcode');
      if (masked !== (this.role === 'server')) return this.fail(CLOSE.PROTOCOL, masked ? 'masked server frame' : 'unmasked client frame');
      const control = op >= 8;
      if (control && (!fin || len > 125)) return this.fail(CLOSE.PROTOCOL, 'control frame');
      if (len === 126) { if (b.length < 4) return; len = b.readUInt16BE(2); p = 4; }
      else if (len === 127) {
        if (b.length < 10) return;
        const hi = b.readUInt32BE(2), lo = b.readUInt32BE(6);
        if (hi & 0x80000000) return this.fail(CLOSE.PROTOCOL, 'length');
        if (hi > 0) return this.fail(CLOSE.TOO_BIG, 'message too big');
        len = lo; p = 10;
      }
      if (!control) {
        if (op === OP.CONT && !this.frag) return this.fail(CLOSE.PROTOCOL, 'continuation without start');
        if (op !== OP.CONT && this.frag) return this.fail(CLOSE.PROTOCOL, 'new message inside a fragmented one');
        const total = (this.frag ? this.frag.size : 0) + len;
        if (total > this.maxPayload) return this.fail(CLOSE.TOO_BIG, 'message too big');
      }
      const need = p + (masked ? 4 : 0) + len;
      if (b.length < need) return;   // wait for the rest (bounded: len <= maxPayload was checked)
      let payload;
      if (masked) {
        const k0 = b[p], k1 = b[p + 1], k2 = b[p + 2], k3 = b[p + 3]; p += 4;
        payload = Buffer.allocUnsafe(len);
        for (let i = 0; i < len; i++) { const k = (i & 3) === 0 ? k0 : (i & 3) === 1 ? k1 : (i & 3) === 2 ? k2 : k3; payload[i] = b[p + i] ^ k; }
      } else payload = Buffer.from(b.subarray(p, p + len));
      this.buf = b.length > need ? b.subarray(need) : null;
      if (control) { this._control(op, payload); continue; }
      if (op !== OP.CONT) this.frag = { op, parts: [payload], size: len };
      else { this.frag.parts.push(payload); this.frag.size += len; }
      if (fin) {
        const { op: mop, parts } = this.frag; this.frag = null;
        const data = parts.length === 1 ? parts[0] : Buffer.concat(parts);
        if (mop === OP.TEXT) {
          let text; try { text = utf8.decode(data); } catch { return this.fail(CLOSE.INVALID_DATA, 'bad utf-8'); }
          this.emit('message', data, false, text);
        } else this.emit('message', data, true);
      }
    }
  }

  _control(op, payload) {
    const now = Date.now();
    if (now - this._ctl.t > 1000) { this._ctl.t = now; this._ctl.n = 0; }
    if (++this._ctl.n > this.maxControl) return this.fail(CLOSE.POLICY, 'control flood');
    if (op === OP.PING) { if (this.autoPong) this._send(payload, OP.PONG); this.emit('ping', payload); return; }
    if (op === OP.PONG) { this.emit('pong', payload); return; }
    // CLOSE
    this.closeReceived = true;
    let code = CLOSE.NO_STATUS, reason = '';
    if (payload.length === 1) return this.fail(CLOSE.PROTOCOL, 'close payload');
    if (payload.length >= 2) {
      code = payload.readUInt16BE(0);
      if (!validCloseCode(code)) return this.fail(CLOSE.PROTOCOL, 'close code');
      try { reason = utf8.decode(payload.subarray(2)); } catch { return this.fail(CLOSE.INVALID_DATA, 'close reason'); }
    }
    this.closeCode = code; this.closeReason = reason;
    if (!this.closeSent) { this.closeSent = true; this._write(encodeFrame(code === CLOSE.NO_STATUS ? Buffer.alloc(0) : closePayload(code, ''), { opcode: OP.CLOSE, mask: this.role === 'client' })); }
    // the server closes the TCP connection first (RFC 6455 7.1.1); a client waits for it, briefly
    if (this.role === 'server') { try { this.socket.end(); } catch {} }
    this._closeTimer = setTimeout(() => this.socket.destroy(), this.role === 'server' ? 1000 : 2000); this._closeTimer.unref?.();
  }

  _write(buf) {
    if (this.socket.destroyed || !this.socket.writable) return false;
    this.bytesOut += buf.length;
    this.socket.write(buf);
    if (this.socket.writableLength > this.maxBuffered) {
      // a peer that does not read: memory must not grow without bound. Cut it off (a close frame could not get out).
      this.closeCode = CLOSE.POLICY; this.closeReason = 'slow consumer';
      this.emit('slow', this.socket.writableLength);
      this.socket.destroy();
      return false;
    }
    return true;
  }
  _send(payload, opcode) { return this._write(encodeFrame(payload, { opcode, mask: this.role === 'client' })); }

  /** Sends one binary (default) or text message. */
  send(data, binary = true) { if (!this.open) return false; return this._send(typeof data === 'string' ? Buffer.from(data) : data, binary ? OP.BINARY : OP.TEXT); }
  /** Sends a frame built once by encodeFrame (server broadcast: the same bytes go to every client). */
  sendFrame(frame) { if (!this.open) return false; return this._write(frame); }
  /** Writes raw bytes (tests craft malformed frames with this). */
  sendRaw(bytes) { if (this.socket.destroyed) return false; this.bytesOut += bytes.length; this.socket.write(bytes); return true; }
  ping(payload = Buffer.alloc(0)) { if (this.open) this._send(payload, OP.PING); }

  /** Starts the close handshake. */
  close(code = CLOSE.NORMAL, reason = '') {
    if (this.closed || this.closeSent) return;
    this.closeSent = true; this.closeCode = code; this.closeReason = reason;
    this._write(encodeFrame(closePayload(code, reason), { opcode: OP.CLOSE, mask: this.role === 'client' }));
    if (this.role === 'server' && this.closeReceived) { try { this.socket.end(); } catch {} }
    this._closeTimer = setTimeout(() => this.socket.destroy(), 2000); this._closeTimer.unref?.();
  }
}

function closePayload(code, reason) {
  const r = Buffer.from(String(reason || '').slice(0, 100));
  const out = Buffer.allocUnsafe(2 + r.length); out.writeUInt16BE(code, 0); r.copy(out, 2); return out;
}
