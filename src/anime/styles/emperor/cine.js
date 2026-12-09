// EMPEROR cinematics (directive 08 s.5.12; docs/anime/anim.md s.11): KING OF THE COURT on A09's awakening template.
// Page only, presentation only (the sim decides nothing here: the template's commit / resolve are no-ops).
//
// The template's five phases, coloured crimson and patched toward the directive's shape: silence (the court hushes, a
// dark vignette, he stands still), build (the pressure disc grows, manga panels: his face and his hands), peak (the
// eye panel, the heartbeat), release (an impact frame, the title card), return (the camera back, the caption). The
// ultimate "Emperor." uses A09's multiDefenderUltimate template from index.js (the sim drives it there).
import { ID, PALETTE as C, AWAKEN, VISION } from './config.js';

export const STYLE_CARD = { id: ID, title: AWAKEN.name, sub: 'I am absolute.', caption: VISION.caption, col: C.main, dark: C.black, eye: C.scarlet, light: C.white };

export function buildAwakening(anime, me) {
  const T = anime.anim?.templates;
  if (!T?.awakening) return null;
  return T.awakening(STYLE_CARD, {
    silence: { shots: [{ type: 'dim', at: 0, dur: 0.45, k: 0.4 }] },
    build: { shots: [{ type: 'silhouettes', at: 0.25, dur: 0.45, bg: C.burgundy, eyes: C.scarlet }] },
    peak: { shots: [{ type: 'flash', at: 0.55, dur: 0.05, col: C.scarlet }] },
    release: { shots: [{ type: 'title', at: 0.05, dur: 0.45, text: AWAKEN.name, pal: [C.white, C.main], scale: 3 }] },
  }, { who: me, sim: {} });
}

export function installCine(anime) {
  const bus = anime.layer?.bus;
  if (!bus) return null;
  const off = bus.on('awaken:start', (e) => {
    if (e.style?.id !== ID || !e.who) return;
    try {
      const def = buildAwakening(anime, e.who);
      if (def && anime.anim?.play) anime.anim.play(def);
    } catch (err) { anime.layer.report?.(err, 'emperor cine'); }
  });
  return { off, build: (p) => buildAwakening(anime, p) };
}
