// The ball authority (A6; directive 07 §7, §19, §5.3, §27 situation 10, §35 Match integrity; docs/anime/play-ball.md):
// one state derived from the world, every change of hands through transfer(), the refusals, the walls (bounce,
// anti-trap, the wall pass that either team can recover), loose-ball / rebound collection with height-aware reach,
// a made shot scored exactly once, and the integrity counters at zero through long AI games. Every test checks the
// integrity after every frame.
//   node tools/anime-test.mjs play-ball
import { makeSim } from './harness.js';
import { ACT, EV, BALL, REASON } from '../play/contracts.js';
import { legalTransition } from '../play/ball.js';
import { P, validate, entry, keys, EVIDENCE } from '../parity/index.js';
import { COURT } from '../../config.js';
import { BALL_R } from '../../hoop.js';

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
function setup(sim, people = [], at = { x: CX - 10, y: CY }) {
  const you = sim.you;
  you.animeTeam = 0;
  sim.play.engine.blink(you, at.x, at.y);
  const out = { you };
  for (const o of people) {
    const a = sim.add({ name: o.name, x: o.x, y: o.y, brain: o.brain || 'idle', facing: o.facing ?? Math.PI });
    a.animeTeam = o.team ?? 0;
    out[o.name] = a;
  }
  sim.run(0.1, null, NO_STOP);
  return out;
}
function run(sim, s, { aim = null, each = null } = {}, fps = 60) {
  let bad = null;
  if (aim) sim.play.input.setAim(aim.p, aim.ang);
  sim.run(s, (S) => {
    if (aim) S.play.input.setAim(aim.p, aim.ang);
    const I = S.play.ball.integrity();
    if (!I.ok && !bad) bad = { t: r3(S.play.now()), bad: I.bad, problems: I.problems.slice(0, 3) };
    return each ? each(S) : undefined;
  }, { ...NO_STOP, fps });
  return bad;
}
const holderName = (sim) => sim.play.holder()?.name ?? null;
const states = (sim, from = 0) => sim.play.ball.log.slice(from).map((x) => x.to).filter((s, i, a) => i === 0 || s !== a[i - 1]);
const free = (sim) => sim.play.engine.gameBalls().filter((b) => !b.heldBy);
// let the ball go from p's hands as a plain loose ball with velocity v, at height z (a fumble)
function fumble(sim, p, v, z = null) {
  const r = sim.play.ball.release(p, 'fumble', { vel: v });
  if (r.ok && z != null) r.ball.z = z;
  return r;
}

