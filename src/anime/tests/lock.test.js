// LOCK tests (directive s.8 + STYLE-BRIEF s.7): `node tools/anime-test.mjs lock`. Each returns { ok, ...details }.
// Real headless games through the harness (the page's own frame) with the lock Style; every test that moves a ball
// watches possession every frame (never two holders, never a shared Ball, the ball count kept).
import { makeSim } from './harness.js';
import { Ball } from '../../rig.js';
import { DEV } from '../balance.js';
import { getStyle, validateStyle, getZone } from '../core/style.js';
import { getAbility } from '../core/ability.js';
import { HOOPS } from '../../config.js';
import C from '../styles/lock/config.js';
import { AI, COUNTER, PERSONALITY } from '../styles/lock/ai.js';
import { fieldSize, inField, crossField } from '../styles/lock/field.js';
import { interceptPlan, solveBankToss } from '../styles/lock/plans.js';
import '../styles/lock/index.js';

const withDev = async (fn) => { const was = DEV.on; DEV.on = true; try { return await fn(); } finally { DEV.on = was; } };
const hyp = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
const r3 = (v) => (v == null ? v : Math.round(v * 1000) / 1000);
const H0 = HOOPS[0];
const IDLE = 'idle';

// ---------------------------------------------------------------- possession watch
function watcher(sim, nBalls = 1) {
  const W = { frames: 0, doubleHold: 0, shared: 0, lost: 0, extra: 0 };
  W.check = () => {
    W.frames++;
    const h = sim.world.athletes.filter((a) => a.ball);
    if (h.length > 1 && nBalls === 1) W.doubleHold++;
    if (new Set(h.map((a) => a.ball)).size < h.length) W.shared++;
    const total = h.length + sim.balls.length;
    if (total < nBalls) W.lost++;
    if (total > nBalls) W.extra++;
  };
  W.ok = () => W.doubleHold === 0 && W.shared === 0 && W.lost === 0 && W.extra === 0;
  W.sum = () => ({ frames: W.frames, doubleHold: W.doubleHold, shared: W.shared, lost: W.lost, extra: W.extra });
  return W;
}
const run = (sim, W, secs, fn = null, opts = {}) => sim.run(secs, (s) => { W.check(); return fn ? fn(s) : undefined; }, opts);
const until = (sim, W, pred, secs, opts = {}) => { let hit = false; sim.run(secs, (s) => { W.check(); if (pred(s)) { hit = true; return false; } }, opts); return hit; };
const events = (L, type) => { const list = []; L.bus.on(type, (e) => list.push(e)); return list; };

// a practice court: you (LOCK, team 0) at `at` ft in front of hoop 0, others placed by x (ft in front of hoop 0) and y
async function court({ seed = 3, at = 14, side = 0, brain = IDLE, style = 'lock', ball = false } = {}) {
  const sim = await makeSim({ seed, mode: 'practice', you: { style, brain, ball } });
  const you = sim.you, E = sim.layer.engine, h = sim.hoops[0];
  you.animeTeam = 0;
  const X = (fw) => h.x + h.dir * fw;
  E.blink(you, X(at), h.y + side, { anywhere: true, stop: true, face: h.dir > 0 ? 0 : Math.PI });
  const add = (o) => {
    const x = X(o.fw), y = h.y + (o.side || 0);
    const a = sim.add({ name: o.name, x, y, brain: o.brain ?? IDLE, ball: !!o.ball, facing: Math.atan2(h.y - y, h.x - x) });
    a.animeTeam = o.team ?? 1; if (o.style) sim.layer.equip(a, o.style);
    E.blink(a, x, y, { anywhere: true, stop: true, face: o.face ?? Math.atan2(h.y - y, h.x - x) });
    return a;
  };
  return { sim, you, h, X, add, L: sim.layer, E };
}
// a 1v1 with the ball live in `p`'s hands (the test skips the check-up, as the sniper tests do)
function liveWith(sim, p) {
  sim.match.poss.state = 'live';
  for (const a of sim.world.athletes) if (a !== p && a.ball) a.ball = null;
  if (!p.ball) p.ball = new Ball(p.pos.x, p.pos.y);
  sim.run(0.2);
}
const runOf = (p, id) => p.anime.runs.find((r) => !r.done && r.ab.id === id);
const fieldOf = (p) => runOf(p, 'lock.handsUp')?.data.field || null;
const hasStatus = (p, id) => (p.anime?.statuses || []).some((s) => s.id === id);
async function awaken(c, p = c.you) { return withDev(() => { c.L.dev.refill(p, 'awaken', 1); return c.L.activate(p, 'awaken'); }); }
// a held ball dropped as a fast "their" ball (by / lastTouch set as a pass or shot would)
function throwFrom(E, q, v) { const r = E.dropBall(q, v, 'toss'); if (r.ball) { r.ball.by = q; r.ball.lastTouch = q; r.ball.why = 'pass'; } return r.ball; }

