// Small pixel widgets for the in-game menu and the dev panel. Everything is a plain element that never
// takes keyboard focus (no <button>, no <input>): the game keeps every key - WASD, arrows, Space, K -
// while a panel is open, the way 3on3-style menus let you keep playing underneath. Labels are the game's
// own pixel font and pixel emojis, so the menu looks like the call-outs.
import { pixelEl, PAL } from '../render/pixelfont.js';
import { emojiEl } from '../render/emoji.js';

export const h = (tag, cls, ...kids) => {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  for (const k of kids.flat()) if (k != null) e.append(k.nodeType ? k : document.createTextNode(String(k)));
  return e;
};
// pixel text (uppercase font) at px screen pixels per game pixel
export const ptext = (s, pal = PAL.white, px = 2, opts = {}) => { const c = pixelEl(String(s), pal, px, opts); c.classList.add('ui-px'); return c; };
export const pemoji = (ch, px = 2) => { const c = emojiEl(ch, px); if (c) c.classList.add('ui-px'); return c || h('span', 'ui-emo', ch); };

// a little burst of pixel confetti where you clicked (it's a game)
const CONF = ['#ff6f9a', '#36b5ad', '#ffc65a', '#fff6e8', '#7fd36c', '#2fb8ff'];
export function burst(x, y, n = 9) {
  for (let i = 0; i < n; i++) {
    const d = h('div', 'ui-conf'); d.style.left = x + 'px'; d.style.top = y + 'px';
    d.style.background = CONF[i % CONF.length];
    const a = (i / n) * Math.PI * 2 + Math.random() * 0.6, r = 18 + Math.random() * 22;
    d.style.setProperty('--dx', `${Math.cos(a) * r}px`); d.style.setProperty('--dy', `${Math.sin(a) * r - 10}px`);
    document.body.append(d); setTimeout(() => d.remove(), 520);
  }
}
// clickable without focus: mousedown is swallowed (no focus, no text selection), click acts
export function clicky(el, fn, { sound = null } = {}) {
  el.addEventListener('mousedown', (e) => { e.preventDefault(); e.stopPropagation(); });
  el.addEventListener('click', (e) => { e.stopPropagation(); el.classList.remove('ui-pop'); void el.offsetWidth; el.classList.add('ui-pop'); sound?.(); fn(e); });
  return el;
}

// a row of choices: [{ value, label, icon?, hint? }], get(), set(v)
export function chips(options, get, set, { px = 2, sound, wide = false, pal } = {}) {
  const row = h('div', 'ui-chips' + (wide ? ' wide' : ''));
  const render = () => {
    const cur = get();
    for (const c of row.children) c.classList.toggle('on', c.dataset.v === String(cur));
  };
  for (const o of options) {
    const c = h('div', 'ui-chip');
    c.dataset.v = String(o.value);
    if (o.icon) c.append(pemoji(o.icon, px));
    c.append(ptext(o.label, pal || PAL.white, px));
    if (o.hint) c.title = o.hint;
    clicky(c, (e) => { set(o.value); render(); burst(e.clientX, e.clientY, 7); }, { sound });
    row.append(c);
  }
  render();
  row.refresh = render;
  return row;
}
// on / off
export function toggle(label, get, set, { px = 2, sound, hint } = {}) {
  const t = h('div', 'ui-toggle'), knob = h('div', 'ui-knob'), track = h('div', 'ui-track', knob);
  t.append(ptext(label, PAL.white, px), track);
  if (hint) t.title = hint;
  const render = () => t.classList.toggle('on', !!get());
  clicky(t, (e) => { set(!get()); render(); burst(e.clientX, e.clientY, 6); }, { sound });
  render(); t.refresh = render;
  return t;
}
// a big button
export function btn(label, fn, { icon, pal, px = 2, sound, kind = '' } = {}) {
  const b = h('div', 'ui-btn ' + kind);
  if (icon) b.append(pemoji(icon, px));
  b.append(ptext(label, pal || PAL.you, px));
  return clicky(b, (e) => { fn(e); burst(e.clientX, e.clientY, 10); }, { sound });
}
// - value + (with its own formatter)
export function stepper(label, get, dec, inc, fmt = (v) => String(v), { px = 2, sound } = {}) {
  const v = h('div', 'ui-step-val');
  const row = h('div', 'ui-stepper', ptext(label, PAL.white, px), h('div', 'ui-step-ctrl',
    clicky(h('div', 'ui-step-b', ptext('-', PAL.you, px)), () => { dec(); render(); }, { sound }), v,
    clicky(h('div', 'ui-step-b', ptext('+', PAL.you, px)), () => { inc(); render(); }, { sound })));
  const render = () => { v.replaceChildren(ptext(fmt(get()), PAL.splash, px)); };
  render(); row.refresh = render;
  return row;
}
// a heading inside a tab
export const section = (title, pal = PAL.fire, px = 2) => h('div', 'ui-sec', ptext(title, pal, px));
export const note = (text, cls = '') => h('div', 'ui-note ' + cls, text);
// a row of buttons side by side
export const row = (...kids) => h('div', 'ui-row', ...kids);
// a button that wants a second click within 3 s (for things you can't take back: a reload, a new area)
export function armed(label, armLabel, fn, opts = {}) {
  let t = 0;
  const b = btn(label, () => {
    if (performance.now() - t < 3000) { t = 0; reset(); fn(); return; }
    t = performance.now(); b.classList.add('armed'); b.replaceChildren(...(opts.icon ? [pemoji(opts.icon, opts.px || 2)] : []), ptext(armLabel, PAL.white, opts.px || 2));
    setTimeout(() => { if (t && performance.now() - t >= 2990) { t = 0; reset(); } }, 3000);
  }, opts);
  const kids = [...b.childNodes];
  const reset = () => { b.classList.remove('armed'); b.replaceChildren(...kids); };
  return b;
}
// a <style> once per id
export function injectStyle(id, css) {
  if (document.getElementById(id)) return;
  const s = document.createElement('style'); s.id = id; s.textContent = css; document.head.append(s);
}

