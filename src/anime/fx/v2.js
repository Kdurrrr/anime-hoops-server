// fx/v2.js - fx2: the directive 08 VFX layer on top of the fx toolkit (fx.v2). It adds the D unit (dscale.js), the 12
// render layers (layers.js), 21 pooled particle primitives (prims.js), path trails (pathtrail.js), three-timescale
// auras (aura3.js), noise mist fields (mist.js), the four volume II profiles (profiles2.js) and observer-honest
// visibility. Presentation only: nothing here is read by the sim, the AI or the rules, every random number comes from
// its own seeded stream (prng.js), and the match plays the same at every quality and accessibility setting.
//
//   const v2 = anime.fx.v2;
//   const au = v2.aura(p, 'emperor', 'active', { threats: () => [opp], observerVisible: (q) => canSee(me, q) });
//   v2.impact('giant', 'dunk', { x, y, z: 0, dir }, p);            // a profile's impact choreography
//   const tr = v2.trail(ball, v2.profile('phantom').passTrail);   tr.stop();
//   v2.burst('emperor.slash', x, y, z, { n: 4, dir, d: v2.D(p) });  v2.mist({ screen: true, density: 0.7, life: 3 });
//   v2.play([{ v: 'copycat.mirror', n: 6 }, { shake: 2 }], at, p);  // fx2 actions ({ v: def }) + classic fx.play actions
//   v2.setObserverVisible((p) => canSee(anime.player, p));        // the default predicate for every attached effect
import { createPrims, defineV, DEFS, KINDS } from './prims.js';
import { createPathTrails } from './pathtrail.js';
import { createAuras3 } from './aura3.js';
import { createMist } from './mist.js';
import { profile2, goldLayer, PROFILE_IDS, ACCENT_OF } from './profiles2.js';
import { prng } from './prng.js';
import { dOf, dPx, ft } from './dscale.js';
import { LAYER, LAYERS, HOOK_OF } from './layers.js';
import { Pool } from './pool.js';
import { TAU } from './util.js';

export { defineV, KINDS, LAYERS, LAYER, HOOK_OF, goldLayer, PROFILE_IDS, ACCENT_OF, dOf };

