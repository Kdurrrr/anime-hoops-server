// The Styles HUD, drawn on the game canvas in the pixel font (crisp, every frame, so cooldowns sweep smoothly):
//   - the ability slots C, V (and B while awakened): name, cooldown drain + seconds, ready shine, a follow-up taking
//     the slot over (gold frame, its own name, the window running out), one-use pips, the last refusal in red
//   - the Awakening (G) and Zone (T) meters, READY when full, the time left while on (and the rolled outcome)
//   - your statuses with their seconds (JACKPOT 22, SLOW 8...)
//   - directive 10 (A07): a SUPPRESSED slot (Pillage took the move: greyed, torn, the thief's colour marker and the
//     seconds until it is back), a STOLEN slot (the stolen move's name, framed in its original Style's colour) and
//     shared uses (Star Drive / Star Pass: state.slots[s].usesLeft / usesMax)
// Every word is shown whole, never cut: a long name wraps onto a second line (the slots grow taller, all together, and
// wider while the screen has room); a refusal wraps upward over its slot; a long meter label grows left; a long status
// wraps. bar.draw returns the layout it used ({ x0, y0, total, slotW, slotH, lines, top }), also kept as bar.layout,
// so what sits around the bar (local/shared-hud.js, play/view/hud.js's dribble charges) can make room.
// Presentation only: it reads the Styles layer's state (core/layer.js state(p)) and changes nothing.
import { pixelText, pixelWidth } from '../../render/pixelfont.js';
import { getAbility } from '../core/ability.js';
import { getStyle } from '../core/style.js';

const KEY = { a1: 'C', a2: 'V', a3: 'B' };
const SLOT_W = 88, SLOT_H = 20, GAP = 4, LINE = 9, SLOT_MAX = 124;   // (the narrowest slot, one line's height; SLOT_H = 2 + LINE * lines + 9)
// an ability's icon: { px: ['..x..', ...] (up to 9x9, '.' clear), pal: { x: '#hex' } } -> a cached canvas
const ICONS = new WeakMap();
function iconCanvas(ic) {
  if (!ic?.px?.length || typeof document === 'undefined') return null;
  let c = ICONS.get(ic); if (c) return c;
  c = document.createElement('canvas'); c.width = Math.max(...ic.px.map((r) => r.length)); c.height = ic.px.length;
  const g = c.getContext('2d');
  ic.px.forEach((row, y) => { for (let x = 0; x < row.length; x++) { const col = ic.pal?.[row[x]]; if (row[x] !== '.' && row[x] !== ' ' && col) { g.fillStyle = col; g.fillRect(x, y, 1, 1); } } });
  ICONS.set(ic, c); return c;
}
const lt = (hex, k) => { const n = parseInt(hex.slice(1), 16), c = [n >> 16, (n >> 8) & 255, n & 255].map((v) => Math.round(v + (255 - v) * k)); return `#${c.map((v) => v.toString(16).padStart(2, '0')).join('')}`; };
const dk = (hex, k) => { const n = parseInt(hex.slice(1), 16), c = [n >> 16, (n >> 8) & 255, n & 255].map((v) => Math.round(v * (1 - k))); return `#${c.map((v) => v.toString(16).padStart(2, '0')).join('')}`; };
const text = (ctx, s, x, y, pal, k = 1, align = 'left') => {
  const c = pixelText(String(s), pal, { bold: false });
  const w = c.width * k, X = Math.round(align === 'center' ? x - w / 2 : align === 'right' ? x - w : x);
  ctx.drawImage(c, X, Math.round(y), w, c.height * k);
  return w;
};
// the drawn width of a line (pixelText pads its canvas by 3)
const tw = (s) => pixelWidth(String(s)) - 3;
/** Word-wrap s into lines no wider than max px; a word longer than a line is split between letters (never dropped). */
export function wrap(s, max) {
  const out = [];
  let cur = '';
  for (let w of String(s).split(' ').filter(Boolean)) {
    while (tw(w) > max && w.length > 1) {            // (a word wider than a whole line: as many letters as fit)
      if (cur) { out.push(cur); cur = ''; }
      let k = 1; while (k < w.length && tw(w.slice(0, k + 1)) <= max) k++;
      out.push(w.slice(0, k)); w = w.slice(k);
    }
    if (!cur) cur = w; else if (tw(cur + ' ' + w) <= max) cur += ' ' + w; else { out.push(cur); cur = w; }
  }
  if (cur || !out.length) out.push(cur);
  return out;
}
// a Style's colour by id (a stolen move's origin, a thief's marker); grey when the Style isn't known
const styleCol = (id) => { const P = id ? getStyle(id)?.palette : null; return (P && (P.main || P.primary)) || '#b8b4d0'; };

