// Team modes for the anime game (anime-02, Agent 12): 2v2 and 3v3 on the anime arena, you on the home team with AI
// teammates against an AI team. It is the street game's full-court team game (team/game.js TeamGame) with small
// rosters and anime rules - nothing about the engine changes:
//   - full court, first to `to` points (2s and 3s from where the shot left the hand, 1 a free throw), win by 1
//   - no game clock to speak of (one endless period: no quarters, no half time, no overtime, no late-game rules)
//   - a SOFT shot clock: the AI still paces itself by a 24-s clock (its sense of hurry), but it bottoms out at 2 s
//     (then it takes what it gets) and is never called - nobody loses the ball to it. No 8-second backcourt count either
//   - inbounds exactly as TeamGame does them (after a basket from under it, out of bounds at the spot, the 5-second
//     count kept as the safety valve that restarts a stuck inbound)
//   - no press: until an inbound pass is thrown the AI defense waits in its own half (backcourt inbounds) or keeps
//     PRESS.cushion ft off the inbounder (front court). In 2v2 a pressed inbound has one receiver, and 40% of them
//     were picked off (an AI inbounder throws after 3.5 s whatever the lane). You on defense may still press
//   - fouls as TeamGame calls them, without the penalty (common fouls: the ball out on the side; shooting fouls:
//     free throws / and-ones), no foul-outs; no subs (no bench), no timeouts
// You are a human-controlled member of the home team (modes/human-team.js) and never the 1v1 check-up rules.
//
// startTeamGame(ctx, opts) -> game (a facade: the page, the ability layer and the tests use this; the engine's own
// systems keep seeing the TeamGame through world.matchOf). See docs/anime/modes.md.
import { TeamGame } from '../../team/game.js';
import { makeAthlete } from '../../game/match.js';
import { conditionReset } from '../../athlete/condition.js';
import { readRoles, readTendencies } from '../../team/roster.js';
import { TeamBrain, BenchBrain } from '../../team/brain.js';
import { profileClone } from '../../athlete/profiles.js';
import { outSpot, at, where } from '../../team/court.js';
import { bodyLook, kitLook, lookFrom } from '../profile/look.js';
import { TeamHumanController } from './human-team.js';

export const TEAM_MODE_RULES = {
  quarters: 1, quarterLen: 1e7, otLen: 1e7,             // one endless period (the clock never reaches 0)
  shotClock: 24, offRebClock: 14,                       // the AI's sense of time (soft: see SOFT_FLOOR; 14 was tried:
                                                        // no more possessions, worse shots)
  backcourtCount: 1e9,                                  // no 8 seconds
  inboundCount: 5,                                      // kept: a stuck inbound turns over and restarts
  timeouts: 0, timeoutsQ4: 0, timeoutsLate: 0, timeoutsOT: 0,
  breakSecs: 0, restQuarter: 0, restHalf: 0, restTimeout: 0, lateStop: -1,
  footwork: 'watch',                                    // travelling etc. counted, not called (as the NBA sim)
  fouls: { limit: 1e9, otLimit: 1e9, foulOut: 1e9 },    // no penalty free throws, nobody fouls out
  press: false,                                         // no pressing an inbound: the AI defense waits in its own half
};
// the coach's style for both teams: push it up the floor (pace > 1.08: team/brain.js brings it up running, early in a
// possession), a little less patient and more ball movement than the NBA sim's default - a faster small-sided game
export const TEAM_COACH = { pace: 1.12, threes: 0.5, ballMove: 0.8, patience: 0.85, defense: 'man', help: 0.55, crash: 0.5, pnrD: 'switch' };
export const PRESS = { pickUp: 30, spread: 9, cushion: 8 };   // (ft) where a no-press defense waits; how far off the inbounder
// (s) the soft shot clock never goes below this. It must stay under 2.5: team/brain.js's "stop behind the line"
// (a three his gather would carry inside the arc) only gives way once the clock is under 2.5 s - at a 5 s floor an AI
// handler stood 25 ft out, stopping, forever. Over 1.3 so nobody heaves it from anywhere (the buzzer shot)
export const SOFT_FLOOR = 2;
export const STUCK_SECS = 12;                           // (s) a loose ball / rebound nobody gets: restart
const PASS_DEAD = 1.6;                 // (q14) s: an uncaught pass this old and near the floor is a loose ball (team/brain.js passFor's own horizon)
export const TEAM_COLS = ['#e2483a', '#3a7fe2'];        // home, away (two clear colours; the lead may colour by Style)
const NAMES = ['Riku', 'Kaito', 'Sora', 'Ren', 'Jin', 'Haru', 'Nao', 'Yuki', 'Taro', 'Kenji', 'Shun', 'Daichi', 'Akira', 'Hiro', 'Takumi', 'Sho'];
const POS = { 2: ['PG', 'SF'], 3: ['PG', 'SG', 'PF'] };
let SEQ = 0;

