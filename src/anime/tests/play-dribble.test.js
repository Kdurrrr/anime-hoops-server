// The evasive dribble (A3; directive 07 §8, §23-§24, §27 situations 1, 2, 8, 9, §35 dribbling; docs/anime/play-move.md):
// directions and distances from parity, three charges spent one per committed dribble and never on a refused press,
// all of them back at once on the timer (never because you stopped), no event refill while the table is off, a Zone's
// extra charge, chaining, the dribble-frames window frame by frame, life at zero charges, the input buffer, the
// charges / reasons events for the UI, and the mind-game situations at the protection level (A4 turns a steal into
// dribble frames into the ankle break).
//   node tools/anime-test.mjs play-dribble
import { makeSim } from './harness.js';
import { registerAction, unregisterAction, listActions } from '../play/actions.js';
import { ACT, PROT, PROT_KIND, STEAL_OUT, REASON, EV, relDir } from '../play/contracts.js';
import { P, override, clearOverrides } from '../parity/index.js';
import { DEV } from '../balance.js';
import { DRIBBLE_EV, burstDist } from '../play/dribble.js';
import { SUBSTEP } from '../sim.js';

const NO_STOP = { stopAtOver: false };
const STEP_TOL = SUBSTEP * 1.5;
const near = (a, b, tol) => Math.abs(a - b) <= tol;
const rel = (a, b) => Math.abs(a - b) / Math.max(1e-9, Math.abs(b));
const r4 = (x) => (x == null ? x : Math.round(x * 1e4) / 1e4);
const angDiff = (a, b) => Math.atan2(Math.sin(a - b), Math.cos(a - b));

const place = (p, x, y) => { p.pos.x = x; p.pos.y = y; p.vel.x = 0; p.vel.y = 0; };
// you (with the ball) standing mid-court, the play layer on; `aimAt` points the mouse (else the context aim: the hoop)
async function handler({ brain = 'idle', style = null, aimAt = null, x = 100, y = 91 } = {}) {
  const sim = await makeSim({ seed: 7, mode: 'practice', you: { brain, style }, play: true });
  place(sim.you, x, y);
  if (aimAt) sim.play.input.setHuman(sim.you, () => ({ mouse: { x: aimAt.x, y: aimAt.y, t: sim.play.now() } }));
  sim.run(0.3, null, NO_STOP);
  place(sim.you, x, y);
  return sim;
}
async function withSim(p, fn) { const sim = await p; try { return await fn(sim); } finally { sim.dispose(); } }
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
// the steal outcome every substep (a probe in the resolve pass's custom slot: it only reads)
function probe(sim, foe, target, opts = {}) {
  const S = [];
  const off = sim.play.resolve.register('custom', `t.probe.${foe.name}.${Math.random().toString(36).slice(2, 6)}`, (play) => { S.push({ t: play.now(), out: play.protect.stealOutcome(foe, target, opts).out }); return null; });
  S.off = off;
  return S;
}
const integ = (sim) => sim.play.integrity.twoHolders === 0 && sim.play.errors.length === 0;
const errs = (sim) => sim.play.errors.map((e) => `${e.where}: ${e.error?.message || e.error}`);

