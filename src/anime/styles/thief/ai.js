// THIEF AI hints (directive 10 §9 "AI", §15). The driver (A10) adds reaction time, difficulty and personality and
// calls layer.activate. Pure: no randomness, no side effects. Thief is a predator: he reads the Move Viewer before he
// moves, takes the move worth taking, and spends his shoulder only on a carrier it can actually rob.
//   view = { p, layer, engine, game, state, opps, mates, holder, ball, hoop, dist, t }
// Visibility-honest: every opponent read here is one the driver handed over (v.opps) and the Move Viewer only lists
// opponents Thief can see (core/visibility.js).
import { PILLAGE, ROUGH, DRIBBLE, DRIVE, ITS_MINE, IDS } from './config.js';
import { genericWantsBall, categorize } from '../../ai/generic.js';
import { getAbility } from '../../core/ability.js';
import { unit, D2, angleBetween, frontOpp } from './court.js';
// (a module cycle, read only at call time: judge / totalTheftRun live in the index)
import * as IX from './index.js';

const oppsOf = (v) => (v.opps || v.engine?.opponentsOf(v.p) || []).filter((q) => v.engine?.inPlay?.(q) ?? true);

// (A10, directive 10 §12 "Reuse Copycat's dynamic ability decision framework") how much a stolen move is worth NOW:
// what its category is good for in this situation (Copycat's table), what its ORIGIN Style's own hint says about it on
// this view (the hint the AI will play it with: ai/index.js origin lookup), and how big a move it is (its cooldown is
// also how long its owner loses it). A move Thief couldn't use where he stands is worth little: he would hold it
// for nothing (20 s) while Pillage waits.
const VALUE = {
  ball: { move: 0.85, shot: 0.75, score: 0.8, finish: 0.75, stun: 0.6, pass: 0.45, buff: 0.5, steal: 0.1, defense: 0.2, field: 0.15, recover: 0.2, other: 0.3 },
  def: { steal: 0.85, defense: 0.7, field: 0.7, stun: 0.65, recover: 0.5, move: 0.45, buff: 0.4, shot: 0.05, score: 0.05, finish: 0.05, pass: 0.05, other: 0.3 },
  off: { move: 0.55, pass: 0.5, recover: 0.5, buff: 0.45, defense: 0.45, shot: 0.3, score: 0.3, finish: 0.3, stun: 0.4, steal: 0.3, field: 0.2, other: 0.3 },
};
const sit = (v) => (v.p.ball ? 'ball' : v.holder && !v.engine.sameTeam(v.holder, v.p) ? 'def' : 'off');
function usableNow(ab, v) {
  const b = ab?.requires?.ball || 'any', p = v.p, E = v.engine, h = v.holder;
  if (b === 'own') return !!p.ball;
  if (b === 'none') return !p.ball;
  if (b === 'opp') return !!h && !E.sameTeam(h, p);
  if (b === 'team') return !!h && E.sameTeam(h, p);
  return true;
}
export function stealWorth(ab, v) {
  if (!ab) return 0;
  const cat = ab.ai?.cat || categorize(ab);
  const catW = (VALUE[sit(v)][cat] ?? 0.3) * (usableNow(ab, v) ? 1 : 0.45);
  const h = v.hint?.(ab.style, ab.id);
  let hw = 0;
  if (h) { try { hw = Math.max(0, Math.min(1, +h.want(v) || 0)); } catch { hw = 0; } }
  const cd = typeof ab.cooldown === 'number' ? ab.cooldown : 30;
  // a move nothing is known about (no category, no target, no field, no hint of its own - a Style with no AI hints):
  // its size is all there is to judge, the old rule (a long cooldown is a big move and a long loss for its owner)
  const known = !!(ab.ai?.cat || (ab.target?.kind && ab.target.kind !== 'none') || ab.field || ab.ai?.field || h);
  if (!known) return Math.min(1, 0.35 + cd / 120);
  return Math.min(1, 0.45 * catW + 0.35 * hw + 0.2 * Math.min(1, cd / 70));
}
const WORTH_MIN = 0.32;       // (adaptation) below this a move is not worth a Pillage ("not random abilities")
// the best opponent to pillage now -> { q, w, why } | null
export function pillagePlan(v) {
  const p = v.p, L = v.layer;
  if (!L?.history || (v.engine?.isLive && !v.engine.isLive())) return null;
  if (L.theft?.stolenIn?.(p, 'a1')) return null;                      // (one held already: use it first)
  let best = null;
  for (const q of oppsOf(v)) {
    if (D2(p.pos, q.pos) > PILLAGE.range) continue;
    if (v.canSee && !v.canSee(q)) continue;
    const j = IX.judge(L, p, q);
    if (!j.ok) continue;                          // (the exclusions, limited Styles, awakened moves: the sim's own rule)
    const ab = j.ab || getAbility(j.root);
    const base = stealWorth(ab, v);
    if (base < WORTH_MIN) continue;
    // denial: the owner losing it matters most when he is the one with the ball, or near me
    const w = Math.min(0.92, base + (q.ball ? 0.1 : 0) + (D2(p.pos, q.pos) < 12 ? 0.05 : 0));
    if (!best || w > best.w) best = { q, w, ab, why: `take ${ab?.name ?? j.root} from ${q.name} (worth ${base.toFixed(2)} here; and he can't use it)` };
  }
  return best;
}
// the enemy carrier the shoulder can reach, not in protected frames
function roughPlan(v) {
  const p = v.p, E = v.engine, H = v.holder;
  if (p.ball || !E?.isLive?.()) return null;
  const reach = ROUGH.speed * ROUGH.charge;
  if (H && !E.sameTeam(H, p) && (!v.canSee || v.canSee(H))) {
    const d = D2(p.pos, H.pos);
    if (d < reach + 1 && d > 1) {
      const pl = v.layer?.play;
      const prot = pl?.protect?.list?.(H)?.some((w) => w.kind === 'dribbleFrames' || w.cat === 'ball.touch');
      if (prot) return null;                                            // a protected dribble counters it: wait
      // (A10) a handler seen dribbling right now can answer with a protected dribble: only a standing one is vulnerable
      if (H.move?.dribble && d > 6) return null;
      return { dir: unit(H.pos.x - p.pos.x, H.pos.y - p.pos.y), w: 0.65, why: `${H.name} has the ball in reach: knock it loose` };
    }
  }
  for (const b of E.looseBalls?.() || []) {
    const d = Math.hypot(b.x - p.pos.x, b.y - p.pos.y);
    if (d < reach && (b.z ?? 0) < ROUGH.ballMaxZ) return { dir: unit(b.x - p.pos.x, b.y - p.pos.y), w: 0.3, why: 'a loose ball in reach: knock it on' };
  }
  return null;
}

