// FETCH on the play layer (request 11 §13; docs/anime/fetch.md): Dive (a loose ball his hands really meet: caught;
// too high, too far, taken first: a whiff; refused with the ball or with no loose ball - the game's toast), Floater
// (the euro step goes to one side then the other, in the paint only, a high arc, 2 points, blockable; forced make /
// miss), the Awakening needs the ball, Catch (an enemy shot taken out of the air - never scores; an enemy pass
// intercepted; refused with nothing of theirs in the air), a determinism hash, no leaks. Every test guards the ball's
// integrity every frame.
//   node tools/anime-test.mjs play-fetch
import { makeSim } from './harness.js';
import { ACT, EV } from '../play/contracts.js';
import { rimOf } from '../play/shoot.js';
import { DEV } from '../balance.js';
import { getAbility } from '../core/ability.js';
import { SHOOT_EV } from '../play/shoot.js';
import '../styles/fetch/index.js';
import { DIVE, FLOATER, CATCH, AWAKEN, FORCE } from '../styles/fetch/config.js';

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
  const sim = await makeSim({ seed, mode: 'practice', play: true, you: { style: 'fetch', ball, brain: 'idle' } });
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
  for (const a of sim.world.athletes) for (const s of a.anime?.statuses || []) if ((String(s.source || '').startsWith('fetch.') || String(s.id).startsWith('fetch.')) && s.cat !== 'ankle' && s.cat !== 'stun') out.push(`${a.name}:${s.id}`);   // (a knockdown / stun runs its own clock)
  for (const a of sim.world.athletes) for (const w of a.play?.prot || []) if (String(w.source || '').startsWith('fetch.') || String(w.act || '').includes('fetch.')) out.push(`${a.name}:prot:${w.cat}`);
  if (pl.reserve.list().some((R) => String(R.kind).startsWith('fetch.'))) out.push('reservation');
  if ((p.play?.runs || []).some((r) => !r.done && String(r.id).startsWith('ability:fetch.'))) out.push('slot');
  if (L.abilities.running(p).some((r) => r.ab.id.startsWith('fetch.') && !r.done)) out.push('run');
  if (pl.ball.state().reserved && pl.ball.state().reserved.until > pl.now()) out.push('ballReserved');
  return out;
}
const act = (o, slot, intent = {}) => o.L.activate(o.p, slot, intent);
// a loose ball at a court spot (d from the rim, s across), with a velocity; nobody's (the test's idle bodies keep off it)
function looseAt(o, spot, vel = { vx: 0, vy: 0, vz: 0 }, z = 0.5) {
  const { sim, pl, p } = o;
  const H = pl.holder() || p;
  if (!pl.holder()) pl.ball.restart(p, { why: 'test' });
  pl.ball.loose(pl.holder() || H, { by: null, vel: { vx: 0, vy: 0, vz: 0 }, why: 'test' });
  const b = sim.balls.find((q) => !q.heldBy && !q.test);
  const at = o.pos(spot);
  if (b) { b.x = at.x; b.y = at.y; b.z = z; b.vx = vel.vx; b.vy = vel.vy; b.vz = vel.vz; }
  return b;
}
const stagesOf = (ev, ty) => ev.of(ty).map((e) => e.stage);
// the lateral offset of a point from the line through a toward the rim (+ = one side)
const lateral = (o, a, q) => { const c = rimOf(o.h), u = { x: c.x - a.x, y: c.y - a.y }, l = Math.hypot(u.x, u.y); return ((q.x - a.x) * -u.y + (q.y - a.y) * u.x) / l; };

