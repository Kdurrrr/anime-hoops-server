// Who somebody is (court-06), in the UI's hi-bit pixel art on the call-out layer:
//  - the card beside whoever your prompt is on (walk up to somebody: their name, age and height, how they come
//    across, what they're here for, who they came with or run with, your games with them)
//  - hold Tab (the pad's Create button): a quiet name tag over everybody near you - who's who at the court
// The words come from population/card.js (only what you could know - never ratings); main.js decides who.
import { U, TXT, txt, panelCss } from '../ui/pixkit.js';

const px = (v) => `${v * U}px`;
let styled = false;
function style() {
  if (styled) return; styled = true;
  const s = document.createElement('style'); s.id = 'pc-style';
  s.textContent = `
#pc-layer{position:absolute;inset:0;pointer-events:none}
.pc{position:absolute;left:0;top:0;display:flex;flex-direction:column;gap:${px(1)};padding:${px(3)} ${px(4)};filter:drop-shadow(0 ${px(1)} 0 rgba(4,3,12,.5));animation:pc-in .22s steps(3) both}
.pc .nm{margin-bottom:${px(1)}}
@keyframes pc-in{from{opacity:0;transform:translateX(-${px(4)})}to{opacity:1;transform:none}}
${panelCss('.pc', { r: 3, fill: '#16132a', hi: '#332e55', lo: '#0e0c1c' }, 0)}
.pc-tag{position:absolute;left:0;top:0;translate:-50% -100%;filter:drop-shadow(0 ${px(1)} 0 rgba(4,3,12,.6));opacity:.92}
`;
  document.head.append(s);
}
const PAL = { white: TXT.white, dim: TXT.dim, faint: TXT.faint, gold: TXT.gold, teal: TXT.teal, red: TXT.red };

export class PersonCards {
  constructor({ layer }) {
    style();
    this.box = document.createElement('div'); this.box.id = 'pc-layer'; layer.appendChild(this.box);
    this.card = null; this.cardKey = ''; this.tags = new Map();
  }
  // focus: { who (a rig or an athlete), card } or null; tags: [{ who, text }] (Tab held) or []
  update(focus, tags, fx, view) {
    if (!fx.rect) return;
    const R = fx.rect, posOf = (w) => (w.pos ? w : w.rig || w);
    // ---- the card, to the right of their head
    const key = focus?.card ? focus.card.name + '|' + focus.card.lines.map((l) => l.t).join('|') : '';
    if (!focus?.card) { if (this.card) { this.card.remove(); this.card = null; this.cardKey = ''; } }
    else {
      if (key !== this.cardKey || !this.card) {
        if (this.card) this.card.remove();
        const el = document.createElement('div'); el.className = 'pc';
        const nm = document.createElement('div'); nm.className = 'nm'; nm.append(txt(focus.card.name, TXT.white, U, { bold: true }));
        el.append(nm);
        for (const l of focus.card.lines) { const d = document.createElement('div'); d.append(txt(l.t, PAL[l.k] || TXT.dim)); el.append(d); }
        this.box.appendChild(el); this.card = el; this.cardKey = key;
      }
      const h = fx.head(posOf(focus.who), view, 0.2);
      this.card.style.left = `${Math.round(h.x - R.left + fx.px(1) * 12)}px`; this.card.style.top = `${Math.round(h.y - R.top - fx.px(1) * 4)}px`;
    }
    // ---- the name tags (Tab)
    const live = new Set(), placed = [];
    for (const g of tags || []) {
      const k = g.who; live.add(k);
      let t = this.tags.get(k);
      if (!t || t.text !== g.text) { if (t) t.el.remove(); const el = document.createElement('div'); el.className = 'pc-tag'; el.append(txt(g.text, g.pal || TXT.dim)); this.box.appendChild(el); t = { el, text: g.text }; this.tags.set(k, t); }
      const h = fx.head(posOf(k), view, 1.1);
      placed.push({ t, x: Math.round(h.x - R.left), y: Math.round(h.y - R.top), w: t.el.offsetWidth || 40, hgt: t.el.offsetHeight || 14 });
    }
    // (two people side by side: one tag steps up a line rather than the two running into each other)
    placed.sort((a, b) => a.x - b.x);
    for (let i = 0; i < placed.length; i++) {
      const a = placed[i];
      for (let n = 0; n < 3; n++) {
        const hit = placed.slice(0, i).some((b) => Math.abs(a.x - b.x) < (a.w + b.w) / 2 + 3 && Math.abs(a.y - b.y) < a.hgt);
        if (!hit) break; a.y -= a.hgt + 2;
      }
      a.t.el.style.left = `${a.x}px`; a.t.el.style.top = `${a.y}px`;
    }
    for (const [k, t] of this.tags) if (!live.has(k)) { t.el.remove(); this.tags.delete(k); }
  }
}
