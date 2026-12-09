// SNIPER through the play layer (directive 07 §21.3, §22; docs/anime/sniper.md §8): every ability in the action slot,
// the play launch (no 64 deg cap: Perfect Arc flies ~3.25 s), guaranteed where documented, the declared block windows
// (a normal jump blocks a Perfect Arc in its rise; nothing in its anticipation; Full Court protected then blockable),
// Quick Release's short release, the Zones as pp.* caps on the universal shot, the Star Relay through play.pass in 5v5,
// refusals and interruptions, and the old path untouched with the flag off. Every test checks, every frame, one ball
// and at most one holder (the ball authority's integrity).
//   node tools/anime-test.mjs play-sniper
import { makeSim } from './harness.js';
import { DEV } from '../balance.js';
import { ACT, EV, PROT } from '../play/contracts.js';
import { SHOOT_EV } from '../play/shoot.js';
import { P } from '../parity/index.js';
import { IDS, masteryOf } from '../styles/sniper/index.js';
import { blockableNow, shotOf, slotId } from '../styles/sniper/play.js';
import { CFG } from '../styles/sniper/config.js';

const NO_STOP = { stopAtOver: false };
const r3 = (x) => (x == null ? x : Math.round(x * 1000) / 1000);
const withDev = async (fn) => { const was = DEV.on; DEV.on = true; try { return await fn(); } finally { DEV.on = was; } };

// ---------------------------------------------------------------- the per-frame guard: one ball, at most one holder
function guard(sim) {
  const G = { frames: 0, twoHolders: 0, balls: 0, bad: null };
  sim.hooks.frame.push(() => {
    if (!sim.play) return;
    G.frames++;
    const holders = sim.world.athletes.filter((a) => a.ball);
    if (holders.length > 1) G.twoHolders++;
    const free = sim.balls.filter((b) => !b.heldBy && !b.test);
    if (holders.length + free.length > 1) G.balls++;
    const I = sim.play.ball.integrity();
    if (!I.ok && !G.bad) G.bad = { t: r3(sim.world.time), problems: I.problems.slice(0, 3) };
  });
  G.ok = () => G.twoHolders === 0 && G.balls === 0 && !G.bad && sim.play.integrity.twoHolders === 0;
  G.brief = () => ({ frames: G.frames, twoHolders: G.twoHolders, extraBalls: G.balls, bad: G.bad });
  return G;
}
// you: SNIPER (standing still), alone in practice with the play layer
async function practice({ seed = 3, zone, play = true } = {}) {
  const sim = await makeSim({ seed, mode: 'practice', play, you: { style: 'sniper', zone, brain: () => ({ hold: true }) } });
  if (play && !sim.layer.play) sim.layer.play = sim.play;           // (until the lead attaches it in createPlay)
  sim.you.animeTeam = 0;
  const G = play ? guard(sim) : null;
  return { sim, p: sim.you, L: sim.layer, h: sim.hoops[0], G };
}
async function withPractice(o, fn) { const T = await practice(o); try { return await fn(T); } finally { T.sim.dispose(); } }
// stand D ft straight out from the rim (lat across), facing it, the ball in hand
function place(sim, p, D, lat = 0) {
  const h = sim.hoops[0], c = h.rimCenter(), x = c.x + h.dir * Math.sqrt(Math.max(0, D * D - lat * lat)), y = c.y + lat;
  const f = Math.atan2(c.y - y, c.x - x);
  sim.layer.engine.blink(p, x, y, { anywhere: true, stop: true, face: f });
  p.facing = p.bodyFacing = f; p.vel.x = 0; p.vel.y = 0;
  if (sim.play && !p.ball && !sim.world.athletes.some((a) => a.ball)) sim.play.ball.restart(p, {});
  return { x, y };
}
function listen(sim, types) {
  const got = [];
  const offs = types.map((ty) => sim.layer.bus.on(ty, (e) => got.push({ type: ty, t: r3(sim.world.time), ...e })));
  got.off = () => offs.forEach((o) => o());
  return got;
}
const clearFree = (sim) => { for (const b of [...sim.balls]) if (!b.heldBy) sim.balls.splice(sim.balls.indexOf(b), 1); };
const slotPhase = (sim, p, id) => sim.play.actions.runs(p).find((r) => r.id === slotId(id))?.phase ?? null;
function defender(sim, at, name = 'D') {
  const a = sim.add({ name, x: at.x, y: at.y, brain: 'idle', facing: Math.PI });
  a.animeTeam = 1;
  sim.layer.engine.blink(a, at.x, at.y, { anywhere: true, stop: true });
  return a;
}
// a spot between p and the rim, d ft in front of p
const inFront = (sim, p, d) => { const c = sim.hoops[0].rimCenter(), dx = c.x - p.pos.x, dy = c.y - p.pos.y, l = Math.hypot(dx, dy); return { x: p.pos.x + (dx / l) * d, y: p.pos.y + (dy / l) * d }; };

