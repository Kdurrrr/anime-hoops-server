// PHANTOM cinematics (directive 08 §8.7, §8.8; docs/anime/anim.md §11): VANISHING POINT and the Oop's presentation, on
// A09's timeline director (anime.anim). Page only, presentation only.
//
// VANISHING POINT (~3.3 s, config AWAKEN.cine, inside the directive's 2.5-3.8 s): the opposite of Giant - quiet. The
// awakening template's four held phases, patched: silence (the court hushes, saturation drops, a pale mist starts),
// build (layered mist spreads, faint silhouettes, the bounce sounds), peak (he fades into the mist, an afterimage
// dissolves in cyan ribbons), release (a compact white-blue flash, his silhouette, the title), then the return. The
// mist is A08's layered noise field (fx2 impact 'vanishingPoint': broad layer + local layer, reduced-effects aware).
// The Oop: A09's oop template with every LOGIC event removed (path / place / ball / commit / resolve / score): the sim
// (index.js) moves the bodies and the ball, the timeline only frames it, so nothing is driven twice.
import { ID, PALETTE as C, AWAKEN } from './config.js';

const LOGIC = new Set(['commit', 'resolve', 'score', 'ask', 'ball', 'path', 'place']);
export const presentOnly = (def) => (def && def.events ? { ...def, ball: false, sim: {}, events: def.events.filter((e) => !LOGIC.has(e.type)) } : def);

export const STYLE_CARD = { id: ID, title: AWAKEN.name, caption: 'YOU NEVER SAW ME.', col: C.main, dark: '#0c1a2a', eye: C.white, light: C.ice };

export function buildAwakening(anime, me) {
  const T = anime.anim?.templates;
  if (!T?.awakening) return null;
  const k = AWAKEN.cine / 3.2;            // the template's default holds sum to ~2.35 s + 0.85 return
  return T.awakening(STYLE_CARD, {
    silence: { dur: 0.5 * k, shots: [{ type: 'dim', at: 0, dur: 0.5 * k, k: 0.35 }, { type: 'focus', on: 'self', at: 0, dur: 0.5 * k, ease: 0.3 }] },
    build: { dur: 0.8 * k, shots: [{ type: 'silhouettes', at: 0.2, dur: 0.6 * k, bg: C.deep, eyes: C.white }] },
    peak: { dur: 0.7 * k, shots: [{ type: 'panel', kind: 'eye', at: 0.1, dur: 0.5 * k, tint: [0.4, 1], col: C.main }] },
    release: { dur: 0.5 * k, shots: [{ type: 'flash', at: 0, dur: 0.05, col: C.white }, { type: 'title', at: 0.05, dur: 0.45 * k, text: AWAKEN.name, pal: ['#ffffff', C.main], scale: 3 }] },
  }, { who: me, sim: {} });
}

export function installCine(anime) {
  const bus = anime.layer?.bus;
  if (!bus) return null;
  const v2 = () => anime.fx?.v2;
  const sfx = (name, p, o) => { try { anime.fx?.sfx?.(name, p.pos.x, p.pos.y, o); } catch { /* */ } };
  const offA = bus.on('awaken:start', (e) => {
    if (e.style?.id !== ID || !e.who) return;
    const p = e.who;
    try {
      const def = buildAwakening(anime, p);
      if (def && anime.anim?.play) anime.anim.play(def);
      if (anime.live?.owns?.(ID)) return;                         // (the live cinematic brings its own picture and sound)
      v2()?.impact('phantom', 'vanishingPoint', { x: p.pos.x, y: p.pos.y, z: 0 }, p);
      // the sound bed: wind, distant bounces, the crystal cluster, the swell (real time: the hold freezes the sim)
      sfx('phantom.wind', p, { v: 0.7, dur: 1.4 });
      [0.55, 0.85, 1.1, 1.3].forEach((t, i) => setTimeout(() => sfx('phantom.bounce', p, { v: 0.5 - i * 0.08 }), t * 1000));
      setTimeout(() => sfx('phantom.crystal', p, { v: 0.6 }), 1300);
      setTimeout(() => sfx('phantom.swell', p, { v: 0.7 }), 1900);
    } catch (err) { anime.layer.report?.(err, 'phantom cine'); }
  });
  const offO = bus.on('phantom:oop', (e) => {
    if (e.stage !== 'call' || !e.who || !anime.anim?.templates?.oop || !anime.anim?.play) return;
    const h = anime.layer.engine.attackHoop(e.who);
    try {
      const def = anime.anim.templates.oop({ passer: e.who, receiver: e.mate || null, hoop: h, solo: e.mate ? undefined : 'self', style: { ...STYLE_CARD, title: 'PHANTOM OOP' }, openHold: 0.4 });
      if (def && def.events) anime.anim.play(presentOnly(def));
    } catch (err) { anime.layer.report?.(err, 'phantom oop cine'); }
  });
  return { off: () => { offA(); offO(); }, build: (p) => buildAwakening(anime, p) };
}
