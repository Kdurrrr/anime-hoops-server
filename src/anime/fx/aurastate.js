// fx/aurastate.js - request 14 s.13: the aura STATE MACHINE and the MOTION RESPONSE, shared by aura.js (classic) and
// aura3.js (fx2). Presentation only: it reads the athlete (speed, the ball, running abilities, Awakening, Zone) and never
// writes anything the sim reads. No allocation per frame: every state is a small object made once per aura.
//
// State machine. A Style still sets a LEVEL (aura.setLevel('hint'|'active'|'awakened'|...)): that is the ceiling of the
// moment. The state machine shapes what is drawn under it, eased, every frame:
//   K = clamp(k * mul + add, 0, 1)      k = the eased level, mul = the motion state's share, add = the moments
//   motion states (a share of the level):  idle | walk | sprint | dribble
//   moments (added on top, scaled by the composition budget, compose.js):  activation | ability | ultimate | awakened
//   zone lift                             any Zone on (his own or a borrowed one) lifts the primary aura a little, so the
//                                         Style's look stays ahead of the Zone's accents
//   expire                                the aura is detaching: it flares briefly, then dissipates (renderers read
//                                         S.expire 0..1)
// So an idle player's aura sits low, a sprint or a dribble lifts it, an ability or an ultimate is the strongest moment,
// and the aura is never at maximum for a whole match.
//
// Profile override (any field; numbers are shares/additions of K):
//   states: { idle 0.45, walk 0.62, sprint 0.9, dribble 0.72,            motion shares (x the level)
//             activation 0.35, ability 0.28, ultimate 0.4, awakened 0.12,  moments (+K)
//             zone 0.15 (+K while a Zone is on, the primary only),
//             walkSpeed 2.5, sprintSpeed 12 (ft/s), ease 5 (1/s), rise 12 (1/s, moments rising),
//             activationTime 0.6 (s), expireTime 0.45 (s), hold 0.18 (s, state hysteresis) }
//   states: false                          the old behaviour (K = the eased level): a profile that manages itself
// Zone accents (role 'zone') default to ZONE_STATES: a Zone's accent follows movement less and never takes the
// ability / ultimate moments (those belong to the primary aura).
//
// Motion response: a damped spring per aura (bend) pulls toward the direction opposite travel; a slower second spring
// (tip) follows it. Renderers bend their roots by `bend` and their tips by `tip`: the flame bends backward while running,
// keeps swinging briefly when the player stops (underdamped: it overshoots, then settles) and follows through on a
// change of direction. Both are bounded (|v| <= 1.6) and sub-stepped.
import { clamp, approach } from './util.js';

export const STATE_IDS = ['activation', 'idle', 'walk', 'sprint', 'dribble', 'ability', 'ultimate', 'awakened', 'expire'];
export const STATE_DEFAULTS = Object.freeze({
  idle: 0.45, walk: 0.62, sprint: 0.9, dribble: 0.72,
  activation: 0.35, ability: 0.28, ultimate: 0.4, awakened: 0.12, zone: 0.15,
  walkSpeed: 2.5, sprintSpeed: 12, ease: 5, rise: 12, activationTime: 0.6, expireTime: 0.45, hold: 0.18,
});
export const ZONE_STATES = Object.freeze({
  ...STATE_DEFAULTS, idle: 0.6, walk: 0.72, sprint: 1, dribble: 0.85, activation: 0.45, ability: 0, ultimate: 0, awakened: 0, zone: 0,
});
const MOTION = ['idle', 'walk', 'sprint', 'dribble'];
const cfgCache = new WeakMap();
// the profile's states merged over the defaults (cached per profile object)
export function stateCfg(prof, role = 'primary') {
  const base = role === 'zone' ? ZONE_STATES : STATE_DEFAULTS;
  const s = prof && prof.states;
  if (!s || typeof s !== 'object') return base;
  let c = cfgCache.get(s);
  if (!c || c.__role !== role) { c = { ...base, ...s, __role: role }; cfgCache.set(s, c); }
  return c;
}

export function createAuraState() {
  return {
    state: 'activation', motion: 'idle', cand: 'idle', candT: 0,
    mul: 0.5, add: 0, act: 0, actMax: 0.6, lastTarget: 0, expire: 0, dying: false,
    sp: 0, ball: false, ability: false, ultimate: false, awakened: false, zone: false,
    // moments' targets (before the composition grant), for the composer's requests
    reqAbility: 0, reqUltimate: 0, reqAwakened: 0, lift: 0,
  };
}

// what the athlete is doing, read straight from it (no layer needed: p.anime is the athlete's own Styles record)
export function readAthlete(S, p) {
  const v = p && p.vel;
  S.sp = v ? Math.hypot(v.x || 0, v.y || 0) : 0;
  S.ball = !!(p && p.ball);
  const r = p && p.anime;
  let ab = false, ult = false;
  const runs = r && r.runs;
  if (runs) for (let i = 0; i < runs.length; i++) {
    const x = runs[i];
    if (!x || x.done || x.free) continue;
    if (x.slot === 'zone' || x.slot === 'awaken') continue;
    if (x.slot === 'a3' || (x.ab && x.ab.kind === 'ultimate')) ult = true; else ab = true;
  }
  S.ability = ab; S.ultimate = ult;
  S.awakened = !!(r && r.awaken && r.awaken.active);
  S.zone = !!(r && r.zone && r.zone.active);
  return S;
}

