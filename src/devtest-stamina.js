// The stamina / conditioning tests (docs/requests/01-stamina-fatigue.md section 30), as gate parts:
//   const { T } = await import('/src/devtest-def.js'); await T.regress('stamina')   (and 'staminaGame')
// Most tests drive the physical condition directly (athlete/condition.js) with the kinematics of an
// activity - a body moving at the speed it can actually give, accelerating at its own rate, jumping as
// high as it can right now - so minutes of play take milliseconds and every number is repeatable. The
// rest run the real rig (top speed under exhaustion, frame rates) or a real AI game (pacing, resting).
import { Player } from './rig.js';
import { PROFILES, profileClone } from './athlete/profiles.js';
import { condOf, conditionReset, conditionSet, conditionStep, conditionReport, conditionContact, STAGES, COND, ENV, legsView } from './athlete/condition.js';
import { AIBrain } from './ai/brain.js';
import { paceInput } from './athlete/pacing.js';

const H = 1 / 120, G = 32;
// (the tests' weather is fixed: a warm, humid, half-sunny afternoon - the live sky moves with the clock)
ENV.tempC = 28; ENV.humidity = 0.72; ENV.sun = 0.5;
const r2 = (x) => +(+x).toFixed(2), r3 = (x) => +(+x).toFixed(3);
const approach = (a, b, r) => (a < b ? Math.min(b, a + r) : Math.max(b, a - r));

// a standalone body (not in the world: nothing else touches it)
export function body(id, extra = {}) {
  const prof = profileClone(PROFILES.byId[id] || PROFILES.byId.baseline);
  Object.assign(prof.attrs, extra);
  const p = new Player({ x: 0, y: 0, profile: prof, seed: 11, name: id });
  conditionReset(p, { ready: 1 });
  p.sim = { sp: 0, hd: 0 };
  return p;
}
// drive a body through an activity: fn(t, p) -> { speed, sprint, walk, def, crouch, boxOut, ball, move, jump (vz | 'max'), hd, surface }
export function drive(p, secs, fn, h = H) {
  const out = { dist: 0, top: 0, n: 0, spSum: 0 };
  for (let i = 0, n = Math.round(secs / h); i < n; i++) {
    const t = i * h, o = fn(t, p) || {}, S = p.sim;
    const cap = p.cond.perf.vAvail, want = o.sprint ? p.ath.base.runSpeed * (p.ath.base.sprintMul || 1.32) : o.speed ?? 0;
    const goal = Math.min(want, cap === Infinity ? want : cap);
    S.sp = approach(S.sp, goal, (goal > S.sp ? p.d.accel : p.d.decel) * h);
    // (the body turns at its own rate: an instant reversal would be an impulse, not footwork)
    if (o.hd != null) { const dA = Math.atan2(Math.sin(o.hd - S.hd), Math.cos(o.hd - S.hd)), mx = (p.d.turnRate || 9) * h; S.hd += Math.max(-mx, Math.min(mx, dA)); }
    p.vel.x = Math.cos(S.hd) * S.sp; p.vel.y = Math.sin(S.hd) * S.sp;
    p.gaitS = { type: o.slide ? 'slide' : o.backpedal ? 'backpedal' : 'run', on: true };
    p.crouch = o.crouch ?? 0.3; p.surface = o.surface || 'court';
    p.ball = o.ball ? { x: 0, y: 0, z: 3 } : null;
    p.move = o.move === 'dribble' ? { dribble: true } : o.move === 'dunk' ? (p.sim.mv ||= { shot: true, plan: { family: 'dunk', D: 2 } }) : o.move === 'shot' ? (p.sim.mv ||= { shot: true, plan: { D: o.D ?? 18 } }) : null;
    if (!o.move) p.sim.mv = null;
    if (o.contact) conditionContact(p, o.contact * 60 * h);
    if (o.jump && p.grounded) { p.grounded = false; p.z = 0.01; p.vz = o.jump === 'max' ? p.d.jumpVel : Math.min(o.jump, p.d.jumpVel); out.lastVz = p.vz; }
    if (!p.grounded) { p.z += p.vz * h; p.vz -= G * h; if (p.z <= 0 && p.vz < 0) { p.z = 0; p.vz = 0; p.grounded = true; } }
    const moving = want > 0;
    const input = { dir: moving ? { x: Math.cos(S.hd), y: Math.sin(S.hd) } : { x: 0, y: 0 }, sprint: !!o.sprint, speed: o.sprint || !moving ? undefined : o.speed, walk: !!o.walk, def: o.def ? { onBall: true, boxOut: !!o.boxOut } : null, moves: [] };
    conditionStep(p, h, input);
    out.dist += S.sp * h; out.top = Math.max(out.top, S.sp); out.spSum += S.sp; out.n++;
  }
  out.avg = out.spSum / Math.max(1, out.n);
  return out;
}
const snap = (p) => { const c = p.cond, R = conditionReport(p); return { imm: r3(c.imm), cap: r3(c.cap), legs: r3(c.legs), exh: r3(c.exh), breath: r2(c.breath), stage: STAGES[c.look.stage], tired: r2(c.look.tired), top: r2(R.topSpeed), speedPct: r3(R.speedPct), jumpPct: r3(R.jumpPct), sustain: r2(R.sustainable), energy: r2(c.stats.total) }; };

