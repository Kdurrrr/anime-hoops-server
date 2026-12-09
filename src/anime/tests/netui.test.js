// netui (directive 09 A10: src/anime/ui/net/*), headless: `node tools/anime-test.mjs netui`.
// Every scenario draws at 3 sizes without throwing, with whole-pixel fillRects only (no arc / stroke / text / gradient),
// nothing outside the canvas; the keyboard reaches every action and each action calls the right client method with the
// right arguments; no gameplay key is taken while no screen is open; hostile names are clamped; the feed is bounded.
// The client is the mock (ui/net/mock-client.js): the real one is exercised by the lead's integration.
import { SoftCanvas, installSoftDocument } from '../ui/net/softcanvas.js';
import { SCENARIOS, SIZES, STYLES, setup, drawScenario } from '../ui/net/scenarios.js';
import { installNetUI } from '../ui/net/index.js';
import { createMockClient, room, seat, roster3v3, STYLE_IDS as MOCK_STYLE_IDS } from '../ui/net/mock-client.js';
import { clean, resetPatterns, plainReject } from '../ui/net/gfx.js';
import { normRoom, sortRooms } from '../ui/net/browser.js';
import { FEED_MAX, FEED_KEEP } from '../ui/net/nethud.js';

function withSoft(fn) {
  const restore = installSoftDocument();
  resetPatterns();
  try { return fn(); } finally { restore(); resetPatterns(); }
}
const mk = (state = {}) => {
  const mock = createMockClient(state);
  const ui = installNetUI({ KITS: {} }, { client: mock, hooks: { styles: () => STYLES, reload() { mock.reloaded = true; } } });
  return { mock, ui };
};
const press = (ui, code) => { const a = ui.key(code, true), b = ui.key(code, false); return a && b !== undefined ? a : a; };
const live = (o = {}) => ({ phase: 'live', room: 'r1', roomName: 'STREET 01', role: 'player', seat: 1, session: 's-you', roster: roster3v3(), members: 6, ...o });
const eq = (a, b) => JSON.stringify(a) === JSON.stringify(b);

// whole pixels, inside the canvas, nothing curved: checks one recorded draw
function audit(cv, W, H) {
  let rects = 0, imgs = 0, frac = 0, outside = 0, negative = 0;
  for (const c of cv.log) {
    if (c.op === 'rect') rects++; else imgs++;
    if (![c.x, c.y, c.w, c.h].every(Number.isInteger)) frac++;
    if (c.w < 0 || c.h < 0) negative++;
    if (c.x < 0 || c.y < 0 || c.x + c.w > W || c.y + c.h > H) outside++;
  }
  return { rects, imgs, frac, outside, negative, bad: cv.bad.length };
}

const GAMEPLAY = ['KeyW', 'KeyA', 'KeyS', 'KeyD', 'ShiftLeft', 'ShiftRight', 'Space', 'KeyE', 'KeyQ', 'KeyJ', 'KeyK', 'KeyL', 'KeyC', 'KeyV', 'KeyB', 'KeyT', 'KeyG', 'KeyN', 'KeyZ', 'KeyX', 'KeyR',
  'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Enter', 'Escape', 'Equal', 'Digit1', 'Digit2', 'Digit3', 'Digit9', 'Backspace', 'Delete', 'KeyH', 'KeyF', 'KeyI', 'KeyO', 'KeyP', 'KeyU', 'KeyY'];

