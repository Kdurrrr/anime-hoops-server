// GENIUS (request 12 §22; docs/anime/genius.md). Gameplay only: registers the Style, its abilities and its Zone on
// import, headless-safe (no DOM, no canvas). install(anime) loads the presentation (fx.js, sfx.js, cine.js); the live
// cinematic (live.js) is registered here at load. Cerebral, not loud: reading lanes, tracking a holder, a charged pass,
// a nutmeg, a shield, a team's abilities switched off for a while. The real player animates every move.
//
//   C (with ball)  genius.targetPass     TARGET PASS: hold the ability key to charge (AI / tests: intent.charge s); let go
//                                        and a PROTECTED pass flies to the teammate he looks at (aim cone), faster the
//                                        longer the charge. From a third of the charge up, an opponent the ball passes
//                                        THROUGH (its centre near the ball's path, below head height) is knocked back
//                                        once - nobody else near the lane
//   C (no ball)    genius.lockdownTarget LOCKDOWN TARGET: the enemy holder in range: Genius is steered (play.reserve
//                                        R.steer) to a guarding spot between the holder and the hoop he defends, while a
//                                        timing wheel (play.challenge, the C key again on green) repeats; it ends on a
//                                        miss, when the holder throws (a pass by him that comes within reach is grabbed:
//                                        an ability intercept, so a Target Pass - protected - is not), when he loses the
//                                        ball, or after the shared 10 s cap; control comes back at once
//   V (with ball)  genius.slowIq         SLOW IQ: a defender in front: the ball goes low through his legs (a self-pass
//                                        nobody else can take), he is stunned as it passes, Genius steps round him and
//                                        runs onto it; caught, his dribble charges are full again
//   V (no ball)    genius.screen         SCREEN: rooted, a hexagonal shield (the same polygon is drawn and tested): an
//                                        opponent touching it is knocked back and stunned, once each; then a speed boost
//   G              IMPOSSIBLE!           the Awakening (no possession condition); 2.9 s live cinematic
//   C (awakened)   genius.disable        DISABLE (once, 15 s): every opponent's ability slots (C, V, B) are suppressed
//                                        (layer.abilities.suppress, scope 'slot', cooldowns untouched); Awakenings, Zones,
//                                        passives, running moves and ordinary basketball are left alone; Genius runs and
//                                        dribbles faster; all of it lifts at the end
//   B (awakened)   genius.decline        DECLINE (once): an enemy holder in range: one reservation holds both and the
//                                        ball; the read, the holder's throw (to his nearest teammate - visible state only,
//                                        never his private input), Genius cuts into the lane, the ball is pulled to him,
//                                        he runs past the thrower
//   T              genius.control        CONTROL: larger block range; a pump-faking opponent can be stolen from by him
//                                        (his refused ordinary steal goes through as an ability steal that pierces the
//                                        fake's i-frames) and is highlighted; jumping, he may take the plain enhanced
//                                        passes (the 'genius.control' counter: never protected, cinematic or
//                                        uninterruptible ones); after a steal, faster dribbling for a while
// No per-athlete Style record: the kit works borrowed. Every outcome emits 'genius:*' bus events with exact positions;
// fx / sfx / cine draw from them.
import { registerStyle, registerZone } from '../../core/style.js';
import { registerAbility } from '../../core/ability.js';
import { ACT, EV, PROT, PROT_KIND, PASS_CAT } from '../../play/contracts.js';
import { rimOf, faceBody } from '../../play/shoot.js';
import { registerLiveScript } from '../../live/scripts/index.js';
import { ID, IDS, PALETTE, TOAST, TARGET, LOCK, SLOWIQ, SCREEN, AWAKEN, DISABLE, DECLINE, ZONE, STATUS } from './config.js';
import { playOf, slotId, slotBusy, occupy, release } from './play.js';
import { unit, D2, at, aimOf, angleBetween, frontOpp } from './court.js';
import { ICONS } from './icons.js';
import { AI } from './ai.js';
import LIVE from './live.js';
import { moveBusy } from '../../core/moves.js';

registerLiveScript(LIVE, [IDS.cine]);

const tick = (L) => Math.round(L.now() * 60);
const validOpp = (L, p, q) => !!q && q !== p && q.anime?.layer === L && L.engine.inPlay(q) && !L.engine.sameTeam(p, q);
const validMate = (L, p, q) => !!q && q !== p && q.anime?.layer === L && L.engine.inPlay(q) && L.engine.sameTeam(p, q);
const busyMove = (p) => moveBusy(p);   // (request 14 F-G: core/moves.js)
const on = (ctx, ev, fn) => { const off = ctx.bus.on(ev, fn); ctx.onEnd(off); return off; };
const stopDash = (D, k = 'dash', why = 'stop') => { const h = D[k]; if (h && !h.done) h.stop?.(why); D[k] = null; };
const NEEDS_PLAY = 'needs the play layer';
const IFRAMES = (phases) => phases.flatMap((ph) => [[PROT.STEAL, PROT_KIND.IFRAME, ph], [PROT.STEAL_ABILITY, PROT_KIND.IFRAME, ph]]);
const angOf = (v) => Math.atan2(v.y, v.x);
const pt = (v) => ({ x: v.x, y: v.y });
const clamp = (x, a, b) => (x < a ? a : x > b ? b : x);
const lerp = (a, b, k) => a + (b - a) * k;
const SLOT_KEY = { a1: 'KeyC', a2: 'KeyV', a3: 'KeyB' };

// a cinematic's (or an ability's) i-frames refuse a stun or a knockdown
function refusedBy(pl, q) {
  if (!pl) return false;
  const w = pl.protect.has(q, PROT.CINE) || pl.protect.has(q, PROT.BALL) || pl.protect.has(q, PROT.STEAL_ABILITY);
  return !!w && w.kind === PROT_KIND.IFRAME;
}
function fell(L, by, q, { tier = 'light', dir, dur, source, to }) {
  const pl = playOf(L);
  if (pl?.ragdoll?.hit) return !!pl.ragdoll.hit(q, { by, tier, dir, dur, to, seed: tick(L) })?.ok;
  return !!L.engine.knockdown(q, dur, dir, { by, source, name: 'GENIUS', ankle: false });
}
function dashLeg(ctx, { dir, dist, dur, ball = 'carry', face = null }) {
  const pl = playOf(ctx.layer), D = ctx.data, p = ctx.p;
  stopDash(D, 'dash', 'next');
  const end = ctx.engine.clampToBounds(p.pos.x + dir.x * dist, p.pos.y + dir.y * dist, 1.5), d = Math.hypot(end.x - p.pos.x, end.y - p.pos.y);
  if (d <= 0.05) return null;
  const u = unit(end.x - p.pos.x, end.y - p.pos.y);
  const r = pl ? pl.move.dash(p, { dir: u, dist: d, dur, speed: d / Math.max(0.05, dur), ball, act: slotId(ctx.ab.id), face: face ?? undefined })
    : ctx.engine.drive(p, { dir: u, dist: d, speed: d / Math.max(0.05, dur), dur, ball });
  D.dash = r?.ok ? r.handle : null;
  return D.dash;
}