export const tests = {
  // ---------------------------------------------------------------- Dive
  // a loose ball on the floor 12 ft away: the dive meets it, he has it, rolls and gets up; the stages in order
  async diveCatches() {
    return court({ ball: false, at: { d: 30, s: -8 }, others: [{ name: 'A', d: 45, s: 12 }] }, async (o) => {
      const { sim, p, G } = o;
      const b = looseAt(o, { d: 30, s: 4 });
      sim.run(0.05, null, NO_STOP);
      const ev = listen(sim, ['fetch:dive']);
      const x0 = { ...p.pos };
      let maxZ = 0;
      sim.hooks.frame.push(() => { maxZ = Math.max(maxZ, p.z || 0); });
      const r = act(o, 'a1', {});
      sim.run(DIVE.crouch + DIVE.maxDur + DIVE.roll + DIVE.recover + 0.3, null, NO_STOP);
      ev.off();
      const st = stagesOf(ev, 'fetch:dive');
      const ok = r.ok && !!p.ball && st[0] === 'crouch' && st[1] === 'dive' && st.includes('catch') && st.includes('roll') && st.includes('recover') && st.at(-1) === 'end' && maxZ > 0.5 && maxZ < 3 && !o.running('fetch.dive') && o.leaks().length === 0 && G.ok();
      return { ok, r: r.ok ? 'ok' : r.reason, ball: !!p.ball, b: !!b, stages: st, travel: r3(D2(x0, p.pos)), maxZ: r3(maxZ), leaks: o.leaks(), guard: G.brief() };
    });
  },
  // refused: with the ball (the framework's "not with the ball"), and with no loose ball (the game's toast) - nothing spent
  async diveRefusals() {
    return court({ ball: true, at: { d: 30, s: 0 }, others: [{ name: 'A', d: 40, s: 10 }] }, async (o) => {
      const { sim, p, pl, L } = o;
      const r0 = act(o, 'a1', {});
      pl.ball.restart(o.A, { why: 'test' }); sim.run(0.05, null, NO_STOP);
      const r1 = act(o, 'a1', {});
      const st = L.abilities.stateOf(p, getAbility('fetch.dive'));
      const ok = !r0.ok && r0.reason === 'have ball' && !r1.ok && r1.reason === DIVE.noBall && st.cd <= 0;
      return { ok, r0: r0.reason, r1: r1.reason, cd: st.cd };
    });
  },
  // not guaranteed: a ball too high (rising over his reach), and one too far for the dive - both whiff, his hands empty
  async diveWhiffs() {
    const run = (spot, vel, z) => court({ ball: false, at: { d: 30, s: -8 }, others: [{ name: 'A', d: 45, s: 12 }] }, async (o) => {
      const { sim, p, G } = o;
      looseAt(o, spot, vel, z);
      sim.run(0.02, null, NO_STOP);
      const ev = listen(sim, ['fetch:dive']);
      const r = act(o, 'a1', {});
      sim.run(DIVE.crouch + DIVE.maxDur + 0.1, null, NO_STOP);
      const had = !!p.ball;
      sim.run(DIVE.roll + DIVE.recover + 0.2, null, NO_STOP);
      ev.off();
      const miss = ev.of('fetch:dive', (e) => e.stage === 'miss')[0];
      return { r: r.ok ? 'ok' : r.reason, had, miss: miss?.why ?? null, stages: stagesOf(ev, 'fetch:dive'), g: G.ok(), leaks: o.leaks() };
    });
    const high = await run({ d: 30, s: 2 }, { vx: 0, vy: 0, vz: 14 }, 11);
    const far = await run({ d: 30, s: 18 }, { vx: 0, vy: 0, vz: 0 }, 0.5);
    const ok = high.r === 'ok' && !high.had && !!high.miss && far.r === 'ok' && !far.had && far.miss === 'reach' && high.g && far.g && !high.leaks.length && !far.leaks.length;
    return { ok, high, far };
  },
  // ---------------------------------------------------------------- Floater
  // in the paint: the first step goes to one side of the line to the rim, the second across to the other; a high arc
  // (the ball climbs well over an ordinary shot's), 2 points on a forced make, a miss on a forced miss
  async floaterEuroAndArc() {
    const run = (force) => withDev(() => court({ seed: 5, at: { d: 12, s: 2 }, others: [{ name: 'A', d: 30, s: 14 }] }, async (o) => {
      const { sim, p, L, G, pl } = o;
      L.rng.force(p, FORCE.floater, force);
      const ev = listen(sim, ['fetch:floater', EV.BALL_SCORE]);
      const a0 = { ...p.pos };
      let s1 = null, s2 = null, ballZ = 0, rel = null;
      sim.hooks.frame.push(() => {
        if (!s1 && ev.of('fetch:floater', (e) => e.stage === 'step2').length) s1 = { ...p.pos };
        if (!s2 && ev.of('fetch:floater', (e) => e.stage === 'rise').length) s2 = { ...p.pos };
        const b = sim.balls.find((q) => !q.heldBy && !q.test);
        if (b && rel != null) ballZ = Math.max(ballZ, b.z);
        if (rel == null && ev.of('fetch:floater', (e) => e.stage === 'release').length) rel = pl.now();
      });
      const r = act(o, 'a2', {});
      sim.run(FLOATER.step1 + FLOATER.step2 + FLOATER.rise + 2.6, null, NO_STOP);
      ev.off();
      const st = stagesOf(ev, 'fetch:floater'), sc = ev.of(EV.BALL_SCORE), relE = ev.of('fetch:floater', (e) => e.stage === 'release')[0];
      return { r: r.ok ? 'ok' : r.reason, l1: s1 ? r3(lateral(o, a0, s1)) : null, l2: s1 && s2 ? r3(lateral(o, s1, s2)) : null, ballZ: r3(ballZ), tau: relE?.tau ?? null, stages: st, pts: sc.map((e) => e.pts), g: G.ok(), leaks: o.leaks() };
    }));
    const mk = await run('make'), ms = await run('miss');
    const euro = (x) => x.l1 != null && x.l2 != null && Math.sign(x.l1) !== Math.sign(x.l2) && Math.abs(x.l1) > 0.8 && Math.abs(x.l2) > 0.8;
    const ok = mk.r === 'ok' && euro(mk) && mk.ballZ > 17 && mk.tau >= FLOATER.arcMin && mk.stages.includes('make') && mk.pts.length === 1 && mk.pts[0] === FLOATER.pts
      && ms.r === 'ok' && ms.stages.includes('miss') && ms.pts.length === 0 && mk.g && ms.g && !mk.leaks.length && !ms.leaks.length;
    return { ok, make: mk, miss: ms };
  },
  async floaterRefusals() {
    return court({ ball: true, at: { d: 22, s: 0 }, others: [{ name: 'A', d: 40, s: 10 }] }, async (o) => {
      const { sim, p, pl, L } = o;
      const r0 = act(o, 'a2', {});
      pl.ball.restart(o.A, { why: 'test' }); o.put(p, { d: 10, s: 0 }); sim.run(0.05, null, NO_STOP);
      const r1 = act(o, 'a2', {});
      const st = L.abilities.stateOf(p, getAbility('fetch.floater'));
      const ok = !r0.ok && r0.reason === FLOATER.notPaint && !r1.ok && r1.reason === 'need ball' && st.cd <= 0;
      return { ok, r0: r0.reason, r1: r1.reason };
    });
  },
  // blockable: a defender who jumps on the second step blocks it - no score
  async floaterBlockable() {
    let blocked = 0, tries = 0, last = null;
    for (const seed of [2, 3, 4, 5, 6, 7]) {
      await withDev(() => court({ seed, at: { d: 12, s: 0 }, others: [{ name: 'B', d: 8, s: 0.5, brain: 'idle' }] }, async (o) => {
        const { sim, p, pl, B, L } = o;
        L.rng.force(p, FORCE.floater, 'make');
        const ev = listen(sim, [EV.BLOCK, 'fetch:floater', EV.BALL_SCORE]);
        let s2 = null, jumped = false;
        sim.hooks.frame.push(() => {
          if (s2 == null && ev.of('fetch:floater', (e) => e.stage === 'step2').length) s2 = pl.now();
          if (s2 != null && !jumped && pl.now() - s2 >= 0.12 && pl.actions.can(B, ACT.JUMP).ok) { jumped = true; pl.input.setAim?.(B, { x: p.pos.x, y: p.pos.y }); pl.input.press(B, ACT.JUMP, {}); }
        });
        act(o, 'a2', {});
        tries++;
        sim.run(3, null, NO_STOP);
        ev.off();
        last = { stages: stagesOf(ev, 'fetch:floater'), blocks: ev.of(EV.BLOCK).length, scores: ev.of(EV.BALL_SCORE).length };
        if (ev.of(EV.BLOCK, (e) => e.who === B && e.shooter === p).length && !ev.of(EV.BALL_SCORE).length) blocked++;
      }));
      if (blocked) break;
    }
    return { ok: blocked > 0, blocked, tries, last };
  },
  // ---------------------------------------------------------------- the Awakening, Catch
  async awakenNeedsBall() {
    return court({ ball: false, at: { d: 30, s: 0 }, others: [{ name: 'A', d: 40, s: 10 }] }, async (o) => {
      const { sim, p, pl, L } = o;
      pl.ball.restart(o.A, { why: 'test' }); sim.run(0.05, null, NO_STOP);
      L.meters.add(p, 'awaken', 1);
      const r0 = L.activate(p, 'awaken');
      pl.ball.restart(p, { why: 'test' }); sim.run(0.05, null, NO_STOP);
      const r1 = L.activate(p, 'awaken');
      const ok = !r0.ok && r1.ok && !!p.anime.awaken.active && L.styleOf(p).awakening.hold === AWAKEN.hold && L.styleOf(p).awakening.slots.a1 === 'fetch.catch';
      return { ok, r0: r0.ok ? 'ok' : r0.reason, r1: r1.ok ? 'ok' : r1.reason };
    });
  },
  // an enemy jumper taken out of the air: Fetch has it, the shot never scores, Catch is spent and the Awakening ends
  async catchShot() {
    return court({ ball: true, at: { d: 14, s: 2 }, others: [{ name: 'S', d: 50, s: 0, team: 1 }] }, async (o) => {
      const { sim, p, pl, L, S, G } = o;
      o.awaken(); sim.run(AWAKEN.hold + 0.2, null, NO_STOP);
      pl.ball.restart(S, { why: 'test' });
      // S shoots at the far rim from 22 ft (his attack rim is the other end): Fetch stands near his line
      const hS = L.engine.attackHoop(S), cS = rimOf(hS);
      place(sim, S, cS.x + hS.dir * 22, cS.y, Math.atan2(0, -hS.dir));
      sim.run(0.4, null, NO_STOP);                        // (the ball settles into S's hands)
      place(sim, p, cS.x + hS.dir * 15, cS.y + 3, 0);
      sim.run(0.05, null, NO_STOP);
      const ev = listen(sim, ['fetch:catch', SHOOT_EV.RELEASE, EV.BALL_SCORE]);
      pl.shoot.begin(S, { aim: { x: cS.x, y: cS.y }, hold: true });
      let r = null;
      sim.hooks.frame.push(() => { if (!r && ev.of(SHOOT_EV.RELEASE, (e) => e.who === S).length) r = act(o, 'a1', {}); });
      sim.run(3.5, null, NO_STOP);
      ev.off();
      const st = stagesOf(ev, 'fetch:catch');
      const ok = !!r?.ok && st.includes('catch') && !!p.ball && ev.of(EV.BALL_SCORE).length === 0 && L.abilities.usesLeft(p, 'fetch.catch') === 0 && !p.anime.awaken.active && o.leaks().length === 0 && G.ok();
      return { ok, r: r ? (r.ok ? 'ok' : r.reason) : 'never', stages: st, miss: ev.of('fetch:catch', (e) => e.stage === 'miss').map((e) => e.why), acq: ev.of('fetch:catch', (e) => e.stage === 'acquire').map((e) => [e.kind, e.to, e.ball]), ball: !!p.ball, scores: ev.of(EV.BALL_SCORE).length, awake: !!p.anime.awaken.active, leaks: o.leaks(), guard: G.brief() };
    });
  },
  // an enemy pass across him: intercepted
  async catchPass() {
    return court({ ball: true, at: { d: 30, s: 0 }, others: [{ name: 'S', d: 30, s: 16, team: 1 }, { name: 'T', d: 30, s: -16, team: 1 }] }, async (o) => {
      const { sim, p, pl, L, S, T, G } = o;
      o.awaken(); sim.run(AWAKEN.hold + 0.2, null, NO_STOP);
      pl.ball.restart(S, { why: 'test' });
      o.put(p, { d: 26, s: 0 }); o.put(S, { d: 30, s: 16 }); o.put(T, { d: 30, s: -16 });
      sim.run(0.4, null, NO_STOP);                        // (the ball settles into S's hands)
      const ev = listen(sim, ['fetch:catch', EV.TRANSFER]);
      const th = pl.pass.throw(S, { to: T });
      let r = null;
      sim.hooks.frame.push(() => { if (!r && pl.ball.flight()) r = act(o, 'a1', {}); });
      sim.run(2.2, null, NO_STOP);
      ev.off();
      const st = stagesOf(ev, 'fetch:catch');
      const ok = !!th?.ok && !!r?.ok && st.includes('catch') && !!p.ball && ev.of(EV.TRANSFER, (e) => e.who === p && e.how === 'intercept').length === 1 && o.leaks().length === 0 && G.ok();
      return { ok, th: th?.ok ? 'ok' : th?.reason, r: r ? (r.ok ? 'ok' : r.reason) : 'never', stages: st, miss: ev.of('fetch:catch', (e) => e.stage === 'miss').map((e) => e.why), acq: ev.of('fetch:catch', (e) => e.stage === 'acquire').map((e) => [e.kind, e.to, e.ball, e.at]), holder: o.holder(), guard: G.brief() };
    });
  },
  // refused with nothing of theirs in the air (the game's toast), and with the ball (the framework's "not with the ball")
  async catchRefusals() {
    return court({ ball: true, at: { d: 30, s: 0 }, others: [{ name: 'S', d: 40, s: 10, team: 1 }] }, async (o) => {
      const { sim, p, pl, L } = o;
      o.awaken(); sim.run(AWAKEN.hold + 0.2, null, NO_STOP);
      const r0 = act(o, 'a1', {});
      pl.ball.restart(o.S, { why: 'test' }); sim.run(0.05, null, NO_STOP);
      const r1 = act(o, 'a1', { noWindow: true });                      // (request 14: without noWindow it opens a window)
      const ok = !r0.ok && r0.reason === 'have ball' && !r1.ok && r1.reason === CATCH.noShot && L.abilities.usesLeft(p, 'fetch.catch') === 1;
      return { ok, r0: r0.reason, r1: r1.reason };
    });
  },
  // ---------------------------------------------------------------- determinism, leaks
  async determinismHash() {
    const once = async () => withDev(() => court({ seed: 11, ball: false, at: { d: 30, s: -8 }, others: [{ name: 'A', d: 45, s: 12 }] }, async (o) => {
      const { sim, p, pl, L } = o;
      const ev = listen(sim, ['fetch:dive', 'fetch:floater', 'fetch:catch', EV.BALL_SCORE, EV.TRANSFER, SHOOT_EV.RELEASE]);
      looseAt(o, { d: 30, s: 3 }, { vx: 3, vy: 2, vz: 4 }, 2);
      sim.run(0.05, null, NO_STOP);
      act(o, 'a1', {});
      sim.run(2, null, NO_STOP);
      if (!p.ball) pl.ball.restart(p, { why: 'test' });
      o.put(p, { d: 11, s: -3 }); sim.run(0.05, null, NO_STOP);
      act(o, 'a2', {});
      sim.run(3, null, NO_STOP);
      ev.off();
      const log = ev.map((e) => `${e.type}:${e.stage || e.how || ''}:${r3(e.t)}`);
      for (const a of sim.world.athletes) log.push(`${a.name}:${r3(a.pos.x)},${r3(a.pos.y)}`);
      let hsh = 2166136261;
      for (const ch of log.join('|')) { hsh ^= ch.charCodeAt(0); hsh = Math.imul(hsh, 16777619) >>> 0; }
      return { hsh, n: log.length };
    }));
    const a = await once(), b = await once();
    return { ok: a.hsh === b.hsh && a.n > 8, a, b };
  },
  // nothing of Fetch's is left behind when a move is interrupted (knocked down mid-dive, mid-euro, mid-catch)
  async noLeaks() {
    return court({ ball: false, at: { d: 30, s: -8 }, others: [{ name: 'A', d: 45, s: 12 }] }, async (o) => {
      const { sim, p, pl, L, G } = o;
      looseAt(o, { d: 30, s: 6 });
      sim.run(0.05, null, NO_STOP);
      act(o, 'a1', {});
      sim.run(0.3, null, NO_STOP);
      L.engine.knockdown(p, 1, null, { by: o.A, source: 'test' });
      sim.run(2.5, null, NO_STOP);
      const a = o.leaks();
      if (!p.ball) { const H = pl.holder(); if (H) pl.ball.transfer(H, p, 'test', { force: true }); else pl.ball.restart(p, { why: 'test' }); }
      o.put(p, { d: 11, s: 0 }); sim.run(0.05, null, NO_STOP);
      act(o, 'a2', {});
      sim.run(0.25, null, NO_STOP);
      L.engine.knockdown(p, 1, null, { by: o.A, source: 'test' });
      sim.run(3, null, NO_STOP);
      const b = o.leaks();
      const ok = a.length === 0 && b.length === 0 && G.ok();
      return { ok, a, b, guard: G.brief() };
    });
  },
};
