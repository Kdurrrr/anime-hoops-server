// CURSE KING's Awakening cinematic: THE STRONGEST IN HISTORY (2.8 s = awakening.hold). The live cinematic (live.js,
// registered under 'curseking.strongestHistory') takes it over and plays it on the real player; this definition keeps
// the length, the freeze and the skip keys, and gives a plain fallback (a dim title card). Presentation only.
import { ID, PALETTE as C, AWAKEN } from './config.js';

export function buildCine(anime, me) {
  const fx = anime.fx;
  const sfx = (name, o = {}) => ({ type: 'call', at: o.at ?? 0, fn: () => fx?.sfx?.(name, null, null, { v: o.v ?? 0.8 }) });
  const shots = [
    { type: 'dim', at: 0, dur: AWAKEN.hold, k: 0.55, col: C.black },
    { type: 'pose', at: 0.2, name: 'lowStance', dur: 1.2 },
    sfx('curseking.shrine', { at: 0.1 }),
    sfx('curseking.cut', { at: 1.2 }),
    sfx('curseking.cleave', { at: 1.9 }),
    { type: 'title', at: 0.9, dur: 0.8, text: AWAKEN.name, pal: ['#ffffff', C.main], scale: 2 },
  ];
  return { name: AWAKEN.cine, who: me, dur: AWAKEN.hold, freeze: 0, skippable: true, shots };
}

export function installCine(anime) {
  const bus = anime.layer?.bus;
  if (!bus) return null;
  const off = bus.on('awaken:start', (e) => {
    if (e.style?.id !== ID || !e.who || !anime.anim?.playCine) return;
    try { anime.anim.playCine(buildCine(anime, e.who)); } catch (err) { anime.layer.report?.(err, 'curseking cine'); }
  });
  return { off, build: (p) => buildCine(anime, p) };
}
