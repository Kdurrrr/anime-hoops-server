// SCARY MONSTER on the play layer (request 12 §16; docs/anime/scarymonster.md): Time Skip Crossover (the skip, a
// defender in front stunned, the ball kept; with a teammate C becomes Revolver Pass: the real ball fired to him, his
// catch, his quicker shot; no ball / no teammate refusals), Leg Shot (the man in front slowed 5 s; nobody in front
// refused), Bullet Pressure (a holder standing still: the ball knocked loose comes back to him; a dribble beats it and
// it is spent; a loose ball pulled in; too far / too far up), the Awakening (refused with the ball; without it the
// form, Tail Form's caps and the steal off a close holder), The World (opponents frozen 5 s, B is Time Skip with no
// cooldown, everything back after), the Zone (10% shorter cooldowns, speed by distance from the ball, quicker dribbles
// after a loose-ball pickup), a borrowed moveset and the no-leak sweep. Every test guards the ball's integrity.
//   node tools/anime-test.mjs play-scarymonster
import { makeSim } from './harness.js';
import { PROT, PROT_KIND } from '../play/contracts.js';
import { cooldownKey } from '../core/ability.js';
import '../styles/scarymonster/index.js';
import { inWorld } from '../styles/scarymonster/index.js';
import { IDS, TOAST, TSKIP, REV, LEG, BULLET, AWAKEN, WORLD, ZONE, STATUS } from '../styles/scarymonster/config.js';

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
// a practice court with the play layer: you (SCARY MONSTER, team 0) and the listed athletes; positions in feet from the
// hoop you attack: { d (out from the baseline), s (sideways) }; others default to team 1
async function court({ seed = 7, ball = false, at = { d: 30, s: 0 }, others = [] } = {}, fn) {
  const sim = await makeSim({ seed, mode: 'practice', play: true, you: { style: 'scarymonster', ball, brain: 'idle' } });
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
    return await fn(out);
  } finally { sim.dispose(); }
}
const cd = (q, id) => { const st = q.anime.abil.get(cooldownKey(id)); return st ? r3(st.charges < st.chargesMax ? st.cd : 0) : 0; };
const awaken = (o, who = o.p) => { who.anime.meter.awaken = 1; return o.L.meters.awaken(who); };
const zoneOn = (o, who = o.p) => { who.anime.meter.zone = 1; return o.L.meters.zone(who); };
const slotId = (o, slot, q = o.p) => o.L.abilities.current(q, slot);
const running = (o, id) => o.L.abilities.running(o.p).some((R) => (R.ab?.id || R.id) === id);
const mods = (o, q) => Object.fromEntries((o.pl.mods.list(q) || []).map((m) => [m.family, Object.fromEntries(Object.entries(m.caps || {}).map(([k, v]) => [k.replace(/^pp\./, ''), v.mul ?? v.add]))]));
const mine = (o, q) => (o.pl.mods.list(q) || []).filter((m) => String(m.source || '').startsWith('scarymonster.'));

