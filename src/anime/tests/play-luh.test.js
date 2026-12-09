// LUH on the play layer (request 13 s.20; docs/anime/luh.md): Rhythm Dribble (the dash, the side toast, Fadeaway after
// it, the 3 s global cooldown), Sound Attraction (a tossed ball and a live shot pulled to his hands; held / far / wrong
// side toasts), Back 2 Me (the throw, the recall, a held ball can't come back), Tonka Car (the ride to a loose ball, the
// car form only for the ride), the Awakening (Mosh Pit: the 4 s fuse, the ball pulled to him; countered by leaving;
// Bell: the stun, the slam worth 3 through play.score; its toasts), the FLAWLESS Zone (a quicker shot, a steal through a
// pump fake, a resist-ordinary pass taken, a fake that ankle-breaks a jumper), a determinism hash and the no-leak checks.
import { makeSim } from './harness.js';
import { SHOOT_EV, rimOf } from '../play/shoot.js';
import { ACT, PROT } from '../play/contracts.js';
import { ScriptedController } from '../../control/scripted.js';
import { P } from '../parity/index.js';
import { RHYTHM, FADE, ATTRACT, BACK, TONKA, MOSH, BELL, FLAWLESS, GCD } from '../styles/luh/config.js';
import { FLAWLESS_STATUS } from '../styles/luh/index.js';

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
// a 2v2 match, everyone else still. at: LUH's spot { d, s } from the rim he ATTACKS; near: his spot from the rim he
// DEFENDS; opp: the first opponent's spot { d, s } from the rim THAT opponent attacks (= the one LUH defends)
async function team({ seed = 5, ball = false, at = { d: 15, s: 0 }, opp = null, oppBall = false, near = null } = {}, fn) {
  const sim = await makeSim({ seed, mode: '2v2', play: true, you: { style: 'luh', brain: 'idle' } });
  try {
    const m = sim.match, pl = sim.play, L = sim.layer, E = L.engine, p = sim.you;
    sim.until(() => m.state === 'live', 8);
    for (const a of sim.world.athletes) if (a !== p) a.ctrl = new ScriptedController(() => ({}));
    if (p.anime?.style?.id !== 'luh') L.equip(p, 'luh');
    const h = E.attackHoop(p), c = rimOf(h), mid = (sim.world.hoops[0].x + sim.world.hoops[1].x) / 2;
    const others = sim.world.athletes.filter((a) => a !== p);
    const out = { sim, m, pl, L, E, p, h, c, mid, others, G: null };
    out.team = m.teamOf(p);
    out.opps = others.filter((a) => m.teamOf(a) !== out.team);
    out.mates = others.filter((a) => m.teamOf(a) === out.team);
    const q = out.opps[0], qh = E.attackHoop(q), qc = rimOf(qh);
    out.q = q; out.q2 = out.opps[1]; out.qc = qc;
    out.pos = (o) => ({ x: h.x + h.dir * o.d, y: c.y + (o.s || 0) });
    out.qpos = (o) => ({ x: qh.x + qh.dir * o.d, y: qc.y + (o.s || 0) });
    others.forEach((a, i) => place(sim, a, mid + h.dir * (10 + i * 6) * (i % 2 ? 1 : -1), c.y + (i % 2 ? 24 : -24), 0));
    const pa = near ? out.qpos(near) : out.pos(at);
    place(sim, p, pa.x, pa.y, Math.atan2(c.y - pa.y, c.x - pa.x));
    if (opp) { const a = out.qpos(opp); place(sim, q, a.x, a.y, Math.atan2(pa.y - a.y, pa.x - a.x)); }
    if (ball) pl.ball.restart(p, { why: 'test' });
    else if (oppBall) pl.ball.restart(q, { why: 'test' });
    sim.run(0.1, null, NO_STOP);
    out.G = guard(sim);
    out.score = () => m.score[out.team];
    out.holder = () => pl.holder();
    out.ball = () => sim.layer.engine.gameBalls()[0];
    out.awaken = () => { L.meters.add(p, 'awaken', 1); const r = L.activate(p, 'awaken'); sim.run(3.4, null, NO_STOP); return r; };
    out.zone = () => { L.meters.add(p, 'zone', 1); const r = L.activate(p, 'zone'); sim.run(0.1, null, NO_STOP); return r; };
    out.statusesOf = (a) => (a.anime?.statuses || []).filter((x) => String(x.id).startsWith('luh.') || String(x.source || '').startsWith('luh.')).map((x) => x.id);
    // the opponent lets the ball go up where he stands (a free ball in the air; his own hands off it for a moment)
    // (the held ball's spot is put at his chest first: an idle scripted holder's ball may lag where it was given)
    out.toss = (who = q, vz = 12) => { const r = pl.ball.loose(who, { by: who, why: 'deflect', vel: { vx: 0, vy: 0, vz } }); if (r.ok && r.ball) { r.ball.x = who.pos.x; r.ball.y = who.pos.y; r.ball.z = 4; } return r; };
    return await fn(out);
  } finally { sim.dispose(); }
}
const stages = (ev, type) => ev.filter((e) => e.type === type).map((e) => e.stage);
const cdOf = (L, p, slot) => L.state(p).slots[slot].cd;
const fu = (p, slot) => p.anime?.slots?.[slot]?.followup?.id ?? null;
const stunnedBy = (q, src) => (q.anime?.statuses || []).some((x) => x.cat === 'stun' && x.source === src);
const PLACE = (o, q, at) => { const a = o.pos(at); place(o.sim, q, a.x, a.y, Math.atan2(o.p.pos.y - a.y, o.p.pos.x - a.x)); };
const QPLACE = (o, q, at) => { const a = o.qpos(at); place(o.sim, q, a.x, a.y, Math.atan2(o.p.pos.y - a.y, o.p.pos.x - a.x)); };

