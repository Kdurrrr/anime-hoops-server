// The defense tests (docs/requests/02-defense.md section 35), as gate parts:
//   const { T } = await import('/src/devtest-def.js'); await T.regress('defK')   (and defAFK, defReach, ...)
// Real bodies, the real rig and contact, the real AI defender and the real K assist: what a test sees is
// what plays. Each check is a property the spec asks for; the numbers behind it are in the details.
import { AIBrain } from './ai/brain.js';
import { ScriptedController } from './control/scripted.js';
import { PROFILES, profileClone } from './athlete/profiles.js';
import { conditionSet, conditionReset } from './athlete/condition.js';
import { dstatsReset, dstatsSummary } from './defense/dstats.js';
import { assign, assignmentInput } from './defense/assignment.js';
import { fast } from './devtest-stamina.js';
import { makeAthlete } from './game/match.js';

const G = () => window.game;
const r2 = (x) => +(+x).toFixed(2);
const prof = (id, extra = {}) => { const p = profileClone(PROFILES.byId[id] || PROFILES.byId.baseline); Object.assign(p.attrs, extra); if (Object.keys(extra).length) p.id = id + '+'; return p; };
const ballSnap = (a) => (a.ball ? { x: a.ball.x, y: a.ball.y, z: a.ball.z, vx: a.ball.vx, vy: a.ball.vy } : null);
const face = (a, b) => Math.atan2(b.pos.y - a.pos.y, b.pos.x - a.pos.x);
// count world events of some kinds while fn runs
function watch(kinds, fn) {
  const w = G().world, push = w.events.push, seen = {};
  w.events.push = function (...e) { for (const x of e) if (kinds.includes(x.k)) { const key = x.k === 'touch' ? 'touch:' + x.kind : x.k === 'possession' ? 'poss:' + x.why : x.k; seen[key] = (seen[key] || 0) + 1; (seen._log ||= []).push(x); } return push.apply(this, e); };
  try { fn(); } finally { w.events.push = push; }
  return seen;
}

export const DT = {};
let T;   // (the devtest-def harness, handed in)

// the AI defending the player (the player is the ball handler, scripted through T.play)
function aiDefends(handler, defender, { D = 22, gap = 4.6, lat = 0.4 } = {}) {
  const m = T.startMatch(() => ({}), { profile: handler });
  const h = m.hoop, p = window.player, o = T.opp;
  o.setProfile(typeof defender === 'string' ? prof(defender) : defender);
  T.resetAthlete(p, h.x + h.dir * D, h.y, Math.atan2(0, -h.dir), true);
  T.resetAthlete(o, h.x + h.dir * (D - gap), h.y + lat, Math.atan2(0, h.dir), false);
  conditionReset(p, { ready: 1 }); conditionReset(o, { ready: 1 }); dstatsReset(o); dstatsReset(p);
  o.ctrl = new AIBrain();
  return { m, h, p, o };
}
// the player defending (K and WASD through window.__input); the opponent handles, scripted
function playerDefends(handlerProf, handlerFn, { D = 22, gap = 4.2 } = {}) {
  const m = T.startMatch(() => ({}), { profile: 'baseline' });
  const h = m.hoop, p = window.player, o = T.opp;
  o.setProfile(typeof handlerProf === 'string' ? prof(handlerProf) : handlerProf);
  T.resetAthlete(o, h.x + h.dir * D, h.y, Math.atan2(0, -h.dir), true);
  T.resetAthlete(p, h.x + h.dir * (D - gap), h.y + 0.3, Math.atan2(0, h.dir), false);
  m.poss.off = o; m.poss.state = 'live';
  conditionReset(p, { ready: 1 }); conditionReset(o, { ready: 1 }); dstatsReset(o); dstatsReset(p);
  p.ctrl.kLock = false; p.ctrl.kWas = false; p.ctrl.kAny = false; p.ctrl.kT = 0; p.ctrl.assist = null; p.ctrl.info.k.suppressed = 0;
  o.ctrl = new ScriptedController((t, a, w) => handlerFn?.(t, a, w) || {});
  return { m, h, p, o };
}
const shotsBy = (a) => a.sc?.log?.length || 0;

