// Player servers (docs/anime/SERVERS.md "Player servers"): games hosted in a player's own browser, on their own computer
// and network, that anyone can find in a list and join - like a Halo server browser, with no download.
//   The host's page runs the authority room (p2p/host.js) exactly as for a nearby game, and lists the game on EVERY
//   game server it knows (server/lobby-core.mjs: Cloudflare, the PC, Render), so it can be found while any one of them
//   is up. A joining player sends a WebRTC offer through one of those lists; the host answers it; from then on the two
//   pages talk directly (a data channel) and the list server is out of it. With no list server at all, the host can
//   still invite people by hand (the nearby screen's line / QR code: net-main.js).
// Pure apart from what the caller passes in (fetch, WebSocket, the host); no drawing. Never touches the simulation.
//
//   listGames(servers, { fetch, sp })  -> { games: [{ id, name, mode, max, players, locked, sp, ok, via: [server] }],
//                                           reached: [server names], tried }
//   const h = createHosting({ servers, WebSocket, sp, info: { name, mode, max, password }, host, onChange })
//     h.start()  h.stop()  h.state -> { listedOn: [names], trying, guests: [{ name }], players, note }
//     h.adopt(pc, dc, name)            (a player who came another way: the nearby screen's code / line)
//   joinGame(game, { fetch, sp, me: { name, kit }, password }) -> { pc, dc, peer: { name } } | throws Error(message)

import { pack, unpack } from './envelope.js';
import { makeOffer, makeAnswer, opened, rtcAvailable } from './rtc.js';
import { channelConn } from './socket.js';

export const JOIN_MSG = {
  full: 'THAT SERVER IS FULL',
  password: 'WRONG PASSWORD',
  version: 'THAT SERVER IS ON ANOTHER VERSION',
  busy: 'THAT SERVER IS BUSY - TRY AGAIN',
  gone: 'THAT SERVER IS GONE - REFRESH THE LIST',
  connect: 'COULD NOT REACH THE HOST - THEIR NETWORK MAY BLOCK IT',
  noRtc: 'THIS BROWSER CANNOT JOIN PLAYER SERVERS (NO WEBRTC)',
  noList: 'NO SERVER LIST IN REACH - TRY AGAIN',
};
const SPECTATORS = 2;                       // people who may watch on top of the players
const trim = (u) => String(u || '').replace(/\/+$/, '');

/** The WebSocket URL of a list server's /lobby/host ('' = this page's own origin). */
export function hostSocketUrl(base, loc = globalThis.location) {
  const b = trim(base);
  if (b) return b.replace(/^http/i, 'ws') + '/lobby/host';
  return `${loc.protocol === 'https:' ? 'wss' : 'ws'}://${loc.host}/lobby/host`;
}

async function timed(F, url, init = {}, ms = 5000) {
  const ac = typeof AbortController === 'function' ? new AbortController() : null;
  const t = ac ? setTimeout(() => ac.abort(), ms) : null;
  try { const r = await F(url, { cache: 'no-store', ...init, ...(ac ? { signal: ac.signal } : {}) }); return { status: r.status, text: await r.text() }; }
  catch { return { status: 0, text: '' }; } finally { if (t) clearTimeout(t); }
}

/** Every list server's games, merged (one game listed on three servers is one row). Compatible games first. */
export async function listGames(servers, { fetch: F = (...a) => fetch(...a), sp, timeoutMs = 5000 } = {}) {
  const got = await Promise.all(servers.map(async (s) => {
    const r = await timed(F, `${trim(s.url)}/lobby/list`, {}, timeoutMs);
    if (r.status !== 200) return null;
    try { const j = JSON.parse(r.text); return Array.isArray(j.servers) ? { s, list: j.servers } : null; } catch { return null; }
  }));
  const byId = new Map(), reached = [];
  for (const g of got) {
    if (!g) continue;
    reached.push(g.s.name);
    for (const e of g.list.slice(0, 200)) {
      if (!e || typeof e.id !== 'string' || !/^[A-Za-z0-9]{8,16}$/.test(e.id)) continue;
      const row = byId.get(e.id) || { id: e.id, name: String(e.name || 'GAME').slice(0, 24), mode: String(e.mode || '1v1'), max: e.max | 0, players: 0, locked: !!e.locked, sp: String(e.sp || ''), via: [] };
      row.players = Math.max(row.players, e.players | 0);
      row.via.push(g.s);
      byId.set(e.id, row);
    }
  }
  const games = [...byId.values()].map((g) => ({ ...g, ok: !sp || g.sp === sp }));
  games.sort((a, b) => (b.ok - a.ok) || (b.players - a.players) || a.name.localeCompare(b.name));
  return { games, reached, tried: servers.length };
}

