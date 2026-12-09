// VAMPIRE on the play layer (request 12 §14; docs/anime/vampire.md): Time Skip Dribble (behind the defender with the
// ball, C becomes Go Back, Go Back lands on the exact origin; refusals), Time Skip Dash (the still holder frozen, a
// protected dribbler spared, teammates never frozen, all moving again after), Freeze (a defender who comes close is
// frozen, the 6 s global lock on the other moves; nobody comes: spent), the Awakening (refused with the ball), Steam
// Roller (a hit stuns; a step out of the locked shadow dodges), Time Stop (opponents only, for 5 s, their cooldowns
// stopped too; a dribble near one ankle-breaks him at the restore), the Zone (time moves cool faster, steals stack
// speed with a cap, ankle breaks last half as long), a borrowed moveset and the no-leak sweep. Every test guards the
// ball's integrity.
//   node tools/anime-test.mjs play-vampire
import { makeSim } from './harness.js';
import { cooldownKey } from '../core/ability.js';
import { PROT, PROT_KIND } from '../play/contracts.js';
import '../styles/vampire/index.js';
import { vampRec } from '../styles/vampire/index.js';
import { IDS, TOAST, TSD, BACK, DASH, FREEZE, ROLLER, STOP, ZONE, STATUS } from '../styles/vampire/config.js';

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
// a practice court with the play layer: you (VAMPIRE, team 0) and the listed athletes; positions in feet from the hoop
// you attack: { d (out from the baseline), s (sideways) }; others default to team 1
async function court({ seed = 7, ball = false, at = { d: 30, s: 0 }, others = [] } = {}, fn) {
  const sim = await makeSim({ seed, mode: 'practice', play: true, you: { style: 'vampire', ball, brain: 'idle' } });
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
const mine = (o, q) => (o.pl.mods.list(q) || []).filter((m) => String(m.source || '').startsWith('vampire.'));
const frozen = (o, q) => !!o.pl.time.frozen(q);

export const tests = {
  // ---------------------------------------------------------------- TIME SKIP DRIBBLE -> GO BACK
  // he lands behind the defender with the ball; C is Go Back; Go Back puts him on the exact origin; both cool 60 s
  async skipAndBack() {
    return court({ ball: true, others: [{ name: 'Def', d: 24, s: 0 }] }, (o) => {
      const ev = listen(o.sim, ['vampire:skip', 'vampire:back']);
      const x0 = { x: o.p.pos.x, y: o.p.pos.y };
      const r1 = o.L.activate(o.p, 'a1', {});
      o.run(TSD.compress + TSD.skip + 0.02);
      const behind = r3((o.p.pos.x - o.Def.pos.x) * o.h.dir), ball1 = !!o.p.ball;
      o.run(TSD.recover + 0.05);
      const slot = slotId(o, 'a1');
      const r2 = o.L.activate(o.p, 'a1', {});
      o.run(BACK.fold + BACK.recover + 0.05);
      const off = r3(Math.hypot(o.p.pos.x - x0.x, o.p.pos.y - x0.y));
      const st = ev.map((e) => `${e.type.split(':')[1]}.${e.stage}`);
      const ok = r1.ok && behind < -2 && ball1 && slot === IDS.goBack && r2.ok && off < 0.3 && !!o.p.ball && vampRec(o.p).anchor === null
        && Math.abs(cd(o.p, IDS.timeSkipDribble) - TSD.cooldown) < 2 && Math.abs(cd(o.p, IDS.goBack) - BACK.cooldown) < 1 && st.includes('back.back') && o.G.ok();
      return { ok, r1: r1.ok || r1.reason, behind, slot, r2: r2.ok || r2.reason, off, cd: [cd(o.p, IDS.timeSkipDribble), cd(o.p, IDS.goBack)], stages: st, G: o.G.brief() };
    });
  },
  // no ball: the toast (C is Time Skip Dash then); nobody in front: refused, nothing spent
  async skipRefusals() {
    const front = await court({ ball: true, others: [{ name: 'Def', d: 40, s: 20 }] }, (o) => ({ why: o.L.check(o.p, 'a1', {}).reason, cd: cd(o.p, IDS.timeSkipDribble) }));
    const noBall = await court({ others: [{ name: 'Def', d: 24, s: 0 }] }, (o) => slotId(o, 'a1'));
    const ok = front.why == null && front.cd === 0      // (request 14 F-C: nobody in front -> a skip into open space) && noBall === IDS.timeSkipDash;
    return { ok, front, noBall };
  },

  // ---------------------------------------------------------------- TIME SKIP DASH
  // off the ball: the still holder near the landing is frozen, a dribbling opponent is spared, a teammate never; all
  // move again after DASH.freeze
  async dashFreezes() {
    return court({ others: [{ name: 'Car', d: 22, s: 2, ball: true }, { name: 'Dri', d: 22, s: -4 }, { name: 'Mate', d: 23, s: 4, team: 0 }] }, (o) => {
      const r = o.L.activate(o.p, 'a1', { dir: { x: -o.h.dir, y: 0 } });
      o.pl.protect.open(o.Dri, PROT.STEAL, { dur: 0.5, kind: PROT_KIND.DRIBBLE, source: 'test' });   // a protected dribble
      o.run(DASH.charge + DASH.skip + 0.02);
      const fz = { car: frozen(o, o.Car), dri: frozen(o, o.Dri), mate: frozen(o, o.Mate) };
      const moved = r3(Math.abs(o.p.pos.x - o.pos({ d: 30 }).x));
      o.run(DASH.freeze + 0.1);
      const after = { car: frozen(o, o.Car) };
      const ok = r.ok && moved > DASH.dist * 0.7 && fz.car && !fz.dri && !fz.mate && !after.car && !!o.Car.ball && o.G.ok();
      return { ok, r: r.ok || r.reason, moved, fz, after, G: o.G.brief() };
    });
  },

  // ---------------------------------------------------------------- FREEZE
  // a defender who walks into reach is frozen; the global lock holds Time Skip Dribble / Dash for 6 s; nobody coming:
  // the window closes, the cooldown is spent
  async freezeCatches() {
    const caught = await court({ ball: true, others: [{ name: 'Def', d: 18, s: 0 }] }, (o) => {
      const ev = listen(o.sim, ['vampire:freeze']);
      const r = o.L.activate(o.p, 'a2', {});
      o.run(0.5);
      place(o.sim, o.Def, o.pos({ d: 25.5 }).x, o.pos({ d: 25.5 }).y, 0);   // he walks up close
      o.run(FREEZE.grab + 0.2);
      const fz = frozen(o, o.Def), lock = cd(o.p, IDS.timeSkipDribble), lockD = cd(o.p, IDS.timeSkipDash);
      o.run(FREEZE.dur);
      const after = frozen(o, o.Def);
      return { r: r.ok || r.reason, fz, lock, lockD, after, stages: ev.map((e) => e.stage), ball: !!o.p.ball, G: o.G.ok() };
    });
    const none = await court({ ball: true, others: [{ name: 'Def', d: 10, s: 0 }] }, (o) => {
      const r = o.L.activate(o.p, 'a2', {});
      o.run(FREEZE.window + FREEZE.grab + FREEZE.release + 0.1);
      return { r: r.ok, cd: cd(o.p, IDS.freeze), lock: cd(o.p, IDS.timeSkipDribble) };
    });
    const ok = caught.r === true && caught.fz && caught.lock > FREEZE.gcd - 0.5 && caught.lock <= FREEZE.gcd && caught.lockD > FREEZE.gcd - 0.5 && !caught.after && caught.ball && caught.G
      && caught.stages.includes('catch') && none.r && none.cd > FREEZE.cooldown - 3 && none.lock === 0;
    return { ok, caught, none };
  },

  // ---------------------------------------------------------------- the Awakening: IT WAS ME, BALLER!
  async awakenNeedsNoBall() {
    const withBall = await court({ ball: true }, (o) => awaken(o).reason);
    const without = await court({}, (o) => { const r = awaken(o); o.run(0.1); return { r: r.ok || r.reason, a1: slotId(o, 'a1'), a2: slotId(o, 'a2') }; });
    const ok = withBall === TOAST.awakenBall && without.r === true && without.a1 === IDS.steamRoller && without.a2 === IDS.timeStop;
    return { ok, withBall, without };
  },

  // ---------------------------------------------------------------- STEAM ROLLER
  // the holder he faces is stunned by the hit (the ball stays his, open to a steal); a step out of the locked shadow
  // dodges it (no stun, the cooldown still spent); the roller leaves no obstacle
  async rollerHitsAndDodges() {
    const hit = await court({ others: [{ name: 'Car', d: 14, s: 0, ball: true }] }, (o) => {
      awaken(o); o.run(0.1);
      const r = o.L.activate(o.p, 'a1', {});
      o.run(ROLLER.fall + 0.05);
      const st = !!o.L.status.noControl(o.Car);
      o.run(ROLLER.settle + ROLLER.lift + 0.1);
      return { r: r.ok || r.reason, st, ball: !!o.Car.ball, cd: cd(o.p, IDS.steamRoller), G: o.G.ok() };
    });
    const dodge = await court({ others: [{ name: 'Car', d: 14, s: 0, ball: true }] }, (o) => {
      awaken(o); o.run(0.1);
      const ev = listen(o.sim, ['vampire:roller']);
      o.L.activate(o.p, 'a1', {});
      o.run(ROLLER.fall - ROLLER.lock + 0.05);
      place(o.sim, o.Car, o.pos({ d: 14, s: 7 }).x, o.pos({ d: 14, s: 7 }).y, 0);   // out of the shadow
      o.run(ROLLER.lock + 0.1);
      const imp = ev.find((e) => e.stage === 'impact');
      return { st: !!o.L.status.noControl(o.Car), why: imp?.why, cd: cd(o.p, IDS.steamRoller) };
    });
    const ok = hit.r === true && hit.st && hit.ball && Math.abs(hit.cd - (ROLLER.cooldown - ROLLER.fall - ROLLER.settle - ROLLER.lift - 0.15)) < 1 && hit.G && !dodge.st && dodge.why === 'dodged' && dodge.cd > ROLLER.cooldown - 2;
    return { ok, hit, dodge };
  },

  // ---------------------------------------------------------------- TIME STOP
  // awakened, V: every opponent frozen for 5 s (their cooldowns stopped too), the teammate free; a dribble of his next
  // to one of them ankle-breaks him at the restore, the other stays up; nothing frozen afterwards
  async timeStop() {
    return court({ ball: true, others: [{ name: 'Def', d: 26, s: 0 }, { name: 'Two', d: 50, s: 14 }, { name: 'Mate', d: 34, s: -14, team: 0 }] }, (o) => {
      o.pl.ball.transfer(o.p, o.Mate, 'catch', { force: true, anyPhase: true, teammate: true });
      awaken(o); o.run(0.1);
      o.pl.ball.transfer(o.Mate, o.p, 'catch', { force: true, anyPhase: true, teammate: true }); o.run(0.1);
      o.L.abilities.startCooldown(o.Def, IDS.freeze, 10);
      const ev = listen(o.sim, ['vampire:stop']);
      const r = o.L.activate(o.p, 'a2', {});
      o.run(STOP.dribble + 0.1);
      const defCd0 = o.Def.anime?.abil?.get(cooldownKey(IDS.freeze))?.cd ?? null;
      const fz = { def: frozen(o, o.Def), two: frozen(o, o.Two), mate: frozen(o, o.Mate) };
      const d = o.pl.dribble.evade(o.p, { dir: { x: o.h.dir, y: 0 }, free: true, src: 'test' });
      o.run(1.2);
      const defCd1 = o.Def.anime?.abil?.get(cooldownKey(IDS.freeze))?.cd ?? null;
      o.run(STOP.dur - 1.2 + STOP.restore);
      const after = { def: frozen(o, o.Def), two: frozen(o, o.Two), ankleDef: !!o.pl.ankle.isDown(o.Def), ankleTwo: !!o.pl.ankle.isDown(o.Two) };
      const st = ev.map((e) => e.stage);
      const ok = r.ok && fz.def && fz.two && !fz.mate && !!(d?.ok || d?.buffered) && st.includes('mark') && Math.abs(defCd1 - defCd0) < 1e-6
        && !after.def && !after.two && after.ankleDef && !after.ankleTwo && o.G.ok();
      return { ok, r: r.ok || r.reason, fz, dribble: d?.ok || d?.reason, cds: [defCd0, defCd1], after, stages: st, G: o.G.brief() };
    });
  },

  // q14-protect3 (n48): the windup dribble refuses an unfrozen defender's ordinary and ability steal (one stole at
  // 0.17 s before time stopped)
  async timeStopWindupSteal() {
    return court({ ball: true, others: [{ name: 'Def', d: 26, s: 0 }, { name: 'Mate', d: 34, s: -14, team: 0 }] }, (o) => {
      o.pl.ball.transfer(o.p, o.Mate, 'catch', { force: true, anyPhase: true, teammate: true });
      awaken(o); o.run(0.1);
      o.pl.ball.transfer(o.Mate, o.p, 'catch', { force: true, anyPhase: true, teammate: true }); o.run(0.1);
      const r = o.L.activate(o.p, 'a2', {});
      o.run(Math.min(0.15, STOP.dribble * 0.5));
      const w = { held: !!o.p.ball, steal: o.pl.contest.preview('steal', { defender: o.Def, target: o.p }).out, ability: o.pl.contest.preview('steal', { defender: o.Def, target: o.p, ability: true }).out };
      o.run(STOP.dribble + STOP.dur + STOP.restore + 0.3);
      const ok = r.ok && w.held && w.steal === 'refused' && w.ability === 'refused' && o.G.ok();
      return { ok, r: r.ok || r.reason, windup: w, G: o.G.brief() };
    });
  },
  // ---------------------------------------------------------------- the Zone: VAMPIRIC
  // Time Skip Dribble cools ZONE.cdMul faster; a steal adds run speed, capped at ZONE.stacks; an ankle break of his
  // ends at ZONE.ankleMul of its time
  async zoneVampiric() {
    return court({ ball: true, others: [{ name: 'Def', d: 24, s: 0 }] }, (o) => {
      zoneOn(o); o.run(0.1);
      o.L.activate(o.p, 'a1', {}); o.run(0.1);
      const cdz = cd(o.p, IDS.timeSkipDribble);
      const runs = [];
      for (let i = 0; i < ZONE.stacks + 1; i++) {
        // (staging: the ball handed to Def past his dribble's ability-steal frames - a decided move, q14-protect3 n13)
        o.pl.ball.transfer(o.p, o.Def, 'catch', { force: true, anyPhase: true, contest: { out: 'open' } }); o.run(0.05);
        o.pl.ball.transfer(o.Def, o.p, 'steal', { force: true, anyPhase: true }); o.run(0.05);
        { const c = mine(o, o.p).find((m) => m.family === STATUS.zoneRun)?.caps || {}; runs.push((c['move.run'] || c['pp.move.run'])?.mul ?? 1); }
      }
      const t0 = o.sim.play.now(), a = o.pl.ankle.trigger(o.p, o.Def, { source: 'test' });
      let up = null; for (let i = 0; i < 60 && up == null; i++) { o.run(0.05); if (!o.pl.ankle.isDown(o.p)) up = r3(o.sim.play.now() - t0); }
      const ok = Math.abs(cdz - TSD.cooldown * ZONE.cdMul) < 0.3 && Math.abs(runs[0] - (1 + ZONE.stealStep)) < 1e-6 && Math.abs(runs[ZONE.stacks] - (1 + ZONE.stealStep * ZONE.stacks)) < 1e-6
        && a.ok && up != null && up < a.dur * ZONE.ankleMul + 0.2 && o.G.ok();
      return { ok, cdz, runs, ankle: a.dur, up, G: o.G.brief() };
    });
  },

  // ---------------------------------------------------------------- borrowed as a moveset (another Style's path)
  // another athlete plays the kit: Time Skip Dribble and Go Back work for him; ending it leaves nothing of Vampire
  async moveset() {
    return court({ others: [{ name: 'Bor', d: 34, s: 8, team: 0, ball: true, style: 'flash' }, { name: 'Def', d: 28, s: 8 }] }, (o) => {
      const q = o.Bor;
      const set = o.L.moveset?.set?.(q, 'vampire', { source: 'test.borrow', by: q, dur: 20 });
      o.run(0.05);
      const a1 = slotId(o, 'a1', q);
      const r = o.L.activate(q, 'a1', { dir: { x: -o.h.dir, y: 0 } }); o.run(TSD.compress + TSD.skip + TSD.recover + 0.1);
      const back = slotId(o, 'a1', q);
      const r2 = o.L.activate(q, 'a1', {}); o.run(BACK.fold + BACK.recover + 0.1);
      o.L.moveset.end(q, 'test'); o.run(0.05);
      const left = (o.pl.mods.list(q) || []).filter((m) => String(m.source || '').startsWith('vampire.')).length;
      const ok = !!set?.ok && a1 === IDS.timeSkipDribble && r.ok && back === IDS.goBack && r2.ok && left === 0 && o.G.ok();
      return { ok, set: set?.ok ?? set?.reason, a1, r: r.ok || r.reason, back, r2: r2.ok || r2.reason, left, G: o.G.brief() };
    });
  },

  // ---------------------------------------------------------------- nothing left behind
  // after the dash, Freeze, Time Stop, the Zone and the Awakening have ended: no mods, frozen players or statuses
  async noLeak() {
    return court({ others: [{ name: 'Car', d: 22, s: 2, ball: true }] }, (o) => {
      zoneOn(o); o.L.activate(o.p, 'a1', { dir: { x: -o.h.dir, y: 0 } }); o.run(0.5);
      awaken(o); o.run(0.1);
      o.L.activate(o.p, 'a2', {}); o.run(STOP.dribble + STOP.dur + STOP.restore + 0.3);
      o.L.meters.endZone(o.p, 'test'); o.L.meters.endAwaken(o.p, 'test'); o.run(DASH.freeze);
      const left = { me: mine(o, o.p).length, car: mine(o, o.Car).length, frozen: frozen(o, o.Car), time: o.pl.time.all().filter((e) => String(e.source || '').startsWith('vampire.')).length,
        statuses: (o.L.status.list ? o.L.status.list(o.Car) : []).filter((s) => String(s.source || '').startsWith('vampire.')).length };
      const ok = !left.me && !left.car && !left.frozen && !left.time && !left.statuses && o.G.ok();
      return { ok, left, G: o.G.brief() };
    });
  },
};
