// The HUD: sleek and minimal, in the UI's hi-bit pixel art (src/ui/pixkit.js) - the game's pixel font straight
// on the scene with a soft shadow, no boxes; a little darkening in the corners so it reads on anything.
//   top left      the time, big; the sky, the temperature, the day; a thin rule; the numbers that matter -
//                 who's at the court, who's got next, your record here (in a game: your shots, your fouls)
//   top right     round buttons: sound, the keys, your phone (Esc)
//   top middle    in a game: the score - you and them, to what, game point, final - and the moment under it;
//                 watching two people play: their score and "call next"
//   bottom right  the hype gauge (how into it the people around are), the streak, your energy and legs,
//                 and the camera chip (follow / game / free - click it, or C)
// main.js hands it a plain state object (window.game.ui.hud()) a few times a second; the buttons go through
// window.game.ui like everything else.
import { injectStyle } from './widgets.js';
import { U, TXT, txt, icon, bar, show, canvas, padGlyph } from './pixkit.js';

const px = (v) => `${(v * U).toFixed(3)}px`;
const SHADOW = `drop-shadow(0 ${px(1)} 0 rgba(4,3,12,.55)) drop-shadow(0 0 ${px(3)} rgba(4,3,12,.35))`;
const CSS = () => `
.hx{position:fixed;z-index:7;pointer-events:none;filter:${SHADOW};transition:opacity .3s}
.hx.off{opacity:0!important}
.hx-shade{position:fixed;z-index:6;pointer-events:none;transition:opacity .4s}
.hx-shade.tl{left:0;top:0;width:${px(150)};height:${px(80)};background:radial-gradient(ellipse at 0 0,rgba(6,5,16,.42),rgba(6,5,16,0) 70%)}
.hx-shade.br{right:0;bottom:0;width:${px(170)};height:${px(96)};background:radial-gradient(ellipse at 100% 100%,rgba(6,5,16,.42),rgba(6,5,16,0) 70%)}
.hx-tl{left:${px(9)};top:${px(7)};display:flex;flex-direction:column;gap:${px(3)}}
.hx-clock{display:flex;align-items:flex-end;gap:${px(3)}}
.hx-clock .ap{margin-bottom:${px(2)}}
.hx-sky{display:flex;align-items:center;gap:${px(3)}}
.hx-sky>div:last-child{display:flex;align-items:center;gap:${px(3)}}
.hx-sep{width:${px(1)};height:${px(1)};background:#a29cc9;box-shadow:0 0 0 ${px(0.5)} rgba(162,156,201,.5)}
.hx-row.tight{gap:${px(1)};align-items:flex-start}
.hx-rule{height:${px(1)};width:${px(78)};background:rgba(236,235,247,.28);margin:${px(1)} 0}
.hx-stats{display:flex;gap:${px(10)}}
.hx-stat{display:flex;flex-direction:column;gap:${px(2)}}
.hx-tr{right:${px(9)};top:${px(7)};display:flex;gap:${px(4)};pointer-events:auto}
.hx-btn{width:${px(17)};height:${px(17)};display:flex;align-items:center;justify-content:center;cursor:pointer;position:relative;
  border-radius:50%;background:rgba(18,15,34,.38);box-shadow:inset 0 0 0 ${px(1)} rgba(236,235,247,.34);transition:background .15s,box-shadow .15s}
.hx-btn:hover{background:rgba(40,35,70,.62);box-shadow:inset 0 0 0 ${px(1)} rgba(255,211,107,.85)}
.hx-btn.wide{width:auto;border-radius:${px(9)};padding:0 ${px(5)};gap:${px(3)}}
.hx-mid{left:50%;top:${px(7)};transform:translateX(-50%);display:flex;flex-direction:column;align-items:center;gap:${px(2)};transition:opacity .3s}
.hx-row{display:flex;align-items:center;gap:${px(5)}}
.hx-dot{width:${px(3)};height:${px(3)};border-radius:50%;opacity:0;transition:opacity .15s}
.hx-dot.on{opacity:1;animation:hxBob .6s steps(2) infinite}
@keyframes hxBob{50%{transform:translateY(-${px(1)})}}
.hx-sc.bump{animation:hxBump .45s steps(4)}
@keyframes hxBump{0%{transform:scale(1)}30%{transform:scale(1.3) translateY(-${px(2)})}100%{transform:scale(1)}}
.hx-gp{animation:hxBlink .7s steps(2) infinite}
@keyframes hxBlink{50%{opacity:.35}}
.hx-br{right:${px(9)};bottom:${px(8)};display:flex;align-items:flex-end;gap:${px(8)}}
.hx-side{display:flex;flex-direction:column;align-items:flex-end;gap:${px(4)};margin-bottom:${px(3)}}
.hx-meter{display:flex;flex-direction:column;align-items:flex-end;gap:${px(2)}}
.hx-chip{pointer-events:auto;cursor:pointer;display:flex;align-items:center;gap:${px(3)};padding:${px(2)} ${px(5)};border-radius:${px(8)};
  background:rgba(18,15,34,.4);box-shadow:inset 0 0 0 ${px(1)} rgba(127,208,255,.7);transition:box-shadow .15s,background .15s}
.hx-chip:hover{background:rgba(40,35,70,.62);box-shadow:inset 0 0 0 ${px(1)} rgba(184,255,240,.95)}
.hx-gauge{position:relative}
.hx-gauge .n{position:absolute;left:0;right:0;top:${px(26)};display:flex;justify-content:center}
.hx-gauge .l{position:absolute;left:0;right:0;top:${px(45)};display:flex;justify-content:center}
.hx-streak{min-height:${px(7)}}
body.menu-open .hx-tr,body.menu-open .hx-br{opacity:.25}
.pk-hint{display:none!important}
`;
const SKY = { clear: 'sun', cloudy: 'cloud', windy: 'wind', shower: 'rain' };
const BLUE = ['#e6f3ff', '#7fb2ff'];
// line icons for the buttons (# = a pixel, drawn in one colour)
const GLYPH = {
  sound: ['...#.....', '..##...#.', '###.#.#..', '#...#..#.', '#...#..#.', '###.#.#..', '..##...#.', '...#.....'],
  mute: ['...#.....', '..##.....', '###.#.#.#', '#...#..#.', '#...#.#.#', '###.#....', '..##.....', '...#.....'],
  keys: ['.........', '#########', '#.#.#.#.#', '#########', '#.#####.#', '#########', '.........', '.........'],
  phone: ['.#####.', '#.....#', '#.###.#', '#.###.#', '#.###.#', '#.###.#', '#.....#', '#..#..#', '.#####.'],
  cam: ['..###....', '#########', '#.......#', '#..###..#', '#.#...#.#', '#..###..#', '#.......#', '#########'],
  deg: ['###', '#.#', '###'],
};
function glyph(name, col = '#ecebf7') {
  const rows = GLYPH[name], c = canvas(Math.max(...rows.map((r) => r.length)), rows.length), x = c.getContext('2d');
  x.fillStyle = col; rows.forEach((row, j) => [...row].forEach((ch, i) => { if (ch === '#') x.fillRect(i, j, 1, 1); }));
  return show(c);
}
// the hype gauge: a 240-degree ring (gold to orange to red as it fills), ticks every tenth, a bright mark at
// the value - painted per pixel, redrawn only when the value moves a step
const GW = 76, GH = 54, CX = 38, CY = 34, R0 = 22, R1 = 26;
const STOPS = [[255, 211, 107], [255, 154, 61], [255, 95, 107]];
const mixC = (f) => { const t = f * 2, i = Math.min(1, Math.floor(t)), k = t - i, a = STOPS[i], b = STOPS[i + 1]; return a.map((v, n) => Math.round(v + (b[n] - v) * k)); };
function gauge(v) {
  const c = canvas(GW, GH), x = c.getContext('2d'), img = x.createImageData(GW, GH), d = img.data;
  const put = (i, j, r, g, b, a) => { const o = (j * GW + i) * 4; d[o] = r; d[o + 1] = g; d[o + 2] = b; d[o + 3] = a; };
  for (let j = 0; j < GH; j++) for (let i = 0; i < GW; i++) {
    const dx = i + 0.5 - CX, dy = j + 0.5 - CY, r = Math.hypot(dx, dy);
    const deg = (((Math.atan2(dy, dx) * 180) / Math.PI - 150) % 360 + 360) % 360;
    if (deg > 240) continue;
    const f = deg / 240, arcPx = (Math.abs(f - v) * 240 * Math.PI / 180) * r;
    if (r >= R0 && r <= R1) {
      if (arcPx < 0.75 && v > 0.005) { put(i, j, 255, 255, 255, 255); continue; }
      if (f <= v) { const [cr, cg, cb] = mixC(f), lit = r < R0 + 1 ? 40 : 0; put(i, j, Math.min(255, cr + lit), Math.min(255, cg + lit), Math.min(255, cb + lit), 255); }
      else put(i, j, 236, 235, 247, 46);
    } else if ((r >= R0 - 1 && r < R0) || (r > R1 && r <= R1 + 1)) put(i, j, 6, 5, 16, 110);
    else if (r > R1 + 2 && r <= R1 + 5) {
      const k = Math.round(f * 10), tickPx = (Math.abs(f * 10 - k) / 10) * 240 * (Math.PI / 180) * r, major = k % 5 === 0;
      if (tickPx < 0.55 && (major || r <= R1 + 3.6)) put(i, j, 236, 235, 247, major ? 230 : 150);
    } else if (r >= R0 - 4 && r < R0 - 1 && arcPx < 0.6 && v > 0.005) put(i, j, 255, 255, 255, 200);
  }
  x.putImageData(img, 0, 0);
  return show(c);
}

