// SPIDER on the play layer (request 12 §11; docs/anime/spider.md): Roll Away (two charges, no steal protection - the
// game's own toast; inside the arc it rolls at the rim and finishes), Shot Sense (an opposing shot or pass within his
// reach is caught; out of reach nothing happens), Say Hi (a ragdolled enemy close by is webbed up, his time down
// extended, Spider off to the rim; refused with the official toast when nobody is down), Teamwork (a teammate thrown at
// the holder steals; a dribble's frames ankle him; the refusals), Senses (the automatic evasive dribble answers a steal,
// one per gap), Catch (an opposing pass in the air, from anywhere: webbed back, the flip, the self-oop, slammed for 3;
// once; refused with nothing in the air), the Zone's mods and the no-leak sweep. Every test guards the ball's integrity
// every frame.
//   node tools/anime-test.mjs play-spider
import { makeSim } from './harness.js';
import { probeAt, refusedOrPunish } from './q14-probe.js';
import { PROT, PROT_KIND, EV, ACT } from '../play/contracts.js';
import { cooldownKey, getAbility } from '../core/ability.js';
import '../styles/spider/index.js';
import { ragdolled } from '../styles/spider/index.js';
import { IDS, TOAST, ROLL, SENSE, HI, TEAM, SENSES, CATCH, ZONE } from '../styles/spider/config.js';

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
// a practice court with the play layer: you (SPIDER, team 0) and the listed athletes; positions in feet from the hoop
// you attack: { d (out from the baseline), s (sideways) }; others default to team 1
async function court({ seed = 7, ball = false, at = { d: 25, s: 0 }, others = [] } = {}, fn) {
  const sim = await makeSim({ seed, mode: 'practice', play: true, you: { style: 'spider', ball, brain: 'idle' } });
  try {
    const p = sim.you; p.animeTeam = 0;
    const L = sim.layer, E = L.engine, h = E.attackHoop(p), pl = sim.play;
    const pos = (o) => ({ x: h.x + h.dir * o.d, y: h.y + (o.s || 0) });
    const out = { sim, p, L, E, h, pl, pos };
    for (const o of others) {
      const a = sim.add({ name: o.name, x: pos(o).x, y: pos(o).y, brain: 'idle', ball: !!o.ball, facing: 0, style: o.style });
      a.animeTeam = o.team ?? 1; out[o.name] = a;
    }
    sim.run(0.1, null, NO_STOP);
    const toward = (a, b) => Math.atan2(b.y - a.y, b.x - a.x);
    place(sim, p, pos(at).x, pos(at).y, at.face ?? toward(pos(at), h));
    for (const o of others) place(sim, out[o.name], pos(o).x, pos(o).y, o.face ?? toward(pos(o), pos(at)));
    sim.run(0.05, null, NO_STOP);
    out.G = guard(sim);
    out.run = (s) => sim.run(s, null, NO_STOP);
    out.holder = () => pl.holder()?.name ?? null;
    out.shoot = (q) => { const c = h.rimCenter ? h.rimCenter() : { x: h.x, y: h.y }; return pl.shoot.begin(q, { aim: { x: c.x, y: c.y }, hold: true, dir: { x: 0, y: 0 } }); };
    return await fn(out);
  } finally { sim.dispose(); }
}
const cd = (q, id) => { const st = q.anime.abil.get(cooldownKey(id)); return st ? r3(st.charges < st.chargesMax ? st.cd : 0) : 0; };
const stateOf = (o, id) => o.L.abilities.stateOf(o.p, getAbility(id));
const awaken = (o, who = o.p) => { who.anime.meter.awaken = 1; return o.L.meters.awaken(who); };
const zoneOn = (o, who = o.p) => { who.anime.meter.zone = 1; return o.L.meters.zone(who); };
const spiderStatuses = (L, q) => (L.status.list ? L.status.list(q) : q.anime?.statuses || []).filter((s) => String(s.source || '').startsWith('spider.') || String(s.id || '').startsWith('spider.'));