// ---------------------------------------------------------------- lookups (ai.js reads them too)
// the teammate he looks at: inside the aim cone and range, the smallest angle (then the nearest) -> q | null
export function lookMate(L, p, dir) {
  let best = null;
  for (const q of L.engine.participants()) {
    if (!validMate(L, p, q) || q.down) continue;
    const v = { x: q.pos.x - p.pos.x, y: q.pos.y - p.pos.y }, d = Math.hypot(v.x, v.y), a = angleBetween(dir, v);
    if (d > TARGET.range || a > TARGET.cone) continue;
    if (!best || a < best.a - 1e-9 || (Math.abs(a - best.a) < 1e-9 && d < best.d)) best = { q, a, d };
  }
  return best?.q || null;
}
export const anyMate = (L, p) => L.engine.participants().some((q) => validMate(L, p, q) && !q.down);
// the enemy holder (Lockdown Target, Decline) -> { q } | { why }
export function enemyHolder(L, p, range) {
  const q = L.engine.opponentsOf(p).find((o) => o.ball && validOpp(L, p, o));
  if (!q) return { why: TOAST.noHolder };
  if (D2(p.pos, q.pos) > range) return { why: TOAST.holderFar };
  return { q };
}
// Slow IQ's man: the opponent in front within range and the cone of his aim -> q | null
export const iqTarget = (L, p, intent = {}) => frontOpp(L, p, aimOf(L, p, intent), SLOWIQ.range, SLOWIQ.cone)?.q || null;
// where Lockdown Target keeps him: gap ft from the holder toward the hoop the holder attacks (the one Genius defends)
export function guardSpot(E, q) {
  const h = E.attackHoop(q), c = h ? rimOf(h) : null;
  const v = c ? unit(c.x - q.pos.x, c.y - q.pos.y) : { x: 1, y: 0 };
  return E.clampToBounds(q.pos.x + v.x * LOCK.gap, q.pos.y + v.y * LOCK.gap, 1);
}
// the Screen's hexagon: corners at r round c (rotated by rot); inside with a margin (a body's radius) -> bool
export function hexCorners(c, r, rot = 0) { const out = []; for (let k = 0; k < 6; k++) { const a = rot + (k * Math.PI) / 3; out.push({ x: c.x + Math.cos(a) * r, y: c.y + Math.sin(a) * r }); } return out; }
export function inHex(P, c, r, rot = 0, margin = 0) {
  const V = hexCorners(c, r, rot);
  for (let i = 0; i < 6; i++) {
    const A = V[i], B = V[(i + 1) % 6], ex = B.x - A.x, ey = B.y - A.y, L = Math.hypot(ex, ey) || 1;
    if ((ex * (P.y - A.y) - ey * (P.x - A.x)) / L < -margin) return false;
  }
  return true;
}

// ================================================================ C on ball: TARGET PASS
// the charge is a real phase: a human's ability key held (his raw key frame, play.input.claim), an AI's / a test's
// intent.charge seconds; the release reads the charge, the teammate in his aim cone, the direction - all recorded
const TP_PH = [['charge', TARGET.autoRelease], ['release', 0.05], ['follow', 2.4]];
registerAbility({
  id: IDS.targetPass, name: 'TARGET PASS', kind: 'base', cooldown: TARGET.cooldown, icon: ICONS.targetPass,
  ai: { cat: 'pass', risk: 0.1 },
  desc: 'With the ball: hold to charge, release to fire an unblockable pass at the teammate you look at. A longer charge is faster and knocks back whoever it passes through.',
  requires: { airborne: false },
  target: { kind: 'none' },
  phases: TP_PH,
  commitAt: 'charge', resolveAt: { phase: 'release', at: 0 },
  cancelOn: ['stun', 'ballLost', 'dead'],
  overlap: true,                          // the ball's flight is followed while he plays on
  whiff: 'full',
  copy: { ok: true, why: 'a charged protected pass through the shared pass rules', followups: 'none' },
  check(ctx) {
    if (!ctx.p.ball) return TOAST.noBall;
    if (!playOf(ctx.layer)) return NEEDS_PLAY;
    if (!anyMate(ctx.layer, ctx.p)) return TOAST.noMate;
    if (busyMove(ctx.p)) return 'busy';
    return slotBusy(ctx);
  },
  start(ctx) {
    const L = ctx.layer, p = ctx.p, D = ctx.data, pl = playOf(L);
    const want = ctx.intent?.charge;
    D.human = want == null && !!pl.input.isHuman?.(p);
    D.want = D.human ? null : clamp(want ?? TARGET.aiCharge, 0, TARGET.maxCharge);
    D.key = SLOT_KEY[ctx.slot] || 'KeyC';
    D.held = true; D.level = 0;
    if (D.human) { const off = pl.input.claim(p, (q, raw) => { D.held = !!raw?.down?.has?.(D.key); }); ctx.onEnd(off); }
    p.vel.x = 0; p.vel.y = 0;
    occupy(ctx, TP_PH.slice(0, 2), { move: 'locked' });
    D.dir = aimOf(L, p, ctx.intent || {}); D.to = lookMate(L, p, D.dir);
    if (D.to) faceBody(p, Math.atan2(D.to.pos.y - p.pos.y, D.to.pos.x - p.pos.x));
    ctx.emit('genius:target', { stage: 'charge', at: at(p), victim: D.to, to: D.to ? at(D.to) : null, dir: D.dir, k: 0, level: 0 });
  },
  step(ctx) {
    const L = ctx.layer, p = ctx.p, D = ctx.data;
    if (ctx.phase === 'charge') {
      const c = ctx.phaseT, k = clamp((c - TARGET.minCharge) / (TARGET.maxCharge - TARGET.minCharge), 0, 1);
      // he turns with his aim: the teammate he looks at may change while he charges
      D.dir = aimOf(L, p, ctx.intent || {}); const m = lookMate(L, p, D.dir);
      if (m !== D.to) { D.to = m; ctx.emit('genius:target', { stage: 'aim', at: at(p), victim: m, to: m ? at(m) : null, dir: D.dir }); }
      if (D.to) faceBody(p, Math.atan2(D.to.pos.y - p.pos.y, D.to.pos.x - p.pos.x));
      const lv = k >= 1 ? 3 : k >= 0.5 ? 2 : k >= TARGET.knockFrom * 0.5 ? 1 : 0;
      if (lv > D.level) { D.level = lv; ctx.emit('genius:target', { stage: 'level', at: at(p), level: lv, k: +k.toFixed(2) }); }
      const go = D.human ? c >= TARGET.minCharge && !D.held : c >= Math.max(TARGET.minCharge, D.want);
      if (go) { D.charge = c; ctx.next(); }
      return;
    }
    if (ctx.phase !== 'follow') return;
    // the flight: the ball knocks back an opponent it passes THROUGH (once each), from knockFrom up
    const pl = playOf(L), F = pl?.ball?.flight?.();
    if (!F || F.done || F.ball !== D.ball || F.ball.heldBy) { ctx.next(); return; }
    if (!D.knock) return;
    const b = F.ball;
    for (const q of L.engine.opponentsOf(p)) {
      if (D.hit.has(q) || !validOpp(L, p, q) || q.down || refusedBy(pl, q)) continue;
      if (Math.hypot(b.x - q.pos.x, b.y - q.pos.y) > TARGET.laneR || (b.z - (q.z || 0)) > TARGET.laneZ) continue;
      D.hit.add(q);
      const v = unit(b.vx || D.dir.x, b.vy || D.dir.y), push = lerp(TARGET.pushMin, TARGET.pushMax, D.kk), dur = lerp(TARGET.stunMin, TARGET.stunMax, D.kk);
      const to = L.engine.clampToBounds(q.pos.x + v.x * push, q.pos.y + v.y * push, 1);
      const ok = fell(L, p, q, { tier: D.kk >= 0.75 ? 'medium' : 'light', dir: v, dur, to: { x: to.x, y: to.y }, source: IDS.targetPass });
      ctx.emit('genius:target', { stage: ok ? 'knock' : 'refused', at: { x: b.x, y: b.y }, victim: q, to: at(q), dir: v, k: +D.kk.toFixed(2) });
    }
  },
  resolve(ctx) {
    const L = ctx.layer, p = ctx.p, D = ctx.data, pl = playOf(L);
    release(ctx, 'release');
    if (!p.ball) { ctx.emit('genius:target', { stage: 'miss', at: at(p), why: 'ball lost' }); return { ok: false, reason: 'ball lost', end: true }; }
    const c = D.charge ?? ctx.t, k = clamp((c - TARGET.minCharge) / (TARGET.maxCharge - TARGET.minCharge), 0, 1), speed = lerp(TARGET.speedMin, TARGET.speedMax, k);
    D.dir = aimOf(L, p, ctx.intent || {});
    const q = lookMate(L, p, D.dir) || (D.to && validMate(L, p, D.to) && !D.to.down ? D.to : null);
    const spec = { category: PASS_CAT.PROTECTED, speed, track: true, style: 'target' };
    const r = q ? pl.pass.throw(p, { ...spec, to: q, maxT: D2(p.pos, q.pos) / speed + 1 }) : pl.pass.throw(p, { ...spec, aim: angOf(D.dir), maxT: 2 });
    if (!r?.ok) { ctx.emit('genius:target', { stage: 'miss', at: at(p), why: r?.reason || 'refused' }); return { ok: false, reason: r?.reason || 'refused', end: true }; }
    D.ball = r.ball; D.kk = k; D.knock = k >= TARGET.knockFrom; D.hit = new Set();
    ctx.emit('genius:target', { stage: 'release', at: at(p), victim: q, to: q ? at(q) : null, dir: D.dir, charge: +c.toFixed(2), k: +k.toFixed(2), speed: +speed.toFixed(1), knock: D.knock });
    return { ok: true, result: { charge: +c.toFixed(2), speed: +speed.toFixed(1), to: q?.name ?? null } };
  },
  end(ctx) { release(ctx, 'end'); },
});

