// ui/local/nearby.js - "PLAY WITH SOMEONE NEARBY" (docs/anime/PUBLIC.md, "Nearby play"): the screen over the local room
// when the game server is out of reach. It draws the pairing (p2p/pair.js) in the game's pixel kit (ui/net/gfx.js, as
// the local menu): host and show a 6-character code, or type the other device's code; with no code service, the same
// thing by hand - a QR code to scan, or a line to copy and paste. No DOM of its own: the page feeds keys, pasted text and
// mouse positions in game pixels, and gives it copy() and an optional camera scanner.
//
//   const nearby = createNearbyScreen({ pair, copy(text) -> Promise<bool>, scanner, now })
//     scanner (optional): { available() -> bool, start(onText) -> Promise<bool>, stop(), frame(ctx, x, y, w, h) }
//   nearby.isOpen / open() / close()      nearby.key(e) -> true (it takes every key while open)
//   nearby.paste(text)                    nearby.mouse(x, y, kind)    nearby.draw(ctx, W, H)
import { C, TXT, text, tw, rect, frame, fit, dither } from '../net/gfx.js';
import { encodeQR } from '../../p2p/qr.js';
import { codeChar, showCode, CODE_LEN } from '../../p2p/code.js';

const UP = new Set(['ArrowUp', 'KeyW']), DOWN = new Set(['ArrowDown', 'KeyS']);
const OK = new Set(['Enter', 'NumpadEnter', 'Space']);
const CHOICES = [
  { id: 'host', label: 'HOST - SHOW A CODE', hint: 'YOU GET 6 CHARACTERS TO TELL YOUR FRIEND' },
  { id: 'join', label: 'JOIN - TYPE A CODE', hint: 'TYPE THE 6 CHARACTERS ON THE HOST\'S SCREEN' },
  { id: 'hostHand', label: 'HOST WITH NO INTERNET', hint: 'A QR CODE OR A LINE TO COPY, NO CODE SERVICE' },
  { id: 'joinHand', label: 'JOIN WITH NO INTERNET', hint: 'SCAN OR PASTE THE HOST\'S QR / LINE' },
  { id: 'back', label: 'BACK', hint: '' },
];

