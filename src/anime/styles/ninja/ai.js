// NINJA AI hints (request 13 s.19): Clone Blitz to beat a set defender, Ninja Step / Shadow Launch when they come up,
// Shadow Block only on a real shot in reach, Ninja Run to get back or get open, the awakened set pieces when their
// conditions hold. The driver adds reaction time, difficulty and personality and calls layer.activate. Pure: no
// randomness, no side effects.
import { genericWantsBall } from '../../ai/generic.js';
import { playOf } from './play.js';
import { D2, spot, angDiff, rimOf } from './court.js';
import { shadowTarget, cutsceneTarget, nearRim, launchOk, enemyHolder } from './targets.js';

const TAIL = 'ninja.tailDribble', NINE = 'ninja.nineTails', RUN = 'ninja.run';   // (index.js: ai.js can't import index.js)
const oppsOf = (v) => (v.opps || v.engine?.opponentsOf(v.p) || []).filter((q) => v.engine?.inPlay?.(q) ?? true);
const live = (v) => (v.engine?.isLive ? v.engine.isLive() : true);
const has = (p, id) => (p.anime?.statuses || []).some((s) => s.id === id);
const rimAng = (p, E) => { const h = E.attackHoop(p); if (!h) return p.facing || 0; const c = rimOf(h); return Math.atan2(c.y - p.pos.y, c.x - p.pos.x); };
function pressure(v) {
  const p = v.p, a = rimAng(p, v.engine);
  let bd = Infinity;
  for (const q of oppsOf(v)) { if (q.down) continue; const dx = q.pos.x - p.pos.x, dy = q.pos.y - p.pos.y, d = Math.hypot(dx, dy); if (Math.abs(angDiff(Math.atan2(dy, dx), a)) > 1.2) continue; if (d < bd) bd = d; }
  return bd;
}
function roomSide(v) {
  const p = v.p, a = rimAng(p, v.engine), R = { x: -Math.sin(a), y: Math.cos(a) };
  let s = 0;
  for (const q of oppsOf(v)) { if (q.down) continue; const d = D2(q.pos, p.pos); if (d > 14) continue; s -= Math.sign((q.pos.x - p.pos.x) * R.x + (q.pos.y - p.pos.y) * R.y) / Math.max(2, d); }
  const k = s >= 0 ? 1 : -1;
  return { x: R.x * k + Math.cos(a) * 0.6, y: R.y * k + Math.sin(a) * 0.6 };
}
const toRim = (v) => { const a = rimAng(v.p, v.engine); return { x: Math.cos(a), y: Math.sin(a) }; };
export const PLAY_ONLY = new Set(['ninja.cloneBlitz', 'ninja.ninjaStep', 'ninja.shadowBlock', 'ninja.shadowRelay', 'ninja.ninjaFade', 'ninja.shadowLaunch',
  'ninja.ninjaRun', 'ninja.stealCutscene', 'ninja.tailDribble', 'ninja.nineTails', 'ninja.tailBomb']);
const gatePlay = (h) => ({ ...h, want: (v) => (playOf(v.layer) ? h.want(v) : 0) });

