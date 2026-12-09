// ui/net/lab.js - the lab page: a canvas at the game's resolution (upscaled, nearest-neighbour) driving the net UI
// screens from the mock client through the named scenarios (scenarios.js). The page chrome (the list on the left) is
// the lab's own; everything inside the canvas is the real UI. Keys and the mouse go to ui.key / ui.mouse.
//   ?s=<scenario id>&w=551&h=226&k=3
import { SCENARIOS, SIZES, setup } from './scenarios.js';
import { backdrop } from './backdrop.js';

const q = new URLSearchParams(location.search);
let W = +q.get('w') || 551, H = +q.get('h') || 226, K = +q.get('k') || 3;
const cv = document.getElementById('c'), ctx = cv.getContext('2d'), side = document.getElementById('side');
let cur = SCENARIOS.find((s) => s.id === q.get('s')) || SCENARIOS[0], S = null;

function build() {
  cv.width = W; cv.height = H; cv.style.width = `${W * K}px`; cv.style.height = `${H * K}px`;
  S = setup(cur, W, H);
  document.getElementById('info').textContent = `${cur.id}: ${cur.title}  ${W}x${H} x${K}`;
  side.querySelectorAll('button[data-id]').forEach((b) => b.classList.toggle('on', b.dataset.id === cur.id));
  history.replaceState(null, '', `?s=${cur.id}&w=${W}&h=${H}&k=${K}`);
  cv.focus();
}
side.innerHTML = '<div id="info"></div>';
for (const sz of SIZES) { const b = document.createElement('button'); b.textContent = `${sz[0]} x ${sz[1]}`; b.onclick = () => { [W, H] = sz; build(); }; side.append(b); }
side.append(document.createElement('hr'));
for (const sc of SCENARIOS) { const b = document.createElement('button'); b.dataset.id = sc.id; b.textContent = sc.title; b.onclick = () => { cur = sc; build(); }; side.append(b); }

addEventListener('keydown', (e) => { if (!S) return; if (S.ui.key(e.code, true, e.repeat)) e.preventDefault(); });
addEventListener('keyup', (e) => { if (S) S.ui.key(e.code, false); });
const pos = (e) => { const r = cv.getBoundingClientRect(); return [Math.floor((e.clientX - r.left) / K), Math.floor((e.clientY - r.top) / K)]; };
cv.addEventListener('mousemove', (e) => S?.ui.mouse(...pos(e), 'move'));
cv.addEventListener('mousedown', (e) => S?.ui.mouse(...pos(e), 'down'));
cv.addEventListener('mouseup', (e) => S?.ui.mouse(...pos(e), 'up'));
cv.addEventListener('wheel', (e) => { if (S?.ui.mouse(...pos(e), 'wheel', Math.sign(e.deltaY))) e.preventDefault(); }, { passive: false });

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.1, (now - last) / 1000); last = now;
  if (S) {
    S.ui.update(dt);
    backdrop(ctx, W, H, S.athletes);
    if (cur.tags) S.ui.nameTags(S.athletes, (a) => ({ x: a.x, y: a.y - 16 }));
    S.ui.draw(ctx, W, H);
  }
  requestAnimationFrame(frame);
}
build(); requestAnimationFrame(frame);
window.lab = { get S() { return S; }, pick(id) { cur = SCENARIOS.find((s) => s.id === id) || cur; build(); } };
