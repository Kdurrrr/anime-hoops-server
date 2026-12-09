// SWITCHER on the play layer (request 11 §25; docs/anime/switcher.md): Cursed Dash (about half the court with or
// without the ball; each man met rolled once - a forced trip throws him, a forced pass leaves him; never two rolls on
// the same man), Switch (two real bodies exchanged in one call, the ball stays with its holder; the game's toasts for
// nobody looked at / too far; refused on a dribbling teammate), the Awakening (empty hands), Brothers (the friend is a
// cosmetic actor - never an athlete; two points through one transaction), Imagination (three points, the last landing
// beyond the arc), a determinism hash, no leaks.
//   node tools/anime-test.mjs play-switcher
import { makeSim } from './harness.js';
import { probeAt, refusedOrPunish } from './q14-probe.js';
import { EV, PROT, ACT } from '../play/contracts.js';
import { rimOf } from '../play/shoot.js';
import { DEV } from '../balance.js';
import '../styles/switcher/index.js';
import { CDASH, SWITCH, AWAKEN, BROTHERS, IMAGINE, RNG } from '../styles/switcher/config.js';

const NO_STOP = { stopAtOver: false };
const IDLE = { read: () => ({ dir: { x: 0, y: 0 }, moves: [], arrows: [] }) };
const r3 = (x) => (x == null ? x : Math.round(x * 1000) / 1000);
const D2 = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
const withDev = async (fn) => { const was = DEV.on; DEV.on = true; try { return await fn(); } finally { DEV.on = was; } };

