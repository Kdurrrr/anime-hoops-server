// CLUTCH on the play layer (request 11 §11; docs/anime/clutch.md): Jump Stop (a real forward hop toward the rim, a
// two-foot stop facing it, the universal jump shot - a three from behind the arc - and the range refusal), Pressure
// Defense (the knock-away into a real loose ball, a protected dribble breaking HIS ankles, the whiff with nobody there,
// the slide to a loose ball), Clutch 3 (its refusals; the back fadeaway that counts three only if it goes in, from a
// two-point spot; blockable), HUSTLE (faster only while the ball is loose), the Awakening's ball condition, a
// determinism hash, no leaks. Every test guards the ball's integrity every frame.
//   node tools/anime-test.mjs play-clutch
import { makeSim } from './harness.js';
import { ACT, EV, PROT, PROT_KIND } from '../play/contracts.js';
import { SHOOT_EV, rimOf } from '../play/shoot.js';
import { DEV } from '../balance.js';
import { P } from '../parity/index.js';
import { getAbility } from '../core/ability.js';
import '../styles/clutch/index.js';
import { JUMP, PRESSURE, THREE, HUSTLE, AWAKEN } from '../styles/clutch/config.js';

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
  const sim = await makeSim({ seed, mode: 'practice', play: true, you: { style: 'clutch', ball, brain: 'idle' } });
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
  for (const a of sim.world.athletes) for (const s of a.anime?.statuses || []) if ((String(s.source || '').startsWith('clutch.') || String(s.id).startsWith('clutch.')) && s.cat !== 'ankle' && s.cat !== 'stun') out.push(`${a.name}:${s.id}`);   // (a knockdown / stun runs its own clock)
  for (const a of sim.world.athletes) for (const w of a.play?.prot || []) if (String(w.source || '').startsWith('clutch.') || String(w.act || '').includes('clutch.')) out.push(`${a.name}:prot:${w.cat}`);
  if (pl.reserve.list().some((R) => String(R.kind).startsWith('clutch.'))) out.push('reservation');
  if ((p.play?.runs || []).some((r) => !r.done && String(r.id).startsWith('ability:clutch.'))) out.push('slot');
  if (L.abilities.running(p).some((r) => r.ab.id.startsWith('clutch.') && !r.done)) out.push('run');
  if (pl.ball.state().reserved && pl.ball.state().reserved.until > pl.now()) out.push('ballReserved');
  return out;
}
const act = (o, slot, intent = {}) => o.L.activate(o.p, slot, intent);
const angD = (a, b) => Math.abs(Math.atan2(Math.sin(a - b), Math.cos(a - b)));

