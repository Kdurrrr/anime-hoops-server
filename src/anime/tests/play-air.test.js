// AIR on the play layer (request 13 s.8; docs/anime/air.md): Fadeaway (the fake, the plant's stun of the man in
// front, a back-fade jump shot from deep that can still be blocked), Air Dribble (the steps, the ankle-break at the
// plant, the dash to the side, no steal on the way), Air Freeze (a fresh enemy shot frozen, blocked into a loose ball,
// the shooter stunned; a stale or unreachable shot refused / missed), Flying Dunk (3 points once, from the free-throw
// region; the putback of a teammate's real miss), Trophy (the handler on Air's side loses the ball; refused on the
// other side), Flight (ankle immunity, the dunk range, backward shots beat ordinary blocks), the freedom cases, a
// determinism hash and the no-leak checks. Every sim test watches the ball's integrity.
import { makeSim } from './harness.js';
import { probeAt, refusedOrPunish } from './q14-probe.js';
import { ACT, EV, PROT, CAUSE } from '../play/contracts.js';
import { SHOOT_EV, rimOf } from '../play/shoot.js';
import { ScriptedController } from '../../control/scripted.js';
import { P } from '../parity/index.js';
import { FADE, DRIBBLE, FREEZE, FLYING, TROPHY, FLIGHT, GCD } from '../styles/air/config.js';

const AIR = await import('../styles/air/index.js');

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
// a practice court with the play layer: you (AIR unless style says otherwise, team 0) and the listed athletes, in feet
// from the hoop you attack: { d (out from the baseline), s (sideways) }
async function court({ seed = 7, ball = false, at = { d: 25, s: 0 }, others = [], style = 'air' } = {}, fn) {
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
    out.airStatuses = (q = p) => (q.anime?.statuses || []).filter((s) => String(s.id).startsWith('air.') || String(s.source || '').startsWith('air.')).map((s) => s.id);
    return await fn(out);
  } finally { sim.dispose(); }
}
// a full-court team game (2v2) with every other athlete standing still (a real match: the special scoring needs one).
// `at` = { d, s }: feet out from the rim AIR attacks, sideways; `ball`: AIR gets the ball
async function team({ seed = 5, ball = true, at = { d: 15, s: 0 } } = {}, fn) {
  const sim = await makeSim({ seed, mode: '2v2', play: true, you: { style: 'air', brain: 'idle' } });
  try {
    const m = sim.match, pl = sim.play, L = sim.layer, E = L.engine, p = sim.you;
    sim.until(() => m.state === 'live', 8);
    for (const a of sim.world.athletes) if (a !== p) a.ctrl = new ScriptedController(() => ({}));
    if (p.anime?.style?.id !== 'air') L.equip(p, 'air');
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
    out.airStatusesOf = (q) => (q.anime?.statuses || []).filter((x) => String(x.id).startsWith('air.') || String(x.source || '').startsWith('air.')).map((x) => x.id);
    return await fn(out);
  } finally { sim.dispose(); }
}
const stages = (ev, type) => ev.filter((e) => e.type === type).map((e) => e.stage);
const scoredBy = (ev, who) => ev.filter((e) => e.type === SHOOT_EV.SCORED && e.who === who);
const cdOf = (L, p, slot) => L.state(p).slots[slot].cd;

