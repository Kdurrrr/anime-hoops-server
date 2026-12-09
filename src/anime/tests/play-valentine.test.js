// VALENTINE on the play layer (request 12 §17; docs/anime/valentine.md): Flag Breaker (the zigzag and the dash carry
// the ball; the defender in his path goes down, a teammate never), Flag Slam (the duplicate reaches the holder: he
// falls and the ball goes loose; a protected dribble refuses it; out of range refuses), Inverted World (only the
// opponents who enter the region see it, and it expires), Sky Block (a shooter near him is blocked; his other moves
// wait 10 s), the Awakening (needs the ball), Duplication (three actors, the team's dribble buff for 30 s, the ball
// kept; once), Dirty Dunks (the relay ends in his dunk; the duplicates are gone), LoveTrain (an ankle break is sent to
// an opponent; two LoveTrains stop after the hop limit; a block of his shot comes back to him), a borrowed moveset and
// the no-leak sweep. Every test guards the ball's integrity.
//   node tools/anime-test.mjs play-valentine
import { makeSim } from './harness.js';
import { cooldownKey } from '../core/ability.js';
import { PROT, PROT_KIND, EV, CAUSE } from '../play/contracts.js';
import '../styles/valentine/index.js';
import { IDS, TOAST, FLAG, SLAM, INV, SKY, DUP, DIRTY, ZONE, STATUS } from '../styles/valentine/config.js';

const NO_STOP = { stopAtOver: false };
const r3 = (x) => (x == null ? x : Math.round(x * 1000) / 1000);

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
// a practice court with the play layer: you (VALENTINE, team 0) and the listed athletes; positions in feet from the
// hoop you attack: { d (out from the baseline), s (sideways) }; others default to team 1
async function court({ seed = 7, ball = false, at = { d: 30, s: 0 }, others = [] } = {}, fn) {
  const sim = await makeSim({ seed, mode: 'practice', play: true, you: { style: 'valentine', ball, brain: 'idle' } });
  try {
    const p = sim.you; p.animeTeam = 0;
    const L = sim.layer, E = L.engine, h = E.attackHoop(p), pl = sim.play;
    const pos = (o) => ({ x: h.x + h.dir * o.d, y: h.y + (o.s || 0) });
    const out = { sim, p, L, E, h, pl, pos };
    for (const o of others) {
      const a = sim.add({ name: o.name, x: pos(o).x, y: pos(o).y, brain: 'idle', ball: !!o.ball, facing: 0, style: o.style });
      a.animeTeam = o.team ?? 1; out[o.name] = a;
    }
    sim.run(0.1, null, NO_STOP);
    const toward = (a, b) => Math.atan2(b.y - a.y, b.x - a.x);
    place(sim, p, pos(at).x, pos(at).y, at.face ?? toward(pos(at), h));
    for (const o of others) place(sim, out[o.name], pos(o).x, pos(o).y, o.face ?? toward(pos(o), pos(at)));
    sim.run(0.05, null, NO_STOP);
    out.G = guard(sim);
    out.run = (s) => sim.run(s, null, NO_STOP);
    out.holder = () => pl.holder()?.name ?? null;
    out.shoot = (q) => { const c = h.rimCenter ? h.rimCenter() : { x: h.x, y: h.y }; return pl.shoot.begin(q, { aim: { x: c.x, y: c.y }, hold: true, dir: { x: 0, y: 0 } }); };
    return await fn(out);
  } finally { sim.dispose(); }
}
const cd = (q, id) => { const st = q.anime.abil.get(cooldownKey(id)); return st ? r3(st.charges < st.chargesMax ? st.cd : 0) : 0; };
const awaken = (o, who = o.p) => { who.anime.meter.awaken = 1; return o.L.meters.awaken(who); };
const zoneOn = (o, who = o.p) => { who.anime.meter.zone = 1; return o.L.meters.zone(who); };
const slotId = (o, slot, q = o.p) => o.L.abilities.current(q, slot);
const mine = (o, q) => (o.pl.mods.list(q) || []).filter((m) => String(m.source || '').startsWith('valentine.'));
const fallen = (o, q) => !!q.down || (o.L.status.list?.(q) || []).some((s) => s.id === 'play.ragdoll');
const actors = (o, src = null) => (o.pl.actors.list() || []).filter((A) => String(A.source || '').startsWith(src || 'valentine.'));
const fx = (o, q) => (o.L.visibility.effectsFor(q) || []).filter((e) => e.source === IDS.invertedWorld).map((e) => e.kind).sort();
const TO_HOOP = (o) => ({ x: -o.h.dir, y: 0 });

