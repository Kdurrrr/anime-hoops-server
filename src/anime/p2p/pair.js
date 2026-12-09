// Pairing two nearby devices (docs/anime/PUBLIC.md, "Nearby play"): the steps between "PLAY WITH SOMEONE NEARBY" and an
// open data channel, as a small state machine the screen (ui/local/nearby.js) draws and the page drives. No drawing
// and no DOM here: the network (fetch to the rendezvous), WebRTC (p2p/rtc.js) and the clock are what it touches.
//
//   By code (the rendezvous /rv answers):
//     host:  making -> code (show "K7M 2QX", wait for the answer) -> connecting -> connected
//     guest: enter (type the 6 characters) -> looking -> answering -> connecting -> connected
//   By hand (no rendezvous: offline, or it refused): the same descriptions as text / a QR code
//     host:  making -> manual-offer (show the line + QR, wait for the guest's answer pasted or scanned) -> connecting
//     guest: manual-wait (paste or scan the host's line) -> answering -> manual-answer (show the answer for the host;
//            the channel opens when the host has it) -> connected
//   Any step can end in 'error' { msg } (ENTER: try again) or be cancelled (ESC).
//
//   const pair = createPairing({ base, fetch, simprint, me, mode, onConnected })
//     base: the rendezvous origin ('' = this page's), me(): { name, kit }, mode(): '1v1' | ..., simprint(): string
//     onConnected({ role: 'host' | 'guest', pc, dc, peer: { name, kit, mode } })
//   pair.state  { step, role, code, offerText, answerText, typed, msg, expiresAt, via: 'code' | 'hand', online }
//   pair.host() pair.join() pair.joinByHand() pair.hostByHand() pair.type(ch) pair.erase() pair.submit()
//   pair.paste(text) pair.cancel()

import { normalizeCode, CODE_LEN } from './code.js';
import { pack, unpack, looksLikeEnvelope } from './envelope.js';
import { makeOffer, makeAnswer, opened, rtcAvailable } from './rtc.js';

const MSG = {
  noCode: 'NO GAME WITH THAT CODE - CHECK IT, OR IT EXPIRED',
  slow: 'TOO MANY TRIES - WAIT A MINUTE',
  taken: 'SOMEONE ELSE JOINED THAT GAME',
  version: 'YOUR GAMES ARE DIFFERENT VERSIONS - GET THE SAME ONE',
  connect: 'COULD NOT CONNECT - ARE YOU ON THE SAME WI-FI?',
  expired: 'THE CODE EXPIRED - ENTER: A NEW ONE',
  noRtc: 'THIS BROWSER CANNOT PLAY NEARBY (NO WEBRTC)',
  notLine: 'THAT IS NOT A GAME LINE',
  wrongLine: 'THAT LINE IS FROM THE WRONG SIDE',
  noService: 'COULD NOT GET A CODE - CHECK YOUR INTERNET',
};

