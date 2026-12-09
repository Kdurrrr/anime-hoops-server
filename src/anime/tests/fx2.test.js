// fx2 (directive 08 VFX: src/anime/fx/v2.js and friends), headless: `node tools/anime-test.mjs fx2`.
// Pooling caps, determinism (and no Math.random), the D unit under zoom, quality scaling, path trails that follow the
// real curve, observer-honest visibility, flash limiting, goldLayer, and every profile drawing on a fake canvas.
import { createV2 } from '../fx/v2.js';
import { Q, setFx, BUDGETS } from '../fx/quality.js';
import { dOf, dPx, D0 } from '../fx/dscale.js';
import { LAYERS } from '../fx/layers.js';
import { defineV } from '../fx/prims.js';
import { profile2, goldLayer, PROFILE_IDS, GIANT_PALETTES } from '../fx/profiles2.js';

// ---------------------------------------------------------------- fakes
function mockCtx() {
  const calls = { fillRect: 0, clip: 0, rect: 0, drawImage: 0 };
  const c = {
    calls, globalAlpha: 1, fillStyle: '#000', globalCompositeOperation: 'source-over', canvas: { width: 480, height: 270 },
    fillRect() { calls.fillRect++; }, setTransform() {}, save() {}, restore() {}, beginPath() {}, rect() { calls.rect++; }, clip() { calls.clip++; },
    drawImage() { calls.drawImage++; }, translate() {}, scale() {}, clearRect() {}, getContext() { return c; }, createPattern() { return {}; },
  };
  return c;
}
const J2 = (x, y, z) => ({ x, y, z });
function athlete(name, x, y, sh = 0.75) {
  const p = { name, pos: { x, y }, vel: { x: 0, y: 0 }, facing: 0, z: 0, d: { shoulderHalf: sh, chestZ: 4.5 }, J: {}, feet: [{ side: -1, planted: true, x, y }, { side: 1, planted: true, x, y }] };
  pose(p);
  return p;
}
function pose(p) {
  const { x, y } = p.pos, J = p.J;
  J.hipC = J2(x, y, 3.2); J.chest = J2(x, y, 4.5); J.head = J2(x, y, 5.8); J.shC = J2(x, y, 5);
  J.sh = { [-1]: J2(x - 0.7, y, 5), 1: J2(x + 0.7, y, 5) }; J.elbow = { [-1]: J2(x - 0.9, y, 4), 1: J2(x + 0.9, y, 4) };
  J.hand = { [-1]: J2(x - 1, y, 3.2), 1: J2(x + 1, y, 3.2) }; J.knee = { [-1]: J2(x - 0.3, y, 1.6), 1: J2(x + 0.3, y, 1.6) }; J.hip = { [-1]: J2(x - 0.3, y, 3), 1: J2(x + 0.3, y, 3) };
  for (const f of p.feet) { f.x = x + f.side * 0.3; f.y = y; }
}
function makeV2(seed = 7, extra = {}) {
  const cam = { x: 0, y: 0 };
  const core = { PPF: 8, HZ: 0.42, Q, get cam() { return cam; } };
  const balls = extra.balls || [];
  const v2 = createV2(core, { seed, getW: () => 480, getH: () => 270, getBalls: () => balls, ...extra });
  return { v2, core, cam, balls };
}
function withQuality(q, fn) { const was = { quality: Q.quality, reducedFlash: Q.reducedFlash, reducedMotion: Q.reducedMotion, reducedCine: Q.reducedCine }; setFx({ quality: q, reducedFlash: false, reducedMotion: false, reducedCine: false }); try { return fn(); } finally { setFx(was); } }
// walk an athlete round a circle (radius R ft, speed ft/s) for `secs`, stepping v2
function circleRun(v2, p, { secs = 2, R = 6, speed = 14, cx = 40, cy = 40, dt = 1 / 60, each } = {}) {
  let a = 0;
  for (let t = 0; t < secs; t += dt) {
    a += (speed / R) * dt;
    p.pos.x = cx + Math.cos(a) * R; p.pos.y = cy + Math.sin(a) * R;
    p.vel.x = -Math.sin(a) * speed; p.vel.y = Math.cos(a) * speed; p.facing = Math.atan2(p.vel.y, p.vel.x);
    pose(p);
    if (each) each(t);
    v2.update(dt, dt);
  }
}
const hashOf = (arr) => { let h = 0x811c9dc5 >>> 0; const s = JSON.stringify(arr); for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 0x01000193) >>> 0; } return h.toString(16); };