// ---- 1: an idle ball handler, AI defender: does it close in and go for an exposed ball?
DT.afk = (secs = 14) => fast(() => {
  const out = {};
  for (const [hp, dp] of [['inexperienced', 'def-ball-hawk'], ['inexperienced', 'baseline'], ['baseline', 'baseline'], ['elite-handler', 'def-lockdown'], ['elite-handler', 'def-ball-hawk']]) {
    const { p, o } = aiDefends(hp, dp);
    let minD = 99, dEnd = 0, lost = 0, had = true, exSum = 0, exN = 0;
    const seen = watch(['touch', 'possession', 'defMove', 'foul'], () => T.play(secs, () => { minD = Math.min(minD, Math.hypot(o.pos.x - p.pos.x, o.pos.y - p.pos.y)); if (o._crowd) { exSum += o._crowd.exposed; exN++; } if (!p.ball && had) lost++; had = !!p.ball; return {}; }));
    dEnd = Math.hypot(o.pos.x - p.pos.x, o.pos.y - p.pos.y);
    const S = dstatsSummary(o);
    const kinds = Object.fromEntries(Object.entries(seen).filter(([k]) => k.startsWith('touch:')).map(([k, v]) => [k.slice(6), v]));
    out[hp + ' vs ' + dp] = { kinds, exposed: r2(exN ? exSum / exN : 0), reaches: seen.defMove || 0, touches: Object.entries(seen).filter(([k]) => k.startsWith('touch:') && k !== 'touch:brush').reduce((a, [, v]) => a + v, 0), lost, steals: S.steals, minGap: r2(minD), gapEnd: r2(dEnd), crowd: r2(o._crowd?.k ?? 0), fouls: seen.foul || 0 };
    T.clearOpp();
  }
  const v = Object.values(out), I = out['inexperienced vs def-ball-hawk'], E = out['elite-handler vs def-lockdown'];
  out.checks = {
    everyDefenderClosesIn: v.every((x) => x.minGap < 3.6),
    reachesAtAnExposedBall: I.reaches >= 2 && out['inexperienced vs baseline'].reaches >= 1,
    eliteHandlerNoMoreVulnerable: E.lost <= I.lost && E.exposed <= I.exposed + 0.1,
    noFreeTurnovers: v.every((x) => x.lost <= x.touches + x.steals),
  };
  return out;
});

// ---- 2: a protected ball: the defender can't reach through the torso to take it
DT.protect = (secs = 12) => fast(() => {
  const out = {};
  for (const protect of [false, true]) {
    const { p, o } = aiDefends('baseline', 'def-ball-hawk', { gap: 3.2 });
    let lost = 0, had = true;
    const seen = watch(['touch', 'reachIn', 'armHit', 'defMove'], () => T.play(secs, () => { if (!p.ball && had) lost++; had = !!p.ball; return protect ? { protect: true, faceAt: face(p, o) + Math.PI } : {}; }));
    out[protect ? 'protected' : 'open'] = { reaches: seen.defMove || 0, strips: seen['touch:strip'] || 0, pokes: (seen['touch:poke'] || 0) + (seen['touch:bobble'] || 0), bodyContactReaches: (seen.reachIn || 0) + (seen.armHit || 0), lost };
    T.clearOpp();
  }
  out.checks = { protectionHelps: out.protected.lost + out.protected.pokes <= out.open.lost + out.open.pokes, neverThroughTheBody: out.protected.strips <= out.protected.bodyContactReaches || out.protected.strips === 0 };
  return out;
});

