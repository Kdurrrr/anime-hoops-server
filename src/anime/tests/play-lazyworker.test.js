// LAZY WORKER on the play layer (request 13 s.16; docs/anime/lazyworker.md): Trap (a loose ball in the air near the rim
// he attacks, and their pass round the arc: the lunge, the trap, the quick shot; refused with the ball and with nothing
// flying), Catch Me (the step back, the side dribble, the shot worth 3), Cook (the seeded coin: the burger makes his
// next jump shot from deep, once; the fries make him faster), I'll Be In The Next Game (a ball in the air to his hand,
// the toss worth 2 - twice, then no more), the Awakening only with the ball, a determinism hash and the no-leak checks.
// Every sim test watches the ball's integrity.
import { makeSim } from './harness.js';
import { EV, ACT } from '../play/contracts.js';
import { rimOf } from '../play/shoot.js';
import { ScriptedController } from '../../control/scripted.js';
import { P } from '../parity/index.js';
import { TRAP, CATCH, COOK, NEXT } from '../styles/lazyworker/config.js';

await import('../styles/lazyworker/index.js');

const NO_STOP = { stopAtOver: false };
const r3 = (x) => (x == null ? x : Math.round(x * 1000) / 1000);
const D2 = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);

function listen(sim, types) {
  const got = [];
  const offs = types.map((ty) => sim.layer.bus.on(ty, (e) => got.push({ type: ty, t: sim.play.now(), ...e })));
  got.off = () => offs.forEach((o) => o());
  return got;
}
function guard(sim) {
  const G = { frames: 0, twoHolders: 0, balls: 0, bad: null };
  sim.hooks.frame.push(() => {
    G.frames++;
    const holders = sim.world.athletes.filter((a) => a.ball);
    if (holders.length > 1) G.twoHolders++;
    if (holders.length + sim.balls.filter((b) => !b.heldBy && !b.test).length > 1) G.balls++;
    const I = sim.play.ball.integrity();
    if (!I.ok && !G.bad) G.bad = { t: r3(sim.world.time), problems: I.problems.slice(0, 3) };
  });
  G.ok = () => G.twoHolders === 0 && G.balls === 0 && !G.bad && sim.play.integrity.twoHolders === 0;
  G.brief = () => ({ frames: G.frames, twoHolders: G.twoHolders, extraBalls: G.balls, bad: G.bad });
  return G;
}
const place = (sim, p, x, y, face = 0) => { sim.layer.engine.blink(p, x, y, { anywhere: true, stop: true, face }); p.vel.x = p.vel.y = 0; p.facing = p.bodyFacing = face; };
// a practice court with the play layer: you (LAZY WORKER, team 0) and the listed athletes, in feet from the hoop you
// attack: { d (out from the baseline), s (sideways) }
async function court({ seed = 7, ball = false, at = { d: 25, s: 0 }, others = [] } = {}, fn) {
  const sim = await makeSim({ seed, mode: 'practice', play: true, you: { style: 'lazyworker', ball, brain: 'idle' } });
  try {
    const p = sim.you; p.animeTeam = 0;
    const L = sim.layer, E = L.engine, h = E.attackHoop(p), pl = sim.play;
    const pos = (o) => ({ x: h.x + h.dir * o.d, y: h.y + (o.s || 0) });
    const out = { sim, p, L, E, h, pl, pos };
    for (const o of others) {
      const a = sim.add({ name: o.name, x: pos(o).x, y: pos(o).y, brain: o.brain || 'idle', ball: !!o.ball, facing: 0, style: o.style });
      a.animeTeam = o.team ?? 0; out[o.name] = a;
    }
    sim.run(0.1, null, NO_STOP);
    const toward = (a, b) => Math.atan2(b.y - a.y, b.x - a.x);
    place(sim, p, pos(at).x, pos(at).y, at.face ?? toward(pos(at), h));
    for (const o of others) place(sim, out[o.name], pos(o).x, pos(o).y, o.face ?? toward(pos(o), pos(at)));
    sim.run(0.05, null, NO_STOP);
    out.G = guard(sim);
    return await fn(out);
  } finally { sim.dispose(); }
}
// a full-court team game (2v2) with every other athlete standing still (a real match: the special scoring needs one)
async function team({ seed = 5, ball = true, at = { d: 15, s: 0 }, mode = '2v2' } = {}, fn) {
  const sim = await makeSim({ seed, mode, play: true, you: { style: 'lazyworker', brain: 'idle' } });
  try {
    const m = sim.match, pl = sim.play, L = sim.layer, E = L.engine, p = sim.you;
    sim.until(() => m.state === 'live', 8);
    for (const a of sim.world.athletes) if (a !== p) a.ctrl = new ScriptedController(() => ({}));
    if (p.anime?.style?.id !== 'lazyworker') L.equip(p, 'lazyworker');
    const h = E.attackHoop(p), c = rimOf(h), mid = (sim.world.hoops[0].x + sim.world.hoops[1].x) / 2;
    const pos = (o) => ({ x: h.x + h.dir * o.d, y: c.y + (o.s || 0) });
    const others = sim.world.athletes.filter((a) => a !== p);
    if (ball) pl.ball.restart(p, { why: 'test' });
    place(sim, p, pos(at).x, pos(at).y, Math.atan2(c.y - pos(at).y, c.x - pos(at).x));
    others.forEach((a, i) => place(sim, a, mid + h.dir * (10 + i * 6) * (i % 2 ? 1 : -1), c.y + (i % 2 ? 18 : -18), 0));
    sim.run(0.1, null, NO_STOP);
    const out = { sim, m, pl, L, E, p, h, c, mid, others, pos, G: guard(sim) };
    out.team = m.teamOf(p);
    out.mates = others.filter((a) => m.teamOf(a) === out.team);
    out.opps = others.filter((a) => m.teamOf(a) !== out.team);
    out.score = () => m.score[out.team];
    out.awaken = () => { L.meters.add(p, 'awaken', 1); const r = L.activate(p, 'awaken'); sim.run(3.4, null, NO_STOP); return r; };
    out.holder = () => pl.holder();
    out.usOf = (q) => (q.anime?.statuses || []).filter((x) => String(x.id).startsWith('lazyworker.') || String(x.source || '').startsWith('lazyworker.')).map((x) => x.id);
    return await fn(out);
  } finally { sim.dispose(); }
}
const stages = (ev, type) => ev.filter((e) => e.type === type).map((e) => e.stage);
const cdOf = (L, p, slot) => L.state(p).slots[slot].cd;