// a 5v5 AnimeMatch (play layer) with everybody standing still; live(p) gives p the ball in live play
const STILL = { read: () => ({ dir: { x: 0, y: 0 }, moves: [], arrows: [] }) };
async function withTeam(fn, { seed = 11, mode = '5v5' } = {}) {
  const sim = await makeSim({ seed, mode, play: true });
  if (!sim.layer.play) sim.layer.play = sim.play;
  const G = guard(sim), m = sim.match;
  const live = (p) => { m.give(p, 'test'); sim.until(() => m.phase === 'live' && p.ball, 6, {}); for (const q of m.players) q.ctrl = STILL; };
  try { sim.run(0.3, null, NO_STOP); for (const q of m.players) q.ctrl = STILL; return await fn({ sim, m, G, live }); } finally { sim.dispose(); }
}

export const tests = {
  // C through the play layer: the slot's phases, the release, a 3.25 s flight above the old 64 deg cap, a make, and
  // the next one quicker (mastery)
  async perfectArcPlay() {
    return withDev(() => withPractice({}, async ({ sim, p, L, G }) => {
      place(sim, p, 22); sim.run(0.3, null, NO_STOP);
      const ev = listen(sim, ['sniper:release', 'sniper:judged', EV.ACT_PHASE, SHOOT_EV.SCORED]);
      const r = L.activate(p, 'a1', {});
      let vel = null, maxZ = 0;
      sim.run(5, (S) => { const b = S.balls.find((x) => x.shot?.anime === 'sniper.arc'); if (b) { if (!vel) vel = { vx: b.vx, vy: b.vy, vz: b.vz }; maxZ = Math.max(maxZ, b.z); } }, NO_STOP);
      ev.off();
      const rel = ev.find((e) => e.type === 'sniper:release'), jud = ev.find((e) => e.type === 'sniper:judged');
      const phases = ev.filter((e) => e.type === EV.ACT_PHASE && e.act === slotId(IDS.arc)).map((e) => [e.phase, r3(e.dur)]);
      const flight = jud && rel ? jud.t - rel.t : null;
      const angle = vel ? (Math.atan2(vel.vz, Math.hypot(vel.vx, vel.vy)) * 180) / Math.PI : null;
      const m1 = masteryOf(L, p);
      // the second shot: its prep and rise 8% quicker
      clearFree(sim); place(sim, p, 22); sim.run(0.3, null, NO_STOP);
      const ev2 = listen(sim, [EV.ACT_PHASE]);
      L.dev?.resetCooldowns?.(p);
      const r2 = L.activate(p, 'a1', {});
      sim.run(1.5, null, NO_STOP); ev2.off();
      const rise2 = ev2.find((e) => e.act === slotId(IDS.arc) && e.phase === 'rise')?.dur;
      const rise1 = phases.find((x) => x[0] === 'rise')?.[1];
      const ok = r.ok && rel?.play && jud?.made && Math.abs(flight - CFG.play.arc.flightT) < 0.1 && angle > 64 && phases.map((x) => x[0]).join() === 'aim,prep,rise,follow'
        && m1 === 1 && r2.ok && Math.abs(rise2 / rise1 - (1 - CFG.arc.masteryStep)) < 0.02 && G.ok() && !sim.play.errors.length;
      return { ok, activate: r.ok, phases, flight: r3(flight), angle: r3(angle), apex: r3(maxZ), made: jud?.made, mastery: m1, rise1, rise2: r3(rise2), guard: G.brief() };
    }));
  },

  // a normal jump (ACT.JUMP) blocks a Perfect Arc in its rise (its declared window): the ball comes loose, nothing is
  // released, the slot is given back, mastery goes back to 0
  async arcBlockedInRise() {
    return withDev(() => withPractice({}, async ({ sim, p, L, G }) => {
      place(sim, p, 22);
      const d = defender(sim, inFront(sim, p, 2.2));
      sim.run(0.3, null, NO_STOP);
      L.dev.force(p, IDS.forceMastery, 3);                       // (mastery 2 before the shot)
      const ev = listen(sim, [EV.BLOCK, 'sniper:release']);
      const r = L.activate(p, 'a1', {});
      let pressed = false, inPrep = null, inRise = null;
      sim.run(2.5, (S) => {
        const ph = slotPhase(S, p, IDS.arc);
        if (ph === 'prep' && inPrep == null) inPrep = !!blockableNow(S.play, p);
        if (ph === 'rise' && inRise == null) inRise = !!blockableNow(S.play, p);
        if (ph === 'prep' && !pressed) { pressed = true; S.play.input.press(d, ACT.JUMP, {}); }
      }, NO_STOP);
      ev.off();
      const blk = ev.find((e) => e.type === EV.BLOCK);
      const ok = r.ok && !!blk && blk.shooter === p && blk.who === d && !ev.some((e) => e.type === 'sniper:release') && inPrep === false && inRise === true
        && !sim.play.actions.is(p, 'ability') && !shotOf(sim.play, p) && masteryOf(L, p) === 0 && G.ok();
      return { ok, blocked: !!blk, kind: blk?.kind, inPrep, inRise, mastery: masteryOf(L, p), slotFree: !sim.play.actions.is(p, 'ability'), guard: G.brief() };
    }));
  },

  // the same jump timed for the anticipation only: the held ball is not blockable there, the shot goes up and in
  async arcNotBlockableBeforeRise() {
    return withPractice({}, async ({ sim, p, L, G }) => {
      place(sim, p, 22);
      const d = defender(sim, inFront(sim, p, 2.2));
      sim.run(0.3, null, NO_STOP);
      const ev = listen(sim, [EV.BLOCK, 'sniper:judged']);
      sim.play.input.press(d, ACT.JUMP, {});
      sim.run(0.5, null, NO_STOP);                               // (his block window closes before the rise begins)
      const r = L.activate(p, 'a1', {});
      sim.run(5, null, NO_STOP);
      ev.off();
      const jud = ev.find((e) => e.type === 'sniper:judged');
      const ok = r.ok && !ev.some((e) => e.type === EV.BLOCK) && jud?.made === true && G.ok();
      return { ok, blocked: ev.some((e) => e.type === EV.BLOCK), made: jud?.made, guard: G.brief() };
    });
  },

  // FULL COURT (awakened): protected against blocks and steals in its turn and prep, blockable in its rise
  async fullCourtWindows() {
    return withDev(() => withTeam(async ({ sim, m, G }) => {
      const L = sim.layer;
      sim.until(() => m.phase === 'live' && sim.holders().length === 1, 6);
      const p = sim.holders()[0], d = m.opponentsOf(p)[0];          // (whoever has the first ball plays SNIPER)
      L.equip(p, 'sniper');
      L.dev.refill(p, 'awaken'); L.activate(p, 'awaken'); sim.run(0.2, null, NO_STOP);
      // in his own half, 60 ft from the rim he attacks, the defender between him and it
      const hoop = m.hoopOf(p), c = hoop.rimCenter(), at = { x: c.x + hoop.dir * 60, y: c.y };
      L.engine.blink(p, at.x, at.y, { anywhere: true, stop: true, face: Math.atan2(0, -hoop.dir) });
      L.engine.blink(d, at.x - hoop.dir * 2.2, at.y, { anywhere: true, stop: true });
      sim.run(0.3, null, NO_STOP);
      const why = L.abilities.check(p, 'a3', {});
      const ev = listen(sim, [EV.BLOCK, 'sniper:release']);
      const r = L.activate(p, 'a3', {});
      const seen = {};
      let pressed = false;
      sim.run(3, (S) => {
        const ph = slotPhase(S, p, IDS.full);
        if (ph && !seen[ph]) seen[ph] = { block: !!S.play.protect.has(p, PROT.BLOCK), blockAb: !!S.play.protect.has(p, PROT.BLOCK_ABILITY), steal: !!S.play.protect.has(p, PROT.STEAL), blockable: !!blockableNow(S.play, p) };
        if (ph === 'prep' && !pressed) { pressed = true; S.play.input.press(d, ACT.JUMP, {}); }
      }, NO_STOP);
      ev.off();
      const blk = ev.find((e) => e.type === EV.BLOCK);
      const ok = why.ok && r.ok && seen.aim?.block && seen.aim?.steal && seen.prep?.block && seen.prep?.blockAb && !seen.prep?.blockable
        && seen.rise && !seen.rise.block && seen.rise.blockable && !!blk && !ev.some((e) => e.type === 'sniper:release') && G.ok();
      return { ok, check: why.reason ?? 'ok', half: L.engine.half(p), seen, blocked: !!blk, guard: G.brief() };
    }));
  },

  // QUICK RELEASE: out of the hands inside the directive's window, two points, made, blockable only in an 80 ms rise
  async quickReleasePlay() {
    return withPractice({}, async ({ sim, p, L, G }) => {
      place(sim, p, 15); sim.run(0.3, null, NO_STOP);
      const ev = listen(sim, ['sniper:release', 'sniper:judged', EV.ACT_PHASE]);
      const t0 = sim.world.time;
      const r = L.activate(p, 'a2', {});
      sim.run(3, null, NO_STOP); ev.off();
      const rel = ev.find((e) => e.type === 'sniper:release'), jud = ev.find((e) => e.type === 'sniper:judged');
      const rise = ev.find((e) => e.type === EV.ACT_PHASE && e.act === slotId(IDS.quick) && e.phase === 'rise')?.dur;
      const after = rel ? rel.t - t0 : null;
      const ok = r.ok && after != null && after <= 0.2 && jud?.made && jud.rec?.pts === 2 && Math.abs(rise - CFG.play.quick.rise) < 1e-6 && G.ok();
      return { ok, releaseAfter: r3(after), rise: r3(rise), made: jud?.made, pts: jud?.rec?.pts, guard: G.brief() };
    });
  },

  // the Zones on the universal shot's parity keys (pp.* caps): LIMITLESS moves the range edge and the aim assist,
  // QUICK DRAW the prep and the release; the universal SHOOT reads them. With the flag off their caps carry no pp key.
  async zonesThroughPP() {
    return withDev(async () => {
      const lim = await withPractice({ zone: IDS.limitless }, async ({ sim, p, L, G }) => {
        const base = { max: P('shoot.range.max', p), assist: P('shoot.aimAssist', p) };
        L.dev.refill(p, 'zone'); const r = L.activate(p, 'zone'); sim.run(0.2, null, NO_STOP);
        const on = { max: P('shoot.range.max', p), assist: P('shoot.aimAssist', p), box: P('shoot.aimBox', p), deep: P('shoot.make.deep', p) };
        place(sim, p, 36); sim.run(0.3, null, NO_STOP);
        const plan = sim.play.shoot.plan(p, {});
        return { ok: r.ok && G.ok(), base, on, band: plan.band, odds: r3(plan.odds) };
      });
      const qd = await withPractice({ zone: IDS.quickDraw }, async ({ sim, p, L, G }) => {
        L.dev.refill(p, 'zone'); const r = L.activate(p, 'zone'); sim.run(0.2, null, NO_STOP);
        place(sim, p, 18); sim.run(0.3, null, NO_STOP);
        const ev = listen(sim, [EV.ACT_PHASE, SHOOT_EV.RELEASE]);
        sim.play.shoot.begin(p, {});
        sim.run(2.5, null, NO_STOP); ev.off();
        const rise = ev.find((e) => e.type === EV.ACT_PHASE && e.act === ACT.SHOOT && e.phase === 'rise')?.dur;
        return { ok: r.ok && G.ok(), release: r3(P('shoot.release', p)), prep: r3(P('shoot.prep', p)), rise: r3(rise), released: ev.some((e) => e.type === SHOOT_EV.RELEASE) };
      });
      const off = await withPractice({ zone: IDS.limitless, play: false }, async ({ sim, p, L }) => {
        L.dev.refill(p, 'zone'); L.activate(p, 'zone'); sim.run(0.2, null, NO_STOP);
        const caps = Object.keys(L.status.get(p, 'sniper.limitless.on')?.caps || {});
        return { ppKeys: caps.filter((k) => k.startsWith('pp.')).length, caps: caps.length };
      });
      const ok = lim.ok && Math.abs(lim.on.max - 28 * 1.45) < 0.01 && lim.on.assist === 0.5 && lim.base.max === 28 && lim.band === 'deep' && lim.odds > 0
        && qd.ok && qd.release === r3(P('shoot.release') * 0.5) && qd.rise === qd.release && qd.released && off.ppKeys === 0 && off.caps > 0;
      return { ok, limitless: lim, quickDraw: qd, flagOff: off };
    });
  },

  // refusals and interruptions: Perfect Arc refused while the universal shot runs; the universal shot refused while
  // Perfect Arc holds the slot; a stun in the anticipation gives the slot back, nothing flies, the ball stays
  async busyAndInterrupt() {
    return withDev(() => withPractice({}, async ({ sim, p, L, G }) => {
      place(sim, p, 22); sim.run(0.3, null, NO_STOP);
      sim.play.shoot.begin(p, {});
      sim.run(0.05, null, NO_STOP);
      const during = L.abilities.check(p, 'a1', {});
      sim.run(3, null, NO_STOP); clearFree(sim); place(sim, p, 22); sim.run(0.3, null, NO_STOP);
      const r = L.activate(p, 'a1', {});
      sim.run(0.05, null, NO_STOP);
      const shot = sim.play.actions.start(p, ACT.SHOOT, { hold: true }, { quiet: true });
      const ev = listen(sim, ['sniper:release']);
      L.engine.stun(p, 0.5, { by: p, source: 'test' });
      sim.run(1.5, null, NO_STOP); ev.off();
      const ok = !during.ok && r.ok && !shot.ok && shot.reason === 'busy' && !ev.length && !!p.ball && !sim.play.actions.is(p, 'ability') && !shotOf(sim.play, p) && G.ok();
      return { ok, during: during.reason, shot: shot.reason, released: ev.length, ball: !!p.ball, slotFree: !sim.play.actions.is(p, 'ability'), guard: G.brief() };
    }));
  },

  // STAR RELAY in 5v5 (the AnimeMatch): the call -> the teammate's PASS (play.pass, named receiver) -> the leap (the
  // universal jump) -> the catch in the air -> STAR SHOT at once, through the play launch; one ball all along
  async starRelay5v5() {
    return withDev(async () => {
      const sim = await makeSim({ seed: 11, mode: '5v5', play: true });
      if (!sim.layer.play) sim.layer.play = sim.play;
      const G = guard(sim);
      try {
        const m = sim.match;
        sim.run(0.5, null, NO_STOP);
        const team = m.teams[0], s = team[1], h = team[0];
        for (const q of m.players) q.ctrl = { read: () => ({ dir: { x: 0, y: 0 }, moves: [], arrows: [] }) };
        sim.layer.equip(s, 'sniper');
        const hoop = m.hoopOf(s), c = hoop.rimCenter ? hoop.rimCenter() : hoop;
        m.give?.(h, 'test');
        sim.until(() => m.phase === 'live' && h.ball, 6);
        // the Sniper beyond the arc on the attack side, the holder 18 ft from him, everyone else far away
        const dir = hoop.dir, sx = c.x + dir * 25, sy = c.y;
        sim.layer.engine.blink(s, sx, sy, { anywhere: true, stop: true, face: Math.atan2(c.y - sy, c.x - sx) });
        sim.layer.engine.blink(h, sx + dir * 6, sy + 15, { anywhere: true, stop: true, face: Math.atan2(-15, -dir * 6) });
        let k = 0;
        for (const q of m.players) if (q !== s && q !== h) { sim.layer.engine.blink(q, c.x + dir * (62 + (k % 2) * 6), c.y - 18 + (k % 5) * 9, { anywhere: true, stop: true }); k++; }
        sim.layer.dev.refill(s, 'awaken'); sim.layer.activate(s, 'awaken');
        sim.run(0.5, null, NO_STOP);
        const ctx = (await import('../styles/sniper/index.js')).relayContext(sim.layer, s);
        const ev = listen(sim, ['sniper:relayCall', 'sniper:relayPass', 'sniper:relayLeap', 'sniper:relay', 'sniper:release', 'sniper:judged', EV.PASS_CATCH, EV.ACT_START]);
        const r = sim.layer.activate(s, 'a2', {});
        let airCatch = null;
        sim.run(5, (S) => { if (airCatch == null && s.ball) airCatch = s.grounded === false; }, NO_STOP);
        ev.off();
        const call = ev.find((e) => e.type === 'sniper:relayCall'), pass = ev.find((e) => e.type === EV.ACT_START && e.act === ACT.PASS && e.who === h);
        const leap = ev.find((e) => e.type === 'sniper:relayLeap'), caught = ev.find((e) => e.type === EV.PASS_CATCH && e.who === s);
        const rel = ev.find((e) => e.type === 'sniper:release' && e.kind === 'star'), done = ev.find((e) => e.type === 'sniper:relay');
        const ok = ctx === null && r.ok && call && !call.human && !!pass && !!leap && !!caught && airCatch === true && rel?.play && done?.ok && G.ok() && !sim.play.errors.length;
        return { ok, context: ctx, activate: r.ok, reason: r.reason, call: !!call, pass: !!pass, leap: !!leap, caught: !!caught, airCatch, star: !!rel, relay: done?.ok ?? null, judged: ev.find((e) => e.type === 'sniper:judged')?.made ?? null, guard: G.brief(), errors: sim.play.errors.map((e) => e.where) };
      } finally { sim.dispose(); }
    });
  },

  // with the flag off nothing of the above exists: no layer.play, the engine's launchExact, no slot
  async flagOffOldPath() {
    return withPractice({ play: false }, async ({ sim, p, L }) => {
      place(sim, p, 22); sim.run(0.3, null, NO_STOP);
      const ev = listen(sim, ['sniper:release']);
      const r = L.activate(p, 'a1', {});
      sim.run(2, null, NO_STOP); ev.off();
      const rel = ev[0];
      const ok = r.ok && !L.play && !sim.play && !!rel && !rel.play && !rel.ball?.shot?.play && !p.play;
      return { ok, released: !!rel, playFlag: rel?.play ?? null, recPlay: !!rel?.ball?.shot?.play };
    });
  },
};
