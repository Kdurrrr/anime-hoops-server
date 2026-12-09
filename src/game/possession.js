// Who has the ball, and what phase the possession is in. One state machine owns that answer; the AI,
// the rules, the HUD and the effects all read it from here.
//
//   live    the offense holds the ball (dribbling, holding, gathering)
//   shot    a shot is in the air; the shooter's side is still the offense until someone secures it
//   rebound the shot missed (hit the rim / board / floor) and the ball is free
//   loose   the ball got away without a shot (fumble, strip, deflection, a tossed ball)
//   clear   the new offense has the ball but must take it out beyond the arc first (after a defensive
//           rebound or a steal - casual "take it back")
//   dead    the play is over (a basket, a held ball, a ball out of play): `off` is whose ball it is next.
//           EITHER player may go and get the ball; whoever picks it up isn't the owner because of that -
//           if it's the other side's, they give it back with a pass
//   check   the owner takes it to the top and checks it: a pass to the defender and back, then live
//   over    the game is won
// Transitions come from what physically happened (world events: a ball released, caught, judged) and
// from the athletes' own actions (walking up, passing); nothing teleports - the ball is one physical
// object the whole time. `off` is always the side with (or owed) the ball: roles follow it.
import { isThree } from '../shoot/context.js';
import { Referee } from './rules1v1.js';

export const RULES_DEFAULT = {
  scoring: 'ones-twos',        // 'ones-twos' (1 inside, 2 beyond the arc) | 'twos-threes'
  to: 11, winBy: 1,
  makeItTakeIt: true,           // the scorer keeps it (casual streetball); false: loser's ball
  clearOnDefRebound: true,      // take it back beyond the arc after a defensive rebound
  clearOnSteal: true,           // ...and after a steal / recovered loose ball
  unclearedMake: 'turnover',    // a basket before clearing: 'turnover' (doesn't count, ball over) | 'count'
  tieUp: 'defense',             // a held ball goes to: 'defense' | 'offense'
  check: true,                  // check it up at the top before a new possession
  oob: 'casual',                // 'casual' (nobody calls it: go get the ball) | 'strict' (the referee calls it)
  fouls: 'record',              // 'record' (recognised and recorded, play goes on) | 'call' (stops play)
};

export class Possession {
  constructor(match, off, rules = RULES_DEFAULT) {
    this.m = match; this.rules = rules;
    this.state = 'live'; this.off = off; this.why = 'start'; this.t = 0;
    this.shot = null;            // { by, ball, cleared }
    this.checkStage = null;      // check: null (walking up) | 'out' (to the defender) | 'back' (to the owner)
    this.history = []; this.doubleHold = 0; this.time = 0;
    this.ref = new Referee(this, () => match.half);
  }
  get world() { return this.m.world; }
  other(p) { return (this.m.other ? this.m.other(p) : null) ?? this.world.athletes.find((a) => a !== p) ?? null; }
  get def() { return this.other(this.off); }
  set(state, off, why) {
    this.history.push({ t: +this.time.toFixed(2), from: this.state, to: state, off: (off || this.off)?.isPlayer ? 'you' : 'ai', why });
    if (this.history.length > 60) this.history.shift();
    this.state = state; if (off) this.off = off; this.why = why; this.t = 0; this.checkStage = null;
    this.world.events.push({ k: 'possession', state, off: this.off, why });
  }
  role(p) { return p === this.off ? 'offense' : 'defense'; }
  // anyone may pick up a dead ball; during the check only the player it's passed to
  canCatch(p) { return this.state !== 'check' || !this.checkStage || p === (this.checkStage === 'out' ? this.def : this.off); }
  // who is holding the ball right now (if anyone)
  get holder() { return (this.m.players || this.world.athletes).find((a) => a.ball) || null; }
  shotValue(rec) {
    const three = rec.pts === 3;
    return this.rules.scoring === 'ones-twos' ? (three ? 2 : 1) : three ? 3 : 2;
  }

