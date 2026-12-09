// LUKA AI hints (request 12 §23 "AI"): basketball intelligence. The driver adds reaction time, difficulty and
// personality and calls layer.activate. Pure: no randomness, no side effects.
//   view = { p, layer, engine, game, state, opps, mates, holder, ball, hoop, dist, t, canSee, difficulty }
// Isolation only with a defender in front close enough to bait; then Stepback when the separation makes a real shot
// (outside the paint, never a heat check from 30 ft) and Magic Drive when the lane is open; Floater when the drive left
// him in floater range with help near the rim, Sneak Pass when a teammate is closer to the rim than he is and help has
// collapsed on him; Illusion when an opponent is chasing him (the rewind undoes the chase) or the defence has rotated;
// its pass to the best-placed teammate. Awakened: Trick to beat a man in front (on ball) or to reach a holder (off
// ball); the stepback variants as shots with room; Vision whenever its conditions hold.
import { IDS, ISO, DRIVE, FLOAT, VISION, TRICK } from './config.js';
import { genericWantsBall } from '../../ai/generic.js';
import { unit, D2 } from './court.js';
import { defenderOf, lukaMate, visionTarget, inIllusion } from './index.js';
import { P } from '../../parity/index.js';

const hoopOf = (v) => v.hoop || v.engine?.attackHoop(v.p);
const toHoop = (v) => { const h = hoopOf(v); return h ? unit(h.x - v.p.pos.x, h.y - v.p.pos.y) : { x: 1, y: 0 }; };
const hoopDist = (v, q = v.p) => { const h = hoopOf(v); return h ? Math.hypot(h.x - q.pos.x, h.y - q.pos.y) : Infinity; };
const enemyBall = (v) => !!v.holder && !v.engine.sameTeam(v.holder, v.p);
const near = (v, r, at = v.p) => (v.opps || []).filter((o) => !o.down && D2(o.pos, at.pos) < r);
const three = () => P('shoot.range.three');

function isoPlan(v) {
  const p = v.p, L = v.layer;
  if (!p.ball || !L) return null;
  const d = defenderOf(L, p, toHoop(v));
  if (!d) return null;
  const D = hoopDist(v);
  return D < three() + 10 ? { w: 0.7, why: `${d.q.name} is on him ${d.d.toFixed(0)} ft away: isolate, bait the reach and drop him` } : null;
}
function stepPlan(v) {
  const p = v.p;
  if (!p.ball) return null;
  // the stepback adds ~7 ft: only worth it when the landing spot is still a makeable shot
  const after = hoopDist(v) + 7;
  if (after > three() + 4 || hoopDist(v) < 9) return null;
  return near(v, 4).length ? null : { w: 0.75, why: 'the defender is down or late: step back into a clean look' };
}
function drivePlan(v) {
  const p = v.p;
  if (!p.ball) return null;
  const F = toHoop(v), lane = near(v, DRIVE.dist).filter((o) => { const d = { x: o.pos.x - p.pos.x, y: o.pos.y - p.pos.y }; return d.x * F.x + d.y * F.y > 2; });
  return lane.length <= 1 ? { w: 0.8, why: lane.length ? 'one man in the lane: change pace and attack him' : 'the lane is open: attack the rim' } : null;
}
function floatPlan(v) {
  const p = v.p;
  if (!p.ball || hoopDist(v) > FLOAT.maxD) return null;
  const rimHelp = v.hoop ? (v.opps || []).some((o) => !o.down && Math.hypot(o.pos.x - v.hoop.x, o.pos.y - v.hoop.y) < 8) : false;
  return { w: rimHelp ? 0.85 : 0.6, why: rimHelp ? 'help is waiting at the rim: float it over him' : 'in floater range: the soft one' };
}
function sneakPlan(v) {
  const p = v.p, L = v.layer;
  if (!p.ball || !L) return null;
  const q = lukaMate(L, p, { dir: toHoop(v) });
  if (!q) return null;
  const collapsed = near(v, 8).length >= 1, better = hoopDist(v, q) < hoopDist(v) - 3;
  return better && collapsed ? { w: 0.8, why: `the help collapsed on him and ${q.name} is open: sell the floater, find him` } : null;
}
function illusionPlan(v) {
  const p = v.p;
  if (!v.layer || inIllusion(p)) return null;
  const chasers = near(v, 10).length;
  if (p.ball && chasers >= 1 && (v.mates || []).some((m) => m !== p && !m.down)) return { w: 0.55, why: 'pressured with a teammate on the floor: slow them, find the pass, and they go back to where they were' };
  if (!p.ball && enemyBall(v) && D2(p.pos, v.holder.pos) < 14) return { w: 0.4, why: 'the holder is near: slow him (the rewind costs him his drive)' };
  return null;
}
function passPlan(v) {
  const p = v.p, L = v.layer;
  if (!p.ball || !L) return null;
  const q = lukaMate(L, p, { dir: toHoop(v) }, { range: 200 });
  return q ? { w: 0.9, why: `${q.name} is the best-placed teammate: the protected pass` } : null;
}
function trickPlan(v) {
  const p = v.p, L = v.layer;
  if (!L) return null;
  if (p.ball) return defenderOf(L, p, toHoop(v), 6) ? { w: 0.7, why: 'a man right in front: the left-right trick drops him' } : null;
  if (enemyBall(v) && D2(p.pos, v.holder.pos) < TRICK.stealR) return { w: 0.75, why: `${v.holder.name} is in reach: trick into the steal` };
  return null;
}
function variantPlan(v) {
  const p = v.p;
  if (!p.ball) return null;
  const D = hoopDist(v);
  return D < three() + 1 && D > 10 && !near(v, 3).length ? { w: 0.65, why: 'room to step back into a clean shot' } : null;
}
function visionPlan(v) {
  const L = v.layer;
  if (!L || v.p.ball || !enemyBall(v)) return null;
  const t = visionTarget(L, v.p);
  return t.q ? { w: 0.9, why: `${t.q.name} brought it to our half: read it, take it, alley-oop` } : null;
}