// tolerate small differences in the layer's state shape (the framework names win; this reads either)
function slotView(s) {
  if (!s) return null;
  const f = s.followup && (s.followup.name || s.followup.id) ? s.followup : null;
  return {
    name: (f ? f.name || f.id : s.name || s.id || '').toUpperCase(),
    cd: s.cd ?? s.cooldown ?? 0, cdMax: s.cdMax ?? s.cooldownMax ?? s.def?.cooldown ?? 0,
    ready: s.ready ?? ((s.cd ?? 0) <= 0), uses: s.usesLeft ?? s.uses ?? Infinity, usesMax: s.usesMax ?? s.def?.uses ?? Infinity,
    sup: s.suppressed && (s.suppressed.left ?? 0) > 0 ? { left: s.suppressed.left, col: styleCol(s.suppressed.origin), by: s.suppressed.by || null } : null,
    stolen: s.stolen ? { col: styleCol(s.stolen.origin), from: s.stolen.from || null } : null,
    follow: f ? { left: f.left ?? f.window ?? 0, window: f.windowMax ?? f.dur ?? s.window ?? 6 } : null,
    active: !!(s.active || s.running), fail: s.lastFail || null, icon: (f ? getAbility(f.id)?.icon : null) || s.icon || s.def?.icon || null,
  };
}

