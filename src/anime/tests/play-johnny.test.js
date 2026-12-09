// JOHNNY on the play layer (request 12 §19; docs/anime/johnny.md): Wormhole Dribble (three transitions carry the ball;
// the defender on the path goes down, a teammate never; Wormhole Pass takes C), Wormhole Pass (the ONE ball changes
// hands without a flight - nothing to block or intercept - and the passer never holds it again), Underground Wormhole
// (opponents can't see him, his teammate can; faster; he surfaces cleanly) and Emerge (a still holder is robbed; a
// protected dribble refuses it and breaks his ankles), Wormhole Shot (the three-point band only; a real, quicker shot
// whose caps are gone at the release), Horse Launch (far forward), the Awakening (needs the ball), Tusk Dribble (nearly
// half the court, once), CHIMIMIN! (an opposing shot near him is knocked loose; a pass through it deflected), Golden
// Rotation (rides the arc and scores, once), GoldenSpin (a stack per release, capped, everything gone at the end), a
// borrowed moveset and the no-leak sweep. Every test guards the ball's integrity.
//   node tools/anime-test.mjs play-johnny
import { makeSim } from './harness.js';
import { cooldownKey } from '../core/ability.js';
import { PROT, PROT_KIND, EV } from '../play/contracts.js';
import { P } from '../parity/index.js';
import '../styles/johnny/index.js';
import { IDS, TOAST, WORM, WPASS, UNDER, SHOT, HORSE, TUSK, CHIM, GOLD, ZONE, STATUS } from '../styles/johnny/config.js';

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
// a practice court with the play layer: you (JOHNNY, team 0) and the listed athletes; positions in feet from the
// hoop you attack: { d (out from the baseline), s (sideways) }; others default to team 1
async function court({ seed = 7, ball = false, at = { d: 30, s: 0 }, others = [] } = {}, fn) {
  const sim = await makeSim({ seed, mode: 'practice', play: true, you: { style: 'johnny', ball, brain: 'idle' } });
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
const mine = (o, q) => (o.pl.mods.list(q) || []).filter((m) => String(m.source || '').startsWith('johnny.'));
const fallen = (o, q) => !!q.down || (o.L.status.list?.(q) || []).some((s) => s.id === 'play.ragdoll');
const actors = (o, src = null) => (o.pl.actors.list() || []).filter((A) => String(A.source || '').startsWith(src || 'johnny.'));
const TO_HOOP = (o) => ({ x: -o.h.dir, y: 0 });

const three = () => P('shoot.range.three');
const waitFor = (o, pred, s = 3) => { for (let i = 0; i < s * 60 && !pred(); i++) o.run(1 / 60); return pred(); };

export const tests = {
  // ---------------------------------------------------------------- WORMHOLE DRIBBLE
  // three transitions carry the ball well forward; the defender on the path goes down, the teammate beside it never;
  // 70 s cooldown; then C holds Wormhole Pass
  async wormholeDribble() {
    return court({ ball: true, at: { d: 44, s: 0 }, others: [{ name: 'Def', d: 34, s: 2 }, { name: 'Mate', d: 30, s: -12, team: 0 }] }, (o) => {
      const ev = listen(o.sim, ['johnny:worm']);
      const x0 = o.p.pos.x;
      const r = o.L.activate(o.p, 'a1', { dir: TO_HOOP(o) });
      o.run(WORM.stance + WORM.hopT * WORM.hops + 0.2);
      const moved = Math.abs(o.p.pos.x - x0), st = ev.map((e) => e.stage), hops = ev.filter((e) => e.stage === 'hop').length;
      const ok = r.ok && moved > 18 && !!o.p.ball && fallen(o, o.Def) && !fallen(o, o.Mate) && hops === WORM.hops && st.includes('end')
        && slotId(o, 'a1') === IDS.wormholePass && Math.abs(cd(o.p, IDS.wormholeDribble) - WORM.cooldown) < 2 && o.G.ok();
      return { ok, r: r.ok || r.reason, moved: r3(moved), ball: !!o.p.ball, def: fallen(o, o.Def), mate: fallen(o, o.Mate), hops, a1: slotId(o, 'a1'), G: o.G.brief() };
    });
  },

  // ---------------------------------------------------------------- WORMHOLE PASS
  // the ball goes to the teammate he looks at without any flight (the one ball: never two holders, never a free ball);
  // a defender standing in the lane can do nothing; with nobody to pass to the follow-up is refused
  async wormholePass() {
    const run = await court({ ball: true, at: { d: 44, s: 0 }, others: [{ name: 'Mate', d: 20, s: 10, team: 0 }, { name: 'Lane', d: 32, s: 5 }] }, (o) => {
      o.L.activate(o.p, 'a1', { dir: TO_HOOP(o) });
      o.run(WORM.stance + WORM.hopT * WORM.hops + 0.15);
      const a1 = slotId(o, 'a1');
      const ev = listen(o.sim, ['johnny:pass', EV.BALL_RELEASE, EV.TRANSFER]);
      let flights = 0;
      o.sim.hooks.frame.push(() => { if (o.pl.ball.flight?.()) flights++; });
      const v = { x: o.Mate.pos.x - o.p.pos.x, y: o.Mate.pos.y - o.p.pos.y }, l = Math.hypot(v.x, v.y);
      const r = o.L.activate(o.p, 'a1', { dir: { x: v.x / l, y: v.y / l } });
      o.run(WPASS.enter + WPASS.emerge + 0.2);
      const tr = ev.filter((e) => e.type === EV.TRANSFER), rel = ev.filter((e) => e.type === EV.BALL_RELEASE);
      const ok = a1 === IDS.wormholePass && r.ok && !!o.Mate.ball && !o.p.ball && tr.length === 1 && tr[0].who === o.Mate && !rel.length && flights === 0
        && ev.some((e) => e.stage === 'through') && slotId(o, 'a1') !== IDS.wormholePass && o.G.ok();
      return { ok, a1, r: r.ok || r.reason, mate: !!o.Mate.ball, transfers: tr.length, releases: rel.length, flights, G: o.G.brief() };
    });
    const none = await court({ ball: true, at: { d: 44, s: 0 }, others: [{ name: 'Def', d: 60, s: 10 }] }, (o) => {
      o.L.activate(o.p, 'a1', { dir: TO_HOOP(o) });
      o.run(WORM.stance + WORM.hopT * WORM.hops + 0.15);
      return slotId(o, 'a1');
    });
    return { ok: run.ok && none !== IDS.wormholePass, run, none };
  },

  // ---------------------------------------------------------------- UNDERGROUND WORMHOLE + EMERGE
  // under: the opponent can't see him, his teammate can; he runs faster; Emerge takes C; beside a still holder the
  // steal lands; time out: he surfaces with nothing left (no hide, no mod)
  async underground() {
    const steal = await court({ at: { d: 30, s: 0 }, others: [{ name: 'Car', d: 36, s: 3, ball: true }, { name: 'Mate', d: 40, s: -10, team: 0 }] }, (o) => {
      const r = o.L.activate(o.p, 'a1', {});
      o.run(UNDER.sink + 0.1);
      const V = o.L.visibility;
      const hidden = !V.canSee(o.Car, o.p), mateSees = V.canSee(o.Mate, o.p), fast = mine(o, o.p).some((m) => m.family === STATUS.under);
      const a1 = slotId(o, 'a1');
      const ev = listen(o.sim, ['johnny:emerge']);
      const e = o.L.activate(o.p, 'a1', {});
      o.run(UNDER.rise + UNDER.strike + 0.3);
      const ok = r.ok && hidden && mateSees && fast && a1 === IDS.emerge && e.ok && !!o.p.ball && !o.Car.ball && ev.some((x) => x.stage === 'steal')
        && V.canSee(o.Car, o.p) && !mine(o, o.p).length && o.G.ok();
      return { ok, r: r.ok || r.reason, hidden, mateSees, fast, a1, e: e.ok || e.reason, ball: !!o.p.ball, st: ev.map((x) => x.stage), G: o.G.brief() };
    });
    const prot = await court({ at: { d: 30, s: 0 }, others: [{ name: 'Car', d: 36, s: 3, ball: true }] }, (o) => {
      o.L.activate(o.p, 'a1', {}); o.run(UNDER.sink + 0.1);
      o.pl.protect.open(o.Car, PROT.STEAL_ABILITY, { dur: 2, kind: PROT_KIND.DRIBBLE, source: 'test' });
      const ev = listen(o.sim, ['johnny:emerge']);
      o.L.activate(o.p, 'a1', {}); o.run(UNDER.rise + UNDER.strike + 0.1);
      return { ok: !!o.Car.ball && !o.p.ball && ev.some((x) => x.stage === 'ankle' || x.stage === 'refused'), st: ev.map((x) => x.stage), car: !!o.Car.ball, meDown: fallen(o, o.p) };
    });
    const time = await court({ at: { d: 30, s: 0 }, others: [{ name: 'Car', d: 70, s: 3, ball: true }] }, (o) => {
      o.L.activate(o.p, 'a1', {}); o.run(UNDER.sink + 0.1);
      const far = o.L.check(o.p, 'a1', {}).reason;
      o.run(UNDER.dur + UNDER.surface + 0.3);
      return { ok: far === TOAST.noHolder && o.L.visibility.canSee(o.Car, o.p) && !mine(o, o.p).length && slotId(o, 'a1') !== IDS.emerge, far, a1: slotId(o, 'a1') };
    });
    return { ok: steal.ok && prot.ok && time.ok, steal, prot, time };
  },

  // ---------------------------------------------------------------- WORMHOLE SHOT
  // refused off the band (at the rim, far out); on it: a real shot (the ball released, flying) with the quick caps,
  // gone at the release
  async wormholeShot() {
    const rim = await court({ ball: true, at: { d: 8, s: 0 } }, (o) => o.L.check(o.p, 'a2', {}).reason);
    const deep = await court({ ball: true, at: { d: three() + 12, s: 0 } }, (o) => o.L.check(o.p, 'a2', {}).reason);
    const shot = await court({ ball: true, at: { d: three() + 1, s: 0 } }, (o) => {
      const ev = listen(o.sim, [EV.BALL_RELEASE, 'johnny:shot']);
      const r = o.L.activate(o.p, 'a2', {});
      o.run(SHOT.gather + 0.1);
      const quick = (o.L.status.list?.(o.p) || []).some((s) => s.id === STATUS.shot);
      waitFor(o, () => ev.some((e) => e.type === EV.BALL_RELEASE), 2);
      o.run(0.05);
      const rel = ev.find((e) => e.type === EV.BALL_RELEASE);
      const left = (o.L.status.list?.(o.p) || []).some((s) => s.id === STATUS.shot);
      return { ok: r.ok && quick && !!rel && rel.kind === 'shot' && !left && !o.p.ball && o.G.ok(), r: r.ok || r.reason, quick, rel: rel?.kind ?? null, left, G: o.G.brief() };
    });
    return { ok: rim === TOAST.line && deep === TOAST.line && shot.ok, rim, deep, shot };
  },

  // ---------------------------------------------------------------- HORSE LAUNCH
  async horseLaunch() {
    return court({ at: { d: 60, s: 0 } }, (o) => {
      const x0 = o.p.pos.x, ev = listen(o.sim, ['johnny:horse']);
      const r = o.L.activate(o.p, 'a2', { dir: TO_HOOP(o) });
      o.run(HORSE.call + HORSE.dur + HORSE.land + 0.1);
      const moved = Math.abs(o.p.pos.x - x0), st = ev.map((e) => e.stage);
      return { ok: r.ok && moved > HORSE.dist * 0.7 && st.join() === 'call,ride,land' && o.G.ok(), r: r.ok || r.reason, moved: r3(moved), st };
    });
  },

  // ---------------------------------------------------------------- the Awakening needs the ball
  async awakenNeedsBall() {
    const off = await court({ others: [{ name: 'Car', d: 40, s: 3, ball: true }] }, (o) => { const r = awaken(o); return { ok: !r?.ok, r: r?.reason ?? r?.ok }; });
    const on = await court({ ball: true }, (o) => { const r = awaken(o); o.run(0.1); return { ok: !!r?.ok && slotId(o, 'a1') === IDS.tuskDribble && slotId(o, 'a3') === IDS.goldenRotation, a1: slotId(o, 'a1'), a3: slotId(o, 'a3') }; });
    return { ok: off.ok && on.ok, off, on };
  },

  // ---------------------------------------------------------------- TUSK DRIBBLE (once)
  async tuskDribble() {
    return court({ ball: true, at: { d: 70, s: 0 } }, (o) => {
      awaken(o); o.run(0.1);
      const x0 = o.p.pos.x;
      const r = o.L.activate(o.p, 'a1', { dir: TO_HOOP(o) });
      o.run(TUSK.wind + TUSK.dur + TUSK.settle + 0.1);
      const moved = Math.abs(o.p.pos.x - x0), again = o.L.check(o.p, 'a1', {});
      return { ok: r.ok && moved > TUSK.dist * 0.85 && !!o.p.ball && !again.ok && o.G.ok(), r: r.ok || r.reason, moved: r3(moved), ball: !!o.p.ball, again: again.reason, G: o.G.brief() };
    });
  },

  // ---------------------------------------------------------------- CHIMIMIN! (once)
  // refused with nobody near; near a shooter: his shot is knocked loose (not caught); a pass thrown through the
  // presence is deflected loose
  async chimimin() {
    const far = await court({ others: [{ name: 'Opp', d: 70, s: 3, ball: true }] }, (o) => { o.pl.ball.transfer(o.Opp, o.p, 'restart', { anyPhase: true }); awaken(o); o.run(0.1); o.pl.ball.transfer(o.p, o.Opp, 'restart', { anyPhase: true }); o.run(0.1); return o.L.check(o.p, 'a1', {}).reason; });
    const shot = await court({ at: { d: 22, s: 0 }, others: [{ name: 'Sho', d: 25, s: 3, ball: true }, { name: 'Gv', d: 70, s: 0, ball: false, team: 0 }] }, (o) => {
      // awaken needs the ball: give it to him, awaken, hand it back to the shooter
      o.pl.ball.transfer(o.Sho, o.p, 'restart', { anyPhase: true }); awaken(o); o.run(0.1); o.pl.ball.transfer(o.p, o.Sho, 'restart', { anyPhase: true }); o.run(0.1);
      const ev = listen(o.sim, ['johnny:chim']);
      const r = o.L.activate(o.p, 'a1', {});
      o.run(CHIM.open + 0.05);
      o.shoot(o.Sho);
      o.run(1.2);
      const blk = ev.filter((e) => e.stage === 'block');
      return { ok: r.ok && blk.length >= 1 && !o.Sho.ball && !o.p.ball && o.G.ok(), r: r.ok || r.reason, st: ev.map((e) => e.stage), sho: !!o.Sho.ball, me: !!o.p.ball, G: o.G.brief() };
    });
    const pass = await court({ at: { d: 30, s: 0 }, others: [{ name: 'A', d: 30, s: 12, ball: true }, { name: 'B', d: 30, s: -14 }, { name: 'Gv', d: 70, s: 0, team: 0 }] }, (o) => {
      o.pl.ball.transfer(o.A, o.p, 'restart', { anyPhase: true }); awaken(o); o.run(0.1); o.pl.ball.transfer(o.p, o.A, 'restart', { anyPhase: true }); o.run(0.1);
      const ev = listen(o.sim, ['johnny:chim']);
      const r = o.L.activate(o.p, 'a1', {});
      o.run(CHIM.open + 0.05);
      const t = o.pl.pass.throw(o.A, { to: o.B });
      o.run(1.2);
      const blk = ev.filter((e) => e.stage === 'block' && e.kind === 'pass');
      return { ok: r.ok && !!t?.ok && blk.length === 1 && !o.B.ball && !o.p.ball && o.G.ok(), r: r.ok || r.reason, t: t?.ok ?? t?.reason, blk: blk.length, b: !!o.B.ball, G: o.G.brief() };
    });
    return { ok: far === TOAST.noOpp && shot.ok && pass.ok, far, shot, pass };
  },

  // ---------------------------------------------------------------- GOLDEN ROTATION (once)
  async goldenRotation() {
    return court({ ball: true, at: { d: three() + 1, s: 6 }, others: [{ name: 'Def', d: three() - 2, s: 6 }] }, (o) => {
      awaken(o); o.run(0.1);
      const ev = listen(o.sim, ['johnny:gold', EV.BALL_SCORE]);
      const y0 = o.p.pos.y;
      const r = o.L.activate(o.p, 'a3', {});
      waitFor(o, () => ev.some((e) => e.type === EV.BALL_SCORE), 5);
      o.run(0.2);
      const scored = ev.some((e) => e.type === EV.BALL_SCORE), st = ev.filter((e) => e.type === 'johnny:gold').map((e) => e.stage);
      const again = o.L.check(o.p, 'a3', {});
      return { ok: r.ok && scored && st.includes('ride') && st.includes('shot') && Math.abs(o.p.pos.y - y0) > 2 && !again.ok && o.G.ok(), r: r.ok || r.reason, scored, st, slid: r3(Math.abs(o.p.pos.y - y0)), again: again.reason, G: o.G.brief() };
    });
  },

  // ---------------------------------------------------------------- GOLDENSPIN
  // a stack per release (here: passes), x1.618 on the pass speed, capped at 2; the extra dribble and run while on; all
  // gone when the Zone ends
  async goldenSpin() {
    return court({ ball: true, at: { d: 40, s: 0 }, others: [{ name: 'Mate', d: 40, s: 14, team: 0 }] }, (o) => {
      zoneOn(o); o.run(0.1);
      const ev = listen(o.sim, ['johnny:spin']);
      const passMul = () => o.pl.mods.read(o.p, 'pass.speed') / P('pass.speed');
      const base0 = mine(o, o.p).some((m) => m.family === STATUS.base);
      const m0 = passMul();
      const toss = (a, b) => { o.pl.pass.throw(a, { to: b }); return waitFor(o, () => !!b.ball, 3); };
      toss(o.p, o.Mate); const m1 = passMul();
      toss(o.Mate, o.p); toss(o.p, o.Mate); const m2 = passMul();
      toss(o.Mate, o.p); toss(o.p, o.Mate); const m3 = passMul();
      const stacks = ev.filter((e) => e.stage === 'stack').map((e) => e.n), cap = ev.some((e) => e.stage === 'cap');
      o.L.meters.endZone(o.p, 'test'); o.run(0.05);
      const after = [mine(o, o.p).length, passMul()];
      const ok = base0 && Math.abs(m0 - 1) < 1e-6 && Math.abs(m1 - ZONE.phi) < 1e-3 && m2 > m1 && Math.abs(m3 - m2) < 1e-9 && m2 * P('pass.speed') <= ZONE.passMax + 1e-6
        && stacks.join() === '1,2' && cap && !after[0] && Math.abs(after[1] - 1) < 1e-6 && o.G.ok();
      return { ok, base0, m: [r3(m0), r3(m1), r3(m2), r3(m3)], stacks, cap, after, G: o.G.brief() };
    });
  },

  // ---------------------------------------------------------------- a borrowed moveset
  // a teammate with another Style borrows JOHNNY: Wormhole Dribble works for him; nothing left after the end
  async moveset() {
    return court({ others: [{ name: 'Bor', d: 44, s: 8, team: 0, ball: true, style: 'flash' }] }, (o) => {
      const q = o.Bor;
      const set = o.L.moveset?.set?.(q, 'johnny', { source: 'test.borrow', by: q, dur: 20 });
      o.run(0.05);
      const a1 = slotId(o, 'a1', q);
      const x0 = q.pos.x;
      const r = o.L.activate(q, 'a1', { dir: TO_HOOP(o) }); o.run(WORM.stance + WORM.hopT * WORM.hops + 0.3);
      const moved = Math.abs(q.pos.x - x0);
      o.L.moveset.end(q, 'test'); o.run(0.05);
      const left = mine(o, q).length + actors(o).length;
      const ok = !!set?.ok && a1 === IDS.wormholeDribble && r.ok && moved > 15 && left === 0 && o.G.ok();
      return { ok, set: set?.ok ?? set?.reason, a1, r: r.ok || r.reason, moved: r3(moved), left, G: o.G.brief() };
    });
  },

  // ---------------------------------------------------------------- nothing left behind
  // after the Zone, an underground run and the Awakening have ended: no mods, hides or statuses
  async noLeak() {
    return court({ ball: true, others: [{ name: 'Opp', d: 24, s: 4 }, { name: 'Mate', d: 40, s: 8, team: 0 }] }, (o) => {
      zoneOn(o); awaken(o); o.run(0.1);
      o.pl.ball.transfer(o.p, o.Mate, 'restart', { anyPhase: true }); o.run(0.1);
      o.L.activate(o.p, 'a1', {}); o.run(0.5);                                // CHIMIMIN! (awakened, off the ball)
      o.L.meters.endZone(o.p, 'test'); o.L.meters.endAwaken(o.p, 'test');
      o.L.activate(o.p, 'a1', {}); o.run(UNDER.sink + 0.2);                    // Underground Wormhole
      o.L.cleanupSource(o.p, 'leave'); o.run(UNDER.dur + 0.5);
      const left = { me: mine(o, o.p).length, mate: mine(o, o.Mate).length, opp: mine(o, o.Opp).length, hidden: !o.L.visibility.canSee(o.Opp, o.p),
        statuses: [o.p, o.Opp, o.Mate].reduce((n, q) => n + (o.L.status.list ? o.L.status.list(q) : []).filter((s) => String(s.source || '').startsWith('johnny.')).length, 0) };
      const ok = !left.me && !left.mate && !left.opp && !left.hidden && !left.statuses && o.G.ok();
      return { ok, left, G: o.G.brief() };
    });
  },
};
void cooldownKey; void GOLD;
