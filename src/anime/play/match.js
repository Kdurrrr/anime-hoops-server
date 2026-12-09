// AnimeMatch: the match-state machine, the clock, scoring, possession and restarts (A7; directive §5, §31;
// docs/anime/play-match.md). Every rule is parity (parity/match.js, through play/modes.js rules()).
// B:Z casual: a 7:20 clock (match.clock), no cap (match.scoreCap), after a score the team scored on gets the ball
// (match.afterScore), a 2.5 s dead time (match.scoreReset). On a full court with team-mates that team passes it in
// from under its own basket (match.inbound; play/inbound.js). No referee, no fouls, no shot clock, no
// check-up, no out of bounds (walls: play/court.js). The 2 / 3 is decided where the ball left the hand (match.scorePos).
//
// States (each transition emits 'match:<state>' on the Styles bus, payload { t, who, state, from, ... }):
//   prep -> tip -> live <-> scoreReset -> restart -> live ... -> ending (0:00 with a shot in the air) -> results
//   results -> rematch -> prep ...           stop() leaves (back to the lobby / pick screen)
// The engine reads `phase`: 'live' in live, 'over' in results, 'dead' otherwise (actions need live; nobody catches).
//
// install(play) -> play.match
//   start({ mode, sim, you, seed, rules, styles, brainFor, walls }) -> AnimeMatch | null (null: unknown mode)
//   current() -> the AnimeMatch running now (or null); stop()
//   classify(p, x, y, hoop?) -> { pts, three, D }        the score a release here is worth (A5's hook)
//   noteRelease(p, { rec, ball, x, y, hoop }) -> { pts, three, D }   A5 calls it AT the release: stamps rec.matchPts
//   scored({ by, hoop, pts, rec, ball }) -> { ok, reason, team, pts }  the one entry for a basket (world 'judged'
//                                         made events come here by themselves; a finish that scores without a
//                                         judged event calls it; once per rec / ball)
//   canFinish(p) -> { ok, reason }        clear-back (half court): 'not cleared' until the ball has been past the arc
//
// directive 11 (W2; docs/anime/WORLD-PLAN.md "The lobby game"): start({ mode: 'lobby' }) -> LobbyMatch. Always 'live',
// no clock, no score, no end, no possession resets or inbounds; its members are on nobody's team (the engine makes
// each his own side: anyone steals from, blocks and contests anyone, a free pass is caught by whoever reaches it). The
// hoop you shoot at is the nearer one. A basket is an event only (match:lobbyScore), the ball stays live. One game ball:
// put back at the stage's ball spot when it is lost, when it leaves the roam bounds (match.lobby.ball.out) or when it
// rests out of reach (match.lobby.ball.rest) - match:lobbyBall. Bodies are held inside the roam bounds every frame.
//   m.addMember(a) / m.removeMember(a, why)   (the room's seat.add / seat.remove: a held ball drops loose at his feet)
//   m.spawnSpot() -> { x, y, face, score }     the next free lobby spot (stage spots, then rings around them)
import { REASON, EV, POSS, actFamily } from './contracts.js';
import { Ball } from '../../rig.js';
import { FreeBall } from '../../hoop.js';
import { sweepWorld } from '../modes/team.js';

export const STATES = Object.freeze(['prep', 'tip', 'live', 'scoreReset', 'restart', 'ending', 'results', 'rematch', 'stopped']);
const PHASE = { prep: 'dead', tip: 'dead', live: 'live', scoreReset: 'dead', restart: 'dead', ending: 'dead', results: 'over', rematch: 'dead', stopped: 'over' };
const NOT_CLEARED = 'not cleared';

// the ball out of a player's hands at a dead ball (team/game.js takeBall)
function takeBall(q) {
  if (q.move?.shot) q.sc?.abort?.('dead ball');
  if (q.move?.dribble) q.db?.abort?.('dead ball');
  if (q.hangState) { q.hangState = null; q.vz = Math.min(q.vz ?? 0, 0); }
  q.ball = null; if (q.dr) q.dr.phase = 'none'; q.move = null;
}
// put a body down on its feet at a spot (team/game.js teleport)
export function teleport(a, x, y, facing) {
  if (a.hangState || !a.grounded) { a.hangState = null; a.z = 0; a.vz = 0; a.grounded = true; a.jumpState = null; }
  a.pos.x = x; a.pos.y = y; a.vel.x = a.vel.y = 0;
  if (facing != null) a.facing = a.torsoAng = a.headAng = a.bodyFacing = facing;
  const r = { x: -Math.sin(a.facing), y: Math.cos(a.facing) };
  for (const f of a.feet || []) Object.assign(f, { x: x + r.x * f.side * 0.5, y: y + r.y * f.side * 0.5, planted: true, stepping: false });
}
const sameHoop = (a, b) => !!a && !!b && a.dir === b.dir && Math.abs(a.x - b.x) < 1;

export class AnimeMatch {
  constructor(play, R, opts = {}) {
    this.play = play; this.world = play.world; this.rules = R; this.mode = R.name; this.opts = opts;
    this.scene = null; this.team = false;                  // (team: false - catch.js's TeamGame pass rules stay off)
    this.seed = (opts.seed ?? 2026) >>> 0;
    const s = [0, 0];
    Object.defineProperties(s, { home: { get: () => s[0] }, away: { get: () => s[1] } });
    this.score = s;
    this.clock = R.clock; this.time = 0; this.t = 0; this.state = 'none'; this.why = '';
    this.history = []; this.log = []; this.games = 1;
    this.teams = [[], []]; this.S = null;
    this.possTeam = null; this.needClear = [false, false]; this.sudden = false; this.winnerTeam = null;
    this.judgedRecs = new WeakSet(); this.pending = null; this.restartTeam = null; this.lastScorer = null; this.inbounds = [0, 0];
    const H = play.court.hoops();
    // full court: home attacks the left basket (h0), away the right; half court: both attack h0
    this.attack = R.court === 'half' ? [H[0], H[0]] : [H[0], H[1]];
    // (never a `half` or a `poss`: the 1v1 fence (sim.js fenceBalls) and the layer's 1v1 branches stay off)
  }