// ================================================================ C off ball: LOCKDOWN TARGET
// an active tracking relationship: { Genius, the holder, following, the wheel's progress (n hits), the grab window, the
// failure, the throw, the expiry }. Steered through a reservation of himself (R.steer: the shared 10 s forced-input
// cap); every wheel is a play.challenge (the C key again; the AI's presses come from the challenge's seeded policy at
// LOCK.aiHit - never guaranteed)
const LT_PH = [['set', 0.12], ['track', LOCK.maxDur], ['end', 0.1]];
function lockWheel(ctx) {
  const L = ctx.layer, p = ctx.p, D = ctx.data, pl = playOf(L);
  D.C = pl.challenge.open({
    kind: 'wheel', by: p, source: IDS.lockdownTarget, who: [p], ai: 'skill', aiHit: LOCK.aiHit,
    wheel: { period: LOCK.period, zone: LOCK.zone, tries: 1, key: LOCK.key, phase: 0 },
    onEnd: (C, res) => {
      if (D.C !== C) return;
      D.C = null;
      if (res?.outcome === 'success') { D.n++; D.again = true; ctx.emit('genius:lock', { stage: 'hit', at: at(p), victim: D.q, n: D.n }); }
      else if (!D.over) D.fail = res?.why || 'miss';
    },
  });
  if (!D.C) D.fail = 'busy';
  else ctx.emit('genius:lock', { stage: 'wheel', at: at(p), victim: D.q, n: D.n, period: LOCK.period, zone: LOCK.zone });
}
function lockStop(ctx, why) {
  const D = ctx.data;
  D.over = true;
  if (D.C?.state === 'open') D.C.cancel(why);
  D.C = null;
  if (D.R?.state === 'live') { D.R.steer(ctx.p, null); D.R.end(why); }
}
registerAbility({
  id: IDS.lockdownTarget, name: 'LOCKDOWN TARGET', kind: 'base', cooldown: LOCK.cooldown, icon: ICONS.lockdownTarget,
  ai: { cat: 'defense', risk: 0.15 },
  desc: 'Without the ball, the enemy holder in range: you follow him automatically while you hit a repeating timing wheel (the ability key on green). A miss, his throw or his losing the ball ends it; a pass he throws near you is grabbed.',
  requires: { airborne: false },
  target: { kind: 'none' },
  phases: LT_PH,
  commitAt: 'set', resolveAt: { phase: 'end', at: 0 },
  cancelOn: ['stun', 'dead'],
  whiff: 'full',
  copy: { ok: true, why: 'a steered reservation and the shared timing wheel', followups: 'none' },
  check(ctx) {
    if (ctx.p.ball) return TOAST.withBall;
    if (!playOf(ctx.layer)) return NEEDS_PLAY;
    const h = enemyHolder(ctx.layer, ctx.p, LOCK.range);
    if (!h.q) return h.why;
    if (busyMove(ctx.p)) return 'busy';
    return slotBusy(ctx);
  },
  start(ctx) {
    const L = ctx.layer, E = ctx.engine, p = ctx.p, D = ctx.data, pl = playOf(L);
    D.q = enemyHolder(L, p, LOCK.range).q; D.n = 0; D.from = at(p);
    const t = pl.reserve.take({ by: p, who: [], kind: IDS.lockdownTarget, dur: LOCK.maxDur + 0.5, cancelOn: ['stun', 'leave', 'dead', 'score'] });
    D.R = t.ok ? t.R : null;
    ctx.onEnd(() => lockStop(ctx, 'end'));
    // the steering: to the guarding spot (standing when there, sprinting when far), facing the holder
    if (D.R) D.R.steer(p, (me) => {
      const q = D.q;
      if (!q?.pos || D.over) return null;
      const s = guardSpot(E, q), v = { x: s.x - me.pos.x, y: s.y - me.pos.y }, d = Math.hypot(v.x, v.y);
      me.facing = Math.atan2(q.pos.y - me.pos.y, q.pos.x - me.pos.x);
      return d < LOCK.near ? { dir: { x: 0, y: 0 } } : { dir: unit(v.x, v.y), sprint: d > LOCK.sprintAt };
    });
    // the holder's throw (a pass or a shot) and his losing the ball end it; a pass is grabbed if it comes within reach
    on(ctx, EV.BALL_RELEASE, (e) => { if (e.who === D.q && !D.thrown) { D.thrown = { t: L.now(), kind: e.kind, ball: e.ball }; ctx.emit('genius:lock', { stage: 'throw', at: at(p), victim: D.q, kind: e.kind }); } });
    on(ctx, EV.TRANSFER, (e) => { if (e.from === D.q && e.who !== D.q && !D.thrown) D.lost = e.who === p ? 'grabbed' : 'lost'; });
    ctx.emit('genius:lock', { stage: 'set', at: at(p), victim: D.q, to: at(D.q), steered: !!D.R });
  },
  enter: { track(ctx) { if (ctx.data.R) lockWheel(ctx); else ctx.data.fail = 'reserved'; } },
  step(ctx) {
    const L = ctx.layer, p = ctx.p, D = ctx.data, pl = playOf(L);
    if (ctx.phase !== 'track' || D.over) return;
    const q = D.q;
    if (D.thrown) {
      // the grab: an ability intercept round him for a moment after the throw (a protected pass refuses it)
      const F = pl.ball.flight?.();
      if (!D.grabbed && F && !F.done && F.by === q && !p.ball) {
        const claim = pl.pass.interceptRule(p, F, { ability: true, vol: { x: p.pos.x, y: p.pos.y, r: LOCK.grab, z0: -1, z1: 9 }, h: 1 / 60 });
        if (claim && claim.apply() !== false && p.ball) { D.grabbed = true; ctx.emit('genius:lock', { stage: 'grab', at: at(p), victim: q }); }
      }
      if (D.grabbed || L.now() - D.thrown.t >= LOCK.grabWin) { D.why = D.grabbed ? 'grabbed' : 'thrown'; ctx.next(); }
      return;
    }
    if (D.fail) { D.why = 'fail'; ctx.emit('genius:lock', { stage: 'fail', at: at(p), victim: q, n: D.n, why: D.fail }); ctx.next(); return; }
    if (D.lost || !validOpp(L, p, q) || !q.ball) { D.why = D.lost || 'ball gone'; ctx.next(); return; }
    if (D.R && D.R.state !== 'live') { D.why = 'reservation ' + (D.R.why || 'ended'); ctx.next(); return; }
    if (D.again && !D.C) { D.again = false; lockWheel(ctx); }
  },
  resolve(ctx) {
    const p = ctx.p, D = ctx.data;
    const why = D.why || 'time';
    lockStop(ctx, why);
    ctx.emit('genius:lock', { stage: 'end', at: at(p), victim: D.q, n: D.n, why });
    return { ok: D.n > 0 || !!D.grabbed, reason: D.n > 0 || D.grabbed ? null : why, result: { hits: D.n, why } };
  },
  end(ctx) { lockStop(ctx, 'end'); },
});

