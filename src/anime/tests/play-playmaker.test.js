// PLAYMAKER on the play layer (request 11 §14; docs/anime/playmaker.md): Nutmeg (the real ball bounced under the
// defender, the defender stunned, the run around him and the catch; the Nutmeg Pass to a team-mate who touches it; an
// opponent cannot pick the exposed ball up in ordinary play; the refusal with nobody in front), Alley Oop (the real
// ball off the glass, the team-mate's rise, air catch and ordinary dunk; the refusal; a defender at the rim can block
// the dunk), Push Off (the refusals; the jab, the plant stunning the near defender, the backward dribble and a back
// fadeaway; one use ends the Awakening), LOCKDOWN (the steal cooldown, faster only near an enemy handler), the
// Awakening's lack of a condition, a determinism hash, no leaks. Every test guards the ball's integrity every frame.
//   node tools/anime-test.mjs play-playmaker
import { makeSim } from './harness.js';
import { ACT, EV } from '../play/contracts.js';
import { SHOOT_EV, rimOf } from '../play/shoot.js';
import { FINISH_EV } from '../play/finish.js';
import { DEV } from '../balance.js';
import { P } from '../parity/index.js';
import { getAbility } from '../core/ability.js';
import '../styles/playmaker/index.js';
import { NUTMEG, OOP, PUSH, LOCKDOWN, AWAKEN } from '../styles/playmaker/config.js';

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
  const sim = await makeSim({ seed, mode: 'practice', play: true, you: { style: 'playmaker', ball, brain: 'idle' } });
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
    out.rimD = (who = p) => D2(who.pos, rimOf(h));
    out.running = (id) => L.abilities.running(p).some((r) => r.ab.id === id && !r.done);
    out.ready = (id) => { const st = L.abilities.stateOf(p, getAbility(id)); st.cd = 0; st.charges = st.chargesMax; return st; };
    out.awaken = () => { L.meters.add(p, 'awaken', 1); const r = L.activate(p, 'awaken'); sim.run(0.05, null, NO_STOP); return r; };
    out.stunned = (q) => (q.anime?.statuses || []).some((s) => s.cat === 'stun' || s.flags?.stunned) || !!q.stunned || (q.play?.stun ?? 0) > 0;
    out.leaks = () => leaks(out);
    return await fn(out);
  } finally { sim.dispose(); }
}
function leaks(o) {
  const { sim, p, L, pl } = o, out = [];
  for (const a of sim.world.athletes) for (const s of a.anime?.statuses || []) if ((String(s.source || '').startsWith('playmaker.') || String(s.id).startsWith('playmaker.')) && s.cat !== 'ankle' && s.cat !== 'stun') out.push(`${a.name}:${s.id}`);
  for (const a of sim.world.athletes) for (const w of a.play?.prot || []) if (String(w.source || '').startsWith('playmaker.') || String(w.act || '').includes('playmaker.')) out.push(`${a.name}:prot:${w.cat}`);
  if (pl.reserve.list().some((R) => String(R.kind).startsWith('playmaker.'))) out.push('reservation');
  if ((p.play?.runs || []).some((r) => !r.done && String(r.id).startsWith('ability:playmaker.'))) out.push('slot');
  if (L.abilities.running(p).some((r) => r.ab.id.startsWith('playmaker.') && !r.done)) out.push('run');
  if (pl.ball.state().reserved && pl.ball.state().reserved.until > pl.now()) out.push('ballReserved');
  return out;
}
const act = (o, slot, intent = {}) => o.L.activate(o.p, slot, intent);