  // ------------------------------------------------------------ what the engine, the Styles adapter and the AI read
  get phase() { return PHASE[this.state] || 'dead'; }
  get isOver() { return this.state === 'results' || this.state === 'stopped'; }
  get players() { const set = new Set([...this.teams[0], ...this.teams[1]]); return this.world.athletes.filter((a) => set.has(a)); }
  get you() { return this.S?.adopted?.a || null; }
  get human() { return this.you; }
  get home() { return [...this.teams[0]]; }
  get away() { return [...this.teams[1]]; }
  get halfCourt() { return this.rules.court === 'half'; }
  // the full court for a grown half-court game: both baskets, no clear-back, the inbound by the row's rule, the NvN name
  applyCourt() {
    const court = this.pendingCourt; this.pendingCourt = null;
    if (court !== 'full' || this.rules.court === 'full') return;
    const H = this.play.court.hoops(), row = this.play.modes?.mode?.(`${this.rules.size}v${this.rules.size}`);
    if (row?.court !== 'full') return;            // (shrunk back to 1v1 before the dead ball: stays half court)
    this.rules.court = 'full'; this.rules.clearBack = false;
    if (row?.court === 'full' && row.inbound) this.rules.inboundRule = row.inbound;
    Object.assign(this.rules, this.play.modes.resized(this.rules, this.rules.size));
    this.mode = this.rules.name;
    this.attack = [H[0], H[1]]; this.needClear = [false, false];
    this.play.emit(EV.MATCH + 'court', { court: 'full', size: this.rules.size });
  }
  get holder() { return this.players.find((a) => a.ball) || null; }
  get off() { return this.possTeam; }
  // the basket being attacked now (the team with the ball's), for the camera and legacy readers
  get hoop() { return this.attack[this.possTeam ?? 0]; }
  // who the camera pairs you with: the nearest opponent
  get opponent() {
    const y = this.you; if (!y) return null;
    let best = null, bd = Infinity;
    for (const q of this.teams[1 - (this.teamOf(y) < 0 ? 0 : this.teamOf(y))]) { const d = Math.hypot(q.pos.x - y.pos.x, q.pos.y - y.pos.y); if (d < bd) { bd = d; best = q; } }
    return best;
  }
  isIn(p) { return !!p && (this.teams[0].includes(p) || this.teams[1].includes(p)); }
  teamOf(p) { return this.teams[0].includes(p) ? 0 : this.teams[1].includes(p) ? 1 : -1; }
  // the engine's controllers (HumanController, AIBrain) ask the match for a role, as they do of TeamGame / Match
  role(p) { const t = this.teamOf(p); return this.possTeam == null ? 'loose' : t === this.possTeam ? 'offense' : 'defense'; }
  roleOf(p) { return this.isIn(p) ? this.role(p) : 'practice'; }
  sideOf(p) { const t = this.teamOf(p); return t < 0 ? null : t ? 'away' : 'home'; }
  teammatesOf(p) { const t = this.teamOf(p); return t < 0 ? [] : this.teams[t].filter((a) => a !== p); }
  opponentsOf(p) { const t = this.teamOf(p); return t < 0 ? [] : [...this.teams[1 - t]]; }
  hoopOf(p) { const t = this.teamOf(p); return t < 0 ? null : this.attack[t]; }
  defendHoopOf(p) { const t = this.teamOf(p); if (t < 0) return null; return this.halfCourt ? this.attack[0] : this.attack[1 - t]; }
  other(p) { const t = this.teamOf(p); if (t < 0) return null; const k = this.teams[t].indexOf(p); return this.teams[1 - t][k] || this.teams[1 - t][0] || null; }
  ownsBall(b) { return !!b && !b.test && (b.scene ?? null) === this.scene; }
  inPlay(b) { return this.ownsBall(b); }
  canCatch(p) { return this.state === 'live' && this.isIn(p); }
  winner() { return this.isOver ? this.winnerTeam : null; }
  get youWon() { return this.isOver && this.you && this.winnerTeam === this.teamOf(this.you); }
  clockText() { if (!this.rules.clock) return ''; const s = Math.max(0, Math.ceil(this.clock)); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; }
  hudState() {
    const cols = this.play.teams.colors(), over = this.isOver;
    return {
      you: { name: 'home', score: this.score[0], col: cols[0], label: this.mode },
      them: { name: 'away', score: this.score[1], col: cols[1], label: '', plural: this.rules.size > 1 },
      to: this.rules.scoreTo || null, clock: this.clockText(), state: this.state, phase: this.state === 'live' ? '' : this.state,
      needClear: this.rules.clearBack && this.possTeam != null ? this.needClear[this.possTeam] : false,
      over: over ? { won: this.youWon, tie: this.winnerTeam == null, winner: this.winnerTeam } : null,
    };
  }

  // ------------------------------------------------------------ lifecycle
  setState(s, why = '', extra = {}) {
    const from = this.state;
    this.state = s; this.why = why; this.t = 0;
    this.history.push({ state: s, from, why, t: this.time, clock: +this.clock.toFixed(3), score: [this.score[0], this.score[1]] });
    if (this.history.length > 400) this.history.splice(0, this.history.length - 400);
    this.play.emit(EV.MATCH + s, { who: extra.who ?? null, state: s, from, why, mode: this.mode, score: [this.score[0], this.score[1]], clock: this.clock, ...extra });
  }
  begin(S) {
    this.S = S; this.teams = S.teams;
    const w = this.world;
    this.prevMatch = w.match;
    w.match = this;
    if (this.opts.walls !== false) { this.play.court.applyWalls(); this.wallsOn = true; }
    this.clearBalls();
    this.formation(null);
    this.setState('prep', 'match started');
    return this;
  }
  // remove every game ball (free or held): the dead ball between plays
  clearBalls() {
    const w = this.world;
    for (let i = w.balls.length - 1; i >= 0; i--) if (this.ownsBall(w.balls[i])) w.balls.splice(i, 1);
    for (const q of this.players) if (q.ball) takeBall(q);
  }
  // everyone to the restart formation (parity match.spawn.full / half). offTeam: the team with the ball (half court)
  formation(offTeam) {
    const C = this.play.court, P = this.play.P;
    for (const t of [0, 1]) this.teams[t].forEach((a, k) => {
      let spot, face;
      if (this.halfCourt) {
        const hoop = this.attack[0], tab = P('match.spawn.half')[t === (offTeam ?? 0) ? 'off' : 'def'], s = tab[k % tab.length];
        spot = C.place(hoop, s[0], s[1]); face = Math.atan2(hoop.y - spot.y, hoop.x - spot.x);
        if (t !== (offTeam ?? 0)) face += Math.PI;
      } else {
        const own = this.attack[1 - t], tab = P('match.spawn.full')[this.teams[t].length] || P('match.spawn.full')[5], s = tab[k % tab.length];
        spot = C.place(own, s[0], s[1]);
        const att = this.attack[t]; face = Math.atan2(att.y - spot.y, att.x - spot.x);
      }
      teleport(a, spot.x, spot.y, face);
    });
  }
  // the ball into p's hands at a restart (the ball authority if it offers one, else the way TeamGame hands it over)
  give(p, why) {
    this.clearBalls();
    let r = null;
    try { r = this.play.ball?.restart?.(p, { why, match: this }); } catch (e) { this.play.report(e, 'match give'); }
    if (!r?.ok || !p.ball) {
      p.ball = new Ball(p.pos.x, p.pos.y); p.ball.z = 3.5;
      if (this.scene) p.ball.scene = this.scene;
      if (p.dr) { p.dr.phase = 'gather'; p.dr.t = 0; }
      p.holdT = 0.25; p.move = null;
    }
    this.possTeam = this.teamOf(p);
    this.needClear = [false, false];
  }
  restarterOf(team) { return this.teams[team]?.[0] || null; }
  // who passes it in after a basket (null: no inbound). 'scoredOn': the team scored on, its players taking turns from
  // the last slot down (parity match.inbound.who); 'scorer': the scoring team's scorer
  inbounderOf(team) {
    const R = this.rules.inbound, T = this.teams[team] || [];
    if ((R !== 'scoredOn' && R !== 'scorer') || T.length < 2) return null;
    if (R === 'scorer') return this.lastScorer && this.teamOf(this.lastScorer) === team ? this.lastScorer : T[0];
    if (this.play.P('match.inbound.who') === 'slot0') return T[0];
    const n = this.inbounds[team]++;
    return T[T.length - 1 - (n % T.length)];
  }
  endActions(why) {
    const A = this.play.actions;
    for (const p of this.players) for (const r of [...(p.play?.runs || [])]) if (actFamily(r.id) !== 'ability') { try { A.end(p, why, r.id); } catch (e) { this.play.report(e, 'match endActions'); } }
  }

