// Player servers (docs/anime/SERVERS.md "Player servers"): the list every game server keeps (server/lobby-core.mjs) -
// listing, limits, an offer handed to the host and its answer handed back, a refusal, a host that leaves - then the
// same over a real Node server (WebSocket /lobby/host, GET /lobby/list, POST /lobby/join/<id>, also with PUBLIC=1),
// the page's merge of several lists (p2p/lobby.js listGames), and the PLAYER SERVERS screen's keys (ui/local/pservers.js).
// The WebRTC part is the browser's: tools/portable/pservers_test.py plays a real hosted game between two pages.
//   node tools/anime-test.mjs lobby

import { LobbyCore, memoryStore, LOBBY, cleanInfo, cleanServerName } from '../../../server/lobby-core.mjs';
import { listGames, hostSocketUrl } from '../p2p/lobby.js';
import { createPlayerServersScreen } from '../ui/local/pservers.js';

const OFFER = 'AH1.' + 'abcdefghij_-'.repeat(8);
const ANSWER = 'AH1.' + 'ZYXWVUTSRQ09'.repeat(8);
const up = (key, extra = {}) => JSON.stringify({ t: 'up', key, name: 'my  server', mode: '3v3', max: 6, players: 1, locked: false, sp: 'abc123', ...extra });
function sock() { const s = { got: [], closed: null, send(t) { s.got.push(t); }, close(c, r) { s.closed = [c, r]; } }; return s; }
const last = (s) => { const t = s.got[s.got.length - 1]; try { return JSON.parse(t); } catch { return t; } };

