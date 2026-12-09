// SCARY MONSTER AI hints (request 12 §16 "AI"). The driver adds reaction time, difficulty and personality and calls
// layer.activate. Pure: no randomness, no side effects.
//   view = { p, layer, engine, game, state, opps, mates, holder, ball, hoop, dist, t, canSee, difficulty }
// Scary Monster pressures stationary holders (Bullet Pressure knocks the ball off one standing still and never wastes
// itself on a dribble), recognises an exposed loose ball (Bullet Pressure pulls it in), skips a defender in his face
// (Time Skip) and fires the ball to an open teammate after it (Revolver Pass), slows the man in front of him when he
// is cut off (Leg Shot). He awakens without the ball - at once when an enemy holder is close (the transformation
// steals it) - and stops time when the opponents are around the ball (The World), then chains Time Skips.
import { IDS, TSKIP, LEG, BULLET, AWAKEN } from './config.js';
import { genericWantsBall } from '../../ai/generic.js';
import { unit, D2, frontOpp } from './court.js';
import { bulletTarget, legTarget, midDribble, pickMate, inWorld } from './index.js';

const hoopOf = (v) => v.hoop || v.engine?.attackHoop(v.p);
const toHoop = (v) => { const h = hoopOf(v); return h ? unit(h.x - v.p.pos.x, h.y - v.p.pos.y) : { x: 1, y: 0 }; };
const enemyBall = (v) => !!v.holder && !v.engine.sameTeam(v.holder, v.p);
const openMate = (v, q) => !(v.opps || []).some((o) => D2(o.pos, q.pos) < 6);

function skipPlan(v) {
  const p = v.p;
  if (!p.ball || !v.layer) return null;
  const f = frontOpp(v.layer, p, toHoop(v), TSKIP.range - 1.5, TSKIP.cone);
  if (inWorld(p)) return { w: 0.8, why: 'The World: Time Skip has no cooldown - skip on' };
  return f ? { w: 0.7, why: `${f.q.name} in his face at ${f.d.toFixed(0)} ft: skip past and stun him` } : null;
}
function revPlan(v) {
  const p = v.p;
  if (!p.ball) return null;
  const q = pickMate(p, {}, v.engine);
  if (!q) return null;
  return openMate(v, q) ? { w: 0.8, why: `${q.name} is open: fire the ball to him` } : { w: 0.3, why: `${q.name} is covered: fire anyway before the window closes` };
}
function legPlan(v) {
  const p = v.p, L = v.layer;
  if (!p.ball || !L) return null;
  const t = legTarget(L, p, toHoop(v));
  if (!t || t.d < TSKIP.range - 1.5) return null;       // in his face: the Time Skip is the answer
  return { w: 0.55, why: `${t.q.name} stands between him and the hoop ${t.d.toFixed(0)} ft out: slow him for 5 s` };
}
function bulletPlan(v) {
  const p = v.p, L = v.layer;
  if (p.ball || !L) return null;
  const t = bulletTarget(L, p);
  if (t.why) return null;
  if (t.q) {
    if (midDribble(L, t.q)) return null;              // a protected dribble beats it: don't waste it
    return { w: 0.85, why: `${t.q.name} holds the ball still ${t.d.toFixed(0)} ft away: shoot it loose` };
  }
  // an exposed loose ball: worth it when an enemy is nearer to it than he is (else just run to it)
  const b = t.ball, mine = D2(p.pos, b), theirs = Math.min(...(v.opps || []).map((o) => D2(o.pos, b)), Infinity);
  if (mine < 8) return null;
  return theirs < mine ? { w: 0.75, why: `a loose ball ${mine.toFixed(0)} ft away, an enemy closer: pull it in` } : { w: 0.35, why: `a loose ball ${mine.toFixed(0)} ft away: pull it in` };
}

export const PLAY_ONLY = [IDS.revolverPass, IDS.legShot, IDS.bulletPressure, IDS.theWorld];