export function createPairing(o) {
  const F = o.fetch || ((...a) => fetch(...a));
  const base = (o.base || '').replace(/\/+$/, '');
  let st = fresh(), rtc = null, gen = 0, pollTimer = null;
  function fresh() { return { step: 'idle', role: null, code: '', secret: '', offerText: '', answerText: '', typed: '', msg: '', note: '', expiresAt: 0, via: null, online: false, peer: null }; }
  const set = (patch) => { Object.assign(st, patch); o.onChange?.(st); };
  const live = (g) => g === gen;
  const stopPoll = () => { if (pollTimer) clearTimeout(pollTimer); pollTimer = null; };
  function closeRtc() { stopPoll(); if (rtc) { try { rtc.close(); } catch { /* (gone) */ } } rtc = null; }
  const fail = (g, msg) => { if (!live(g)) return; closeRtc(); set({ step: 'error', msg }); };

  async function rv(path, init = {}, ms = 5000) {
    const ac = typeof AbortController === 'function' ? new AbortController() : null;
    const t = ac ? setTimeout(() => ac.abort(), ms) : null;
    try {
      const r = await F(`${base}/rv/${path}`, { cache: 'no-store', ...init, ...(ac ? { signal: ac.signal } : {}), ...(init.body !== undefined ? { method: 'POST', headers: { 'Content-Type': 'text/plain' } } : {}) });
      return { status: r.status, text: await r.text() };
    } catch { return { status: 0, text: '' }; } finally { if (t) clearTimeout(t); }
  }
  // (a slow phone, a busy network: a few tries with time to spare before giving up on a code - the code is the way
  // people pair, so it is never swapped for the QR behind their back; the QR is its own choice on the menu)
  const reachable = async () => { for (let i = 0; i < 2; i++) if ((await rv('hello', {}, 8000)).status === 200) return true; return false; };
  async function rvTry(path, init, tries = 3, ms = 10000) {
    let r = { status: 0, text: '' };
    for (let i = 0; i < tries; i++) { r = await rv(path, init, ms); if (r.status !== 0 && r.status < 500) return r; }
    return r;
  }

  // ---------------------------------------------------------------- the host
  async function host(byHand = false) {
    const g = ++gen; closeRtc();
    st = fresh(); set({ step: 'making', role: 'host', via: byHand ? 'hand' : 'code' });
    if (!rtcAvailable()) return fail(g, MSG.noRtc);
    const online = byHand ? false : await reachable();
    if (!live(g)) return;
    let off;
    try { off = await makeOffer({ online }); } catch { return fail(g, MSG.connect); }
    if (!live(g)) { off.close(); return; }
    rtc = off;
    const me = o.me?.() || {};
    const offerText = await pack({ k: 'o', sdp: off.sdp, sp: o.simprint(), name: me.name || '', mode: o.mode?.() || '1v1' });
    if (!live(g)) return;
    set({ offerText, online });
    // the channel opens when the guest's answer has been accepted (either way)
    opened(off.pc, off.dc, 10 * 60000).then(() => { if (live(g)) done(g, 'host', off.pc, off.dc); }, () => { if (live(g) && st.step === 'connecting') fail(g, MSG.connect); });
    if (!byHand && !online) return fail(g, MSG.noService);
    if (online) {
      const r = await rvTry('new', { body: offerText });
      if (!live(g)) return;
      if (r.status === 200) {
        let j = null; try { j = JSON.parse(r.text); } catch { j = null; }
        if (j && j.code) { set({ step: 'code', code: j.code, secret: j.secret, expiresAt: Date.now() + (j.ttl || 180000), via: 'code' }); poll(g, j.pollMs || 1500); return; }
      }
      return fail(g, r.status === 429 ? MSG.slow : MSG.noService);
    }
    set({ step: 'manual-offer', via: 'hand' });
  }
  function poll(g, ms) {
    pollTimer = setTimeout(async () => {
      pollTimer = null;
      if (!live(g) || st.step !== 'code') return;
      const r = await rv(`${st.code}/poll`, { body: st.secret });
      if (!live(g) || st.step !== 'code') return;
      if (r.status === 200 && looksLikeEnvelope(r.text)) return takeAnswer(g, r.text);
      if (r.status === 404 || Date.now() > st.expiresAt) return fail(g, MSG.expired);
      poll(g, ms);
    }, ms);
  }
  async function takeAnswer(g, text) {
    let a;
    try { a = await unpack(text, 'a'); } catch (e) { if (live(g)) set({ note: /wrong side|host code/.test(e.message) ? MSG.wrongLine : MSG.notLine }); return; }
    if (!live(g)) return;
    if (a.sp !== o.simprint()) return fail(g, MSG.version);
    set({ step: 'connecting', peer: { name: a.name || '', kit: a.kit || null }, note: '' });
    try { await rtc.accept(a.sdp); } catch { return fail(g, MSG.connect); }
    setTimeout(() => { if (live(g) && st.step === 'connecting') fail(g, MSG.connect); }, 20000);
  }

  // ---------------------------------------------------------------- the guest
  function join() { ++gen; closeRtc(); st = fresh(); set({ step: 'enter', role: 'guest', via: 'code' }); }
  function joinByHand() { ++gen; closeRtc(); st = fresh(); set({ step: 'manual-wait', role: 'guest', via: 'hand' }); }
  async function lookUp(g, code) {
    set({ step: 'looking', code });
    const r = await rvTry(code, {});
    if (!live(g)) return;
    if (r.status === 200) return answer(g, r.text, true);
    if (r.status === 404) return set({ step: 'enter', msg: MSG.noCode, typed: '' });
    if (r.status === 429) return set({ step: 'enter', msg: MSG.slow });
    // (no code service in reach: say so and let them try again - not a silent switch to the QR)
    return set({ step: 'enter', msg: MSG.noService });
  }
  async function answer(g, offerText, online) {
    if (!rtcAvailable()) return fail(g, MSG.noRtc);
    let off;
    try { off = await unpack(offerText, 'o'); } catch (e) { if (st.via === 'code') return fail(g, MSG.notLine); return set({ note: /wrong side|answer/.test(e.message) ? MSG.wrongLine : MSG.notLine }); }
    if (!live(g)) return;
    if (off.sp !== o.simprint()) return fail(g, MSG.version);
    set({ step: 'answering', peer: { name: off.name || '', mode: off.mode || '1v1' }, note: '' });
    let ans;
    try { ans = await makeAnswer(off.sdp, { online }); } catch { return fail(g, MSG.connect); }
    if (!live(g)) { ans.close(); return; }
    rtc = ans;
    const me = o.me?.() || {};
    const answerText = await pack({ k: 'a', sdp: ans.sdp, sp: o.simprint(), name: me.name || '', kit: me.kit || null });
    if (!live(g)) return;
    set({ answerText, online });
    ans.channel.then((dc) => opened(ans.pc, dc, 10 * 60000)).then((dc) => { if (live(g)) done(g, 'guest', ans.pc, dc); }, () => { if (live(g)) fail(g, MSG.connect); });
    if (st.via === 'code') {
      const r = await rv(`${st.code}/answer`, { body: answerText });
      if (!live(g)) return;
      if (r.status === 200) { set({ step: 'connecting' }); setTimeout(() => { if (live(g) && st.step === 'connecting') fail(g, MSG.connect); }, 25000); return; }
      if (r.status === 409) return fail(g, MSG.taken);
      if (r.status === 404) return fail(g, MSG.noCode);
      // (the rendezvous went away between the two calls: show the answer for the host to scan or paste)
    }
    set({ step: 'manual-answer', via: 'hand' });
  }

  function done(g, role, pc, dc) {
    if (!live(g)) return;
    stopPoll();
    const peer = st.peer || {};
    rtc = null;                                 // (the connection is the game's now: cancel() no longer closes it)
    set({ step: 'connected' });
    o.onConnected?.({ role, pc, dc, peer: { name: peer.name || '', kit: peer.kit || null, mode: peer.mode || null } });
  }

  const api = {
    get state() { return st; },
    host: () => host(false),
    hostByHand: () => host(true),
    join, joinByHand,
    /** a character typed into the code (code.js codeChar already applied) */
    type(ch) { if (st.step !== 'enter' || !ch || st.typed.length >= CODE_LEN) return; set({ typed: st.typed + ch, msg: '' }); if (st.typed.length === CODE_LEN) api.submit(); },
    erase() { if (st.step === 'enter') set({ typed: st.typed.slice(0, -1), msg: '' }); },
    submit() { if (st.step !== 'enter') return; const c = normalizeCode(st.typed); if (!c) return set({ msg: 'TYPE ALL 6 CHARACTERS' }); lookUp(gen, c); },
    /** Text pasted or scanned: the host's line (guest) or the guest's answer (host). A line that is clearly an envelope
     *  also works on the code screen (someone pasted instead of typing). */
    paste(text) {
      const t = String(text || '').trim();
      if (st.role === 'host' && (st.step === 'manual-offer' || st.step === 'code')) { if (!looksLikeEnvelope(t)) return set({ note: MSG.notLine }); return takeAnswer(gen, t); }
      if (st.role === 'guest' && (st.step === 'manual-wait' || st.step === 'enter')) {
        if (!looksLikeEnvelope(t)) { const c = normalizeCode(t); if (c && st.step === 'enter') { set({ typed: c }); return api.submit(); } return set({ note: MSG.notLine }); }
        set({ via: 'hand' });
        return reachable().then((online) => answer(gen, t, online));
      }
    },
    /** ESC: everything stops, the connection being made is closed, the code (if any) is withdrawn. */
    cancel() {
      const g = ++gen, code = st.code, secret = st.secret, wasHost = st.role === 'host' && st.step === 'code';
      closeRtc(); st = fresh(); set({});
      if (wasHost && code && secret) rv(`${code}/cancel`, { body: secret }).catch(() => {});
      return g;
    },
  };
  return api;
}
