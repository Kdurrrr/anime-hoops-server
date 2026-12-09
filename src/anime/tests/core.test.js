// The Styles framework's own tests (core/): run with `node tools/anime-test.mjs core`. Each returns { ok, ...details }.
// They build the real anime game headless (tests/harness.js) and use the hidden 'test' Style (core/test-style.js) plus
// a few abilities registered here.
import { makeSim } from './harness.js';
import { createRngBank } from '../core/rng.js';
import { registerAbility, getAbility } from '../core/ability.js';
import { MOD_ID } from '../core/status.js';
import { DEV, METERS } from '../balance.js';
import { mulberry32 } from '../../ai/rng.js';
import { handContact } from '../../contact/hands.js';

const SUB = 1 / 120;
const near = (a, b, tol) => Math.abs(a - b) <= tol;
const withDev = async (fn) => { const was = DEV.on; DEV.on = true; try { return await fn(); } finally { DEV.on = was; } };

// ---------------------------------------------------------------- abilities only these tests use
registerAbility({ id: 'ttest.cd', name: 'CD', cooldown: 2, phases: [['active', 0.05]], requires: { live: false } });
registerAbility({ id: 'ttest.charges', name: 'CHARGES', cooldown: 1, charges: 2, phases: [['active', 0.02]], requires: { live: false } });
registerAbility({ id: 'ttest.once', name: 'ONCE', cooldown: 0, uses: 1, phases: [['active', 0.02]], requires: { live: false } });
registerAbility({ id: 'ttest.timed', name: 'TIMED', cooldown: 1, phases: [['a', 0.2], ['b', 0.3], ['c', 0.1]], commitAt: 'a', resolveAt: { phase: 'b', at: 0.5 }, requires: { live: false } });
registerAbility({ id: 'ttest.origin', name: 'ORIGIN', cooldown: 5, phases: [['active', 0.05]], followups: { ok: 'ttest.follow' }, followupWindow: 2, requires: { live: false } });
registerAbility({ id: 'ttest.follow', name: 'FOLLOW', kind: 'followup', cooldown: 0.5, resets: ['ttest.origin'], phases: [['active', 0.05]], requires: { live: false } });
registerAbility({ id: 'ttest.originFail', name: 'ORIGIN F', cooldown: 3, phases: [['active', 0.05]], resolve: () => ({ ok: false, reason: 'nope' }), followups: { fail: 'ttest.follow' }, requires: { live: false } });
registerAbility({ id: 'ttest.refund', name: 'REFUND', cooldown: 6, whiff: 'refund', phases: [['active', 0.05]], resolve: () => ({ ok: false, reason: 'nope' }), requires: { live: false } });
registerAbility({ ...getAbility('test.knock'), id: 'ttest.knock', kind: 'base', requires: { ball: 'none', awakened: false } });

// a practice court: you (test Style, idle) and a ball carrier standing `gap` ft in front of you
async function duel({ gap = 4, seed = 5, carrierBall = true, slots } = {}) {
  const sim = await makeSim({ seed, mode: 'practice', you: { style: 'test', ball: false, slots } });
  const h = sim.hoops[0], y = sim.you;
  const c = sim.add({ name: 'Carrier', x: y.pos.x - h.dir * gap, y: y.pos.y, brain: 'idle', ball: carrierBall });
  y.facing = Math.atan2(c.pos.y - y.pos.y, c.pos.x - y.pos.x);
  sim.run(0.3);
  return { sim, L: sim.layer, you: y, c };
}
const ready = (L, p, slot) => L.state(p).slots[slot]?.ready;

