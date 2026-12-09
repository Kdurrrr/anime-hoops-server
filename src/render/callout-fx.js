// The call-outs on screen (DOM over the canvas; presentation only). game/highlights.js decides WHAT
// shows (label = the banner, tags = small words over an athlete, badges = streak markers); this makes it
// move. Everything is pixel art on the game's own grid (render/pixelfont.js): a letter pixel is a whole
// number of court pixels, scaled nearest-neighbour, like the court itself.
//   - the banner word is built letter by letter and flies out of the athlete who did it to the top of
//     the court, each letter landing on its own beat in the situation's style (slam, splash, fire, ice,
//     topple, droop, lock, stamp, spin, green, zip, rise, wobble, confetti...); stretched letters
//     ("SPLAAASH") keep waving
//   - chips (the other things that were true: STEP-BACK · DEEP 28FT · GAME POINT) pop in after it, and
//     keep arriving if more happens while it's up; a combo counter (x2, x3) when the same player
//     strings moments together
//   - square pixel particles in the style (droplets, embers, ice, confetti, dust, sparks), a flash and a
//     screen shake for the biggest ones, and a sound (audio.js sting)
//   - tags follow their athlete around the court as they rise and fade
//   - badges ride over each athlete while a streak is on (flame / snowflake / padlock)
import { PAL, pixelEl, pixelWidth } from './pixelfont.js';

const PARTICLES = {
  splash: { n: 16, cls: 'pt-drop' }, fire: { n: 14, cls: 'pt-ember' }, ice: { n: 12, cls: 'pt-ice' },
  confetti: { n: 46, cls: 'pt-conf' }, droop: { n: 8, cls: 'pt-dust' }, green: { n: 16, cls: 'pt-green' },
  slam: { n: 14, cls: 'pt-spark' }, shake: { n: 14, cls: 'pt-spark' }, stamp: { n: 10, cls: 'pt-spark' },
  topple: { n: 12, cls: 'pt-dust' }, lock: { n: 8, cls: 'pt-spark' }, spin: { n: 12, cls: 'pt-spark' },
};
const COLORS = ['#ff3d5a', '#ffb000', '#06c28f', '#2fb0e8', '#e8178a', '#ffffff', '#ff7a00'];
const STYLE_PAL = { splash: PAL.splash, fire: PAL.fire, ice: PAL.ice, green: PAL.green, droop: PAL.droop, lock: PAL.lock, stamp: PAL.stamp, topple: null };
const palFor = (style, side, i = 0) => (style === 'confetti' ? PAL.conf[i % PAL.conf.length] : STYLE_PAL[style] || (side === 'you' ? PAL.you : PAL.ai));

export class CalloutFx {
  constructor({ canvas, sting, shake }) {
    this.canvas = canvas; this.sting = sting; this.shake = shake;
    const L = this.layer = document.createElement('div'); L.id = 'co-layer';
    L.innerHTML = '<div id="co-flash"></div><div id="co-fx"></div><div id="co-tags"></div><div id="co-badges"></div><div id="co-banner"></div>';
    document.body.appendChild(L);
    this.flashEl = L.querySelector('#co-flash'); this.fxEl = L.querySelector('#co-fx'); this.tagsEl = L.querySelector('#co-tags');
    this.badgesEl = L.querySelector('#co-badges'); this.bannerEl = L.querySelector('#co-banner');
    this.shown = null; this.rev = 0; this.out = false; this.tagEls = new Map(); this.badgeEls = new Map();
    this.rect = null; this.gp = 2;
  }

  // world feet -> layer pixels (the canvas is scaled into the window)
  project(x, y, z, view) {
    const R = this.rect, { cam, W, H, PPF, HZ } = view;
    return { x: R.left + ((x * PPF - cam.x) / W) * R.width, y: R.top + (((y - z * HZ) * PPF - cam.y) / H) * R.height };
  }
  head(p, view, up = 1.6) { return this.project(p.pos.x, p.pos.y, (p.z || 0) + (p.d?.H || 6.5) + up, view); }
  // screen pixels per game pixel, times k, as a whole number (crisp nearest-neighbour pixels)
  px(k = 1) { return Math.max(1, Math.round(this.gp * k)); }

  update(H, view, athletes) {
    const R = this.rect = this.canvas.getBoundingClientRect();
    Object.assign(this.layer.style, { left: `${R.left}px`, top: `${R.top}px`, width: `${R.width}px`, height: `${R.height}px` });
    this.view = view;
    this.gp = R.width / (view.W || 480);
    this.layer.style.setProperty('--fs', `${(this.gp * 18).toFixed(1)}px`);
    this.layer.style.setProperty('--gpx', `${this.px(1)}px`);
    this.banner(H.label, view);
    this.tags(H.tags || [], view);
    this.badges(H, athletes, view);
  }