// ================================================================ V on ball: SLOW IQ
// the ball goes low through the defender's legs (a self-pass: reserved, nobody else can take it), he is stunned as it
// passes him, Genius steps round his shoulder and runs onto it; caught, the dribble charges are full again
const IQ_PH = [['read', SLOWIQ.read], ['tunnel', SLOWIQ.window], ['after', SLOWIQ.after]];
registerAbility({
  id: IDS.slowIq, name: 'SLOW IQ', kind: 'base', cooldown: SLOWIQ.cooldown, icon: ICONS.slowIq,
  ai: { cat: 'move', risk: 0.2, dist: SLOWIQ.range },
  desc: 'With the ball, a defender in front: nutmeg him - the ball goes through his legs, he is stunned, you run round and collect it with your dribbles restored.',
  requires: { airborne: false },
  target: { kind: 'none' },
  phases: IQ_PH,
  commitAt: 'read', resolveAt: { phase: 'after', at: 0 },
  cancelOn: ['stun', 'dead'],
  whiff: 'full',
  copy: { ok: true, why: 'a reserved self-pass and a carried run', followups: 'none' },
  check(ctx) {
    if (!ctx.p.ball) return TOAST.noBall;
    if (!playOf(ctx.layer)) return NEEDS_PLAY;
    if (!iqTarget(ctx.layer, ctx.p, ctx.intent || {})) return TOAST.noFront;
    if (busyMove(ctx.p)) return 'busy';
    return slotBusy(ctx);
  },
  start(ctx) {
    const L = ctx.layer, E = ctx.engine, p = ctx.p, D = ctx.data;
    D.q = iqTarget(L, p, ctx.intent || {}); D.from = at(p);
    D.F = unit(D.q.pos.x - p.pos.x, D.q.pos.y - p.pos.y);
    // his step goes round the shoulder with more court beyond it
    const sides = [1, -1].map((s) => { const R = { x: -D.F.y * s, y: D.F.x * s }, e = E.clampToBounds(D.q.pos.x + R.x * SLOWIQ.side, D.q.pos.y + R.y * SLOWIQ.side, 1.5); return { s, R, room: D2(e, D.q.pos) }; });
    D.side = sides[0].room >= sides[1].room - 1e-9 ? sides[0] : sides[1];
    p.vel.x = 0; p.vel.y = 0; faceBody(p, angOf(D.F));
    occupy(ctx, IQ_PH.slice(0, 2), { protect: IFRAMES(['read']), move: 'locked' });
    ctx.onEnd(() => stopDash(D, 'dash', 'end'));
    ctx.emit('genius:iq', { stage: 'read', at: at(p), victim: D.q, to: at(D.q), dir: D.F });
  },
  enter: {
    tunnel(ctx) {
      const L = ctx.layer, p = ctx.p, D = ctx.data, pl = playOf(L), q = D.q;
      if (!p.ball) { D.missed = 'no ball'; return; }
      const S = pl.aerial.selfPass(p, {
        vel: { vx: D.F.x * SLOWIQ.tossSpeed, vy: D.F.y * SLOWIQ.tossSpeed, vz: SLOWIQ.tossVz },
        catch: { zMin: -2, zMax: SLOWIQ.catchZ, r: SLOWIQ.catchR, window: SLOWIQ.window, delay: 0.3, descending: false },
        kind: IDS.slowIq, source: IDS.slowIq, allow: [], allowAbilities: [IDS.slowIq],
        onCatch: (e) => { if (!D.caught) D.caught = { at: e.at, t: L.now() }; },
        onMiss: (why) => { if (!D.caught) D.missed = why || 'missed'; },
      });
      if (!S?.ok) { D.missed = S?.reason || 'no toss'; return; }
      D.ball = S.ball || null;
      D.tHit = ctx.t + Math.max(0.05, (D2(p.pos, q.pos) - 0.4) / SLOWIQ.tossSpeed);
      // the step round him (no ball in his hands now)
      dashLeg(ctx, { dir: unit(D.F.x * 0.55 + D.side.R.x, D.F.y * 0.55 + D.side.R.y), dist: SLOWIQ.side, dur: SLOWIQ.sideDur, ball: 'none', face: angOf(D.F) });
      D.nextChase = ctx.t + SLOWIQ.sideDur;
      ctx.emit('genius:iq', { stage: 'tunnel', at: at(p), victim: q, to: at(q), dir: D.F, side: D.side.s, speed: SLOWIQ.tossSpeed });
    },
  },
  step(ctx) {
    const L = ctx.layer, E = ctx.engine, p = ctx.p, D = ctx.data, pl = playOf(L), q = D.q;
    if (ctx.phase !== 'tunnel') return;
    if (D.caught || D.missed) { ctx.next(); return; }
    // the stun when the ball reaches him (his own i-frames refuse it)
    if (!D.stunned && D.tHit != null && ctx.t >= D.tHit) {
      D.stunned = true;
      const ok = validOpp(L, p, q) && !q.down && !refusedBy(pl, q) && !!E.stun(q, SLOWIQ.stun, { by: p, source: IDS.slowIq, name: 'SLOW IQ', id: STATUS.nutmeg });
      ctx.emit('genius:iq', { stage: ok ? 'stun' : 'refused', at: at(p), victim: q, to: at(q), ball: D.ball ? { x: D.ball.x, y: D.ball.y } : null });
    }
    // then he runs onto the ball (where it will be a moment from now)
    const b = D.ball && !D.ball.heldBy ? D.ball : null;
    if (b && ctx.t >= D.nextChase - 1e-9) {
      D.nextChase = ctx.t + 0.06;
      const ax = b.x + (b.vx || 0) * 0.1, ay = b.y + (b.vy || 0) * 0.1, d = Math.hypot(ax - p.pos.x, ay - p.pos.y);
      if (d > 0.4) dashLeg(ctx, { dir: unit(ax - p.pos.x, ay - p.pos.y), dist: Math.min(d, SLOWIQ.chase * 0.08), dur: 0.08, ball: 'none', face: angOf(D.F) });
    }
  },
  resolve(ctx) {
    const L = ctx.layer, p = ctx.p, D = ctx.data, pl = playOf(L);
    stopDash(D, 'dash', 'after');
    release(ctx, 'after');
    if (!D.caught || !p.ball) { ctx.emit('genius:iq', { stage: 'miss', at: at(p), why: D.missed || 'not caught' }); return { ok: false, reason: D.missed || 'not caught' }; }
    // the dribbles come back (the documented regeneration: all of them)
    const c = pl.dribble?.charges?.(p);
    if (c) pl.dribble.set(p, c.max);
    ctx.emit('genius:iq', { stage: 'catch', at: at(p), victim: D.q, n: c?.max ?? null });
    return { ok: true, result: { charges: c?.max ?? null } };
  },
  end(ctx) { release(ctx, 'end'); },
});

