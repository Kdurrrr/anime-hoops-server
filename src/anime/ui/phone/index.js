// The anime game's phone (directive 11, W5): the hub of the multiplayer world. It is the street game's phone (src/ui/menu.js
// + src/ui/pixkit.js) - the same body, wallpaper, frame, status bar, home grid, app screens, home bar, timings (slides up
// 0.55 s cubic-bezier(.18,1.2,.32,1), down 0.5 s cubic-bezier(.2,1.12,.3,1), an app fades in 0.18 s and slides in steps(4),
// home scales to .94 under it) and controller highlight - with the world's apps:
//   Rooms      the live room list: search, filters, refresh, details, join / watch, create, leave (apps-rooms.js)
//   Room       members, map, phase, score, the roster by team and position; claim a slot, release, spectate
//   Host       the host's controls (read-only for everyone else): name, size, map, format, slot plan, rules,
//              live roster (add / remove AI), start / end the match, hand over the host
//   Character  the street game's Closet (src/ui/closet.js closetPage + its zoom on you), saved to your profile
//   Styles     every Style, its moves and awakening; pick one (only the Style changes)
//   Zones      every Zone, its effect, its components for your Style; pick one (only the Zone changes)
//   Loadout    Style + Zone + you, and a change that's waiting
//   Settings   the anime game's own settings (fx/quality.js, localStorage 'anime.fx') and the network
//
// createPhone(opts) -> { open, close, toggle, isOpen, show(appId), inputBlocked(code), key(code, down, ch), nav, activate,
//                        back, update(dt), refresh(), el, app, dispose }
// opts: client (net/client.js or the mock), profile ({ name, outfit, saveOutfit(o), body?() }), styles / zones (arrays or
// functions), stages ([{ id, name }]), onClose, gameCanvas + closetAnchor() (the Closet's zoom), sound(name, vol),
// zoneComponents(zoneId, styleId) (W4's; found in core/style.js when it exists), mount (default document.body).
//
// Input contexts: while the phone is open only walking (W A S D) reaches the game; a text field being typed in takes
// every key; closing ends typing. Clicks on the phone never reach the game canvas. The phone pauses nothing.
import { injectStyle } from '../../../ui/widgets.js';
import { U, TXT, txt, show, phoneBody, screenFill } from '../../../ui/pixkit.js';
import { CSS, PW, PH, HEAD, px, makeKit, patch } from './kit.js';
import { worldIcon, signalIcon, homeBarCanvas, crownGlyph } from './icons.js';
import { readWorld, friendly, SOFT, PHASE_LABEL, call as callClient } from './model.js';
import { roomsApp, roomApp, hostApp } from './apps-rooms.js';
import { characterApp, stylesApp, zonesApp, loadoutApp, settingsApp, makeYou } from './apps-you.js';
import { serversApp } from './apps-servers.js';

export const APPS = [
  ['rooms', 'Rooms', 'rooms'], ['room', 'Room', 'room'], ['host', 'Host', 'host'], ['character', 'Closet', 'character'],
  ['styles', 'Styles', 'styles'], ['zones', 'Zones', 'zones'], ['settings', 'Setup', 'settings'], ['loadout', 'Loadout', 'loadout'],     // (the long name on the right edge)
  ['servers', 'Servers', 'servers'],     // every game server and who is on it (apps-servers.js, docs/anime/SERVERS.md)
];
const WALK = new Set(['KeyW', 'KeyA', 'KeyS', 'KeyD']);
const NAV = { ArrowUp: [0, -1], ArrowDown: [0, 1], ArrowLeft: [-1, 0], ArrowRight: [1, 0] };
const EVENTS = ['world', 'state', 'rooms', 'list', 'room', 'members', 'roster', 'phase', 'host', 'joined', 'left', 'welcome'];
const NOTE_MAX = 5;

