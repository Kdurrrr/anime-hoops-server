// PERFECTION V2 on the play layer (request 11 §18; docs/anime/perfection.md): Perfect Dribble (the dash and the C / V
// conversion), Perfect Move (the second dash), Perfect Slam (the dunk inside the paint with the defender rocked, the
// shot further out, the far refusal), The Perfect Shot (the ordinary block can't, an ability block can; the faster
// release), Instant Grab (the real loose ball pulled in; a held ball refused), Perfect Defense (the teleport and the
// contest, the stolen pump fake, Ability Missed), the Awakening without the ball, Unwilling Run -> Assist (the
// forced-action reservation, the pass, the hold, the safe release), Perfect Self Alley (three in a match, awarded once,
// the defender thrown, the clear-back refusal before spending), EVOLVED (the caps, the teleport after a block), the
// borrowed moveset, a determinism hash, no leaks.
//   node tools/anime-test.mjs play-perfection
import { makeSim } from './harness.js';
import { ACT, EV, PROT } from '../play/contracts.js';
import { SHOOT_EV, rimOf } from '../play/shoot.js';
import { DEV } from '../balance.js';
import { P } from '../parity/index.js';
import { getAbility } from '../core/ability.js';
import '../styles/perfection/index.js';
import '../styles/silver/index.js';
import { DRIB, MOVE, SLAM, SHOT, GRAB, DEF, AWAKEN, UNW, ALLEY, EVOLVED, STATUS } from '../styles/perfection/config.js';

const NO_STOP = { stopAtOver: false };
const IDLE = { read: () => ({ dir: { x: 0, y: 0 }, moves: [], arrows: [] }) };
const r3 = (x) => (x == null ? x : Math.round(x * 1000) / 1000);
const D2 = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
const withDev = async (fn) => { const was = DEV.on; DEV.on = true; try { return await fn(); } finally { DEV.on = was; } };