// ================================================================ V off ball: SCREEN
// rooted, a hexagonal shield: the polygon drawn is the polygon tested (inHex with a body's radius); an opponent who
// touches it is knocked back out of it and stunned, once each; the speed boost comes after (he can't move during it)
const SCR_PH = [['raise', SCREEN.raise], ['hold', SCREEN.dur], ['drop', 0.1]];
const BODY_R = 0.9;
registerAbility({
  id: IDS.screen, name: 'SCREEN', kind: 'base', cooldown: SCREEN.cooldown, icon: ICONS.screen,
  ai: { cat: 'defense', risk: 0.1, dist: SCREEN.r },
  desc: 'Without the ball: plant a shield. Anyone who touches it is knocked back and stunned. You cannot move while it stands; after it, a speed boost.',
  requires: { airborne: false },
  target: { kind: 'none' },
  phases: SCR_PH,
  commitAt: 'raise', resolveAt: { phase: 'drop', at: 0 },
  cancelOn: ['stun', 'dead'],
  whiff: 'full',
  copy: { ok: true, why: 'a fixed shield volume and the shared knockback', followups: 'none' },
  check(ctx) {
    if (ctx.p.ball) return TOAST.withBall;
    if (!playOf(ctx.layer)) return NEEDS_PLAY;
    if (busyMove(ctx.p)) return 'busy';
    return slotBusy(ctx);
  },
  start(ctx) {
    const p = ctx.p, D = ctx.data;
    D.c = at(p); D.rot = (p.bodyFacing ?? p.facing ?? 0) + Math.PI / 6; D.hit = new Set();
    p.vel.x = 0; p.vel.y = 0;
    occupy(ctx, SCR_PH.slice(0, 2), { move: 'locked' });
    ctx.emit('genius:screen', { stage: 'raise', at: D.c, r: SCREEN.r, rot: D.rot, dur: SCREEN.raise + SCREEN.dur });
  },
  step(ctx) {
    const L = ctx.layer, p = ctx.p, D = ctx.data, pl = playOf(L);
    if (ctx.phase !== 'hold' && !(ctx.phase === 'raise' && ctx.phaseT >= SCREEN.raise * 0.5)) return;
    p.vel.x = 0; p.vel.y = 0;
    for (const q of L.engine.opponentsOf(p)) {
      if (D.hit.has(q) || !validOpp(L, p, q) || q.down || !inHex(q.pos, D.c, SCREEN.r, D.rot, BODY_R)) continue;
      D.hit.add(q);
      if (refusedBy(pl, q)) { ctx.emit('genius:screen', { stage: 'refused', at: at(q), victim: q }); continue; }
      const u = unit(q.pos.x - D.c.x, q.pos.y - D.c.y), to = L.engine.clampToBounds(D.c.x + u.x * (SCREEN.r + SCREEN.push), D.c.y + u.y * (SCREEN.r + SCREEN.push), 1);
      const ok = fell(L, p, q, { tier: 'medium', dir: u, dur: SCREEN.stun, to: { x: to.x, y: to.y }, source: IDS.screen });
      ctx.emit('genius:screen', { stage: ok ? 'contact' : 'refused', at: { x: D.c.x + u.x * SCREEN.r, y: D.c.y + u.y * SCREEN.r }, victim: q, to: at(q), dir: u });
    }
  },
  resolve(ctx) {
    const L = ctx.layer, p = ctx.p, D = ctx.data;
    release(ctx, 'drop');
    playOf(L)?.mods?.apply?.(p, { family: STATUS.screenBoost, by: p, source: IDS.screen, dur: SCREEN.boostDur, name: 'SCREEN', show: true, caps: { 'move.run': { mul: SCREEN.boost }, 'move.ballRun': { mul: SCREEN.boost } } });
    ctx.emit('genius:screen', { stage: 'drop', at: D.c, hits: D.hit.size, boost: SCREEN.boostDur });
    return { ok: true, result: { hits: D.hit.size } };
  },
  end(ctx) { release(ctx, 'end'); },
});

