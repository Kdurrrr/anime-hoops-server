// GHOUL on the play layer (request 13 s.21; docs/anime/ghoul.md): Tendril Rampage (the dash past the man in front, his
// stun, the footage's toasts; Tendril Fade near the hoop), Hungered Pressure (the medium-range steal and the dash),
// Kagune Leap (the long dash; off the ball on his own half, the steal at its end and Kagune Drive), the Awakening (no
// ball; four kagune for the emergence only), Predator's Grasp, Centipede Fastbreak (the steal and the far-rim shot
// worth 3 through play.score), the HUNGER Zone (the cooldown feed), a determinism hash and the no-leak checks.
import { makeSim } from './harness.js';
import { probeAt, refusedOrPunish } from './q14-probe.js';
import { ACT } from '../play/contracts.js';
import { SHOOT_EV, rimOf } from '../play/shoot.js';
import { ScriptedController } from '../../control/scripted.js';
import { P } from '../parity/index.js';
import { RAMPAGE, PRESSURE, LEAP, GRASP, CENTIPEDE, HUNGER } from '../styles/ghoul/config.js';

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
// a 2v2 match, everyone else still. at: Ghoul's spot { d, s } from the rim he ATTACKS; opp: the first opponent's spot
// { d, s } from the rim THAT opponent attacks (= the one Ghoul defends), with the ball when oppBall
async function team({ seed = 5, ball = false, at = { d: 15, s: 0 }, opp = null, oppBall = false, near = null } = {}, fn) {
  const sim = await makeSim({ seed, mode: '2v2', play: true, you: { style: 'ghoul', brain: 'idle' } });
  try {
    const m = sim.match, pl = sim.play, L = sim.layer, E = L.engine, p = sim.you;
    sim.until(() => m.state === 'live', 8);
    for (const a of sim.world.athletes) if (a !== p) a.ctrl = new ScriptedController(() => ({}));
    if (p.anime?.style?.id !== 'ghoul') L.equip(p, 'ghoul');
    const h = E.attackHoop(p), c = rimOf(h), mid = (sim.world.hoops[0].x + sim.world.hoops[1].x) / 2;
    const others = sim.world.athletes.filter((a) => a !== p);
    const out = { sim, m, pl, L, E, p, h, c, mid, others, G: null };
    out.team = m.teamOf(p);
    out.opps = others.filter((a) => m.teamOf(a) !== out.team);
    const q = out.opps[0], qh = E.attackHoop(q), qc = rimOf(qh);
    out.q = q; out.qc = qc;
    out.pos = (o) => ({ x: h.x + h.dir * o.d, y: c.y + (o.s || 0) });
    out.qpos = (o) => ({ x: qh.x + qh.dir * o.d, y: qc.y + (o.s || 0) });
    others.forEach((a, i) => place(sim, a, mid + h.dir * (10 + i * 6) * (i % 2 ? 1 : -1), c.y + (i % 2 ? 24 : -24), 0));
    const pa = near ? out.qpos(near) : out.pos(at);
    place(sim, p, pa.x, pa.y, Math.atan2(c.y - pa.y, c.x - pa.x));
    if (opp) { const a = out.qpos(opp); place(sim, q, a.x, a.y, Math.atan2(pa.y - a.y, pa.x - a.x)); }
    if (ball) pl.ball.restart(p, { why: 'test' });
    else if (oppBall) pl.ball.restart(q, { why: 'test' });
    sim.run(0.1, null, NO_STOP);
    out.G = guard(sim);
    out.score = () => m.score[out.team];
    out.holder = () => pl.holder();
    out.awaken = () => { L.meters.add(p, 'awaken', 1); const r = L.activate(p, 'awaken'); sim.run(3.4, null, NO_STOP); return r; };
    out.statusesOf = (a) => (a.anime?.statuses || []).filter((x) => String(x.id).startsWith('ghoul.') || String(x.source || '').startsWith('ghoul.')).map((x) => x.id);
    return await fn(out);
  } finally { sim.dispose(); }
}
const stages = (ev, type) => ev.filter((e) => e.type === type).map((e) => e.stage);
const cdOf = (L, p, slot) => L.state(p).slots[slot].cd;
const fu = (p, slot) => p.anime?.slots?.[slot]?.followup?.id ?? null;
const stunnedBy = (q, src) => (q.anime?.statuses || []).some((x) => x.cat === 'stun' && x.source === src);
// the court length between the rims: an opponent's spot `d` from his rim and Ghoul's spot from his own
const PLACE = (o, q, at) => { const a = o.pos(at); place(o.sim, q, a.x, a.y, Math.atan2(o.p.pos.y - a.y, o.p.pos.x - a.x)); };

