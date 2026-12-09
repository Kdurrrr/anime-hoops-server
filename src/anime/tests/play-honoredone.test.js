// HONORED ONE on the play layer (request 11 §22; docs/anime/honoredone.md): Lapse Dribble (the calm dribble past, the
// stun, the key becomes Lapse Shot), Lapse Shot (the curve: the real ball off the straight line by the bulge and back
// on it at the rim; he faces the curve's start; the range refusals; a jump on the facing line blocks it, one on the
// rim line misses), Lapse Pull (drawn in, stunned, the ball kept; the refusal), Reversal Dribble (pushed back,
// staggered), Hollow Dash (almost half court), the Awakening (empty hands), Maximum Dribble (pulled in, thrown, the long
// dribble), Hollow Shot (in through ordinary blocks, stopped by an ability volume, the second use only at once), the
// Infinity Dunk (the defender staggered, three points through one transaction, the refusal), INFINITY VISION, the
// borrowed moveset, a determinism hash, no leaks.
//   node tools/anime-test.mjs play-honoredone
import { makeSim } from './harness.js';
import { EV, PROT, ACT } from '../play/contracts.js';
import { rimOf } from '../play/shoot.js';
import { DEV } from '../balance.js';
import { P } from '../parity/index.js';
import { getAbility } from '../core/ability.js';
import '../styles/honoredone/index.js';
import '../styles/silver/index.js';
import { LAPSE, LSHOT, PULL, REV, HDASH, AWAKEN, MAXD, HSHOT, IDUNK, INFINITY, STATUS, RNG } from '../styles/honoredone/config.js';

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
async function court({ seed = 7, ball = true, style = 'honoredone', at = { d: 20, s: 0 }, others = [] } = {}, fn) {
  const sim = await makeSim({ seed, mode: 'practice', play: true, you: { style, ball, brain: 'idle' } });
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
    out.ready = (id) => { const st = L.abilities.stateOf(p, getAbility(id)); st.cd = 0; st.charges = st.chargesMax; return st; };
    out.slot = (k = 'a1') => L.abilities.current(p, k) ?? null;
    out.awaken = () => { L.meters.add(p, 'awaken', 1); const r = L.activate(p, 'awaken'); sim.run(0.05, null, NO_STOP); return r; };
    out.leaks = () => leaks(out);
    out.faceTo = (who, pt) => { who.facing = who.bodyFacing = Math.atan2(pt.y - who.pos.y, pt.x - who.pos.x); };
    return await fn(out);
  } finally { sim.dispose(); }
}
const KEEP = [STATUS.zone, STATUS.again];
function leaks(o) {
  const { sim, p, L } = o, out = [];
  for (const a of sim.world.athletes) for (const s of a.anime?.statuses || []) if ((String(s.source || '').startsWith('honoredone.') || String(s.id).startsWith('honoredone.')) && s.cat !== 'stun' && !KEEP.includes(s.id)) out.push(`${a.name}:${s.id}`);
  for (const a of sim.world.athletes) for (const w of a.play?.prot || []) if (String(w.source || '').startsWith('honoredone.') || String(w.act || '').includes('honoredone.')) out.push(`${a.name}:prot:${w.cat}`);
  if ((p.play?.runs || []).some((r) => !r.done && String(r.id).startsWith('ability:honoredone.'))) out.push('slot');
  if (L.abilities.running(p).some((r) => r.ab.id.startsWith('honoredone.') && !r.done)) out.push('run');
  if (p.noCatch) out.push('noCatch');
  for (const a of sim.world.athletes) if (o.pl?.time?.frozen?.(a)) out.push(`${a.name}:frozen`);
  if ((L.visibility?.effectsFor?.(p) || []).some((e) => String(e.source || '').startsWith('honoredone.'))) out.push('domain');
  return out;
}
const act = (o, slot, intent = {}) => o.L.activate(o.p, slot, intent);
const statusOf = (q, id) => (q.anime?.statuses || []).find((s) => s.id === id) || null;
const stunned = (q) => (q.anime?.statuses || []).some((s) => s.cat === 'stun');
// a real 1v1 match (practice has no match to award a bound transaction)
async function inMatch(fn) {
  const sim = await makeSim({ seed: 7, mode: 'practice', play: true, you: { style: 'honoredone', ball: false, brain: 'idle' } });
  const m = sim.play.match.start({ mode: '1v1', sim, brainFor: () => IDLE }); sim.match = m;
  try {
    sim.until(() => m.state === 'live', 5);
    const p = sim.you, L = sim.layer, E = L.engine, pl = sim.play, h = E.attackHoop(p), A = E.opponentsOf(p)[0];
    return await fn({ sim, m, p, L, E, pl, h, A });
  } finally { m?.stop(); sim.match = null; sim.dispose(); }
}
// the distance of a point from the line a -> b (signed: + on the side n)
const offLine = (pt, a, b) => { const ux = b.x - a.x, uy = b.y - a.y, l = Math.hypot(ux, uy) || 1; return ((pt.x - a.x) * -uy + (pt.y - a.y) * ux) / l; };