// ================================================================ C (awakened): DISABLE (once, 15 s)
// a team-scoped suppression: every opponent's C, V and B slots (scope 'slot': whatever that slot holds, by ball or
// awakened) refused for the rest of the 15 s; checked every DISABLE.tick so a slot that changes is caught. Nothing is
// deleted, no cooldown is reset; Awakenings, Zones, passives, already running moves and ordinary basketball (dribble,
// shot, pass, steal, block) are untouched. A HUD status 'DISABLED' on each. Genius: faster run and dribble
const DIS_SLOTS = ['a1', 'a2', 'a3'];
function disableTick(ctx) {
  const L = ctx.layer, p = ctx.p, D = ctx.data, left = D.until - L.now();
  if (left <= 0.02) return;
  for (const q of L.engine.opponentsOf(p)) {
    if (!validOpp(L, p, q)) continue;
    const key = q.anime?.key ?? q.name;
    let fresh = false;
    for (const s of DIS_SLOTS) {
      const k = `${key}:${s}`;
      if (D.locks.has(k)) continue;
      const id = L.abilities.current(q, s);
      if (!id) continue;
      const e = L.abilities.suppress(q, id, { by: p, source: IDS.disable, dur: left, scope: 'slot' });
      if (e) { D.locks.add(k); fresh = true; }
    }
    if (!D.who.has(q)) {
      D.who.add(q);
      L.status.apply(q, { id: STATUS.disabled, name: 'DISABLED', cat: 'debuff', show: true, dur: left, stack: 'refresh', source: IDS.disable, by: p });
    }
    if (fresh) ctx.emit('genius:disable', { stage: 'lock', at: at(q), victim: q });
  }
}
registerAbility({
  id: IDS.disable, name: 'DISABLE', kind: 'ultimate', cooldown: 0, uses: DISABLE.uses, icon: ICONS.disable,
  ai: { cat: 'control', risk: 0.05 },
  desc: 'Awakened, once: for 15 seconds the court becomes a grid - the other team\'s abilities are disabled and you move and dribble faster.',
  requires: { airborne: false },
  target: { kind: 'none' },
  phases: [['cast', DISABLE.cast], ['grid', DISABLE.dur]],
  commitAt: 'cast', resolveAt: { phase: 'grid', at: 0 },
  cancelOn: ['dead'],
  overlap: true,
  whiff: 'full',
  copy: { ok: false, why: 'an awakened, once-only move' },
  check(ctx) { return playOf(ctx.layer) ? null : NEEDS_PLAY; },
  start(ctx) {
    // he leaves / his sources are cleaned up: the grid goes with them
    on(ctx, 'source:cleanup', (e) => { if (e.who === ctx.p && !ctx.run.done) ctx.layer.abilities.cancelRun(ctx.run, e.why || 'cleanup'); });
    ctx.emit('genius:disable', { stage: 'cast', at: at(ctx.p), dur: DISABLE.dur });
  },
  resolve(ctx) {
    const L = ctx.layer, p = ctx.p, D = ctx.data;
    D.until = L.now() + DISABLE.dur; D.locks = new Set(); D.who = new Set(); D.next = 0;
    playOf(L)?.mods?.apply?.(p, { family: STATUS.disableRun, by: p, source: IDS.disable, dur: DISABLE.dur, name: 'DISABLE', show: false, caps: { 'move.run': { mul: DISABLE.run }, 'move.ballRun': { mul: DISABLE.run }, 'dribble.speedMul': { mul: DISABLE.dribble } } });
    disableTick(ctx);
    D.next = ctx.t + DISABLE.tick;
    ctx.emit('genius:disable', { stage: 'on', at: at(p), until: D.until, dur: DISABLE.dur, victims: [...D.who] });
    return { ok: true, result: { victims: D.who.size } };
  },
  step(ctx) {
    const D = ctx.data;
    if (ctx.phase !== 'grid' || !D.locks) return;
    if (ctx.t >= D.next - 1e-9) { D.next = ctx.t + DISABLE.tick; disableTick(ctx); }
  },
  end(ctx, why) {
    const L = ctx.layer, p = ctx.p, D = ctx.data;
    if (!D.locks) return;
    L.abilities.clearSuppressions({ by: p, source: IDS.disable }, 'expired');
    for (const q of D.who) L.status.clear(q, (s) => s.id === STATUS.disabled && s.by === p, 'expired');
    playOf(L)?.mods?.remove?.(p, STATUS.disableRun, p);
    ctx.emit('genius:disable', { stage: 'off', at: at(p), why });
    D.locks = null;
  },
});

