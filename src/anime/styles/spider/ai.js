// SPIDER AI hints (request 12 §11 "AI"). The driver adds reaction time, difficulty and personality and calls
// layer.activate. Pure: no randomness, no side effects.
//   view = { p, layer, engine, game, state, opps, mates, holder, ball, hoop, dist, t, canSee }
// Spider is a reader: he rolls away from a defender in his face (and at the rim inside the arc), senses the ball when
// a shot or a pass is about to come near him, says hi to a defender he has put on the floor, and throws a teammate at a
// holder who has stopped dribbling. Awakened, Catch the moment an opposing ball is in the air.
import { ROLL, SENSE, HI, TEAM, IDS } from './config.js';
import { genericWantsBall } from '../../ai/generic.js';
import { unit, D2, frontOpp } from './court.js';
import { fallenNear, enemyHolder, mateNear, flightTarget } from './index.js';

const hoopOf = (v) => v.hoop || v.engine?.attackHoop(v.p);
const toRim = (v) => { const h = hoopOf(v), p = v.p; return h ? unit(h.x - p.pos.x, h.y - p.pos.y) : null; };
const rimD = (v) => { const h = hoopOf(v); return h ? D2(v.p.pos, h) : 99; };

function rollPlan(v) {
  const p = v.p, F = toRim(v);
  if (!p.ball || !F) return null;
  const d = rimD(v);
  if (d < 22 && d > 7) return { w: 0.55, why: `inside the arc at ${d.toFixed(0)} ft: roll at the rim and finish` };
  const f = frontOpp(v.layer, p, F, 7, 0.9);
  if (f) return { w: 0.5, why: `${f.q.name} in his face at ${f.d.toFixed(0)} ft: roll away from him` };
  return null;
}
// a ball about to come near him: an opposing holder close and shaping to shoot / pass, or a pass in the air near him
function sensePlan(v) {
  const p = v.p, E = v.engine, H = v.holder;
  if (p.ball) return null;
  if (H && !E.sameTeam(H, p) && D2(p.pos, H.pos) < SENSE.range + 3 && (H.move?.shot || !H.move?.dribble)) return { w: 0.6, why: `${H.name} with the ball ${D2(p.pos, H.pos).toFixed(0)} ft away: sense the shot` };
  const t = v.layer && flightTarget(v.layer, p);
  if (t?.kind === 'pass' && D2(p.pos, t.ball) < SENSE.range + 6) return { w: 0.7, why: 'a pass flying past: sense it' };
  return null;
}

export const PLAY_ONLY = [IDS.catch];

export const AI = {
  [IDS.rollAway]: {
    cat: 'move', risk: 0.3,
    why: 'with the ball: roll away from a defender in his face, or at the rim from inside the arc',
    want(v) { return rollPlan(v)?.w || 0; },
    reason(v) { return rollPlan(v)?.why || ''; },
    intent() { return {}; },
  },
  [IDS.shotSense]: {
    cat: 'field', risk: 0.15,
    why: 'off the ball, near the ball: an opposing shot or pass about to come within reach',
    want(v) { return sensePlan(v)?.w || 0; },
    reason(v) { return sensePlan(v)?.why || ''; },
    intent() { return {}; },
  },
  [IDS.sayHi]: {
    cat: 'move', risk: 0.1,
    why: 'with the ball and a defender on the floor next to him: web him up and go to the rim',
    want(v) { return v.p.ball && v.layer && fallenNear(v.layer, v.p, HI.range) ? 0.85 : 0; },
    intent() { return {}; },
  },
  [IDS.teamwork]: {
    cat: 'steal', risk: 0.3,
    why: 'off the ball: a teammate next to him and an enemy holder who is not dribbling - throw the teammate at the ball',
    want(v) {
      const p = v.p, L = v.layer;
      if (p.ball || !L) return 0;
      const q = enemyHolder(L, p, TEAM.holderRange), m = q && mateNear(L, p);
      if (!q || !m || q.move?.dribble) return 0;
      return D2(m.pos, q.pos) < 25 ? 0.5 : 0.3;
    },
    intent() { return {}; },
  },
  [IDS.senses]: {
    cat: 'field', risk: 0.05,
    why: 'awakened: 30 s of senses - on as soon as anyone is near him',
    want(v) { const p = v.p; return (v.opps || []).some((q) => D2(p.pos, q.pos) < 12) ? 0.7 : 0.3; },
    intent() { return {}; },
  },
  [IDS.catch]: {
    cat: 'finish', risk: 0.05,
    why: 'awakened, no ball: an opposing shot or pass is in the air - web it back and slam it for 3',
    want(v) { return !v.p.ball && v.layer && flightTarget(v.layer, v.p) ? 0.95 : 0; },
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
    why: 'IMMA DO MY OWN THING needs the ball: awaken with it while play is live',
    want(v) { const E = v.engine; if (!E.isLive?.() || v.p.down || !v.p.ball) return 0; return 0.6; },
    intent() { return {}; },
  },
  zone: {
    why: 'SENSES (the Zone) pays with the ball: speed, a quicker shot, one more dribble',
    want(v) { return v.p.ball ? 0.6 : 0.3; },
    intent() { return {}; },
  },
};
export const ZONES = { [IDS.zone]: AI.zone };

// what the driver should fear from a Spider it has SEEN: off the ball, his senses near a shot or a pass (keep the ball
// away from him); on it, two rolls (stay with him, steal through the roll: it has no protection)
export const COUNTER = {
  threats(q, seen = {}) {
    const out = [];
    const ready = (id) => (seen.cdGuess ? (seen.cdGuess[id] ?? 0) <= 0 : true);
    const running = (id) => (seen.running || []).some((r) => r.id === id);
    if (!q.ball) out.push({ kind: 'steal', r: SENSE.range, live: running(IDS.shotSense) || running(IDS.senses), ready: ready(IDS.shotSense), src: IDS.shotSense, counter: 'shoot or pass away from him' });
    if (q.ball) out.push({ kind: 'drive', ready: ready(IDS.rollAway), src: IDS.rollAway, spacing: ROLL.dist * 0.6 });
    return out;
  },
};
// SPIDER's temperament (adaptation): a playmaker - quick, reactive, team-first
export const PERSONALITY = { risk: 0.55, tilt: 0.3, patience: 0.5, aggression: 0.55, teamwork: 0.75, hold: 0.35 };
