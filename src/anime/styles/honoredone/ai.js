// HONORED ONE AI hints (request 11 §22, §30: "uses spatial movement and attraction strategically"). The driver adds
// reaction time, difficulty and personality and calls layer.activate. Pure: no randomness, no side effects.
// With the ball: Lapse Dribble when a man is on him (then the Lapse Shot from deep with a clear curve), Reversal
// Dribble to push a close defender off; off the ball: Lapse Pull on the man guarding our handler (or a carrier
// running away), Hollow Dash toward the rim when far from the play; awakened: Maximum Dribble into a crowd, Hollow
// Shot from deep when nobody with an ability block is near, the Infinity Dunk on a close defender.
//   view = { p, layer, engine, game, state, opps, mates, holder, ball, hoop, dist, t }
import { LAPSE, LSHOT, PULL, REV, HDASH, MAXD, HSHOT, IDUNK } from './config.js';
import { genericWantsBall } from '../../ai/generic.js';
import { D2, rimDist, toRim, fwdOf, angleBetween } from './court.js';

const oppsOf = (v) => (v.opps || v.engine?.opponentsOf(v.p) || []).filter((q) => (v.engine?.inPlay?.(q) ?? true) && !q.down);
const live = (v) => (v.engine?.isLive ? v.engine.isLive() : true) && !v.p.down;
const playOf = (v) => { const pl = v.layer?.play; return pl && !pl.disposed ? pl : null; };
const cleared = (v) => playOf(v)?.match?.canFinish?.(v.p)?.ok !== false;
const look = (p) => fwdOf(p.bodyFacing ?? p.facing ?? 0);
const nearest = (v, pt) => oppsOf(v).reduce((m, q) => Math.min(m, D2(q.pos, pt)), Infinity);
const countNear = (v, r) => oppsOf(v).filter((q) => D2(q.pos, v.p.pos) <= r).length;
// an opponent whose Style has an ability block that can stop Hollow Purple (Emperor, Rubberman's Gum Block)
const ABILITY_BLOCKERS = ['emperor', 'rubberman', 'perfection', 'lock'];
const blockerNear = (v, r) => oppsOf(v).some((q) => D2(q.pos, v.p.pos) <= r && ABILITY_BLOCKERS.includes(v.layer?.styleOf?.(q)?.id));

export const PLAY_ONLY = ['honoredone.lapseDribble', 'honoredone.lapseShot', 'honoredone.lapsePull', 'honoredone.reversalDribble', 'honoredone.hollowDash', 'honoredone.maximumDribble', 'honoredone.hollowShot', 'honoredone.infinityDunk'];

