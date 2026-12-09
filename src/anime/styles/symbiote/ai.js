// SYMBIOTE AI hints (request 12 §12 "AI"). The driver adds reaction time, difficulty and personality and calls
// layer.activate. Pure: no randomness, no side effects.
//   view = { p, layer, engine, game, state, opps, mates, holder, ball, hoop, dist, t, canSee }
// The AI tells the two pulls apart (request §12): Snatch brings the BALL to him (it must be within his reach); Pull
// takes HIM to the ball (a loose ball, or a holder who is not dribbling, far away). It does not steal into a dribble:
// a dribbling holder (protected frames) is left alone. Evade goes up when a defender closes on him with the ball.
import { DRIB, SNATCH, PULL, PARASITE, SWING, RAHHH, IDS } from './config.js';
import { genericWantsBall } from '../../ai/generic.js';
import { D2 } from './court.js';
import { ballTarget, enemyHolder, facedOpp } from './index.js';

const hoopOf = (v) => v.hoop || v.engine?.attackHoop(v.p);
const rimD = (v) => { const h = hoopOf(v); return h ? D2(v.p.pos, h) : 99; };
const dribbling = (q) => !!q?.move?.dribble;
const nearestOpp = (v) => { let d = 99; for (const q of v.opps || []) d = Math.min(d, D2(v.p.pos, q.pos)); return d; };

export const PLAY_ONLY = [IDS.rahhh];

export const AI = {
  [IDS.tendrilDribble]: {
    cat: 'move', risk: 0.25,
    why: 'with the ball: a defender in front - latch him, put him down and dribble past',
    want(v) { return v.p.ball && v.layer && facedOpp(v.layer, v.p, DRIB.range * 0.8, 0.5) ? 0.6 : 0; },
    intent() { return {}; },
  },
  [IDS.tendrilSnatch]: {
    cat: 'steal', risk: 0.2,
    why: 'off the ball: the ball within his reach (a holder who is NOT dribbling, or a shot just released) - pull it to him',
    want(v) {
      if (v.p.ball || !v.layer) return 0;
      const t = ballTarget(v.layer, v.p, SNATCH.range);
      if (!t) return 0;
      if (t.kind === 'shot' || t.kind === 'pass') return 0.85;
      return t.kind === 'held' && !dribbling(t.holder) ? 0.65 : 0;
    },
    intent() { return {}; },
  },
  [IDS.tendrilEvade]: {
    cat: 'move', risk: 0.05,
    why: 'with the ball: a defender closing within a few feet - evade the steal he is about to try',
    want(v) { return v.p.ball && nearestOpp(v) < 6 ? 0.55 : 0; },
    intent() { return {}; },
  },
  [IDS.tendrilPull]: {
    cat: 'steal', risk: 0.3,
    why: 'off the ball: a loose ball far away, or a holder far away who is not dribbling - pull himself to it',
    want(v) {
      if (v.p.ball || !v.layer) return 0;
      const t = ballTarget(v.layer, v.p, PULL.range);
      if (!t || t.d < SNATCH.range + 2) return 0;
      if (t.kind === 'loose') return 0.8;
      return t.kind === 'held' && !dribbling(t.holder) ? 0.45 : 0;
    },
    intent() { return {}; },
  },
  [IDS.parasite]: {
    cat: 'move', risk: 0.1,
    why: 'awakened, with the ball: the defender he faces - stun him and go',
    want(v) { return v.p.ball && v.layer && facedOpp(v.layer, v.p, PARASITE.range, PARASITE.cone) ? 0.75 : 0; },
    intent() { return {}; },
  },
  [IDS.tendrilSwing]: {
    cat: 'move', risk: 0.2,
    why: 'awakened, off the ball: the enemy holder is in range but not on him - swing to him',
    want(v) { if (v.p.ball || !v.layer) return 0; const q = enemyHolder(v.layer, v.p, SWING.range); return q && D2(v.p.pos, q.pos) > 8 ? 0.6 : 0; },
    intent() { return {}; },
  },
  [IDS.rahhh]: {
    cat: 'finish', risk: 0.05,
    why: 'awakened, with the ball on the enemy half: RAHHHHH for 3',
    want(v) { const d = rimD(v); return v.p.ball && d <= RAHHH.maxD && d > 10 ? 0.9 : 0; },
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
    why: 'WE ARE VENOM needs EMPTY hands: awaken on defence while play is live',
    want(v) { const E = v.engine; if (!E.isLive?.() || v.p.down || v.p.ball) return 0; return 0.6; },
    intent() { return {}; },
  },
  zone: {
    why: 'DARKNESS pays with the ball: speed, a longer dunk reach, one more dribble',
    want(v) { return v.p.ball ? 0.65 : 0.25; },
    intent() { return {}; },
  },
};
export const ZONES = { [IDS.zone]: AI.zone };

// what the driver should fear from a Symbiote it has SEEN: near him, the snatch (dribble, it ankles him); far away,
// the pull (keep dribbling); with the ball, the latch (stay out of his front)
export const COUNTER = {
  threats(q, seen = {}) {
    const out = [];
    const ready = (id) => (seen.cdGuess ? (seen.cdGuess[id] ?? 0) <= 0 : true);
    if (!q.ball) {
      out.push({ kind: 'steal', r: SNATCH.range, ready: ready(IDS.tendrilSnatch), src: IDS.tendrilSnatch, counter: 'dribble: it ankles him' });
      out.push({ kind: 'steal', r: PULL.range, ready: ready(IDS.tendrilPull), src: IDS.tendrilPull, counter: 'dribble when he comes' });
    } else out.push({ kind: 'drive', ready: ready(IDS.tendrilDribble), src: IDS.tendrilDribble, spacing: DRIB.range + 2 });
    return out;
  },
};
// SYMBIOTE's temperament (adaptation): aggressive on defence, physical
export const PERSONALITY = { risk: 0.6, tilt: 0.45, patience: 0.4, aggression: 0.75, teamwork: 0.45, hold: 0.45 };