export function createHud(ui = null, getMenu = () => null) {
  injectStyle('ui-hud-pixel', CSS());
  const el = (tag, cls, ...kids) => { const e = document.createElement(tag); if (cls) e.className = cls; for (const k of kids) if (k) e.append(k); return e; };
  const tap = (e, fn, title) => { e.addEventListener('click', (ev) => { ev.stopPropagation(); fn(); }); if (title) e.title = title; return e; };
  // top left
  const clock = el('div'), ap = el('div', 'ap'), skyI = el('div'), skyT = el('div');
  const stats = el('div', 'hx-stats');
  const tl = el('div', 'hx hx-tl', el('div', 'hx-clock', clock, ap), el('div', 'hx-sky', skyI, skyT), el('div', 'hx-rule'), stats);
  // top right
  const bSound = el('div', 'hx-btn'), bKeys = el('div', 'hx-btn'), bPhone = el('div', 'hx-btn wide');
  bKeys.append(glyph('keys')); bPhone.append(glyph('phone'), txt('esc', TXT.faint));
  if (ui) {
    tap(bSound, () => { ui.sound.on.set(!ui.sound.on.get()); paintSound(); }, 'sound');
    tap(bKeys, () => { const m = getMenu(); if (m) { if (!m.isOpen) m.open(); m.show('keys'); } }, 'the keys');
    tap(bPhone, () => getMenu()?.toggle(), 'your phone (Esc)');
  }
  const paintSound = () => bSound.replaceChildren(glyph(ui?.sound.on.get() === false ? 'mute' : 'sound'));
  paintSound();
  const tr = el('div', 'hx hx-tr', bSound, bKeys, bPhone);
  // top middle: the score
  const dotA = el('div', 'hx-dot'), dotB = el('div', 'hx-dot'); dotA.style.background = '#ffb43c'; dotB.style.background = '#7fb2ff';
  const nameA = el('div'), nameB = el('div'), scA = el('div', 'hx-sc'), scB = el('div', 'hx-sc'), dash = el('div');
  dash.append(txt('-', TXT.faint, U * 2));
  const tag = el('div'), to = el('div'), line = el('div'), opp = el('div');
  const mid = el('div', 'hx hx-mid off', tag, el('div', 'hx-row', dotA, nameA, scA, dash, scB, nameB, dotB), to, opp, line);
  // bottom right
  const gWrap = el('div', 'hx-gauge'), gNum = el('div'), gLab = el('div'), streak = el('div', 'hx-streak');
  gLab.append(txt('hype', TXT.faint));
  gWrap.append(el('div'), el('div', 'n', gNum), el('div', 'l', gLab));
  const eBar = el('div'), lBar = el('div'), eLab = el('div'), lLab = el('div');
  eLab.append(txt('ENERGY', TXT.faint, U, { lower: false })); lLab.append(txt('LEGS', TXT.faint, U, { lower: false }));
  const camChip = el('div', 'hx-chip');
  if (ui) tap(camChip, () => ui.camera.cycle(), 'the camera (C): follow / game / free');
  const side = el('div', 'hx-side', streak, camChip, el('div', 'hx-meter', eLab, eBar), el('div', 'hx-meter', lLab, lBar));
  const br = el('div', 'hx hx-br', side, gWrap);
  const shTL = el('div', 'hx-shade tl'), shBR = el('div', 'hx-shade br');
  document.body.append(shTL, shBR, tl, tr, mid, br);

  let on = true, last = {}, mode = null;
  const memo = new Map();
  // redraw a slot only when what it shows changed
  const put = (slot, key, make) => { if (memo.get(slot) === key) return; memo.set(slot, key); const n = make(); slot.replaceChildren(...(Array.isArray(n) ? n : [n])); };
  const bump = (e) => { e.classList.remove('bump'); void e.offsetWidth; e.classList.add('bump'); };
  const vis = (e, yes) => e.classList.toggle('off', !yes || !on);
  const stat = (label, value, pal = TXT.white) => el('div', 'hx-stat', txt(label, TXT.faint, U, { lower: false }), txt(value, pal));

  function update(S) {
    if (!S) return;
    for (const e of [tl, tr, br]) vis(e, true);
    shTL.style.opacity = shBR.style.opacity = on ? '1' : '0';
    // the time and the sky
    const [hm, ampm] = String(S.clock).split(' ');
    put(clock, hm, () => txt(hm, TXT.white, U * 3, { bold: true }));
    put(ap, ampm, () => txt((ampm || '').toLowerCase(), TXT.dim));
    const ic = S.night && S.weather === 'clear' ? 'moon' : SKY[S.weather] || 'sun';
    put(skyI, ic, () => icon(ic));
    // ("clear . 84o . fri" - the font has no middle dot or degree sign: little pixel ones)
    put(skyT, `${S.weather}|${S.temp}|${S.weekday}`, () => {
      const sep = () => { const d = el('div', 'hx-sep'); return d; }, deg = glyph('deg', '#c4bfe4'); deg.style.alignSelf = 'flex-start';
      const parts = [txt(S.weather === 'shower' ? 'rain' : S.weather, TXT.dim)];
      if (S.temp != null) parts.push(sep(), el('div', 'hx-row tight', txt(String(S.temp), TXT.dim), deg));
      parts.push(sep(), txt(String(S.weekday).toLowerCase(), TXT.dim));
      return parts;
    });
    // the numbers: the court out of a game; your game in one
    const inGame = S.mode === 'game' || S.mode === 'over', watch = S.mode === 'watch';
    const sKey = inGame ? `g${S.shots}|${S.fouls}|${S.crowd}` : `f${S.court?.here}|${S.court?.waiting}|${S.record}`;
    put(stats, sKey, () => (inGame
      ? [stat('SHOTS', S.shots || '0/0'), stat('FOULS', String(S.fouls ?? 0)), stat('WATCHING', String(S.crowd ?? 0))]
      : [stat('COURT', `${S.court?.here ?? 0} here`), stat('NEXT', String(S.court?.waiting ?? 0), S.youNext ? TXT.gold : TXT.white), stat('RECORD', S.record || '0-0')]));
    // the hype gauge, the streak, energy and legs, the camera
    const hv = Math.max(0, Math.min(1, (S.hype || 0) / 1.2)), hn = Math.round(hv * 100);
    put(gWrap.firstChild, Math.round(hv * 60), () => gauge(hv));
    put(gNum, hn, () => txt(String(hn), hv > 0.66 ? TXT.gold : TXT.white, U * 2, { bold: true }));
    put(streak, S.streak >= 2 ? S.streak : 0, () => (S.streak >= 2 ? txt(`x${S.streak} streak`, TXT.gold) : document.createTextNode('')));
    const e = Math.round((S.energy ?? 1) * 28), l = Math.round((S.legs ?? 1) * 28), ec = Math.round((S.energyCap ?? 1) * 28);
    // (realism-01: the energy a short rest can't give back - above the ceiling accumulated exhaustion sets - is dimmed)
    put(eBar, e + ':' + ec, () => { const c = bar(e / 28, 28, ['#b8fff0', '#3fd6c0']); if (ec < 28) { const x = c.getContext('2d'); x.fillStyle = '#4a4466'; x.fillRect(1 + ec, 1, 28 - ec, 2); } return show(c); });
    put(lBar, l, () => show(bar(l / 28, 28)));
    put(camChip, S.camera, () => [glyph('cam', '#b8fff0'), txt(`${S.camera || 'follow'} cam`, TXT.teal)]);
    // the score
    vis(mid, inGame || watch);
    if (!inGame && !watch) { last = {}; mode = S.mode; return; }
    put(tag, watch ? 'w' : '', () => (watch ? txt('watching', TXT.faint) : document.createTextNode('')));
    put(nameA, watch ? S.a : 'you', () => txt(watch ? S.a : 'you', TXT.white));
    put(nameB, S.b, () => txt(S.b || '', TXT.white));
    if (mode === S.mode || (mode === 'game' && S.mode === 'over')) { if (last.sa != null && S.sa > last.sa) bump(scA); if (last.sb != null && S.sb > last.sb) bump(scB); }
    put(scA, 'a' + S.sa, () => txt(String(S.sa), TXT.gold, U * 3, { bold: true }));
    put(scB, 'b' + S.sb, () => txt(String(S.sb), BLUE, U * 3, { bold: true }));
    const gp = S.mode !== 'over' && (S.sa === S.to - 1 || S.sb === S.to - 1), fin = S.mode === 'over';
    to.className = gp ? 'hx-gp' : '';
    put(to, fin ? 'fin' : gp ? 'gp' : 'to' + S.to, () => txt(fin ? 'final' : gp ? 'game point' : `to ${S.to}`, fin ? TXT.white : gp ? TXT.gold : TXT.faint));
    dotA.classList.toggle('on', S.poss === 'a'); dotB.classList.toggle('on', S.poss === 'b');
    // (court-06: who you're playing - age, height, where from, your games with them)
    put(opp, S.opp || '', () => (S.opp ? txt(S.opp, TXT.faint) : document.createTextNode('')));
    // the moment, under it (quiet text; gold when it matters)
    let ln = '', hot = false;
    if (S.mode === 'over') { ln = `${S.won ? 'you win' : `${S.b} wins`} - enter: off the court`; hot = !!S.won; }
    else if (watch) { ln = S.youNext ? 'you got next' : 'enter: call next'; hot = !!S.youNext; }
    else if (S.foul) { ln = `foul - ${S.foul}`; hot = true; }
    else if (S.hint) ln = S.hint;
    // (on the controller: "enter:" is the triangle button)
    put(line, ln + hot + (S.pad ? '|pad' : ''), () => {
      if (!ln) return document.createTextNode('');
      const pal = hot ? TXT.gold : TXT.dim, i = S.pad ? ln.indexOf('enter: ') : -1;
      if (i < 0) return txt(ln, pal);
      const row = el('div', 'hx-row'); row.style.gap = px(2);
      if (i > 0) row.append(txt(ln.slice(0, i).trim(), pal));
      row.append(padGlyph('triangle'), txt(ln.slice(i + 7), pal));
      return row;
    });
    last = { sa: S.sa, sb: S.sb }; mode = S.mode;
  }
  return {
    update,
    get on() { return on; },
    set on(v) { on = !!v; for (const e of [tl, tr, br, mid]) e.classList.toggle('off', !on); shTL.style.opacity = shBR.style.opacity = on ? '1' : '0'; },
    el: tl,
  };
}
