// ui/net/browser.js - the server browser / lobby (directive 09 s.5): the server's name and your ping, the room list
// (sorted, scrolling), QUICK JOIN, CREATE ROOM, join as a player or watch. Keyboard first, mouse as well.
//   Up/Down (W/S)  pick a room      PageUp/PageDown  a page      Enter  join as a player      E  watch
//   Q  quick join   C  create a room   R  refresh   L  leave the room you are in   Esc  close
//   create form: Up/Down field, Left/Right change, type the name, Enter create, Esc cancel
//   (free seats: the AI plays them, or they stay open and the room waits for players - the default for a 1v1)
import { C, TXT, text, tw, fit, rect, frame, bitmap, GLYPH, bars, button, Zones, clean, plainReject } from './gfx.js';

export const MODES = ['1v1', '2v2', '3v3', '5v5'];
const NF = 5;                                     // fields of the create form: mode, name, AI level, free seats, visible
export const DIFFS = ['easy', 'normal', 'hard'];
const ROW = 13;

const num = (v, d = 0) => (Number.isFinite(+v) ? +v : d);
export function clock(v) {
  if (typeof v === 'string') return clean(v, 6, '--');
  if (!Number.isFinite(v)) return '--';
  const s = Math.max(0, Math.round(v)); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}
export function scoreOf(s) {
  if (Array.isArray(s) && s.length >= 2) return [num(s[0]) | 0, num(s[1]) | 0];
  if (s && typeof s === 'object') { const a = s.home ?? s.a ?? s[0], b = s.away ?? s.b ?? s[1]; if (a != null && b != null) return [num(a) | 0, num(b) | 0]; }
  return null;
}
// one roomList entry, cleaned for drawing (the id stays raw: it is what we send back)
export function normRoom(r) {
  const seats = r?.seats || {}, max = Math.max(1, num(r?.max, 12)), members = Math.max(0, num(r?.members));
  const state = String(r?.state || '').toLowerCase();
  return {
    id: String(r?.id ?? ''), name: clean(r?.name, 16, 'ROOM'), mode: clean(r?.mode, 3, '--'), state, members, max, spectators: Math.max(0, num(r?.spectators)),
    ai: Math.max(0, num(seats.ai)), vacant: Math.max(0, num(seats.vacant)), human: Math.max(0, num(seats.human)), recovery: Math.max(0, num(seats.recovery)),
    score: scoreOf(r?.score), clock: r?.clock, tickMs: Number.isFinite(r?.tickMs) ? r.tickMs : null, pub: r?.public !== false, full: members >= max, waiting: !!r?.waiting,
  };
}
export function sortRooms(list) {
  const key = (r) => [r.state === 'over' || r.state === 'ended' ? 1 : 0, r.full ? 1 : 0, r.ai + r.vacant > 0 ? 0 : 1, -r.human, r.name];
  return list.slice().sort((a, b) => { const A = key(a), B = key(b); for (let i = 0; i < 5; i++) { if (A[i] < B[i]) return -1; if (A[i] > B[i]) return 1; } return a.id < b.id ? -1 : a.id > b.id ? 1 : 0; });
}

