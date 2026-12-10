// Player servers (docs/anime/SERVERS.md, "Player servers"): the list of games that players host in their own browser.
// A game runs on the host's own computer and network (src/anime/p2p/host.js, the authority room in the host's page);
// this list only lets other players find it and hands one WebRTC offer and one answer between a joining player and the
// host. It never sees a game. Every game server runs it (the Cloudflare Worker: deploy/cloudflare/lobby.js, the Node
// server on the PC and Render: server/main.mjs), and a host lists itself on all of them at once, so its game can be
// found while any one of them is up.
//
//   WebSocket /lobby/host       the host's page, open while it hosts. Text messages, JSON:
//     host -> list   { t: 'up', key, name, mode, max, players, locked, sp }   (first: list me; key = the host's own id)
//                    { t: 'info', players }                                 (the head count changed)
//                    { t: 'answer', req, text }  { t: 'refuse', req, why }  (a joining player's offer, answered)
//                    'ping'                                                 (keep-alive: 'pong' back)
//     list -> host   { t: 'listed', id }  { t: 'offer', req, text }  { t: 'error', why } (then closed)
//   GET  /lobby/list            -> 200 { servers: [{ id, name, mode, max, players, locked, sp, since }] }
//   POST /lobby/join/<id>       body: the joining player's offer (p2p/envelope.js text) -> 200 the host's answer |
//                               403 { why } (full, password, version, busy) | 404 no such game | 504 the host never answered
//   GET  /lobby/hello           is the list in reach?
//
// Kept: nothing. A game is listed while its host's socket is open, and gone when it closes. Limits per address
// (the requests a minute below, 4 games listed at once) and 200 games in all. POST bodies are plain text (a "simple"
// request: no CORS preflight from the file:// or Apps Script pages).
//
// Pure (no Cloudflare and no Node imports): the same code runs in the Durable Object, in Node and in the tests. The
// caller gives a store over its host sockets: { all() -> [{ sock, meta }], meta(sock), setMeta(sock, meta),
// send(sock, text), close(sock, code, reason) } - a Map in Node, the hibernating sockets' attachments on Cloudflare.