  tip() {
    this.setState('tip', 'initial possession');
    const sp = this.rules.startPoss;
    let team = sp === 'away' ? 1 : sp === 'home' ? 0 : this.play.rng(null, 'match.tip').int(2);
    if (!this.teams[team].length) team = 1 - team;
    const p = this.restarterOf(team);
    if (p) this.give(p, 'tip');
    this.setState('live', 'tip', { who: p, team });
  }
  restart() {
    const team = this.restartTeam ?? 0;
    // a half-court game grown live past 1v1 (play/roster.js resize) goes full court here, at the dead ball after a
    // score: everyone is repositioned anyway (WORLD-REPORT known issue, fixed 2026-12-06)
    if (this.pendingCourt) this.applyCourt();
    // the inbound (rules.inbound; play/inbound.js): one of the restarting team passes it in from under its own basket
    const scorer = this.inbounderOf(team);
    const p = scorer || this.restarterOf(team) || this.restarterOf(1 - team);
    this.setState('restart', 'after a score', { who: p, team });
    this.endActions('restart');
    // (request 14 §28: the ball-bound ability runs and the score transactions of the old possession end here)
    this.play.endBallWork?.('restart');
    this.clearBalls();
    if (this.rules.reposition) this.formation(team);
    if (scorer) this.play.inbound?.place?.(this, scorer, team);
    if (p) this.give(p, 'restart');
    this.restartTeam = null; this.lastScorer = null;
    this.setState('live', 'restart', { who: p, team, inbound: !!scorer });
    if (scorer) this.play.inbound?.begin?.(this, scorer, team);
  }

