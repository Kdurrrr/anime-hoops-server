// GIANT presentation (directive 08 s.7.2-7.13; docs/anime/fx.md s.15 giantProfile). Presentation only: it listens to
// the 'giant:*' bus events and draws through src/anime/fx (the fx2 'giant.<palette>' defs + the classic layer). Nothing
// here is read by the sim, the AI or the rules; it never touches a body, a ball, a hoop or a status.
//
// The look: weight, not sparkle. A dark pressure disc, slow heavy bands, dust off every planted foot (the profile's
// footPlant reaction), cracks where the force goes into the floor, heavy smears behind fast moves, two-beat shockwaves
// on the dunks. The rim takes the hit (a ring, the shudder, fragments) and stays whole. Palette: the footage's
// red / pink / magenta by default (config PALETTE_ID); the directive's purple stays one switch away.
import { LEVELS, giantProfile } from '../../fx/index.js';
import { ID, PALETTE_ID, PALETTE as C, POST } from './config.js';
import { zoneWear } from '../../fx/zonewear.js';

export function installFx(anime) {
  const fx = anime.fx, layer = anime.layer;
  if (!fx || !layer || !fx.v2) return null;
  // (q14 aura, fx.md s.18) ATMOSPHERIC, held to the GROUND: a low dark haze of floor dust that lies round his feet and
  // drags behind him, a little dust smoke kicked up as he runs, a dim magenta light on the floor, and a heavy
  // afterimage of his real body when he is going fast (the weight carrying). Silver's power is fire at the feet,
  // Basketball God's a crown of bolts: Giant's is the ground itself. Idle sits low; awakened stays heavy, not bright.
  const BASE = giantProfile({ palette: PALETTE_ID });
  const PROF = {
    ...BASE,
    family: [
      { type: 'atmospheric', mist: { n: [2, 5], r: [0.9, 1.5], spread: 0.9, col: C.dark, density: [0.3, 0.6], drift: 0.15, life: [1.2, 1.9], h: 0.04 },
        smoke: { n: [0, 3], rise: 0.45, col: '#553a66', w: 0.3, life: 1.3 }, light: { col: C.main, r: [0.5, 1.1], k: [0.03, 0.1] },
        ghost: { col: C.deep, every: 0.14, life: 0.32, alpha: 0.32, minSpeed: 9 }, front: 0.25 },
    ],
    states: { idle: 0.35, walk: 0.5, sprint: 0.85, dribble: 0.6, ability: 0.3, awakened: 0.15 },
    bendGain: 0.5,                                   // heavy: it barely leans with his run
    // (q14) no flat-colour silhouette frame on his dunks: the floor giving way (the dunk system, the live overlay) is the hit
    impacts: { ...BASE.impacts, dunk: (BASE.impacts.dunk || []).filter((a) => !a.impact) },
  };
  const v2 = fx.v2, K = `giant.${PALETTE_ID}`;
  const recs = new Map();
  const now = () => layer.now?.() ?? 0;
  const isGiant = (p) => layer.styleOf?.(p)?.id === ID;
  const pt = (p, z = 0) => ({ x: p.pos.x, y: p.pos.y, z: (p.z || 0) + z, dir: p.bodyFacing ?? p.facing ?? 0, speed: Math.hypot(p.vel?.x || 0, p.vel?.y || 0) });
  const angOf = (d) => (d ? Math.atan2(d.y, d.x) : 0);
  const lowMotion = () => !!fx.Q?.reducedMotion;
  const B = (def, at, o = {}) => v2.burst(`${K}.${def}`, at.x, at.y, at.z || 0, o);
  // POSTERIZER follows its wearer (directive 11): a GIANT's own aura rises with it; anyone else gets a Zone-only aura
  // (GIANT's slow pressure rings and the fragments at the knees, a heavy rim), never the whole GIANT look
  const ZID = 'giant.posterizer';
  const PROFZ = { ...PROF, id: `${PROF.id}.zone`, trail: null, impacts: {}, react: { land: PROF.react.land },
    base: { outline: { ...PROF.base.outline, thick: [0.2, 0.5], protrude: [0, 1] } }, comps: PROF.comps.filter((c) => c.type === 'ring' || (c.type === 'emit' && /\.frag$/.test(c.def))) };
  const zw = zoneWear(anime, { style: ID, name: 'giant', looks: { [ZID]: () => PROFZ }, attach: (p, prof) => v2.aura(p, prof, 'active') });
  const rimAt = (p) => { const h = layer.engine.attackHoop(p), c = h?.rimCenter ? h.rimCenter() : h ? { x: h.x, y: h.y, z: 10 } : null; return c; };

  function rec(p) { let r = recs.get(p); if (!r) { r = { p, au: null, runs: 0, peak: 0, peakUntil: 0 }; recs.set(p, r); } return r; }
  const peak = (r, k, dur) => { r.peak = k; r.peakUntil = now() + dur; };
  function sync() {
    const t = now();
    for (const p of anime.world.athletes) {
      const on = isGiant(p);
      let r = recs.get(p);
      if (!on) { if (r) { r.au?.detach(); recs.delete(p); } continue; }
      r = rec(p);
      if (!r.au || !r.au.alive) r.au = v2.aura(p, PROF, 'hint');
      const st = p.anime, awake = !!st?.awaken?.active, zone = !!st?.zone?.active;
      let lv = awake ? LEVELS.awakened : zone ? LEVELS.active : LEVELS.hint;
      if (r.runs > 0) lv = Math.max(lv, 0.7);
      if (t < r.peakUntil) lv = Math.max(lv, r.peak);
      r.au.setLevel(lv);
      if (r.awakePending && !anime.anim?.cinePlaying?.()) { r.awakePending = false; if (!anime.live?.owns?.('giant')) { v2.impact(PROF, 'dunk', pt(p), p); fx.sfx('giant.swell', p.pos.x, p.pos.y, { v: 0.8, dur: 0.6 }); } }   // (the live cinematic already hit)
    }
    for (const [p, r] of recs) if (!anime.world.athletes.includes(p)) { r.au?.detach(); recs.delete(p); }
  }
  anime.hooks.frame.push(() => { try { sync(); } catch (e) { layer.report?.(e, 'giant fx sync'); } });

  const bus = layer.bus;
  const on = (type, fn) => bus.on(type, (e) => { try { fn(e); } catch (err) { layer.report?.(err, `giant fx ${type}`); } });
  on('ability:start', (e) => { if (e.ab?.id?.startsWith('giant.') && e.who) rec(e.who).runs++; });
  on('ability:end', (e) => { if (e.ab?.id?.startsWith('giant.') && e.who && recs.has(e.who)) recs.get(e.who).runs = Math.max(0, recs.get(e.who).runs - 1); });

  // the big slam at the rim: two beats on the floor, the rim rings and shudders (never breaks), fragments off it
  function slam(p, victim) {
    const at = pt(p), rim = rimAt(p);
    v2.impact(PROF, 'dunk', at, p);
    if (rim) {
      fx.ring(rim.x, rim.y, rim.z, { kind: 'circle', r0: 0.6, r1: 2.6, life: 0.22, w: 2, cols: [C.core, C.light, C.main], layer: 'air' });
      B('frag', { x: rim.x, y: rim.y, z: rim.z }, { n: 10, spread: 3 });
    }
    if (victim) fx.impact?.({ x: at.x, y: at.y, z: 6, dur: 0.08, who: [p, victim], silCol: C.dark, lines: { n: 18, col: C.light, inner: 0.35 }, hitStop: lowMotion() ? 0 : 0.07 });
    fx.shake(lowMotion() ? 2 : 5);
    fx.sfx('giant.slam', at.x, at.y, { v: 1 });
    fx.sfx('giant.crack', at.x, at.y, { v: 0.8 });
  }

  // ------------------------------------------------------------ Post-Form: the seal, the grind, the escape
  on('giant:post', (e) => {
    const p = e.who, r = rec(p), at = pt(p);
    switch (e.stage) {
      case 'engage':
        v2.impact(PROF, 'contact', at, p);
        fx.moveName?.('POST-FORM', { pal: [C.core, C.main], rim: C.dark });
        fx.sfx('giant.bump', at.x, at.y, { v: 0.9 });
        break;
      case 'push':
        peak(r, 0.85, POST.push);
        fx.sfx('giant.grind', at.x, at.y, { v: 0.8, dur: POST.push });
        break;
      case 'set':
        if (e.variant) fx.label?.(e.variant === 'giant.postDunk' ? 'POST DUNK' : e.variant === 'giant.postHook' ? 'POST HOOK' : 'STEP-BACK', at.x, at.y, 8, { pal: [C.core, C.light] });
        break;
      case 'escape':
        B('dust', at, { n: 6 });
        fx.sfx('giant.dull', at.x, at.y, { v: 0.7 });
        break;
      default: break;
    }
  });
  // every pushed step: the heels dig in (dust, a small crack now and then)
  on('giant:displace', (e) => {
    if (!e.victim) return;
    const q = e.victim, at = pt(q);
    if (e.kind === 'knockback' || e.kind === 'ragdoll') { B('dust', at, { n: 6, dir: angOf(e.dir), spread: 1.2 }); B('smear', at, { n: 1, dir: angOf(e.dir) }); fx.sfx('giant.hit', at.x, at.y, { v: 0.8 }); }
  });

  // ------------------------------------------------------------ the finishes
  on('giant:finish', (e) => {
    const p = e.who, r = rec(p), at = pt(p);
    if (e.stage === 'shove') { v2.impact(PROF, 'contact', at, p); fx.sfx('giant.bump', at.x, at.y, { v: 1 }); }
    else if (e.stage === 'takeoff') { peak(r, 1, 1.2); r.slamNext = e.variant === 'dunk' ? { victim: null } : null; }
    else if (e.stage === 'release' && e.variant === 'hook') { fx.afterimage?.(p, C.main, { life: 0.25, alpha: 0.5 }); fx.sfx('giant.hook', at.x, at.y, { v: 0.8 }); }
    else if (e.stage === 'plant' && e.variant === 'step') { B('crack', at, { scale: 0.8 }); B('dust', at, { n: 8, dir: angOf(e.dir) + Math.PI }); fx.sfx('giant.step', at.x, at.y, { v: 1 }); }
    else if (e.stage === 'refused') fx.sfx('giant.dull', at.x, at.y, { v: 0.6 });
  });

  // ------------------------------------------------------------ Charge: the lowered shoulder, the wall, the plant
  on('giant:charge', (e) => {
    const p = e.who, r = rec(p), at = pt(p), d = angOf(e.dir);
    at.dir = d;
    switch (e.stage) {
      case 'lower': B('press', at, { scale: 0.6 }); fx.sfx('giant.rush', at.x, at.y, { v: 0.8, dur: 0.3 }); break;
      case 'go': peak(r, 1, 0.4); B('smear', at, { n: 2, dir: d + Math.PI }); B('dust', at, { n: 6, dir: d + Math.PI, spread: 0.8 }); break;
      case 'hit': {
        const q = e.victim ? pt(e.victim, 3) : at;
        v2.impact(PROF, 'contact', q, p);
        fx.impact?.({ x: q.x, y: q.y, z: 3, dur: 0.05, who: e.victim ? [p, e.victim] : [p], silCol: C.dark, lines: { n: 14, col: C.light, inner: 0.4 }, hitStop: lowMotion() ? 0 : 0.04 });
        fx.shake(3);
        fx.sfx('giant.hit', q.x, q.y, { v: 1 });
        break;
      }
      case 'crash': v2.impact(PROF, 'contact', at, p); fx.sfx('giant.bump', at.x, at.y, { v: 1 }); break;
      case 'plant': B('press', at, { scale: 0.9 }); B('crack', at, { scale: 1.1 }); B('debris', at, { n: 5 }); fx.decal?.('streak', at.x, at.y, { r: 3, rot: d + Math.PI, col: C.deep, life: 1.5, w: 2 }); fx.sfx('giant.crack', at.x, at.y, { v: 0.7 }); break;
      default: break;
    }
  });

  // ------------------------------------------------------------ Snatch Block: the leap, the catch high above the rim
  on('giant:snatch', (e) => {
    const p = e.who, r = rec(p), at = pt(p);
    switch (e.stage) {
      case 'launch': B('press', at, { scale: 0.8 }); B('dust', at, { n: 8 }); fx.sfx('giant.leap', at.x, at.y, { v: 0.9 }); break;
      case 'capture': {
        const c = e.at || pt(p, 9);
        peak(r, 1, 0.5);
        v2.impact(PROF, 'block', { x: c.x, y: c.y, z: c.z ?? 9 }, p);
        fx.ring(c.x, c.y, c.z ?? 9, { kind: 'star', r0: 0.4, r1: 2.6, n: 4, life: 0.22, w: 2, cols: [C.core, C.light, C.main], layer: 'air' });
        fx.moveName?.('SNATCH BLOCK', { pal: [C.core, C.main], rim: C.dark });
        fx.sfx('giant.catch', c.x, c.y, { v: 1 });
        break;
      }
      case 'land': B('press', at); B('crack', at, { scale: 0.7 }); fx.sfx('giant.step', at.x, at.y, { v: 1 }); break;
      case 'miss': B('dust', at, { n: 5 }); fx.sfx('giant.dull', at.x, at.y, { v: 0.6 }); break;
      default: break;
    }
  });

  // ------------------------------------------------------------ the awakened dunks
  on('giant:nam', (e) => {
    const p = e.who, r = rec(p), at = pt(p);
    if (e.stage === 'engage') { fx.moveName?.('NOTHING AGAINST ME', { pal: [C.core, C.main], rim: C.dark }); v2.impact(PROF, 'contact', at, p); fx.sfx('giant.bump', at.x, at.y, { v: 1 }); }
    else if (e.stage === 'dominate') { peak(r, 1, 1.5); fx.sfx('giant.grind', at.x, at.y, { v: 1, dur: e.dur || 0.6 }); }
    else if (e.stage === 'rise') r.slamNext = { victim: e.victim };
    else if (e.stage === 'pin' && e.victim) { const q = pt(e.victim); B('crack', q, { scale: 1.6 }); B('debris', q, { n: 8 }); fx.stamp?.('PINNED', q.x, q.y, 6, { pal: [C.core, C.main], rim: C.dark }); }
  });
  on('giant:cd', (e) => {
    const p = e.who, r = rec(p), at = pt(p);
    if (e.stage === 'acquire') { fx.moveName?.('CONTACT DUNK', { pal: [C.core, C.light], rim: C.dark }); fx.sfx('giant.swell', at.x, at.y, { v: 0.7, dur: 0.3 }); }
    else if (e.stage === 'pull' && e.victim && e.to) { B('smear', pt(e.victim), { n: 2, dir: Math.atan2(e.to.y - e.victim.pos.y, e.to.x - e.victim.pos.x) }); B('dust', pt(e.victim), { n: 5 }); }
    else if (e.stage === 'dunk') { peak(r, 1, 1.2); r.slamNext = { victim: e.victim }; }
  });
  // the slam lands where the ball goes through (or rattles): play layer FINISH 'play:finish.rim', Styles layer release
  const fireSlam = (p) => { const r = recs.get(p); if (r?.slamNext) { const v = r.slamNext.victim; r.slamNext = null; slam(p, v); } };
  on('play:finish.rim', (e) => { if (e.who && isGiant(e.who)) fireSlam(e.who); });
  on('ball:release', (e) => { if (e.who && isGiant(e.who) && e.kind === 'dunk') { if (recs.get(e.who)?.slamNext) fireSlam(e.who); else v2.impact(PROF, 'dunk', pt(e.who), e.who); } });

  // ------------------------------------------------------------ the Zone and the Awakening
  on('giant:zone', (e) => {
    const p = e.who; if (!p) return;
    const at = pt(p);
    if (e.stage === 'enter') { B('press', at, { scale: 0.7 }); fx.sfx('giant.swell', at.x, at.y, { v: 0.4, dur: 0.3 }); }
    else if (e.stage === 'dunkGuard') fx.label?.('POSTERIZER', at.x, at.y, 9, { pal: [C.core, C.main] });
  });
  on('zone:on', (e) => { if (e.who && e.zone?.id === ZID) { zw.aura(e.who); const at = pt(e.who); v2.impact(PROF, 'block', at, e.who); fx.moveName?.('POSTERIZER', { pal: [C.core, C.main], rim: C.dark }); fx.sfx('giant.swell', at.x, at.y, { v: 0.9 }); } });
  on('awaken:start', (e) => { if (e.who && isGiant(e.who)) rec(e.who).awakePending = true; });
  on('ability:fail', (e) => { if (e.ab?.id?.startsWith('giant.') && e.who?.isPlayer) fx.sfx('giant.dull', e.who.pos.x, e.who.pos.y, { v: 0.4 }); });

  sync();
  return { recs, profile: PROF, zones: zw };
}