  // ---------------------------------------------------------------- the banner
  banner(L, view) {
    const el = this.bannerEl;
    if (!L) {
      if (this.shown) { if (!this.out) el.classList.add('co-out'); setTimeout(() => { if (!this.shown) el.innerHTML = ''; }, 650); }
      this.shown = null; this.out = false; return;
    }
    if (!this.shown || this.shown.id !== L.id) { this.build(L, view); this.shown = L; this.rev = L.rev || 0; this.out = false; return; }
    // more things happened while it was up: more chips
    if ((L.rev || 0) !== this.rev) { this.rev = L.rev || 0; this.chips(L, true); this.bump(); }
    if (!this.out && L.t > L.dur - 0.42) { el.classList.add('co-out'); this.out = true; }
  }
  build(L, view) {
    const el = this.bannerEl, R = this.rect;
    el.className = `co-${L.style} side-${L.side} tier-${L.tier}`;
    el.innerHTML = '';
    // how big a letter pixel is: 3 court pixels (4 for the biggest moments), fewer if the line is long
    let k = L.tier === 'mega' || L.style === 'confetti' ? 4 : 3;
    while (k > 1 && pixelWidth(L.text, true) * this.px(k) > R.width * 0.92) k--;
    const P = this.px(k);
    el.style.setProperty('--bpx', `${P}px`);
    // where it comes from: the athlete who did it (it flies to the top)
    const top = Math.round(Math.max(R.height * 0.1, 124));          // (under the HUD's score bug: src/ui/hud.js)
    let fx = 0, fy = 0;
    if (L.who?.pos) { const h = this.head(L.who, view, 0.5); fx = h.x - R.left - R.width / 2; fy = h.y - R.top - top; }
    el.style.setProperty('--fx', `${fx.toFixed(0)}px`); el.style.setProperty('--fy', `${fy.toFixed(0)}px`);
    el.style.top = `${top}px`;
    const word = document.createElement('div'); word.className = 'co-word';
    const chars = [...L.text.toUpperCase()];
    // letters that are part of a stretched run (SPLAAASH, GREEEEN, NOOOOO) keep moving
    const run = chars.map((c, i) => /[A-Z]/.test(c) && ((chars[i - 1] === c && chars[i - 2] === c) || (chars[i + 1] === c && chars[i - 1] === c) || (chars[i + 1] === c && chars[i + 2] === c)));
    chars.forEach((c, i) => {
      const s = document.createElement('span'); s.className = 'co-l' + (run[i] ? ' co-stretch' : '');
      const b = document.createElement('b'); b.appendChild(pixelEl(c, palFor(L.style, L.side, i), P, { bold: true })); s.appendChild(b);
      // (each letter image carries its own outline: overlap them so the spacing is the font's own)
      if (i < chars.length - 1) s.style.marginRight = `${-2 * P}px`;
      s.style.setProperty('--i', i); s.style.setProperty('--r', ((i * 7919) % 13) / 6.5 - 1);
      word.appendChild(s);
    });
    el.appendChild(word);
    // the combo counter: the same player stringing moments together
    if (L.chain >= 2) { const c = document.createElement('div'); c.className = 'co-chain'; c.appendChild(pixelEl(`X${L.chain}`, PAL.white, this.px(2), { bold: true })); word.appendChild(c); }
    const sub = document.createElement('div'); sub.className = 'co-sub';
    if (L.sub) sub.appendChild(pixelEl(L.sub, L.side === 'you' ? PAL.you : PAL.ai, this.px(1)));
    el.appendChild(sub);
    const chips = document.createElement('div'); chips.className = 'co-chips'; el.appendChild(chips);
    this.chips(L, false);
    // the hit: sound, particles, a flash and a shake in proportion
    const big = L.tier === 'mega';
    this.sting?.(L.sting || 'hype', big ? 1 : 0.75);
    if (big || L.style === 'confetti') { this.flashEl.className = ''; void this.flashEl.offsetWidth; this.flashEl.className = `on side-${L.side}`; }
    this.shake?.(big ? 3.5 : L.style === 'slam' || L.style === 'shake' || L.style === 'stamp' ? 1.5 : 0);
    this.burst(L.style, R.width / 2, top + 5 * P, big ? 1.4 : 1);
    if (big && L.who?.pos) { const h = this.head(L.who, view, -1.5); this.burst(L.style, h.x - R.left, h.y - R.top, 0.6); }
  }
  chips(L, late) {
    const box = this.bannerEl.querySelector('.co-chips'); if (!box) return;
    const have = new Set([...box.children].map((c) => c.dataset.t));
    let k = 0;
    for (const txt of L.chips || []) {
      if (have.has(txt)) continue;
      const c = document.createElement('span'); c.className = 'co-chip'; c.dataset.t = txt;
      c.appendChild(pixelEl(txt, L.side === 'you' ? PAL.you : PAL.ai, this.px(1)));
      c.style.animationDelay = `${late ? k * 0.08 : 0.35 + (box.children.length + k) * 0.09}s`;
      box.appendChild(c); k++;
    }
    if (late && k) this.sting?.('tick', 0.8);
  }
  bump() { const w = this.bannerEl.querySelector('.co-word'); if (!w) return; w.classList.remove('co-bump'); void w.offsetWidth; w.classList.add('co-bump'); }