  // the one entry for a basket
  // (anime-34, play/score.js: `team` credits that team whoever scored - an own-basket conversion - and `key` is the
  // special scoring transaction's own once-only key)
  scored({ by = null, hoop = null, pts = null, rec = null, ball = null, team: forTeam = null, key: tkey = null } = {}) {
    if (!(this.state === 'live' || this.state === 'ending')) return { ok: false, reason: REASON.DEAD };
    const key = tkey || rec || ball;
    if (key && typeof key === 'object') { if (this.judgedRecs.has(key)) return { ok: false, reason: REASON.EXPIRED }; this.judgedRecs.add(key); }
    // the team credited: the one attacking that basket (a full court has one per basket); else the shooter's
    const ft = forTeam ?? rec?.matchTeam ?? null;
    let team = ft === 0 || ft === 1 ? ft : -1;
    const H = hoop || rec?.hoop || ball?.shot?.hoop;
    if (team < 0 && H && !this.halfCourt) team = sameHoop(H, this.attack[0]) ? 0 : sameHoop(H, this.attack[1]) ? 1 : -1;
    if (team < 0) team = this.teamOf(by || rec?.by);
    if (team < 0) return { ok: false, reason: REASON.NO_TARGET };
    let v = pts ?? rec?.matchPts ?? rec?.pts ?? this.rules.points.inside;
    const buzzer = this.state === 'ending';
    // clear-back (half court): an uncleared basket doesn't count, and the ball goes to the other team
    if (this.rules.clearBack && this.needClear[team]) {
      this.log.push({ team, pts: 0, by: by || rec?.by || null, t: this.time, clock: this.clock, why: NOT_CLEARED });
      this.play.emit(EV.MATCH + 'noClear', { who: by || rec?.by || null, team });
      return this.afterBasket(1 - team, buzzer, { ok: true, reason: NOT_CLEARED, team, pts: 0 });
    }
    this.score[team] += v;
    this.log.push({ team, pts: v, by: by || rec?.by || null, t: this.time, clock: this.clock, buzzer, what: rec?.tech || rec?.cat || null });
    this.play.emit(EV.MATCH + 'score', { who: by || rec?.by || null, team, pts: v, buzzer, score: [this.score[0], this.score[1]], key: key && typeof key === 'object' ? key : null });
    // who restarts: the inbound rule first ('scoredOn': the team scored on; 'scorer': the scoring team, its scorer
    // passes it in), else parity match.afterScore
    const scorer = by || rec?.by || null, I = this.rules.inbound;
    this.lastScorer = scorer && this.teamOf(scorer) === team ? scorer : this.restarterOf(team);
    const next = I === 'scoredOn' ? 1 - team : I === 'scorer' || this.rules.afterScore === POSS.SCORER ? team : 1 - team;
    return this.afterBasket(next, buzzer, { ok: true, reason: null, team, pts: v });
  }
  afterBasket(nextTeam, buzzer, res) {
    const R = this.rules, [a, b] = this.score;
    const capped = R.scoreTo > 0 && (a >= R.scoreTo || b >= R.scoreTo);
    const mercy = R.mercy > 0 && Math.abs(a - b) >= R.mercy;
    if (buzzer || capped || mercy || this.sudden) { this.final(capped ? 'score cap' : mercy ? 'mercy' : this.sudden ? 'sudden death' : 'buzzer'); return res; }
    this.restartTeam = nextTeam;
    this.setState('scoreReset', res.reason || 'score', { team: res.team, pts: res.pts, next: nextTeam });
    return res;
  }
  // a shot in the air (released before the buzzer, not judged yet)
  shotInAir() { return this.world.balls.some((b) => this.ownsBall(b) && !b.heldBy && b.shot && !b.shot.judged); }
  buzzer() {
    this.clock = 0;
    if (this.rules.buzzer === 'release' && this.shotInAir()) { this.setState('ending', 'buzzer: a shot in the air'); return; }
    this.final('time');
  }
  final(why) {
    const [a, b] = this.score;
    if (a === b && this.rules.overtime === 'sudden' && why !== 'stopped') {
      this.sudden = true; this.clock = 0;
      this.setState('live', 'sudden death');
      return;
    }
    this.clearBalls();
    this.endActions('match over');
    this.winnerTeam = a === b ? null : a > b ? 0 : 1;
    this.setState('results', why, { winner: this.winnerTeam, tie: this.winnerTeam == null });
  }
  rematch() {
    if (this.state === 'stopped') return { ok: false, reason: REASON.EXPIRED };
    this.setState('rematch', 'run it back');
    this.games++;
    this.score[0] = 0; this.score[1] = 0; this.clock = this.rules.clock; this.sudden = false; this.winnerTeam = null;
    this.possTeam = null; this.needClear = [false, false]; this.restartTeam = null; this.lastScorer = null; this.inbounds = [0, 0]; this.judgedRecs = new WeakSet();
    this.endActions('rematch');
    this.clearBalls();
    // a new game starts clean (QA F7): the Styles layer's state as the harness's newGame resets it - abilities,
    // Zones and Awakenings ended, meters zeroed, statuses and cooldowns cleared, Styles kept (layer.reset also emits
    // 'layer:reset', which resets the play layer: actions, protection, p.play). The game's athletes are the world's.
    const L = this.play.layer;
    if (L?.reset) { try { L.reset({ seed: (L.rng?.seed ?? this.seed) + this.games * 1000 }); } catch (e) { this.play.report(e, 'match rematch reset'); } }
    this.formation(null);
    this.setState('prep', 'rematch');
    return { ok: true, reason: null };
  }
  // mid-match joining (parity match.joinMidMatch) and leaving (player removal): the team arrays only; a leaver with the
  // ball drops it (a loose ball, nobody's)
  // (play/roster.js passes the seat's { slot, pos, number }; without them the old defaults)
  join(a, team, { slot = this.teams[team]?.length ?? 0, pos = 'F', number = 2 + team * 10 + slot } = {}) {
    if (!this.play.P('match.joinMidMatch') || this.isIn(a) || (team !== 0 && team !== 1)) return { ok: false, reason: REASON.BAD_SPOT };
    if (!this.world.athletes.includes(a)) this.world.add(a, a.ctrl ?? null);
    a.animeTeam = team; a.playTeam = { team, slot, pos, number };
    this.teams[team].push(a);
    this.play.emit(EV.MATCH + 'join', { who: a, team });
    return { ok: true, reason: null };
  }
  leave(a) {
    const t = this.teamOf(a); if (t < 0) return { ok: false, reason: REASON.NO_TARGET };
    if (a.ball) { try { this.play.engine.dropBall(a, null, 'left'); } catch { takeBall(a); } if (a.ball) takeBall(a); }
    this.teams[t].splice(this.teams[t].indexOf(a), 1);
    if (this.possTeam === t && !this.holder) { /* the ball is loose: whoever collects it has it */ }
    this.play.emit(EV.MATCH + 'leave', { who: a, team: t });
    return { ok: true, reason: null };
  }
  stop() {
    if (this.state === 'stopped') return;
    const w = this.world;
    this.play.inbound?.reset?.();
    this.clearBalls();
    this.endActions('match stopped');
    this.setState('stopped', 'left');
    this.play.teams.despawn(this.S);
    if (this.wallsOn) { this.play.court.restoreWalls(); this.wallsOn = false; }
    if (w.match === this) w.match = this.prevMatch && this.prevMatch !== this ? this.prevMatch : null;
    sweepWorld(w);
    this.play.match?._ended?.(this);
  }

  // ------------------------------------------------------------ once a frame (sim.js, after the catches; dt = sim seconds)
  update(dt) {
    if (this.state === 'stopped' || !(dt > 0)) return;
    this.time += dt; this.t += dt;
    const R = this.rules;
    // this frame's baskets (the world judges every shot; a made one is a basket)
    for (const e of this.world.events) {
      if (e.k !== 'judged' || !e.made) continue;
      if (e.b && !this.ownsBall(e.b)) continue;
      if (this.state !== 'live' && this.state !== 'ending') { if (e.rec) this.judgedRecs.add(e.rec); continue; }
      this.scored({ by: e.by || e.rec?.by, rec: e.rec, ball: e.b, hoop: e.rec?.hoop });
    }
    // possession and clear-back
    if (this.state === 'live') {
      const h = this.holder, t = h ? this.teamOf(h) : -1;
      if (t >= 0 && t !== this.possTeam) {
        if (R.clearBack && this.possTeam != null) { this.needClear[t] = true; this.play.emit(EV.MATCH + 'mustClear', { who: h, team: t }); }
        this.possTeam = t;
      }
      if (h && R.clearBack && this.needClear[t] && this.play.court.beyondArc(this.attack[t], h.pos.x, h.pos.y)) {
        this.needClear[t] = false; this.play.emit(EV.MATCH + 'cleared', { who: h, team: t });
      }
    }
    this.play.inbound?.step?.(this);
    // (directive 10: a clock hold - ACE's 100% Drive planning - stops the clock; nothing else changes)
    const clockRuns = R.clock > 0 && !this.sudden && !this.clockHolds?.size && (this.state === 'live' || (!R.clockPause && (this.state === 'scoreReset' || this.state === 'restart')));
    if (clockRuns) this.clock = Math.max(0, this.clock - dt);
    switch (this.state) {
      case 'prep': if (this.t >= R.intro - 1e-9) this.tip(); break;
      case 'live': if (clockRuns && this.clock <= 0) this.buzzer(); break;
      case 'scoreReset':
        if (R.clock > 0 && this.clock <= 0) { this.final('time'); break; }
        if (this.t >= R.scoreReset - 1e-9) this.restart();
        break;
      case 'ending': if (!this.shotInAir() || this.t >= R.buzzerWait) this.final('buzzer'); break;
      default: break;
    }
  }
  // the 2 / 3 of a release here (parity match.scorePos 'release')
  classify(p, x, y, hoop = null) { return this.play.court.classify(hoop || this.hoopOf(p) || this.attack[0], x, y); }
  canFinish(p) {
    const t = this.teamOf(p);
    if (t < 0) return { ok: true, reason: null };
    if (this.state !== 'live') return { ok: false, reason: REASON.DEAD };
    if (this.rules.clearBack && this.needClear[t]) return { ok: false, reason: NOT_CLEARED };
    return { ok: true, reason: null };
  }
}

