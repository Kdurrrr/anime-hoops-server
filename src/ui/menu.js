// The menu (Esc) is your phone: it comes up in the corner of the screen while your player takes theirs out
// in the game (main.js phoneStep: both hands on it, or one with the ball held at the hip - walking only,
// you're on your phone). Hi-bit pixel art (src/ui/pixkit.js): the body and wallpaper are painted per pixel
// once; the home screen is a clock and a grid of apps, each app is a screen of its own.
//   Maps     a picture of each place and its name - tap one (twice) to go there
//   Court    the rules, what kind of court it is (South Beach)
//   Crowd    who shows up, a new neighborhood
//   Talk     talk on / emojis / off, the bleep
//   Sky      the weather
//   Clock    the hour, stopping the clock
//   Setup    sound, wide view, the score and clock, dunk cams
//   Keys     the controls
// Settings only: who you play, asking people, calling next are all in the game. Nothing in it takes the
// keyboard (no <button>, no <input>), so every key still reaches the game. It holds no game state:
// everything goes through window.game.ui (main.js).
import { injectStyle } from './widgets.js';
import { U, TXT, txt, para, icon, appIcon, switchCanvas, phoneBody, screenFill, panelCss, show, canvas, padGlyph } from './pixkit.js';

const SHORT = { beach: 'S. Beach', neighborhood: 'Park', college: 'College', highschool: 'High school', famous: 'Famous run' };
const RARITY = { realistic: ['Real', 'real-life odds'], lively: ['Lively', 'elite people show up now and then'], jackpot: ['Jackpot', 'prospects and pros everywhere'] };
const WEATHER = [['clear', 'Clear', 'sun'], ['cloudy', 'Cloudy', 'cloud'], ['windy', 'Windy', 'wind'], ['shower', 'Rain', 'rain']];
const DAYS = { Mon: 'Monday', Tue: 'Tuesday', Wed: 'Wednesday', Thu: 'Thursday', Fri: 'Friday', Sat: 'Saturday', Sun: 'Sunday' };
const KEYS = [
  ['Move', [[['W', 'A', 'S', 'D'], 'move'], [['Shift'], 'sprint'], [['Ctrl'], 'walk'], [['V'], 'face up']]],
  ['Ball', [[['<', '^', '>', 'v'], 'arrows: where the ball goes'], [['B'], 'protect, box out'], [['N'], 'hold it'], [['X'], 'toss it']]],
  ['Fakes', [[['J'], 'dribbling: hesi - then W or Shift to go'], [['A', 'J'], 'shoulder fake (or D)'], [['S', 'J'], 'step-back dribble'], [['J', 'J'], 'rocker']]],
  ['Holding it', [[['N'], 'hold it: triple threat'], [['J'], 'jab step - WASD: which way'], [['J', 'J'], 'rocker step'], [['J', 'W'], 'jab, then toward it: go'], [['W', 'A', 'S', 'D'], 'pivot on your pivot foot'], [['K', 'J'], 'up-fake (before you leave the floor)']]],
  ['Shoot', [[['K'], 'shoot - tap: a normal release; hold, let go in the green'], [['S', 'K'], 'fadeaway'], [['A', 'K'], 'side-step jumper (or D)'], [['W', 'K'], 'driving: a finish; let go of W: pull-up'], [['F'], 'pump fake'], [['Space'], 'jump - F to spin'], [['Space', 'K'], 'at the rim: dunk']]],
  ['People', [[['Enter'], 'ask, play, leave, call next'], [['R'], 'no thanks'], [['Tab'], "who's who (hold)"], [['Q'], 'taunt'], [['E'], 'respect'], [['Esc'], 'your phone']]],
  ['View', [[['C'], 'camera: follow, game, free']]],
];
// the same on a PlayStation controller (control/gamepad.js): what the Keys app shows first while one is connected
const PAD_LIST = [
  ['Controller', [[['ls'], 'move - a little tilt walks, halfway jogs, all the way runs'], [['R2'], 'sprint'], [['rs'], 'the ball goes where you point'],
    [['square'], 'shoot - hold, let go in the green; the stick away: fade'], [['cross'], 'jump - with square at the rim: dunk'], [['circle'], 'pump fake'],
    [['L2'], 'fake: hesi, shoulder, step-back; holding it: jab'], [['triangle'], 'ask, play, call next, leave'], [['L1'], 'protect, box out'], [['R1'], 'hold it'],
    [['R3'], 'face up'], [['up', 'down'], 'taunt / respect'], [['left'], 'no thanks'], [['right'], 'camera'], [['touch'], 'toss'], [['create'], "who's who (hold)"], [['options'], 'your phone - d-pad, cross, circle']]],
];
const APPS = [
  ['maps', 'Maps', 'maps'], ['court', 'Court', 'court'], ['crowd', 'Crowd', 'people'], ['talk', 'Talk', 'chat'],
  ['sky', 'Sky', 'weather'], ['clock', 'Clock', 'clock'], ['setup', 'Setup', 'settings'], ['keys', 'Keys', 'controls'],
];
const PW = 164, PH = 336, HEAD = 34;        // the phone and the app header, in UI pixels