// a uniform in the team's colour on a body of the athlete's own (the 1v1 page's uniform, by team): the AI's, and anyone's
// without an outfit (directive 11: profile/look.js kitLook / bodyLook build it - the same fields as before)
export function teamUniform(col, who, number) {
  return kitLook(bodyLook(who), { col, number });
}
// directive 11: the team's look for an athlete - his own clothes under the jersey override when he has an outfit
// (profile/look.js dressAthlete set p.dress), else the kit uniform as before
export function teamLook(a, col, who, number) {
  if (a?.dress?.outfit) return lookFrom({ ...a.dress, jersey: { col, trim: '#ffffff', number } });
  return teamUniform(col, who, number);
}

// the game itself: a TeamGame with the anime rules
export class AnimeTeamGame extends TeamGame {
  constructor(world, opts) {
    super(world, { ...opts, rules: { ...TEAM_MODE_RULES, ...(opts.rules || {}), fouls: { ...TEAM_MODE_RULES.fouls, ...(opts.rules?.fouls || {}) } } });
    this.mode = opts.mode || 'team';
    this.to = opts.to ?? 21; this.winBy = opts.winBy ?? 1;
    this.winnerTeam = null; this.stuckT = 0;
  }
  // an athlete for a roster place: a fresh one (its own unique seed, its own uniform), or the page's "you" adopted
  spawn(rec) {
    const w = this.world, tm = this.teams[rec.team];
    let a;
    if (rec.adopt) {
      a = rec.adopt;
      rec.saved = { ctrl: a.ctrl, scene: a.scene, noCatch: a.noCatch, look: a.look, inWorld: w.athletes.includes(a) };
      if (a.ball) takeBall(a);
      if (!w.athletes.includes(a)) w.add(a, null);
    } else {
      a = makeAthlete(w, { name: rec.name, x: 0, y: 0, facing: -Math.PI / 2, look: rec.look || tm.look, seed: rec.seed, profile: profileClone(rec.prof), hoops: this.hoops, env: this.env, surfaceAt: this.opts.surfaceAt, fx: this.hooks.fx, ctrl: null });
      if (rec.isYou) { a.isAI = false; a.isPlayer = true; }
    }
    a.rec = rec; a.teamIdx = rec.team; rec.a = a;
    conditionReset(a, { ready: 0.9 });
    rec.roles = readRoles(a, rec.pos); rec.tend = readTendencies(a, rec.roles);
    rec.brain = new TeamBrain(this, rec); rec.bench = new BenchBrain(this, rec); rec.ai = new ModeAI(this, rec);
    if (rec.isYou && this.opts.humanFor) rec.human = this.opts.humanFor(this, rec);
  }
  // (TeamGame.putOn hands the body to its brain: yours goes back to you, the others to the mode's rules over their
  // brain - pitfall 14)
  putOn(rec, place = false) { super.putOn(rec, place); rec.a.ctrl = rec.human || rec.ai; }
  // no press: a defender's input while the other team takes it out (null: his brain's own)
  noPress(p, rec) {
    const I = this.inb;
    if (this.rules.press || this.state !== 'inbound' || !I || I.passed || rec.team === I.team) return null;
    const def = this.attack[1 - rec.team], k = this.teams[rec.team].onCourt.indexOf(rec), n = this.teams[rec.team].onCourt.length;
    const face = Math.atan2(I.spot.y - p.pos.y, I.spot.x - p.pos.x);
    // (a backcourt inbound - after a basket: back to his own half, spread across the floor)
    if (!where(def, I.spot.x, I.spot.y).front) {
      const T = at(def, PRESS.pickUp, (k - (n - 1) / 2) * PRESS.spread * 2);
      return { ...rec.brain.walk(p, T, { slack: 1, pace: 'run' }), faceAt: face };
    }
    // (a front-court inbound: his own defense, a cushion off the man taking it out)
    const dx = p.pos.x - I.spot.x, dy = p.pos.y - I.spot.y, d = Math.hypot(dx, dy);
    if (d >= PRESS.cushion) return null;
    const T = { x: I.spot.x + (dx / (d || 1)) * (PRESS.cushion + 1), y: I.spot.y + (dy / (d || 1)) * (PRESS.cushion + 1) };
    return { ...rec.brain.walk(p, T, { slack: 0.5, pace: 'run' }), faceAt: face };
  }
  onEvent(e) { super.onEvent(e); this.checkWin(); }
  step(h) {
    super.step(h);
    if (this.state === 'over' || this.state === 'pre') return;
    // the soft shot clock: the AI still feels it run down, nobody is ever called for it
    if (this.shotClock < SOFT_FLOOR) this.shotClock = SOFT_FLOOR;
    // (q14) a pass that went nowhere - tipped short, deflected, never caught - is a loose ball. The engine's game only
    // calls a ball loose when it is knocked out of someone's hands, so an uncaught pass lying on the floor stayed 'live'
    // with nobody on it (its brains chase loose balls and rebounds only): 40 s with all four standing (qa.mixedTeams #45)
    if (this.state === 'live' && !this.holder) {
      const b = this.world.balls.find((q) => q.scene === this.scene && !q.heldBy && q.why === 'pass');
      if (b && (b.age ?? 0) > PASS_DEAD && b.z < 3) {
        const last = (b.lastTouch || b.by)?.rec;
        b.why = 'loose'; b.passTo = null;
        this.looseFrom = { team: last ? last.team : this.off ?? 0, who: last || null, why: 'pass went nowhere', t: this.time };
        this.setState('loose', 'pass went nowhere');
      }
    }
    // a loose ball or a rebound nobody comes up with (stuck in a corner, everybody down): the team that didn't touch
    // it last takes it out where it is
    const free = (this.state === 'loose' || this.state === 'rebound') && !this.holder;
    this.stuckT = free ? this.stuckT + h : 0;
    if (this.stuckT > STUCK_SECS) {
      this.stuckT = 0; this.stuckRestarts = (this.stuckRestarts || 0) + 1;
      const b = this.world.balls.find((q) => q.scene === this.scene), last = (b?.lastTouch || b?.by)?.rec;
      const team = last ? 1 - last.team : this.off ?? 0;
      this.inbound(team, outSpot(b?.x ?? this.attack[0].x, b?.y ?? this.attack[0].y), 'restart (nobody got it)');
    }
  }
  winner() {
    const [a, b] = this.score;
    if (a >= this.to && a - b >= this.winBy) return 0;
    if (b >= this.to && b - a >= this.winBy) return 1;
    return null;
  }
  checkWin() {
    if (this.state === 'over' || this.state === 'pre') return;
    const t = this.winner(); if (t == null) return;
    const w = this.world;
    for (let i = w.balls.length - 1; i >= 0; i--) if (w.balls[i].scene === this.scene) w.balls.splice(i, 1);
    for (const q of this.players) if (q.ball || q.move?.shot) takeBall(q);
    this.shot = null; this.inb = null; this.fts = null; this.looseFrom = null; this.clockOn = false; if (this.ref) this.ref.pending = null;
    this.winnerTeam = t;
    this.stats.say('final', `final: ${this.teams[0].name} ${this.score[0]} - ${this.score[1]} ${this.teams[1].name}`);
    this.setState('over', 'final');
  }
}