function listen(sim, types) {
  const got = [];
  const offs = types.map((ty) => sim.layer.bus.on(ty, (e) => got.push({ type: ty, t: sim.play.now(), ...e })));
  got.off = () => offs.forEach((o) => o());
  got.of = (ty, f = () => true) => got.filter((e) => e.type === ty && f(e));
  return got;
}
function guard(sim) {
  const G = { frames: 0, twoHolders: 0, balls: 0, bad: null, out: 0 };
  sim.hooks.frame.push(() => {
    G.frames++;
    const holders = sim.world.athletes.filter((a) => a.ball);
    if (holders.length > 1) G.twoHolders++;
    if (holders.length + sim.balls.filter((b) => !b.heldBy && !b.test).length > 1) G.balls++;
    const B = sim.layer.engine.bounds();
    for (const a of sim.world.athletes) if (a.pos.x < B.x0 - 0.5 || a.pos.x > B.x1 + 0.5 || a.pos.y < B.y0 - 0.5 || a.pos.y > B.y1 + 0.5) G.out++;
    const I = sim.play.ball.integrity();
    if (!I.ok && !G.bad) G.bad = { t: r3(sim.world.time), problems: I.problems.slice(0, 3) };
  });
  G.ok = () => G.twoHolders === 0 && G.balls === 0 && !G.bad && G.out === 0 && sim.play.integrity.twoHolders === 0;
  G.brief = () => ({ frames: G.frames, twoHolders: G.twoHolders, extraBalls: G.balls, out: G.out, bad: G.bad });
  return G;
}
const place = (sim, p, x, y, face = 0) => { sim.layer.engine.blink(p, x, y, { anywhere: true, stop: true, face }); p.vel.x = p.vel.y = 0; p.facing = p.bodyFacing = face; };
async function court({ seed = 7, ball = true, style = 'perfection', at = { d: 20, s: 0 }, others = [] } = {}, fn) {
  const sim = await makeSim({ seed, mode: 'practice', play: true, you: { style, ball, brain: 'idle' } });
  try {
    const p = sim.you; p.animeTeam = 0;
    const L = sim.layer, E = L.engine, h = E.attackHoop(p), pl = sim.play;
    const pos = (o) => ({ x: h.x + h.dir * o.d, y: h.y + (o.s || 0) });
    const out = { sim, p, L, E, h, pl, pos };
    for (const o of others) {
      const a = sim.add({ name: o.name, x: pos(o).x, y: pos(o).y, brain: o.brain || 'idle', ball: false, facing: 0 });
      a.animeTeam = o.team ?? 1; out[o.name] = a;
    }
    sim.run(0.1, null, NO_STOP);
    const toward = (a, b) => Math.atan2(b.y - a.y, b.x - a.x);
    out.put = (who, o) => place(sim, who, pos(o).x, pos(o).y, o.face ?? toward(pos(o), who === p ? rimOf(h) : p.pos));
    out.put(p, at);
    for (const o of others) out.put(out[o.name], o);
    sim.run(0.05, null, NO_STOP);
    out.G = guard(sim);
    out.holder = () => pl.holder()?.name ?? null;
    out.slot = (k = 'a1') => L.abilities.current(p, k) ?? null;
    out.awaken = () => { L.meters.add(p, 'awaken', 1); const r = L.activate(p, 'awaken'); sim.run(0.05, null, NO_STOP); return r; };
    out.stunned = (q) => (q.anime?.statuses || []).some((s) => s.cat === 'stun' || s.flags?.stunned) || L.status.noControl(q);
    out.leaks = () => leaks(out);
    return await fn(out);
  } finally { sim.dispose(); }
}
function leaks(o) {
  const { sim, p, L } = o, out = [];
  for (const a of sim.world.athletes) for (const s of a.anime?.statuses || []) if ((String(s.source || '').startsWith('perfection.') || String(s.id).startsWith('perfection.')) && s.cat !== 'ankle' && s.cat !== 'stun' && s.id !== STATUS.held && s.id !== STATUS.zone) out.push(`${a.name}:${s.id}`);
  for (const a of sim.world.athletes) for (const w of a.play?.prot || []) if (String(w.source || '').startsWith('perfection.') || String(w.act || '').includes('perfection.')) out.push(`${a.name}:prot:${w.cat}`);
  if ((p.play?.runs || []).some((r) => !r.done && String(r.id).startsWith('ability:perfection.'))) out.push('slot');
  if (L.abilities.running(p).some((r) => r.ab.id.startsWith('perfection.') && !r.done)) out.push('run');
  if (p.noCatch) out.push('noCatch');
  if (p.anime?.perfectionUnw) out.push('unw');
  const R = o.pl?.reserve?.ballR?.();
  if (R && String(R.kind || '').startsWith('perfection.')) out.push('reserve');
  return out;
}
const act = (o, slot, intent = {}) => o.L.activate(o.p, slot, intent);
const statusOf = (q, id) => (q.anime?.statuses || []).find((s) => s.id === id) || null;
// A shoots from `them` at the rim; Perfection stands at `you` without the ball
async function shotAt(o, { you = 11, them = 15, s = 0 } = {}) {
  const { sim, p, pl, A } = o;
  pl.ball.restart(A, { why: 'test' });
  o.put(A, { d: them, s }); o.put(p, { d: you, s: 0 });
  sim.run(0.3, null, NO_STOP);
  const c = rimOf(o.h);
  pl.shoot.begin(A, { aim: Math.atan2(c.y - A.pos.y, c.x - A.pos.x), hold: false });
}
// a real 1v1 match (practice has no match to award a bound transaction)
async function inMatch(fn) {
  const sim = await makeSim({ seed: 7, mode: 'practice', play: true, you: { style: 'perfection', ball: false, brain: 'idle' } });
  const m = sim.play.match.start({ mode: '1v1', sim, brainFor: () => IDLE }); sim.match = m;
  try {
    sim.until(() => m.state === 'live', 5);
    const p = sim.you, L = sim.layer, E = L.engine, pl = sim.play, h = E.attackHoop(p), A = E.opponentsOf(p)[0];
    return await fn({ sim, m, p, L, E, pl, h, A });
  } finally { m?.stop(); sim.match = null; sim.dispose(); }
}
// awakened, empty hands, the carrier A near (the Unwilling Run set-up)
async function unwSetup(o) {
  const { sim, p, pl, A } = o;
  pl.ball.restart(A, { why: 'test' }); sim.run(0.05, null, NO_STOP);
  o.awaken(); sim.run(AWAKEN.hold + 0.2, null, NO_STOP);
  o.put(p, { d: 30, s: 0 }); o.put(A, { d: 26, s: 6 }); sim.run(0.05, null, NO_STOP);
}

