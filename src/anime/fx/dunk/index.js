// fx/dunk/index.js - the destructive dunk impact's presentation (directive 09 s.18-27, 33): installDunkFx(anime) listens
// to the play bus and, for every `play:dunk.impact` event, draws the crater, the shockwaves, the particles, the camera
// work, the impact frame and plays the layered boom. Presentation only: nothing here is read by the sim, and the match
// plays identically at every quality (quality.js: dunkFx, particleDensity, debris, craterDetail, envReact, dunkVolume).
//
//   const dunk = installDunkFx(anime, { fx })        // fx/index.js does this on install; it is anime.fx.dunk
//   dunk.test({ tier: 'super', style: 'flash' })     // a synthetic contract-shaped event (the lab and the lead use it)
//   dunk.drawAt(ctx, impact, age)                    // a crater at its current age, no bang (a late joiner)
//   dunk.sync()                                      // draw play.impacts.recent() craters not seen yet (a late joiner)
//
// THE CONTRACT (docs/anime/MP-PLAN.md "The dunk impact"): bus event 'play:dunk.impact' with
//   { id, t, tick, who, hoop, pos: {x, y}, dir: {x, y}, kind, tier, intensity, style, originStyle?, radius, seed, affected }
//   fx3 (directive 10): style 'ace' | 'star' | 'gold' | 'thief'; style 'thief' + originStyle = a stolen dunk (the origin's
//   look + the corrupted overlay); combo (or partnerStyle) = a linked partner's Style ('phantom' on a Star dunk)
// plus 'play:ragdoll.start' { who, by, tier, from, to, dur } / 'play:ragdoll.end' { who }, and play.impacts.recent().
// Determinism: every random choice comes from the event's seed through fx/prng.js (the crater, the particle numbers,
// the sounds' detail), and a particle is an analytic function of its age, so every client draws the same crater from
// the same few numbers. The same id never draws or plays twice.
import { PPF as PPF0, HZ as HZ0 } from '../../../config.js';
import { prng, seedOf, hash01 } from '../prng.js';
import { dOf } from '../dscale.js';
import { dunkQ, DEVFX } from '../quality.js';
import { playDunkImpact, playDunkRise } from '../sfx.js';
import { TIERS, tierOf, materialOf, MATERIALS, variantFor, STYLE_IDS, TIER_ORDER } from './variants.js';
import { makeCrater, drawCrater, disposeCrater } from './crater.js';
import { drawGround, drawAir } from './waves.js';
import { createDunkParticles } from './particles.js';
import { createDunkCamera } from './camera.js';
import { TAU, GSQ, clamp, lerp, easeOut, qa } from './draw.js';
import { ring as ringPx } from '../raster.js';

export { TIERS, TIER_ORDER, STYLE_IDS, variantFor, materialOf };
export { makeCrater, drawCrater, craterEnv } from './crater.js';

// the crater's material for a surface name: variants.js materialOf, plus the stages' own (directive 11, W3):
//   'concrete-sand'  the beach court (acrylic over concrete): concrete, with sand in the dust and the debris
//   'mossy-stone'    the forest's old slabs: the stone material (moss on the rim, leaf litter)
// (mat.id stays one of wood / concrete / stone: the sound and the crater code key on it)
const SANDY = Object.freeze({
  ...MATERIALS.concrete, accent: 'sand', dust: ['#e9cf98', '#d9bb82'], deb: ['#8e9199', '#cfd2d8', '#d9bb82', '#e9cf98'], dustMul: 1.45,
});
export function craterMaterial(surface) {
  const s = String(surface || 'court').toLowerCase();
  if (s === 'concrete-sand' || s === 'sand') return SANDY;
  if (s === 'mossy-stone') return MATERIALS.stone;
  return materialOf(s);
}

const MAXREC = 8, MAXCACHE = 24;
const nrm = (x, y) => { const l = Math.hypot(x, y); return l > 1e-9 ? { x: x / l, y: y / l } : { x: 1, y: 0 }; };

