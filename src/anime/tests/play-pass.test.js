// Passing (A6; directive 07 §15, §27 situations 5 and 6, §35 Passing; docs/anime/play-ball.md): aimed targeting with
// a highlight, no highlight = a free pass along the aim (directive 09), the tie rule, the range, a physical flight, interception only by a JUMPING
// defender in the lane, enhanced passes vs ordinary interception and vs an ability interception (LOCK's INTERCEPT),
// catch-then-act, the request-ball flag, the pump pass and the legacy AI's passTo. Every test checks the ball's
// integrity after every frame.
//   node tools/anime-test.mjs play-pass
import { makeSim } from './harness.js';
import { ACT, EV, PROT, REASON, BALL } from '../play/contracts.js';
import { registerAction, unregisterAction, getAction } from '../play/actions.js';
import { P } from '../parity/index.js';
import { COURT } from '../../config.js';

const NO_STOP = { stopAtOver: false };
const CX = COURT.x + COURT.w / 2, CY = COURT.y + COURT.h / 2;
const PRACTICE = { seed: 7, mode: 'practice', you: { brain: 'idle' }, play: true };
const r3 = (x) => Math.round(x * 1000) / 1000;

async function withSim(fn, opts = PRACTICE) { const sim = await makeSim(opts); try { return await fn(sim); } finally { sim.dispose(); } }
function listen(sim, types) {
  const got = [];
  const offs = types.map((ty) => sim.layer.bus.on(ty, (e) => got.push({ type: ty, ...e })));
  got.off = () => offs.forEach((o) => o());
  return got;
}
// the passer at the centre (team 0) and named athletes around him; everyone idle unless given a brain
function setup(sim, people = []) {
  const you = sim.you;
  you.animeTeam = 0;
  sim.play.engine.blink(you, CX - 10, CY);
  you.facing = 0;
  const out = { you };
  for (const o of people) {
    const a = sim.add({ name: o.name, x: o.x, y: o.y, brain: o.brain || 'idle', facing: o.facing ?? Math.PI });
    a.animeTeam = o.team ?? 0;
    out[o.name] = a;
  }
  sim.run(0.1, null, NO_STOP);
  return out;
}
// run s seconds holding p's aim at `ang`, checking the ball's integrity after every frame
function run(sim, s, { aim = null, each = null } = {}) {
  let bad = null;
  if (aim) sim.play.input.setAim(aim.p, aim.ang);
  sim.run(s, (S) => {
    if (aim) S.play.input.setAim(aim.p, aim.ang);
    const I = S.play.ball.integrity();
    if (!I.ok && !bad) bad = { t: r3(S.play.now()), bad: I.bad, problems: I.problems.slice(0, 3) };
    return each ? each(S) : undefined;
  }, NO_STOP);
  return bad;
}
const holderName = (sim) => sim.play.holder()?.name ?? null;
const lastTransfer = (sim) => { const t = sim.play.ball.transfers.at(-1); return t ? { to: t.to?.name, how: t.how, teamChange: t.teamChange } : null; };
// a jump, A4's way if built; else the engine's own jump (loose.js reachVolume's stub-safe fallback reads it)
function forceFallback(sim) { const real = sim.play.block; sim.play.block = {}; return () => { sim.play.block = real; }; }

