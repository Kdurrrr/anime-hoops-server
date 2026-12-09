// BASKETBALL UNC on the play layer (request 11 §16; docs/anime/basketballunc.md): Cane Effect off the ball (two slams;
// a seeded 50% drop, the same every run of a seed; out of reach at the second slam: nothing) and on the ball (the near
// enemy knocked down, Unc can't shoot just after), Unc Relay (the pass, the forced protected return, Unc has it back;
// solo: the drive and layup, refused far out), Wheelchair Dash (the chair prop, it slows, it stops at the holder),
// Unc Block (an enemy shot pulled down loose by the rim - nobody given it; refusals), Still Got It in Me (the car, the
// dunk counts three, once), OLDSCHOOL (a failed steal breaks the stealer's ankles; the caps), a determinism hash, no
// leaks.
//   node tools/anime-test.mjs play-basketballunc
import { makeSim } from './harness.js';
import { ACT, EV, PROT } from '../play/contracts.js';
import { SHOOT_EV, rimOf } from '../play/shoot.js';
import { DEV } from '../balance.js';
import { P } from '../parity/index.js';
import { getAbility } from '../core/ability.js';
import '../styles/basketballunc/index.js';
import { CANE, RELAY, WHEEL, AWAKEN, STILL, UBLOCK, OLDSCHOOL, FORM } from '../styles/basketballunc/config.js';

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
  const sim = await makeSim({ seed, mode: 'practice', play: true, you: { style: 'basketballunc', ball, brain: 'idle' } });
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
  for (const a of sim.world.athletes) for (const s of a.anime?.statuses || []) if ((String(s.source || '').startsWith('basketballunc.') || String(s.id).startsWith('basketballunc.')) && s.cat !== 'ankle' && s.cat !== 'stun') out.push(`${a.name}:${s.id}`);
  for (const a of sim.world.athletes) for (const w of a.play?.prot || []) if (String(w.source || '').startsWith('basketballunc.') || String(w.act || '').includes('basketballunc.')) out.push(`${a.name}:prot:${w.cat}`);
  if ((p.play?.runs || []).some((r) => !r.done && String(r.id).startsWith('ability:basketballunc.'))) out.push('slot');
  if (L.abilities.running(p).some((r) => r.ab.id.startsWith('basketballunc.') && !r.done)) out.push('run');
  if (p.noCatch) out.push('noCatch');
  return out;
}
const act = (o, slot, intent = {}) => o.L.activate(o.p, slot, intent);
const meter = (o) => r3(o.p.anime.meter.awaken);

const forms = (o, who = o.p) => (o.pl.forms?.of(who) || []).map((f) => f.id);
// the drop is a seeded coin: run the off-ball cane on one seed (A holds the ball 6 ft away)
const caneOff = (seed) => court({ seed, ball: false, at: { d: 20, s: 0 }, others: [{ name: 'A', d: 14, s: 0 }] }, async (o) => {
  const { sim, p, pl, A } = o;
  pl.ball.restart(A, { why: 'test' }); o.put(A, { d: 14, s: 0 }); sim.run(0.05, null, NO_STOP);
  const ev = listen(sim, ['basketballunc:cane']);
  const r = act(o, 'a1', {});
  const prop = forms(o).includes(FORM.cane);
  sim.run(CANE.tap1 + CANE.tap2 + CANE.tail + 0.4, null, NO_STOP);
  ev.off();
  const st = ev.of('basketballunc:cane').map((e) => e.stage);
  return { seed, r: r.ok ? 'ok' : r.reason, drop: st.includes('drop'), held: st.includes('held'), aHas: !!A.ball, prop, propAfter: forms(o).includes(FORM.cane), leaks: o.leaks(), guard: o.G.ok() };
});

