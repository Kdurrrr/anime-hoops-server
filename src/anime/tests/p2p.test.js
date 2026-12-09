// "Play with someone nearby" (docs/anime/PUBLIC.md "Nearby play"): the short code, the rendezvous (deploy/cloudflare/
// rv-core.js: expiry, single use, rate limits, the secret), the envelope, the QR encoder (checked by an independent
// reader below: format BCH, Reed-Solomon syndromes, the byte segment), and the nearby host (p2p/host.js) with two real
// net clients (net/client.js) over in-memory pipes playing a whole match: every hash equal, no resync.
//   node tools/anime-test.mjs p2p
import { newCode, normalizeCode, codeChar, showCode, ALPHABET } from '../p2p/code.js';
import { pack, unpack, looksLikeEnvelope } from '../p2p/envelope.js';
import { encodeQR, formatBits } from '../p2p/qr.js';
import { readQR } from './qr-read.js';
import { memoryRv, RV } from '../../../deploy/cloudflare/rv-core.js';
import { createNearbyHost } from '../p2p/host.js';
import { pipe } from '../p2p/socket.js';
import { loadRoomAssets, createRoom, inputPolicy, encodeInput } from '../net/room.js';
import { createClient, memoryStorage } from '../net/client.js';

const SDP = 'v=0\r\no=- 4611731400430051336 2 IN IP4 127.0.0.1\r\ns=-\r\nt=0 0\r\na=group:BUNDLE 0\r\nm=application 9 UDP/DTLS/SCTP webrtc-datachannel\r\n'
  + 'a=candidate:1 1 udp 2113937151 0f3b9c1e-2b1d-4a7e-9e55-4c0d8f2a1b6c.local 54321 typ host generation 0 network-cost 999\r\n'.repeat(3)
  + 'a=ice-ufrag:abcd\r\na=ice-pwd:0123456789abcdefghijklmn\r\na=fingerprint:sha-256 ' + Array.from({ length: 32 }, (_, i) => (i * 7 % 256).toString(16).padStart(2, '0').toUpperCase()).join(':') + '\r\na=setup:actpass\r\na=mid:0\r\na=sctp-port:5000\r\n';

// ------------------------------------------------------------------ a match: the host + two clients on pipes, one clock
async function nearbyMatch({ mode = '1v1', matchTicks = 1500, ticks = 2400 } = {}) {
  await loadRoomAssets();
  let clock = 0;
  const now = () => clock;
  const host = createNearbyHost({ createRoom, inputPolicy, build: 'abc123', manual: true, manualRematch: true, now, game: { mode, seed: 1234, difficulty: 'normal', rules: { matchTicks } } });
  const flush = async () => { for (let i = 0; i < 6; i++) await Promise.resolve(); };
  const client = (name) => {
    const { socket, conn } = pipe();
    host.attach(conn, { label: name });
    const c = createClient({ url: 'nearby://test', WebSocket: function () { return socket; }, createRoom, inputPolicy, now, storage: memoryStorage(), name, build: 'abc123', autoReconnect: false,
      setTimeout: () => 0, clearTimeout: () => {} });
    const rec = new Map(), over = [];
    c.on('tick', (tick) => { if (tick % 60 === 0) rec.set(tick, c.replica.hash() >>> 0); });
    c.on('roster', (_, ev) => { if (ev && ev.kind === 'game.over') over.push(ev.tick); });
    c.on('welcome', () => c.join('nearby', { seat: 'auto' }));
    c.connect();
    return { c, rec, over };
  };
  const A = client('HOSTY'), B = client('GUEST');
  const hostHash = new Map();
  let games = 0;
  for (let t = 0; t < ticks; t++) {
    clock += 1000 / 60;
    host.run(1);
    const r = host.room; if (r && (r.tick - 1) % 60 === 0) hostHash.set((r.tick - 1) >>> 0, r.hash() >>> 0);
    games = host.stats.games;
    await flush();
    for (const [k, X] of [[0, A], [1, B]]) {
      const ph = Math.floor((t + k * 45) / 90) % 4;
      if (X.c.state.phase === 'live' && X.c.state.seat >= 0) X.c.setInput(encodeInput({ held: [1, 2, 4, 8][ph] | (t % 300 < 120 ? 16 : 0), pressed: t % 97 === k ? 1 : t % 151 === 3 ? 4 : 0, released: t % 97 === k + 20 ? 1 : 0, mouse: null, pick: null }));
      X.c.update(1 / 60);
    }
    await flush();
  }
  const cmp = (X) => { let same = 0, diff = 0; for (const [tick, h] of X.rec) { if (!hostHash.has(tick)) continue; if (hostHash.get(tick) === h) same++; else diff++; } return { same, diff }; };
  const out = { A: { ...cmp(A), seat: A.c.state.seat, checks: A.c.stats.hashChecks, mism: A.c.stats.hashMismatches, resyncs: A.c.stats.resyncs, over: A.over.length, applied: A.c.stats.applied }, B: { ...cmp(B), seat: B.c.state.seat, checks: B.c.stats.hashChecks, mism: B.c.stats.hashMismatches, resyncs: B.c.stats.resyncs, over: B.over.length, applied: B.c.stats.applied }, games, hostStats: { ...host.stats } };
  A.c.close(); B.c.close(); host.stop();
  return out;
}