// one exact jumper by `shooter` at hoop 0, the dome up first (or not); -> { made, hits, blocked, ... }
async function shotCase({ seed = 3, lockAt = 15.5, shooterAt = 22, side = 0, field = true, dt = 1 / 60 } = {}) {
  const c = await court({ seed, at: lockAt, side });
  const { sim, you, L, E, h } = c;
  const s = c.add({ name: 'Shooter', fw: shooterAt, ball: true });
  const W = watcher(sim);
  run(sim, W, 0.4, null, { fps: 1 / dt });
  const hits = events(L, 'lock:fieldHit'), offs = events(L, 'lock:fieldOff');
  let made = false;
  sim.world.events; // (scores read through hoops below)
  if (field) { const r = L.activate(you, 'a2'); if (!r.ok) return { ok: false, reason: r.reason }; run(sim, W, C.handsUp.raise + 0.05, null, { fps: 1 / dt }); }
  const fieldOn = !!fieldOf(you)?.on;
  const lr = E.launchExact(s, h);
  let scored = 0;
  run(sim, W, 2.6, () => { for (const ev of sim.world.events) if (ev.k === 'score' || ev.k === 'make' || ev.k === 'made') scored++; for (const b of sim.balls) if (b.scored) made = true; }, { fps: 1 / dt });
  return { sim, you, s, W, lr, hits, offs, made: made || scored > 0, fieldOn, c };
}

