// The Closet: your phone's app for your own clothes (src/wardrobe/closet.js has the rules). Opening it brings the
// camera in on you - the picture zooms to a whole number of screen pixels per game pixel, so the art stays
// crisp - while the HUD and the bubbles step aside; you put the phone away and stand for it (main.js phoneStep:
// A / D turn you round). Pick a slot, pick a piece: it's on you right away, and it stays on (kept in the browser
// like the other prefs). Closing it zooms back out.
//   closetPage(kit)          the app's page (menu.js hands it its widgets: el, tap, T, confirm)
//   createClosetView(canvas) the camera: open / close / update(dt, anchor) every frame (main.js)
// Pixel art in the phone's style (pixkit.js): 9-slice panels, the pixel font, line icons. The thumbnails are you
// in the piece, drawn with the game's own renderer on a posed puppet (posed once, redrawn in any look: ~0.1 ms).
import { injectStyle } from './widgets.js';
import { U, TXT, txt, canvas, show, panelCss, mixHex } from './pixkit.js';
import { Player } from '../rig.js';
import { PPF } from '../config.js';
import { drawPlayers } from '../draw-player.js';
import { BASE_LOOK } from '../stats.js';
import { applyOutfit } from '../wardrobe/dress.js';
import { CLOSET_SLOTS, SLOT_LABEL, REQUIRED, SOCKS, piecesFor, fitsNow, whyNot, equip, restyle, colourRows, shortName } from '../wardrobe/closet.js';

const px = (v) => `${(v * U).toFixed(3)}px`;
const TILE = 42, THUMB = 17;                 // a tile, and the piece of you shown in it (game pixels, drawn 2x)
const CSS = () => `
#menu .ck-tabs{display:grid;grid-template-columns:repeat(6,1fr);gap:${px(2)};margin:${px(1)} 0 ${px(2)}}
#menu .ck-tab{display:flex;align-items:center;justify-content:center;cursor:pointer;height:${px(17)}}
#menu .ck-tab:hover{filter:brightness(1.15)}
#menu .ck-tab:active{transform:translateY(${px(1)})}
#menu .ck-name{display:flex;flex-wrap:wrap;align-content:flex-start;align-items:center;gap:${px(2)} ${px(3)};height:${px(20)};overflow:hidden;margin:${px(4)} ${px(2)} ${px(1)}}
#menu .ck-note{margin:${px(2)} ${px(2)} 0}
#menu .ck-row{margin:${px(3)} 0 ${px(2)}}
#menu .ck-row>.pk-t{margin:0 0 ${px(2)} ${px(1)}}
#menu .ck-sws{display:flex;flex-wrap:wrap;gap:${px(1)}}
#menu .ck-sw{cursor:pointer}
#menu .ck-sw:hover{filter:brightness(1.2)}
#menu .ck-grid{display:grid;grid-template-columns:repeat(3,${px(TILE)});justify-content:space-between;row-gap:${px(3)};margin:${px(5)} 0 ${px(4)}}
#menu .ck-tile{height:${px(TILE)};display:flex;align-items:center;justify-content:center;cursor:pointer;position:relative}
#menu .ck-tile:hover{filter:brightness(1.15)}
#menu .ck-tile:active{transform:translateY(${px(1)})}
#menu .ck-tile.off{opacity:.35;cursor:default}
#menu .ck-tile.off:hover{filter:none}
#menu .ck-tile.off:active{transform:none}
#menu .ck-hint{display:flex;align-items:center;justify-content:center;gap:${px(3)};margin:${px(6)} 0 ${px(2)}}
${panelCss('#menu .ck-tab', { r: 2, out: '#0d0b1a', fill: '#2a2647', hi: '#3d3866', lo: '#1e1b35' }, 0)}
${panelCss('#menu .ck-tab.on', { r: 2, out: '#3a1d08', fill: '#ff9a3d', hi: '#ffcf6a', lo: '#d06a28', hi2: '#ffe9a3' }, 0)}
${panelCss('#menu .ck-tile', { r: 2, out: '#0d0b1a', fill: '#1c1932', hi: '#2c2850', lo: '#120f22' }, 0)}
${panelCss('#menu .ck-tile.on', { r: 2, out: '#3a1d08', fill: '#2a2440', hi: '#ffcf6a', lo: '#d06a28', hi2: '#ffe9a3' }, 0)}
`;
// the camera's side of it: the HUD and the bubbles step aside, a soft vignette round you
const VIEW_CSS = `
#ck-vig{position:fixed;inset:0;pointer-events:none;z-index:4;opacity:0;transition:opacity .5s;
  background:radial-gradient(ellipse 30% 46% at var(--cx,40%) var(--cy,50%),rgba(6,5,16,0) 55%,rgba(6,5,16,.4) 100%)}
body.closet #ck-vig{opacity:1}
#co-layer{transition:opacity .3s}
body.closet .hx,body.closet .hx-shade,body.closet #co-layer{opacity:0!important}
`;

