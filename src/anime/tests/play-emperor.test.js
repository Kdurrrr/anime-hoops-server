// EMPEROR through the play layer (?play=1; directive 08 s.10, s.17 "Emperor"; docs/anime/emperor.md s.8):
//   node tools/anime-test.mjs play-emperor
// The chain on the universal evasive dribble / ankle break / shot, Ultimate Pass with its category and the Forced Shot
// / Ultimate Layup transactions (play.reserve), the Reach stance (play.block.addStance, capture), Nutmeg, the
// Defense sphere (an ability volume + the target's passes) and the paint steal, "Emperor." on A09's timeline scoring
// once, and Emperor Vision on the universal shot. Every test checks, every frame, one ball and at most one holder.
import { makeSim } from './harness.js';
import { DEV } from '../balance.js';
import { ACT, CAUSE, EV, PROT } from '../play/contracts.js';
import { SHOOT_EV } from '../play/shoot.js';
import '../styles/emperor/index.js';
import { LINK, SPHERE, VISION_TEAM, VISION_SELF, REACH_GUARD } from '../styles/emperor/index.js';
import { CHAIN, DRIVE, UPASS, FORCED, DEFENSE, VISION, FORCE } from '../styles/emperor/config.js';
import { threeLineDist } from '../styles/emperor/court.js';

const NO_STOP = { stopAtOver: false };
const r3 = (x) => (x == null ? x : Math.round(x * 1000) / 1000);
const withDev = async (fn) => { const was = DEV.on; DEV.on = true; try { return await fn(); } finally { DEV.on = was; } };
const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);