export const tests = {
  // ---------------------------------------------------------------- Lapse Dribble
  async lapseDribbleStuns() {
    return court({ at: { d: 32, s: 0 }, others: [{ name: 'A', d: 27, s: 3 }, { name: 'B', d: 10, s: 20 }] }, async (o) => {
      const { sim, p, L, A, B, G } = o;
      const d0 = o.rimD();
      const r = act(o, 'a1', {});
      sim.run(0.05, null, NO_STOP);
      const stA = stunned(A), stB = stunned(B), prot = !!o.pl.protect.has(p, PROT.STEAL);
      sim.run(LAPSE.dur + 0.1, null, NO_STOP);
      const adv = d0 - o.rimD(), slot = o.slot('a1');
      sim.run(LAPSE.window + 0.3, null, NO_STOP);
      const back = o.slot('a1');
      const ok = r.ok && stA && !stB && prot && adv > LAPSE.dist * 0.7 && slot === 'honoredone.lapseShot' && back === 'honoredone.lapseDribble' && !!p.ball && o.leaks().length === 0 && G.ok();
      return { ok, r: r.ok ? 'ok' : r.reason, stA, stB, prot, adv: r3(adv), slot, back };
    });
  },
  // ---------------------------------------------------------------- Lapse Shot: the curve, the facing, the range
  async lapseShotCurves() {
    const run = async (force, side) => withDev(() => court({ at: { d: 40, s: 0 }, others: [{ name: 'A', d: 10, s: 22 }] }, async (o) => {
      const { sim, p, L, pl, h, G } = o;
      L.rng.force(p, RNG.lapse, force);
      act(o, 'a1', {}); sim.run(LAPSE.dur + 0.1, null, NO_STOP);
      const ev = listen(sim, ['honoredone:lshot']);
      const from = { x: p.pos.x, y: p.pos.y }, rim = rimOf(h);
      const r = act(o, 'a1', { side });
      const face = p.bodyFacing, rimAng = Math.atan2(rim.y - from.y, rim.x - from.x);
      let dev = 0, tRel = null, last = null;
      sim.hooks.frame.push(() => {
        const b = pl.ball.state().ball;
        if (!b || b.heldBy) return;
        if (tRel == null) tRel = sim.play.now();
        const off = offLine(b, from, rim);
        if (Math.abs(off) > Math.abs(dev)) dev = off;
        if (D2(b, rim) < 2.5 && last == null) last = off;
      });
      sim.run(5, null, NO_STOP);
      ev.off();
      const rel = ev.of('honoredone:lshot', (e) => e.stage === 'release')[0];
      const turn = Math.abs(Math.atan2(Math.sin(face - rimAng), Math.cos(face - rimAng)));
      return { r: r.ok ? 'ok' : r.reason, dev: r3(dev), A: rel?.A ?? null, last: r3(last), turn: r3(turn), stages: ev.of('honoredone:lshot').map((e) => e.stage), leaks: o.leaks(), guard: G.ok() };
    }));
    const make = await run('make', 'left'), right = await run('make', 'right'), miss = await run('miss', 'left');
    // too close (the dribble ends inside 15 ft) / too far (a match: half court and beyond)
    const near = await court({ at: { d: 22, s: 0 } }, async (o) => { act(o, 'a1', {}); o.sim.run(LAPSE.dur + 0.1, null, NO_STOP); return o.rimD() < LSHOT.minD ? act(o, 'a1', {}).reason : `at ${r3(o.rimD())}`; });
    const far = await inMatch(async ({ sim, p, L, pl, h }) => {
      pl.ball.restart(p, { why: 'test' }); sim.run(0.05, null, NO_STOP);
      place(sim, p, h.x + h.dir * (LSHOT.maxD + 14), h.y, h.dir > 0 ? Math.PI : 0); sim.run(0.05, null, NO_STOP);
      L.activate(p, 'a1', {}); sim.run(LAPSE.dur + 0.1, null, NO_STOP);
      return D2(p.pos, rimOf(h)) > LSHOT.maxD ? L.activate(p, 'a1', {}).reason : `at ${r3(D2(p.pos, rimOf(h)))}`;
    });
    const ok = make.r === 'ok' && Math.abs(make.dev) > make.A * 0.7 && Math.abs(make.last ?? 9) < 1.2 && make.turn > 0.4 && make.stages.includes('make')
      && Math.sign(make.dev) === -Math.sign(right.dev) && right.stages.includes('make') && miss.stages.includes('miss')
      && make.leaks.length === 0 && make.guard && miss.guard && near === LSHOT.near && far === LSHOT.far;
    return { ok, make, right: { dev: right.dev, stages: right.stages }, miss: miss.stages, near, far };
  },
  // a jump on the line he FACES (the curve's start) meets the ball; the same jump on the mirrored line - where a
  // straight shot to the far side would go - does not
  async lapseShotBlockLine() {
    const run = async (onFacing) => withDev(() => court({ at: { d: 40, s: 0 }, others: [{ name: 'B', d: 10, s: 22 }] }, async (o) => {
      const { sim, p, L, pl, h, B } = o;
      L.rng.force(p, RNG.lapse, 'make');
      act(o, 'a1', {}); sim.run(LAPSE.dur + 0.1, null, NO_STOP);
      const rim = rimOf(h), from = { x: p.pos.x, y: p.pos.y };
      const ev = listen(sim, [EV.BLOCK, 'honoredone:lshot']);
      act(o, 'a1', { side: 'right' });
      const rimAng = Math.atan2(rim.y - from.y, rim.x - from.x), off = Math.atan2(Math.sin(p.bodyFacing - rimAng), Math.cos(p.bodyFacing - rimAng));
      const a = onFacing ? p.bodyFacing : rimAng - off, dir = { x: Math.cos(a), y: Math.sin(a) };
      place(sim, B, from.x + dir.x * 4.5, from.y + dir.y * 4.5, a + Math.PI);
      sim.run(0.03, null, NO_STOP);
      pl.input.press(B, ACT.JUMP, {});                  // he goes up with the hop
      sim.run(4, null, NO_STOP);
      ev.off();
      return { off: r3(off), blocks: ev.of(EV.BLOCK).length, stages: ev.of('honoredone:lshot').map((e) => e.stage) };
    }));
    const facing = await run(true), mirror = await run(false);
    const ok = facing.blocks === 1 && mirror.blocks === 0 && mirror.stages.includes('make') && Math.abs(facing.off) > 0.3;
    return { ok, facing, mirror };
  },
  // ---------------------------------------------------------------- Lapse Pull
  async lapsePullDraws() {
    return court({ ball: false, at: { d: 40, s: 0 }, others: [{ name: 'A', d: 10, s: 0 }, { name: 'B', d: 40, s: 20 }] }, async (o) => {
      const { sim, p, pl, A, G } = o;
      pl.ball.restart(A, { why: 'test' }); sim.run(0.05, null, NO_STOP);
      o.put(A, { d: 10, s: 0 }); o.faceTo(p, A.pos);
      const d0 = D2(A.pos, p.pos);
      const r = act(o, 'a1', {});
      sim.run(PULL.cast + 1.3, null, NO_STOP);
      const d1 = D2(A.pos, p.pos), st = stunned(A), kept = !!A.ball;
      // nobody in the look: refused, nothing spent
      const none = await court({ ball: false, at: { d: 30, s: 0 }, others: [{ name: 'A', d: 30, s: 20 }] }, async (q) => { q.faceTo(q.p, rimOf(q.h)); return act(q, 'a1', {}); });
      const ok = r.ok && d0 > 25 && d1 < PULL.stopAt + 1.5 && st && kept && !none.ok && none.reason === PULL.none && o.leaks().length === 0 && G.ok();
      return { ok, r: r.ok ? 'ok' : r.reason, d0: r3(d0), d1: r3(d1), stunned: st, kept, none: none.reason };
    });
  },
  // ---------------------------------------------------------------- Reversal Dribble
  async reversalPushes() {
    return court({ at: { d: 34, s: 0 }, others: [{ name: 'A', d: 29, s: 1 }, { name: 'B', d: 10, s: 22 }] }, async (o) => {
      const { sim, p, pl, A, B, G } = o;
      const ev = listen(sim, ['honoredone:rev']);
      const d0 = o.rimD();
      const r = act(o, 'a2', {});
      sim.run(0.1, null, NO_STOP);
      const prot = !!pl.protect.has(p, PROT.STEAL);
      sim.run(REV.steps * REV.stepT + REV.dashT + 0.3, null, NO_STOP);
      ev.off();
      const pushed = ev.of('honoredone:rev', (e) => e.stage === 'push').map((e) => e.victim?.name);
      const steps = ev.of('honoredone:rev', (e) => e.stage === 'step').length;
      const ok = r.ok && prot && steps === REV.steps && pushed.includes('A') && !pushed.includes('B') && stunned(A) && d0 - o.rimD() > 6 && !!p.ball && o.leaks().length === 0 && G.ok();
      return { ok, r: r.ok ? 'ok' : r.reason, prot, steps, pushed, adv: r3(d0 - o.rimD()) };
    });
  },
  // ---------------------------------------------------------------- Hollow Dash
  async hollowDashFar() {
    return court({ ball: false, at: { d: 70, s: 0 }, others: [{ name: 'A', d: 30, s: 20 }] }, async (o) => {
      const { sim, p, h, G } = o;
      o.faceTo(p, rimOf(h));
      const from = { x: p.pos.x, y: p.pos.y };
      const r = act(o, 'a2', {});
      sim.run(HDASH.charge * 0.5, null, NO_STOP);
      const still = D2(from, p.pos);
      sim.run(HDASH.charge * 0.5 + HDASH.dur + 0.2, null, NO_STOP);
      const moved = D2(from, p.pos);
      const ok = r.ok && still < 0.5 && moved > HDASH.dist * 0.85 && moved < HDASH.dist + 2 && o.leaks().length === 0 && G.ok();
      return { ok, r: r.ok ? 'ok' : r.reason, still: r3(still), moved: r3(moved) };
    });
  },
  // ---------------------------------------------------------------- the Awakening: empty hands
  async awakenNoBall() {
    return court({ ball: false, at: { d: 26, s: 0 }, others: [{ name: 'A', d: 40, s: 10 }] }, async (o) => {
      const { sim, p, L } = o;
      const r = o.awaken();
      sim.run(AWAKEN.hold + 0.1, null, NO_STOP);
      const off = [o.slot('a1'), o.slot('a2'), o.slot('a3')];
      o.pl.ball.restart(p, { why: 'test' }); sim.run(0.05, null, NO_STOP);
      const on = [o.slot('a1'), o.slot('a2')];
      const held = await court({ at: { d: 26, s: 0 } }, async (q) => q.awaken());
      const ok = r.ok && p.anime.awaken.active && off[0] === 'honoredone.lapsePull' && off[1] === 'honoredone.hollowDash' && off[2] === 'honoredone.infinityDunk'
        && on[0] === 'honoredone.maximumDribble' && on[1] === 'honoredone.hollowShot' && !held.ok;
      return { ok, r: r.ok ? 'ok' : r.reason, off, on, held: held.reason };
    });
  },
  // ---------------------------------------------------------------- Maximum Dribble: attraction, then repulsion
  async maximumDribble() {
    return court({ ball: false, at: { d: 40, s: 0 }, others: [{ name: 'A', d: 29, s: 3 }, { name: 'B', d: 42, s: -10 }] }, async (o) => {
      const { sim, p, pl, L, A, B, G } = o;
      o.awaken(); sim.run(AWAKEN.hold + 0.2, null, NO_STOP);
      pl.ball.restart(p, { why: 'test' }); sim.run(0.05, null, NO_STOP);
      o.put(p, { d: 40, s: 0 }); o.put(A, { d: 29, s: 3 }); o.put(B, { d: 42, s: -10 }); sim.run(0.05, null, NO_STOP);
      const ev = listen(sim, ['honoredone:maxd', 'play:ragdoll.start']);
      const dA0 = D2(A.pos, p.pos), d0 = o.rimD();
      const r = act(o, 'a1', {});
      sim.run(MAXD.gather - 0.05, null, NO_STOP);
      const dA1 = D2(A.pos, p.pos), dB1 = D2(B.pos, p.pos);
      sim.run(0.05 + MAXD.burst + MAXD.runT + 0.3, null, NO_STOP);
      ev.off();
      const thrown = new Set(ev.of('play:ragdoll.start').map((e) => e.who?.name));
      const order = ev.of('honoredone:maxd').map((e) => e.stage);
      const ok = r.ok && dA1 < dA0 - 3 && dB1 < 6 && thrown.has('A') && thrown.has('B') && order.indexOf('pull') < order.indexOf('burst') && order.indexOf('burst') < order.indexOf('run')
        && d0 - o.rimD() > MAXD.run * 0.75 && !!p.ball && L.abilities.usesLeft(p, 'honoredone.maximumDribble') === 0 && o.leaks().length === 0 && G.ok();
      return { ok, r: r.ok ? 'ok' : r.reason, dA: [r3(dA0), r3(dA1)], dB1: r3(dB1), thrown: [...thrown], order, adv: r3(d0 - o.rimD()) };
    });
  },
  // ---------------------------------------------------------------- Hollow Shot
  async hollowShotPurple() {
    const run = async ({ stance = false, again = 0 } = {}) => withDev(() => court({ ball: false, at: { d: 40, s: 0 }, others: [{ name: 'A', d: 34, s: 0 }] }, async (o) => {
      const { sim, p, pl, L, A, h } = o;
      o.awaken(); sim.run(AWAKEN.hold + 0.2, null, NO_STOP);
      pl.ball.restart(p, { why: 'test' }); sim.run(0.05, null, NO_STOP);
      o.put(p, { d: 40, s: 0 }); o.put(A, { d: 34, s: 0 }); sim.run(0.05, null, NO_STOP);
      if (stance) pl.block.addStance(A, { range: 4, outcome: 'capture', until: sim.play.now() + 3, source: 'test.reach' });
      const ev = listen(sim, ['honoredone:hshot', EV.BLOCK]);
      const r = act(o, 'a2', {});
      sim.run(HSHOT.charge + 0.2, null, NO_STOP);
      const st = pl.ball.state(), ordProt = !!st.ctx?.protect?.has?.(PROT.BLOCK) && !st.ctx?.protect?.has?.(PROT.BLOCK_ABILITY);
      sim.until(() => ev.of('honoredone:hshot', (e) => e.stage === 'make' || e.stage === 'miss' || e.stage === 'blocked').length > 0, 2.5);
      let r2 = null;
      if (again) {
        sim.run(again, null, NO_STOP);
        pl.ball.restart(p, { why: 'test' }); o.put(p, { d: 40, s: 0 }); sim.run(0.05, null, NO_STOP);
        r2 = act(o, 'a2', {}); sim.run(HSHOT.charge + 2.5, null, NO_STOP);
      }
      ev.off();
      return { r: r.ok ? 'ok' : r.reason, r2: r2 ? (r2.ok ? 'ok' : r2.reason) : null, ordProt, stages: ev.of('honoredone:hshot').map((e) => e.stage), blocks: ev.of(EV.BLOCK).map((e) => e.ability), A: !!A.ball, leaks: o.leaks() };
    }));
    const plain = await run(), reach = await run({ stance: true }), twice = await run({ again: 0.3 }), late = await run({ again: HSHOT.again + 0.5 });
    const ok = plain.r === 'ok' && plain.ordProt && plain.stages.includes('make') && plain.leaks.length === 0
      && reach.r === 'ok' && reach.blocks.length === 1 && reach.blocks[0] === true && reach.A && !reach.stages.includes('make')
      && twice.r2 === 'ok' && twice.stages.filter((s) => s === 'make').length === 2 && late.r2 === 'used';
    return { ok, plain, reach: { blocks: reach.blocks, A: reach.A, stages: reach.stages }, twice: { r2: twice.r2, stages: twice.stages }, late: late.r2 };
  },
  // ---------------------------------------------------------------- Infinity Dunk (three, once, one transaction)
  async infinityDunkThree() {
    const run = async ({ far = false } = {}) => inMatch(async ({ sim, m, p, L, pl, h, A }) => {
      pl.ball.restart(A, { why: 'test' }); sim.run(0.05, null, NO_STOP);
      L.meters.add(p, 'awaken', 1); L.activate(p, 'awaken'); sim.run(AWAKEN.hold + 0.25, null, NO_STOP);
      pl.ball.restart(p, { why: 'test' }); sim.run(0.05, null, NO_STOP);
      place(sim, p, h.x + h.dir * 24, h.y, h.dir > 0 ? Math.PI : 0); place(sim, A, h.x + h.dir * (far ? 24 + IDUNK.r + 6 : 18), h.y + 1, 0);
      sim.run(0.05, null, NO_STOP);
      m.needClear = [false, false];
      const team = m.teamOf(p), s0 = [...m.score];
      const G = guard(sim);
      const ev = listen(sim, ['honoredone:idunk', 'score:award']);
      const r = L.activate(p, 'a3', {});
      sim.run(IDUNK.domain + 0.2, null, NO_STOP);
      const frozen = !!pl.time?.frozen?.(A), dark = (L.visibility?.effectsFor?.(A) || []).some((e) => e.kind === 'dark');
      sim.run(4, null, NO_STOP);
      ev.off();
      return { r: r.ok ? 'ok' : r.reason, team, frozen, dark, gain: [m.score[0] - s0[0], m.score[1] - s0[1]], awards: ev.of('score:award').map((e) => e.pts), uses: L.abilities.usesLeft(p, 'honoredone.infinityDunk'), after: !!pl.time?.frozen?.(A), leaks: leaks({ sim, p, L, pl }), guard: G.ok(), stages: ev.of('honoredone:idunk').map((e) => e.stage) };
    });
    const a = await run(), far = await run({ far: true });
    const ok = a.r === 'ok' && a.frozen && a.dark && !a.after && a.awards.length === 1 && a.awards[0] === IDUNK.pts && a.gain[a.team] === IDUNK.pts && a.uses === 0 && a.leaks.length === 0 && a.guard
      && far.r === IDUNK.near && far.uses === 1;
    return { ok, a, far: far.r };
  },
  // ---------------------------------------------------------------- INFINITY VISION
  async infinityZone() {
    return court({ at: { d: 26, s: 0 }, others: [{ name: 'A', d: 24, s: 1 }] }, async (o) => {
      const { sim, p, L, pl, A } = o;
      const d0 = P('dribble.speedMul', p), s0 = P('shoot.prep', p);
      L.meters.add(p, 'zone', 1);
      const z = L.activate(p, 'zone');
      sim.run(0.1, null, NO_STOP);
      const d1 = P('dribble.speedMul', p), s1 = P('shoot.prep', p), prot = !!pl.protect.has(p, PROT.STEAL), abil = !!pl.protect.has(p, PROT.STEAL_ABILITY);
      const ev = listen(sim, [EV.STEAL, 'honoredone:zone']);
      o.faceTo(A, p.pos);
      pl.input.press(A, ACT.STEAL, {});
      sim.run(0.6, null, NO_STOP);
      ev.off();
      const kept = !!p.ball, ripple = ev.of('honoredone:zone', (e) => e.stage === 'ripple').length;
      sim.run(INFINITY.dur + 0.5, null, NO_STOP);
      const after = !!pl.protect.has(p, PROT.STEAL);
      const ok = z.ok && Math.abs(d1 - d0 * INFINITY.dribble) < 1e-6 && Math.abs(s1 - s0 * INFINITY.shoot) < 1e-6 && prot && !abil && kept && ripple >= 1 && !after;
      return { ok, z: z.ok ? 'ok' : z.reason, dribble: [r3(d0), r3(d1)], prep: [r3(s0), r3(s1)], prot, abil, kept, ripple, steals: ev.of(EV.STEAL).map((e) => e.result), after };
    });
  },
  // ---------------------------------------------------------------- the borrowed moveset (core/moveset.js)
  async borrowedMoveset() {
    return court({ style: 'silver', ball: false, at: { d: 70, s: 0 }, others: [{ name: 'A', d: 30, s: 20 }] }, async (o) => {
      const { sim, p, L, h } = o;
      const m = L.moveset.set(p, 'honoredone', { source: 'test.borrow', dur: 4 });
      sim.run(0.05, null, NO_STOP);
      const s2 = o.slot('a2');
      o.faceTo(p, rimOf(h));
      const from = { x: p.pos.x, y: p.pos.y }, r = act(o, 'a2', {});
      sim.run(HDASH.charge + HDASH.dur + 0.2, null, NO_STOP);
      const moved = D2(from, p.pos);
      sim.run(4.2, null, NO_STOP);
      const ok = m.ok && s2 === 'honoredone.hollowDash' && r.ok && moved > HDASH.dist * 0.8 && L.moveset.of(p) === null && o.slot('a2') !== 'honoredone.hollowDash' && o.leaks().length === 0;
      return { ok, m: m.ok ? 'ok' : m.reason, s2, r: r.ok ? 'ok' : r.reason, moved: r3(moved) };
    });
  },
  // ---------------------------------------------------------------- determinism, leaks
  async determinismHash() {
    const once = async () => withDev(() => court({ seed: 11, at: { d: 40, s: -2 }, others: [{ name: 'A', d: 35, s: -2 }, { name: 'M', d: 12, s: 10, team: 0 }] }, async (o) => {
      const { sim, p, pl, A } = o;
      const ev = listen(sim, ['honoredone:lapse', 'honoredone:lshot', 'honoredone:rev', 'honoredone:pull', 'honoredone:maxd', 'honoredone:hshot', 'honoredone:stun', EV.BALL_SCORE, EV.STEAL]);
      act(o, 'a1', {}); sim.run(LAPSE.dur + 0.1, null, NO_STOP);
      act(o, 'a1', {}); sim.run(4, null, NO_STOP);
      pl.ball.restart(p, { why: 'test' }); o.put(p, { d: 30, s: 0 }); o.put(A, { d: 26, s: 1 }); sim.run(0.05, null, NO_STOP);
      act(o, 'a2', {}); sim.run(1.0, null, NO_STOP);
      pl.ball.restart(A, { why: 'test' }); o.put(A, { d: 14, s: 0 }); o.faceTo(p, A.pos); sim.run(0.05, null, NO_STOP);
      act(o, 'a1', {}); sim.run(1.5, null, NO_STOP);
      pl.ball.restart(o.M, { why: 'test' }); sim.run(0.05, null, NO_STOP);
      o.awaken(); sim.run(AWAKEN.hold + 0.2, null, NO_STOP);
      pl.ball.restart(p, { why: 'test' }); o.put(p, { d: 40, s: 0 }); o.put(A, { d: 36, s: 2 }); sim.run(0.05, null, NO_STOP);
      act(o, 'a1', {}); sim.run(1.8, null, NO_STOP);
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
    return court({ at: { d: 34, s: 0 }, others: [{ name: 'A', d: 24, s: 0 }] }, async (o) => {
      const { sim, p, pl, L, A, G } = o;
      // the Lapse Shot knocked down mid-hop
      act(o, 'a1', {}); sim.run(LAPSE.dur + 0.1, null, NO_STOP);
      act(o, 'a1', {}); sim.run(0.1, null, NO_STOP);
      L.engine.knockdown(p, 1, null, { by: A, source: 'test' }); sim.run(2.5, null, NO_STOP);
      const a = o.leaks();
      // the Infinity Dunk cut by the Awakening's end (the domain and the stagger go with it)
      pl.ball.restart(A, { why: 'test' }); sim.run(0.05, null, NO_STOP);
      o.awaken(); sim.run(AWAKEN.hold + 0.2, null, NO_STOP);
      pl.ball.restart(p, { why: 'test' }); o.put(p, { d: 20, s: 0 }); o.put(A, { d: 14, s: 1 }); sim.run(0.05, null, NO_STOP);
      act(o, 'a3', {}); sim.run(IDUNK.domain * 0.5, null, NO_STOP);
      L.engine.knockdown(p, 1, null, { by: A, source: 'test' }); sim.run(4, null, NO_STOP);
      const b = o.leaks();
      L.meters.endAwaken(p, 'test'); sim.run(0.3, null, NO_STOP);
      const ok = a.length === 0 && b.length === 0 && !p.noCatch && !pl.ball.state().reserved && o.leaks().length === 0 && G.ok();
      return { ok, a, b, guard: G.brief() };
    });
  },
};
