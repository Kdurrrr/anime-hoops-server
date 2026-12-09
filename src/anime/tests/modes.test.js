// Team modes (anime-02, Agent 12): 2v2 / 3v3 on the anime arena. Each test builds its own world the way main.js does
// and runs the page's own frame (sim.js simFrame), headless. Run in Node with `globalThis.window = {}` first, or on
// the anime page. Every test returns { ok, ... }.
import { HOOPS } from '../../config.js';
import { Hoop, setBallSurface } from '../../hoop.js';
import { setColliders } from '../../collide.js';
import { Player, Ball } from '../../rig.js';
import { Dribble } from '../../dribble/brain.js';
import { ShotController } from '../../shoot/controller.js';
import { World } from '../../game/world.js';
import { wireAthlete } from '../../game/wire.js';
import { bodyContact } from '../../contact/body.js';
import { handContact } from '../../contact/hands.js';
import { Match } from '../../game/match.js';
import { AIBrain } from '../../ai/brain.js';
import { HumanController } from '../../control/human.js';
import { setSpaceAthletes } from '../../dribble/space.js';
import { PROFILES } from '../../athlete/profiles.js';
import { ARENA_COLLIDERS, arenaSurface } from '../arena.js';
import { simFrame } from '../sim.js';
import { startTeamGame, stopModes, sweepWorld } from '../modes/team.js';
import { passInput } from '../modes/human-team.js';

const DT = 1 / 60;

// a world as main.js builds it (no rendering)
function makeWorld() {
  if (typeof window === 'undefined') globalThis.window = {};
  setColliders(ARENA_COLLIDERS); setBallSurface(arenaSurface);
  const hoops = HOOPS.map((h) => new Hoop(h)), balls = [];
  const world = new World({ hoops, balls });
  world.stages.push(bodyContact, handContact);
  const env = { people: [], crowd: { hype: 0, streak: 0, misses: 0 }, athletes: world.athletes, world };
  setSpaceAthletes(world.athletes);
  const hooks = { inputs: [], substep: [], events: [], frame: [], freeze: [], camera: [], draw: { ground: [], under: [], over: [], air: [], screen: [] }, post: [] };
  const S = { world, balls, hooks, onCatch: null, match: null };
  const ctx = { world, balls, hoops, env, hooks, surfaceAt: arenaSurface, hookFx: null, profiles: PROFILES, humanController: null };
  return { world, balls, hoops, env, hooks, S, ctx };
}
// (the page's world keeps its own dribble-space list)
function restorePage() { if (typeof window !== 'undefined' && window.anime?.world) setSpaceAthletes(window.anime.world.athletes); }
// the page's "you" for the 1v1 (main.js newYou)
function newYou(W, ctrl) {
  const h = W.hoops[0], x = h.x + h.dir * 25, y = h.y + 6;
  const p = new Player({ name: 'You', x, y, facing: Math.atan2(h.y - y, h.x - x), ball: new Ball(x, y), seed: 11 });
  p.isPlayer = true; p.db = new Dribble(p); p.sc = new ShotController(p, W.hoops); p.sc.env = W.env;
  wireAthlete(W.world, p, { surfaceAt: arenaSurface });
  W.world.add(p, ctrl);
  return p;
}