export const tests = {
  code() {
    const c = newCode(new Uint8Array([0, 1, 31, 32, 200, 255]));
    const bad = ['', 'ABCDE', 'ABCDEFG', 'ABCDEU', 'ABC!EF'].map(normalizeCode);
    const reads = normalizeCode('o1L-iok') === '01110K' && normalizeCode('k7m 2qx') === 'K7M2QX';
    const chars = codeChar('o') === '0' && codeChar('l') === '1' && codeChar('u') === '' && codeChar('Enter') === '';
    const noAmbiguous = !/[ILOU]/.test(ALPHABET) && ALPHABET.length === 32 && new Set(ALPHABET).size === 32;
    return { ok: c === '01Z08Z' && reads && chars && noAmbiguous && bad.every((x) => x === '') && showCode('K7M2QX') === 'K7M 2QX', c, bad };
  },

  async envelope() {
    const t = await pack({ k: 'o', sdp: SDP, sp: 'abc123', name: 'ME', mode: '1v1' });
    const o = await unpack(t, 'o');
    let wrongKind = null, junk = null, tampered = null;
    try { await unpack(t, 'a'); } catch (e) { wrongKind = e.message; }
    try { await unpack('AH1.!!!!', 'o'); } catch (e) { junk = e.message; }
    try { await unpack(t.slice(0, -6) + 'AAAAAA', 'o'); } catch (e) { tampered = e.message; }
    return { ok: o.sdp === SDP && o.sp === 'abc123' && o.k === 'o' && !!wrongKind && !!junk && !!tampered && looksLikeEnvelope(` ${t}\n`) && !looksLikeEnvelope('hello'), chars: t.length, raw: SDP.length, wrongKind, junk, tampered };
  },

  async qr() {
    const t = await pack({ k: 'o', sdp: SDP, sp: 'abc123' });
    const cases = ['HELLO WORLD', 'https://example.com/?a=1', t, 'x'.repeat(1200), 'é€ unicode ok'];
    const res = [];
    for (const s of cases) {
      const q = encodeQR(s);
      const r = readQR(q.get, q.size);
      res.push({ ver: q.version, ecl: q.ecl, mask: q.mask, same: r.text === s });
    }
    // every version and level reads back (a short text, forced up to each version by its length)
    let versions = 0;
    for (const len of [1, 30, 100, 250, 400, 700, 1000, 1400, 1900, 2400, 2900]) { const q = encodeQR('z'.repeat(len)); if (readQR(q.get, q.size).text.length === len) versions++; }
    let tooBig = false; try { encodeQR('z'.repeat(3000)); } catch { tooBig = true; }
    // the format word table: level M mask 0 is the bare mask pattern 0x5412 (the standard's own example)
    const fmt = formatBits({ bits: 0 }, 0) === 0x5412;
    return { ok: res.every((x) => x.same) && versions === 11 && tooBig && fmt, res, versions };
  },

  async rendezvous() {
    let clock = 1e6;
    const rv = memoryRv({ now: () => clock });
    const offer = await pack({ k: 'o', sdp: SDP, sp: 'abc123' }), answer = await pack({ k: 'a', sdp: SDP, sp: 'abc123' });
    const req = (method, path, body) => new Request('https://x.test' + path, method === 'GET' ? undefined : { method, body, headers: { 'Content-Type': 'text/plain' } });
    const call = async (method, path, body, ip = '1.2.3.4') => { const r = await rv.handle(req(method, path, body), { ip }); return { s: r.status, t: await r.text() }; };
    const made = await call('POST', '/rv/new', offer);
    const { code, secret } = JSON.parse(made.t);
    const lower = code.toLowerCase().replace('0', 'o');            // typed sloppily: still the code
    const read = await call('GET', `/rv/${lower}`);
    const early = await call('POST', `/rv/${code}/poll`, secret);
    const wrong = await call('POST', `/rv/${code}/poll`, 'x'.repeat(24));
    const ans = await call('POST', `/rv/${code}/answer`, answer);
    const again = await call('POST', `/rv/${code}/answer`, answer);   // single use: a second answer is refused
    const readAfter = await call('GET', `/rv/${code}`);                // ... and nobody else can read the offer now
    const got = await call('POST', `/rv/${code}/poll`, secret);
    const gone = await call('POST', `/rv/${code}/poll`, secret);       // the code is gone for good
    const reuse = await call('POST', `/rv/${code}/answer`, answer);
    // expiry: a code nobody answered is gone after 3 minutes, whatever is asked
    const m2 = JSON.parse((await call('POST', '/rv/new', offer)).t);
    clock += RV.TTL_MS - 1000;
    const before = await call('GET', `/rv/${m2.code}`);
    clock += 2000;
    const after = await call('GET', `/rv/${m2.code}`), lateAns = await call('POST', `/rv/${m2.code}/answer`, answer), latePoll = await call('POST', `/rv/${m2.code}/poll`, m2.secret);
    // cancel
    const m3 = JSON.parse((await call('POST', '/rv/new', offer)).t);
    const cancel = await call('POST', `/rv/${m3.code}/cancel`, m3.secret), afterCancel = await call('GET', `/rv/${m3.code}`);
    // garbage and limits
    const notOffer = await call('POST', '/rv/new', 'hello');
    const big = await call('POST', '/rv/new', 'AH1.' + 'A'.repeat(RV.MAX_BODY + 10));
    const badCode = await call('GET', '/rv/ABCDEU');
    const getNew = await call('GET', '/rv/new');
    const hello = await call('GET', '/rv/hello');
    let n429 = 0; for (let i = 0; i < 14; i++) if ((await call('POST', '/rv/new', offer, '9.9.9.9')).s === 429) n429++;
    let look429 = 0; for (let i = 0; i < 45; i++) if ((await call('GET', '/rv/ZZZZZZ', undefined, '8.8.8.8')).s === 429) look429++;
    const otherIp = (await call('POST', '/rv/new', offer, '7.7.7.7')).s;
    clock += RV.WINDOW_MS;
    const nextMinute = (await call('POST', '/rv/new', offer, '9.9.9.9')).s;
    const r = { made: made.s, len: code.length, read: read.s === 200 && read.t === offer, early: early.s, wrong: wrong.s, ans: ans.s, again: again.s, readAfter: readAfter.s, got: got.s === 200 && got.t === answer, gone: gone.s, reuse: reuse.s,
      before: before.s, after: after.s, lateAns: lateAns.s, latePoll: latePoll.s, cancel: cancel.s, afterCancel: afterCancel.s, notOffer: notOffer.s, big: big.s, badCode: badCode.s, getNew: getNew.s, hello: hello.s === 200 && hello.t === 'ok', n429, look429, otherIp, nextMinute };
    const ok = r.made === 200 && r.len === 6 && r.read && r.early === 204 && r.wrong === 403 && r.ans === 200 && r.again === 409 && r.readAfter === 404 && r.got && r.gone === 404 && r.reuse === 404
      && r.before === 200 && r.after === 404 && r.lateAns === 404 && r.latePoll === 404 && r.cancel === 204 && r.afterCancel === 404 && r.notOffer === 400 && r.big === 400 && r.badCode === 404 && r.getNew === 405 && r.hello
      && r.n429 === 4 && r.look429 === 5 && r.otherIp === 200 && r.nextMinute === 200 && rv.boxes.get(code) && !(await rv.boxes.get(code).read());
    return { ok, ...r };
  },

  async nearbyMatch() {
    const r = await nearbyMatch({ mode: '1v1', matchTicks: 1500, ticks: 2400 });
    const ok = r.A.seat >= 0 && r.B.seat >= 0 && r.A.seat !== r.B.seat && r.A.mism === 0 && r.B.mism === 0 && r.A.resyncs === 0 && r.B.resyncs === 0
      && r.A.diff === 0 && r.B.diff === 0 && r.A.same >= 20 && r.B.same >= 20 && r.A.checks >= 35 && r.B.checks >= 35 && r.A.over >= 1 && r.B.over >= 1 && r.games >= 2 && r.hostStats.invalid === 0;
    return { ok, ...r };
  },
};