// (A10) every THIEF move works on the Styles-only page too
export const PLAY_ONLY = [];

export const AI = {
  [IDS.pillage]: {
    cat: 'utility', risk: 0.1,
    why: 'read the Move Viewer: steal the most valuable move an opponent has used (and deny it to him); in Total Theft, every few seconds',
    want(v) { const b = pillagePlan(v); if (!b) return 0; return IX.totalTheftRun(v.layer, v.p) ? Math.max(0.85, b.w) : b.w; },
    reason(v) { return pillagePlan(v)?.why || ''; },
    intent(v) { const b = pillagePlan(v); return b ? { who: b.q } : {}; },
  },
  [IDS.roughPlay]: {
    cat: 'defense', risk: 0.3,
    why: 'shoulder an unprotected carrier in reach (never into a protected dribble), or knock a near loose ball on',
    want(v) { return roughPlan(v)?.w || 0; },
    reason(v) { return roughPlan(v)?.why || ''; },
    intent(v) { const r = roughPlan(v); return r ? { dir: r.dir } : {}; },
  },
  [IDS.stolenDribble]: {
    cat: 'move', risk: 0.15,
    why: 'with the ball and a defender ahead: two rough dribbles toward the rim to set up the nutmeg',
    want(v) {
      const p = v.p, h = v.hoop || v.engine?.attackHoop(p);
      if (!p.ball || !h) return 0;
      const to = unit(h.x - p.pos.x, h.y - p.pos.y);
      const f = frontOpp(v.layer, p, to, DRIBBLE.dist1 + DRIBBLE.dist2 + DRIVE.stunMax, 0.9);
      // (A10) separation from a man in front (it unlocks Stolen Drive's nutmeg); a little with an open floor ahead
      return f ? 0.66 : 0.3;
    },
    intent(v) { const p = v.p, h = v.hoop || v.engine.attackHoop(p); return h ? { dir: unit(h.x - p.pos.x, h.y - p.pos.y) } : {}; },
  },
  [IDS.stolenDrive]: {
    cat: 'move', risk: 0.15,
    why: 'the defender at nutmeg distance (3-7 ft): spin and go through him; else the burst toward the rim',
    want(v) {
      const p = v.p, h = v.hoop || v.engine?.attackHoop(p);
      if (!p.ball || !h) return 0;
      const f = frontOpp(v.layer, p, unit(h.x - p.pos.x, h.y - p.pos.y), DRIVE.range, DRIVE.cone);
      if (f && f.d >= DRIVE.stunMin && f.d <= DRIVE.stunMax) return 0.85;
      return 0.4;
    },
    intent(v) { const p = v.p, h = v.hoop || v.engine.attackHoop(p); return h ? { dir: unit(h.x - p.pos.x, h.y - p.pos.y) } : {}; },
  },
  [IDS.totalTheft]: {
    cat: 'utility', risk: 0.05,
    why: 'awakened: open Total Theft when someone has a move worth stealing (no cooldowns for 15 s)',
    want(v) { const b = pillagePlan(v); return b ? 0.8 : 0.2; },
    intent(v) { const b = pillagePlan(v); return b ? { who: b.q } : {}; },
  },
  [IDS.itsMine]: {
    // (A10) not 'steal': it is a once-per-Awakening cutscene, not a reach the team's steal discipline should hold back
    cat: 'finish', risk: 0.05,
    why: "awakened, no ball: the moment an enemy is mid-move and his team has the ball, take it",
    want(v) {
      const p = v.p, E = v.engine, H = v.holder;
      if (p.ball || !H || E.sameTeam(H, p) || H.move?.shot || D2(p.pos, H.pos) > ITS_MINE.range || (v.canSee && !v.canSee(H))) return 0;
      // the sim's own rule (index.js itsMinePlan): an enemy's move still running, or ended within the grace, started
      // less than maxAge ago - the eligible target is the enemy holder
      const now = v.layer.now(), L = v.layer;
      for (const q of oppsOf(v)) {
        const e = L.history?.last?.(q, { filter: (x) => x.t >= now - ITS_MINE.maxAge && (x.running || (x.ended != null && x.ended >= now - ITS_MINE.grace)) });
        if (e) return 0.9;
      }
      return 0;
    },
    intent() { return {}; },
  },
  $wantsBall: {
    why: 'how much this athlete wants the ball from a teammate (ai/pass.js): the generic rule; USURPATION needs it',
    want(v) {
      const p = v.p, E = v.engine, H = v.holder;
      if (p.ball || !H || !E.sameTeam(H, p) || v.me?.half === 'defend') return 0;
      if (v.state?.meters?.awaken >= 1 && !v.state?.awaken?.active) return 0.7;
      return v.me ? genericWantsBall(v) : 0;
    },
    intent: () => ({}),
  },
  awaken: {
    why: 'USURPATION needs the ball: awaken with it while play is live',
    want(v) { const E = v.engine; if (!E.isLive?.() || v.p.down || !v.p.ball) return 0; return 0.65; },
    intent() { return {}; },
  },
  zone: {
    why: 'DEVOUR pays most when the enemies have Zone to lose and their bigs are near the rim: drain, gain, cut their blocks',
    // (A10) only what is public: the enemies' meters are hidden (never q.anime), so it reads how many enemies are in
    // play (the gain grows with them) and whether their Zones are visibly on already (nothing to drain)
    want(v) {
      const them = v.them || [];
      if (!them.length) return 0.1;
      const notIn = them.filter((o) => !o.zone).length;
      return Math.min(0.85, 0.4 + 0.1 * notIn + (v.p.ball ? 0.1 : 0));
    },
    intent() { return {}; },
  },
};
// (directive 11) the press timing of this Style's Zones, keyed by Zone id: whoever wears one (any Style) is driven by it
// (ai/index.js zoneHint); AI.zone stays this Style's own entry, the same hint
export const ZONES = { 'thief.devour': AI.zone };