  // ---------------------------------------------------------------- particles (square pixels)
  burst(style, x, y, k = 1) {
    const P = PARTICLES[style] || { n: 8, cls: 'pt-spark' };
    const n = Math.round(P.n * k), u = this.px(1) * 18;
    for (let i = 0; i < n; i++) {
      const s = document.createElement('i'); s.className = 'pt ' + P.cls;
      const a = (i / n) * Math.PI * 2 + Math.random() * 0.6, sp = (0.5 + Math.random()) * u * (P.cls === 'pt-conf' ? 4.2 : 2.2);
      let dx = Math.cos(a) * sp, dy = Math.sin(a) * sp * 0.7;
      if (P.cls === 'pt-ember' || P.cls === 'pt-green') dy = -Math.abs(dy) - u * 0.8;
      if (P.cls === 'pt-drop' || P.cls === 'pt-dust' || P.cls === 'pt-conf') dy += u * 1.6;
      s.style.cssText = `left:${x.toFixed(0)}px;top:${y.toFixed(0)}px;--dx:${dx.toFixed(0)}px;--dy:${dy.toFixed(0)}px;--d:${(0.7 + Math.random() * 0.6).toFixed(2)}s;--c:${COLORS[i % COLORS.length]}`;
      this.fxEl.appendChild(s);
      setTimeout(() => s.remove(), 1500);
    }
  }

  // ---------------------------------------------------------------- tags over an athlete
  tags(list, view) {
    const live = new Set();
    for (const g of list) {
      live.add(g.id);
      let el = this.tagEls.get(g.id);
      if (!el) {
        el = document.createElement('div'); el.className = `co-tag co-${g.style} side-${g.side}`;
        el.appendChild(pixelEl(g.text, palFor(g.style, g.side), this.px(1), { bold: true }));
        this.tagsEl.appendChild(el); this.tagEls.set(g.id, el);
        this.sting?.(g.sting === 'tick' || !g.sting ? 'tick' : g.sting, 0.45);
      }
      if (!g.who?.pos) continue;
      const h = this.head(g.who, view, 3.6 + g.t * 2.6);
      el.style.transform = `translate(${(h.x - this.rect.left).toFixed(0)}px, ${(h.y - this.rect.top).toFixed(0)}px) translate(-50%, -100%)`;
      el.style.opacity = g.t > g.dur - 0.3 ? Math.max(0, (g.dur - g.t) / 0.3).toFixed(2) : '';
    }
    for (const [id, el] of this.tagEls) if (!live.has(id)) { el.remove(); this.tagEls.delete(id); }
  }

  // ---------------------------------------------------------------- streak badges (pixel icons)
  badges(H, athletes, view) {
    const live = new Set();
    for (const p of athletes) {
      const b = H.badges?.(p); if (!b) continue;
      const parts = []; if (b.hot) parts.push(['fire', b.hot]); if (b.cold) parts.push(['ice', b.cold]); if (b.lock) parts.push(['lock', b.lock]);
      const key = parts.map((x) => x.join('')).join(' ');
      let el = this.badgeEls.get(p);
      if (!key) { if (el) { el.remove(); this.badgeEls.delete(p); } continue; }
      live.add(p);
      if (!el) { el = document.createElement('div'); el.className = 'co-badge'; this.badgesEl.appendChild(el); this.badgeEls.set(p, el); }
      if (el.dataset.k !== key) {
        el.dataset.k = key; el.innerHTML = '';
        for (const [icon, n] of parts) { el.appendChild(pixelEl('', null, this.px(1), { icon })); el.appendChild(pixelEl(String(n), PAL.white, this.px(1))); }
        el.classList.remove('co-badge-pop'); void el.offsetWidth; el.classList.add('co-badge-pop');
        el.classList.toggle('hot', !!b.hot); el.classList.toggle('cold', !!b.cold);
      }
      const h = this.head(p, view, 0.6);
      el.style.transform = `translate(${(h.x - this.rect.left).toFixed(0)}px, ${(h.y - this.rect.top).toFixed(0)}px) translate(-50%, -100%)`;
    }
    for (const [p, el] of this.badgeEls) if (!live.has(p)) { el.remove(); this.badgeEls.delete(p); }
  }
}
