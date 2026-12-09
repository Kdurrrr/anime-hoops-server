// GENIUS on the play layer (request 12 §22; docs/anime/genius.md): Target Pass (the charge is real: the AI's / a held
// key's; a protected pass to the teammate he looks at; from a third of the charge the ball knocks back a man it passes
// THROUGH, nobody beside the lane), Lockdown Target (the official refusals; he is steered after the holder; a missed
// wheel ends it and gives control back - request test 22; hits keep it going; a pass by the holder near him is grabbed,
// a protected one is not), Slow IQ (the man in front is stunned, the ball comes back to him, his dribbles are full),
// Screen (rooted; a touch knocks back once; then a speed boost), Disable (opponents' C V B refused, cooldowns kept,
// Awakenings / running moves untouched, all restored at the end - request test 23; Thief's Pillage can't be used under
// it), Decline (one transfer, he runs past), CONTROL (block range, a pump-faker stolen from, the pass counter table, the
// dribble rush), a borrowed moveset and the no-leak sweep. Every test guards the ball.
//   node tools/anime-test.mjs play-genius
import { makeSim } from './harness.js';
import { cooldownKey } from '../core/ability.js';
import { ACT, EV, PROT, PROT_KIND, PASS_CAT } from '../play/contracts.js';
import '../styles/genius/index.js';
import '../styles/thief/index.js';
import { guardSpot } from '../styles/genius/index.js';
import { IDS, TOAST, TARGET, LOCK, SLOWIQ, SCREEN, DISABLE, DECLINE, ZONE, STATUS } from '../styles/genius/config.js';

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
async function court({ seed = 7, ball = false, at = { d: 30, s: 0 }, others = [] } = {}, fn) {
  const sim = await makeSim({ seed, mode: 'practice', play: true, you: { style: 'genius', ball, brain: 'idle' } });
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
const AWAKEN_T = 3.2;
const stunned = (o, q, id) => (o.L.status.list?.(q) || []).some((s) => s.id === id);
const waitFor = (o, pred, s = 3) => { for (let i = 0; i < s * 60 && !pred(); i++) o.run(1 / 60); return pred(); };
const mods = (o, q, fam) => (o.pl.mods.list(q) || []).filter((m) => m.family === fam);
// awakened while off the ball (THE TRUE POWER needs him without it), then the ball is handed to him
async function awakenThenBall(o, mate) {
  const a = awaken(o); o.run(AWAKEN_T);
  if (mate) { o.pl.ball.transfer(mate, o.p, 'pass', { force: true, teammate: true }); o.run(0.1); }
  return a;
}

const ragdolled = (o, q) => !!q.down || (o.L.status.list?.(q) || []).some((s) => s.id === 'play.ragdoll') || !!o.pl.ragdoll?.state?.(q);
const toward = (a, b) => { const x = b.pos.x - a.pos.x, y = b.pos.y - a.pos.y, l = Math.hypot(x, y) || 1; return { x: x / l, y: y / l }; };
// a human source for p: hold the keys `down()` returns, press the codes `pressed()` returns (both read every frame)
const human = (o, p, { down = () => [], pressed = () => [] } = {}) => o.pl.input.setHuman(p, () => ({ down: new Set(down()), pressed: pressed(), released: [], mouse: null }));

export const tests = {
  // ---------------------------------------------------------------- TARGET PASS
  async targetPass() {
    const alone = await court({ ball: true, at: { d: 30 } }, (o) => o.L.check(o.p, 'a1', {}).reason);
    // a short charge: a pass, slower, nobody knocked even with a man in the lane
    const low = await court({ ball: true, at: { d: 34, s: 0 }, others: [{ name: 'Mate', d: 10, s: 0, team: 0 }, { name: 'Lane', d: 22, s: 0.3 }] }, (o) => {
      const ev = listen(o.sim, ['genius:target']);
      const r = o.L.activate(o.p, 'a1', { charge: 0.15, dir: toward(o.p, o.Mate) });
      waitFor(o, () => !!o.Mate.ball, 3); o.run(0.2);
      const rel = ev.find((e) => e.stage === 'release');
      return { ok: r.ok && !!o.Mate.ball && !!rel && !rel.knock && !ev.some((e) => e.stage === 'knock') && !ragdolled(o, o.Lane) && o.G.ok(), speed: rel?.speed, st: ev.map((e) => e.stage) };
    });
    // a full charge: faster; the man the ball passes through is knocked back, the man beside the lane is not; protected:
    // the man in the lane can't take it with an ability intercept
    const full = await court({ ball: true, at: { d: 34, s: 0 }, others: [{ name: 'Mate', d: 10, s: 0, team: 0 }, { name: 'Lane', d: 22, s: 0.3 }, { name: 'Side', d: 22, s: 5 }] }, (o) => {
      const ev = listen(o.sim, ['genius:target']);
      const r = o.L.activate(o.p, 'a1', { charge: TARGET.maxCharge, dir: toward(o.p, o.Mate) });
      let tries = 0, took = false;
      for (let i = 0; i < 240 && !o.Mate.ball; i++) {
        const F = o.pl.ball.flight?.();
        if (F && !F.done && !took) { const c = o.pl.pass.interceptRule(o.Lane, F, { ability: true, vol: { x: o.Lane.pos.x, y: o.Lane.pos.y, r: 4, z0: -1, z1: 12 }, h: 1 / 120 }); tries++; if (c) took = true; }
        o.run(1 / 60);
      }
      o.run(0.1);
      const rel = ev.find((e) => e.stage === 'release'), knocks = ev.filter((e) => e.stage === 'knock');
      const ok = r.ok && !!o.Mate.ball && rel?.knock && rel.speed > low.speed + 30 && knocks.length === 1 && knocks[0].victim === o.Lane && !ev.some((e) => e.stage === 'knock' && e.victim === o.Side) && tries > 0 && !took && Math.abs(cd(o.p, IDS.targetPass) - TARGET.cooldown) < 4 && o.G.ok();
      return { ok, r: r.ok || r.reason, speed: rel?.speed, k: rel?.k, knocks: knocks.map((e) => e.victim.name), tries, took, cd: cd(o.p, IDS.targetPass), G: o.G.brief() };
    });
    // a human: the ability key held about 0.6 s, then let go -> the release reads that charge
    const held = await court({ ball: true, at: { d: 30, s: 0 }, others: [{ name: 'Mate', d: 12, s: 0, team: 0 }] }, (o) => {
      let hold = true;
      human(o, o.p, { down: () => (hold ? ['KeyC'] : []) });
      const ev = listen(o.sim, ['genius:target']);
      o.p.facing = o.p.bodyFacing = Math.atan2(o.Mate.pos.y - o.p.pos.y, o.Mate.pos.x - o.p.pos.x);
      const r = o.L.activate(o.p, 'a1', { dir: toward(o.p, o.Mate) });
      o.run(0.6); hold = false;
      waitFor(o, () => ev.some((e) => e.stage === 'release'), 1);
      const rel = ev.find((e) => e.stage === 'release');
      waitFor(o, () => !!o.Mate.ball, 3);
      return { ok: r.ok && !!rel && rel.charge > 0.5 && rel.charge < 0.75 && !!o.Mate.ball && o.G.ok(), charge: rel?.charge };
    });
    return { ok: alone === TOAST.noMate && low.ok && full.ok && held.ok, alone, low, full, held };
  },

  // ---------------------------------------------------------------- LOCKDOWN TARGET (request test 22)
  async lockdownTarget() {
    const none = await court({ at: { d: 20 } }, (o) => o.L.check(o.p, 'a1', {}).reason);
    const far = await court({ at: { d: 5, s: 20 }, others: [{ name: 'Car', d: 40, s: -12, ball: true }] }, (o) => o.L.check(o.p, 'a1', {}).reason);
    // a human who never presses: the first wheel is missed -> it ends; the steering is gone; he had moved toward his spot
    const fail = await court({ at: { d: 12, s: 8 }, others: [{ name: 'Car', d: 26, s: 0, ball: true }] }, (o) => {
      human(o, o.p);
      const ev = listen(o.sim, ['genius:lock']);
      const s = guardSpot(o.E, o.Car), d0 = Math.hypot(o.p.pos.x - s.x, o.p.pos.y - s.y);
      const r = o.L.activate(o.p, 'a1', {});
      o.run(0.6);
      const d1 = Math.hypot(o.p.pos.x - s.x, o.p.pos.y - s.y), mid = !!o.pl.reserve.of(o.p);
      waitFor(o, () => ev.some((e) => e.stage === 'end'), 4);
      const st = ev.map((e) => e.stage), end = ev.find((e) => e.stage === 'end');
      o.run(0.1);
      const ok = r.ok && mid && d1 < d0 - 2 && st.includes('fail') && end?.why === 'fail' && end?.n === 0 && !o.pl.reserve.of(o.p) && !o.pl.challenge.of(o.p) && o.G.ok();
      return { ok, d0: r3(d0), d1: r3(d1), mid, st, why: end?.why, t: end && r3(end.t), G: o.G.brief() };
    });
    // a human who presses on green: hit after hit, he stays on the holder; the holder's pass past him is grabbed
    const hits = await court({ at: { d: 12, s: 6 }, others: [{ name: 'Car', d: 26, s: 0, ball: true }, { name: 'Mate2', d: 6, s: -3 }] }, (o) => {
      let last = null;
      human(o, o.p, { pressed: () => {
        const C = o.pl.challenge.of(o.p);
        if (!C || C.kind !== 'wheel' || last === C.id) return [];
        const a = (((o.pl.now() - C.t0) / C.wheel.period + C.wheel.phase) % 1 + 1) % 1;
        if (a >= LOCK.zone[0] + 0.03 && a <= LOCK.zone[1] - 0.03) { last = C.id; return ['KeyC']; }
        return [];
      } });
      const ev = listen(o.sim, ['genius:lock']);
      const r = o.L.activate(o.p, 'a1', {});
      o.run(LOCK.period * 3.2);
      const n = ev.filter((e) => e.stage === 'hit').length, s = guardSpot(o.E, o.Car), dSpot = Math.hypot(o.p.pos.x - s.x, o.p.pos.y - s.y);
      // the holder passes to his teammate behind Genius: the ball comes past him
      const th = o.pl.pass.throw(o.Car, { to: o.Mate2, speed: 30 });
      waitFor(o, () => ev.some((e) => e.stage === 'end'), 2);
      const st = ev.map((e) => e.stage), end = ev.find((e) => e.stage === 'end');
      const ok = r.ok && n >= 2 && dSpot < 2.5 && th?.ok && st.includes('throw') && (end?.why === 'grabbed' ? !!o.p.ball : end?.why === 'thrown') && !o.pl.reserve.of(o.p) && o.G.ok();
      return { ok, n, dSpot: r3(dSpot), why: end?.why, got: !!o.p.ball, st, G: o.G.brief() };
    });
    // a protected pass (a Target Pass) can't be grabbed
    const prot = await court({ at: { d: 12, s: 6 }, others: [{ name: 'Car', d: 26, s: 0, ball: true }, { name: 'Mate2', d: 6, s: -3 }] }, (o) => {
      human(o, o.p, { pressed: () => [] });
      const ev = listen(o.sim, ['genius:lock']);
      o.L.activate(o.p, 'a1', {}); o.run(0.8);
      const th = o.pl.pass.throw(o.Car, { to: o.Mate2, speed: 30, category: PASS_CAT.PROTECTED });
      waitFor(o, () => ev.some((e) => e.stage === 'end'), 2);
      return { ok: th?.ok && ev.some((e) => e.stage === 'end') && !ev.some((e) => e.stage === 'grab') && !o.p.ball && o.G.ok(), st: ev.map((e) => e.stage) };
    });
    return { ok: none === TOAST.noHolder && far === TOAST.holderFar && fail.ok && hits.ok && prot.ok, none, far, fail, hits, prot };
  },

  // ---------------------------------------------------------------- SLOW IQ
  async slowIq() {
    const alone = await court({ ball: true, at: { d: 30 } }, (o) => o.L.check(o.p, 'a2', {}).reason);
    const nut = await court({ ball: true, at: { d: 30, s: 0 }, others: [{ name: 'Def', d: 25, s: 0 }] }, (o) => {
      o.pl.dribble.set(o.p, 0);
      const ev = listen(o.sim, ['genius:iq']);
      const r = o.L.activate(o.p, 'a2', {});
      waitFor(o, () => ev.some((e) => e.stage === 'catch' || e.stage === 'miss'), 3);
      const st = ev.map((e) => e.stage), c = o.pl.dribble.charges(o.p);
      const ok = r.ok && st.includes('stun') && stunned(o, o.Def, STATUS.nutmeg) && st.includes('catch') && !!o.p.ball && c.n === c.max && c.max > 0 && o.G.ok();
      return { ok, r: r.ok || r.reason, st, charges: c, pastDef: r3(o.hd() - o.hd(o.Def)), G: o.G.brief() };
    });
    return { ok: alone === TOAST.noFront && nut.ok, alone, nut };
  },

  // ---------------------------------------------------------------- SCREEN
  async screen() {
    const withBall = await court({ ball: true, at: { d: 20 } }, (o) => o.L.abilities.current(o.p, 'a2'));
    const sh = await court({ at: { d: 20, s: 0 }, others: [{ name: 'Opp', d: 30, s: 0 }, { name: 'Far', d: 40, s: 10 }] }, (o) => {
      const ev = listen(o.sim, ['genius:screen']);
      const x0 = o.p.pos.x, y0 = o.p.pos.y, r0 = o.pl.mods.read(o.p, 'move.run');
      const r = o.L.activate(o.p, 'a2', {});
      o.run(SCREEN.raise + 0.2);
      place(o.sim, o.Opp, o.p.pos.x + o.h.dir * (SCREEN.r + 0.3), o.p.pos.y);
      o.run(0.3);
      const first = ev.filter((e) => e.stage === 'contact').length, down = ragdolled(o, o.Opp);
      o.run(1.4);
      place(o.sim, o.Opp, o.p.pos.x + o.h.dir * (SCREEN.r - 0.5), o.p.pos.y + 0.5);
      o.run(0.3);
      const again = ev.filter((e) => e.stage === 'contact').length;
      waitFor(o, () => ev.some((e) => e.stage === 'drop'), 2);
      const moved = Math.hypot(o.p.pos.x - x0, o.p.pos.y - y0), r1 = o.pl.mods.read(o.p, 'move.run');
      const ok = r.ok && first === 1 && down && again === 1 && !ev.some((e) => e.stage === 'contact' && e.victim === o.Far) && moved < 0.3 && r1 > r0 * 1.2 && o.G.ok();
      return { ok, first, down, again, moved: r3(moved), boost: r3(r1 / r0), G: o.G.brief() };
    });
    return { ok: withBall === IDS.slowIq && sh.ok, withBall, sh };
  },

  // ---------------------------------------------------------------- DISABLE (request test 23)
  // opponents' C V B refused while it lasts (their cooldowns untouched; Thief's Pillage too); their Awakening and an
  // already running move go on; a teammate is untouched; at the end everything is restored
  async disable() {
    return court({ at: { d: 46, s: -10 }, others: [{ name: 'Ecl', d: 30, s: 6, style: 'eclipse', ball: true }, { name: 'Thf', d: 36, s: -8, style: 'thief' }, { name: 'Mate', d: 26, s: -14, team: 0, style: 'eclipse' }] }, (o) => {
      const ev = listen(o.sim, ['genius:disable', 'ability:suppress']);
      // a move already running: Eclipse's Tri-Slash (its field outlives the cast)
      const tri = o.L.activate(o.Ecl, 'a2', {}); o.run(0.8);
      const cdEcl = cd(o.Ecl, 'eclipse.triSlash');
      // (he stands behind the play, out of the Tri-Slash field)
      const aw = awaken(o); o.run(AWAKEN_T);
      const r = o.L.activate(o.p, 'a1', {});
      o.run(DISABLE.cast + 0.3);
      const during = {
        ecl: [o.L.check(o.Ecl, 'a1', {}), o.L.check(o.Ecl, 'a2', {})].map((x) => x.reason),
        thf: [o.L.check(o.Thf, 'a1', {}), o.L.check(o.Thf, 'a2', {})].map((x) => x.reason),
        mate: o.L.check(o.Mate, 'a2', {}).reason ?? 'ok',
        triRunning: (o.L.abilities.running(o.Ecl) || []).some((x) => x.ab.id === 'eclipse.triSlash'),
        status: stunned(o, o.Thf, STATUS.disabled),
        cdEcl: cd(o.Ecl, 'eclipse.triSlash'),
        boost: o.pl.mods.list(o.p).some((m) => m.family === STATUS.disableRun),
      };
      // their Awakening is not theirs to lose (Thief's needs the ball: his team-mate hands it to him)
      o.pl.ball.transfer(o.Ecl, o.Thf, 'pass', { force: true, teammate: true }); o.run(0.1);
      o.Thf.anime.meter.awaken = 1; const thfAw = o.L.meters.awaken(o.Thf);
      o.run(DISABLE.dur);
      const after = {
        thf: [o.L.check(o.Thf, 'a1', {}), o.L.check(o.Thf, 'a2', {})].map((x) => x.ok || x.reason),
        status: stunned(o, o.Thf, STATUS.disabled), boost: o.pl.mods.list(o.p).some((m) => m.family === STATUS.disableRun),
        again: o.L.check(o.p, 'a1', {}).reason,
      };
      const st = ev.filter((e) => e.type === 'genius:disable').map((e) => e.stage);
      const ok = tri.ok && aw?.ok !== false && r.ok && during.ecl.every((x) => x === 'stolen') && during.thf.every((x) => x === 'stolen') && during.mate !== 'stolen'
        && during.triRunning && during.status && Math.abs(during.cdEcl - (cdEcl - AWAKEN_T - DISABLE.cast - 0.3)) < 0.5 && during.boost && thfAw?.ok !== false
        && after.thf.every((x) => x !== 'stolen') && !after.status && !after.boost && st.includes('on') && st.includes('off') && o.G.ok();
      return { ok, r: r.ok || r.reason, during, thfAw: thfAw?.ok ?? thfAw, after, st, G: o.G.brief() };
    });
  },

  // ---------------------------------------------------------------- DECLINE
  async decline() {
    const none = await court({ at: { d: 20 } }, async (o) => { awaken(o); o.run(AWAKEN_T); return o.L.check(o.p, 'a3', {}).reason; });
    const take = await court({ at: { d: 20, s: 0 }, others: [{ name: 'Car', d: 36, s: 2, ball: true }, { name: 'Mate2', d: 44, s: 16 }] }, (o) => {
      awaken(o); o.run(AWAKEN_T);
      const ev = listen(o.sim, ['genius:decline', EV.TRANSFER]);
      const r = o.L.activate(o.p, 'a3', {});
      waitFor(o, () => ev.some((e) => e.stage === 'past' || e.stage === 'miss'), 3);
      o.run(DECLINE.pastDur + 0.1);
      const st = ev.filter((e) => e.type === 'genius:decline').map((e) => e.stage), tr = ev.filter((e) => e.type === EV.TRANSFER && e.who === o.p);
      const pastCar = Math.abs(o.p.pos.x - o.h.x) < Math.abs(o.Car.pos.x - o.h.x) + 99;
      const ok = r.ok && st.includes('throw') && st.includes('take') && st.includes('past') && !!o.p.ball && !o.Car.ball && !o.Mate2.ball && tr.length === 1 && stunned(o, o.Car, STATUS.declined) && !o.L.check(o.p, 'a3', {}).ok && o.G.ok();
      return { ok, r: r.ok || r.reason, st, transfers: tr.length, pastCar, G: o.G.brief() };
    });
    return { ok: none === TOAST.noHolder && take.ok, none, take };
  },

  // ---------------------------------------------------------------- CONTROL
  async control() {
    // block range up; the pass counter table; a pump-faker stolen from; the dribble rush after it; all gone at the end
    return court({ at: { d: 20, s: 0 }, others: [{ name: 'Car', d: 20, s: 3, ball: true }] }, (o) => {
      const b0 = o.pl.mods.read(o.p, 'block.r');
      zoneOn(o); o.run(0.2);
      const b1 = o.pl.mods.read(o.p, 'block.r');
      const allow = Object.fromEntries(Object.values(PASS_CAT).map((c) => [c, o.pl.pass.counterAllowed(IDS.zone, { category: c })]));
      const ev = listen(o.sim, ['genius:control', EV.STEAL]);
      o.p.facing = o.p.bodyFacing = Math.atan2(o.Car.pos.y - o.p.pos.y, o.Car.pos.x - o.p.pos.x);
      const fk = o.pl.actions.start(o.Car, ACT.PUMP_FAKE, {});
      o.pl.input.press(o.p, ACT.STEAL, { dir: { x: o.Car.pos.x - o.p.pos.x, y: o.Car.pos.y - o.p.pos.y } });
      o.run(0.5);
      const st = ev.filter((e) => e.type === 'genius:control').map((e) => e.stage), steals = ev.filter((e) => e.type === EV.STEAL).map((e) => `${e.result}${e.ability ? '*' : ''}`);
      const rush = mods(o, o.p, STATUS.stealRush).length;
      o.L.meters.endZone(o.p, 'test'); o.run(0.1);
      const b2 = o.pl.mods.read(o.p, 'block.r'), left = mods(o, o.p, STATUS.zone).length + mods(o, o.p, STATUS.stealRush).length;
      const ok = Math.abs(b1 / b0 - ZONE.blockR) < 0.01 && allow.enhanced && allow.resistOrdinaryIntercept && !allow.protected && !allow.cinematic && !allow.uninterruptible
        && fk.ok && st.includes('fake') && st.includes('fakeSteal') && !!o.p.ball && !o.Car.ball && rush === 1 && Math.abs(b2 - b0) < 1e-9 && left === 0 && o.G.ok();
      return { ok, b0: r3(b0), b1: r3(b1), allow, st, steals, ball: !!o.p.ball, rush, left, G: o.G.brief() };
    });
  },

  // ---------------------------------------------------------------- a borrowed moveset
  async moveset() {
    return court({ others: [{ name: 'Bor', d: 30, s: 8, team: 0, ball: true, style: 'flash' }, { name: 'Def', d: 25, s: 8 }] }, (o) => {
      const q = o.Bor;
      const set = o.L.moveset?.set?.(q, 'genius', { source: 'test.borrow', by: q, dur: 20 });
      o.run(0.05);
      const a2 = o.L.abilities.current(q, 'a2');
      const ev = listen(o.sim, ['genius:iq']);
      const r = o.L.activate(q, 'a2', { dir: toward(q, o.Def) });
      waitFor(o, () => ev.some((e) => e.stage === 'catch' || e.stage === 'miss'), 3);
      o.L.moveset.end(q, 'test'); o.run(0.05);
      const ok = !!set?.ok && a2 === IDS.slowIq && r.ok && ev.some((e) => e.stage === 'catch' && e.who === q) && !!q.ball && o.G.ok();
      return { ok, set: set?.ok ?? set?.reason, a2, r: r.ok || r.reason, st: ev.map((e) => e.stage), G: o.G.brief() };
    });
  },

  // ---------------------------------------------------------------- nothing left behind
  // Disable on, the Zone on, then he leaves: no suppressions, statuses, mods, reservations, challenges or runs
  async noLeak() {
    return court({ at: { d: 20 }, others: [{ name: 'Car', d: 30, s: 2, ball: true, style: 'eclipse' }] }, (o) => {
      zoneOn(o); awaken(o); o.run(AWAKEN_T);
      o.L.activate(o.p, 'a1', {}); o.run(DISABLE.cast + 0.4);
      const mid = o.L.check(o.Car, 'a1', {}).reason;
      o.L.cleanupSource(o.p, 'leave'); o.L.meters.endZone(o.p, 'test'); o.L.meters.endAwaken(o.p, 'test');
      o.run(1);
      const left = {
        sup: o.L.check(o.Car, 'a1', {}).reason === 'stolen' ? 1 : 0,
        status: stunned(o, o.Car, STATUS.disabled) ? 1 : 0,
        mods: o.sim.world.athletes.reduce((n, q) => n + (o.pl.mods.list(q) || []).filter((m) => String(m.source || '').startsWith('genius.')).length, 0),
        res: o.pl.reserve.of(o.p) ? 1 : 0, ch: o.pl.challenge.of(o.p) ? 1 : 0,
        running: (o.L.abilities.running(o.p) || []).filter((x) => x.ab.id.startsWith('genius.')).length,
      };
      const ok = mid === 'stolen' && Object.values(left).every((v) => !v) && o.G.ok();
      return { ok, mid, left, G: o.G.brief() };
    });
  },
};
