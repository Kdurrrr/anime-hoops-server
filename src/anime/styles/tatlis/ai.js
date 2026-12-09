// TATLIS AI hints (request 11 §19). The driver adds reaction time, difficulty and personality and calls
// layer.activate. Pure: no randomness, no side effects. With the ball it steps around a defender who crowds it and walks
// on as a shadow; off the ball it catches a close carrier (filling the Stare Down bar) and stares down when the bar is
// full; awakened it paints the carrier's throw into its own basket, screams at a crowd, and takes Deadly Distance when
// behind or late.
//   view = { p, layer, engine, game, state, opps, mates, holder, ball, hoop, dist, t }
import { PHANTOM, SOULWALK, SOULCATCH, STARE, PAINT, SCREAM, DEADLY } from './config.js';
import { genericWantsBall } from '../../ai/generic.js';
import { D2, rimDist, toRim, opponentInFront, fwdOf } from './court.js';
import { PROT } from '../../play/contracts.js';

const oppsOf = (v) => (v.opps || v.engine?.opponentsOf(v.p) || []).filter((q) => (v.engine?.inPlay?.(q) ?? true) && !q.down);
const live = (v) => (v.engine?.isLive ? v.engine.isLive() : true) && !v.p.down;
const playOf = (v) => { const pl = v.layer?.play; return pl && !pl.disposed ? pl : null; };
const cleared = (v) => playOf(v)?.match?.canFinish?.(v.p)?.ok !== false;
const front = (v, r) => opponentInFront(v.p, v.engine, fwdOf(v.p.bodyFacing ?? v.p.facing ?? 0), { range: r, cone: PHANTOM.cone }) || opponentInFront(v.p, v.engine, toRim(v.p, v.engine), { range: r, cone: PHANTOM.cone });
const enemyHolder = (v, r) => { const H = v.holder; return H && !v.engine.sameTeam(H, v.p) && D2(H.pos, v.p.pos) <= r ? H : null; };

export const PLAY_ONLY = ['tatlis.phantomStep', 'tatlis.soulWalk', 'tatlis.soulCatch', 'tatlis.stareDown', 'tatlis.deathPainting', 'tatlis.scream', 'tatlis.deadlyDistance'];

