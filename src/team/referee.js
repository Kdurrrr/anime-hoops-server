// The referee of a team game (nba-03, spec 05 sections 18 and 20): personal fouls from what physically happened.
// The facts are the same ones the one-on-one referee reads (game/rules1v1.js classify: who started a contact, who
// was set, who was in the air shooting, whether the hand played the ball first), applied to every pair of opponents
// on the floor - so ordinary legal contact stays legal and nothing is rolled. On top of that, what only a team game has:
//   common fouls     a team foul; the ball out of bounds at the nearest sideline (the shot clock back up to 14 in
//                    the front court, a new 24 in the back court) - or two free throws once the fouling team is in
//                    the penalty: past its 4th team foul of a quarter (3rd in an overtime), or its 2nd in the last
//                    2:00 of a period
//   shooting fouls   on a shooter in his motion or in the air: play goes on until the shot is decided (continuation:
//                    up to 1 s for the release). Made: it counts, plus one free throw (and-one). Missed: two or three
//                    free throws by where he shot from, and no field-goal attempt
//   offensive fouls  a charge (the ball handler into a set defender), a moving screen: the ball goes over and no
//                    basket counts; a personal foul, not a team foul (rules.offFoulsTeam - as I understand the NBA
//                    rule; it is a switch because it hasn't been checked against the rule book here)
//   loose-ball fouls in a rebound or a loose ball, a player driving hard into another one: a team foul; the other
//                    side's ball, or two free throws in the penalty
//   fouling out      the 6th personal foul: the coach takes him out at the dead ball (team/coach.js)
// Body contact is judged to the NBA's standard, not the playground's (contactFoul): a foul is contact the defender
// caused by moving into the man (not sideways or back to stay in front: that's a legal guarding position, however
// hard the contact) - never contact the offensive player made with a defender who stood his ground (that's a
// charge, or, inside the restricted area, play on). The hands (arm slaps, reach-ins,
// hand checks) use the one-on-one rules as they are. And light contact - and any hand on a man who isn't shooting - is
// only a foul if it cost the player something (advantage / disadvantage): within 0.4 s he went down, was knocked off
// balance, or lost the ball - otherwise it's incidental and play goes on (counted as let go).
// The game does the restarts (team/game.js freeThrows / foulInbound / offensiveFoul); this decides what was a foul.
import { Referee, FOUL_RULES } from '../game/rules1v1.js';
import { where } from './court.js';

export const TEAM_FOUL_RULES = {
  ...FOUL_RULES,
  limit: 4, otLimit: 3, lateSecs: 120,   // team fouls before the penalty (a quarter / an overtime); the last-2:00 rule
  foulOut: 6, offFoulsTeam: false,
  continuation: 1.0,                     // (s) a fouled shooter's release still counts this long after the contact
  looseIn: 6,                            // (ft/s) driving into a player this fast in a scramble is a loose-ball foul
  movingScreen: 3.6,                     // (ft/s) a screener still moving this fast into the defender
  restricted: 4,                         // (ft) the restricted area: no charge drawn inside it
  drive: 6,                              // (ft/s) a moderate contact is a foul only if the defender drove into him this hard
  block: 5.5,                            // (ft/s) moving into the man faster than this is not a legal guarding position
                                         // (calibration: 2.5 gave ~3x the NBA's free throws per shot, 4 ~2.5x)
  chargeIn: 5,                           // (ft/s) a charge is the ball handler running into him at least this fast, facing him
  stumble: 0.35, watch: 0.4,             // light contact: called if it knocked him this far off balance within this long
};
const speed = (a) => Math.hypot(a.vel.x, a.vel.y);
// how fast a is moving toward b
const into = (a, b) => (a.vel.x * (b.pos.x - a.pos.x) + a.vel.y * (b.pos.y - a.pos.y)) / Math.max(0.5, Math.hypot(b.pos.x - a.pos.x, b.pos.y - a.pos.y));

export class TeamReferee {
  constructor(g) {
    this.g = g; this.R = { ...TEAM_FOUL_RULES, ...(g.rules.fouls || {}) };
    this.cxs = new Map(); this.kindT = {}; this.calls = []; this.pending = null; this.coolT = -9; this.seen = {}; this.watching = []; this.letGo = 0;
  }
  // classify() keeps its hand-check memory on `this`: one context per defender
  cx(def) { let c = this.cxs.get(def); if (!c) this.cxs.set(def, (c = { R: this.R, P: { time: 0 }, hc: [] })); c.P.time = this.g.time; return c; }
  penalty(team) {
    const g = this.g, tm = g.teams[team], lim = g.period > g.rules.quarters ? this.R.otLimit : this.R.limit;
    return (tm.qFouls || 0) > lim || (tm.lateFouls || 0) >= 2;
  }
  periodStart() { for (const tm of this.g.teams) { tm.qFouls = 0; tm.lateFouls = 0; } }

