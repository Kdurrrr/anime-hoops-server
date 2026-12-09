// BASKETBALL UNC AI hints (request 11 §16). The driver adds reaction time, difficulty and personality and calls
// layer.activate. Pure: no randomness, no side effects. Unc canes the handler who comes close (a coin flip for the
// ball) and canes a defender who crowds him; relays to a team-mate when a defender is on him (the return comes back
// protected), or lays it in alone; rolls the wheelchair at a far ball; spends the car dunk from the arc with a man in
// front and the cane block on an enemy shot at his rim.
//   view = { p, layer, engine, game, state, opps, mates, holder, ball, hoop, dist, t }
import { CANE, RELAY, WHEEL, STILL, UBLOCK } from './config.js';
import { genericWantsBall } from '../../ai/generic.js';
import { D2, rimDist, toRim, opponentInFront } from './court.js';
import { rimOf } from '../../play/shoot.js';

const oppsOf = (v) => (v.opps || v.engine?.opponentsOf(v.p) || []).filter((q) => (v.engine?.inPlay?.(q) ?? true) && !q.down);
const nearOpp = (v, at = v.p.pos) => { let d = Infinity; for (const q of oppsOf(v)) d = Math.min(d, D2(q.pos, at)); return d; };
const live = (v) => (v.engine?.isLive ? v.engine.isLive() : true) && !v.p.down;
const playOf = (v) => { const pl = v.layer?.play; return pl && !pl.disposed ? pl : null; };
const openMate = (v) => (v.mates || []).some((q) => q !== v.p && !q.down && D2(q.pos, v.p.pos) <= RELAY.range);

export const PLAY_ONLY = ['basketballunc.caneEffect', 'basketballunc.uncRelay', 'basketballunc.wheelchairDash', 'basketballunc.uncBlock', 'basketballunc.stillGotIt'];

