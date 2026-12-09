// The transports of a nearby game: what the unchanged net client (net/client.js) sees as its WebSocket, and what the
// nearby host (p2p/host.js) sees as a connection. Two kinds:
//   pipe()                    both ends in this page (the host's own client <-> the host): an in-memory pair, every
//                             message copied and delivered on a later microtask, in order, as a socket would
//   channelSocket(dc)         the guest's client over a WebRTC data channel (reliable, ordered)
//   channelConn(dc)           the host's end of the same channel
//
// The client's side has the WebSocket shape client.js uses: readyState, binaryType, onopen / onmessage({ data }) /
// onclose({ code, reason }) / onerror, send(bytes), close(code, reason). The host's side: send(bytes), close(code,
// reason), onMessage(fn), onClose(fn), open. Messages are whole: one send = one message, exactly as one WebSocket frame.

const CONNECTING = 0, OPEN = 1, CLOSING = 2, CLOSED = 3;
const copy = (b) => { const u = b instanceof Uint8Array ? b : ArrayBuffer.isView(b) ? new Uint8Array(b.buffer, b.byteOffset, b.byteLength) : new Uint8Array(b); return u.slice().buffer; };

/** A connection the host keeps (one per client). */
function hostEnd() {
  const h = { msg: null, close: null };
  return {
    open: true,
    onMessage(fn) { h.msg = fn; }, onClose(fn) { h.close = fn; },
    _msg(bytes) { if (this.open && h.msg) h.msg(bytes); },
    _closed(code, reason) { if (!this.open) return; this.open = false; if (h.close) h.close(code, reason); },
  };
}

/** Both ends in this page -> { socket (the client's WebSocket), conn (the host's) } */
export function pipe() {
  const conn = hostEnd();
  const later = (f) => queueMicrotask(f);
  const socket = {
    readyState: CONNECTING, binaryType: 'arraybuffer', onopen: null, onmessage: null, onclose: null, onerror: null,
    send(bytes) { if (socket.readyState !== OPEN) return; const b = copy(bytes); later(() => conn._msg(new Uint8Array(b))); },
    close(code = 1000, reason = '') { if (socket.readyState >= CLOSING) return; socket.readyState = CLOSED; later(() => conn._closed(code, reason)); later(() => socket.onclose?.({ code, reason })); },
  };
  conn.send = (bytes) => { if (!conn.open || socket.readyState !== OPEN) return false; const b = copy(bytes); later(() => { if (socket.readyState === OPEN) socket.onmessage?.({ data: b }); }); return true; };
  conn.close = (code = 1000, reason = '') => { if (!conn.open) return; conn.open = false; later(() => { if (socket.readyState === CLOSED) return; socket.readyState = CLOSED; socket.onclose?.({ code, reason }); }); };
  later(() => { if (socket.readyState === CONNECTING) { socket.readyState = OPEN; socket.onopen?.({}); } });
  return { socket, conn };
}

/** The guest's client over an RTCDataChannel (open or opening). */
export function channelSocket(dc) {
  dc.binaryType = 'arraybuffer';
  const s = {
    readyState: dc.readyState === 'open' ? OPEN : CONNECTING, binaryType: 'arraybuffer', onopen: null, onmessage: null, onclose: null, onerror: null,
    send(bytes) { if (s.readyState !== OPEN) return; try { dc.send(bytes); } catch { /* (closing: the close follows) */ } },
    close(code = 1000, reason = '') { if (s.readyState >= CLOSING) return; s.readyState = CLOSING; try { dc.close(); } catch { /* (gone) */ } finish(code, reason); },
  };
  let done = false;
  const finish = (code, reason) => { if (done) return; done = true; s.readyState = CLOSED; queueMicrotask(() => s.onclose?.({ code, reason })); };
  // (the client sets onopen after it has the object: an open channel says so on the next microtask)
  if (s.readyState === OPEN) queueMicrotask(() => s.onopen?.({}));
  else dc.addEventListener('open', () => { s.readyState = OPEN; s.onopen?.({}); });
  dc.addEventListener('message', (e) => { if (s.readyState === OPEN && e.data instanceof ArrayBuffer) s.onmessage?.({ data: e.data }); });
  dc.addEventListener('close', () => finish(1006, 'peer gone'));
  dc.addEventListener('error', () => { s.onerror?.({}); });
  return s;
}

/** The host's end of a guest's channel. */
export function channelConn(dc) {
  dc.binaryType = 'arraybuffer';
  const conn = hostEnd();
  conn.send = (bytes) => { if (!conn.open || dc.readyState !== 'open') return false; try { dc.send(bytes); return true; } catch { return false; } };
  conn.close = () => { if (!conn.open) return; try { dc.close(); } catch { /* (gone) */ } conn._closed(1000, ''); };
  dc.addEventListener('message', (e) => { if (e.data instanceof ArrayBuffer) conn._msg(new Uint8Array(e.data)); });
  dc.addEventListener('close', () => conn._closed(1006, 'peer gone'));
  return conn;
}
