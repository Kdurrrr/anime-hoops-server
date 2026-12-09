// The world phone's lab: the phone on the mock world client (a pretend server answering after 150 ms), over a stand-in
// game canvas, with the real Styles and Zones when they load. Esc opens / closes; arrows, Enter, Backspace drive it;
// the buttons on the left act as the server would (and as other players would). Open it through any static server:
//   /src/anime/ui/phone/lab.html            (?app=rooms opens on an app, ?host=1 starts you hosting a room)
import { createPhone } from './index.js';
import { createWorldMock } from './mock-client.js';
import { validateCreate } from './model.js';
import { courtPicture } from './icons.js';

const Q = new URLSearchParams(location.search);
// (?still=1: no transitions - for screenshots from a background tab, where they barely advance)
if (Q.get('still') === '1') { const st = document.createElement('style'); st.textContent = '#menu,#menu *{transition:none!important;animation:none!important}'; document.head.append(st); }
const mock = createWorldMock({ delay: 150 });
window.mock = mock;

// a stand-in for the game: the court picture, scaled up crisp
const cv = document.getElementById('game');
function paint() {
  const W = Math.ceil(innerWidth / 4), H = Math.ceil(innerHeight / 4); cv.width = W; cv.height = H; cv.style.width = `${W * 4}px`; cv.style.height = `${H * 4}px`;
  const x = cv.getContext('2d'), pic = courtPicture(W, H); x.drawImage(pic, 0, 0);
}
paint(); addEventListener('resize', paint);

// the real Styles (they register on import), else a few canned ones
let styles = [], zones = null;
try {
  const S = await import('../../styles/index.js');
  await S.loadStyles?.(() => {});
  const core = await import('../../core/index.js');
  const st = await import('../../core/style.js');
  styles = core.listStyles().map((s) => ({ id: s.id, name: s.name, title: s.title, rarity: s.rarity, palette: s.palette, blurb: s.blurb || s.desc, moves: s.moves || [],
    awakening: s.awakening?.name, zones: (s.zones || []).map(core.getZone).filter(Boolean).map((z) => ({ id: z.id, name: z.name, blurb: z.blurb })) }));
  zones = () => (st.zonesFor ? st.zonesFor(null) : core.listZones(null, { hidden: false })).map((z) => ({ id: z.id, name: z.name, blurb: z.blurb, style: z.style }));
} catch (e) { console.warn('styles did not load:', e); }
if (!styles.length) styles = [
  { id: 'flash', name: 'FLASH', title: 'the fastest man on the court', rarity: 'rare', palette: { main: '#ffd36b' }, blurb: 'speed kills', moves: [['C', 'blink'], ['V', 'rush']], awakening: 'LIGHTSPEED', zones: [{ id: 'zFlash', name: 'TAILWIND', blurb: 'faster after a steal' }] },
  { id: 'thief', name: 'THIEF', title: 'quick hands', palette: { main: '#b18cff' }, moves: [['C', 'pickpocket']], zones: [{ id: 'devour', name: 'DEVOUR', components: [{ id: 'g', text: 'grows on steals' }, { id: 'p', text: 'pillage takes more', style: 'thief' }] }] },
];

// (the Closet's zoom on 'you': here the middle of the stand-in court)
const phone = createPhone({ client: mock, styles, zones, onClose: () => log('closed'), sound: () => {}, gameCanvas: cv, closetAnchor: () => ({ x: cv.width * 0.4, y: cv.height * 0.5, W: cv.width, H: cv.height }) });
window.phone = phone;

const info = document.createElement('div'); info.id = 'info';
const log = (s) => { info.textContent = `${s}\napp: ${phone.app || 'home'}  typing: ${phone.typing}`; };
addEventListener('keydown', (e) => {
  const took = phone.key(e.code, true, e.key);
  if (took) e.preventDefault();
  log(`${e.code}: ${took ? 'phone' : phone.inputBlocked(e.code) ? 'blocked' : 'game'}`);
});
addEventListener('keyup', (e) => { phone.key(e.code, false); });
cv.addEventListener('mousedown', () => log('click reached the game'));

const side = document.getElementById('side');
const B = (label, fn) => { const b = document.createElement('button'); b.textContent = label; b.onclick = () => { fn(); log(label); }; side.append(b); };
B('phone open / close', () => phone.toggle());
B('host a room', () => mock.createRoom(validateCreate({ name: 'LAB RUN', map: 'beach', format: '3v3', maxPlayers: 8, aiPlan: 'fill', pub: true, jerseys: true }).opts));
B('join WOODS 1V1 (guest)', () => mock.joinRoom('r-wood', {}));
B('back to the plaza', () => mock.leaveRoom());
B('start / end match (host)', () => (mock.world.phase === 'match' ? mock.endMatch() : mock.startMatch()));
B('scores tick', () => mock.churn());
B('a room opens', () => mock.addRoom({ id: `r-x${Date.now() % 1000}`, name: 'LATE NIGHT', host: 'ZEKE', players: 2, max: 6, stage: 'forest', phase: 'lobby', format: '2v2', openSlots: 2 }));
B('reject: room full', () => mock.reject('room-full'));
B('lag 180 ms', () => mock.set({ rtt: mock.state.rtt > 100 ? 18 : 180 }));
B('disconnect / reconnect', () => mock.set({ phase: mock.state.phase === 'offline' ? 'live' : 'offline' }));
side.append(info);
setInterval(() => mock.churn(), 3000);
let last = performance.now();
const loop = (t) => { phone.update((t - last) / 1000); last = t; requestAnimationFrame(loop); }; requestAnimationFrame(loop);

if (Q.get('host') === '1') mock.createRoom(validateCreate({ name: 'LAB RUN', map: 'beach', format: '3v3', maxPlayers: 8, aiPlan: 'fill', pub: true, jerseys: true }).opts);
phone.open();
if (Q.get('app')) setTimeout(() => phone.show(Q.get('app'), Q.get('sub') || null), 400);
log('ready');
