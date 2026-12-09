// QUICK on the play layer (request 11 §12; docs/anime/quick.md): Dash (about a quarter of the court, steered along a
// curve within a turn rate, the same distance under a slow, refused with the ball, the block-range bonus for the dash
// and a moment after, a jump mid-dash is legal and ends it), Boost (3 s of faster running, refused when slowed and
// ended by a slow), Speed (stacks with Boost; a real steal attempt meets an automatic dribble: the stealer's ankles
// break and Quick keeps it - without Speed the same steal works), SPRINTER, the Awakening without the ball, a
// determinism hash, no leaks. Every test guards the ball's integrity every frame.
//   node tools/anime-test.mjs play-quick
import { makeSim } from './harness.js';
import { ACT, EV } from '../play/contracts.js';
import { rimOf } from '../play/shoot.js';
import { DEV } from '../balance.js';
import { P } from '../parity/index.js';
import { getAbility } from '../core/ability.js';
import '../styles/quick/index.js';
import { DASH, BOOST, SPEED, SPRINTER, AWAKEN } from '../styles/quick/config.js';

const NO_STOP = { stopAtOver: false };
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
async function court({ seed = 7, ball = true, at = { d: 20, s: 0 }, others = [] } = {}, fn) {
  const sim = await makeSim({ seed, mode: 'practice', play: true, you: { style: 'quick', ball, brain: 'idle' } });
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
    out.toward = toward;
    out.put = (who, o) => place(sim, who, pos(o).x, pos(o).y, o.face ?? toward(pos(o), who === p ? rimOf(h) : p.pos));
    out.put(p, at);
    for (const o of others) out.put(out[o.name], o);
    sim.run(0.05, null, NO_STOP);
    out.G = guard(sim);
    out.holder = () => pl.holder()?.name ?? null;
    out.rimD = () => D2(p.pos, rimOf(h));
    out.running = (id) => L.abilities.running(p).some((r) => r.ab.id === id && !r.done);
    out.ready = (id) => { const st = L.abilities.stateOf(p, getAbility(id)); st.cd = 0; st.charges = st.chargesMax; return st; };
    out.awaken = () => { L.meters.add(p, 'awaken', 1); const r = L.activate(p, 'awaken'); sim.run(0.05, null, NO_STOP); return r; };
    out.leaks = () => leaks(out);
    return await fn(out);
  } finally { sim.dispose(); }
}
function leaks(o) {
  const { sim, p, L, pl } = o, out = [];
  for (const a of sim.world.athletes) for (const s of a.anime?.statuses || []) if ((String(s.source || '').startsWith('quick.') || String(s.id).startsWith('quick.')) && s.cat !== 'ankle' && s.cat !== 'stun') out.push(`${a.name}:${s.id}`);   // (a knockdown / stun runs its own clock)
  for (const a of sim.world.athletes) for (const w of a.play?.prot || []) if (String(w.source || '').startsWith('quick.') || String(w.act || '').includes('quick.')) out.push(`${a.name}:prot:${w.cat}`);
  if (pl.reserve.list().some((R) => String(R.kind).startsWith('quick.'))) out.push('reservation');
  if ((p.play?.runs || []).some((r) => !r.done && String(r.id).startsWith('ability:quick.'))) out.push('slot');
  if (L.abilities.running(p).some((r) => r.ab.id.startsWith('quick.') && !r.done)) out.push('run');
  if (pl.ball.state().reserved && pl.ball.state().reserved.until > pl.now()) out.push('ballReserved');
  return out;
}
const act = (o, slot, intent = {}) => o.L.activate(o.p, slot, intent);
const angD = (a, b) => Math.abs(Math.atan2(Math.sin(a - b), Math.cos(a - b)));

