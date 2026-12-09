// The scoring tests (docs/requests/03-scoring.md section 49), as gate parts:
//   const { T } = await import('/src/devtest-def.js'); await T.regress('scoreRange')   (and scoreLine, scoreDunkKeys, ...)
// Shots are real releases through the shot controller and ball physics (T.shotSim: the same path a game
// shot takes, stepped at 1/120 s); dunks with WASD go through the real frame loop and the human controller.
import { SHOTS } from './devtest.js';
import { PROFILES, profileClone } from './athlete/profiles.js';
import { conditionSet, conditionReset } from './athlete/condition.js';
import { CAL } from './shoot/calibration.js';
import { sstatsReset, sstatsSummary } from './shoot/sstats.js';
import { fast } from './devtest-stamina.js';

const H0 = { x: 71.25, y: 91 };                    // (the test hoop, as in devtest.js)
const r2 = (x) => +(+x).toFixed(2);
const prof = (id, extra = {}) => { const p = profileClone(PROFILES.byId[id] || PROFILES.byId.baseline); Object.assign(p.attrs, extra); return p; };
let T;
export const ST3 = {};

// a set shot from (D, angle) after a settle; `run` adds a run-in toward the rim before the shot
function setShot(D, deg = 0, o = {}) {
  const a = (deg * Math.PI) / 180, pos = o.pos || { x: H0.x + D * Math.cos(a), y: H0.y + D * Math.sin(a) };
  const face = Math.atan2(H0.y - pos.y, H0.x - pos.x), u = { x: Math.cos(face), y: Math.sin(face) };
  return { pos, facing: face, script: (t) => (o.run ? (t < o.run ? { dir: u, speed: o.speed ?? 9 } : { dir: u, speed: o.speed ?? 9, press: t >= o.run }) : { press: t >= (o.at ?? 0.6) }) };
}
function shoot(profile, name, seed) {
  const p = window.player;
  p.setProfile(typeof profile === 'string' ? prof(profile) : profile);
  conditionReset(p);                    // (every shooter starts fresh: an earlier test can leave the player tired)
  const r = T.shotSim(name, { seed, maxT: 5 });
  const rec = p.sc.log[p.sc.log.length - 1];
  return { made: !!r?.made || !!rec?.outcome?.made, rec, kind: rec?.outcome?.kind || r?.kind };
}

// ---- 1 + 10: range. An untrained shooter, the baseline pro and an elite long-range shooter from 15 to 38 ft
ST3.range = (n = 5) => {
  const out = {};
  const who = { untrained: prof('cond-untrained', { shotMid: 30, shotThree: 25, shotDeep: 15, strength: 35, shotConsistency: 30 }), baseline: prof('baseline'), elite: prof('shooter-specialist', { shotDeep: 92, shotThree: 94, shotConsistency: 92 }) };
  for (const D of [15, 23, 30, 38]) { SHOTS['__rng' + D] = setShot(D, 15); }
  for (const [k, pr] of Object.entries(who)) {
    out[k] = {};
    for (const D of [15, 23, 30, 38]) {
      let made = 0, short = 0, modes = {}, need = 0, vmax = 0;
      for (let s = 1; s <= n; s++) {
        const r = shoot(pr, '__rng' + D, s);
        if (r.made) made++;
        if (r.kind && /short|air/.test(r.kind)) short++;
        const pw = r.rec?.power || {}; modes[pw.mode || '?'] = (modes[pw.mode || '?'] || 0) + 1; need = pw.need ?? need; vmax = pw.vmax ?? vmax;
      }
      out[k][D] = { made, of: n, short, modes, needFtS: need, vmax };
    }
  }
  for (const D of [15, 23, 30, 38]) delete SHOTS['__rng' + D];
  T.useProfile('baseline');
  const U = out.untrained, B = out.baseline, E = out.elite;
  out.checks = {
    untrainedStrugglesFromThree: (U[23].modes.heave || 0) + (U[23].modes.short || 0) + (U[23].modes.flattened || 0) > 0 && U[23].made <= B[23].made,
    baselineNormalFromThree: (B[23].modes.normal || 0) === n,
    eliteComfortableDeep: E[30].made >= B[30].made && (E[30].modes.normal || 0) >= (B[30].modes.normal || 0),
    nobodyGetsFreeForce: [U, B, E].every((x) => x[38].made <= Math.ceil(n / 2)),
    closeShotsStillGoIn: U[15].made + B[15].made + E[15].made >= Math.ceil(1.2 * n),
  };
  return out;
};