export const tests = {
  // ---------------------------------------------------------------- rng
  rngDeterminism() {
    const P = { anime: { key: 'p@0' } }, Q = { anime: { key: 'q@1' } };
    const seq = (bank, p, k, n = 20) => Array.from({ length: n }, () => bank.for(p, k).next());
    const a = seq(createRngBank(42), P, 'k'), b = seq(createRngBank(42), P, 'k'), c = seq(createRngBank(43), P, 'k');
    const d = seq(createRngBank(42), Q, 'k'), e = seq(createRngBank(42), P, 'k2');
    const same = a.every((v, i) => v === b[i]), differ = [c, d, e].every((x) => x.some((v, i) => v !== a[i]));
    const refused = createRngBank(1).force(P, 'k', 1) === false;            // (DEV off)
    // forcing every 7th roll: the stream still advances exactly as an unforced one, so the other rolls are identical
    const was = DEV.on; DEV.on = true;
    const f = createRngBank(9), g = createRngBank(9), N = 10000;
    let mismatch = 0, forcedTrue = 0, freeHits = 0, freeN = 0, gHits = 0;
    for (let i = 0; i < N; i++) {
      if (i % 7 === 0) f.force(P, 'steal', true);
      const x = f.for(P, 'steal').chance(0.3), y = g.for(P, 'steal').chance(0.3);
      if (y) gHits++;
      if (i % 7 === 0) { if (x === true) forcedTrue++; continue; }
      freeN++; if (x) freeHits++;
      if (x !== y) mismatch++;
    }
    const drawsSame = f.for(P, 'steal').draws === g.for(P, 'steal').draws;
    const w = createRngBank(3), cnt = { a: 0, b: 0, c: 0 };
    for (let i = 0; i < N; i++) cnt[w.for(P, 'zone').weighted({ a: 6, b: 3, c: 1 })]++;
    DEV.on = was;
    const pFree = freeHits / freeN, pAll = gHits / N;
    const wOk = near(cnt.a / N, 0.6, 0.015) && near(cnt.b / N, 0.3, 0.015) && near(cnt.c / N, 0.1, 0.01);
    return { ok: same && differ && refused && mismatch === 0 && forcedTrue === Math.ceil(N / 7) && drawsSame && near(pFree, 0.3, 0.015) && near(pAll, 0.3, 0.015) && wOk,
      same, differ, refused, mismatch, forcedTrue, drawsSame, pFree, pAll, weighted: cnt };
  },

  // ---------------------------------------------------------------- statuses
  async statusStacking() {
    const sim = await makeSim({ mode: 'practice', you: { style: 'test' } });
    const L = sim.layer, p = sim.you, S = L.status;
    const mod = () => p.ath.mods.find((m) => m.id === MOD_ID)?.caps || {};
    const out = {};
    S.apply(p, { id: 'a', family: 'speed', caps: { runSpeed: { mul: 1.25 } }, dur: 5 });
    S.apply(p, { id: 'b', family: 'speed', caps: { runSpeed: { mul: 1.2 } }, dur: 5 });
    out.strongestOnly = mod().runSpeed?.mul;                              // 1.25, not 1.5
    S.apply(p, { id: 'c', family: 'speed', cat: 'slow', caps: { runSpeed: { mul: 0.8 } }, dur: 5 });
    out.buffTimesDebuff = mod().runSpeed?.mul ?? 1;                       // 1.25 x 0.8 = 1
    S.apply(p, { id: 'd', family: 'haste', caps: { runSpeed: { mul: 1.2 } }, dur: 5 });
    out.familiesMultiply = mod().runSpeed?.mul;                           // 1.2
    S.remove(p, 'c');
    S.apply(p, { id: 'e', family: 'rush', caps: { runSpeed: { mul: 1.3 } }, dur: 5 });
    out.capped = mod().runSpeed?.mul;                                     // 1.25 x 1.2 x 1.3 = 1.95 -> 1.35
    const base = p.ath.base.runSpeed;
    out.dRunSpeed = +(p.d.runSpeed / base).toFixed(4);                    // style 1.02 x status 1.35
    const r0 = p.anime.statusRebuilds;
    S.apply(p, { id: 'a', family: 'speed', caps: { runSpeed: { mul: 1.25 } }, dur: 5 });     // a refresh: no rebuild
    out.noRebuildOnRefresh = p.anime.statusRebuilds === r0;
    S.apply(p, { id: 'sk', caps: { 'def.steal': { add: 0.9 } }, dur: 5 });
    out.skillCapped = p.d.def.steal <= 1 + 1e-9;
    S.clear(p);
    out.clearedMod = !p.ath.mods.some((m) => m.id === MOD_ID);
    // expiry by sim time (1.0 s at 60 fps, within one substep)
    let tEnd = null; const t0 = sim.world.time;
    L.bus.on('status:expire', (e) => { if (e.status.id === 'x') tEnd = e.t; });
    S.apply(p, { id: 'x', caps: { accel: { mul: 1.1 } }, dur: 1 });
    sim.run(1.2);
    out.expiry = tEnd == null ? null : +(tEnd - t0).toFixed(4);
    // endOn: global triggers end anyone's; self triggers only the holder's
    S.apply(p, { id: 'y', endOn: ['score'], dur: 9 }); S.trigger('score');
    out.endOnScore = !S.has(p, 'y');
    S.apply(p, { id: 'z', endOn: ['ballLost'], dur: 9 }); S.trigger('ballLost', {}); const kept = S.has(p, 'z'); S.trigger('ballLost', p);
    out.endOnSelf = kept && !S.has(p, 'z');
    // immunity per cause
    let resisted = 0; L.bus.on('status:resist', () => resisted++);
    S.apply(p, { id: 'imm', cat: 'immune', immune: { stun: true }, dur: 3 });
    out.immune = L.engine.stun(p, 1) === null && resisted === 1 && L.engine.knockdown(p, 1, null, { cause: 'abilityAnkle' }) !== null;
    const ok = near(out.strongestOnly, 1.25, 1e-9) && near(out.buffTimesDebuff, 1, 1e-9) && near(out.familiesMultiply, 1.2, 1e-9) && near(out.capped, 1.35, 1e-9)
      && near(out.dRunSpeed, 1.02 * 1.35, 1e-3) && out.noRebuildOnRefresh && out.skillCapped && out.clearedMod && out.expiry != null && near(out.expiry, 1, SUB + 1e-9)
      && out.endOnScore && out.endOnSelf && out.immune;
    return { ok, ...out };
  },

  // ---------------------------------------------------------------- cooldowns, charges, uses at 30 / 60 / 144 fps
  async cooldownFps() {
    const res = {};
    for (const fps of [30, 60, 144]) {
      const sim = await makeSim({ mode: 'practice', seed: 2, you: { style: 'test', slots: { a1: 'ttest.cd', a2: 'ttest.charges', a3: 'ttest.timed' } } });
      const L = sim.layer, p = sim.you, W = sim.world;
      const st = (id) => p.anime.abil.get(id);
      // ready-again times seen from inside the substeps (a stage after the layer's: the end of that substep)
      const seen = {};
      W.stages.push((w, h) => {
        const cd = st('ttest.cd'); if (cd && cd.charges > 0 && seen.cdCommit != null && seen.cdReady == null) seen.cdReady = w.time + h;
        const ch = st('ttest.charges'); if (ch && seen.chCommit != null) { if (ch.charges === 1 && seen.ch1 == null && seen.ch0 != null) seen.ch1 = w.time + h; if (ch.charges === 2 && seen.ch2 == null && seen.ch1 != null) seen.ch2 = w.time + h; }
      });
      L.bus.on('ability:commit', (e) => { if (e.ab.id === 'ttest.cd') seen.cdCommit = e.t; if (e.ab.id === 'ttest.charges' && seen.chCommit == null) seen.chCommit = e.t; });
      L.bus.on('ability:resolve', (e) => { if (e.ab.id === 'ttest.timed') seen.timedResolve = e.t; });
      L.bus.on('ability:start', (e) => { if (e.ab.id === 'ttest.timed') seen.timedStart = e.t; });
      sim.run(0.1, null, { fps });
      L.activate(p, 'a1');
      sim.until(() => !p.anime.runs.length, 1, { fps });
      // two charges back to back, then none
      const c1 = L.activate(p, 'a2'); sim.until(() => !p.anime.runs.length, 1, { fps });
      const c2 = L.activate(p, 'a2'); seen.ch0 = st('ttest.charges').charges; sim.until(() => !p.anime.runs.length, 1, { fps });
      const c3 = L.activate(p, 'a2');
      sim.run(3, null, { fps });
      L.activate(p, 'a3'); sim.run(1, null, { fps });
      res[fps] = { cd: seen.cdReady - seen.cdCommit, charge1: seen.ch1 - seen.chCommit, charge2: seen.ch2 - seen.chCommit, timed: seen.timedResolve - seen.timedStart, twoCharges: c1.ok && c2.ok && !c3.ok && seen.ch0 === 0, third: c3.reason };
      sim.dispose();
    }
    // uses: a one-use ability says 'used' afterwards
    const sim = await makeSim({ mode: 'practice', you: { style: 'test', slots: { a1: 'ttest.once' } } });
    const u1 = sim.layer.activate(sim.you, 'a1'); sim.run(0.2); sim.run(0.3); const u2 = sim.layer.activate(sim.you, 'a1');
    const usesOk = u1.ok && !u2.ok && u2.reason === 'used';
    const ok = Object.values(res).every((r) => near(r.cd, 2, SUB + 1e-6) && near(r.charge1, 1, 2 * SUB + 1e-6) && near(r.charge2, 2, 2 * SUB + 1e-6) && near(r.timed, 0.35, SUB + 1e-6) && r.twoCharges)
      && near(res[30].cd, res[144].cd, SUB) && usesOk;
    return { ok, res, usesOk };
  },

  // ---------------------------------------------------------------- follow-ups
  async followups() {
    const sim = await makeSim({ mode: 'practice', you: { style: 'test', slots: { a1: 'ttest.origin', a2: 'ttest.originFail' } } });
    const L = sim.layer, p = sim.you, out = {};
    const ev = []; for (const k of ['followup:unlock', 'followup:consume', 'followup:expire', 'cooldown:reset']) L.bus.on(k, (e) => ev.push(`${k}:${e.ab?.id}`));
    L.activate(p, 'a1'); sim.run(0.2);
    let s = L.state(p);
    out.replaced = s.slots.a1.followup?.id === 'ttest.follow' && s.slots.a1.id === 'ttest.origin';
    const cdA = s.slots.a1.cd; sim.run(0.5); const cdB = L.state(p).slots.a1.cd;
    out.originCdRuns = cdB < cdA - 0.4;                                     // the origin's cooldown keeps running underneath
    sim.run(1.6);
    s = L.state(p);
    out.expired = !s.slots.a1.followup && ev.includes('followup:expire:ttest.follow') && s.slots.a1.cd > 2 && !s.slots.a1.ready;
    // used this time: consumed, origin restored, origin's cooldown reset (resets)
    await withDev(() => L.dev.resetCooldowns(p));
    L.activate(p, 'a1'); sim.run(0.2);
    const used = L.activate(p, 'a1'); sim.run(0.1);
    s = L.state(p);
    out.consumed = used.ok && !s.slots.a1.followup && ev.includes('followup:consume:ttest.follow') && ev.includes('cooldown:reset:ttest.origin') && s.slots.a1.ready && s.slots.a1.id === 'ttest.origin';
    // a failure can unlock one too (followups.fail)
    L.activate(p, 'a2'); sim.run(0.2);
    out.onFail = L.state(p).slots.a2.followup?.id === 'ttest.follow';
    // whiff 'refund': a failed resolve costs nothing
    await withDev(() => L.dev.resetCooldowns(p));
    const sim2 = await makeSim({ mode: 'practice', you: { style: 'test', slots: { a1: 'ttest.refund' } } });
    sim2.layer.activate(sim2.you, 'a1'); sim2.run(0.2);
    out.refund = sim2.layer.state(sim2.you).slots.a1.ready && sim2.layer.state(sim2.you).slots.a1.lastFail?.reason === 'nope';
    return { ok: Object.values(out).every(Boolean), ...out, events: ev };
  },

  // ---------------------------------------------------------------- nothing changes hands until the resolve frame
  async resolveFrame() {
    const { sim, L, you, c } = await duel({ gap: 4 });
    let resolveT = null, possT = null, startT = null;
    L.bus.on('ability:start', (e) => { startT = e.t; });
    L.bus.on('ability:resolve', (e) => { resolveT = e.t; });
    L.bus.on('possession', (e) => { possT = e.t; });
    // every substep: who holds the ball (never two)
    let maxHolders = 0, changedBeforeResolve = false;
    sim.world.stages.push((w) => { const n = w.athletes.filter((a) => a.ball).length; maxHolders = Math.max(maxHolders, n); if (resolveT == null && you.ball) changedBeforeResolve = true; });
    const r = L.activate(you, 'a1');
    const atActivation = !you.ball && !!c.ball;
    sim.run(0.6);
    const after = !!you.ball && !c.ball;
    const dt = resolveT - startT;                                            // anticipation 0.1 + half of active 0.2 = 0.2 s
    return { ok: r.ok && atActivation && !changedBeforeResolve && after && near(dt, 0.2, SUB + 1e-6) && possT === resolveT && maxHolders === 1 && L.errors.length === 0,
      activated: r.ok, atActivation, changedBeforeResolve, after, resolveAfter: dt, possAtResolve: possT === resolveT, maxHolders };
  },

  // ---------------------------------------------------------------- cancel before commit, interrupt after
  async cancelAndInterrupt() {
    const { sim, L, you, c } = await duel({ gap: 4 });
    const ev = []; for (const k of ['ability:cancel', 'ability:fail', 'ability:commit', 'ability:resolve']) L.bus.on(k, (e) => ev.push(`${k}:${e.why || e.reason || ''}`));
    L.activate(you, 'a1');
    L.engine.stun(you, 0.3);                                                // stunned in the anticipation: cancelled, free
    sim.run(0.5);
    const cancelled = ev.includes('ability:cancel:stunned') && !ev.some((x) => x.startsWith('ability:commit')) && ready(L, you, 'a1') && !!c.ball && !you.ball;
    ev.length = 0;
    L.activate(you, 'a1');
    sim.until(() => ev.some((x) => x.startsWith('ability:commit')), 1);
    L.engine.stun(you, 0.3);                                                // stunned after the commit: interrupted, paid
    sim.run(0.5);
    const interrupted = ev.includes('ability:fail:interrupted') && !ready(L, you, 'a1') && !!c.ball && !you.ball;
    return { ok: cancelled && interrupted && L.errors.length === 0, cancelled, interrupted, events: ev };
  },

  // ---------------------------------------------------------------- a stale target fails safely
  async revalidation() {
    const out = {};
    {
      const { sim, L, you, c } = await duel({ gap: 4 });
      let fail = null; L.bus.on('ability:fail', (e) => { fail = e.reason; });
      L.activate(you, 'a1');
      sim.frame();
      L.engine.blink(c, c.pos.x + 25 * (c.pos.x > you.pos.x ? 1 : -1), c.pos.y, { anywhere: true });     // out of reach before the resolve
      sim.run(0.5);
      out.movedAway = { fail, safe: !!c.ball && !you.ball };
    }
    {
      const { sim, L, you, c } = await duel({ gap: 4 });
      let fail = null; L.bus.on('ability:fail', (e) => { fail = e.reason; });
      L.activate(you, 'a1');
      sim.frame();
      L.engine.dropBall(c);                                                 // the carrier lost it before the resolve
      sim.run(0.25);
      out.lostBall = { fail, nobodyFromAbility: !you.ball, holders: sim.holders().length };
    }
    {
      const { sim, L, you, c } = await duel({ gap: 4 });
      let fail = null; L.bus.on('ability:fail', (e) => { fail = e.reason; });
      L.activate(you, 'a1');
      sim.frame();
      sim.world.remove(c);                                                  // gone from the game
      sim.run(0.5);
      out.gone = { fail, safe: !you.ball };
    }
    const ok = out.movedAway.fail === 'out of range' && out.movedAway.safe && out.lostBall.fail === 'no ball' && out.lostBall.nobodyFromAbility && out.lostBall.holders <= 1 && out.gone.fail === 'gone' && out.gone.safe;
    return { ok, ...out };
  },

  // ---------------------------------------------------------------- the guaranteed shot
  async launchExact() {
    const out = {};
    for (const D of [15, 25, 35, 45, 60, 75, 85]) {
      const sim = await makeSim({ mode: 'practice', seed: D, you: { style: 'test', brain: () => ({ hold: true }) } });
      const p = sim.you, h = sim.hoops[0], hoops0 = p.sc.hoops, on0 = p.onShoot;
      const x = h.x + h.dir * D, y = h.y;
      sim.layer.engine.blink(p, x, y, { anywhere: true, stop: true, face: Math.atan2(h.y - y, h.x - x) });
      sim.run(0.5);
      let made = null, restoredAtRelease = null;
      sim.layer.bus.on('ball:release', () => { restoredAtRelease = p.sc.noError === false && p.sc.hoops === hoops0 && p.onShoot === on0; });
      sim.hooks.events.push((list) => { const e = list.find((e) => e.k === 'judged'); if (e && made == null) made = e.made; });
      const r = sim.layer.engine.launchExact(p, h);
      sim.until(() => made != null, 8);
      out[D] = { started: r.ok, made, restoredAtRelease };
    }
    // aborted (knocked down before the release) and timed out: everything restored
    const sim = await makeSim({ mode: 'practice', seed: 4, you: { style: 'test', brain: () => ({ hold: true }) } });
    const p = sim.you, hoops0 = p.sc.hoops, on0 = p.onShoot;
    sim.run(0.4);
    const r1 = sim.layer.engine.launchExact(p, sim.hoops[0]);
    sim.frame();
    sim.layer.engine.knockdown(p, 1);
    sim.run(0.2);
    const abort = r1.ok && p.sc.noError === false && p.sc.hoops === hoops0 && p.onShoot === on0;
    sim.run(2);
    const b = sim.balls[0]; if (b) sim.layer.engine.grab(p, b);
    sim.run(0.5);
    const r2 = p.ball ? sim.layer.engine.launchExact(p, sim.hoops[0], { timeout: 0.001 }) : { ok: false };
    sim.run(0.3);
    const timeout = r2.ok && p.sc.noError === false && p.sc.hoops === hoops0 && p.onShoot === on0;
    const makes = Object.values(out).every((o) => o.started && o.made === true && o.restoredAtRelease);
    return { ok: makes && abort && timeout, shots: out, abort, timeout };
  },

  // ---------------------------------------------------------------- a guaranteed shot is still blockable
  async exactStillBlockable() {
    const sim = await makeSim({ mode: 'practice', seed: 6, you: { style: 'test', brain: () => ({ hold: true }) } });
    const p = sim.you, h = sim.hoops[0], x = h.x + h.dir * 18, y = h.y;
    sim.layer.engine.blink(p, x, y, { anywhere: true, stop: true, face: Math.atan2(h.y - y, h.x - x) });
    const blocker = sim.add({ name: 'Blocker', x: x - h.dir * 3, y: y + 1.5, brain: 'idle', ball: false });
    sim.run(0.5);
    // a hand held still on the ball's path (put there before hands.js runs each substep)
    let P = null;
    const hand = () => {
      if (!P) { const b = sim.balls.find((b) => b.shot && b.by === p); if (b) { const t = 0.12; P = { x: b.x + b.vx * t, y: b.y + b.vy * t, z: b.z + b.vz * t - 16.1 * t * t }; } }
      if (P && blocker.J?.hand?.[1]) { Object.assign(blocker.J.hand[1], P); (blocker._handPrev ||= {})[1] = { ...P }; }
    };
    sim.world.stages.splice(sim.world.stages.indexOf(handContact), 0, hand);
    let block = null, made = null;
    sim.layer.bus.on('ball:block', (e) => { if (e.by === blocker) block = e; });
    sim.hooks.events.push((list) => { const e = list.find((e) => e.k === 'judged'); if (e && made == null) made = e.made; });
    const r = sim.layer.engine.launchExact(p, h);
    sim.until(() => made != null, 8);
    return { ok: r.ok && !!block && made === false, started: r.ok, blocked: !!block, made };
  },

  // ---------------------------------------------------------------- stun and knockdown timings
  async stunKnockdown() {
    const { sim, L, c } = await duel({ gap: 6 });
    const out = {};
    const t0 = sim.world.time;
    L.engine.stun(c, 1.5);
    let tFree = null, moved = 0, fell = false;
    sim.until(() => {
      const inp = sim.world.frameInputs.get(c);
      if (inp && (inp.dir.x || inp.dir.y || inp.moves?.length)) moved++;
      if (c.down) fell = true;
      if (!L.status.hasFlag(c, 'stunned')) { tFree = sim.world.time; return true; }
      return false;
    }, 3);
    out.stun = { dur: +(tFree - t0).toFixed(4), neutral: moved === 0, standing: !fell, keptBall: !!c.ball };
    sim.run(0.5);
    const seed0 = c.seed;
    const t1 = sim.world.time;
    L.engine.knockdown(c, 2.0);
    out.seedKept = c.seed === seed0;
    out.downAtOnce = c.down;
    out.droppedBall = !c.ball;
    let tUp = null;
    sim.until(() => { if (c.bal.state === 'ok') { tUp = sim.world.time; return true; } return false; }, 4);
    out.knockdown = +(tUp - t1).toFixed(4);
    out.flagGone = !L.status.hasFlag(c, 'fallen');
    const ok = near(out.stun.dur, 1.5, SUB + 1e-6) && out.stun.neutral && out.stun.standing && out.stun.keptBall && out.seedKept && out.downAtOnce && out.droppedBall && near(out.knockdown, 2.0, 0.03) && out.flagGone;
    return { ok, ...out };
  },

  // ---------------------------------------------------------------- dashes and blinks keep the engine's rules
  async driveAndBlink() {
    const out = {};
    {
      // with the ball: palmed for the dash (no dribble to lose, no carry or travel call), dribbling again after
      const sim = await makeSim({ mode: 'practice', seed: 8, you: { style: 'test' } });
      const p = sim.you, h = sim.hoops[0], E = sim.layer.engine, calls = [];
      sim.hooks.events.push((list) => { for (const e of list) if (e.k === 'violation' || e.k === 'whistle') calls.push(e.kind || e.k); });
      sim.run(0.5);
      const x0 = p.pos.x, y0 = p.pos.y;
      const r = E.drive(p, { dir: { x: h.dir, y: 0.3 }, speed: 30, dur: 0.4 });
      let end = null; sim.layer.bus.on('status:expire', (e) => { if (e.status.id === 'engine.drive') end = e.why; });
      sim.run(0.45);
      const moved = Math.hypot(p.pos.x - x0, p.pos.y - y0);
      sim.run(1.5);
      out.withBall = { started: r.ok, moved: +moved.toFixed(2), kept: !!p.ball, calls, end, dribbling: ['hand', 'flight'].includes(p.dr.phase), poseRestored: p.poseFn == null };
    }
    {
      // 1v1: the other half is out of bounds - a dash stops at the edge of the legal area
      const sim = await makeSim({ seed: 9, you: { style: 'test', brain: 'idle' }, opp: { brain: 'idle' } });
      const p = sim.you, E = sim.layer.engine, B = sim.match.half;
      const away = B.x0 < sim.hoops[0].x ? 1 : -1;                         // toward half court
      p.ball = null;
      let why = null;
      E.drive(p, { dir: { x: away, y: 0 }, speed: 40, dur: 3, onEnd: (w) => { why = w; } });
      sim.run(3.2);
      out.bounds = { why, inside: p.pos.x > B.x0 && p.pos.x < B.x1 };
      // a blink outside the court is clamped back in, feet and all
      const r = E.blink(p, B.x1 + 30, B.y1 + 30);
      const feetNear = p.feet.every((f) => Math.hypot(f.x - p.pos.x, f.y - p.pos.y) < 3);
      out.blink = { inside: r.x < B.x1 && r.y < B.y1, feetNear };
      // full court for as long as it is pushed
      E.pushFullCourt(); const full = sim.match.half.x1 - sim.match.half.x0; E.popFullCourt(); const half = sim.match.half.x1 - sim.match.half.x0;
      out.fullCourt = { full, half, restored: half < full && !Object.prototype.hasOwnProperty.call(sim.match, 'half') };
    }
    const w = out.withBall;
    const ok = w.started && w.moved > 9 && w.kept && !w.calls.length && w.end === 'done' && w.dribbling && w.poseRestored
      && out.bounds.why === 'edge' && out.bounds.inside && out.blink.inside && out.blink.feetNear && out.fullCourt.restored;
    return { ok, ...out };
  },

  // ---------------------------------------------------------------- hands: addHandFilter and the noStrip flag
  async handFilter() {
    const { sim, L, you, c } = await duel({ gap: 2.5, seed: 12 });
    const E = L.engine;
    // your hand kept on the carrier's ball, moving with it (a soft brush: a touch event, never a strip)
    const hand = () => {
      const b = c.ball; if (!b || !you.J?.hand?.[1]) return;
      const P = { x: b.x + 0.05, y: b.y, z: b.z };
      Object.assign(you.J.hand[1], P);
      (you._handPrev ||= {})[1] = { x: P.x - (b.vx || 0) * SUB, y: P.y - (b.vy || 0) * SUB, z: P.z - (b.vz || 0) * SUB };
    };
    sim.world.stages.splice(sim.world.stages.indexOf(handContact), 0, hand);
    let n = 0;
    sim.hooks.events.push((list) => { for (const e of list) if (e.by === you && ((e.k === 'touch' && e.holder === c) || (e.k === 'reachIn' && e.on === c))) n++; });
    const count = (secs = 0.6) => { n = 0; sim.run(secs); return n; };
    const out = {};
    out.baseline = count();
    L.status.apply(c, { id: 'ttest.noStrip', cat: 'buff', flags: { noStrip: true }, dur: 0.7 });
    out.noStrip = count();
    sim.run(0.2);                                                       // (it expired: the shortcut is gone again)
    out.afterExpiry = count();
    c.animeTeam = 'blue'; you.animeTeam = 'blue';                       // a teammate's hands aren't kept off it
    L.status.apply(c, { id: 'ttest.noStrip', cat: 'buff', flags: { noStrip: true }, dur: 2 });
    out.teammate = count();
    L.status.remove(c, 'ttest.noStrip'); delete c.animeTeam; delete you.animeTeam;
    const off = E.addHandFilter((h) => (h === you ? false : undefined));
    out.filter = count();
    off(); off();                                                       // (off twice is harmless)
    out.filterOff = count();
    E.addHandFilter(() => false);
    L.reset();                                                          // a new game: no filter outlives it
    out.afterReset = count();
    const e0 = L.errors.length;
    const off2 = E.addHandFilter(() => { throw new Error('bad filter'); });
    out.throwing = count(); out.reported = L.errors.length > e0;
    off2();
    out.carrierKept = !!c.ball;
    const ok = out.baseline > 0 && out.noStrip === 0 && out.afterExpiry > 0 && out.teammate > 0 && out.filter === 0
      && out.filterOff > 0 && out.afterReset > 0 && out.throwing > 0 && out.reported && out.carrierKept;
    return { ok, ...out };
  },

  // ---------------------------------------------------------------- bodies: addBodyPairFilter and the phase flag
  async bodyPairFilter() {
    const sim = await makeSim({ mode: 'practice', seed: 13, you: { style: 'test', ball: false } });
    const p = sim.you, h = sim.hoops[0], L = sim.layer, E = L.engine;
    const x0 = h.x + h.dir * 30, y0 = h.y + 4;
    const blocker = sim.add({ name: 'Wall', x: x0 + h.dir * 4, y: y0, brain: 'idle', ball: false });
    sim.run(0.4);
    // a dash straight at a standing body: does it go through?
    const dash = () => {
      sim.until(() => !p.down && !blocker.down && !L.status.noControl(p), 5);       // (a hard bump can stagger either)
      E.blink(p, x0, y0, { anywhere: true, stop: true, face: h.dir > 0 ? 0 : Math.PI });
      E.blink(blocker, x0 + h.dir * 4, y0, { anywhere: true, stop: true });
      sim.run(0.5);
      const bx = blocker.pos.x, by = blocker.pos.y;
      let minD = Infinity;
      const r = E.drive(p, { dir: { x: h.dir, y: 0 }, speed: 12, dist: 8 });
      sim.run(0.8, () => { minD = Math.min(minD, Math.hypot(p.pos.x - blocker.pos.x, p.pos.y - blocker.pos.y)); });
      const through = (p.pos.x - blocker.pos.x) * h.dir > 1;
      return { started: r.ok || r.reason, through, minD: +minD.toFixed(2), pushed: +Math.hypot(blocker.pos.x - bx, blocker.pos.y - by).toFixed(2) };
    };
    const out = {};
    out.baseline = dash();
    L.status.apply(p, { id: 'ttest.phase', cat: 'buff', flags: { phase: true }, dur: 3 });
    out.phase = dash();
    L.status.remove(p, 'ttest.phase');
    out.afterRemove = dash();
    const off = E.addBodyPairFilter((a, b) => (a === p || b === p ? false : undefined));
    out.filter = dash();
    off();
    out.filterOff = dash();
    E.addBodyPairFilter(() => false);
    L.reset();
    out.afterReset = dash();
    const blocked = (r) => r.started === true && !r.through && r.minD > 0.8, passed = (r) => r.started === true && r.through && r.minD < 0.6 && r.pushed < 0.5;
    const ok = blocked(out.baseline) && passed(out.phase) && blocked(out.afterRemove) && passed(out.filter)
      && blocked(out.filterOff) && blocked(out.afterReset);
    return { ok, ...out };
  },

  // ---------------------------------------------------------------- a cinematic refuses every press (layer.paused)
  async pausedCinematic() {
    const { sim, L, you } = await duel({ gap: 3, seed: 14 });
    await withDev(async () => L.dev.refill(you, 'both'));
    const before = L.check(you, 'a1');
    L.paused = () => true;
    const refused = ['a1', 'a2', 'zone', 'awaken'].map((s) => [L.activate(you, s, {}).reason, L.check(you, s).reason]);
    sim.run(0.2);
    const nothing = !L.state(you).running.length && L.state(you).slots.a1.cd === 0 && !L.state(you).zone.active && !L.state(you).awaken.active;
    const e0 = L.errors.length;
    L.paused = () => { throw new Error('bad predicate'); };
    const throwing = L.check(you, 'a1');
    L.paused = () => false;
    const after = L.activate(you, 'a1', {});
    const ok = before.ok && refused.every(([a, c]) => a === 'cinematic' && c === 'cinematic') && nothing
      && throwing.ok && L.errors.length > e0 && after.ok;
    return { ok, before: before.ok, refused, nothing, throwingTreatedAsNotPaused: throwing.ok, after: after.ok };
  },

  // ---------------------------------------------------------------- the same seed and the same presses: the same game
  async deterministic() {
    const play = async () => {
      const sim = await makeSim({ seed: 31, you: { style: 'test' }, opp: { style: 'test' } });
      const L = sim.layer, rng = mulberry32(5), log = [];
      L.bus.on('ability:resolve', (e) => log.push(`${e.t.toFixed(4)}:${e.ab.id}:${e.ok}`));
      sim.run(60, (s) => { for (const p of [s.you, s.opp]) if (rng() < 0.08) L.activate(p, rng() < 0.5 ? 'a1' : 'a2', { dir: { x: rng() - 0.5, y: rng() - 0.5 } }); });
      return { score: `${sim.match.score.human}-${sim.match.score.ai}`, at: sim.world.athletes.map((a) => `${a.pos.x.toFixed(3)},${a.pos.y.toFixed(3)}`).join(' '), log: log.join('|') };
    };
    const a = await play(), b = await play();
    return { ok: a.score === b.score && a.at === b.at && a.log === b.log && a.log.length > 0, score: a.score, at: a.at, resolves: a.log.split('|').length };
  },

  // ---------------------------------------------------------------- the Zone roll
  async zoneRoll() {
    return withDev(async () => {
      const sim = await makeSim({ mode: 'practice', you: { style: 'test' } });
      const L = sim.layer, p = sim.you;
      const q = sim.add({ name: 'Other', x: p.pos.x - 8, y: p.pos.y, brain: 'idle' });
      L.dev.refill(p, 'zone');
      L.dev.force(p, 'test.zone', 'gold');
      const r = L.activate(p, 'zone');
      const out = { outcome: r.outcome, fast: L.status.has(p, 'test.zone.fast'), slow: L.status.has(q, 'test.zone.slow') };
      const seen = new Set(); let tOff = null; const t0 = sim.world.time;
      L.bus.on('zone:off', (e) => { tOff = e.t; });
      sim.run(12, () => { const s = L.state(p).zone; if (s.active) seen.add(s.outcome); });
      out.kept = seen.size === 1 && seen.has('gold');
      out.dur = tOff == null ? null : +(tOff - t0).toFixed(4);
      out.cleaned = !L.status.has(p, 'test.zone.fast') && !L.status.has(q, 'test.zone.slow');
      // 3 outcomes at 6:3:1 over 3000 activations
      const cnt = { blue: 0, yellow: 0, gold: 0 }, N = 3000;
      for (let i = 0; i < N; i++) { L.dev.refill(p, 'zone'); cnt[L.activate(p, 'zone').outcome]++; L.meters.endZone(p, 'test'); }
      out.dist = cnt;
      const ok = out.outcome === 'gold' && out.fast && out.slow && out.kept && near(out.dur, 10, SUB + 1e-6) && out.cleaned
        && near(cnt.blue / N, 0.6, 0.03) && near(cnt.yellow / N, 0.3, 0.03) && near(cnt.gold / N, 0.1, 0.02);
      return { ok, ...out };
    });
  },

  // ---------------------------------------------------------------- the Awakening
  async awakening() {
    return withDev(async () => {
      const sim = await makeSim({ mode: 'practice', you: { style: 'test' } });
      const L = sim.layer, p = sim.you, out = {};
      const q = sim.add({ name: 'Target', x: p.pos.x - 6, y: p.pos.y, brain: 'idle' });
      sim.run(0.3);
      out.notReady = L.activate(p, 'awaken').reason;                       // 'not ready'
      L.activate(p, 'a2'); sim.run(0.3);                                    // test.shot: its cooldown runs
      const cdBefore = L.state(p).slots.a2.cd;
      sim.run(3);
      const b = sim.balls.find((b) => !b.heldBy); if (b && !p.ball) L.engine.grab(p, b); sim.run(0.4);
      L.dev.refill(p, 'awaken');
      L.engine.dropBall(p); sim.frame();
      out.needBall = L.activate(p, 'awaken').reason;                        // 'need ball'
      sim.run(1); const b2 = sim.balls.find((x) => !x.heldBy); if (b2) L.engine.grab(p, b2); sim.run(0.4);
      const r = L.activate(p, 'awaken');
      let s = L.state(p);
      out.awoke = r.ok && s.awaken.active && s.slots.a1.id === 'test.knock' && s.slots.a2.id === 'test.stun' && s.slots.a3?.id === 'test.finale' && s.slots.a3.available;
      out.cooldownsReset = cdBefore > 0 && L.state(p).slots.a2.ready;
      // the one-use ultimate: spent -> the awakening ends, the base slots come back
      const fin = L.activate(p, 'a3');
      let endWhy = null; L.bus.on('awaken:end', (e) => { endWhy = e.why; });
      sim.run(1.2);
      s = L.state(p);
      out.finale = fin.ok && q.down !== undefined && endWhy === 'spent' && !s.awaken.active && s.slots.a1.id === 'test.steal' && !s.slots.a3;
      // awake again and let it run out: 20 s
      sim.run(2.5);
      const b3 = sim.balls.find((x) => !x.heldBy); if (b3 && !p.ball) L.engine.grab(p, b3); sim.run(0.3);
      L.dev.refill(p, 'awaken');
      const t0 = sim.world.time; let tEnd = null; L.bus.on('awaken:end', (e) => { tEnd = e.t; });
      out.again = L.activate(p, 'awaken').ok;
      sim.run(21);
      out.dur = tEnd == null ? null : +(tEnd - t0).toFixed(4);
      // a reset leaves nothing behind
      L.dev.refill(p, 'both'); L.activate(p, 'zone'); L.engine.stun(q, 5); L.status.apply(p, { id: 'buff', caps: { accel: { mul: 1.2 } }, dur: 9 });
      L.reset();
      s = L.state(p);
      out.reset = !s.awaken.active && !s.zone.active && s.awaken.value === 0 && s.zone.value === 0 && !s.statuses.length && !L.status.list(q).length && !p.ath.mods.some((m) => m.id === MOD_ID);
      const ok = out.notReady === 'not ready' && out.needBall === 'need ball' && out.awoke && out.cooldownsReset && out.finale && out.again && near(out.dur ?? 0, 20, SUB + 1e-6) && out.reset;
      return { ok, ...out };
    });
  },

  // ---------------------------------------------------------------- meters: diminishing returns
  async meterGains() {
    const sim = await makeSim({ mode: 'practice', you: { style: 'test' } });
    const L = sim.layer, p = sim.you;
    const g = [L.meters.gain(p, 'steal'), L.meters.gain(p, 'steal'), L.meters.gain(p, 'steal')];
    sim.run(METERS.window + 0.5);
    const z0 = p.anime.meter.zone;
    const g4 = L.meters.gain(p, 'steal');
    const a = METERS.awaken.steal + METERS.zone.steal, d = METERS.diminish;
    const ok = near(g[0], a, 1e-9) && near(g[1], a * d, 1e-9) && near(g[2], a * d * d, 1e-9) && near(g4, a, 1e-9) && z0 > 0.08;
    return { ok, gains: g, afterWindow: g4, zoneTrickle: z0 };
  },

  // ---------------------------------------------------------------- steals and knocks never make two holders
  async noTwoHolders() {
    const out = [];
    for (const seed of [11, 12, 13]) {
      const sim = await makeSim({ seed, you: { style: 'test', slots: { a1: 'test.steal', a2: 'ttest.knock' } }, opp: { style: 'test', slots: { a1: 'test.steal', a2: 'ttest.knock' } } });
      const L = sim.layer, rng = mulberry32(seed);
      let maxHolders = 0, shared = 0, changes = 0;
      L.bus.on('possession', () => changes++);
      sim.run(100, (s) => {
        for (const p of [s.you, s.opp]) if (rng() < 0.15) L.activate(p, rng() < 0.5 ? 'a1' : 'a2', {});
        const hs = s.holders(); maxHolders = Math.max(maxHolders, hs.length);
        if (hs.length > 1 && hs[0].ball === hs[1].ball) shared++;
      }, { stopAtOver: false });
      out.push({ seed, maxHolders, shared, doubleHold: sim.match.poss.doubleHold, changes, score: { ...sim.match.score }, errors: L.errors.length });
      sim.dispose();
    }
    return { ok: out.every((o) => o.maxHolders <= 1 && o.shared === 0 && o.doubleHold === 0 && o.errors === 0) && out.reduce((s, o) => s + o.changes, 0) > 20, games: out };
  },

  // ---------------------------------------------------------------- five minutes of AI vs AI, abilities at random
  async aiGameFiveMinutes() {
    return withDev(async () => {
      const sim = await makeSim({ seed: 21, you: { style: 'test' }, opp: { style: 'test' } });
      const L = sim.layer, rng = mulberry32(77), slots = ['a1', 'a2', 'a3', 'zone', 'awaken'];
      const used = {}, failed = {};
      L.bus.on('ability:resolve', (e) => { if (e.ok) used[e.ab.id] = (used[e.ab.id] || 0) + 1; });
      L.bus.on('ability:fail', (e) => { failed[e.reason] = (failed[e.reason] || 0) + 1; });
      L.bus.on('zone:on', () => { used.zone = (used.zone || 0) + 1; });
      L.bus.on('awaken:start', () => { used.awaken = (used.awaken || 0) + 1; });
      let exceptions = 0, maxHolders = 0, shared = 0, doubleHold = 0, games = 1, scores = 0, phase = null, phaseT = 0, longest = 0, refillT = 0;
      const total = 300, dt = 1 / 60;
      for (let f = 0; f < total * 60; f++) {
        try {
          for (const p of [sim.you, sim.opp]) if (p && rng() < 0.1) L.activate(p, slots[Math.floor(rng() * slots.length)], { dir: { x: rng() * 2 - 1, y: rng() * 2 - 1 } });
          if ((refillT += dt) > 15) { refillT = 0; for (const p of [sim.you, sim.opp]) L.dev.refill(p, 'both'); }
          sim.frame(dt);
        } catch (e) { exceptions++; if (exceptions < 3) console.error(e); }
        const hs = sim.holders(); maxHolders = Math.max(maxHolders, hs.length); if (hs.length > 1 && hs[0].ball === hs[1].ball) shared++;
        const ph = sim.match.phase;
        if (ph !== phase) { phase = ph; phaseT = 0; } else { phaseT += dt; longest = Math.max(longest, phaseT); }
        // (a finished game - or a restart half-way, like Enter on the page - runs it back: a fresh game, the layer reset)
        if (ph === 'over' || f === total * 30) { doubleHold += sim.match.poss.doubleHold; scores += sim.match.score.human + sim.match.score.ai; sim.newGame(); games++; phase = null; }
      }
      doubleHold += sim.match.poss.doubleHold; scores += sim.match.score.human + sim.match.score.ai;
      // the reset leaves nothing behind
      L.reset();
      const clean = sim.world.athletes.every((a) => !a.anime.statuses.length && !a.anime.runs.length && !a.ath.mods.some((m) => m.id === MOD_ID) && a.sc.noError === false && !a.anime.awaken.active && !a.anime.zone.active && !L.engine.driving(a));
      const core = ['test.steal', 'test.shot', 'test.dash'].every((id) => used[id] > 0);
      const ok = exceptions === 0 && L.errors.length === 0 && L.bus.errors === 0 && maxHolders <= 1 && shared === 0 && doubleHold === 0 && longest < 40 && scores >= 10 && games >= 2 && clean && core;
      return { ok, exceptions, layerErrors: L.errors.length, maxHolders, shared, doubleHold, games, scores, longestPhase: +longest.toFixed(1), clean, used, failed };
    });
  },
};