export const tests = {
  // every scenario draws at 3 sizes: no throw, whole-pixel fillRect / drawImage only, nothing outside the canvas
  scenariosDrawClean() {
    return withSoft(() => {
      let frames = 0, rects = 0, imgs = 0; const problems = [];
      for (const sc of SCENARIOS) for (const [W, H] of SIZES) {
        const cv = new SoftCanvas(W, H).record();
        try { drawScenario(sc, W, H, cv, null); } catch (e) { problems.push(`${sc.id} ${W}x${H}: THROW ${e.message}`); continue; }
        const a = audit(cv, W, H); frames++; rects += a.rects; imgs += a.imgs;
        if (a.frac || a.outside || a.negative || a.bad) problems.push(`${sc.id} ${W}x${H}: ${JSON.stringify(a)}`);
        if (a.rects + a.imgs < 10) problems.push(`${sc.id} ${W}x${H}: nearly empty (${a.rects + a.imgs} calls)`);
      }
      return { ok: !problems.length && frames === SCENARIOS.length * SIZES.length, scenarios: SCENARIOS.length, frames, rects, imgs, problems: problems.slice(0, 8) };
    });
  },

  // the browser: arrows pick rooms, each key is one client call with the right arguments
  browserKeys() {
    return withSoft(() => {
      const { mock, ui } = mk({ rooms: [room({ id: 'a', name: 'A' }), room({ id: 'b', name: 'B', members: 2, seats: { total: 6, human: 2, ai: 4, recovery: 0, vacant: 0, other: 0 } }), room({ id: 'c', name: 'C', members: 12 })] });
      const order = sortRooms(mock.state.rooms.map(normRoom)).map((r) => r.id);
      ui.open('browser'); const listCalls = mock.count('list');
      const out = {};
      press(ui, 'ArrowDown'); press(ui, 'Enter');
      out.join = mock.last('join'); const okJoin = eq(out.join?.args, [order[1], { seat: 'auto' }]);
      press(ui, 'KeyS'); press(ui, 'KeyE'); const okWatch = eq(mock.last('spectate')?.args, [order[2], { light: false }]);
      press(ui, 'KeyW'); press(ui, 'KeyW'); press(ui, 'Enter'); const okUp = eq(mock.last('join')?.args, [order[0], { seat: 'auto' }]);
      press(ui, 'KeyQ'); const okQuick = eq(mock.last('join')?.args, ['*', { seat: 'auto' }]);
      press(ui, 'KeyR'); const okRefresh = mock.count('list') === listCalls + 1;
      // create: C opens the form; Right = 5v5, Down, type a name, Down, Right = hard, Down, Right = seats wait, Down, Right = private, Enter
      press(ui, 'KeyC');
      press(ui, 'ArrowRight'); press(ui, 'ArrowDown'); for (const c of ['KeyA', 'KeyB', 'Digit7', 'Space', 'KeyZ']) press(ui, c); press(ui, 'Backspace');
      press(ui, 'ArrowDown'); press(ui, 'ArrowRight'); press(ui, 'ArrowDown'); press(ui, 'ArrowRight'); press(ui, 'ArrowDown'); press(ui, 'ArrowRight'); press(ui, 'Enter');
      const cr = mock.last('create')?.args[0]; const okCreate = eq(cr, { mode: '5v5', difficulty: 'hard', public: false, seat: 'auto', ai: 'open', name: 'AB7' });
      // create with defaults and no name: no name key at all
      press(ui, 'KeyC'); press(ui, 'Enter'); const cr2 = mock.last('create')?.args[0]; const okDefaults = eq(cr2, { mode: '3v3', difficulty: 'normal', public: true, seat: 'auto', ai: 'fill' });
      // a 1v1 waits for a player unless you say otherwise: Left twice = 1v1, the seats field flips by itself
      press(ui, 'KeyC'); press(ui, 'ArrowLeft'); press(ui, 'ArrowLeft'); press(ui, 'Enter'); const cr3 = mock.last('create')?.args[0]; const ok1v1 = eq(cr3, { mode: '1v1', difficulty: 'normal', public: true, seat: 'auto', ai: 'open' });
      // Esc in the form cancels the form only; Esc again closes the screen
      press(ui, 'KeyC'); press(ui, 'Escape'); const stillOpen = ui.screen === 'browser'; press(ui, 'Escape'); const closed = ui.screen === 'none';
      const swallow = (() => { ui.open('browser'); const r = ['KeyP', 'KeyJ', 'Space', 'Tab'].every((c) => ui.key(c, true)); ui.close(); return r; })();
      const ok = okJoin && okWatch && okUp && okQuick && okRefresh && okCreate && okDefaults && ok1v1 && stillOpen && closed && swallow;
      return { ok, okJoin, okWatch, okUp, okQuick, okRefresh, okCreate, okDefaults, ok1v1, stillOpen, closed, swallow, create: cr, create1v1: cr3, order };
    });
  },

  // the roster: take (AI seat only), leave, swap team, Style, tags; humans and reconnecting seats cannot be taken
  rosterKeys() {
    return withSoft(() => {
      const { mock, ui } = mk(live());
      ui.update(0.1); ui.open('roster');
      const out = {};
      // opens on your own seat (team 0, row 1); Down = row 2 (AI, slot 2), Enter takes it
      press(ui, 'ArrowDown'); press(ui, 'Enter'); out.take = mock.last('requestSlot')?.args;
      press(ui, 'ArrowRight'); press(ui, 'ArrowUp'); press(ui, 'ArrowUp'); press(ui, 'Enter'); out.takeB = mock.last('requestSlot')?.args;     // team 1 row 0 = slot 3 (AI)
      const n0 = mock.count('requestSlot'); press(ui, 'ArrowDown'); press(ui, 'Enter'); out.recoveryBlocked = mock.count('requestSlot') === n0;  // slot 4: reconnecting
      press(ui, 'ArrowLeft'); press(ui, 'ArrowUp'); press(ui, 'ArrowUp'); press(ui, 'Enter'); out.humanBlocked = mock.count('requestSlot') === n0;
      press(ui, 'KeyX'); out.leave = mock.count('releaseSlot');
      press(ui, 'KeyT'); out.swap = mock.last('requestSlot')?.args;
      press(ui, 'KeyE'); out.style = mock.last('pickStyle')?.args; press(ui, 'KeyQ'); press(ui, 'KeyQ'); out.styleBack = mock.last('pickStyle')?.args;
      press(ui, 'KeyN'); const tags = ui.settings.tags;
      const closeTab = (() => { press(ui, 'Tab'); return ui.screen === 'none'; })();
      const ok = eq(out.take, [2, 0]) && eq(out.takeB, [3, 1]) && out.recoveryBlocked && out.humanBlocked && out.leave === 1 && eq(out.swap, ['auto', 1]) && eq(out.style, ['lock']) && eq(out.styleBack, ['jackpot']) && tags === 'all' && closeTab;
      return { ok, ...out, tags, closeTab };
    });
  },

  // directive 10: the room's list holds all 12 Styles (+ neutral). E steps through every one of them once, in order, and
  // wraps back to your own; Q steps back; the roster draws with a vol III Style picked. (The fixed lists in
  // ui/net/scenarios.js STYLES and ui/net/index.js FALLBACK_STYLES still name only the first eight - see styles3-qa.md.)
  styleCycle12() {
    return withSoft(() => {
      const L = MOCK_STYLE_IDS.map((id) => ({ id, name: id.toUpperCase() }));
      const mock = createMockClient(live());
      const ui = installNetUI({ KITS: {} }, { client: mock, hooks: { styles: () => L, reload() {} } });
      ui.update(0.1); ui.open('roster');
      const seen = [];
      for (let i = 0; i < L.length; i++) { press(ui, 'KeyE'); seen.push(mock.last('pickStyle')?.args?.[0]); }
      press(ui, 'KeyQ'); const back = mock.last('pickStyle')?.args?.[0];
      const cv = new SoftCanvas(480, 270).record(); ui.update(0.1); ui.draw(cv, 480, 270);
      const all = new Set(seen), vol3 = ['ace', 'star', 'gold', 'thief'].every((id) => all.has(id));
      const ok = L.length === 13 && all.size === 13 && seen[seen.length - 1] === 'sniper' && seen[0] === 'lock' && vol3 && back === 'jackpot' && cv.log.length > 0;
      return { ok, n: L.length, seen, back, draws: cv.log.length };
    });
  },

  // F switches the AI of a free seat (an AI seat off, an open seat on, never a person's); L leaves the room from the roster and from
  // the server list; the list stays open inside a room, and L does nothing there once you are out
  aiAndLeaveKeys() {
    return withSoft(() => {
      const r = roster3v3(); r[3] = seat(3, 1, 'PG', 'jackpot', 'vacant');
      const { mock, ui } = mk(live({ roster: r }));
      ui.update(0.1); ui.open('roster');
      const out = {};
      press(ui, 'KeyF'); out.humanBlocked = mock.count('setSeatAI') === 0;                                          // opens on your own seat
      press(ui, 'ArrowDown'); press(ui, 'KeyF'); out.off = mock.last('setSeatAI')?.args;                             // slot 2: an AI
      press(ui, 'ArrowRight'); press(ui, 'ArrowUp'); press(ui, 'ArrowUp'); press(ui, 'KeyF'); out.on = mock.last('setSeatAI')?.args;   // slot 3: open
      press(ui, 'ArrowDown'); press(ui, 'KeyF'); out.recoveryBlocked = mock.count('setSeatAI') === 2;                // slot 4: reconnecting
      press(ui, 'KeyL'); out.left = mock.count('leave'); out.closed = ui.screen === 'none';
      ui.open('browser'); ui.update(0.1); out.staysOpen = ui.screen === 'browser';
      press(ui, 'KeyL'); out.left2 = mock.count('leave');
      mock.set({ room: null, phase: 'lobby', role: 'none', seat: null, roster: [] }); ui.update(0.1); press(ui, 'KeyL'); out.noRoom = mock.count('leave') === 2 && ui.screen === 'browser';
      const ok = out.humanBlocked && eq(out.off, [2, false]) && eq(out.on, [3, true]) && out.recoveryBlocked && out.left === 1 && out.closed && out.staysOpen && out.left2 === 2 && out.noRoom;
      return { ok, ...out };
    });
  },

  // a spectator reaches the roster with Tab; spectator follow keys set ui.spectate; leaving needs a seat
  spectatorKeys() {
    return withSoft(() => {
      const r = roster3v3(); r[1] = seat(1, 0, 'SG', 'sniper', 'ai');
      const { mock, ui } = mk(live({ roster: r, role: 'spectator', seat: null, session: 's-me' }));
      ui.update(0.1);
      const out = {};
      out.start = ui.spectate.mode;
      press(ui, 'Period'); out.next = ui.spectate; press(ui, 'Period'); out.next2 = ui.spectate; press(ui, 'Comma'); out.prev = ui.spectate;
      press(ui, 'Slash'); out.ball = ui.spectate; press(ui, 'KeyM'); out.free = ui.spectate;
      press(ui, 'Tab'); out.tab = ui.screen; press(ui, 'KeyX'); out.noLeave = mock.count('releaseSlot') === 0;
      press(ui, 'Enter'); out.takes = mock.last('requestSlot')?.args;                      // opens on the first seat (slot 0: a human): blocked
      press(ui, 'ArrowDown'); press(ui, 'Enter'); out.take2 = mock.last('requestSlot')?.args;
      const ok = out.start === 'ball' && out.next.mode === 'player' && out.next.slot === 0 && out.next2.slot === 1 && out.prev.slot === 0 && out.ball.mode === 'ball' && out.free.mode === 'free'
        && out.tab === 'roster' && out.noLeave && out.takes === undefined && eq(out.take2, [1, 0]);
      return { ok, ...out };
    });
  },

  // no gameplay key is taken while the match is live and no screen is open (and the key-ups are never swallowed)
  gameKeysPassThrough() {
    return withSoft(() => {
      const leaks = [];
      for (const role of ['player', 'spectator', 'none']) for (const phase of ['live', 'catchup', 'lobby', 'offline', 'connecting']) {
        const { ui } = mk(live({ role, phase }));
        ui.update(0.1);
        for (const code of GAMEPLAY) { const d = ui.key(code, true), u = ui.key(code, false); if (d !== false || u !== false) leaks.push(`${role}/${phase}/${code}`); }
        if (ui.blocksGame()) leaks.push(`${role}/${phase}/blocks`);
      }
      // Tab with no room (offline / single player) is the game's; F2 and F8 are ours
      const solo = mk({ phase: 'offline', room: null, role: 'none' }); const tabSolo = solo.ui.key('Tab', true);
      const f = mk(live()); const f8 = f.ui.key('F8', true); f.ui.key('F8', false); const dev1 = f.ui.screen; const f8b = f.ui.key('F8', true); f.ui.key('F8', false);
      const f2 = f.ui.key('F2', true); f.ui.key('F2', false); const br = f.ui.screen, blocks = f.ui.blocksGame(); f.ui.key('F2', true); f.ui.key('F2', false);
      // a held WASD: its key-up reaches the game even if a screen opened meanwhile
      const h = mk(live()); h.ui.key('KeyW', true); h.ui.open('roster'); const heldUp = h.ui.key('KeyW', false);
      const ok = !leaks.length && tabSolo === false && f8 && dev1 === 'dev' && f8b && f.ui.screen === 'none' && f2 && br === 'browser' && blocks && heldUp === false;
      return { ok, leaks: leaks.slice(0, 6), tabSolo, dev1, br, blocks, heldUp };
    });
  },

  // the dev panel drives client.debug and the forced desync
  devPanel() {
    return withSoft(() => {
      const { mock, ui } = mk(live());
      ui.open('dev'); const out = { screen: ui.screen };
      press(ui, 'ArrowRight'); press(ui, 'ArrowRight'); out.latency = mock.debug.latency;
      press(ui, 'ArrowDown'); for (let i = 0; i < 4; i++) press(ui, 'ArrowRight'); out.jitter = mock.debug.jitter;
      press(ui, 'ArrowDown'); for (let i = 0; i < 3; i++) press(ui, 'ArrowRight'); out.loss = mock.debug.loss;
      press(ui, 'ArrowLeft'); out.loss2 = mock.debug.loss;
      press(ui, 'ArrowDown'); press(ui, 'ArrowRight'); out.reorder = mock.debug.reorder;
      press(ui, 'ArrowDown'); press(ui, 'Enter'); out.desync = mock.count('debug.desync');
      for (let i = 0; i < 100; i++) { mock.state.rtt = 30 + i; ui.update(0.26); }
      const graph = ui.dev.state.rtt.length;
      const passes = ui.key('KeyW', true) === false;                  // the panel still lets you play
      press(ui, 'Escape');
      const ok = out.screen === 'dev' && out.latency === 20 && out.jitter === 20 && out.loss === 0.03 && out.loss2 === 0.02 && out.reorder === 0.01 && out.desync === 1 && graph === 90 && passes && ui.screen === 'none';
      return { ok, ...out, graph, passes };
    });
  },

  // the mouse: buttons, rows (double click joins), seats, the dev panel; the wheel scrolls; a screen swallows clicks over it
  mouse() {
    return withSoft(() => {
      const W = 551, H = 226, cv = new SoftCanvas(W, H);
      const { mock, ui } = mk({ rooms: Array.from({ length: 20 }, (_, i) => room({ id: 'm' + i, name: 'COURT ' + i })) });
      ui.open('browser'); ui.update(0.1); ui.draw(cv, W, H);
      const z = (id) => ui.browser.zones.list.find((q) => q.id === id), mid = (q) => [q.x + (q.w >> 1), q.y + (q.h >> 1)];
      const out = {};
      ui.mouse(...mid(z('quick')), 'down'); out.quick = mock.last('join')?.args;
      const row = ui.browser.zones.list.find((q) => q.id === 'row' && q.data === 2);
      ui.mouse(...mid(row), 'move'); ui.mouse(...mid(row), 'down'); ui.update(0.05); ui.mouse(...mid(row), 'down'); out.dbl = mock.last('join')?.args;
      const top0 = ui.browser.state.top; ui.mouse(100, 100, 'wheel', 1); out.scrolled = ui.browser.state.top > top0;
      ui.mouse(...mid(z('create')), 'down'); ui.draw(cv, W, H); out.form = !!ui.browser.state.form;
      ui.mouse(...mid(z('submit')), 'down'); out.created = mock.count('create');
      ui.close();
      // roster
      mock.set(live()); ui.update(0.1); ui.open('roster'); ui.draw(cv, W, H);
      const seatZ = ui.roster.zones.list.filter((q) => q.id === 'seat').find((q) => q.data.slot === 3);
      ui.mouse(...mid(seatZ), 'down'); ui.update(0.05); ui.mouse(...mid(seatZ), 'down'); out.seat = mock.last('requestSlot')?.args;
      ui.draw(cv, W, H); ui.mouse(...mid(ui.roster.zones.list.find((q) => q.id === 'leave')), 'down'); out.leave = mock.count('releaseSlot');
      ui.draw(cv, W, H); ui.mouse(...mid(ui.roster.zones.list.find((q) => q.id === 'next')), 'down'); out.style = mock.last('pickStyle')?.args;
      const outside = ui.mouse(2, 2, 'down'); ui.close();
      const none = ui.mouse(10, 10, 'down');
      const ok = eq(out.quick, ['*', { seat: 'auto' }]) && out.dbl?.[0] === sortRooms(mock.state.rooms.map(normRoom))[2].id && out.scrolled && out.form && out.created === 1 && eq(out.seat, [3, 1]) && out.leave === 1 && eq(out.style, ['lock']) && none === false;
      return { ok, ...out, outside, none };
    });
  },

  // names are untrusted: clamped, stripped to what the font draws, swears bleeped; hostile data draws inside the canvas
  hostileNames() {
    return withSoft(() => {
      const bad = ['A'.repeat(5000), '\u{1F525}\u{1F525}\u{1F525}', 'a\u0000b\u0007c\u001bd‮e', 'ทดสอบ', 'Ź̂̃̄algo', '  \t\n  ', 'fuck you', 'S H I T', '<script>alert(1)</script>', '\u{1F468}‍\u{1F469}‍\u{1F467} FAMILY', String.fromCharCode(0xd800) + 'x'];
      const allowed = /^[A-Z0-9 .,:!?'"\-+&/()%]*$/;
      const cleaned = bad.map((s) => clean(s, 12, 'PLAYER'));
      const okClean = cleaned.every((c) => c.length <= 12 && c.length > 0 && allowed.test(c));
      const bleeped = !clean('fuck you', 12).includes('FUCK');
      // the same strings through the whole UI: rooms, roster names, notifications, status, tags
      const W = 480, H = 270, cv = new SoftCanvas(W, H).record();
      const r = bad.slice(0, 6).map((s, i) => seat(i, i < 3 ? 0 : 1, ['PG', 'SG', 'C'][i % 3], 'flash', 'human', s, 's' + i));
      const { mock, ui } = mk(live({ roster: r, seat: 0, session: 's0', members: bad.map((s, i) => ({ session: 's' + i, name: s })), server: { name: bad[0], url: '' }, rooms: bad.map((s, i) => room({ id: 'h' + i, name: s, mode: s, state: s, score: [s, s], clock: s, tickMs: NaN, spectators: -5, members: 1e9 })) }));
      let threw = null;
      try {
        ui.update(0.1); mock.set({ roster: r.map((e, i) => ({ ...e, controller: i % 2 ? 'recovery' : 'human', name: bad[(i + 3) % bad.length] })) }); ui.update(0.1);
        ui.notify(bad[0], 'warn'); ui.notify(bad[1], 'info'); mock.reject(bad[8]);
        for (const s of ['browser', 'roster']) { ui.open(s); ui.draw(cv, W, H); }
        ui.close(); ui.nameTags(r.map((e) => ({ slot: e.slot })), () => ({ x: 3, y: 4 })); ui.draw(cv, W, H);
      } catch (e) { threw = e.message; }
      const a = audit(cv, W, H);
      const ok = okClean && bleeped && !threw && !a.frac && !a.outside && !a.bad;
      return { ok, okClean, bleeped, threw, cleaned: cleaned.slice(0, 5), ...a, rejectPlain: plainReject('room-full') };
    });
  },

  // the notification feed is bounded, de-duplicated and drawn at most FEED_MAX lines
  feedBounded() {
    return withSoft(() => {
      const { mock, ui } = mk(live());
      ui.update(0.1);
      for (let i = 0; i < 1000; i++) ui.notify('MESSAGE ' + i, 'info');
      const kept = ui.env.feed.length;
      for (let i = 0; i < 50; i++) ui.notify('SAME LINE', 'warn');
      const dedup = ui.env.feed.filter((n) => n.text === 'SAME LINE').length;
      const cv = new SoftCanvas(480, 270).record(); ui.draw(cv, 480, 270);
      const shown = ui.env.feed.filter((n) => ui.env.t - n.t0 < n.life).slice(-FEED_MAX).length;
      for (let i = 0; i < 40; i++) ui.update(0.25); const expired = ui.env.feed.filter((n) => ui.env.t - n.t0 < n.life).length;
      // a long run of roster churn keeps it bounded too
      let r = roster3v3();
      for (let i = 0; i < 400; i++) { r = r.map((e, k) => (k === 2 ? { ...e, controller: i % 2 ? 'human' : 'ai', name: 'N' + i, session: i % 2 ? 's' + i : '' } : e)); mock.set({ roster: r }); ui.update(0.05); }
      const after = ui.env.feed.length;
      return { ok: kept <= FEED_KEEP && dedup === 1 && shown <= FEED_MAX && expired === 0 && after <= FEED_KEEP, kept, dedup, shown, expired, after, FEED_KEEP, FEED_MAX };
    });
  },

  // the feed words for seat changes, rejects and the banners' triggers
  feedWords() {
    return withSoft(() => {
      const { mock, ui } = mk(live({ seat: 1, session: 's-you' }));
      ui.update(0.1);
      const say = () => ui.env.feed.map((n) => n.text);
      let r = roster3v3();
      r[2] = { ...r[2], controller: 'human', name: 'DEV', session: 's-dev' }; mock.set({ roster: [...r] }); ui.update(0.1);
      r[0] = { ...r[0], controller: 'recovery' }; mock.set({ roster: [...r] }); ui.update(0.1);
      r[0] = { ...r[0], controller: 'human' }; mock.set({ roster: [...r] }); ui.update(0.1);
      r[4] = { ...r[4], controller: 'ai', session: '' }; mock.set({ roster: [...r] }); ui.update(0.1);
      mock.set({ role: 'spectator' }); ui.update(0.1);
      mock.reject('room-full'); mock.reject('already-seated');
      const words = say();
      const want = ['DEV TOOK C', 'KAI DISCONNECTED - SEAT HELD', 'KAI RECONNECTED', 'MIRA LEFT - AI TOOK OVER', 'YOU ARE SPECTATING', 'THAT ROOM IS FULL', 'YOU ALREADY HAVE A SEAT'];
      const missing = want.filter((w) => !words.includes(w));
      // reload needed: a build mismatch shows the overlay, blocks the game and Enter reloads
      mock.reject('build-mismatch'); const reload = ui.reloadNeeded && ui.blocksGame(); const took = ui.key('Enter', true) && mock.reloaded === true;
      return { ok: !missing.length && reload && took, missing, words, reload, took };
    });
  },

  // name tags: humans (and you) by default, AI only when asked, none when off; behind-the-screen anchors are skipped
  nameTags() {
    return withSoft(() => {
      const { mock, ui } = mk(live());
      const ath = roster3v3().map((e) => ({ slot: e.slot })).concat([{ slot: 99 }, { slot: 0, off: true }]);
      const at = (a) => (a.off ? null : { x: 100 + a.slot * 20, y: 50 });
      const by = () => ui.nameTags(ath, at).map((t) => t.text).join(',');
      const humans = by(); ui.settings.tags = 'all'; const all = by(); ui.settings.tags = 'off'; const off = by();
      ui.settings.tags = 'humans'; mock.set({ phase: 'offline', room: null }); const solo = by();
      return { ok: humans === 'KAI,YOU,MIRA' && all.split(',').filter((x) => x === 'AI').length === 3 && off === '' && solo === '', humans, all, off, solo };
    });
  },

  // the connection states: banners appear for catching up, reconnecting, high latency; reload blocks; offline draws nothing extra
  banners() {
    return withSoft(() => {
      const count = (mut) => { const { mock, ui } = mk(live()); ui.update(0.1); mut(mock, ui); ui.update(0.1); const cv = new SoftCanvas(480, 270).record(); ui.draw(cv, 480, 270); return cv.log.length; };
      const base = count(() => {});
      const catchup = count((m) => m.set({ phase: 'catchup', behind: 900 }));
      const recon = count((m, u) => { m.set({ phase: 'offline' }); u.update(0.1); m.set({ phase: 'connecting' }); });
      const ping = count((m) => m.set({ rtt: 300, loss: 0.1 }));
      const solo = (() => { const { ui } = mk({ phase: 'offline', room: null, role: 'none' }); ui.update(0.1); const cv = new SoftCanvas(480, 270).record(); ui.draw(cv, 480, 270); return cv.log.length; })();
      return { ok: catchup > base && recon > base && ping > base && solo === 0, base, catchup, recon, ping, solo };
    });
  },
};