export const tests = {
  // ---------------------------------------------------------------- C on ball: TENDRIL RAMPAGE
  // on their half, the man 6 ft in front: he tears past him with the ball; the man is stunned; far from the rim: no fade
  async rampagePast() {
    return team({ ball: true, at: { d: 34, s: 0 } }, async (o) => {
      const { sim, p, L, q, G } = o;
      PLACE(o, q, { d: 28, s: 1 }); sim.run(0.05, null, NO_STOP);
      const ev = listen(sim, ['ghoul:tendrilRampage']);
      const r = L.activate(p, 'a1');
      let stun = false;
      sim.run(0.9, () => { if (stunnedBy(q, 'ghoul.tendrilRampage')) stun = true; }, NO_STOP);
      ev.off();
      const past = D2(p.pos, o.c) < D2(q.pos, o.c);
      const ok = r.ok && stages(ev, 'ghoul:tendrilRampage').join() === 'lash,dash,past' && stun && past && !!p.ball && fu(p, 'a1') === null && cdOf(L, p, 'a1') > 15 && G.ok();
      return { ok, r: r.ok || r.reason, st: stages(ev, 'ghoul:tendrilRampage'), stun, past, guard: G.brief() };
    });
  },
  // the footage's toasts: nobody in front; on his own half
  async rampageToasts() {
    const a = await team({ ball: true, at: { d: 30, s: 0 } }, async (o) => { const r = o.L.activate(o.p, 'a1'); return r.reason; });
    const b = await team({ ball: true, at: { d: 70, s: 0 } }, async (o) => { const r = o.L.activate(o.p, 'a1'); return r.reason; });
    return { ok: a === RAMPAGE.toastFront && b === RAMPAGE.toastSide, a, b };
  },
  // close to the rim it opens TENDRIL FADE: the step back and the jumper
  async rampageFade() {
    return team({ ball: true, at: { d: 20, s: 0 } }, async (o) => {
      const { sim, p, L, q, G } = o;
      PLACE(o, q, { d: 15, s: 1 }); sim.run(0.05, null, NO_STOP);
      const ev = listen(sim, [SHOOT_EV.RELEASE, 'ghoul:tendrilFade']);
      const r = L.activate(p, 'a1'); sim.run(0.7, null, NO_STOP);
      const f = fu(p, 'a1');
      const r2 = L.activate(p, 'a1'); sim.run(2.5, null, NO_STOP);
      ev.off();
      const ok = r.ok && f === 'ghoul.tendrilFade' && r2.ok && ev.some((e) => e.type === SHOOT_EV.RELEASE && e.who === p) && G.ok();
      return { ok, r: r.ok || r.reason, f, r2: r2.ok || r2.reason, guard: G.brief() };
    });
  },
  // ---------------------------------------------------------------- C off ball: HUNGERED PRESSURE
  async pressureSteal() {
    const far = await team({ near: { d: 30, s: 0 }, opp: { d: 10, s: 0 }, oppBall: true }, async (o) => o.L.activate(o.p, 'a1').reason);
    return team({ near: { d: 19, s: 0 }, opp: { d: 10, s: 0 }, oppBall: true }, async (o) => {
      const { sim, p, L, G } = o;
      const ev = listen(sim, ['ghoul:hungeredPressure']);
      const r = L.activate(p, 'a1');
      sim.run(0.25, null, NO_STOP);
      const at0 = { x: p.pos.x, y: p.pos.y };
      sim.run(0.6, null, NO_STOP);
      ev.off();
      const ok = far === PRESSURE.toast && r.ok && o.holder() === p && stages(ev, 'ghoul:hungeredPressure').join() === 'lunge,steal,dash' && D2(at0, p.pos) > PRESSURE.len * 0.6 && G.ok();
      return { ok, far, r: r.ok || r.reason, holder: o.holder()?.name, st: stages(ev, 'ghoul:hungeredPressure'), dash: r3(D2(at0, p.pos)), guard: G.brief() };
    });
  },
  // ---------------------------------------------------------------- V: KAGUNE LEAP / KAGUNE DRIVE
  // off the ball on his own half, the carrier 18 ft away: the leap ends in the steal, V becomes KAGUNE DRIVE; the drive
  // dashes on with the ball and stuns the man close to where it stops
  async leapStealDrive() {
    return team({ near: { d: 28, s: 0 }, opp: { d: 10, s: 0 }, oppBall: true }, async (o) => {
      const { sim, p, L, G } = o;
      const ev = listen(sim, ['ghoul:kaguneLeap', 'ghoul:kaguneDrive']);
      const r = L.activate(p, 'a2'); sim.run(0.75, null, NO_STOP);
      const stole = o.holder() === p, f = fu(p, 'a2');
      const at0 = { x: p.pos.x, y: p.pos.y };
      const r2 = L.activate(p, 'a2'); sim.run(0.6, null, NO_STOP);
      ev.off();
      const ok = r.ok && stole && f === 'ghoul.kaguneDrive' && r2.ok && D2(at0, p.pos) > 10 && !!p.ball && stages(ev, 'ghoul:kaguneDrive').join() === 'drive,stun' && G.ok();
      return { ok, r: r.ok || r.reason, stole, f, r2: r2.ok || r2.reason, drive: r3(D2(at0, p.pos)), st: stages(ev, 'ghoul:kaguneLeap'), guard: G.brief() };
    });
  },
  // with the ball: a long dash (no steal); off the ball on their half: the toast
  async leapDashAndSide() {
    const side = await team({ at: { d: 30, s: 0 }, opp: { d: 10, s: 0 }, oppBall: true }, async (o) => o.L.activate(o.p, 'a2').reason);
    return team({ ball: true, at: { d: 60, s: 0 } }, async (o) => {
      const { sim, p, L, G } = o;
      const a = { x: p.pos.x, y: p.pos.y };
      const r = L.activate(p, 'a2'); sim.run(0.8, null, NO_STOP);
      const ok = side === LEAP.toastSide && r.ok && D2(a, p.pos) > LEAP.len * 0.75 && !!p.ball && G.ok();
      return { ok, side, r: r.ok || r.reason, moved: r3(D2(a, p.pos)), guard: G.brief() };
    });
  },
  // ---------------------------------------------------------------- the Awakening and its moves
  // no ball; four kagune for the emergence only; PREDATOR'S GRASP pulls the ball from a carrier 10 ft away
  async awakenGrasp() {
    return team({ near: { d: 22, s: 0 }, opp: { d: 12, s: 0 }, oppBall: true }, async (o) => {
      const { sim, p, L, pl, G } = o;
      L.meters.add(p, 'awaken', 1); const aw = L.activate(p, 'awaken'); sim.run(0.5, null, NO_STOP);
      const emerge = pl.forms.of(p).find((f) => f.id === 'ghoul.emerge')?.props?.[0]?.n ?? 0;
      sim.run(3.2, null, NO_STOP);
      const after = pl.forms.has(p, 'ghoul.emerge');
      const r = L.activate(p, 'a1'); sim.run(0.7, null, NO_STOP);
      const ok = aw.ok && emerge === 4 && !after && r.ok && o.holder() === p && G.ok();
      return { ok, aw: aw.ok || aw.reason, emerge, after, r: r.ok || r.reason, holder: o.holder()?.name, guard: G.brief() };
    });
  },
  async graspTooFar() {
    return team({ near: { d: 40, s: 0 }, opp: { d: 12, s: 0 }, oppBall: true }, async (o) => {
      o.awaken();
      const r = o.L.activate(o.p, 'a1');
      return { ok: !r.ok && r.reason === GRASP.toast, r: r.reason };
    });
  },
  // CENTIPEDE FASTBREAK: on his own half, the carrier 9 ft away: the ball taken, the far-rim launch, worth 3 when it goes
  async centipede() {
    return team({ near: { d: 20, s: 0 }, opp: { d: 11, s: 0 }, oppBall: true }, async (o) => {
      const { sim, p, L, G } = o;
      o.awaken();
      const s0 = o.score();
      const ev = listen(sim, ['ghoul:centipedeFastbreak', SHOOT_EV.RELEASE]);
      const r = L.activate(p, 'a3');
      sim.run(6, null, NO_STOP);
      ev.off();
      const st = stages(ev, 'ghoul:centipedeFastbreak'), launch = ev.find((e) => e.stage === 'launch'), pts = o.score() - s0;
      const ok = r.ok && ['grab', 'take', 'launch', 'release'].every((x) => st.includes(x)) && launch?.D > 50 && (pts === 0 || pts === CENTIPEDE.pts) && (pts === 3) === st.includes('score') && G.ok();
      return { ok, r: r.ok || r.reason, st, D: launch?.D, pts, guard: G.brief() };
    });
  },
  // q14-protect3 (n30): the kagune launch refuses an ordinary jump block and steal through its shot run (it can still
  // miss); an ability block still meets it
  async centipedeLaunchProtected() {
    return team({ near: { d: 20, s: 0 }, opp: { d: 11, s: 0 }, oppBall: true }, async (o) => {
      const { sim, p, L, G } = o;
      o.awaken();
      const pr = probeAt(sim, p, o.q, { act: ACT.SHOOT });
      const r = L.activate(p, 'a3');
      sim.run(6, null, NO_STOP); pr.off();
      const left = sim.play.protect.list(p).filter((w) => String(w.source).startsWith('ghoul.centipedeFastbreak#')).length;
      const ok = r.ok && pr.seen && pr.ordinaryBlock === 'refused' && pr.ordinarySteal === 'refused' && pr.abilityBlock === 'open' && left === 0 && G.ok();
      return { ok, r: r.ok || r.reason, probe: pr, left, guard: G.brief() };
    });
  },
  // ---------------------------------------------------------------- T: Zone HUNGER
  // faster; a steal with the roll forced (chance 1 for the test): 15% of his running cooldowns move onto the victim
  async hungerFeed() {
    const c0 = HUNGER.chance;
    HUNGER.chance = 1;
    try {
      return await team({ near: { d: 19, s: 0 }, opp: { d: 10, s: 0 }, oppBall: true }, async (o) => {
        const { sim, p, L, q } = o;
        L.equip(q, 'ghoul'); sim.run(0.05, null, NO_STOP);
        const run0 = P('move.run', p);
        L.meters.add(p, 'zone', 1); const z = L.activate(p, 'zone'); sim.run(0.1, null, NO_STOP);
        const spd = r3(P('move.run', p) / run0);
        const ev = listen(sim, ['ghoul:hunger']);
        const qa2 = cdOf(L, q, 'a2');
        const r = L.activate(p, 'a1'); sim.run(0.4, null, NO_STOP);
        ev.off();
        const feed = ev.find((e) => e.stage === 'feed'), moved = feed?.moved?.['ghoul.hungeredPressure'] ?? 0, qa1 = cdOf(L, q, 'a1');
        const ok = z.ok && spd === HUNGER.speed && r.ok && !!feed && feed.victim === q && moved > 2 && qa1 >= moved - 0.1 && qa2 === 0;
        return { ok, z: z.ok || z.reason, spd, r: r.ok || r.reason, feed: feed?.moved, qa1: r3(qa1), qa2 };
      });
    } finally { HUNGER.chance = c0; }
  },
  // ---------------------------------------------------------------- determinism and leaks
  async determinism() {
    const runOnce = () => team({ seed: 21, near: { d: 26, s: 2 }, opp: { d: 10, s: 0 }, oppBall: true }, async (o) => {
      const { sim, p, L } = o;
      const ev = listen(sim, ['ghoul:kaguneLeap', 'ghoul:kaguneDrive', 'ghoul:tendrilRampage']);
      const trace = [];
      let f = 0;
      const tick = () => { if (f++ % 6 === 0) trace.push([r3(p.pos.x), r3(p.pos.y), o.holder()?.name ?? null]); };
      L.activate(p, 'a2'); sim.run(1.0, tick, NO_STOP);
      L.activate(p, 'a2'); sim.run(1.2, tick, NO_STOP);
      ev.off();
      const s = JSON.stringify({ trace, ev: ev.map((e) => [e.type, e.stage ?? null, r3(e.t)]) });
      let hsh = 2166136261; for (let i = 0; i < s.length; i++) { hsh ^= s.charCodeAt(i); hsh = Math.imul(hsh, 16777619) >>> 0; }
      return { hsh, n: trace.length, events: ev.length };
    });
    const a = await runOnce(), b = await runOnce();
    return { ok: a.hsh === b.hsh && a.n > 20 && a.events >= 4, a, b };
  },
  async noLeaks() {
    return team({ near: { d: 30, s: 0 }, opp: { d: 10, s: 0 }, oppBall: true }, async (o) => {
      const { sim, p, L, pl } = o;
      const all = () => sim.world.athletes.flatMap((a) => o.statusesOf(a).map((id) => `${a.name}:${id}`));
      const out = {};
      L.meters.add(p, 'awaken', 1); out.aw = L.activate(p, 'awaken').ok; sim.run(0.5, null, NO_STOP);
      L.meters.add(p, 'zone', 1); out.zone = L.activate(p, 'zone').ok; sim.run(0.2, null, NO_STOP);
      out.mid = { statuses: all().length, forms: pl.forms.of(p).length };
      L.cleanupSource(p, 'leave'); L.unequip(p); sim.run(0.1, null, NO_STOP);
      out.leave = { statuses: all(), forms: pl.forms.of(p).length, runs: (p.anime?.runs || []).filter((r) => !r.done).length, R: pl.reserve.list().length };
      const ok = out.aw && out.zone && out.mid.statuses >= 1 && out.mid.forms === 2 && out.leave.statuses.length === 0 && out.leave.forms === 0 && out.leave.runs === 0 && out.leave.R === 0;
      return { ok, ...out };
    });
  },
};
