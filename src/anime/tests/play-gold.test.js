// GOLD on the play layer (directive 10 §8, §20 GOLD rows; docs/anime/gold.md): the C chain (Street Dribble -> Elbow
// Pass -> RETURN PASS: the dribble frames, the ankles only on real nearby opponents, the protected elbow pass to the
// nearest teammate, the forced return from THAT receiver with THAT ball, a broken transaction voiding the return),
// Needle Pass (no ankle target needed, the receiver's 5 s run buff refreshed and never stacked), Pressure (the handler's
// dribble counters it, a success knocks the ball LOOSE and only then opens Catch), Catch through the loose-ball system,
// the Awakening (ball required), Chain Handles steered by the stick and its two branches (Drive and Fake Drive differ),
// Golden Eye (official refusals; snatches a fresh enemy pass), I'm Better (official refusals; the reverse dunk scores 2),
// Gold Vision's mods, the freedom cases, a determinism hash and the no-leak checks (Awakening end, Zone end, a leave /
// disconnect, the match end). Every sim test watches the ball's integrity every frame.
//   node tools/anime-test.mjs play-gold
import { makeSim } from './harness.js';
import { EV, PASS_CAT, PROT, PROT_KIND } from '../play/contracts.js';
import { SHOOT_EV } from '../play/shoot.js';
import { P } from '../parity/index.js';
import { STREET, ELBOW, FORCE, NEEDLE, PRESSURE, CATCH, AWAKEN, HANDLES, GOLDEN_EYE, IM_BETTER, VISION, CHAIN } from '../styles/gold/config.js';

const GOLD = await import('../styles/gold/index.js');

const NO_STOP = { stopAtOver: false };
const r3 = (x) => (x == null ? x : Math.round(x * 1000) / 1000);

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
// a practice court with the play layer: you (GOLD, team 0) and the listed athletes, in feet from the hoop you attack:
// { d (out from the baseline), s (sideways) }. o.stick (a unit vector or null) is Gold's controller stick.
async function court({ seed = 7, ball = false, at = { d: 25, s: 0 }, others = [], style = 'gold' } = {}, fn) {
  const S = { stick: null };
  const sim = await makeSim({ seed, mode: 'practice', play: true, you: { style, ball, brain: () => (S.stick ? { dir: { ...S.stick } } : {}) } });
  try {
    const p = sim.you; p.animeTeam = 0;
    const L = sim.layer, E = L.engine, h = E.attackHoop(p), pl = sim.play;
    const pos = (o) => ({ x: h.x + h.dir * o.d, y: h.y + (o.s || 0) });
    const out = { sim, p, L, E, h, pl, pos, S };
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
    out.cur = (slot) => L.abilities.current(p, slot);
    out.cd = (id) => L.abilities.stateOf(p, L.abilityDef(id)).cd;
    out.awaken = () => { L.meters.add(p, 'awaken', 1); return L.activate(p, 'awaken'); };
    out.toHoop = () => { const l = Math.hypot(h.x - p.pos.x, h.y - p.pos.y) || 1; return { x: (h.x - p.pos.x) / l, y: (h.y - p.pos.y) / l }; };
    out.goldStatuses = (q = p) => (q.anime?.statuses || []).filter((s) => String(s.id).startsWith('gold.') || String(s.source || '').startsWith('gold.') || String(s.id).includes('@')).filter((s) => String(s.source || s.id).includes('gold')).map((s) => s.id);
    return await fn(out);
  } finally { sim.dispose(); }
}
const stages = (ev, type) => ev.filter((e) => e.type === type).map((e) => e.stage);
const scoredBy = (ev, who) => ev.filter((e) => e.type === SHOOT_EV.SCORED && e.who === who);
const reasonOf = (r) => (r && r.ok ? true : r?.reason ?? null);

