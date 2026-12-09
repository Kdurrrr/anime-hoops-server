// Footwork legality (realism-04, spec 04 sections 20-21): the live dribble, the gather, the pivot foot and the
// steps, read every substep from the ball's phase (ballctl.js) and the feet (planted, and when each one last
// came down). Travelling, double dribbling and carrying are judged from the actual sequence of actions and
// published as { k: 'violation', kind, by, why } on the world's event bus. Whether anyone calls it is the
// game's rule set (poss.rules.footwork === 'strict': the referee calls it, game/rules1v1.js); otherwise it's
// noted and never called (casual streetball, practice). The rules (NBA wording since 2018, simplified where
// it says so):
//   - gathering while moving: two steps to stop, pass or shoot. The gather step doesn't count: the foot on the
//     floor at the gather, or - gathered in the air - the first one to come down
//   - stopped with the ball: either foot can pivot until one lifts, then the other one is the pivot. After a
//     1-2 stop the first foot down is the pivot; after a jump stop (both down together) either. Lifting the
//     pivot to shoot or pass is fine; putting it back down still holding the ball is a travel
//   - starting a dribble from a hold: the ball has to leave the hand before the pivot foot lifts
//   - a dribble that was ended by gathering the ball can't be started again (double dribble) - unless the ball
//     got away (a dead bounce scooped back up, a ball knocked loose) and was recovered: that's a fumble
//   - carrying: the hand held on the ball through one dribble for longer than any real dribble takes. (The
//     spin move's palm is the animation's stand-in for a spin dribble; only an impossibly long one counts.)
const BEAT = 0.08;
const fresh = () => ({ state: 'none', dribbled: false, gatherT: 0, moving: false, zero: false, steps: 0, pivot: null, first: null, sa: { 1: -9, '-1': -9 }, released: true, calls: [], callT: {} });

// (blatant: one nobody could miss - a jump and back down still holding it, walking three steps. Street rules
// call only those: game/rules1v1.js footwork 'blatant', court-06)
function call(world, p, f, kind, why, live, blatant = false) {
  const t = p.time;
  if ((f.callT[kind] ?? -9) > t - 1) return;
  f.callT[kind] = t;
  const rec = { kind, why, t: +t.toFixed(2), live, blatant };
  f.calls.push(rec); if (f.calls.length > 40) f.calls.shift();
  if (live) world.events.push({ k: 'violation', kind, by: p, why, live, blatant, t: world.time });
}

export function footworkStep(world, p, h, live) {
  const f = p.fw || (p.fw = fresh());
  f.live = live;
  // (no ball - or carried on the hip across grass / sand, where nobody dribbles: that isn't basketball footwork)
  if (!p.ball || p.dr.hold === 'hip' && p.dr.phase === 'gather') { if (f.state !== 'none') { const calls = f.calls; Object.assign(f, fresh()); f.calls = calls; } return; }
  const ph = p.dr.phase, sp = Math.hypot(p.vel.x, p.vel.y);
  const dribbling = ph === 'hand' || ph === 'flight' || ph === 'carry';
  const planted = (s) => !!p.feet[s > 0 ? 1 : 0]?.planted;
  const gather = (fumble) => {
    f.state = 'held'; f.gatherT = p.time; f.moving = sp > 3 || !p.grounded; f.steps = 0; f.pivot = null; f.first = null; f.floorHeld = false; f.liftHeld = false;
    f.zero = p.grounded && (planted(1) || planted(-1));                 // (a foot on the floor at the gather: that's the gather step)
    f.sa = { 1: p.stepAt?.[1] ?? -9, '-1': p.stepAt?.[-1] ?? -9 };
    if (fumble) f.dribbled = false;
  };
  if (f.state === 'none') {                                            // (a new possession: a catch, a pick-up, a rebound)
    if (dribbling) { f.state = 'live'; f.dribbled = true; f.released = true; } else { gather(false); f.dribbled = false; }
    return;
  }
  // a hold that came from a fumble (a dead bounce scooped back, graded 7) is a recovery, not the end of a dribble
  const scooped = p.db?.lastGrade?.g === 7 && p.time - (p.db.lastGrade.t ?? -9) < 0.25;
  if (f.state === 'live') {
    if (!dribbling) { gather(scooped); f.dribbled = !scooped; return; }
    // starting from a hold: the ball must be out of the hand before the pivot foot comes up
    if (!f.released) {
      if (ph === 'flight') f.released = true;
      else if (f.pivot != null && !planted(f.pivot)) { call(world, p, f, 'travel', 'lifted the pivot foot before the ball left the hand', live); f.released = true; }
    }
    // carrying: one dribble's hand on the ball far longer than a dribble takes
    if ((ph === 'hand' && p.dr.t > 0.9 && !(p.move && !p.move.dribble)) || (ph === 'carry' && p.dr.t > 1.6)) call(world, p, f, 'carry', `hand on the ball ${p.dr.t.toFixed(2)}s in one dribble`, live);
    return;
  }
  // ---- held
  if (dribbling) {
    if (f.dribbled) call(world, p, f, 'doubleDribble', 'dribbled again after gathering the ball', live);
    f.state = 'live'; f.dribbled = true; f.released = ph === 'flight';
    f.liftHeld = false;
    return;
  }
  // (court-06) stopped with the ball and off the floor with it - a jump, not a shot or a pass - then back down still
  // holding it: a travel anyone would call. (A gather on the move, in the air or not, is the two steps' business:
  // landing that is a jump stop)
  // (a real jump: holding it on the floor first, then clearly up off it - not a body set down by a reset)
  if (!f.moving) {
    if (p.grounded) { if (f.liftHeld) { f.liftHeld = false; f.sa = { 1: p.stepAt?.[1] ?? -9, '-1': p.stepAt?.[-1] ?? -9 }; call(world, p, f, 'travel', 'jumped and came down with the ball', live, true); return; } f.floorHeld = true; }
    else if (f.floorHeld && (p.z || 0) > 0.35) f.liftHeld = true;
  }
  // a foot comes up while both were down: the other one is the pivot
  if (f.pivot == null && !f.moving && p.grounded) { const a = planted(1), b = planted(-1); if (a !== b) f.pivot = a ? 1 : -1; }
  for (const s of [1, -1]) {
    const at = p.stepAt?.[s] ?? -9;
    if (at <= f.sa[s] + 1e-6) continue;
    f.sa[s] = at;
    if (f.moving) {
      // the gather step, then two more
      if (!f.zero) { f.zero = true; continue; }
      f.steps++;
      if (f.steps === 1) f.first = { s, t: at };
      else if (f.steps === 2 && f.first && at - f.first.t < BEAT) f.jumpStop = true;
      if (f.steps > 2) call(world, p, f, 'travel', `${f.steps} steps after the gather`, live, true);
    } else if (f.pivot != null && s === f.pivot) call(world, p, f, 'travel', 'the pivot foot came back down with the ball still in the hands', live);
    else if (f.pivot == null) f.pivot = -s;                        // (a step with one foot: the other one stayed - it's the pivot)
  }
  // came to a stop after the steps: from here on it's the pivot rules (1-2 stop: the first foot down; jump stop: either)
  if (f.moving && p.grounded && sp < 1.5 && f.steps >= 1) { f.moving = false; f.pivot = f.jumpStop || !f.first ? null : f.first.s; }
}