export const tests = {
  // ---------------------------------------------------------------- C on ball: FADEAWAY
  // from 30 ft with the man guarding him 4 ft in front: the fake, the plant (the guard is stunned), the rise with a
  // BACK fade (the body drifts away from the rim), the release; the shot's miss chances are forgiven (it goes in)
  async fadeawayStunsAndShoots() {
    return court({ ball: true, at: { d: 30, s: 2 }, others: [{ name: 'D', d: 26, s: 2, team: 1 }] }, async (o) => {
      const { sim, p, L, D, G, h } = o;
      const ev = listen(sim, ['air:fadeaway', SHOOT_EV.RELEASE, SHOOT_EV.SCORED, 'status:apply']);
      const d0 = Math.abs(p.pos.x - h.x);
      const r = L.activate(p, 'a1');
      let maxBack = 0, stunned = false;
      sim.run(3.5, () => { maxBack = Math.max(maxBack, Math.abs(p.pos.x - h.x) - d0); if ((D.anime?.statuses || []).some((x) => x.cat === 'stun')) stunned = true; }, NO_STOP);
      ev.off();
      const st = stages(ev, 'air:fadeaway'), rel = ev.find((e) => e.type === SHOOT_EV.RELEASE && e.who === p);
      const ok = r.ok && ['fake', 'plant', 'rise', 'release'].every((x) => st.includes(x)) && stunned && ev.find((e) => e.stage === 'plant')?.stunned === true
        && !!rel && rel.fade === 'back' && maxBack > 1 && scoredBy(ev, p).length === 1 && G.ok() && cdOf(L, p, 'a1') > 50;
      return { ok, r: r.ok || r.reason, stages: st, stunned, fade: rel?.fade, odds: rel && r3(rel.odds), maxBack: r3(maxBack), scored: scoredBy(ev, p).length, guard: G.brief() };
    });
  },
  // beyond its range (half court, measured from the rim: a deep corner of the half): the toast, nothing spent
  async fadeawayRange() {
    return court({ ball: true, at: { d: 40, s: 22 } }, async (o) => {
      const { p, L } = o;
      const r = L.activate(p, 'a1');
      return { ok: !r.ok && r.reason === FADE.toast && cdOf(L, p, 'a1') === 0, r: r.reason };
    });
  },
  // still blockable: a defender who jumps at the release with his hands on the ball blocks it (no protection given)
  async fadeawayBlockable() {
    return court({ ball: true, at: { d: 26, s: 0 }, others: [{ name: 'B', d: 28.5, s: 0, team: 1 }] }, async (o) => {
      const { sim, p, L, pl, B, G } = o;
      const ev = listen(sim, ['air:fadeaway', EV.BLOCK]);
      const r = L.activate(p, 'a1');
      let jumped = false;
      sim.run(2.5, () => { if (!jumped && p.play?.runs?.some((x) => x.id === ACT.SHOOT)) { jumped = true; pl.actions.start(B, ACT.JUMP, {}, { force: true }); } }, NO_STOP);
      ev.off();
      const blocked = ev.some((e) => e.type === EV.BLOCK && e.shooter === p);
      return { ok: r.ok && G.ok() && (blocked ? stages(ev, 'air:fadeaway').includes('blocked') : true), blocked, stages: stages(ev, 'air:fadeaway'), r: r.ok || r.reason, prot: pl.protect.has(p, PROT.BLOCK) };
    });
  },

  // ---------------------------------------------------------------- V on ball: AIR DRIBBLE
  // the defender 3 ft away: step, cross, plant (his ankles break), the dash sideways; never stolen on the way
  async dribbleBreaksAnkles() {
    return court({ ball: true, at: { d: 24, s: 0 }, others: [{ name: 'D', d: 21, s: 0, team: 1 }] }, async (o) => {
      const { sim, p, L, D, G } = o;
      const ev = listen(sim, ['air:dribble', EV.STEAL]);
      const y0 = p.pos.y;
      const r = L.activate(p, 'a2', { dir: { x: 0, y: 1 } });
      let down = false;
      sim.run(1.6, () => { if (D.down || (D.anime?.statuses || []).some((x) => x.cat === 'ankle')) down = true; }, NO_STOP);
      ev.off();
      const st = stages(ev, 'air:dribble'), dash = ev.find((e) => e.stage === 'dash');
      const ok = r.ok && ['step', 'cross', 'plant', 'dash'].every((x) => st.includes(x)) && down && ev.find((e) => e.stage === 'plant')?.ankle === true
        && Math.abs(p.pos.y - y0) > 6 && o.holder() === 'You' && G.ok();
      return { ok, r: r.ok || r.reason, stages: st, down, dy: r3(p.pos.y - y0), side: dash?.dir, holder: o.holder(), guard: G.brief() };
    });
  },
  // ---------------------------------------------------------------- V off ball: AIR FREEZE
  // M (team 1) shoots from 22 ft; right after the release Air (6 ft from him) presses V: the ball and M freeze, Air
  // leaps to the real ball and drives it down (a loose ball, never scored), M is stunned, an EV.BLOCK is emitted
  async freezeBlocksFreshShot() {
    return court({ at: { d: 19, s: 4 }, others: [{ name: 'M', d: 22, s: 8, team: 1, ball: true }] }, async (o) => {
      const { sim, p, L, pl, M, G, h } = o;
      const ev = listen(sim, ['air:freeze', EV.BLOCK, SHOOT_EV.RELEASE, SHOOT_EV.SCORED, 'time:apply']);
      const c = h.rimCenter();
      const sh = pl.shoot.begin(M, { aim: { x: c.x, y: c.y }, hold: true });
      let r = null, mStun = false, frozenM = false;
      sim.run(3.0, () => {
        if (!r && ev.some((e) => e.type === SHOOT_EV.RELEASE && e.who === M)) { sim.run(0.08, null, NO_STOP); r = L.activate(p, 'a2'); }
        if ((M.anime?.statuses || []).some((x) => x.cat === 'stun')) mStun = true;
        if (pl.time.frozen(M)) frozenM = true;
      }, NO_STOP);
      ev.off();
      const st = stages(ev, 'air:freeze');
      const ok = sh.ok && r?.ok && ['freeze', 'rise', 'block', 'land'].every((x) => st.includes(x)) && frozenM && mStun
        && ev.some((e) => e.type === EV.BLOCK && e.who === p && e.shooter === M) && scoredBy(ev, M).length === 0 && G.ok() && cdOf(L, p, 'a2') > 50;
      return { ok, sh: sh.ok, r: r && (r.ok || r.reason), stages: st, frozenM, mStun, scored: scoredBy(ev, M).length, guard: G.brief() };
    });
  },
  // no shot (or a stale one): the toast, nothing spent; a shot already far above his leap: he rises, misses, the shot
  // flies on (no block)
  async freezeRefusedAndMissed() {
    const none = await court({ at: { d: 19, s: 4 }, others: [{ name: 'M', d: 22, s: 8, team: 1, ball: true }] }, async (o) => {
      const { p, L } = o;
      const r = L.activate(p, 'a2', { noWindow: true });          // (request 14: without noWindow the press opens a window)
      return { r: r.ok || r.reason, cd: cdOf(L, p, 'a2') };
    });
    const high = await court({ at: { d: 19, s: 4 }, others: [{ name: 'M', d: 26, s: 8, team: 1, ball: true }] }, async (o) => {
      const { sim, p, L, pl, M, G, h } = o;
      const ev = listen(sim, ['air:freeze', EV.BLOCK, SHOOT_EV.RELEASE]);
      const c = h.rimCenter();
      pl.shoot.begin(M, { aim: { x: c.x, y: c.y }, hold: true });
      let r = null, bz = null;
      sim.run(3.0, () => {
        const rel = ev.find((e) => e.type === SHOOT_EV.RELEASE && e.who === M);
        if (!r && rel && sim.play.now() - rel.t > 0.55) { const b = sim.balls.find((x) => !x.heldBy && !x.test); bz = b?.z; r = L.activate(p, 'a2'); }
      }, NO_STOP);
      ev.off();
      return { r: r && (r.ok || r.reason), bz: r3(bz), stages: stages(ev, 'air:freeze'), blocked: ev.some((e) => e.type === EV.BLOCK), g: G.ok() };
    });
    const ok = none.r === FREEZE.toast && none.cd === 0 && (high.r !== true || (high.stages.includes('whiff') && !high.blocked)) && high.g;
    return { ok, none, high };
  },
  // a shooter inside a protection window against ability blocks is not frozen or blocked
  async freezeRespectsProtection() {
    return court({ at: { d: 19, s: 4 }, others: [{ name: 'M', d: 22, s: 8, team: 1, ball: true }] }, async (o) => {
      const { sim, p, L, pl, M, h } = o;
      const ev = listen(sim, ['air:freeze', SHOOT_EV.RELEASE]);
      const c = h.rimCenter();
      pl.shoot.begin(M, { aim: { x: c.x, y: c.y }, hold: true });
      let r = null;
      sim.run(2.0, () => {
        if (!r && ev.some((e) => e.type === SHOOT_EV.RELEASE && e.who === M)) { pl.protect.open(M, PROT.BLOCK_ABILITY, { dur: 2, source: 'test' }); r = L.activate(p, 'a2'); }
      }, NO_STOP);
      ev.off();
      return { ok: !!r && !r.ok && r.reason === 'protected' && cdOf(L, p, 'a2') === 0 && !pl.time.frozen(M), r: r && (r.ok || r.reason) };
    });
  },

  // ---------------------------------------------------------------- awakened C: FLYING DUNK
  // a 2v2 match: awakened, with the ball 15 ft out (the free-throw line): the glide to the rim, the slam, 3 points to
  // his team exactly once (the special scoring transaction), the use spent; from 6 ft it refuses with the toast
  // q14-protect3 (n29): the power step is the dunk's own gather - an ordinary or ability steal there is refused (it
  // took the ball at 0.17 s); the dunk stays blockable by design (docs/anime/air.md "a real block stops it")
  async flyingDunkGatherSteal() {
    return team({ at: { d: 15, s: 0 } }, async (o) => {
      const { sim, p, L, pos } = o;
      const aw = o.awaken();
      const spot = pos({ d: 15, s: 0 });
      if (!p.ball) o.pl.ball.restart(p, { why: 'test' });
      place(sim, p, spot.x, spot.y, Math.atan2(o.c.y - spot.y, o.c.x - spot.x));
      sim.run(0.05, null, NO_STOP);
      const D = o.opps[0], pr = probeAt(sim, p, D);
      const r = L.activate(p, 'a1');
      sim.run(Math.min(0.1, FLYING.gather * 0.5), null, NO_STOP);
      const gather = { held: !!p.ball, steal: o.pl.contest.preview('steal', { defender: D, target: p }).out, ability: o.pl.contest.preview('steal', { defender: D, target: p, ability: true }).out };
      sim.run(3, null, NO_STOP); pr.off();
      const ok = aw.ok && r.ok && gather.held && gather.steal === 'refused' && gather.ability === 'refused' && pr.seen && pr.ordinaryBlock === 'open' && o.G.ok();
      return { ok, aw: aw.ok || aw.reason, r: r.ok || r.reason, gather, probe: pr };
    });
  },
  async flyingDunkThree() {
    return team({ at: { d: 15, s: 0 } }, async (o) => {
      const { sim, p, L, pos, G } = o;
      const aw = o.awaken();
      const spot = pos({ d: 15, s: 0 });
      if (!p.ball) o.pl.ball.restart(p, { why: 'test' });
      place(sim, p, pos({ d: 6, s: 0 }).x, spot.y, 0);
      const tooClose = L.activate(p, 'a1');
      place(sim, p, spot.x, spot.y, Math.atan2(o.c.y - spot.y, o.c.x - spot.x));
      sim.run(0.05, null, NO_STOP);
      const ev = listen(sim, ['air:flyingDunk', 'score:award', 'score:cancel', SHOOT_EV.SCORED]);
      const s0 = o.score();
      const r = L.activate(p, 'a1');
      sim.run(3.5, null, NO_STOP);
      ev.off();
      const st = stages(ev, 'air:flyingDunk'), awards = ev.filter((e) => e.type === 'score:award');
      const ok = aw.ok && !tooClose.ok && tooClose.reason === FLYING.toast && r.ok && ['gather', 'takeoff', 'rim', 'score'].every((x) => st.includes(x))
        && awards.length === 1 && awards[0].pts === 3 && o.score() - s0 === 3 && L.abilities.usesLeft(p, 'air.flyingDunk') === 0 && G.ok();
      return { ok, aw: aw.ok || aw.reason, tooClose: tooClose.reason, r: r.ok || r.reason, stages: st, awards: awards.map((e) => e.pts), cancels: ev.filter((e) => e.type === 'score:cancel').map((e) => e.why), dScore: o.score() - s0, guard: G.brief() };
    });
  },

  // ---------------------------------------------------------------- awakened B: TROPHY
  // an opposing handler on Air's side (the half Air defends): the trophy, the handler held, the ball to Air (once);
  // the same handler on the other half: the toast, nothing spent
  async trophyTakesOnHisSide() {
    return team({ ball: false, at: { d: 60, s: 0 } }, async (o) => {
      const { sim, p, L, pl, pos, G } = o;
      const q = o.opps[0];
      pl.ball.restart(p, { why: 'test' });
      const aw = o.awaken();
      // q with the ball deep on the other half (his attacking half): refused
      const far = pos({ d: 20, s: 4 });
      place(sim, q, far.x, far.y, 0); place(sim, p, far.x + 6 * o.h.dir, far.y, 0);
      pl.ball.transfer(pl.holder(), q, 'test', { force: true });
      sim.run(0.05, null, NO_STOP);
      const wrong = L.activate(p, 'a3');
      // on Air's own half, 8 ft away
      const near = pos({ d: 70, s: 4 });
      place(sim, q, near.x, near.y, 0); place(sim, p, near.x - 8 * o.h.dir, near.y, 0);
      sim.run(0.05, null, NO_STOP);
      const ev = listen(sim, ['air:trophy', EV.TRANSFER]);
      const r = L.activate(p, 'a3');
      sim.run(1.6, null, NO_STOP);
      ev.off();
      const st = stages(ev, 'air:trophy');
      const ok = aw.ok && !wrong.ok && wrong.reason === TROPHY.toastSide && r.ok && ['show', 'reach', 'take'].every((x) => st.includes(x))
        && pl.holder() === p && L.abilities.usesLeft(p, 'air.trophy') === 0 && pl.reserve.list().length === 0 && G.ok();
      return { ok, aw: aw.ok || aw.reason, wrong: wrong.ok || wrong.reason, r: r.ok || r.reason, stages: st, holder: pl.holder()?.name, uses: L.abilities.usesLeft(p, 'air.trophy'), guard: G.brief() };
    });
  },

  // the putback: a teammate's REAL missed shot, still in the air near the rim: Air (awakened, no ball) flies in, his
  // hands catch the actual rebound inside his catch volume, the slam counts 3 once; with no such ball, the toast
  async flyingDunkPutback() {
    return team({ ball: false, at: { d: 8, s: 6 } }, async (o) => {
      const { sim, p, L, pl, pos, G, c } = o;
      const M = o.mates[0];
      pl.ball.restart(p, { why: 'test' });
      const aw = o.awaken();
      pl.ball.restart(M, { why: 'test' });
      const none = L.activate(p, 'a1');
      const from = pos({ d: 18, s: -6 });
      place(sim, M, from.x, from.y, 0); place(sim, p, pos({ d: 3, s: 9 }).x, pos({ d: 3, s: 9 }).y, 0);
      sim.run(0.05, null, NO_STOP);
      const ev = listen(sim, ['air:flyingDunk', 'score:award', SHOOT_EV.RELEASE, SHOOT_EV.SCORED]);
      const s0 = o.score();
      // (aimed 4 ft wide of the rim: a sure miss that falls beside the rim, where Air waits)
      const sh = pl.shoot.begin(M, { aim: { x: c.x, y: c.y + 4 }, hold: true });
      let r = null, tries = 0, z = null;
      sim.run(4, () => {
        if (r?.ok || tries > 400) return;
        if (AIR.putbackBall(p, o.E) && AIR.putbackPlan(p, AIR.putbackBall(p, o.E))) { tries++; z = AIR.putbackBall(p, o.E).z; r = L.activate(p, 'a1'); }
      }, NO_STOP);
      ev.off();
      const st = stages(ev, 'air:flyingDunk'), awards = ev.filter((e) => e.type === 'score:award');
      const ok = aw.ok && sh.ok && none.reason === FLYING.toast && r?.ok && st.includes('leap') && st.includes('catch') && st.includes('score') && awards.length === 1 && awards[0].pts === 3 && o.score() - s0 === 3 && G.ok();
      return { ok, aw: aw.ok, none: none.ok || none.reason, r: r && (r.ok || r.reason), z: r3(z), stages: st, awards: awards.map((e) => e.pts), dScore: o.score() - s0, guard: G.brief() };
    });
  },

  // ---------------------------------------------------------------- T: Zone FLIGHT
  // measured: dunk.maxD x FLIGHT.dunkRange, ability ankle breaks refused, a back-fade jump shot opens the ordinary
  // block protection (ability blocks still count); everything gone after the Zone
  async flightMeasured() {
    return court({ ball: true, at: { d: 22, s: 0 }, others: [{ name: 'D', d: 19, s: 0, team: 1, style: 'air', ball: false }] }, async (o) => {
      const { sim, p, L, pl, D } = o;
      const d0 = P('dunk.maxD', p);
      L.meters.add(p, 'zone', 1); const z = L.activate(p, 'zone'); sim.run(0.1, null, NO_STOP);
      const d1 = P('dunk.maxD', p);
      const ank = pl.ankle.trigger(p, D, { cause: CAUSE.ABILITY_ANKLE, source: 'test' });
      const ev = listen(sim, ['air:flight']);
      const c = o.h.rimCenter(), away = { x: p.pos.x - c.x, y: p.pos.y - c.y };
      pl.shoot.begin(p, { aim: { x: c.x, y: c.y }, hold: true, dir: away });
      sim.run(0.1, null, NO_STOP);
      const prot = !!pl.protect.has(p, PROT.BLOCK), protAb = !!pl.protect.has(p, PROT.BLOCK_ABILITY);
      sim.run(2, null, NO_STOP);
      ev.off();
      L.meters.endZone(p, 'test'); sim.run(0.1, null, NO_STOP);
      const d2 = P('dunk.maxD', p), left = o.airStatuses();
      const ok = z.ok && Math.abs(d1 / d0 - FLIGHT.dunkRange) < 1e-6 && !ank?.ok && stages(ev, 'air:flight').includes('fade') && prot && !protAb && d2 === d0 && left.length === 0;
      return { ok, z: z.ok || z.reason, d0, d1, d2, ankle: ank?.ok || ank?.reason, prot, protAb, stages: stages(ev, 'air:flight'), left };
    });
  },

  // ---------------------------------------------------------------- freedom
  // the moves need no target: Fadeaway and Air Dribble with nobody around work; no new keys
  async freedom() {
    return court({ ball: true, at: { d: 24, s: 0 } }, async (o) => {
      const { sim, p, L, G } = o;
      const dr = L.activate(p, 'a2'); sim.run(1.2, null, NO_STOP);
      // the global cooldown: the Dribble put the Fadeaway on GCD.dur (an ordinary cooldown); spend it, then shoot
      const gcd = L.activate(p, 'a1'); const left = r3(L.abilities.stateOf(p, { id: 'air.fadeaway' }).cd);
      sim.run(GCD.dur - 1.2 + 0.1, null, NO_STOP);
      const fa = L.activate(p, 'a1'); sim.run(2.5, null, NO_STOP);
      const keys = Object.keys(L.state(p).slots);
      const ok = dr.ok && gcd.reason === 'cooldown' && left > GCD.dur - 1.3 && left < GCD.dur && fa.ok
        && keys.every((k) => ['a1', 'a2', 'a3', 'awaken', 'zone'].includes(k)) && G.ok();
      return { ok, dribble: dr.ok || dr.reason, gcd: gcd.ok || gcd.reason, left, fade: fa.ok || fa.reason, keys };
    });
  },

  // ---------------------------------------------------------------- determinism
  async determinism() {
    const runOnce = () => court({ seed: 21, ball: true, at: { d: 26, s: 3 }, others: [{ name: 'D', d: 23, s: 3, team: 1 }] }, async (o) => {
      const { sim, p, L } = o;
      const ev = listen(sim, ['air:fadeaway', 'air:dribble', SHOOT_EV.RELEASE, SHOOT_EV.SCORED]);
      const trace = [];
      L.activate(p, 'a2', { dir: { x: 0, y: 1 } });
      let f = 0;
      sim.run(1.4, () => { if (f++ % 6 === 0) trace.push([r3(p.pos.x), r3(p.pos.y), r3(p.z || 0)]); }, NO_STOP);
      L.abilities.resetCooldown(p, 'air.fadeaway');      // (past the global cooldown)
      L.activate(p, 'a1');
      sim.run(3, () => { if (f++ % 6 === 0) trace.push([r3(p.pos.x), r3(p.pos.y), r3(p.z || 0)]); }, NO_STOP);
      ev.off();
      const s = JSON.stringify({ trace, ev: ev.map((e) => [e.type, e.stage ?? null, r3(e.t)]) });
      let hsh = 2166136261; for (let i = 0; i < s.length; i++) { hsh ^= s.charCodeAt(i); hsh = Math.imul(hsh, 16777619) >>> 0; }
      return { hsh, n: trace.length, events: ev.length };
    });
    const a = await runOnce(), b = await runOnce();
    return { ok: a.hsh === b.hsh && a.n > 30 && a.events > 6, a, b };
  },

  // ---------------------------------------------------------------- no leaks
  // after a Trophy cut short by the Awakening ending, after the Zone, after a leave mid Air Freeze, after the match's
  // results: no air statuses, no reservation, no frozen athlete or pinned ball, no trophy prop
  async noLeaks() {
    return team({ ball: false, at: { d: 60, s: 0 } }, async (o) => {
      const { sim, p, L, pl, pos } = o;
      const q = o.opps[0];
      const all = () => sim.world.athletes.flatMap((a) => o.airStatusesOf(a).map((id) => `${a.name}:${id}`));
      const out = {};
      pl.ball.restart(p, { why: 'test' });
      o.awaken();
      const near = pos({ d: 70, s: 4 });
      place(sim, q, near.x, near.y, 0); place(sim, p, near.x - 8 * o.h.dir, near.y, 0);
      pl.ball.transfer(pl.holder(), q, 'test', { force: true });
      sim.run(0.05, null, NO_STOP);
      const tr = L.activate(p, 'a3'); sim.run(0.3, null, NO_STOP);
      out.trophy = tr.ok || tr.reason;
      out.midR = pl.reserve.list().length;
      L.meters.endAwaken(p, 'test'); sim.run(0.3, null, NO_STOP);
      // (a committed take is not cut by the Awakening ending: it finishes, then everything is gone)
      out.after = { R: pl.reserve.list().length };
      sim.run(1.2, null, NO_STOP);
      out.awaken = { statuses: all(), R: pl.reserve.list().length, props: pl.forms.all().length };
      L.meters.add(p, 'zone', 1); const zr = L.activate(p, 'zone'); sim.run(0.2, null, NO_STOP);
      out.zoneOn = all().length; out.zr = zr.ok || zr.reason;
      L.meters.endZone(p, 'test'); sim.run(0.1, null, NO_STOP);
      out.zone = { statuses: all(), mods: sim.world.athletes.reduce((n, a) => n + pl.mods.list(a).length, 0) };
      L.cleanupSource(p, 'leave'); L.unequip(p); sim.run(0.1, null, NO_STOP);
      out.leave = { statuses: all(), runs: (p.anime?.runs || []).filter((r) => !r.done).length, time: pl.time.all().length, pins: pl.time.balls().length };
      L.equip(p, 'air'); sim.run(0.1, null, NO_STOP);
      pl.emit(EV.MATCH + 'results', { who: null }); sim.run(0.1, null, NO_STOP);
      out.end = { statuses: all(), R: pl.reserve.list().length };
      const ok = out.trophy === true && out.midR === 1 && out.awaken.statuses.length === 0 && out.awaken.R === 0 && out.awaken.props === 0 && out.zoneOn > 0
        && out.zone.statuses.length === 0 && out.zone.mods === 0 && out.leave.statuses.length === 0 && out.leave.runs === 0 && out.leave.time === 0 && out.leave.pins === 0
        && out.end.statuses.length === 0 && out.end.R === 0;
      return { ok, ...out };
    });
  },

};
