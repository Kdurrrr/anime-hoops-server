// TATLIS V2 on the play layer (request 11 §19; docs/anime/tatlis.md): Phantom Step (behind the man, two charges, the
// front refusal), Soul Walk (the defender held, the shadow form, no i-frames), Soul Catch (the steal, the throw, the
// bar; the close refusal), Stare Down (the bar full turns V; the QTE through play.challenge: the steal hit, the MISS,
// the half-court dunk), the Awakening without the ball, Death Painting (three for Tatlis's team, once, through one
// score transaction; the i-frames and clear-back refusals), Scream, Deadly Distance (three once; too far), DEATH (the
// caps and the ankle immunity), the borrowed moveset, a determinism hash, no leaks.
//   node tools/anime-test.mjs play-tatlis
import { makeSim } from './harness.js';
import { EV, PROT } from '../play/contracts.js';
import { SHOOT_EV, rimOf } from '../play/shoot.js';
import { DEV } from '../balance.js';
import { P } from '../parity/index.js';
import { getAbility } from '../core/ability.js';
import '../styles/tatlis/index.js';
import '../styles/silver/index.js';
import { PHANTOM, SOULWALK, SOULCATCH, STARE, AWAKEN, PAINT, SCREAM, DEADLY, DEATH, STATUS } from '../styles/tatlis/config.js';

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
async function court({ seed = 7, ball = true, style = 'tatlis', at = { d: 20, s: 0 }, others = [] } = {}, fn) {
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
    out.holder = () => pl.holder()?.name ?? null;
    out.rimD = (who = p) => D2(who.pos, rimOf(h));
    out.ready = (id) => { const st = L.abilities.stateOf(p, getAbility(id)); st.cd = 0; st.charges = st.chargesMax; return st; };
    out.slot = (k = 'a1') => L.abilities.current(p, k) ?? null;
    out.awaken = () => { L.meters.add(p, 'awaken', 1); const r = L.activate(p, 'awaken'); sim.run(0.05, null, NO_STOP); return r; };
    out.stunned = (q) => (q.anime?.statuses || []).some((s) => s.cat === 'stun' || s.flags?.stunned) || L.status.noControl(q);
    out.leaks = () => leaks(out);
    return await fn(out);
  } finally { sim.dispose(); }
}
function leaks(o) {
  const { sim, p, L } = o, out = [];
  for (const a of sim.world.athletes) for (const s of a.anime?.statuses || []) if ((String(s.source || '').startsWith('tatlis.') || String(s.id).startsWith('tatlis.')) && s.cat !== 'ankle' && s.cat !== 'stun' && s.id !== STATUS.held && s.id !== STATUS.zone && s.id !== STATUS.stare && s.id !== STATUS.dribble) out.push(`${a.name}:${s.id}`);
  for (const a of sim.world.athletes) for (const w of a.play?.prot || []) if (String(w.source || '').startsWith('tatlis.') || String(w.act || '').includes('tatlis.')) out.push(`${a.name}:prot:${w.cat}`);
  if ((p.play?.runs || []).some((r) => !r.done && String(r.id).startsWith('ability:tatlis.'))) out.push('slot');
  if (L.abilities.running(p).some((r) => r.ab.id.startsWith('tatlis.') && !r.done)) out.push('run');
  if (p.noCatch) out.push('noCatch');
  const R = o.pl?.reserve?.ballR?.();
  if (R && String(R.kind || '').startsWith('tatlis.')) out.push('reserve');
  return out;
}
const act = (o, slot, intent = {}) => o.L.activate(o.p, slot, intent);
const statusOf = (q, id) => (q.anime?.statuses || []).find((s) => s.id === id) || null;
// A shoots from `them` at the rim; Perfection stands at `you` without the ball
async function shotAt(o, { you = 11, them = 15, s = 0 } = {}) {
  const { sim, p, pl, A } = o;
  pl.ball.restart(A, { why: 'test' });
  o.put(A, { d: them, s }); o.put(p, { d: you, s: 0 });
  sim.run(0.3, null, NO_STOP);
  const c = rimOf(o.h);
  pl.shoot.begin(A, { aim: Math.atan2(c.y - A.pos.y, c.x - A.pos.x), hold: false });
}
// a real 1v1 match (practice has no match to award a bound transaction)
async function inMatch(fn) {
  const sim = await makeSim({ seed: 7, mode: 'practice', play: true, you: { style: 'tatlis', ball: false, brain: 'idle' } });
  const m = sim.play.match.start({ mode: '1v1', sim, brainFor: () => IDLE }); sim.match = m;
  try {
    sim.until(() => m.state === 'live', 5);
    const p = sim.you, L = sim.layer, E = L.engine, pl = sim.play, h = E.attackHoop(p), A = E.opponentsOf(p)[0];
    return await fn({ sim, m, p, L, E, pl, h, A });
  } finally { m?.stop(); sim.match = null; sim.dispose(); }
}

