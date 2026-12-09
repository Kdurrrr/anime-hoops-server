// Defense (A4; directive 07 §9, §10, §14, §27 situations 1, 2, 3, 4, 7, 9, §35 stealing / ankle breaks / blocking;
// docs/anime/play-defense.md): the steal action and its directional hitboxes, the dribble-frames ankle break frame by
// frame, whiffs and refusals, ankle-break duration and immunity per cause, two defenders, repeated input, the jump
// and its cooldown, swept blocks against standing / fading / very fast balls, early and late jumps, dunk sides,
// ability volumes, lane interception through the reach volume, and contact softening.
//   node tools/anime-test.mjs play-defense
import { makeSim } from './harness.js';
import { ACT, PROT, PROT_KIND, REASON, EV, CAUSE } from '../play/contracts.js';
import { P, validate, entry, isProvisional, override, clearOverrides } from '../parity/index.js';
import { DEV } from '../balance.js';
import { getAction } from '../play/actions.js';
import { FreeBall } from '../../hoop.js';
import { G } from '../../mathx.js';
import { SUBSTEP } from '../sim.js';
import { CONTACT_MOD } from '../play/ankle.js';

const NS = { stopAtOver: false };
const FRAME = 1 / 60;
const r4 = (x) => (x == null ? x : Math.round(x * 1e4) / 1e4);
const near = (a, b, tol) => Math.abs(a - b) <= tol;
const place = (p, x, y) => { p.pos.x = x; p.pos.y = y; p.vel.x = 0; p.vel.y = 0; };
const at = (p, ang, d) => ({ x: p.pos.x + Math.cos(ang) * d, y: p.pos.y + Math.sin(ang) * d });
const integ = (sim) => sim.play.integrity.twoHolders === 0 && sim.play.errors.length === 0;
const errs = (sim) => sim.play.errors.map((e) => `${e.where}: ${e.error?.message || e.error}`);

// you (with the ball) at (100, 91), idle, the play layer on
async function setup({ seed = 7 } = {}) {
  const sim = await makeSim({ seed, mode: 'practice', play: true });
  place(sim.you, 100, 91);
  sim.run(0.3, null, NS);
  place(sim.you, 100, 91);
  return sim;
}
async function withSim(p, fn) { const sim = await p; try { return await fn(sim); } finally { sim.dispose(); } }
function listen(sim) {
  const got = [];
  for (const ty of [EV.STEAL, EV.BLOCK, EV.ANKLE]) sim.layer.bus.on(ty, (e) => got.push({ type: ty, ...e }));
  return got;
}
const steals = (ev) => ev.filter((e) => e.type === EV.STEAL);
const blocks = (ev) => ev.filter((e) => e.type === EV.BLOCK);
const defender = (sim, name, pos) => sim.add({ name, x: pos.x, y: pos.y, brain: 'idle', ball: false });
// a shot in the air: a free ball with a shot record (blockable through block.addSource, so these tests do not depend
// on A5's shoot.blockableNow)
function shot(sim, by, { x, y, z, vx, vy, vz, kind = 'shot', mul = 1 }) {
  for (const q of sim.world.athletes) if (q.ball) { q.ball = null; q.move = null; if (q.dr) q.dr.phase = 'none'; }
  const b = new FreeBall(x, y, z, vx, vy, vz);
  b.shot = { by, pts: 2, judged: false, hoop: sim.hoops[0], dir: { x: Math.sign(vx) || 1, y: 0 } }; b.t = 0; b.by = by;
  sim.balls.push(b);
  const off = sim.play.block.addSource(() => (sim.balls.includes(b) && !b.shot.judged ? [{ ball: b, by, kind, mul, held: false }] : []));
  b.offSource = off;
  return b;
}