// ---------------------------------------------------------------- the lobby
const DIRS8 = Object.freeze([[1, 0], [0.7071067811865476, 0.7071067811865476], [0, 1], [-0.7071067811865476, 0.7071067811865476], [-1, 0], [-0.7071067811865476, -0.7071067811865476], [0, -1], [0.7071067811865476, -0.7071067811865476]]);
const hyp = (x, y) => Math.hypot(x, y);
export class LobbyMatch extends AnimeMatch {
  constructor(play, R, opts = {}) {
    super(play, R, { ...opts, walls: false });
    this.lobby = true; this.members = [];
    this.ballOut = 0; this.ballRest = 0; this.baskets = 0; this.ballRestarts = 0; this.clamps = 0;
    // many balls at once (the user's request 2026-12-07: "any player can have as many balls"); play.multiBall reads it
    this.multiBall = !!play.P('match.lobby.balls.multi');
  }
  get phase() { return this.state === 'stopped' ? 'over' : 'live'; }
  get isOver() { return this.state === 'stopped'; }
  get players() { return this.members.filter((a) => this.world.athletes.includes(a)); }
  get halfCourt() { return false; }
  get opponent() { return null; }
  isIn(p) { return !!p && this.members.includes(p); }
  teamOf() { return -1; }
  role(p) { return p?.ball ? 'offense' : this.holder ? 'defense' : 'loose'; }
  roleOf(p) { return this.isIn(p) ? this.role(p) : 'practice'; }
  sideOf() { return null; }
  teammatesOf() { return []; }
  opponentsOf(p) { return this.players.filter((q) => q !== p); }
  // the hoop you shoot at: the nearer one (ties: the left)
  hoopOf(p) { if (!p) return this.attack[0]; const [a, b] = this.attack; return hyp(a.x - p.pos.x, a.y - p.pos.y) <= hyp(b.x - p.pos.x, b.y - p.pos.y) ? a : b; }
  defendHoopOf(p) { const h = this.hoopOf(p); return h === this.attack[0] ? this.attack[1] : this.attack[0]; }
  other(p) { let best = null, bd = Infinity; for (const q of this.players) { if (q === p) continue; const d = hyp(q.pos.x - p.pos.x, q.pos.y - p.pos.y); if (d < bd) { bd = d; best = q; } } return best; }
  canCatch(p) { return this.state === 'live' && this.isIn(p); }
  canFinish() { return this.state === 'live' ? { ok: true, reason: null } : { ok: false, reason: REASON.DEAD }; }
  winner() { return null; }
  get youWon() { return false; }
  clockText() { return ''; }
  hudState() { return { lobby: true, you: null, them: null, to: null, clock: '', state: this.state, phase: '', needClear: false, over: null, members: this.players.length, baskets: this.baskets }; }