export const tests = {
  // the parity entries this module reads exist, with a valid evidence tag and a source unless provisional
  async parity() {
    const mine = [...keys('ball.'), ...keys('pass.')];
    const problems = validate().filter((x) => mine.some((k) => x.startsWith(k + ':')));
    const rows = mine.map((k) => { const e = entry(k); return { k, ev: e.ev }; });
    const okTags = rows.every((r) => EVIDENCE.includes(r.ev));
    const tally = {}; for (const r of rows) tally[r.ev] = (tally[r.ev] || 0) + 1;
    return { ok: problems.length === 0 && okTags && mine.length >= 30, keys: mine.length, tally, problems };
  },

  // the state transitions of part 2.2 through the API: held -> passFlight -> recovering -> held (a catch);
  // held -> blocked -> loose -> recovering -> held (a block knocks it loose; a collection); loose -> deflected;
  // the transition table refuses jumps it doesn't list
  async transitions() {
    return withSim(async (sim) => {
      const { you, A, O } = setup(sim, [{ name: 'A', x: CX + 15, y: CY }, { name: 'O', x: CX + 30, y: CY + 15, team: 1 }]);
      const n0 = sim.play.ball.log.length;
      run(sim, 0.1, { aim: { p: you, ang: 0 } });
      sim.play.input.press(you, ACT.PASS);
      let bad = run(sim, 0.9, { aim: { p: you, ang: 0 } });
      const afterPass = states(sim, n0), n1 = sim.play.ball.log.length;
      // a block on A: the ball pops loose, reads BLOCKED for ball.mark.show, then LOOSE; A collects it again
      const L = sim.play.ball.loose(A, { by: O, why: 'block', vel: { vx: 0, vy: 0, vz: 6 } });
      const blockedNow = sim.play.ball.state().state;
      bad = bad || run(sim, 1.5);
      const afterBlock = states(sim, n1), n2 = sim.play.ball.log.length;
      // a free ball deflected
      fumble(sim, A, { vx: 0, vy: 0, vz: 8 });
      sim.play.ball.deflect(null, { by: O, vel: { vx: 4, vy: 0, vz: 6 } });
      const deflectedNow = sim.play.ball.state().state;
      bad = bad || run(sim, 2.0);
      const afterDeflect = states(sim, n2);
      const table = { heldToScored: legalTransition(BALL.HELD, BALL.SCORED), passToShot: legalTransition(BALL.PASS_FLIGHT, BALL.SHOT_FLIGHT), looseToPass: legalTransition(BALL.LOOSE, BALL.PASS_FLIGHT), heldToPass: legalTransition(BALL.HELD, BALL.PASS_FLIGHT) };
      const hows = sim.play.ball.transfers.map((t) => `${t.how}:${t.to.name}`);
      const has = (list, seq) => { let i = 0; for (const s of list) if (s === seq[i]) i++; return i === seq.length; };
      const ok = L.ok && has(afterPass, [BALL.PASS_FLIGHT, BALL.RECOVERING, BALL.HELD]) && blockedNow === BALL.BLOCKED
        && has(afterBlock, [BALL.BLOCKED, BALL.LOOSE, BALL.RECOVERING, BALL.HELD]) && deflectedNow === BALL.DEFLECTED && has(afterDeflect, [BALL.DEFLECTED, BALL.RECOVERING, BALL.HELD])
        && !table.heldToScored && !table.passToShot && !table.looseToPass && table.heldToPass && hows[0] === 'catch:A' && sim.play.ball.counts.illegal === 0 && !bad;
      return { ok, afterPass, blockedNow, afterBlock, deflectedNow, afterDeflect, table, hows, bad };
    });
  },

  // refused, with nothing changed: a pass in flight to anyone but its resolved catcher; a live shot; a taker with
  // the ball; a down taker; a second change of hands in the same frame; a holder sub-state with no holder
  async refusesIllegal() {
    return withSim(async (sim) => {
      const { you, A, B, O } = setup(sim, [{ name: 'A', x: CX + 25, y: CY }, { name: 'B', x: CX - 25, y: CY + 10 }, { name: 'O', x: CX + 5, y: CY + 12, team: 1 }]);
      const out = {};
      // a pass in flight: B (not its receiver, not a resolver) can't be handed it
      run(sim, 0.1, { aim: { p: you, ang: 0 } });
      sim.play.pass.throw(you, { to: A });
      out.inFlight = sim.play.ball.transfer(null, B, 'collect').reason;
      out.stateKept = sim.play.ball.state().state;
      let bad = run(sim, 1.0);
      // A has it: a taker who holds a ball / a down taker / two changes of hands in one frame
      out.hasBall = sim.play.ball.transfer(A, A, 'steal').reason;
      Object.defineProperty(O, 'down', { value: true, configurable: true }); out.down = sim.play.ball.transfer(A, O, 'steal').reason; delete O.down;
      const first = sim.play.ball.transfer(A, O, 'steal');
      out.first = first.ok;
      out.second = sim.play.ball.transfer(O, A, 'steal').reason;
      bad = bad || run(sim, 0.2);
      // a live shot (unjudged, on its way up): nobody may be handed it
      const holder = sim.play.holder();
      const hoop = sim.hoops[0];
      const rel = sim.play.ball.release(holder, 'shot', { launch: { x: holder.pos.x, y: holder.pos.y, z: 7, vx: -10, vy: 0, vz: 22, w: { x: 0, y: 0, z: 0 }, rec: { hoop, pts: 2, dir: { x: -1, y: 0 } } } });
      out.shotState = sim.play.ball.state().state;
      out.liveShot = sim.play.ball.transfer(null, B, 'rebound').reason;
      // a holder sub-state while nobody holds it
      out.setNoHolder = sim.play.ball.set(BALL.EVASIVE).ok;
      bad = bad || run(sim, 3.0);
      const c = sim.play.ball.counts;
      const ok = out.inFlight === 'in flight' && out.stateKept === BALL.PASS_FLIGHT && out.hasBall === REASON.HAS_BALL && out.down === REASON.DOWN
        && out.first && out.second === 'contested' && rel.ok && out.shotState === BALL.SHOT_FLIGHT && out.liveShot === 'shot in flight'
        && out.setNoHolder === false && c.refusals >= 6 && c.illegal === 0 && !bad;
      return { ok, ...out, refusals: c.refusals, bad };
    });
  },

  // restarts (AnimeMatch's give): the ball into a player's hands in any phase - handed over from a holder, grabbed
  // if free, and the one ball put in his hands when the match has cleared them all; never a second ball
  async restart() {
    return withSim(async (sim) => {
      const { you, A } = setup(sim, [{ name: 'A', x: CX + 15, y: CY }]);
      const r1 = sim.play.ball.restart(A, { why: 'test' });
      let bad = run(sim, 0.3);
      const h1 = holderName(sim);
      fumble(sim, A, { vx: 0, vy: 0, vz: 0 }, 1);
      const r2 = sim.play.ball.restart(you, { why: 'test' });
      bad = bad || run(sim, 0.3);
      const h2 = holderName(sim);
      // the match clears the balls (as AnimeMatch.give does), then hands a new one
      you.ball = null; for (const b of free(sim)) sim.balls.splice(sim.balls.indexOf(b), 1);
      const r3 = sim.play.ball.restart(A, { why: 'test' });
      bad = bad || run(sim, 0.5);
      const n = sim.world.athletes.filter((a) => a.ball).length + free(sim).length;
      const hows = sim.play.ball.transfers.map((t) => t.how);
      const ok = r1.ok && h1 === 'A' && r2.ok && h2 === 'You' && r3.ok && holderName(sim) === 'A' && n === 1 && hows.filter((h) => h === 'restart').length === 3 && !bad;
      return { ok, h1, h2, h3: holderName(sim), balls: n, hows, bad };
    });
  },

  // the walls: a ball thrown at a sideline at speed comes back off it with restitution ball.wall.rest and never
  // passes it; an end wall too
  async wallBounce() {
    const go = (axis) => withSim(async (sim) => {
      const { you } = setup(sim, [], { x: CX - 20, y: CY - 10 });
      const W = sim.play.loose.walls();
      const ev = listen(sim, [EV.LOOSE]);
      const v = { vx: axis === 'x' ? 30 : 0, vy: axis === 'y' ? 30 : 0, vz: 2 };
      const r = fumble(sim, you, v, 5);
      const b = r.ball;
      // (from 7 ft short of the wall, well away from anybody)
      if (axis === 'y') { b.x = CX; b.y = W.y1 - 7; } else { b.x = W.x1 - 7; b.y = CY + 15; }       // (clear of the stanchion)
      let maxOut = -Infinity, before = 0, after = 0;
      const bad = run(sim, 1.2, { each: () => {
        const pos = axis === 'y' ? b.y : b.x, vel = axis === 'y' ? b.vy : b.vx, lim = axis === 'y' ? W.y1 : W.x1;
        maxOut = Math.max(maxOut, pos + BALL_R - lim);
        if (vel > 0 && !after) before = vel;
        if (vel < 0 && !after) after = -vel;
      } });
      ev.off();
      const wall = ev.find((e) => e.why === 'wall');
      return { wall: !!wall, hitSpeed: wall && r3(wall.speed), back: r3(after), ratio: wall ? r3(after / wall.speed) : null, maxOut: r3(maxOut), bad };
    });
    const y = await go('y'), x = await go('x'), e = P('ball.wall.rest');
    const okOne = (o) => o.wall && o.maxOut <= 1e-6 && Math.abs(o.ratio - e) < 0.06 && !o.bad;
    return { ok: okOne(y) && okOne(x), side: y, end: x, rest: e };
  },

  // a ball resting against a wall (a corner here) is nudged back into play after ball.wall.stuckT
  async antiTrap() {
    return withSim(async (sim) => {
      const { you } = setup(sim, [], { x: CX, y: CY });
      const W = sim.play.loose.walls();
      const r = fumble(sim, you, { vx: 0, vy: 0, vz: 0 });
      const b = r.ball;
      Object.assign(b, { x: W.x0 + BALL_R, y: W.y0 + BALL_R, z: BALL_R, vx: 0, vy: 0, vz: 0 });
      const ev = listen(sim, [EV.WALL_NUDGE]);
      let at = null;
      const t0 = sim.play.now();
      const bad = run(sim, P('ball.wall.stuckT') + 1.0, { each: (S) => { if (ev.length && at == null) at = S.play.now() - t0; } });
      ev.off();
      const edge = Math.min(b.x - W.x0, b.y - W.y0);
      return { ok: ev.length >= 1 && at != null && Math.abs(at - P('ball.wall.stuckT')) < 0.05 && edge > 1.5 && !bad, nudges: ev.length, at: at && r3(at), edge: r3(edge), bad };
    });
  },

  // the wall pass (§5.3, §27 situation 10): a SHOT aimed at the wall is judged a miss at the wall, and its bounce is
  // anybody's - here the thrower's opponent gets there first; in the second run the thrower does (both 'wall')
  async wallPassContested() {
    const go = (who) => withSim(async (sim) => {
      const { you, O } = setup(sim, [{ name: 'O', x: CX + 20, y: CY + 10, team: 1 }], { x: CX, y: COURT.y + COURT.h - 12 });
      const hoop = sim.hoops[0];
      const rec = { hoop, pts: 2, dir: { x: 0, y: 1 } };
      const r = sim.play.ball.release(you, 'shot', { launch: { x: you.pos.x, y: you.pos.y, z: 7, vx: 0, vy: 26, vz: 10, w: { x: 0, y: 0, z: 0 }, rec } });
      const ev = listen(sim, [EV.LOOSE]);
      // when it comes off the wall, the chaser is put beside where it lands
      let put = false, judgedAtWall = null;
      const bad = run(sim, 4.0, { each: (S) => {
        if (!put && ev.some((e) => e.why === 'wall')) {
          put = true; judgedAtWall = !!rec.judged && !rec.scored;
          const b = free(S)[0], chaser = who === 'opp' ? O : you;
          S.play.engine.blink(chaser, b.x, b.y - 2.5);
          S.play.engine.blink(who === 'opp' ? you : O, CX - 30, CY - 15);
        }
      } });
      ev.off();
      return { released: r.ok, judgedAtWall, holder: holderName(sim), how: sim.play.ball.transfers.at(-1)?.how, bad };
    });
    const opp = await go('opp'), own = await go('own');
    const ok = opp.released && opp.judgedAtWall && opp.holder === 'O' && opp.how === 'wall' && own.judgedAtWall && own.holder === 'You' && own.how === 'wall' && !opp.bad && !own.bad;
    return { ok, opp, own, contested: P('ball.wall.contested') };
  },

  // collection: a loose ball inside ball.collect.r is taken, one just outside is not; height-aware - a ball above a
  // standing player's reach top is not his, a jumping player reaches higher (the stub-safe reach volume)
  async collectRadius() {
    const R = P('ball.collect.r');
    const drop = (d) => withSim(async (sim) => {
      const { you, A } = setup(sim, [{ name: 'A', x: CX + 10, y: CY }]);
      const r = fumble(sim, you, { vx: 0, vy: 0, vz: 0 }, 6);
      Object.assign(r.ball, { x: A.pos.x + d, y: A.pos.y, vx: 0, vy: 0 });
      sim.play.engine.blink(you, CX - 30, CY - 15);
      const bad = run(sim, 1.5);
      return { holder: holderName(sim), how: sim.play.ball.transfers.at(-1)?.how ?? null, bad };
    });
    const inside = await drop(R - 0.5), outside = await drop(R + 1);
    const height = await withSim(async (sim) => {
      const { you, A } = setup(sim, [{ name: 'A', x: CX + 10, y: CY }]);
      const real = sim.play.block; sim.play.block = {};
      try {
        const r = fumble(sim, you, { vx: 0, vy: 0, vz: 0 });
        const b = r.ball; Object.assign(b, { x: A.pos.x + 1, y: A.pos.y });
        const top = sim.play.loose.reachTop(A);
        b.z = top + 1; const high = sim.play.loose.canCollect(A, b);
        b.z = top - 1; const low = sim.play.loose.canCollect(A, b);
        const z0 = A.z, g0 = A.grounded;
        A.z = 3; A.grounded = false;
        const jumpTop = sim.play.loose.reachTop(A);
        b.z = top + 2.5; const jumping = sim.play.loose.canCollect(A, b);
        A.z = z0; A.grounded = g0;
        return { top: r3(top), high, low, jumpTop: r3(jumpTop), jumping };
      } finally { sim.play.block = real; }
    });
    const ok = inside.holder === 'A' && inside.how === 'recover' && outside.holder === null && !inside.bad && !outside.bad
      && height.high === false && height.low === true && height.jumping === true && height.jumpTop > height.top;
    return { ok, radius: R, inside, outside, height };
  },

  // a made shot (the engine's hoop physics: rim, net, the judge) is scored exactly once; claimScore gives a scorer
  // the points once; the state goes shotFlight -> scored; the make is then a loose ball anyone collects
  async scoredOnce() {
    return withSim(async (sim) => {
      const hoop = sim.hoops[0];
      const { you } = setup(sim, [], { x: hoop.x + hoop.dir * 9, y: hoop.y + 1 });
      run(sim, 0.3);
      const ev = listen(sim, [EV.BALL_SCORE]);
      const n0 = sim.play.ball.log.length;
      const L = sim.play.engine.launchExact(you, hoop);
      let rec = null;
      const bad = run(sim, 4.0, { each: (S) => { const b = free(S)[0]; if (b?.shot) rec = b.shot; } });
      ev.off();
      const seq = states(sim, n0);
      const claim1 = sim.play.ball.claimScore(rec), claim2 = sim.play.ball.claimScore(rec);
      const ok = L.ok && rec?.scored === true && ev.length === 1 && sim.play.ball.counts.scores === 1 && sim.play.ball.counts.doubleScore === 0
        && seq.includes(BALL.SHOT_FLIGHT) && seq.includes(BALL.SCORED) && seq.indexOf(BALL.SHOT_FLIGHT) < seq.indexOf(BALL.SCORED) && claim1 && !claim2 && !bad;
      return { ok, launched: L.ok, made: rec?.scored, scoreEvents: ev.length, seq, claim1, claim2, bad };
    });
  },

  // a made ball collected in the SAME frame it scores still gets its EV.BALL_SCORE, exactly once: (a) taken inside the
  // very substep the rim scores it (the world's score callback); (b) taken by a stage at the next substep, inside the
  // same frame (20 fps: 6 substeps a frame) - the old per-frame scan never saw either ball
  async scoreCollectedSameFrame() {
    const go = (mode) => withSim(async (sim) => {
      const hoop = sim.hoops[0];
      const { you, A } = setup(sim, [{ name: 'A', x: hoop.x + hoop.dir * 2, y: hoop.y + 6 }], { x: hoop.x + hoop.dir * 9, y: hoop.y + 1 });
      run(sim, 0.3);
      const ev = listen(sim, [EV.BALL_SCORE]);
      let frame = 0, scoredFrame = null, takenFrame = null, took = null;
      const take = (b) => { if (took || !b?.scored) return; took = sim.play.ball.transfer(b, A, 'rebound'); if (took.ok) takenFrame = frame; };
      const cbs = sim.world.ballCallbacks(), prev = cbs.score;
      const stage = () => { for (const b of free(sim)) if (b.scored) take(b); };
      if (mode === 'rim') cbs.score = function (b, h) { const r = prev.call(this, b, h); scoredFrame = frame; take(b); return r; };
      else { cbs.score = function (b, h) { const r = prev.call(this, b, h); scoredFrame = frame; return r; }; sim.world.stages.push(stage); }
      try {
        const L = sim.play.engine.launchExact(you, hoop);
        const bad = run(sim, 4.0, { each: () => { frame++; } }, 20);
        ev.off();
        return { launched: L.ok, events: ev.length, src: ev[0]?.src ?? null, scores: sim.play.ball.counts.scores, doubles: sim.play.ball.counts.doubleScore, scoredFrame, takenFrame, holder: holderName(sim), bad };
      } finally { cbs.score = prev; const i = sim.world.stages.indexOf(stage); if (i >= 0) sim.world.stages.splice(i, 1); }
    });
    const rim = await go('rim'), stage = await go('stage');
    const one = (o) => o.launched && o.events === 1 && o.scores === 1 && o.doubles === 0 && o.holder === 'A' && o.scoredFrame != null && o.takenFrame === o.scoredFrame && !o.bad;
    return { ok: one(rim) && one(stage), rim, stage };
  },

  // long AI games: 1v1 on the anime court with the play layer, both sides the legacy AI through the bridge; the ball
  // keeps one state and at most one owner every frame (integrity counters all zero), no play errors, ball still in play
  async aiGameIntegrity() {
    const one = (seed) => withSim(async (sim) => {
      let frames = 0;
      const bad = run(sim, 60, { each: () => { frames++; } });
      const c = sim.play.ball.counts;
      return { seed, frames, bad, transfers: c.transfers, restarts: c.restarts, scores: c.scores, refusals: c.refusals, score: [sim.match?.score?.human, sim.match?.score?.ai], errors: sim.play.errors.map((e) => `${e.where}: ${e.error?.message || e.error}`).slice(0, 3) };
    }, { seed, mode: '1v1', you: { brain: 'ai' }, play: true });
    const runs = [await one(3), await one(11)];
    const ok = runs.every((r) => !r.bad && r.errors.length === 0 && r.frames === 3600 && r.transfers + r.restarts > 2);
    return { ok, runs };
  },

  // full 5v5 (A7's match; skipped while that mode is not built): 30 s of AI play, integrity zero every frame
  async fiveOnFiveIntegrity() {
    let sim;
    try { sim = await makeSim({ seed: 5, mode: '5v5', play: true }); } catch (e) { if (/not built/.test(String(e?.message))) return { ok: true, skipped: String(e.message) }; throw e; }
    try {
      const bad = run(sim, 30);
      const c = sim.play.ball.counts;
      const errors = sim.play.errors.map((e) => `${e.where}: ${e.error?.message || e.error}`).slice(0, 3);
      return { ok: !bad && errors.length === 0, athletes: sim.world.athletes.length, transfers: c.transfers, restarts: c.restarts, refusals: c.refusals, bad, errors };
    } finally { sim.dispose(); }
  },
};