// ---- 3, 4, 5, 15, 18: the K key
// K held through a steal, a loose ball and a string of possession changes: never a shot, the assist
// stops the moment the ball is yours, release-and-press shoots again; K held against a capable handler:
// no steal spam; WASD while K is held: your feet decide
DT.kKey = () => fast(() => {
  const out = {};
  // 3: steal with K held (an idle, exposed dribbler; give it time) - then K stays down a second, then a fresh press
  {
    const { m, p, o } = playerDefends('inexperienced', () => ({}), { gap: 3.4 });
    const shots0 = shotsBy(p);
    let gotAt = null, assistOn = 0;
    T.play(16, (t) => { if (p.ctrl.info.k.assist) assistOn++; return { shootHeld: true, moves: t < 0.017 ? ['shot'] : [] }; }, () => { if (p.ball && gotAt == null) gotAt = true; return !!p.ball; });
    const stole = !!p.ball;
    if (!stole) { const b = o.ball; T.resetAthlete(o, o.pos.x, o.pos.y, o.facing, false); p.ball = { x: p.pos.x, y: p.pos.y, z: 3, vx: 0, vy: 0, vz: 0, spin: 0 }; p.dr.phase = 'hand'; m.poss.off = p; void b; }
    let shotWhileHeld = false, assistAfter = false;
    T.play(1.2, () => ({ shootHeld: true }), () => { if (p.move?.shot || shotsBy(p) > shots0) shotWhileHeld = true; if (p.ctrl.info.k.assist) assistAfter = true; return false; });
    // release, then a fresh press: that's a shot
    T.play(0.3, () => ({}));
    let shotAfterPress = false;
    T.play(2.5, (t) => (t < 0.1 ? { shootHeld: true, moves: t < 0.017 ? ['shot'] : [] } : {}), () => { if (p.move?.shot || shotsBy(p) > shots0) shotAfterPress = true; return shotAfterPress; });
    out.steal = { realSteal: stole, assistWasOn: assistOn > 30, shotWhileHeld, assistAfter, shotAfterPress, suppressedFrames: p.ctrl.info.k.suppressed };
    T.clearOpp();
  }
  // 4: a loose ball with K held: the assist goes and gets it, then no shot until released
  {
    const { m, p, o, h } = playerDefends('baseline', () => ({}), { gap: 6 });
    T.resetAthlete(o, h.x + h.dir * 30, h.y + 14, 0, false);
    const shots0 = shotsBy(p);
    G().freeBalls.length = 0;
    // the handler fumbles it a few feet away, then is gone (the ball is loose: nobody's)
    T.resetAthlete(o, p.pos.x + 3, p.pos.y + 2, Math.PI, true); m.poss.off = o; m.poss.state = 'live';
    { const b = o.ball; o.ball = null; o.onLoseBall(o, b, 'test fumble'); }
    T.resetAthlete(o, h.x + h.dir * 34, h.y + 18, 0, false);
    let got = false, shotWhileHeld = false;
    T.play(5, () => ({ shootHeld: true }), () => { if (p.ball) got = true; if (got && (p.move?.shot || shotsBy(p) > shots0)) shotWhileHeld = true; return false; });
    out.loose = { recovered: got && !!p.ball, state: m.poss.state, shotWhileHeld, history: m.poss.history.slice(-3).map((x) => x.to + ':' + x.why).join(' > ') };
    T.clearOpp();
  }
  // 5: rapid possession changes with K held the whole time
  {
    const { m, p, o } = playerDefends('baseline', () => ({}), { gap: 3 });
    const shots0 = shotsBy(p);
    let shots = 0, bad = 0, assistWithBall = 0;
    for (let k = 0; k < 8; k++) {
      const mine = k % 2 === 0;
      T.resetAthlete(mine ? p : o, (mine ? p : o).pos.x, (mine ? p : o).pos.y, (mine ? p : o).facing, true);
      T.resetAthlete(mine ? o : p, (mine ? o : p).pos.x, (mine ? o : p).pos.y, (mine ? o : p).facing, false);
      m.poss.off = mine ? p : o; m.poss.state = 'live';
      T.play(0.25, () => ({ shootHeld: true }), () => { if (p.ball && p.ctrl.info.k.assist) assistWithBall++; if (p.move?.shot) shots++; if (p.move && !p.move.shot && !p.move.dribble && p.ball) bad++; return false; });
    }
    out.rapid = { shots: shots + (shotsBy(p) - shots0), assistWithBall, defensiveMoveWithBall: bad };
    T.clearOpp();
  }
  // 15: K held for 20 s against a capable handler working side to side: how many reaches, how many steals
  {
    const { p, o, h } = playerDefends('elite-handler', (t, a) => { const ph = Math.floor(t / 1.2) % 4; return ph === 1 ? { dir: { x: 0, y: 1 }, walk: true } : ph === 3 ? { dir: { x: 0, y: -1 }, walk: true } : {}; }, { gap: 3.6 });
    let lost = 0, had = true;
    const seen = watch(['defMove', 'touch'], () => T.play(20, () => { if (!o.ball && had) lost++; had = !!o.ball; if (!o.ball) { const b = G().world.balls[0]; if (p.ball) { T.resetAthlete(p, p.pos.x, p.pos.y, p.facing, false); T.resetAthlete(o, o.pos.x, o.pos.y, o.facing, true); G().match.poss.off = o; G().match.poss.state = 'live'; } void b; } return { shootHeld: true }; }));
    out.spam = { reaches: seen.defMove || 0, perSec: r2((seen.defMove || 0) / 20), handlerLostIt: lost };
    void h;
    T.clearOpp();
  }
  // 18: WASD while K is held - the feet are yours
  {
    const { p, o } = playerDefends('baseline', () => ({}), { gap: 4.2 });
    T.play(0.6, () => ({ shootHeld: true }));
    const away = { x: 0, y: 1 };
    let along = 0, n = 0;
    T.play(1.2, () => ({ shootHeld: true, dir: away }), () => { along += p.vel.x * away.x + p.vel.y * away.y; n++; return false; });
    const facing = Math.abs(Math.atan2(Math.sin(p.bodyFacing - face(p, o)), Math.cos(p.bodyFacing - face(p, o))));
    out.manual = { avgSpeedYourWay: r2(along / Math.max(1, n)), facingOffHandler: r2(facing), assist: p.ctrl.info.k.assist, manualFlag: !!p.ctrl.info.k.manual };
    T.clearOpp();
  }
  out.checks = {
    noShotAfterSteal: !out.steal.shotWhileHeld && !out.steal.assistAfter,
    pressAgainShoots: out.steal.shotAfterPress,
    looseBallGotWithK: out.loose.recovered && !out.loose.shotWhileHeld,
    rapidChangesClean: out.rapid.shots === 0 && out.rapid.assistWithBall === 0 && out.rapid.defensiveMoveWithBall === 0,
    noStealSpam: out.spam.perSec <= 1.2,
    holdingKIsNotAGuarantee: out.spam.handlerLostIt <= 6,
    manualWins: out.manual.avgSpeedYourWay > 5 && out.manual.manualFlag,
    assistKeepsFacing: out.manual.facingOffHandler < 0.8,
  };
  return out;
});