export const tests = {
  // ---------------------------------------------------------------- Perfect Dribble -> Move / Slam
  async dribbleConverts() {
    return court({ at: { d: 22, s: 0 }, others: [{ name: 'A', d: 18, s: 0 }] }, async (o) => {
      const { sim, p, G } = o;
      const a0 = { x: p.pos.x, y: p.pos.y };
      const ev = listen(sim, ['perfection:drib']);
      const r = act(o, 'a1', {});
      sim.run(DRIB.dur + 0.15, null, NO_STOP);
      const moved = D2(a0, p.pos), s1 = o.slot('a1'), s2 = o.slot('a2');
      sim.run(DRIB.window + 0.3, null, NO_STOP);
      ev.off();
      const back = [o.slot('a1'), o.slot('a2')];
      const ok = r.ok && moved > DRIB.dist * 0.6 && !!p.ball && s1 === 'perfection.perfectMove' && s2 === 'perfection.perfectSlam'
        && back[0] === 'perfection.perfectDribble' && back[1] === 'perfection.perfectShot' && ev.of('perfection:drib', (e) => e.stage === 'go').length === 1 && o.leaks().length === 0 && G.ok();
      return { ok, r: r.ok ? 'ok' : r.reason, moved: r3(moved), s1, s2, back, leaks: o.leaks() };
    });
  },
  async perfectMove() {
    return court({ at: { d: 22, s: 0 }, others: [{ name: 'A', d: 18, s: 0 }] }, async (o) => {
      const { sim, p, A, G } = o;
      act(o, 'a1', {}); sim.run(DRIB.dur + 0.15, null, NO_STOP);
      const a0 = { x: p.pos.x, y: p.pos.y }, dA0 = D2(p.pos, A.pos);
      const r = act(o, 'a1', {});
      sim.run(MOVE.dur + 0.2, null, NO_STOP);
      const moved = D2(a0, p.pos), dA1 = D2(p.pos, A.pos);
      const ok = r.ok && moved > MOVE.dist * 0.6 && dA1 > dA0 && !!p.ball && o.slot('a1') === 'perfection.perfectDribble' && o.leaks().length === 0 && G.ok();
      return { ok, r: r.ok ? 'ok' : r.reason, moved: r3(moved), dA0: r3(dA0), dA1: r3(dA1), slot: o.slot('a1') };
    });
  },
  async slamDunkRocks() {
    return court({ at: { d: 14, s: 0 }, others: [{ name: 'A', d: 3, s: 3 }] }, async (o) => {
      const { sim, p, A, G } = o;
      act(o, 'a1', {}); sim.run(DRIB.dur + 0.12, null, NO_STOP);
      o.put(p, { d: 13, s: 0 }); sim.run(0.02, null, NO_STOP);
      const ev = listen(sim, ['perfection:slam', EV.BALL_SCORE]);
      let stunned = false;
      const off = sim.layer.bus.on('perfection:slam', (e) => { if (e.stage === 'slam') stunned = o.stunned(A); });
      const r = act(o, 'a2', {});
      sim.run(3, null, NO_STOP);
      ev.off(); off();
      const sc = ev.of(EV.BALL_SCORE);
      const far = await court({ at: { d: SLAM.maxD + 3, s: 0 }, others: [{ name: 'A', d: 40, s: 14 }] }, async (q) => { act(q, 'a1', {}); q.sim.run(DRIB.dur + 0.12, null, NO_STOP); q.put(q.p, { d: SLAM.maxD + 3, s: 0 }); return act(q, 'a2', {}); });
      const ok = r.ok && sc.length === 1 && stunned && ev.of('perfection:slam', (e) => e.stage === 'slam' && e.victim === A).length === 1 && !far.ok && far.reason === SLAM.far && o.leaks().length === 0 && G.ok();
      return { ok, r: r.ok ? 'ok' : r.reason, pts: sc.map((e) => e.pts), stunned, far: far.reason, stages: ev.of('perfection:slam').map((e) => e.stage), leaks: o.leaks() };
    });
  },
  async slamShotFurther() {
    return court({ at: { d: 23, s: 0 }, others: [{ name: 'A', d: 40, s: 14 }] }, async (o) => {
      const { sim, p } = o;
      act(o, 'a1', {}); sim.run(DRIB.dur + 0.12, null, NO_STOP);
      o.put(p, { d: 23, s: 0 }); sim.run(0.02, null, NO_STOP);
      const ev = listen(sim, ['perfection:slam', SHOOT_EV.RELEASE]);
      const r = act(o, 'a2', {});
      sim.run(3, null, NO_STOP);
      ev.off();
      const ok = r.ok && ev.of(SHOOT_EV.RELEASE, (e) => e.who === p).length === 1 && ev.of('perfection:slam', (e) => e.stage === 'shot').length === 1 && ev.of('perfection:slam', (e) => e.stage === 'drive').length === 0 && o.leaks().length === 0;
      return { ok, r: r.ok ? 'ok' : r.reason, stages: ev.of('perfection:slam').map((e) => e.stage), leaks: o.leaks() };
    });
  },
  // ---------------------------------------------------------------- The Perfect Shot
  async perfectShot() {
    const relT = async (perfect) => court({ at: { d: 22, s: 0 }, others: [{ name: 'A', d: 40, s: 14 }] }, async (o) => {
      const { sim, p, pl } = o;
      const ev = listen(sim, [SHOOT_EV.RELEASE, 'perfection:shot', EV.ACT_START, EV.ACT_PHASE]);
      const t0 = sim.play.now();
      let r = { ok: true };
      if (perfect) r = act(o, 'a2', {}); else { const c = rimOf(o.h); pl.shoot.begin(p, { aim: Math.atan2(c.y - p.pos.y, c.x - p.pos.x), hold: true }); }
      sim.run(0.15, null, NO_STOP);
      const ordinary = pl.protect.has(p, PROT.BLOCK), ability = pl.protect.has(p, PROT.BLOCK_ABILITY);
      const caps = [P('shoot.prep', p), P('shoot.release', p), P('shoot.aimAssist', p)];
      sim.run(2.6, null, NO_STOP);
      ev.off();
      const rel = ev.of(SHOOT_EV.RELEASE, (e) => e.who === p)[0];
      return { r: r.ok ? 'ok' : r.reason, t: rel ? r3(rel.t - t0) : null, caps, acts: ev.filter((e) => e.type === EV.ACT_START || e.type === EV.ACT_PHASE).map((e) => `${e.act}:${e.phase || ''}:${r3(e.t - t0)}`), ordinary: !!ordinary, ability: !!ability, leaks: o.leaks(), stages: ev.of('perfection:shot').map((e) => e.stage) };
    });
    const a = await relT(true), plain = await relT(false);
    const far = await court({ at: { d: SHOT.maxD + 4, s: 0 } }, async (q) => act(q, 'a2', {}));
    const ok = a.r === 'ok' && a.t != null && plain.t != null && a.t < plain.t && a.ordinary && !a.ability && a.leaks.length === 0 && !far.ok && far.reason === SHOT.far;
    return { ok, a, plain: plain.t, far: far.reason };
  },
  // ---------------------------------------------------------------- Instant Grab
  async instantGrab() {
    return court({ ball: false, at: { d: 20, s: 0 }, others: [{ name: 'A', d: 10, s: 12 }] }, async (o) => {
      const { sim, p, pl, A, G } = o;
      pl.ball.restart(A, { why: 'test' }); sim.run(0.05, null, NO_STOP);
      const held = act(o, 'a1', { noWindow: true });                    // (request 14: without noWindow it opens a window)
      pl.ball.loose(A, { by: null, vel: { vx: 0, vy: 0, vz: 0 }, why: 'test' });
      sim.run(0.1, null, NO_STOP);
      const b = pl.ball.state().ball, d0 = D2(b, p.pos);
      const ev = listen(sim, ['perfection:grab']);
      const r = act(o, 'a1', {});
      sim.run(GRAB.wind + GRAB.maxT + 0.3, null, NO_STOP);
      ev.off();
      const ok = !held.ok && held.reason === GRAB.none && r.ok && d0 > 10 && o.holder() === p.name && ev.of('perfection:grab', (e) => e.stage === 'caught').length === 1 && !pl.ball.state().reserved && o.leaks().length === 0 && G.ok();
      return { ok, held: held.reason, r: r.ok ? 'ok' : r.reason, d0: r3(d0), holder: o.holder(), stages: ev.of('perfection:grab').map((e) => e.stage), leaks: o.leaks(), guard: G.brief() };
    });
  },
  // ---------------------------------------------------------------- Perfect Defense
  async defenseContest() {
    return court({ ball: false, at: { d: 22, s: 8 }, others: [{ name: 'A', d: 15, s: 0 }] }, async (o) => {
      const { sim, A, G } = o;
      o.pl.ball.restart(A, { why: 'test' }); sim.run(0.2, null, NO_STOP);
      const ev = listen(sim, ['perfection:def', EV.BLOCK]);
      const r = act(o, 'a2', {});
      sim.run(0.1, null, NO_STOP);
      const c = rimOf(o.h);
      o.pl.shoot.begin(A, { aim: Math.atan2(c.y - A.pos.y, c.x - A.pos.x), hold: false });
      sim.run(DEF.hold + 0.8, null, NO_STOP);
      ev.off();
      const tp = ev.of('perfection:def', (e) => e.stage === 'teleport')[0];
      const near = tp ? D2(tp.at, A.pos) : null;
      const answered = ev.of('perfection:def', (e) => e.stage === 'block' || e.stage === 'contest').length;
      const ok = r.ok && !!tp && near < DEF.gap + 1.5 && answered === 1 && ev.of('perfection:def', (e) => e.stage === 'missed').length === 0 && o.leaks().length === 0 && G.ok();
      return { ok, r: r.ok ? 'ok' : r.reason, near: r3(near), stages: ev.of('perfection:def').map((e) => e.stage), blocks: ev.of(EV.BLOCK).length, leaks: o.leaks() };
    });
  },
  async defenseStealsFake() {
    return court({ ball: false, at: { d: 22, s: 8 }, others: [{ name: 'A', d: 15, s: 0 }] }, async (o) => {
      const { sim, p, pl, A, G } = o;
      pl.ball.restart(A, { why: 'test' }); sim.run(0.2, null, NO_STOP);
      const ev = listen(sim, ['perfection:def']);
      const r = act(o, 'a2', {});
      sim.run(0.1, null, NO_STOP);
      const f = pl.actions.start(A, ACT.PUMP_FAKE, {});
      sim.run(0.6, null, NO_STOP);
      ev.off();
      const ok = r.ok && f?.ok !== false && ev.of('perfection:def', (e) => e.stage === 'steal').length === 1 && o.holder() === p.name && o.leaks().length === 0 && G.ok();
      return { ok, r: r.ok ? 'ok' : r.reason, fake: f?.ok !== false ? 'ok' : f.reason, holder: o.holder(), stages: ev.of('perfection:def').map((e) => e.stage), why: ev.of('perfection:def', (e) => e.stage === 'refused')[0]?.why };
    });
  },
  async defenseMissed() {
    return court({ ball: false, at: { d: 22, s: 8 }, others: [{ name: 'A', d: 15, s: 0 }] }, async (o) => {
      const { sim, p, pl, L, A } = o;
      pl.ball.restart(A, { why: 'test' }); sim.run(0.2, null, NO_STOP);
      const ev = listen(sim, ['perfection:def']);
      const r = act(o, 'a2', {});
      sim.run(DEF.window + DEF.missLock + 0.4, null, NO_STOP);
      ev.off();
      const cd = L.abilities.stateOf(p, getAbility('perfection.perfectDefense')).cd;
      const ok = r.ok && ev.of('perfection:def', (e) => e.stage === 'missed').length === 1 && ev.of('perfection:def', (e) => e.stage === 'teleport').length === 0 && cd > DEF.cooldown - 5 && o.leaks().length === 0;
      return { ok, r: r.ok ? 'ok' : r.reason, cd: r3(cd), stages: ev.of('perfection:def').map((e) => e.stage), leaks: o.leaks() };
    });
  },
  // ---------------------------------------------------------------- the Awakening (no ball), Unwilling Run -> Assist
  async awakenNoBall() {
    const withBall = await court({ at: { d: 20, s: 0 }, others: [{ name: 'A', d: 15, s: 0 }] }, async (o) => { o.L.meters.add(o.p, 'awaken', 1); return o.L.activate(o.p, 'awaken'); });
    const without = await court({ ball: false, at: { d: 20, s: 0 }, others: [{ name: 'A', d: 15, s: 0 }] }, async (o) => { o.pl.ball.restart(o.A, { why: 'test' }); o.sim.run(0.05, null, NO_STOP); const r = o.awaken(); return { ok: r.ok, active: !!o.p.anime.awaken.active, a1: o.slot('a1'), a3: o.slot('a3') }; });
    const ok = !withBall.ok && without.ok && without.active && without.a1 === 'perfection.unwillingRun' && without.a3 === 'perfection.selfAlley';
    return { ok, withBall: withBall.reason, without };
  },
  async unwillingRunAssist() {
    return court({ ball: false, at: { d: 30, s: 0 }, others: [{ name: 'A', d: 26, s: 6 }] }, async (o) => {
      const { sim, p, pl, L, A, G } = o;
      await unwSetup(o);
      const ev = listen(sim, ['perfection:unw']);
      const r = act(o, 'a1', {});
      sim.run(UNW.wind + 0.1, null, NO_STOP);
      const steered = !!p.anime.perfectionUnw?.R, reserved = pl.ball.state().reserved?.who?.name ?? null;
      // he runs toward the rim; the carrier runs beside him against his will
      const goal = rimOf(o.h);
      for (let i = 0; i < 60; i++) { const u = { x: goal.x - p.pos.x, y: goal.y - p.pos.y }, l = Math.hypot(u.x, u.y) || 1; p.vel.x = (u.x / l) * 14; p.vel.y = (u.y / l) * 14; sim.run(1 / 60, null, NO_STOP); }
      const side = D2(p.pos, A.pos), aHas = !!A.ball, slot = o.slot('a1');
      const fa = act(o, 'a1', {});
      sim.run(1.2, null, NO_STOP);
      const has = !!p.ball, held = !!statusOf(A, STATUS.held) || o.stunned(A);
      sim.run(UNW.after + 1.2, null, NO_STOP);
      ev.off();
      const free = !L.status.noControl(A);
      const ok = r.ok && steered && side < UNW.side + 4 && aHas && slot === 'perfection.unwillingAssist' && fa.ok && has && held && free
        && L.abilities.usesLeft(p, 'perfection.unwillingRun') === 0 && !p.anime.perfectionUnw && o.leaks().length === 0 && G.ok();
      return { ok, r: r.ok ? 'ok' : r.reason, reserved, steered, side: r3(side), slot, fa: fa.ok ? 'ok' : fa.reason, has, held, free, stages: ev.of('perfection:unw').map((e) => e.stage), leaks: o.leaks(), guard: G.brief() };
    });
  },
  async unwillingRunSafeRelease() {
    // the reservation always ends: the run times out into the pass by itself; a knockdown of Perfection ends it at once
    const timed = await court({ ball: false, at: { d: 30, s: 0 }, others: [{ name: 'A', d: 26, s: 6 }] }, async (o) => {
      const { sim, p, A } = o;
      await unwSetup(o);
      const ev = listen(sim, ['perfection:unw']);
      act(o, 'a1', {}); sim.run(UNW.wind + UNW.run + UNW.after + 2, null, NO_STOP); ev.off();
      return { has: !!p.ball, by: ev.of('perfection:unw', (e) => e.stage === 'assist')[0]?.by ?? null, leaks: o.leaks(), free: !o.L.status.noControl(A), stages: ev.of('perfection:unw').map((e) => e.stage + (e.why ? '/' + e.why : '')) };
    });
    const downed = await court({ ball: false, at: { d: 30, s: 0 }, others: [{ name: 'A', d: 26, s: 6 }] }, async (o) => {
      const { sim, p, pl, L, A } = o;
      await unwSetup(o);
      act(o, 'a1', {}); sim.run(UNW.wind + 0.3, null, NO_STOP);
      L.engine.knockdown(p, 1, null, { by: A, source: 'test' }); sim.run(0.3, null, NO_STOP);
      const res = { aHas: !!A.ball, reserved: !!pl.ball.state().reserved, free: !L.status.noControl(A) };
      sim.run(2, null, NO_STOP);
      return { ...res, leaks: o.leaks() };
    });
    const withBall = await court({ ball: false, at: { d: 30, s: 0 }, others: [{ name: 'A', d: 26, s: 6 }] }, async (o) => {
      await unwSetup(o);
      o.pl.ball.restart(o.p, { why: 'test' }); o.sim.run(0.05, null, NO_STOP);
      return { slot: o.slot('a1') };
    });
    const ok = timed.has && timed.by === 'time' && timed.leaks.length === 0 && timed.free && downed.aHas && !downed.reserved && downed.free && downed.leaks.length === 0 && withBall.slot === 'perfection.perfectDribble';
    return { ok, timed, downed, withBall };
  },
  // ---------------------------------------------------------------- Perfect Self Alley (three, in a match)
  async selfAlleyThree() {
    const run = async (d, cleared = true) => inMatch(async ({ sim, m, p, L, pl, h, A }) => {
      pl.ball.restart(A, { why: 'test' }); sim.run(0.05, null, NO_STOP);
      L.meters.add(p, 'awaken', 1); L.activate(p, 'awaken'); sim.run(AWAKEN.hold + 0.25, null, NO_STOP);
      pl.ball.restart(p, { why: 'test' });
      place(sim, p, h.x + h.dir * d, h.y, h.dir > 0 ? 0 : Math.PI); place(sim, A, h.x + h.dir * 4, h.y + 2, h.dir > 0 ? Math.PI : 0);
      sim.run(0.05, null, NO_STOP);
      m.needClear = cleared ? [false, false] : [true, true];
      const G = guard(sim);
      const ev = listen(sim, ['perfection:alley', 'score:award', 'play:ragdoll.start']);
      const a0 = { x: A.pos.x, y: A.pos.y };
      const r = L.activate(p, 'a3', {});
      sim.run(5, null, NO_STOP);
      ev.off();
      return { r: r.ok ? 'ok' : r.reason, pts: ev.of('score:award').map((e) => e.pts), thrown: r3(D2(a0, A.pos)), rag: ev.of('play:ragdoll.start', (e) => e.who === A).length,
        uses: L.abilities.usesLeft(p, 'perfection.selfAlley'), leaks: leaks({ sim, p, L, pl }), guard: G.ok(), stages: ev.of('perfection:alley').map((e) => e.stage) };
    });
    const a = await run(20), far = await run(ALLEY.maxD + 6), back = await run(20, false);
    const ok = a.r === 'ok' && a.pts.length === 1 && a.pts[0] === ALLEY.pts && a.rag === 1 && a.uses === 0 && a.leaks.length === 0 && a.guard
      && far.r === ALLEY.far && back.r !== 'ok' && back.uses === 1;
    return { ok, a, far: far.r, back: { r: back.r, uses: back.uses } };
  },
  // ---------------------------------------------------------------- EVOLVED
  async evolvedZone() {
    return court({ at: { d: 20, s: 0 }, others: [{ name: 'A', d: 15, s: 0 }] }, async (o) => {
      const { sim, p, L } = o;
      const c0 = P('dribble.charges', p), r0 = P('move.run', p), b0 = P('block.active.to', p);
      L.meters.add(p, 'zone', 1);
      const z = L.activate(p, 'zone');
      sim.run(0.1, null, NO_STOP);
      const c1 = P('dribble.charges', p), r1 = P('move.run', p), b1 = P('block.active.to', p);
      const ok = z.ok && Math.abs(c1 - c0 - EVOLVED.charges) < 1e-6 && Math.abs(r1 - r0 * EVOLVED.speed) < 1e-6 && Math.abs(b1 - b0 * EVOLVED.blockTo) < 1e-6 && !!p.anime.perfectionEvolved;
      return { ok, z: z.ok ? 'ok' : z.reason, charges: [c0, c1], run: [r0, r3(r1)], blockTo: [b0, r3(b1)] };
    });
  },
  async evolvedTeleportAfterBlock() {
    return court({ ball: false, at: { d: 11, s: 0 }, others: [{ name: 'A', d: 15, s: 0 }] }, async (o) => {
      const { sim, p, L, pl, A } = o;
      L.meters.add(p, 'zone', 1); L.activate(p, 'zone'); sim.run(0.1, null, NO_STOP);
      pl.ball.restart(A, { why: 'test' }); sim.run(0.05, null, NO_STOP);
      // a block of his (the event the zone listens to), the ball loose 9 ft away from him
      pl.ball.loose(A, { by: p, vel: { vx: 0, vy: 0, vz: 0 }, why: 'test' });
      const b = pl.ball.state().ball; b.x = p.pos.x + 8; b.y = p.pos.y + 4; b.z = 0; b.vx = b.vy = b.vz = 0;
      o.put(A, { d: 30, s: 14 });
      const ev = listen(sim, ['perfection:zone']);
      L.bus.emit(EV.BLOCK, { who: p, shooter: A, source: 'test' });
      sim.run(0.1, null, NO_STOP);
      ev.off();
      const tp = ev.of('perfection:zone', (e) => e.stage === 'teleport')[0];
      const bb = pl.ball.state().ball, d = bb ? D2(p.pos, bb) : null;
      const ok = !!tp && (d < EVOLVED.near + 1.5 || o.holder() === p.name);
      return { ok, d: r3(d), holder: o.holder(), stages: ev.of('perfection:zone').map((e) => e.stage) };
    });
  },
  // ---------------------------------------------------------------- the borrowed moveset (core/moveset.js)
  async borrowedMoveset() {
    return court({ style: 'silver', at: { d: 22, s: 0 }, others: [{ name: 'A', d: 18, s: 0 }] }, async (o) => {
      const { sim, p, L } = o;
      const m = L.moveset.set(p, 'perfection', { source: 'test.borrow', dur: 6 });
      sim.run(0.05, null, NO_STOP);
      const ev = listen(sim, ['perfection:drib']);
      const a0 = { x: p.pos.x, y: p.pos.y };
      const r = act(o, 'a1', {});
      sim.run(DRIB.dur + 0.2, null, NO_STOP);
      // the whole kit is borrowed: the dribble converts C / V like his own; at the end the slots are Silver's again
      const moved = D2(a0, p.pos), s1 = o.slot('a1');
      sim.run(6.2, null, NO_STOP);
      ev.off();
      const s2 = o.slot('a1');
      const ok = m.ok && r.ok && moved > DRIB.dist * 0.6 && s1 === 'perfection.perfectMove' && ev.of('perfection:drib', (e) => e.stage === 'go').length === 1 && L.moveset.of(p) === null && s2 === 'silver.silverPush' && o.leaks().length === 0;
      return { ok, m: m.ok ? 'ok' : m.reason, r: r.ok ? 'ok' : r.reason, moved: r3(moved), s1, s2, leaks: o.leaks() };
    });
  },
  // ---------------------------------------------------------------- determinism, leaks
  async determinismHash() {
    const once = async () => withDev(() => court({ seed: 11, at: { d: 22, s: -2 }, others: [{ name: 'A', d: 17, s: -2 }] }, async (o) => {
      const { sim, p, pl } = o;
      const ev = listen(sim, ['perfection:drib', 'perfection:move', 'perfection:slam', 'perfection:shot', 'perfection:grab', 'perfection:def', EV.BALL_SCORE, EV.BLOCK, SHOOT_EV.RELEASE]);
      act(o, 'a1', {}); sim.run(0.4, null, NO_STOP);
      act(o, 'a1', {}); sim.run(0.5, null, NO_STOP);
      pl.ball.restart(p, { why: 'test' }); o.put(p, { d: 20, s: 0 }); sim.run(0.05, null, NO_STOP);
      act(o, 'a2', {}); sim.run(2.6, null, NO_STOP);
      await shotAt(o, { you: 22, them: 15 });
      sim.run(0.05, null, NO_STOP);
      act(o, 'a2', {}); sim.run(2.4, null, NO_STOP);
      ev.off();
      const log = ev.map((e) => `${e.type}:${e.stage || ''}:${r3(e.t)}`);
      for (const a of sim.world.athletes) log.push(`${a.name}:${r3(a.pos.x)},${r3(a.pos.y)}`);
      let hsh = 2166136261;
      for (const ch of log.join('|')) { hsh ^= ch.charCodeAt(0); hsh = Math.imul(hsh, 16777619) >>> 0; }
      return { hsh, n: log.length };
    }));
    const a = await once(), b = await once();
    return { ok: a.hsh === b.hsh && a.n > 8, a, b };
  },
  async noLeaks() {
    return court({ at: { d: 20, s: 0 }, others: [{ name: 'A', d: 15, s: 0 }] }, async (o) => {
      const { sim, p, pl, L, A, G } = o;
      act(o, 'a1', {}); sim.run(0.05, null, NO_STOP);
      L.engine.knockdown(p, 1, null, { by: A, source: 'test' }); sim.run(DRIB.window + 1, null, NO_STOP);
      const a = o.leaks(), sa = [o.slot('a1'), o.slot('a2')];
      pl.ball.restart(A, { why: 'test' }); sim.run(0.05, null, NO_STOP);
      pl.ball.loose(A, { by: null, vel: { vx: 0, vy: 0, vz: 0 }, why: 'test' }); sim.run(0.05, null, NO_STOP);
      act(o, 'a1', {}); sim.run(GRAB.wind + 0.05, null, NO_STOP);
      L.engine.knockdown(p, 1, null, { by: A, source: 'test' }); sim.run(2, null, NO_STOP);
      const b = o.leaks();
      pl.ball.restart(A, { why: 'test' }); sim.run(0.05, null, NO_STOP);
      o.awaken(); sim.run(AWAKEN.hold + 0.2, null, NO_STOP);
      pl.ball.restart(p, { why: 'test' }); o.put(p, { d: 20, s: 1 }); o.put(A, { d: 15, s: 1 }); sim.run(0.05, null, NO_STOP);
      act(o, 'a3', {}); sim.run(0.5, null, NO_STOP);
      L.engine.knockdown(p, 1, null, { by: A, source: 'test', cause: 'cine' }); sim.run(3, null, NO_STOP);
      const c = o.leaks(), open = pl.score.list().length;
      L.meters.endAwaken(p, 'test'); sim.run(0.3, null, NO_STOP);
      const ok = a.length === 0 && b.length === 0 && c.length === 0 && sa[0] !== 'perfection.perfectMove' && open === 0 && !p.noCatch && !pl.ball.state().reserved && o.leaks().length === 0 && G.ok();
      return { ok, a, b, c, slots: sa, open, guard: G.brief() };
    });
  },
};
