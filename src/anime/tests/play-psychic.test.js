// PSYCHIC on the play layer (request 11 §24; docs/anime/psychic.md): Ordinary Shot (the high slow arc, the deep
// range and its refusal, the counter categories: ability blocks refused, the ordinary block not), Teleport (22 ft
// the way he looks, inside the lines, never on a body), Teleport Pass (one transfer, no flight; the no-teammate
// refusal), Confusion (the stick inverted for 4 s through the gate, then back; the carrier refused), the Awakening
// (the ball needed; to center court), Self Pass (the toss, the teleport, the catch; two uses and the shared C
// cooldown), Psychic Blitz (knocks up the path; the carrier's ball, the flight and the dunk), True Power (the pull, the
// take, three points through one transaction; the refusals), ORDINARY (cooldowns -15%, +1 dribble, faster off the
// ball), the borrowed moveset, a determinism hash, no leaks.
//   node tools/anime-test.mjs play-psychic
import { makeSim } from './harness.js';
import { EV, PROT } from '../play/contracts.js';
import { rimOf } from '../play/shoot.js';
import { DEV } from '../balance.js';
import { P } from '../parity/index.js';
import { getAbility } from '../core/ability.js';
import '../styles/psychic/index.js';
import '../styles/silver/index.js';
import { SHOT, TELE, TPASS, CONF, AWAKEN, BLITZ, SELF, TRUE, ORDINARY, STATUS, RNG } from '../styles/psychic/config.js';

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
async function court({ seed = 7, ball = true, style = 'psychic', at = { d: 20, s: 0 }, others = [] } = {}, fn) {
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
function leaks(o) {
  const { sim, p, L } = o, out = [];
  for (const a of sim.world.athletes) for (const s of a.anime?.statuses || []) if ((String(s.source || '').startsWith('psychic.') || String(s.id).startsWith('psychic.')) && s.cat !== 'stun' && s.id !== STATUS.zone && s.id !== STATUS.confused && s.id !== STATUS.pulled) out.push(`${a.name}:${s.id}`);
  for (const a of sim.world.athletes) for (const w of a.play?.prot || []) if (String(w.source || '').startsWith('psychic.') || String(w.act || '').includes('psychic.')) out.push(`${a.name}:prot:${w.cat}`);
  if ((p.play?.runs || []).some((r) => !r.done && String(r.id).startsWith('ability:psychic.'))) out.push('slot');
  if (L.abilities.running(p).some((r) => r.ab.id.startsWith('psychic.') && !r.done)) out.push('run');
  if (p.noCatch) out.push('noCatch');
  const R = o.pl?.reserve?.ballR?.();
  if (R && String(R.kind || '').startsWith('psychic.')) out.push('reserve');
  return out;
}
const act = (o, slot, intent = {}) => o.L.activate(o.p, slot, intent);
const statusOf = (q, id) => (q.anime?.statuses || []).find((s) => s.id === id) || null;
// a real 1v1 match (practice has no match to award a bound transaction)
async function inMatch(fn) {
  const sim = await makeSim({ seed: 7, mode: 'practice', play: true, you: { style: 'psychic', ball: false, brain: 'idle' } });
  const m = sim.play.match.start({ mode: '1v1', sim, brainFor: () => IDLE }); sim.match = m;
  try {
    sim.until(() => m.state === 'live', 5);
    const p = sim.you, L = sim.layer, E = L.engine, pl = sim.play, h = E.attackHoop(p), A = E.opponentsOf(p)[0];
    return await fn({ sim, m, p, L, E, pl, h, A });
  } finally { m?.stop(); sim.match = null; sim.dispose(); }
}

export const tests = {
  // ---------------------------------------------------------------- Ordinary Shot
  async ordinaryShotDeep() {
    const run = async (d, force) => withDev(() => court({ at: { d, s: 0 }, others: [{ name: 'A', d: 8, s: 14 }] }, async (o) => {
      const { sim, p, pl, L, G } = o;
      if (force) L.rng.force(p, RNG.shot, force);
      const ev = listen(sim, ['psychic:shot']);
      const r = act(o, 'a1', {});
      sim.run(SHOT.lift * 0.5, null, NO_STOP);
      const liftHeld = !!p.ball, protLift = !!pl.protect.has(p, PROT.BLOCK_ABILITY), ordLift = !!pl.protect.has(p, PROT.BLOCK);
      sim.run(SHOT.lift * 0.5 + 0.1, null, NO_STOP);
      const st = pl.ball.state(), b = st.ball;
      const flightProt = !!st.ctx?.protect?.has?.(PROT.BLOCK_ABILITY), flightOrd = !!st.ctx?.protect?.has?.(PROT.BLOCK);
      let apex = 0; const t0 = sim.play.now();
      sim.hooks.frame.push(() => { const bb = pl.ball.state().ball; if (bb && !bb.heldBy && sim.play.now() - t0 < 4) apex = Math.max(apex, bb.z || 0); });
      sim.run(4.5, null, NO_STOP);
      ev.off();
      const rel = ev.of('psychic:shot', (e) => e.stage === 'release')[0];
      return { r: r.ok ? 'ok' : r.reason, liftHeld, protLift, ordLift, flightProt, flightOrd, apex: r3(apex), tau: rel?.tau ?? null, stages: ev.of('psychic:shot').map((e) => e.stage), leaks: o.leaks(), guard: G.ok(), free: !b?.heldBy };
    }));
    const make = await run(40, 'make'), miss = await run(40, 'miss');
    // too far: practice aims at the nearer basket (never past half court), so the deep refusal is read in a match
    const far = { r: await inMatch(async ({ sim, p, L, pl, h }) => {
      pl.ball.restart(p, { why: 'test' }); sim.run(0.05, null, NO_STOP);
      place(sim, p, h.x + h.dir * (SHOT.maxD + 5), h.y, 0); sim.run(0.05, null, NO_STOP);
      const d = D2(p.pos, rimOf(h)), r = L.activate(p, 'a1', {});
      return d > SHOT.maxD ? (r.ok ? 'ok' : r.reason) : `only ${r3(d)} ft`;
    }) };
    const ok = make.r === 'ok' && make.liftHeld && make.protLift && !make.ordLift && make.flightProt && !make.flightOrd && make.apex > 22 && make.tau >= SHOT.arcMin
      && make.stages.includes('make') && miss.stages.includes('miss') && make.leaks.length === 0 && make.guard && miss.guard && far.r === SHOT.far;
    return { ok, make, miss: miss.stages, far: far.r };
  },
  // ---------------------------------------------------------------- Teleport
  async teleportBlinks() {
    return court({ ball: false, at: { d: 30, s: 0 }, others: [{ name: 'A', d: 40, s: 20 }] }, async (o) => {
      const { sim, p, L, E, h, G } = o;
      const from = { x: p.pos.x, y: p.pos.y };
      const r = act(o, 'a1', {});
      sim.run(TELE.compress + TELE.appear + 0.1, null, NO_STOP);
      const moved = D2(from, p.pos), toward = o.rimD() < 30 - TELE.dist * 0.8;
      // at the edge facing out: kept inside the lines
      o.ready('psychic.teleport');
      const B = E.bounds();
      place(sim, p, B.x0 + 3, (B.y0 + B.y1) / 2, Math.PI); sim.run(0.05, null, NO_STOP);
      act(o, 'a1', {}); sim.run(0.4, null, NO_STOP);
      const inside = p.pos.x >= B.x0 && p.pos.x <= B.x1 && p.pos.y >= B.y0 && p.pos.y <= B.y1;
      // onto a body: never on him
      o.ready('psychic.teleport');
      o.put(p, { d: 30, s: 0 }); o.put(o.A, { d: 30 - TELE.dist, s: 0 }); sim.run(0.05, null, NO_STOP);
      p.facing = p.bodyFacing = Math.atan2(0, -h.dir);
      act(o, 'a1', {}); sim.run(0.4, null, NO_STOP);
      const apart = D2(p.pos, o.A.pos);
      const ok = r.ok && Math.abs(moved - TELE.dist) < 1.5 && toward && inside && apart >= 1.4 && o.leaks().length === 0 && G.ok();
      return { ok, r: r.ok ? 'ok' : r.reason, moved: r3(moved), inside, apart: r3(apart) };
    });
  },
  // ---------------------------------------------------------------- Teleport Pass
  async teleportPassInstant() {
    return court({ at: { d: 26, s: 0 }, others: [{ name: 'M', d: 10, s: -12, team: 0 }, { name: 'A', d: 18, s: -6 }] }, async (o) => {
      const { sim, p, pl, M, G } = o;
      const ev = listen(sim, ['psychic:pass', EV.TRANSFER]);
      const r = act(o, 'a2', {});
      let flew = false;
      sim.hooks.frame.push(() => { if (pl.ball.flight?.()) flew = true; });
      sim.run(TPASS.gather + 0.3, null, NO_STOP);
      ev.off();
      const got = !!M.ball && !p.ball;
      const alone = await court({ at: { d: 26, s: 0 }, others: [{ name: 'A', d: 18, s: -6 }] }, async (q) => act(q, 'a2', {}));
      const ok = r.ok && got && !flew && ev.of('psychic:pass', (e) => e.stage === 'arrive').length === 1 && !alone.ok && alone.reason === TPASS.none && o.leaks().length === 0 && G.ok();
      return { ok, r: r.ok ? 'ok' : r.reason, got, flew, alone: alone.reason };
    });
  },
  // ---------------------------------------------------------------- Confusion
  async confusionInverts() {
    return court({ ball: false, at: { d: 26, s: 0 }, others: [{ name: 'A', d: 16, s: 0 }, { name: 'B', d: 40, s: 20 }] }, async (o) => {
      const { sim, p, L, A, G } = o;
      o.faceTo(p, A.pos);
      const base = { dir: { x: 1, y: 0 }, moves: [], arrows: [] };
      const before = L.gate.inputFor(A, base);
      const r = act(o, 'a2', {});
      sim.run(CONF.cast + 0.15, null, NO_STOP);
      const during = L.gate.inputFor(A, base), st = statusOf(A, STATUS.confused);
      sim.run(CONF.dur + 0.1, null, NO_STOP);
      const after = L.gate.inputFor(A, base);
      // the carrier is refused
      o.ready('psychic.confusion');
      o.pl.ball.restart(A, { why: 'test' }); sim.run(0.05, null, NO_STOP);
      o.faceTo(p, A.pos);
      const c = act(o, 'a2', {});
      const ok = r.ok && before.dir.x === 1 && !!st && during.dir.x === -1 && after.dir.x === 1 && !c.ok && c.reason === CONF.ball && G.ok();
      return { ok, r: r.ok ? 'ok' : r.reason, before: before.dir.x, during: during.dir.x, after: after.dir.x, carrier: c.reason };
    });
  },
  // ---------------------------------------------------------------- the Awakening: with the ball, to center court
  async awakenCentre() {
    return court({ at: { d: 12, s: 4 }, others: [{ name: 'A', d: 30, s: 10 }] }, async (o) => {
      const { sim, p, L, G } = o;
      const d0 = o.rimD();
      const r = o.awaken();
      sim.run(0.1, null, NO_STOP);
      const d1 = o.rimD();
      const empty = await court({ ball: false, at: { d: 12, s: 0 } }, async (q) => q.awaken());
      const ok = r.ok && d1 > d0 + 15 && d1 > 30 && !!p.ball && p.anime.awaken.active && !empty.ok && G.ok();
      return { ok, r: r.ok ? 'ok' : r.reason, d0: r3(d0), d1: r3(d1), empty: empty.reason };
    });
  },
  // ---------------------------------------------------------------- Self Pass (two uses; the shared C cooldown)
  async selfPassCatches() {
    return court({ at: { d: 34, s: 0 }, others: [{ name: 'A', d: 28, s: 0 }] }, async (o) => {
      const { sim, p, pl, L, G } = o;
      o.awaken(); sim.run(AWAKEN.hold + 0.2, null, NO_STOP);
      o.put(p, { d: 34, s: 0 }); sim.run(0.05, null, NO_STOP);
      const ev = listen(sim, ['psychic:self']);
      const blitz = L.abilities.stateOf(p, getAbility('psychic.blitz'));
      const d0 = o.rimD(), r1 = act(o, 'a1', {});
      sim.run(SELF.teleT + SELF.window + 0.2, null, NO_STOP);
      const caught1 = !!p.ball, adv = d0 - o.rimD(), blitzAfter1 = blitz.cd;
      sim.run(0.3, null, NO_STOP);
      const r2 = act(o, 'a1', {});
      sim.run(SELF.teleT + SELF.window + 0.2, null, NO_STOP);
      ev.off();
      const caught2 = !!p.ball, st = L.abilities.stateOf(p, getAbility('psychic.selfPass'));
      const ok = r1.ok && caught1 && adv > 8 && blitzAfter1 === 0 && r2.ok && caught2 && st.charges === 0 && blitz.cd > 0
        && ev.of('psychic:self', (e) => e.stage === 'catch').length === 2 && o.leaks().length === 0 && G.ok();
      return { ok, r1: r1.ok ? 'ok' : r1.reason, r2: r2.ok ? 'ok' : r2.reason, adv: r3(adv), blitzAfter1, blitzAfter2: r3(blitz.cd), charges: st.charges, stages: ev.of('psychic:self').map((e) => e.stage) };
    });
  },
  // ---------------------------------------------------------------- Psychic Blitz
  async blitzDunk() {
    return court({ at: { d: 30, s: 0 }, others: [{ name: 'A', d: 18, s: 0 }, { name: 'B', d: 25, s: 1 }] }, async (o) => {
      const { sim, p, pl, L, A, B, G } = o;
      o.awaken(); sim.run(AWAKEN.hold + 0.2, null, NO_STOP);
      pl.ball.restart(A, { why: 'test' }); sim.run(0.05, null, NO_STOP);
      o.put(p, { d: 30, s: 0 }); o.put(B, { d: 25, s: 1 }); o.put(A, { d: 19, s: 0 }); sim.run(0.05, null, NO_STOP);
      o.faceTo(p, A.pos);
      const ev = listen(sim, ['psychic:blitz', 'play:ragdoll.start']);
      const r = act(o, 'a1', {});
      sim.run(BLITZ.dur + BLITZ.flyMax + 2.6, null, NO_STOP);
      ev.off();
      const knocked = new Set(ev.of('play:ragdoll.start').map((e) => e.who?.name));
      const st = ev.of('psychic:blitz').map((e) => e.stage);
      const sp = L.abilities.stateOf(p, getAbility('psychic.selfPass'));
      const ok = r.ok && st.includes('grab') && st.includes('fly') && st.includes('launch') && knocked.has('A') && knocked.has('B') && sp.cd > 0 && o.leaks().length === 0 && G.ok();
      return { ok, r: r.ok ? 'ok' : r.reason, stages: st, knocked: [...knocked], selfPassCd: r3(sp.cd), leaks: o.leaks(), guard: G.brief() };
    });
  },
  // a slide through nobody: a whiff that completes as a whiff
  async blitzWhiff() {
    return court({ at: { d: 30, s: 0 }, others: [{ name: 'A', d: 10, s: 20 }] }, async (o) => {
      const { sim, p, pl, A, G } = o;
      o.awaken(); sim.run(AWAKEN.hold + 0.2, null, NO_STOP);
      pl.ball.restart(A, { why: 'test' }); sim.run(0.05, null, NO_STOP);
      o.put(p, { d: 30, s: 0 }); o.put(A, { d: 10, s: 20 }); sim.run(0.05, null, NO_STOP);
      const ev = listen(sim, ['psychic:blitz']);
      const d0 = { x: p.pos.x, y: p.pos.y };
      const r = act(o, 'a1', {});
      sim.run(BLITZ.dur + 0.4, null, NO_STOP);
      ev.off();
      const slot = o.slot('a1');
      const ok = r.ok && slot === 'psychic.blitz' && D2(d0, p.pos) > BLITZ.dist * 0.7 && D2(d0, p.pos) < BLITZ.dist + 1 && !ev.of('psychic:blitz', (e) => e.stage === 'grab').length && !p.ball && o.leaks().length === 0 && G.ok();
      return { ok, r: r.ok ? 'ok' : r.reason, slot, moved: r3(D2(d0, p.pos)) };
    });
  },
  // ---------------------------------------------------------------- True Power (three, once, one transaction)
  async truePowerThree() {
    const run = async ({ d = 14, side = false, far = false, half = false } = {}) => inMatch(async ({ sim, m, p, L, pl, h, A }) => {
      pl.ball.restart(p, { why: 'test' }); sim.run(0.05, null, NO_STOP);
      L.meters.add(p, 'awaken', 1); L.activate(p, 'awaken'); sim.run(AWAKEN.hold + 0.25, null, NO_STOP);
      pl.ball.restart(A, { why: 'test' }); sim.run(0.05, null, NO_STOP);
      const yd = side ? 60 : d;
      place(sim, p, h.x + h.dir * yd, h.y, 0); place(sim, A, h.x + h.dir * (yd + (far ? TRUE.r + 6 : 7)), h.y + 2, 0);
      sim.run(0.05, null, NO_STOP);
      m.needClear = [false, false];
      if (!half) m.rules.clearBack = false;      // a full-court rule: the steal needs no clear-back
      const team = m.teamOf(p), s0 = [...m.score];
      const G = guard(sim);
      const ev = listen(sim, ['psychic:true', 'score:award']);
      const r = L.activate(p, 'a3', {});
      sim.run(4, null, NO_STOP);
      ev.off();
      return { r: r.ok ? 'ok' : r.reason, team, gain: [m.score[0] - s0[0], m.score[1] - s0[1]], awards: ev.of('score:award').map((e) => e.pts), uses: L.abilities.usesLeft(p, 'psychic.truePower'), leaks: leaks({ sim, p, L, pl }), guard: G.ok(), stages: ev.of('psychic:true').map((e) => e.stage + (e.why ? '/' + e.why : '')) };
    });
    const a = await run(), far = await run({ far: true }), side = await run({ side: true }), half = await run({ half: true });
    // half court: the stolen ball has to be cleared first - True Power keeps it in his hands, no flight, no points
    const ok = half.r === 'ok' && half.stages.includes('take') && half.stages.some((x) => x.startsWith('kept')) && half.awards.length === 0 && half.leaks.length === 0 && half.guard
      && a.r === 'ok' && a.stages.includes('take') && a.awards.length === 1 && a.awards[0] === TRUE.pts && a.gain[a.team] === TRUE.pts && a.uses === 0 && a.leaks.length === 0 && a.guard
      && far.r === TRUE.close && far.uses === 1 && side.r === TRUE.side && side.uses === 1;
    return { ok, a, half: half.stages, far: far.r, side: side.r };
  },
  // ---------------------------------------------------------------- ORDINARY
  async ordinaryZone() {
    return court({ at: { d: 26, s: 0 }, others: [{ name: 'M', d: 10, s: -12, team: 0 }] }, async (o) => {
      const { sim, p, L } = o;
      const ch0 = P('dribble.charges', p), r0 = P('move.run', p);
      L.meters.add(p, 'zone', 1);
      const z = L.activate(p, 'zone');
      sim.run(0.1, null, NO_STOP);
      const ch1 = P('dribble.charges', p), r1 = P('move.run', p);
      const r = act(o, 'a2', {});        // the teleport pass: a 60 s cooldown
      sim.run(TPASS.gather + 0.3, null, NO_STOP);
      const st = L.abilities.stateOf(p, getAbility('psychic.teleportPass'));
      const ok = z.ok && ch1 === ch0 + ORDINARY.dribbles && Math.abs(r1 - r0 * ORDINARY.run) < 1e-6 && r.ok && Math.abs(st.cdMax - TPASS.cooldown * ORDINARY.cdMul) < 1e-6 && st.cd <= TPASS.cooldown * ORDINARY.cdMul + 1e-6;
      return { ok, z: z.ok ? 'ok' : z.reason, charges: [ch0, ch1], run: [r3(r0), r3(r1)], cd: r3(st.cd), cdMax: r3(st.cdMax) };
    });
  },
  // ---------------------------------------------------------------- the borrowed moveset (core/moveset.js)
  async borrowedMoveset() {
    return court({ style: 'silver', ball: false, at: { d: 30, s: 0 }, others: [{ name: 'A', d: 40, s: 20 }] }, async (o) => {
      const { sim, p, L } = o;
      const m = L.moveset.set(p, 'psychic', { source: 'test.borrow', dur: 4 });
      sim.run(0.05, null, NO_STOP);
      const s1 = o.slot('a1');
      const from = { x: p.pos.x, y: p.pos.y }, r = act(o, 'a1', {});
      sim.run(0.4, null, NO_STOP);
      const moved = D2(from, p.pos);
      sim.run(4.2, null, NO_STOP);
      const s2 = o.slot('a1');
      const ok = m.ok && s1 === 'psychic.teleport' && r.ok && moved > TELE.dist * 0.8 && L.moveset.of(p) === null && s2 !== 'psychic.teleport' && o.leaks().length === 0;
      return { ok, m: m.ok ? 'ok' : m.reason, s1, r: r.ok ? 'ok' : r.reason, moved: r3(moved), s2, leaks: o.leaks() };
    });
  },
  // ---------------------------------------------------------------- determinism, leaks
  async determinismHash() {
    const once = async () => withDev(() => court({ seed: 11, at: { d: 36, s: -2 }, others: [{ name: 'A', d: 20, s: -2 }, { name: 'M', d: 12, s: 10, team: 0 }] }, async (o) => {
      const { sim, p, pl, A } = o;
      const ev = listen(sim, ['psychic:shot', 'psychic:tele', 'psychic:pass', 'psychic:conf', 'psychic:self', 'psychic:blitz', EV.BALL_SCORE, EV.STEAL]);
      act(o, 'a1', {}); sim.run(4, null, NO_STOP);
      if (!p.ball) pl.ball.restart(p, { why: 'test' });
      act(o, 'a2', {}); sim.run(0.6, null, NO_STOP);
      act(o, 'a1', {}); sim.run(0.5, null, NO_STOP);
      o.faceTo(p, A.pos); act(o, 'a2', {}); sim.run(0.8, null, NO_STOP);
      pl.ball.restart(p, { why: 'test' }); sim.run(0.05, null, NO_STOP);
      o.awaken(); sim.run(AWAKEN.hold + 0.2, null, NO_STOP);
      act(o, 'a1', {}); sim.run(2.2, null, NO_STOP);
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
      // the shot, knocked down mid-lift
      act(o, 'a1', {}); sim.run(0.1, null, NO_STOP);
      L.engine.knockdown(p, 1, null, { by: A, source: 'test' }); sim.run(2.5, null, NO_STOP);
      const a = o.leaks();
      // Confusion on A, the match-like reset of the layer mid-status
      pl.ball.restart(p, { why: 'test' }); sim.run(0.05, null, NO_STOP);
      o.awaken(); sim.run(AWAKEN.hold + 0.2, null, NO_STOP);
      // a Self Pass interrupted: knocked down while the ball is up
      o.put(p, { d: 34, s: 0 }); o.put(A, { d: 10, s: 20 }); sim.run(0.05, null, NO_STOP);
      act(o, 'a1', {}); sim.run(SELF.teleT * 0.5, null, NO_STOP);
      L.engine.knockdown(p, 1, null, { by: A, source: 'test' }); sim.run(3, null, NO_STOP);
      const b = o.leaks(), R = pl.reserve.ballR();
      L.meters.endAwaken(p, 'test'); sim.run(0.3, null, NO_STOP);
      const ok = a.length === 0 && b.length === 0 && !R && !p.noCatch && !pl.ball.state().reserved && o.leaks().length === 0 && G.ok();
      return { ok, a, b, R: R?.kind ?? null, guard: G.brief() };
    });
  },
};
