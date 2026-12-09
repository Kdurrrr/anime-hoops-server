// The ball-handling tests (docs/requests/04-ball-handling.md section 55), as gate parts:
//   const { T } = await import('/src/devtest-def.js'); await T.regress('hControl')   (and hHands, hSpeed, ...)
// Real bodies, the real dribble brain and ball, the real hands and contact, the real AI offense. Every check is a
// property the spec asks for; the numbers behind it are in the details (const H = await import('/src/devtest-handling.js');
// H.HT.control() etc.).
import { AIBrain } from './ai/brain.js';
import { ScriptedController } from './control/scripted.js';
import { arrowFor } from './control/arrows.js';
import { PROFILES, profileClone } from './athlete/profiles.js';
import { conditionSet, conditionReset } from './athlete/condition.js';
import { hstatsReset, hstatsSummary, handlingPackage } from './handle/hstats.js';
import { ballSpeedCap, pickMove } from './ai/offense/attack.js';
import { loseBall } from './ballctl.js';
import { jolt } from './contact/hands.js';
import { fast } from './devtest-stamina.js';

const G = () => window.game;
const r2 = (x) => +(+x).toFixed(2);
const prof = (id, extra = {}) => { const p = profileClone(PROFILES.byId[id] || PROFILES.byId.baseline); Object.assign(p.attrs, extra); if (Object.keys(extra).length) p.id = id + '+'; return p; };
const TIRED = { imm: 0.05, legs: 0.85, upper: 0.5, mental: 0.65, exh: 0.6, breath: 0.9, hr: 0.92 };
let T;
export const HT = {};

// the player alone with the ball (the ball comes straight back after a loss, as in T.handleStress)
function solo(pr, { x = 100, y = 90, face = 0, tired = null, seed = 7 } = {}) {
  T.clearOpp(); T.useProfile('baseline');
  const p = window.player; p.setProfile(typeof pr === 'string' ? prof(pr) : pr);
  T.reset(x, y, face, true); conditionReset(p, { ready: 1 }); if (tired) conditionSet(p, tired);
  p.reseed?.(seed); hstatsReset(p); p.fw = null;
  return p;
}
const regive = (p) => { if (!p.ball && !p.down) { G().freeBalls.length = 0; p.ball = { x: p.pos.x, y: p.pos.y, z: 3, vx: 0, vy: 0, vz: 0, spin: 0 }; p.dr.phase = 'hand'; p.dr.t = 0; } };
// run frames; fn(t, p) -> input. Counts pushes (period), apex heights, moves the brain started, losses
function run(p, secs, fn, { ms = 16.7, keep = true } = {}) {
  const r = { pushes: [], apex: [], moves: [], lost: 0, maxSp: 0, spSum: 0, n: 0 };
  let B = p.dr.B, top = 0, mv = null;
  const ol = p.onLoseBall; p.onLoseBall = (...a) => { r.lost++; return ol?.(...a); };
  try {
    for (let i = 0, n = Math.round((secs * 1000) / ms); i < n; i++) {
      const t = (i * ms) / 1000;
      window.__input = { dir: { x: 0, y: 0 }, ...(fn?.(t, p) || {}) };
      window.__step(1, ms);
      if (p.ball) {
        if (p.dr.B && p.dr.B !== B && p.dr.phase === 'flight') { r.pushes.push(p.time); B = p.dr.B; if (top) r.apex.push(top); top = 0; }
        if (p.dr.phase === 'flight' && p.dr.bounced) top = Math.max(top, p.ball.z);
      }
      if (p.move?.dribble && p.move !== mv) { mv = p.move; r.moves.push({ t: r2(t), name: p.move.name, src: p.move.plan?.src }); }
      const sp = Math.hypot(p.vel.x, p.vel.y); r.maxSp = Math.max(r.maxSp, sp); r.spSum += sp; r.n++;
      if (keep) regive(p);
    }
  } finally { p.onLoseBall = ol; window.__input = { dir: { x: 0, y: 0 } }; }
  const P = r.pushes.slice(1).map((t, i) => t - r.pushes[i]), mean = P.length ? P.reduce((a, b) => a + b, 0) / P.length : 0;
  r.period = r2(mean); r.periodSd = r2(P.length ? Math.sqrt(P.reduce((a, b) => a + (b - mean) ** 2, 0) / P.length) : 0);
  r.apexFt = r2(r.apex.length ? r.apex.reduce((a, b) => a + b, 0) / r.apex.length : 0); r.avgSp = r2(r.spSum / Math.max(1, r.n));
  return r;
}
const tapEvery = (every, rel, at0 = 0.4) => (t, p) => ((t - at0) % every < 0.017 && t >= at0 ? { arrows: arrowFor(p.bodyFacing, p.dr.hand, rel) } : {});
const grades = (p) => { const S = hstatsSummary(p); return { cleanPct: S.derived.cleanCatchPct, ...S.observed.grades, fumbles: S.observed.fumbles }; };

