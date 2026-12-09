// Directive 10's shared machinery (A07; docs/anime/styles3-core.md): the ability history (and "running now"), per-move
// suppression (source-specific, bounded, the cooldown untouched, cleanup), theft (policy, lineage, recursion), shared
// uses and the shared cooldown, the forced meter add / bounded drain / hidden Zones, per-player modifiers (jump height,
// block window, dribble speed vs distance), vertical play (the backboard prediction, the self-pass with the ball
// reserved, rise / hang), the planning hold, linked transactions, the Star x Phantom reaction wiring, the digit pick,
// STYLE_IDS and the deal, the AWAKEN_HOLD rows. Small test-only abilities in hidden test Styles ('s3t*'); no Style of
// directive 10 is needed (the reaction uses FLASH as the stand-in partner).
//   node tools/anime-test.mjs styles3-core
import { makeSim } from './harness.js';
import { registerAbility, getAbility, registerUseGroup, registerSharedCooldown, SUPPRESS } from '../core/ability.js';
import { registerStyle, registerZone, listZones, setZoneEnabled, zoneAllowed, zonePool } from '../core/style.js';
import { canSteal, registerTheftPolicy } from '../core/theft.js';
import { HISTORY } from '../core/history.js';
import { registerReaction, unregisterReaction, registerReactionFinisher } from '../play/reactions.js';
import { dribbleSpeed } from '../play/dribble.js';
import { PLAN_MAX_TIMEOUT } from '../play/plan.js';
import { P, entry } from '../parity/index.js';
import { EV, PASS_CAT } from '../play/contracts.js';
import { STYLE_IDS, ALL_STYLE_IDS } from '../styles/index.js';
import { dealStride } from '../net/room.js';
import { AWAKEN_HOLD } from '../net/hold.js';
import { starPhantomSpec } from '../styles/phantom/index.js';
import { REACTION } from '../styles/phantom/config.js';
import { ACCENT, CLASS } from '../styles/copycat/config.js';
import { COURT } from '../../config.js';
import '../styles/flash/index.js';

const NO_STOP = { stopAtOver: false };
const CX = COURT.x + COURT.w / 2, CY = COURT.y + COURT.h / 2;
const FREE = { live: false };
const r3 = (x) => (x == null ? x : Math.round(x * 1000) / 1000);

// ---------------------------------------------------------------- test-only abilities and Styles
registerAbility({ id: 's3tA.zap', name: 'ZAP', cooldown: 5, requires: FREE, phases: [['wind', 0.1], ['act', 0.1]], commitAt: 'act', resolveAt: { phase: 'act', at: 0 }, resolve: () => ({ ok: true }) });
registerAbility({ id: 's3tA.long', name: 'LONG', cooldown: 4, requires: FREE, phases: [['go', 0.6]], commitAt: 'go', resolveAt: { phase: 'go', at: 0.5 }, resolve: () => ({ ok: true }) });
registerAbility({ id: 's3tA.flop', name: 'FLOP', cooldown: 3, requires: FREE, phases: [['go', 0.1]], commitAt: 'go', resolveAt: { phase: 'go', at: 0 }, resolve: () => ({ ok: false, reason: 'nope' }) });
registerAbility({ id: 's3tA.quiet', name: 'QUIET', cooldown: 1, requires: FREE, phases: [['go', 0.05]], history: false });
registerAbility({ id: 's3tA.ult', name: 'ULT', kind: 'awakened', cooldown: 1, requires: FREE, phases: [['go', 0.05]] });
registerAbility({ id: 's3tA.pick', name: 'PICK', cooldown: 1, requires: FREE, phases: [['menu', 2]], pick: (ctx, k) => { ctx.data.k = k; return { k }; } });
registerStyle({ id: 's3tA', name: 'S3TA', hidden: true, slots: { a1: 's3tA.zap', a2: 's3tA.long' }, awakening: { id: 's3tA.awaken', requires: null, dur: 5, slots: { a3: 's3tA.ult' } } });

// the thief stand-in
registerAbility({ id: 's3tT.pillage', name: 'PILLAGE', cooldown: 60, requires: FREE, phases: [['go', 0.05]], steals: true });
registerAbility({ id: 's3tT.idle', name: 'IDLE', cooldown: 1, requires: FREE, phases: [['go', 0.05]] });
registerStyle({ id: 's3tT', name: 'S3TT', hidden: true, slots: { a1: 's3tT.pillage', a2: 's3tT.idle' }, zones: ['s3tT.devour'] });

// a Limited Style
registerAbility({ id: 's3tL.move', name: 'LTD', cooldown: 4, requires: FREE, phases: [['go', 0.05]] });
registerStyle({ id: 's3tL', name: 'S3TL', hidden: true, limited: true, slots: { a1: 's3tL.move', a2: 's3tT.idle' } });

// shared uses (Star Drive / Star Pass) and the shared cooldown (Rough Play + Stolen Dribble)
registerAbility({ id: 's3tU.drive', name: 'SDRIVE', kind: 'awakened', cooldown: 0, requires: FREE, phases: [['go', 0.05]] });
registerAbility({ id: 's3tU.pass', name: 'SPASS', kind: 'awakened', cooldown: 0, requires: FREE, phases: [['go', 0.05]] });
registerAbility({ id: 's3tU.rough', name: 'ROUGH', cooldown: 65, requires: FREE, phases: [['go', 0.05]] });
registerAbility({ id: 's3tU.sdrib', name: 'SDRIB', cooldown: 65, requires: FREE, phases: [['go', 0.05]] });
registerStyle({ id: 's3tU', name: 'S3TU', hidden: true, slots: { a1: 's3tU.rough', a2: 's3tU.sdrib' }, awakening: { id: 's3tU.awaken', requires: null, dur: 30, slots: { a1: 's3tU.drive', a2: 's3tU.pass' } } });
registerUseGroup({ id: 's3tU.star', abilities: ['s3tU.drive', 's3tU.pass'], uses: 5 });
registerSharedCooldown({ id: 's3tU.timer', abilities: ['s3tU.rough', 's3tU.sdrib'] });