  begin(S) {
    this.S = S; this.teams = [[], []];
    const w = this.world;
    this.prevMatch = w.match; w.match = this;
    this.clearBalls();
    this.spawnBall('open');
    this.setState('live', 'lobby open');
    return this;
  }
  // nothing ends a lobby but stop(); a rematch is a new segment
  rematch() { return { ok: false, reason: REASON.EXPIRED }; }
  final() {}
  buzzer() {}
  restart() {}
  tip() {}
  join() { return { ok: false, reason: REASON.BAD_SPOT }; }
  leave(a) { return this.removeMember(a, 'left'); }
  addMember(a) {
    if (!a || this.members.includes(a)) return { ok: false, reason: REASON.BAD_SPOT };
    if (!this.world.athletes.includes(a)) this.world.add(a, a.ctrl ?? null);
    this.members.push(a);
    this.play.emit(EV.MATCH + 'join', { who: a, team: null, lobby: true });
    return { ok: true, reason: null };
  }
  removeMember(a, why = 'left') {
    const i = this.members.indexOf(a);
    if (i < 0) return { ok: false, reason: REASON.NO_TARGET };
    const ball = this.dropAtFeet(a, why);
    this.members.splice(i, 1);
    this.play.emit(EV.MATCH + 'leave', { who: a, team: null, lobby: true, why });
    return { ok: true, reason: null, ball };
  }
  // a held ball loose at a's feet (no velocity); never deleted, never doubled
  dropAtFeet(a, why = 'drop') {
    if (!a?.ball) return null;
    const vel = { vx: 0, vy: 0, vz: 0 }, before = new Set(this.world.balls);
    try { this.play.ball?.loose?.(a, { by: a, why: 'drop', vel, anyPhase: true }); } catch (e) { this.play.report(e, 'lobby drop'); }
    if (a.ball) { try { this.play.engine.dropBall(a, vel, why); } catch (e) { this.play.report(e, 'lobby drop'); } }
    // (the free ball starts where the Ball was: still on its way to his hands right after a catch - put it at his feet)
    for (const b of this.world.balls) {
      if (!this.ownsBall(b) || b.heldBy) continue;
      b.keep = true;
      if (!before.has(b)) { b.x = a.pos.x; b.y = a.pos.y; b.z = Math.min(b.z ?? 1, 1); b.vx = 0; b.vy = 0; b.vz = 0; }
    }
    return a.ball ? 'kept' : 'loose';
  }
  // the next free lobby spot: the stage's spots in order, then rings of 3 / 6 / 9 ft around each; the first clear of
  // every body (match.lobby.spawn.clearBody) and of the ball (clearBall) inside the roam bounds, else the roomiest
  spawnSpot() {
    const C = this.play.court, P = this.play.P, spots = C.lobbySpawns(), mg = P('match.lobby.roam.margin') + 0.5;
    const cb = P('match.lobby.spawn.clearBody'), cl = P('match.lobby.spawn.clearBall');
    const balls = [];
    for (const b of this.world.balls) if (this.ownsBall(b)) balls.push({ x: b.x, y: b.y });
    for (const q of this.world.athletes) if (q.ball) balls.push({ x: q.pos.x, y: q.pos.y });
    const score = (x, y) => {
      if (!C.inRoam(x, y, mg)) return -1;
      let dB = Infinity, dL = Infinity;
      for (const q of this.world.athletes) dB = Math.min(dB, hyp(q.pos.x - x, q.pos.y - y));
      for (const b of balls) dL = Math.min(dL, hyp(b.x - x, b.y - y));
      return Math.min(dB / cb, dL / cl);
    };
    let best = null;
    const tryAt = (x, y) => { const s = score(x, y); if (!best || s > best.score + 1e-9) best = { x, y, score: s }; return s >= 1; };
    let found = false;
    for (const s of spots) if (tryAt(s.x, s.y)) { found = true; break; }
    if (!found) {
      outer: for (const r of [3, 6, 9]) for (const s of spots) for (const [dx, dy] of DIRS8) if (tryAt(s.x + dx * r, s.y + dy * r)) { found = true; break outer; }
    }
    const at = best || { ...C.ballSpot(), score: 0 };
    const bs = C.ballSpot();
    return { x: at.x, y: at.y, face: Math.atan2(bs.y - at.y, bs.x - at.x), score: at.score };
  }
  // the one game ball back at the stage's ball spot (a free ball that bounces once)
  spawnBall(why) {
    this.clearBalls();
    const at = this.play.court.ballSpot();
    const b = Object.assign(new FreeBall(at.x, at.y, 3, 0, 0, 2), { keep: true, age: 0, why: 'restart' });
    if (this.scene) b.scene = this.scene;
    this.world.balls.push(b);
    this.ballOut = 0; this.ballRest = 0;
    if (why !== 'open') this.ballRestarts++;
    this.play.emit(EV.MATCH + 'lobbyBall', { who: null, why, x: at.x, y: at.y });
    return b;
  }
  keepBall(dt) {
    const P = this.play.P, C = this.play.court;
    const owned = this.world.balls.filter((b) => this.ownsBall(b));
    const held = this.players.some((q) => q.ball);
    if (!held && !owned.length) { this.spawnBall('lost'); return; }
    this.machineWatch(dt);
    if (this.multiBall) { this.tidyBalls(dt); this.machineMulti(dt); return; }
    if (held) { this.ballOut = 0; this.ballRest = 0; if (this.machine) this.machine.idle = 0; return; }
    const b = owned[0];
    if (this.machineStep(dt, b)) return;
    for (const x of owned) if (!x.heldBy) x.keep = true;            // (a lobby ball never times out: free balls have a life)
    const inFlight = !!b.shot && !b.shot.judged;
    const out = !C.inRoam(b.x, b.y, -0.5);
    this.ballOut = out && !inFlight ? this.ballOut + dt : 0;
    const still = hyp(b.vx || 0, b.vy || 0) < P('match.lobby.ball.still') && Math.abs(b.vz || 0) < P('match.lobby.ball.still');
    this.ballRest = still && !inFlight && b.z > P('match.lobby.ball.reachZ') ? this.ballRest + dt : 0;
    if (this.ballOut >= P('match.lobby.ball.out') - 1e-9) this.spawnBall('out');
    else if (this.ballRest >= P('match.lobby.ball.rest') - 1e-9) this.spawnBall('rest');
  }
  // ---------------------------------------------------------------- the ball machine (the user's request 2026-12-07)
  // It stands just outside a sideline at half court (inside the stage's roam bounds; else at the ball spot). When the
  // free ball has settled (slow and low) for match.lobby.machine.wait s with nobody within .near ft, it takes the
  // ball and throws it at the next player in turn (members in order), led a little, chest high. -> true if it threw
  machineSpot() {
    const C = this.play.court, b = C.ballSpot(), B = C.bounds();
    for (const at of [{ x: (B.x0 + B.x1) / 2, y: B.y1 + 3, face: -Math.PI / 2 }, { x: (B.x0 + B.x1) / 2, y: B.y0 - 3, face: Math.PI / 2 }]) if (C.inRoam(at.x, at.y, 0)) return at;
    return { x: b.x, y: b.y, face: 0 };
  }
  // the machine's queue and aim, every frame (the user's request 2026-12-07: "players that don't have a ball press a
  // button and get one"): a player with no ball who calls for it (E: play.pass.request) joins the queue; the first in
  // it is served next. M.aimAt is who the turret points at (presentation reads it): the first in the queue, else the
  // next in turn.
  machineWatch(dt) {
    const P = this.play.P;
    if (!P('match.lobby.machine') || this.machineOff) return null;
    const M = this.machine || (this.machine = { ...this.machineSpot(), idle: 0, cool: 1, next: 0, throws: 0, last: null, queue: [], aimAt: null });
    M.cool -= dt;
    const ps = this.players;
    M.queue = M.queue.filter((q) => ps.includes(q) && !q.ball);
    for (const q of ps) if (!q.ball && !M.queue.includes(q) && this.play.pass?.requested?.(q)) { M.queue.push(q); this.play.emit(EV.MATCH + 'machineQueue', { who: q, n: M.queue.length }); }
    const free = ps.filter((q) => !q.down && !q.ball);
    M.aimAt = M.queue.find((q) => !q.down) || (free.length ? free[M.next % free.length] : null);
    return M;
  }
  machineStep(dt, b) {
    const P = this.play.P, M = this.machine;
    if (!M || !P('match.lobby.machine') || this.machineOff) return false;
    if (!b || b.heldBy || (b.shot && !b.shot.judged) || !this.play.court.inRoam(b.x, b.y, -0.5)) { M.idle = 0; return false; }     // (out: the ball spot's rule)
    if (M.flying && M.flying.ball === b && this.time < M.flying.until) return false;      // (its own throw still on its way)
    // a called-for ball goes at once (wherever it lies, after a short reload); else the settled ball nobody goes for
    let q = M.queue.find((x) => !x.down) || null;
    if (q) {
      if (M.cool > P('match.lobby.machine.cool') - P('match.lobby.machine.reload')) return false;
    } else {
      const settled = hyp(b.vx || 0, b.vy || 0) < 4 && (b.z || 0) < 2.5 && Math.abs(b.vz || 0) < 4;
      const near = this.players.some((x) => hyp(x.pos.x - b.x, x.pos.y - b.y) < P('match.lobby.machine.near'));
      if (!settled || near) { M.idle = 0; return false; }
      M.idle += dt;
      if (M.idle < P('match.lobby.machine.wait') - 1e-9 || M.cool > 0) return false;
      const ps = this.players.filter((x) => !x.down && !x.ball);
      if (!ps.length) return false;
      q = ps[M.next % ps.length];
      M.next = (M.next + 1) % Math.max(1, ps.length);
    }
    return this.machineFire(b, q);
  }
  // the machine's throw: ball b out of the turret's muzzle at q, led a little, chest high -> true
  machineFire(b, q) {
    const P = this.play.P, M = this.machine;
    M.queue = M.queue.filter((x) => x !== q);
    try { this.play.pass?.clearRequest?.(q, 'machine'); } catch (e) { this.play.report(e, 'machine request'); }
    const zT = (q.z || 0) + 4;
    let tx = q.pos.x, ty = q.pos.y, tau = 1;
    for (let i = 0; i < 2; i++) {                                   // led: where he will be (half his velocity)
      tau = Math.max(0.6, Math.min(1.8, hyp(tx - M.x, ty - M.y) / P('match.lobby.machine.speed')));
      tx = q.pos.x + (q.vel?.x || 0) * tau * 0.5; ty = q.pos.y + (q.vel?.y || 0) * tau * 0.5;
    }
    // out of the turret's muzzle (1.2 ft along the aim, 4.4 ft up)
    const a = Math.atan2(ty - M.y, tx - M.x), mx = M.x + Math.cos(a) * 1.2, my = M.y + Math.sin(a) * 1.2, z0 = 4.4;
    const G = 32.17, drag = 1.04;                                   // (a little extra for the air's drag)
    b.x = mx; b.y = my; b.z = z0;
    b.vx = ((tx - mx) / tau) * drag; b.vy = ((ty - my) / tau) * drag; b.vz = (zT - z0) / tau + 0.5 * G * tau;
    b.wx = 0; b.wy = 0; b.wz = 0; b.keep = true; b.machine = true; b.shot = null;
    M.idle = 0; M.cool = P('match.lobby.machine.cool'); M.throws++; M.last = { to: q, t: this.time, ang: a };
    M.flying = { ball: b, until: this.time + tau + 0.5 };
    this.ballOut = 0; this.ballRest = 0;
    this.play.emit(EV.MATCH + 'machine', { who: q, x: M.x, y: M.y, tau });
    return true;
  }
  // ---------------------------------------------------------------- many balls (match.lobby.balls.*)
  // A called-for ball (E with no ball) is a NEW ball out of the machine (past balls.max it reuses the longest-idle free
  // one); with nobody calling, a lying ball nobody goes for is thrown back to someone with empty hands, as before.
  machineMulti(dt) {
    const P = this.play.P, M = this.machine;
    if (!M || !P('match.lobby.machine') || this.machineOff) return false;
    const q = M.queue.find((x) => !x.down) || null;
    let idle = null;
    for (const b of this.world.balls) {
      if (!this.ownsBall(b) || b.heldBy) continue;
      const ok = !(b.shot && !b.shot.judged) && this.play.court.inRoam(b.x, b.y, -0.5)
        && hyp(b.vx || 0, b.vy || 0) < 4 && (b.z || 0) < 2.5 && Math.abs(b.vz || 0) < 4
        && !this.players.some((x) => hyp(x.pos.x - b.x, x.pos.y - b.y) < P('match.lobby.machine.near'));
      b.mIdle = ok ? (b.mIdle || 0) + dt : 0;
      if (!idle && b.mIdle >= P('match.lobby.machine.wait') - 1e-9) idle = b;
    }
    if (q) {
      if (M.cool > P('match.lobby.machine.cool') - P('match.lobby.machine.reload')) return false;
      const b = this.machineBall();
      return b ? this.machineFire(b, q) : false;
    }
    if (!idle || M.cool > 0) return false;
    const ps = this.players.filter((x) => !x.down && !x.ball);
    if (!ps.length) return false;
    const to = ps[M.next % ps.length];
    M.next = (M.next + 1) % Math.max(1, ps.length);
    return this.machineFire(idle, to);
  }
  // a ball for the machine to throw: a new one, or past match.lobby.balls.max the free one lying longest (never one in
  // the air or held) -> FreeBall | null
  machineBall() {
    const P = this.play.P, M = this.machine;
    const free = this.world.balls.filter((b) => this.ownsBall(b) && !b.heldBy);
    const n = free.length + this.world.athletes.filter((a) => a.ball).length;
    if (n >= P('match.lobby.balls.max')) {
      let old = null;
      for (const b of free) if (!(b.shot && !b.shot.judged) && (!old || (b.lIdle || 0) > (old.lIdle || 0))) old = b;
      return old;
    }
    const b = Object.assign(new FreeBall(M.x, M.y, 4.4, 0, 0, 0), { keep: true, age: 0, why: 'machine' });
    if (this.scene) b.scene = this.scene;
    this.world.balls.push(b);
    this.play.emit(EV.MATCH + 'lobbyBall', { who: null, why: 'machine', x: M.x, y: M.y, n: n + 1 });
    return b;
  }
  // every free ball: out of bounds (match.lobby.ball.out s), stuck up high (ball.rest s) or lying with nobody near
  // (balls.idle s) - it goes (back into the machine's basket); the last ball in the lobby is put back on the ball spot
  // instead (out / stuck) or left (idle)
  tidyBalls(dt) {
    const P = this.play.P, C = this.play.court, w = this.world;
    const free = w.balls.filter((b) => this.ownsBall(b) && !b.heldBy);
    let n = free.length + w.athletes.filter((a) => a.ball).length;
    for (const b of free) {
      b.keep = true;                                                  // (a lobby ball never times out on its own)
      const inFlight = !!b.shot && !b.shot.judged;
      const still = hyp(b.vx || 0, b.vy || 0) < P('match.lobby.ball.still') && Math.abs(b.vz || 0) < P('match.lobby.ball.still');
      const near = this.players.some((x) => hyp(x.pos.x - b.x, x.pos.y - b.y) < P('match.lobby.balls.near'));
      b.lOut = !C.inRoam(b.x, b.y, -0.5) && !inFlight ? (b.lOut || 0) + dt : 0;
      b.lRest = still && !inFlight && b.z > P('match.lobby.ball.reachZ') ? (b.lRest || 0) + dt : 0;
      b.lIdle = !inFlight && !near && (b.z || 0) < 2.5 ? (b.lIdle || 0) + dt : 0;
      const why = b.lOut >= P('match.lobby.ball.out') - 1e-9 ? 'out' : b.lRest >= P('match.lobby.ball.rest') - 1e-9 ? 'rest' : b.lIdle >= P('match.lobby.balls.idle') - 1e-9 ? 'idle' : null;
      if (!why) continue;
      if (n > 1) {
        const i = w.balls.indexOf(b); if (i >= 0) w.balls.splice(i, 1);
        n--;
        this.play.emit(EV.MATCH + 'lobbyBallGone', { who: null, why, x: b.x, y: b.y, n });
      } else if (why !== 'idle') { this.spawnBall(why); return; }
      else b.lIdle = 0;
    }
  }
  // bodies inside the roam bounds (knockback, ragdolls, dashes, teleports: whatever moved them this frame)
  holdInRoam() {
    const C = this.play.court, m = this.play.P('match.lobby.roam.margin');
    // the ball machine is solid (the user's request 2026-12-07: "so players don't just walk on top of it"): a body is
    // pushed out to match.lobby.machine.solid ft from its centre, and loses its speed into it
    const M = this.machine, R = this.play.P('match.lobby.machine.solid');
    if (M && R > 0) for (const p of this.players) {
      const dx = p.pos.x - M.x, dy = p.pos.y - M.y, d = hyp(dx, dy);
      if (d >= R) continue;
      const ux = d > 1e-6 ? dx / d : 0, uy = d > 1e-6 ? dy / d : 1, px = M.x + ux * R - p.pos.x, py = M.y + uy * R - p.pos.y;
      p.pos.x += px; p.pos.y += py;
      for (const f of p.feet || []) { f.x += px; f.y += py; }
      const vn = (p.vel?.x || 0) * ux + (p.vel?.y || 0) * uy;
      if (vn < 0 && p.vel) { p.vel.x -= vn * ux; p.vel.y -= vn * uy; }
      this.clamps++;
    }
    for (const p of this.players) {
      const c = C.clampRoam(p.pos.x, p.pos.y, m);
      if (!c.clamped) continue;
      if (c.x !== p.pos.x) { p.vel.x = 0; }
      if (c.y !== p.pos.y) { p.vel.y = 0; }
      const dx = c.x - p.pos.x, dy = c.y - p.pos.y;
      p.pos.x = c.x; p.pos.y = c.y;
      for (const f of p.feet || []) { f.x += dx; f.y += dy; }
      this.clamps++;
    }
  }
  scored({ by = null, hoop = null, pts = null, rec = null, ball = null, key: tkey = null } = {}) {
    if (this.state !== 'live') return { ok: false, reason: REASON.DEAD };
    const key = tkey || rec || ball;
    if (key && typeof key === 'object') { if (this.judgedRecs.has(key)) return { ok: false, reason: REASON.EXPIRED }; this.judgedRecs.add(key); }
    const who = by || rec?.by || null, v = pts ?? rec?.matchPts ?? rec?.pts ?? this.rules.points.inside;
    this.baskets++;
    this.log.push({ team: -1, pts: v, by: who, t: this.time, lobby: true });
    if (this.log.length > 256) this.log.shift();
    this.play.emit(EV.MATCH + 'lobbyScore', { who, pts: v, hoop: hoop || rec?.hoop || ball?.shot?.hoop || null, three: v >= this.rules.points.beyond });
    return { ok: true, reason: null, team: -1, pts: 0, lobby: true };
  }
  update(dt) {
    if (this.state === 'stopped' || !(dt > 0)) return;
    this.time += dt; this.t += dt;
    for (const e of this.world.events) {
      if (e.k !== 'judged' || !e.made) continue;
      if (e.b && !this.ownsBall(e.b)) continue;
      this.scored({ by: e.by || e.rec?.by, rec: e.rec, ball: e.b, hoop: e.rec?.hoop });
    }
    this.holdInRoam();
    this.keepBall(dt);
  }
}

