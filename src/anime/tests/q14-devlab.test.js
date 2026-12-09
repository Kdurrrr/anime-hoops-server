// The dev QA lab (request 14 s.22; dev/devlab.js): resources set to a value, the ball thrown from a point, placement,
// the rival's behaviours, time (pause, frame step, slow), the presentation switches (defaults all on, never read by the
// sim), the inspection, and the scenario generator A-J run headless through the same layer.activate a key press makes.
// Also: an installed lab nobody touches changes nothing (same hash as a sim without it), and nothing works with the
// DEV switch off.
//   node tools/anime-test.mjs devlab
import { makeSim } from './harness.js';
import { createDevLab, SCENARIOS, FX_KEYS } from '../dev/devlab.js';
import { DEV } from '../core/index.js';
import { DEVFX, distortN, shakeScale, dunkQ, Q } from '../fx/quality.js';

const NO_STOP = { stopAtOver: false };
// a practice court with the play layer: you (the test Style, team 0) and a rival (team 1), and the lab on a shim of
// the page's window.anime
async function court(fn, { style = 'test', rivalStyle = 'test', dev = true, lab: withLab = true, seed = 3 } = {}) {
  const sim = await makeSim({ seed, mode: 'practice', play: true, you: { style, ball: true, brain: 'idle' } });
  const was = DEV.on;
  try {
    const p = sim.you; p.animeTeam = 0;
    const h = sim.layer.engine.attackHoop(p);
    const q = sim.add({ name: 'rival', x: h.x + h.dir * 40, y: h.y, brain: 'idle', style: rivalStyle, facing: 0 }); q.animeTeam = 1;
    sim.run(0.1, null, NO_STOP);
    const anime = {
      world: sim.world, balls: sim.balls, hoops: sim.hoops, hooks: sim.hooks, layer: sim.layer, play: sim.play,
      get player() { return sim.you; }, get match() { return sim.match; },
      setStyle: (id) => { sim.layer.equip(sim.you, id); return true; },
      setRivalStyle: (id) => { sim.layer.equip(q, id); return true; },
      tick: (n) => sim.run(n / 60, null, NO_STOP),
    };
    DEV.on = dev;
    const lab = withLab ? createDevLab(anime) : null;
    return await fn({ sim, p, q, h, lab, anime, L: sim.layer, E: sim.layer.engine });
  } finally { DEV.on = was; for (const k of FX_KEYS) DEVFX[k] = true; sim.dispose(); }
}
const hashOf = (sim) => {
  let s = 0;
  const add = (v) => { s = (Math.imul(s, 31) + Math.round(v * 1000)) | 0; };
  for (const a of sim.world.athletes) { add(a.pos.x); add(a.pos.y); add(a.vel.x); add(a.vel.y); add(a.facing); }
  for (const b of sim.balls) { add(b.x); add(b.y); add(b.z); }
  return s;
};

