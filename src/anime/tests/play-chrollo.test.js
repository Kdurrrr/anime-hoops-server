// CHROLLO (V2) on the play layer (request 11 §19; docs/anime/chrollo.md): Creator's Dribble (two uses: the wide stun,
// then one man and only near one; the i-frames), Creator's Cut and Cut Back (the steered burst, the 2 s window, back to
// the start), Creator Cloak (the form, the follow-ups, Snatchback's one-dribble buff, the Delayed Floater's beat, its
// points and its range), Creator Intercept (a pass just thrown; the refusals), the Awakening (no ball), Time Erasure
// (everyone else slowed, the marks) and Time Skip (in front of each mark, stunned, time back), Creator Counter (the
// first steal countered, the second not; not without the ball), Creator's Secret (refused before the other two; the
// part-1 choices only, Cyber and Luka shown unavailable; a stubbed registry with all five; the borrowed kit, the
// meter at half, the base kit after the Awakening), CRIMSON (the caps, no pump fake), a determinism hash, no leaks.
//   node tools/anime-test.mjs play-chrollo
import { makeSim } from './harness.js';
import { EV, PROT, ACT } from '../play/contracts.js';
import { rimOf } from '../play/shoot.js';
import { DEV } from '../balance.js';
import { P } from '../parity/index.js';
import { getAbility } from '../core/ability.js';
import { registerStyle, getStyle, restoreStyle } from '../core/style.js';
import '../styles/chrollo/index.js';
import '../styles/tatlis/index.js';
import '../styles/perfection/index.js';
import '../styles/psychic/index.js';
import { secretChoices } from '../styles/chrollo/index.js';
import { DRIB, CUT, CLOAK, SNATCH, FLOAT, ICPT, AWAKEN, ERASE, SKIP, COUNTER, SECRET, CRIMSON, STATUS, RNG } from '../styles/chrollo/config.js';

const NO_STOP = { stopAtOver: false };
const IDLE = { read: () => ({ dir: { x: 0, y: 0 }, moves: [], arrows: [] }) };
const r3 = (x) => (x == null ? x : Math.round(x * 1000) / 1000);
const D2 = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
const withDev = async (fn) => { const was = DEV.on; DEV.on = true; try { return await fn(); } finally { DEV.on = was; } };
const has = (q, id) => (q.anime?.statuses || []).some((s) => s.id === id);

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
async function court({ seed = 7, ball = true, style = 'chrollo', at = { d: 20, s: 0 }, others = [] } = {}, fn) {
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
    out.slot = (k = 'a1') => L.abilities.current(p, k) ?? null;
    out.awaken = () => { L.meters.add(p, 'awaken', 1); const r = L.activate(p, 'awaken'); sim.run(0.05, null, NO_STOP); return r; };
    out.leaks = () => leaks(out);
    return await fn(out);
  } finally { sim.dispose(); }
}
const KEEP = new Set([STATUS.zone, STATUS.stun, STATUS.mark, STATUS.counter, STATUS.snatch, STATUS.cloak, STATUS.boost, STATUS.cut, STATUS.erase]);
function leaks(o) {
  const { sim, p, L } = o, out = [];
  // (every timed status of Chrollo's ends by itself; a leak is one without an end, or a window / slot / run left open)
  for (const a of sim.world.athletes) for (const s of a.anime?.statuses || []) if (String(s.source || s.id).startsWith('chrollo.') && !KEEP.has(s.id) && s.cat !== 'stun') out.push(`${a.name}:${s.id}`);
  for (const a of sim.world.athletes) for (const s of a.anime?.statuses || []) if (KEEP.has(s.id) && !(s.left < 1e9) && !Number.isFinite(s.until)) out.push(`${a.name}:${s.id}:forever`);
  for (const a of sim.world.athletes) for (const w of a.play?.prot || []) if ((String(w.source || '').startsWith('chrollo.') || String(w.act || '').includes('chrollo.')) && !Number.isFinite(w.t1)) out.push(`${a.name}:prot:${w.cat}`);
  if ((p.play?.runs || []).some((r) => !r.done && String(r.id).startsWith('ability:chrollo.'))) out.push('slot');
  if (L.abilities.running(p).some((r) => r.ab.id.startsWith('chrollo.') && !r.done)) out.push('run');
  if (p.anime?.chrolloErase) out.push('erase');
  if ((o.pl?.time?.all?.() || []).some((e) => String(e.source || '').startsWith('chrollo.'))) out.push('time');
  return out;
}
const act = (o, slot, intent = {}) => o.L.activate(o.p, slot, intent);
async function inMatch(fn, style = 'chrollo') {
  const sim = await makeSim({ seed: 7, mode: 'practice', play: true, you: { style, ball: false, brain: 'idle' } });
  const m = sim.play.match.start({ mode: '1v1', sim, brainFor: () => IDLE }); sim.match = m;
  try {
    sim.until(() => m.state === 'live', 5);
    const p = sim.you, L = sim.layer, E = L.engine, pl = sim.play, h = E.attackHoop(p), A = E.opponentsOf(p)[0];
    return await fn({ sim, m, p, L, E, pl, h, A });
  } finally { m?.stop(); sim.match = null; sim.dispose(); }
}
// the awakened moves of his own spent (as after Time Erasure and Creator Counter)
const spend = (o, ...ids) => { for (const id of ids) { const st = o.L.abilities.stateOf(o.p, getAbility(id)); st.uses = 0; } };