// everything the panels look like (injected once)
export const CSS = `
.ui-px{image-rendering:pixelated;display:block}
.ui-emo{font-size:18px}
.ui-conf{position:fixed;width:5px;height:5px;z-index:60;pointer-events:none;animation:uiConf .5s steps(8) forwards}
@keyframes uiConf{to{transform:translate(var(--dx),var(--dy));opacity:0}}
.ui-pop{animation:uiPop .22s steps(4)}
@keyframes uiPop{0%{transform:scale(1)}40%{transform:scale(.88)}75%{transform:scale(1.08)}100%{transform:scale(1)}}
.ui-chips{display:flex;flex-wrap:wrap;gap:5px;margin:4px 0 8px}
.ui-chip{display:flex;align-items:center;gap:4px;padding:4px 6px;background:#2a2840;border:2px solid #120e1c;box-shadow:inset -2px -2px 0 #1a1828,inset 2px 2px 0 #3c3a58;cursor:pointer;user-select:none}
.ui-chip:hover{transform:translateY(-1px) rotate(-1deg);background:#34314f}
.ui-chip.on{background:#36b5ad;box-shadow:inset -2px -2px 0 #1f7c76,inset 2px 2px 0 #6fe0d6}
.ui-chips.wide .ui-chip{flex:1 1 45%;justify-content:center}
.ui-toggle{display:flex;align-items:center;justify-content:space-between;padding:4px 2px;cursor:pointer;user-select:none}
.ui-track{width:30px;height:14px;background:#120e1c;border:2px solid #120e1c;box-shadow:inset 0 0 0 2px #3c3a58;position:relative}
.ui-knob{position:absolute;left:2px;top:2px;width:10px;height:10px;background:#8a86a8;transition:left .12s steps(3)}
.ui-toggle.on .ui-track{box-shadow:inset 0 0 0 2px #36b5ad}
.ui-toggle.on .ui-knob{left:18px;background:#ffc65a}
.ui-btn{display:flex;align-items:center;justify-content:center;gap:6px;padding:7px 8px;margin:4px 0;background:#ff6f9a;border:2px solid #120e1c;box-shadow:inset -3px -3px 0 #c43f6c,inset 3px 3px 0 #ffb0c8;cursor:pointer;user-select:none}
.ui-btn:hover{filter:brightness(1.1);transform:translateY(-1px)}
.ui-btn.teal{background:#36b5ad;box-shadow:inset -3px -3px 0 #1f7c76,inset 3px 3px 0 #8ff0e6}
.ui-btn.dark{background:#3c3a58;box-shadow:inset -3px -3px 0 #25233a,inset 3px 3px 0 #5a577e}
.ui-btn.warn{background:#ff9a4d;box-shadow:inset -3px -3px 0 #c4602a,inset 3px 3px 0 #ffd0a8}
.ui-stepper{display:flex;align-items:center;justify-content:space-between;padding:3px 2px}
.ui-step-ctrl{display:flex;align-items:center;gap:6px}
.ui-step-b{padding:2px 6px;background:#3c3a58;border:2px solid #120e1c;cursor:pointer;user-select:none}
.ui-step-b:hover{background:#ff6f9a}
.ui-step-val{min-width:64px;display:flex;justify-content:center}
.ui-sec{margin:10px 0 2px;display:flex}
.ui-note{font:11px/1.35 ui-monospace,Consolas,monospace;color:#bdb8d8;margin:2px 0 6px}
.ui-note.big{font-size:12px;color:#fff6e8}
.ui-note.live{color:#ffc65a}
.ui-row{display:flex;gap:5px}
.ui-row>.ui-btn{flex:1 1 0;min-width:0}
.ui-btn.armed{animation:uiShake .3s steps(3) infinite;background:#e02f2f;box-shadow:inset -3px -3px 0 #8a1a1a,inset 3px 3px 0 #ff8a8a}
@keyframes uiShake{33%{transform:translateX(-2px)}66%{transform:translateX(2px)}}
`;
