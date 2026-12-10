// ui/local/pservers.js - PLAYER SERVERS (docs/anime/SERVERS.md "Player servers"): games hosted in players' own browsers,
// in a list like a server browser. Find one and join it, or host your own (a name, the match, how many players, an
// optional password, and whether you play or only run the server). While you host, the same screen is your server's
// panel: where it is listed, who is on it, invite someone by hand, stop it. Drawn in the game's pixel kit (ui/net/gfx.js,
// as the local menu); no DOM of its own: the page feeds keys and mouse positions in game pixels.
//
//   const ps = createPlayerServersScreen({ list, join, host, hosting, stop, invite, defaults, notice })
//     list() -> Promise<{ games, reached, tried }>     join(game, password) -> Promise (throws Error(message))
//     host({ name, mode, max, password, serverOnly })    hosting() -> null | { info, state, serverOnly, playing }
//     stop()  invite()  defaults() -> { name, mode }     notice: { seen() -> bool, ok() } (the one-time address notice)
//   ps.isOpen / open(view) / close()  ps.key(e) -> true   ps.mouse(x, y, kind)   ps.draw(ctx, W, H)
import { C, TXT, text, tw, rect, frame, fit, dither } from '../net/gfx.js';

const MODES = ['1v1', '2v2', '3v3'];
const OK = new Set(['Enter', 'NumpadEnter']);
const NAV_UP = new Set(['ArrowUp']), NAV_DOWN = new Set(['ArrowDown']);
const CYCLE_L = new Set(['ArrowLeft']), CYCLE_R = new Set(['ArrowRight']);
const typed = (e) => (e.key && e.key.length === 1 && e.key.charCodeAt(0) >= 32 && e.key.charCodeAt(0) < 127 ? e.key : '');

