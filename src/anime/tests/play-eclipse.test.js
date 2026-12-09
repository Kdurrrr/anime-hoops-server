// ECLIPSE on the play layer (request 12 §21; docs/anime/eclipse.md): Sky Katana (the official refusals; a real dunk
// off the man in the paint, the crescent impact only when it is MADE; blocked: no impact), Tri-Slash (the field is
// where he went; an opponent inside is slowed and sees darker, a teammate inside is faster, and leaving removes exactly
// those - request test 21), Blade Dash (steals from a holder in reach, not from far; a protected dribble refuses it),
// Spirit Shot (four clones, he alone holds the ball, a shuffle, then a real shot - or the pass he aimed), Clone Steal
// (one transfer, his marks stunned, the official toasts), SAMURAI (faster dribble, one charge fewer, all gone at the
// end), a borrowed moveset and the no-leak sweep. Every test guards the ball.
//   node tools/anime-test.mjs play-eclipse
import { makeSim } from './harness.js';
import { cooldownKey } from '../core/ability.js';
import { EV, PROT, PROT_KIND } from '../play/contracts.js';
import '../styles/eclipse/index.js';
import { IDS, TOAST, SKY, TRI, BLADE, SPIRIT, CLONE, ZONE, STATUS } from '../styles/eclipse/config.js';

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
async function court({ seed = 7, ball = false, at = { d: 30, s: 0 }, others = [] } = {}, fn) {
  const sim = await makeSim({ seed, mode: 'practice', play: true, you: { style: 'eclipse', ball, brain: 'idle' } });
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
    out.hd = (q = p) => Math.hypot(h.x - q.pos.x, h.y - q.pos.y);
    return await fn(out);
  } finally { sim.dispose(); }
}
const cd = (q, id) => { const st = q.anime.abil.get(cooldownKey(id)); return st ? r3(st.charges < st.chargesMax ? st.cd : 0) : 0; };
const awaken = (o, who = o.p) => { who.anime.meter.awaken = 1; return o.L.meters.awaken(who); };
const zoneOn = (o, who = o.p) => { who.anime.meter.zone = 1; return o.L.meters.zone(who); };
const AWAKEN_T = 3.2;
const stunned = (o, q, id) => (o.L.status.list?.(q) || []).some((s) => s.id === id);
const waitFor = (o, pred, s = 3) => { for (let i = 0; i < s * 60 && !pred(); i++) o.run(1 / 60); return pred(); };
const mods = (o, q, fam) => (o.pl.mods.list(q) || []).filter((m) => m.family === fam);
const darkFor = (o, q) => (o.L.visibility.effectsFor(q) || []).filter((e) => e.source === IDS.triSlash && e.kind === 'dark');
// awakened while off the ball (THE TRUE POWER needs him without it), then the ball is handed to him
async function awakenThenBall(o, mate) {
  const a = awaken(o); o.run(AWAKEN_T);
  if (mate) { o.pl.ball.transfer(mate, o.p, 'pass', { force: true, teammate: true }); o.run(0.1); }
  return a;
}