export const LOBBY = Object.freeze({
  MAX_SERVERS: 200,
  MAX_PER_ADDR: 4,                    // games listed from one address at once
  JOIN_WAIT_MS: 15000,                // how long a joining player waits for the host's answer
  MAX_BODY: 12000,                    // characters in one offer / answer (p2p/envelope.js MAX_TEXT)
  MAX_MESSAGE: 13000,                 // characters in one message from a host
  LIMITS: { list: 120, join: 30, host: 12 },   // requests per address per minute
  WINDOW_MS: 60000,
  MODES: ['1v1', '2v2', '3v3'],
  WHY: ['full', 'password', 'version', 'busy'],
});
const HEADERS = { 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff', 'Referrer-Policy': 'no-referrer' };
const KEY_RE = /^[A-Za-z0-9]{8,16}$/;
const ENVELOPE_RE = /^AH1\.[A-Za-z0-9_-]{8,}$/;
export const looksLikeOffer = (t) => typeof t === 'string' && t.length <= LOBBY.MAX_BODY && ENVELOPE_RE.test(t.trim());

/** A game's name as listed: printable ASCII, single spaces, at most 24 characters, upper case. */
export function cleanServerName(s) {
  if (typeof s !== 'string') return '';
  let out = '';
  for (const ch of s) { const c = ch.codePointAt(0); if (c >= 32 && c < 127) out += ch; if (out.length >= 40) break; }
  return out.replace(/\s+/g, ' ').trim().slice(0, 24).toUpperCase();
}

/** The host's 'up' message -> what is listed, or null (not a valid game). */
export function cleanInfo(m) {
  if (!m || typeof m !== 'object') return null;
  const name = cleanServerName(m.name);
  if (!name || !KEY_RE.test(String(m.key || ''))) return null;
  const mode = LOBBY.MODES.includes(m.mode) ? m.mode : null;
  if (!mode) return null;
  const seats = parseInt(mode, 10) * 2;
  const max = Number.isInteger(m.max) ? Math.max(1, Math.min(seats, m.max)) : seats;
  const players = Number.isInteger(m.players) ? Math.max(0, Math.min(99, m.players)) : 0;
  const sp = typeof m.sp === 'string' && /^[0-9a-z]{1,32}$/.test(m.sp) ? m.sp : null;
  if (!sp) return null;
  return { key: m.key, name, mode, max, players, locked: !!m.locked, sp };
}

/** Per-address request counts in one window (in memory: forgotten when the process or object sleeps - that's fine). */
export class Limiter {
  constructor(now = () => Date.now()) { this.now = now; this.win = 0; this.counts = new Map(); }
  hit(ip, kind) {
    const w = Math.floor(this.now() / LOBBY.WINDOW_MS);
    if (w !== this.win) { this.win = w; this.counts.clear(); }
    const k = kind + '|' + ip, n = (this.counts.get(k) || 0) + 1;
    this.counts.set(k, n);
    return n <= (LOBBY.LIMITS[kind] || 60);
  }
}

export class LobbyCore {
  constructor(store, { now = () => Date.now(), rand = () => Math.random() } = {}) {
    this.store = store; this.now = now; this.rand = rand;
    this.limiter = new Limiter(now);
    this.pending = new Map();           // req -> { id, done(status, body), timer }
    this.seq = 0;
  }
  /** The listed games (sockets that said 'up'). */
  hosts() { return this.store.all().filter((h) => h.meta && h.meta.id); }
  list() {
    return { servers: this.hosts().map(({ meta: m }) => ({ id: m.id, name: m.name, mode: m.mode, max: m.max, players: m.players, locked: m.locked, sp: m.sp, since: m.since })) };
  }
  /** A host socket opened (from this address): it is listed when it says 'up'. -> false: refused (too many). */
  hostOpened(sock, ip) {
    this.store.setMeta(sock, { ip: String(ip || 'unknown'), at: this.now() });
    if (!this.limiter.hit(String(ip || 'unknown'), 'host')) { this._err(sock, 'slow down'); return false; }
    return true;
  }
  _err(sock, why) { this.store.send(sock, JSON.stringify({ t: 'error', why })); this.store.close(sock, 4000, why); }
  hostMessage(sock, text) {
    if (typeof text !== 'string') return;
    if (text === 'ping') { this.store.send(sock, 'pong'); return; }
    if (text.length > LOBBY.MAX_MESSAGE) { this._err(sock, 'too big'); return; }
    let m; try { m = JSON.parse(text); } catch { this._err(sock, 'not json'); return; }
    const meta = this.store.meta(sock) || {};
    if (!m || typeof m !== 'object') return;
    if (m.t === 'up') {
      if (meta.id) return;                                  // (listed already)
      const info = cleanInfo(m);
      if (!info) { this._err(sock, 'bad game'); return; }
      const all = this.hosts();
      if (all.length >= LOBBY.MAX_SERVERS) { this._err(sock, 'the list is full'); return; }
      if (all.filter((h) => h.meta.ip === meta.ip).length >= LOBBY.MAX_PER_ADDR) { this._err(sock, 'too many games from your address'); return; }
      if (all.some((h) => h.meta.id === info.key)) { this._err(sock, 'that game is listed already'); return; }
      const { key, ...rest } = info;
      this.store.setMeta(sock, { ...meta, ...rest, id: key, since: this.now() });
      this.store.send(sock, JSON.stringify({ t: 'listed', id: key }));
      return;
    }
    if (!meta.id) return;                                   // (nothing else before 'up')
    if (m.t === 'info') {
      if (Number.isInteger(m.players)) this.store.setMeta(sock, { ...meta, players: Math.max(0, Math.min(99, m.players)) });
      return;
    }
    if (m.t === 'answer' || m.t === 'refuse') {
      const p = this.pending.get(String(m.req));
      if (!p || p.id !== meta.id) return;                   // (not this host's player, or the player gave up)
      if (m.t === 'answer') { if (looksLikeOffer(m.text)) p.done(200, m.text.trim()); else p.done(502, JSON.stringify({ why: 'busy' })); }
      else p.done(403, JSON.stringify({ why: LOBBY.WHY.includes(m.why) ? m.why : 'busy' }));
    }
  }
  /** A host's socket closed: unlisted (the store forgets it); its waiting players hear 404. */
  hostClosed(sock) {
    const id = this.store.meta(sock)?.id;
    if (!id) return;
    for (const p of [...this.pending.values()]) if (p.id === id) p.done(404, 'gone');
  }
  /** A player's offer for game `id` -> Promise<{ status, body }> once the host answers (or not). */
  join(id, text) {
    const h = this.hosts().find((x) => x.meta.id === id);
    if (!h) return Promise.resolve({ status: 404, body: 'no such game' });
    if (!looksLikeOffer(text)) return Promise.resolve({ status: 400, body: 'not an offer' });
    if ([...this.pending.values()].filter((p) => p.id === id).length >= 8) return Promise.resolve({ status: 403, body: JSON.stringify({ why: 'busy' }) });
    const req = `${(++this.seq).toString(36)}${Math.floor(this.rand() * 1e9).toString(36)}`;
    return new Promise((ok) => {
      const p = {
        id,
        done: (status, body) => { if (!this.pending.has(req)) return; this.pending.delete(req); clearTimeout(p.timer); ok({ status, body }); },
        timer: setTimeout(() => p.done(504, 'the host did not answer'), LOBBY.JOIN_WAIT_MS),
      };
      this.pending.set(req, p);
      this.store.send(h.sock, JSON.stringify({ t: 'offer', req, text: text.trim() }));
    });
  }
  /** One HTTP request, transport-free: { method, path, body (text) }, the caller's address -> { status, body, json } */
  async http({ method, path, body = '' }, ip) {
    ip = String(ip || 'unknown');
    if (path === '/lobby/hello' && method === 'GET') return { status: 200, body: 'ok' };
    if (path === '/lobby/list' && method === 'GET') {
      if (!this.limiter.hit(ip, 'list')) return { status: 429, body: 'slow down' };
      return { status: 200, body: JSON.stringify(this.list()), json: true };
    }
    const j = /^\/lobby\/join\/([A-Za-z0-9]{8,16})$/.exec(path);
    if (j && method === 'POST') {
      if (!this.limiter.hit(ip, 'join')) return { status: 429, body: 'slow down' };
      if (typeof body !== 'string' || body.length > LOBBY.MAX_BODY) return { status: 413, body: 'too big' };
      const r = await this.join(j[1], body);
      return { ...r, json: r.status === 403 };
    }
    return { status: 404, body: 'not found' };
  }
}
export const LOBBY_HEADERS = HEADERS;

/** In Node and the tests: a store over a Map of sockets ({ send(text), close(code, reason) }). */
export function memoryStore() {
  const metas = new Map();
  return {
    all: () => [...metas].map(([sock, meta]) => ({ sock, meta })),
    meta: (sock) => metas.get(sock) || null,
    setMeta: (sock, meta) => { metas.set(sock, meta); },
    send: (sock, text) => { try { sock.send(text); } catch { /* (gone) */ } },
    close: (sock, code, reason) => { try { sock.close(code, reason); } catch { /* (gone) */ } },
    forget: (sock) => metas.delete(sock),
  };
}