export const AI = {
  'ninja.cloneBlitz': {
    cat: 'move', risk: 0.2,
    why: 'a defender set in front: burst past in a row of copies (near the rim it opens Ninja Step)',
    want(v) { const p = v.p; if (!p.ball || !live(v)) return 0; const d = pressure(v); return d < 10 ? 0.6 : spot(p, v.engine)?.front ? 0.25 : 0.05; },
    intent(v) { return { dir: roomSide(v) }; },
  },
  'ninja.ninjaStep': {
    cat: 'shot', risk: 0.2, why: 'it came up: the teleport three',
    want(v) { return v.p.ball && live(v) ? 0.8 : 0; }, intent: () => ({}),
  },
  'ninja.shadowBlock': {
    cat: 'block', risk: 0.3, why: 'an enemy shot in the air on my half, in reach: knock it away',
    want(v) { const p = v.p; if (p.ball || !live(v) || p.down) return 0; return shadowTarget(p, v.engine).why ? 0 : 0.85; },
    intent: () => ({}),
  },
  'ninja.shadowRelay': {
    cat: 'move', risk: 0.3, why: 'open floor ahead: toss it over them and catch it on the run',
    want(v) { const p = v.p; if (!p.ball || !live(v)) return 0; const s = spot(p, v.engine); return s && s.D > 18 && s.D < 40 ? 0.45 : 0.1; },
    intent(v) { return { dir: toRim(v) }; },
  },
  'ninja.ninjaFade': { cat: 'shot', risk: 0.2, why: 'after the relay: the fade', want(v) { return v.p.ball && live(v) ? 0.7 : 0; }, intent: () => ({}) },
  'ninja.shadowLaunch': { cat: 'score', risk: 0.25, why: 'after the relay near the rim: the dunk', want(v) { return v.p.ball && live(v) && launchOk(v.p, v.engine) ? 0.9 : 0; }, intent: () => ({}) },
  'ninja.ninjaRun': {
    cat: 'move', risk: 0.05, why: 'off the ball and far from the play: run',
    want(v) { const p = v.p, H = v.holder; if (p.ball || !live(v) || has(p, RUN)) return 0; return H && D2(H.pos, p.pos) > 30 ? 0.5 : 0.1; },
    intent: () => ({}),
  },
  'ninja.stealCutscene': {
    cat: 'steal', risk: 0.2, why: 'awakened: their carrier is near my hoop - the swarm takes it',
    want(v) { const p = v.p; if (p.ball || !live(v)) return 0; return cutsceneTarget(p, v.engine).why ? 0 : 0.85; },
    intent: () => ({}),
  },
  'ninja.tailDribble': {
    cat: 'buff', risk: 0.1, why: 'awakened with the ball: the tails, quicker',
    want(v) { const p = v.p; return p.ball && live(v) && !has(p, TAIL) ? 0.55 : 0; }, intent: () => ({}),
  },
  'ninja.nineTails': {
    cat: 'buff', risk: 0.15, why: 'awakened without the ball: the nine-tail form (Tail Bomb on C)',
    want(v) { const p = v.p; if (p.ball || !live(v) || has(p, NINE)) return 0; const H = enemyHolder(p, v.engine); return H && D2(H.pos, p.pos) < 20 ? 0.6 : 0.2; },
    intent: () => ({}),
  },
  'ninja.tailBomb': {
    cat: 'move', risk: 0.2, why: 'in Nine Tails: fire it at the ones close ahead',
    want(v) { const p = v.p; if (!live(v) || !has(p, NINE)) return 0; return oppsOf(v).some((q) => D2(q.pos, p.pos) < 18) ? 0.6 : 0; },
    intent(v) { const H = enemyHolder(v.p, v.engine); return H ? { dir: { x: H.pos.x - v.p.pos.x, y: H.pos.y - v.p.pos.y } } : {}; },
  },
  $wantsBall: {
    why: 'the clone trickster: wants it to beat his man',
    want(v) { const p = v.p, E = v.engine, H = v.holder; if (p.ball || !H || !E.sameTeam(H, p)) return 0; return v.me ? Math.max(0.35, genericWantsBall(v)) : 0.4; },
    intent: () => ({}),
  },
  awaken: {
    why: 'NINJA needs no ball: awaken off the ball (then the swarm steal or the nine tails)',
    want(v) { const p = v.p; if (!live(v) || p.ball || p.down) return 0; return 0.6; },
    intent: () => ({}),
  },
  zone: {
    why: 'CLONE: on offence near a shot - faster, and a copy shoots with me',
    want(v) { const p = v.p; if (!live(v) || p.down) return 0.1; if (p.ball) { const s = spot(p, v.engine); return s?.front && s.D < 28 ? 0.6 : 0.3; } return 0.1; },
    intent: () => ({}),
  },
};
for (const id of PLAY_ONLY) if (AI[id]) AI[id] = gatePlay(AI[id]);
export const ZONES = { 'ninja.clone': AI.zone };

export const COUNTER_HINTS = {
  threats(q, seen = {}) {
    const ready = (id) => (seen.cdGuess ? (seen.cdGuess[id] ?? 0) <= 0 : true);
    const out = [];
    if (q.ball) out.push({ kind: 'decoy', ready: ready('ninja.cloneBlitz'), counter: 'holdSpot' }, { kind: 'lob', ready: ready('ninja.shadowRelay'), counter: 'contestCatch' });
    else out.push({ kind: 'block', r: 24, ready: ready('ninja.shadowBlock'), counter: 'pumpFake' });
    return out;
  },
};
export { COUNTER_HINTS as COUNTER };
export const PERSONALITY = { risk: 0.6, tilt: 0.25, patience: 0.4, aggression: 0.65, teamwork: 0.5, hold: 0.5 };
void nearRim;
