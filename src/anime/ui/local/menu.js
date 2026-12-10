// ui/local/menu.js - the local room's menu (P1, docs/portable/SHARED-DEVICE.md): Esc (or a pad's Start) in a game with
// no server. Players (1, 2 versus, 2 on one team), the match size, the AI's level, the controls (every key of both
// layouts, rebound by pressing the new key; conflicts are impossible: a used key is swapped), a new match.
// Drawn in the game's pixel kit (ui/net/gfx.js: whole-pixel rects and the pixel font). No DOM: the page feeds keys and
// mouse positions in game pixels, so the tests drive it on a soft canvas.
//
//   const menu = createLocalMenu({ settings, bindings, pads, apply, saveBindings, now })
//     settings(): { players: 1|2, team: 'vs'|'coop', mode: '1v1'|'2v2'|'3v3'|'5v5', ai: 'easy'|'normal'|'hard' }
//     bindings(): the current bindings (input/bindings.js);  saveBindings(b): store + use them
//     pads(): [{ index, id, standard }] connected pads;      apply(settings): start a new match with them
//   menu.isOpen / open() / close() / toggle()
//   menu.key(code, down) -> true when the menu took the key (while open: every key)
//   menu.mouse(x, y, kind) -> true when it took the event ('move' | 'down')
//   menu.draw(ctx, W, H)
//   nearby() -> true: the game server is out of reach and the page offers PLAY WITH SOMEONE NEARBY (ui/local/nearby.js),
//   openNearby() opens it (both optional: without them the menu is as it was)
//   playerServers() -> true: a PLAYER SERVERS row (host a game in this browser, or join one: ui/local/pservers.js,
//   docs/anime/SERVERS.md); openPlayerServers() opens it
//   servers: { snapshot(), refresh(), go(url) } (net-main.js serversFacade, docs/anime/SERVERS.md) -> a SERVERS row:
//   every game server, up / asleep / down and how many play there; Enter on one that is up goes online there
import { C, TXT, text, tw, rect, frame, fit, dither, bitmap, GLYPH } from '../net/gfx.js';
import { ACTIONS, keyLabel, rebind, resetLayout, unbindSlot, validate } from '../../input/bindings.js';

export const MODES = Object.freeze(['1v1', '2v2', '3v3', '5v5']);
export const AIS = Object.freeze(['easy', 'normal', 'hard']);
// training drills (docs/portable/SHARED-DEVICE.md): local rooms with a fixed setup. Each takes your player count (1 ->
// just you, 2 -> both of you on one team) and the AI level (the 1-on-1 defender). They are launch actions, not a saved
// setting - the match size above does not apply to them.
export const DRILLS = Object.freeze([
  { id: 'open', label: 'OPEN COURT', hint: 'NO DEFENDERS - SHOOT, DRIVE, DUNK' },
  { id: 'oneonone', label: '1-ON-1', hint: 'ONE DEFENDER AT THE AI LEVEL - DRIBBLE AND DEFENSE' },
  { id: 'ability', label: 'ABILITY TEST', hint: 'NO DEFENDERS - YOUR METERS STAY FULL' },
]);
export const DRILL_IDS = Object.freeze(DRILLS.map((d) => d.id));
export const PLAYERS = Object.freeze([
  { id: '1', players: 1, team: 'vs', label: '1 PLAYER' },
  { id: '2vs', players: 2, team: 'vs', label: '2 PLAYERS - VERSUS' },
  { id: '2co', players: 2, team: 'coop', label: '2 PLAYERS - SAME TEAM' },
]);
export const TABS = Object.freeze([
  { layout: 'solo', player: 0, label: '1 PLAYER' },
  { layout: 'shared', player: 0, label: 'SHARED: P1' },
  { layout: 'shared', player: 1, label: 'SHARED: P2' },
]);
// a team game needs room for two humans on one side: 1v1 is always versus
export function cleanSettings(s = {}) {
  const mode = MODES.includes(s.mode) ? s.mode : '3v3', ai = AIS.includes(s.ai) ? s.ai : 'normal';
  const players = s.players === 2 ? 2 : 1, team = players === 2 && s.team === 'coop' && mode !== '1v1' ? 'coop' : 'vs';
  return { players, team, mode, ai };
}
const UP = new Set(['ArrowUp', 'KeyW']), DOWN = new Set(['ArrowDown', 'KeyS']), LEFT = new Set(['ArrowLeft', 'KeyA']), RIGHT = new Set(['ArrowRight', 'KeyD']);
const OK = new Set(['Enter', 'NumpadEnter', 'Space']);

