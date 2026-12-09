// SCARY MONSTER cinematics: the Awakening SCARY MONSTERS is the live cinematic (live.js, registered by index.js): this
// file starts it on the sim's own 'awaken:start' (the room holds AWAKEN.hold seconds for it; a late joiner is picked up
// by live/index.js autoJoin). Page only, presentation only: nothing here moves a body, a ball or a score. With the live
// layer off, the sounds stand in.
import { ID } from './config.js';

export function installCine(anime) {
  const bus = anime.layer?.bus;
  if (!bus) return null;
  const sfx = (name, p, o) => { try { anime.fx?.sfx?.(name, p?.pos?.x ?? null, p?.pos?.y ?? null, o); } catch { /* (no audio) */ } };
  const offs = [];
  offs.push(bus.on('awaken:start', (e) => {
    if (e.style?.id !== ID || !e.who) return;
    try {
      if (anime.live?.owns?.(ID)) { anime.live.play(ID, e.who, { kind: 'awaken' }); return; }
      sfx('scarymonster.growl', e.who, { v: 0.8 });
      sfx('scarymonster.burst', e.who, { v: 0.8 });
    } catch (err) { anime.layer.report?.(err, 'scarymonster awaken cine'); }
  }));
  return { off: () => { for (const o of offs) o(); } };
}
