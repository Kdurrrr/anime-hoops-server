// ui/net/scenarios.js - the named situations the lab, the PNG renderer and the tests drive the screens through
// (mock client only). A scenario: { id, title, build(h) } where h = { mock, ui, step(seconds), key(code), tags? }.
// `build` sets the mock's state, opens a screen and may play keys; the runner then draws one frame.
import { installNetUI } from './index.js';
import { createMockClient, room, seat, roster3v3, STYLE_IDS } from './mock-client.js';

export const STYLES = [
  { id: 'neutral', name: 'Neutral', palette: { main: '#9aa0c8' } }, { id: 'jackpot', name: 'Jackpot', palette: { main: '#3fe07a' } },
  { id: 'sniper', name: 'Sniper', palette: { main: '#2fbf8a' } }, { id: 'lock', name: 'Lock', palette: { main: '#8a5cff' } },
  { id: 'flash', name: 'Flash', palette: { main: '#ffd23f' } }, { id: 'emperor', name: 'Emperor', palette: { main: '#d94f4f' } },
  { id: 'copycat', name: 'Copycat', palette: { main: '#c9c9d8' } }, { id: 'giant', name: 'Giant', palette: { main: '#c98a4a' } },
  { id: 'phantom', name: 'Phantom', palette: { main: '#6f6fb8' } },
  { id: 'ace', name: 'Ace', palette: { main: '#387FFF' } }, { id: 'star', name: 'Star', palette: { main: '#f23839' } },
  { id: 'gold', name: 'Gold', palette: { main: '#e4aa24' } }, { id: 'thief', name: 'Thief', palette: { main: '#7530A8' } },
];
export const SIZES = [[480, 270], [551, 226], [640, 360]];

const live = (over = {}) => ({ phase: 'live', room: 'r1', roomName: 'STREET 01', role: 'player', seat: 1, roster: roster3v3(), members: 6, rtt: 34, jitter: 3, hashOk: true, serverTick: 4000, tick: 4000, ...over });
const rooms8 = () => [
  room({ id: 'a', name: 'STREET 01', mode: '3v3', members: 6, score: [12, 9], clock: 221 }),
  room({ id: 'b', name: 'FRIDAY NIGHT', mode: '2v2', state: 'live', members: 4, spectators: 3, seats: { total: 4, human: 4, ai: 0, recovery: 0, vacant: 0, other: 0 }, score: [7, 7], clock: 95, tickMs: 3.1 }),
  room({ id: 'c', name: 'NEW GAME', mode: '3v3', state: 'lobby', members: 1, spectators: 0, seats: { total: 6, human: 1, ai: 5, recovery: 0, vacant: 0, other: 0 }, score: null, clock: null, tickMs: 1.2 }),
  room({ id: 'd', name: 'FULL HOUSE', mode: '5v5', members: 12, max: 12, spectators: 2, seats: { total: 10, human: 10, ai: 0, recovery: 0, vacant: 0, other: 0 }, score: [31, 28], clock: 12, tickMs: 14.8 }),
  room({ id: 'e', name: 'PRACTICE', mode: '2v2', state: 'lobby', members: 2, seats: { total: 4, human: 2, ai: 2, recovery: 0, vacant: 0, other: 0 }, score: null, clock: null, tickMs: 0.9 }),
  room({ id: 'f', name: 'BIG DUNKS ONLY', mode: '3v3', members: 5, spectators: 0, score: [4, 10], clock: 301, tickMs: 5.5 }),
  room({ id: 'g', name: 'LATE SHIFT', mode: '5v5', state: 'over', members: 9, spectators: 6, seats: { total: 10, human: 9, ai: 1, recovery: 0, vacant: 0, other: 0 }, score: [40, 38], clock: 0, tickMs: 4.0 }),
  room({ id: 'h', name: 'TWOS', mode: '2v2', members: 3, seats: { total: 4, human: 3, ai: 0, recovery: 1, vacant: 0, other: 0 }, score: [2, 0], clock: 280 }),
];
const many = (n) => Array.from({ length: n }, (_, i) => room({ id: 'm' + i, name: `COURT ${i + 1}`, mode: ['2v2', '3v3', '5v5'][i % 3], members: (i * 5) % 13, spectators: i % 4, seats: { total: 6, human: i % 5, ai: (i * 3) % 5, recovery: 0, vacant: 0, other: 0 }, score: [i % 21, (i * 7) % 19], clock: 300 - i * 9, tickMs: 2 + (i % 9) }));
const full5 = () => {
  const names = ['KAI', 'YOU', null, 'DEV', null, 'SORA', null, null, 'LEO', null], pos = ['PG', 'SG', 'SF', 'PF', 'C', 'PG', 'SG', 'SF', 'PF', 'C'];
  return names.map((n, i) => seat(i, i < 5 ? 0 : 1, pos[i], STYLE_IDS[i % 9], n ? (i === 8 ? 'recovery' : 'human') : 'ai', n || '', n ? 's-' + n.toLowerCase() : ''));
};