export const AI = {
  'tatlis.phantomStep': {
    cat: 'move', risk: 0.15,
    why: 'a man right in front: the phantom step ends behind him (with the ball a drive, without it a cut or a recovery)',
    want(v) { if (!live(v) || !playOf(v)) return 0; return front(v, PHANTOM.r - 2) ? (v.p.ball ? 0.55 : 0.25) : 0; },
    intent() { return {}; },
  },
  'tatlis.soulWalk': {
    cat: 'move', risk: 0.25,
    why: 'a defender sitting in front of the ball: hold him and walk on',
    want(v) { if (!v.p.ball || !live(v) || !playOf(v)) return 0; return front(v, SOULWALK.r - 2) ? 0.45 : 0; },
    intent() { return {}; },
  },
  'tatlis.soulCatch': {
    cat: 'steal', risk: 0.2,
    why: 'the enemy carrier is close: the catch takes it and fills a third of the Stare Down bar',
    want(v) { if (v.p.ball || !live(v) || !playOf(v)) return 0; const H = enemyHolder(v, SOULCATCH.r); return H && !playOf(v).protect.has(H, PROT.BALL) ? 0.7 : 0; },
    intent() { return {}; },
  },
  'tatlis.stareDown': {
    cat: 'steal', risk: 0.2,
    why: 'the bar is full: stare the carrier down for the ball, or take the half-court dunk with it',
    want(v) {
      if (!live(v) || !playOf(v)) return 0;
      if (v.p.ball) return cleared(v) && rimDist(v.p, v.engine) <= 40 ? 0.6 : 0;
      return enemyHolder(v, STARE.r) ? 0.65 : 0;
    },
    intent() { return {}; },
  },
  'tatlis.deathPainting': {
    cat: 'steal', risk: 0.05,
    why: 'awakened, the carrier close on our side: his own throw goes in our basket - three',
    want(v) { if (v.p.ball || !live(v) || !playOf(v) || !cleared(v)) return 0; const H = enemyHolder(v, PAINT.r); return H && !playOf(v).protect.has(H, PROT.BALL) ? 0.85 : 0; },
    intent() { return {}; },
  },
  'tatlis.scream': {
    cat: 'control', risk: 0.05,
    why: 'awakened, enemies crowding the ball: the scream throws them all back and shakes it loose',
    want(v) { if (v.p.ball || !live(v)) return 0; const n = oppsOf(v).filter((q) => D2(q.pos, v.p.pos) <= SCREAM.r * 0.5).length; return n >= 2 ? 0.7 : enemyHolder(v, 12) ? 0.35 : 0; },
    intent() { return {}; },
  },
  'tatlis.deadlyDistance': {
    cat: 'finish', risk: 0.05,
    why: 'awakened with the ball in reach of half court: three through the dark - spend it when behind or late',
    want(v) {
      const p = v.p; if (!p.ball || !live(v) || !playOf(v) || !cleared(v)) return 0;
      if (rimDist(p, v.engine) > DEADLY.maxD) return 0;
      return v.me?.behind || v.me?.close || (v.me?.shotClock ?? 24) < 6 ? 0.85 : 0.35;
    },
    intent() { return {}; },
  },
  $wantsBall: {
    why: 'a slasher: he wants it with room to step around his man',
    want(v) { const p = v.p, H = v.holder; if (p.ball || !H || !v.engine.sameTeam(H, p) || v.me?.half === 'defend') return 0; return v.me ? genericWantsBall(v) : 0; },
    intent: () => ({}),
  },
  awaken: {
    why: 'KING OF THE UNDEAD needs empty hands: take it on defense with the carrier near',
    want(v) { const p = v.p; if (!live(v) || p.ball) return 0; return enemyHolder(v, PAINT.r) ? 0.75 : 0.3; },
    intent() { return {}; },
  },
  zone: {
    why: "DEATH: can't be ankle-broken, faster steals - best on defense",
    want(v) { const p = v.p; return !p.ball && enemyHolder(v, 16) ? 0.6 : 0.15; },
    intent() { return {}; },
  },
};
export const ZONES = { 'tatlis.death': AI.zone };

// what the driver should fear from a Tatlis it can see (the counters):
//   Soul Catch / Stare Down   keep the ball away from him (a protected dribble beats the catch); the bar fills by steals
//   Phantom Step              don't crowd him square: give a step and close late
//   Death Painting            awakened: pass it before he is close on his side of the court
export const COUNTER = {
  threats(q, seen = {}) {
    const out = [];
    const ready = (id) => (seen.cdGuess ? (seen.cdGuess[id] ?? 0) <= 0 : true);
    if (q.ball) {
      out.push({ kind: 'drive', ready: ready('tatlis.phantomStep'), range: PHANTOM.r });
      out.push({ kind: 'hold', ready: ready('tatlis.soulWalk'), range: SOULWALK.r });
    } else {
      out.push({ kind: 'steal', ready: ready('tatlis.soulCatch'), range: SOULCATCH.r });
      if ((q.anime?.tatlisStare ?? 0) >= SOULCATCH.need) out.push({ kind: 'steal', ready: true, range: STARE.r, qte: true });
      if (seen.awaken) out.push({ kind: 'control', range: PAINT.r });
    }
    return out;
  },
  keepAway: SOULCATCH.r,
  crowd: PHANTOM.r,
};
// TATLIS's temperament (adaptation): cold, patient, a predator
export const PERSONALITY = { risk: 0.5, tilt: 0.15, patience: 0.7, aggression: 0.65, teamwork: 0.3, hold: 0.5 };
