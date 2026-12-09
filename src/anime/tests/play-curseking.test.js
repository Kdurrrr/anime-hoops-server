// CURSE KING on the play layer (request 11 §23; docs/anime/curseking.md): Rebound (a missed shot of his team flies
// into his hands; an enemy's miss or no shot is refused; the key becomes Slash Layup, refused beyond the arc), World
// Red Slash (the men near him cut, the far one not, he is back where he started with the ball), Dismantle (a shot in
// the hands cut out by an ability block and the shooter stunned; a pass just thrown cut loose; nothing to cut:
// refused), Red Line Dribble (four legs; in range the key becomes Red Line Shot, out of range it does not), Red Line
// Shot (the step back, the release, blockable in the hands), the Awakening (with the ball), The King of Curses (the
// men near thrown, the buff and the steal frames for 20 s, once), Cleave Throw (the points through one transaction,
// the man near thrown), the Malevolent Dunk (three points, the man thrown, the refusals), MALEVOLENT VISION (the caps,
// the kneel), a determinism hash, no leaks.
//   node tools/anime-test.mjs play-curseking
import { makeSim } from './harness.js';
import { EV, PROT, ACT } from '../play/contracts.js';
import { rimOf, launch, flightTime } from '../play/shoot.js';
import { DEV } from '../balance.js';
import { P } from '../parity/index.js';
import { getAbility } from '../core/ability.js';
import '../styles/curseking/index.js';
import { REBOUND, SLASH, WSLASH, DISMANTLE, RLD, RLS, AWAKEN, KING, CLEAVE, MDUNK, MALEVOLENT, STATUS, RNG } from '../styles/curseking/config.js';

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
  const sim = await makeSim({ seed, mode: 'practice', play: true, you: { style: 'curseking', ball, brain: 'idle' } });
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
    out.faceTo = (who, pt) => { who.facing = who.bodyFacing = Math.atan2(pt.y - who.pos.y, pt.x - who.pos.x); };
    // a shot by `who` that misses (off the front of the rim), released from where he stands
    out.miss = (who, off = 2.2) => {
      const c = rimOf(h), u = { x: (c.x - who.pos.x) / D2(c, who.pos), y: (c.y - who.pos.y) / D2(c, who.pos) };
      const R = { x: who.pos.x + u.x * 0.4, y: who.pos.y + u.y * 0.4, z: 8 };
      return launch(pl, who, { R, T: { x: c.x - u.x * off, y: c.y - u.y * off, z: c.z }, tau: flightTime(D2(c, R)), hoop: h, kind: 'test' });
    };
    return await fn(out);
  } finally { sim.dispose(); }
}
const KEEP = [STATUS.zone, STATUS.king];
function leaks(o) {
  const { sim, p, L } = o, out = [];
  for (const a of sim.world.athletes) for (const s of a.anime?.statuses || []) if ((String(s.source || '').startsWith('curseking.') || String(s.id).startsWith('curseking.')) && s.cat !== 'stun' && !KEEP.includes(s.id)) out.push(`${a.name}:${s.id}`);
  for (const a of sim.world.athletes) for (const w of a.play?.prot || []) if ((String(w.source || '').startsWith('curseking.') || String(w.act || '').includes('curseking.')) && !String(w.source || '').startsWith(STATUS.king)) out.push(`${a.name}:prot:${w.cat}`);
  if ((p.play?.runs || []).some((r) => !r.done && String(r.id).startsWith('ability:curseking.'))) out.push('slot');
  if (L.abilities.running(p).some((r) => r.ab.id.startsWith('curseking.') && !r.done)) out.push('run');
  if (p.noCatch) out.push('noCatch');
  if ((L.visibility?.effectsFor?.(p) || []).some((e) => String(e.source || '').startsWith('curseking.'))) out.push('domain');
  return out;
}
const act = (o, slot, intent = {}) => o.L.activate(o.p, slot, intent);
const stunned = (q) => (q.anime?.statuses || []).some((s) => s.cat === 'stun');
const statusOf = (q, id) => (q.anime?.statuses || []).find((s) => s.id === id) || null;
const ragdolled = (pl, q) => (pl.ragdoll?.active?.() || []).includes(q);
async function inMatch(fn) {
  const sim = await makeSim({ seed: 7, mode: 'practice', play: true, you: { style: 'curseking', ball: false, brain: 'idle' } });
  const m = sim.play.match.start({ mode: '1v1', sim, brainFor: () => IDLE }); sim.match = m;
  try {
    sim.until(() => m.state === 'live', 5);
    const p = sim.you, L = sim.layer, E = L.engine, pl = sim.play, h = E.attackHoop(p), A = E.opponentsOf(p)[0];
    return await fn({ sim, m, p, L, E, pl, h, A });
  } finally { m?.stop(); sim.match = null; sim.dispose(); }
}

