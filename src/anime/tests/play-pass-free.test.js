// Free passing and ball freedom (A06; directive 09 §14, §15, scenarios 10, 11, 12, 13 and 16; docs/anime/play-ball.md
// §7): a pass press with the ball always releases it - assisted to a teammate in the cone (a lead, a bounded
// correction, no homing) or free along the aim (the mouse, a set aim, a human's held move direction, his facing);
// lead passes a runner meets; interceptions judged on the jump's active window (too early / too late miss), the same
// owner in every replay, one owner when two jump; the protection categories as declared; wall and backboard passes
// that turn loose and either team recovers; dribble into pass; the touch-pass lookup fallback; a self-pass with
// nobody else on the court; passing on the move; manual passing; the AI chasing a free pass and never throwing one.
// Every test checks the ball's integrity every frame.
//   node tools/anime-test.mjs play-pass-free
import { makeSim } from './harness.js';
import { ACT, EV, PROT, BALL, PASS_CAT, PASS_PROTECT, PASS_COUNTERS } from '../play/contracts.js';
import { P } from '../parity/index.js';
import { createPlayAI } from '../ai/play/brain.js';
import { FIRST } from '../styles/phantom/config.js';
import { COURT } from '../../config.js';

const NO_STOP = { stopAtOver: false };
const CX = COURT.x + COURT.w / 2, CY = COURT.y + COURT.h / 2;
const PRACTICE = { seed: 7, mode: 'practice', you: { brain: 'idle' }, play: true };
const r3 = (x) => (x == null ? x : Math.round(x * 1000) / 1000);
const ang = (a, b) => Math.atan2(b.y - a.y, b.x - a.x);
const angErr = (a, b) => Math.abs(Math.atan2(Math.sin(a - b), Math.cos(a - b)));
const D2 = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);

async function withSim(fn, opts = PRACTICE) { const sim = await makeSim(opts); try { return await fn(sim); } finally { sim.dispose(); } }
function listen(sim, types) {
  const got = [];
  const offs = types.map((ty) => sim.layer.bus.on(ty, (e) => got.push({ type: ty, t: sim.play.now(), ...e })));
  got.off = () => offs.forEach((o) => o());
  return got;
}
// a controller from a function of the athlete (its input every frame)
const ctrl = (fn) => ({ read: (p) => ({ dir: { x: 0, y: 0 }, moves: [], arrows: [], ...(fn(p) || {}) }) });
const toward = (p, T, sprint = true) => { const d = D2(p.pos, T); return d < 0.4 ? { dir: { x: 0, y: 0 } } : { dir: { x: (T.x - p.pos.x) / d, y: (T.y - p.pos.y) / d }, sprint }; };
// you (team 0) at `at` facing +x, and named athletes; everyone idle unless given a brain fn(p, sim)
function setup(sim, people = [], at = { x: CX - 10, y: CY }) {
  const you = sim.you;
  you.animeTeam = 0;
  sim.play.engine.blink(you, at.x, at.y);
  you.facing = 0;
  const out = { you };
  for (const o of people) {
    const a = sim.add({ name: o.name, x: o.x, y: o.y, brain: 'idle', facing: o.facing ?? Math.PI });
    a.animeTeam = o.team ?? 0;
    if (o.brain) a.ctrl = ctrl((p) => o.brain(p, sim));
    out[o.name] = a;
  }
  sim.run(0.1, null, NO_STOP);
  return out;
}
// s seconds (aim: hold p's aim every frame), the ball's integrity and the one-ball rule checked every frame
function run(sim, s, { aim = null, each = null } = {}) {
  let bad = null;
  const hold = () => { if (aim) sim.play.input.setAim(aim.p, typeof aim.ang === 'function' ? aim.ang() : aim.ang); };
  hold();
  sim.run(s, (S) => {
    hold();
    const I = S.play.ball.integrity();
    const n = S.world.athletes.filter((a) => a.ball).length + S.balls.filter((b) => !b.heldBy && !b.test).length;
    if ((!I.ok || n !== 1) && !bad) bad = { t: r3(S.play.now()), n, bad: I.bad, problems: I.problems.slice(0, 3) };
    return each ? each(S) : undefined;
  }, NO_STOP);
  return bad;
}
const holderName = (sim) => sim.play.holder()?.name ?? null;
const lastTransfer = (sim) => { const t = sim.play.ball.transfers.at(-1); return t ? { to: t.to?.name, how: t.how, teamChange: t.teamChange } : null; };
// the flight as it was released (captured on EV.BALL_RELEASE), and where the passer stood then
function onRelease(sim, p) {
  const got = { F: null, at: null, facing: null, t: null };
  const off = sim.layer.bus.on(EV.BALL_RELEASE, (e) => {
    if (e.who !== p || e.kind !== 'pass' || got.F) return;
    const F = sim.play.ball.flight();
    got.F = F; got.at = { x: p.pos.x, y: p.pos.y }; got.facing = p.facing; got.t = sim.play.now();
  });
  got.off = off;
  // (pass.throw sets the flight's own fields right after ball.release emits: read them when asked)
  Object.defineProperties(got, {
    T0: { get: () => (got.F?.T0 ? { ...got.F.T0 } : null) },
    mode: { get: () => got.F?.mode ?? null },
    to: { get: () => got.F?.to ?? null },
  });
  got.dir = () => (got.T0 ? ang(got.at, got.T0) : null);
  return got;
}

