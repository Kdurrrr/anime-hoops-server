// COPYCAT presentation (directive 08 s.6.2-6.10): the fx2 'copycat' / 'copycatAwake' aura with the copied Style's accent
// while a copy is held, the gold layer (fx2 goldLayer) over a BORROWED move's own effects (the origin Style's fx.js
// still draws its move: the gold only adds mirror shards, a fractured ring and drifting light), Copy's frame / scan /
// absorption, Flowstep's and BURST's shards, Copy Chain's beats, All Seeing's labels for your Copycat and the 100%
// Copy menu (digits pick, 0 / Backspace closes). Presentation only: it listens to the layer's bus and draws; nothing
// here is read by the sim, the AI or the rules (the menu keys call the same choose100 / close100 an AI intent uses).
// All Seeing draws only what allSeeing() returns, which is visibility-honest (core/visibility.js canSee).
import { PPF, HZ } from '../../../config.js';
import { ID, PALETTE as C, ACCENT, COPY100 } from './config.js';
import { allSeeing, menu100 } from './pools.js';
import { choose100, close100, menuOpen } from './index.js';
import { textSprite } from '../../fx/type.js';

export function installFx(anime) {
  const fx = anime.fx, layer = anime.layer, v2 = fx?.v2;
  if (!fx || !layer) return null;
  const isCopycat = (p) => layer.styleOf?.(p)?.id === ID;
  const pt = (p, z = 0) => ({ x: p.pos.x, y: p.pos.y, z: (p.z || 0) + z, dir: p.bodyFacing ?? p.facing ?? 0 });
  const ptAt = (a, z = 0, dir = 0) => ({ x: a.x, y: a.y, z, dir });
  const sfx = (name, p, o = {}) => { try { fx.sfx?.(name, p?.pos.x ?? null, p?.pos.y ?? null, o); } catch { /* (no audio) */ } };
  const play = (acts, at, who) => { try { v2?.play(acts, at, who); } catch { /* (no fx2) */ } };
  const recs = new Map();     // athlete -> { au, prof, runs, accent }

  // ------------------------------------------------------------ the aura: level from what he is doing, the accent of a copy
  // (q14) aura family SPATIAL glass + ATMOSPHERIC ghost on the fx2 'copycat' base: thin upright panes of glass round him
  // (four-sided, layered, the court bending a little through them), and when he moves fast a pale glass-blue copy of his
  // real silhouette is left standing behind him. Not Kira's seams, not Vampire's gold ghost: glass and doubles.
  const GL = ['#f4fbff', '#cfe6ff', '#9ec4ee'];
  const famOf = (id, awake) => {
    const b = v2?.profile?.(id);
    if (!b) return id;
    return {
      ...b, id: `${id}.q14`,
      family: [
        { type: 'spatial', seams: awake ? [2, 4] : [1, 2], seamLen: [1.4, 2.2], curve: 0, life: [0.9, 1.5], r: awake ? 1.25 : 1.1, h: [0.2, 0.9], open: 1, refract: awake ? 2 : 1, refractR: 0.5, layers: awake ? [2, 3] : [1, 2], sides: 4, spin: 0.08, fill: awake ? 0.16 : 0.1, compress: 0.1, cols: [GL[0], GL[2], GL[1]], front: 0.5 },
        { type: 'atmospheric', mist: null, smoke: null, light: null, ghost: { col: GL[1], every: awake ? 0.09 : 0.14, life: awake ? 0.36 : 0.26, alpha: awake ? 0.42 : 0.3, minSpeed: awake ? 6 : 9 }, front: 0 },
      ],
      states: { idle: 0.35, walk: 0.5, sprint: 0.85, dribble: 0.6, ability: 1, awakened: 0.3 },
    };
  };
  const PROF = { copycat: famOf('copycat', false), copycatAwake: famOf('copycatAwake', true) };
  function sync() {
    for (const p of anime.world.athletes) {
      let r = recs.get(p);
      if (!isCopycat(p)) { if (r) { r.au?.detach?.(); recs.delete(p); } continue; }
      if (!r) { r = { au: null, prof: null, runs: new Set(), accent: null }; recs.set(p, r); }
      const awake = !!p.anime?.awaken?.active, prof = awake ? 'copycatAwake' : 'copycat';
      if (v2 && (!r.au || r.au.alive === false || r.prof !== prof)) { r.au?.detach?.(); r.au = v2.aura(p, PROF[prof] || prof, 'hint'); r.prof = prof; r.accent = null; }
      const s = layer.state(p)?.slots?.a1, origin = s?.borrowed?.origin || null;
      const accent = origin ? ACCENT[origin] || C.main : null;
      if (accent !== r.accent) { r.au?.setAccents?.(accent ? [accent] : null); r.accent = accent; }
      r.au?.setLevel?.(awake ? 'awakened' : r.runs.size || origin ? 'active' : 'hint');
    }
    for (const [p, r] of recs) if (!anime.world.athletes.includes(p)) { r.au?.detach?.(); recs.delete(p); }
  }
  anime.hooks.frame.push(() => { try { sync(); } catch (e) { layer.report?.(e, 'copycat fx sync'); } });

  const bus = layer.bus;
  const on = (type, fn) => bus.on(type, (e) => { try { fn(e); } catch (err) { layer.report?.(err, `copycat fx ${type}`); } });
  on('ability:start', (e) => {
    if (!e.who) return;
    if (e.ab?.id?.startsWith('copycat.') && recs.has(e.who)) recs.get(e.who).runs.add(e.run || e.ab.id);
    // a borrowed move: its own effects come from its origin's fx; the gold layer goes over them
    if (e.borrowed && v2) play(v2.goldLayer([], { k: 0.45 }), pt(e.who, 0), e.who);
  });
  on('ability:resolve', (e) => { if (e.borrowed && e.ok && v2) play(v2.goldLayer([], { k: 0.3 }), pt(e.who, 0.5), e.who); });
  on('ability:end', (e) => { if (e.who && recs.has(e.who)) recs.get(e.who).runs.delete(e.run || e.ab?.id); });

  // ------------------------------------------------------------ Copy: the frame on the target, the scan, the shards absorbed
  on('copycat:copy', (e) => {
    const p = e.who, q = e.target;
    if (e.stage === 'focus' && q) { play([{ v: 'copycat.frame', n: 1, z: 2 }], pt(q), q); sfx('copycat.scan', p, { v: 0.5 }); }
    else if (e.stage === 'scan' && q) { play([{ v: 'copycat.reflect', n: 1 }, { v: 'copycat.mote', n: 4, z: 1.4 }], pt(q), q); }
    else if (e.stage === 'absorb') {
      if (q) play([{ v: 'copycat.mirror', n: 8, dir: 'with', spread: 0.6, z: 1.4 }], { ...pt(q, 0), dir: Math.atan2(p.pos.y - q.pos.y, p.pos.x - q.pos.x) }, q);
      try { v2?.impact(e.awakened ? 'copycatAwake' : 'copycat', 'copy', pt(p), p); } catch { /* */ }
      if (p === anime.player) fx.moveName?.(`COPY: ${e.name}`, { pal: ['#ffffff', e.accent || C.main], rim: C.dark }); else fx.label?.(e.name, p.pos.x, p.pos.y, 7.5, { pal: ['#ffffff', e.accent || C.main], follow: p });
      sfx('copycat.absorb', p, { v: 0.8 });
    } else if (e.stage === 'end' && e.why !== 'used') sfx('copycat.fade', p, { v: 0.4 });
  });

  // ------------------------------------------------------------ Flowstep / BURST
  on('copycat:flow', (e) => {
    const p = e.who;
    if (e.stage === 'step1' || e.stage === 'step2') { play([{ v: 'copycat.dup', n: 1 }, { v: 'copycat.mote', n: 3, z: 0.4 }], pt(p), p); sfx('copycat.step', p, { v: 0.6, pitch: e.stage === 'step2' ? 1.12 : 1 }); }
    else if (e.stage === 'end') play([{ v: 'copycat.ring', scale: 0.6 }], pt(p), p);
    else if (e.stage === 'ankle' && e.victim && !e.resisted) { play([{ v: 'copycat.ring', scale: 1.1 }, { v: 'copycat.mirror', n: 6, z: 1 }], pt(e.victim), e.victim); fx.stamp?.('ANKLE BREAKER', e.victim.pos.x, e.victim.pos.y, 7, { pal: [C.white, C.main], rim: C.dark }); }
    else if (e.stage === 'burstReady') { play([{ v: 'copycat.prism', n: 2 }], pt(p, 1), p); sfx('copycat.ready', p, { v: 0.5 }); }
  });
  const trails = new Set();
  on('copycat:burst', (e) => {
    const p = e.who;
    if (e.stage === 'dash') {
      if (v2?.trail) { const tr = v2.trail(p, v2.profile('copycat').trail); trails.add(tr); setTimeout(() => { tr?.stop?.(); trails.delete(tr); }, 380); }
      play([{ v: 'copycat.dup', n: 1 }, { v: 'copycat.dup', n: 1, at: 0.06 }], pt(p), p);
      fx.label?.(e.cls === 'shooter' ? 'SHOOTER' : 'SLASHER', p.pos.x, p.pos.y, 7.5, { pal: ['#ffffff', C.main], follow: p, life: 0.8 });
      sfx('copycat.burst', p, { v: 0.8, pitch: e.cls === 'shooter' ? 1.15 : 0.95 });
    } else if (e.stage === 'hit' && e.target && !e.resisted) { play([{ v: 'copycat.mirror', n: 10, dir: 'with', spread: 1.4, z: 1.2 }, { v: 'copycat.ring', scale: 0.9 }, { shake: 2 }], { ...pt(e.target), dir: Math.atan2(e.dir?.y || 0, e.dir?.x || 1) }, e.target); }
    else if (e.stage === 'shot') play([{ v: 'copycat.mote', n: 4, z: 2 }], pt(p, 1), p);
  });

  // ------------------------------------------------------------ Copy Chain: the sim's beats (the timeline draws the rest)
  on('copycat:chain', (e) => {
    const p = e.who;
    if (e.stage === 'beat' && e.victim) play([{ v: 'copycat.mirror', n: 8, z: 1.2 }, { v: 'copycat.ring', scale: 1 }], pt(e.victim), e.victim);
    else if (e.stage === 'dunk' && e.ok) play([{ v: 'copycat.ring', scale: 2.2 }, { v: 'copycat.mirror', n: 18, z: 2 }, { shake: 3 }], pt(p), p);
  });
  on('copycat:menu', (e) => {
    if (e.who !== anime.player) return;
    if (e.stage === 'open' || e.stage === 'update' || e.stage === 'direct') { MENU.entries = e.entries || []; MENU.left = e.left ?? COPY100.menu; MENU.t = now(); }
    if (e.stage === 'open') sfx('copycat.menu', e.who, { v: 0.6 });
    if (e.stage === 'refused') { MENU.flash = { id: e.id, why: e.reason, t: now() }; sfx('copycat.fade', e.who, { v: 0.35 }); }
    if (e.stage === 'pick' || e.stage === 'close' || e.stage === 'end') MENU.entries = e.stage === 'pick' ? MENU.entries : [];
  });
  on('ability:fail', (e) => { if (e.ab?.id?.startsWith('copycat.') && e.who?.isPlayer) sfx('copycat.fade', e.who, { v: 0.35 }); });

  // ------------------------------------------------------------ All Seeing: labels over the players near your aim
  const now = () => (typeof performance !== 'undefined' ? performance.now() / 1000 : 0);
  anime.hooks.draw.air.push((ctx) => {
    try {
      const me = anime.player;
      if (!me || !isCopycat(me) || !anime.world.athletes.includes(me)) return;
      if (anime.live?.hudOff?.()) return;
      const aim = layer.play?.input?.aim?.(me);
      const labels = allSeeing(layer, me, aim ? { dir: { x: Math.cos(aim.ang), y: Math.sin(aim.ang) } } : {});
      for (const L of labels) {
        const q = L.who, X = Math.round(q.pos.x * PPF), Y = Math.round((q.pos.y - ((q.z || 0) + 7.4) * HZ) * PPF);
        const col = L.copy === 'copyable' ? (ACCENT[L.style] || C.main) : '#8c8c8c';
        const top = textSprite(L.styleName || '-', ['#ffffff', col], { slant: 0, bold: false });
        ctx.drawImage(top, X - (top.width >> 1), Y - top.height);
        let y = Y + 1;
        if (L.cls) { const s = textSprite(L.cls === 'shooter' ? 'SHOOTER' : 'SLASHER', [C.white, C.amber], { slant: 0, bold: false }); ctx.drawImage(s, X - (s.width >> 1), y); y += s.height + 1; }
        if (L.copy !== 'copyable') { const s = textSprite(L.copy === 'excluded' ? 'NO COPY' : L.copy === 'no moves' ? 'NO MOVES' : 'NO STYLE', ['#bdbdbd', '#5a5a5a'], { slant: 0, bold: false }); ctx.drawImage(s, X - (s.width >> 1), y); }
      }
    } catch (e) { layer.report?.(e, 'copycat all seeing'); }
  });

  // ------------------------------------------------------------ the 100% Copy menu (screen space; the match keeps going)
  const MENU = { entries: [], left: 0, t: 0, flash: null };
  anime.hooks.draw.screen.push((ctx, W, H) => {
    try {
      const me = anime.player;
      if (!me || !menuOpen(me)) return;
      const list = MENU.entries.length ? MENU.entries : menu100(layer, me);
      const rows = Math.min(9, list.length), s = Math.max(1, Math.floor(Math.min(W, H) / 360));
      const w = 150 * s, h = (24 + rows * 11) * s, x0 = Math.round(W - w - 12 * s), y0 = Math.round(H * 0.22);
      ctx.save();
      ctx.fillStyle = C.dark; ctx.globalAlpha = 0.88; ctx.fillRect(x0, y0, w, h); ctx.globalAlpha = 1;
      ctx.fillStyle = C.main; ctx.fillRect(x0, y0, w, s); ctx.fillRect(x0, y0 + h - s, w, s); ctx.fillRect(x0, y0, s, h); ctx.fillRect(x0 + w - s, y0, s, h);
      const left = Math.max(0, MENU.left - (now() - MENU.t));
      const head = textSprite(`100% COPY  ${left.toFixed(0)}`, [C.white, C.main], { slant: 0 });
      ctx.imageSmoothingEnabled = false;
      ctx.drawImage(head, x0 + 4 * s, y0 + 4 * s, head.width * s, head.height * s);
      for (let i = 0; i < rows; i++) {
        const e = list[i], ok = e.compatible, flash = MENU.flash && MENU.flash.id === e.id && now() - MENU.flash.t < 0.8;
        const txt = `${i + 1} ${e.name}  ${e.styleName || ''}`.slice(0, 26);
        const spr = textSprite(txt, ok ? ['#ffffff', e.accent || C.main] : ['#8c8c8c', '#4a4a4a'], { slant: 0, bold: false });
        const y = y0 + (16 + i * 11) * s;
        if (flash) { ctx.fillStyle = '#7a1c1c'; ctx.fillRect(x0 + 2 * s, y - s, w - 4 * s, 10 * s); }
        ctx.drawImage(spr, x0 + 6 * s, y, spr.width * s, spr.height * s);
      }
      ctx.restore();
    } catch (e) { layer.report?.(e, 'copycat menu'); }
  });
  // the keys: 1-9 pick the row, 0 / Backspace close (only while YOUR menu is open: the rest of the time they pass through)
  const onKey = (ev) => {
    const me = anime.player;
    if (!me || !menuOpen(me)) return;
    const list = MENU.entries.length ? MENU.entries : menu100(layer, me);
    const m = /^(Digit|Numpad)([0-9])$/.exec(ev.code);
    // (a networked room: the key travels in your InputFrame and the sim applies it on its tick - net/room.js)
    if (anime.net?.pick && (m || ev.code === 'Backspace')) { anime.net.pick(m ? +m[2] : 0); ev.preventDefault(); ev.stopPropagation(); return; }
    if (m && m[2] !== '0') { const e = list[+m[2] - 1]; if (e) choose100(me, e.id); ev.preventDefault(); ev.stopPropagation(); }
    else if ((m && m[2] === '0') || ev.code === 'Backspace') { close100(me); ev.preventDefault(); ev.stopPropagation(); }
  };
  if (typeof addEventListener === 'function') addEventListener('keydown', onKey, true);

  return { off: () => { if (typeof removeEventListener === 'function') removeEventListener('keydown', onKey, true); for (const tr of trails) tr?.stop?.(); for (const r of recs.values()) r.au?.detach?.(); recs.clear(); } };
}