export const AI = {
  'basketballunc.caneEffect': {
    cat: 'steal', risk: 0.2,
    why: 'off the ball: slam the cane by an enemy handler within reach (a coin flip he drops it); on the ball: knock down a defender crowding him',
    want(v) {
      const p = v.p, E = v.engine, H = v.holder;
      if (!live(v) || !playOf(v)) return 0;
      if (p.ball) { const d = nearOpp(v); return d < CANE.onR * 0.7 ? 0.55 : d < CANE.onR ? 0.3 : 0; }
      if (H && !E.sameTeam(H, p) && D2(H.pos, p.pos) <= CANE.offR - 1) return 0.5;
      return 0;
    },
    intent() { return {}; },
  },
  'basketballunc.uncRelay': {
    cat: 'pass', risk: 0.15,
    why: 'with the ball and a defender on him: the give-and-go comes back protected; alone, the layup when the rim is close',
    want(v) {
      const p = v.p, E = v.engine;
      if (!p.ball || !live(v) || !playOf(v)) return 0;
      if (openMate(v)) return nearOpp(v) < 7 ? 0.45 : 0.1;
      const d = rimDist(p, E);
      return d <= RELAY.soloRange - 2 ? (d < 14 ? 0.55 : 0.35) : 0;
    },
    intent() { return {}; },
  },
  'basketballunc.wheelchairDash': {
    cat: 'move', risk: 0.15,
    why: 'without the ball: a far loose ball or an enemy handler out of running range - the chair gets there first',
    want(v) {
      const p = v.p, E = v.engine, H = v.holder, b = v.ball;
      if (p.ball || !live(v) || !playOf(v)) return 0;
      if (!H && b && !b.heldBy) { const d = D2(b, p.pos); return d > 10 && d < 40 ? 0.5 : 0; }
      if (H && !E.sameTeam(H, p)) { const d = D2(H.pos, p.pos); return d > 14 && d < WHEEL.v0 * 1.2 ? 0.25 : 0; }
      return 0;
    },
    intent() { return {}; },
  },
  'basketballunc.uncBlock': {
    cat: 'block', risk: 0.05,
    why: 'awakened, near his own rim: an enemy shot in the air - the cane pulls it down loose',
    want(v) {
      const p = v.p, E = v.engine, pl = playOf(v);
      if (p.ball || !live(v) || !pl) return 0;
      const st = pl.ball.state(), b = st.ball;
      if (!b || st.holder || !b.shot || b.shot.judged || st.state !== 'shotFlight') return 0;
      const by = b.shot.by || st.prevOwner;
      if (!by || E.sameTeam(by, p)) return 0;
      return D2(rimOf(E.attackHoop(by)), p.pos) <= UBLOCK.hoopR - 1 ? 0.9 : 0;
    },
    intent() { return {}; },
  },
  'basketballunc.stillGotIt': {
    cat: 'finish', risk: 0.05,
    why: 'awakened, at the arc with a defender square in front: the car dunk counts three - spend it when it matters (tied or behind)',
    want(v) {
      const p = v.p, E = v.engine;
      if (!p.ball || !live(v) || !playOf(v)) return 0;
      const d = rimDist(p, E);
      if (d < STILL.minD || d > STILL.maxD) return 0;
      if (!opponentInFront(p, E, toRim(p, E), { range: STILL.frontR, cone: STILL.frontCone })) return 0;
      return v.me?.behind || v.me?.close ? 0.9 : 0.6;
    },
    intent() { return {}; },
  },
  $wantsBall: {
    why: 'the old head: he wants it in his hands at the top to run the give-and-go',
    want(v) {
      const p = v.p, E = v.engine, H = v.holder;
      if (p.ball || !H || !E.sameTeam(H, p) || v.me?.half === 'defend') return 0;
      return v.me ? genericWantsBall(v) : 0;
    },
    intent: () => ({}),
  },
  awaken: {
    why: 'OLD-SCHOOL BASKETBALL needs the ball: take it with the ball in the front court',
    want(v) { const p = v.p, E = v.engine; if (!live(v) || !p.ball) return 0; return rimDist(p, E) < 34 ? 0.8 : 0.3; },
    intent() { return {}; },
  },
  zone: {
    why: 'OLDSCHOOL punishes reaching: wear it with the ball against a defender who gambles',
    want(v) { const p = v.p; return p.ball && nearOpp(v) < 9 ? 0.7 : 0.05; },
    intent() { return {}; },
  },
};
export const ZONES = { 'basketballunc.oldschool': AI.zone };

// what the driver should fear from an Unc it can see (the counters):
//   Cane (no ball)   keep the ball more than ~9 ft from him, or dribble out of reach before the second slam
//   Cane (ball)      don't crowd him within ~8 ft when the cane is ready (a knockdown); after it he can't shoot at once
//   Relay            jump the first pass (it is ordinary); the return can't be taken
//   Wheelchair       it slows: step aside and it rolls past to the ball
//   Still Got It     don't stand square in front of him at the arc when he is awakened
//   Unc Block        don't shoot over him near his rim when he is awakened and his C is ready
export const COUNTER = {
  threats(q, seen = {}) {
    const out = [];
    const ready = (id) => (seen.cdGuess ? (seen.cdGuess[id] ?? 0) <= 0 : true);
    if (q.ball) {
      out.push({ kind: 'knock', ready: ready('basketballunc.caneEffect'), range: CANE.onR });
      if (seen.awaken) out.push({ kind: 'finish', three: true, unstoppable: true, range: STILL.maxD });
    } else {
      out.push({ kind: 'strip', ready: ready('basketballunc.caneEffect'), range: CANE.offR, chance: CANE.drop });
      if (seen.awaken) out.push({ kind: 'block', range: UBLOCK.hoopR, near: 'own rim' });
    }
    return out;
  },
  keepAway: CANE.offR,
  crowd: CANE.onR,
};
// UNC's temperament (adaptation): patient, crafty, unbothered
export const PERSONALITY = { risk: 0.45, tilt: 0.1, patience: 0.75, aggression: 0.5, teamwork: 0.7, hold: 0.55 };
