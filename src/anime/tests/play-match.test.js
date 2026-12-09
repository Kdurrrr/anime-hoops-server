// The match flow (A7; directive §5, §31, §35 match integrity; docs/anime/play-match.md): the state machine, the initial
// possession, the restart after a score (the scored-on team's ball), the clock and the buzzer, ties, caps, clear-back on
// the half court only, the walls, a clean world after every mode, and an AI-only 5v5 with one ball and one holder.
//   node tools/anime-test.mjs play-match
// The ball / pass / shoot modules may still be stubs: the flow is driven directly (play.match.scored, a world
// 'judged' event put in the frame, the engine's own exact shot) where a real possession would be too thin.
import { makeSim } from './harness.js';
import { P, entry, validate, keys, isProvisional } from '../parity/index.js';
import { EV, POSS } from '../play/contracts.js';
import { registerAction, unregisterAction } from '../play/actions.js';
import { STATES } from '../play/match.js';
import { MODES, rules } from '../play/modes.js';
import { Ball } from '../../rig.js';
import { ARENA_COLLIDERS } from '../arena.js';

const NO_STOP = { stopAtOver: false };
const IDLE = { read: () => ({ dir: { x: 0, y: 0 }, moves: [], arrows: [] }) };
const idleBrain = () => IDLE;
const near = (a, b, tol = 1e-6) => Math.abs(a - b) <= tol;

async function withSim(opts, fn) { const sim = await makeSim(opts); try { return await fn(sim); } finally { sim.dispose(); } }
// a practice sim (you idle) with a match of `mode` started on it, everyone idle unless `ai`
async function withMatch(mode, fn, { seed = 5, rules: R = {}, ai = false, walls } = {}) {
  return withSim({ seed, mode: 'practice', you: { brain: ai ? 'ai' : 'idle' }, play: true }, async (sim) => {
    const m = sim.play.match.start({ mode, sim, rules: R, brainFor: ai ? undefined : idleBrain, walls });
    sim.match = m;
    try { return await fn(sim, m); } finally { m?.stop(); sim.match = null; }
  });
}
function listen(sim, prefix = EV.MATCH) {
  const got = [];
  const bus = sim.layer.bus, emit0 = bus.emit.bind(bus);
  bus.emit = (type, payload) => { if (String(type).startsWith(prefix)) got.push({ type, ...payload }); return emit0(type, payload); };
  got.off = () => { bus.emit = emit0; };
  return got;
}
const toLive = (sim, m) => sim.until(() => m.state === 'live', 5);
// one game ball at most, one holder at most
const oneBall = (sim, m) => sim.holders().length + sim.balls.filter((b) => m.ownsBall(b)).length <= 1 && sim.holders().length <= 1;
// a made shot by p, the way the world reports it (a 'judged' event in this frame, read by match.update)
function judgedMade(sim, p, rec) {
  const ev = { k: 'judged', made: true, by: p, rec, b: null, t: sim.world.time };
  const f = () => { Array.prototype.push.call(sim.world.events, ev); sim.hooks.substep.splice(sim.hooks.substep.indexOf(f), 1); };
  sim.hooks.substep.push(f);
  sim.frame();
}