// ---- 6, 7, 17: reach against a shot. The defender jumps on time (scripted) or just stands with a hand up.
function contest({ shooter = 'baseline', defender = 'baseline', D = 15, defAt = 2.6, jumpAt = 0.12, handsUp = 1, seed = 1, noDef = false, tech = 'shot' } = {}) {
  const m = T.startMatch(() => ({}), { profile: typeof shooter === 'string' ? shooter : 'baseline' });
  const h = m.hoop, p = window.player, o = T.opp;
  if (typeof shooter !== 'string') p.setProfile(shooter);
  o.setProfile(typeof defender === 'string' ? prof(defender) : defender);
  const P = { x: h.x + h.dir * D, y: h.y };
  T.resetAthlete(p, P.x, P.y, Math.atan2(0, -h.dir), true);
  if (noDef) T.resetAthlete(o, P.x + h.dir * 40, P.y + 20, 0, false); else T.resetAthlete(o, P.x - h.dir * defAt, P.y, Math.atan2(0, h.dir), false);
  conditionReset(p, { ready: 1 }); conditionReset(o, { ready: 1 });
  p.sc.seed = seed;
  o.ctrl = new ScriptedController((t, a) => {
    const sb = G().world.balls.find((fb) => fb.shot && !fb.shot.judged);
    return { faceAt: face(a, p), def: { handler: { x: p.pos.x, y: p.pos.y }, ball: ballSnap(p), handsUp: handsUp || (!a.grounded ? 1 : 0), onBall: true, shooterThreat: 0.8, block: !a.grounded ? (sb ? { x: sb.x, y: sb.y, z: sb.z } : ballSnap(p)) : null }, moves: jumpAt != null && Math.abs(t - (0.5 + jumpAt)) < 0.009 ? ['jump'] : [] };
  });
  const last0 = p.sc.log[p.sc.log.length - 1];
  const seen = watch(['touch'], () => T.play(3.4, (t) => (t >= 0.5 && t < 0.58 ? { moves: t < 0.517 ? ['shot'] : [], shootHeld: true } : {}), () => { const l = p.sc.log[p.sc.log.length - 1]; return l !== last0 && l?.outcome; }));
  const rec = p.sc.log[p.sc.log.length - 1];
  const reach = (o.d.shoulderZ + o.d.armLen + (o.d.shrug ?? 0.35)), rise = Math.pow(o.d.jumpVel, 2) / 64;
  // a block is contact with the shot in flight (contact/hands.js marks it); a hand on the ball still in the
  // shooter's hands (an early jump at the gather) is a strip attempt, counted apart
  const L = seen._log || [], blocked = L.some((x) => x.k === 'touch' && x.kind !== 'brush' && x.b?.shot), gather = L.some((x) => x.k === 'touch' && x.kind !== 'brush' && !x.b?.shot);
  return { blocked, gather, made: !!rec?.outcome?.made, relZ: rec?.relZ ?? null, cov: rec?.coverage?.score ?? 0, defMaxReach: r2(reach + rise), defStand: r2(reach), tech: rec?.tech };
}
DT.reach = () => fast(() => {
  const out = {};
  const tallShooter = prof('baseline', { heightIn: 85, weightLb: 250, wingspanIn: 89 }), shortShooter = prof('baseline', { heightIn: 72, weightLb: 180 });
  const shortDef = prof('baseline', { heightIn: 66, weightLb: 160, wingspanIn: 67, block: 90, vertical: 45 }), tallDef = prof('baseline', { heightIn: 86, weightLb: 255, wingspanIn: 92, block: 75 });
  // each defender gets its best jump timing (the attainable window, not one script's luck)
  const runs = (o, n = 4) => {
    let best = null;
    for (const jumpAt of o.jumpAt === null ? [null] : [0.02, 0.12, 0.22, 0.32]) {
      const R = []; for (let s = 1; s <= n; s++) R.push(contest({ ...o, jumpAt, seed: s }));
      const r = { jumpAt, blocks: R.filter((x) => x.blocked).length, gatherTouches: R.filter((x) => x.gather).length, made: R.filter((x) => x.made).length, relZ: R.find((x) => x.relZ != null)?.relZ ?? null, defMaxReach: R[0].defMaxReach, cov: r2(R.reduce((a, x) => a + x.cov, 0) / R.length) };
      if (!best || r.blocks > best.blocks) best = r;
    }
    T.clearOpp(); return best;
  };
  // 6: a short defender, perfectly timed, against a 7-footer's jumper - and against a guard's
  out.shortVsTall = runs({ shooter: tallShooter, defender: shortDef, D: 15, defAt: 2.4 });
  out.shortVsShort = runs({ shooter: shortShooter, defender: shortDef, D: 15, defAt: 2.4 });
  // 7: a tall defender against a short shooter (timed, close)
  out.tallVsShort = runs({ shooter: shortShooter, defender: tallDef, D: 15, defAt: 2.4 });
  // 17: a grounded hand up (no jump) against an open look, same shooter, same seeds
  out.handUp = runs({ shooter: 'baseline', defender: 'baseline', D: 17, defAt: 3, jumpAt: null, handsUp: 1 }, 10);
  out.open = runs({ shooter: 'baseline', defender: 'baseline', D: 17, noDef: true, jumpAt: null }, 10);
  out.checks = {
    // (realism-04 fix: a 7-footer's SET shot releases at ~9.2 ft - below a 5'6" defender's best jump reach, 9.6 ft - so the
    // old 'release above his reach' half only ever passed when no shot was recorded at all. What matters: he never blocks
    // it at any timing, and gets less of it than a tall defender gets of a short shooter)
    shortCantReachTall: out.shortVsTall.blocks === 0 && out.shortVsTall.cov < out.tallVsShort.cov,
    timingStillWorksWhenReachable: out.shortVsShort.blocks > 0 || out.shortVsShort.cov > out.shortVsTall.cov,
    tallHasTheAdvantage: out.tallVsShort.cov > out.shortVsTall.cov && out.tallVsShort.defMaxReach > out.shortVsShort.defMaxReach,
    tallDoesntBlockEverything: out.tallVsShort.blocks < 6,
    contestWithoutBlock: out.handUp.blocks === 0 && out.handUp.cov > 0.15 && out.handUp.made <= out.open.made,
  };
  return out;
});

