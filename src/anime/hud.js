// The anime game's screens, in the UI's pixel font (ui/pixkit.js txt): the Style pick (the title screen: mode, Style,
// Zone), the score bug, and the end of a game. Presentation only: it reads a state object. (The ability slots and
// meters are drawn on the game canvas: ui/bar.js.)
//
// Pick screen keys: arrows / WASD / 1-9 choose a Style, Tab (or M) the mode (1v1, 2v2, 3v3), Z the Zone,
// Enter / Space play. A click on a card plays it.
// Directive 11: Style and Zone are independent. Z cycles through EVERY Zone (the card's recommended ones first, marked
// on the card and in the Zone line); the Zone you chose stays when you move to another Style. Until you press Z the
// Zone follows the Style (its first recommended one).
import { U, TXT, txt, para, mixHex } from '../ui/pixkit.js';

const px = (v) => `${(v * U).toFixed(3)}px`;
const palOf = (col) => [mixHex(col, '#ffffff', 0.55), col];
const PLAY_ON = typeof location !== 'undefined' && new URLSearchParams(location.search).get('play') === '1';
export const MODES = [{ id: '1v1', name: '1 v 1' }, { id: '2v2', name: '2 v 2' }, { id: '3v3', name: '3 v 3' }, ...(PLAY_ON ? [{ id: '5v5', name: '5 v 5' }] : [])];
const CSS = () => `
.an{position:fixed;z-index:7;pointer-events:none;filter:drop-shadow(0 ${px(1)} 0 rgba(4,3,12,.6))}
.an-mid{left:50%;top:${px(7)};transform:translateX(-50%);display:flex;flex-direction:column;align-items:center;gap:${px(2)}}
.an-row{display:flex;align-items:center;gap:${px(5)}}
.an-pick{inset:0;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:${px(7)};background:rgba(6,5,14,.78);pointer-events:auto}
.an-box{display:flex;flex-direction:column;align-items:center;gap:${px(7)}}
.an-grid{display:grid;grid-template-columns:repeat(var(--n),${px(118)});gap:${px(5)}}
.an-k{display:flex;flex-direction:column;gap:${px(3)};overflow:hidden;padding:${px(5)};background:rgba(20,17,36,.9);box-shadow:inset 0 0 0 ${px(1)} rgba(236,235,247,.16);cursor:pointer}
.an-k .bar{height:${px(3)};background:var(--k)}
.an-k.on{box-shadow:inset 0 0 0 ${px(1)} var(--k),0 0 0 ${px(1)} var(--k);background:rgba(36,30,62,.95)}
.an-k .zn{display:flex;gap:${px(3)};flex-wrap:wrap}
.an-grid.sm{grid-template-columns:repeat(var(--n),${px(86)});gap:${px(3)}}
.an-grid.sm .an-k{gap:${px(2)};padding:${px(3)} ${px(4)}}
.an-det{display:flex;flex-direction:column;gap:${px(3)};width:${px(560)};padding:${px(5)} ${px(7)};background:rgba(20,17,36,.9);box-shadow:inset 0 0 0 ${px(1)} var(--k)}
.an-det .zn{display:flex;gap:${px(3)};flex-wrap:wrap}
.an-det .mv{display:grid;grid-template-columns:1fr 1fr;gap:${px(2)} ${px(10)}}
.an-chip{padding:${px(1)} ${px(3)};background:rgba(30,26,52,.9);box-shadow:inset 0 0 0 ${px(1)} rgba(236,235,247,.12)}
.an-chip.on{background:var(--k,#3a3466);box-shadow:inset 0 0 0 ${px(1)} rgba(255,255,255,.5)}
.an-over{left:50%;top:38%;transform:translate(-50%,-50%);display:flex;flex-direction:column;align-items:center;gap:${px(5)};padding:${px(8)} ${px(12)};background:rgba(8,6,16,.78)}
.an.off{display:none}
body.cine .an:not(.an-pick){display:none}
`;