export function createPlayerServersScreen(o) {
  const now = o.now || (() => Date.now());
  let open = false, view = 'list', sel = 0, scroll = 0, note = null, busy = '', after = null;
  let data = null, loading = false, loadedAt = 0, pw = '', target = null;
  const form = { name: '', mode: '3v3', max: 6, password: '', serverOnly: false, row: 0 };
  const zones = [];
  const say = (s, bad = false) => { note = { s, bad, at: now() }; };
  const H = () => o.hosting?.() || null;

  async function refresh() {
    if (loading) return;
    loading = true;
    try { data = await o.list(); } catch { data = { games: [], reached: [], tried: 0 }; }
    loading = false; loadedAt = now();
  }
  /** the one-time notice about addresses before the first host / join */
  function gate(fn) { if (o.notice?.seen?.()) fn(); else { after = fn; view = 'notice'; } }
  function openForm() {
    const d = o.defaults?.() || {};
    form.name = form.name || String(d.name || 'MY SERVER').toUpperCase().slice(0, 24);
    form.mode = MODES.includes(d.mode) ? d.mode : form.mode;
    form.max = parseInt(form.mode, 10) * 2; form.row = 0;
    view = 'form';
  }
  async function doJoin(g, password) {
    view = 'joining'; busy = `JOINING ${g.name}`;
    try { await o.join(g, password); api.close(); }
    catch (e) { view = 'list'; say(String(e?.message || 'COULD NOT JOIN'), true); }
  }
  function chooseGame(g) {
    if (!g.ok) { say('THAT SERVER IS ON ANOTHER VERSION - ONE OF YOU NEEDS TO UPDATE', true); return; }
    if (g.players >= g.max) say('THAT SERVER IS FULL - YOU CAN WATCH', false);
    gate(() => { if (g.locked) { target = g; pw = ''; view = 'password'; } else doJoin(g, ''); });
  }
  function startHosting() {
    const name = form.name.trim();
    if (!name) { say('GIVE YOUR SERVER A NAME', true); form.row = 0; return; }
    gate(() => {
      try { o.host({ name, mode: form.mode, max: form.max, password: form.password, serverOnly: form.serverOnly }); view = 'panel'; sel = 0; if (!form.serverOnly) api.close(); }
      catch (e) { view = 'form'; say(String(e?.message || 'COULD NOT START THE SERVER'), true); }
    });
  }

  // ---------------------------------------------------------------- rows of each view
  const listRows = () => {
    const h = H(), games = (data?.games || []).filter((g) => !h || g.id !== h.key);
    return [
      h ? { id: 'mine', label: `YOUR SERVER: ${h.info.name}`, hint: 'ENTER: ITS PANEL' } : { id: 'host', label: 'HOST A SERVER', hint: 'ON YOUR COMPUTER AND NETWORK - OTHERS JOIN YOU' },
      ...games.map((g) => ({ id: 'game', g })),
      { id: 'refresh', label: loading ? 'LOOKING...' : 'REFRESH' },
      { id: 'back', label: 'BACK' },
    ];
  };
  const formRows = () => [
    { id: 'name', label: 'NAME', value: form.name, text: true },
    { id: 'mode', label: 'MATCH', value: form.mode.toUpperCase(), cycle: (k) => { const full = form.max >= parseInt(form.mode, 10) * 2; form.mode = MODES[(MODES.indexOf(form.mode) + k + MODES.length) % MODES.length]; const seats = parseInt(form.mode, 10) * 2; form.max = full ? seats : Math.min(form.max, seats); } },
    { id: 'max', label: 'PLAYERS', value: `${form.max} (THE AI FILLS THE REST)`, cycle: (k) => { const seats = parseInt(form.mode, 10) * 2; form.max = Math.max(1, Math.min(seats, form.max + k)); } },
    { id: 'pw', label: 'PASSWORD', value: form.password ? '*'.repeat(form.password.length) : 'NONE (TYPE ONE)', text: true },
    { id: 'you', label: 'YOU', value: form.serverOnly ? 'ONLY RUN THE SERVER' : 'PLAY ON IT', cycle: () => { form.serverOnly = !form.serverOnly; } },
    { id: 'start', label: 'START HOSTING' },
    { id: 'back', label: 'BACK' },
  ];
  const panelRows = () => {
    const h = H();
    return [
      ...(h && h.playing ? [{ id: 'resume', label: 'BACK TO THE GAME' }] : []),
      { id: 'invite', label: 'INVITE SOMEONE BY CODE / BY HAND', hint: 'WORKS EVEN WHEN NO SERVER LIST IS UP' },
      { id: 'list', label: 'SEE THE SERVER LIST' },
      { id: 'stop', label: 'STOP THE SERVER', hint: 'EVERYONE ON IT IS SENT BACK' },
    ];
  };
  function activate(r) {
    if (view === 'list') {
      if (r.id === 'host') openForm();
      else if (r.id === 'mine') { view = 'panel'; sel = 0; }
      else if (r.id === 'game') chooseGame(r.g);
      else if (r.id === 'refresh') refresh();
      else if (r.id === 'back') api.close();
    } else if (view === 'form') {
      if (r.id === 'start') startHosting();
      else if (r.id === 'back') { view = 'list'; sel = 0; }
      else if (r.cycle) r.cycle(1);
    } else if (view === 'panel') {
      if (r.id === 'resume') api.close();
      else if (r.id === 'invite') o.invite?.();
      else if (r.id === 'list') { view = 'list'; sel = 0; refresh(); }
      else if (r.id === 'stop') { o.stop?.(); view = 'list'; sel = 0; say('YOUR SERVER STOPPED'); refresh(); }
    }
  }

  const api = {
    get isOpen() { return open; },
    get view() { return view; },
    get data() { return data; },
    get form() { return { ...form }; },
    get sel() { return sel; },
    /** view: 'list' (default), 'host' (the form), 'panel' (your server) */
    open(v = 'list') {
      open = true; note = null; sel = 0; scroll = 0;
      if (v === 'host') openForm(); else if (v === 'panel' && H()) view = 'panel'; else { view = H() ? 'panel' : 'list'; }
      if (!data || now() - loadedAt > 4000) refresh();
    },
    close() {
      const h = H();
      if (h && h.serverOnly) { view = 'panel'; return; }        // (server only: the panel is the whole page)
      open = false;
    },
    refresh,
    key(e) {
      if (!open) return false;
      const code = e.code;
      if (e.ctrlKey || e.metaKey || e.altKey) return true;
      if (view === 'notice') {
        if (OK.has(code)) { o.notice?.ok?.(); const f = after; after = null; view = 'list'; if (f) f(); }
        else if (code === 'Escape') { after = null; view = 'list'; }
        return true;
      }
      if (view === 'joining') return true;
      if (view === 'password') {
        if (code === 'Escape') { view = 'list'; return true; }
        if (OK.has(code)) { if (target) doJoin(target, pw); return true; }
        if (code === 'Backspace') { pw = pw.slice(0, -1); return true; }
        const ch = typed(e); if (ch && pw.length < 24) pw += ch;
        return true;
      }
      if (view === 'form') {
        const rows = formRows(), r = rows[form.row];
        if (code === 'Escape') { view = 'list'; sel = 0; return true; }
        if (NAV_UP.has(code)) { form.row = (form.row - 1 + rows.length) % rows.length; return true; }
        if (NAV_DOWN.has(code) || code === 'Tab') { form.row = (form.row + 1) % rows.length; return true; }
        if (r.text) {
          const key = r.id === 'name' ? 'name' : 'password';
          if (code === 'Backspace') { form[key] = form[key].slice(0, -1); return true; }
          if (OK.has(code)) { form.row++; return true; }
          const ch = typed(e);
          if (ch && form[key].length < 24) form[key] += key === 'name' ? ch.toUpperCase() : ch;
          return true;
        }
        if (r.cycle && (CYCLE_L.has(code) || code === 'KeyA')) { r.cycle(-1); return true; }
        if (r.cycle && (CYCLE_R.has(code) || code === 'KeyD')) { r.cycle(1); return true; }
        if (OK.has(code) || code === 'Space') activate(r);
        return true;
      }
      const rows = view === 'panel' ? panelRows() : listRows();
      if (code === 'Escape') { if (view === 'panel' && !H()?.serverOnly) api.close(); else if (view === 'list' && H()) { view = 'panel'; sel = 0; } else api.close(); return true; }
      if (NAV_UP.has(code) || code === 'KeyW') sel = (sel - 1 + rows.length) % rows.length;
      else if (NAV_DOWN.has(code) || code === 'KeyS') sel = (sel + 1) % rows.length;
      else if (OK.has(code) || code === 'Space') { sel = Math.min(sel, rows.length - 1); activate(rows[sel]); }
      else if (code === 'KeyR' && view === 'list') refresh();
      return true;
    },
    mouse(x, y, kind) {
      if (!open) return false;
      for (const [zx, zy, zw, zh, fn] of zones) if (x >= zx && y >= zy && x < zx + zw && y < zy + zh) { fn(kind); return true; }
      return true;
    },
    draw(ctx, W, Hh) {
      if (!open) return;
      zones.length = 0;
      ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0);
      dither(ctx, C.bg, 0.85, 0, 0, W, Hh);
      if (view === 'notice') drawNotice(ctx, W, Hh);
      else if (view === 'joining') drawMsg(ctx, W, Hh, 'PLAYER SERVERS', `${busy}${dots()}`, TXT.white, 'IT CAN TAKE A FEW SECONDS');
      else if (view === 'password') drawPassword(ctx, W, Hh);
      else if (view === 'form') drawForm(ctx, W, Hh);
      else if (view === 'panel' && H()) drawPanel(ctx, W, Hh);
      else { view = 'list'; drawList(ctx, W, Hh); }
      if (note && now() - note.at < 5000) text(ctx, fit(note.s, W - 24), Math.floor(W / 2), Hh - 12, note.bad ? TXT.warn : TXT.green, 'center');
      ctx.restore();
    },
  };

  const dots = () => '.'.repeat(1 + (Math.floor(now() / 400) % 3));
  function panel(ctx, W, Hh, pw0, ph0, title, right) {
    const pw = Math.min(W - 8, pw0), ph = Math.min(Hh - 8, ph0);
    const x = Math.floor((W - pw) / 2), y = Math.max(4, Math.floor((Hh - ph) / 2));
    frame(ctx, x, y, pw, ph);
    text(ctx, title, x + 8, y + 7, TXT.gold);
    if (right) text(ctx, right, x + pw - 8, y + 7, TXT.faint, 'right');
    return { x, y, pw, ph };
  }
  function rowsAt(ctx, x, y, pw, rows, cur, rh, draw) {
    rows.forEach((r, i) => {
      const ry = y + i * rh, on = i === cur;
      if (on) rect(ctx, C.sel, x + 3, ry - 2, pw - 6, rh - 2);
      zones.push([x + 3, ry - 2, pw - 6, rh - 2, (kind) => { if (view === 'form') form.row = i; else sel = i; if (kind === 'down') activate(r); }]);
      draw(r, ry, on);
    });
  }
  function drawList(ctx, W, Hh) {
    const rows = listRows(), rh = 14, vis = Math.max(4, Math.floor((Math.min(Hh - 8, 250) - 58) / rh));
    sel = Math.min(sel, rows.length - 1);
    if (sel < scroll) scroll = sel; if (sel >= scroll + vis) scroll = sel - vis + 1;
    scroll = Math.max(0, Math.min(scroll, Math.max(0, rows.length - vis)));
    const shown = rows.slice(scroll, scroll + vis);
    const { x, y, pw, ph } = panel(ctx, W, Hh, 320, 58 + vis * rh, 'PLAYER SERVERS', 'R: REFRESH  ESC CLOSES');
    rowsAt(ctx, x, y + 24, pw, shown, sel - scroll, rh, (r, ry, on) => {
      if (r.id === 'game') {
        const g = r.g, pal = !g.ok ? TXT.faint : on ? TXT.white : TXT.dim;
        text(ctx, fit(g.name, pw - 120), x + 10, ry + 1, pal);
        const right = `${g.locked ? 'PW  ' : ''}${g.mode.toUpperCase()}  ${g.players}/${g.max}${g.ok ? '' : '  UPDATE'}`;
        text(ctx, right, x + pw - 10, ry + 1, !g.ok ? TXT.faint : g.players >= g.max ? TXT.warn : on ? TXT.gold : TXT.green, 'right');
        return;
      }
      text(ctx, r.label, x + 10, ry + 1, on ? TXT.white : r.id === 'host' || r.id === 'mine' ? TXT.gold : TXT.dim);
    });
    const n = data?.games?.length || 0;
    if (data && !n && !loading) text(ctx, fit('NO PLAYER SERVERS YET - HOST THE FIRST ONE', pw - 16), x + (pw >> 1), y + 24 + 2 * rh + 2, TXT.faint, 'center');
    const r = rows[sel], hint = r?.hint || (r?.id === 'game' ? (r.g.ok ? `ENTER: JOIN ${r.g.name}${r.g.locked ? ' (PASSWORD)' : ''}` : 'ON ANOTHER VERSION - CANNOT JOIN') : '');
    if (hint) text(ctx, fit(hint, pw - 16), x + 8, y + ph - 24, TXT.faint);
    const lists = !data ? 'LOOKING...' : data.reached.length ? `LISTS UP: ${data.reached.join(', ')} (${data.reached.length} OF ${data.tried})` : data.tried ? 'NO SERVER LIST IN REACH - YOU CAN STILL HOST AND INVITE BY HAND' : 'NO SERVER LIST HERE - HOST AND INVITE BY HAND';
    text(ctx, fit(lists, pw - 16), x + 8, y + ph - 13, data && data.reached.length ? TXT.faint : TXT.warn);
  }
  function drawForm(ctx, W, Hh) {
    const rows = formRows(), rh = 15;
    const { x, y, pw, ph } = panel(ctx, W, Hh, 300, 30 + rows.length * rh + 36, 'HOST A SERVER', 'ESC BACK');
    rowsAt(ctx, x, y + 24, pw, rows, form.row, rh, (r, ry, on) => {
      text(ctx, r.label, x + 10, ry + 1, on ? TXT.white : r.id === 'start' ? TXT.gold : TXT.dim);
      if (r.value === undefined) return;
      let v = r.value;
      if (r.text && on && Math.floor(now() / 500) % 2) v = (r.id === 'pw' && !form.password ? '' : v) + '_';
      text(ctx, fit(v, pw - 96), x + 84, ry + 1, on ? TXT.gold : TXT.white);
    });
    const r = rows[form.row];
    const foot = r.text ? 'TYPE - BACKSPACE: FIX - ARROWS: MOVE' : r.cycle ? 'LEFT / RIGHT: CHANGE - ARROWS: MOVE' : r.id === 'start' ? 'ENTER: START - THE GAME RUNS ON YOUR COMPUTER' : 'ARROWS: MOVE - ENTER: CHOOSE';
    text(ctx, fit(foot, pw - 16), x + 8, y + ph - 24, TXT.faint);
    text(ctx, fit('KEEP THE WINDOW OPEN WHILE YOU HOST', pw - 16), x + 8, y + ph - 13, TXT.faint);
  }
  function drawPanel(ctx, W, Hh) {
    const h = H(), st = h.state || {}, rows = panelRows(), rh = 16, gl = (st.guests || []).slice(0, 6);
    const ph = 92 + gl.length * 10 + rows.length * rh;
    const { x, y, pw } = panel(ctx, W, Hh, 300, ph, 'YOUR SERVER', h.serverOnly ? 'SERVER ONLY' : 'ESC: THE GAME');
    let ly = y + 22;
    text(ctx, fit(h.info.name, pw - 16), x + 8, ly, TXT.white); ly += 11;
    text(ctx, fit(`${h.info.mode.toUpperCase()} - ${st.players | 0} OF ${h.info.max} PLAYERS${h.info.password ? ' - PASSWORD' : ''}`, pw - 16), x + 8, ly, TXT.dim); ly += 11;
    const on = st.listedOn || [];
    const line = on.length ? `LISTED ON: ${on.join(', ')}` : st.trying ? `GETTING LISTED${dots()}` : 'NOT ON ANY LIST - INVITE BY HAND';
    text(ctx, fit(line, pw - 16), x + 8, ly, on.length ? TXT.green : TXT.warn); ly += 11;
    if (st.note) { text(ctx, fit(st.note, pw - 16), x + 8, ly, TXT.warn); ly += 11; }
    text(ctx, gl.length ? 'ON IT NOW:' : 'NOBODY HAS JOINED YET', x + 8, ly, TXT.faint); ly += 10;
    for (const g of gl) { text(ctx, fit(`  ${g.name}`, pw - 16), x + 8, ly, TXT.white); ly += 10; }
    ly += 4;
    sel = Math.min(sel, rows.length - 1);
    rowsAt(ctx, x, ly, pw, rows, sel, rh, (r, ry, on2) => {
      text(ctx, r.label, x + 10, ry + 1, on2 ? (r.id === 'stop' ? TXT.warn : TXT.white) : TXT.dim);
    });
    const r = rows[sel];
    text(ctx, fit(r?.hint || 'KEEP THIS WINDOW OPEN - THE GAME RUNS HERE', pw - 16), x + 8, y + Math.min(Hh - 8, ph) - 12, TXT.faint);
  }
  function drawPassword(ctx, W, Hh) {
    const { x, y, pw: w, ph } = panel(ctx, W, Hh, 260, 84, 'PASSWORD', 'ESC BACK');
    text(ctx, fit(`${target?.name || ''} HAS A PASSWORD`, w - 16), x + (w >> 1), y + 26, TXT.dim, 'center');
    rect(ctx, C.ink, x + 20, y + 40, w - 40, 14);
    text(ctx, '*'.repeat(pw.length) + (Math.floor(now() / 500) % 2 ? '_' : ''), x + (w >> 1), y + 44, TXT.gold, 'center');
    text(ctx, 'TYPE IT - ENTER: JOIN', x + (w >> 1), y + ph - 14, TXT.faint, 'center');
  }
  function drawNotice(ctx, W, Hh) {
    const lines = ['PLAYER SERVERS RUN ON THE HOST\'S OWN COMPUTER.', 'PLAYERS CONNECT STRAIGHT TO THE HOST, SO THE', 'HOST AND THE PLAYERS CAN SEE EACH OTHER\'S', 'INTERNET ADDRESS (NOTHING ELSE ABOUT YOU).', 'ONLY JOIN OR HOST WITH PEOPLE YOU\'RE OK WITH.'];
    const { x, y, pw, ph } = panel(ctx, W, Hh, 300, 34 + lines.length * 11 + 22, 'BEFORE YOU PLAY', '');
    lines.forEach((l, i) => text(ctx, fit(l, pw - 16), x + 8, y + 24 + i * 11, i ? TXT.white : TXT.dim));
    text(ctx, 'ENTER: OK - ESC: BACK', x + (pw >> 1), y + ph - 13, TXT.gold, 'center');
    zones.push([x, y, pw, ph, (kind) => { if (kind === 'down') api.key({ code: 'Enter' }); }]);
  }
  function drawMsg(ctx, W, Hh, title, msg, pal, foot) {
    const { x, y, pw, ph } = panel(ctx, W, Hh, 280, 70, title, '');
    text(ctx, fit(msg || '', pw - 16), x + (pw >> 1), y + 30, pal, 'center');
    text(ctx, fit(foot, pw - 16), x + (pw >> 1), y + ph - 14, TXT.faint, 'center');
  }
  void tw;
  return api;
}
