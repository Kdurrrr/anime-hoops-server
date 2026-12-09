// The referee for one-on-one (light, automatic, configurable): fouls and out of bounds, called from
// what physically happened - contact sessions and reach-ins on the event bus, positions on the court.
// The referee may look at anything (it isn't a player): who started a contact, who was set, who was in
// the air shooting.
//   defensive fouls  reach-in (a hand slapping into the ball handler's body), blocking (contact a
//                    defender caused or wasn't set for), shooting (contact on a shooter in the air):
//                    the offense keeps the ball (taken out like after a make); a basket on the play counts
//   offensive foul   charge: a heavy collision the ball handler started into a set defender: ball over
//   out of bounds    the ball handler stepping out, or a loose ball going out: the other side's ball
// Every call goes on the event bus as { k: 'whistle', kind, on } for the HUD, sound and the crowd.
export const FOUL_RULES = { fouls: true, reachInSpeed: 7, setSpeed: 2.6, cooldown: 1.2 };

export class Referee {
  constructor(poss, half, rules = FOUL_RULES) { this.P = poss; this.half = half; this.R = rules; this.cool = 0; this.pending = null; this.calls = []; this.fouls = []; this.count = {}; this.kindT = {}; }
  inBounds(x, y, m = 0) { const H = this.half(); return x > H.x0 - m && x < H.x1 + m && y > H.y0 - m && y < H.y1 + m; }

