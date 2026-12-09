// CHUCK's Awakening cinematic: THE WORST EGOIST (3.4 s = awakening.hold; the room holds every client on it). The live
// cinematic (live.js, registered under 'chuck.worstEgoist') takes it over and plays it on the real player; this
// definition keeps the length, the freeze and the skip keys, and gives a plain fallback (a dimmed title card in the
// Style's colours) for a page where the live layer is off. Presentation only.
import { ID, PALETTE as C, AWAKEN } from './config.js';

export function buildCine(anime, me) {
  const fx = anime.fx;
  const sfx = (name, o = {}) => ({ type: 'call', at: o.at ?? 0, fn: () => fx?.sfx?.(name, null, null, { v: o.v ?? 0.8 }) });
  const shots = [
    { type: 'dim', at: 0, dur: AWAKEN.hold, k: 0.6, col: C.ink },
    { type: 'pose', at: 0.4, name: 'handsUpWide', dur: 1.2 },
    { type: 'pose', at: 1.8, name: 'gatherPower', dur: 0.5 },
    sfx('chuck.ignite', { at: 1.5 }),
    { type: 'flash', at: 1.95, dur: 0.08, col: '#FFE7B0' },
    { type: 'title', at: 2.3, dur: 0.8, text: AWAKEN.name, pal: ['#ffffff', C.main], scale: 3 },
    sfx('chuck.title', { at: 2.3 }),
  ];
  return { name: AWAKEN.cine, who: me, dur: AWAKEN.hold, freeze: 0, skippable: true, shots };
}

export function installCine(anime) {
  const bus = anime.layer?.bus;
  if (!bus) return null;
  const off = bus.on('awaken:start', (e) => {
    if (e.style?.id !== ID || !e.who || !anime.anim?.playCine) return;
    try { anime.anim.playCine(buildCine(anime, e.who)); } catch (err) { anime.layer.report?.(err, 'chuck cine'); }
  });
  return { off, build: (p) => buildCine(anime, p) };
}
