// THIEF cinematics (directive 10 §9.9, §9.12; docs/anime/anim.md §13): USURPATION and It's Mine, on A09's vol III
// templates through anime.anim.cineSync() (the page's presenting director, never the room's). Page only, presentation
// only: the defs are presentation timelines (no body, ball or score is moved by them); the sim (index.js) runs both
// moves and publishes their beats as 'awaken:start' / 'thief:itsMine' events, which this file only frames.
//
// USURPATION (3.3 s, the room's AWAKEN_HOLD for 'thief.usurpation'): hush, the other Styles' symbol fragments drifting,
// fracturing, collapsing into Thief (violet), the impact, the return (A09's scene: anim/hd/scenes3.js).
// It's Mine (1.9 s, no hold: play goes on): observation, blackout, appearance, theft (the gate opens on the sim's
// 'theft' beat), reveal. A late joiner starts it part-way (startAt from the sim's start tick).
import { ID, PALETTE as C } from './config.js';

const HZ = 60;
export function installCine(anime) {
  const bus = anime.layer?.bus, A = anime.anim;
  if (!bus || !A?.templates3 || !A.cineSync) return null;
  const T = A.templates3, sync = A.cineSync();
  const sfx = (name, p, o) => { try { anime.fx?.sfx?.(name, p?.pos?.x ?? null, p?.pos?.y ?? null, o); } catch { /* (no audio) */ } };
  const later = (s, fn) => setTimeout(fn, s * 1000);
  const offs = [];
  // the Awakening: one hold, keyed on the sim's own start (an athlete key + the tick)
  offs.push(bus.on('awaken:start', (e) => {
    if (e.style?.id !== ID || !e.who) return;
    const p = e.who, key = `${ID}.awaken:${p.anime?.key ?? p.name}:${Math.round((e.t ?? 0) * HZ)}`;
    try {
      const def = T.awakening3('thief', p, { eventId: key });
      if (def && def.ok !== false) sync.play(key, def);
      if (anime.live?.owns?.(ID)) return;                         // (the live cinematic brings its own sound)
      sfx('thief.hush', p, { v: 0.7, dur: 1.1 });
      [0.55, 0.8, 1.05, 1.25].forEach((t, i) => later(t, () => sfx('thief.crack', p, { v: 0.5 - i * 0.06 })));
      later(1.75, () => sfx('thief.collapse', p, { v: 0.8 }));
    } catch (err) { anime.layer.report?.(err, 'thief usurpation cine'); }
  }));
  // It's Mine: the template on the sim's beats
  offs.push(bus.on('thief:itsMine', (e) => {
    try {
      if (e.stage === 'observe' && e.victim && e.who) {
        const now = Math.round((anime.layer.now?.() ?? 0) * HZ);
        const def = T.itsMine({ by: e.who, victim: e.victim, moveCol: C.violet, eventId: e.id, startAt: Math.max(0, (now - (e.tick ?? now)) / HZ) });
        if (def && def.ok !== false) sync.play(e.id, def);
        sfx('thief.whisper', e.who, { v: 0.6 });
      } else if (e.stage === 'blackout') sfx('thief.cut', e.who, { v: 0.6 });
      else if (e.stage === 'appear') { sync.phase(e.id, 'appearance'); sfx('thief.appear', e.who, { v: 0.7 }); }
      else if (e.stage === 'theft') { sync.open(e.id, 'theft'); sfx('thief.snatch', e.who, { v: 0.9 }); }
      else if (e.stage === 'cancel') sync.cancel(e.id, e.reason || 'cancelled');
    } catch (err) { anime.layer.report?.(err, 'thief itsMine cine'); }
  }));
  return { off: () => { for (const o of offs) o(); sync.clear('uninstall'); } };
}
