// BASKETBALL GOD on the play layer (request 11 §21; docs/anime/basketballgod.md): Reverse Dunk (four dribbles with
// steal i-frames, then a real dunk that scores; no block protection - it stays blockable; the arc refusal), Shammgod
// (the man in front ankle-broken, two charges; its dribble frames refuse a steal from the front and let one from
// BEHIND through), the Awakening without the ball, Dunk Over Heaven (centre court only; two points once, no block
// window left behind), God's 3 (the man in front ankle-broken, the Jeep prop, three for his team once through one score
// transaction; the front, arc and clear-back refusals), REAL BASKETBALL (range, speed, a dunk unblockable by ordinary
// blocks from its start to its end), a determinism hash, no leaks.
//   node tools/anime-test.mjs play-basketballgod
import { makeSim } from './harness.js';
import { EV, PROT } from '../play/contracts.js';
import { rimOf } from '../play/shoot.js';
import { DEV } from '../balance.js';
import { P } from '../parity/index.js';
import { getAbility } from '../core/ability.js';
import '../styles/basketballgod/index.js';
import { REVERSE, SHAMMGOD, AWAKEN, HEAVEN, GODS3, ZONE, STATUS, FORM } from '../styles/basketballgod/config.js';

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
async function court({ seed = 7, ball = true, at = { d: 18, s: 0 }, others = [] } = {}, fn) {
  const sim = await makeSim({ seed, mode: 'practice', play: true, you: { style: 'basketballgod', ball, brain: 'idle' } });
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
    return await fn(out);
  } finally { sim.dispose(); }
}
function leaks(o) {
  const { sim, p, L } = o, out = [];
  const mine = (s) => String(s || '').startsWith('basketballgod.');
  for (const a of sim.world.athletes) for (const s of a.anime?.statuses || []) if ((mine(s.source) || mine(s.id)) && s.cat !== 'ankle' && s.cat !== 'stun' && s.id !== STATUS.zone) out.push(`${a.name}:${s.id}`);
  const t = o.pl.now();
  for (const a of sim.world.athletes) for (const w of a.play?.prot || []) if ((mine(w.source) || String(w.act || '').includes('basketballgod.')) && t < w.t1 - 1e-9) out.push(`${a.name}:prot:${w.cat}:${w.source}`);
  if ((p.play?.runs || []).some((r) => !r.done && String(r.id).startsWith('ability:basketballgod.'))) out.push('slot');
  if (L.abilities.running(p).some((r) => r.ab.id.startsWith('basketballgod.') && !r.done)) out.push('run');
  if (p.noCatch) out.push('noCatch');
  if (o.pl.forms?.has?.(p, FORM.jeep)) out.push('jeep');
  return out;
}
const act = (o, slot, intent = {}) => o.L.activate(o.p, slot, intent);
const downOf = (q) => !!q.down || (q.anime?.statuses || []).some((s) => s.cat === 'ankle');
// a real 1v1 match (practice has no match to award a transaction)
async function inMatch(fn) {
  const sim = await makeSim({ seed: 7, mode: 'practice', play: true, you: { style: 'basketballgod', ball: false, brain: 'idle' } });
  const m = sim.play.match.start({ mode: '1v1', sim, brainFor: () => IDLE }); sim.match = m;
  try {
    sim.until(() => m.state === 'live', 5);
    const p = sim.you, L = sim.layer, E = L.engine, pl = sim.play, h = E.attackHoop(p), A = E.opponentsOf(p)[0];
    // awakened (no ball), then the ball back to him
    pl.ball.restart(A, { why: 'test' }); sim.run(0.05, null, NO_STOP);
    L.meters.add(p, 'awaken', 1); const aw = L.activate(p, 'awaken'); sim.run(AWAKEN.hold + 0.25, null, NO_STOP);
    pl.ball.restart(p, { why: 'test' }); sim.run(0.05, null, NO_STOP);
    return await fn({ sim, m, p, L, E, pl, h, A, aw });
  } finally { m?.stop(); sim.match = null; sim.dispose(); }
}

