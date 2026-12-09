// CYBER AI hints (request 12 §10 "AI"). The driver adds reaction time, difficulty and personality and calls
// layer.activate. Pure: no randomness, no side effects.
//   view = { p, layer, engine, game, state, opps, mates, holder, ball, hoop, dist, t, canSee, difficulty }
// Cyber acquires implants when nobody needs him (off the ball, nobody close), manages the Psycho meter (no cheap move
// takes him into the crash unless it is worth it; the Zone is wanted more as the meter climbs), never wastes Mine on a
// protected dribble, uses Try Me when a defender is close enough to want the ball, launches the Projectile from deep
// with nobody in his face, dashes for open court, reads Hyperthought's variant (the dunk when the ball is held near his
// rim, the freeze to get open otherwise) and saves The Moon for a long stretch with opponents around.
import { IDS, PSY, PROJ, TRY, MINE, DASH, HYPER } from './config.js';
import { genericWantsBall } from '../../ai/generic.js';
import { D2, frontOpp, unit } from './court.js';
import { mineTarget, hyperVariant, missing, armsOf, legsOf, inMoon, recOf, cyberAwake, projRange } from './index.js';
import { PROT_KIND } from '../../play/contracts.js';

const hoopOf = (v) => v.hoop || v.engine?.attackHoop(v.p);
const toHoop = (v) => { const h = hoopOf(v); return h ? unit(h.x - v.p.pos.x, h.y - v.p.pos.y) : { x: 1, y: 0 }; };
const nearest = (v) => Math.min(...(v.opps || []).map((o) => D2(o.pos, v.p.pos)), Infinity);
const psycho = (v) => recOf(v.p)?.psycho ?? 0;
// a cheap move that would take him to 100 (the crash after the burst) is only worth it for a big reason
const meterK = (v, w) => (recOf(v.p)?.state === 'normal' && psycho(v) + PSY.gain >= PSY.max && w < 0.8 ? w * 0.25 : w);
// is a holder protected by a dribble right now (an evasive dribble or dribble frames)?
function dribbling(v, q) {
  if (!q) return false;
  if (q.move?.dribble) return true;
  const t = v.layer?.now?.() ?? 0;
  return (q.play?.prot || []).some((w) => w.kind === PROT_KIND.DRIBBLE && t >= w.t0 - 1e-12 && t < w.t1 - 1e-12);
}

function implantPlan(v) {
  const p = v.p;
  if (p.ball || inMoon(p) || !missing(p).length) return null;
  const n = nearest(v);
  if (n < 10) return null;                                   // braced and still: never in a defender's reach
  return { w: armsOf(p) + legsOf(p) === 0 ? 0.7 : 0.45, why: `nobody within ${n.toFixed(0)} ft: take the next implant` };
}
function projPlan(v) {
  const p = v.p, E = v.engine;
  if (!p.ball || (!armsOf(p) && !inMoon(p))) return null;
  const d = projRange(E, p);
  if (d > PROJ.maxD || d < PROJ.minD + 4) return null;
  const f = frontOpp(v.layer, p, toHoop(v), 7, 0.8);
  if (f) return null;                                        // a man in his face blocks it: no
  return { w: d > 28 ? 0.65 : 0.4, why: `${d.toFixed(0)} ft out with nobody in his face: launch it` };
}
function dashPlan(v) {
  const p = v.p, E = v.engine, H = v.holder;
  if (p.ball || (!legsOf(p) && !inMoon(p))) return null;
  // the court is long: get back on defense, or run ahead of the ball on a break
  if (H && E.sameTeam(H, p) && D2(p.pos, H.pos) > 24) return { w: 0.5, why: 'the ball is far ahead: dash up the court' };
  if (H && !E.sameTeam(H, p) && D2(p.pos, H.pos) > MINE.range + 4) return { w: 0.55, why: 'the enemy ball is far off: dash back into range' };
  return null;
}
function tryPlan(v) {
  const p = v.p;
  if (!p.ball) return null;
  const n = nearest(v);
  if (n > TRY.watch - 1) return null;
  return { w: n < 5 ? 0.7 : 0.45, why: `a defender ${n.toFixed(0)} ft off wants the ball: dare him` };
}
function minePlan(v) {
  const p = v.p, L = v.layer;
  if (p.ball || !L) return null;
  const t = mineTarget(L, p);
  if (t.why) return null;
  if (dribbling(v, t.q)) return null;                         // a protected dribble beats it: don't waste it
  return { w: t.d > 12 ? 0.8 : 0.6, why: `${t.q.name} holds the ball ${t.d.toFixed(0)} ft away: dash in and take it` };
}

export const PLAY_ONLY = [IDS.projectile, IDS.tryMe, IDS.mine, IDS.theMoon, IDS.hyperthought];