// ---- 8: long arms vs short arms, the same body and skill: which exposed dribbles can each one touch?
// A handler dribbles in place; a scripted defender stands at a fixed distance and swipes at it every 1.3 s.
DT.wingspan = () => fast(() => {
  const out = {};
  for (const [name, span] of [['long', 88], ['short', 74]]) {
    let touched = 0, reaches = 0;
    for (const dist of [2.3, 2.7, 3.1]) {
      const m = T.startMatch(() => ({}), { profile: 'baseline' });
      const h = m.hoop, p = window.player, o = T.opp;
      o.setProfile(prof('baseline', { wingspanIn: span }));
      T.resetAthlete(p, h.x + h.dir * 22, h.y, Math.atan2(0, -h.dir), true);
      T.resetAthlete(o, h.x + h.dir * (22 - dist), h.y + 0.5, Math.atan2(0, h.dir), false);
      o.ctrl = new ScriptedController((t, a) => ({ faceAt: face(a, p), def: { handler: { x: p.pos.x, y: p.pos.y }, ball: ballSnap(p), handsUp: 0, onBall: true }, moves: (t % 1.3) < 0.017 && t > 0.3 ? ['swipe'] : [] }));
      const seen = watch(['touch', 'defMove'], () => T.play(8, () => ({})));
      touched += Object.entries(seen).filter(([k]) => k.startsWith('touch:') && k !== 'touch:brush').reduce((a, [, v]) => a + v, 0); reaches += seen.defMove || 0;
      T.clearOpp();
    }
    out[name] = { reaches, touches: touched, wingspanIn: span };
  }
  out.checks = { longArmsReachMore: out.long.touches > out.short.touches };
  return out;
});