export const SCENARIOS = [
  { id: 'lobby-empty', title: 'empty lobby', build: ({ mock, ui }) => { mock.set({ rooms: [] }); ui.open('browser'); } },
  { id: 'lobby-8rooms', title: '8 rooms', build: ({ mock, ui, key }) => { mock.set({ rooms: rooms8(), rtt: 28 }); ui.open('browser'); key('ArrowDown'); key('ArrowDown'); } },
  { id: 'lobby-many', title: '24 rooms, scrolled', build: ({ mock, ui, key }) => { mock.set({ rooms: many(24), rtt: 61 }); ui.open('browser'); for (let i = 0; i < 14; i++) key('ArrowDown'); } },
  { id: 'lobby-hostile', title: 'long and hostile names', build: ({ mock, ui }) => { mock.set({ server: { name: 'A VERY LONG SERVER NAME THAT KEEPS GOING FOREVER', url: 'x' }, rooms: [
    room({ id: 'x1', name: 'THE ABSOLUTELY ENORMOUS ROOM NAME NOBODY CAN READ', mode: '3v3' }), room({ id: 'x2', name: 'FIRE \u{1F525}\u{1F525} HOOPS \u0000\u0007 ‮', mode: '2v2' }),
    room({ id: 'x3', name: 'fuck this shit', mode: '5v5' }), room({ id: 'x4', name: 'ทดสอบ Åéîõü', mode: '3v3' }), room({ id: 'x5', name: '', mode: '2v2' })] }); ui.open('browser'); } },
  { id: 'lobby-create', title: 'create a room', build: ({ mock, ui, key }) => { mock.set({ rooms: rooms8() }); ui.open('browser'); key('KeyC'); key('ArrowRight'); key('ArrowDown'); for (const c of ['KeyS', 'KeyU', 'KeyN', 'KeyD', 'KeyA', 'KeyY', 'Space', 'KeyR', 'KeyU', 'KeyN']) key(c); key('ArrowDown'); key('ArrowRight'); } },
  { id: 'reject-full', title: 'room full reject', build: ({ mock, ui, key }) => { mock.set({ rooms: rooms8() }); ui.open('browser'); for (let i = 0; i < 6; i++) key('ArrowDown'); key('Enter'); mock.reject('room-full', 6); } },
  { id: 'reject-reload', title: 'build mismatch: reload needed', build: ({ mock, ui }) => { mock.set({ phase: 'connecting', rooms: [] }); ui.open('browser'); mock.reject('build-mismatch', 1); } },
  { id: 'lobby-connecting', title: 'connecting', build: ({ mock, ui }) => { mock.set({ phase: 'connecting', rooms: [], rtt: NaN }); ui.open('browser'); } },
  { id: 'roster-3v3', title: 'roster 3v3, human / AI / recovery', build: ({ mock, ui, step }) => { mock.set(live()); ui.open('roster'); step(0.5); } },
  { id: 'roster-5v5', title: 'roster 5v5', build: ({ mock, ui, key }) => { mock.set(live({ roster: full5() })); ui.open('roster'); key('ArrowRight'); key('ArrowDown'); key('ArrowDown'); } },
  { id: 'roster-transfer', title: 'control transferring', build: ({ mock, ui, key, step }) => { const r = roster3v3(); r[2] = { ...r[2], session: 's-new', name: 'NEO' }; mock.set(live({ roster: r, role: 'spectator', seat: null, session: 's-me' })); ui.open('roster'); step(0.4); key('ArrowDown'); key('ArrowDown'); } },
  { id: 'roster-spectator', title: 'roster as a spectator (take a seat)', build: ({ mock, ui, key }) => { const r = roster3v3(); r[1] = seat(1, 0, 'SG', 'sniper', 'ai'); mock.set(live({ roster: r, role: 'spectator', seat: null, session: 's-me' })); ui.open('roster'); key('ArrowDown'); } },
  { id: 'roster-2v2', title: 'roster 2v2, style picked', build: ({ mock, ui, key }) => { mock.set(live({ roster: [seat(0, 0, 'PG', 'flash', 'human', 'YOU', 's-you'), seat(1, 0, 'C', 'giant', 'ai'), seat(2, 1, 'SG', 'lock', 'vacant'), seat(3, 1, 'PF', 'phantom', 'ai')], seat: 0 })); ui.open('roster'); key('KeyE'); key('KeyE'); } },
  { id: 'spectating', title: 'spectating, following a player', build: ({ mock, ui, key, step }) => { const r = roster3v3(); r[1] = seat(1, 0, 'SG', 'sniper', 'ai'); mock.set(live({ roster: r, role: 'spectator', seat: null, session: 's-me' })); step(0.1); key('Period'); key('Period'); } },
  { id: 'hud-live', title: 'in-match hud: widget, tags, feed', tags: true, build: ({ mock, ui, step }) => {
    mock.set(live()); step(0.1);
    const r = roster3v3(); r[2] = { ...r[2], controller: 'human', name: 'DEV', session: 's-dev' }; mock.set({ roster: r }); step(0.1);
    r[4] = { ...r[4], controller: 'ai', session: '', name: '' }; mock.set({ roster: [...r] }); step(0.1);
    r[3] = { ...r[3], controller: 'recovery', name: 'ONI', session: 's-oni' }; mock.set({ roster: [...r] }); step(0.1);
    ui.notify('NEW GAME - FIRST TO 21', 'info'); step(0.3);
  } },
  { id: 'catching-up', title: 'catching up', build: ({ mock, ui, step }) => { mock.set(live({ phase: 'catchup', behind: 1500, rtt: 48 })); step(0.1); mock.set({ behind: 540 }); step(0.1); } },
  { id: 'reconnecting', title: 'reconnecting mid-match', build: ({ mock, ui, step }) => { mock.set(live()); step(0.1); mock.set({ phase: 'offline' }); step(0.1); mock.set({ phase: 'connecting' }); step(0.1); mock.set({ phase: 'offline' }); step(0.1); mock.set({ phase: 'connecting' }); step(0.4); }, tags: true },
  { id: 'high-ping', title: 'high ping and packet loss', build: ({ mock, step }) => { mock.set(live({ rtt: 286, jitter: 62, loss: 0.08 })); step(0.1); }, tags: true },
  { id: 'desync', title: 'desync, resyncing', build: ({ mock, step }) => { mock.set(live({ hashOk: false, rtt: 40 })); step(0.1); mock.emit('desync'); step(0.1); } },
  { id: 'waiting-1v1', title: '1v1 waiting for a player', build: ({ mock, step }) => { mock.set(live({ seat: 0, session: 's-you', roster: [seat(0, 0, 'PG', 'giant', 'human', 'YOU', 's-you'), seat(1, 1, 'PG', 'phantom', 'vacant')], members: 1 })); step(0.1); } },
  { id: 'roster-1v1', title: 'roster 1v1, the open seat picked (F adds an AI)', build: ({ mock, ui, key }) => { mock.set(live({ seat: 0, session: 's-you', roster: [seat(0, 0, 'PG', 'giant', 'human', 'YOU', 's-you'), seat(1, 1, 'PG', 'phantom', 'vacant')], members: 1 })); ui.open('roster'); key('ArrowRight'); } },
  { id: 'lobby-in-room', title: 'server list from inside a room, one room waits', build: ({ mock, ui }) => { mock.set(live({ rooms: [room({ id: 'w', name: 'ONE ON ONE', mode: '1v1', members: 1, spectators: 0, waiting: true, seats: { total: 2, human: 1, ai: 0, recovery: 0, vacant: 1, other: 0 }, score: [0, 0], clock: 440 }), ...rooms8()] })); ui.open('browser'); } },
  { id: 'dev-panel', title: 'dev panel', build: ({ mock, ui, step, key }) => {
    mock.set(live({ rtt: 74, jitter: 9, serverTick: 90210, tick: 90204 })); Object.assign(mock.stats, { bytesIn: 4310, bytesOut: 920, buffered: 4, target: 3, underruns: 2, late: 5, resyncs: 1 });
    for (let i = 0; i < 80; i++) { mock.state.rtt = 40 + Math.round(30 * Math.abs(Math.sin(i / 7)) + (i === 55 ? 120 : 0)); step(0.26); }
    mock.state.rtt = 74; ui.open('dev'); key('ArrowRight'); key('ArrowRight'); key('ArrowDown'); key('ArrowRight'); key('ArrowDown'); key('ArrowDown'); for (let i = 0; i < 5; i++) key('ArrowRight');
  }, tags: true },
];

