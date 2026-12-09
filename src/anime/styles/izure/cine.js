// IZURE's Awakening cinematic: SPEED DEMON (2.3 s = awakening.hold). The live cinematic (live.js, registered under
// 'izure.speedDemon') takes it over and plays it on the real player; this definition keeps the length, the freeze and
// the skip keys, and gives a plain fallback (a dimmed title card in the Style's colours). Presentation only.
import { ID, PALETTE as C, AWAKEN } from './config.js';

export function buildCine(anime, me) {
  const fx = anime.fx;
  const sfx = (name, o = {}) => ({ type: 'call', at: o.at ?? 0, fn: () => fx?.sfx?.(name, null, null, { v: o.v ?? 0.8 }) });
  const shots = [
    { type: 'dim', at: 0, dur: AWAKEN.hold, k: 0.6, col: C.ink },
    { type: 'pose', at: 0.25, name: 'lowBounce', dur: 0.9 },
    sfx('izure.zip', { at: 0.3 }),
    { type: 'flash', at: 1.55, dur: 0.06, col: '#E8F0FF' },
    sfx('izure.crack', { at: 1.55 }),
    { type: 'title', at: 1.6, dur: 0.7, text: AWAKEN.name, pal: ['#ffffff', C.violet], scale: 3 },
  ];
  return { name: AWAKEN.cine, who: me, dur: AWAKEN.hold, freeze: 0, skippable: true, shots };
}

export function installCine(anime) {
  const bus = anime.layer?.bus;
  if (!bus) return null;
  const off = bus.on('awaken:start', (e) => {
    if (e.style?.id !== ID || !e.who || !anime.anim?.playCine) return;
    try { anime.anim.playCine(buildCine(anime, e.who)); } catch (err) { anime.layer.report?.(err, 'izure cine'); }
  });
  return { off, build: (p) => buildCine(anime, p) };
}