// ================================================================ B (awakened): DECLINE (once)
// one reservation holds Genius, the holder and the ball: the read (the lines go to the holder's teammates - positions
// anyone can see), the holder's throw (to his nearest teammate; alone, along his attack), Genius cuts into the lane, the
// ball is pulled to him, he runs past the thrower. The ball changes hands once
const DEC_PH = [['read', DECLINE.read], ['throw', 0.05], ['cut', DECLINE.dash], ['take', 0.05], ['past', DECLINE.pastDur]];
registerAbility({
  id: IDS.decline, name: 'DECLINE', kind: 'ultimate', cooldown: 0, uses: DECLINE.uses, icon: ICONS.decline,
  ai: { cat: 'steal', risk: 0.05 },
  desc: 'Awakened, once, on an enemy ball carrier in range: read his throw, pull the ball out of the air and run past him.',
  requires: { airborne: false },
  target: { kind: 'none' },
  phases: DEC_PH,
  commitAt: 'read', resolveAt: { phase: 'take', at: 0 },
  cancelOn: ['dead'],
  whiff: 'full',
  interruptible: false,
  copy: { ok: false, why: 'an awakened, once-only move' },
  check(ctx) {
    if (ctx.p.ball) return TOAST.withBall;
    if (!playOf(ctx.layer)) return NEEDS_PLAY;
    const h = enemyHolder(ctx.layer, ctx.p, DECLINE.range);
    if (!h.q) return h.why;
    return slotBusy(ctx);
  },
  start(ctx) {
    const L = ctx.layer, E = ctx.engine, p = ctx.p, D = ctx.data, pl = playOf(L);
    const q = enemyHolder(L, p, DECLINE.range).q;
    D.q = q; D.from = at(p);
    const total = DEC_PH.reduce((s, [, d]) => s + d, 0);
    const t = pl.reserve.take({ by: p, who: [q], ball: true, kind: IDS.decline, dur: total + 0.4, cancelOn: ['leave', 'dead', 'score'] });
    D.R = t.ok ? t.R : null;
    if (D.R) { D.R.steer(q, { dir: { x: 0, y: 0 } }); ctx.onEnd(() => { if (D.R?.state === 'live') { D.R.steer(q, null); D.R.end('end'); } }); }
    // the options anyone can see: his teammates (nearest first), else along his attack
    D.mates = E.teammatesOf(q).filter((m) => m !== q && validMate(L, q, m) && !m.down).sort((a, b) => D2(a.pos, q.pos) - D2(b.pos, q.pos) || (a.name < b.name ? -1 : 1));
    const h = E.attackHoop(q), c = h ? rimOf(h) : null;
    D.fwd = c ? unit(c.x - q.pos.x, c.y - q.pos.y) : unit(p.pos.x - q.pos.x, p.pos.y - q.pos.y);
    p.vel.x = 0; p.vel.y = 0; faceBody(p, Math.atan2(q.pos.y - p.pos.y, q.pos.x - p.pos.x));
    occupy(ctx, DEC_PH.slice(0, 4), { protect: IFRAMES(['read', 'throw', 'cut']), move: 'locked' });
    ctx.onEnd(() => stopDash(D, 'dash', 'end'));
    const opts = D.mates.slice(0, 3).map((m) => at(m));
    opts.push({ x: q.pos.x + D.fwd.x * 14, y: q.pos.y + D.fwd.y * 14 });
    ctx.emit('genius:decline', { stage: 'read', at: at(p), victim: q, to: at(q), options: opts, reserved: !!D.R });
  },
  enter: {
    throw(ctx) {
      const L = ctx.layer, p = ctx.p, D = ctx.data, pl = playOf(L), q = D.q;
      if (!q.ball) { D.missed = 'no ball'; return; }
      const m = D.mates[0] || null;
      const spec = { speed: DECLINE.throwSpeed, category: PASS_CAT.ORDINARY, track: true, style: 'decline' };
      const r = D.R?.state === 'live'
        ? (m ? D.R.throw(q, { ...spec, to: m, maxT: D2(q.pos, m.pos) / DECLINE.throwSpeed + 1 }) : D.R.throw(q, { ...spec, aim: angOf(D.fwd), maxT: 2 }))
        : null;
      if (!r?.ok) { D.missed = r?.reason || 'no throw'; return; }
      D.ball = r.ball;
      D.lane = { from: at(q), to: m ? at(m) : { x: q.pos.x + D.fwd.x * 14, y: q.pos.y + D.fwd.y * 14 } };
      ctx.emit('genius:decline', { stage: 'throw', at: at(p), victim: q, from: D.lane.from, to: D.lane.to, mate: m });
    },
    cut(ctx) {
      const p = ctx.p, D = ctx.data;
      if (!D.lane) return;
      const M = { x: D.lane.from.x + (D.lane.to.x - D.lane.from.x) * DECLINE.cut, y: D.lane.from.y + (D.lane.to.y - D.lane.from.y) * DECLINE.cut };
      const v = { x: M.x - p.pos.x, y: M.y - p.pos.y }, d = Math.hypot(v.x, v.y);
      D.meet = M;
      dashLeg(ctx, { dir: unit(v.x, v.y), dist: Math.max(0, d - 0.5), dur: DECLINE.dash, ball: 'none', face: angOf(unit(v.x, v.y)) });
      ctx.emit('genius:decline', { stage: 'cut', at: at(p), victim: D.q, to: M });
    },
  },
  resolve(ctx) {
    const L = ctx.layer, E = ctx.engine, p = ctx.p, D = ctx.data, pl = playOf(L), q = D.q;
    stopDash(D, 'dash', 'take');
    release(ctx, 'take');
    if (D.missed || !D.ball) { ctx.emit('genius:decline', { stage: 'miss', at: at(p), why: D.missed || 'no throw' }); return { ok: false, reason: D.missed || 'no throw', end: true }; }
    // the ball is attracted from where it flies now (the pull is a short reach, never across the court)
    const b = D.ball, far = b.heldBy ? Infinity : Math.hypot(b.x - p.pos.x, b.y - p.pos.y);
    let took = false;
    if (far <= DECLINE.pull + 6) {
      const r = D.R?.state === 'live' ? D.R.transfer(null, p, 'intercept', { force: true, anyPhase: true }) : pl.ball.transfer(null, p, 'intercept', { force: true, anyPhase: true });
      took = !!r?.ok && !!p.ball;
    }
    if (D.R?.state === 'live') { D.R.steer(q, null); D.R.end(took ? 'declined' : 'missed'); }
    if (took && validOpp(L, p, q) && !q.down) E.stun(q, DECLINE.holderStun, { by: p, source: IDS.decline, name: 'DECLINE', id: STATUS.declined });
    ctx.emit('genius:decline', { stage: took ? 'take' : 'miss', at: at(p), victim: q, from: { x: b.x, y: b.y }, why: took ? null : 'out of reach' });
    return { ok: took, reason: took ? null : 'out of reach', result: { took } };
  },
  step(ctx) {
    const D = ctx.data;
    if (ctx.phase === 'past' && !D.pastGo) {
      D.pastGo = true;
      const p = ctx.p, q = D.q;
      if (!p.ball || !q?.pos) return;
      // past him: from where Genius stands, beyond the thrower toward the hoop Genius attacks
      const h = ctx.engine.attackHoop(p), c = h ? rimOf(h) : null, v = c ? unit(c.x - p.pos.x, c.y - p.pos.y) : unit(q.pos.x - p.pos.x, q.pos.y - p.pos.y);
      dashLeg(ctx, { dir: v, dist: DECLINE.past, dur: DECLINE.pastDur, ball: 'carry', face: angOf(v) });
      ctx.emit('genius:decline', { stage: 'past', at: at(p), victim: q, dir: v });
    }
  },
  end(ctx) { release(ctx, 'end'); const D = ctx.data; if (D.R?.state === 'live') { D.R.steer(D.q, null); D.R.end('end'); } },
});