// ---- 11: two or three: from the takeoff, a foot on the line is a two, drifting in after takeoff stays a three
ST3.line = () => {
  const out = {}, r = CAL.three.r, ang = 20;
  const at = (d) => ({ x: H0.x + d * Math.cos((ang * Math.PI) / 180), y: H0.y + d * Math.sin((ang * Math.PI) / 180) });
  SHOTS.__behind = setShot(0, 0, { pos: at(r + 1.6) });
  SHOTS.__onLine = setShot(0, 0, { pos: at(r + 0.05) });
  SHOTS.__inside = setShot(0, 0, { pos: at(r - 1.5) });
  SHOTS.__drift = setShot(0, 0, { pos: at(r + 6), run: 0.45, speed: 7 });
  for (const k of ['__behind', '__onLine', '__inside', '__drift']) {
    const s = shoot('baseline', k, 3), rec = s.rec;
    const land = window.player.pos, landD = Math.hypot(land.x - H0.x, land.y - H0.y);
    out[k.slice(2)] = { pts: rec?.pts ?? null, takeoffD: rec?.fromXY ? r2(Math.hypot(rec.fromXY.x - H0.x, rec.fromXY.y - H0.y)) : null, landedD: r2(landD) };
    delete SHOTS[k];
  }
  out.checks = { behindIsThree: out.behind.pts === 3, onTheLineIsTwo: out.onLine.pts === 2, insideIsTwo: out.inside.pts === 2, driftKeepsTheThree: out.drift.takeoffD > r && out.drift.landedD < r ? out.drift.pts === 3 : null };
  return out;
};

// ---- 7 (+ 8): WASD shapes the dunk, through the real controller. Run at the rim holding A (left), Space, K
// in the air, then one fresh WASD press; held approach keys never count.
function wasdDunk(profile, after, seed = 5) {
  const p = window.player;
  T.clearOpp(); T.useProfile(typeof profile === 'string' ? profile : 'baseline');
  if (typeof profile !== 'string') p.setProfile(profile);
  const start = { x: H0.x + 34, y: H0.y };
  T.reset(start.x, start.y, Math.PI, true); p.reseed(seed); p.sc.dunkLog = [];
  for (const hp of window.game.hoops) hp.reset?.();
  let jumped = false, airT = null, kDone = false, tech = null;
  T.run(4.5, (t) => {
    const D = Math.hypot(p.pos.x - H0.x, p.pos.y - H0.y);
    let dir = { x: -1, y: 0 }; const moves = [];
    if (!jumped && D < 12.5 && p.grounded) { jumped = true; moves.push('jump'); }
    if (jumped && !p.grounded && airT == null) airT = t;
    let shootHeld = false;
    if (airT != null && !kDone) { moves.push('shot'); shootHeld = true; kDone = true; }
    if (airT != null && t - airT > 0.05 && t - airT < 0.2 && after) dir = after(t - airT);
    if (p.move?.plan?.tech && !tech) tech = p.move.plan.tech;
    return { dir, sprint: true, moves, shootHeld };
  });
  const last = p.sc.dunkLog[p.sc.dunkLog.length - 1];
  return { tech: tech || last?.tech || null, made: last?.made ?? null };
}
ST3.dunkKeys = () => fast(() => {
  const out = {};
  const pr = prof('dunk-contest');
  out.none = wasdDunk(pr, null);
  out.holdApproach = wasdDunk(pr, () => ({ x: -1, y: 0 }));                 // (still holding A: not a gesture)
  out.back = wasdDunk(pr, () => ({ x: 1, y: 0 }));                          // A let go, D pressed: back
  out.up = wasdDunk(pr, () => ({ x: -1, y: -1 }));                          // W added: a side
  out.down = wasdDunk(pr, () => ({ x: -1, y: 1 }));                         // S added: the other side
  // 4: a big with a poor vertical can still get a basic dunk; the advanced families aren't his
  out.bigBack = wasdDunk(prof('baseline', { heightIn: 85, weightLb: 255, wingspanIn: 90, vertical: 30, explosiveness: 35, dunk: 45, dunkWindmill: 20, dunkTomahawk: 30 }), () => ({ x: 1, y: 0 }));
  T.clearOpp(); T.useProfile('baseline');
  const fam = (t) => (t ? (/tomahawk|cockBack|backscratch/.test(t) ? 'back' : /windmill|switch|between|behind|cradle|liberty|sideArm/.test(t) ? 'side' : 'plain') : null);
  out.families = Object.fromEntries(Object.entries(out).filter(([k]) => k !== 'families').map(([k, v]) => [k, fam(v.tech)]));
  out.checks = {
    approachKeyIsNotAGesture: out.holdApproach.tech === out.none.tech,
    backGivesABackFamily: out.families.back === 'back',
    sidesGiveSideFamilies: out.families.up === 'side' && out.families.down === 'side',
    familiesDiffer: new Set([out.families.back, out.families.up, out.families.none]).size >= 2,
  };
  return out;
});

