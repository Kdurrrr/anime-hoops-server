// Several game servers (src/anime/net/servers.js, docs/anime/SERVERS.md): the list, the timing, the choice, the wake-up
// and the who-is-where view. Pure logic with a fake fetch, plus the Node server's /__servers and /__presence answers and
// its EXTRA_ORIGINS rule (server/main.mjs, server/game.mjs) on a real server on a free port.

import { parseServers, candidates, probe, rank, wsUrlOf, wakeSleepers, wakeAndWait, presenceAll } from '../net/servers.js';

const B = (build, ms) => ({ info: { ws: '/ws', build }, ms });
const fakeFetch = (table, log = []) => async (u) => {
  log.push(u);
  const hit = Object.keys(table).find((k) => u.startsWith(k));
  const v = hit ? table[hit] : null;
  if (v === 'throw' || v == null) throw new Error('down');
  return { ok: v.ok !== false, json: async () => v.body };
};

export const tests = {
  // the list: http(s) only, no duplicates, at most 8, names upper-cased, wake kept, JSON or { servers } both read
  parse() {
    const out = [];
    const l = parseServers('[{"name":"oracle","url":"https://1-2-3-4.sslip.io/"},{"url":"javascript:alert(1)"},{"url":"https://1-2-3-4.sslip.io"},{"name":"render","url":"https://x.onrender.com","wake":true}]');
    out.push(l.length === 2 && l[0].name === 'ORACLE' && l[0].url === 'https://1-2-3-4.sslip.io' && l[1].wake === true);
    out.push(parseServers({ servers: [{ url: 'http://a.test' }] }).length === 1);
    out.push(parseServers('not json').length === 0 && parseServers(null).length === 0);
    out.push(parseServers(Array.from({ length: 12 }, (_, i) => ({ url: `https://s${i}.test` }))).length === 8);
    const c = candidates('', [{ url: 'https://o.test' }]);
    out.push(c.length === 2 && c[0].main && c[0].url === '' && c[1].url === 'https://o.test');
    return { ok: out.every(Boolean), out };
  },

  // the choice: the main server while its ping is fine; the fastest when the main one is laggy or down; one build only
  ranking() {
    const out = [];
    const main = { main: true, url: '', name: 'MAIN' }, o = { url: 'https://o', name: 'O' }, r = { url: 'https://r', name: 'R' };
    let k = rank([{ ...main, ...B('x', 90) }, { ...o, ...B('x', 50) }]);
    out.push(k[0].main === true);                                         // 90 vs 50: within the slack, stay on main
    k = rank([{ ...main, ...B('x', 250) }, { ...o, ...B('x', 40) }]);
    out.push(k[0].url === 'https://o' && k[1].main);                      // main is laggy: the fast one leads
    k = rank([{ ...main, ...B('x', 387) }, { ...o, ...B('x', 315) }]);
    out.push(k[0].main === true);                                         // slow, but so is the other: stay together
    k = rank([{ ...main, ...B('x', 160) }, { ...o, ...B('x', 10) }]);
    out.push(k[0].main === true);                                         // main is fine: stay, however fast the other
    k = rank([{ ...main, info: null }, { ...o, ...B('x', 40) }, { ...r, ...B('x', 30) }]);
    out.push(k.length === 2 && k[0].url === 'https://r');                // main down: fastest of the rest
    k = rank([{ ...main, ...B('x', 40) }, { ...o, ...B('OLD', 10) }]);
    out.push(k.length === 1 && k[0].main);                                // another build never counts
    k = rank([{ ...main, info: null }, { ...o, ...B('a', 10) }, { ...r, ...B('b', 20) }, { url: 'https://q', ...B('b', 30) }]);
    out.push(k.length === 2 && k.every((x) => x.info.build === 'b'));    // main down: the build most agree on
    out.push(rank([{ ...main, info: null }]).length === 0);
    out.push(wsUrlOf({ url: 'https://o.test', info: { ws: '/ws' } }, {}) === 'wss://o.test/ws');
    out.push(wsUrlOf({ url: '', info: { ws: '/ws' } }, { protocol: 'http:', host: 'localhost:1' }) === 'ws://localhost:1/ws');
    return { ok: out.every(Boolean), out };
  },

  // timing a server, waking the sleepers (only them), and the everyone-everywhere view with a down server in it
  async probeWakePresence() {
    const out = [];
    let t = 0; const now = () => (t += 7);
    const f = fakeFetch({ 'https://up/__build': { body: { ws: '/ws', build: 'x' } }, 'https://bad/__build': { ok: false } });
    const a = await probe({ url: 'https://up' }, { fetch: f, now }), b = await probe({ url: 'https://bad' }, { fetch: f, now }), c = await probe({ url: 'https://gone' }, { fetch: f, now });
    out.push(a.info?.build === 'x' && a.ms === 7 && b.info === null && c.info === null);
    const log = [];
    const n = wakeSleepers([{ url: 'https://a' }, { url: 'https://r', wake: true }, { url: 'https://k', wake: true }], { fetch: fakeFetch({}, log) });
    out.push(n === 2 && log.length === 2 && log[0] === 'https://r/__build');
    const pf = fakeFetch({ 'https://up/__presence': { body: { players: 3, build: 'x', plazas: [{ room: 'p1', members: ['A', 'B'] }], rooms: [{ id: 'r1', name: 'RUN', members: 2, max: 6 }] } } });
    const all = await presenceAll([{ url: 'https://up', name: 'UP' }, { url: 'https://zz', name: 'ZZ', wake: true }], { fetch: pf, now, current: 'https://up' });
    out.push(all[0].up && all[0].here && all[0].players === 3 && all[0].plazas[0].members.length === 2 && all[0].rooms[0].id === 'r1');
    out.push(all[1].up === false && all[1].wake === true && all[1].here === false);
    return { ok: out.every(Boolean), out };
  },

  // the Node server: /__servers from SERVERS, /__presence, CORS only for allowed page origins, EXTRA_ORIGINS on the socket
  async nodeServer() {
    const out = [];
    const { startServer } = await import('../../../server/main.mjs');
    const env = { HOST: '127.0.0.1', PORT: '0', ROOMS_INLINE: '1', MP_LOG: '0', SERVER_NAME: 'TEST',
      EXTRA_ORIGINS: 'https://*.googleusercontent.com, null', SERVERS: '[{"name":"oracle","url":"https://o.test"},{"name":"render","url":"https://r.test","wake":true}]' };
    const srv = await startServer({}, env);
    try {
      const base = `http://127.0.0.1:${srv.port}`;
      const s = await (await fetch(`${base}/__servers`)).json();
      out.push(s.servers.length === 2 && s.servers[1].wake === true);
      const p = await fetch(`${base}/__presence`, { headers: { Origin: 'https://abc.googleusercontent.com' } });
      const pj = await p.json();
      out.push(p.headers.get('access-control-allow-origin') === 'https://abc.googleusercontent.com' && pj.server === 'TEST' && Array.isArray(pj.plazas));
      const e = await fetch(`${base}/__build`, { headers: { Origin: 'https://evil.example' } });
      out.push(e.ok && !e.headers.get('access-control-allow-origin'));
      const g = srv.game;
      out.push(g.originOk('null') && g.originOk('https://x.googleusercontent.com') && !g.originOk('https://evil.example') && g.originOk(''));
    } finally { await srv.close(); }
    return { ok: out.every(Boolean), out };
  },

  // the phone's Servers app: only there with several servers; it lists each server, who is on it, its rooms, and "go"
  async phoneApp() {
    const out = [];
    const { installDom } = await import('../ui/phone/dom-shim.js');
    installDom();
    const { createPhone } = await import('../ui/phone/index.js');
    const { createWorldMock } = await import('../ui/phone/mock-client.js');
    const one = createPhone({ client: createWorldMock() });
    out.push(!one.el.querySelectorAll('.ph-app').some((a) => a.dataset.app === 'servers'));
    one.dispose();
    const went = [];
    const seen = [
      { name: 'MAIN', url: '', up: true, here: true, ms: 20, players: 1, plazas: [{ room: 'p1', members: ['ANN'] }], rooms: [] },
      { name: 'ORACLE', url: 'https://o.test', up: true, here: false, ms: 45, players: 2, plazas: [{ room: 'p1', members: ['BOB', 'CAT'] }], rooms: [{ id: 'r9', name: 'RUN IT', members: 2, max: 6 }] },
      { name: 'RENDER', url: 'https://r.test', up: false, wake: true, here: false, players: 0, plazas: [], rooms: [] },
    ];
    const woke = [];
    const phone = createPhone({ client: createWorldMock(), servers: { snapshot: () => seen, refresh: async () => seen, go: (u, r) => went.push([u, r]), wake: (x) => woke.push(x.name), waking: () => null, wakeNote: () => '', stopWake: () => {} } });
    out.push(phone.el.querySelectorAll('.ph-app').some((a) => a.dataset.app === 'servers'));
    phone.open(); phone.show('servers');
    await new Promise((r) => setTimeout(r, 0));
    const heads = phone.el.querySelectorAll('.pk-sec').filter((e) => e.dataset.server).map((e) => `${e.dataset.server}:${e.dataset.state}`);
    const people = phone.el.querySelectorAll('div').filter((e) => e.dataset.people).map((e) => e.dataset.people);
    out.push(heads.join() === 'MAIN:up,ORACLE:up,RENDER:asleep' && people.join('|') === 'ANN|BOB,CAT');
    const go = phone.el.querySelectorAll('.pk-btn').find((b) => (b.dataset.label || '').startsWith('go: RUN IT'));
    go?.click();
    out.push(went.length === 1 && went[0][0] === 'https://o.test' && went[0][1] === 'r9');
    const sum = phone.el.querySelectorAll('div').find((e) => e.dataset.summary);
    out.push(sum?.dataset.summary === '2/3/3');                                       // 2 of 3 up, 3 playing
    const sw = phone.el.querySelectorAll('.pk-btn').map((b) => b.dataset.label || '');
    out.push(sw.includes('switch to oracle') && !sw.includes('switch to main') && !sw.includes('switch to render'));
    phone.el.querySelectorAll('.pk-btn').find((b) => b.dataset.label === 'wake render and join')?.click();
    out.push(woke.join() === 'RENDER');                                                  // asleep: a wake button, nowhere else
    out.push(!sw.some((l) => /^wake (main|oracle)/.test(l)));
    phone.dispose();
    return { ok: out.every(Boolean), out };
  },

  // the wake button's logic: one request starts it, then it is timed until it answers (asleep twice, then up); a server
  // on another build is reported, not joined; stop() ends the wait
  async wakeWait() {
    const out = [];
    let t = 0, calls = 0;
    const now = () => t, sleep = async (ms) => { t += ms; };
    const S = { name: 'RENDER', url: 'https://r.test', wake: true };
    const f = async () => { calls++; if (calls <= 3) throw new Error('asleep'); return { ok: true, json: async () => ({ ws: '/ws', build: 'b1' }) }; };
    const r = await wakeAndWait(S, { fetch: f, now, sleep, build: 'b1', everyMs: 4000 });
    out.push(!!r && r.info.build === 'b1' && !r.wrongBuild && calls === 4 && t === 8000);
    t = 0;
    const other = await wakeAndWait(S, { fetch: async () => ({ ok: true, json: async () => ({ ws: '/ws', build: 'OLD' }) }), now, sleep, build: 'b1' });
    out.push(!!other && other.wrongBuild === true);
    t = 0;
    const never = await wakeAndWait(S, { fetch: async () => { throw new Error('asleep'); }, now, sleep, limitMs: 20000, everyMs: 4000 });
    out.push(never === null && t >= 20000);
    t = 0; let stop = false, n = 0;
    const stopped = await wakeAndWait(S, { fetch: async () => { if (++n === 2) stop = true; throw new Error('asleep'); }, now, sleep, stopped: () => stop });
    out.push(stopped === null && t <= 4000);
    return { ok: out.every(Boolean), out };
  },

  // the offline menu (Esc with no server): PLAY ONLINE - SERVERS lists them, up / asleep / down with players; Enter on one
  // that is up goes there, on one that is not says so; without servers (the offline-by-design file) no such row
  async offlineMenu() {
    const out = [];
    const { createLocalMenu } = await import('../ui/local/menu.js');
    const { SoftCanvas, installSoftDocument } = await import('../ui/net/softcanvas.js');
    const undo = installSoftDocument();                // (the menu's dither makes canvases: a fake document, so the test stands alone)
    try {
    const base = { settings: () => ({}), bindings: () => null, apply: () => {}, saveBindings: () => {} };
    const plain = createLocalMenu(base);
    plain.open(); plain.key('ArrowDown'); plain.key('Enter');
    out.push(plain.screen !== 'servers');
    const seen = [
      { name: 'MAIN', url: 'https://m.test', up: false, wake: false, players: 0 },
      { name: 'PC', url: 'https://pc.test', up: true, ms: 40, players: 3 },
      { name: 'RENDER', url: 'https://r.test', up: false, wake: true, players: 0 },
    ];
    let asks = 0; const went = [];
    let waking = null; const woke = [];
    const menu = createLocalMenu({ ...base, servers: { snapshot: () => seen, refresh: async () => { asks++; return seen; }, go: (u, r) => went.push([u, r]),
      wake: (x) => { woke.push(x.name); waking = { name: x.name, url: x.url, secs: 3 }; }, waking: () => waking, wakeNote: () => '', stopWake: () => { waking = null; } } });
    menu.open();
    await new Promise((r) => setTimeout(r, 0));
    out.push(asks === 0);                                                                // (nobody is asked until someone looks)
    menu.key('ArrowDown'); menu.key('Enter');                                            // RESUME -> PLAY ONLINE - SERVERS
    await new Promise((r) => setTimeout(r, 0));
    out.push(menu.screen === 'servers' && asks === 1);
    const cv = new SoftCanvas(320, 180).record(); menu.draw(cv, 320, 180);
    out.push(cv.log.length > 0);
    menu.key('Enter');                                                                   // MAIN: down -> stays, no go
    out.push(went.length === 0 && menu.screen === 'servers');
    menu.key('ArrowDown'); menu.key('Enter');                                            // PC: up -> go
    out.push(went.length === 1 && went[0][0] === 'https://pc.test');
    menu.key('ArrowDown'); menu.key('Enter');                                            // RENDER: asleep -> wake it, no go yet
    out.push(went.length === 1 && woke.join() === 'RENDER' && !!waking);
    const cv2 = new SoftCanvas(320, 180).record(); menu.draw(cv2, 320, 180);
    menu.key('Enter');                                                                   // Enter again: stop waking
    out.push(waking === null && woke.length === 1);
    menu.key('Escape'); out.push(menu.screen === 'main');
    } finally { undo(); }
    return { ok: out.every(Boolean), out };
  },
};
