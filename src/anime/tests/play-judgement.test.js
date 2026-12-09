// JUDGEMENT on the play layer (request 12 §18; docs/anime/judgement.md): Judgement Dribble (the man beside him goes
// down, a teammate never, he keeps the ball) and its follow-up Judgement Drive (left, right, a long launch), Judgement
// Swap (the holder stunned, the ball loose; a dribbler is safe), Gavel Strike (the sideways teleport and a real shot;
// near the rim the gavel dunk), Gavel Slam (the holder ragdolls and drops it - a protected dribble does not save him),
// Thunder Call (every opponent down 5 s; once), Guilty (the vote: a jury, a verdict that moves the ball once or not at
// all; a juror who leaves does not stall it; nothing left after), JUSTICE (cooldowns of men in range run slow, never
// stacked, gone out of range; an ankle-breaker punished sometimes), a borrowed moveset and the no-leak sweep. Every
// test guards the ball's integrity.
//   node tools/anime-test.mjs play-judgement
import { makeSim } from './harness.js';
import { cooldownKey } from '../core/ability.js';
import { EV, PROT, PROT_KIND, CAUSE as ANKLE_CAUSE } from '../play/contracts.js';
import '../styles/judgement/index.js';
import { IDS, TOAST, JDRIB, JDRIVE, SWAP, STRIKE, SLAM, THUNDER, GUILTY, ZONE, STATUS } from '../styles/judgement/config.js';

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
  const sim = await makeSim({ seed, mode: 'practice', play: true, you: { style: 'judgement', ball, brain: 'idle' } });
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
const fallen = (o, q) => !!q.down || (o.L.status.list?.(q) || []).some((s) => s.id === 'play.ragdoll');
const stunned = (o, q, id) => (o.L.status.list?.(q) || []).some((s) => s.id === id);
const waitFor = (o, pred, s = 3) => { for (let i = 0; i < s * 60 && !pred(); i++) o.run(1 / 60); return pred(); };
const cdEntries = (o, q) => (o.pl.time.list(q) || []).filter((e) => e.source === IDS.zone);
const DRIB_T = JDRIB.bounce + JDRIB.strike + 0.15;

