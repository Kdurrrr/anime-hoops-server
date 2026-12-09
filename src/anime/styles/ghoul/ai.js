// GHOUL AI hints (request 13 s.21): the predator - steals whenever a carrier comes close, the rampage when a defender
// stands in front on their half, the fade / drive when they come up, the full-court shot when it is on. The driver
// adds reaction time, difficulty and personality and calls layer.activate. Pure: no randomness, no side effects.
import { genericWantsBall } from '../../ai/generic.js';
import { playOf } from './play.js';
import { D2, spot } from './court.js';
import { enemyHolder, rampageTarget, pressureTarget, graspTarget, centipedeTarget, leapOffOk } from './targets.js';
import { LEAP } from './config.js';

const live = (v) => (v.engine?.isLive ? v.engine.isLive() : true);
export const PLAY_ONLY = new Set(['ghoul.tendrilRampage', 'ghoul.tendrilFade', 'ghoul.hungeredPressure', 'ghoul.kaguneLeap', 'ghoul.kaguneDrive', 'ghoul.predatorsGrasp', 'ghoul.centipedeFastbreak']);
const gatePlay = (h) => ({ ...h, want: (v) => (playOf(v.layer) ? h.want(v) : 0) });

export const AI = {
  'ghoul.tendrilRampage': {
    cat: 'move', risk: 0.25, why: 'a defender in front on their half: tear past him',
    want(v) { const p = v.p; return p.ball && live(v) && !rampageTarget(p, v.engine).why ? 0.65 : 0; }, intent: () => ({}),
  },
  'ghoul.tendrilFade': { cat: 'shot', risk: 0.2, why: 'it came up near the hoop: the fade', want(v) { return v.p.ball && live(v) ? 0.75 : 0; }, intent: () => ({}) },
  'ghoul.hungeredPressure': {
    cat: 'steal', risk: 0.3, why: 'a carrier in medium range: the kagune take it',
    want(v) { const p = v.p; return !p.ball && live(v) && !pressureTarget(p, v.engine).why ? 0.7 : 0; }, intent: () => ({}),
  },
  'ghoul.kaguneLeap': {
    cat: 'move', risk: 0.25, why: 'off the ball: leap at a carrier in reach (on my half); with it: a long dash at the rim',
    want(v) {
      const p = v.p, E = v.engine;
      if (!live(v)) return 0;
      if (p.ball) { const s = spot(p, E); return s && s.D > 30 ? 0.35 : 0; }
      if (leapOffOk(p, E)) return 0;
      const H = enemyHolder(p, E);
      return H && D2(H.pos, p.pos) <= LEAP.len + LEAP.reach ? 0.6 : 0;
    },
    intent: () => ({}),
  },
  'ghoul.kaguneDrive': { cat: 'move', risk: 0.2, why: 'after the steal: drive on', want(v) { return v.p.ball && live(v) ? 0.7 : 0; }, intent: () => ({}) },
  'ghoul.predatorsGrasp': {
    cat: 'steal', risk: 0.2, why: 'awakened, a carrier close: grab it',
    want(v) { const p = v.p; return !p.ball && live(v) && !graspTarget(p, v.engine).why ? 0.8 : 0; }, intent: () => ({}),
  },
  'ghoul.centipedeFastbreak': {
    cat: 'shot', risk: 0.1, why: 'awakened, their carrier close on my half: take it and launch it at the far rim',
    want(v) { const p = v.p; return live(v) && !centipedeTarget(p, v.engine).why ? 0.85 : 0; }, intent: () => ({}),
  },
  $wantsBall: {
    why: 'the predator: wants it when the lane is open',
    want(v) { const p = v.p, E = v.engine, H = v.holder; if (p.ball || !H || !E.sameTeam(H, p)) return 0; return v.me ? Math.max(0.3, genericWantsBall(v)) : 0.35; },
    intent: () => ({}),
  },
  awaken: {
    why: 'GHOUL awakens off the ball: before the carrier comes close',
    want(v) { const p = v.p; if (!live(v) || p.ball || p.down) return 0; return 0.6; },
    intent: () => ({}),
  },
  zone: {
    why: 'HUNGER: on defence, near their carrier - faster, and every steal may feed them my cooldowns',
    want(v) { const p = v.p; if (!live(v) || p.down) return 0.1; const H = v.holder; return H && !v.engine.sameTeam(H, p) && D2(H.pos, p.pos) < 16 ? 0.6 : 0.15; },
    intent: () => ({}),
  },
};
for (const id of PLAY_ONLY) if (AI[id]) AI[id] = gatePlay(AI[id]);
export const ZONES = { 'ghoul.hunger': AI.zone };

export const COUNTER_HINTS = {
  threats(q, seen = {}) {
    const ready = (id) => (seen.cdGuess ? (seen.cdGuess[id] ?? 0) <= 0 : true);
    const out = [{ kind: 'steal', r: 12, ready: ready('ghoul.hungeredPressure'), counter: 'space' }, { kind: 'lunge', r: LEAP.len, ready: ready('ghoul.kaguneLeap'), counter: 'pass' }];
    if (q.anime?.awaken?.active) out.push({ kind: 'grab', r: 14, counter: 'pass' });
    return out;
  },
};
export { COUNTER_HINTS as COUNTER };
export const PERSONALITY = { risk: 0.65, tilt: 0.35, patience: 0.3, aggression: 0.85, teamwork: 0.35, hold: 0.45 };
