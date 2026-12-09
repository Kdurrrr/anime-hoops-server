// What people at the court say to you (asking you to run, answering when you ask, saying no thanks), and the
// small notes of the place ("a game just started", "you got next"): quiet, like a chat, never a banner.
//   bubbles  a little pixel speech bubble over the one who said it, typed out (render/talk-fx.js draws these:
//            Chat has the same shape as the talk director's output - { out: [{ id, who, text, t, dur }],
//            bleepOn })
//   feed     a few small lines in the bottom-left corner - "Mosquito: nah, I got the dog" - that fade after
//            a while (the bubble is gone in a couple of seconds; the feed keeps it a little longer)
import { txt, TXT, U } from '../ui/pixkit.js';

const FEED_LINES = 4, FEED_LIFE = 7;

export class Chat {
  constructor({ layer }) {
    this.out = []; this.nid = 0; this.bleepOn = true; this.feed = [];
    this.box = document.createElement('div'); this.box.id = 'chat-feed';
    Object.assign(this.box.style, { position: 'absolute', left: '10px', bottom: '10px', display: 'flex', flexDirection: 'column', gap: `${3 * U}px`, pointerEvents: 'none', zIndex: 6 });
    layer.appendChild(this.box);
  }
  // who: anything with a body on screen (a person's rig, an athlete); name: how the feed calls them
  say(who, text, { name = null, emoji = null } = {}) {
    if (!text) return;
    const clean = String(text).replace(/^"|"$/g, '');
    if (who?.pos) {
      this.out = this.out.filter((u) => u.who !== who);
      this.out.push({ id: ++this.nid, who, to: null, emoji, text: clean, t: 0, dur: Math.min(3.8, Math.max(2, 1.4 + clean.length * 0.05)) });
    }
    this.note(name ? `${name}: ${clean}` : clean, name);
  }
  // a line in the feed only
  note(text, name = null) {
    const el = document.createElement('div');
    el.style.transition = 'opacity .6s'; el.style.opacity = '0.82';
    const i = name ? text.indexOf(':') : -1;
    const line = document.createElement('div'); line.style.display = 'flex';
    if (i > 0) { line.appendChild(txt(text.slice(0, i + 1), TXT.gold)); const sp = document.createElement('span'); sp.style.width = `${3 * U}px`; line.appendChild(sp); line.appendChild(txt(text.slice(i + 2), TXT.white)); }
    else line.appendChild(txt(text, TXT.dim));
    el.appendChild(line);
    this.box.appendChild(el);
    this.feed.push({ el, t: 0 });
    while (this.feed.length > FEED_LINES) this.feed.shift().el.remove();
  }
  update(dt) {
    for (const u of this.out) u.t += dt;
    this.out = this.out.filter((u) => u.t < u.dur);
    for (const f of this.feed) { f.t += dt; if (f.t > FEED_LIFE - 0.6) f.el.style.opacity = '0'; }
    while (this.feed.length && this.feed[0].t > FEED_LIFE) this.feed.shift().el.remove();
  }
  clear() { this.out = []; for (const f of this.feed) f.el.remove(); this.feed = []; }
}