export const tests = {
  // ---------------------------------------------------------------- TIME SKIP CROSSOVER -> REVOLVER PASS
  // the skip moves him a body width with the ball; the defender in front is stunned; with a teammate the C slot is
  // Revolver Pass: the real ball is fired at him, he catches it and gets the quicker shot; Time Skip's cooldown runs
  async skipAndRevolver() {
    return court({ ball: true, others: [{ name: 'Def', d: 25, s: 0 }, { name: 'Mate', d: 34, s: -14, team: 0 }] }, (o) => {
      const ev = listen(o.sim, ['scarymonster:tskip', 'scarymonster:revolver']);
      const x0 = { x: o.p.pos.x, y: o.p.pos.y };
      const r1 = o.L.activate(o.p, 'a1', {});
      o.run(TSKIP.skip + 0.05);
      const moved = r3(Math.hypot(o.p.pos.x - x0.x, o.p.pos.y - x0.y));
      o.run(TSKIP.flick + 0.05);
      const stunned = !!o.L.status.noControl(o.Def), slot = slotId(o, 'a1');
      o.run(TSKIP.recover + 0.05);
      const r2 = o.L.activate(o.p, 'a1', {});
      let caughtAt = null;
      for (let i = 0; i < 40 && !caughtAt; i++) { o.run(0.05); if (o.Mate.ball) caughtAt = r3((i + 1) * 0.05); }
      o.run(0.1);
      const boost = mods(o, o.Mate)[STATUS.revBoost] || null;
      const st = ev.map((e) => `${e.type.split(':')[1]}.${e.stage}`);
      const ok = r1.ok && moved > TSKIP.shift * 0.6 && stunned && slot === IDS.revolverPass && r2.ok && !!o.Mate.ball && caughtAt != null && caughtAt < 0.8
        && boost?.['shoot.prep'] === REV.prep && Math.abs(cd(o.p, IDS.timeSkipCrossover) - TSKIP.cooldown) < 2 && st.includes('revolver.catch') && o.G.ok();
      return { ok, r1: r1.ok || r1.reason, moved, stunned, slot, r2: r2.ok || r2.reason, caughtAt, boost, cd: cd(o.p, IDS.timeSkipCrossover), stages: st, G: o.G.brief() };
    });
  },
  // no ball: the game's own toast; alone on his team: the skip works, no follow-up (C stays Time Skip, on cooldown)
  async skipRefusals() {
    const noBall = await court({ others: [{ name: 'Def', d: 25, s: 0 }] }, (o) => o.L.check(o.p, 'a1', {}).reason);
    const alone = await court({ ball: true, others: [{ name: 'Def', d: 25, s: 0 }] }, (o) => {
      const r = o.L.activate(o.p, 'a1', {}); o.run(TSKIP.skip + TSKIP.flick + 0.1);
      return { ok: r.ok, slot: slotId(o, 'a1'), ball: !!o.p.ball, G: o.G.ok() };
    });
    const ok = noBall === TOAST.noBall && alone.ok && alone.slot === IDS.timeSkipCrossover && alone.ball && alone.G;
    return { ok, noBall, alone };
  },

  // ---------------------------------------------------------------- LEG SHOT
  // the man in front within 30 ft is slowed (run x0.6) for 5 s, then back; nobody in front: the game's toast
  async legShotSlows() {
    const none0 = await court({ ball: true, others: [{ name: 'Def', d: 44, s: 1 }] }, (o) => o.L.check(o.p, 'a2', {}).reason);
    return court({ ball: true, others: [{ name: 'Def', d: 16, s: 1 }] }, (o) => {
      const r = o.L.activate(o.p, 'a2', {});
      o.run(LEG.aim + LEG.fire + 0.05);
      const on = mods(o, o.Def)[STATUS.legSlow] || null;
      o.run(LEG.dur);
      const after = mods(o, o.Def)[STATUS.legSlow] || null;
      const ok = none0 === TOAST.front && r.ok && on?.['move.run'] === LEG.slow && on?.['move.ballRun'] === LEG.slow && !after && Math.abs(cd(o.p, IDS.legShot) - (LEG.cooldown - LEG.dur - 0.3)) < 1 && o.G.ok();
      return { ok, none0, r: r.ok || r.reason, on, after, cd: cd(o.p, IDS.legShot), G: o.G.brief() };
    });
  },

  // ---------------------------------------------------------------- BULLET PRESSURE
  // a holder standing still 30 ft away: the ball is knocked loose and flies back to him (he catches it)
  async bulletKnocks() {
    return court({ others: [{ name: 'Car', d: 60, s: 4, ball: true }] }, (o) => {
      const ev = listen(o.sim, ['scarymonster:bullet']);
      const r = o.L.activate(o.p, 'a2', {});
      o.sim.run(BULLET.aim + BULLET.fire + BULLET.backMax + 0.6, () => (o.p.ball && !running(o, IDS.bulletPressure) ? true : undefined), NO_STOP);
      const st = ev.map((e) => e.stage);
      const ok = r.ok && !!o.p.ball && !o.Car.ball && st.includes('knock') && st.includes('catch') && Math.abs(cd(o.p, IDS.bulletPressure) - BULLET.cooldown) < 3 && o.G.ok();
      return { ok, r: r.ok || r.reason, holder: o.holder(), stages: st, cd: cd(o.p, IDS.bulletPressure), G: o.G.brief() };
    });
  },
  // a holder mid-dribble (dribble frames) or on the run: it fails, he keeps the ball, the cooldown is spent
  async bulletDribbleFails() {
    const frames = await court({ others: [{ name: 'Car', d: 60, s: 4, ball: true }] }, (o) => {
      const r = o.L.activate(o.p, 'a2', {});
      o.run(BULLET.aim - 0.05);
      o.pl.protect.open(o.Car, PROT.STEAL_ABILITY, { dur: 0.6, kind: PROT_KIND.DRIBBLE, source: 'test' });
      o.run(BULLET.fire + 0.6);
      return { r: r.ok, car: !!o.Car.ball, cd: cd(o.p, IDS.bulletPressure), G: o.G.ok() };
    });
    const runs = await court({ others: [{ name: 'Car', d: 60, s: 4, ball: true }] }, (o) => {
      const ev = listen(o.sim, ['scarymonster:bullet']);
      const r = o.L.activate(o.p, 'a2', {});
      o.run(BULLET.aim - 0.02);
      const ev2 = o.pl.dribble.evade(o.Car, { dir: 'left', free: true, src: 'test' });
      o.run(BULLET.fire + 0.05);
      const fail = ev.find((e) => e.stage === 'fail');
      o.run(0.4);
      return { r: r.ok, ev: ev2?.ok || ev2?.buffered || ev2?.reason, car: !!o.Car.ball, why: fail?.why, G: o.G.ok() };
    });
    const ok = frames.r && frames.car && frames.cd > BULLET.cooldown - 3 && frames.G && runs.r && runs.car && runs.why === 'dribble' && runs.G;
    return { ok, frames, runs };
  },
  // a loose ball on the floor 25 ft away is pulled to him; refusals: too far (wide, practice) and too far up
  async bulletLoose() {
    const pull = await court({ ball: true, others: [{ name: 'Car', d: 60, s: 0 }] }, (o) => {
      o.pl.ball.loose(o.p, { by: o.p, vel: { vx: o.h.dir * 2, vy: 0, vz: 0 }, why: 'test' });
      const b = o.sim.balls.find((x) => !x.heldBy);
      b.x = o.pos({ d: 52 }).x; b.y = o.pos({ d: 52, s: 6 }).y; b.z = 0.6; b.vx = b.vy = b.vz = 0;
      o.run(0.2);
      const r = o.L.activate(o.p, 'a2', {});
      o.sim.run(BULLET.aim + BULLET.fire + BULLET.backMax + 0.6, () => (o.p.ball && !running(o, IDS.bulletPressure) ? true : undefined), NO_STOP);
      return { r: r.ok || r.reason, ball: !!o.p.ball, G: o.G.ok() };
    });
    const far = await court({ others: [{ name: 'Car', d: 40, s: 62, ball: true }] }, (o) => o.L.check(o.p, 'a2', {}).reason);
    const up = await court({ ball: true }, (o) => {
      o.pl.ball.loose(o.p, { by: o.p, vel: { vx: 0, vy: 0, vz: 0 }, why: 'test' });
      const b = o.sim.balls.find((x) => !x.heldBy);
      b.x = o.pos({ d: 40 }).x; b.y = o.h.y; b.z = 14; b.vx = b.vy = 0; b.vz = 3;
      return o.L.check(o.p, 'a2', {}).reason;
    });
    const ok = pull.r === true && pull.ball && pull.G && far === TOAST.tooFar && up === TOAST.tooUp;
    return { ok, pull, far, up };
  },

  // ---------------------------------------------------------------- the Awakening: SCARY MONSTERS
  // with the ball: refused with the game's toast; without it: the form, Tail Form's caps, the steal off a holder close
  async awakenSteal() {
    const withBall = await court({ ball: true }, (o) => awaken(o).reason);
    const steal = await court({ others: [{ name: 'Car', d: 36, s: 2, ball: true }] }, (o) => {
      const r = awaken(o); o.run(0.1);
      const m = mods(o, o.p)[STATUS.tail] || null;
      return { r: r.ok || r.reason, ball: !!o.p.ball, car: !!o.Car.ball, form: !!o.pl.forms.has(o.p, STATUS.form), m, G: o.G.ok() };
    });
    const far = await court({ others: [{ name: 'Car', d: 60, s: 2, ball: true }] }, (o) => { awaken(o); o.run(0.1); return !!o.Car.ball; });
    const ok = withBall === TOAST.awakenBall && steal.r === true && steal.ball && !steal.car && steal.form && steal.m?.['move.run'] === AWAKEN.run && steal.m?.['dribble.speedMul'] > 1 && steal.G && far;
    return { ok, withBall, steal, farKept: far };
  },

  // ---------------------------------------------------------------- THE WORLD
  // awakened, B: every opponent frozen for 5 s (not his teammate); B is Time Skip, which chains with no cooldown;
  // after it, everybody moves again, B is The World (spent) and Time Skip's cooldowns are ordinary again
  async worldFreezes() {
    return court({ ball: true, others: [{ name: 'Def', d: 25, s: 0 }, { name: 'Two', d: 40, s: 10 }, { name: 'Mate', d: 34, s: -14, team: 0 }] }, (o) => {
      o.pl.ball.transfer(o.p, o.Mate, 'catch', { force: true, anyPhase: true, teammate: true });
      awaken(o); o.run(0.1);
      o.pl.ball.transfer(o.Mate, o.p, 'catch', { force: true, anyPhase: true, teammate: true }); o.run(0.1);
      const before = slotId(o, 'a3');
      const r = o.L.activate(o.p, 'a3', {});
      o.run(WORLD.stop + 0.1);
      const frozen = { def: !!o.pl.time.frozen(o.Def), two: !!o.pl.time.frozen(o.Two), mate: !!o.pl.time.frozen(o.Mate) }, during = slotId(o, 'a3');
      const k1 = o.L.activate(o.p, 'a3', {}); o.run(TSKIP.skip + TSKIP.flick + TSKIP.recover + 0.05);
      const k2 = o.L.activate(o.p, 'a3', {}); o.run(TSKIP.skip + TSKIP.flick + TSKIP.recover + 0.05);
      const cdIn = cd(o.p, IDS.timeSkipCrossover);
      o.run(WORLD.dur + WORLD.restore);
      const after = { def: !!o.pl.time.frozen(o.Def), world: inWorld(o.p), slot: slotId(o, 'a3'), check: o.L.check(o.p, 'a3', {}).ok };
      const ok = before === IDS.theWorld && r.ok && frozen.def && frozen.two && !frozen.mate && during === IDS.timeSkipCrossover && k1.ok && k2.ok && cdIn === 0
        && !after.def && !after.world && after.slot === IDS.theWorld && !after.check && o.G.ok();
      return { ok, before, r: r.ok || r.reason, frozen, during, k1: k1.ok || k1.reason, k2: k2.ok || k2.reason, cdIn, after, G: o.G.brief() };
    });
  },

  // ---------------------------------------------------------------- the Zone: DINOSAUR
  // Time Skip's cooldown is 10% shorter; far from the ball he is faster (capped), next to it not; a loose ball picked
  // up gives quicker dribbles
  async zoneDinosaur() {
    return court({ ball: true, others: [{ name: 'Def', d: 25, s: 0 }, { name: 'Far', d: 90, s: 0 }] }, (o) => {
      zoneOn(o); o.run(0.1);
      o.L.activate(o.p, 'a1', {}); o.run(0.1);
      const cdz = cd(o.p, IDS.timeSkipCrossover);
      o.run(0.4);
      const near = mods(o, o.p)[STATUS.zoneRun]?.['move.run'] ?? 1;
      // (staging past his dribble's ability-steal frames, a decided move - q14-protect3 n13)
      o.pl.ball.transfer(o.p, o.Far, 'catch', { force: true, anyPhase: true, contest: { out: 'open' } }); o.run(0.2);
      const far = mods(o, o.p)[STATUS.zoneRun]?.['move.run'] ?? 1;
      // a loose ball at his feet: he picks it up
      o.pl.ball.loose(o.Far, { by: o.Far, vel: { vx: 0, vy: 0, vz: 0 }, why: 'test' });
      const b = o.sim.balls.find((x) => !x.heldBy); b.x = o.p.pos.x + 1; b.y = o.p.pos.y; b.z = 1; b.vx = b.vy = b.vz = 0;
      let got = false; for (let i = 0; i < 30 && !got; i++) { o.run(0.05); got = !!o.p.ball; }
      const pick = mods(o, o.p)[STATUS.zonePick]?.['dribble.speedMul'] ?? null;
      const ok = Math.abs(cdz - TSKIP.cooldown * ZONE.cdMul) < 0.2 && near === 1 && far > 1.1 && far <= ZONE.runMax + 1e-9 && got && pick === ZONE.dribble && o.G.ok();
      return { ok, cdz, near, far, got, pick, G: o.G.brief() };
    });
  },

  // ---------------------------------------------------------------- borrowed as a moveset (Chrollo's path)
  // another athlete plays the kit: Time Skip and Leg Shot work for him; ending it leaves nothing of Scary Monster
  async moveset() {
    return court({ others: [{ name: 'Bor', d: 30, s: 8, team: 0, ball: true, style: 'flash' }, { name: 'Def', d: 20, s: 8 }] }, (o) => {
      const q = o.Bor;
      const set = o.L.moveset?.set?.(q, 'scarymonster', { source: 'test.borrow', by: q, dur: 20 });
      o.run(0.05);
      const a1 = slotId(o, 'a1', q);
      const r = o.L.activate(q, 'a1', {}); o.run(TSKIP.skip + TSKIP.flick + TSKIP.recover + 0.1);
      o.L.moveset.end(q, 'test'); o.run(0.05);
      const left = (o.pl.mods.list(q) || []).filter((m) => String(m.source || '').startsWith('scarymonster.')).length;
      const ok = !!set?.ok && a1 === IDS.timeSkipCrossover && r.ok && left === 0 && o.G.ok();
      return { ok, set: set?.ok ?? set?.reason, a1, r: r.ok || r.reason, left, G: o.G.brief() };
    });
  },

  // ---------------------------------------------------------------- nothing left behind
  // after The World, the Leg Shot, the Zone and the Awakening have ended: no mods, statuses, frozen players, forms
  async noLeak() {
    return court({ ball: true, others: [{ name: 'Def', d: 16, s: 1 }] }, (o) => {
      zoneOn(o); o.L.activate(o.p, 'a2', {}); o.run(0.5);
      o.pl.ball.transfer(o.p, o.Def, 'catch', { force: true, anyPhase: true }); o.run(0.1);
      awaken(o); o.run(0.1);
      o.L.activate(o.p, 'a3', {}); o.run(WORLD.stop + WORLD.dur + WORLD.restore + 0.3);
      o.L.meters.endZone(o.p, 'test'); o.L.meters.endAwaken(o.p, 'test'); o.run(LEG.dur);
      const left = { me: mine(o, o.p).length, def: mine(o, o.Def).length, frozen: !!o.pl.time.frozen(o.Def), form: !!o.pl.forms.has(o.p, STATUS.form), world: inWorld(o.p),
        statuses: (o.L.status.list ? o.L.status.list(o.Def) : []).filter((s) => String(s.source || '').startsWith('scarymonster.')).length };
      const ok = !left.me && !left.def && !left.frozen && !left.form && !left.world && !left.statuses && o.G.ok();
      return { ok, left, G: o.G.brief() };
    });
  },
};