export const tests = {
  // ---------------------------------------------------------------- FLAG BREAKER
  // the zigzag and the dash carry the ball well forward; the defender he brushes past goes down; his teammate beside
  // the path never does; 60 s cooldown
  async flagBreaker() {
    return court({ ball: true, at: { d: 40, s: 0 }, others: [{ name: 'Def', d: 30, s: 2.5 }, { name: 'Mate', d: 33, s: -2.5, team: 0 }] }, (o) => {
      const ev = listen(o.sim, ['valentine:flag']);
      const x0 = o.p.pos.x;
      const r = o.L.activate(o.p, 'a1', { dir: TO_HOOP(o) });
      o.run(FLAG.leg * 3 + FLAG.dashT + 0.25);
      const moved = Math.abs(o.p.pos.x - x0), st = ev.map((e) => e.stage);
      const legs = ev.filter((e) => e.stage === 'leg').map((e) => e.side);
      const ok = r.ok && moved > 12 && !!o.p.ball && fallen(o, o.Def) && !fallen(o, o.Mate) && legs.join() === '-1,1,0' && st.includes('dash') && st.includes('end')
        && Math.abs(cd(o.p, IDS.flagBreaker) - FLAG.cooldown) < 2 && o.G.ok();
      return { ok, r: r.ok || r.reason, moved: r3(moved), ball: !!o.p.ball, def: fallen(o, o.Def), mate: fallen(o, o.Mate), legs, st, G: o.G.brief() };
    });
  },
  // Sky Block with nobody shooting: refused
  async skyRefusal() {
    const nb = await court({ others: [{ name: 'Car', d: 50, s: 0, ball: true }] }, (o) => o.L.check(o.p, 'a2', { noWindow: true }).reason);   // (request 14: without noWindow a window opens)
    return { ok: nb === TOAST.noShooter, nb };
  },

  // ---------------------------------------------------------------- FLAG SLAM
  // a still holder in range: the duplicate reaches him, he falls and the ball goes loose (not to Valentine); a holder
  // in dribble frames refuses it; out of range refuses ("No ball holder close enough!")
  async flagSlam() {
    const hit = await court({ at: { d: 30, s: 0 }, others: [{ name: 'Car', d: 40, s: 3, ball: true }] }, (o) => {
      const ev = listen(o.sim, ['valentine:slam']);
      const r = o.L.activate(o.p, 'a1', {});
      const acts = actors(o, IDS.flagSlam).length;
      o.run(SLAM.seam + SLAM.travel + SLAM.settle + 0.1);
      const st = ev.map((e) => e.stage);
      return { ok: r.ok && acts === 1 && st.includes('hit') && !o.Car.ball && !o.p.ball && fallen(o, o.Car) && actors(o).length === 0 && o.G.ok(), r: r.ok || r.reason, acts, st, car: !!o.Car.ball, down: fallen(o, o.Car), left: actors(o).length, G: o.G.brief() };
    });
    const drib = await court({ at: { d: 30, s: 0 }, others: [{ name: 'Car', d: 40, s: 3, ball: true }] }, (o) => {
      o.pl.protect.open(o.Car, PROT.STEAL_ABILITY, { dur: 2, kind: PROT_KIND.DRIBBLE, source: 'test' });
      const ev = listen(o.sim, ['valentine:slam']);
      const r = o.L.activate(o.p, 'a1', {});
      o.run(SLAM.seam + SLAM.travel + SLAM.settle + 0.1);
      return { ok: r.ok && ev.some((e) => e.stage === 'refused') && !!o.Car.ball && !fallen(o, o.Car), car: !!o.Car.ball, st: ev.map((e) => e.stage) };
    });
    const far = await court({ at: { d: 30, s: 0 }, others: [{ name: 'Car', d: 60, s: 3, ball: true }] }, (o) => o.L.check(o.p, 'a1', {}).reason);
    return { ok: hit.ok && drib.ok && far === TOAST.noHolder, hit, drib, far };
  },

  // ---------------------------------------------------------------- INVERTED WORLD
  // only opponents who enter the region see it (desat + invert, theirs only), a teammate never; it expires
  async invertedWorld() {
    return court({ ball: true, at: { d: 30, s: 0 }, others: [{ name: 'Near', d: 24, s: 4 }, { name: 'Far', d: 60, s: 4 }, { name: 'Mate', d: 26, s: -4, team: 0 }] }, (o) => {
      const r = o.L.activate(o.p, 'a2', {});
      o.run(INV.cast + 0.1);
      const near1 = fx(o, o.Near), far1 = fx(o, o.Far), mate1 = fx(o, o.Mate), me1 = fx(o, o.p);
      const st1 = (o.L.status.list?.(o.Near) || []).some((s) => s.id === STATUS.inverted);
      place(o.sim, o.Far, o.pos({ d: 34, s: 3 }).x, o.pos({ d: 34, s: 3 }).y); o.run(0.2);
      const far2 = fx(o, o.Far);
      o.run(INV.dur + INV.each + 0.2);
      const after = [fx(o, o.Near).length, fx(o, o.Far).length];
      const ok = r.ok && near1.join() === 'desat,invert' && !far1.length && !mate1.length && !me1.length && st1 && far2.join() === 'desat,invert' && !after[0] && !after[1] && !!o.p.ball && o.G.ok();
      return { ok, r: r.ok || r.reason, near1, far1, mate1, me1, st1, far2, after, G: o.G.brief() };
    });
  },

  // ---------------------------------------------------------------- SKY BLOCK
  // a shooter near him: blocked (the ball goes loose); his other moves wait 10 s; nobody shooting: refused
  async skyBlock() {
    return court({ at: { d: 22, s: 0 }, others: [{ name: 'Sho', d: 30, s: 6, ball: true }] }, (o) => {
      const none = o.L.check(o.p, 'a2', { noWindow: true }).reason;
      const ev = listen(o.sim, ['valentine:sky']);
      const s = o.shoot(o.Sho);
      let r = null;
      for (let i = 0; i < 30 && !r?.ok; i++) { o.run(0.03); if (o.L.check(o.p, 'a2', {}).ok) r = o.L.activate(o.p, 'a2', {}); }
      o.run(SKY.seam + SKY.block + SKY.fade + 0.1);
      const st = ev.map((e) => e.stage);
      const gcd = cd(o.p, IDS.flagSlam);
      const ok = none === TOAST.noShooter && !!(s.ok || s.buffered) && !!r?.ok && st.includes('block') && !o.Sho.ball && gcd > SKY.gcd - 2 && actors(o).length === 0 && o.G.ok();
      return { ok, none, shot: s.ok || s.reason, r: r ? (r.ok || r.reason) : null, st, sho: !!o.Sho.ball, gcd, G: o.G.brief() };
    });
  },

  // ---------------------------------------------------------------- the Awakening needs the ball
  async awakenNeedsBall() {
    const off = await court({ others: [{ name: 'Car', d: 40, s: 3, ball: true }] }, (o) => { const r = awaken(o); return { ok: !r?.ok, r: r?.reason ?? r?.ok }; });
    const on = await court({ ball: true }, (o) => { const r = awaken(o); o.run(0.1); return { ok: !!r?.ok && slotId(o, 'a1') === IDS.duplication && slotId(o, 'a3') === IDS.dirtyDeeds, a1: slotId(o, 'a1'), a3: slotId(o, 'a3') }; });
    return { ok: off.ok && on.ok, off, on };
  },

  // ---------------------------------------------------------------- DUPLICATION (once)
  // three actors round him, the ball never leaves him, then the team (him + a teammate, not the opponent) dribbles
  // faster for 30 s; a second press is refused (used); the actors are gone
  async duplication() {
    return court({ ball: true, others: [{ name: 'Mate', d: 40, s: 8, team: 0 }, { name: 'Opp', d: 24, s: 6 }] }, (o) => {
      awaken(o); o.run(0.1);
      const ev = listen(o.sim, ['valentine:dup']);
      const r = o.L.activate(o.p, 'a1', {});
      o.run(0.05);
      const acts = actors(o, IDS.duplication).length;
      let held = true;
      for (let i = 0; i < 60; i++) { o.run(0.04); if (!o.p.ball) held = false; }
      const buff = (q) => mine(o, q).some((m) => m.family === STATUS.dup && Math.abs((m.caps?.['pp.dribble.speedMul']?.mul ?? m.caps?.['dribble.speedMul']?.mul ?? 0) - DUP.dribble) < 1e-9);
      const st = ev.map((e) => e.stage), passes = ev.filter((e) => e.stage === 'pass').length;
      const again = o.L.check(o.p, 'a1', {});
      const ok = r.ok && acts === DUP.n && held && passes === DUP.passes && st.includes('buff') && buff(o.p) && buff(o.Mate) && !buff(o.Opp) && !again.ok && actors(o).length === 0 && o.G.ok();
      return { ok, r: r.ok || r.reason, acts, held, passes, st, me: buff(o.p), mate: buff(o.Mate), opp: buff(o.Opp), again: again.reason, left: actors(o).length, G: o.G.brief() };
    });
  },

  // ---------------------------------------------------------------- DIRTY DUNKS DONE DIRT CHEAP
  // with the ball in range: three duplicates appear one by one, then he is at the rim and dunks (unblockable 'all');
  // the duplicates are gone; out of range refused
  async dirtyDunks() {
    const run = await court({ ball: true, at: { d: 28, s: 4 }, others: [{ name: 'Rim', d: 6, s: 2 }] }, (o) => {
      awaken(o); o.run(0.1);
      const ev = listen(o.sim, ['valentine:dirty']), sc = listen(o.sim, [EV.BALL_SCORE]);
      const r = o.L.activate(o.p, 'a3', {});
      let acts = 0;
      for (let i = 0; i < 150 && !ev.some((e) => e.stage === 'rise'); i++) { o.run(1 / 60); acts = Math.max(acts, actors(o, IDS.dirtyDeeds).length); }
      const unblock = !!o.pl.protect.has(o.p, PROT.BLOCK_ABILITY);
      o.run(2.0);
      const st = ev.map((e) => e.stage);
      const ok = r.ok && acts === 3 && st.filter((x) => x === 'dup').length === 3 && st.includes('rise') && unblock && sc.length >= 1 && actors(o).length === 0 && o.G.ok();
      return { ok, r: r.ok || r.reason, acts, st, unblock, scored: sc.length, left: actors(o).length, G: o.G.brief() };
    });
    const far = await court({ ball: true, at: { d: 42, s: 24 } }, (o) => { awaken(o); o.run(0.1); const c = o.L.check(o.p, 'a3', {}); return c.reason ?? `ok@${Math.round(o.p.pos.x - o.h.x)},${Math.round(o.p.pos.y - o.h.y)}`; });
    return { ok: run.ok && far === TOAST.far, far, run };
  },

  // ---------------------------------------------------------------- LOVETRAIN
  // an ankle break on him goes to an opponent instead (he stays up); against a second LoveTrain the chain stops at
  // the hop limit (fizzle) and nobody falls; a block of his shot sends the ball back to him and he hops back
  async loveTrain() {
    const one = await court({ others: [{ name: 'Opp', d: 24, s: 4 }, { name: 'Mate', d: 34, s: -6, team: 0 }] }, (o) => {
      zoneOn(o); o.run(0.1);
      const ev = listen(o.sim, ['valentine:love']);
      const r = o.pl.ankle.trigger(o.p, o.Opp, { cause: CAUSE.ABILITY_ANKLE });
      o.run(0.05);
      const red = ev.find((e) => e.stage === 'redirect');
      return { ok: !r.ok && !o.p.down && !!red && red.victim === o.Opp && fallen(o, o.Opp) && !fallen(o, o.Mate), r: r.reason, red: !!red, opp: fallen(o, o.Opp) };
    });
    const two = await court({ others: [{ name: 'Val2', d: 24, s: 4, style: 'valentine' }] }, (o) => {
      zoneOn(o); zoneOn(o, o.Val2); o.run(0.1);
      const ev = listen(o.sim, ['valentine:love']);
      o.pl.ankle.trigger(o.p, o.Val2, { cause: CAUSE.ABILITY_ANKLE });
      o.run(0.05);
      const st = ev.map((e) => `${e.stage}:${e.hop ?? ''}`);
      return { ok: ev.some((e) => e.stage === 'fizzle') && ev.filter((e) => e.stage === 'redirect').length === ZONE.hops && !o.p.down && !o.Val2.down, st };
    });
    const back = await court({ ball: true, at: { d: 26, s: 0 }, others: [{ name: 'Blk', d: 22, s: 1 }] }, (o) => {
      zoneOn(o); o.run(0.1);
      const ev = listen(o.sim, ['valentine:love']);
      const x0 = { x: o.p.pos.x, y: o.p.pos.y };
      // his shot is blocked by Blk (the block's own events, as play.block emits them)
      o.pl.ball.loose(o.p, { by: o.Blk, why: 'block', vel: { vx: 0, vy: 3, vz: 3 } });
      o.pl.emit(EV.BLOCK, { who: o.Blk, shooter: o.p, kind: 'shot', ability: false, outcome: 'loose', at: { x: o.p.pos.x, y: o.p.pos.y, z: 8 }, source: 'test' });
      o.run(ZONE.backDelay + ZONE.hopT + 0.15);
      const moved = Math.hypot(o.p.pos.x - x0.x, o.p.pos.y - x0.y);
      return { ok: !!o.p.ball && ev.some((e) => e.stage === 'back') && moved > ZONE.hop * 0.5 && o.G.ok(), ball: !!o.p.ball, moved: r3(moved), st: ev.map((e) => e.stage), G: o.G.brief() };
    });
    return { ok: one.ok && two.ok && back.ok, one, two, back };
  },

  // ---------------------------------------------------------------- a borrowed moveset
  // a teammate with another Style borrows VALENTINE: Flag Breaker works for him; nothing left after the end
  async moveset() {
    return court({ others: [{ name: 'Bor', d: 40, s: 8, team: 0, ball: true, style: 'flash' }] }, (o) => {
      const q = o.Bor;
      const set = o.L.moveset?.set?.(q, 'valentine', { source: 'test.borrow', by: q, dur: 20 });
      o.run(0.05);
      const a1 = slotId(o, 'a1', q);
      const x0 = q.pos.x;
      const r = o.L.activate(q, 'a1', { dir: TO_HOOP(o) }); o.run(FLAG.leg * 3 + FLAG.dashT + 0.3);
      const moved = Math.abs(q.pos.x - x0);
      o.L.moveset.end(q, 'test'); o.run(0.05);
      const left = mine(o, q).length + actors(o).length;
      const ok = !!set?.ok && a1 === IDS.flagBreaker && r.ok && moved > 10 && left === 0 && o.G.ok();
      return { ok, set: set?.ok ?? set?.reason, a1, r: r.ok || r.reason, moved: r3(moved), left, G: o.G.brief() };
    });
  },

  // ---------------------------------------------------------------- nothing left behind
  // after Inverted World, the Zone, Duplication and the Awakening have ended: no mods, actors, effects or statuses
  async noLeak() {
    return court({ ball: true, others: [{ name: 'Opp', d: 24, s: 4 }, { name: 'Mate', d: 40, s: 8, team: 0 }] }, (o) => {
      zoneOn(o); o.L.activate(o.p, 'a2', {}); o.run(0.6);
      awaken(o); o.run(0.1);
      o.L.activate(o.p, 'a1', {}); o.run(DUP.open + DUP.pass * DUP.passes + DUP.close + 0.2);
      o.L.meters.endZone(o.p, 'test'); o.L.meters.endAwaken(o.p, 'test');
      o.L.cleanupSource(o.p, 'leave'); o.run(INV.dur + INV.each + 0.3);
      const left = { me: mine(o, o.p).length, mate: mine(o, o.Mate).length, opp: mine(o, o.Opp).length, actors: actors(o).length, fx: fx(o, o.Opp).length,
        statuses: [o.p, o.Opp, o.Mate].reduce((n, q) => n + (o.L.status.list ? o.L.status.list(q) : []).filter((s) => String(s.source || '').startsWith('valentine.')).length, 0) };
      const ok = !left.me && !left.mate && !left.opp && !left.actors && !left.fx && !left.statuses && o.G.ok();
      return { ok, left, G: o.G.brief() };
    });
  },
};
