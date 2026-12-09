// UNCLE SAM on the play layer (request 13 s.15; docs/anime/unclesam.md): Declaration (the dribble, the document, then
// for a moment C Eagle Drive / V Star Shot; using one ends the other), Eagle Drive (near the arc, the glide and the shared
// dunk for 2; refused off the band), Star Shot (their half: the brace, the launch, worth 3 through one scoring
// transaction; refused too close and on the wrong side), Cannon Pass (to the nearest teammate, an ordinary interception
// can't touch it; refused with no teammate), Freedom! (once, no ball needed: everyone held, the ball brought to him, the
// ball down through the far rim: exactly 3, once), President (the team's shot timing faster; teammates +20% Zone meter
// once), the Awakening with or without the ball, a determinism hash and the no-leak checks. Every sim test watches the
// ball's integrity.
import { makeSim } from './harness.js';
import { EV, ACT } from '../play/contracts.js';
import { rimOf } from '../play/shoot.js';
import { ScriptedController } from '../../control/scripted.js';
import { P } from '../parity/index.js';
import { EAGLE, STAR, CANNON, FREEDOM, PRES } from '../styles/unclesam/config.js';

await import('../styles/unclesam/index.js');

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
// a practice court with the play layer: you (UNCLE SAM, team 0) and the listed athletes, in feet from the hoop you
// attack: { d (out from the baseline), s (sideways) }
async function court({ seed = 7, ball = false, at = { d: 25, s: 0 }, others = [] } = {}, fn) {
  const sim = await makeSim({ seed, mode: 'practice', play: true, you: { style: 'unclesam', ball, brain: 'idle' } });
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
    return await fn(out);
  } finally { sim.dispose(); }
}
// a full-court team game (2v2) with every other athlete standing still (a real match: the special scoring needs one)
async function team({ seed = 5, ball = true, at = { d: 15, s: 0 }, mode = '2v2' } = {}, fn) {
  const sim = await makeSim({ seed, mode, play: true, you: { style: 'unclesam', brain: 'idle' } });
  try {
    const m = sim.match, pl = sim.play, L = sim.layer, E = L.engine, p = sim.you;
    sim.until(() => m.state === 'live', 8);
    for (const a of sim.world.athletes) if (a !== p) a.ctrl = new ScriptedController(() => ({}));
    if (p.anime?.style?.id !== 'unclesam') L.equip(p, 'unclesam');
    const h = E.attackHoop(p), c = rimOf(h), mid = (sim.world.hoops[0].x + sim.world.hoops[1].x) / 2;
    const pos = (o) => ({ x: h.x + h.dir * o.d, y: c.y + (o.s || 0) });
    const others = sim.world.athletes.filter((a) => a !== p);
    if (ball) pl.ball.restart(p, { why: 'test' });
    place(sim, p, pos(at).x, pos(at).y, Math.atan2(c.y - pos(at).y, c.x - pos(at).x));
    others.forEach((a, i) => place(sim, a, mid + h.dir * (10 + i * 6) * (i % 2 ? 1 : -1), c.y + (i % 2 ? 18 : -18), 0));
    sim.run(0.1, null, NO_STOP);
    const out = { sim, m, pl, L, E, p, h, c, mid, others, pos, G: guard(sim) };
    out.team = m.teamOf(p);
    out.mates = others.filter((a) => m.teamOf(a) === out.team);
    out.opps = others.filter((a) => m.teamOf(a) !== out.team);
    out.score = () => m.score[out.team];
    out.awaken = () => { L.meters.add(p, 'awaken', 1); const r = L.activate(p, 'awaken'); sim.run(3.4, null, NO_STOP); return r; };
    out.holder = () => pl.holder();
    out.usOf = (q) => (q.anime?.statuses || []).filter((x) => String(x.id).startsWith('unclesam.') || String(x.source || '').startsWith('unclesam.')).map((x) => x.id);
    return await fn(out);
  } finally { sim.dispose(); }
}
const stages = (ev, type) => ev.filter((e) => e.type === type).map((e) => e.stage);
const cdOf = (L, p, slot) => L.state(p).slots[slot].cd;
const declare = (o) => { const r = o.L.activate(o.p, 'a1'); o.sim.run(0.85, null, NO_STOP); return r; };