// opts.keys: the key labels to show ({ a1, a2, a3, awaken, zone } or a function returning them; P1 shared-device
// play, docs/portable/SHARED-DEVICE.md); without it the game's own C V B / G / T, as before
export function createBar(opts = {}) {
  const keyOf = (k, dflt) => { const K = typeof opts.keys === 'function' ? opts.keys() : opts.keys; const v = K && K[k]; return v ? String(v).slice(0, 2) : dflt; };
  const shine = {};                        // slot -> sim time it became ready (a short sweep)
  const was = {};
  let tt = 0;
  return {
    // st: the layer's state(you) or null; t: the sim clock; W, H: the canvas
    draw(ctx, W, H, st, t, dt = 1 / 60) {
      tt += dt;
      if (!st || !st.slots) return;
      const pal = st.style?.palette || {}, main = pal.main || pal.primary || st.style?.col || '#9aa0c8', hi = lt(main, 0.55);
      const keys = ['a1', 'a2'].concat(st.slots.a3 && (st.awaken?.active || st.slots.a3.available) ? ['a3'] : []);
      // the layout: one width for every slot, as wide as the longest name needs on one line, up to what the screen
      // leaves beside the meters (70 px left) and the statuses; names that still don't fit wrap, and every slot grows
      // to the most lines any of them needs
      const views = keys.map((k) => slotView(st.slots[k]));
      // (one line keeps clear of the icon and the use pips on the right; wrapped lines only of the pips: the icon then
      // sits under them, on the status line's row)
      const shown = (st.statuses || []).filter((s) => s.show !== false && (s.name || s.label)).slice(0, 4);
      const statusLab = (s) => `${String(s.label || s.name).toUpperCase()}${s.left != null && Number.isFinite(s.left) ? ' ' + Math.ceil(s.left) : ''}`;
      // (room kept on the right for the statuses: their longest word must fit, up to a short line)
      const right = Math.max(46, Math.min(96, 10 + Math.max(0, ...shown.map((s) => Math.max(...statusLab(s).split(' ').map(tw), Math.min(tw(statusLab(s)), 86))))));
      const pipsOf = (v) => (Number.isFinite(v?.usesMax) && v.usesMax > 0 ? v.usesMax * 4 + 2 : 0);
      const room = (v) => { const ic = iconCanvas(v?.icon); return Math.max(ic ? ic.width + 7 : 3, pipsOf(v) + 3); };
      const maxW = Math.max(SLOT_W, Math.min(SLOT_MAX, Math.floor((W - 71 - right - (keys.length - 1) * GAP) / keys.length)));
      const SW = Math.max(SLOT_W, Math.min(maxW, Math.max(...views.map((v) => (v ? 16 + tw(v.name) + room(v) : SLOT_W)))));
      const names = views.map((v) => (!v ? [] : 16 + tw(v.name) + room(v) <= SW ? [v.name] : wrap(v.name, SW - 16 - Math.max(3, pipsOf(v) + 3))));
      const L = Math.max(1, ...names.map((n) => n.length)), SH = SLOT_H + LINE * (L - 1);
      // (centred; never so far left that the meters, 70 px left of the slots, leave the screen: then shifted right, the
      // statuses on the right wrapping into what is left)
      const total = keys.length * SW + (keys.length - 1) * GAP, x0 = Math.max(Math.round(W / 2 - total / 2), Math.min(71, W - total - 2)), y0 = H - SH - 8;
      const layout = { x0, y0, total, slotW: SW, slotH: SH, lines: L, top: y0 - 11, n: keys.length };
      this.layout = layout;
      ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0);
      keys.forEach((k, i) => {
        const v = views[i]; if (!v) return;
        const x = x0 + i * (SW + GAP), y = y0;
        if (v.ready && was[k] === false) shine[k] = tt;
        was[k] = v.ready;
        const usedUp = v.uses <= 0, gold = '#ffd34d';
        // (a suppressed move draws as not ready, whatever its cooldown says)
        if (v.sup) { v.ready = false; v.follow = null; }
        // frame and body
        ctx.fillStyle = '#0b0a14'; ctx.fillRect(x - 1, y - 1, SW + 2, SH + 2);
        ctx.fillStyle = v.sup ? '#121118' : usedUp ? '#1a1826' : '#191630'; ctx.fillRect(x, y, SW, SH);
        const edge = v.sup ? '#2a2836' : v.stolen ? (v.ready ? v.stolen.col : dk(v.stolen.col, 0.45)) : v.follow ? (Math.floor(tt * 6) % 2 ? gold : lt(gold, 0.4)) : v.ready && !usedUp ? main : '#3a3658';
        ctx.fillStyle = edge; ctx.fillRect(x, y, SW, 1); ctx.fillRect(x, y + SH - 1, SW, 1); ctx.fillRect(x, y, 1, SH); ctx.fillRect(x + SW - 1, y, 1, SH);
        // the key
        ctx.fillStyle = v.sup ? '#4a4858' : v.stolen ? v.stolen.col : v.follow ? gold : main; ctx.fillRect(x + 2, y + 2, 11, SH - 4);
        text(ctx, keyOf(k, KEY[k]), x + 8, y + 5, ['#ffffff', '#e6e4f2'], 1, 'center');
        // its icon, right of the name
        const ic = iconCanvas(v.icon);
        if (ic) { ctx.globalAlpha = v.ready || v.follow ? 1 : 0.45; ctx.drawImage(ic, x + SW - 3 - ic.width, y + SH - (L > 1 ? 2 : 3) - ic.height); ctx.globalAlpha = 1; }
        // the name, whole (wrapped), and under it what it's doing
        const namePal = v.sup ? ['#5c5a6c', '#48465a'] : v.stolen && v.ready ? [lt(v.stolen.col, 0.6), v.stolen.col] : v.follow ? [lt(gold, 0.6), gold] : v.ready && !usedUp ? [lt(main, 0.75), hi] : ['#8c88a8', '#6c688a'];
        names[i].forEach((ln, j) => text(ctx, ln, x + 16, y + 2 + j * LINE, namePal));
        let sub = '', subPal = ['#8c88a8', '#6c688a'];
        if (v.sup) { sub = `STOLEN ${Math.ceil(v.sup.left)}`; subPal = [lt(v.sup.col, 0.5), v.sup.col]; }
        else if (v.stolen && v.ready) { sub = 'STOLEN'; subPal = [lt(v.stolen.col, 0.6), v.stolen.col]; }
        else if (usedUp) sub = 'USED';
        else if (v.follow) { sub = `${Math.ceil(v.follow.left)}S`; subPal = [lt(gold, 0.6), gold]; }
        else if (v.active) { sub = 'GO'; subPal = ['#ffffff', hi]; }
        else if (!v.ready && v.cdMax > 0) sub = `${Math.ceil(v.cd)}`;
        else sub = 'READY';
        if (sub !== 'READY' || v.ready) text(ctx, sub, x + 16, y + 2 + L * LINE, sub === 'READY' ? [lt(main, 0.75), main] : subPal);
        // cooldown drain (a dark curtain falling as it recharges)
        if (!usedUp && !v.ready && v.cdMax > 0 && !v.follow && !v.sup) {
          const k2 = Math.max(0, Math.min(1, v.cd / v.cdMax)), h = Math.round((SH - 2) * k2);
          ctx.globalAlpha = 0.45; ctx.fillStyle = '#05040c'; ctx.fillRect(x + 1, y + 1 + (SH - 2 - h), SW - 2, h); ctx.globalAlpha = 1;
        }
        // follow-up window running out
        if (v.follow) { const w = Math.round((SW - 4) * Math.max(0, Math.min(1, v.follow.left / v.follow.window))); ctx.fillStyle = gold; ctx.fillRect(x + 2, y + SH - 3, w, 1); }
        // one-use pips
        if (Number.isFinite(v.usesMax) && v.usesMax > 0) for (let u = 0; u < v.usesMax; u++) { ctx.fillStyle = u < v.uses ? hi : '#3a3658'; ctx.fillRect(x + SW - 5 - u * 4, y + 2, 3, 3); }
        // suppressed: a torn slot (a jagged dark tear across it) and the thief's colour marker in the corner
        if (v.sup) {
          ctx.fillStyle = '#05040c';
          for (let c = 0; c < SW - 2; c += 2) ctx.fillRect(x + 1 + c, y + 9 + ((c >> 1) % 3) - 1, 2, 1);
          ctx.fillStyle = v.sup.col; ctx.fillRect(x + SW - 6, y + 2, 4, 4);
          ctx.fillStyle = '#05040c'; ctx.fillRect(x + SW - 5, y + 3, 2, 2);
        }
        // the shine when it comes back
        const s = tt - (shine[k] ?? -9);
        if (s < 0.35 && !v.sup) { const sx = x + Math.round(s / 0.35 * (SW + 10)) - 10; ctx.globalAlpha = 0.5; ctx.fillStyle = '#ffffff'; for (let r = 0; r < SH - 2; r++) ctx.fillRect(sx + (r >> 1), y + 1 + r, 2, 1); ctx.globalAlpha = 1; }
        // why it didn't go: the whole line, wrapped to the slot and stacked upward from just above it
        if (v.fail && v.fail.reason && t - (v.fail.t ?? -9) < 1.4) {
          const a = Math.min(1, 1.4 - (t - v.fail.t)) ; ctx.globalAlpha = a;
          // (request 14 F-E: the readable sentence - "on cooldown 12s", "requires possession" - not the short code)
          const why = wrap(String(v.fail.text || v.fail.reason).toUpperCase(), SW + GAP - 2);
          why.forEach((ln, j) => text(ctx, ln, x + (SW >> 1), y - 11 - (why.length - 1 - j) * LINE, ['#ffb0b0', '#ff4d6d'], 1, 'center')); ctx.globalAlpha = 1;
        }
      });
      // meters: awakening and zone, left of the slots
      const mx = x0 - 70, meter = (m, label, key, y, col, up) => {
        if (!m) return;
        const v = Math.max(0, Math.min(1, m.value ?? m.v ?? 0)), on = m.active, ready = !on && (m.ready ?? v >= 1);
        ctx.fillStyle = '#0b0a14'; ctx.fillRect(mx - 1, y - 1, 62, 9);
        ctx.fillStyle = '#191630'; ctx.fillRect(mx, y, 60, 7);
        const fill = on ? Math.max(0, Math.min(1, (m.left ?? 0) / (m.dur || 1))) : v;
        ctx.fillStyle = on ? lt(col, 0.3) : ready ? (Math.floor(tt * 5) % 2 ? lt(col, 0.5) : col) : dk(col, 0.25);
        ctx.fillRect(mx, y, Math.round(60 * fill), 7);
        const lab = on ? `${label} ${Math.ceil(m.left ?? 0)}` + (m.outcome ? ` ${String(m.outcomeName || m.outcome).toUpperCase()}` : '') : ready ? `${key} ${label}!` : label;
        // (a label longer than the room left of the slots grows to the left; one longer than the whole left side wraps:
        // AWAKEN's lines go up, ZONE's continue under its bar)
        const lp = on || ready ? [lt(col, 0.7), col] : ['#8c88a8', '#6c688a'], left = x0 - 4;
        if (tw(lab) <= left - 1) text(ctx, lab, Math.max(1, Math.min(mx, left - tw(lab))), y - 10, lp);
        else {
          const ls = wrap(lab, Math.max(40, left - 1));
          ls.forEach((ln, j) => text(ctx, ln, 1, up ? y - 10 - (ls.length - 1 - j) * LINE : j ? y + 8 + (j - 1) * LINE : y - 10, lp));
        }
      };
      meter(st.awaken, 'AWAKEN', keyOf('awaken', 'G'), y0 - 1, pal.awaken || main, true);
      meter(st.zone, 'ZONE', keyOf('zone', 'T'), y0 + 12, pal.zone || '#7fd6ff', false);
      // statuses, right of the slots
      let sx = x0 + total + 8, sy = y0 - 2;
      for (const s of shown) {
        const good = s.cat === 'buff' || s.cat === 'immune' || s.cat === 'field';
        const lab = statusLab(s);
        // (whole: wrapped where it would run off the screen's right edge)
        for (const ln of wrap(lab, Math.max(40, W - 2 - sx))) { text(ctx, ln, sx, sy, good ? ['#c8ffdc', '#4fe39a'] : ['#ffc0c0', '#ff6a6a']); sy += LINE; }
        sy += 1;
      }
      ctx.restore();
      return layout;
    },
    layout: null,
  };
}