export const AI = {
  [IDS.implant]: {
    cat: 'buff', risk: 0.25,
    why: 'off the ball with nobody close: the next implant (quicker shots, faster legs)',
    want(v) { const w = implantPlan(v)?.w || 0; return meterK(v, w); },
    reason(v) { return implantPlan(v)?.why || ''; },
    intent() { return {}; },
  },
  [IDS.projectile]: {
    cat: 'shot', risk: 0.2,
    why: 'with the ball and an arm implant, deep and unguarded: launch it from up to half court',
    want(v) { return meterK(v, projPlan(v)?.w || 0); },
    reason(v) { return projPlan(v)?.why || ''; },
    intent() { return {}; },
  },
  [IDS.dashThrough]: {
    cat: 'move', risk: 0.1,
    why: 'off the ball with a leg implant: cover half the court when the play is far away',
    want(v) { return meterK(v, dashPlan(v)?.w || 0); },
    reason(v) { return dashPlan(v)?.why || ''; },
    intent(v) { const H = v.holder, p = v.p; return H ? { dir: unit(H.pos.x - p.pos.x, H.pos.y - p.pos.y) } : { dir: toHoop(v) }; },
  },
  [IDS.tryMe]: {
    cat: 'protect', risk: 0.2,
    why: 'with the ball and a defender close enough to reach: dare him to steal',
    want(v) { return meterK(v, tryPlan(v)?.w || 0); },
    reason(v) { return tryPlan(v)?.why || ''; },
    intent() { return {}; },
  },
  [IDS.mine]: {
    cat: 'steal', risk: 0.25,
    why: 'off the ball: an enemy holder within 30 ft who is not dribbling',
    want(v) { return meterK(v, minePlan(v)?.w || 0); },
    reason(v) { return minePlan(v)?.why || ''; },
    intent() { return {}; },
  },
  [IDS.theMoon]: {
    cat: 'buff', risk: 0.1,
    why: 'awakened, once: 40 s of every implant and speed - when the game is close and live',
    want(v) {
      const p = v.p, E = v.engine;
      if (!cyberAwake(p) || inMoon(p) || !E.isLive?.()) return 0;
      const near = (v.opps || []).filter((q) => D2(q.pos, p.pos) < 30).length;
      return near ? 0.6 : 0.2;
    },
    intent() { return {}; },
  },
  [IDS.hyperthought]: {
    cat: 'buff', risk: 0.1,
    why: 'awakened: the dunk variant when the ball is held near his rim; else the freeze to get open (no shot, no steal)',
    want(v) {
      const p = v.p, E = v.engine;
      if (!cyberAwake(p) || !E.isLive?.() || !v.layer) return 0;
      const h = hyperVariant(v.layer, p);
      if (h.kind === 'dunk' && (h.q === p || E.sameTeam(h.q, p))) return 0.9;
      if (p.ball) return nearest(v) < 8 ? 0.5 : 0;               // free himself from pressure (then pass)
      return 0;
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
    why: 'THE BIG LEAGUES needs him without the ball for 2 s: off the ball, with the meter high (it resets it)',
    want(v) {
      const E = v.engine, p = v.p;
      if (!E.isLive?.() || p.down || p.ball) return 0;
      return psycho(v) >= 60 ? 0.85 : 0.5;
    },
    intent() { return {}; },
  },
  zone: {
    why: 'SHOCK: drains the Psycho meter (the higher it is, the more he wants it), steadier shots',
    want(v) { return psycho(v) >= 60 ? 0.75 : v.p.ball ? 0.45 : 0.3; },
    intent() { return {}; },
  },
};
export const ZONES = { [IDS.zone]: AI.zone };

// what the driver should fear from a Cyber it has SEEN: holding the ball still near him (Mine), reaching in at him
// while he dares you (Try Me), and the deep launch
export const COUNTER = {
  threats(q, seen = {}) {
    const out = [];
    const ready = (id) => (seen.cdGuess ? (seen.cdGuess[id] ?? 0) <= 0 : true);
    const running = (id) => (seen.running || []).some((r) => r.id === id);
    if (!q.ball) out.push({ kind: 'steal', r: MINE.range, live: running(IDS.mine), ready: ready(IDS.mine), src: IDS.mine, counter: 'dribble when he dashes in' });
    if (q.ball) {
      out.push({ kind: 'trap', r: TRY.watch, live: running(IDS.tryMe), ready: ready(IDS.tryMe), src: IDS.tryMe, counter: 'do not reach in while he dares you' });
      out.push({ kind: 'shot', r: PROJ.maxD, live: running(IDS.projectile), ready: ready(IDS.projectile), src: IDS.projectile, counter: 'get in his face early: it is blockable' });
    }
    void DASH; void HYPER;
    return out;
  },
};
// CYBER's temperament (adaptation): bold, fast, a little reckless with the meter
export const PERSONALITY = { risk: 0.7, tilt: 0.35, patience: 0.4, aggression: 0.75, teamwork: 0.45, hold: 0.4 };