const px = (v) => `${(v * U).toFixed(3)}px`;
const CSS = () => `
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
#menu .ph-clock{position:absolute;left:0;right:0;top:${px(24)};display:flex;flex-direction:column;align-items:center;gap:${px(2)}}
#menu .ph-grid{position:absolute;left:${px(8)};right:${px(8)};top:${px(76)};display:grid;grid-template-columns:repeat(4,${px(26)});justify-content:space-between;row-gap:${px(8)}}
#menu .ph-app{display:flex;flex-direction:column;align-items:center;gap:${px(2)};cursor:pointer}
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
#menu .pk-map .pic .tag{position:absolute;left:${px(4)};top:${px(4)}}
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
`;

export function createMenu(ui) {
  injectStyle('ui-menu-phone-os', CSS());
  const S = { open: false, app: null, live: [] };
  const tick = () => ui.sound('tick', 0.3);
  const el = (tag, cls, ...kids) => { const e = document.createElement(tag); if (cls) e.className = cls; for (const k of kids) if (k) e.append(k); return e; };
  // a tap that never takes focus (mousedown swallowed), with a soft tick
  const tap = (e, fn, sound = tick) => { e.addEventListener('mousedown', (ev) => { ev.preventDefault(); ev.stopPropagation(); }); e.addEventListener('click', (ev) => { ev.stopPropagation(); sound?.(); fn(ev); }); return e; };
  const reg = (w, f) => { S.live.push(f); f(); return w; };
  const T = (s, pal = TXT.white) => txt(s, pal);

  // ---- widgets
  const sec = (t) => el('div', 'pk-sec', T(t, TXT.faint));
  const group = (...rows) => { const g = el('div', 'pk-group'); rows.forEach((r, i) => { if (i) g.append(el('div', 'pk-sep')); g.append(r); }); return g; };
  const seg = (opts, get, set) => {
    const w = el('div', 'pk-seg');
    for (const [v, label, hint, ic] of opts) { const b = el('div', 'pk-btn', ic ? icon(ic) : null, T(label)); b.dataset.v = String(v); if (hint) b.title = hint; tap(b, () => { set(v); paint(); }); w.append(b); }
    const paint = () => { for (const b of w.children) b.classList.toggle('on', b.dataset.v === String(get())); };
    return reg(w, paint);
  };
  const sw = (label, get, set, hint) => {
    const r = el('div', 'pk-row click', T(label)), box = el('div'); r.append(box); if (hint) r.title = hint;
    let shown = null;
    const paint = () => { const on = !!get(); if (on !== shown) { shown = on; box.replaceChildren(switchCanvas(on)); } };
    tap(r, () => { set(!get()); paint(); }, () => ui.sound('lock', 0.2));
    return reg(r, paint);
  };
  // a row that shows something live (the controller's name)
  const info = (label, get) => {
    const v = el('div'), r = el('div', 'pk-row', T(label), v);
    let shown = null;
    const paint = () => { const s = String(get()); if (s !== shown) { shown = s; v.replaceChildren(T(s, TXT.dim)); } };
    return reg(r, paint);
  };
  const stepper = (label, get, dec, inc, fmt) => {
    const v = el('div'), m = el('div', 'pk-btn', T('-')), p = el('div', 'pk-btn', T('+'));
    const r = el('div', 'pk-row', T(label), el('div', 'pk-step', m, v, p));
    let shown = null;
    const paint = () => { const s = fmt(get()); if (s !== shown) { shown = s; v.replaceChildren(T(s, TXT.gold)); } };
    tap(m, () => { dec(); paint(); }); tap(p, () => { inc(); paint(); });
    return reg(r, paint);
  };
  const confirm = (label, armLabel, fn) => {
    const b = el('div', 'pk-danger', T(label, TXT.red)); let t = 0, timer = null;
    const reset = () => { t = 0; b.classList.remove('armed'); b.replaceChildren(T(label, TXT.red)); };
    tap(b, () => { if (performance.now() - t < 3000) { clearTimeout(timer); reset(); fn(); return; } t = performance.now(); b.classList.add('armed'); b.replaceChildren(T(armLabel)); timer = setTimeout(reset, 3000); });
    return b;
  };
  const chip = (s, gold = false) => el('div', 'pk-chip' + (gold ? ' gold' : ''), T(s, TXT.white));

  // ---- the phone: body + wallpaper, the status bar, the home screen, an app screen over it, the home bar
  const body = phoneBody(PW, PH, {}), scr = body.screen;
  const root = el('div'); root.id = 'menu';
  root.addEventListener('contextmenu', (e) => e.preventDefault());
  root.addEventListener('mousedown', (e) => e.stopPropagation());
  root.append(show(body.canvas));
  const screen = el('div', 'ph-scr'); Object.assign(screen.style, { left: px(scr.x), top: px(scr.y), width: px(scr.w), height: px(scr.h) });
  const time = el('div'), batt = el('div'), status = el('div', 'ph-status', time, el('div', 'ph-icons', signalIcon(), batt));
  // home: the clock, the date, the apps
  const bigTime = el('div'), date = el('div');
  const grid = el('div', 'ph-grid');
  for (const [id, name, ic] of APPS) grid.append(tap(el('div', 'ph-app', appIcon(ic), T(name)), () => openApp(id)));
  const home = el('div', 'ph-home', el('div', 'ph-clock', bigTime, date), grid);
  // an app: its own background (the phone's exact rounded screen), a bar with back + its name, its page
  const appBg = show(screenFill(PW, PH, scr, body.inScreen, { head: HEAD }));
  const title = el('div', 'ph-title'), back = tap(el('div', 'ph-back', T('<', TXT.gold), T('home', TXT.gold)), () => goHome());
  const page = el('div', 'ph-body');
  const appView = el('div', 'ph-open', appBg, el('div', 'ph-bar', back, title), page);
  const homeBar = tap(el('div', 'ph-homebar', show(homeBarCanvas())), () => (S.app ? goHome() : close()), () => ui.sound('thud', 0.25));
  screen.append(home, appView, status, homeBar);
  root.append(screen);
  document.body.append(root);

  // the hint in the corner (click it too): fades after a few seconds, back on hover
  const hint = document.getElementById('hud');
  if (hint) {
    hint.className = 'pk-hint'; hint.replaceChildren(el('div', 'pk-key', txt('Esc', TXT.gold)), txt('phone'));
    tap(hint, () => toggleMenu(), null);
    setTimeout(() => hint.classList.add('faded'), 6000);
  }

  const APP_PAGES = {
    maps: () => ui.maps.map((m) => {
      const here = m.id === ui.map, pic = el('div', 'pic');
      pic.style.backgroundImage = `url(assets/maps/${m.id}.png)`;
      if (here) pic.append(el('div', 'tag', chip('you are here', true)));
      pic.append(el('div', 'go', chip('tap again to go')));
      const card = el('div', 'pk-map' + (here ? ' here' : ''), pic, el('div', 'nm', T(m.label, here ? TXT.gold : TXT.white)));
      if (!here) {
        let t = 0, timer = null;
        tap(card, () => {
          if (performance.now() - t < 3000) { ui.sound('splash', 0.5); setTimeout(() => ui.goMap(m.id), 160); return; }
          t = performance.now(); card.classList.add('armed');
          clearTimeout(timer); timer = setTimeout(() => { t = 0; card.classList.remove('armed'); }, 3000);
        });
      }
      return card;
    }),
    court: () => [
      sec('Rules'),
      seg([['street', 'Street', 'make it, take it - out is out, no fouls called'], ['league', 'League', "loser's ball - fouls and out of bounds called"]], ui.rules.get, ui.rules.set),
      ...(ui.settings.length ? [sec('What kind of court'), seg(ui.settings.map((s) => [s.id, SHORT[s.id] || s.label, s.note]), ui.setting.get, ui.setting.set)] : []),
    ],
    crowd: () => [
      sec('Who shows up'),
      seg(ui.rarities.map((r) => [r, RARITY[r]?.[0] || r, RARITY[r]?.[1]]), ui.rarity.get, ui.rarity.set),
      sec('Neighborhood'),
      confirm('New neighborhood', 'Sure? Tap again', () => { ui.newNeighborhood(); ui.sound('mega', 0.4); }),
    ],
    talk: () => [
      sec('Talk'),
      seg([['full', 'On'], ['emoji', 'Emoji'], ['off', 'Off']], ui.talk.get, ui.talk.set),
      el('div', 'pk-sec'),
      group(sw('Bleep swears', ui.bleep.get, ui.bleep.set)),
    ],
    sky: () => [sec('Weather'), seg(WEATHER.map(([v, l, ic]) => [v, l, null, ic]), ui.weather.get, ui.weather.set)],
    clock: () => {
      const big = el('div', 'pk-big');
      reg(big, () => { const c = ui.day().clock.toLowerCase(); if (big.dataset.v !== c) { big.dataset.v = c; big.replaceChildren(txt(c, TXT.white, U * 2, { bold: true })); } });
      return [big, group(
        stepper('Hour', () => Math.floor(ui.hour.get()), () => ui.hour.step(-1), () => ui.hour.step(1), (v) => `${((v + 11) % 12) + 1} ${v < 12 ? 'am' : 'pm'}`),
        sw('Stop the clock', ui.paused.get, ui.paused.set, 'a day is 48 minutes'),
      )];
    },
    setup: () => [
      sec('Sound and screen'),
      group(sw('Sound', ui.sound.on.get, ui.sound.on.set), sw('Wide view', ui.wide.get, ui.wide.set, 'see more of the park'), sw('Score and clock', ui.hudOn.get, ui.hudOn.set)),
      sec('Moves'),
      group(sw('Shot meter', ui.cue.get, ui.cue.set, 'hold K into a jumper: let go in the green'), sw('Show my moves', ui.showMoves.get, ui.showMoves.set, 'the move you just did, over your head'), sw('Score marks', ui.marks.get, ui.marks.set, 'a little drawing over you when you score')),
      sec('Controller'),
      group(info('Connected', ui.pad.name), sw('Rumble', ui.pad.rumble.get, ui.pad.rumble.set, 'a dunk, the rim, a bump, a green')),
      sec('Camera (C)'),
      seg([['follow', 'Follow', 'on you, a light lean toward the play'], ['game', 'Game', 'frames the game - yours, or one you stop to watch'], ['free', 'Free', 'only moves when you near the edge']], ui.camera.get, ui.camera.set),
      sec('Dunk cams'),
      seg([[0, 'Ground', 'no slow motion, no zoom'], [1, 'Subtle', 'a hit-pause and a little push-in on big slams'], [2, 'Full', 'slow motion on the big ones']], ui.cine.get, ui.cine.set),
    ],
    keys: () => {
      const p = [];
      // (a controller connected: its layout first, in its own buttons)
      if (ui.pad?.connected()) for (const [t, rows] of PAD_LIST) {
        p.push(sec(t));
        for (const [caps, desc] of rows) p.push(el('div', 'pk-keys', el('div', 'pk-caps', ...caps.map((c) => padGlyph(c))), para(desc, TXT.dim, 70)));
      }
      for (const [t, rows] of KEYS) {
        p.push(sec(t));
        for (const [caps, desc] of rows) p.push(el('div', 'pk-keys', el('div', 'pk-caps', ...caps.map((c) => el('div', 'pk-key', T(c)))), para(desc, TXT.dim, 70)));
      }
      return p;
    },
  };

  function openApp(id) {
    const a = APPS.find((x) => x[0] === id); if (!a) return;
    S.app = id; S.live = [];
    title.replaceChildren(T(a[1], TXT.white));
    page.replaceChildren(...APP_PAGES[id]()); page.scrollTop = 0;
    appView.classList.add('on'); home.classList.add('away');
  }
  function goHome() { S.app = null; S.live = []; appView.classList.remove('on'); home.classList.remove('away'); }

  // the status bar (the game's own clock; the battery runs down through the day), the home clock, and
  // settings that changed somewhere else
  let timer = null; const shown = {};
  const refresh = () => {
    try {
      const d = ui.day(), c = d.clock.replace(/ (AM|PM)$/, '');
      if (shown.c !== c) { shown.c = c; time.replaceChildren(T(c)); bigTime.replaceChildren(txt(c, TXT.white, U * 3, { bold: true })); }
      const dd = `${DAYS[d.weekday] || d.weekday}, ${ui.mapLabel()}`;
      if (shown.d !== dd) { shown.d = dd; date.replaceChildren(T(dd)); }
      const lvl = Math.max(0.08, 1 - Math.max(0, ui.hour.get() - 7) / 19), bl = Math.round(lvl * 12);
      if (shown.b !== bl) { shown.b = bl; batt.replaceChildren(batteryIcon(lvl)); }
      for (const f of S.live) f();
    } catch (e) { window.__reportError?.(e, 'phone'); }
  };
  function open() {
    if (S.open) return;
    S.open = true; root.classList.add('open'); document.body.classList.add('menu-open');
    ui.phone?.(true);
    goHome(); refresh(); ui.sound('zip', 0.3);
    timer = setInterval(refresh, 500);
  }
  function close() {
    if (!S.open) return;
    S.open = false; root.classList.remove('open'); document.body.classList.remove('menu-open'); clearInterval(timer); timer = null;
    ui.phone?.(false);
  }
  function toggleMenu() { if (S.open) { close(); ui.sound('thud', 0.3); } else open(); }

  // ---- the controller (pad-02): a highlight steps through what can be tapped - the apps on the home screen,
  // the back button and every row, switch, choice and map card in an app - toward the nearest one in the
  // direction pushed; cross taps it (its own click: the same sound and the same handler), circle goes back
  // (home, then closes). The highlight shows only once the pad is used; a mouse press hides it.
  const P = { el: null, on: false };
  const focusables = () => {
    const list = S.app ? [back, ...page.querySelectorAll('.pk-row.click, .pk-btn, .pk-map:not(.here), .pk-danger')] : [...grid.children];
    return list.filter((e) => e.offsetParent !== null || e === back);
  };
  const mark = (e) => {
    if (P.el) P.el.classList.remove('pad-focus');
    P.el = e; P.on = true;
    if (e) { e.classList.add('pad-focus'); e.scrollIntoView?.({ block: 'nearest' }); }
  };
  root.addEventListener('mousedown', () => { if (P.el) P.el.classList.remove('pad-focus'); P.el = null; P.on = false; }, true);
  function nav(dx, dy) {
    if (!S.open) return;
    const L = focusables(); if (!L.length) return;
    if (!P.el || !L.includes(P.el)) { mark(L[S.app && L.length > 1 ? 1 : 0]); tick(); return; }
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
    if (best) { mark(best); tick(); }
  }
  function activate() { if (!S.open) return; if (!P.el || !focusables().includes(P.el)) { nav(0, 1); return; } const e = P.el; e.click(); setTimeout(() => { if (P.on && !focusables().includes(P.el)) { P.el = null; nav(0, 1); } }, 30); }
  function backOut() { if (!S.open) return; if (S.app) { goHome(); ui.sound('thud', 0.25); P.el = null; nav(0, 1); } else toggleMenu(); }
  injectStyle('ui-menu-pad', `#menu .pad-focus{outline:${px(1)} solid #ffd36b;outline-offset:${px(1)};box-shadow:0 0 0 ${px(2)} rgba(255,211,107,.25)}`);

  return { open, close, toggle: toggleMenu, show: openApp, home: goHome, nav, activate, back: backOut, get isOpen() { return S.open; }, get app() { return S.app; }, el: root };
}