// ---------------------------------------------------------------- the slot icons (one colour, 9x8)
const SLOT_ICON = {
  top: ['.##...##.', '####.####', '#########', '.#######.', '..#####..', '..#####..', '..#####..', '..#####..'],
  outer: ['..##.##..', '.###.###.', '####.####', '#.##.##.#', '#.##.##.#', '#.##.##.#', '#.##.##.#', '..##.##..'],
  bottom: ['.........', '#########', '#########', '####.####', '###...###', '###...###', '###...###', '.........'],
  shoes: ['..###....', '..###....', '..####...', '..#####..', '.#######.', '#########', '#########', '.........'],
  head: ['.........', '..####...', '.######..', '########.', '########.', '#########', '.....####', '.........'],
  eyes: ['.........', '.........', '#########', '####.####', '####.####', '.##...##.', '.........', '.........'],
  ears: ['..#####..', '.#.....#.', '#.......#', '#.......#', '##.....##', '##.....##', '##.....##', '.........'],
  neck: ['#.......#', '.#.....#.', '.#.....#.', '..#...#..', '...#.#...', '....#....', '...###...', '...###...'],
  arms: ['...###...', '...###...', '...###...', '..#####..', '..#####..', '...###...', '..####...', '..#####..'],
  legs: ['..###....', '..###....', '.#####...', '.#####...', '..###....', '..###....', '..#####..', '..######.'],
  bag: ['...###...', '..#...#..', '.#######.', '.#######.', '.##...##.', '.##...##.', '.#######.', '.#######.'],
};
function slotIcon(slot, col) {
  const rows = SLOT_ICON[slot], c = canvas(rows[0].length, rows.length), x = c.getContext('2d');
  x.fillStyle = col; rows.forEach((row, j) => [...row].forEach((ch, i) => { if (ch === '#') x.fillRect(i, j, 1, 1); }));
  return show(c);
}

// a colour swatch, 10x10: a dark rim (gold round the one you have on), the colour lit from the upper left; a print
// shows its colourway in diagonal bands; no colour (no socks) is skin with a slash
function swatch(cols, on, skin = '#d39a72') {
  const c = canvas(10, 10), x = c.getContext('2d'), put = (i, j, col) => { x.fillStyle = col; x.fillRect(i, j, 1, 1); };
  for (let j = 0; j < 10; j++) for (let i = 0; i < 10; i++) {
    if ((i === 0 || i === 9) && (j === 0 || j === 9)) continue;
    const ring = i === 0 || j === 0 || i === 9 || j === 9, inner = i === 1 || j === 1 || i === 8 || j === 8;
    if (ring) { put(i, j, on ? '#ffd36b' : '#0b0a14'); continue; }
    if (on && inner) { put(i, j, '#0b0a14'); continue; }
    const k = on ? 2 : 1;
    let col = cols.length > 1 ? cols[Math.floor((i + j) / 3) % cols.length] : cols[0] ?? skin;
    if (cols.length === 1 && cols[0]) col = i === k || j === k ? mixHex(col, '#ffffff', 0.28) : i === 9 - k || j === 9 - k ? mixHex(col, '#000000', 0.22) : col;
    if (cols[0] === null && i + j === 9) col = '#0b0a14';
    put(i, j, col);
  }
  return show(c);
}

