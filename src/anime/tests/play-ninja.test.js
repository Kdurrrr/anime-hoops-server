// NINJA on the play layer (request 13 s.19; docs/anime/ninja.md): Clone Blitz (four play.actors copies of the real
// player, the burst with the ball, the copies gone after; Ninja Step only near the rim), Ninja Step (the blink back
// beyond the arc and the shot), Shadow Block (an enemy shot in the air knocked away: EV.BLOCK, never scored; the
// footage's toasts), Shadow Relay (the one ball tossed ahead and caught on the run; the fade or the launch after),
// Ninja Run, Steal Cutscene, Tail Dribble and Nine Tails (forms with tail props, Tail Bomb on C, the ball ends it),
// the Clone Zone (a copy on a shot), a determinism hash and the no-leak checks. Every sim test watches the ball.
import { makeSim } from './harness.js';
import { ACT, EV } from '../play/contracts.js';
import { SHOOT_EV, rimOf } from '../play/shoot.js';
import { ScriptedController } from '../../control/scripted.js';
import { P } from '../parity/index.js';
import { BLITZ, STEP, SHADOW, RELAY, RUN, TAILDRIB, NINE } from '../styles/ninja/config.js';

const N = await import('../styles/ninja/index.js');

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
async function court({ seed = 7, ball = false, at = { d: 25, s: 0 }, others = [], style = 'ninja' } = {}, fn) {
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
    out.awaken = () => { L.meters.add(p, 'awaken', 1); const r = L.activate(p, 'awaken'); sim.run(1.6, null, NO_STOP); return r; };
    out.statuses = (q = p) => (q.anime?.statuses || []).filter((s) => String(s.id).startsWith('ninja.') || String(s.source || '').startsWith('ninja.')).map((s) => s.id);
    return await fn(out);
  } finally { sim.dispose(); }
}
async function team({ seed = 5, ball = true, at = { d: 15, s: 0 } } = {}, fn) {
  const sim = await makeSim({ seed, mode: '2v2', play: true, you: { style: 'ninja', brain: 'idle' } });
  try {
    const m = sim.match, pl = sim.play, L = sim.layer, E = L.engine, p = sim.you;
    sim.until(() => m.state === 'live', 8);
    for (const a of sim.world.athletes) if (a !== p) a.ctrl = new ScriptedController(() => ({}));
    if (p.anime?.style?.id !== 'ninja') L.equip(p, 'ninja');
    const h = E.attackHoop(p), c = rimOf(h), mid = (sim.world.hoops[0].x + sim.world.hoops[1].x) / 2;
    const pos = (o) => ({ x: h.x + h.dir * o.d, y: c.y + (o.s || 0) });
    const others = sim.world.athletes.filter((a) => a !== p);
    if (ball) pl.ball.restart(p, { why: 'test' });
    place(sim, p, pos(at).x, pos(at).y, Math.atan2(c.y - pos(at).y, c.x - pos(at).x));
    others.forEach((a, i) => place(sim, a, mid + h.dir * (10 + i * 6) * (i % 2 ? 1 : -1), c.y + (i % 2 ? 18 : -18), 0));
    sim.run(0.1, null, NO_STOP);
    const out = { sim, m, pl, L, E, p, h, c, mid, others, pos, G: guard(sim) };
    out.team = m.teamOf(p);
    out.opps = others.filter((a) => m.teamOf(a) !== out.team);
    out.score = () => m.score[out.team];
    out.holder = () => pl.holder();
    out.statusesOf = (q) => (q.anime?.statuses || []).filter((x) => String(x.id).startsWith('ninja.') || String(x.source || '').startsWith('ninja.')).map((x) => x.id);
    return await fn(out);
  } finally { sim.dispose(); }
}
const stages = (ev, type) => ev.filter((e) => e.type === type).map((e) => e.stage);
const cdOf = (L, p, slot) => L.state(p).slots[slot].cd;
const fu = (p, slot) => p.anime?.slots?.[slot]?.followup?.id ?? null;
const rimD = (o) => { const c = rimOf(o.h); return D2(c, o.p.pos); };