// an AI player in the mode: his team brain, under the mode's rules (no press)
class ModeAI {
  constructor(g, rec) { this.g = g; this.rec = rec; }
  get info() { return this.rec.brain.info; }
  read(p, world, dt) { const out = this.rec.brain.read(p, world, dt); return this.g.noPress(p, this.rec) || out; }
}

// the ball out of a player's hands at a dead ball (team/game.js takeBall, which isn't exported)
function takeBall(q) {
  if (q.move?.shot) q.sc?.abort?.('dead ball');
  if (q.move?.dribble) q.db?.abort?.('dead ball');
  if (q.hangState) { q.hangState = null; q.vz = Math.min(q.vz ?? 0, 0); }
  q.ball = null; q.dr.phase = 'none'; q.move = null;
}

// stop every game in this world (a 1v1 Match or a team game): call before starting any mode
export function stopModes(world) {
  for (const m of [...world.matches]) { if (m.facade) m.facade.stop(); else m.stop?.(); }
  world.matches.length = 0; world.match = null; if (world.teamGame) world.teamGame = null;
  sweepWorld(world);
}
// the world's own tables keep entries for athletes that have left (frameInputs, body-contact sessions): drop them
export function sweepWorld(world) {
  for (const a of [...world.frameInputs.keys()]) if (!world.athletes.includes(a)) world.frameInputs.delete(a);
  if (world.contacts) {
    const live = new Set(world.athletes.map((a) => String(a.seed)));
    for (const k of [...world.contacts.keys()]) { const [x, y] = k.split(':'); if (!live.has(x) || !live.has(y)) world.contacts.delete(k); }
  }
}

