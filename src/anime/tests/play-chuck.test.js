// CHUCK on the play layer (request 11 §10; docs/anime/chuck.md): Heat Check (a real backward hop facing the rim, the
// universal jump shot, the range refusal, the per-player progression: a make pushes the next one further, a miss
// cools him off), Dribble King (one seeded roll: the win knocks the man in front down and keeps the ball, the loss
// fumbles a real loose ball halfway and stuns him; steal-proof dribble frames; no defender = a plain move), Let Me Cook!
// (its refusals, the win: the defender held then down and a sure shot scored by the world; the loss: the brick off the
// iron back onto his head, no points, his ball), the Awakening without the ball, a determinism hash, no leaks. Every test
// guards the ball's integrity every frame.
//   node tools/anime-test.mjs play-chuck
import { makeSim } from './harness.js';
import { ACT, EV } from '../play/contracts.js';
import { SHOOT_EV, rimOf } from '../play/shoot.js';
import { DEV } from '../balance.js';
import { getAbility } from '../core/ability.js';
import { ScriptedController } from '../../control/scripted.js';
import '../styles/chuck/index.js';
import { HEAT, KING, COOK, FORCE, STATUS } from '../styles/chuck/config.js';

const NO_STOP = { stopAtOver: false };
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
async function court({ seed = 7, ball = true, at = { d: 20, s: 0 }, others = [] } = {}, fn) {
  const sim = await makeSim({ seed, mode: 'practice', play: true, you: { style: 'chuck', ball, brain: 'idle' } });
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
    out.toward = toward;
    out.put = (who, o) => place(sim, who, pos(o).x, pos(o).y, o.face ?? toward(pos(o), who === p ? rimOf(h) : p.pos));
    out.put(p, at);
    for (const o of others) out.put(out[o.name], o);
    sim.run(0.05, null, NO_STOP);
    out.G = guard(sim);
    out.holder = () => pl.holder()?.name ?? null;
    out.rimD = () => D2(p.pos, rimOf(h));
    out.running = (id) => L.abilities.running(p).some((r) => r.ab.id === id && !r.done);
    out.ready = (id) => { const st = L.abilities.stateOf(p, getAbility(id)); st.cd = 0; st.charges = st.chargesMax; return st; };
    out.heat = () => L.abilities.stateOf(p, getAbility('chuck.heatCheck')).heat || 0;
    out.awaken = () => { L.meters.add(p, 'awaken', 1); const r = L.activate(p, 'awaken'); sim.run(0.05, null, NO_STOP); return r; };
    out.leaks = () => leaks(out);
    return await fn(out);
  } finally { sim.dispose(); }
}
function leaks(o) {
  const { sim, p, L, pl } = o, out = [];
  for (const a of sim.world.athletes) for (const s of a.anime?.statuses || []) if ((String(s.source || '').startsWith('chuck.') || String(s.id).startsWith('chuck.')) && s.id !== STATUS.heat && s.cat !== 'ankle' && s.cat !== 'stun') out.push(`${a.name}:${s.id}`);   // (a knockdown / stun runs its own clock)
  for (const a of sim.world.athletes) for (const w of a.play?.prot || []) if (String(w.source || '').startsWith('chuck.') || String(w.act || '').includes('chuck.')) out.push(`${a.name}:prot:${w.cat}`);
  if (pl.reserve.list().some((R) => String(R.kind).startsWith('chuck.'))) out.push('reservation');
  if ((p.play?.runs || []).some((r) => !r.done && String(r.id).startsWith('ability:chuck.'))) out.push('slot');
  if (L.abilities.running(p).some((r) => r.ab.id.startsWith('chuck.') && !r.done)) out.push('run');
  if (pl.ball.state().reserved && pl.ball.state().reserved.until > pl.now()) out.push('ballReserved');
  return out;
}
const act = (o, slot, intent = {}) => o.L.activate(o.p, slot, intent);
const angD = (a, b) => Math.abs(Math.atan2(Math.sin(a - b), Math.cos(a - b)));

