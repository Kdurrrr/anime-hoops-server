// fx3 (directive 10 VFX: src/anime/fx/v3.js, profiles3.js, materials.js, corrupt.js, cues.js, route.js, cosmic.js and
// the four volume III dunk variants), headless: `node tools/anime-test.mjs fx3`.
// The four profiles exist and differ (and so do their awakened forms), the materials move differently, draws are
// deterministic with no Math.random, the particle budgets scale per quality while the low setting keeps the telegraphs
// (route, marks, protection rings), inward particles really go inward, the corrupted overlay keeps the origin whole, the
// cue registry picks the right overlay per mode, the dunk variants for ace / star / gold / thief (+ stolen, + Phantom x
// Star) draw without throwing, Golden Eye has its cue, and no fx3 primitive draws an eye symbol.
import { createV2 } from '../fx/v2.js';
import { createV3, PASS_TRAILS } from '../fx/v3.js';
import { Q, setFx, BUDGETS } from '../fx/quality.js';
import { DEFS } from '../fx/prims.js';
import { profile3, PROFILE3_IDS, ZONE3_IDS, ZONE_LOOK, defineAll3 } from '../fx/profiles3.js';
import { MATERIALS, MATERIAL_IDS } from '../fx/materials.js';
import { corrupt, overlayActs, signatureOf, CORRUPT_PAL } from '../fx/corrupt.js';
import { createCues, modeOf } from '../fx/cues.js';
import { variantFor, STYLE_IDS } from '../fx/dunk/variants.js';
import { installDunkFx } from '../fx/dunk/index.js';
import { makeCrater } from '../fx/dunk/crater.js';

// ---------------------------------------------------------------- fakes
function mockCtx(log = null) {
  const calls = { fillRect: 0, clip: 0, drawImage: 0 };
  const c = {
    calls, globalAlpha: 1, fillStyle: '#000', globalCompositeOperation: 'source-over', canvas: { width: 480, height: 270 },
    fillRect(x, y, w, h) { calls.fillRect++; if (log) log.push(x | 0, y | 0, w | 0, h | 0); }, setTransform() {}, save() {}, restore() {}, beginPath() {}, rect() {}, clip() { calls.clip++; },
    drawImage() { calls.drawImage++; }, translate() {}, scale() {}, clearRect() {}, getContext() { return c; }, createPattern() { return {}; },
  };
  return c;
}
const J2 = (x, y, z) => ({ x, y, z });
function athlete(name, x, y) {
  const p = { name, pos: { x, y }, vel: { x: 0, y: 0 }, facing: 0, z: 0, d: { shoulderHalf: 0.75, chestZ: 4.5 }, J: {}, feet: [{ side: -1, planted: true, x, y }, { side: 1, planted: true, x, y }] };
  pose(p);
  return p;
}
function pose(p) {
  const { x, y } = p.pos, J = p.J, z = p.z || 0;
  J.hipC = J2(x, y, 3.2 + z); J.chest = J2(x, y, 4.5 + z); J.head = J2(x, y, 5.8 + z); J.shC = J2(x, y, 5 + z);
  J.sh = { [-1]: J2(x - 0.7, y, 5 + z), 1: J2(x + 0.7, y, 5 + z) }; J.elbow = { [-1]: J2(x - 0.9, y, 4 + z), 1: J2(x + 0.9, y, 4 + z) };
  J.hand = { [-1]: J2(x - 1, y, 3.2 + z), 1: J2(x + 1, y, 3.2 + z) }; J.knee = { [-1]: J2(x - 0.3, y, 1.6 + z), 1: J2(x + 0.3, y, 1.6 + z) }; J.hip = { [-1]: J2(x - 0.3, y, 3 + z), 1: J2(x + 0.3, y, 3 + z) };
  for (const f of p.feet) { f.x = x + f.side * 0.3; f.y = y; f.planted = z < 0.2; }
}
function make(seed = 7) {
  const cam = { x: 0, y: 0 };
  const core = { PPF: 8, HZ: 0.42, Q, get cam() { return cam; } };
  const balls = [], ghosts = [];
  const afterimage = (p, col, o) => ghosts.push([p.name, col, +(o.dx || 0).toFixed(3), +(o.dy || 0).toFixed(3)]);
  const v2 = createV2(core, { seed, getW: () => 480, getH: () => 270, getBalls: () => balls, afterimage });
  const v3 = createV3(v2, core, { afterimage });
  return { v2, v3, core, balls, ghosts };
}
function withQuality(q, fn, extra = {}) {
  const was = { quality: Q.quality, reducedFlash: Q.reducedFlash, reducedMotion: Q.reducedMotion, reducedCine: Q.reducedCine };
  setFx({ quality: q, reducedFlash: false, reducedMotion: false, reducedCine: false, ...extra });
  try { return fn(); } finally { setFx(was); }
}
function countRandom(fn) { const rnd = Math.random; let n = 0; Math.random = () => { n++; return rnd(); }; try { return [fn(), n]; } finally { Math.random = rnd; } }
const LAYERS = ['env', 'decal', 'shadow', 'groundAura', 'lower', 'body', 'ball', 'bodyAura', 'fore', 'air', 'screen', 'ui'];
const drawAll = (v2, c) => { for (const L of LAYERS) v2.draw(L, c, null, false); };
const fnv = (s) => { let h = 0x811c9dc5 >>> 0; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 0x01000193) >>> 0; } return h.toString(16); };
const rateHi = (P) => P.comps.filter((c) => c.type === 'emit').reduce((s, c) => s + c.rate[1], 0) + (P.base?.tongues || []).reduce((s, t) => s + t.rate[1], 0);

