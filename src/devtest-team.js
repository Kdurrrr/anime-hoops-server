// Team-game tests (docs/requests/05-nba-simulation.md sections 32-35), as gate parts:
//   const { T } = await import('/src/devtest-def.js'); await T.regress('nbaFlow')
// The real game (team/game.js) with the real bodies and brains, stepped through the real frame loop. Whole games
// run with shortened quarters for the gate (the same rules and logic, fewer minutes); full-length games are run
// for the report (TT.game({ quarterLen: 720 })).
import { TeamGame, FT_CAL } from './team/game.js';
import { LEAGUE2016, GSW, CLE } from './team/data/finals2016.js';
import { game7Teams } from './team/real.js';
import { genericTeams } from './team/roster.js';
import { COURT, MID_X, where } from './team/court.js';
import { fast } from './devtest-stamina.js';
import { conditionSet } from './athlete/condition.js';

const G = () => window.game;
// (the next slice of a background run: a message, not a timer - a hidden tab's chained timers are throttled to about
// one a minute, which turned a 4-minute game into an hour)
const later = (() => { let ch = null; const q = []; return (fn) => { if (!ch) { ch = new MessageChannel(); ch.port1.onmessage = () => q.shift()?.(); } q.push(fn); ch.port2.postMessage(0); }; })();
const r2 = (x) => +(+x).toFixed(2), r3 = (x) => +(+x).toFixed(3);
let T;
export const TT = {};