export const tests = {
  // ---------------------------------------------------------------- Heat Check
  // the hop: real backward separation, off the floor, still facing the rim; then the universal jump shot is released
  async heatHop() {
    return court({ at: { d: 16, s: 4 } }, async (o) => {
      const { sim, p, G } = o;
      const ev = listen(sim, ['chuck:heatCheck', SHOOT_EV.RELEASE]);
      const d0 = o.rimD();
      let maxZ = 0, landD = null, landFace = null;
      sim.hooks.frame.push(() => { maxZ = Math.max(maxZ, p.z || 0); if (landD == null && ev.of('chuck:heatCheck', (e) => e.stage === 'land').length) { landD = o.rimD(); const c = rimOf(o.h); landFace = angD(p.bodyFacing ?? p.facing, Math.atan2(c.y - p.pos.y, c.x - p.pos.x)); } });
      const r = act(o, 'a1', {});
      sim.run(HEAT.gather + HEAT.hop + HEAT.land + 1.2, null, NO_STOP);
      const stages = ev.of('chuck:heatCheck').map((e) => e.stage);
      const rel = ev.of(SHOOT_EV.RELEASE, (e) => e.who === p)[0];
      sim.run(2.5, null, NO_STOP);
      ev.off();
      const ok = r.ok && landD - d0 > HEAT.backDist * 0.75 && maxZ > 0.5 && landFace < 0.35 && !!rel
        && ['gather', 'hop', 'land', 'rise', 'release'].every((s) => stages.includes(s)) && !o.running('chuck.heatCheck') && o.leaks().length === 0 && G.ok();
      return { ok, r: r.ok ? 'ok' : r.reason, d0: r3(d0), landD: r3(landD), maxZ: r3(maxZ), landFace: r3(landFace), released: !!rel, stages, leaks: o.leaks(), guard: G.brief() };
    });
  },
  // the range is checked where the shot will go up: refused past it ("Too far away from hoop!"); a stack reaches further
  async heatRange() {
    return court({ at: { d: 24, s: 0 } }, async (o) => {
      const { sim, p, G } = o;
      const r0 = act(o, 'a1', {});
      const st = o.ready('chuck.heatCheck'); st.heat = 1;
      const r1 = act(o, 'a1', {});
      sim.run(3.5, null, NO_STOP);
      const ok = !r0.ok && r0.reason === HEAT.tooFar && r1.ok && G.ok();
      return { ok, r0: r0.ok ? 'ok' : r0.reason, r1: r1.ok ? 'ok' : r1.reason, ball: !!p.ball, guard: G.brief() };
    });
  },
  // the progression follows the world's judgment: every make +1 (3 at most), every miss back to 0
  async heatProgression() {
    return court({ seed: 3, at: { d: 10, s: 0 } }, async (o) => {
      const { sim, p, pl, G } = o;
      const ev = listen(sim, ['chuck:heatCheck', 'chuck:heat']);
      const log = [];
      let bad = 0;
      for (let i = 0; i < 10; i++) {
        if (!p.ball) pl.ball.restart(p, { why: 'test' });
        o.put(p, { d: 10, s: (i % 3) - 1 });
        sim.run(0.1, null, NO_STOP);
        o.ready('chuck.heatCheck');
        const before = o.heat(), n0 = ev.length;
        const r = act(o, 'a1', {});
        if (!r.ok) { log.push(`refused:${r.reason}`); continue; }
        sim.run(4, null, NO_STOP);
        const res = ev.slice(n0).find((e) => e.type === 'chuck:heatCheck' && (e.stage === 'make' || e.stage === 'miss'));
        const after = o.heat();
        log.push(`${res?.stage ?? 'none'}:${before}->${after}`);
        if (!res) bad++;
        else if (res.stage === 'make' && after !== Math.min(HEAT.maxStacks, before + 1)) bad++;
        else if (res.stage === 'miss' && after !== 0) bad++;
      }
      ev.off();
      const makes = log.filter((x) => x.startsWith('make')).length, misses = log.filter((x) => x.startsWith('miss')).length;
      const ok = bad === 0 && makes >= 1 && log.length === 10 && G.ok();
      return { ok, bad, makes, misses, log, guard: G.brief() };
    });
  },
  // ---------------------------------------------------------------- Dribble King
  async kingWin() {
    return withDev(() => court({ at: { d: 26, s: 0 }, others: [{ name: 'A', d: 22, s: 0 }] }, async (o) => {
      const { sim, p, L, A, G } = o;
      L.rng.force(p, FORCE.king, 'win');
      const ev = listen(sim, ['chuck:dribbleKing', EV.ANKLE]);
      const x0 = { ...p.pos };
      const r = act(o, 'a2', {});
      sim.run(KING.stance + KING.crossA + KING.crossB + KING.burst + KING.recover + 0.3, null, NO_STOP);
      ev.off();
      const crosses = ev.of('chuck:dribbleKing', (e) => e.stage === 'cross').length, burst = ev.of('chuck:dribbleKing', (e) => e.stage === 'burst')[0];
      const ok = r.ok && crosses >= 4 && burst?.knocked && burst.victim === A && ev.of(EV.ANKLE, (e) => e.who === A).length > 0 && o.holder() === p.name
        && D2(x0, p.pos) > KING.burstDist * 0.6 && !ev.of('chuck:dribbleKing', (e) => e.stage === 'fumble').length && o.leaks().length === 0 && G.ok();
      return { ok, r: r.ok ? 'ok' : r.reason, crosses, knocked: !!burst?.knocked, aDown: !!A.down, holder: o.holder(), moved: r3(D2(x0, p.pos)), leaks: o.leaks(), guard: G.brief() };
    }));
  },
  // the losing version: the same start, then halfway the ball is loose (a real free ball) and Chuck is stunned
  async kingLose() {
    return withDev(() => court({ at: { d: 26, s: 0 }, others: [{ name: 'A', d: 22, s: 0 }] }, async (o) => {
      const { sim, p, L, A, pl, G } = o;
      L.rng.force(p, FORCE.king, 'lose');
      const ev = listen(sim, ['chuck:dribbleKing', EV.ANKLE, EV.LOOSE]);
      const r = act(o, 'a2', {});
      let looseAt = null, stunned = false;
      sim.hooks.frame.push(() => { if (looseAt == null && !p.ball && !pl.holder()) looseAt = sim.play.now(); if (L.status.noControl(p)) stunned = true; });
      const t0 = sim.play.now();
      sim.run(KING.stance + KING.crossA + 0.1, null, NO_STOP);
      const free = !p.ball;
      sim.run(KING.stun + 0.5, null, NO_STOP);
      ev.off();
      const fum = ev.of('chuck:dribbleKing', (e) => e.stage === 'fumble')[0];
      const ok = r.ok && !!fum && free && stunned && looseAt != null && r3(looseAt - t0) >= KING.stance + KING.crossA - 0.05 && ev.of(EV.ANKLE, (e) => e.who === A).length === 0
        && ev.of(EV.LOOSE).length > 0 && o.leaks().length === 0 && G.ok();
      return { ok, r: r.ok ? 'ok' : r.reason, fumble: !!fum, free, stunned, looseAfter: looseAt != null ? r3(looseAt - t0) : null, aDown: !!A.down, leaks: o.leaks(), guard: G.brief() };
    }));
  },
  // a steal into the crossovers meets dribble frames: no steal (the stealer pays); with nobody in front it still runs
  async kingStealProof() {
    return withDev(() => court({ at: { d: 26, s: 0 }, others: [{ name: 'S', d: 23.5, s: 1 }] }, async (o) => {
      const { sim, p, L, pl, S, G } = o;
      L.rng.force(p, FORCE.king, 'win');
      const ev = listen(sim, [EV.STEAL]);
      const r = act(o, 'a2', {});
      sim.run(KING.stance + 0.05, null, NO_STOP);
      pl.input.setAim(S, { x: p.pos.x, y: p.pos.y });
      pl.input.press(S, ACT.STEAL, {});
      sim.run(1.4, null, NO_STOP);
      ev.off();
      const st = ev.of(EV.STEAL, (e) => e.who === S)[0];
      const ok = r.ok && (!st || st.result !== 'steal') && o.holder() === p.name && G.ok();
      return { ok, steal: st?.result ?? 'none', holder: o.holder(), guard: G.brief() };
    }));
  },
  async kingNoDefender() {
    return withDev(() => court({ at: { d: 26, s: 0 } }, async (o) => {
      const { sim, p, L, G } = o;
      L.rng.force(p, FORCE.king, 'win');
      const ev = listen(sim, ['chuck:dribbleKing']);
      const r = act(o, 'a2', {});
      sim.run(1.4, null, NO_STOP);
      ev.off();
      const burst = ev.of('chuck:dribbleKing', (e) => e.stage === 'burst')[0];
      const ok = r.ok && !!burst && !burst.victim && !burst.knocked && !!p.ball && o.leaks().length === 0 && G.ok();
      return { ok, r: r.ok ? 'ok' : r.reason, burst: !!burst, ball: !!p.ball, leaks: o.leaks() };
    }));
  },
  // ---------------------------------------------------------------- Let Me Cook!
  async cookRefusals() {
    const near = await court({ at: { d: 22, s: 0 } }, async (o) => {
      const r0 = act(o, 'a3', {});                         // not awakened
      o.awaken();
      const r1 = act(o, 'a3', {});                         // nobody in front
      return { r0: r0.reason, r1: r1.reason, ok: !r0.ok && !r1.ok && r1.reason === COOK.needFront && o.G.ok() };
    });
    // his own half (a full-court 2v2: practice has no halves - the nearer rim is always his)
    const own = await (async () => {
      const sim = await makeSim({ seed: 5, mode: '2v2', play: true, you: { style: 'chuck', brain: 'idle' } });
      try {
        const m = sim.match, pl = sim.play, L = sim.layer, E = L.engine, p = sim.you;
        sim.until(() => m.state === 'live', 8);
        for (const a of sim.world.athletes) if (a !== p) a.ctrl = new ScriptedController(() => ({}));
        const h = E.attackHoop(p), mid = (sim.world.hoops[0].x + sim.world.hoops[1].x) / 2;
        pl.ball.restart(p, { why: 'test' });
        place(sim, p, mid + h.dir * 10, h.y, h.dir > 0 ? Math.PI : 0);
        const q = E.opponentsOf(p)[0];
        place(sim, q, mid + h.dir * 6, h.y, h.dir > 0 ? 0 : Math.PI);
        sim.run(0.1, null, NO_STOP);
        L.meters.add(p, 'awaken', 1); L.activate(p, 'awaken'); sim.run(3.6, null, NO_STOP);
        place(sim, p, mid + h.dir * 10, h.y, h.dir > 0 ? Math.PI : 0); place(sim, q, mid + h.dir * 6, h.y, h.dir > 0 ? 0 : Math.PI);
        if (!p.ball) pl.ball.restart(p, { why: 'test' });
        sim.run(0.05, null, NO_STOP);
        const r = L.activate(p, 'a3', {});
        return { half: E.half(p), r: r.ok ? 'ok' : r.reason, ok: !r.ok && r.reason === COOK.needHalf };
      } finally { sim.dispose(); }
    })();
    return { ok: near.ok && own.ok, near, own };
  },
  // winning: held through six crossovers, the defender goes down, the step back, a sure shot the world scores once
  async cookWin() {
    return withDev(() => court({ at: { d: 25, s: 0 }, others: [{ name: 'A', d: 20.5, s: 0 }] }, async (o) => {
      const { sim, p, L, A, G } = o;
      o.awaken();
      L.rng.force(p, FORCE.cook, 'win');
      const ev = listen(sim, ['chuck:letMeCook', EV.ANKLE, EV.BALL_SCORE]);
      const r = act(o, 'a3', {});
      let aHeld = 0;
      sim.hooks.frame.push(() => { if (L.status.noControl(A)) aHeld++; });
      sim.run(4.5, null, NO_STOP);
      ev.off();
      const st = ev.of('chuck:letMeCook').map((e) => e.stage);
      const score = ev.of(EV.BALL_SCORE)[0], crosses = st.filter((s) => s === 'cross').length;
      const ok = r.ok && crosses === 6 && st.includes('giveUp') && ev.of(EV.ANKLE, (e) => e.who === A).length > 0 && st.includes('release') && !!score
        && ev.of(EV.BALL_SCORE).length === 1 && aHeld > 30 && st.includes('score') && !o.running('chuck.letMeCook') && o.leaks().length === 0 && G.ok();
      return { ok, r: r.ok ? 'ok' : r.reason, stages: st, crosses, scored: !!score, pts: score?.pts ?? null, aHeld, uses: L.abilities.usesLeft(p, 'chuck.letMeCook'), awake: !!p.anime.awaken.active, leaks: o.leaks(), guard: G.brief() };
    }));
  },
  // losing: slow beats, the brick off the front iron and back onto his head; no points; he keeps the ball
  async cookLose() {
    return withDev(() => court({ at: { d: 25, s: 0 }, others: [{ name: 'A', d: 20.5, s: 0 }] }, async (o) => {
      const { sim, p, L, A, G } = o;
      o.awaken();
      L.rng.force(p, FORCE.cook, 'lose');
      const ev = listen(sim, ['chuck:letMeCook', EV.ANKLE, EV.BALL_SCORE]);
      const r = act(o, 'a3', {});
      sim.run(5, null, NO_STOP);
      ev.off();
      const st = ev.of('chuck:letMeCook').map((e) => e.stage);
      const ok = r.ok && st.filter((s) => s === 'stumble').length === COOK.loseBeats.length && st.includes('brick') && st.includes('iron') && st.includes('bonk')
        && ev.of(EV.BALL_SCORE).length === 0 && ev.of(EV.ANKLE, (e) => e.who === A).length === 0 && o.holder() === p.name && !o.running('chuck.letMeCook') && o.leaks().length === 0 && G.ok();
      return { ok, r: r.ok ? 'ok' : r.reason, stages: st, holder: o.holder(), leaks: o.leaks(), guard: G.brief() };
    }));
  },
  // the Awakening has no condition (no ball needed); its cinematic hold is the live script's length
  async awakenNoBall() {
    return court({ ball: false, at: { d: 30, s: 0 } }, async (o) => {
      const { p, L } = o;
      const r = o.awaken();
      const ok = r.ok && !!p.anime.awaken.active && L.styleOf(p).awakening.hold === 3.4;
      return { ok, r: r.ok ? 'ok' : r.reason, awake: !!p.anime.awaken.active };
    });
  },
  async determinismHash() {
    const once = async () => withDev(() => court({ seed: 11, at: { d: 22, s: -4 }, others: [{ name: 'A', d: 18, s: -4 }] }, async (o) => {
      const { sim, p, pl } = o;
      const ev = listen(sim, ['chuck:heatCheck', 'chuck:dribbleKing', 'chuck:letMeCook', EV.STEAL, EV.ANKLE, EV.BALL_SCORE, EV.LOOSE]);
      act(o, 'a2', {});                                    // the seeded roll (no force)
      sim.run(2.5, null, NO_STOP);
      if (!p.ball) pl.ball.restart(p, { why: 'test' });
      o.put(p, { d: 14, s: 2 }); sim.run(0.1, null, NO_STOP);
      act(o, 'a1', {});
      sim.run(3.5, null, NO_STOP);
      if (!p.ball) pl.ball.restart(p, { why: 'test' });
      o.put(p, { d: 24, s: 0 }); o.put(o.A, { d: 19.5, s: 0 });
      o.awaken();
      act(o, 'a3', {});
      sim.run(4, null, NO_STOP);
      ev.off();
      const log = ev.map((e) => `${e.type}:${e.stage || e.result || e.state || ''}:${r3(e.t)}`);
      for (const a of sim.world.athletes) log.push(`${a.name}:${r3(a.pos.x)},${r3(a.pos.y)}`);
      let hsh = 2166136261;
      for (const ch of log.join('|')) { hsh ^= ch.charCodeAt(0); hsh = Math.imul(hsh, 16777619) >>> 0; }
      return { hsh, n: log.length };
    }));
    const a = await once(), b = await once();
    return { ok: a.hsh === b.hsh && a.n > 10, a, b };
  },
  // nothing of Chuck's is left behind: after each move, after the Awakening ends, and when the match stops mid-move
  async noLeaks() {
    return withDev(() => court({ at: { d: 25, s: 0 }, others: [{ name: 'A', d: 20.5, s: 0 }] }, async (o) => {
      const { sim, p, L, G } = o;
      o.awaken();
      L.rng.force(p, FORCE.cook, 'lose');
      act(o, 'a3', {});
      sim.run(0.6, null, NO_STOP);
      sim.layer.engine.knockdown(p, 1, null, { by: o.A, source: 'test' });   // interrupted mid-cook
      sim.run(2.5, null, NO_STOP);
      const mid = o.leaks();
      L.meters.endAwaken(p, 'test');
      sim.run(0.5, null, NO_STOP);
      const ok = mid.length === 0 && o.leaks().length === 0 && !L.status.noControl(o.A) && G.ok();
      return { ok, mid, after: o.leaks(), aHeld: L.status.noControl(o.A), guard: G.brief() };
    }));
  },
};
