// A full-court team game (nba-01, spec 05 sections 1, 18, 20, 24): two teams of ten, five on the floor each,
// on the park's regulation court. It is the game's referee, clock and scorer - never a player: everything the
// players do goes through the same bodies, balls, shot controller, dribble brain, hands and contact as one-on-one
// (each athlete is a full makeAthlete with a team/brain.js controller). The game only:
//   - keeps time: four 12-minute quarters (5-minute overtimes), the 24-second shot clock (14 after an offensive
//     rebound off the rim), the 8-second backcourt count, the 5-second inbound count
//   - follows the ball: who has it (a team keeps it through its own passes; a ball nobody holds after a shot is a
//     rebound, otherwise a loose ball), made baskets (the points the shot controller judged: 2 or 3 from the
//     takeoff), out of bounds (the last team to touch loses it), violations (footwork.js: travelling, double
//     dribble, carrying - called when rules.footwork is 'strict'), turnovers
//   - restarts play: the inbound after a made basket (from the baseline under the basket that was scored on),
//     after the ball goes out (the spot where it went out), at the start of a quarter (the possession arrow)
//   - substitutes at dead balls (the coaches: team/coach.js), and switches baskets at half time
//   - (nba-03) calls fouls (team/referee.js) and runs what follows: free throws taken as real shots from the line
//     with everyone lined up on the lane, and-ones, the ball out on the side, offensive fouls
//   - counts everything (team/stats.js)
// It looks like a match to the systems that ask (world.matchOf(p), phase, hoop, inside, canCatch, involves) so
// they work unchanged; it runs from the world's event bus and a world stage (game/world.js), not from main.js.
import { makeAthlete } from '../game/match.js';
import { Ball } from '../rig.js';
import { HOOPS, COURT, MID_X, where, inCourt, outSpot, baselineSpot, at, FT_DEPTH, LANE_HALF } from './court.js';
import { TeamReferee } from './referee.js';
import { readRoles, readTendencies } from './roster.js';
import { TeamBrain, BenchBrain } from './brain.js';
import { Tactics } from './tactics.js';
import { Coach } from './coach.js';
import { TeamStats } from './stats.js';
import { mulberry32 } from '../ai/rng.js';
import { conditionReset, conditionStep } from '../athlete/condition.js';
import { profileClone } from '../athlete/profiles.js';

export const NBA_RULES = {
  quarters: 4, quarterLen: 720, otLen: 300, shotClock: 24, offRebClock: 14, backcourtCount: 8, inboundCount: 5,
  footwork: 'watch',              // 'strict' calls travelling / double dribble (team/game: off until catch-and-go is fixed, see docs/NBA.md)
  lateStop: 120,                  // made baskets stop the clock in the last 2:00 of the 4th and of overtime
  breakSecs: 3,                   // (between periods, simulated: a short pause, not the real 2:10 / 15:00)
  // (nba-04) the rest those breaks really are: every player's body recovers for the real length (athlete/condition.js
  // stepped through it, standing), though the pause on screen stays short
  restQuarter: 130, restHalf: 900, restTimeout: 75,
  // timeouts (as I understand the current NBA rule: 7 a game, at most 4 in the 4th quarter and 2 after its 3:00
  // mark, 2 in each overtime - from memory, not checked against the rule book)
  timeouts: 7, timeoutsQ4: 4, timeoutsLate: 2, timeoutsOT: 2, timeoutSecs: 3,
};
const REST_IN = { dir: { x: 0, y: 0 }, moves: [], arrows: [] };
const SCENE = 'nba';
let GAME_SEQ = 0;

export class TeamGame {
  constructor(world, opts) {
    this.world = world; this.opts = opts; this.team = true; this.mode = '5v5';
    this.rules = { ...NBA_RULES, ...(opts.rules || {}) };
    this.seed = opts.seed ?? 2016; this.rng = mulberry32(this.seed >>> 0);
    this.scene = opts.scene || SCENE + '-' + (++GAME_SEQ);
    this.hoops = opts.hoops; this.env = opts.env; this.hooks = opts.hooks || {};
    this.teams = []; this.score = [0, 0];
    this.attack = [HOOPS[1], HOOPS[0]];         // team 0 attacks the right basket in the first half
    this.state = 'pre'; this.why = ''; this.off = null; this.t = 0; this.time = 0;
    this.period = 1; this.clock = this.rules.quarterLen; this.shotClock = this.rules.shotClock; this.clockOn = false;
    this.stats = new TeamStats(this);
    this.lastPass = null; this.possT = 0; this.possStartT = 0; this.possWhy = ''; this.secondChance = false; this.offTurnover = false;
    this.events = [];                            // what the game decided (for tests and the spectator)
    this.doubleHold = 0;
    this.ref = new TeamReferee(this); this.fts = null;
  }

