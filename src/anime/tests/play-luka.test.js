// LUKA on the play layer (request 12 §23; docs/anime/luka.md): Isolation (the defender in front goes down, a teammate
// never; then C Stepback and V Magic Drive at once), Stepback (back and up into a real shot whose caps are gone at the
// release), Magic Drive (close: the play layer's finish; farther: C Floater, V Magic Sneak Pass), Floater, Magic Sneak
// Pass (the one ball to the open teammate, nothing intercepts it), Luka Illusion (opponents at half speed, no shot or
// dribble for him, then everybody it slowed goes back to where he stood), the Full Pass (back court) and the Bounce
// Pass (front court, a real floor contact) that knock down the man on their way, the Awakening (needs the ball), Luka
// Trick (once; off the ball it steals), Fake and Stepback after it, Luka Vision (the holder on our half is robbed),
// LUKA MAGIC (a dribble pushes and stuns the man in front), a borrowed moveset and the no-leak sweep. Every test guards
// the ball's integrity.
//   node tools/anime-test.mjs play-luka
import { makeSim } from './harness.js';
import { cooldownKey } from '../core/ability.js';
import { EV } from '../play/contracts.js';
import { P } from '../parity/index.js';
import '../styles/luka/index.js';
import { IDS, TOAST, ISO, STEP, DRIVE, FLOAT, SNEAK, ILLUS, FULL, BOUNCE, TRICK, FAKE, VISION, ZONE, STATUS } from '../styles/luka/config.js';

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
// a practice court with the play layer: you (LUKA, team 0) and the listed athletes; positions in feet from the hoop
// you attack: { d (out from the baseline), s (sideways) }; others default to team 1
async function court({ seed = 7, ball = false, at = { d: 30, s: 0 }, others = [] } = {}, fn) {
  const sim = await makeSim({ seed, mode: 'practice', play: true, you: { style: 'luka', ball, brain: 'idle' } });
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
const slotId = (o, slot, q = o.p) => o.L.abilities.current(q, slot);
const mine = (o, q) => (o.pl.mods.list(q) || []).filter((m) => String(m.source || '').startsWith('luka.'));
const fallen = (o, q) => !!q.down || (o.L.status.list?.(q) || []).some((s) => s.id === 'play.ragdoll');
const slowed = (o, q) => (o.pl.time.list(q) || []).some((e) => e.source === IDS.illusion && Math.abs(e.scale - ILLUS.scale) < 1e-9);
const three = () => P('shoot.range.three');
const waitFor = (o, pred, s = 3) => { for (let i = 0; i < s * 60 && !pred(); i++) o.run(1 / 60); return pred(); };
const ISO_T = ISO.read + ISO.hesi + ISO.cross + ISO.threat + ISO.pull + 0.1;
const DRIVE_T = DRIVE.hesi + DRIVE.burst + DRIVE.settle + 0.05;
const isolate = (o) => { const r = o.L.activate(o.p, 'a1', {}); o.run(ISO_T); return r; };

export const tests = {
  // ---------------------------------------------------------------- ISOLATION
  // the defender in front goes down, the teammate beside him never; he keeps the ball; C holds Stepback and V Magic
  // Drive at once; 60 s cooldown; without the ball it is refused with the game's toast
  async isolation() {
    const run = await court({ ball: true, at: { d: 28, s: 0 }, others: [{ name: 'Def', d: 23, s: 1 }, { name: 'Mate', d: 25, s: -4, team: 0 }] }, (o) => {
      const ev = listen(o.sim, ['luka:iso']);
      const r = isolate(o), st = ev.map((e) => e.stage);
      const ok = r.ok && fallen(o, o.Def) && !fallen(o, o.Mate) && !!o.p.ball && ['read', 'hesi', 'cross', 'threat', 'pull', 'hit', 'end'].every((s) => st.includes(s))
        && slotId(o, 'a1') === IDS.stepback && slotId(o, 'a2') === IDS.magicDrive && Math.abs(cd(o.p, IDS.isolation) - ISO.cooldown) < 2 && o.G.ok();
      return { ok, r: r.ok || r.reason, def: fallen(o, o.Def), mate: fallen(o, o.Mate), st, a1: slotId(o, 'a1'), a2: slotId(o, 'a2'), cd: cd(o.p, IDS.isolation), G: o.G.brief() };
    });
    const none = await court({ at: { d: 28 }, others: [{ name: 'Car', d: 40, ball: true }] }, (o) => o.L.check(o.p, 'a1', {}).reason);
    return { ok: run.ok && none === TOAST.noBall, run, none };
  },

  // ---------------------------------------------------------------- STEPBACK
  // after Isolation: two hops back (farther from the rim), a real shot released; its caps are gone after the release
  async stepback() {
    return court({ ball: true, at: { d: 19, s: 4 }, others: [{ name: 'Def', d: 14, s: 4 }] }, (o) => {
      isolate(o);
      const d0 = o.hd(), ev = listen(o.sim, ['luka:step', EV.BALL_RELEASE]);
      const r = o.L.activate(o.p, 'a1', {});
      waitFor(o, () => ev.some((e) => e.type === EV.BALL_RELEASE), 2);
      const back = o.hd() - d0, rel = ev.some((e) => e.type === EV.BALL_RELEASE && e.who === o.p), st = ev.filter((e) => e.type === 'luka:step').map((e) => e.stage);
      o.run(0.1);
      const left = (o.L.status.list?.(o.p) || []).filter((s) => s.id === STATUS.step).length;
      const ok = r.ok && back > 4 && rel && st.includes('release') && !left && o.G.ok();
      return { ok, r: r.ok || r.reason, back: r3(back), rel, st, left, G: o.G.brief() };
    });
  },

  // ---------------------------------------------------------------- MAGIC DRIVE
  // close: the burst ends at the rim and the play layer's finish takes it; farther: C Floater and V Magic Sneak Pass
  async magicDrive() {
    const close = await court({ ball: true, at: { d: 16, s: 3 }, others: [{ name: 'Def', d: 12, s: 3 }] }, (o) => {
      isolate(o);
      const ev = listen(o.sim, ['luka:drive', EV.BALL_RELEASE, EV.BALL_SCORE]);
      const d0 = o.hd(), r = o.L.activate(o.p, 'a2', {});
      o.run(DRIVE_T); const d1 = o.hd();
      waitFor(o, () => ev.some((e) => e.type === EV.BALL_RELEASE), 2);
      const fin = ev.find((e) => e.stage === 'finish');
      return { ok: r.ok && d0 - d1 > 6 && !!fin?.finish?.ok && ev.some((e) => e.type === EV.BALL_RELEASE) && o.G.ok(), r: r.ok || r.reason, closer: r3(d0 - d1), fin: fin?.finish, G: o.G.brief() };
    });
    const far = await court({ ball: true, at: { d: 40, s: 3 }, others: [{ name: 'Def', d: 35, s: 3 }] }, (o) => {
      isolate(o);
      const d0 = o.hd(), r = o.L.activate(o.p, 'a2', {});
      o.run(DRIVE_T);
      return { ok: r.ok && d0 - o.hd() > DRIVE.dist - 3 && !!o.p.ball && slotId(o, 'a1') === IDS.floater && slotId(o, 'a2') === IDS.sneakPass && o.G.ok(), r: r.ok || r.reason, closer: r3(d0 - o.hd()), a1: slotId(o, 'a1'), a2: slotId(o, 'a2'), G: o.G.brief() };
    });
    return { ok: close.ok && far.ok, close, far };
  },

  // ---------------------------------------------------------------- FLOATER and MAGIC SNEAK PASS
  // the floater is a real shot (its caps gone at the release); the sneak pass gives the ONE ball to the open teammate
  // past a defender standing in the lane (nothing intercepts it)
  async floaterAndSneak() {
    const fl = await court({ ball: true, at: { d: 40, s: 3 }, others: [{ name: 'Def', d: 35, s: 3 }] }, (o) => {
      isolate(o); o.L.activate(o.p, 'a2', {}); o.run(DRIVE_T);
      const ev = listen(o.sim, ['luka:float', EV.BALL_RELEASE]);
      const r = o.L.activate(o.p, 'a1', {});
      waitFor(o, () => ev.some((e) => e.type === EV.BALL_RELEASE), 2); o.run(0.1);
      const left = (o.L.status.list?.(o.p) || []).filter((s) => s.id === STATUS.float).length;
      return { ok: r.ok && ev.some((e) => e.type === EV.BALL_RELEASE && e.who === o.p) && !left && o.G.ok(), r: r.ok || r.reason, left, G: o.G.brief() };
    });
    const sn = await court({ ball: true, at: { d: 40, s: 3 }, others: [{ name: 'Def', d: 35, s: 3 }, { name: 'Mate', d: 12, s: -10, team: 0 }, { name: 'Lane', d: 18, s: -4 }] }, (o) => {
      isolate(o); o.L.activate(o.p, 'a2', {}); o.run(DRIVE_T);
      const a2 = slotId(o, 'a2'), ev = listen(o.sim, ['luka:sneak', EV.PASS_INTERCEPT]);
      const r = o.L.activate(o.p, 'a2', {});
      waitFor(o, () => !!o.Mate.ball || !!o.Lane.ball, 3);
      return { ok: a2 === IDS.sneakPass && r.ok && !!o.Mate.ball && !o.Lane.ball && !ev.some((e) => e.type === EV.PASS_INTERCEPT) && o.G.ok(), a2, r: r.ok || r.reason, mate: !!o.Mate.ball, lane: !!o.Lane.ball, G: o.G.brief() };
    });
    return { ok: fl.ok && sn.ok, fl, sn };
  },

  // ---------------------------------------------------------------- LUKA ILLUSION
  // opponents run at half speed for 5 s (a teammate never); he can neither shoot nor dribble; then each one it slowed
  // goes back to where he stood when it began
  async illusion() {
    return court({ ball: true, at: { d: 30, s: 0 }, others: [{ name: 'Opp', d: 22, s: 6 }, { name: 'Mate', d: 18, s: -8, team: 0 }] }, (o) => {
      const ev = listen(o.sim, ['luka:illusion']);
      const at0 = { x: o.Opp.pos.x, y: o.Opp.pos.y };
      const r = o.L.activate(o.p, 'a2', {});
      o.run(ILLUS.cast + 0.2);
      const slow = slowed(o, o.Opp), mateSlow = slowed(o, o.Mate);
      const shot = o.pl.shoot.begin(o.p, { aim: { x: o.h.x, y: o.h.y }, hold: true, dir: { x: 0, y: 0 } });
      const drib = o.pl.dribble.evade(o.p, { dir: 'left' });
      const pass = slotId(o, 'a2');
      // he moves off while he is slow (8 ft over a second)
      for (let i = 0; i < 60; i++) { place(o.sim, o.Opp, at0.x + (8 * i) / 60, at0.y, 0); o.run(1 / 60); }
      const moved = Math.hypot(o.Opp.pos.x - at0.x, o.Opp.pos.y - at0.y);
      o.run(ILLUS.dur + ILLUS.restore);
      const back = Math.hypot(o.Opp.pos.x - at0.x, o.Opp.pos.y - at0.y), st = ev.map((e) => e.stage);
      const ok = r.ok && slow && !mateSlow && !shot.ok && !drib.ok && (pass === IDS.bouncePass || pass === IDS.fullPass) && moved > 6 && back < 1.5
        && st.includes('restore') && st.includes('end') && !slowed(o, o.Opp) && !mine(o, o.p).length && !!o.p.ball && Math.abs(cd(o.p, IDS.illusion) - ILLUS.cooldown) < 7 && o.G.ok();
      return { ok, r: r.ok || r.reason, slow, mateSlow, shot: shot.ok || shot.reason, drib: drib.ok || drib.reason, pass, moved: r3(moved), back: r3(back), st, G: o.G.brief() };
    });
  },

  // ---------------------------------------------------------------- MAGIC FULL PASS / MAGIC BOUNCE PASS
  // in his back court the Illusion's pass is the Full Pass, in front the Bounce Pass (a real floor contact); either
  // reaches the teammate, and the opponent on its path goes down instead of intercepting it
  async illusionPasses() {
    const full = await court({ ball: true, at: { d: three() + 22, s: 0 }, others: [{ name: 'Mate', d: 10, s: 0, team: 0 }, { name: 'Lane', d: three() + 4, s: 0 }] }, (o) => {
      o.L.activate(o.p, 'a2', {}); o.run(ILLUS.cast + 0.1);
      const a2 = slotId(o, 'a2'), ev = listen(o.sim, ['luka:pass', EV.PASS_INTERCEPT]);
      const r = o.L.activate(o.p, 'a2', {});
      waitFor(o, () => !!o.Mate.ball, 3);
      return { ok: a2 === IDS.fullPass && r.ok && !!o.Mate.ball && fallen(o, o.Lane) && !ev.some((e) => e.type === EV.PASS_INTERCEPT) && o.G.ok(), a2, r: r.ok || r.reason, mate: !!o.Mate.ball, lane: fallen(o, o.Lane), G: o.G.brief() };
    });
    const bounce = await court({ ball: true, at: { d: 24, s: -12 }, others: [{ name: 'Mate', d: 8, s: 14, team: 0 }, { name: 'Lane', d: 18, s: 0 }] }, (o) => {
      o.L.activate(o.p, 'a2', {}); o.run(ILLUS.cast + 0.1);
      const a2 = slotId(o, 'a2'), ev = listen(o.sim, ['luka:pass', EV.PASS_INTERCEPT]);
      const r = o.L.activate(o.p, 'a2', {});
      waitFor(o, () => !!o.Mate.ball, 3);
      const bnc = ev.find((e) => e.stage === 'bounce');
      return { ok: a2 === IDS.bouncePass && r.ok && !!o.Mate.ball && !!bnc && !ev.some((e) => e.type === EV.PASS_INTERCEPT) && o.G.ok(), a2, r: r.ok || r.reason, mate: !!o.Mate.ball, bounce: !!bnc, lane: fallen(o, o.Lane), G: o.G.brief() };
    });
    return { ok: full.ok && bounce.ok, full, bounce };
  },

  // ---------------------------------------------------------------- the Awakening, LUKA TRICK, FAKE AND STEPBACK
  // the Awakening needs the ball; Trick drops the man in front (once); then standing, C is Fake and Stepback: a real
  // shot (once); off the ball Trick reaches the holder and takes it
  async trick() {
    const nb = await court({ at: { d: 28 }, others: [{ name: 'Car', d: 40, ball: true }] }, (o) => { const r = awaken(o); return r?.ok ? 'awoke' : (r?.reason ?? 'refused'); });
    const on = await court({ ball: true, at: { d: 22, s: 4 }, others: [{ name: 'Def', d: 19, s: 4 }] }, (o) => {
      awaken(o); o.run(0.1);
      const a1 = slotId(o, 'a1'), r = o.L.activate(o.p, 'a1', {});
      o.run(TRICK.left + TRICK.right + TRICK.final + TRICK.recover + 0.15);
      const def = fallen(o, o.Def), next = slotId(o, 'a1');
      const ev = listen(o.sim, [EV.BALL_RELEASE]);
      const r2 = o.L.activate(o.p, 'a1', {});
      waitFor(o, () => ev.length > 0, 2);
      return { ok: a1 === IDS.trick && r.ok && def && !!r2.ok && next === IDS.fakeStepback && ev.length > 0 && o.G.ok(), a1, r: r.ok || r.reason, def, next, r2: r2.ok || r2.reason, rel: ev.length, G: o.G.brief() };
    });
    const off = await court({ ball: true, at: { d: 30, s: 0 }, others: [{ name: 'Car', d: 24, s: 3 }] }, (o) => {
      awaken(o); o.run(0.1);
      o.pl.ball.transfer(o.p, o.Car, 'restart', { anyPhase: true }); o.run(0.1);
      const r = o.L.activate(o.p, 'a1', {});
      o.run(TRICK.left + TRICK.right + TRICK.final + TRICK.recover + 0.2);
      return { ok: r.ok && !!o.p.ball && !o.Car.ball && o.G.ok(), r: r.ok || r.reason, mine: !!o.p.ball, G: o.G.brief() };
    });
    return { ok: nb !== 'awoke' && on.ok && off.ok, nb, on, off };
  },

  // ---------------------------------------------------------------- LUKA VISION
  // the enemy holder within reach on our half is robbed; he scores or lobs it; then 30 s of protected passing; once
  async vision() {
    const far = await court({ ball: true, at: { d: 20 }, others: [{ name: 'Car', d: 20 + VISION.range + 15, s: 0 }] }, (o) => {
      awaken(o); o.run(0.1); o.pl.ball.transfer(o.p, o.Car, 'restart', { anyPhase: true }); o.run(0.1);
      return o.L.check(o.p, 'a3', {}).reason;
    });
    const run = await court({ ball: true, at: { d: 12, s: 0 }, others: [{ name: 'Car', d: 30, s: 6 }] }, (o) => {
      awaken(o); o.run(0.1); o.pl.ball.transfer(o.p, o.Car, 'restart', { anyPhase: true }); o.run(0.1);
      const ev = listen(o.sim, ['luka:vision', EV.BALL_RELEASE, EV.BALL_SCORE]);
      const r = o.L.activate(o.p, 'a3', {});
      waitFor(o, () => ev.some((e) => e.type === EV.BALL_SCORE) || ev.some((e) => e.stage === 'miss'), 5);
      const st = ev.filter((e) => e.type === 'luka:vision').map((e) => e.stage);
      const again = o.L.check(o.p, 'a3', {});
      return { ok: r.ok && st.includes('take') && ev.some((e) => e.type === EV.BALL_RELEASE) && !again.ok && o.G.ok(), r: r.ok || r.reason, st, scored: ev.some((e) => e.type === EV.BALL_SCORE), again: again.reason, G: o.G.brief() };
    });
    return { ok: far === TOAST.enemyFar && run.ok, far, run };
  },

  // ---------------------------------------------------------------- LUKA MAGIC
  // a dribble pushes the man in front back and stuns him (0.5 s), once per lock; the range grows; all gone at the end
  async zone() {
    return court({ ball: true, at: { d: 30, s: 0 }, others: [{ name: 'Def', d: 26, s: 0 }] }, (o) => {
      const r3a = P('shoot.range.three', o.p);
      zoneOn(o); o.run(0.1);
      const r3b = P('shoot.range.three', o.p);
      const ev = listen(o.sim, ['luka:zone']);
      const x0 = o.Def.pos.x;
      const d = o.pl.dribble.evade(o.p, { dir: 'left' });
      o.run(0.3);
      const push = ev.filter((e) => e.stage === 'push'), pushed = Math.abs(o.Def.pos.x - x0), stunned = !!o.L.status.noControl?.(o.Def);
      o.L.meters.endZone(o.p, 'test'); o.run(0.05);
      const left = mine(o, o.p).length, r3c = P('shoot.range.three', o.p);
      const ok = d.ok && push.length === 1 && stunned && pushed > 0.8 && r3b > r3a && Math.abs(r3c - r3a) < 1e-9 && !left && o.G.ok();
      return { ok, d: d.ok || d.reason, push: push.length, stunned, pushed: r3(pushed), range: [r3(r3a), r3(r3b), r3(r3c)], left, G: o.G.brief() };
    });
  },

  // ---------------------------------------------------------------- a borrowed moveset
  // a teammate with another Style borrows LUKA: Isolation, then its Stepback in the same slot; nothing left after
  async moveset() {
    return court({ others: [{ name: 'Bor', d: 26, s: 8, team: 0, ball: true, style: 'flash' }, { name: 'Def', d: 21, s: 8 }] }, (o) => {
      const q = o.Bor;
      const set = o.L.moveset?.set?.(q, 'luka', { source: 'test.borrow', by: q, dur: 20 });
      o.run(0.05);
      const a1 = slotId(o, 'a1', q);
      const r = o.L.activate(q, 'a1', {}); o.run(ISO_T);
      const def = fallen(o, o.Def), next = slotId(o, 'a1', q);
      const ev = listen(o.sim, [EV.BALL_RELEASE]);
      const r2 = o.L.activate(q, 'a1', {}); waitFor(o, () => ev.length > 0, 2);
      o.L.moveset.end(q, 'test'); o.run(0.05);
      const left = mine(o, q).length;
      const ok = !!set?.ok && a1 === IDS.isolation && r.ok && def && next === IDS.stepback && r2.ok && ev.length > 0 && left === 0 && o.G.ok();
      return { ok, set: set?.ok ?? set?.reason, a1, r: r.ok || r.reason, def, next, r2: r2.ok || r2.reason, left, G: o.G.brief() };
    });
  },

  // ---------------------------------------------------------------- nothing left behind
  // after the Zone, an Illusion cut short and the Awakening: no mods, time scales, grey effects or statuses
  async noLeak() {
    return court({ ball: true, others: [{ name: 'Opp', d: 24, s: 4 }, { name: 'Mate', d: 40, s: 8, team: 0 }] }, (o) => {
      zoneOn(o); awaken(o); o.run(0.1);
      o.L.activate(o.p, 'a2', {}); o.run(1);                               // Luka Illusion
      o.L.meters.endZone(o.p, 'test'); o.L.meters.endAwaken(o.p, 'test');
      o.L.cleanupSource(o.p, 'leave'); o.run(ILLUS.dur + 1);
      const left = { me: mine(o, o.p).length, mate: mine(o, o.Mate).length, opp: mine(o, o.Opp).length, slow: slowed(o, o.Opp),
        statuses: [o.p, o.Opp, o.Mate].reduce((n, q) => n + (o.L.status.list ? o.L.status.list(q) : []).filter((s) => String(s.source || '').startsWith('luka.')).length, 0) };
      const ok = !left.me && !left.mate && !left.opp && !left.slow && !left.statuses && o.G.ok();
      return { ok, left, G: o.G.brief() };
    });
  },
};
void STEP; void FLOAT; void SNEAK; void FULL; void BOUNCE; void FAKE; void ZONE;