// a hidden Zone (Formless: registered, off the pool)
registerZone({ id: 's3tT.devour', name: 'DEVOUR', dur: 10 });
registerZone({ id: 's3tT.formless', name: 'FORMLESS', dur: 10, hidden: true });

async function withSim(opts, fn) { const sim = await makeSim(opts); try { return await fn(sim); } finally { sim.dispose(); } }
function listen(sim, types) {
  const got = [];
  const offs = types.map((ty) => sim.layer.bus.on(ty, (e) => got.push({ type: ty, ...e })));
  got.off = () => offs.forEach((o) => o());
  return got;
}
function people(sim, list) {
  const out = { you: sim.you };
  sim.you.animeTeam = 0;
  for (const o of list) { const a = sim.add({ name: o.name, x: o.x, y: o.y, brain: 'idle', facing: o.facing ?? 0, ball: o.ball ?? false, style: o.style }); a.animeTeam = o.team ?? 0; out[o.name] = a; }
  sim.run(0.1, null, NO_STOP);
  return out;
}
const place = (sim, p, x, y, face = 0) => { sim.layer.engine.blink(p, x, y, { anywhere: true, stop: true, face }); p.vel.x = p.vel.y = 0; p.facing = p.bodyFacing = face; };
const awaken = (L, p) => { L.meters.add(p, 'awaken', 1); return L.activate(p, 'awaken'); };

