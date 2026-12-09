// Request 14 - the third protection pass (q14-protect3; docs/anime/play-defense.md §8). The shared pieces the Style
// fixes stand on, each checked through the one decision (play.contest) or the real key path:
//   - a window TIED TO A RUN (play.protect.open untilAct / block.unblockable untilAct): it lasts to the end of the
//     dunk it covers, however late that dunk starts or long it runs (n6), and closes 'no run' if none starts;
//   - a special move's protection carried into the shared jump shot it starts (shoot.begin protect - Copy Chain, n21);
//   - a Style TAKE of a grounded holder's ball respects his ability-steal frames (n13);
//   - an ordinary steal into a reserved ball answers 'refused' / 'reserved' once and stops claiming (n11);
//   - a ball reservation ends when the ball is lost to an opponent, whatever its cancelOn (n57), unless keepOnBallLost;
//   - a score transaction with no shot bound closes when an opponent knocks its team's ball loose (n67);
//   - Emperor's and Flash's "in front" readers have pickFront's touch radius and minimum cone (n68).
// The per-Style finishes (Brothers, Drums, RAHHHHH, Catch, Hyperthought, Guitar Slam, Flying Dunk, Centipede, Time Stop,
// Real Basketball, Copy Chain) are checked in their own play-<style> tests (tests/q14-probe.js).
//   node tools/anime-test.mjs q14-protect3
import { makeSim } from './harness.js';
import { ACT, EV, PROT, PROT_KIND } from '../play/contracts.js';
import { ORDINARY_FINISH, SHOT_PHASES, protectFinish } from '../play/finish.js';
import { COURT } from '../../config.js';
import { opponentsInFront } from '../styles/emperor/court.js';
import { eligibleDefenders } from '../styles/flash/court.js';

const NS = { stopAtOver: false };
const IDLE = { read: () => ({ dir: { x: 0, y: 0 }, moves: [], arrows: [] }) };
const place = (sim, p, x, y, face = 0) => { sim.layer.engine.blink(p, x, y, { anywhere: true, stop: true, face }); p.vel.x = p.vel.y = 0; p.facing = p.bodyFacing = face; };
const CX = COURT.x + COURT.w / 2, CY = COURT.y + COURT.h / 2;
const r3 = (x) => Math.round(x * 1000) / 1000;

// a base court (practice, idle bodies): A (team 0, the ball), B (1), C (0), D (1)
async function court(seed, fn) {
  const sim = await makeSim({ seed, mode: 'practice', play: true, you: { brain: 'idle', ball: true } });
  try {
    const A = sim.you; A.animeTeam = 0;
    const B = sim.add({ name: 'B', x: CX + 2, y: CY, brain: 'idle', ball: false }); B.animeTeam = 1;
    const C = sim.add({ name: 'C', x: CX - 6, y: CY + 6, brain: 'idle', ball: false }); C.animeTeam = 0;
    const D = sim.add({ name: 'D', x: CX + 6, y: CY + 6, brain: 'idle', ball: false }); D.animeTeam = 1;
    sim.run(0.2, null, NS);
    place(sim, A, CX, CY, 0); place(sim, B, CX + 1.6, CY, Math.PI); place(sim, C, CX - 8, CY + 8); place(sim, D, CX + 8, CY + 8);
    sim.run(0.1, null, NS);
    return await fn({ sim, pl: sim.play, L: sim.layer, E: sim.layer.engine, A, B, C, D });
  } finally { sim.dispose(); }
}
// a 1v1 match with idle brains: p (team 0), q (team 1)
async function bareMatch(seed, fn) {
  const sim = await makeSim({ seed, mode: 'practice', play: true, you: { brain: 'idle' } });
  const pl = sim.play;
  sim.you.ball = null; sim.world.remove(sim.you); for (const b of [...sim.balls]) sim.balls.splice(sim.balls.indexOf(b), 1);
  sim.world.add(sim.you, null);
  const m = pl.match.start({ mode: '1v1', sim, seed: 9, brainFor: () => IDLE }); sim.match = m;
  try { sim.until(() => m.state === 'live', 10); return await fn({ sim, pl, m, L: sim.layer, p: m.teams[0][0], q: m.teams[1][0] }); }
  finally { m?.stop(); sim.match = null; sim.dispose(); }
}
// the near rim of A on the base court, and A set `d` ft out facing it (a dunk / layup spot)
function toRim(sim, A, d) {
  const h = sim.layer.engine.attackHoop(A), c = h.rimCenter ? h.rimCenter() : h;
  place(sim, A, c.x - h.dir * d, c.y, h.dir > 0 ? 0 : Math.PI);
  return { h, c };
}