  // ---------------------------------------------------------------- the match interface other systems use
  get phase() { return this.state === 'live' || this.state === 'shot' || this.state === 'rebound' || this.state === 'loose' || this.state === 'inbound' ? (this.state === 'inbound' && !this.inb?.given ? 'dead' : 'live') : 'dead'; }
  get hoop() { return this.attack[this.off ?? 0]; }
  get poss() { return this; }
  get players() { return this.teams.flatMap((t) => t.onCourt.map((r) => r.a)); }
  get human() { return null; }
  get visitorsOnly() { return true; }
  get holder() { return this.players.find((a) => a.ball) || null; }
  get holderRec() { return this.holder?.rec || null; }
  isIn(p) { return !!p?.rec && p.rec.game === this && p.rec.onCourt; }
  role(p) { return this.off == null ? 'loose' : p.rec?.team === this.off ? 'offense' : 'defense'; }
  roleOf(p) { return this.isIn(p) ? this.role(p) : 'practice'; }
  other(p) { const r = p?.rec; if (!r) return null; const T = this.tactics[r.team]; return (T.guarding(r) || this.tactics[1 - r.team].guardOf(r))?.a || null; }
  hoopOf(p) { return this.attack[p.rec.team]; }
  canCatch(p) { return this.isIn(p) && this.state !== 'over' && this.state !== 'break' && this.state !== 'pre' && this.state !== 'ft' && this.state !== 'timeout' && !(this.state === 'inbound' && this.inb && !this.inb.passed && p !== this.inb.who?.a); }
  inside(x, y, m = 0) { return inCourt(x, y, m); }
  inPlay(b) { return inCourt(b.x, b.y, 4); }
  ownsBall(b) { return !!b && b.scene === this.scene; }
  involves(e) {
    for (const x of [e.by, e.p, e.a, e.b, e.victim, e.holder, e.on, e.off, e.shooter, e.who]) if (x && x.feet && x.pos) return this.isIn(x);
    const ball = e.ball || e.from || (e.b && !e.b.feet ? e.b : null);
    return !!ball && ball.scene === this.scene;
  }
  minutesPlayed() { const L = this.rules.quarterLen, n = Math.min(this.period, this.rules.quarters); return ((n - 1) * L + (L - (this.period <= this.rules.quarters ? this.clock : 0)) + Math.max(0, this.period - this.rules.quarters) * this.rules.otLen) / 60; }

  // ---------------------------------------------------------------- set up
  start(teamDefs) {
    const w = this.world;
    teamDefs.forEach((def, ti) => {
      const tm = { id: def.id, name: def.name, abbr: def.abbr || def.name.split(' ').pop().toUpperCase().slice(0, 6), look: def.look, coach: def.coach || {}, roster: [], onCourt: [], bench: [], qFouls: 0, lateFouls: 0, timeouts: this.rules.timeouts, toQ4: 0, toLate: 0, toOT: 0 };
      def.players.forEach((pd, k) => {
        const rec = { game: this, team: ti, id: pd.id, name: pd.name, full: pd.full || pd.name, pos: pd.pos, num: pd.num, prof: { id: pd.id, name: pd.name, attrs: { ...pd.attrs } }, starter: k < 5, onCourt: false, minutes: pd.minutes ?? null, why: pd.why || null };
        tm.roster.push(rec);
      });
      this.teams.push(tm);
    });
    this.tactics = [new Tactics(this, 0), new Tactics(this, 1)];
    this.coach = [new Coach(this, 0), new Coach(this, 1)];
    for (const tm of this.teams) for (const rec of tm.roster) this.spawn(rec);
    for (const tm of this.teams) for (const rec of tm.roster) { if (rec.starter) this.putOn(rec, true); else this.putOff(rec, true); }
    if (!w.matches.includes(this)) w.matches.push(this);
    w.teamGame = this;
    // the opening tip: physical tip-off is a later stage; the winner (seeded) starts with the ball at center court
    const won = this.rng() < 0.5 ? 0 : 1;
    this.arrow = 1 - won;                        // (who gets the 2nd and 3rd quarter starts)
    this.tipWinner = won;
    this.placeForTip();
    const pg = this.teams[won].onCourt[0];
    this.giveBall(pg.a);
    this.setPossession(won, 'opening tip');
    this.setState('live', 'opening tip');
    this.clockOn = true;
    return this;
  }
  spawn(rec) {
    const w = this.world, tm = this.teams[rec.team];
    const prof = profileClone(rec.prof);
    const a = makeAthlete(w, { name: rec.name, x: MID_X, y: COURT.y + COURT.h + 6, facing: -Math.PI / 2, look: tm.look, seed: 1000 + rec.team * 100 + rec.num, profile: prof, hoops: this.hoops, env: this.env, surfaceAt: this.opts.surfaceAt, fx: this.hooks.fx, ctrl: null });
    a.rec = rec; a.teamIdx = rec.team; rec.a = a;
    conditionReset(a, { ready: 0.9 });
    rec.roles = readRoles(a, rec.pos); rec.tend = readTendencies(a, rec.roles);
    rec.brain = new TeamBrain(this, rec); rec.bench = new BenchBrain(this, rec);
  }
  // onto the floor (into the game's scene, its brain) / off it (to the bench, the bench's own scene)
  putOn(rec, place = false) {
    const tm = this.teams[rec.team];
    tm.bench = tm.bench.filter((r) => r !== rec); if (!tm.onCourt.includes(rec)) tm.onCourt.push(rec);
    rec.onCourt = true; rec.a.scene = this.scene; rec.a.ctrl = rec.brain; rec.a.noCatch = false;
    rec.inAt = this.minutesPlayed();
    if (place) { const P = at(this.attack[1 - rec.team], 12, (tm.onCourt.length - 3) * 6); rec.a.pos.x = P.x; rec.a.pos.y = P.y; }
  }
  putOff(rec, place = false) {
    const tm = this.teams[rec.team];
    tm.onCourt = tm.onCourt.filter((r) => r !== rec); if (!tm.bench.includes(rec)) tm.bench.push(rec);
    rec.onCourt = false; rec.a.scene = this.scene + '-bench'; rec.a.ctrl = rec.bench; rec.a.noCatch = true;
    if (rec.a.ball) takeBall(rec.a);
    if (place) { const P = this.benchSpot(rec); rec.a.pos.x = P.x; rec.a.pos.y = P.y; for (const f of rec.a.feet) { f.x = P.x; f.y = P.y; } }
  }
  benchSpot(rec) { const tm = this.teams[rec.team], i = tm.roster.indexOf(rec); return { x: MID_X + (rec.team === 0 ? -1 : 1) * (8 + i * 2.6), y: COURT.y + COURT.h + 5.5 }; }
  placeForTip() {
    for (const tm of this.teams) tm.onCourt.forEach((r, k) => {
      const own = this.attack[1 - r.team], P = k === 4 ? at({ x: MID_X, y: COURT.y + COURT.h / 2, dir: -own.dir }, 1.5, 0) : at({ x: MID_X, y: COURT.y + COURT.h / 2, dir: -own.dir }, 6 + (k % 2) * 4, (k - 1.5) * 7);
      this.teleport(r.a, P.x, P.y, Math.atan2(COURT.y + COURT.h / 2 - P.y, MID_X - P.x));
    });
  }
  teleport(a, x, y, facing) {
    // (put down on his feet: a body still on the rim or in the air would hang there - see takeBall)
    if (a.hangState || !a.grounded) { a.hangState = null; a.z = 0; a.vz = 0; a.grounded = true; a.jumpState = null; }
    a.pos.x = x; a.pos.y = y; a.vel.x = a.vel.y = 0; if (facing != null) a.facing = a.torsoAng = a.headAng = a.bodyFacing = facing;
    const r = { x: -Math.sin(a.facing), y: Math.cos(a.facing) };
    for (const f of a.feet) Object.assign(f, { x: x + r.x * f.side * 0.5, y: y + r.y * f.side * 0.5, planted: true, stepping: false });
  }
  // the game's ball, put into somebody's hands (a restart: the official hands it to the inbounder)
  giveBall(a) {
    const w = this.world;
    for (let i = w.balls.length - 1; i >= 0; i--) if (w.balls[i].scene === this.scene) w.balls.splice(i, 1);
    for (const q of this.players) if (q.ball && q !== a) takeBall(q);
    a.ball = new Ball(a.pos.x, a.pos.y); a.ball.scene = this.scene; a.ball.z = 3.5;
    a.dr.phase = 'gather'; a.dr.t = 0; a.holdT = 0.25; a.move = null;
  }