export const tests = {
  // ---------------------------------------------------------------- C: DECLARATION -> the pair
  async declarationPair() {
    return court({ ball: true, at: { d: 24, s: 0 } }, async (o) => {
      const { sim, p, L, G } = o;
      const ev = listen(sim, ['unclesam:declaration']);
      const r = declare(o);
      ev.off();
      const s = L.state(p).slots;
      const ok = r.ok && ['drib', 'document', 'pair'].every((x) => stages(ev, 'unclesam:declaration').includes(x))
        && s.a1.override?.id === 'unclesam.eagleDrive' && s.a2.override?.id === 'unclesam.starShot' && !!p.ball && G.ok();
      return { ok, r: r.ok || r.reason, st: stages(ev, 'unclesam:declaration'), pair: [s.a1.override?.id, s.a2.override?.id], guard: G.brief() };
    });
  },
  // ---------------------------------------------------------------- EAGLE DRIVE: the glide to the rim and the dunk (2)
  async eagleDriveScores2() {
    return team({ ball: true, at: { d: 24, s: 2 } }, async (o) => {
      const { sim, p, L, G } = o;
      const s0 = o.score();
      const d = declare(o);
      const ev = listen(sim, ['unclesam:eagleDrive']);
      const r = L.activate(p, 'a1');
      sim.run(0.1, null, NO_STOP);
      const otherGone = !L.state(p).slots.a2.override;
      sim.run(4, null, NO_STOP);
      ev.off();
      const st = stages(ev, 'unclesam:eagleDrive');
      const ok = d.ok && r.ok && otherGone && ['gather', 'glide', 'takeoff', 'rim', 'score'].every((x) => st.includes(x)) && o.score() - s0 === 2 && G.ok();
      return { ok, d: d.ok || d.reason, r: r.ok || r.reason, otherGone, st, pts: o.score() - s0, guard: G.brief() };
    });
  },
  async eagleDriveRefusals() {
    const run = (d) => court({ ball: true, at: { d, s: 0 } }, async (o) => { declare(o); const r = o.L.activate(o.p, 'a1'); return r.ok ? 'ok' : r.reason; });
    const close = await run(12), far = await run(40);
    return { ok: close === EAGLE.toast && far === EAGLE.toast, close, far };
  },
  // ---------------------------------------------------------------- STAR SHOT: brace, launch, worth 3
  async starShotScores3() {
    return team({ ball: true, at: { d: 34, s: 3 } }, async (o) => {
      const { sim, p, L, G } = o;
      const s0 = o.score();
      const d = declare(o);
      const ev = listen(sim, ['unclesam:starShot']);
      const r = L.activate(p, 'a2');
      sim.run(5, null, NO_STOP);
      ev.off();
      const st = stages(ev, 'unclesam:starShot');
      const ok = d.ok && r.ok && ['brace', 'release', 'score'].every((x) => st.includes(x)) && o.score() - s0 === STAR.pts && G.ok();
      return { ok, d: d.ok || d.reason, r: r.ok || r.reason, st, pts: o.score() - s0, guard: G.brief() };
    });
  },
  async starShotRefusals() {
    const close = await court({ ball: true, at: { d: 12, s: 0 } }, async (o) => { declare(o); const r = o.L.activate(o.p, 'a2'); return r.ok ? 'ok' : r.reason; });
    // (a full court: past half court, on his own side)
    const far = await team({ ball: true, at: { d: 60, s: 0 } }, async (o) => { declare(o); const r = o.L.activate(o.p, 'a2'); return r.ok ? 'ok' : r.reason; });
    return { ok: close === STAR.toastClose && far === STAR.toastSide, close, far };
  },
  // the held ball in the brace is blockable: a defender who jumps at it stops the shot (no points)
  async starShotBlockable() {
    return team({ ball: true, at: { d: 30, s: 0 } }, async (o) => {
      const { sim, p, L, pl, G, c } = o;
      const B = o.opps[0];
      declare(o);
      const F = { x: (c.x - p.pos.x) / D2(c, p.pos), y: (c.y - p.pos.y) / D2(c, p.pos) };
      place(sim, B, p.pos.x + F.x * 1.6, p.pos.y + F.y * 1.6, Math.atan2(-F.y, -F.x));
      const ev = listen(sim, ['unclesam:starShot', EV.BLOCK]);
      const s0 = o.score();
      const r = L.activate(p, 'a2');
      sim.run(0.05, null, NO_STOP);
      const j = pl.actions.start(B, ACT.JUMP, {}, { force: true });
      let z = 0, ballZ = 0;
      sim.run(2.5, () => { if (L.state(p) && p.ball) ballZ = Math.max(ballZ, p.ball.z); z = Math.max(z, B.z || 0); }, NO_STOP);
      ev.off();
      const st = stages(ev, 'unclesam:starShot'), blocked = ev.some((e) => e.type === EV.BLOCK && e.shooter === p);
      return { ok: r.ok && blocked && st.includes('blocked') && !st.includes('score') && o.score() === s0 && G.ok(), r: r.ok || r.reason, j: j?.ok ?? j, z: r3(z), ballZ: r3(ballZ), st, blocked, guard: G.brief() };
    });
  },
  // ---------------------------------------------------------------- V: CANNON PASS to the nearest teammate
  async cannonPassNearest() {
    return court({ ball: true, at: { d: 30, s: 0 }, others: [{ name: 'M1', d: 20, s: 8, team: 0 }, { name: 'M2', d: 40, s: -14, team: 0 }, { name: 'X', d: 25, s: 4, team: 1 }] }, async (o) => {
      const { sim, p, L, pl, M1, G } = o;
      const ev = listen(sim, ['unclesam:cannonPass', EV.PASS_CATCH, EV.PASS_INTERCEPT]);
      const r = L.activate(p, 'a2');
      sim.run(2.2, null, NO_STOP);
      ev.off();
      const st = stages(ev, 'unclesam:cannonPass'), fire = ev.find((e) => e.stage === 'fire');
      const ok = r.ok && ['load', 'look', 'fire', 'catch'].every((x) => st.includes(x)) && fire?.mate === M1 && pl.holder() === M1 && cdOf(L, p, 'a2') > 50 && G.ok();
      return { ok, r: r.ok || r.reason, st, to: fire?.mate?.name, holder: pl.holder()?.name ?? null, guard: G.brief() };
    });
  },
  async cannonPassNoMate() {
    return court({ ball: true, at: { d: 30, s: 0 } }, async (o) => { const r = o.L.activate(o.p, 'a2'); return { ok: !r.ok && r.reason === CANNON.toast && o.L.state(o.p).slots.a2.cd === 0, r: r.reason }; });
  },
  // ---------------------------------------------------------------- B: FREEDOM! (once, no ball): exactly 3, once
  async freedomScores3Once() {
    return team({ ball: false, at: { d: 60, s: 0 } }, async (o) => {
      const { sim, p, L, pl, G } = o;
      pl.ball.restart(o.opps[0], { why: 'test' }); sim.run(0.1, null, NO_STOP);
      const a = o.awaken();
      const s0 = o.score(), sOpp0 = o.m.score[1 - o.team];
      const ev = listen(sim, ['unclesam:freedom', 'score:award']);
      const r = L.activate(p, 'a3');
      let held = 0;
      sim.run(0.5, () => { held = Math.max(held, pl.reserve.list().length); }, NO_STOP);
      sim.run(5.5, null, NO_STOP);
      ev.off();
      const st = stages(ev, 'unclesam:freedom'), awards = ev.filter((e) => e.type === 'score:award' && e.pts === FREEDOM.pts);
      const again = L.activate(p, 'a3');
      const ok = a.ok && r.ok && ['declare', 'arrive', 'build', 'strike', 'score', 'recover'].every((x) => st.includes(x)) && st.filter((x) => x === 'score').length === 1
        && o.score() - s0 === 3 && o.m.score[1 - o.team] === sOpp0 && awards.length === 1 && held >= 1 && !again.ok && pl.reserve.list().length === 0 && G.ok();
      return { ok, a: a.ok || a.reason, r: r.ok || r.reason, st, pts: o.score() - s0, awards: awards.length, held, again: again.reason, guard: G.brief() };
    });
  },
  // the Awakening works with the ball and without it
  async awakenEitherWay() {
    const withBall = await team({ ball: true, at: { d: 30, s: 0 } }, async (o) => { const a = o.awaken(); return a.ok === true && !!o.p.anime?.awaken?.active; });
    const noBall = await team({ ball: false, at: { d: 30, s: 0 } }, async (o) => { const a = o.awaken(); return a.ok === true && !!o.p.anime?.awaken?.active; });
    return { ok: withBall && noBall, withBall, noBall };
  },
  // ---------------------------------------------------------------- T: PRESIDENT
  async president() {
    return team({ ball: true, at: { d: 26, s: 0 } }, async (o) => {
      const { sim, p, L } = o;
      const mate = o.mates[0], opp = o.opps[0];
      const m0 = (mate.anime?.meter?.zone ?? 0);
      const prep0 = P('shoot.prep', mate), prepOpp0 = P('shoot.prep', opp);
      L.meters.add(p, 'zone', 1); const z = L.activate(p, 'zone'); sim.run(0.1, null, NO_STOP);
      const m1 = (mate.anime?.meter?.zone ?? 0);
      const prep1 = P('shoot.prep', mate), prepOpp1 = P('shoot.prep', opp);
      const on = [o.usOf(p).length, o.usOf(mate).length, o.usOf(opp).length];
      sim.run(PRES.dur + 0.5, null, NO_STOP);
      const off = [o.usOf(p).length, o.usOf(mate).length];
      const ok = z.ok && Math.abs((m1 - m0) - PRES.meter) < 1e-6 && r3(prep1 / prep0) === r3(PRES.prep) && prepOpp1 === prepOpp0 && on[0] >= 1 && on[1] >= 1 && on[2] === 0 && off[0] === 0 && off[1] === 0;
      return { ok, z: z.ok || z.reason, meter: [r3(m0), r3(m1)], prep: [r3(prep0), r3(prep1)], opp: [r3(prepOpp0), r3(prepOpp1)], on, off };
    });
  },
  async determinism() {
    const runOnce = () => team({ seed: 21, ball: true, at: { d: 24, s: 3 } }, async (o) => {
      const { sim, p, L } = o;
      const ev = listen(sim, ['unclesam:declaration', 'unclesam:eagleDrive', 'unclesam:starShot', 'unclesam:cannonPass']);
      const trace = [];
      let f = 0;
      const tr = () => { if (f++ % 6 === 0) trace.push([r3(p.pos.x), r3(p.pos.y), r3(p.z), o.holder()?.name ?? null]); };
      L.activate(p, 'a1'); sim.run(0.85, tr, NO_STOP);
      L.activate(p, 'a1'); sim.run(3.5, tr, NO_STOP);
      if (!p.ball) o.pl.ball.restart(p, { why: 'test' });
      sim.run(0.2, tr, NO_STOP);
      L.activate(p, 'a2'); sim.run(2, tr, NO_STOP);
      ev.off();
      const s = JSON.stringify({ trace, ev: ev.map((e) => [e.type, e.stage ?? null, r3(e.t)]) });
      let hsh = 2166136261; for (let i = 0; i < s.length; i++) { hsh ^= s.charCodeAt(i); hsh = Math.imul(hsh, 16777619) >>> 0; }
      return { hsh, n: trace.length, events: ev.length };
    });
    const a = await runOnce(), b = await runOnce();
    return { ok: a.hsh === b.hsh && a.n > 30 && a.events > 6, a, b };
  },
  // nothing outlives its owner: the Zone's statuses on the team, a reservation, the pair; the Style leaving takes it all
  async noLeaks() {
    return team({ ball: true, at: { d: 26, s: 0 } }, async (o) => {
      const { sim, p, L, pl } = o;
      const all = () => sim.world.athletes.flatMap((a) => o.usOf(a).map((id) => `${a.name}:${id}`));
      const out = {};
      L.meters.add(p, 'zone', 1); const zr = L.activate(p, 'zone'); sim.run(0.2, null, NO_STOP);
      out.zr = zr.ok || zr.reason; out.mid = all().length;
      const d = declare(o); out.d = d.ok || d.reason;
      L.cleanupSource(p, 'leave'); L.unequip(p); sim.run(0.1, null, NO_STOP);
      out.leave = { statuses: all(), runs: (p.anime?.runs || []).filter((r) => !r.done).length, R: pl.reserve.list().length, over: [p.anime?.slots?.a1?.override?.id ?? null, p.anime?.slots?.a2?.override?.id ?? null] };
      L.equip(p, 'unclesam'); sim.run(0.1, null, NO_STOP);
      pl.emit(EV.MATCH + 'results', { who: null }); sim.run(0.1, null, NO_STOP);
      out.end = { statuses: all(), R: pl.reserve.list().length };
      const ok = out.zr === true && out.mid >= 2 && out.d === true && out.leave.statuses.length === 0 && out.leave.runs === 0 && out.leave.R === 0 && !out.leave.over[0] && !out.leave.over[1] && out.end.statuses.length === 0;
      return { ok, ...out };
    });
  },
};
void D2;