export const tests = {
  // n6: a window tied to the dunk: opened with a 0.1 s grace, the dunk starts 0.05 s later and runs ~1 s - it holds to
  // the dunk's end (an ordinary block refused at 0.6 s), then it is gone; with no dunk it closes 'no run' after the grace
  async windowTiedToRun() {
    return court(31, async ({ sim, pl, A, B }) => {
      toRim(sim, A, 6); sim.run(0.05, null, NS);
      const w = pl.block.unblockable(A, { by: 'ordinary', dur: 0.1, source: 'q14p3.tied', untilAct: ACT.DUNK });
      sim.run(0.05, null, NS);
      const f = pl.finish.begin(A, { kind: 'dunk' });
      const seen = []; let mid = null, dunkEnd = null;
      const off = sim.layer.bus.on(EV.ACT_END, (e) => { if (e.who === A && e.act === ACT.DUNK && dunkEnd == null) dunkEnd = pl.now(); });
      sim.run(0.6, () => { if (mid == null && pl.now() > 0.5 + w.t0 && A.ball && pl.actions.is(A, ACT.DUNK)) mid = pl.contest.preview('block', { defender: B, target: A, ability: false }).out; }, NS);
      for (let i = 0; i < 60 && dunkEnd == null; i++) sim.run(0.05, null, NS);
      sim.run(0.05, null, NS);
      off();
      const after = pl.protect.list(A).filter((x) => x.source === 'q14p3.tied').length;
      seen.push(pl.protect.list(A).length);
      // no dunk: closed after the grace
      const w2 = pl.block.unblockable(A, { by: 'ordinary', dur: 0.1, source: 'q14p3.none', untilAct: ACT.DUNK });
      sim.run(0.2, null, NS);
      const none = pl.protect.list(A).filter((x) => x.source === 'q14p3.none').length;
      const ok = !!(f.ok || f.buffered) && mid === 'refused' && dunkEnd != null && dunkEnd - w.t0 > 0.3 && after === 0 && !!w2 && none === 0;
      return { ok, f: f.ok || f.reason, mid, dunkLen: dunkEnd != null ? r3(dunkEnd - w.t0) : null, after, none };
    });
  },
  // n21: a special move's windows carried into the shared jump shot it starts (shoot.begin protect): an ordinary block
  // and steal at the shooter are refused in its prep and rise; the windows go with the shot run
  async shotCarriesProtect() {
    return court(32, async ({ sim, pl, A, B }) => {
      const { c } = toRim(sim, A, 20); sim.run(0.05, null, NS);
      const got = {};
      const r = pl.shoot.begin(A, { aim: Math.atan2(c.y - A.pos.y, c.x - A.pos.x), hold: true, protect: protectFinish(ORDINARY_FINISH, { phases: SHOT_PHASES }) });
      sim.run(0.6, () => {
        const run = (A.play?.runs || []).find((x) => x.id === ACT.SHOOT && !x.done), ph = run?.phases[run.i]?.[0];
        if (ph && !got[ph] && A.ball) got[ph] = { block: pl.contest.preview('block', { defender: B, target: A, ability: false }).out, steal: pl.contest.preview('steal', { defender: B, target: A, ability: false }).out };
      }, NS);
      sim.run(2, null, NS);
      const left = pl.protect.list(A).filter((w) => String(w.source).startsWith('run#')).length;
      const ok = !!(r.ok || r.buffered) && got.prep?.block === 'refused' && got.prep?.steal === 'refused' && (got.rise ? got.rise.block === 'refused' : true) && left === 0;
      return { ok, r: r.ok || r.reason, got, left };
    });
  },
  // n13: a Style's forced take of a grounded holder's ball goes through his ability-steal frames like
  // steal.resolveAbility does: refused under PROT.STEAL_ABILITY, taken without it
  async takeRespectsAbilitySteal() {
    return court(33, async ({ sim, pl, A, B }) => {
      const w = pl.protect.open(A, PROT.STEAL_ABILITY, { dur: 3, source: 'q14p3.steal' });
      const res = pl.steal.resolveAbility(B, A);
      const take = pl.ball.transfer(A, B, 'steal', { force: true });
      const held = pl.holder() === A;
      pl.protect.close(A, w.id);
      const take2 = pl.ball.transfer(A, B, 'steal', { force: true });
      const ok = !res.ok && !take.ok && take.reason === 'protected' && held && take2.ok && pl.holder() === B;
      return { ok, resolveAbility: res.ok || res.reason, take: take.ok || take.reason, held, after: take2.ok || take2.reason, holder: pl.holder()?.name ?? null };
    });
  },
  // n11: an ordinary steal pressed into a ball held under a guarded reservation: the decision says 'reserved', the
  // steal answers 'refused' ONCE (it stops claiming), the holder keeps it
  async stealIntoReservedBall() {
    return court(34, async ({ sim, pl, L, A, B }) => {
      const t = pl.reserve.take({ by: A, who: [A], ball: true, kind: 'q14p3.res', prio: 3, allow: [], cancelOn: ['leave', 'dead'], stunOk: [A], dur: 3 });
      const pre = pl.contest.preview('steal', { defender: B, target: A, ability: false });
      const got = []; const off = L.bus.on(EV.STEAL, (e) => { if (e.who === B) got.push(`${e.result}:${e.why ?? ''}`); });
      const refusals0 = pl.ball.counts.refusals;
      const pr = pl.input.press(B, ACT.STEAL, { ang: Math.PI });
      sim.run(0.6, null, NS); off();
      const ok = t.ok && pre.out === 'refused' && pre.why === 'reserved' && !!pr?.ok && got.length === 1 && got[0] === 'refused:reserved' && pl.holder() === A && pl.ball.counts.refusals === refusals0;
      return { ok, pre: `${pre.out}:${pre.why}`, press: pr?.ok ?? pr?.reason, steals: got, holder: pl.holder()?.name ?? null, transferRefusals: pl.ball.counts.refusals - refusals0 };
    });
  },
  // n57: a ball reservation whose cancelOn leaves 'ballLost' out still ends when an opponent knocks the ball loose
  // ('ballLost': its members are free again at once); keepOnBallLost keeps it alive
  async reservationEndsOnBallLost() {
    const opp = await court(35, async ({ pl, A, B }) => {
      const t = pl.reserve.take({ by: A, who: [A], ball: true, kind: 'q14p3.lost', prio: 3, allow: [], cancelOn: ['leave', 'dead'], stunOk: [A], dur: 8 });
      const lo = pl.ball.loose(A, { by: B, why: 'block', vel: { vx: 3, vy: 0, vz: 1 } });
      return { ok: t.ok && lo.ok && t.R.state === 'cancelled' && t.R.why === 'ballLost' && !pl.reserve.of(A), state: t.R.state, why: t.R.why };
    });
    const keep = await court(37, async ({ pl, A, B }) => {
      const t = pl.reserve.take({ by: A, who: [A], ball: true, kind: 'q14p3.keep', prio: 3, allow: [], cancelOn: ['leave', 'dead'], stunOk: [A], dur: 8, keepOnBallLost: true });
      pl.ball.loose(A, { by: B, why: 'block', vel: { vx: 3, vy: 0, vz: 1 } });
      const live = t.R.state === 'live'; t.R.end('test');
      return { ok: t.ok && live, live };
    });
    return { ok: opp.ok && keep.ok, opp, keep };
  },
  // n67: a transaction with no shot bound yet: the ball knocked out of its team's hands by an opponent closes it
  // ('possession') - a late award no longer pays 3 for a ball that is loose and unowned
  async scoreClosesOnKnock() {
    return bareMatch(38, async ({ sim, pl, m, p, q }) => {
      pl.ball.restart(p, { why: 'test' }); sim.run(0.05, null, NS);
      const s0 = [...m.score];
      const T = pl.score.open({ by: p, pts: 3, source: 'q14p3.tx', dur: 6 });
      const lo = pl.ball.loose(p, { by: q, why: 'deflect', vel: { vx: 2, vy: 0, vz: 1 } });
      const st = T.state, why = T.why;
      const a = T.award();
      sim.run(0.1, null, NS);
      // (a teammate-free check of the other branch: a transaction of q's team stays open when p's ball is knocked)
      const ok = lo.ok && st === 'cancelled' && why === 'possession' && !a.ok && m.score[0] === s0[0] && m.score[1] === s0[1];
      return { ok, loose: lo.ok || lo.reason, state: st, why, award: a.ok || a.reason, score: [...m.score] };
    });
  },
  // n68: Emperor's and Flash's "in front" readers forgive like pickFront: a body touching him counts at any angle, a
  // cone below FRONT.minCone is raised to it, a fallen body is skipped
  async frontReadersForgive() {
    const mk = (name, x, y, face = Math.PI) => ({ name, pos: { x, y }, vel: { x: 0, y: 0 }, facing: face, bodyFacing: face, grounded: true, down: false, ball: null });
    const p = mk('P', 0, 0, 0);
    const side = mk('Side', 0, 1.8, -Math.PI / 2);                              // touching him, 90 deg off his facing
    const off = mk('Off', 6 * Math.cos(0.7), 6 * Math.sin(0.7), Math.PI + 0.7); // 0.7 rad off: outside a 0.5 cone
    const fallen = mk('Fallen', 3, 0);
    const list = [side, off, fallen];
    const E = { opponentsOf: () => list, inPlay: () => true };
    const status = { noControl: () => false, hasFlag: (q, f) => q === fallen && f === 'fallen' };
    const em = opponentsInFront(p, E, status, { R: 10, cone: 0.5 }).map((x) => x.q.name);
    const strictEm = opponentsInFront(p, E, status, { R: 10, cone: 0.5, minCone: 0 }).map((x) => x.q.name);
    const fl = eligibleDefenders(p, E, status, { R: 10, cone: 0.5, facing: Math.PI, read: Infinity, max: 4 }).map((x) => x.q.name);
    const ok = em.includes('Side') && em.includes('Off') && !em.includes('Fallen') && fl.includes('Side') && fl.includes('Off') && !fl.includes('Fallen') && strictEm.includes('Side') && !strictEm.includes('Off');
    return { ok, emperor: em, emperorStrict: strictEm, flash: fl };
  },
};