// ---- 1 + 21: stationary control (novice, recreational, college, pro) and body size
HT.control = () => fast(() => {
  const who = { novice: 'inexperienced', recreational: 'recreational', college: 'cond-college', pro: 'elite-handler' };
  const out = {};
  for (const [k, id] of Object.entries(who)) {
    const p = solo(id);
    const still = run(p, 3, () => ({}));
    const cross = run(p, 8, tapEvery(0.6, 'o'));
    out[k] = { period: still.period, apexFt: still.apexFt, crossovers: cross.moves.length, ...grades(p), lost: cross.lost, handSpeed: r2(p.d.handSpeed) };
  }
  const bodies = {};
  for (const [k, id] of Object.entries({ tiny: 'extreme-tiny', baseline: 'baseline', tallGuard: 'tall-coordinated', giant: 'extreme-giant' })) {
    const p = solo(id), r = run(p, 3, () => ({}));
    const c = run(p, 6, tapEvery(0.7, 'o'));
    bodies[k] = { heightFt: r2(p.d.H), period: r.period, apexFt: r.apexFt, ...grades(p), lost: c.lost };
  }
  out.bodies = bodies;
  const N = out.novice, P = out.pro;
  out.checks = {
    proCleanerThanNovice: (P.cleanPct ?? 0) > (N.cleanPct ?? 0),
    noviceRougher: N.rough + N.lost + N.scooped >= P.rough + P.lost + P.scooped,
    rhythmsDiffer: new Set(Object.values(who).map((_, i) => Object.values(out)[i].period)).size >= 2,
    tallerDribblesHigher: bodies.giant.apexFt > bodies.baseline.apexFt && bodies.baseline.apexFt > bodies.tiny.apexFt,
    tallSkilledStillClean: (bodies.tallGuard.cleanPct ?? 0) >= 50,
  };
  T.useProfile('baseline');
  return out;
});

// ---- 2 + 9 + 18: the weak hand, a tired handler, a bad bounce recovered (or not)
HT.hands = () => fast(() => {
  const out = {};
  // 2: the same crossovers on the run, a weak weak hand vs an ambidextrous one
  for (const [k, w] of [['weak15', 15], ['ambi92', 92]]) {
    const p = solo(prof('baseline', { weakHand: w }));
    const r = run(p, 12, (t, pp) => ({ dir: { x: t % 6 < 3 ? 1 : -1, y: 0 }, speed: 17, ...tapEvery(0.7, 'o')(t, pp) }));
    const S = hstatsSummary(p);
    // (and what the AI with that hand would choose: the same read, a transfer into the weak hand vs back to the strong one)
    const st = {}, c = { shade: 1.5, slide: 2, giveV: 0, closing: 0, gap: 4.5, mySp: 9, reachK: 0, legs: 0, iq: 0.6, readK: 0.6, expo: 0, armLen: 2.4, M: {}, m: null }, ai = { rng: () => 0.5 };
    p.dr.hand = p.d.hand; const intoWeak = pickMove(ai, p, st, c).vals.find((v) => v.n === 'crossover').v;
    p.dr.hand = -p.d.hand; const intoStrong = pickMove(ai, p, st, c).vals.find((v) => v.n === 'crossover').v;
    out[k] = { weakClean: S.derived.weakCleanFresh, clean: S.derived.cleanCatchPct, lost: r.lost, fumbles: S.observed.fumbles, avgSp: r.avgSp, aiCrossIntoWeak: r2(intoWeak), aiCrossIntoStrong: r2(intoStrong) };
  }
  // 9: an elite handler fresh vs exhausted - the same moves; what the body gives, what the AI picks
  for (const [k, tired] of [['fresh', null], ['tired', TIRED]]) {
    const p = solo('elite-handler', { tired });
    const r = run(p, 8, (t, pp) => ({ dir: { x: 1, y: 0 }, speed: 10, ...tapEvery(0.65, 'o')(t, pp) }));
    const S = hstatsSummary(p), ai = { rng: () => 0.5 };
    const c = { shade: 1.2, slide: 2, giveV: 0, closing: 0, gap: 3.5, mySp: 14, reachK: 0, legs: p.cond?.legs ?? 0, iq: 0.8, readK: 0.8, expo: 0, armLen: 2.4, M: {}, m: null };
    const V = Object.fromEntries(pickMove(ai, p, {}, c).vals.map((v) => [v.n, r2(v.v)]));
    out[k] = { tempo: r2(p.d.moves.crossover.tempo), handSpeed: r2(p.d.handSpeedLive), skill: r2(p.d.moves.crossover.skill), precision: r2(p.d.moves.crossover.precision), exit: r2(p.d.moves.crossover.exit), clean: S.derived.cleanCatchPct, lost: r.lost, avgSp: r.avgSp, maxSp: r2(r.maxSp), aiSpin: V.spin, aiBehind: V.behindBack, aiHesi: V.hesitation };
  }
  // 18: the same knock on the dribble (a hand hitting it sideways just after the bounce, as contact/hands.js applies
  // it) - does the hand get it back?
  const kicks = [8, 12, 16, 17, 20, 26];
  for (const [k, id] of [['poor', 'inexperienced'], ['skilled', 'skilled-slow']]) {
    const res = [];
    for (const kv of kicks) {
      const p = solo(id);
      let done = false, lost = false;
      run(p, 2.6, (t, pp) => {
        if (!done && t > 0.8 && pp.ball && pp.dr.phase === 'flight' && pp.dr.bounced && pp.dr.t < 0.03) { jolt(pp, pp.ball, 0, kv, 0); done = true; }
        if (done && !pp.ball) lost = true;
        return {};
      }, { keep: false });
      res.push(lost ? 'lost' : 'kept');
    }
    out[k] = Object.fromEntries(kicks.map((kv, i) => [kv + 'ftps', res[i]]));
  }
  const W = out.weak15, A = out.ambi92, F = out.fresh, Td = out.tired;
  const keptN = (o) => Object.values(o).filter((x) => x === 'kept').length;
  out.checks = {
    weakHandShows: (W.weakClean ?? 0) < (A.weakClean ?? 100) || W.fumbles > A.fumbles,
    aiAvoidsShakyWeakHand: W.aiCrossIntoWeak < A.aiCrossIntoWeak && W.aiCrossIntoWeak < W.aiCrossIntoStrong,
    tiredSlowerHands: Td.tempo > F.tempo && Td.handSpeed < F.handSpeed && Td.exit < F.exit,
    tiredStillKnowsHow: Td.skill === F.skill,
    tiredPicksSimpler: Td.aiSpin < F.aiSpin && Td.aiBehind < F.aiBehind,
    skilledRecoversMore: keptN(out.skilled) > keptN(out.poor),
    nobodyImmune: keptN(out.skilled) < kicks.length || keptN(out.poor) === 0,
  };
  T.useProfile('baseline');
  return out;
});