export function createBrowser(env) {
  const zones = new Zones();
  const S = { sel: 0, top: 0, rows: 8, form: null, lastClick: { id: '', t: -9 }, list: [], hot: null };

  const rooms = () => { S.list = sortRooms((env.client.state.rooms || []).slice(0, 200).map(normRoom)); return S.list; };
  const cur = () => { rooms(); return S.list[Math.min(S.sel, S.list.length - 1)] || null; };
  function clampSel() { rooms(); const n = S.list.length; S.sel = n ? Math.max(0, Math.min(n - 1, S.sel)) : 0; if (S.sel < S.top) S.top = S.sel; if (S.sel >= S.top + S.rows) S.top = S.sel - S.rows + 1; S.top = Math.max(0, Math.min(Math.max(0, n - S.rows), S.top)); }

  // ---------------------------------------------------------------- actions (each is one client call)
  const act = {
    quick() { env.client.join('*', { seat: 'auto' }); env.busy('JOINING THE BEST ROOM...'); },
    join() { const r = cur(); if (!r) return; env.client.join(r.id, { seat: 'auto' }); env.busy(`JOINING ${r.name}...`); },
    watch() { const r = cur(); if (!r) return; env.client.spectate(r.id, { light: false }); env.busy(`WATCHING ${r.name}...`); },
    refresh() { env.client.list(); env.status('REFRESHING...', 'dim'); },
    create() {
      S.form = { field: 0, mode: MODES.indexOf('3v3'), name: '', diff: 1, pub: true, open: false };
    },
    submit() {
      const f = S.form; if (!f) return;
      const o = { mode: MODES[f.mode], difficulty: DIFFS[f.diff], public: f.pub, seat: 'auto', ai: f.open ? 'open' : 'fill' };
      if (f.name.trim()) o.name = f.name.trim();
      env.client.create(o); S.form = null; env.busy('CREATING YOUR ROOM...');
    },
    leave() {
      if (!inRoom()) return env.status('YOU ARE NOT IN A ROOM', 'dim');
      env.client.leave(); env.status('YOU LEFT THE ROOM', 'dim');
    },
    close() { env.close(); },
  };
  const inRoom = () => !!env.client.state.room;

  function open() { S.form = null; env.client.list(); clampSel(); }

  // ---------------------------------------------------------------- keys
  const TYPE = (code) => (/^Key[A-Z]$/.test(code) ? code[3] : /^Digit\d$/.test(code) ? code[5] : /^Numpad\d$/.test(code) ? code[6] : code === 'Space' ? ' ' : code === 'Minus' || code === 'NumpadSubtract' ? '-' : null);
  function formKey(code) {
    const f = S.form;
    if (code === 'Escape') { S.form = null; return true; }
    if (code === 'Enter' || code === 'NumpadEnter') { act.submit(); return true; }
    if (code === 'ArrowUp') { f.field = (f.field + NF - 1) % NF; return true; }
    if (code === 'ArrowDown' || code === 'Tab') { f.field = (f.field + 1) % NF; return true; }
    const d = code === 'ArrowLeft' ? -1 : code === 'ArrowRight' ? 1 : 0;
    if (d) {
      if (f.field === 0) { f.mode = (f.mode + d + MODES.length) % MODES.length; f.open = MODES[f.mode] === '1v1'; }   // (a 1v1 waits for the other player unless you say otherwise)
      else if (f.field === 2) f.diff = (f.diff + d + DIFFS.length) % DIFFS.length;
      else if (f.field === 3) f.open = !f.open;
      else if (f.field === 4) f.pub = !f.pub;
      return true;
    }
    if (f.field === 1) {
      if (code === 'Backspace') { f.name = f.name.slice(0, -1); return true; }
      const ch = TYPE(code);
      if (ch != null) { if (f.name.length < 16 && !(ch === ' ' && !f.name)) f.name += ch; return true; }
    } else {
      if (code === 'KeyW') { f.field = (f.field + NF - 1) % NF; return true; }
      if (code === 'KeyS') { f.field = (f.field + 1) % NF; return true; }
      if (code === 'KeyA' || code === 'KeyD') return formKey(code === 'KeyA' ? 'ArrowLeft' : 'ArrowRight');
    }
    return true;                                  // a modal form swallows every key
  }
  function key(code) {
    if (S.form) return formKey(code);
    const pg = Math.max(1, S.rows - 1);
    switch (code) {
      case 'ArrowUp': case 'KeyW': S.sel--; break;
      case 'ArrowDown': case 'KeyS': S.sel++; break;
      case 'PageUp': S.sel -= pg; break;
      case 'PageDown': S.sel += pg; break;
      case 'Home': S.sel = 0; break;
      case 'End': S.sel = 1e9; break;
      case 'Enter': case 'NumpadEnter': act.join(); return true;
      case 'KeyE': act.watch(); return true;
      case 'KeyQ': act.quick(); return true;
      case 'KeyC': act.create(); return true;
      case 'KeyR': act.refresh(); return true;
      case 'KeyL': act.leave(); return true;
      case 'Escape': case 'F2': act.close(); return true;
      default: return true;                       // a full-screen screen swallows every key
    }
    clampSel(); return true;
  }

  // ---------------------------------------------------------------- mouse
  function mouse(x, y, kind, dy = 0) {
    if (kind === 'wheel') { const n = S.list.length; S.top = Math.max(0, Math.min(Math.max(0, n - S.rows), S.top + (dy > 0 ? 3 : -3))); return true; }
    const z = zones.at(x, y);
    if (kind === 'move') { S.hot = z ? z.id + (z.data ?? '') : null; if (z && z.id === 'row') S.sel = z.data; return true; }
    if (kind !== 'down') return true;
    if (!z) return true;
    if (z.id === 'row') {
      S.sel = z.data; const r = cur();
      const dbl = r && S.lastClick.id === r.id && env.t - S.lastClick.t < 0.45;
      S.lastClick = { id: r?.id || '', t: env.t };
      if (dbl) act.join();
      return true;
    }
    if (z.id === 'f') { S.form.field = z.data; return true; }
    if (z.id === 'fl' || z.id === 'fr') return formKey(z.id === 'fl' ? 'ArrowLeft' : 'ArrowRight') || true;
    const fn = { quick: act.quick, join: act.join, watch: act.watch, create: act.create, refresh: act.refresh, leave: act.leave, close: act.close, submit: act.submit, cancel: () => { S.form = null; } }[z.id];
    if (fn) { if (z.id !== 'cancel' && z.id !== 'submit' && S.form) return true; fn(); }
    return true;
  }

  // ---------------------------------------------------------------- drawing
  // the columns, by priority: a narrow window drops the right-most first
  const COLS = [
    { id: 'mode', head: 'MODE', w: 24 }, { id: 'state', head: 'STATE', w: 36 }, { id: 'players', head: 'PLAYERS', w: 44 }, { id: 'ai', head: 'AI', w: 20 },
    { id: 'watch', head: 'WATCH', w: 32, opt: 3 }, { id: 'score', head: 'SCORE', w: 40, opt: 2 }, { id: 'clock', head: 'CLOCK', w: 32, opt: 1 }, { id: 'tick', head: 'TICK', w: 36, opt: 0 },
  ];
  function draw(ctx, W, H) {
    zones.clear();
    const st = env.client.state, list = rooms();
    rect(ctx, C.bg, 0, 0, W, H);
    const m = 5, px = m, py = m, pw = W - 2 * m, ph = H - 2 * m, pad = 8, ix = px + pad, iw = pw - 2 * pad;
    frame(ctx, px, py, pw, ph, C.panel, C.edge);

    // header: the server and the link
    const online = ['lobby', 'joining', 'catchup', 'live'].includes(st.phase);
    text(ctx, clean(st.server?.name, 24, 'SERVER'), ix, py + 7, TXT.gold);
    text(ctx, online ? `${list.length} ${list.length === 1 ? 'ROOM' : 'ROOMS'}` : st.phase === 'connecting' ? 'CONNECTING...' : 'NOT CONNECTED', ix, py + 18, online ? TXT.faint : TXT.warn);
    const rtt = Math.round(num(st.rtt)), q = !online ? 0 : rtt < 50 ? 4 : rtt < 90 ? 3 : rtt < 150 ? 2 : rtt < 250 ? 1 : 0;
    const qc = q >= 3 ? C.green : q === 2 ? C.warn : C.red, label = online ? `${rtt} MS` : '-- MS';
    const lw = tw(label); text(ctx, label, ix + iw, py + 7, online ? (q >= 3 ? TXT.green : q === 2 ? TXT.warn : TXT.red) : TXT.faint, 'right');
    bars(ctx, ix + iw - lw - 20, py + 6, q, qc);
    text(ctx, 'PING', ix + iw, py + 18, TXT.faint, 'right');
    rect(ctx, C.edge, ix, py + 28, iw, 1);

    // the columns that fit
    let cols = COLS.slice(); const nameMin = 64;
    const used = () => cols.reduce((a, c) => a + c.w + 6, 0);
    while (iw - used() - 6 < nameMin && cols.some((c) => c.opt != null)) { const lo = cols.filter((c) => c.opt != null).sort((a, b) => a.opt - b.opt)[0]; cols = cols.filter((c) => c !== lo); }
    const nameW = iw - used() - 6 - 8;               // (8 = the selection bar)
    let cx = ix + 8 + nameW + 6; const at = { name: ix + 8 };
    for (const c of cols) { at[c.id] = cx; cx += c.w + 6; }
    const hy = py + 33;
    text(ctx, 'ROOM', at.name, hy, TXT.faint);
    for (const c of cols) text(ctx, c.head, at[c.id], hy, TXT.faint);

    // the list
    const ly = py + 44, fy = py + ph - 20, listH = fy - 18 - ly;
    S.rows = Math.max(1, Math.floor(listH / ROW)); clampSel();
    if (!list.length) {
      const cy = ly + Math.floor(listH / 2) - 14;
      text(ctx, online ? 'NO ROOMS YET' : st.phase === 'connecting' ? 'CONNECTING TO THE SERVER' : 'CANNOT REACH THE SERVER', px + Math.floor(pw / 2), cy, online ? TXT.white : TXT.warn, 'center');
      text(ctx, online ? 'PRESS C TO CREATE ONE OR Q TO QUICK JOIN' : 'THE GAME WILL KEEP TRYING - PRESS R TO RETRY', px + Math.floor(pw / 2), cy + 12, TXT.faint, 'center');
    }
    for (let i = 0; i < S.rows; i++) {
      const k = S.top + i, r = list[k]; if (!r) break;
      const y = ly + i * ROW, on = k === S.sel;
      if (on) { rect(ctx, C.sel, ix, y, iw - 5, ROW - 1); rect(ctx, C.gold, ix, y, 2, ROW - 1); }
      else if (i % 2) rect(ctx, '#1d1a38', ix, y, iw - 5, ROW - 1);
      zones.add(ix, y, iw - 5, ROW - 1, 'row', k);
      const ty = y + 3, dim = r.full, nm = r.pub ? r.name : r.name;
      text(ctx, fit(nm, nameW), at.name, ty, dim ? TXT.faint : on ? TXT.white : TXT.dim);
      const cell = (id, s, pal) => { if (at[id] != null) text(ctx, s, at[id], ty, pal); };
      const live = r.state === 'live' || r.state === 'playing', over = r.state === 'over' || r.state === 'ended';
      cell('mode', r.mode, TXT.white);
      cell('state', r.waiting && !over ? 'WAITS' : live ? 'LIVE' : over ? 'OVER' : r.state ? clean(r.state, 6, 'OPEN') : 'OPEN', r.waiting && !over ? TXT.gold : live ? TXT.green : over ? TXT.faint : TXT.white);
      cell('players', `${r.members}/${r.max}`, r.full ? TXT.red : TXT.white);
      cell('ai', String(r.ai + r.vacant), r.ai + r.vacant ? TXT.gold : TXT.faint);
      cell('watch', String(r.spectators), r.spectators ? TXT.dim : TXT.faint);
      cell('score', r.score ? `${r.score[0]}-${r.score[1]}` : '-', r.score ? TXT.white : TXT.faint);
      cell('clock', r.score || r.clock != null ? clock(r.clock) : '-', TXT.dim);
      cell('tick', r.tickMs != null ? `${r.tickMs.toFixed(1)}MS` : '-', r.tickMs > 12 ? TXT.warn : TXT.faint);
    }
    // the scrollbar
    if (list.length > S.rows) {
      const bx = ix + iw - 3, th = Math.max(6, Math.round(listH * S.rows / list.length)), ty = ly + Math.round((listH - th) * (S.top / Math.max(1, list.length - S.rows)));
      rect(ctx, C.ink, bx, ly, 3, listH); rect(ctx, C.edgeHi, bx, ty, 3, th);
    }

    // status line and the buttons
    const sl = env.statusLine();
    rect(ctx, C.edge, ix, fy - 15, iw, 1);
    if (sl) text(ctx, fit(sl.text, iw), ix, fy - 11, sl.kind === 'bad' ? TXT.red : sl.kind === 'dim' ? TXT.faint : TXT.warn);
    else { const r = cur(); if (r) text(ctx, fit(`${r.name}  ${r.mode.toUpperCase()}  ${r.ai + r.vacant} AI ${r.ai + r.vacant === 1 ? 'SEAT' : 'SEATS'} FREE`, iw), ix, fy - 11, TXT.faint); }
    const r = cur();
    const lv = inRoom() ? [['leave', 'L LEAVE ROOM', 0]] : [], lvS = inRoom() ? [['leave', 'L LEAVE', 0]] : [];
    const full = [['quick', 'Q QUICK JOIN', 0], ['join', 'ENTER JOIN', !r], ['watch', 'E WATCH', !r], ['create', 'C CREATE', 0], ...lv, ['refresh', 'R REFRESH', 0], ['close', 'ESC BACK', 0]];
    const short = [['quick', 'Q QUICK', 0], ['join', 'ENTER JOIN', !r], ['watch', 'E WATCH', !r], ['create', 'C NEW', 0], ...lvS, ['refresh', 'R', 0], ['close', 'ESC', 0]];
    const width = (set) => set.reduce((a, b) => a + tw(b[1]) + 10 + 4, -4);
    const set = width(full) <= iw ? full : short;
    let bx = ix;
    for (const [id, label, dis] of set) { const w = button(ctx, bx, fy, label, { dis: !!dis, on: S.hot === id }); zones.add(bx, fy, w, 13, id); bx += w + 4; }

    if (S.form) drawForm(ctx, W, H);
  }

  function drawForm(ctx, W, H) {
    const f = S.form, w = Math.min(W - 20, 232), h = 127, x = Math.floor((W - w) / 2), y = Math.floor((H - h) / 2);
    rect(ctx, C.ink, x - 3, y - 3, w + 6, h + 6);
    zones.clear();
    frame(ctx, x, y, w, h, C.panel, C.gold);
    text(ctx, 'CREATE A ROOM', x + 8, y + 7, TXT.gold);
    rect(ctx, C.edge, x + 6, y + 18, w - 12, 1);
    const rows = [['MODE', MODES[f.mode].toUpperCase()], ['NAME', f.name], ['AI LEVEL', DIFFS[f.diff].toUpperCase()], ['SEATS', f.open ? 'WAIT FOR PLAYERS' : 'AI PLAYS THEM'], ['VISIBLE', f.pub ? 'PUBLIC' : 'PRIVATE']];
    const fx = x + 62, fw = w - 62 - 8;
    rows.forEach(([label, val], i) => {
      const ry = y + 24 + i * 15, on = f.field === i;
      zones.add(x + 4, ry, w - 8, 14, 'f', i);
      text(ctx, label, x + 8, ry + 4, on ? TXT.gold : TXT.faint);
      frame(ctx, fx, ry, fw, 13, on ? C.sel : C.panel2, on ? C.gold : C.edge);
      if (i === 1) {
        const shown = fit(val || '', fw - 12), cw = text(ctx, shown, fx + 4, ry + 3, TXT.white);
        if (!val) text(ctx, 'AUTO', fx + 4, ry + 3, TXT.faint);
        if (on && Math.floor(env.t * 2) % 2 === 0) rect(ctx, C.goldHi, fx + 4 + cw + 1, ry + 2, 1, 9);
      } else {
        text(ctx, val, fx + Math.floor(fw / 2), ry + 3, on ? TXT.white : TXT.dim, 'center');
        bitmap(ctx, GLYPH.left, fx + 4, ry + 4, on ? C.gold : C.edgeHi); bitmap(ctx, GLYPH.right, fx + fw - 7, ry + 4, on ? C.gold : C.edgeHi);
        zones.add(fx, ry, 14, 13, 'fl', i); zones.add(fx + fw - 14, ry, 14, 13, 'fr', i);
      }
    });
    const by = y + h - 19;
    const a = button(ctx, x + 8, by, 'ENTER CREATE', { on: true }); zones.add(x + 8, by, a, 13, 'submit');
    const b = button(ctx, x + 12 + a, by, 'ESC CANCEL'); zones.add(x + 12 + a, by, b, 13, 'cancel');
  }

  return { draw, key, mouse, open, state: S, act, rooms, zones };
}
