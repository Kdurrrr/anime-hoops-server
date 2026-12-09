// COPYCAT cinematics (directive 08 s.6.8, s.6.10; docs/anime/copycat.md "Presentation"), on A09's timeline director
// (anime.anim). Page only, presentation only.
//
// PERFECT COPY (3.2 s, config AWAKEN.cine): the awakening template's held phases, patched gold - silence (the court
// dims, a frame closes on him), build (mirrored silhouettes, gold speed lines), peak (the gold eye), release (a gold
// flash, the shatter, the title), then the return with the awakened aura on.
// Copy Chain's cinematic is the multiDefenderUltimate template index.js plays through the sim; its cues
// (copycat.ult.*) and the awakening's (copycat.awaken.*) reach Copycat's fx / sfx here: the director has one fx and
// one sfx hook, so this chains them (a copycat.* cue is ours, anything else goes to whoever held the hook before).
import { ID, PALETTE as C, AWAKEN } from './config.js';
import { CUE_SFX } from './sfx.js';

export const STYLE_CARD = { id: ID, title: AWAKEN.name, caption: 'NOTHING I HAVEN\'T SEEN.', col: C.main, dark: C.dark, eye: C.white, light: C.pale };

export function buildAwakening(anime, me) {
  const T = anime.anim?.templates;
  if (!T?.awakening) return null;
  const k = AWAKEN.cine / 3.2;
  return T.awakening(STYLE_CARD, {
    silence: { dur: 0.45 * k, shots: [{ type: 'dim', at: 0, dur: 0.45 * k, k: 0.4 }] },
    build: { dur: 0.7 * k, shots: [{ type: 'silhouettes', at: 0.1, dur: 0.6 * k, bg: C.amber, eyes: C.white }, { type: 'speedlines', at: 0, dur: 0.7 * k, center: 'self', col: C.main, n: 22, inner: 0.35 }] },
    peak: { dur: 0.7 * k, shots: [{ type: 'panel', kind: 'eye', at: 0.05, dur: 0.6 * k, tint: [0.4, 1], col: C.main }] },
    release: { dur: 0.5 * k, shots: [{ type: 'flash', at: 0, dur: 0.05, col: C.pale }, { type: 'title', at: 0.05, dur: 0.45 * k, text: AWAKEN.name, pal: ['#ffffff', C.main], scale: 3 }] },
  }, { who: me, sim: {} });
}

export function installCine(anime) {
  const bus = anime.layer?.bus;
  if (!bus) return null;
  const fx = anime.fx, v2 = () => fx?.v2;
  const sfx = (name, p, o) => { try { fx?.sfx?.(name, p?.pos?.x ?? null, p?.pos?.y ?? null, o); } catch { /* (no audio) */ } };
  // the director's cue hooks, chained (configured only through its own configure)
  const hook = () => {
    const D = anime.anim?.director;
    if (!D || D.__copycat) return;
    const prevFx = D.fx, prevSfx = D.sfx;
    const whoOf = (pl) => (Array.isArray(pl?.who) ? pl.who[0] : pl?.who) || pl?.cast?.self || null;
    D.configure({
      fx: (name, pl) => {
        if (!String(name).startsWith(`${ID}.`)) return prevFx?.(name, pl);
        const p = whoOf(pl), V = v2();
        if (!p?.pos || !V) return;
        const at = { x: p.pos.x, y: p.pos.y, z: p.z || 0, dir: p.bodyFacing ?? p.facing ?? 0 };
        if (name === `${ID}.awaken.release`) V.impact('copycatAwake', 'awaken', at, p);
        else if (name === `${ID}.ult.beat` && pl.victim?.pos) V.play([{ v: 'copycat.mirror', n: 6, z: 1.2 }], { x: pl.victim.pos.x, y: pl.victim.pos.y, z: 0 }, pl.victim);
        else if (name === `${ID}.ult.score`) V.play([{ v: 'copycat.ring', scale: 2 }, { v: 'copycat.mirror', n: 12, z: 2 }], at, p);
        else V.play([{ v: 'copycat.mote', n: 4, z: 1 }, { v: 'copycat.ring', scale: 0.7 }], at, p);
      },
      sfx: (name, pl) => {
        if (!String(name).startsWith(`${ID}.`)) return prevSfx?.(name, pl);
        const c = CUE_SFX[name];
        if (c) sfx(c[0], whoOf(pl), { v: c[1] });
      },
    });
    D.__copycat = true;
  };
  hook();          // (and again on first use: anime.anim may be installed after the Styles)
  const offC = bus.on('copycat:chain', (e) => { if (e.stage === 'start') hook(); });
  const offA = bus.on('awaken:start', (e) => {
    if (e.style?.id !== ID || !e.who) return;
    hook();
    try { const def = buildAwakening(anime, e.who); if (def && anime.anim?.play) anime.anim.play(def); } catch (err) { anime.layer.report?.(err, 'copycat cine'); }
  });
  return { off: () => { offA(); offC(); }, build: (p) => buildAwakening(anime, p) };
}