export function createV2(core, deps = {}) {
  let seed = deps.seed ?? 0x0b2;
  const rng = prng(seed ^ 0x51ed);
  let observerVisible = deps.observerVisible || null;
  let athletes = deps.athletes || null;
  const prims = createPrims(core, { ...deps, seed });
  const trailDeps = { prims, rng, get observerVisible() { return observerVisible; } };
  const trails = createPathTrails(core, trailDeps);
  const mists = createMist(core, { prims, rng });
  const v2 = {};
  const auras = createAuras3(core, {
    prims, trails, mist: mists, classic: deps.classicAura || null, compose: deps.compose || null,
    seed: () => seed, get observerVisible() { return observerVisible; }, athletes: () => (athletes ? athletes() : null),
    play: (acts, at, who, au) => play(acts, at, who, au),
  });
  const stats = { update: 0, draw: 0, drawMs: 0, frames: 0 };
  // extensions (fx3, directive 10: v3.js): { update(dtR, dtS), draw(c, L, rigs, front), clear(), counts() }, run after
  // fx2's own parts in the same layers, so they share the projection, the ball keep-out and the quality budgets
  const exts = [];

  // ---------------------------------------------------------------- actions
  // fx2 actions: { v: defName, n, dir: 'with'|'back'|'random'|rad, spread, scale, life, speed, up, layer, z (D),
  //   dz (D), r (D), cols, toTarget (beams: at.tx/ty/tz), at (delay s), chance, rt } and { mist: {...} };
  // anything else goes to the classic fx.play (impact frames, text, sfx, shake, kick, overlays...).
  const pending = new Pool(() => ({ a: null, at: { x: 0, y: 0, z: 0, dir: 0, speed: 0, tx: 0, ty: 0, tz: 0, hasT: false }, who: null, au: null, t: 0, rt: false }), 96);
  const BO = { n: 0, dir: 0, spread: undefined, speed: 1, up: 1, scale: 1, life: 1, anchor: null, owner: null, rt: false, layer: undefined, d: 1, cols: undefined, z: 0, r: undefined, rng: null, tx: undefined, ty: undefined, tz: undefined };
  const one = [null];
  function play(acts, at, who = null, au = null, rt = false) {
    if (!acts || !at) return;
    if (!Array.isArray(acts)) acts = [acts];
    const r = (au && au.rng) || rng;
    for (let i = 0; i < acts.length; i++) {
      const a = acts[i];
      if (a.chance != null && r() > a.chance) continue;
      if (a.at > 0) {
        const q = pending.get();
        if (!q) continue;
        q.a = a; q.who = who; q.au = au; q.t = a.at; q.rt = rt || !!a.rt;
        const P = q.at; P.x = at.x; P.y = at.y; P.z = at.z || 0; P.dir = at.dir || 0; P.speed = at.speed || 0; P.hasT = at.tx != null; P.tx = at.tx || 0; P.ty = at.ty || 0; P.tz = at.tz || 0;
        continue;
      }
      run(a, at, who, au, rt || !!a.rt, r);
    }
  }
  const dirOf = (d, at, r) => (typeof d === 'number' ? d : d === 'back' ? (at.dir || 0) + Math.PI : d === 'random' ? r() * TAU : at.dir || 0);
  function run(a, at, who, au, rt, r) {
    const d = (au && au.d) || dOf(who);
    if (a.v) {
      BO.n = a.n; BO.dir = dirOf(a.dir, at, r); BO.spread = a.spread; BO.speed = a.speed || 1; BO.up = a.up || 1; BO.scale = a.scale || 1; BO.life = a.life || 1;
      BO.anchor = who && who.J ? who : null; BO.owner = au; BO.rt = rt; BO.layer = a.layer; BO.d = d; BO.cols = a.cols; BO.z = 0; BO.r = a.r; BO.rng = r;
      if (a.toTarget && at.tx != null) { BO.tx = at.tx; BO.ty = at.ty; BO.tz = at.tz || 0; } else BO.tx = BO.ty = BO.tz = undefined;
      prims.burst(a.v, at.x, at.y, (at.z || 0) + ((a.z || 0) + (a.dz || 0)) * d, BO);
      return;
    }
    if (a.mist) { mists.mist({ x: at.x, y: at.y, d, owner: au, ...a.mist }); return; }
    if (deps.classicPlay) { one[0] = a.chance != null ? { ...a, chance: undefined } : a; deps.classicPlay(one, at, who, au && au.base, rt); }
  }
  function updatePending(dtR, dtS) {
    for (let i = pending.n - 1; i >= 0; i--) {
      const q = pending.items[i];
      q.t -= q.rt ? dtR : dtS;
      if (q.t > 0) continue;
      const a = q.a, who = q.who, au = q.au, rt = q.rt, P = q.at;
      const at = { x: P.x, y: P.y, z: P.z, dir: P.dir, speed: P.speed };
      if (P.hasT) { at.tx = P.tx; at.ty = P.ty; at.tz = P.tz; }
      q.a = q.who = q.au = null; pending.kill(i);
      run(a, at, who, au, rt, (au && au.rng) || rng);
    }
  }

  const profOf = (p, opts) => (typeof p === 'string' ? profile2(p, opts) : p);
  Object.assign(v2, {
    core, prims, trails, mists, auras, stats,
    // ---- setup
    get seed() { return seed; }, setSeed(s) { seed = s >>> 0; rng.seed = seed ^ 0x51ed; prims.master.seed = seed; },
    setObserverVisible(fn) { observerVisible = fn || null; },
    observerVisible: (p) => (observerVisible && p && p.J ? observerVisible(p) !== false : true),
    setAthletes(fn) { athletes = fn; }, listAthletes: () => (athletes ? athletes() : null),
    // ---- the D unit
    D: dOf, dPx: (p, k = 1) => dPx(p, core, k), ft,
    // ---- primitives
    defineV, defs: DEFS,
    burst: prims.burst, emitter: prims.emitter,
    // ---- trails, mist
    trail: (anchor, opts) => trails.trail(anchor, opts), mist: (opts) => mists.mist(opts),
    // ---- auras and profiles
    profile: (id, opts) => profile2(id, opts),
    aura: (p, prof, level = 'active', opts = {}) => { const P = profOf(prof, opts.profileOpts); return P ? auras.attach(p, P, level, opts) : null; },
    auraOf: (p) => auras.of(p),
    impact(prof, name, at, who = null, au = null) { const P = profOf(prof); const acts = P && P.impacts && P.impacts[name]; if (acts) play(acts, at, who, au || auras.of(who)); return !!acts; },
    play, goldLayer: (b, o = {}) => goldLayer(b, { v2, ...o }),
    // ---- per frame (fx/index.js calls these)
    update(dtR, dtS) {
      const t0 = performance.now();
      stats.drawMs = stats.draw; stats.draw = 0;          // the last frame's fx2 draw time (all layers)
      updatePending(dtR, dtS);
      auras.update(dtR, dtS);
      trails.update(dtR, dtS);
      prims.update(dtR, dtS);
      mists.update(dtR, dtS);
      for (let i = 0; i < exts.length; i++) exts[i].update(dtR, dtS);
      stats.update = stats.update * 0.9 + (performance.now() - t0) * 0.1; stats.frames++;
    },
    // layer: a layers.js name; rigs + front for lower / bodyAura / fore
    draw(layer, c, rigs = null, front = false) {
      const t0 = performance.now(), L = LAYER[layer];
      c.setTransform(1, 0, 0, 1, 0, 0);
      if (L === LAYER.env || L === LAYER.screen) mists.draw(c, L);
      auras.draw(c, L, rigs, front);
      if (L === LAYER.groundAura || L === LAYER.air) trails.draw(c, L);
      prims.draw(c, L, rigs, front);
      for (let i = 0; i < exts.length; i++) exts[i].draw(c, L, rigs, front);
      c.setTransform(1, 0, 0, 1, 0, 0); c.globalAlpha = 1; c.globalCompositeOperation = 'source-over';
      stats.draw += performance.now() - t0;
    },
    counts() { const o = { particles: prims.count, dropped: prims.dropped, spawned: prims.spawned, flashes: prims.flashes, trails: trails.count, auras: auras.count, mists: mists.count, pending: pending.n }; for (const e of exts) if (e.counts) Object.assign(o, e.counts()); return o; },
    clear() { auras.clear(); prims.clear(); trails.clear(); mists.clear(); pending.clear(); for (const e of exts) if (e.clear) e.clear(); },
    extend(e) { if (e && exts.indexOf(e) < 0) exts.push(e); return () => { const i = exts.indexOf(e); if (i >= 0) exts.splice(i, 1); }; },
  });
  return v2;
}