export function startMatch(play, opts = {}) {
  const name = opts.mode || '5v5';
  const R = play.modes.rules(name, opts.rules || {});
  if (!R) return null;
  if (R.lobby) {
    const m = new LobbyMatch(play, R, { seed: opts.seed ?? 2026, walls: false, brainFor: null });
    return m.begin({ ok: true, reason: null, athletes: [], teams: [[], []], spawned: m.members, adopted: null, ctx: null });
  }
  const sim = opts.sim || null;
  const you = opts.you !== undefined ? opts.you : sim?.you || null;
  // (brainFor is kept: play/roster.js falls back on it to put the AI on a seat when no AI adapter is set)
  const m = new AnimeMatch(play, R, { seed: opts.seed ?? sim?.seed ?? 2026, walls: opts.walls, brainFor: opts.brainFor || null });
  if (you?.ball) takeBall(you);
  const S = play.teams.spawn(R, { you, seed: m.seed, styles: opts.styles, brainFor: opts.brainFor, names: opts.names, profiles: opts.profiles, env: opts.env || sim?.env, hoops: opts.hoops || sim?.hoops || play.world.hoops, surfaceAt: opts.surfaceAt, uniform: opts.uniform, solo: opts.solo });
  if (!S.ok) return null;
  return m.begin(S);
}

