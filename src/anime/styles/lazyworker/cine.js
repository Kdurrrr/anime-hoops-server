// LAZY WORKER cinematics (docs/anime/lazyworker.md): EMPLOYEE OF THE MONTH is a live cinematic with the real player (live.js,
// registered as 'lazyworker.employeeOfTheMonth' from index.js); this asks the page's director to play it when the Awakening starts. The live
// layer intercepts the name and plays the script on the athlete himself; nothing here moves a body or the ball.
import { ID, AWAKEN } from './config.js';

export function buildCine(anime, me) {
  return { name: AWAKEN.cine, who: me, dur: AWAKEN.hold, freeze: 0, skippable: true, shots: [] };
}
export function installCine(anime) {
  const bus = anime.layer?.bus;
  if (!bus) return null;
  const off = bus.on('awaken:start', (e) => {
    if (e.style?.id !== ID || !e.who || !anime.anim?.playCine) return;
    try { anime.anim.playCine(buildCine(anime, e.who)); } catch (err) { anime.layer.report?.(err, 'lazyworker cine'); }
  });
  return { off, build: (p) => buildCine(anime, p) };
}