// ---------------------------------------------------------------- the thumbnails
// a body like the lookbook's (5'10"), posed once per facing and redrawn in any look
const BODY = { heightIn: 70, weightLb: 168, wingspanIn: 72, legRatio: 0.52, shoulderWidthIn: 18, hipWidthIn: 11, handSpanIn: 8.6, dominantHand: 'R', speed: 50, accel: 50, agility: 55, balance: 55, coordination: 50, strength: 45, reactionMs: 240, ballHandle: 20, vertical: 30 };
const FRONT = Math.PI / 2 + 0.45, BACK = -Math.PI / 2 + 0.45;
const posers = new Map();
function poser(facing) {
  let p = posers.get(facing);
  if (!p) {
    p = new Player({ x: 50, y: 50, facing, look: {}, stats: BODY }); p.time = 1;
    for (let k = 0; k < 20; k++) p.update(1 / 60, { dir: { x: 0, y: 0 }, speed: 0, sprint: false, moves: [] });
    posers.set(facing, p);
  }
  return p;
}
// the 17x17 of you each slot shows: from the top of your head ('t') or the soles of your feet ('b'), centred on you
// (measured off you in a plain tee and shorts, so a tall hat doesn't move the picture)
// (you're ~35 px tall and half of it is your head: the chin ~17 px under the top, the shorts' hem ~5 px over the soles)
const CROP = { head: ['t', -1], eyes: ['t', 5], ears: ['t', 4], neck: ['t', 8], top: ['t', 11], outer: ['t', 11], arms: ['t', 11], bottom: ['b', -17], legs: ['b', -17], shoes: ['b', -11], bag: ['t', 9] };
const PLAIN = { fit: 'plain', wear: { top: { id: 'tee', c: ['#9a9aa6'] }, bottom: { id: 'meshShorts', c: ['#45475a', '#9a9aa6'] }, shoes: { id: 'sneakers', c: ['#f5f3ee', '#9a9aa6'] } }, socks: '#f5f3ee' };
const scratch = canvas(40, 50), frames = new Map();
function drawOn(p, look) {
  const sx = scratch.getContext('2d');
  sx.clearRect(0, 0, 40, 50); p.look = look;
  drawPlayers(sx, [p], { x: p.pos.x * PPF - 20, y: p.pos.y * PPF - 41 });
  return sx;
}
function frameOf(facing, body) {
  const key = `${facing}|${body.chibi}|${body.hairStyle}`;
  let f = frames.get(key);
  if (!f) {
    const D = drawOn(poser(facing), applyOutfit(body, PLAIN)).getImageData(0, 0, 40, 50).data;
    let x0 = 40, x1 = -1, y0 = 50, y1 = -1;
    for (let j = 0; j < 50; j++) for (let i = 0; i < 40; i++) if (D[(j * 40 + i) * 4 + 3] > 200) { x0 = Math.min(x0, i); x1 = Math.max(x1, i); y0 = Math.min(y0, j); y1 = Math.max(y1, j); }
    f = { cx: x1 >= 0 ? Math.round((x0 + x1) / 2) : 20, ty: x1 >= 0 ? y0 : 9, by: x1 >= 0 ? y1 : 37 };
    frames.set(key, f);
  }
  return f;
}
function drawThumb(dst, look, slot, body) {
  const facing = slot === 'bag' ? BACK : FRONT, f = frameOf(facing, body);
  drawOn(poser(facing), look);
  const [from, dy] = CROP[slot], sx = f.cx - (THUMB >> 1), sy = (from === 't' ? f.ty : f.by + 1) + dy, dx = dst.getContext('2d');
  dx.clearRect(0, 0, THUMB, THUMB); dx.drawImage(scratch, sx, sy, THUMB, THUMB, 0, 0, THUMB, THUMB);
}

