// IZURE on the play layer (request 11 §15; docs/anime/izure.md): the Instinct chain (I -> II -> III on one slot and
// one shared cooldown; each completed step sets the Awakening meter; ordinary plays never fill it; III blinds the
// opponents near him - their view only; the chain expires; the Awakening opens on the full meter), the i-frames of a
// burst, Fast Step (a stun, never the ball), Last Push (a steal attempt meets the evasion and breaks the stealer's
// ankles; the endings: dash, wraparound finish, corner shot), Fakeout (the defender bites, an open shot), Try Harder
// (three points, awarded once), TOMOWARE (ability steals and knocks only), a determinism hash, no leaks.
//   node tools/anime-test.mjs play-izure
import { makeSim } from './harness.js';
import { ACT, EV, PROT, STEAL_OUT } from '../play/contracts.js';
import { GUARD_CATS } from '../play/guard.js';
import { SHOOT_EV, rimOf } from '../play/shoot.js';
import { DEV } from '../balance.js';
import { P } from '../parity/index.js';
import { getAbility } from '../core/ability.js';
import '../styles/izure/index.js';
import { stageOf } from '../styles/izure/chain.js';
import { CHAIN, I1, I2, I3, FAST, LAST, FAKE, TRY, TOMOWARE, AWAKEN } from '../styles/izure/config.js';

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
  const sim = await makeSim({ seed, mode: 'practice', play: true, you: { style: 'izure', ball, brain: 'idle' } });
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
    out.holder = () => pl.holder()?.name ?? null;
    out.rimD = (who = p) => D2(who.pos, rimOf(h));
    out.ready = (id) => { const st = L.abilities.stateOf(p, getAbility(id)); st.cd = 0; st.charges = st.chargesMax; return st; };
    out.slot = (k = 'a1') => L.abilities.slotAbility?.(p, k)?.id ?? null;
    out.awaken = () => { L.meters.add(p, 'awaken', 1); const r = L.activate(p, 'awaken'); sim.run(0.05, null, NO_STOP); return r; };
    out.stunned = (q) => (q.anime?.statuses || []).some((s) => s.cat === 'stun' || s.flags?.stunned) || L.status.noControl(q);
    out.leaks = () => leaks(out);
    return await fn(out);
  } finally { sim.dispose(); }
}
function leaks(o) {
  const { sim, p, L, pl } = o, out = [];
  for (const a of sim.world.athletes) for (const s of a.anime?.statuses || []) if ((String(s.source || '').startsWith('izure.') || String(s.id).startsWith('izure.')) && s.cat !== 'ankle' && s.cat !== 'stun') out.push(`${a.name}:${s.id}`);
  for (const a of sim.world.athletes) for (const w of a.play?.prot || []) if (String(w.source || '').startsWith('izure.') || String(w.act || '').includes('izure.')) out.push(`${a.name}:prot:${w.cat}`);
  if ((p.play?.runs || []).some((r) => !r.done && String(r.id).startsWith('ability:izure.'))) out.push('slot');
  if (L.abilities.running(p).some((r) => r.ab.id.startsWith('izure.') && !r.done)) out.push('run');
  if (p.noCatch) out.push('noCatch');
  return out;
}
const act = (o, slot, intent = {}) => o.L.activate(o.p, slot, intent);
const meter = (o) => r3(o.p.anime.meter.awaken);

