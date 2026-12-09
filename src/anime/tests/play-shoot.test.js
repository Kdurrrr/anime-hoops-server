// Shooting, pump fakes and fadeaways (A5; directive 07 §11-13, §27 situations 3-4, §35 Shooting; docs/anime/play-shoot.md):
// hold = a shot, tap = a pump fake (a tap never launches; one hold, one shot; the threshold edges), the range profile in
// court feet, the player's aim (backboard box), fades with real displacement while the basket aim holds, the 2 / 3 at
// the release spot, what is blockable when, the fake's i-frames and its root, shot after a fake, the catch-and-shoot
// buffer, no meter ever, the wall pass, range / aim Zones through pp caps, the legacy AI's shots, determinism. Every
// test checks the ball integrity after every frame.
//   node tools/anime-test.mjs play-shoot
import { makeSim } from './harness.js';
import { ACT, EV, REASON, STEAL_OUT, INPUT } from '../play/contracts.js';
import { SHOOT_EV } from '../play/shoot.js';
import { P, validate, entry, keys, EVIDENCE } from '../parity/index.js';
import { SUBSTEP } from '../sim.js';
import { COURT } from '../../config.js';

const NO_STOP = { stopAtOver: false };
const CX = COURT.x + COURT.w / 2, CY = COURT.y + COURT.h / 2;
const r3 = (x) => Math.round(x * 1000) / 1000;

// you (brain: the stick below, so a test can push it) alone in practice, with the play layer
function opts(seed = 7) {
  const ctl = { stick: null };
  return { ctl, o: { seed, mode: 'practice', you: { brain: () => ({ dir: ctl.stick || { x: 0, y: 0 } }) }, play: true } };
}
async function withSim(fn, seed = 7) {
  const { ctl, o } = opts(seed);
  const sim = await makeSim(o);
  sim.ctl = ctl;
  try { return await fn(sim); } finally { sim.dispose(); }
}
function listen(sim, types) {
  const got = [];
  const offs = types.map((ty) => sim.layer.bus.on(ty, (e) => got.push({ type: ty, ...e })));
  got.off = () => offs.forEach((o) => o());
  return got;
}
const hoopOf = (sim) => sim.hoops[0];
// a spot D ft from the rim straight out (lat: across)
const spot = (sim, D, lat = 0) => { const h = hoopOf(sim), c = h.rimCenter(); return { x: c.x + h.dir * D, y: c.y + lat }; };
function place(sim, p, at) {
  sim.play.engine.blink(p, at.x, at.y);
  p.vel.x = 0; p.vel.y = 0;
  if (!p.ball) sim.play.ball.restart(p, {});
}
function setup(sim, at, people = []) {
  const you = sim.you; you.animeTeam = 0;
  const out = { you };
  for (const o of people) {
    const a = sim.add({ name: o.name, x: o.x, y: o.y, brain: o.brain || 'idle', facing: o.facing ?? Math.PI });
    a.animeTeam = o.team ?? 1;
    out[o.name] = a;
  }
  place(sim, you, at);
  sim.run(0.3, null, NO_STOP);
  return out;
}
function run(sim, s, each = null) {
  let bad = null;
  sim.run(s, (S) => {
    const I = S.play.ball.integrity();
    if (!I.ok && !bad) bad = { t: r3(S.play.now()), bad: I.bad, problems: I.problems.slice(0, 3) };
    return each ? each(S) : undefined;
  }, NO_STOP);
  return bad;
}
const clearBalls = (sim) => { for (const b of [...sim.balls]) if (!b.heldBy) sim.balls.splice(sim.balls.indexOf(b), 1); };
// a human-style hold of the shoot key for s seconds (the input's own clock releases it)
function hold(sim, p, s) { sim.play.input.holdFor(p, INPUT.SHOOT, s); return sim.play.input.press(p, ACT.SHOOT, {}); }
const phaseOf = (sim, p) => sim.play.actions.current(p);
// your own K through play.input (setHuman): down at the first frame, up `upAfter` s later (null = held through)
function keyShot(sim, p, upAfter) {
  let t0 = null, up = false;
  sim.play.input.setHuman(p, () => {
    const t = sim.play.now();
    if (t0 == null) { t0 = t; return { pressed: ['KeyK'], down: new Set(['KeyK']) }; }
    if (!up && upAfter != null && t - t0 >= upAfter - 1e-9) { up = true; return { released: ['KeyK'], down: new Set() }; }
    return { down: up ? new Set() : new Set(['KeyK']) };
  });
}
// one keyed shot from 16 ft: the meter result, the release's odds and factors
async function meterShot(upAfter, seed = 7) {
  return withSim(async (sim) => {
    const { you } = setup(sim, spot(sim, 16));
    const ev = listen(sim, [SHOOT_EV.METER, SHOOT_EV.RELEASE]);
    keyShot(sim, you, upAfter);
    const bad = run(sim, 1.2);
    sim.play.input.setHuman(you, null);
    ev.off();
    const m = ev.find((e) => e.type === SHOOT_EV.METER), r = ev.find((e) => e.type === SHOOT_EV.RELEASE);
    const M = you.play?.shotMeter;
    return { meter: m ? { grade: m.grade, green: m.green, dt: m.dt, win: m.win } : null, odds: r ? +r.odds.toFixed(4) : null, green: !!r?.factors?.green, res: M?.res ? { ...M.res } : null, bad };
  }, seed);
}
// one shot from `at` (hold, default aim = the attack basket); watch it to the end
function shootFrom(sim, at, { aim, dir, secs = 3.5, each = null } = {}) {
  const you = sim.you;
  place(sim, you, at);
  sim.run(0.2, null, NO_STOP);
  const ev = listen(sim, [SHOOT_EV.RELEASE, EV.BALL_RELEASE]);
  const r = sim.play.shoot.begin(you, { aim, dir });
  let rec = null;
  const bad = run(sim, secs, (S) => { const b = S.balls.find((x) => x.shot?.anime); if (b) rec = b.shot; return each ? each(S) : undefined; });
  ev.off();
  const rel = ev.find((e) => e.type === SHOOT_EV.RELEASE);
  clearBalls(sim);
  return { begin: r.ok, reason: r.reason, rec, rel, releases: ev.filter((e) => e.type === EV.BALL_RELEASE).length, bad };
}