function guard(sim) {
  const G = { frames: 0, twoHolders: 0, balls: 0, bad: null };
  sim.hooks.frame.push(() => {
    if (!sim.play) return;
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
// you: EMPEROR, alone in practice with the play layer (with the ball unless ball: false)
async function withPractice({ seed = 5, zone = 'emperor.vision' } = {}, fn) {
  const sim = await makeSim({ seed, mode: 'practice', play: true, you: { style: 'emperor', zone, brain: () => ({ hold: true }) } });
  if (!sim.layer.play) sim.layer.play = sim.play;
  sim.you.animeTeam = 0;
  const G = guard(sim);
  try { return await fn({ sim, p: sim.you, L: sim.layer, h: sim.hoops[0], pl: sim.play, G }); } finally { sim.dispose(); }
}
// stand D ft straight out from the rim (lat across), facing it
function place(sim, p, D, lat = 0, { ball = true, face = null } = {}) {
  const h = sim.hoops[0], c = h.rimCenter(), x = c.x + h.dir * D, y = c.y + lat;
  const f = face ?? Math.atan2(c.y - y, c.x - x);
  sim.layer.engine.blink(p, x, y, { anywhere: true, stop: true, face: f });
  p.facing = p.bodyFacing = f; p.vel.x = 0; p.vel.y = 0;
  if (ball && !p.ball && !sim.world.athletes.some((a) => a.ball)) sim.play.ball.restart(p, {});
  return { x, y, f };
}
const faceAt = (p, q) => { p.facing = p.bodyFacing = Math.atan2(q.pos.y - p.pos.y, q.pos.x - p.pos.x); };
function listen(sim, types) {
  const got = [];
  const offs = types.map((ty) => sim.layer.bus.on(ty, (e) => got.push({ type: ty, t: r3(sim.world.time), ...e })));
  got.off = () => offs.forEach((o) => o());
  return got;
}
// another athlete (team 1 = theirs, 0 = yours), D ft out from the rim, facing `face` (default: the rim)
function other(sim, D, lat, { name = 'D', team = 1, face = null } = {}) {
  const h = sim.hoops[0], c = h.rimCenter(), x = c.x + h.dir * D, y = c.y + lat;
  const a = sim.add({ name, x, y, brain: 'idle' });
  a.animeTeam = team;
  const f = face ?? Math.atan2(c.y - y, c.x - x);
  sim.layer.engine.blink(a, x, y, { anywhere: true, stop: true, face: f });
  a.facing = a.bodyFacing = f;
  return a;
}
const cur = (L, p, s) => L.abilities.current(p, s);
const awaken = (L, p) => withDev(() => { L.dev.refill(p, 'awaken'); return L.activate(p, 'awaken'); });
const zoneOn = (L, p) => withDev(() => { L.dev.refill(p, 'zone'); return L.activate(p, 'zone'); });
const give = (sim, from, to) => sim.play.ball.transfer(from, to, 'test', { force: true, teammate: true });
const shoot = (sim, q) => { const c = sim.hoops[0].rimCenter(); return sim.play.shoot.begin(q, { aim: { x: c.x, y: c.y }, hold: true, dir: { x: 0, y: 0 } }); };

export const tests = {
  // ---------------------------------------------------------------- C: the chain
  // stage 1 = the universal evasive dribble (free) + the universal ankle break on the confronted defender; stage 2 the
  // feint and the drive with the ball palmed; stage 3 only near the 3-point line, the universal shot made certain.
  // Possession kept at every stage; the slot given back; 70 s at the chain's end.
  async chainThroughPlay() {
    const rows = [];
    for (const D of [30, 33, 36, 39]) {
      const r = await withPractice({ seed: 5 + D }, async ({ sim, p, L, pl, G }) => {
        place(sim, p, D, 0); const d = other(sim, D - 5.5, 0, { face: Math.atan2(p.pos.y - sim.hoops[0].y, p.pos.x - (sim.hoops[0].x + sim.hoops[0].dir * (D - 5.5))) });
        faceAt(d, p);
        sim.run(0.3, null, NO_STOP);
        const ev = listen(sim, ['ability:resolve', 'chain:end', EV.ANKLE, SHOOT_EV.RELEASE, EV.BALL_SCORE]);
        const c0 = pl.rec(p).charges;
        const a1 = L.activate(p, 'a1'); sim.run(1.0, null, NO_STOP);
        const s1 = { ok: a1.ok, ball: !!p.ball, ankle: ev.some((e) => e.type === EV.ANKLE && e.who === d && e.state === 'down'), charges: pl.rec(p).charges === c0, slot: cur(L, p, 'a1') };
        const a2 = L.activate(p, 'a1'); sim.run(1.6, null, NO_STOP);
        const res2 = ev.find((e) => e.type === 'ability:resolve' && e.ab.id === 'emperor.drive');
        const s2 = { ok: a2.ok, ball: !!p.ball, near: res2?.result?.near, slot: cur(L, p, 'a1'), free: !pl.actions.runs(p).some((x) => x.id.startsWith('ability:')) };
        let s3 = null;
        if (s2.slot === 'emperor.fade') {
          const a3 = L.activate(p, 'a1');
          sim.run(4, () => (ev.some((e) => e.type === EV.BALL_SCORE) ? true : undefined), NO_STOP);
          const rel = ev.find((e) => e.type === SHOOT_EV.RELEASE && e.who === p);
          s3 = { ok: a3.ok, odds: rel?.odds, scored: ev.some((e) => e.type === EV.BALL_SCORE) };
        }
        const end = ev.find((e) => e.type === 'chain:end');
        return { D, s1, s2, s3, end: end?.why, cd: r3(L.abilities.stateOf(p, L.abilityDef('emperor.dribble')).cd), G: G.ok() };
      });
      rows.push(r);
    }
    const ok = rows.every((r) => r.s1.ok && r.s1.ball && r.s1.ankle && r.s1.charges && r.s1.slot === 'emperor.drive' && r.s2.ok && r.s2.ball && r.s2.free && r.G
      && (r.s2.near ? r.s2.slot === 'emperor.fade' && r.s3?.ok && r.s3.odds === 1 && r.s3.scored && r.end === 'done' : r.s2.slot === 'emperor.dribble' && r.end === 'gate')
      && r.cd > CHAIN.cooldown - 6) && rows.some((r) => r.s3) && rows.some((r) => !r.s3);
    return { ok, rows };
  },

  // ---------------------------------------------------------------- Ultimate Pass -> Forced Shot
  // the pass flies with the resistOrdinaryIntercept category; the receiver gets 20 % Zone; Forced Shot reserves ONLY
  // that receiver and makes him shoot (aim-assisted: odds 1 facing the hoop); another team-mate never shoots
  async forcedShotReceiverOnly() {
    return withPractice({}, async ({ sim, p, L, pl, G }) => {
      place(sim, p, 30, -6);
      const mate = other(sim, 20, 8, { name: 'Mate', team: 0 }), other2 = other(sim, 22, -14, { name: 'Other', team: 0 });
      faceAt(p, mate);
      sim.run(0.3, null, NO_STOP);
      const ev = listen(sim, [EV.RESERVE_START, SHOOT_EV.RELEASE, EV.BALL_RELEASE, EV.BALL_SCORE]);
      const z0 = mate.anime?.meter?.zone ?? 0;
      const r = L.activate(p, 'a2', { dir: { x: mate.pos.x - p.pos.x, y: mate.pos.y - p.pos.y } });
      let cat = null;
      sim.run(2.5, () => { const F = pl.ball.flight(); if (F && !cat) cat = F.category; return mate.ball ? true : undefined; }, NO_STOP);
      sim.run(0.05, null, NO_STOP);
      const gain = r3((mate.anime?.meter?.zone ?? 0) - z0);
      const conv = { a1: cur(L, p, 'a1'), a2: cur(L, p, 'a2') };
      const f = L.activate(p, 'a1');
      sim.run(4, () => (ev.some((e) => e.type === SHOOT_EV.RELEASE) && ev.some((e) => e.type === EV.BALL_SCORE) ? true : undefined), NO_STOP);
      const rel = ev.find((e) => e.type === SHOOT_EV.RELEASE);
      const res = ev.find((e) => e.type === EV.RESERVE_START && e.kind === 'emperor.forcedShot');
      const ok = r.ok && cat === UPASS.category && Math.abs(gain - UPASS.zoneGain) < 0.02 && conv.a1 === 'emperor.forcedShot' && conv.a2 === 'emperor.ultimateLayup'
        && f.ok && res && res.participants.length === 2 && res.participants.includes(mate) && !res.participants.includes(other2)
        && rel?.who === mate && rel.odds === 1 && !ev.some((e) => e.type === SHOOT_EV.RELEASE && e.who === other2) && G.ok();
      return { ok, r: r.ok, cat, gain, conv, f: f.ok || f.reason, reserved: res?.participants?.map((q) => q.name), shooter: rel?.who?.name, odds: rel?.odds, scored: ev.some((e) => e.type === EV.BALL_SCORE), G: G.brief() };
    });
  },
  // a block of the Forced Shot (an ability volume: ordinary jumps are refused for it) stuns Emperor; not facing the
  // hoop, the shot flops (its odds 0)
  async forcedShotBlockedAndFlop() {
    const blocked = await withPractice({ seed: 8 }, async ({ sim, p, L, pl, G }) => {
      place(sim, p, 30, -6);
      const mate = other(sim, 18, 6, { name: 'Mate', team: 0 }), d = other(sim, 14, 5, { name: 'Wall' });
      faceAt(p, mate); faceAt(d, mate);
      sim.run(0.3, null, NO_STOP);
      L.activate(p, 'a2', { dir: { x: mate.pos.x - p.pos.x, y: mate.pos.y - p.pos.y } });
      sim.run(2.5, () => (mate.ball ? true : undefined), NO_STOP);
      sim.run(0.05, null, NO_STOP);
      const ev = listen(sim, [EV.BLOCK, 'emperor:forced']);
      let stunned = false;
      const off = sim.layer.bus.on('emperor:forced', (e) => { if (e.stage === 'blocked') sim.layer.engine.after(0.02, () => { stunned = L.status.noControl(p); }); });
      // a block volume (an ability's: LOCK's dome would be one) over the receiver's shot
      pl.block.addVolume(d, { x: mate.pos.x, y: mate.pos.y, r: 4, z0: 0, z1: 14 }, { ability: true, source: 'test.dome' });
      const f = L.activate(p, 'a1');
      sim.run(3, null, NO_STOP);
      return { f: f.ok || f.reason, block: ev.some((e) => e.type === EV.BLOCK && e.shooter === mate), punished: ev.some((e) => e.type === 'emperor:forced' && e.stage === 'blocked'), stunned, G: G.ok() };
    });
    const flop = await withPractice({ seed: 9 }, async ({ sim, p, L, pl, G }) => {
      place(sim, p, 30, -6);
      const mate = other(sim, 18, 6, { name: 'Mate', team: 0 });
      faceAt(p, mate);
      sim.run(0.3, null, NO_STOP);
      L.activate(p, 'a2', { dir: { x: mate.pos.x - p.pos.x, y: mate.pos.y - p.pos.y } });
      sim.run(2.5, () => (mate.ball ? true : undefined), NO_STOP);
      sim.run(0.05, null, NO_STOP);
      // turned away from the hoop (held there every substep: the catch turns a body to its aim)
      const away = mate.facing + Math.PI;
      sim.world.stages.unshift(() => { mate.facing = mate.bodyFacing = away; });
      const ev = listen(sim, [SHOOT_EV.RELEASE, 'emperor:forced']);
      const f = L.activate(p, 'a1');
      sim.run(3, null, NO_STOP);
      const rel = ev.find((e) => e.type === SHOOT_EV.RELEASE);
      return { f: f.ok || f.reason, facing: ev.find((e) => e.stage === 'shot')?.facing, odds: rel?.odds, G: G.ok() };
    });
    const ok = blocked.f === true && blocked.block && blocked.punished && blocked.stunned && blocked.G && flop.f === true && flop.facing === false && flop.odds === 0 && flop.G;
    return { ok, blocked, flop };
  },

  // ---------------------------------------------------------------- Ultimate Pass -> Ultimate Layup
  // the return pass is ONE reservation (Emperor + receiver + the ball), thrown by it with the protected category
  // (no interception of any kind), caught by Emperor, finished at once; the conversion is spent
  async ultimateLayupTransaction() {
    return withPractice({ seed: 6 }, async ({ sim, p, L, pl, G }) => {
      place(sim, p, 14, -5);
      const mate = other(sim, 24, 10, { name: 'Mate', team: 0 });
      faceAt(p, mate);
      sim.run(0.3, null, NO_STOP);
      L.activate(p, 'a2', { dir: { x: mate.pos.x - p.pos.x, y: mate.pos.y - p.pos.y } });
      sim.run(2.5, () => (mate.ball ? true : undefined), NO_STOP);
      sim.run(0.05, null, NO_STOP);
      const ev = listen(sim, [EV.RESERVE_START, EV.RESERVE_END, EV.BALL_RELEASE, EV.PASS_CATCH, EV.BALL_SCORE, 'ability:resolve']);
      const u = L.activate(p, 'a2');
      let cat = null;
      sim.run(6, () => { const F = pl.ball.flight(); if (F && !cat) cat = { category: F.category, byR: !!F.reservation, protect: [...F.protect] }; return ev.some((e) => e.type === EV.BALL_SCORE) ? true : undefined; }, NO_STOP);
      const R = ev.find((e) => e.type === EV.RESERVE_START && e.kind === 'emperor.ultimateLayup');
      const caught = ev.find((e) => e.type === EV.PASS_CATCH);
      const fin = ev.find((e) => e.type === EV.BALL_RELEASE && e.who === p);
      const ok = u.ok && R && R.ball && R.participants.includes(mate) && R.participants.includes(p) && cat?.category === 'protected' && cat.byR
        && cat.protect.includes(PROT.INTERCEPT_ABILITY) && caught?.who === p && !!fin && cur(L, p, 'a1') !== 'emperor.forcedShot' && G.ok();
      return { ok, u: u.ok || u.reason, R: R ? { ball: R.ball, who: R.participants.map((q) => q.name) } : null, cat, caught: caught?.who?.name, finish: fin?.kind, scored: ev.some((e) => e.type === EV.BALL_SCORE), G: G.brief() };
    });
  },

  // ---------------------------------------------------------------- V off ball: Reach (contextual), Nutmeg
  // without the ball V is the Reach; it catches (capture) the shot of the opponent it looks at, inside its range, and
  // unlocks Nutmeg; ineligible shots are not caught: looking away, out of range, or a team-mate's. No catch, no Nutmeg.
  async reachEligibility() {
    const run = async (kind) => withPractice({ seed: 11 }, async ({ sim, p, L, pl, G }) => {
      place(sim, p, 18, 0, { ball: false });
      const q = other(sim, kind === 'far' ? 30 : 22, 1, { name: 'Shooter', team: kind === 'mate' ? 0 : 1 });
      sim.play.ball.restart(q, {});
      faceAt(p, q); if (kind === 'away') p.facing = p.bodyFacing = p.facing + Math.PI;
      sim.run(0.2, null, NO_STOP);
      const ev = listen(sim, [EV.BLOCK, 'emperor:reach']);
      const id = cur(L, p, 'a2'), r = L.activate(p, 'a2');
      sim.run(0.3, null, NO_STOP);
      const guardOn = L.status.has(p, REACH_GUARD);
      const s = shoot(sim, q);
      sim.run(2.2, () => (p.ball ? true : undefined), NO_STOP);
      sim.run(0.05, null, NO_STOP);
      return { kind, id, r: r.ok || r.reason, guardOn, shot: !!(s.ok || s.buffered), caught: !!p.ball, block: ev.some((e) => e.type === EV.BLOCK && e.who === p), next: cur(L, p, 'a2'), G: G.ok() };
    });
    const rows = [await run('look'), await run('away'), await run('far'), await run('mate')];
    const [yes, ...no] = rows;
    const ok = yes.id === 'emperor.reach' && yes.r === true && yes.guardOn && yes.shot && yes.caught && yes.next === 'emperor.nutmeg'
      && no.every((x) => x.r === true && x.shot && !x.caught && !x.block && x.next !== 'emperor.nutmeg') && rows.every((x) => x.G);
    return { ok, rows };
  },
  // the stance's i-frames: an ability ankle break and a stun don't land during it
  async reachIframes() {
    return withPractice({ seed: 12 }, async ({ sim, p, L, pl, G }) => {
      place(sim, p, 18, 0, { ball: false });
      const q = other(sim, 22, 1, { name: 'Q' });
      sim.play.ball.restart(q, {});
      sim.run(0.2, null, NO_STOP);
      L.activate(p, 'a2'); sim.run(0.3, null, NO_STOP);
      const a = pl.ankle.trigger(p, q, { cause: CAUSE.ABILITY_ANKLE });
      const s = L.engine.stun(p, 1, { by: q, source: 'test' });
      return { ok: !a.ok && !s && !p.down && G.ok(), ankle: a.ok || a.reason, stun: !!s };
    });
  },
  // Nutmeg: after the catch, through the defender in front and past him, the ball kept
  async nutmegAfterCatch() {
    return withPractice({ seed: 11 }, async ({ sim, p, L, pl, G }) => {
      place(sim, p, 18, 0, { ball: false });
      const q = other(sim, 22, 1, { name: 'Shooter' });
      sim.play.ball.restart(q, {});
      faceAt(p, q);
      sim.run(0.2, null, NO_STOP);
      L.activate(p, 'a2'); sim.run(0.3, null, NO_STOP);
      shoot(sim, q);
      sim.run(2.2, () => (p.ball ? true : undefined), NO_STOP);
      sim.run(0.3, null, NO_STOP);
      faceAt(p, q);
      const before = dist(p.pos, q.pos), a = { x: p.pos.x, y: p.pos.y }, side = Math.sign((q.pos.x - p.pos.x));
      const n = L.activate(p, 'a2');
      sim.run(0.8, null, NO_STOP);
      const past = Math.sign(p.pos.x - q.pos.x) === side;
      return { ok: n.ok && !!p.ball && past && G.ok(), n: n.ok || n.reason, before: r3(before), moved: r3(dist(a, p.pos)), past, ball: !!p.ball, G: G.brief() };
    });
  },

  // ---------------------------------------------------------------- B off ball: Emperor's Defense
  // the sphere: the target's shot inside its area dies (a loose ball); the same target shooting from outside it, or
  // another opponent shooting inside it, is left alone
  async defenseSphereArea() {
    const run = async (kind) => withPractice({ seed: 13 }, async ({ sim, p, L, pl, G }) => {
      place(sim, p, 30, -4);
      const q = other(sim, 20, 2, { name: 'Target' }), q2 = other(sim, 24, 6, { name: 'Other' });
      sim.run(0.2, null, NO_STOP);
      const a = await awaken(L, p);
      sim.run(0.1, null, NO_STOP);
      give(sim, p, q);
      sim.run(0.2, null, NO_STOP);
      const ev = listen(sim, [EV.BLOCK, 'emperor:defense', EV.LOOSE]);
      const id = cur(L, p, 'a3'), r = L.activate(p, 'a3');
      sim.run(0.3, null, NO_STOP);
      const sp = ev.find((e) => e.stage === 'sphere')?.sphere;
      if (kind === 'outside') { sim.layer.engine.blink(q, q.pos.x + sim.hoops[0].dir * (-DEFENSE.radius - 4), q.pos.y, { anywhere: true, stop: true }); }
      if (kind === 'other') { give(sim, q, q2); sim.run(0.2, null, NO_STOP); }
      const shooter = kind === 'other' ? q2 : q;
      sim.run(0.1, null, NO_STOP);
      shoot(sim, shooter);
      sim.run(2, null, NO_STOP);
      return { kind, a: a.ok, id, r: r.ok || r.reason, sphere: !!sp, inside: sp ? r3(dist(shooter.pos, sp)) : null, stopped: ev.some((e) => e.type === EV.BLOCK && e.who === p), debuff: L.status.has(q, SPHERE) || kind !== 'inside', G: G.ok() };
    });
    const rows = [await run('inside'), await run('outside'), await run('other')];
    const ok = rows.every((x) => x.a && x.id === 'emperor.defense' && x.r === true && x.sphere && x.G) && rows[0].stopped && !rows[1].stopped && !rows[2].stopped;
    return { ok, rows };
  },
  // the target's pass through the sphere dies too
  async defenseSpherePass() {
    return withPractice({ seed: 14 }, async ({ sim, p, L, pl, G }) => {
      place(sim, p, 30, -4);
      const q = other(sim, 20, 2, { name: 'Target' }), q2 = other(sim, 30, 14, { name: 'Mate' });
      sim.run(0.2, null, NO_STOP);
      await awaken(L, p); sim.run(0.1, null, NO_STOP);
      give(sim, p, q); sim.run(0.2, null, NO_STOP);
      const ev = listen(sim, ['emperor:defense', EV.PASS_CATCH]);
      L.activate(p, 'a3'); sim.run(0.3, null, NO_STOP);
      const t = pl.pass.throw(q, { to: q2 });
      sim.run(1.5, null, NO_STOP);
      const stop = ev.find((e) => e.type === 'emperor:defense' && e.stage === 'stop' && e.what === 'pass');
      return { ok: !!t.ok && !!stop && !ev.some((e) => e.type === EV.PASS_CATCH && e.who === q2) && G.ok(), thrown: t.ok || t.reason, stopped: !!stop, caught: ev.some((e) => e.type === EV.PASS_CATCH) };
    });
  },
  // the paint variant: an opposing driver with the ball in Emperor's paint -> the ball is Emperor's (guaranteed, even
  // through the driver's dribble frames), the driver stopped, Nutmeg on V
  async defensePaintSteal() {
    return withPractice({ seed: 15 }, async ({ sim, p, L, pl, G }) => {
      place(sim, p, 4, 3);
      const q = other(sim, 9, 0, { name: 'Driver' });
      sim.run(0.2, null, NO_STOP);
      await awaken(L, p); sim.run(0.1, null, NO_STOP);
      give(sim, p, q); sim.run(0.2, null, NO_STOP);
      pl.protect.open(q, PROT.STEAL_ABILITY, { dur: 2, kind: 'dribbleFrames', source: 'test' });
      const ev = listen(sim, ['emperor:defense']);
      const r = L.activate(p, 'a3');
      sim.run(0.4, null, NO_STOP);
      const st = ev.find((e) => e.stage === 'steal');
      return { ok: r.ok && !!st && !!p.ball && !q.ball && L.status.noControl(q) && cur(L, p, 'a2') === 'emperor.nutmeg' && G.ok(), r: r.ok || r.reason, steal: !!st, ball: !!p.ball, stopped: L.status.noControl(q), a2: cur(L, p, 'a2'), G: G.brief() };
    });
  },

  // ---------------------------------------------------------------- B with the ball: "Emperor."
  // past up to three defenders on A09's timeline, the scoop released once and scored once (counted from the start
  // spot), the use spent; with one defender the sequence shortens; nobody left in front: the official toast
  async ultimateScoresOnce() {
    const run = async (n) => withPractice({ seed: 16 + n }, async ({ sim, p, L, pl, G }) => {
      place(sim, p, 26, 0);
      const ds = [];
      for (let i = 0; i < n; i++) ds.push(other(sim, 20 - i * 5, i % 2 ? 3 : -3, { name: `D${i}`, face: 0 }));
      for (const d of ds) faceAt(d, p);
      sim.run(0.2, null, NO_STOP);
      const a = await awaken(L, p);
      sim.run(0.1, null, NO_STOP);
      const ev = listen(sim, [EV.BALL_RELEASE, EV.BALL_SCORE, 'ability:resolve', EV.ANKLE]);
      const r = L.activate(p, 'a3');
      sim.run(10, () => (ev.some((e) => e.type === 'ability:resolve' && e.ab.id === 'emperor.emperor') && ev.some((e) => e.type === EV.BALL_SCORE) ? true : undefined), NO_STOP);
      sim.run(1, null, NO_STOP);
      const res = ev.find((e) => e.type === 'ability:resolve' && e.ab.id === 'emperor.emperor');
      const rel = ev.filter((e) => e.type === EV.BALL_RELEASE && e.who === p);
      const sc = ev.filter((e) => e.type === EV.BALL_SCORE);
      const st = L.abilities.stateOf(p, L.abilityDef('emperor.emperor'));
      return { n, a: a.ok, r: r.ok || r.reason, res: res?.ok, beaten: res?.result?.beaten, releases: rel.length, scores: sc.length, pts: sc[0]?.pts, uses: st.uses, reserves: pl.reserve.list().length, G: G.ok() };
    });
    const three = await run(3), one = await run(1);
    const none = await withPractice({ seed: 20 }, async ({ sim, p, L }) => { place(sim, p, 26, 0); sim.run(0.2, null, NO_STOP); await awaken(L, p); sim.run(0.1, null, NO_STOP); const r = L.activate(p, 'a3'); return r.reason; });
    const okRun = (x) => x.a && x.r === true && x.res && x.releases === 1 && x.scores === 1 && x.uses === 0 && x.reserves === 0 && x.G && x.beaten.length === x.n;
    const ok = okRun(three) && okRun(one) && three.pts === 3 && none === 'Someone must be infront of you!';
    return { ok, three, one, none };
  },

  // ---------------------------------------------------------------- the Awakening needs the ball
  async awakeningNeedsBall() {
    return withPractice({}, async ({ sim, p, L }) => {
      place(sim, p, 26, 0, { ball: false });
      const q = other(sim, 20, 0, { name: 'Q' });
      if (p.ball) give(sim, p, q);
      sim.run(0.1, null, NO_STOP);
      const r = await awaken(L, p);
      return { ok: r.ok === false && r.reason === 'Must have ball to awaken!', r: r.reason };
    });
  },

  // ---------------------------------------------------------------- the Zone: Emperor Vision
  // one roll per eligible shot (an opponent's ordinary shot inside the radius): a forced miss makes its odds 0; a
  // second shot is a new roll; a shot outside the radius and a team-mate's are not rolled
  async visionOncePerShot() {
    return withPractice({ seed: 17 }, async ({ sim, p, L, pl, G }) => {
      place(sim, p, 16, 6, { ball: false });
      const q = other(sim, 20, 0, { name: 'Shooter' }), far = other(sim, 40, -10, { name: 'Far' }), mate = other(sim, 22, -8, { name: 'Mate', team: 0 });
      sim.play.ball.restart(q, {});
      sim.run(0.2, null, NO_STOP);
      const z = await zoneOn(L, p);
      const ev = listen(sim, ['emperor:vision', SHOOT_EV.RELEASE]);
      await withDev(() => L.dev.force(p, FORCE.vision, 0));
      const shotOf = async (who) => {
        const n0 = ev.length;
        if (!who.ball) { const h = sim.world.athletes.find((a) => a.ball); if (h) give(sim, h, who); else { sim.play.ball.restart(who, {}); } }
        sim.run(0.3, null, NO_STOP);
        shoot(sim, who);
        sim.run(2.6, null, NO_STOP);
        const mine = ev.slice(n0);
        const rel = mine.find((e) => e.type === SHOOT_EV.RELEASE && e.who === who);
        // the ball back for the next shooter
        for (const b of [...sim.balls]) if (!b.heldBy) sim.balls.splice(sim.balls.indexOf(b), 1);
        return { rolls: mine.filter((e) => e.type === 'emperor:vision' && e.stage === 'roll').length, miss: mine.find((e) => e.stage === 'roll')?.miss ?? null, odds: rel?.odds ?? null };
      };
      const s1 = await shotOf(q);
      await withDev(() => L.dev.force(p, FORCE.vision, 0.99));
      const s2 = await shotOf(q);
      const s3 = await shotOf(far);
      const s4 = await shotOf(mate);
      const ok = z.ok && s1.rolls === 1 && s1.miss === true && s1.odds === 0 && s2.rolls === 1 && s2.miss === false && s2.odds > 0 && s3.rolls === 0 && s4.rolls === 0;
      return { ok, z: z.ok, s1, s2, s3, s4, flop: L.status.has(q, 'emperor.flop') };
    });
  },
  // the team modifiers (dribble speed on Emperor and his team-mates, +1 dribble and ankle immunity on Emperor) are on
  // for the Zone and gone with it; ankle immunity: ability and failed-steal ankle breaks refused, a stun still lands
  async visionTeamAndImmunity() {
    return withPractice({ seed: 18 }, async ({ sim, p, L, pl, G }) => {
      place(sim, p, 26, 0);
      const mate = other(sim, 30, 10, { name: 'Mate', team: 0 }), opp = other(sim, 22, 0, { name: 'Opp' });
      sim.run(0.2, null, NO_STOP);
      const ch0 = pl.P('dribble.charges', p), run0 = pl.P('move.ballRun', mate);
      const z = await zoneOn(L, p);
      sim.run(0.1, null, NO_STOP);
      const on = { team: L.status.has(p, VISION_TEAM) && L.status.has(mate, VISION_TEAM) && !L.status.has(opp, VISION_TEAM), self: L.status.has(p, VISION_SELF),
        charges: pl.P('dribble.charges', p) - ch0, run: r3(pl.P('move.ballRun', mate) / run0) };
      const ab = pl.ankle.trigger(p, opp, { cause: CAUSE.ABILITY_ANKLE });
      const fs = pl.ankle.trigger(p, opp, { cause: CAUSE.FAILED_STEAL_ANKLE });
      const st = L.engine.stun(p, 0.3, { by: opp, source: 'test' });
      sim.run(VISION.dur + 0.5, null, NO_STOP);
      const off = { team: L.status.has(p, VISION_TEAM) || L.status.has(mate, VISION_TEAM), self: L.status.has(p, VISION_SELF), charges: pl.P('dribble.charges', p) - ch0, run: r3(pl.P('move.ballRun', mate) / run0) };
      const ab2 = pl.ankle.trigger(p, opp, { cause: CAUSE.ABILITY_ANKLE });
      const ok = z.ok && on.team && on.self && on.charges === VISION.extraDribble && Math.abs(on.run - VISION.teamDribbleSpeed) < 0.01 && !ab.ok && !fs.ok && !!st
        && !off.team && !off.self && off.charges === 0 && off.run === 1 && ab2.ok && G.ok();
      return { ok, z: z.ok, on, off, ankle: ab.ok || ab.reason, failedSteal: fs.ok || fs.reason, stun: !!st, after: ab2.ok || ab2.reason };
    });
  },
};