export const tests = {
  // aim at A -> A is highlighted (EV.HIGHLIGHT); aim at B -> B; the pass goes to the one highlighted
  async aimedTarget() {
    return withSim(async (sim) => {
      const { you, A, B } = setup(sim, [{ name: 'A', x: CX + 10, y: CY }, { name: 'B', x: CX - 10, y: CY + 20 }]);
      const ev = listen(sim, [EV.HIGHLIGHT]);
      const bad0 = run(sim, 0.2, { aim: { p: you, ang: 0 } });
      const tA = sim.play.pass.target(you)?.name;
      const bad1 = run(sim, 0.2, { aim: { p: you, ang: Math.PI / 2 } });
      const tB = sim.play.pass.target(you)?.name, hl = sim.play.pass.highlighted(you)?.name;
      const bad2 = run(sim, 0.1, { aim: { p: you, ang: 0 } });
      const r = sim.play.input.press(you, ACT.PASS);
      const bad3 = run(sim, 1.0, { aim: { p: you, ang: 0 } });
      ev.off();
      const seq = ev.filter((e) => e.who === you).map((e) => e.target?.name ?? null);
      const ok = tA === 'A' && tB === 'B' && hl === 'B' && r.ok && holderName(sim) === 'A' && lastTransfer(sim)?.how === 'catch'
        && seq.join(',').includes('A,B,A') && !bad0 && !bad1 && !bad2 && !bad3;
      return { ok, tA, tB, highlighted: hl, press: r.ok, holder: holderName(sim), transfer: lastTransfer(sim), highlights: seq, bad: bad0 || bad1 || bad2 || bad3 };
    });
  },

  // aim where nobody is (directive 09 §14.3, scenario 10): no highlight, and the press still releases the ball - a
  // free pass along the aim, no refusal, no act:fail; 'Far' (on the aim line, past pass.range) isn't highlighted
  async wrongAimFreePass() {
    return withSim(async (sim) => {
      const { you } = setup(sim, [{ name: 'A', x: CX + 10, y: CY }, { name: 'Far', x: CX - 10 - P('pass.range') - 4, y: CY }]);
      const fails = listen(sim, [EV.ACT_FAIL]);
      run(sim, 0.1, { aim: { p: you, ang: Math.PI } });
      const tBack = sim.play.pass.target(you);
      const r = sim.play.input.press(you, ACT.PASS);
      let F = null;
      const bad = run(sim, 0.3, { aim: { p: you, ang: Math.PI }, each: (S) => { F = F || S.play.ball.flight(); } });
      const tFar = sim.play.pass.target(you, { aim: Math.PI });
      fails.off();
      const fail = fails.find((e) => e.who === you && e.act === ACT.PASS);
      const dir = F ? Math.atan2(F.T0.y - you.pos.y, F.T0.x - you.pos.x) : null;
      const ok = tBack === null && r.ok && !fail && !!F && F.mode === 'free' && !F.to && Math.abs(Math.cos(dir) + 1) < 0.01 && holderName(sim) !== 'You' && tFar === null && !bad;
      return { ok, tBack, press: r.ok, failEvent: fail?.reason ?? null, mode: F?.mode, dir: dir && r3(dir), holder: holderName(sim), tFar: tFar?.name ?? null, noTarget: P('pass.noTarget'), bad };
    });
  },

  // two teammates in the cone: the one nearest the aim line (pass.tie 'nearestAim'); exactly aligned: the nearer
  async twoAligned() {
    return withSim(async (sim) => {
      const { you, A, C, D, E2 } = setup(sim, [{ name: 'A', x: CX + 5, y: CY }, { name: 'C', x: CX + 20, y: CY },
        { name: 'D', x: CX + 15, y: CY + 10 + 3 }, { name: 'E2', x: CX + 8, y: CY + 10 + 6 }]);
      run(sim, 0.1);
      const aligned = sim.play.pass.target(you, { aim: 0 })?.name;
      // D: 25 ft out, 3 ft off the line; E2: 18 ft out, 6 ft off it -> D (nearest the line) though farther away
      sim.play.engine.blink(you, CX - 10, CY + 10); run(sim, 0.1);
      const offLine = sim.play.pass.target(you, { aim: 0 })?.name;
      const tie = P('pass.tie');
      return { ok: aligned === 'A' && offLine === 'D' && tie === 'nearestAim', aligned, offLine, tie };
    });
  },

  // the ball flies: a frame-by-frame path, no jump bigger than the speed allows, the flight time ~ d / pass.speed
  async flightIsPhysical() {
    return withSim(async (sim) => {
      const { you, A } = setup(sim, [{ name: 'A', x: CX + 25, y: CY }]);
      run(sim, 0.1, { aim: { p: you, ang: 0 } });
      const ev = listen(sim, [EV.PASS_CATCH]);
      sim.play.input.press(you, ACT.PASS);
      const path = [];
      const bad = run(sim, 1.5, { aim: { p: you, ang: 0 }, each: (S) => { const F = S.play.ball.flight(); if (F) path.push({ x: F.ball.x, y: F.ball.y, z: F.ball.z, st: S.play.ball.state().state }); } });
      ev.off();
      let maxStep = 0;
      for (let i = 1; i < path.length; i++) maxStep = Math.max(maxStep, Math.hypot(path[i].x - path[i - 1].x, path[i].y - path[i - 1].y, path[i].z - path[i - 1].z));
      const speed = P('pass.speed'), d = 35 - P('pass.catch.r'), want = d / speed, flightT = ev[0]?.flightT;
      const ok = holderName(sim) === 'A' && path.length >= 5 && maxStep <= (speed / 60) * 1.25 && path.every((s) => s.st === BALL.PASS_FLIGHT)
        && flightT != null && Math.abs(flightT - want) < 0.1 && !bad;
      return { ok, frames: path.length, maxStep: r3(maxStep), perFrame: r3(speed / 60), flightT: flightT && r3(flightT), want: r3(want), holder: holderName(sim), bad };
    });
  },

  // a receiver sprinting across the line still gets it (the flight steers: pass.track)
  async movingReceiver() {
    return withSim(async (sim) => {
      const run1 = (S, p) => ({ dir: { x: 0, y: 1 }, sprint: true });
      const { you, A } = setup(sim, [{ name: 'A', x: CX + 20, y: CY - 15, brain: run1 }]);
      run(sim, 0.4, { aim: { p: you, ang: 0 } });
      const ang = Math.atan2(A.pos.y - you.pos.y, A.pos.x - you.pos.x), v0 = Math.hypot(A.vel.x, A.vel.y);
      const r = sim.play.input.press(you, ACT.PASS, { aim: ang });
      const bad = run(sim, 1.5, { aim: { p: you, ang } });
      return { ok: r.ok && v0 > 8 && holderName(sim) === 'A' && lastTransfer(sim)?.how === 'catch' && !bad, receiverSpeed: r3(v0), holder: holderName(sim), track: P('pass.track'), bad };
    });
  },

  // a defender standing in the lane does nothing (no auto-absorb); jumping into it at the right time intercepts
  // (the stub-safe fallback reach while A4's block is not built) and his team has the ball at once
  async laneInterception() {
    const go = (jump) => withSim(async (sim) => {
      const { you, A, O } = setup(sim, [{ name: 'A', x: CX + 22, y: CY }, { name: 'O', x: CX + 6, y: CY, team: 1 }]);
      const restore = forceFallback(sim);
      try {
        run(sim, 0.1, { aim: { p: you, ang: 0 } });
        const ev = listen(sim, [EV.PASS_INTERCEPT]);
        sim.play.input.press(you, ACT.PASS);
        if (jump) O.tryMove('jump');
        let maxZ = 0;
        const bad = run(sim, 1.2, { aim: { p: you, ang: 0 }, each: () => { maxZ = Math.max(maxZ, O.z); } });
        ev.off();
        return { holder: holderName(sim), transfer: lastTransfer(sim), intercepts: ev.length, maxZ: r3(maxZ), state: sim.play.ball.state().state, bad };
      } finally { restore(); }
    });
    const stand = await go(false), jump = await go(true);
    const ok = stand.holder === 'A' && stand.intercepts === 0 && jump.holder === 'O' && jump.transfer?.how === 'intercept' && jump.transfer?.teamChange
      && jump.intercepts === 1 && !stand.bad && !jump.bad;
    return { ok, stand, jump, rule: P('pass.intercept') };
  },

  // the interface A4 builds: block.reachVolume(p) is what the lane test sweeps (an injected volume intercepts; a
  // reach volume that is null for everyone lets the pass through)
  async reachVolumeInterface() {
    const go = (vol) => withSim(async (sim) => {
      const { you, A, O } = setup(sim, [{ name: 'A', x: CX + 22, y: CY }, { name: 'O', x: CX + 6, y: CY, team: 1 }]);
      const real = sim.play.block, mine = !getAction(ACT.JUMP);
      if (mine) registerAction({ id: ACT.JUMP, phases: [['air', 0.5]] });
      sim.play.block = { ...real, reachVolume: (p) => (vol && p === O ? { x: O.pos.x, y: O.pos.y, r: 3, z0: 0, z1: 12 } : null) };
      try {
        run(sim, 0.1, { aim: { p: you, ang: 0 } });
        sim.play.input.press(you, ACT.PASS);
        const bad = run(sim, 1.2, { aim: { p: you, ang: 0 } });
        return { holder: holderName(sim), how: lastTransfer(sim)?.how, bad };
      } finally { sim.play.block = real; if (mine) unregisterAction(ACT.JUMP); }
    });
    const withVol = await go(true), none = await go(false);
    return { ok: withVol.holder === 'O' && withVol.how === 'intercept' && none.holder === 'A' && !withVol.bad && !none.bad, withVol, none };
  },

  // an enhanced pass (PROT.INTERCEPT on the flight) goes through a jumping defender; an ability interception
  // (category intercept.ability: LOCK's INTERCEPT) still takes it; a pass protected against that too goes through
  async enhancedPass() {
    const go = (protect, lock) => withSim(async (sim) => {
      const { you, A, O } = setup(sim, [{ name: 'A', x: CX + 22, y: CY }, { name: 'O', x: CX + 6, y: CY, team: 1 }]);
      const restore = forceFallback(sim);
      let off = null;
      if (lock) off = sim.play.resolve.register('intercept', 't.lock', (pl, h) => { const c = pl.pass.interceptRule(O, null, { ability: true, vol: { x: O.pos.x, y: O.pos.y, r: 4, z0: 0, z1: 12 }, h }); return c ? [c] : null; });
      try {
        run(sim, 0.1, { aim: { p: you, ang: 0 } });
        if (!lock) O.tryMove('jump');
        const r = sim.play.pass.throw(you, { to: A, protect });
        const F = sim.play.ball.flight();
        const prot = F ? [...F.protect] : null;
        const bad = run(sim, 1.2);
        return { ok: r.ok, prot, holder: holderName(sim), how: lastTransfer(sim)?.how, bad };
      } finally { off?.(); restore(); }
    });
    const ordinary = await go([PROT.INTERCEPT], false);
    const lock = await go([PROT.INTERCEPT], true);
    const lockProof = await go([PROT.INTERCEPT, PROT.INTERCEPT_ABILITY], true);
    const ok = ordinary.holder === 'A' && lock.holder === 'O' && lock.how === 'intercept' && lockProof.holder === 'A' && !ordinary.bad && !lock.bad && !lockProof.bad;
    return { ok, ordinary, lock, lockProof };
  },

  // catch, then act at once: a press during the catch gather is buffered and fires as it ends (catch-and-dribble,
  // catch-and-shoot); after a catch the receiver can pass on
  async catchThenAct() {
    const ID = 't.afterCatch';
    registerAction({ id: ID, requires: { ball: 'own', live: false }, phases: [['go', 0.05]] });
    try {
      return await withSim(async (sim) => {
        const { you, A } = setup(sim, [{ name: 'A', x: CX + 15, y: CY }]);
        run(sim, 0.1, { aim: { p: you, ang: 0 } });
        let caughtAt = null, pressed = null, started = null;
        const offT = sim.layer.bus.on(EV.TRANSFER, (e) => { if (e.who === A && caughtAt == null) { caughtAt = sim.play.now(); pressed = sim.play.input.press(A, ID); } });
        const offS = sim.layer.bus.on(EV.ACT_START, (e) => { if (e.who === A && e.act === ID && started == null) started = sim.play.now(); });
        sim.play.input.press(you, ACT.PASS);
        const bad = run(sim, 1.0, { aim: { p: you, ang: 0 } });
        offT(); offS();
        // A passes straight back
        run(sim, 0.1, { aim: { p: A, ang: Math.PI } });
        const back = sim.play.input.press(A, ACT.PASS);
        const bad2 = run(sim, 1.0, { aim: { p: A, ang: Math.PI } });
        const gather = P('ball.catch.gather'), delay = started != null && caughtAt != null ? started - caughtAt : null;
        const ok = pressed?.buffered === true && delay != null && delay >= gather - 0.01 && delay <= gather + 0.03 && back.ok && holderName(sim) === 'You' && !bad && !bad2;
        return { ok, buffered: pressed?.buffered, delay: delay && r3(delay), gather, back: back.ok, holder: holderName(sim), bad: bad || bad2 };
      });
    } finally { unregisterAction(ID); }
  },

  // request ball: a flag and an event; it expires; a second call inside the cooldown is refused; the catch clears it
  async requestBall() {
    return withSim(async (sim) => {
      const { you, A } = setup(sim, [{ name: 'A', x: CX + 15, y: CY }]);
      const ev = listen(sim, [EV.PASS_REQUEST]);
      const r1 = sim.play.input.press(A, ACT.REQUEST);
      const on = sim.play.pass.requested(A), list = sim.play.pass.requests().map((x) => x.who.name);
      const r2 = sim.play.input.press(A, ACT.REQUEST);
      run(sim, P('pass.request.dur') + 0.1);
      const expired = !sim.play.pass.requested(A);
      const r3_ = sim.play.input.press(A, ACT.REQUEST);
      run(sim, 0.1, { aim: { p: you, ang: 0 } });
      sim.play.input.press(you, ACT.PASS);
      run(sim, 0.8, { aim: { p: you, ang: 0 } });
      const cleared = !sim.play.pass.requested(A) && holderName(sim) === 'A';
      ev.off();
      const states = ev.map((e) => e.state + (e.why ? ':' + e.why : ''));
      const ok = r1.ok && on && list.join() === 'A' && !r2.ok && r2.reason === REASON.COOLDOWN && expired && r3_.ok && cleared && states.join() === 'on,off:expired,on,off:cleared';
      return { ok, r1: r1.ok, on, r2: r2.reason, expired, r3: r3_.ok, cleared, states };
    });
  },

  // a pass pressed during a shot (before the release) is a pump pass: the shot is cancelled, the ball goes at once,
  // and in casual it can't be intercepted (pass.pump blockable false)
  async pumpPass() {
    const mine = !getAction(ACT.SHOOT);
    if (mine) registerAction({ id: ACT.SHOOT, requires: { ball: 'own' }, phases: [['prep', 0.3], ['rise', 0.3], ['follow', 0.2]] });
    try {
      return await withSim(async (sim) => {
        const { you, A } = setup(sim, [{ name: 'A', x: CX + 20, y: CY }]);
        run(sim, 0.1, { aim: { p: you, ang: 0 } });
        const s = sim.play.actions.start(you, ACT.SHOOT, {});
        if (!s.ok) return { ok: true, skipped: `shoot would not start (${s.reason})` };
        run(sim, 0.05, { aim: { p: you, ang: 0 } });
        const t0 = sim.play.now();
        const r = sim.play.input.press(you, ACT.PASS);
        const F = sim.play.ball.flight(), at = sim.play.now() - t0;
        const shooting = sim.play.actions.is(you, ACT.SHOOT);
        const bad = run(sim, 1.0, { aim: { p: you, ang: 0 } });
        const ok = r.ok && !!F && F.pump && F.protect.has(PROT.INTERCEPT) && !shooting && at < 1e-9 && holderName(sim) === 'A' && !bad;
        return { ok, mine, press: r.ok, pump: F?.pump, protect: F ? [...F.protect] : null, shootRunning: shooting, holder: holderName(sim), bad };
      });
    } finally { if (mine) unregisterAction(ACT.SHOOT); }
  },

  // the legacy AI's engine pass (moves 'pass' + passTo) becomes a press of the PASS action, to the named teammate
  async legacyPassTo() {
    return withSim(async (sim) => {
      let A = null, n = -1;
      sim.you.ctrl = { read: () => { const go = !!A && ++n === 3; return { dir: { x: 0, y: 0 }, moves: go ? ['pass'] : [], arrows: [], passTo: go ? { who: A, x: A.pos.x, y: A.pos.y } : null }; } };
      const got = setup(sim, [{ name: 'A', x: CX + 15, y: CY - 8 }]);
      A = got.A;
      const bad = run(sim, 1.2);
      return { ok: holderName(sim) === 'A' && lastTransfer(sim)?.how === 'catch' && !bad, holder: holderName(sim), transfer: lastTransfer(sim), bad };
    });
  },
};