// ---- 3 + 15: sprinting with the ball (a soccer player vs a slow, skilled handler), retreat and reattack
HT.speed = () => fast(() => {
  const out = {};
  for (const [k, id] of [['soccer', 'cond-soccer'], ['skilled', 'skilled-slow'], ['baseline', 'baseline']]) {
    let p = solo(id); p.ball = null; p.dr.phase = 'none';
    const noBall = run(p, 3.2, () => ({ dir: { x: 1, y: 0 }, sprint: true }), { keep: false });
    let lost = 0, loose = 0, kept = 0;
    for (const seed of [3, 5, 8]) {
      p = solo(id, { x: 60, seed });
      let n = 0;
      const r = run(p, 3.2, (t, pp) => { if ((pp.dr.loose || 0) > 0 && pp.dr.phase === 'flight' && pp.dr.t < 0.02) n++; return { dir: { x: 1, y: 0 }, sprint: true }; });
      lost += r.lost; loose += n; kept = Math.max(kept, r.maxSp);
    }
    p = solo(id);
    const cap = ballSpeedCap(p, true), top = p.d.runSpeed * (p.d.sprintMul || 1.32);
    out[k] = { topNoBall: r2(noBall.maxSp), topWithBall: r2(kept), lostIn3Sprints: lost, loosePushes: loose, dribbleControlFtS: r2(p.d.dribbleControlSpeed), aiSpeedInTraffic: cap == null ? 'full' : r2(cap), aiKeepsPct: cap == null ? 100 : r2((100 * cap) / top) };
  }
  // 15: retreat then reattack: no move hands out speed - the reattack accelerates no faster than a plain start
  const p = solo('baseline');
  const plain = run(p, 1.6, () => ({ dir: { x: 1, y: 0 }, sprint: true }));
  const q = solo('baseline');
  let tGo = null, t15 = null;
  run(q, 3.2, (t, pp) => {
    if (t < 0.9) return { dir: { x: 1, y: 0 }, speed: 12 };
    if (t < 1.0) return { dir: { x: -1, y: 0 }, arrows: arrowFor(pp.bodyFacing, pp.dr.hand, 'b') };
    if (t < 1.6) return { dir: { x: -1, y: 0 }, speed: 6 };
    if (tGo == null) tGo = t;
    if (t15 == null && Math.hypot(pp.vel.x, pp.vel.y) > 15 && pp.vel.x > 0) t15 = t;
    return { dir: { x: 1, y: 0 }, sprint: true };
  });
  let tPlain = null; { const pp = solo('baseline'); run(pp, 2, (t, a) => { if (tPlain == null && Math.hypot(a.vel.x, a.vel.y) > 15) tPlain = t; return { dir: { x: 1, y: 0 }, sprint: true }; }); }
  out.retreatReattack = { plainTo15: r2(tPlain ?? 9), reattackTo15: r2(t15 != null ? t15 - tGo : 9), plainTop: r2(plain.maxSp) };
  const S = out.soccer, K = out.skilled;
  out.checks = {
    soccerFasterWithoutBall: S.topNoBall > K.topNoBall,
    speedIsNotHandling: S.lostIn3Sprints + S.loosePushes > K.lostIn3Sprints + K.loosePushes,
    soccerAiSlowsDown: S.aiSpeedInTraffic !== 'full' && S.aiKeepsPct < 100,
    skilledKeepsHisSpeed: K.aiKeepsPct >= 99,
    noReattackBoost: out.retreatReattack.reattackTo15 >= out.retreatReattack.plainTo15 * 0.85,
  };
  T.useProfile('baseline');
  return out;
});

