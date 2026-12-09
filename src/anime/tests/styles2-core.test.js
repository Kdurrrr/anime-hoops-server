// Directive 08's shared ability architecture (A03; docs/anime/styles2-core.md): borrowing, overrides, contextual
// slots, chains, conversions, reservations, the ball's identity, visibility (states, draw gate, AI perception), pass
// categories and counters, the touch pass, per-volume block outcomes and stances, reactions, AI hints by origin.
// Every piece is exercised with small test-only abilities and hidden test Styles ('s2t*'): no new Style is built here.
//   node tools/anime-test.mjs styles2-core
import { makeSim } from './harness.js';
import { registerAbility, getAbility, copyInfo, canCopy, setCopyRules, copyRules, registerChain, resolveEntry } from '../core/ability.js';
import { registerStyle, validateStyle, copyPool } from '../core/style.js';
import { VIS, VIS_DEFAULTS, installVisibilityDraw } from '../core/visibility.js';
import { createPerception } from '../ai/perceive.js';
import { createObserver } from '../ai/play/observe.js';
import { registerHints, unregisterHints, hintLookup } from '../ai/index.js';
import { ACT, EV, PROT, REASON, PASS_CAT, PASS_PROTECT } from '../play/contracts.js';
import { registerReaction, unregisterReaction, reactionAvailable } from '../play/reactions.js';
import { COURT } from '../../config.js';
import '../styles/jackpot/index.js';
import '../styles/sniper/index.js';
import '../styles/lock/index.js';
import '../styles/flash/index.js';

const NO_STOP = { stopAtOver: false };
const CX = COURT.x + COURT.w / 2, CY = COURT.y + COURT.h / 2;
const FREE = { live: false };

// ---------------------------------------------------------------- test-only abilities and Styles
const log = [];
registerAbility({ id: 's2tA.zap', name: 'ZAP', cooldown: 5, requires: FREE, phases: [['wind', 0.1], ['act', 0.1]], commitAt: 'act', resolveAt: { phase: 'act', at: 0 },
  resolve(ctx) { const v = ctx.rng.next(); ctx.emit('s2t:zap', { v }); log.push({ who: ctx.p.name, borrowed: !!ctx.borrowed, origin: ctx.origin, awake: ctx.originAwake }); return { ok: true, result: { v } }; },
  followups: { ok: 's2tA.zapF' }, followupWindow: 3 });
registerAbility({ id: 's2tA.zapF', name: 'ZAP F', kind: 'followup', cooldown: 0, requires: FREE, phases: [['act', 0.05]] });
// (an ability that hard-codes its follow-up's slot, like SNIPER's relay: 'a2')
registerAbility({ id: 's2tA.hard', name: 'HARD', cooldown: 4, requires: FREE, phases: [['act', 0.05]],
  resolve(ctx) { ctx.layer.abilities.unlockFollowup(ctx.p, 'a2', ctx.ab, 's2tA.zapF', 3); return { ok: true }; }, copy: { ok: true, followups: 'own' } });
registerAbility({ id: 's2tA.noCopy', name: 'NO COPY', cooldown: 4, requires: FREE, phases: [['act', 0.05]], copy: { ok: false, why: 'test: origin-only' } });
registerStyle({ id: 's2tA', name: 'S2TA', hidden: true, slots: { a1: 's2tA.zap', a2: 's2tA.hard' } });

registerAbility({ id: 's2tC.copy', name: 'COPY', cooldown: 10, copies: true, requires: FREE, phases: [['act', 0.05]] });
registerAbility({ id: 's2tC.idle', name: 'IDLE', cooldown: 1, requires: FREE, phases: [['act', 0.05]] });
registerAbility({ id: 's2tC.ult', name: 'ULT', kind: 'awakened', cooldown: 1, requires: FREE, phases: [['act', 0.05]] });
registerStyle({ id: 's2tC', name: 'S2TC', hidden: true, slots: { a1: 's2tC.copy', a2: 's2tC.idle' }, awakening: { id: 's2tC.awaken', requires: null, dur: 5, slots: { a3: 's2tC.ult' } } });

registerAbility({ id: 's2tB.drive', name: 'DRIVE', cooldown: 6, requires: { live: false, ball: 'own' }, phases: [['act', 0.05]] });
registerAbility({ id: 's2tB.first', name: 'FIRST', cooldown: 6, requires: { live: false, ball: 'none' }, phases: [['act', 0.05]] });
registerAbility({ id: 's2tB.dash', name: 'DASH', cooldown: 6, requires: FREE, phases: [['act', 0.4]] });
registerStyle({ id: 's2tB', name: 'S2TB', hidden: true, slots: { a1: { onBall: 's2tB.drive', offBall: 's2tB.first' }, a2: 's2tB.dash' } });

// a 3-stage chain whose last stage needs a court position (x past GATE_X)
let GATE_X = 0;
for (const [i, id] of ['s2tE.d1', 's2tE.d2', 's2tE.d3'].entries()) registerAbility({ id, name: `D${i + 1}`, kind: i ? 'followup' : 'base', cooldown: 0, requires: FREE, phases: [['act', 0.05]] });
registerAbility({ id: 's2tE.fail', name: 'FAILS', kind: 'followup', cooldown: 0, requires: FREE, phases: [['act', 0.05]], resolve: () => ({ ok: false, reason: 'nope' }) });
registerChain({ id: 's2tE.chain', stages: ['s2tE.d1', 's2tE.d2', 's2tE.d3'], window: 1, cooldown: 7, gate: { 's2tE.d3': (p) => (p.pos.x > GATE_X ? null : 'not at the line') } });
registerAbility({ id: 's2tE.conv1', name: 'CONV 1', kind: 'followup', cooldown: 0, requires: FREE, phases: [['act', 0.05]] });
registerAbility({ id: 's2tE.conv2', name: 'CONV 2', kind: 'followup', cooldown: 0, requires: FREE, phases: [['act', 0.05]] });
registerStyle({ id: 's2tE', name: 'S2TE', hidden: true, slots: { a1: 's2tE.d1', a2: 's2tC.idle' }, awakening: { id: 's2tE.awaken', requires: null, dur: 5, slots: { a3: 's2tC.ult' } } });