const withAi = async (pol, fn) => { const was = STARE.ai; STARE.ai = pol; try { return await fn(); } finally { STARE.ai = was; } };
// the carrier A in front of Tatlis (empty hands): A holds it at d 15, Tatlis at d 19 facing him
async function carrier(o, { you = 19, them = 15 } = {}) {
  const { sim, p, pl, A } = o;
  pl.ball.restart(A, { why: 'test' });
  o.put(A, { d: them, s: 0 }); o.put(p, { d: you, s: 0, face: Math.atan2(A.pos.y - p.pos.y, A.pos.x - p.pos.x) });
  p.facing = p.bodyFacing = Math.atan2(o.pos({ d: them }).y - o.pos({ d: you }).y, o.pos({ d: them }).x - o.pos({ d: you }).x);
  sim.run(0.1, null, NO_STOP);
}
const fill = (o) => { for (let i = 0; i < SOULCATCH.need; i++) { o.p.anime.tatlisStare = i; } };

export const tests = {
  // ---------------------------------------------------------------- Phantom Step
  async phantomStepBehind() {
    return court({ at: { d: 22, s: 0 }, others: [{ name: 'A', d: 17, s: 0 }] }, async (o) => {
      const { sim, p, L, A, G } = o;
      const ev = listen(sim, ['tatlis:phantom']);
      const dA0 = o.rimD(A), r = act(o, 'a1', {});
      const prot = o.pl.protect.has(p, PROT.STEAL);
      sim.run(PHANTOM.dur + 0.2, null, NO_STOP);
      ev.off();
      const past = o.rimD(p) < dA0, st = L.abilities.stateOf(p, getAbility('tatlis.phantomStep'));
      const nobody = await court({ at: { d: 22, s: 0 }, others: [{ name: 'A', d: 40, s: 18 }] }, async (q) => { const r = act(q, 'a1', {}); q.sim.run(PHANTOM.dur + 0.2, null, NO_STOP); return r; });   // (request 14: an open-space step)
      const ok = r.ok && !!prot && past && !!p.ball && st.charges === PHANTOM.charges - 1 && ev.of('tatlis:phantom', (e) => e.stage === 'end').length === 1 && nobody.ok && o.leaks().length === 0 && G.ok();
      return { ok, r: r.ok ? 'ok' : r.reason, prot: !!prot, me: r3(o.rimD(p)), him: r3(dA0), charges: st.charges, nobody: nobody.reason, leaks: o.leaks() };
    });
  },
  // ---------------------------------------------------------------- Soul Walk
  async soulWalkHolds() {
    return court({ at: { d: 22, s: 0 }, others: [{ name: 'A', d: 17, s: 0 }] }, async (o) => {
      const { sim, p, pl, L, A, G } = o;
      const r = act(o, 'a2', {});
      sim.run(0.25, null, NO_STOP);
      const held = o.stunned(A), form = !!pl.forms?.has?.(p, STATUS.walk), prot = !!pl.protect.has(p, PROT.STEAL_ABILITY);
      const shades = (pl.actors?.list?.() || []).length;
      sim.run(SOULWALK.dur + 0.3, null, NO_STOP);
      const after = !o.stunned(A) && !pl.forms?.has?.(p, STATUS.walk);
      const ok = r.ok && held && form && !prot && after && !!p.ball && o.leaks().length === 0 && G.ok();
      return { ok, r: r.ok ? 'ok' : r.reason, held, form, prot, shades, after, leaks: o.leaks() };
    });
  },
  // ---------------------------------------------------------------- Soul Catch -> the bar -> Stare Down
  async soulCatchFillsBar() {
    return court({ ball: false, at: { d: 19, s: 0 }, others: [{ name: 'A', d: 15, s: 0 }] }, async (o) => {
      const { sim, p, L, A, G } = o;
      const ev = listen(sim, ['tatlis:catch', 'tatlis:stare', 'play:ragdoll.start']);
      const slots = [];
      for (let i = 0; i < SOULCATCH.need; i++) {
        await carrier(o);
        o.ready('tatlis.soulCatch');
        const r = act(o, 'a2', {});
        sim.run(SOULCATCH.dash + SOULCATCH.choke + 0.4, null, NO_STOP);
        slots.push({ r: r.ok ? 'ok' : r.reason, holder: o.holder(), bar: p.anime.tatlisStare });
        sim.run(SOULCATCH.throwDur + 1.5, null, NO_STOP);       // (the thrown victim gets back up)
      }
      sim.run(1.5, null, NO_STOP);
      if (p.ball) o.pl.ball.restart(A, { why: 'test' });
      sim.run(0.05, null, NO_STOP);
      const s2 = o.slot('a2');
      ev.off();
      const far = await court({ ball: false, at: { d: 30, s: 0 }, others: [{ name: 'A', d: 15, s: 0 }] }, async (q) => { q.pl.ball.restart(q.A, { why: 'test' }); q.sim.run(0.05, null, NO_STOP); return act(q, 'a2', {}); });
      const ok = slots.every((x, i) => x.r === 'ok' && x.holder === p.name && x.bar === i + 1) && ev.of('play:ragdoll.start', (e) => e.who === A).length === SOULCATCH.need
        && s2 === 'tatlis.stareDown' && !far.ok && far.reason === SOULCATCH.close && G.ok();
      return { ok, slots, s2, far: far.reason, stages: ev.of('tatlis:catch').map((e) => e.stage) };
    });
  },
  async stareDownSteal() {
    return withAi('perfect', () => court({ ball: false, at: { d: 19, s: 0 }, others: [{ name: 'A', d: 15, s: 0 }] }, async (o) => {
      const { sim, p, pl, L, A, G } = o;
      await carrier(o, { you: 24, them: 15 });
      p.anime.tatlisStare = SOULCATCH.need - 1;
      // the bar fills through a real catch path's helper: the override arrives with the third
      L.abilities.override(p, 'a2', 'tatlis.stareDown', { window: Infinity, uses: 1, consumeAt: 'end', keepOnAwaken: true, tag: 'tatlis.stare' }); p.anime.tatlisStare = SOULCATCH.need;
      const ev = listen(sim, ['tatlis:stare', 'challenge:open', 'challenge:end', 'vis:effect']);
      const r = act(o, 'a2', {});
      sim.run(0.1, null, NO_STOP);
      const C = pl.challenge.of(p), desat = ev.of('vis:effect', (e) => e.kind === 'desat').length;
      sim.run(STARE.beatAt + STARE.late + 1, null, NO_STOP);
      ev.off();
      const ok = r.ok && !!C && C.kind === 'qte' && desat === 1 && ev.of('tatlis:stare', (e) => e.stage === 'hit').length === 1 && ev.of('tatlis:stare', (e) => e.stage === 'steal').length === 1
        && o.holder() === p.name && p.anime.tatlisStare === 0 && o.slot('a2') !== 'tatlis.stareDown' && o.leaks().length === 0 && G.ok();
      return { ok, r: r.ok ? 'ok' : r.reason, qte: !!C, desat, holder: o.holder(), bar: p.anime.tatlisStare, slot: o.slot('a2'), stages: ev.of('tatlis:stare').map((e) => e.stage + (e.why ? '/' + e.why : '')), leaks: o.leaks() };
    }));
  },
  async stareDownMiss() {
    return withAi('fail', () => court({ ball: false, at: { d: 19, s: 0 }, others: [{ name: 'A', d: 15, s: 0 }] }, async (o) => {
      const { sim, p, L, A } = o;
      await carrier(o, { you: 24, them: 15 });
      L.abilities.override(p, 'a2', 'tatlis.stareDown', { window: Infinity, uses: 1, consumeAt: 'end', keepOnAwaken: true, tag: 'tatlis.stare' }); p.anime.tatlisStare = SOULCATCH.need;
      const ev = listen(sim, ['tatlis:stare']);
      const r = act(o, 'a2', {});
      sim.run(STARE.beatAt + STARE.late + 1, null, NO_STOP);
      ev.off();
      const ok = r.ok && ev.of('tatlis:stare', (e) => e.stage === 'miss').length === 1 && o.holder() === A.name && p.anime.tatlisStare === 0 && o.slot('a2') === 'tatlis.soulCatch' && o.leaks().length === 0;
      return { ok, r: r.ok ? 'ok' : r.reason, holder: o.holder(), bar: p.anime.tatlisStare, slot: o.slot('a2'), stages: ev.of('tatlis:stare').map((e) => e.stage) };
    }));
  },
  async stareDownDunk() {
    return withAi('perfect', () => court({ at: { d: 30, s: 0 }, others: [{ name: 'A', d: 40, s: 14 }] }, async (o) => {
      const { sim, p, L, G } = o;
      L.abilities.override(p, 'a2', 'tatlis.stareDown', { window: Infinity, uses: 1, consumeAt: 'end', keepOnAwaken: true, tag: 'tatlis.stare' }); p.anime.tatlisStare = SOULCATCH.need;
      const ev = listen(sim, ['tatlis:stare', EV.BALL_SCORE]);
      const r = act(o, 'a2', {});
      sim.run(STARE.beatAt + STARE.late + 3.5, null, NO_STOP);
      ev.off();
      const ok = r.ok && ev.of(EV.BALL_SCORE).length === 1 && ev.of('tatlis:stare', (e) => e.stage === 'drive').length === 1 && o.leaks().length === 0 && G.ok();
      return { ok, r: r.ok ? 'ok' : r.reason, pts: ev.of(EV.BALL_SCORE).map((e) => e.pts), stages: ev.of('tatlis:stare').map((e) => e.stage), leaks: o.leaks() };
    }));
  },
  // ---------------------------------------------------------------- the Awakening, Death Painting, Scream, Deadly Distance
  async awakenNoBall() {
    const withBall = await court({ at: { d: 20, s: 0 }, others: [{ name: 'A', d: 15, s: 0 }] }, async (o) => { o.L.meters.add(o.p, 'awaken', 1); return o.L.activate(o.p, 'awaken'); });
    const without = await court({ ball: false, at: { d: 20, s: 0 }, others: [{ name: 'A', d: 15, s: 0 }] }, async (o) => { o.pl.ball.restart(o.A, { why: 'test' }); o.sim.run(0.05, null, NO_STOP); const r = o.awaken(); return { ok: r.ok, active: !!o.p.anime.awaken.active, a1: o.slot('a1'), a3: o.slot('a3') }; });
    const ok = !withBall.ok && without.ok && without.active && without.a1 === 'tatlis.deathPainting' && without.a3 === 'tatlis.scream';
    return { ok, withBall: withBall.reason, without };
  },
  async deathPaintingThree() {
    const run = async ({ iframes = false, cleared = true } = {}) => inMatch(async ({ sim, m, p, L, pl, h, A }) => {
      pl.ball.restart(A, { why: 'test' }); sim.run(0.05, null, NO_STOP);
      L.meters.add(p, 'awaken', 1); L.activate(p, 'awaken'); sim.run(AWAKEN.hold + 0.25, null, NO_STOP);
      // on his own side: the carrier attacks Tatlis's basket, Tatlis is near it
      const dh = L.engine.defendHoop(p);
      place(sim, A, dh.x + dh.dir * 22, dh.y + 3, 0); place(sim, p, dh.x + dh.dir * 14, dh.y, 0);
      sim.run(0.05, null, NO_STOP);
      m.needClear = cleared ? [false, false] : [true, true];
      if (iframes) pl.protect.open(A, PROT.BALL, { dur: 3, source: 'test' });
      const team = m.teamOf(p), s0 = [...m.score];
      const G = guard(sim);
      const ev = listen(sim, ['tatlis:paint', 'score:award']);
      const r = L.activate(p, 'a1', {});
      sim.run(4, null, NO_STOP);
      ev.off();
      return { r: r.ok ? 'ok' : r.reason, team, gain: [m.score[0] - s0[0], m.score[1] - s0[1]], awards: ev.of('score:award').map((e) => [e.team, e.pts]), uses: L.abilities.usesLeft(p, 'tatlis.deathPainting'),
        leaks: leaks({ sim, p, L, pl }), guard: G.ok(), stages: ev.of('tatlis:paint').map((e) => e.stage + (e.why ? '/' + e.why : '')) };
    });
    const a = await run(), ifr = await run({ iframes: true }), back = await run({ cleared: false });
    const ok = a.r === 'ok' && a.awards.length === 1 && a.awards[0][0] === a.team && a.awards[0][1] === PAINT.pts && a.gain[a.team] === PAINT.pts && a.gain[1 - a.team] === 0 && a.uses === 0 && a.leaks.length === 0 && a.guard
      && ifr.r === PAINT.iframes && ifr.uses === 1 && back.r !== 'ok' && back.uses === 1;
    return { ok, a, iframes: ifr.r, back: back.r };
  },
  async screamThrows() {
    return court({ ball: false, at: { d: 22, s: 0 }, others: [{ name: 'A', d: 15, s: 0 }] }, async (o) => {
      const { sim, p, pl, L, A, G } = o;
      pl.ball.restart(A, { why: 'test' }); sim.run(0.05, null, NO_STOP);
      o.awaken(); sim.run(AWAKEN.hold + 0.2, null, NO_STOP);
      o.put(p, { d: 22, s: 0 }); o.put(A, { d: 15, s: 0 }); sim.run(0.05, null, NO_STOP);
      const ev = listen(sim, ['tatlis:scream', 'play:ragdoll.start']);
      const r = act(o, 'a3', {});
      sim.run(SCREAM.wind + 0.2, null, NO_STOP);
      const loose = !A.ball;
      sim.run(2, null, NO_STOP);
      ev.off();
      const ok = r.ok && loose && ev.of('play:ragdoll.start', (e) => e.who === A).length === 1 && L.abilities.usesLeft(p, 'tatlis.scream') === 0 && o.leaks().length === 0 && G.ok();
      return { ok, r: r.ok ? 'ok' : r.reason, loose, stages: ev.of('tatlis:scream').map((e) => e.stage) };
    });
  },
  async deadlyDistanceThree() {
    const run = async (d) => inMatch(async ({ sim, m, p, L, pl, h, A }) => {
      pl.ball.restart(A, { why: 'test' }); sim.run(0.05, null, NO_STOP);
      L.meters.add(p, 'awaken', 1); L.activate(p, 'awaken'); sim.run(AWAKEN.hold + 0.25, null, NO_STOP);
      pl.ball.restart(p, { why: 'test' });
      place(sim, p, h.x + h.dir * d, h.y, h.dir > 0 ? 0 : Math.PI); place(sim, A, h.x + h.dir * 8, h.y + 6, 0);
      sim.run(0.05, null, NO_STOP);
      m.needClear = [false, false];
      const team = m.teamOf(p), s0 = [...m.score];
      const G = guard(sim);
      const ev = listen(sim, ['tatlis:deadly', 'score:award']);
      const r = L.activate(p, 'a3', {});
      sim.run(3, null, NO_STOP);
      ev.off();
      return { r: r.ok ? 'ok' : r.reason, team, gain: [m.score[0] - s0[0], m.score[1] - s0[1]], awards: ev.of('score:award').map((e) => e.pts), uses: L.abilities.usesLeft(p, 'tatlis.deadlyDistance'), leaks: leaks({ sim, p, L, pl }), guard: G.ok(), stages: ev.of('tatlis:deadly').map((e) => e.stage) };
    });
    const a = await run(40), far = await run(DEADLY.maxD + 8);
    const ok = a.r === 'ok' && a.awards.length === 1 && a.awards[0] === DEADLY.pts && a.gain[a.team] === DEADLY.pts && a.uses === 0 && a.leaks.length === 0 && a.guard && far.r === DEADLY.far;
    return { ok, a, far: far.r };
  },
  // ---------------------------------------------------------------- DEATH
  async deathZone() {
    return court({ ball: false, at: { d: 20, s: 0 }, others: [{ name: 'A', d: 15, s: 0 }] }, async (o) => {
      const { sim, p, L } = o;
      const r0 = P('move.run', p), s0 = P('steal.cooldown', p);
      L.meters.add(p, 'zone', 1);
      const z = L.activate(p, 'zone');
      sim.run(0.1, null, NO_STOP);
      const r1 = P('move.run', p), s1 = P('steal.cooldown', p);
      const immune = L.status.immuneTo?.(p, 'abilityAnkle') && L.status.immuneTo?.(p, 'failedStealAnkle');
      const ok = z.ok && Math.abs(r1 - r0 * DEATH.run) < 1e-6 && Math.abs(s1 - s0 * DEATH.stealCd) < 1e-6 && !!immune;
      return { ok, z: z.ok ? 'ok' : z.reason, run: [r0, r3(r1)], stealCd: [s0, r3(s1)], immune: !!immune };
    });
  },
  // ---------------------------------------------------------------- the borrowed moveset (core/moveset.js)
  async borrowedMoveset() {
    return court({ style: 'silver', at: { d: 22, s: 0 }, others: [{ name: 'A', d: 17, s: 0 }] }, async (o) => {
      const { sim, p, L, A } = o;
      const m = L.moveset.set(p, 'tatlis', { source: 'test.borrow', dur: 4 });
      sim.run(0.05, null, NO_STOP);
      const s1 = o.slot('a1');
      const dA0 = o.rimD(A), r = act(o, 'a1', {});
      sim.run(PHANTOM.dur + 0.2, null, NO_STOP);
      const past = o.rimD(p) < dA0;
      sim.run(4.2, null, NO_STOP);
      const s2 = o.slot('a1');
      const ok = m.ok && s1 === 'tatlis.phantomStep' && r.ok && past && L.moveset.of(p) === null && s2 === 'silver.silverPush' && o.leaks().length === 0;
      return { ok, m: m.ok ? 'ok' : m.reason, s1, r: r.ok ? 'ok' : r.reason, past, s2, leaks: o.leaks() };
    });
  },
  // ---------------------------------------------------------------- determinism, leaks
  async determinismHash() {
    const once = async () => withDev(() => court({ seed: 11, at: { d: 22, s: -2 }, others: [{ name: 'A', d: 17, s: -2 }] }, async (o) => {
      const { sim, p, pl } = o;
      const ev = listen(sim, ['tatlis:phantom', 'tatlis:walk', 'tatlis:catch', 'tatlis:stare', EV.BALL_SCORE, EV.STEAL]);
      act(o, 'a1', {}); sim.run(0.5, null, NO_STOP);
      act(o, 'a2', {}); sim.run(1.0, null, NO_STOP);
      await carrier(o);
      act(o, 'a2', {}); sim.run(1.2, null, NO_STOP);
      o.L.abilities.override(p, 'a2', 'tatlis.stareDown', { window: Infinity, uses: 1, consumeAt: 'end', keepOnAwaken: true }); p.anime.tatlisStare = SOULCATCH.need;
      if (!p.ball) pl.ball.restart(p, { why: 'test' });
      o.put(p, { d: 26, s: 0 }); sim.run(0.05, null, NO_STOP);
      act(o, 'a2', {}); sim.run(3, null, NO_STOP);
      ev.off();
      const log = ev.map((e) => `${e.type}:${e.stage || e.result || ''}:${e.key || ''}:${r3(e.t)}`);
      for (const a of sim.world.athletes) log.push(`${a.name}:${r3(a.pos.x)},${r3(a.pos.y)}`);
      let hsh = 2166136261;
      for (const ch of log.join('|')) { hsh ^= ch.charCodeAt(0); hsh = Math.imul(hsh, 16777619) >>> 0; }
      return { hsh, n: log.length };
    }));
    const a = await once(), b = await once();
    return { ok: a.hsh === b.hsh && a.n > 8, a, b };
  },
  async noLeaks() {
    return court({ at: { d: 22, s: 0 }, others: [{ name: 'A', d: 17, s: 0 }] }, async (o) => {
      const { sim, p, pl, L, A, G } = o;
      act(o, 'a1', {}); sim.run(0.05, null, NO_STOP);
      L.engine.knockdown(p, 1, null, { by: A, source: 'test' }); sim.run(2, null, NO_STOP);
      const a = o.leaks();
      if (!p.ball) pl.ball.restart(p, { why: 'test' });
      o.put(p, { d: 22, s: 0 }); o.put(A, { d: 17, s: 0 }); sim.run(0.05, null, NO_STOP);
      act(o, 'a2', {}); sim.run(0.3, null, NO_STOP);
      L.engine.knockdown(p, 1, null, { by: A, source: 'test' }); sim.run(SOULWALK.dur + 1, null, NO_STOP);
      const b = o.leaks();
      pl.ball.restart(A, { why: 'test' }); sim.run(0.05, null, NO_STOP);
      o.awaken(); sim.run(AWAKEN.hold + 0.2, null, NO_STOP);
      o.put(p, { d: 14, s: 0 }); o.put(A, { d: 20, s: 2 }); sim.run(0.05, null, NO_STOP);
      act(o, 'a1', {}); sim.run(PAINT.vanish + PAINT.grip + 0.1, null, NO_STOP);
      L.engine.knockdown(p, 1, null, { by: A, source: 'test', cause: 'cine' }); sim.run(3, null, NO_STOP);
      const c = o.leaks(), open = pl.score.list().length;
      L.meters.endAwaken(p, 'test'); sim.run(0.3, null, NO_STOP);
      const ok = a.length === 0 && b.length === 0 && c.length === 0 && open === 0 && !p.noCatch && !pl.ball.state().reserved && !pl.reserve.of?.(A) && o.leaks().length === 0 && G.ok();
      return { ok, a, b, c, open, guard: G.brief() };
    });
  },
};