export const tests = {
  // ---------------------------------------------------------------- C on ball: CLONE BLITZ
  // far from the rim: four copies of HIM (play.actors, cosmetic) beside him through the burst, he moves on with the
  // ball, the copies are gone after; no Ninja Step out there
  async blitzCopies() {
    return court({ ball: true, at: { d: 40, s: 0 }, others: [{ name: 'D', d: 34, s: 0, team: 1 }] }, async (o) => {
      const { sim, p, L, pl, G } = o;
      const ev = listen(sim, ['ninja:cloneBlitz']);
      const p0 = { x: p.pos.x, y: p.pos.y };
      const r = L.activate(p, 'a1', { dir: { x: 0, y: 1 } });
      sim.run(0.25, null, NO_STOP);
      const mid = pl.actors.of(p).map((A) => ({ kind: A.kind, src: A.source, d: r3(D2(A.pos, p.pos)) }));
      sim.run(0.8, null, NO_STOP);
      ev.off();
      const moved = D2(p0, p.pos), st = stages(ev, 'ninja:cloneBlitz');
      const ok = r.ok && mid.length === BLITZ.clones && mid.every((a) => a.kind === 'cosmetic' && a.d > 1.5) && moved > BLITZ.len * 0.7 && !!p.ball
        && pl.actors.of(p).length === 0 && st.join() === 'gather,dash,pop' && fu(p, 'a1') === null && cdOf(L, p, 'a1') > 15 && G.ok();
      return { ok, r: r.ok || r.reason, mid, moved: r3(moved), st, fu: fu(p, 'a1'), guard: G.brief() };
    });
  },
  // near the rim it opens NINJA STEP; using it blinks him back beyond the arc and shoots (a 3 if it goes in)
  async blitzNinjaStep() {
    return team({ ball: true, at: { d: 24, s: 0 } }, async (o) => {
      const { sim, p, L, G } = o;
      const ev = listen(sim, ['ninja:cloneBlitz', 'ninja:ninjaStep', SHOOT_EV.RELEASE]);
      const r = L.activate(p, 'a1', { dir: { x: 0, y: 1 } });
      sim.run(0.85, null, NO_STOP);
      const f = fu(p, 'a1'), dNear = rimD(o), s0 = o.score();
      const r2 = L.activate(p, 'a1');
      sim.run(0.35, null, NO_STOP);
      const dBack = rimD(o);
      sim.run(3, null, NO_STOP);
      ev.off();
      const rel = ev.some((e) => e.type === SHOOT_EV.RELEASE && e.who === p), made = o.score() - s0;
      const ok = r.ok && f === 'ninja.ninjaStep' && dNear <= BLITZ.stepD && r2.ok && dBack > 23.75 && dBack < STEP.backD + 1 && rel && (made === 0 || made === 3) && G.ok();
      return { ok, r: r.ok || r.reason, f, dNear: r3(dNear), r2: r2.ok || r2.reason, dBack: r3(dBack), rel, made, guard: G.brief() };
    });
  },
  // ---------------------------------------------------------------- C off ball: SHADOW BLOCK
  // M shoots; Ninja (10 ft away) presses C: he appears at the ball, knocks it away (EV.BLOCK, a loose ball, no score)
  async shadowBlocks() {
    return court({ at: { d: 16, s: -6 }, others: [{ name: 'M', d: 22, s: 4, team: 1, ball: true }] }, async (o) => {
      const { sim, p, L, pl, M, G, h } = o;
      const ev = listen(sim, ['ninja:shadowBlock', EV.BLOCK, SHOOT_EV.RELEASE, SHOOT_EV.SCORED]);
      const pre = L.activate(p, 'a1');
      const c = h.rimCenter();
      const sh = pl.shoot.begin(M, { aim: { x: c.x, y: c.y }, hold: true });
      let r = null;
      sim.run(2.5, () => { if (!r && ev.some((e) => e.type === SHOOT_EV.RELEASE && e.who === M)) { sim.run(0.05, null, NO_STOP); r = L.activate(p, 'a1'); } }, NO_STOP);
      ev.off();
      const st = stages(ev, 'ninja:shadowBlock');
      const ok = !pre.ok && pre.reason === SHADOW.toastHeld && sh.ok && r?.ok && st.includes('vortex') && st.includes('block')
        && ev.some((e) => e.type === EV.BLOCK && e.who === p && e.shooter === M) && !ev.some((e) => e.type === SHOOT_EV.SCORED) && G.ok() && cdOf(L, p, 'a1') > 20;
      return { ok, pre: pre.reason, sh: sh.ok, r: r && (r.ok || r.reason), st, guard: G.brief() };
    });
  },
  // too far from the shot: the footage's toast, nothing spent
  async shadowTooFar() {
    return court({ at: { d: 50, s: 20 }, others: [{ name: 'M', d: 20, s: -4, team: 1, ball: true }] }, async (o) => {
      const { sim, p, L, pl, M, h } = o;
      const c = h.rimCenter();
      pl.shoot.begin(M, { aim: { x: c.x, y: c.y }, hold: true });
      let r = null;
      sim.run(2.0, () => { if (!r && !M.ball && sim.balls.some((b) => b.shot && !b.shot.judged)) r = L.activate(p, 'a1'); }, NO_STOP);
      return { ok: !!r && !r.ok && r.reason === SHADOW.toastFar && cdOf(L, p, 'a1') === 0, r: r?.reason };
    });
  },
  // ---------------------------------------------------------------- V on ball: SHADOW RELAY
  // far out: the ball tossed ahead and caught on the run (the same ball, never two), a cine copy at the catch point;
  // NINJA FADE follows; from close, SHADOW LAUNCH
  async relayCatchFade() {
    return court({ ball: true, at: { d: 50, s: 0 }, others: [{ name: 'D', d: 44, s: 1, team: 1 }] }, async (o) => {
      const { sim, p, L, pl, G, h } = o;
      const ev = listen(sim, ['ninja:shadowRelay', 'play:aerial.catch', 'actor:spawn']);
      const p0 = { x: p.pos.x, y: p.pos.y };
      const r = L.activate(p, 'a2', { dir: { x: -h.dir, y: 0 } });
      sim.run(2.2, null, NO_STOP);
      ev.off();
      const st = stages(ev, 'ninja:shadowRelay'), copy = ev.some((e) => e.type === 'actor:spawn' && e.kind === 'cine' && e.source === N.RELAY_SRC);
      const ok = r.ok && st.join() === 'flash,toss,catch' && !!p.ball && D2(p0, p.pos) > RELAY.len * 0.7 && copy && fu(p, 'a2') === 'ninja.ninjaFade' && pl.actors.of(p).length === 0 && G.ok();
      return { ok, r: r.ok || r.reason, st, moved: r3(D2(p0, p.pos)), copy, fu: fu(p, 'a2'), guard: G.brief() };
    });
  },
  async relayLaunch() {
    return team({ ball: true, at: { d: 26, s: 0 } }, async (o) => {
      const { sim, p, L, G } = o;
      const ev = listen(sim, ['ninja:shadowRelay', 'ninja:shadowLaunch']);
      const r = L.activate(p, 'a2');
      sim.run(2.0, null, NO_STOP);
      const f = fu(p, 'a2'), s0 = o.score();
      const r2 = L.activate(p, 'a2');
      sim.run(3, null, NO_STOP);
      ev.off();
      const ok = r.ok && f === 'ninja.shadowLaunch' && r2.ok && stages(ev, 'ninja:shadowLaunch').includes('launch') && o.score() - s0 >= 0 && G.ok();
      return { ok, r: r.ok || r.reason, f, r2: r2.ok || r2.reason, st: stages(ev, 'ninja:shadowLaunch'), pts: o.score() - s0, guard: G.brief() };
    });
  },
  // ---------------------------------------------------------------- V off ball: NINJA RUN
  async ninjaRun() {
    return court({ at: { d: 40, s: 0 } }, async (o) => {
      const { sim, p, L } = o;
      const run0 = P('move.run', p);
      const r = L.activate(p, 'a2');
      sim.run(0.2, null, NO_STOP);
      const mid = r3(P('move.run', p) / run0);
      sim.run(RUN.dur, null, NO_STOP);
      const after = r3(P('move.run', p) / run0);
      return { ok: r.ok && mid === RUN.speed && after === 1 && !o.statuses().includes(N.RUN_STATUS), r: r.ok || r.reason, mid, after };
    });
  },
  // ---------------------------------------------------------------- the Awakening and its moves
  // the Awakening needs no ball; with it, the carrier near Ninja's hoop: STEAL CUTSCENE (the copies round him, the steal)
  async awakenAndCutscene() {
    return team({ ball: false, at: { d: 60, s: 0 } }, async (o) => {
      const { sim, p, L, pl, G, h, others } = o;
      const q = o.opps[0];
      // q attacks the other hoop: put him 10 ft from it, Ninja 12 ft from him
      const qh = L.engine.attackHoop(q), qc = rimOf(qh);
      place(sim, q, qc.x + qh.dir * 10, qc.y, 0);
      place(sim, p, qc.x + qh.dir * 20, qc.y + 4, 0);
      pl.ball.restart(q, { why: 'test' }); sim.run(0.2, null, NO_STOP);
      L.meters.add(p, 'awaken', 1); const aw = L.activate(p, 'awaken'); sim.run(1.6, null, NO_STOP);
      const ev = listen(sim, ['ninja:stealCutscene', 'actor:spawn']);
      const r = L.activate(p, 'a1');
      sim.run(0.6, null, NO_STOP);
      const copies = pl.actors.of(p).length;
      sim.run(2.2, null, NO_STOP);
      ev.off();
      void h; void others;
      const ok = aw.ok && r.ok && copies === 4 && stages(ev, 'ninja:stealCutscene').join() === 'slash,swarm,smash' && o.holder() === p && pl.actors.of(p).length === 0 && G.ok();
      return { ok, aw: aw.ok || aw.reason, r: r.ok || r.reason, copies, st: stages(ev, 'ninja:stealCutscene'), holder: o.holder()?.name, guard: G.brief() };
    });
  },
  // the Awakening is refused with the ball; TAIL DRIBBLE: a form with three tails, faster run and dribble for 10 s
  async tailDribble() {
    return court({ ball: true, at: { d: 30, s: 0 } }, async (o) => {
      const { sim, p, L, pl } = o;
      L.meters.add(p, 'awaken', 1);
      const refused = L.activate(p, 'awaken');
      const b = p.ball; pl.ball.loose(p, { by: p, why: 'loose', vel: { vx: 0, vy: 0, vz: 0 } }); void b;
      sim.run(0.1, null, NO_STOP);
      const aw = L.activate(p, 'awaken'); sim.run(1.6, null, NO_STOP);
      pl.ball.restart(p, { why: 'test' }); sim.run(0.2, null, NO_STOP);
      const run0 = P('move.run', p) / 1;
      const r = L.activate(p, 'a1'); sim.run(0.4, null, NO_STOP);
      const F = pl.forms.of(p).find((f) => f.id === N.TAIL_STATUS), tails = F?.props?.[0]?.n ?? 0;
      const mul = r3(P('dribble.speedMul', p));
      sim.run(TAILDRIB.dur, null, NO_STOP);
      const off = !pl.forms.has(p, N.TAIL_STATUS) && !o.statuses().includes(N.TAIL_STATUS);
      const ok = !refused.ok && aw.ok && r.ok && tails === TAILDRIB.tails && F?.props?.[0]?.kind === 'ninja.tails' && mul === TAILDRIB.dribble && off;
      return { ok, refused: refused.reason, aw: aw.ok || aw.reason, r: r.ok || r.reason, tails, mul, off, run0: r3(run0) };
    });
  },
  // NINE TAILS (off ball): nine tails, C = TAIL BOMB (stuns those close where it bursts); picking up the ball ends it
  async nineTailsBomb() {
    return court({ at: { d: 30, s: 0 }, others: [{ name: 'Q', d: 16, s: 0, team: 1 }] }, async (o) => {
      const { sim, p, L, pl, Q, h } = o;
      o.awaken();
      const ball = !!p.ball;
      const r = L.activate(p, 'a3'); sim.run(0.5, null, NO_STOP);
      const F = pl.forms.of(p).find((f) => f.id === N.NINE_STATUS), slot = L.state(p).slots.a1.id ?? p.anime.slots.a1.override?.id;
      const b = L.activate(p, 'a1', { dir: { x: -h.dir, y: 0 } }); sim.run(1.0, null, NO_STOP);
      const stunned = (Q.anime?.statuses || []).some((x) => x.cat === 'stun' && x.source === 'ninja.tailBomb');
      pl.ball.restart(p, { why: 'test' }); sim.run(0.3, null, NO_STOP);
      const gone = !pl.forms.has(p, N.NINE_STATUS) && !o.statuses().includes(N.NINE_STATUS) && p.anime.slots.a1.override == null;
      const ok = !ball && r.ok && F?.props?.[0]?.n === NINE.tails && slot === 'ninja.tailBomb' && b.ok && stunned && gone;
      return { ok, r: r.ok || r.reason, tails: F?.props?.[0]?.n, slot, b: b.ok || b.reason, stunned, gone };
    });
  },
  // ---------------------------------------------------------------- T: Zone CLONE
  async cloneZone() {
    return court({ ball: true, at: { d: 22, s: 0 } }, async (o) => {
      const { sim, p, L, pl, G, h } = o;
      const run0 = P('move.run', p);
      L.meters.add(p, 'zone', 1); const z = L.activate(p, 'zone'); sim.run(0.1, null, NO_STOP);
      const spd = r3(P('move.run', p) / run0);
      const ev = listen(sim, ['ninja:clone']);
      const c = h.rimCenter();
      pl.shoot.begin(p, { aim: { x: c.x, y: c.y }, hold: true, dir: { x: 0, y: 0 } });
      sim.run(0.3, null, NO_STOP);
      const copies = pl.actors.of(p).filter((A) => A.source === N.CLONE_SRC).length;
      sim.run(2, null, NO_STOP);
      L.meters.endZone(p, 'test'); sim.run(0.1, null, NO_STOP);
      ev.off();
      const ok = z.ok && spd > 1 && copies === 1 && ev.some((e) => e.stage === 'copy') && o.statuses().length === 0 && pl.actors.of(p).length === 0 && G.ok();
      return { ok, z: z.ok || z.reason, spd, copies, statuses: o.statuses(), guard: G.brief() };
    });
  },
  // ---------------------------------------------------------------- determinism and leaks
  async determinism() {
    const runOnce = () => team({ seed: 21, ball: true, at: { d: 30, s: 3 } }, async (o) => {
      const { sim, p, L } = o;
      const ev = listen(sim, ['ninja:cloneBlitz', 'ninja:shadowRelay']);
      const trace = [];
      let f = 0;
      const tick = () => { if (f++ % 6 === 0) trace.push([r3(p.pos.x), r3(p.pos.y), o.holder()?.name ?? null]); };
      L.activate(p, 'a1');
      sim.run(1.0, tick, NO_STOP);
      L.activate(p, 'a2');
      sim.run(2.2, tick, NO_STOP);
      ev.off();
      const s = JSON.stringify({ trace, ev: ev.map((e) => [e.type, e.stage ?? null, e.me ?? null, r3(e.t)]) });
      let hsh = 2166136261; for (let i = 0; i < s.length; i++) { hsh ^= s.charCodeAt(i); hsh = Math.imul(hsh, 16777619) >>> 0; }
      return { hsh, n: trace.length, events: ev.length };
    });
    const a = await runOnce(), b = await runOnce();
    return { ok: a.hsh === b.hsh && a.n > 30 && a.events >= 5, a, b };
  },
  async noLeaks() {
    return team({ ball: false, at: { d: 26, s: 0 } }, async (o) => {
      const { sim, p, L, pl } = o;
      const all = () => sim.world.athletes.flatMap((a) => o.statusesOf(a).map((id) => `${a.name}:${id}`));
      const out = {};
      pl.ball.restart(o.opps[0], { why: 'test' }); sim.run(0.1, null, NO_STOP);
      L.meters.add(p, 'awaken', 1); out.aw = L.activate(p, 'awaken').ok; sim.run(1.6, null, NO_STOP);
      out.nine = L.activate(p, 'a3').ok; sim.run(0.5, null, NO_STOP);
      L.meters.add(p, 'zone', 1); out.zone = L.activate(p, 'zone').ok; sim.run(0.2, null, NO_STOP);
      out.mid = { statuses: all().length, forms: pl.forms.of(p).length };
      L.cleanupSource(p, 'leave'); L.unequip(p); sim.run(0.1, null, NO_STOP);
      out.leave = { statuses: all(), actors: pl.actors.list().length, forms: pl.forms.of(p).length, runs: (p.anime?.runs || []).filter((r) => !r.done).length, R: pl.reserve.list().length };
      const ok = out.aw && out.nine && out.zone && out.mid.statuses >= 2 && out.mid.forms === 1 && out.leave.statuses.length === 0 && out.leave.actors === 0 && out.leave.forms === 0 && out.leave.runs === 0 && out.leave.R === 0;
      return { ok, ...out };
    });
  },
};
void ACT;