export const tests = {
  // ---------------------------------------------------------------- Rebound -> Slash Layup
  async reboundSlash() {
    return court({ ball: false, at: { d: 12, s: 8 }, others: [{ name: 'M', d: 22, s: -4, team: 0 }, { name: 'A', d: 30, s: 20 }] }, async (o) => {
      const { sim, p, pl, M, G } = o;
      const none = act(o, 'a1', { noWindow: true });                   // (request 14: without noWindow it opens a window)
      pl.ball.restart(M, { why: 'test' }); sim.run(0.05, null, NO_STOP);
      const sh = o.miss(M);
      sim.until(() => { const b = pl.ball.state().ball; return !!b && !!b.shot?.judged; }, 3);
      sim.run(0.15, null, NO_STOP);
      const ev = listen(sim, ['curseking:reb', 'curseking:slash']);
      const r = act(o, 'a1', {});
      sim.run(REBOUND.wind + REBOUND.maxT + 0.1, null, NO_STOP);
      const got = !!p.ball, slot = o.slot('a1');
      o.put(p, { d: 14, s: 4 }); sim.run(0.05, null, NO_STOP);
      const s = act(o, 'a1', {});
      sim.run(SLASH.maxT + 2.4, null, NO_STOP);
      ev.off();
      const stages = ev.of('curseking:slash').map((e) => e.stage);
      // an enemy's miss is not his
      const theirs = await court({ ball: false, at: { d: 12, s: 8 }, others: [{ name: 'A', d: 22, s: -4 }] }, async (q) => {
        q.pl.ball.restart(q.A, { why: 'test' }); q.sim.run(0.05, null, NO_STOP);
        q.miss(q.A);
        q.sim.until(() => !!q.pl.ball.state().ball?.shot?.judged, 3); q.sim.run(0.15, null, NO_STOP);
        return act(q, 'a1', { noWindow: true }).reason;   // (request 14: without noWindow it opens a window)
      });
      // beyond the arc the Slash Layup is refused
      const deep = await court({ ball: false, at: { d: 12, s: 8 }, others: [{ name: 'M', d: 22, s: -4, team: 0 }] }, async (q) => {
        q.pl.ball.restart(q.M, { why: 'test' }); q.sim.run(0.05, null, NO_STOP);
        q.miss(q.M);
        q.sim.until(() => !!q.pl.ball.state().ball?.shot?.judged, 3); q.sim.run(0.15, null, NO_STOP);
        act(q, 'a1', {}); q.sim.run(REBOUND.wind + REBOUND.maxT + 0.1, null, NO_STOP);
        q.put(q.p, { d: 30, s: 0 }); q.sim.run(0.05, null, NO_STOP);
        return { slot: q.slot('a1'), r: act(q, 'a1', {}).reason };
      });
      const ok = !none.ok && none.reason === REBOUND.none && sh.ok && r.ok && got && slot === 'curseking.slashLayup' && s.ok && stages.includes('layup')
        && theirs === REBOUND.none && deep.slot === 'curseking.slashLayup' && deep.r === SLASH.arc && o.leaks().length === 0 && G.ok();
      return { ok, none: none.reason, r: r.ok ? 'ok' : r.reason, got, slot, s: s.ok ? 'ok' : s.reason, stages, theirs, deep };
    });
  },
  // ---------------------------------------------------------------- World Red Slash
  async worldSlashCuts() {
    return court({ at: { d: 26, s: 0 }, others: [{ name: 'A', d: 21, s: 2 }, { name: 'B', d: 30, s: -8 }, { name: 'C', d: 10, s: 22 }] }, async (o) => {
      const { sim, p, pl, A, B, C, G } = o;
      const home = { x: p.pos.x, y: p.pos.y };
      const ev = listen(sim, ['curseking:wslash', 'curseking:stun']);
      const r = act(o, 'a1', {});
      sim.run(0.08, null, NO_STOP);
      const prot = !!pl.protect.has(p, PROT.STEAL);
      sim.run(WSLASH.per * WSLASH.max + 0.3, null, NO_STOP);
      ev.off();
      const cut = ev.of('curseking:wslash', (e) => e.stage === 'cut').map((e) => e.victim?.name);
      const hit = ev.of('curseking:stun', (e) => e.stage === 'hit').map((e) => e.victim?.name);
      const back = D2(home, p.pos);
      const near = await court({ at: { d: 26, s: 0 }, others: [{ name: 'A', d: 5, s: 20 }] }, async (q) => act(q, 'a1', {}).reason);
      const ok = r.ok && prot && cut.includes('A') && cut.includes('B') && !cut.includes('C') && hit.includes('A') && hit.includes('B') && !hit.includes('C') && back < 0.5 && !!p.ball && near === WSLASH.near && o.leaks().length === 0 && G.ok();
      return { ok, r: r.ok ? 'ok' : r.reason, prot, cut, hit, back: r3(back), ball: !!p.ball, near };
    });
  },
  // ---------------------------------------------------------------- Dismantle
  async dismantleShot() {
    return withDev(() => court({ ball: false, at: { d: 30, s: 10 }, others: [{ name: 'A', d: 22, s: 0 }] }, async (o) => {
      const { sim, p, pl, A, G } = o;
      const none = act(o, 'a2', { noWindow: true });
      pl.ball.restart(A, { why: 'test' }); sim.run(0.05, null, NO_STOP);
      // A attacks the other hoop in practice? He shoots at the nearest one - whichever it is, the cut does not care
      const ev = listen(sim, [EV.BLOCK, 'curseking:dism']);
      pl.input.press(A, ACT.SHOOT, {});
      sim.until(() => !!pl.shoot.blockableNow(A), 0.6);
      const r = act(o, 'a2', {});
      sim.run(DISMANTLE.hold + 0.2, null, NO_STOP);
      ev.off();
      const blocks = ev.of(EV.BLOCK).map((e) => ({ ab: e.ability, who: e.who?.name }));
      const ok = !none.ok && none.reason === DISMANTLE.none && r.ok && blocks.length === 1 && blocks[0].ab === true && blocks[0].who === p.name && !A.ball && stunned(A) && o.leaks().length === 0 && G.ok();
      return { ok, none: none.reason, r: r.ok ? 'ok' : r.reason, blocks, Aball: !!A.ball, stunned: stunned(A), stages: ev.of('curseking:dism').map((e) => e.stage) };
    }));
  },
  async dismantlePass() {
    return court({ ball: false, at: { d: 30, s: 10 }, others: [{ name: 'A', d: 22, s: 0 }, { name: 'B', d: 22, s: -20 }] }, async (o) => {
      const { sim, p, pl, A, B, G } = o;
      B.animeTeam = 1;
      pl.ball.restart(A, { why: 'test' }); sim.run(0.05, null, NO_STOP);
      const ev = listen(sim, ['curseking:dism', EV.LOOSE]);
      const s = pl.input.press(A, ACT.PASS, { aim: Math.atan2(B.pos.y - A.pos.y, B.pos.x - A.pos.x) });
      sim.until(() => !!pl.ball.flight(), 1.0);
      const flying = !!pl.ball.flight();
      const r = act(o, 'a2', {});
      sim.run(0.5, null, NO_STOP);
      ev.off();
      const cut = ev.of('curseking:dism', (e) => e.stage === 'cut').length, loose = ev.of(EV.LOOSE, (e) => e.who === p).length;
      const ok = s.ok && flying && r.ok && cut === 1 && loose === 1 && !B.ball && o.leaks().length === 0 && G.ok();
      return { ok, s: s.ok, flying, r: r.ok ? 'ok' : r.reason, cut, loose, B: !!B.ball, holder: pl.holder()?.name ?? null };
    });
  },
  // ---------------------------------------------------------------- Red Line Dribble -> Red Line Shot
  async redLine() {
    const run = async (force, aim = null) => withDev(() => court({ at: { d: 38, s: 0 }, others: [{ name: 'A', d: 10, s: 24 }] }, async (o) => {
      const { sim, p, L, pl, h, G } = o;
      L.rng.force(p, RNG.rls, force);
      const ev = listen(sim, ['curseking:rld', 'curseking:rls']);
      const d0 = o.rimD();
      const r = act(o, 'a2', aim == null ? {} : { aim });
      sim.run(0.1, null, NO_STOP);
      const prot = !!pl.protect.has(p, PROT.STEAL);
      sim.run(RLD.legs * RLD.legT + 0.3, null, NO_STOP);
      const d1 = o.rimD(), slot = o.slot('a2');
      let s = null, back = null;
      if (slot === 'curseking.redLineShot') {
        const before = o.rimD();
        s = act(o, 'a2', {});
        sim.run(0.05, null, NO_STOP);
        back = o.rimD() - before;
        sim.run(4, null, NO_STOP);
      }
      ev.off();
      return { r: r.ok ? 'ok' : r.reason, prot, d0: r3(d0), d1: r3(d1), legs: ev.of('curseking:rld', (e) => e.stage === 'leg').length, slot, s: s ? (s.ok ? 'ok' : s.reason) : null, back: r3(back), stages: ev.of('curseking:rls').map((e) => e.stage), leaks: o.leaks(), guard: G.ok() };
    }));
    const make = await run('make'), miss = await run('miss');
    // sideways (along the baseline-parallel line far from the rim): it ends out of range, no Red Line Shot
    const wide = await court({ at: { d: 38, s: 0 } }, async (o) => {
      const { sim } = o;
      const r = act(o, 'a2', { aim: Math.atan2(1, 0) });
      sim.run(RLD.legs * RLD.legT + 0.3, null, NO_STOP);
      return { r: r.ok, d: r3(o.rimD()), slot: o.slot('a2') };
    });
    const ok = make.r === 'ok' && make.prot && make.legs === RLD.legs && make.d0 - make.d1 > RLD.legs * RLD.legD * 0.7 && make.slot === 'curseking.redLineShot' && make.s === 'ok' && make.back > RLS.back * 0.7
      && make.stages.includes('make') && miss.stages.includes('miss') && make.leaks.length === 0 && make.guard
      && wide.r && wide.d > RLD.range && wide.slot === 'curseking.redLineDribble';
    return { ok, make, miss: miss.stages, wide };
  },
  // the held ball through the step-back jump: a man jumping right there blocks it
  async redLineShotBlockable() {
    return withDev(() => court({ at: { d: 38, s: 0 }, others: [{ name: 'B', d: 10, s: 24 }] }, async (o) => {
      const { sim, p, pl, h, B } = o;
      act(o, 'a2', {}); sim.run(RLD.legs * RLD.legT + 0.3, null, NO_STOP);
      const c = rimOf(h), u = { x: (c.x - p.pos.x) / o.rimD(), y: (c.y - p.pos.y) / o.rimD() };
      // he will land RLS.back behind: the jumper waits 1.5 ft in front of that spot
      const spot = { x: p.pos.x - u.x * (RLS.back - 1.5), y: p.pos.y - u.y * (RLS.back - 1.5) };
      place(sim, B, spot.x, spot.y, Math.atan2(-u.y, -u.x)); sim.run(0.02, null, NO_STOP);
      const ev = listen(sim, [EV.BLOCK, 'curseking:rls']);
      pl.input.press(B, ACT.JUMP, {});
      sim.run(0.08, null, NO_STOP);
      const s = act(o, 'a2', {});
      sim.run(3, null, NO_STOP);
      ev.off();
      const ok = s.ok && ev.of(EV.BLOCK).length === 1 && !ev.of('curseking:rls').some((e) => e.stage === 'make');
      return { ok, s: s.ok ? 'ok' : s.reason, blocks: ev.of(EV.BLOCK).length, stages: ev.of('curseking:rls').map((e) => e.stage) };
    }));
  },
  // ---------------------------------------------------------------- the Awakening (with the ball) and The King of Curses
  async awakenKing() {
    return court({ at: { d: 26, s: 0 }, others: [{ name: 'A', d: 20, s: 3 }, { name: 'B', d: 40, s: -12 }] }, async (o) => {
      const { sim, p, pl, L, A, B, G } = o;
      const off = await court({ ball: false, at: { d: 26, s: 0 } }, async (q) => q.awaken().reason);
      const r = o.awaken();
      sim.run(AWAKEN.hold + 0.1, null, NO_STOP);
      const slots = [o.slot('a1'), o.slot('a2'), o.slot('a3')];
      o.put(A, { d: 20, s: 3 }); sim.run(0.05, null, NO_STOP);
      const run0 = P('move.ballRun', p);
      const ev = listen(sim, ['curseking:king', 'play:ragdoll.start']);
      const k = act(o, 'a1', {});
      sim.run(0.4, null, NO_STOP);
      const thrown = new Set(ev.of('play:ragdoll.start').map((e) => e.who?.name));
      const run1 = P('move.ballRun', p), prot = !!pl.protect.has(p, PROT.STEAL), st = !!statusOf(p, STATUS.king);
      const uses = L.abilities.usesLeft(p, 'curseking.kingOfCurses');
      sim.run(KING.dur + 0.5, null, NO_STOP);
      ev.off();
      const after = { prot: !!pl.protect.has(p, PROT.STEAL), st: !!statusOf(p, STATUS.king) };
      const ok = r.ok && off && slots[0] === 'curseking.kingOfCurses' && slots[1] === 'curseking.cleaveThrow' && slots[2] === 'curseking.malevolentDunk'
        && k.ok && thrown.has('A') && thrown.has('B') && Math.abs(run1 - run0 * KING.run) < 1e-6 && prot && st && uses === 0 && !after.prot && !after.st && !!p.ball && G.ok();
      return { ok, off, r: r.ok ? 'ok' : r.reason, slots, k: k.ok ? 'ok' : k.reason, thrown: [...thrown], run: [r3(run0), r3(run1)], prot, st, uses, after };
    });
  },
  // ---------------------------------------------------------------- Cleave Throw (a match: the transaction awards)
  async cleaveThrow() {
    return inMatch(async ({ sim, m, p, L, pl, h, A }) => {
      pl.ball.restart(p, { why: 'test' }); sim.run(0.05, null, NO_STOP);
      L.meters.add(p, 'awaken', 1); L.activate(p, 'awaken'); sim.run(AWAKEN.hold + 0.25, null, NO_STOP);
      place(sim, p, h.x + h.dir * 28, h.y, h.dir > 0 ? Math.PI : 0); place(sim, A, h.x + h.dir * 24, h.y + 2, 0);
      sim.run(0.05, null, NO_STOP);
      m.needClear = [false, false];
      const team = m.teamOf(p), s0 = [...m.score];
      const ev = listen(sim, ['curseking:cleave', 'score:award']);
      const r = L.activate(p, 'a2', {});
      sim.run(CLEAVE.dribble + CLEAVE.T + 0.6, null, NO_STOP);
      ev.off();
      const thrown = ev.of('curseking:cleave', (e) => e.stage === 'release')[0]?.n ?? 0;
      const gain = m.score[team] - s0[team], awards = ev.of('score:award').length;
      const ok = r.ok && gain === 3 && awards === 1 && thrown === 1 && L.abilities.usesLeft(p, 'curseking.cleaveThrow') === 0;
      return { ok, r: r.ok ? 'ok' : r.reason, gain, awards, thrown, stages: ev.of('curseking:cleave').map((e) => e.stage) };
    });
  },
  // ---------------------------------------------------------------- Malevolent Dunk (three, once, one transaction)
  async malevolentDunkThree() {
    const run = async ({ far = false, deep = false } = {}) => inMatch(async ({ sim, m, p, L, pl, h, A }) => {
      pl.ball.restart(p, { why: 'test' }); sim.run(0.05, null, NO_STOP);
      L.meters.add(p, 'awaken', 1); L.activate(p, 'awaken'); sim.run(AWAKEN.hold + 0.25, null, NO_STOP);
      const d = deep ? MDUNK.half + 8 : 24;
      place(sim, p, h.x + h.dir * d, h.y, h.dir > 0 ? Math.PI : 0); place(sim, A, h.x + h.dir * (far ? d - MDUNK.r - 6 : d - 6), h.y + 1, 0);
      sim.run(0.05, null, NO_STOP);
      m.needClear = [false, false];
      const team = m.teamOf(p), s0 = [...m.score];
      const G = guard(sim);
      const ev = listen(sim, ['curseking:mdunk', 'score:award', 'play:ragdoll.start']);
      const r = L.activate(p, 'a3', {});
      sim.run(MDUNK.shrine + 0.1, null, NO_STOP);
      const dark = (L.visibility?.effectsFor?.(A) || []).some((e) => e.kind === 'dark');
      sim.run(4, null, NO_STOP);
      ev.off();
      return { r: r.ok ? 'ok' : r.reason, team, dark, gain: [m.score[0] - s0[0], m.score[1] - s0[1]], awards: ev.of('score:award').map((e) => e.pts), thrown: ev.of('play:ragdoll.start', (e) => e.who === A).length, uses: L.abilities.usesLeft(p, 'curseking.malevolentDunk'), leaks: leaks({ sim, p, L, pl }), guard: G.ok(), stages: ev.of('curseking:mdunk').map((e) => e.stage) };
    });
    const a = await run(), far = await run({ far: true }), deep = await run({ deep: true });
    const ok = a.r === 'ok' && a.dark && a.thrown === 1 && a.awards.length === 1 && a.awards[0] === MDUNK.pts && a.gain[a.team] === MDUNK.pts && a.uses === 0 && a.leaks.length === 0 && a.guard
      && far.r === MDUNK.near && far.uses === 1 && deep.r === MDUNK.halfMsg;
    return { ok, a, far: far.r, deep: deep.r };
  },
  // ---------------------------------------------------------------- MALEVOLENT VISION
  async malevolentZone() {
    return court({ ball: false, at: { d: 20, s: 0 }, others: [{ name: 'A', d: 16, s: 1 }] }, async (o) => {
      const { sim, p, L, pl, A } = o;
      const r0 = P('block.r', p), c0 = P('jump.cooldown', p);
      L.meters.add(p, 'zone', 1);
      const z = L.activate(p, 'zone');
      sim.run(0.1, null, NO_STOP);
      const r1 = P('block.r', p), c1 = P('jump.cooldown', p);
      // a block of his (the event the block resolver emits): the shooter kneels
      const ev = listen(sim, ['curseking:zone']);
      pl.emit(EV.BLOCK, { who: p, shooter: A, kind: 'shot', ability: false, outcome: 'loose', source: 'jump' });
      sim.run(0.05, null, NO_STOP);
      ev.off();
      const kneel = !!statusOf(A, STATUS.kneel);
      sim.run(MALEVOLENT.dur + 0.5, null, NO_STOP);
      const after = Math.abs(P('block.r', p) - r0) < 1e-9;
      const ok = z.ok && Math.abs(r1 - r0 * MALEVOLENT.blockR) < 1e-6 && Math.abs(c1 - c0 * MALEVOLENT.jumpCd) < 1e-6 && kneel && ev.of('curseking:zone', (e) => e.stage === 'kneel').length === 1 && after;
      return { ok, z: z.ok ? 'ok' : z.reason, r: [r3(r0), r3(r1)], cd: [r3(c0), r3(c1)], kneel, after };
    });
  },
  // ---------------------------------------------------------------- determinism, leaks
  async determinismHash() {
    const once = async () => withDev(() => court({ seed: 11, at: { d: 40, s: -2 }, others: [{ name: 'A', d: 34, s: -2 }, { name: 'M', d: 18, s: 10, team: 0 }] }, async (o) => {
      const { sim, p, pl, A } = o;
      const ev = listen(sim, ['curseking:wslash', 'curseking:rld', 'curseking:rls', 'curseking:reb', 'curseking:king', 'curseking:stun', EV.BALL_SCORE, EV.BLOCK]);
      act(o, 'a1', {}); sim.run(0.8, null, NO_STOP);
      act(o, 'a2', {}); sim.run(RLD.legs * RLD.legT + 0.3, null, NO_STOP);
      act(o, 'a2', {}); sim.run(3, null, NO_STOP);
      pl.ball.restart(p, { why: 'test' }); o.put(p, { d: 26, s: 0 }); o.put(A, { d: 22, s: 2 }); sim.run(0.05, null, NO_STOP);
      o.awaken(); sim.run(AWAKEN.hold + 0.2, null, NO_STOP);
      act(o, 'a1', {}); sim.run(1.5, null, NO_STOP);
      ev.off();
      const log = ev.map((e) => `${e.type}:${e.stage || e.result || ''}:${r3(e.t)}`);
      for (const a of sim.world.athletes) log.push(`${a.name}:${r3(a.pos.x)},${r3(a.pos.y)}`);
      let hsh = 2166136261;
      for (const ch of log.join('|')) { hsh ^= ch.charCodeAt(0); hsh = Math.imul(hsh, 16777619) >>> 0; }
      return { hsh, n: log.length };
    }));
    const a = await once(), b = await once();
    return { ok: a.hsh === b.hsh && a.n > 10, a, b };
  },
  async noLeaks() {
    return court({ at: { d: 26, s: 0 }, others: [{ name: 'A', d: 21, s: 2 }] }, async (o) => {
      const { sim, p, pl, L, A, G } = o;
      // World Red Slash cut short by a knockdown: he is put back, nothing left on
      const home = { x: p.pos.x, y: p.pos.y };
      act(o, 'a1', {}); sim.run(0.03, null, NO_STOP);
      L.engine.knockdown(p, 1, null, { by: A, source: 'test' }); sim.run(2.5, null, NO_STOP);
      const a = o.leaks();
      // the Malevolent Dunk cut by the Awakening's end
      pl.ball.restart(p, { why: 'test' }); o.put(p, { d: 26, s: 0 }); sim.run(0.05, null, NO_STOP);
      o.awaken(); sim.run(AWAKEN.hold + 0.2, null, NO_STOP);
      o.put(p, { d: 24, s: 0 }); o.put(A, { d: 18, s: 1 }); sim.run(0.05, null, NO_STOP);
      act(o, 'a3', {}); sim.run(MDUNK.shrine * 0.5, null, NO_STOP);
      L.engine.knockdown(p, 1, null, { by: A, source: 'test' }); sim.run(4, null, NO_STOP);
      const b = o.leaks();
      L.meters.endAwaken(p, 'test'); sim.run(0.3, null, NO_STOP);
      const ok = a.length === 0 && b.length === 0 && !p.noCatch && !pl.ball.state().reserved && o.leaks().length === 0 && G.ok();
      return { ok, a, b, guard: G.brief() };
    });
  },
};
