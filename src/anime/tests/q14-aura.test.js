// Request 14 s.13-14 (the aura and Zone engineer): the aura state machine, the motion response, the six families, the
// composition of a Style's aura with a Zone's accents, and the Zone accent kinds. Headless:
//   node tools/anime-test.mjs q14-aura
//
//   states       idle < walk < sprint < ability < ultimate under one level; activation flares then settles; an idle
//                aura at the strongest level is far from maximum; expiration falls to nothing; a level of 0 stays dark
//   bend         running +x bends the aura toward -x; after a stop it swings past rest (keeps moving) then settles; a
//                reversal overshoots the new lean (follow-through); reduced motion leans less; the classic aura's own
//                springs lean backward while its athlete runs
//   compose      the allocation: primary first, every requested layer keeps its floor, the total stays within the
//                budget at every quality, the four extra layers are never all at maximum together
//   zoneAccent   accentProfile drops the silhouette outline and thins the tongues; a borrowed Zone aura is role
//                'zone', capped at ZONE_CAP and under the primary, and never replaces the wearer's own Style aura (JACKPOT wearing STAR's
//                ANIMALISTIC, a real sim with every Style's fx.js)
//   kinds        every selectable Zone maps to a kind; each kind plays activation -> persistent -> feedback (its own
//                bus event) -> expiration and draws in the ground / over / air layers
//   families     each of the six families draws (behind and in front), deterministically, without Math.random, keeps
//                drawing at low quality, and electrical bolts keep their shape between regenerations; reduced flash:
//                no white flash on a fresh bolt
import { createAuraState, readAthlete, stepAuraState, stateCfg, STATE_DEFAULTS, createBend, stepBend } from '../fx/aurastate.js';
import { allocate, PRIORITY, FLOORS, BUDGET, ZONE_CAP, accentProfile, createComposer } from '../fx/compose.js';
import { famSpecs, createFamily, updateFamily, drawFamily, drawFamilyGround, FAMILY_IDS } from '../fx/aurafam.js';
import { createZoneAccents, accentFor, ZONE_KINDS, ZONE_ACCENTS } from '../fx/zoneaccent.js';
import { createAuras } from '../fx/aura.js';
import { Q, setFx } from '../fx/quality.js';
import { createBus } from '../core/bus.js';
import { makeSim } from './harness.js';
import { loadStyles } from '../styles/index.js';
import { zonesFor } from '../core/style.js';
import { createFx } from '../fx/index.js';