const slow = (o, k = 0.5, dur = 5) => o.L.status.apply(o.p, { id: 't.slow', name: 'SLOW', cat: 'slow', family: 't.slow', caps: { runSpeed: { mul: k }, 'pp.move.run': { mul: k }, 'pp.move.ballRun': { mul: k } }, dur });
const across = (o) => ({ x: 0, y: o.p.pos.y > o.h.y ? -1 : 1 });
export const tests = {
  // ---------------------------------------------------------------- Dash
  // about a quarter of the court (0.25 x 94 ft), off the ball, and the same under a slow (it ignores movement debuffs)
  async dashDistance() {
    const run = (slowed) => court({ ball: false, at: { d: 40, s: -12 } }, async (o) => {
      const { sim, p, G } = o;
      if (slowed) slow(o);
      const x0 = { ...p.pos };
      const r = act(o, 'a1', { dir: across(o) });
      sim.run(DASH.lean + DASH.dur + DASH.settle + 0.3, null, NO_STOP);
      const d = r3(D2(x0, p.pos));
      sim.run(DASH.blockTail, null, NO_STOP);
      return { r: r.ok ? 'ok' : r.reason, d, leaks: o.leaks(), g: G.ok() };
    });
    const a = await run(false), b = await run(true);
    const ok = a.r === 'ok' && b.r === 'ok' && a.d > 0.2 * 94 && a.d < 0.3 * 94 && Math.abs(a.d - b.d) < 1.5 && a.leaks.length === 0 && a.g && b.g;
    return { ok, plain: a, slowed: b };
  },
  // steered: the heading follows the target within the turn rate - the path curves (no snap)
  async dashSteer() {
    return court({ ball: false, at: { d: 40, s: -12 } }, async (o) => {
      const { sim, p, h, G } = o;
      const ev = listen(sim, ['quick:dash']);
      const hd = [];
      sim.hooks.frame.push(() => { if (o.running('quick.dash') && Math.hypot(p.vel.x, p.vel.y) > DASH.speed * 0.8) hd.push(Math.atan2(p.vel.y, p.vel.x)); });
      // start along the court, a target off to the side: it bends toward it
      const to = { x: p.pos.x - h.dir * 4, y: p.pos.y + 18 };
      const x0 = { ...p.pos };
      const r = act(o, 'a1', { dir: { x: -h.dir, y: 0 }, to });
      sim.run(DASH.lean + DASH.dur + DASH.settle + 0.2, null, NO_STOP);
      ev.off();
      let maxStep = 0;
      for (let i = 1; i < hd.length; i++) { const dd = Math.abs(Math.atan2(Math.sin(hd[i] - hd[i - 1]), Math.cos(hd[i] - hd[i - 1]))); maxStep = Math.max(maxStep, dd); }
      const ok = r.ok && p.pos.y - x0.y > 6 && D2(p.pos, to) < 8 && maxStep <= DASH.turnRate * DASH.seg * 2.2 + 0.02 && ev.of('quick:dash', (e) => e.stage === 'turn').length > 0 && G.ok();
      return { ok, r: r.ok ? 'ok' : r.reason, lateral: r3(p.pos.y - x0.y), toD: r3(D2(p.pos, to)), maxStep: r3(maxStep), turns: ev.of('quick:dash', (e) => e.stage === 'turn').length };
    });
  },
  async dashRefusals() {
    return court({ ball: true, at: { d: 30, s: 0 } }, async (o) => {
      const r = act(o, 'a1', {});
      return { ok: !r.ok && r.reason === 'have ball' && o.G.ok(), r: r.reason };
    });
  },
  // the block bonus during the dash and a moment after; a jump mid-dash is legal (it ends the dash, a real block try)
  async dashBlockJump() {
    return court({ ball: false, at: { d: 40, s: -12 } }, async (o) => {
      const { sim, p, pl, G } = o;
      const base = P('block.r', p);
      const ev = listen(sim, ['quick:dash']);
      const r = act(o, 'a1', { dir: across(o) });
      sim.run(DASH.lean + 0.3, null, NO_STOP);
      const during = P('block.r', p);
      const j = pl.input.press(p, ACT.JUMP, {});
      sim.run(0.1, null, NO_STOP);
      const jumped = ev.of('quick:dash', (e) => e.stage === 'jump').length === 1, still = P('block.r', p);
      sim.run(DASH.dur + DASH.settle + DASH.blockTail + 0.5, null, NO_STOP);
      ev.off();
      const after = P('block.r', p);
      const ok = r.ok && Math.abs(during - base - DASH.blockAdd) < 1e-9 && j?.ok !== false && jumped && still > base && Math.abs(after - base) < 1e-9 && !o.running('quick.dash') && o.leaks().length === 0 && G.ok();
      return { ok, base, during, still, after, jump: j?.ok ?? j, jumped, leaks: o.leaks() };
    });
  },
  // ---------------------------------------------------------------- Boost
  async boostSpeed() {
    return court({ ball: true, at: { d: 30, s: 0 } }, async (o) => {
      const { sim, p, L } = o;
      const base = P('move.run', p), baseBall = P('move.ballRun', p);
      const r = act(o, 'a2', {});
      sim.run(0.2, null, NO_STOP);
      const on = P('move.run', p), onBall = P('move.ballRun', p);
      sim.run(BOOST.dur + 0.2, null, NO_STOP);
      const off = P('move.run', p);
      // refused while slowed; a slow landing during a Boost ends it
      o.ready('quick.boost'); slow(o, 0.8, 1);
      const r2 = act(o, 'a2', {});
      sim.run(1.2, null, NO_STOP);
      o.ready('quick.boost');
      const r3x = act(o, 'a2', {});
      sim.run(0.3, null, NO_STOP);
      const had = L.status.has(p, 'quick.boost');
      slow(o, 0.8, 1); sim.run(0.1, null, NO_STOP);
      const cut = !L.status.has(p, 'quick.boost');
      const ok = r.ok && Math.abs(on - base * BOOST.speed) < 1e-6 && Math.abs(onBall - baseBall * BOOST.speed) < 1e-6 && Math.abs(off - base) < 1e-9 && !r2.ok && r2.reason === BOOST.slowed && r3x.ok && had && cut && o.G.ok();
      return { ok, base, on, off, r2: r2.reason, had, cut };
    });
  },
  // ---------------------------------------------------------------- Speed
  async speedStacks() {
    return court({ ball: false, at: { d: 30, s: 0 } }, async (o) => {
      const { sim, p, L } = o;
      const base = P('move.run', p);
      o.awaken(); sim.run(AWAKEN.hold + 0.2, null, NO_STOP);
      const r = act(o, 'a3', {});
      sim.run(0.3, null, NO_STOP);
      const speed = P('move.run', p);
      const b = act(o, 'a2', {});
      sim.run(0.2, null, NO_STOP);
      const both = P('move.run', p);
      sim.run(SPEED.dur + 0.5, null, NO_STOP);
      const after = P('move.run', p);
      const ok = r.ok && b.ok && speed > base * 1.2 && both > speed * 1.1 && Math.abs(after - base) < 1e-9 && L.abilities.usesLeft(p, 'quick.speed') === 0 && !o.running('quick.speed') && o.leaks().length === 0;
      return { ok, base, speed, both, after, leaks: o.leaks() };
    });
  },
  // a real steal attempt meets the automatic dribble (dribble frames: the stealer is ankle-broken, Quick keeps it);
  // the same steal without Speed takes the ball (the control)
  async speedAutoDribble() {
    const run = (speed) => withDev(() => court({ ball: true, at: { d: 26, s: 0 }, others: [{ name: 'S', d: 23.5, s: 1 }] }, async (o) => {
      const { sim, p, pl, S, G } = o;
      if (speed) { o.awaken(); sim.run(AWAKEN.hold + 0.2, null, NO_STOP); act(o, 'a3', {}); sim.run(0.3, null, NO_STOP); }
      o.put(p, { d: 26, s: 0 }); o.put(S, { d: 23.5, s: 1 }); sim.run(0.05, null, NO_STOP);
      const ev = listen(sim, [EV.STEAL, EV.ANKLE, 'quick:speed']);
      pl.input.setAim(S, { x: p.pos.x, y: p.pos.y });
      pl.input.press(S, ACT.STEAL, {});
      sim.run(1.2, null, NO_STOP);
      ev.off();
      const st = ev.of(EV.STEAL, (e) => e.who === S)[0];
      return { steal: st?.result ?? 'none', ankle: ev.of(EV.ANKLE, (e) => e.who === S).length, evades: ev.of('quick:speed', (e) => e.stage === 'evade').length, holder: o.holder(), g: G.ok() };
    }));
    const on = await run(true), off = await run(false);
    const ok = on.steal === 'ankle' && on.ankle === 1 && on.evades === 1 && on.holder === 'You' && off.steal === 'steal' && off.evades === 0 && off.holder === 'S' && on.g && off.g;
    return { ok, on, off };
  },
  // ---------------------------------------------------------------- SPRINTER, the Awakening
  async sprinterAlways() {
    return court({ ball: false, at: { d: 30, s: 0 }, others: [{ name: 'A', d: 40, s: 10 }] }, async (o) => {
      const { sim, p, pl, L } = o;
      const base = P('move.run'), baseBall = P('move.ballRun');
      L.meters.add(p, 'zone', 1);
      const z = L.activate(p, 'zone');
      sim.run(0.2, null, NO_STOP);
      const off = P('move.run', p);
      pl.ball.restart(p, { why: 'test' }); sim.run(0.1, null, NO_STOP);
      const on = P('move.ballRun', p);
      sim.run(SPRINTER.dur + 0.5, null, NO_STOP);
      const left = (p.anime?.statuses || []).filter((s) => String(s.id).startsWith('quick.')).map((s) => s.id);
      const ok = z.ok && Math.abs(off - base * SPRINTER.speed) < 1e-6 && Math.abs(on - baseBall * SPRINTER.speed) < 1e-6 && left.length === 0;
      return { ok, z: z.ok ? 'ok' : z.reason, off, on, left };
    });
  },
  async awakenNoBall() {
    return court({ ball: false, at: { d: 30, s: 0 } }, async (o) => {
      const r = o.awaken();
      return { ok: r.ok && !!o.p.anime.awaken.active && o.L.styleOf(o.p).awakening.hold === AWAKEN.hold, r: r.ok ? 'ok' : r.reason };
    });
  },
  async determinismHash() {
    const once = async () => withDev(() => court({ seed: 11, ball: false, at: { d: 40, s: -10 }, others: [{ name: 'S', d: 30, s: 4 }] }, async (o) => {
      const { sim, p, pl, S } = o;
      const ev = listen(sim, ['quick:dash', 'quick:boost', 'quick:speed', EV.STEAL, EV.ANKLE]);
      act(o, 'a1', { to: o.pos({ d: 25, s: 6 }) });
      sim.run(1.3, null, NO_STOP);
      act(o, 'a2', {});
      sim.run(0.5, null, NO_STOP);
      pl.ball.restart(p, { why: 'test' });
      o.awaken(); sim.run(AWAKEN.hold + 0.2, null, NO_STOP);
      act(o, 'a3', {});
      o.put(p, { d: 26, s: 0 }); o.put(S, { d: 23.5, s: 1 }); sim.run(0.05, null, NO_STOP);
      pl.input.setAim(S, { x: p.pos.x, y: p.pos.y }); pl.input.press(S, ACT.STEAL, {});
      sim.run(1.5, null, NO_STOP);
      ev.off();
      const log = ev.map((e) => `${e.type}:${e.stage || e.result || ''}:${r3(e.t)}`);
      for (const a of sim.world.athletes) log.push(`${a.name}:${r3(a.pos.x)},${r3(a.pos.y)}`);
      let hsh = 2166136261;
      for (const ch of log.join('|')) { hsh ^= ch.charCodeAt(0); hsh = Math.imul(hsh, 16777619) >>> 0; }
      return { hsh, n: log.length };
    }));
    const a = await once(), b = await once();
    return { ok: a.hsh === b.hsh && a.n > 8, a, b };
  },
  async noLeaks() {
    return court({ ball: false, at: { d: 40, s: -10 }, others: [{ name: 'A', d: 30, s: 8 }] }, async (o) => {
      const { sim, p, pl, L, G } = o;
      act(o, 'a1', { dir: across(o) });
      sim.run(0.3, null, NO_STOP);
      L.engine.knockdown(p, 1, null, { by: o.A, source: 'test' });
      sim.run(2.5, null, NO_STOP);
      const a = o.leaks();
      pl.ball.restart(p, { why: 'test' });
      o.awaken(); sim.run(AWAKEN.hold + 0.2, null, NO_STOP);
      act(o, 'a3', {});
      sim.run(1, null, NO_STOP);
      L.meters.endAwaken(p, 'test');
      sim.run(SPEED.dur + 0.5, null, NO_STOP);
      const b = o.leaks(), prot = (p.play?.prot || []).filter((w) => String(w.source || '').startsWith('quick.')).length;
      const ok = a.length === 0 && b.length === 0 && prot === 0 && G.ok();
      return { ok, a, b, prot, guard: G.brief() };
    });
  },
};