// status bar icons and the home bar, per pixel
function signalIcon() {
  const c = canvas(11, 7), x = c.getContext('2d');
  for (let b = 0; b < 4; b++) { const h = (2 + b * 1.6) | 0; x.fillStyle = b < 3 ? '#ffffff' : '#8f89b8'; x.fillRect(b * 3, 7 - h, 2, h); }
  return show(c);
}
function batteryIcon(v) {
  const c = canvas(14, 7), x = c.getContext('2d');
  x.fillStyle = '#ffffff'; x.fillRect(0, 0, 12, 1); x.fillRect(0, 6, 12, 1); x.fillRect(0, 0, 1, 7); x.fillRect(11, 0, 1, 7); x.fillRect(12, 2, 2, 3);
  x.fillStyle = v < 0.2 ? '#ff5f6b' : '#ffffff'; x.fillRect(2, 2, Math.max(1, Math.round(v * 8)), 3);
  return show(c);
}
function homeBarCanvas() {
  const w = 46, c = canvas(w, 3), x = c.getContext('2d');
  for (let i = 0; i < w; i++) { x.fillStyle = i === 0 || i === w - 1 ? '#8f89b8' : '#ecebf7'; x.fillRect(i, 0, 1, 1); x.fillStyle = i === 0 || i === w - 1 ? '#5a5680' : '#bdb8d8'; x.fillRect(i, 1, 1, 1); x.fillStyle = 'rgba(6,5,16,.5)'; x.fillRect(i, 2, 1, 1); }
  return c;
}