// a scene that exercises every fx3 part: four Styles running (sharp turns, a jump), awakened + zones, a route, the
// cosmic backdrop, Devour marks, ghosts, a false silhouette, speed lines, pass trails, a backboard, Golden Eye
function scene(seed, frames = 90, q = 'high') {
  return withQuality(q, () => {
    const { v2, v3, ghosts } = make(seed);
    const ps = PROFILE3_IDS.map((id, i) => athlete(`P${id}`, 20 + i * 12, 30));
    const opp = athlete('Opp', 70, 40), ball = { x: 30, y: 30, z: 3, J: null };
    const W = ps.map((p, i) => v3.aura(p, PROFILE3_IDS[i], 'max', { awakened: i % 2 === 1 }));
    W[0].setZone('ace.formless'); W[1].setZone('star.animalistic'); W[2].setZone('gold.vision'); W[3].setZone('thief.devour');
    const r = v3.route(ps[0]).set([{ x: 20, y: 30 }, { x: 26, y: 30 }, { x: 30, y: 36 }, { x: 36, y: 36 }, { x: 40, y: 30 }], { eligible: true });
    const r2 = v3.route(ps[1]).set([{ x: 32, y: 30 }, { x: 40, y: 26 }], { eligible: false });
    const cz = v3.cosmic({ center: ps[1], dur: 0 });
    v3.devour(ps[3], [opp]);
    v3.ghosts(ps[2], { col: '#100E12', dur: 1 });
    v3.falseSilhouette(ps[2], Math.PI / 2, {});
    v3.speedLines({ x: 30, y: 30, z: 2, dir: 0 }, { n: 10, col: '#EAF7FF' });
    const tr = v3.passTrail(ball, 'gold'), tr2 = v3.passTrail(ball, 'star'), mt = v3.meteorTrail(ps[1]);
    v3.backboard({ x: 5, y: 25, z: 10, dir: 0 });
    v3.goldenEye(ps[2], ball, 'lock');
    const c = mockCtx(), log = [];
    const c2 = mockCtx(log);
    for (let f = 0; f < frames; f++) {
      const dt = 1 / 60, t = f * dt;
      ps.forEach((p, i) => {
        const a = (f % 30 < 15 ? 1 : -1) * 0.9, sp = 12 + 6 * Math.min(1, t * 2);          // zig-zag: speed-ups and heading flips
        p.vel.x = Math.cos(a) * sp; p.vel.y = Math.sin(a) * sp; p.pos.x += p.vel.x * dt; p.pos.y += p.vel.y * dt;
        if (i === 1) { const zt = (f % 60) / 60; p.z = Math.max(0, 6 * Math.sin(Math.PI * zt)); p.vz = 6 * Math.PI * Math.cos(Math.PI * zt); }
        pose(p);
      });
      ball.x += 0.4; ball.y += 0.1;
      if (f === 30) r.execute(0.3);
      if (f === 60) r.execute(0.9);
      if (f === 75) { r.end(); r2.end(); cz.end(); }
      if (f === 40) v3.goldenEye(ps[2], ball, 'catch');
      v2.update(dt, dt);
      drawAll(v2, f === frames - 1 ? c2 : c);
    }
    tr.stop(); tr2.stop(); mt.stop();
    return { v2, v3, c, c2, log, ghosts, snap: v2.prims.snapshot(), counts: v2.counts(), spawned: v2.prims.spawned };
  });
}