// (player servers, net-main.js: the same screen invites one more player to a server you host - its own choices and title)
export function createNearbyScreen({ pair, copy = async () => false, scanner = null, now = () => Date.now(), choices: CH = CHOICES, title = 'PLAY WITH SOMEONE NEARBY', foot = 'BOTH DEVICES ON THE SAME WI-FI (OR ONE\'S HOTSPOT)' }) {
  let open = false, sel = 0, note = null, scanning = false, showQr = false;
  const zones = [];
  const say = (s, bad = false) => { note = { s, bad, at: now() }; };
  let qrCache = { text: '', q: null };
  const qrOf = (t) => { if (qrCache.text !== t) { let q = null; try { q = encodeQR(t); } catch { q = null; } qrCache = { text: t, q }; } return qrCache.q; };

  function choose(id) {
    note = null;
    if (id === 'back') { api.close(); return; }
    showQr = false;
    if (id === 'host') pair.host(); else if (id === 'join') pair.join(); else if (id === 'hostHand') pair.hostByHand(); else if (id === 'joinHand') pair.joinByHand();
  }
  const lineOnScreen = () => { const s = pair.state; return s.step === 'manual-answer' ? s.answerText : (s.step === 'manual-offer' || (s.step === 'code' && showQr)) ? s.offerText : ''; };
  async function doCopy() {
    const t = lineOnScreen(); if (!t) return;
    say((await copy(t)) ? 'COPIED - SEND IT TO THE OTHER DEVICE' : 'COULD NOT COPY - USE THE QR CODE', false);
  }
  async function doScan() {
    if (!scanner?.available?.()) { say('NO CAMERA SCANNING IN THIS BROWSER - PASTE INSTEAD', true); return; }
    scanning = true;
    const ok = await scanner.start((t) => { scanning = false; scanner.stop(); api.paste(t); });
    if (!ok) { scanning = false; say('NO CAMERA - PASTE INSTEAD', true); }
  }
  const stopScan = () => { if (scanning) { scanning = false; try { scanner?.stop?.(); } catch { /* (gone) */ } } };

  const api = {
    get isOpen() { return open; },
    get scanning() { return scanning; },
    open() { open = true; sel = 0; note = null; showQr = false; if (pair.state.step !== 'idle') pair.cancel(); },
    /** open straight into one of the choices ('host', 'hostHand' ...) */
    start(id) { api.open(); choose(id); },
    close() { stopScan(); open = false; if (pair.state.step !== 'connected' && pair.state.step !== 'idle') pair.cancel(); },
    paste(t) { if (!open) return false; pair.paste(t); return true; },
    key(e) {
      if (!open) return false;
      const code = e.code, s = pair.state;
      if (e.ctrlKey || e.metaKey) return true;                                   // (Ctrl+V: the page's paste event brings the text)
      if (scanning) { if (code === 'Escape') stopScan(); return true; }
      if (code === 'Escape') { if (s.step === 'idle') api.close(); else { pair.cancel(); note = null; } return true; }
      if (s.step === 'idle') {
        if (UP.has(code)) sel = (sel - 1 + CH.length) % CH.length;
        else if (DOWN.has(code)) sel = (sel + 1) % CH.length;
        else if (OK.has(code)) choose(CH[sel].id);
        return true;
      }
      if (s.step === 'enter') {
        if (code === 'Backspace') pair.erase();
        else if (code === 'Enter' || code === 'NumpadEnter') pair.submit();
        else { const ch = codeChar(e.key); if (ch) pair.type(ch); }
        return true;
      }
      if (s.step === 'error') { if (OK.has(code)) { const r = s.role, hand = s.via === 'hand'; if (r === 'host') (hand ? pair.hostByHand() : pair.host()); else (hand ? pair.joinByHand() : pair.join()); } return true; }
      if (code === 'KeyC') doCopy();
      else if (code === 'KeyS' && (s.step === 'manual-offer' || s.step === 'manual-wait' || (s.step === 'code' && showQr))) doScan();
      else if (code === 'KeyQ' && s.step === 'code') showQr = !showQr;
      return true;
    },
    mouse(x, y, kind) {
      if (!open) return false;
      for (const [zx, zy, zw, zh, fn] of zones) if (x >= zx && y >= zy && x < zx + zw && y < zy + zh) { fn(kind); return true; }
      return true;
    },
    draw(ctx, W, H) {
      if (!open) return;
      zones.length = 0;
      ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0);
      dither(ctx, C.bg, 0.8, 0, 0, W, H);
      const s = pair.state;
      if (scanning) drawScan(ctx, W, H);
      else if (s.step === 'idle') drawChooser(ctx, W, H);
      else if (s.step === 'code' && !showQr) drawCode(ctx, W, H, s);
      else if (s.step === 'enter') drawEnter(ctx, W, H, s);
      else if (s.step === 'manual-offer' || s.step === 'manual-answer' || (s.step === 'code' && showQr)) drawLine(ctx, W, H, s);
      else if (s.step === 'manual-wait') drawWait(ctx, W, H, s);
      else if (s.step === 'error') drawMsg(ctx, W, H, 'NEARBY GAME', s.msg, TXT.red, 'ENTER: TRY AGAIN - ESC: BACK');
      else drawMsg(ctx, W, H, 'NEARBY GAME', busyLine(s), TXT.white, 'ESC: CANCEL');
      const n = note || (s.note ? { s: s.note, bad: true, at: now() } : null);
      if (n && now() - n.at < 5000) text(ctx, fit(n.s, W - 24), Math.floor(W / 2), H - 12, n.bad ? TXT.warn : TXT.green, 'center');
      ctx.restore();
    },
  };

  const dots = () => '.'.repeat(1 + (Math.floor(now() / 400) % 3));
  function busyLine(s) {
    const who = s.peer?.name ? ` ${String(s.peer.name).toUpperCase()}` : '';
    if (s.step === 'making') return `GETTING READY${dots()}`;
    if (s.step === 'looking') return `LOOKING FOR ${showCode(s.code)}${dots()}`;
    if (s.step === 'answering') return `ANSWERING${who}${dots()}`;
    if (s.step === 'connecting') return `CONNECTING TO${who || ' YOUR FRIEND'}${dots()}`;
    return `${dots()}`;
  }
  function panel(ctx, W, H, pw, ph, title, right = 'ESC BACK') {
    pw = Math.min(W - 8, pw); ph = Math.min(H - 8, ph);
    const x = Math.floor((W - pw) / 2), y = Math.max(4, Math.floor((H - ph) / 2));
    frame(ctx, x, y, pw, ph);
    text(ctx, title, x + 8, y + 7, TXT.gold);
    if (right) text(ctx, right, x + pw - 8, y + 7, TXT.faint, 'right');
    return { x, y, pw, ph };
  }
  function drawChooser(ctx, W, H) {
    const rh = 20, { x, y, pw, ph } = panel(ctx, W, H, 272, 30 + CH.length * rh + 14, title, 'ESC CLOSES');
    CH.forEach((c, i) => {
      const ry = y + 24 + i * rh, on = i === sel;
      if (on) rect(ctx, C.sel, x + 3, ry - 2, pw - 6, rh - 2);
      zones.push([x + 3, ry - 2, pw - 6, rh - 2, (kind) => { sel = i; if (kind === 'down') choose(c.id); }]);
      text(ctx, c.label, x + 10, ry + 1, on ? TXT.white : TXT.dim);
      if (c.hint) text(ctx, fit(c.hint, pw - 20), x + 10, ry + 10, on ? TXT.gold : TXT.faint);
    });
    text(ctx, fit(foot, pw - 16), x + 8, y + ph - 12, TXT.faint);
  }
  function bigText(ctx, s, cx, cy, k, pal) {
    // the pixel font at k x: drawn once small, then copied up pixel for pixel
    if (typeof document === 'undefined') { text(ctx, s, cx, cy, pal, 'center'); return; }
    const w = tw(s) + 4, h = 10, c = document.createElement('canvas'); c.width = w; c.height = h;
    const g = c.getContext('2d'); text(g, s, 1, 1, pal);
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(c, 0, 0, w, h, Math.round(cx - (w * k) / 2), Math.round(cy - (h * k) / 2), w * k, h * k);
  }
  function drawCode(ctx, W, H, s) {
    const { x, y, pw, ph } = panel(ctx, W, H, 280, 150, 'HOST A NEARBY GAME', 'ESC CANCEL');
    text(ctx, 'TELL YOUR FRIEND THIS CODE', x + (pw >> 1), y + 26, TXT.dim, 'center');
    rect(ctx, C.ink, x + 20, y + 40, pw - 40, 44);
    bigText(ctx, showCode(s.code), x + (pw >> 1), y + 63, 4, TXT.gold);
    text(ctx, fit('ON THEIR DEVICE: PLAY WITH SOMEONE NEARBY - JOIN', pw - 16), x + (pw >> 1), y + 94, TXT.faint, 'center');
    const left = Math.max(0, Math.ceil((s.expiresAt - now()) / 1000));
    text(ctx, `WAITING${dots()}  EXPIRES IN ${Math.floor(left / 60)}:${String(left % 60).padStart(2, '0')}`, x + (pw >> 1), y + 108, TXT.white, 'center');
    text(ctx, fit('Q: SHOW A QR / LINE INSTEAD', pw - 16), x + (pw >> 1), y + ph - 14, TXT.faint, 'center');
  }
  function drawEnter(ctx, W, H, s) {
    const { x, y, pw, ph } = panel(ctx, W, H, 260, 120, 'JOIN A NEARBY GAME', 'ESC BACK');
    text(ctx, 'TYPE THE CODE ON THE HOST\'S SCREEN', x + (pw >> 1), y + 26, TXT.dim, 'center');
    const bw = 22, gap = 6, total = CODE_LEN * bw + (CODE_LEN - 1) * gap + 8, bx = Math.floor(x + (pw - total) / 2);
    for (let i = 0; i < CODE_LEN; i++) {
      const cx = bx + i * (bw + gap) + (i >= 3 ? 8 : 0), ch = s.typed[i] || '', cur = i === s.typed.length;
      frame(ctx, cx, y + 42, bw, 26, C.ink, cur ? C.gold : C.edge);
      if (ch) bigText(ctx, ch, cx + bw / 2 + 1, y + 56, 2, TXT.white);
      else if (cur && Math.floor(now() / 500) % 2) rect(ctx, C.gold, cx + 7, y + 61, bw - 14, 2);
    }
    if (s.msg) text(ctx, fit(s.msg, pw - 16), x + (pw >> 1), y + 80, TXT.red, 'center');
    text(ctx, fit('ENTER: JOIN - BACKSPACE: FIX - CTRL+V: PASTE', pw - 16), x + (pw >> 1), y + ph - 14, TXT.faint, 'center');
  }
  function drawQr(ctx, q, x, y, m) {
    const n = q.size + 8;
    rect(ctx, '#ffffff', x, y, n * m, n * m);
    for (let yy = 0; yy < q.size; yy++) for (let xx = 0; xx < q.size; xx++) if (q.get(xx, yy)) rect(ctx, '#000000', x + (xx + 4) * m, y + (yy + 4) * m, m, m);
  }
  function drawLine(ctx, W, H, s) {
    const answer = s.step === 'manual-answer', line = answer ? s.answerText : s.offerText, q = qrOf(line);
    // the QR as big as the screen allows (whole pixels per module), the words beside it
    const m = q ? Math.max(1, Math.floor((H - 8) / (q.size + 8))) : 1, qs = q ? (q.size + 8) * m : 0;
    const tx = qs + 12, avail = W - tx - 6;
    if (q) drawQr(ctx, q, 4, Math.floor((H - qs) / 2), m);
    const lines = answer
      ? [['YOUR ANSWER', TXT.gold], ['SHOW IT TO THE HOST:', TXT.dim], ['THEY SCAN THIS QR', TXT.white], ['OR PASTE YOUR LINE', TXT.white], ['', null], ['C: COPY YOUR LINE', TXT.white], ['THE GAME STARTS WHEN', TXT.dim], ['THE HOST HAS IT', TXT.dim], ['', null], ['ESC: CANCEL', TXT.faint]]
      : [['HOST A NEARBY GAME', TXT.gold], ['ON THE OTHER DEVICE:', TXT.dim], ['JOIN WITH NO INTERNET', TXT.white], ['THEN SCAN THIS QR', TXT.white], ['OR PASTE THIS LINE', TXT.white], ['', null], ['C: COPY THE LINE', TXT.white], ['THEN BRING THEIR ANSWER:', TXT.dim], ['CTRL+V: PASTE IT', TXT.white], [scanner?.available?.() ? 'S: SCAN IT' : '', TXT.white], ['', null], ['ESC: CANCEL', TXT.faint]];
    let ly = Math.max(8, Math.floor((H - lines.length * 11) / 2));
    if (avail < 60) ly = 8;
    for (const [t, pal] of lines) { if (t) frameless(ctx, t, avail < 60 ? 8 : tx, ly, pal, avail < 60 ? W - 16 : avail); ly += 11; }
    if (!q) text(ctx, 'NO QR: THE LINE IS TOO LONG - COPY IT', Math.floor(W / 2), H - 24, TXT.warn, 'center');
    zones.push([tx, 0, Math.max(0, avail), H, (kind) => { if (kind === 'down') doCopy(); }]);
  }
  const frameless = (ctx, t, x, y, pal, max) => { rect(ctx, C.ink, x - 2, y - 2, Math.min(max, tw(t)) + 4, 9); text(ctx, fit(t, max), x, y, pal); };
  function drawWait(ctx, W, H) {
    const has = scanner?.available?.();
    const { x, y, pw, ph } = panel(ctx, W, H, 280, 110, 'JOIN WITH NO INTERNET', 'ESC BACK');
    text(ctx, fit('THE HOST CHOOSES HOST WITH NO INTERNET', pw - 16), x + (pw >> 1), y + 26, TXT.dim, 'center');
    text(ctx, 'COPY THEIR LINE, THEN HERE:', x + (pw >> 1), y + 44, TXT.white, 'center');
    text(ctx, 'CTRL+V: PASTE IT', x + (pw >> 1), y + 58, TXT.gold, 'center');
    if (has) text(ctx, 'OR S: SCAN THEIR QR WITH THE CAMERA', x + (pw >> 1), y + 72, TXT.white, 'center');
    text(ctx, fit('BOTH DEVICES ON THE SAME WI-FI', pw - 16), x + (pw >> 1), y + ph - 14, TXT.faint, 'center');
  }
  function drawScan(ctx, W, H) {
    const w = Math.min(W - 16, Math.floor((H - 30) * 4 / 3)), h = Math.floor(w * 3 / 4), x = Math.floor((W - w) / 2), y = 8;
    rect(ctx, C.ink, x - 2, y - 2, w + 4, h + 4);
    try { scanner?.frame?.(ctx, x, y, w, h); } catch { /* (no frame yet) */ }
    text(ctx, `POINT THE CAMERA AT THE QR${dots()} - ESC: STOP`, Math.floor(W / 2), y + h + 8, TXT.white, 'center');
  }
  function drawMsg(ctx, W, H, title, msg, pal, foot) {
    const { x, y, pw, ph } = panel(ctx, W, H, 280, 70, title, '');
    text(ctx, fit(msg || '', pw - 16), x + (pw >> 1), y + 30, pal, 'center');
    text(ctx, fit(foot, pw - 16), x + (pw >> 1), y + ph - 14, TXT.faint, 'center');
  }
  return api;
}