function listen(sim, types) {
  const got = [];
  const offs = types.map((ty) => sim.layer.bus.on(ty, (e) => got.push({ type: ty, t: sim.play.now(), ...e })));
  got.off = () => offs.forEach((o) => o());
  got.of = (ty, f = () => true) => got.filter((e) => e.type === ty && f(e));
  return got;
}
function guard(sim) {
  const G = { frames: 0, twoHolders: 0, balls: 0, bad: null, out: 0 };
  sim.hooks.frame.push(() => {
    G.frames++;
    const holders = sim.world.athletes.filter((a) => a.ball);
    if (holders.length > 1) G.twoHolders++;
    if (holders.length + sim.balls.filter((b) => !b.heldBy && !b.test).length > 1) G.balls++;
    const B = sim.layer.engine.bounds();
    for (const a of sim.world.athletes) if (a.pos.x < B.x0 - 0.5 || a.pos.x > B.x1 + 0.5 || a.pos.y < B.y0 - 0.5 || a.pos.y > B.y1 + 0.5) G.out++;
    const I = sim.play.ball.integrity();
    if (!I.ok && !G.bad) G.bad = { t: r3(sim.world.time), problems: I.problems.slice(0, 3) };
  });
  G.ok = () => G.twoHolders === 0 && G.balls === 0 && !G.bad && G.out === 0 && sim.play.integrity.twoHolders === 0;
  G.brief = () => ({ frames: G.frames, twoHolders: G.twoHolders, extraBalls: G.balls, out: G.out, bad: G.bad });
  return G;
}
const place = (sim, p, x, y, face = 0) => { sim.layer.engine.blink(p, x, y, { anywhere: true, stop: true, face }); p.vel.x = p.vel.y = 0; p.facing = p.bodyFacing = face; };
async function court({ seed = 7, ball = true, at = { d: 20, s: 0 }, others = [] } = {}, fn) {
  const sim = await makeSim({ seed, mode: 'practice', play: true, you: { style: 'switcher', ball, brain: 'idle' } });
  try {
    const p = sim.you; p.animeTeam = 0;
    const L = sim.layer, E = L.engine, h = E.attackHoop(p), pl = sim.play;
    const pos = (o) => ({ x: h.x + h.dir * o.d, y: h.y + (o.s || 0) });
    const out = { sim, p, L, E, h, pl, pos };
    for (const o of others) {
      const a = sim.add({ name: o.name, x: pos(o).x, y: pos(o).y, brain: o.brain || 'idle', ball: false, facing: 0 });
      a.animeTeam = o.team ?? 1; out[o.name] = a;
    }
    sim.run(0.1, null, NO_STOP);
    const toward = (a, b) => Math.atan2(b.y - a.y, b.x - a.x);
    out.put = (who, o) => place(sim, who, pos(o).x, pos(o).y, o.face ?? toward(pos(o), who === p ? rimOf(h) : p.pos));
    out.put(p, at);
    for (const o of others) out.put(out[o.name], o);
    sim.run(0.05, null, NO_STOP);
    out.G = guard(sim);
    out.rimD = (who = p) => D2(who.pos, rimOf(h));
    out.slot = (k = 'a1') => L.abilities.current(p, k) ?? null;
    out.awaken = () => { L.meters.add(p, 'awaken', 1); const r = L.activate(p, 'awaken'); sim.run(0.05, null, NO_STOP); return r; };
    out.leaks = () => leaks(out);
    out.rimAim = (who = p) => { const c = rimOf(h); return Math.atan2(c.y - who.pos.y, c.x - who.pos.x); };
    out.faceTo = (who, pt) => { who.facing = who.bodyFacing = Math.atan2(pt.y - who.pos.y, pt.x - who.pos.x); };
    return await fn(out);
  } finally { sim.dispose(); }
}
function leaks(o) {
  const { sim, p, L, pl } = o, out = [];
  for (const a of sim.world.athletes) for (const s of a.anime?.statuses || []) if ((String(s.source || '').startsWith('switcher.') || String(s.id).startsWith('switcher.')) && s.cat !== 'stun') out.push(`${a.name}:${s.id}`);
  for (const a of sim.world.athletes) for (const w of a.play?.prot || []) if (String(w.source || '').startsWith('switcher.') || String(w.act || '').includes('switcher.')) out.push(`${a.name}:prot:${w.cat}`);
  if ((p.play?.runs || []).some((r) => !r.done && String(r.id).startsWith('ability:switcher.'))) out.push('slot');
  if (L.abilities.running(p).some((r) => r.ab.id.startsWith('switcher.') && !r.done)) out.push('run');
  if (p.noCatch) out.push('noCatch');
  if ((pl?.actors?.of?.(p) || []).some((A) => A.kind === 'cine' && A.state !== 'ended')) out.push('friend');
  return out;
}
const act = (o, slot, intent = {}) => o.L.activate(o.p, slot, intent);
async function inMatch(fn) {
  const sim = await makeSim({ seed: 7, mode: 'practice', play: true, you: { style: 'switcher', ball: false, brain: 'idle' } });
  const m = sim.play.match.start({ mode: '1v1', sim, brainFor: () => IDLE }); sim.match = m;
  try {
    sim.until(() => m.state === 'live', 5);
    const p = sim.you, L = sim.layer, E = L.engine, pl = sim.play, h = E.attackHoop(p), A = E.opponentsOf(p)[0];
    return await fn({ sim, m, p, L, E, pl, h, A });
  } finally { m?.stop(); sim.match = null; sim.dispose(); }
}

