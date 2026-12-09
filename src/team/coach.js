// The coach (nba-01 foundation of spec 05 sections 22-23): substitutions at dead balls. A player comes out when
// he's tired (the one physical condition model, athlete/condition.js: how the body is, not a stamina bar), in
// foul trouble, or past the minutes his role gets (starters ~34, the top of the bench ~18-24, the rest less), and
// the best rested player who fits the position goes in. Not the whole five at once: at most two changes per dead
// ball. Pace, play calls and adjustments grow here in later stages.
import { POSITIONS } from './roster.js';

const NEAR = (a, b) => Math.abs(POSITIONS.indexOf(a) - POSITIONS.indexOf(b));

export class Coach {
  constructor(game, team) {
    this.g = game; this.team = team;
    this.target = new Map();          // record -> target minutes
    this.lastSubMin = -99;
  }
  get tm() { return this.g.teams[this.team]; }
  minutesTarget(r) {
    if (!this.target.has(r)) {
      const k = this.tm.roster.indexOf(r);
      // (nba-05) a real team's minutes, when the team carries them (team/real.js: what each played in that game)
      this.target.set(r, r.minutes != null ? r.minutes : r.starter ? 33 + (k === 0 ? 2 : 0) : k < 8 ? 20 - (k - 5) * 3 : 8);
    }
    return this.target.get(r) * (this.g.rules.quarterLen / 720);    // (shortened quarters: the same share)
  }
  tiredness(r) { const c = r.a.cond; return c ? Math.max(c.look?.tired ?? 0, 0.8 * (c.legs ?? 0), c.exh ?? 0) : 0; }
  // called at every dead ball (an inbound coming). Rotations by stints: a starter plays a long stretch, a bench
  // player a shorter one; a starter who has rested comes back for whoever's been on longest; only visible exhaustion,
  // foul trouble or a stint run long forces a change. At most two changes a dead ball.
  // (keep: the player who must stay on - a fouled player shoots his own free throws)
  deadBall(keep = null) {
    const g = this.g, S = g.stats, now = g.minutesPlayed(), qMin = g.rules.quarterLen / 60;
    const fouls = (r) => S.of(r).pf, outF = g.ref?.R.foulOut ?? 6;
    // (nba-03) the 6th foul: out now, whatever the rotation says (with nobody eligible left he plays on)
    for (const r of this.tm.onCourt.filter((q) => fouls(q) >= outF && q !== keep)) {
      const inn = this.tm.bench.filter((b) => fouls(b) < outF).sort((a, b) => NEAR(a.pos, r.pos) - NEAR(b.pos, r.pos) || this.tiredness(a) - this.tiredness(b))[0];
      if (!inn) continue;
      r.outAt = now; inn.inAt = now; g.putOff(r); g.putOn(inn);
      S.say('sub', `${this.tm.name}: ${inn.name} in for ${r.name} (fouled out)`, { team: this.team });
    }
    if (now - this.lastSubMin < Math.max(0.5, 0.3 * qMin)) return;
    const stint = (r) => now - (r.inAt ?? 0), rest = (r) => now - (r.outAt ?? -99);
    // (nba-05) a player meant to play more minutes plays longer stretches (a real team's minutes: team/real.js)
    const minK = (r) => (r.minutes != null ? Math.max(0.6, Math.min(1.45, r.minutes / (r.starter ? 34 : 18))) : 1);
    const maxStint = (r) => (r.starter ? 0.68 : 0.48) * qMin * (this.tm.roster.indexOf(r) === 0 ? 1.15 : 1) * minK(r);
    const owed = (r) => this.minutesTarget(r) - (S.of(r).min || 0);
    const dnp = (r) => r.minutes === 0;                                 // (didn't play in the real game: only if needed)
    const out = this.tm.onCourt.filter((r) => r !== keep).map((r) => {
      const t = this.tiredness(r), ft = fouls(r) >= 2 + g.period || fouls(r) >= 6;
      const need = (t > 0.78 ? 1 + t : 0) + (stint(r) > maxStint(r) ? 1 + (stint(r) - maxStint(r)) / qMin : 0) + (ft ? 0.9 : 0) + (fouls(r) >= 6 ? 9 : 0);
      return { r, need };
    }).filter((x) => x.need > 0.5).sort((a, b) => b.need - a.need);
    let n = 0;
    for (const { r } of out) {
      if (n >= 2) break;
      const cands = this.tm.bench.filter((b) => fouls(b) < outF && rest(b) > 0.25 * qMin && this.tiredness(b) < 0.6 && NEAR(b.pos, r.pos) <= 1 && !dnp(b))
        .sort((a, b) => (b.starter ? 1 : 0) - (a.starter ? 1 : 0) || NEAR(a.pos, r.pos) - NEAR(b.pos, r.pos) || owed(b) - owed(a) || rest(b) - rest(a));
      const inn = cands[0];
      if (!inn) continue;
      r.outAt = now; inn.inAt = now;
      g.putOff(r); g.putOn(inn);
      S.say('sub', `${this.tm.name}: ${inn.name} in for ${r.name}`, { team: this.team });
      n++;
    }
    // (a rested starter back for a bench player who has had his stretch)
    if (n < 2) for (const st of this.tm.bench.filter((b) => b.starter && fouls(b) < outF && rest(b) > 0.3 * qMin && this.tiredness(b) < 0.5)) {
      const bencher = this.tm.onCourt.filter((r) => r !== keep && !r.starter && NEAR(r.pos, st.pos) <= 1 && stint(r) > 0.45 * qMin).sort((a, b) => stint(b) - stint(a))[0];
      if (!bencher || n >= 2) continue;
      bencher.outAt = now; st.inAt = now; g.putOff(bencher); g.putOn(st);
      S.say('sub', `${this.tm.name}: ${st.name} back in for ${bencher.name}`, { team: this.team }); n++;
    }
    if (n) this.lastSubMin = now;
  }
  periodBreak() { this.lastSubMin = -99; this.deadBall(); }
  // (nba-04) a timeout to stop the other team's run: 8 or more unanswered (again only if it grows by 6 more), within
  // the timeouts this coach still has for this part of the game (he keeps two for the last minutes if he can)
  // (calibration) a timeout left to call now (the NBA limits in NBA_RULES)
  canTimeout() {
    const g = this.g, R = g.rules, tm = this.tm;
    if (tm.timeouts <= 0) return false;
    if (g.period === R.quarters && (tm.toQ4 >= R.timeoutsQ4 || (g.clock <= 180 && tm.toLate >= R.timeoutsLate))) return false;
    return !(g.period > R.quarters && tm.toOT >= R.timeoutsOT);
  }
  wantsTimeout() {
    const g = this.g, R = g.rules, tm = this.tm, run = g.stats.run;
    if (run.team == null || run.team === this.team || run.pts < 8 || tm.timeouts <= 0) return false;
    if (this.lastRun === run && run.pts < this.lastRunPts + 6) return false;
    if (g.period === R.quarters && (tm.toQ4 >= R.timeoutsQ4 || (g.clock <= 180 && tm.toLate >= R.timeoutsLate))) return false;
    if (g.period > R.quarters && tm.toOT >= R.timeoutsOT) return false;
    const late = g.period >= R.quarters && g.clock < 240;
    if (!late && tm.timeouts <= 2 && g.period >= R.quarters - 1) return false;
    this.lastRun = run; this.lastRunPts = run.pts; this.toWhy = `a ${run.pts}-0 run`;
    return true;
  }
}
