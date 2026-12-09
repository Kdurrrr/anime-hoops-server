// The box score and the play-by-play (nba-01, spec 05 section 30), from what actually happened. The game calls
// these at the moment of each event; nothing is computed apart from play. Every assist, steal, block, rebound and
// turnover is a line in the play-by-play that says what happened, to whom, at what time.
//   counted     points, FG/3P/FT made-attempted, offensive / defensive rebounds, assists (the pass that set up a
//               basket: caught and scored within 4 s, the receiver kept it), steals (a defender's hand knocked it
//               loose or he caught it, and his team got it), blocks (a defender's touch on a shot on its way up),
//               turnovers (lost without a shot: stolen, thrown away, out of bounds, a violation), fouls, minutes
//               (game-clock time on the floor), plus-minus, points in the paint, fast-break points (within 7 s of
//               getting the ball, before the defense was back), second-chance points, points off turnovers,
//               bench points, largest lead, lead changes, possessions
//   derived     FG%, 3P%, eFG%, TS%, pace, offensive / defensive rating, usage (shots + turnovers share)
const line = () => ({ min: 0, pts: 0, fgm: 0, fga: 0, tpm: 0, tpa: 0, ftm: 0, fta: 0, oreb: 0, dreb: 0, ast: 0, stl: 0, blk: 0, tov: 0, pf: 0, pm: 0, paint: 0 });
const teamLine = () => ({ ...line(), poss: 0, fbPts: 0, scPts: 0, potPts: 0, benchPts: 0, byQ: [], leadMax: 0, zones: { rim: [0, 0], short: [0, 0], mid: [0, 0], long: [0, 0], three: [0, 0] } });
// where a shot was taken from (the shot record: distance at the release, 2 or 3), in basketball-reference's bins so it
// compares with the league's shot chart (nba-05): 0-3 ft, 3-10, 10-16, 16 ft to the arc, threes
const zoneOf = (rec) => { const D = rec.D ?? 20; return rec.pts === 3 ? 'three' : D < 3 ? 'rim' : D < 10 ? 'short' : D < 16 ? 'mid' : 'long'; };

