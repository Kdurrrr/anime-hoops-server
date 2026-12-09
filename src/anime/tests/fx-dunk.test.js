// fx-dunk (directive 09 A09: src/anime/fx/dunk/*), headless: `node tools/anime-test.mjs fx-dunk`.
// Same seed -> same crater (at every quality), dedupe by id, pools bounded after 50 impacts, a monotone crater fade,
// quality 0 draws nothing heavy, no Math.random in the crater or the particles, no throw for every tier x Style x
// material on a stub canvas, late-join sync (craters only), the anticipation and ragdoll handlers; request 14: every
// Style has its own composition (shape and timing, not only colour) and draws deterministically.
import { installDunkFx } from '../fx/dunk/index.js';
import { makeCrater, craterEnv } from '../fx/dunk/crater.js';
import { Q, setFx } from '../fx/quality.js';
import { variantFor } from '../fx/dunk/variants.js';
import { ALL_STYLE_IDS } from '../styles/index.js';
import { createVfx } from '../live/vfx.js';

// ---------------------------------------------------------------- fakes
function mockCtx() {
  const calls = { fillRect: 0, drawImage: 0 };
  const c = {
    calls, globalAlpha: 1, fillStyle: '#000', globalCompositeOperation: 'source-over', canvas: { width: 480, height: 270 },
    fillRect() { calls.fillRect++; }, setTransform() {}, save() {}, restore() {}, beginPath() {}, rect() {}, clip() {}, drawImage() { calls.drawImage++; },
    translate() {}, scale() {}, clearRect() {}, getContext() { return c; }, createPattern() { return {}; },
  };
  return c;
}
const athlete = (name, x, y) => ({ name, pos: { x, y }, vel: { x: 0, y: 0 }, z: 0, d: { shoulderHalf: 0.75 }, J: {} });
function rig(extra = {}) {
  const me = athlete('me', 40, 25), o1 = athlete('o1', 44, 26);
  const anime = { player: me, cam: { x: 0, y: 0 }, W: 480, H: 270, ear: { x: 40, y: 25 }, t: 10, hoops: [{ x: 5, y: 25, dir: 1 }], world: { athletes: [me, o1] } };
  const sfx = [];
  const dunk = installDunkFx(anime, { arena: false, surfaceAt: () => 'court', now: () => anime.t, noHooks: true, playImpact: (o) => sfx.push(o), playRise: () => {}, ...extra });
  return { anime, dunk, me, o1, sfx };
}
const STYLES = ['neutral', 'jackpot', 'sniper', 'lock', 'flash', 'emperor', 'copycat', 'giant', 'phantom'];
const TIERS = ['ordinary', 'power', 'super', 'ultimate'];
function withFx(patch, fn) {
  const was = {}; for (const k of Object.keys(patch)) was[k] = Q[k];
  setFx(patch);
  try { return fn(); } finally { setFx(was); }
}
// run with a fake document (the offscreen bakes), a counter on Math.random, and always restore both
function withEnv(fn) {
  const doc = globalThis.document, rnd = Math.random;
  let randCalls = 0;
  globalThis.document = { createElement: () => mockCtx() };
  Math.random = () => { randCalls++; return rnd(); };
  try { return fn(() => randCalls); } finally { globalThis.document = doc; Math.random = rnd; }
}
const geom = (cr) => JSON.stringify(cr, (k, v) => (k === 'layers' ? undefined : typeof v === 'number' ? Math.round(v * 1e4) / 1e4 : v));
const fnv = (s) => { let h = 0x811c9dc5 >>> 0; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 0x01000193) >>> 0; } return h.toString(16); };
const frame = (dunk, ctx, n = 1) => { for (let i = 0; i < n; i++) { dunk.update(1 / 60, 1 / 60); dunk.drawGround(ctx); dunk.drawAir(ctx); dunk.post(ctx, 480, 270); } };