export const tests = {
  // ---------------------------------------------------------------- Nutmeg
  // under the legs: the ball leaves his hands (a real free ball, under the defender), the defender is stunned, the
  // Playmaker runs round him and catches it past him
  async nutmegUnder() {
    return court({ at: { d: 22, s: 0 }, others: [{ name: 'A', d: 17, s: 0 }] }, async (o) => {
      const { sim, p, pl, A, G } = o;
      const ev = listen(sim, ['playmaker:nutmeg', EV.TRANSFER]);
      let free = false, aStun = false;
      sim.hooks.frame.push(() => { if (!pl.holder()) free = true; if (o.stunned(A)) aStun = true; });
      const r = act(o, 'a1', {});
      sim.run(NUTMEG.low + NUTMEG.throw + NUTMEG.around + NUTMEG.open + 0.3, null, NO_STOP);
      ev.off();
      const st = ev.of('playmaker:nutmeg').map((e) => e.stage);
      const thr = ev.of('playmaker:nutmeg', (e) => e.stage === 'throw')[0];
      const past = o.rimD(p) < o.rimD(A);
      const ok = r.ok && free && !!thr?.stunned && aStun && st.includes('catch') && o.holder() === p.name && past && !o.running('playmaker.nutmeg') && o.leaks().length === 0 && G.ok();
      return { ok, r: r.ok ? 'ok' : r.reason, free, stunned: thr?.stunned, aStun, stages: st, holder: o.holder(), pD: r3(o.rimD(p)), aD: r3(o.rimD(A)), leaks: o.leaks(), guard: G.brief() };
    });
  },
  // q14-protect4: the move ends when he has the ball back - the run used to hold its 1.4 s 'open' phase (the
  // uncollected ball's) around a ball already in ordinary play, so a steal 0.8 s after the catch counted as "during it"
  async nutmegEndsAtCatch() {
    return court({ at: { d: 22, s: 0 }, others: [{ name: 'A', d: 17, s: 0 }] }, async (o) => {
      const { sim, p, G } = o;
      const ev = listen(sim, ['playmaker:nutmeg', 'ability:end']);
      const r = act(o, 'a1', {});
      sim.run(NUTMEG.low + NUTMEG.throw + NUTMEG.around + NUTMEG.open + 0.3, null, NO_STOP);
      ev.off();
      const c = ev.of('playmaker:nutmeg', (e) => e.stage === 'catch')[0], end = ev.of('ability:end', (e) => e.who === p && e.ab?.id === 'playmaker.nutmeg')[0];
      const ok = r.ok && !!c && !!end && end.t - c.t < 0.1 && end.t - c.t >= 0 && o.holder() === p.name && o.leaks().length === 0 && G.ok();
      return { ok, r: r.ok ? 'ok' : r.reason, catchT: r3(c?.t), endT: r3(end?.t), why: end?.why, holder: o.holder(), leaks: o.leaks() };
    });
  },
  // nobody in front: refused with the game's toast, the ball stays in his hands
  async nutmegRefused() {
    return court({ at: { d: 22, s: 0 }, others: [{ name: 'A', d: 30, s: 12 }] }, async (o) => {
      const r = act(o, 'a1', {});
      const ok = !r.ok && r.reason === NUTMEG.noTarget && o.holder() === o.p.name;
      return { ok, r: r.ok ? 'ok' : r.reason };
    });
  },
  // the Nutmeg Pass: a team-mate standing where the bounce goes touches it first and takes it
  async nutmegPass() {
    return court({ at: { d: 22, s: 0 }, others: [{ name: 'A', d: 17, s: 0 }, { name: 'M', d: 12.5, s: 0, team: 0 }] }, async (o) => {
      const { sim, p, G } = o;
      const ev = listen(sim, ['playmaker:nutmeg']);
      const r = act(o, 'a1', {});
      sim.run(NUTMEG.low + NUTMEG.throw + NUTMEG.around + NUTMEG.open + 0.3, null, NO_STOP);
      ev.off();
      const pass = ev.of('playmaker:nutmeg', (e) => e.stage === 'pass')[0];
      const ok = r.ok && pass?.by === o.M && o.holder() === 'M' && o.leaks().length === 0 && G.ok();
      return { ok, r: r.ok ? 'ok' : r.reason, stages: ev.of('playmaker:nutmeg').map((e) => e.stage), holder: o.holder(), guard: G.brief() };
    });
  },
  // the exposed ball is not free for the taking: an opponent standing on its path (not stunned) cannot pick it up in
  // ordinary play while it is the Playmaker's to collect - the counter is not to stand square in front of him
  async nutmegExposed() {
    return court({ at: { d: 22, s: 0 }, others: [{ name: 'A', d: 17, s: 0 }, { name: 'B', d: 13, s: 0.3 }] }, async (o) => {
      const { sim, p, G } = o;
      const ev = listen(sim, ['playmaker:nutmeg']);
      const r = act(o, 'a1', {});
      sim.run(NUTMEG.low + NUTMEG.throw + NUTMEG.around + NUTMEG.open + 0.3, null, NO_STOP);
      ev.off();
      const st = ev.of('playmaker:nutmeg').map((e) => e.stage);
      const ok = r.ok && o.holder() !== 'B' && !st.includes('recovered') && G.ok() && o.leaks().length === 0;
      return { ok, r: r.ok ? 'ok' : r.reason, stages: st, holder: o.holder(), guard: G.brief() };
    });
  },
  // ---------------------------------------------------------------- Alley Oop
  // the glass: the real ball off the backboard, the team-mate rises and catches it in the air and dunks it (scored
  // as an ordinary two by the world, or missed: never scored by the move)
  async oopDunk() {
    const runs = [];
    for (const seed of [3, 4, 5]) {
      runs.push(await court({ seed, at: { d: 24, s: -6 }, others: [{ name: 'M', d: 9, s: 5, team: 0 }] }, async (o) => {
        const { sim, p, pl, M, G } = o;
        const ev = listen(sim, ['playmaker:alleyOop', EV.BALL_SCORE, FINISH_EV.RIM, 'play:aerial.catch']);
        let maxZ = 0;
        sim.hooks.frame.push(() => { maxZ = Math.max(maxZ, M.z || 0); });
        const r = act(o, 'a2', {});
        sim.run(OOP.wind + OOP.window + 2, null, NO_STOP);
        ev.off();
        const st = ev.of('playmaker:alleyOop').map((e) => e.stage);
        const sc = ev.of(EV.BALL_SCORE);
        const good = r.ok && ['wind', 'throw', 'board', 'rise', 'catch'].every((s) => st.includes(s)) && st.indexOf('board') < st.indexOf('catch') && maxZ > 1.5 && ev.of(FINISH_EV.RIM, (e) => e.who === M).length === 1
          && sc.length <= 1 && (sc.length === 0 || sc[0].pts === 2) && o.leaks().length === 0 && G.ok();
        return { seed, good, r: r.ok ? 'ok' : r.reason, stages: st, maxZ: r3(maxZ), pts: sc.map((e) => e.pts), leaks: o.leaks(), guard: G.brief() };
      }));
      if (runs[runs.length - 1].good) break;
    }
    return { ok: runs.some((x) => x.good) && runs.every((x) => x.r === 'ok'), runs };
  },
  // no team-mate in the 2-point area: refused with the reason, the ball stays
  async oopRefused() {
    return court({ at: { d: 24, s: 0 }, others: [{ name: 'M', d: 30, s: 14, team: 0 }] }, async (o) => {
      const r = act(o, 'a2', {});
      const ok = !r.ok && r.reason === OOP.noMate && o.holder() === o.p.name;
      return { ok, r: r.ok ? 'ok' : r.reason };
    });
  },
  // a defender at the rim can block the dunk (the counterplay); if not blocked in any try, still a pass
  async oopBlockable() {
    let blocked = 0, tries = 0;
    for (const seed of [2, 3, 4, 5, 6]) {
      const delay = [0, 0.1, 0.2, 0.3, 0.4][tries];
      await court({ seed, at: { d: 24, s: -6 }, others: [{ name: 'M', d: 9, s: 5, team: 0 }, { name: 'B', d: 6, s: 3.5 }] }, async (o) => {
        const { sim, pl, M, B } = o;
        const ev = listen(sim, [EV.BLOCK, 'playmaker:alleyOop']);
        let jumped = false, riseT = null;
        sim.hooks.frame.push(() => {
          if (riseT == null && ev.of('playmaker:alleyOop', (e) => e.stage === 'rise').length) riseT = pl.now();
          if (riseT != null && !jumped && pl.now() - riseT >= delay && pl.actions.can(B, ACT.JUMP).ok) { jumped = true; pl.input.press(B, ACT.JUMP, {}); }
        });
        act(o, 'a2', {});
        tries++;
        sim.run(OOP.wind + OOP.window + 1.5, null, NO_STOP);
        ev.off();
        if (ev.of(EV.BLOCK, (e) => e.who === B && e.shooter === M).length || ev.of('playmaker:alleyOop', (e) => e.stage === 'blocked').length) blocked++;
      });
      if (blocked) break;
    }
    return { ok: blocked > 0, blocked, tries };
  },
  // ---------------------------------------------------------------- Push Off
  async pushRefusals() {
    return court({ at: { d: 16, s: 0 } }, async (o) => {
      const { sim, p } = o;
      const r0 = act(o, 'a3', {});                         // not awakened
      o.awaken(); sim.run(AWAKEN.hold + 0.2, null, NO_STOP);
      o.put(p, { d: PUSH.range - 2, s: 0 }); sim.run(0.05, null, NO_STOP);
      const r1 = act(o, 'a3', {});                         // the fade would land out of range
      const ok = !r0.ok && !r1.ok && r1.reason === PUSH.tooFar && o.L.abilities.usesLeft(p, 'playmaker.pushOff') === 1 && o.G.ok();
      return { ok, r0: r0.reason, r1: r1.reason };
    });
  },
  // the jab, the plant (the defender on him is stunned), the backward dribble (away from the rim), a back fadeaway;
  // the world scores it (2 or 3 by the spot) only if it goes in; the use is spent and the Awakening ends
  async pushFade() {
    return court({ at: { d: 15, s: 3 }, others: [{ name: 'A', d: 11.5, s: 3 }] }, async (o) => {
      const { sim, p, L, A, G } = o;
      o.awaken(); sim.run(AWAKEN.hold + 0.2, null, NO_STOP);
      o.put(p, { d: 15, s: 3 }); o.put(A, { d: 11.5, s: 3 }); sim.run(0.05, null, NO_STOP);
      const ev = listen(sim, ['playmaker:pushOff', SHOOT_EV.RELEASE, EV.BALL_SCORE]);
      const d0 = o.rimD();
      let maxD = 0, maxZ = 0;
      sim.hooks.frame.push(() => { maxD = Math.max(maxD, o.rimD()); maxZ = Math.max(maxZ, p.z || 0); });
      const a = act(o, 'a3', {});
      sim.run(4, null, NO_STOP);
      ev.off();
      const st = ev.of('playmaker:pushOff').map((e) => e.stage);
      const plant = ev.of('playmaker:pushOff', (e) => e.stage === 'plant')[0];
      const rel = ev.of(SHOOT_EV.RELEASE, (e) => e.who === p)[0], sc = ev.of(EV.BALL_SCORE);
      const ok = a.ok && (plant?.victims || []).includes(A) && maxD - d0 > PUSH.pullDist * 0.6 && !!rel && maxZ > 0.4 && sc.length <= 1
        && L.abilities.usesLeft(p, 'playmaker.pushOff') === 0 && !p.anime.awaken.active && o.leaks().length === 0 && G.ok();
      return { ok, a: a.ok ? 'ok' : a.reason, stages: st, victims: (plant?.victims || []).map((q) => q.name), back: r3(maxD - d0), maxZ: r3(maxZ), relPts: rel?.pts, pts: sc.map((e) => e.pts), awake: !!p.anime.awaken.active, leaks: o.leaks(), guard: G.brief() };
    });
  },
  // ---------------------------------------------------------------- LOCKDOWN (the Zone)
  async lockdownZone() {
    return court({ ball: false, at: { d: 20, s: 0 }, others: [{ name: 'A', d: 40, s: 10 }] }, async (o) => {
      const { sim, p, pl, L, A } = o;
      pl.ball.restart(A, { why: 'test' }); sim.run(0.05, null, NO_STOP);
      const cd0 = P('steal.cooldown', p), base = P('move.run', p);
      L.meters.add(p, 'zone', 1);
      const z = L.activate(p, 'zone');
      sim.run(0.2, null, NO_STOP);
      const cd1 = P('steal.cooldown', p), far = P('move.run', p);
      o.put(A, { d: 26, s: 0 }); sim.run(0.2, null, NO_STOP);
      const near = P('move.run', p);
      sim.run(LOCKDOWN.dur + 0.5, null, NO_STOP);
      const left = (p.anime?.statuses || []).filter((s) => String(s.id).startsWith('playmaker.')).map((s) => s.id);
      const ok = z.ok && Math.abs(cd1 - cd0 * LOCKDOWN.stealCd) < 1e-6 && Math.abs(far - base) < 1e-9 && Math.abs(near - base * LOCKDOWN.speed) < 1e-6 && left.length === 0 && Math.abs(P('steal.cooldown', p) - cd0) < 1e-9;
      return { ok, z: z.ok ? 'ok' : z.reason, cd0, cd1, base, far, near, left };
    });
  },
  // ---------------------------------------------------------------- the Awakening, determinism, leaks
  async awakenNoCondition() {
    return court({ ball: false, at: { d: 30, s: 0 }, others: [{ name: 'A', d: 40, s: 10 }] }, async (o) => {
      const { sim, p, pl, L } = o;
      pl.ball.restart(o.A, { why: 'test' }); sim.run(0.05, null, NO_STOP);
      L.meters.add(p, 'awaken', 1);
      const r = L.activate(p, 'awaken');
      const ok = r.ok && !!p.anime.awaken.active && L.styleOf(p).awakening.hold === AWAKEN.hold;
      return { ok, r: r.ok ? 'ok' : r.reason };
    });
  },
  async determinismHash() {
    const once = async () => withDev(() => court({ seed: 11, at: { d: 22, s: -2 }, others: [{ name: 'A', d: 17, s: -2 }, { name: 'M', d: 9, s: 5, team: 0 }] }, async (o) => {
      const { sim, p, pl } = o;
      const ev = listen(sim, ['playmaker:nutmeg', 'playmaker:alleyOop', 'playmaker:pushOff', EV.BALL_SCORE, EV.LOOSE, EV.TRANSFER, SHOOT_EV.RELEASE]);
      act(o, 'a1', {});
      sim.run(2.5, null, NO_STOP);
      pl.ball.restart(p, { why: 'test' });
      o.put(p, { d: 24, s: -6 }); o.put(o.A, { d: 30, s: 12 }); o.put(o.M, { d: 9, s: 5 }); sim.run(0.05, null, NO_STOP);
      act(o, 'a2', {});
      sim.run(4, null, NO_STOP);
      pl.ball.restart(p, { why: 'test' });
      o.put(p, { d: 15, s: 3 }); o.put(o.A, { d: 11.5, s: 3 });
      o.awaken(); sim.run(AWAKEN.hold + 0.2, null, NO_STOP);
      act(o, 'a3', {});
      sim.run(4, null, NO_STOP);
      ev.off();
      const log = ev.map((e) => `${e.type}:${e.stage || e.how || ''}:${r3(e.t)}`);
      for (const a of sim.world.athletes) log.push(`${a.name}:${r3(a.pos.x)},${r3(a.pos.y)}`);
      let hsh = 2166136261;
      for (const ch of log.join('|')) { hsh ^= ch.charCodeAt(0); hsh = Math.imul(hsh, 16777619) >>> 0; }
      return { hsh, n: log.length };
    }));
    const a = await once(), b = await once();
    return { ok: a.hsh === b.hsh && a.n > 12, a, b };
  },
  // nothing of the Playmaker's is left behind when a move is interrupted (knocked down mid-run, mid-oop, mid-fade)
  async noLeaks() {
    return court({ at: { d: 22, s: 0 }, others: [{ name: 'A', d: 17, s: 0 }, { name: 'M', d: 9, s: 5, team: 0 }] }, async (o) => {
      const { sim, p, pl, L, G } = o;
      act(o, 'a1', {});
      sim.run(0.25, null, NO_STOP);
      L.engine.knockdown(p, 1, null, { by: o.A, source: 'test' });
      sim.run(2.5, null, NO_STOP);
      const a = o.leaks();
      if (pl.holder()) pl.ball.loose(pl.holder(), { by: null, vel: { vx: 0, vy: 0, vz: 0 }, why: 'test' });
      sim.run(0.05, null, NO_STOP);
      pl.ball.restart(p, { why: 'test' });
      o.put(p, { d: 24, s: -6 }); o.put(o.A, { d: 30, s: 12 }); o.put(o.M, { d: 9, s: 5 }); sim.run(0.05, null, NO_STOP);
      act(o, 'a2', {});
      sim.run(0.5, null, NO_STOP);
      L.engine.knockdown(o.M, 1, null, { by: o.A, source: 'test' });
      sim.run(3.5, null, NO_STOP);
      const b = o.leaks();
      if (pl.holder()) pl.ball.loose(pl.holder(), { by: null, vel: { vx: 0, vy: 0, vz: 0 }, why: 'test' });
      sim.run(0.05, null, NO_STOP);
      pl.ball.restart(p, { why: 'test' });
      o.awaken(); sim.run(AWAKEN.hold + 0.2, null, NO_STOP);
      o.put(p, { d: 15, s: 0 }); sim.run(0.05, null, NO_STOP);
      act(o, 'a3', {});
      sim.run(0.2, null, NO_STOP);
      L.engine.knockdown(p, 1, null, { by: o.A, source: 'test' });
      sim.run(2.5, null, NO_STOP);
      const c = o.leaks(), open = pl.score.list().length;
      L.meters.endAwaken(p, 'test');
      sim.run(0.3, null, NO_STOP);
      const ok = a.length === 0 && b.length === 0 && c.length === 0 && open === 0 && o.leaks().length === 0 && G.ok();
      return { ok, a, b, c, open, after: o.leaks(), guard: G.brief() };
    });
  },
};
