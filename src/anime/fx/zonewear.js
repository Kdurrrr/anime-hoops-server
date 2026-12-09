// fx/zonewear.js - directive 11: a Zone's look follows whoever WEARS it, whatever his Style.
//
// Style and Zone are picked independently (core/style.js zonesFor, layer.setZone). Each Style's fx.js draws its own
// Zones; for the Style's own wearers the Zone look stays inside that Style's aura as it always was. For anyone else
// wearing one of those Zones (JACKPOT in ANIMALISTIC, FLASH in POSTERIZER ...) the owner Style's fx.js keeps a second,
// Zone-only aura on him while the Zone is on, through this helper:
//
//   const zw = zoneWear(anime, { style: 'flash', looks: { 'flash.speedDribble': (p, zone) => profile }, attach })
//   zw.own(p, zid?)          the Zone (default: the one on now) is this Style's and p wears this Style
//   zw.borrowed(p, zid?)     the Zone is this Style's and p wears another Style
//   zw.on(p)                 this Style's Zone p has on now (any wearer), or null
//   zw.aura(p)               the Zone-only aura on a borrowed wearer (made on demand), or null
//   zw.sync()                once a frame (it registers itself on anime.hooks.frame); zw.off() drops every aura
//
//   v3Looks(ids), v2Attach(fx, { observerVisible })   the volume III Zone looks (profiles3 'zone.*') on an fx2 aura
//
// looks[zid](p, zone) -> a profile (classic aura.js or fx2, whatever `attach` takes) or null; the aura is rebuilt when
// the returned profile object changes (JACKPOT's 777 outcomes). attach(p, prof) -> an aura handle (default fx.aura at
// 'active'). Presentation only: it reads p.anime.zone and the layer's styleOf, never writes the sim, never draws from
// a sim RNG stream.
//
// Request 14 s.14 (composition, compose.js): on a borrowed wearer the look is made into a SECONDARY ACCENT
// (accentProfile: no silhouette outline - that is the wearer's own Style's -, fewer and shorter tongues, dimmer light and
// ground, role 'zone' so the composer gives it a share of the budget, at most ZONE_CAP). The wearer's Style aura stays
// the primary look; nothing here replaces it. opts.accent = false keeps the look whole (a lab / a test only).
import { profile3, ZONE_LOOK } from './profiles3.js';
import { accentProfile } from './compose.js';

export const zoneOnOf = (p) => { const z = p && p.anime && p.anime.zone; return z && z.active ? z.id || null : null; };

export function zoneWear(anime, { style, looks = {}, attach = null, level = 'active', name = style, accent = true } = {}) {
  const fx = anime.fx, layer = anime.layer;
  const recs = new Map();                                        // athlete -> { au, prof, zid }
  const att = attach || ((p, prof) => fx.aura(p, prof, level));
  const styleId = (p) => { try { return layer.styleOf?.(p)?.id ?? p?.anime?.style?.id ?? null; } catch { return null; } };
  const mineZ = (zid) => !!zid && Object.prototype.hasOwnProperty.call(looks, zid);
  const on = (p) => { const zid = zoneOnOf(p); return mineZ(zid) ? zid : null; };
  const own = (p, zid = zoneOnOf(p)) => !!p && mineZ(zid) && styleId(p) === style;
  const borrowed = (p, zid = zoneOnOf(p)) => !!p && mineZ(zid) && styleId(p) !== style;
  const drop = (p) => { const r = recs.get(p); if (r) { try { r.au?.detach?.(); } catch { /* */ } recs.delete(p); } };

  function ensure(p) {
    const zid = zoneOnOf(p);
    if (!borrowed(p, zid)) { drop(p); return null; }
    let prof = null;
    try { prof = looks[zid](p, p.anime.zone) || null; } catch (e) { layer.report?.(e, `${name} zone look`); }
    if (!prof) { drop(p); return null; }
    let r = recs.get(p);
    if (r && r.prof === prof && r.au && r.au.alive !== false) return r.au;
    if (r) drop(p);
    let au = null;
    try { au = att(p, accent ? accentProfile(prof) : prof, zid) || null; } catch (e) { layer.report?.(e, `${name} zone aura`); }
    if (!au) return null;
    try { au.setLevel?.(level); } catch { /* */ }
    recs.set(p, { au, prof, zid });
    return au;
  }
  function sync() {
    const all = anime.world?.athletes || [];
    for (const p of all) ensure(p);
    for (const p of [...recs.keys()]) if (!all.includes(p)) drop(p);
  }
  anime.hooks?.frame?.push?.(() => { try { sync(); } catch (e) { layer.report?.(e, `${name} zone wear`); } });
  return {
    recs, own, borrowed, on, sync, ensure,
    aura: (p) => (borrowed(p) ? ensure(p) : null),
    off() { for (const p of [...recs.keys()]) drop(p); },
  };
}

// the volume III Zone looks (profiles3.js 'zone.*': made to be a second aura) for zone ids, and an fx2 attach that plays
// the look's 'on' impacts as v3.aura's setZone does
export const v3Looks = (ids) => Object.fromEntries(ids.map((id) => [id, () => profile3(ZONE_LOOK[id] || id)]));
export function v2Attach(fx, { observerVisible = null, level = 'active' } = {}) {
  return (p, prof) => {
    const v2 = fx && fx.v2;
    const au = v2 ? v2.aura(p, prof, level, observerVisible ? { observerVisible } : {}) : null;
    if (au && prof.impacts && prof.impacts.on && p.pos) v2.play(prof.impacts.on, { x: p.pos.x, y: p.pos.y, z: p.z || 0, dir: p.bodyFacing ?? p.facing ?? 0 }, p, au);
    return au;
  };
}
