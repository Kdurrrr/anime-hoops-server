// GOAT AI hints (request 13 s.10 "AI": create perimeter separation, recognise real shooting chances, use the long-range
// threats on purpose, never waste Goat Charge on a protected target). The driver adds reaction time, difficulty and
// personality and calls layer.activate. Pure: no randomness, no side effects.
//   view = { p, layer, engine, game, state, opps, mates, holder, ball, hoop, dist, t }
import { DRIBBLE, CHARGE, SLEEP, MOON } from './config.js';
import { genericWantsBall } from '../../ai/generic.js';
import { playOf } from './play.js';
import { unit, D2, spot } from './court.js';
import { defenderAhead, skySpot, sleepSpot, greenSpot, moonSpot, chargeProof } from './targets.js';

const oppsOf = (v) => (v.opps || v.engine?.opponentsOf(v.p) || []).filter((q) => v.engine?.inPlay?.(q) ?? true);
const live = (v) => (v.engine?.isLive ? v.engine.isLive() : true);
const nearest = (v) => { let d = 99; for (const o of oppsOf(v)) if (!o.down) d = Math.min(d, D2(o.pos, v.p.pos)); return d; };
// Goat Charge: an enemy ball handler in reach, ahead of the charge's straight line, who can actually be knocked down
function chargePlan(v) {
  const p = v.p, E = v.engine, H = v.holder;
  if (p.ball || p.down || !live(v) || !H || E.sameTeam(H, p) || H.down) return null;
  const d = D2(H.pos, p.pos);
  if (d < 3 || d > CHARGE.speed * CHARGE.dur * 0.55) return null;
  if (chargeProof(H, v.layer)) return null;
  return { q: H, w: d < 18 ? 0.75 : 0.5, why: 'the handler is in charging range and not protected: knock the ball loose' };
}
export const PLAY_ONLY = new Set(['goat.dribble', 'goat.skyLob', 'goat.charge', 'goat.sleepShot', 'goat.fullCourtGreen', 'goat.moonShot']);
const gatePlay = (h) => ({ ...h, want: (v) => (playOf(v.layer) ? h.want(v) : 0) });

export const AI = {
  'goat.dribble': {
    cat: 'move', risk: 0.2,
    why: 'perimeter separation: a defender right on him gets dropped by the burst, and an endpoint inside the arc opens Sky Lob',
    want(v) {
      const p = v.p, E = v.engine;
      if (!p.ball || !live(v) || !E.attackHoop(p)) return 0;
      const h = E.attackHoop(p), F = unit(h.x - p.pos.x, h.y - p.pos.y);
      const f = defenderAhead(p, E, Math.atan2(F.y, F.x));
      const s = spot(p, E);
      if (f && f.d < 6) return 0.7;
      return s && s.front && s.D > DRIBBLE.skyMaxD && s.D < DRIBBLE.skyMaxD + DRIBBLE.dashLen ? 0.35 : 0;
    },
    intent: () => ({}),
  },
  'goat.skyLob': {
    cat: 'score', risk: 0.25,
    why: 'in the paint after the burst: the euro step around the man in front',
    want(v) { return v.p.ball && live(v) && !skySpot(v.p, v.engine) ? 0.8 : 0; },
    intent: () => ({}),
  },
  'goat.charge': {
    cat: 'steal', risk: 0.3,
    why: 'off the ball: charge an unprotected ball handler to knock it loose (never a knockback-immune or protected one)',
    want(v) { const f = chargePlan(v); return f ? f.w : 0; },
    reason(v) { const f = chargePlan(v); return f ? f.why : ''; },
    intent(v) { const f = chargePlan(v); return f ? { to: f.q } : {}; },
  },
  'goat.sleepShot': {
    cat: 'shot', risk: 0.2,
    why: 'a real shooting chance outside the paint: sure unless blocked, so only with room (no defender who can time the jump)',
    want(v) {
      const p = v.p;
      if (!p.ball || !live(v)) return 0;
      const s = sleepSpot(p, v.engine);
      if (s.why) return 0;
      const room = nearest(v);
      if (room < 4) return 0.1;
      return s.variant === 'quick' ? (room > 7 ? 0.8 : 0.5) : room > 10 ? 0.55 : 0.25;
    },
    intent: () => ({}),
  },
  'goat.fullCourtGreen': {
    cat: 'shot', risk: 0.15,
    why: 'awakened, in his own half with the ball: the full-court shot ordinary blocks can\'t reach',
    want(v) { const p = v.p; return p.ball && live(v) && !greenSpot(p, v.engine).why ? 0.7 : 0; },
    intent: () => ({}),
  },
  'goat.moonShot': {
    cat: 'shot', risk: 0.1,
    why: 'awakened, a three out to half court: the cinematic three (it counts even off the rim)',
    want(v) { const p = v.p; return p.ball && live(v) && !moonSpot(p, v.engine).why ? 0.85 : 0; },
    intent: () => ({}),
  },
  $wantsBall: {
    why: 'the shooter: wants it on the perimeter',
    want(v) {
      const p = v.p, E = v.engine, H = v.holder;
      if (p.ball || !H || !E.sameTeam(H, p)) return 0;
      return v.me ? Math.max(0.45, genericWantsBall(v)) : 0.45;
    },
    intent: () => ({}),
  },
  awaken: {
    why: 'THE GOAT needs the ball: awaken with it (a faster run, then Moon Shot / Full Court Green)',
    want(v) { const p = v.p; if (!live(v) || !p.ball || p.down) return 0; return 0.6; },
    intent: () => ({}),
  },
  zone: {
    why: 'CHEF: faster, longer shots and a chance to turn a miss into three - on offence with the ball',
    want(v) { const p = v.p; return live(v) && p.ball && !p.down ? 0.6 : 0.1; },
    intent: () => ({}),
  },
};
for (const id of PLAY_ONLY) if (AI[id]) AI[id] = gatePlay(AI[id]);
export const ZONES = { 'goat.chef': AI.zone };

// what the driver should fear from a GOAT it has seen: the sure shot from anywhere in his half (don't jump before he
// leaves the floor), the burst past a defender who plays right on him, and the charge (protect the ball)
export const COUNTER = {
  threats(q, seen = {}) {
    const ready = (id) => (seen.cdGuess ? (seen.cdGuess[id] ?? 0) <= 0 : true);
    const out = [];
    if (q.ball) {
      out.push({ kind: 'shot', range: SLEEP.maxD, sure: true, ready: ready('goat.sleepShot'), counter: 'jumpAfterTakeoff' });
      out.push({ kind: 'drive', range: DRIBBLE.ahead, ready: ready('goat.dribble'), counter: 'giveSpace' });
      if (q.anime?.awaken?.active) out.push({ kind: 'shot', range: MOON.maxD, cine: true });
    } else out.push({ kind: 'charge', r: CHARGE.speed * CHARGE.dur * 0.55, ready: ready('goat.charge'), counter: 'protectBall' });
    return out;
  },
};
// GOAT's temperament (adaptation): confident, patient, a shooter's rhythm
export const PERSONALITY = { risk: 0.55, tilt: 0.1, patience: 0.6, aggression: 0.5, teamwork: 0.6, hold: 0.55 };