export const tests = {
  // ---------------------------------------------------------------- the Instinct chain
  async chainProgress() {
    return court({ at: { d: 22, s: 0 }, others: [{ name: 'A', d: 15, s: 0 }] }, async (o) => {
      const { sim, p, L, A, G } = o;
      const ev = listen(sim, ['izure:chain', 'izure:instinct3', 'vis:effect']);
      const s0 = stageOf(p, L);
      const r1 = act(o, 'a1', {}); sim.run(I1.cut + I1.tail + 0.1, null, NO_STOP);
      const m1 = meter(o), s1 = stageOf(p, L);
      const busy = act(o, 'a1', {});                                    // the shared cooldown
      o.ready('izure.instinct2');
      o.put(A, { d: o.rimD() - 6, s: 0 }); sim.run(0.05, null, NO_STOP);
      const r2 = act(o, 'a1', {}); sim.run(I2.segs * I2.seg + I2.tail + 0.1, null, NO_STOP);
      const m2 = meter(o), s2 = stageOf(p, L);
      o.ready('izure.instinct3');
      o.put(A, { d: o.rimD() - 6, s: 0 }); sim.run(0.05, null, NO_STOP);
      const r3_ = act(o, 'a1', {}); sim.run(I3.burst + I3.tail + 0.1, null, NO_STOP);
      const m3 = meter(o), s3 = stageOf(p, L);
      const blinded = L.visibility.effectsFor(A).length > 0, mine = L.visibility.effectsFor(p).length === 0;
      const aw = L.activate(p, 'awaken'); sim.run(0.05, null, NO_STOP);
      ev.off();
      const ok = s0 === 0 && r1.ok && m1 === CHAIN.level[0] && s1 === 1 && !busy.ok && r2.ok && m2 === CHAIN.level[1] && s2 === 2 && r3_.ok && m3 === 1 && s3 === 0
        && blinded && mine && aw.ok && !!p.anime.awaken.active && !!p.ball && G.ok();
      return { ok, s: [s0, s1, s2, s3], m: [m1, m2, m3], busy: busy.reason, r: [r1.ok, r2.ok, r3_.ok], blinded, mine, aw: aw.ok ? 'ok' : aw.reason, guard: G.brief() };
    });
  },
  // the Awakening meter is the chain's: ordinary plays fill the Zone meter, never this one
  async ordinaryPlaysDontFill() {
    return court({ at: { d: 22, s: 0 } }, async (o) => {
      const { p, L } = o;
      for (let i = 0; i < 5; i++) { L.meters.gain(p, 'score'); L.meters.gain(p, 'steal'); }
      const aw = p.anime.meter.awaken, zone = p.anime.meter.zone;
      const r = L.activate(p, 'awaken');
      const ok = aw === 0 && zone > 0 && !r.ok;
      return { ok, aw, zone: r3(zone), r: r.reason };
    });
  },
  // 30 s without the next step: the chain (and a meter short of full) starts again
  async chainExpires() {
    return court({ at: { d: 22, s: 0 }, others: [{ name: 'A', d: 15, s: 0 }] }, async (o) => {
      const { sim, p, L } = o;
      act(o, 'a1', {}); sim.run(0.3, null, NO_STOP);
      const m1 = meter(o);
      sim.run(CHAIN.expire + 0.5, null, NO_STOP);
      const ok = m1 === CHAIN.level[0] && meter(o) === 0 && stageOf(p, L) === 0;
      return { ok, m1, after: meter(o), stage: stageOf(p, L) };
    });
  },
  // the bursts are protected: a steal at him mid-burst does not take the ball
  async instinctIframes() {
    return court({ at: { d: 22, s: 0 }, others: [{ name: 'A', d: 19, s: 0 }] }, async (o) => {
      const { sim, p, pl, A } = o;
      act(o, 'a1', {}); sim.run(0.03, null, NO_STOP);
      const out = pl.protect.stealOutcome(A, p, {}).out;
      sim.run(0.4, null, NO_STOP);
      const ok = out !== STEAL_OUT.OPEN && o.holder() === p.name && o.G.ok();
      return { ok, out, holder: o.holder() };
    });
  },
  // Instinct II: four displacements in different directions, all on the court; seeded (two runs agree)
  async instinct2Erratic() {
    const once = () => court({ seed: 5, at: { d: 22, s: 0 }, others: [{ name: 'A', d: 15, s: 0 }] }, async (o) => {
      const { sim, p } = o;
      const st = p.anime.izure = { stage: 1, level: CHAIN.level[0], last: o.pl.now(), n: 1 };
      o.L.meters.add(p, 'awaken', CHAIN.level[0]);
      void st;
      const ev = listen(sim, ['izure:instinct2']);
      const x0 = { ...p.pos };
      const r = act(o, 'a1', {});
      sim.run(I2.segs * I2.seg + I2.tail + 0.1, null, NO_STOP);
      ev.off();
      const segs = ev.of('izure:instinct2', (e) => e.stage === 'seg');
      const dirs = segs.map((e) => Math.atan2(e.dir.y, e.dir.x));
      let turns = 0; for (let i = 1; i < dirs.length; i++) if (Math.abs(Math.atan2(Math.sin(dirs[i] - dirs[i - 1]), Math.cos(dirs[i] - dirs[i - 1]))) > 0.5) turns++;
      return { r: r.ok, n: segs.length, turns, moved: r3(D2(x0, p.pos)), end: [r3(p.pos.x), r3(p.pos.y)], ok: o.G.ok(), holder: o.holder() === p.name };
    });
    const a = await once(), b = await once();
    const ok = a.r && a.n === I2.segs && a.turns >= I2.segs - 2 && a.moved > 1 && a.ok && a.holder && a.end[0] === b.end[0] && a.end[1] === b.end[1];
    return { ok, a, b };
  },
  // ---------------------------------------------------------------- Fast Step
  async fastStepStuns() {
    return court({ ball: false, at: { d: 30, s: 0 }, others: [{ name: 'A', d: 22, s: 0 }] }, async (o) => {
      const { sim, p, pl, A, G } = o;
      pl.ball.restart(A, { why: 'test' }); sim.run(0.05, null, NO_STOP);
      const ev = listen(sim, ['izure:fastStep']);
      const x0 = { ...p.pos };
      const r = act(o, 'a2', {});
      let stun = false;
      sim.hooks.frame.push(() => { if (o.stunned(A)) stun = true; });
      sim.run(FAST.dur + FAST.tail + FAST.hands + 0.05, null, NO_STOP);
      ev.off();
      const hit = ev.of('izure:fastStep', (e) => e.stage === 'hit')[0];
      const ok = r.ok && !!hit && stun && o.holder() !== p.name && D2(x0, p.pos) > FAST.dist * 0.5 && o.leaks().length === 0 && G.ok();
      return { ok, r: r.ok ? 'ok' : r.reason, hit: !!hit, stun, holder: o.holder(), moved: r3(D2(x0, p.pos)), leaks: o.leaks(), guard: G.brief() };
    });
  },
  // ---------------------------------------------------------------- Last Push
  // a steal attempt in reach meets the evasion: the stealer's ankles break, Izure keeps the ball
  async lastPushEvades() {
    return court({ at: { d: 24, s: 0 }, others: [{ name: 'A', d: 20, s: 0 }] }, async (o) => {
      const { sim, p, pl, A, G } = o;
      const ev = listen(sim, ['izure:lastPush', EV.ANKLE, EV.STEAL]);
      const r = act(o, 'a2', {});
      sim.run(0.4, null, NO_STOP);
      o.put(A, { d: o.rimD() - 3, s: 0.5 }); sim.run(0.02, null, NO_STOP);
      const press = pl.input.press(A, ACT.STEAL, {});
      sim.run(1.2, null, NO_STOP);
      const mid = o.holder();
      sim.run(LAST.dur + LAST.follow, null, NO_STOP);
      ev.off();
      const st = ev.of('izure:lastPush').map((e) => e.stage);
      const ok = r.ok && st.includes('evade') && ev.of(EV.ANKLE, (e) => e.who === A).length > 0 && mid === p.name && st.includes('off') && o.leaks().length === 0 && G.ok();
      return { ok, r: r.ok ? 'ok' : r.reason, press: press?.ok ?? press, stages: st, ankle: ev.of(EV.ANKLE).map((e) => `${e.who?.name}:${e.cause}:${e.source}:${r3(e.t)}`), mid, leaks: o.leaks(), guard: G.brief() };
    });
  },
  // the endings: nobody near -> a dash; inside the arc with a defender near -> the wraparound finish; in the corner
  // beyond the arc with a defender near -> a corner shot (a three)
  async lastPushEndings() {
    const run = (at, opp) => court({ at, others: opp ? [{ name: 'A', ...opp }] : [{ name: 'A', d: 40, s: 20 }] }, async (o) => {
      const { sim, p, A } = o;
      const ev = listen(sim, ['izure:lastPush', SHOOT_EV.RELEASE, 'play:finish.rim']);
      const r = act(o, 'a2', {});
      // hold everyone where they are for the 3 s (the scenario is the spot)
      sim.run(LAST.dur - 0.1, null, NO_STOP);
      o.put(p, at); if (opp) o.put(A, opp);
      sim.run(LAST.follow + 0.3, null, NO_STOP);
      ev.off();
      const st = ev.of('izure:lastPush').map((e) => e.stage);
      const rel = ev.of(SHOOT_EV.RELEASE, (e) => e.who === p)[0];
      return { r: r.ok, stages: st, relPts: rel?.pts ?? null, ok: o.G.ok() && o.leaks().length === 0 };
    });
    const dash = await run({ d: 24, s: 0 }, null);
    const wrap = await run({ d: 14, s: 4 }, { d: 10, s: 4 });
    const corner = await run({ d: 23, s: 21 }, { d: 20, s: 18 });
    const ok = dash.r && dash.stages.includes('dash') && wrap.r && wrap.stages.includes('wrap') && wrap.stages.includes('finish')
      && corner.r && corner.stages.includes('corner') && corner.relPts === 3 && dash.ok && wrap.ok && corner.ok;
    return { ok, dash, wrap, corner };
  },
  // ---------------------------------------------------------------- Fakeout, Try Harder
  async fakeoutBite() {
    return court({ at: { d: 20, s: 0 }, others: [{ name: 'A', d: 15, s: 0 }] }, async (o) => {
      const { sim, p, A, G } = o;
      o.awaken(); sim.run(AWAKEN.hold + 0.2, null, NO_STOP);
      o.put(p, { d: 20, s: 0 }); o.put(A, { d: 15, s: 0 }); sim.run(0.05, null, NO_STOP);
      const ev = listen(sim, ['izure:fakeout', SHOOT_EV.RELEASE]);
      const r = act(o, 'a1', {});
      sim.run(3.5, null, NO_STOP);
      ev.off();
      const bite = ev.of('izure:fakeout', (e) => e.stage === 'bite')[0];
      const rel = ev.of(SHOOT_EV.RELEASE, (e) => e.who === p)[0];
      const ok = r.ok && bite?.victim === A && !!bite.stunned && !!rel && o.leaks().length === 0 && G.ok();
      return { ok, r: r.ok ? 'ok' : r.reason, bite: !!bite, stages: ev.of('izure:fakeout').map((e) => e.stage), pts: rel?.pts, leaks: o.leaks(), guard: G.brief() };
    });
  },
  async tryHarderThree() {
    const runs = [];
    for (const seed of [1, 2, 3]) {
      runs.push(await court({ seed, at: { d: 22, s: 3 }, others: [{ name: 'A', d: 17, s: 3 }] }, async (o) => {
        const { sim, p, L, G } = o;
        o.awaken(); sim.run(AWAKEN.hold + 0.2, null, NO_STOP);
        o.put(p, { d: 22, s: 3 }); o.put(o.A, { d: 17, s: 3 }); sim.run(0.05, null, NO_STOP);
        const ev = listen(sim, ['izure:tryHarder', EV.BALL_SCORE]);
        const r = act(o, 'a3', {});
        sim.run(5, null, NO_STOP);
        ev.off();
        const sc = ev.of(EV.BALL_SCORE);
        const good = r.ok && sc.length === 1 && sc[0].pts === TRY.pts && L.abilities.usesLeft(p, 'izure.tryHarder') === 0 && o.leaks().length === 0 && G.ok();
        return { seed, good, r: r.ok ? 'ok' : r.reason, pts: sc.map((e) => e.pts), stages: ev.of('izure:tryHarder').map((e) => e.stage), leaks: o.leaks(), guard: G.brief() };
      }));
    }
    const far = await court({ at: { d: TRY.range + 3, s: 0 } }, async (o) => { o.awaken(); o.sim.run(AWAKEN.hold + 0.2, null, NO_STOP); o.put(o.p, { d: TRY.range + 3, s: 0 }); return act(o, 'a3', {}); });
    return { ok: runs.every((x) => x.good) && !far.ok && far.reason === TRY.tooFar, runs, far: far.reason };
  },
  // ---------------------------------------------------------------- TOMOWARE
  async tomowareGuards() {
    return court({ at: { d: 22, s: 0 } }, async (o) => {
      const { sim, p, pl, L } = o;
      const c0 = P('dribble.charges', p);
      L.meters.add(p, 'zone', 1);
      const z = L.activate(p, 'zone');
      sim.run(0.2, null, NO_STOP);
      const c1 = P('dribble.charges', p), abil = pl.protect.has(p, PROT.STEAL_ABILITY), knock = pl.protect.has(p, GUARD_CATS.KNOCK), ord = pl.protect.has(p, PROT.STEAL);
      sim.run(TOMOWARE.dur + 0.5, null, NO_STOP);
      const after = pl.protect.has(p, PROT.STEAL_ABILITY);
      const ok = z.ok && c1 === c0 + TOMOWARE.charges && abil && knock && !ord && !after && o.leaks().length === 0;
      return { ok, z: z.ok ? 'ok' : z.reason, c0, c1, abil, knock, ord, after, leaks: o.leaks() };
    });
  },
  // ---------------------------------------------------------------- determinism, leaks
  async determinismHash() {
    const once = async () => withDev(() => court({ seed: 11, at: { d: 22, s: -2 }, others: [{ name: 'A', d: 16, s: -2 }] }, async (o) => {
      const { sim, p, pl } = o;
      const ev = listen(sim, ['izure:instinct1', 'izure:instinct2', 'izure:instinct3', 'izure:lastPush', 'izure:fakeout', 'izure:tryHarder', EV.BALL_SCORE, EV.ANKLE, SHOOT_EV.RELEASE]);
      for (const id of ['izure.instinct1', 'izure.instinct2', 'izure.instinct3']) { o.ready(id); act(o, 'a1', {}); sim.run(0.8, null, NO_STOP); }
      act(o, 'a2', {}); sim.run(0.5, null, NO_STOP);
      pl.input.press(o.A, ACT.STEAL, {}); sim.run(4, null, NO_STOP);
      if (!p.ball) pl.ball.restart(p, { why: 'test' });
      o.put(p, { d: 20, s: 0 }); o.put(o.A, { d: 15, s: 0 });
      o.awaken(); sim.run(AWAKEN.hold + 0.2, null, NO_STOP);
      act(o, 'a1', {}); sim.run(3.5, null, NO_STOP);
      if (!p.ball) pl.ball.restart(p, { why: 'test' });
      o.put(p, { d: 22, s: 3 }); sim.run(0.05, null, NO_STOP);
      act(o, 'a3', {}); sim.run(4.5, null, NO_STOP);
      ev.off();
      const log = ev.map((e) => `${e.type}:${e.stage || ''}:${r3(e.t)}`);
      for (const a of sim.world.athletes) log.push(`${a.name}:${r3(a.pos.x)},${r3(a.pos.y)}`);
      let hsh = 2166136261;
      for (const ch of log.join('|')) { hsh ^= ch.charCodeAt(0); hsh = Math.imul(hsh, 16777619) >>> 0; }
      return { hsh, n: log.length };
    }));
    const a = await once(), b = await once();
    return { ok: a.hsh === b.hsh && a.n > 15, a, b };
  },
  async noLeaks() {
    return court({ at: { d: 22, s: 0 }, others: [{ name: 'A', d: 16, s: 0 }] }, async (o) => {
      const { sim, p, pl, L, G } = o;
      act(o, 'a1', {}); sim.run(0.05, null, NO_STOP);
      L.engine.knockdown(p, 1, null, { by: o.A, source: 'test' }); sim.run(2.5, null, NO_STOP);
      const a = o.leaks();
      if (!p.ball) pl.ball.restart(p, { why: 'test' });
      act(o, 'a2', {}); sim.run(0.8, null, NO_STOP);
      L.engine.knockdown(p, 1, null, { by: o.A, source: 'test' }); sim.run(LAST.dur + 2.5, null, NO_STOP);
      const b = o.leaks();
      if (!p.ball) pl.ball.restart(p, { why: 'test' });
      o.awaken(); sim.run(AWAKEN.hold + 0.2, null, NO_STOP);
      o.put(p, { d: 20, s: 0 }); sim.run(0.05, null, NO_STOP);
      act(o, 'a1', {}); sim.run(0.15, null, NO_STOP);
      L.engine.knockdown(p, 1, null, { by: o.A, source: 'test' }); sim.run(3, null, NO_STOP);
      const c = o.leaks(), open = pl.score.list().length;
      L.meters.endAwaken(p, 'test'); sim.run(0.3, null, NO_STOP);
      const ok = a.length === 0 && b.length === 0 && c.length === 0 && open === 0 && o.leaks().length === 0 && G.ok();
      return { ok, a, b, c, open, guard: G.brief() };
    });
  },
};
