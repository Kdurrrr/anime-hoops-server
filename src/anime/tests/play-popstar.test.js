// POPSTAR on the play layer (request 13 s.17; docs/anime/popstar.md): Flip Dunk (from the arc, worth 2, the groove +3%
// per make capped at +15%, refused off the arc), Music Fling (a steal into the protected dribble breaks the stealer's
// ankles and flings him the way Popstar faces), Soul Strings (10% of every opponent's Zone meter, the slow by
// proximity), the Awakening only without the ball, Guitar Slam (once, from his own half, worth 2), Beam (once: every
// other player down, his speed buff), Melodical (an ankle he breaks takes ONE more down, never a chain; a jumper at his
// dunk is knocked down and the dunk counts), a determinism hash and the no-leak checks. Every sim test watches the
// ball's integrity.
import { makeSim } from './harness.js';
import { probeAt, refusedOrPunish } from './q14-probe.js';
import { EV, ACT, CAUSE } from '../play/contracts.js';
import { rimOf } from '../play/shoot.js';
import { ScriptedController } from '../../control/scripted.js';
import { FLIP, FLING, STRINGS, SLAM, BEAM } from '../styles/popstar/config.js';

await import('../styles/popstar/index.js');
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
// a practice court with the play layer: you (POPSTAR, team 0) and the listed athletes, in feet from the hoop you
// attack: { d (out from the baseline), s (sideways) }
async function court({ seed = 7, ball = false, at = { d: 25, s: 0 }, others = [] } = {}, fn) {
  const sim = await makeSim({ seed, mode: 'practice', play: true, you: { style: 'popstar', ball, brain: 'idle' } });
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
  const sim = await makeSim({ seed, mode, play: true, you: { style: 'popstar', brain: 'idle' } });
  try {
    const m = sim.match, pl = sim.play, L = sim.layer, E = L.engine, p = sim.you;
    sim.until(() => m.state === 'live', 8);
    for (const a of sim.world.athletes) if (a !== p) a.ctrl = new ScriptedController(() => ({}));
    if (p.anime?.style?.id !== 'popstar') L.equip(p, 'popstar');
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
    out.awaken = () => { L.meters.add(p, 'awaken', 1); const r = L.activate(p, 'awaken'); sim.run(3.6, null, NO_STOP); return r; };
    out.holder = () => pl.holder();
    out.usOf = (q) => (q.anime?.statuses || []).filter((x) => String(x.id).startsWith('popstar.') || String(x.source || '').startsWith('popstar.')).map((x) => x.id);
    return await fn(out);
  } finally { sim.dispose(); }
}
const stages = (ev, type) => ev.filter((e) => e.type === type).map((e) => e.stage);
const cdOf = (L, p, slot) => L.state(p).slots[slot].cd;

const has = (q, id) => (q.anime?.statuses || []).find((s) => s.id === id) || null;
const downBy = (ev, p) => ev.filter((e) => e.type === EV.ANKLE && e.by === p && e.state === 'down').map((e) => e.who.name);
// awakened without the ball (a mate holds it), then the ball back to him at { d, s }
function awakenThenBall(o, at = null) {
  const { sim, p, pl } = o;
  pl.ball.restart(o.mates[0], { why: 'test' }); sim.run(0.05, null, NO_STOP);
  const r = o.awaken();
  sim.until(() => o.m.state === 'live', 6);
  if (at) { const q = o.pos(at); place(sim, p, q.x, q.y, Math.atan2(o.c.y - q.y, o.c.x - q.x)); pl.ball.restart(p, { why: 'test' }); sim.run(0.1, null, NO_STOP); }
  return r;
}