// ---- activities --------------------------------------------------------------------------------
// a 1v1 possession pair (48 s: one at each end), the demands of half-court one-on-one: walking back,
// a check-up, then dribbling, drives, slides, cuts, a layup, a jumper, a block and a rebound
function oneOnOne(R, J) {
  return (t) => {
    const u = t % 48, off = u < 24, s = u % 24;
    if (s < 3) return { speed: 4.5, walk: true };
    if (s < 5) return { speed: 0, ball: off };
    if (s >= 20) return { speed: 4.5, walk: true };
    if (off) {
      if (s < 9) return { speed: 0.85 * R, ball: true, hd: Math.floor(s * 1.5) % 2 ? 0.6 : -0.6 };
      if (s < 10.5) return { sprint: true, ball: true, hd: 0 };
      if (s < 10.6) return { speed: 0.8 * R, jump: 0.72 * J, move: 'shot', D: 2 };
      if (s < 14) return { speed: 0.45 * R };
      if (s < 16) return { speed: 0.6 * R, ball: true, move: 'dribble', hd: Math.floor(s * 2) % 2 ? 1 : -1 };
      if (s < 16.1) return { speed: 0, jump: 0.5 * J, move: 'shot', D: 17 };
      return { speed: 0.5 * R };
    }
    if (s < 12) return { speed: 0.45 * R, slide: true, def: true, crouch: 0.6, hd: Math.floor(s) % 2 ? Math.PI / 2 : -Math.PI / 2 };
    if (s < 13.5) return { sprint: true, hd: 0 };
    if (s < 13.6) return { speed: 0, jump: 0.9 * J, def: true };
    if (s < 17) return { speed: 0.4 * R, slide: true, def: true, crouch: 0.55, hd: Math.floor(s) % 2 ? Math.PI / 2 : -Math.PI / 2 };
    if (s < 17.1) return { speed: 0, jump: 0.85 * J };
    return { speed: 0.5 * R };
  };
}
// organised 5-on-5 minutes for one player (team play: involved in fewer actions than in a 1v1). A
// 30 s live cycle - walking and standing in the half-court set, jogging, a run, a short sprint, defensive
// slides, a jump - and a 20 s stoppage after every two cycles. Bigs trade the sprint for a post battle
// (box-out and contact) and an extra rebound jump: their role, not their body, makes it more physical.
function teamMinutes(R, J, big = false) {
  return (t) => {
    const u = t % 80;
    if (u >= 60) return { speed: u < 68 ? 4.2 : 0, walk: true };          // a stoppage: walk, then stand
    const s = u % 30;
    if (s < 8) return { speed: 4, walk: true, hd: 0 };
    if (s < 12) return { speed: 0 };
    if (s < 19) return { speed: 0.45 * R, hd: Math.PI };
    if (s < 21.5) return { speed: 0.8 * R, hd: Math.PI };
    if (s < 22.5) return big ? { speed: 0, def: true, boxOut: true, crouch: 0.5, contact: s < 22 ? 0.03 : 0 } : { sprint: true, hd: Math.PI };
    if (s < 26.5) return big && s < 25 ? { speed: 1.5, def: true, boxOut: true, crouch: 0.5, contact: 0.03 } : { speed: 0.35 * R, slide: true, def: true, crouch: 0.5, hd: Math.floor(s) % 2 ? Math.PI / 2 : -Math.PI / 2 };
    if (s < 26.6) return { speed: 0, jump: 0.8 * J };
    if (big && s >= 27 && s < 27.1) return { speed: 0, jump: 0.75 * J };
    return { speed: 0.5 * R, hd: 0 };
  };
}
const sustained = (speed) => () => ({ speed, hd: 0 });