// run frames, watching what every test cares about
function run(W, game, secs, { until = null, onFrame = null } = {}) {
  const M = { frames: 0, passes: 0, caught: 0, intercepted: 0, doubleHold: 0, sharedBall: 0, maxDead: 0, maxFt: 0, maxNoBall: 0, errors: [], scores: [] };
  let dead = 0, noBall = 0, ftT = 0;
  const watch = (events) => {
    for (const e of events) {
      if (e.k === 'free' && e.why === 'pass' && game.isIn(e.by)) M.passes++;
      if (e.k === 'catch' && e.from?.why === 'pass' && e.from.by?.rec && e.p?.rec) { if (e.p.rec.team === e.from.by.rec.team) M.caught++; else M.intercepted++; }
    }
  };
  W.hooks.events.push(watch);
  W.S.match = game;
  const n = Math.round(secs / DT);
  try {
    for (let f = 0; f < n; f++) {
      W.world.clock = f * DT;
      simFrame(W.S, DT, DT);
      M.frames++;
      const holders = W.world.athletes.filter((a) => a.ball);
      if (holders.length > 1) M.doubleHold++;
      if (new Set(holders.map((a) => a.ball)).size < holders.length) M.sharedBall++;
      // (a dead ball: an inbound must be back in play within a few seconds; free throws are their own dead time)
      dead = game.phase === 'dead' && game.state !== 'ft' ? dead + DT : 0; M.maxDead = Math.max(M.maxDead, dead);
      ftT = game.state === 'ft' ? ftT + DT : 0; M.maxFt = Math.max(M.maxFt, ftT);
      const has = holders.some((a) => game.isIn(a)) || W.balls.some((b) => game.ownsBall(b));
      noBall = !has && game.phase === 'live' ? noBall + DT : 0; M.maxNoBall = Math.max(M.maxNoBall, noBall);
      if (f % 600 === 0) M.scores.push(`${game.score.home}-${game.score.away}`);
      onFrame?.(f);
      if (until?.()) break;
    }
  } catch (e) { M.errors.push(String(e?.stack || e).split('\n').slice(0, 3).join(' | ')); }
  W.hooks.events.splice(W.hooks.events.indexOf(watch), 1);
  M.secs = +(M.frames * DT).toFixed(1);
  return M;
}

function fullGame(size, seed) {
  const W = makeWorld();
  const g = startTeamGame(W.ctx, { size, to: 21, seed, youAI: true });
  const M = run(W, g, 360, { until: () => g.isOver });
  const tg = g.tg, st = tg.stats.t || [];
  const out = {
    size, seed, score: `${g.score.home}-${g.score.away}`, over: g.isOver, winner: g.winner(), secs: M.secs,
    passes: M.passes, caught: M.caught, intercepted: M.intercepted, steals: (st[0]?.stl || 0) + (st[1]?.stl || 0),
    doubleHold: M.doubleHold + tg.doubleHold, sharedBall: M.sharedBall, maxDead: +M.maxDead.toFixed(1), maxFt: +M.maxFt.toFixed(1), maxNoBall: +M.maxNoBall.toFixed(1),
    ballLost: tg.ballLost || 0, stuckRestarts: tg.stuckRestarts || 0, fts: (st[0]?.fta || 0) + (st[1]?.fta || 0), errors: M.errors,
    seeds: new Set(W.world.athletes.map((a) => a.seed)).size === W.world.athletes.length, athletes: W.world.athletes.length,
  };
  g.stop(); restorePage();
  out.ok = !M.errors.length && (out.over || M.secs >= 359) && out.doubleHold === 0 && out.sharedBall === 0 && out.passes > 0 && out.caught > 0
    && (g.score.home + g.score.away) > 0 && out.maxDead < 9 && out.maxFt < 16 && out.maxNoBall < 3 && out.seeds && out.athletes === size * 2;
  return out;
}

