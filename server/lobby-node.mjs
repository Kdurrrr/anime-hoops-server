// Player servers on the Node server (the PC, Render): the list (lobby-core.mjs) over this process's HTTP and WebSocket.
// docs/anime/SERVERS.md "Player servers". Same routes and rules as the Worker's (deploy/cloudflare/lobby.js).

import net from 'node:net';
import { LobbyCore, memoryStore, LOBBY, LOBBY_HEADERS } from './lobby-core.mjs';
import { checkUpgrade, rejectUpgrade, completeUpgrade } from './ws.mjs';
import { isLoopback } from './config.js';

export function createNodeLobby(cfg, { originOk }) {
  const store = memoryStore(), core = new LobbyCore(store);
  const socks = new Set();
  // behind a local tunnel every caller arrives from 127.0.0.1: count the address the tunnel saw (as game.mjs does)
  const addressOf = (req, socket) => {
    let a = socket?.remoteAddress || req.socket?.remoteAddress || '';
    if (cfg.http.trustProxy && isLoopback(a)) {
      const xff = String(req.headers['x-forwarded-for'] || '').split(',').map((x) => x.trim()).filter(Boolean).pop() || '';
      if (net.isIP(xff)) a = xff;
    }
    return a || 'unknown';
  };
  return {
    core,
    isPath: (p) => p === '/lobby/host' || p.startsWith('/lobby/'),
    /** WebSocket /lobby/host */
    upgrade(req, socket, head) {
      socket.on('error', () => {});
      const chk = checkUpgrade(req);
      if (!chk.ok) return rejectUpgrade(socket, chk.status, chk.reason, chk.headers);
      if (!originOk(req.headers.origin)) return rejectUpgrade(socket, 403, 'origin');
      if (socks.size >= LOBBY.MAX_SERVERS + 50) return rejectUpgrade(socket, 503, 'full');
      const conn = completeUpgrade(socket, head, chk.key, { maxPayload: LOBBY.MAX_MESSAGE * 2, maxBuffered: 256 * 1024, maxControlFramesPerSec: 20 });
      const sock = { send: (t) => conn.send(t, false), close: (c, r) => conn.close(c, r) };
      socks.add(conn);
      core.hostOpened(sock, addressOf(req, socket));
      // a socket that never says 'up' is closed after 15 s; one silent for 90 s (no ping) too
      const t0 = setTimeout(() => { if (!store.meta(sock)?.id) sock.close(4000, 'no game'); }, 15000); t0.unref?.();
      const idle = setInterval(() => { if (Date.now() - conn.lastSeen > 90000) conn.terminate(); }, 30000); idle.unref?.();
      conn.on('message', (data, binary, text) => { if (!binary) core.hostMessage(sock, text); });
      conn.on('close', () => { clearTimeout(t0); clearInterval(idle); socks.delete(conn); core.hostClosed(sock); store.forget(sock); });
    },
    /** GET /lobby/list, GET /lobby/hello, POST /lobby/join/<id>, and the CORS preflight nobody should need */
    http(req, res, cors) {
      const path = req.url.split('?')[0];
      const send = (status, body, json) => {
        res.writeHead(status, { ...LOBBY_HEADERS, ...cors, 'Content-Type': json ? 'application/json; charset=utf-8' : 'text/plain; charset=utf-8' });
        res.end(body);
      };
      if (req.headers.origin && !originOk(req.headers.origin)) { req.resume(); return send(403, 'origin'); }
      if (req.method === 'OPTIONS') { req.resume(); res.writeHead(204, { ...LOBBY_HEADERS, ...cors, 'Access-Control-Allow-Methods': 'GET, POST', 'Access-Control-Max-Age': '600' }); return res.end(); }
      const ip = addressOf(req, req.socket);
      if (req.method !== 'POST') { req.resume(); core.http({ method: req.method, path }, ip).then((r) => send(r.status, r.body, r.json)); return; }
      let body = '', over = false;
      req.setEncoding('utf8');
      req.on('data', (c) => { if (over) return; body += c; if (body.length > LOBBY.MAX_BODY) { over = true; send(413, 'too big'); req.resume(); } });
      req.on('end', () => { if (!over) core.http({ method: 'POST', path, body }, ip).then((r) => { if (!res.headersSent) send(r.status, r.body, r.json); }); });
    },
    close() { for (const c of socks) { try { c.terminate(); } catch { /* (gone) */ } } socks.clear(); },
  };
}