export const tests = {
  // prep (intro, clock not running) -> tip -> live; every transition on the bus; the engine phase per state
  async stateSequence() {
    return withMatch('5v5', async (sim, m) => {
      const got = listen(sim);
      const prep = { state: m.state, phase: m.phase, clock: m.clock, canCatch: m.canCatch(sim.you) };
      sim.run(P('match.intro') - 0.1, null, NO_STOP);
      const stillPrep = m.state === 'prep' && m.clock === P('match.clock');
      toLive(sim, m);
      const live = { state: m.state, phase: m.phase, canCatch: m.canCatch(sim.you), held: sim.holders().length };
      sim.run(1, null, NO_STOP);
      got.off();
      const seq = m.history.map((h) => h.state).join(',');
      const ok = prep.state === 'prep' && prep.phase === 'dead' && !prep.canCatch && stillPrep && seq === 'prep,tip,live'
        && live.phase === 'live' && live.canCatch && live.held === 1 && near(m.clock, P('match.clock') - 1, 0.05)
        && got.map((g) => g.type).join(',') === 'match:tip,match:live' && STATES.includes('rematch') && m.players.length === 10 && sim.world.match === m;
      return { ok, prep, live, seq, clock: m.clock, events: got.map((g) => g.type) };
    });
  },

  // the first ball: a team's slot 0 at its spawn spot; seeded (same seed same team), 'home' / 'away' by rule
  async initialPossession() {
    const first = async (seed, R = {}) => withMatch('5v5', async (sim, m) => { toLive(sim, m); const h = sim.holders()[0]; return { team: m.teamOf(h), slot: m.teams[m.teamOf(h)].indexOf(h), poss: m.possTeam }; }, { seed, rules: R });
    const a = await first(3), b = await first(3), home = await first(3, { startPoss: 'home' }), away = await first(3, { startPoss: 'away' });
    const seeds = [];
    for (const s of [1, 2, 4, 6]) seeds.push((await first(s)).team);
    const ok = a.team === b.team && a.slot === 0 && a.poss === a.team && home.team === 0 && away.team === 1 && P('match.startPoss') === 'random' && new Set([...seeds, a.team]).size === 2;
    return { ok, a, home, away, seeds };
  },

  // a basket: score, a dead ball for match.scoreReset s (nobody catches, actions refused), then the scored-on team's
  // slot 0 has the one ball, everybody back in formation; make-it-take-it (afterScore 'scorer') keeps it.
  // (The rule without the inbound, rules.inbound 'off': half courts and 1v1 play it; the inbound has its own tests.)
  async afterScoreRestart() {
    const run = (R) => withMatch('5v5', async (sim, m) => {
      toLive(sim, m);
      const h = sim.holders()[0], team = m.teamOf(h);
      // walk the holder off his spot so the reposition shows
      h.pos.x += 7; h.pos.y += 5;
      const r = sim.play.match.scored({ by: h, pts: 2, hoop: m.hoopOf(h), rec: { by: h, pts: 2 } });
      const dead = { state: m.state, phase: m.phase, canCatch: m.players.some((p) => m.canCatch(p)), score: [...m.score] };
      sim.run(P('match.scoreReset') - 0.1, null, NO_STOP);
      const stillDead = m.state === 'scoreReset';
      sim.run(0.2, null, NO_STOP);
      const g = sim.holders()[0], gt = m.teamOf(g);
      const spot = sim.play.court.place(m.attack[1 - gt], ...P('match.spawn.full')[5][0]);
      return { r, team, dead, stillDead, gt, slot: m.teams[gt].indexOf(g), state: m.state, oneBall: oneBall(sim, m), atSpot: Math.hypot(g.pos.x - spot.x, g.pos.y - spot.y), seq: m.history.map((x) => x.state).join(',') };
    }, { rules: { inbound: 'off', ...R } });
    const a = await run({}), b = await run({ afterScore: POSS.SCORER });
    const ok = a.r.ok && a.r.pts === 2 && a.dead.state === 'scoreReset' && a.dead.phase === 'dead' && !a.dead.canCatch && a.stillDead
      && a.gt === 1 - a.team && a.slot === 0 && a.state === 'live' && a.oneBall && a.atSpot < 1.5 && a.seq.endsWith('live,scoreReset,restart,live')
      && b.gt === b.team && P('match.afterScore') === POSS.SCORED_ON;
    return { ok, casual: a, makeItTakeIt: { team: b.team, gt: b.gt } };
  },

  // the 2 / 3 is where the ball left the hand (noteRelease stamps it), counted once per shot, also from a world event
  async scoreAtRelease() {
    return withMatch('5v5', async (sim, m) => {
      toLive(sim, m);
      const h = sim.holders()[0], hoop = m.hoopOf(h), C = sim.play.court;
      const three = C.place(hoop, 26 / 94, 0), two = C.place(hoop, 15 / 94, 0), corner = { x: hoop.x + hoop.dir * 2, y: hoop.y + 22.4 };
      const cls = { three: sim.play.match.classify(h, three.x, three.y).pts, two: sim.play.match.classify(h, two.x, two.y).pts, corner: sim.play.match.classify(h, corner.x, corner.y).pts };
      // released from deep (3), the engine's own rec said 2 (as a landing inside would): the release wins
      const rec = { by: h, pts: 2, hoop };
      const stamp = sim.play.match.noteRelease(h, { rec, x: three.x, y: three.y });
      judgedMade(sim, h, rec);
      const after1 = [...m.score];
      // the same shot reported again (the judge twice, a finish calling scored): nothing more
      const again = sim.play.match.scored({ by: h, rec });
      const team = m.teamOf(h);
      return { ok: cls.three === 3 && cls.two === 2 && cls.corner === 3 && stamp.pts === 3 && rec.matchPts === 3 && after1[team] === 3 && !again.ok && m.score[team] === 3 && entry('match.scorePos').ev === 'community', cls, after1, again };
    });
  },

  // the clock runs out: results (phase 'over'); the winner by score; a tie stands (draw) unless overtime 'sudden'
  async timerAndTies() {
    const end = (R, pts) => withMatch('3v3', async (sim, m) => {
      toLive(sim, m);
      if (pts) sim.play.match.scored({ by: m.teams[0][0], pts, hoop: m.attack[0], rec: { by: m.teams[0][0] } });
      sim.until(() => m.state === 'live', 4);
      m.clock = 0.5;
      sim.run(1, null, NO_STOP);
      const s1 = { state: m.state, phase: m.phase, winner: m.winner(), over: m.hudState().over, clock: m.clockText() };
      let s2 = null;
      if (m.state === 'live' && m.sudden) {
        sim.play.match.scored({ by: m.teams[1][0], pts: 2, hoop: m.attack[1], rec: { by: m.teams[1][0] } });
        s2 = { state: m.state, winner: m.winner(), score: [...m.score] };
      }
      const rm = m.rematch();
      const s3 = { state: m.state, score: [...m.score], clock: m.clock };
      return { s1, s2, rm: rm.ok, s3 };
    }, { rules: R });
    const win = await end({}, 2), tie = await end({}, 0), sudden = await end({ overtime: 'sudden' }, 0);
    const ok = win.s1.state === 'results' && win.s1.phase === 'over' && win.s1.winner === 0 && win.s1.clock === '0:00'
      && tie.s1.state === 'results' && tie.s1.winner === null && tie.s1.over.tie
      && sudden.s1.state === 'live' && sudden.s2?.state === 'results' && sudden.s2.winner === 1
      && win.rm && win.s3.state === 'prep' && win.s3.score.join() === '0,0' && win.s3.clock === P('match.clock');
    return { ok, win, tie, sudden };
  },

  // a shot in the air at 0:00 (released before the buzzer) decides it: 'ending' waits for the judge; a make counts
  async buzzerBeater() {
    const run = (make) => withMatch('5v5', async (sim, m) => {
      toLive(sim, m);
      const h = sim.holders()[0], team = m.teamOf(h), hoop = m.hoopOf(h);
      // the ball up in the air over the court (a shot not judged yet: it comes down far from the rim and is a miss
      // unless the judge says made first)
      const r = sim.layer.engine.dropBall(h, { vx: 0, vy: 0, vz: 0 }, 'shot');
      const b = r.ball; b.z = 40; b.vz = 0; b.shot = { by: null, hoop, dir: { x: hoop.dir, y: 0 }, judged: false, pts: 3 };
      m.clock = 0.01;
      sim.frame();
      const ending = { state: m.state, phase: m.phase };
      if (make) { const rec = b.shot; rec.judged = true; judgedMade(sim, h, rec); }
      sim.run(3, null, NO_STOP);
      const L = m.log.at(-1);
      return { ending, state: m.state, score: m.score[team], log: L ? { pts: L.pts, buzzer: L.buzzer } : null, seq: m.history.map((x) => x.state).join(',') };
    });
    const made = await run(true), missed = await run(false);
    const ok = made.ending.state === 'ending' && made.ending.phase === 'dead' && made.state === 'results' && made.score === 3 && made.log?.buzzer === true
      && missed.ending.state === 'ending' && missed.state === 'results' && missed.score === 0 && P('match.buzzer') === 'release';
    return { ok, made, missed };
  },

  // a score cap (ranked 1v1: first to 5) and a mercy rule end it at once; casual has neither
  async capsAndMercy() {
    const capped = await withMatch('ranked1v1', async (sim, m) => {
      toLive(sim, m);
      const p = m.teams[0][0];
      // ranked 1v1 is half court with clear-back: score from a cleared possession
      for (let i = 0; i < 2; i++) { sim.play.match.scored({ by: p, pts: 2, rec: { by: p } }); sim.until(() => m.state === 'live', 4); m.possTeam = 0; m.needClear = [false, false]; }
      const before = m.state;
      sim.play.match.scored({ by: p, pts: 1, rec: { by: p } });
      return { before, state: m.state, score: [...m.score], winner: m.winner(), abilities: m.rules.abilities, half: m.halfCourt };
    });
    const mercy = await withMatch('3v3', async (sim, m) => { toLive(sim, m); sim.play.match.scored({ by: m.teams[1][0], pts: 3, hoop: m.attack[1], rec: { by: m.teams[1][0] } }); return { state: m.state, winner: m.winner() }; }, { rules: { mercy: 3 } });
    const casual = rules('5v5');
    const ok = capped.before === 'live' && capped.state === 'results' && capped.winner === 0 && capped.score[0] === 5 && !capped.abilities && capped.half
      && mercy.state === 'results' && mercy.winner === 1 && casual.scoreTo === 0 && casual.mercy === 0 && casual.clock === 440;
    return { ok, capped, mercy, casual: { scoreTo: casual.scoreTo, mercy: casual.mercy } };
  },

  // half court: a team that gets the ball by a steal / rebound must take it past the arc before it can finish or
  // score; an uncleared basket counts 0 and the ball goes over. Never on a full court (even when asked)
  async clearBackHalfCourtOnly() {
    const half = await withMatch('ranked2v2', async (sim, m) => {
      toLive(sim, m);
      const h = sim.holders()[0], t = m.teamOf(h), thief = m.teams[1 - t][1] || m.teams[1 - t][0];
      // a steal (driven directly: the defense module may be a stub)
      h.ball = null; thief.ball = new Ball(thief.pos.x, thief.pos.y); thief.ball.z = 3.5;
      const hoop = m.attack[1 - t];
      thief.pos.x = hoop.x + hoop.dir * 10; thief.pos.y = hoop.y;
      sim.frame();
      const must = { need: m.needClear[1 - t], fin: sim.play.match.canFinish(thief).reason, hud: m.hudState().needClear };
      const r0 = sim.play.match.scored({ by: thief, pts: 2, rec: { by: thief } });
      const s0 = m.score[1 - t];
      sim.until(() => m.state === 'live', 4);
      const backTo = m.teamOf(sim.holders()[0]);
      // now a possession for team 1-t that is cleared: steal again, walk past the arc, then score
      const g = sim.holders()[0]; g.ball = null; thief.ball = new Ball(thief.pos.x, thief.pos.y);
      thief.pos.x = hoop.x + hoop.dir * 27; thief.pos.y = hoop.y;
      sim.frame();
      const cleared = !m.needClear[1 - t] && sim.play.match.canFinish(thief).ok;
      const r1 = sim.play.match.scored({ by: thief, pts: 2, rec: { by: thief } });
      return { must, r0: r0.reason, s0, backTo, t, cleared, r1: r1.pts, s1: m.score[1 - t] };
    });
    const full = await withMatch('5v5', async (sim, m) => {
      toLive(sim, m);
      const h = sim.holders()[0], t = m.teamOf(h), thief = m.teams[1 - t][0];
      h.ball = null; thief.ball = new Ball(thief.pos.x, thief.pos.y);
      sim.frame();
      return { clearBack: m.rules.clearBack, need: m.needClear[1 - t], fin: sim.play.match.canFinish(thief).ok };
    }, { rules: { clearBack: true } });
    const ok = half.must.need && half.must.fin === 'not cleared' && half.must.hud && half.r0 === 'not cleared' && half.s0 === 0 && half.backTo === half.t
      && half.cleared && half.r1 === 2 && half.s1 === 2 && !full.clearBack && !full.need && full.fin;
    return { ok, half, full };
  },

  // tall walls a parity distance past the lines contain the ball (no out of bounds): a ball thrown at a sideline comes
  // back off the wall; the walls go in at start and the arena's own list is back after stop
  async wallsContain() {
    let after = null;
    const r = await withMatch('2v2', async (sim, m) => {
      toLive(sim, m);
      const C = sim.play.court, W = C.walls(), cols = C.wallColliders();
      const h = sim.holders()[0];
      // away from everybody, by the bottom sideline, thrown hard at the wall
      h.pos.x = C.mid().x; h.pos.y = C.bounds().y1 - 3;
      for (const q of m.players) if (q !== h) { q.pos.y = C.bounds().y0 + 5; }
      const d = sim.layer.engine.dropBall(h, { vx: 4, vy: 45, vz: 2 }, 'toss');
      const b = d.ball; let maxY = -Infinity, turned = false;
      h.pos.y = C.bounds().y0 + 8;                            // (out of its way)
      sim.run(1.5, () => { if (!sim.balls.includes(b)) return false; maxY = Math.max(maxY, b.y); if (b.vy < 0) turned = true; }, NO_STOP);
      return { on: C.wallsOn, walls: cols.filter((c) => c.wall).length, h: cols.find((c) => c.wall).h, inset: W.y1 - C.bounds().y1, maxY, wallY: W.y1, turned };
    });
    after = { on: (await withSim({ seed: 1, mode: 'practice', you: { brain: 'idle' }, play: true }, async (sim) => sim.play.court.wallsOn)) };
    const ok = r.on && r.walls === 4 && r.h === P('ball.wall.h') && near(r.inset, P('ball.wall.inset')) && r.maxY <= r.wallY + 0.01 && r.turned && after.on === false && ARENA_COLLIDERS.length > 0;
    return { ok, ...r, after };
  },

  // every mode starts and stops on one sim, leaving the world as it was: you alone, your look back, no ball, no match,
  // the arena's colliders back
  async modeSwitchClean() {
    return withSim({ seed: 9, mode: 'practice', you: { brain: 'idle' }, play: true }, async (sim) => {
      const you = sim.you, look0 = you.look, rows = [];
      for (const mode of ['5v5', '3v3', '2v2', '1v1', 'practice', 'ranked1v1', 'ranked2v2', 'ranked3v3']) {
        const m = sim.play.match.start({ mode, sim, brainFor: idleBrain }); sim.match = m;
        sim.run(P('match.intro') + 0.5, null, NO_STOP);
        const n = m.players.length, size = m.rules.size, live = m.state, teams = m.teams.map((t) => t.length);
        sim.play.match.stop(); sim.match = null;
        sim.run(0.2, null, NO_STOP);
        rows.push({ mode, n, size, teams, live, clean: sim.world.athletes.length === 1 && sim.world.athletes[0] === you && you.look === look0 && you.animeTeam === undefined && !you.ball && sim.balls.length === 0 && sim.world.match === null && !sim.play.court.wallsOn && sim.play.match.current() === null });
      }
      const ok = rows.every((r) => r.clean && r.live === 'live' && r.n === (r.mode === 'practice' ? 1 : 2 * r.size)) && MODES.length === rows.length;
      return { ok, rows };
    });
  },

  // an ability running through a score reset survives it; ordinary actions end at the restart
  async abilityAcrossScoreReset() {
    registerAction({ id: 't.m', requires: { live: false }, phases: [['a', 20]] });
    try {
      return await withMatch('2v2', async (sim, m) => {
        toLive(sim, m);
        const a = m.teams[0][0], b = m.teams[1][0];
        const r1 = sim.play.actions.occupy(a, 'tm', { phases: [['active', 20]], force: true });
        const r2 = sim.play.actions.start(b, 't.m', {}, { force: true });
        sim.play.match.scored({ by: a, pts: 2, hoop: m.attack[0], rec: { by: a } });
        sim.run(P('match.scoreReset') + 0.2, null, NO_STOP);
        const ok = r1.ok && r2.ok && m.state === 'live' && sim.play.actions.is(a, 'ability') && !sim.play.actions.is(b, 't.m');
        return { ok, r1: r1.ok, r2: r2.ok, state: m.state, ability: sim.play.actions.is(a, 'ability'), plain: sim.play.actions.is(b, 't.m') };
      });
    } finally { unregisterAction('t.m'); }
  },

  // a player leaves with the ball (it goes loose, nobody's) and another joins mid-match (observed on casual servers)
  async joinAndLeave() {
    return withMatch('3v3', async (sim, m) => {
      toLive(sim, m);
      const h = sim.holders()[0], t = m.teamOf(h);
      const r = m.leave(h);
      const loose = sim.balls.filter((b) => m.ownsBall(b)).length === 1 && !h.ball && m.teams[t].length === 2 && !m.isIn(h);
      const j = m.join(h, t);
      sim.run(1, null, NO_STOP);
      const ok = r.ok && loose && j.ok && m.teams[t].length === 3 && m.isIn(h) && oneBall(sim, m) && P('match.joinMidMatch') === true;
      return { ok, loose, sizes: m.teams.map((x) => x.length) };
    });
  },

  // the real path: an engine shot that can't miss (layer.engine.launchExact) goes in, the world judges it, the match
  // counts it once at its release value, and the scored-on team restarts
  async realShotScores() {
    return withMatch('2v2', async (sim, m) => {
      toLive(sim, m);
      const h = sim.holders()[0], t = m.teamOf(h), hoop = m.hoopOf(h);
      for (const q of m.players) if (q !== h) { q.pos.x = hoop.x - hoop.dir * 30; }
      h.pos.x = hoop.x + hoop.dir * 12; h.pos.y = hoop.y + 3; h.facing = Math.atan2(hoop.y - h.pos.y, hoop.x - h.pos.x);
      const r = sim.layer.engine.launchExact(h, hoop);
      const made = sim.until(() => m.state === 'scoreReset', 6);
      const pts = m.score[t];
      sim.run(P('match.scoreReset') + 0.3, null, NO_STOP);
      const g = sim.holders()[0];
      return { ok: r.ok && made && pts === 2 && m.score[t] === 2 && m.teamOf(g) === 1 - t && oneBall(sim, m), launch: r.ok, made, pts, next: m.teamOf(g), log: m.log.map((x) => ({ team: x.team, pts: x.pts, what: x.what })) };
    }, { rules: { inbound: 'off' } });
  },

  // AI-only full-court 5v5 (the legacy bridge brains until A9's): runs, one ball and one holder every frame, no play
  // errors, and the same seed plays the same game
  async aiOnly5v5() {
    const game = async () => withSim({ seed: 4, mode: '5v5', you: { brain: 'ai' }, play: true }, async (sim) => {
      const m = sim.match;
      let bad = 0, h = 0x811c9dc5 >>> 0;
      const mix = (v) => { h ^= (Math.round(v * 1e3) | 0); h = Math.imul(h, 0x01000193) >>> 0; };
      sim.run(30, (s) => {
        if (!oneBall(s, m)) bad++;
        for (const a of s.world.athletes) { mix(a.pos.x); mix(a.pos.y); mix(a.ball ? 1 : 0); }
      }, NO_STOP);
      return { bad, hash: h.toString(16), integrity: { ...sim.play.integrity }, errors: sim.play.errors.length, state: m.state, players: m.players.length, clock: m.clockText(), walls: sim.play.court.wallsOn };
    });
    const a = await game(), b = await game();
    const ok = a.bad === 0 && a.integrity.twoHolders === 0 && a.errors === 0 && a.players === 10 && a.state === 'live' && a.walls && a.hash === b.hash;
    return { ok, a, b: b.hash };
  },

  // the parity rows: every match key tagged and sourced, the casual values, the mode table's per-row evidence, the
  // provisional ones named; rules() fills a row from the match-wide keys
  async parityRows() {
    const ks = keys('match.').concat(keys('court.'));
    const bad = ks.filter((k) => { const e = entry(k); return !e.ev || (e.ev !== 'provisional' && !e.src); });
    const rows = P('match.modes');
    const rowBad = Object.entries(rows).filter(([, r]) => !r.ev || (r.ev !== 'provisional' && !r.src) || !Array.isArray(r.prov) || (r.court !== 'half' && r.clearBack));
    const prov = ks.filter((k) => isProvisional(entry(k).ev));
    const R = rules('5v5');
    const ok = validate().length === 0 && bad.length === 0 && rowBad.length === 0 && R.clock === 440 && R.afterScore === 'scoredOn' && R.scoreTo === 0 && R.court === 'full' && R.size === 5 && !R.clearBack
      && rules('ranked1v1').scoreTo === 5 && rules('ranked2v2').afterScore === 'scorer' && rules('1v1').court === 'half' && rules('nope') === null && !keys('match.').some((k) => /stamina|foul|shotClock|referee/i.test(k))
      && R.inbound === 'scoredOn' && entry('match.inbound').ev === 'adaptation';      // (the inbound: the user's rule, 2026-12-05; play-inbound.test.js)
    return { ok, keys: ks.length, bad, rowBad: rowBad.map(([k]) => k), provisional: prov };
  },

  // court-relative units: fractions of the court, the arc and the corners, places from a basket
  async courtUnits() {
    return withSim({ seed: 1, mode: 'practice', you: { brain: 'idle' }, play: true }, async (sim) => {
      const C = sim.play.court, U = C.units(), [h0, h1] = C.hoops();
      const half = C.place(h0, 0.5, 0), top = C.place(h1, 26 / 94, 0);
      const ok = U.len === 94 && U.wid === 50 && near(U.ft(0.5), 47) && near(U.frac(23.5), 0.25) && h0.dir === 1 && h1.dir === -1
        && near(half.x, h0.x + 47) && near(top.x, h1.x - 26) && C.beyondArc(h1, top.x, top.y) && !C.beyondArc(h1, h1.x - 20, h1.y)
        && C.classify(h0, h0.x + 1, h0.y + 22.3).pts === 3 && C.classify(h0, h0.x + 1, h0.y + 21.5).pts === 2 && C.wallColliders().filter((c) => c.wall).length === 4;
      return { ok, half, top };
    });
  },
};
