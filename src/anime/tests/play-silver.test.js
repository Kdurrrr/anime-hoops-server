// SILVER on the play layer (request 11 §17, the July 2026 rework; docs/anime/silver.md): Skyhand (a shot blocked and
// swatted to the far end, locked for everyone until it is inside the far 3-point line, then free; a miss spends the
// cooldown; Juggernaut in the slot after a block), Silver Push (the pin, the C / V conversion, its end), Push Fade and
// Dribble Push (the defender moved, the fade released / the burst past him), Dirty Shove (the holder stunned and the
// ball loose; a protected dribble takes it with no ankle break), Titan Smash (inside the free-throw line only, the
// dunk, the stun at the slam, ordinary-block proof), the Awakening without the ball, Earthshake (a blocked shot kept),
// Monster Ascend (a real higher jump, three from deep), the Posterizer (the defender thrown, three), MONSTER (the
// shared reach), a determinism hash, no leaks.
//   node tools/anime-test.mjs play-silver
import { makeSim } from './harness.js';
import { ACT, EV, PROT } from '../play/contracts.js';
import { SHOOT_EV, rimOf } from '../play/shoot.js';
import { DEV } from '../balance.js';
import { P } from '../parity/index.js';
import { getAbility } from '../core/ability.js';
import { where as courtWhere } from '../../team/court.js';
import '../styles/silver/index.js';
import { SKY, JUG, PUSH, FADE, DPUSH, SHOVE, TITAN, AWAKEN, EARTH, ASCEND, POSTER, MONSTER, STATUS } from '../styles/silver/config.js';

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
async function court({ seed = 7, ball = true, at = { d: 20, s: 0 }, others = [] } = {}, fn) {
  const sim = await makeSim({ seed, mode: 'practice', play: true, you: { style: 'silver', ball, brain: 'idle' } });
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
  const { sim, p, L, pl } = o, out = [];
  for (const a of sim.world.athletes) for (const s of a.anime?.statuses || []) if ((String(s.source || '').startsWith('silver.') || String(s.id).startsWith('silver.')) && s.cat !== 'ankle' && s.cat !== 'stun') out.push(`${a.name}:${s.id}`);
  for (const a of sim.world.athletes) for (const w of a.play?.prot || []) if (String(w.source || '').startsWith('silver.') || String(w.act || '').includes('silver.')) out.push(`${a.name}:prot:${w.cat}`);
  if ((p.play?.runs || []).some((r) => !r.done && String(r.id).startsWith('ability:silver.'))) out.push('slot');
  if (L.abilities.running(p).some((r) => r.ab.id.startsWith('silver.') && !r.done)) out.push('run');
  if (p.noCatch) out.push('noCatch');
  return out;
}
const act = (o, slot, intent = {}) => o.L.activate(o.p, slot, intent);
const meter = (o) => r3(o.p.anime.meter.awaken);


const statusOf = (q, id) => (q.anime?.statuses || []).find((s) => s.id === id) || null;
const maxZ = (sim, p, T) => { let z = 0; const step = 0.02; for (let t = 0; t < T; t += step) { sim.run(step, null, NO_STOP); z = Math.max(z, p.z || 0); } return z; };
// A shoots from d 15 at the rim; Silver stands between (d 11) without the ball
async function shotAt(o, { you = 11, them = 15 } = {}) {
  const { sim, p, pl, A } = o;
  if (p.ball) pl.ball.restart(A, { why: 'test' });
  pl.ball.restart(A, { why: 'test' });
  o.put(A, { d: them, s: 0 }); o.put(p, { d: you, s: 0 });
  sim.run(0.3, null, NO_STOP);
  const c = rimOf(o.h);
  pl.shoot.begin(A, { aim: Math.atan2(c.y - A.pos.y, c.x - A.pos.x), hold: false });
  sim.run(0.05, null, NO_STOP);
}

