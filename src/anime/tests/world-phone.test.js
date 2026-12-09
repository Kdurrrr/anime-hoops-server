// world-phone (directive 11 W5: src/anime/ui/phone/*), headless: `node tools/anime-test.mjs world-phone`.
// The phone runs on a small DOM (ui/phone/dom-shim.js: no layout, canvases that draw nothing) against the mock world
// client (ui/phone/mock-client.js, a pretend server answering at once). Checks: open / close, app navigation and back,
// the room list patched in place (same row elements, scroll and selection kept), search and filters, the create form's
// validation and its call, host-only controls (read-only for others), the map locked during a match (next map instead),
// slot claims never offered on another player's slot, Style / Zone picks changing only their half, the input matrix,
// clicks not reaching the game, reasons as friendly notes, and the fallbacks to today's client methods.
import { installDom } from '../ui/phone/dom-shim.js';

installDom();
const { createPhone } = await import('../ui/phone/index.js');
const { createWorldMock } = await import('../ui/phone/mock-client.js');
const { resetRoomsMemo, roomsMemo } = await import('../ui/phone/apps-rooms.js');
const { validateCreate, filterRooms, normListRoom, readWorld, friendly, call } = await import('../ui/phone/model.js');

const STYLES = [
  { id: 'flash', name: 'FLASH', title: 'the fastest', palette: { main: '#ffd36b' }, blurb: 'speed', moves: [['C', 'blink'], ['V', 'rush']], awakening: 'LIGHTSPEED', zones: [{ id: 'zFlash', name: 'TAILWIND', blurb: 'faster' }] },
  { id: 'sniper', name: 'SNIPER', title: 'range', palette: { main: '#7fd0ff' }, moves: [['C', 'scope']], zones: [{ id: 'zSnipe', name: 'EAGLE EYE' }] },
  { id: 'thief', name: 'THIEF', title: 'hands', palette: { main: '#b18cff' }, moves: [], zones: [{ id: 'zDevour', name: 'DEVOUR', components: [{ id: 'grow', text: 'grows on steals' }, { id: 'pillage', text: 'pillage takes more', style: 'thief' }] }] },
];
const ZONES = STYLES.flatMap((s) => s.zones.map((z) => ({ ...z, style: s.id })));
const GAMEPLAY = ['KeyW', 'KeyA', 'KeyS', 'KeyD', 'ShiftLeft', 'KeyQ', 'KeyK', 'KeyJ', 'Space', 'KeyE', 'KeyL', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'KeyC', 'KeyV', 'KeyB', 'KeyT', 'KeyG', 'KeyZ', 'Enter', 'Escape', 'Tab', 'Digit1'];
const WALK = new Set(['KeyW', 'KeyA', 'KeyS', 'KeyD']);

const mk = (o = {}) => {
  resetRoomsMemo();
  const mock = o.mock || createWorldMock(o.mockOpts);
  let closed = 0;
  const phone = createPhone({ client: mock, styles: STYLES, zones: ZONES, onClose: () => { closed++; }, ...(o.phone || {}) });
  return { mock, phone, closed: () => closed, page: () => phone.el.querySelector('.ph-body') };
};
const byLabel = (root, label, cls = '') => root.querySelectorAll(`${cls || '.pk-btn, .pk-danger, .pk-row, .pp-field'}`).find((e) => e.dataset.label === label) || null;
const type = (phone, s) => { for (const ch of s) phone.key(ch === ' ' ? 'Space' : `Key${ch.toUpperCase()}`, true, ch); };
const rowsOf = (page) => page.querySelectorAll('.pp-room');
const done = (phone) => { phone.dispose(); };