export const tests = {
  // ---------------------------------------------------------------- Cursed Dash
  async cursedDash() {
    const run = async (force, ball = true) => court({ ball, at: { d: 44, s: 0 }, others: [{ name: 'A', d: 30, s: 0.5 }, { name: 'B', d: 20, s: 18 }] }, async (o) => {
      const { sim, p, L, pl, A, B, G } = o;
      if (force) L.rng.force(p, RNG.trip, force);
      const ev = listen(sim, ['switcher:dash', 'play:ragdoll.start']);
      const from = { x: p.pos.x, y: p.pos.y };
      const r = act(o, 'a1', { aim: o.rimAim() });
      sim.run(0.1, null, NO_STOP);
      const prot = !!pl.protect.has(p, PROT.STEAL);
      sim.run(CDASH.dur + 0.3, null, NO_STOP);
      ev.off();
      const met = ev.of('switcher:dash', (e) => e.stage === 'trip' || e.stage === 'pass').map((e) => `${e.victim?.name}:${e.stage}`);
      return { r: r.ok ? 'ok' : r.reason, prot, moved: r3(D2(from, p.pos)), met, fell: ev.of('play:ragdoll.start', (e) => e.who === A).length, ball: !!p.ball, leaks: o.leaks(), guard: G.ok() };
    });
    const trip = await withDev(() => run('trip')), pass = await withDev(() => run('pass')), free = await run(null, false);
    const ok = trip.r === 'ok' && trip.prot && trip.moved > CDASH.dist * 0.8 && trip.met.length === 1 && trip.met[0] === 'A:trip' && trip.fell === 1 && trip.ball && trip.leaks.length === 0 && trip.guard
      && pass.met.length === 1 && pass.met[0] === 'A:pass' && pass.fell === 0
      && free.r === 'ok' && !free.prot && free.moved > CDASH.dist * 0.8 && !free.ball;
    return { ok, trip, pass: { met: pass.met, fell: pass.fell }, free: { r: free.r, moved: free.moved } };
  },
  // ---------------------------------------------------------------- Switch
  async switchPlaces() {
    return court({ at: { d: 30, s: 10 }, others: [{ name: 'M', d: 8, s: -6, team: 0 }, { name: 'A', d: 20, s: 20 }] }, async (o) => {
      const { sim, p, pl, M, G } = o;
      o.faceTo(p, M.pos);
      const a0 = { x: p.pos.x, y: p.pos.y }, b0 = { x: M.pos.x, y: M.pos.y };
      const ev = listen(sim, ['switcher:switch', 'space:swap']);
      const r = act(o, 'a2', {});
      sim.run(0.3, null, NO_STOP);
      ev.off();
      const swapped = D2(p.pos, b0) < 0.6 && D2(M.pos, a0) < 0.6;
      const kept = !!p.ball && !M.ball;
      // nobody looked at / too far / a dribbling teammate
      const look = await court({ at: { d: 30, s: 10 }, others: [{ name: 'M', d: 8, s: -6, team: 0 }] }, async (q) => { q.faceTo(q.p, { x: q.p.pos.x - (q.M.pos.x - q.p.pos.x), y: q.p.pos.y - (q.M.pos.y - q.p.pos.y) }); return act(q, 'a2', {}).reason; });
      const far = await court({ at: { d: 75, s: 0 }, others: [{ name: 'M', d: 8, s: 0, team: 0 }] }, async (q) => { q.faceTo(q.p, q.M.pos); return act(q, 'a2', {}).reason; });
      const drib = await court({ ball: false, at: { d: 30, s: 10 }, others: [{ name: 'M', d: 20, s: -6, team: 0 }] }, async (q) => {
        q.pl.ball.restart(q.M, { why: 'test' }); q.sim.run(0.05, null, NO_STOP);
        q.pl.input.press(q.M, ACT.DRIBBLE, { dir: { x: 0, y: 1 } }); q.sim.run(0.05, null, NO_STOP);
        q.faceTo(q.p, q.M.pos);
        return { dribbling: q.pl.actions.is(q.M, ACT.DRIBBLE), r: act(q, 'a2', {}).reason };
      });
      const ok = r.ok && swapped && kept && ev.of('space:swap').length === 1 && ev.of('switcher:switch', (e) => e.stage === 'swap').length === 1
        && look === SWITCH.look && far === SWITCH.far && (!drib.dribbling || drib.r === SWITCH.dribbling) && o.leaks().length === 0 && G.ok();
      return { ok, r: r.ok ? 'ok' : r.reason, swapped, kept, look, far, drib };
    });
  },
  // ---------------------------------------------------------------- the Awakening and Brothers / Imagination
  async awakenNoBall() {
    return court({ ball: false, at: { d: 26, s: 0 }, others: [{ name: 'A', d: 40, s: 10 }] }, async (o) => {
      const { sim, p, pl } = o;
      const r = o.awaken();
      sim.run(AWAKEN.hold + 0.1, null, NO_STOP);
      const off = [o.slot('a1'), o.slot('a2')];
      pl.ball.restart(p, { why: 'test' }); sim.run(0.05, null, NO_STOP);
      const on = [o.slot('a1'), o.slot('a2')];
      const held = await court({ at: { d: 26, s: 0 } }, async (q) => q.awaken());
      const ok = r.ok && off[0] === 'switcher.cursedDash' && off[1] === 'switcher.switch' && on[0] === 'switcher.brothers' && on[1] === 'switcher.imagination' && !held.ok;
      return { ok, r: r.ok ? 'ok' : r.reason, off, on, held: held.reason };
    });
  },
  // q14-protect3 (n4 / n22): Brothers' steal frames go on INTO its dunk (an ability steal there is refused - it was
  // open between the slot's release and the rim); the dunk itself stays the ordinary dunk resolution, so an ordinary
  // jump block is open (docs/anime/switcher.md "Brothers' dunk goes through the ordinary dunk resolution")
  async brothersDunkSteals() {
    return inMatch(async ({ sim, m, p, L, pl, h, A }) => {
      pl.ball.restart(A, { why: 'test' }); sim.run(0.05, null, NO_STOP);
      L.meters.add(p, 'awaken', 1); L.activate(p, 'awaken'); sim.run(AWAKEN.hold + 0.25, null, NO_STOP);
      pl.ball.restart(p, { why: 'test' }); sim.run(0.05, null, NO_STOP);
      place(sim, p, h.x + h.dir * 30, h.y + 4, h.dir > 0 ? Math.PI : 0); place(sim, A, h.x + h.dir * 40, h.y - 20, 0);
      sim.run(0.05, null, NO_STOP);
      m.needClear = [false, false];
      const pr = probeAt(sim, p, A);
      const r = L.activate(p, 'a1', {});
      sim.run(4, null, NO_STOP); pr.off();
      const ok = r.ok && pr.seen && refusedOrPunish(pr.ordinarySteal) && pr.abilitySteal === 'refused' && pr.ordinaryBlock === 'open';
      return { ok, r: r.ok || r.reason, probe: pr };
    });
  },
  async brothersDunk() {
    const run = async ({ deep = false } = {}) => inMatch(async ({ sim, m, p, L, E, pl, h, A }) => {
      pl.ball.restart(A, { why: 'test' }); sim.run(0.05, null, NO_STOP);
      L.meters.add(p, 'awaken', 1); L.activate(p, 'awaken'); sim.run(AWAKEN.hold + 0.25, null, NO_STOP);
      pl.ball.restart(p, { why: 'test' }); sim.run(0.05, null, NO_STOP);
      place(sim, p, h.x + h.dir * (deep ? BROTHERS.half + 8 : 30), h.y + 4, h.dir > 0 ? Math.PI : 0); place(sim, A, h.x + h.dir * 40, h.y - 20, 0);
      sim.run(0.05, null, NO_STOP);
      m.needClear = [false, false];
      const team = m.teamOf(p), s0 = [...m.score], n0 = sim.world.athletes.length;
      const G = guard(sim);
      const ev = listen(sim, ['switcher:bros', 'switcher:clap', 'score:award', 'actor:spawn']);
      const r = L.activate(p, 'a1', {});
      sim.run(0.2, null, NO_STOP);
      const actors = (pl.actors?.of?.(p) || []).filter((x) => x.kind === 'cine').length, n1 = sim.world.athletes.length;
      sim.run(4, null, NO_STOP);
      ev.off();
      return { r: r.ok ? 'ok' : r.reason, team, actors, athletes: [n0, n1], swaps: ev.of('switcher:clap').length, gain: [m.score[0] - s0[0], m.score[1] - s0[1]], awards: ev.of('score:award').map((e) => e.pts), uses: L.abilities.usesLeft(p, 'switcher.brothers'), leaks: leaks({ sim, p, L, pl }), guard: G.ok(), stages: ev.of('switcher:bros').map((e) => e.stage) };
    });
    const a = await run(), deep = await run({ deep: true });
    const ok = a.r === 'ok' && a.actors === 1 && a.athletes[0] === a.athletes[1] && a.swaps === BROTHERS.swaps && a.awards.length === 1 && a.awards[0] === BROTHERS.pts && a.gain[a.team] === BROTHERS.pts && a.uses === 0 && a.leaks.length === 0 && a.guard
      && deep.r === BROTHERS.far;
    return { ok, a, deep: deep.r };
  },
  async imaginationThree() {
    return inMatch(async ({ sim, m, p, L, E, pl, h, A }) => {
      pl.ball.restart(A, { why: 'test' }); sim.run(0.05, null, NO_STOP);
      L.meters.add(p, 'awaken', 1); L.activate(p, 'awaken'); sim.run(AWAKEN.hold + 0.25, null, NO_STOP);
      pl.ball.restart(p, { why: 'test' }); sim.run(0.05, null, NO_STOP);
      place(sim, p, h.x + h.dir * 40, h.y + 6, h.dir > 0 ? Math.PI : 0); place(sim, A, h.x + h.dir * 40, h.y - 20, 0);
      sim.run(0.05, null, NO_STOP);
      m.needClear = [false, false];
      const team = m.teamOf(p), s0 = [...m.score];
      const G = guard(sim);
      const ev = listen(sim, ['switcher:imag', 'switcher:clap', 'score:award']);
      const r = L.activate(p, 'a2', {});
      sim.run(IMAGINE.swaps * (IMAGINE.run + 0.02) + 0.2, null, NO_STOP);
      const rel = ev.of('switcher:imag', (e) => e.stage === 'release')[0];
      sim.run(IMAGINE.T + 0.6, null, NO_STOP);
      ev.off();
      const gain = m.score[team] - s0[team];
      const ok = r.ok && ev.of('switcher:clap').length >= IMAGINE.swaps && !!rel && rel.D >= 22 && gain === IMAGINE.pts && ev.of('score:award').length === 1 && L.abilities.usesLeft(p, 'switcher.imagination') === 0 && leaks({ sim, p, L, pl }).length === 0 && G.ok();
      return { ok, r: r.ok ? 'ok' : r.reason, claps: ev.of('switcher:clap').length, relD: rel?.D ?? null, gain, stages: ev.of('switcher:imag').map((e) => e.stage) };
    });
  },
  // ---------------------------------------------------------------- determinism, leaks
  async determinismHash() {
    const once = async () => court({ seed: 11, at: { d: 44, s: -2 }, others: [{ name: 'A', d: 30, s: -1.5 }, { name: 'M', d: 12, s: 10, team: 0 }] }, async (o) => {
      const { sim, p, pl, M } = o;
      const ev = listen(sim, ['switcher:dash', 'switcher:switch', 'switcher:clap', 'space:swap']);
      act(o, 'a1', { aim: o.rimAim() }); sim.run(CDASH.dur + 0.3, null, NO_STOP);
      o.faceTo(p, M.pos); act(o, 'a2', {}); sim.run(0.4, null, NO_STOP);
      pl.ball.restart(M, { why: 'test' }); sim.run(0.05, null, NO_STOP);
      o.awaken(); sim.run(AWAKEN.hold + 0.2, null, NO_STOP);
      ev.off();
      const log = ev.map((e) => `${e.type}:${e.stage || ''}:${r3(e.t)}`);
      for (const a of sim.world.athletes) log.push(`${a.name}:${r3(a.pos.x)},${r3(a.pos.y)}`);
      let hsh = 2166136261;
      for (const ch of log.join('|')) { hsh ^= ch.charCodeAt(0); hsh = Math.imul(hsh, 16777619) >>> 0; }
      return { hsh, n: log.length };
    });
    const a = await once(), b = await once();
    return { ok: a.hsh === b.hsh && a.n > 6, a, b };
  },
  async noLeaks() {
    return court({ ball: false, at: { d: 30, s: 0 }, others: [{ name: 'A', d: 24, s: 2 }] }, async (o) => {
      const { sim, p, pl, L, A, G } = o;
      // Cursed Dash knocked down mid-way
      act(o, 'a1', { aim: o.rimAim() }); sim.run(0.15, null, NO_STOP);
      L.engine.knockdown(p, 1, null, { by: A, source: 'test' }); sim.run(2.5, null, NO_STOP);
      const a = o.leaks();
      // Brothers cut by the Awakening's end: the friend goes with it
      o.awaken(); sim.run(AWAKEN.hold + 0.2, null, NO_STOP);
      pl.ball.restart(p, { why: 'test' }); o.put(p, { d: 30, s: 0 }); sim.run(0.05, null, NO_STOP);
      act(o, 'a1', {}); sim.run(0.3, null, NO_STOP);
      L.engine.knockdown(p, 1, null, { by: A, source: 'test' }); sim.run(4, null, NO_STOP);
      const b = o.leaks();
      L.meters.endAwaken(p, 'test'); sim.run(0.3, null, NO_STOP);
      const ok = a.length === 0 && b.length === 0 && !p.noCatch && !pl.ball.state().reserved && o.leaks().length === 0 && G.ok();
      return { ok, a, b, guard: G.brief() };
    });
  },
};