export const tests = {
  // ---------------------------------------------------------------- C: REVERSE DUNK
  async reverseDunkScores() {
    return court({ at: { d: 18, s: 0 }, others: [{ name: 'A', d: 30, s: 14 }] }, async (o) => {
      const { sim, p, pl, A, G } = o;
      const ev = listen(sim, ['basketballgod:reverse', EV.BALL_SCORE, 'play:dunk.impact']);
      const r = act(o, 'a1', {});
      sim.run(0.1, null, NO_STOP);
      // through the dribbles nobody can take it (steal i-frames)...
      const st = pl.steal.resolveAbility(A, p);
      let blockWin = 'no launch';
      const offL = sim.layer.bus.on('basketballgod:reverse', (e) => { if (e.stage === 'launch') blockWin = !!(pl.protect.has(p, PROT.BLOCK) || pl.protect.has(p, PROT.BLOCK_ABILITY)); });
      sim.run(3.5, null, NO_STOP);
      offL(); ev.off();
      const drib = ev.of('basketballgod:reverse', (e) => e.stage === 'dribble').map((e) => e.n);
      // ...and the dunk opens no block protection: it stays blockable
      const ok = r.ok && !st.ok && drib.join() === '1,2,3,4' && blockWin === false && ev.of(EV.BALL_SCORE).length === 1 && ev.of('play:dunk.impact').length === 1 && o.leaks().length === 0 && G.ok();
      return { ok, r: r.ok ? 'ok' : r.reason, steal: st.ok ? 'stolen' : st.reason, drib, blockWin, scores: ev.of(EV.BALL_SCORE).map((e) => e.pts), stages: ev.of('basketballgod:reverse').map((e) => e.stage), leaks: o.leaks() };
    });
  },
  async reverseDunkArc() {
    return court({ at: { d: 27, s: 0 } }, async (o) => {
      const r = act(o, 'a1', {});
      const st = o.L.abilities.stateOf(o.p, getAbility('basketballgod.reverseDunk'));
      return { ok: !r.ok && r.reason === REVERSE.arc && !(st.cd > 0) && !!o.p.ball, r: r.reason, cd: st.cd };
    });
  },
  // ---------------------------------------------------------------- V: SHAMMGOD
  async shammgodAnkles() {
    return court({ at: { d: 20, s: 0 }, others: [{ name: 'A', d: 15.5, s: 0 }] }, async (o) => {
      const { sim, p, A, G } = o;
      const ev = listen(sim, ['basketballgod:shammgod', EV.ANKLE]);
      const d0 = o.rimD(), r1 = act(o, 'a2', {});
      sim.run(SHAMMGOD.push[0] + SHAMMGOD.pull[0] + 0.05, null, NO_STOP);
      const fell = downOf(A);
      sim.run(SHAMMGOD.cut[0] + 0.3, null, NO_STOP);
      const moved = D2(p.pos, o.pos({ d: 20 })), closer = o.rimD() < d0;
      const r2 = act(o, 'a2', {}); sim.run(0.8, null, NO_STOP);
      const r3_ = act(o, 'a2', {});
      ev.off();
      const ok = r1.ok && fell && moved > 3 && closer && !!p.ball && r2.ok && !r3_.ok && o.leaks().length === 0 && G.ok();
      return { ok, r1: r1.ok ? 'ok' : r1.reason, fell, moved: r3(moved), closer, r2: r2.ok ? 'ok' : r2.reason, r3: r3_.ok ? 'ok' : r3_.reason, stages: ev.of('basketballgod:shammgod').map((e) => e.stage), leaks: o.leaks() };
    });
  },
  // the request's one weakness: the dribble frames cover the front and the sides, never the rear
  async shammgodRearSteal() {
    const run = (side) => court({ at: { d: 20, s: 0 }, others: [{ name: 'B', d: side === 'rear' ? 22.5 : 17.5, s: 0 }] }, async (o) => {
      const { sim, p, pl, B } = o;
      const r = act(o, 'a2', {});
      sim.run(0.06, null, NO_STOP);
      const st = pl.steal.resolveAbility(B, p);
      sim.run(0.5, null, NO_STOP);
      return { r: r.ok ? 'ok' : r.reason, steal: st.ok, why: st.reason ?? null, out: st.out ?? null, holder: pl.holder()?.name ?? null, stealerDown: downOf(B) };
    });
    const rear = await run('rear'), front = await run('front');
    const ok = rear.r === 'ok' && rear.steal && rear.holder === 'B' && front.r === 'ok' && !front.steal && front.holder !== 'B' && front.stealerDown;
    return { ok, rear, front };
  },
  // ---------------------------------------------------------------- the Awakening
  async awakenNoBall() {
    const withBall = await court({ at: { d: 20, s: 0 }, others: [{ name: 'A', d: 15, s: 0 }] }, async (o) => { o.L.meters.add(o.p, 'awaken', 1); return o.L.activate(o.p, 'awaken'); });
    const without = await court({ ball: false, at: { d: 20, s: 0 }, others: [{ name: 'A', d: 15, s: 0 }] }, async (o) => { o.pl.ball.restart(o.A, { why: 'test' }); o.sim.run(0.05, null, NO_STOP); const r = o.awaken(); return { ok: r.ok, active: !!o.p.anime.awaken.active, a1: o.slot('a1'), a2: o.slot('a2'), a3: o.slot('a3') }; });
    const ok = !withBall.ok && without.ok && without.active && without.a1 === 'basketballgod.dunkOverHeaven' && without.a2 === 'basketballgod.shammgod' && without.a3 === 'basketballgod.gods3';
    return { ok, withBall: withBall.reason, without };
  },
  // ---------------------------------------------------------------- awakened C: DUNK OVER HEAVEN
  async dunkOverHeaven() {
    const run = async (where) => inMatch(async ({ sim, m, p, L, E, pl, h, A, aw }) => {
      const a = rimOf(h), dh = E.defendHoop(p), d = dh ? rimOf(dh) : a;
      const full = D2(a, d) >= 10;
      const C = where === 'centre' ? (full ? { x: (a.x + d.x) / 2, y: (a.y + d.y) / 2 } : { x: a.x + h.dir * 32, y: a.y }) : { x: a.x + h.dir * 15, y: a.y };
      place(sim, p, C.x, C.y, Math.atan2(a.y - C.y, a.x - C.x)); place(sim, A, a.x + h.dir * 4, a.y + 2, Math.atan2(C.y - a.y, C.x - a.x));
      sim.run(0.05, null, NO_STOP);
      m.needClear = [false, false];
      const team = m.teamOf(p), s0 = [...m.score];
      const G = guard(sim);
      const ev = listen(sim, ['basketballgod:heaven', EV.BALL_SCORE]);
      const r = L.activate(p, 'a1', {});
      let flew = 0;
      const off = sim.layer.bus.on('basketballgod:heaven', () => {});
      for (let i = 0; i < 40; i++) { sim.run(0.1, null, NO_STOP); flew = Math.max(flew, p.z || 0); }
      off(); ev.off();
      return { aw: aw.ok, full, r: r.ok ? 'ok' : r.reason, team, gain: [m.score[0] - s0[0], m.score[1] - s0[1]], scores: ev.of(EV.BALL_SCORE).length, flew: r3(flew),
        uses: L.abilities.usesLeft(p, 'basketballgod.dunkOverHeaven'), block: !!pl.protect.has(p, PROT.BLOCK), leaks: leaks({ sim, p, L, pl }), guard: G.ok(), stages: ev.of('basketballgod:heaven').map((e) => e.stage) };
    });
    const a = await run('centre'), near = await run('near');
    const ok = a.aw && a.r === 'ok' && a.scores === 1 && a.gain[a.team] === 2 && a.gain[1 - a.team] === 0 && a.flew > 8 && a.uses === 0 && !a.block && a.leaks.length === 0 && a.guard
      && near.r === HEAVEN.centre && near.uses === 1;
    return { ok, a, near: near.r };
  },
  // ---------------------------------------------------------------- awakened B: GOD'S 3
  async gods3Three() {
    const run = async ({ front = true, d = 18, cleared = true } = {}) => inMatch(async ({ sim, m, p, L, E, pl, h, A, aw }) => {
      const a = rimOf(h);
      place(sim, p, a.x + h.dir * d, a.y, h.dir > 0 ? Math.PI : 0);
      if (front) place(sim, A, a.x + h.dir * (d - 4.5), a.y + 0.5, h.dir > 0 ? 0 : Math.PI); else place(sim, A, a.x + h.dir * (d + 6), a.y + 12, 0);
      p.facing = p.bodyFacing = Math.atan2(a.y - p.pos.y, a.x - p.pos.x);
      sim.run(0.05, null, NO_STOP);
      m.needClear = cleared ? [false, false] : [true, true];
      const team = m.teamOf(p), s0 = [...m.score];
      const G = guard(sim);
      const ev = listen(sim, ['basketballgod:gods3', 'score:award', 'form:start', 'form:end']);
      const r = L.activate(p, 'a3', {});
      sim.run(GODS3.drib + GODS3.jeep + 0.05, null, NO_STOP);
      const fell = downOf(A), jeepOn = !!pl.forms?.has?.(p, FORM.jeep);
      sim.run(3.5, null, NO_STOP);
      ev.off();
      return { aw: aw.ok, r: r.ok ? 'ok' : r.reason, team, fell, jeepOn, jeepEnded: ev.of('form:end', (e) => e.form?.id === FORM.jeep).length, gain: [m.score[0] - s0[0], m.score[1] - s0[1]],
        awards: ev.of('score:award').map((e) => [e.team, e.pts]), uses: L.abilities.usesLeft(p, 'basketballgod.gods3'), leaks: leaks({ sim, p, L, pl }), guard: G.ok(),
        stages: ev.of('basketballgod:gods3').map((e) => e.stage + (e.why ? '/' + e.why : '')) };
    });
    const a = await run(), none = await run({ front: false }), arc = await run({ d: 27 }), back = await run({ cleared: false });
    const ok = a.aw && a.r === 'ok' && a.fell && a.jeepOn && a.jeepEnded === 1 && a.awards.length === 1 && a.awards[0][0] === a.team && a.awards[0][1] === GODS3.pts
      && a.gain[a.team] === GODS3.pts && a.gain[1 - a.team] === 0 && a.uses === 0 && a.leaks.length === 0 && a.guard && a.stages.includes('bounce')
      && none.r === GODS3.front && none.uses === 1 && arc.r === GODS3.arc && arc.uses === 1 && back.r !== 'ok' && back.uses === 1;
    return { ok, a, none: none.r, arc: arc.r, back: back.r };
  },
  // ---------------------------------------------------------------- REAL BASKETBALL
  async realZone() {
    return court({ at: { d: 9, s: 0 }, others: [{ name: 'A', d: 25, s: 12 }] }, async (o) => {
      const { sim, p, L, pl } = o;
      const r0 = P('move.run', p), b0 = P('move.ballRun', p), m0 = P('shoot.range.max', p);
      L.meters.add(p, 'zone', 1);
      const z = L.activate(p, 'zone');
      sim.run(0.1, null, NO_STOP);
      const r1 = P('move.run', p), b1 = P('move.ballRun', p), m1 = P('shoot.range.max', p);
      const none0 = !!pl.protect.has(p, PROT.BLOCK);
      const f = pl.finish.begin(p, { kind: 'dunk' });
      sim.run(0.1, null, NO_STOP);
      // (q14-protect3, n37: every block refused but the documented counters - Majestic and Lock's Unbreakable)
      const during = !!pl.protect.has(p, PROT.BLOCK), abil = !!pl.protect.has(p, PROT.BLOCK_ABILITY);
      const D = o.A, q = (x) => pl.contest.preview('block', { defender: D, target: p, ...x }).out;
      const counters = { ordinary: q({ ability: false }), snatch: q({ ability: true, counter: 'giant.snatch' }), lock: q({ ability: true, counter: 'lock.unbreakable' }), majestic: q({ ability: true, counter: 'king.majestic' }), majesticJump: q({ ability: false, counter: 'king.majestic' }) };
      sim.run(2.5, null, NO_STOP);
      const after = !!pl.protect.has(p, PROT.BLOCK);
      const ok = z.ok && Math.abs(r1 - r0 * ZONE.speed) < 1e-6 && Math.abs(b1 - b0 * ZONE.speed) < 1e-6 && Math.abs(m1 - (m0 + ZONE.range)) < 1e-6
        && !none0 && (f.ok || f.buffered) && during && abil && !after
        && counters.ordinary === 'refused' && counters.snatch === 'refused' && counters.lock === 'open' && counters.majestic === 'open' && counters.majesticJump === 'open';
      return { ok, z: z.ok ? 'ok' : z.reason, run: [r0, r3(r1)], range: [m0, m1], dunk: f.ok ? 'ok' : f.reason, none0, during, abil, after, counters };
    });
  },
  // ---------------------------------------------------------------- determinism, leaks
  async determinismHash() {
    const once = async () => withDev(() => court({ seed: 11, at: { d: 20, s: -2 }, others: [{ name: 'A', d: 15.5, s: -2 }] }, async (o) => {
      const { sim, p, pl } = o;
      const ev = listen(sim, ['basketballgod:reverse', 'basketballgod:shammgod', EV.BALL_SCORE, EV.ANKLE]);
      act(o, 'a2', {}); sim.run(1.0, null, NO_STOP);
      if (!p.ball) pl.ball.restart(p, { why: 'test' });
      o.put(p, { d: 17, s: 0 }); sim.run(0.05, null, NO_STOP);
      act(o, 'a1', {}); sim.run(3.5, null, NO_STOP);
      ev.off();
      const log = ev.map((e) => `${e.type}:${e.stage || e.state || ''}:${e.n || ''}:${r3(e.t)}`);
      for (const a of sim.world.athletes) log.push(`${a.name}:${r3(a.pos.x)},${r3(a.pos.y)}`);
      let hsh = 2166136261;
      for (const ch of log.join('|')) { hsh ^= ch.charCodeAt(0); hsh = Math.imul(hsh, 16777619) >>> 0; }
      return { hsh, n: log.length };
    }));
    const a = await once(), b = await once();
    return { ok: a.hsh === b.hsh && a.n > 8, a, b };
  },
  async noLeaks() {
    return court({ at: { d: 18, s: 0 }, others: [{ name: 'A', d: 14, s: 0 }] }, async (o) => {
      const { sim, p, pl, L, A, G } = o;
      // knocked down mid-dribble, mid-Shammgod, mid-God's 3
      act(o, 'a1', {}); sim.run(0.3, null, NO_STOP);
      L.engine.knockdown(p, 1, null, { by: A, source: 'test' }); sim.run(2, null, NO_STOP);
      const a = o.leaks();
      if (!p.ball) pl.ball.restart(p, { why: 'test' });
      o.put(p, { d: 18, s: 0 }); o.put(A, { d: 14, s: 0 }); sim.run(1.6, null, NO_STOP);
      act(o, 'a2', {}); sim.run(0.15, null, NO_STOP);
      L.engine.knockdown(p, 1, null, { by: A, source: 'test' }); sim.run(2, null, NO_STOP);
      const b = o.leaks();
      pl.ball.restart(A, { why: 'test' }); sim.run(0.05, null, NO_STOP);
      o.awaken(); sim.run(AWAKEN.hold + 0.2, null, NO_STOP);
      pl.ball.restart(p, { why: 'test' }); o.put(p, { d: 18, s: 0 }); o.put(A, { d: 13.5, s: 0.5 }); sim.run(1.6, null, NO_STOP);
      const g = act(o, 'a3', {}); sim.run(GODS3.drib + GODS3.jeep + 0.05, null, NO_STOP);
      L.engine.knockdown(p, 1, null, { by: A, source: 'test', cause: 'cine' }); sim.run(3, null, NO_STOP);
      const c = o.leaks(), open = pl.score.list().length;
      L.meters.endAwaken(p, 'test'); sim.run(0.3, null, NO_STOP);
      const ok = a.length === 0 && b.length === 0 && c.length === 0 && open === 0 && !p.noCatch && !pl.ball.state().reserved && o.leaks().length === 0 && G.ok();
      return { ok, a, b, c, g: g.ok ? 'ok' : g.reason, open, guard: G.brief() };
    });
  },
};