export const tests = {
  // the pool never grows past the quality cap, one owner never passes its cap, overflow is counted, not thrown
  poolCaps() {
    return withQuality('high', () => {
      const { v2 } = makeV2();
      profile2('emperor');
      for (let i = 0; i < 600; i++) v2.burst('emperor.spark', 40, 40, 2, { n: 10 });
      const cap = BUDGETS.high.v2Particles, c1 = v2.prims.count, load1 = v2.prims.load, items = v2.prims.pool.items.length;
      const owner = { visible: true };
      v2.clear();
      for (let i = 0; i < 100; i++) v2.burst('emperor.frag', 40, 40, 2, { n: 10, owner });
      const own = v2.prims.ownerCount(owner);
      setFx({ quality: 'low' });
      for (let i = 0; i < 600; i++) v2.burst('emperor.spark', 40, 40, 2, { n: 10 });
      const cLow = v2.prims.count, loadLow = v2.prims.load;
      // the budget is a draw-cost budget: big shockwaves fill it far sooner than sparks
      v2.clear(); setFx({ quality: 'high' });
      profile2('giant');
      for (let i = 0; i < 200; i++) v2.burst('giant.directive.bigShock', 40, 40, 0, { n: 5 });
      const shocks = v2.prims.count, loadShock = v2.prims.load;
      const ok = load1 <= cap && c1 > 0.3 * cap && items <= cap && own === BUDGETS.high.v2PerOwner && cLow <= BUDGETS.low.v2Particles && loadLow <= BUDGETS.low.v2Particles
        && loadShock <= cap * 1.25 && shocks < 60 && v2.prims.dropped > 0;
      return { ok, live: c1, load: load1, cap, items, own, ownerCap: BUDGETS.high.v2PerOwner, cLow, loadLow, shocks, loadShock, dropped: v2.prims.dropped };
    });
  },

  // same seed + same calls = the same particles, and fx2 never touches Math.random; another seed differs
  determinism() {
    return withQuality('high', () => {
      const run = (seed) => {
        const { v2 } = makeV2(seed);
        const p = athlete('Det', 40, 40), o = athlete('Opp', 46, 40);
        const au = v2.aura(p, 'emperor', 'max', { base: false, threats: () => [o] });
        const au2 = v2.aura(o, 'giant', 'awakened', { base: false });
        const tr = v2.trail(o, v2.profile('phantom').passTrail);
        circleRun(v2, p, { secs: 1.5, each: (t) => { if (Math.abs(t - 0.5) < 0.008) { v2.impact('emperor', 'steal', { x: 40, y: 40, z: 0, dir: 0 }, p, au); au2.react('land'); } } });
        tr.stop();
        return { snap: v2.prims.snapshot(), path: v2.trails.path(au.trail).map((s) => [+s.x.toFixed(3), +s.y.toFixed(3)]), th: au.th.length, counts: v2.counts() };
      };
      const real = Math.random;
      let calls = 0;
      Math.random = () => { calls++; return real(); };
      let a, b, c;
      try { a = run(11); b = run(11); c = run(12); } finally { Math.random = real; }
      const ha = hashOf(a), hb = hashOf(b), hc = hashOf(c);
      return { ok: ha === hb && ha !== hc && calls === 0 && a.snap.length > 20, sameSeed: ha === hb, otherSeed: ha !== hc, mathRandomCalls: calls, live: a.snap.length, trailPts: a.path.length };
    });
  },

  // D follows the athlete's shoulders; sizes in D become feet x D; pixels follow the camera zoom, not the window
  dScaling() {
    return withQuality('high', () => {
      const small = athlete('S', 40, 40, 0.65), big = athlete('B', 60, 40, 0.95);
      const dS = dOf(small), dB = dOf(big);
      const { v2, core, cam } = makeV2();
      defineV('t.size', { kind: 'shock', size: [1, 1], life: [1, 1], vary: 0 });
      v2.burst('t.size', 40, 40, 0, { n: 1, anchor: small }); v2.burst('t.size', 60, 40, 0, { n: 1, anchor: big });
      const [ps, pb] = v2.prims.pool.items;
      const ratioFt = pb.size / ps.size, ratioD = dB / dS;
      const px1 = dPx(big, core, 1);
      cam.zoom = 2; const px2 = dPx(big, core, 1);
      v2.prims.setupProj(); const span2 = v2.prims.PX(41) - v2.prims.PX(40);
      cam.zoom = 1; v2.prims.setupProj(); const span1 = v2.prims.PX(41) - v2.prims.PX(40);
      const ok = Math.abs(ratioFt - ratioD) < 1e-6 && Math.abs(ps.size - dS) < 1e-6 && Math.abs(px2 / px1 - 2) < 1e-9 && Math.abs(span2 / span1 - 2) < 1e-9 && span1 === 8 && dOf(null) === D0;
      return { ok, dSmall: dS, dBig: dB, sizeFt: [ps.size, pb.size], px: [px1, px2], ftPx: [span1, span2] };
    });
  },

  // low quality spawns fewer particles than high for the same aura, the same seconds (each profile)
  lowQualityFewer() {
    const counts = {};
    let ok = true;
    for (const id of PROFILE_IDS) {
      const n = {};
      for (const q of ['low', 'medium', 'high']) {
        withQuality(q, () => {
          const { v2 } = makeV2(3);
          const p = athlete('Q', 40, 40), o = athlete('O', 46, 42);
          v2.aura(p, id, 'max', { base: false, threats: () => [o] });
          circleRun(v2, p, { secs: 3 });
          v2.impact(id, Object.keys(v2.profile(id).impacts)[0], { x: 40, y: 40, z: 0, dir: 0, tx: 50, ty: 40, tz: 4 }, p);
          n[q] = v2.prims.spawned;
        });
      }
      counts[id] = n;
      if (!(n.low < n.medium && n.medium < n.high && n.low <= n.high * 0.6)) ok = false;
    }
    return { ok, counts };
  },

  // a trail along a circle stays on the circle (not a straight line behind the facing), with curvature ~ 1/R
  pathTrailCurved() {
    return withQuality('high', () => {
      const { v2 } = makeV2();
      const p = athlete('T', 46, 40), R = 6;
      const tr = v2.trail(p, { style: 'ribbon', joint: 'base', width: 0.2, life: 1.2, minDist: 0.3 });
      circleRun(v2, p, { secs: 1.5, R, speed: 12 });
      const path = v2.trails.path(tr);
      const off = path.map((s) => Math.abs(Math.hypot(s.x - 40, s.y - 40) - R));
      const maxOff = Math.max(...off);
      const head = path[0], tail = path[path.length - 1];
      const chord = Math.hypot(head.x - tail.x, head.y - tail.y);
      let arc = 0; for (let i = 1; i < path.length; i++) arc += Math.hypot(path[i].x - path[i - 1].x, path[i].y - path[i - 1].y);
      const curv = path.slice(2).map((s) => s.curv), meanCurv = curv.reduce((a, b) => a + b, 0) / curv.length;
      // the sagitta: how far the middle of the trail sits off the straight head-tail line (0 for a straight trail)
      const mid = path[path.length >> 1], ux = (head.x - tail.x) / chord, uy = (head.y - tail.y) / chord;
      const sag = Math.abs((mid.x - tail.x) * uy - (mid.y - tail.y) * ux);
      const fields = ['x', 'y', 'z', 'age', 'speed', 'facing', 'width', 'alpha', 'curv', 'vis'].every((k) => k in head);
      return { ok: path.length > 20 && maxOff < 0.05 && arc > chord * 1.15 && sag > 1.5 && Math.abs(meanCurv - 1 / R) < 0.06 && fields, samples: path.length, maxOff, arc, chord, sag, meanCurv, expect: 1 / R };
    });
  },

  // a hidden player's aura, trail, footsteps and threads reveal nothing to the observer
  visibilityHonest() {
    return withQuality('high', () => {
      const { v2 } = makeV2();
      const p = athlete('Ghost', 40, 40), o = athlete('Watcher', 46, 40);
      let hidden = false;
      v2.setObserverVisible((q) => !(hidden && q === p));
      const au = v2.aura(p, 'phantom', 'max', { base: false });
      const em = v2.aura(o, 'emperor', 'max', { base: false, threats: () => [p] });
      circleRun(v2, p, { secs: 2 });
      const before = v2.prims.spawned, ghostBefore = v2.prims.ownerCount(au), trailBefore = v2.trails.path(au.trail).filter((s) => s.vis).length;
      hidden = true;
      const ownBefore = v2.prims.ownerCount(au);
      circleRun(v2, p, { secs: 1, each: () => { o.pos.x = 46; pose(o); } });
      // every emission in the hidden second came from the watcher's aura, none from the ghost's
      let ghostSpawn = 0;
      for (let i = 0; i < v2.prims.pool.n; i++) { const q = v2.prims.pool.items[i]; if (q.owner === au && q.age < 0.9) ghostSpawn++; }
      const path = v2.trails.path(au.trail), visHidden = path.filter((s) => s.age < 0.9 && s.vis).length;
      const threadsAtGhost = em.th.filter((t) => t.q === p).length;
      au.react('reappear');                                   // explicit reactions also stay silent while hidden
      const afterReact = v2.prims.ownerCount(au);
      return { ok: before > 0 && ghostBefore > 0 && trailBefore > 0 && ghostSpawn === 0 && visHidden === 0 && threadsAtGhost === 0 && au.visible === false && afterReact <= ownBefore, before, ghostBefore, trailBefore, ownBefore, ghostSpawn, visHidden, threadsAtGhost, afterReact };
    });
  },

  // flashes are rate-limited (never more than ~3 a second; 1 a second with reduced flash)
  flashLimit() {
    const run = (rf) => withQuality('high', () => {
      setFx({ reducedFlash: rf });
      const { v2 } = makeV2();
      profile2('emperor');
      for (let i = 0; i < 60; i++) { v2.burst('emperor.eye', 40, 40, 4, { n: 1 }); v2.update(1 / 60, 1 / 60); }
      return v2.prims.flashes;
    });
    const normal = run(false), reduced = run(true);
    return { ok: normal <= 3 && normal >= 2 && reduced <= 1, normal, reduced };
  },

  // goldLayer keeps the borrowed effect whole and adds gold; the four profiles differ in more than colour
  goldAndDistinct() {
    const base = [{ v: 'emperor.shock' }, { shake: 2 }];
    const g = goldLayer(base);
    const em = profile2('emperor'), gp = goldLayer(em);
    const keeps = g.slice(0, 2).every((a, i) => a === base[i]) && g.length > base.length && gp.comps.slice(0, em.comps.length).every((c, i) => c === em.comps[i]) && gp.comps.length > em.comps.length;
    const classic = goldLayer({ id: 'lab.lock', outline: { cols: ['#54225f', '#a44dff'] }, react: { steal: [{ burst: 'x' }] } });
    const sig = PROFILE_IDS.map((id) => { const P = profile2(id); return [P.trail.style, P.restrain, P.clocks.fast, P.comps.map((c) => c.type).sort().join()].join('|'); });
    const distinct = new Set(sig).size === 4 && new Set(PROFILE_IDS.map((id) => profile2(id).trail.style)).size === 4;
    const giants = Object.keys(GIANT_PALETTES).map((k) => profile2('giant', { palette: k }).palette.main);
    return { ok: keeps && distinct && classic.particles.length === 1 && classic.react.steal.length > 1 && giants.length === 2 && giants[0] !== giants[1], keeps, distinct, sig, giants };
  },

  // every profile at max draws every layer on a fake canvas; the ball keep-out clip is applied over the ball
  drawAllLayers() {
    return withQuality('high', () => {
      const ball = { x: 41, y: 40, z: 3 };
      const { v2, cam } = makeV2(5, { balls: [ball] });
      cam.x = 40 * 8 - 240; cam.y = 40 * 8 - 135;
      const ps = PROFILE_IDS.map((id, i) => { const p = athlete(id, 40 + i * 3, 40); v2.aura(p, id, 'max', { base: false, threats: () => [] }); return p; });
      const c = mockCtx();
      let drawnLayers = 0;
      for (let f = 0; f < 90; f++) {
        ps.forEach((p, i) => { p.pos.x = 40 + i * 3 + Math.sin(f / 10); p.vel.x = Math.cos(f / 10) * 10; pose(p); });
        v2.update(1 / 60, 1 / 60);
        if (f === 30) for (const id of PROFILE_IDS) for (const name of Object.keys(v2.profile(id).impacts)) v2.impact(id, name, { x: 42, y: 40, z: 0, dir: 0, tx: 50, ty: 40, tz: 4 }, ps[0]);
        for (const L of ['env', 'decal', 'shadow', 'groundAura']) v2.draw(L, c);
        v2.draw('lower', c, ps, false); v2.draw('bodyAura', c, ps, false); v2.draw('bodyAura', c, ps, true); v2.draw('fore', c, ps, true);
        v2.draw('air', c); v2.draw('screen', c);
        drawnLayers++;
      }
      return { ok: c.calls.fillRect > 1000 && c.calls.clip > 0 && LAYERS.length === 12 && v2.prims.count > 0, fillRect: c.calls.fillRect, clips: c.calls.clip, live: v2.counts(), frames: drawnLayers };
    });
  },

  // fx/index.js builds fx.v2 and draws it through the hooks (a document shim, as play-view does)
  integration() {
    const saved = globalThis.document;
    globalThis.document = { createElement: () => mockCtx() };
    return import('../fx/index.js').then(({ createFx }) => {
      try {
        const ctx = mockCtx(), cam = { x: 0, y: 0 };
        const fx = createFx({ getCam: () => cam, ctx, lctx: mockCtx(), getBalls: () => [] });
        const p = athlete('I', 30, 30);
        const au = fx.v2.aura(p, 'copycat', 'awakened', { profileOpts: {} });
        au.setAccents(['#22e978']);
        for (let i = 0; i < 30; i++) { fx.update(1 / 60, 1 / 60); fx.draw('ground', ctx); fx.draw('under', ctx, [p]); fx.draw('over', ctx, [p]); fx.draw('air', ctx); fx.draw('screen', ctx, 480, 270); }
        const n = fx.v2.counts();
        const baseOk = !!au.base && fx.counts().auras === 1;
        fx.clear();
        return { ok: baseOk && n.particles > 0 && fx.v2.counts().particles === 0, counts: n, baseOk };
      } finally { if (saved === undefined) delete globalThis.document; else globalThis.document = saved; }
    });
  },
};