export const tests = {
  // ---------------------------------------------------------------- ROLL AWAY
  // a sideways roll away from the man in his face, the ball kept, NO steal protection on him mid-roll (the game's toast:
  // "Ball can be stolen"); two charges, the third press refused
  async rollTwice() {
    return court({ ball: true, at: { d: 40, s: 0 }, others: [{ name: 'Def', d: 36, s: 3 }] }, (o) => {
      const ev = listen(o.sim, ['spider:roll']);
      const x0 = { x: o.p.pos.x, y: o.p.pos.y };
      const r1 = o.L.activate(o.p, 'a1', {});
      o.run(ROLL.tuck + ROLL.roll * 0.5);
      const mid = { steal: o.pl.protect.has(o.p, PROT.STEAL), stealAb: o.pl.protect.has(o.p, PROT.STEAL_ABILITY) };
      o.run(ROLL.roll * 0.5 + ROLL.settle + 0.15);
      const moved = r3(D2(x0, o.p.pos)), away = (o.p.pos.y - x0.y) * (o.Def.pos.y - x0.y) < 0;
      const left1 = stateOf(o, IDS.rollAway).charges;
      const r2 = o.L.activate(o.p, 'a1', {});
      o.run(ROLL.tuck + ROLL.roll + ROLL.settle + 0.15);
      const left2 = stateOf(o, IDS.rollAway).charges;
      const c3 = o.L.check(o.p, 'a1', {});
      const tucks = ev.filter((e) => e.stage === 'tuck');
      const ok = r1.ok && r2.ok && !mid.steal && !mid.stealAb && moved > ROLL.dist * 0.7 && away && !!o.p.ball
        && left1 === 1 && left2 === 0 && !c3.ok && tucks.length === 2 && tucks.every((e) => !e.finish) && o.G.ok();
      return { ok, r1: r1.ok || r1.reason, r2: r2.ok || r2.reason, mid, moved, away, left1, left2, c3: c3.reason, cd: cd(o.p, IDS.rollAway), G: o.G.brief() };
    });
  },
  // inside the arc the roll goes at the rim and finishes: the play layer's real finish, and it scores
  async rollFinish() {
    return court({ ball: true, at: { d: 16, s: 3 } }, (o) => {
      const ev = listen(o.sim, ['spider:roll', EV.BALL_SCORE]);
      const d0 = r3(D2(o.p.pos, o.h));
      const r = o.L.activate(o.p, 'a1', {});
      o.run(ROLL.tuck + ROLL.roll + ROLL.settle + 0.1);
      const end = ev.find((e) => e.stage === 'end');
      for (let i = 0; i < 80 && !ev.some((e) => e.type === EV.BALL_SCORE); i++) o.run(0.05);
      const sc = ev.find((e) => e.type === EV.BALL_SCORE);
      const tuck = ev.find((e) => e.stage === 'tuck');
      const ok = r.ok && tuck?.finish === true && end?.finish?.ok === true && !!sc && sc.pts === 2 && o.G.ok();
      return { ok, r: r.ok || r.reason, d0, finish: end?.finish, pts: sc?.pts ?? null, G: o.G.brief() };
    });
  },
  // a press out of reach of everyone, outside the arc: still a roll (freedom), no target needed
  async rollAlone() {
    return court({ ball: true, at: { d: 40, s: 0 } }, (o) => {
      const x0 = { x: o.p.pos.x, y: o.p.pos.y };
      const r = o.L.activate(o.p, 'a1', {});
      o.run(ROLL.tuck + ROLL.roll + ROLL.settle + 0.15);
      const moved = r3(D2(x0, o.p.pos));
      return { ok: r.ok && moved > ROLL.dist * 0.7 && !!o.p.ball && o.G.ok(), moved };
    });
  },

  // ---------------------------------------------------------------- SHOT SENSE
  // an opposing shot within his reach: caught (the ball is his); the cooldown runs
  async senseCatchesShot() {
    return court({ at: { d: 18, s: 0 }, others: [{ name: 'Sho', d: 22, s: 2, ball: true }] }, (o) => {
      const ev = listen(o.sim, ['spider:sense']);
      const r = o.L.activate(o.p, 'a1', {});
      o.run(SENSE.ready + 0.1);
      const s = o.shoot(o.Sho);
      o.sim.run(2.2, () => (o.p.ball ? true : undefined), NO_STOP);
      o.run(0.05);
      const ok = r.ok && !!(s.ok || s.buffered) && !!o.p.ball && ev.some((e) => e.stage === 'catch' && e.kind === 'shot')
        && ev.some((e) => e.stage === 'ready' && e.toast === TOAST.senseOn) && Math.abs(cd(o.p, IDS.shotSense) - SENSE.cooldown) < 4 && o.G.ok();
      return { ok, r: r.ok || r.reason, shot: s.ok || s.reason, ball: !!o.p.ball, stages: ev.map((e) => e.stage), cd: cd(o.p, IDS.shotSense), G: o.G.brief() };
    });
  },
  // an opposing pass flying through his reach: caught
  async senseCatchesPass() {
    return court({ at: { d: 30, s: 0 }, others: [{ name: 'Pas', d: 30, s: -14, ball: true }, { name: 'Rcv', d: 30, s: 14 }] }, (o) => {
      const ev = listen(o.sim, ['spider:sense']);
      o.L.activate(o.p, 'a1', {});
      o.run(SENSE.ready + 0.1);
      const t = o.pl.pass.throw(o.Pas, { to: o.Rcv });
      o.sim.run(1.6, () => (o.p.ball ? true : undefined), NO_STOP);
      o.run(0.05);
      const ok = !!t.ok && !!o.p.ball && ev.some((e) => e.stage === 'catch' && e.kind === 'pass') && !o.Rcv.ball && o.G.ok();
      return { ok, thrown: t.ok || t.reason, holder: o.holder(), stages: ev.map((e) => e.stage), G: o.G.brief() };
    });
  },
  // "you need to be close to the ball": a shot from beyond his reach is not caught; the senses close on time
  async senseOutOfReach() {
    return court({ at: { d: 12, s: 0 }, others: [{ name: 'Sho', d: 12 + SENSE.range + 12, s: 8, ball: true }] }, (o) => {
      const ev = listen(o.sim, ['spider:sense', EV.BLOCK]);
      o.L.activate(o.p, 'a1', {});
      o.run(SENSE.ready + 0.1);
      o.shoot(o.Sho);
      o.run(SENSE.dur + 0.3);
      const off = ev.find((e) => e.stage === 'off');
      const ok = !o.p.ball && !ev.some((e) => e.stage === 'catch') && !ev.some((e) => e.type === EV.BLOCK) && off?.caught === false && spiderStatuses(o.L, o.p).length === 0 && o.G.ok();
      return { ok, stages: ev.map((e) => e.stage || e.type), holder: o.holder(), G: o.G.brief() };
    });
  },

  // ---------------------------------------------------------------- SAY HI
  // nobody down near him: refused with the official toast, nothing runs, no cooldown
  async sayHiRefused() {
    return court({ ball: true, at: { d: 30, s: 0 }, others: [{ name: 'Def', d: 26, s: 3 }] }, (o) => {
      const fails = listen(o.sim, ['ability:fail']);
      const r = o.L.activate(o.p, 'a2', {});
      o.run(0.4);
      const ok = (r.ok === false || r.buffered) && fails.some((f) => f.reason === TOAST.ragdoll) && o.L.abilities.running(o.p).length === 0 && cd(o.p, IDS.sayHi) === 0;
      return { ok, r: r.ok || r.reason, fails: fails.map((f) => f.reason), cd: cd(o.p, IDS.sayHi) };
    });
  },
  // a defender knocked down next to him: webbed up (his time down longer), Spider off to the rim with the ball
  async sayHiOnFallen() {
    return court({ ball: true, at: { d: 40, s: 0 }, others: [{ name: 'Def', d: 36, s: 3 }] }, (o) => {
      const down = 0.8;
      o.E.knockdown(o.Def, down, { x: 0, y: 1 }, { by: o.p, source: 'test', ankle: false });
      o.run(0.05);
      const ev = listen(o.sim, ['spider:sayHi']);
      const x0 = { x: o.p.pos.x, y: o.p.pos.y }, d0 = D2(o.p.pos, o.h);
      const r = o.L.activate(o.p, 'a2', {});
      o.run(down + 0.2);
      const stillDown = ragdolled(o.L, o.Def);
      o.run(HI.web + HI.yank + HI.dash + 0.2);
      const closer = r3(d0 - D2(o.p.pos, o.h)), moved = r3(D2(x0, o.p.pos));
      const st = ev.map((e) => e.stage);
      const ok = r.ok && ['web', 'yank', 'dash'].every((s) => st.includes(s)) && stillDown && closer > HI.dashDist * 0.6 && !!o.p.ball
        && Math.abs(cd(o.p, IDS.sayHi) - HI.cooldown) < 4 && o.G.ok();
      return { ok, r: r.ok || r.reason, stages: st, stillDown, closer, moved, cd: cd(o.p, IDS.sayHi), G: o.G.brief() };
    });
  },

  // ---------------------------------------------------------------- TEAMWORK
  // the teammate next to him is thrown at the standing holder and steals the ball
  async teamworkSteals() {
    return court({ at: { d: 34, s: 0 }, others: [{ name: 'Mate', d: 34, s: 6, team: 0 }, { name: 'Car', d: 20, s: 2, ball: true }] }, (o) => {
      const ev = listen(o.sim, ['spider:teamwork']);
      const m0 = { x: o.Mate.pos.x, y: o.Mate.pos.y };
      const r = o.L.activate(o.p, 'a2', {});
      o.run(TEAM.web + TEAM.swing + TEAM.fly + 0.3);
      const st = ev.map((e) => e.stage), flew = r3(D2(m0, o.Mate.pos));
      const ok = r.ok && st.includes('fly') && st.includes('steal') && o.holder() === 'Mate' && flew > 8 && o.pl.reserve.list().length === 0 && o.G.ok();
      return { ok, r: r.ok || r.reason, stages: st, holder: o.holder(), flew, G: o.G.brief() };
    });
  },
  // a protected dribble ankles the thrown teammate (the ball stays); i-frames refuse the swipe
  async teamworkCounters() {
    const one = (kind) => court({ at: { d: 34, s: 0 }, others: [{ name: 'Mate', d: 34, s: 6, team: 0 }, { name: 'Car', d: 20, s: 2, ball: true }] }, (o) => {
      const dr = kind === 'dribble';
      o.pl.protect.open(o.Car, dr ? PROT.STEAL_ABILITY : PROT.BALL, { dur: 3, kind: dr ? PROT_KIND.DRIBBLE : PROT_KIND.IFRAME, source: 'test' });
      if (dr) o.pl.protect.open(o.Car, PROT.STEAL, { dur: 3, kind: PROT_KIND.DRIBBLE, source: 'test' });
      const ev = listen(o.sim, ['spider:teamwork']);
      o.L.activate(o.p, 'a2', {});
      o.run(TEAM.web + TEAM.swing + TEAM.fly + 0.3);
      return { stages: ev.map((e) => e.stage), why: ev.find((e) => e.why)?.why ?? null, holder: o.holder(), mateDown: ragdolled(o.L, o.Mate) || !!o.Mate.down || o.L.status.hasFlag(o.Mate, 'stunned'), G: o.G.ok() };
    });
    const res = { dribble: await one('dribble'), iframe: await one('iframe') };
    const ok = res.dribble.stages.includes('ankle') && res.dribble.holder === 'Car' && res.iframe.stages.includes('miss') && res.iframe.holder === 'Car' && res.dribble.G && res.iframe.G;
    return { ok, res };
  },
  // the toasts: no teammate close / no enemy holder
  async teamworkRefusals() {
    const noMate = await court({ at: { d: 34, s: 0 }, others: [{ name: 'Mate', d: 34, s: TEAM.mateRange + 10, team: 0 }, { name: 'Car', d: 20, s: 2, ball: true }] }, (o) => o.L.check(o.p, 'a2', {}).reason);
    const noEnemy = await court({ at: { d: 34, s: 0 }, others: [{ name: 'Mate', d: 34, s: 6, team: 0, ball: true }, { name: 'Car', d: 20, s: 2 }] }, (o) => o.L.check(o.p, 'a2', {}).reason);
    return { ok: noMate === TOAST.teammate && noEnemy === TOAST.enemyBall, noMate, noEnemy };
  },

  // ---------------------------------------------------------------- the Awakening, SENSES
  async awakenNeedsBall() {
    return court({ ball: false }, (o) => { const r = awaken(o); return { ok: !r.ok && !o.p.anime.awaken?.active, r: r.reason }; });
  },
  // with the ball: a steal pressed at him is answered by an automatic evasive dribble, the ball kept; a second steal
  // inside the gap is not answered (the counterplay)
  async sensesAutoDribble() {
    return court({ ball: true, at: { d: 30, s: 0 }, others: [{ name: 'Th', d: 27, s: 1.5 }] }, (o) => {
      const aw = awaken(o); o.run(0.1);
      const ev = listen(o.sim, ['spider:senses']);
      const r = o.L.activate(o.p, 'a1', {});
      o.run(0.2);
      o.pl.input.setAim(o.Th, { x: o.p.pos.x, y: o.p.pos.y });
      o.pl.input.press(o.Th, ACT.STEAL, {});
      o.run(0.7);
      const kept = !!o.p.ball, autos1 = ev.filter((e) => e.stage === 'auto').length;
      place(o.sim, o.Th, o.p.pos.x + 2, o.p.pos.y, Math.PI);
      o.run(0.05);
      o.pl.input.setAim(o.Th, { x: o.p.pos.x, y: o.p.pos.y });
      o.pl.input.press(o.Th, ACT.STEAL, {});
      o.run(0.3);
      const autos2 = ev.filter((e) => e.stage === 'auto').length;
      const on = ev.find((e) => e.stage === 'on');
      const ok = aw.ok && r.ok && on?.toast === TOAST.sensesOn && autos1 === 1 && kept && autos2 === 1 && o.G.ok();
      return { ok, aw: aw.ok || aw.reason, r: r.ok || r.reason, autos1, kept, autos2, holder: o.holder(), G: o.G.brief() };
    });
  },
  // the state lasts its 30 s and closes cleanly
  async sensesLasts() {
    return court({ ball: true, at: { d: 30, s: 0 } }, (o) => {
      awaken(o); o.run(0.1);
      const ev = listen(o.sim, ['spider:senses']);
      o.L.activate(o.p, 'a1', {});
      o.run(SENSES.dur - 1);
      const mid = o.L.abilities.running(o.p).some((R) => R.ab?.id === IDS.senses || R.id === IDS.senses);
      o.run(1.5);
      const ok = mid && ev.some((e) => e.stage === 'off') && spiderStatuses(o.L, o.p).length === 0 && o.G.ok();
      return { ok, mid, stages: ev.map((e) => e.stage) };
    });
  },

  // ---------------------------------------------------------------- CATCH
  // an opposing pass across the court, far from him: webbed back, the flip, the self-oop, slammed for 3; once
  async catchScores3() {
    return court({ ball: true, at: { d: 50, s: 0 }, others: [{ name: 'Pas', d: 70, s: -14 }, { name: 'Rcv', d: 70, s: 14 }] }, (o) => {
      const aw = awaken(o); o.run(0.1);
      o.pl.ball.transfer(o.p, o.Pas, 'steal', { force: true, anyPhase: true }); o.run(0.1);
      const none = o.L.check(o.p, 'a3', {});
      const ev = listen(o.sim, ['spider:catch', EV.BALL_SCORE]);
      const t = o.pl.pass.throw(o.Pas, { to: o.Rcv });
      o.run(0.1);
      const r = o.L.activate(o.p, 'a3', {});
      for (let i = 0; i < 120 && !ev.some((e) => e.type === EV.BALL_SCORE); i++) o.run(0.05);
      o.run(0.6);
      const sc = ev.find((e) => e.type === EV.BALL_SCORE), st = ev.filter((e) => e.stage).map((e) => e.stage);
      const ok = aw.ok && none.reason === TOAST.noFlight && !!t.ok && r.ok && ['web', 'take', 'flip', 'toss', 'catch', 'dunk', 'slam'].every((s) => st.includes(s))
        && sc?.pts === CATCH.pts && stateOf(o, IDS.catch).uses === 0 && o.pl.reserve.list().length === 0 && o.L.abilities.running(o.p).filter((R) => (R.ab?.id || R.id) === IDS.catch).length === 0 && o.G.ok();
      return { ok, aw: aw.ok || aw.reason, none: none.reason, thrown: t.ok || t.reason, r: r.ok || r.reason, stages: st, pts: sc?.pts ?? null, uses: stateOf(o, IDS.catch).uses, G: o.G.brief() };
    });
  },
  // q14-protect3 (n26): the self-pass toss stays exposed, but from the catch the once-per-Awakening slam refuses
  // ordinary blocks and steals; an ability block (a special counter) still meets it
  async catchSlamProtected() {
    return court({ ball: true, at: { d: 50, s: 0 }, others: [{ name: 'Pas', d: 70, s: -14 }, { name: 'Rcv', d: 70, s: 14 }] }, (o) => {
      const aw = awaken(o); o.run(0.1);
      o.pl.ball.transfer(o.p, o.Pas, 'steal', { force: true, anyPhase: true }); o.run(0.1);
      const pr = probeAt(o.sim, o.p, o.Rcv);
      o.pl.pass.throw(o.Pas, { to: o.Rcv });
      o.run(0.1);
      const r = o.L.activate(o.p, 'a3', {});
      for (let i = 0; i < 120 && !pr.seen; i++) o.run(0.05);
      o.run(1.2); pr.off();
      const ok = aw.ok && r.ok && pr.seen && pr.ordinaryBlock === 'refused' && refusedOrPunish(pr.ordinarySteal) && pr.abilityBlock === 'open' && o.G.ok();
      return { ok, r: r.ok || r.reason, probe: pr, G: o.G.brief() };
    });
  },
  // an opposing shot in the air works too (the rim it was going to is not his)
  async catchShot() {
    return court({ ball: true, at: { d: 60, s: 0 }, others: [{ name: 'Sho', d: 20, s: 4 }] }, (o) => {
      awaken(o); o.run(0.1);
      o.pl.ball.transfer(o.p, o.Sho, 'steal', { force: true, anyPhase: true }); o.run(0.1);
      const ev = listen(o.sim, ['spider:catch']);
      const s = o.shoot(o.Sho);
      let r = null;
      for (let i = 0; i < 40 && !r?.ok; i++) { o.run(0.05); if (o.L.check(o.p, 'a3', {}).ok) r = o.L.activate(o.p, 'a3', {}); }
      o.run(0.5);
      const st = ev.map((e) => e.stage);
      const ok = !!(s.ok || s.buffered) && !!r?.ok && st.includes('take') && o.G.ok();
      return { ok, shot: s.ok || s.reason, r: r ? (r.ok || r.reason) : null, stages: st, why: ev.find((e) => e.why)?.why ?? null, holder: o.holder(), G: o.G.brief() };
    });
  },

  // ---------------------------------------------------------------- Zone SENSES
  async zoneMods() {
    return court({ ball: true, at: { d: 30, s: 0 } }, (o) => {
      const z = zoneOn(o); o.run(0.1);
      const mods = () => o.pl.mods.list(o.p).filter((m) => m.source === IDS.zone);
      const on = mods().length;
      const caps = Object.keys(mods()[0]?.caps || {}).map((k) => k.replace(/^pp./, ''));
      o.L.meters.endZone(o.p, 'test'); o.run(0.1);
      const ok = z.ok && on === 1 && ['move.run', 'shoot.prep', 'dribble.charges'].every((k) => caps.includes(k)) && mods().length === 0 && ZONE.dribbles === 1;
      return { ok, z: z.ok || z.reason, on, caps, off: mods().length };
    });
  },

  // ---------------------------------------------------------------- no leak: mid-move disconnect, Awakening and Zone end, unequip
  async noLeakPlay() {
    return court({ at: { d: 34, s: 0 }, others: [{ name: 'Mate', d: 34, s: 6, team: 0 }, { name: 'Car', d: 20, s: 2, ball: true }] }, (o) => {
      zoneOn(o); o.run(0.1);
      o.L.activate(o.p, 'a2', {}); o.run(TEAM.web + TEAM.swing * 0.5);       // mid Teamwork (a reservation and a web held)...
      o.L.cleanupSource(o.p, 'leave');                                       // ...a disconnect
      o.L.meters.endZone(o.p, 'test');
      o.L.unequip(o.p);
      o.run(0.5);
      const res = {
        reserved: o.pl.reserve.list().length,
        mods: [o.p, o.Car, o.Mate].map((q) => o.pl.mods.list(q).length).reduce((a, b) => a + b, 0),
        statuses: [o.p, o.Car, o.Mate].map((q) => spiderStatuses(o.L, q).length).reduce((a, b) => a + b, 0),
        runs: o.L.abilities.running(o.p).length,
        tethers: (o.pl.tether?.list?.() || []).filter((T) => String(T.source || '').startsWith('spider.')).length,
      };
      const ok = Object.values(res).every((v) => v === 0) && o.G.ok();
      return { ok, res, G: o.G.brief() };
    });
  },
  // mid Catch (a reservation, a web, an aerial self-pass) when the match ends: nothing left behind
  async noLeakCatch() {
    return court({ ball: true, at: { d: 50, s: 0 }, others: [{ name: 'Pas', d: 70, s: -14 }, { name: 'Rcv', d: 70, s: 14 }] }, (o) => {
      awaken(o); o.run(0.1);
      o.pl.ball.transfer(o.p, o.Pas, 'steal', { force: true, anyPhase: true }); o.run(0.1);
      o.pl.pass.throw(o.Pas, { to: o.Rcv }); o.run(0.1);
      o.L.activate(o.p, 'a3', {}); o.run(CATCH.web + CATCH.flip + 0.2);
      o.L.cleanupSource(o.p, 'leave');
      o.L.meters.endAwaken(o.p, 'test');
      o.L.unequip(o.p);
      o.run(0.6);
      const res = { reserved: o.pl.reserve.list().length, mods: o.pl.mods.list(o.p).length, statuses: spiderStatuses(o.L, o.p).length, runs: o.L.abilities.running(o.p).length };
      return { ok: Object.values(res).every((v) => v === 0) && o.G.ok(), res, G: o.G.brief() };
    });
  },
};
void HI; void SENSES;
