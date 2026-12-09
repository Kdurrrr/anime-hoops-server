// SKARP on the play layer (request 13 s.18; docs/anime/skarp.md): Lightning Slap (the ball knocked loose - exposed, not
// handed over - and a long ragdoll; refused with the ball, out of reach, against a protected dribble), Thunder Swarm
// (three legs of continuous travel with the ball attached, then Rumble and Flash: the layup near the rim, the assisted
// shot from range), Dash (movement only along a direction in open space; the unblockable layup near the rim, scored
// once), Thunder Clap and Flash (the long-distance steal; the interruption of a running move and of a cinematic
// transaction - every participant restored, the ball with Skarp, nothing scored; refused once the shot is up), no
// Awakening, PapayaVision (no-look sure threes; exactly three automatic ankle breaks), a determinism hash, no leaks.
// Every sim test watches the ball's integrity.
import { makeSim } from './harness.js';
import { EV, ACT, PROT, PROT_KIND } from '../play/contracts.js';
import { rimOf } from '../play/shoot.js';
import { ScriptedController } from '../../control/scripted.js';
import { SLAP, SWARM, DASH, CLAP, PAPAYA } from '../styles/skarp/config.js';

await import('../styles/skarp/index.js');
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
// a full-court team game (2v2) with every other athlete standing still (a real match)
async function team({ seed = 5, ball = true, at = { d: 15, s: 0 } } = {}, fn) {
  const sim = await makeSim({ seed, mode: '2v2', play: true, you: { style: 'skarp', brain: 'idle' } });
  try {
    const m = sim.match, pl = sim.play, L = sim.layer, E = L.engine, p = sim.you;
    sim.until(() => m.state === 'live', 8);
    for (const a of sim.world.athletes) if (a !== p) a.ctrl = new ScriptedController(() => ({}));
    if (p.anime?.style?.id !== 'skarp') L.equip(p, 'skarp');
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
    out.oppScore = () => m.score[1 - out.team];
    out.holder = () => pl.holder();
    out.give = (q, at2) => { if (at2) { const w = pos(at2); place(sim, q, w.x, w.y, Math.atan2(c.y - w.y, c.x - w.x)); } pl.ball.restart(q, { why: 'test' }); sim.run(0.1, null, NO_STOP); };
    return await fn(out);
  } finally { sim.dispose(); }
}
const stages = (ev, type) => ev.filter((e) => e.type === type).map((e) => e.stage);
const cdOf = (L, p, slot) => L.state(p).slots[slot].cd;
const cdAb = (p, id) => p.anime?.abil?.get(id)?.cd ?? 0;
const fu = (p) => p.anime?.slots?.a1?.followup?.id ?? null;