// ---- 4, 5, 6, 10, 11: a crossover against a defender who doesn't bite, one sliding with it, one overcommitted;
// a shielded ball against swipes; long vs short arms at the same dribble
function vsDefender(defProf, script, { gap = 5, cross = 0.65, secs = 1.9, noCross = false } = {}) {
  T.useProfile('baseline'); T.spawnOpp(typeof defProf === 'string' ? defProf : 'baseline');
  if (typeof defProf !== 'string') T.opp.setProfile(defProf);
  T.place({ px: 100, py: 90, pf: 0, ox: 100 + gap, oy: 90, of: Math.PI, pBall: true });
  const p = window.player, o = T.opp; conditionReset(p, { ready: 1 }); conditionReset(o, { ready: 1 });
  o.commit = null; p.reseed?.(11);
  const hand0 = p.dr.hand;
  let wrong = 0;
  const r = T.duel(secs, (t, pp) => {
    // (drifting to the ball side first - drawing him that way - then the cross and away the other way; or no cross)
    if (t < cross) return { dir: { x: 0.75, y: hand0 * 0.66 }, speed: 9 };
    if (t < cross + 0.02 && !noCross) return { dir: { x: 0.75, y: hand0 * 0.66 }, speed: 9, arrows: arrowFor(pp.bodyFacing, pp.dr.hand, 'o') };
    return { dir: { x: 0.6, y: (noCross ? hand0 : -hand0) * 0.8 }, sprint: true };
  }, (t, a) => ({ ...script(t, a, p, hand0), def: { handler: { x: p.pos.x, y: p.pos.y }, ball: p.ball ? { x: p.ball.x, y: p.ball.y, z: p.ball.z, vx: p.ball.vx, vy: p.ball.vy } : null, handsUp: 0, onBall: true } }),
  // (wrong-footed: after the move, the defender still moving sideways one way while the handler goes the other)
  (m, t, pp, oo) => { if (t > cross && Math.abs(pp.vel.y) > 2 && Math.abs(oo.vel.y) > 2 && Math.sign(pp.vel.y) !== Math.sign(oo.vel.y)) wrong += 1 / 60; });
  const out = { wrongFootS: r2(wrong), defCommitHits: o.commit?.hits || 0, defMaxStumble: r.maxStumble.o, defFell: r.falls.o, latSep: r2(Math.abs(p.pos.y - o.pos.y)), gapEnd: r2(Math.hypot(p.pos.x - o.pos.x, p.pos.y - o.pos.y)), handlerFell: r.falls.p, hadBall: !!p.ball };
  T.clearOpp();
  return out;
}
HT.defender = () => fast(() => {
  const out = {};
  // (a stance: facing the handler, not moving; a slider: shadows the ball side late, fast; overcommitted: lunging
  // hard to the ball side right as the cross comes)
  const stance = (t, a, p) => ({ faceAt: Math.atan2(p.pos.y - a.pos.y, p.pos.x - a.pos.x) });
  const follow = (lagK, speed) => {
    const hist = [];
    return (t, a, p) => { hist.push({ t, y: p.pos.y }); const old = hist.find((h) => h.t >= t - lagK) || hist[0]; const want = old.y - a.pos.y; return { faceAt: Math.PI, dir: { x: 0, y: Math.abs(want) > 0.25 ? Math.sign(want) : 0 }, speed }; };
  };
  const lunge = (t, a, p, hand0) => (t > 0.25 && t < 0.75 ? { faceAt: Math.PI, dir: { x: 0.2, y: hand0 }, sprint: true } : follow(0.05, 18)(t, a, p));
  out.stationary = vsDefender('baseline', stance);
  // (5: a defender who mirrors the handler well: going the same way gets nothing; the reversal against his momentum is the advantage)
  // (a typical reaction, ~0.22 s; and an exceptionally quick one, 0.1 s)
  out.sliding = vsDefender('baseline', follow(0.22, 18));
  out.slidingNoCross = vsDefender('baseline', follow(0.22, 18), { noCross: true });
  out.slidingQuick = vsDefender('baseline', follow(0.1, 18));
  out.overcommitted = vsDefender('def-gambler', lunge);
  out.overcommittedBalanced = vsDefender('def-elite', lunge);
  // 10 + 11: a scripted defender swipes every 1.3 s from a fixed distance; the handler dribbles in place
  const swipes = (defProf, protect, dist) => {
    T.useProfile('baseline'); T.spawnOpp('baseline'); T.opp.setProfile(defProf);
    T.place({ px: 100, py: 90, pf: 0, ox: 100 + dist, oy: 90.4, of: Math.PI, pBall: true });
    const p = window.player, o = T.opp; conditionReset(o, { ready: 1 });
    o.ctrl = new ScriptedController((t, a) => ({ faceAt: Math.atan2(p.pos.y - a.pos.y, p.pos.x - a.pos.x), def: { handler: { x: p.pos.x, y: p.pos.y }, ball: p.ball ? { x: p.ball.x, y: p.ball.y, z: p.ball.z, vx: p.ball.vx, vy: p.ball.vy } : null, handsUp: 0, onBall: true }, moves: (t % 1.3) < 0.017 && t > 0.3 ? ['swipe'] : [] }));
    const w = G().world, push = w.events.push, seen = { touch: 0, reachIn: 0, strip: 0, lost: 0 };
    w.events.push = function (...e) { for (const x of e) { if (x.k === 'touch' && x.holder === p && x.kind !== 'brush') { seen.touch++; if (x.kind === 'strip') seen.strip++; } if (x.k === 'reachIn' && x.on === p) seen.reachIn++; } return push.apply(this, e); };
    try { const r = run(p, 8, () => (protect ? { protect: true } : {})); seen.lost = r.lost; } finally { w.events.push = push; }
    T.clearOpp();
    return seen;
  };
  for (const [k, span] of [['long', 88], ['short', 74]]) {
    const d = prof('baseline', { wingspanIn: span });
    out[k] = { open: swipes(d, false, 2.5), protected: swipes(d, true, 2.5) };
  }
  const S = out.stationary, L = out.sliding, O = out.overcommitted, B = out.overcommittedBalanced;
  out.checks = {
    noMagicDisplacement: S.defCommitHits === 0 && S.defMaxStumble < 0.2,
    crossWrongFootsTheSlide: L.wrongFootS > out.slidingNoCross.wrongFootS + 0.1 && L.wrongFootS > S.wrongFootS,
    quickDefenderRecoversSooner: out.slidingQuick.wrongFootS < L.wrongFootS,
    overcommitCostsBalance: O.defMaxStumble > L.defMaxStumble,
    balanceAbsorbsIt: B.defMaxStumble <= O.defMaxStumble,
    fallsAreRare: S.defFell + L.defFell === 0,
    shieldingHelps: out.long.protected.strip + out.long.protected.lost < out.long.open.strip + out.long.open.lost,
    notImmune: out.long.protected.touch > 0,
    longArmsReachMore: out.long.open.touch >= out.short.open.touch,
  };
  T.useProfile('baseline');
  return out;
});

