// The made-shot wave (lead; the user's request 2026-12-05; docs/anime/play-shotwave.md). A made mid-range shot or
// three sends a wind wave out from the floor under the rim (the swish) and a gust out from the shooter (his aura);
// opponents in reach are blown back. The authoritative, deterministic gameplay side: no drawing, no sound (fx/shot
// builds the lightning bolt and the rings from the event).
//
// When: the frame a jump shot is judged made - shoot.js's SHOOT_EV.SCORED (claimed once per rec) for a rec that is
// not a dunk or a layup, released from parity shotwave.minDist or farther. The ball is dead from that frame (the
// score), so nobody loses a live play to it; the restart puts everyone back in formation.
//
// What: classify() gives the class - 'mid' (2 points from past the close band), 'three', 'deep' (a three from
// shotwave.deepDist) - one class bigger at the buzzer, and an intensity (fadeaway, Zone, Awakening, buzzer). The
// knockback is the dunk's: play.impacts.resolve() with this module's radius and top tier, then play.ragdoll.hit().
// The rim wave is resolved first; the gust then skips anyone the rim wave already took.
//
//   install(play) -> play.shotwaves
//     recent() -> [wave]            the waves of the last parity shotwave.life seconds (late joiners)
//     classify(rec, who) -> { cls, pts, D, intensity, clutch, fade, zone, awakened, style } | null
//     log (every wave this game), count
// Event SHOTWAVE_EV 'play:shot.impact':
//   { id, t, tick, who, hoop, cls: 'mid' | 'three' | 'deep', pts, D, kind, intensity, clutch, style, seed,
//     from: { x, y } (the release), dir (release -> rim, unit),
//     rim:  { pos, radius, affected: [{ who, tier, dir, dist, to, dur, from }] },
//     aura: { pos, radius, affected: [...] } }
import { P } from '../parity/index.js';
import { norm } from './contracts.js';
import { SHOOT_EV, rimOf } from './shoot.js';

export const SHOTWAVE_EV = 'play:shot.impact';
export const WAVE_CLASSES = Object.freeze(['mid', 'three', 'deep']);
const EPS = 1e-9;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const SKIP = new Set(['dunk', 'layup']);

export function install(play) {
  const layer = play.layer;
  const now = () => play.now();
  const log = [];
  let seq = 0;
  const seen = new WeakSet();

  function classify(rec, who) {
    if (!rec || SKIP.has(rec.anime)) return null;
    const hoop = rec.hoop, c = hoop ? rimOf(hoop) : null;
    const from = rec.play?.at || rec.from || null;
    const D = from && c ? Math.hypot(c.x - from.x, c.y - from.y) : rec.D ?? 0;
    if (D < P('shotwave.minDist') - EPS) return null;
    const pts = rec.pts ?? 2;
    let k = pts >= 3 ? (D >= P('shotwave.deepDist') - EPS ? 2 : 1) : 0;
    // the buzzer: one class bigger
    const m = play.match?.current?.() ?? null, C = P('shotwave.clutch');
    // (by this frame the match may already have moved on from 'live' / 'ending': the clock itself says it)
    const clutch = !!m && m.rules?.clock > 0 && !m.sudden && m.clock <= C.window + EPS;
    if (clutch) k = Math.min(WAVE_CLASSES.length - 1, k + C.up);
    const cls = WAVE_CLASSES[k], A = who?.anime, B = P('shotwave.bonus');
    const fade = !!rec.play?.fade || rec.anime === 'fade', zone = !!A?.zone?.active, awakened = !!A?.awaken?.active;
    const i = P('shotwave.class')[cls].i + (fade ? B.fade : 0) + (zone ? B.zone : 0) + (awakened ? B.awaken : 0) + (clutch ? B.clutch : 0);
    return { cls, pts, D: +D.toFixed(2), intensity: +clamp(i, 0, 1).toFixed(4), clutch, fade, zone, awakened, style: layer.styleOf?.(who)?.id ?? null };
  }

  function onScored(e) {
    const rec = e?.rec;
    if (play.disposed || !rec || seen.has(rec) || !P('shotwave.on') || !play.impacts || !play.ragdoll) return;
    seen.add(rec);
    const who = e.who || rec.by || null, hoop = rec.hoop || (who ? play.attackHoop(who) : null);
    if (!who || !hoop) return;
    const cl = classify(rec, who);
    if (!cl) return;
    const S = P('shotwave.class')[cl.cls], FR = P('shotwave.friendly');
    const c = rimOf(hoop), rimPos = { x: c.x, y: c.y }, auraPos = { x: who.pos.x, y: who.pos.y };
    const from = rec.play?.at || rec.from || auraPos;
    let dir = norm(c.x - from.x, c.y - from.y);
    if (!dir.x && !dir.y) dir = { x: hoop.dir || 1, y: 0 };
    const seed = Math.floor(play.rng(who, 'shot.impact').next() * 4294967296) >>> 0;
    const id = ++seq, cls = { tier: 'ordinary', intensity: cl.intensity };
    const strike = (pos, spec, salt, d, taken) => {
      const out = [];
      for (const a of play.impacts.resolve(who, pos, cls, { dir: d, seed: (seed ^ salt) >>> 0, spec, friendly: FR })) {
        if (taken.has(a.who)) continue;
        const r = play.ragdoll.hit(a.who, { by: who, tier: a.tier, dir: a.dir, to: a.to, dur: a.dur, seed: a.seed, cosmetic: a.cosmetic, impact: `shot:${id}`, quiet: true });
        if (r.ok) { taken.add(a.who); out.push({ who: a.who, tier: a.tier, dir: a.dir, dist: a.dist, to: a.to, dur: a.dur, from: a.from }); }
      }
      return out;
    };
    const taken = new Set();
    // the rim wave first (away from the rim), then the gust around the shooter (away from him) for whoever is left
    const rimHit = strike(rimPos, S.rim, 0, { x: -dir.x, y: -dir.y }, taken);
    const auraHit = strike(auraPos, S.aura, 0x51ed, dir, taken);
    const t = now();
    const ev = {
      id, t, tick: Math.floor(t * 60 + 1e-6), who, hoop, cls: cl.cls, pts: cl.pts, D: cl.D, kind: rec.anime || 'jump', intensity: cl.intensity, clutch: cl.clutch,
      fade: cl.fade, zone: cl.zone, awakened: cl.awakened, style: cl.style, seed,
      from: { x: from.x, y: from.y }, dir: { x: +dir.x.toFixed(5), y: +dir.y.toFixed(5) },
      rim: { pos: rimPos, radius: S.rim.radius, affected: rimHit }, aura: { pos: auraPos, radius: S.aura.radius, affected: auraHit },
    };
    log.push(ev); if (log.length > 256) log.shift();
    play.emit(SHOTWAVE_EV, ev);
    for (const a of rimHit) play.ragdoll.announce(a.who);
    for (const a of auraHit) play.ragdoll.announce(a.who);
  }
  const off = play.bus.on(SHOOT_EV.SCORED, onScored);

  return {
    recent() { const life = P('shotwave.life'), t = now(); return log.filter((e) => t - e.t <= life + EPS && t >= e.t - EPS); },
    classify, log,
    get count() { return seq; },
    reset() { log.length = 0; seq = 0; },
    dispose() { off(); },
  };
}