export const tests = {
  // installed and untouched: the same game frame for frame as no lab at all (its hooks are inert)
  async inert() {
    const run = (withLab) => court(({ sim }) => { sim.run(4, null, NO_STOP); return hashOf(sim); }, { lab: withLab, dev: false });
    const a = await run(false), b = await run(true);
    const fx = Object.values(DEVFX).every((v) => v === true);
    return { ok: a === b && fx, a, b, fxDefaultsOn: fx };
  },
  async refusesWithoutDev() {
    return court(({ lab, p }) => {
      const r = []; for (const f of [() => lab.setMeter(p, 'awaken', 0.5), () => lab.place('you', 'paint'), () => lab.throwBall({ x: 0, y: 0 }), () => lab.setup('A')]) { try { f(); r.push('ran'); } catch (e) { r.push(String(e.message).slice(0, 20)); } }
      return { ok: r.every((x) => x !== 'ran'), r };
    }, { dev: false });
  },
  async meters() {
    return court(({ lab, p, L }) => {
      lab.setMeter(p, 'awaken', 0.4); lab.setMeter(p, 'zone', 0.75);
      const s1 = L.state(p);
      lab.setMeter(p, 'awaken', 0); const s2 = L.state(p);
      return { ok: Math.abs(s1.awaken.value - 0.4) < 1e-6 && Math.abs(s1.zone.value - 0.75) < 1e-6 && s2.awaken.value === 0, aw: s1.awaken.value, zone: s1.zone.value, after: s2.awaken.value, stamina: lab.stamina().ok === false };
    });
  },
  async charges() {
    return court(({ lab, p, sim }) => {
      const max = lab.charges(p).max;
      lab.setCharges(p, 0); const zero = lab.charges(p);
      const r = sim.play.input.press(p, 'dribble', { dir: 'left' });
      lab.setCharges(p, 1); const one = lab.charges(p);
      lab.setCharges(p, 99); const full = lab.charges(p);
      return { ok: max > 0 && zero.n === 0 && zero.refillAt != null && !r.ok && one.n === Math.min(1, max) && full.n === max && full.refillAt == null, max, zero, press: r.reason, one, full };
    });
  },
  async throwBall() {
    return court(({ lab, sim, p, E }) => {
      const x = p.pos.x + 6, y = p.pos.y;
      lab.throwBall({ x, y, z: 6, vx: 10, vy: 0, vz: 4 });
      const b0 = E.looseBalls()[0], start = b0 && { x: b0.x, z: b0.z };
      sim.run(0.25, null, NO_STOP);
      const b = E.looseBalls()[0] || sim.balls.find((q) => !q.heldBy) || null, info = lab.ballInfo();
      return { ok: !!start && start.x === x && start.z === 6 && !E.holderOf() && b && b.x > x + 1.5, start, after: b && { x: +b.x.toFixed(2), z: +b.z.toFixed(2) }, info: { holder: info.holder } };
    });
  },
  async placeAndInspect() {
    return court(({ lab, p, q, h }) => {
      lab.place('rival', 'paint'); lab.place('you', 'top 3');
      const pt = lab.spot('paint'), d = Math.hypot(q.pos.x - pt.x, q.pos.y - pt.y);
      lab.give('you'); const info = lab.ballInfo(), reach = lab.reach(q);
      return { ok: d < 0.01 && info.holder === 'you' && !!info.hand && Number.isFinite(info.gap) && reach.steal > 0 && reach.blockR > 0, d, info: { holder: info.holder, hand: info.hand, gap: info.gap }, reach };
    });
  },
  // pause stops the sim; a frame step lets exactly one frame through; slow scales it
  async time() {
    return court(({ lab, sim, L }) => {
      lab.pause(true); const t0 = L.now(); sim.run(0.2, null, NO_STOP); const t1 = L.now();
      lab.step(1); sim.run(0.2, null, NO_STOP); const t2 = L.now();
      lab.pause(false); lab.slow(0.5); sim.run(0.2, null, NO_STOP); const t3 = L.now(); lab.slow(1);
      return { ok: t1 === t0 && Math.abs(t2 - t1 - 1 / 60) < 1e-6 && Math.abs(t3 - t2 - 0.1) < 0.02, paused: t1 - t0, step: t2 - t1, slow: t3 - t2 };
    });
  },
  // the switches change only what is drawn and heard: the sim is the same with every one off
  async fxSwitches() {
    const run = (off) => court(({ sim, lab }) => {
      if (off) for (const k of FX_KEYS) lab.fx(k, false);
      const st = lab.fxState(), d = distortN(), sh = shakeScale(), dq = { ...dunkQ() };
      sim.run(3, null, NO_STOP);
      return { h: hashOf(sim), st, d, sh, debris: dq.debris, distort: dq.distort };
    });
    const on = await run(false), off = await run(true);
    const ok = on.h === off.h && Object.values(off.st).every((v) => !v) && Object.values(on.st).every((v) => v) && off.d === 0 && off.sh === 0 && off.debris === 0 && !off.distort
      && on.d === (Q.reducedDistort ? 0 : Q.budget.distort | 0) && Object.values(DEVFX).every((v) => v === true);
    return { ok, on, off };
  },
  async scenarioList() {
    return court(({ lab }) => {
      const shot = lab.scenarios('test.shot'), steal = lab.scenarios('test.steal');
      const ids = shot.map((s) => s.id).join('');
      return { ok: ids === SCENARIOS.map((s) => s[0]).join('') && ids === 'ABCDEFGHIJ' && shot[0].role === 'ball' && steal[0].role === 'defense' && shot[4].relevant && !steal[4].relevant, ids, roles: [shot[0].role, steal[0].role], E: [shot[4].relevant, steal[4].relevant] };
    });
  },
  // the scenes are where s.22 says: ahead between you and the rim, beside, behind, near the boundary
  async setupGeometry() {
    return court(({ lab, p, q, E }) => {
      const out = {};
      for (const sid of ['A', 'B', 'C', 'D', 'G']) {
        const r = lab.setup(sid, { ability: 'test.shot' }), h = E.attackHoop(p);
        const toRim = Math.atan2(h.y - p.pos.y, h.x - p.pos.x), toQ = Math.atan2(q.pos.y - p.pos.y, q.pos.x - p.pos.x);
        const ang = Math.abs(Math.atan2(Math.sin(toQ - toRim), Math.cos(toQ - toRim))), B = E.bounds();
        out[sid] = { d: +Math.hypot(q.pos.x - p.pos.x, q.pos.y - p.pos.y).toFixed(2), ang: +ang.toFixed(2), holder: r.holder, edge: +Math.min(p.pos.y - B.y0, B.y1 - p.pos.y).toFixed(2), slot: r.slot };
      }
      const ok = out.A.d > 20 && out.B.ang < 0.2 && Math.abs(out.C.ang - Math.PI / 2) < 0.2 && out.D.ang > Math.PI - 0.2 && out.G.edge < 3 && Object.values(out).every((o) => o.holder === 'me' && o.slot);
      lab.rivalMode('ai');
      return { ok, out };
    });
  },
  // (activation3, review r2 P3) the roles: a defender's move with no ball rule (VALENTINE's Sky Block) is set up on
  // defense (the rival holds it), and an off-ball move's rival stands where the scene says (B ahead, C beside, D
  // behind: holding the ball) - not 70 ft away; the open court (A) still has him far
  async sceneRoles() {
    await import('../styles/valentine/index.js'); await import('../styles/genius/index.js');
    return court(({ lab, p, q }) => {
      const sky = lab.scenarios('valentine.skyBlock')[0].role;
      const offId = ['honoredone.lapsePull', 'steamroller.steamRoller', 'psychic.confusion', 'genius.slowIq'].find((id) => { try { return lab.scenarios(id)[0].role === 'off'; } catch { return false; } }) || null;
      const out = { sky, offId };
      for (const sid of ['A', 'B', 'C', 'D']) {
        const r = offId ? lab.setup(sid, { ability: offId }) : null;
        out[sid] = r ? { d: +Math.hypot(q.pos.x - p.pos.x, q.pos.y - p.pos.y).toFixed(1), holder: r.holder } : null;
      }
      const B = lab.setup('B', { ability: 'valentine.skyBlock' });
      out.skyB = { holder: B.holder, mine: !!p.ball };
      lab.rivalMode('ai');
      const ok = sky === 'defense' && !!offId && out.A.d > 20 && ['B', 'C', 'D'].every((k) => out[k].d < 8 && out[k].holder === 'them') && out.skyB.holder === 'them' && !out.skyB.mine;
      return { ok, out };
    });
  },
  // run: the press goes through layer.activate (the key's own call) and the bus events come back
  async runScenarios() {
    return court(async ({ lab }) => {
      const A = await lab.run('test.shot', 'A', { tick: true, secs: 1.2 });
      const I = await lab.run('test.shot', 'I', { tick: true, secs: 0.6 });
      const D = await lab.run('test.steal', 'B', { tick: true, secs: 1 });
      const startA = A.events.some((e) => e.ev === 'ability:start' && e.me === 'me');
      const failI = I.events.some((e) => e.ev === 'ability:fail' && e.me === 'me');
      return { ok: startA && /ran/.test(A.verdict) && failI && /refused/.test(I.verdict) && /ran|refused/.test(D.verdict), A: A.verdict, I: I.verdict, steal: D.verdict, role: D.role };
    });
  },
  // J: the stun lands while it runs; the run is cancelled or interrupted, and nothing is left running
  async interrupt() {
    return court(async ({ lab, L, p }) => {
      const J = await lab.run('test.shot', 'J', { tick: true, secs: 1.5 });
      const ended = J.events.some((e) => e.me === 'me' && (e.ev === 'ability:cancel' || e.ev === 'ability:end'));
      const running = L.abilities.running(p).filter((r) => !r.done).length;
      return { ok: J.interrupted.stunned && ended && running === 0, verdict: J.verdict, interrupted: J.interrupted, running };
    });
  },
  // the rival's behaviours: stand freezes him; steal makes him reach through play.input when you hold the ball near
  async rivalModes() {
    return court(async ({ lab, sim, q }) => {
      lab.setup('E', { ability: 'test.shot' });
      const rec = []; const off = sim.layer.bus.on('play:act.steal', (e) => rec.push(e.who === q));
      sim.run(1.5, null, NO_STOP); off();
      lab.rivalMode('stand'); const x0 = q.pos.x; sim.run(0.5, null, NO_STOP); const moved = Math.abs(q.pos.x - x0);
      lab.rivalMode('ai');
      return { ok: rec.length > 0 && rec.every(Boolean) && moved < 0.05, tries: rec.length, moved };
    });
  },
};