export const tests = {
  // the parity entries this module reads exist, are valid, keep their evidence tags; no stamina
  async parity() {
    const mine = [...keys('shoot.'), ...keys('fade.'), ...keys('fake.')];
    const problems = validate().filter((x) => mine.some((k) => x.startsWith(k + ':')));
    const tally = {}; for (const k of mine) { const ev = entry(k).ev; tally[ev] = (tally[ev] || 0) + 1; }
    const ok = problems.length === 0 && mine.every((k) => EVIDENCE.includes(entry(k).ev)) && mine.length >= 30
      && entry('shoot.input').ev === 'official' && entry('shoot.release').ev === 'observed' && P('shoot.meter') === false;
    return { ok, keys: mine.length, tally, problems };
  },

  // a tap never launches: released before shoot.tapMax it becomes a pump fake on the floor (the body never leaves the
  // ground), the ball stays, EV.FAKE fires, and the faker is rooted afterwards
  async tapNeverLaunches() {
    return withSim(async (sim) => {
      const { you } = setup(sim, spot(sim, 15));
      const ev = listen(sim, [EV.FAKE, EV.BALL_RELEASE, SHOOT_EV.DECIDE]);
      const r = hold(sim, you, 0.08);
      let maxZ = 0, sawFake = false;
      const bad = run(sim, 1.5, () => { maxZ = Math.max(maxZ, you.z); if (sim.play.shoot.isFake(you)) sawFake = true; });
      ev.off();
      const ok = r.ok && sawFake && ev.some((e) => e.type === EV.FAKE) && !ev.some((e) => e.type === EV.BALL_RELEASE) && !!you.ball && maxZ < 1e-6 && sim.play.shoot.rooted(you) && !bad;
      return { ok, started: r.ok, sawFake, rooted: sim.play.shoot.rooted(you), maxZ: r3(maxZ), events: ev.map((e) => e.type + (e.as ? ':' + e.as : '')), bad };
    });
  },

  // one hold fires exactly one shot, however long the key stays down (and the shot leaves the floor near its apex)
  async holdFiresOnce() {
    return withSim(async (sim) => {
      const { you } = setup(sim, spot(sim, 14));
      const ev = listen(sim, [EV.BALL_RELEASE]);
      const t0 = sim.play.now();
      hold(sim, you, 4.0);
      let relZ = null, relT = null;
      const off = sim.layer.bus.on(SHOOT_EV.RELEASE, (e) => { relZ = e.rec.from && you.z; relT = sim.play.now() - t0; });
      // keep pressing the key (an impatient player / a legacy AI re-sending the shot)
      const bad = run(sim, 4.0, (S) => { S.play.input.press(you, ACT.SHOOT, {}); });
      off(); ev.off();
      const want = Math.max(P('shoot.prep'), P('shoot.tapMax')) + P('shoot.release');
      const ok = ev.length === 1 && Math.abs(relT - want) < 2 * SUBSTEP + 1 / 60 && relZ > 1.5 && !bad;
      return { ok, releases: ev.length, relT: r3(relT), want: r3(want), apexZ: r3(relZ), bad };
    });
  },

  // the threshold edges: let go two substeps before shoot.tapMax = a fake; two substeps after = a shot
  async thresholdEdges() {
    const one = (s) => withSim(async (sim) => {
      const { you } = setup(sim, spot(sim, 12));
      const ev = listen(sim, [SHOOT_EV.DECIDE, EV.BALL_RELEASE]);
      hold(sim, you, s);
      const bad = run(sim, 1.5);
      ev.off();
      return { as: ev.find((e) => e.type === SHOOT_EV.DECIDE)?.as ?? null, released: ev.some((e) => e.type === EV.BALL_RELEASE), bad };
    });
    const tm = P('shoot.tapMax');
    const under = await one(tm - 2 * SUBSTEP), over = await one(tm + 2 * SUBSTEP);
    const ok = under.as === 'fake' && !under.released && over.as === 'shot' && over.released && !under.bad && !over.bad;
    return { ok, tapMax: tm, under, over };
  },

  // the range profile in court feet: an open set shot on target is very likely and falls with distance (make.close ->
  // make.three at the arc -> make.deep at shoot.range.max), one seeded roll each; beyond shoot.range.max the ball can't
  // get there (short, every time). A make is exactly a 'roll made'
  // the user's request (2026-12-07): a full-court heave is possible but super unlikely, unless it beats the buzzer;
  // a green is worth much more (miss chance x shoot.greenMeter.boost)
  async heavesAndGreens() {
    return withSim(async (sim) => {
      const { you } = setup(sim, spot(sim, 10));
      const S = sim.play.shoot;
      const at = (D, o = {}) => { const sp = spot(sim, D); sim.play.engine.blink(you, sp.x, sp.y); return S.plan(you, o); };
      const mid = at(18), midG = at(18, { green: true }), far = at(40), farG = at(40, { green: true });
      const m = sim.play.match || (sim.play.match = {});
      const keep = { rules: m.rules, clock: m.clock, state: m.state };
      Object.assign(m, { rules: { ...(m.rules || {}), clock: true }, clock: 1.2, state: 'live' });
      const buz = at(40), buzG = at(40, { green: true });
      Object.assign(m, keep);
      const ok = far.band === 'beyond' && far.odds > 0 && far.odds < 0.02 && farG.odds === far.odds
        && Math.abs(buz.odds - P('shoot.heave.buzzer')) < 1e-9 && buzG.odds > buz.odds
        && Math.abs((1 - midG.odds) - (1 - mid.odds) * P('shoot.greenMeter.boost')) < 1e-9 && midG.odds > mid.odds + 0.05;
      return { ok, farD: r3(far.D), farBand: far.band, farWhy: far.why, mid: r3(mid.odds), midGreen: r3(midG.odds), far: r3(far.odds), farGreen: r3(farG.odds), buzzer: r3(buz.odds), buzzerGreen: r3(buzG.odds) };
    });
  },
  async rangeProfile() {
    return withSim(async (sim) => {
      setup(sim, spot(sim, 10));
      const rows = [];
      for (const D of [3, 8, 13, 18, 22, 23.5, 25, 26.5, 27.5, 30, 36, 45]) {
        const s = shootFrom(sim, spot(sim, D));
        rows.push({ D, band: s.rel?.band, odds: s.rel ? r3(s.rel.odds) : null, why: s.rel?.why, made: !!s.rec?.scored, pts: s.rec?.pts, bad: s.bad });
      }
      const reliable = rows.filter((r) => r.D <= P('shoot.range.three'));
      const beyond = rows.filter((r) => r.D > P('shoot.range.max'));
      const deep = rows.filter((r) => r.D > P('shoot.range.three') && r.D <= P('shoot.range.max'));
      const inRange = rows.filter((r) => r.D <= P('shoot.range.max'));
      const falls = inRange.every((r, i) => i === 0 || r.odds <= inRange[i - 1].odds + 1e-9);
      const ok = falls && reliable.every((r) => r.odds <= P('shoot.make.close') + 1e-9 && r.odds >= P('shoot.make.three') - 1e-3)
        && rows.find((r) => r.D === 3).odds === r3(P('shoot.make.close'))
        && inRange.every((r) => r.made === (r.why === 'roll made')) && reliable.filter((r) => r.made).length >= reliable.length - 2
        && beyond.every((r) => r.band === 'beyond' && r.odds > 0 && r.odds <= P('shoot.heave.odds') + 1e-9)   // (a heave since 2026-12-07: almost never)
        && deep.every((r) => r.band === 'deep' && r.odds < P('shoot.make.three') && r.odds >= P('shoot.make.deep') - 1e-9)
        && rows.every((r) => !r.bad) && rows.find((r) => r.D === 25).pts === 3 && rows.find((r) => r.D === 22).pts === 2;
      return { ok, rows };
    });
  },

  // the one roll per shot is on the seeded stream: same seed, same outcomes; and over many tries the make share follows
  // the parity odds (no hidden extra roll)
  async deepRollSeeded() {
    const series = (seed) => withSim(async (sim) => {
      setup(sim, spot(sim, 10));
      const out = [];
      for (let i = 0; i < 24; i++) { const s = shootFrom(sim, spot(sim, 27), { secs: 3 }); out.push(s.rec?.scored ? 1 : 0); }
      return out;
    }, seed);
    const a = await series(7), b = await series(7), c = await series(8);
    const share = a.reduce((s, x) => s + x, 0) / a.length;
    const ok = JSON.stringify(a) === JSON.stringify(b) && share > 0.35 && share < 0.95 && JSON.stringify(a) !== JSON.stringify(c);
    return { ok, a: a.join(''), b: b.join(''), c: c.join(''), share: r3(share) };
  },

  // the aim is the player's: an aim line passing the rim within shoot.aimBox (the backboard box) goes in; well off it
  // the ball flies where it was aimed and misses for that reason
  async aimMatters() {
    return withSim(async (sim) => {
      setup(sim, spot(sim, 10));
      const c = hoopOf(sim).rimCenter();
      const at = spot(sim, 18);
      const aimTo = (lat) => ({ x: c.x, y: c.y + lat });
      const inBox = shootFrom(sim, at, { aim: aimTo(P('shoot.aimBox') * 0.8) });
      const off = shootFrom(sim, at, { aim: aimTo(P('shoot.aimBox') * 2.5) });
      const ok = inBox.rec?.scored === (inBox.rel?.why === 'roll made') && inBox.rel.onTarget && inBox.rel.odds > 0.8 && off.rec?.scored === false && !off.rel.onTarget && off.rel.why === 'aim' && !inBox.bad && !off.bad;
      return { ok, inBox: { made: inBox.rec?.scored, on: inBox.rel?.onTarget }, off: { made: off.rec?.scored, on: off.rel?.onTarget, why: off.rel?.why } };
    });
  },

  // fades: back, left and right drift fade.dist during the rise relative to the aim, the body keeps facing the basket,
  // and the shot still goes in (situation 4: real separation, not immunity). Forward = a normal jump shot carrying a
  // little of the run; standing = no drift. A side fade follows the aim as it turns (aiming at the basket bends it
  // around the rim, as turning the camera does in B:Z: eekyMZ 6:25), so its chord is a little off the first sideways.
  // The stick at the press picks it (the real input path for 'left').
  async fadesSeparate() {
    return withSim(async (sim) => {
      setup(sim, spot(sim, 10));
      const h = hoopOf(sim), toRim = Math.atan2(0, -h.dir);   // standing straight out: the rim is along -dir
      const dirFor = (rel) => { const a = toRim + { back: Math.PI, left: -Math.PI / 2, right: Math.PI / 2, forward: 0 }[rel]; return { x: Math.cos(a), y: Math.sin(a) }; };
      const rows = {};
      for (const rel of ['back', 'left', 'right', 'neutral']) {
        let face = null;
        const s = shootFrom(sim, spot(sim, 14), { dir: rel === 'neutral' ? null : dirFor(rel), each: (S) => { if (S.play.shoot.blockableNow(S.you)) face = S.you.facing; } });
        const tk = s.rel?.rec?.play?.takeoff, fr = s.rec?.play?.at;
        const moved = tk && fr ? Math.hypot(fr.x - tk.x, fr.y - tk.y) : null;
        const ang = tk && fr && moved > 0.5 ? Math.atan2(fr.y - tk.y, fr.x - tk.x) : null;
        const rimAng = fr ? Math.atan2(h.rimCenter().y - fr.y, h.rimCenter().x - fr.x) : null;
        rows[rel] = { fade: s.rel?.fade ?? null, moved: r3(moved ?? -1), dirErr: ang == null ? null : r3(Math.abs(Math.atan2(Math.sin(ang - Math.atan2(dirFor(rel === 'neutral' ? 'back' : rel).y, dirFor(rel === 'neutral' ? 'back' : rel).x)), Math.cos(ang - Math.atan2(dirFor(rel === 'neutral' ? 'back' : rel).y, dirFor(rel === 'neutral' ? 'back' : rel).x))))), faceErr: face == null || rimAng == null ? null : r3(Math.abs(Math.atan2(Math.sin(face - rimAng), Math.cos(face - rimAng)))), made: !!s.rec?.scored === (s.rel?.why === 'roll made'), bad: s.bad };
      }
      // forward: run at the rim, then shoot - the stick still forward: a normal jump shot (no fade), a little carry
      place(sim, sim.you, spot(sim, 20)); sim.ctl.stick = dirFor('forward');
      sim.run(0.6, null, NO_STOP);
      const ev = listen(sim, [SHOOT_EV.RELEASE]);
      sim.play.shoot.begin(sim.you, {});
      let rec = null;
      const bad = run(sim, 3.5, (S) => { const b = S.balls.find((x) => x.shot?.anime); if (b) rec = b.shot; });
      ev.off(); sim.ctl.stick = null;
      const f = ev[0], tk = f?.rec?.play?.takeoff;
      rows.forward = { fade: f?.fade ?? null, kind: f?.kind, carried: tk ? r3(Math.hypot(f.rec.play.at.x - tk.x, f.rec.play.at.y - tk.y)) : null, made: !!rec?.scored === (f?.why === 'roll made'), bad };
      clearBalls(sim);
      // the stick path: a left fade from the stick at the press
      place(sim, sim.you, spot(sim, 14)); sim.run(0.2, null, NO_STOP);
      sim.ctl.stick = dirFor('left'); sim.run(1 / 60, null, NO_STOP);
      const ev2 = listen(sim, [SHOOT_EV.RELEASE]);
      hold(sim, sim.you, 1.0);
      const bad2 = run(sim, 2.5);
      ev2.off(); sim.ctl.stick = null; clearBalls(sim);
      rows.stick = { fade: ev2[0]?.fade ?? null, bad: bad2 };
      const dist = P('fade.dist'), tol = dist * 0.1;
      const ok = ['back', 'left', 'right'].every((k) => rows[k].fade === k && Math.abs(rows[k].moved - dist) <= tol && rows[k].dirErr < (k === 'back' ? 0.05 : 0.25) && rows[k].faceErr < 0.1 && rows[k].made && !rows[k].bad)
        && rows.neutral.fade === null && rows.neutral.moved < 0.2 && rows.neutral.made
        && rows.forward.fade === null && rows.forward.kind === 'jump' && rows.forward.carried > 0.3 && rows.forward.carried < dist && rows.forward.made && !rows.forward.bad
        && rows.stick.fade === 'left' && !rows.stick.bad;
      return { ok, dist: r3(dist), rows };
    });
  },

  // 2 or 3 is decided where the ball leaves the hand: take off inside the arc, fade back past it -> 3; the landing
  // spot is irrelevant
  async scoreAtRelease() {
    return withSim(async (sim) => {
      setup(sim, spot(sim, 10));
      const h = hoopOf(sim), back = { x: h.dir, y: 0 };
      const s = shootFrom(sim, spot(sim, 22.5), { dir: back });
      const tk = s.rec?.play?.takeoff;
      const atTk = tk ? sim.play.match.classify(sim.you, tk.x, tk.y, h) : null;
      const ok = s.rec?.pts === 3 && atTk?.pts === 2 && s.rec?.matchRelease?.three === true && s.rel?.fade === 'back' && !s.bad;
      return { ok, pts: s.rec?.pts, takeoffPts: atTk?.pts, release: s.rec?.matchRelease, from: s.rec?.from, bad: s.bad };
    });
  },

  // what a blocker can touch: nothing on the floor in prep, the held ball at release height through the rise (at the
  // shooter's moving spot; a fade's volume factor), nothing after the release (the free ball is A4's sweep), never a fake
  async blockableWindows() {
    return withSim(async (sim) => {
      const { you } = setup(sim, spot(sim, 14));
      const seen = [];
      const watch = (S) => { const b = S.play.shoot.blockableNow(you), cur = phaseOf(S, you); seen.push({ ph: cur?.id === ACT.SHOOT ? cur.phase : cur?.id ?? 'none', b: b ? { kind: b.kind, mul: b.mul, dz: r3(b.z - you.z), dxy: r3(Math.hypot(b.x - you.pos.x, b.y - you.pos.y)) } : null }); };
      sim.play.shoot.begin(you, {});
      const bad = run(sim, 1.2, watch);
      const prep = seen.filter((s) => s.ph === 'prep'), rise = seen.filter((s) => s.ph === 'rise'), follow = seen.filter((s) => s.ph === 'follow');
      clearBalls(sim);
      // a fade: the factor
      place(sim, you, spot(sim, 14)); sim.run(0.2, null, NO_STOP);
      const fs = [];
      sim.play.shoot.begin(you, { dir: { x: hoopOf(sim).dir, y: 0 } });
      run(sim, 1.0, (S) => { const b = S.play.shoot.blockableNow(you); if (b) fs.push(b.kind + ':' + b.mul); });
      clearBalls(sim);
      // a fake: never
      place(sim, you, spot(sim, 14)); sim.run(0.2, null, NO_STOP);
      let fakeB = 0;
      sim.play.shoot.begin(you, { tap: true });
      run(sim, 1.0, (S) => { if (S.play.shoot.blockableNow(you)) fakeB++; });
      const ok = prep.length > 0 && prep.every((s) => !s.b) && rise.length > 0 && rise.every((s) => s.b && s.b.kind === 'shot' && s.b.mul === 1 && Math.abs(s.b.dz - P('shoot.relZ')) < 1e-6 && s.b.dxy < 0.6)
        && follow.every((s) => !s.b) && fs.length > 0 && fs.every((k) => k === `fade:${P('fade.blockMul')}`) && fakeB === 0 && !bad;
      return { ok, prep: prep.length, rise: rise.length, follow: follow.length, sample: rise[0], fade: fs[0], fakeB, bad };
    });
  },

  // a block during the rise (A4 knocks the held ball loose): the shot never leaves, the run ends 'blocked', no score
  async blockedBeforeRelease() {
    return withSim(async (sim) => {
      const { you, O } = setup(sim, spot(sim, 14), [{ name: 'O', x: spot(sim, 11).x, y: spot(sim, 11).y }]);
      const ev = listen(sim, [EV.ACT_END, SHOOT_EV.RELEASE, EV.BALL_SCORE]);
      sim.play.shoot.begin(you, {});
      let hit = false;
      const bad = run(sim, 3.0, (S) => { if (!hit && S.play.shoot.blockableNow(you)) { hit = true; S.play.ball.loose(you, { by: O, why: 'block', vel: { vx: 4, vy: 0, vz: 8 } }); } });
      ev.off();
      const end = ev.find((e) => e.type === EV.ACT_END && e.act === ACT.SHOOT);
      const ok = hit && end?.why === 'blocked' && !ev.some((e) => e.type === SHOOT_EV.RELEASE) && !ev.some((e) => e.type === EV.BALL_SCORE) && !you.ball && !bad;
      return { ok, hit, endWhy: end?.why, releases: ev.filter((e) => e.type === SHOOT_EV.RELEASE).length, bad };
    });
  },

  // the pump fake's i-frames: a steal into the fake motion is refused (nobody is ankle-broken); the root after it is
  // open, and so is a shot's prep (the shared first frames carry no protection either way)
  async fakeStealability() {
    return withSim(async (sim) => {
      const { you, O } = setup(sim, spot(sim, 14), [{ name: 'O', x: spot(sim, 12).x, y: spot(sim, 12).y }]);
      const out = {};
      hold(sim, you, 0.08);
      run(sim, 0.1, (S) => { const c = phaseOf(S, you); if (c?.id === ACT.PUMP_FAKE && c.phase === 'fake' && !out.fake) out.fake = S.play.protect.stealOutcome(O, you).out; });
      const bad = run(sim, 0.6);
      out.root = sim.play.shoot.rooted(you) ? sim.play.protect.stealOutcome(O, you).out : 'not rooted';
      sim.play.actions.end(you, 'test');
      sim.play.shoot.begin(you, {});
      out.prep = phaseOf(sim, you)?.phase === 'prep' ? sim.play.protect.stealOutcome(O, you).out : 'no prep';
      const ok = out.fake === STEAL_OUT.REFUSED && out.root === STEAL_OUT.OPEN && out.prep === STEAL_OUT.OPEN && !bad;
      return { ok, ...out, bad };
    });
  },

  // situation 3: fake -> the defender's jump would come -> a genuine shot from the root goes in. A second tap from the
  // root is not a new fake (fake.chain): no new i-frames, still rooted, ball kept. Rooted = the stick does nothing.
  async shotAfterFake() {
    return withSim(async (sim) => {
      const { you, O } = setup(sim, spot(sim, 14), [{ name: 'O', x: spot(sim, 12).x, y: spot(sim, 12).y }]);
      hold(sim, you, 0.08);
      run(sim, 0.7);
      const rooted = sim.play.shoot.rooted(you);
      // the stick pushed for 0.5 s: rooted, nobody moves
      const x0 = { ...you.pos }; sim.ctl.stick = { x: 0, y: 1 };
      run(sim, 0.5); sim.ctl.stick = null;
      const drift = Math.hypot(you.pos.x - x0.x, you.pos.y - x0.y);
      // a dribble or a direct J fake from the root: refused
      const dr = sim.play.input.press(you, ACT.DRIBBLE, { dir: { x: 1, y: 0 } }), jf = sim.play.input.press(you, ACT.PUMP_FAKE, {});
      // a second tap: no new fake
      const ev = listen(sim, [EV.FAKE]);
      hold(sim, you, 0.08);
      let second = null;
      run(sim, 0.3, (S) => { const c = phaseOf(S, you); if (c?.id === ACT.PUMP_FAKE && second == null) second = S.play.protect.stealOutcome(O, you).out; });
      ev.off();
      const stillRooted = sim.play.shoot.rooted(you) && !!you.ball;
      // the real shot
      const rel = listen(sim, [SHOOT_EV.RELEASE]);
      hold(sim, you, 1.0);
      let rec = null;
      const bad = run(sim, 3.0, (S) => { const b = S.balls.find((x) => x.shot?.anime); if (b) rec = b.shot; });
      rel.off();
      const ok = rooted && drift < 0.05 && !dr.ok && !jf.ok && ev.length === 1 && ev[0].rootOnly === true && ev[0].protected === false && second === STEAL_OUT.OPEN
        && stillRooted && rel.length === 1 && rec?.scored === true && !bad;
      return { ok, rooted, drift: r3(drift), dribble: dr.reason, jFake: jf.reason, second: ev[0] ? { rootOnly: ev[0].rootOnly, protected: ev[0].protected, steal: second } : null, stillRooted, made: rec?.scored, bad };
    });
  },

  // a pass from the root is allowed (the fake's only other way out); A6's pass carries the ball
  async passFromRoot() {
    return withSim(async (sim) => {
      const at = spot(sim, 18);
      const { you, M } = setup(sim, at, [{ name: 'M', x: at.x + 14 * hoopOf(sim).dir, y: at.y, team: 0 }]);
      const away = Math.atan2(M.pos.y - you.pos.y, M.pos.x - you.pos.x);
      hold(sim, you, 0.08);
      run(sim, 0.7, (S) => S.play.input.setAim(you, away));
      const rooted = sim.play.shoot.rooted(you);
      const ev = listen(sim, [EV.BALL_RELEASE]);
      sim.play.input.setAim(you, away);
      const r = sim.play.input.press(you, ACT.PASS, {});
      const bad = run(sim, 1.5, (S) => S.play.input.setAim(you, away));
      ev.off();
      const ok = rooted && r.ok && ev.some((e) => e.kind === 'pass') && !sim.play.shoot.rooted(you) && sim.play.holder() === M && !bad;
      return { ok, rooted, pass: r.ok, reason: r.reason, holder: sim.play.holder()?.name ?? null, bad };
    });
  },

  // catch and shoot: a shot pressed during the catch gather is buffered and fires as it ends; a hold, not a fake
  async catchAndShoot() {
    return withSim(async (sim) => {
      const { you } = setup(sim, spot(sim, 15));
      const r0 = sim.play.ball.release(you, 'fumble', { vel: { vx: 0, vy: 0, vz: 0 } });
      sim.run(1 / 60, null, NO_STOP);
      const fb = r0.ball;
      const ev = listen(sim, [EV.ACT_BUFFER, SHOOT_EV.RELEASE]);
      const tr = sim.play.ball.transfer(fb, you, 'recover');
      const inCatch = sim.play.actions.is(you, ACT.CATCH);
      const p = sim.play.shoot.begin(you, {});
      let rec = null;
      const bad = run(sim, 3.0, (S) => { const b = S.balls.find((x) => x.shot?.anime); if (b) rec = b.shot; });
      ev.off();
      const states = ev.filter((e) => e.type === EV.ACT_BUFFER && e.act === ACT.SHOOT).map((e) => e.state);
      const ok = (tr.ok || sim.play.ball.transfers.at(-1)?.to === you) && inCatch && p.buffered === true && states.join(',') === 'buffered,fired' && ev.some((e) => e.type === SHOOT_EV.RELEASE) && rec?.scored === true && !bad;
      return { ok, transfer: tr.ok || tr.reason, how: sim.play.ball.transfers.at(-1)?.how, inCatch, buffered: p.buffered, states, made: rec?.scored, bad };
    });
  },

  // no meter, ever: the engine's ShotController never shoots (its log stays empty), no shot input reaches the engine
  // F2 (play-qa): accuracy depends on distance, contest and movement (basketballzero.wiki), never on a passive aura.
  // The same 20 ft spot: open; a defender 2.5 ft in front (contested); the same defender beside, behind, or 8 ft away
  // (no contest); a full-speed pull-up; a fade. Read through plan() and the release events (no roll needed)
  async shotAccuracy() {
    return withSim(async (sim) => {
      const at = spot(sim, 20), c = hoopOf(sim).rimCenter();
      const { you, D } = setup(sim, at, [{ name: 'D', x: at.x + 40, y: at.y + 40 }]);
      const u = { x: (c.x - at.x) / Math.hypot(c.x - at.x, c.y - at.y), y: (c.y - at.y) / Math.hypot(c.x - at.x, c.y - at.y) };
      const odds = (off, opts = {}) => {
        if (off) { D.pos.x = at.x + u.x * off.f - u.y * off.s; D.pos.y = at.y + u.y * off.f + u.x * off.s; } else { D.pos.x = at.x + 40; D.pos.y = at.y + 40; }
        D.vel.x = 0; D.vel.y = 0; place(sim, you, at); you.vel.x = 0; you.vel.y = 0;
        const pl = sim.play.shoot.plan(you, { speed: 0, ...opts });
        return { odds: r3(pl.odds), missBy: pl.missBy, contest: pl.factors.contest, move: pl.factors.move };
      };
      const rows = {
        open: odds(null),
        front: odds({ f: 2.5, s: 0 }),
        front5: odds({ f: 5, s: 0 }),
        beside: odds({ f: 0, s: 2.5 }),
        behind: odds({ f: -2.5, s: 0 }),
        far: odds({ f: 8, s: 0 }),
        jog: odds(null, { speed: P('shoot.move.free') }),
        run: odds(null, { speed: P('shoot.move.full') }),
        fade: odds(null, { fade: 'back' }),
      };
      // the release events carry the reason: a contested shot's missBy is 'contest'
      D.pos.x = at.x + u.x * 2.5; D.pos.y = at.y + u.y * 2.5;
      const ev = listen(sim, [SHOOT_EV.DECIDE, SHOOT_EV.RELEASE]);
      place(sim, you, at); sim.run(0.1, null, NO_STOP);
      sim.play.shoot.begin(you, {});
      const bad = run(sim, 3, () => { D.pos.x = at.x + u.x * 2.5; D.pos.y = at.y + u.y * 2.5; D.vel.x = 0; D.vel.y = 0; });
      ev.off(); clearBalls(sim);
      const dec = ev.find((e) => e.type === SHOOT_EV.DECIDE), rel = ev.find((e) => e.type === SHOOT_EV.RELEASE);
      const o = rows.open.odds;
      const ok = o >= 0.8 && o <= 0.9 && rows.open.missBy === 'distance'
        && rows.front.odds < o - 0.25 && rows.front.missBy === 'contest' && rows.front5.odds < o && rows.front5.odds > rows.front.odds
        && rows.beside.odds === o && rows.behind.odds === o && rows.far.odds === o
        && rows.jog.odds === o && rows.run.odds < o - 0.15 && rows.run.missBy === 'move' && rows.fade.odds < o && rows.fade.odds > rows.run.odds
        && dec?.missBy === 'contest' && dec?.odds < o && rel?.missBy === 'contest' && rel?.factors?.contestBy === 'D' && !bad;
      return { ok, rows, decide: dec ? { odds: dec.odds, missBy: dec.missBy } : null, release: rel ? { odds: r3(rel.odds), missBy: rel.missBy, by: rel.factors?.contestBy, why: rel.why } : null, bad };
    });
  },

  // a whole-aim-error assist (pp.shoot.aimAssist +1, FLASH SHOOT!) forgives every miss chance: the odds are 1 even with
  // a hand in the face, and the shot goes in; a half assist halves the miss chance
  async sureShot() {
    return withSim(async (sim) => {
      const at = spot(sim, 20), c = hoopOf(sim).rimCenter();
      const f = { x: at.x + (c.x - at.x) / Math.hypot(c.x - at.x, c.y - at.y) * 2.5, y: at.y + (c.y - at.y) / Math.hypot(c.x - at.x, c.y - at.y) * 2.5 };
      const { you, D } = setup(sim, at, [{ name: 'D', x: f.x, y: f.y }]);
      const base = sim.play.shoot.plan(you, { speed: 0 }).odds;
      sim.layer.status.apply(you, { id: 't.half', family: 'zone', cat: 'buff', dur: 30, caps: { 'pp.shoot.aimAssist': { add: 0.5 } }, show: false });
      sim.run(0.05, null, NO_STOP);
      const half = sim.play.shoot.plan(you, { speed: 0 }).odds;
      sim.layer.status.apply(you, { id: 't.sure', family: 'sure', cat: 'buff', dur: 30, caps: { 'pp.shoot.aimAssist': { add: 0.5 } }, show: false });
      sim.run(0.05, null, NO_STOP);
      const sure = sim.play.shoot.plan(you, { speed: 0 });
      const s = shootFrom(sim, at, { each: () => { D.pos.x = f.x; D.pos.y = f.y; } });
      const ok = base < 0.7 && Math.abs((1 - half) - (1 - base) / 2) < 1e-6 && sure.odds === 1 && sure.missBy === null && s.rec?.scored === true && s.rel?.why === 'in range' && !s.bad;
      return { ok, base: r3(base), half: r3(half), sure: sure.odds, made: s.rec?.scored, why: s.rel?.why };
    });
  },

  async noMeterEver() {
    return withSim(async (sim) => {
      setup(sim, spot(sim, 10));
      let chooseShot = false, engineShot = false;
      for (const D of [8, 16, 24]) shootFrom(sim, spot(sim, D), { each: (S) => { const inp = S.world.frameInputs.get(S.you); if (inp?.chooseShot) chooseShot = true; if (inp?.moves?.includes('shot')) engineShot = true; } });
      const ok = sim.you.sc.log.length === 0 && !chooseShot && !engineShot && P('shoot.meter') === false;
      return { ok, scLog: sim.you.sc.log.length, chooseShot, engineShot };
    });
  },

  // the wall pass: a shot aimed at a wall flies there, is judged a miss at the wall, and is a loose ball anyone can take
  async wallPass() {
    return withSim(async (sim) => {
      const at = { x: CX - 12, y: COURT.y + COURT.h - 6 };
      setup(sim, at);
      const ev = listen(sim, [EV.LOOSE, SHOOT_EV.RELEASE]);
      const s = shootFrom(sim, at, { aim: { x: at.x, y: COURT.y + COURT.h + 20 }, secs: 2.5 });
      ev.off();
      const wall = ev.find((e) => e.type === EV.LOOSE && e.why === 'wall');
      const ok = s.begin && s.rel?.onTarget === false && s.rel?.why === 'aim' && !!wall && s.rec?.judged === true && s.rec?.scored === false && !s.bad;
      return { ok, why: s.rel?.why, wall: !!wall, judged: s.rec?.judged, scored: s.rec?.scored, bad: s.bad };
    });
  },

  // Zones: a range Zone (pp.shoot.range.max) turns a hopeless 34 ft shot into a deep one; an aim Zone (pp.shoot.aimBox)
  // forgives a wider aim. Through status caps, not a global buff: a 15 ft shot's odds do not change.
  async zoneHooks() {
    return withSim(async (sim) => {
      const { you } = setup(sim, spot(sim, 10));
      const plan = (D, aim) => { place(sim, you, spot(sim, D)); sim.run(0.1, null, NO_STOP); return sim.play.shoot.plan(you, { aim }); };
      const c = hoopOf(sim).rimCenter(), wide = { x: c.x, y: c.y + 5 };
      const before = { far: plan(34).band, wide: plan(15, wide).onTarget, close: r3(plan(15).odds) };
      sim.layer.status.apply(you, { id: 't.range', family: 'zone', cat: 'buff', dur: 30, caps: { 'pp.shoot.range.max': { mul: 1.7 }, 'pp.shoot.aimBox': { add: 3 } }, show: false });
      sim.run(0.1, null, NO_STOP);
      const after = { far: plan(34).band, wide: plan(15, wide).onTarget, close: r3(plan(15).odds), max: r3(P('shoot.range.max', you)) };
      const s = shootFrom(sim, spot(sim, 34));
      const ok = before.far === 'beyond' && before.wide === false && after.far === 'deep' && after.wide === true && before.close === after.close && before.close < 1 && s.rel?.why !== 'range' && !s.bad;
      return { ok, before, after, zoneShot: { why: s.rel?.why, made: s.rec?.scored } };
    });
  },

  // situation 4 end to end, with A4's real jump block: a defender a step in front jumps as the shooter rises. A standing
  // shot is blocked (loose, no score); the same jump against a side fade misses - the release spot moved (real
  // separation, not immunity); a defender who reads the fade and stands at the new spot blocks it again.
  async fadeBeatsTheJump() {
    const one = (dir, defLat = 0) => withSim(async (sim) => {
      const at = spot(sim, 15), h = hoopOf(sim);
      const { you, O } = setup(sim, at, [{ name: 'O', x: at.x - h.dir * 2.5, y: at.y + defLat, facing: h.dir > 0 ? 0 : Math.PI }]);
      if (!sim.play.getAction(ACT.JUMP)) return { skipped: 'A4 jump not registered' };
      const ev = listen(sim, [EV.BLOCK, SHOOT_EV.RELEASE]);
      sim.play.shoot.begin(you, { dir });
      let jumped = false, rec = null;
      const bad = run(sim, 3.0, (S) => {
        const c = phaseOf(S, you);
        if (!jumped && c?.id === ACT.SHOOT && c.phase === 'prep' && c.phaseT >= 0.05) { jumped = true; S.play.input.press(O, ACT.JUMP, {}); }
        const b = S.balls.find((x) => x.shot?.anime); if (b) rec = b.shot;
      });
      ev.off();
      return { blocked: ev.some((e) => e.type === EV.BLOCK), released: ev.some((e) => e.type === SHOOT_EV.RELEASE), made: !!rec?.scored, jumped, bad };
    });
    const side = { x: 0, y: 1 };
    const standing = await one(null), fade = await one(side), read = await one(side, P('fade.dist'));
    if (standing.skipped) return { ok: true, ...standing };
    const ok = standing.blocked && !standing.made && !fade.blocked && fade.made && read.blocked && !read.made && !standing.bad && !fade.bad && !read.bad;
    return { ok, standing, fade, read };
  },

  // situation 3 end to end, with A4's real jump: the defender jumps at the fake; the faker keeps the ball (no block,
  // nothing to steal), waits out the jump from the root and shoots while the defender is grounded / cooling down: it goes in
  async fakeBaitsTheJump() {
    return withSim(async (sim) => {
      const at = spot(sim, 15), h = hoopOf(sim);
      const { you, O } = setup(sim, at, [{ name: 'O', x: at.x - h.dir * 2.5, y: at.y, facing: h.dir > 0 ? 0 : Math.PI }]);
      if (!sim.play.getAction(ACT.JUMP)) return { ok: true, skipped: 'A4 jump not registered' };
      const ev = listen(sim, [EV.BLOCK, SHOOT_EV.RELEASE]);
      hold(sim, you, 0.08);
      sim.run(0.05, null, NO_STOP);
      const j = sim.play.input.press(O, ACT.JUMP, {});
      let oAir = false;
      run(sim, 0.4, (S) => { if (!O.grounded) oAir = true; });
      const keptInAir = !!you.ball && sim.play.shoot.isFake(you);
      sim.until(() => O.grounded && !sim.play.actions.is(O, ACT.JUMP), 3);
      hold(sim, you, 1.0);
      let rec = null;
      const bad = run(sim, 3.0, (S) => { const b = S.balls.find((x) => x.shot?.anime); if (b) rec = b.shot; });
      ev.off();
      const ok = j.ok && oAir && keptInAir && !ev.some((e) => e.type === EV.BLOCK) && rec?.scored === true && !bad;
      return { ok, jumped: j.ok, oAir, keptInAir, blocked: ev.some((e) => e.type === EV.BLOCK), made: rec?.scored, bad };
    });
  },

  // the legacy AI (AIBrain through the bridge) shoots through ACT.SHOOT in a real 1v1: shots released, the engine's
  // ShotController never shoots, integrity zero every frame, no play errors
  async legacyAiShoots() {
    const sim = await makeSim({ seed: 3, mode: '1v1', you: { brain: 'ai' }, play: true });
    try {
      const ev = listen(sim, [SHOOT_EV.RELEASE]);
      const bad = run(sim, 40);
      ev.off();
      const sc = sim.world.athletes.reduce((s, a) => s + (a.sc?.log?.length || 0), 0);
      const errors = sim.play.errors.map((e) => `${e.where}: ${e.error?.message || e.error}`).slice(0, 3);
      const ok = ev.length >= 2 && sc === 0 && !bad && errors.length === 0;
      return { ok, releases: ev.length, made: ev.filter((e) => e.rec?.scored).length, bands: ev.map((e) => e.band), engineShots: sc, score: [sim.match?.score?.human, sim.match?.score?.ai], errors, bad };
    } finally { sim.dispose(); }
  },
  // the green meter (the user's request 2026-12-06): your K let go inside the window = EXCELLENT, the miss chance
  // halved (odds 1 - (1 - own) x shoot.greenMeter.boost); held through the release = late, your own odds; early = own
  // odds; a tap (pump fake) or a press with no human key (the AI, a test's holdFor) never gets a meter
  async greenMeter() {
    const T = Math.max(P('shoot.prep'), P('shoot.tapMax')) + P('shoot.release'), w = P('shoot.greenMeter.window');
    const green = await meterShot(T - w), late = await meterShot(null), early = await meterShot(P('shoot.tapMax') + 0.06);
    const again = await meterShot(T - w);
    const want = +(1 - (1 - late.odds) * P('shoot.greenMeter.boost')).toFixed(4);
    const ai = await withSim(async (sim) => {
      const { you } = setup(sim, spot(sim, 16));
      const ev = listen(sim, [SHOOT_EV.METER, SHOOT_EV.RELEASE]);
      hold(sim, you, 2.0);
      const bad = run(sim, 1.2);
      ev.off();
      return { meters: ev.filter((e) => e.type === SHOOT_EV.METER).length, releases: ev.filter((e) => e.type === SHOOT_EV.RELEASE).length, shotMeter: you.play?.shotMeter ?? null, bad };
    });
    const tap = await withSim(async (sim) => {
      const { you } = setup(sim, spot(sim, 16));
      keyShot(sim, you, 0.06);
      const bad = run(sim, 1.2);
      sim.play.input.setHuman(you, null);
      return { shotMeter: you.play?.shotMeter ?? null, fake: !!sim.play.shoot.rooted(you), bad };
    });
    const ok = P('shoot.greenMeter') === true
      && green.meter?.grade === 'excellent' && green.meter.green && green.green && Math.abs(green.odds - want) < 2e-4
      && late.meter?.grade === 'slightlyLate' && !late.meter.green && !late.green
      && early.meter && !early.meter.green && /Early$/.test(early.meter.grade) && Math.abs(early.odds - late.odds) < 2e-4
      && late.odds > 0 && late.odds < 1 && green.odds > late.odds
      && JSON.stringify(again) === JSON.stringify(green)
      && ai.meters === 0 && ai.releases === 1 && ai.shotMeter == null
      && tap.shotMeter == null
      && !green.bad && !late.bad && !early.bad && !ai.bad && !tap.bad;
    return { ok, T: r3(T), win: w, green, late, early, want, ai, tap };
  },
};