export const tests = {
  // ---------------------------------------------------------------- the C chain
  // Street Dribble with a defender in front: two crossovers, the spin, he falls (a real nearby opponent); dribble
  // frames protect the cross / spin; Elbow Pass opens in C; a PROTECTED pass to the NEAREST teammate (not the farther
  // one); RETURN PASS opens; THAT receiver passes THAT ball straight back; the chain's 75 s go on C at its end
  async streetChain() {
    return court({ ball: true, at: { d: 26, s: 0 }, others: [{ name: 'D', d: 21, s: 0, team: 1 }, { name: 'M', d: 24, s: 13 }, { name: 'F', d: 40, s: -18 }] }, async (o) => {
      const { sim, p, L, pl, D, M } = o;
      const ev = listen(sim, ['gold:street', 'gold:elbow', 'gold:return', EV.PASS_CATCH]);
      const out = {};
      out.street = reasonOf(L.activate(p, 'a1'));
      let prot = 0;
      sim.run(0.5, () => { if (pl.protect.has?.(p, PROT.STEAL) || pl.protect.active?.(p, PROT.STEAL)) prot++; }, NO_STOP);
      sim.run(1.4, null, NO_STOP);
      out.streetStages = stages(ev, 'gold:street');
      out.ankled = ev.some((e) => e.type === 'gold:street' && e.stage === 'ankle' && e.victim === D && e.ok);
      out.prot = prot;
      out.a1AfterStreet = o.cur('a1');
      out.holds = !!p.ball;
      out.elbow = reasonOf(L.activate(p, 'a1'));
      let cat = null;
      sim.run(0.15, () => { const F = pl.ball.flight(); if (F && !cat) cat = F.category; }, NO_STOP);
      sim.run(1.0, () => { const F = pl.ball.flight(); if (F && !cat) cat = F.category; }, NO_STOP);
      out.cat = cat;
      out.holderAfterElbow = o.holder();
      out.tx = GOLD.txOf(p)?.state ?? null;
      out.a1AfterElbow = o.cur('a1');
      out.force = reasonOf(L.activate(p, 'a1'));
      sim.run(1.6, null, NO_STOP);
      ev.off();
      out.holderAfterReturn = o.holder();
      out.returnStages = stages(ev, 'gold:return');
      out.txAfter = GOLD.txOf(p)?.state ?? null;
      out.chainCd = r3(o.cd('gold.streetDribble'));
      out.a1End = o.cur('a1');
      const ok = out.street === true && ['start', 'cross1', 'cross2', 'spin', 'done'].every((s) => out.streetStages.includes(s)) && out.ankled && out.prot > 0
        && out.a1AfterStreet === 'gold.elbowPass' && out.holds && out.elbow === true && out.cat === ELBOW.category && out.holderAfterElbow === 'M'
        && out.tx === 'open' && out.a1AfterElbow === 'gold.forcePass' && out.force === true && out.holderAfterReturn === p.name
        && out.returnStages.includes('catch') && out.returnStages.includes('clear') && out.txAfter === null
        && out.chainCd > CHAIN.cooldown - 3 && out.a1End === 'gold.streetDribble' && o.G.ok();
      return { ok, ...out, guard: o.G.brief() };
    });
  },

  // freedom: Street Dribble with nobody there runs the whole move (no fake ankle break), keeps the ball; the Elbow
  // Pass with no teammate refuses with its toast and spends nothing
  async streetAlone() {
    return court({ ball: true, at: { d: 26, s: 0 } }, async (o) => {
      const { sim, p, L } = o;
      const ev = listen(sim, ['gold:street', 'play:ankle']);
      const x0 = p.pos.x, y0 = p.pos.y;
      const r = L.activate(p, 'a1');
      sim.run(1.9, null, NO_STOP);
      ev.off();
      const moved = Math.hypot(p.pos.x - x0, p.pos.y - y0);
      const st = stages(ev, 'gold:street'), ank = ev.filter((e) => e.type === 'play:ankle' || (e.type === 'gold:street' && e.stage === 'ankle')).length;
      const a1 = o.cur('a1'), el = L.activate(p, 'a1');
      const ok = r.ok && st.includes('spin') && st.includes('done') && ank === 0 && moved > 3 && !!p.ball && a1 === 'gold.elbowPass' && el.ok === false && el.reason === ELBOW.noMate && o.cur('a1') === 'gold.elbowPass' && o.G.ok();
      return { ok, street: r.ok, stages: st, ankles: ank, moved: r3(moved), holds: !!p.ball, a1, elbow: el.reason, guard: o.G.brief() };
    });
  },

  // RETURN PASS needs THAT receiver with THAT ball: when the receiver passes on to someone else the transaction is
  // void, C no longer holds the return (the chain ended, its cooldown runs) and nobody gets a second ball
  async forceNeedsReceiver() {
    return court({ ball: true, at: { d: 26, s: 0 }, others: [{ name: 'M', d: 24, s: 12 }, { name: 'N', d: 44, s: -14 }] }, async (o) => {
      const { sim, p, L, pl, M, N } = o;
      const ev = listen(sim, ['gold:return']);
      L.activate(p, 'a1'); sim.run(1.9, null, NO_STOP);
      L.activate(p, 'a1'); sim.run(1.0, null, NO_STOP);
      const before = { holder: o.holder(), a1: o.cur('a1'), tx: GOLD.txOf(p)?.state ?? null };
      const th = pl.pass.throw(M, { to: N });
      sim.run(1.4, null, NO_STOP);
      ev.off();
      const after = { holder: o.holder(), a1: o.cur('a1'), tx: GOLD.txOf(p)?.state ?? null, cd: r3(o.cd('gold.streetDribble')) };
      const f = L.activate(p, 'a1');
      const ok = before.holder === 'M' && before.a1 === 'gold.forcePass' && before.tx === 'open' && th.ok && after.holder === 'N'
        && after.a1 !== 'gold.forcePass' && after.tx === null && stages(ev, 'gold:return').includes('void') && after.cd > 0 && !!N.ball && !p.ball && o.G.ok();
      return { ok, before, throw: th.ok, after, again: reasonOf(f), stages: stages(ev, 'gold:return'), guard: o.G.brief() };
    });
  },

  // the Elbow Pass is PROTECTED: an opponent jumping in the lane does not take it
  async elbowProtected() {
    return court({ ball: true, at: { d: 26, s: 0 }, others: [{ name: 'M', d: 26, s: 20 }, { name: 'O', d: 26, s: 10, team: 1 }] }, async (o) => {
      const { sim, p, L, pl, O } = o;
      L.activate(p, 'a1'); sim.run(1.9, null, NO_STOP);
      place(sim, O, o.pos({ d: 26, s: 10 }).x, p.pos.y + (o.pos({ d: 26, s: 20 }).y - p.pos.y) / 2, 0);
      const ev = listen(sim, [EV.PASS_INTERCEPT, EV.PASS_CATCH]);
      L.activate(p, 'a1');
      let cat = null, allowed = null;
      sim.run(0.18, () => { const F = pl.ball.flight(); if (F && cat == null) { cat = F.category; allowed = pl.pass.counterAllowed?.('gold.goldenEye', F) ?? null; O.tryMove?.('jump'); } }, NO_STOP);
      sim.run(1.2, null, NO_STOP);
      ev.off();
      const ok = cat === PASS_CAT.PROTECTED && allowed === false && !ev.some((e) => e.type === EV.PASS_INTERCEPT) && o.holder() === 'M' && o.G.ok();
      return { ok, cat, counterAllowed: allowed, holder: o.holder(), intercepts: ev.filter((e) => e.type === EV.PASS_INTERCEPT).length, guard: o.G.brief() };
    });
  },

  // ---------------------------------------------------------------- V on the ball: Needle Pass
  // no opponent near: no ankle needed, the pass goes (PROTECTED); the receiver runs x1.2 for 5 s through play.mods;
  // a second Needle refreshes it (one status, its time back to 5 s), never stacks
  async needleBoost() {
    return court({ ball: true, at: { d: 26, s: 0 }, others: [{ name: 'M', d: 22, s: 14 }] }, async (o) => {
      const { sim, p, L, pl, M } = o;
      const ev = listen(sim, ['gold:needle']);
      const run0 = P('move.run', M);
      const r = L.activate(p, 'a2');
      sim.run(1.4, null, NO_STOP);
      const boost = (q) => pl.mods.list(q).filter((m) => m.source === 'gold.needlePass' || m.family === NEEDLE.family);
      const b1 = boost(M), run1 = P('move.run', M), left1 = b1[0]?.left;
      sim.run(2, null, NO_STOP);
      // back to Gold, then the second Needle
      pl.pass.throw(M, { to: p }); sim.run(1.2, null, NO_STOP);
      L.abilities.resetCooldown(p, 'gold.needlePass');
      const r2 = L.activate(p, 'a2'); sim.run(1.2, null, NO_STOP);
      const b2 = boost(M), left2 = b2[0]?.left;
      sim.run(NEEDLE.boostDur + 0.5, null, NO_STOP);
      ev.off();
      const b3 = boost(M), run3 = P('move.run', M);
      const st = stages(ev, 'gold:needle');
      const ok = r.ok && !st.includes('ankle') && st.includes('release') && st.includes('boost') && o.holder() === 'M' && b1.length === 1 && r3(run1 / run0) === NEEDLE.boost
        && left1 > NEEDLE.boostDur - 1.5 && r2.ok && b2.length === 1 && left2 > NEEDLE.boostDur - 1.3 && b3.length === 0 && r3(run3) === r3(run0)
        && boost(p).length === 0 && o.G.ok();
      return { ok, r: r.ok, stages: st, n1: b1.length, ratio: r3(run1 / run0), left1: r3(left1), r2: reasonOf(r2), n2: b2.length, left2: r3(left2), n3: b3.length, guard: o.G.brief() };
    });
  },

  // Needle with one opponent close: he may fall (one at most), the pass still goes
  async needleAnkle() {
    return court({ ball: true, at: { d: 26, s: 0 }, others: [{ name: 'M', d: 22, s: 14 }, { name: 'D', d: 22, s: 0, team: 1 }, { name: 'D2', d: 30, s: 3, team: 1 }] }, async (o) => {
      const { sim, p, L } = o;
      const ev = listen(sim, ['gold:needle']);
      const r = L.activate(p, 'a2');
      sim.run(1.4, null, NO_STOP);
      ev.off();
      const ank = ev.filter((e) => e.stage === 'ankle');
      const ok = r.ok && ank.length === 1 && o.holder() === 'M' && o.G.ok();
      return { ok, ankles: ank.map((e) => [e.victim?.name, e.ok]), holder: o.holder(), guard: o.G.brief() };
    });
  },

  // ---------------------------------------------------------------- V off the ball: Pressure -> Catch
  // no enemy handler: the official toast, nothing spent; Catch is not available without Pressure's success
  async pressureRefuses() {
    return court({ at: { d: 26, s: 0 }, others: [{ name: 'M', d: 22, s: 10, ball: true }] }, async (o) => {
      const { p, L } = o;
      const r = L.activate(p, 'a2'), cd = o.cd('gold.pressure'), a2 = o.cur('a2');
      const ok = r.ok === false && r.reason === PRESSURE.toast && cd === 0 && a2 === 'gold.pressure';
      return { ok, reason: r.reason, cd, a2 };
    });
  },

  // the handler is dribbling (dribble frames): Pressure is countered - no loose ball, no Catch, Gold never falls
  async pressureCountered() {
    return court({ at: { d: 26, s: 0 }, others: [{ name: 'O', d: 23.5, s: 0, team: 1, ball: true }] }, async (o) => {
      const { sim, p, L, pl, O } = o;
      const ev = listen(sim, ['gold:pressure', EV.LOOSE]);
      pl.protect.open(O, PROT.STEAL, { dur: 1.2, kind: PROT_KIND.DRIBBLE, source: 'test.dribble' });
      const r = L.activate(p, 'a2');
      sim.run(1.0, null, NO_STOP);
      ev.off();
      const st = stages(ev, 'gold:pressure');
      const ok = r.ok && st.includes('countered') && !st.includes('loose') && !ev.some((e) => e.type === EV.LOOSE) && o.holder() === 'O' && o.cur('a2') !== 'gold.catch'
        && !(p.anime?.statuses || []).some((s) => /stun|knock/.test(String(s.id))) && o.cd('gold.pressure') > 0 && o.G.ok();
      return { ok, r: r.ok, stages: st, holder: o.holder(), a2: o.cur('a2'), guard: o.G.brief() };
    });
  },

  // an open handler: the ball comes LOOSE (never straight into Gold's hands), Catch opens, Catch recovers it through
  // the loose-ball system
  async pressureCatch() {
    return court({ at: { d: 26, s: 0 }, others: [{ name: 'O', d: 23.5, s: 0, team: 1, ball: true }] }, async (o) => {
      const { sim, p, L, pl } = o;
      const ev = listen(sim, ['gold:pressure', 'gold:catch', EV.LOOSE, EV.TRANSFER]);
      const r = L.activate(p, 'a2');
      let looseSeen = false, goldHeldBeforeCatch = false;
      sim.run(0.7, () => { if (!pl.holder()) looseSeen = true; if (p.ball) goldHeldBeforeCatch = true; }, NO_STOP);
      const a2 = o.cur('a2');
      const c = L.activate(p, 'a2');
      sim.run(1.0, null, NO_STOP);
      ev.off();
      const ok = r.ok && stages(ev, 'gold:pressure').includes('loose') && looseSeen && !goldHeldBeforeCatch && a2 === 'gold.catch' && c.ok
        && stages(ev, 'gold:catch').includes('caught') && o.holder() === p.name && o.G.ok();
      return { ok, r: r.ok, stages: stages(ev, 'gold:pressure'), looseSeen, goldHeldBeforeCatch, a2, catch: reasonOf(c), catchStages: stages(ev, 'gold:catch'), holder: o.holder(), guard: o.G.brief() };
    });
  },

  // freedom: Pressure on a handler out of reach commits and whiffs (the full cooldown; no loose ball, no Catch)
  async pressureWhiff() {
    return court({ at: { d: 26, s: 0 }, others: [{ name: 'O', d: 10, s: 12, team: 1, ball: true }] }, async (o) => {
      const { sim, p, L } = o;
      const ev = listen(sim, ['gold:pressure']);
      const r = L.activate(p, 'a2');
      sim.run(1.0, null, NO_STOP);
      ev.off();
      const ok = r.ok && stages(ev, 'gold:pressure').includes('whiff') && o.holder() === 'O' && o.cur('a2') !== 'gold.catch' && o.cd('gold.pressure') > PRESSURE.cooldown - 2 && o.G.ok();
      return { ok, stages: stages(ev, 'gold:pressure'), holder: o.holder(), a2: o.cur('a2'), cd: r3(o.cd('gold.pressure')), guard: o.G.brief() };
    });
  },

  // ---------------------------------------------------------------- the Awakening
  // the Awakening needs the ball (its toast); Chain Handles follows the stick (the segments change with it) and is
  // steal-proof; C turns into Drive (stick to the rim) or Fake Drive (stick away)
  async awakenNeedsBall() {
    return court({ at: { d: 26, s: 0 }, others: [{ name: 'M', d: 22, s: 10, ball: true }] }, async (o) => {
      const r = o.awaken();
      return { ok: r.ok === false && r.reason === AWAKEN.toast, reason: r.reason };
    });
  },

  async handlesSteer() {
    return court({ ball: true, at: { d: 26, s: 0 } }, async (o) => {
      const { sim, p, L, pl, S } = o;
      const aw = o.awaken(); sim.run(0.1, null, NO_STOP);
      const ev = listen(sim, ['gold:handles']);
      const h = o.toHoop(), side = { x: -h.y, y: h.x };
      S.stick = side;
      const r = L.activate(p, 'a1');
      let prot = 0;
      sim.run(1.0, () => { if (pl.protect.has?.(p, PROT.STEAL) || pl.protect.active?.(p, PROT.STEAL)) prot++; }, NO_STOP);
      const segA = ev.filter((e) => e.stage === 'beat').map((e) => e.seg);
      const brA = o.cur('a1');
      S.stick = { x: -h.x, y: -h.y };
      sim.run(0.9, null, NO_STOP);
      const segB = ev.filter((e) => e.stage === 'beat').map((e) => e.seg).slice(segA.length);
      const brB = o.cur('a1');
      S.stick = null;
      sim.run(HANDLES.dur, null, NO_STOP);
      ev.off();
      const ok = aw.ok && r.ok && prot > 0 && segA.length >= 2 && segB.length >= 2 && segB.includes('pullback') && !segA.includes('pullback')
        && brA === 'gold.drive' && brB === 'gold.fakeDrive' && stages(ev, 'gold:handles').includes('end') && !!p.ball && o.G.ok();
      return { ok, awaken: aw.ok, r: r.ok, prot, segA, segB, brA, brB, end: stages(ev, 'gold:handles').includes('end'), guard: o.G.brief() };
    });
  },

  // Drive and Fake Drive differ: Drive goes AT the rim (stuns a defender it passes, the shared dunk), Fake Drive comes
  // AWAY from it to shoot a jumper
  async driveVsFake() {
    const run = (stickBack) => court({ ball: true, at: { d: 22, s: 0 }, others: [{ name: 'D', d: 18, s: 1.5, team: 1 }] }, async (o) => {
      const { sim, p, L, h, S } = o;
      o.awaken(); sim.run(0.1, null, NO_STOP);
      const ev = listen(sim, ['gold:drive', 'gold:fake', SHOOT_EV.SCORED, 'play:dunk.start', 'play:finish.start']);
      const t = o.toHoop();
      S.stick = stickBack ? { x: -t.x, y: -t.y } : { ...t };
      L.activate(p, 'a1'); sim.run(0.5, null, NO_STOP);
      const branch = o.cur('a1');
      const d0 = Math.hypot(h.x - p.pos.x, h.y - p.pos.y);
      const r = L.activate(p, 'a1');
      S.stick = null;
      let minD = d0, maxD = d0;
      sim.run(3.0, () => { const d = Math.hypot(h.x - p.pos.x, h.y - p.pos.y); minD = Math.min(minD, d); maxD = Math.max(maxD, d); }, NO_STOP);
      ev.off();
      return { branch, r: reasonOf(r), d0: r3(d0), minD: r3(minD), maxD: r3(maxD), drive: stages(ev, 'gold:drive'), fake: stages(ev, 'gold:fake'), scored: ev.filter((e) => e.type === SHOOT_EV.SCORED).map((e) => e.pts), guard: o.G.ok() };
    });
    const D = await run(false), F = await run(true);
    const ok = D.branch === 'gold.drive' && F.branch === 'gold.fakeDrive' && D.r === true && F.r === true
      && D.drive.includes('start') && D.minD < 6 && F.fake.includes('feint') && F.fake.includes('snatch') && F.fake.includes('shot') && F.maxD > F.d0 + 3
      && D.guard && F.guard;
    return { ok, drive: D, fake: F };
  },

  // Golden Eye: official refusals (no fresh enemy pass; too far), then a fresh enemy pass within range is snatched
  async goldenEye() {
    return court({ ball: true, at: { d: 26, s: 0 }, others: [{ name: 'O1', d: 30, s: 16, team: 1 }, { name: 'O2', d: 30, s: -4, team: 1 }, { name: 'O3', d: 8, s: 20, team: 1 }, { name: 'O4', d: 60, s: 20, team: 1 }] }, async (o) => {
      const { sim, p, L, pl, O1, O2, O3, O4 } = o;
      const aw = o.awaken(); sim.run(0.1, null, NO_STOP);
      const out = { awaken: aw.ok };
      // the ball to O1 (the authority's restart: a test hand-over)
      pl.ball.restart(O1, { why: 'test' }); sim.run(0.1, null, NO_STOP);
      out.a2 = o.cur('a2');
      out.noPass = L.activate(p, 'a2').reason;
      // a pass far away from Gold
      place(sim, O1, o.pos({ d: 60, s: -20 }).x, o.pos({ d: 60, s: -20 }).y, 0);
      pl.pass.throw(O1, { to: O4 }); sim.run(0.08, null, NO_STOP);
      out.far = L.activate(p, 'a2').reason;
      sim.run(2.0, null, NO_STOP);
      // O4 passes toward O2, close to Gold
      place(sim, O4, o.pos({ d: 30, s: 16 }).x, o.pos({ d: 30, s: 16 }).y, 0); sim.run(0.05, null, NO_STOP);
      const ev = listen(sim, ['gold:goldenEye', EV.PASS_INTERCEPT]);
      const holderBefore = o.holder();
      pl.pass.throw(O4, { to: O2 }); sim.run(0.08, null, NO_STOP);
      const r = L.activate(p, 'a2');
      sim.run(1.0, null, NO_STOP);
      ev.off();
      out.holderBefore = holderBefore;
      out.r = reasonOf(r);
      out.stages = stages(ev, 'gold:goldenEye');
      out.holder = o.holder();
      out.usesLeft = L.abilities.usesLeft(p, 'gold.goldenEye');
      const ok = out.awaken && out.a2 === 'gold.goldenEye' && out.noPass === GOLDEN_EYE.toastPass && out.far === GOLDEN_EYE.toastFar && holderBefore === 'O4'
        && out.r === true && out.stages.includes('lock') && out.stages.includes('catch') && out.holder === p.name && out.usesLeft === 0 && o.G.ok();
      return { ok, ...out, guard: o.G.brief() };
    });
  },

  // I'm Better: official refusals (nobody in front; too far from the hoop); with a defender in front: through him,
  // the reverse dunk, 2 points once, one use
  async imBetter() {
    const refuse = await court({ ball: true, at: { d: 16, s: 0 } }, async (o) => { o.awaken(); o.sim.run(0.1, null, NO_STOP); return o.L.activate(o.p, 'a3').reason; });
    const far = await court({ ball: true, at: { d: 40, s: 0 }, others: [{ name: 'D', d: 36, s: 0, team: 1 }] }, async (o) => { o.awaken(); o.sim.run(0.1, null, NO_STOP); return o.L.activate(o.p, 'a3').reason; });
    const go = await court({ ball: true, at: { d: 16, s: 0 }, others: [{ name: 'D', d: 12, s: 0, team: 1 }] }, async (o) => {
      const { sim, p, L } = o;
      o.awaken(); sim.run(0.1, null, NO_STOP);
      const ev = listen(sim, ['gold:imBetter', SHOOT_EV.SCORED]);
      const r = L.activate(p, 'a3');
      sim.run(5.0, null, NO_STOP);
      ev.off();
      const sc = scoredBy(ev, p);
      return { r: reasonOf(r), stages: stages(ev, 'gold:imBetter'), pts: sc.map((e) => e.pts), uses: L.abilities.usesLeft(p, 'gold.imBetter'), guard: o.G.ok() };
    });
    const ok = refuse === IM_BETTER.toastFront && far === IM_BETTER.toastFar && go.r === true && go.stages.includes('challenge') && go.stages.includes('reverse')
      && go.pts.length === 1 && go.pts[0] === IM_BETTER.points && go.uses === 0 && go.guard;
    return { ok, refuse, far, go };
  },

  // ---------------------------------------------------------------- the Zone
  // Gold Vision: pass speed x1.5, dribble speed x1.25, +1 dribble charge, distance x1.2 through play.mods, and gone at
  // the Zone's end
  async vision() {
    return court({ ball: true, at: { d: 26, s: 0 } }, async (o) => {
      const { sim, p, L, pl } = o;
      const keys = Object.keys(GOLD.VISION_CAPS);
      const base = Object.fromEntries(keys.map((k) => [k, P(k, p)]));
      L.meters.add(p, 'zone', 1);
      const r = L.activate(p, 'zone'); sim.run(0.2, null, NO_STOP);
      const on = Object.fromEntries(keys.map((k) => [k, P(k, p)]));
      const mods = pl.mods.list(p).filter((m) => m.family === VISION.family).length;
      L.meters.endZone(p, 'test'); sim.run(0.1, null, NO_STOP);
      const off = Object.fromEntries(keys.map((k) => [k, P(k, p)]));
      const ratio = Object.fromEntries(keys.map((k) => [k, r3(on[k] / base[k])]));
      const back = keys.every((k) => r3(off[k]) === r3(base[k]));
      const ok = r.ok && mods === 1 && r3(ratio['pass.speed']) === VISION.passSpeed && keys.every((k) => ratio[k] !== 1) && back && pl.mods.list(p).filter((m) => m.family === VISION.family).length === 0;
      return { ok, r: reasonOf(r), keys, ratio, mods, back };
    });
  },

  // ---------------------------------------------------------------- determinism
  async determinism() {
    const runOnce = () => court({ seed: 21, ball: true, at: { d: 24, s: 3 }, others: [{ name: 'D', d: 19, s: 2, team: 1 }, { name: 'M', d: 22, s: 14 }] }, async (o) => {
      const { sim, p, L } = o;
      const ev = listen(sim, ['gold:street', 'gold:elbow', 'gold:return', 'gold:handles', 'gold:drive', SHOOT_EV.SCORED]);
      const trace = [];
      let f = 0;
      const tr = () => { if (f++ % 6 === 0) trace.push([r3(p.pos.x), r3(p.pos.y), r3(p.z || 0)]); };
      L.activate(p, 'a1'); sim.run(1.9, tr, NO_STOP);
      L.activate(p, 'a1'); sim.run(1.0, tr, NO_STOP);
      L.activate(p, 'a1'); sim.run(1.6, tr, NO_STOP);
      o.awaken(); sim.run(0.1, tr, NO_STOP);
      o.S.stick = o.toHoop();
      L.activate(p, 'a1'); sim.run(0.6, tr, NO_STOP);
      L.activate(p, 'a1'); sim.run(2.5, tr, NO_STOP);
      ev.off();
      const s = JSON.stringify({ trace, ev: ev.map((e) => [e.type, e.stage ?? null, r3(e.t)]) });
      let hsh = 2166136261; for (let i = 0; i < s.length; i++) { hsh ^= s.charCodeAt(i); hsh = Math.imul(hsh, 16777619) >>> 0; }
      return { hsh, n: trace.length, events: ev.length };
    });
    const a = await runOnce(), b = await runOnce();
    return { ok: a.hsh === b.hsh && a.n > 30 && a.events > 8, a, b };
  },

  // ---------------------------------------------------------------- no leaks
  // after the Awakening ends mid Chain Handles, after the Zone, after a leave (unequip) mid transaction, after the
  // match's results: no gold statuses or play mods on anyone, no reservation, no open link
  async noLeaks() {
    return court({ ball: true, at: { d: 26, s: -6 }, others: [{ name: 'M', d: 22, s: 10 }] }, async (o) => {
      const { sim, p, L, pl, M } = o;
      const all = () => sim.world.athletes.flatMap((a) => o.goldStatuses(a).map((id) => `${a.name}:${id}`));
      const mods = () => sim.world.athletes.reduce((n, a) => n + pl.mods.list(a).length, 0);
      const links = () => pl.link.list().filter((x) => x.state === 'open').length;
      const out = {};
      o.awaken(); sim.run(0.1, null, NO_STOP);
      L.activate(p, 'a1'); sim.run(0.6, null, NO_STOP);
      out.midHandles = all().length;
      L.meters.endAwaken(p, 'test'); sim.run(0.2, null, NO_STOP);
      out.awaken = { statuses: all(), R: pl.reserve.list().length, a1: o.cur('a1'), runs: (p.anime?.runs || []).filter((r) => !r.done).map((r) => r.ab.id) };
      L.meters.add(p, 'zone', 1); L.activate(p, 'zone'); sim.run(0.2, null, NO_STOP);
      out.zoneOn = mods();
      L.meters.endZone(p, 'test'); sim.run(0.1, null, NO_STOP);
      out.zone = { statuses: all(), mods: mods() };
      // the chain to the Elbow Pass, then Gold leaves the game mid-transaction
      L.abilities.resetCooldown(p, 'gold.streetDribble');
      L.activate(p, 'a1'); sim.run(1.9, null, NO_STOP);
      L.activate(p, 'a1'); sim.run(1.0, null, NO_STOP);
      out.midTx = { tx: GOLD.txOf(p)?.state ?? null, links: links(), holder: o.holder() };
      L.cleanupSource(p, 'leave'); L.unequip(p); sim.run(0.1, null, NO_STOP);
      out.leave = { statuses: all(), runs: (p.anime?.runs || []).filter((r) => !r.done).length, links: links(), tx: GOLD.txOf(p)?.state ?? null, mods: mods() };
      L.equip(p, 'gold'); sim.run(0.1, null, NO_STOP);
      // a Needle boost on M, then the match ends
      pl.pass.throw(M, { to: p }); sim.run(1.2, null, NO_STOP);
      L.activate(p, 'a2'); sim.run(1.2, null, NO_STOP);
      out.boostOn = mods();
      pl.emit(EV.MATCH + 'results', { who: null }); sim.run(0.1, null, NO_STOP);
      out.end = { statuses: all(), R: pl.reserve.list().length, links: links(), mods: mods() };
      const ok = out.awaken.statuses.length === 0 && out.awaken.R === 0 && out.awaken.a1 === 'gold.streetDribble' && out.awaken.runs.length === 0
        && out.zoneOn > 0 && out.zone.statuses.length === 0 && out.zone.mods === 0
        && out.midTx.tx === 'open' && out.midTx.links === 1 && out.leave.statuses.length === 0 && out.leave.runs === 0 && out.leave.links === 0 && out.leave.tx === null
        && out.end.statuses.length === 0 && out.end.R === 0 && out.end.links === 0;
      return { ok, ...out };
    });
  },
};
