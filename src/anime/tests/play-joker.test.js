// JOKER on the play layer (request 13 s.13; docs/anime/joker.md): Smoke Trick (observer-only invisibility through
// layer.visibility: the other team sees nothing, his team a ghost; the ball, the body and the speed real; a shot reveals
// him), Wild Card (the loss window from the ball's records, one seeded roll, both outcomes, no re-roll), Laugh Breaker
// (the duck, the dash, the stun round him), Trick Mirror (a play.actors clone of the real player mirrored across his rim
// line; cosmetic; the shot ends it; an opponent pops it), DUCKY (the sequence under one reservation and the long shot
// worth 2 through play.score; refused too close and on his own half), Haha (the caps and the cooldown tax inside its
// radius), freedom, a determinism hash and the no-leak checks. Every sim test watches the ball's integrity.
import { makeSim } from './harness.js';
import { ACT, EV, PROT } from '../play/contracts.js';
import { SHOOT_EV, rimOf } from '../play/shoot.js';
import { ScriptedController } from '../../control/scripted.js';
import { P } from '../parity/index.js';
import { VIS } from '../core/visibility.js';
import { SMOKE, WILD, LAUGH, MIRROR, DUCKY, HAHA } from '../styles/joker/config.js';

const J = await import('../styles/joker/index.js');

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
// a practice court with the play layer: you (JOKER unless style says otherwise, team 0) and the listed athletes, in feet
// from the hoop you attack: { d (out from the baseline), s (sideways) }
async function court({ seed = 7, ball = false, at = { d: 25, s: 0 }, others = [], style = 'joker' } = {}, fn) {
  const sim = await makeSim({ seed, mode: 'practice', play: true, you: { style, ball, brain: 'idle' } });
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
    out.holder = () => pl.holder()?.name ?? null;
    out.awaken = () => { L.meters.add(p, 'awaken', 1); return L.activate(p, 'awaken'); };
    out.jokerStatuses = (q = p) => (q.anime?.statuses || []).filter((s) => String(s.id).startsWith('joker.') || String(s.source || '').startsWith('joker.')).map((s) => s.id);
    return await fn(out);
  } finally { sim.dispose(); }
}
// a full-court team game (2v2) with every other athlete standing still (a real match: the special scoring needs one).
// `at` = { d, s }: feet out from the rim JOKER attacks, sideways; `ball`: he gets the ball
async function team({ seed = 5, ball = true, at = { d: 15, s: 0 } } = {}, fn) {
  const sim = await makeSim({ seed, mode: '2v2', play: true, you: { style: 'joker', brain: 'idle' } });
  try {
    const m = sim.match, pl = sim.play, L = sim.layer, E = L.engine, p = sim.you;
    sim.until(() => m.state === 'live', 8);
    for (const a of sim.world.athletes) if (a !== p) a.ctrl = new ScriptedController(() => ({}));
    if (p.anime?.style?.id !== 'joker') L.equip(p, 'joker');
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
    out.awaken = () => { L.meters.add(p, 'awaken', 1); const r = L.activate(p, 'awaken'); sim.run(3.4, null, NO_STOP); return r; };
    out.holder = () => pl.holder();
    out.jokerStatusesOf = (q) => (q.anime?.statuses || []).filter((x) => String(x.id).startsWith('joker.') || String(x.source || '').startsWith('joker.')).map((x) => x.id);
    return await fn(out);
  } finally { sim.dispose(); }
}
const stages = (ev, type) => ev.filter((e) => e.type === type).map((e) => e.stage);
const cdOf = (L, p, slot) => L.state(p).slots[slot].cd;

const stunnedBy = (q, src) => (q.anime?.statuses || []).some((x) => x.cat === 'stun' && x.source === src);

const rimDir = (o, a) => { const c = rimOf(o.h), l = Math.hypot(c.x - a.x, c.y - a.y); return { x: (c.x - a.x) / l, y: (c.y - a.y) / l }; };
const shoot = (o) => { const c = rimOf(o.h); return o.pl.shoot.begin(o.p, { aim: { x: c.x, y: c.y }, hold: true, dir: { x: 0, y: 0 } }); };