// an opponent's ball knocked up into the air at { d, s } (feet from the rim he attacks): loose, rising
function tossUp(o, d, s, vz = 14, me = null) {
  const q = o.opps[0], at = o.pos({ d, s });
  const away = o.pos({ d: 45, s: -18 }); place(o.sim, o.p, away.x, away.y, 0);
  place(o.sim, q, at.x, at.y, 0);
  o.pl.ball.restart(q, { why: 'test' }); o.sim.run(0.1, null, NO_STOP);
  const r = o.pl.ball.release(q, 'fumble', { vel: { vx: 0, vy: 0, vz } });
  // (headless: a held ball is not carried by a drawn hand - put the free ball where his hands are)
  const b = o.pl.ball.state().ball; if (b && !b.heldBy) { b.x = at.x; b.y = at.y; b.z = 4; b.vx = 0; b.vy = 0; b.vz = vz; }
  const far = o.pos({ d: 40, s: 18 }); place(o.sim, q, far.x, far.y, 0);
  o.sim.run(0.1, null, NO_STOP);
  if (me) { const m = o.pos(me); place(o.sim, o.p, m.x, m.y, 0); }
  return r;
}
// awaken (with the ball), then let it go up into the air in front of him
function awakenThenToss(o) {
  if (!o.p.ball) { o.pl.ball.restart(o.p, { why: 'test' }); o.sim.run(0.05, null, NO_STOP); }
  return o.awaken();
}

