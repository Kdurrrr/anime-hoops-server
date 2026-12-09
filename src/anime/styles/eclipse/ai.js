// ECLIPSE AI hints (request 12 §21 "AI"): the driver adds reaction time, difficulty and personality and calls
// layer.activate. Pure: no randomness, no side effects; it reads only what every player can see (positions, the ball).
//   view = { p, layer, engine, game, state, opps, mates, holder, ball, hoop, dist, t, canSee, difficulty }
// Tri-Slash is placed for a reason: to PROTECT (teammates near him on offence get the speed: drawn toward them) or to
// SLOW (defenders crowding him get caught in it: drawn through them) - the first leg's direction says which. Sky
// Katana only with a man in the paint to vault and no second defender at the rim; Blade Dash on a holder in reach;
// awakened, Spirit Shot at the arc (a pass to a teammate in the clear when he is closely guarded), Clone Steal on a
// holder in range.
import { IDS, SKY, TRI, BLADE, SPIRIT, CLONE } from './config.js';
import { genericWantsBall } from '../../ai/generic.js';
import { skyWhy, skyTarget, bladeTarget, holderOf, inBand, nearestOpp } from './index.js';

const hoopOf = (v) => v.hoop || v.engine?.attackHoop(v.p);
const D2 = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
const unit = (x, y) => { const l = Math.hypot(x, y); return l > 1e-9 ? { x: x / l, y: y / l } : { x: 1, y: 0 }; };
const mates = (v) => (v.mates || v.engine?.teammatesOf?.(v.p) || []).filter((q) => q !== v.p && !q.down);
const opps = (v) => (v.opps || v.engine?.opponentsOf?.(v.p) || []).filter((q) => !q.down);

function skyPlan(v) {
  if (!v.p.ball || !v.layer || skyWhy(v.layer, v.p)) return null;
  const q = skyTarget(v.layer, v.p), h = hoopOf(v);
  // a second defender standing under the rim would block the finish: not then
  const helpers = opps(v).filter((o) => o !== q && h && Math.hypot(o.pos.x - h.x, o.pos.y - h.y) < 7).length;
  return helpers ? { w: 0.15, why: 'a second man under the rim would block the vault' } : { w: 0.75, why: `${q.name} is in the paint: vault off him` };
}
// the first leg: toward the open teammates (protect) or through the crowding defenders (slow)
function triIntent(v) {
  const p = v.p, near = opps(v).filter((q) => D2(q.pos, p.pos) < TRI.side * 1.1), close = mates(v).filter((q) => D2(q.pos, p.pos) < TRI.side * 1.3);
  const pick = near.length >= 1 ? near : close;
  if (!pick.length) return {};
  const c = pick.reduce((a, q) => ({ x: a.x + q.pos.x / pick.length, y: a.y + q.pos.y / pick.length }), { x: 0, y: 0 });
  return { dir: unit(c.x - p.pos.x, c.y - p.pos.y) };
}
function triPlanAI(v) {
  if (!v.p.ball || !v.layer) return null;
  const p = v.p, near = opps(v).filter((q) => D2(q.pos, p.pos) < TRI.side * 1.1).length, close = mates(v).filter((q) => D2(q.pos, p.pos) < TRI.side * 1.3).length;
  if (near >= 2) return { w: 0.65, why: `${near} defenders crowd him: the field slows them` };
  if (near === 1 && close) return { w: 0.55, why: 'slow his man and speed the teammate cutting by' };
  if (near === 1) return { w: 0.35, why: 'one man on him: the field slows him' };
  if (close) return { w: 0.25, why: 'a field that speeds up the teammates near him' };
  return null;
}
function bladePlan(v) {
  if (v.p.ball || !v.layer) return null;
  const T = bladeTarget(v.layer, v.p, {});
  if (!T.q?.ball) return null;
  return T.d <= BLADE.dist + BLADE.reach ? { w: 0.6, why: `${T.q.name} has it within ${BLADE.dist} ft: blade at him` } : { w: 0.05, why: 'too far: from far it does not steal' };
}
function spiritPlan(v) {
  if (!v.p.ball || !v.layer || !inBand(v.engine, v.p, SPIRIT.minD, SPIRIT.maxD)) return null;
  const q = nearestOpp(v.layer, v.p, 5);
  return q ? { w: 0.7, why: `${q.name} is on him: the decoys hide which one shoots` } : { w: 0.85, why: 'at the arc: the clone three' };
}
function spiritIntent(v) {
  // a teammate in the clear while a defender is right on him: the pass
  const p = v.p, guard = v.layer ? nearestOpp(v.layer, p, 4) : null;
  if (!guard) return {};
  const free = mates(v).filter((q) => !opps(v).some((o) => D2(o.pos, q.pos) < 6)).sort((a, b) => D2(a.pos, p.pos) - D2(b.pos, p.pos))[0];
  return free ? { pass: true, dir: unit(free.pos.x - p.pos.x, free.pos.y - p.pos.y) } : {};
}
function clonePlan(v) {
  if (v.p.ball || !v.layer) return null;
  const h = holderOf(v.layer, v.p, CLONE.range);
  return h.q ? { w: 0.8, why: `${h.q.name} has it within ${CLONE.range} ft: the clone steal` } : null;
}