export const tests = {
  // ---------------------------------------------------------------- C on ball: SMOKE TRICK
  // he vanishes for the other team only (they see nothing, he sees his ghost), keeps the ball, runs faster, stays hidden
  // through another move (Laugh Breaker), and is back after 2 s; the cooldown is spent
  async smokeHides() {
    return court({ ball: true, at: { d: 28, s: 0 }, others: [{ name: 'D', d: 20, s: 0, team: 1 }, { name: 'M', d: 30, s: 12, team: 0 }] }, async (o) => {
      const { sim, p, L, D, M, G } = o;
      const V = L.visibility, run0 = P('move.run', p);
      const ev = listen(sim, ['joker:smokeTrick']);
      const r = L.activate(p, 'a1');
      sim.run(0.35, null, NO_STOP);
      const mid = { opp: r3(V.alpha(D, p)), self: r3(V.alpha(p, p)), mate: r3(V.alpha(M, p)), canSee: V.canSee(D, p), run: r3(P('move.run', p) / run0), ball: !!p.ball, icon: (p.anime?.statuses || []).filter((s) => s.id === J.SMOKE_STATUS && s.show !== false).length };
      const lb = L.activate(p, 'a2');
      sim.run(0.3, null, NO_STOP);
      const during = r3(V.alpha(D, p));
      sim.run(SMOKE.dur, null, NO_STOP);
      ev.off();
      const after = { opp: r3(V.alpha(D, p)), run: r3(P('move.run', p) / run0), status: o.jokerStatuses().includes(J.SMOKE_STATUS) };
      const st = stages(ev, 'joker:smokeTrick');
      const ok = r.ok && mid.opp === 0 && !mid.canSee && mid.self === SMOKE.selfAlpha && mid.mate === SMOKE.mateAlpha && mid.run === SMOKE.speed && mid.ball && mid.icon === 0
        && lb.ok && during === 0 && after.opp === 1 && after.run === 1 && !after.status && st.join() === 'puff,hide,off' && cdOf(L, p, 'a1') > 50 && G.ok();
      return { ok, r: r.ok || r.reason, mid, lb: lb.ok || lb.reason, during, after, st, guard: G.brief() };
    });
  },
  // a shot reveals him at once (the smoke tears); without the ball it is refused
  async smokeRevealOnShot() {
    const noBall = await court({ at: { d: 28, s: 0 } }, async (o) => { const r = o.L.activate(o.p, 'a1'); return r.ok || r.reason; });
    return court({ ball: true, at: { d: 22, s: 0 }, others: [{ name: 'D', d: 12, s: 6, team: 1 }] }, async (o) => {
      const { sim, p, L, D, G } = o;
      const V = L.visibility, ev = listen(sim, ['joker:smokeTrick']);
      const r = L.activate(p, 'a1');
      sim.run(0.5, null, NO_STOP);
      const hidden = r3(V.alpha(D, p));
      const s = shoot(o);
      sim.run(0.15, null, NO_STOP);
      ev.off();
      const rev = ev.find((e) => e.stage === 'reveal');
      const ok = noBall !== true && r.ok && hidden === 0 && (s.ok || s.buffered) && rev?.why === 'shot' && V.alpha(D, p) > 0.1 && V.state(p)?.mode !== VIS.HIDDEN && !o.jokerStatuses().includes(J.SMOKE_STATUS) && G.ok();
      return { ok, noBall, r: r.ok || r.reason, hidden, shot: s.ok || s.reason, rev: rev?.why ?? null, alpha: r3(V.alpha(D, p)) };
    });
  },

  // ---------------------------------------------------------------- C off ball: WILD CARD
  // refused unless he lost the ball in the last 5 s; inside the window ONE seeded roll: heads the ball is his (the
  // holder loses it, one change of hands), tails the holder keeps it; either way the cooldown is spent - no re-roll
  async wildCardRoll() {
    const outs = [];
    for (let seed = 1; seed <= 10; seed++) {
      outs.push(await court({ seed, ball: true, at: { d: 30, s: 0 }, others: [{ name: 'Q', d: 26, s: 2, team: 1 }] }, async (o) => {
        const { sim, p, L, pl, Q, G } = o;
        pl.ball.transfer(p, Q, 'steal', { force: true });
        sim.run(0.6, null, NO_STOP);
        const ev = listen(sim, ['joker:wildCard']);
        const r = L.activate(p, 'a1');
        sim.run(0.7, null, NO_STOP);
        const win = ev.some((e) => e.stage === 'teleport');
        const wcd = r3(L.abilities.stateOf(p, { id: 'joker.wildCard' }).cd);
        const again = win ? null : L.activate(p, 'a1');
        ev.off();
        const st = stages(ev, 'joker:wildCard');
        const fail = st.includes('fail');
        const ok = r.ok && st[0] === 'gather' && win !== fail && (win ? !!p.ball && !Q.ball : !!Q.ball && !p.ball) && wcd > 50 && (win || (!again.ok && again.reason === 'cooldown')) && G.ok();
        return { seed, ok, win, r: r.ok || r.reason, st, wcd, again: again?.reason ?? null };
      }));
    }
    const window = await court({ ball: true, at: { d: 30, s: 0 }, others: [{ name: 'Q', d: 26, s: 2, team: 1 }] }, async (o) => {
      const { sim, p, L, pl, Q } = o;
      pl.ball.transfer(p, Q, 'steal', { force: true });
      sim.run(WILD.window + 0.4, null, NO_STOP);
      const late = L.activate(p, 'a1');
      return late.ok ? 'ok' : late.reason;
    });
    const never = await court({ at: { d: 30, s: 0 }, others: [{ name: 'Q', d: 26, s: 2, team: 1, ball: true }] }, async (o) => { const r = o.L.activate(o.p, 'a1'); return r.ok ? 'ok' : r.reason; });
    const wins = outs.filter((x) => x.win).length;
    const ok = outs.every((x) => x.ok) && wins > 0 && wins < outs.length && window === WILD.toastWindow && never === WILD.toastWindow;
    return { ok, wins, n: outs.length, window, never, bad: outs.filter((x) => !x.ok).slice(0, 2) };
  },
  // a blocked / stripped ball still loose counts as lost (the ball's mark); a pass to a teammate does not
  async wildCardLooseAndPass() {
    const loose = await court({ ball: true, at: { d: 30, s: 0 }, others: [{ name: 'Q', d: 27, s: 2, team: 1 }] }, async (o) => {
      const { sim, p, L, pl, Q } = o;
      pl.ball.loose(p, { by: Q, why: 'block', vel: { vx: 0, vy: 6, vz: 2 } });
      sim.run(0.1, null, NO_STOP);
      const r = L.activate(p, 'a1');
      return r.ok ? 'ok' : r.reason;
    });
    const pass = await court({ ball: true, at: { d: 30, s: 0 }, others: [{ name: 'M', d: 26, s: 8, team: 0 }, { name: 'Q', d: 20, s: -8, team: 1 }] }, async (o) => {
      const { sim, p, L, pl, M } = o;
      pl.ball.transfer(p, M, 'catch', { force: true, teammate: true });
      sim.run(0.3, null, NO_STOP);
      const r = L.activate(p, 'a1');
      return r.ok ? 'ok' : r.reason;
    });
    const ok = loose === 'ok' && pass === WILD.toastWindow;
    return { ok, loose, pass };
  },

  // ---------------------------------------------------------------- V: LAUGH BREAKER
  // the duck, the low dash across (about LAUGH.len), and everyone within LAUGH.stunR of where he plants is stunned;
  // a defender further away is not
  async laughBreakerStuns() {
    return court({ ball: true, at: { d: 25, s: 0 }, others: [{ name: 'A', d: 21, s: 3, team: 1 }, { name: 'B', d: 28, s: 4, team: 1 }, { name: 'C', d: 25, s: -16, team: 1 }] }, async (o) => {
      const { sim, p, L, A, B, C, G } = o;
      const p0 = { x: p.pos.x, y: p.pos.y };
      const ev = listen(sim, ['joker:laughBreaker']);
      const r = L.activate(p, 'a2', { dir: { x: 0, y: 1 } });
      const hit = new Set();
      sim.run(0.9, () => { for (const q of [A, B, C]) if (stunnedBy(q, 'joker.laughBreaker')) hit.add(q.name); }, NO_STOP);
      ev.off();
      const st = stages(ev, 'joker:laughBreaker'), moved = r3(D2(p0, p.pos));
      const ok = r.ok && st.join() === 'duck,dash,stun' && hit.has('A') && hit.has('B') && !hit.has('C') && moved > LAUGH.len * 0.7 && moved < LAUGH.len * 1.3 && !!p.ball && cdOf(L, p, 'a2') > 50 && G.ok();
      return { ok, r: r.ok || r.reason, st, hit: [...hit], moved, guard: G.brief() };
    });
  },

  // ---------------------------------------------------------------- awakened C: TRICK MIRROR
  // the clone is his own actor (two records: solid for them, tinted for his team), MIRROR.gap beside him; along his rim
  // line it goes with him, across it the other way; it never holds, catches or scores; his shot ends it
  async trickMirrorMirrors() {
    return court({ ball: true, at: { d: 30, s: 0 }, others: [{ name: 'Q', d: 45, s: 20, team: 1 }] }, async (o) => {
      const { sim, p, L, pl, G } = o;
      const aw = o.awaken(); sim.run(3.4, null, NO_STOP);
      const ev = listen(sim, ['joker:trickMirror']);
      const r = L.activate(p, 'a1', { dir: { x: 0, y: 1 } });
      sim.run(0.35, null, NO_STOP);
      const As = pl.actors.of(p), A = As.find((a) => a.observers === 'opponents'), T = As.find((a) => a.observers === 'team');
      const R = ev.find((e) => e.stage === 'split')?.dir, F = { x: -R.y, y: R.x };
      const c0 = { x: A.pos.x, y: A.pos.y }, gap = r3(D2(c0, p.pos));
      const dot = (a, b, u) => (a.x - b.x) * u.x + (a.y - b.y) * u.y;
      place(sim, p, p.pos.x + R.x * 2, p.pos.y + R.y * 2, p.facing); sim.run(0.05, null, NO_STOP);
      const side = r3(dot(A.pos, c0, R));
      const c1 = { x: A.pos.x, y: A.pos.y };
      place(sim, p, p.pos.x + F.x * 3, p.pos.y + F.y * 3, p.facing); sim.run(0.05, null, NO_STOP);
      const fwd = r3(dot(A.pos, c1, F));
      const notAthlete = !sim.world.athletes.includes(A) && o.holder() === p.name;
      const s = shoot(o);
      sim.run(0.3, null, NO_STOP);
      ev.off();
      const off = ev.find((e) => e.stage === 'off');
      const ok = aw.ok && r.ok && As.length === 2 && !!A && !!T && A.look.alpha === MIRROR.alpha && T.look.alpha === MIRROR.mateAlpha && Math.abs(gap - MIRROR.gap) < 0.05
        && Math.abs(side + 2) < 0.05 && Math.abs(fwd - 3) < 0.05 && notAthlete && (s.ok || s.buffered) && off?.why === 'shot' && pl.actors.of(p).length === 0 && !o.jokerStatuses().includes(J.MIRROR_STATUS) && cdOf(L, p, 'a1') > 40 && G.ok();
      return { ok, aw: aw.ok || aw.reason, r: r.ok || r.reason, n: As.length, gap, side, fwd, notAthlete, off: off?.why ?? null };
    });
  },
  // an opponent who reaches the clone pops it ("Thats not me, silly!")
  async trickMirrorPop() {
    return court({ ball: true, at: { d: 30, s: 0 }, others: [{ name: 'Q', d: 45, s: 20, team: 1 }] }, async (o) => {
      const { sim, p, L, pl, Q } = o;
      o.awaken(); sim.run(3.4, null, NO_STOP);
      const ev = listen(sim, ['joker:trickMirror']);
      const r = L.activate(p, 'a1');
      sim.run(0.35, null, NO_STOP);
      const A = pl.actors.of(p).find((a) => a.observers === 'opponents');
      place(sim, Q, A.pos.x + 0.8, A.pos.y, 0);
      sim.run(0.15, null, NO_STOP);
      ev.off();
      const pop = ev.find((e) => e.stage === 'pop');
      const ok = r.ok && pop?.toast === MIRROR.toastPop && pop.by === Q && pl.actors.of(p).length === 0 && ev.find((e) => e.stage === 'off')?.why === 'popped';
      return { ok, r: r.ok || r.reason, st: stages(ev, 'joker:trickMirror') };
    });
  },

  // ---------------------------------------------------------------- awakened B: DUCKY
  // on their half beyond the arc: the sequence (lazy, the duck, thrown at the nearest opponent who holds it and throws
  // it back, the morph) under one reservation, then the long shot that counts 2 through the score transaction; once
  async duckyScores2() {
    return team({ ball: true, at: { d: 30, s: 2 } }, async (o) => {
      const { sim, p, L, pl, pos, G } = o;
      const q = o.opps[0], qa = pos({ d: 20, s: 6 }); place(sim, q, qa.x, qa.y, 0);
      const aw = o.awaken();
      place(sim, q, qa.x, qa.y, 0);
      const s0 = o.score();
      const ev = listen(sim, ['joker:ducky', 'score:award']);
      const r = L.activate(p, 'a3');
      sim.run(0.5, null, NO_STOP);
      const midR = pl.reserve.list().length;
      // the target stands from the shot to just after the release (his own hold): he can't block the shot he fed
      let stood = 0, relAt = null;
      const offRel = sim.layer.bus.on('joker:ducky', (e) => { if (e.stage === 'release') relAt = sim.world.time; });
      sim.run(8, () => { const R2 = pl.reserve.of(q); if (R2?.kind === 'joker.duckyStand') stood++; }, NO_STOP);
      offRel();
      ev.off();
      const st = stages(ev, 'joker:ducky');
      const want = ['lazy', 'show', 'throw', 'catch', 'back', 'morph', 'shot', 'release', 'score'];
      const ok = aw.ok && r.ok && want.every((x) => st.includes(x)) && midR === 1 && stood > 0 && relAt != null && o.score() - s0 === DUCKY.pts && L.abilities.usesLeft(p, 'joker.ducky') === 0 && pl.reserve.list().length === 0 && G.ok();
      return { ok, aw: aw.ok || aw.reason, r: r.ok || r.reason, st, midR, stood, pts: o.score() - s0, guard: G.brief() };
    });
  },
  async duckyRefusals() {
    const close = await team({ ball: true, at: { d: 15, s: 0 } }, async (o) => { o.awaken(); const r = o.L.activate(o.p, 'a3'); return r.ok ? 'ok' : r.reason; });
    const own = await team({ ball: true, at: { d: 60, s: 0 } }, async (o) => { o.awaken(); const r = o.L.activate(o.p, 'a3'); return r.ok ? 'ok' : r.reason; });
    const ok = close === DUCKY.toastClose && own === DUCKY.toastSide;
    return { ok, close, own };
  },

  // ---------------------------------------------------------------- T: Zone HAHA
  // a second pump fake (fake.chain +1), the jump and dunk range; an opponent who commits a move within HAHA.r of him
  // gets 25% more cooldown on it, one further away does not; all of it gone with the Zone
  async hahaZone() {
    return court({ at: { d: 30, s: 0 }, others: [{ name: 'Q', d: 26, s: 0, team: 1, style: 'joker', ball: true }, { name: 'F', d: 30, s: -16, team: 1, style: 'joker' }] }, async (o) => {
      const { sim, p, L, pl, Q, F } = o;
      const base = { fake: P('fake.chain', p), jump: P('jump.height', p), dunk: P('dunk.maxD', p) };
      const ev = listen(sim, ['joker:haha']);
      L.meters.add(p, 'zone', 1); const z = L.activate(p, 'zone'); sim.run(0.1, null, NO_STOP);
      const on = { fake: r3(P('fake.chain', p) - base.fake), jump: r3(P('jump.height', p) / base.jump), dunk: r3(P('dunk.maxD', p) / base.dunk) };
      const rq = L.activate(Q, 'a2'); sim.run(0.05, null, NO_STOP);
      const cdNear = r3(L.abilities.stateOf(Q, { id: 'joker.laughBreaker' }).cd);
      sim.run(1, null, NO_STOP);
      pl.ball.restart(F, { why: 'test' }); sim.run(0.3, null, NO_STOP);
      const rf = L.activate(F, 'a2'); sim.run(0.05, null, NO_STOP);
      const cdFar = r3(L.abilities.stateOf(F, { id: 'joker.laughBreaker' }).cd);
      L.meters.endZone(p, 'test'); sim.run(0.1, null, NO_STOP);
      ev.off();
      const off = { fake: r3(P('fake.chain', p) - base.fake), statuses: o.jokerStatuses() };
      const ok = z.ok && on.fake === HAHA.fakes && on.jump === HAHA.jump && on.dunk === HAHA.dunk && rq.ok && cdNear > 60 * HAHA.cdMul - 0.2 && rf.ok && cdFar < 60.01 && cdFar > 59.5
        && ev.some((e) => e.stage === 'tax' && e.victim === Q) && off.fake === 0 && off.statuses.length === 0;
      return { ok, z: z.ok || z.reason, on, rq: rq.ok || rq.reason, cdNear, rf: rf.ok || rf.reason, cdFar, off };
    });
  },

  // ---------------------------------------------------------------- freedom
  // the moves need no target: Smoke Trick and Laugh Breaker with nobody around work; no new keys
  async freedom() {
    return court({ ball: true, at: { d: 24, s: 0 } }, async (o) => {
      const { sim, p, L, G } = o;
      const sm = L.activate(p, 'a1'); sim.run(0.5, null, NO_STOP);
      const lb = L.activate(p, 'a2'); sim.run(1, null, NO_STOP);
      const keys = Object.keys(L.state(p).slots);
      const ok = sm.ok && lb.ok && keys.every((k) => ['a1', 'a2', 'a3', 'awaken', 'zone'].includes(k)) && G.ok();
      return { ok, smoke: sm.ok || sm.reason, laugh: lb.ok || lb.reason, keys };
    });
  },
  async determinism() {
    const runOnce = () => team({ seed: 21, ball: true, at: { d: 24, s: 3 } }, async (o) => {
      const { sim, p, L, pl, pos } = o;
      const q = o.opps[0], qa = pos({ d: 20, s: 4 });
      place(sim, q, qa.x, qa.y, 0);
      const ev = listen(sim, ['joker:smokeTrick', 'joker:laughBreaker', 'joker:wildCard']);
      const trace = [];
      let f = 0;
      L.activate(p, 'a1');
      sim.run(0.4, () => { if (f++ % 6 === 0) trace.push([r3(p.pos.x), r3(p.pos.y), r3(q.pos.x), r3(q.pos.y)]); }, NO_STOP);
      L.activate(p, 'a2');
      sim.run(2.2, () => { if (f++ % 6 === 0) trace.push([r3(p.pos.x), r3(p.pos.y), r3(q.pos.x), r3(q.pos.y)]); }, NO_STOP);
      if (p.ball) pl.ball.transfer(p, q, 'steal', { force: true });
      sim.run(0.5, null, NO_STOP);
      L.activate(p, 'a1');
      sim.run(1, () => { if (f++ % 6 === 0) trace.push([r3(p.pos.x), r3(p.pos.y), o.holder()?.name ?? null]); }, NO_STOP);
      ev.off();
      const s = JSON.stringify({ trace, ev: ev.map((e) => [e.type, e.stage ?? null, e.why ?? null, r3(e.t)]) });
      let hsh = 2166136261; for (let i = 0; i < s.length; i++) { hsh ^= s.charCodeAt(i); hsh = Math.imul(hsh, 16777619) >>> 0; }
      return { hsh, n: trace.length, events: ev.length };
    });
    const a = await runOnce(), b = await runOnce();
    return { ok: a.hsh === b.hsh && a.n > 30 && a.events > 6, a, b };
  },
  // nothing outlives its owner: the smoke and its visibility entry, the clone's actors and status, the Zone's status;
  // the Style leaving takes all of it
  async noLeaks() {
    return team({ ball: true, at: { d: 26, s: 0 } }, async (o) => {
      const { sim, p, L, pl } = o;
      const V = L.visibility;
      const all = () => sim.world.athletes.flatMap((a) => o.jokerStatusesOf(a).map((id) => `${a.name}:${id}`));
      const out = {};
      o.awaken();
      const mr = L.activate(p, 'a1'); sim.run(0.4, null, NO_STOP);
      out.mirror = mr.ok || mr.reason; out.actors = pl.actors.of(p).length;
      L.meters.endAwaken(p, 'test'); sim.run(0.2, null, NO_STOP);
      L.abilities.resetAllCooldowns(p);
      const sr = L.activate(p, 'a1'); sim.run(0.3, null, NO_STOP);
      out.smoke = sr.ok || sr.reason; out.hidden = V.hidden().length;
      L.meters.add(p, 'zone', 1); const zr = L.activate(p, 'zone'); sim.run(0.2, null, NO_STOP);
      out.zr = zr.ok || zr.reason; out.mid = all().length;
      L.cleanupSource(p, 'leave'); L.unequip(p); sim.run(0.1, null, NO_STOP);
      out.leave = { statuses: all(), actors: pl.actors.list().length, hidden: V.hidden().length, runs: (p.anime?.runs || []).filter((r) => !r.done).length, R: pl.reserve.list().length };
      L.equip(p, 'joker'); sim.run(0.1, null, NO_STOP);
      pl.emit(EV.MATCH + 'results', { who: null }); sim.run(0.1, null, NO_STOP);
      out.end = { statuses: all(), R: pl.reserve.list().length };
      const ok = out.mirror === true && out.actors === 2 && out.smoke === true && out.hidden === 1 && out.zr === true && out.mid >= 2
        && out.leave.statuses.length === 0 && out.leave.actors === 0 && out.leave.hidden === 0 && out.leave.runs === 0 && out.leave.R === 0 && out.end.statuses.length === 0;
      return { ok, ...out };
    });
  },
};