// ---- 12 + 17 + 26: input buffering, legal footwork (and the strict referee), the frame rate
HT.input = () => fast(() => {
  const out = {};
  // 12a: an arrow held down a whole second is one press, one move
  { const p = solo('baseline'); const r = run(p, 2.2, (t, pp) => ({ dir: { x: 1, y: 0 }, speed: 9, arrows: t > 0.5 && t < 1.5 ? arrowFor(0, 1, 'o') : [] })); out.heldArrow = { moves: r.moves.length }; }
  // 12b: an arrow pressed, then the ball is lost, then it's back: the stale press doesn't fire on the new ball
  { const p = solo('baseline'); let lostAt = null, back = null;
    const r = run(p, 2.4, (t, pp) => {
      if (t > 0.9 && t < 0.92) return { arrows: arrowFor(pp.bodyFacing, pp.dr.hand, 'o') };
      if (lostAt == null && t > 0.93 && pp.ball) { loseBall(pp, 'test'); lostAt = t; }
      if (lostAt != null && back == null && t > lostAt + 0.3) { G().freeBalls.length = 0; pp.ball = { x: pp.pos.x, y: pp.pos.y, z: 3, vx: 0, vy: 0, vz: 0, spin: 0 }; pp.dr.phase = 'hand'; pp.dr.t = 0; back = t; }
      return {};
    }, { keep: false });
    out.staleAfterLoss = { movesAfterBack: r.moves.filter((m) => back != null && m.t >= back).length }; }
  // 17: footwork, through the real controller and feet (hold = both hands on it)
  const fw = (fn, secs = 3.2) => { const p = solo('baseline'); run(p, secs, fn, { keep: false }); return (p.fw?.calls || []).map((c) => c.kind); };
  out.footwork = {
    standHoldWalk: fw((t) => (t < 1 ? {} : t < 1.5 ? { hold: true } : { hold: true, dir: { x: 1, y: 0 }, walk: true })),
    jogStopTwoSteps: fw((t) => (t < 1.2 ? { dir: { x: 1, y: 0 }, speed: 9 } : { hold: true })),
    jogKeepGoing: fw((t) => (t < 1.2 ? { dir: { x: 1, y: 0 }, speed: 9 } : { hold: true, dir: { x: 1, y: 0 }, speed: 9 })),
    holdThenDribble: fw((t) => (t < 1 ? {} : t < 1.8 ? { hold: true } : {})),
    tripleThreatGo: (() => { const p = solo('baseline'); p.dr.phase = 'gather'; p.holdT = 0.3; p.fw = null; run(p, 2, (t) => (t < 0.8 ? { hold: true } : {}), { keep: false }); return (p.fw?.calls || []).map((c) => c.kind); })(),
  };
  // the strict referee calls it (casual rules don't)
  for (const [k, rules] of [['strict', { footwork: 'strict' }], ['casual', {}]]) {
    const m = T.startMatch(() => ({}), { profile: 'baseline', rules });
    const p = window.player, h = m.hoop; T.resetAthlete(p, h.x + h.dir * 20, h.y, Math.atan2(0, -h.dir), true); m.poss.off = p; m.poss.state = 'live';
    const w = G().world, push = w.events.push, wh = [];
    w.events.push = function (...e) { for (const x of e) if (x.k === 'whistle') wh.push(x.kind); return push.apply(this, e); };
    try { T.play(3, (t) => (t < 0.8 ? {} : t < 1.2 ? { hold: true } : { hold: true, dir: { x: -h.dir, y: 0.3 }, walk: true })); } finally { w.events.push = push; }
    out['referee_' + k] = { whistles: wh };
    T.clearOpp();
  }
  // 26: the same dribbling and moves at 60, 30 and 144 frames a second
  const rate = {};
  for (const [k, ms] of [['60fps', 16.7], ['30fps', 33.3], ['144fps', 6.94]]) {
    const p = solo('baseline');
    const r = run(p, 6, (t, pp) => ({ dir: { x: 1, y: 0 }, speed: 9, ...((t - 0.4) % 0.8 < ms / 1000 && t >= 0.4 ? { arrows: arrowFor(pp.bodyFacing, pp.dr.hand, 'o') } : {}) }), { ms });
    rate[k] = { pushes: r.pushes.length, moves: r.moves.length, period: r.period, dist: r2(p.pos.x - 100), lost: r.lost };
  }
  out.rate = rate;
  const F = out.footwork, R = rate;
  out.checks = {
    heldArrowIsOneMove: out.heldArrow.moves === 1,
    noStaleMoveAfterLoss: out.staleAfterLoss.movesAfterBack === 0,
    walkingWithItIsATravel: F.standHoldWalk.includes('travel'),
    twoStepStopIsLegal: !F.jogStopTwoSteps.includes('travel'),
    moreStepsIsATravel: F.jogKeepGoing.includes('travel'),
    dribbleAgainIsDouble: F.holdThenDribble.includes('doubleDribble'),
    tripleThreatStartIsLegal: F.tripleThreatGo.length === 0,
    strictCallsIt: out.referee_strict.whistles.some((x) => /travel/.test(x)),
    casualDoesNot: !out.referee_casual.whistles.some((x) => /travel|dribble|carry/.test(x)),
    frameRateConsistent: Math.abs(R['30fps'].dist - R['60fps'].dist) < 1.5 && Math.abs(R['144fps'].dist - R['60fps'].dist) < 1.5 && Math.abs(R['30fps'].moves - R['60fps'].moves) <= 1 && Math.abs(R['144fps'].moves - R['60fps'].moves) <= 1,
  };
  T.useProfile('baseline');
  return out;
});