// ================================================================ T: Zone CONTROL
// the pass counter: the plain enhanced passes (never protected, cinematic or uninterruptible ones)
const COUNTER = { ordinary: true, enhanced: true, resistOrdinaryIntercept: true, protected: false, cinematic: false, uninterruptible: false };
const zoneOffs = new WeakMap();
const fakeOn = (q) => !!q?.play?.runs?.find((r) => r.id === ACT.PUMP_FAKE && !r.done && r.phases[r.i]?.[0] === 'fake');
registerZone({
  id: IDS.zone, name: 'CONTROL', style: ID, dur: ZONE.dur,
  blurb: 'Pump fakes stealable and highlighted, plain enhanced passes catchable, larger block range, faster dribble after a steal.',
  components: [
    { id: 'fake', kind: 'general', tag: 'steal', text: 'Pump fakes can be stolen (and are highlighted)' },
    { id: 'pass', kind: 'general', tag: 'pass', text: 'Some unblockable passes become catchable' },
    { id: 'block', kind: 'general', tag: 'block', text: 'Larger block range' },
    { id: 'rush', kind: 'general', tag: 'dribble', text: 'Faster dribbling after a steal' },
  ],
  start(ctx) {
    const L = ctx.layer, p = ctx.p, pl = playOf(L);
    pl?.pass?.registerCounter?.(IDS.zone, COUNTER);
    pl?.mods?.apply?.(p, { family: STATUS.zone, by: p, source: IDS.zone, dur: ctx.left, name: 'CONTROL', show: false, caps: { 'block.r': { mul: ZONE.blockR } } });
    const offs = [];
    if (pl) {
      // a fake by an opponent: highlighted for him (presentation reads the event)
      offs.push(L.bus.on(EV.FAKE, (e) => { if (e.who && validOpp(L, p, e.who)) L.bus.emit('genius:control', { who: p, stage: 'fake', at: at(e.who), victim: e.who }); }));
      // his ordinary steal refused by a fake's i-frames: the Zone takes it through (an ability steal piercing i-frames;
      // dribble frames still ankle-break him)
      offs.push(L.bus.on(EV.STEAL, (e) => {
        if (e.who !== p || e.ability || e.result !== 'refused' || !e.target || !fakeOn(e.target) || !validOpp(L, p, e.target)) return;
        const r = pl.steal.resolveAbility(p, e.target, { pierce: [PROT_KIND.IFRAME] });
        L.bus.emit('genius:control', { who: p, stage: r?.ok ? 'fakeSteal' : 'refused', at: at(p), victim: e.target });
      }));
      // a steal: faster dribbling for a while
      offs.push(L.bus.on(EV.TRANSFER, (e) => {
        if (e.who !== p || !(e.how === 'steal' || e.how === 'intercept' || e.how === 'interceptAbility')) return;
        pl.mods.apply(p, { family: STATUS.stealRush, by: p, source: IDS.zone, dur: ZONE.stealDur, name: 'CONTROL', show: true, caps: { 'dribble.speedMul': { mul: ZONE.stealDribble } } });
        L.bus.emit('genius:control', { who: p, stage: 'rush', at: at(p), dur: ZONE.stealDur });
      }));
    }
    zoneOffs.set(p, offs);
    L.bus.emit('genius:control', { who: p, stage: 'on', at: at(p), dur: ctx.left });
  },
  // jumping, he may take a plain enhanced pass of the other team (the counter's category table decides)
  step(ctx, h) {
    const L = ctx.layer, p = ctx.p, pl = playOf(L);
    if (!pl || p.ball || p.grounded !== false) return;
    const F = pl.ball.flight?.();
    if (!F || F.done || !F.by || !validOpp(L, p, F.by)) return;
    const claim = pl.pass.interceptRule(p, F, { counter: IDS.zone, h: h || 1 / 120 });
    if (claim && claim.apply() !== false && p.ball) L.bus.emit('genius:control', { who: p, stage: 'pick', at: at(p), victim: F.by });
  },
  end(ctx) {
    const L = ctx.layer, p = ctx.p, pl = playOf(L);
    for (const o of zoneOffs.get(p) || []) o();
    zoneOffs.delete(p);
    pl?.mods?.remove?.(p, STATUS.zone, p);
    pl?.mods?.remove?.(p, STATUS.stealRush, p);
    L.bus.emit('genius:control', { who: p, stage: 'off', at: at(p) });
  },
});

// ================================================================ the Style
registerStyle({
  id: ID, name: 'GENIUS', title: 'Impossible!', rarity: 'limited', limited: true,
  desc: 'A reader of the game (Basketball: Zero Genius). A charged pass that knocks back what it passes through, a tracking lock with a timing wheel, a nutmeg that restores his dribbles, a shield; awakened, the other team\'s abilities switched off and a read throw taken out of the air.',
  blurb: 'Every move predicted before it starts.',
  palette: PALETTE,
  passive: null,
  slots: { a1: { onBall: IDS.targetPass, offBall: IDS.lockdownTarget }, a2: { onBall: IDS.slowIq, offBall: IDS.screen } },
  moves: [['C', 'TARGET PASS (ball) / LOCKDOWN TARGET (no ball)'], ['V', 'SLOW IQ (ball) / SCREEN (no ball)'], ['G', AWAKEN.name], ['C', 'DISABLE (awakened, once)'], ['B', 'DECLINE (awakened, once)'], ['T', 'CONTROL']],
  zoneInfo: [{ id: IDS.zone, name: 'CONTROL', blurb: 'Pump fakes stealable, more block range, a dribble rush after steals.' }],
  zones: [IDS.zone],
  awakening: {
    id: IDS.awaken, name: AWAKEN.name, dur: AWAKEN.dur, endOnSpent: false, hold: AWAKEN.hold,
    slots: { a1: IDS.disable, a3: IDS.decline }, cine: IDS.cine,
    start(ctx) { ctx.emit('genius:awaken', { stage: 'start', at: at(ctx.p), tick: tick(ctx.layer) }); },
    end(ctx, why) { ctx.emit('genius:awaken', { stage: 'end', at: at(ctx.p), why }); },
  },
  ai: AI,
  dev: {
    draw(c, p, layer, PPF) {
      const dot = (x, y, col) => { c.fillStyle = col; c.fillRect(Math.round(x * PPF), Math.round(y * PPF), 1, 1); };
      for (const v of hexCorners(at(p), SCREEN.r, (p.bodyFacing ?? 0) + Math.PI / 6)) dot(v.x, v.y, PALETTE.main);
    },
  },
});

// ---------------------------------------------------------------- presentation (the page only)
export async function install(anime) {
  const [{ installFx }, { installSfx }, { installCine }] = await Promise.all([import('./fx.js'), import('./sfx.js'), import('./cine.js')]);
  installSfx(anime);
  installCine(anime);
  return installFx(anime);
}
export { AI };
