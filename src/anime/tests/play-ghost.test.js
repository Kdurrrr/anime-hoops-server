// GHOST on the play layer (request 12 §9; docs/anime/ghost.md): Ghost Dash (the carried dash, see-through, through
// bodies, ordinary steals fail into it, one stick cut), From the Dead (the circle under a standing holder knocks the ball
// loose through the authority; running out of it escapes; a protected dribble counters; i-frames refuse; nobody in
// range refuses with the toast), Out of Body (the body left standing, the spirit roams; back on time and the moment it
// scores, through a real dunk), Phantom Twin (the real ball leaves from the twin's spot, unblockable, it drops; once;
// refused on the defending half), Incoming Call (a reservation from anywhere; a pass in the ring drops the call and
// refunds the use), Zone SPOOKY (one pass-speed mod, the ankle immunity, unblockable dunks) and the no-leak sweep. Every
// test guards the ball's integrity every frame.
//   node tools/anime-test.mjs play-ghost
import { makeSim } from './harness.js';
import { PROT, PROT_KIND, EV } from '../play/contracts.js';
import { cooldownKey, getAbility } from '../core/ability.js';
import '../styles/ghost/index.js';
import { IDS, TOAST, DASH, DEAD, OOB, TWIN, CALL, SPOOKY, STATUS } from '../styles/ghost/config.js';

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
// a practice court with the play layer: you (GHOST, team 0) and the listed athletes; positions in feet from the hoop
// you attack: { d (out from the baseline), s (sideways) }; others default to team 1
async function court({ seed = 7, ball = false, at = { d: 25, s: 0 }, others = [] } = {}, fn) {
  const sim = await makeSim({ seed, mode: 'practice', play: true, you: { style: 'ghost', ball, brain: 'idle' } });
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
    out.toRim = () => { const dx = h.x - p.pos.x, dy = h.y - p.pos.y, l = Math.hypot(dx, dy) || 1; return { x: dx / l, y: dy / l }; };
    out.holder = () => pl.holder()?.name ?? null;
    return await fn(out);
  } finally { sim.dispose(); }
}
const cd = (q, id) => { const st = q.anime.abil.get(cooldownKey(id)); return st ? r3(st.charges < st.chargesMax ? st.cd : 0) : 0; };
const usesLeft = (o, id) => o.L.abilities.stateOf(o.p, getAbility(id)).uses;
const awaken = (o, who = o.p) => { who.anime.meter.awaken = 1; return o.L.meters.awaken(who); };
const zoneOn = (o, who = o.p) => { who.anime.meter.zone = 1; return o.L.meters.zone(who); };
const ghostStatuses = (L, q) => (L.status.list ? L.status.list(q) : q.anime?.statuses || []).filter((s) => String(s.source || '').startsWith('ghost.') || String(s.id || '').startsWith('ghost.'));
const ghostActors = (o) => o.pl.actors.list().filter((A) => String(A.source || '').startsWith('ghost.'));