// ---------------------------------------------------------------- fakes
function shim() {
  const had = 'document' in globalThis, saved = globalThis.document;
  const cv = () => ({ width: 4, height: 4, getContext: () => ({ fillRect() {}, createPattern: () => ({ pat: 1 }), set fillStyle(v) {} }) });
  globalThis.document = { createElement: cv, addEventListener() {}, removeEventListener() {}, hidden: false };
  return () => { if (had) globalThis.document = saved; else delete globalThis.document; };
}
function mockCtx() {
  const log = [];
  const c = {
    log, calls: 0, globalAlpha: 1, fillStyle: '#000', globalCompositeOperation: 'source-over', canvas: { width: 480, height: 270 }, styles: new Set(),
    fillRect(x, y, w, h) { c.calls++; log.push(x | 0, y | 0, w | 0, h | 0); if (typeof c.fillStyle === 'string') c.styles.add(c.fillStyle); },
    setTransform() {}, getTransform() { return { e: 0, f: 0 }; }, save() {}, restore() {}, drawImage() { c.calls++; }, createPattern() { return {}; },
  };
  return c;
}
const J2 = (x, y, z) => ({ x, y, z });
function athlete(name = 'A', x = 20, y = 20) {
  const p = { name, pos: { x, y }, vel: { x: 0, y: 0 }, facing: 0, z: 0, d: { H: 6.4, hand: 1 }, J: {}, feet: [{ side: -1, planted: true, x, y }, { side: 1, planted: true, x, y }], anime: { runs: [], awaken: { active: false }, zone: { active: false, id: null } } };
  pose(p);
  return p;
}
function pose(p) {
  const { x, y } = p.pos, J = p.J, z = p.z || 0;
  J.hipC = J2(x, y, 3.2 + z); J.chest = J2(x, y, 4.5 + z); J.head = J2(x, y, 5.8 + z); J.shC = J2(x, y, 5 + z);
  J.sh = { [-1]: J2(x - 0.7, y, 5 + z), 1: J2(x + 0.7, y, 5 + z) }; J.elbow = { [-1]: J2(x - 0.9, y, 4 + z), 1: J2(x + 0.9, y, 4 + z) };
  J.hand = { [-1]: J2(x - 1, y, 3.2 + z), 1: J2(x + 1, y, 3.2 + z) }; J.hip = { [-1]: J2(x - 0.3, y, 3 + z), 1: J2(x + 0.3, y, 3 + z) };
  for (const f of p.feet) { f.x = x + f.side * 0.3; f.y = y; }
}
const fakeCore = () => { const cam = { x: 0, y: 0 }; return { PPF: 8, HZ: 0.42, Q, get cam() { return cam; } }; };
function withQ(patch, fn) {
  const was = { quality: Q.quality, reducedFlash: Q.reducedFlash, reducedMotion: Q.reducedMotion };
  setFx({ quality: 'high', reducedFlash: false, reducedMotion: false, ...patch });
  try { return fn(); } finally { setFx(was); }
}
// settle the state machine for `secs` with the athlete in a given condition; returns K
function settle(S, cfg, p, secs, target = 0.55) {
  let K = 0, k = target;
  for (let t = 0; t < secs; t += 1 / 60) { readAthlete(S, p); K = stepAuraState(S, cfg, 1 / 60, target, k, false, null); }
  return K;
}