export const tests = {
  // a whole 2v2 / 3v3, AI on both sides (you too), to 21 or six sim minutes
  team2v2: () => fullGame(2, 7),
  team3v3: () => fullGame(3, 11),

  // the same seed plays the same game
  deterministic: () => {
    const once = () => {
      const W = makeWorld();
      const g = startTeamGame(W.ctx, { size: 2, to: 99, seed: 31, youAI: true });
      const M = run(W, g, 90);
      const r = { score: `${g.score.home}-${g.score.away}`, passes: M.passes, caught: M.caught, events: g.tg.events.length, at: g.players.map((a) => `${a.pos.x.toFixed(3)},${a.pos.y.toFixed(3)}`).join(' ') };
      g.stop(); restorePage();
      return r;
    };
    const a = once(), b = once();
    return { ok: JSON.stringify(a) === JSON.stringify(b) && a.events > 3, a, b };
  },

  // E aimed at a teammate: the pass goes to him and he catches it; requestPass does the same for an ability
  humanPass: () => {
    const W = makeWorld();
    let raw = { dir: { x: 0, y: 0 }, moves: [], arrows: [] }, presses = 0;
    const g = startTeamGame(W.ctx, { size: 3, to: 21, seed: 5, source: () => raw, passSource: () => { const n = presses; presses = 0; return { presses: n, down: false }; } });
    const you = g.you, H = g.human, tg = g.tg;
    // the ball live in your hands in the front court, your two teammates spread out
    tg.giveBall(you); tg.setPossession(0, 'test'); tg.setState('live', 'test'); tg.inb = null;
    const atk = g.hoopOf(you), mates = g.teammatesOf(you);
    const put = (a, x, y) => tg.teleport(a, x, y, 0);
    put(you, atk.x + atk.dir * 30, atk.y); put(mates[0], atk.x + atk.dir * 18, atk.y - 18); put(mates[1], atk.x + atk.dir * 18, atk.y + 18);
    for (const o of g.away) put(o, atk.x + atk.dir * 4, atk.y + (o === g.away[0] ? -2 : 2));
    const target = mates[1], aim = { x: target.pos.x - you.pos.x, y: target.pos.y - you.pos.y }, l = Math.hypot(aim.x, aim.y);
    run(W, g, 0.5);
    raw = { dir: { x: aim.x / l, y: aim.y / l }, moves: [], arrows: [] };          // the stick toward him, and E
    presses = 1;
    let passTo = null;
    const M1 = run(W, g, 2, { onFrame: () => { const b = W.balls.find((q) => q.why === 'pass'); if (b && !passTo) passTo = b.passTo; raw = { dir: { x: 0, y: 0 }, moves: [], arrows: [] }; }, until: () => target.ball });
    const first = { passTo: passTo?.name, want: target.name, caughtBy: target.ball ? target.name : (g.players.find((a) => a.ball)?.name || null), hint: H.info.hint };
    // requestPass: give it back to you, then an ability asks for a pass to the other teammate
    tg.giveBall(you); tg.setPossession(0, 'test'); tg.setState('live', 'test');
    put(you, atk.x + atk.dir * 30, atk.y); put(mates[0], atk.x + atk.dir * 18, atk.y - 18);
    run(W, g, 0.4);
    const req = g.requestPass(mates[0], 'normal'), bad = g.requestPass(g.away[0], 'normal');
    passTo = null;
    run(W, g, 2, { onFrame: () => { const b = W.balls.find((q) => q.why === 'pass'); if (b && !passTo) passTo = b.passTo; }, until: () => mates[0].ball });
    const second = { req, bad, passTo: passTo?.name, want: mates[0].name, caught: !!mates[0].ball };
    g.stop(); restorePage();
    const ok = first.passTo === first.want && first.caughtBy === first.want && req.ok && !bad.ok && second.passTo === second.want && second.caught && !M1.errors.length;
    return { ok, first, second, errors: M1.errors };
  },

  // a pass a defender stands in front of can be taken (game/catch.js: a slow pass, from in front of the receiver)
  interception: () => {
    const W = makeWorld();
    const g = startTeamGame(W.ctx, { size: 2, to: 21, seed: 9, youAI: true });
    const tg = g.tg, [a, b] = g.home, d = g.away[0], o2 = g.away[1];
    tg.giveBall(a); tg.setPossession(0, 'test'); tg.setState('live', 'test'); tg.inb = null;
    const y = 91, x0 = 100;
    tg.teleport(a, x0, y, 0); tg.teleport(b, x0 + 22, y, Math.PI); tg.teleport(d, x0 + 11, y + 0.3, Math.PI); tg.teleport(o2, x0 + 30, y + 20, 0);
    // everybody stands still: only the pass moves
    const still = { read: () => ({ dir: { x: 0, y: 0 }, moves: [], arrows: [] }) };
    for (const q of g.players) q.ctrl = still;
    // (a moment to settle after the teleports, then a rolled pass straight at the defender's feet)
    let t = 0;
    a.ctrl = { read: (p, w, dt) => ((t += dt) > 0.3 && p.ball ? { dir: { x: 0, y: 0 }, arrows: [], ...passInput(p, b, 'roll') } : { dir: { x: 0, y: 0 }, moves: [], arrows: [] }) };
    let steal = false;
    const M = run(W, g, 3, { until: () => { steal = !!d.ball; return steal || b.ball; } });
    const r = { ok: steal && M.intercepted === 1 && g.off === 1 && !M.errors.length, interceptedBy: d.ball ? d.name : null, caughtByReceiver: !!b.ball, possession: g.off, why: tg.why, errors: M.errors };
    g.stop(); restorePage();
    return r;
  },

  // you take it out and touch nothing: it goes in to a TEAMMATE (never the 1v1 give-back to the man guarding you)
  humanInbound: () => {
    const W = makeWorld();
    const raw = { dir: { x: 0, y: 0 }, moves: [], arrows: [] };
    const g = startTeamGame(W.ctx, { size: 2, to: 21, seed: 3, source: () => raw, passSource: () => ({ presses: 0, down: false }) });
    const tg = g.tg, you = g.you;
    tg.inbound(0, { x: 66 - 1.2, y: 100, side: 'baseline' }, 'test');
    tg.inb.who = you.rec;
    let first = null;
    const M = run(W, g, 12, { until: () => { const b = W.balls.find((q) => q.why === 'pass' && q.by === you); if (b && !first) first = b.passTo; return tg.state !== 'inbound'; } });
    // (it goes to a teammate; whether it gets there is basketball - a defender may jump it)
    const r = { ok: !!first && first.rec?.team === 0 && tg.state === 'live' && !M.errors.length && M.secs < 10, passTo: first?.name, state: tg.state, why: tg.why, holder: g.holder?.name, secs: M.secs, errors: M.errors };
    g.stop(); restorePage();
    return r;
  },

  // 1v1 -> 2v2 -> 3v3 -> 1v1 -> 3v3 -> stop: nothing of an old game stays in the world
  modeSwitch: () => {
    const W = makeWorld(), w = W.world;
    const human = new HumanController(() => ({ dir: { x: 0, y: 0 }, moves: [], arrows: [] }));
    let you = newYou(W, human), match = null;
    const one = () => {
      stopModes(w);
      if (you) w.remove(you);
      W.balls.length = 0;
      you = newYou(W, human);
      sweepWorld(w);                       // (the page's newYou replaced its player: drop the old one's tables)
      match = new Match(w, { human: you, hoop: W.hoops[0], hoops: W.hoops, env: W.env, hooks: {} });
      match.start({ brain: new AIBrain(), seed: 24, name: 'Riku' });
      Object.assign(match.rules, { makeItTakeIt: false, check: true, oob: 'strict', fouls: 'record', footwork: 'blatant', to: 11 });
      W.S.match = match;
      return match;
    };
    const team = (size) => { if (match) { match.stop(); match = null; } const g = startTeamGame({ ...W.ctx, humanController: human }, { size, seed: 40 + size, you }); return g; };
    const snap = (label, m) => ({ label, athletes: w.athletes.length, matches: w.matches.length, teamGame: !!w.teamGame, balls: W.balls.length, inputs: w.frameInputs.size, contacts: w.contacts?.size || 0, mode: m?.mode, youIn: w.athletes.includes(you) });
    const log = [], errs = [];
    const play = (m, s) => { const M = run(W, m, s); errs.push(...M.errors); };
    let m = one(); play(m, 3); log.push(snap('1v1', m));
    m = team(2); play(m, 4); log.push(snap('2v2', m));
    m = team(3); play(m, 4); log.push(snap('3v3', m));
    m = one(); play(m, 3); log.push(snap('1v1 again', m));
    m = team(3); play(m, 4); log.push(snap('3v3 again', m));
    m.stop(); log.push(snap('stopped', null));
    const [a, b, c, d, e, f] = log;
    const youOnly = f.athletes === 1 && f.youIn;
    const ok = !errs.length && a.athletes === 2 && b.athletes === 4 && c.athletes === 6 && d.athletes === 2 && e.athletes === 6 && youOnly
      && log.every((x) => x.matches <= 1) && !d.teamGame && !f.teamGame && f.matches === 0 && f.balls === 0
      && d.inputs <= 2 && f.inputs <= 1 && W.hooks.events.length === 0 && you.ctrl === human && !you.rec;
    restorePage();
    return { ok, log, errors: errs };
  },
};