// ---- 9, 10, 13, 12: who keeps a driver in front. A scripted driver attacks from 24 ft with a crossover;
// the AI defends. Repeated, measured by dstats (beaten, recovered, gambles, fouls, positioned).
function drives(defProf, { reps = 6, driver = 'baseline', tired = null } = {}) {
  const tot = { beaten: 0, recovered: 0, gambles: 0, reaches: 0, fouls: 0, posGood: 0, posN: 0, scores: 0, sepAt1s: 0, behindT: 0, rimAt2: 0 };
  for (let k = 0; k < reps; k++) {
    const { m, h, p, o } = aiDefends(driver, defProf, { D: 24, gap: 4.2, lat: k % 2 ? 0.8 : -0.8 });
    if (tired) conditionSet(o, tired);
    p.reseed(31 + k);
    const side = k % 2 ? 1 : -1;
    let sep = 0, behind = 0, rimAt2 = null;
    T.play(3.2, (t) => {
      { const ux = h.x - p.pos.x, uy = h.y - p.pos.y, L = Math.hypot(ux, uy) || 1, ahead = ((o.pos.x - p.pos.x) * ux + (o.pos.y - p.pos.y) * uy) / L; if (t > 0.9 && ahead < 0.3) behind += 1 / 60; if (rimAt2 == null && t >= 2.0) rimAt2 = L; }
      const toR = { x: (h.x - p.pos.x), y: (h.y - p.pos.y) }, L = Math.hypot(toR.x, toR.y) || 1, u = { x: toR.x / L, y: toR.y / L };
      if (t < 0.5) return {};
      if (t < 0.9) return { dir: { x: u.x * 0.3 - u.y * side, y: u.y * 0.3 + u.x * side }, sprint: false };
      if (t < 1.0) return { arrows: [side > 0 ? 'ArrowLeft' : 'ArrowRight'], dir: { x: u.x * 0.6 + u.y * side, y: u.y * 0.6 - u.x * side } };
      if (t > 1.9 && t < 1.92) sep = Math.hypot(o.pos.x - p.pos.x, o.pos.y - p.pos.y);
      return { dir: u, sprint: true };
    }, (mm) => mm.poss.state !== 'live');
    const S = o.dstats, E = S.est;
    tot.behindT += behind; tot.rimAt2 += rimAt2 ?? 0;
    tot.beaten += E.beaten; tot.recovered += E.recovered; tot.gambles += E.gambles; tot.reaches += S.stealAttempts; tot.fouls += S.fouls; tot.posGood += E.posGood; tot.posN += E.posSamples; tot.sepAt1s += sep;
    if (m.score.human > 0) tot.scores++;
    T.clearOpp();
  }
  return { behindSecs: r2(tot.behindT), driverFromRimAt2s: r2(tot.rimAt2 / reps), beaten: tot.beaten, recovered: tot.recovered, gambles: tot.gambles, reaches: tot.reaches, fouls: tot.fouls, positionedPct: tot.posN ? r2(100 * tot.posGood / tot.posN) : null, avgSep: r2(tot.sepAt1s / reps) };
}
DT.matchups = () => fast(() => {
  const out = {};
  // 9: the same body, elite vs poor technique and IQ
  const body = { heightIn: 77, weightLb: 205, speed: 62, lateral: 62, accel: 62 };
  out.elite = drives(prof('baseline', { ...body, onBallD: 90, perimeterD: 90, defIQ: 90, anticipation: 88, discipline: 85, defFootwork: 90, steal: 80 }));
  out.poor = drives(prof('baseline', { ...body, onBallD: 25, perimeterD: 25, defIQ: 25, anticipation: 25, discipline: 25, defFootwork: 25, steal: 30 }));
  // 10: the same abilities, aggressive vs disciplined tendencies
  out.aggressive = drives(prof('baseline', { gamble: 1, discipline: 25, defPressure: 0.8 }));
  out.disciplined = drives(prof('baseline', { gamble: -1, discipline: 90, defPressure: -0.3 }));
  out.checks = {
    eliteStaysInFront: out.elite.behindSecs <= out.poor.behindSecs && out.elite.driverFromRimAt2s >= out.poor.driverFromRimAt2s - 0.5,
    eliteFoulsLess: out.elite.fouls <= out.poor.fouls,
    aggressiveReachesMore: out.aggressive.reaches >= out.disciplined.reaches,
    disciplinedGetsBeatenNoMore: out.disciplined.behindSecs <= out.aggressive.behindSecs + 0.5 && out.disciplined.fouls <= out.aggressive.fouls,
  };
  return out;
});
DT.bodies = () => fast(() => {
  const out = {};
  // 13: a fast guard driving on a slow 7-footer vs on a quick guard
  out.centerOnGuard = drives(prof('baseline', { heightIn: 85, weightLb: 255, wingspanIn: 90, speed: 38, lateral: 35, accel: 38, agility: 35, interiorD: 85, block: 80 }), { driver: 'def-quick-small' });
  out.guardOnGuard = drives(prof('baseline', { heightIn: 74, weightLb: 185, speed: 78, lateral: 80, accel: 78, agility: 78, onBallD: 75 }), { driver: 'def-quick-small' });
  // 12: the same defender fresh and exhausted
  // 12: a straight lateral race (no fake): the handler sprints along the arc, the defender slides with him
  const mirror = (tired) => {
    const { h, p, o } = aiDefends('baseline', 'baseline', { D: 23, gap: 4 });
    if (tired) conditionSet(o, tired);
    let lagSum = 0, n = 0;
    T.play(2.6, (t) => { const ux = h.x - p.pos.x, uy = h.y - p.pos.y, L = Math.hypot(ux, uy) || 1; if (t > 0.6) { lagSum += Math.abs(((o.pos.x - p.pos.x) * -uy + (o.pos.y - p.pos.y) * ux) / L); n++; } return t > 0.4 ? { dir: { x: 0, y: 1 }, sprint: true } : {}; });
    T.clearOpp();
    return { avgLateralLag: r2(lagSum / Math.max(1, n)) };
  };
  out.fresh = mirror(null);
  out.exhausted = mirror({ imm: 0.05, legs: 0.8, exh: 0.6, breath: 0.9, hr: 0.92, mental: 0.5 });
  // what exhaustion does to the defender's body (the same modifiers every system reads)
  const b = window.player; conditionReset(b, { ready: 1 }); const f = { slide: b.d.slideMul, stance: b.d.def.stanceDrop, jump: b.d.jumpVel, lag: b.d.def.lag };
  conditionSet(b, { imm: 0.05, legs: 0.8, exh: 0.6, breath: 0.9, hr: 0.92, mental: 0.5 });
  out.exhaustedBody = { slide: r2(b.d.slideMul / f.slide), stance: r2(b.d.def.stanceDrop / f.stance), jump: r2(b.d.jumpVel / f.jump), lag: r2(b.d.def.lag / f.lag), look: b.cond.look.stage };
  conditionReset(b, { ready: 1 });
  out.checks = {
    centerCantMatchTheGuard: out.centerOnGuard.behindSecs >= out.guardOnGuard.behindSecs,
    exhaustedDefendsWorse: out.exhausted.avgLateralLag > out.fresh.avgLateralLag,
    exhaustedBodyShowsIt: out.exhaustedBody.slide < 0.95 && out.exhaustedBody.stance < 0.85 && out.exhaustedBody.jump < 0.95 && out.exhaustedBody.lag > 1.03,
  };
  return out;
});

