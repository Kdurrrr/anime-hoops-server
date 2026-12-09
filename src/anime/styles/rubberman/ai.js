// RUBBERMAN AI hints (request 12 §13 "AI"). The driver adds reaction time, difficulty and personality and calls
// layer.activate. Pure: no randomness, no side effects.
//   view = { p, layer, engine, game, state, opps, mates, holder, ball, hoop, dist, t, canSee, difficulty }
// Rubberman switches gears by possession (defense when the enemy has the ball, offense when his team has it), stretches
// for credible enemy shots in the air (Gum Block), slaps the ball off a holder who has stopped dribbling (never into
// a protected dribble), slips steals when a defender is on him (Observe), punches the ball at the hoop from deep with
// room in front (Undetermined Shot). Awakened: the rhythm challenge with defenders around (its presses come from the
// challenge's seeded odds for his difficulty - never a sure thing), Drums the moment an enemy holder is in reach.
import { IDS, BLOCK, SLAP, OBSERVE, USHOT, DRUMS } from './config.js';
import { genericWantsBall } from '../../ai/generic.js';
import { unit, D2, frontOpp } from './court.js';
import { gearOf, blockTarget, slapTarget, drumsTarget, inHalfRange } from './index.js';

const hoopOf = (v) => v.hoop || v.engine?.attackHoop(v.p);
const rimD = (v) => { const h = hoopOf(v); return h ? D2(v.p.pos, h) : 99; };
const toward = (a, b) => unit(b.pos.x - a.pos.x, b.pos.y - a.pos.y);
const enemyBall = (v) => !!v.holder && !v.engine.sameTeam(v.holder, v.p);
const ourBall = (v) => !!v.holder && v.engine.sameTeam(v.holder, v.p);

function gearPlan(v) {
  const g = gearOf(v.p);
  if (g === 'defense' && (v.p.ball || ourBall(v))) return { w: 0.7, why: 'his team has the ball: the offensive gear (Observe, Undetermined Shot)' };
  if (g === 'offense' && enemyBall(v)) return { w: 0.7, why: 'the enemy has the ball: the defensive gear (Gum Block, Gum Slap)' };
  return null;
}
function blockPlan(v) {
  const L = v.layer;
  if (!L || v.p.ball) return null;
  const t = blockTarget(L, v.p);
  if (t.why) return null;
  if (t.kind === 'shot') return { w: 0.9, why: `an enemy shot in the air ${t.d.toFixed(0)} ft away: stretch for it` };
  return { w: 0.45, why: `a loose rebound of an enemy shot ${t.d.toFixed(0)} ft away: stretch for it` };
}
function slapPlan(v) {
  const L = v.layer, p = v.p, H = v.holder;
  if (!L || p.ball || !enemyBall(v)) return null;
  if (H.move?.dribble) return null;                      // a protected dribble dodges it: don't waste it
  const q = slapTarget(L, p, toward(p, H), SLAP.range);
  if (!q) return null;
  return { w: 0.6, why: `${q.name} holds the ball ${D2(p.pos, q.pos).toFixed(0)} ft away and is not dribbling: slap it loose` };
}
function observePlan(v) {
  const p = v.p;
  if (!p.ball) return null;
  const near = (v.opps || []).find((q) => D2(p.pos, q.pos) < OBSERVE.watch - 2);
  return near ? { w: 0.6, why: `${near.name} on him at ${D2(p.pos, near.pos).toFixed(0)} ft: slip his steals for 4 s` } : null;
}
function shotPlan(v) {
  const p = v.p, E = v.engine, h = hoopOf(v);
  if (!p.ball || !h || !inHalfRange(E, p, USHOT.maxD)) return null;
  const d = rimD(v);
  if (d < 18) return null;
  const f = frontOpp(v.layer, p, unit(h.x - p.pos.x, h.y - p.pos.y), 5, 0.6);
  if (f) return null;                                   // a defender in his face can block it early
  return { w: 0.5, why: `${d.toFixed(0)} ft out with room in front: punch it at the hoop` };
}

export const PLAY_ONLY = [IDS.undeterminedShot, IDS.liberationDribble, IDS.drums];

