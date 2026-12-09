// The play layer's foundation (directive 07 F0; docs/anime/GAMEPLAY-PLAN.md): the action machine runs its phases on
// sim time, protection windows open and close, the input buffer expires, the resolve pass is deterministic, the parity
// registry holds the research's values, and the play flag OFF leaves the anime game byte-identical.
//   node tools/anime-test.mjs play-core
// Test actions are registered under 't.*' ids and unregistered afterwards (the registry is module-wide).
import { makeSim } from './harness.js';
import { registerAction, unregisterAction, listActions } from '../play/actions.js';
import { PROT, PROT_KIND, STEAL_OUT, CELL, REASON, spaceKind, approachSide } from '../play/contracts.js';
import { P, validate, evidenceCount, ppMods, entry, isProvisional, EVIDENCE } from '../parity/index.js';
import { SUBSTEP } from '../sim.js';

const PRACTICE = { seed: 7, mode: 'practice', you: { brain: 'idle' }, play: true };
const NO_STOP = { stopAtOver: false };
const near = (a, b, tol = 1e-6) => Math.abs(a - b) <= tol;
const STEP_TOL = SUBSTEP * 1.5;                 // event times land on substep ends
const r6 = (x) => Math.round(x * 1e6) / 1e6;

async function withSim(opts, fn) { const sim = await makeSim(opts); try { return await fn(sim); } finally { sim.dispose(); } }
async function withActions(defs, fn) {
  for (const d of defs) registerAction({ requires: { live: false }, ...d });
  try { return await fn(); } finally { for (const d of defs) unregisterAction(d.id); }
}
function listen(sim, types) {
  const got = [];
  const offs = types.map((ty) => sim.layer.bus.on(ty, (e) => got.push({ type: ty, ...e })));
  got.off = () => offs.forEach((o) => o());
  return got;
}

// the flag-off trace: every athlete's position, height and ball, every ball, the score, each frame, for 20 s
async function trace(opts) {
  const sim = await makeSim(opts);
  let h = 0x811c9dc5 >>> 0;
  const mix = (v) => { const s = (Math.round(v * 1e4) | 0); h ^= s; h = Math.imul(h, 0x01000193) >>> 0; };
  try {
    sim.run(20, (s) => {
      for (const a of s.world.athletes) { mix(a.pos.x); mix(a.pos.y); mix(a.z); mix(a.ball ? 1 : 0); }
      for (const b of s.balls) { mix(b.x); mix(b.y); mix(b.z); }
      mix(s.match?.score?.human ?? -1); mix(s.match?.score?.ai ?? -1);
    }, NO_STOP);
    return { hash: h.toString(16), frames: sim.frames, score: [sim.match?.score?.human, sim.match?.score?.ai], play: sim.play || null };
  } finally { sim.dispose(); }
}
const SCENE = { seed: 7, mode: '1v1', you: { style: 'test', brain: 'ai' }, opp: { style: 'test' } };
// measured on the working tree BEFORE any play code existed (2026-12-04). The engine is shared with other sessions:
// if an engine change moves it, re-pin it from a checkout without src/anime/play (git stash the play wiring) - the
// in-process comparisons below (omitted vs false, off vs on-with-nothing-registered) don't depend on it.
const PRE_PLAY_HASH = '40d9e15';