  // ---------------------------------------------------------------- state
  setState(s, why) {
    const was = this.state; this.state = s; this.why = why; this.t = 0;
    // (the clock only stops for a dead ball: once the ball is live, loose, a rebound or a shot again it runs -
    // whichever way play resumed, a fumbled inbound included)
    if (s === 'live' || s === 'loose' || s === 'rebound' || s === 'shot') this.clockOn = true;
    this.events.push({ t: +this.time.toFixed(2), q: this.period, clock: +this.clock.toFixed(1), from: was, to: s, why, off: this.off });
    if (this.events.length > 4000) this.events.splice(0, 1000);
  }
  setPossession(team, why) {
    if (team !== this.off) {
      // (nba-04) the possession log: when each one started, when it got over half court, how it ended (for pace)
      if (this.curPoss) { this.curPoss.end = this.clock; this.curPoss.endT = this.time; this.curPoss.how = why; this.curPoss.q2 = this.period; }
      this.curPoss = { team, why, q: this.period, c0: this.clock, t0: this.time, cross: null };
      (this.possLog ||= []).push(this.curPoss); if (this.possLog.length > 600) this.possLog.shift();
      this.offTurnover = /steal|turnover|violation|out of bounds|shot clock|backcourt|5 seconds/.test(why) && this.off != null;
      this.off = team; this.possStartT = this.time; this.possWhy = why; this.secondChance = false;
      this.shotClock = this.rules.shotClock; this.bc = { t: 0, crossed: false };
      this.stats.possession(team, why);
      for (const T of this.tactics) T.rematch = true;
    }
  }
  turnover(team, kind, who = null, stealBy = null, restart = null) {
    this.stats.turnover(team, who, kind, stealBy);
    if (restart) this.inbound(1 - team, restart, kind); else this.setPossession(1 - team, kind);
  }