export const tests = {
  // the four profiles exist, each with its own trail style, restraint, clocks, components and motion drives; the zone
  // looks exist; awakened adds complexity and stretch, with emission rates at most ~1.25x (not just more particles)
  profilesDistinct() {
    const sig = {}, awake = {}, trails = new Set();
    let ok = true;
    for (const id of PROFILE3_IDS) {
      const P = profile3(id), A = profile3(id, { awakened: true }), A2 = profile3(`${id}Awake`);
      if (!P || !A || A !== A2 || !P.comps.length || !P.trail || !P.motion || !P.impacts || !P.react) ok = false;
      sig[id] = [P.trail.style, P.restrain, P.clocks.fast, P.comps.map((c) => c.type).sort().join(','), Object.keys(P.motion).sort().join(',')].join('|');
      trails.add(P.trail.style);
      const rk = rateHi(A) / rateHi(P), stretch = A.base.tongues[0].stretch / (P.base.tongues[0].stretch ?? 0.3);
      awake[id] = { comps: [P.comps.length, A.comps.length], rateK: +rk.toFixed(2), stretch: +stretch.toFixed(2), trailW: +(A.trail.width / P.trail.width).toFixed(2) };
      if (!(A.comps.length > P.comps.length && rk <= 1.3 && stretch > 1.5 && A.trail.width > P.trail.width)) ok = false;
    }
    const zones = ZONE3_IDS.map((z) => !!profile3(z)), zoneIds = Object.keys(ZONE_LOOK).map((k) => profile3(k)?.id);
    const restrained = profile3('zone.animalisticStar').restrain > profile3('zone.animalistic').restrain && profile3('zone.animalisticStar').base === null;
    ok = ok && new Set(Object.values(sig)).size === 4 && trails.size === 4 && zones.every(Boolean) && zoneIds.every(Boolean) && restrained;
    return { ok, sig, awake, zones: ZONE3_IDS.length, zoneIds, restrained };
  },

  // the materials move differently (not recolours of one emitter): fire rises, embers and glass fall, shadows are
  // pulled in, glints stand still and lie flat, lightning is short-lived
  materialsDiffer() {
    const M = MATERIALS;
    const sig = MATERIAL_IDS.map((id) => [M[id].kind, M[id].gravity || 0, M[id].drag || 0, M[id].attract || 0, M[id].curl || 0, M[id].up?.[1] || 0, M[id].life[1]].join('|'));
    const ok = new Set(sig).size === MATERIAL_IDS.length && M.fire.up[0] > 1 && !M.fire.gravity && M.ember.gravity > 0 && M.glass.gravity > M.ember.gravity && M.glass.floor === 'bounce'
      && M.shadow.attract > 0 && M.tornShadow.attract > 0 && M.shadow.consume > 0 && M.lightning.life[1] < 0.1 && M.glint.speed[1] === 0 && M.glint.spread === 0 && M.goldShard.glint && M.dust.drag >= 3;
    return { ok, n: MATERIAL_IDS.length, distinct: new Set(sig).size };
  },

  // the same seed and calls draw the same pictures (particles, fill rects, ghosts); another seed differs; no Math.random
  deterministicDraws() {
    const [a, randA] = countRandom(() => scene(11, 80));
    const [b, randB] = countRandom(() => scene(11, 80));
    const [c3] = countRandom(() => scene(12, 80));
    const ha = fnv(JSON.stringify(a.snap)), hb = fnv(JSON.stringify(b.snap)), hc = fnv(JSON.stringify(c3.snap));
    const la = fnv(a.log.join(',')), lb = fnv(b.log.join(','));
    const ga = fnv(JSON.stringify(a.ghosts)), gb = fnv(JSON.stringify(b.ghosts));
    const ok = ha === hb && la === lb && ga === gb && ha !== hc && randA === 0 && randB === 0 && a.snap.length > 0 && a.log.length > 0;
    return { ok, snap: [ha, hb, hc], live: a.snap.length, fills: a.log.length / 4, ghosts: a.ghosts.length, mathRandom: randA + randB };
  },

  // budgets: fewer particles, ghosts, route dots and stars at low than at high; the low setting still draws the route
  // ribbon and both its markers, the Devour marks and the essential telegraph primitives (rings, beams, bolts)
  budgetsPerQuality() {
    const res = {};
    for (const q of ['low', 'medium', 'high']) {
      const s = scene(5, 70, q);
      res[q] = { spawned: s.spawned, ghosts: s.ghosts.length, fills: s.c.calls.fillRect + s.c2.calls.fillRect };
    }
    // low keeps the telegraphs: a lone route, a lone mark and a lone essential primitive all draw
    const low = withQuality('low', () => {
      const { v2, v3 } = make(3);
      const p = athlete('Ace', 30, 30), q2 = athlete('Opp', 40, 30);
      v3.route(p).set([{ x: 30, y: 30 }, { x: 36, y: 34 }], { eligible: true });
      const c = mockCtx(); v2.update(1 / 60, 1 / 60); drawAll(v2, c);
      const route = c.calls.fillRect;
      v3.clear(); v3.mark(q2, 'devour', 2); v2.update(0.2, 0.2);
      const c2 = mockCtx(); drawAll(v2, c2);
      v3.clear(); const n = v2.burst('ace.boltLong', 30, 30, 2, { n: 3 }) + v2.burst('star.ripple', 30, 30, 2, { n: 1 });
      return { route, mark: c2.calls.fillRect, essential: n };
    });
    const B = BUDGETS;
    const ok = res.low.spawned < res.medium.spawned && res.medium.spawned < res.high.spawned && res.low.ghosts <= res.high.ghosts && res.low.fills < res.high.fills
      && low.route > 20 && low.mark > 4 && low.essential === 4 && B.low.routeDots < B.high.routeDots && B.low.cosmicStars < B.high.cosmicStars && B.low.v3Ghosts < B.high.v3Ghosts;
    return { ok, res, low };
  },

  // inward: Thief's shadows / the corrupted absorption are pulled to their anchor and consumed there
  inwardConsume() {
    return withQuality('high', () => {
      const { v2 } = make(9);
      profile3('thief'); corrupt([]);
      const p = athlete('Thief', 40, 40);
      v2.play([{ v: 'thief.shadow', n: 12 }, { v: 'corrupt.absorb', n: 12, z: 1 }], { x: 40, y: 40, z: 0, dir: 0 }, p);
      const dist = () => { let s = 0; const sn = v2.prims.snapshot(); for (const q of sn) s += Math.hypot(q[1] - 40, q[2] - 40); return sn.length ? s / sn.length : 0; };
      const n0 = v2.prims.count, d0 = dist();
      for (let i = 0; i < 6; i++) v2.update(1 / 60, 1 / 60);
      const d1 = dist();
      for (let i = 0; i < 40; i++) v2.update(1 / 60, 1 / 60);
      const n2 = v2.prims.count;
      return { ok: n0 >= 20 && d1 < d0 && n2 < n0, n0, d0: +d0.toFixed(3), d1: +d1.toFixed(3), left: n2 };
    });
  },

  // the corrupted overlay keeps the stolen effect whole (its own actions and colours, in order) and only adds dark
  // violet accents; on a profile it keeps the inner (origin) outline tone; it never mutates its input
  corruptKeepsOrigin() {
    defineAll3();
    let ok = true;
    const out = {};
    for (const s of ['flash', 'jackpot', 'sniper', 'lock', 'emperor', 'copycat', 'giant', 'phantom', 'ace', 'star', 'gold', 'thief']) {
      const sig = signatureOf(s), before = JSON.stringify(sig), cor = corrupt(sig);
      const kept = sig.every((a, i) => cor[i] === a), extra = cor.slice(sig.length).map((a) => a.v);
      const allDefs = cor.every((a) => !a.v || DEFS.has(a.v));
      if (!sig.length || !kept || JSON.stringify(sig) !== before || !extra.includes('corrupt.ring') || !allDefs) ok = false;
      out[s] = sig.length;
    }
    const P = profile3('ace'), C = corrupt(P);
    const keepsInner = C.base.outline.cols[1] === P.base.outline.cols[1] && C.base.outline.cols[0] !== P.base.outline.cols[0] && P.comps.length < C.comps.length && C.impacts.drive.length > P.impacts.drive.length;
    const ringCols = DEFS.get('corrupt.ring').cols, violet = ringCols.includes(CORRUPT_PAL.violet);
    const borrowed = overlayActs('borrowed').length > 0, own = overlayActs('own').length === 0;
    ok = ok && keepsInner && violet && borrowed && own && corrupt(C) === C;
    return { ok, out, keepsInner, violet };
  },

  // the cue registry: one handler per prefix; own / borrowed / stolen pick the overlay; an origin with no handler still
  // shows its signature when borrowed or stolen (once per run and stage); a throwing handler is caught
  cueRegistry() {
    const played = [];
    const v2 = { play: (acts, at, who) => played.push({ n: acts.length, vs: acts.map((a) => a.v || Object.keys(a)[0]), who: who && who.name }), burst: () => 1 };
    const style = new Map();
    const errs = [];
    const cues = createCues({ v2, styleOf: (p) => style.get(p), report: (e) => errs.push(String(e)) });
    const ace = athlete('Ace', 10, 10), cat = athlete('Cat', 20, 10), thief = athlete('Thief', 30, 10), flash = athlete('Flash', 40, 10);
    style.set(ace, 'ace'); style.set(cat, 'copycat'); style.set(thief, 'thief'); style.set(flash, 'flash');
    const seen = [];
    cues.register('ace', (e, cx) => { seen.push([cx.mode, cx.name, cx.who.name]); cx.impact('drive'); });
    const ev = (type, who, id, extra = {}) => ({ type, t: 0, who, ab: { id }, ...extra });
    cues.dispatch(ev('ability:start', ace, 'ace.drive'));
    cues.dispatch(ev('ability:start', cat, 'ace.drive', { borrowed: { id: 'ace.drive', origin: 'ace', by: 'copycat' }, origin: 'ace' }));
    cues.dispatch(ev('ability:start', thief, 'ace.drive', { borrowed: { id: 'ace.drive', origin: 'ace', kind: 'stolen' }, origin: 'ace' }));
    cues.dispatch({ type: 'ace:drive', t: 0, who: ace });
    const base = profile3('ace').impacts.drive.length;
    const nOwn = played[0].n, nBor = played[1].n, nSto = played[2].n;
    // no handler: borrowed flash on Copycat -> signature only (Copycat's fx.js adds its own gold), stolen -> + overlay
    const before = played.length;
    cues.dispatch(ev('ability:start', cat, 'flash.blitz', { borrowed: { id: 'flash.blitz', origin: 'flash' }, origin: 'flash', run: { id: 1 } }));
    cues.dispatch(ev('ability:start', cat, 'flash.blitz', { borrowed: { id: 'flash.blitz', origin: 'flash' }, origin: 'flash', run: { id: 1 } }));
    cues.dispatch(ev('ability:start', thief, 'flash.blitz', { borrowed: { id: 'flash.blitz', origin: 'flash', stolen: true }, origin: 'flash', run: { id: 2 } }));
    const fb = played.slice(before).map((x) => x.vs[0]);
    const ownNone = cues.dispatch(ev('ability:start', flash, 'flash.blitz'));
    cues.register('star', () => { throw new Error('boom'); });
    const thrown = cues.dispatch(ev('ability:start', ace, 'star.skyLeap'));
    const modes = [modeOf({}, 'ace', 'ace'), modeOf({ borrowed: {} }, 'ace', 'copycat'), modeOf({ borrowed: {} }, 'ace', 'thief'), modeOf({}, 'star', 'phantom')];
    const ok = seen.length === 4 && seen[0][0] === 'own' && seen[1][0] === 'borrowed' && seen[2][0] === 'stolen' && seen[3][1] === 'drive'
      && nOwn === base && nBor > base && nSto > base && nSto !== nBor && fb.length === 3 && fb[0] === 'sig.flash.bolt' && fb[2] === 'corrupt.ring'
      && ownNone === false && thrown === true && cues.stats.errors === 1 && errs.length === 1 && cues.stats.fallback === 2
      && modes.join() === 'own,borrowed,stolen,guest';
    return { ok, seen, n: [nOwn, nBor, nSto, base], fallback: fb, stats: cues.stats, modes };
  },

  // the dunk variants: the four ids are registered and differ; stolen = the origin's look + the corrupted overlay;
  // borrowed keeps Copycat's gold; Phantom x Star carries the partner's own wave; every tier x new Style (and the
  // stolen / combo forms) draws without throwing at low and high, with a deterministic crater
  dunkVariants() {
    const ids = ['ace', 'star', 'gold', 'thief'];
    const vs = ids.map((id) => variantFor(id));
    const distinct = new Set(vs.map((v) => `${v.crack}|${v.shock}|${v.main}`)).size === 4 && ids.every((id) => STYLE_IDS.includes(id)) && vs.every((v, i) => v.id === ids[i]);
    const st = variantFor('thief', 'giant'), stAce = variantFor('thief', 'ace'), bor = variantFor('copycat', 'star'), cb = variantFor('star', null, 'phantom'), plain = variantFor('star');
    const forms = st.id === 'giant' && st.corrupt && !st.gold && stAce.id === 'ace' && stAce.corrupt && stAce.main === variantFor('ace').main && bor.id === 'star' && bor.gold && !bor.corrupt
      && cb.combo && cb.combo.col !== plain.main && !plain.combo && variantFor('thief').corrupt !== true;
    // draw everything on a stub canvas
    const doc = globalThis.document, rnd = Math.random;
    let rc = 0, fail = null, n = 0, hashes = [];
    globalThis.document = { createElement: () => mockCtx() };
    Math.random = () => { rc++; return rnd(); };
    try {
      for (const quality of ['low', 'high']) withQuality(quality, () => {
        const me = { name: 'me', pos: { x: 40, y: 25 }, vel: { x: 0, y: 0 }, z: 0, d: { shoulderHalf: 0.75 }, J: {} };
        const anime = { player: me, cam: { x: 0, y: 0 }, W: 480, H: 270, ear: { x: 40, y: 25 }, t: 10, hoops: [{ x: 5, y: 25, dir: 1 }], world: { athletes: [me] } };
        const dunk = installDunkFx(anime, { arena: false, surfaceAt: () => 'court', now: () => anime.t, noHooks: true, playImpact: () => {}, playRise: () => {} });
        const ctx = mockCtx();
        for (const tier of ['ordinary', 'power', 'super', 'ultimate']) for (const [style, originStyle, combo] of [['ace'], ['star'], ['gold'], ['thief'], ['thief', 'flash'], ['thief', 'giant'], ['copycat', 'gold'], ['star', null, 'phantom']]) {
          fail = `${quality} ${tier} ${style} ${originStyle || ''} ${combo || ''}`;
          dunk.test({ tier, style, originStyle: originStyle || undefined, combo: combo || undefined, seed: ++n, id: `v3:${n}` });
          for (let f = 0; f < 6; f++) { dunk.update(1 / 30, 1 / 30); dunk.drawGround(ctx); dunk.drawAir(ctx); dunk.post(ctx, 480, 270); }
        }
        if (ctx.calls.fillRect + ctx.calls.drawImage === 0) fail = 'nothing drawn';
        else fail = null;
      });
      // the same seed makes the same crater for each new Style
      for (const style of ids) {
        const mk = () => { const imp = { R: 6, Rd: 3.5, v: variantFor(style), mat: { shapes: [0], frag: ['#888'] }, tn: 2, tier: 'super', seed: 4242, D: 1.7, dirA: 0 }; return JSON.stringify(makeCrater(imp), (k, v) => (typeof v === 'number' ? Math.round(v * 1e4) : v)); };
        const a = mk(), b = mk();
        hashes.push(a === b ? fnv(a) : 'DIFF');
      }
    } catch (e) { return { ok: false, fail, error: String(e && e.stack || e) }; } finally { globalThis.document = doc; Math.random = rnd; }
    const ok = distinct && forms && fail === null && n === 2 * 4 * 8 && rc === 0 && !hashes.includes('DIFF') && new Set(hashes).size === 4;
    return { ok, distinct, forms, n, mathRandom: rc, cracks: vs.map((v) => v.crack), shocks: vs.map((v) => v.shock), hashes };
  },

  // Golden Eye (gold.goldenEye): the lock plays the glint pair and a beam from Gold's hands to the ball; the catch
  // plays the gold-white absorption burst
  goldenEyeCue() {
    return withQuality('high', () => {
      const { v2, v3 } = make(4);
      const g = athlete('Gold', 30, 30), ball = { x: 38, y: 33, z: 4 };
      const P = profile3('gold');
      const lock = P.impacts.goldenEyeLock, ctch = P.impacts.goldenEye;
      const s0 = v2.prims.spawned;
      const okLock = v3.goldenEye(g, ball, 'lock');
      const s1 = v2.prims.spawned;
      const okCatch = v3.goldenEye(g, ball, 'catch');
      const s2 = v2.prims.spawned;
      const names = v2.prims.snapshot().map((q) => q[0]);
      const ok = okLock && okCatch && s1 > s0 && s2 > s1 && lock.some((a) => a.v === 'gold.beam' && a.toTarget) && lock.filter((a) => a.v === 'gold.glint').length === 2
        && names.includes('gold.beam') && names.includes('gold.glint') && ctch.length >= 2;
      return { ok, lock: lock.map((a) => a.v), catch: ctch.map((a) => a.v || Object.keys(a)[0]), spawned: [s1 - s0, s2 - s1] };
    });
  },

  // art rules: no fx3 primitive draws the 'eye' symbol; every glint is a flat streak (speed 0, no spread); every action
  // any fx3 profile plays names a defined primitive
  artRules() {
    defineAll3(); corrupt([]);
    const fx3 = [...DEFS.values()].filter((D) => /^(ace|star|gold|thief|zone|corrupt|sig)\./.test(D.name));
    const eyes = fx3.filter((D) => D.symbol === 'eye').map((D) => D.name);
    const glints = fx3.filter((D) => /glint$/.test(D.name));
    const flat = glints.every((D) => D.speed[1] === 0 && D.spread === 0);
    const missing = [];
    const check = (acts, where) => { for (const a of acts || []) if (a.v && !DEFS.has(a.v)) missing.push(`${where}:${a.v}`); };
    for (const id of [...PROFILE3_IDS, ...ZONE3_IDS]) {
      for (const P of [profile3(id), PROFILE3_IDS.includes(id) ? profile3(id, { awakened: true }) : null]) {
        if (!P) continue;
        for (const [k, v] of Object.entries(P.impacts || {})) check(v, `${id}.${k}`);
        for (const [k, v] of Object.entries(P.react || {})) check(v, `${id}.react.${k}`);
        for (const [k, m] of Object.entries(P.motion || {})) check(m.acts, `${id}.motion.${k}`);
        for (const c of P.comps) if (c.def && !DEFS.has(c.def)) missing.push(`${id}.comp:${c.def}`);
      }
    }
    for (const t of Object.values(PASS_TRAILS)) if (t.spawn && !DEFS.has(t.spawn.def)) missing.push(`passTrail:${t.spawn.def}`);
    return { ok: fx3.length > 80 && eyes.length === 0 && glints.length >= 3 && flat && missing.length === 0, defs: fx3.length, eyes, glints: glints.length, missing };
  },

  // reduced settings: the cosmic overlay never passes 0.5 alpha, reduced cinematics halves it; reduced motion keeps the
  // route and the backdrop drawing; clear() empties every fx3 part
  reducedAndClear() {
    const run = (extra) => withQuality('high', () => {
      const { v2, v3 } = make(2);
      const p = athlete('Star', 30, 30);
      let maxA = 0;
      const c = mockCtx();
      const orig = c.fillRect;
      c.fillRect = function (x, y, w, h) { if (w >= 480 && h >= 270) maxA = Math.max(maxA, this.globalAlpha); return orig.call(this, x, y, w, h); };
      v3.cosmic({ center: p, alpha: 0.9 });
      v3.route(p).set([{ x: 30, y: 30 }, { x: 34, y: 30 }], { eligible: true });
      for (let i = 0; i < 30; i++) { v2.update(1 / 60, 1 / 60); drawAll(v2, c); }
      const before = v3.counts();
      v3.clear();
      const after = v3.counts();
      return { maxA: +maxA.toFixed(3), fills: c.calls.fillRect, before, after };
    }, extra);
    const n = run({}), rc = run({ reducedCine: true }), rm = run({ reducedMotion: true });
    const cleared = Object.values(n.after).every((x) => x === 0) && n.before.v3Routes === 1 && n.before.v3Cosmic === 1;
    const ok = n.maxA > 0 && n.maxA <= 0.5 && rc.maxA <= n.maxA * 0.55 + 0.01 && rm.fills > 0 && cleared;
    return { ok, normal: n.maxA, reducedCine: rc.maxA, reducedMotionFills: rm.fills, cleared };
  },
};
