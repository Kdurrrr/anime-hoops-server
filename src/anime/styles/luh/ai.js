// LUH AI hints (request 13 s.20): the rhythm guard - the dash when a defender sits on him on their half, the Fadeaway
// when it is up, the pull on a free ball (a shot or a pass in the air) near his own basket, the car to a loose ball, the
// throw-and-recall only to beat a close defender, the dome on a carrier in reach and the Bell whenever it is on. The
// driver adds reaction time, difficulty and personality and calls layer.activate. Pure: no randomness, no side effects.
import { genericWantsBall } from '../../ai/generic.js';
import { playOf, freeBall, liveShot } from './play.js';
import { D2 } from './court.js';
import { enemyHolder, rhythmOk, fadeOk, attractTarget, recallTarget, tonkaTarget, bellOk, onAttackHalf } from './targets.js';
import { MOSH, ATTRACT } from './config.js';

const live = (v) => (v.engine?.isLive ? v.engine.isLive() : true);
export const PLAY_ONLY = new Set(['luh.rhythmDribble', 'luh.fadeaway', 'luh.soundAttraction', 'luh.back2Me', 'luh.back2MeRecall', 'luh.tonkaCar', 'luh.moshPit', 'luh.bell']);
const gatePlay = (h) => ({ ...h, want: (v) => (playOf(v.layer) ? h.want(v) : 0) });
const closest = (p, E) => { let best = Infinity; for (const q of E.opponentsOf(p)) if (E.inPlay(q)) best = Math.min(best, D2(q.pos, p.pos)); return best; };

export const AI = {
  'luh.rhythmDribble': {
    cat: 'move', risk: 0.2, why: 'a defender on me on their half: the dash, then the Fadeaway',
    want(v) { const p = v.p, E = v.engine; return p.ball && live(v) && !rhythmOk(p, E) && closest(p, E) < 8 ? 0.6 : 0; }, intent: () => ({}),
  },
  'luh.fadeaway': { cat: 'shot', risk: 0.2, why: 'the Fadeaway is up and the rim is close', want(v) { const p = v.p; return p.ball && live(v) && !fadeOk(p, v.engine) ? 0.8 : 0; }, intent: () => ({}) },
  'luh.soundAttraction': {
    cat: 'steal', risk: 0.2, why: 'their shot or pass in the air near my basket: pull it',
    want(v) {
      const p = v.p, E = v.engine;
      if (p.ball || !live(v)) return 0;
      const T = attractTarget(p, E);
      if (T.why) return 0;
      return liveShot(T.b) || T.b.z > 3.5 ? 0.75 : D2(T.b, p.pos) > 8 ? 0.45 : 0;
    },
    intent: () => ({}),
  },
  'luh.back2Me': {
    cat: 'move', risk: 0.35, why: 'a defender right on me: throw it over him and call it back',
    want(v) { const p = v.p, E = v.engine; return p.ball && live(v) && onAttackHalf(p, E) && closest(p, E) < 4 ? 0.3 : 0; }, intent: () => ({}),
  },
  'luh.back2MeRecall': { cat: 'move', risk: 0.1, why: 'call the ball back', want(v) { const p = v.p; return !p.ball && live(v) && !recallTarget(p, v.engine).why ? 0.9 : 0; }, intent: () => ({}) },
  'luh.tonkaCar': {
    cat: 'move', risk: 0.2, why: 'a loose ball in range: ride to it',
    want(v) {
      const p = v.p, E = v.engine;
      if (p.ball || !live(v)) return 0;
      const T = tonkaTarget(p, E);
      return !T.why && !liveShot(T.b) && D2(T.b, p.pos) > 6 ? 0.6 : 0;
    },
    intent: () => ({}),
  },
  'luh.moshPit': {
    cat: 'steal', risk: 0.2, why: 'awakened, their carrier close: the dome',
    want(v) { const p = v.p, E = v.engine; if (p.ball || !live(v)) return 0; const H = enemyHolder(p, E); return H && D2(H.pos, p.pos) < MOSH.r * 0.6 ? 0.7 : 0; }, intent: () => ({}),
  },
  'luh.bell': { cat: 'score', risk: 0.1, why: 'awakened, the ball, close enough: ring it', want(v) { const p = v.p; return p.ball && live(v) && !bellOk(p, v.engine) ? 0.85 : 0; }, intent: () => ({}) },
  $wantsBall: {
    why: 'the rhythm guard: wants it on the move',
    want(v) { const p = v.p, E = v.engine, H = v.holder; if (p.ball || !H || !E.sameTeam(H, p)) return 0; return v.me ? Math.max(0.3, genericWantsBall(v)) : 0.35; },
    intent: () => ({}),
  },
  awaken: {
    why: 'LUH awakens with the ball (as in the footage)',
    want(v) { const p = v.p; if (!live(v) || p.down) return 0; return p.ball ? 0.6 : 0.2; },
    intent: () => ({}),
  },
  zone: {
    why: 'FLAWLESS: with the ball (a quicker shot, fakes that drop people) or on defence near their carrier',
    want(v) { const p = v.p; if (!live(v) || p.down) return 0.1; const H = v.holder; return p.ball || (H && !v.engine.sameTeam(H, p) && D2(H.pos, p.pos) < 12) ? 0.55 : 0.15; },
    intent: () => ({}),
  },
};
for (const id of PLAY_ONLY) if (AI[id]) AI[id] = gatePlay(AI[id]);
export const ZONES = { 'luh.flawless': AI.zone };

export const COUNTER_HINTS = {
  threats(q, seen = {}) {
    const ready = (id) => (seen.cdGuess ? (seen.cdGuess[id] ?? 0) <= 0 : true);
    const out = [{ kind: 'pull', r: ATTRACT.range, ready: ready('luh.soundAttraction'), counter: 'shoot early' }];
    if (q.anime?.awaken?.active) out.push({ kind: 'dome', r: MOSH.r, counter: 'pass' });
    return out;
  },
};
export { COUNTER_HINTS as COUNTER };
export const PERSONALITY = { risk: 0.55, tilt: 0.4, patience: 0.45, aggression: 0.6, teamwork: 0.45, hold: 0.55 };
export { freeBall };