export class TeamStats {
  constructor(game) {
    this.g = game;
    this.p = new Map();                    // player record -> line
    this.t = [teamLine(), teamLine()];
    this.log = [];                          // the play-by-play
    this.leadChanges = 0; this.lastLeader = 0; this.runs = [];
    this.run = { team: null, pts: 0 };    // (nba-04) the current unanswered run: who, how many
  }
  of(rec) { let s = this.p.get(rec); if (!s) this.p.set(rec, (s = line())); return s; }
  say(k, text, extra = {}) {
    const g = this.g;
    const e = { q: g.period, clock: +g.clock.toFixed(1), score: [...g.score], k, text, ...extra };
    this.log.push(e); if (this.log.length > 5000) this.log.shift();
    return e;
  }
  // minutes and the clock: called with the game-clock time that ran
  tick(dt) { for (const tm of this.g.teams) for (const r of tm.onCourt) this.of(r).min += dt / 60; }
  possession(team, why) { this.t[team].poss++; this.say('poss', `${this.g.teams[team].name} ball (${why})`, { team }); }
  shot(rec, by) {
    const s = this.of(by.rec), T = this.t[by.rec.team];
    s.fga++; T.fga++; if (rec.pts === 3) { s.tpa++; T.tpa++; }
    T.zones[zoneOf(rec)][0]++;
  }
  made(by, pts, rec, ctx) {
    const r = by.rec, s = this.of(r), T = this.t[r.team], g = this.g;
    s.fgm++; T.fgm++; s.pts += pts; T.pts += pts; if (pts === 3) { s.tpm++; T.tpm++; }
    T.zones[zoneOf(rec)][1]++;
    if ((rec.D ?? 20) < 9 && pts === 2) { s.paint += pts; T.paint += pts; }
    if (ctx.fastBreak) T.fbPts += pts;
    if (ctx.secondChance) T.scPts += pts;
    if (ctx.offTurnover) T.potPts += pts;
    if (!r.starter) T.benchPts += pts;
    (T.byQ[g.period - 1] ||= 0); T.byQ[g.period - 1] += pts;
    if (ctx.assist) { this.of(ctx.assist).ast++; T.ast++; }
    this.plusMinus(r.team, pts);
    this.say('score', `${r.name} ${pts === 3 ? 'three' : rec.tech || 'shot'} (${rec.D?.toFixed?.(0) ?? '?'} ft)${ctx.assist ? ', assist ' + ctx.assist.name : ''}${ctx.fastBreak ? ' [fast break]' : ''}${ctx.secondChance ? ' [2nd chance]' : ''}`, { team: r.team, pts });
  }
  // (nba-03) a shooter fouled on a miss: it was never a field-goal attempt
  unshot(rec, by) { const s = this.of(by.rec), T = this.t[by.rec.team]; s.fga--; T.fga--; if (rec.pts === 3) { s.tpa--; T.tpa--; } T.zones[zoneOf(rec)][0]--; }
  missed(by, rec) { this.say('miss', `${by.rec.name} misses ${rec.pts === 3 ? 'a three' : rec.tech || 'a shot'} (${rec.D?.toFixed?.(0) ?? '?'} ft)`, { team: by.rec.team }); }
  ft(by, made) { const s = this.of(by.rec), T = this.t[by.rec.team]; s.fta++; T.fta++; if (made) { s.ftm++; T.ftm++; s.pts++; T.pts++; (T.byQ[this.g.period - 1] ||= 0); T.byQ[this.g.period - 1]++; this.plusMinus(by.rec.team, 1); } this.say('ft', `${by.rec.name} free throw ${made ? 'good' : 'missed'}`, { team: by.rec.team }); }
  rebound(p, offensive) { const s = this.of(p.rec), T = this.t[p.rec.team]; if (offensive) { s.oreb++; T.oreb++; } else { s.dreb++; T.dreb++; } this.say('reb', `${p.rec.name} ${offensive ? 'offensive' : 'defensive'} rebound`, { team: p.rec.team }); }
  teamRebound(team, offensive) { const T = this.t[team]; if (offensive) T.oreb++; else T.dreb++; this.say('reb', `${this.g.teams[team].name} team rebound`, { team }); }
  block(by, shooter) { this.of(by.rec).blk++; this.t[by.rec.team].blk++; this.say('blk', `${by.rec.name} blocks ${shooter?.rec?.name || 'the shot'}`, { team: by.rec.team }); }
  turnover(team, who, kind, stealBy) {
    const T = this.t[team]; T.tov++;
    if (who) this.of(who).tov++;
    if (stealBy) { this.of(stealBy).stl++; this.t[stealBy.team].stl++; }
    this.say('tov', `${who ? who.name : this.g.teams[team].name} turnover (${kind})${stealBy ? ', steal ' + stealBy.name : ''}`, { team });
  }
  foul(rec, kind) { this.of(rec).pf++; this.t[rec.team].pf++; this.say('foul', `${rec.name} ${kind} foul`, { team: rec.team }); }
  plusMinus(team, pts) {
    if (this.run.team === team) this.run.pts += pts; else this.run = { team, pts };
    for (const r of this.g.teams[team].onCourt) this.of(r).pm += pts;
    for (const r of this.g.teams[1 - team].onCourt) this.of(r).pm -= pts;
    const [a, b] = this.g.score, lead = a - b;
    this.t[0].leadMax = Math.max(this.t[0].leadMax, lead); this.t[1].leadMax = Math.max(this.t[1].leadMax, -lead);
    const leader = lead > 0 ? 1 : lead < 0 ? -1 : 0;
    if (leader !== 0 && this.lastLeader !== 0 && leader !== this.lastLeader) this.leadChanges++;
    if (leader !== 0) this.lastLeader = leader;
  }
  // the box score as a table (per player and per team), with the derived numbers
  box() {
    const g = this.g, pct = (a, b) => (b ? +(100 * a / b).toFixed(1) : null);
    const out = g.teams.map((tm, i) => {
      const T = this.t[i], o = this.t[1 - i];
      const poss = Math.max(1, (T.fga - T.oreb + T.tov + 0.44 * T.fta + o.fga - o.oreb + o.tov + 0.44 * o.fta) / 2);
      const mins = g.minutesPlayed();
      return {
        team: tm.name, pts: T.pts, byQ: T.byQ, fg: `${T.fgm}-${T.fga}`, fgPct: pct(T.fgm, T.fga), three: `${T.tpm}-${T.tpa}`, threePct: pct(T.tpm, T.tpa), ft: `${T.ftm}-${T.fta}`, ftPct: pct(T.ftm, T.fta),
        oreb: T.oreb, dreb: T.dreb, reb: T.oreb + T.dreb, ast: T.ast, stl: T.stl, blk: T.blk, tov: T.tov, pf: T.pf,
        zones: Object.fromEntries(Object.entries(T.zones).map(([k, [a, m]]) => [k, `${m}-${a}`])), paint: T.paint, fastBreak: T.fbPts, secondChance: T.scPts, offTurnovers: T.potPts, bench: T.benchPts, largestLead: T.leadMax, possessions: T.poss,
        efg: pct(T.fgm + 0.5 * T.tpm, T.fga), ts: pct(T.pts, 2 * (T.fga + 0.44 * T.fta)), ortg: +(100 * T.pts / poss).toFixed(1), drtg: +(100 * o.pts / poss).toFixed(1), pace: +(poss * 48 / Math.max(1, mins)).toFixed(1), estPoss: +poss.toFixed(1),
        players: tm.roster.map((r) => { const s = this.of(r); return { name: r.name, pos: r.pos, starter: !!r.starter, min: +s.min.toFixed(1), pts: s.pts, fg: `${s.fgm}-${s.fga}`, three: `${s.tpm}-${s.tpa}`, ft: `${s.ftm}-${s.fta}`, oreb: s.oreb, dreb: s.dreb, reb: s.oreb + s.dreb, ast: s.ast, stl: s.stl, blk: s.blk, tov: s.tov, pf: s.pf, pm: s.pm }; }),
      };
    });
    return { teams: out, leadChanges: this.leadChanges, period: g.period, clock: +g.clock.toFixed(1), score: [...g.score] };
  }
}
