// REFEREE on the play layer (request 13 s.14; docs/anime/referee.md): Book Dunk (the dribble in, the book, the shared
// dunk for its ordinary 2; refused off the arc band), Foul (a real defensive volume of FOUL.r: an opponent's shot or
// pass from inside it is stopped - a loose ball - and the field ends; from outside it nothing happens), Bench (the
// sit, the dash, the stun round him), You Ladies Alright? (past the defenders under one reservation, the dunk worth 3;
// with one defender too; refused past half court), the 3-Step Shot (three dribbles, the shot worth 3; refused too
// close and on his own half), Technical (the seeded 1 in 3 call: the move called off before anything is spent and
// disabled for 5 s; his cooldowns x0.9; faster near the enemy handler), the Awakening only without the ball, freedom,
// a determinism hash and the no-leak checks. Every sim test watches the ball's integrity.
import { makeSim } from './harness.js';
import { EV } from '../play/contracts.js';
import { rimOf } from '../play/shoot.js';
import { ScriptedController } from '../../control/scripted.js';
import { P } from '../parity/index.js';
import { BOOK, FOUL, BENCH, LADIES, STEP3, TECH } from '../styles/referee/config.js';

const R = await import('../styles/referee/index.js');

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
// a practice court with the play layer: you (REFEREE unless style says otherwise, team 0) and the listed athletes, in feet
// from the hoop you attack: { d (out from the baseline), s (sideways) }
async function court({ seed = 7, ball = false, at = { d: 25, s: 0 }, others = [], style = 'referee' } = {}, fn) {
  const sim = await makeSim({ seed, mode: 'practice', play: true, you: { style, ball, brain: 'idle' } });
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
    out.holder = () => pl.holder()?.name ?? null;
    out.awaken = () => { L.meters.add(p, 'awaken', 1); return L.activate(p, 'awaken'); };
    out.refStatuses = (q = p) => (q.anime?.statuses || []).filter((s) => String(s.id).startsWith('referee.') || String(s.source || '').startsWith('referee.')).map((s) => s.id);
    return await fn(out);
  } finally { sim.dispose(); }
}
// a full-court team game (2v2) with every other athlete standing still (a real match: the special scoring needs one).
// `at` = { d, s }: feet out from the rim REFEREE attacks, sideways; `ball`: he gets the ball
async function team({ seed = 5, ball = true, at = { d: 15, s: 0 }, mode = '2v2' } = {}, fn) {
  const sim = await makeSim({ seed, mode, play: true, you: { style: 'referee', brain: 'idle' } });
  try {
    const m = sim.match, pl = sim.play, L = sim.layer, E = L.engine, p = sim.you;
    sim.until(() => m.state === 'live', 8);
    for (const a of sim.world.athletes) if (a !== p) a.ctrl = new ScriptedController(() => ({}));
    if (p.anime?.style?.id !== 'referee') L.equip(p, 'referee');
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
    out.refStatusesOf = (q) => (q.anime?.statuses || []).filter((x) => String(x.id).startsWith('referee.') || String(x.source || '').startsWith('referee.')).map((x) => x.id);
    return await fn(out);
  } finally { sim.dispose(); }
}
const stages = (ev, type) => ev.filter((e) => e.type === type).map((e) => e.stage);
const cdOf = (L, p, slot) => L.state(p).slots[slot].cd;

const stunnedBy = (q, src) => (q.anime?.statuses || []).some((x) => x.cat === 'stun' && x.source === src);

const shoot = (o) => { const c = rimOf(o.h); return o.pl.shoot.begin(o.p, { aim: { x: c.x, y: c.y }, hold: true, dir: { x: 0, y: 0 } }); };

// an opponent's shot at the rim REFEREE attacks (practice: both sides shoot at the same hoop)
const shootQ = (o, q) => { const c = rimOf(o.h); return o.pl.shoot.begin(q, { aim: { x: c.x, y: c.y }, hold: true, dir: { x: 0, y: 0 } }); };
// awaken without the ball, then the ball to him (the Awakening needs his hands free)
const awakenThenBall = (o) => { if (o.p.ball) { o.pl.ball.restart(o.mates[0] || o.opps[0], { why: 'test' }); o.sim.run(0.05, null, NO_STOP); } const a = o.awaken(); o.pl.ball.restart(o.p, { why: 'test' }); o.sim.run(0.2, null, NO_STOP); return a; };

