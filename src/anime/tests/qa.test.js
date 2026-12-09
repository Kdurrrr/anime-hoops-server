// Cross-Style QA (Agent 11; directive s.12, s.15, s.19 "Shared systems"; docs/anime/qa.md): `node tools/anime-test.mjs qa`.
// Each test returns { ok, ...details }. Real headless games through the harness (the page's own frame) with the four
// real Styles (JACKPOT, SNIPER, LOCK, FLASH) against each other: no stand-ins. Every game watches possession every
// substep (never two holders, never a shared Ball, never a second game ball).
//   pairings1v1 / mixedTeams          every Style pairing AI vs AI, 2v2s and 3v3s with mixed Styles (directive 08's
//                                     four in four of them: styles2-qa.md §3)
//   dome* / intercept* / steal* ...   the counterplay that crosses Styles, against each Style's own doc
//   simul*                            two abilities resolving against the same ball in the same frame
//   determinism3v3, perf3v3           the same seed twice; ms per frame with everything awake
//   cine*                             two Awakenings in one frame, a cinematic freeze in a team game
// The anime game has no stamina: nothing here tests or reads it.
import { makeSim } from './harness.js';
import { DEV } from '../balance.js';
import { getStyle } from '../core/style.js';
import { getAbility, entryIds } from '../core/ability.js';
import { createStylesAI, loadHints } from '../ai/index.js';
import { VOL123_IDS } from '../styles/index.js';
import { arenaSurface } from '../arena.js';
import { PROFILES } from '../../athlete/profiles.js';
import { startTeamGame } from '../modes/team.js';
import '../styles/jackpot/index.js';
import '../styles/sniper/index.js';
import '../styles/lock/index.js';
import '../styles/flash/index.js';
import { IDS as JP, isLuckyPass } from '../styles/jackpot/index.js';
import { DICE } from '../styles/jackpot/config.js';
import { IDS as SN, masteryOf } from '../styles/sniper/index.js';
import LOCKC from '../styles/lock/config.js';
import { fieldSize } from '../styles/lock/field.js';
import { interceptPlan, eligiblePass } from '../styles/lock/plans.js';
import { rgtOf } from '../styles/flash/court.js';
// (anime-34: STYLE_IDS now lists vol IV's ids too; this suite stays on the twelve of volumes I-III)
const STYLE_IDS = VOL123_IDS;

const withDev = async (fn) => { const was = DEV.on; DEV.on = true; try { return await fn(); } finally { DEV.on = was; } };
const r3 = (v) => (v == null || !Number.isFinite(+v) ? v : Math.round(v * 1000) / 1000);
const hyp = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
const IDLE = 'idle';
const FPS = 60, DT = 1 / FPS;
let hintsReady = null;
const hints = () => (hintsReady ||= loadHints(STYLE_IDS));
// The Styles of directives 06 and 08. This file runs the OLDER Styles-only path (no play layer); directive 10's four
// (ace, star, gold, thief) are play-layer Styles (STAR and parts of ACE refuse 'needs the play layer' here), so their
// pairings, team games and kit coverage run on the play layer in styles3-qa.test.js (pairs, teams) instead.
const VOL3 = ['ace', 'star', 'gold', 'thief'];
const OLD_IDS = () => STYLE_IDS.filter((id) => !VOL3.includes(id));
const aiFor = (sim, getMatch, seed, difficulty = 'normal') => createStylesAI({ layer: sim.layer, world: sim.world, getMatch, isHuman: () => false, seed, difficulty, hooks: sim.hooks, autoLoad: false });

// ---------------------------------------------------------------- possession, every substep
// held + free game balls (a team game takes the ball off the floor between possessions: only its own balls count)
function watch(sim, getMatch = () => sim.match) {
  const W = { substeps: 0, double: 0, shared: 0, extra: 0, maxBalls: 0, ex: [] };
  const stage = (w) => {
    W.substeps++;
    const hs = w.athletes.filter((a) => a.ball);
    if (hs.length > 1) W.double++;
    if (new Set(hs.map((a) => a.ball)).size < hs.length) W.shared++;
    const m = getMatch();
    const free = sim.balls.filter((b) => !b.test && !b.heldBy && (!m?.ownsBall || m.ownsBall(b)));
    const n = hs.length + free.length;
    W.maxBalls = Math.max(W.maxBalls, n);
    if (n > 1) { W.extra++; if (W.ex.length < 3) W.ex.push({ t: r3(w.time), held: hs.map((a) => a.name), free: free.map((b) => b.why) }); }
  };
  sim.world.stages.push(stage);
  W.ok = () => W.double === 0 && W.shared === 0 && W.extra === 0;
  W.sum = () => ({ substeps: W.substeps, double: W.double, shared: W.shared, extra: W.extra, maxBalls: W.maxBalls, ...(W.ex.length ? { ex: W.ex } : {}) });
  W.off = () => { const i = sim.world.stages.indexOf(stage); if (i >= 0) sim.world.stages.splice(i, 1); };
  return W;
}
const events = (L, type, f = null) => { const list = []; L.bus.on(type, (e) => { if (!f || f(e)) list.push(e); }); return list; };
const judgedOf = (sim, p) => {
  const out = { made: null, n: 0, t: null };
  sim.hooks.events.push((list) => { for (const e of list) if (e.k === 'judged' && (e.by === p || e.rec?.by === p)) { out.n++; if (out.made == null) { out.made = e.made; out.t = sim.world.time; } } });
  return out;
};

// ---------------------------------------------------------------- a practice court with any Styles on it
// you + others placed by fw (ft in front of hoop 0, toward mid court) and side (ft across); teams by animeTeam
async function court({ seed = 3, you = {}, others = [] } = {}) {
  const sim = await makeSim({ seed, mode: 'practice', you: { style: you.style || null, zone: you.zone, brain: you.brain ?? IDLE, ball: !!you.ball } });
  const L = sim.layer, E = L.engine, h = sim.hoops[0];
  const X = (fw) => h.x + h.dir * fw;
  const put = (p, fw, side = 0, face = null) => {
    const x = X(fw), y = h.y + side, f = face === 'out' ? Math.atan2(0, h.dir) : face ?? Math.atan2(h.y - y, h.x - x);
    E.blink(p, x, y, { anywhere: true, stop: true, face: f }); p.facing = f; p.vel.x = 0; p.vel.y = 0;
  };
  const P = { you: sim.you };
  sim.you.animeTeam = you.team ?? 0;
  put(sim.you, you.fw ?? 20, you.side ?? 0, you.face);
  for (const o of others) {
    const a = sim.add({ name: o.name, x: X(o.fw), y: h.y + (o.side || 0), brain: o.brain ?? IDLE, ball: !!o.ball });
    a.animeTeam = o.team ?? 1;
    if (o.style) L.equip(a, o.style, { zone: o.zone });
    put(a, o.fw, o.side || 0, o.face);
    P[o.name] = a;
  }
  const W = watch(sim);
  sim.run(0.3);
  return { sim, L, E, h, X, put, P, W, toHoop: { x: -h.dir, y: 0 } };
}
const awakenNow = (L, p) => withDev(() => { L.dev.refill(p, 'awaken'); return L.activate(p, 'awaken'); });
const zoneNow = (L, p) => withDev(() => { L.dev.refill(p, 'zone'); return L.activate(p, 'zone'); });