  onEvent(e) {
    const g = this.g, R = this.R;
    if (!R.fouls) return;
    if (e.k !== 'contact' && e.k !== 'armHit' && e.k !== 'reachIn' && e.k !== 'handCheck') return;
    const st = g.state;
    if (!(st === 'live' || st === 'shot' || st === 'rebound' || st === 'loose' || (st === 'inbound' && g.inb?.passed))) return;
    if (this.pending || g.time - this.coolT < R.cooldown || g.off == null) return;
    const x = e.by || e.a, y = e.on || e.b;
    if (!x?.rec || !y?.rec || !g.isIn(x) || !g.isIn(y) || x.rec.team === y.rec.team) return;
    const off = x.rec.team === g.off ? x : y, def = off === x ? y : x, shooter = g.shot?.by;
    const sk = e.k + (e.grade ? ':' + e.grade : ''); this.seen[sk] = (this.seen[sk] || 0) + 1;        // (what the referee looked at)
    let f;
    if (st === 'rebound' || st === 'loose' || (st === 'shot' && off !== shooter)) f = this.looseBall(e);
    else if (e.k === 'contact' && !off.ball && !off.move?.shot) f = this.offBall(e, off, def);
    else if (e.k === 'contact') f = this.contactFoul(e, off, def);
    else f = Referee.prototype.classify.call(this.cx(def), e, off, def);
    if (!f || f.legal) return;
    f.offTeam = g.off;
    // (each kind of foul once per moment: one swipe is one foul, not one per substep)
    const k = f.kind + ':' + (f.on?.seed ?? '');
    if ((this.kindT[k] ?? -9) > g.time - 0.7) return;
    this.kindT[k] = g.time;
    // light contact, and any hand on a man who isn't shooting: watch what it did to him first (every swipe that
    // catches the arm comes in at the hand's top speed - contact/hands.js caps it - so its speed tells nothing)
    const hand = e.k === 'armHit' || e.k === 'reachIn' || e.k === 'handCheck';
    if (f.victim && (f.severity === 'light' || (hand && !f.shooting))) { this.watching.push({ f, e, t: g.time, had: !!f.victim.ball }); return; }
    this.call(f, e);
  }
  // did the light contact cost him? (he's down or knocked off balance; or he lost the ball - not by passing or shooting it)
  hurt(w) {
    const g = this.g, v = w.f.victim;
    if (v.bal.state !== 'ok' || v.bal.stumble > this.R.stumble) return true;
    return w.had && !v.ball && !(g.lastPass?.from === v.rec && g.lastPass.t >= w.t - 0.05) && !(g.shot?.by === v && g.shot.t >= w.t - 0.05);
  }
  // contact between the ball handler (or a shooter) and his defender. The fact that decides it is how the defender
  // was moving: sideways or backward to stay in front is legal guarding, however hard the contact; moving INTO the
  // man is a foul (blocking, or a shooting foul); the man with the ball going into a defender who stood his ground
  // (or was giving ground) is a charge, except inside the restricted area
  contactFoul(e, off, def) {
    const R = this.R, by = e.initiator, heavy = e.grade === 'heavy', dIn = into(def, off);
    if (!heavy && !(e.grade === 'moderate' && dIn > R.drive)) return null;
    const sev = heavy ? 'clear' : 'light';
    const why = `${e.grade} (dv ${e.dv.toFixed(1)}), defender ${def.grounded ? (dIn > 0 ? 'moving into him at ' + dIn.toFixed(1) + ' ft/s' : 'giving ground / set') : 'in the air, ' + dIn.toFixed(1) + ' ft/s into him'}${by === off ? ', he went into the defender' : ''}`;
    if (off.move?.shot) {
      // the defender in the air: straight up is his right (verticality); into the shooter is a foul
      if (!def.grounded) return dIn > 3 ? { kind: 'body foul on the shooter', on: def, victim: off, severity: sev, shooting: true, why } : { kind: 'verticality', legal: true, on: def };
      if (dIn > R.block) return { kind: 'shooting foul', on: def, victim: off, severity: sev, shooting: true, why };
      return null;                                         // (the shooter went into a set defender: play on)
    }
    // (nba-04) a charge is a run into him - moving at him, facing him; backing a man down in the post (slow, back to
    // him) is legal however much it pushes. Before this, bigs posting up were most of the charges called
    const oIn = into(off, def), face = off.bodyFacing ?? off.facing ?? 0;
    const facing = Math.cos(face) * (def.pos.x - off.pos.x) + Math.sin(face) * (def.pos.y - off.pos.y) > 0;
    if (by === off && heavy && off.ball && dIn < 1 && oIn > R.chargeIn && facing) {
      const wh = where(this.g.attack[off.rec.team], def.pos.x, def.pos.y);
      return wh.D < R.restricted ? null : { kind: 'charge', on: off, victim: def, severity: 'clear', why: why + `, he ran into him at ${oIn.toFixed(1)} ft/s` };
    }
    if (dIn > R.block) return { kind: 'blocking foul', on: def, victim: off, severity: sev, why };
    return null;
  }
  // a scramble for a rebound or a loose ball: only a hard drive into somebody is a foul (box-outs and battles are not)
  looseBall(e) {
    if (e.k !== 'contact' || e.grade !== 'heavy' || !e.initiator) return null;
    const X = e.initiator, Y = X === e.a ? e.b : e.a;
    if (!Y || into(X, Y) < this.R.looseIn) return null;
    return { kind: 'loose-ball', on: X, victim: Y, severity: 'clear', loose: true };
  }
  // contact away from the ball: a screener still moving into the defender; a defender lunging into his man
  // (a defender running into a set screen is the screen working, not a foul)
  offBall(e, off, def) {
    if (e.grade !== 'heavy') return null;
    const A = this.g.tactics[off.rec.team].action;
    if (A?.kind === 'pnr' && A.screener === off.rec && e.initiator === off && speed(off) > this.R.movingScreen) return { kind: 'moving screen', on: off, victim: def, severity: 'light' };
    const screener = A?.kind === 'pnr' && A.screener === off.rec;
    if (!screener && e.initiator === def && into(def, off) > 5) return { kind: 'holding', on: def, victim: off, severity: 'light' };
    return null;
  }
  call(f, e) {
    const g = this.g, R = this.R, on = f.on.rec, victim = f.victim?.rec, tm = g.teams[on.team];
    if (f.severity === 'flagrant') f.severity = 'hard';        // (the one-on-one's word for a hard slap; an NBA flagrant is another judgment)
    const offensive = !f.loose && on.team === (f.offTeam ?? g.off);
    this.coolT = g.time;
    g.stats.foul(on, f.kind);
    if (!offensive || R.offFoulsTeam) { tm.qFouls = (tm.qFouls || 0) + 1; if (g.clock <= R.lateSecs) tm.lateFouls = (tm.lateFouls || 0) + 1; }
    const pf = g.stats.of(on).pf;
    this.calls.push({ q: g.period, clock: +g.clock.toFixed(1), kind: f.kind, on: on.name, victim: victim?.name || null, team: on.team, shooting: !!f.shooting, severity: f.severity, why: f.why || (e.speed != null ? `hand at ${(+e.speed).toFixed(1)} ft/s` : e.grade || ''), pf, teamFouls: tm.qFouls || 0, state: g.state });
    g.world.events.push({ k: 'whistle', team: true, kind: f.kind, on: f.on, victim: f.victim });
    if (pf >= R.foulOut) g.stats.say('foul', `${on.name} has fouled out`, { team: on.team });
    const at = e.at || f.victim?.pos || f.on.pos;
    if (offensive) { g.offensiveFoul(on, f.kind, at); return; }
    if (f.shooting && victim) {
      // continuation: the shot that's coming (or already up) decides between an and-one and two / three shots
      const wh = where(g.attack[victim.team], f.victim.pos.x, f.victim.pos.y);
      this.pending = { victim, by: on, t: g.time, three: wh.three, shot: g.shot && g.shot.by === f.victim ? g.shot : null };
      if (this.pending.shot) this.pending.shot.foul = this.pending;
      return;
    }
    if (!victim) return;
    if (this.penalty(on.team)) { g.freeThrows(victim, 2, 'in the penalty'); return; }
    g.foulInbound(victim.team, at, f.kind);
  }
  // (nba-04) a deliberate foul to stop the clock late (team/brain.js: the trailing team grabs the man with the ball):
  // called as the common foul it is (the grab itself isn't simulated - only that he got to him and took it)
  takeFoul(def, victim) {
    const g = this.g;
    if (this.pending || g.time - this.coolT < this.R.cooldown || g.state !== 'live') return false;
    this.call({ kind: 'take foul', on: def, victim, severity: 'clear', offTeam: g.off, why: 'trailing late: stopping the clock' }, { at: { ...victim.pos } });
    return true;
  }
  // (team/game.js) a shot was released: the fouled shooter's shot is linked to the foul
  released(S) { const P = this.pending; if (P && !P.shot && S.by.rec === P.victim && this.g.time - P.t < this.R.continuation + 0.5) { P.shot = S; S.foul = P; } }
  // every substep: a shooting foul whose shot never came (the motion was stopped, the ball lost), or whose shot was
  // ended without going in (blocked and caught): two or three free throws
  step() {
    const P = this.pending, g = this.g;
    if (this.watching.length) {
      const st = g.state, live = st === 'live' || st === 'shot' || st === 'rebound' || st === 'loose' || (st === 'inbound' && g.inb?.passed);
      for (const w of [...this.watching]) {
        const done = g.time - w.t > this.R.watch, bad = live && !this.pending && g.time - this.coolT >= this.R.cooldown && this.hurt(w);
        if (bad) { this.watching = []; this.call(w.f, w.e); break; }
        if (done || !live) { this.watching.splice(this.watching.indexOf(w), 1); this.letGo++; }
      }
    }
    if (!P) return;
    if (!P.shot && g.time - P.t > this.R.continuation) { this.pending = null; g.freeThrows(P.victim, P.three ? 3 : 2, 'shooting foul'); return; }
    if (P.shot && g.shot !== P.shot && g.state !== 'ft') { this.pending = null; g.stats.unshot(P.shot.rec, P.shot.by); g.freeThrows(P.victim, P.shot.rec?.pts || 2, 'shooting foul'); }
  }
}
