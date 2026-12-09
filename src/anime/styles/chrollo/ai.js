// CHROLLO AI hints (request 11 §19, §30). The driver adds reaction time, difficulty and personality and calls
// layer.activate. Pure: no randomness, no side effects. With the ball: Creator's Dribble when a man is close (the
// first use stuns everyone near; the second needs a man near), the Cloak to get going in space, then the Delayed
// Floater in range or a Snatchback to stretch the next dribble; off the ball: Creator's Cut toward the rim, the Cut
// Back when the cut left him worse off, Creator Intercept on a pass an enemy just threw near him. Awakened: Time
// Erasure when opponents are near enough to mark, Time Skip once someone is marked, Creator Counter with the ball
// before a drive, Creator's Secret as soon as it opens (the Style chosen by the stick: none here - the move's own
// seeded pick).
//   view = { p, layer, engine, game, state, opps, mates, holder, ball, hoop, dist, t }
import { DRIB, CUT, FLOAT, ICPT, ERASE } from './config.js';
import { genericWantsBall } from '../../ai/generic.js';
import { D2, rimDist, toRim, fwdOf, angleBetween } from './court.js';

const oppsOf = (v) => (v.opps || v.engine?.opponentsOf(v.p) || []).filter((q) => (v.engine?.inPlay?.(q) ?? true) && !q.down);
const live = (v) => (v.engine?.isLive ? v.engine.isLive() : true) && !v.p.down;
const playOf = (v) => { const pl = v.layer?.play; return pl && !pl.disposed ? pl : null; };
const cleared = (v) => playOf(v)?.match?.canFinish?.(v.p)?.ok !== false;
const look = (p) => fwdOf(p.bodyFacing ?? p.facing ?? 0);
const nearest = (v, pt) => oppsOf(v).reduce((m, q) => Math.min(m, D2(q.pos, pt)), Infinity);
const within = (v, r) => oppsOf(v).filter((q) => D2(q.pos, v.p.pos) <= r).length;

export const PLAY_ONLY = ['chrollo.creatorsDribble', 'chrollo.creatorsCut', 'chrollo.cutBack', 'chrollo.creatorCloak', 'chrollo.snatchback', 'chrollo.delayedFloater', 'chrollo.creatorIntercept', 'chrollo.timeErasure', 'chrollo.timeSkip', 'chrollo.creatorCounter', 'chrollo.creatorsSecret'];