export const tests = {
  // the play layer's steals / blocks / ankle breaks fill the meters once each; a whiff fills nothing (lead, directive 07)
  async playMeters() {
    const sim = await makeSim({ ...SCENE, play: true });
    let r;
    try {
      const p = sim.you, q = sim.opp, M = () => ({ ...p.anime.meter, recent: undefined });
      const m0 = M();
      sim.layer.bus.emit('play:act.steal', { who: p, target: q, result: 'whiff' });
      const m1 = M();
      sim.layer.bus.emit('play:act.steal', { who: p, target: q, result: 'steal' });
      const m2 = M();
      sim.layer.bus.emit('play:act.block', { who: p, shooter: q });
      const m3 = M();
      sim.layer.bus.emit('play:ankle', { who: q, by: p, state: 'down' });
      const m4 = M();
      r = { whiff: m1.zone - m0.zone, steal: m2.zone - m1.zone, block: m3.zone - m2.zone, ankle: m4.zone - m3.zone, flag: sim.layer.playMeters };
    } finally { sim.dispose(); }
    r.flagAfter = sim.layer.playMeters;
    r.ok = r.whiff === 0 && r.steal > 0 && r.block > 0 && r.ankle > 0 && r.flag === true && r.flagAfter === false;
    return r;
  },
  // phases advance by sim seconds: 60 fps and 30 fps give the same timeline; a frozen sim (sdt 0) doesn't advance
  async phasesOnSimTime() {
    const timeline = (fps) => withActions([{
      id: 't.phases', phases: [['a', 0.1], ['b', 0.2]],
      enter: { a: (c) => c.args.seen.push(['a', c.play.now()]), b: (c) => c.args.seen.push(['b', c.play.now()]) },
      end: (c, why) => c.args.seen.push([`end:${why}`, c.play.now()]),
    }], () => withSim(PRACTICE, async (sim) => {
      sim.run(0.3, null, { fps, ...NO_STOP });
      const seen = [], t0 = sim.play.now();
      const r = sim.play.actions.start(sim.you, 't.phases', { seen });
      sim.run(0.5, null, { fps, ...NO_STOP });
      return { ok: r.ok, seen: seen.map(([k, t]) => [k, r6(t - t0)]) };
    }));
    const a = await timeline(60), b = await timeline(30);
    const want = [['a', 0], ['b', 0.1], ['end:done', 0.3]];
    const shape = JSON.stringify(a.seen.map((x) => x[0])) === JSON.stringify(want.map((x) => x[0]));
    const onTime = shape && want.every(([, t], i) => near(a.seen[i][1], t, STEP_TOL));
    // frozen: hooks.freeze -> 0 stops the sim; the action must not move
    const frozen = await withActions([{ id: 't.frozen', phases: [['a', 0.1], ['b', 0.1]] }], () => withSim(PRACTICE, async (sim) => {
      sim.play.actions.start(sim.you, 't.frozen');
      const freeze = () => 0; sim.hooks.freeze.push(freeze);
      sim.run(1, null, NO_STOP);
      const during = sim.play.actions.current(sim.you);
      sim.hooks.freeze.splice(sim.hooks.freeze.indexOf(freeze), 1);
      sim.run(0.25, null, NO_STOP);
      return { phase: during?.phase, phaseT: during?.phaseT, after: sim.play.actions.current(sim.you) };
    }));
    const ok = a.ok && b.ok && shape && onTime && JSON.stringify(a.seen) === JSON.stringify(b.seen)
      && frozen.phase === 'a' && frozen.phaseT === 0 && frozen.after == null;
    return { ok, at60: a.seen, at30: b.seen, frozen };
  },

  // protection windows: a deferred window opens at its `from`, expires at its `to`, an action's windows close when it
  // ends; dribble frames punish a steal (ankle), i-frames refuse it, a pierce cuts through
  async protectWindows() {
    return withActions([
      { id: 't.drib', phases: [['burst', 0.3]], protect: [{ cat: PROT.STEAL, kind: PROT_KIND.DRIBBLE, phase: 'burst', from: 0.05, to: 0.15 }] },
      { id: 't.fake', phases: [['fake', 1.0]], protect: [{ cat: 'steal.*', kind: PROT_KIND.IFRAME, phase: 'fake' }] },
    ], () => withSim(PRACTICE, async (sim) => {
      const P_ = sim.play, you = sim.you, foe = sim.add({ name: 'F', x: you.pos.x + 3, y: you.pos.y, brain: 'idle', ball: false });
      const ev = listen(sim, ['prot:open', 'prot:close']);
      const t0 = P_.now();
      P_.actions.start(you, 't.drib');
      const before = !!P_.protect.has(you, PROT.STEAL);
      sim.run(0.1, null, NO_STOP);
      const mid = { has: !!P_.protect.has(you, PROT.STEAL), out: P_.protect.stealOutcome(foe, you).out, pierced: P_.protect.stealOutcome(foe, you, { pierce: [PROT_KIND.DRIBBLE] }).out,
        abilityCat: !!P_.protect.has(you, PROT.STEAL_ABILITY) };
      sim.run(0.1, null, NO_STOP);
      const after = !!P_.protect.has(you, PROT.STEAL);
      sim.run(0.2, null, NO_STOP);                                 // t.drib done
      P_.actions.start(you, 't.fake');
      sim.run(0.1, null, NO_STOP);
      const fake = { out: P_.protect.stealOutcome(foe, you).out, ability: !!P_.protect.has(you, PROT.STEAL_ABILITY) };
      P_.actions.end(you, 'test-end', 't.fake');
      const closed = !P_.protect.has(you, 'steal.ordinary') && P_.protect.list(you).length === 0;
      ev.off();
      const opens = ev.filter((e) => e.type === 'prot:open'), closes = ev.filter((e) => e.type === 'prot:close');
      const dribOpen = opens[0], dribClose = closes[0];
      const ok = !before && mid.has && mid.out === STEAL_OUT.ANKLE && mid.pierced === STEAL_OUT.OPEN && !mid.abilityCat && !after
        && near(dribOpen?.t - t0, 0.05, STEP_TOL) && dribOpen?.kind === PROT_KIND.DRIBBLE
        && dribClose?.why === 'expired' && near(dribClose?.t - t0, 0.15, STEP_TOL)
        && fake.out === STEAL_OUT.REFUSED && fake.ability && closed && closes[1]?.why === 'test-end';
      return { ok, before, mid, after, fake, closed, open: r6(dribOpen?.t - t0), close: r6(dribClose?.t - t0), closes: closes.map((e) => e.why) };
    }));
  },

  // the input buffer: a press the running action buffers (cell B) is dropped after parity input.buffer; one that
  // becomes possible inside the window fires then
  async inputBufferExpires() {
    return withActions([{ id: 't.long', phases: [['busy', 0.5]] }, { id: 't.next', phases: [['x', 0.05]] }], () => withSim(PRACTICE, async (sim) => {
      const P_ = sim.play, you = sim.you, life = P('input.buffer');
      const ev = listen(sim, ['act:buffer']);
      // 1) pressed early: still busy when the buffer runs out
      P_.actions.start(you, 't.long');
      sim.run(0.1, null, NO_STOP);
      const tA = P_.now(), a = P_.input.press(you, 't.next');
      sim.run(0.3, null, NO_STOP);
      const dropA = ev.find((e) => e.state === 'dropped');
      const ranA = P_.actions.is(you, 't.next');
      sim.run(0.2, null, NO_STOP);                                 // t.long over
      // 2) pressed late: t.long ends inside the window, the press fires at its end
      P_.actions.start(you, 't.long');
      const tEnd = P_.now() + 0.5;
      sim.run(0.4, null, NO_STOP);
      const b = P_.input.press(you, 't.next');
      sim.run(0.2, null, NO_STOP);
      const fired = ev.find((e) => e.state === 'fired');
      ev.off();
      const ok = a.buffered && a.cell === CELL.BUFFER && a.reason === REASON.BUSY && dropA?.reason === REASON.EXPIRED
        && near(dropA.t - tA, life, STEP_TOL) && !ranA
        && b.buffered && fired && near(fired.t, tEnd, STEP_TOL) && P_.input.buffered(you) == null;
      return { ok, life, droppedAfter: dropA && r6(dropA.t - tA), firedAt: fired && r6(fired.t - tEnd), states: ev.map((e) => e.state) };
    }));
  },

  // resolve: slots in order; inside a slot by distance, then world order, then target, then resolver id - never by
  // registration order; apply() returning false is not logged
  async resolveOrderDeterministic() {
    const once = (order) => withSim(PRACTICE, async (sim) => {
      const P_ = sim.play, A1 = sim.add({ name: 'A1', x: 20, y: 20, brain: 'idle', ball: false }), A2 = sim.add({ name: 'A2', x: 24, y: 20, brain: 'idle', ball: false });
      const log = []; let fired = false;
      const R = {
        'r.a': () => [{ by: A2, d: 1, kind: 'x', apply: () => (log.push('a:A2:d1'), true) }, { by: A1, d: 0.5, apply: () => (log.push('a:A1:d.5'), true) }],
        'r.b': () => [{ by: A1, d: 1, apply: () => (log.push('b:A1:d1'), true) }, { by: A2, d: 1, target: A1, apply: () => (log.push('b:A2:d1:refused'), false) }],
        'r.c': () => [{ by: A2, d: 1, apply: () => (log.push('c:A2:d1'), true) }],
      };
      const offs = [];
      // a block claim registered last still resolves first (slot order)
      const gate = (fn) => () => (fired ? null : fn());
      for (const id of order) offs.push(P_.resolve.register('steal', id, gate(R[id])));
      offs.push(P_.resolve.register('block', 'r.block', gate(() => [{ by: A2, d: 9, apply: () => (log.push('block'), true) }])));
      offs.push(P_.resolve.register('custom', 'r.z', () => { if (!fired && log.length) fired = true; return null; }));
      sim.frame();
      offs.forEach((o) => o());
      return { log, applied: P_.resolve.log.map((e) => `${e.slot}/${e.id}`) };
    });
    const x = await once(['r.a', 'r.b', 'r.c']), y = await once(['r.c', 'r.b', 'r.a']);
    const want = ['block', 'a:A1:d.5', 'b:A1:d1', 'a:A2:d1', 'c:A2:d1', 'b:A2:d1:refused'];
    let dup = null;
    try { await withSim(PRACTICE, async (sim) => { sim.play.resolve.register('steal', 'r.dup', () => null); sim.play.resolve.register('steal', 'r.dup', () => null); }); } catch (e) { dup = String(e.message); }
    const ok = JSON.stringify(x.log) === JSON.stringify(want) && JSON.stringify(y.log) === JSON.stringify(want)
      && JSON.stringify(x.applied) === JSON.stringify(y.applied) && !x.applied.some((s) => s.includes('refused')) && x.applied.length === 5 && !!dup;
    return { ok, x: x.log, y: y.log, applied: x.applied, dup };
  },

  // the parity registry: valid, the research's tags kept, the coordinator's rules in it, pp caps and units work
  parityRegistry() {
    const problems = validate(), count = evidenceCount();
    const totalFt = P('ankle.down') + P('ankle.getup');
    const rules = {
      chargesTimer: P('dribble.regen.empty') === 4 && P('dribble.regen.trigger') === 'lastDribble' && P('dribble.regen.mode') === 'allAtOnce' && Object.values(P('dribble.refresh')).every((v) => v === false),
      ankle2s: near(totalFt, 2.0),
      jumpCooldown: P('jump.cooldown') > 0 && P('block.outcome') === 'loose',
      holdTap: P('shoot.input') === 'hold' && P('fake.root') === true && P('fake.protect') === true,
      fades: JSON.stringify(P('fade.dirs')) === '["left","right","back"]',
      dunks: P('block.dunk').front < P('block.dunk').side && spaceKind(3, { layupMax: P('layup.maxD'), dunkMax: P('dunk.maxD') }) === 'layup'
        && spaceKind(10, { layupMax: P('layup.maxD'), dunkMax: P('dunk.maxD') }) === 'dunk' && spaceKind(20, { layupMax: P('layup.maxD'), dunkMax: P('dunk.maxD') }) === 'jump',
      passing: P('pass.target') === 'highlight' && P('pass.noTarget') === 'free' && P('pass.intercept') === 'jump' && P('shoot.wallPass') === true,
      casual: P('match.clock') === 440 && P('match.scoreCap') === 0 && P('match.afterScore') === 'scoredOn' && P('meters.zone.fill') === 90 && near(P('meters.zone.dur'), 30, 3),
      tags: entry('dribble.regen.empty').ev === 'observed' && entry('dribble.charges').ev === 'official' && entry('steal.rearOk').ev === 'community' && isProvisional(entry('steal.range').ev),
      noStamina: !Object.keys(count).includes('stamina') && validate().every((s) => !/stamina/.test(s)),
    };
    // units: court fractions come out in feet
    const fwdFt = P('dribble.dist.forward');
    // pp caps: a status adding a charge (one family), clamped by PP_CAPS; P() applies p.play.mods
    const p = { anime: { statuses: [{ family: 'zone', caps: { 'pp.dribble.charges': { add: 1 } } }, { family: 'zone', caps: { 'pp.dribble.charges': { add: 2 } } }, { family: 'style', caps: { 'pp.steal.range': { mul: 2 } } }] } };
    const mods = ppMods(p); p.play = { mods };
    const side = approachSide({ x: 0, y: 0 }, { x: 0, y: -3 }, 0, { front: 1.05, side: 1.75 }), front = approachSide({ x: 0, y: 0 }, { x: 3, y: 0.2 }, 0, { front: 1.05, side: 1.75 }), rear = approachSide({ x: 0, y: 0 }, { x: -3, y: 0 }, 0, { front: 1.05, side: 1.75 });
    const ok = problems.length === 0 && Object.values(rules).every(Boolean) && near(fwdFt, 0.064 * 94, 1e-9) && Object.keys(count).every((k) => EVIDENCE.includes(k))
      && P('dribble.charges', p) === 5 && near(P('steal.range', p), 9) && side === 'side' && front === 'front' && rear === 'rear';
    return { ok, problems, rules, count, fwdFt: r6(fwdFt), charges: P('dribble.charges', p), mods };
  },

  // the flag OFF: the anime game is the same, bit for bit (pinned pre-play hash; omitted == false)
  async flagOffIdentical() {
    const omitted = await trace(SCENE), off = await trace({ ...SCENE, play: false });
    const ok = omitted.hash === PRE_PLAY_HASH && off.hash === omitted.hash && omitted.frames === 1200 && omitted.play === null;
    return { ok, omitted: omitted.hash, off: off.hash, pinned: PRE_PLAY_HASH, frames: omitted.frames, score: omitted.score };
  },

  // the flag ON boots, runs a 20 s game with no errors and one holder at a time; with no action registered it takes
  // nothing from the engine, so the game is still the same; team modes say 'not built (A7)' until A7 lands
  async flagOnBoots() {
    const registered = listActions().length;
    const sim = await makeSim({ ...SCENE, play: true });
    let errors, integ, mods, stage;
    try {
      stage = sim.world.stages.includes(sim.play.stage) && sim.world.stages.indexOf(sim.play.stage) > sim.world.stages.indexOf(sim.layer.stage) && sim.hooks.inputs[0] === sim.play.inputsHook;
      sim.run(20, null, NO_STOP);
      errors = sim.play.errors.map((e) => `${e.where}: ${e.error?.message || e.error}`);
      integ = { ...sim.play.integrity }; mods = typeof sim.you.play?.mods === 'object';
    } finally { sim.dispose(); }
    const cleaned = !sim.world.stages.includes(sim.play.stage) && !sim.hooks.inputs.includes(sim.play.inputsHook) && sim.world.noHands === undefined;
    const on = registered ? null : await trace({ ...SCENE, play: true });
    let team = null;
    try { const ts = await makeSim({ ...SCENE, mode: '3v3', play: true }); team = ts.match?.mode || null; ts.dispose(); } catch (e) { team = String(e.message); }
    let teamOff = null;
    try { await makeSim({ ...SCENE, mode: '3v3' }); } catch (e) { teamOff = String(e.message); }
    const ok = stage && errors.length === 0 && integ.twoHolders === 0 && integ.frames === 1200 && mods && cleaned
      && (registered || on.hash === PRE_PLAY_HASH) && team === '3v3' && /needs \{ play: true \}/.test(teamOff || '');
    return { ok, stage, errors, integ, cleaned, onHash: on?.hash ?? `skipped (${registered} actions registered)`, team, teamOff };
  },
};