async function withSim(opts, fn) { const sim = await makeSim(opts); try { return await fn(sim); } finally { sim.dispose(); } }
function listen(sim, types) {
  const got = [];
  const offs = types.map((ty) => sim.layer.bus.on(ty, (e) => got.push({ type: ty, ...e })));
  got.off = () => offs.forEach((o) => o());
  return got;
}
// practice: you plus named idle athletes (team in .team)
function people(sim, list) {
  const out = { you: sim.you };
  sim.you.animeTeam = 0;
  for (const o of list) { const a = sim.add({ name: o.name, x: o.x, y: o.y, brain: 'idle', facing: o.facing ?? 0, ball: o.ball ?? false }); a.animeTeam = o.team ?? 0; out[o.name] = a; }
  sim.run(0.1, null, NO_STOP);
  return out;
}
const awaken = (L, p) => { L.meters.add(p, 'awaken', 1); return L.activate(p, 'awaken'); };

export const tests = {
  // ---------------------------------------------------------------- copy metadata + exclusions + recursion guard
  async copyMetadata() {
    const d = {
      bounce: copyInfo('jackpot.luckyBounce'), relay: copyInfo('sniper.starRelay'), dice: copyInfo('jackpot.loadedDice'), dash: copyInfo('flash.dash'),
      follow: copyInfo('jackpot.luckyDash'), copy: copyInfo('s2tC.copy'), mine: copyInfo('s2tA.noCopy'), plain: copyInfo('s2tA.zap'),
    };
    const pools = { jackpot: copyPool('jackpot').ids, jackpotAwk: copyPool('jackpot', { kind: 'awakened' }).ids, sniper: copyPool('sniper', { kind: 'any' }), s2tA: copyPool('s2tA').ids };
    const before = copyRules();
    setCopyRules({ excludeStyles: ['s2tA'] });
    const excluded = canCopy('s2tA.zap'), poolEx = copyPool('s2tA').ids.length;
    setCopyRules({ includeStyles: ['s2tA'], excludeAbilities: ['s2tA.hard'] });
    const abEx = canCopy('s2tA.hard');
    setCopyRules({ includeAbilities: ['s2tA.hard'] });
    const after = copyRules();
    const every4 = ['jackpot', 'sniper', 'lock', 'flash'].every((s) => copyPool(s, { kind: 'any' }).ids.concat(copyPool(s, { kind: 'any' }).refused.map((r) => r.id)).every((id) => copyInfo(id).src !== 'kind' || getAbility(id).kind === 'followup'));
    const ok = d.bounce.ok && d.bounce.followups === 'none' && d.bounce.src === 'defaults' && !d.relay.ok && d.dice.followups === 'own' && d.dash.ok && !d.follow.ok
      && !d.copy.ok && d.copy.copies && canCopy('s2tC.copy') === 'recursive' && !d.mine.ok && d.plain.ok
      && pools.jackpot.join() === 'jackpot.luckyBounce,jackpot.jackpotSteal' && pools.jackpotAwk.includes('jackpot.loadedDice') && pools.sniper.refused.length === 0
      && excluded === 'style excluded' && poolEx === 0 && abEx === 'excluded' && before.styles.includes('copycat') && JSON.stringify(after) === JSON.stringify(before) && every4;
    return { ok, d: Object.fromEntries(Object.entries(d).map(([k, v]) => [k, `${v.ok}/${v.followups}/${v.src}`])), pools, excluded, abEx, every4 };
  },

  // ---------------------------------------------------------------- an independent borrowed instance
  async borrowIndependent() {
    return withSim({ seed: 3, mode: 'practice', you: { brain: 'idle', ball: false } }, async (sim) => {
      const L = sim.layer, { you: C, O } = people(sim, [{ name: 'O', x: CX, y: CY, team: 1 }]);
      L.equip(C, 's2tC'); L.equip(O, 's2tA');
      const ev = listen(sim, ['ability:start', 'ability:commit', 'ability:resolve', 'borrow:start', 'borrow:end', 's2t:zap']);
      log.length = 0;
      const b = L.abilities.borrow(C, 's2tA.zap', { slot: 'a1', from: O, by: 's2tC.copy' });
      const st1 = L.state(C).slots.a1;
      const r = L.activate(C, 'a1');
      sim.run(0.3, null, NO_STOP);
      const st2 = L.state(C).slots.a1;
      ev.off();
      const start = ev.find((e) => e.type === 'ability:start'), zap = ev.find((e) => e.type === 's2t:zap');
      const cOwn = C.anime.abil.get('s2tA.zap'), oOwn = O.anime.abil.get('s2tA.zap');
      const oStream = L.rng.for(O, 's2tA.zap').draws, cStream = L.rng.for(C, 's2tA.zap').draws;
      // the origin player still has his own, untouched and ready
      const oReady = L.check(O, 'a1').ok;
      const ok = b.ok && st1.id === 's2tA.zap' && st1.borrowed?.origin === 's2tA' && st1.borrowed?.from === O && r.ok
        && start?.borrowed?.origin === 's2tA' && start.origin === 's2tA' && zap?.borrowed?.id === 's2tA.zap' && log[0]?.borrowed && log[0].awake === false
        && cOwn?.charges === 0 && cOwn.cd > 4 && (!oOwn || oOwn.charges === 1) && oStream === 0 && cStream === 1 && oReady
        && st2.id === 's2tC.copy' && !st2.borrowed && ev.some((e) => e.type === 'borrow:end' && e.why === 'used');
      return { ok, b: b.ok, st1: { id: st1.id, borrowed: st1.borrowed }, r: r.ok, cOwn, oOwn: oOwn || null, oStream, cStream, oReady, st2: st2.id, log };
    });
  },

  // a borrowed instance cancelled before its commit is not lost; a window and the Awakening keep / drop it as asked
  async borrowKeepsOnCancelAndAwaken() {
    return withSim({ seed: 4, mode: 'practice', you: { brain: 'idle', ball: false } }, async (sim) => {
      const L = sim.layer, { you: C, O } = people(sim, [{ name: 'O', x: CX + 4, y: CY, team: 1 }]);
      L.equip(C, 's2tC'); L.equip(O, 's2tA');
      L.abilities.borrow(C, 's2tA.zap', { slot: 'a1', from: O, window: 4 });
      const r = L.activate(C, 'a1');
      sim.layer.engine.stun(C, 0.3, { by: O });                         // before the commit (wind 0.1 s)
      sim.run(0.5, null, NO_STOP);
      const kept = L.state(C).slots.a1.id;
      const aw = awaken(L, C);
      sim.run(0.05, null, NO_STOP);
      const keptAwake = L.state(C).slots.a1.id;
      // an override that asks to go with the Awakening
      L.abilities.override(C, 'a2', 's2tA.hard', { keepOnAwaken: false });
      L.meters.endAwaken(C, 'test');
      const gone = L.state(C).slots.a2.id;
      sim.run(4.2, null, NO_STOP);
      const expired = L.state(C).slots.a1.id;
      const ok = r.ok && kept === 's2tA.zap' && aw.ok && keptAwake === 's2tA.zap' && gone === 's2tC.idle' && expired === 's2tC.copy';
      return { ok, r: r.ok, kept, aw: aw.ok, keptAwake, gone, expired };
    });
  },

  // follow-ups of a borrowed move: the copy policy decides; a hard-coded slot is redirected to the borrowed slot
  async borrowFollowupPolicy() {
    return withSim({ seed: 5, mode: 'practice', you: { brain: 'idle', ball: false } }, async (sim) => {
      const L = sim.layer, { you: C } = people(sim, []);
      L.equip(C, 's2tC');
      const ev = listen(sim, ['followup:withheld', 'followup:unlock']);
      L.abilities.borrow(C, 's2tA.zap', { slot: 'a1' });                // copy policy 'none'
      L.activate(C, 'a1'); sim.run(0.3, null, NO_STOP);
      const none = L.state(C).slots.a1.id;
      L.abilities.borrow(C, 's2tA.zap', { slot: 'a1', followups: 'own' });
      L.activate(C, 'a1'); sim.run(0.3, null, NO_STOP);
      const own = L.state(C).slots.a1;
      // s2tA.hard unlocks its follow-up on 'a2' by name: borrowed in a1, it lands in a1
      L.abilities.borrow(C, 's2tA.hard', { slot: 'a1' });
      sim.run(3.2, null, NO_STOP);                                       // (the zap follow-up's window runs out first)
      const r = L.activate(C, 'a1'); sim.run(0.2, null, NO_STOP);
      const hard = { a1: L.state(C).slots.a1, a2: L.state(C).slots.a2.id };
      ev.off();
      const ok = none === 's2tC.copy' && ev.some((e) => e.type === 'followup:withheld' && e.ab?.id === 's2tA.zapF')
        && own.followup?.id === 's2tA.zapF' && own.followup.borrowed?.origin === 's2tA' && own.borrowed?.origin === 's2tA'
        && r.ok && hard.a1.followup?.id === 's2tA.zapF' && hard.a2 === 's2tC.idle';
      return { ok, none, own: { id: own.id, followup: own.followup }, hard: { a1: hard.a1.followup?.id, a2: hard.a2 }, events: ev.map((e) => `${e.type}:${e.ab?.id}:${e.slot}`) };
    });
  },

  // ---------------------------------------------------------------- override windows, uses, restore; conversion
  async overrideAndConvert() {
    return withSim({ seed: 6, mode: 'practice', you: { brain: 'idle', ball: false } }, async (sim) => {
      const L = sim.layer, { you: p } = people(sim, []);
      L.equip(p, 's2tE');
      const ev = listen(sim, ['override:start', 'override:end']);
      L.abilities.override(p, 'a2', 's2tA.hard', { window: 1, uses: 2 });
      const a = L.state(p).slots.a2;
      L.activate(p, 'a2'); sim.run(0.1, null, NO_STOP);
      const usesLeft = L.abilities.overrideOf(p, 'a2')?.uses;
      sim.run(1.0, null, NO_STOP);
      const restored = L.state(p).slots.a2.id;
      // conversion: a1 / a2 -> conv1 / conv2 for 2 s; using one ends the other
      const cv = L.abilities.convert(p, { a1: 's2tE.conv1', a2: 's2tE.conv2' }, { window: 2 });
      const both = [L.state(p).slots.a1.id, L.state(p).slots.a2.id];
      L.activate(p, 'a1'); sim.run(0.1, null, NO_STOP);
      const after = [L.state(p).slots.a1.id, L.state(p).slots.a2.id];
      const cv2 = L.abilities.convert(p, { a1: 's2tE.conv1', a2: 's2tE.conv2' }, { window: 0.5 });
      sim.run(0.6, null, NO_STOP);
      const timedOut = [L.state(p).slots.a1.id, L.state(p).slots.a2.id];
      ev.off();
      const ends = ev.filter((e) => e.type === 'override:end').map((e) => e.why);
      const ok = a.id === 's2tA.hard' && a.override?.uses === 2 && usesLeft === 1 && restored === 's2tC.idle'
        && cv.slots.length === 2 && both.join() === 's2tE.conv1,s2tE.conv2' && after.join() === 's2tE.d1,s2tC.idle'
        && cv2.slots.length === 2 && timedOut.join() === 's2tE.d1,s2tC.idle' && ends.join() === 'time,converted,used,time,time';
      return { ok, a: a.id, usesLeft, restored, both, after, timedOut, ends };
    });
  },

  // ---------------------------------------------------------------- contextual slots (on-ball / off-ball)
  async contextualSlot() {
    return withSim({ seed: 7, mode: 'practice', you: { brain: 'idle', ball: true } }, async (sim) => {
      const L = sim.layer, p = sim.you;
      L.equip(p, 's2tB');
      const onBall = L.state(p).slots.a1.id, chkOn = L.check(p, 'a1');
      const ball = p.ball; p.ball = null;
      const offBall = L.state(p).slots.a1.id, chkOff = L.check(p, 'a1');
      p.ball = ball;
      const bad = validateStyle('s2tB');
      const fn = resolveEntry((q) => (q.ball ? 'x' : 'y'), p), tbl = resolveEntry({ onBall: 'a', offBall: 'b' }, { ball: null });
      const ok = onBall === 's2tB.drive' && chkOn.ok && offBall === 's2tB.first' && chkOff.ok && bad.length === 0 && fn === 'x' && tbl === 'b';
      return { ok, onBall, offBall, chkOn: chkOn.reason, chkOff: chkOff.reason, bad };
    });
  },

  // ---------------------------------------------------------------- chains: stage state, gate, cooldown at the end
  async chainCooldownAtEnd() {
    return withSim({ seed: 8, mode: 'practice', you: { brain: 'idle', ball: false } }, async (sim) => {
      const L = sim.layer, { you: p } = people(sim, []);
      L.equip(p, 's2tE');
      const ev = listen(sim, ['chain:start', 'chain:stage', 'chain:end']);
      const cd = () => +(L.state(p).slots.a1.cd.toFixed(2));
      const step = () => { const r = L.activate(p, 'a1'); sim.run(0.1, null, NO_STOP); return r.ok; };
      // 1) all three stages (gate passes): the 7 s cooldown starts at the end, not at stage 1
      GATE_X = -1e9;
      const s1 = step(), mid1 = { id: L.state(p).slots.a1.followup?.id, cd: cd(), chain: L.state(p).chains[0]?.stage };
      const s2 = step(), mid2 = L.state(p).slots.a1.followup?.id;
      const s3 = step(), done = { cd: cd(), ready: L.state(p).slots.a1.ready };
      L.abilities.resetCooldown(p, 's2tE.d1');
      // 2) the gate refuses stage 3 (position): the chain ends after stage 2 with the cooldown
      GATE_X = 1e9;
      step(); step();
      const gated = { follow: L.state(p).slots.a1.followup?.id || null, cd: cd() };
      L.abilities.resetCooldown(p, 's2tE.d1');
      // 3) a stage window runs out: 'expired', cooldown; the Awakening in between does not wipe it
      GATE_X = -1e9;
      step();
      const aw = awaken(L, p);
      const survives = L.state(p).slots.a1.followup?.id;
      sim.run(1.2, null, NO_STOP);
      const expired = { follow: L.state(p).slots.a1.followup?.id || null, cd: cd() };
      ev.off();
      const ends = ev.filter((e) => e.type === 'chain:end').map((e) => e.why);
      const ok = s1 && s2 && s3 && mid1.id === 's2tE.d2' && mid1.cd === 0 && mid1.chain === 1 && mid2 === 's2tE.d3' && done.cd > 6.5 && !done.ready
        && !gated.follow && gated.cd > 6.5 && aw.ok && survives === 's2tE.d2' && !expired.follow && expired.cd > 5.5 && ends.join() === 'done,gate,expired';
      return { ok, s: [s1, s2, s3], mid1, mid2, done, gated, survives, expired, ends };
    });
  },

  // ---------------------------------------------------------------- reservations
  async reservationsAndGates() {
    return withSim({ seed: 9, mode: 'practice', you: { brain: 'idle' }, play: true }, async (sim) => {
      const pl = sim.play, L = sim.layer;
      const { you: A, B, D, X } = people(sim, [{ name: 'B', x: CX + 8, y: CY, team: 0 }, { name: 'D', x: CX, y: CY + 12, team: 1 }, { name: 'X', x: CX - 8, y: CY - 8, team: 0 }]);
      sim.play.engine.blink(A, CX - 4, CY);
      L.equip(B, 's2tA');
      const ev = listen(sim, [EV.RESERVE_START, EV.RESERVE_END, EV.RESERVE_REFUSED]);
      const tok0 = pl.reserve.ball.token();
      const r1 = pl.reserve.take({ by: A, who: [B], ball: true, kind: 'forcedShot' });
      const r2 = pl.reserve.take({ by: X, who: [B], kind: 'oop' });                 // B is taken
      const r3 = pl.reserve.take({ by: D, ball: true, kind: 'snatch' });            // the ball is taken
      const gates = {
        jumpB: pl.actions.can(B, ACT.JUMP).reason, passA: pl.actions.can(A, ACT.PASS, { to: B }).reason, ability: L.activate(B, 'a1').reason,
        forced: pl.actions.can(B, ACT.JUMP, {}, { force: true }).ok, free: pl.actions.can(X, ACT.JUMP).ok,
        steal: pl.ball.transfer(A, D, 'steal').reason, release: pl.ball.release(A, 'toss', { vel: { vx: 0, vy: 0, vz: 3 } }).reason,
      };
      // the reservation's own pass goes, and is caught through it
      const thr = r1.R.throw(A, { to: B, category: PASS_CAT.CINEMATIC });
      let holder = null;
      sim.until(() => (holder = pl.holder()) === B, 2);
      const tok1 = pl.reserve.ball.token();
      const integ = pl.reserve.integrity(), ballI = pl.ball.integrity();
      r1.R.end('done');
      const freeAfter = pl.actions.can(B, ACT.JUMP).reason ?? 'ok';     // (he may still be in his catch gather: 'busy')
      ev.off();
      const ok = r1.ok && !r2.ok && r2.reason === REASON.RESERVED && r2.conflict === r1.R && !r3.ok && r3.reason === 'ball reserved'
        && gates.jumpB === REASON.RESERVED && gates.passA === REASON.RESERVED && gates.ability === REASON.RESERVED && gates.forced && gates.free
        && gates.steal === REASON.RESERVED && gates.release === REASON.RESERVED && thr.ok && holder === B && tok1.id === tok0.id && tok1.tx > tok0.tx
        && !pl.reserve.ball.same(tok0) && pl.reserve.ball.same(tok1) && integ.ok && ballI.ok && freeAfter !== REASON.RESERVED
        && ev.filter((e) => e.type === EV.RESERVE_REFUSED).length === 2 && r1.R.positions.get(B)?.x === CX + 8;
      return { ok, r1: r1.ok, r2: r2.reason, r3: r3.reason, gates, thr: thr.reason ?? 'ok', holder: holder?.name, tx: [tok0.tx, tok1.tx], integ: integ.counts, ballI: ballI.bad, freeAfter };
    });
  },

  // cancel on stun / leave / dead / score; preemption; a batch is granted in the same order whatever order it came in
  async reservationCancelAndOrder() {
    return withSim({ seed: 10, mode: 'practice', you: { brain: 'idle' }, play: true }, async (sim) => {
      const pl = sim.play;
      const { you: A, B, D, E2 } = people(sim, [{ name: 'B', x: CX + 8, y: CY, team: 0 }, { name: 'D', x: CX, y: CY + 12, team: 1 }, { name: 'E2', x: CX + 12, y: CY + 12, team: 1 }]);
      const whys = [];
      const R1 = pl.reserve.take({ by: A, who: [D], kind: 'contactDunk', onEnd: (w) => whys.push(w) }).R;
      sim.layer.engine.stun(D, 0.5, { by: A });
      sim.run(0.05, null, NO_STOP);
      const stunOk = pl.reserve.take({ by: A, who: [D], kind: 'contactDunk', stunOk: [D], onEnd: (w) => whys.push(w) }).R;
      sim.run(0.05, null, NO_STOP);
      const kept = stunOk.state;
      stunOk.end('done');
      const R3 = pl.reserve.take({ by: B, who: [E2], onEnd: (w) => whys.push(w) }).R;
      sim.world.remove(E2);
      sim.run(0.05, null, NO_STOP);
      // preemption by a strictly higher priority
      const lo = pl.reserve.take({ by: A, who: [B], prio: 1, onEnd: (w) => whys.push(w) }).R;
      const hiEq = pl.reserve.take({ by: D, who: [B], prio: 1, preempt: true });
      const hi = pl.reserve.take({ by: D, who: [B], prio: 2, preempt: true, onEnd: (w) => whys.push(w) });
      hi.R.end('done');
      // a batch of two conflicting requests: the higher prio wins; same prio: world order of the initiator
      const specs = [{ by: B, who: [D], kind: 'b' }, { by: A, who: [D], kind: 'a' }];
      const g1 = pl.reserve.batch(specs).map((r) => r.ok); for (const R of pl.reserve.list()) R.end('x');
      const g2 = pl.reserve.batch([...specs].reverse()).map((r) => r.ok); for (const R of pl.reserve.list()) R.end('x');
      const g3 = pl.reserve.batch([{ by: A, who: [D], prio: 0 }, { by: B, who: [D], prio: 3 }]).map((r) => r.ok);
      const left = pl.reserve.list().length;
      sim.layer.reset();
      const afterReset = pl.reserve.list().length;
      const ok = R1.state === 'cancelled' && R1.why === 'stun' && kept === 'live' && R3.why === 'leave' && lo.why === 'preempted' && !hiEq.ok && hi.ok
        && g1.join() === 'false,true' && g2.join() === 'true,false' && g3.join() === 'false,true' && left === 1 && afterReset === 0
        && whys.join() === 'stun,done,leave,preempted,done' && pl.reserve.integrity().ok;
      return { ok, R1: R1.why, kept, R3: R3.why, lo: lo.why, hiEq: hiEq.reason, g1, g2, g3, whys };
    });
  },

  // ---------------------------------------------------------------- pass categories and counters
  async passCategories() {
    return withSim({ seed: 11, mode: 'practice', you: { brain: 'idle' }, play: true }, async (sim) => {
      const pl = sim.play;
      const { you: A, B, D } = people(sim, [{ name: 'B', x: CX + 14, y: CY, team: 0 }, { name: 'D', x: CX + 4, y: CY, team: 1 }]);
      sim.play.engine.blink(A, CX - 4, CY);
      sim.run(0.05, null, NO_STOP);
      const out = {};
      for (const cat of Object.values(PASS_CAT)) {
        if (!A.ball) pl.ball.restart(A, { why: 'test' });
        sim.run(0.3, null, NO_STOP);
        const r = pl.pass.throw(A, { to: B, category: cat });
        const F = pl.ball.flight();
        const vol = F ? { x: F.ball.x, y: F.ball.y, z0: 0, z1: 30, r: 3 } : null;
        out[cat] = {
          ok: r.ok, cat: F?.category, prot: F ? [...F.protect].sort().join('|') : null,
          ordinary: !!(F && pl.pass.interceptRule(D, F, { vol })), ability: !!(F && pl.pass.interceptRule(D, F, { ability: true, vol })),
          lock: !!(F && pl.pass.interceptRule(D, F, { ability: true, vol, counter: 'lock.intercept' })), lockAllowed: pl.pass.counterAllowed('lock.intercept', F),
        };
        // (cinematic: the flight survives the receiver's stun; ordinary: it dies)
        if (cat === PASS_CAT.CINEMATIC || cat === PASS_CAT.ORDINARY) { sim.layer.engine.stun(B, 0.15, { by: D }); sim.run(0.05, null, NO_STOP); out[cat].flyingAfterStun = !!pl.ball.flight(); }
        sim.until(() => !pl.ball.flight(), 3);
        if (pl.holder() !== A) { const h = pl.holder(); if (h) pl.ball.restart(A, { why: 'test' }); }
        sim.run(0.2, null, NO_STOP);
      }
      const offC = pl.pass.registerCounter('s2t.counter', { protected: true });
      const custom = pl.pass.counterAllowed('s2t.counter', { category: 'protected', protect: new Set() }) && !pl.pass.counterAllowed('s2t.counter', { category: 'ordinary', protect: new Set() });
      offC();
      const o = out;
      const ok = Object.values(o).every((x) => x.ok) && o.ordinary.ordinary && o.ordinary.ability && o.enhanced.ordinary && !o.resistOrdinaryIntercept.ordinary && o.resistOrdinaryIntercept.ability
        && o.resistOrdinaryIntercept.lock && !o.protected.ability && !o.protected.lock && !o.cinematic.ordinary && !o.uninterruptible.lock
        && o.cinematic.flyingAfterStun && !o.ordinary.flyingAfterStun && o.protected.prot === [...PASS_PROTECT.protected].sort().join('|') && custom && pl.ball.integrity().ok;
      return { ok, out, custom, integ: pl.ball.integrity().bad };
    });
  },

  // ---------------------------------------------------------------- the touch pass: catch + pass in one substep
  async touchPassAtomic() {
    return withSim({ seed: 12, mode: 'practice', you: { brain: 'idle' }, play: true }, async (sim) => {
      const pl = sim.play, L = sim.layer;
      const { you: A, H, M } = people(sim, [{ name: 'H', x: CX + 6, y: CY, team: 0, facing: Math.PI / 2 }, { name: 'M', x: CX + 6, y: CY + 14, team: 0 }]);
      sim.play.engine.blink(A, CX - 6, CY);
      sim.run(0.1, null, NO_STOP);
      L.visibility.set(H, VIS.HIDDEN, { dur: 5 });
      const ev = listen(sim, [EV.TOUCH_PASS, EV.TRANSFER, EV.BALL_RELEASE]);
      pl.pass.addTouchPass(H, { target: () => M, category: PASS_CAT.ENHANCED, source: 's2t' });
      pl.pass.throw(A, { to: H });
      let heldAtFrameEnd = false, bad = null;
      sim.run(2.0, (S) => { if (H.ball) heldAtFrameEnd = true; const I = pl.ball.integrity(); if (!I.ok && !bad) bad = I.bad; return pl.holder() === M ? false : undefined; }, NO_STOP);
      ev.off();
      const touch = ev.find((e) => e.type === EV.TOUCH_PASS);
      const iCatch = ev.findIndex((e) => e.type === EV.TRANSFER && e.who === H), iRel = ev.findIndex((e) => e.type === EV.BALL_RELEASE && e.who === H);
      const sameT = iCatch >= 0 && iRel > iCatch && ev[iRel].t === ev[iCatch].t;
      const revealed = L.visibility.alpha(sim.world.athletes.find((q) => q.animeTeam === 1) || { team: 'a1' }, H) > 0;
      // the fallback: nobody to pass to -> he keeps it (never lost)
      const ev2 = listen(sim, [EV.TOUCH_PASS]);
      pl.pass.addTouchPass(M, { target: () => null, fallback: 'keep' });
      M.facing = -Math.PI / 2; pl.input.setAim?.(M, -Math.PI / 2);
      pl.ball.transfer(pl.holder(), M, 'handoff', { teammate: true });   // (M already has it: a no-op refusal)
      const H2 = pl.holder();
      sim.world.remove(A);
      pl.pass.throw(H2, { to: H });
      pl.pass.addTouchPass(H, { target: () => null, fallback: 'keep' });
      H.facing = Math.PI; pl.input.setAim?.(H, Math.PI);
      sim.until(() => pl.holder() === H, 2);
      sim.run(0.2, null, NO_STOP);
      ev2.off();
      const fb = ev2.find((e) => e.who === H);
      const ok = touch?.ok && touch.to === M && pl.holder() !== null && !heldAtFrameEnd && sameT && revealed && !bad
        && fb && !fb.ok && fb.fallback === 'keep' && pl.holder() === H;
      return { ok, touch: touch && { ok: touch.ok, to: touch.to?.name, cat: touch.category }, heldAtFrameEnd, sameT, revealed, bad, fb: fb && { ok: fb.ok, fallback: fb.fallback }, holder: pl.holder()?.name };
    });
  },

  // ---------------------------------------------------------------- per-volume block outcome, stances, protection
  async blockOutcomeAndStance() {
    return withSim({ seed: 13, mode: 'practice', you: { brain: 'idle' }, play: true }, async (sim) => {
      const pl = sim.play, L = sim.layer;
      const { you: S, D } = people(sim, [{ name: 'D', x: CX + 2, y: CY, team: 1 }]);
      L.equip(D, 's2tA');
      sim.play.engine.blink(S, CX, CY); sim.run(0.1, null, NO_STOP);
      const ev = listen(sim, [EV.BLOCK]);
      const atBlock = [];
      const offAt = sim.layer.bus.on(EV.BLOCK, () => atBlock.push(pl.holder()?.name ?? 'loose'));
      const offSrc = pl.block.addSource(() => (S.ball ? [{ ball: S.ball, by: S, kind: 'shot', held: true }] : []));
      // protected first: an ability volume can't touch a shot under unblockable 'all'
      const w = pl.block.unblockable(S, { by: 'all', dur: 0.2 });
      const offStance = pl.block.addStance(D, { range: 4, outcome: 'capture', source: 's2t.reach' });
      sim.run(0.1, null, NO_STOP);
      const heldProtected = S.ball ? 'S' : D.ball ? 'D' : 'loose';
      sim.run(0.2, null, NO_STOP);
      const captured = D.ball ? 'D' : S.ball ? 'S' : 'loose';
      const meter = D.anime.meter.awaken > 0 || D.anime.meter.zone > 0;
      offStance();
      // a plain ability volume (no outcome): the parity outcome, a loose ball
      pl.ball.restart(S, { why: 'test' }); sim.run(0.1, null, NO_STOP);
      const offV = pl.block.addVolume(D, (q) => ({ x: q.pos.x, y: q.pos.y, r: 4, z0: 0, z1: 14 }), { source: 's2t.vol' });
      sim.run(0.1, null, NO_STOP);
      const loose = atBlock[1] === 'loose';
      offV(); offSrc(); offAt();
      ev.off();
      const outs = ev.map((e) => `${e.source}:${e.outcome}`);
      const ok = !!w && heldProtected === 'S' && captured === 'D' && meter && loose && outs[0] === 's2t.reach:capture' && outs[1] === 's2t.vol:loose' && pl.ball.integrity().ok;
      return { ok, heldProtected, captured, meter, loose, outs, integ: pl.ball.integrity().bad };
    });
  },

  // ---------------------------------------------------------------- chemical reactions
  async reactionsRegistry() {
    return withSim({ seed: 14, mode: 'practice', you: { brain: 'idle', ball: false }, play: true }, async (sim) => {
      const pl = sim.play, L = sim.layer;
      const { you: P1, Q } = people(sim, [{ name: 'Q', x: CX + 8, y: CY, team: 0 }]);
      L.equip(P1, 's2tA'); L.equip(Q, 's2tB');
      const fired = [];
      // Star is not built: registered, but never found nor advertised; the initiating ability works as usual
      const star = registerReaction({ id: 's2t.starX', initiator: { style: 's2tA', ability: 's2tA.zap' }, partner: { style: 'star', ability: 'star.dash' }, onTrigger: () => fired.push('star') });
      const real = registerReaction({ id: 's2t.combo', initiator: { style: 's2tA', ability: 's2tA.zap' }, partner: { style: 's2tB', ability: 's2tB.dash' }, window: 0.5, cooldowns: { partner: 9 }, onTrigger: (ctx) => { fired.push(`${ctx.p.name}+${ctx.q.name}`); return 'ok'; } });
      const unavailable = reactionAvailable(star), adv0 = pl.reactions.advertised(P1).map((d) => d.id);
      const ev = listen(sim, [EV.REACTION]);
      // no partner move: the zap fires alone
      L.activate(P1, 'a1'); sim.run(0.3, null, NO_STOP);
      const alone = fired.length;
      L.abilities.resetCooldown(P1, 's2tA.zap'); L.abilities.expireFollowups(P1, 'test');
      // the partner dashes, then the zap inside the window: the reaction fires once
      L.activate(Q, 'a2'); sim.run(0.1, null, NO_STOP);
      L.activate(P1, 'a1'); sim.run(0.3, null, NO_STOP);
      ev.off();
      const partnerCd = L.state(Q).slots.a2.cd;
      unregisterReaction('s2t.starX'); unregisterReaction('s2t.combo');
      const ok = !!unavailable && adv0.join() === 's2t.combo' && alone === 0 && fired.join() === 'You+Q' && ev.length === 1 && ev[0].result === 'ok' && partnerCd > 8;
      return { ok, unavailable, adv0, alone, fired, events: ev.length, partnerCd };
    });
  },

  // ---------------------------------------------------------------- visibility: states, reveals, the cap
  async visibilityStates() {
    return withSim({ seed: 15, mode: 'practice', you: { brain: 'idle', ball: false } }, async (sim) => {
      const L = sim.layer, V = L.visibility;
      const { you: P1, M, O } = people(sim, [{ name: 'M', x: CX + 6, y: CY, team: 0 }, { name: 'O', x: CX - 6, y: CY, team: 1, ball: true }]);
      L.equip(P1, 'test');                                                   // (the test Style has a Zone)
      const ev = listen(sim, ['vis:set', 'vis:reveal', 'vis:end']);
      const none = [V.alpha(O, P1), V.any()];
      V.set(P1, VIS.HIDDEN, { dur: 100 });
      const hid = { opp: V.alpha(O, P1), self: V.alpha(P1, P1), mate: V.alpha(M, P1), spectator: V.alpha(null, P1), team: V.alpha({ team: 'a1' }, P1), canSeeOpp: V.canSee(O, P1), mode: V.state(P1).mode };
      // the cap: no more than VIS_DEFAULTS.maxDur, whatever overlaps
      V.set(P1, VIS.HIDDEN, { dur: 1e6 });
      const t1s = V.state(P1).entries.map((e) => +(e.t1 - e.t0).toFixed(3));
      // a Zone turns it off (reveal), then the fade-in is visible to all
      L.meters.add(P1, 'zone', 1);
      const z = L.activate(P1, 'zone');
      const revealing = { mode: V.state(P1)?.mode, opp: V.alpha(O, P1) };
      sim.run(0.5, null, NO_STOP);
      const back = V.alpha(O, P1);
      // translucent for everyone; stun reveals it only if asked
      V.set(M, VIS.TRANSLUCENT, { observers: 'all', alpha: 0.3, revealOn: ['stun'] });
      const tr = { opp: V.alpha(O, M), self: V.alpha(M, M) };
      L.engine.stun(M, 0.2, { by: O });
      sim.run(0.05, null, NO_STOP);
      const stunned = V.state(M)?.mode;
      // the ball reveals a hidden holder (O holds it)
      V.set(O, VIS.HIDDEN, {});
      const hidO = V.alpha(P1, O);
      sim.run(0.05, null, NO_STOP);
      const stillHidden = V.alpha(P1, O);
      ev.off();
      const ok = none[0] === 1 && !none[1] && hid.opp === 0 && hid.self === VIS_DEFAULTS.selfAlpha && hid.mate === VIS_DEFAULTS.mateAlpha && hid.spectator === 1 && hid.team === 0 && !hid.canSeeOpp
        && hid.mode === VIS.HIDDEN && t1s.every((d) => d <= VIS_DEFAULTS.maxDur) && z.ok && revealing.mode === VIS.REVEALING && revealing.opp > 0 && back === 1
        && tr.opp === 0.3 && tr.self === 0.3 && stunned === VIS.REVEALING && hidO === 0 && stillHidden > 0 && !!O.ball
        && ['zone', 'stun', 'ball'].every((w) => ev.some((e) => e.type === 'vis:reveal' && e.why === w));
      return { ok, none, hid, t1s, zone: z.ok, zoneWhy: z.reason, revealing, back, tr, stunned, hidO, stillHidden, reveals: ev.filter((e) => e.type === 'vis:reveal').map((e) => e.why) };
    });
  },

  // the page's draw gate: hidden rigs leave the group, translucent ones are drawn apart at their alpha
  async visibilityDrawGate() {
    return withSim({ seed: 16, mode: 'practice', you: { brain: 'idle', ball: false } }, async (sim) => {
      const L = sim.layer, V = L.visibility;
      const { you: P1, M, O } = people(sim, [{ name: 'M', x: CX + 6, y: CY, team: 0 }, { name: 'O', x: CX - 6, y: CY, team: 1 }]);
      const hooks = { draw: { under: [() => {}], over: [() => {}] } };
      const off = installVisibilityDraw({ hooks, layer: L, viewer: () => P1, drawPlayers: () => {} });
      const first = hooks.draw.under[0] !== undefined && hooks.draw.under.length === 2;
      V.set(O, VIS.HIDDEN, { dur: 5 }); V.set(M, VIS.HIDDEN, { dur: 5 });
      const rigs = [P1, M, O];
      hooks.draw.under[0](null, rigs, {});
      const kept = rigs.map((r) => r.name);
      hooks.draw.over[hooks.draw.over.length - 1]({ canvas: { width: 1, height: 1 } }, rigs, {});
      const view = { O: V.view(O), M: V.view(M) };
      off();
      const ok = first && kept.join() === 'You' && view.O === 0 && view.M === VIS_DEFAULTS.mateAlpha && hooks.draw.under.length === 1 && hooks.draw.over.length === 1;
      return { ok, kept, view };
    });
  },

  // AI perception: no omniscience - last known position and no events from a hidden athlete; teammates still see him
  async visibilityPerception() {
    return withSim({ seed: 17, mode: 'practice', you: { brain: 'idle', ball: false }, play: true }, async (sim) => {
      const L = sim.layer, V = L.visibility, pl = sim.play;
      const { you: P1, M, O } = people(sim, [{ name: 'M', x: CX + 6, y: CY, team: 0 }, { name: 'O', x: CX - 6, y: CY, team: 1 }]);
      L.equip(P1, 's2tA');
      const Bo = { p: O, react0: 0.1, blindUntil: -Infinity, key: 'bo', seed: 1, L: { react: 0.1, reactSpread: 0 } };
      const Bm = { p: M, react0: 0.1, blindUntil: -Infinity, key: 'bm', seed: 2, L: { react: 0.1, reactSpread: 0 } };
      const per = createPerception({ layer: L, world: sim.world, brainsOf: () => [Bo, Bm], delayFor: () => 0.05, now: () => L.now() });
      const obs = createObserver(pl);
      per.frame(); obs.frame();
      const x0 = P1.pos.x;
      V.set(P1, VIS.HIDDEN, { dur: 10 });
      L.engine.blink(P1, x0 + 10, CY + 5);
      sim.run(0.3, () => { per.frame(); obs.frame(); }, NO_STOP);
      L.activate(P1, 'a1');                                                  // an ability started while hidden
      sim.run(0.3, () => { per.frame(); obs.frame(); }, NO_STOP);
      const oLag = per.lagged(P1, 0.05, Bo), mLag = per.lagged(P1, 0.05, Bm);
      const oBody = obs.body(Bo, P1), mBody = obs.body(Bm, P1);
      const oRun = per.seen(Bo, P1).lastUse['s2tA.zap'], mRun = per.seen(Bm, P1).lastUse['s2tA.zap'];
      V.reveal(P1, 'force');
      sim.run(0.2, () => { per.frame(); obs.frame(); }, NO_STOP);
      const after = per.lagged(P1, 0.05, Bo);
      per.dispose(); obs.dispose();
      const ok = oLag?.hidden && Math.abs(oLag.x - x0) < 0.5 && Math.abs(mLag.x - (x0 + 10)) < 0.5 && oBody.hidden && Math.abs(oBody.x - x0) < 0.5 && Math.abs(mBody.x - (x0 + 10)) < 0.5
        && oRun === undefined && mRun != null && !after.hidden && Math.abs(after.x - (x0 + 10)) < 0.5;
      return { ok, x0, oLag: oLag && { x: oLag.x, hidden: oLag.hidden }, mLag: mLag && mLag.x, oBody: { x: oBody.x, hidden: oBody.hidden }, mBody: mBody.x, oRun: oRun ?? null, mRun: mRun ?? null, after: after && after.x };
    });
  },

  // ---------------------------------------------------------------- AI hints by the ability's origin Style
  async aiHintByOrigin() {
    registerHints('s2tA', { 's2tA.zap': { want: () => 0.9, why: 'origin hint' } });
    try {
      const ab = getAbility('s2tA.zap');
      const viaOrigin = hintLookup('s2tC', 's2tA.zap', ab, 's2tA'), viaDef = hintLookup('s2tC', 's2tA.zap', ab), own = hintLookup('s2tA', 's2tA.zap', ab);
      const generic = hintLookup('s2tC', 's2tC.idle', getAbility('s2tC.idle'));
      const ok = viaOrigin.source === 'origin' && viaOrigin.origin === 's2tA' && viaOrigin.want() === 0.9 && viaDef.source === 'origin' && own.source === 'hint' && generic.source === 'fallback';
      return { ok, viaOrigin: viaOrigin.source, viaDef: viaDef.source, own: own.source, generic: generic.source };
    } finally { unregisterHints('s2tA'); }
  },
};