export const tests = {
  // the core: listed on 'up', cleaned, limited; an offer goes to its host and the answer comes back; refusals; leaving
  async core() {
    const out = [], store = memoryStore(), L = new LobbyCore(store);
    const a = sock();
    L.hostOpened(a, '1.1.1.1');
    L.hostMessage(a, up('AAAAaaaa1111'));
    out.push(last(a).t === 'listed' && last(a).id === 'AAAAaaaa1111');
    const l = L.list().servers;
    out.push(l.length === 1 && l[0].name === 'MY SERVER' && l[0].mode === '3v3' && l[0].max === 6 && l[0].players === 1 && !('ip' in l[0]));
    L.hostMessage(a, JSON.stringify({ t: 'info', players: 4 }));
    out.push(L.list().servers[0].players === 4);
    L.hostMessage(a, 'ping'); out.push(a.got[a.got.length - 1] === 'pong');
    // bad games: no name, bad mode, no fingerprint, a duplicate key
    for (const bad of [up('BBBBbbbb2222', { name: '' }), up('CCCCcccc3333', { mode: '9v9' }), up('DDDDdddd4444', { sp: '' }), up('AAAAaaaa1111')]) {
      const b = sock(); L.hostOpened(b, '2.2.2.2'); L.hostMessage(b, bad);
      out.push(last(b).t === 'error' && b.closed);
    }
    out.push(cleanInfo({ key: 'EEEEeeee5555', name: 'x', mode: '1v1', max: 50, sp: 'a' }).max === 2 && cleanServerName(' a\u0000b  c ') === 'AB C');
    // four games from one address, not five
    const many = [];
    for (let i = 0; i < 5; i++) { const s = sock(); L.hostOpened(s, '3.3.3.3'); L.hostMessage(s, up(`MANYmany000${i}`)); many.push(s); }
    out.push(many.slice(0, 4).every((s) => last(s).t === 'listed') && last(many[4]).t === 'error');
    // a join: the offer reaches the host, its answer comes back
    const j = L.join('AAAAaaaa1111', OFFER);
    const off = last(a);
    out.push(off.t === 'offer' && off.text === OFFER);
    L.hostMessage(a, JSON.stringify({ t: 'answer', req: off.req, text: ANSWER }));
    const r = await j;
    out.push(r.status === 200 && r.body === ANSWER);
    // another host can't answer someone else's player
    const j2 = L.join('AAAAaaaa1111', OFFER), off2 = last(a);
    L.hostMessage(many[0], JSON.stringify({ t: 'answer', req: off2.req, text: ANSWER }));
    L.hostMessage(a, JSON.stringify({ t: 'refuse', req: off2.req, why: 'password' }));
    const r2 = await j2;
    out.push(r2.status === 403 && JSON.parse(r2.body).why === 'password');
    // unknown game, not an offer
    out.push((await L.join('ZZZZzzzz9999', OFFER)).status === 404 && (await L.join('AAAAaaaa1111', 'hello')).status === 400);
    // the host leaves while a player waits: 404, and the game is gone from the list
    const j3 = L.join('AAAAaaaa1111', OFFER);
    L.hostClosed(a); store.forget(a);
    out.push((await j3).status === 404 && !L.list().servers.some((s) => s.id === 'AAAAaaaa1111'));
    // http(): routes and the per-address request limit
    out.push((await L.http({ method: 'GET', path: '/lobby/hello' }, 'x')).status === 200);
    let lim = 0; for (let i = 0; i < LOBBY.LIMITS.list + 2; i++) if ((await L.http({ method: 'GET', path: '/lobby/list' }, '9.9.9.9')).status === 429) lim++;
    out.push(lim === 2);
    out.push((await L.http({ method: 'POST', path: '/lobby/join/MANYmany0000', body: 'x'.repeat(LOBBY.MAX_BODY + 1) }, 'y')).status === 413);
    return { ok: out.every(Boolean), out };
  },

  // the same over a real Node server (PUBLIC=1: the join POST is still allowed there; the page's CORS for a file:// page)
  async nodeServer() {
    const out = [];
    const { startServer } = await import('../../../server/main.mjs');
    const srv = await startServer({}, { HOST: '127.0.0.1', PORT: '0', ROOMS_INLINE: '1', MP_LOG: '0', PUBLIC: '1', EXTRA_ORIGINS: 'null' });
    try {
      const base = `http://127.0.0.1:${srv.port}`;
      const ws = new WebSocket(hostSocketUrl(base));
      const msgs = [];
      const next = () => new Promise((ok) => { const f = () => { if (msgs.length) ok(msgs.shift()); else setTimeout(f, 10); }; f(); });
      ws.onmessage = (e) => msgs.push(String(e.data));
      await new Promise((ok, no) => { ws.onopen = ok; ws.onerror = no; });
      ws.send(up('NODEnode1234'));
      out.push(JSON.parse(await next()).t === 'listed');
      const lr = await fetch(`${base}/lobby/list`, { headers: { Origin: 'null' } });
      const lj = await lr.json();
      out.push(lr.headers.get('access-control-allow-origin') === 'null' && lj.servers.length === 1 && lj.servers[0].id === 'NODEnode1234');
      const evil = await fetch(`${base}/lobby/list`, { headers: { Origin: 'https://evil.example' } });
      out.push(evil.status === 403);
      const jp = fetch(`${base}/lobby/join/NODEnode1234`, { method: 'POST', headers: { 'Content-Type': 'text/plain' }, body: OFFER });
      const off = JSON.parse(await next());
      out.push(off.t === 'offer' && off.text === OFFER);
      ws.send(JSON.stringify({ t: 'answer', req: off.req, text: ANSWER }));
      const jr = await jp;
      out.push(jr.status === 200 && (await jr.text()) === ANSWER);
      ws.close();
      await new Promise((ok) => setTimeout(ok, 150));
      out.push((await (await fetch(`${base}/lobby/list`)).json()).servers.length === 0);
      out.push((await fetch(`${base}/lobby/join/NODEnode1234`, { method: 'POST', body: OFFER })).status === 404);
    } finally { await srv.close(); }
    return { ok: out.every(Boolean), out };
  },

  // the page's view: several lists merged (one game listed on two servers is one row, joinable through either),
  // games on another version marked, a list that is down left out
  async merge() {
    const out = [];
    const game = (id, extra = {}) => ({ id, name: 'G ' + id, mode: '2v2', max: 4, players: 1, locked: false, sp: 'mine', since: 1, ...extra });
    const lists = { 'https://a.test': [game('AAAAaaaa1111', { players: 3 }), game('OLDold000000', { sp: 'other' })], 'https://b.test': [game('AAAAaaaa1111')] };
    const F = async (u) => { const k = Object.keys(lists).find((x) => u.startsWith(x)); if (!k) throw new Error('down'); return { status: 200, text: async () => JSON.stringify({ servers: lists[k] }) }; };
    const r = await listGames([{ name: 'A', url: 'https://a.test' }, { name: 'B', url: 'https://b.test' }, { name: 'C', url: 'https://c.test' }], { fetch: F, sp: 'mine' });
    out.push(r.tried === 3 && r.reached.join() === 'A,B');
    out.push(r.games.length === 2 && r.games[0].id === 'AAAAaaaa1111' && r.games[0].via.length === 2 && r.games[0].players === 3 && r.games[0].ok);
    out.push(r.games[1].id === 'OLDold000000' && !r.games[1].ok);
    out.push(hostSocketUrl('https://x.test/') === 'wss://x.test/lobby/host' && hostSocketUrl('', { protocol: 'http:', host: 'h:1' }) === 'ws://h:1/lobby/host');
    return { ok: out.every(Boolean), out };
  },

  // the PLAYER SERVERS screen by keys: the one-time address notice before hosting, the host form (name typed, match,
  // players, password, server only), a locked game asks its password before it joins, another version is refused
  async screen() {
    const out = [], calls = [];
    let seen = false, hostingNow = null;
    const games = [{ id: 'LOCKlock1111', name: 'LOCKED ONE', mode: '1v1', max: 2, players: 1, locked: true, sp: 's', ok: true, via: [] }, { id: 'OLDold000000', name: 'OLD', mode: '1v1', max: 2, players: 0, locked: false, sp: 'x', ok: false, via: [] }];
    const ps = createPlayerServersScreen({
      list: async () => ({ games, reached: ['CLOUD'], tried: 3 }),
      join: async (g, pw) => { calls.push(['join', g.id, pw]); },
      host: (cfg) => { calls.push(['host', cfg]); hostingNow = { key: 'k', info: cfg, state: { listedOn: ['CLOUD'], guests: [] }, serverOnly: cfg.serverOnly, playing: !cfg.serverOnly }; },
      hosting: () => hostingNow, stop: () => { hostingNow = null; calls.push(['stop']); }, invite: () => calls.push(['invite']),
      defaults: () => ({ name: "Kd's server", mode: '2v2' }),
      notice: { seen: () => seen, ok: () => { seen = true; } },
    });
    const key = (code, k) => ps.key({ code, key: k || '' });
    const typeIt = (s) => { for (const ch of s) key('Key' + ch.toUpperCase(), ch); };
    ps.open();
    await new Promise((ok) => setTimeout(ok, 5));
    out.push(ps.data.games.length === 2);
    // row 0 HOST A SERVER -> the form, the name prefilled; type more, set 1v1, 2 players, a password, server only
    key('Enter'); out.push(ps.view === 'form');
    key('Backspace'); key('Backspace'); key('Backspace'); key('Backspace'); key('Backspace'); key('Backspace'); typeIt('hoops');
    key('ArrowDown'); key('ArrowLeft');                 // MATCH 2v2 -> 1v1
    key('ArrowDown'); key('ArrowRight');                // PLAYERS (already 2 for 1v1)
    key('ArrowDown'); typeIt('pw');                     // PASSWORD
    key('ArrowDown'); key('ArrowRight');                // YOU: server only
    key('ArrowDown'); key('Enter');                     // START HOSTING -> the notice first
    out.push(ps.view === 'notice' && !calls.length);
    key('Enter');
    const h = calls.find((c) => c[0] === 'host');
    out.push(!!h && h[1].name === "KD'S HOOPS" && h[1].mode === '1v1' && h[1].max === 2 && h[1].password === 'pw' && h[1].serverOnly === true);
    out.push(ps.view === 'panel' && ps.isOpen);
    ps.close(); out.push(ps.isOpen);                    // (server only: the panel stays)
    // the panel: INVITE, SEE THE LIST, STOP
    key('Enter'); out.push(calls.some((c) => c[0] === 'invite'));
    key('ArrowDown'); key('ArrowDown'); key('Enter');
    out.push(calls.some((c) => c[0] === 'stop') && ps.view === 'list');
    // the list: the locked game asks its password (the notice is seen now), the old one is refused
    await new Promise((ok) => setTimeout(ok, 5));
    key('ArrowDown'); key('Enter');
    out.push(ps.view === 'password');
    typeIt('sesame'); key('Enter');
    await new Promise((ok) => setTimeout(ok, 5));
    out.push(calls.some((c) => c[0] === 'join' && c[1] === 'LOCKlock1111' && c[2] === 'sesame') && !ps.isOpen);
    ps.open(); await new Promise((ok) => setTimeout(ok, 5));
    key('ArrowDown'); key('ArrowDown'); key('Enter');
    out.push(!calls.some((c) => c[0] === 'join' && c[1] === 'OLDold000000'));
    return { ok: out.every(Boolean), out };
  },
};
