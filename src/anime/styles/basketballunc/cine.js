// BASKETBALL UNC's Awakening cinematic: OLD-SCHOOL BASKETBALL (2.6 s = awakening.hold). The live cinematic (live.js,
// registered under 'basketballunc.oldSchool') takes it over and plays it on the real player; this definition keeps the
// length, the freeze and the skip keys, and gives a plain fallback (a warm dimmed title card). Presentation only.
import { ID, PALETTE as C, AWAKEN } from './config.js';

export function buildCine(anime, me) {
  const fx = anime.fx;
  const sfx = (name, o = {}) => ({ type: 'call', at: o.at ?? 0, fn: () => fx?.sfx?.(name, null, null, { v: o.v ?? 0.8 }) });
  const shots = [
    { type: 'dim', at: 0, dur: AWAKEN.hold, k: 0.45, col: C.brown },
    { type: 'pose', at: 0.2, name: 'lowBounce', dur: 1.1 },
    sfx('basketballunc.knock', { at: 0.6 }),
    sfx('basketballunc.slam', { at: 1.7 }),
    { type: 'title', at: 1.85, dur: 0.75, text: AWAKEN.name, pal: ['#ffffff', C.main], scale: 2 },
  ];
  return { name: AWAKEN.cine, who: me, dur: AWAKEN.hold, freeze: 0, skippable: true, shots };
}

export function installCine(anime) {
  const bus = anime.layer?.bus;
  if (!bus) return null;
  const off = bus.on('awaken:start', (e) => {
    if (e.style?.id !== ID || !e.who || !anime.anim?.playCine) return;
    try { anime.anim.playCine(buildCine(anime, e.who)); } catch (err) { anime.layer.report?.(err, 'basketballunc cine'); }
  });
  return { off, build: (p) => buildCine(anime, p) };
}