export function installDunkFx(anime, opts = {}) {
  const A = anime || {};
  const getFx = () => opts.fx || A.fx || null;
  const PPF = () => A.engine?.PPF ?? getFx()?.core?.PPF ?? PPF0, HZ = () => getFx()?.core?.HZ ?? HZ0;
  const camOf = () => A.cam || getFx()?.core?.cam || { x: 0, y: 0 };
  const parts = createDunkParticles(640), camera = createDunkCamera();
  const recs = [], rings = [], timers = [], craters = new Map(), seen = new Map(), active = new Map(), rags = new Map(), rim = new Map(), styleSeen = new Map();
  const stats = { uMs: 0, gMs: 0, aMs: 0, frameMs: 0, ingested: 0, deduped: 0, late: 0, frames: 0, updateMs: 0, drawMs: 0, dropped: 0, lastId: null, anticip: 0 };
  let surfaceAt = opts.surfaceAt || A.surfaceAt || null, surfaceOverride = null, bus = null, offs = [], hooksOn = [], syncT = 0, lastFrameT = -9, tReal = 0, tests = 0, disposed = false;
  // (no surface given: the current stage's crater material - arena.js craterSurfaceAt: wood on the court, sandy concrete
  // on the beach court, mossy stone in the forest; the stage module switches it)
  if (!surfaceAt && opts.arena !== false) { try { import('../../arena.js').then((m) => { if (!surfaceAt) surfaceAt = m.craterSurfaceAt; }).catch(() => {}); } catch { /* (no arena: wood) */ } }
  const sfxFn = opts.playImpact || playDunkImpact, riseFn = opts.playRise || playDunkRise;
  const nowOf = () => (opts.now ? opts.now() : A.t ?? A.world?.clock ?? 0);
  const recentFn = opts.recent || (() => A.play?.impacts?.recent?.() ?? A.playLayer?.impacts?.recent?.() ?? A.playMatch?.play?.impacts?.recent?.() ?? null);
  const styleOf = opts.styleOf || ((p) => { try { const s = A.layer?.styleOf?.(p); return s?.id ?? s?.style?.id ?? (typeof s === 'string' ? s : null); } catch { return null; } });

  const surfaceId = (x, y, ev) => ev?.surface || surfaceOverride || (surfaceAt ? surfaceAt(x, y) : 'court');
  const remember = (id) => { seen.set(id, 1); if (seen.size > 256) seen.delete(seen.keys().next().value); };

  // ---------------------------------------------------------------- the event -> a normalised impact
  function normalise(ev) {
    const tier = tierOf(ev.tier), T = TIERS[tier], tn = T.n, v = variantFor(ev.style, ev.originStyle, ev.combo || ev.partnerStyle || null);
    const x = ev.pos?.x ?? 0, y = ev.pos?.y ?? 0, d = nrm(ev.dir?.x || 0, ev.dir?.y || 0), mat = craterMaterial(surfaceId(x, y, ev));
    const D = dOf(ev.who), seed = (ev.seed >>> 0) || 1, r = prng(seedOf(seed, 'size')), inten = clamp(+ev.intensity || 0, 0, 1);
    let Rd = lerp(T.r[0], T.r[1], clamp(0.6 * inten + 0.4 * r(), 0, 1)) * v.rMul;
    Rd = clamp(Rd, T.r[0], 7);
    if (v.id === 'giant' && tier === 'ultimate') Rd = 7;          // Giant's major dunk: the largest scaled crater
    const imp = {
      id: ev.id, seed, x, y, dx: d.x, dy: d.y, dirA: Math.atan2(d.y, d.x), tier, tn, T, v, mat, D, R: Rd * D, Rd, who: ev.who, kind: ev.kind || 'dunk', hoop: ev.hoop, t: ev.t,
      bias: (0.18 + 0.1 * tn) * (ev.kind === 'posterizer' ? 1.4 : 1), rot: r() * TAU, intensity: inten, nLarge: 0,
      shockDur: lerp(T.shock[0], T.shock[1], r()), shock2Delay: lerp(0.04, 0.1, r()), shock2Dur: lerp(T.shock2[0], T.shock2[1], r()), ribbons: Math.round(T.ribbon * v.ribbonMul * (0.8 + 0.4 * r())),
    };
    return imp;
  }
  function craterFor(ev) {
    let e = craters.get(ev.id);
    if (e) return e;
    const imp = normalise(ev), cr = makeCrater(imp);
    e = { imp, cr };
    craters.set(ev.id, e);
    if (craters.size > MAXCACHE) { const k = craters.keys().next().value, old = craters.get(k); disposeCrater(old.cr); craters.delete(k); }
    return e;
  }

  // ---------------------------------------------------------------- viewer relation (distance, spectator)
  const earOf = () => A.ear || { x: 0, y: 0 };
  function viewScale(imp, ev) {
    const me = A.player;
    if (me && (ev.who === me || (ev.affected && ev.affected.some((a) => a.who === me)))) return 1;
    const e = earOf(), d = Math.hypot(e.x - imp.x, e.y - imp.y);
    let s = clamp(1.15 - d / 45, 0.12, 1);
    if (A.spectator || !me) s = Math.max(s, 0.6);                   // a spectator gets the cinematic version
    return s;
  }

  // ---------------------------------------------------------------- the bang
  function ingest(ev, o = {}) {
    if (disposed || !ev || ev.id == null) return false;
    if (seen.has(ev.id)) { stats.deduped++; return false; }
    remember(ev.id); stats.ingested++; stats.lastId = ev.id;
    const q = dunkQ(), fx = getFx(), late = o.age != null;
    const { imp, cr } = craterFor(ev);
    if (late) stats.late++;
    // audio first (it has no visual dependency and is deduplicated by id inside sfx too); never for a late join
    // a Style's timing (request 14): the ground gives way d0 after the rim contact; its secondary pressure comes later
    const cp = imp.v.cp, d0 = cp ? cp.delay || 0 : 0, secs = cp ? cp.sec || [] : [];
    if (!late && q.vol > 0) sfxFn({ id: ev.id, x: imp.x, y: imp.y, tier: imp.tier, intensity: imp.intensity, mat: imp.mat.id, style: imp.v.sfx, gold: !!imp.v.gold, seed: imp.seed, dirx: imp.dx, tm: cp ? { delay: d0, sec: secs.map((e) => e.at), freeze: cp.freeze } : null });
    if (q.vis <= 0) return true;
    const rec = Object.assign({}, imp, { cr, age: late ? o.age : 0, age0: 0, late, cut: 1, cutAge: -1, flickSeed: imp.seed, d0, gEnd: cp ? d0 + 1.6 : 0.9, aEnd: cp ? d0 + 1.4 : 1.0 });
    if (late && rec.age >= cr.life + d0) return true;
    recs.push(rec);
    // never a floor full of craters: past the quality's limit the oldest ones fade out fast (0.5 s)
    let live = 0;
    for (const r2 of recs) if (r2.cutAge < 0) live++;
    for (let i = 0; i < recs.length && live > q.recs; i++) if (recs[i].cutAge < 0) { recs[i].cutAge = recs[i].age; live--; }
    while (recs.length > MAXREC) recs.shift();
    styleSeen.set(ev.who, imp.v); if (styleSeen.size > 24) styleSeen.delete(styleSeen.keys().next().value);
    if (late) return true;
    parts.setCap(q.cap);
    parts.spawnImpact(rec, q);
    const T = imp.T, v = imp.v, PPFv = PPF(), cam = camOf();
    // light and the dunker's aura burst (a light flash into the page's light buffer; the aura pulses)
    if (fx && q.env) { try { fx.glow?.(imp.x, imp.y, 1.5, { r: imp.R * 0.9, col: v.main, k: 0.85 * T.flash, life: 0.24, squash: GSQ }); } catch { /* (no glow) */ } }
    if (fx) { try { const au = fx.auraOf?.(ev.who) || fx.v2?.auraOf?.(ev.who); if (au) { au.pulse?.(1); au.flash?.(v.hot, 0.14); } } catch { /* (no aura) */ } }
    // camera: shake scaled by tier, the viewer's distance and the shake setting; a zoom punch for strong dunks
    const vs = viewScale(imp, ev), ix = clamp(imp.x * PPFv - cam.x, 0, A.W || 480), iy = clamp(imp.y * PPFv - cam.y, 0, A.H || 270);
    const shake = (k, salt) => camera.addShake(T.shake * vs * q.shake * k, imp.dx, imp.dy * GSQ, (imp.seed >>> 3) + salt, 7 + (imp.tn >= 2 ? 0 : 2));
    if (d0 > 0.03) { shake(0.25, 0); timers.push({ t: d0, fn: () => shake(1, 1) }); } else shake(1, 0);
    secs.forEach((e, i) => timers.push({ t: d0 + e.at, fn: () => shake(e.shake ? e.shake / 4 : 0.45 * (e.s || 1), 2 + i) }));
    const me = A.player, mine = me && (ev.who === me || (ev.affected && ev.affected.some((a) => a.who === me)));
    const zoomK = imp.tn >= 2 ? T.zoom * (0.55 + 0.45 * vs) : imp.tn === 1 && mine ? 0.03 : 0;
    if (zoomK > 0 && q.shake > 0 && q.motion > 0.9) camera.addZoom(zoomK, ix, iy);
    if (v.mist && q.motion > 0.9 && q.vis >= 0.5 && q.distort) camera.addDistort(ix, iy, imp.R * PPFv * 1.3);
    // the anime impact frame (30-90 ms): not for ordinary dunks, not often, not for distant observers
    // (q14) not over a live Awakening or ult overlay of the dunker's: there the Style draws its own climax
    let staged = false; try { staged = !!A.live?.staging?.(ev.who); } catch { /* (no live layer) */ }
    if (fx && T.frame > 0 && !staged && (vs >= 0.45 || A.spectator) && tReal - lastFrameT > 0.4 && q.vis >= 0.5) {
      lastFrameT = tReal;
      const rf = q.flash < 1, f = v.frame, J = ev.who && ev.who.J, who = J && J.knee && J.sh && J.elbow && J.hand && J.chest && J.head && J.hipC ? [ev.who] : null;       // (a silhouette only of a fully posed body)
      try {
        fx.impact({ x: imp.x, y: imp.y, z: 1, dur: rf ? Math.min(0.04, T.frame) : T.frame, bg: rf ? null : f.bg, who, silCol: f.sil, lines: { n: v.heavy ? 34 : 26, col: f.lines, inner: v.heavy ? 0.18 : 0.26 }, flash: { r: imp.R * 0.9, col: v.hot }, desat: { r: imp.R * 1.6 } });
      } catch { /* (headless) */ }
    }
    // Flash: the people it throws get electrical sparks
    if (v.bolts && ev.affected) for (const a of ev.affected.slice(0, 6)) { const p = a.who && a.who.pos; if (!p) continue; for (let i = 0; i < Math.round(6 * q.part); i++) parts.spawnSpark(p.x, p.y, 1 + (i % 3), (i / 6) * TAU + imp.rot, 12, v, 0.2 + 0.1 * hash01(imp.seed + i)); }
    // the rim shudders (cosmetic; the lead's draw may read rimOffset)
    rim.set(ev.hoop ?? 0, { age: 0, amp: 1 + imp.tn });
    return true;
  }

  // ---------------------------------------------------------------- anticipation (s.19.1-19.3) from the play layer's own events
  const anchor = { x: 0, y: 0, z: 1.6, head: 5.6 };
  const anchorAt = (p) => { if (!p || !p.pos) return null; anchor.x = p.pos.x; anchor.y = p.pos.y; anchor.z = 1.6; anchor.head = p.J?.head?.z ?? 5.6; return anchor; };
  const styleVar = (p) => variantFor(styleOf(p) || 'neutral');
  function onActStart(e) {
    if (e.act !== 'dunk' || !e.who || !e.who.pos) return;
    const q = dunkQ(), p = e.who;
    if (q.vis <= 0) return;
    const r = prng(seedOf(p.name || 'dunker', Math.round((e.t ?? 0) * 1000))), v = styleVar(p);
    active.set(p, { t0: e.t ?? 0, phase: 'gather', last: { x: p.pos.x, y: p.pos.y }, v, r, acc: 0, D: dOf(p), key: `${p.name}@${Math.round((e.t ?? 0) * 1000)}` });
    stats.anticip++;
    try { const au = getFx()?.auraOf?.(p) || getFx()?.v2?.auraOf?.(p); au?.pulse?.(0.35); } catch { /* (no aura) */ }
    parts.setCap(q.cap);
    parts.spawnMotes(p, v, Math.round(6 * q.part), dOf(p), r);
    parts.spawnPuff(p.pos.x, p.pos.y, craterMaterial(surfaceId(p.pos.x, p.pos.y)), dOf(p), Math.round(2 * q.part), r, { size: 0.18, a0: 0.2, life: 0.4, speed: 1.5 });       // a foot-plant puff
  }
  function onActPhase(e) {
    if (e.act !== 'dunk' || !e.who) return;
    const st = active.get(e.who);
    if (!st) return;
    st.phase = e.phase;
    const q = dunkQ(), p = e.who;
    if (e.phase === 'rise' && q.vis > 0) {
      // takeoff: a ground-compression ring, a concentrated dust burst, the rising sound
      const mat = craterMaterial(surfaceId(p.pos.x, p.pos.y));
      rings.push({ x: p.pos.x, y: p.pos.y, r0: st.D * 0.5, r1: st.D * 2.3, life: 0.3, age: 0, v: st.v });
      if (rings.length > 8) rings.shift();
      parts.spawnPuff(p.pos.x, p.pos.y, mat, st.D, Math.round(7 * q.part), st.r, { size: 0.3, a0: 0.3, life: 0.7, speed: 4 });
      parts.spawnMotes(p, st.v, Math.round(5 * q.part), st.D, st.r);
      if (q.vol > 0) riseFn(p.pos.x, p.pos.y, st.key);
    }
  }
  const onActEnd = (e) => { if (e.act === 'dunk' && e.who) active.delete(e.who); };

  // ---------------------------------------------------------------- ragdoll extras: dust at contact, a slide streak, stars
  function onRagStart(e) {
    const q = dunkQ();
    if (q.vis <= 0 || !e.who) return;
    const p = e.who, from = e.from || p.pos, to = e.to || p.pos, dur = Math.max(0.2, e.dur || 0.8), heavy = e.tier === 'heavy' || e.tier === 'ultimate';
    const v = styleSeen.get(e.by) || variantFor('neutral'), mat = craterMaterial(surfaceId(to.x, to.y)), D = dOf(p), r = prng(seedOf(p.name || 'rag', dur, e.tier || ''));
    rags.set(p, { until: dur, heavy });
    const d = nrm(to.x - from.x, to.y - from.y), len = Math.hypot(to.x - from.x, to.y - from.y);
    parts.setCap(q.cap);
    timers.push({ t: dur * 0.3, fn: () => parts.spawnPuff(to.x - d.x * len * 0.3, to.y - d.y * len * 0.3, mat, D, Math.round((heavy ? 6 : 3) * q.part), r, { size: 0.28, a0: 0.28, life: 0.7, speed: 3 }) });     // ground contact
    timers.push({ t: dur * 0.6, fn: () => { const n = 3 + (heavy ? 3 : 0); for (let i = 0; i < Math.round(n * q.part); i++) { const u = (i + 1) / (n + 1); parts.spawnStreak(from.x + (to.x - from.x) * (0.4 + 0.6 * u), from.y + (to.y - from.y) * (0.4 + 0.6 * u) + (r() - 0.5) * D * 0.5, d.x, d.y, v, 2.5 + len * 0.15, r); } } });   // the slide
    timers.push({ t: dur * 0.9, fn: () => parts.spawnPuff(to.x, to.y, mat, D, Math.round(2 * q.part), r, { size: 0.2, a0: 0.2, life: 0.5, speed: 1.5 }) });
    if (heavy) for (let i = 0; i < 3; i++) parts.spawnStar(p, v, i, dur);
  }
  const onRagEnd = (e) => { rags.delete(e.who); };

  // ---------------------------------------------------------------- bus
  function bindBus() {
    if (bus) return true;
    bus = opts.bus || A.layer?.bus || A.play?.bus || null;
    if (!bus) return false;
    offs = [
      bus.on('play:dunk.impact', (e) => ingest(e)),
      bus.on('play:ragdoll.start', onRagStart), bus.on('play:ragdoll.end', onRagEnd),
      bus.on('act:start', onActStart), bus.on('act:phase', onActPhase), bus.on('act:end', onActEnd),
      bus.on('layer:reset', () => api.clear()),
    ];
    return true;
  }

  // ---------------------------------------------------------------- per frame
  function update(dtR, dtS) {
    if (disposed) return;
    const t0 = performance.now();
    stats.gMs = stats.aMs = 0;
    tReal += dtR;
    if (!bus) bindBus();
    const q = dunkQ();
    parts.setCap(q.cap);
    for (let i = recs.length - 1; i >= 0; i--) {
      const r = recs[i];
      r.age += dtS;
      if (r.cutAge >= 0) r.cut = Math.max(0, 1 - (r.age - r.cutAge) / 0.5);
      if (r.age >= r.cr.life + (r.d0 || 0) || r.cut <= 0) { recs.splice(i, 1); }
    }
    parts.update(dtS);
    camera.update(dtR);
    for (let i = rings.length - 1; i >= 0; i--) { const g = rings[i]; g.age += dtS; if (g.age >= g.life) rings.splice(i, 1); }
    for (let i = timers.length - 1; i >= 0; i--) { const tm = timers[i]; tm.t -= dtS; if (tm.t <= 0) { timers.splice(i, 1); try { tm.fn(); } catch { /* (cosmetic) */ } } }
    // the dunker's run-up and take-off: motes, streaks
    for (const [p, st] of active) {
      st.acc += dtS;
      if (st.acc >= 0.045 && q.vis > 0 && p.pos) {
        st.acc = 0;
        const dx = p.pos.x - st.last.x, dy = p.pos.y - st.last.y, l = Math.hypot(dx, dy);
        if (l > 0.12) { parts.spawnStreak(st.last.x, st.last.y, dx / l, dy / l, st.v, 1.2 + l * 6, st.r); if (st.phase !== 'gather' && q.part > 0.3) parts.spawnSpark(p.pos.x, p.pos.y, p.z || 1.5, Math.atan2(-dy, -dx) + (st.r() - 0.5), 4, st.v, 0.16); }
        st.last.x = p.pos.x; st.last.y = p.pos.y;
        if (st.phase !== 'finish') parts.spawnMotes(p, st.v, Math.round(1 * q.part + (st.r() < q.part ? 1 : 0)), st.D, st.r);
      }
    }
    for (const [h, m] of rim) { m.age += dtR; if (m.age > 0.6) rim.delete(h); }
    syncT += dtR;
    if (syncT > 1) { syncT = 0; api.sync(0.25); }
    stats.frames++; stats.uMs = performance.now() - t0; stats.updateMs = stats.updateMs * 0.9 + stats.uMs * 0.1; stats.dropped = parts.dropped;
  }

  // ---------------------------------------------------------------- draw
  const toCam = (c) => { const cam = camOf(); c.setTransform(1, 0, 0, 1, -cam.x, -cam.y); };
  function ground(c) {
    if (disposed) return;
    const q = dunkQ();
    if (q.vis <= 0 || (!recs.length && !rings.length && !parts.count)) return;
    const t0 = performance.now(), P = PPF(), K = { flash: q.flash, detail: q.crater, motion: q.motion };
    toCam(c);
    for (const r of recs) {
      if (DEVFX.craters !== false) drawCrater(c, r.cr, r, r.age - (r.d0 || 0), { PPF: P, detail: q.crater, flick: 0.5 + 0.5 * hash01(r.seed + ((r.age * 12) | 0)), reducedFlash: q.flash < 1, cut: r.cut });
      if (r.age < r.gEnd) { const a = c.globalAlpha; drawGround(c, r, r.age, P, K); c.globalAlpha = a; }
    }
    for (const g of rings) { const t = g.age / g.life, e = easeOut(t), rr = lerp(g.r0, g.r1, e) * P; c.globalAlpha = qa(0.8 * (1 - t)); c.fillStyle = t < 0.4 ? g.v.hot : g.v.main; ringPx(c, Math.round(g.x * P), Math.round(g.y * P), rr, rr * GSQ, Math.max(1, Math.round(2 * (1 - t)))); }
    parts.draw(c, P, HZ(), 1, { anchorAt, motion: q.motion });
    c.globalAlpha = 1; c.globalCompositeOperation = 'source-over';
    stats.gMs = performance.now() - t0; stats.drawMs = stats.drawMs * 0.9 + stats.gMs * 0.1;
  }
  function air(c) {
    if (disposed) return;
    const q = dunkQ();
    if (q.vis <= 0 || (!recs.length && !parts.count)) return;
    const t0 = performance.now(), P = PPF(), K = { flash: q.flash, detail: q.crater, motion: q.motion };
    toCam(c);
    for (const r of recs) if (r.age < r.aEnd) drawAir(c, r, r.age, P, HZ(), K);
    parts.draw(c, P, HZ(), 0, { anchorAt, motion: q.motion });
    c.globalAlpha = 1; c.globalCompositeOperation = 'source-over';
    stats.aMs = performance.now() - t0; stats.drawMs += stats.aMs * 0.1; stats.frameMs = stats.uMs + stats.gMs + stats.aMs;
  }
  const post = (c, W, H) => { if (!camera.active) return; c.setTransform(1, 0, 0, 1, 0, 0); camera.post(c, W, H); };

  // ---------------------------------------------------------------- late join and dev
  function drawAt(c, ev, age, o = {}) {
    if (!ev || ev.id == null) return 0;
    const { imp, cr } = craterFor(ev), q = dunkQ();
    if (q.vis <= 0) return 0;
    toCam(c);
    const m = drawCrater(c, cr, imp, Math.max(0, age - (imp.v.cp ? imp.v.cp.delay || 0 : 0)), { PPF: PPF(), detail: o.detail ?? q.crater, flick: 1, reducedFlash: q.flash < 1, cut: 1, bakeAll: true });
    c.globalAlpha = 1;
    return m;
  }
  // draw the craters of play.impacts.recent() that have not been seen (no bang, no sound, no particles); minAge keeps it
  // from racing the live event (an impact younger than that is still on its way down the bus)
  function sync(minAge = 0) {
    const list = recentFn();
    if (!list || !list.length) return 0;
    let n = 0;
    const now = nowOf();
    for (const ev of list) {
      if (!ev || ev.id == null || seen.has(ev.id)) continue;
      const age = Math.max(0, now - (ev.t ?? now));
      if (age < minAge) continue;
      if (ingest(ev, { age })) n++;
    }
    return n;
  }
  function test(o = {}) {
    const me = A.player, hoops = A.hoops || [];
    let h = hoops[0];
    if (me && hoops.length) h = hoops.reduce((b, x) => (Math.hypot(x.x - me.pos.x, x.y - me.pos.y) < Math.hypot(b.x - me.pos.x, b.y - me.pos.y) ? x : b), hoops[0]);
    const from = me ? me.pos : { x: (h?.x ?? 40) - 8 * (h?.dir ?? 1), y: h?.y ?? 25 };
    const pos = o.pos || (h ? { x: h.x - (h.dir ?? 1) * 4, y: h.y } : { x: from.x + 6, y: from.y });
    const dir = o.dir || (h ? nrm(h.x - from.x, h.y - from.y) : { x: 1, y: 0 });
    const who = o.who || me || A.world?.athletes?.[0] || { name: 'test', pos: { ...pos }, d: {} };
    const n = ++tests, others = (A.world?.athletes || []).filter((a) => a !== who).slice(0, 3);
    const ev = {
      id: o.id ?? `test:${n}:${(o.seed ?? 0) >>> 0}`, t: nowOf(), tick: 0, who, hoop: o.hoop ?? 0, pos, dir, kind: o.kind || 'dunk', tier: o.tier || 'power', intensity: o.intensity ?? 0.7,
      style: o.style || 'neutral', originStyle: o.originStyle, combo: o.combo, radius: o.radius ?? 8, seed: (o.seed ?? ((Math.random() * 4294967296) >>> 0)) >>> 0,
      affected: o.affected || others.map((a) => ({ who: a, tier: 'medium', dir: nrm(a.pos.x - pos.x, a.pos.y - pos.y), dist: Math.hypot(a.pos.x - pos.x, a.pos.y - pos.y), to: { x: a.pos.x, y: a.pos.y }, dur: 0.7 })),
    };
    if (o.viaBus && bus) bus.emit('play:dunk.impact', ev); else ingest(ev);
    return ev;
  }
  function clear() { recs.length = 0; rings.length = 0; timers.length = 0; active.clear(); rags.clear(); rim.clear(); parts.clear(); camera.clear(); }

  const api = {
    ingest, drawAt, sync, test, update, drawGround: ground, drawAir: air, post, clear, stats, bindBus,
    anticipate: { start: onActStart, phase: onActPhase, end: onActEnd }, ragdoll: { start: onRagStart, end: onRagEnd },
    get recs() { return recs; }, get particles() { return parts; }, get camera() { return camera; }, get rings() { return rings; }, get seen() { return seen; }, get craters() { return craters; },
    setSurface(s) { surfaceOverride = s || null; }, setSurfaceAt(fn) { surfaceAt = fn; },
    // the rim's cosmetic shudder in pixels (the lead may add it to the hoop's draw offset; nothing reads it for gameplay)
    rimOffset(hoop = 0) { const m = rim.get(hoop); if (!m) return { x: 0, y: 0 }; const e = Math.exp(-m.age * 10) * m.amp; return { x: Math.round(Math.sin(m.age * 80) * e * 0.7), y: Math.round(Math.cos(m.age * 95) * e) }; },
    uninstall() {
      if (disposed) return;
      disposed = true;
      for (const f of offs) f(); offs = [];
      for (const [list, f] of hooksOn) { const i = list.indexOf(f); if (i >= 0) list.splice(i, 1); }
      hooksOn = []; clear();
    },
  };
  // hooks (the page's draw hooks and frame hook; nothing here when there are none: headless tests drive update/draw)
  const H = A.hooks;
  if (H && !opts.noHooks) {
    const add = (list, f) => { list.push(f); hooksOn.push([list, f]); };
    add(H.frame, (dt, sdt) => update(dt, sdt));
    add(H.draw.ground, (c) => ground(c));
    add(H.draw.air, (c) => air(c));
    add(H.post, (c, W, H2) => post(c, W, H2));
  }
  bindBus();
  api.sync(0.25);
  return api;
}