  // ---------------------------------------------------------------- events (game/world.js forwards every world event)
  onEvent(e) {
    if (this.state === 'over' || this.state === 'pre') return;
    if (!this.involves(e) && e.k !== 'violation') return;
    this.ref.onEvent(e);
    if (e.k === 'free') {
      const by = e.by;
      if (!by?.rec || !this.isIn(by)) return;
      // a free throw leaves the hand (after the last one it's a shot like any other: box out, crash, get back)
      if (e.why === 'shot' && this.state === 'ft' && this.fts && by === this.fts.rec.a) {
        const F = this.fts; F.air = { ball: e.b, rec: e.b.shot, t: this.time };
        if (F.k >= F.n - 1) { this.shot = { by, ball: e.b, rec: e.b.shot, t: this.time, team: by.rec.team, ft: true }; this.setState('shot', 'free throw'); this.clockOn = false; }
        return;
      }
      if (e.why === 'shot') {
        this.shot = { by, ball: e.b, rec: e.b.shot, t: this.time, team: by.rec.team, fastBreak: this.time - this.possStartT < 7 && /rebound|steal|turnover|loose/.test(this.possWhy), secondChance: this.secondChance, offTurnover: this.offTurnover };
        this.stats.shot(e.b.shot, by);
        this.ref.released(this.shot);
        this.setState('shot', 'shot');
        return;
      }
      if (e.why === 'pass') {
        this.lastPass = { from: by.rec, to: e.b.passTo?.rec || null, t: this.time };
        if (this.state === 'inbound' && this.inb && by === this.inb.who?.a) { this.inb.passed = true; this.inb.passT = this.time; }
        return;                                                  // (a pass: the team still has it)
      }
      // knocked away, fumbled, stripped: a loose ball (the team that last had it hasn't lost it yet)
      if (this.state === 'live' || this.state === 'inbound') { this.looseFrom = { team: by.rec.team, who: by.rec, why: e.why, t: this.time }; this.setState('loose', e.why); }
      return;
    }
    if (e.k === 'touch' && e.by?.rec && this.isIn(e.by)) {
      if (e.kind === 'block' && this.shot && e.by.rec.team !== this.shot.team && !this.shot.blocked) { this.shot.blocked = e.by; this.stats.block(e.by, this.shot.by); }
      if (e.holder && e.by.rec.team !== e.holder.rec?.team) this.lastDefTouch = { by: e.by.rec, t: this.time };
      if (!e.holder && e.b?.why === 'pass' && e.by.rec.team !== e.b.by?.rec?.team) this.lastDefTouch = { by: e.by.rec, t: this.time, pass: true };
      return;
    }
    if (e.k === 'judged' && this.fts?.air && e.rec === this.fts.air.rec) { this.ftJudged(!!e.made); return; }
    if (e.k === 'judged' && this.shot && e.rec === this.shot.rec) {
      const S = this.shot;
      if (e.made) {
        // (points for the basket the ball went through: its own team's basket gives the points to the other team)
        const hoopTeam = this.attack[0] === S.rec.hoop ? 0 : this.attack[1] === S.rec.hoop ? 1 : S.team;
        const pts = S.rec.pts || 2;
        this.score[hoopTeam] += pts;
        const assist = this.lastPass && this.lastPass.to === S.by.rec && this.time - this.lastPass.t < 5 && this.lastPass.from.team === S.team ? this.lastPass.from : null;
        if (hoopTeam === S.team) this.stats.made(S.by, pts, S.rec, { assist, fastBreak: S.fastBreak, secondChance: S.secondChance, offTurnover: S.offTurnover });
        this.shot = null; this.lastPass = null;
        const lateStop = this.clock <= this.rules.lateStop && this.period >= this.rules.quarters;
        if (lateStop) this.clockOn = false;
        // fouled on the way: it counts, and one more from the line (and-one)
        if (S.foul && hoopTeam === S.team) { this.ref.pending = null; this.freeThrows(S.by.rec, 1, 'and-one'); return; }
        // the other team inbounds from under the basket that was scored on
        const scoredOn = S.rec.hoop || this.attack[S.team];
        this.inbound(1 - hoopTeam, baselineSpot(scoredOn, this.rng() < 0.5 ? -1 : 1), `made ${pts}`, { madeBasket: true });
      } else {
        // fouled and missed: no field-goal attempt; two or three from the line
        if (S.foul) { this.ref.pending = null; this.stats.unshot(S.rec, S.by); this.freeThrows(S.by.rec, S.rec.pts || 2, 'shooting foul'); return; }
        this.stats.missed(S.by, S.rec);
        this.shot.missed = true; this.shot.rim = (S.ball?.rimHits || 0) > 0 || !!S.ball?.boarded;
        this.setState('rebound', e.o?.kind || 'miss');
      }
      return;
    }
    if (e.k === 'catch' && e.p?.rec && this.isIn(e.p)) { this.lastCatchT = this.time; this.onCatch(e.p); }
    else if (e.k === 'violation' && e.by?.rec && this.isIn(e.by) && e.live && this.rules.footwork === 'strict' && e.by.rec.team === this.off && (this.state === 'live')) {
      this.turnover(this.off, e.kind === 'doubleDribble' ? 'double dribble' : e.kind === 'carry' ? 'carrying' : 'travelling', e.by.rec, null, outSpot(e.by.pos.x, e.by.pos.y));
    } else if (e.k === 'tieUp' && (this.isIn(e.a) || this.isIn(e.b))) {
      // a held ball: the possession arrow (a jump ball only to start a game / an overtime)
      const to = this.arrow; this.arrow = 1 - to;
      this.stats.say('jump', `held ball - ${this.teams[to].name} by the arrow`, { team: to });
      const b = this.world.balls.find((q) => q.scene === this.scene) || e.ball;
      this.inbound(to, outSpot(b?.x ?? e.a.pos.x, b?.y ?? e.a.pos.y), 'held ball');
    }
  }
  onCatch(p) {
    const r = p.rec;
    // (a last free throw grabbed before it was judged: it missed)
    if (this.state === 'shot' && this.fts?.air) this.ftJudged(false);
    const s = this.state;
    if (s === 'inbound') {
      if (this.inb && p === this.inb.who?.a && !this.inb.passed) return;          // (the inbounder taking the ball from the official)
      this.inb = null; this.clockOn = true;
      if (r.team !== this.off) this.turnover(this.off, 'inbound stolen', null, r);
      else this.shotClock = Math.min(this.shotClock, this.rules.shotClock);
      this.setState('live', 'inbounded');
      return;
    }
    if (s === 'shot' || s === 'rebound') {
      const S = this.shot;
      const offensive = r.team === (S?.team ?? this.off);
      if (S?.missed || s === 'rebound') this.stats.rebound(p, offensive);
      if (offensive) { this.shotClock = S?.rim ? Math.max(this.shotClock, this.rules.offRebClock) : this.shotClock; this.secondChance = true; }
      this.shot = null;
      if (!offensive) this.setPossession(r.team, 'defensive rebound');
      this.setState('live', offensive ? 'offensive rebound' : 'defensive rebound');
      return;
    }
    if (s === 'loose') {
      const L = this.looseFrom;
      if (L && r.team !== L.team) {
        const thief = this.lastDefTouch && this.time - this.lastDefTouch.t < 2.5 && this.lastDefTouch.by.team === r.team ? this.lastDefTouch.by : r;
        this.turnover(L.team, L.why === 'pass' ? 'bad pass' : L.why === 'stripped' ? 'stripped' : 'lost ball', L.who, thief);
        this.setState('live', 'steal');
      } else this.setState('live', 'recovered');
      this.looseFrom = null;
      return;
    }
    if (s === 'live') {
      // a pass caught by the other team: an interception
      if (r.team !== this.off) {
        const from = this.lastPass?.from || null;
        this.turnover(this.off, 'bad pass', from, r);
        this.setState('live', 'steal');
      }
    }
  }