export const tests = {
  // ---------------------------------------------------------------- Jump Stop
  // the hop: real forward travel toward the rim, off the floor, a stop facing the rim, then the universal jump shot
  async jumpHop() {
    return court({ at: { d: 20, s: 4 } }, async (o) => {
      const { sim, p, G } = o;
      const ev = listen(sim, ['clutch:jumpStop', SHOOT_EV.RELEASE]);
      const d0 = o.rimD();
      let maxZ = 0, stopD = null, stopFace = null, stopV = null;
      sim.hooks.frame.push(() => { maxZ = Math.max(maxZ, p.z || 0); if (stopD == null && ev.of('clutch:jumpStop', (e) => e.stage === 'stop').length) { stopD = o.rimD(); stopV = Math.hypot(p.vel.x, p.vel.y); const c = rimOf(o.h); stopFace = angD(p.bodyFacing ?? p.facing, Math.atan2(c.y - p.pos.y, c.x - p.pos.x)); } });
      const r = act(o, 'a1', {});
      sim.run(JUMP.gather + JUMP.hop + JUMP.stop + 1.2, null, NO_STOP);
      sim.run(2.5, null, NO_STOP);
      ev.off();
      const stages = ev.of('clutch:jumpStop').map((e) => e.stage);
      const rel = ev.of(SHOOT_EV.RELEASE, (e) => e.who === p)[0];
      const ok = r.ok && d0 - stopD > JUMP.dist * 0.75 && maxZ > 0.4 && stopFace < 0.35 && stopV < 1 && !!rel && rel.pts === 2
        && ['gather', 'hop', 'stop', 'rise', 'release'].every((s) => stages.includes(s)) && stages.some((s) => s === 'make' || s === 'miss') && !o.running('clutch.jumpStop') && o.leaks().length === 0 && G.ok();
      return { ok, r: r.ok ? 'ok' : r.reason, d0: r3(d0), stopD: r3(stopD), maxZ: r3(maxZ), stopFace: r3(stopFace), stopV: r3(stopV), pts: rel?.pts, stages, leaks: o.leaks(), guard: G.brief() };
    });
  },
  // the range is checked where the shot will go up (refused past it); from deep the hop lands behind the arc: a three
  async jumpRangeThree() {
    return court({ at: { d: JUMP.range + JUMP.dist + 2, s: 0 } }, async (o) => {
      const { sim, p, G } = o;
      const r0 = act(o, 'a1', {});
      o.put(p, { d: 30, s: 0 }); sim.run(0.05, null, NO_STOP);
      const ev = listen(sim, [SHOOT_EV.RELEASE]);
      const r1 = act(o, 'a1', {});
      sim.run(3.5, null, NO_STOP);
      ev.off();
      const rel = ev.of(SHOOT_EV.RELEASE, (e) => e.who === p)[0];
      const ok = !r0.ok && r0.reason === JUMP.tooFar && r1.ok && rel?.pts === 3 && G.ok();
      return { ok, r0: r0.ok ? 'ok' : r0.reason, r1: r1.ok ? 'ok' : r1.reason, pts: rel?.pts, D: r3(rel?.D), guard: G.brief() };
    });
  },
  // the shot is the universal one: a defender at the release can block it (the counterplay)
  async jumpBlockable() {
    let blocked = 0, tries = 0;
    for (const seed of [2, 3, 4, 5, 6, 7]) {
      await court({ seed, at: { d: 18, s: 0 }, others: [{ name: 'B', d: 12, s: 0.5, brain: 'idle' }] }, async (o) => {
        const { sim, p, pl, B } = o;
        const ev = listen(sim, [EV.BLOCK, 'clutch:jumpStop']);
        let rise = null, jumped = false;
        sim.hooks.frame.push(() => {
          if (rise == null && ev.of('clutch:jumpStop', (e) => e.stage === 'rise').length) rise = pl.now();
          if (rise != null && !jumped && pl.now() - rise >= 0.05 && pl.actions.can(B, ACT.JUMP).ok) { jumped = true; pl.input.press(B, ACT.JUMP, {}); }
        });
        act(o, 'a1', {});
        tries++;
        sim.run(2.5, null, NO_STOP);
        ev.off();
        if (ev.of(EV.BLOCK, (e) => e.who === B && e.shooter === p).length) blocked++;
      });
      if (blocked) break;
    }
    return { ok: blocked > 0, blocked, tries };
  },
  // ---------------------------------------------------------------- Pressure Defense
  // the knock: an enemy handler standing (no protected dribble) loses it - a real loose ball, nobody holds it
  async pressureKnock() {
    return court({ ball: false, at: { d: 20, s: 0 }, others: [{ name: 'A', d: 13, s: 0 }] }, async (o) => {
      const { sim, p, pl, A, G } = o;
      pl.ball.restart(A, { why: 'test' }); sim.run(0.05, null, NO_STOP);
      const ev = listen(sim, ['clutch:pressure', EV.LOOSE, EV.ANKLE]);
      const x0 = { ...p.pos };
      const r = act(o, 'a2', {});
      let looseSeen = false;
      sim.hooks.frame.push(() => { if (!pl.holder()) looseSeen = true; });
      sim.run(PRESSURE.stance + PRESSURE.slide + PRESSURE.contact + 0.05, null, NO_STOP);
      const knock = ev.of('clutch:pressure', (e) => e.stage === 'knock')[0];
      sim.run(1.2, null, NO_STOP);
      ev.off();
      const ok = r.ok && !!knock && knock.victim === A && looseSeen && ev.of(EV.LOOSE).length > 0 && ev.of(EV.ANKLE).length === 0 && D2(x0, p.pos) > 3 && o.leaks().length === 0 && G.ok();
      return { ok, r: r.ok ? 'ok' : r.reason, why: ev.of('clutch:pressure', (e) => e.stage === 'whiff')[0]?.why, kind: ev.of('clutch:pressure', (e) => e.stage === 'slide')[0]?.kind, knock: !!knock, looseSeen, holder: o.holder(), slid: r3(D2(x0, p.pos)), stages: ev.of('clutch:pressure').map((e) => e.stage), leaks: o.leaks(), guard: G.brief() };
    });
  },
  // a protected dribble beats it: Clutch's ankles break (the universal failed-steal ankle) and the handler keeps it
  async pressureCountered() {
    return court({ ball: false, at: { d: 20, s: 0 }, others: [{ name: 'A', d: 13, s: 0 }] }, async (o) => {
      const { sim, p, pl, A, G } = o;
      pl.ball.restart(A, { why: 'test' }); sim.run(0.05, null, NO_STOP);
      pl.protect.open(A, PROT.STEAL_ABILITY, { dur: 2, kind: PROT_KIND.DRIBBLE, source: 'test' });
      const ev = listen(sim, ['clutch:pressure', EV.ANKLE]);
      const r = act(o, 'a2', {});
      sim.run(PRESSURE.stance + PRESSURE.slide + PRESSURE.contact + 0.3, null, NO_STOP);
      ev.off();
      const c = ev.of('clutch:pressure', (e) => e.stage === 'countered')[0];
      const ok = r.ok && c?.how === 'ankle' && ev.of(EV.ANKLE, (e) => e.who === p).length > 0 && o.holder() === 'A' && G.ok();
      return { ok, r: r.ok ? 'ok' : r.reason, how: c?.how, ankle: ev.of(EV.ANKLE, (e) => e.who === p).length, holder: o.holder(), guard: G.brief() };
    });
  },
  // nobody there: it still runs (a slide along the facing) and whiffs; it never refuses for want of a target
  async pressureWhiff() {
    return court({ ball: false, at: { d: 20, s: 0 }, others: [{ name: 'M', d: 40, s: 10, team: 0 }] }, async (o) => {
      const { sim, p, pl, G } = o;
      pl.ball.restart(o.M, { why: 'test' }); sim.run(0.05, null, NO_STOP);
      const ev = listen(sim, ['clutch:pressure']);
      const x0 = { ...p.pos };
      const r = act(o, 'a2', {});
      sim.run(1, null, NO_STOP);
      ev.off();
      const st = ev.of('clutch:pressure').map((e) => e.stage);
      const ok = r.ok && st.includes('whiff') && D2(x0, p.pos) > PRESSURE.whiffDist * 0.6 && o.holder() === 'M' && o.leaks().length === 0 && G.ok();
      return { ok, r: r.ok ? 'ok' : r.reason, stages: st, slid: r3(D2(x0, p.pos)), leaks: o.leaks(), guard: G.brief() };
    });
  },
  // a loose ball within reach: the slide goes to it (the ordinary pickup gives it to him)
  async pressureLoose() {
    return court({ ball: false, at: { d: 20, s: 0 }, others: [{ name: 'A', d: 40, s: 10 }] }, async (o) => {
      const { sim, p, pl, G } = o;
      pl.ball.restart(o.A, { why: 'test' }); sim.run(0.05, null, NO_STOP);
      // drop it on the floor 9 ft in front of Clutch
      const at = o.pos({ d: 11, s: 1 });
      pl.ball.loose(o.A, { by: null, vel: { vx: 0, vy: 0, vz: 0 }, why: 'test' });
      const b = sim.balls.find((q) => !q.heldBy && !q.test);
      if (b) { b.x = at.x; b.y = at.y; b.z = 0.5; b.vx = b.vy = 0; b.vz = 0; }
      o.A.noCatch = 'test';
      sim.run(0.05, null, NO_STOP);
      const ev = listen(sim, ['clutch:pressure']);
      const r = act(o, 'a2', {});
      sim.run(1.2, null, NO_STOP);
      ev.off();
      const st = ev.of('clutch:pressure').map((e) => e.stage);
      const ok = r.ok && ev.of('clutch:pressure', (e) => e.stage === 'slide' && e.kind === 'loose').length === 1 && !!p.ball && G.ok();
      return { ok, r: r.ok ? 'ok' : r.reason, stages: st, ball: !!p.ball, holder: o.holder(), guard: G.brief() };
    });
  },
  // ---------------------------------------------------------------- Clutch 3
  async threeRefusals() {
    return court({ at: { d: 16, s: 0 } }, async (o) => {
      const { sim, p } = o;
      const r0 = act(o, 'a3', {});                         // not awakened
      o.awaken(); sim.run(AWAKEN.hold + 0.2, null, NO_STOP);
      o.put(p, { d: 3, s: 0 }); sim.run(0.05, null, NO_STOP);   // (request 14: the too-close band is 5 ft now)
      const r1 = act(o, 'a3', {});                         // too close
      o.put(p, { d: 27, s: 0 }); sim.run(0.05, null, NO_STOP);
      const r2 = act(o, 'a3', {});                         // the fade would land out of range
      const ok = !r0.ok && !r1.ok && r1.reason === THREE.tooClose && !r2.ok && r2.reason === THREE.tooFar && L3(o) === 1 && o.G.ok();
      return { ok, r0: r0.reason, r1: r1.reason, r2: r2.reason, uses: L3(o) };
    });
  },
  // the fade from a two-point spot: a real back fadeaway (moves away from the rim, airborne); if it goes in the world
  // scores it THREE (once); a miss scores nothing; the use is spent either way and the Awakening ends
  async threeCounts() {
    const runs = [];
    for (const seed of [1, 2, 3, 4, 5, 6, 7, 8]) {
      const r = await court({ seed, at: { d: 16, s: 2 } }, async (o) => {
        const { sim, p, L, G } = o;
        o.awaken(); sim.run(AWAKEN.hold + 0.2, null, NO_STOP);
        o.put(p, { d: 16, s: 2 }); sim.run(0.05, null, NO_STOP);
        const ev = listen(sim, ['clutch:clutch3', SHOOT_EV.RELEASE, EV.BALL_SCORE]);
        const d0 = o.rimD();
        let maxZ = 0, maxD = 0;
        sim.hooks.frame.push(() => { maxZ = Math.max(maxZ, p.z || 0); maxD = Math.max(maxD, o.rimD()); });
        const a = act(o, 'a3', {});
        sim.run(4, null, NO_STOP);
        ev.off();
        const rel = ev.of(SHOOT_EV.RELEASE, (e) => e.who === p)[0], sc = ev.of(EV.BALL_SCORE);
        const st = ev.of('clutch:clutch3').map((e) => e.stage);
        const made = st.includes('make');
        const good = a.ok && !!rel && rel.pts === 2 && !!rel.fade && maxZ > 0.4 && maxD - d0 > 0.5 && (made ? sc.length === 1 && sc[0].pts === 3 : sc.length === 0)
          && L.abilities.usesLeft(p, 'clutch.clutch3') === 0 && !p.anime.awaken.active && o.leaks().length === 0 && G.ok();
        return { seed, good, a: a.ok ? 'ok' : a.reason, made, pts: sc.map((e) => e.pts), relPts: rel?.pts, fade: rel?.fade, maxZ: r3(maxZ), back: r3(maxD - d0), stages: st, awake: !!p.anime.awaken.active, leaks: o.leaks() };
      });
      runs.push(r);
      if (runs.some((x) => x.made) && runs.some((x) => !x.made)) break;
    }
    const ok = runs.every((x) => x.good) && runs.some((x) => x.made);
    return { ok, runs };
  },
  // ---------------------------------------------------------------- HUSTLE (the Zone)
  async hustleLooseOnly() {
    return court({ ball: true, at: { d: 20, s: 0 }, others: [{ name: 'A', d: 40, s: 10 }] }, async (o) => {
      const { sim, p, pl, L } = o;
      L.meters.add(p, 'zone', 1);
      const z = L.activate(p, 'zone');
      sim.run(0.2, null, NO_STOP);
      const held = P('move.run', p);
      pl.ball.loose(p, { by: null, vel: { vx: 0, vy: 0, vz: 0 }, why: 'test' });
      const b = sim.balls.find((q) => !q.heldBy && !q.test);
      if (b) { const at = o.pos({ d: 40, s: -10 }); b.x = at.x; b.y = at.y; b.z = 0.5; b.vx = b.vy = 0; }
      sim.run(0.2, null, NO_STOP);
      const loose = P('move.run', p);
      pl.ball.restart(o.A, { why: 'test' });
      sim.run(0.2, null, NO_STOP);
      const enemy = P('move.run', p);
      sim.run(HUSTLE.dur + 0.5, null, NO_STOP);
      const left = (p.anime?.statuses || []).filter((s) => String(s.id).startsWith('clutch.')).map((s) => s.id);
      const base = P('move.run');
      const ok = z.ok && Math.abs(held - base) < 1e-9 && Math.abs(loose - base * HUSTLE.speed) < 1e-6 && Math.abs(enemy - base) < 1e-9 && left.length === 0;
      return { ok, z: z.ok ? 'ok' : z.reason, base, held, loose, enemy, left };
    });
  },
  // ---------------------------------------------------------------- the Awakening, determinism, leaks
  async awakenNeedsBall() {
    return court({ ball: false, at: { d: 30, s: 0 }, others: [{ name: 'A', d: 40, s: 10 }] }, async (o) => {
      const { sim, p, pl, L } = o;
      pl.ball.restart(o.A, { why: 'test' }); sim.run(0.05, null, NO_STOP);
      L.meters.add(p, 'awaken', 1);
      const r0 = L.activate(p, 'awaken');
      pl.ball.restart(p, { why: 'test' }); sim.run(0.05, null, NO_STOP);
      const r1 = L.activate(p, 'awaken');
      const ok = !r0.ok && r1.ok && !!p.anime.awaken.active && L.styleOf(p).awakening.hold === AWAKEN.hold;
      return { ok, r0: r0.ok ? 'ok' : r0.reason, r1: r1.ok ? 'ok' : r1.reason };
    });
  },
  async determinismHash() {
    const once = async () => withDev(() => court({ seed: 11, at: { d: 22, s: -4 }, others: [{ name: 'A', d: 15, s: -4 }] }, async (o) => {
      const { sim, p, pl } = o;
      const ev = listen(sim, ['clutch:jumpStop', 'clutch:pressure', 'clutch:clutch3', EV.STEAL, EV.ANKLE, EV.BALL_SCORE, EV.LOOSE, SHOOT_EV.RELEASE]);
      act(o, 'a1', {});
      sim.run(3.5, null, NO_STOP);
      pl.ball.restart(o.A, { why: 'test' });
      o.put(p, { d: 20, s: 0 }); o.put(o.A, { d: 14, s: 1 }); sim.run(0.05, null, NO_STOP);
      act(o, 'a2', {});
      sim.run(1.5, null, NO_STOP);
      pl.ball.restart(p, { why: 'test' });
      o.put(p, { d: 17, s: 3 }); o.put(o.A, { d: 30, s: 8 });
      o.awaken(); sim.run(AWAKEN.hold + 0.2, null, NO_STOP);
      act(o, 'a3', {});
      sim.run(4, null, NO_STOP);
      ev.off();
      const log = ev.map((e) => `${e.type}:${e.stage || e.result || e.state || ''}:${r3(e.t)}`);
      for (const a of sim.world.athletes) log.push(`${a.name}:${r3(a.pos.x)},${r3(a.pos.y)}`);
      let hsh = 2166136261;
      for (const ch of log.join('|')) { hsh ^= ch.charCodeAt(0); hsh = Math.imul(hsh, 16777619) >>> 0; }
      return { hsh, n: log.length };
    }));
    const a = await once(), b = await once();
    return { ok: a.hsh === b.hsh && a.n > 10, a, b };
  },
  // nothing of Clutch's is left behind when a move is interrupted (knocked down mid-hop, mid-slide, mid-fade)
  async noLeaks() {
    return court({ at: { d: 18, s: 0 }, others: [{ name: 'A', d: 12, s: 0 }] }, async (o) => {
      const { sim, p, pl, L, G } = o;
      act(o, 'a1', {});
      sim.run(0.25, null, NO_STOP);
      L.engine.knockdown(p, 1, null, { by: o.A, source: 'test' });
      sim.run(2.5, null, NO_STOP);
      const a = o.leaks();
      if (!p.ball) pl.ball.restart(p, { why: 'test' });
      o.awaken(); sim.run(AWAKEN.hold + 0.2, null, NO_STOP);
      o.put(p, { d: 17, s: 0 }); sim.run(0.05, null, NO_STOP);
      act(o, 'a3', {});
      sim.run(0.2, null, NO_STOP);
      L.engine.knockdown(p, 1, null, { by: o.A, source: 'test' });
      sim.run(2.5, null, NO_STOP);
      const b = o.leaks(), open = pl.score.list().length;
      L.meters.endAwaken(p, 'test');
      sim.run(0.3, null, NO_STOP);
      const ok = a.length === 0 && b.length === 0 && open === 0 && o.leaks().length === 0 && G.ok();
      return { ok, a, b, open, after: o.leaks(), guard: G.brief() };
    });
  },
};
const L3 = (o) => o.L.abilities.usesLeft(o.p, 'clutch.clutch3');