// ---------------------------------------------------------------- AI games
// one game watch: possession, exceptions, the longest stretch in one phase, the score, what each Style started
function gameWatch(sim, getMatch) {
  const L = sim.layer;
  const R = { thrown: 0, errs: [], longestPhase: 0, longestWhat: null, team: null, phaseT: 0, phase: null, points: 0, games: 0, used: {} };
  const use = (p, k) => { const s = L.styleOf(p)?.id; if (!s) return; const u = (R.used[s] ||= {}); u[k] = (u[k] || 0) + 1; };
  L.bus.on('ability:start', (e) => use(e.who, e.ab?.id));
  L.bus.on('awaken:start', (e) => use(e.who, 'awaken'));
  L.bus.on('zone:on', (e) => use(e.who, 'zone'));
  const W = watch(sim, getMatch);
  let lastScore = null;
  R.tick = () => {
    // (stuck = the same phase AND the same team on the ball: a team game stays 'live' through steals and turnovers)
    const m = getMatch(), h = L.engine.holderOf(), tm = h ? L.engine.teamOf(h) : R.team;
    const ph = `${m?.phase ?? null}/${tm}`;
    R.team = tm;
    if (ph !== R.phase) { R.phase = ph; R.phaseT = 0; } else { R.phaseT += DT; if (R.phaseT > R.longestPhase) { R.longestPhase = R.phaseT; R.longestWhat = ph; } }
    const sc = m?.score ? (m.team ? m.score.home + m.score.away : (m.score.human || 0) + (m.score.ai || 0)) : 0;
    if (lastScore != null && sc > lastScore) R.points += sc - lastScore;
    lastScore = sc;
  };
  R.newGame = () => { lastScore = null; R.phase = null; R.phaseT = 0; };
  R.W = W;
  return R;
}
// a Style's kit: its slots, its awakened slots, the Awakening and the Zone (follow-ups are reported, not required)
function kitOf(id) {
  const S = getStyle(id);
  const ab = [...new Set([...Object.values(S.slots || {}), ...Object.values(S.awakening?.slots || {})].flatMap(entryIds))];
  const fu = [...new Set(ab.flatMap((a) => [getAbility(a)?.followups?.ok, getAbility(a)?.followups?.fail]).filter(Boolean))];
  return { need: [...ab, ...(S.awakening ? ['awaken'] : []), ...(S.zones?.length ? ['zone'] : [])], followups: fu };
}

// 1v1, AI vs AI, `a` (you) against `b`; meters refilled every `refill` s (dev); run back when a game ends
async function pairGame(a, b, { seed, secs, refill = 12 }) {
  await hints();
  const sim = await makeSim({ seed, you: { style: a }, opp: { style: b } });
  const ai = aiFor(sim, () => sim.match, seed);
  const R = gameWatch(sim, () => sim.match);
  let rt = 0;
  try {
    sim.run(secs, (s) => {
      R.tick();
      if ((rt += DT) > refill) { rt = 0; for (const p of [s.you, s.opp]) if (p) s.layer.dev.refill(p, 'both'); }
      if (s.match?.phase === 'over') { R.games++; s.newGame(); R.newGame(); }
    }, { stopAtOver: false });
  } catch (e) { R.thrown++; R.errs.push(String(e?.stack || e).slice(0, 400)); }
  const out = { pair: `${a}-${b}`, thrown: R.thrown, errs: R.errs, layerErrors: sim.layer.errors.length, busErrors: sim.layer.bus.errors, aiErrors: ai.errors.length,
    poss: R.W.sum(), possOk: R.W.ok(), longestPhase: r3(R.longestPhase), points: R.points, games: R.games, used: R.used, activations: ai.stats.activations };
  if (sim.layer.errors.length) out.firstLayerError = String(sim.layer.errors[0].error?.stack || sim.layer.errors[0].error).slice(0, 400) + ' @ ' + sim.layer.errors[0].where;
  ai.dispose(); sim.dispose();
  return out;
}

// a team game (2v2 / 3v3) on the harness's world, built as main.js builds it; styles { home: [..], away: [..] } by k
async function teamGame({ size, seed, styles, to = 99, ai = true, difficulty = 'normal' }) {
  await hints();
  const sim = await makeSim({ seed, mode: 'practice', you: { brain: IDLE, ball: false } });
  const ctx = { world: sim.world, balls: sim.balls, hoops: sim.hoops, env: sim.env, hooks: sim.hooks, surfaceAt: arenaSurface, hookFx: null, profiles: PROFILES, humanController: null };
  const g = startTeamGame(ctx, { size, seed, to, youAI: true, you: sim.you });
  sim.match = g;
  for (const q of g.players) { const st = styles[q.rec.team ? 'away' : 'home'][q.rec.k]; if (st) sim.layer.equip(q, st); }
  const brain = ai ? aiFor(sim, () => g, seed, difficulty) : null;
  return { sim, g, L: sim.layer, ai: brain, done: () => { brain?.dispose(); g.stop(); sim.dispose(); } };
}
async function teamRun({ size, seed, styles, secs, refill = 12 }) {
  const T = await teamGame({ size, seed, styles });
  const { sim, g, L } = T;
  const R = gameWatch(sim, () => g);
  let rt = 0;
  try {
    sim.run(secs, () => {
      R.tick();
      if ((rt += DT) > refill) { rt = 0; for (const q of g.players) L.dev.refill(q, 'both'); }
      return !g.isOver;
    }, { stopAtOver: false });
  } catch (e) { R.thrown++; R.errs.push(String(e?.stack || e).slice(0, 400)); }
  const out = { mode: `${size}v${size}`, styles: `${styles.home.join('/')} v ${styles.away.join('/')}`, thrown: R.thrown, errs: R.errs, layerErrors: L.errors.length, busErrors: L.bus.errors, aiErrors: T.ai.errors.length,
    poss: R.W.sum(), possOk: R.W.ok(), longestPhase: r3(R.longestPhase), longestWhat: R.longestWhat, points: R.points, score: `${g.score.home}-${g.score.away}`, used: R.used, activations: T.ai.stats.activations, passes: T.ai.stats.passes };
  if (L.errors.length) out.firstLayerError = String(L.errors[0].error?.stack || L.errors[0].error).slice(0, 400) + ' @ ' + L.errors[0].where;
  T.done();
  return out;
}
const merge = (into, used) => { for (const [s, u] of Object.entries(used)) for (const [k, n] of Object.entries(u)) { const m = (into[s] ||= {}); m[k] = (m[k] || 0) + n; } };
// (a stall: the same phase with the same team on the ball for 20 s in 1v1, or a shot clock (24 s) in team games, where
// a scramble of loose balls and re-steals by one team is real play)
const clean = (o) => o.thrown === 0 && o.layerErrors === 0 && !o.busErrors && o.aiErrors === 0 && o.possOk && o.longestPhase < (o.mode ? 24 : 20);

// ---------------------------------------------------------------- a shot against a dome, and the same shot without one
// The control run (no dome) records the ball's path (free, or in the shooter's hands in the air); `depth` is the
// deepest that path goes into the dome's volume at LOCK's spot (ellipsoid metric: < 1 inside). Then the same play with
// the dome up. Directive s.12: the field blocks shots that intersect it and never erases one that goes nowhere near it.
async function domeCase({ shooterStyle, fw, gap, side = 0, setup, shoot, mode = 'practice', seed = 5 }) {
  const once = async (dome) => {
    let c;
    if (mode === '1v1') {
      const sim = await makeSim({ seed, mode: '1v1', rules: { check: false }, you: { style: shooterStyle, brain: () => ({ hold: true }) }, opp: { style: 'lock', brain: IDLE } });
      sim.match.poss.state = 'live';
      const L = sim.layer, E = L.engine, h = sim.hoops[0];
      if (!sim.you.ball) { for (const a of sim.world.athletes) if (a.ball) E.steal(a, sim.you, { anyPhase: true }); if (!sim.you.ball) { const fb = sim.balls[0]; if (fb) E.grab(sim.you, fb, { anyPhase: true }); } }
      const X = (f) => h.x + h.dir * f;
      const put = (p, f, s = 0) => { const x = X(f), y = h.y + s, a = Math.atan2(h.y - y, h.x - x); E.blink(p, x, y, { anywhere: true, stop: true, face: a }); p.facing = a; p.vel.x = 0; p.vel.y = 0; };
      put(sim.you, fw); put(sim.opp, fw - gap, side);
      c = { sim, L, E, h, P: { you: sim.you, Lock: sim.opp }, W: watch(sim) };
      sim.run(0.3);
    } else {
      c = await court({ seed, you: { style: shooterStyle, ball: true, fw, brain: () => ({ hold: true }) }, others: [{ name: 'Lock', style: 'lock', fw: fw - gap, side, team: 1 }] });
    }
    const { sim, L, P } = c, s = P.you, lock = P.Lock;
    const pre = setup ? await setup(c) : true;
    if (dome) { const r = L.activate(lock, 'a2'); if (!r.ok) return { err: `hands up: ${r.reason}` }; }
    sim.run(LOCKC.handsUp.raise + 0.05);
    const S = fieldSize(lock), hits = events(L, 'lock:fieldHit');
    const J = judgedOf(sim, s);
    const r = shoot(c);
    let depth = Infinity, apex = 0;
    sim.until(() => {
      const pts = sim.balls.filter((b) => b.shot && b.by === s).map((b) => b);
      if (s.ball && !s.grounded && s.move?.shot) pts.push(s.ball);
      for (const b of pts) { apex = Math.max(apex, b.z); const e = (hyp(b, lock.pos) / S.R) ** 2 + (Math.max(0, b.z) / S.Hz) ** 2; if (b.z >= 0) depth = Math.min(depth, e); }
      return J.made != null;
    }, 6);
    const out = { pre, started: r?.ok ?? r, made: J.made, judged: J.n, hits: hits.length, kinds: hits.map((e) => e.kind), held: hits.some((e) => e.dunk), depth: r3(Math.sqrt(depth)), apex: r3(apex), poss: c.W.ok(), c };
    return out;
  };
  const ctl = await once(false); const ctlC = ctl.c; delete ctl.c; ctlC?.sim.dispose();
  const dom = await once(true); const domC = dom.c; delete dom.c;
  return { ctl, dom, domC };
}