  // ---------------------------------------------------------------- restarts
  // an inbound: the team gets the ball out of bounds at this spot; the inbounder walks there, the official hands
  // it over, he has 5 s to pass it in; the clock starts when someone on the floor touches it
  inbound(team, spot, why, { madeBasket = false } = {}) {
    // (the ball is dead: nobody plays it)
    const w = this.world;
    for (let i = w.balls.length - 1; i >= 0; i--) if (w.balls[i].scene === this.scene) w.balls.splice(i, 1);
    for (const q of this.players) if (q.ball || q.move?.shot) takeBall(q);
    this.shot = null; this.lastPass = null;
    this.setPossession(team, why);
    if (!madeBasket || this.clock <= this.rules.lateStop && this.period >= this.rules.quarters) this.clockOn = false;
    // (substitutions come in at the dead ball, before anyone takes it out)
    this.coach[0].deadBall(); this.coach[1].deadBall();
    // the inbounder: after a made basket a big usually takes it out; otherwise whoever's nearest the spot
    const cands = [...this.teams[team].onCourt];
    cands.sort((a, b) => (Math.hypot(a.a.pos.x - spot.x, a.a.pos.y - spot.y) + (madeBasket ? 30 * a.roles.handler : 0)) - (Math.hypot(b.a.pos.x - spot.x, b.a.pos.y - spot.y) + (madeBasket ? 30 * b.roles.handler : 0)));
    this.inb = { team, spot, who: cands[0], why, t0: this.time, given: false, passed: false, madeBasket };
    this.setState('inbound', why);
    // (nba-04) a coach may stop the game here (the team getting the ball, or the other one): a timeout
    for (const c of [this.coach[team], this.coach[1 - team]]) if (c.wantsTimeout()) { this.timeout(c.team, c.toWhy); break; }
  }
  // a timeout: everyone stops; the bodies get the real 75 s of rest; the coaches may substitute; then the inbound
  timeout(team, why) {
    const tm = this.teams[team], R = this.rules;
    tm.timeouts--; if (this.period === R.quarters) { tm.toQ4++; if (this.clock <= 180) tm.toLate++; } if (this.period > R.quarters) tm.toOT++;
    this.stats.say('timeout', `timeout ${tm.name} (${why}); ${tm.timeouts} left`, { team });
    this.restFor(R.restTimeout);
    this.coach[0].deadBall(); this.coach[1].deadBall();
    if (this.inb) { this.pickInbounder(this.inb); this.inb.given = false; this.inb.t0 = this.time; }
    this.clockOn = false;                                                  // (it starts again on the inbound's touch)
    this.setState('timeout', why);
  }
  // every player's body rests this long (standing, no ball): the condition model stepped through it
  restFor(secs) {
    const h = 0.5;
    for (const tm of this.teams) for (const r of tm.roster) {
      const a = r.a, v = { x: a.vel.x, y: a.vel.y }; a.vel.x = a.vel.y = 0;
      for (let t = 0; t < secs; t += h) conditionStep(a, h, REST_IN);
      a.vel.x = v.x; a.vel.y = v.y;
    }
  }
  // (nba-03) a common foul before the penalty: the ball out of bounds at the nearest sideline. The shot clock: a new
  // 24 for the other team, at least 14 if the same team keeps it in its front court, 24 in its back court
  foulInbound(team, at, kind) {
    const sc = this.shotClock, same = team === this.off, front = where(this.attack[team], at.x, at.y).front;
    this.inbound(team, this.sideSpot(at), `foul (${kind})`);
    if (same) { if (front) this.shotClock = Math.max(sc, this.rules.offRebClock); else { this.shotClock = this.rules.shotClock; this.bc = { t: 0, crossed: false }; } }
  }
  // an offensive foul: a turnover; the other team takes it out on the side (a shot already up doesn't count)
  offensiveFoul(rec, kind, at) { this.turnover(rec.team, `offensive foul (${kind})`, rec, null, this.sideSpot(at)); }
  sideSpot(at) { return { x: Math.max(COURT.x + 4, Math.min(COURT.x + COURT.w - 4, at.x)), y: at.y < COURT.y + COURT.h / 2 ? COURT.y - 1.2 : COURT.y + COURT.h + 1.2, side: 'sideline' }; }
  // free throws: a dead ball; the clock stops; subs may come in (not the shooter); everyone lines up; the shooter
  // gets the ball at the line and takes his own shot - the same body, shot controller and ball flight as any shot,
  // with his free-throw skill in place of his mid-range skill for that one release (rested, no defender, his
  // routine). Made: a point. Between shots the ball is dead; after the last one it's live: a miss is a rebound
  // (the clock starts again), a make is the other team's ball from the baseline; a miss that touches nothing but
  // air is a violation (their ball)
  freeThrows(rec, n, why) {
    const w = this.world;
    for (let i = w.balls.length - 1; i >= 0; i--) if (w.balls[i].scene === this.scene) w.balls.splice(i, 1);
    for (const q of this.players) if (q.ball || q.move?.shot) takeBall(q);
    this.shot = null; this.lastPass = null; this.inb = null; this.looseFrom = null; this.ref.pending = null;
    this.clockOn = false;
    if (rec.team !== this.off) this.setPossession(rec.team, 'free throws');
    this.coach[0].deadBall(rec); this.coach[1].deadBall(rec);
    // (the shooter must be on the floor - the ball handed to a man on the bench goes into the bench's scene: if he
    // isn't, his team's best free-throw shooter on the floor takes them)
    if (!rec.onCourt) rec = [...this.teams[rec.team].onCourt].sort((x, y) => (y.a.d.team?.ft ?? 0) - (x.a.d.team?.ft ?? 0))[0];
    const F = this.fts = { rec, n, k: 0, why, team: rec.team, hoop: this.attack[rec.team], t0: this.time, given: false, air: null, made: 0 };
    F.spots = this.ftSpots(F);
    this.stats.say('ft', `${rec.name} to the line for ${n} (${why})`, { team: rec.team });
    this.setState('ft', why);
  }
  // the line-up: the shooter behind the line; the lane spaces to the best rebounders (the defense has the first
  // space on each side and a third space, the shooting team the second spaces); the rest back behind the arc
  ftSpots(F) {
    const H = F.hoop, S = new Map(), L = LANE_HALF + 0.9;
    const reb = (r) => (r.roles.rebounder ?? 0.5) + 0.5 * (r.roles.big ?? 0.5);
    const offs = this.teams[F.team].onCourt.filter((r) => r !== F.rec).sort((a, b) => reb(b) - reb(a));
    const defs = [...this.teams[1 - F.team].onCourt].sort((a, b) => reb(b) - reb(a));
    S.set(F.rec, at(H, FT_DEPTH + 0.7, 0));
    const D = [at(H, 4.3, -L), at(H, 4.3, L), at(H, 10.3, -L), at(H, 25, 9), at(H, 33, -14)], O = [at(H, 7.3, L), at(H, 7.3, -L), at(H, 27, -10), at(H, 40, 8)];
    defs.forEach((r, i) => S.set(r, D[i] || at(H, 30, 0)));
    offs.forEach((r, i) => S.set(r, O[i] || at(H, 30, 0)));
    return S;
  }
  ftStep() {
    const F = this.fts;
    if (!F || F.air || F.given) return;
    const who = F.rec.a, S = F.spots.get(F.rec), wait = this.time - F.t0, d = Math.hypot(who.pos.x - S.x, who.pos.y - S.y);
    const set = [...F.spots].every(([r, P]) => !r.onCourt || Math.hypot(r.a.pos.x - P.x, r.a.pos.y - P.y) < 2.5);
    if ((wait > (F.k ? 0.9 : 1.5) && d < 1 && (set || wait > 5)) || wait > 8) {
      if (d >= 1) this.teleport(who, S.x, S.y, Math.atan2(F.hoop.y - S.y, F.hoop.x - S.x));
      this.giveBall(who);
      who.ath?.addMod({ id: 'freeThrow', source: 'free throw', caps: { 'shotSkill.mid': { mul: 0, add: ftSkill(who) }, 'sh.set.sig': { mul: FT_CAL.sig } } });
      F.given = true; F.givenT = this.time;
    }
  }
  ftJudged(made) {
    const F = this.fts, by = F.rec.a, last = F.k >= F.n - 1, ball = F.air?.ball;
    by.ath?.removeMod('freeThrow');
    if (made) { this.score[F.team] += 1; F.made++; }
    this.stats.ft(by, made);
    F.air = null; F.k++;
    if (!last) { F.given = false; F.t0 = this.time; return; }
    this.fts = null;
    if (made) { this.shot = null; this.inbound(1 - F.team, baselineSpot(F.hoop, this.rng() < 0.5 ? -1 : 1), 'free throw made', { madeBasket: true }); return; }
    if (ball && !(ball.rimHits > 0) && !ball.boarded) { this.shot = null; this.inbound(1 - F.team, { x: at(F.hoop, FT_DEPTH, 0).x, y: COURT.y - 1.2, side: 'sideline' }, 'free throw: nothing but air'); return; }
    if (this.shot) { this.shot.missed = true; this.shot.rim = true; }
    this.setState('rebound', 'missed free throw');
  }
  pickInbounder(I) {
    const c = [...this.teams[I.team].onCourt].sort((a, b) => Math.hypot(a.a.pos.x - I.spot.x, a.a.pos.y - I.spot.y) - Math.hypot(b.a.pos.x - I.spot.x, b.a.pos.y - I.spot.y));
    I.who = c[0];
  }