// what the driver should fear from a Thief it has SEEN (A10's COUNTER contract): off the ball, a shoulder charge on the
// carrier (counter: a protected dribble, or keep away from his line); on it, the rough dribbles and the nutmeg (keep
// 3-7 ft off him at your peril: give him more room); always: whatever you use, he can take
export const COUNTER = {
  threats(q, seen = {}) {
    const out = [];
    const ready = (id) => (seen.cdGuess ? (seen.cdGuess[id] ?? 0) <= 0 : true);
    const running = (id) => (seen.running || []).some((r) => r.id === id);
    // (A10) a seen charge is a live steal: dribble now (the protected dribble breaks it)
    if (!q.ball) out.push({ kind: 'steal', r: ROUGH.speed * ROUGH.charge + ROUGH.contactR, live: running(IDS.roughPlay), ready: ready(IDS.roughPlay), src: IDS.roughPlay, counter: 'protected dribble' });
    if (q.ball) out.push({ kind: 'drive', ready: ready(IDS.stolenDribble), src: IDS.stolenDribble, spacing: DRIVE.stunMax + 1 });
    // whatever you use near him, he can take: a Pillage that looks ready (AI: long moves wait a little, ai/index.js)
    out.push({ kind: 'pillage', r: Math.min(PILLAGE.range, 25), ready: ready(IDS.pillage), src: IDS.pillage });
    return out;
  },
};
void angleBetween;
// THIEF's temperament (adaptation): opportunistic, aggressive, patient enough to wait for the move worth stealing
export const PERSONALITY = { risk: 0.55, tilt: 0.4, patience: 0.6, aggression: 0.7, teamwork: 0.45, hold: 0.45 };
