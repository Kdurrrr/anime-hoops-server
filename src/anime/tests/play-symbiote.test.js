// SYMBIOTE on the play layer (request 12 §12; docs/anime/symbiote.md): Tendril Dribble (the defender in front goes
// down, the dribble goes past with dribble frames; i-frames refuse the latch; alone it still dribbles), Tendril Snatch
// (the ball in a holder's hands or a shot in the air comes to him; i-frames are cut, a dribble ankles him; too far:
// the official toast), Tendril Evade (4 s, ONE steal evaded with a swing forward, then the protection is spent), Tendril
// Pull (he goes to the ball: a held one is an ability steal on arrival, a dribble ankles him, a loose one is his; too
// far: refused), the Awakening (empty hands; the suit form), Parasite (stuns the man he faces; nobody in front: the
// toast), Tendril Swing (to the holder, no steal; too far: the official toast), RAHHHHH (three cuts and a dunk for 3,
// once; refused far from the hoop), the Zone's mods and the no-leak sweep. Every test guards the ball every frame.
//   node tools/anime-test.mjs play-symbiote
import { makeSim } from './harness.js';
import { probeAt, refusedOrPunish } from './q14-probe.js';
import { PROT, PROT_KIND, EV, ACT } from '../play/contracts.js';
import { cooldownKey, getAbility } from '../core/ability.js';
import '../styles/symbiote/index.js';
import { IDS, TOAST, DRIB, SNATCH, EVADE, PULL, PARASITE, SWING, RAHHH, ZONE } from '../styles/symbiote/config.js';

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
// a practice court with the play layer: you (SYMBIOTE, team 0) and the listed athletes; positions in feet from the hoop
// you attack: { d (out from the baseline), s (sideways) }; others default to team 1
async function court({ seed = 7, ball = false, at = { d: 25, s: 0 }, others = [] } = {}, fn) {
  const sim = await makeSim({ seed, mode: 'practice', play: true, you: { style: 'symbiote', ball, brain: 'idle' } });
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
const stateOf = (o, id) => o.L.abilities.stateOf(o.p, getAbility(id));
const awaken = (o, who = o.p) => { who.anime.meter.awaken = 1; return o.L.meters.awaken(who); };
const zoneOn = (o, who = o.p) => { who.anime.meter.zone = 1; return o.L.meters.zone(who); };
const symStatuses = (L, q) => (L.status.list ? L.status.list(q) : q.anime?.statuses || []).filter((s) => String(s.source || '').startsWith('symbiote.') || String(s.id || '').startsWith('symbiote.'));

const ragdolled = (o, q) => !!q.down || (o.L.status.list?.(q) || []).some((s) => String(s.id).includes('ragdoll'));
const give = (o, to) => { const H = o.pl.holder(); if (H && H !== to) o.pl.ball.transfer(H, to, 'steal', { force: true, anyPhase: true }); o.run(0.05); };

export const tests = {
  // ---------------------------------------------------------------- TENDRIL DRIBBLE
  async dribbleLatch() {
    return court({ ball: true, at: { d: 40, s: 0 }, others: [{ name: 'Def', d: 33, s: 0 }] }, (o) => {
      const ev = listen(o.sim, ['symbiote:dribble']);
      const x0 = { x: o.p.pos.x, y: o.p.pos.y };
      const r = o.L.activate(o.p, 'a1', {});
      o.run(DRIB.reach + DRIB.latch + DRIB.dash * 0.5);
      const mid = { down: ragdolled(o, o.Def), prot: o.pl.protect.has(o.p, PROT.STEAL)?.kind ?? null };
      o.run(DRIB.dash * 0.5 + DRIB.settle + 0.15);
      const moved = r3(D2(x0, o.p.pos)), st = ev.map((e) => e.stage);
      const ok = r.ok && st.includes('latch') && mid.down && mid.prot === PROT_KIND.DRIBBLE && moved > DRIB.dist * 0.7 && !!o.p.ball
        && Math.abs(cd(o.p, IDS.tendrilDribble) - DRIB.cooldown) < 2.5 && o.G.ok();
      return { ok, r: r.ok || r.reason, st, mid, moved, G: o.G.brief() };
    });
  },
  // nobody in front: it still dribbles (no target needed); i-frames on the defender refuse the latch
  async dribbleAloneAndRefused() {
    const alone = await court({ ball: true, at: { d: 40, s: 0 } }, (o) => {
      const ev = listen(o.sim, ['symbiote:dribble']); const x0 = { x: o.p.pos.x, y: o.p.pos.y };
      const r = o.L.activate(o.p, 'a1', {}); o.run(DRIB.reach + DRIB.latch + DRIB.dash + DRIB.settle + 0.15);
      return { r: r.ok, st: ev.map((e) => e.stage), moved: r3(D2(x0, o.p.pos)), ball: !!o.p.ball };
    });
    const iframes = await court({ ball: true, at: { d: 40, s: 0 }, others: [{ name: 'Def', d: 33, s: 0 }] }, (o) => {
      o.pl.protect.open(o.Def, PROT.STEAL_ABILITY, { dur: 2, kind: PROT_KIND.IFRAME, source: 'test' });
      const ev = listen(o.sim, ['symbiote:dribble']);
      o.L.activate(o.p, 'a1', {}); o.run(DRIB.reach + DRIB.latch + 0.05);
      return { st: ev.map((e) => e.stage), down: ragdolled(o, o.Def) };
    });
    const ok = alone.r && alone.st.includes('free') && alone.moved > DRIB.dist * 0.7 && alone.ball && iframes.st.includes('refused') && !iframes.down;
    return { ok, alone, iframes };
  },

  // ---------------------------------------------------------------- TENDRIL SNATCH
  async snatchHeld() {
    const one = (prot) => court({ at: { d: 30, s: 0 }, others: [{ name: 'Car', d: 25, s: 2, ball: true }] }, (o) => {
      if (prot === 'iframe') o.pl.protect.open(o.Car, PROT.STEAL_ABILITY, { dur: 2, kind: PROT_KIND.IFRAME, source: 'test' });
      if (prot === 'dribble') { o.pl.protect.open(o.Car, PROT.STEAL_ABILITY, { dur: 2, kind: PROT_KIND.DRIBBLE, source: 'test' }); o.pl.protect.open(o.Car, PROT.STEAL, { dur: 2, kind: PROT_KIND.DRIBBLE, source: 'test' }); }
      const ev = listen(o.sim, ['symbiote:snatch']);
      const r = o.L.activate(o.p, 'a1', {}); o.run(SNATCH.reach + SNATCH.reel + 0.1);
      return { r: r.ok || r.reason, st: ev.map((e) => e.stage), holder: o.holder(), G: o.G.ok() };
    });
    const res = { plain: await one(null), iframe: await one('iframe'), dribble: await one('dribble') };
    const ok = res.plain.holder === 'You' && res.plain.st.includes('take') && res.iframe.holder === 'You' && res.dribble.holder === 'Car' && res.dribble.st.includes('ankle')
      && Object.values(res).every((x) => x.G);
    return { ok, res };
  },
  async snatchShot() {
    return court({ at: { d: 18, s: 0 }, others: [{ name: 'Sho', d: 22, s: 2, ball: true }] }, (o) => {
      const s = o.shoot(o.Sho);
      let r = null;
      for (let i = 0; i < 30 && !r?.ok; i++) { o.run(0.03); if (!o.Sho.ball && o.L.check(o.p, 'a1', {}).ok) r = o.L.activate(o.p, 'a1', {}); }
      o.run(SNATCH.reach + SNATCH.reel + 0.1);
      const ok = !!(s.ok || s.buffered) && !!r?.ok && o.holder() === 'You' && o.G.ok();
      return { ok, shot: s.ok || s.reason, r: r ? (r.ok || r.reason) : null, holder: o.holder(), G: o.G.brief() };
    });
  },
  async snatchTooFar() {
    return court({ at: { d: 30, s: 0 }, others: [{ name: 'Car', d: 30 - SNATCH.range - 6, s: 0, ball: true }] }, (o) => {
      const c = o.L.check(o.p, 'a1', {});
      return { ok: !c.ok && c.reason === TOAST.tooFarBall && cd(o.p, IDS.tendrilSnatch) === 0, c: c.reason };
    });
  },

  // ---------------------------------------------------------------- TENDRIL EVADE
  // one steal evaded (the ball kept, a swing toward the rim), then the protection is gone
  async evadeOnce() {
    return court({ ball: true, at: { d: 34, s: 0 }, others: [{ name: 'Th', d: 31, s: 1.5 }] }, (o) => {
      const ev = listen(o.sim, ['symbiote:evade', EV.STEAL]);
      const r = o.L.activate(o.p, 'a2', {}); o.run(0.2);
      const d0 = D2(o.p.pos, o.h);
      o.pl.input.setAim(o.Th, { x: o.p.pos.x, y: o.p.pos.y }); o.pl.input.press(o.Th, ACT.STEAL, {});
      o.run(0.9);
      const swing = ev.find((e) => e.stage === 'swing'), closer = r3(d0 - D2(o.p.pos, o.h));
      const after = { steal: !!o.pl.protect.has(o.p, PROT.STEAL), ab: !!o.pl.protect.has(o.p, PROT.STEAL_ABILITY), runs: o.L.abilities.running(o.p).length };
      const on = ev.find((e) => e.stage === 'on');
      const ok = r.ok && on?.toast === TOAST.evadeOn && !!swing && !!o.p.ball && closer > EVADE.swingDist * 0.6 && !after.steal && !after.ab && after.runs === 0 && o.G.ok();
      return { ok, r: r.ok || r.reason, steals: ev.filter((e) => e.type === EV.STEAL).map((e) => e.result), swing: !!swing, closer, after, G: o.G.brief() };
    });
  },
  // nobody steals: the 4 s run out, nothing used
  async evadeExpires() {
    return court({ ball: true, at: { d: 34, s: 0 } }, (o) => {
      const ev = listen(o.sim, ['symbiote:evade']);
      o.L.activate(o.p, 'a2', {}); o.run(EVADE.dur + 0.2);
      const off = ev.find((e) => e.stage === 'off');
      return { ok: off?.used === false && !o.pl.protect.has(o.p, PROT.STEAL) && symStatuses(o.L, o.p).length === 0, off: !!off };
    });
  },

  // ---------------------------------------------------------------- TENDRIL PULL
  async pullToHolder() {
    const one = (prot) => court({ at: { d: 60, s: 0 }, others: [{ name: 'Car', d: 30, s: 4, ball: true }] }, (o) => {
      if (prot) { o.pl.protect.open(o.Car, PROT.STEAL_ABILITY, { dur: 3, kind: PROT_KIND.DRIBBLE, source: 'test' }); o.pl.protect.open(o.Car, PROT.STEAL, { dur: 3, kind: PROT_KIND.DRIBBLE, source: 'test' }); }
      const ev = listen(o.sim, ['symbiote:pull']);
      const r = o.L.activate(o.p, 'a2', {}); o.run(PULL.reach + 0.8);
      return { r: r.ok || r.reason, st: ev.map((e) => e.stage), near: r3(D2(o.p.pos, o.Car.pos)), holder: o.holder(), G: o.G.ok() };
    });
    const res = { plain: await one(false), dribble: await one(true) };
    const ok = res.plain.st.includes('take') && res.plain.holder === 'You' && res.plain.near < PULL.stopAt + 2 && res.dribble.st.includes('ankle') && res.dribble.holder === 'Car' && res.plain.G && res.dribble.G;
    return { ok, res };
  },
  async pullLoose() {
    return court({ at: { d: 60, s: 0 }, others: [{ name: 'Car', d: 30, s: 4, ball: true }] }, (o) => {
      o.pl.ball.loose(o.Car, { by: o.Car, vel: { x: 0, y: 0, z: 0 }, why: 'deflect' });
      place(o.sim, o.Car, o.Car.pos.x, o.Car.pos.y + 20, 0);
      o.run(0.8);
      const loose = !o.pl.holder();
      const r = o.L.activate(o.p, 'a2', {}); o.run(PULL.reach + 1);
      return { ok: loose && r.ok && o.holder() === 'You' && o.G.ok(), loose, r: r.ok || r.reason, holder: o.holder(), G: o.G.brief() };
    });
  },
  async pullTooFar() {
    return court({ at: { d: 80, s: 0 }, others: [{ name: 'Car', d: 80 - PULL.range - 8, s: 0, ball: true }] }, (o) => {
      const c = o.L.check(o.p, 'a2', {});
      return { ok: !c.ok && c.reason === TOAST.tooFarBall, c: c.reason };
    });
  },

  // ---------------------------------------------------------------- the Awakening WE ARE VENOM
  async awakenSuit() {
    const withBall = await court({ ball: true }, (o) => awaken(o).reason);
    const empty = await court({ ball: false, others: [{ name: 'Car', d: 30, s: 6, ball: true }] }, (o) => {
      const a = awaken(o); o.run(0.1);
      const suit = !!o.pl.forms?.has?.(o.p, 'symbiote.suit');
      o.L.meters.endAwaken(o.p, 'test'); o.run(0.1);
      return { a: a.ok, suit, after: !!o.pl.forms?.has?.(o.p, 'symbiote.suit') };
    });
    return { ok: withBall != null && withBall !== true && empty.a && empty.suit && !empty.after, withBall, empty };
  },

  // ---------------------------------------------------------------- PARASITE / TENDRIL SWING
  async parasiteStuns() {
    return court({ at: { d: 30, s: 0 }, others: [{ name: 'Mate', d: 32, s: 4, team: 0, ball: true }, { name: 'Def', d: 23, s: 0 }] }, (o) => {
      awaken(o); o.run(0.1);
      o.pl.ball.transfer(o.Mate, o.p, 'handoff', { teammate: true, force: true }); o.run(0.05);
      const ev = listen(o.sim, ['symbiote:parasite']);
      const r = o.L.activate(o.p, 'a1', { dir: { x: o.h.dir < 0 ? 1 : -1, y: 0 } }); o.run(PARASITE.reach + 0.1);
      const stunned = o.L.status.hasFlag(o.Def, 'stunned');
      return { ok: r.ok && stunned && ev.some((e) => e.stage === 'stun') && Math.abs(cd(o.p, IDS.parasite) - PARASITE.cooldown) < 2 && o.G.ok(), r: r.ok || r.reason, stunned, st: ev.map((e) => e.stage) };
    });
  },
  async parasiteNobody() {
    return court({ at: { d: 30, s: 0 }, others: [{ name: 'Mate', d: 32, s: 4, team: 0, ball: true }, { name: 'Def', d: 30, s: 20 }] }, (o) => {
      awaken(o); o.run(0.1);
      o.pl.ball.transfer(o.Mate, o.p, 'handoff', { teammate: true, force: true }); o.run(0.05);
      const c = o.L.check(o.p, 'a1', { dir: { x: o.h.dir < 0 ? 1 : -1, y: 0 } });
      return { ok: c.reason === TOAST.enemyFront, c: c.reason };
    });
  },
  async swingToHolder() {
    const near = await court({ at: { d: 40, s: 0 }, others: [{ name: 'Car', d: 22, s: 6, ball: true }] }, (o) => {
      awaken(o); o.run(0.1);
      const ev = listen(o.sim, ['symbiote:swing']);
      const r = o.L.activate(o.p, 'a1', {}); o.run(SWING.reach + 0.6);
      return { r: r.ok || r.reason, st: ev.map((e) => e.stage), d: r3(D2(o.p.pos, o.Car.pos)), holder: o.holder(), G: o.G.ok() };
    });
    const far = await court({ at: { d: 70, s: 0 }, others: [{ name: 'Car', d: 70 - SWING.range - 8, s: 0, ball: true }] }, (o) => { awaken(o); o.run(0.1); return o.L.check(o.p, 'a1', {}).reason; });
    const ok = near.r === true && near.st.includes('arrive') && near.d < SWING.stopAt + 1.5 && near.holder === 'Car' && near.G && far === TOAST.enemyClose;
    return { ok, near, far };
  },

  // ---------------------------------------------------------------- RAHHHHH
  // q14-protect3 (n25): the defenders only flinch through RAHHHHH - its slam refuses ordinary blocks and steals and
  // keeps the run's ability-steal frames; an ability block (a special counter) still meets it
  async rahhhSlamProtected() {
    return court({ at: { d: 30, s: 0 }, others: [{ name: 'Mate', d: 32, s: 4, team: 0, ball: true }, { name: 'D1', d: 22, s: 2 }, { name: 'D2', d: 14, s: -3 }] }, (o) => {
      awaken(o); o.run(0.1);
      o.pl.ball.transfer(o.Mate, o.p, 'handoff', { teammate: true, force: true }); o.run(0.05);
      const pr = probeAt(o.sim, o.p, o.D2);
      const r = o.L.activate(o.p, 'a3', {});
      for (let i = 0; i < 100 && !pr.seen; i++) o.run(0.05);
      o.run(1.5); pr.off();
      const ok = r.ok && pr.seen && pr.ordinaryBlock === 'refused' && refusedOrPunish(pr.ordinarySteal) && pr.abilitySteal === 'refused' && pr.abilityBlock === 'open' && o.G.ok();
      return { ok, r: r.ok || r.reason, probe: pr, G: o.G.brief() };
    });
  },
  async rahhhScores3() {
    return court({ at: { d: 30, s: 0 }, others: [{ name: 'Mate', d: 32, s: 4, team: 0, ball: true }, { name: 'D1', d: 22, s: 2 }, { name: 'D2', d: 14, s: -3 }] }, (o) => {
      awaken(o); o.run(0.1);
      o.pl.ball.transfer(o.Mate, o.p, 'handoff', { teammate: true, force: true }); o.run(0.05);
      const ev = listen(o.sim, ['symbiote:rahhh', EV.BALL_SCORE]);
      const r = o.L.activate(o.p, 'a3', {});
      for (let i = 0; i < 100 && !ev.some((e) => e.type === EV.BALL_SCORE); i++) o.run(0.05);
      o.run(0.8);
      const sc = ev.find((e) => e.type === EV.BALL_SCORE), st = ev.filter((e) => e.stage).map((e) => e.stage);
      const ok = r.ok && st.filter((s) => s === 'cut').length === RAHHH.legs && st.includes('slam') && sc?.pts === RAHHH.pts
        && stateOf(o, IDS.rahhh).uses === 0 && o.pl.reserve.list().length === 0 && symStatuses(o.L, o.p).filter((s) => s.id !== 'symbiote.suit').length <= 1 && o.G.ok();
      return { ok, r: r.ok || r.reason, st, pts: sc?.pts ?? null, uses: stateOf(o, IDS.rahhh).uses, G: o.G.brief() };
    });
  },
  // on the defending half of a match (practice has no halves: the nearest hoop is yours): refused with the official
  // toast, the use kept; on the attacking half the same press passes the check
  async rahhhOwnHalf() {
    const sim = await makeSim({ seed: 7, mode: '1v1', you: { style: 'symbiote', brain: 'idle' }, opp: { brain: 'idle' }, play: true });
    try {
      const p = sim.you, L = sim.layer, E = L.engine, pl = sim.play;
      for (let i = 0; i < 200 && !E.isLive(); i++) sim.run(0.1, null, NO_STOP);
      if (pl.holder() === p) pl.ball.transfer(p, sim.world.athletes.find((a) => a !== p), 'steal', { force: true, anyPhase: true });
      sim.run(0.05, null, NO_STOP);
      p.anime.meter.awaken = 1; const aw = L.meters.awaken(p);
      const dh = E.defendHoop(p), ah = E.attackHoop(p);
      place(sim, p, dh.x + dh.dir * 14, dh.y, 0);
      pl.ball.transfer(pl.holder(), p, 'steal', { force: true, anyPhase: true });
      sim.run(0.05, null, NO_STOP);
      const own = { half: E.half(p), c: L.check(p, 'a3', {}) };
      place(sim, p, ah.x + ah.dir * 30, ah.y, 0);
      const atk = { half: E.half(p), c: L.check(p, 'a3', {}) };
      const uses = L.abilities.stateOf(p, getAbility(IDS.rahhh)).uses;
      const ok = aw.ok && !!p.ball && own.half === 'defend' && own.c.reason === TOAST.tooFarHoop && atk.half === 'attack' && atk.c.ok && uses === RAHHH.uses;
      return { ok, aw: aw.ok || aw.reason, own: { half: own.half, r: own.c.reason }, atk: { half: atk.half, r: atk.c.ok || atk.c.reason }, uses };
    } finally { sim.dispose(); }
  },

  // ---------------------------------------------------------------- Zone DARKNESS
  async zoneMods() {
    return court({ ball: true, at: { d: 30, s: 0 } }, (o) => {
      const z = zoneOn(o); o.run(0.1);
      const mods = () => o.pl.mods.list(o.p).filter((m) => m.source === IDS.zone);
      const caps = Object.keys(mods()[0]?.caps || {}).map((k) => k.replace(/^pp[.]/, ''));
      o.L.meters.endZone(o.p, 'test'); o.run(0.1);
      const ok = z.ok && ['move.ballRun', 'dunk.maxD', 'dribble.charges'].every((k) => caps.includes(k)) && mods().length === 0 && ZONE.dribbles === 1;
      return { ok, caps };
    });
  },

  // ---------------------------------------------------------------- no leak
  async noLeakPull() {
    return court({ at: { d: 60, s: 0 }, others: [{ name: 'Car', d: 30, s: 4, ball: true }] }, (o) => {
      zoneOn(o); o.run(0.1);
      o.L.activate(o.p, 'a2', {}); o.run(PULL.reach + 0.1);
      o.L.cleanupSource(o.p, 'leave'); o.L.meters.endZone(o.p, 'test'); o.L.unequip(o.p);
      o.run(0.5);
      const res = { mods: o.pl.mods.list(o.p).length, statuses: symStatuses(o.L, o.p).length, runs: o.L.abilities.running(o.p).length,
        tethers: (o.pl.tether?.list?.() || []).filter((T) => String(T.source || '').startsWith('symbiote.')).length };
      return { ok: Object.values(res).every((v) => v === 0) && o.G.ok(), res };
    });
  },
  async noLeakRahhh() {
    return court({ at: { d: 30, s: 0 }, others: [{ name: 'Mate', d: 32, s: 4, team: 0, ball: true }] }, (o) => {
      awaken(o); o.run(0.1);
      o.pl.ball.transfer(o.Mate, o.p, 'handoff', { teammate: true, force: true }); o.run(0.05);
      o.L.activate(o.p, 'a3', {}); o.run(0.25 + RAHHH.leg * 1.5);
      o.L.cleanupSource(o.p, 'leave'); o.L.meters.endAwaken(o.p, 'test'); o.L.unequip(o.p);
      o.run(0.6);
      const res = { reserved: o.pl.reserve.list().length, mods: o.pl.mods.list(o.p).length, statuses: symStatuses(o.L, o.p).length, runs: o.L.abilities.running(o.p).length, forms: (o.pl.forms?.of?.(o.p) || []).length };
      return { ok: Object.values(res).every((v) => v === 0) && o.G.ok(), res };
    });
  },
};
void give; void SWING;
