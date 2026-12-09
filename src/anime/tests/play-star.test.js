// STAR on the play layer (directive 10 s.7, s.20 STAR rows; docs/anime/star.md): Sky Leap (a real elevation, an
// aerial catch inside the sim's reach, a miss that grants nothing, a protected ball refused), Super Dunk (scores once,
// 2), Sprint (empty space; the contact steal; a protected dribble ankle-breaks Star), Drive (defender / no-defender
// variants, the auto-dunk only in range), Meteor Strike (one ball, real backboard contact, one score), Self-Oop (the
// range checks, 2 points), Star Drive -> Star Pass (the link, the forced return, an interception cancels and keeps it,
// the 5-use limit survives a cooldown reset and a takeover), the Phantom x Star reaction (Star's finisher, both moves
// spent), Animalistic (the measured jump apex and block window), the freedom cases, a determinism hash and the no-leak
// checks (Awakening end, Zone end, a leave / disconnect, the match end). Every sim test watches the ball's integrity.
import { makeSim } from './harness.js';
import { ACT, EV, PASS_CAT, PROT, PROT_KIND } from '../play/contracts.js';
import { SHOOT_EV } from '../play/shoot.js';
import { P } from '../parity/index.js';
import { SKY, SUPER, METEOR, SELFOOP, STARDRIVE, STARPASS, ANIMAL } from '../styles/star/config.js';

const STAR = await import('../styles/star/index.js');
await import('../styles/phantom/index.js');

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
// a practice court with the play layer: you (STAR unless style says otherwise, team 0) and the listed athletes, in feet
// from the hoop you attack: { d (out from the baseline), s (sideways) }
async function court({ seed = 7, ball = false, at = { d: 25, s: 0 }, others = [], style = 'star' } = {}, fn) {
  const sim = await makeSim({ seed, mode: 'practice', play: true, you: { style, ball, brain: 'idle' } });
  try {
    const p = sim.you; p.animeTeam = 0;
    const L = sim.layer, E = L.engine, h = E.attackHoop(p), pl = sim.play;
    const pos = (o) => ({ x: h.x + h.dir * o.d, y: h.y + (o.s || 0) });
    const out = { sim, p, L, E, h, pl, pos };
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
    out.awaken = () => { L.meters.add(p, 'awaken', 1); return L.activate(p, 'awaken'); };
    out.starStatuses = (q = p) => (q.anime?.statuses || []).filter((s) => String(s.id).startsWith('star.') || String(s.source || '').startsWith('star.')).map((s) => s.id);
    return await fn(out);
  } finally { sim.dispose(); }
}
const sprintCd = (L, q) => L.abilities.stateOf(q, L.abilityDef('star.sprint')).cd;
const stages = (ev, type) => ev.filter((e) => e.type === type).map((e) => e.stage);
const scoredBy = (ev, who) => ev.filter((e) => e.type === SHOOT_EV.SCORED && e.who === who);