// ---- the tests ---------------------------------------------------------------------------------
export const ST = {};
// 1: professional vs untrained, the same sustained work (3 min at 10 ft/s, then 3 min of 1v1 demands)
ST.proVsUntrained = () => {
  const out = {};
  for (const id of ['baseline', 'cond-untrained']) {
    const p = body(id), R = p.ath.base.runSpeed, J = p.ath.base.jumpVel;
    const run = drive(p, 180, sustained(10)), a = snap(p);
    const game = drive(p, 180, oneOnOne(R, J)), b = snap(p);
    const rec = drive(p, 60, () => ({ speed: 0 })), c = snap(p);
    out[id] = { run: { avg: r2(run.avg), ...a }, oneOnOne: { avg: r2(game.avg), ...b }, rest60: c };
  }
  const P = out.baseline, U = out['cond-untrained'];
  out.checks = {
    proHoldsPace: P.run.avg > U.run.avg && P.run.speedPct > U.run.speedPct,
    proLessTired: P.oneOnOne.exh < U.oneOnOne.exh && P.oneOnOne.legs <= U.oneOnOne.legs + 0.02,
    proNotImmune: P.oneOnOne.exh > 0.01 && P.oneOnOne.legs > 0.1 && P.oneOnOne.breath > 0.3,
    proRecoversBetter: P.rest60.imm >= U.rest60.imm,
    untrainedShowsIt: STAGES.indexOf(U.oneOnOne.stage) > STAGES.indexOf(P.oneOnOne.stage),
  };
  return out;
};
// 2: soccer player vs skilled basketball player: running, then basketball movement
ST.soccerVsHooper = () => {
  const out = {};
  for (const id of ['cond-soccer', 'cond-bball-skilled']) {
    const p = body(id), R = p.ath.base.runSpeed, J = p.ath.base.jumpVel;
    const run = drive(p, 360, sustained(12)), a = snap(p);
    conditionReset(p, { ready: 1 });
    const e0 = p.cond.stats.total; drive(p, 240, oneOnOne(R, J)); const b = snap(p);
    out[id] = { run12: { avg: r2(run.avg), ...a }, bball: { ...b, energyPerMin: r2((p.cond.stats.total - e0) / 4) }, skills: { handle: r2(p.d.handle ?? 0), three: r3(p.d.shot.skill.three) } };
  }
  const S = out['cond-soccer'], B = out['cond-bball-skilled'];
  out.checks = {
    soccerOutrunsHim: S.run12.exh < B.run12.exh && S.run12.imm >= B.run12.imm,
    soccerStillCantShoot: S.skills.three < B.skills.three - 0.2,
    gapShrinksOnCourt: (B.bball.exh - S.bball.exh) < (B.run12.exh - S.run12.exh) + 0.05,
  };
  return out;
};
// 3: distance runner vs sprinter: sustained pace, top speed, repeated sprints (10 x 5 s, 20 s jog), recovery
ST.distanceVsSprinter = () => {
  const out = {};
  for (const id of ['cond-distance', 'cond-sprinter']) {
    const p = body(id), R = p.ath.base.runSpeed;
    const fresh = R * p.ath.base.sprintMul;
    const sus = drive(p, 480, sustained(13)), a = snap(p);
    conditionReset(p, { ready: 1 });
    const tops = [];
    for (let k = 0; k < 10; k++) { const s = drive(p, 5, () => ({ sprint: true })); tops.push(r2(s.top)); drive(p, 20, sustained(0.42 * R)); }
    const b = snap(p);
    out[id] = { freshTop: r2(fresh), sustained13: { avg: r2(sus.avg), ...a }, sprintTops: tops, decrementPct: r2(100 * (1 - tops.slice(-3).reduce((x, y) => x + y) / 3 / tops[0])), afterSprints: b };
  }
  const D = out['cond-distance'], S = out['cond-sprinter'];
  out.checks = { sprinterFaster: S.freshTop > D.freshTop + 2, distanceHoldsPace: D.sustained13.avg > S.sustained13.avg && D.sustained13.exh < S.sustained13.exh, sprinterFadesMore: S.decrementPct > D.decrementPct - 5 || S.afterSprints.exh > D.afterSprints.exh };
  return out;
};
// 4: a short guard whose dunk needs nearly everything vs a tall center for whom it is easy: a dunk every
// 8 s (a dunk session), each jump only as high as THAT dunk needs (rim 10 ft + clearance, minus standing reach)
ST.shortVsTall = () => {
  const out = {};
  for (const id of ['cond-short-dunker', 'cond-tall-center']) {
    const p = body(id), R = p.ath.base.runSpeed;
    const needH = Math.max(0.35, 10 + 0.55 - p.d.standReach), fresh = p.d.jumpVel;
    const log = [];
    let failed = 0, firstFail = null;
    for (let k = 0; k < 24; k++) {
      const vNeed = Math.sqrt(2 * G * needH * 1.02), vNow = p.d.jumpVel, can = vNow >= vNeed;
      const imm0 = p.cond.imm, legs0 = p.cond.legs;
      if (!can) { failed++; if (firstFail == null) firstFail = k + 1; }
      drive(p, 2.5, (t) => (t < 2 ? { speed: 0.9 * R } : t < 2.05 ? { speed: 0.6 * R, jump: can ? vNeed : 'max', move: 'dunk' } : { speed: 2 }));
      // relative effort: the share of the height this body can reach right now that the dunk takes
      log.push({ r: r2(Math.pow(Math.min(vNeed, vNow) / Math.max(1, vNow), 2)), immCost: r3(imm0 - p.cond.imm), legsCost: r3(p.cond.legs - legs0) });
      drive(p, 5.5, () => ({ speed: 3 }));
    }
    out[id] = { needFt: r2(needH), freshMaxFt: r2((fresh * fresh) / (2 * G)), effort: log[0].r, firstDunk: log[0], lastDunk: log[log.length - 1], failed, firstFail, end: snap(p) };
  }
  const S = out['cond-short-dunker'], T2 = out['cond-tall-center'];
  out.checks = { shortWorksHarder: S.effort > T2.effort + 0.12, shortCostsMore: S.firstDunk.immCost > T2.firstDunk.immCost && S.firstDunk.legsCost > T2.firstDunk.legsCost, shortLosesDunks: S.failed > T2.failed, massCounts: T2.firstDunk.immCost > 0 };
  return out;
};
// 6: exhausted maximum-effort sprint, on the real rig (tries, doesn't get there, pays for trying)
ST.exhaustedSprint = () => {
  const p = window.player, T = window.__T, out = {};
  T.clearOpp(); T.reset(40, 90, 0, false);
  const fresh = T.run(3, () => ({ dir: { x: 1, y: 0 }, sprint: true })).speed;
  T.reset(40, 90, 0, false);
  conditionSet(p, { imm: 0.02, legs: 0.7, exh: 0.6, breath: 0.9, hr: 0.92, mental: 0.4 });
  const e0 = p.cond.exh, l0 = p.cond.legs;
  let strain = 0, leanMax = 0; const m = T.run(3, () => ({ dir: { x: 1, y: 0 }, sprint: true }), (mm, pp) => { strain = Math.max(strain, pp.cond.strain); leanMax = Math.max(leanMax, pp.cond.look.strain); });
  out.freshTop = fresh; out.exhaustedTop = m.speed; out.ratio = r2(m.speed / fresh);
  out.jogSpeed = r2(p.ath.base.tierJog); out.strain = r2(strain); out.lookStrain = r2(leanMax);
  out.exhRose = r3(p.cond.exh - e0); out.legsRose = r3(p.cond.legs - l0); out.overEnergy = r2(p.cond.stats.energy.over);
  out.checks = { notFreshSpeed: out.ratio < 0.85, stillMoving: m.speed > out.jogSpeed * 0.9, visiblyStraining: strain > 0.1 && leanMax > 0.05, costsMore: out.exhRose > 0 && out.overEnergy > 0, noFalls: m.falls === 0 };
  T.reset(100, 90, 0, false);
  return out;
};
// 7: recovery while walking / jogging after a hard sprint: the store comes back, long-term fatigue stays
ST.activeRecovery = () => {
  const out = {};
  for (const [name, after] of [['stand', { speed: 0 }], ['walk', { speed: 4.3, walk: true }], ['jog', { speed: 7 }]]) {
    const p = body('baseline');
    conditionSet(p, { exh: 0.35, legs: 0.3 });
    drive(p, 25, () => ({ sprint: true }));
    const a = snap(p);
    drive(p, 40, () => after);
    const b = snap(p);
    out[name] = { afterSprint: { imm: a.imm, breath: a.breath, exh: a.exh }, after40s: { imm: b.imm, breath: b.breath, exh: b.exh, legs: b.legs }, cap: b.cap };
  }
  out.checks = {
    storeComesBack: (out.walk.after40s.imm - out.walk.afterSprint.imm) / Math.max(0.05, out.walk.cap - out.walk.afterSprint.imm) > 0.5,
    longTermStays: out.walk.after40s.exh > out.walk.afterSprint.exh * 0.9 && out.walk.after40s.legs > 0.2,
    easierRecoversMore: out.stand.after40s.imm >= out.walk.after40s.imm - 0.01 && out.walk.after40s.imm > out.jog.after40s.imm,
    breathSettles: out.stand.after40s.breath < out.stand.afterSprint.breath - 0.1,
  };
  return out;
};
// 8: repeated maximal jumping (every 2 s for 2 minutes): what's available falls with the legs
ST.repeatedJumps = () => {
  const out = {};
  for (const id of ['baseline', 'cond-untrained']) {
    const p = body(id), hts = [];
    for (let k = 0; k < 60; k++) { const r = drive(p, 2, (t) => (t < 0.02 ? { speed: 0, jump: 'max' } : { speed: 0 })); hts.push(((r.lastVz ?? 0) ** 2) / (2 * G)); }
    const first = hts.slice(0, 5).reduce((a, b) => a + b) / 5, last = hts.slice(-5).reduce((a, b) => a + b) / 5;
    out[id] = { firstFt: r2(first), lastFt: r2(last), lossPct: r2(100 * (1 - last / first)), end: snap(p) };
  }
  out.checks = { heightFalls: out.baseline.lossPct > 3, notCollapse: out.baseline.lossPct < 35, untrainedLosesMore: out['cond-untrained'].lossPct > out.baseline.lossPct };
  return out;
};
// 11: long-term recovery: 20 min of hard 1v1 work, then 1 minute vs 30 minutes of rest
ST.longRecovery = () => {
  const p = body('baseline'), R = p.ath.base.runSpeed, J = p.ath.base.jumpVel;
  drive(p, 1200, oneOnOne(R, J), 1 / 60);
  const worked = snap(p);
  drive(p, 60, () => ({ speed: 0 }), 1 / 60); const brief = snap(p);
  drive(p, 1740, () => ({ speed: 0 }), 1 / 30); const long = snap(p);
  return { worked, rest1min: brief, rest30min: long, checks: { briefNotFresh: brief.exh > worked.exh * 0.9 && brief.cap < 0.97, storeBack: brief.imm > worked.imm, longBetter: long.exh < brief.exh * 0.6, notInstant: long.exh > 0.01 || worked.exh < 0.05 } };
};
// 12: organised full-game conditioning: four 12-minute quarters (a ~34-minute rotation, time-outs,
// quarter breaks, a 15-minute half-time on the bench). Professionals stay effective; untrained don't.
ST.fullGame = () => {
  const out = {};
  for (const id of ['baseline', 'cond-nba-big', 'cond-nba-motor-guard', 'cond-untrained']) {
    const p = body(id), R = p.ath.base.runSpeed, J = p.ath.base.jumpVel, Q = [], big = p.ath.attrs.heightIn >= 82;
    let minEff = 1, onT = 0, dist = 0;
    const play = (mins) => { const steps = Math.round(mins * 60 / 5); for (let k = 0; k < steps; k++) { const r = drive(p, 5, (t) => teamMinutes(R, J, big)(onT + t), 1 / 60); onT += 5; dist += r.dist; minEff = Math.min(minEff, conditionReport(p).effective); } };
    const bench = (mins) => drive(p, mins * 60, () => ({ speed: 0 }), 1 / 20);
    // quarters of live time (stoppages are inside the pattern), on/off the floor like a starter
    play(9 * 1.6); bench(3 * 1.6); Q.push(snap(p)); bench(2);
    bench(3 * 1.6); play(9 * 1.6); Q.push(snap(p)); bench(15);
    play(9 * 1.6); bench(3 * 1.6); Q.push(snap(p)); bench(2);
    bench(2 * 1.6); play(10 * 1.6); Q.push(snap(p));
    out[id] = { quarters: Q.map((q) => ({ stage: q.stage, exh: q.exh, legs: q.legs, speedPct: q.speedPct, jumpPct: q.jumpPct })), minEffective: r3(minEff), miles: r2(dist / 5280) };
  }
  const B = out.baseline, U = out['cond-untrained'];
  out.checks = {
    proStaysEffective: B.minEffective > 0.88 && B.quarters.every((q) => STAGES.indexOf(q.stage) <= 2),
    proFeelsIt: B.quarters[3].exh > 0.05,
    untrainedFallsApart: U.minEffective < B.minEffective - 0.05,
    workloadPlausible: B.miles > 1.6 && B.miles < 3.2,
    individualsDiffer: Math.abs(out['cond-nba-big'].quarters[3].exh - out['cond-nba-motor-guard'].quarters[3].exh) > 0.02,
  };
  return out;
};
// 13: the same activity at 30 / 60 / 120 / 240 steps a second (model), and the real game at different
// frame lengths (the world always integrates in fixed 1/120 s substeps)
ST.frameRates = () => {
  const out = { model: {} };
  for (const hz of [30, 60, 120, 240]) {
    const p = body('baseline'), R = p.ath.base.runSpeed, J = p.ath.base.jumpVel;
    drive(p, 240, oneOnOne(R, J), 1 / hz);
    const s = snap(p); out.model[hz] = { imm: s.imm, legs: s.legs, exh: s.exh, energy: s.energy, jumps: p.cond.stats.jumps };
  }
  // (the world never integrates coarser than 1/120 s; 60-240 Hz must agree, 30 Hz is reported for headless use)
  const ref = out.model[120], dev = (k, hzs) => Math.max(...hzs.map((hz) => Math.abs(out.model[hz][k] - ref[k]) / Math.max(0.02, Math.abs(ref[k]))));
  out.maxDev = { imm: r3(dev('imm', [60, 240])), legs: r3(dev('legs', [60, 240])), exh: r3(dev('exh', [60, 240])), energy: r3(dev('energy', [60, 240])) };
  out.dev30 = { imm: r3(dev('imm', [30])), legs: r3(dev('legs', [30])), exh: r3(dev('exh', [30])), energy: r3(dev('energy', [30])) };
  // the real loop: 6 s of sprinting at 16.7 ms frames vs 8.3 ms frames
  const T = window.__T, p = window.player, game = {};
  for (const ms of [16.7, 8.35, 33.4]) {
    T.clearOpp(); T.reset(100, 90, 0, false);
    const n = Math.round(6000 / ms);
    for (let i = 0; i < n; i++) { window.__input = { dir: { x: 1, y: 0 }, sprint: true }; window.__step(1, ms); }
    window.__input = { dir: { x: 0, y: 0 } };
    game[ms] = { imm: r3(p.cond.imm), legs: r3(p.cond.legs), energy: r2(p.cond.stats.total) };
  }
  out.game = game;
  T.reset(100, 90, 0, false);
  out.checks = { modelConsistent: Object.values(out.maxDev).every((x) => x < 0.04) && Object.values(out.dev30).every((x) => x < 0.15), gameConsistent: Math.abs(game[16.7].imm - game[8.35].imm) < 0.02 && Math.abs(game[16.7].energy - game[33.4].energy) / Math.max(1, game[16.7].energy) < 0.03 };
  return out;
};
// invariants: nobody sprints forever, nothing goes negative or NaN, no permanent exhaustion, tall isn't
// automatically fitter, everyone isn't the same
ST.invariants = () => {
  const out = {};
  const p = body('baseline');
  const s = drive(p, 300, () => ({ sprint: true }));
  out.sprintForever = { avgLast: r2(p.sim.sp), fresh: r2(p.ath.base.runSpeed * p.ath.base.sprintMul), imm: r3(p.cond.imm) };
  drive(p, 3600, () => ({ speed: 0 }), 1 / 10);
  out.afterAnHour = snap(p);
  const vals = Object.entries(p.cond).filter(([, v]) => typeof v === 'number');
  out.allValid = vals.every(([, v]) => Number.isFinite(v)) && ['imm', 'legs', 'exh', 'breath', 'hr', 'mental'].every((k) => p.cond[k] >= 0 && p.cond[k] <= 1);
  const tall = body('baseline', { heightIn: 86, weightLb: 205 }), short = body('baseline', { heightIn: 70, weightLb: 205 });
  out.heightAlone = { tallCs: r2(tall.d.cond.cs), shortCs: r2(short.d.cond.cs), tallStore: r2(tall.d.cond.store), shortStore: r2(short.d.cond.store) };
  const css = ['cond-nba-motor-guard', 'cond-nba-big', 'cond-nba-veteran', 'cond-young-athlete', 'cond-soccer', 'cond-distance', 'cond-sprinter', 'cond-lifter', 'cond-untrained'].map((id) => body(id).d.cond.cs);
  out.engines = css.map(r2);
  void s;
  out.checks = {
    cannotSprintForever: out.sprintForever.avgLast < out.sprintForever.fresh * 0.85,
    noPermanentExhaustion: out.afterAnHour.exh < 0.1 && out.afterAnHour.imm > 0.95,
    valid: out.allValid,
    heightIsNotStamina: out.heightAlone.tallCs === out.heightAlone.shortCs && out.heightAlone.tallStore === out.heightAlone.shortStore,
    enginesDiffer: Math.max(...css) - Math.min(...css) > 4,
  };
  return out;
};