export const tests = {
  // forward, back, left, right, both diagonals and neutral, relative to the aim (the mouse pointing north): each
  // travels its parity distance (+-5%) in its direction; a diagonal never farther than its longer neighbour; the ball
  // stays in the hands; one charge each
  async directionsAndDistances() {
    const aim = -Math.PI / 2, A = (d) => ({ x: Math.cos(aim + d), y: Math.sin(aim + d) });
    const cases = [
      ['forward', 'forward', 0, P('dribble.dist.forward')],
      ['back', 'back', Math.PI, P('dribble.dist.back')],
      ['left', 'left', -Math.PI / 2, P('dribble.dist.side')],
      ['right', 'right', Math.PI / 2, P('dribble.dist.side')],
      ['diagFwd', A(Math.PI / 4), Math.PI / 4, Math.min(P('dribble.dist.diag'), Math.max(P('dribble.dist.forward'), P('dribble.dist.side')))],
      ['diagBack', A(-3 * Math.PI / 4), -3 * Math.PI / 4, Math.min(P('dribble.dist.diag'), Math.max(P('dribble.dist.back'), P('dribble.dist.side')))],
      ['neutral', null, 0, P('dribble.dist.forward')],
    ];
    const got = {};
    for (const [name, dir, off, want] of cases) {
      got[name] = await withSim(handler({ aimAt: { x: 100, y: 40 } }), async (sim) => {
        const p = sim.you, x0 = p.pos.x, y0 = p.pos.y;
        const r = sim.play.dribble.evade(p, { dir });
        sim.run(0.7, null, NO_STOP);
        const dx = p.pos.x - x0, dy = p.pos.y - y0, d = Math.hypot(dx, dy), ang = Math.atan2(dy, dx);
        const ch = sim.play.dribble.charges(p);
        return { ok: r.ok && rel(d, want) <= 0.05 && Math.abs(angDiff(ang, aim + off)) < 0.05 && !!p.ball && ch.n === ch.max - 1 && integ(sim), d: r4(d), want: r4(want), ang: r4(angDiff(ang, aim)), n: ch.n, errors: errs(sim) };
      });
    }
    const cardMax = Math.max(P('dribble.dist.forward'), P('dribble.dist.back'), P('dribble.dist.side'));
    const diagOk = got.diagFwd.d <= Math.max(P('dribble.dist.forward'), P('dribble.dist.side')) * 1.05 && got.diagBack.d <= cardMax * 1.05
      && burstDist('diag', { fwd: 1 }) <= Math.max(P('dribble.dist.forward'), P('dribble.dist.side')) && burstDist('diag', { fwd: -1 }) <= Math.max(P('dribble.dist.back'), P('dribble.dist.side'));
    const order = got.back.d > got.left.d && got.left.d > got.forward.d;      // B:Z: back farthest, forward least
    const ok = Object.values(got).every((g) => g.ok) && diagOk && order && relDir({ x: 1, y: 1 }, 0) === 'diag';
    return { ok, diagOk, order, got };
  },

  // three charges, one per committed dribble (the UI hears each: who, n, max, refillAt); the fourth press is refused
  // 'no dribbles' (act:fail + lastFail), costs nothing, moves nothing and opens no protection
  async chargesSpendAndRefuse() {
    return withSim(handler(), async (sim) => {
      const p = sim.you, ev = listen(sim, [EV.CHARGES, EV.ACT_FAIL, DRIBBLE_EV]);
      const max = sim.play.dribble.charges(p).max, seen = [];
      for (let i = 0; i < 3; i++) { seen.push(sim.play.dribble.evade(p, { dir: i % 2 ? 'left' : 'right' }).ok); sim.run(0.9, null, NO_STOP); }
      const before = sim.play.dribble.charges(p), x0 = p.pos.x, y0 = p.pos.y;
      const r = sim.play.dribble.evade(p, { dir: 'back' });
      const prot = !!sim.play.protect.has(p, PROT.STEAL);
      sim.run(0.5, null, NO_STOP);
      const after = sim.play.dribble.charges(p), moved = Math.hypot(p.pos.x - x0, p.pos.y - y0);
      ev.off();
      const spends = ev.filter((e) => e.type === EV.CHARGES && e.why === 'spend').map((e) => e.n);
      const fail = ev.find((e) => e.type === EV.ACT_FAIL);
      const bursts = ev.filter((e) => e.type === DRIBBLE_EV && e.phase === 'burst').length;
      const shape = ev.filter((e) => e.type === EV.CHARGES).every((e) => e.who === p && typeof e.n === 'number' && e.max === 3 && 'refillAt' in e);
      const ok = max === 3 && P('dribble.charges') === 3 && seen.every(Boolean) && JSON.stringify(spends) === '[2,1,0]' && before.n === 0
        && !r.ok && r.reason === REASON.NO_CHARGES && fail?.reason === REASON.NO_CHARGES && fail?.act === ACT.DRIBBLE && p.play.lastFail?.reason === REASON.NO_CHARGES
        && after.n === 0 && moved < 0.05 && !prot && bursts === 3 && shape && !!p.ball && integ(sim);
      return { ok, spends, refused: r.reason, fail: fail?.reason, moved: r4(moved), prot, bursts, shape, errors: errs(sim) };
    });
  },

  // no charge for a rejected press (§24.1): mid-burst ('busy'), without the ball, in the air, buffered behind a long
  // action and dropped when the buffer ran out
  async noChargeOnRejectedInput() {
    return withActions([{ id: 't.long', phases: [['a', 0.6]] }], () => withSim(handler(), async (sim) => {
      const p = sim.you, n0 = () => sim.play.dribble.charges(p).n, out = {};
      sim.play.dribble.evade(p, { dir: 'left' });
      sim.run(0.1, null, NO_STOP);
      const a = n0(); out.busy = sim.play.dribble.evade(p, { dir: 'right' }); out.busyKept = n0() === a;
      sim.run(1.0, null, NO_STOP);
      const other = sim.add({ name: 'N', x: 120, y: 80, brain: 'idle', ball: false });
      out.noBall = sim.play.dribble.evade(other, { dir: 'left' }); out.noBallKept = sim.play.dribble.charges(other).n === 3;
      p.grounded = false; out.air = sim.play.actions.can(p, ACT.DRIBBLE, { dir: 'left' }); p.grounded = true;
      const b = n0(), ev = listen(sim, [EV.ACT_BUFFER]);
      sim.play.actions.start(p, 't.long');
      out.buffered = sim.play.dribble.evade(p, { dir: 'back' });
      sim.run(0.8, null, NO_STOP);
      ev.off();
      out.dropped = ev.find((e) => e.state === 'dropped')?.reason;
      out.bufKept = n0() === b && !sim.play.actions.is(p, ACT.DRIBBLE);
      const ok = !out.busy.ok && out.busy.reason === REASON.BUSY && out.busyKept && !out.noBall.ok && out.noBall.reason === REASON.NO_BALL && out.noBallKept
        && !out.air.ok && out.air.reason === REASON.AIR && out.buffered.buffered && out.dropped === REASON.EXPIRED && out.bufKept && integ(sim);
      return { ok, busy: out.busy.reason, noBall: out.noBall.reason, air: out.air.reason, buffered: !!out.buffered.buffered, dropped: out.dropped, kept: [out.busyKept, out.noBallKept, out.bufKept] };
    }));
  },

  // the input buffer (§24.1): a dribble pressed during a short gather (a catch) fires the moment it ends - one burst,
  // one charge - instead of being lost
  async bufferedDribbleFires() {
    return withActions([{ id: 't.gather', phases: [['gather', 0.1]] }], () => withSim(handler(), async (sim) => {
      const p = sim.you, ev = listen(sim, [EV.ACT_BUFFER, DRIBBLE_EV]);
      sim.play.actions.start(p, 't.gather');
      const t0 = sim.play.now(), r = sim.play.dribble.evade(p, { dir: 'forward' });
      sim.run(0.8, null, NO_STOP);
      ev.off();
      const fired = ev.find((e) => e.state === 'fired'), bursts = ev.filter((e) => e.type === DRIBBLE_EV && e.phase === 'burst');
      const ok = r.buffered && !!fired && near(fired.t - t0, 0.1, STEP_TOL) && bursts.length === 1 && near(bursts[0].t - t0, 0.1, STEP_TOL) && sim.play.dribble.charges(p).n === 2 && integ(sim);
      return { ok, firedAfter: r4(fired && fired.t - t0), bursts: bursts.length, n: sim.play.dribble.charges(p).n };
    }));
  },

  // the refill (bbz-gameplay §5, observed): ALL charges come back at once dribble.regen.empty s after the last
  // dribble - not before, however long you stand still; after a partial use, regen.partial s after the last one, and
  // a later dribble restarts that timer
  async regenTiming() {
    const empty = await withSim(handler(), async (sim) => {
      const p = sim.you, ev = listen(sim, [EV.CHARGES]);
      for (let i = 0; i < 3; i++) { sim.play.dribble.evade(p, { dir: i % 2 ? 'left' : 'right' }); sim.run(0.9, null, NO_STOP); }
      const tLast = ev.filter((e) => e.why === 'spend').pop().t;
      sim.run(tLast + P('dribble.regen.empty') - 0.1 - sim.play.now(), null, NO_STOP);
      const nBefore = sim.play.dribble.charges(p).n;
      sim.run(0.3, null, NO_STOP);
      ev.off();
      const regen = ev.filter((e) => e.why === 'regen');
      return { tAfter: r4(regen[0]?.t - tLast), nBefore, regens: regen.length, nAt: regen[0]?.n };
    });
    const partial = await withSim(handler(), async (sim) => {
      const p = sim.you, ev = listen(sim, [EV.CHARGES]);
      sim.play.dribble.evade(p, { dir: 'left' });
      sim.run(1.5, null, NO_STOP);
      sim.play.dribble.evade(p, { dir: 'right' });
      const t2 = ev.filter((e) => e.why === 'spend').pop().t;
      sim.run(P('dribble.regen.partial') + 0.5, null, NO_STOP);
      ev.off();
      const regen = ev.filter((e) => e.why === 'regen');
      return { tAfter: r4(regen[0]?.t - t2), regens: regen.length, nAt: regen[0]?.n };
    });
    const ok = near(empty.tAfter, P('dribble.regen.empty'), STEP_TOL) && empty.nBefore === 0 && empty.regens === 1 && empty.nAt === 3
      && near(partial.tAfter, P('dribble.regen.partial'), STEP_TOL) && partial.regens === 1 && partial.nAt === 3;
    return { ok, empty, partial };
  },

  // event refills (§8.1): with parity dribble.refresh all off (the research found none) no event refills; turning one
  // on (dev override) makes exactly that event refill
  async eventRefillTable() {
    return withSim(handler(), async (sim) => {
      const p = sim.you, D = sim.play.dribble;
      D.evade(p, { dir: 'left' }); sim.run(0.9, null, NO_STOP); D.evade(p, { dir: 'right' }); sim.run(0.9, null, NO_STOP);
      const keys = Object.keys(P('dribble.refresh')), allOff = keys.every((k) => P('dribble.refresh')[k] === false);
      const refused = keys.map((k) => D.refill(p, k)), nAfter = D.charges(p).n;
      const was = DEV.on; DEV.on = true;
      let on;
      try {
        override('dribble.refresh', { ...P('dribble.refresh'), catch: true });
        on = { catch: D.refill(p, 'catch'), n: D.charges(p).n, steal: D.refill(p, 'steal') };
      } finally { clearOverrides(); DEV.on = was; }
      const ok = allOff && refused.every((x) => x === false) && nAfter === 1 && on.catch === true && on.n === 3 && on.steal === false;
      return { ok, keys, refused, nAfter, on };
    });
  },

  // a Zone's extra charge (pp.dribble.charges): the maximum becomes 4 and the new charge is there at once; four
  // dribbles, the fifth refused; when the Zone ends the maximum is 3 again
  async zoneExtraCharge() {
    return withSim(handler(), async (sim) => {
      const p = sim.you, D = sim.play.dribble;
      sim.layer.status.apply(p, { id: 't.zone', family: 'zone', cat: 'buff', dur: 20, caps: { 'pp.dribble.charges': { add: 1 } }, show: false });
      sim.run(0.05, null, NO_STOP);
      const zoned = D.charges(p), used = [];
      for (let i = 0; i < 5; i++) { used.push(D.evade(p, { dir: i % 2 ? 'left' : 'right' }).reason ?? 'ok'); sim.run(0.9, null, NO_STOP); }
      sim.layer.status.remove(p, 't.zone');
      sim.run(0.05, null, NO_STOP);
      const after = D.charges(p);
      const ok = zoned.max === 4 && zoned.n === 4 && JSON.stringify(used) === JSON.stringify(['ok', 'ok', 'ok', 'ok', REASON.NO_CHARGES]) && after.max === 3 && integ(sim);
      return { ok, zoned, used, after };
    });
  },

  // chaining (§8.4): a dribble pressed in the previous one's recovery cancels it and goes at once, chained
  // (dribble.chainMul as far); one pressed mid-burst is refused; start to start is never under dribble.minGap; the
  // stealer finds the handler protected through the chain except at most one frame at the seam
  async chaining() {
    return withSim(handler({ aimAt: { x: 100, y: 40 } }), async (sim) => {
      const p = sim.you, foe = sim.add({ name: 'F', x: 130, y: 91, brain: 'idle', ball: false });
      const ev = listen(sim, [DRIBBLE_EV, EV.ACT_START]), S = probe(sim, foe, p);
      const t0 = sim.play.now();
      sim.play.dribble.evade(p, { dir: 'forward' });
      sim.run(0.2, null, NO_STOP);
      const mid = sim.play.dribble.evade(p, { dir: 'left' });
      sim.until(() => sim.play.actions.current(p)?.phase === 'recovery', 1);
      const x1 = p.pos.x, y1 = p.pos.y;
      const r = sim.play.dribble.evade(p, { dir: 'left' });
      const t1 = sim.play.now();
      sim.run(0.8, null, NO_STOP);
      ev.off(); S.off();
      const bursts = ev.filter((e) => e.type === DRIBBLE_EV && e.phase === 'burst'), plants = ev.filter((e) => e.type === DRIBBLE_EV && e.phase === 'plant');
      const d2 = Math.hypot(p.pos.x - x1, p.pos.y - y1), want = P('dribble.dist.side') * P('dribble.chainMul');
      const seamOpen = S.filter((s) => s.t > t0 + 1e-9 && s.t < t1 + P('dribble.active') - 1e-6 && s.out === STEAL_OUT.OPEN).length;
      const ok = !mid.ok && mid.reason === REASON.BUSY && r.ok && bursts.length === 2 && bursts[1].chained === true && bursts[0].chained === false
        && rel(d2, want) <= 0.05 && t1 - t0 >= P('dribble.minGap') - 1e-9 && seamOpen * SUBSTEP <= 1 / 60 + 1e-9 && plants.length === 2
        && sim.play.dribble.charges(p).n === 1 && integ(sim)
        && near(P('dribble.startup') + P('dribble.active') + P('dribble.recovery'), P('dribble.interval'), 1e-9);   // the observed cycle
      return { ok, mid: mid.reason, chained: bursts.map((b) => b.chained), d2: r4(d2), want: r4(want), gap: r4(t1 - t0), seamOpenSubsteps: seamOpen };
    });
  },

  // the dribble frames, substep by substep (§35: steal just before / during / just after): open before the press,
  // ANKLE (dribble frames) from the press through dribble.protect.to, open again after; an immune stealer (Unbreakable)
  // is refused, not ankle-broken; an ability steal is covered too (parity dribble.protect.ability) unless it pierces
  async protectionWindowFrames() {
    return withSim(handler(), async (sim) => {
      const p = sim.you, foe = sim.add({ name: 'F', x: 103, y: 91, brain: 'idle', ball: false });
      const imm = sim.add({ name: 'I', x: 97, y: 91, brain: 'idle', ball: false });
      sim.layer.status.apply(imm, { id: 't.unbreakable', cat: 'immune', dur: 60, immune: { failedStealAnkle: true }, show: false });
      const S = probe(sim, foe, p), SI = probe(sim, imm, p), SA = probe(sim, foe, p, { ability: true }), SP = probe(sim, foe, p, { ability: true, pierce: [PROT_KIND.DRIBBLE] });
      sim.run(0.1, null, NO_STOP);
      const t0 = sim.play.now(), justBefore = sim.play.protect.stealOutcome(foe, p).out;
      sim.play.dribble.evade(p, { dir: 'back' });
      const atPress = sim.play.protect.stealOutcome(foe, p).out;
      sim.run(0.8, null, NO_STOP);
      for (const s of [S, SI, SA, SP]) s.off();
      const to = P('dribble.protect.to'), inside = (s) => s.t - t0 < to - 1e-6 && s.t > t0, after = (s) => s.t - t0 >= to + 1e-6;
      const ord = { before: S.filter((s) => s.t <= t0 - 1e-9).every((s) => s.out === STEAL_OUT.OPEN), during: S.filter(inside).every((s) => s.out === STEAL_OUT.ANKLE), after: S.filter(after).every((s) => s.out === STEAL_OUT.OPEN) };
      const lastIn = S.filter((s) => s.out === STEAL_OUT.ANKLE).pop(), firstOut = S.filter(after)[0];
      const immune = SI.filter(inside).every((s) => s.out === STEAL_OUT.REFUSED);
      const ability = SA.filter(inside).every((s) => s.out === STEAL_OUT.ANKLE) === P('dribble.protect.ability'), pierced = SP.filter(inside).every((s) => s.out === STEAL_OUT.OPEN);
      // (the back dribble ran into F, 3 ft behind: the burst stops at the body, keeps the ball and stays on its feet)
      const kept = !!p.ball && !p.down && !foe.ball;
      const ok = justBefore === STEAL_OUT.OPEN && atPress === STEAL_OUT.ANKLE && ord.before && ord.during && ord.after && immune && ability && pierced
        && near(lastIn.t - t0, to, STEP_TOL) && near(firstOut.t - t0, to, STEP_TOL) && kept && integ(sim);
      return { ok, justBefore, atPress, ...ord, lastProtected: r4(lastIn.t - t0), firstOpen: r4(firstOut.t - t0), immune, ability, pierced, kept };
    });
  },

  // zero charges (§8.5): moving with the ball at full parity speed still works and keeps the ordinary bounce (the ball
  // stays), no other action's eligibility changes, an ability's dash still goes, and nothing refills because you stopped
  async zeroChargesStillPlays() {
    return withSim(handler(), async (sim) => {
      const p = sim.you, D = sim.play.dribble;
      const others = listActions().filter((id) => id !== ACT.DRIBBLE && !id.startsWith('t.'));
      const canAt = () => Object.fromEntries(others.map((id) => [id, sim.play.actions.can(p, id).reason ?? 'ok']));
      const full = canAt();
      for (let i = 0; i < 3; i++) { D.evade(p, { dir: i % 2 ? 'left' : 'right' }); sim.run(0.9, null, NO_STOP); }
      const zero = canAt(), n = D.charges(p).n;
      // run with the ball for 1 s (stick), then stand
      sim.you.ctrl.script = () => ({ dir: { x: 0, y: 1 } });
      sim.run(0.3, null, NO_STOP);
      const y0 = p.pos.y; sim.run(0.5, null, NO_STOP);
      const v = (p.pos.y - y0) / 0.5;
      sim.you.ctrl.script = () => ({});
      sim.run(0.5, null, NO_STOP);
      const standing = D.charges(p).n;
      const dash = sim.play.move.dash(p, { dir: { x: 1, y: 0 }, dist: 6, speed: 20 });
      sim.run(0.5, null, NO_STOP);
      const ok = n === 0 && JSON.stringify(full) === JSON.stringify(zero) && rel(v, P('move.ballRun')) <= 0.02 && !!p.ball && standing === 0 && dash.ok && D.evade(p, {}).reason === REASON.NO_CHARGES && integ(sim);
      return { ok, n, v: r4(v), standing, dash: dash.ok, others: zero, same: JSON.stringify(full) === JSON.stringify(zero) };
    });
  },

  // §27 at the protection level (A4 resolves the steal itself):
  //   1 rushing defender: the catcher dribbles, the rushed steal lands in dribble frames (ANKLE), the handler is a
  //     dribble's distance closer to the basket
  //   2 patient defender: every gap between the handler's dribbles is open, the fourth press is refused, and it stays
  //     open (no refill) until the timer
  //   8 out of dribbles, an ability's own protected dash (dribble frames for its length) still beats the steal
  //   9 two defenders: the first steals into the burst (ANKLE), the second waits for its end (OPEN); the handler's next
  //     dribble covers him again
  async mindGameSituations() {
    const s1 = await withSim(handler(), async (sim) => {
      const p = sim.you, foe = sim.add({ name: 'F', x: 97, y: 94, brain: 'idle', ball: false }), hoop = sim.play.attackHoop(p);
      const d0 = Math.hypot(hoop.x - p.pos.x, hoop.y - p.pos.y);
      sim.play.dribble.evade(p, { dir: 'forward' });
      sim.run(0.1, null, NO_STOP);
      const rush = sim.play.protect.stealOutcome(foe, p).out;
      sim.run(0.6, null, NO_STOP);
      const gained = d0 - Math.hypot(hoop.x - p.pos.x, hoop.y - p.pos.y);
      return { ok: rush === STEAL_OUT.ANKLE && rel(gained, P('dribble.dist.forward')) <= 0.05, rush, gained: r4(gained) };
    });
    const s2 = await withSim(handler(), async (sim) => {
      const p = sim.you, foe = sim.add({ name: 'F', x: 104, y: 91, brain: 'idle', ball: false }), gaps = [];
      for (let i = 0; i < 3; i++) { sim.play.dribble.evade(p, { dir: i % 2 ? 'left' : 'right' }); sim.run(0.6, null, NO_STOP); gaps.push(sim.play.protect.stealOutcome(foe, p).out); sim.run(0.3, null, NO_STOP); }
      const fourth = sim.play.dribble.evade(p, { dir: 'back' }).reason;
      const S = probe(sim, foe, p);
      sim.run(2.5, null, NO_STOP); S.off();
      return { ok: gaps.every((g) => g === STEAL_OUT.OPEN) && fourth === REASON.NO_CHARGES && S.every((s) => s.out === STEAL_OUT.OPEN), gaps, fourth, stayedOpen: S.every((s) => s.out === STEAL_OUT.OPEN) };
    });
    const s8 = await withSim(handler(), async (sim) => {
      const p = sim.you, foe = sim.add({ name: 'F', x: 104, y: 91, brain: 'idle', ball: false });
      sim.play.dribble.set(p, 0);
      const x0 = p.pos.x;
      const r = sim.play.move.dash(p, { dir: { x: -1, y: 0 }, dist: 8, speed: 20, face: 'aim', plant: true, protect: [{ cat: PROT.STEAL, kind: PROT_KIND.DRIBBLE }] });
      sim.run(0.2, null, NO_STOP);
      const out = sim.play.protect.stealOutcome(foe, p).out;
      sim.run(0.5, null, NO_STOP);
      return { ok: r.ok && out === STEAL_OUT.ANKLE && rel(x0 - p.pos.x, 8) <= 0.05 && sim.play.dribble.charges(p).n === 0, out, sep: r4(x0 - p.pos.x) };
    });
    const s9 = await withSim(handler(), async (sim) => {
      const p = sim.you, d1 = sim.add({ name: 'D1', x: 104, y: 91, brain: 'idle', ball: false }), d2 = sim.add({ name: 'D2', x: 100, y: 95, brain: 'idle', ball: false });
      sim.play.dribble.evade(p, { dir: 'back' });
      sim.run(0.15, null, NO_STOP);
      const first = sim.play.protect.stealOutcome(d1, p).out;
      sim.run(0.4, null, NO_STOP);
      const second = sim.play.protect.stealOutcome(d2, p).out;
      const counter = sim.play.dribble.evade(p, { dir: 'left' }).ok;
      const third = sim.play.protect.stealOutcome(d2, p).out;
      return { ok: first === STEAL_OUT.ANKLE && second === STEAL_OUT.OPEN && counter && third === STEAL_OUT.ANKLE, first, second, counter, third };
    });
    return { ok: s1.ok && s2.ok && s8.ok && s9.ok, s1, s2, s8, s9 };
  },

  // the keys (input.js): an arrow is one dribble in that screen direction (two arrows inside input.chord = a diagonal),
  // L dribbles along the stick; a held arrow is one press, not a stream
  async humanKeys() {
    return withSim(handler(), async (sim) => {
      const p = sim.you, queue = [];
      let down = new Set();
      sim.play.input.setHuman(p, () => { const q = queue.shift() || []; const pressed = q.filter((c) => !down.has(c)); for (const c of q) down.add(c); return { down, pressed, released: [] }; });
      const at = () => ({ x: p.pos.x, y: p.pos.y });
      const a0 = at(); queue.push(['ArrowLeft']);
      for (let i = 0; i < 40; i++) { if (i > 0) queue.push(['ArrowLeft']); sim.frame(1 / 60); }       // held for 40 frames
      const west = { dx: r4(p.pos.x - a0.x), dy: r4(p.pos.y - a0.y), n: sim.play.dribble.charges(p).n };
      down = new Set(); sim.run(0.5, null, NO_STOP);
      const a1 = at(); queue.push(['ArrowUp', 'ArrowRight']);
      sim.run(0.8, null, NO_STOP);
      const diag = { dx: r4(p.pos.x - a1.x), dy: r4(p.pos.y - a1.y), n: sim.play.dribble.charges(p).n };
      down = new Set();
      sim.you.ctrl.script = () => ({ dir: { x: 0, y: 1 } });
      sim.run(0.2, null, NO_STOP);
      const y2 = p.pos.y; queue.push(['KeyL']);
      sim.run(0.45, null, NO_STOP);
      const stick = { dy: r4(p.pos.y - y2), n: sim.play.dribble.charges(p).n };
      // (the context aim points west at the basket: ArrowLeft is a forward dribble, the stick south a side one)
      const ok = west.dx < -P('dribble.dist.forward') * 0.95 && Math.abs(west.dy) < 0.3 && west.n === 2
        && diag.dx > 3 && diag.dy < -3 && Math.abs(Math.abs(diag.dx) - Math.abs(diag.dy)) < 0.3 && diag.n === 1
        && stick.dy > P('dribble.dist.side') * 0.95 && stick.n === 0 && integ(sim);
      return { ok, west, diag, stick };
    });
  },

  // the legacy AI through the bridge (AIBrain arrows -> dribble presses) in a 20 s 1v1: no errors, one holder, charges
  // always within 0..max, every burst paid for
  async legacyAiSmoke() {
    const sim = await makeSim({ seed: 7, mode: '1v1', you: { style: 'test', brain: 'ai' }, opp: { style: 'test' }, play: true });
    try {
      const ev = listen(sim, [EV.CHARGES, DRIBBLE_EV]);
      let bad = 0;
      sim.run(20, (s) => { for (const a of s.world.athletes) { const c = a.play?.charges; if (c && (c.n < 0 || c.n > c.max)) bad++; } }, NO_STOP);
      ev.off();
      const spends = ev.filter((e) => e.type === EV.CHARGES && e.why === 'spend').length, bursts = ev.filter((e) => e.type === DRIBBLE_EV && e.phase === 'burst').length;
      const ok = sim.play.errors.length === 0 && sim.play.integrity.twoHolders === 0 && bad === 0 && spends === bursts;
      return { ok, spends, bursts, bad, errors: errs(sim), frames: sim.play.integrity.frames };
    } finally { sim.dispose(); }
  },

  // determinism: the same presses on the same seed give the same positions, bit for bit
  async deterministic() {
    const once = () => withSim(handler(), async (sim) => {
      const p = sim.you, trace = [];
      const plan = [['forward', 0], ['left', 0.6], ['back', 1.2], [null, 5.5]];
      let k = 0; const t0 = sim.play.now();
      sim.run(7, (s) => { while (k < plan.length && s.play.now() - t0 >= plan[k][1] - 1e-9) s.play.dribble.evade(p, { dir: plan[k++][0] }); trace.push(r4(p.pos.x), r4(p.pos.y)); }, NO_STOP);
      return trace.join(',');
    });
    const a = await once(), b = await once();
    return { ok: a === b && a.length > 100, same: a === b };
  },
};