export const tests = {
  openClose() {
    const { phone, closed } = mk();
    const r0 = !phone.isOpen && !phone.el.classList.contains('open');
    phone.open(); const r1 = phone.isOpen && phone.el.classList.contains('open') && phone.app === null;
    phone.show('rooms'); const r2 = phone.app === 'rooms';
    phone.close(); const r3 = !phone.isOpen && closed() === 1 && !phone.el.classList.contains('open');
    phone.toggle(); const r4 = phone.isOpen && phone.app === null;           // (re-opening lands on the home screen)
    phone.key('Escape', true); const r5 = !phone.isOpen && closed() === 2;
    phone.key('Escape', true); const r6 = phone.isOpen;                      // (Esc opens it too)
    done(phone);
    return { ok: r0 && r1 && r2 && r3 && r4 && r5 && r6, r: [r0, r1, r2, r3, r4, r5, r6] };
  },

  navigation() {
    const { phone, page } = mk();
    phone.open();
    const grid = phone.el.querySelectorAll('.ph-app'), ids = grid.map((a) => a.dataset.app);
    grid.find((a) => a.dataset.app === 'styles').click(); const a1 = phone.app === 'styles' && phone.el.querySelector('.ph-open').classList.contains('on') && phone.el.querySelector('.ph-home').classList.contains('away');
    phone.el.querySelector('.ph-back').click(); const a2 = phone.app === null && !phone.el.querySelector('.ph-open').classList.contains('on');
    phone.show('rooms'); rowsOf(page())[0].click(); const a3 = phone.app === 'rooms' && phone.sub === 'details';
    phone.key('Backspace', true); const a4 = phone.app === 'rooms' && phone.sub === null;               // back: the list
    phone.key('Backspace', true); const a5 = phone.app === null && phone.isOpen;                        // back: home
    phone.show('zones'); phone.el.querySelector('.ph-homebar').click(); const a6 = phone.app === null && phone.isOpen;
    phone.el.querySelector('.ph-homebar').click(); const a7 = !phone.isOpen;                           // (the home bar on home: put it away)
    // the arrows step a highlight; Enter taps it
    phone.open(); phone.key('ArrowDown', true); const f1 = phone.el.querySelectorAll('.pad-focus').length === 1;
    phone.key('Enter', true); const a8 = phone.app === 'rooms';                                         // (the first app, Rooms)
    done(phone);
    return { ok: ids.join() === 'rooms,room,host,character,styles,zones,settings,loadout' && a1 && a2 && a3 && a4 && a5 && a6 && a7 && f1 && a8, ids, r: [a1, a2, a3, a4, a5, a6, a7, f1, a8] };
  },

  roomListPatchesInPlace() {
    const { phone, mock, page } = mk();
    phone.open(); phone.show('rooms');
    const p = page(), before = rowsOf(p), sun = before.find((r) => r.dataset.id === 'r-sun');
    roomsMemo.sel = 'r-sun'; phone.refresh();
    p.scrollTop = 57;
    const l4 = sun.children[3], k0 = l4.dataset.k;
    mock.patchRoom('r-sun', { score: [20, 11], clock: 90, spectators: 4 });
    const after = rowsOf(p), same = after.length === before.length && after.every((r, i) => r === before[i]);
    const repainted = l4.dataset.k !== k0 && /20-11/.test(l4.dataset.k);
    const kept = p.scrollTop === 57 && sun.classList.contains('on');
    mock.addRoom({ id: 'r-new', name: 'NEW ONE', hostName: 'IKE', players: 1, maxPlayers: 4, map: 'beach', phase: 'lobby', format: '1v1', openSlots: 1 });
    const grown = rowsOf(p).length === before.length + 1 && before.every((r) => rowsOf(p).includes(r));
    mock.removeRoom('r-wood');
    const shrunk = rowsOf(p).length === before.length && !rowsOf(p).some((r) => r.dataset.id === 'r-wood') && rowsOf(p).includes(sun);
    // a list call went out when Rooms opened; refresh asks again
    const lists = mock.count('list'); byLabel(p, 'refresh').click(); const refreshed = mock.count('list') === lists + 1;
    done(phone);
    return { ok: same && repainted && kept && grown && shrunk && refreshed, rows: before.length, same, repainted, kept, grown, shrunk, refreshed };
  },

  searchAndFilters() {
    const { phone, page } = mk();
    phone.open(); phone.show('rooms');
    const p = page(), all = rowsOf(p).length;
    const search = byLabel(p, 'search name, host or id', '.pp-field');
    search.click(); const typing = phone.typing && phone.inputBlocked('KeyW');
    type(phone, 'wood'); const byName = rowsOf(p).map((r) => r.dataset.id).sort().join();
    for (let i = 0; i < 4; i++) phone.key('Backspace', true);
    type(phone, 'dex'); const byHost = rowsOf(p).map((r) => r.dataset.id).join();
    phone.key('Enter', true); const ended = !phone.typing && !phone.inputBlocked('KeyW');
    roomsMemo.q = ''; phone.refresh();
    // the filters, through the model (the same function the page uses) and through the page
    const L = (mock) => mock;
    const list = createWorldMock().state.rooms.map(normListRoom);
    const fSpace = filterRooms(list, '', { space: true }).map((r) => r.id);
    const fForest = filterRooms(list, '', { map: 'forest' }).map((r) => r.id).sort().join();
    const fLobby1v1 = filterRooms(list, '', { phase: 'lobby', format: '1v1' }).map((r) => r.id).join();
    const fOpen = filterRooms(list, '', { positions: true }).map((r) => r.id);
    roomsMemo.f.map = 'court'; phone.refresh(); const pageCourt = rowsOf(p).map((r) => r.dataset.id).sort().join();
    done(phone);
    const ok = all === 6 && typing && byName === 'r-hard,r-wood' && byHost === 'r-hard' && ended && !fSpace.includes('r-hard') && fSpace.length === 5 && fForest === 'r-camp,r-wood' && fLobby1v1 === 'r-wood'
      && !fOpen.includes('r-hard') && !fOpen.includes('r-camp') && pageCourt === 'r-gym,r-hard' && L;
    return { ok, all, byName, byHost, fSpace, fForest, fLobby1v1, fOpen, pageCourt };
  },

  createForm() {
    const v = [
      validateCreate({ name: 'Good Run', map: 'beach', format: '3v3', maxPlayers: 6, aiPlan: 'open', pub: true, jerseys: true }),
      validateCreate({ name: 'bad<name>', map: 'beach', format: '3v3', maxPlayers: 6, aiPlan: 'fill' }),
      validateCreate({ name: 'x'.repeat(17), map: 'beach', format: '3v3', maxPlayers: 6, aiPlan: 'fill' }),
      validateCreate({ name: '', map: 'moon', format: '3v3', maxPlayers: 6, aiPlan: 'fill' }),
      validateCreate({ name: '', map: 'court', format: '3v3', maxPlayers: 4, aiPlan: 'open' }),      // 3v3 with no AI needs 6
      validateCreate({ name: '', map: 'court', format: '3v3', maxPlayers: 4, aiPlan: 'fill' }),      // (with AI, 4 is fine)
      validateCreate({ name: '', map: 'court', format: '3v3', maxPlayers: 13, aiPlan: 'fill' }),
      validateCreate({ name: '', map: 'court', format: '4v4', maxPlayers: 8, aiPlan: 'fill' }),
    ];
    const unit = v[0].ok && v[0].opts.name === 'Good Run' && v[0].opts.maxPlayers === 6 && v[0].opts.stage === 'beach' && v[0].opts.plan.every((p) => p.ctl === 'open') && !v[1].ok && v[1].errors.name && !v[2].ok && v[2].errors.name && v[3].errors.map && v[4].errors.maxPlayers && v[5].ok && !('name' in v[5].opts) && v[6].errors.maxPlayers && v[7].errors.format;
    // through the page: a bad name is refused (no call), a good one creates the room, and the phone goes to Host
    const { phone, mock, page } = mk();
    phone.open(); phone.show('rooms', 'create');
    const p = page();
    byLabel(p, `${String(phone._ctx.world().me.name || 'MY').replace(/[^A-Za-z0-9 ]/g, '').trim().slice(0, 11) || 'MY'} ROOM`, '.pp-field').click(); type(phone, 'ok'); phone.key('Digit1', true, '<'); phone.key('Enter', true);
    byLabel(p, 'create room').click(); const refused = mock.count('createRoom') === 0 && p.querySelectorAll('.pp-err').some((e) => e.dataset.k);
    roomsMemo.form.name = 'Sunday'; roomsMemo.form.map = 'forest'; roomsMemo.form.format = '2v2'; roomsMemo.form.aiPlan = 'fill';
    byLabel(p, 'create room').click();
    const args = mock.last('createRoom')?.args[0];
    const sent = args && args.name === 'Sunday' && args.stage === 'forest' && args.format === '2v2' && args.maxPlayers === 6 && args.public === true && args.jerseys === true && args.plan?.length === 4 && args.plan.every((p) => p.ctl === 'ai') && args.plan[2].team === 1;
    const went = phone.app === 'host' && readWorld(mock).room?.isHost === true;
    done(phone);
    return { ok: unit && refused && sent && went, unit, refused, sent, went, args };
  },

  hostOnlyControls() {
    // a guest in someone else's room: the Host app shows, but nothing in it changes anything
    const { phone, mock, page } = mk();
    mock.joinRoom('r-wood', {});
    phone.open(); phone.show('host');
    const p = page(), w = readWorld(mock);
    const guest = w.where === 'room' && !w.room.isHost;
    const start = byLabel(p, 'start match'), disabled = !!start && start.classList.contains('dis');
    const swDis = p.querySelectorAll('.pk-row.click').filter((r) => ['jerseys', 'public', 'join mid-match'].includes(r.dataset.label)).every((r) => r.classList.contains('pp-dis'));
    const segDis = p.querySelectorAll('.pk-seg .pk-btn').every((b) => b.classList.contains('dis'));
    const calls0 = mock.calls.length;
    start.click(); p.querySelectorAll('.pk-row.click').find((r) => r.dataset.label === 'jerseys').click();
    const mapCard = p.querySelectorAll('.pk-map').find((c) => c.dataset.map === 'beach'); mapCard.click(); mapCard.click();
    const noCalls = mock.calls.length === calls0 && !mock.count('startMatch') && !mock.count('setConfig');
    const handover = p.querySelectorAll('.pk-danger').filter((d) => /^make /.test(d.dataset.label || '')).every((d) => d.classList.contains('pp-dis'));
    done(phone);
    // the host: the same controls work
    const h = mk(); h.mock.createRoom(validateCreate({ name: 'MINE', map: 'court', format: '3v3', maxPlayers: 6, aiPlan: 'fill', pub: true, jerseys: true }).opts);
    h.phone.open(); h.phone.show('host');
    const q = h.page(), s2 = byLabel(q, 'start match'), enabled = s2 && !s2.classList.contains('dis');
    q.querySelectorAll('.pk-row.click').find((r) => r.dataset.label === 'jerseys').click();
    const cfg = h.mock.last('setConfig')?.args[0];
    // the slot plan: tap a free slot's control: AI -> open
    const planBtn = q.querySelectorAll('.pp-slot .act .pk-btn')[1]; planBtn.click();
    const plan = h.mock.last('setSlots')?.args[0];
    s2.click(); const started = h.mock.count('startMatch') === 1 && readWorld(h.mock).room.phase === 'match';
    done(h.phone);
    return { ok: guest && disabled && swDis && segDis && noCalls && handover && enabled && cfg?.jerseys === false && plan?.[1]?.ctl === 'open' && plan?.[0]?.ctl === 'ai' && plan.length === 6 && started, guest, disabled, swDis, segDis, noCalls, handover, enabled, cfg, planSlot1: plan?.[1], started };
  },

  mapLockedInMatch() {
    const { phone, mock, page } = mk();
    mock.createRoom(validateCreate({ name: 'MINE', map: 'court', format: '1v1', maxPlayers: 4, aiPlan: 'fill' }).opts);
    phone.open(); phone.show('host');
    let p = page();
    const beach = () => p.querySelectorAll('.pk-map').find((c) => c.dataset.map === 'beach');
    beach().click(); const armedOnly = mock.count('setConfig') === 0 && beach().classList.contains('armed');
    beach().click(); const lobbyMap = mock.last('setConfig')?.args[0];
    byLabel(p, 'start match').click();
    p = page();                                         // (the Host page reshapes itself for the match)
    const forest = p.querySelectorAll('.pk-map').find((c) => c.dataset.map === 'forest');
    forest.click(); forest.click();
    const matchMap = mock.last('setConfig')?.args[0];
    const w = readWorld(mock);
    const endBtn = byLabel(p, 'End match'); endBtn.click(); endBtn.click();
    const after = readWorld(mock);
    done(phone);
    const queued = phone.notes.includes('map queued: it loads after the match');
    return { ok: armedOnly && lobbyMap?.stage === 'beach' && w.room.phase === 'match' && matchMap?.stage === 'forest' && w.room.map === 'beach' && w.room.nextMap === 'forest' && queued && after.room.phase === 'lobby' && after.room.map === 'forest',
      armedOnly, lobbyMap, matchMap, queued, during: [w.room.map, w.room.nextMap], after: [after.room.phase, after.room.map] };
  },

  roomSlots() {
    // never offer another player's slot; claim an open one; release it
    const { phone, mock, page } = mk();
    mock.joinRoom('r-wood', {});
    phone.open(); phone.show('room');
    const p = page(), w0 = readWorld(mock);
    const rows = p.querySelectorAll('.pp-slot').filter((r) => r.dataset.slot !== undefined);
    const humanRows = w0.slots.filter((s) => s.kind === 'reserved' || s.kind === 'human').map((s) => String(s.slot));
    const noClaimOnHumans = rows.filter((r) => humanRows.includes(r.dataset.slot)).every((r) => !r.querySelector('.act .pk-btn'));
    const open = w0.slots.find((s) => s.kind === 'open');
    rows.find((r) => r.dataset.slot === String(open.slot)).querySelector('.act .pk-btn').click();
    const asked = mock.last('requestSlot')?.args[0] === open.slot && readWorld(mock).me.seat === open.slot;
    const notes = phone.notes.join('|');
    rows.find((r) => r.dataset.slot === String(open.slot)).querySelector('.act .pk-btn').click();
    const released = mock.count('releaseSlot') === 1 && readWorld(mock).me.seat === -1;
    done(phone);
    return { ok: humanRows.length > 0 && noClaimOnHumans && asked && released && /slot granted/.test(notes), humanRows, noClaimOnHumans, asked, released, notes };
  },

  loadoutHalves() {
    const { phone, mock, page } = mk();
    mock.setLoadout({ style: 'flash', zone: 'zFlash' });
    phone.open(); phone.show('styles');
    let p = page();
    // unfold SNIPER and use it: the Zone stays TAILWIND
    const cards = p.querySelectorAll('.pp-card'); cards[1].querySelector('.head').click();
    byLabel(cards[1], 'use this style').click();
    const s = mock.last('setLoadout')?.args[0];
    phone.show('zones'); p = page();
    const zc = p.querySelectorAll('.pp-card');
    // (DEVOUR's pillage part is THIEF's: with SNIPER it's off and says why)
    const devour = zc.find((c) => c.querySelectorAll('.pk-chip').length && c.querySelector('.head'));
    zc[zc.length - 1].querySelector('.head').click();
    byLabel(zc[zc.length - 1], 'use this zone').click();
    const z = mock.last('setLoadout')?.args[0];
    const comps = phone._ctx.you.components('zDevour', 'sniper'), compsT = phone._ctx.you.components('zDevour', 'thief');
    done(phone);
    return { ok: s?.style === 'sniper' && s?.zone === 'zFlash' && z?.style === 'sniper' && z?.zone === 'zDevour' && comps.length === 2 && comps[0].active && !comps[1].active && /THIEF/.test(comps[1].why) && compsT.every((c) => c.active) && !!devour, s, z, comps };
  },

  inputMatrix() {
    const { phone, page } = mk();
    const closed = GAMEPLAY.every((c) => !phone.inputBlocked(c));
    phone.open();
    const open = GAMEPLAY.every((c) => phone.inputBlocked(c) === !WALK.has(c));
    phone.show('rooms'); byLabel(page(), 'search name, host or id', '.pp-field').click();
    const typing = GAMEPLAY.every((c) => phone.inputBlocked(c));
    phone.close();
    const after = !phone.typing && GAMEPLAY.every((c) => !phone.inputBlocked(c));
    // keys the phone takes for itself while open: the arrows, Enter, Backspace, Esc; it leaves WASD alone
    phone.open();
    const takes = ['ArrowUp', 'ArrowDown', 'Enter', 'Backspace'].every((c) => phone.key(c, true) === true) && ['KeyW', 'KeyA', 'KeyS', 'KeyD'].every((c) => phone.key(c, true) === false);
    done(phone);
    return { ok: closed && open && typing && after && takes, closed, open, typing, after, takes };
  },

  clicksStayOnPhone() {
    const { phone } = mk();
    let reached = 0;
    document.body.addEventListener('mousedown', () => { reached++; }); document.body.addEventListener('click', () => { reached++; });
    phone.open(); phone.el.querySelectorAll('.ph-app')[4].click(); phone.el.querySelector('.ph-back').click();
    phone.el.querySelector('.ph-body').click();
    const ok = reached === 0;
    done(phone);
    return { ok, reached };
  },

  notesAndReasons() {
    const { phone, mock } = mk();
    phone.open();
    mock.reject('not-host'); mock.reject('room-full'); mock.reject('some-new-thing');
    mock.joinRoom('r-wood', {});
    mock.world.host = 's-you'; mock.world.isHost = true; mock.emit('host', {}); mock.emit('world', mock.world);
    const n = phone.notes;
    done(phone);
    const ok = n.includes('only the host can do that') && n.includes('that room is full') && n.includes('some new thing') && n.includes('you joined WOODS 1V1') && n.includes('you are the host now') && friendly(undefined) === 'something went wrong';
    return { ok, n };
  },

  fallbacksToTodaysClient() {
    // a client with only today's methods (no world API yet): the phone still joins, watches, leaves and picks a Style
    const calls = [];
    const old = { state: { phase: 'lobby', session: 's', rooms: [], members: [] }, on: () => () => {}, join: (...a) => calls.push(['join', ...a]), spectate: (...a) => calls.push(['spectate', ...a]), leave: () => calls.push(['leave']), pickStyle: (id) => calls.push(['pickStyle', id]), create: (o) => calls.push(['create', o]) };
    call(old, 'joinRoom', 'r1', {}); call(old, 'joinRoom', 'r2', { spectate: true }); call(old, 'leaveRoom'); call(old, 'setLoadout', { style: 'flash', zone: 'z' }); call(old, 'createRoom', { format: '2v2', name: 'X', aiPlan: 'open' });
    const missing = call(old, 'startMatch');
    const ok = JSON.stringify(calls) === JSON.stringify([['join', 'r1', { seat: 'none' }], ['spectate', 'r2', { light: false }], ['leave'], ['pickStyle', 'flash'], ['create', { mode: '2v2', name: 'X', seat: 'auto', ai: 'open' }]]) && missing?.missing === 'startMatch';
    // and the phone itself runs on it (no throw on any app)
    const phone = createPhone({ client: old, styles: STYLES });
    phone.open(); let threw = null;
    for (const a of ['rooms', 'room', 'host', 'character', 'styles', 'zones', 'loadout', 'settings']) { try { phone.show(a); phone.refresh(); } catch (e) { threw = `${a}: ${e.message}`; } }
    phone.dispose();
    return { ok: ok && !threw, calls, threw };
  },
};