// ---- 19: the AI with the ball, out of range (it has to create): a reach that comes up empty, attacked?
HT.reach = () => fast(() => {
  const out = {};
  // 19: a scripted defender reaches from just out of range every 1.6 s (and stays in front); the AI handles
  for (const [k, pr] of [['sharp', prof('elite-handler', { offIQ: 90, anticipation: 90 })], ['dull', prof('baseline', { offIQ: 12, anticipation: 12 })]]) {
    const m = T.startMatch(() => ({}), { profile: 'baseline' });
    const h = m.hoop, p = window.player, o = T.opp;
    p.setProfile(pr); T.resetAthlete(p, h.x + h.dir * 34, h.y, Math.atan2(0, -h.dir), true); m.poss.off = p; m.poss.state = 'live';
    T.resetAthlete(o, h.x + h.dir * 30.6, h.y, Math.atan2(0, h.dir), false);
    const brain = new AIBrain(); brain.isHumanStandIn = true; const keep = p.ctrl; p.ctrl = brain;
    o.ctrl = new ScriptedController((t, a) => {
      const ux = h.x - p.pos.x, uy = h.y - p.pos.y, L = Math.hypot(ux, uy) || 1, want = { x: p.pos.x + (ux / L) * 3.6, y: p.pos.y + (uy / L) * 3.6 };
      const dx = want.x - a.pos.x, dy = want.y - a.pos.y, dl = Math.hypot(dx, dy);
      return { faceAt: Math.atan2(p.pos.y - a.pos.y, p.pos.x - a.pos.x), dir: dl > 0.3 ? { x: dx / dl, y: dy / dl } : { x: 0, y: 0 }, speed: Math.min(14, dl * 6), def: { handler: { x: p.pos.x, y: p.pos.y }, ball: p.ball ? { x: p.ball.x, y: p.ball.y, z: p.ball.z, vx: p.ball.vx, vy: p.ball.vy } : null, handsUp: 0, onBall: true }, moves: ((t - 0.25) % 0.8) < 0.017 && t > 0.24 ? ['swipe'] : [] };
    });
    m.rules.fouls = false;
    T.play(9, () => ({}), (mm) => mm.poss.off !== p || mm.poss.state !== 'live');
    out[k] = { exploits: brain.off?.exploits || 0, reachesSeen: brain.off?.swipeT != null, lastState: brain.info.state };
    p.ctrl = keep; T.clearOpp();
  }
  out.checks = { exploitsFailedReach: out.sharp.exploits >= 1, sharpReadsItBetter: out.sharp.exploits >= out.dull.exploits };
  T.useProfile('baseline');
  return out;
});