export const tests = {
  // ---------------------------------------------------------------- Skyhand
  async skyhandSwatLock() {
    return court({ ball: false, at: { d: 11, s: 0 }, others: [{ name: 'A', d: 15, s: 0 }] }, async (o) => {
      const { sim, p, pl, E, A, G } = o;
      await shotAt(o);
      const ev = listen(sim, ['silver:skyhand', EV.BLOCK]);
      let during = null;
      const off = sim.layer.bus.on('silver:skyhand', (e) => { if (e.stage === 'swat') sim.hooks.frame.push(() => { if (!during && statusOf(p, STATUS.lock)) { const R = pl.ball.state().reserved; during = { reserved: R?.who === p, noCatch: !!p.noCatch, held: !!pl.holder() }; } }); });
      const r = act(o, 'a1', {});
      sim.run(SKY.load + SKY.air + SKY.land + 0.1, null, NO_STOP);
      const slot = o.slot('a1');
      sim.run(SKY.lockMax, null, NO_STOP);
      ev.off(); off();
      const free = ev.of('silver:skyhand', (e) => e.stage === 'free')[0];
      const far = E.defendHoop(A), b = pl.ball.state().ball;
      const inside = !!free && !courtWhere(far, free.at.x, free.at.y).three;
      const ok = r.ok && ev.of(EV.BLOCK, (e) => e.who === p && e.source === 'silver.skyhand').length === 1 && ev.of('silver:skyhand', (e) => e.stage === 'swat').length === 1
        && !!during && during.reserved && during.noCatch && !during.held && free?.why === 'region' && inside && !p.noCatch && !pl.ball.state().reserved
        && slot === 'silver.juggernaut' && !statusOf(p, STATUS.lock) && G.ok();
      return { ok, r: r.ok ? 'ok' : r.reason, during, free: free?.why, inside, slot, stages: ev.of('silver:skyhand').map((e) => e.stage), ball: b ? [r3(b.x), r3(b.y)] : null, guard: G.brief() };
    });
  },
  async skyhandMissSpends() {
    return court({ ball: false, at: { d: 11, s: 0 }, others: [{ name: 'A', d: 40, s: 10 }] }, async (o) => {
      const { sim, p, pl, L, A } = o;
      pl.ball.restart(A, { why: 'test' }); sim.run(0.05, null, NO_STOP);
      const r = act(o, 'a1', {});
      const z = maxZ(sim, p, SKY.load + SKY.air + SKY.land + 0.2);
      const cd = L.abilities.stateOf(p, getAbility('silver.skyhand')).cd;
      const ok = r.ok && z > SKY.apex * 0.8 && cd > SKY.cooldown - 5 && o.slot('a1') === 'silver.skyhand' && o.leaks().length === 0;
      return { ok, r: r.ok ? 'ok' : r.reason, apex: r3(z), cd: r3(cd), slot: o.slot('a1') };
    });
  },
  async juggernautSprint() {
    return court({ ball: false, at: { d: 11, s: 0 }, others: [{ name: 'A', d: 15, s: 0 }] }, async (o) => {
      const { sim, p, G } = o;
      await shotAt(o);
      act(o, 'a1', {});
      sim.run(SKY.load + SKY.air + SKY.land + 0.1, null, NO_STOP);
      const slot = o.slot('a1'), from = { x: p.pos.x, y: p.pos.y };
      const ev = listen(sim, ['silver:jug']);
      const r = act(o, 'a1', {});
      const z = maxZ(sim, p, JUG.dur + JUG.hop + 0.3);
      ev.off();
      const moved = D2(from, p.pos);
      const ok = slot === 'silver.juggernaut' && r.ok && moved > JUG.dist * 0.6 && z > 0.3 && ev.of('silver:jug', (e) => e.stage === 'hop').length === 1 && o.slot('a1') === 'silver.skyhand' && G.ok();
      return { ok, slot, r: r.ok ? 'ok' : r.reason, moved: r3(moved), hop: r3(z), after: o.slot('a1'), stages: ev.map((e) => e.stage) };
    });
  },
  // ---------------------------------------------------------------- Silver Push and its follow-ups
  async silverPushPins() {
    return court({ at: { d: 20, s: 0 }, others: [{ name: 'A', d: 15, s: 0 }] }, async (o) => {
      const { sim, p, L, A } = o;
      const r = act(o, 'a1', {});
      sim.run(PUSH.grip + 0.05, null, NO_STOP);
      const pinned = L.status.noControl(A), s1 = o.slot('a1'), s2 = o.slot('a2');
      sim.run(PUSH.pin + 0.2, null, NO_STOP);
      const free = !L.status.noControl(A), b1 = o.slot('a1'), b2 = o.slot('a2');
      const alone = await court({ at: { d: 20, s: 0 }, others: [{ name: 'A', d: 40, s: 14 }] }, async (q) => act(q, 'a1', {}));
      const ok = r.ok && pinned && s1 === 'silver.pushFade' && s2 === 'silver.dribblePush' && free && b1 === 'silver.silverPush' && b2 === 'silver.titanSmash' && !!p.ball && !alone.ok && alone.reason === PUSH.near && o.leaks().length === 0;
      return { ok, r: r.ok ? 'ok' : r.reason, pinned, slots: [s1, s2], free, back: [b1, b2], alone: alone.reason };
    });
  },
  async pushFadeShoots() {
    return court({ at: { d: 23, s: 0 }, others: [{ name: 'A', d: 18.5, s: 0 }] }, async (o) => {
      const { sim, p, A, G } = o;
      act(o, 'a1', {}); sim.run(PUSH.grip + PUSH.tail + 0.05, null, NO_STOP);
      const a0 = { x: A.pos.x, y: A.pos.y }, d0 = o.rimD();
      const ev = listen(sim, ['silver:fade', SHOOT_EV.RELEASE]);
      const r = act(o, 'a1', {});
      sim.run(FADE.shove + FADE.back + 0.05, null, NO_STOP);
      const pushed = D2(a0, A.pos), back = o.rimD() - d0;
      sim.run(2.6, null, NO_STOP);
      ev.off();
      const ok = r.ok && pushed > 2.5 && back > 2 && ev.of(SHOOT_EV.RELEASE, (e) => e.who === p).length === 1 && o.slot('a1') !== 'silver.pushFade' && o.slot('a2') !== 'silver.dribblePush' && o.leaks().length === 0 && G.ok();
      const near = await court({ at: { d: 12, s: 0 }, others: [{ name: 'A', d: 7.5, s: 0 }] }, async (q) => { act(q, 'a1', {}); q.sim.run(PUSH.grip + PUSH.tail + 0.05, null, NO_STOP); return act(q, 'a1', {}); });
      return { ok: ok && !near.ok && near.reason === FADE.notNear, r: r.ok ? 'ok' : r.reason, pushed: r3(pushed), back: r3(back), rel: ev.of(SHOOT_EV.RELEASE, (e) => e.who === p).length, slots: [o.slot('a1'), o.slot('a2')], leaks: o.leaks(), guard: G.brief(), stages: ev.of('silver:fade').map((e) => e.stage), near: near.reason };
    });
  },
  async dribblePushBursts() {
    return court({ at: { d: 24, s: 0 }, others: [{ name: 'A', d: 19.5, s: 0 }] }, async (o) => {
      const { sim, p, A, G } = o;
      act(o, 'a1', {}); sim.run(PUSH.grip + PUSH.tail + 0.05, null, NO_STOP);
      const a0 = { x: A.pos.x, y: A.pos.y }, d0 = o.rimD();
      const ev = listen(sim, ['silver:dpush']);
      const r = act(o, 'a2', {});
      sim.run(DPUSH.shove + DPUSH.dur + 0.4, null, NO_STOP);
      ev.off();
      const aside = D2(a0, A.pos), gained = d0 - o.rimD();
      const ok = r.ok && aside > 2.5 && gained > DPUSH.dist * 0.6 && !!p.ball && ev.of('silver:dpush', (e) => e.stage === 'burst').length === 1 && o.slot('a1') === 'silver.silverPush' && o.leaks().length === 0 && G.ok();
      return { ok, r: r.ok ? 'ok' : r.reason, aside: r3(aside), gained: r3(gained), holder: o.holder(), stages: ev.map((e) => e.stage) };
    });
  },
  // ---------------------------------------------------------------- Dirty Shove
  async dirtyShove() {
    return court({ ball: false, at: { d: 20, s: 0 }, others: [{ name: 'A', d: 16, s: 0 }] }, async (o) => {
      const { sim, p, pl, A, G } = o;
      pl.ball.restart(A, { why: 'test' }); o.put(A, { d: 16, s: 0 }); sim.run(0.05, null, NO_STOP);
      const ev = listen(sim, ['silver:shove']);
      const r = act(o, 'a2', {});
      sim.run(SHOVE.wind + 0.05, null, NO_STOP);
      const loose = !A.ball && !pl.holder(), stunned = o.stunned(A);
      sim.run(0.6, null, NO_STOP);
      ev.off();
      const far = await court({ ball: false, at: { d: 20, s: 0 }, others: [{ name: 'A', d: 8, s: 12 }] }, async (q) => { q.pl.ball.restart(q.A, { why: 'test' }); q.sim.run(0.05, null, NO_STOP); return act(q, 'a2', {}); });
      // the counter: a protected dribble - nothing happens to either of them (no ankle break for Silver)
      const dribbled = await court({ ball: false, at: { d: 20, s: 0 }, others: [{ name: 'A', d: 16, s: 0 }] }, async (q) => {
        q.pl.ball.restart(q.A, { why: 'test' }); q.put(q.A, { d: 16, s: 0 }); q.sim.run(0.05, null, NO_STOP);
        q.pl.protect.open(q.A, PROT.STEAL_ABILITY, { dur: 0.6, kind: 'dribble', source: 'test.dribble' });
        const e2 = listen(q.sim, ['silver:shove', EV.ANKLE]);
        const rr = act(q, 'a2', {}); q.sim.run(0.8, null, NO_STOP); e2.off();
        return { ok: rr.ok, kept: !!q.A.ball, silverUp: !q.p.down, ankles: e2.of(EV.ANKLE).length, stage: e2.of('silver:shove').map((e) => e.stage).pop() };
      });
      const ok = r.ok && loose && stunned && ev.of('silver:shove', (e) => e.stage === 'hit').length === 1 && !far.ok && far.reason === SHOVE.near
        && dribbled.ok && dribbled.kept && dribbled.silverUp && dribbled.ankles === 0 && dribbled.stage === 'dribbled' && o.leaks().length === 0 && G.ok();
      return { ok, r: r.ok ? 'ok' : r.reason, loose, stunned, far: far.reason, dribbled };
    });
  },
  // ---------------------------------------------------------------- Titan Smash
  async titanSmash() {
    return court({ at: { d: 14, s: 0 }, others: [{ name: 'A', d: 4, s: 3 }] }, async (o) => {
      const { sim, p, pl, A, G } = o;
      const ev = listen(sim, ['silver:titan', EV.BALL_SCORE]);
      const r = act(o, 'a2', {});
      sim.run(TITAN.gather + 0.1, null, NO_STOP);
      const ordinary = pl.protect.has(p, PROT.BLOCK), ability = pl.protect.has(p, PROT.BLOCK_ABILITY);
      let stunned = false;
      const off = sim.layer.bus.on('silver:titan', (e) => { if (e.stage === 'slam') stunned = o.stunned(A); });
      sim.run(2.6, null, NO_STOP);
      ev.off(); off();
      const sc = ev.of(EV.BALL_SCORE);
      const far = await court({ at: { d: TITAN.maxD + 3, s: 0 }, others: [{ name: 'A', d: 40, s: 14 }] }, async (q) => act(q, 'a2', {}));
      const ok = r.ok && ordinary && !ability && sc.length === 1 && stunned && ev.of('silver:titan', (e) => e.stage === 'slam' && e.victim === A).length === 1 && !far.ok && far.reason === TITAN.far && o.leaks().length === 0 && G.ok();
      return { ok, r: r.ok ? 'ok' : r.reason, ordinary, ability, pts: sc.map((e) => e.pts), stunned, far: far.reason, stages: ev.of('silver:titan').map((e) => e.stage) };
    });
  },
  // ---------------------------------------------------------------- the Awakening (no ball) and its moves
  async awakenNoBall() {
    const withBall = await court({ at: { d: 20, s: 0 }, others: [{ name: 'A', d: 15, s: 0 }] }, async (o) => { o.L.meters.add(o.p, 'awaken', 1); return o.L.activate(o.p, 'awaken'); });
    const without = await court({ ball: false, at: { d: 20, s: 0 }, others: [{ name: 'A', d: 15, s: 0 }] }, async (o) => { o.pl.ball.restart(o.A, { why: 'test' }); o.sim.run(0.05, null, NO_STOP); o.L.meters.add(o.p, 'awaken', 1); const r = o.L.activate(o.p, 'awaken'); return { ok: r.ok, active: !!o.p.anime.awaken.active, a1: o.slot('a1'), a3: o.slot('a3') }; });
    const ok = !withBall.ok && without.ok && without.active && without.a1 === 'silver.earthshake' && without.a3 === 'silver.posterizer';
    return { ok, withBall: withBall.reason, without };
  },
  async earthshakeKeeps() {
    return court({ ball: false, at: { d: 11, s: 0 }, others: [{ name: 'A', d: 15, s: 0 }] }, async (o) => {
      const { sim, p, pl, L, A, G } = o;
      pl.ball.restart(A, { why: 'test' }); sim.run(0.05, null, NO_STOP);
      o.awaken(); sim.run(AWAKEN.hold + 0.2, null, NO_STOP);
      // he faces the shooter and charges first (the charge is long): the shot goes up into the jump
      o.put(A, { d: 15, s: 0 }); o.put(p, { d: 11, s: 0, face: o.h.dir > 0 ? 0 : Math.PI }); sim.run(0.2, null, NO_STOP);
      const ev = listen(sim, ['silver:earth', EV.BLOCK]);
      const c = rimOf(o.h);
      const r = act(o, 'a1', {});
      sim.run(EARTH.charge - 0.2, null, NO_STOP);
      pl.shoot.begin(A, { aim: Math.atan2(c.y - A.pos.y, c.x - A.pos.x), hold: false });
      sim.run(0.2 + EARTH.air + EARTH.land + 0.2, null, NO_STOP);
      ev.off();
      const ok = r.ok && !!p.ball && ev.of(EV.BLOCK, (e) => e.who === p && e.source === 'silver.earthshake').length === 1 && L.abilities.usesLeft(p, 'silver.earthshake') === 0 && o.leaks().length === 0 && G.ok();
      return { ok, r: r.ok ? 'ok' : r.reason, has: !!p.ball, stages: ev.of('silver:earth').map((e) => e.stage), uses: L.abilities.usesLeft(p, 'silver.earthshake') };
    });
  },
  async monsterAscendThree() {
    // a real 1v1 match (practice has no match to award a missed three): from 38 ft, the jump is far higher than his
    // ordinary jump shot, nobody may block it, and it counts three made or missed - awarded once
    const run = async (d) => {
      const sim = await makeSim({ seed: 7, mode: 'practice', play: true, you: { style: 'silver', ball: false, brain: 'idle' } });
      const m = sim.play.match.start({ mode: '1v1', sim, brainFor: () => IDLE }); sim.match = m;
      try {
        sim.until(() => m.state === 'live', 5);
        const p = sim.you, L = sim.layer, E = L.engine, pl = sim.play, h = E.attackHoop(p), A = E.opponentsOf(p)[0];
        const o = { sim, p, L, pl };
        pl.ball.restart(A, { why: 'test' }); sim.run(0.05, null, NO_STOP);
        L.meters.add(p, 'awaken', 1); L.activate(p, 'awaken'); sim.run(AWAKEN.hold + 0.25, null, NO_STOP);
        pl.ball.restart(p, { why: 'test' });
        place(sim, p, h.x + h.dir * d, h.y, h.dir > 0 ? 0 : Math.PI); place(sim, A, h.x + h.dir * (d - 5), h.y, h.dir > 0 ? Math.PI : 0);
        sim.run(0.05, null, NO_STOP);
        const G = guard(sim);
        const ev = listen(sim, ['silver:ascend', 'score:award', EV.BLOCK, SHOOT_EV.RELEASE]);
        const r = act(o, 'a1', {});
        const z = maxZ(sim, p, 5);
        ev.off();
        return { r: r.ok ? 'ok' : r.reason, z: r3(z), pts: ev.of('score:award', (e) => e.who === p).map((e) => e.pts), blocks: ev.of(EV.BLOCK).length,
          rel: ev.of(SHOOT_EV.RELEASE, (e) => e.who === p).length, uses: L.abilities.usesLeft(p, 'silver.monsterAscend'), leaks: leaks({ sim, p, L, pl }), guard: G.ok(), stages: ev.of('silver:ascend').map((e) => e.stage) };
      } finally { m?.stop(); sim.match = null; sim.dispose(); }
    };
    // his ordinary jump shot's apex, for the comparison
    const plain = await court({ at: { d: 24, s: 0 } }, async (o) => { const { sim, p, pl } = o; pl.shoot.begin(p, { aim: 0, hold: true }); return maxZ(sim, p, 2); });
    const a = await run(38), far = await run(ASCEND.maxD + 8), near = await run(15);
    const ok = a.r === 'ok' && a.z > plain * 1.4 && a.rel === 1 && a.blocks === 0 && a.pts.length === 1 && a.pts[0] === ASCEND.pts && a.uses === 0 && a.leaks.length === 0 && a.guard
      && far.r === ASCEND.far && near.r === ASCEND.near;
    return { ok, a, plain: r3(plain), far: far.r, near: near.r };
  },
  async posterizerThree() {
    return court({ at: { d: 20, s: 1 }, others: [{ name: 'A', d: 15, s: 1 }] }, async (o) => {
      const { sim, p, pl, L, A, G } = o;
      const ev = listen(sim, ['silver:poster', EV.BALL_SCORE, 'play:ragdoll.start']);
      // the Awakening needs empty hands: hand it off, awaken, take it back
      pl.ball.restart(A, { why: 'test' }); sim.run(0.05, null, NO_STOP);
      o.awaken(); sim.run(AWAKEN.hold + 0.2, null, NO_STOP);
      pl.ball.restart(p, { why: 'test' }); o.put(p, { d: 20, s: 1 }); o.put(A, { d: 15, s: 1 }); sim.run(0.05, null, NO_STOP);
      const a0 = { x: A.pos.x, y: A.pos.y };
      const r = act(o, 'a3', {});
      sim.run(5, null, NO_STOP);
      ev.off();
      const sc = ev.of(EV.BALL_SCORE), thrown = D2(a0, A.pos);
      const nobody = await court({ at: { d: 20, s: 0 }, others: [{ name: 'A', d: 40, s: 18 }] }, async (q) => { q.pl.ball.restart(q.A, { why: 'test' }); q.sim.run(0.05, null, NO_STOP); q.awaken(); q.sim.run(AWAKEN.hold + 0.2, null, NO_STOP); q.pl.ball.restart(q.p, { why: 'test' }); q.put(q.p, { d: 20, s: 0 }); q.sim.run(0.05, null, NO_STOP); return act(q, 'a3', {}); });
      const ok = r.ok && sc.length === 1 && sc[0].pts === POSTER.pts && thrown > 4 && ev.of('play:ragdoll.start', (e) => e.who === A).length === 1 && L.abilities.usesLeft(p, 'silver.posterizer') === 0 && o.leaks().length === 0 && G.ok()
        && !nobody.ok && nobody.reason === POSTER.front;
      return { ok, r: r.ok ? 'ok' : r.reason, pts: sc.map((e) => e.pts), thrown: r3(thrown), stages: ev.of('silver:poster').map((e) => e.stage), nobody: nobody.reason, guard: G.brief() };
    });
  },
  // ---------------------------------------------------------------- MONSTER
  async monsterZone() {
    return court({ at: { d: 20, s: 0 }, others: [{ name: 'A', d: 15, s: 0 }] }, async (o) => {
      const { sim, p, L } = o;
      const d0 = P('dunk.maxD', p), r0 = P('block.r', p), h0 = P('block.reach', p);
      L.meters.add(p, 'zone', 1);
      const z = L.activate(p, 'zone');
      sim.run(0.1, null, NO_STOP);
      const d1 = P('dunk.maxD', p), r1 = P('block.r', p), h1 = P('block.reach', p);
      const ok = z.ok && Math.abs(d1 - d0 - MONSTER.dunk) < 1e-6 && Math.abs(r1 - r0 * MONSTER.blockR) < 1e-6 && Math.abs(h1 - h0 - MONSTER.reach) < 1e-6;
      return { ok, z: z.ok ? 'ok' : z.reason, dunk: [d0, d1], r: [r0, r3(r1)], reach: [h0, h1] };
    });
  },
  // ---------------------------------------------------------------- determinism, leaks
  async determinismHash() {
    const once = async () => withDev(() => court({ seed: 11, at: { d: 20, s: -2 }, others: [{ name: 'A', d: 15, s: -2 }] }, async (o) => {
      const { sim, p, pl } = o;
      const ev = listen(sim, ['silver:skyhand', 'silver:push', 'silver:dpush', 'silver:titan', 'silver:shove', 'silver:poster', EV.BALL_SCORE, EV.BLOCK, SHOOT_EV.RELEASE]);
      act(o, 'a1', {}); sim.run(0.5, null, NO_STOP);
      act(o, 'a2', {}); sim.run(1.2, null, NO_STOP);
      pl.ball.restart(p, { why: 'test' }); o.put(p, { d: 13, s: 0 }); o.put(o.A, { d: 5, s: 3 }); sim.run(0.05, null, NO_STOP);
      act(o, 'a2', {}); sim.run(2.8, null, NO_STOP);
      await shotAt(o);
      act(o, 'a1', {}); sim.run(2.4, null, NO_STOP);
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
    return court({ at: { d: 20, s: 0 }, others: [{ name: 'A', d: 15, s: 0 }] }, async (o) => {
      const { sim, p, pl, L, G } = o;
      act(o, 'a1', {}); sim.run(0.1, null, NO_STOP);
      L.engine.knockdown(p, 1, null, { by: o.A, source: 'test' }); sim.run(PUSH.pin + 1, null, NO_STOP);
      const a = o.leaks(), sa = [o.slot('a1'), o.slot('a2')];
      await shotAt(o);
      act(o, 'a1', {}); sim.run(0.4, null, NO_STOP);
      L.engine.knockdown(p, 1, null, { by: o.A, source: 'test' }); sim.run(SKY.lockMax + 1, null, NO_STOP);
      const b = o.leaks();
      pl.ball.restart(o.A, { why: 'test' }); sim.run(0.05, null, NO_STOP);
      o.awaken(); sim.run(AWAKEN.hold + 0.2, null, NO_STOP);
      pl.ball.restart(p, { why: 'test' }); o.put(p, { d: 20, s: 1 }); o.put(o.A, { d: 15, s: 1 }); sim.run(0.05, null, NO_STOP);
      act(o, 'a3', {}); sim.run(0.5, null, NO_STOP);
      L.engine.knockdown(p, 1, null, { by: o.A, source: 'test', cause: 'cine' }); sim.run(3, null, NO_STOP);
      const c = o.leaks(), open = pl.score.list().length;
      L.meters.endAwaken(p, 'test'); sim.run(0.3, null, NO_STOP);
      const ok = a.length === 0 && b.length === 0 && c.length === 0 && sa[0] === 'silver.silverPush' && open === 0 && !p.noCatch && !pl.ball.state().reserved && o.leaks().length === 0 && G.ok();
      return { ok, a, b, c, slots: sa, open, guard: G.brief() };
    });
  },
};