export const tests = {
  // ---------------------------------------------------------------- C on ball: BOOK DUNK
  // from the arc band: the quick dribble in, the book on the floor, the takeoff and the shared dunk at the rim
  async bookDunk() {
    return court({ ball: true, at: { d: 25, s: 2 } }, async (o) => {
      const { sim, p, L, h, G } = o;
      const ev = listen(sim, ['referee:bookDunk']);
      const r = L.activate(p, 'a1');
      let minD = Infinity;
      sim.run(3.5, () => { minD = Math.min(minD, D2(p.pos, rimOf(h))); }, NO_STOP);
      ev.off();
      const st = stages(ev, 'referee:bookDunk'), book = ev.find((e) => e.stage === 'book');
      const ok = r.ok && ['drib', 'book', 'takeoff', 'rim'].every((x) => st.includes(x)) && !!book?.book && book.life === BOOK.bookLife && minD < 6 && cdOf(L, p, 'a1') > 55 && G.ok();
      return { ok, r: r.ok || r.reason, st, minD: r3(minD), guard: G.brief() };
    });
  },
  async bookDunkRefusals() {
    const close = await court({ ball: true, at: { d: 12, s: 0 } }, async (o) => { const r = o.L.activate(o.p, 'a1'); return r.ok ? 'ok' : r.reason; });
    const far = await court({ ball: true, at: { d: 36, s: 0 } }, async (o) => { const r = o.L.activate(o.p, 'a1'); return r.ok ? 'ok' : r.reason; });
    return { ok: close === BOOK.toast && far === BOOK.toast, close, far };
  },

  // ---------------------------------------------------------------- C off ball: FOUL
  // the sphere is a real volume of FOUL.r: an opponent shooting from inside it is stopped (a block: the ball loose, no
  // possession awarded) and the field ends; the same shot from outside it is not touched
  async foulStopsShotInside() {
    const run = (s) => court({ at: { d: 22, s: 0 }, others: [{ name: 'Q', d: 18, s, team: 1, ball: true }] }, async (o) => {
      const { sim, p, L, Q, G } = o;
      const ev = listen(sim, ['referee:foul', EV.BLOCK]);
      const r = L.activate(p, 'a1');
      sim.run(0.2, null, NO_STOP);
      const dist = r3(D2(p.pos, Q.pos));
      const sh = shootQ(o, Q);
      sim.run(1.2, null, NO_STOP);
      ev.off();
      const stop = ev.find((e) => e.type === 'referee:foul' && e.stage === 'stop'), off = ev.find((e) => e.type === 'referee:foul' && e.stage === 'off');
      const blocked = ev.some((e) => e.type === EV.BLOCK && e.who === p && e.source === 'referee.foul');
      return { dist, r: r.ok || r.reason, shot: !!(sh.ok || sh.buffered), stop: stop?.what ?? null, blocked, offAt: off ? r3(off.t - ev[0].t) : null, on: ev.find((e) => e.stage === 'on')?.toast ?? null, G: G.ok() };
    });
    const inside = await run(0), outside = await run(FOUL.r + 3);
    const ok = inside.r === true && inside.shot && inside.dist < FOUL.r && inside.blocked && inside.stop === 'shot' && inside.offAt != null && inside.offAt < FOUL.dur - 0.5 && inside.on === FOUL.toastOn && inside.G
      && outside.r === true && outside.shot && outside.dist > FOUL.r && !outside.blocked && outside.stop === null && outside.G;
    return { ok, inside, outside };
  },
  // a pass thrown from inside the sphere is stopped too (it drops at the passer); with the ball he can't raise it
  async foulStopsPass() {
    const withBall = await court({ ball: true, at: { d: 22, s: 0 } }, async (o) => { const r = o.L.activate(o.p, 'a2'); void r; o.sim.run(1.2, null, NO_STOP); const id = o.L.abilities.stateOf(o.p, { id: 'referee.foul' }); void id; return o.p.ball ? 'held' : 'none'; });
    return court({ at: { d: 22, s: 0 }, others: [{ name: 'Q', d: 18, s: 0, team: 1, ball: true }, { name: 'Q2', d: 30, s: 16, team: 1 }] }, async (o) => {
      const { sim, p, L, pl, Q, Q2, G } = o;
      const ev = listen(sim, ['referee:foul', EV.PASS_CATCH]);
      const r = L.activate(p, 'a1');
      sim.run(0.2, null, NO_STOP);
      const t = pl.pass.throw(Q, { to: Q2 });
      sim.run(1.5, null, NO_STOP);
      ev.off();
      const stop = ev.find((e) => e.type === 'referee:foul' && e.stage === 'stop');
      const caught = ev.some((e) => e.type === EV.PASS_CATCH && e.who === Q2);
      const ok = r.ok && !!t.ok && stop?.what === 'pass' && !caught && stages(ev, 'referee:foul').includes('off') && withBall === 'held' && G.ok();
      return { ok, r: r.ok || r.reason, thrown: t.ok || t.reason, stop: stop?.what ?? null, caught, withBall, guard: G.brief() };
    });
  },

  // ---------------------------------------------------------------- V: BENCH
  // the bench, the drop onto it, the dash off it (about BENCH.len) and everyone within BENCH.stunR of where he plants is
  // stunned; a defender further away is not
  async benchStuns() {
    return court({ ball: true, at: { d: 25, s: 0 }, others: [{ name: 'A', d: 22, s: 3, team: 1 }, { name: 'B', d: 27, s: 4, team: 1 }, { name: 'C', d: 25, s: -16, team: 1 }] }, async (o) => {
      const { sim, p, L, A, B, C, G } = o;
      const p0 = { x: p.pos.x, y: p.pos.y };
      const ev = listen(sim, ['referee:bench']);
      const r = L.activate(p, 'a2', { dir: { x: 0, y: 1 } });
      const hit = new Set();
      sim.run(0.9, () => { for (const q of [A, B, C]) if (stunnedBy(q, 'referee.bench')) hit.add(q.name); }, NO_STOP);
      ev.off();
      const st = stages(ev, 'referee:bench'), moved = r3(D2(p0, p.pos)), bench = ev.find((e) => e.stage === 'sit')?.bench;
      const ok = r.ok && st.join() === 'sit,dash,stun' && !!bench && hit.has('A') && hit.has('B') && !hit.has('C') && moved > BENCH.len * 0.7 && moved < BENCH.len * 1.3 && !!p.ball && cdOf(L, p, 'a2') > 50 && G.ok();
      return { ok, r: r.ok || r.reason, st, hit: [...hit], moved, guard: G.brief() };
    });
  },

  // ---------------------------------------------------------------- awakened C: YOU LADIES ALRIGHT?
  // 2v2: past both defenders (reserved, beaten, staggered), the dunk worth 3 through the score transaction; once
  async ladiesScores3() {
    return team({ ball: false, at: { d: 34, s: 0 } }, async (o) => {
      const { sim, p, L, pl, pos, G } = o;
      const aw = awakenThenBall(o);
      const [q1, q2] = o.opps, a1 = pos({ d: 26, s: 2 }), a2 = pos({ d: 15, s: -2 });
      place(sim, q1, a1.x, a1.y, 0); place(sim, q2, a2.x, a2.y, 0);
      place(sim, p, pos({ d: 34, s: 0 }).x, pos({ d: 34, s: 0 }).y, Math.atan2(o.c.y - p.pos.y, o.c.x - p.pos.x));
      sim.run(0.05, null, NO_STOP);
      const s0 = o.score();
      const ev = listen(sim, ['referee:youLadiesAlright']);
      const r = L.activate(p, 'a1');
      sim.run(0.4, null, NO_STOP);
      const midR = pl.reserve.list().length;
      const hit = new Set();
      sim.run(6, () => { for (const q of [q1, q2]) if (stunnedBy(q, 'referee.youLadiesAlright')) hit.add(q.name); }, NO_STOP);
      ev.off();
      const st = stages(ev, 'referee:youLadiesAlright'), look = ev.find((e) => e.stage === 'look');
      const want = ['look', 'pass', 'cut', 'gather', 'takeoff', 'rim', 'score'];
      const ok = aw.ok && r.ok && want.every((x) => st.includes(x)) && look?.victims?.length === 2 && midR === 1 && hit.size === 2 && o.score() - s0 === LADIES.pts
        && L.abilities.usesLeft(p, 'referee.youLadiesAlright') === 0 && pl.reserve.list().length === 0 && G.ok();
      return { ok, aw: aw.ok || aw.reason, r: r.ok || r.reason, st, beaten: look?.victims?.length, midR, hit: [...hit], pts: o.score() - s0, guard: G.brief() };
    });
  },
  // a small game: ONE defender is enough (no 3v3 needed); past half court it is refused
  async ladiesOneDefenderAndFar() {
    const one = await court({ at: { d: 30, s: 0 }, others: [{ name: 'Q', d: 20, s: 1, team: 1 }] }, async (o) => {
      const { sim, p, L, pl, Q, G } = o;
      const aw = o.awaken(); sim.run(3.4, null, NO_STOP);
      pl.ball.restart(p, { why: 'test' }); sim.run(0.1, null, NO_STOP);
      place(sim, p, o.pos({ d: 30, s: 0 }).x, o.pos({ d: 30, s: 0 }).y, Math.atan2(rimOf(o.h).y - p.pos.y, rimOf(o.h).x - p.pos.x));
      sim.run(0.05, null, NO_STOP);
      const ev = listen(sim, ['referee:youLadiesAlright']);
      const r = L.activate(p, 'a1');
      let stun = false;
      sim.run(5, () => { if (stunnedBy(Q, 'referee.youLadiesAlright')) stun = true; }, NO_STOP);
      ev.off();
      const st = stages(ev, 'referee:youLadiesAlright');
      return { aw: aw.ok || aw.reason, r: r.ok || r.reason, st, beaten: ev.find((e) => e.stage === 'look')?.victims?.length, stun, G: G.ok() };
    });
    const far = await team({ ball: false, at: { d: 60, s: 0 } }, async (o) => { awakenThenBall(o); place(o.sim, o.p, o.pos({ d: 60, s: 0 }).x, o.pos({ d: 60, s: 0 }).y, 0); const r = o.L.activate(o.p, 'a1'); return r.ok ? 'ok' : r.reason; });
    const ok = one.aw === true && one.r === true && one.beaten === 1 && one.stun && ['look', 'pass', 'cut', 'gather', 'takeoff', 'rim'].every((x) => one.st.includes(x)) && one.G && far === LADIES.toastFar;
    return { ok, one, far };
  },

  // ---------------------------------------------------------------- awakened B: 3-STEP SHOT
  // three dribbles (forward, across, back) and the shot: worth 3 through the score transaction wherever he is; once
  async step3Scores3() {
    return team({ ball: false, at: { d: 20, s: 3 } }, async (o) => {
      const { sim, p, L, pl, pos, G } = o;
      const aw = awakenThenBall(o);
      place(sim, p, pos({ d: 20, s: 3 }).x, pos({ d: 20, s: 3 }).y, Math.atan2(o.c.y - p.pos.y, o.c.x - p.pos.x));
      sim.run(0.05, null, NO_STOP);
      const s0 = o.score();
      const ev = listen(sim, ['referee:threeStepShot']);
      const r = L.activate(p, 'a3');
      sim.run(6, null, NO_STOP);
      ev.off();
      const st = stages(ev, 'referee:threeStepShot');
      const ok = aw.ok && r.ok && st.filter((x) => x === 'step').length === 3 && ['shot', 'release', 'score'].every((x) => st.includes(x)) && o.score() - s0 === STEP3.pts
        && L.abilities.usesLeft(p, 'referee.threeStepShot') === 0 && pl.reserve.list().length === 0 && G.ok();
      return { ok, aw: aw.ok || aw.reason, r: r.ok || r.reason, st, pts: o.score() - s0, guard: G.brief() };
    });
  },
  async step3Refusals() {
    const close = await team({ ball: false, at: { d: 10, s: 0 } }, async (o) => { awakenThenBall(o); place(o.sim, o.p, o.pos({ d: 10, s: 0 }).x, o.pos({ d: 10, s: 0 }).y, 0); const r = o.L.activate(o.p, 'a3'); return r.ok ? 'ok' : r.reason; });
    const own = await team({ ball: false, at: { d: 60, s: 0 } }, async (o) => { awakenThenBall(o); place(o.sim, o.p, o.pos({ d: 60, s: 0 }).x, o.pos({ d: 60, s: 0 }).y, 0); const r = o.L.activate(o.p, 'a3'); return r.ok ? 'ok' : r.reason; });
    return { ok: close === STEP3.toastClose && own === STEP3.toastSide, close, own };
  },

  // ---------------------------------------------------------------- G: the Awakening only without the ball
  async awakenNoBall() {
    const held = await court({ ball: true, at: { d: 25, s: 0 } }, async (o) => { const r = o.awaken(); return r.ok ? 'ok' : r.reason; });
    const free = await court({ at: { d: 25, s: 0 } }, async (o) => { const r = o.awaken(); return r.ok ? 'ok' : r.reason; });
    return { ok: held !== 'ok' && free === 'ok', held, free };
  },

  // ---------------------------------------------------------------- T: Zone TECHNICAL
  // an opponent in range who starts a move: ONE seeded roll on his own stream; a call = the run called off before its
  // enter hooks, nothing spent (no cooldown), that move disabled for TECH.disable; otherwise the move goes through.
  // Over seeds both happen. An opponent out of range is never called.
  async technicalCall() {
    const rows = [];
    for (let seed = 1; seed <= 12; seed++) {
      rows.push(await court({ seed, at: { d: 30, s: 0 }, others: [{ name: 'Q', d: 26, s: 0, team: 1, style: 'joker', ball: true }] }, async (o) => {
        const { sim, p, L, Q, G } = o;
        L.meters.add(p, 'zone', 1); const z = L.activate(p, 'zone'); sim.run(0.1, null, NO_STOP);
        const ev = listen(sim, ['referee:technical']);
        const rq = L.activate(Q, 'a2'); sim.run(0.05, null, NO_STOP);
        ev.off();
        const call = ev.find((e) => e.stage === 'call');
        const cd = r3(L.abilities.stateOf(Q, { id: 'joker.laughBreaker' }).cd);
        const again = call ? L.activate(Q, 'a2') : null;
        return { seed, z: z.ok, rq: rq.ok || rq.reason, call: !!call, toast: call?.toast ?? null, cd, again: again ? (again.ok ? 'ok' : again.reason) : null, G: G.ok() };
      }));
    }
    const far = await court({ seed: 3, at: { d: 30, s: 0 }, others: [{ name: 'Q', d: 30, s: TECH.r + 6, team: 1, style: 'joker', ball: true }] }, async (o) => {
      const { sim, p, L, Q } = o;
      L.meters.add(p, 'zone', 1); L.activate(p, 'zone'); sim.run(0.1, null, NO_STOP);
      let calls = 0; const off = L.bus.on('referee:technical', (e) => { if (e.stage === 'call') calls++; });
      for (let i = 0; i < 6; i++) { L.abilities.resetAllCooldowns(Q); if (!Q.ball) o.pl.ball.restart(Q, { why: 'test' }); L.activate(Q, 'a2'); sim.run(1.2, null, NO_STOP); }
      off();
      return calls;
    });
    const called = rows.filter((x) => x.call), passed = rows.filter((x) => !x.call);
    const ok = rows.every((x) => x.z && x.G) && called.length > 0 && passed.length > 0
      && called.every((x) => x.rq === 'cancelled' && x.cd === 0 && x.again !== 'ok' && /disabled for 5 seconds/.test(x.toast))
      && passed.every((x) => x.rq === true && x.cd > 50) && far === 0;
    return { ok, called: called.length, passed: passed.length, far, sample: rows.slice(0, 4), bad: rows.filter((x) => (x.call ? x.rq !== 'cancelled' || x.cd !== 0 : x.rq !== true)).slice(0, 2) };
  },
  // his own cooldowns x0.9 while it stands; faster on defence within TECH.defR of the enemy handler, not further away
  async technicalSelf() {
    const cd = await court({ ball: true, at: { d: 25, s: 0 } }, async (o) => {
      const { sim, p, L } = o;
      L.meters.add(p, 'zone', 1); L.activate(p, 'zone'); sim.run(0.1, null, NO_STOP);
      const r = L.activate(p, 'a2'); sim.run(0.05, null, NO_STOP);
      return { r: r.ok || r.reason, cdMax: r3(L.abilities.stateOf(p, { id: 'referee.bench' }).cdMax) };
    });
    const def = await court({ at: { d: 25, s: 0 }, others: [{ name: 'Q', d: 20, s: 0, team: 1, ball: true }] }, async (o) => {
      const { sim, p, L, Q } = o;
      const run0 = P('move.run', p);
      L.meters.add(p, 'zone', 1); L.activate(p, 'zone'); sim.run(0.1, null, NO_STOP);
      const near = r3(P('move.run', p) / run0);
      place(sim, Q, o.pos({ d: 20, s: TECH.defR + 6 }).x, o.pos({ d: 20, s: TECH.defR + 6 }).y, 0); sim.run(0.1, null, NO_STOP);
      const away = r3(P('move.run', p) / run0);
      return { near, away };
    });
    const ok = cd.r === true && cd.cdMax === r3(BENCH.cooldown * TECH.cdMul) && def.near === TECH.defSpeed && def.away === 1;
    return { ok, cd, def };
  },

  // ---------------------------------------------------------------- freedom
  // the moves need no target: Book Dunk, Bench with nobody around work; Foul with nobody near stands its time out
  async freedom() {
    const solo = await court({ ball: true, at: { d: 24, s: 0 } }, async (o) => {
      const { sim, p, L, G } = o;
      const bn = L.activate(p, 'a2'); sim.run(1, null, NO_STOP);
      const keys = Object.keys(L.state(p).slots);
      return { bench: bn.ok || bn.reason, keys, G: G.ok() };
    });
    const foul = await court({ at: { d: 24, s: 0 } }, async (o) => {
      const ev = listen(o.sim, ['referee:foul']);
      const r = o.L.activate(o.p, 'a1'); o.sim.run(FOUL.dur + 0.3, null, NO_STOP); ev.off();
      const off = ev.find((e) => e.stage === 'off');
      return { r: r.ok || r.reason, lasted: off ? r3(off.t - ev[0].t) : null, stops: off?.stops ?? null };
    });
    const ok = solo.bench === true && solo.keys.every((k) => ['a1', 'a2', 'a3', 'awaken', 'zone'].includes(k)) && solo.G && foul.r === true && Math.abs(foul.lasted - FOUL.dur) < 0.1 && foul.stops === 0;
    return { ok, solo, foul };
  },
  async determinism() {
    const runOnce = () => team({ seed: 21, ball: true, at: { d: 25, s: 3 } }, async (o) => {
      const { sim, p, L, pl, pos } = o;
      const q = o.opps[0], qa = pos({ d: 20, s: 4 });
      place(sim, q, qa.x, qa.y, 0);
      const ev = listen(sim, ['referee:bookDunk', 'referee:bench', 'referee:foul']);
      const trace = [];
      let f = 0;
      const tr = () => { if (f++ % 6 === 0) trace.push([r3(p.pos.x), r3(p.pos.y), r3(q.pos.x), r3(q.pos.y), o.holder()?.name ?? null]); };
      L.activate(p, 'a2');
      sim.run(1.0, tr, NO_STOP);
      if (p.ball) L.activate(p, 'a1');
      sim.run(3.0, tr, NO_STOP);
      if (!q.ball) pl.ball.restart(q, { why: 'test' });
      place(sim, p, q.pos.x + 3, q.pos.y, 0); sim.run(0.1, null, NO_STOP);
      L.activate(p, 'a1');
      sim.run(0.2, tr, NO_STOP);
      shootQ(o, q);
      sim.run(1.5, tr, NO_STOP);
      ev.off();
      const s = JSON.stringify({ trace, ev: ev.map((e) => [e.type, e.stage ?? null, e.what ?? null, r3(e.t)]) });
      let hsh = 2166136261; for (let i = 0; i < s.length; i++) { hsh ^= s.charCodeAt(i); hsh = Math.imul(hsh, 16777619) >>> 0; }
      return { hsh, n: trace.length, events: ev.length };
    });
    const a = await runOnce(), b = await runOnce();
    return { ok: a.hsh === b.hsh && a.n > 30 && a.events > 6, a, b };
  },
  // nothing outlives its owner: the Foul stance, the Zone's statuses and listeners, a reservation; the Style leaving
  // takes all of it
  async noLeaks() {
    return team({ ball: false, at: { d: 26, s: 0 } }, async (o) => {
      const { sim, p, L, pl } = o;
      const all = () => sim.world.athletes.flatMap((a) => o.refStatusesOf(a).map((id) => `${a.name}:${id}`));
      const out = {};
      const fr = L.activate(p, 'a1'); sim.run(0.3, null, NO_STOP);
      out.foul = fr.ok || fr.reason;
      L.meters.add(p, 'zone', 1); const zr = L.activate(p, 'zone'); sim.run(0.2, null, NO_STOP);
      out.zr = zr.ok || zr.reason; out.mid = all().length;
      L.cleanupSource(p, 'leave'); L.unequip(p); sim.run(0.1, null, NO_STOP);
      out.leave = { statuses: all(), runs: (p.anime?.runs || []).filter((r) => !r.done).length, R: pl.reserve.list().length, stances: pl.block.stances ? pl.block.stances().filter((s) => String(s.source).startsWith('referee.')).length : 0 };
      L.equip(p, 'referee'); sim.run(0.1, null, NO_STOP);
      pl.emit(EV.MATCH + 'results', { who: null }); sim.run(0.1, null, NO_STOP);
      out.end = { statuses: all(), R: pl.reserve.list().length };
      const ok = out.foul === true && out.zr === true && out.mid >= 1 && out.leave.statuses.length === 0 && out.leave.runs === 0 && out.leave.R === 0 && out.leave.stances === 0 && out.end.statuses.length === 0;
      return { ok, ...out };
    });
  },
};