export const tests = {
  // ---------------------------------------------------------------- C off ball: SKY LEAP
  // a high loose ball lobbed over from 12 ft: Star crouches (0.6 s), launches (the real vertical simulation: p.z) and
  // catches it in the air inside his volume (the ball ~12 ft up); the apex matches the sim's G T^2 / 8 for SKY.airTime
  async skyLeapCatches() {
    return court({ at: { d: 20, s: 0 }, others: [{ name: 'M', d: 20, s: 12, ball: true }] }, async (o) => {
      const { sim, p, L, pl, M, G } = o;
      const ev = listen(sim, ['star:skyLeap']);
      const t = pl.ball.loose(M, { by: M, why: 'deflect', vel: { vx: 0, vy: 9.2 * Math.sign(p.pos.y - M.pos.y), vz: 27 } });
      const r = L.activate(p, 'a1');
      let maxZ = 0, zCatch = null;
      sim.run(2.4, () => { maxZ = Math.max(maxZ, p.z || 0); if (p.ball && zCatch == null) zCatch = p.z || 0; }, NO_STOP);
      ev.off();
      const apexWant = STAR.skyApex(p), st = stages(ev, 'star:skyLeap');
      const ok = t.ok && r.ok && st.includes('windup') && st.includes('launch') && st.includes('catch') && st.includes('land') && !st.includes('miss')
        && o.holder() === 'You' && zCatch > 2 && ev.find((e) => e.stage === 'catch')?.at.z > 10 && maxZ > 6 && Math.abs(maxZ - apexWant) < 0.6 && G.ok();
      return { ok, toss: t.ok, r: r.ok, stages: st, maxZ: r3(maxZ), apexWant: r3(apexWant), zCatch: r3(zCatch), ballZ: r3(ev.find((e) => e.stage === 'catch')?.at.z), holder: o.holder(), guard: G.brief() };
    });
  },
  // no guaranteed catch: a ball tossed far above his reach is not caught (a miss, nothing granted); a leap with nothing
  // around whiffs cleanly (freedom: no target needed, the cooldown is spent)
  async skyLeapMisses() {
    const high = await court({ at: { d: 20, s: 0 }, others: [{ name: 'M', d: 20, s: 12, ball: true }] }, async (o) => {
      const { sim, p, L, pl, M, G } = o;
      const ev = listen(sim, ['star:skyLeap']);
      pl.ball.loose(M, { by: M, why: 'deflect', vel: { vx: 0, vy: 6 * Math.sign(p.pos.y - M.pos.y), vz: 44 } });
      const r = L.activate(p, 'a1');
      let held = false;
      sim.run(2.2, () => { if (p.ball) held = true; }, NO_STOP);
      ev.off();
      return { r: r.ok, stages: stages(ev, 'star:skyLeap'), held, g: G.ok() };
    });
    const empty = await court({ at: { d: 30, s: 5 } }, async (o) => {
      const { sim, p, L } = o;
      const ev = listen(sim, ['star:skyLeap', 'ability:end']);
      const r = L.activate(p, 'a1');
      let maxZ = 0;
      sim.run(2.4, () => { maxZ = Math.max(maxZ, p.z || 0); }, NO_STOP);
      ev.off();
      return { r: r.ok, stages: stages(ev, 'star:skyLeap'), maxZ: r3(maxZ), cd: r3(L.state(p).slots.a1.cd), grounded: !!p.grounded, ball: !!p.ball, ended: ev.some((e) => e.type === 'ability:end' && e.ab?.id === 'star.skyLeap') };
    });
    const ok = high.r && high.stages.includes('miss') && !high.held && high.g
      && empty.r && empty.stages.includes('miss') && empty.maxZ > 6 && empty.cd > 50 && empty.grounded && !empty.ball && empty.ended;
    return { ok, high, empty };
  },
  // a protected pass flying through his volume is refused (the volume closes for it): the receiver gets it
  async skyLeapProtectedPass() {
    return court({ at: { d: 20, s: 0 }, others: [{ name: 'M', d: 20, s: -14, ball: true, team: 1 }, { name: 'R', d: 20, s: 14, team: 1 }] }, async (o) => {
      const { sim, p, L, pl, M, R, G } = o;
      const ev = listen(sim, ['star:skyLeap']);
      const r = L.activate(p, 'a1');
      sim.run(0.75, null, NO_STOP);
      const t = pl.pass.throw(M, { to: R, category: PASS_CAT.PROTECTED, named: true });
      sim.run(1.6, null, NO_STOP);
      ev.off();
      const ok = r.ok && t.ok && o.holder() === 'R' && !p.ball && G.ok();
      return { ok, r: r.ok, t: t.ok || t.reason, holder: o.holder(), stages: stages(ev, 'star:skyLeap'), guard: G.brief() };
    });
  },

  // ---------------------------------------------------------------- C on ball: SUPER DUNK
  async superDunkScoresOnce() {
    const two = await court({ ball: true, at: { d: 12, s: 3 } }, async (o) => {
      const { sim, p, L, G } = o;
      const ev = listen(sim, ['star:superDunk', SHOOT_EV.SCORED, 'play:dunk.impact', EV.ACT_START]);
      const r = L.activate(p, 'a1');
      sim.run(3, null, NO_STOP);
      ev.off();
      const sc = scoredBy(ev, p), imp = ev.filter((e) => e.type === 'play:dunk.impact');
      return { r: r.ok || r.reason, stages: stages(ev, 'star:superDunk'), scored: sc.length, pts: sc[0]?.pts ?? null, impacts: imp.length, src: imp[0]?.source ?? null, dunk: ev.some((e) => e.type === EV.ACT_START && e.who === p && e.act === ACT.DUNK), g: G.ok() };
    });
    const far = await court({ ball: true, at: { d: 27, s: 0 } }, async (o) => {
      const { L, p } = o;
      const r = L.activate(p, 'a1');
      return { r: r.ok, reason: r.reason, cd: L.state(p).slots.a1.cd, ball: !!p.ball };
    });
    const ok = two.r === true && two.scored === 1 && two.pts === 2 && two.impacts === 1 && two.dunk && two.stages.includes('takeoff') && two.stages.includes('score') && two.g
      && !far.r && far.reason === SUPER.toast && far.cd === 0 && far.ball;
    return { ok, two, far };
  },

  // ---------------------------------------------------------------- V off ball: SPRINT
  async sprintEmptySpace() {
    return court({ at: { d: 40, s: 0 } }, async (o) => {
      const { sim, p, L } = o;
      const base = P('move.run', p);
      const r = L.activate(p, 'a2');
      sim.run(0.3, null, NO_STOP);
      const during = P('move.run', p);
      sim.run(3.2, null, NO_STOP);
      const after = P('move.run', p);
      const ok = r.ok && Math.abs(during / base - 1.5) < 1e-6 && after === base && o.starStatuses().length === 0;
      return { ok, r: r.ok, base, during, after, left: o.starStatuses() };
    });
  },
  // contact with a handler who is not dribbling: the steal; with his dribble frames up (a protected dribble): Star is
  // ankle-broken and the handler keeps it
  async sprintStealAndCounter() {
    const go = (protect) => court({ at: { d: 20, s: 0 }, others: [{ name: 'O', d: 20, s: 4, team: 1, ball: true }] }, async (o) => {
      const { sim, p, L, pl, O, G } = o;
      if (protect) pl.protect.open(O, PROT.STEAL_ABILITY, { dur: 3, kind: PROT_KIND.DRIBBLE, source: 'test' });
      const ev = listen(sim, ['star:sprint', EV.ANKLE]);
      const r = L.activate(p, 'a2');
      sim.run(0.1, null, NO_STOP);
      place(sim, p, O.pos.x, O.pos.y - 2, Math.PI / 2);
      sim.run(0.5, null, NO_STOP);
      ev.off();
      return { r: r.ok, stages: stages(ev, 'star:sprint'), holder: o.holder(), ankle: ev.some((e) => e.type === EV.ANKLE), running: L.abilities.running(p).some((x) => x.ab.id === 'star.sprint'), g: G.ok() };
    });
    const steal = await go(false), counter = await go(true);
    const ok = steal.r && steal.stages.includes('steal') && steal.holder === 'You' && !steal.running && steal.g
      && counter.r && counter.stages.includes('ankle') && counter.holder === 'O' && counter.ankle && !counter.running && counter.g;
    return { ok, steal, counter };
  },

  // ---------------------------------------------------------------- V on ball: DRIVE
  async driveVariants() {
    const def = await court({ ball: true, at: { d: 30, s: 0 }, others: [{ name: 'D', d: 25, s: 0, team: 1 }] }, async (o) => {
      const { sim, p, L, h, D, E, G } = o;
      const ev = listen(sim, ['star:drive']);
      const r = L.activate(p, 'a2');
      sim.run(1.6, null, NO_STOP);
      ev.off();
      const cross = ev.find((e) => e.stage === 'cross');
      return { r: r.ok || r.reason, variant: cross?.variant, stages: stages(ev, 'star:drive'), past: D2(p.pos, h) < D2(D.pos, h), holder: o.holder(), inCourt: E.inCourt(p.pos.x, p.pos.y), g: G.ok() };
    });
    const open = await court({ ball: true, at: { d: 34, s: 0 } }, async (o) => {
      const { sim, p, L, h, G } = o;
      const ev = listen(sim, ['star:drive', EV.ACT_START]);
      const d0 = D2(p.pos, h), r = L.activate(p, 'a2');
      sim.run(2.6, null, NO_STOP);
      ev.off();
      return { r: r.ok || r.reason, variant: ev.find((e) => e.stage === 'cross')?.variant, stages: stages(ev, 'star:drive'), gain: r3(d0 - D2(p.pos, h)), dunk: ev.some((e) => e.type === EV.ACT_START && e.act === ACT.DUNK), holder: o.holder(), g: G.ok() };
    });
    const close = await court({ ball: true, at: { d: 22, s: 2 } }, async (o) => {
      const { sim, p, L, G } = o;
      const ev = listen(sim, ['star:drive', EV.ACT_START, SHOOT_EV.SCORED]);
      const r = L.activate(p, 'a2');
      sim.run(3.5, null, NO_STOP);
      ev.off();
      return { r: r.ok || r.reason, stages: stages(ev, 'star:drive'), dunk: ev.some((e) => e.type === EV.ACT_START && e.who === p && e.act === ACT.DUNK), scored: scoredBy(ev, p).length, g: G.ok() };
    });
    // the sideline: a drive started against it ends inside the court (never forced into invalid geometry)
    const edge = await court({ ball: true, at: { d: 30, s: 23 } }, async (o) => {
      const { sim, p, L, E, G } = o;
      const r = L.activate(p, 'a2', { dir: { x: 0, y: 1 } });
      sim.run(2.5, null, NO_STOP);
      return { r: r.ok || r.reason, inCourt: E.inCourt(p.pos.x, p.pos.y), g: G.ok() };
    });
    const ok = def.r === true && def.variant === 'defender' && def.stages.includes('bypass') && def.past && def.holder === 'You' && def.inCourt && def.g
      && open.r === true && open.variant === 'open' && open.stages.includes('spin') && open.gain > 8 && !open.dunk && open.holder === 'You' && open.g
      && close.r === true && close.dunk && close.stages.includes('dunk') && close.g
      && (edge.r !== true || edge.inCourt) && edge.g;
    return { ok, def, open, close, edge };
  },

  // ---------------------------------------------------------------- Awakening: METEOR STRIKE
  // one ball the whole way (the guard: never two balls or holders), a real board contact (the ball's run at the glass
  // turns back off its face), the airborne catch, one score of 2; the use is spent
  async meteorStrike() {
    return court({ ball: true, at: { d: 12, s: 3 } }, async (o) => {
      const { sim, p, L, pl, G } = o;
      const aw = o.awaken();
      sim.run(0.1, null, NO_STOP);
      const tok = pl.reserve.ball.token().id;
      const ev = listen(sim, ['star:meteor', SHOOT_EV.SCORED, 'play:dunk.impact']);
      const r = L.activate(p, 'a1');
      let maxZ = 0, zCatch = null;
      sim.run(4, () => { maxZ = Math.max(maxZ, p.z || 0); if (p.ball && zCatch == null && (p.z || 0) > 0.5) zCatch = p.z; }, NO_STOP);
      ev.off();
      const st = stages(ev, 'star:meteor'), sc = scoredBy(ev, p), board = ev.find((e) => e.stage === 'board'), imp = ev.find((e) => e.type === 'play:dunk.impact');
      const ok = aw.ok && r.ok && ['throw', 'board', 'leap', 'catch', 'dunk', 'score'].every((s) => st.includes(s)) && st.indexOf('board') < st.indexOf('catch')
        && sc.length === 1 && sc[0].pts === 2 && maxZ > 3 && zCatch > 2 && tok === pl.reserve.ball.token().id && L.abilities.usesLeft(p, 'star.meteor') === 0 && G.ok();
      return { ok, aw: aw.ok, r: r.ok || r.reason, stages: st, board: board && { z: r3(board.at.z) }, scored: sc.length, pts: sc[0]?.pts, maxZ: r3(maxZ), zCatch: r3(zCatch), impact: imp ? { tier: imp.tier, source: imp.source } : null, usesLeft: L.abilities.usesLeft(p, 'star.meteor'), guard: G.brief() };
    });
  },
  // the 2-point area only: from beyond the arc it refuses (the toast), nothing spent
  async meteorAreaCheck() {
    return court({ ball: true, at: { d: 27, s: 0 } }, async (o) => {
      const { sim, p, L } = o;
      o.awaken(); sim.run(0.1, null, NO_STOP);
      const r = L.activate(p, 'a1');
      const ok = !r.ok && r.reason === METEOR.toast && L.abilities.usesLeft(p, 'star.meteor') === 1 && !!p.ball;
      return { ok, r: r.reason, usesLeft: L.abilities.usesLeft(p, 'star.meteor') };
    });
  },

  // ---------------------------------------------------------------- Awakening: SELF-OOP
  // the user (2026-12-07): "star always misses on ultimate specials". From a wide angle the throw's prediction put Star
  // several feet off the real rebound; a long Self-Oop came off the glass too low for the full leap and was caught on
  // the floor, where the dunk was refused. Now he re-aims at the real bounce and meets the ball where he can reach it.
  async boardMovesFromAnywhere() {
    const one = (slot, d, s) => court({ ball: true, at: { d, s } }, async (o) => {
      const { sim, p, L, G } = o;
      o.awaken(); sim.run(0.1, null, NO_STOP);
      const type = slot === 'a1' ? 'star:meteor' : 'star:selfOop';
      const ev = listen(sim, [type, SHOOT_EV.SCORED]);
      const r = L.activate(p, slot);
      sim.run(4.5, null, NO_STOP);
      ev.off();
      return { at: `${slot} ${d},${s}`, r: r.ok || r.reason, stages: stages(ev, type).join('>'), scored: scoredBy(ev, p).length, g: G.ok() };
    });
    const rows = [await one('a1', 13, 14), await one('a1', 7, -14), await one('a1', 19, -8), await one('a3', 30, 0), await one('a3', 24, -10), await one('a3', 32, 3)];
    return { ok: rows.every((x) => x.r === true && x.scored === 1 && x.g), rows };
  },
  async selfOopRangeAndTwo() {
    const inside = await court({ ball: true, at: { d: 14, s: 0 } }, async (o) => {
      const { sim, p, L } = o;
      o.awaken(); sim.run(0.1, null, NO_STOP);
      const r = L.activate(p, 'a3');
      return { r: r.ok, reason: r.reason };
    });
    const tooFar = await court({ ball: true, at: { d: 40, s: 0 } }, async (o) => {
      const { sim, p, L } = o;
      o.awaken(); sim.run(0.1, null, NO_STOP);
      const r = L.activate(p, 'a3');
      return { r: r.ok, reason: r.reason };
    });
    const go = await court({ ball: true, at: { d: 26, s: 2 } }, async (o) => {
      const { sim, p, L, G } = o;
      o.awaken(); sim.run(0.1, null, NO_STOP);
      const ev = listen(sim, ['star:selfOop', SHOOT_EV.SCORED]);
      const r = L.activate(p, 'a3');
      sim.run(4.5, null, NO_STOP);
      ev.off();
      const sc = scoredBy(ev, p);
      return { r: r.ok || r.reason, stages: stages(ev, 'star:selfOop'), scored: sc.length, pts: sc[0]?.pts ?? null, g: G.ok() };
    });
    const ok = !inside.r && inside.reason === SELFOOP.toast && !tooFar.r && tooFar.reason === SELFOOP.farToast
      && go.r === true && go.stages.includes('board') && go.stages.includes('catch') && go.scored === 1 && go.pts === 2 && go.g;
    return { ok, inside, tooFar, go };
  },

  // ---------------------------------------------------------------- Awakening: STAR DRIVE -> STAR PASS
  async starDriveAndPass() {
    return court({ ball: true, at: { d: 16, s: -6 }, others: [{ name: 'M', d: 18, s: 10 }] }, async (o) => {
      const { sim, p, L, M, G } = o;
      o.awaken(); sim.run(0.1, null, NO_STOP);
      const ev = listen(sim, ['star:starDrive', 'star:starPass', SHOOT_EV.SCORED, 'link:end']);
      const r1 = L.activate(p, 'a2', { to: M });
      sim.run(0.7, null, NO_STOP);
      const mid = { holder: o.holder(), left: L.abilities.useGroup(p, STARDRIVE.group)?.left, runM: r3(P('move.run', M) / P('move.run')) };
      const r2 = L.activate(p, 'a2');
      sim.run(3.5, null, NO_STOP);
      ev.off();
      const sc = scoredBy(ev, p);
      const ok = r1.ok && mid.holder === 'M' && mid.left === STARDRIVE.uses - 1 && Math.abs(mid.runM - STARDRIVE.advanceMul) < 1e-3
        && r2.ok && stages(ev, 'star:starDrive').includes('received') && ['return', 'catch', 'dunk'].every((s) => stages(ev, 'star:starPass').includes(s))
        && sc.length === 1 && sc[0].pts === 2 && ev.some((e) => e.type === 'link:end') && o.starStatuses(M).length === 0 && G.ok();
      return { ok, r1: r1.ok || r1.reason, mid, r2: r2.ok || r2.reason, drive: stages(ev, 'star:starDrive'), pass: stages(ev, 'star:starPass'), kept: ev.find((e) => e.stage === 'kept')?.why, scored: sc.length, mateLeft: o.starStatuses(M), guard: G.brief() };
    });
  },
  // an ability interception of the Star Drive pass: the interception stands (the defender keeps it), the link is
  // cancelled, the use stays spent (documented: a committed pass that is not caught consumes its use), Star Pass refuses
  async starDriveIntercepted() {
    return court({ ball: true, at: { d: 16, s: -10 }, others: [{ name: 'M', d: 16, s: 12 }, { name: 'O', d: 16, s: 1, team: 1 }] }, async (o) => {
      const { sim, p, L, pl, O, M, G } = o;
      o.awaken(); sim.run(0.1, null, NO_STOP);
      const off = pl.resolve.register('intercept', 't.star', (pp, h) => { const c = pp.pass.interceptRule(O, null, { ability: true, vol: { x: O.pos.x, y: O.pos.y, r: 4, z0: 0, z1: 12 }, h }); return c ? [c] : null; });
      try {
        const ev = listen(sim, ['star:starDrive', 'link:end']);
        const r1 = L.activate(p, 'a2', { to: M });
        sim.run(1.0, null, NO_STOP);
        const r2 = L.activate(p, 'a2');
        ev.off();
        const end = ev.find((e) => e.type === 'link:end');
        const ok = r1.ok && o.holder() === 'O' && stages(ev, 'star:starDrive').includes('cancel') && end?.why === 'intercepted'
          && L.abilities.useGroup(p, STARDRIVE.group).left === STARDRIVE.uses - 1 && !r2.ok && r2.reason === STARPASS.toastNoLink && G.ok();
        return { ok, r1: r1.ok, holder: o.holder(), stages: stages(ev, 'star:starDrive'), why: end?.why, left: L.abilities.useGroup(p, STARDRIVE.group).left, r2: r2.reason, guard: G.brief() };
      } finally { off?.(); }
    });
  },
  // 5 uses, one counter: a cooldown reset and an AI takeover (a disconnect's seat change) never refill it; the 6th
  // refuses with nothing spent; a new Awakening refills it
  async starDriveFiveUses() {
    return court({ ball: true, at: { d: 16, s: -6 }, others: [{ name: 'M', d: 18, s: 10 }] }, async (o) => {
      const { sim, p, L, pl, M, G } = o;
      o.awaken(); sim.run(0.1, null, NO_STOP);
      const res = [];
      for (let i = 0; i < 6; i++) {
        const r = L.activate(p, 'a2', { to: M });
        res.push(r.ok ? 'ok' : r.reason);
        if (!r.ok) break;
        sim.run(0.6, null, NO_STOP);
        sim.run(2 / 60, null, NO_STOP);
        pl.ball.transfer(M, p, 'handoff', { force: true, teammate: true });
        sim.run(0.1, null, NO_STOP);
        L.abilities.resetCooldown(p, 'star.starDrive');
        pl.emit(EV.MATCH + 'roster', { who: p, change: 'takeover' });
      }
      const left = L.abilities.useGroup(p, STARDRIVE.group).left;
      L.meters.endAwaken(p, 'test'); sim.run(0.1, null, NO_STOP);
      L.meters.add(p, 'awaken', 1); const aw2 = L.activate(p, 'awaken'); sim.run(0.1, null, NO_STOP);
      const refilled = L.abilities.useGroup(p, STARDRIVE.group).left;
      const ok = res.slice(0, 5).every((x) => x === 'ok') && res[5] !== 'ok' && res.length === 6 && left === 0 && aw2.ok && refilled === STARDRIVE.uses && G.ok();
      return { ok, res, left, aw2: aw2.ok || aw2.reason, refilled, guard: G.brief() };
    });
  },

  // ---------------------------------------------------------------- PHANTOM x STAR
  // Phantom (you) Bullet-Passes to a STAR teammate in an active Sprint heading to the hoop: the reaction fires, Star's
  // finisher dunks through the shared finish (2 to Star, combo 'phantom' on star:reaction), both moves are spent
  async phantomReaction() {
    return court({ style: 'phantom', ball: true, at: { d: 32, s: 0 }, others: [{ name: 'S', d: 20, s: 5, style: 'star' }] }, async (o) => {
      const { sim, p, L, h, S, G } = o;
      const ev = listen(sim, [EV.REACTION, 'reaction:catch', 'star:reaction', SHOOT_EV.SCORED, 'play:dunk.impact']);
      const sp = L.activate(S, 'a2', { dir: { x: h.x - S.pos.x, y: h.y - S.pos.y } });
      sim.run(0.05, null, NO_STOP);
      const r = L.activate(p, 'a2', { to: S });
      sim.run(4.5, null, NO_STOP);
      ev.off();
      const sc = scoredBy(ev, S), fin = ev.find((e) => e.type === 'star:reaction' && e.stage === 'finish'), imp = ev.find((e) => e.type === 'play:dunk.impact');
      const ok = sp.ok && r.ok && ev.some((e) => e.type === EV.REACTION && e.id === 'star-phantom') && ev.some((e) => e.type === 'reaction:catch')
        && !!fin && fin.combo === 'phantom' && fin.partner === p && sc.length === 1 && sc[0].pts === 2 && L.state(p).slots.a2.cd > 0 && sprintCd(L, S) > 0
        && !L.abilities.running(S).some((x) => x.ab.id === 'star.sprint') && G.ok();
      return { ok, sprint: sp.ok || sp.reason, r: r.ok || r.reason, reaction: ev.some((e) => e.type === EV.REACTION), finish: fin && { combo: fin.combo, rise: r3(fin.rise) }, scored: sc.length, pts: sc[0]?.pts, impact: imp ? { source: imp.source, tier: imp.tier } : null, cds: [r3(L.state(p).slots.a2.cd), r3(sprintCd(L, S))], guard: G.brief() };
    });
  },
  // a Star who is not sprinting is not the partner: the Bullet Pass to him is just a Bullet Pass
  async reactionNeedsSprint() {
    return court({ style: 'phantom', ball: true, at: { d: 32, s: 0 }, others: [{ name: 'S', d: 20, s: 5, style: 'star' }] }, async (o) => {
      const { sim, p, L, S, G } = o;
      const ev = listen(sim, [EV.REACTION]);
      const r = L.activate(p, 'a2', { to: S });
      sim.run(1.5, null, NO_STOP);
      ev.off();
      const ok = r.ok && !ev.length && o.holder() === 'S' && G.ok();
      return { ok, r: r.ok, reactions: ev.length, holder: o.holder(), S: !!S };
    });
  },

  // ---------------------------------------------------------------- Zone: ANIMALISTIC (measured)
  async animalisticMeasured() {
    const leap = async (zone) => court({ at: { d: 30, s: 0 } }, async (o) => {
      const { sim, p, L } = o;
      if (zone) { L.meters.add(p, 'zone', 1); L.activate(p, 'zone'); sim.run(0.1, null, NO_STOP); }
      const m = { jump: P('jump.height', p), blockTo: P('block.active.to', p), run: P('move.run', p) };
      L.activate(p, 'a1');
      let maxZ = 0;
      sim.run(2.4, () => { maxZ = Math.max(maxZ, p.z || 0); }, NO_STOP);
      m.apex = maxZ;
      if (zone) { L.meters.endZone(p, 'test'); sim.run(0.1, null, NO_STOP); m.after = { jump: P('jump.height', p), blockTo: P('block.active.to', p), run: P('move.run', p), left: o.starStatuses() }; }
      return m;
    });
    const off = await leap(false), on = await leap(true);
    const ok = Math.abs(on.jump / off.jump - ANIMAL.jump) < 1e-6 && Math.abs(on.blockTo / off.blockTo - ANIMAL.blockTo) < 1e-6 && Math.abs(on.run / off.run - ANIMAL.speed) < 1e-6
      && Math.abs(on.apex / off.apex - ANIMAL.jump) < 0.06 && on.after.jump === off.jump && on.after.blockTo === off.blockTo && on.after.run === off.run && on.after.left.length === 0;
    return { ok, off: { ...off, apex: r3(off.apex) }, on: { ...on, apex: r3(on.apex) }, ratio: r3(on.apex / off.apex), catchR: SKY.catchR };
  },

  // ---------------------------------------------------------------- freedom
  // targeted moves refuse with the toast and spend nothing; movement moves need no target; no new keys
  async freedom() {
    return court({ ball: true, at: { d: 30, s: 0 } }, async (o) => {
      const { sim, p, L } = o;
      const out = {};
      const dr = L.activate(p, 'a2'); out.drive = dr.ok || dr.reason;          // with nobody around: the open variant
      sim.run(2.5, null, NO_STOP);
      o.awaken(); sim.run(0.1, null, NO_STOP);
      const sd = L.activate(p, 'a2'); out.starDrive = sd.ok || sd.reason;      // no teammate in the game
      out.leftAfterRefuse = L.abilities.useGroup(p, STARDRIVE.group)?.left;
      const keys = Object.keys(L.state(p).slots);
      const ok = out.drive === true && out.starDrive === STARDRIVE.toastNoMate && out.leftAfterRefuse === STARDRIVE.uses && keys.every((k) => ['a1', 'a2', 'a3', 'awaken', 'zone'].includes(k));
      return { ok, ...out, keys };
    });
  },

  // ---------------------------------------------------------------- determinism
  async determinism() {
    const runOnce = () => court({ seed: 21, ball: true, at: { d: 12, s: 3 }, others: [{ name: 'D', d: 30, s: 4, team: 1 }] }, async (o) => {
      const { sim, p, L } = o;
      const ev = listen(sim, ['star:meteor', 'star:drive', 'star:skyLeap', SHOOT_EV.SCORED]);
      const trace = [];
      o.awaken(); sim.run(0.1, null, NO_STOP);
      L.activate(p, 'a1');
      let f = 0;
      sim.run(4, () => { if (f++ % 6 === 0) trace.push([r3(p.pos.x), r3(p.pos.y), r3(p.z || 0)]); }, NO_STOP);
      ev.off();
      const s = JSON.stringify({ trace, ev: ev.map((e) => [e.type, e.stage ?? null, r3(e.t)]) });
      let hsh = 2166136261; for (let i = 0; i < s.length; i++) { hsh ^= s.charCodeAt(i); hsh = Math.imul(hsh, 16777619) >>> 0; }
      return { hsh, n: trace.length, events: ev.length };
    });
    const a = await runOnce(), b = await runOnce();
    return { ok: a.hsh === b.hsh && a.n > 30 && a.events > 3, a, b };
  },

  // ---------------------------------------------------------------- no leaks
  // after the Awakening ends mid Star Drive, after the Zone, after a leave (unequip) mid Sprint, after the match's
  // results: no star statuses or play mods on anyone, no reservation, no open link
  async noLeaks() {
    return court({ ball: true, at: { d: 16, s: -6 }, others: [{ name: 'M', d: 18, s: 10 }] }, async (o) => {
      const { sim, p, L, pl, M } = o;
      const all = () => sim.world.athletes.flatMap((a) => o.starStatuses(a).map((id) => `${a.name}:${id}`));
      const mods = () => sim.world.athletes.reduce((n, a) => n + pl.mods.list(a).length, 0);
      const out = {};
      o.awaken(); sim.run(0.1, null, NO_STOP);
      L.activate(p, 'a2', { to: M }); sim.run(0.7, null, NO_STOP);
      out.midLink = !!STAR.starLink(pl, p);
      L.meters.endAwaken(p, 'test'); sim.run(0.2, null, NO_STOP);
      out.awaken = { statuses: all(), link: !!STAR.starLink(pl, p), R: pl.reserve.list().length };
      L.meters.add(p, 'zone', 1); L.activate(p, 'zone'); sim.run(0.2, null, NO_STOP);
      out.zoneOn = all().length;
      L.meters.endZone(p, 'test'); sim.run(0.1, null, NO_STOP);
      out.zone = { statuses: all(), mods: mods() };
      // (M has the ball now: Star sprints off the ball, then leaves the game mid-Sprint)
      L.abilities.resetCooldown(p, 'star.sprint');
      const sp = L.activate(p, 'a2'); sim.run(0.2, null, NO_STOP);
      out.sprint = sp.ok || sp.reason;
      L.cleanupSource(p, 'leave'); L.unequip(p); sim.run(0.1, null, NO_STOP);
      out.leave = { statuses: all(), runs: (p.anime?.runs || []).filter((r) => !r.done).length };
      L.equip(p, 'star'); sim.run(0.1, null, NO_STOP);
      pl.emit(EV.MATCH + 'results', { who: null }); sim.run(0.1, null, NO_STOP);
      out.end = { statuses: all(), R: pl.reserve.list().length };
      const ok = out.midLink && out.awaken.statuses.length === 0 && !out.awaken.link && out.awaken.R === 0 && out.zoneOn > 0 && out.zone.statuses.length === 0 && out.zone.mods === 0
        && out.sprint === true && out.leave.statuses.length === 0 && out.leave.runs === 0 && out.end.statuses.length === 0 && out.end.R === 0;
      return { ok, ...out };
    });
  },
};