// ctx:  { world, balls, hoops, env, hooks?, humanController?, surfaceAt, hookFx?, profiles?, applyStyle? }
// opts: { size: 2|3, to: 21, winBy: 1, youStyle, seed, names: {home:[], away:[]}, looks: {home, away} (colours or
//         fn(team, k, name, num) -> look), styles: {home:[], away:[]}, you (an athlete to adopt), youAI (headless),
//         passSource, lobHold, rules }
export function startTeamGame(ctx, opts = {}) {
  const { world, hoops } = ctx;
  const size = opts.size === 3 ? 3 : 2, seed = (opts.seed ?? 2026) >>> 0, to = opts.to ?? 21;
  stopModes(world);
  // (a fresh court: no ball left from the last game)
  (ctx.balls || world.balls).length = 0;
  if (opts.you?.ball) takeBall(opts.you);
  const used = new Set(world.athletes.filter((a) => a !== opts.you).map((a) => a.seed));
  const uniqueSeed = (s) => { while (used.has(s)) s++; used.add(s); return s; };
  const prof = (id) => { const P = ctx.profiles?.byId?.[id]; return P ? { id: P.id, name: P.name, attrs: { ...(P.attrs || {}) } } : { id: 'baseline', name: 'baseline', attrs: {} }; };
  const youProf = prof(ctx.profiles?.playId || 'you'), aiProf = prof(ctx.profiles?.defaultId || 'baseline');
  // names: yours, then the others from the list (a different draw per seed, nobody twice)
  const pool = [...NAMES]; let r = seed;
  const nextName = () => { r = (Math.imul(r, 1103515245) + 12345) >>> 0; return pool.splice(r % pool.length, 1)[0]; };
  const lookOf = (team, k, name, num) => {
    const L = opts.looks?.[team ? 'away' : 'home'];
    if (typeof L === 'function') return L(team, k, name, num);
    return teamUniform(typeof L === 'string' ? L : TEAM_COLS[team], name, num);
  };
  const defs = [0, 1].map((team) => ({
    id: team ? 'away' : 'home', name: team ? 'away' : 'home', abbr: team ? 'AWAY' : 'HOME', look: null,
    coach: { ...TEAM_COACH },
    players: Array.from({ length: size }, (_, k) => {
      const isYou = team === 0 && k === 0, num = isYou ? 1 : 2 + team * 10 + k;
      const name = isYou ? 'You' : opts.names?.[team ? 'away' : 'home']?.[team ? k : k - 1] || nextName();
      const P = isYou ? youProf : aiProf;
      return { id: `${team ? 'away' : 'home'}-${k}`, name, pos: POS[size][k], num, attrs: P.attrs, isYou, k };
    }),
  }));
  const tg = new AnimeTeamGame(world, {
    hoops, env: ctx.env, surfaceAt: ctx.surfaceAt, hooks: { fx: ctx.hookFx }, seed, to, winBy: opts.winBy ?? 1,
    mode: `${size}v${size}`, scene: `anime-team-${++SEQ}`, rules: opts.rules,
    humanFor: opts.youAI ? null : (g, rec) => new TeamHumanController(g, { source: opts.source || ctx.humanController?.source, passSource: opts.passSource, lobHold: opts.lobHold }),
  });
  // (TeamGame.start builds the records from the defs; ours carry the extra fields through `spawn`)
  const start0 = tg.spawn.bind(tg);
  tg.spawn = (rec) => {
    const d = defs[rec.team].players.find((p) => p.id === rec.id);
    rec.isYou = d.isYou; rec.k = d.k;
    if (d.isYou && opts.you) rec.adopt = opts.you;
    rec.seed = uniqueSeed(4000 + rec.team * 100 + d.k * 7 + (seed % 89) * 3);
    rec.look = lookOf(rec.team, d.k, rec.name, rec.num);
    start0(rec);
    // styles (the lead's applyStyle; the 1v1 kits until then)
    const st = d.isYou ? opts.youStyle : opts.styles?.[rec.team ? 'away' : 'home']?.[d.k];
    if (st && ctx.applyStyle) ctx.applyStyle(rec.a, st);
    // (directive 11: your own clothes under the team jersey when you have an outfit; the saved look comes back at stop)
    if (rec.adopt) { rec.a.look = rec.a.dress?.outfit && !opts.looks ? teamLook(rec.a, TEAM_COLS[rec.team], rec.name, rec.num) : rec.look; }
  };
  tg.start(defs);
  return makeFacade(ctx, tg, opts);
}