export const tests = {
  // ---------------------------------------------------------------- C off ball: TRAP
  async trapLoose() {
    return team({ ball: false, at: { d: 8, s: -2 } }, async (o) => {
      const { sim, p, L, G } = o;
      const s0 = o.score();
      const t = tossUp(o, 15, 2, 14, { d: 8, s: -2 });
      sim.run(0.1, null, NO_STOP);
      const ev = listen(sim, ['lazyworker:trap']);
      const r = L.activate(p, 'a1');
      sim.run(4, null, NO_STOP);
      ev.off();
      const st = stages(ev, 'lazyworker:trap');
      const ok = t.ok && r.ok && ['pounce', 'trap', 'shot'].every((x) => st.includes(x)) && o.score() - s0 >= 2 && cdOf(L, p, 'a1') > 60 && G.ok();
      return { ok, r: r.ok || r.reason, st, pts: o.score() - s0, guard: G.brief() };
    });
  },
  async trapPass() {
    return team({ ball: false, at: { d: 25, s: 4 } }, async (o) => {
      const { sim, p, L, pl, G } = o;
      const [q1, q2] = o.opps, a = o.pos({ d: 25, s: -10 }), b = o.pos({ d: 25, s: 16 });
      place(sim, q1, a.x, a.y, 0); place(sim, q2, b.x, b.y, 0);
      pl.ball.restart(q1, { why: 'test' }); sim.run(0.1, null, NO_STOP);
      const pass = pl.pass.throw(q1, { to: q2 });
      sim.run(0.12, null, NO_STOP);
      const ev = listen(sim, ['lazyworker:trap', EV.PASS_INTERCEPT]);
      const r = L.activate(p, 'a1');
      sim.run(0.6, null, NO_STOP);
      const holder = pl.holder();
      sim.run(3, null, NO_STOP);
      ev.off();
      const st = stages(ev, 'lazyworker:trap');
      const ok = !!pass?.ok && r.ok && st.includes('trap') && holder === p && ev.some((e) => e.type === EV.PASS_INTERCEPT && e.who === p) && G.ok();
      return { ok, pass: pass?.ok ?? pass, r: r.ok || r.reason, st, holder: holder?.name ?? null, guard: G.brief() };
    });
  },
  async trapRefusals() {
    const withBall = await court({ ball: true, at: { d: 20, s: 0 } }, async (o) => { const r = o.L.activate(o.p, 'a1'); return r.ok ? 'ok' : r.reason; });
    const nothing = await court({ ball: false, at: { d: 20, s: 0 } }, async (o) => { const r = o.L.activate(o.p, 'a1', { noWindow: true }); /* request 14: else a window */ return r.ok ? 'ok' : r.reason; });
    return { ok: withBall === TRAP.toastBall && nothing === TRAP.toastAir, withBall, nothing };
  },
  // ---------------------------------------------------------------- V on ball: CATCH ME
  async catchMeScores3() {
    return team({ ball: true, at: { d: 22, s: 4 } }, async (o) => {
      const { sim, p, L, G, c } = o;
      const s0 = o.score(), d0 = D2(p.pos, c);
      const ev = listen(sim, ['lazyworker:catchMe']);
      const r = L.activate(p, 'a2');
      let dShot = null;
      sim.run(4, () => { if (dShot == null && ev.some((e) => e.stage === 'spin')) dShot = D2(p.pos, c); }, NO_STOP);
      ev.off();
      const st = stages(ev, 'lazyworker:catchMe');
      const ok = r.ok && ['antic', 'back', 'side', 'spin', 'score'].every((x) => st.includes(x)) && dShot > d0 + 1.5 && o.score() - s0 === 3 && G.ok();
      return { ok, r: r.ok || r.reason, st, d: [r3(d0), r3(dShot)], pts: o.score() - s0, guard: G.brief() };
    });
  },
  async catchMeRefusals() {
    const close = await court({ ball: true, at: { d: 12, s: 0 } }, async (o) => { const r = o.L.activate(o.p, 'a2'); return r.ok ? 'ok' : r.reason; });
    const far = await court({ ball: true, at: { d: 35, s: 0 } }, async (o) => { const r = o.L.activate(o.p, 'a2'); return r.ok ? 'ok' : r.reason; });
    return { ok: close === CATCH.toast && far === CATCH.toast, close, far };
  },
  // ---------------------------------------------------------------- the Awakening needs the ball
  async awakenNeedsBall() {
    const without = await team({ ball: false, at: { d: 30, s: 0 } }, async (o) => { o.pl.ball.restart(o.mates[0], { why: 'test' }); o.sim.run(0.05, null, NO_STOP); o.L.meters.add(o.p, 'awaken', 1); const r = o.L.activate(o.p, 'awaken'); return r.ok ? 'ok' : r.reason; });
    const withBall = await team({ ball: true, at: { d: 30, s: 0 } }, async (o) => o.awaken().ok === true);
    return { ok: without !== 'ok' && withBall === true, without, withBall };
  },
  // ---------------------------------------------------------------- awakened C: COOK - the coin is seeded; both sides
  async cookBurgerAndFries() {
    const run = (seed) => team({ seed, ball: true, at: { d: 34, s: 0 } }, async (o) => {
      const { sim, p, L, pl } = o;
      awakenThenToss(o);
      pl.ball.restart(o.mates[0], { why: 'test' }); sim.run(0.1, null, NO_STOP);
      const ev = listen(sim, ['lazyworker:cook']);
      const run0 = P('move.run', p);
      const r = L.activate(p, 'a1'); sim.run(1.0, null, NO_STOP);
      const food = ev.find((e) => e.stage === 'burger' || e.stage === 'fries')?.stage ?? null;
      const out = { seed, r: r.ok || r.reason, food };
      if (food === 'fries') { out.run = r3(P('move.run', p) / run0); }
      else if (food === 'burger') {
        // his next jump shot, from deep: in; the burger is used up by it
        const s0 = o.score();
        pl.ball.restart(p, { why: 'test' }); sim.run(0.1, null, NO_STOP);
        const c = o.c; pl.shoot.begin(p, { aim: { x: c.x, y: c.y }, hold: true, dir: { x: 0, y: 0 } });
        sim.run(4, null, NO_STOP);
        out.pts = o.score() - s0; out.left = o.usOf(p).filter((x) => x === 'lazyworker.burger').length;
        out.eat = ev.some((e) => e.stage === 'eat');
      }
      ev.off();
      out.again = L.activate(p, 'a1').reason ?? 'ok';
      return out;
    });
    const got = {};
    for (const seed of [5, 6, 7, 8, 9, 10, 11, 12]) { const r = await run(seed); if (r.food && !got[r.food]) got[r.food] = r; if (got.burger && got.fries) break; }
    const B = got.burger, F = got.fries;
    const ok = !!B && !!F && B.r === true && B.pts === 3 && B.left === 0 && B.eat && F.r === true && r3(F.run) === r3(COOK.friesRun) && B.again !== 'ok' && F.again !== 'ok';
    return { ok, burger: B, fries: F };
  },
  async cookRefusedWithBall() {
    return team({ ball: true, at: { d: 30, s: 0 } }, async (o) => { o.awaken(); if (!o.p.ball) o.pl.ball.restart(o.p, { why: 'test' }); o.sim.run(0.05, null, NO_STOP); const r = o.L.activate(o.p, 'a1'); return { ok: !r.ok && r.reason === COOK.toastBall, r: r.reason }; });
  },
  // ---------------------------------------------------------------- awakened B: I'LL BE IN THE NEXT GAME (2, twice)
  async nextGameTwice() {
    return team({ ball: true, at: { d: 24, s: 3 } }, async (o) => {
      const { sim, p, L, pl, G } = o;
      awakenThenToss(o);
      const one = async () => {
        const s0 = o.score();
        if (!p.ball) { pl.ball.restart(p, { why: 'test' }); sim.run(0.05, null, NO_STOP); }
        pl.ball.release(p, 'toss', { vel: { vx: 0, vy: 0, vz: 13 } });
        { const b = pl.ball.state().ball, c = o.c, l = D2(c, p.pos); if (b && !b.heldBy) { b.x = p.pos.x + (c.x - p.pos.x) / l * 5; b.y = p.pos.y + (c.y - p.pos.y) / l * 5; b.z = 5; b.vx = 0; b.vy = 0; b.vz = 13; } }
        sim.run(0.1, null, NO_STOP);
        const ev = listen(sim, ['lazyworker:nextGame']);
        const r = L.activate(p, 'a3');
        sim.run(4, null, NO_STOP);
        ev.off();
        sim.until(() => o.m.state === 'live', 6);
        const at = o.pos({ d: 24, s: 3 }); place(sim, p, at.x, at.y, 0);
        if (!p.ball) pl.ball.restart(p, { why: 'test' });
        sim.run(NEXT.cooldown + 0.3, null, NO_STOP);
        return { r: r.ok || r.reason, st: stages(ev, 'lazyworker:nextGame'), pts: o.score() - s0 };
      };
      const a = await one(), b = await one(), c = await one();
      const ok = a.r === true && a.pts === NEXT.pts && ['call', 'catch', 'toss', 'score'].every((x) => a.st.includes(x)) && b.r === true && b.pts === NEXT.pts && c.r !== true && G.ok();
      return { ok, a, b, c, guard: G.brief() };
    });
  },
  async nextGameRefusals() {
    return team({ ball: true, at: { d: 24, s: 0 } }, async (o) => {
      const { p, L, pl, sim } = o;
      awakenThenToss(o);
      if (!p.ball) { pl.ball.restart(p, { why: 'test' }); sim.run(0.05, null, NO_STOP); }
      const withBall = L.activate(p, 'a3').reason;
      pl.ball.restart(o.mates[0], { why: 'test' }); sim.run(0.1, null, NO_STOP);
      const noAir = L.activate(p, 'a3').reason;
      return { ok: withBall === NEXT.toastBall && noAir === NEXT.toastAir, withBall, noAir };
    });
  },
  async determinism() {
    const runOnce = () => team({ seed: 21, ball: true, at: { d: 22, s: 3 } }, async (o) => {
      const { sim, p, L } = o;
      const ev = listen(sim, ['lazyworker:catchMe', 'lazyworker:trap', 'lazyworker:cook']);
      const trace = [];
      let f = 0;
      const tr = () => { if (f++ % 6 === 0) trace.push([r3(p.pos.x), r3(p.pos.y), r3(p.z), o.holder()?.name ?? null]); };
      L.activate(p, 'a2'); sim.run(3.5, tr, NO_STOP);
      sim.until(() => o.m.state === 'live', 6);
      tossUp(o, 15, 2, 14, { d: 8, s: -2 }); sim.run(0.1, tr, NO_STOP);
      L.activate(p, 'a1'); sim.run(3, tr, NO_STOP);
      ev.off();
      const s = JSON.stringify({ trace, ev: ev.map((e) => [e.type, e.stage ?? null, r3(e.t)]) });
      let hsh = 2166136261; for (let i = 0; i < s.length; i++) { hsh ^= s.charCodeAt(i); hsh = Math.imul(hsh, 16777619) >>> 0; }
      return { hsh, n: trace.length, events: ev.length };
    });
    const a = await runOnce(), b = await runOnce();
    return { ok: a.hsh === b.hsh && a.n > 30 && a.events > 5, a, b };
  },
  // nothing outlives its owner: the burger / fries, a reservation; the Style leaving takes it all
  async noLeaks() {
    return team({ ball: true, at: { d: 24, s: 0 } }, async (o) => {
      const { sim, p, L, pl } = o;
      const all = () => sim.world.athletes.flatMap((a) => o.usOf(a).map((id) => `${a.name}:${id}`));
      const out = {};
      awakenThenToss(o);
      pl.ball.restart(o.mates[0], { why: 'test' }); sim.run(0.1, null, NO_STOP);
      const cr = L.activate(p, 'a1'); sim.run(1, null, NO_STOP);
      out.cook = cr.ok || cr.reason; out.mid = all().length;
      L.cleanupSource(p, 'leave'); L.unequip(p); sim.run(0.1, null, NO_STOP);
      out.leave = { statuses: all(), runs: (p.anime?.runs || []).filter((r) => !r.done).length, R: pl.reserve.list().length };
      L.equip(p, 'lazyworker'); sim.run(0.1, null, NO_STOP);
      pl.emit(EV.MATCH + 'results', { who: null }); sim.run(0.1, null, NO_STOP);
      out.end = { statuses: all(), R: pl.reserve.list().length };
      const ok = out.cook === true && out.mid >= 1 && out.leave.statuses.length === 0 && out.leave.runs === 0 && out.leave.R === 0 && out.end.statuses.length === 0;
      return { ok, ...out };
    });
  },
};
void ACT;