export function install(play) {
  let cur = null;
  const api = {
    STATES,
    start(opts = {}) {
      if (cur) { cur.stop(); cur = null; }
      cur = startMatch(play, opts);
      return cur;
    },
    current: () => (cur && cur.state !== 'stopped' ? cur : null),
    // directive 10 (A07): the match clock stops while any hold is on -> release(); a hold dies with its match
    holdClock(source = 'hold') {
      const m = api.current();
      if (!m) return () => false;
      m.clockHolds ||= new Map();
      const key = { source };
      m.clockHolds.set(key, play.now());
      play.emit('match:clockHold', { who: null, source, on: true });
      return () => { if (!m.clockHolds?.delete(key)) return false; play.emit('match:clockHold', { who: null, source, on: false }); return true; };
    },
    clockHeld: () => !!cur?.clockHolds?.size,
    stop() { if (cur) { cur.stop(); cur = null; } },
    _ended(m) { if (cur === m) cur = null; },
    classify(p, x, y, hoop = null) {
      if (cur) return cur.classify(p, x, y, hoop);
      return play.court.classify(hoop || play.attackHoop(p), x, y);
    },
    noteRelease(p, { rec = null, x = p?.pos?.x, y = p?.pos?.y, hoop = null } = {}) {
      const c = api.classify(p, x, y, hoop || rec?.hoop || null);
      if (rec) { rec.matchPts = c.pts; rec.matchRelease = { x, y, t: play.now(), clock: cur?.clock ?? null, three: c.three }; }
      return c;
    },
    scored(info) { return cur ? cur.scored(info) : { ok: false, reason: REASON.NOT_BUILT }; },
    canFinish(p) { return cur ? cur.canFinish(p) : { ok: true, reason: null }; },
    reset() {},
    dispose() { api.stop(); },
  };
  return api;
}