  // ---------------------------------------------------------------- every substep (a world stage)
  step(h) {
    if (this.state === 'pre' || this.state === 'over') return;
    this.time += h; this.t += h;
    for (const T of this.tactics) T.update(h);
    this.ref.step();
    const holders = this.players.filter((a) => a.ball).length; if (holders > 1) this.doubleHold++;
    // (a hang on the rim with no dunk left to step it is let go - a body otherwise stays frozen in the air for the rest
    // of the game, out of the play: see takeBall)
    for (const a of this.players) if (a.hangState && !a.move?.shot) { a.hangState = null; a.vz = Math.min(a.vz ?? 0, 0); this.hangsFreed = (this.hangsFreed || 0) + 1; }
    // ---- between periods
    if (this.state === 'break') { if (this.t > this.rules.breakSecs) this.startPeriod(); return; }
    if (this.state === 'timeout') { if (this.t > this.rules.timeoutSecs) this.setState('inbound', 'after the timeout'); return; }
    // ---- clocks
    // (a whistle for a shooting foul stops the clocks while the shot plays out)
    const running = this.clockOn && !this.ref.pending && (this.state === 'live' || this.state === 'shot' || this.state === 'rebound' || this.state === 'loose' || (this.state === 'inbound' && this.inb?.madeBasket));
    if (running) {
      const dt = Math.min(h, this.clock);
      this.clock -= dt; this.stats.tick(dt);
      if (this.state === 'live' || this.state === 'loose') this.shotClock -= dt;
    }
    // ---- the inbound
    if (this.state === 'inbound' && this.inb) this.inboundStep();
    if (this.state === 'ft') this.ftStep();
    if (this.state !== 'break') this.ballWatch(h);
    // ---- live ball: out of bounds, shot clock, backcourt
    if (this.state === 'live' || this.state === 'loose' || this.state === 'rebound' || this.state === 'shot') this.liveChecks(h);
    // ---- the period ends (a shot already in the air finishes first)
    if (this.clock <= 0 && this.state !== 'shot' && this.state !== 'break' && this.state !== 'ft' && !this.ref.pending) this.endPeriod();
  }
  inboundStep() {
    const I = this.inb;
    // (the inbounder has left the floor before getting the ball: somebody else takes it out)
    if (!I.who?.onCourt && !I.passed) { if (I.who?.a?.ball) takeBall(I.who.a); this.pickInbounder(I); I.given = false; I.t0 = this.time; }
    const who = I.who?.a;
    if (!who) return;
    if (!I.given) {
      const d = Math.hypot(who.pos.x - I.spot.x, who.pos.y - I.spot.y);
      if (d < 2.2 || this.time - I.t0 > 6) { if (d >= 2.2) this.teleport(who, I.spot.x, I.spot.y); this.giveBall(who); I.given = true; I.givenT = this.time; }
      return;
    }
    // five seconds to get it in
    if (!I.passed && who.ball && this.time - I.givenT > this.rules.inboundCount) { this.turnover(I.team, '5 seconds', I.who, null, I.spot); return; }
    // the inbound pass went nowhere (nobody caught it, it's lying on the floor): it's a loose ball now
    if (I.passed && this.time - I.passT > 2.5 && !this.holder) { this.looseFrom = { team: I.team, who: I.who, why: 'pass', t: this.time }; this.inb = null; this.clockOn = true; this.setState('loose', 'inbound loose'); }
  }
  // the game's ball has to be somewhere: in a player's hands or loose on the floor. If it's nowhere for a moment
  // (a bug), play restarts with the team that had it - and it's counted (it must stay 0)
  ballWatch(h) {
    const has = !!this.holder || this.world.balls.some((b) => b.scene === this.scene) || (this.state === 'inbound' && !this.inb?.given) || (this.state === 'ft' && !this.fts?.given);
    if (has) { this.lostT = 0; return; }
    if ((this.lostT = (this.lostT || 0) + h) > 1) { this.ballLost = (this.ballLost || 0) + 1; this.stats.say('bug', 'the ball was lost track of: restart'); this.lostT = 0; const t = this.off ?? 0; this.inbound(t, outSpot(MID_X, COURT.y), 'restart (lost ball)'); }
  }
  liveChecks(h) {
    if (this.ref.pending) return;                                         // (the whistle has gone: the shot plays out)
    const w = this.world, holder = this.holder;
    // out of bounds: a holder over the line; a ball of the game on (or near) the floor outside the court
    if (holder && !inCourt(holder.pos.x, holder.pos.y, -0.2)) {
      // (what he was doing when he stepped out: for the report)
      (this.oobLog ||= []).push({ q: this.period, clock: +this.clock.toFixed(1), who: holder.rec.name, x: +holder.pos.x.toFixed(1), y: +holder.pos.y.toFixed(1), doing: holder.ctrl?.info?.state || '', why: holder.ctrl?.info?.why || '', after: this.time - (this.lastCatchT ?? 0) });
      this.turnover(holder.rec.team, 'out of bounds', holder.rec, null, outSpot(holder.pos.x, holder.pos.y)); return;
    }
    for (const b of w.balls) {
      if (b.scene !== this.scene || b.heldBy) continue;
      if (b.shot && !b.shot.judged && b.z > 3) continue;                  // (a shot still in the air)
      if (!inCourt(b.x, b.y, 0.1) && b.z < 3.2) {
        const last = (b.lastTouch || b.by)?.rec, team = last ? last.team : this.off ?? 0;
        if (this.state === 'rebound' || this.state === 'shot') this.stats.teamRebound(1 - team, false);
        if (this.state === 'live' && team === this.off) this.turnover(team, 'out of bounds', last || null, null, outSpot(b.x, b.y));
        else this.inbound(1 - team, outSpot(b.x, b.y), 'out of bounds');
        return;
      }
    }
    if (this.state !== 'live' || this.off == null) return;
    // the shot clock (it doesn't run while a shot is up)
    if (this.shotClock <= 0) { const b = holder?.ball || w.balls.find((q) => q.scene === this.scene); this.turnover(this.off, 'shot clock', holder?.rec || null, null, outSpot(b?.x ?? MID_X, b?.y ?? COURT.y)); return; }
    // eight seconds to get it over half court
    const ballAt = holder ? holder.pos : (w.balls.find((q) => q.scene === this.scene) || null);
    if (ballAt && !this.bc.crossed) {
      if (where(this.attack[this.off], ballAt.x, ballAt.y).front) { this.bc.crossed = true; if (this.curPoss && this.curPoss.cross == null) this.curPoss.cross = this.clock; }
      else if ((this.bc.t += h) > this.rules.backcourtCount) this.turnover(this.off, '8 seconds', holder?.rec || null, null, outSpot(MID_X - 0.5 * this.attack[this.off].dir * 2, COURT.y));
    }
  }
  endPeriod() {
    const R = this.rules;
    this.stats.say('period', `end of ${this.period <= R.quarters ? 'Q' + this.period : 'OT' + (this.period - R.quarters)}: ${this.teams[0].name} ${this.score[0]} - ${this.score[1]} ${this.teams[1].name}`);
    const last = this.period >= R.quarters;
    if (last && this.score[0] !== this.score[1]) { this.clockOn = false; this.setState('over', 'final'); this.stats.say('final', `final: ${this.score[0]} - ${this.score[1]}`); return; }
    // (the ball is dead)
    const w = this.world;
    for (let i = w.balls.length - 1; i >= 0; i--) if (w.balls[i].scene === this.scene) w.balls.splice(i, 1);
    for (const q of this.players) if (q.ball || q.move?.shot) takeBall(q);
    this.shot = null; this.clockOn = false;
    this.setState('break', 'end of period');
  }
  startPeriod() {
    const R = this.rules;
    this.restFor(this.period === 2 ? R.restHalf : R.restQuarter);
    this.period++;
    this.clock = this.period <= R.quarters ? R.quarterLen : R.otLen;
    if (this.period === 3) this.attack = [this.attack[1], this.attack[0]];        // half time: switch baskets
    this.ref.periodStart();
    for (const c of this.coach) c.periodBreak();
    // who starts: the arrow for the 2nd and 3rd, the opening tip's winner for the 4th, a (seeded) tip in overtime
    let team;
    if (this.period === 2 || this.period === 3) team = 1 - this.tipWinner;
    else if (this.period === 4) team = this.tipWinner;
    else team = this.rng() < 0.5 ? 0 : 1;
    this.stats.say('period', `start of ${this.period <= R.quarters ? 'Q' + this.period : 'OT' + (this.period - R.quarters)}`);
    this.inbound(team, baselineSpot(this.attack[1 - team], 1), 'start of period');
  }
  stop() {
    const w = this.world;
    for (const tm of this.teams) for (const r of tm.roster) w.remove(r.a);
    for (let i = w.balls.length - 1; i >= 0; i--) if (w.balls[i].scene === this.scene) w.balls.splice(i, 1);
    const i = w.matches.indexOf(this); if (i >= 0) w.matches.splice(i, 1);
    if (w.teamGame === this) w.teamGame = null;
    this.state = 'over';
  }
}