export function createLocalMenu({ settings, bindings, pads = () => [], apply, saveBindings, replays = () => [], playReplay = () => {}, nearby = () => false, openNearby = () => {}, playerServers = () => false, openPlayerServers = () => {}, servers = null, now = () => Date.now() }) {
  let open = false, screen = 'main', sel = 0, draft = null, tab = 0, row = 0, col = 0, scroll = 0, capture = null, note = null, trow = 0, rrow = 0, srow = 0, asked = -1e9;
  const zones = [];                         // [x, y, w, h, fn] hit zones of the last draw
  const say = (s, bad = false) => { note = { s, bad, at: now() }; };

  // ---------------------------------------------------------------- main screen
  const items = () => {
    const d = draft, pi = PLAYERS.findIndex((p) => p.players === d.players && p.team === d.team);
    return [
      { id: 'resume', label: 'RESUME' },
      ...(nearby() ? [{ id: 'nearby', label: 'PLAY WITH SOMEONE NEARBY' }] : []),
      ...(playerServers() ? [{ id: 'pservers', label: 'PLAYER SERVERS - HOST OR JOIN' }] : []),
      ...(servers ? [{ id: 'servers', label: 'PLAY ONLINE - SERVERS', value: serversSummary() }] : []),
      { id: 'players', label: 'PLAYERS', value: PLAYERS[Math.max(0, pi)].label, cycle: (k) => { const i = (Math.max(0, pi) + k + PLAYERS.length) % PLAYERS.length; draft = cleanSettings({ ...d, players: PLAYERS[i].players, team: PLAYERS[i].team }); if (PLAYERS[i].team === 'coop' && d.mode === '1v1') draft.mode = '2v2', draft.team = 'coop'; } },
      { id: 'mode', label: 'MATCH', value: d.mode.toUpperCase(), cycle: (k) => { const i = (MODES.indexOf(d.mode) + k + MODES.length) % MODES.length; draft = cleanSettings({ ...d, mode: MODES[i] }); } },
      { id: 'ai', label: 'AI', value: d.ai.toUpperCase(), cycle: (k) => { const i = (AIS.indexOf(d.ai) + k + AIS.length) % AIS.length; draft = cleanSettings({ ...d, ai: AIS[i] }); } },
      { id: 'training', label: 'TRAINING' },
      { id: 'replays', label: 'REPLAYS' },
      { id: 'controls', label: 'CONTROLS' },
      { id: 'start', label: dirty() ? 'START MATCH (NEW SETTINGS)' : 'NEW MATCH' },
    ];
  };
  const dirty = () => JSON.stringify(cleanSettings(settings())) !== JSON.stringify(draft);
  function choose(it) {
    if (!it) return;
    if (it.id === 'resume') { api.close(); return; }
    if (it.id === 'nearby') { api.close(); openNearby(); return; }
    if (it.id === 'pservers') { api.close(); openPlayerServers(); return; }
    if (it.id === 'controls') { screen = 'controls'; tab = draft.players === 2 ? 1 : 0; row = 0; col = 0; scroll = 0; return; }
    if (it.id === 'training') { screen = 'training'; trow = 0; return; }
    if (it.id === 'replays') { screen = 'replays'; rrow = 0; return; }
    if (it.id === 'servers') { screen = 'servers'; srow = 0; ask(true); return; }
    if (it.id === 'start') { const s = draft; api.close(); apply(s); return; }
    if (it.cycle) it.cycle(1);
  }

  // ---------------------------------------------------------------- training screen (a drill is a launch, not a saved setting)
  function trainingKey(code) {
    if (code === 'Escape') { screen = 'main'; return true; }
    const n = DRILLS.length + 1;                               // + BACK
    if (UP.has(code)) { trow = (trow - 1 + n) % n; return true; }
    if (DOWN.has(code)) { trow = (trow + 1) % n; return true; }
    if (OK.has(code)) {
      if (trow >= DRILLS.length) { screen = 'main'; return true; }
      const d = DRILLS[trow]; api.close(); apply({ ...draft, training: d.id });
      return true;
    }
    return true;
  }

  // ---------------------------------------------------------------- replays screen (watch a saved local match)
  const ago = (ts) => { const m = Math.floor((now() - ts) / 60000); return m < 1 ? 'JUST NOW' : m < 60 ? `${m} MIN AGO` : `${Math.floor(m / 60)} HR AGO`; };
  const replayLabel = (r) => `${(r.training ? r.training.toUpperCase() : (r.mode || '').toUpperCase())}${r.score ? '  ' + r.score[0] + '-' + r.score[1] : ''}`;
  function replaysKey(code) {
    if (code === 'Escape') { screen = 'main'; return true; }
    const list = replays(), n = list.length + 1;               // + BACK
    if (UP.has(code)) { rrow = (rrow - 1 + n) % n; return true; }
    if (DOWN.has(code)) { rrow = (rrow + 1) % n; return true; }
    if (OK.has(code)) {
      if (rrow >= list.length) { screen = 'main'; return true; }
      const m = list[rrow]; api.close(); playReplay(m);
      return true;
    }
    return true;
  }

  // ---------------------------------------------------------------- servers screen (go online: which server, who is there)
  const serverList = () => (servers?.snapshot() || []);
  function ask(now_ = false) {                               // (refreshed while the screen is open: every 5 s)
    if (!servers || (!now_ && now() - asked < 5000)) return;
    asked = now(); Promise.resolve().then(() => servers.refresh()).catch(() => {});
  }
  function serversSummary() {
    const list = serverList(); if (!list.length) return '';
    const up = list.filter((s) => s.up), on = up.reduce((n, s) => n + (s.players || 0), 0);
    return `${up.length}/${list.length} UP - ${on} ON`;
  }
  const wakingOf = (s) => { const w = servers?.waking?.(); return w && w.url === s.url ? w : null; };
  const serverState = (s) => { const w = wakingOf(s); return s.up ? `${s.players || 0} ON - ${Math.round(s.ms)} MS` : w ? `WAKING ${w.secs} S` : s.wake ? 'ASLEEP' : 'DOWN'; };
  function serversKey(code) {
    if (code === 'Escape') { screen = 'main'; return true; }
    const list = serverList(), n = list.length + 1;            // + BACK
    if (UP.has(code)) { srow = (srow - 1 + n) % n; return true; }
    if (DOWN.has(code)) { srow = (srow + 1) % n; return true; }
    if (OK.has(code)) {
      if (srow >= list.length) { screen = 'main'; return true; }
      const s = list[srow];
      if (!s.up && wakingOf(s)) { servers.stopWake?.(); say(`STOPPED WAKING ${s.name}`); return true; }
      if (!s.up && s.wake && servers.wake) { if (servers.waking?.()) { say('ALREADY WAKING ONE', true); return true; } servers.wake(s); say(`WAKING ${s.name} - YOU JOIN WHEN IT IS UP`); return true; }
      if (!s.up) { say(`${s.name} IS DOWN`, true); ask(true); return true; }
      say(`GOING TO ${s.name}...`); servers.go(s.url, null);
      return true;
    }
    return true;
  }

  // ---------------------------------------------------------------- controls screen
  // rows: 0 = the tab row, 1..20 = the actions, 21 = reset
  const ROWS = ACTIONS.length + 2;
  const tabOf = () => TABS[tab];
  function startCapture() { const T = tabOf(); capture = { layout: T.layout, player: T.player, action: ACTIONS[row - 1].id, slot: col }; }
  function doCapture(code) {
    const c = capture; capture = null;
    if (code === 'Escape') { say('NOT CHANGED'); return; }
    if ((code === 'Backspace' || code === 'Delete') && c.slot === 1) {
      const r = unbindSlot(bindings(), c.layout, c.player, c.action, 1);
      if (r.ok) { saveBindings(r.bindings); say('SECOND KEY REMOVED'); } else say(r.reason, true);
      return;
    }
    const r = rebind(bindings(), c.layout, c.player, c.action, code, c.slot);
    if (!r.ok) { say(r.reason || 'NOT CHANGED', true); return; }
    saveBindings(r.bindings);
    const a = ACTIONS.find((x) => x.id === c.action);
    if (r.swapped) {
      const b = ACTIONS.find((x) => x.id === r.swapped.action), who = c.layout === 'shared' ? `P${r.swapped.player + 1} ` : '';
      say(`${keyLabel(code)} = ${a.label}. ${who}${b.label} NOW ${r.swapped.code ? keyLabel(r.swapped.code) : 'ITS OTHER KEY'}`);
    } else say(`${keyLabel(code)} = ${a.label}`);
  }
  function controlsKey(code) {
    if (capture) { doCapture(code); return true; }
    if (code === 'Escape') { screen = 'main'; return true; }
    if (UP.has(code)) { row = (row - 1 + ROWS) % ROWS; return true; }
    if (DOWN.has(code)) { row = (row + 1) % ROWS; return true; }
    if (LEFT.has(code) || RIGHT.has(code)) {
      const k = LEFT.has(code) ? -1 : 1;
      if (row === 0) tab = (tab + k + TABS.length) % TABS.length; else col = col === 0 ? 1 : 0;
      return true;
    }
    if (OK.has(code)) {
      if (row === 0) tab = (tab + 1) % TABS.length;
      else if (row === ROWS - 1) { const T = tabOf(); saveBindings(resetLayout(bindings(), T.layout)); say(`${T.layout === 'solo' ? '1 PLAYER' : 'SHARED'} KEYS RESET`); }
      else startCapture();
      return true;
    }
    return true;
  }

  const api = {
    get isOpen() { return open; },
    get screen() { return screen; },
    get capturing() { return !!capture; },
    get draft() { return draft; },
    open() { open = true; screen = 'main'; sel = 0; capture = null; draft = cleanSettings(settings()); },
    close() { open = false; capture = null; },
    toggle() { if (open) api.close(); else api.open(); },
    key(code, down = true) {
      if (!open) return false;
      if (!down) return true;
      if (screen === 'controls') return controlsKey(code);
      if (screen === 'training') return trainingKey(code);
      if (screen === 'replays') return replaysKey(code);
      if (screen === 'servers') return serversKey(code);
      const list = items();
      if (code === 'Escape') { api.close(); return true; }
      if (UP.has(code)) { sel = (sel - 1 + list.length) % list.length; return true; }
      if (DOWN.has(code)) { sel = (sel + 1) % list.length; return true; }
      if (LEFT.has(code)) { list[sel].cycle?.(-1); return true; }
      if (RIGHT.has(code)) { list[sel].cycle?.(1); return true; }
      if (OK.has(code)) { choose(list[sel]); return true; }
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
      dither(ctx, C.bg, 0.75, 0, 0, W, H);
      if (screen === 'main') drawMain(ctx, W, H); else if (screen === 'training') drawTraining(ctx, W, H); else if (screen === 'replays') drawReplays(ctx, W, H); else if (screen === 'servers') drawServers(ctx, W, H); else drawControls(ctx, W, H);
      if (note && now() - note.at < 4000) { const s = fit(note.s, W - 24); text(ctx, s, Math.floor(W / 2), H - 14, note.bad ? TXT.red : TXT.green, 'center'); }
      ctx.restore();
    },
  };

  function drawMain(ctx, W, H) {
    const list = items(), pw = Math.min(W - 16, 220), rh = 14, ph = 30 + list.length * rh + 22;
    const x = Math.floor((W - pw) / 2), y = Math.max(4, Math.floor((H - ph) / 2));
    frame(ctx, x, y, pw, ph);
    text(ctx, 'OFFLINE', x + 8, y + 7, TXT.gold);
    text(ctx, 'ESC CLOSES', x + pw - 8, y + 7, TXT.faint, 'right');
    list.forEach((it, i) => {
      const ry = y + 24 + i * rh, on = i === sel;
      if (on) rect(ctx, C.sel, x + 3, ry - 2, pw - 6, rh - 1);
      zones.push([x + 3, ry - 2, pw - 6, rh - 1, (kind) => { sel = i; if (kind === 'down') { if (it.cycle) it.cycle(1); else choose(it); } }]);
      text(ctx, it.label, x + 10, ry + 1, on ? TXT.white : TXT.dim);
      if (it.value) {
        const vx = x + pw - 10;
        text(ctx, it.value, vx - 8, ry + 1, on ? TXT.gold : TXT.white, 'right');
        if (on) { bitmap(ctx, GLYPH.left, vx - 14 - tw(it.value), ry + 2, C.gold); bitmap(ctx, GLYPH.right, vx - 3, ry + 2, C.gold); }
      }
    });
    const foot = draft.players === 2 ? 'P1 LEFT SIDE OF THE KEYBOARD, P2 RIGHT SIDE (CONTROLS)' : 'PADS: START OPENS THIS MENU';
    text(ctx, fit(foot, pw - 16), x + 8, y + ph - 14, TXT.faint);
  }

  function drawTraining(ctx, W, H) {
    const rows = [...DRILLS, { label: 'BACK', hint: '' }], rh = 22;
    const pw = Math.min(W - 16, 268), ph = 30 + rows.length * rh + 10;
    const x = Math.floor((W - pw) / 2), y = Math.max(4, Math.floor((H - ph) / 2));
    frame(ctx, x, y, pw, ph);
    text(ctx, 'TRAINING', x + 8, y + 7, TXT.gold);
    text(ctx, 'ESC BACK', x + pw - 8, y + 7, TXT.faint, 'right');
    rows.forEach((d, i) => {
      const ry = y + 24 + i * rh, on = i === trow;
      if (on) rect(ctx, C.sel, x + 3, ry - 2, pw - 6, rh - 2);
      zones.push([x + 3, ry - 2, pw - 6, rh - 2, (kind) => { trow = i; if (kind === 'down') trainingKey('Enter'); }]);
      text(ctx, d.label, x + 10, ry + 1, on ? TXT.white : TXT.dim);
      if (d.hint) text(ctx, fit(d.hint, pw - 20), x + 10, ry + 10, on ? TXT.gold : TXT.faint);
    });
    const who = draft.players === 2 ? '2 PLAYERS ON ONE TEAM' : '1 PLAYER';
    text(ctx, fit(`${who}  -  AI: ${draft.ai.toUpperCase()}`, pw - 16), x + 8, y + ph - 12, TXT.faint);
  }

  function drawReplays(ctx, W, H) {
    const list = replays(), rows = [...list, { back: true }], rh = 18;
    const pw = Math.min(W - 16, 268), ph = 30 + Math.max(rows.length, 2) * rh + 10;
    const x = Math.floor((W - pw) / 2), y = Math.max(4, Math.floor((H - ph) / 2));
    frame(ctx, x, y, pw, ph);
    text(ctx, 'REPLAYS', x + 8, y + 7, TXT.gold);
    text(ctx, 'ESC BACK', x + pw - 8, y + 7, TXT.faint, 'right');
    if (!list.length) text(ctx, fit('NO REPLAYS YET - FINISH A LOCAL MATCH', pw - 20), x + 10, y + 26, TXT.faint);
    rows.forEach((r, i) => {
      const ry = y + 24 + i * rh, on = i === rrow;
      if (on) rect(ctx, C.sel, x + 3, ry - 2, pw - 6, rh - 2);
      zones.push([x + 3, ry - 2, pw - 6, rh - 2, (kind) => { rrow = i; if (kind === 'down') replaysKey('Enter'); }]);
      if (r.back) { text(ctx, 'BACK', x + 10, ry + 1, on ? TXT.white : TXT.dim); return; }
      text(ctx, replayLabel(r), x + 10, ry + 1, on ? TXT.white : TXT.dim);
      text(ctx, ago(r.ts), x + pw - 10, ry + 1, on ? TXT.gold : TXT.faint, 'right');
    });
    text(ctx, fit('WATCH YOUR LAST FEW LOCAL MATCHES - ESC EXITS A REPLAY', pw - 16), x + 8, y + ph - 12, TXT.faint);
  }

  function drawServers(ctx, W, H) {
    ask();
    const list = serverList(), rows = [...list, { back: true }], rh = 18;
    const pw = Math.min(W - 16, 268), ph = 30 + Math.max(rows.length, 2) * rh + 22;
    const x = Math.floor((W - pw) / 2), y = Math.max(4, Math.floor((H - ph) / 2));
    frame(ctx, x, y, pw, ph);
    text(ctx, 'SERVERS', x + 8, y + 7, TXT.gold);
    text(ctx, 'ESC BACK', x + pw - 8, y + 7, TXT.faint, 'right');
    if (!list.length) text(ctx, fit('LOOKING FOR SERVERS...', pw - 20), x + 10, y + 26, TXT.faint);
    rows.forEach((s, i) => {
      const ry = y + 24 + i * rh, on = i === srow;
      if (on) rect(ctx, C.sel, x + 3, ry - 2, pw - 6, rh - 2);
      zones.push([x + 3, ry - 2, pw - 6, rh - 2, (kind) => { srow = i; if (kind === 'down') serversKey('Enter'); }]);
      if (s.back) { text(ctx, 'BACK', x + 10, ry + 1, on ? TXT.white : TXT.dim); return; }
      text(ctx, s.name, x + 10, ry + 1, on ? TXT.white : TXT.dim);
      text(ctx, serverState(s), x + pw - 10, ry + 1, s.up ? TXT.green : on ? TXT.gold : TXT.faint, 'right');
    });
    const s = list[srow];
    const wn = servers?.wakeNote?.() || '';
    const foot = wn || (!s ? 'ENTER ON A SERVER THAT IS UP: PLAY ONLINE THERE' : s.up ? `ENTER: PLAY ONLINE ON ${s.name}` : wakingOf(s) ? 'WAKING - YOU JOIN WHEN IT IS UP (ENTER: STOP)' : s.wake ? `ENTER: WAKE ${s.name} AND JOIN IT` : 'THAT ONE CANNOT TAKE YOU NOW');
    text(ctx, fit(foot, pw - 16), x + 8, y + ph - 14, TXT.faint);
  }

  function drawControls(ctx, W, H) {
    const pw = Math.min(W - 8, 300), x = Math.floor((W - pw) / 2), y = 4, ph = H - 8;
    frame(ctx, x, y, pw, ph);
    text(ctx, 'CONTROLS', x + 8, y + 6, TXT.gold);
    text(ctx, 'ESC BACK', x + pw - 8, y + 6, TXT.faint, 'right');
    // the tabs
    let tx = x + 8;
    TABS.forEach((T, i) => {
      const w = tw(T.label) + 8, on = i === tab;
      rect(ctx, on ? C.sel : C.panel2, tx, y + 18, w, 12);
      if (on && row === 0) frame(ctx, tx, y + 18, w, 12, null, C.gold);
      zones.push([tx, y + 18, w, 12, (kind) => { if (kind === 'down') { tab = i; row = 0; } }]);
      text(ctx, T.label, tx + 4, y + 21, on ? TXT.white : TXT.dim);
      tx += w + 3;
    });
    const T = tabOf(), map = bindings()[T.layout][T.player], rh = 10, top = y + 36, bottom = y + ph - 26;
    const visible = Math.max(3, Math.floor((bottom - top) / rh));
    const focus = Math.max(0, Math.min(ACTIONS.length, row) - 1);
    if (focus < scroll) scroll = focus; if (focus >= scroll + visible - 1) scroll = Math.max(0, focus - visible + 2);
    scroll = Math.max(0, Math.min(scroll, ACTIONS.length + 1 - visible));
    const k1 = x + pw - 96, k2 = x + pw - 46;
    for (let i = scroll; i < ACTIONS.length + 1 && i < scroll + visible; i++) {
      const ry = top + (i - scroll) * rh, r = i + 1, on = row === r;
      if (on) rect(ctx, C.sel, x + 3, ry - 1, pw - 6, rh);
      if (i === ACTIONS.length) {
        text(ctx, 'RESET THIS LAYOUT', x + 10, ry + 1, on ? TXT.warn : TXT.faint);
        zones.push([x + 3, ry - 1, pw - 6, rh, (kind) => { row = r; if (kind === 'down') controlsKey('Enter'); }]);
        continue;
      }
      const a = ACTIONS[i], keys = map[a.id] || [];
      text(ctx, a.label, x + 10, ry + 1, on ? TXT.white : TXT.dim);
      [k1, k2].forEach((kx, s) => {
        const cap = capture && capture.action === a.id && capture.slot === s && capture.layout === T.layout && capture.player === T.player;
        const lab = cap ? '...' : keys[s] ? keyLabel(keys[s]) : '-';
        const hot = on && col === s;
        if (hot || cap) frame(ctx, kx - 3, ry - 1, 46, rh, cap ? C.gold : null, cap ? C.goldHi : C.edgeHi);
        text(ctx, lab, kx, ry + 1, cap ? TXT.ink : keys[s] ? TXT.white : TXT.faint);
        zones.push([kx - 3, ry - 1, 46, rh, (kind) => { row = r; col = s; if (kind === 'down') startCapture(); }]);
      });
    }
    const v = validate(bindings());
    const line = capture ? `PRESS A KEY FOR ${ACTIONS.find((a) => a.id === capture.action).label}${capture.slot === 1 ? ' (BKSP: NONE)' : ''} - ESC CANCELS`
      : `ENTER: CHANGE  ARROWS: MOVE  ${v.ok ? 'NO CONFLICTS' : 'CONFLICTS!'}`;
    text(ctx, fit(line, pw - 16), x + 8, y + ph - 22, capture ? TXT.gold : v.ok ? TXT.faint : TXT.red);
    const P = pads().filter((p) => p.standard);
    const padLine = P.length ? P.slice(0, 2).map((p, i) => `PAD ${i + 1} -> P${i + 1}`).join('  ') : 'NO CONTROLLER';
    if (note && now() - note.at < 4000) return;           // (the note takes the bottom line)
    text(ctx, fit(padLine, pw - 16), x + 8, y + ph - 12, TXT.faint);
  }
  return api;
}
