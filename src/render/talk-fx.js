// What people say, on screen (DOM over the canvas; presentation only - src/talk/director.js decides).
// Small and out of the way: one little pixel speech bubble per athlete, beside the head on the side away
// from the other player, the emoji popping in first and the words typing out after it, gone in a couple
// of seconds. Everything on the court's own pixel grid (render/pixelfont.js, render/emoji.js); the
// bleep is applied here (talk/bleep.js), so U flips it on what's showing too.
import { pixelBubbleEl } from './pixelfont.js';
import { emojiEl, hasEmoji } from './emoji.js';
import { bleep, fold } from '../talk/bleep.js';

export class TalkFx {
  constructor({ layer, sting }) {
    this.layer = layer; this.sting = sting;
    this.box = document.createElement('div'); this.box.id = 'tk-layer';
    layer.appendChild(this.box);
    this.els = new Map();          // utterance id -> { el, n (letters shown), bub }
  }
  // fx: the CalloutFx (its projection and the court's pixel size)
  update(talk, fx, view) {
    const live = new Set();
    const px = fx.px(1), R = fx.rect;
    for (const u of talk.out) {
      if (!u.who?.pos) continue;
      live.add(u.id);
      let E = this.els.get(u.id);
      if (!E) {
        const el = document.createElement('div'); el.className = 'tk';
        if (u.emoji && hasEmoji(u.emoji)) { const em = emojiEl(u.emoji, px); em.classList.add('tk-emo'); el.appendChild(em); }
        const bubWrap = document.createElement('div'); bubWrap.className = 'tk-bub'; el.appendChild(bubWrap);
        this.box.appendChild(el);
        E = { el, bubWrap, n: 0, shown: '', text: u.text ? fold(bleep(u.text, talk.bleepOn)) : '' };
        this.els.set(u.id, E);
        this.sting?.(u.text ? 'tick' : 'tick', u.text ? 0.25 : 0.18);
      }
      // the words type out after the emoji (about 30 letters a second); the bleep can flip mid-line
      if (u.text) {
        const full = fold(bleep(u.text, talk.bleepOn));
        if (full !== E.text) { E.text = full; E.shown = ''; }
        const n = Math.min(full.length, Math.max(0, Math.floor((u.t - 0.18) * 32)));
        const s = full.slice(0, n);
        if (s && s !== E.shown) {
          E.shown = s;
          const other = talk.out.find((x) => x !== u && x.who === u.to)?.who || u.to;
          const left = other?.pos ? other.pos.x > u.who.pos.x : false;          // (the bubble goes on the far side)
          E.side = left ? 'left' : 'right';
          E.bubWrap.innerHTML = ''; E.bubWrap.appendChild(pixelBubbleEl(s, px, { tail: left ? 'right' : 'left', maxW: 96 }));
        }
      }
      // beside the head, on the side away from the other one; drifts up a touch; fades at the end
      const h = fx.head(u.who, view, 1.0 + Math.min(0.6, u.t * 0.4));
      const side = E.side === 'left' ? -1 : 1, off = 8 * px;
      E.el.style.transform = `translate(${(h.x - R.left + side * off).toFixed(0)}px, ${(h.y - R.top).toFixed(0)}px) translate(${side > 0 ? '0' : '-100%'}, -100%)`;
      E.el.classList.toggle('tk-right', side > 0);
      E.el.style.opacity = u.t > u.dur - 0.35 ? Math.max(0, (u.dur - u.t) / 0.35).toFixed(2) : '';
    }
    for (const [id, E] of this.els) if (!live.has(id)) { E.el.remove(); this.els.delete(id); }
  }
}