export const tests = {
  // ---------------------------------------------------------------- §1 the history
  async historyRing() {
    return withSim({ seed: 31, mode: 'practice', you: { brain: 'idle' } }, async (sim) => {
      const L = sim.layer, { you: p } = people(sim, []);
      L.equip(p, 's3tA');
      const ev = listen(sim, ['history:add', 'history:result']);
      L.activate(p, 'a1'); sim.run(0.05, null, NO_STOP);
      L.abilities.cancelRun(L.abilities.running(p)[0], 'test');          // cancelled before its commit: not recorded
      const afterCancel = L.history.list(p).length;
      L.abilities.resetCooldown(p, 's3tA.zap');
      L.activate(p, 'a1'); sim.run(0.3, null, NO_STOP);
      const zap = L.history.last(p);
      L.activate(p, 'a2'); sim.run(0.1, null, NO_STOP);
      const runningNow = L.history.running(p).map((e) => e.abilityId);
      sim.run(0.7, null, NO_STOP);
      const runningAfter = L.history.running(p).length;
      L.abilities.borrow(p, 's3tA.flop', { slot: 'a1', force: true });
      L.activate(p, 'a1'); sim.run(0.2, null, NO_STOP);
      const flop = L.history.lastOf(p, 's3tA.flop'), okOnly = L.history.last(p, { result: 'ok' })?.abilityId;
      L.abilities.borrow(p, 's3tA.quiet', { slot: 'a1', force: true });
      L.activate(p, 'a1'); sim.run(0.2, null, NO_STOP);
      const quietSeen = L.history.lastOf(p, 's3tA.quiet');
      for (let i = 0; i < HISTORY.max + 2; i++) { L.abilities.resetCooldown(p, 's3tA.long'); L.activate(p, 'a2'); sim.run(0.7, null, NO_STOP); }
      const n = L.history.list(p).length;
      ev.off();
      const ok = afterCancel === 0 && zap?.abilityId === 's3tA.zap' && zap.result === 'ok' && zap.style === 's3tA' && zap.slot === 'a1' && Number.isInteger(zap.tick) && zap.lineage?.acquiredBy == null
        && runningNow.join() === 's3tA.long' && runningAfter === 0 && flop?.result === 'fail' && okOnly === 's3tA.long' && !quietSeen && n === HISTORY.max
        && ev.some((e) => e.type === 'history:add') && ev.some((e) => e.type === 'history:result');
      return { ok, afterCancel, zap: zap && { id: zap.abilityId, result: zap.result, tick: zap.tick, slot: zap.slot }, runningNow, runningAfter, flop: flop?.result, okOnly, quiet: !!quietSeen, n };
    });
  },

  // ---------------------------------------------------------------- §2 suppression
  async suppressionRules() {
    return withSim({ seed: 32, mode: 'practice', you: { brain: 'idle' } }, async (sim) => {
      const L = sim.layer, { you: V, T, T2 } = people(sim, [{ name: 'T', x: CX + 6, y: CY, team: 1 }, { name: 'T2', x: CX + 6, y: CY + 6, team: 1 }]);
      L.equip(V, 's3tA'); L.equip(T, 's3tT'); L.equip(T2, 's3tT');
      L.activate(V, 'a1'); sim.run(0.3, null, NO_STOP);               // the zap on its own 5 s cooldown
      const cd0 = L.state(V).slots.a1.cd;
      const ev = listen(sim, ['ability:suppress', 'ability:restore']);
      L.abilities.suppress(V, 's3tA.zap', { by: T, source: 's3tT.pillage', dur: 2 });
      L.abilities.suppress(V, 's3tA.zap', { by: T, source: 's3tT.pillage', dur: 1 });   // the same source: refreshed to the max, not stacked
      L.abilities.suppress(V, 's3tA.zap', { by: T2, source: 's3tT.pillage', dur: 1 });  // another source: its own entry
      const entries = L.abilities.suppressions(V).length, st = L.state(V).slots.a1;
      L.abilities.resetCooldown(V, 's3tA.zap');
      const refused = L.activate(V, 'a1');
      sim.run(1.2, null, NO_STOP);
      const mid = L.abilities.suppressedOf(V, 's3tA.zap');
      sim.run(1.0, null, NO_STOP);
      const back = L.activate(V, 'a1');
      sim.run(0.3, null, NO_STOP);
      // the cooldown is untouched by suppression: suppress a move mid-cooldown, lift it, the cooldown runs on
      const cdA = L.state(V).slots.a1.cd;
      L.abilities.suppress(V, 's3tA.zap', { by: T, source: 's3tT.pillage', dur: 1 });
      sim.run(0.5, null, NO_STOP);
      const cdB = L.state(V).slots.a1.cd;
      // the chain cap: refreshes never push past chainT0 + SUPPRESS.maxChain
      L.abilities.unsuppress(V);
      L.abilities.suppress(V, 's3tA.long', { by: T, source: 'x', dur: 30 });
      sim.run(1, null, NO_STOP);
      const capped = L.abilities.suppress(V, 's3tA.long', { by: T, source: 'x', dur: 60 });
      const capLeft = L.abilities.suppressedOf(V, 's3tA.long')?.left;
      // the source's cleanup lifts what it placed
      L.cleanupSource(T, 'leave');
      const afterClean = L.abilities.suppressions(V).length;
      ev.off();
      const ok = cd0 > 4 && entries === 2 && st.suppressed && st.suppressed.left > 1.9 && st.timers.suppressed > 1.9 && !refused.ok && refused.reason === 'stolen' && /stolen/i.test(refused.text || '')
        && mid && mid.byKey != null && back.ok && cdB < cdA && cdA - cdB > 0.4 && capLeft <= SUPPRESS.maxChain - 1 + 1e-6 && afterClean === 0
        && ev.filter((e) => e.type === 'ability:restore').length >= 1 && !!capped;
      return { ok, cd0: r3(cd0), entries, sup: st.suppressed, refused, mid: mid && r3(mid.left), back: back.ok, cdA: r3(cdA), cdB: r3(cdB), capLeft: r3(capLeft), afterClean };
    });
  },

  // ---------------------------------------------------------------- §3 theft
  async theftPolicyAndLineage() {
    return withSim({ seed: 33, mode: 'practice', you: { brain: 'idle' } }, async (sim) => {
      const L = sim.layer, { you: T, V, M, C } = people(sim, [{ name: 'V', x: CX + 6, y: CY, team: 1 }, { name: 'M', x: CX - 6, y: CY, team: 0 }, { name: 'C', x: CX + 6, y: CY + 8, team: 1 }]);
      L.equip(T, 's3tT'); L.equip(V, 's3tA'); L.equip(M, 's3tA'); L.equip(C, 's3tT');
      const noHistory = L.theft.steal(T, V, 's3tA.zap', { slot: 'a1' });
      L.activate(V, 'a1'); L.activate(M, 'a1'); sim.run(0.3, null, NO_STOP);
      const mate = L.theft.steal(T, M, 's3tA.zap', { slot: 'a1' });
      const ev = listen(sim, ['theft:start', 'theft:end']);
      const s = L.theft.steal(T, V, 's3tA.zap', { slot: 'a1', by: 's3tT.pillage', suppress: { dur: 4 } });
      const st = L.state(T).slots.a1, vSup = L.state(V).slots.a1.suppressed;
      // the stolen instance can't be copied from the thief
      const copyBack = L.abilities.borrow(C, 's3tA.zap', { slot: 'a1', from: T, force: true });
      const used = L.activate(T, 'a1');
      sim.run(0.3, null, NO_STOP);
      const after = L.state(T).slots.a1.id;
      ev.off();
      const pol = {
        awakened: canSteal('s3tA.ult'), copier: canSteal('s3tT.pillage'), limited: canSteal('s3tL.move'), devour: canSteal('s3tL.move', { expand: ['devour'] }),
        total: canSteal('s3tL.move', { expand: ['totalTheft'] }), base: canSteal('s3tA.zap'),
      };
      registerTheftPolicy('s3t.strict', { kinds: ['base'], excludeAbilities: ['s3tA.zap'] });
      const strict = canSteal('s3tA.zap', { policy: 's3t.strict' });
      const ok = !noHistory.ok && noHistory.reason === 'no history' && !mate.ok && mate.reason === 'not an opponent' && s.ok && st.id === 's3tA.zap'
        && st.stolen?.originId === 's3tA.zap' && st.borrowed?.acquiredBy === 'steal' && vSup?.left > 3.9 && !copyBack.ok && copyBack.reason === 'stolen instance'
        && used.ok && after === 's3tT.pillage' && ev.some((e) => e.type === 'theft:start') && ev.some((e) => e.type === 'theft:end')
        && pol.awakened === 'kind' && pol.copier === 'recursive' && pol.limited === 'limited' && pol.devour === null && pol.total === null && pol.base === null && strict === 'excluded'
        && L.history.lastOf(T, 's3tA.zap')?.lineage?.acquiredBy === 'steal';
      return { ok, noHistory: noHistory.reason, mate: mate.reason, s: s.ok, st: { id: st.id, stolen: st.stolen }, vSup, copyBack: copyBack.reason, used: used.ok, after, pol, strict };
    });
  },

  // ---------------------------------------------------------------- §4 shared uses and the shared cooldown
  async sharedUsesAndCooldown() {
    return withSim({ seed: 34, mode: 'practice', you: { brain: 'idle' } }, async (sim) => {
      const L = sim.layer, { you: p } = people(sim, []);
      L.equip(p, 's3tU');
      L.activate(p, 'a1'); sim.run(0.2, null, NO_STOP);
      const shared = { rough: L.state(p).slots.a1.cd, sdrib: L.state(p).slots.a2.cd, sdribTry: L.activate(p, 'a2').reason };
      const aw = awaken(L, p); sim.run(0.1, null, NO_STOP);
      const g0 = L.abilities.useGroup(p, 's3tU.star');
      const seq = [];
      // five uses across the two moves; the slot shows the shared count; spent, the Awakening has nothing left (it ends)
      let slot = null;
      for (let i = 0; i < 5; i++) { if (i === 4) slot = L.state(p).slots.a1; const r = L.activate(p, i % 2 ? 'a2' : 'a1'); seq.push(r.ok ? 'ok' : r.reason); sim.run(0.1, null, NO_STOP); }
      const left = L.abilities.useGroup(p, 's3tU.star').left, awakeAfter = p.anime.awaken.active;
      // a use group spent refuses a member even outside the slot logic (a forced re-awaken would refill it)
      const gate = L.abilities.usesLeft(p, 's3tU.drive');
      L.abilities.resetAllCooldowns(p);                          // cooldown resets never refill the uses
      const afterReset = L.abilities.useGroup(p, 's3tU.star').left;
      const ok = shared.rough > 60 && Math.abs(shared.rough - shared.sdrib) < 1e-9 && shared.sdribTry === 'cooldown' && aw.ok && g0?.max === 5 && g0.left === 5
        && seq.join() === 'ok,ok,ok,ok,ok' && left === 0 && !awakeAfter && gate === 0 && slot.usesLeft === 1 && slot.usesMax === 5 && slot.useGroup === 's3tU.star' && afterReset === 0;
      return { ok, shared: { rough: r3(shared.rough), sdrib: r3(shared.sdrib), sdribTry: shared.sdribTry }, aw: aw.ok, g0, seq, left, awakeAfter, gate, slot: { usesLeft: slot.usesLeft, usesMax: slot.usesMax, useGroup: slot.useGroup }, afterReset };
    });
  },

  // ---------------------------------------------------------------- §5 meters and hidden Zones
  async metersAndHiddenZones() {
    return withSim({ seed: 35, mode: 'practice', you: { brain: 'idle' } }, async (sim) => {
      const L = sim.layer, { you: p, O1, O2, M } = people(sim, [{ name: 'O1', x: CX + 6, y: CY, team: 1 }, { name: 'O2', x: CX + 6, y: CY + 6, team: 1 }, { name: 'M', x: CX - 6, y: CY, team: 0 }]);
      for (const q of [p, O1, O2, M]) L.equip(q, 's3tT');
      const pool = zonePool('s3tT'), listedAll = listZones('s3tT').map((z) => z.id), listedVis = listZones('s3tT', { hidden: false }).map((z) => z.id);
      const allowed0 = zoneAllowed('s3tT.formless');
      setZoneEnabled('s3tT.formless', true);
      const allowed1 = zoneAllowed('s3tT.formless');
      setZoneEnabled('s3tT.formless', false);
      for (const q of [O1, O2, M]) L.meters.add(q, 'zone', 0.5);
      const d = L.meters.drainOpponents(p, 'zone', 0.1, { source: 's3tT.devour' });
      const zones = [O1, O2, M].map((q) => r3(q.anime.meter.zone));
      L.meters.add(p, 'zone', 1); L.activate(p, 'zone'); sim.run(0.05, null, NO_STOP);
      const plain = L.meters.add(p, 'awaken', 0.2);
      L.meters.add(p, 'zone', 0.3);
      const zoneOn = p.anime.meter.zone;
      const forced = L.meters.add(p, 'zone', 0.3, { force: true });
      const ok = pool.join() === 's3tT.devour' && listedAll.includes('s3tT.formless') && !listedVis.includes('s3tT.formless') && !allowed0 && allowed1
        && d.total > 0.19 && d.list.length === 2 && zones.join() === '0.4,0.4,0.5' && plain > 0 && forced > 0;
      return { ok, pool, listedAll, listedVis, allowed0, allowed1, drained: r3(d.total), zones, plain: r3(plain), zoneOn: r3(zoneOn), forced: r3(forced) };
    });
  },

  // ---------------------------------------------------------------- §6 per-player modifiers
  async perPlayerMods() {
    return withSim({ seed: 36, mode: 'practice', play: true, you: { brain: 'idle', ball: true } }, async (sim) => {
      const L = sim.layer, pl = sim.play, { you: p, A, B } = people(sim, [{ name: 'A', x: CX + 6, y: CY, team: 1 }, { name: 'B', x: CX + 6, y: CY + 6, team: 1 }]);
      const base = { jump: P('jump.height', p), to: P('block.active.to', p), r: P('block.r', p), sp: dribbleSpeed(p), dist: P('dribble.distMul', p) };
      pl.mods.apply(p, { family: 's3t.animal', by: A, caps: { 'jump.height': { mul: 1.4 }, 'block.active.to': { mul: 1.3 } }, dur: 5 });
      pl.mods.apply(p, { family: 's3t.vision', by: A, caps: { 'dribble.speedMul': { mul: 1.25 } }, dur: 5 });
      pl.mods.apply(B, { family: 's3t.devour', by: A, caps: { 'block.r': { mul: 0.9 } }, dur: 5 });
      pl.mods.apply(B, { family: 's3t.devour', by: p, caps: { 'block.r': { mul: 0.9 } }, dur: 5 });   // a second source: not stacked
      sim.run(0.05, null, NO_STOP);
      const on = { jump: P('jump.height', p), to: P('block.active.to', p), sp: dribbleSpeed(p), dist: P('dribble.distMul', p), rB: P('block.r', B), list: pl.mods.list(B).length };
      pl.mods.remove(B, 's3t.devour', A);
      sim.run(0.05, null, NO_STOP);
      const oneLeft = P('block.r', B);
      L.cleanupSource(A, 'leave'); L.cleanupSource(p, 'leave');
      sim.run(0.05, null, NO_STOP);
      const off = { jump: P('jump.height', p), rB: P('block.r', B), n: pl.mods.list(p).length + pl.mods.list(B).length };
      const ok = Math.abs(on.jump / base.jump - 1.4) < 1e-6 && Math.abs(on.to / base.to - 1.3) < 1e-6 && Math.abs(on.sp - 1.25) < 1e-6 && Math.abs(on.dist - base.dist) < 1e-9
        && Math.abs(on.rB / base.r - 0.9) < 1e-6 && on.list === 2 && Math.abs(oneLeft / base.r - 0.9) < 1e-6 && off.jump === base.jump && off.rB === base.r && off.n === 0
        && base.sp === 1 && base.dist === 1;
      return { ok, base, on, oneLeft, off };
    });
  },

  // ---------------------------------------------------------------- §7 vertical play
  async aerialBoardAndSelfPass() {
    return withSim({ seed: 37, mode: 'practice', play: true, you: { brain: 'idle', ball: true } }, async (sim) => {
      const L = sim.layer, pl = sim.play, E = L.engine, { you: p, D } = people(sim, [{ name: 'D', x: CX, y: CY + 10, team: 1 }]);
      const h = E.attackHoop(p);
      place(sim, p, h.x + h.dir * 9, h.y + 3, Math.atan2(-3, -h.dir * 9));
      sim.run(0.1, null, NO_STOP);
      // the pure prediction is the engine's: the same throw twice gives the same answer, and it meets the glass
      const b = p.ball, vel = pl.aerial.boardThrow(p, h, { aimZ: 12, speed: 28 });
      const s0 = { x: b.x, y: b.y, z: b.z, vx: vel.vx, vy: vel.vy, vz: vel.vz };
      const pr1 = pl.aerial.predictBoard(s0, h), pr2 = pl.aerial.predictBoard(s0, h);
      // a straight-up self-pass: the ball reserved to p (D can't take it), caught again in the air, the same ball (one ball)
      const tok0 = pl.reserve.ball.token();
      const ev = listen(sim, ['play:aerial.catch', 'play:aerial.miss', 'play:aerial.selfPass']);
      const sp = pl.aerial.selfPass(p, { vel: { vx: 0, vy: 0, vz: 16 }, catch: { zMin: 2, zMax: 11, r: 3, window: 2.5 }, source: 's3t' });
      const resv = pl.reserve.ballR()?.by === p;
      const grab = pl.reserve.ballGate?.(null, D, 'recover', {});
      sim.run(0.1, null, NO_STOP);
      const early = !p.ball;                                           // (still in the air: the volume opens on the way down)
      const r = pl.aerial.rise(p, { height: 5, hang: 0.3, source: 's3t' });
      let maxZ = 0, hangT = 0;
      for (let i = 0; i < 120 && !p.ball; i++) { sim.run(1 / 60, null, NO_STOP); maxZ = Math.max(maxZ, p.z || 0); if (pl.aerial.rising(p)?.phase === 'hang') hangT += 1 / 60; }
      ev.off();
      const caught = ev.find((e) => e.type === 'play:aerial.catch');
      const balls = sim.world.athletes.filter((a) => a.ball).length + sim.balls.filter((x) => !x.heldBy && !x.test).length;
      const ok = !!pr1 && pr1.hitT > 0 && JSON.stringify(pr1.at) === JSON.stringify(pr2.at) && sp.ok && resv && !!grab && !!r && early && hangT > 0.2
        && !!caught && p.ball && pl.holder() === p && balls === 1 && maxZ > 3 && tok0.id === pl.reserve.ball.token().id && !pl.reserve.ballR();
      return { ok, early, pr: pr1 && { hitT: r3(pr1.hitT), hit: pr1.hit && { z: r3(pr1.hit.z) }, catchT: r3(pr1.catchT) }, sp: sp.ok, resv, grab, caught: !!caught, holder: pl.holder()?.name, balls, maxZ: r3(maxZ), hangT: r3(hangT) };
    });
  },

  // ---------------------------------------------------------------- §8 the planning hold
  async planningHold() {
    return withSim({ seed: 38, mode: 'practice', play: true, you: { brain: 'idle', ball: true } }, async (sim) => {
      const L = sim.layer, pl = sim.play, E = L.engine, { you: p, D, M } = people(sim, [{ name: 'D', x: CX + 4, y: CY + 3, team: 1 }, { name: 'M', x: CX - 8, y: CY - 6, team: 0 }]);
      L.equip(D, 's3tA');
      const h = E.attackHoop(p);
      place(sim, p, h.x + h.dir * 40, h.y, h.dir > 0 ? Math.PI : 0);
      sim.run(0.1, null, NO_STOP);
      const ev = listen(sim, ['plan:start', 'plan:commit', 'plan:cancel', 'plan:follow']);
      const d0 = { x: D.pos.x, y: D.pos.y };
      const b = pl.plan.begin(p, { source: 's3t.hundred', maxLen: 20, grow: 10, timeout: 30 });
      D.vel.x = 20;                                                    // pushed: still held
      sim.run(0.5, null, NO_STOP);
      const mid = pl.plan.of(p), held = pl.plan.held(D), heldYou = pl.plan.held(p);
      const actD = pl.actions.can(D, 'jump', {}).reason, abD = L.activate(D, 'a1').reason;
      const dMove = Math.hypot(D.pos.x - d0.x, D.pos.y - d0.y);
      const busy = pl.plan.begin(M, {}).reason;
      sim.run(2.0, null, NO_STOP);
      const done = ev.find((e) => e.type === 'plan:commit');
      const route = done?.plan?.route || [];
      let len = 0; for (let i = 1; i < route.length; i++) len += Math.hypot(route[i].x - route[i - 1].x, route[i].y - route[i - 1].y);
      const freeD = L.check(D, 'a1').ok;
      // the route, run with the engine's drive
      let arrived = false;
      const F = pl.plan.follow(p, route, { speed: 40, onArrive: () => { arrived = true; } });
      for (let i = 0; i < 120 && !arrived; i++) sim.run(1 / 60, null, NO_STOP);
      const end = route[route.length - 1], miss = end ? Math.hypot(p.pos.x - end.x, p.pos.y - end.y) : 99;
      // a second plan: the source leaving cancels it (the ball's reservation goes with it)
      const b2 = pl.plan.begin(p, { source: 's3t.hundred', maxLen: 20, grow: 10 });
      L.cleanupSource(p, 'leave');
      const cancelled = ev.find((e) => e.type === 'plan:cancel');
      ev.off();
      const ok = b.ok && b.plan.timeout === PLAN_MAX_TIMEOUT && mid?.state === 'planning' && held && !heldYou && actD === 'wait' && abD === 'wait' && dMove < 0.05 && busy === 'busy'
        && done?.why === 'length' && Math.abs(len - 20) < 0.05 && route.length >= 5 && typeof done.plan.endPaint === 'boolean' && freeD && !!F && arrived && miss < 1.5
        && b2.ok && cancelled?.why === 'leave' && !pl.reserve.ballR() && !pl.plan.active() && P('plan.timeout') < 10 && entry('plan.timeout').ev === 'estimate';
      return { ok, b: b.ok, timeout: b.plan?.timeout, mid: mid?.state, held, heldYou, actD, abD, dMove: r3(dMove), busy, why: done?.why, len: r3(len), pts: route.length, endPaint: done?.plan?.endPaint, freeD, arrived, miss: r3(miss), b2: b2.ok, cancelled: cancelled?.why };
    });
  },

  // the clock: a planning hold stops the match clock (1v1 match), and only while it holds
  async planningStopsClock() {
    return withSim({ seed: 39, mode: 'practice', play: true, you: { brain: 'idle' } }, async (sim) => {
      const IDLE = { read: () => ({ dir: { x: 0, y: 0 }, moves: [], arrows: [] }) }, pl = sim.play, m = pl.match.start({ mode: '1v1', sim, brainFor: () => IDLE });
      sim.match = m;
      try {
        sim.until(() => m.state === 'live', 6);
        const c0 = m.clock;
        const rel = pl.match.holdClock('s3t');
        sim.run(1, null, NO_STOP);
        const c1 = m.clock, heldNow = pl.match.clockHeld();
        rel();
        sim.run(1, null, NO_STOP);
        const c2 = m.clock;
        const ok = m.state === 'live' && heldNow && Math.abs(c1 - c0) < 1e-9 && c2 < c1 - 0.9 && !pl.match.clockHeld();
        return { ok, state: m.state, c0: r3(c0), c1: r3(c1), c2: r3(c2), heldNow };
      } finally { m?.stop(); sim.match = null; }
    });
  },

  // ---------------------------------------------------------------- §9 linked transactions
  async linkedPasses() {
    return withSim({ seed: 40, mode: 'practice', play: true, you: { brain: 'idle', ball: true } }, async (sim) => {
      const L = sim.layer, pl = sim.play, { you: p, M } = people(sim, [{ name: 'M', x: CX + 14, y: CY, team: 0 }]);
      place(sim, p, CX, CY, 0); place(sim, M, CX + 14, CY, Math.PI);
      sim.run(0.1, null, NO_STOP);
      const ev = listen(sim, ['link:open', 'link:received', 'link:return', 'link:end']);
      const Lk = pl.link.open({ kind: 's3t.force', by: p, partner: M });
      const t = pl.pass.throw(p, { to: M, category: PASS_CAT.PROTECTED, named: true });
      Lk.expectCatch(p, M, { window: 2 });
      for (let i = 0; i < 120 && Lk.stage !== 'received'; i++) sim.run(1 / 60, null, NO_STOP);
      const holds = Lk.holds(M);
      const back = Lk.returnPass(M, p, { window: 2 });
      const resv = pl.reserve.ballR()?.kind === 'link';
      for (let i = 0; i < 120 && Lk.stage !== 'received'; i++) sim.run(1 / 60, null, NO_STOP);
      const home = pl.holder() === p;
      Lk.done('finished');
      // a second link: the ball changes hands outside the link -> the return pass is refused, the link cancelled
      const L2 = pl.link.open({ kind: 's3t.force', by: p, partner: M });
      pl.pass.throw(p, { to: M, category: PASS_CAT.PROTECTED, named: true });
      L2.expectCatch(p, M, { window: 2 });
      for (let i = 0; i < 120 && L2.stage !== 'received'; i++) sim.run(1 / 60, null, NO_STOP);
      sim.run(2 / 60, null, NO_STOP);                                   // (one change of hands per frame)
      const ho = pl.ball.transfer(M, p, 'handoff', { force: true, teammate: true });
      const back2 = L2.returnPass(M, p, {});
      ev.off();
      const ok = t.ok && holds && back.ok && resv && home && Lk.state === 'done' && !back2.ok && L2.state === 'cancelled' && !pl.reserve.ballR()
        && ev.filter((e) => e.type === 'link:received').length >= 3 && ev.some((e) => e.type === 'link:return');
      return { ok, t: t.ok, holds, back: back.ok, resv, home, state: Lk.state, ho: ho.ok || ho.reason, back2: back2.reason, L2: L2.state, why2: L2.why, events: ev.map((e) => e.type + (e.why ? ':' + e.why : '')) };
    });
  },

  // ---------------------------------------------------------------- §10 the reaction wiring (FLASH stands in for STAR)
  async reactionWiring() {
    const id = 's3t.reaction';
    registerReaction(starPhantomSpec({ id, partnerStyle: 'flash', partnerAbility: 'flash.dash' }));
    let finished = 0;
    const offFin = registerReactionFinisher(id, (ctx) => { finished++; return ctx.play.finish.alleyOop(ctx.q, { ability: true, kind: 'dunk' }); });
    try {
      const go = (dirToHoop) => withSim({ seed: 41, mode: 'practice', play: true, you: { brain: 'idle', ball: true, style: 'phantom' } }, async (sim) => {
        const L = sim.layer, pl = sim.play, E = L.engine, { you: p, F } = people(sim, [{ name: 'F', x: CX, y: CY, team: 0, style: 'flash' }]);
        const h = E.attackHoop(p);
        place(sim, p, h.x + h.dir * 34, h.y, Math.atan2(0, -h.dir));
        place(sim, F, h.x + h.dir * 22, h.y + 4, 0);
        sim.run(0.1, null, NO_STOP);
        const ev = listen(sim, [EV.REACTION, 'reaction:catch', 'reaction:end', 'phantom:bullet', EV.RESERVE_START]);
        const dash = L.activate(F, 'a1', { dir: dirToHoop ? { x: -h.dir, y: 0 } : { x: 0, y: 1 } });
        sim.run(0.05, null, NO_STOP);
        const spec = starPhantomSpec({ id, partnerStyle: 'flash', partnerAbility: 'flash.dash' });
        const dbg = { court: spec.court(p, F, { layer: L }), found: !!pl.reactions.find(p, 'phantom.bulletPass'), half: E.half(F), vel: [r3(F.vel.x), r3(F.vel.y)], running: L.abilities.running(F).map((x) => x.ab.id), styleP: L.styleOf(p)?.id, styleF: L.styleOf(F)?.id };
        const evR = listen(sim, ['reaction:refused']);
        const r = L.activate(p, 'a2', { to: F });
        sim.run(0.25, null, NO_STOP);
        dbg.refused = evR.map((e) => e.reason); evR.off();
        const R = pl.reactions.reservationOf(F), dashCd = L.state(F).slots.a1.cd;
        sim.run(3.0, null, NO_STOP);
        ev.off();
        const rel = ev.find((e) => e.type === 'phantom:bullet' && e.stage === 'release');
        return { dash: dash.ok, r: r.ok, reaction: ev.some((e) => e.type === EV.REACTION && e.id === id), reserved: ev.some((e) => e.type === EV.RESERVE_START && e.kind === id && e.ball), R: !!R,
          category: rel?.category ?? null, caught: ev.some((e) => e.type === 'reaction:catch' && e.id === id), dashCd: r3(dashCd), dbg };
      });
      const toward = await go(true), away = await go(false);
      const ok = toward.dash && toward.r && toward.reaction && toward.reserved && toward.category === PASS_CAT.CINEMATIC && toward.caught && finished === 1 && toward.dashCd > 0
        && away.r && !away.reaction && away.category !== PASS_CAT.CINEMATIC && REACTION.partnerAbility === 'star.sprint';
      return { ok, toward, away, finished };
    } finally { unregisterReaction(id); offFin(); }
  },

  // the cleanup routes: a roster 'leave' / 'release' lifts what the source placed (SUPPRESS.cleanup), a 'takeover'
  // keeps it; the match's end lifts every suppression
  async cleanupRoutes() {
    return withSim({ seed: 44, mode: 'practice', play: true, you: { brain: 'idle' } }, async (sim) => {
      const L = sim.layer, { you: V, T } = people(sim, [{ name: 'T', x: CX + 6, y: CY, team: 1 }]);
      L.equip(V, 's3tA'); L.equip(T, 's3tT');
      const put = () => L.abilities.suppress(V, 's3tA.zap', { by: T, source: 's3tT.pillage', dur: 9 });
      const n = () => L.abilities.suppressions(V).length;
      const out = {};
      for (const change of ['takeover', 'leave', 'release']) { put(); sim.play.emit(EV.MATCH + 'roster', { who: T, change }); out[change] = n(); L.abilities.unsuppress(V); }
      put(); sim.play.emit(EV.MATCH + 'results', { who: null }); out.results = n();
      put(); L.unequip(T); out.unequip = n();
      const ok = out.takeover === 1 && out.leave === 0 && out.release === 0 && out.results === 0 && out.unequip === 0 && SUPPRESS.cleanup.takeover === false;
      return { ok, out };
    });
  },

  // the planning hold is deterministic: an AI-steered plan on the same seed draws the same route
  async planDeterministic() {
    const run = () => withSim({ seed: 45, mode: 'practice', play: true, you: { brain: 'idle', ball: true } }, async (sim) => {
      const L = sim.layer, pl = sim.play, E = L.engine, p = sim.you;
      sim.run(0.1, null, NO_STOP);
      const h = E.attackHoop(p);
      place(sim, p, h.x + h.dir * 40, h.y + 5, 0);
      sim.run(0.05, null, NO_STOP);
      let plan = null;
      pl.plan.begin(p, { source: 's3t', onCommit: (v) => { plan = v; } });
      sim.run(6, null, NO_STOP);
      return plan && { why: plan.why, route: plan.route.map((q) => `${q.x.toFixed(4)},${q.y.toFixed(4)}`).join(' '), endPaint: plan.endPaint, len: r3(plan.len) };
    });
    const a = await run(), b = await run();
    const ok = !!a && a.route === b.route && a.why === 'arrived' && a.len < P('plan.maxLen') && a.endPaint === true && b.endPaint === true;
    return { ok, why: a?.why, len: a?.len, endPaint: a?.endPaint, pts: a?.route.split(' ').length, same: a?.route === b?.route };
  },

  // ---------------------------------------------------------------- §11 the shared lists; §1 the digit pick
  async listsAndPick() {
    const ids12 = ['jackpot', 'sniper', 'lock', 'flash', 'emperor', 'copycat', 'giant', 'phantom', 'ace', 'star', 'gold', 'thief'];
    const strides = { 8: dealStride(8), 12: dealStride(12) };
    // with 12 Styles every seed start is reachable (seed * stride % 12 covers all 12); 3 would reach 4
    const reach = (m) => new Set(Array.from({ length: 12 }, (_, s) => (s * m) % 12)).size;
    const rows = ['ace.bestOfTheBest', 'star.brightestStar', 'gold.differentLevel', 'thief.usurpation'].map((k) => AWAKEN_HOLD[k]);
    let anim = null;
    try { anim = (await import('../anim/templates3.js')).AWAKEN_HOLD3; } catch { anim = null; }
    const holdsMatch = !anim || Object.entries(anim).every(([k, v]) => Math.abs((AWAKEN_HOLD[k] ?? -1) - v) < 1e-9);
    const pick = await withSim({ seed: 42, mode: 'practice', you: { brain: 'idle' } }, async (sim) => {
      const L = sim.layer, { you: p } = people(sim, []);
      L.equip(p, 's3tA');
      const none = L.pick(p, 3);
      L.abilities.borrow(p, 's3tA.pick', { slot: 'a1', force: true });
      L.activate(p, 'a1'); sim.run(0.05, null, NO_STOP);
      const got = L.pick(p, 4), k = L.abilities.running(p)[0]?.ctx?.data?.k;
      return { none: none.reason, got: got.ok, k };
    });
    // (anime-34: the list goes on with vol IV's ids; the twelve still lead it, and STYLE_IDS only ever loses ids)
    const ok = ALL_STYLE_IDS.slice(0, 12).join() === ids12.join() && STYLE_IDS.every((id) => ALL_STYLE_IDS.includes(id)) && strides[8] === 3 && strides[12] === 5 && reach(5) === 12 && reach(3) === 4
      && rows.every((v) => v > 3 && v < 3.5) && holdsMatch && ['ace', 'star', 'gold', 'thief'].every((id) => /^#[0-9A-Fa-f]{6}$/.test(ACCENT[id]) && (CLASS[id] === 'slasher' || CLASS[id] === 'shooter'))
      && pick.none === 'nothing to pick' && pick.got && pick.k === 4;
    return { ok, all: ALL_STYLE_IDS.length, live: STYLE_IDS.length, strides, rows, holdsMatch, anim: !!anim, pick };
  },

  // ---------------------------------------------------------------- default-off: nothing above changes a plain run
  async defaultOff() {
    return withSim({ seed: 43, mode: 'practice', play: true, you: { brain: 'idle', ball: true } }, async (sim) => {
      const pl = sim.play, p = sim.you;
      const state = { plan: pl.plan.active(), links: pl.link.list().length, vols: pl.aerial.volumes?.().length ?? 0, mods: pl.mods.list(p).length, pending: pl.reactions.pending().length };
      const keys = { jump: P('jump.height', p) === P('jump.height'), dr: dribbleSpeed(p) === 1 && P('dribble.distMul', p) === 1 };
      const ok = state.plan === null && state.links === 0 && state.vols === 0 && state.mods === 0 && state.pending === 0 && keys.jump && keys.dr && getAbility('s3tA.zap') != null;
      return { ok, state, keys };
    });
  },
};