// ---- real games (pacing, resting, a long session) -------------------------------------------------
// The park keeps living around a test game; drawing is switched off while it runs (the simulation is
// the same; the canvas just isn't painted - about four times faster).
export function fast(fn) {
  const C = CanvasRenderingContext2D.prototype, saved = {};
  const keys = ['fillRect', 'drawImage', 'fill', 'stroke', 'fillText', 'strokeText', 'putImageData', 'beginPath', 'moveTo', 'lineTo', 'arc', 'ellipse', 'rect', 'clearRect', 'closePath', 'quadraticCurveTo', 'bezierCurveTo', 'clip', 'strokeRect'];
  for (const k of keys) { saved[k] = C[k]; C[k] = function () {}; }
  try { return fn(); } finally { for (const k of keys) C[k] = saved[k]; }
}
function gameSample(a) { const c = a.cond, st = c.stats; return { stage: STAGES[c.look.stage], imm: r2(c.imm), exh: r3(c.exh), legs: r3(c.legs), sprints: st.sprints, asked: st.pace.asked, conserved: st.pace.conserved, held: st.pace.held || 0, needless: st.pace.sprintNeedless, rested: st.pace.rested, jumps: st.jumps, energy: r2(st.total), deadSpeed: r2(a._deadN ? a._deadSp / a._deadN : 0), sprintDist: Math.round(st.dist.sprint), overT: r2(st.overT) }; }
// 5 + 9 + 10: an AI game between two physically identical players - an intelligent energy manager and a
// reckless one - for `secs` of simulated time (to 21, so it doesn't end early). Measures how each spends
// and saves, how they walk between plays, how they rest, and that the game stays a game.
ST.smartVsReckless = (secs = 90) => fast(() => {
  const T = window.__T, A = T.aiGame;
  A.start('cond-smart', 'cond-reckless', { to: 21 });
  const p = window.player, o = A.m.opponent;
  for (const a of [p, o]) { conditionReset(a, { ready: 1 }); a._deadSp = 0; a._deadN = 0; }
  const m = A.m, poses = {}, livePoses = [];
  const t0 = performance.now();
  for (let i = 0, n = Math.round(secs * 60); i < n && performance.now() - t0 < 40000; i++) {
    window.__input = { dir: { x: 0, y: 0 } }; window.__step(1); A.t += 1 / 60;
    const dead = m.phase === 'dead' || m.phase === 'check';
    for (const a of [p, o]) {
      if (dead && !a.ball) { a._deadSp += Math.hypot(a.vel.x, a.vel.y); a._deadN++; }
      const g = a.gesture?.kind;
      if (g && ['catchBreath', 'bendOver', 'knees', 'crouchRest', 'sitDown', 'flatOut'].includes(g)) { poses[g] = (poses[g] || 0) + 1 / 60; if (!dead && m.phase !== 'over' && ['sitDown', 'flatOut'].includes(g)) livePoses.push(g); }
    }
    if (m.phase === 'over') break;
  }
  const r = A.report(), smart = gameSample(p), reck = gameSample(o);
  const out = { t: r.t, score: r.score, possessions: r.possessions, smart, reckless: reck, poseSeconds: Object.fromEntries(Object.entries(poses).map(([k, v]) => [k, r2(v)])), sitInLivePlay: livePoses.length };
  A.stop();
  out.checks = {
    recklessSpendsMore: reck.energy > smart.energy && reck.exh >= smart.exh,
    smartSaves: smart.conserved + smart.held > reck.conserved + reck.held,
    gameGoesOn: out.possessions >= 6 && (r.score.human + r.score.ai) >= 2,
    neverSitsInPlay: out.sitInLivePlay === 0,
  };
  return out;
});
// 5 (the choice itself, exactly): the same moments put to an intelligent manager, a reckless one and an
// unmotivated one - between plays, in play when it isn't critical, and when it really matters
ST.paceChoices = () => {
  const mk = (phase, state = 'live', score = { human: 3, ai: 3 }) => ({ phase, poss: { state }, score, rules: { to: 11 } });
  const world = (m) => ({ matchOf: () => m, match: m });
  const out = {};
  for (const id of ['cond-smart', 'cond-reckless', 'baseline']) {
    const p = body(id), R = p.ath.base.runSpeed, ask = { dir: { x: 1, y: 0 }, speed: R, moves: [] }, sprint = { dir: { x: 1, y: 0 }, sprint: true, moves: [] };
    const fresh = { dead: paceInput(p, ask, world(mk('dead', 'dead'))).speed ?? R, liveSprint: !!paceInput(p, sprint, world(mk('live'))).sprint };
    conditionSet(p, { imm: 0.12, exh: 0.5, legs: 0.5, breath: 0.85, hr: 0.9 });
    p.cond.look.stage = 3;
    const tired = {
      dead: r2(paceInput(p, ask, world(mk('dead', 'dead'))).speed ?? R),
      liveHeld: r2(paceInput(p, ask, world(mk('live'))).speed ?? R),
      looseSprint: !!paceInput(p, sprint, world(mk('live', 'loose'))).sprint,
      gamePointSprint: !!paceInput(p, sprint, world(mk('live', 'live', { human: 10, ai: 9 }))).sprint,
    };
    out[id] = { run: r2(R), walk: r2(p.ath.base.walkSpeed), fresh: { dead: r2(fresh.dead), liveSprint: fresh.liveSprint }, tired };
  }
  const S = out['cond-smart'], K = out['cond-reckless'];
  out.checks = {
    smartWalksDeadBalls: S.tired.dead <= S.walk * 1.35 && K.tired.dead > S.tired.dead + 2,
    smartHoldsPaceWhenTired: S.tired.liveHeld < S.run * 0.95 && K.tired.liveHeld >= K.run * 0.99,
    freshEveryoneGoes: S.fresh.liveSprint && K.fresh.liveSprint,
    nobodyRefusesWhatMatters: [S, K, out.baseline].every((x) => x.tired.looseSprint),
  };
  return out;
};
// 10: extreme exhaustion behaviour: overexerted players after a game (when sitting and lying are fine)
ST.extremeBehaviour = () => fast(() => {
  const T = window.__T, A = T.aiGame;
  A.start('baseline', 'cond-reckless', { to: 3 });
  const p = window.player, o = A.m.opponent, m = A.m;
  conditionSet(o, { imm: 0.05, legs: 0.85, exh: 0.75, breath: 1, hr: 0.95, mental: 0.5 });
  conditionSet(p, { imm: 0.35, legs: 0.45, exh: 0.4, breath: 0.75, hr: 0.8 });
  m.score.human = 3;
  m.poss.state = 'over';
  const seen = { [p.name]: {}, [o.name]: {} }, look = { lean: 0, nod: 0 };
  for (let i = 0; i < 60 * 25; i++) {
    window.__input = { dir: { x: 0, y: 0 } }; window.__step(1);
    for (const a of [p, o]) { const g = a.gesture?.kind; if (g) seen[a.name][g] = (seen[a.name][g] || 0) + 1 / 60; look.lean = Math.max(look.lean, a.cond.look.lean); look.nod = Math.max(look.nod, a.cond.look.nod); }
    m.poss.state = 'over';
  }
  const out = { exhausted: { stage: STAGES[o.cond.look.stage], poses: Object.fromEntries(Object.entries(seen[o.name]).map(([k, v]) => [k, r2(v)])) }, tired: { stage: STAGES[p.cond.look.stage], poses: Object.fromEntries(Object.entries(seen[p.name]).map(([k, v]) => [k, r2(v)])) }, maxLean: r2(look.lean), maxNod: r2(look.nod) };
  A.stop();
  const deep = ['bendOver', 'knees', 'crouchRest', 'sitDown', 'flatOut'];
  out.checks = { exhaustedRests: Object.keys(out.exhausted.poses).some((k) => deep.includes(k)), notRidiculous: out.maxLean <= 0.45 && out.maxNod <= 0.3, stagesDiffer: STAGES.indexOf(out.exhausted.stage) > STAGES.indexOf(out.tired.stage) };
  return out;
});

const pick = (r) => r.checks;
export const staminaParts = (T) => {
  window.__T = T;
  return {
    stamina: () => ({ t1: pick(ST.proVsUntrained()), t2: pick(ST.soccerVsHooper()), t3: pick(ST.distanceVsSprinter()), t4: pick(ST.shortVsTall()), t7: pick(ST.activeRecovery()), t8: pick(ST.repeatedJumps()), t11: pick(ST.longRecovery()), t12: pick(ST.fullGame()), inv: pick(ST.invariants()) }),
    staminaRig: () => ({ t6: pick(ST.exhaustedSprint()), t13: pick(ST.frameRates()) }),
    staminaGame: () => ({ t5: pick(ST.smartVsReckless()) }),
    staminaPace: () => ({ t5: pick(ST.paceChoices()) }),
    staminaRest: () => ({ t10: pick(ST.extremeBehaviour()) }),
  };
};
void COND; void legsView; void condOf; void AIBrain;