export function createPhone(opts = {}) {
  const { client = null, onClose = null, mount = null, escToggles = true } = opts;
  injectStyle('anime-world-phone', CSS());
  const sound = (n, v) => { try { opts.sound?.(n, v); } catch { /* (no sound) */ } };
  const S = { open: false, app: null, stack: [], live: [], focus: null, notes: [], world: null, prev: null, unsubs: [], toastT: null, timer: null, pageCtx: null };

  // ---- the kit, wired to this phone
  const K = makeKit({
    sound, live: () => S.live, focused: () => S.focus,
    focusField: (F) => focusField(F),
    denied: () => { toast('only the host can change that', TXT.red); sound('thud', 0.2); },
  });
  const { el, tap, T } = K;

  // ---- the phone: body + wallpaper, the status bar, the home screen, an app over it, the home bar, a toast
  const body = phoneBody(PW, PH, {}), scr = body.screen;
  const root = el('div'); root.id = 'menu'; root.classList.add('anime-phone');
  root.addEventListener('contextmenu', (e) => e.preventDefault());
  for (const ev of ['mousedown', 'mouseup', 'click', 'pointerdown', 'pointerup', 'wheel', 'touchstart', 'dblclick']) root.addEventListener(ev, (e) => e.stopPropagation());
  root.append(show(body.canvas));
  const screen = el('div', 'ph-scr'); Object.assign(screen.style, { left: px(scr.x), top: px(scr.y), width: px(scr.w), height: px(scr.h) });
  const time = el('div'), place = el('div'), sig = el('div');
  const status = el('div', 'ph-status', time, el('div', 'ph-icons', place, sig));
  // home: the clock, who and where you are, the apps, quick tiles and notes
  const bigTime = el('div'), who = el('div', 'pp-line c'), where = el('div', 'pp-line c');          // (one line under the clock, as the street phone's date)
  const grid = el('div', 'ph-grid');
  const appEls = {};
  for (const [id, name, ic] of APPS) { if (id === 'servers' && !opts.servers) continue;   // (only with more than one server)
    const a = tap(el('div', 'ph-app', worldIcon(ic), T(name)), () => openApp(id)); a.dataset.app = id; appEls[id] = a; grid.append(a); }
  const quick = el('div', 'pp-quick'), notesBox = el('div', 'pp-list');
  // (a third row of apps - Servers, with several servers - moves the quick tiles and notes down below it)
  const home = el('div', grid.children.length > 8 ? 'ph-home rows3' : 'ph-home', el('div', 'ph-clock', bigTime, el('div', 'pp-line c', who, where)), grid, el('div', 'pp-notes', quick, notesBox));
  const appBg = show(screenFill(PW, PH, scr, body.inScreen, { head: HEAD }));
  const title = el('div', 'ph-title'), backLabel = el('div', 'pp-line');
  const back = tap(el('div', 'ph-back', backLabel), () => goBack());
  const page = el('div', 'ph-body');
  const appView = el('div', 'ph-open', appBg, el('div', 'ph-bar', back, title), page);
  const homeBar = tap(el('div', 'ph-homebar', show(homeBarCanvas())), () => (S.app ? goHome() : close()), () => sound('thud', 0.25));
  const toastEl = el('div', 'pp-toast');
  screen.append(home, appView, status, toastEl, homeBar);
  root.append(screen);
  (mount || document.body).append(root);
  // (a tap anywhere on the phone that isn't a text field ends typing)
  root.addEventListener('mousedown', (e) => { if (S.focus && !S.focus.el.contains(e.target)) blurField(); }, true);

  // ---- you (profile, body, outfit, loadout) and the app context
  const you = makeYou({ client, profile: opts.profile, styles: opts.styles, zones: opts.zones, zoneComponents: opts.zoneComponents });
  const world = () => S.world || (S.world = readWorld(client));
  const ctx = {
    K, S, client, opts, sound, you, world,
    call: (name, ...a) => {
      const r = callClient(client, name, ...a);
      if (r && r.missing) toast(`${r.missing}: ${friendly('missing')}`, TXT.red);
      return r;
    },
    go: (id, sub = null, arg = null) => openApp(id, sub, arg, true),
    toast: (s, pal) => toast(s, pal), note: (s, pal) => note(s, pal),
    stages: () => (typeof opts.stages === 'function' ? opts.stages() : opts.stages) || null,
    refresh: () => refresh(),
    // when pred(world) first holds (checked after each refresh, for up to 15 s), run fn - once
    waitFor: (pred, fn) => { const until = Date.now() + 15000; S.wait = { pred: (w) => (Date.now() > until ? ((S.wait = null), false) : pred(w)), fn }; },
  };
  const PAGES = {
    rooms: (sub, arg) => roomsApp(ctx, sub, arg), room: () => roomApp(ctx), host: () => hostApp(ctx),
    character: () => characterApp(ctx), styles: () => stylesApp(ctx), zones: () => zonesApp(ctx), loadout: () => loadoutApp(ctx), settings: () => settingsApp(ctx),
    servers: () => serversApp(ctx),
  };
  const SUB_TITLE = { create: 'New room', details: 'Room' };

  function openApp(id, sub = null, arg = null, push = false) {
    const a = APPS.find((x) => x[0] === id); if (!a) return;
    blurField();
    if (id !== S.app) ctx.closet?.out?.();
    if (!push) S.stack = [];
    S.stack.push({ id, sub, arg });
    S.app = id; S.live = []; S.pageCtx = null;
    title.replaceChildren(T(sub ? SUB_TITLE[sub] || a[1] : a[1], TXT.white));
    backLabel.replaceChildren(T('<', TXT.gold), T(S.stack.length > 1 ? 'back' : 'home', TXT.gold));
    page.replaceChildren(...PAGES[id](sub, arg).filter(Boolean)); page.scrollTop = 0;
    appView.classList.add('on'); home.classList.add('away');
    P.el = null;
  }
  function goBack() {
    if (S.stack.length > 1) { S.stack.pop(); const t = S.stack.pop(); openApp(t.id, t.sub, t.arg, true); return; }
    goHome();
  }
  function goHome() { blurField(); ctx.closet?.out?.(); S.app = null; S.stack = []; S.live = []; appView.classList.remove('on'); home.classList.remove('away'); paintHome(); }

  // ---- text fields
  function focusField(F) { if (S.focus === F) return; blurField(); S.focus = F; F.el.classList.add('focus'); F.paint(); }
  function blurField() { const F = S.focus; if (!F) return; S.focus = null; F.el.classList.remove('focus'); F.paint(); }
  function typeKey(code, ch) {
    const F = S.focus;
    if (code === 'Escape' || code === 'Tab') { blurField(); return; }
    if (code === 'Enter' || code === 'NumpadEnter') { const f = F.onEnter; blurField(); f?.(); return; }
    const v = String(F.get() ?? '');
    if (code === 'Backspace') { F.set(v.slice(0, -1)); return; }
    if (typeof ch === 'string' && ch.length === 1 && F.allow.test(ch) && v.length < F.max) F.set(v + ch);
  }

  // ---- toast and notes
  function toast(s, pal = TXT.white) {
    toastEl.replaceChildren(el('div', 'pp-toastbox', txt(String(s).slice(0, 40), pal)));
    toastEl.classList.add('on'); clearTimeout(S.toastT); S.toastT = setTimeout(() => toastEl.classList.remove('on'), 2600);
  }
  function note(s, pal = TXT.dim) {
    S.notes.unshift({ s: String(s).slice(0, 44), pal, at: Date.now() });
    if (S.notes.length > NOTE_MAX) S.notes.length = NOTE_MAX;
    if (S.open && !S.app) paintHome();
  }
  // what changed between two looks at the world, as notes for you
  function diffWorld(a, b) {
    if (!a) return;
    if (a.connected && !b.connected) note('connection lost - reconnecting', TXT.red);
    else if (!a.connected && b.connected) note('connected', TXT.green);
    const ra = a.room, rb = b.room;
    if (rb && (!ra || ra.id !== rb.id)) note(`you joined ${rb.name}`, TXT.white);
    else if (!rb && ra && b.where === 'plaza') note(`back in ${b.plaza?.name || 'the plaza'}`, TXT.dim);
    if (ra && rb && ra.id === rb.id) {
      if (ra.host !== rb.host) note(rb.isHost ? 'you are the host now' : `${b.members.find((m) => m.id === rb.host)?.name || 'someone'} is the host now`, TXT.gold);
      if (ra.phase !== rb.phase) note(rb.phase === 'starting' ? 'match starting' : rb.phase === 'match' ? 'match on - good luck' : ra.phase === 'match' ? 'match over' : `room: ${PHASE_LABEL[rb.phase]}`, TXT.gold);
      if (ra.map !== rb.map) note(`map: ${rb.map}`, TXT.dim);
    }
    const sa = a.slots.find((s) => s.mine), sb = b.slots.find((s) => s.mine);
    if (sb && sb.kind !== 'pending' && (!sa || sa.slot !== sb.slot || sa.kind === 'pending')) note(`slot granted: ${sb.team ? 'B' : 'A'} ${sb.pos || sb.slot + 1}`, TXT.green);
    else if (sb && sb.kind === 'pending' && (!sa || sa.slot !== sb.slot)) note(`slot ${sb.pos || sb.slot + 1} pending`, TXT.gold);
    else if (sa && !sb && rb && ra?.id === rb.id) note('you are watching now', TXT.dim);
  }

  // ---- the status bar, the home screen, the live parts of the page
  const clock = () => { const d = new Date(); return `${((d.getHours() + 11) % 12) + 1}:${String(d.getMinutes()).padStart(2, '0')}`; };
  function placeName(w) { return w.where === 'room' ? w.room.name : w.where === 'plaza' ? w.plaza.name : w.where === 'offline' ? (w.conn === 'connecting' ? 'connecting' : 'offline') : 'no room'; }
  function paintStatus(w) {
    const c = clock();
    patch(time, c, [T(c)]);
    const pn = placeName(w).toLowerCase().slice(0, 8);
    patch(place, pn, [T(pn, TXT.faint)]);
    patch(sig, String(w.bars), [signalIcon(w.bars)]);
  }
  function paintHome() {
    const w = world(), c = clock();
    patch(bigTime, c, [txt(c, TXT.white, U * 3, { bold: true })]);
    const me = w.me.name;
    patch(who, `${me}|${w.room?.isHost}`, [T(me, TXT.gold), ...(w.room?.isHost ? [crownGlyph()] : [])]);
    const wh = w.where === 'room' ? `${w.room.name.toLowerCase()}, ${PHASE_LABEL[w.room.phase] || w.room.phase}` : w.where === 'plaza' ? `in ${w.plaza.name}` : w.where === 'offline' ? (w.conn === 'connecting' ? 'connecting...' : 'offline') : 'not in a room';
    patch(where, wh, [T(wh, w.connected ? TXT.dim : TXT.red)]);
    const qk = `${w.where}|${!!w.room?.isHost}`;
    if (quick.dataset.k !== qk) {
      quick.dataset.k = qk;
      const qb = (label, fn) => { const b = tap(el('div', 'pk-btn', T(label)), fn); b.dataset.label = label; return b; };
      quick.replaceChildren(...(w.where === 'room'
        ? [qb('roster', () => openApp('room')), qb(w.room.isHost ? 'host' : 'rooms', () => openApp(w.room.isHost ? 'host' : 'rooms'))]
        : [qb('find a room', () => openApp('rooms')), qb('create', () => openApp('rooms', 'create'))]));
    }
    const nk = S.notes.map((n) => n.s).join('|');
    patch(notesBox, nk, S.notes.length ? [K.group(...S.notes.slice(0, 4).map((n, i) => el('div', 'pp-note', T(n.s, i ? TXT.faint : n.pal))))] : []);
  }
  function refresh() {
    try {
      const w = readWorld(client);
      diffWorld(S.prev, w);
      S.prev = w; S.world = w;
      if (!S.open) return;
      paintStatus(w);
      if (!S.app) paintHome();
      for (const f of S.live) f();
      // (a page waiting for something - "go to the Room app once you're in it")
      if (S.wait && S.wait.pred(w)) { const f = S.wait.fn; S.wait = null; f(); }
    } catch (e) { (globalThis.window?.__reportError || console.error)(e, 'phone'); }
  }
  // the client's events: repaint what's live (the rows patch themselves in place)
  if (client?.on) {
    for (const ev of EVENTS) S.unsubs.push(client.on(ev, () => refresh()));
    const rej = (r) => { const s = friendly(r), pal = SOFT.has(r?.reason) ? TXT.gold : TXT.red; note(s, pal); if (S.open) toast(s, pal); };
    S.unsubs.push(client.on('reject', rej));
    S.unsubs.push(client.on('errors', (r) => rej(Array.isArray(r) ? r[r.length - 1] : r)));
  }
  S.prev = readWorld(client);

  // ---- open and close
  function open() {
    if (S.open) return;
    S.open = true; root.classList.add('open'); document.body.classList?.add('menu-open');
    goHome(); S.open && refresh(); sound('zip', 0.3);
    S.timer = setInterval(refresh, 500);
  }
  function close() {
    if (!S.open) return;
    S.open = false; blurField(); root.classList.remove('open'); document.body.classList?.remove('menu-open');
    clearInterval(S.timer); S.timer = null;
    ctx.closet?.out?.();
    if (P.el) P.el.classList.remove('pad-focus'); P.el = null;
    onClose?.();
  }
  function toggle() { if (S.open) { close(); sound('thud', 0.3); } else open(); }

  // ---- the controller and the arrows: a highlight steps through what can be tapped (menu.js pad-02)
  const P = { el: null, on: false };
  const FOCUSABLE = '.pk-row.click:not(.pp-dis), .pk-btn:not(.dis), .pk-map:not(.here), .pk-danger:not(.pp-dis), .pp-field:not(.pp-dis), .pp-room, .pp-slot.click, .ck-tab, .ck-sw, .ck-tile:not(.off)';
  const focusables = () => {
    const list = S.app ? [back, ...page.querySelectorAll(FOCUSABLE)] : [...grid.children, ...quick.children];
    return list.filter((e) => e === back || e.offsetParent !== null || e.offsetParent === undefined);
  };
  const mark = (e) => { if (P.el) P.el.classList.remove('pad-focus'); P.el = e; P.on = true; if (e) { e.classList.add('pad-focus'); e.scrollIntoView?.({ block: 'nearest' }); } };
  root.addEventListener('mousedown', () => { if (P.el) P.el.classList.remove('pad-focus'); P.el = null; P.on = false; }, true);
  function nav(dx, dy) {
    if (!S.open) return;
    const L = focusables(); if (!L.length) return;
    if (!P.el || !L.includes(P.el)) { mark(L[S.app && L.length > 1 ? 1 : 0]); sound('tick', 0.3); return; }
    const r0 = P.el.getBoundingClientRect(), c0 = { x: r0.left + r0.width / 2, y: r0.top + r0.height / 2 };
    let best = null, bs = Infinity;
    for (const e of L) {
      if (e === P.el) continue;
      const r = e.getBoundingClientRect(), vx = r.left + r.width / 2 - c0.x, vy = r.top + r.height / 2 - c0.y;
      const along = vx * dx + vy * dy, side = Math.abs(vx * dy) + Math.abs(vy * dx);
      if (along <= 1) continue;
      const s = along + side * 2.2;
      if (s < bs) { bs = s; best = e; }
    }
    // (no layout - a headless page - or nothing that way: step through the list in order)
    if (!best) { const i = L.indexOf(P.el), j = i + (dx + dy > 0 ? 1 : -1); if (r0.width === 0 && L[j]) best = L[j]; }
    if (best) { mark(best); sound('tick', 0.3); }
  }
  function activate() { if (!S.open) return; if (!P.el || !focusables().includes(P.el)) { nav(0, 1); return; } const e = P.el; e.click(); setTimeout(() => { if (P.on && !focusables().includes(P.el)) { P.el = null; nav(0, 1); } }, 30); }
  function backOut() { if (!S.open) return; if (S.focus) { blurField(); return; } if (S.app) { goBack(); sound('thud', 0.25); P.el = null; } else toggle(); }

  // ---- keys: what the phone takes, and what it keeps from the game
  function inputBlocked(code) {
    if (!S.open) return false;
    if (S.focus) return true;
    return !WALK.has(code);
  }
  function key(code, down = true, ch = null) {
    if (!S.open) {
      if (down && escToggles && code === 'Escape') { open(); return true; }
      return false;
    }
    if (!down) return inputBlocked(code);
    if (S.focus) { typeKey(code, ch); return true; }
    if (NAV[code]) { nav(...NAV[code]); return true; }
    if (code === 'Enter' || code === 'NumpadEnter') { activate(); return true; }
    if (code === 'Backspace') { backOut(); return true; }
    if (code === 'Escape') { toggle(); return true; }
    return false;
  }

  ctx.closet = null;                        // (apps-you.js characterApp sets { out, update } while the Closet is open)
  function update(dt) { try { ctx.closet?.update?.(dt); } catch (e) { (globalThis.window?.__reportError || console.error)(e, 'phone closet'); } }
  function dispose() { close(); for (const u of S.unsubs) { try { u?.(); } catch { /* (gone) */ } } S.unsubs = []; root.remove(); }

  return {
    open, close, toggle, show: (id, sub, arg) => { if (!S.open) open(); openApp(id, sub, arg); }, home: goHome, back: backOut, nav, activate,
    inputBlocked, key, update, refresh, dispose,
    get isOpen() { return S.open; }, get app() { return S.app; }, get sub() { return S.stack[S.stack.length - 1]?.sub || null; }, get typing() { return !!S.focus; },
    get notes() { return S.notes.map((n) => n.s); }, el: root, _S: S, _ctx: ctx,
  };
}