// one step. target = the Style's level (0..1, the aura's target), k = the eased level, grants (compose.js) scale the
// moments: { ability, ultimate, awakening } (1 = all of it). Returns the new K. Call readAthlete(S, p) first.
export function stepAuraState(S, cfg, dt, target, k, dying, grants = null) {
  if (dt <= 0) return clamp(k * S.mul + S.add, 0, 1);
  // activation: on attach (S.act starts at activationTime) and whenever the level jumps up by 0.2 or more
  if (target - S.lastTarget >= 0.2 && !dying) { S.act = cfg.activationTime; S.actMax = cfg.activationTime; }
  S.lastTarget = target;
  if (S.act > 0) S.act = Math.max(0, S.act - dt);
  // the motion state, with hysteresis (a candidate must hold for cfg.hold seconds)
  const want = S.ball && S.sp > 0.5 ? 'dribble' : S.sp >= cfg.sprintSpeed ? 'sprint' : S.sp >= cfg.walkSpeed ? 'walk' : S.ball ? 'dribble' : 'idle';
  if (want !== S.cand) { S.cand = want; S.candT = 0; } else S.candT += dt;
  if (S.cand !== S.motion && S.candT >= cfg.hold) S.motion = S.cand;
  let mm = cfg[S.motion];
  if (S.motion === 'dribble' && S.sp >= cfg.sprintSpeed) mm = Math.max(mm, cfg.sprint);
  // moments
  const gA = grants ? grants.ability : 1, gU = grants ? grants.ultimate : 1, gW = grants ? grants.awakening : 1;
  S.reqAbility = S.ability ? cfg.ability : 0;
  S.reqUltimate = S.ultimate ? cfg.ultimate : 0;
  S.reqAwakened = S.awakened ? cfg.awakened : 0;
  const actEnv = S.actMax > 0 ? Math.pow(S.act / S.actMax, 1.5) : 0;
  S.lift = S.zone ? cfg.zone || 0 : 0;
  let add = cfg.activation * actEnv + S.reqAbility * gA + S.reqUltimate * gU + S.reqAwakened * gW + S.lift;
  // expiration: a short last flare, then the shares fall to nothing (the renderers dissipate on S.expire)
  if (dying && !S.dying) { S.dying = true; S.expire = 0; S.act = 0; }
  if (S.dying) { S.expire = Math.min(1, S.expire + dt / cfg.expireTime); add = 0.15 * (1 - S.expire) * (S.expire < 0.3 ? 1 : 0); mm *= 1 - S.expire; }
  S.mul = approach(S.mul, mm, cfg.ease, dt);
  S.add = approach(S.add, add, add > S.add ? cfg.rise : cfg.ease, dt);
  // a level of 'off' stays off: the moments only light an aura that is on
  const on = clamp(k / 0.15, 0, 1);
  S.state = S.dying ? 'expire' : S.act > 0 ? 'activation' : S.ultimate ? 'ultimate' : S.ability ? 'ability' : S.awakened ? 'awakened' : S.motion;
  return clamp(k * S.mul + S.add * on, 0, 1);
}
export const isMotionState = (s) => MOTION.includes(s);

// ---------------------------------------------------------------- motion response (the bend springs)
// bend: where the aura's roots lean (ft-ish units, -1..1 along world x/y), tip: where its tips lean (lags the roots)
export const BEND = Object.freeze({ vRef: 16, w: 9, z: 0.42, wTip: 5.5, zTip: 0.5, max: 1.6 });
export function createBend() { return { x: 0, y: 0, vx: 0, vy: 0, tx: 0, ty: 0, tvx: 0, tvy: 0, mag: 0 }; }
// vx, vy: the athlete's velocity (ft/s); gain: how far this aura bends (1 = a full lean at vRef ft/s); ms = motion scale
export function stepBend(B, vx, vy, dt, gain = 1, ms = 1) {
  if (dt <= 0) return B;
  let gx = -(vx || 0) / BEND.vRef, gy = -(vy || 0) / BEND.vRef;
  const L = Math.hypot(gx, gy);
  if (L > 1) { gx /= L; gy /= L; }
  gx *= gain * ms; gy *= gain * ms;
  const n = Math.min(8, Math.max(1, Math.ceil(dt / (1 / 60))));
  const h = dt / n, w = BEND.w, z = BEND.z, w2 = BEND.wTip, z2 = BEND.zTip, M = BEND.max;
  for (let i = 0; i < n; i++) {
    // roots: x'' = w^2 (g - x) - 2 z w x'
    B.vx += (w * w * (gx - B.x) - 2 * z * w * B.vx) * h; B.vy += (w * w * (gy - B.y) - 2 * z * w * B.vy) * h;
    B.x = clamp(B.x + B.vx * h, -M, M); B.y = clamp(B.y + B.vy * h, -M, M);
    // tips follow the roots, slower and looser
    B.tvx += (w2 * w2 * (B.x - B.tx) - 2 * z2 * w2 * B.tvx) * h; B.tvy += (w2 * w2 * (B.y - B.ty) - 2 * z2 * w2 * B.tvy) * h;
    B.tx = clamp(B.tx + B.tvx * h, -M, M); B.ty = clamp(B.ty + B.tvy * h, -M, M);
  }
  B.mag = Math.hypot(B.x, B.y);
  return B;
}