// start a team game (both teams AI; the player stands aside off the court)
TT.start = ({ seed = 2016, quarterLen = 120, teams = genericTeams(seed), rules = {} } = {}) => {
  T.clearOpp(); T.useProfile('baseline');
  TT.stop();
  T.reset(MID_X, COURT.y - 14, Math.PI / 2, false);        // (the player watches from beyond the far sideline)
  const g = G(), w = g.world;
  const game = new TeamGame(w, { hoops: g.hoops, env: { people: g.people, crowd: g.crowd, athletes: w.athletes, world: w }, surfaceAt: window.player.surfaceAt, hooks: { fx: g.hookAthleteFx }, seed, rules: { quarterLen, ...rules } });
  game.start(teams);
  TT.g = game;
  if (!TT.savedRandom) { TT.savedRandom = Math.random; let sd = (seed * 7 + 13) >>> 0; Math.random = () => { let t = (sd = (sd + 0x6d2b79f5) | 0); t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
  return game;
};
TT.stop = () => {
  if (TT.g) { TT.g.stop(); TT.g = null; }
  if (TT.savedRandom) { Math.random = TT.savedRandom; TT.savedRandom = null; }
};
// run the game for `secs` of simulated time (frames of 1/60 s); records what the brains and the game were doing
TT.run = (secs, { until = null } = {}) => {
  const g = TT.g, mon = (TT.mon ||= { stuck: [], lastChange: 0, lastEvents: 0, onCourtBad: 0, holdersBad: 0, frames: 0, states: {}, spacing: [], cluster: 0, samples: 0, clockOffLive: 0, errors: [] });
  for (let i = 0, n = Math.round(secs * 60); i < n && g.state !== 'over'; i++) {
    window.__input = { dir: { x: 0, y: 0 } };
    // (an error anywhere in the frame is recorded with its stack - the gate fails on it - and the game goes on)
    try { window.__step(1); } catch (e) { mon.errors.push({ t: r2(g.time), state: g.state, err: String(e), stack: String(e.stack || '').split('\n').slice(0, 6).join(' | ') }); if (mon.errors.length > 20) break; }
    mon.frames++;
    mon.states[g.state] = (mon.states[g.state] || 0) + 1;
    if (g.events.length !== mon.lastEvents) { mon.lastEvents = g.events.length; mon.lastChange = g.time; }
    if (g.time - mon.lastChange > 30) { mon.stuck.push({ t: r2(g.time), state: g.state, why: g.why, holder: g.holderRec?.name || null }); mon.lastChange = g.time; }
    if (g.teams.some((tm) => tm.onCourt.length !== 5)) mon.onCourtBad++;
    if ((g.state === 'live' || g.state === 'loose') && !g.clockOn) mon.clockOffLive += 1 / 60;
    if (g.players.filter((a) => a.ball).length > 1) mon.holdersBad++;
    // spacing in the half court: the offense's average distance between off-ball players, and clustering (3+ within 8 ft of the ball)
    if (g.state === 'live' && g.holder && mon.frames % 30 === 0) {
      const h = g.holder, offs = g.teams[g.off].onCourt.map((r) => r.a).filter((a) => a !== h);
      let sum = 0, k = 0; for (let a = 0; a < offs.length; a++) for (let b = a + 1; b < offs.length; b++) { sum += Math.hypot(offs[a].pos.x - offs[b].pos.x, offs[a].pos.y - offs[b].pos.y); k++; }
      const near = offs.filter((a) => Math.hypot(a.pos.x - h.pos.x, a.pos.y - h.pos.y) < 8).length;
      mon.samples++; mon.spacing.push(sum / Math.max(1, k)); if (near >= 3) mon.cluster++;
    }
    if (until?.(g)) break;
  }
  window.__input = { dir: { x: 0, y: 0 } };
  return TT.report();
};
TT.report = () => {
  const g = TT.g, mon = TT.mon || {}, box = g.stats.box();
  const avg = (a) => (a?.length ? r2(a.reduce((x, y) => x + y, 0) / a.length) : null);
  return {
    state: g.state, period: g.period, clock: r2(g.clock), score: [...g.score], time: r2(g.time),
    stuck: mon.stuck, onCourtBad: mon.onCourtBad, clockOffLiveS: r2(mon.clockOffLive || 0), errors: mon.errors || [], holdersBad: mon.holdersBad, doubleHold: g.doubleHold,
    spacingFt: avg(mon.spacing), clusterPct: mon.samples ? r2(100 * mon.cluster / mon.samples) : null,
    states: Object.fromEntries(Object.entries(mon.states || {}).map(([k, v]) => [k, r2(v / 60)])),
    box: box.teams.map((t) => ({ team: t.team, pts: t.pts, fg: t.fg, three: t.three, ft: t.ft, reb: t.reb, oreb: t.oreb, ast: t.ast, stl: t.stl, blk: t.blk, tov: t.tov, pf: t.pf, poss: t.possessions, pace: t.pace, ortg: t.ortg, paint: t.paint, fastBreak: t.fastBreak, bench: t.bench })),
    fouls: Object.entries((g.ref?.calls || []).reduce((o, c) => ((o[c.kind] = (o[c.kind] || 0) + 1), o), {})).map(([k, n]) => `${k} ${n}`).join(', '),
    possessions: possSummary(g),
    subs: g.stats.log.filter((e) => e.k === 'sub').length, plays: g.stats.log.filter((e) => e.k === 'play').length, cuts: g.stats.log.filter((e) => e.k === 'cut').length,
  };
};
// a whole game in the background, a few simulated seconds at a time so the page stays responsive:
//   TT.game({ quarterLen: 720, seed: 7 }); ... TT.peek() while it runs; TT.result (with the box score) when it's over
TT.game = ({ seed = 2016, quarterLen = 720, chunk = 6, rules = {}, teams = undefined, real = false } = {}) => {
  TT.mon = null; TT.result = null; TT.error = null;
  fast(() => TT.start({ seed, quarterLen, rules, teams: real ? game7Teams() : teams }));
  const g0 = TT.g;
  const step = () => {
    if (TT.g !== g0) return;
    try { const r = fast(() => TT.run(chunk)); if (g0.state === 'over') { TT.result = { ...r, fouls: g0.ref.calls, box: g0.stats.box() }; return; } later(step); } catch (e) { TT.error = String(e.stack || e); }
  };
  later(step);
  return 'started';
};
// a game in the background that, when it's over, sends its summary to a save endpoint (the box score, the comparison
// with the league, the possessions, the fouls, each player's line): TT.measureGame('r05_s7', { seed: 7, real: true })
TT.measureGame = (name, opts = {}, url = '/__save') => {
  TT.game(opts);
  const done = () => {
    if (!TT.result && !TT.error) { setTimeout(done, 3000); return; }
    const R = TT.result || {}, box = R.box, tovKinds = {};
    for (const e of TT.g?.stats.log || []) if (e.k === 'tov') { const k = e.text.replace(/^.*turnover \(/, '').replace(/\).*$/, ''); tovKinds[k] = (tovKinds[k] || 0) + 1; }
    const body = { name, opts, error: TT.error || null, score: R.score, errors: R.errors, stuck: R.stuck, possessions: R.possessions, subs: R.subs, fouls: (R.fouls || []).map((c) => c.kind), tovKinds,
      compare: box ? TT.compare(box) : null,
      teams: box?.teams?.map((t) => ({ team: t.team, pts: t.pts, fg: t.fg, three: t.three, ft: t.ft, oreb: t.oreb, dreb: t.dreb, ast: t.ast, stl: t.stl, blk: t.blk, tov: t.tov, pf: t.pf, pace: t.pace, poss: t.estPoss, zones: t.zones, byQ: t.byQ })),
      players: box?.teams?.map((t) => ({ team: t.team, players: t.players.map((q) => ({ name: q.name, min: q.min, pts: q.pts, fg: q.fg, three: q.three, ft: q.ft, reb: q.reb, oreb: q.oreb, ast: q.ast, stl: q.stl, blk: q.blk, tov: q.tov, pf: q.pf })) })) };
    fetch(`${url}?name=${name}`, { method: 'POST', mode: 'no-cors', body: JSON.stringify(body, null, 1) });
  };
  done();
  return 'started';
};
TT.peek = () => {
  const g = TT.g; if (!g) return { result: !!TT.result, error: TT.error };
  return { error: TT.error, t: Math.round(g.time), q: g.period, clock: Math.round(g.clock), score: [...g.score], state: g.state, fouls: g.ref.calls.length, letGo: g.ref.letGo, seen: g.ref.seen, errors: (TT.mon?.errors || []).slice(0, 3), stuck: TT.mon?.stuck || [] };
};
// free throws alone (the calibration of team.ft): one shooter at the line again and again with the others lined up,
// at each free-throw rating; FT% per rating. In the background like TT.game: TT.ftBattery(); ... TT.ftResult
TT.ftBattery = ({ n = 40, seed = 3, ratings = [45, 60, 75, 90], cal = null } = {}) => {
  TT.mon = null; TT.ftResult = null; TT.error = null;
  if (cal) Object.assign(FT_CAL, cal);
  const g = fast(() => TT.start({ seed, quarterLen: 720 }));
  const rec = g.teams[0].onCourt[1], out = {};
  for (const c of g.coach) c.deadBall = () => {};               // (the same shooter all the way: no substitutions)
  let i = 0, base = null;
  const step = () => {
    if (TT.g !== g) return;
    try {
      const rt = ratings[i], s = g.stats.of(rec);
      if (!base) { rec.a.ath.set('freeThrow', rt); base = { m: s.ftm, a: s.fta }; }
      fast(() => { g.freeThrows(rec, 2, 'calibration'); TT.run(14, { until: (q) => q.state !== 'ft' && q.state !== 'shot' }); });
      const a = s.fta - base.a;
      if (a >= n) { out[rt] = { made: s.ftm - base.m, att: a, pct: +(100 * (s.ftm - base.m) / a).toFixed(1), skill: +rec.a.d.team.ft.toFixed(3) }; i++; base = null; }
      if (i >= ratings.length) { TT.ftResult = out; TT.stop(); return; }
      later(step);
    } catch (e) { TT.error = String(e.stack || e); }
  };
  later(step);
  return 'started';
};
// (nba-04) possessions: how long they last (game clock), how long to get over half court, how they end
function possSummary(g) {
  const L = (g.possLog || []).filter((p) => p.end != null && p.q2 === p.q);
  if (!L.length) return null;
  const avg = (a) => (a.length ? r2(a.reduce((x, y) => x + y, 0) / a.length) : null);
  const len = L.map((p) => p.c0 - p.end), cross = L.filter((p) => p.cross != null).map((p) => p.c0 - p.cross);
  const how = {}; for (const p of L) { const k = /made|free throw made/.test(p.how) ? 'made' : /defensive rebound/.test(p.how) ? 'def rebound' : /steal|bad pass|lost|stripped|offensive foul|out of bounds|seconds|shot clock|travel|dribble/.test(p.how) ? 'turnover' : p.how; how[k] = (how[k] || 0) + 1; }
  return { n: L.length, avgLen: avg(len), avgCross: avg(cross), how };
}
// (nba-05) one game's rates against the 2015-16 league average (team/data/finals2016.js, cited): per possession and
// per shot, so a game at the wrong pace still compares
TT.compare = (box = TT.g.stats.box()) => {
  const A = LEAGUE2016.advanced, PG = LEAGUE2016.perGame, Z = LEAGUE2016.byDistance;
  return box.teams.map((t, i) => {
    const o = box.teams[1 - i];
    const [fgm, fga] = t.fg.split('-').map(Number), [tpm, tpa] = t.three.split('-').map(Number), [ftm, fta] = t.ft.split('-').map(Number), poss = Math.max(1, t.estPoss);
    const zones = Object.fromEntries(Object.entries(t.zones).map(([k, v]) => { const [m, a] = v.split('-').map(Number); return [k, { share: r2(a / Math.max(1, fga)), pct: a ? r2(m / a) : null, league: { share: Z.share[k], pct: Z.fgPct[k] } }]; }));
    return {
      team: t.team,
      pace: [t.pace, A.pace], ortg: [t.ortg, A.ortg], efg: [r2((fgm + 0.5 * tpm) / Math.max(1, fga)), A.efg], fgPct: [r2(fgm / Math.max(1, fga)), PG.fgPct],
      tpar: [r2(tpa / Math.max(1, fga)), A.tpar], tpPct: [tpa ? r2(tpm / tpa) : null, PG.tpPct], ftr: [r2(fta / Math.max(1, fga)), A.ftr], ftPct: [fta ? r2(ftm / fta) : null, PG.ftPct],
      tovPct: [r2(100 * t.tov / poss), A.tovPct], orbPct: [r2(100 * t.oreb / Math.max(1, t.oreb + o.dreb)), A.orbPct], pfPerPoss: [r2(t.pf / poss), r2(PG.pf / A.pace)], astPerFgm: [r2(t.ast / Math.max(1, fgm)), r2(PG.ast / PG.fg)],
      blkPerPoss: [r2(t.blk / poss), r2(PG.blk / A.pace)], stlPerPoss: [r2(t.stl / poss), r2(PG.stl / A.pace)], zones,
    };
  });
};
TT.log = (n = 40) => TT.g.stats.log.slice(-n).map((e) => `Q${e.q} ${e.clock.toFixed(0).padStart(3)} ${e.score.join('-').padStart(7)}  ${e.text}`);
TT.who = () => TT.g.players.map((a) => `${a.rec.team}:${a.rec.name.padEnd(7)} ${a.rec.pos} ${(a.ctrl?.info?.state || '-').padEnd(20)} ${a.ctrl?.info?.why || ''}`);

// ---- 32 + 40: a whole game (short quarters) - it finishes, the rules hold, the box score is the game
TT.flow = ({ seed = 2016, quarterLen = 45 } = {}) => fast(() => {
  TT.mon = null; const g = TT.start({ seed, quarterLen });
  // (simulated time: the game clock plus every dead ball - inbounds, free-throw line-ups, breaks; ~3.5x with fouls)
  TT.run(quarterLen * 4 * 4.5 + 240);
  const r = TT.report(), box = g.stats.box();
  const sumPts = box.teams.map((t) => t.players.reduce((a, p) => a + p.pts, 0));
  const ftLog = g.stats.log.filter((e) => e.k === 'ft' && / free throw (good|missed)$/.test(e.text)), ftBox = box.teams.map((t) => t.ft.split('-').map(Number));
  const out = { ...r, final: g.state === 'over', ballLost: g.ballLost || 0, sumPts, events: g.events.length, fouls: g.ref.calls.length, fts: ftLog.length, simPerClock: r2(g.time / Math.max(1, g.minutesPlayed() * 60)) };
  out.checks = {
    finishes: g.state === 'over' && g.period >= 4,
    fivePerSide: r.onCourtBad === 0,
    oneBall: r.holdersBad === 0 && r.doubleHold === 0,
    neverStuck: r.stuck.length === 0,
    noErrors: r.errors.length === 0,
    clockRunsInPlay: r.clockOffLiveS < 0.5,
    ballNeverLost: out.ballLost === 0,
    scoreIsTheBoxScore: sumPts[0] === g.score[0] && sumPts[1] === g.score[1] && box.teams[0].pts === g.score[0],
    bothTeamsScore: g.score[0] > 0 && g.score[1] > 0,
    shotsHappen: box.teams.reduce((a, t) => a + +t.fg.split('-')[1], 0) >= 10,
    subsHappen: r.subs >= 1,
    spaced: (r.spacingFt ?? 0) >= 15 && (r.clusterPct ?? 100) < 15,
    // (nba-03) every free throw in the box score is one taken at the line, and the referee left nothing hanging
    freeThrowsAddUp: ftBox[0][1] + ftBox[1][1] === ftLog.length && ftBox[0][0] + ftBox[1][0] === ftLog.filter((e) => /good$/.test(e.text)).length,
    whistlesResolve: !g.ref.pending && !g.fts,
  };
  TT.stop(); T.useProfile('baseline');
  return out;
});

// ---- 18 + 20: the referee and what follows a whistle (nba-03). Two halves:
//   the standard - contactFoul on constructed contact facts (positions, velocities, who started it): how the
//                  defender was moving decides it
//   the whistle  - on a real game: a common foul (the ball out on the side, the shot clock), the penalty (two
//                  free throws: everyone lined up, real shots, the points, what follows), a shooting foul with no
//                  shot coming (two or three), an offensive foul (the ball over), the 6th foul (out at once)
TT.fouls = () => fast(() => {
  TT.mon = null;
  const out = { standard: {}, whistle: {} };
  // -- the standard
  let g = TT.start({ seed: 5, quarterLen: 720 });
  TT.run(1.5);
  const team = g.off ?? 0, H = g.attack[team], dir = H.dir;
  const toRim = Math.atan2(0, -dir);
  const P = (x, vx, o = {}) => ({ pos: { x: H.x + dir * x, y: H.y }, vel: { x: dir * vx, y: o.vy || 0 }, grounded: !o.air, move: o.shot ? { shot: {} } : null, ball: o.ball ? {} : null, rec: { team: o.team }, facing: o.face ?? 0, bodyFacing: o.face ?? 0 });
  const C = (off, def, grade, initiator) => g.ref.contactFoul({ k: 'contact', a: off, b: def, grade, dv: grade === 'heavy' ? 9 : 6, initiator }, off, def);
  const kind = (f) => (f ? (f.legal ? 'legal: ' : '') + f.kind : null);
  const S = out.standard;
  { const o = P(10, 0, { team, ball: true }), d = P(8, 6.5, { team: 1 - team }); S.defenderInto = kind(C(o, d, 'heavy', d)); }          // (the defender steps into him)
  { const o = P(10, 0, { team, ball: true }), d = P(8, 0, { team: 1 - team, vy: 7 }); S.defenderSlides = kind(C(o, d, 'heavy', null)); }  // (sliding to stay in front)
  { const o = P(10, -12, { team, ball: true, face: toRim }), d = P(8, 0, { team: 1 - team }); S.intoSetDefender = kind(C(o, d, 'heavy', o)); }       // (the handler runs him over)
  { const o = P(10, -3, { team, ball: true, face: toRim + Math.PI }), d = P(8, 0, { team: 1 - team }); S.postUp = kind(C(o, d, 'heavy', o)); }                // (backing him down: slow, back to him)
  { const o = P(4.6, -12, { team, ball: true, face: toRim }), d = P(2.5, 0, { team: 1 - team }); S.restrictedArea = kind(C(o, d, 'heavy', o)); }    // (the same, under the basket)
  { const o = P(12, 0, { team, shot: true }), d = P(10, 6.5, { team: 1 - team }); S.intoShooter = kind(C(o, d, 'heavy', d)); }
  { const o = P(12, 0, { team, shot: true }), d = P(10, 0.5, { team: 1 - team, air: true }); S.vertical = kind(C(o, d, 'heavy', null)); }
  { const o = P(12, 0, { team, shot: true }), d = P(10, 6, { team: 1 - team, air: true }); S.airIntoShooter = kind(C(o, d, 'heavy', d)); }
  { const o = P(10, 0, { team, ball: true }), d = P(8, 3, { team: 1 - team }); S.moderateSoft = kind(C(o, d, 'moderate', d)); }       // (moderate, not driven: incidental)
  { const o = P(10, 0, { team, ball: true }), d = P(8, 7, { team: 1 - team }); S.moderateDriven = kind(C(o, d, 'moderate', d)); }
  // -- the whistle, on a real game (each case from a fresh live ball in the front court)
  const W = out.whistle;
  const fresh = (seed) => { g = TT.start({ seed, quarterLen: 720 }); TT.run(9, { until: (q) => q.state === 'live' && !!q.holder && where(q.attack[q.off], q.holder.pos.x, q.holder.pos.y).front }); return g; };
  const parts = () => { const h = g.holder.rec, dfn = g.tactics[1 - h.team].guardOf(h) || g.teams[1 - h.team].onCourt[0]; return { h, dfn }; };
  // a common foul, no penalty: the ball out on the side, the same team, the shot clock at least 14
  { fresh(5); const { h, dfn } = parts(); g.shotClock = 9; g.ref.call({ kind: 'reach-in', on: dfn.a, victim: h.a, severity: 'clear' }, { at: { ...h.a.pos } });
    W.common = { state: g.state, sameTeam: g.inb?.team === h.team, side: g.inb?.spot?.side, shotClock: r2(g.shotClock), pf: g.stats.of(dfn).pf, teamFouls: g.teams[dfn.team].qFouls }; }
  // the penalty: two free throws - the line-up, two real shots, the points
  { fresh(6); const { h, dfn } = parts(); g.teams[dfn.team].qFouls = 4; const s0 = { ...g.stats.of(h) }, pts0 = g.score[h.team], clock0 = g.clock;
    g.ref.call({ kind: 'reach-in', on: dfn.a, victim: h.a, severity: 'clear' }, { at: { ...h.a.pos } });
    W.penalty = { state: g.state, shooter: g.fts?.rec === h, n: g.fts?.n ?? null };
    let lined = null;
    TT.run(9, { until: (q) => { if (q.fts?.given && !lined) { const F = q.fts; lined = { far: r2(Math.max(...[...F.spots].map(([r, Q]) => Math.hypot(r.a.pos.x - Q.x, r.a.pos.y - Q.y)))), shooterD: r2(where(F.hoop, F.rec.a.pos.x, F.rec.a.pos.y).D) }; } return !!lined; } });
    const clockAtLine = g.clock;
    TT.run(14, { until: (q) => q.state !== 'ft' && q.state !== 'shot' });
    const s1 = g.stats.of(h);
    W.penalty = { ...W.penalty, lined, fta: s1.fta - s0.fta, ftm: s1.ftm - s0.ftm, points: g.score[h.team] - pts0, fga: s1.fga - s0.fga, after: g.state, clockRanAtTheLine: r2(clock0 - clockAtLine) };
  }
  // a shooting foul and no shot comes (the motion was stopped): two (three from out there)
  { fresh(7); const { h, dfn } = parts(), three = where(g.attack[h.team], h.a.pos.x, h.a.pos.y).three;
    g.ref.call({ kind: 'shooting foul', on: dfn.a, victim: h.a, severity: 'clear', shooting: true }, { at: { ...h.a.pos } });
    const pend = !!g.ref.pending; TT.run(1.6, { until: (q) => q.state === 'ft' });
    W.noShot = { pending: pend, state: g.state, n: g.fts?.n ?? null, want: three ? 3 : 2 }; }
  // an offensive foul: the ball over, a turnover, not a team foul
  { fresh(8); const { h, dfn } = parts(), tov0 = g.stats.t[h.team].tov, tf0 = g.teams[h.team].qFouls || 0;
    g.ref.call({ kind: 'charge', on: h.a, victim: dfn.a, severity: 'clear' }, { at: { ...h.a.pos } });
    W.offensive = { state: g.state, ballTo: g.inb?.team === dfn.team, turnover: g.stats.t[h.team].tov - tov0, teamFoul: (g.teams[h.team].qFouls || 0) - tf0, pf: g.stats.of(h).pf }; }
  // the 6th foul: off the floor at that dead ball
  { fresh(9); const { h, dfn } = parts(); g.stats.of(dfn).pf = 5;
    g.ref.call({ kind: 'reach-in', on: dfn.a, victim: h.a, severity: 'clear' }, { at: { ...h.a.pos } });
    W.foulOut = { pf: g.stats.of(dfn).pf, onCourt: dfn.onCourt, five: g.teams[dfn.team].onCourt.length }; }
  TT.stop(); T.useProfile('baseline');
  const st = out.standard, w = out.whistle;
  out.checks = {
    intoIsAFoul: st.defenderInto === 'blocking foul',
    slidingIsLegal: st.defenderSlides === null,
    charge: st.intoSetDefender === 'charge',
    noChargeUnderTheRim: st.restrictedArea === null,
    postUpIsLegal: st.postUp === null,
    shootingFoul: st.intoShooter === 'shooting foul',
    verticality: st.vertical === 'legal: verticality' && st.airIntoShooter === 'body foul on the shooter',
    incidental: st.moderateSoft === null && st.moderateDriven === 'blocking foul',
    commonFoul: w.common.state === 'inbound' && w.common.sameTeam && w.common.side === 'sideline' && w.common.shotClock >= 14 && w.common.pf === 1 && w.common.teamFouls === 1,
    penaltyFreeThrows: w.penalty.shooter && w.penalty.n === 2 && w.penalty.fta === 2 && w.penalty.points === w.penalty.ftm && w.penalty.fga === 0,
    linedUp: !!w.penalty.lined && w.penalty.lined.far < 3.5 && Math.abs(w.penalty.lined.shooterD - 14.45) < 1.2,
    clockStopsAtTheLine: w.penalty.clockRanAtTheLine === 0,
    afterTheLast: ['inbound', 'rebound', 'live', 'loose'].includes(w.penalty.after),
    continuation: w.noShot.pending && w.noShot.state === 'ft' && w.noShot.n === w.noShot.want,
    offensiveFoul: w.offensive.state === 'inbound' && w.offensive.ballTo && w.offensive.turnover === 1 && w.offensive.teamFoul === 0 && w.offensive.pf === 1,
    foulOut: w.foulOut.pf === 6 && !w.foulOut.onCourt && w.foulOut.five === 5,
  };
  return out;
});

// ---- 22-26: the clock and the coach (nba-04), on a real game: the clock that matters to the offense (the shot clock,
// the game clock for a last shot, the two-for-one), a timeout's rest for the bodies, a timeout to stop a run (once per
// run), the trailing team's take foul late, the heave at the buzzer
TT.clock = () => fast(() => {
  TT.mon = null;
  const out = {};
  let g;
  const front = (q) => q.state === 'live' && !!q.holder && where(q.attack[q.off], q.holder.pos.x, q.holder.pos.y).front;
  const fresh = (seed, until = front) => { g = TT.start({ seed, quarterLen: 720 }); TT.run(9, { until }); return g; };
  // the clock that matters
  { fresh(5); const b = g.holder.rec.brain;
    g.shotClock = 20; g.clock = 600; const normal = b.clockLeft();
    g.clock = 9; const lastShot = b.clockLeft();
    g.clock = 35; g.curPoss.c0 = 36; g.shotClock = 23; const twoForOne = b.clockLeft();
    out.clockLeft = { normal: r2(normal), lastShot: r2(lastShot), twoForOne: r2(twoForOne) }; }
  // a timeout's rest: a tired body recovers
  { fresh(5); const a = g.holder.rec.a; conditionSet(a, { legs: 0.6, exh: 0.4 }); const before = { legs: r3(a.cond.legs), exh: r3(a.cond.exh) };
    g.restFor(g.rules.restTimeout); out.rest = { before, after: { legs: r3(a.cond.legs), exh: r3(a.cond.exh) } }; }
  // a timeout to stop a 10-0 run: the other coach calls it at the next dead ball, and not again for the same run
  { fresh(6); const team = g.off, opp = 1 - team; g.stats.run = { team, pts: 10 }; const to0 = g.teams[opp].timeouts;
    g.inbound(team, g.sideSpot(g.holder.pos), 'test');
    const st = g.state, used = to0 - g.teams[opp].timeouts;
    TT.run(8, { until: (q) => q.state !== 'timeout' });
    const after = g.state;
    TT.run(12, { until: (q) => q.state === 'live' && !!q.holder });
    g.inbound(team, g.sideSpot(g.holder?.pos || { x: MID_X, y: COURT.y }), 'test again');
    out.timeout = { state: st, used, after, again: to0 - g.teams[opp].timeouts, clockOn: g.clockOn }; }
  // behind by 6 with 40 s left, they have it: a take foul (in the penalty: two shots)
  { fresh(7); const team = g.off; g.period = 4; g.clock = 40; g.score[team] = 50; g.score[1 - team] = 44; g.teams[1 - team].qFouls = 5;
    const t0 = g.time; TT.run(6, { until: (q) => q.ref.calls.some((c) => c.kind === 'take foul') });
    const call = g.ref.calls.find((c) => c.kind === 'take foul');
    out.lateFoul = { called: !!call, after: r2(g.time - t0), state: g.state, fts: g.fts?.n ?? null }; }
  // the buzzer: one second left, the ball goes up from wherever it is
  { fresh(8); g.clock = 1.1; g.shotClock = 20; const holder = g.holder.rec, n0 = holder.a.sc?.log?.length ?? 0;
    TT.run(1.5, { until: (q) => q.state === 'shot' || !!q.shot });
    out.heave = { shot: (holder.a.sc?.log?.length ?? 0) > n0, state: g.state }; }
  TT.stop(); T.useProfile('baseline');
  const c = out;
  out.checks = {
    normalClock: c.clockLeft.normal === 20,
    lastShotClock: c.clockLeft.lastShot === 9,
    twoForOne: c.clockLeft.twoForOne === 8,
    timeoutRests: c.rest.after.legs < c.rest.before.legs - 0.05,
    timeoutStopsARun: c.timeout.state === 'timeout' && c.timeout.used === 1 && c.timeout.after === 'inbound',
    oncePerRun: c.timeout.again === 1,
    takeFoulLate: c.lateFoul.called && c.lateFoul.state === 'ft' && c.lateFoul.fts === 2,
    heave: c.heave.shot,
  };
  return out;
});

// ---- 36-38: the real matchup (nba-05): the 2016 Finals Game 7 teams built from their 2015-16 numbers
// (team/real.js from team/data/finals2016.js) - the profiles say what the numbers say, the right five start, the
// minutes add up, and a real game runs with them
TT.real = () => fast(() => {
  TT.mon = null;
  const RT = game7Teams(), [cle, gsw] = RT, by = (t, nm) => t.players.find((p) => p.full === nm);
  const curry = by(gsw, 'Stephen Curry'), klay = by(gsw, 'Klay Thompson'), lbj = by(cle, 'LeBron James'), tt = by(cle, 'Tristan Thompson'), love = by(cle, 'Kevin Love'), ezeli = by(gsw, 'Festus Ezeli');
  const out = {
    sizes: RT.map((t) => t.players.length), starters: RT.map((t) => t.players.slice(0, 5).map((p) => p.name)),
    minutes: RT.map((t) => r2(t.players.reduce((a, p) => a + p.minutes, 0))),
    three: { curry: curry.attrs.shotThree, klay: klay.attrs.shotThree, lebron: lbj.attrs.shotThree, tristan: tt.attrs.shotThree },
    ft: { curry: curry.attrs.freeThrow, lebron: lbj.attrs.freeThrow, tristan: tt.attrs.freeThrow, ezeli: ezeli.attrs.freeThrow },
    boards: { love: love.attrs.rebound, tristan: tt.attrs.offRebound, curry: curry.attrs.rebound },
    height: { lebron: lbj.attrs.heightIn, curry: curry.attrs.heightIn },
    coach: RT.map((t) => ({ pace: t.coach.pace, threes: t.coach.threes })),
    allInRange: RT.every((t) => t.players.every((p) => Object.entries(p.attrs).every(([k, v]) => typeof v !== 'number' || /In$|Lb$/.test(k) || (v >= 20 && v <= 99)))),
  };
  // a real game: 45-s quarters, the right five on, it plays
  const g = TT.start({ seed: 9, quarterLen: 45, teams: RT });
  out.onFloor = g.teams.map((tm) => tm.onCourt.map((r) => r.name));
  TT.run(150);
  const r = TT.report();
  out.game = { score: r.score, errors: r.errors.length, stuck: r.stuck.length, shots: r.box.reduce((a, t) => a + +t.fg.split('-')[1], 0) };
  TT.stop(); T.useProfile('baseline');
  out.checks = {
    rosters: out.sizes.every((n) => n >= 10),
    rightFive: out.starters[0].join() === 'Irving,Smith,James,Love,Thompson' && out.starters[1].join() === 'Curry,Thompson,Barnes,Green,Ezeli' && out.onFloor[0].join() === out.starters[0].join() && out.onFloor[1].join() === out.starters[1].join(),
    minutesAddUp: out.minutes.every((m) => Math.abs(m - 240) < 1.5),
    shootersShoot: out.three.curry > out.three.klay && out.three.klay > out.three.lebron && out.three.lebron > out.three.tristan,
    freeThrows: out.ft.curry > out.ft.lebron && out.ft.lebron > out.ft.tristan && out.ft.tristan > 35,
    rebounders: out.boards.love > out.boards.curry + 25 && out.boards.tristan > 85,
    realSizes: out.height.lebron === 81 && out.height.curry === 74,
    paceFromTheSeason: out.coach[1].pace > out.coach[0].pace,
    allInRange: out.allInRange,
    itPlays: out.game.errors === 0 && out.game.stuck === 0 && out.game.shots >= 4,
  };
  return out;
});

const pick = (r) => r.checks;
export const teamParts = (TT0) => {
  T = TT0;
  return {
    nbaFlow: () => ({ t32: pick(TT.flow()) }),
    nbaFouls: () => ({ t18: pick(TT.fouls()) }),
    nbaClock: () => ({ t22: pick(TT.clock()) }),
    nbaReal: () => ({ t36: pick(TT.real()) }),
  };
};
export { fast };