export const AI = {
  [IDS.timeSkipCrossover]: {
    cat: 'move', risk: 0.15,
    why: 'with the ball and a defender in his face: skip past him (a brief stun), then the Revolver Pass',
    want(v) { return skipPlan(v)?.w || 0; },
    reason(v) { return skipPlan(v)?.why || ''; },
    intent() { return {}; },
  },
  [IDS.revolverPass]: {
    cat: 'pass', risk: 0.1,
    why: 'after a Time Skip: fire the ball to the most open teammate (a fast pass ordinary hands cannot take)',
    want(v) { return revPlan(v)?.w || 0; },
    reason(v) { return revPlan(v)?.why || ''; },
    intent() { return {}; },
  },
  [IDS.legShot]: {
    cat: 'debuff', risk: 0.1,
    why: 'with the ball and someone between him and the hoop: slow him for 5 s',
    want(v) { return legPlan(v)?.w || 0; },
    reason(v) { return legPlan(v)?.why || ''; },
    intent(v) { return { dir: toHoop(v) }; },
  },
  [IDS.bulletPressure]: {
    cat: 'steal', risk: 0.2,
    why: 'off the ball: an enemy holder standing still (never into a dribble), or an exposed loose ball, within 55 ft',
    want(v) { return bulletPlan(v)?.w || 0; },
    reason(v) { return bulletPlan(v)?.why || ''; },
    intent() { return {}; },
  },
  [IDS.theWorld]: {
    cat: 'buff', risk: 0.05,
    why: 'awakened, with opponents round the ball: stop time and chain Time Skips (once)',
    want(v) {
      const p = v.p, E = v.engine;
      if (inWorld(p) || !E.isLive?.()) return 0;
      const near = (v.opps || []).filter((q) => D2(q.pos, p.pos) < 24).length;
      if (p.ball) return near ? 0.8 : 0;
      return enemyBall(v) && D2(v.holder.pos, p.pos) < 18 ? 0.85 : 0;
    },
    intent() { return {}; },
  },
  $wantsBall: {
    why: 'how much this athlete wants the ball from a teammate (ai/pass.js): the generic rule',
    want(v) {
      const p = v.p, E = v.engine, H = v.holder;
      if (p.ball || !H || !E.sameTeam(H, p) || v.me?.half === 'defend') return 0;
      return v.me ? genericWantsBall(v) : 0;
    },
    intent: () => ({}),
  },
  awaken: {
    why: 'SCARY MONSTERS needs him WITHOUT the ball: awaken at once when an enemy holder is close (the transformation steals it)',
    want(v) {
      const E = v.engine, p = v.p;
      if (!E.isLive?.() || p.down || p.ball) return 0;
      return enemyBall(v) && D2(v.holder.pos, p.pos) <= AWAKEN.stealR - 1 && !midDribble(v.layer, v.holder) ? 0.9 : 0.35;
    },
    intent() { return {}; },
  },
  zone: {
    why: 'DINOSAUR pays off the ball and far from it (speed by distance, shorter cooldowns)',
    want(v) { return v.p.ball ? 0.3 : 0.55; },
    intent() { return {}; },
  },
};
export const ZONES = { [IDS.zone]: AI.zone };

// what the driver should fear from a Scary Monster it has SEEN: holding the ball still in his long range (keep
// dribbling), standing in front of him when he has it (the slow), a defender in his face (the skip)
export const COUNTER = {
  threats(q, seen = {}) {
    const out = [];
    const ready = (id) => (seen.cdGuess ? (seen.cdGuess[id] ?? 0) <= 0 : true);
    const running = (id) => (seen.running || []).some((r) => r.id === id);
    if (!q.ball) out.push({ kind: 'steal', r: BULLET.range, live: running(IDS.bulletPressure), ready: ready(IDS.bulletPressure), src: IDS.bulletPressure, counter: 'keep dribbling, never stand still with the ball' });
    if (q.ball) {
      out.push({ kind: 'slow', r: LEG.range, live: running(IDS.legShot), ready: ready(IDS.legShot), src: IDS.legShot, counter: 'do not stand in front of him' });
      out.push({ kind: 'stun', r: TSKIP.range, live: running(IDS.timeSkipCrossover), ready: ready(IDS.timeSkipCrossover), src: IDS.timeSkipCrossover, counter: 'give him a step of room' });
    }
    return out;
  },
};
// SCARY MONSTER's temperament (adaptation): cold, predatory, aggressive, patient for the still holder
export const PERSONALITY = { risk: 0.6, tilt: 0.2, patience: 0.55, aggression: 0.8, teamwork: 0.45, hold: 0.35 };