// the game takes the ball out of a player's hands (a dead ball, a restart, a substitution): whatever he was doing with
// it ends too - a shot or a dunk under way is aborted, a dribble stops. (nba-03: a dunk approach that ran on after the
// ball was gone at the end of a quarter read the missing ball: the intermittent "reading 'x'" crash of nba-02)
function takeBall(q) {
  if (q.move?.shot) q.sc?.abort?.('dead ball');
  if (q.move?.dribble) q.db?.abort?.('dead ball');
  // (a dunk cut off while he hangs on the rim: he lets go - the abort is only seen by the dunk's next frame, and the
  // move goes now, so the hang stayed: a body held by a pendulum nobody stepped, frozen in the air for the rest of
  // the game (rig.js fall() lets go the same way). Gravity brings him down)
  if (q.hangState) { q.hangState = null; q.vz = Math.min(q.vz ?? 0, 0); }
  q.ball = null; q.dr.phase = 'none'; q.move = null;
}

// a free throw, for that one release: his free-throw rating (team.ft) as the mid-range skill, and the set shot's
// error scaled by the routine (the same unhurried, practised motion every time - no defender, no clock, no legs to
// find). Calibrated so that the shot controller's set shot from the line makes what the rating means: 60 (an
// average NBA player) about 78% (docs/NBA.md 5c, TT.ftBattery)
export const FT_CAL = { k: 1, add: 0, sig: 0.7 };
const ftSkill = (a) => Math.max(0, Math.min(1, (a.d.team?.ft ?? 0.6) * FT_CAL.k + FT_CAL.add));

// the world's hooks (game/world.js): every event, every substep, to every team game that's on
export function teamEvent(world, e) { for (const m of world.matches) if (m.team) m.onEvent(e); }
export function teamStep(world, h) { for (const m of world.matches) if (m.team) m.step(h); }