export const PLAY_ONLY = [IDS.sneakPass, IDS.illusion, IDS.fullPass, IDS.bouncePass, IDS.vision];

const hint = (cat, risk, why, plan, intent = () => ({})) => ({ cat, risk, why, want: (v) => plan(v)?.w || 0, reason: (v) => plan(v)?.why || '', intent });
export const AI = {
  [IDS.isolation]: hint('move', 0.2, 'with the ball and a defender in front: bait him, drop him, open the stepback and the drive', isoPlan, (v) => ({ dir: toHoop(v) })),
  [IDS.stepback]: hint('shot', 0.25, 'after Isolation: separation into a makeable shot', stepPlan),
  [IDS.magicDrive]: hint('move', 0.2, 'after Isolation: attack the lane with a change of pace', drivePlan, (v) => ({ dir: toHoop(v) })),
  [IDS.floater]: hint('shot', 0.2, 'after the drive: the floater over the help', floatPlan),
  [IDS.sneakPass]: hint('pass', 0.05, 'after the drive: sell the floater, pass to the open teammate', sneakPlan, (v) => ({ dir: toHoop(v) })),
  [IDS.illusion]: hint('move', 0.3, 'slow the floor when pressured with a teammate to find, or slow a holder near him', illusionPlan),
  [IDS.fullPass]: hint('pass', 0.05, 'in Illusion, back court: the uninterceptable rocket pass', passPlan, (v) => ({ dir: toHoop(v) })),
  [IDS.bouncePass]: hint('pass', 0.05, 'in Illusion, front court: the protected bounce pass', passPlan, (v) => ({ dir: toHoop(v) })),
  [IDS.trick]: hint('move', 0.1, 'awakened, once: beat the man in front, or reach a holder for the steal', trickPlan, (v) => ({ dir: toHoop(v) })),
  [IDS.angleStepback]: hint('shot', 0.2, 'awakened, once, moving: the angle stepback into a shot', variantPlan),
  [IDS.fakeStepback]: hint('shot', 0.2, 'awakened, once, standing: sell the shot, step back, shoot', variantPlan),
  [IDS.vision]: hint('steal', 0.1, 'awakened, once: an enemy holder on our half', visionPlan),
  $wantsBall: {
    why: 'how much this athlete wants the ball from a teammate (ai/pass.js): a playmaker wants it',
    want(v) {
      const p = v.p, E = v.engine, H = v.holder;
      if (p.ball || !H || !E.sameTeam(H, p) || v.me?.half === 'defend') return 0;
      return v.me ? Math.min(1, genericWantsBall(v) * 1.15) : 0;
    },
    intent: () => ({}),
  },
  awaken: {
    why: 'THE ONE AND ONLY needs the ball: awaken with it, ideally with a defender to beat',
    want(v) {
      const E = v.engine, p = v.p;
      if (!E.isLive?.() || p.down || !p.ball) return 0;
      return near(v, ISO.r).length ? 0.8 : 0.55;
    },
    intent: () => ({}),
  },
  zone: {
    why: 'LUKA MAGIC pays with the ball in his hands: dribbles stun, the range grows',
    want(v) { return v.p.ball ? 0.65 : 0.2; },
    intent: () => ({}),
  },
};
export const ZONES = { [IDS.zone]: AI.zone };

// what the driver should fear from a Luka it has SEEN
export const COUNTER = {
  threats(q, seen = {}) {
    const out = [];
    const ready = (id) => (seen.cdGuess ? (seen.cdGuess[id] ?? 0) <= 0 : true);
    const running = (id) => (seen.running || []).some((r) => r.id === id);
    if (q.ball) {
      out.push({ kind: 'knockdown', r: ISO.r, live: running(IDS.isolation), ready: ready(IDS.isolation), src: IDS.isolation, counter: 'give him space when he isolates: the pullback drops the man on top of him' });
      out.push({ kind: 'shot', r: 10, live: running(IDS.stepback), ready: true, src: IDS.stepback, counter: 'close out after the second hop: the stepback is blockable' });
      out.push({ kind: 'pass', r: Infinity, live: running(IDS.illusion), ready: ready(IDS.illusion), src: IDS.illusion, counter: 'in his Illusion take the ball: it is not protected, and whatever ground you gain is given back' });
    } else {
      out.push({ kind: 'steal', r: VISION.range, live: running(IDS.vision), ready: ready(IDS.vision), src: IDS.vision, counter: 'keep the ball out of his half when he is awake: a protected dribble refuses the read' });
    }
    return out;
  },
};
// LUKA's temperament (adaptation): composed, patient, a playmaker
export const PERSONALITY = { risk: 0.45, tilt: 0.15, patience: 0.75, aggression: 0.5, teamwork: 0.8, hold: 0.6 };