export const tests = {
  // every defense key valid with its research tag; the jump's height follows from its airtime and the engine gravity
  parity() {
    const keys = ['steal.range', 'steal.dirMul', 'steal.cone', 'steal.rearOk', 'steal.startup', 'steal.active', 'steal.recovery', 'steal.cooldown',
      'steal.whiffAnkle', 'steal.shotPrep', 'steal.air', 'ankle.down', 'ankle.getup', 'ankle.slowMul', 'contact.soften', 'contact.brace', 'jump.air', 'jump.height',
      'jump.cooldown', 'block.active.from', 'block.active.to', 'block.r', 'block.reach', 'block.outcome', 'block.dunk'];
    const missing = keys.filter((k) => !entry(k));
    const problems = validate().filter((s) => keys.some((k) => s.startsWith(k)) || /^(steal|ankle|jump|block|contact|body)\./.test(s));
    const airFromHeight = 2 * Math.sqrt(2 * G * P('jump.height')) / G;
    const tags = entry('ankle.down').ev === 'observed' && entry('ankle.getup').ev === 'observed' && entry('block.outcome').ev === 'observed'
      && entry('block.dunk').ev === 'community' && entry('steal.rearOk').ev === 'community' && isProvisional(entry('steal.range').ev);
    const ok = !missing.length && !problems.length && near(airFromHeight, P('jump.air'), 1e-3) && near(P('ankle.down') + P('ankle.getup'), 2.0, 1e-9) && tags
      && P('block.active.from') < P('block.active.to') && P('block.active.to') < P('jump.air');
    return { ok, missing, problems, airFromHeight: r4(airFromHeight), tags };
  },

  // §35 front / side / rear: the same 5.3 ft gap (the lunge included) steals from the side and from behind, but not
  // head-on (front range 0.8 x); from 4 ft at the side the steal is immediate (at the end of the startup)
  async stealDirections() {
    const out = {};
    for (const [name, off] of [['front', 0], ['side', Math.PI / 2], ['rear', Math.PI]]) {
      out[name] = await withSim(setup(), async (sim) => {
        const p = sim.you, ev = listen(sim);
        const f = defender(sim, 'D', at(p, p.facing + off, 5.3));
        const r = sim.play.input.press(f, ACT.STEAL);
        sim.run(0.6, null, NS);
        const s = steals(ev)[0] || {};
        return { pressed: r.ok, result: s.result, side: s.side, holder: sim.play.holder()?.name, stolenAt: s.t != null ? r4(s.t - (sim.play.now() - 0.6)) : null, integ: integ(sim), stats: sim.play.steal.stats(f) };
      });
    }
    const ok = out.front.result === 'whiff' && out.front.holder === 'You' && out.side.result === 'steal' && out.side.side === 'side' && out.side.holder === 'D'
      && out.rear.result === 'steal' && out.rear.side === 'rear' && out.rear.holder === 'D'
      && Object.values(out).every((o) => o.pressed && o.integ) && out.side.stats.steals === 1;
    const closeIn = (off, d) => withSim(setup(), async (sim) => {
      const p = sim.you, ev = listen(sim), f = defender(sim, 'D', at(p, p.facing + off, d)), t0 = sim.play.now();
      sim.play.input.press(f, ACT.STEAL); sim.run(0.6, null, NS);
      const s = steals(ev)[0] || {};
      return { result: s.result, at: s.t != null ? r4(s.t - t0) : null };
    });
    const sideNear = await closeIn(Math.PI / 2, 4.0), frontNear = await closeIn(0, 3.0);
    const ok2 = sideNear.result === 'steal' && near(sideNear.at, P('steal.startup'), 2 * SUBSTEP) && frontNear.result === 'steal';
    return { ok: ok && ok2, ...out, sideNear, frontNear };
  },

  // a moving handler (running with the ball) is stolen from when the stealer's window catches him in reach
  async stealMovingTarget() {
    return withSim(setup(), async (sim) => {
      const p = sim.you, ev = listen(sim);
      p.ctrl.script = () => ({ dir: { x: 0, y: 1 } });
      sim.run(0.4, null, NS);
      const f = defender(sim, 'D', { x: p.pos.x + 3, y: p.pos.y + 4 });
      sim.play.input.press(f, ACT.STEAL);
      sim.run(0.6, null, NS);
      const s = steals(ev)[0] || {};
      return { ok: s.result === 'steal' && sim.play.holder() === f && integ(sim), result: s.result, side: s.side, speed: r4(Math.hypot(p.vel.x, p.vel.y)) };
    });
  },

  // §9.5 / §27 situation 1: a steal landing in dribble frames ankle-breaks the stealer, no roll; the handler keeps the
  // ball. Frame by frame around the end of the protection: ankle exactly while the window is open, a clean steal after
  async stealVsProtectionFrames() {
    const rows = [];
    for (const k of [-3, -2, -1, 0, 1, 2, 3]) {
      rows.push(await withSim(setup(), async (sim) => {
        const p = sim.you, ev = listen(sim), f = defender(sim, 'D', at(p, p.facing + Math.PI / 2, 3.0));
        const t0 = sim.play.now();
        sim.play.dribble.evade(p, { dir: 'left', distMul: 0.03 });
        const w = sim.play.protect.list(p).find((x) => x.cat === PROT.STEAL);
        const pressAt = t0 + P('dribble.protect.to') - P('steal.startup') + k * FRAME;
        sim.until(() => sim.play.now() >= pressAt - 1e-9, 2);
        sim.play.input.press(f, ACT.STEAL);
        sim.run(0.5, null, NS);
        const s = steals(ev)[0] || {};
        const inWin = w && s.t != null && s.t >= w.t0 - 1e-9 && s.t < w.t1 - 1e-9;
        return { k, result: s.result, at: r4((s.t ?? NaN) - t0), winEnd: r4(w ? w.t1 - t0 : NaN), consistent: inWin ? s.result === 'ankle' : s.result === 'steal', fDown: f.down, kept: inWin ? !!p.ball : !!f.ball, integ: integ(sim) };
      }));
    }
    const ok = rows.every((r) => r.consistent && r.kept && r.integ && (r.result === 'ankle') === r.fDown) && rows.some((r) => r.result === 'ankle') && rows.some((r) => r.result === 'steal');
    return { ok, rows: rows.map((r) => `${r.k}:${r.result}@${r.at}/${r.winEnd}`) };
  },

  // §10.2: about 2.0 s down (1.4 + 0.6), no movement, no steal / jump / block while down, clean control after
  async ankleBreakState() {
    return withSim(setup(), async (sim) => {
      const p = sim.you, ev = listen(sim), f = defender(sim, 'D', at(p, p.facing + Math.PI / 2, 3.0));
      sim.play.dribble.evade(p, { dir: 'left', distMul: 0.03 });
      sim.play.input.press(f, ACT.STEAL);
      let tDown = null, tUp = null, moved = 0, refusals = new Set(), x0 = null;
      f.ctrl.script = () => ({ dir: { x: 1, y: 0 } });           // he tries to run the whole time
      sim.run(3, (s) => {
        const busy = s.play.actions.is(f, ACT.ANKLE);
        if (busy && tDown == null) tDown = s.play.now();
        if (busy && x0 == null && s.play.now() - tDown >= 0.6) x0 = { ...f.pos };
        if (busy) { if (x0) moved = Math.max(moved, Math.hypot(f.pos.x - x0.x, f.pos.y - x0.y)); for (const a of [ACT.STEAL, ACT.JUMP]) refusals.add(s.play.actions.can(f, a).reason); }
        if (!busy && tDown != null && tUp == null) tUp = s.play.now();
      }, NS);
      const dur = tUp - tDown, total = P('ankle.down') + P('ankle.getup');
      const up = !f.down && !sim.layer.status.noControl(f) && sim.play.actions.can(f, ACT.STEAL).ok;
      const ankleEv = ev.filter((e) => e.type === EV.ANKLE).map((e) => e.state);
      const ok = near(dur, total, FRAME + 1e-6) && moved < 1.0 && ![...refusals].includes(null) && up && JSON.stringify(ankleEv) === '["down","up"]' && !!p.ball && integ(sim);
      return { ok, dur: r4(dur), total, moved: r4(moved), refusals: [...refusals], up, ankleEv, after: r4(Math.hypot(f.vel.x, f.vel.y)) };
    });
  },

  // §10.5: immunity per cause. Unbreakable (failedStealAnkle) is refused, not floored, and still falls to an ability
  // ankle break; stun immunity does not cover the failed steal; a higher cause re-triggers someone already down, a
  // repeat of the same cause does not
  async ankleImmunityHierarchy() {
    return withSim(setup(), async (sim) => {
      const p = sim.you, ev = listen(sim);
      const u = defender(sim, 'U', at(p, p.facing + Math.PI / 2, 3.0)), s = defender(sim, 'S', at(p, p.facing - Math.PI / 2, 3.0));
      sim.layer.status.apply(u, { id: 't.unbreakable', cat: 'immune', dur: 60, immune: { failedStealAnkle: true }, show: false });
      sim.layer.status.apply(s, { id: 't.stunproof', cat: 'immune', dur: 60, immune: { stun: true }, show: false });
      sim.play.dribble.evade(p, { dir: 'back', distMul: 0.03 });
      sim.play.input.press(u, ACT.STEAL); sim.play.input.press(s, ACT.STEAL);
      sim.run(0.5, null, NS);
      const res = Object.fromEntries(steals(ev).map((e) => [e.who.name, e.result]));
      const uUp = !u.down, sDown = s.down;
      const abil = sim.play.ankle.trigger(u, p, { cause: CAUSE.ABILITY_ANKLE });
      sim.run(0.2, null, NS);
      const uDown = u.down;
      const again = sim.play.ankle.trigger(u, p, { cause: CAUSE.ABILITY_ANKLE });
      const higher = sim.play.ankle.trigger(u, p, { cause: CAUSE.KNOCKBACK, dur: 1.0 });
      const left = sim.play.ankle.isDown(u)?.left;
      const ok = res.U === 'refused' && res.S === 'ankle' && uUp && sDown && abil.ok && uDown && !again.ok && again.reason === REASON.DOWN && higher.ok && near(left, 1.0, 0.02) && !!p.ball && integ(sim);
      return { ok, res, uUp, sDown, abil: abil.ok, uDown, again: again.reason, higher: higher.ok, left: r4(left) };
    });
  },

  // §27 situation 9: two defenders. Both reaching into the same burst both go down; one who waits for the burst to
  // end takes the ball
  async twoDefenders() {
    const both = await withSim(setup(), async (sim) => {
      const p = sim.you, ev = listen(sim);
      const a = defender(sim, 'A', at(p, p.facing + Math.PI / 2, 3.0)), b = defender(sim, 'B', at(p, p.facing - Math.PI / 2, 3.2));
      sim.play.dribble.evade(p, { dir: 'back', distMul: 0.03 });
      sim.play.input.press(a, ACT.STEAL); sim.play.input.press(b, ACT.STEAL);
      sim.run(0.5, null, NS);
      return { res: steals(ev).map((e) => e.result), down: [a.down, b.down], kept: !!p.ball, integ: integ(sim) };
    });
    const patient = await withSim(setup(), async (sim) => {
      const p = sim.you, ev = listen(sim);
      const a = defender(sim, 'A', at(p, p.facing + Math.PI / 2, 3.0)), b = defender(sim, 'B', at(p, p.facing - Math.PI / 2, 3.2));
      sim.play.dribble.evade(p, { dir: 'back', distMul: 0.03 });
      sim.play.input.press(a, ACT.STEAL);
      sim.run(0.45, null, NS);
      sim.play.input.press(b, ACT.STEAL);
      sim.run(0.5, null, NS);
      return { res: steals(ev).map((e) => `${e.who.name}:${e.result}`), holder: sim.play.holder()?.name, aDown: a.down, integ: integ(sim) };
    });
    const ok = JSON.stringify(both.res) === '["ankle","ankle"]' && both.down.every(Boolean) && both.kept && both.integ
      && JSON.stringify(patient.res) === '["A:ankle","B:steal"]' && patient.holder === 'B' && patient.aDown && patient.integ;
    return { ok, both, patient };
  },

  // §9.2 / §35 repeated input: mashing steal every frame for 3 s makes one attempt per cooldown, one result each;
  // a press during the recovery is buffered and then refused by the cooldown (no second attempt)
  async repeatedInput() {
    return withSim(setup(), async (sim) => {
      const f = defender(sim, 'D', { x: 120, y: 91 }), ev = listen(sim);
      const reasons = new Set();
      sim.run(3, (s) => { const r = s.play.input.press(f, ACT.STEAL); if (!r.ok) reasons.add(r.reason); }, NS);
      const st = sim.play.steal.stats(f), n = steals(ev).length;
      const maxN = Math.ceil(3 / P('steal.cooldown')) + 1;
      const ok = st.attempts >= 2 && st.attempts <= maxN && n === st.attempts && st.whiffs === st.attempts && reasons.has(REASON.COOLDOWN) && !f.down && integ(sim);
      return { ok, attempts: st.attempts, maxN, events: n, reasons: [...reasons] };
    });
  },

  // §9.4 vs §9.5: a whiff (nobody in reach) is a plain recovery, never an ankle break; a steal into i-frames (a pump
  // fake's window) or into PROT.BALL is refused - the ball stays, nobody falls
  async whiffVsRefused() {
    const whiff = await withSim(setup(), async (sim) => {
      const f = defender(sim, 'D', { x: 115, y: 91 }), ev = listen(sim);
      sim.play.input.press(f, ACT.STEAL);
      let rec = null;
      sim.run(0.8, (s) => { const r = s.play.actions.current(f); if (r?.phase === 'recovery') rec = rec ?? s.play.now(); }, NS);
      return { res: steals(ev)[0]?.result, down: f.down, recovery: rec != null, free: !sim.play.actions.is(f, ACT.STEAL) };
    });
    const refused = await withSim(setup(), async (sim) => {
      const p = sim.you, ev = listen(sim), f = defender(sim, 'D', at(p, p.facing + Math.PI / 2, 3.0)), g = defender(sim, 'E', at(p, p.facing - Math.PI / 2, 3.0));
      sim.play.protect.open(p, PROT.STEAL, { dur: 0.6, kind: PROT_KIND.IFRAME, source: 't.fake' });
      sim.play.input.press(f, ACT.STEAL);
      sim.run(0.7, null, NS);
      sim.play.protect.open(p, PROT.BALL, { dur: 0.6, source: 't.ball' });
      sim.play.input.press(g, ACT.STEAL);
      sim.run(0.7, null, NS);
      return { res: steals(ev).map((e) => `${e.result}:${e.why}`), down: [f.down, g.down], kept: !!p.ball, integ: integ(sim) };
    });
    const ok = whiff.res === 'whiff' && !whiff.down && whiff.recovery && whiff.free
      && refused.res[0] === `refused:${PROT_KIND.IFRAME}` && refused.res[1] === 'refused:ball' && !refused.down.some(Boolean) && refused.kept && refused.integ;
    return { ok, whiff, refused };
  },

  // §13.3: a pump fake is i-frames through the fake motion only (bbz-gameplay §6, §11): a steal landing in the fake
  // phase is refused (nobody falls, the ball stays); a steal on the rooted faker after it takes the ball
  async pumpFakeFakeVsRoot() {
    if (!getAction(ACT.PUMP_FAKE)) return { ok: false, error: 'A5 PUMP_FAKE not registered' };
    const run = (late) => withSim(setup(), async (sim) => {
      const p = sim.you, ev = listen(sim), f = defender(sim, 'D', at(p, p.facing + Math.PI / 2, 3.0));
      const r = sim.play.actions.start(p, ACT.PUMP_FAKE, {});
      if (late) sim.until(() => sim.play.actions.current(p)?.phase === 'root', 2);
      const phaseAtPress = sim.play.actions.current(p)?.phase;
      sim.play.input.press(f, ACT.STEAL);
      let phaseAtResult = null;
      sim.run(0.5, (s) => { if (phaseAtResult == null && steals(ev).length) phaseAtResult = s.play.actions.current(p)?.phase ?? 'none'; }, NS);
      const s0 = steals(ev)[0] || {};
      return { started: r.ok, phaseAtPress, phaseAtResult, result: s0.result, why: s0.why, holder: sim.play.holder()?.name, fDown: f.down, integ: integ(sim) };
    });
    const fake = await run(false), root = await run(true);
    const ok = fake.started && root.started && fake.phaseAtResult === 'fake' && fake.result === 'refused' && fake.holder === 'You' && !fake.fDown
      && root.phaseAtPress === 'root' && root.result === 'steal' && root.holder === 'D' && !root.fDown && fake.integ && root.integ;
    return { ok, fake, root };
  },

  // §9.7: the ball in the air with its holder (a jumper) is never stolen: the reach becomes a deflection - a loose
  // ball nobody owns, a block-class event; with block protection on the jumper it is refused
  async airborneIsDeflection() {
    return withSim(setup(), async (sim) => {
      const p = sim.you, ev = listen(sim);
      const f = defender(sim, 'D', at(p, p.facing + Math.PI / 2, 3.0));
      p.requestJump(1, { loadT: 0.05 });
      sim.until(() => (p.z || 0) > 1.0, 1);
      sim.play.input.press(f, ACT.STEAL);
      sim.run(0.3, null, NS);
      const s = steals(ev)[0] || {}, st = sim.play.ball.state();
      return { ok: s.result === 'deflect' && !sim.play.holder() && !f.ball && !p.ball && integ(sim), result: s.result, state: st.state, z: r4(p.z) };
    });
  },

  // a Style ability's steal: the same protection rules and the same transfer (Jackpot Steal pierces i-frames)
  async abilitySteal() {
    return withSim(setup(), async (sim) => {
      const p = sim.you, f = defender(sim, 'J', { x: 130, y: 91 });
      sim.play.protect.open(p, PROT.STEAL_ABILITY, { dur: 5, kind: PROT_KIND.IFRAME, source: 't.if' });
      const refused = sim.play.steal.resolveAbility(f, p);
      sim.run(0.1, null, NS);
      const pierced = sim.play.steal.resolveAbility(f, p, { pierce: [PROT_KIND.IFRAME] });
      sim.run(0.1, null, NS);
      const ok = !refused.ok && refused.reason === 'protected' && pierced.ok && sim.play.holder() === f && integ(sim);
      return { ok, refused: refused.reason, pierced: pierced.ok, holder: sim.play.holder()?.name };
    });
  },

  // §14.2: the jump - airtime jump.air, apex jump.height, the block volume live only in its window and following the
  // hands up and down, no second jump before the cooldown (from landing), jump + steal concurrent (matrix C)
  async jumpAndCooldown() {
    return withSim(setup(), async (sim) => {
      const f = defender(sim, 'D', { x: 120, y: 91 });
      sim.play.input.press(f, ACT.JUMP);
      let tOff = null, tLand = null, apex = 0, vols = [];
      sim.run(1.2, (s) => {
        if (tOff == null && f.grounded === false) tOff = s.play.now();
        if (tOff != null && tLand == null && f.grounded) tLand = s.play.now();
        apex = Math.max(apex, f.z || 0);
        const v = s.play.block.reachVolume(f); if (v) vols.push({ t: s.play.now() - tOff, z1: v.z1 });
      }, NS);
      const air = tLand - tOff, cdRight = sim.play.actions.can(f, ACT.JUMP);
      const winOk = vols.length && vols[0].t >= P('block.active.from') - 2 * FRAME && vols[vols.length - 1].t <= P('block.active.to') + 2 * FRAME;
      const topOk = near(Math.max(...vols.map((v) => v.z1)), P('block.reach'), 0.1);
      sim.run(P('jump.cooldown') + 0.1, null, NS);
      const after = sim.play.input.press(f, ACT.JUMP);
      sim.run(0.25, null, NS);
      const combo = sim.play.input.press(f, ACT.STEAL);
      const bothRun = sim.play.actions.is(f, ACT.JUMP) && sim.play.actions.is(f, ACT.STEAL);
      const ok = near(air, P('jump.air'), 2 * FRAME) && near(apex, P('jump.height'), 0.1) && winOk && topOk && !cdRight.ok && cdRight.reason === REASON.COOLDOWN && after.ok && combo.ok && bothRun && integ(sim);
      return { ok, air: r4(air), apex: r4(apex), win: [r4(vols[0]?.t), r4(vols[vols.length - 1]?.t)], top: r4(Math.max(...vols.map((v) => v.z1))), cd: cdRight.reason, after: after.ok, combo: combo.ok, bothRun };
    });
  },

  // the block lunge (block.airPush, user request 2026-12-04): a standing jump toward a point drifts ~4-5 ft that way
  // over the jump (the air keeps the velocity); a jump with the ball does not push; the shooter 5 ft off the blocker's
  // line is still reached because the blocker closes on him
  async blockAirPush() {
    const drift = (toward, withBall) => withSim(setup(), async (sim) => {
      const f = withBall ? sim.you : defender(sim, 'D', { x: 120, y: 91 });
      if (!withBall) place(f, 120, 91);
      const x0 = { x: f.pos.x, y: f.pos.y };
      sim.play.input.press(f, ACT.JUMP, toward ? { toward: { x: f.pos.x + toward.x, y: f.pos.y + toward.y } } : {});
      let landed = false, off = false;
      sim.run(1.3, () => { if (f.grounded === false) off = true; else if (off) landed = true; }, NS);
      return { d: r4(Math.hypot(f.pos.x - x0.x, f.pos.y - x0.y)), dx: r4(f.pos.x - x0.x), dy: r4(f.pos.y - x0.y), landed, ok: integ(sim) };
    });
    const right = await drift({ x: 10, y: 0 }, false), up = await drift({ x: 0, y: -10 }, false), ball = await drift({ x: 10, y: 0 }, true);
    const A = P('block.airPush'), expect = A.speed * P('jump.air');
    const ok = right.ok && up.ok && right.dx > 0.6 * expect && right.dx < 2 * expect && Math.abs(right.dy) < 1 && up.dy < -0.6 * expect && Math.abs(up.dx) < 1
      && ball.d < 1.5;
    return { ok, expect: r4(expect), right, up, withBall: ball };
  },

  // §14.6 / §27 situation 3: timing and position. The blocker jumps; the ball comes past him at a chosen moment:
  // in the window -> blocked (BLOCKED, then a loose ball nobody owns, the shot judged a miss); too early or too late,
  // or 5 ft off the line -> no block
  async blockTiming() {
    const run = (release, dy = 0) => withSim(setup(), async (sim) => {
      const ev = listen(sim), S = defender(sim, 'S', { x: 80, y: 91 }), C = defender(sim, 'C', { x: 82.5, y: 91 + dy });
      const t0 = sim.play.now();
      if (release < 0) { const b = shot(sim, S, { x: 80, y: 91, z: 8.5, vx: 20, vy: 0, vz: 10 }); sim.until(() => sim.play.now() >= t0 - release - 1e-9, 2); sim.play.input.press(C, ACT.JUMP); sim.run(1, null, NS); return res(sim, ev, b); }
      sim.play.input.press(C, ACT.JUMP);
      sim.until(() => sim.play.now() >= t0 + release - 1e-9, 2);
      const b = shot(sim, S, { x: 80, y: 91, z: 8.5, vx: 20, vy: 0, vz: 10 });
      sim.run(1, null, NS);
      return res(sim, ev, b);
    });
    const res = (sim, ev, b) => ({ blocked: blocks(ev).length, judged: !!b.shot.judged, scored: !!b.shot.scored, state: sim.play.ball.state().state, outcome: blocks(ev)[0]?.outcome, integ: integ(sim), errors: errs(sim) });
    const good = await run(0.3), early = await run(0.9), late = await run(-0.4), wide = await run(0.3, 5);
    const ok = good.blocked === 1 && good.judged && !good.scored && good.outcome === 'loose' && early.blocked === 0 && late.blocked === 0 && wide.blocked === 0
      && [good, early, late, wide].every((r) => r.integ);
    return { ok, good, early: early.blocked, late: late.blocked, wide: wide.blocked };
  },

  // §27 situation 4 / §12.4: a fadeaway's release is 5 ft away and drifting, and its block radius x fade.blockMul:
  // the blocker set for the standing shot misses it, one who read the fade blocks it; the standing shot is blocked
  // from the standing spot
  async blockFadeaway() {
    const run = (fade, by) => withSim(setup(), async (sim) => {
      const ev = listen(sim), S = defender(sim, 'S', { x: 80, y: 91 }), C = defender(sim, 'C', { x: 82.5, y: by });
      sim.play.input.press(C, ACT.JUMP);
      sim.run(0.3, null, NS);
      shot(sim, S, fade ? { x: 80, y: 86, z: 8.5, vx: 20, vy: -3, vz: 10, mul: P('fade.blockMul') } : { x: 80, y: 91, z: 8.5, vx: 20, vy: 0, vz: 10 });
      sim.run(0.8, null, NS);
      return blocks(ev).length;
    });
    const standing = await run(false, 91), fadeVsStanding = await run(true, 91), fadeRead = await run(true, 86);
    return { ok: standing === 1 && fadeVsStanding === 0 && fadeRead === 1, standing, fadeVsStanding, fadeRead };
  },

  // §14.4: a ball crossing the whole block volume inside one substep (20 ft per substep) is still blocked (the path is
  // swept, not sampled); and two blockers on one ball: one block, the first along the path
  async sweptAndTwoBlockers() {
    const fast = await withSim(setup(), async (sim) => {
      const ev = listen(sim), S = defender(sim, 'S', { x: 60, y: 91 }), C = defender(sim, 'C', { x: 82.5, y: 91 });
      sim.play.input.press(C, ACT.JUMP);
      sim.until(() => sim.play.block.jumping(C)?.window, 1);
      const zc = C.z + 7;
      const v = 20 / SUBSTEP;
      const b = shot(sim, S, { x: 70, y: 91, z: zc, vx: v, vy: 0, vz: 0 });
      sim.frame(FRAME);
      const blocked = blocks(ev)[0];
      // (a sampled test would see the ball at 70, 90, 110: never within 3 ft of 82.5)
      return { blocked: !!blocked, at: blocked ? r4(blocked.at.x) : null, judged: b.shot.judged, integ: integ(sim) };
    });
    const two = await withSim(setup(), async (sim) => {
      const ev = listen(sim), S = defender(sim, 'S', { x: 80, y: 91 });
      const A = defender(sim, 'A', { x: 83, y: 91 }), B = defender(sim, 'B', { x: 85, y: 91.5 });
      sim.play.input.press(A, ACT.JUMP); sim.play.input.press(B, ACT.JUMP);
      sim.run(0.3, null, NS);
      shot(sim, S, { x: 80, y: 91, z: 8.5, vx: 20, vy: 0, vz: 10 });
      sim.run(0.8, null, NS);
      return { blocks: blocks(ev).map((e) => e.who.name), integ: integ(sim) };
    });
    const ok = fast.blocked && fast.judged && fast.integ && two.blocks.length === 1 && two.blocks[0] === 'A' && two.integ;
    return { ok, fast, two };
  },

  // §14.8 / §27 situation 7: dunk blocks by geometry and timing, no roll - from the front yes, from behind never, in
  // the side band only when the contact is near the jump's apex (at the window's edge the band closes to the front)
  async dunkSides() {
    const apex = P('jump.air') / 2;
    const run = (deg, airT) => withSim(setup(), async (sim) => {
      const ev = listen(sim);
      const D = sim.add({ name: 'Dk', x: 90, y: 91, brain: () => ({ dir: { x: -1, y: 0 } }), ball: false });
      sim.run(0.3, null, NS);
      const C = defender(sim, 'C', { x: 60, y: 40 });
      sim.play.input.press(C, ACT.JUMP);
      sim.until(() => (sim.play.block.jumping(C)?.airT ?? -1) >= airT - 1e-9, 2);
      const h = Math.atan2(D.vel.y, D.vel.x);
      const pos = at(D, h + (deg * Math.PI) / 180, 2.2); C.pos.x = pos.x; C.pos.y = pos.y;      // (moved in mid-air, next to the dunker)
      const contactT = sim.play.block.jumping(C).airT, side0 = sim.play.block.dunkSide(D, C);
      const b = shot(sim, D, { x: D.pos.x, y: D.pos.y, z: 8.5, vx: -12, vy: 0, vz: 1, kind: 'dunk' });
      sim.run(0.15, null, NS);
      const e = blocks(ev)[0];
      return { blocked: !!e, side: e?.side ?? side0, contactT: r4(contactT), integ: integ(sim), judged: b.shot.judged };
    });
    const front = await run(0, apex), frontEdge = await run(0, P('block.active.from') + 0.01), rear = await run(180, apex);
    const sideApex = await run(75, apex), sideEdge = await run(75, P('block.active.from') + 0.01), past = await run(85, apex);
    const again = await run(75, apex);
    const ok = front.blocked && front.side === 'front' && frontEdge.blocked && !rear.blocked && rear.side === 'rear'
      && sideApex.blocked && sideApex.side === 'side' && !sideEdge.blocked && sideEdge.side === 'side' && !past.blocked && past.side === 'rear'
      && again.blocked === sideApex.blocked && [front, rear, sideApex, sideEdge].every((r) => r.integ);
    return { ok, front, frontEdge: frontEdge.blocked, rear, sideApex, sideEdge, past };
  },

  // §14.10: jump + steal reaches farther than a grounded steal (the lunge's reach kept in the air, plus steal.airReach),
  // never shorter; still one result per steal
  async jumpStealReach() {
    const one = (jump, gap) => withSim(setup(), async (sim) => {
      const p = sim.you, ev = listen(sim), f = defender(sim, 'D', at(p, p.facing + Math.PI / 2, gap));
      if (jump) { sim.play.input.press(f, ACT.JUMP); sim.run(0.1, null, NS); }
      sim.play.input.press(f, ACT.STEAL);
      sim.run(1, null, NS);
      return { result: steals(ev)[0]?.result ?? null, n: steals(ev).length, integ: integ(sim) };
    });
    const rows = {};
    // (the jump's air push, block.airPush, carries the jumper at the handler: it reaches farther than the arms alone)
    for (const gap of [5.5, 6.5, 7.5, 9.5, 11.5]) rows[gap] = { ground: await one(false, gap), jump: await one(true, gap) };
    const never = Object.values(rows).every((r) => r.ground.result !== 'steal' || r.jump.result === 'steal');
    const ok = never && rows[5.5].ground.result === 'steal' && rows[6.5].ground.result === 'whiff' && rows[6.5].jump.result === 'steal'
      && rows[11.5].jump.result === 'whiff' && Object.values(rows).every((r) => r.ground.n === 1 && r.jump.n === 1 && r.ground.integ && r.jump.integ);
    return { ok, rows: Object.fromEntries(Object.entries(rows).map(([g, r]) => [g, `${r.ground.result}/${r.jump.result}`])) };
  },

  // §14.9 / §35 forcefield: an ability's block volume (LOCK's dome) blocks without a jump while it lasts, respects
  // PROT.BLOCK_ABILITY (not PROT.BLOCK), and is gone after `until`
  async abilityVolume() {
    const run = (prot, late = false) => withSim(setup(), async (sim) => {
      const ev = listen(sim), S = defender(sim, 'S', { x: 80, y: 91 }), L = defender(sim, 'L', { x: 84, y: 91 });
      sim.play.block.addVolume(L, (p) => ({ x: p.pos.x, y: p.pos.y, r: 4, z0: 0, z1: 14 }), { until: sim.play.now() + 0.5, source: 't.dome' });
      if (prot) sim.play.protect.open(S, prot, { dur: 5, source: 't.p' });
      if (late) sim.run(0.6, null, NS);
      shot(sim, S, { x: 80, y: 91, z: 8.5, vx: 20, vy: 0, vz: 10 });
      sim.run(0.5, null, NS);
      return blocks(ev).map((e) => `${e.source}:${e.ability}`);
    });
    const plain = await run(null), ordProt = await run(PROT.BLOCK), abProt = await run(PROT.BLOCK_ABILITY), expired = await run(null, true);
    const ok = plain[0] === 't.dome:true' && ordProt.length === 1 && abProt.length === 0 && expired.length === 0;
    return { ok, plain, ordProt, abProt, expired };
  },

  // a shooter with ordinary block protection (an ability shot's protected phase) is not blocked by a jump
  async protectedShot() {
    return withSim(setup(), async (sim) => {
      const ev = listen(sim), S = defender(sim, 'S', { x: 80, y: 91 }), C = defender(sim, 'C', { x: 82.5, y: 91 });
      sim.play.protect.open(S, PROT.BLOCK, { dur: 3, source: 't.p' });
      sim.play.input.press(C, ACT.JUMP);
      sim.run(0.3, null, NS);
      shot(sim, S, { x: 80, y: 91, z: 8.5, vx: 20, vy: 0, vz: 10 });
      sim.run(0.8, null, NS);
      return { ok: blocks(ev).length === 0 && integ(sim), blocks: blocks(ev).length };
    });
  },

  // §27 situation 6 through A6's rule: a pass is intercepted only by a defender whose reach volume (this jump) the
  // ball's path sweeps; standing in the lane does nothing
  async laneInterception() {
    const run = (jump) => withSim(setup(), async (sim) => {
      const p = sim.you, mate = sim.add({ name: 'M', x: 100, y: 71, brain: 'idle', ball: false });
      p.animeTeam = 1; mate.animeTeam = 1;
      const d = defender(sim, 'X', { x: 100, y: 82 });
      sim.play.input.setAim(p, { x: mate.pos.x, y: mate.pos.y });
      sim.run(0.05, () => { sim.play.input.setAim(p, { x: mate.pos.x, y: mate.pos.y }); }, NS);
      if (jump) { sim.play.input.press(d, ACT.JUMP); sim.run(0.25, () => { sim.play.input.setAim(p, { x: mate.pos.x, y: mate.pos.y }); }, NS); }
      sim.play.input.setAim(p, { x: mate.pos.x, y: mate.pos.y });
      const r = sim.play.input.press(p, ACT.PASS, { who: mate });
      sim.run(1.0, null, NS);
      return { pressed: r.ok || r.reason, holder: sim.play.holder()?.name, integ: integ(sim) };
    });
    const standing = await run(false), jumping = await run(true);
    const ok = standing.holder === 'M' && jumping.holder === 'X' && standing.integ && jumping.integ;
    return { ok, standing, jumping };
  },

  // running into a body at full speed (both sprinting head-on) floors nobody with contact softening on; the modifier
  // is on every play athlete and gone after dispose
  async contactSoftening() {
    const run = (soften) => withSim(setup(), async (sim) => {
      if (!soften) { DEV.on = true; override('contact.soften', false); }
      try {
        const a = sim.add({ name: 'A', x: 70, y: 60, brain: () => ({ dir: { x: 1, y: 0 }, sprint: true }), ball: false });
        const b = sim.add({ name: 'B', x: 90, y: 60, brain: () => ({ dir: { x: -1, y: 0 }, sprint: true }), ball: false });
        const c = sim.add({ name: 'C', x: 80, y: 66, brain: 'idle', ball: false });
        const d = sim.add({ name: 'Dd', x: 64, y: 66, brain: () => ({ dir: { x: 1, y: 0 }, sprint: true }), ball: false });
        let falls = 0;
        const was = new Map();
        sim.run(2.0, () => { for (const q of [a, b, c, d]) { if (q.down && !was.get(q)) falls++; was.set(q, q.down); } }, NS);
        const modded = [a, b, c, d, sim.you].every((q) => q.ath.mods.some((m) => m.id === CONTACT_MOD));
        return { falls, modded, sim };
      } finally { clearOverrides(); DEV.on = false; }
    });
    const on = await run(true), off = await run(false);
    const gone = !on.sim.you.ath.mods.some((m) => m.id === CONTACT_MOD);
    const ok = on.falls === 0 && on.modded && gone && !off.modded;
    return { ok, fallsSoftened: on.falls, fallsEngine: off.falls, modded: on.modded, removedOnDispose: gone };
  },

  // a legacy-AI 1v1 with the play layer: AIBrain swipes become steal presses, its jumps become jumps; 20 s with one
  // holder at a time, no errors, no stuck actions
  async aiGameSmoke() {
    return withSim(makeSim({ seed: 5, play: true }), async (sim) => {
      const ev = listen(sim);
      sim.run(20, null, NS);
      const st = [sim.you, sim.opp].map((q) => sim.play.steal.stats(q));
      const attempts = st.reduce((s, x) => s + x.attempts + x.jumps, 0);
      return { ok: integ(sim) && attempts > 0, attempts, steals: steals(ev).map((e) => e.result).join(','), blocks: blocks(ev).length, errors: errs(sim) };
    });
  },

  // the same scene twice: the same steals, ankles and blocks at the same times
  async deterministic() {
    const go = () => withSim(setup({ seed: 9 }), async (sim) => {
      const ev = listen(sim), p = sim.you;
      const a = defender(sim, 'A', at(p, p.facing + Math.PI / 2, 3.0)), b = defender(sim, 'B', at(p, p.facing + Math.PI, 3.5));
      sim.play.dribble.evade(p, { dir: 'left' });
      sim.play.input.press(a, ACT.STEAL);
      sim.run(0.6, null, NS);
      sim.play.input.press(b, ACT.STEAL);
      sim.run(2.5, null, NS);
      return ev.map((e) => `${e.type}:${e.who?.name}:${e.result ?? e.state ?? ''}:${r4(e.t)}`).join('|');
    });
    const x = await go(), y = await go();
    return { ok: x === y && x.length > 0, x };
  },
};