export const tests = {
  // ---------------------------------------------------------------- C on ball: RHYTHM DRIBBLE -> FADEAWAY
  // on their half: the dash at the rim with the ball, its beats, C becomes FADEAWAY, the Style's other moves wait 3 s;
  // the Fadeaway: a hop back and his jumper
  async rhythmFade() {
    return team({ ball: true, at: { d: 32, s: 0 } }, async (o) => {
      const { sim, p, L, G } = o;
      const ev = listen(sim, ['luh:rhythmDribble', 'luh:fadeaway', SHOOT_EV.RELEASE]);
      const a = { x: p.pos.x, y: p.pos.y };
      const r = L.activate(p, 'a1');
      const gcd = r3(cdOf(L, p, 'a2'));
      sim.run(0.75, null, NO_STOP);
      const moved = D2(a, p.pos), f = fu(p, 'a1');
      const r2 = L.activate(p, 'a1'); sim.run(2.5, null, NO_STOP);
      ev.off();
      const st = stages(ev, 'luh:rhythmDribble'), rel = ev.some((e) => e.type === SHOOT_EV.RELEASE && e.who === p);
      const ok = r.ok && st.join() === 'stance,dash,accent,plant' && moved > RHYTHM.len * 0.7 && f === 'luh.fadeaway' && Math.abs(gcd - GCD.dur) < 0.05
        && r2.ok && stages(ev, 'luh:fadeaway').slice(0, 2).join() === 'hop,shot' && rel && o.statusesOf(p).length === 0 && G.ok();
      return { ok, r: r.ok || r.reason, st, moved: r3(moved), f, gcd, r2: r2.ok || r2.reason, fade: stages(ev, 'luh:fadeaway'), rel, sts: o.statusesOf(p), guard: G.brief() };
    });
  },
  // the footage's toast on his own half; the Fadeaway's distance rule
  async rhythmToasts() {
    const side = await team({ ball: true, at: { d: 70, s: 0 } }, async (o) => o.L.activate(o.p, 'a1').reason);
    const far = await team({ ball: true, at: { d: 38, s: 0 } }, async (o) => {
      const { sim, p, L } = o;
      const r = L.activate(p, 'a1'); sim.run(0.75, null, NO_STOP);
      // he faces down court: the stick pointed back up it for the follow-up is not needed - move him far from the rim
      place(sim, p, o.pos({ d: 36 }).x, p.pos.y, p.facing);
      return { r: r.ok, f: fu(p, 'a1'), fade: L.activate(p, 'a1').reason };
    });
    return { ok: side === RHYTHM.toastSide && far.r && far.f === 'luh.fadeaway' && far.fade === FADE.toastFar, side, far };
  },
  // ---------------------------------------------------------------- C off ball: SOUND ATTRACTION
  // a ball tossed in the air 14 ft away near his own basket comes through the air to his hands; held: "Ability missed."
  async attractToss() {
    return team({ near: { d: 12, s: 6 }, opp: { d: 14, s: -6 }, oppBall: true }, async (o) => {
      const { sim, p, L, q, G } = o;
      const held = L.activate(p, 'a1').reason;
      o.toss(q, 10); sim.run(0.15, null, NO_STOP);
      const ev = listen(sim, ['luh:soundAttraction']);
      const r = L.activate(p, 'a1');
      let path = 0, last = null;
      sim.run(2.0, () => { const b = o.ball(); if (b && !b.heldBy) { if (last) path += Math.hypot(b.x - last.x, b.y - last.y); last = { x: b.x, y: b.y }; } }, NO_STOP);
      ev.off();
      const st = stages(ev, 'luh:soundAttraction');
      const ok = held === ATTRACT.toastHeld && r.ok && o.holder() === p && ['wind', 'pull', 'caught', 'catch'].every((x) => st.includes(x)) && path > 4 && G.ok();
      return { ok, held, r: r.ok || r.reason, holder: o.holder()?.name, st, path: r3(path), guard: G.brief() };
    });
  },
  // a live jumper by the opponent at LUH's basket: pulled out of its flight - no score
  async attractShot() {
    return team({ near: { d: 10, s: 8 }, opp: { d: 18, s: 0 }, oppBall: true }, async (o) => {
      const { sim, p, L, pl, q, m } = o;
      const qt = m.teamOf(q), s0 = m.score[qt];
      const ev = listen(sim, [SHOOT_EV.RELEASE]);
      pl.shoot.begin(q, { aim: { x: o.qc.x, y: o.qc.y }, hold: true, dir: { x: 0, y: 0 } });
      sim.until(() => ev.some((e) => e.who === q), 2.5);
      sim.run(0.05, null, NO_STOP);
      const r = L.activate(p, 'a1');
      sim.run(2.2, null, NO_STOP);
      ev.off();
      const ok = ev.length > 0 && r.ok && o.holder() === p && m.score[qt] === s0;
      return { ok, released: ev.length, r: r.ok || r.reason, holder: o.holder()?.name, pts: m.score[qt] - s0 };
    });
  },
  async attractToasts() {
    const far = await team({ near: { d: 30, s: 15 }, opp: { d: 4, s: -15 }, oppBall: true }, async (o) => { o.toss(o.q, 2); o.sim.run(0.35, null, NO_STOP); return { r: o.L.activate(o.p, 'a1').reason, d: r3(D2(o.ball(), o.p.pos)) }; });
    const side = await team({ at: { d: 20, s: 0 }, opp: { d: 70, s: 0 }, oppBall: true }, async (o) => { o.toss(o.q, 2); o.sim.run(0.6, null, NO_STOP); return o.L.activate(o.p, 'a1').reason; });
    return { ok: far.r === ATTRACT.toastFar && far.d > ATTRACT.range && side === ATTRACT.toastSide, far, side };
  },
  // ---------------------------------------------------------------- V on ball: BACK 2 ME
  // the throw (a free ball ahead), V becomes the recall, the ball streams back to his hands
  async back2Me() {
    return team({ ball: true, at: { d: 30, s: 0 } }, async (o) => {
      const { sim, p, L, G } = o;
      const ev = listen(sim, ['luh:back2Me', 'luh:back2MeRecall']);
      const r = L.activate(p, 'a2'); sim.run(0.35, null, NO_STOP);
      const free = !o.holder() && !!o.ball(), f = fu(p, 'a2'), gcd = r3(cdOf(L, p, 'a1'));
      sim.run(0.5, null, NO_STOP);
      const away = D2(o.ball(), p.pos);
      const r2 = L.activate(p, 'a2'); sim.run(2.0, null, NO_STOP);
      ev.off();
      const ok = r.ok && free && f === 'luh.back2MeRecall' && gcd >= GCD.dur - 0.5 && away > 6 && r2.ok && o.holder() === p
        && stages(ev, 'luh:back2Me').join() === 'wind,throw' && stages(ev, 'luh:back2MeRecall').includes('caught') && G.ok();
      return { ok, r: r.ok || r.reason, free, f, gcd, away: r3(away), r2: r2.ok || r2.reason, holder: o.holder()?.name, st: stages(ev, 'luh:back2MeRecall'), guard: G.brief() };
    });
  },
  // someone else holds it: it can't come back
  async back2MeHeld() {
    return team({ ball: true, at: { d: 30, s: 0 } }, async (o) => {
      const { sim, p, L, pl, q } = o;
      L.activate(p, 'a2'); sim.run(0.35, null, NO_STOP);
      const t = pl.ball.transfer(o.ball(), q, 'recover');
      sim.run(0.05, null, NO_STOP);
      const r = L.activate(p, 'a2');
      return { ok: t.ok && !r.ok && r.reason === BACK.toastHeld && o.holder() === q, t: t.ok || t.reason, r: r.reason };
    });
  },
  // ---------------------------------------------------------------- V off ball: TONKA CAR
  // a loose ball 22 ft away: he rides the car to it and takes it; the car form is on only for the ride
  async tonka() {
    return team({ near: { d: 30, s: 0 }, opp: { d: 10, s: 4 }, oppBall: true }, async (o) => {
      const { sim, p, L, pl, q, G } = o;
      const held = L.activate(p, 'a2').reason;
      o.toss(q, 3); place(sim, q, o.qpos({ d: 4 }).x, o.qpos({ d: 4, s: -20 }).y, 0); sim.run(0.8, null, NO_STOP);
      const ev = listen(sim, ['luh:tonkaCar']);
      const d0 = D2(o.ball(), p.pos);
      const r = L.activate(p, 'a2');
      let car = false;
      sim.run(2.2, () => { if (pl.forms.has(p, 'luh.tonka')) car = true; }, NO_STOP);
      ev.off();
      const ok = held === TONKA.toastHeld && r.ok && car && !pl.forms.has(p, 'luh.tonka') && o.holder() === p && stages(ev, 'luh:tonkaCar').join() === 'mount,ride,take' && G.ok();
      return { ok, held, d0: r3(d0), r: r.ok || r.reason, car, after: pl.forms.has(p, 'luh.tonka'), holder: o.holder()?.name, st: stages(ev, 'luh:tonkaCar'), guard: G.brief() };
    });
  },
  async tonkaFar() {
    return team({ near: { d: 40, s: 20 }, opp: { d: 4, s: -15 }, oppBall: true }, async (o) => {
      o.toss(o.q, 2); o.sim.run(0.35, null, NO_STOP);
      const r = o.L.activate(o.p, 'a2');
      return { ok: !r.ok && r.reason === TONKA.toastFar, r: r.reason, d: r3(D2(o.ball(), o.p.pos)) };
    });
  },
  // ---------------------------------------------------------------- the Awakening: MOSH PIT
  // the carrier 7 ft away keeps the ball: after the 4 s fuse it is torn out and pulled to LUH's hands
  async moshPit() {
    return team({ near: { d: 20, s: 0 }, opp: { d: 13, s: 0 }, oppBall: true }, async (o) => {
      const { sim, p, L, q, G } = o;
      const aw = o.awaken();
      QPLACE(o, q, { d: 13, s: 0 }); sim.run(0.05, null, NO_STOP);
      const ev = listen(sim, ['luh:moshPit']);
      const r = L.activate(p, 'a1');
      sim.run(MOSH.wind + MOSH.fuse - 0.2, null, NO_STOP);
      const before = o.holder() === q;
      sim.run(2.0, null, NO_STOP);
      ev.off();
      const st = stages(ev, 'luh:moshPit'), open = ev.find((e) => e.stage === 'open');
      const ok = aw.ok && r.ok && before && o.holder() === p && st[0] === 'wind' && st[1] === 'open' && st.filter((x) => x === 'beat').length === MOSH.fuse - 1
        && st.includes('rip') && st.includes('caught') && open?.toast === MOSH.toastStart && G.ok();
      return { ok, aw: aw.ok || aw.reason, r: r.ok || r.reason, before, holder: o.holder()?.name, st, guard: G.brief() };
    });
  },
  // countered: he runs out of the dome before the fuse ends; with the ball: refused
  async moshCounter() {
    const withBall = await team({ ball: true, at: { d: 30, s: 0 } }, async (o) => { o.awaken(); return o.L.activate(o.p, 'a1').reason; });
    return team({ near: { d: 20, s: 0 }, opp: { d: 13, s: 0 }, oppBall: true }, async (o) => {
      const { sim, p, L, q } = o;
      o.awaken(); QPLACE(o, q, { d: 13, s: 0 }); sim.run(0.05, null, NO_STOP);
      const ev = listen(sim, ['luh:moshPit']);
      const r = L.activate(p, 'a1'); sim.run(2.0, null, NO_STOP);
      QPLACE(o, q, { d: 13, s: 30 });
      sim.run(3.0, null, NO_STOP);
      ev.off();
      const ok = withBall === MOSH.toastBall && r.ok && o.holder() === q && stages(ev, 'luh:moshPit').includes('clear') && !stages(ev, 'luh:moshPit').includes('rip');
      return { ok, withBall, r: r.ok || r.reason, holder: o.holder()?.name, st: stages(ev, 'luh:moshPit') };
    });
  },
  // ---------------------------------------------------------------- the Awakening: BELL
  // the defender 6 ft in front is stunned by the toll; the slam is worth 3 when it goes
  async bell() {
    return team({ ball: true, at: { d: 18, s: 0 } }, async (o) => {
      const { sim, p, L, q, G } = o;
      o.awaken();
      PLACE(o, q, { d: 12, s: 1 }); sim.run(0.05, null, NO_STOP);
      const s0 = o.score();
      const ev = listen(sim, ['luh:bell']);
      const r = L.activate(p, 'a3');
      let stun = false;
      sim.run(4.5, () => { if (stunnedBy(q, 'luh.bell')) stun = true; }, NO_STOP);
      ev.off();
      const st = stages(ev, 'luh:bell'), pts = o.score() - s0, toll = ev.find((e) => e.stage === 'toll');
      const ok = r.ok && ['ring', 'toll', 'takeoff'].every((x) => st.includes(x)) && stun && toll?.victims?.includes(q) && (pts === 0 || pts === BELL.pts) && (pts === BELL.pts) === st.includes('score') && G.ok();
      return { ok, r: r.ok || r.reason, st, stun, pts, guard: G.brief() };
    });
  },
  async bellToasts() {
    const noBall = await team({ at: { d: 18, s: 0 }, opp: { d: 10, s: 20 }, oppBall: true }, async (o) => { o.awaken(); return o.L.activate(o.p, 'a3').reason; });
    const far = await team({ ball: true, at: { d: 40, s: 0 } }, async (o) => { o.awaken(); return o.L.activate(o.p, 'a3').reason; });
    return { ok: noBall === BELL.toastBall && far === BELL.toastFar, noBall, far };
  },
  // ---------------------------------------------------------------- T: Zone FLAWLESS
  async flawlessShot() {
    return team({ ball: true, at: { d: 18, s: 0 } }, async (o) => {
      const { sim, p, L } = o;
      const prep0 = P('shoot.prep', p), rel0 = P('shoot.release', p);
      const z = o.zone();
      const k = { prep: r3(P('shoot.prep', p) / prep0), rel: r3(P('shoot.release', p) / rel0) };
      const has = (p.anime?.statuses || []).some((s) => s.id === FLAWLESS_STATUS);
      sim.run(FLAWLESS.dur + 0.5, null, NO_STOP);
      const after = { prep: r3(P('shoot.prep', p) / prep0), has: (p.anime?.statuses || []).some((s) => s.id === FLAWLESS_STATUS) };
      const ok = z.ok && has && k.prep === FLAWLESS.shotPrep && k.rel === FLAWLESS.shotRise && after.prep === 1 && !after.has;
      return { ok, z: z.ok || z.reason, k, has, after };
    });
  },
  // his steal into a pump fake: refused without the Zone, his with it
  async flawlessFakeSteal() {
    const run = (zone) => team({ near: { d: 20, s: 0 }, opp: { d: 14, s: 0 }, oppBall: true }, async (o) => {
      const { sim, p, L, pl, q } = o;
      if (zone) o.zone();
      place(sim, p, q.pos.x + Math.cos(q.facing + Math.PI / 2) * 3, q.pos.y + Math.sin(q.facing + Math.PI / 2) * 3, q.facing - Math.PI / 2);
      sim.run(0.05, null, NO_STOP);
      const f = pl.actions.start(q, ACT.PUMP_FAKE, {});
      pl.input.press(p, ACT.STEAL);
      sim.run(0.5, null, NO_STOP);
      return { f: f.ok, holder: o.holder()?.name ?? null, me: o.holder() === p };
    });
    const off = await run(false), on = await run(true);
    return { ok: off.f && on.f && !off.me && on.me, off, on };
  },
  // his fake: a defender in front who jumps falls (ankle break); once per fake
  async flawlessAnkle() {
    const run = (zone) => team({ ball: true, at: { d: 20, s: 0 } }, async (o) => {
      const { sim, p, pl, q } = o;
      if (zone) o.zone();
      PLACE(o, q, { d: 16, s: 0 }); place(sim, p, p.pos.x, p.pos.y, Math.atan2(q.pos.y - p.pos.y, q.pos.x - p.pos.x));
      sim.run(0.05, null, NO_STOP);
      const f = pl.actions.start(p, ACT.PUMP_FAKE, {});
      pl.actions.start(q, ACT.JUMP, {});
      let down = false;
      sim.run(0.6, () => { if (pl.ankle.isDown(q)) down = true; }, NO_STOP);
      return { f: f.ok, down };
    });
    const off = await run(false), on = await run(true);
    return { ok: off.f && on.f && !off.down && on.down, off, on };
  },
  // a pass protected only from ordinary interceptions, through his jump: it goes by without the Zone, his with it
  async flawlessPass() {
    const run = (zone) => team({ near: { d: 20, s: 0 }, opp: { d: 26, s: -8 }, oppBall: true }, async (o) => {
      const { sim, p, pl, q, q2 } = o;
      if (zone) o.zone();
      QPLACE(o, q, { d: 26, s: -8 }); QPLACE(o, q2, { d: 12, s: 10 });
      const mx = (q.pos.x + q2.pos.x) / 2, my = (q.pos.y + q2.pos.y) / 2;
      place(sim, p, mx, my, Math.atan2(q.pos.y - my, q.pos.x - mx));
      sim.run(0.05, null, NO_STOP);
      pl.actions.start(p, ACT.JUMP, {}); sim.run(0.12, null, NO_STOP);
      const t = pl.pass.throw(q, { to: q2, protect: [PROT.INTERCEPT] });
      sim.run(1.5, null, NO_STOP);
      return { t: t.ok || t.reason, holder: o.holder()?.name ?? null, me: o.holder() === p };
    });
    const off = await run(false), on = await run(true);
    return { ok: off.t === true && on.t === true && !off.me && on.me, off, on };
  },
  // ---------------------------------------------------------------- determinism and leaks
  async determinism() {
    const runOnce = () => team({ seed: 21, ball: true, at: { d: 38, s: 3 } }, async (o) => {
      const { sim, p, L } = o;
      const ev = listen(sim, ['luh:rhythmDribble', 'luh:back2Me', 'luh:back2MeRecall', 'luh:fadeaway']);
      const trace = [];
      let f = 0;
      const tick = () => { if (f++ % 6 === 0) { const b = o.ball(); trace.push([r3(p.pos.x), r3(p.pos.y), r3(b?.x), r3(b?.z), o.holder()?.name ?? null]); } };
      L.activate(p, 'a2'); sim.run(0.8, tick, NO_STOP);
      L.activate(p, 'a2'); sim.run(1.6, tick, NO_STOP);
      sim.run(GCD.dur, tick, NO_STOP);
      L.activate(p, 'a1'); sim.run(1.0, tick, NO_STOP);
      ev.off();
      const s = JSON.stringify({ trace, ev: ev.map((e) => [e.type, e.stage ?? null, r3(e.t)]) });
      let hsh = 2166136261; for (let i = 0; i < s.length; i++) { hsh ^= s.charCodeAt(i); hsh = Math.imul(hsh, 16777619) >>> 0; }
      return { hsh, n: trace.length, events: ev.length };
    });
    const a = await runOnce(), b = await runOnce();
    return { ok: a.hsh === b.hsh && a.n > 40 && a.events >= 8, a, b };
  },
  async noLeaks() {
    return team({ near: { d: 30, s: 0 }, opp: { d: 10, s: 0 }, oppBall: true }, async (o) => {
      const { sim, p, L, pl, q } = o;
      const all = () => sim.world.athletes.flatMap((a) => o.statusesOf(a).map((id) => `${a.name}:${id}`));
      const out = {};
      L.meters.add(p, 'awaken', 1); out.aw = L.activate(p, 'awaken').ok; sim.run(3.4, null, NO_STOP);
      L.meters.add(p, 'zone', 1); out.zone = L.activate(p, 'zone').ok; sim.run(0.2, null, NO_STOP);
      QPLACE(o, q, { d: 30, s: 6 }); sim.run(0.05, null, NO_STOP);
      out.mosh = L.activate(p, 'a1').ok; sim.run(1.0, null, NO_STOP);
      out.mid = { statuses: all().length };
      L.cleanupSource(p, 'leave'); L.unequip(p); sim.run(0.1, null, NO_STOP);
      out.leave = { statuses: all(), forms: pl.forms.of(p).length, runs: (p.anime?.runs || []).filter((r) => !r.done).length, R: pl.reserve.list().length };
      const ok = out.aw && out.zone && out.mosh && out.mid.statuses >= 1 && out.leave.statuses.length === 0 && out.leave.forms === 0 && out.leave.runs === 0 && out.leave.R === 0;
      return { ok, ...out };
    });
  },
};