// ---- 16: a forced gamble: a reach at nothing while the handler goes - the defender pays for it
DT.gamble = () => fast(() => {
  const out = {};
  for (const reach of [false, true]) {
    const m = T.startMatch(() => ({}), { profile: 'baseline' });
    const h = m.hoop, p = window.player, o = T.opp;
    T.resetAthlete(p, h.x + h.dir * 22, h.y, Math.atan2(0, -h.dir), true);
    T.resetAthlete(o, h.x + h.dir * 18.5, h.y + 0.4, Math.atan2(0, h.dir), false);
    const ai = new AIBrain();
    o.ctrl = new ScriptedController((t, a, w) => { const x = ai.read(a, w, 1 / 60); return reach && t > 0.45 && t < 0.47 ? { ...x, moves: ['swipe'] } : x; });
    let stumble = 0;
    T.play(1.8, (t) => { stumble = Math.max(stumble, o.bal.stumble + o.bal.wobble); const u = { x: h.x - p.pos.x, y: h.y - p.pos.y }, L = Math.hypot(u.x, u.y) || 1; return t > 0.5 ? { dir: { x: u.x / L * 0.8 + 0.6, y: u.y / L * 0.8 }, sprint: true } : {}; });
    const ux = h.x - p.pos.x, uy = h.y - p.pos.y, L = Math.hypot(ux, uy) || 1, ahead = ((o.pos.x - p.pos.x) * ux + (o.pos.y - p.pos.y) * uy) / L;
    out[reach ? 'gambled' : 'stayed'] = { defenderAheadFt: r2(ahead), maxInstability: r2(stumble), sep: r2(Math.hypot(o.pos.x - p.pos.x, o.pos.y - p.pos.y)) };
    T.clearOpp();
  }
  out.checks = { gamblePays: out.gambled.maxInstability > out.stayed.maxInstability && out.gambled.defenderAheadFt <= out.stayed.defenderAheadFt + 0.3 };
  return out;
});

// ---- 19: whole AI-vs-AI games: the defensive numbers that come out of real play
DT.games = (secs = 70, seeds = [3]) => fast(() => {
  const out = { games: [] };
  for (const sd of seeds) {
    const A = T.aiGame; A.start('baseline', 'baseline', { to: 15 });
    const p = window.player, o = A.m.opponent; dstatsReset(p); dstatsReset(o); p.reseed(sd); o.reseed(sd + 1);
    A.run(secs);
    const a = dstatsSummary(p), b = dstatsSummary(o), r = A.report();
    out.games.push({ t: r.t, score: r.score, possessions: r.possessions, fouls: r.fouls, you: a, ai: b });
    A.stop();
  }
  const g = out.games[0], sum = (k) => (g.you[k] || 0) + (g.ai[k] || 0);
  out.totals = { possessions: g.possessions, steals: sum('steals'), reaches: sum('stealAttempts'), blocks: sum('blocks'), blockAttempts: sum('blockAttempts'), deflections: sum('deflections'), contests: sum('contests'), fouls: sum('fouls') };
  out.checks = {
    gameFlows: g.possessions >= 6,
    defendersDoThings: out.totals.reaches + out.totals.contests + out.totals.blockAttempts >= 4,
    stealsArentFree: out.totals.steals <= Math.max(2, out.totals.reaches),
    statsAddUp: out.totals.blocks <= out.totals.blockAttempts + out.totals.contests + 1,
  };
  return out;
});