// the athletes the tag scenarios put on the court (placeholders: tag anchors only)
export function courtAthletes(W, H) {
  const pts = [[0.28, 0.5], [0.42, 0.68], [0.36, 0.38], [0.62, 0.55], [0.72, 0.42], [0.55, 0.74]];
  return pts.map(([fx, fy], i) => ({ slot: i, x: Math.round(W * fx), y: Math.round(H * fy) }));
}

// builds a UI over a mock client for one scenario at one size and returns everything (does not draw)
export function setup(sc, W, H) {
  const mock = createMockClient();
  const ui = installNetUI({ KITS: {} }, { client: mock, hooks: { styles: () => STYLES, reload() { mock.reloaded = true; } } });
  const h = {
    mock, ui,
    step(sec) { for (let t = 0; t < sec - 1e-6; t += 1 / 30) ui.update(Math.min(1 / 30, sec - t)); },
    key(code) { ui.key(code, true); ui.key(code, false); },
  };
  sc.build(h);
  h.step(0.1);
  return { ...h, athletes: courtAthletes(W, H) };
}
export function drawScenario(sc, W, H, ctx, backdrop) {
  const S = setup(sc, W, H);
  if (backdrop) backdrop(ctx, W, H, S.athletes);
  if (sc.tags || ['hud-live', 'high-ping', 'reconnecting', 'dev-panel'].includes(sc.id)) S.ui.nameTags(S.athletes, (a) => ({ x: a.x, y: a.y - 16 }));
  S.ui.draw(ctx, W, H);
  return S;
}