export const tests = {
  // the same event seed makes the same crater, at every quality and in any order
  sameSeedSameCrater() {
    return withEnv((rc) => {
      const out = {};
      const make = (style, tier, seed) => { const { dunk } = rig(); dunk.test({ style, tier, seed, id: `s${seed}` }); return fnv(geom(dunk.recs[0].cr)); };
      let ok = true;
      for (const [style, tier, seed] of [['giant', 'ultimate', 77], ['flash', 'super', 5], ['neutral', 'power', 123456], ['sniper', 'ultimate', 9]]) {
        const a = make(style, tier, seed), b = withFx({ quality: 'low', dunkFx: 0.5, craterDetail: 0.3 }, () => make(style, tier, seed)), c = make(style, tier, seed + 1);
        out[`${style}/${tier}`] = [a, b, c];
        if (a !== b || a === c) ok = false;
      }
      return { ok, out, mathRandom: rc() };
    });
  },

  // the same id arrives twice (the bus and the late-join poll): one crater, one sound, one set of particles
  dedupeById() {
    return withEnv(() => {
      const { dunk, sfx } = rig();
      const ev = dunk.test({ id: 'dup:1', tier: 'super', style: 'flash', seed: 3 });
      const recs = dunk.recs.length, parts = dunk.particles.count, ing = dunk.stats.ingested;
      const again = dunk.ingest(ev), again2 = dunk.ingest({ ...ev });
      const late = dunk.ingest(ev, { age: 1 });
      return { ok: recs === 1 && dunk.recs.length === 1 && dunk.particles.count === parts && sfx.length === 1 && !again && !again2 && !late && dunk.stats.ingested === ing && dunk.stats.deduped === 3, recs: dunk.recs.length, sfx: sfx.length, deduped: dunk.stats.deduped };
    });
  },

  // 50 impacts: the particle pool stays at its quality cap, at most 8 records, overflow is counted, never thrown
  poolsBounded() {
    return withEnv(() => {
      const res = {};
      let ok = true;
      for (const quality of ['low', 'medium', 'high']) {
        const r = withFx({ quality }, () => {
          const { dunk } = rig(), ctx = mockCtx(), cap = Q.budget.dunkParts;
          let peak = 0, peakRecs = 0;
          for (let i = 0; i < 50; i++) {
            dunk.test({ tier: TIERS[i & 3], style: STYLES[i % STYLES.length], seed: 500 + i, id: `p${i}` });
            frame(dunk, ctx, 2);
            peak = Math.max(peak, dunk.particles.pool.items.length ?? dunk.particles.count); peakRecs = Math.max(peakRecs, dunk.recs.length);
          }
          frame(dunk, ctx, 600);                                   // ten seconds later everything has gone
          return { cap, peak, peakRecs, after: dunk.particles.count, recs: dunk.recs.length, dropped: dunk.particles.dropped };
        });
        res[quality] = r;
        if (r.peak > r.cap || r.peakRecs > 8 || r.after !== 0 || r.recs !== 0) ok = false;
      }
      return { ok, res };
    });
  },

  // drawAt(age): the crater mass only ever fades once it is down (0.6 s on), and it is gone at its life
  drawAtMonotoneFade() {
    return withEnv(() => {
      const { dunk } = rig();
      const ev = dunk.test({ id: 'fade:1', tier: 'ultimate', style: 'giant', seed: 42 });
      const life = dunk.recs[0].cr.life, ctx = mockCtx();
      let prev = Infinity, mono = true, n = 0;
      const masses = [];
      for (let a = 0.6; a <= life + 0.5; a += 0.1) {
        const m = dunk.drawAt(ctx, ev, a);
        masses.push(+m.toFixed(3));
        if (m > prev + 1e-6) mono = false;
        prev = m; n++;
      }
      // the envelope itself too, for every tier
      const env = {};
      let envMono = true;
      for (let tn = 0; tn < 4; tn++) {
        let p2 = Infinity;
        for (let a = 0.6; a <= 6; a += 0.05) { craterEnv(a, 5, tn, env); const m = Math.max(env.dep, env.crack, env.frag); if (m > p2 + 1e-9) envMono = false; p2 = m; }
        craterEnv(5, 5, tn, env);
        if (env.dep > 0.001 || env.crack > 0.001 || env.frag > 0.001) envMono = false;
      }
      return { ok: mono && envMono && n > 20 && life >= 3 && life <= 6 && masses[masses.length - 1] <= 0.001, life: +life.toFixed(2), first: masses[0], last: masses[masses.length - 1], mono, envMono };
    });
  },

  // quality 0 (dunkFx 0): nothing drawn, nothing spawned, no camera effect; and a low setting draws less than high
  quality0DrawsNothing() {
    return withEnv(() => {
      const zero = withFx({ dunkFx: 0 }, () => {
        const { dunk, sfx } = rig(), ctx = mockCtx();
        for (const tier of TIERS) dunk.test({ tier, style: 'giant', seed: 8, id: `z${tier}` });
        frame(dunk, ctx, 30);
        return { recs: dunk.recs.length, parts: dunk.particles.count, rects: ctx.calls.fillRect, imgs: ctx.calls.drawImage, cam: dunk.camera.active, sfx: sfx.length, ingested: dunk.stats.ingested };
      });
      const cost = (quality, dunkFx) => withFx({ quality, dunkFx }, () => {
        const { dunk } = rig(), ctx = mockCtx();
        dunk.test({ tier: 'ultimate', style: 'giant', seed: 8, id: 'c' });
        let rects = 0;
        for (let f = 0; f < 40; f++) { ctx.calls.fillRect = 0; frame(dunk, ctx); rects += ctx.calls.fillRect; }
        return rects;
      });
      const hi = cost('high', 1), lo = cost('low', 0.4);
      return { ok: zero.recs === 0 && zero.parts === 0 && zero.rects === 0 && zero.imgs === 0 && !zero.cam && zero.ingested >= 4 && lo < hi, zero, hi, lo };
    });
  },

  // nothing in the crater or the particles reads Math.random (every choice is the event seed's), and the same seed
  // gives the same particles frame for frame
  deterministic() {
    return withEnv((rc) => {
      const run = () => {
        const { dunk } = rig(), ctx = mockCtx();
        dunk.test({ tier: 'ultimate', style: 'emperor', seed: 2024, id: 'd:1' });
        const trace = [];
        for (let f = 0; f < 90; f++) { frame(dunk, ctx); if (f % 15 === 0) trace.push(dunk.particles.count, ctx.calls.fillRect); }
        const items = dunk.particles.pool.items.slice(0, dunk.particles.count).map((p) => [p.x, p.y, p.life, p.kind]);
        return fnv(JSON.stringify([trace, items]));
      };
      const before = rc();
      const a = run(), b = run();
      return { ok: a === b && rc() === before, a, b, randCalls: rc() - before };
    });
  },

  // every tier x Style x material draws on a stub canvas without throwing, also at every quality and reduced settings
  noThrowAnywhere() {
    return withEnv(() => {
      let n = 0, fail = null;
      try {
        for (const mat of ['court', 'concrete', 'stone']) for (const quality of ['low', 'high']) withFx({ quality, reducedFlash: quality === 'low', reducedMotion: quality === 'low' }, () => {
          const { dunk } = rig({ surfaceAt: () => mat }), ctx = mockCtx();
          for (const tier of TIERS) for (const style of STYLES) {
            fail = `${mat} ${quality} ${tier} ${style}`;
            dunk.test({ tier, style, seed: ++n, originStyle: style === 'copycat' ? 'giant' : undefined, kind: n % 3 ? 'dunk' : 'air' });
          }
          frame(dunk, ctx, 40);
          for (const ev of [...dunk.craters.values()].slice(0, 3)) dunk.drawAt(ctx, { id: ev.id ?? 'x', ...ev.imp, who: null }, 1.2);
          fail = null;
        });
      } catch (e) { return { ok: false, fail, error: String(e && e.stack || e) }; }
      return { ok: fail === null && n === 3 * 2 * 36, n };
    });
  },

  // a late joiner: sync() draws the craters of play.impacts.recent() that are still alive - no sound, no particles
  lateJoinSync() {
    return withEnv(() => {
      const { dunk, anime, sfx } = rig();
      const mk = (id, age, tier = 'super') => ({ id, t: anime.t - age, tick: 0, who: anime.me, hoop: 0, pos: { x: 8, y: 25 }, dir: { x: 1, y: 0 }, kind: 'dunk', tier, intensity: 0.8, style: 'flash', radius: 8, seed: 11 + age, affected: [] });
      const list = [mk('old:1', 1.5), mk('old:2', 2.5, 'ultimate'), mk('dead:1', 30), mk('fresh:1', 0.05)];
      const d2 = installDunkFx(anime, { arena: false, surfaceAt: () => 'court', now: () => anime.t, noHooks: true, playImpact: (o) => sfx.push(o), recent: () => list });
      const n = d2.sync(0.25);                                  // (install already synced once: n may be 0)
      const ctx = mockCtx();
      frame(d2, ctx, 3);
      const again = d2.sync(0.25);
      return { ok: n + d2.stats.ingested >= 2 && again === 0 && d2.recs.length === 2 && d2.particles.count === 0 && sfx.length === 0 && ctx.calls.fillRect + ctx.calls.drawImage > 0, n, again, recs: d2.recs.length, parts: d2.particles.count, sfx: sfx.length, ingested: d2.stats.ingested };
    });
  },

  // the bus path (play:dunk.impact, act:start / act:phase, ragdoll start / end) and the dev helper do not throw
  busAndHandlers() {
    return withEnv(() => {
      const handlers = new Map();
      const bus = { on(t, f) { (handlers.get(t) || handlers.set(t, []).get(t)).push(f); return () => {}; }, emit(t, e) { for (const f of handlers.get(t) || []) f(e); } };
      const { dunk, me, o1 } = rig({ bus });
      const ctx = mockCtx();
      let err = null;
      try {
        bus.emit('act:start', { act: 'dunk', who: me, t: 10 });
        bus.emit('act:phase', { act: 'dunk', who: me, phase: 'gather', t: 10.1 });
        frame(dunk, ctx, 10);
        bus.emit('act:phase', { act: 'dunk', who: me, phase: 'rise', t: 10.3 });
        frame(dunk, ctx, 10);
        bus.emit('act:phase', { act: 'dunk', who: me, phase: 'finish', t: 10.5 });
        bus.emit('play:dunk.impact', { id: 'bus:1', t: 10.5, tick: 1, who: me, hoop: 0, pos: { x: 6, y: 25 }, dir: { x: 1, y: 0 }, kind: 'dunk', tier: 'ultimate', intensity: 1, style: 'phantom', radius: 8, seed: 31, affected: [{ who: o1, tier: 'heavy', dir: { x: 1, y: 0 }, dist: 4, to: { x: 12, y: 25 }, dur: 1 }] });
        bus.emit('play:ragdoll.start', { who: o1, by: me, tier: 'heavy', from: { x: 6, y: 25 }, to: { x: 12, y: 25 }, dur: 1 });
        frame(dunk, ctx, 60);
        bus.emit('play:ragdoll.end', { who: o1 });
        bus.emit('act:end', { act: 'dunk', who: me, t: 11 });
        frame(dunk, ctx, 30);
        bus.emit('layer:reset', {});
        frame(dunk, ctx, 5);
        dunk.test({ viaBus: true, tier: 'power', style: 'lock', seed: 4 });
      } catch (e) { err = String(e && e.stack || e); }
      return { ok: !err && dunk.stats.ingested >= 1 && dunk.stats.anticip >= 1, err, ingested: dunk.stats.ingested, anticip: dunk.stats.anticip };
    });
  },
  // request 14: every Style resolves to its OWN dunk variant (never neutral), and the variants differ in shape and timing,
  // not only in colour: a structural signature (fracture kind, depression, edge, delay, build, secondary pressure, marks,
  // particles) is unique per Style, and so is the crater geometry from one seed
  everyStyleOwnVariant() {
    return withEnv(() => {
      const bad = [], sigs = new Map(), geo = new Map(), dup = [];
      for (const id of ALL_STYLE_IDS) {
        const v = variantFor(id);
        if (!v || v.id !== id || v.id === 'neutral') { bad.push(id); continue; }
        const cp = v.cp;
        const sig = [v.crack, v.shock, v.k4, cp ? [cp.dep, cp.edge, cp.delay, cp.build, cp.life, cp.depth, cp.flash, (cp.sec || []).map((e) => e.at).join('/'), (cp.freeze || []).join('/')].join(':') : '-', (v.p4 || []).join('+'), v.shape].join('|');
        if (sigs.has(sig)) dup.push(`${sigs.get(sig)}=${id}`); else sigs.set(sig, id);
        const imp = { R: 6, Rd: 3.4, v, mat: { shapes: [0], frag: ['#888888'] }, tn: 2, tier: 'super', seed: 4242, D: 1.7, dirA: 0.3 };
        const h = fnv(geom(makeCrater(imp)));
        if (geo.has(h)) dup.push(`geom ${geo.get(h)}=${id}`); else geo.set(h, id);
      }
      const vol4 = ALL_STYLE_IDS.slice(12), composed = vol4.filter((id) => variantFor(id).cp && variantFor(id).own).length;
      return { ok: !bad.length && !dup.length && ALL_STYLE_IDS.length >= 57 && composed === vol4.length && !!variantFor('star').cp && !!variantFor('giant').cp, n: ALL_STYLE_IDS.length, composed, bad, dup };
    });
  },

  // every Style's whole impact (crater, marks, particles, timing) on a stub canvas: no throw at low and high quality, no
  // Math.random, the same draw trace twice from the same seeds, and the pools empty after the longest crater
  everyStyleDrawsDeterministic() {
    return withEnv((rc) => {
      const trace = (quality) => withFx({ quality, reducedFlash: false, reducedMotion: false }, () => {
        const { dunk } = rig(), ctx = mockCtx(), out = [];
        let n = 0;
        for (const style of ALL_STYLE_IDS) {
          dunk.test({ id: `s4:${style}`, tier: n % 2 ? 'super' : 'ultimate', style, seed: 900 + n++ });
          for (let f = 0; f < 50; f++) { ctx.calls.fillRect = 0; frame(dunk, ctx); if (f % 5 === 0) out.push(ctx.calls.fillRect); }
          for (let f = 0; f < 400; f++) dunk.update(1 / 60, 1 / 60);
        }
        frame(dunk, ctx, 60);
        return { h: fnv(out.join(',')), left: dunk.recs.length + dunk.particles.count };
      });
      let a, b, lo, err = null;
      try { a = trace('high'); b = trace('high'); lo = trace('low'); } catch (e) { err = String(e && e.stack || e); }
      return { ok: !err && a.h === b.h && a.left === 0 && lo.left === 0 && rc() === 0, err, a: a?.h, b: b?.h, low: lo?.h, mathRandom: rc() };
    });
  },
  // request 14 primitives: the live kit's new shapes and particle options are pure functions of (lt, seed): the same
  // call draws the same rects twice, no Math.random, no throw; attract / repel / anchor / size and alpha curves move
  // and change what is drawn
  primitivesPure() {
    return withEnv((rc) => {
      const me = athlete('me', 40, 25);
      me.J = { head: { x: 40, y: 25, z: 5.6 }, hand: { '-1': { x: 39, y: 25, z: 3.4 }, 1: { x: 41, y: 25, z: 3.4 } } };
      const g = createVfx({ W: 480, H: 270, engine: { PPF: 8 } });
      const trace = (lt) => {
        const rects = [], ctx = mockCtx();
        ctx.fillRect = (x, y, w, h) => rects.push(`${Math.round(x)},${Math.round(y)},${w},${h}`);
        g.begin(ctx, null, { x: 0, y: 0 }, 'front', lt, 1, 1);
        g.taper({ x0: 40, y0: 25, z0: 2, x1: 44, y1: 26, z1: 3, w0: 3, w1: 1, col: '#ffffff' });
        g.curved({ x: 40, y: 25, r: 3, a0: lt * 2, span: 1.2, w: 2, col: '#ff0000' });
        g.wisp({ x: 40, y: 25, z: 1, h: 18, w: 5, lt, seed: 7 });
        g.digital({ x: 42, y: 24, z: 2, w: 14, h: 3, lt, seed: 9 });
        g.seam({ x0: 38, y0: 25, x1: 44, y1: 25, open: Math.min(1, lt * 3), w: 8, lt, seed: 3 });
        g.waveform({ x: 40, y: 25, z: 4, len: 16, amp: 3, ph: lt * 10, col: '#00ffff' });
        g.tendril({ x: 40, y: 25, tx: 44, ty: 24, tz: 4, w0: 5, w1: 1, bend: 0.4, tension: 0.6, extend: Math.min(1, lt * 2), lt, segs: 10, seed: 4, cols: ['#100810', '#802030', '#ff5060'] });
        g.elastic({ x0: 36, y0: 25, z0: 2, x1: 46, y1: 25, z1: 2, lt, k: 26, damp: 5, sag: 6, w: 3, cols: ['#401020', '#ff60a0'] });
        const n0 = rects.length;
        for (const shape of ['taper', 'curve', 'wisp', 'digi', 'wave']) g.parts({ x: 40, y: 25, z: 1, n: 10, seed: 11, lt, life: 0.8, speed: 6, up: 3, grav: 10, shape, size: 3, cols: ['#ffffff', '#ff8000'] });
        const n1 = rects.length;
        g.parts({ x: 40, y: 25, n: 12, seed: 5, lt, life: 1, speed: 6, size: 2, sizeC: [0.5, 2, 0], alphaC: [1, 0.5], attract: { x: 40, y: 25, k: 4 } });
        g.parts({ x: 40, y: 25, n: 12, seed: 5, lt, life: 1, speed: 0, size: 2, repel: { x: 40.5, y: 25, k: 3, r: 6 } });
        g.parts({ n: 8, seed: 6, lt, life: 1, speed: 2, size: 2, anchor: { who: me, joint: 'hand', side: 1 } });
        g.end();
        return { h: fnv(rects.join(';')), n: rects.length, shapes: n1 - n0, prims: n0 };
      };
      let a, b, c2, err = null;
      try { a = trace(0.3); b = trace(0.3); c2 = trace(0.55); } catch (e) { err = String(e && e.stack || e); }
      return { ok: !err && a.h === b.h && a.h !== c2.h && a.prims > 50 && a.shapes > 20 && rc() === 0, err, a, c: c2 && c2.h, mathRandom: rc() };
    });
  },
};