// the surface the page, the ability layer and the tests use
function makeFacade(ctx, tg, opts) {
  const world = ctx.world, hoops = ctx.hoops;
  const inst = (H) => hoops.find((h) => h.dir === H.dir && Math.abs(h.x - H.x) < 0.5) || H;
  const teamAthletes = (t) => tg.teams[t].onCourt.map((r) => r.a);
  const score = [0, 0];
  Object.defineProperties(score, { home: { get: () => tg.score[0] }, away: { get: () => tg.score[1] }, 0: { get: () => tg.score[0] }, 1: { get: () => tg.score[1] } });
  const youRec = tg.teams[0].roster.find((r) => r.isYou);
  let stopped = false;
  const G = {
    tg, mode: tg.mode, size: tg.teams[0].roster.length, team: true, scene: tg.scene, score, rules: { to: tg.to, winBy: tg.winBy },
    get you() { return youRec.a; },
    get human() { return youRec.human || null; },
    get phase() { return tg.state === 'over' ? 'over' : tg.phase; },
    get state() { return tg.state; },
    get isOver() { return tg.state === 'over'; },
    get teams() { return [teamAthletes(0), teamAthletes(1)]; },
    get home() { return teamAthletes(0); },
    get away() { return teamAthletes(1); },
    get players() { return tg.players; },
    get holder() { return tg.holder; },
    get off() { return tg.off; },
    // the Hoop each team attacks (instances: what sc.hoops and the renderer use) and the one on offense now
    get attack() { return [inst(tg.attack[0]), inst(tg.attack[1])]; },
    get hoop() { return inst(tg.hoop); },
    teamOf(p) { return p?.rec?.game === tg ? p.rec.team : -1; },
    sideOf(p) { const t = G.teamOf(p); return t < 0 ? null : t ? 'away' : 'home'; },
    teammatesOf(p) { const t = G.teamOf(p); return t < 0 ? [] : teamAthletes(t).filter((a) => a !== p); },
    opponentsOf(p) { const t = G.teamOf(p); return t < 0 ? [] : teamAthletes(1 - t); },
    hoopOf(p) { const t = G.teamOf(p); return t < 0 ? null : inst(tg.attack[t]); },
    defendHoopOf(p) { const t = G.teamOf(p); return t < 0 ? null : inst(tg.attack[1 - t]); },
    isIn(p) { return tg.isIn(p); },
    ownsBall(b) { return tg.ownsBall(b); },
    inPlay(b) { return tg.inPlay(b); },
    // who guards / is guarded by p (the camera's "opponent")
    other(p) { return tg.other(p); },
    get opponent() { return youRec.a ? tg.other(youRec.a) : null; },
    // 0 home, 1 away, null while it's on
    winner() { return tg.state === 'over' ? tg.winnerTeam : null; },
    get youWon() { return tg.state === 'over' && tg.winnerTeam === 0; },
    // a pass for an ability: to a teammate of the human (through the controller: the same input path as E)
    requestPass(receiver, style = 'normal') { return youRec.human ? youRec.human.requestPass(receiver, style) : { ok: false, reason: 'no human' }; },
    // once a frame (sim.js calls match.update): the TeamGame itself runs from the world's stage and event bus
    update() {},
    // the page HUD's shape (hud.js update)
    hudState() {
      const over = tg.state === 'over';
      return {
        you: { name: 'home', score: tg.score[0], col: TEAM_COLS[0], label: G.mode },
        them: { name: 'away', score: tg.score[1], col: TEAM_COLS[1], label: '', plural: true },
        to: tg.to, phase: over ? '' : (youRec.human?.info?.hint || ''), over: over ? { won: tg.winnerTeam === 0 } : null,
      };
    },
    stop() {
      if (stopped) return; stopped = true;
      const gone = tg.teams.flatMap((t) => t.roster.map((r) => r.a)).filter(Boolean);
      for (const a of gone) if (a.ball) takeBall(a);
      // (the page may already have replaced its player - a new 1v1 started under the team game: then it stays out)
      const youStill = !!youRec.adopt && world.athletes.includes(youRec.adopt);
      tg.stop();
      // the adopted "you" is the page's again, as it was before: its controller, scene, look, in the world if it was
      if (youRec.adopt) {
        const a = youRec.adopt, s = youRec.saved || {};
        a.ctrl = s.ctrl ?? null; a.scene = s.scene; a.noCatch = s.noCatch ?? false; if (s.look) a.look = s.look; delete a.rec; delete a.teamIdx;
        if (s.inWorld && youStill) world.add(a, a.ctrl);
      }
      // nothing of the game left in the world's own tables
      sweepWorld(world);
      if (world.match === tg) world.match = null;
    },
  };
  tg.facade = G;
  return G;
}