// styles(): [{ id, name, title, rarity, palette: { main }, blurb, moves: [[key, name]], awakening: name,
//             zones: [{ id, name, blurb }] (recommended), allZones: [{ id, name, blurb, style, recommended }] (every Zone) }]
export function createAnimeHud({ onPick, styles }) {
  const st = document.createElement('style'); st.textContent = CSS(); document.head.appendChild(st);
  const el = (cls) => { const d = document.createElement('div'); d.className = 'an ' + cls; document.body.appendChild(d); return d; };
  const mid = el('an-mid off'), pick = el('an-pick off'), over = el('an-over off');
  const put = (d, ...kids) => { d.replaceChildren(...kids); };
  const row = (...kids) => { const r = document.createElement('div'); r.className = 'an-row'; r.append(...kids); return r; };
  const chip = (label, on, col) => { const c = document.createElement('div'); c.className = 'an-chip' + (on ? ' on' : ''); if (col && on) c.style.setProperty('--k', mixHex(col, '#000000', 0.35)); c.append(txt(label, on ? TXT.white : TXT.dim)); return c; };
  let pickOn = false, sel = 0, mode = 0, last = '';
  let zoneId = null;                                 // the Zone you chose (null: the Style's recommended one)
  const list = () => styles() || [];
  const allOf = (S) => S?.allZones || S?.zones || [];
  // the Zone a card would play with: yours if it can wear it, else its first recommended one
  const zoneOf = (S) => { const A = allOf(S); return (zoneId && A.find((z) => z.id === zoneId)) || S?.zones?.[0] || A.find((z) => z.recommended) || null; };
  const choice = () => { const S = list()[sel]; return S ? { style: S.id, zone: zoneOf(S)?.id || null, mode: MODES[mode].id } : null; };
  const go = () => { const c = choice(); if (c) onPick(c); };
  // (up to twelve Styles: full cards, two rows of six; more (vol IV: 57): small cards, eight a row, and the selected
  //  Style's moves in a panel under the grid. The number row 1..9 0 - = picks one of the first twelve cards)
  const SMALL = 12;
  const colsOf = (n) => (n > SMALL ? 8 : n > 8 ? 6 : Math.min(4, Math.max(1, n)));
  const ROW_KEYS = ['Digit1', 'Digit2', 'Digit3', 'Digit4', 'Digit5', 'Digit6', 'Digit7', 'Digit8', 'Digit9', 'Digit0', 'Minus', 'Equal'];

  function drawPick() {
    const L = list(), small = L.length > SMALL, grid = document.createElement('div'); grid.className = 'an-grid' + (small ? ' sm' : '');
    grid.style.setProperty('--n', String(colsOf(L.length)));
    L.forEach((S, i) => {
      const col = S.palette?.main || '#9aa0c8';
      const c = document.createElement('div'); c.className = 'an-k' + (i === sel ? ' on' : ''); c.style.setProperty('--k', col);
      const bar = document.createElement('div'); bar.className = 'bar';
      const key = '1234567890-='[i] ?? '';
      if (small) {
        c.append(bar, txt(S.name, palOf(col), U, { bold: true }), txt(`${key ? key + '  ' : ''}${(S.rarity || '').toLowerCase()}`, TXT.faint));
        c.onclick = () => { sel = i; go(); };
        c.onmouseenter = () => { if (sel !== i) { sel = i; drawPick(); } };
        grid.append(c);
        return;
      }
      const kids = [bar, txt(`${key}  ${S.name}`, palOf(col), U, { bold: true }), para(`${S.title || ''}${S.rarity ? '  ' + S.rarity : ''}`, TXT.dim, 108)];
      if (S.blurb) kids.push(para(S.blurb, TXT.faint, 108));
      for (const [k, n] of S.moves || []) kids.push(para(`${k}  ${n}`, TXT.dim, 108));   // (a long move name wraps inside its card)
      if (S.awakening) kids.push(para(`G  ${S.awakening}`, palOf(col), 108));
      if (S.zones?.length) {
        const zn = document.createElement('div'), cur = zoneOf(S)?.id; zn.className = 'zn';
        S.zones.forEach((z) => zn.append(chip(`T ${z.name}`, z.id === cur, col)));
        kids.push(zn);
      }
      c.append(...kids);
      c.onclick = () => { sel = i; go(); };
      c.onmouseenter = () => { if (sel !== i) { sel = i; drawPick(); } };
      grid.append(c);
    });
    const modes = row(...MODES.map((m, i) => chip(m.name, i === mode)));
    // the Zone line: the Zone you play with, whether this Style recommends it, what it does
    const S = L[sel], Z = zoneOf(S), zcol = S?.palette?.main || '#9aa0c8', rec = !!Z && (Z.recommended || !!S?.zones?.some((z) => z.id === Z.id));
    const zline = Z ? row(chip(`T ${Z.name}`, true, zcol), txt(rec ? '* recommended' : `from ${(Z.style || '').toUpperCase()}`, rec ? TXT.gold : TXT.dim), ...(Z.blurb ? [para(Z.blurb, TXT.faint, 220)] : []))
      : row(txt(allOf(S).length ? 'no zone' : '', TXT.dim));
    const box = document.createElement('div'); box.className = 'an-box';
    box.append(txt('pick your style', TXT.white, U * 3), modes, grid, ...(small && S ? [detail(S)] : []), zline, txt('arrows: style   tab: mode   z: zone (any)   enter: play', TXT.dim));
    put(pick, box);
    fit(box);
  }
  // the selected Style's card, in full, under the grid of small cards
  function detail(S) {
    const col = S.palette?.main || '#9aa0c8', d = document.createElement('div'); d.className = 'an-det'; d.style.setProperty('--k', col);
    d.append(row(txt(S.name, palOf(col), U * 2, { bold: true }), txt(`${S.title || ''}${S.rarity ? '  ' + S.rarity : ''}`, TXT.dim)));
    if (S.blurb) d.append(para(S.blurb, TXT.faint, 540));
    const mv = document.createElement('div'); mv.className = 'mv';
    for (const [k, n] of S.moves || []) mv.append(para(`${k}  ${n}`, TXT.dim, 260));
    if (S.awakening) mv.append(para(`G  ${S.awakening}`, palOf(col), 260));
    d.append(mv);
    if (S.zones?.length) { const zn = document.createElement('div'), cur = zoneOf(S)?.id; zn.className = 'zn'; S.zones.forEach((z) => zn.append(chip(`T ${z.name}`, z.id === cur, col))); d.append(zn); }
    return d;
  }
  // (a small window: the whole pick scales down to fit, never off the edges)
  function fit(box) {
    box.style.zoom = 1;
    const k = Math.min(1, (innerWidth - 12) / Math.max(1, box.offsetWidth), (innerHeight - 12) / Math.max(1, box.offsetHeight));
    if (k < 1) box.style.zoom = String(Math.max(0.35, k));
  }
  addEventListener('resize', () => { if (pickOn) drawPick(); });
  return {
    get picking() { return pickOn; },
    get choice() { return choice(); },
    openPick(id, opts = {}) {
      const L = list(); sel = Math.max(0, L.findIndex((s) => s.id === id));
      if (opts.mode) mode = Math.max(0, MODES.findIndex((m) => m.id === opts.mode));
      if (opts.zone !== undefined) zoneId = opts.zone || null;
      pickOn = true; pick.classList.remove('off'); over.classList.add('off'); drawPick();
    },
    closePick() { pickOn = false; pick.classList.add('off'); },
    pickKey(code) {
      if (!pickOn) return false;
      const L = list(), n = L.length || 1, cols = colsOf(n);
      if (code === 'ArrowRight' || code === 'KeyD') sel = (sel + 1) % n;
      else if (code === 'ArrowLeft' || code === 'KeyA') sel = (sel + n - 1) % n;
      else if (code === 'ArrowDown' || code === 'KeyS') sel = (sel + cols) % n;
      else if (code === 'ArrowUp' || code === 'KeyW') sel = (sel + n - cols) % n;
      else if (ROW_KEYS.includes(code) && ROW_KEYS.indexOf(code) < n) sel = ROW_KEYS.indexOf(code);
      else if (code === 'Tab' || code === 'KeyM') mode = (mode + 1) % MODES.length;
      else if (code === 'KeyZ') {
        const S = L[sel], A = allOf(S);
        if (A.length) { const i = A.findIndex((z) => z.id === zoneOf(S)?.id); zoneId = A[(i + 1) % A.length].id; }
      }
      else if (code === 'Enter' || code === 'Space') { go(); return true; }
      else return false;
      drawPick(); return true;
    },
    // s: { you: { name, style, score }, them: { name, style, score }, to, phase, over: { won } | null }
    update(s) {
      const key = JSON.stringify(s, (k, v) => (k === 'palette' ? undefined : v)); if (key === last) return; last = key;
      if (!s.you) { for (const d of [mid, over]) d.classList.add('off'); return; }
      mid.classList.remove('off');
      const Y = s.you, T = s.them, yc = Y.col || '#9aa0c8', tc = T?.col || '#9aa0c8';
      put(mid,
        row(txt(Y.name, palOf(yc), U * 2), txt(String(Y.score), TXT.white, U * 3), txt('-', TXT.dim, U * 2), txt(String(T?.score ?? 0), TXT.white, U * 3), txt(T?.name || '...', T ? palOf(tc) : TXT.dim, U * 2)),
        row(txt(Y.label || '', TXT.faint), txt(`to ${s.to}`, TXT.dim), txt(T?.label || '', TXT.faint)),
        ...(s.phase ? [txt(s.phase, TXT.dim)] : []));
      if (s.over) {
        over.classList.remove('off');
        put(over, txt(s.over.won ? 'you win' : `${T?.name || 'they'} win${T?.plural ? '' : 's'}`, s.over.won ? TXT.gold : TXT.red, U * 4), txt(`${Y.score} - ${T?.score ?? 0}`, TXT.white, U * 2), txt('enter: run it back   esc: change style', TXT.dim));
      } else over.classList.add('off');
    },
  };
}
