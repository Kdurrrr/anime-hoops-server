// KIRA on the play layer (request 12 §15; docs/anime/kira.md): Written Fate (the man in front goes down, a teammate
// never, he keeps the ball), Heart Attack (the mark on the holder; three committed dribbles, one pump fake or one shot
// set the curse off: he drops and the ball goes loose; untouched it fades), Death Drive (a long straight dash that ends
// inside the court), Cause of Death (a standing man is flattened and loses the ball; stepping off the spot in time beats
// it; a man running is refused), the Awakening (no ball needed), New World (his boost, the opponents' dark court, a man
// who keeps moving trips; all gone at the end), Final Judgment (the enemy team frozen, his unblockable finish scores;
// once), MANIPULATOR (team shots faster, opponents slower, his pass caught inside the arc becomes a dunk; all gone at
// the end), a borrowed moveset and the no-leak sweep. Every test guards the ball's integrity.
//   node tools/anime-test.mjs play-kira
import { makeSim } from './harness.js';
import { cooldownKey } from '../core/ability.js';
import { EV, ACT } from '../play/contracts.js';
import '../styles/kira/index.js';
import { IDS, TOAST, WRITE, DRIVE, HEART, CAUSE, WORLD, FINAL, STATUS } from '../styles/kira/config.js';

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
// a practice court with the play layer: you (KIRA, team 0) and the listed athletes; positions in feet from the hoop
// you attack: { d (out from the baseline), s (sideways) }; others default to team 1
async function court({ seed = 7, ball = false, at = { d: 30, s: 0 }, others = [] } = {}, fn) {
  const sim = await makeSim({ seed, mode: 'practice', play: true, you: { style: 'kira', ball, brain: 'idle' } });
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
    out.hd = (q = p) => Math.hypot(h.x - q.pos.x, h.y - q.pos.y);
    return await fn(out);
  } finally { sim.dispose(); }
}
const cd = (q, id) => { const st = q.anime.abil.get(cooldownKey(id)); return st ? r3(st.charges < st.chargesMax ? st.cd : 0) : 0; };
const awaken = (o, who = o.p) => { who.anime.meter.awaken = 1; return o.L.meters.awaken(who); };
const zoneOn = (o, who = o.p) => { who.anime.meter.zone = 1; return o.L.meters.zone(who); };
const mine = (o, q) => (o.pl.mods.list(q) || []).filter((m) => String(m.source || '').startsWith('kira.'));
const fallen = (o, q) => !!q.down || (o.L.status.list?.(q) || []).some((s) => s.id === 'play.ragdoll');
const marked = (o, q) => (o.L.status.list?.(q) || []).some((s) => s.id === STATUS.marked);
const frozen = (o, q) => (o.pl.time.list(q) || []).some((e) => e.source === IDS.finalJudgment && e.scale === 0);
const darkFor = (o, q) => (o.L.visibility.effectsFor(q) || []).some((e) => e.kind === 'dark' && e.source === IDS.newWorld);
const waitFor = (o, pred, s = 3) => { for (let i = 0; i < s * 60 && !pred(); i++) o.run(1 / 60); return pred(); };
const FATE_T = WRITE.write + WRITE.mark + 0.2;
const CAUSE_T = 0.16 + CAUSE.warn + CAUSE.strike + 0.3;
const idle = (o, q) => !o.pl.actions.current(q);
// a committed dribble burst by q (waits for the last one to finish)
const dribble = (o, q, dir) => { waitFor(o, () => idle(o, q), 2); const r = o.pl.dribble.evade(q, { dir }); waitFor(o, () => idle(o, q), 2); o.run(0.05); return r; };
// Heart Attack on Car (the holder), then the action that should set it off
async function curseBy(act) {
  return court({ at: { d: 22, s: 0 }, others: [{ name: 'Car', d: 30, s: 3, ball: true }] }, (o) => {
    const ev = listen(o.sim, ['kira:heart']);
    const r = o.L.activate(o.p, 'a1', {});
    o.run(HEART.cast + 0.15);
    const on = marked(o, o.Car), had = !!o.Car.ball;
    act(o);
    waitFor(o, () => ev.some((e) => e.stage === 'curse'), 2);
    o.run(0.3);
    const st = ev.map((e) => e.stage), counts = ev.filter((e) => e.stage === 'count').map((e) => `${e.kind}${e.n}`);
    const ok = r.ok && on && had && st.includes('curse') && !o.Car.ball && fallen(o, o.Car) && !marked(o, o.Car) && o.pl.feed.list(o.Car).length === 0 && o.G.ok();
    return { ok, r: r.ok || r.reason, on, st, counts, carBall: !!o.Car.ball, down: fallen(o, o.Car), G: o.G.brief() };
  });
}