// ---- 9: a capable dunker, exhausted: the jump that's left decides which dunks still exist
ST3.tiredDunk = () => {
  const out = {}, p = window.player;
  for (const [k, tired] of [['fresh', null], ['exhausted', { imm: 0.02, legs: 0.95, exh: 0.7, breath: 0.95, hr: 0.95 }]]) {
    T.useProfile('barely-dunks');
    for (const hp of window.game.hoops) hp.reset?.();
    p.__ts = 0;
    const r = T.shotSim('dkRun', { seed: 2, maxT: 7, each: (pp) => { if (tired && !pp.__ts) { conditionSet(pp, tired); pp.__ts = 1; } } });
    p.__ts = 0;
    const rec = p.sc.log[p.sc.log.length - 1];
    out[k] = { tech: rec?.dunk?.tech ?? rec?.tech ?? null, family: rec?.dunk ? 'dunk' : rec?.cat || null, made: rec?.outcome?.made ?? null, jumpPct: r2(p.cond?.perf?.jumpK ?? 1), maxJumpFt: r2(Math.pow(p.d.jumpVel, 2) / 64) };
    conditionReset(p, { ready: 1 });
  }
  T.useProfile('baseline');
  out.checks = { freshCanDunk: out.fresh.family === 'dunk', exhaustedLosesIt: out.exhausted.family !== 'dunk' || out.exhausted.made === false };
  return out;
};

// ---- 23: the same seed gives the same shot; the frame length doesn't change the shot
ST3.repro = () => {
  const out = {};
  SHOTS.__rep = setShot(22, 10);
  const a = shoot('baseline', '__rep', 7).rec, b = shoot('baseline', '__rep', 7).rec, c = shoot('baseline', '__rep', 8).rec;
  delete SHOTS.__rep;
  out.sameSeed = { e1: a?.e, e2: b?.e };
  out.checks = { sameSeedSameShot: JSON.stringify(a?.e) === JSON.stringify(b?.e) && a?.outcome?.made === b?.outcome?.made, otherSeedOtherShot: JSON.stringify(a?.e) !== JSON.stringify(c?.e) };
  return out;
};

// ---- 22: AI-vs-AI scoring numbers from real play (the shot chart behind them)
ST3.games = (secs = 70) => fast(() => {
  const A = T.aiGame; A.start('baseline', 'shooter-specialist', { to: 15 });
  const p = window.player, o = A.m.opponent; sstatsReset(p); sstatsReset(o);
  A.run(secs);
  const out = { you: sstatsSummary(p), ai: sstatsSummary(o), score: { ...A.m.score }, chartYou: (p.sstats?.chart || []).length, chartAi: (o.sstats?.chart || []).length };
  A.stop();
  const pts = out.you.pts + out.ai.pts;
  out.checks = { shotsHappen: out.chartYou + out.chartAi >= 4, pointsMatchTheScoreboard: pts === out.score.human + out.score.ai, chartMatchesAttempts: out.chartYou === +out.you.fg.split('/')[1] };
  return out;
});

const pick = (r) => r.checks;
export const scoringParts = (TT) => {
  T = TT;
  return {
    scoreRange: () => ({ t1t10: pick(ST3.range()) }),
    scoreLine: () => ({ t11: pick(ST3.line()), t23: pick(ST3.repro()) }),
    scoreDunkKeys: () => ({ t7: pick(ST3.dunkKeys()) }),
    scoreTired: () => ({ t9: pick(ST3.tiredDunk()) }),
    scoreGames: () => ({ t22: pick(ST3.games()) }),
  };
};