  update(dt, events) {
    this.t += dt; this.time += dt;
    const w = this.world;
    if ((this.m.players || w.athletes).filter((a) => a.ball).length > 1) this.doubleHold++;      // (must never happen)
    if (this.state === 'over') return;
    for (const e of events) {
      if (this.m.involves && !this.m.involves(e)) continue;          // (somebody else's shot / ball / catch)
      if (e.k === 'free') this.onFree(e);
      else if (e.k === 'judged') this.onJudged(e);
      else if (e.k === 'catch') this.onCatch(e.p);
      else if (e.k === 'tieUp') this.onTieUp(e);
      else if (e.k === 'touch' && (e.kind === 'goaltend' || e.kind === 'interference' || e.kind === 'offGoaltend')) this.onGoaltend(e);
    }
    // dead and the owner already has it (a held ball awarded to the holder, a call on their possession)
    if (this.state === 'dead' && this.off?.ball && this.t > 0.3) this.set(this.rules.check ? 'check' : 'clear', this.off, 'take it to the top');
    this.ref.update(dt, events);
    // clearing: once the new offense has the ball out beyond the arc, it's live
    // (beyond the arc means on the court: off it, they bring it back in first - it goes live in bounds, or the
    // out-of-bounds call would hand it straight over)
    const inB = this.off?.pos && this.ref.inBounds(this.off.pos.x, this.off.pos.y, -0.5);
    if (this.state === 'clear' && this.off.ball && inB && (isThree(this.off.pos.x, this.off.pos.y, this.m.hoop) || this.t > 8)) this.set('live', null, 'cleared');
    // a check pass that nobody took (it got past): it's anybody's to go and get again
    if (this.state === 'check' && this.checkStage && !this.holder) { this.missT = (this.missT || 0) + dt; if (this.missT > 2.5) { this.checkStage = null; this.missT = 0; } } else this.missT = 0;
    // (failsafe: a check that never completes - someone wandered off - just plays on)
    if (this.state === 'check' && this.off.ball && this.t > 14 && inB) this.set('live', null, 'checked (late)');
  }
  onFree(e) {
    if (e.why === 'shot') {
      this.shot = { by: e.by, ball: e.b, cleared: this.state !== 'clear' };
      this.set('shot', e.by, e.b.shot?.dunk ? 'dunk' : 'shot');
      return;
    }
    if (e.why === 'pass') {
      // the check exchange: the owner to the defender, the defender back to the owner; a dead ball given back
      if (this.state === 'check') {
        if (e.by === this.off && !this.checkStage) { this.checkStage = 'out'; e.b.passTo = this.def; }
        else if (e.by === this.def) { this.checkStage = 'back'; e.b.passTo = this.off; }
      } else if (this.state === 'dead' && e.by !== this.off) e.b.passTo = this.off;
      return;
    }
    if (this.state === 'live' || this.state === 'clear') this.set('loose', null, e.why || 'lost');
    // (a check pass that got away: the owner goes and gets it again - still the check)
    else if (this.state === 'check' && (e.why === 'lost' || e.why === 'stripped' || e.why === 'stumble')) this.checkStage = null;
  }
  onJudged(e) {
    if (!this.shot || e.rec !== this.shot.ball.shot) return;
    const by = this.shot.by, rec = e.rec;
    if (e.made) {
      const counts = this.shot.cleared || this.rules.unclearedMake === 'count';
      const pts = counts ? this.shotValue(rec) : 0;
      if (pts) this.m.addScore(by, pts, rec);
      const next = counts && this.rules.makeItTakeIt ? by : this.other(by);
      this.shot = null; this.ref.pending = null;
      if (this.m.winner()) { this.set('over', by, 'game'); return; }
      this.set('dead', next, counts ? `made ${pts}` : 'made before clearing (no basket)');
    } else if (this.state === 'shot') {
      const pend = this.ref.pending; this.ref.pending = null;
      if (pend) { this.shot = null; this.set('dead', pend.next, pend.kind); return; }
      this.set('rebound', null, e.o?.kind || 'miss');
    }
  }
  // goaltending / basket interference: the basket counts (offensive goaltending: it doesn't, ball over)
  onGoaltend(e) {
    const rec = e.b?.shot; if (!rec || rec.judged || !this.shot || this.shot.ball !== e.b) return;
    rec.judged = true; rec.goaltend = e.kind;            // (the ball plays on, but the shot is decided)
    const by = this.shot.by;
    if (e.kind === 'offGoaltend') { this.shot = null; this.set('dead', this.other(by), 'offensive goaltending'); return; }
    const pts = this.shotValue(rec);
    this.m.addScore(by, pts, rec);
    this.shot = null;
    if (this.m.winner()) { this.set('over', by, 'game'); return; }
    this.set('dead', this.rules.makeItTakeIt ? by : this.other(by), `${e.kind}: ${pts}`);
  }
  // a held ball: dead, and it goes to whoever the rules say
  onTieUp(e) {
    if (this.state === 'dead' || this.state === 'check') return;
    const next = this.rules.tieUp === 'offense' ? this.off : this.def;
    this.shot = null;
    this.set('dead', next, 'tie-up');
  }
  onCatch(p) {
    const s = this.state;
    if (s === 'dead') {
      // the owner has it: up to the top. The other player picked it up: they'll give it back (a pass)
      if (p === this.off) this.set(this.rules.check ? 'check' : 'clear', p, 'take it to the top');
      return;
    }
    if (s === 'check') {
      if (this.checkStage === 'back' && p === this.off) this.set('live', p, 'checked');
      return;
    }
    if (s === 'shot' || s === 'rebound') {
      this.shot = null;
      if (p === this.off) this.set('live', p, 'offensive rebound');
      else this.set(this.rules.clearOnDefRebound ? 'clear' : 'live', p, 'defensive rebound');
      return;
    }
    if (s === 'loose') {
      if (p === this.off) this.set('live', p, 'recovered');
      else this.set(this.rules.clearOnSteal ? 'clear' : 'live', p, 'steal');
    }
  }
}