export const tests = {
  // ---------------------------------------------------------------- Cane Effect
  async caneDropSeeded() {
    const runs = [];
    for (const seed of [1, 2, 3, 4, 5, 6, 7, 8]) runs.push(await caneOff(seed));
    const again = await caneOff(runs[0].seed);
    const drops = runs.filter((x) => x.drop).length;
    const ok = runs.every((x) => x.r === 'ok' && (x.drop !== x.held) && x.drop === !x.aHas && x.prop && !x.propAfter && x.leaks.length === 0 && x.guard)
      && drops > 0 && drops < runs.length && again.drop === runs[0].drop;
    return { ok, drops, of: runs.length, again: again.drop, runs: runs.map((x) => `${x.seed}:${x.drop ? 'drop' : 'held'}:${x.r}`) };
  },
  async caneOutOfReach() {
    return court({ ball: false, at: { d: 20, s: 0 }, others: [{ name: 'A', d: 14, s: 0 }] }, async (o) => {
      const { sim, pl, A } = o;
      pl.ball.restart(A, { why: 'test' }); o.put(A, { d: 14, s: 0 }); sim.run(0.05, null, NO_STOP);
      const ev = listen(sim, ['basketballunc:cane']);
      const r = act(o, 'a1', {});
      sim.run(CANE.tap1 * 0.5, null, NO_STOP);
      o.put(A, { d: 14, s: 16 });                            // he dribbles out of reach before the second slam
      sim.run(CANE.tap1 + CANE.tap2 + 0.3, null, NO_STOP);
      ev.off();
      const far = await court({ ball: false, at: { d: 20, s: 0 }, others: [{ name: 'A', d: 4, s: 10 }] }, async (q) => { q.pl.ball.restart(q.A, { why: 'test' }); q.sim.run(0.05, null, NO_STOP); return act(q, 'a1', {}); });
      const ok = r.ok && ev.of('basketballunc:cane', (e) => e.stage === 'whiff').length === 1 && !!A.ball && far.ok;   // (request 14: off the ball nobody near starts the slams and whiffs)
      return { ok, r: r.ok, stages: ev.map((e) => e.stage), far: far.reason };
    });
  },
  async caneKnockdown() {
    return court({ at: { d: 22, s: 0 }, others: [{ name: 'A', d: 17, s: 0 }] }, async (o) => {
      const { sim, p, L, A, pl } = o;
      const ev = listen(sim, ['basketballunc:cane']);
      const r = act(o, 'a1', {});
      sim.run(CANE.tap1 + CANE.tap2 + 0.05, null, NO_STOP);
      const down = !!A.down, noShoot = L.status.hasFlag ? L.status.hasFlag(p, 'noShoot') : (p.anime.statuses || []).some((s) => s.flags?.noShoot);
      const shot = pl.input.press(p, ACT.SHOOT, {});
      sim.run(CANE.noShoot + 0.3, null, NO_STOP);
      const later = !(p.anime.statuses || []).some((s) => s.flags?.noShoot);
      ev.off();
      const alone = await court({ at: { d: 22, s: 0 }, others: [{ name: 'A', d: 40, s: 14 }] }, async (q) => act(q, 'a1', {}));
      const ok = r.ok && down && noShoot && !(shot?.ok) && later && !!p.ball && ev.of('basketballunc:cane', (e) => e.stage === 'hit' && e.victim === A).length === 1 && !alone.ok && alone.reason === CANE.onNear;
      return { ok, r: r.ok, down, noShoot, shot: shot?.ok ? 'ok' : shot?.reason, later, alone: alone.reason };
    });
  },
  // q14-protect4: on the ball the strike's windup (tap1 + tap2, locked, the ball in his hands, an enemy within 8 ft by
  // its own rule) has ordinary-steal i-frames - the campaign saw the crowding defender take it 0.08 s / 0.38 s in. A
  // real steal pressed into it is refused, the strike floors him; an ability steal (a special counter) still meets it
  // and the windows are gone after the windup
  async caneStrikeWindupProtected() {
    return court({ at: { d: 22, s: 0 }, others: [{ name: 'A', d: 17.5, s: 0 }] }, async (o) => {
      const { sim, p, A, pl, G } = o;
      const ev = listen(sim, [EV.STEAL]);
      const r = act(o, 'a1', {});
      sim.run(0.05, null, NO_STOP);
      const pre = { ord: pl.contest.preview('steal', { defender: A, target: p, ability: false }).out, abl: pl.contest.preview('steal', { defender: A, target: p, ability: true }).out };
      const press = pl.input.press(A, ACT.STEAL, { dir: Math.atan2(p.pos.y - A.pos.y, p.pos.x - A.pos.x) });
      sim.run(CANE.tap1 + CANE.tap2 + 0.05, null, NO_STOP);
      const steals = ev.of(EV.STEAL, (e) => e.who === A).map((e) => e.result + (e.why ? `:${e.why}` : ''));
      sim.run(CANE.tail + 0.1, null, NO_STOP);
      ev.off();
      const after = pl.contest.preview('steal', { defender: A, target: p, ability: false }).out;
      const ok = r.ok && !!press?.ok && pre.ord === 'refused' && pre.abl === 'open' && steals.length >= 1 && steals.every((s) => s.startsWith('refused'))
        && !!p.ball && !!A.down && after === 'open' && pl.protect.list(p).length === 0 && G.ok();
      return { ok, r: r.ok, press: press?.ok ? 'ok' : press?.reason, pre, steals, holder: o.holder(), down: !!A.down, after };
    });
  },
  // ---------------------------------------------------------------- Unc Relay
  async relayGiveAndGo() {
    return court({ at: { d: 24, s: 0 }, others: [{ name: 'M', d: 14, s: 10, team: 0 }, { name: 'A', d: 30, s: -12 }] }, async (o) => {
      const { sim, p, pl, M, A, G } = o;
      const ev = listen(sim, ['basketballunc:relay', EV.PASS_CATCH]);
      let prot = null;
      const offR = sim.layer.bus.on('basketballunc:relay', (e) => { if (e.stage === 'return') prot = [...(pl.ball.flight()?.protect || [])]; });
      const r = act(o, 'a2', {});
      sim.run(2.2, null, NO_STOP);
      ev.off(); offR();
      const st = ev.of('basketballunc:relay').map((e) => e.stage);
      const ok = r.ok && ['pass', 'catch', 'return', 'back'].every((s) => st.includes(s)) && !!p.ball && !M.ball && !A.ball
        && !!prot && prot.includes(PROT.INTERCEPT) && prot.includes(PROT.INTERCEPT_ABILITY) && pl.reserve.list().length === 0 && o.leaks().length === 0 && G.ok();
      return { ok, r: r.ok ? 'ok' : r.reason, stages: st, prot, holder: o.holder(), leaks: o.leaks(), guard: G.brief() };
    });
  },
  async relaySoloLayup() {
    return court({ at: { d: 16, s: 2 }, others: [{ name: 'A', d: 40, s: 18 }] }, async (o) => {
      const { sim, p, G } = o;
      const ev = listen(sim, ['basketballunc:relay', 'play:finish.rim', SHOOT_EV.RELEASE, EV.BALL_SCORE]);
      const r = act(o, 'a2', {});
      sim.run(0.15, null, NO_STOP);
      const closer = o.rimD() < 16;
      sim.run(3, null, NO_STOP);
      ev.off();
      const st = ev.of('basketballunc:relay').map((e) => e.stage);
      const far = await court({ at: { d: RELAY.soloRange + 4, s: 0 }, others: [{ name: 'A', d: 40, s: 18 }] }, async (q) => act(q, 'a2', {}));
      const ok = r.ok && st.includes('solo') && st.includes('layup') && ev.of('basketballunc:relay', (e) => e.stage === 'layup')[0]?.ok && closer && !far.ok && far.reason === RELAY.soloFar && o.leaks().length === 0 && G.ok();
      return { ok, r: r.ok ? 'ok' : r.reason, stages: st, closer, far: far.reason, scored: ev.of(EV.BALL_SCORE).length, leaks: o.leaks(), guard: G.brief(), lay: ev.of('basketballunc:relay', (e) => e.stage === 'layup')[0]?.ok };
    });
  },
  // ---------------------------------------------------------------- Wheelchair Dash
  async wheelchairRolls() {
    return court({ ball: false, at: { d: 30, s: 0 }, others: [{ name: 'A', d: 8, s: 6 }] }, async (o) => {
      const { sim, p, pl, A, G } = o;
      pl.ball.restart(A, { why: 'test' }); o.put(A, { d: 8, s: 6 }); sim.run(0.05, null, NO_STOP);
      const d0 = D2(p.pos, A.pos);
      const ev = listen(sim, ['basketballunc:wheel']);
      const r = act(o, 'a2', {});
      sim.run(0.15, null, NO_STOP);
      const chair = forms(o).includes(FORM.chair), v1 = Math.hypot(p.vel.x, p.vel.y);
      sim.run(0.5, null, NO_STOP);
      const v2 = Math.hypot(p.vel.x, p.vel.y);
      sim.run(WHEEL.dur, null, NO_STOP);
      ev.off();
      const stop = ev.of('basketballunc:wheel', (e) => e.stage === 'stop')[0];
      const ok = r.ok && chair && v1 > v2 && v2 > WHEEL.vMin * 0.8 && stop && stop.why === 'holder' && D2(p.pos, A.pos) < d0 / 2 && !forms(o).includes(FORM.chair) && o.leaks().length === 0 && G.ok();
      return { ok, r: r.ok ? 'ok' : r.reason, chair, v1: r3(v1), v2: r3(v2), stop: stop?.why, ft: stop?.ft, d0: r3(d0), d1: r3(D2(p.pos, A.pos)) };
    });
  },
  // ---------------------------------------------------------------- Unc Block
  async uncBlockPullsShot() {
    return court({ at: { d: 22, s: 0 }, others: [{ name: 'A', d: 60, s: 0 }] }, async (o) => {
      const { sim, p, pl, L, E, A, G } = o;
      o.awaken(); sim.run(AWAKEN.hold + 0.2, null, NO_STOP);
      pl.ball.restart(A, { why: 'test' }); sim.run(0.05, null, NO_STOP);
      const hd = E.attackHoop(A), c = rimOf(hd), at = (d, s = 0) => ({ x: hd.x + hd.dir * d, y: hd.y + s });
      const a0 = at(15, 2), u0 = at(7, -3);
      E.blink(A, a0.x, a0.y, { anywhere: true, stop: true, face: Math.atan2(c.y - a0.y, c.x - a0.x) });
      E.blink(p, u0.x, u0.y, { anywhere: true, stop: true, face: 0 });
      sim.run(0.1, null, NO_STOP);
      const early = act(o, 'a1', {});                      // no shot yet: refused
      const ev = listen(sim, ['basketballunc:block', EV.BALL_SCORE, EV.LOOSE]);
      pl.shoot.begin(A, { aim: Math.atan2(c.y - A.pos.y, c.x - A.pos.x) });
      let t = 0; while (pl.ball.state().state !== 'shotFlight' && t < 2.5) { sim.run(0.02, null, NO_STOP); t += 0.02; }
      sim.run(0.12, null, NO_STOP);
      const r = act(o, 'a1', {});
      sim.run(UBLOCK.swing + UBLOCK.dropT + 0.25, null, NO_STOP);
      const b = pl.ball.state().ball, near = b ? Math.hypot(b.x - c.x, b.y - c.y) : null;
      sim.run(1.2, null, NO_STOP);
      ev.off();
      const ok = !early.ok && early.reason === UBLOCK.notAir && r.ok && ev.of('basketballunc:block', (e) => e.stage === 'hit').length === 1 && ev.of(EV.BALL_SCORE).length === 0
        && near != null && near < UBLOCK.dropOut + 4 && L.abilities.usesLeft(p, 'basketballunc.uncBlock') === 0 && G.ok();
      return { ok, early: early.reason, r: r.ok ? 'ok' : r.reason, t: r3(t), near: r3(near), scored: ev.of(EV.BALL_SCORE).length, holder: o.holder(), dU: r3(D2(p.pos, c)), dA: r3(D2(A.pos, c)), hd: [r3(hd.x), r3(hd.y), hd.dir], c: [r3(c.x), r3(c.y)], u: [r3(p.pos.x), r3(p.pos.y)] };
    });
  },
  // ---------------------------------------------------------------- Still Got It in Me
  async stillGotItThree() {
    const runs = [];
    for (const seed of [1, 2, 3]) {
      runs.push(await court({ seed, at: { d: 22, s: 2 }, others: [{ name: 'A', d: 17, s: 2 }] }, async (o) => {
        const { sim, p, L, G } = o;
        o.awaken(); sim.run(AWAKEN.hold + 0.2, null, NO_STOP);
        o.put(p, { d: 22, s: 2 }); o.put(o.A, { d: 17, s: 2 }); sim.run(0.05, null, NO_STOP);
        const ev = listen(sim, ['basketballunc:still', EV.BALL_SCORE]);
        let car = false;
        const off = sim.layer.bus.on('basketballunc:still', (e) => { if (e.stage === 'car') car = (o.pl.forms.of(p) || []).some((f) => f.id === FORM.car); });
        const r = act(o, 'a3', {});
        sim.run(5, null, NO_STOP);
        ev.off(); off();
        const sc = ev.of(EV.BALL_SCORE);
        const good = r.ok && car && sc.length === 1 && sc[0].pts === STILL.pts && L.abilities.usesLeft(p, 'basketballunc.stillGotIt') === 0 && !forms(o).includes(FORM.car) && o.leaks().length === 0 && G.ok();
        return { seed, good, r: r.ok ? 'ok' : r.reason, car, pts: sc.map((e) => e.pts), stages: ev.of('basketballunc:still').map((e) => e.stage), leaks: o.leaks(), guard: G.brief() };
      }));
    }
    const nobody = await court({ at: { d: 22, s: 0 }, others: [{ name: 'A', d: 40, s: 18 }] }, async (o) => { o.awaken(); o.sim.run(AWAKEN.hold + 0.2, null, NO_STOP); o.put(o.p, { d: 22, s: 0 }); return act(o, 'a3', {}); });
    const far = await court({ at: { d: STILL.maxD + 4, s: 0 }, others: [{ name: 'A', d: STILL.maxD, s: 0 }] }, async (o) => { o.awaken(); o.sim.run(AWAKEN.hold + 0.2, null, NO_STOP); o.put(o.p, { d: STILL.maxD + 4, s: 0 }); return act(o, 'a3', {}); });
    return { ok: runs.every((x) => x.good) && !nobody.ok && nobody.reason === STILL.front && !far.ok && far.reason === STILL.far, runs, nobody: nobody.reason, far: far.reason };
  },
  // the Awakening needs the ball
  async awakenNeedsBall() {
    return court({ ball: false, at: { d: 22, s: 0 }, others: [{ name: 'A', d: 17, s: 0 }] }, async (o) => {
      const { sim, p, L, pl, A } = o;
      pl.ball.restart(A, { why: 'test' }); sim.run(0.05, null, NO_STOP);
      L.meters.add(p, 'awaken', 1);
      const r = L.activate(p, 'awaken');
      return { ok: !r.ok && !p.anime.awaken.active, r: r.reason };
    });
  },
  // ---------------------------------------------------------------- OLDSCHOOL
  async oldschoolAnkles() {
    return court({ at: { d: 22, s: 0 }, others: [{ name: 'A', d: 19.5, s: 0 }] }, async (o) => {
      const { sim, p, pl, L, A } = o;
      const c0 = P('dribble.charges', p), rng0 = P('shoot.range.max', p);
      L.meters.add(p, 'zone', 1);
      const z = L.activate(p, 'zone');
      sim.run(0.1, null, NO_STOP);
      const c1 = P('dribble.charges', p), rng1 = P('shoot.range.max', p), run = P('move.ballRun', p);
      // a steal that fails on him: his dribble protected for the attempt (a refused steal), then the stealer's ankles
      pl.protect.open(p, PROT.STEAL, { dur: 0.6, kind: 'dribble', source: 'test.guard' });
      const ev = listen(sim, ['basketballunc:zone', EV.ANKLE, EV.STEAL]);
      pl.input.press(A, ACT.STEAL, {});
      sim.run(1.2, null, NO_STOP);
      ev.off();
      const ank = ev.of(EV.ANKLE, (e) => e.who === A && e.state === 'down');
      const ok = z.ok && c1 === c0 + OLDSCHOOL.charges && rng1 === rng0 + OLDSCHOOL.range && ank.length === 1 && !!p.ball;
      return { ok, z: z.ok ? 'ok' : z.reason, c: [c0, c1], range: [rng0, rng1], run, steals: ev.of(EV.STEAL).map((e) => e.result), ankle: ank.length, stages: ev.of('basketballunc:zone').map((e) => e.stage) };
    });
  },
  // ---------------------------------------------------------------- determinism, leaks
  async determinismHash() {
    const once = async () => withDev(() => court({ seed: 11, at: { d: 22, s: -2 }, others: [{ name: 'A', d: 17, s: -2 }] }, async (o) => {
      const { sim, p, pl } = o;
      const ev = listen(sim, ['basketballunc:cane', 'basketballunc:relay', 'basketballunc:wheel', 'basketballunc:still', EV.BALL_SCORE, EV.ANKLE, SHOOT_EV.RELEASE]);
      act(o, 'a1', {}); sim.run(1.2, null, NO_STOP);
      act(o, 'a2', {}); sim.run(3, null, NO_STOP);
      if (p.ball) pl.ball.restart(o.A, { why: 'test' });
      o.put(p, { d: 30, s: 0 }); o.put(o.A, { d: 10, s: 4 }); sim.run(0.05, null, NO_STOP);
      act(o, 'a2', {}); sim.run(3, null, NO_STOP);
      pl.ball.restart(p, { why: 'test' });
      o.put(p, { d: 22, s: 2 }); o.put(o.A, { d: 17, s: 2 }); sim.run(0.05, null, NO_STOP);
      o.awaken(); sim.run(AWAKEN.hold + 0.2, null, NO_STOP);
      o.put(p, { d: 22, s: 2 }); o.put(o.A, { d: 17, s: 2 }); sim.run(0.05, null, NO_STOP);
      act(o, 'a3', {}); sim.run(4.5, null, NO_STOP);
      ev.off();
      const log = ev.map((e) => `${e.type}:${e.stage || ''}:${r3(e.t)}`);
      for (const a of sim.world.athletes) log.push(`${a.name}:${r3(a.pos.x)},${r3(a.pos.y)}`);
      let hsh = 2166136261;
      for (const ch of log.join('|')) { hsh ^= ch.charCodeAt(0); hsh = Math.imul(hsh, 16777619) >>> 0; }
      return { hsh, n: log.length };
    }));
    const a = await once(), b = await once();
    return { ok: a.hsh === b.hsh && a.n > 12, a, b };
  },
  async noLeaks() {
    return court({ at: { d: 22, s: 0 }, others: [{ name: 'A', d: 17, s: 0 }] }, async (o) => {
      const { sim, p, pl, L, G } = o;
      act(o, 'a1', {}); sim.run(0.1, null, NO_STOP);
      L.engine.knockdown(p, 1, null, { by: o.A, source: 'test' }); sim.run(2.5, null, NO_STOP);
      const a = o.leaks(), fa = forms(o);
      if (p.ball) pl.ball.restart(o.A, { why: 'test' });
      o.put(p, { d: 30, s: 0 }); sim.run(0.05, null, NO_STOP);
      act(o, 'a2', {}); sim.run(0.3, null, NO_STOP);
      L.engine.knockdown(p, 1, null, { by: o.A, source: 'test' }); sim.run(3, null, NO_STOP);
      const b = o.leaks(), fb = forms(o);
      pl.ball.restart(p, { why: 'test' });
      o.put(p, { d: 22, s: 2 }); o.put(o.A, { d: 17, s: 2 }); sim.run(0.05, null, NO_STOP);
      o.awaken(); sim.run(AWAKEN.hold + 0.2, null, NO_STOP);
      o.put(p, { d: 22, s: 2 }); o.put(o.A, { d: 17, s: 2 }); sim.run(0.05, null, NO_STOP);
      act(o, 'a3', {}); sim.run(0.5, null, NO_STOP);
      L.engine.knockdown(p, 1, null, { by: o.A, source: 'test', cause: 'cine' }); sim.run(3, null, NO_STOP);
      const c = o.leaks(), fc = forms(o), open = pl.score.list().length;
      L.meters.endAwaken(p, 'test'); sim.run(0.3, null, NO_STOP);
      const ok = a.length === 0 && b.length === 0 && c.length === 0 && !fa.length && !fb.length && !fc.length && open === 0 && o.leaks().length === 0 && G.ok();
      return { ok, a, b, c, forms: [fa, fb, fc], open, guard: G.brief() };
    });
  },
};