export const tests = {
  // ---------------------------------------------------------------- C: FLIP DUNK - 2 points, the groove grows, capped
  async flipDunkScores2AndGroove() {
    return team({ ball: true, at: { d: 22, s: 3 } }, async (o) => {
      const { sim, p, L, pl, G, c } = o;
      const ev = listen(sim, ['popstar:flipDunk']);
      const ns = [], pts = [];
      for (let i = 0; i < 6; i++) {
        sim.until(() => o.m.state === 'live', 6);
        const q = o.pos({ d: 22, s: 3 }); place(sim, p, q.x, q.y, Math.atan2(c.y - q.y, c.x - q.x));
        pl.ball.restart(p, { why: 'test' }); sim.run(0.1, null, NO_STOP);
        L.abilities.resetAllCooldowns(p);
        const s0 = o.score(), r = L.activate(p, 'a1');
        sim.run(3.5, null, NO_STOP);
        pts.push(r.ok ? o.score() - s0 : r.reason); ns.push(has(p, 'popstar.groove')?.n ?? 0);
      }
      ev.off();
      const st = stages(ev, 'popstar:flipDunk');
      const ok = pts.every((x) => x === 2) && ns.join() === '1,2,3,4,5,5' && ['gather', 'run', 'flip', 'rim', 'score', 'groove'].every((x) => st.includes(x)) && G.ok();
      return { ok, pts, ns, st: [...new Set(st)], guard: G.brief() };
    });
  },
  async flipDunkRefusals() {
    const close = await court({ ball: true, at: { d: 10, s: 0 } }, async (o) => { const r = o.L.activate(o.p, 'a1'); return r.ok ? 'ok' : r.reason; });
    const far = await court({ ball: true, at: { d: 34, s: 0 } }, async (o) => { const r = o.L.activate(o.p, 'a1'); return r.ok ? 'ok' : r.reason; });
    return { ok: close === FLIP.toast && far === FLIP.toast, close, far };
  },
  // ---------------------------------------------------------------- V on ball: MUSIC FLING
  async musicFlingAnklesAndFlings() {
    return court({ ball: true, at: { d: 30, s: -10 }, others: [{ name: 'S', d: 30, s: -7.6, team: 1 }] }, async (o) => {
      const { sim, p, pl, S, G, L } = o;
      const ev = listen(sim, ['popstar:musicFling', EV.STEAL, EV.ANKLE]);
      const r = L.activate(p, 'a2');
      sim.run(0.1, null, NO_STOP);
      const f = p.facing, s0 = { x: S.pos.x, y: S.pos.y };
      pl.input.setAim(S, { x: p.pos.x, y: p.pos.y });
      const st = pl.input.press(S, ACT.STEAL, {});
      sim.run(1.2, null, NO_STOP);
      ev.off();
      const fl = ev.find((e) => e.type === 'popstar:musicFling' && e.stage === 'fling');
      const moved = (S.pos.x - s0.x) * Math.cos(f) + (S.pos.y - s0.y) * Math.sin(f);
      const ok = r.ok && st?.ok !== false && downBy(ev, p).includes('S') && !!fl && fl.victim === S && moved > FLING.slide * 0.6 && !!p.ball && G.ok();
      return { ok, r: r.ok || r.reason, down: downBy(ev, p), fling: !!fl, moved: r3(moved), keeps: !!p.ball, guard: G.brief() };
    });
  },
  // ---------------------------------------------------------------- V off ball: SOUL STRINGS
  async soulStringsDrainAndSlow() {
    return team({ ball: false, at: { d: 30, s: 0 } }, async (o) => {
      const { sim, p, L, pl, G, opps } = o;
      pl.ball.restart(o.mates[0], { why: 'test' }); sim.run(0.05, null, NO_STOP);
      const [A, B] = opps, a = o.pos({ d: 30, s: 4 }), b = o.pos({ d: 30, s: 13 });
      place(sim, A, a.x, a.y); place(sim, B, b.x, b.y);
      for (const q of opps) { if (!q.anime?.style) L.equip(q, 'unclesam'); q.anime.meter.zone = 0.5; }
      const ev = listen(sim, ['popstar:soulStrings']);
      const r = L.activate(p, 'a2');
      sim.run(STRINGS.strum + 0.2, null, NO_STOP);
      ev.off();
      const sA = has(A, 'popstar.strings.slow'), sB = has(B, 'popstar.strings.slow');
      const mul = (s) => s?.caps?.['pp.move.run']?.mul ?? null;
      const pe = ev.find((e) => e.stage === 'play'), zones = (pe?.drained || []).map((x) => x.amt), now = opps.map((q) => q.anime.meter.zone);
      sim.run(STRINGS.dur + 0.2, null, NO_STOP);
      const after = opps.map((q) => !!has(q, 'popstar.strings.slow'));
      const ok = r.ok && zones.length === 2 && zones.every((z) => Math.abs(z - STRINGS.drain) < 1e-6) && now.every((z) => z < 0.5 - STRINGS.drain + 0.03) && !!sA && !!sB && mul(sA) < mul(sB) && mul(sB) < 1
        && after.every((x) => !x) && stages(ev, 'popstar:soulStrings').includes('play') && G.ok();
      return { ok, r: r.ok || r.reason, zones, mul: [mul(sA), mul(sB)], after, guard: G.brief() };
    });
  },
  // ---------------------------------------------------------------- the Awakening only without the ball
  async awakenNeedsNoBall() {
    const withBall = await team({ ball: true, at: { d: 30, s: 0 } }, async (o) => { o.L.meters.add(o.p, 'awaken', 1); const r = o.L.activate(o.p, 'awaken'); return r.ok ? 'ok' : r.reason; });
    const without = await team({ ball: false, at: { d: 30, s: 0 } }, async (o) => awakenThenBall(o).ok === true);
    return { ok: withBall !== 'ok' && without === true, withBall, without };
  },
  // ---------------------------------------------------------------- awakened C: GUITAR SLAM - once, own half, 2
  async guitarSlamOnceFromOwnHalf() {
    return team({ ball: false, at: { d: 30, s: 0 } }, async (o) => {
      const { sim, p, L, G } = o;
      const aw = awakenThenBall(o, { d: 20, s: 2 });
      const near = L.activate(p, 'a1'); const nearR = near.ok ? 'ok' : near.reason;
      const q = o.pos({ d: 58, s: 2 }); place(sim, p, q.x, q.y, Math.atan2(o.c.y - q.y, o.c.x - q.x)); sim.run(0.05, null, NO_STOP);
      const ev = listen(sim, ['popstar:guitarSlam']);
      const s0 = o.score(), r = L.activate(p, 'a1');
      sim.run(4, null, NO_STOP);
      ev.off();
      const pts = o.score() - s0, left = L.state(p).slots.a1.usesLeft;
      const st = stages(ev, 'popstar:guitarSlam');
      const ok = aw.ok && nearR === SLAM.toast && r.ok && pts === 2 && ['strum', 'leap', 'takeoff', 'rim', 'score'].every((x) => st.includes(x)) && (left === 0 || left == null) && G.ok();
      return { ok, aw: aw.ok || aw.reason, nearR, r: r.ok || r.reason, pts, st, left, guard: G.brief() };
    });
  },
  // q14-protect3 (n28): the leap of light commits at the landing - its dunk refuses ordinary blocks and steals; an
  // ability block (a special counter) still meets it
  async guitarSlamProtected() {
    return team({ ball: false, at: { d: 30, s: 0 } }, async (o) => {
      const { sim, p, L, G } = o;
      const aw = awakenThenBall(o, { d: 20, s: 2 });
      const q = o.pos({ d: 58, s: 2 }); place(sim, p, q.x, q.y, Math.atan2(o.c.y - q.y, o.c.x - q.x)); sim.run(0.05, null, NO_STOP);
      const pr = probeAt(sim, p, o.opps[0]);
      const r = L.activate(p, 'a1');
      sim.run(4, null, NO_STOP); pr.off();
      const ok = aw.ok && r.ok && pr.seen && pr.ordinaryBlock === 'refused' && refusedOrPunish(pr.ordinarySteal) && pr.abilityBlock === 'open' && G.ok();
      return { ok, aw: aw.ok || aw.reason, r: r.ok || r.reason, probe: pr, guard: G.brief() };
    });
  },
  // ---------------------------------------------------------------- awakened B: BEAM - once; everyone down; speed
  async beamDownsEveryone() {
    return team({ ball: false, at: { d: 30, s: 0 } }, async (o) => {
      const { sim, p, L, G, others } = o;
      const aw = awakenThenBall(o);
      const ev = listen(sim, ['popstar:beam', EV.ANKLE]);
      const r = L.activate(p, 'a3');
      sim.run(BEAM.charge + 0.2, null, NO_STOP);
      const down = downBy(ev, p).sort(), spd = has(p, 'popstar.beam.speed');
      sim.run(BEAM.down + 1.5, null, NO_STOP);
      const up = others.every((q) => !q.down);
      const again = L.activate(p, 'a3');
      ev.off();
      const ok = aw.ok && r.ok && down.length === others.length && !!spd && up && !again.ok && G.ok();
      return { ok, r: r.ok || r.reason, down, spd: !!spd, up, again: again.ok || again.reason, guard: G.brief() };
    });
  },
  // ---------------------------------------------------------------- T: MELODICAL - one more ankle, never a chain
  async melodicalChainsOnce() {
    return court({ ball: false, at: { d: 30, s: 0 }, others: [{ name: 'A', d: 26, s: 0, team: 1 }, { name: 'B', d: 26, s: 8, team: 1 }, { name: 'C', d: 26, s: 20, team: 1 }] }, async (o) => {
      const { sim, p, L, pl, A, B, C, G } = o;
      L.meters.add(p, 'zone', 1); const z = L.activate(p, 'zone'); sim.run(0.1, null, NO_STOP);
      const ev = listen(sim, ['popstar:melodical', EV.ANKLE]);
      pl.ankle.trigger(A, p, { cause: CAUSE.ABILITY_ANKLE, source: 'test' });
      sim.run(0.3, null, NO_STOP);
      ev.off();
      const down = downBy(ev, p), ch = ev.filter((e) => e.type === 'popstar:melodical' && e.stage === 'chain');
      const ok = z.ok && down.includes('A') && down.includes('B') && !down.includes('C') && !C.down && ch.length === 1 && ch[0].victim === B && G.ok();
      return { ok, z: z.ok || z.reason, down, chains: ch.length, guard: G.brief() };
    });
  },
  // in the Zone, an opponent jumping at his dunk is knocked down and the dunk counts
  async melodicalDunkUnblockable() {
    return team({ ball: true, at: { d: 22, s: 2 } }, async (o) => {
      const { sim, p, L, pl, G, opps } = o;
      const B = opps[0], b = o.pos({ d: 4, s: 1 });
      place(sim, B, b.x, b.y, Math.atan2(p.pos.y - b.y, p.pos.x - b.x));
      L.meters.add(p, 'zone', 1); const z = L.activate(p, 'zone'); sim.run(0.1, null, NO_STOP);
      const ev = listen(sim, ['popstar:melodical', 'popstar:flipDunk', EV.BLOCK]);
      const s0 = o.score(), r = L.activate(p, 'a1');
      let jumped = false;
      sim.run(4, () => { if (!jumped && ev.some((e) => e.stage === 'flip')) { jumped = true; pl.actions.start(B, ACT.JUMP, {}, { force: true }); } }, NO_STOP);
      ev.off();
      const st = stages(ev, 'popstar:melodical'), blocks = ev.filter((e) => e.type === EV.BLOCK && e.shooter === p && e.outcome !== 'none').length;
      const ok = z.ok && r.ok && st.includes('dunk') && o.score() - s0 === 2 && blocks === 0 && G.ok();
      return { ok, z: z.ok || z.reason, r: r.ok || r.reason, st, rag: st.includes('ragdoll'), pts: o.score() - s0, blocks, guard: G.brief() };
    });
  },
  async determinism() {
    const runOnce = () => team({ seed: 21, ball: true, at: { d: 22, s: 3 } }, async (o) => {
      const { sim, p, L } = o;
      const ev = listen(sim, ['popstar:flipDunk', 'popstar:soulStrings', EV.ANKLE]);
      const trace = [];
      let f = 0;
      const tr = () => { if (f++ % 6 === 0) trace.push([r3(p.pos.x), r3(p.pos.y), r3(p.z), o.holder()?.name ?? null]); };
      L.activate(p, 'a1'); sim.run(3.5, tr, NO_STOP);
      sim.until(() => o.m.state === 'live', 6);
      o.pl.ball.restart(o.mates[0], { why: 'test' }); sim.run(0.1, tr, NO_STOP);
      L.activate(p, 'a2'); sim.run(1, tr, NO_STOP);
      ev.off();
      const s = JSON.stringify({ trace, ev: ev.map((e) => [e.type, e.stage ?? e.state ?? null, r3(e.t)]) });
      let hsh = 2166136261; for (let i = 0; i < s.length; i++) { hsh ^= s.charCodeAt(i); hsh = Math.imul(hsh, 16777619) >>> 0; }
      return { hsh, n: trace.length, events: ev.length };
    });
    const a = await runOnce(), b = await runOnce();
    return { ok: a.hsh === b.hsh && a.n > 30 && a.events >= 5, a, b };
  },
  // nothing outlives its owner: the slow, the groove, the speed; the Style leaving takes it all
  async noLeaks() {
    return team({ ball: false, at: { d: 30, s: 0 } }, async (o) => {
      const { sim, p, L, pl } = o;
      const all = () => sim.world.athletes.flatMap((a) => o.usOf(a).map((id) => `${a.name}:${id}`));
      const out = {};
      awakenThenBall(o);
      const br = L.activate(p, 'a3'); sim.run(1, null, NO_STOP);
      pl.ball.restart(o.mates[0], { why: 'test' }); sim.run(0.1, null, NO_STOP);
      const opp = o.opps[0], q = o.pos({ d: 30, s: 3 }); place(sim, opp, q.x, q.y);
      L.abilities.resetAllCooldowns(p); const sr = L.activate(p, 'a2'); sim.run(STRINGS.strum + 0.2, null, NO_STOP);
      out.beam = br.ok || br.reason; out.strings = sr.ok || sr.reason; out.mid = all().length;
      const own = (x) => !x.endsWith(':play.ankle');
      L.cleanupSource(p, 'leave'); L.unequip(p); sim.run(0.1, null, NO_STOP);
      out.leave = { statuses: all().filter(own), runs: (p.anime?.runs || []).filter((r) => !r.done).length, R: pl.reserve.list().length };
      L.equip(p, 'popstar'); sim.run(0.1, null, NO_STOP);
      pl.emit(EV.MATCH + 'results', { who: null }); sim.run(0.1, null, NO_STOP);
      out.end = { statuses: all().filter(own), R: pl.reserve.list().length };
      const ok = out.beam === true && out.strings === true && out.mid >= 2 && out.leave.statuses.length === 0 && out.leave.runs === 0 && out.leave.R === 0 && out.end.statuses.length === 0;
      return { ok, ...out };
    });
  },
};