export const tests = {
  states() {
    const cfg = STATE_DEFAULTS, p = athlete(), S = createAuraState();
    // activation: a flare right after attach that settles
    readAthlete(S, p); const K0 = stepAuraState(S, cfg, 1 / 60, 0.55, 0.55, false);
    let Kact = 0; for (let i = 0; i < 6; i++) { readAthlete(S, p); Kact = Math.max(Kact, stepAuraState(S, cfg, 1 / 60, 0.55, 0.55, false)); }
    const stAct = S.state;
    const idle = settle(S, cfg, p, 2);
    const stIdle = S.state;
    p.vel.x = 6; const walk = settle(S, cfg, p, 1.5);
    p.vel.x = 18; const sprint = settle(S, cfg, p, 1.5); const stSprint = S.state;
    p.vel.x = 0; p.ball = { x: 0, y: 0, z: 1 }; const dribble = settle(S, cfg, p, 1.5); const stDribble = S.state; p.ball = null;
    p.anime.runs = [{ slot: 'a1', done: false, ab: { kind: 'base' } }]; const ability = settle(S, cfg, p, 1.5); const stAb = S.state;
    p.anime.runs = [{ slot: 'a3', done: false, ab: { kind: 'ultimate' } }]; const ult = settle(S, cfg, p, 1.5); const stUlt = S.state;
    p.anime.runs = [];
    // the strongest level, standing still: well under maximum
    const S2 = createAuraState(); const idleMax = settle(S2, cfg, athlete(), 3, 1);
    // expiration: dying falls to nothing and the state says so
    const S3 = createAuraState(); settle(S3, cfg, p, 1); let Kd = 1; for (let i = 0; i < 60; i++) { readAthlete(S3, p); Kd = stepAuraState(S3, cfg, 1 / 60, 0, 0.55, true); }
    // level 0 stays dark even with an ability running
    const S4 = createAuraState(); p.anime.runs = [{ slot: 'a1', done: false, ab: {} }]; const off = settle(S4, cfg, p, 1, 0); p.anime.runs = [];
    // a profile override and states: false
    const cfgO = stateCfg({ states: { idle: 0.9 } }), S5 = createAuraState(); const idleO = settle(S5, cfgO, athlete(), 2);
    const ok = stAct === 'activation' && Kact > idle + 0.05 && stIdle === 'idle' && idle < walk && walk < sprint && stSprint === 'sprint'
      && stDribble === 'dribble' && dribble > idle && ability > sprint && stAb === 'ability' && ult > ability && stUlt === 'ultimate'
      && idleMax < 0.6 && Kd < 0.02 && S3.state === 'expire' && off < 0.01 && idleO > idle + 0.15 && K0 > 0;
    return { ok, K: { act: Kact, idle, walk, sprint, dribble, ability, ult, idleMax, expired: Kd, off, idleOverride: idleO } };
  },

  bend() {
    const B = createBend(), dt = 1 / 60;
    for (let i = 0; i < 60; i++) stepBend(B, 16, 0, dt);
    const running = B.x, tipRunning = B.tx;
    // stop: it keeps moving (crosses rest and swings past it), then settles
    let maxPos = -9, at03 = 0;
    for (let i = 0; i < 120; i++) { stepBend(B, 0, 0, dt); if (B.x > maxPos) maxPos = B.x; if (i === 8) at03 = B.x; }
    const settled = Math.abs(B.x) + Math.abs(B.tx);
    // reversal: follow-through past the new lean
    const B2 = createBend();
    for (let i = 0; i < 60; i++) stepBend(B2, 16, 0, dt);
    let maxRev = -9; for (let i = 0; i < 60; i++) { stepBend(B2, -16, 0, dt); maxRev = Math.max(maxRev, B2.x); }
    // reduced motion leans less; bounded at any speed
    const B3 = createBend(); for (let i = 0; i < 60; i++) stepBend(B3, 16, 0, dt, 1, 0.35);
    const B4 = createBend(); for (let i = 0; i < 30; i++) stepBend(B4, 900, -900, dt, 3);
    // the classic aura's own springs, with a real profile, on a running athlete
    const restore = shim();
    let auraBend = 0, auraState = null;
    try {
      const core = fakeCore(), p = athlete();
      const A = createAuras(core, { particles: { burst() {}, clear() {} }, lightning: { arcs() {}, crawl() {} }, trails: { trail: () => ({ stop() {} }) }, afterimages: { afterimages: () => ({ stop() {} }), afterimage() {} }, outlines: { outline: () => ({ stop() {}, flash() {} }) }, play() {} });
      const au = A.attach(p, { id: 't', tongues: { variant: 'flame' }, family: { type: 'flame' } }, 'active');
      p.vel.x = 14;
      for (let i = 0; i < 60; i++) { p.pos.x += 14 / 60; pose(p); A.update(1 / 60, 1 / 60); }
      auraBend = au.bend.x; auraState = au.state;
    } finally { restore(); }
    const ok = running < -0.85 && tipRunning < -0.7 && at03 < 0.2 && maxPos > 0.05 && settled < 0.05 && maxRev > 1.05 && B3.x > -0.45 && B3.x < -0.2
      && Math.abs(B4.x) <= 1.6 && Math.abs(B4.y) <= 1.6 && auraBend < -0.6 && auraState === 'sprint';
    return { ok, running, tipRunning, at03, overshootAfterStop: maxPos, settled, reversalPeak: maxRev, reduced: B3.x, bounded: [B4.x, B4.y], auraBend, auraState };
  },

  compose() {
    const out = new Float32Array(5), bad = [];
    for (const q of ['low', 'medium', 'high']) {
      const B = BUDGET[q];
      const tot = allocate([1, 1, 1, 1, 1], B, out);
      const g = Array.from(out);
      if (tot > B + 1e-6) bad.push(`${q}: total ${tot} > ${B}`);
      if (g.slice(1).every((v) => v >= 0.999)) bad.push(`${q}: all four extras at max`);
      if (g[0] < 0.999) bad.push(`${q}: primary not full ${g[0]}`);
      if (q === 'high') PRIORITY.forEach((k, i) => { if (g[i] + 1e-6 < FLOORS[k]) bad.push(`${q}: ${k} under its floor`); });
      // the extras get what's left in priority order: zone before ability before awakening before ultimate (above floors)
      const extra = PRIORITY.map((k, i) => g[i] - FLOORS[k]);
      for (let i = 2; i < 5; i++) if (extra[i] > extra[1] + 1e-6) bad.push(`${q}: ${PRIORITY[i]} got more than zone over its floor`);
    }
    // a primary alone is untouched; a small zone request is granted whole
    allocate([1, 0, 0, 0, 0], BUDGET.low, out); const alone = out[0];
    allocate([0.8, 0.4, 0, 0, 0], BUDGET.medium, out); const pair = [out[0], out[1]];
    // the composer: requests in frame n, shares in frame n+1, records drop when nobody asks
    const C = createComposer({ Q: { quality: 'high' } }), p = {};
    for (const k of PRIORITY) C.request(p, k, 1);
    C.resolve();
    const shares = PRIORITY.map((k) => +C.grant(p, k).toFixed(3)), total = C.total(p);
    for (let i = 0; i < 40; i++) C.resolve();
    const ok = !bad.length && alone === 1 && Math.abs(pair[0] - 0.8) < 1e-6 && Math.abs(pair[1] - 0.4) < 1e-6 && shares[0] === 1 && shares.slice(1).every((s) => s < 1) && total <= BUDGET.high + 1e-6 && !C.recs.has(p);
    return { ok, bad, shares, total, alone, pair };
  },

  async zoneAccent() {
    // accentProfile: the outline goes, tongues thin out, role zone
    const look = { id: 'z', outline: { cols: ['#000', '#0f0'], thick: [0.3, 0.8] }, tongues: [{ variant: 'flame', rate: [2, 10], max: [2, 6] }, { variant: 'flame' }, { variant: 'flame' }], light: { col: '#0f0', k: [0.2, 0.6] } };
    const acc = accentProfile(look), fx2 = accentProfile({ id: 'z2', zone: true, base: look, comps: [] });
    const unit = !acc.outline && acc.tongues.length === 2 && acc.tongues[0].max[1] < 6 && acc.role === 'zone' && !fx2.base.outline && fx2.role === 'zone' && accentProfile(look) === acc;
    // a real sim: JACKPOT wearing STAR's ANIMALISTIC, every Style's fx.js, the page's fx
    await loadStyles((e) => { throw e; });
    const sim = await makeSim({ seed: 41, mode: 'practice', you: { style: 'jackpot', brain: 'idle' } });
    const restore = shim();
    let res = null;
    try {
      const p = sim.you;
      sim.add({ name: 'Opp', x: p.pos.x + 6, y: p.pos.y + 2, brain: 'idle', style: 'lock' });
      sim.layer.setZone(p, 'star.animalistic');
      const ctx = mockCtx(), cam = { x: 0, y: 0 };
      const anime = { hooks: sim.hooks, world: sim.world, layer: sim.layer, ctx, lctx: mockCtx(), cam, W: 480, H: 270, engine: { PPF: 8 }, balls: sim.balls, get player() { return sim.you; } };
      const fx = createFx({ getCam: () => cam, getW: () => 480, getH: () => 270, ctx, lctx: anime.lctx, PPF: 8, getBalls: () => sim.balls, seed: 7 });
      fx.v2.setAthletes(() => sim.world.athletes);
      fx.install(anime); anime.fx = fx;
      const handles = {};
      for (const id of ['jackpot', 'star', 'lock']) { const m = await import(`../styles/${id}/fx.js`); handles[id] = (m.installFx || m.installLock || m.install)(anime); }
      const step = (n) => { for (let i = 0; i < n; i++) sim.frame(1 / 60); };
      step(30);
      p.anime.meter.zone = 1;
      const act = sim.layer.activate(p, 'zone', {});
      step(60);
      const own = handles.jackpot.recs.get(p)?.au, zr = handles.star.zones?.recs?.get(p)?.au;
      const zoneBase = zr?.base || null, zoneAcc = fx.zones.of(p);
      res = {
        act: !!act?.ok, ownId: own?.prof?.id, ownAlive: own?.alive !== false, ownHasOutline: !!own?.ol, ownRole: own?.role, ownK: +(own?.K ?? 0).toFixed(3),
        zoneRole: zr?.role, zoneK: +(zr?.K ?? 0).toFixed(3), zoneOutline: !!zoneBase?.ol, zoneTongues: (zoneBase?.tg || []).length, zoneId: zr?.prof?.id,
        accentKind: zoneAcc?.kind, primaryGrant: fx.compose.granted(p, 'primary'), zoneGrant: fx.compose.granted(p, 'zone'),
      };
      fx.uninstall();
    } finally { restore(); sim.dispose?.(); }
    const ok = unit && res.act && res.ownAlive && res.ownHasOutline && res.ownRole === 'primary' && /^jackpot/.test(res.ownId || '') && !/animal/.test(res.ownId || '')
      && res.zoneRole === 'zone' && res.zoneK > 0.1 && res.zoneK <= ZONE_CAP + 1e-6 && !res.zoneOutline && res.zoneTongues <= 2 && /accent$/.test(res.zoneId || '')
      && res.accentKind === 'movement' && res.primaryGrant > 0 && res.ownK > res.zoneK;
    return { ok, unit, ...res };
  },

  async kinds() {
    await loadStyles((e) => { throw e; });
    const ids = zonesFor('jackpot').map((z) => z.id), unmapped = ids.filter((id) => !ZONE_ACCENTS[id]);
    const badKind = ids.filter((id) => !ZONE_KINDS.includes(accentFor(id)?.kind));
    // one zone per kind through the four beats on a fake athlete and bus
    const REP = { movement: 'flash.speedDribble', shooting: 'sniper.limitless', defensive: 'lock.unbreakable', passing: 'gold.vision', probability: 'jackpot.777', support: 'phantom.dime', counter: 'rubberman.rubber', clone: 'ninja.clone', time: 'vampire.vampiric', finish: 'giant.posterizer' };
    const restore = shim(), out = {}, bad = [];
    try {
      for (const kind of ZONE_KINDS) {
        const zid = REP[kind], core = fakeCore(), p = athlete('W'), mate = athlete('M', 26, 22), foe = athlete('F', 24, 18);
        mate.team = 0; p.team = 0; foe.team = 1;
        const ghosts = [], bus = createBus(() => 0);
        const Z = createZoneAccents(core, { athletes: () => [p, mate, foe], afterimage: (q, col, o) => ghosts.push(o) });
        const off = Z.bind(bus);
        const step = (n) => { for (let i = 0; i < n; i++) Z.update(1 / 60, 1 / 60); };
        p.anime.zone = { active: true, id: zid, outcome: kind === 'probability' ? 'triple' : null };
        bus.emit('zone:on', { who: p, zone: { id: zid }, outcome: p.anime.zone.outcome });
        step(2);
        const I = Z.of(p), activated = !!I && I.act > 0 && I.kind === kind;
        step(50);
        // the qualifying event of this kind
        const ball = { x: p.pos.x + 1, y: p.pos.y, z: 6, vx: 10, vy: 0, vz: 4 };
        switch (kind) {
          case 'movement': p.vel.x = 4; Z.update(1 / 60, 1 / 60); p.vel.x = 20; step(1); bus.emit('ankle', { who: foe, victim: foe, by: p }); break;
          case 'shooting': case 'finish': bus.emit('ball:release', { who: p, ball, kind: 'shot' }); if (kind === 'finish') bus.emit('play:dunk.impact', { who: p, pos: p.pos }); break;
          case 'defensive': bus.emit('ball:block', { who: p, by: p, at: { x: foe.pos.x, y: foe.pos.y, z: 6 } }); break;
          case 'passing': bus.emit('ball:release', { who: p, ball, kind: 'pass' }); step(10); mate.ball = ball; break;
          case 'probability': bus.emit('status:apply', { who: p, status: {} }); break;
          case 'support': step(30); break;
          case 'counter': bus.emit('ankle', { who: foe, victim: foe, by: p }); break;
          case 'clone': bus.emit('actor:spawn', { who: p }); break;
          case 'time': bus.emit('cooldown:reset', { who: p }); break;
          default: break;
        }
        const fb0 = Z.stats.feedback; step(3);
        const fed = Z.stats.feedback > 0 && (fb0 > 0 || Z.stats.feedback > fb0);
        // draws in its layers
        const cs = { ground: mockCtx(), over: mockCtx(), air: mockCtx() };
        for (const L of ['ground', 'over', 'air']) Z.draw(L, cs[L], [p, mate, foe]);
        const drew = cs.ground.calls + cs.over.calls + cs.air.calls;
        // expiration
        p.anime.zone = { active: false, id: null }; step(2);
        const expiring = !!Z.of(p) && Z.of(p).off >= 0; step(60);
        const gone = !Z.of(p);
        off();
        out[kind] = { zid, activated, fed, drew, expiring, gone, ghosts: ghosts.length };
        if (!(activated && fed && (drew > 0 || (kind === 'clone' && ghosts.length >= 3)) && expiring && gone)) bad.push(kind);
      }
    } finally { restore(); }
    const ok = !bad.length && !badKind.length && unmapped.length === 0 && ids.length > 40;
    return { ok, zones: ids.length, unmapped, badKind, bad, out };
  },

  families() {
    const restore = shim();
    try {
      const run = (type, q = {}, extra = {}) => withQ(q, () => {
        const core = fakeCore(), p = athlete();
        const prof = { family: { type, ...extra } }, [spec] = famSpecs(prof);
        const F = createFamily(spec, 1234);
        const a = { p, K: 0.8, bend: createBend(), S: createAuraState() };
        const c = mockCtx(), g = mockCtx();
        let rnd = 0; const R0 = Math.random; Math.random = () => { rnd++; return R0(); };
        try {
          for (let i = 0; i < 40; i++) {
            p.vel.x = i < 20 ? 12 : 0; p.pos.x += p.vel.x / 60; pose(p);
            readAthlete(a.S, p); stepBend(a.bend, p.vel.x, 0, 1 / 60);
            updateFamily(F, a, 1 / 60, core);
            drawFamilyGround(F, g, mockCtx(), a, core); drawFamily(F, c, a, core, false); drawFamily(F, c, a, core, true);
          }
        } finally { Math.random = R0; }
        let h = 0x811c9dc5; for (const v of c.log) { h ^= v & 0xffff; h = Math.imul(h, 0x01000193) >>> 0; }
        return { calls: c.calls + g.calls, hash: h, rnd, styles: c.styles, F };
      });
      const out = {}, bad = [];
      for (const t of FAMILY_IDS) {
        const A = run(t), B = run(t), L = run(t, { quality: 'low' });
        out[t] = { calls: A.calls, low: L.calls, det: A.hash === B.hash, rnd: A.rnd };
        if (!(A.calls > 0 && L.calls > 0 && A.hash === B.hash && A.rnd === 0)) bad.push(t);
      }
      // electrical: a bolt keeps its path between regenerations (coherent), and reduced flash has no white flash
      const E = run('electric', {}, { regen: [0.5, 0.5], cols: ['#aaeeff', '#3399ff', '#113366'] }).F;
      const o0 = Array.from(E.off.slice(0, 4)); const a = { p: athlete(), K: 0.8, bend: createBend(), S: createAuraState() };
      updateFamily(E, a, 0.05, fakeCore()); const same = Array.from(E.off.slice(0, 4)).every((v, i) => v === o0[i]);
      const flashOn = run('electric', {}, { regen: [0.03, 0.03], cols: ['#aaeeff', '#3399ff', '#113366'] }).styles.has('#ffffff');
      const flashOff = run('electric', { reducedFlash: true }, { regen: [0.03, 0.03], cols: ['#aaeeff', '#3399ff', '#113366'] }).styles.has('#ffffff');
      const ok = !bad.length && same && flashOn && !flashOff;
      return { ok, bad, coherent: same, whiteFlash: { normal: flashOn, reduced: flashOff }, out };
    } finally { restore(); }
  },
};