// ---- 20: responsibilities with more than two players: a paint protector stays home while the ball is out
// on the perimeter, a man defender stays with his man, and the protector steps up only when a drive comes
DT.team = () => fast(() => {
  const out = {};
  T.clearOpp(); T.useProfile('baseline');
  const w = G().world, h = G().hoops.find((x) => x.dir) || G().hoops[0];
  const mk = (name, x, y, profile) => makeAthlete(w, { name, x, y, seed: name.length * 7, profile: prof(profile), hoops: G().hoops, env: { people: G().people, crowd: G().crowd, athletes: w.athletes, world: w }, surfaceAt: window.player.surfaceAt, fx: G().hookAthleteFx, ctrl: new ScriptedController(() => ({})) });
  T.reset(h.x + h.dir * 26, h.y, Math.atan2(0, -h.dir), true);
  const handler = window.player;
  const shooter = mk('Shooter', h.x + h.dir * 4, h.y + 21, 'baseline');
  const guard = mk('Guard', h.x + h.dir * 21, h.y + 0.5, 'baseline');
  const big = mk('Big', h.x + h.dir * 6, h.y + 1, 'def-rim-protector');
  const wing = mk('Wing', h.x + h.dir * 6, h.y + 15, 'baseline');
  assign(guard, { kind: 'ball' }); assign(big, { kind: 'paint' }); assign(wing, { kind: 'shooter', man: shooter });
  for (const d of [guard, big, wing]) d.ctrl = new ScriptedController((t, a) => assignmentInput(a, a.defAssign, { hoop: h, handler }));
  const rimD = (a) => Math.hypot(a.pos.x - h.x, a.pos.y - h.y);
  // 4 s with the ball on the perimeter (the handler dribbles in place), then a 2.5 s drive to the rim
  let bigMaxFromRimPerimeter = 0, wingToShooterMax = 0;
  T.run(4, () => ({}), () => { bigMaxFromRimPerimeter = Math.max(bigMaxFromRimPerimeter, rimD(big)); wingToShooterMax = Math.max(wingToShooterMax, Math.hypot(wing.pos.x - shooter.pos.x, wing.pos.y - shooter.pos.y)); });
  const before = { big: r2(rimD(big)), guardGap: r2(Math.hypot(guard.pos.x - handler.pos.x, guard.pos.y - handler.pos.y)) };
  let bigClosest = 99;
  T.run(2.2, () => { const u = { x: h.x - handler.pos.x, y: h.y - handler.pos.y }, L = Math.hypot(u.x, u.y) || 1; return { dir: { x: u.x / L, y: u.y / L }, sprint: true }; }, () => { bigClosest = Math.min(bigClosest, Math.hypot(big.pos.x - handler.pos.x, big.pos.y - handler.pos.y)); });
  out.perimeter = { bigFromRimMax: r2(bigMaxFromRimPerimeter), wingFromShooterMax: r2(wingToShooterMax), ...before };
  out.drive = { bigClosestToDriver: r2(bigClosest), bigWhy: big.ctrl ? assignmentInput(big, big.defAssign, { hoop: h, handler }).why : '' };
  for (const a of [shooter, guard, big, wing]) w.remove(a);
  T.clearOpp();
  out.checks = { protectorStaysHome: out.perimeter.bigFromRimMax < 8, shooterNotLeftAlone: out.perimeter.wingFromShooterMax < 7, protectorStepsUpOnTheDrive: out.drive.bigClosestToDriver < 4.5, notEveryoneChasesTheBall: out.perimeter.bigFromRimMax < 8 && out.perimeter.wingFromShooterMax < 7 };
  return out;
});

const pick = (r) => r.checks;
export const defenseParts = (TT) => {
  T = TT;
  return {
    defAFK: () => ({ t1: pick(DT.afk()), t2: pick(DT.protect()) }),
    defK: () => ({ k: pick(DT.kKey()) }),
    defReach: () => ({ reach: pick(DT.reach()), t8: pick(DT.wingspan()) }),
    defMatchups: () => ({ t9t10: pick(DT.matchups()), t16: pick(DT.gamble()) }),
    defBodies: () => ({ t12t13: pick(DT.bodies()) }),
    defGames: () => ({ t19: pick(DT.games()) }),
    defTeam: () => ({ t20: pick(DT.team()) }),
  };
};