// ---- 23 + 8 + 34: the AI handler against the AI defender, possession after possession from the same start (live
// from the first frame: whole games are mostly check-ups and shots in the air). The handler's numbers from its own play.
function possessions(offProf, defProf, n = 12) {
  const m = T.startMatch(() => ({}), { profile: 'baseline', rules: { fouls: false } });
  const h = m.hoop, p = window.player, o = T.opp;
  p.setProfile(typeof offProf === 'string' ? prof(offProf) : offProf); o.setProfile(typeof defProf === 'string' ? prof(defProf) : defProf);
  const keep = p.ctrl; hstatsReset(p);
  // (one brain each for the whole series, as in a game: what worked, and what the defender has seen, carries over)
  const offB = new AIBrain(); offB.isHumanStandIn = true; const defB = new AIBrain();
  const per = [];
  try {
    for (let k = 0; k < n; k++) {
      const lat = [-1.2, 0, 1.2][k % 3];
      T.resetAthlete(p, h.x + h.dir * 25, h.y + lat * 3, Math.atan2(-lat * 3, -h.dir * 25), true);
      T.resetAthlete(o, h.x + h.dir * 21, h.y + lat * 2.4, Math.atan2(lat * 3, h.dir * 25), false);
      conditionReset(p, { ready: 1 }); conditionReset(o, { ready: 1 });
      p.ctrl = offB; o.ctrl = defB; if (offB.off) { offB.off.t = 0; offB.off.intend = null; offB.off.mv = null; }
      p.reseed?.(41 + k); o.reseed?.(77 + k);
      m.poss.off = p; m.poss.state = 'live'; m.poss.t = 0;
      const last0 = p.sc?.log?.[p.sc.log.length - 1], mv0 = Object.values(p.hstats?.moves || {}).reduce((a, r) => a + r.n, 0), t0 = p.time;
      T.play(11, () => ({}), (mm) => mm.poss.state !== 'live' || mm.poss.off !== p || !p.ball && !p.move?.shot);
      T.play(0.9, () => ({}));                                   // (let the last move's window close)
      const moves = Object.values(p.hstats?.moves || {}).reduce((a, r) => a + r.n, 0) - mv0;
      const last = p.sc?.log?.[p.sc.log.length - 1], shot = !!last && last !== last0;    // (the log is capped: compare the newest entry)
      per.push({ secs: r2(p.time - t0), shot, moves, made: (shot && !!last.outcome?.made) || false });
    }
  } finally { p.ctrl = keep; }
  const S = hstatsSummary(p), log = p.hstats.log;
  let streak = 0, worst = 0, prev = null;
  for (const e of log) { if (e.move === prev && !e.ok) streak++; else streak = e.ok ? 0 : 1; prev = e.move; worst = Math.max(worst, streak); }
  const kinds = Object.keys(S.estimated.byMove), demanding = ['spin', 'behindBack', 'betweenLegs'];
  const nMoves = S.observed.moves, nDem = demanding.reduce((a, nm) => a + (S.estimated.byMove[nm]?.n || 0), 0);
  const out = { possessions: n, moves: nMoves, movesPerPoss: r2(nMoves / n), kinds: kinds.length, byMove: Object.fromEntries(kinds.map((nm) => [nm, S.estimated.byMove[nm].n])), demandingPct: nMoves ? r2((100 * nDem) / nMoves) : 0,
    worked: S.estimated.movesWorked, worstFailStreak: worst, shots: per.filter((x) => x.shot).length, made: per.filter((x) => x.made).length, longestPossS: Math.max(...per.map((x) => x.secs)), fumbles: S.observed.fumbles, stealsSuffered: S.observed.stealsSuffered, dribblesPerPoss: S.derived.dribblesPerPoss, overcommits: S.estimated.overcommitsInduced, sepFt: S.estimated.sepFt };
  T.clearOpp();
  return out;
}
HT.games = () => fast(() => {
  // (every random draw from one seeded stream, as T.aiGame does: the park's other life uses Math.random)
  const saved = Math.random; let sd = 424242;
  Math.random = () => { let t = (sd = (sd + 0x6d2b79f5) | 0); t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  // (and nobody new arrives at the park meanwhile - natural arrivals walk through the possessions)
  const E = G().embody, stepWas = E?.enc?.step; if (E?.enc) E.enc.step = () => [];
  try { return gamesBody(); } finally { Math.random = saved; if (E?.enc) E.enc.step = stepWas; }
});
function gamesBody() {
  const out = {};
  out.elite = possessions('elite-handler', 'def-lockdown');
  out.streetball = possessions(prof('persona-showman', { ballHandle: 85, prof_behindBack: 88, prof_betweenLegs: 88, prof_spin: 85, prof_crossover: 85, combo: 85, offIQ: 35 }), 'def-lockdown');
  out.general = possessions(prof('baseline', { ballHandle: 80, offIQ: 92, anticipation: 85, flair: -0.6, risk: -0.5 }), 'def-lockdown');
  out.novice = possessions('inexperienced', 'def-lockdown');
  // (8 + 34: what each one TRIES from the same look - a tight defender on the ball side - from its own choice weights)
  const tries = (pr) => {
    const p = window.player; p.setProfile(typeof pr === 'string' ? prof(pr) : pr); p.dr.hand = p.d.hand;
    const c = { shade: 1.0, slide: 1.5, giveV: 0, closing: 1, gap: 3.6, mySp: 9, reachK: 0.2, legs: 0, iq: p.d.off?.iq ?? 0.6, readK: p.d.off?.read ?? 0.6, expo: 0.2, armLen: 2.4, M: {}, m: null };
    const W = pickMove({ rng: () => 0.5 }, p, {}, c).weights, tot = W.reduce((a, x) => a + x.w, 0);
    return { top: W.map((x) => x.n).join(' '), demandingPct: r2((100 * W.filter((x) => ['spin', 'behindBack', 'betweenLegs'].includes(x.n)).reduce((a, x) => a + x.w, 0)) / tot) };
  };
  out.tries = { streetball: tries(prof('persona-showman', { ballHandle: 85, prof_behindBack: 88, prof_betweenLegs: 88, prof_spin: 85, prof_crossover: 85, combo: 85, offIQ: 35 })), general: tries(prof('baseline', { ballHandle: 80, offIQ: 92, anticipation: 85, flair: -0.6, risk: -0.5 })), elite: tries('elite-handler') };
  T.useProfile('baseline');
  const E = out.elite, Sb = out.streetball, Gn = out.general, N = out.novice;
  out.checks = {
    movesHappen: E.moves + Sb.moves + Gn.moves + N.moves >= 8,
    variety: new Set([E, Sb, Gn, N].flatMap((x) => Object.keys(x.byMove))).size >= 4,
    noEndlessRepeat: Math.max(E.worstFailStreak, Sb.worstFailStreak, Gn.worstFailStreak) <= 3,
    possessionsEnd: Math.max(E.longestPossS, Sb.longestPossS, Gn.longestPossS, N.longestPossS) < 11.5,
    streetballTriesFlashier: out.tries.streetball.demandingPct > out.tries.general.demandingPct,
    proMoreEfficientThanStreetball: E.made >= Sb.made,
    proMoreEfficientThanNovice: E.made > N.made,
  };
  T.useProfile('baseline');
  return out;
}

const pick = (r) => r.checks;
export const handlingParts = (TT) => {
  T = TT;
  return {
    hControl: () => ({ t1t21: pick(HT.control()) }),
    hHands: () => ({ t2t9t18: pick(HT.hands()) }),
    hSpeed: () => ({ t3t15: pick(HT.speed()) }),
    hDefender: () => ({ t4t5t6t10t11: pick(HT.defender()) }),
    hInput: () => ({ t12t17t26: pick(HT.input()) }),
    hReach: () => ({ t19: pick(HT.reach()) }),
    hGames: () => ({ t23t8: pick(HT.games()) }),
  };
};