export const tests = {
  // ---------------------------------------------------------------- Creator's Dribble
  async dribbleTwoUses() {
    return court({ at: { d: 26, s: 0 }, others: [{ name: 'A', d: 21, s: 2 }, { name: 'B', d: 24, s: -5 }, { name: 'C', d: 45, s: 20 }] }, async (o) => {
      const { sim, p, pl, L, A, B, C, G } = o;
      const ev = listen(sim, ['chrollo:drib', 'chrollo:stun']);
      const from = { x: p.pos.x, y: p.pos.y };
      const r1 = act(o, 'a1', {});
      sim.run(0.05, null, NO_STOP);
      const iframe = !!pl.protect.has(p, PROT.STEAL);
      sim.run(DRIB.fwdT + DRIB.sideT + 0.1, null, NO_STOP);
      const moved = D2(from, p.pos), stunned1 = [A, B, C].filter((q) => has(q, STATUS.stun)).map((q) => q.name);
      const st = L.abilities.stateOf(p, getAbility('chrollo.creatorsDribble'));
      const ch1 = st.charges;
      sim.run(DRIB.stun + 0.3, null, NO_STOP);
      // the second: nobody near -> it still runs (request 14 n89: a dribble move needs nobody) and stuns nobody
      o.put(p, { d: 30, s: 18 }); o.put(A, { d: 10, s: -15 }); o.put(B, { d: 8, s: 15 }); sim.run(0.05, null, NO_STOP);
      const nf = ev.of('chrollo:stun', (e) => e.stage === 'hit').length;
      const far = act(o, 'a1', {});
      sim.run(DRIB.fwdT + DRIB.sideT + 0.1, null, NO_STOP);
      const farHits = ev.of('chrollo:stun', (e) => e.stage === 'hit').length - nf;
      // (the second use again, for the next case)
      st.charges = 1;
      // one near -> only him
      o.put(p, { d: 30, s: 18 }); o.put(A, { d: 26, s: 18 }); o.put(B, { d: 25, s: 14 }); sim.run(0.05, null, NO_STOP);
      const n0 = ev.of('chrollo:stun', (e) => e.stage === 'hit').length;
      const r2 = act(o, 'a1', {});
      sim.run(DRIB.fwdT + DRIB.sideT + 0.1, null, NO_STOP);
      ev.off();
      const n2 = ev.of('chrollo:stun', (e) => e.stage === 'hit').length - n0;
      const ok = r1.ok && iframe && moved > DRIB.fwd * 0.8 && stunned1.length === 2 && stunned1.includes('A') && stunned1.includes('B') && ch1 === 1
        && far.ok && farHits === 0 && r2.ok && n2 === 1 && st.charges === 0 && ev.of('chrollo:drib', (e) => e.stage === 'side').length === 3 && o.leaks().length === 0 && G.ok();
      return { ok, r1: r1.ok ? 'ok' : r1.reason, iframe, moved: r3(moved), stunned1, ch1, far: far.ok ? 'ok' : far.reason, farHits, r2: r2.ok ? 'ok' : r2.reason, n2, charges: st.charges, leaks: o.leaks() };
    });
  },
  // ---------------------------------------------------------------- Creator's Cut -> Cut Back
  async cutAndBack() {
    return court({ ball: false, at: { d: 30, s: 0 }, others: [{ name: 'A', d: 45, s: 20 }] }, async (o) => {
      const { sim, p, L, G } = o;
      const from = { x: p.pos.x, y: p.pos.y };
      const r = act(o, 'a1', {});
      sim.run(CUT.dur + 0.05, null, NO_STOP);
      const moved = D2(from, p.pos), slot = o.slot('a1');
      const b = act(o, 'a1', {});
      sim.run(CUT.backT + 0.25, null, NO_STOP);
      const back = D2(from, p.pos), slot2 = o.slot('a1');
      // the window: a second Cut (forced ready) left alone -> the key goes back to the Cut after 2 s
      const st = L.abilities.stateOf(p, getAbility('chrollo.creatorsCut')); st.cd = 0; st.charges = st.chargesMax;
      act(o, 'a1', {}); sim.run(CUT.dur + CUT.back + 0.3, null, NO_STOP);
      const slot3 = o.slot('a1');
      const ok = r.ok && moved > 6 && slot === 'chrollo.cutBack' && b.ok && back < 1.6 && slot2 === 'chrollo.creatorsCut' && slot3 === 'chrollo.creatorsCut' && o.leaks().length === 0 && G.ok();
      return { ok, r: r.ok ? 'ok' : r.reason, moved: r3(moved), slot, b: b.ok ? 'ok' : b.reason, back: r3(back), slot2, slot3 };
    });
  },
  // ---------------------------------------------------------------- Creator Cloak -> Snatchback
  async cloakSnatchback() {
    return court({ at: { d: 26, s: 0 }, others: [{ name: 'A', d: 45, s: 20 }] }, async (o) => {
      const { sim, p, pl, L, G } = o;
      const r0 = P('move.ballRun', p);
      const r = act(o, 'a2', {});
      sim.run(0.25, null, NO_STOP);
      const cloak = has(p, STATUS.cloak), form = !!pl.forms?.has?.(p, STATUS.cloak), s1 = o.slot('a1'), s2 = o.slot('a2'), r1 = P('move.ballRun', p);
      const sb = act(o, 'a1', {});
      sim.run(SNATCH.backT + 0.1, null, NO_STOP);
      const buff = has(p, STATUS.snatch), offCloak = !has(p, STATUS.cloak), dm = P('dribble.distMul', p);
      // one dribble spends it
      const d = pl.input.press(p, ACT.DRIBBLE, { dir: { x: 0, y: 1 } });
      sim.run(1.2, null, NO_STOP);
      const spent = !has(p, STATUS.snatch);
      const ok = r.ok && cloak && form && s1 === 'chrollo.snatchback' && s2 === 'chrollo.delayedFloater' && Math.abs(r1 - r0 * CLOAK.run) < 1e-6
        && sb.ok && buff && offCloak && Math.abs(dm - SNATCH.dist) < 1e-6 && (d?.ok ?? !!d) && spent && o.slot('a1') === 'chrollo.creatorsDribble' && G.ok();
      return { ok, r: r.ok ? 'ok' : r.reason, cloak, form, s1, s2, run: [r3(r0), r3(r1)], sb: sb.ok ? 'ok' : sb.reason, buff, offCloak, dm: r3(dm), dribble: d?.ok ?? d, spent, after: o.slot('a1') };
    });
  },
  // ---------------------------------------------------------------- Delayed Floater (the beat; 2 in the paint; the range)
  async delayedFloater() {
    const run = async (d, force) => withDev(() => court({ at: { d, s: 0 }, others: [{ name: 'A', d: 40, s: 20 }] }, async (o) => {
      const { sim, p, L, G } = o;
      if (force) L.rng.force(p, RNG.float, force);
      act(o, 'a2', {}); sim.run(0.25, null, NO_STOP);
      const ev = listen(sim, ['chrollo:float']);
      const t0 = sim.play.now(), r = act(o, 'a2', {});
      sim.run(4.5, null, NO_STOP);
      ev.off();
      const rel = ev.of('chrollo:float', (e) => e.stage === 'release')[0];
      return { r: r.ok ? 'ok' : r.reason, beat: rel ? r3(rel.t - t0) : null, floater: rel?.floater ?? null, stages: ev.of('chrollo:float').map((e) => e.stage), leaks: o.leaks(), guard: G.ok() };
    }));
    const near = await run(9, 'make'), deep = await run(24, 'miss'), far = await run(FLOAT.maxD + 4);
    const ok = near.r === 'ok' && near.beat >= 0.15 + FLOAT.delay - 0.02 && near.floater === true && near.stages.includes('make') && near.guard && near.leaks.length === 0
      && deep.r === 'ok' && deep.floater === false && deep.stages.includes('miss') && far.r === FLOAT.far;
    return { ok, near, deep: deep.stages, far: far.r };
  },
  // ---------------------------------------------------------------- Creator Intercept
  async interceptPass() {
    return court({ ball: false, at: { d: 22, s: 0 }, others: [{ name: 'A', d: 20, s: -14 }, { name: 'B', d: 20, s: 14 }] }, async (o) => {
      const { sim, p, pl, A, B, G } = o;
      const none = act(o, 'a2', { noWindow: true });       // (request 14: without noWindow it opens a window)
      pl.ball.restart(A, { why: 'test' }); sim.run(0.05, null, NO_STOP);
      const T = pl.pass.throw(A, { to: B });
      sim.run(0.1, null, NO_STOP);
      const r = act(o, 'a2', {});
      sim.run(ICPT.lunge + 0.3, null, NO_STOP);
      const got = !!p.ball, boost = has(p, STATUS.boost);
      const ok = !none.ok && none.reason === ICPT.pass && T?.ok && r.ok && got && boost && o.leaks().length === 0 && G.ok();
      return { ok, none: none.reason, thrown: T?.ok, r: r.ok ? 'ok' : r.reason, got, boost };
    });
  },
  // ---------------------------------------------------------------- the Awakening, Time Erasure -> Time Skip
  async timeErasureSkip() {
    return court({ ball: false, at: { d: 30, s: 0 }, others: [{ name: 'A', d: 22, s: 0 }, { name: 'B', d: 36, s: 12 }, { name: 'C', d: 10, s: -20 }] }, async (o) => {
      const { sim, p, pl, L, A, B, C, G } = o;
      const aw = o.awaken();
      sim.run(AWAKEN.hold + 0.2, null, NO_STOP);
      const ev = listen(sim, ['chrollo:erase', 'chrollo:skip']);
      const r = act(o, 'a1', {});
      sim.run(0.3, null, NO_STOP);
      const scales = [A, B, C].map((q) => r3(pl.time.scaleOf(q))), mine = pl.time.scaleOf(p);
      // he runs past A (blinked next to him): A is marked, C (far) is not
      o.put(p, { d: 23, s: 2 }); sim.run(0.15, null, NO_STOP);
      const marks = (p.anime.chrolloErase?.marks || []).map((q) => q.name), slot = o.slot('a1');
      const s = act(o, 'a1', {});
      sim.run(SKIP.hop * 2 + 0.3, null, NO_STOP);
      ev.off();
      const after = [A, B, C].map((q) => r3(pl.time.scaleOf(q)));
      const inFront = D2(p.pos, A.pos) < SKIP.front + 1.5, stunA = has(A, STATUS.stun), marksLeft = [A, B, C].some((q) => has(q, STATUS.mark));
      const ok = aw.ok && r.ok && scales.every((x) => Math.abs(x - ERASE.scale) < 1e-6) && mine === 1 && marks.includes('A') && !marks.includes('C') && slot === 'chrollo.timeSkip'
        && s.ok && after.every((x) => x === 1) && inFront && stunA && !marksLeft && ev.of('chrollo:skip', (e) => e.stage === 'hop').length === marks.length && o.leaks().length === 0 && G.ok();
      return { ok, aw: aw.ok ? 'ok' : aw.reason, r: r.ok ? 'ok' : r.reason, scales, mine, marks, slot, s: s.ok ? 'ok' : s.reason, after, inFront, stunA, marksLeft, leaks: o.leaks() };
    });
  },
  // the erasure left to run out: time comes back by itself, the key back to nothing (one use)
  async timeErasureExpires() {
    return court({ ball: false, at: { d: 30, s: 0 }, others: [{ name: 'A', d: 22, s: 0 }] }, async (o) => {
      const { sim, p, pl, A } = o;
      o.awaken(); sim.run(AWAKEN.hold + 0.2, null, NO_STOP);
      act(o, 'a1', {}); sim.run(0.2 + ERASE.dur + 0.4, null, NO_STOP);
      const again = act(o, 'a1', {});
      const ok = pl.time.scaleOf(A) === 1 && !p.anime.chrolloErase && !again.ok && o.leaks().length === 0;
      return { ok, scale: pl.time.scaleOf(A), again: again.reason, leaks: o.leaks() };
    });
  },
  // ---------------------------------------------------------------- Creator Counter
  async counterOneSteal() {
    return court({ ball: false, at: { d: 26, s: 0 }, others: [{ name: 'A', d: 24, s: 0 }] }, async (o) => {
      const { sim, p, pl, L, A, G } = o;
      o.awaken(); sim.run(AWAKEN.hold + 0.2, null, NO_STOP);
      const off = act(o, 'a2', {});
      pl.ball.restart(p, { why: 'test' }); sim.run(0.05, null, NO_STOP);
      const ev = listen(sim, ['chrollo:counter', 'play:ragdoll.start']);
      const r = act(o, 'a2', {});
      sim.run(0.3, null, NO_STOP);
      const s1 = pl.steal.resolveAbility(A, p);
      sim.run(1.6, null, NO_STOP);
      const kept = !!p.ball;
      const s2 = pl.steal.resolveAbility(A, p);
      sim.run(0.2, null, NO_STOP);
      ev.off();
      const ok = !off.ok && off.reason === COUNTER.noBall && r.ok && !s1.ok && kept && ev.of('chrollo:counter', (e) => e.stage === 'steal').length === 1
        && ev.of('play:ragdoll.start', (e) => e.who === A).length >= 1 && s2.ok && G.ok();
      return { ok, off: off.reason, r: r.ok ? 'ok' : r.reason, s1: s1.ok ? 'stolen' : s1.reason, kept, s2: s2.ok ? 'stolen' : s2.reason, counters: ev.of('chrollo:counter').map((e) => e.stage) };
    });
  },
  // ---------------------------------------------------------------- Creator's Secret (part-1 Styles only)
  async secretPartOne() {
    return court({ at: { d: 26, s: 0 }, others: [{ name: 'A', d: 40, s: 18 }] }, async (o) => {
      const { sim, p, pl, L, G } = o;
      pl.ball.restart(o.A, { why: 'test' }); sim.run(0.05, null, NO_STOP);
      o.awaken(); sim.run(AWAKEN.hold + 0.2, null, NO_STOP);
      const early = act(o, 'a3', {});
      spend(o, 'chrollo.timeErasure', 'chrollo.creatorCounter');
      const offered = secretChoices();
      // (cyber and luka are part 2's: with them merged, cyber is offered and taken; without, the move's own pick)
      const here = ['tatlis', 'perfection', 'psychic', 'cyber', 'luka'].filter((id) => !!getStyle(id));
      const want = await act(o, 'a3', { style: 'cyber' });
      sim.run(1.0, null, NO_STOP);
      const M = L.moveset.of(p), left = p.anime.awaken.left, dur = p.anime.awaken.dur;
      const pick = M?.style ?? null;
      const ok = !early.ok && early.reason === SECRET.first && offered.filter((c) => c.ok).map((c) => c.id).join() === here.join()
        && offered.filter((c) => !here.includes(c.id)).every((c) => c.ok === false)
        && want.ok && (here.includes('cyber') ? pick === 'cyber' : here.includes(pick)) && M.source === 'chrollo.creatorsSecret' && left <= dur * SECRET.meter + 1e-6 && left > dur * SECRET.meter - 1.5 && G.ok();
      return { ok, early: early.reason, offered, want: want.ok ? 'ok' : want.reason, pick, left: r3(left), dur };
    });
  },
  // a chosen Style (intent): its awakened kit while awake, its base kit after; the meter at half
  async secretPsychicKit() {
    return court({ ball: false, at: { d: 26, s: 0 }, others: [{ name: 'A', d: 40, s: 18 }] }, async (o) => {
      const { sim, p, pl, L, G } = o;
      o.awaken(); sim.run(AWAKEN.hold + 0.2, null, NO_STOP);
      spend(o, 'chrollo.timeErasure', 'chrollo.creatorCounter');
      const r = act(o, 'a3', { style: 'psychic' });
      sim.run(1.0, null, NO_STOP);
      const awakeA1 = o.slot('a1'), awakeA3 = o.slot('a3');          // no ball: Psychic Blitz; True Power
      const st = L.styleOf(p)?.id;                                   // still Chrollo, wearing Psychic's kit
      L.meters.endAwaken(p, 'test'); sim.run(0.2, null, NO_STOP);
      const baseA1 = o.slot('a1'), baseA2 = o.slot('a2');            // no ball: Teleport, Confusion
      const still = L.moveset.of(p)?.style;
      const ok = r.ok && awakeA1 === 'psychic.blitz' && awakeA3 === 'psychic.truePower' && st === 'chrollo' && baseA1 === 'psychic.teleport' && baseA2 === 'psychic.confusion' && still === 'psychic' && o.leaks().length === 0 && G.ok();
      return { ok, r: r.ok ? 'ok' : r.reason, awakeA1, awakeA3, st, baseA1, baseA2, still };
    });
  },
  // a stubbed registry with all five: Cyber and Luka offered and taken (stub kits made of part-1 moves), then hidden again
  async secretStubbedFive() {
    const stub = (id) => registerStyle({ id, name: id.toUpperCase(), palette: { main: '#888888' }, slots: { a1: { onBall: 'psychic.ordinaryShot', offBall: 'psychic.teleport' }, a2: { onBall: 'tatlis.soulWalk', offBall: 'tatlis.soulCatch' } }, awakening: { id: `${id}.awaken`, slots: { a1: 'psychic.blitz' } } });
    const was = { cyber: getStyle('cyber'), luka: getStyle('luka') };
    stub('cyber'); stub('luka');
    try {
      const offered = secretChoices();
      const res = {};
      for (const want of ['cyber', 'luka']) {
        res[want] = await court({ ball: false, at: { d: 26, s: 0 }, others: [{ name: 'A', d: 40, s: 18 }] }, async (o) => {
          const { sim, p, L } = o;
          o.awaken(); sim.run(AWAKEN.hold + 0.2, null, NO_STOP);
          spend(o, 'chrollo.timeErasure', 'chrollo.creatorCounter');
          const r = act(o, 'a3', { style: want });
          sim.run(1.0, null, NO_STOP);
          return { r: r.ok ? 'ok' : r.reason, pick: L.moveset.of(p)?.style ?? null, a1: o.slot('a1') };
        });
      }
      const ok = offered.every((c) => c.ok) && res.cyber.pick === 'cyber' && res.luka.pick === 'luka' && res.cyber.a1 === 'psychic.blitz';
      return { ok, offered: offered.map((c) => `${c.id}:${c.ok}`), res };
    } finally {
      // the stubs leave the registry: the real Style that was there comes back, or the id is unregistered again
      for (const id of ['cyber', 'luka']) restoreStyle(id, was[id]);
    }
  },
  // ---------------------------------------------------------------- CRIMSON
  async crimsonZone() {
    return court({ at: { d: 26, s: 0 }, others: [{ name: 'A', d: 45, s: 20 }] }, async (o) => {
      const { sim, p, L } = o;
      const b0 = P('move.ballRun', p), s0 = P('steal.cooldown', p), pr0 = P('shoot.prep', p);
      L.meters.add(p, 'zone', 1);
      const z = L.activate(p, 'zone');
      sim.run(0.1, null, NO_STOP);
      const b1 = P('move.ballRun', p), s1 = P('steal.cooldown', p), pr1 = P('shoot.prep', p);
      const fake = L.gate.inputFor(p, { dir: { x: 0, y: 0 }, moves: ['pumpFake', 'shoot'], arrows: [] });
      const ok = z.ok && Math.abs(b1 - b0 * CRIMSON.ballRun) < 1e-6 && Math.abs(s1 - s0 * CRIMSON.stealCd) < 1e-6 && Math.abs(pr1 - pr0 * CRIMSON.prep) < 1e-6
        && !fake.moves.includes('pumpFake') && fake.moves.includes('shoot');
      return { ok, z: z.ok ? 'ok' : z.reason, ballRun: [r3(b0), r3(b1)], steal: [r3(s0), r3(s1)], prep: [r3(pr0), r3(pr1)], moves: fake.moves };
    });
  },
  // ---------------------------------------------------------------- determinism, leaks
  async determinismHash() {
    const once = async () => withDev(() => court({ seed: 11, at: { d: 24, s: -2 }, others: [{ name: 'A', d: 20, s: -2 }, { name: 'B', d: 30, s: 10 }] }, async (o) => {
      const { sim, p, pl, A } = o;
      const ev = listen(sim, ['chrollo:drib', 'chrollo:stun', 'chrollo:cloak', 'chrollo:float', 'chrollo:erase', 'chrollo:skip', 'chrollo:secret', EV.BALL_SCORE, EV.STEAL]);
      act(o, 'a1', {}); sim.run(0.8, null, NO_STOP);
      act(o, 'a2', {}); sim.run(0.3, null, NO_STOP);
      act(o, 'a2', {}); sim.run(3.5, null, NO_STOP);
      pl.ball.restart(A, { why: 'test' }); sim.run(0.05, null, NO_STOP);
      o.awaken(); sim.run(AWAKEN.hold + 0.2, null, NO_STOP);
      act(o, 'a1', {}); sim.run(0.5, null, NO_STOP);
      o.put(p, { d: 21, s: 0 }); sim.run(0.2, null, NO_STOP);
      act(o, 'a1', {}); sim.run(1.0, null, NO_STOP);
      spend(o, 'chrollo.creatorCounter');
      act(o, 'a3', {}); sim.run(1.0, null, NO_STOP);
      ev.off();
      const log = ev.map((e) => `${e.type}:${e.stage || e.result || ''}:${e.pick || ''}:${r3(e.t)}`);
      for (const a of sim.world.athletes) log.push(`${a.name}:${r3(a.pos.x)},${r3(a.pos.y)}`);
      let hsh = 2166136261;
      for (const ch of log.join('|')) { hsh ^= ch.charCodeAt(0); hsh = Math.imul(hsh, 16777619) >>> 0; }
      return { hsh, n: log.length, pick: o.L.moveset.of(p)?.style ?? null };
    }));
    const a = await once(), b = await once();
    return { ok: a.hsh === b.hsh && a.n > 12 && !!a.pick, a, b };
  },
  async noLeaks() {
    return court({ ball: false, at: { d: 30, s: 0 }, others: [{ name: 'A', d: 22, s: 0 }] }, async (o) => {
      const { sim, p, pl, L, A, G } = o;
      // Time Erasure, then the Awakening ended mid-erasure: time comes back, the marks go
      o.awaken(); sim.run(AWAKEN.hold + 0.2, null, NO_STOP);
      act(o, 'a1', {}); sim.run(0.3, null, NO_STOP);
      o.put(p, { d: 23, s: 1 }); sim.run(0.15, null, NO_STOP);
      L.meters.endAwaken(p, 'test'); sim.run(0.3, null, NO_STOP);
      const a = o.leaks(), scale = pl.time.scaleOf(A), mark = has(A, STATUS.mark);
      // the Cloak, then the ball taken away: the form ends
      pl.ball.restart(p, { why: 'test' }); sim.run(0.05, null, NO_STOP);
      act(o, 'a2', {}); sim.run(0.3, null, NO_STOP);
      pl.ball.restart(A, { why: 'test' }); sim.run(0.3, null, NO_STOP);
      const cloak = has(p, STATUS.cloak) || !!pl.forms?.has?.(p, STATUS.cloak);
      sim.run(CLOAK.dur + 0.5, null, NO_STOP);
      const ok = a.length === 0 && scale === 1 && !mark && !cloak && o.leaks().length === 0 && G.ok();
      return { ok, a, scale, mark, cloak, leaks: o.leaks(), guard: G.brief() };
    });
  },
};