export const tests = {
  // ---------------------------------------------------------------- C off ball: LIGHTNING SLAP
  async slapKnocksLoose() {
    return team({ ball: false, at: { d: 22, s: 0 } }, async (o) => {
      const { sim, p, L, pl, G } = o, q = o.opps[0];
      o.give(q, { d: 16, s: 2 });
      const ev = listen(sim, ['skarp:lightningSlap']);
      const r = L.activate(p, 'a1');
      sim.run(SLAP.antic + SLAP.approach + SLAP.swing + 0.05, null, NO_STOP);
      const looseNow = !q.ball;
      const rag = pl.ragdoll.state(q);
      sim.run(SLAP.ragDur - 0.6, null, NO_STOP);
      const stillDown = pl.ragdoll.active().includes(q);
      sim.run(1.2, null, NO_STOP);
      ev.off();
      const st = stages(ev, 'skarp:lightningSlap'), contact = ev.find((e) => e.stage === 'contact');
      const holder = o.holder();
      // exposed, not granted: the ball came out loose (whoever picks it up), never straight into his hands
      const ok = r.ok && ['antic', 'approach', 'swing', 'contact'].every((x) => st.includes(x)) && contact?.loose && contact?.down && looseNow && !!rag
        && stillDown && holder !== q && cdAb(p, 'skarp.lightningSlap') > 50 && G.ok();
      return { ok, r: r.ok || r.reason, st, looseNow, stillDown, holder: holder?.name ?? null, cd: r3(cdAb(p, 'skarp.lightningSlap')), contact: { loose: contact?.loose, down: contact?.down }, rag: !!rag, guard: G.brief() };
    });
  },
  async slapRefusals() {
    return team({ ball: true, at: { d: 22, s: 0 } }, async (o) => {
      const { p, L, sim } = o, q = o.opps[0];
      const withBall = L.activate(p, 'a1');                                                 // (with the ball, C is Thunder Swarm)
      const isSwarm = withBall.ok && (p.anime?.runs || []).some((x) => !x.done && x.ab.id === 'skarp.thunderSwarm');
      sim.run(1.2, null, NO_STOP);
      L.abilities.resetAllCooldowns(p);
      o.give(q, { d: 5, s: 0 });
      { const w0 = o.pos({ d: 22, s: 0 }); place(sim, p, w0.x, w0.y, 0); sim.run(0.05, null, NO_STOP); }
      const far = L.activate(p, 'a1').reason;
      // a protected dribble stops the slap (its own protections: Lightning Slap is not Skarp's piercing move)
      const w = o.pos({ d: 18, s: 0 }); place(sim, q, w.x, w.y, 0);
      sim.play.protect.open(q, PROT.STEAL_ABILITY, { dur: 3, kind: PROT_KIND.DRIBBLE, source: 'test' });
      const ev = listen(sim, ['skarp:lightningSlap']);
      const r = L.activate(p, 'a1'); sim.run(1, null, NO_STOP); ev.off();
      const refused = stages(ev, 'skarp:lightningSlap').includes('refused') && !!q.ball;
      const cd = cdOf(L, p, 'a1');
      const ok = isSwarm && far === SLAP.toastFar && r.ok && refused && cd > 0 && cd <= SLAP.whiffCd + 0.01;
      return { ok, isSwarm, far, refused, cd: r3(cd) };
    });
  },
  // ---------------------------------------------------------------- C on ball: THUNDER SWARM -> RUMBLE AND FLASH
  async swarmRouteAndLayup() {
    return team({ ball: true, at: { d: 30, s: 3 } }, async (o) => {
      const { sim, p, L, G, c } = o;
      const s0 = o.score();
      const ev = listen(sim, ['skarp:thunderSwarm', 'skarp:rumbleAndFlash']);
      let maxStep = 0, last = { x: p.pos.x, y: p.pos.y }, held = 0, frames = 0, gap = 0;
      const r = L.activate(p, 'a1');
      sim.run(SWARM.crouch + SWARM.burst + SWARM.cut + SWARM.drive + SWARM.settle + 0.1, () => {
        maxStep = Math.max(maxStep, D2(p.pos, last)); last = { x: p.pos.x, y: p.pos.y }; frames++; if (p.ball) { held++; gap = Math.max(gap, D2(p.ball, p.pos)); }
      }, NO_STOP);
      const opened = fu(p), d1 = D2(p.pos, c);
      // drive on to the rim's range if the route ended short of it (the layup variant needs the rim close)
      const k = o.pos({ d: 6, s: 2 }); place(sim, p, k.x, k.y, Math.atan2(c.y - k.y, c.x - k.x));
      const r2 = L.activate(p, 'a1');
      sim.run(3, null, NO_STOP);
      ev.off();
      const st = stages(ev, 'skarp:thunderSwarm'), rs = stages(ev, 'skarp:rumbleAndFlash');
      // continuous travel: no frame moves him more than a few feet (no teleport); the ball stays with him
      const ok = r.ok && ['crouch', 'burst', 'cut', 'end'].every((x) => st.includes(x)) && opened === 'skarp.rumbleAndFlash' && maxStep < 3
        && held === frames && gap < 2.5 && r2.ok && rs.includes('layup') && o.score() - s0 === 2 && G.ok();
      return { ok, r: r.ok || r.reason, st, opened, d1: r3(d1), maxStep: r3(maxStep), held: `${held}/${frames}`, gap: r3(gap), r2: r2.ok || r2.reason, rs, pts: o.score() - s0, guard: G.brief() };
    });
  },
  async rumbleShotFromRange() {
    return team({ ball: true, at: { d: 40, s: -4 } }, async (o) => {
      const { sim, p, L, G, c } = o;
      const s0 = o.score();
      const ev = listen(sim, ['skarp:rumbleAndFlash']);
      L.activate(p, 'a1'); sim.run(0.7, null, NO_STOP);
      const k = o.pos({ d: 25, s: -6 }); place(sim, p, k.x, k.y, Math.atan2(c.y - k.y, c.x - k.x));
      const r = L.activate(p, 'a1');
      sim.run(4, null, NO_STOP);
      ev.off();
      const rs = stages(ev, 'skarp:rumbleAndFlash');
      const ok = r.ok && rs.includes('shot') && rs.includes('score') && o.score() - s0 === 3 && G.ok();
      return { ok, r: r.ok || r.reason, rs, pts: o.score() - s0, guard: G.brief() };
    });
  },
  // ---------------------------------------------------------------- V on ball: DASH
  async dashMovementOnly() {
    return team({ ball: true, at: { d: 42, s: -10 } }, async (o) => {
      const { sim, p, L, G } = o;
      const x0 = { x: p.pos.x, y: p.pos.y };
      const ev = listen(sim, ['skarp:dash']);
      // open space, sideways along the court: no opponent and no rim needed for the movement
      const r = L.activate(p, 'a2', { dir: { x: 0, y: 1 } });
      let maxStep = 0, last = { ...x0 };
      let gap = 0;
      sim.run(DASH.antic + DASH.dur + 0.2, () => { maxStep = Math.max(maxStep, D2(p.pos, last)); last = { x: p.pos.x, y: p.pos.y }; if (p.ball) gap = Math.max(gap, D2(p.ball, p.pos)); }, NO_STOP);
      ev.off();
      const moved = D2(p.pos, x0), side = p.pos.y - x0.y, st = stages(ev, 'skarp:dash');
      const ok = r.ok && moved > DASH.dist * 0.7 && side > DASH.dist * 0.6 && !!p.ball && st.includes('end') && !st.includes('layup') && maxStep < 4 && gap < 2.5 && cdOf(L, p, 'a2') > 50 && G.ok();
      return { ok, r: r.ok || r.reason, moved: r3(moved), side: r3(side), maxStep: r3(maxStep), gap: r3(gap), st, guard: G.brief() };
    });
  },
  async dashUnblockableLayup() {
    return team({ ball: true, at: { d: 26, s: 2 } }, async (o) => {
      const { sim, p, L, pl, G, c } = o, q = o.opps[0];
      const w = o.pos({ d: 3, s: 0 }); place(sim, q, w.x, w.y, 0);
      const s0 = o.score();
      const ev = listen(sim, ['skarp:dash', EV.BLOCK]);
      const r = L.activate(p, 'a2');
      // the defender at the rim jumps at the layup, again and again
      sim.run(2.6, () => { if (!q.down && !pl.actions.is(q, ACT.JUMP) && D2(p.pos, q.pos) < 8) pl.actions.start(q, ACT.JUMP, {}, { force: true }); }, NO_STOP);
      ev.off();
      const st = stages(ev, 'skarp:dash'), blocks = ev.filter((e) => e.type === EV.BLOCK).length;
      const ok = r.ok && st.includes('layup') && blocks === 0 && o.score() - s0 === 2 && G.ok();
      return { ok, r: r.ok || r.reason, st, blocks, pts: o.score() - s0, guard: G.brief() };
    });
  },
  // ---------------------------------------------------------------- V off ball: THUNDER CLAP AND FLASH
  async clapLongSteal() {
    return team({ ball: false, at: { d: 60, s: 10 } }, async (o) => {
      const { sim, p, L, G } = o, q = o.opps[0];
      o.give(q, { d: 8, s: -6 });
      const d0 = D2(p.pos, q.pos);
      const ev = listen(sim, ['skarp:thunderClap']);
      const t0 = sim.play.now();
      const r = L.activate(p, 'a2');
      let tTake = null;
      let gap = 0;
      sim.run(1.2, () => { if (tTake == null && p.ball) tTake = sim.play.now() - t0; if (p.ball) gap = Math.max(gap, D2(p.ball, p.pos)); }, NO_STOP);
      ev.off();
      const st = stages(ev, 'skarp:thunderClap');
      const ok = r.ok && d0 > 45 && ['gather', 'flash', 'path', 'take'].every((x) => st.includes(x)) && o.holder() === p && tTake != null && tTake < 0.4 && gap < 2.5 && G.ok();
      return { ok, r: r.ok || r.reason, d0: r3(d0), st, tTake: r3(tTake), gap: r3(gap), holder: o.holder()?.name ?? null,  guard: G.brief() };
    });
  },
  // a cinematic transaction of the target's (a reservation steering a teammate of his, the ball reserved, a frozen
  // cinematic status he put on that teammate, an open score transaction): all called off, everyone restored
  async clapInterruptsCinematic() {
    return team({ ball: false, at: { d: 40, s: 0 } }, async (o) => {
      const { sim, p, L, pl, G } = o, [q, q2] = o.opps;
      o.give(q, { d: 10, s: 4 });
      const w = o.pos({ d: 12, s: -4 }); place(sim, q2, w.x, w.y, 0);
      const s0 = o.score(), so0 = o.oppScore();
      const res = pl.reserve.take({ by: q, who: [q, q2], ball: true, kind: 'test.cinematic', dur: 6, stunOk: [q, q2] });
      res.R?.steer?.(q2, { dir: { x: 1, y: 0 }, moves: [], arrows: [], sprint: true, walk: false, hold: false, protect: false });
      const lock = L.status.apply(q2, { id: 'test.cine.lock', name: null, cat: 'cine', flags: { frozen: true }, dur: 6, by: q, source: 'test.cinematic', show: false });
      const T = pl.score.open({ by: q, pts: 3, source: 'test.cinematic' });
      pl.protect.open(q, PROT.CINE, { dur: 6, source: 'test.cinematic' });
      sim.run(0.1, null, NO_STOP);
      const before = { R: res.R?.state, why: res.R?.why ?? null, lock: !!lock, frozen: L.status.noControl(q2), T: T.state };
      const ev = listen(sim, ['skarp:thunderClap']);
      const r = L.activate(p, 'a2');
      sim.run(0.6, null, NO_STOP);
      ev.off();
      const after = { R: res.R?.state, rOf: !!pl.reserve.of(q2) || !!pl.reserve.of(q), lock: L.status.has(q2, 'test.cine.lock'), frozen: L.status.noControl(q2), T: T.state, holder: o.holder()?.name ?? null };
      const intr = ev.find((e) => e.stage === 'interrupt');
      const ok = res.ok && r.ok && before.R === 'live' && before.frozen && after.R === 'cancelled' && !after.rOf && !after.lock && !after.frozen
        && after.T === 'cancelled' && after.holder === p.name && o.score() === s0 && o.oppScore() === so0 && !!intr && G.ok();
      return { ok, r: r.ok || r.reason, before, after, done: intr?.done ?? null, guard: G.brief() };
    });
  },
  // a running ability of the target (Lazy Worker's Catch Me, mid-move): called off through its own cleanup
  async clapInterruptsMove() {
    return team({ ball: false, at: { d: 45, s: 0 } }, async (o) => {
      const { sim, p, L, pl, G } = o, q = o.opps[0];
      L.equip(q, 'lazyworker');
      const qh = o.E.attackHoop(q), qc = rimOf(qh);
      const spot = { x: qh.x + qh.dir * 24, y: qc.y + 3 }; place(sim, q, spot.x, spot.y, Math.atan2(qc.y - spot.y, qc.x - spot.x));
      pl.ball.restart(q, { why: 'test' }); sim.run(0.1, null, NO_STOP);
      const rq = L.activate(q, 'a2');
      sim.run(0.15, null, NO_STOP);
      const mid = (q.anime?.runs || []).some((x) => !x.done && x.ab.id === 'lazyworker.catchMe');
      const r = L.activate(p, 'a2');
      sim.run(0.6, null, NO_STOP);
      const runsLeft = (q.anime?.runs || []).filter((x) => !x.done).map((x) => x.ab.id);
      const slotFree = pl.actions.can(q, 'ability:lazyworker.trap').ok !== false || !pl.actions.is(q, 'ability:lazyworker.catchMe');
      const ok = rq.ok && mid && r.ok && runsLeft.length === 0 && o.holder() === p && slotFree && G.ok();
      return { ok, rq: rq.ok || rq.reason, mid, r: r.ok || r.reason, runsLeft, holder: o.holder()?.name ?? null, guard: G.brief() };
    });
  },
  // their shot is up: scoring has committed - the clap is refused and nothing is undone
  async clapRefusedAfterShot() {
    return team({ ball: false, at: { d: 40, s: 0 } }, async (o) => {
      const { sim, p, L, pl } = o, q = o.opps[0];
      const qh = o.E.attackHoop(q), qc = rimOf(qh);
      const w = { x: qh.x + qh.dir * 6, y: qc.y }; place(sim, q, w.x, w.y, Math.atan2(qc.y - w.y, qc.x - w.x));
      pl.ball.restart(q, { why: 'test' }); sim.run(0.1, null, NO_STOP);
      pl.shoot.begin(q, { aim: { x: qc.x, y: qc.y }, hold: true, dir: { x: 0, y: 0 } });
      let r = null;
      sim.run(2.5, () => { if (!r && !q.ball && pl.ball.state().state === 'shotFlight') r = L.activate(p, 'a2'); }, NO_STOP);
      const ok = !!r && !r.ok && r.reason === CLAP.toastCommitted && cdOf(L, p, 'a2') === 0;
      return { ok, r: r ? (r.ok || r.reason) : null };
    });
  },
  // ---------------------------------------------------------------- no Awakening
  async noAwakening() {
    return team({ ball: true, at: { d: 20, s: 0 } }, async (o) => {
      const { p, L } = o;
      L.meters.add(p, 'awaken', 1);
      const r = L.activate(p, 'awaken');
      return { ok: !r.ok && r.reason === 'no awakening' && !p.anime?.awaken?.active, r: r.reason };
    });
  },
  // ---------------------------------------------------------------- T: PAPAYAVISION
  async papayaNoLookThree() {
    return team({ ball: true, at: { d: 26, s: 5 } }, async (o) => {
      const { sim, p, L, pl, c, G } = o;
      L.meters.add(p, 'zone', 1); const z = L.activate(p, 'zone'); sim.run(0.1, null, NO_STOP);
      const ev = listen(sim, ['skarp:papaya']);
      const s0 = o.score();
      // facing away from the rim at the press: the shot still goes at the rim, and in
      p.facing = p.bodyFacing = Math.atan2(p.pos.y - c.y, p.pos.x - c.x);
      pl.shoot.begin(p, { aim: { x: c.x, y: c.y }, hold: true, dir: { x: 0, y: 0 } });
      sim.run(4, null, NO_STOP);
      ev.off();
      const ok = z.ok && p.anime?.zoneId === 'skarp.papayaVision' && stages(ev, 'skarp:papaya').includes('noLook') && o.score() - s0 === 3 && G.ok();
      return { ok, z: z.ok || z.reason, zone: p.anime?.zoneId, st: stages(ev, 'skarp:papaya'), pts: o.score() - s0, guard: G.brief() };
    });
  },
  async papayaThreeAnklesOnly() {
    return team({ ball: true, at: { d: 30, s: 0 } }, async (o) => {
      const { sim, p, L, pl, c } = o, [q1, q2] = o.opps;
      L.meters.add(p, 'zone', 1); const z = L.activate(p, 'zone'); sim.run(0.1, null, NO_STOP);
      const ev = listen(sim, ['skarp:papaya', EV.ANKLE]);
      const F = { x: (c.x - p.pos.x) / D2(c, p.pos), y: (c.y - p.pos.y) / D2(c, p.pos) };
      // a teammate in front is never a target; then a defender steps up in front again and again (six times)
      const mate = o.mates[0]; place(sim, mate, p.pos.x + F.x * 3, p.pos.y + F.y * 3, 0); sim.run(0.8, null, NO_STOP);
      const mateDown = !!mate.down || !!pl.ankle.isDown(mate);
      place(sim, mate, o.mid, c.y + 20, 0);
      for (let i = 0; i < 6; i++) {
        const q = i % 2 ? q2 : q1;
        if (pl.ankle.isDown(q)) { sim.run(2.2, null, NO_STOP); }
        place(sim, q, p.pos.x + F.x * 3.2, p.pos.y + F.y * 3.2 + (i % 2 ? 0.5 : -0.5), 0);
        sim.run(PAPAYA.ankleGap + 0.2, null, NO_STOP);
        const away = o.pos({ d: 45, s: i % 2 ? 15 : -15 }); place(sim, q, away.x, away.y, 0);
        if (!p.ball) { pl.ball.restart(p, { why: 'test' }); }
        sim.run(0.1, null, NO_STOP);
      }
      ev.off();
      const breaks = ev.filter((e) => e.type === 'skarp:papaya' && e.stage === 'ankle').length;
      const ankles = ev.filter((e) => e.type === EV.ANKLE && e.state === 'down' && e.by === p).length;
      const ok = z.ok && !mateDown && breaks === PAPAYA.uses && ankles === PAPAYA.uses;
      return { ok, z: z.ok || z.reason, mateDown, breaks, ankles };
    });
  },
  async determinism() {
    const runOnce = () => team({ seed: 21, ball: true, at: { d: 30, s: 3 } }, async (o) => {
      const { sim, p, L } = o;
      const ev = listen(sim, ['skarp:thunderSwarm', 'skarp:rumbleAndFlash', 'skarp:thunderClap', 'skarp:dash']);
      const trace = [];
      let f = 0;
      const tr = () => { if (f++ % 6 === 0) trace.push([r3(p.pos.x), r3(p.pos.y), r3(p.z), o.holder()?.name ?? null]); };
      L.activate(p, 'a1'); sim.run(0.7, tr, NO_STOP);
      L.activate(p, 'a1'); sim.run(3, tr, NO_STOP);
      sim.until(() => o.m.state === 'live', 6);
      o.give(o.opps[0], { d: 10, s: -5 });
      if (p.ball) o.give(o.opps[0]);
      L.activate(p, 'a2'); sim.run(1.5, tr, NO_STOP);
      ev.off();
      const s = JSON.stringify({ trace, ev: ev.map((e) => [e.type, e.stage ?? null, r3(e.t)]) });
      let hsh = 2166136261; for (let i = 0; i < s.length; i++) { hsh ^= s.charCodeAt(i); hsh = Math.imul(hsh, 16777619) >>> 0; }
      return { hsh, n: trace.length, events: ev.length };
    });
    const a = await runOnce(), b = await runOnce();
    return { ok: a.hsh === b.hsh && a.n > 30 && a.events > 6, a, b };
  },
  // nothing outlives its owner: the no-look status, a ragdolled victim's... the Style leaving takes it all
  async noLeaks() {
    return team({ ball: true, at: { d: 26, s: 0 } }, async (o) => {
      const { sim, p, L, pl } = o;
      const mine = (a) => (a.anime?.statuses || []).filter((x) => String(x.id).startsWith('skarp.') || String(x.source || '').startsWith('skarp.')).map((x) => `${a.name}:${x.id}`);
      const all = () => sim.world.athletes.flatMap(mine);
      L.meters.add(p, 'zone', 1); L.activate(p, 'zone'); sim.run(0.2, null, NO_STOP);
      const mid = all().length;
      L.activate(p, 'a1'); sim.run(0.2, null, NO_STOP);
      L.cleanupSource(p, 'leave'); L.unequip(p); sim.run(0.1, null, NO_STOP);
      const leave = { statuses: all(), runs: (p.anime?.runs || []).filter((r) => !r.done).length, R: pl.reserve.list().length };
      const ok = mid >= 1 && leave.statuses.length === 0 && leave.runs === 0 && leave.R === 0;
      return { ok, mid, leave };
    });
  },
};