export const tests = {
  // scenario 10: nobody in the aim cone - the press releases the ball along the aim (a set aim, the mouse, a human's
  // held move direction, his facing), at the pass speed, never refused; the flight becomes a loose ball, never deleted
  async freeDirection() {
    const one = (how) => withSim(async (sim) => {
      // (no team-mate: since 2026-12-07 a human's pass always goes to a team-mate when he has one - humanAimsAtMate)
      const { you } = setup(sim, []);
      let want = Math.PI / 2, aim = null;
      if (how === 'set') aim = { p: you, ang: want };
      if (how === 'mouse') {
        const M = { x: you.pos.x - 12, y: you.pos.y + 16 };
        want = ang(you.pos, M);
        sim.play.input.setHuman(you, () => ({ mouse: { x: M.x, y: M.y, t: sim.play.now() } }));
      }
      if (how === 'move') { want = Math.PI; sim.play.input.setHuman(you, () => ({})); you.ctrl = ctrl(() => ({ dir: { x: -1, y: 0 } })); }
      if (how === 'facing') { sim.play.input.setHuman(you, () => ({})); }
      const bad0 = run(sim, 0.4, { aim });
      const fails = listen(sim, [EV.ACT_FAIL, EV.LOOSE]);
      const rel = onRelease(sim, you);
      const r = sim.play.input.press(you, ACT.PASS);
      let speed = 0;
      const bad1 = run(sim, 2.0, { aim, each: (S) => { const F = S.play.ball.flight(); if (F && F.steps > 1) speed = Math.max(speed, Math.hypot(F.ball.vx, F.ball.vy, F.ball.vz)); } });
      rel.off(); fails.off();
      if (how === 'facing') want = rel.facing;
      const fail = fails.find((e) => e.type === EV.ACT_FAIL && e.act === ACT.PASS);
      const loose = fails.find((e) => e.type === EV.LOOSE && ['free', 'ground', 'wall'].includes(e.why));
      const err = rel.dir() == null ? null : angErr(rel.dir(), want);
      const balls = sim.balls.filter((b) => !b.test && !b.heldBy).length + sim.world.athletes.filter((a) => a.ball).length;
      const ok = r.ok && !fail && rel.mode === 'free' && !rel.to && err != null && err < 0.03 && !!loose && balls === 1
        && Math.abs(speed - P('pass.speed')) < P('pass.speed') * 0.25 && !bad0 && !bad1;
      return { ok, press: r.ok, fail: fail?.reason ?? null, mode: rel.mode, err: r3(err), want: r3(want), speed: r3(speed), looseWhy: loose?.why ?? null, balls, bad: bad0 || bad1 };
    });
    const out = {};
    for (const how of ['set', 'mouse', 'move', 'facing']) out[how] = await one(how);
    return { ok: Object.values(out).every((x) => x.ok), ...out };
  },

  // scenario 11 / example D: a teammate outside the cone starts his run as the ball goes; it is thrown into the space
  // ahead of him (a free pass to a point) and he runs into it. Example B: a sprinter inside the cone gets an assisted
  // lead pass - thrown ahead of him, caught, the planned point corrected by no more than pass.correct.max.
  async leadRunner() {
    const intoSpace = await withSim(async (sim) => {
      const { you, R } = setup(sim, [{ name: 'R', x: CX + 5, y: CY - 24, brain: (p) => (p.ball ? null : { dir: { x: 0, y: 1 }, sprint: true }) }]);
      sim.until(() => R.pos.y >= CY - 7, 4);
      // the point on his line he reaches as the ball does (the windup + the flight at pass.speed)
      const v = R.vel.y;
      let P0 = { x: R.pos.x, y: R.pos.y };
      for (let i = 0; i < 4; i++) { const tau = P('pass.windup') + D2(you.pos, P0) / P('pass.speed'); P0 = { x: R.pos.x, y: R.pos.y + v * tau }; }
      const inCone = sim.play.pass.target(you, { aim: ang(you.pos, P0) });
      const off = r3(angErr(ang(you.pos, R.pos), ang(you.pos, P0)));
      const rel = onRelease(sim, you);
      const r = sim.play.input.press(you, ACT.PASS, { aim: { x: P0.x, y: P0.y } });
      const bad = run(sim, 2.0);
      rel.off();
      const tr = lastTransfer(sim);
      return { ok: r.ok && !inCone && off > P('pass.cone') && rel.mode === 'free' && holderName(sim) === 'R' && tr?.how === 'catch' && !bad,
        inCone: inCone?.name ?? null, offAim: off, cone: r3(P('pass.cone')), runner: r3(v), mode: rel.mode, holder: holderName(sim), transfer: tr, bad };
    });
    const assisted = (reverse) => withSim(async (sim) => {
      let rev = false;
      const { you, R } = setup(sim, [{ name: 'R', x: CX + 16, y: CY - 14, brain: () => ({ dir: { x: 0, y: rev ? -1 : 1 }, sprint: true }) }]);
      run(sim, 0.5);
      const aimAt = () => ang(you.pos, R.pos);
      const rel = onRelease(sim, you);
      const v0 = Math.hypot(R.vel.x, R.vel.y);
      const r = sim.play.input.press(you, ACT.PASS, { aim: aimAt() });
      let lead = null, maxCorr = 0;
      const bad = run(sim, 1.6, { aim: { p: you, ang: aimAt }, each: (S) => {
        const F = S.play.ball.flight();
        if (rel.F && lead == null) { lead = rel.T0 ? D2(rel.T0, { x: R.pos.x, y: R.pos.y }) : null; if (reverse) rev = true; }
        if (F && F === rel.F) maxCorr = Math.max(maxCorr, D2(F.T, F.T0));
      } });
      rel.off();
      return { press: r.ok, mode: rel.mode, to: rel.to?.name ?? null, runner: r3(v0), lead: r3(lead), maxCorr: r3(maxCorr), holder: holderName(sim), how: lastTransfer(sim)?.how ?? null, bad };
    });
    const ahead = await assisted(false), turned = await assisted(true);
    const cap = P('pass.correct.max') + 1e-6;
    const ok = intoSpace.ok && ahead.press && ahead.mode === 'assist' && ahead.to === 'R' && ahead.lead > 3 && ahead.holder === 'R' && ahead.how === 'catch' && ahead.maxCorr <= cap && !ahead.bad
      && turned.press && turned.mode === 'assist' && turned.maxCorr <= cap && !turned.bad;
    return { ok, intoSpace, ahead, turned, correctMax: P('pass.correct.max') };
  },

  // scenario 12: an interception is judged on the jump's active window: too early and too late miss, on time takes it.
  // Replayed in a second sim the result is identical (every observer agrees on the one new owner); two defenders
  // jumping the same lane: exactly one owner, one change of hands; a free pass is interceptable too
  async interception() {
    // O jumps `jumpAt` s after the pass press (negative: before it)
    const go = ({ jumpAt, two = false, free = false }) => withSim(async (sim) => {
      const people = [{ name: 'O', x: CX + 6, y: CY, team: 1 }];
      if (!free) people.push({ name: 'A', x: CX + 22, y: CY });
      if (two) people.push({ name: 'O2', x: CX + 1, y: CY, team: 1 });
      const got = setup(sim, people);
      const { you, O, O2 } = got;
      const ev = listen(sim, [EV.PASS_INTERCEPT, EV.TRANSFER]);
      const jump = () => { sim.play.input.press(O, ACT.JUMP); if (O2) sim.play.input.press(O2, ACT.JUMP); };
      let t = 0, pressed = false, jumped = false;
      const press = () => { pressed = true; return sim.play.input.press(you, ACT.PASS, { aim: 0 }); };
      if (jumpAt < 0) { jump(); jumped = true; sim.run(-jumpAt, null, NO_STOP); }
      const r = press();
      const bad = run(sim, 1.6, { each: () => { t += 1 / 60; if (!jumped && t >= jumpAt - 1e-9) { jump(); jumped = true; } } });
      ev.off();
      const ints = ev.filter((e) => e.type === EV.PASS_INTERCEPT);
      const gains = ev.filter((e) => e.type === EV.TRANSFER && e.who !== you);
      const tr = sim.play.ball.transfers.map((x) => `${x.to?.name}:${x.how}:${r3(x.t)}`);
      const b = sim.play.gameBall();
      return { press: r.ok, holder: holderName(sim), intercepts: ints.length, by: ints[0]?.who?.name ?? null, gains: gains.length, firstGain: gains[0] ? `${gains[0].who.name}:${gains[0].how}` : null, transfers: tr, ball: b ? [r3(b.x), r3(b.y), r3(b.z)] : null, bad };
    });
    const early = await go({ jumpAt: -0.5 }), late = await go({ jumpAt: 0.45 }), onTime = await go({ jumpAt: 0.05 }), replay = await go({ jumpAt: 0.05 });
    const two = await go({ jumpAt: 0.05, two: true }), free = await go({ jumpAt: 0.05, free: true });
    const same = JSON.stringify([onTime.holder, onTime.transfers, onTime.ball]) === JSON.stringify([replay.holder, replay.transfers, replay.ball]);
    const ok = early.holder === 'A' && early.intercepts === 0 && late.holder === 'A' && late.intercepts === 0
      && onTime.holder === 'O' && onTime.intercepts === 1 && onTime.firstGain === 'O:intercept' && onTime.gains === 1 && same
      && two.intercepts === 1 && two.gains === 1 && ['O', 'O2'].includes(two.holder) && free.holder === 'O' && free.firstGain === 'O:intercept'
      && [early, late, onTime, replay, two, free].every((x) => x.press && !x.bad);
    return { ok, window: [P('block.active.from'), P('block.active.to')], early, late, onTime, replaySame: same, two, free };
  },

  // §15.5: each category keeps its declared protections - a jumping defender takes ordinary and enhanced passes, not
  // resistOrdinaryIntercept and up; the special counters' table is unchanged; a free ordinary pass is as vulnerable as
  // an aimed one (nothing became universally unblockable or universally vulnerable)
  async protections() {
    const go = (category) => withSim(async (sim) => {
      const { you, A, O } = setup(sim, [{ name: 'A', x: CX + 22, y: CY }, { name: 'O', x: CX + 6, y: CY, team: 1 }]);
      sim.play.input.press(O, ACT.JUMP);
      const r = sim.play.pass.throw(you, { to: A, category });
      const F = sim.play.ball.flight();
      const prot = F ? [...F.protect].sort() : null;
      const bad = run(sim, 1.5);
      return { ok: r.ok, holder: holderName(sim), prot, bad };
    });
    const out = {};
    for (const c of Object.values(PASS_CAT)) out[c] = await go(c);
    const taken = (c) => out[c].holder === 'O';
    const declared = Object.entries(PASS_PROTECT).every(([c, list]) => JSON.stringify(out[c].prot) === JSON.stringify([...list].sort()));
    const fakeF = (c) => ({ category: c, protect: new Set(PASS_PROTECT[c]) });
    const counters = await withSim(async (sim) => Object.keys(PASS_COUNTERS).every((id) => Object.values(PASS_CAT).every((c) => sim.play.pass.counterAllowed(id, fakeF(c)) === PASS_COUNTERS[id][c])));
    const ok = taken('ordinary') && taken('enhanced') && !taken('resistOrdinaryIntercept') && !taken('protected') && !taken('cinematic') && !taken('uninterruptible')
      && declared && counters && Object.values(out).every((x) => x.ok && !x.bad);
    return { ok, declared, counters, ...Object.fromEntries(Object.entries(out).map(([c, x]) => [c, x.holder])) };
  },

  // scenario 13: a free pass at the side wall bounces back (restitution) and is anybody's - an opponent or the passer's
  // teammate recovers it ('wall'). A pass into the backboard is a contact: loose, never through the glass.
  async wallPass() {
    const Y1 = COURT.y + COURT.h;
    const go = (team) => withSim(async (sim) => {
      let chase = false;
      const { you, C } = setup(sim, [{ name: 'C', x: CX + 3, y: Y1 - 9, team, brain: (p, S) => { const b = S.play.gameBall(); return chase && b && !S.play.holder() ? toward(p, b) : null; } }], { x: CX, y: Y1 - 6 });
      you.ctrl = ctrl(() => (chase ? { dir: { x: -1, y: 0 }, sprint: true } : null));     // the passer runs off
      const ev = listen(sim, [EV.LOOSE]);
      const r = sim.play.input.press(you, ACT.PASS, { aim: Math.PI / 2 });
      let vyIn = null, vyOut = null;
      const bad = run(sim, 3.0, { each: (S) => {
        chase = true;
        const b = S.play.gameBall();
        if (b && !b.heldBy) { if (!ev.some((e) => e.why === 'wall')) vyIn = b.vy; else if (vyOut == null) vyOut = b.vy; }
      } });
      ev.off();
      const wall = ev.find((e) => e.why === 'wall');
      return { press: r.ok, wall: !!wall, vyIn: r3(vyIn), vyOut: r3(vyOut), holder: holderName(sim), transfer: lastTransfer(sim), bad };
    });
    const opp = await go(1), own = await go(0);
    const board = await withSim(async (sim) => {
      const h = sim.hoops[0];
      const { you } = setup(sim, [], { x: h.x + h.dir * 20, y: h.y + 2 });
      const ev = listen(sim, [EV.LOOSE]);
      const r = sim.play.pass.throw(you, { ordinary: true, aim: { x: h.boardX - h.dir * 4, y: h.y + 2.2 }, z: 12 });
      let behind = 0, vxAfter = null;
      const bad = run(sim, 1.2, { each: (S) => {
        const b = S.balls.find((x) => !x.test);
        if (b && !b.heldBy && Math.abs(b.y - h.y) < 3 && b.z > 9.5 && b.z < 13.5 && (b.x - h.boardX) * h.dir < -0.5) behind++;
        if (b && vxAfter == null && ev.some((e) => e.why === 'contact')) vxAfter = b.vx;
      } });
      ev.off();
      return { press: r.ok, why: ev.map((e) => e.why), behind, vxAfter: r3(vxAfter), dir: h.dir, bad };
    });
    const ok = [opp, own].every((x) => x.press && x.wall && x.vyIn > 0 && x.vyOut < 0 && x.transfer?.how === 'wall' && !x.bad)
      && opp.holder === 'C' && opp.transfer.teamChange && own.holder === 'C' && !own.transfer.teamChange
      && board.press && board.why[0] === 'contact' && board.behind === 0 && board.vxAfter * board.dir > 0 && !board.bad;
    return { ok, opp, own, board, rest: P('ball.wall.rest') };
  },

  // scenario 16: a pass pressed in the dribble's recovery starts at once (the burst's look is not a lock); pressed late
  // in the burst it is buffered and fires the moment the burst ends
  async dribbleIntoPass() {
    const go = (when) => withSim(async (sim) => {
      const { you, A } = setup(sim, [{ name: 'A', x: CX + 14, y: CY + 3 }]);
      const aim = { p: you, ang: () => ang(you.pos, A.pos) };
      run(sim, 0.1, { aim });
      const ev = listen(sim, [EV.ACT_PHASE, EV.ACT_START, EV.BALL_RELEASE, EV.ACT_BUFFER]);
      const d = sim.play.input.press(you, ACT.DRIBBLE, { dir: { x: 0, y: 1 } });
      let pr = null, pressT = null;
      const active = P('dribble.active');
      const bad = run(sim, 1.6, { aim, each: (S) => {
        if (pr) return;
        const act = ev.find((e) => e.type === EV.ACT_PHASE && e.who === you && e.act === ACT.DRIBBLE && e.phase === 'active');
        const rec = ev.find((e) => e.type === EV.ACT_PHASE && e.who === you && e.act === ACT.DRIBBLE && e.phase === 'recovery');
        if (when === 'recovery' && rec) { pressT = S.play.now(); pr = S.play.input.press(you, ACT.PASS); }
        if (when === 'late' && act && S.play.now() >= act.t + active - 0.08 - 1e-9) { pressT = S.play.now(); pr = S.play.input.press(you, ACT.PASS); }
      } });
      ev.off();
      const recT = ev.find((e) => e.type === EV.ACT_PHASE && e.who === you && e.act === ACT.DRIBBLE && e.phase === 'recovery')?.t;
      const st = ev.find((e) => e.type === EV.ACT_START && e.who === you && e.act === ACT.PASS)?.t;
      const relT = ev.find((e) => e.type === EV.BALL_RELEASE && e.who === you)?.t;
      return { dribble: d.ok, press: pr && { ok: pr.ok, buffered: !!pr.buffered }, wait: st != null && pressT != null ? r3(st - pressT) : null, startVsRecovery: st != null && recT != null ? r3(st - recT) : null,
        releaseAfterPress: relT != null && pressT != null ? r3(relT - pressT) : null, holder: holderName(sim), bad };
    });
    const now = await go('recovery'), late = await go('late');
    const w = P('pass.windup'), f = 1 / 60 + 1e-6;
    const ok = now.dribble && now.press?.ok && !now.press.buffered && now.wait <= 1e-6 && now.releaseAfterPress <= w + f && now.holder === 'A' && !now.bad
      && late.dribble && late.press?.buffered && Math.abs(late.startVsRecovery) <= f && late.wait <= 0.08 + f && late.releaseAfterPress <= 0.08 + w + 2 * f && late.holder === 'A' && !late.bad;
    return { ok, windup: w, recovery: P('dribble.recovery'), matrix: { active: P('matrix')['dribble.active.*'], recovery: P('matrix')['dribble.recovery.*'] }, now, late };
  },

  // §15.6: the touch pass never loses the ball to a failed target lookup - a lookup that throws or names someone who
  // can't take it falls back to the aim's highlight; with nobody, 'direction' redirects a human's ball along his aim
  // (a free pass) and keeps an AI's (Phantom still declares 'keep': switching it is the lead's call)
  async touchFallback() {
    const go = ({ tgt, fallback = 'keep', human = false, mate = true }) => withSim(async (sim) => {
      const people = [{ name: 'M', x: CX + 6, y: CY }, { name: 'O', x: CX - 30, y: CY - 20, team: 1 }];
      if (mate) people.push({ name: 'N', x: CX + 6, y: CY + 18 });
      const { you, M, N, O } = setup(sim, people);
      if (human) sim.play.input.setHuman(M, () => ({}));
      const fn = tgt === 'throws' ? () => { throw new Error('lookup failed (test)'); } : tgt === 'opponent' ? () => O : tgt === 'null' ? () => null : null;
      sim.play.pass.addTouchPass(M, { target: fn, fallback, category: PASS_CAT.ENHANCED, source: 't.touch' });
      const ev = listen(sim, [EV.TOUCH_PASS]);
      const aim = { p: M, ang: Math.PI / 2 };
      const rel = { F: null };
      const offR = sim.layer.bus.on(EV.BALL_RELEASE, (e) => { if (e.who === M && e.kind === 'pass' && !rel.F) { rel.F = sim.play.ball.flight(); rel.at = { ...M.pos }; } });
      const r = sim.play.pass.throw(you, { to: M });
      const bad = run(sim, 1.5, { aim });
      ev.off(); offR();
      const tp = ev[0];
      const dir = rel.F?.T0 ? ang(rel.at, rel.F.T0) : null;
      const b = sim.play.gameBall();
      return { thrown: r.ok, touch: tp && { ok: tp.ok, to: tp.to?.name ?? null, fallback: tp.fallback, lookupFailed: !!tp.lookupFailed, kept: !!tp.kept }, mode: rel.F?.mode ?? null, dirErr: dir == null ? null : r3(angErr(dir, Math.PI / 2)), holder: holderName(sim), ball: !!b, bad };
    });
    const throws = await go({ tgt: 'throws' }), opponent = await go({ tgt: 'opponent' });
    const humanFree = await go({ tgt: 'null', fallback: 'direction', human: true, mate: false });
    const aiKeeps = await go({ tgt: 'null', fallback: 'direction', human: false, mate: false });
    const ok = throws.touch?.ok && throws.touch.to === 'N' && throws.touch.lookupFailed && throws.holder === 'N'
      && opponent.touch?.ok && opponent.touch.to === 'N' && opponent.touch.lookupFailed && opponent.holder === 'N'
      && humanFree.touch?.ok && humanFree.touch.to === null && humanFree.touch.fallback === 'direction' && humanFree.mode === 'free' && humanFree.dirErr < 0.03 && humanFree.ball
      && aiKeeps.touch && !aiKeeps.touch.ok && aiKeeps.touch.kept && aiKeeps.touch.fallback === 'keep' && aiKeeps.holder === 'M'
      && [throws, opponent, humanFree, aiKeeps].every((x) => x.thrown && !x.bad);
    return { ok, throws, opponent, humanFree, aiKeeps, phantomFallback: FIRST.fallback };
  },

  // §14.8: nobody else on the court - a self-pass into space he chases and recovers; a wall pass he recovers off the wall
  async selfPassSolo() {
    const go = (aimAng, at) => withSim(async (sim) => {
      const you = sim.you;
      sim.play.engine.blink(you, at.x, at.y); you.facing = 0;
      sim.run(0.1, null, NO_STOP);
      let chase = false;
      you.ctrl = ctrl((p) => { const b = sim.play.gameBall(); return chase && b && !sim.play.holder() ? toward(p, sim.play.ball.flight()?.T || b) : null; });
      const athletes = sim.world.athletes.length;
      const r = sim.play.input.press(you, ACT.PASS, { aim: aimAng });
      let left = false;
      const bad = run(sim, 4.0, { each: (S) => { if (!you.ball) { left = true; chase = true; } if (left && you.ball) return false; } });
      return { athletes, press: r.ok, left, holder: holderName(sim), how: lastTransfer(sim)?.how ?? null, bad };
    });
    const space = await go(0, { x: CX - 20, y: CY }), wall = await go(Math.PI / 2, { x: CX, y: COURT.y + COURT.h - 8 });
    const ok = space.athletes === 1 && space.press && space.left && space.holder === 'You' && space.how === 'recover' && !space.bad
      && wall.press && wall.left && wall.holder === 'You' && wall.how === 'wall' && !wall.bad;
    return { ok, space, wall };
  },

  // §14.6: passing on the move - jogging forward, sideways and backward, the body keeps its speed through the windup,
  // the release and the recovery (no full stop for the animation), and the ball goes
  async passWhileMoving() {
    const go = (dir) => withSim(async (sim) => {
      const { you, A } = setup(sim, [{ name: 'A', x: CX + 20, y: CY }], { x: CX - 14, y: CY - 4 });
      you.ctrl = ctrl(() => ({ dir }));
      const aim = { p: you, ang: () => ang(you.pos, A.pos) };
      run(sim, 0.6, { aim });
      const v0 = Math.hypot(you.vel.x, you.vel.y);
      const rel = onRelease(sim, you);
      const r = sim.play.input.press(you, ACT.PASS);
      let vmin = Infinity, k = 0;
      const span = Math.round((P('pass.windup') + P('pass.recovery')) * 60);
      const bad = run(sim, 1.2, { aim, each: () => { if (k++ < span) vmin = Math.min(vmin, Math.hypot(you.vel.x, you.vel.y)); } });
      rel.off();
      return { press: r.ok, released: !!rel.F, v0: r3(v0), vmin: r3(vmin), keep: r3(vmin / Math.max(1e-6, v0)), bad };
    });
    const forward = await go({ x: 1, y: 0 }), sideways = await go({ x: 0, y: 1 }), backward = await go({ x: -1, y: 0 });
    const ok = [forward, sideways, backward].every((x) => x.press && x.released && x.v0 > 5 && x.keep >= 0.8 && !x.bad);
    return { ok, forward, sideways, backward, move: 'free' };
  },

  // §14.5: manual passing (pass.assist 0 for him, or a press with { manual: true }) - a teammate in the cone is not
  // snapped to: the ball goes exactly along the aim; with the assist back he is
  // the user's request (2026-12-07): a human's pass goes to the team-mate he aims at, however far off the old 25 deg
  // cone, never to the other team: a jumping defender in the lane can't take it (abilities still can)
  async humanAimsAtMate() {
    const go = (aim) => withSim(async (sim) => {
      const { you, A, B, O } = setup(sim, [{ name: 'A', x: CX - 10, y: CY + 20 }, { name: 'B', x: CX + 30, y: CY }, { name: 'O', x: CX + 4, y: CY, team: 1 }]);
      sim.play.input.setHuman(you, () => ({ down: new Set() }));
      sim.play.input.press(O, ACT.JUMP);
      const r = sim.play.input.press(you, ACT.PASS, { aim });
      const bad = run(sim, 2);
      sim.play.input.setHuman(you, null);
      return { press: r.ok, holder: holderName(sim), bad };
    });
    const up = await go(Math.PI / 2), ahead = await go(0), between = await go(1.0), back = await go(Math.PI);
    const ok = up.holder === 'A' && ahead.holder === 'B' && between.holder === 'A' && ['A', 'B'].includes(back.holder)
      && [up, ahead, between, back].every((x) => x.press && !x.bad);
    return { ok, up, ahead, between, back };
  },
  async manualPassing() {
    const go = (how) => withSim(async (sim) => {
      const { you, A } = setup(sim, [{ name: 'A', x: CX + 10, y: CY + 4.5 }]);         // ~12.7 deg off the aim: in the cone
      if (how === 'setting') sim.play.pass.setAssist(you, 0);
      const inCone = sim.play.pass.target(you, { aim: 0 })?.name ?? null;
      const rel = onRelease(sim, you);
      const r = sim.play.input.press(you, ACT.PASS, how === 'arg' ? { aim: 0, manual: true } : { aim: 0 });
      const bad = run(sim, 0.3);
      rel.off();
      return { inCone, press: r.ok, mode: rel.mode, to: rel.to?.name ?? null, dirErr: r3(angErr(rel.dir(), 0)), assist: sim.play.pass.assistOf(you), bad };
    });
    const setting = await go('setting'), arg = await go('arg'), assisted = await go('assisted');
    const ok = [setting, arg].every((x) => x.inCone === 'A' || x.inCone === null) && setting.assist === 0
      && [setting, arg].every((x) => x.press && x.mode === 'free' && x.to === null && x.dirErr < 0.01 && !x.bad)
      && assisted.inCone === 'A' && assisted.mode === 'assist' && assisted.to === 'A' && assisted.assist === P('pass.assist') && !assisted.bad;
    return { ok, setting, arg, assisted };
  },

  // the AI: a free pass thrown into open space is chased and recovered by the brains (either team); and AI-vs-AI 3v3
  // games throw no free passes (they name their receivers), with the ball's integrity every frame
  async aiAndFreePasses() {
    const chase = await withSim(async (sim) => {
      const { you } = setup(sim, [], { x: CX - 20, y: CY });
      const ai = createPlayAI(sim.play, { difficulty: 'normal', seed: 7 });
      try {
        const T = sim.add({ name: 'T', x: CX - 6, y: CY + 16 }); T.animeTeam = 0; ai.attach(T, { team: 0, slot: 1 });
        const O = sim.add({ name: 'O', x: CX - 6, y: CY - 16 }); O.animeTeam = 1; ai.attach(O, { team: 1, slot: 0 });
        sim.run(0.2, null, NO_STOP);
        const r = sim.play.input.press(you, ACT.PASS, { aim: 0 });
        let d0 = null, dMid = null, k = 0, PT = null;
        const bad = run(sim, 4.0, { each: (S) => {
          k++;
          PT = PT || S.play.ball.flight()?.T || null;
          const near = PT ? Math.min(D2(T.pos, PT), D2(O.pos, PT)) : null;
          if (k === 10) d0 = near;
          if (k === 40) dMid = near;
          if (S.play.holder() && S.play.holder() !== you) return false;
        } });
        return { press: r.ok, holder: holderName(sim), how: lastTransfer(sim)?.how ?? null, closing: d0 != null && dMid != null && dMid < d0, bad };
      } finally { ai.dispose(); }
    });
    const game = async (seed) => {
      const sim = await makeSim({ seed, mode: 'practice', you: { brain: 'idle' }, play: true });
      sim.you.ball = null; sim.world.remove(sim.you);
      const ai = createPlayAI(sim.play, { difficulty: 'normal', seed });
      try {
        sim.world.add(sim.you, null);
        const m = sim.play.match.start({ mode: '3v3', sim, brainFor: (a, info) => ai.brainFor(a, info) });
        sim.match = m;
        ai.attach(sim.you, { team: 0, slot: 0 });
        let passes = 0, free = 0, bad = 0;
        const flights = [];
        sim.layer.bus.on(EV.BALL_RELEASE, (e) => { if (e.kind !== 'pass') return; passes++; const F = sim.play.ball.flight(); if (F) flights.push(F); });
        sim.run(30, (s) => { const n = s.world.athletes.filter((a) => a.ball).length + s.balls.filter((b) => m.ownsBall(b) && !b.heldBy).length; if (n > 1) bad++; }, NO_STOP);
        free = flights.filter((F) => F.mode === 'free').length;
        return { seed, passes, free, modes: [...new Set(flights.map((F) => F.mode))], bad, twoHolders: sim.play.integrity.twoHolders, errors: sim.play.errors.length };
      } finally { ai.dispose(); sim.dispose(); }
    };
    const games = [await game(3), await game(11)];
    const ok = chase.press && ['T', 'O'].includes(chase.holder) && ['recover', 'catch', 'wall', 'intercept'].includes(chase.how) && chase.closing && !chase.bad
      && games.every((g) => g.free === 0 && g.bad === 0 && g.twoHolders === 0 && g.errors === 0) && games.reduce((a, g) => a + g.passes, 0) > 0;
    return { ok, chase, games };
  },
};