export const tests = {
  // ---------------------------------------------------------------- GHOST DASH
  // the dash covers its distance with the ball, through the man in front, see-through, ordinary steals fail into it;
  // all of it is gone at the end; the cooldown runs
  async dashThroughBodies() {
    return court({ ball: true, at: { d: 44, s: 0 }, others: [{ name: 'Def', d: 38, s: 0 }] }, (o) => {
      const ev = listen(o.sim, ['ghost:dash']);
      const x0 = { x: o.p.pos.x, y: o.p.pos.y };
      const r = o.L.activate(o.p, 'a1', { dir: o.toRim() });
      o.run(DASH.gather + DASH.dash * 0.5);
      const mid = {
        steal: o.pl.protect.has(o.p, PROT.STEAL), seen: r3(o.L.visibility.alpha(o.Def, o.p)),
        phase: ghostStatuses(o.L, o.p).some((s) => s.id === STATUS.dashPhase),
      };
      o.run(DASH.dash * 0.5 + DASH.settle + 0.15);
      const moved = r3(D2(x0, o.p.pos)), past = (o.p.pos.x - o.Def.pos.x) * o.h.dir < 0;
      const after = { seen: r3(o.L.visibility.alpha(o.Def, o.p)), steal: o.pl.protect.has(o.p, PROT.STEAL), statuses: ghostStatuses(o.L, o.p).length };
      const stages = ev.map((e) => e.stage);
      const ok = r.ok && mid.steal && mid.seen < 0.9 && mid.phase && moved > DASH.dist * 0.75 && past && !!o.p.ball
        && after.seen > 0.99 && !after.steal && after.statuses === 0 && stages.includes('go') && stages.includes('end')
        && Math.abs(cd(o.p, IDS.ghostDash) - DASH.cooldown) < 1.5 && o.G.ok();
      return { ok, r: r.ok || r.reason, mid, moved, past, after, stages, cd: cd(o.p, IDS.ghostDash), G: o.G.brief() };
    });
  },
  // the dash is refused without the ball (off the ball the slot is From the Dead)
  async dashSlotByBall() {
    return court({ ball: false, others: [{ name: 'Far', d: 80, s: 0, ball: true }] }, (o) => {
      const c = o.L.check(o.p, 'a1', {});
      return { ok: !c.ok && c.reason === TOAST.noHolder, c };
    });
  },

  // ---------------------------------------------------------------- FROM THE DEAD
  // a holder standing in the circle: the ball pops loose through the authority, nobody is stunned
  async deadKnocksLoose() {
    return court({ at: { d: 40, s: 0 }, others: [{ name: 'Car', d: 25, s: 4, ball: true }] }, (o) => {
      const ev = listen(o.sim, ['ghost:dead', 'play:loose']);
      const r = o.L.activate(o.p, 'a1', {});
      o.run(DEAD.call + DEAD.rise + 0.05);
      const g = ev.find((e) => e.stage === 'grab'), loose = ev.find((e) => e.type === 'play:loose');
      const stunned = o.L.status.hasFlag(o.Car, 'stunned');
      o.run(DEAD.grab + DEAD.sink + 0.5);
      const ok = r.ok && !!g && !o.Car.ball && loose?.why === 'deflect' && !stunned && !o.p.ball
        && Math.abs(cd(o.p, IDS.fromTheDead) - DEAD.cooldown) < 2.5 && o.G.ok();
      return { ok, r: r.ok || r.reason, stages: ev.filter((e) => e.stage).map((e) => e.stage), loose: loose?.why, stunned, cd: cd(o.p, IDS.fromTheDead), G: o.G.brief() };
    });
  },
  // he runs out of the circle while the dead rise: a whiff, the ball stays
  async deadEscape() {
    return court({ at: { d: 40, s: 0 }, others: [{ name: 'Car', d: 25, s: 4, ball: true }] }, (o) => {
      const ev = listen(o.sim, ['ghost:dead']);
      o.L.activate(o.p, 'a1', {});
      o.run(DEAD.call + 0.1);
      place(o.sim, o.Car, o.Car.pos.x, o.Car.pos.y + DEAD.ring + 3, 0);
      o.run(DEAD.rise + 0.1);
      const w = ev.find((e) => e.stage === 'whiff');
      const ok = w?.why === 'escaped' && !!o.Car.ball && !ev.some((e) => e.stage === 'grab') && o.G.ok();
      return { ok, stages: ev.map((e) => e.stage), why: w?.why, ball: !!o.Car.ball, G: o.G.brief() };
    });
  },
  // a protected dribble counters (the ball stays); i-frames refuse
  async deadCounters() {
    const one = (kind) => court({ at: { d: 40, s: 0 }, others: [{ name: 'Car', d: 25, s: 4, ball: true }] }, (o) => {
      o.pl.protect.open(o.Car, kind === 'dribble' ? PROT.STEAL : PROT.BALL, { dur: 2, kind: kind === 'dribble' ? PROT_KIND.DRIBBLE : PROT_KIND.IFRAME, source: 'test' });
      const ev = listen(o.sim, ['ghost:dead']);
      o.L.activate(o.p, 'a1', {});
      o.run(DEAD.call + DEAD.rise + DEAD.grab + 0.1);
      return { stages: ev.map((e) => e.stage), ball: !!o.Car.ball, G: o.G.ok() };
    });
    const res = { dribble: await one('dribble'), iframe: await one('iframe') };
    const ok = res.dribble.stages.includes('countered') && res.dribble.ball && res.iframe.stages.includes('refused') && res.iframe.ball && res.dribble.G && res.iframe.G;
    return { ok, res };
  },
  // nobody with the ball in range: refused with the toast, nothing runs, no cooldown
  async deadOutOfRange() {
    return court({ at: { d: 20, s: 0 }, others: [{ name: 'Car', d: 20 + DEAD.range + 8, s: 0, ball: true }] }, (o) => {
      const fails = listen(o.sim, ['ability:fail']);
      const r = o.L.activate(o.p, 'a1', {});
      o.run(0.4);
      const ok = (r.ok === false || r.buffered) && fails.some((f) => f.reason === TOAST.noHolder) && o.L.abilities.running(o.p).length === 0 && cd(o.p, IDS.fromTheDead) === 0 && !!o.Car.ball;
      return { ok, r, fails: fails.map((f) => f.reason), cd: cd(o.p, IDS.fromTheDead) };
    });
  },

  // ---------------------------------------------------------------- OUT OF BODY
  // the body stays (an actor at the anchor), the spirit is see-through and faster; when the time is up he is back at
  // the anchor and everything is cleared
  async oobReturnsOnTime() {
    return court({ ball: true, at: { d: 30, s: 0 }, others: [{ name: 'Def', d: 20, s: 10 }] }, (o) => {
      const ev = listen(o.sim, ['ghost:body']);
      const a0 = { x: o.p.pos.x, y: o.p.pos.y };
      const r = o.L.activate(o.p, 'a2', {});
      o.run(OOB.leave + 0.1);
      const mid = { actors: ghostActors(o).length, seen: r3(o.L.visibility.alpha(o.Def, o.p)), mods: o.pl.mods.list(o.p).filter((m) => m.source === IDS.outOfBody).length };
      place(o.sim, o.p, a0.x - o.h.dir * 12, a0.y + 8, 0);                // the spirit wanders off
      const away = r3(D2(a0, o.p.pos));
      o.run(OOB.dur + 0.3);
      const back = r3(D2(a0, o.p.pos)), ret = ev.find((e) => e.stage === 'return');
      o.run(0.3);
      const after = { actors: ghostActors(o).length, seen: r3(o.L.visibility.alpha(o.Def, o.p)), mods: o.pl.mods.list(o.p).length, runs: o.L.abilities.running(o.p).length };
      const ok = r.ok && mid.actors === 1 && mid.seen < 0.9 && mid.mods === 1 && away > 10 && back < 0.5 && ret?.why === 'time'
        && after.actors === 0 && after.seen > 0.99 && after.mods === 0 && after.runs === 0 && !!o.p.ball && o.G.ok();
      return { ok, r: r.ok || r.reason, mid, away, back, why: ret?.why, after, G: o.G.brief() };
    });
  },
  // "the moment u score u return to ur body": a real dunk as the spirit sends him home at once
  async oobReturnsOnScore() {
    return court({ ball: true, at: { d: 40, s: 0 } }, (o) => {
      const ev = listen(o.sim, ['ghost:body', EV.BALL_SCORE]);
      const a0 = { x: o.p.pos.x, y: o.p.pos.y };
      o.L.activate(o.p, 'a2', {});
      o.run(OOB.leave + 0.1);
      let kind = null, d;
      for (d = 6; d <= 14; d += 1) { place(o.sim, o.p, o.h.x + o.h.dir * d, o.h.y, Math.atan2(0, -o.h.dir)); if (o.pl.finish.kind(o.p) === 'dunk') { kind = 'dunk'; break; } }
      const b = o.pl.finish.begin(o.p, { kind: 'dunk' });
      let tScore = null, tBack = null;
      for (let i = 0; i < 60 && tBack == null; i++) {
        o.run(0.05);
        if (tScore == null && ev.some((e) => e.type === EV.BALL_SCORE)) tScore = o.sim.play.now();
        if (ev.some((e) => e.stage === 'return')) tBack = o.sim.play.now();
      }
      const ret = ev.find((e) => e.stage === 'return');
      const back = r3(D2(a0, o.p.pos));
      const ok = kind === 'dunk' && b.ok && tScore != null && tBack != null && tBack - tScore < OOB.ret + 0.2 && ret?.why === 'score' && back < 0.5 && o.G.ok();
      return { ok, kind, d, begin: b.ok || b.reason, tScore: r3(tScore), tBack: r3(tBack), why: ret?.why, back, G: o.G.brief() };
    });
  },

  // ---------------------------------------------------------------- PHANTOM TWIN
  // awakened (no ball to awaken), then the ball: the real ball leaves from the twin's spot beside him, can't be blocked,
  // drops for 3 from the arc; one use
  async twinScores() {
    return court({ at: { d: 25, s: 0 }, others: [{ name: 'Mate', d: 30, s: 6, team: 0, ball: true }, { name: 'Def', d: 23, s: 0 }] }, (o) => {
      const aw = awaken(o); o.run(0.1);
      o.pl.ball.transfer(o.Mate, o.p, 'handoff', { teammate: true, force: true }); o.run(0.05);
      const ev = listen(o.sim, ['ghost:twin', EV.BALL_SCORE]);
      const p0 = { x: o.p.pos.x, y: o.p.pos.y };
      const r = o.L.activate(o.p, 'a1', {});
      o.run(TWIN.split + TWIN.rise * 0.5);
      const prot = { block: o.pl.protect.has(o.p, PROT.BLOCK), blockAb: o.pl.protect.has(o.p, PROT.BLOCK_ABILITY), twin: ghostActors(o).length };
      o.run(TWIN.rise * 0.5 + TWIN.release + 0.05);
      const rel = ev.find((e) => e.stage === 'release');
      for (let i = 0; i < 60 && !ev.some((e) => e.type === EV.BALL_SCORE); i++) o.run(0.05);
      const sc = ev.find((e) => e.type === EV.BALL_SCORE);
      o.run(TWIN.fade + 0.3);
      const fromTwin = rel ? r3(D2(rel.from, p0)) : null;
      const again = o.L.check(o.p, 'a1', {});
      const ok = aw.ok && r.ok && prot.block && prot.blockAb && prot.twin === 1 && fromTwin > TWIN.side * 0.7 && sc?.pts === 3
        && usesLeft(o, IDS.phantomTwin) === 0 && !again.ok && ghostActors(o).length === 0 && o.L.abilities.running(o.p).length === 0 && o.G.ok();
      return { ok, aw: aw.ok || aw.reason, r: r.ok || r.reason, prot, fromTwin, pts: sc?.pts ?? null, uses: usesLeft(o, IDS.phantomTwin), again: again.reason, G: o.G.brief() };
    });
  },
  // on the defending half of a match (practice has no halves: the nearest hoop is yours): refused with the official
  // toast, the use kept; on the attacking half the same press passes the check
  async twinOwnSide() {
    const sim = await makeSim({ seed: 7, mode: '1v1', you: { style: 'ghost', brain: 'idle' }, opp: { brain: 'idle' }, play: true });
    try {
      const p = sim.you, L = sim.layer, E = L.engine, pl = sim.play;
      for (let i = 0; i < 200 && !E.isLive(); i++) sim.run(0.1, null, NO_STOP);
      const H = pl.holder();
      if (H === p) pl.ball.transfer(p, sim.world.athletes.find((a) => a !== p), 'steal', { force: true, anyPhase: true });
      sim.run(0.05, null, NO_STOP);
      p.anime.meter.awaken = 1; const aw = L.meters.awaken(p);
      const dh = E.defendHoop(p), ah = E.attackHoop(p);
      place(sim, p, dh.x + dh.dir * 14, dh.y, 0);
      pl.ball.transfer(pl.holder(), p, 'steal', { force: true, anyPhase: true });
      sim.run(0.05, null, NO_STOP);
      const own = { half: E.half(p), c: L.check(p, 'a1', {}) };
      place(sim, p, ah.x + ah.dir * 22, ah.y, 0);
      const atk = { half: E.half(p), c: L.check(p, 'a1', {}) };
      const uses = L.abilities.stateOf(p, getAbility(IDS.phantomTwin)).uses;
      const ok = aw.ok && !!p.ball && own.half === 'defend' && own.c.reason === TOAST.ownSide && atk.half === 'attack' && atk.c.ok && uses === TWIN.uses;
      return { ok, live: E.isLive(), aw: aw.ok || aw.reason, ball: !!p.ball, own: { half: own.half, r: own.c.reason }, atk: { half: atk.half, r: atk.c.ok || atk.c.reason }, uses };
    } finally { sim.dispose(); }
  },
  // the Awakening needs empty hands
  async awakenNeedsNoBall() {
    return court({ ball: true }, (o) => {
      const r = awaken(o);
      return { ok: !r.ok && !o.p.anime.awaken?.active, r: r.reason };
    });
  },

  // ---------------------------------------------------------------- INCOMING CALL
  // from across the court: the holder's phone rings, he answers with the ball, Ghost is beside him and takes it
  async callTakes() {
    return court({ at: { d: 80, s: 10 }, others: [{ name: 'Car', d: 22, s: -6, ball: true }] }, (o) => {
      awaken(o); o.run(0.1);
      const ev = listen(o.sim, ['ghost:call']);
      const r = o.L.activate(o.p, 'a3', {});
      o.run(CALL.ring + CALL.answer * 0.5);
      const held = o.pl.reserve.list().length;
      o.run(CALL.answer * 0.5 + CALL.appear + CALL.take + 0.05);
      const stunned = o.L.status.hasFlag(o.Car, 'stunned'), near = r3(D2(o.p.pos, o.Car.pos));
      o.run(CALL.hang + 0.2);
      const ok = r.ok && held === 1 && o.holder() === 'You' && stunned && near < CALL.side + 1.5 && ev.some((e) => e.stage === 'take')
        && usesLeft(o, IDS.incomingCall) === 0 && o.pl.reserve.list().length === 0 && o.G.ok();
      return { ok, r: r.ok || r.reason, held, holder: o.holder(), stunned, near, stages: ev.map((e) => e.stage), uses: usesLeft(o, IDS.incomingCall), G: o.G.brief() };
    });
  },
  // he passes while the phone rings: the call drops, nothing is taken, the use comes back
  async callDroppedByPass() {
    return court({ at: { d: 80, s: 10 }, others: [{ name: 'Car', d: 22, s: -6, ball: true }, { name: 'M2', d: 30, s: 8 }] }, (o) => {
      awaken(o); o.run(0.1);
      const ev = listen(o.sim, ['ghost:call']);
      const r = o.L.activate(o.p, 'a3', {});
      o.run(CALL.ring * 0.5);
      o.pl.ball.transfer(o.Car, o.M2, 'handoff', { teammate: true, force: true });
      o.run(CALL.ring * 0.5 + CALL.answer + CALL.appear + CALL.take + CALL.hang + 0.2);
      const ok = r.ok && ev.some((e) => e.stage === 'dropped') && !ev.some((e) => e.stage === 'take') && o.holder() === 'M2'
        && usesLeft(o, IDS.incomingCall) === CALL.uses && o.pl.reserve.list().length === 0 && o.G.ok();
      return { ok, stages: ev.map((e) => e.stage), holder: o.holder(), uses: usesLeft(o, IDS.incomingCall), G: o.G.brief() };
    });
  },
  // with the ball, or with nobody holding it: refused with the toasts
  async callRefusals() {
    const withBall = await court({ ball: true, others: [{ name: 'Mate', d: 30, s: 6, team: 0 }] }, (o) => {
      o.pl.ball.transfer(o.p, o.Mate, 'handoff', { teammate: true, force: true }); o.run(0.05);
      awaken(o); o.run(0.1);
      o.pl.ball.transfer(o.Mate, o.p, 'handoff', { teammate: true, force: true }); o.run(0.05);
      return o.L.check(o.p, 'a3', {}).reason;
    });
    const noHolder = await court({ others: [{ name: 'Mate', d: 30, s: 6, team: 0, ball: true }] }, (o) => {
      awaken(o); o.run(0.1);
      return o.L.check(o.p, 'a3', {}).reason;
    });
    return { ok: withBall === TOAST.callBall && noHolder === TOAST.callNoBall, withBall, noHolder };
  },

  // ---------------------------------------------------------------- Zone SPOOKY
  // one pass-speed mod (never stacked), the ankle immunity, a dunk of his unblockable by ordinary blocks; all off at the end
  async spooky() {
    return court({ ball: true, at: { d: 30, s: 0 } }, (o) => {
      const ev = listen(o.sim, ['ghost:spooky']);
      const z = zoneOn(o); o.run(0.1);
      const P = () => o.pl.mods.list(o.p).filter((m) => m.source === IDS.spooky).length;
      const on = { mods: P(), immune: ghostStatuses(o.L, o.p).some((s) => s.id === STATUS.spookyImmune) };
      for (let d = 6; d <= 14; d += 1) { place(o.sim, o.p, o.h.x + o.h.dir * d, o.h.y, Math.atan2(0, -o.h.dir)); if (o.pl.finish.kind(o.p) === 'dunk') break; }
      const b = o.pl.finish.begin(o.p, { kind: 'dunk' });
      o.run(0.1);
      const dunkGuard = o.pl.protect.has(o.p, PROT.BLOCK), abilityBlocks = !o.pl.protect.has(o.p, PROT.BLOCK_ABILITY);
      o.run(2);
      o.L.meters.endZone(o.p, 'test'); o.run(0.1);
      const off = { mods: P(), immune: ghostStatuses(o.L, o.p).length };
      const ok = z.ok && on.mods === 1 && on.immune && b.ok && ev.some((e) => e.stage === 'dunk') && dunkGuard && abilityBlocks && off.mods === 0 && off.immune === 0 && o.G.ok();
      return { ok, z: z.ok || z.reason, on, b: b.ok || b.reason, dunkGuard, abilityBlocks, off, stages: ev.map((e) => e.stage), passMul: SPOOKY.passMul, G: o.G.brief() };
    });
  },

  // ---------------------------------------------------------------- no leak: mid-move disconnect, Awakening and Zone end, unequip
  async noLeakPlay() {
    return court({ at: { d: 60, s: 0 }, others: [{ name: 'Car', d: 22, s: -6, ball: true }, { name: 'Mate', d: 30, s: 6, team: 0 }] }, (o) => {
      zoneOn(o); o.run(0.1);
      awaken(o); o.run(0.1);
      o.L.activate(o.p, 'a3', {}); o.run(CALL.ring + CALL.answer * 0.5);    // mid Incoming Call (a reservation held)...
      o.L.cleanupSource(o.p, 'leave');                                     // ...a disconnect
      o.L.meters.endAwaken(o.p, 'test'); o.L.meters.endZone(o.p, 'test');
      o.L.unequip(o.p);
      o.run(0.5);
      const res = {
        reserved: o.pl.reserve.list().length,
        mods: [o.p, o.Car, o.Mate].map((q) => o.pl.mods.list(q).length).reduce((a, b) => a + b, 0),
        statuses: [o.p, o.Car, o.Mate].map((q) => ghostStatuses(o.L, q).filter((s) => s.id !== STATUS.callStun).length).reduce((a, b) => a + b, 0),
        runs: o.L.abilities.running(o.p).length,
        actors: ghostActors(o).length,
        hidden: o.L.visibility.state(o.p) ? 1 : 0,
      };
      const ok = Object.values(res).every((v) => v === 0) && o.G.ok();
      return { ok, res, G: o.G.brief() };
    });
  },
  // out of body when the match ends: no body left behind, no see-through Ghost
  async noLeakOutOfBody() {
    return court({ ball: true, at: { d: 30, s: 0 } }, (o) => {
      o.L.activate(o.p, 'a2', {}); o.run(1);
      o.L.cleanupSource(o.p, 'leave');
      o.L.unequip(o.p);
      o.run(0.3);
      const res = { actors: ghostActors(o).length, hidden: o.L.visibility.state(o.p) ? 1 : 0, mods: o.pl.mods.list(o.p).length, runs: o.L.abilities.running(o.p).length };
      return { ok: Object.values(res).every((v) => v === 0) && o.G.ok(), res };
    });
  },
};
