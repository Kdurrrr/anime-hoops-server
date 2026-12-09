// PHANTOM presentation: the fx2 'phantom' aura (A08, docs/anime/fx.md §15.7: soft dither, very low alpha, restrained
// K^2.4, no ground ring, a thread trail) and each ability's choreography (directive 08 §8.2-8.10). Presentation only:
// it listens to the layer's bus and draws through src/anime/fx; nothing here is read by the sim, the AI or the rules.
//
// It must never give a hidden Phantom away (directive §8.3): every aura asks observerVisible(p) (core/visibility.js,
// the page's viewer), so a hidden Phantom emits and draws nothing for an opponent viewer; reactions are only called
// AFTER the sim has revealed him (fx.md §15.9); sounds are only played where the viewer can see him; world-space
// effects only ever mark where he WAS seen (the vanish puff, the Drive's false silhouette).
import { ID, PALETTE as C } from './config.js';
import { zoneWear } from '../../fx/zonewear.js';

export function installFx(anime) {
  const fx = anime.fx, layer = anime.layer, v2 = fx?.v2;
  if (!fx || !layer) return null;
  const Vis = layer.visibility;
  const seen = (p) => !p || !Vis ? true : Vis.view(p) > 0.01;
  const isPhantom = (p) => layer.styleOf?.(p)?.id === ID;
  const pt = (p, z = 0) => ({ x: p.pos.x, y: p.pos.y, z: (p.z || 0) + z, dir: p.bodyFacing ?? p.facing ?? 0 });
  const sfx = (name, p, o = {}) => { if (p && !seen(p)) return; try { fx.sfx?.(name, p?.pos.x ?? null, p?.pos.y ?? null, o); } catch { /* (no audio) */ } };
  const recs = new Map();     // athlete -> { au, runs }
  // DIME / SHADOW follow their wearer (directive 11): a PHANTOM's own aura glows with them; anyone else gets a Zone-only
  // aura (Phantom's thin cyan rim and the motes at the hands; SHADOW adds the mist), never the whole Phantom look
  const zprof = (shadow) => {
    const P = v2?.profile?.('phantom');
    if (!P) return null;
    return { ...P, id: shadow ? 'phantom.zone.shadow' : 'phantom.zone.dime', trail: null, impacts: {}, react: { reappear: P.react.reappear },
      comps: [{ type: 'emit', def: 'phantom.mote', rate: [1, 4], at: 'hands', clock: 'fast' }, ...(shadow ? [{ type: 'emit', def: 'phantom.mist', rate: [0.5, 3], at: 'body', clock: 'med' }] : [])] };
  };
  const ZP = { 'phantom.dime': null, 'phantom.shadow': null };
  const look = (zid) => () => (ZP[zid] ||= zprof(zid === 'phantom.shadow'));
  const zw = zoneWear(anime, { style: ID, name: 'phantom', looks: { 'phantom.dime': look('phantom.dime'), 'phantom.shadow': look('phantom.shadow') },
    attach: (p, prof) => v2?.aura(p, prof, 'active', { observerVisible: (q) => seen(q) }) || null });

  // (q14) aura family ATMOSPHERIC low mist + SPATIAL refract on the fx2 'phantom' base: a thin ice-blue mist lying at
  // his ankles and trailing his motion, and a faint ring where the floor bends round him (refract, no seams to speak of).
  // No ghost copies (those are the Ghost's and the Eclipse's), no light pool. observerVisible still hides it all.
  const famOf = (id) => {
    const b = v2?.profile?.(id);
    if (!b) return id;
    return {
      ...b, id: `${id}.q14`,
      family: [
        { type: 'atmospheric', mist: { n: [7, 11], r: [1.0, 1.6], spread: 1.4, col: '#a8e4f4', density: [0.45, 0.65], drift: 0.7, life: [1.2, 2.0], h: 0.15 }, smoke: null, light: null, ghost: null, front: 0.3 },
        { type: 'spatial', seams: [0, 1], seamLen: [0.8, 1.2], curve: 0.6, life: [1.0, 1.6], r: 1.2, h: [0.02, 0.1], open: 0, refract: 2, refractR: 0.7, layers: [1, 1], sides: 0, spin: 0.05, fill: 0.04, compress: 0.4, cols: ['#e8fbff', '#0a2430', '#9ef0ff'], front: 0.4 },
      ],
      states: { idle: 0.3, walk: 0.45, sprint: 0.7, dribble: 0.5, ability: 1, awakened: 0.3 },
    };
  };
  let PROF = null;
  function sync() {
    if (!PROF && v2) PROF = famOf('phantom');
    for (const p of anime.world.athletes) {
      let r = recs.get(p);
      if (!isPhantom(p)) { if (r) { r.au?.detach?.(); recs.delete(p); } continue; }
      if (!r) { r = { au: null, runs: new Set() }; recs.set(p, r); }
      if (v2 && (!r.au || r.au.alive === false)) r.au = v2.aura(p, PROF || 'phantom', 'hint', { observerVisible: (q) => seen(q) });
      const st = p.anime, lv = st?.awaken?.active ? 'awakened' : st?.zone?.active || r.runs.size ? 'active' : 'hint';
      r.au?.setLevel?.(lv);
    }
    for (const [p, r] of recs) if (!anime.world.athletes.includes(p)) { r.au?.detach?.(); recs.delete(p); }
  }
  anime.hooks.frame.push(() => { try { sync(); } catch (e) { layer.report?.(e, 'phantom fx sync'); } });

  const bus = layer.bus;
  const on = (type, fn) => bus.on(type, (e) => { try { fn(e); } catch (err) { layer.report?.(err, `phantom fx ${type}`); } });
  const react = (p, name, at) => { if (seen(p)) recs.get(p)?.au?.react?.(name, at); };
  const impact = (name, at, who) => { try { v2?.impact('phantom', name, at, who); } catch { /* (no fx2) */ } };

  on('ability:start', (e) => { if (e.ab?.id?.startsWith('phantom.') && e.who && recs.has(e.who)) recs.get(e.who).runs.add(e.run || e.ab.id); });
  on('ability:end', (e) => { if (e.who && recs.has(e.who)) recs.get(e.who).runs.delete(e.run || e.ab?.id); });

  // ------------------------------------------------------------ Phantom First: a soft ring, mist, gone; the reappearance
  on('phantom:first', (e) => {
    const p = e.who;
    if (e.stage === 'fade') {
      // (still translucent for everyone: the last visible outline collapses where he stood)
      react(p, 'vanish', pt(p));
      v2?.burst?.('phantom.ring', e.at.x, e.at.y, 0, { n: 1, d: v2.D?.(p) });
      sfx('phantom.vanish', p, { v: 0.7 });
    } else if (e.stage === 'reappear') {
      // the sim revealed him before this event (index.js firstContact): visible again, then the reaction
      react(p, 'reappear', pt(p));
      if (e.to) { const q = e.to; impact('pass', { x: p.pos.x, y: p.pos.y, z: 0, dir: Math.atan2(q.pos.y - p.pos.y, q.pos.x - p.pos.x), tx: q.pos.x, ty: q.pos.y, tz: 4 }, p); }
      sfx('phantom.reappear', p, { v: 0.6 }); sfx('phantom.touch', p, { v: 0.8 });
    }
  });

  // ------------------------------------------------------------ Phantom Drive: the false silhouette stays, he reappears past
  on('phantom:drive', (e) => {
    const p = e.who;
    if (e.stage === 'feint') {
      fx.afterimage?.(p, C.ice, { life: 0.5, alpha: 0.5 });               // the false silhouette at the start
      v2?.burst?.('phantom.mist', e.from.x, e.from.y, 1, { n: 4, d: v2.D?.(p) });
      sfx('phantom.feint', p, { v: 0.6 });
    } else if (e.stage === 'reappear') {
      react(p, 'reappear', pt(p));
      sfx('phantom.reappear', p, { v: 0.5 });
    }
  });

  // ------------------------------------------------------------ Bullet Pass: converging air rings, the crack, a thin trail
  const trails = new Set();
  on('phantom:bullet', (e) => {
    const p = e.who;
    if (e.stage === 'flip') {
      v2?.burst?.('phantom.ringAir', p.pos.x, p.pos.y, 2.2, { n: 2, d: v2.D?.(p) });
      v2?.burst?.('phantom.shard', p.pos.x, p.pos.y, 2.2, { n: 6, d: v2.D?.(p) });
      sfx('phantom.charge', p, { v: 0.7 });
    } else if (e.stage === 'release') {
      const q = e.to;
      if (q) impact('pass', { x: p.pos.x, y: p.pos.y, z: 0, dir: Math.atan2(q.pos.y - p.pos.y, q.pos.x - p.pos.x), tx: q.pos.x, ty: q.pos.y, tz: 4 }, p);
      if (e.ball && v2?.trail) { const tr = v2.trail(e.ball, v2.profile('phantom').passTrail); trails.add(tr); setTimeout(() => { tr?.stop?.(); trails.delete(tr); }, 900); }
      sfx('phantom.bullet', p, { v: 0.9 });
    }
  });
  on('play:pass.catch', (e) => { if (trails.size) { for (const tr of trails) tr?.stop?.(); trails.clear(); if (e.who) sfx('phantom.catch', e.who, { v: 0.5 }); } });

  // ------------------------------------------------------------ Dime: a cyan-white pulse on the receiver (never on Phantom)
  on('phantom:dime', (e) => { if (e.to) { impact('dime', { x: e.to.pos.x, y: e.to.pos.y, z: 0 }, e.to); sfx('phantom.dime', e.to, { v: 0.5 }); } });

  // ------------------------------------------------------------ Phantom Oop: mist, the lob, the cyan rim burst
  on('phantom:oop', (e) => {
    const p = e.who;
    if (e.stage === 'call') { try { v2?.mist?.({ screen: true, density: 0.35, life: 2.2, in: 0.3, out: 0.8, cols: [C.deep, C.teal, C.ice] }); } catch { /* */ } sfx('phantom.wind', p, { v: 0.5, dur: 0.8 }); }
    else if (e.stage === 'lob') { react(p, 'reappear', pt(p)); sfx('phantom.touch', p, { v: 0.7 }); }
    else if (e.stage === 'catch' && e.mate) { impact('dime', { x: e.mate.pos.x, y: e.mate.pos.y, z: 0 }, e.mate); }
  });

  // ------------------------------------------------------------ Shadow: each dribble vanishes and lands
  on('phantom:shadow', (e) => { const p = e.who; if (e.stage === 'reappear') { v2?.burst?.('phantom.puff', p.pos.x, p.pos.y, 1, { n: 4, d: v2.D?.(p) }); sfx('phantom.reappear', p, { v: 0.35 }); } });

  // ------------------------------------------------------------ the Zone; a refusal
  on('zone:on', (e) => {
    if (!e.who || !zw.on(e.who)) return;
    if (zw.own(e.who)) react(e.who, 'reappear', pt(e.who)); else if (seen(e.who)) zw.aura(e.who)?.react?.('reappear', pt(e.who));
    sfx('phantom.zoneOn', e.who, { v: 0.7 });
  });
  on('ability:fail', (e) => { if (e.ab?.id?.startsWith('phantom.') && e.who?.isPlayer) sfx('phantom.fizzle', e.who, { v: 0.4 }); });

  sync();
  return { recs, zones: zw };
}
