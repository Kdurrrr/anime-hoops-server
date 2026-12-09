// The world phone's look and widgets. The look is the street phone's (src/ui/menu.js): the same CSS, copied rule for
// rule because menu.js keeps it private, under the same #menu root (the Closet's own CSS is scoped to #menu, and its
// zoom reads #menu's left edge), plus a few rules for what the world needs: text fields, room rows, slot rows,
// cards, notes and a toast. The widgets are menu.js's (sec, group, seg, sw, info, stepper, confirm, chip) plus a pixel
// text field and keyed lists that patch rows in place. No <button> and no <input>: nothing here takes the keyboard.
import { U, TXT, txt, para, icon, switchCanvas, panelCss } from '../../../ui/pixkit.js';

export const PW = 164, PH = 336, HEAD = 34;
export const px = (v) => `${(v * U).toFixed(3)}px`;

export const CSS = () => `
#menu{position:fixed;right:clamp(14px,4vw,72px);bottom:max(10px,2vh);width:${px(PW)};height:${px(PH)};z-index:20;user-select:none;
  visibility:hidden;transform:translateY(calc(100% + 6vh));transition:transform .5s cubic-bezier(.2,1.12,.3,1),visibility 0s .5s;filter:drop-shadow(0 ${px(5)} 0 rgba(4,3,12,.4))}
#menu.open{visibility:visible;transform:none;transition:transform .55s cubic-bezier(.18,1.2,.32,1)}
#menu canvas{image-rendering:pixelated}
#menu>canvas{position:absolute;left:0;top:0}
#menu .ph-scr{position:absolute;overflow:hidden}
#menu .ph-status{position:absolute;left:${px(12)};right:${px(10)};top:${px(5)};height:${px(10)};display:flex;align-items:center;justify-content:space-between;z-index:3}
#menu .ph-icons{display:flex;align-items:center;gap:${px(3)}}
#menu .ph-home{position:absolute;inset:0;transition:opacity .2s,transform .3s steps(4)}
#menu .ph-home.away{opacity:0;transform:scale(.94)}
#menu .ph-clock{position:absolute;left:0;right:0;top:${px(20)};display:flex;flex-direction:column;align-items:center;gap:${px(2)}}
#menu .ph-grid{position:absolute;left:${px(5)};right:${px(5)};top:${px(76)};display:grid;grid-template-columns:repeat(4,${px(26)});justify-content:space-between;row-gap:${px(6)}}
#menu .ph-app{display:flex;flex-direction:column;align-items:center;gap:${px(2)};cursor:pointer;position:relative}
#menu .ph-app canvas:first-child{transition:transform .2s steps(2)}
#menu .ph-app:hover canvas:first-child{transform:translateY(-${px(1)})}
#menu .ph-app:active canvas:first-child{transform:scale(.9)}
#menu .ph-open{position:absolute;inset:0;z-index:2;opacity:0;transform:translateX(${px(18)});transition:opacity .18s,transform .28s steps(4);pointer-events:none}
#menu .ph-open.on{opacity:1;transform:none;pointer-events:auto}
#menu .ph-open>canvas{position:absolute;left:-${px(8)};top:-${px(8)}}
#menu .ph-bar{position:absolute;left:${px(6)};right:${px(8)};top:${px(19)};height:${px(12)};display:flex;align-items:center;gap:${px(4)}}
#menu .ph-back{display:flex;align-items:center;gap:${px(2)};cursor:pointer;padding:${px(1)} ${px(2)}}
#menu .ph-back:hover{filter:brightness(1.25)}
#menu .ph-title{flex:1;display:flex;justify-content:center;margin-right:${px(22)}}
#menu .ph-body{position:absolute;left:${px(6)};right:${px(6)};top:${px(HEAD + 4)};bottom:${px(12)};overflow-y:auto;scrollbar-width:none;padding:0 ${px(2)} ${px(4)}}
#menu .ph-body::-webkit-scrollbar{display:none}
#menu .ph-homebar{position:absolute;left:50%;bottom:${px(4)};transform:translateX(-50%);cursor:pointer;z-index:4;padding:${px(2)} ${px(6)}}
#menu .pk-sec{margin:${px(8)} ${px(2)} ${px(3)}}
#menu .pk-sec:first-child{margin-top:${px(2)}}
#menu .pk-row{display:flex;align-items:center;justify-content:space-between;gap:${px(4)};min-height:${px(14)}}
#menu .pk-row.click{cursor:pointer}
#menu .pk-sep{height:${px(1)};background:#0f0d1e;margin:${px(2)} 0}
#menu .pk-seg{display:flex;flex-wrap:wrap;gap:${px(2)}}
#menu .pk-btn{flex:1 1 auto;display:flex;align-items:center;justify-content:center;gap:${px(2)};cursor:pointer;min-height:${px(9)}}
#menu .pk-btn:active{transform:translateY(${px(1)})}
#menu .pk-btn:hover{filter:brightness(1.12)}
#menu .pk-step{display:flex;align-items:center;gap:${px(3)}}
#menu .pk-step .pk-btn{flex:none;min-width:${px(9)}}
#menu .pk-map{margin-bottom:${px(6)};cursor:pointer}
#menu .pk-map .pic{position:relative;width:${px(136)};height:${px(76)};background:#0b0a14 center/cover no-repeat;box-shadow:0 0 0 ${px(1)} #0b0a14,inset 0 0 0 ${px(1)} rgba(255,255,255,.18);image-rendering:auto}
#menu .pk-map .pic>canvas.court{position:absolute;inset:0;width:100%!important;height:100%!important}
#menu .pk-map .pic .tag{position:absolute;left:${px(4)};top:${px(4)};display:flex;gap:${px(2)}}
#menu .pk-map .pic .go{position:absolute;inset:0;display:none;align-items:center;justify-content:center;background:rgba(10,8,24,.55)}
#menu .pk-map.armed .pic .go{display:flex}
#menu .pk-map.here{cursor:default}
#menu .pk-map:not(.here):hover .pic{filter:brightness(1.08)}
#menu .pk-map .nm{display:flex;align-items:center;gap:${px(3)};margin-top:${px(4)}}
#menu .pk-danger{display:flex;justify-content:center;cursor:pointer}
#menu .pk-danger.armed{animation:phShake .3s steps(3) infinite}
@keyframes phShake{33%{transform:translateX(-${px(1)})}66%{transform:translateX(${px(1)})}}
#menu .pk-keys{display:flex;align-items:center;gap:${px(4)};margin:${px(3)} 0}
#menu .pk-caps{flex:0 0 ${px(58)};display:flex;flex-wrap:wrap;gap:${px(1)}}
#menu .pk-big{display:flex;justify-content:center;margin:${px(4)} 0 ${px(6)}}
${panelCss('#menu .pk-group', { r: 4, out: '#0d0b1a', fill: '#221e3c', hi: '#322d56', lo: '#1a1730' }, U * 2)}
${panelCss('#menu .pk-btn', { r: 2, out: '#0d0b1a', fill: '#2a2647', hi: '#3d3866', lo: '#1e1b35' }, 0)}
${panelCss('#menu .pk-btn.on', { r: 2, out: '#3a1d08', fill: '#ff9a3d', hi: '#ffcf6a', lo: '#d06a28', hi2: '#ffe9a3' }, 0)}
${panelCss('#menu .pk-danger', { r: 3, out: '#0d0b1a', fill: '#3a1f2e', hi: '#5c2f45', lo: '#24121c' }, U)}
${panelCss('#menu .pk-danger.armed', { r: 3, out: '#3a0810', fill: '#e0464f', hi: '#ff8a8a', lo: '#8a1a24' }, U)}
${panelCss('#menu .pk-key', { r: 1, out: '#0d0b1a', fill: '#3d3a5c', hi: '#5a5680', lo: '#26233d' }, 0)}
${panelCss('#menu .pk-chip', { r: 2, out: '#0d0b1a', fill: '#1c1932', hi: '#3a355e', lo: '#120f22' }, 0)}
${panelCss('#menu .pk-chip.gold', { r: 2, out: '#3a1d08', fill: '#ff9a3d', hi: '#ffcf6a', lo: '#d06a28' }, 0)}
#menu .pad-focus{outline:${px(1)} solid #ffd36b;outline-offset:${px(1)};box-shadow:0 0 0 ${px(2)} rgba(255,211,107,.25)}
/* ---- the world's additions */
#menu .pp-where{display:flex;flex-direction:column;align-items:center;gap:${px(2)}}
#menu .pp-line{display:flex;align-items:center;gap:${px(3)};flex-wrap:wrap}
#menu .pp-line.c{justify-content:center}
#menu .pp-notes{position:absolute;left:${px(8)};right:${px(8)};top:${px(170)};bottom:${px(14)};display:flex;flex-direction:column;gap:${px(3)};overflow:hidden}
#menu .ph-home.rows3 .pp-notes{top:${px(214)}}
#menu .pp-note{display:flex;align-items:center;gap:${px(3)};min-height:${px(11)}}
#menu .pp-quick{display:grid;grid-template-columns:1fr 1fr;gap:${px(3)}}
#menu .pp-quick .pk-btn{min-height:${px(13)}}
#menu .pp-badge{position:absolute;right:-${px(2)};top:-${px(2)}}
#menu .pk-btn.dis,#menu .pp-dis{opacity:.4;cursor:default;filter:none!important;transform:none!important}
#menu .pp-field{display:flex;align-items:center;gap:${px(1)};min-height:${px(11)};cursor:text;overflow:hidden}
#menu .pp-field .caret{width:${px(1)};height:${px(7)};background:#ffd36b;visibility:hidden}
#menu .pp-field.focus .caret{visibility:visible;animation:ppBlink 1s steps(1) infinite}
@keyframes ppBlink{50%{visibility:hidden}}
#menu .pp-err{margin:${px(1)} ${px(2)} ${px(2)}}
#menu .pp-list{display:flex;flex-direction:column;gap:${px(3)}}
#menu .pp-room{display:flex;flex-direction:column;gap:${px(2)};cursor:pointer}
#menu .pp-room:hover{filter:brightness(1.1)}
#menu .pp-room .top{display:flex;align-items:center;justify-content:space-between;gap:${px(3)}}
#menu .pp-slot{display:flex;align-items:center;gap:${px(3)};min-height:${px(13)}}
#menu .pp-slot.click{cursor:pointer}
#menu .pp-slot .pos{flex:0 0 ${px(14)};display:flex}
#menu .pp-slot .who{flex:1;display:flex;align-items:center;gap:${px(2)};overflow:hidden}
#menu .pp-slot .act{flex:none;display:flex;gap:${px(2)}}
#menu .pp-slot .act .pk-btn{padding:0 ${px(3)}}
#menu .pp-card{display:flex;flex-direction:column;gap:${px(2)};margin-bottom:${px(4)}}
#menu .pp-card .bar{height:${px(2)};margin:0 0 ${px(1)}}
#menu .pp-card.on{box-shadow:0 0 0 ${px(1)} #ffd36b}
#menu .pp-card .head{display:flex;align-items:center;justify-content:space-between;gap:${px(3)}}
#menu .pp-card .pk-caps{flex:0 0 ${px(16)}}
#menu .pp-card .pk-keys{margin:${px(1)} 0}
#menu .pp-prev{display:flex;justify-content:center;margin:${px(2)} 0}
#menu .pp-toast{position:absolute;left:${px(8)};right:${px(8)};bottom:${px(14)};z-index:5;display:flex;justify-content:center;opacity:0;transform:translateY(${px(4)});transition:opacity .18s,transform .28s steps(4);pointer-events:none}
#menu .pp-toast.on{opacity:1;transform:none}
${panelCss('#menu .pp-field', { r: 2, out: '#0d0b1a', fill: '#141127', hi: '#100e20', lo: '#2a2647' }, U * 2)}
${panelCss('#menu .pp-field.focus', { r: 2, out: '#3a1d08', fill: '#141127', hi: '#ffb43c', lo: '#ffcf6a' }, U * 2)}
${panelCss('#menu .pp-room', { r: 3, out: '#0d0b1a', fill: '#221e3c', hi: '#322d56', lo: '#1a1730' }, U * 2)}
${panelCss('#menu .pp-room.on', { r: 3, out: '#3a1d08', fill: '#2a2440', hi: '#ffcf6a', lo: '#d06a28', hi2: '#ffe9a3' }, U * 2)}
${panelCss('#menu .pp-card', { r: 3, out: '#0d0b1a', fill: '#221e3c', hi: '#322d56', lo: '#1a1730' }, U * 2)}
${panelCss('#menu .pp-toastbox', { r: 3, out: '#0d0b1a', fill: '#2a2647', hi: '#3d3866', lo: '#1e1b35' }, U * 2)}
${panelCss('#menu .pk-chip.red', { r: 2, out: '#3a0810', fill: '#8a1a24', hi: '#e0464f', lo: '#5a0f18' }, 0)}
${panelCss('#menu .pk-chip.green', { r: 2, out: '#08301a', fill: '#1f9a6a', hi: '#5fe08a', lo: '#14603f' }, 0)}
${panelCss('#menu .pk-chip.blue', { r: 2, out: '#0a1838', fill: '#3f6fd0', hi: '#7fb0ff', lo: '#284a90' }, 0)}
`;

