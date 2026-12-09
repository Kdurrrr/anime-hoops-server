// VAMPIRE AI hints (request 12 §14 "AI"). The driver adds reaction time, difficulty and personality and calls
// layer.activate. Pure: no randomness, no side effects.
//   view = { p, layer, engine, game, state, opps, mates, holder, ball, hoop, dist, t, canSee, difficulty }
// Vampire skips behind a defender who stands between him and the hoop (Time Skip Dribble) and keeps the anchor: he goes
// back only when the old spot is the better one (open while he is now crowded). Freeze waits for a defender closing
// in on him with the ball. Time Skip Dash goes at an enemy holder who is NOT dribbling (a protected dribble beats it).
// Awakened, Time Stop is saved for a real opening (an enemy holder near him, or a crowd between him and the hoop
// while he has the ball), and Steam Roller falls on an enemy holder he faces.
import { IDS, TSD, DASH, FREEZE, ROLLER, STOP } from './config.js';
import { genericWantsBall } from '../../ai/generic.js';
import { unit, D2 } from './court.js';
import { skipTarget, rollerTarget, protectedDribble, backWhy, vampRec } from './index.js';

const hoopOf = (v) => v.hoop || v.engine?.attackHoop(v.p);
const toHoop = (v) => { const h = hoopOf(v); return h ? unit(h.x - v.p.pos.x, h.y - v.p.pos.y) : { x: 1, y: 0 }; };
const enemyBall = (v) => !!v.holder && !v.engine.sameTeam(v.holder, v.p);
const nearest = (v, pt) => Math.min(Infinity, ...(v.opps || []).filter((o) => !o.down).map((o) => D2(o.pos, pt)));

function skipPlan(v) {
  const p = v.p, L = v.layer;
  if (!p.ball || !L) return null;
  const t = skipTarget(L, p, toHoop(v));
  if (!t) return null;
  return { w: t.d < 9 ? 0.8 : 0.5, why: `${t.q.name} stands between him and the hoop ${t.d.toFixed(0)} ft out: skip behind him` };
}
function backPlan(v) {
  const p = v.p, L = v.layer, a = vampRec(p).anchor;
  if (!L || !a || backWhy(L, p)) return null;
  // worth it only when the old spot is clearly more open than this one (the anchor is kept otherwise)
  const here = nearest(v, p.pos), there = nearest(v, a);
  if (there < here + 6) return null;
  return { w: 0.6, why: `crowded here (${here.toFixed(0)} ft), the skip's origin is open (${there.toFixed(0)} ft): go back` };
}
function dashPlan(v) {
  const p = v.p, L = v.layer;
  if (p.ball || !L || !enemyBall(v)) return null;
  const H = v.holder, d = D2(H.pos, p.pos);
  if (d > DASH.dist + DASH.radius - 1 || d < 3) return null;
  if (protectedDribble(L, H)) return null;              // a protected dribble beats it: don't waste it
  return { w: 0.75, why: `${H.name} holds the ball ${d.toFixed(0)} ft away, not dribbling: skip in and freeze him` };
}
function freezePlan(v) {
  const p = v.p;
  if (!p.ball) return null;
  const close = (v.opps || []).filter((o) => !o.down && D2(o.pos, p.pos) < FREEZE.reach + 4).sort((a, b) => D2(a.pos, p.pos) - D2(b.pos, p.pos))[0];
  if (!close) return null;
  const vx = (close.vel?.x || 0) * (p.pos.x - close.pos.x) + (close.vel?.y || 0) * (p.pos.y - close.pos.y);
  return vx > 0 || D2(close.pos, p.pos) < FREEZE.reach ? { w: 0.65, why: `${close.name} is closing in: freeze him when he arrives` } : null;
}
function rollerPlan(v) {
  const p = v.p, L = v.layer;
  if (p.ball || !L) return null;
  const t = rollerTarget(L, p, v.holder && enemyBall(v) ? unit(v.holder.pos.x - p.pos.x, v.holder.pos.y - p.pos.y) : toHoop(v));
  if (!t) return null;
  return t.q.ball ? { w: 0.85, why: `${t.q.name} has the ball ${t.d.toFixed(0)} ft away: drop the roller on him` } : { w: 0.3, why: `${t.q.name} in front: drop the roller` };
}
function stopPlan(v) {
  const p = v.p, E = v.engine;
  if (!E.isLive?.()) return null;
  if (p.ball) {
    const between = (v.opps || []).filter((o) => !o.down && D2(o.pos, p.pos) < 18).length;
    return between ? { w: 0.8, why: `${between} opponents round him with the ball: stop time and dribble through them` } : null;
  }
  return enemyBall(v) && D2(v.holder.pos, p.pos) < 16 ? { w: 0.75, why: `${v.holder.name} has the ball close by: stop time and take it` } : null;
}

