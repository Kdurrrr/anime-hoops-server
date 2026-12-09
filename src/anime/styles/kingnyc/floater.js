// KING OF NYC's FLOATER - one sim routine for the two floaters of the kit: the Liberty Zone's converted ordinary shot
// (inside the arc) and the awakened Liberty Floater (anywhere on the attacking half, bigger, knocks people over).
// A real action, not a renamed shot: the action slot is held (play.actions.occupy), the held ball stays blockable
// (play.block.addSource), the body leaves the floor with play.aerial.rise and DRIFTS in the air the way the stick points
// ("free-moving"), and the ball leaves at the top of the hop on its own high, soft arc (play/shoot.js launch). The make
// is one roll on the caller's seeded stream: the shooter's own odds for that spot (the shared plan: distance, contest)
// with a share of the miss chance forgiven. A miss is aimed at the front of the rim. Points: the match's spot rule.
// No randomness of its own, sim time only.
import { ACT } from '../../play/contracts.js';
import { launch, flightTime, faceBody } from '../../play/shoot.js';
import { unit, D2, rimOf } from './court.js';

const at = (p) => ({ x: p.pos.x, y: p.pos.y, z: p.z || 0 });

// o: { id (the occupying ability / zone id), source, hop, hang, drift, arc, assist, gather, air, rng, stick() -> dir|null,
//      emit(stage, extra), knock(p) -> [victims] | null, kind }
// -> F { step(h), stop(why), done, phase, made, rec } | { done: true, why }
export function startFloater(pl, E, p, o) {
  const h = E.attackHoop(p);
  if (!h || !p.ball) return { done: true, why: !h ? 'no hoop' : 'no ball' };
  const c = rimOf(h), now = () => pl.now();
  const F = { done: false, phase: 'gather', t0: now(), made: null, rec: null, why: null, rise: null, hoop: h, c };
  const total = o.gather + o.air + 0.4;
  const occ = pl.actions.occupy(p, o.id, { phases: [['float', total]], move: 'free' });
  if (!occ?.ok) return { done: true, why: occ?.reason || 'busy' };
  // the held ball can be blocked from the gather to the release (a floater is contestable: real counterplay)
  const offSrc = pl.block?.addSource ? pl.block.addSource(() => (!F.done && F.phase !== 'flight' && p.ball ? [{ ball: p.ball, by: p, kind: 'shot', held: true }] : [])) : null;
  faceBody(p, Math.atan2(c.y - p.pos.y, c.x - p.pos.x));
  p.vel.x = 0; p.vel.y = 0;
  o.emit('gather', { at: at(p), hoop: h });

  function finish(why) {
    if (F.done) return;
    F.done = true; F.why = why;
    offSrc?.();
    F.rise?.stop?.(why);
    pl.actions.release(p, o.id, why);
  }
  function hop() {
    F.phase = 'air';
    F.rise = pl.aerial.rise(p, { height: o.hop, hang: o.hang, source: o.source });
    const victims = o.knock ? o.knock(p) : null;
    o.emit('hop', { at: at(p), victims: victims || [] });
  }
  function steer() {
    const S = F.rise?.state;
    if (!S || S.phase === 'done') return;
    const d = o.stick();
    if (d) { S.toward = { x: p.pos.x + d.x * 20, y: p.pos.y + d.y * 20 }; S.speed = o.drift; }
    else { S.toward = { x: p.pos.x, y: p.pos.y }; S.speed = 0; }
  }
  function releaseBall() {
    const b = p.ball;
    if (!b) { finish('ball lost'); return; }
    const R = { x: b.x, y: b.y, z: Math.max(b.z ?? 0, (p.z || 0) + 7) };
    const D = Math.hypot(c.x - R.x, c.y - R.y);
    let base = null;
    try { base = pl.shoot.plan(p, { aim: { x: c.x, y: c.y }, hoop: h, speed: 0 })?.odds; } catch { base = null; }
    if (base == null || !Number.isFinite(base)) base = pl.shoot.odds(D, p);
    const odds = Math.min(1, Math.max(0, base + (1 - base) * o.assist));
    const roll = o.rng.next(), made = roll < odds;
    const back = unit(R.x - c.x, R.y - c.y);
    const T = made ? { x: c.x, y: c.y, z: c.z } : { x: c.x + back.x * 0.95, y: c.y + back.y * 0.95, z: c.z + 0.1 };
    const r = launch(pl, p, { R, T, tau: flightTime(D) * o.arc, hoop: h, kind: o.kind || 'floater', info: { odds: +odds.toFixed(3), made, floater: true, source: o.source } });
    if (!r?.ok) { finish(r?.reason || 'refused'); return; }
    pl.shoot.track?.(r.rec);
    F.made = made; F.rec = r.rec; F.phase = 'flight';
    o.emit('release', { at: at(p), R, D: +D.toFixed(2), odds: +odds.toFixed(3), made, hoop: h, pts: r.rec?.pts ?? null });
  }
  F.step = () => {
    if (F.done) return;
    const t = now() - F.t0;
    if (p.down) { finish('down'); return; }
    if (F.phase === 'gather') { p.vel.x = 0; p.vel.y = 0; if (!p.ball) { finish('ball lost'); return; } if (t >= o.gather - 1e-9) hop(); return; }
    if (F.phase === 'air') {
      if (!p.ball) { finish('ball lost'); return; }
      steer();
      faceBody(p, Math.atan2(c.y - p.pos.y, c.x - p.pos.x));
      const S = F.rise?.state, past = !S || S.phase !== 'up' || (p.vz || 0) <= 0;
      if ((past && t > o.gather + 0.05) || t > o.gather + o.air) releaseBall();
      return;
    }
    if (F.phase === 'flight') { steer(); if ((p.grounded !== false && t > o.gather + 0.1) || t > total) finish('landed'); }
  };
  F.stop = (why = 'stopped') => finish(why);
  return F;
}
// a shot of p's that is still only being decided or rising, not yet released (the zone converts it)
export function shotInPrep(pl, p) {
  const run = p.play?.runs?.find((r) => r.id === ACT.SHOOT && !r.done);
  return run && !run.data?.released && run.data?.decided === 'shot' ? run : null;
}
void D2;