// ---------------------------------------------------------------- the page
const memo = { slot: 'top' };                // (the slot you were on, the next time you open it)
export function closetPage({ ui, el, tap, T, confirm }) {
  injectStyle('ui-closet', CSS());
  const K = ui.closet, you = K.you(), sex = you.sex;
  const ctx = { skin: you.skin };
  const body = { ...BASE_LOOK, skin: you.skin, hair: you.hair, hairStyle: you.hairStyle, eyes: you.eyes, chibi: you.chibi, mannequin: false, blinkOff: 1 };
  const lookIn = (o) => applyOutfit(body, { fit: 'yours', wear: o.wear, socks: o.socks, number: o.number });
  const S = { slot: memo.slot, tiles: [], rows: null, rowsKey: '', hover: null };
  const put = (o) => { K.set(o); paint(); };

  // the slots: two rows of icon tabs (the name of the one you're on reads under them)
  const tabs = el('div', 'ck-tabs'), tabEls = {};
  for (const s of CLOSET_SLOTS) {
    const b = el('div', 'ck-tab'); b.title = SLOT_LABEL[s]; b.dataset.s = s;
    tap(b, () => { if (S.slot === s) return; S.slot = memo.slot = s; K.face(s === 'bag' ? 'back' : 'front'); build(); });
    tabs.append(b); tabEls[s] = b;
  }
  const name = el('div', 'ck-name'), cols = el('div'), grid = el('div', 'ck-grid');
  const note = el('div', 'ck-note');

  // the pieces for this slot: tiles (nothing first, where you can go without)
  function build() {
    S.tiles = []; S.rows = null; S.rowsKey = '';
    const ids = [...(REQUIRED.has(S.slot) ? [] : [null]), ...piecesFor(S.slot, sex)];
    grid.replaceChildren(...ids.map((id) => {
      const t = el('div', 'ck-tile'), cv = id ? show(canvas(THUMB, THUMB), U * 2) : txt('none', TXT.faint);
      t.append(cv); t.dataset.id = id ?? 'none'; t.title = id ? shortName(id) : 'nothing';
      tap(t, () => { if (t.classList.contains('off')) return; const o = K.get(); if (o.wear[S.slot]?.id === id || (!id && !o.wear[S.slot])) return; put(equip(o, S.slot, id, ctx)); }, () => ui.sound('zip', 0.18));
      t.addEventListener('mouseenter', () => { S.hover = id ?? 'none'; paintName(K.get()); });
      t.addEventListener('mouseleave', () => { S.hover = null; paintName(K.get()); });
      S.tiles.push({ id, t, cv });
      return t;
    }));
    paint();
  }
  function paintName(o) {
    const h = S.hover, id = h === 'none' ? null : h ?? o.wear[S.slot]?.id ?? null;
    const kids = [T(SLOT_LABEL[S.slot], TXT.faint), T(id ? shortName(id) : 'nothing', id ? TXT.white : TXT.dim)];
    if (h && h !== 'none' && !fitsNow(o, h)) kids.push(T(whyNot(h), TXT.red));
    name.replaceChildren(...kids);
  }
  // the colours of what you have on in this slot (and socks under the shoes)
  function paintColours(o) {
    const w = o.wear[S.slot], key = `${S.slot}|${w?.id || ''}`;
    // (the rows are built once per piece - the same piece always has the same rows - and only re-lit after)
    if (key !== S.rowsKey) {
      S.rowsKey = key; S.rows = [];
      const mk = (label, list, on, pick) => {
        const sws = el('div', 'ck-sws'), r = { list, on, els: [] };
        list.forEach((cl, i) => { const s = el('div', 'ck-sw'); tap(s, () => pick(i)); sws.append(s); r.els.push(s); });
        S.rows.push(r);
        return el('div', 'ck-row', T(label, TXT.faint), sws);
      };
      const out = (w ? colourRows(w) : []).map((row, ri) => mk(row.label, row.opts.map((x) => x.cols),
        (x, i) => !!x.wear[S.slot] && !!colourRows(x.wear[S.slot])[ri]?.opts[i]?.on,
        (i) => { const x = K.get(), now = colourRows(x.wear[S.slot])[ri]?.opts[i]; if (now) put(restyle(x, S.slot, now.apply(x.wear[S.slot]))); }));
      if (S.slot === 'shoes' && w?.id !== 'barefoot') out.push(mk('socks', SOCKS.map(([col]) => [col]), (x, i) => (x.socks ?? null) === SOCKS[i][0], (i) => put({ ...K.get(), socks: SOCKS[i][0] })));
      cols.replaceChildren(...out);
    }
    for (const r of S.rows) r.els.forEach((e, i) => { const on = r.on(o, i); if (e.dataset.on !== String(on)) { e.dataset.on = String(on); e.replaceChildren(swatch(r.list[i], on, you.skin)); } });
  }
  function paint() {
    const o = K.get();
    for (const s of CLOSET_SLOTS) { tabEls[s].replaceChildren(slotIcon(s, s === S.slot ? '#3a2410' : '#ecebf7')); tabEls[s].classList.toggle('on', s === S.slot); }
    paintName(o);
    paintColours(o);
    const cur = o.wear[S.slot]?.id ?? null;
    for (const tl of S.tiles) {
      tl.t.classList.toggle('on', tl.id === cur);
      tl.t.classList.toggle('off', !!tl.id && tl.id !== cur && !fitsNow(o, tl.id));
      if (tl.id) drawThumb(tl.cv, lookIn(tl.id === cur ? o : equip(o, S.slot, tl.id, ctx)), S.slot, body);
    }
    note.replaceChildren(...(K.mannequin() ? [T('mannequins are on (dev panel)', TXT.red)] : []));
  }
  build();
  const hint = el('div', 'ck-hint', el('div', 'pk-key', T('A')), el('div', 'pk-key', T('D')), T('turn around', TXT.faint));
  return [note, tabs, name, cols, grid, hint, el('div', 'pk-sec'), confirm('Back to my usual', 'Sure? Tap again', () => { K.reset(); S.rowsKey = ''; paint(); })];
}