// ---------------------------------------------------------------- widgets
// kit(env): env = { sound(name, vol), live: () => S.live (the current page's paint list), focusField(f) }
export function makeKit(env) {
  const tick = () => env.sound('tick', 0.3);
  const el = (tag, cls, ...kids) => { const e = document.createElement(tag); if (cls) e.className = cls; for (const k of kids) if (k) e.append(k); return e; };
  // a tap that never takes focus (mousedown swallowed), with a soft tick
  const tap = (e, fn, sound = tick) => {
    e.addEventListener('mousedown', (ev) => { ev.preventDefault(); ev.stopPropagation(); });
    e.addEventListener('click', (ev) => { ev.stopPropagation(); if (e.classList.contains('dis')) { env.denied?.(e); return; } sound?.(); fn(ev); });
    return e;
  };
  const reg = (w, f) => { env.live().push(f); f(); return w; };
  const T = (s, pal = TXT.white) => txt(s, pal);
  const sec = (t) => el('div', 'pk-sec', T(t, TXT.faint));
  const group = (...rows) => { const g = el('div', 'pk-group'); rows.filter(Boolean).forEach((r, i) => { if (i) g.append(el('div', 'pk-sep')); g.append(r); }); return g; };
  // a choice of a few: [value, label, hint?, icon?]; ro() true: shown, not changeable
  const seg = (opts, get, set, ro = () => false) => {
    const w = el('div', 'pk-seg');
    for (const [v, label, hint, ic] of opts) { const b = el('div', 'pk-btn', ic ? icon(ic) : null, T(label)); b.dataset.v = String(v); if (hint) b.title = hint; tap(b, () => { set(v); paint(); }); w.append(b); }
    const paint = () => { const r = ro(); for (const b of w.children) { b.classList.toggle('on', b.dataset.v === String(get())); b.classList.toggle('dis', r); } };
    return reg(w, paint);
  };
  const sw = (label, get, set, hint, ro = () => false) => {
    const r = el('div', 'pk-row click', T(label)), box = el('div'); r.append(box); r.dataset.label = label; if (hint) r.title = hint;
    let shown = null;
    const paint = () => { const on = !!get(); if (on !== shown) { shown = on; box.replaceChildren(switchCanvas(on)); } r.classList.toggle('pp-dis', ro()); };
    tap(r, () => { if (ro()) { env.denied?.(r); return; } set(!get()); paint(); }, () => env.sound('lock', 0.2));
    return reg(r, paint);
  };
  const info = (label, get, pal = TXT.dim) => {
    const v = el('div'), r = el('div', 'pk-row', T(label), v);
    let shown = null;
    const paint = () => { const s = String(get()); if (s !== shown) { shown = s; v.replaceChildren(T(s, pal)); } };
    return reg(r, paint);
  };
  const stepper = (label, get, dec, inc, fmt, ro = () => false) => {
    const v = el('div'), m = el('div', 'pk-btn', T('-')), p = el('div', 'pk-btn', T('+'));
    const r = el('div', 'pk-row', T(label), el('div', 'pk-step', m, v, p)); r.dataset.label = label; m.dataset.label = '-'; p.dataset.label = '+';
    let shown = null;
    const paint = () => { const s = fmt(get()); if (s !== shown) { shown = s; v.replaceChildren(T(s, TXT.gold)); } const d = ro(); m.classList.toggle('dis', d); p.classList.toggle('dis', d); };
    tap(m, () => { dec(); paint(); }); tap(p, () => { inc(); paint(); });
    return reg(r, paint);
  };
  const confirm = (label, armLabel, fn, ro = () => false) => {
    const b = el('div', 'pk-danger', T(label, TXT.red)); b.dataset.label = label; let t = -1e9, timer = null;          // (-1e9: a fresh page's clock starts near 0)
    const reset = () => { t = -1e9; b.classList.remove('armed'); b.replaceChildren(T(label, TXT.red)); };
    tap(b, () => {
      if (ro()) { env.denied?.(b); return; }
      const now = performance.now();
      if (now - t < 3000) { clearTimeout(timer); reset(); fn(); return; }
      t = now; b.classList.add('armed'); b.replaceChildren(T(armLabel)); timer = setTimeout(reset, 3000);
    });
    reg(b, () => b.classList.toggle('pp-dis', ro()));
    return b;
  };
  const chip = (s, kind = '') => el('div', 'pk-chip' + (kind === true ? ' gold' : kind ? ' ' + kind : ''), T(s, kind === true ? TXT.ink : TXT.white));
  const btn = (label, fn, { pal = TXT.white, dis = () => false, on = () => false } = {}) => {
    const b = el('div', 'pk-btn', T(label, pal)); b.dataset.label = label; tap(b, fn);
    return reg(b, () => { b.classList.toggle('dis', !!dis()); b.classList.toggle('on', !!on()); });
  };
  const note = (s, pal = TXT.dim, w = 132) => para(s, pal, w);
  // a pixel text field: tap to type (the phone's key() feeds it), Enter / Esc / a tap elsewhere ends it
  const field = (placeholder, get, set, { max = 16, allow = /^[\x20-\x7e]$/, onEnter = null, ro = () => false } = {}) => {
    const f = el('div', 'pp-field'), text = el('div', 'pp-line'), caret = el('div', 'caret'); f.dataset.label = placeholder;
    f.append(text, caret);
    const F = {
      el: f, max, allow, get, onEnter,
      set: (v) => { set(String(v).slice(0, max)); F.paint(); },
      paint: () => { const v = String(get() ?? ''); const s = v ? v : env.focused() === F ? '' : placeholder; const key = `${s}|${!!v}`; if (f.dataset.k !== key) { f.dataset.k = key; text.replaceChildren(...(s ? [T(s.slice(-26), v ? TXT.white : TXT.faint)] : [])); } f.classList.toggle('pp-dis', ro()); },
    };
    tap(f, () => { if (ro()) { env.denied?.(f); return; } env.focusField(F); });
    reg(f, F.paint);
    return f;
  };
  return { el, tap, reg, T, sec, group, seg, sw, info, stepper, confirm, chip, btn, note, field, txt, para, TXT };
}

// ---------------------------------------------------------------- keyed lists: rows made once per key, patched after
// keyed(box, make) -> update(items, keyOf): a row per key, made by make(item) -> { el, paint(item) }; rows that stay
// are repainted (each paint skips what didn't change) and moved only if their order changed; gone rows are removed.
export function keyed(box, make) {
  const rows = new Map();
  let made = 0;
  const update = (items, keyOf) => {
    const keep = new Set();
    let prev = null;
    for (const it of items) {
      const k = String(keyOf(it)); keep.add(k);
      let r = rows.get(k);
      if (!r) { r = make(it); rows.set(k, r); made++; }
      r.paint(it);
      const want = prev ? prev.nextSibling : box.firstChild;
      if (want !== r.el) box.insertBefore(r.el, want || null);
      prev = r.el;
    }
    for (const [k, r] of rows) if (!keep.has(k)) { r.el.remove(); rows.delete(k); }
    return rows;
  };
  return { update, rows, get made() { return made; } };
}

// set the children of e only when key changes (text canvases are cheap but not free)
export function patch(e, key, kids) { if (e.dataset.k === key) return false; e.dataset.k = key; e.replaceChildren(...kids); return true; }