  update(dt, events) {
    if (this.off) return;                        // (tests that isolate movement)
    const P = this.P, R = this.R;
    this.cool -= dt;
    if (P.state === 'over' || P.state === 'dead' || P.state === 'check') return;
    const off = P.off, def = P.def;
    if (!off || !def) return;
    // out of bounds (casual games: nobody calls it - whoever gets to the ball brings it back)
    // (taking it out after a make / a call may start out of bounds: only a live ball handler steps out)
    if (P.rules.oob === 'strict' && P.state === 'live' && off.ball && !this.inBounds(off.pos.x, off.pos.y)) return this.call('out of bounds', off, 'turnover');
    // (court-06) and a foot down over the line, or the dribble bouncing out: the ball handler's too
    if (P.rules.oob === 'strict' && P.state === 'live' && off.ball && off.grounded && (off.feet || []).some((f) => f.planted && !this.inBounds(f.x, f.y))) return this.call('out of bounds', off, 'turnover');
    if (P.rules.oob === 'strict' && P.state === 'live' && off.ball && off.dr?.phase === 'flight' && off.ball.z < 0.6 && !this.inBounds(off.ball.x, off.ball.y)) return this.call('out of bounds', off, 'turnover');
    if (P.rules.oob === 'strict' && (P.state === 'loose' || P.state === 'rebound')) {
      for (const b of P.world.balls) if ((!P.m.ownsBall || P.m.ownsBall(b)) && b.z < 1 && !this.inBounds(b.x, b.y)) {
        const last = b.lastTouch || b.by;
        return this.call('out of bounds', last, last === off ? 'turnover' : 'keep');
      }
    }
    // travelling, double dribbling, carrying (handle/footwork.js judges them from the feet and the ball's phase):
    // called only under strict rules - casual streetball and practice never call it; street rules call the blatant
    // ones (court-06: a jump and back down holding it, walking)
    const fw = P.rules.footwork;
    if ((fw === 'strict' || fw === 'blatant') && P.state === 'live') for (const e of events) if (e.k === 'violation' && e.by === off && e.live && (fw === 'strict' || e.blatant)) return this.call(e.kind === 'doubleDribble' ? 'double dribble' : e.kind === 'carry' ? 'carrying' : 'travelling', off, 'turnover');
    if (!R.fouls) return;
    for (const e of events) {
      const f = this.classify(e, off, def);
      if (!f) continue;
      // (each kind of foul once per moment - one swipe is one foul, not one per substep)
      const k = f.kind + ':' + (f.on?.seed ?? '');
      if ((this.kindT[k] ?? -9) > P.time - 0.7) continue;
      this.kindT[k] = P.time;
      if (f.legal) { P.world.events.push({ k: 'contactCall', ...f }); continue; }
      this.record(f);
      // only stopping play when the rules ask for it (organised games); casual games just know it happened
      if (P.rules.fouls === 'call' && this.cool <= 0) return this.call(f.kind, f.on, f.on === off ? 'turnover' : 'keep');
    }
  }
  // What an interaction was. Physical facts only - who initiated, who was set, who was in the air,
  // whether the hand played the ball first - so ordinary legal contact stays legal.
  classify(e, off, def) {
    const R = this.R;
    if (e.k === 'armHit' && e.by === def && e.on === off && !e.clean) {
      if (e.speed < 7) return null;                                          // (a brush: incidental)
      return { kind: e.shooting ? 'arm slap (shooting)' : 'arm slap', on: def, victim: off, severity: e.speed > 14 ? 'flagrant' : e.speed > 10 ? 'clear' : 'light', shooting: e.shooting };
    }
    if (e.k === 'reachIn' && e.by === def && e.on === off && e.speed > R.reachInSpeed) return { kind: 'reach-in', on: def, victim: off, severity: e.speed > 14 ? 'clear' : 'light' };
    if (e.k === 'handCheck' && e.by === def && e.on === off) {
      // a hand on the man once is nothing; keeping it there is a hand check
      this.hc = (this.hc || []).filter((t) => t > this.P.time - 2); this.hc.push(this.P.time);
      return this.hc.length >= 3 ? { kind: 'hand check', on: def, victim: off, severity: 'light' } : null;
    }
    if (e.k !== 'contact' || (e.grade !== 'moderate' && e.grade !== 'heavy')) return null;
    if (!((e.a === off && e.b === def) || (e.a === def && e.b === off))) return null;
    const defSet = def.grounded && Math.hypot(def.vel.x, def.vel.y) < R.setSpeed;
    const shooting = !!off.move?.shot;
    if (shooting && !def.grounded) {
      // the defender in the air: straight up is his right (verticality); into the shooter is a foul
      const into = (def.vel.x * (off.pos.x - def.pos.x) + def.vel.y * (off.pos.y - def.pos.y)) / Math.max(0.5, Math.hypot(off.pos.x - def.pos.x, off.pos.y - def.pos.y));
      return into > 3 ? { kind: 'body foul on the shooter', on: def, victim: off, severity: e.grade === 'heavy' ? 'clear' : 'light', shooting: true } : { kind: 'verticality', legal: true, on: def };
    }
    if (shooting && e.initiator !== off && (e.grade === 'heavy' || (e.initiator === def && e.dv > 4.5))) return { kind: 'shooting foul', on: def, victim: off, severity: e.grade === 'heavy' ? 'clear' : 'light', shooting: true };
    if (e.initiator === off && defSet && e.grade === 'heavy' && off.ball) return { kind: 'charge', on: off, victim: def, severity: 'clear' };
    const lunge = e.initiator === def && (def.vel.x * (off.pos.x - def.pos.x) + def.vel.y * (off.pos.y - def.pos.y)) / Math.max(0.5, Math.hypot(off.pos.x - def.pos.x, off.pos.y - def.pos.y)) > 5;
    if ((e.grade === 'heavy' && !defSet && e.initiator !== off) || lunge) return { kind: 'blocking foul', on: def, victim: off, severity: e.grade === 'heavy' ? 'clear' : 'light' };
    return null;
  }
  // the foul log (organised games will turn these into whistles, free throws and foul trouble)
  record(f) {
    const P = this.P;
    const rec = { kind: f.kind, on: f.on?.isPlayer ? 'you' : 'ai', severity: f.severity, shooting: !!f.shooting, t: +P.time.toFixed(1) };
    this.fouls.push(rec);
    this.count[rec.on] = (this.count[rec.on] || 0) + 1;
    P.world.events.push({ k: 'foul', ...rec, by: f.on, victim: f.victim });
  }
  // keep: the offense keeps it (taken out again); turnover: the other side's ball
  call(kind, on, result) {
    const P = this.P;
    this.cool = this.R.cooldown;
    this.calls.push({ kind, on: on?.isPlayer ? 'you' : 'ai', t: +P.time.toFixed(1) });

    P.world.events.push({ k: 'whistle', kind, on, result });
    const offense = P.off;
    const next = result === 'turnover' ? P.other(offense) : offense;
    // a shot already in the air plays on: if it goes in it counts, then the ball goes as after a make;
    // if it misses, the offense keeps it on a defensive foul
    if (P.state === 'shot' && P.shot) { this.pending = { kind, next: result === 'keep' ? offense : next }; if (result === 'turnover') P.shot.cleared = false; return; }
    P.set('dead', next, kind);
  }
}