// ---------------------------------------------------------------- the camera
// The picture zooms in on you: the game canvas scaled about you, eased over 0.7 s, to a whole number of
// screen pixels per game pixel (you about 40% of the screen's height), you in the open space left of the phone.
// Nothing in the game moves for it: the world is drawn as always, only the picture of it is magnified.
export function createClosetView(cv) {
  injectStyle('ui-closet-view', VIEW_CSS);
  const vig = document.createElement('div'); vig.id = 'ck-vig'; document.body.append(vig);
  const FACE = { front: Math.PI / 2 - 0.35, back: -Math.PI / 2 - 0.35 };
  const V = { on: false, p: 0, face: FACE.front, set: false };
  const ease = (p) => (p < 0.5 ? 4 * p * p * p : 1 - (-2 * p + 2) ** 3 / 2);
  return {
    get on() { return V.on; },
    get face() { return V.face; },
    open() { if (V.on || window.__testing) return; V.on = true; V.face = FACE.front; document.body.classList.add('closet'); },
    close() { if (!V.on) return; V.on = false; document.body.classList.remove('closet'); },
    faceTo(k) { if (FACE[k] != null) V.face = FACE[k]; },
    turn(d) { V.face += d * 2.6; },
    // a: where you are in the game canvas (game pixels, the middle of you), the canvas's size in game pixels
    update(dt, a) {
      if (!V.on && V.p <= 0) { if (V.set) { cv.style.transform = ''; cv.style.transformOrigin = ''; V.set = false; } return; }
      V.p = Math.max(0, Math.min(1, V.p + (V.on ? dt : -dt) / 0.7));
      const e = ease(V.p), s = parseFloat(cv.style.width) / a.W || 1, vw = innerWidth, vh = innerHeight;
      const Z = Math.max(2, Math.min(6, Math.round((0.42 * a.H) / 35)));        // (you are ~35 game px tall)
      const menuL = document.getElementById('menu')?.getBoundingClientRect().left ?? vw;
      const qx = Math.min(vw, menuL) * 0.5, qy = vh * 0.52, ax = a.x * s, ay = a.y * s, z = 1 + (Z - 1) * e;
      let ox = ax + (qx - ax) * e - ax * z, oy = ay + (qy - ay) * e - ay * z;
      ox = Math.min(0, Math.max(vw - a.W * s * z, ox)); oy = Math.min(0, Math.max(vh - a.H * s * z, oy));
      const dpr = devicePixelRatio || 1;
      ox = Math.round(ox * dpr) / dpr; oy = Math.round(oy * dpr) / dpr;
      cv.style.transformOrigin = '0 0'; cv.style.transform = `translate(${ox}px,${oy}px) scale(${z})`; V.set = true;
      vig.style.setProperty('--cx', `${(ox + ax * z).toFixed(0)}px`); vig.style.setProperty('--cy', `${(oy + ay * z).toFixed(0)}px`);
    },
  };
}