export const PLAY_ONLY = [IDS.timeStop];

export const AI = {
  [IDS.timeSkipDribble]: { cat: 'move', risk: 0.15, why: 'with the ball and a defender in front: skip behind him (Go Back stays ready)', want: (v) => skipPlan(v)?.w || 0, reason: (v) => skipPlan(v)?.why || '', intent: (v) => ({ dir: toHoop(v) }) },
  [IDS.goBack]: { cat: 'move', risk: 0.05, why: 'only when the skip\'s origin is the more open spot', want: (v) => backPlan(v)?.w || 0, reason: (v) => backPlan(v)?.why || '', intent: () => ({}) },
  [IDS.timeSkipDash]: { cat: 'steal', risk: 0.2, why: 'off the ball: skip at an enemy holder who is not dribbling and freeze him', want: (v) => dashPlan(v)?.w || 0, reason: (v) => dashPlan(v)?.why || '', intent: (v) => (v.holder ? { dir: unit(v.holder.pos.x - v.p.pos.x, v.holder.pos.y - v.p.pos.y) } : {}) },
  [IDS.freeze]: { cat: 'counter', risk: 0.15, why: 'with the ball and a defender closing in: the stance catches him', want: (v) => freezePlan(v)?.w || 0, reason: (v) => freezePlan(v)?.why || '', intent: () => ({}) },
  [IDS.steamRoller]: { cat: 'stun', risk: 0.15, why: 'awakened, off the ball: the roller on an enemy holder he faces', want: (v) => rollerPlan(v)?.w || 0, reason: (v) => rollerPlan(v)?.why || '', intent: (v) => (v.holder ? { dir: unit(v.holder.pos.x - v.p.pos.x, v.holder.pos.y - v.p.pos.y) } : {}) },
  [IDS.timeStop]: { cat: 'buff', risk: 0.05, why: 'awakened: stop time only for a real opening (a crowd round him with the ball, or the ball close to take)', want: (v) => stopPlan(v)?.w || 0, reason: (v) => stopPlan(v)?.why || '', intent: () => ({}) },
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
    why: 'IT WAS ME, BALLER! needs him WITHOUT the ball: awaken when an enemy holder is near (Steam Roller and Time Stop are ready at once)',
    want(v) {
      const E = v.engine, p = v.p;
      if (!E.isLive?.() || p.down || p.ball) return 0;
      return enemyBall(v) && D2(v.holder.pos, p.pos) < ROLLER.range ? 0.8 : 0.35;
    },
    intent: () => ({}),
  },
  zone: {
    why: 'VAMPIRIC pays when he steals and when his time moves are coming back (shorter cooldowns)',
    want(v) { return v.p.ball ? 0.35 : 0.5; },
    intent: () => ({}),
  },
};
export const ZONES = { [IDS.zone]: AI.zone };

// what the driver should fear from a Vampire it has SEEN: standing close to him with the ball out (Freeze), holding the
// ball still near him off the ball (Time Skip Dash: keep dribbling), standing in front of him (Time Skip Dribble)
export const COUNTER = {
  threats(q, seen = {}) {
    const out = [];
    const ready = (id) => (seen.cdGuess ? (seen.cdGuess[id] ?? 0) <= 0 : true);
    const running = (id) => (seen.running || []).some((r) => r.id === id);
    if (q.ball) {
      out.push({ kind: 'freeze', r: FREEZE.reach, live: running(IDS.freeze), ready: ready(IDS.freeze), src: IDS.freeze, counter: 'stay out of his reach while he is in the stance' });
      out.push({ kind: 'skip', r: TSD.range, live: running(IDS.timeSkipDribble), ready: ready(IDS.timeSkipDribble), src: IDS.timeSkipDribble, counter: 'turn with him: he lands behind you' });
    } else {
      out.push({ kind: 'freeze', r: DASH.dist + DASH.radius, live: running(IDS.timeSkipDash), ready: ready(IDS.timeSkipDash), src: IDS.timeSkipDash, counter: 'keep dribbling: a protected dribble is spared' });
      out.push({ kind: 'stun', r: ROLLER.range, live: running(IDS.steamRoller), ready: ready(IDS.steamRoller), src: IDS.steamRoller, counter: 'step out of the shadow before it lands' });
    }
    out.push({ kind: 'freeze', r: Infinity, live: running(IDS.timeStop), ready: ready(IDS.timeStop), src: IDS.timeStop, counter: 'spread out: a stopped player near his dribble falls afterwards', range: STOP.ankleR });
    return out;
  },
};
// VAMPIRE's temperament (adaptation): theatrical, patient, oppressive
export const PERSONALITY = { risk: 0.55, tilt: 0.3, patience: 0.7, aggression: 0.65, teamwork: 0.4, hold: 0.5 };