export const AI = {
  'honoredone.lapseDribble': {
    cat: 'move', risk: 0.1,
    why: 'a man close on the ball: stun him and stroll past - and the Lapse Shot is ready if the spot is deep enough',
    want(v) {
      const p = v.p; if (!p.ball || !live(v) || !playOf(v)) return 0;
      const n = nearest(v, p.pos);
      return n <= LAPSE.stunR - 2 ? 0.65 : 0;
    },
    intent(v) { const F = toRim(v.p, v.engine); return { aim: Math.atan2(F.y, F.x) }; },
  },
  'honoredone.lapseShot': {
    cat: 'shot', risk: 0.15,
    why: 'the curve from deep: shoot while the stunned man is still down - inside 15 ft it is refused',
    want(v) {
      const p = v.p; if (!p.ball || !live(v) || !playOf(v) || !cleared(v)) return 0;
      const d = rimDist(p, v.engine);
      return d <= LSHOT.maxD && d >= LSHOT.minD + 3 ? 0.75 : 0;
    },
    intent() { return {}; },
  },
  'honoredone.lapsePull': {
    cat: 'control', risk: 0.05,
    why: 'the man guarding our handler, or their carrier breaking away: draw him in and stun him (never a steal)',
    want(v) {
      const p = v.p; if (p.ball || !live(v) || !playOf(v)) return 0;
      const f = look(p), H = v.holder;
      for (const q of oppsOf(v)) {
        const d = D2(q.pos, p.pos);
        if (d > PULL.r || angleBetween(f, { x: q.pos.x - p.pos.x, y: q.pos.y - p.pos.y }) > PULL.cone) continue;
        if (H && !v.engine.sameTeam(H, p) && q === H && d > 12) return 0.6;          // their carrier, far: bring him back
        if (H && v.engine.sameTeam(H, p) && D2(q.pos, H.pos) < 6) return 0.5;        // he hounds our ball
      }
      return 0;
    },
    intent() { return {}; },
  },
  'honoredone.reversalDribble': {
    cat: 'move', risk: 0.1,
    why: 'pressed in the half court: three crossovers and Red shoves the defenders off',
    want(v) {
      const p = v.p; if (!p.ball || !live(v) || !playOf(v)) return 0;
      return countNear(v, REV.pushR) >= 1 && rimDist(p, v.engine) < 40 ? 0.5 : 0;
    },
    intent(v) { const F = toRim(v.p, v.engine); return { aim: Math.atan2(F.y, F.x) }; },
  },
  'honoredone.hollowDash': {
    cat: 'move', risk: 0.05,
    why: 'far from the play with our team on the ball: Purple launches him toward the rim to receive',
    want(v) {
      const p = v.p; if (p.ball || !live(v) || !playOf(v)) return 0;
      const H = v.holder; if (!H || !v.engine.sameTeam(H, p)) return 0;
      const F = toRim(p, v.engine);
      if (angleBetween(look(p), F) > 0.5) return 0;
      return rimDist(p, v.engine) > HDASH.dist * 0.9 ? 0.45 : 0;
    },
    intent(v) { const F = toRim(v.p, v.engine); return { aim: Math.atan2(F.y, F.x) }; },
  },
  'honoredone.maximumDribble': {
    cat: 'move', risk: 0.05,
    why: 'awakened and crowded: pull them in, throw them away and run free',
    want(v) { const p = v.p; if (!p.ball || !live(v) || !playOf(v)) return 0; return countNear(v, MAXD.r) >= 2 ? 0.8 : countNear(v, MAXD.r - 6) >= 1 ? 0.45 : 0; },
    intent(v) { const F = toRim(v.p, v.engine); return { aim: Math.atan2(F.y, F.x) }; },
  },
  'honoredone.hollowShot': {
    cat: 'shot', risk: 0.05,
    why: 'awakened from deep: Hollow Purple cannot be jumped - only an ability block nearby could stop it',
    want(v) {
      const p = v.p; if (!p.ball || !live(v) || !playOf(v) || !cleared(v)) return 0;
      const d = rimDist(p, v.engine);
      if (d > HSHOT.maxD || d < 22) return 0;
      return blockerNear(v, 14) ? 0.15 : 0.7;
    },
    intent() { return {}; },
  },
  'honoredone.infinityDunk': {
    cat: 'finish', risk: 0.05,
    why: 'awakened with a defender right on him: the domain freezes him - three points over him',
    want(v) { const p = v.p; if (!p.ball || !live(v) || !playOf(v) || !cleared(v)) return 0; return nearest(v, p.pos) <= IDUNK.r - 4 && rimDist(p, v.engine) < 40 ? 0.85 : 0; },
    intent() { return {}; },
  },
  $wantsBall: {
    why: 'a scorer from anywhere: he wants it on the wing',
    want(v) { const p = v.p, H = v.holder; if (p.ball || !H || !v.engine.sameTeam(H, p) || v.me?.half === 'defend') return 0; return v.me ? genericWantsBall(v) : 0; },
    intent: () => ({}),
  },
  awaken: {
    why: 'THE STRONGEST OF TODAY needs empty hands: take it on defense or while a mate brings it up',
    want(v) { const p = v.p; if (!live(v) || p.ball) return 0; return nearest(v, p.pos) > 6 ? 0.6 : 0.3; },
    intent() { return {}; },
  },
  zone: {
    why: 'INFINITY VISION: untouchable to ordinary steals, faster dribbles and shots - turn it on with the ball',
    want(v) { return v.p.ball ? 0.55 : 0.15; },
    intent() { return {}; },
  },
};
export const ZONES = { 'honoredone.infinityVision': AI.zone };

// what the driver should fear from an Honored One it can see (the counters):
//   Lapse Shot      jump where he FACES (the curve's start), not on the straight line to the rim
//   Lapse Pull      stay out of his line of sight when far away; it stuns, it never steals
//   Hollow Shot     only an ability block stops it: ordinary jumps are wasted
//   Infinity Vision ordinary steals do nothing while it lasts - use an ability or wait
export const COUNTER = {
  threats(q, seen = {}) {
    const out = [];
    const ready = (id) => (seen.cdGuess ? (seen.cdGuess[id] ?? 0) <= 0 : true);
    if (q.ball) {
      out.push({ kind: 'shot', ready: ready('honoredone.lapseDribble'), range: LSHOT.maxD, curve: true });
      if (seen.awaken) out.push({ kind: 'shot', range: HSHOT.maxD, abilityOnly: true });
    } else out.push({ kind: 'control', ready: ready('honoredone.lapsePull'), range: PULL.r });
    return out;
  },
  contestFacing: true,
  avoidLine: PULL.r,
};
// HONORED ONE's temperament (adaptation): calm, playful, sure of himself
export const PERSONALITY = { risk: 0.6, tilt: 0.05, patience: 0.7, aggression: 0.6, teamwork: 0.5, hold: 0.5 };