const randKey = () => { const A = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789', b = globalThis.crypto.getRandomValues(new Uint8Array(12)); let s = ''; for (const x of b) s += A[x % A.length]; return s; };

export function createHosting(o) {
  const WS = o.WebSocket || globalThis.WebSocket, host = o.host, info = { ...o.info };
  const key = randKey(), lobbies = new Map(), guests = new Map();
  const st = { listedOn: [], trying: 0, guests: [], players: 0, note: '', joined: 0, refused: 0 };
  let stopped = false, infoTimer = null, lastPlayers = -1, answering = 0, gseq = 0;
  const changed = () => {
    st.listedOn = [...lobbies.values()].filter((l) => l.listed).map((l) => l.name);
    st.trying = [...lobbies.values()].filter((l) => !l.listed).length;
    st.guests = [...guests.values()].map((g) => ({ name: g.name }));
    o.onChange?.(st);
  };
  const cap = () => (info.max | 0) + SPECTATORS;

  function connect(s) {
    if (stopped) return;
    const L = lobbies.get(s.url) || { name: s.name, url: s.url, ws: null, listed: false, wait: 5000, timer: null, ping: null };
    lobbies.set(s.url, L);
    let ws;
    try { ws = new WS(hostSocketUrl(s.url)); } catch { return retry(L); }
    L.ws = ws;
    const send = (obj) => { try { if (ws.readyState === 1) ws.send(typeof obj === 'string' ? obj : JSON.stringify(obj)); } catch { /* (closing) */ } };
    ws.onopen = () => {
      send({ t: 'up', key, name: info.name, mode: info.mode, max: info.max, players: host.players, locked: !!info.password, sp: o.sp });
      L.ping = setInterval(() => send('ping'), 25000);
    };
    ws.onmessage = (e) => {
      const t = typeof e.data === 'string' ? e.data : '';
      if (!t || t === 'pong') return;
      let m; try { m = JSON.parse(t); } catch { return; }
      if (m.t === 'listed') { L.listed = true; L.wait = 5000; changed(); }
      else if (m.t === 'offer') answer(m, send);
      else if (m.t === 'error') { st.note = `${s.name}: ${String(m.why || 'REFUSED').toUpperCase()}`; changed(); }
    };
    ws.onclose = () => { clearInterval(L.ping); L.ping = null; L.ws = null; const was = L.listed; L.listed = false; if (was) changed(); retry(L); };
    ws.onerror = () => {};
  }
  function retry(L) {
    if (stopped || L.timer) return;
    L.timer = setTimeout(() => { L.timer = null; connect(L); }, L.wait);
    L.wait = Math.min(60000, L.wait * 2);
    changed();
  }
  async function answer(m, send) {
    const refuse = (why) => { st.refused++; send({ t: 'refuse', req: m.req, why }); };
    let off;
    try { off = await unpack(m.text, 'o'); } catch { return refuse('busy'); }
    if (stopped) return;
    if (off.sp !== o.sp) return refuse('version');
    if (info.password && off.pw !== info.password) return refuse('password');
    if (guests.size + answering >= cap()) return refuse('full');
    if (answering >= 3) return refuse('busy');
    answering++;
    let ans;
    try { ans = await makeAnswer(off.sdp, { online: 'internet' }); } catch { answering--; return refuse('busy'); }
    let text;
    try { text = await pack({ k: 'a', sdp: ans.sdp, sp: o.sp, name: info.name }); } catch { answering--; ans.close(); return refuse('busy'); }
    if (stopped) { answering--; ans.close(); return; }
    send({ t: 'answer', req: m.req, text });
    ans.channel.then((dc) => opened(ans.pc, dc, 25000))
      .then((dc) => { answering--; if (stopped || guests.size >= cap()) { ans.close(); return; } adopt(ans.pc, dc, off.name); }, () => { answering--; ans.close(); });
  }
  /** A player's open channel joins the room (from the list, or invited by hand). */
  function adopt(pc, dc, name) {
    const id = ++gseq, label = String(name || 'PLAYER').slice(0, 16);
    const g = { id, pc, dc, name: label };
    guests.set(id, g);
    host.attach(channelConn(dc), { label });
    st.joined++;
    const gone = () => { if (!guests.delete(id)) return; try { pc.close(); } catch { /* (gone) */ } changed(); };
    dc.addEventListener('close', gone);
    pc.addEventListener('connectionstatechange', () => { if (pc.connectionState === 'failed' || pc.connectionState === 'closed') gone(); });
    changed();
  }
  const api = {
    get state() { return st; }, get key() { return key; }, get info() { return info; },
    start() {
      for (const s of o.servers || []) connect(s);
      // the head count on every list
      infoTimer = setInterval(() => {
        const n = host.players;
        if (n === lastPlayers) return;
        lastPlayers = n; st.players = n;
        for (const L of lobbies.values()) if (L.listed && L.ws && L.ws.readyState === 1) { try { L.ws.send(JSON.stringify({ t: 'info', players: n })); } catch { /* (closing) */ } }
        changed();
      }, 2000);
      changed();
    },
    adopt,
    stop() {
      if (stopped) return;
      stopped = true;
      clearInterval(infoTimer);
      for (const L of lobbies.values()) { clearTimeout(L.timer); clearInterval(L.ping); try { L.ws?.close(1000, 'stopped'); } catch { /* (gone) */ } }
      lobbies.clear();
      for (const g of guests.values()) { try { g.dc.close(); } catch { /* (gone) */ } try { g.pc.close(); } catch { /* (gone) */ } }
      guests.clear();
    },
  };
  return api;
}

/** Join a listed game: an offer through the first of its list servers that takes it, the host's answer, the channel. */
export async function joinGame(game, { fetch: F = (...a) => fetch(...a), sp, me = {}, password = '' } = {}) {
  if (!rtcAvailable()) throw new Error(JOIN_MSG.noRtc);
  if (game.sp && sp && game.sp !== sp) throw new Error(JOIN_MSG.version);
  const off = await makeOffer({ online: 'internet' });
  try {
    const text = await pack({ k: 'o', sdp: off.sdp, sp, name: me.name || '', kit: me.kit || null, mode: game.mode, ...(password ? { pw: String(password) } : {}) });
    let answer = null, why = null;
    for (const s of game.via || []) {
      const r = await timed(F, `${trim(s.url)}/lobby/join/${game.id}`, { method: 'POST', headers: { 'Content-Type': 'text/plain' }, body: text }, 22000);
      if (r.status === 200) { answer = r.text; break; }
      if (r.status === 403) { try { why = JSON.parse(r.text).why; } catch { why = 'busy'; } break; }
      if (r.status === 404) why = why || 'gone';
      else why = why || (r.status === 0 ? 'noList' : 'busy');
    }
    if (!answer) throw new Error(JOIN_MSG[why] || JOIN_MSG.busy);
    let a;
    try { a = await unpack(answer, 'a'); } catch { throw new Error(JOIN_MSG.busy); }
    if (a.sp !== sp) throw new Error(JOIN_MSG.version);
    try { await off.accept(a.sdp); } catch { throw new Error(JOIN_MSG.connect); }
    try { await opened(off.pc, off.dc, 20000); } catch { throw new Error(JOIN_MSG.connect); }
    return { pc: off.pc, dc: off.dc, peer: { name: a.name || game.name } };
  } catch (e) { off.close(); throw e; }
}