export const tests = {
  // ---------------------------------------------------------------- WRITTEN FATE
  // the opponent in front goes down, the teammate beside him never; Kira keeps the ball; the cooldown; refused without
  // the ball (Heart Attack is then the C) and with nobody in front
  async writtenFate() {
    const run = await court({ ball: true, at: { d: 30, s: 0 }, others: [{ name: 'Def', d: 25, s: 1 }, { name: 'Mate', d: 27, s: -3, team: 0 }] }, (o) => {
      const ev = listen(o.sim, ['kira:fate']);
      const r = o.L.activate(o.p, 'a1', {}); o.run(FATE_T);
      const st = ev.map((e) => e.stage);
      const ok = r.ok && fallen(o, o.Def) && !fallen(o, o.Mate) && !!o.p.ball && ['write', 'mark', 'hit'].every((s) => st.includes(s))
        && Math.abs(cd(o.p, IDS.writtenFate) - WRITE.cooldown) < 2 && o.G.ok();
      return { ok, r: r.ok || r.reason, def: fallen(o, o.Def), mate: fallen(o, o.Mate), st, cd: cd(o.p, IDS.writtenFate), G: o.G.brief() };
    });
    const empty = await court({ ball: true, at: { d: 30 }, others: [{ name: 'Far', d: 30 + WRITE.r + 8, s: 0 }] }, (o) => o.L.check(o.p, 'a1', {}).reason);
    return { ok: run.ok && empty === TOAST.noTarget, run, empty };
  },

  // ---------------------------------------------------------------- HEART ATTACK
  // three committed dribbles, or one pump fake, or one shot -> he drops and the ball goes loose; two dribbles are not
  // enough; untouched, the mark fades at 15 s and nothing happens
  async heartDribbles() {
    return curseBy((o) => { for (const d of ['left', 'right', 'left']) dribble(o, o.Car, d); });
  },
  async heartFakeAndShot() {
    const fake = await curseBy((o) => { o.pl.actions.start(o.Car, ACT.PUMP_FAKE, {}); });
    const shot = await curseBy((o) => { o.pl.actions.start(o.Car, ACT.SHOOT, {}); });
    return { ok: fake.ok && shot.ok, fake, shot };
  },
  async heartFade() {
    return court({ at: { d: 22, s: 0 }, others: [{ name: 'Car', d: 30, s: 3, ball: true }] }, (o) => {
      const ev = listen(o.sim, ['kira:heart']);
      const r = o.L.activate(o.p, 'a1', {}); o.run(HEART.cast + 0.15);
      dribble(o, o.Car, 'left'); dribble(o, o.Car, 'right');
      const two = !ev.some((e) => e.stage === 'curse') && marked(o, o.Car);
      o.run(HEART.dur + 0.5);
      const st = ev.map((e) => e.stage);
      const ok = r.ok && two && st.includes('fade') && !st.includes('curse') && !!o.Car.ball && !fallen(o, o.Car) && !marked(o, o.Car) && o.pl.feed.list(o.Car).length === 0 && o.G.ok();
      return { ok, r: r.ok || r.reason, two, st, carBall: !!o.Car.ball, G: o.G.brief() };
    });
  },

  // ---------------------------------------------------------------- DEATH DRIVE
  // far out toward the rim: about 26 ft in one straight dash, the ball kept; aimed at the sideline: it stops inside
  async deathDrive() {
    const DT = DRIVE.crouch + DRIVE.dur + DRIVE.settle + 0.1;
    const run = await court({ ball: true, at: { d: 50, s: 0 } }, (o) => {
      const d0 = o.hd(), y0 = o.p.pos.y, r = o.L.activate(o.p, 'a2', { dir: { x: Math.sign(o.h.x - o.p.pos.x), y: 0 } });
      o.run(DT);
      const closer = d0 - o.hd(), side = Math.abs(o.p.pos.y - y0);
      return { ok: r.ok && closer > DRIVE.dist - 3 && side < 1 && !!o.p.ball && o.G.ok(), r: r.ok || r.reason, closer: r3(closer), side: r3(side), G: o.G.brief() };
    });
    const edge = await court({ ball: true, at: { d: 30, s: 0 } }, (o) => {
      const r = o.L.activate(o.p, 'a2', { dir: { x: 0, y: 1 } });
      o.run(DT);
      const c = o.E.clampToBounds(o.p.pos.x, o.p.pos.y, 0), inside = Math.hypot(c.x - o.p.pos.x, c.y - o.p.pos.y) < 1e-6;
      return { ok: r.ok && inside && !!o.p.ball && o.G.ok(), r: r.ok || r.reason, inside, pos: { x: r3(o.p.pos.x), y: r3(o.p.pos.y) }, G: o.G.brief() };
    });
    return { ok: run.ok && edge.ok, run, edge };
  },

  // ---------------------------------------------------------------- CAUSE OF DEATH
  // a standing holder is flattened and the ball goes loose; one who steps 5 ft off the spot during the warning is safe;
  // a man running is refused with the game's toast
  async causeOfDeath() {
    const hit = await court({ at: { d: 22, s: 0 }, others: [{ name: 'Car', d: 32, s: 3, ball: true }] }, (o) => {
      const ev = listen(o.sim, ['kira:cause']);
      const r = o.L.activate(o.p, 'a2', {}); o.run(CAUSE_T);
      const st = ev.map((e) => e.stage);
      const ok = r.ok && ['call', 'warn', 'strike', 'hit'].every((s) => st.includes(s)) && fallen(o, o.Car) && !o.Car.ball && Math.abs(cd(o.p, IDS.causeOfDeath) - CAUSE.cooldown) < 2 && o.G.ok();
      return { ok, r: r.ok || r.reason, st, down: fallen(o, o.Car), carBall: !!o.Car.ball, G: o.G.brief() };
    });
    const dodge = await court({ at: { d: 22, s: 0 }, others: [{ name: 'Opp', d: 32, s: 3 }] }, (o) => {
      const ev = listen(o.sim, ['kira:cause']);
      const r = o.L.activate(o.p, 'a2', {});
      waitFor(o, () => ev.some((e) => e.stage === 'warn'), 1);
      place(o.sim, o.Opp, o.Opp.pos.x, o.Opp.pos.y + 5, 0);
      o.run(CAUSE_T);
      const st = ev.map((e) => e.stage);
      return { ok: r.ok && st.includes('dodged') && !st.includes('hit') && !fallen(o, o.Opp) && o.G.ok(), r: r.ok || r.reason, st, G: o.G.brief() };
    });
    const runner = await court({ at: { d: 22, s: 0 }, others: [{ name: 'Opp', d: 32, s: 3 }] }, (o) => { o.Opp.vel.x = 12; return o.L.check(o.p, 'a2', {}).reason; });
    return { ok: hit.ok && dodge.ok && runner === TOAST.moving, hit, dodge, runner };
  },

  // ---------------------------------------------------------------- NEW WORLD
  // the Awakening needs no ball; C: his boost (mods), the opponents' dark court, a man who keeps moving trips (12 ft a
  // trip, at most three); at the end: no mods, no dark, no watches
  async newWorld() {
    return court({ at: { d: 22, s: 0 }, others: [{ name: 'Opp', d: 40, s: -12 }, { name: 'Car', d: 30, s: 10, ball: true }] }, (o) => {
      const aw = awaken(o); o.run(0.1);
      const ev = listen(o.sim, ['kira:world']);
      const r = o.L.activate(o.p, 'a1', {}); o.run(0.4);
      const boost = mine(o, o.p).length > 0, dark = darkFor(o, o.Opp), notMe = !darkFor(o, o.p);
      // Opp runs across the court and back (about 18 ft/s) for 6 s
      let dir = 1;
      for (let i = 0; i < 360; i++) {
        if (!o.Opp.down && !fallen(o, o.Opp)) { if (Math.abs(o.Opp.pos.y) > 14) dir = -Math.sign(o.Opp.pos.y); place(o.sim, o.Opp, o.Opp.pos.x, o.Opp.pos.y + dir * 0.3, 0); }
        o.run(1 / 60);
      }
      const trips = ev.filter((e) => e.stage === 'trip' && e.victim === o.Opp && e.ok).length, carTrips = ev.filter((e) => e.stage === 'trip' && e.victim === o.Car).length;
      o.run(WORLD.dur);
      const st = ev.map((e) => e.stage), left = mine(o, o.p).length, darkLeft = darkFor(o, o.Opp), watches = o.pl.feed.list().filter((W) => W.source === IDS.newWorld).length;
      const ok = !!aw?.ok && r.ok && boost && dark && notMe && trips >= 1 && trips <= WORLD.maxTrips && carTrips === 0 && st.includes('end') && !left && !darkLeft && !watches && o.G.ok();
      return { ok, aw: aw?.ok ?? aw?.reason, r: r.ok || r.reason, boost, dark, notMe, trips, carTrips, st: [...new Set(st)], left, darkLeft, watches, G: o.G.brief() };
    });
  },

  // ---------------------------------------------------------------- FINAL JUDGMENT
  // with the ball: every opponent frozen, his unblockable finish scores; once; the freeze is gone after; without the
  // ball it is refused
  async finalJudgment() {
    const nb = await court({ at: { d: 22 }, others: [{ name: 'Car', d: 40, ball: true }] }, (o) => { awaken(o); o.run(0.1); return o.L.check(o.p, 'a3', {}).reason; });
    const run = await court({ ball: true, at: { d: 30, s: 4 }, others: [{ name: 'Def', d: 12, s: 2 }, { name: 'Def2', d: 20, s: -6 }] }, (o) => {
      awaken(o); o.run(0.1);
      const ev = listen(o.sim, ['kira:final', EV.BALL_SCORE]);
      const r = o.L.activate(o.p, 'a3', {}); o.run(FINAL.write + 0.1);
      const fz = frozen(o, o.Def) && frozen(o, o.Def2);
      waitFor(o, () => ev.some((e) => e.type === EV.BALL_SCORE), 5);
      const scored = ev.some((e) => e.type === EV.BALL_SCORE), st = ev.filter((e) => e.type === 'kira:final').map((e) => e.stage);
      o.run(FINAL.freeze + 0.5);
      const again = o.L.check(o.p, 'a3', {}), still = frozen(o, o.Def) || frozen(o, o.Def2);
      const ok = r.ok && fz && scored && st.includes('score') && !again.ok && !still && o.G.ok();
      return { ok, r: r.ok || r.reason, fz, scored, st, again: again.reason, still, G: o.G.brief() };
    });
    return { ok: nb === TOAST.needBall && run.ok, nb, run };
  },

  // ---------------------------------------------------------------- MANIPULATOR
  // the teammates' shots faster, the opponents slowed (mods); his pass caught inside the arc in finishing range is an
  // unblockable dunk; all gone at the end
  async zone() {
    return court({ ball: true, at: { d: 26, s: 0 }, others: [{ name: 'Mate', d: 7, s: 4, team: 0 }, { name: 'Opp', d: 30, s: -10 }] }, (o) => {
      const z = zoneOn(o); o.run(0.1);
      const mods = { mate: mine(o, o.Mate).length, opp: mine(o, o.Opp).length };
      const ev = listen(o.sim, ['kira:zone', EV.BALL_RELEASE, EV.BALL_SCORE]);
      o.sim.play.input.press(o.p, ACT.PASS, { who: o.Mate });
      waitFor(o, () => ev.some((e) => e.type === 'kira:zone' && e.stage === 'dunk'), 3);
      const dunk = ev.find((e) => e.type === 'kira:zone' && e.stage === 'dunk');
      waitFor(o, () => ev.some((e) => e.type === EV.BALL_SCORE), 4);
      const scored = ev.some((e) => e.type === EV.BALL_SCORE);
      o.L.meters.endZone(o.p, 'test'); o.run(0.05);
      const left = { me: mine(o, o.p).length, mate: mine(o, o.Mate).length, opp: mine(o, o.Opp).length };
      const ok = !!z?.ok && mods.mate > 0 && mods.opp > 0 && !!dunk?.ok && scored && !left.me && !left.mate && !left.opp && o.G.ok();
      return { ok, z: z?.ok ?? z?.reason, mods, dunk: dunk ? dunk.ok : null, scored, left, G: o.G.brief() };
    });
  },

  // ---------------------------------------------------------------- a borrowed moveset
  // a teammate with another Style borrows KIRA: Written Fate on the man in front; nothing left after
  async moveset() {
    return court({ others: [{ name: 'Bor', d: 26, s: 8, team: 0, ball: true, style: 'flash' }, { name: 'Def', d: 21, s: 8 }] }, (o) => {
      const q = o.Bor;
      const set = o.L.moveset?.set?.(q, 'kira', { source: 'test.borrow', by: q, dur: 20 });
      o.run(0.05);
      const a1 = o.L.abilities.current(q, 'a1');
      const r = o.L.activate(q, 'a1', {}); o.run(FATE_T);
      const def = fallen(o, o.Def), ball = !!q.ball;
      o.L.moveset.end(q, 'test'); o.run(0.05);
      const left = mine(o, q).length;
      const ok = !!set?.ok && a1 === IDS.writtenFate && r.ok && def && ball && left === 0 && o.G.ok();
      return { ok, set: set?.ok ?? set?.reason, a1, r: r.ok || r.reason, def, ball, left, G: o.G.brief() };
    });
  },

  // ---------------------------------------------------------------- nothing left behind
  // after the Zone, a Heart Attack mark and New World cut short by leaving: no mods, dark effects, watches or statuses
  async noLeak() {
    return court({ at: { d: 22 }, others: [{ name: 'Car', d: 30, s: 3, ball: true }, { name: 'Mate', d: 40, s: 8, team: 0 }] }, (o) => {
      zoneOn(o); awaken(o); o.run(0.1);
      o.L.activate(o.p, 'a1', {}); o.run(0.5);                                 // New World (awakened C)
      o.L.meters.endZone(o.p, 'test'); o.L.meters.endAwaken(o.p, 'test');
      o.run(0.2);
      o.L.activate(o.p, 'a1', {}); o.run(HEART.cast + 0.2);                    // Heart Attack (the base C again)
      o.L.cleanupSource(o.p, 'leave'); o.run(1);
      const sts = [o.p, o.Car, o.Mate].reduce((n, q) => n + (o.L.status.list ? o.L.status.list(q) : []).filter((s) => String(s.source || '').startsWith('kira.') || s.id === STATUS.marked).length, 0);
      const left = { me: mine(o, o.p).length, mate: mine(o, o.Mate).length, car: mine(o, o.Car).length, dark: darkFor(o, o.Car), watches: o.pl.feed.list().filter((W) => W.by === o.p).length, sts };
      const ok = !left.me && !left.mate && !left.car && !left.dark && !left.watches && !left.sts && o.G.ok();
      return { ok, left, G: o.G.brief() };
    });
  },
};