const hint = (cat, risk, why, plan, intent = () => ({})) => ({ cat, risk, why, want: (v) => plan(v)?.w || 0, reason: (v) => plan(v)?.why || '', intent });
export const AI = {
  [IDS.skyKatana]: hint('shot', 0.25, 'the vault off a man in the paint (not with help at the rim)', skyPlan),
  [IDS.triSlash]: hint('move', 0.15, 'a field placed to slow his defenders or speed his teammates', triPlanAI, triIntent),
  [IDS.bladeDash]: hint('steal', 0.25, 'a near-instant dash at a holder in reach', bladePlan),
  [IDS.spiritShot]: hint('shot', 0.05, 'awakened, once: the decoy three (or the pass when guarded)', spiritPlan, spiritIntent),
  [IDS.cloneSteal]: hint('steal', 0.05, 'awakened, once: the holder in range', clonePlan),
  $wantsBall: {
    why: 'how much this athlete wants the ball from a teammate (ai/pass.js)',
    want(v) {
      const p = v.p, E = v.engine, H = v.holder;
      if (p.ball || !H || !E.sameTeam(H, p) || v.me?.half === 'defend') return 0;
      return v.me ? genericWantsBall(v) : 0;
    },
    intent: () => ({}),
  },
  awaken: {
    why: 'THE TRUE POWER OF ECLIPSE needs him off the ball (best on defence: Clone Steal is ready at once)',
    want(v) { const E = v.engine; return !E.isLive?.() || v.p.down || v.p.ball ? 0 : v.holder && !E.sameTeam(v.holder, v.p) ? 0.75 : 0.4; },
    intent: () => ({}),
  },
  zone: {
    why: 'SAMURAI: faster dribbling for a drive (one charge fewer)',
    want(v) { return v.p.ball ? 0.65 : 0.15; },
    intent: () => ({}),
  },
};
export const ZONES = { [IDS.zone]: AI.zone };

// what the driver should fear from an Eclipse it has SEEN
export const COUNTER = {
  threats(q, seen = {}) {
    const out = [];
    const ready = (id) => (seen.cdGuess ? (seen.cdGuess[id] ?? 0) <= 0 : true);
    const running = (id) => (seen.running || []).some((r) => r.id === id);
    if (q.ball) {
      out.push({ kind: 'dunk', r: SKY.maxD, live: running(IDS.skyKatana), ready: ready(IDS.skyKatana), src: IDS.skyKatana, counter: 'leave the paint empty, or a second man at the rim blocks the vault' });
      out.push({ kind: 'field', r: TRI.side, live: running(IDS.triSlash), ready: ready(IDS.triSlash), src: IDS.triSlash, counter: 'step out of the triangle: its effects end at the edge' });
    } else {
      out.push({ kind: 'steal', r: BLADE.dist + BLADE.reach, live: running(IDS.bladeDash), ready: ready(IDS.bladeDash), src: IDS.bladeDash, counter: 'a protected dribble ankle-breaks the dash' });
    }
    return out;
  },
};
// ECLIPSE's temperament (adaptation): disciplined, patient, punishes mistakes
export const PERSONALITY = { risk: 0.4, tilt: 0.05, patience: 0.75, aggression: 0.55, teamwork: 0.6, hold: 0.5 };
export const PLAY_ONLY = [IDS.skyKatana, IDS.bladeDash, IDS.spiritShot, IDS.cloneSteal];