export const tests = {
  // ---------------------------------------------------------------- SKY KATANA
  async skyKatana() {
    const none = await court({ ball: true, at: { d: 24 }, others: [{ name: 'Def', d: 21, s: 1 }] }, (o) => o.L.check(o.p, 'a1', {}).reason);
    const near = await court({ ball: true, at: { d: 12 }, others: [{ name: 'Def', d: 6, s: 1 }] }, (o) => o.L.check(o.p, 'a1', {}).reason);
    const deep = await court({ ball: true, at: { d: 36 }, others: [{ name: 'Def', d: 8, s: 1 }] }, (o) => o.L.check(o.p, 'a1', {}).reason);
    const runs = [];
    for (const seed of [7, 8, 9]) {
      runs.push(await court({ seed, ball: true, at: { d: 24, s: 1 }, others: [{ name: 'Def', d: 8, s: 1 }, { name: 'Side', d: 10, s: -5 }] }, (o) => {
        const ev = listen(o.sim, ['eclipse:sky', EV.BALL_SCORE]);
        const r = o.L.activate(o.p, 'a1', {});
        waitFor(o, () => ev.some((e) => e.stage === 'vault'), 2);
        const vt = ev.find((e) => e.stage === 'vault')?.victim, step = !!vt && stunned(o, vt, STATUS.step), vz = o.p.z || 0;
        o.run(2.6);
        const st = ev.filter((e) => e.type === 'eclipse:sky').map((e) => e.stage), scores = ev.filter((e) => e.type === EV.BALL_SCORE);
        const impact = ev.find((e) => e.stage === 'impact');
        const ok = r.ok && st.includes('approach') && st.includes('vault') && (scores.length === 1) === !!impact && scores.length <= 1 && o.G.ok();
        return { ok, r: r.ok || r.reason, st, step, z: r3(vz), scored: scores.length, pts: scores[0]?.pts, hits: impact?.hits?.map((q) => q.name), cd: cd(o.p, IDS.skyKatana), G: o.G.brief() };
      }));
    }
    // blocked: an ability block volume over the rim takes it, and nothing lands (no impact, no knockdowns)
    const blocked = await court({ ball: true, at: { d: 24, s: 1 }, others: [{ name: 'Def', d: 8, s: 1 }, { name: 'B', d: 3, s: 2 }] }, (o) => {
      const ev = listen(o.sim, ['eclipse:sky', EV.BLOCK, EV.BALL_SCORE]);
      const c = { x: o.h.x, y: o.h.y };
      const off = o.pl.block.addVolume(o.B, () => ({ x: c.x + o.h.dir * 2, y: c.y, r: 7, z0: 0, z1: 30 }), { source: 'test.block', ability: true, outcome: 'loose' });
      const r = o.L.activate(o.p, 'a1', {});
      o.run(2.6); off?.();
      const st = ev.filter((e) => e.type === 'eclipse:sky').map((e) => e.stage);
      return { ok: r.ok && ev.some((e) => e.type === EV.BLOCK) && st.includes('blocked') && !st.includes('impact') && !ev.some((e) => e.type === EV.BALL_SCORE) && o.G.ok(), st, G: o.G.brief() };
    });
    // the man stands at the paint's edge: the vault still leaves from him (not only from a dunk spot)
    const edge = await court({ ball: true, at: { d: 28, s: 0 }, others: [{ name: 'Def', d: 15, s: 0 }] }, (o) => {
      const ev = listen(o.sim, ['eclipse:sky']);
      const r = o.L.activate(o.p, 'a1', {}); o.run(2.4);
      const st = ev.map((e) => e.stage);
      return { ok: r.ok && st.includes('vault') && !st.includes('miss') && o.G.ok(), st };
    });
    const made = runs.filter((x) => x.scored).length;
    const ok = none === TOAST.paint && near === TOAST.arc && deep === TOAST.hoopFar && runs.every((x) => x.ok) && made >= 1 && runs.some((x) => x.step) && blocked.ok && edge.ok;
    return { ok, none, near, deep, made, runs, blocked, edge };
  },

  // ---------------------------------------------------------------- TRI-SLASH (request test 21)
  // the field is the triangle he ran; an opponent inside: slowed + a darker view for him alone; a teammate inside:
  // faster; stepping out removes exactly those; the field's end removes the rest
  async triSlash() {
    return court({ ball: true, at: { d: 30, s: 0 }, others: [{ name: 'Opp', d: 40, s: 20 }, { name: 'Mate', d: 40, s: -20, team: 0 }, { name: 'Far', d: 60, s: 0 }] }, (o) => {
      const ev = listen(o.sim, ['eclipse:tri']);
      const r = o.L.activate(o.p, 'a2', {});
      waitFor(o, () => ev.some((e) => e.stage === 'open' || e.stage === 'fizzle'), 2);
      const open = ev.find((e) => e.stage === 'open');
      if (!open) return { ok: false, r: r.ok || r.reason, st: ev.map((e) => e.stage) };
      const cen = { x: (open.A.x + open.B.x + open.C.x) / 3, y: (open.A.y + open.B.y + open.C.y) / 3 };
      const ball = !!o.p.ball, run0 = o.pl.mods.read(o.Opp, 'move.run'), mrun0 = o.pl.mods.read(o.Mate, 'move.run');
      place(o.sim, o.Opp, cen.x + 1, cen.y); place(o.sim, o.Mate, cen.x - 1, cen.y + 0.5);
      o.run(0.1);
      const inn = { opp: mods(o, o.Opp, STATUS.triOpp).length, oppRun: r3(o.pl.mods.read(o.Opp, 'move.run') / run0), dark: darkFor(o, o.Opp).length, darkMe: darkFor(o, o.p).length, darkMate: darkFor(o, o.Mate).length, mate: mods(o, o.Mate, STATUS.triMate).length, mateRun: r3(o.pl.mods.read(o.Mate, 'move.run') / mrun0), far: mods(o, o.Far, STATUS.triOpp).length };
      place(o.sim, o.Opp, o.pos({ d: 60, s: 20 }).x, o.pos({ d: 60, s: 20 }).y);
      o.run(0.1);
      const out = { opp: mods(o, o.Opp, STATUS.triOpp).length, dark: darkFor(o, o.Opp).length, mate: mods(o, o.Mate, STATUS.triMate).length };
      o.run(TRI.dur);
      const end = { mate: mods(o, o.Mate, STATUS.triMate).length, close: ev.some((e) => e.stage === 'close'), left: o.sim.world.athletes.reduce((n, q) => n + (o.pl.mods.list(q) || []).filter((m) => m.source === IDS.triSlash).length + darkFor(o, q).length, 0) };
      const ok = r.ok && ball && inn.opp === 1 && inn.dark === 1 && inn.darkMe === 0 && inn.darkMate === 0 && inn.oppRun < 1 && inn.mate === 1 && inn.mateRun > 1 && inn.far === 0
        && out.opp === 0 && out.dark === 0 && out.mate === 1 && end.mate === 0 && end.close && end.left === 0 && Math.abs(cd(o.p, IDS.triSlash) - (TRI.cooldown - TRI.dur - 1)) < 3 && o.G.ok();
      return { ok, r: r.ok || r.reason, area: open && r3(Math.abs((open.B.x - open.A.x) * (open.C.y - open.A.y) - (open.B.y - open.A.y) * (open.C.x - open.A.x)) / 2), inn, out, end, cd: cd(o.p, IDS.triSlash), G: o.G.brief() };
    });
  },

  // ---------------------------------------------------------------- BLADE DASH
  async bladeDash() {
    const T = BLADE.windup + BLADE.dash + BLADE.after + 0.2;
    const steal = await court({ at: { d: 20, s: 0 }, others: [{ name: 'Car', d: 32, s: 2, ball: true }] }, (o) => {
      const ev = listen(o.sim, ['eclipse:blade']);
      const r = o.L.activate(o.p, 'a2', {}); o.run(T);
      const st = ev.map((e) => e.stage);
      return { ok: r.ok && st.includes('steal') && !!o.p.ball && !o.Car.ball && o.G.ok(), r: r.ok || r.reason, st, G: o.G.brief() };
    });
    const far = await court({ at: { d: 10, s: 0 }, others: [{ name: 'Car', d: 45, s: 2, ball: true }] }, (o) => {
      const ev = listen(o.sim, ['eclipse:blade']);
      const x0 = o.p.pos.x, r = o.L.activate(o.p, 'a2', {}); o.run(T);
      const st = ev.map((e) => e.stage), moved = Math.abs(o.p.pos.x - x0);
      return { ok: r.ok && st.includes('miss') && !o.p.ball && !!o.Car.ball && moved > BLADE.dist - 2 && Math.abs(cd(o.p, IDS.bladeDash) - BLADE.cooldown) < 2 && o.G.ok(), st, moved: r3(moved) };
    });
    const prot = await court({ at: { d: 20, s: 0 }, others: [{ name: 'Car', d: 30, s: 2, ball: true }] }, (o) => {
      o.pl.protect.open(o.Car, PROT.STEAL_ABILITY, { kind: PROT_KIND.IFRAME, dur: 2, source: 'test' });
      const ev = listen(o.sim, ['eclipse:blade']);
      const r = o.L.activate(o.p, 'a2', {}); o.run(T);
      return { ok: r.ok && !!o.Car.ball && !o.p.ball && !ev.some((e) => e.stage === 'steal') && o.G.ok(), st: ev.map((e) => e.stage) };
    });
    const withBall = await court({ ball: true, at: { d: 20 } }, (o) => o.L.abilities.current(o.p, 'a2'));
    return { ok: steal.ok && far.ok && prot.ok && withBall === IDS.triSlash, steal, far, prot, withBall };
  },

  // ---------------------------------------------------------------- SPIRIT SHOT
  // four clones abreast; he alone holds the ball through the shuffle; a real shot with his odds (or the pass he aimed)
  async spiritShot() {
    const shot = await court({ at: { d: 24, s: 0 }, others: [{ name: 'Mate', d: 30, s: 14, team: 0, ball: true }, { name: 'Def', d: 20, s: 2 }] }, async (o) => {
      await awakenThenBall(o, o.Mate);
      const ev = listen(o.sim, ['eclipse:spirit', EV.BALL_RELEASE]);
      const r = o.L.activate(o.p, 'a1', {});
      o.run(SPIRIT.form + 0.05);
      const clones = o.pl.actors.of(o.p).filter((A) => A.source === IDS.spiritShot).length;
      let lost = 0;
      for (let i = 0; i < 60 && !ev.some((e) => e.stage === 'release' || e.stage === 'miss'); i++) { o.run(1 / 60); if (!o.p.ball && !ev.some((e) => e.stage === 'release')) lost++; }
      o.run(1.6);
      const st = ev.filter((e) => e.type === 'eclipse:spirit').map((e) => e.stage), rel = ev.find((e) => e.stage === 'release');
      const left = o.pl.actors.of(o.p).filter((A) => A.source === IDS.spiritShot).length, again = o.L.check(o.p, 'a1', {});
      const ok = r.ok && clones === 4 && lost === 0 && st.filter((s) => s === 'swap').length === SPIRIT.swaps && !!rel && ev.filter((e) => e.type === EV.BALL_RELEASE).length === 1 && left === 0 && !again.ok && o.G.ok();
      return { ok, r: r.ok || r.reason, clones, st, made: rel?.made, odds: rel?.odds, pts: rel?.pts, left, again: again.reason, G: o.G.brief() };
    });
    const pass = await court({ at: { d: 24, s: 0 }, others: [{ name: 'Mate', d: 30, s: 16, team: 0, ball: true }, { name: 'Def', d: 22, s: 1 }] }, async (o) => {
      await awakenThenBall(o, o.Mate);
      const dir = { x: o.Mate.pos.x - o.p.pos.x, y: o.Mate.pos.y - o.p.pos.y }, l = Math.hypot(dir.x, dir.y);
      const ev = listen(o.sim, ['eclipse:spirit']);
      const r = o.L.activate(o.p, 'a1', { pass: true, dir: { x: dir.x / l, y: dir.y / l } });
      waitFor(o, () => !!o.Mate.ball, 3);
      return { ok: r.ok && ev.some((e) => e.stage === 'pass') && !!o.Mate.ball && o.G.ok(), st: ev.map((e) => e.stage), mate: !!o.Mate.ball, G: o.G.brief() };
    });
    const close = await court({ at: { d: 12 }, others: [{ name: 'Mate', d: 20, s: 10, team: 0, ball: true }] }, async (o) => { await awakenThenBall(o, o.Mate); return o.L.check(o.p, 'a1', {}).reason; });
    const withBall = await court({ ball: true, at: { d: 24 } }, (o) => { const a = awaken(o); return a?.ok === false || a === false || !o.p.anime.awaken?.active ? 'refused' : 'awake'; });
    return { ok: shot.ok && pass.ok && close === TOAST.arc && withBall === 'refused', shot, pass, close, withBall };
  },

  // ---------------------------------------------------------------- CLONE STEAL
  async cloneSteal() {
    const none = await court({ at: { d: 24 }, others: [{ name: 'Mate', d: 30, s: 10, team: 0, ball: true }] }, async (o) => { await awakenThenBall(o, null); return o.L.check(o.p, 'a3', {}).reason; });
    const far = await court({ at: { d: 5 }, others: [{ name: 'Car', d: 60, s: 4, ball: true }] }, async (o) => { await awakenThenBall(o, null); return o.L.check(o.p, 'a3', {}).reason; });
    const hit = await court({ at: { d: 20, s: 0 }, others: [{ name: 'Car', d: 36, s: 2, ball: true }, { name: 'O2', d: 40, s: 12 }, { name: 'O3', d: 44, s: -10 }, { name: 'O4', d: 60, s: 0 }] }, async (o) => {
      await awakenThenBall(o, null);
      const ev = listen(o.sim, ['eclipse:clone', EV.TRANSFER]);
      const r = o.L.activate(o.p, 'a3', {});
      o.run(CLONE.emerge + 0.05);
      const clones = o.pl.actors.of(o.p).filter((A) => A.source === IDS.cloneSteal).length;
      waitFor(o, () => ev.some((e) => e.stage === 'steal' || e.stage === 'miss'), 2);
      const st = ev.filter((e) => e.type === 'eclipse:clone').map((e) => e.stage), tr = ev.filter((e) => e.type === EV.TRANSFER && e.who === o.p);
      const marks = [o.O2, o.O3].filter((q) => stunned(o, q, STATUS.disrupt)).length, o4 = stunned(o, o.O4, STATUS.disrupt), struck = stunned(o, o.Car, STATUS.struck);
      o.run(1.5);
      const again = o.L.check(o.p, 'a3', {}), left = o.pl.actors.of(o.p).filter((A) => A.source === IDS.cloneSteal).length;
      const ok = r.ok && clones === 2 && st.includes('steal') && !!o.p.ball && !o.Car.ball && tr.length === 1 && marks === 2 && !o4 && struck && !again.ok && left === 0 && o.G.ok();
      return { ok, r: r.ok || r.reason, clones, st, transfers: tr.length, marks, o4, struck, again: again.reason, left, G: o.G.brief() };
    });
    return { ok: none === TOAST.noHolder && far === TOAST.holderFar && hit.ok, none, far, hit };
  },

  // ---------------------------------------------------------------- SAMURAI
  async samurai() {
    return court({ ball: true, at: { d: 30 } }, (o) => {
      const c0 = o.pl.dribble.charges(o.p), s0 = o.pl.mods.read(o.p, 'dribble.speedMul') ?? 1;
      const ev = listen(o.sim, ['eclipse:zone']);
      zoneOn(o); o.run(0.2);
      const c1 = o.pl.dribble.charges(o.p), s1 = o.pl.mods.read(o.p, 'dribble.speedMul') ?? 1;
      o.L.meters.endZone(o.p, 'test'); o.run(0.1);
      const s2 = o.pl.mods.read(o.p, 'dribble.speedMul') ?? 1, left = mods(o, o.p, STATUS.zone).length;
      const ok = ev.some((e) => e.stage === 'on') && c1.max === c0.max + ZONE.charges && c1.n <= c1.max && Math.abs(s1 / s0 - ZONE.dribbleSpeed) < 0.02 && Math.abs(s2 - s0) < 1e-9 && left === 0;
      return { ok, c0, c1, s0: r3(s0), s1: r3(s1), s2: r3(s2), left };
    });
  },

  // ---------------------------------------------------------------- a borrowed moveset
  async moveset() {
    return court({ others: [{ name: 'Bor', d: 30, s: 8, team: 0, ball: true, style: 'flash' }, { name: 'Def', d: 60, s: 9 }] }, (o) => {
      const q = o.Bor;
      const set = o.L.moveset?.set?.(q, 'eclipse', { source: 'test.borrow', by: q, dur: 20 });
      o.run(0.05);
      const a2 = o.L.abilities.current(q, 'a2');
      const ev = listen(o.sim, ['eclipse:tri']);
      const r = o.L.activate(q, 'a2', {});
      waitFor(o, () => ev.some((e) => e.stage === 'open' || e.stage === 'fizzle'), 2);
      const opened = ev.some((e) => e.stage === 'open' && e.who === q);
      o.L.moveset.end(q, 'test'); o.run(0.05);
      const ok = !!set?.ok && a2 === IDS.triSlash && r.ok && opened && !!q.ball && o.G.ok();
      return { ok, set: set?.ok ?? set?.reason, a2, r: r.ok || r.reason, opened, st: ev.map((e) => e.stage), G: o.G.brief() };
    });
  },

  // ---------------------------------------------------------------- nothing left behind
  // a field open, the Zone on and a Spirit Shot mid-shuffle, then he leaves: no mods, observer effects, actors or runs
  async noLeak() {
    return court({ ball: true, at: { d: 24 }, others: [{ name: 'Def', d: 22, s: 1 }, { name: 'Mate', d: 28, s: 10, team: 0 }] }, async (o) => {
      o.L.activate(o.p, 'a2', {}); o.run(TRI.leg * 3 + TRI.settle + 0.3);
      zoneOn(o); o.run(0.2);
      const field = o.sim.world.athletes.reduce((n, q) => n + (o.pl.mods.list(q) || []).filter((m) => String(m.source || '').startsWith('eclipse.')).length, 0);
      o.L.cleanupSource(o.p, 'leave'); o.L.meters.endZone(o.p, 'test');
      o.run(1);
      const left = {
        mods: o.sim.world.athletes.reduce((n, q) => n + (o.pl.mods.list(q) || []).filter((m) => String(m.source || '').startsWith('eclipse.')).length, 0),
        dark: o.sim.world.athletes.reduce((n, q) => n + darkFor(o, q).length, 0),
        actors: o.pl.actors.of(o.p).length,
        running: (o.L.abilities.running(o.p) || []).filter((x) => x.ab.id.startsWith('eclipse.')).length,
      };
      const ok = field >= 1 && !left.mods && !left.dark && !left.actors && !left.running && o.G.ok();
      return { ok, field, left, G: o.G.brief() };
    });
  },
};