export const tests = {
  // ---------------------------------------------------------------- the Style is complete
  registered() {
    const S = getStyle('lock'), bad = validateStyle('lock');
    const ids = ['lock.intercept', 'lock.outlet', 'lock.handsUp', 'lock.clamps'];
    const icons = ids.every((id) => { const a = getAbility(id); return a?.icon?.px?.length <= 9 && a.icon.px.every((r) => r.length <= 9) && a.name; });
    const hints = ['lock.intercept', 'lock.outlet', 'lock.handsUp', 'lock.clamps', 'awaken', 'zone'].every((k) => typeof AI[k]?.want === 'function' && typeof AI[k]?.intent === 'function' && AI[k].why);
    const pick = !!(S.title && S.blurb && S.desc && S.moves?.length === 5 && S.rarity === 'legendary');
    const ok = !bad.length && icons && hints && pick && S.awakening?.name === 'ONLY DEFENDER' && S.awakening.slots.a3 === 'lock.clamps'
      && S.awakening.requires == null && getZone('lock.unbreakable')?.name === 'UNBREAKABLE' && typeof COUNTER.threats === 'function' && PERSONALITY.patience >= 0.8;
    return { ok, problems: bad, icons, hints, pick, slots: S.slots, zone: S.zones };
  },

  // ---------------------------------------------------------------- HANDS UP: the volume
  async fieldVolume() {
    const c = await court({});
    const p = c.you, S = fieldSize(p);
    const small = fieldSize({ d: { kH: 0.9, standReach: 7.6 } }), big = fieldSize({ d: { kH: 1.1, standReach: 8.8 } });
    const F = { x: 0, y: 0, R: S.R, Hz: S.Hz };
    const ok = S.R > 4.5 && S.R < 6.5 && S.Hz > 15 && S.Hz < 20 && small.R < S.R && big.R > S.R && small.Hz < big.Hz
      && inField(F, 0, 0, 8) && inField(F, S.R * 0.9, 0, 0.5) && !inField(F, S.R + 1, 0, 0.5) && !inField(F, 0, 0, S.Hz + 1);
    return { ok, R: r3(S.R), Hz: r3(S.Hz), kH: r3(p.d.kH), standReach: r3(p.d.standReach), small: { R: r3(small.R), Hz: r3(small.Hz) }, big: { R: r3(big.R), Hz: r3(big.Hz) } };
  },

  // the exact segment test: a path that crosses the shell between two samples is still found (no tunnelling)
  noTunnelling() {
    const F = { x: 0, y: 0, R: 5, Hz: 14 };
    const out = [];
    for (const v of [120, 200, 400, 1200]) {
      // a ball skimming through the dome's edge from outside: at 400 and 1200 ft/s both ends of the step are outside
      const h = 1 / 120, L = v * h;
      const b = { x: -1.6, y: 5.2, z: 3, vx: v, vy: 0, vz: 0 };
      const startIn = inField(F, b.x, b.y, b.z), endIn = inField(F, b.x + L, b.y, b.z);
      const hit = crossField(F, b, h);
      out.push({ v, step: r3(L), startIn, endIn, hit: !!hit, into: hit?.into, t: r3(hit?.t) });
    }
    const naive = out.filter((o) => !o.startIn && !o.endIn).map((o) => o.v);
    const ok = out.every((o) => o.hit && o.into && !o.startIn) && naive.includes(400) && naive.includes(1200);
    return { ok, cases: out, naiveEndpointTestMisses: naive };
  },

  // a jumper from outside the dome bounces off it; the same shot with no dome goes in
  async shotBouncesOff() {
    const base = await shotCase({ field: false });
    const blocked = await shotCase({ field: true });
    const kinds = blocked.hits.map((e) => e.kind);
    const ok = base.lr.ok && blocked.lr.ok && base.made && !blocked.made && blocked.fieldOn && kinds.includes('block') && base.W.ok() && blocked.W.ok();
    base.sim.dispose(); blocked.sim.dispose();
    return { ok, noField: { made: base.made }, field: { made: blocked.made, hits: blocked.hits.length, kinds, at: blocked.hits[0] && { x: r3(blocked.hits[0].at.x - H0.x), z: r3(blocked.hits[0].at.z) } }, watch: blocked.W.sum() };
  },

  // the dome stands in the way wherever he is between: a sweep of positions in front of the shooter
  async shotSweep() {
    const rows = [];
    for (const gap of [2.5, 4, 5.5, 7, 9, 11]) {
      const r = await shotCase({ lockAt: 22 - gap, field: true });
      rows.push({ gap, made: r.made, hits: r.hits.length, kind: r.hits[0]?.kind || null, held: r.hits[0]?.dunk ? 'held' : r.hits.length ? 'free' : null });
      r.sim.dispose();
    }
    const ok = rows.filter((x) => x.gap <= 7).every((x) => !x.made && x.hits > 0);
    return { ok, rows };
  },

  // high arcs: a jumper released high (10 ft) 5 ft from him, apex ~16-17 ft over his head, still meets the dome
  async highArcMeetsDome() {
    const rows = [];
    for (const [gap, vz] of [[5, 19], [5, 22], [7, 21], [3, 24]]) {
      const c = await court({ at: 22 - gap });
      const { sim, you, L, E, h } = c;
      const s = c.add({ name: 'S', fw: 22, ball: true });
      const W = watcher(sim); run(sim, W, 0.4);
      L.activate(you, 'a2'); run(sim, W, C.handsUp.raise + 0.05);
      const hits = events(L, 'lock:fieldHit');
      const b0 = s.ball;
      const fb = throwFrom(E, s, { vx: -h.dir * 15, vy: 0, vz });
      fb.z = 10;                                              // (a free ball of theirs on a jumper's arc)
      let apex = 0; run(sim, W, 1.6, () => { apex = Math.max(apex, fb.z); });
      rows.push({ gap, vz, hit: hits.length > 0, kind: hits[0]?.kind, hitZ: hits[0] && r3(hits[0].at.z), apex: r3(apex) });
      sim.dispose();
    }
    return { ok: rows.every((r) => r.hit), rows };
  },

  // an opposing shooter in the air with the ball inside the dome loses it (a block, out of his hands)
  async airborneShooterBlocked() {
    const r = await shotCase({ lockAt: 19.5, shooterAt: 22 });
    const held = r.hits.find((e) => e.dunk);
    const ok = !!held && held.kind === 'block' && !r.made && r.W.ok();
    r.sim.dispose();
    return { ok, held: !!held, hits: r.hits.map((e) => e.kind), made: r.made, watch: r.W.sum() };
  },

  // a pass through the dome bounces off and never reaches its man; fast passes too; their catches inside: never
  async passBounces() {
    const out = [];
    for (const speed of [30, 60, 120]) {
      const c = await court({ at: 20 });
      const { sim, you, L, E } = c;
      const passer = c.add({ name: 'P', fw: 34, ball: true, team: 1 }), rcv = c.add({ name: 'R', fw: 6, team: 1 });
      const W = watcher(sim);
      run(sim, W, 0.4);
      L.activate(you, 'a2'); run(sim, W, C.handsUp.raise + 0.05);
      const hits = events(L, 'lock:fieldHit');
      const b = passer.ball, dx = rcv.pos.x - b.x, dy = rcv.pos.y - b.y, l = Math.hypot(dx, dy);
      const fb = throwFrom(E, passer, { vx: (dx / l) * speed, vy: (dy / l) * speed, vz: 2 });
      fb.passTo = rcv;
      let caught = null;
      run(sim, W, 1.2, () => { if (rcv.ball || passer.ball) caught = rcv.ball ? 'receiver' : 'passer'; });
      out.push({ speed, hits: hits.length, kind: hits[0]?.kind, rcv: !!rcv.ball, caught, watch: W.ok() });
      sim.dispose();
    }
    const ok = out.every((o) => o.hits >= 1 && !o.rcv && o.watch);
    return { ok, cases: out };
  },

  // your own team's balls pass straight through it; and a shot nowhere near it is untouched (bit for bit)
  async ownBallsAndOthersUntouched() {
    const c = await court({ at: 20 });
    const { sim, you, L, E } = c;
    const mate = c.add({ name: 'M', fw: 34, ball: true, team: 0 }), m2 = c.add({ name: 'M2', fw: 6, team: 0 });
    const W = watcher(sim);
    run(sim, W, 0.4);
    L.activate(you, 'a2'); run(sim, W, C.handsUp.raise + 0.05);
    const hits = events(L, 'lock:fieldHit');
    const b = mate.ball, dx = m2.pos.x - b.x, dy = m2.pos.y - b.y, l = Math.hypot(dx, dy);
    const pr = E.pass(mate, m2, 'hard');
    let got = false; run(sim, W, 1.2, () => { if (m2.ball) got = true; });
    sim.dispose();
    // the unrelated shot: two identical courts, a shot at the other end; one has the dome up, far away
    const trace = async (field) => {
      const k = await court({ at: 14, seed: 9 });
      const s = k.add({ name: 'S', fw: 70, side: 8, ball: true });
      const W2 = watcher(k.sim); run(k.sim, W2, 0.4);
      if (field) k.L.activate(k.you, 'a2');
      run(k.sim, W2, C.handsUp.raise + 0.05);
      k.E.launchExact(s, k.h);
      const path = [];
      run(k.sim, W2, 1.6, () => { const fb2 = k.sim.balls[0] || s.ball; path.push(fb2 ? [r3(fb2.x), r3(fb2.y), r3(fb2.z)].join(',') : '-'); });
      k.sim.dispose();
      return path.join(';');
    };
    const a = await trace(false), b2 = await trace(true);
    const ok = pr.ok && hits.length === 0 && got && W.ok() && a === b2 && a.length > 100;
    return { ok, ownPassHits: hits.length, mateCaught: got, unrelatedIdentical: a === b2, samples: a.split(';').length };
  },

  // he moves heavily while it stands (0.55 of his speed), their bodies inside are slowed, and it all goes on time
  async slowAndExpiry() {
    const dir = { x: HOOPS[0].dir ?? 1, y: 0 };
    const c = await court({ at: 8, brain: () => ({ dir, sprint: true }) });
    const { sim, you, L } = c;
    const opp = c.add({ name: 'O', fw: 8, side: 3.5, team: 1, brain: () => ({ dir, sprint: true }) });
    const W = watcher(sim, 0);
    run(sim, W, 1.2);
    const v0 = Math.hypot(you.vel.x, you.vel.y);
    const offs = events(L, 'lock:fieldOff');
    const t0 = L.now();
    L.activate(you, 'a2');
    let pressed = false, v1 = 0, n = 0;
    run(sim, W, 1.4, () => { if (hasStatus(opp, 'lock.press')) pressed = true; });
    run(sim, W, 0.6, () => { v1 += Math.hypot(you.vel.x, you.vel.y); n++; });
    v1 /= n;
    until(sim, W, () => offs.length > 0, 4);
    const tOff = L.now() - t0;
    run(sim, W, 0.3);
    const clean = !hasStatus(you, 'lock.handsUp') && !hasStatus(opp, 'lock.press') && !fieldOf(you);
    const expect = C.handsUp.raise + C.handsUp.dur;
    const ratio = v1 / v0;
    const ok = ratio > 0.45 && ratio < 0.66 && pressed && Math.abs(tOff - expect) < 0.06 && clean && offs[0]?.why === 'time';
    sim.dispose();
    return { ok, speed: { before: r3(v0), inField: r3(v1), ratio: r3(ratio) }, opponentPressed: pressed, fieldOffAt: r3(tOff), expected: r3(expect), why: offs[0]?.why, clean };
  },

  // hands: a free ball inside the dome is out of their reach (no touch, no catch); with no dome they take it
  async handsAndCatchesShielded() {
    const one = async (field) => {
      const c = await court({ at: 20 });
      const { sim, you, L, E } = c;
      const o = c.add({ name: 'O', fw: 17.5, team: 1, ball: true });
      const W = watcher(sim); run(sim, W, 0.4);
      if (field) { L.activate(you, 'a2'); run(sim, W, C.handsUp.raise + 0.05); }
      // the ball pops loose at his feet, inside the dome (as if a teammate of his had lost it there)
      const fb = throwFrom(E, o, { vx: 0.5, vy: 0, vz: 1 }); fb.why = 'loose';
      const touches = [];
      let got = null;
      run(sim, W, 1.5, () => { for (const ev of sim.world.events) if (ev.k === 'touch' && ev.by === o) touches.push(ev.kind); if (o.ball) got = 'opp'; if (you.ball) got = got || 'lock'; return !got; });
      sim.dispose();
      return { got, touches: touches.length, watch: W.ok() };
    };
    const off = await one(false), on = await one(true);
    const ok = off.got === 'opp' && on.got !== 'opp' && on.touches === 0 && on.watch;
    return { ok, noField: off, field: on };
  },

  // ---------------------------------------------------------------- INTERCEPT
  async interceptTakesPass() {
    const c = await court({ at: 20, side: 3 });
    const { sim, you, L, E } = c;
    const passer = c.add({ name: 'P', fw: 34, ball: true }), rcv = c.add({ name: 'R', fw: 8 });
    const W = watcher(sim);
    run(sim, W, 0.4);
    const pre = L.activate(you, 'a1');                       // their ball is held, his teammate is there: allowed
    const res = events(L, 'ability:resolve'), ints = events(L, 'ball:intercept');
    const pr = E.pass(passer, rcv, 'normal');
    until(sim, W, () => you.ball || rcv.ball, 2.5);
    const ok = pre.ok && pr.ok && !!you.ball && !rcv.ball && ints.length === 1 && W.ok() && ints[0].from === passer;
    sim.dispose();
    return { ok, activated: pre, lockHas: !!you.ball, receiverHas: !!rcv.ball, intercepts: ints.length, from: ints[0]?.from?.name, resolves: res.length, watch: W.sum() };
  },

  // a hard pass, read after it's thrown
  async interceptHardPassMidFlight() {
    const c = await court({ at: 20, side: 4 });
    const { sim, you, L, E } = c;
    const passer = c.add({ name: 'P', fw: 38, ball: true }), rcv = c.add({ name: 'R', fw: 4 });
    const W = watcher(sim);
    run(sim, W, 0.4);
    E.pass(passer, rcv, 'hard');
    until(sim, W, () => sim.balls.some((b) => b.why === 'pass'), 1);
    const b = sim.balls.find((x) => x.why === 'pass');
    const plan = b && interceptPlan(you, b, E);
    const r = L.activate(you, 'a1');
    until(sim, W, () => you.ball || rcv.ball, 2);
    const ok = !!b && !!plan && r.ok && !!you.ball && !rcv.ball && W.ok();
    sim.dispose();
    return { ok, passSpeed: b && r3(Math.hypot(b.vx, b.vy)), plan: plan && { t: r3(plan.t), d: r3(plan.d) }, lockHas: !!you.ball, watch: W.sum() };
  },

  // only passes: own team's pass, a shot, a loose ball are refused; out of reach = a whiff (6 s). Directive 09 §16
  // (docs/anime/abilities-audit.md): a defensive window starts before the pass - a carrier with nobody in sight (the
  // 1v1, 'no lanes') is no longer a refusal: the read starts and takes whatever pass crosses it, or whiffs for 6 s
  async interceptOnlyPasses() {
    const rows = {};
    {
      const c = await court({ at: 20 });
      const m = c.add({ name: 'M', fw: 30, ball: true, team: 0 }); c.add({ name: 'M2', fw: 6, team: 0 });
      const W = watcher(c.sim); run(c.sim, W, 0.3);
      rows.ownTeam = c.L.activate(c.you, 'a1').reason || 'ok';
      c.sim.dispose();
    }
    {
      const c = await court({ at: 20 });
      c.add({ name: 'S', fw: 30, ball: true });                // alone: nobody to pass to - the read still starts
      const W = watcher(c.sim); run(c.sim, W, 0.3);
      rows.noMates = c.L.activate(c.you, 'a1').reason || 'ok';
      run(c.sim, W, 2.0);
      rows.noMatesCd = r3(c.L.state(c.you).slots.a1.cd);       // the read took nothing: the whiff cooldown, not 65 s
      c.sim.dispose();
    }
    {
      const c = await court({ at: 20 });
      const s = c.add({ name: 'S', fw: 30, ball: true });
      const W = watcher(c.sim); run(c.sim, W, 0.3);
      c.E.launchExact(s, c.h); run(c.sim, W, 0.6);
      rows.shotInAir = c.L.activate(c.you, 'a1').reason || 'ok';
      c.sim.dispose();
    }
    {
      const sim = await makeSim({ seed: 4, mode: '1v1', you: { style: 'lock', brain: IDLE }, opp: { brain: IDLE } });
      sim.until(() => sim.match.phase === 'live' || sim.match.phase === 'check', 6);
      sim.run(0.3);
      rows.oneOnOne = sim.layer.activate(sim.you, 'a1').reason || (sim.opp.ball ? 'ok' : 'ok (lock has ball)');
      sim.dispose();
    }
    let whiff = null;
    {
      const c = await court({ at: 70, side: 20 });
      const passer = c.add({ name: 'P', fw: 30, ball: true }), rcv = c.add({ name: 'R', fw: 8 });
      const W = watcher(c.sim); run(c.sim, W, 0.3);
      const fails = events(c.L, 'ability:fail');
      const r = c.L.activate(c.you, 'a1');
      c.E.pass(passer, rcv, 'normal');
      run(c.sim, W, 1.6);
      const st = c.L.state(c.you).slots.a1;
      whiff = { started: r.ok, reason: fails[0]?.reason, cd: r3(st.cd ?? st.left ?? null), rcv: !!rcv.ball };
      c.sim.dispose();
    }
    const ok = rows.ownTeam === 'no pass' && rows.noMates === 'ok' && rows.noMatesCd > 0 && rows.noMatesCd <= C.intercept.whiffCooldown
      && rows.shotInAir !== 'ok' && rows.oneOnOne !== 'no lanes'
      && whiff.started && whiff.rcv && whiff.cd > 3 && whiff.cd <= C.intercept.whiffCooldown;
    return { ok, refused: rows, whiff };
  },

  // the follow-up: a hard outlet to the open teammate within the window
  async interceptOutlet() {
    const c = await court({ at: 20, side: 3 });
    const { sim, you, L, E } = c;
    const passer = c.add({ name: 'P', fw: 34, ball: true }), rcv = c.add({ name: 'R', fw: 8 });
    const mate = c.add({ name: 'Mate', fw: 50, side: -10, team: 0 });
    const W = watcher(sim);
    run(sim, W, 0.4);
    L.activate(you, 'a1');
    E.pass(passer, rcv, 'normal');
    until(sim, W, () => you.ball || rcv.ball, 2.5);
    run(sim, W, 0.3);
    const slot = L.state(you).slots.a1;
    const fu = slot.followup?.id;
    const r = L.activate(you, 'a1', { dir: { x: mate.pos.x - you.pos.x, y: mate.pos.y - you.pos.y } });
    const got = until(sim, W, () => !!mate.ball, 2.5);
    const ok = fu === 'lock.outlet' && r.ok && got && W.ok();
    sim.dispose();
    return { ok, followup: fu, outlet: r.ok || r.reason, mateGot: got, watch: W.sum() };
  },

  // ---------------------------------------------------------------- CLAMPS
  // 1v1 (half court: always the own-half variant): knocked loose and run down; he is stunned; one use
  async clampsDefend() {
    const sim = await makeSim({ seed: 6, mode: '1v1', rules: { check: false }, you: { style: 'lock', brain: IDLE, ball: false }, opp: { brain: IDLE } });
    const L = sim.layer, E = L.engine, you = sim.you, opp = sim.opp;
    liveWith(sim, opp);
    E.blink(you, opp.pos.x + 7, opp.pos.y + 1, { anywhere: true, stop: true, face: Math.PI });
    const W = watcher(sim);
    run(sim, W, 0.2);
    const aw = await awaken({ L, you }, you);
    const strike = events(L, 'lock:clampsStrike'), rec = events(L, 'lock:clampsRecover');
    let stunned = false; L.bus.on('status:apply', (e) => { if (e.who === opp && e.status.id === 'lock.clamped') stunned = true; });
    const r = L.activate(you, 'a3');
    run(sim, W, 2.2);
    const again = L.activate(you, 'a3');
    const ok = aw.ok && r.ok && strike[0]?.variant === 'defend' && stunned && !!you.ball && rec.length === 1 && W.ok() && !again.ok;
    sim.dispose();
    return { ok, awaken: aw.ok || aw.reason, oppHadBall: !!strike[0], activated: r.ok || r.reason, variant: strike[0]?.variant, stunned, lockHas: !!you.ball, recovered: rec.length, secondUse: again.reason, watch: W.sum() };
  },

  // attacking half with a teammate under the glass: taken, then tossed off the backboard into his hands
  async clampsBankToss() {
    const c = await court({ at: 26 });
    const { sim, you, L, E, h } = c;
    const v = c.add({ name: 'V', fw: 31, side: 2, ball: true });
    const mate = c.add({ name: 'Big', fw: 5.5, side: -3, team: 0 });
    const W = watcher(sim);
    run(sim, W, 0.4);
    await awaken(c);
    const strike = events(L, 'lock:clampsStrike'), toss = events(L, 'lock:clampsToss');
    let banked = false; const r = L.activate(you, 'a3');
    let bx = null;
    run(sim, W, 3, () => { for (const b of sim.balls) if (b.lockToss && Math.abs(b.x - h.boardX) < 0.6 && b.z > 9) { banked = true; bx = { z: r3(b.z) }; } return !mate.ball; });
    const ok = r.ok && strike[0]?.variant === 'attack' && toss[0]?.how === 'bank' && banked && !!mate.ball && W.ok();
    sim.dispose();
    return { ok, activated: r.ok || r.reason, variant: strike[0]?.variant, toss: toss[0]?.how, offGlass: banked, glass: bx, mateHas: !!mate.ball, watch: W.sum() };
  },

  // the toss solver against the engine's own physics, across a spread of starts and targets
  async bankSolver() {
    const c = await court({});
    const hoop = c.h, rows = [];
    for (const [sx, sy, gx, gy] of [[24, 0, 5, -3], [28, 10, 7, -4], [18, 2, 4.5, 2], [26, -6, 5.5, 3], [22, 4, 6, -3.5], [32, -2, 5, 2.5]]) {
      const s0 = { x: hoop.x + hoop.dir * sx, y: hoop.y + sy, z: 5 }, g = { x: hoop.x + hoop.dir * gx, y: hoop.y + gy, z: C.clamps.catchZ };
      const sol = solveBankToss(s0, hoop, g);
      rows.push({ from: [sx, sy], to: [gx, gy], solved: !!sol, miss: sol && r3(sol.miss), glass: sol && [r3(sol.bank.y - hoop.y), r3(sol.bank.z)], t: sol && r3(sol.t) });
    }
    c.sim.dispose();
    const ok = rows.filter((r) => r.solved).length >= 4 && rows.every((r) => !r.solved || (r.miss < 0.3 && r.glass[1] >= 9.4 && r.glass[1] <= 13.6));
    return { ok, rows };
  },

  // no teammate under the glass: he keeps it (attacking half); a shooter in his motion can't be clamped
  async clampsFallbacks() {
    const c = await court({ at: 26 });
    const { sim, you, L, E } = c;
    const v = c.add({ name: 'V', fw: 31, side: 2, ball: true });
    const W = watcher(sim); run(sim, W, 0.4);
    await awaken(c);
    const toss = events(L, 'lock:clampsToss');
    const r = L.activate(you, 'a3');
    run(sim, W, 1.5);
    const kept = toss[0]?.how === 'keep' && !!you.ball;
    sim.dispose();
    const c2 = await court({ at: 26 });
    const s = c2.add({ name: 'S', fw: 30, ball: true });
    const W2 = watcher(c2.sim); run(c2.sim, W2, 0.4);
    await awaken(c2);
    c2.E.launchExact(s, c2.h); run(c2.sim, W2, 0.1);
    const r2 = c2.L.activate(c2.you, 'a3');
    const st = c2.L.state(c2.you).slots.a3;
    c2.sim.dispose();
    const ok = r.ok && kept && W.ok() && !r2.ok && r2.reason === 'shooting';
    return { ok, kept, shooterRefused: r2.reason, usesLeft: st?.uses ?? st?.charges };
  },

  // ---------------------------------------------------------------- UNBREAKABLE
  async unbreakableResistsOnlyAnkle() {
    const c = await court({ at: 20 });
    const { sim, you, L, E } = c;
    const o = c.add({ name: 'O', fw: 24 });
    const W = watcher(sim, 0); run(sim, W, 0.3);
    const z = await withDev(() => { L.dev.refill(you, 'zone'); return L.activate(you, 'zone'); });
    const resist = events(L, 'status:resist');
    const k1 = E.knockdown(you, 0.9, { x: 1, y: 0 }, { by: o, source: 'test', cause: 'failedStealAnkle', name: 'CROSSED', id: 'test.crossed' });
    run(sim, W, 0.1);
    const downAfterAnkle = !!you.down;
    const s1 = E.stun(you, 0.4, { by: o, source: 'test', name: 'STUN', id: 'test.stun' });
    run(sim, W, 0.05);
    const stunned = hasStatus(you, 'test.stun');
    const ok = z.ok && resist.some((e) => e.cause === 'failedStealAnkle') && !downAfterAnkle && stunned;
    sim.dispose();
    return { ok, zone: z.ok || z.reason, resisted: resist.map((e) => e.cause), downAfterAnkle, stunStillLands: stunned, knock: k1?.ok ?? k1, stun: s1?.ok ?? s1 };
  },

  // QA F4: what puts a reaching LOCK down in play is the street engine's balance, not a status: his own swipe comes up
  // empty (defense/moves.js) and the reversal of his committed body (contact/commit.js, the crossover's work) kicks
  // him. A real run: LOCK sprints out, swipes at a ball out of reach, then turns back. A bump of instability just
  // before the turn (`bump`, the same in every case) stands in for a defender less steady than this profile, so the
  // plain case does fall. On UNBREAKABLE the same play wobbles him but he stays up (one hold event); with no reach
  // in it, the same turn and a bigger bump still drop him (only the failed reach is covered).
  async unbreakableFailedReach() {
    const one = async (zone, swipeAt, bump, revAt = 1.1) => {
      const S = { t0: null, sw: false, b: false };
      const brain = (t, p) => {
        if (S.t0 == null) return {};
        const u = p.time - S.t0, ahead = { x: p.pos.x + 7, y: p.pos.y, z: 2.6, vx: 0, vy: 0 }, moves = [];
        if (swipeAt != null && u >= swipeAt && !S.sw) { S.sw = true; moves.push('swipe'); }
        if (u >= revAt - 0.03 && !S.b) { S.b = true; p.addInstability(bump, { x: 1, y: 0 }); }
        return { dir: { x: u > revAt ? -1 : 1, y: 0 }, def: { ball: ahead, handler: ahead }, moves };
      };
      const sim = await makeSim({ seed: 5, mode: 'practice', you: { style: 'lock', brain, ball: false } });
      const L = sim.layer, E = L.engine, p = sim.you, h = sim.hoops[0];
      E.blink(p, h.x + h.dir * 40, h.y, { anywhere: true, stop: true, face: 0 });
      const z = zone ? await withDev(() => { L.dev.refill(p, 'zone'); return L.activate(p, 'zone'); }) : { ok: null };
      sim.run(0.05);
      const holds = events(L, 'lock:unbreakableHold');
      S.t0 = p.time;
      let fell = false, swiped = false, peak = 0;
      sim.run(2.5, () => { if (p.down) fell = true; if (p.move?.name === 'swipe') swiped = true; peak = Math.max(peak, p.bal.stumble); });
      const out = { zone: z.ok, swiped, fell, peakStumble: r3(peak), turnKick: r3(p.commit?.last), holds: holds.length };
      sim.dispose();
      return out;
    };
    const plain = await one(false, 0.6, 0.3), unb = await one(true, 0.6, 0.3), noReach = await one(true, null, 0.8);
    const ok = plain.swiped && plain.fell && unb.zone === true && unb.swiped && !unb.fell && unb.holds >= 1 && unb.peakStumble < 1 && noReach.zone === true && !noReach.swiped && noReach.fell;
    return { ok, plain, unbreakable: unb, unbreakableNoReach: noReach };
  },

  // ---------------------------------------------------------------- robustness
  // the same game twice: identical; any fps: the dome still stops the shot
  async deterministicAndFps() {
    const sig = async () => { const r = await shotCase({ seed: 5 }); const s = r.hits.map((e) => [r3(e.at.x), r3(e.at.z), e.kind].join(',')).join(';') + '|' + r.sim.balls.map((b) => [r3(b.x), r3(b.y), r3(b.z)].join(',')).join(';'); r.sim.dispose(); return s; };
    const a = await sig(), b = await sig();
    const fps = [];
    for (const f of [30, 60, 144]) { const r = await shotCase({ dt: 1 / f }); fps.push({ fps: f, made: r.made, hits: r.hits.length }); r.sim.dispose(); }
    const ok = a === b && a.length > 3 && fps.every((x) => !x.made && x.hits > 0);
    return { ok, identical: a === b, fps };
  },

  // spam and cancel: presses while running are refused cleanly; a stun mid-dome takes it down with its rules
  async spamAndCancel() {
    const c = await court({ at: 20 });
    const { sim, you, L, E } = c;
    const o = c.add({ name: 'O', fw: 23 });
    const W = watcher(sim, 0); run(sim, W, 0.3);
    const rs = [];
    for (let i = 0; i < 6; i++) { rs.push(L.activate(you, 'a2').ok); run(sim, W, 0.05); }
    run(sim, W, 0.4);
    const offs = events(L, 'lock:fieldOff');
    E.stun(you, 0.5, { by: o, source: 'test', name: 'STUN', id: 'test.stun' });
    run(sim, W, 0.1);
    const gone = !fieldOf(you) && offs.length === 1 && !hasStatus(you, 'lock.handsUp') && !hasStatus(o, 'lock.press');
    run(sim, W, 1);
    const ok = rs.filter(Boolean).length === 1 && gone && L.errors.length === 0;
    sim.dispose();
    return { ok, presses: rs, stoppedBy: offs[0]?.why, gone, errors: L.errors.length };
  },

  // a reset (new game) mid-dome: the rules and statuses are gone, nothing throws
  async resetMidField() {
    const sim = await makeSim({ seed: 8, mode: '1v1', rules: { check: false }, you: { style: 'lock', brain: IDLE, ball: false }, opp: { brain: 'ai' } });
    const L = sim.layer;
    liveWith(sim, sim.opp);
    const r = L.activate(sim.you, 'a2');
    sim.run(0.8);
    sim.newGame();
    sim.run(2);
    const ok = r.ok && !hasStatus(sim.you, 'lock.handsUp') && L.errors.length === 0 && sim.world.athletes.every((a) => !hasStatus(a, 'lock.press'));
    sim.dispose();
    return { ok, activated: r.ok || r.reason, errors: L.errors.length };
  },

  // AI vs AI 1v1, LOCK on both sides, meters refilled: long game, possession clean, no errors
  async longGames() {
    const out = [];
    for (const seed of [2, 3]) {
      const sim = await makeSim({ seed, mode: '1v1', you: { style: 'lock' }, opp: { style: 'lock' } });
      const W = watcher(sim);
      const used = {};
      sim.layer.bus.on('ability:start', (e) => { const id = e.ab?.id || e.id; used[id] = (used[id] || 0) + 1; });
      let t = 0;
      await withDev(async () => {
        sim.run(120, (s) => { W.check(); t += 1 / 60; if (t > 10) { t = 0; for (const p of [s.you, s.opp]) { s.layer.dev.refill(p, 'both'); s.layer.dev.resetCooldowns(p); s.layer.activate(p, 'a2'); } } if (s.match?.phase === 'over') s.newGame(); }, { stopAtOver: false });
      });
      out.push({ seed, used, errors: sim.layer.errors.length, bus: sim.layer.bus.errors, watch: W.sum() });
      sim.dispose();
    }
    const ok = out.every((o) => o.errors === 0 && !o.bus && o.watch.doubleHold === 0 && o.watch.shared === 0);
    return { ok, games: out };
  },

  // the AI hints: pure, sensible, and COUNTER shows the dome's volume
  async aiHints() {
    const c = await court({ at: 14 });
    const { sim, you, L, E } = c;
    const o = c.add({ name: 'O', fw: 19, ball: true });
    const W = watcher(sim); run(sim, W, 0.3);
    const view = { p: you, layer: L, engine: E, state: L.state(you), opps: [o], mates: [], holder: o, ball: o.ball, hoop: c.h, defHoop: c.h, live: true, poss: 'opp',
      me: { hasBall: false }, them: [{ p: o, d: hyp(o.pos, you.pos), hasBall: true, running: [], statuses: [] }], us: [] };
    const wants = Object.fromEntries(['lock.intercept', 'lock.handsUp', 'lock.clamps', 'awaken', 'zone'].map((k) => [k, r3(AI[k].want(view))]));
    L.activate(you, 'a2'); run(sim, W, C.handsUp.raise + 0.05);
    const seen = { statuses: you.anime.statuses.map((s) => s), running: [] };
    const th = COUNTER.threats(you, seen, { layer: L, engine: E });
    const f = th.find((x) => x.kind === 'field');
    const st = you.anime.statuses.find((x) => x.id === 'lock.handsUp');
    const S = fieldSize(you);
    const ok = st?.cat === 'field' && st.data.r > 0 && st.data.z1 > 0 && wants['lock.intercept'] === 0 && wants['lock.handsUp'] > 0.4 && wants['lock.clamps'] > 0.5 && !!f && Math.abs(f.r - S.R) < 1e-6 && Math.abs(f.z1 - S.Hz) < 1e-6 && Math.abs(f.x - you.pos.x) < 1e-6;
    sim.dispose();
    return { ok, wants, status: st && { cat: st.cat, r: r3(st.data.r), z1: r3(st.data.z1) }, field: f && { r: r3(f.r), z1: r3(f.z1) } };
  },
};