// ---------------------------------------------------------------- the tests
export const tests = {
  // ================================================================ 1. every Style pairing (4x4 with mirrors), AI vs AI
  async pairings1v1() {
    return withDev(async () => {
      const games = [], used = {};
      let seed = 900;
      for (const a of OLD_IDS()) for (const b of OLD_IDS()) {
        const o = await pairGame(a, b, { seed: seed++, secs: 50 });
        merge(used, o.used);
        games.push(o);
      }
      const bad = games.filter((o) => !clean(o) || o.points === 0);
      const brief = games.map((o) => `${o.pair}: pts ${o.points} longest ${o.longestPhase}s acts ${o.activations} err ${o.layerErrors}/${o.thrown}/${o.aiErrors} poss ${o.possOk ? 'ok' : JSON.stringify(o.poss)}`);
      return { ok: bad.length === 0, bad: bad.map((o) => ({ pair: o.pair, poss: o.poss, longestPhase: o.longestPhase, points: o.points, thrown: o.thrown, errs: o.errs, layerErrors: o.layerErrors, firstLayerError: o.firstLayerError, aiErrors: o.aiErrors })), games: brief, usedIn1v1: used };
    });
  },

  // ================================================================ 1b. a 2v2 and a 3v3 with mixed Styles, and every kit used by the AI
  async mixedTeams() {
    return withDev(async () => {
      const runs = [
        { size: 2, seed: 41, styles: { home: ['jackpot', 'lock'], away: ['sniper', 'flash'] } },
        { size: 2, seed: 42, styles: { home: ['flash', 'sniper'], away: ['lock', 'jackpot'] } },
        { size: 3, seed: 43, styles: { home: ['jackpot', 'sniper', 'lock'], away: ['flash', 'lock', 'sniper'] } },
        { size: 3, seed: 44, styles: { home: ['lock', 'flash', 'jackpot'], away: ['sniper', 'jackpot', 'flash'] } },
        // directive 08's four (styles2-qa.md §2): each new Style on both sides, beside a team-mate (EMPEROR's Ultimate
        // Pass, PHANTOM's Bullet Pass / Phantom First touch pass / Phantom Oop need one), and against the old four
        { size: 2, seed: 45, styles: { home: ['emperor', 'phantom'], away: ['giant', 'copycat'] } },
        { size: 2, seed: 46, styles: { home: ['copycat', 'giant'], away: ['phantom', 'emperor'] } },
        { size: 3, seed: 47, styles: { home: ['emperor', 'copycat', 'jackpot'], away: ['phantom', 'giant', 'sniper'] } },
        { size: 3, seed: 48, styles: { home: ['giant', 'phantom', 'flash'], away: ['emperor', 'lock', 'copycat'] } },
      ];
      const out = [], used = {};
      for (const r of runs) {
        let o = await teamRun({ ...r, secs: 120 }); merge(used, o.used);
        // a 2v2 here scores about 7 points in 120 s (8 seeds, 2026-12-06), so an unlucky seed can end 0-0 without any
        // stall (seed 45 after the GIANT Snatch air fix: longest phase 13.8 s): one more seed decides. A Style that
        // really stops all scoring fails both
        if (o.points === 0 && clean(o)) { const o2 = await teamRun({ ...r, seed: r.seed + 100, secs: 120 }); merge(used, o2.used); o = { ...o2, retriedFrom: r.seed }; }
        out.push(o);
      }
      // the 1v1 pairings' use (same seeds as pairings1v1, shorter) so the coverage below is over 1v1 + team games
      let seed = 900;
      for (const a of OLD_IDS()) for (const b of OLD_IDS()) { if (a === b) { const o = await pairGame(a, b, { seed: seed++, secs: 50 }); merge(used, o.used); } else seed++; }
      const cover = {};
      for (const id of OLD_IDS()) {
        const k = kitOf(id), u = used[id] || {};
        cover[id] = { unused: k.need.filter((x) => !u[x]), followupsUnused: k.followups.filter((x) => !u[x]), used: u };
      }
      const bad = out.filter((o) => !clean(o) || o.points === 0);
      const ok = bad.length === 0 && OLD_IDS().every((id) => cover[id].unused.length === 0);
      return { ok, games: out.map((o) => ({ mode: o.mode, styles: o.styles, ...(o.retriedFrom ? { retriedFrom: o.retriedFrom } : {}), score: o.score, points: o.points, longestPhase: o.longestPhase, longestWhat: o.longestWhat, activations: o.activations, passes: o.passes, errors: [o.thrown, o.layerErrors, o.aiErrors], poss: o.possOk ? 'ok' : o.poss, ...(o.firstLayerError ? { firstLayerError: o.firstLayerError } : {}), ...(o.errs.length ? { errs: o.errs } : {}) })), cover };
    });
  },

  // REPRO of a QA finding (qa.md F3): LOCK's AI never turns UNBREAKABLE on. Its hint wants the Zone at 0.55
  // (lock/ai.js zone.want) but LOCK's own patience puts its bar at 0.4 + 0.25 x 0.85 = 0.61 (ai/index.js decide), so
  // only the noise ever lifts it over. Three 60 s 1v1s, LOCK's Zone meter refilled every 4 s (nothing else refilled):
  // how often the Zone was ready and wanted, how often it scored over the bar, how often it went on.
  async lockAiUsesZone() {
    return withDev(async () => {
      await hints();
      const rows = [];
      for (const [i, other] of ['sniper', 'flash', 'jackpot'].entries()) {
        const sim = await makeSim({ seed: 950 + i, you: { style: 'lock' }, opp: { style: other } });
        const ai = aiFor(sim, () => sim.match, 950 + i);
        let on = 0, wanted = 0, over = 0, rt = 0, thr = null, maxScore = 0;
        sim.layer.bus.on('zone:on', (e) => { if (e.who === sim.you) on++; });
        sim.run(60, (s) => {
          if ((rt += DT) > 4) { rt = 0; s.layer.dev.refill(s.you, 'zone'); }
          const d = ai.debug(s.you), z = d?.wants?.zone;
          if (z?.want > 0) { wanted++; thr = d.threshold; maxScore = Math.max(maxScore, z.score ?? 0); if (z.score >= d.threshold) over++; }
          if (s.match?.phase === 'over') s.newGame();
        }, { stopAtOver: false });
        rows.push({ vs: other, zoneOn: on, decisionsWanted: wanted, overTheBar: over, bar: r3(thr), bestScore: r3(maxScore) });
        ai.dispose(); sim.dispose();
      }
      return { ok: rows.reduce((s, r) => s + r.zoneOn, 0) >= 3, rows };
    });
  },

  // ================================================================ 2. counterplay across Styles
  // LOCK HANDS UP vs SNIPER PERFECT ARC: a sweep of LOCK's distance in front of a 22 ft shooter. Wherever the
  // undisturbed arc goes into the dome's volume it is stopped; wherever it stays clear of it, it is untouched (made).
  async domeVsPerfectArc() {
    return withDev(async () => {
      const rows = [];
      for (const [gap, side] of [[2.5, 0], [4, 0], [6, 0], [9, 0], [6, 12]]) {
        const R = await domeCase({ shooterStyle: 'sniper', fw: 22, gap, side, shoot: (c) => c.L.activate(c.P.you, 'a1') });
        const st = R.domC.L.abilities.stateOf(R.domC.P.you, getAbility(SN.arc));
        rows.push({ gap, side, depth: R.ctl.depth, apex: R.ctl.apex, ctlMade: R.ctl.made, domeMade: R.dom.made, hits: R.dom.kinds, held: R.dom.held, cdAfter: r3(st.cd), mastery: masteryOf(R.domC.L, R.domC.P.you), poss: R.dom.poss && R.ctl.poss, started: R.dom.started });
        R.domC.sim.dispose();
      }
      // a clear inside (depth < 0.95): stopped (no make, a hit); clear outside (> 1.05): untouched and made; in between: either
      const judged = rows.map((r) => ({ ...r, verdict: r.depth < 0.95 ? (r.domeMade !== true && r.hits.length > 0 ? 'blocked' : 'NOT BLOCKED') : r.depth > 1.05 ? (r.hits.length === 0 && r.domeMade === r.ctlMade ? 'untouched' : 'TOUCHED') : 'edge' }));
      const ok = judged.every((r) => r.started === true && r.ctlMade === true && r.poss && !/NOT|TOUCHED/.test(r.verdict)) && judged.some((r) => r.verdict === 'blocked');
      return { ok, rows: judged };
    });
  },

  // LOCK HANDS UP vs SNIPER FULL COURT (1v1 deep band, 37 ft), LOCK at 3 / 5 / 10 ft in front and 12 ft aside
  async domeVsFullCourt() {
    return withDev(async () => {
      const rows = [];
      for (const [gap, side] of [[3, 0], [5, 0], [10, 0], [6, 12]]) {
        const R = await domeCase({ mode: '1v1', shooterStyle: 'sniper', fw: 37, gap, side, seed: 12,
          setup: async (c) => { const r = await awakenNow(c.L, c.P.you); c.sim.run(0.1); return r.ok || r.reason; },
          shoot: (c) => c.L.activate(c.P.you, 'a3') });
        rows.push({ gap, side, awake: R.dom.pre, depth: R.ctl.depth, apex: R.ctl.apex, ctlMade: R.ctl.made, domeMade: R.dom.made, judged: R.dom.judged, hits: R.dom.kinds, started: R.dom.started, poss: R.dom.poss && R.ctl.poss });
        R.domC.sim.dispose();
      }
      const judged = rows.map((r) => ({ ...r, verdict: r.depth < 0.95 ? (r.domeMade !== true && r.hits.length > 0 ? 'blocked' : 'NOT BLOCKED') : r.depth > 1.05 ? (r.hits.length === 0 && r.domeMade === r.ctlMade ? 'untouched' : 'TOUCHED') : 'edge' }));
      const ok = judged.every((r) => r.started === true && r.ctlMade === true && r.judged <= 1 && r.poss && !/NOT|TOUCHED/.test(r.verdict)) && judged.some((r) => r.verdict === 'blocked');
      return { ok, rows: judged };
    });
  },

  // LOCK HANDS UP vs JACKPOT LUCKY SHOT (directive s.12: "Hands Up should remain capable of blocking Lucky Shot")
  async domeVsLuckyShot() {
    return withDev(async () => {
      const rows = [];
      for (const [gap, side] of [[3, 0], [5, 0], [6, 12]]) {
        const R = await domeCase({ shooterStyle: 'jackpot', fw: 24, gap, side, seed: 7,
          setup: async (c) => {
            const a = await awakenNow(c.L, c.P.you); c.sim.run(0.2);
            c.L.dev.force(c.P.you, JP.dice, 'shot'); c.L.activate(c.P.you, 'a1', {}); c.sim.run(DICE.roll + 0.1);
            return { awake: a.ok || a.reason, slot: c.L.state(c.P.you).slots.a1?.followup?.id || null };
          },
          shoot: (c) => c.L.activate(c.P.you, 'a1', {}) });
        rows.push({ gap, side, pre: R.dom.pre, depth: R.ctl.depth, apex: R.ctl.apex, ctlMade: R.ctl.made, domeMade: R.dom.made, hits: R.dom.kinds, started: R.dom.started, poss: R.dom.poss && R.ctl.poss });
        R.domC.sim.dispose();
      }
      const judged = rows.map((r) => ({ ...r, verdict: r.depth < 0.95 ? (r.domeMade !== true && r.hits.length > 0 ? 'blocked' : 'NOT BLOCKED') : r.depth > 1.05 ? (r.hits.length === 0 && r.domeMade === r.ctlMade ? 'untouched' : 'TOUCHED') : 'edge' }));
      const ok = judged.every((r) => r.pre.slot === JP.shot && r.started === true && r.ctlMade === true && r.poss && !/NOT|TOUCHED/.test(r.verdict)) && judged.some((r) => r.verdict === 'blocked');
      return { ok, rows: judged };
    });
  },

  // LOCK HANDS UP vs a JACKPOT LUCKY PASS thrown through it (lock.md: their passes bounce off the dome; jackpot.md: a
  // Lucky Pass is out of ordinary hands, not out of the field). The receiver never gets it; one ball throughout.
  async domeVsLuckyPass() {
    const one = async (dome) => {
      const c = await court({ seed: 9, you: { style: 'jackpot', ball: true, fw: 34 }, others: [{ name: 'Mate', fw: 6, team: 0 }, { name: 'Lock', style: 'lock', fw: 20, side: 0.5, team: 1 }] });
      const { sim, L, P, W } = c;
      if (dome) L.activate(P.Lock, 'a2');
      sim.run(LOCKC.handsUp.raise + 0.05);
      const hits = events(L, 'lock:fieldHit');
      L.abilities.unlockFollowup(P.you, 'a1', getAbility(JP.bounce), JP.pass, 6);
      const r = L.activate(P.you, 'a1', { dir: { x: P.Mate.pos.x - P.you.pos.x, y: P.Mate.pos.y - P.you.pos.y } });
      let lucky = false;
      sim.until(() => { if (sim.balls.some((b) => isLuckyPass(b))) lucky = true; return P.Mate.ball || P.Lock.ball; }, 2.5);
      sim.run(0.3);
      const out = { pass: r.ok || r.reason, lucky, hits: hits.map((e) => e.kind), mate: !!P.Mate.ball, lock: !!P.Lock.ball, poss: W.ok() };
      sim.dispose();
      return out;
    };
    const ctl = await one(false), dom = await one(true);
    const ok = ctl.pass === true && ctl.lucky && ctl.mate && ctl.hits.length === 0 && dom.pass === true && dom.hits.length > 0 && !dom.mate && ctl.poss && dom.poss;
    return { ok, noDome: ctl, dome: dom };
  },

  // FLASH DASH vs a real LOCK HANDS UP (flash.md: the dash phases through bodies except a `field` holder; lock.md: the
  // status is cat 'field'). Without the dome Flash goes through him; with it, Flash stops at his body and keeps the ball.
  async flashDashVsDome() {
    const one = async (dome) => {
      const c = await court({ seed: 7, you: { style: 'flash', ball: true, fw: 30 }, others: [{ name: 'Lock', style: 'lock', fw: 24, team: 1 }] });
      const { sim, L, P, W, h } = c;
      if (dome) L.activate(P.Lock, 'a2');
      sim.run(LOCKC.handsUp.raise + 0.05);
      const field = (P.Lock.anime.statuses || []).find((s) => s.id === 'lock.handsUp');
      const f0 = (P.you.pos.x - h.x) * h.dir, l0 = { ...P.Lock.pos }, lost = [];
      sim.hooks.events.push((list) => { for (const e of list) if (e.k === 'free' && e.by === P.you) lost.push(e); });
      const r = L.activate(P.you, 'a1', { dir: c.toHoop });
      sim.run(0.8);
      const fwYou = (P.you.pos.x - h.x) * h.dir, fwLock = (P.Lock.pos.x - h.x) * h.dir;
      const out = { dash: r.ok || r.reason, fieldCat: field?.cat || null, moved: r3(f0 - fwYou), past: fwYou < fwLock - 1, gap: r3(fwYou - fwLock), lockShoved: r3(Math.hypot(P.Lock.pos.x - l0.x, P.Lock.pos.y - l0.y)), flashKeptBall: !!P.you.ball, lost: lost.map((e) => e.why), poss: W.ok() };
      sim.dispose();
      return out;
    };
    const free = await one(false), dome = await one(true);
    const ok = free.dash === true && free.past && dome.dash === true && dome.fieldCat === 'field' && !dome.past && dome.lockShoved < 2 && free.poss && dome.poss;
    return { ok, noDome: free, dome };
  },

  // LOCK INTERCEPT vs JACKPOT LUCKY PASS (directive s.12, s.19: "Intercept can counter Jackpot's enhanced pass").
  // Control: no read running, LOCK in the lane can't touch the protected pass and the mate catches it.
  async interceptVsLuckyPass() {
    const one = async (read) => {
      const c = await court({ seed: 11, you: { style: 'jackpot', ball: true, fw: 34 }, others: [{ name: 'Mate', fw: 8, team: 0 }, { name: 'Lock', style: 'lock', fw: 20, side: 3, team: 1 }] });
      const { sim, L, P, W } = c;
      const ints = events(L, 'ball:intercept');
      const lr = read ? L.activate(P.Lock, 'a1') : { ok: null };
      sim.run(0.1);
      L.abilities.unlockFollowup(P.you, 'a1', getAbility(JP.bounce), JP.pass, 6);
      const r = L.activate(P.you, 'a1', { dir: { x: P.Mate.pos.x - P.you.pos.x, y: P.Mate.pos.y - P.you.pos.y } });
      let lucky = false;
      sim.until(() => { if (sim.balls.some((b) => isLuckyPass(b))) lucky = true; return P.Mate.ball || P.Lock.ball; }, 2.5);
      sim.run(0.2);
      const out = { read: lr.ok ?? null, readReason: lr.reason, pass: r.ok || r.reason, lucky, lock: !!P.Lock.ball, mate: !!P.Mate.ball, intercepts: ints.length, poss: W.ok(), outletUnlocked: L.state(P.Lock).slots.a1?.followup?.id || null };
      sim.dispose();
      return out;
    };
    const ctl = await one(false), rd = await one(true);
    const ok = ctl.pass === true && ctl.lucky && ctl.mate && !ctl.lock && rd.read === true && rd.pass === true && rd.lucky && rd.lock && !rd.mate && rd.intercepts === 1 && ctl.poss && rd.poss;
    return { ok, noRead: ctl, read: rd };
  },

  // LOCK INTERCEPT vs SNIPER STAR RELAY (sniper.md: the relay is stopped by an interception; then no star shot)
  async interceptVsStarRelay() {
    return withDev(async () => {
      const T = await teamGame({ size: 2, seed: 31, ai: false, styles: { home: [null, 'sniper'], away: ['lock', null] } });
      const { sim, g, L } = T, tg = g.tg;
      const STILL = { read: () => ({ dir: { x: 0, y: 0 }, moves: [], arrows: [] }) };
      for (const q of g.players) q.ctrl = STILL;
      const [h0, s] = g.home, [lock, o2] = g.away;
      tg.giveBall(h0); tg.setPossession(g.teamOf(h0), 'test'); tg.setState('live', 'test'); tg.inb = null;
      const atk = g.hoopOf(s);
      const put = (a, fw, y) => { const x = atk.x + atk.dir * fw, yy = atk.y + y; tg.teleport(a, x, yy, Math.atan2(atk.y - yy, atk.x - x)); };
      put(h0, 34, -12); put(s, 25, 7); put(o2, 5, 18);
      // LOCK on the line between them, a little toward the shooter
      put(lock, 28, 2.5);
      const W = watch(sim, () => g);
      sim.run(0.4);
      const aw = L.activate(s, 'awaken'); L.dev.refill(s, 'awaken'); const aw2 = aw.ok ? aw : L.activate(s, 'awaken');
      sim.run(0.1);
      const surfaced = L.state(s).slots.a2?.followup?.id;
      const relays = events(L, 'sniper:relay', (e) => e.who === s), shots = events(L, 'sniper:shot', (e) => e.who === s), ints = events(L, 'ball:intercept');
      const rr = L.activate(s, 'a2');
      // LOCK reacts to the throw (as his AI does: bestPass finds a pass it can meet), the plan read at that moment
      let lr = { ok: false, reason: 'no pass seen' }, plan = null;
      sim.until(() => { const b = sim.balls.find((x) => eligiblePass(lock, x, L.engine)); if (b) { plan = interceptPlan(lock, b, L.engine); lr = L.activate(lock, 'a1'); return true; } return false; }, 2);
      sim.until(() => lock.ball || s.ball || !lock.anime.runs.some((r) => !r.done && r.ab.id === 'lock.intercept'), 3);
      sim.run(1.2);
      const out = { awaken: aw2.ok || aw2.reason, surfaced, plan: plan && { t: r3(plan.t), d: r3(plan.d), z: r3(plan.z) }, read: lr.ok || lr.reason, relay: rr.ok || rr.reason, lockHas: !!lock.ball, sniperHas: !!s.ball, intercepts: ints.length, starShots: shots.filter((e) => e.kind === 'star').length, relayFails: relays.filter((e) => !e.ok).map((e) => e.why), poss: W.ok() };
      T.done();
      const ok = out.surfaced === SN.relay && out.read === true && out.relay === true && out.lockHas && out.intercepts === 1 && out.starShots === 0 && out.poss;
      return { ok, ...out };
    });
  },

  // JACKPOT STEAL vs FLASH (directive s.12: Flash should not escape every tracking steal, and Jackpot should not catch
  // every Flash movement). A carrier on FLASH 4 ft away; the steal at t=0; Flash dashes away at different moments (or
  // not at all). Each case run twice: the same outcome; possession clean in all of them.
  async stealVsFlash() {
    const one = async (dashAt, dir = 'away') => {
      const c = await court({ seed: 13, you: { style: 'jackpot', ball: false, fw: 24 }, others: [{ name: 'Flash', style: 'flash', fw: 20, team: 1, ball: true }] });
      const { sim, L, P, W, h } = c, f = P.Flash;
      const res = events(L, 'ability:resolve', (e) => e.who === P.you && e.ab?.id === JP.steal), fails = events(L, 'ability:fail', (e) => e.who === P.you && e.ab?.id === JP.steal);
      const away = dir === 'away' ? { x: -h.dir, y: 0 } : { x: 0, y: 1 };
      let k = 0, dash = null;
      const dashFrame = dashAt == null ? -1 : Math.round(dashAt * FPS);
      const r = L.activate(P.you, 'a2');
      sim.run(1.2, () => { if (k++ === dashFrame) dash = L.activate(f, 'a1', { dir: away }); });
      const out = { dashAt, dir, steal: r.ok || r.reason, dash: dash ? dash.ok || dash.reason : null, stolen: !!P.you.ball, flashHas: !!f.ball, fail: fails[0]?.reason || null, crossed: !!P.you.down, poss: W.ok() };
      sim.dispose();
      return out;
    };
    const rows = [];
    for (const [at, dir] of [[null, 'away'], [0, 'away'], [0.1, 'away'], [0.2, 'away'], [0.35, 'away'], [0, 'side'], [0.2, 'side']]) {
      const a = await one(at, dir), b = await one(at, dir);
      rows.push({ ...a, same: a.stolen === b.stolen && a.fail === b.fail });
    }
    const ok = rows.every((r) => r.steal === true && r.poss && r.same) && rows[0].stolen === true && rows.some((r) => r.stolen) && rows.some((r) => r.dash === true && !r.stolen);
    return { ok, rows };
  },

  // FLASH QUICKSTEP ankle break vs LOCK on UNBREAKABLE (lock.md: Unbreakable resists only the failed-steal ankle; a
  // Flash crossover is an ability ankle and still drops him). And JACKPOT's failed-steal crossing on a LOCK? It can't
  // happen: see unbreakableReachable.
  async unbreakableVsFlashAnkle() {
    const one = async (zone) => {
      const c = await court({ seed: 7, you: { style: 'flash', ball: true, fw: 26 }, others: [{ name: 'Lock', style: 'lock', fw: 22.5, team: 1, face: 'out' }] });
      const { sim, L, P } = c;
      const z = zone ? await zoneNow(L, P.Lock) : { ok: null };
      sim.run(0.1);
      const resist = events(L, 'status:resist'), ankles = events(L, 'ankle', (e) => e.who === P.Lock);
      // face the hoop / the defender
      const R = rgtOf(P.you.bodyFacing);
      const r = L.activate(P.you, 'a2', { dir: R });
      let fell = false;
      sim.run(2.2, () => { if (P.Lock.down) fell = true; });
      const out = { zone: z.ok, quickstep: r.ok || r.reason, fell, ankles: ankles.length, resisted: resist.map((e) => e.cause), poss: c.W.ok() };
      sim.dispose();
      return out;
    };
    const plain = await one(false), unb = await one(true);
    const ok = plain.quickstep === true && plain.fell && unb.zone === true && unb.quickstep === true && unb.fell && unb.resisted.length === 0 && plain.poss && unb.poss;
    return { ok, noZone: plain, unbreakable: unb };
  },

  // UNBREAKABLE's immunity ('failedStealAnkle') against what actually knocks a LOCK down in play. The only source of
  // that cause is JACKPOT's failed steal, and it knocks down the JACKPOT stealer himself (jackpot/index.js), never the
  // carrier; a Zone's statuses stay on their own athlete. So a LOCK can only ever meet it through the street engine's
  // own failed reach + crossover (contact/commit.js, defense/moves.js: instability -> p.fall), which is no status at all.
  // This shows both halves: (a) a real JACKPOT steal crossed up by a LOCK carrier knocks down the JACKPOT, not the
  // LOCK; (b) a LOCK on UNBREAKABLE knocked off balance by the engine (the same instability as a failed reach that got
  // crossed) falls exactly like one without it. Expected by lock.md / directive s.12 ("Unbreakable should prevent
  // ordinary failed-steal ankle breaks"): (b) should not fall. REPRO of a QA finding: see docs/anime/qa.md.
  async unbreakableReachable() {
    // (a) a LOCK carrier on UNBREAKABLE making a dribble move as a JACKPOT steal comes (kept 4.6 ft off, out of reach,
    // as jackpot.test stealCrossed does): who goes down, and does anyone resist?
    const a = await (async () => {
      const c = await court({ seed: 5, you: { style: 'jackpot', ball: false, fw: 25 }, others: [{ name: 'Lock', style: 'lock', fw: 20, team: 1, ball: true }] });
      const { sim, L, P } = c, you = P.you, q = P.Lock;
      const z = await zoneNow(L, q);
      const keep = () => { const dx = q.pos.x - you.pos.x, dy = q.pos.y - you.pos.y, l = Math.hypot(dx, dy) || 1; q.pos.x = you.pos.x + dx / l * 4.6; q.pos.y = you.pos.y + dy / l * 4.6; q.vel.x = 0; q.vel.y = 0; };
      sim.world.stages.splice(sim.world.stages.indexOf(L.stage), 0, keep);
      const resist = events(L, 'status:resist'), downs = events(L, 'status:apply', (e) => e.status?.cause === 'failedStealAnkle');
      const st = L.activate(you, 'a2', {});
      sim.run(0.08); q.db.hist.push({ name: 'crossover', src: 'test', t: q.time });
      sim.run(0.8);
      const out = { zone: z.ok || z.reason, steal: st.ok || st.reason, failedStealAnkleOn: downs.map((e) => e.who?.name), resisted: resist.map((e) => `${e.who?.name}:${e.cause}`), lockDown: !!q.down };
      sim.dispose();
      return out;
    })();
    // (b) the engine's own off-balance fall (what a failed reach + a crossover does to a defender), with and without the Zone
    const fallOf = async (zone) => {
      const c = await court({ seed: 5, you: { style: null, fw: 30 }, others: [{ name: 'Lock', style: 'lock', fw: 20, team: 1 }] });
      const { sim, L, P } = c;
      if (zone) await zoneNow(L, P.Lock);
      sim.run(0.1);
      P.Lock.addInstability(1.1, { x: 1, y: 0 });
      let fell = false;
      sim.run(1, () => { if (P.Lock.down || P.Lock.bal?.state !== 'ok') fell = true; });
      const out = { zoneActive: !!P.Lock.anime.zone.active, fell };
      sim.dispose();
      return out;
    };
    const b0 = await fallOf(false), b1 = await fallOf(true);
    // (b) is the scope check after the F4 fix: UNBREAKABLE holds a LOCK up after his own missed reach (lock.test
    // unbreakableFailedReach, with a real swipe), not against any fall - a jolt with no swipe still drops him, Zone or not
    const ok = a.failedStealAnkleOn.length > 0 && a.failedStealAnkleOn.every((n) => n !== 'Lock') && b0.fell && b1.zoneActive && b1.fell;
    return { ok, scope: 'failed reach only (lock.unbreakableFailedReach); a no-swipe jolt still drops him', a_failedStealVictims: a, b_engineFall: { noZone: b0, unbreakable: b1 } };
  },

  // JACKPOT LUCKY PULL vs SNIPER PERFECT ARC in the air (directive s.12: "Lucky Pull may recover eligible airborne
  // shots"): the pulled shot is judged a miss, JACKPOT ends with it, one ball before and after
  async luckyPullVsPerfectArc() {
    return withDev(async () => {
      const c = await court({ seed: 17, you: { style: 'jackpot', ball: false, fw: 10, side: 14 }, others: [{ name: 'Sniper', style: 'sniper', fw: 24, team: 1, ball: true, brain: () => ({ hold: true }) }] });
      const { sim, L, E, P, W } = c, s = P.Sniper, you = P.you;
      // (ALL IN needs the ball: start it with a borrowed ball, then hand it back)
      E.steal(s, you, { anyPhase: true }); sim.frame();
      const aw = await awakenNow(L, you); sim.run(0.2);
      L.dev.force(you, JP.dice, 'pull'); L.activate(you, 'a1', {}); sim.run(DICE.roll + 0.1);
      sim.frame(); E.steal(you, s, { anyPhase: true }); sim.run(0.3);
      c.put(s, 24, 0);
      sim.run(0.2);
      const pullSlot = L.state(you).slots.a1?.followup?.id;
      const J = judgedOf(sim, s);
      const arc = L.activate(s, 'a1');
      sim.until(() => sim.balls.some((b) => b.shot && b.by === s && !b.shot.judged && b.z > 12), 3);
      const n0 = sim.balls.length + sim.world.athletes.filter((a) => a.ball).length;
      const pull = L.activate(you, 'a1', {});
      const got = sim.until(() => !!you.ball, 3);
      sim.run(1);
      const n1 = sim.balls.length + sim.world.athletes.filter((a) => a.ball).length;
      const out = { awaken: aw.ok || aw.reason, pullSlot, arc: arc.ok || arc.reason, pull: pull.ok || pull.reason, jackpotHas: got && !!you.ball, judged: J.n, made: J.made, balls: [n0, n1], poss: W.ok() };
      sim.dispose();
      return { ok: out.pullSlot === JP.pull && out.arc === true && out.pull === true && out.jackpotHas && out.made !== true && out.judged <= 1 && n0 === 1 && n1 === 1 && out.poss, ...out };
    });
  },

  // JACKPOT STEAL on a carrier who is not straight ahead: REPRO of a QA finding (docs/anime/qa.md F1). The tracking dash
  // (34 ft/s) is cut when it is "there", but engine.stopDrive leaves the body coasting at its top sprint, so it runs
  // into the carrier: the stealer falls (the run is 'interrupted', the 20 s whiff cooldown), the carrier often falls
  // too and the ball goes loose. jackpot.md: the steal either takes the ball, misses, or crosses you up; it never
  // knocks both of you over. CLAMPS from the same spots lands every time (checked in the same sweep). Any carrier
  // (any Style) is hit by it; here a plain idle one, the stealer at 4-8 ft, 1-3 ft off his line.
  async stealCrashesCarrier() {
    const rows = [];
    for (const [d, side] of [[4, 1], [5, 1], [5, 3], [8, 3], [4, 0], [10, 0]]) {
      const c = await court({ seed: 1, you: { style: 'jackpot', ball: false, fw: 20 + Math.sqrt(d * d - side * side), side }, others: [{ name: 'Carrier', fw: 20, team: 1, ball: true }] });
      const { sim, L, P } = c;
      const res = events(L, 'ability:resolve', (e) => e.who === P.you && e.ok !== false), fails = events(L, 'ability:fail', (e) => e.who === P.you);
      const fell = new Set();
      const r = L.activate(P.you, 'a2');
      sim.run(1.2, () => { for (const a of sim.world.athletes) if (a.down) fell.add(a.name); });
      rows.push({ d, side, started: r.ok || r.reason, result: fails[0]?.reason || (res[0] ? 'stolen' : null), cooldown: r3(L.state(P.you).slots.a2.cd), fell: [...fell], holder: sim.world.athletes.find((a) => a.ball)?.name || null, poss: c.W.ok() });
      sim.dispose();
    }
    const ok = rows.every((r) => r.started === true && r.poss && r.fell.length === 0 && r.result !== 'interrupted');
    return { ok, rows };
  },

  // ================================================================ 3. simultaneous resolution against one ball
  // two JACKPOT steals on one carrier, pressed in the same frame: one owner at most; the same seed, the same winner.
  // (It also needs one of them to land: today both crash into the carrier and fall - finding F1, stealCrashesCarrier.)
  async simulTwoSteals() {
    const one = async (seed, lay) => {
      const [a0, b0] = lay === 'through' ? [[23.2, 0.8], [16.8, -0.8]] : [[20.5, 3.4], [20.5, -3.4]];
      const c = await court({ seed, you: { style: 'jackpot', ball: false, fw: a0[0], side: a0[1] }, others: [{ name: 'JP2', style: 'jackpot', fw: b0[0], side: b0[1], team: 0 }, { name: 'Carrier', fw: 20, team: 1, ball: true }] });
      const { sim, L, P, W } = c;
      const res = events(L, 'ability:resolve'), fails = events(L, 'ability:fail');
      let changes = 0; L.bus.on('possession', () => changes++);
      const a = L.activate(P.you, 'a2'), b = L.activate(P.JP2, 'a2');
      sim.run(1.2);
      const holder = sim.world.athletes.find((q) => q.ball)?.name || null;
      const out = { seed, lay, started: [a.ok, b.ok], holder, fell: [!!P.you.down || L.status.hasFlag(P.you, 'fallen'), !!P.JP2.down], resolved: res.filter((e) => e.ok !== false).map((e) => e.who.name), fails: fails.map((e) => `${e.who.name}:${e.reason}`), changes, poss: W.ok() };
      sim.dispose();
      return out;
    };
    const rows = [];
    for (const lay of ['through', 'sides']) for (const seed of [1, 2, 3]) { const a = await one(seed, lay), b = await one(seed, lay); rows.push({ ...a, same: JSON.stringify(a) === JSON.stringify(b) }); }
    const ok = rows.every((r) => r.started[0] && r.started[1] && r.poss && r.same && r.changes <= 1) && rows.some((r) => r.resolved.length === 1);
    return { ok, rows };
  },

  // a JACKPOT steal on a SNIPER who presses PERFECT ARC: the steal pressed 0..50 frames after the arc. One ball, the
  // shot judged at most once and never scored after a steal; each case twice: the same outcome
  async simulStealVsRelease() {
    return withDev(async () => {
      const one = async (lag) => {
        const c = await court({ seed: 19, you: { style: 'jackpot', ball: false, fw: 23 }, others: [{ name: 'Sniper', style: 'sniper', fw: 20, side: 0, team: 1, ball: true, brain: () => ({ hold: true }) }] });
        const { sim, L, P, W } = c, s = P.Sniper;
        c.put(P.you, 18.5, 1.6, 0);
        sim.run(0.1);
        const J = judgedOf(sim, s);
        let k = 0, st = null;
        const arc = L.activate(s, 'a1');
        sim.run(3.5, () => { if (k++ === lag) st = L.activate(P.you, 'a2'); });
        const out = { lag, arc: arc.ok || arc.reason, steal: st ? st.ok || st.reason : null, jackpotHas: !!P.you.ball, judged: J.n, made: J.made, poss: W.ok() };
        sim.dispose();
        return out;
      };
      const rows = [];
      for (const lag of [0, 6, 12, 24, 36, 50]) { const a = await one(lag), b = await one(lag); rows.push({ ...a, same: JSON.stringify(a) === JSON.stringify(b) }); }
      const ok = rows.every((r) => r.arc === true && r.poss && r.same && r.judged <= 1 && !(r.jackpotHas && r.made));
      return { ok, rows };
    });
  },

  // LOCK INTERCEPT and a JACKPOT STEAL both going for the same ordinary pass in the air
  async simulInterceptVsSteal() {
    const one = async (seed, lag) => {
      const c = await court({ seed, you: { style: 'jackpot', ball: false, fw: 18, side: -3 }, others: [{ name: 'Lock', style: 'lock', fw: 20, side: 3, team: 0 }, { name: 'Passer', fw: 34, team: 1, ball: true }, { name: 'Rcv', fw: 8, team: 1 }] });
      const { sim, L, E, P, W } = c;
      const ints = events(L, 'ball:intercept');
      const lr = L.activate(P.Lock, 'a1');
      E.pass(P.Passer, P.Rcv, 'normal');
      let k = 0, st = null;
      sim.run(2.5, () => { if (!st && sim.balls.some((b) => b.why === 'pass') && k++ >= lag) st = L.activate(P.you, 'a2'); });
      const holder = sim.world.athletes.find((q) => q.ball)?.name || null;
      const out = { seed, lag, read: lr.ok || lr.reason, steal: st ? st.ok || st.reason : null, holder, intercepts: ints.length, poss: W.ok() };
      sim.dispose();
      return out;
    };
    const rows = [];
    for (const [seed, lag] of [[1, 0], [2, 3], [3, 8]]) { const a = await one(seed, lag), b = await one(seed, lag); rows.push({ ...a, same: JSON.stringify(a) === JSON.stringify(b) }); }
    const ok = rows.every((r) => r.read === true && r.poss && r.same && r.holder != null);
    return { ok, rows };
  },

  // JACKPOT STEAL (one team) and LUCKY PULL (the other) on the same loose ball in the same frame (directive s.12 example)
  async simulPullVsSteal() {
    return withDev(async () => {
      const one = async (seed) => {
        const c = await court({ seed, you: { style: 'jackpot', ball: true, fw: 40 }, others: [{ name: 'Thief', style: 'jackpot', fw: 14, side: 2, team: 1 }, { name: 'Dropper', fw: 20, team: 2, ball: false }] });
        const { sim, L, E, P, W } = c;
        const aw = await awakenNow(L, P.you); sim.run(0.2);
        L.dev.force(P.you, JP.dice, 'pull'); L.activate(P.you, 'a1', {}); sim.run(DICE.roll + 0.1);
        // the ball to the Dropper, then loose at his feet
        sim.frame(); E.steal(P.you, P.Dropper, { anyPhase: true }); sim.run(1.2);   // (the ball comes to his hands first)
        E.dropBall(P.Dropper, { vx: 0, vy: 0, vz: 3 }, 'loose');
        sim.run(0.25);
        const pull = L.activate(P.you, 'a1', {}), steal = L.activate(P.Thief, 'a2');
        sim.run(2.5);
        const holder = sim.world.athletes.find((q) => q.ball)?.name || null;
        const out = { seed, awaken: aw.ok, pull: pull.ok || pull.reason, steal: steal.ok || steal.reason, holder, balls: sim.balls.length + sim.world.athletes.filter((q) => q.ball).length, poss: W.ok() };
        sim.dispose();
        return out;
      };
      const rows = [];
      for (const seed of [1, 2, 3]) { const a = await one(seed), b = await one(seed); rows.push({ ...a, same: JSON.stringify(a) === JSON.stringify(b) }); }
      const ok = rows.every((r) => r.pull === true && r.steal === true && r.poss && r.same && r.balls === 1);
      return { ok, rows };
    });
  },

  // ================================================================ 4. determinism: a mixed 3v3, the same seed twice
  async determinism3v3() {
    return withDev(async () => {
      const styles = { home: ['jackpot', 'sniper', 'lock'], away: ['flash', 'jackpot', 'lock'] };
      const sig = async (seed) => {
        const T = await teamGame({ size: 3, seed, styles });
        const rolls = []; T.L.bus.on('slot:roll', (e) => rolls.push(`${e.who?.name}:${e.key}=${e.value}`));
        let rt = 0;
        T.sim.run(60, () => { if ((rt += DT) > 12) { rt = 0; for (const q of T.g.players) T.L.dev.refill(q, 'both'); } }, { stopAtOver: false });
        const s = { decisions: JSON.stringify(T.ai.decisions), n: T.ai.decisions.length, rolls: rolls.join(' '), score: `${T.g.score.home}-${T.g.score.away}`, pos: T.sim.world.athletes.map((a) => `${a.pos.x.toFixed(4)},${a.pos.y.toFixed(4)}`).join(' ') };
        T.done();
        return s;
      };
      const a = await sig(61), b = await sig(61), c = await sig(62);
      const same = a.decisions === b.decisions && a.pos === b.pos && a.rolls === b.rolls && a.score === b.score;
      return { ok: same && a.n > 10 && c.decisions !== a.decisions, decisions: a.n, rolls: a.rolls.split(' ').length, score: a.score, same, otherSeed: { decisions: c.n, score: c.score, differs: c.decisions !== a.decisions } };
    });
  },

  // ================================================================ 5. performance: a 3v3, every Style, everyone awake and in the Zone
  async perf3v3() {
    return withDev(async () => {
      const T = await teamGame({ size: 3, seed: 71, styles: { home: ['jackpot', 'sniper', 'lock'], away: ['flash', 'sniper', 'lock'] } });
      const { sim, g, L } = T;
      const W = watch(sim, () => g);
      sim.run(1);
      const wake = () => { for (const q of g.players) { L.dev.refill(q, 'both'); L.activate(q, 'zone'); L.activate(q, 'awaken'); } };
      wake();
      const ms = [];
      let rt = 0, awake = 0, zoned = 0, n = 0;
      const now = () => (globalThis.performance?.now ? performance.now() : Date.now());
      for (let f = 0; f < 60 * 60; f++) {
        const t0 = now();
        sim.frame(DT);
        ms.push(now() - t0);
        if ((rt += DT) > 8) { rt = 0; wake(); }
        if (f % 30 === 0) { n++; awake += g.players.filter((q) => q.anime?.awaken?.active).length; zoned += g.players.filter((q) => q.anime?.zone?.active).length; }
      }
      ms.sort((a, b) => a - b);
      const mean = ms.reduce((s, x) => s + x, 0) / ms.length, p95 = ms[Math.floor(ms.length * 0.95)], p99 = ms[Math.floor(ms.length * 0.99)], max = ms[ms.length - 1];
      const out = { frames: ms.length, msMean: r3(mean), msP95: r3(p95), msP99: r3(p99), msMax: r3(max), avgAwake: r3(awake / n), avgZone: r3(zoned / n), layerErrors: L.errors.length, aiErrors: T.ai.errors.length, poss: W.sum(), score: `${g.score.home}-${g.score.away}` };
      T.done();
      // headless sim only (no drawing): a sixth of a 60 fps frame on average, and no frame over a whole one
      return { ok: mean < 2.8 && p99 < 16.7 && out.layerErrors === 0 && out.aiErrors === 0 && W.ok() && out.avgAwake > 1, ...out };
    });
  },

  // ================================================================ 6. cinematics (the sim side; the page check is in qa.md)
  // two Awakenings in the same frame (LOCK and FLASH, 1v1), then the page's cinematic freeze (hooks.freeze -> 0 and
  // layer.paused) for 4 s: nothing moves, every press is refused 'cinematic', and play resumes and keeps scoring
  async cineTwoAwakenings() {
    return withDev(async () => {
      await hints();
      const sim = await makeSim({ seed: 81, you: { style: 'lock' }, opp: { style: 'flash' } });
      const ai = aiFor(sim, () => sim.match, 81);
      const L = sim.layer, W = watch(sim);
      sim.until(() => sim.match.phase === 'live', 8);
      const starts = events(L, 'awaken:start');
      L.dev.refill(sim.you, 'awaken'); L.dev.refill(sim.opp, 'awaken');
      const a = L.activate(sim.you, 'awaken'), b = L.activate(sim.opp, 'awaken');
      sim.frame(DT);
      const bothAwake = [!!sim.you.anime.awaken.active, !!sim.opp.anime.awaken.active];
      // the page: playCine on 'awaken:start' freezes the sim and pauses the layer while it plays (the second replaces the first)
      let cine = 0;
      const freeze = () => (cine > 0 ? 0 : 1);
      sim.hooks.freeze.push(freeze);
      L.paused = () => cine > 0;
      cine = 4;
      const t0 = sim.world.time, pos0 = sim.world.athletes.map((p) => `${p.pos.x},${p.pos.y}`).join(' ');
      const during = [];
      for (let f = 0; f < 4 * FPS; f++) { sim.frame(DT); cine -= DT; if (f === 30) for (const p of [sim.you, sim.opp]) during.push(L.activate(p, 'a1').reason); }
      const frozen = sim.world.time === t0 && sim.world.athletes.map((p) => `${p.pos.x},${p.pos.y}`).join(' ') === pos0;
      cine = 0;
      const s0 = sim.match.score.human + sim.match.score.ai;
      let phases = new Set();
      sim.run(30, () => { phases.add(sim.match.phase); }, { stopAtOver: false });
      const s1 = sim.match.score.human + sim.match.score.ai;
      const out = { awaken: [a.ok || a.reason, b.ok || b.reason], starts: starts.length, bothAwake, frozen, refusedDuring: during, resumedPoints: s1 - s0, phases: [...phases], layerErrors: L.errors.length, aiErrors: ai.errors.length, poss: W.ok() };
      ai.dispose(); sim.dispose();
      return { ok: a.ok && b.ok && starts.length === 2 && bothAwake[0] && bothAwake[1] && frozen && during.every((r) => r === 'cinematic') && out.resumedPoints > 0 && out.layerErrors === 0 && out.aiErrors === 0 && out.poss, ...out };
    });
  },

  // a cinematic freeze in the middle of a 3v3 (as the page does for an Awakening): play resumes, keeps scoring, the
  // Awakening's 30 s don't run while frozen
  async cineTeamGame() {
    return withDev(async () => {
      const T = await teamGame({ size: 3, seed: 91, styles: { home: ['sniper', 'lock', 'jackpot'], away: ['flash', 'jackpot', 'sniper'] } });
      const { sim, g, L } = T, W = watch(sim, () => g);
      sim.run(10, null, { stopAtOver: false });
      sim.until(() => L.engine.isLive() && !g.isOver, 15);
      const who = g.players.find((q) => L.styleOf(q)?.id === 'lock');
      L.dev.refill(who, 'awaken');
      let cine = 0;
      sim.hooks.freeze.push(() => (cine > 0 ? 0 : 1));
      L.paused = () => cine > 0;
      L.bus.on('awaken:start', () => { if (!cine) cine = 4; });
      const a = L.activate(who, 'awaken');
      const left0 = who.anime.awaken.left, t0 = sim.world.time;
      for (let f = 0; f < 4 * FPS + 2; f++) { sim.frame(DT); cine = Math.max(0, cine - DT); }
      const left1 = who.anime.awaken.left, t1 = sim.world.time;
      const s0 = g.score.home + g.score.away;
      sim.run(40, null, { stopAtOver: false });
      const s1 = g.score.home + g.score.away;
      const out = { awaken: a.ok || a.reason, leftBefore: r3(left0), leftAfterFreeze: r3(left1), simAdvancedInFreeze: r3(t1 - t0), resumedPoints: s1 - s0, layerErrors: L.errors.length, aiErrors: T.ai.errors.length, poss: W.ok() };
      T.done();
      return { ok: a.ok && out.simAdvancedInFreeze < 0.05 && Math.abs(left1 - left0) < 0.05 && out.resumedPoints > 0 && out.layerErrors === 0 && out.aiErrors === 0 && out.poss, ...out };
    });
  },
};

// (for a scratch debugger)
export const helpers = { court, teamGame, pairGame, teamRun, watch, events, domeCase };