export const AI = {
  [IDS.gearSwitch]: {
    cat: 'buff', risk: 0.02,
    why: 'switch to the gear the possession needs (offense with the ball on his side, defense without)',
    want(v) { return gearPlan(v)?.w || 0; },
    reason(v) { return gearPlan(v)?.why || ''; },
    intent() { return {}; },
  },
  [IDS.gumBlock]: {
    cat: 'block', risk: 0.25,
    why: 'defensive gear: an enemy shot (or its rebound) in reach - stretch the arm for it',
    want(v) { return blockPlan(v)?.w || 0; },
    reason(v) { return blockPlan(v)?.why || ''; },
    intent() { return {}; },
  },
  [IDS.gumSlap]: {
    cat: 'steal', risk: 0.3,
    why: 'defensive gear: a holder in reach who is not dribbling (a dribble dodges it)',
    want(v) { return slapPlan(v)?.w || 0; },
    reason(v) { return slapPlan(v)?.why || ''; },
    intent(v) { return v.holder ? { dir: toward(v.p, v.holder) } : {}; },
  },
  [IDS.observe]: {
    cat: 'protect', risk: 0.05,
    why: 'offensive gear, with the ball and a defender on him: 4 s of auto dribble',
    want(v) { return observePlan(v)?.w || 0; },
    reason(v) { return observePlan(v)?.why || ''; },
    intent() { return {}; },
  },
  [IDS.undeterminedShot]: {
    cat: 'shot', risk: 0.2,
    why: 'offensive gear, on his half, from deep and with nobody in his face (it is blockable early)',
    want(v) { return shotPlan(v)?.w || 0; },
    reason(v) { return shotPlan(v)?.why || ''; },
    intent() { return {}; },
  },
  [IDS.liberationDribble]: {
    cat: 'move', risk: 0.15,
    why: 'awakened, with the ball and defenders around: the four rings - his difficulty sets his odds per ring',
    want(v) { const p = v.p; return p.ball && (v.opps || []).some((q) => D2(p.pos, q.pos) < 16) ? 0.75 : 0; },
    intent(v) { return { difficulty: v.difficulty || 'normal' }; },
  },
  [IDS.drums]: {
    cat: 'finish', risk: 0.05,
    why: 'awakened, on his half, an enemy holder (or a loose ball) in the arm\'s reach: snatch it and slam it for 3',
    want(v) { const p = v.p, L = v.layer; return !p.ball && L && inHalfRange(v.engine, p, DRUMS.maxD) && drumsTarget(L, p) ? 0.95 : 0; },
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
    why: 'LIBERATION needs the ball: awaken with it while play is live',
    want(v) { const E = v.engine; if (!E.isLive?.() || v.p.down || !v.p.ball) return 0; return 0.6; },
    intent() { return {}; },
  },
  zone: {
    why: 'RUBBER pays with the ball (no ankle breaks, an extra stun on his own breaks)',
    want(v) { return v.p.ball ? 0.6 : 0.25; },
    intent() { return {}; },
  },
};
export const ZONES = { [IDS.zone]: AI.zone };

// what the driver should fear from a Rubberman it has SEEN: on defense a long arm at shots and at a holder standing
// still (keep dribbling, shoot away from him); on offense no steals for 4 s (don't reach in)
export const COUNTER = {
  threats(q, seen = {}) {
    const out = [];
    const ready = (id) => (seen.cdGuess ? (seen.cdGuess[id] ?? 0) <= 0 : true);
    const running = (id) => (seen.running || []).some((r) => r.id === id);
    const g = gearOf(q);
    if (!q.ball && g === 'defense') {
      out.push({ kind: 'block', r: BLOCK.range, live: running(IDS.gumBlock), ready: ready(IDS.gumBlock), src: IDS.gumBlock, counter: 'shoot far from him' });
      out.push({ kind: 'steal', r: SLAP.range, live: running(IDS.gumSlap), ready: ready(IDS.gumSlap), src: IDS.gumSlap, counter: 'keep dribbling' });
    }
    if (q.ball && g === 'offense') out.push({ kind: 'noSteal', live: running(IDS.observe), ready: ready(IDS.observe), src: IDS.observe, counter: 'do not reach in for 4 s' });
    return out;
  },
};
// RUBBERMAN's temperament (adaptation): playful, bold, all-round
export const PERSONALITY = { risk: 0.65, tilt: 0.25, patience: 0.4, aggression: 0.65, teamwork: 0.5, hold: 0.4 };
