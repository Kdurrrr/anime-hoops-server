// The key prompt over somebody's head when there's something you can do with them right now: walk up to a
// person and "[Enter] ask to run" shows over them; when somebody asks you, "[Enter] play  [R] no thanks".
// In the UI's hi-bit pixel art (src/ui/pixkit.js), on the call-out layer next to the talk bubbles; main.js
// decides who and what.
import { U, TXT, txt, panelCss, padGlyph, PAD_FOR } from '../ui/pixkit.js';

const px = (v) => `${v * U}px`;
let styled = false;
function style() {
  if (styled) return; styled = true;
  const s = document.createElement('style'); s.id = 'pr-style';
  s.textContent = `
#pr-layer{position:absolute;inset:0;pointer-events:none}
.pr{position:absolute;left:0;top:0;display:flex;align-items:center;gap:${px(4)};white-space:nowrap;filter:drop-shadow(0 ${px(1)} 0 rgba(4,3,12,.5));animation:pr-in .25s steps(3) both}
.pr::after{content:'';position:absolute;left:50%;bottom:-${px(4)};width:${px(4)};height:${px(3)};transform:translateX(-50%);background:#0b0a14;clip-path:polygon(0 0,100% 0,50% 100%)}
.pr.out{animation:pr-out .18s steps(2) forwards}
.pr-part{display:flex;align-items:center;gap:${px(2)}}
@keyframes pr-in{from{opacity:0;transform:translateY(${px(4)})}to{opacity:1;transform:none}}
@keyframes pr-out{to{opacity:0;transform:translateY(-${px(3)})}}
${panelCss('.pr', { r: 3, fill: '#1c1932', hi: '#3a355e', lo: '#120f22' }, 0)}
${panelCss('.pr .pk-key', { r: 1, out: '#3a2410', fill: '#ff9a3d', hi: '#ffcf6a', lo: '#c4652a' }, 0)}
${panelCss('.pr .soft .pk-key', { r: 1, fill: '#3d3a5c', hi: '#5a5680', lo: '#26233d' }, 0)}
`;
  document.head.append(s);
}

export class PromptFx {
  constructor({ layer }) {
    style();
    this.box = document.createElement('div'); this.box.id = 'pr-layer'; layer.appendChild(this.box);
    this.el = null; this.key = ''; this.who = null;
  }
  // prompt: { who (a rig or athlete), parts: [{ key, label, soft? }] } or null; fx: the CalloutFx (projection)
  update(prompt, fx, view) {
    const key = prompt ? (prompt.pad ? 'pad|' : '') + prompt.parts.map((p) => p.key + p.label).join('|') : '';
    if (!prompt || !fx.rect) { this.hide(); return; }
    if (key !== this.key || prompt.who !== this.who || !this.el) {
      this.hide(true);
      const el = document.createElement('div'); el.className = 'pr';
      for (const p of prompt.parts) {
        const part = document.createElement('div'); part.className = 'pr-part' + (p.soft ? ' soft' : '');
        // (on the controller: the button it's on - triangle, the d-pad - instead of the key)
        const g = prompt.pad && PAD_FOR[p.key];
        const cap = document.createElement('div'); cap.className = g ? 'pr-pad' : 'pk-key'; cap.append(g ? padGlyph(g) : txt(p.key, p.soft ? TXT.white : TXT.white));
        part.append(cap, txt(p.label.toLowerCase(), p.soft ? TXT.dim : TXT.white));
        el.appendChild(part);
      }
      this.box.appendChild(el); this.el = el; this.key = key; this.who = prompt.who;
    }
    const h = fx.head(prompt.who.pos ? prompt.who : prompt.who.rig, view, 1.6), R = fx.rect;
    this.el.style.left = `${Math.round(h.x - R.left)}px`; this.el.style.top = `${Math.round(h.y - R.top - 8)}px`;
    this.el.style.translate = '-50% -100%';
  }
  hide(now = false) {
    if (!this.el) return;
    const el = this.el; this.el = null; this.key = ''; this.who = null;
    if (now) { el.remove(); return; }
    el.classList.add('out'); setTimeout(() => el.remove(), 200);
  }
}