export const tests = {
  // ---------------------------------------------------------------- JUDGEMENT DRIBBLE + JUDGEMENT DRIVE
  async judgementDribble() {
    return court({ ball: true, at: { d: 30, s: 0 }, others: [{ name: 'Def', d: 25, s: 2 }, { name: 'Mate', d: 33, s: -3, team: 0 }] }, (o) => {
      const ev = listen(o.sim, ['judgement:dribble', 'judgement:drive']);
      const r = o.L.activate(o.p, 'a1', {}); o.run(DRIB_T);
      const hit = fallen(o, o.Def), mate = fallen(o, o.Mate), ball = !!o.p.ball, slot = o.L.abilities.current(o.p, 'a1');
      const d0 = o.hd();
      const r2 = o.L.activate(o.p, 'a1', {}); o.run(JDRIVE.side * 2 + JDRIVE.gather + JDRIVE.launch + 0.3);
      const closer = d0 - o.hd(), st = ev.map((e) => `${e.type.split(':')[1]}.${e.stage}`);
      const ok = r.ok && hit && !mate && ball && slot === IDS.judgementDrive && r2.ok && closer > JDRIVE.dist - 6 && !!o.p.ball
        && Math.abs(cd(o.p, IDS.judgementDribble) - (JDRIB.cooldown - DRIB_T - 0.8)) < 3 && o.G.ok();
      return { ok, r: r.ok || r.reason, hit, mate, ball, slot, r2: r2.ok || r2.reason, closer: r3(closer), st, cd: cd(o.p, IDS.judgementDribble), G: o.G.brief() };
    });
  },

  // ---------------------------------------------------------------- JUDGEMENT SWAP
  // the holder is stunned 2 s and the ball goes loose; a holder dribbling when it lands is safe
  async judgementSwap() {
    const hit = await court({ at: { d: 22, s: 0 }, others: [{ name: 'Car', d: 32, s: 3, ball: true }] }, (o) => {
      const ev = listen(o.sim, ['judgement:swap']);
      const r = o.L.activate(o.p, 'a1', {}); o.run(SWAP.cast + 0.15);
      const st = ev.map((e) => e.stage), s = stunned(o, o.Car, STATUS.swap);
      o.run(SWAP.stun + 0.3);
      const ok = r.ok && st.includes('hit') && s && !o.Car.ball && !stunned(o, o.Car, STATUS.swap) && Math.abs(cd(o.p, IDS.judgementSwap) - SWAP.cooldown) < 3 && o.G.ok();
      return { ok, r: r.ok || r.reason, st, s, carBall: !!o.Car.ball, G: o.G.brief() };
    });
    const dribbling = await court({ at: { d: 22, s: 0 }, others: [{ name: 'Car', d: 32, s: 3, ball: true }] }, (o) => {
      const ev = listen(o.sim, ['judgement:swap']);
      const r = o.L.activate(o.p, 'a1', {});
      o.run(SWAP.cast - 0.1);
      o.pl.dribble.evade(o.Car, { dir: 'left' });
      o.run(0.25);
      const st = ev.map((e) => e.stage);
      return { ok: r.ok && st.includes('dribbling') && !st.includes('hit') && !!o.Car.ball && o.G.ok(), r: r.ok || r.reason, st, carBall: !!o.Car.ball, G: o.G.brief() };
    });
    return { ok: hit.ok && dribbling.ok, hit, dribbling };
  },

  // ---------------------------------------------------------------- GAVEL STRIKE (shot / dunk)
  // from 20 ft: a sideways teleport of about 5.5 ft, then a real shot leaves his hand; inside 15 ft: the teleport to
  // the hoop and the finish (+2 when it goes in); the cooldown
  async gavelStrike() {
    const shot = await court({ ball: true, at: { d: 20, s: 0 }, others: [{ name: 'Def', d: 26, s: 8 }] }, (o) => {
      const ev = listen(o.sim, ['judgement:strike', EV.BALL_RELEASE]);
      const y0 = o.p.pos.y, r = o.L.activate(o.p, 'a2', {});
      waitFor(o, () => ev.some((e) => e.type === EV.BALL_RELEASE), 3);
      const st = ev.filter((e) => e.type === 'judgement:strike').map((e) => e.stage), side = Math.abs(o.p.pos.y - y0), rel = ev.some((e) => e.type === EV.BALL_RELEASE && e.kind === 'shot');
      const ok = r.ok && ['gather', 'blink', 'swing', 'release'].every((s) => st.includes(s)) && side > STRIKE.side - 1.5 && rel && Math.abs(cd(o.p, IDS.gavelStrike) - STRIKE.cooldown) < 4 && o.G.ok();
      return { ok, r: r.ok || r.reason, st, side: r3(side), rel, G: o.G.brief() };
    });
    const dunk = await court({ ball: true, at: { d: 12, s: 3 } }, (o) => {
      const ev = listen(o.sim, ['judgement:strike', EV.BALL_SCORE]);
      const r = o.L.activate(o.p, 'a2', {});
      waitFor(o, () => ev.some((e) => e.type === EV.BALL_SCORE), 4);
      const st = ev.filter((e) => e.type === 'judgement:strike').map((e) => e.stage), scored = ev.some((e) => e.type === EV.BALL_SCORE);
      return { ok: r.ok && st.includes('toss') && st.includes('dunk') && scored && o.G.ok(), r: r.ok || r.reason, st, scored, G: o.G.brief() };
    });
    return { ok: shot.ok && dunk.ok, shot, dunk };
  },

  // ---------------------------------------------------------------- GAVEL SLAM
  // the holder within reach ragdolls and drops the ball even inside a protected dribble window (steal immunity does not
  // stop it); a man out of reach is untouched
  async gavelSlam() {
    return court({ at: { d: 24, s: 0 }, others: [{ name: 'Car', d: 30, s: 2, ball: true }, { name: 'Far', d: 24, s: 18 }] }, (o) => {
      const ev = listen(o.sim, ['judgement:slam']);
      o.pl.protect.open(o.Car, PROT.STEAL, { kind: PROT_KIND.DRIBBLE, dur: 2, source: 'test' });
      o.pl.protect.open(o.Car, PROT.STEAL_ABILITY, { kind: PROT_KIND.DRIBBLE, dur: 2, source: 'test' });
      const r = o.L.activate(o.p, 'a2', {}); o.run(SLAM.raise + SLAM.jump + 0.2);
      const st = ev.map((e) => e.stage), down = fallen(o, o.Car), far = fallen(o, o.Far);
      const ok = r.ok && st.includes('impact') && st.includes('hit') && down && !o.Car.ball && !far && o.G.ok();
      return { ok, r: r.ok || r.reason, st, down, carBall: !!o.Car.ball, far, G: o.G.brief() };
    });
  },

  // ---------------------------------------------------------------- THUNDER CALL
  // awakened (with or without the ball): every opponent ragdolled 5 s, the holder loses it; a teammate untouched; once
  async thunderCall() {
    const nb = await court({ ball: true, at: { d: 22 } }, (o) => { const a = awaken(o); return a?.ok ?? false; });
    const run = await court({ at: { d: 22 }, others: [{ name: 'Car', d: 40, s: 4, ball: true }, { name: 'Opp', d: 10, s: -12 }, { name: 'Mate', d: 30, s: 8, team: 0 }] }, (o) => {
      const aw = awaken(o); o.run(0.1);
      const r = o.L.activate(o.p, 'a1', {}); o.run(THUNDER.charge + THUNDER.rise + 0.2);
      const all = fallen(o, o.Car) && fallen(o, o.Opp), mate = fallen(o, o.Mate), lost = !o.Car.ball;
      o.run(3.5);
      const still = fallen(o, o.Car) && fallen(o, o.Opp);
      o.run(2.5);
      const again = o.L.check(o.p, 'a1', {});
      const ok = !!aw?.ok && r.ok && all && !mate && lost && still && !again.ok && o.G.ok();
      return { ok, aw: aw?.ok ?? aw?.reason, r: r.ok || r.reason, all, mate, lost, still, again: again.reason, G: o.G.brief() };
    });
    return { ok: nb === true && run.ok, nb, run };
  },

  // ---------------------------------------------------------------- GUILTY (the vote)
  // a jury of four (two of each team besides the parties): the vote opens, every juror votes once, the verdict moves the
  // ball once (GUILTY) or not at all (NOT GUILTY); the reservation and the challenge are gone after; refused without an
  // enemy holder
  async guilty() {
    const none = await court({ at: { d: 22 } }, (o) => { awaken(o); o.run(0.1); return o.L.check(o.p, 'a3', {}).reason; });
    const runs = [];
    for (const seed of [7, 8, 9, 10]) {
      runs.push(await court({ seed, at: { d: 22 }, others: [{ name: 'Car', d: 34, s: 3, ball: true }, { name: 'M1', d: 30, s: 14, team: 0 }, { name: 'M2', d: 12, s: -10, team: 0 }, { name: 'O1', d: 40, s: -14 }, { name: 'O2', d: 14, s: 12 }] }, (o) => {
        awaken(o); o.run(0.1);
        const ev = listen(o.sim, ['judgement:guilty', 'challenge:input']);
        const r = o.L.activate(o.p, 'a3', {});
        o.run(GUILTY.call + 0.1);
        const open = !!o.pl.challenge.of(o.M1), resv = !!o.pl.reserve.of(o.Car);
        waitFor(o, () => ev.some((e) => e.type === 'judgement:guilty' && e.stage === 'verdict'), GUILTY.vote + 2);
        o.run(GUILTY.verdict + 0.3);
        const V = ev.find((e) => e.type === 'judgement:guilty' && e.stage === 'verdict'), votes = ev.filter((e) => e.type === 'challenge:input').length;
        const holderNow = o.p.ball ? 'judgement' : o.Car.ball ? 'car' : 'other';
        const right = V && (V.verdict === 'guilty' ? holderNow === 'judgement' && V.took : holderNow === 'car');
        const clean = !o.pl.challenge.of(o.M1) && !o.pl.reserve.of(o.Car) && !o.pl.reserve.of(o.p);
        return { ok: r.ok && open && resv && !!V && votes === 4 && right && clean && o.G.ok(), r: r.ok || r.reason, open, resv, verdict: V?.verdict, coin: V?.coin, counts: V?.counts, votes, holderNow, clean, G: o.G.brief() };
      }));
    }
    const verdicts = runs.map((x) => x.verdict);
    return { ok: none === TOAST.noHolder && runs.every((x) => x.ok), none, verdicts, runs };
  },
  // a juror who leaves mid-vote is dropped; the vote still ends by its deadline; 1v1: the two parties are the jury
  async guiltyLeaver() {
    const leave = await court({ at: { d: 22 }, others: [{ name: 'Car', d: 34, s: 3, ball: true }, { name: 'J', d: 30, s: 14, team: 0 }] }, (o) => {
      awaken(o); o.run(0.1);
      const ev = listen(o.sim, ['judgement:guilty']);
      const r = o.L.activate(o.p, 'a3', {}); o.run(GUILTY.call + 0.05);
      o.sim.world.athletes.splice(o.sim.world.athletes.indexOf(o.J), 1);
      const ended = waitFor(o, () => ev.some((e) => e.stage === 'verdict' || e.stage === 'cancel'), GUILTY.vote + 2);
      o.run(GUILTY.verdict + 0.3);
      const st = ev.map((e) => e.stage);
      return { ok: r.ok && ended && !o.pl.reserve.of(o.p) && !o.pl.challenge.list().length && o.G.ok(), r: r.ok || r.reason, st, G: o.G.brief() };
    });
    const duel = await court({ at: { d: 22 }, others: [{ name: 'Car', d: 34, s: 3, ball: true }] }, (o) => {
      awaken(o); o.run(0.1);
      const ev = listen(o.sim, ['judgement:guilty']);
      const r = o.L.activate(o.p, 'a3', {});
      waitFor(o, () => ev.some((e) => e.stage === 'verdict'), GUILTY.call + GUILTY.vote + 2);
      const V = ev.find((e) => e.stage === 'verdict'), jury = ev.find((e) => e.stage === 'vote')?.jury || [];
      return { ok: r.ok && !!V && jury.length === 2 && jury.includes(o.p) && jury.includes(o.Car) && o.G.ok(), r: r.ok || r.reason, verdict: V?.verdict, coin: V?.coin, jury: jury.map((q) => q.name), G: o.G.brief() };
    });
    return { ok: leave.ok && duel.ok, leave, duel };
  },

  // ---------------------------------------------------------------- JUSTICE
  // an opponent in range cools down slower (one 'cooldowns' entry at 0.8, never two); out of range: none; ankle-breaks
  // of Judgement are each answered once (punished or spared, seeded); all gone at the end
  async zone() {
    return court({ at: { d: 22 }, others: [{ name: 'Near', d: 30, s: 4, style: 'flash' }, { name: 'Far', d: 22, s: 40 }] }, (o) => {
      const z = zoneOn(o); o.run(0.6);
      const near = cdEntries(o, o.Near), far = cdEntries(o, o.Far), scale = o.pl.time.scaleOf(o.Near, 'cooldowns'), moveScale = o.pl.time.scaleOf(o.Near, 'move');
      o.run(2);
      const stillOne = cdEntries(o, o.Near).length;
      place(o.sim, o.Near, o.Near.pos.x, o.Near.pos.y + 40, 0); o.run(0.8);
      const gone = cdEntries(o, o.Near).length;
      place(o.sim, o.Near, o.p.pos.x + 3, o.p.pos.y, 0); o.run(0.3);
      const ev = listen(o.sim, ['judgement:zone']);
      let downs = 0;
      for (let i = 0; i < 6; i++) {
        const t = o.pl.ankle.trigger(o.p, o.Near, { cause: ANKLE_CAUSE.ABILITY_ANKLE, dir: { x: 1, y: 0 }, down: 0.3 });
        if (t?.ok) downs++;
        o.run(2.5);
        place(o.sim, o.Near, o.p.pos.x + 3, o.p.pos.y, 0); o.run(0.1);
      }
      const answers = ev.filter((e) => e.stage === 'punish' || e.stage === 'spared' || e.stage === 'refused'), pun = ev.filter((e) => e.stage === 'punish').length;
      o.L.meters.endZone(o.p, 'test'); o.run(0.1);
      const left = o.pl.time.all ? o.pl.time.all().filter((e) => e.source === IDS.zone).length : cdEntries(o, o.Near).length;
      const ok = !!z?.ok && near.length === 1 && !far.length && Math.abs(scale - ZONE.cdScale) < 1e-9 && moveScale === 1 && stillOne === 1 && gone === 0 && downs > 0 && answers.length === downs && left === 0 && o.G.ok();
      return { ok, z: z?.ok ?? z?.reason, near: near.length, far: far.length, scale, moveScale, stillOne, gone, downs, answers: answers.length, pun, left, G: o.G.brief() };
    });
  },

  // ---------------------------------------------------------------- a borrowed moveset
  async moveset() {
    return court({ others: [{ name: 'Bor', d: 26, s: 8, team: 0, ball: true, style: 'flash' }, { name: 'Def', d: 22, s: 9 }] }, (o) => {
      const q = o.Bor;
      const set = o.L.moveset?.set?.(q, 'judgement', { source: 'test.borrow', by: q, dur: 20 });
      o.run(0.05);
      const a1 = o.L.abilities.current(q, 'a1');
      const r = o.L.activate(q, 'a1', {}); o.run(DRIB_T);
      const def = fallen(o, o.Def), ball = !!q.ball, follow = o.L.abilities.current(q, 'a1');
      o.L.moveset.end(q, 'test'); o.run(0.05);
      const ok = !!set?.ok && a1 === IDS.judgementDribble && r.ok && def && ball && follow === IDS.judgementDrive && o.G.ok();
      return { ok, set: set?.ok ?? set?.reason, a1, r: r.ok || r.reason, def, ball, follow, G: o.G.brief() };
    });
  },

  // ---------------------------------------------------------------- nothing left behind
  // the Zone, a trial and a gavel cut short by leaving: no time entries, reservations, challenges, forms or effects
  async noLeak() {
    return court({ at: { d: 22 }, others: [{ name: 'Car', d: 30, s: 3, ball: true }, { name: 'J', d: 40, s: 8, team: 0 }] }, (o) => {
      zoneOn(o); awaken(o); o.run(0.3);
      o.L.activate(o.p, 'a3', {}); o.run(GUILTY.call + 0.3);                  // Guilty, mid-vote
      o.L.cleanupSource(o.p, 'leave'); o.L.meters.endZone(o.p, 'test'); o.L.meters.endAwaken(o.p, 'test');
      o.run(GUILTY.vote + 2);
      const left = {
        time: (o.pl.time.all?.() || []).filter((e) => String(e.source || '').startsWith('judgement.')).length,
        resv: !!o.pl.reserve.of(o.p) || !!o.pl.reserve.of(o.Car), ch: o.pl.challenge.list().length,
        forms: (o.pl.forms.all?.() || []).filter((F) => String(F.source || '').startsWith('judgement.')).length,
        dark: (o.L.visibility.effectsFor(o.Car) || []).filter((e) => e.source === IDS.guilty).length,
      };
      const ok = !left.time && !left.resv && !left.ch && !left.forms && !left.dark && o.G.ok();
      return { ok, left, G: o.G.brief() };
    });
  },
};