export const AI = {
  'chrollo.creatorsDribble': {
    cat: 'move', risk: 0.1,
    why: 'a defender close: the two-step dribble stuns him and the cut leaves him behind',
    want(v) { const p = v.p; if (!p.ball || !live(v) || !playOf(v)) return 0; const n = within(v, DRIB.oneR); return n >= 2 ? 0.8 : n === 1 ? 0.6 : 0; },
    intent() { return {}; },
  },
  'chrollo.creatorsCut': {
    cat: 'move', risk: 0.05,
    why: 'off the ball and facing the rim: a short burst to get open (an ordinary steal still possible on the way)',
    want(v) { const p = v.p; if (p.ball || !live(v) || !playOf(v)) return 0; return angleBetween(look(p), toRim(p, v.engine)) < 0.7 && rimDist(p, v.engine) > 12 ? 0.35 : 0; },
    intent() { return {}; },
  },
  'chrollo.cutBack': {
    cat: 'move', risk: 0.05,
    why: 'the cut ran into traffic: take it back to the open spot it started from',
    want(v) { const C = v.p.anime?.chrolloCut; if (!C || !live(v)) return 0; return nearest(v, v.p.pos) < 3 && nearest(v, C.from) > 6 ? 0.6 : 0; },
    intent() { return {}; },
  },
  'chrollo.creatorCloak': {
    cat: 'move', risk: 0.15,
    why: 'with the ball and room to run: the orb is faster, and it opens the floater and the snatchback',
    want(v) { const p = v.p; if (!p.ball || !live(v) || !playOf(v)) return 0; const d = rimDist(p, v.engine); return d < FLOAT.maxD + 8 && nearest(v, p.pos) > 4 ? 0.4 : 0; },
    intent() { return {}; },
  },
  'chrollo.snatchback': {
    cat: 'move', risk: 0.1,
    why: 'a defender in his lap in the orb: step back and stretch the next dribble past him',
    want(v) { const p = v.p; if (!p.ball || !live(v)) return 0; return nearest(v, p.pos) < 4 ? 0.5 : 0; },
    intent() { return {}; },
  },
  'chrollo.delayedFloater': {
    cat: 'shot', risk: 0.2,
    why: 'in range out of the orb: the delayed floater (a three from outside the arc)',
    want(v) { const p = v.p; if (!p.ball || !live(v) || !cleared(v)) return 0; const d = rimDist(p, v.engine); if (d > FLOAT.maxD) return 0; return nearest(v, p.pos) > 3 ? 0.6 : 0.25; },
    intent() { return {}; },
  },
  'chrollo.creatorIntercept': {
    cat: 'intercept', risk: 0.1,
    why: 'an enemy pass just left the hand near him: take it out of the air',
    want(v) {
      const p = v.p, pl = playOf(v); if (p.ball || !live(v) || !pl) return 0;
      const F = pl.ball.flight?.(); if (!F || F.done || !F.by || v.engine.sameTeam(F.by, p) || F.shot) return 0;
      return Math.hypot(F.ball.x - p.pos.x, F.ball.y - p.pos.y) <= ICPT.r * 0.8 ? 0.9 : 0;
    },
    intent() { return {}; },
  },
  'chrollo.timeErasure': {
    cat: 'move', risk: 0.05,
    why: 'awakened, opponents near enough to run past: erase time and mark them',
    want(v) { if (!live(v) || !playOf(v)) return 0; return within(v, 18) >= 1 ? 0.7 : 0.2; },
    intent() { return {}; },
  },
  'chrollo.timeSkip': {
    cat: 'move', risk: 0.05,
    why: 'someone is marked: skip time and stun them',
    want(v) { const R = v.p.anime?.chrolloErase; if (!R) return 0; return R.marks.length >= Math.min(2, oppsOf(v).length) || R.until - (v.t ?? 0) < 1 ? 0.9 : R.marks.length ? 0.3 : 0; },
    intent() { return {}; },
  },
  'chrollo.creatorCounter': {
    cat: 'protect', risk: 0.05,
    why: 'awakened with the ball: the counter covers the next steal and block on him',
    want(v) { return v.p.ball && live(v) ? 0.6 : 0; },
    intent() { return {}; },
  },
  'chrollo.creatorsSecret': {
    cat: 'buff', risk: 0.05,
    why: "the other two awakened moves are spent: take another Style's kit",
    want(v) { return live(v) ? 0.8 : 0; },
    intent() { return {}; },
  },
  $wantsBall: {
    why: 'a creator: he wants it on the wing to drive or float',
    want(v) { const p = v.p, H = v.holder; if (p.ball || !H || !v.engine.sameTeam(H, p) || v.me?.half === 'defend') return 0; return v.me ? genericWantsBall(v) : 0; },
    intent: () => ({}),
  },
  awaken: {
    why: 'CREATOR needs empty hands: awaken off the ball, on defense or before a cut',
    want(v) { const p = v.p; if (!live(v) || p.ball) return 0; return within(v, 20) >= 1 ? 0.7 : 0.3; },
    intent() { return {}; },
  },
  zone: {
    why: 'CRIMSON: faster with the ball, quicker steals, time-skip jumpers',
    want(v) { return v.p.ball ? 0.5 : 0.3; },
    intent() { return {}; },
  },
};
export const ZONES = { 'chrollo.crimson': AI.zone };

// what the driver should fear from a Chrollo it can see (the counters):
//   Creator's Dribble  don't crowd him with two men: the first use stuns everyone near
//   Delayed Floater    the beat is the time to jump: it is blockable
//   Creator Intercept  don't throw a slow pass near him
//   Time Erasure       stay away from his path while time is erased (the marks)
export const COUNTER = {
  threats(q, seen = {}) {
    const out = [];
    const ready = (id) => (seen.cdGuess ? (seen.cdGuess[id] ?? 0) <= 0 : true);
    if (q.ball) {
      out.push({ kind: 'control', ready: ready('chrollo.creatorsDribble'), range: DRIB.stunR });
      out.push({ kind: 'shot', ready: true, range: FLOAT.maxD, jumpOnly: false });
    } else {
      out.push({ kind: 'intercept', ready: ready('chrollo.creatorIntercept'), range: ICPT.r });
      if (seen.awaken) out.push({ kind: 'control', range: ERASE.markR + 10 });
    }
    return out;
  },
  closeOut: 8,
  avoidLine: CUT.dur * 14,
};
// CHROLLO's temperament (adaptation): cold, patient, controlling
export const PERSONALITY = { risk: 0.5, tilt: 0.02, patience: 0.9, aggression: 0.55, teamwork: 0.5, hold: 0.55 };
