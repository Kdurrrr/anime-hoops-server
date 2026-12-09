// DEALER (request 12 §20; docs/anime/dealer.md). Gameplay only: registers the Style, its abilities and its Zone on
// import, headless-safe (no DOM, no canvas). install(anime) loads the presentation (fx.js, sfx.js, cine.js); the live
// cinematic (live.js) is registered here at load. Deception, cards and elastic energy: elegant, never casino-loud.
// The real customised player animates every move; cards are plain pixel rectangles drawn by fx.js.
//
//   C (with ball)  dealer.falseDeal     FALSE DEAL: a forward threat, then the ball pulled back (a backward dribble,
//                                       separation); unlocks C High Stakes and V No-Look Deal
//   C follow-up    dealer.highStakes    HIGH STAKES: from the 3-point line, a long spinning windup, the rise and a
//                                       very high arc (own odds, blockable - the windup is the counterplay)
//   V follow-up    dealer.noLookDeal    NO-LOOK DEAL: an instant pass to the closest teammate that cannot be
//                                       intercepted; his body stays turned away
//   V (with ball)  dealer.deckBreak     DECK BREAK: forward, back, forward again, a side step, and a card flies at the
//                                       nearest opponent (a real flight): he is stunned
//   V (no ball)    dealer.blinkDeal     BLINK DEAL: a short dash; a holder within reach of the path is stolen from
//                                       (the steal rules: protection, the ankle counter), a pass in flight snatched
//   G              POKER                the Awakening (with the ball); 2.9 s live cinematic
//   C (awakened)   dealer.finalCut      FINAL CUT (once): from the 3-point line with a defender in front, a shot that
//                                       stays tied to his hand by an elastic (play.tether 'elastic'). Blocked: the
//                                       elastic stretches, he pulls, and the ball goes back to the rim from where it
//                                       was (no second block); not blocked: it goes in
//   B (awakened)   dealer.cardFlick     CARD FLICK (once): cards fly at the enemy holder on his own half: he is
//                                       knocked down and the ball is Dealer's
//   T              dealer.wildcard      WILDCARD: a card drawn by the sim (seeded), 50/50 - JOKER: opponents slowed;
//                                       ACE: his shooting range to half court. Never both
// No per-athlete Style record: the kit works borrowed. Every outcome emits 'dealer:*' bus events with exact positions;
// fx / sfx / cine draw from them.
import { registerStyle, registerZone } from '../../core/style.js';
import { registerAbility } from '../../core/ability.js';
import { EV, PROT, PROT_KIND, PASS_CAT } from '../../play/contracts.js';
import { rimOf, faceBody, airborne, solveFlight } from '../../play/shoot.js';
import { G } from '../../../mathx.js';
import { COURT } from '../../../config.js';
import { registerLiveScript } from '../../live/scripts/index.js';
import { ID, IDS, PALETTE, TOAST, FALSE, HIGH, NOLOOK, DECK, BLINK, AWAKEN, CUT, FLICK, ZONE, STATUS } from './config.js';
import { playOf, slotId, slotBusy, occupy, release } from './play.js';
import { unit, D2, at, aimOf, moveDir, angleBetween } from './court.js';
import { ICONS } from './icons.js';
import { AI } from './ai.js';
import LIVE from './live.js';
import { moveBusy } from '../../core/moves.js';

registerLiveScript(LIVE, [IDS.cine]);

const SUB = 1 / 120;                     // the sim substep: the swept test of a pass through Blink Deal's reach
const tick = (L) => Math.round(L.now() * 60);
const validOpp = (L, p, q) => !!q && q !== p && q.anime?.layer === L && L.engine.inPlay(q) && !L.engine.sameTeam(p, q);
const validMate = (L, p, q) => !!q && q !== p && q.anime?.layer === L && L.engine.inPlay(q) && L.engine.sameTeam(p, q);
const busyMove = (p) => moveBusy(p);   // (request 14 F-G: core/moves.js)
const on = (ctx, ev, fn) => { const off = ctx.bus.on(ev, fn); ctx.onEnd(off); return off; };
const stopDash = (D, k = 'dash', why = 'stop') => { const h = D[k]; if (h && !h.done) h.stop?.(why); D[k] = null; };
const NEEDS_PLAY = 'needs the play layer';
const IFRAMES = (phases) => phases.flatMap((ph) => [[PROT.STEAL, PROT_KIND.IFRAME, ph], [PROT.STEAL_ABILITY, PROT_KIND.IFRAME, ph]]);
const DRIBBLE = (phases) => phases.flatMap((ph) => [[PROT.STEAL, PROT_KIND.DRIBBLE, ph], [PROT.STEAL_ABILITY, PROT_KIND.DRIBBLE, ph]]);
const rimC = (E, p) => { const h = E.attackHoop(p); return h ? rimOf(h) : null; };
const hoopD = (E, p) => { const r = rimC(E, p); return r ? Math.hypot(r.x - p.pos.x, r.y - p.pos.y) : Infinity; };
const toRim = (E, p) => { const r = rimC(E, p); return r ? unit(r.x - p.pos.x, r.y - p.pos.y) : unit(Math.cos(p.bodyFacing ?? 0), Math.sin(p.bodyFacing ?? 0)); };
const angOf = (v) => Math.atan2(v.y, v.x);
const hopV = (h) => Math.sqrt(2 * G * Math.max(0.1, h));
const otherSlot = (slot) => (slot === 'a1' ? 'a2' : 'a1');
const ptOf = (b) => (b ? { x: b.x, y: b.y, z: b.z || 0 } : null);

// a cinematic's (or an ability's) i-frames refuse a knockdown or a stun
function refusedBy(pl, q) {
  if (!pl) return false;
  const w = pl.protect.has(q, PROT.CINE) || pl.protect.has(q, PROT.BALL) || pl.protect.has(q, PROT.STEAL_ABILITY);
  return !!w && w.kind === PROT_KIND.IFRAME;
}
function fell(L, by, q, { tier = 'medium', dir, dur, source }) {
  const pl = playOf(L);
  if (pl?.ragdoll?.hit) return !!pl.ragdoll.hit(q, { by, tier, dir, dur, seed: tick(L) })?.ok;
  return !!L.engine.knockdown(q, dur, dir, { by, source, name: 'DEALER', ankle: false });
}
function dashLeg(ctx, { dir, dist, dur, ball = 'carry', face = null, plant = false }) {
  const pl = playOf(ctx.layer), D = ctx.data, p = ctx.p;
  stopDash(D, 'dash', 'next');
  const end = ctx.engine.clampToBounds(p.pos.x + dir.x * dist, p.pos.y + dir.y * dist, 1.5), d = Math.hypot(end.x - p.pos.x, end.y - p.pos.y);
  if (d <= 0.05) return null;
  const u = unit(end.x - p.pos.x, end.y - p.pos.y);
  const r = pl ? pl.move.dash(p, { dir: u, dist: d, dur, speed: d / Math.max(0.05, dur), ball, plant, act: slotId(ctx.ab.id), face: face ?? undefined })
    : ctx.engine.drive(p, { dir: u, dist: d, speed: d / Math.max(0.05, dur), dur, ball });
  D.dash = r?.ok ? r.handle : null;
  return D.dash;
}
// a shot of the Style's own: an engine launch from R (a rec the world judges and the match scores at `from`), made
// or aimed beside the rim, the flight protected as asked
function launchShot(ctx, { R, from, made, entrySlope, flightMin, missBy = 2, protect = [], kind, pts = null }) {
  const p = ctx.p, pl = playOf(ctx.layer), E = ctx.engine, h = E.attackHoop(p), c = rimOf(h);
  const f = Math.atan2(c.y - R.y, c.x - R.x);
  let T = { x: c.x, y: c.y, z: c.z };
  if (!made) { const s = pl.rng(p, kind + '.miss').next() < 0.5 ? -1 : 1; T = { x: c.x - Math.cos(f) * missBy * 0.4 - Math.sin(f) * s * missBy, y: c.y - Math.sin(f) * missBy * 0.4 + Math.cos(f) * s * missBy, z: c.z }; }
  const Dh = Math.hypot(T.x - R.x, T.y - R.y);
  const tau = Math.max(flightMin, Math.sqrt((2 * Math.max(0.5, entrySlope * Dh + (T.z - R.z))) / G));
  const v = solveFlight(R, T, tau, h);
  const u = unit(c.x - from.x, c.y - from.y);
  const rec = {
    hoop: h, dir: { x: u.x || 1, y: u.y }, from: { x: from.x, y: from.y }, D: +Math.hypot(c.x - from.x, c.y - from.y).toFixed(1), pts: 2, cat: kind, tech: 'anime ' + kind, anime: kind, t: p.time,
    play: { kind, tau, flightT: v.t, solveErr: v.err, ability: kind, intended: made, why: kind, odds: null },
  };
  // the points by where HE released it (the match stamps 2 or 3 at that spot)
  try { pl.match?.noteRelease?.(p, { rec, x: from.x, y: from.y, hoop: h }); } catch (e) { pl.report?.(e, kind + ' noteRelease'); }
  if (rec.matchPts != null) rec.pts = rec.matchPts;
  if (pts != null) rec.pts = pts;
  rec.three = rec.pts === 3;
  const L = { x: R.x, y: R.y, z: R.z, vx: v.vx, vy: v.vy, vz: v.vz, w: { x: 0, y: 0, z: 0 }, rec };
  const r = pl.ball.release(p, 'shot', { launch: L, hoop: h, scoreRef: rec.pts, protect });
  if (r?.ok) pl.shoot?.track?.(rec);
  return { ...r, rec, rim: { x: c.x, y: c.y, z: c.z }, tau };
}
// what ability block volumes (and jumping blockers' sources) may meet: the held ball in the named phases, then the
// rising part of the flight (a ball on its way down is past the blocker)
function blockSource(ctx, held, flightOk = () => true) {
  const pl = playOf(ctx.layer), p = ctx.p, D = ctx.data;
  const off = pl?.block?.addSource?.(() => {
    if (held.includes(ctx.phase)) return p.ball ? [{ ball: p.ball, by: p, kind: 'shot', held: true }] : [];
    const b = D.ball;
    if (b && !b.heldBy && (b.vz ?? 0) > 0 && flightOk()) return [{ ball: b, by: p, kind: 'shot', held: false }];
    return [];
  });
  if (off) ctx.onEnd(off);
}
// the shot's odds at his spot (the universal shot's own plan), drawn on the move's own stream
function oddsMade(ctx, key) {
  const p = ctx.p, pl = playOf(ctx.layer), c = rimC(ctx.engine, p);
  const odds = pl.shoot?.plan?.(p, { aim: Math.atan2(c.y - p.pos.y, c.x - p.pos.x) })?.odds ?? 0.5;
  return { odds, made: pl.rng(p, key).next() < odds };
}

// ---------------------------------------------------------------- lookups (ai.js reads them too)
export function nearestOpp(L, p, range = Infinity) {
  let best = null;
  for (const q of L.engine.opponentsOf(p)) {
    if (!validOpp(L, p, q) || q.down) continue;
    const d = D2(p.pos, q.pos);
    if (d <= range && (!best || d < best.d)) best = { q, d };
  }
  return best?.q || null;
}
export function closestMate(L, p, range = NOLOOK.range) {
  let best = null;
  for (const q of L.engine.participants()) {
    if (!validMate(L, p, q) || q.down) continue;
    const d = D2(p.pos, q.pos);
    if (d <= range && (!best || d < best.d)) best = { q, d };
  }
  return best?.q || null;
}
export const inBand = (E, p, lo, hi) => { const d = hoopD(E, p); return d >= lo && d <= hi; };
// Final Cut's defender: a standing opponent between him and the rim, in front
export function cutDefender(L, p) {
  const F = toRim(L.engine, p);
  let best = null;
  for (const q of L.engine.opponentsOf(p)) {
    if (!validOpp(L, p, q) || q.down) continue;
    const v = { x: q.pos.x - p.pos.x, y: q.pos.y - p.pos.y }, d = Math.hypot(v.x, v.y);
    if (d > CUT.defR || angleBetween(F, v) > CUT.defCone) continue;
    if (!best || d < best.d) best = { q, d };
  }
  return best?.q || null;
}
// Blink Deal's mark: the enemy holder the aim points at (within the dash and its reach), else a pass in flight
export function blinkTarget(L, p, intent = {}) {
  const pl = playOf(L), dir = aimOf(L, p, intent), reach = BLINK.dist + BLINK.reach;
  const H = L.engine.opponentsOf(p).find((q) => q.ball && validOpp(L, p, q) && !q.down);
  if (H && D2(p.pos, H.pos) <= reach) return { kind: 'holder', q: H, dir: unit(H.pos.x - p.pos.x, H.pos.y - p.pos.y) };
  const F = pl?.ball?.flight?.();
  if (F && !F.done && F.by && validOpp(L, p, F.by) && F.ball && D2(p.pos, F.ball) <= reach + 6) {
    // where the pass will be as the dash arrives (it is moving: aim ahead of it)
    const k = BLINK.windup + BLINK.dash * 0.7, to = { x: F.ball.x + (F.ball.vx || 0) * k, y: F.ball.y + (F.ball.vy || 0) * k };
    return { kind: 'pass', F, to, dir: unit(to.x - p.pos.x, to.y - p.pos.y) };
  }
  return { kind: 'aim', dir };
}
// Card Flick's mark: the enemy holder on his own half - the half of the hoop he defends, which is the half Dealer
// attacks (read from Dealer's own hoop: in practice everyone shoots at the nearest hoop) - within reach -> { q } | { why }
const MID_X = COURT.x + COURT.w / 2;
export function flickTarget(L, p) {
  const E = L.engine, h = E.attackHoop(p);
  const q = E.opponentsOf(p).find((o) => o.ball && validOpp(L, p, o));
  if (!q || !h || D2(p.pos, q.pos) > FLICK.range || (q.pos.x < MID_X) !== (h.x < MID_X)) return { why: TOAST.noHolder };
  return { q };
}

// ================================================================ C on ball: FALSE DEAL
const FALSE_PH = [['threat', FALSE.threat], ['pull', FALSE.pull], ['settle', FALSE.settle]];
registerAbility({
  id: IDS.falseDeal, name: 'FALSE DEAL', kind: 'base', cooldown: FALSE.cooldown, icon: ICONS.falseDeal,
  ai: { cat: 'move', risk: 0.1 },
  desc: 'With the ball: a forward threat, then the ball pulled back - a backward dribble that opens space. Then C: High Stakes, or V: No-Look Deal.',
  requires: { airborne: false },
  target: { kind: 'none' },
  phases: FALSE_PH,
  commitAt: 'threat', resolveAt: { phase: 'settle', at: 0.5 },
  cancelOn: ['stun', 'ballLost', 'dead'],
  followups: { ok: IDS.highStakes }, followupWindow: FALSE.window,
  copy: { ok: true, why: 'two carried legs; High Stakes and No-Look Deal come with it', followups: 'own' },
  check(ctx) {
    if (!ctx.p.ball) return TOAST.noBall;
    if (busyMove(ctx.p)) return 'busy';
    return slotBusy(ctx);
  },
  start(ctx) {
    const L = ctx.layer, E = ctx.engine, p = ctx.p, D = ctx.data;
    // the threat goes at the nearest defender in front (else the rim); the pull goes straight back from it
    const df = nearestOpp(L, p, 16);
    D.F = df && angleBetween(toRim(E, p), { x: df.pos.x - p.pos.x, y: df.pos.y - p.pos.y }) < 1.4 ? unit(df.pos.x - p.pos.x, df.pos.y - p.pos.y) : toRim(E, p);
    D.face = angOf(D.F); D.from = at(p);
    p.vel.x = 0; p.vel.y = 0; faceBody(p, D.face);
    occupy(ctx, FALSE_PH, { protect: DRIBBLE(['threat', 'pull']), move: 'locked' });
    ctx.onEnd(() => stopDash(D, 'dash', 'end'));
    dashLeg(ctx, { dir: D.F, dist: FALSE.threatDist, dur: FALSE.threat, face: D.face, plant: true });
    ctx.emit('dealer:false', { stage: 'threat', at: at(p), dir: D.F });
  },
  enter: {
    pull(ctx) {
      const D = ctx.data, b = { x: -D.F.x, y: -D.F.y };
      dashLeg(ctx, { dir: b, dist: FALSE.pullDist, dur: FALSE.pull, face: D.face, plant: true });
      ctx.emit('dealer:false', { stage: 'pull', at: at(ctx.p), dir: b });
    },
    settle(ctx) { stopDash(ctx.data, 'dash', 'settle'); ctx.p.vel.x = 0; ctx.p.vel.y = 0; },
  },
  resolve(ctx) {
    const L = ctx.layer, p = ctx.p, D = ctx.data, ball = !!p.ball;
    release(ctx, 'settle');
    if (ball) L.abilities.unlockFollowup?.(p, otherSlot(ctx.slot), ctx.ab, IDS.noLookDeal, FALSE.window);
    ctx.emit('dealer:false', { stage: 'end', at: at(p), from: D.from, sep: +D2(D.from, at(p)).toFixed(1), follow: ball });
    return { ok: ball, reason: ball ? null : 'ball lost', followup: ball ? IDS.highStakes : false, followupWindow: FALSE.window, end: true };
  },
  end(ctx) { release(ctx, 'end'); },
});

// ================================================================ C follow-up: HIGH STAKES
const HIGH_PH = [['spin', HIGH.spin], ['rise', HIGH.rise], ['shoot', 0.05], ['follow', HIGH.follow]];
registerAbility({
  id: IDS.highStakes, name: 'HIGH STAKES', kind: 'followup', cooldown: HIGH.cooldown, icon: ICONS.highStakes,
  ai: { cat: 'shot', risk: 0.35 },
  desc: 'After False Deal, from the 3-point line: a long spinning windup, the rise and a jump shot at a very high angle. It can be blocked - the windup is long.',
  requires: { airborne: false },
  target: { kind: 'none' },
  phases: HIGH_PH,
  commitAt: 'spin', resolveAt: { phase: 'shoot', at: 0 },
  cancelOn: ['stun', 'ballLost', 'dead'],
  whiff: 'full',
  copy: { ok: true, why: 'a spin and a real high-arc shot', followups: 'none' },
  check(ctx) {
    if (!ctx.p.ball) return TOAST.noBall;
    if (!playOf(ctx.layer)) return NEEDS_PLAY;
    if (!inBand(ctx.engine, ctx.p, HIGH.minD, HIGH.maxD)) return TOAST.arc;
    if (busyMove(ctx.p)) return 'busy';
    return slotBusy(ctx);
  },
  start(ctx) {
    const p = ctx.p, D = ctx.data;
    D.F = toRim(ctx.engine, p); D.from = at(p);
    p.vel.x = 0; p.vel.y = 0; faceBody(p, angOf(D.F));
    // no protection: the windup is the counterplay (a steal or a block can meet it)
    occupy(ctx, HIGH_PH.slice(0, 3), { move: 'locked' });
    blockSource(ctx, ['spin', 'rise', 'shoot']);
    on(ctx, EV.BLOCK, (e) => { if (e.shooter === p && !D.blocked && !D.ball) { D.blocked = true; ctx.emit('dealer:high', { stage: 'blocked', at: at(p), by: e.who, ball: e.at || null }); } });
    ctx.emit('dealer:high', { stage: 'spin', at: at(p), dur: HIGH.spin, dir: D.F });
  },
  enter: { rise(ctx) { airborne(ctx.p, hopV(2.2)); ctx.emit('dealer:high', { stage: 'rise', at: at(ctx.p) }); } },
  resolve(ctx) {
    const E = ctx.engine, p = ctx.p, D = ctx.data;
    release(ctx, 'shot');
    if (!p.ball) { ctx.emit('dealer:high', { stage: 'miss', at: at(p), why: 'ball lost' }); return { ok: false, reason: 'ball lost', end: true }; }
    const c = rimC(E, p), f = Math.atan2(c.y - p.pos.y, c.x - p.pos.x);
    faceBody(p, f);
    const { odds, made } = oddsMade(ctx, IDS.highStakes);
    const R = { x: p.pos.x + Math.cos(f) * 0.4, y: p.pos.y + Math.sin(f) * 0.4, z: (p.z || 0) + HIGH.relZ };
    const r = launchShot(ctx, { R, from: at(p), made, entrySlope: HIGH.entrySlope, flightMin: HIGH.flightMin, missBy: HIGH.missBy, protect: [], kind: IDS.highStakes });
    if (!r?.ok) { ctx.emit('dealer:high', { stage: 'miss', at: at(p), why: r?.reason || 'refused' }); return { ok: false, reason: r?.reason || 'refused', end: true }; }
    D.ball = r.ball || playOf(ctx.layer).ball.state().ball;
    on(ctx, EV.BLOCK, (e) => { if (e.shooter === p && !D.blocked) { D.blocked = true; ctx.emit('dealer:high', { stage: 'blocked', at: at(p), by: e.who, ball: e.at || null }); } });
    ctx.emit('dealer:high', { stage: 'release', at: at(p), from: R, rim: r.rim, flight: +r.tau.toFixed(2), made, odds: +odds.toFixed(2), D: +hoopD(E, p).toFixed(1) });
    return { ok: true, result: { made, odds: +odds.toFixed(2) } };
  },
  end(ctx) { release(ctx, 'end'); },
});

// ================================================================ V follow-up: NO-LOOK DEAL
registerAbility({
  id: IDS.noLookDeal, name: 'NO-LOOK DEAL', kind: 'followup', cooldown: NOLOOK.cooldown, icon: ICONS.noLookDeal,
  ai: { cat: 'pass', risk: 0.02 },
  desc: 'After False Deal: an instant pass to your closest teammate that cannot be intercepted. You do not look at him.',
  requires: { airborne: false },
  target: { kind: 'none' },
  phases: [['flick', NOLOOK.flick], ['after', 0.1]],
  commitAt: 'flick', resolveAt: { phase: 'flick', at: 0 },
  cancelOn: ['stun', 'ballLost', 'dead'],
  copy: { ok: true, why: 'a protected pass through the shared pass rules', followups: 'none' },
  check(ctx) {
    if (!ctx.p.ball) return TOAST.noBall;
    if (!closestMate(ctx.layer, ctx.p)) return TOAST.noMate;
    return slotBusy(ctx);
  },
  start(ctx) { ctx.data.face = ctx.p.bodyFacing ?? ctx.p.facing ?? 0; },
  resolve(ctx) {
    const L = ctx.layer, E = ctx.engine, p = ctx.p, D = ctx.data, pl = playOf(L), q = closestMate(L, p);
    if (!q || !p.ball) { ctx.emit('dealer:nolook', { stage: 'miss', at: at(p) }); return { ok: false, reason: q ? 'ball lost' : 'no mate' }; }
    const face = D.face, d = D2(p.pos, q.pos);
    const r = pl ? pl.pass.throw(p, { to: q, category: PASS_CAT.UNINTERRUPTIBLE, speed: NOLOOK.speed, track: true, style: 'nolook', maxT: d / NOLOOK.speed + 1 }) : E.pass(p, q, 'bullet');
    // the body stays where it was turned (the pass leaves through the hand, not the eyes)
    faceBody(p, face);
    ctx.emit('dealer:nolook', { stage: r?.ok ? 'pass' : 'miss', at: at(p), mate: q, to: at(q), face });
    return { ok: !!r?.ok, reason: r?.ok ? null : r?.reason || 'refused', result: { to: q.name } };
  },
});

// ================================================================ V on ball: DECK BREAK
const DECK_PH = [['fwd', DECK.fwd], ['back', DECK.back], ['re', DECK.re], ['side', DECK.side], ['flick', DECK.flick], ['fly', 0.8], ['after', 0.06]];
registerAbility({
  id: IDS.deckBreak, name: 'DECK BREAK', kind: 'base', cooldown: DECK.cooldown, icon: ICONS.deckBreak,
  ai: { cat: 'move', risk: 0.15, dist: DECK.range },
  desc: 'With the ball: forward, back, forward again and a side step - then a card flies at the nearest opponent and stuns him.',
  requires: { airborne: false },
  target: { kind: 'none' },
  phases: DECK_PH,
  commitAt: 'fwd', resolveAt: { phase: 'after', at: 0 },
  cancelOn: ['stun', 'ballLost', 'dead'],
  whiff: 'full',
  copy: { ok: true, why: 'carried legs and one card at the nearest man', followups: 'none' },
  check(ctx) {
    if (!ctx.p.ball) return TOAST.noBall;
    if (!nearestOpp(ctx.layer, ctx.p, DECK.range)) return TOAST.noTarget;
    if (busyMove(ctx.p)) return 'busy';
    return slotBusy(ctx);
  },
  start(ctx) {
    const E = ctx.engine, p = ctx.p, D = ctx.data;
    D.F = moveDir(ctx.layer, p, ctx.intent || {}) || toRim(E, p); D.face = angOf(D.F); D.side = (tick(ctx.layer) & 1) ? 1 : -1;
    p.vel.x = 0; p.vel.y = 0; faceBody(p, D.face);
    occupy(ctx, DECK_PH.slice(0, 5), { protect: DRIBBLE(['fwd', 'back', 're', 'side']), move: 'locked' });
    ctx.onEnd(() => stopDash(D, 'dash', 'end'));
    dashLeg(ctx, { dir: D.F, dist: DECK.fwdDist, dur: DECK.fwd, face: D.face });
    ctx.emit('dealer:deck', { stage: 'fwd', at: at(p), dir: D.F });
  },
  enter: {
    back(ctx) { const D = ctx.data, b = { x: -D.F.x, y: -D.F.y }; dashLeg(ctx, { dir: b, dist: DECK.backDist, dur: DECK.back, face: D.face, plant: true }); ctx.emit('dealer:deck', { stage: 'back', at: at(ctx.p), dir: b }); },
    re(ctx) { const D = ctx.data; dashLeg(ctx, { dir: D.F, dist: DECK.reDist, dur: DECK.re, face: D.face }); ctx.emit('dealer:deck', { stage: 're', at: at(ctx.p), dir: D.F }); },
    side(ctx) { const D = ctx.data, s = { x: -D.F.y * D.side, y: D.F.x * D.side }; dashLeg(ctx, { dir: s, dist: DECK.sideDist, dur: DECK.side, face: D.face }); ctx.emit('dealer:deck', { stage: 'side', at: at(ctx.p), dir: s }); },
    flick(ctx) {
      const L = ctx.layer, p = ctx.p, D = ctx.data;
      stopDash(D, 'dash', 'flick'); p.vel.x = 0; p.vel.y = 0;
      D.q = nearestOpp(L, p, DECK.range + 4);
      if (D.q) faceBody(p, Math.atan2(D.q.pos.y - p.pos.y, D.q.pos.x - p.pos.x));
    },
    fly(ctx) {
      const L = ctx.layer, p = ctx.p, D = ctx.data;
      release(ctx, 'card');
      if (!D.q) { ctx.emit('dealer:deck', { stage: 'miss', at: at(p) }); ctx.next(); return; }
      // the card: a real flight that homes on him (the hit lands when it arrives)
      D.flight = D2(p.pos, D.q.pos) / DECK.speed; D.t0 = L.now();
      ctx.emit('dealer:deck', { stage: 'card', at: at(p), victim: D.q, to: at(D.q), flight: +D.flight.toFixed(3) });
    },
  },
  step(ctx) { const D = ctx.data; if (ctx.phase === 'fly' && D.q && ctx.layer.now() - D.t0 >= D.flight - 1e-9) ctx.next(); },
  resolve(ctx) {
    const L = ctx.layer, E = ctx.engine, p = ctx.p, q = ctx.data.q, pl = playOf(L);
    release(ctx, 'after');
    if (!q) return { ok: !!p.ball, reason: 'no target' };
    if (!validOpp(L, p, q)) { ctx.emit('dealer:deck', { stage: 'miss', at: at(p) }); return { ok: !!p.ball, reason: 'gone' }; }
    if (refusedBy(pl, q)) { ctx.emit('dealer:deck', { stage: 'refused', at: at(p), victim: q, to: at(q) }); return { ok: !!p.ball, reason: 'refused' }; }
    const s = E.stun(q, DECK.stun, { by: p, source: IDS.deckBreak, name: 'DECK BREAK', id: STATUS.deck });
    ctx.emit('dealer:deck', { stage: 'hit', at: at(p), victim: q, to: at(q), ok: !!s });
    return { ok: !!p.ball, reason: p.ball ? null : 'ball lost', result: { victim: q.name } };
  },
  end(ctx) { release(ctx, 'end'); },
});

// ================================================================ V off ball: BLINK DEAL
function blinkTry(ctx) {
  const L = ctx.layer, E = ctx.engine, p = ctx.p, D = ctx.data, pl = playOf(L);
  if (D.got || D.tried || p.ball) return;
  // a holder within reach of where he is now: the steal rules decide (protection, the ankle counter)
  for (const q of E.opponentsOf(p)) {
    if (!q.ball || !validOpp(L, p, q) || D2(p.pos, q.pos) > BLINK.reach) continue;
    D.tried = true;
    const r = pl.steal.resolveAbility(p, q);
    D.got = !!r?.ok;
    ctx.emit('dealer:blink', { stage: r?.ok ? 'steal' : r?.reason === 'ankle' ? 'ankle' : 'refused', at: at(p), victim: q, to: at(q), why: r?.reason || null });
    return;
  }
  // a pass in flight through his reach: snatched (the intercept rules decide)
  const F = pl.ball.flight?.();
  if (!F || F.done || !F.by || !validOpp(L, p, F.by)) return;
  const claim = pl.pass.interceptRule(p, F, { ability: true, vol: { x: p.pos.x, y: p.pos.y, r: BLINK.reach, z0: -0.5, z1: BLINK.reachZ }, h: SUB });
  if (!claim) return;
  D.tried = true;
  const r = claim.apply();
  D.got = !!(r && p.ball);
  ctx.emit('dealer:blink', { stage: D.got ? 'snatch' : 'deflect', at: at(p), victim: F.by, to: ptOf(F.ball) });
}
registerAbility({
  id: IDS.blinkDeal, name: 'BLINK DEAL', kind: 'base', cooldown: BLINK.cooldown, icon: ICONS.blinkDeal,
  ai: { cat: 'steal', risk: 0.25, dist: BLINK.dist + BLINK.reach },
  desc: 'Without the ball: a quick dash. A ball carrier you reach is stolen from (if his protection allows), and a pass you cross is snatched.',
  requires: { airborne: false },
  target: { kind: 'none' },
  phases: [['windup', BLINK.windup], ['dash', BLINK.dash], ['after', BLINK.after]],
  commitAt: 'windup', resolveAt: { phase: 'after', at: 0 },
  cancelOn: ['stun', 'dead'],
  whiff: 'full',
  copy: { ok: true, why: 'a dash through the shared steal and intercept rules', followups: 'none' },
  check(ctx) {
    if (ctx.p.ball) return 'Must not have ball!';
    if (!playOf(ctx.layer)) return NEEDS_PLAY;
    if (busyMove(ctx.p)) return 'busy';
    return slotBusy(ctx);
  },
  start(ctx) {
    const L = ctx.layer, p = ctx.p, D = ctx.data;
    const T = blinkTarget(L, p, ctx.intent || {});
    D.dir = T.dir; D.kind = T.kind; D.from = at(p);
    // the dash ends a step past the holder (it does not stop short of him), never past the reach
    D.dist = T.kind === 'holder' ? Math.min(BLINK.dist, D2(p.pos, T.q.pos) + 0.5) : T.kind === 'pass' ? Math.min(BLINK.dist, D2(p.pos, T.to) + 0.5) : BLINK.dist;
    faceBody(p, angOf(D.dir));
    occupy(ctx, [['windup', BLINK.windup], ['dash', BLINK.dash]], { move: 'locked' });
    ctx.onEnd(() => stopDash(D, 'dash', 'end'));
    ctx.emit('dealer:blink', { stage: 'windup', at: at(p), dir: D.dir, kind: D.kind });
  },
  enter: {
    dash(ctx) {
      const D = ctx.data;
      dashLeg(ctx, { dir: D.dir, dist: D.dist, dur: BLINK.dash, ball: 'none', face: angOf(D.dir) });
      ctx.emit('dealer:blink', { stage: 'dash', at: at(ctx.p), dir: D.dir, dist: D.dist });
      blinkTry(ctx);
    },
  },
  step(ctx) {
    if (ctx.phase !== 'dash') return;
    blinkTry(ctx);
    if (ctx.data.got || ctx.data.tried) { stopDash(ctx.data, 'dash', 'contact'); ctx.next(); }
  },
  resolve(ctx) {
    const p = ctx.p, D = ctx.data;
    stopDash(D, 'dash', 'after');
    release(ctx, 'after');
    if (!D.tried) ctx.emit('dealer:blink', { stage: 'miss', at: at(p), from: D.from });
    return { ok: !!D.got, reason: D.got ? null : D.tried ? 'refused' : 'missed', result: { moved: +D2(D.from, at(p)).toFixed(1) } };
  },
  end(ctx) { release(ctx, 'end'); },
});

// ================================================================ C (awakened): FINAL CUT (once)
// one shot, an elastic from his hand to the ball (play.tether 'elastic'). The block is not ignored: it happens, the
// ball goes where the block sends it, the elastic stretches - then he pulls, the ball is his for an instant and goes
// back to the rim from where it hangs (protected: it cannot be blocked twice). The shot keeps the value of his spot.
function cutTether(ctx, ball) {
  const pl = playOf(ctx.layer), D = ctx.data;
  D.T?.end?.('next');
  D.T = pl?.tether?.open?.({ from: ctx.p, fromAt: 'hand', to: ball, kind: 'elastic', maxLen: CUT.tetherLen, extend: 0, retract: 120, breakAt: CUT.tetherLen * 1.5, dur: CUT.watch + 0.5, by: ctx.p, source: ctx.ab.id, look: { w: 0.35 } }) || null;
  if (D.T && !D.offT) D.offT = () => D.T?.end?.('end');
  return D.T;
}
function cutPull(ctx) {
  const L = ctx.layer, E = ctx.engine, p = ctx.p, D = ctx.data, pl = playOf(L);
  D.pulled = true;
  const st = pl.ball.state(), b = st.ball, from = ptOf(b) || { x: p.pos.x, y: p.pos.y, z: 3 };
  let r;
  if (st.holder && st.holder !== p) r = pl.ball.transfer(st.holder, p, 'pull', { force: true, anyPhase: true });
  else if (!st.holder && b) r = pl.ball.transfer(b, p, 'pull', { force: true, anyPhase: true });
  if (!r?.ok || !p.ball) { D.T?.retract?.('lost'); ctx.emit('dealer:cut', { stage: 'snap', at: at(p), ball: from, why: r?.reason || 'gone' }); return; }
  const R = { x: from.x, y: from.y, z: Math.max(4, from.z) };
  const s = launchShot(ctx, { R, from: D.from, made: true, entrySlope: CUT.reEntry, flightMin: CUT.reFlight, protect: [PROT.BLOCK, PROT.BLOCK_ABILITY], kind: IDS.finalCut, pts: D.pts });
  if (!s?.ok) { ctx.emit('dealer:cut', { stage: 'snap', at: at(p), ball: from, why: s?.reason || 'refused' }); return; }
  D.ball = s.ball || pl.ball.state().ball;
  cutTether(ctx, D.ball);
  ctx.emit('dealer:cut', { stage: 'pull', at: at(p), ball: R, rim: s.rim, flight: +s.tau.toFixed(2) });
}
registerAbility({
  id: IDS.finalCut, name: 'FINAL CUT', kind: 'ultimate', cooldown: 0, uses: CUT.uses, icon: ICONS.finalCut,
  ai: { cat: 'shot', risk: 0.05 },
  desc: 'Awakened, once, from the 3-point line with a defender in front: a shot tied to your hand by an elastic. If it is blocked, you pull it back into the hoop.',
  requires: { airborne: false },
  target: { kind: 'none' },
  phases: [['set', CUT.set], ['rise', CUT.rise], ['shoot', 0.05], ['watch', CUT.watch]],
  commitAt: 'set', resolveAt: { phase: 'shoot', at: 0 },
  cancelOn: ['dead'],
  whiff: 'full',
  interruptible: false,
  copy: { ok: false, why: 'an awakened, once-only cinematic shot' },
  check(ctx) {
    const L = ctx.layer, p = ctx.p;
    if (!p.ball) return TOAST.noBall;
    if (!playOf(L)) return NEEDS_PLAY;
    if (!inBand(ctx.engine, p, CUT.minD, CUT.maxD)) return TOAST.arc;
    if (!cutDefender(L, p)) return TOAST.noDefender;
    if (busyMove(p)) return 'busy';
    return slotBusy(ctx);
  },
  start(ctx) {
    const L = ctx.layer, p = ctx.p, D = ctx.data;
    D.F = toRim(ctx.engine, p); D.from = at(p); D.def = cutDefender(L, p);
    p.vel.x = 0; p.vel.y = 0; faceBody(p, angOf(D.F));
    occupy(ctx, [['set', CUT.set], ['rise', CUT.rise], ['shoot', 0.05]], { protect: IFRAMES(['set']), move: 'locked' });
    ctx.onEnd(() => { D.T?.end?.('end'); });
    blockSource(ctx, ['rise', 'shoot'], () => !D.pulled);
    // a block of the held ball (in the rise) counts too: the elastic is on the ball from the set
    on(ctx, EV.BLOCK, (e) => {
      if (e.shooter !== p || D.blocked || D.ball) return;
      D.blocked = { t: ctx.layer.now(), at: e.at || null, by: e.who };
      ctx.emit('dealer:cut', { stage: 'blocked', at: at(p), ball: e.at || null, by: e.who });
    });
    ctx.emit('dealer:cut', { stage: 'set', at: at(p), defender: D.def, to: D.def ? at(D.def) : null });
  },
  enter: { rise(ctx) { airborne(ctx.p, hopV(2)); ctx.emit('dealer:cut', { stage: 'rise', at: at(ctx.p) }); } },
  resolve(ctx) {
    const L = ctx.layer, E = ctx.engine, p = ctx.p, D = ctx.data;
    release(ctx, 'shot');
    if (!p.ball && D.blocked) return { ok: true, result: { blocked: 'held' } };       // blocked in the rise: the pull comes
    if (!p.ball) { ctx.emit('dealer:cut', { stage: 'miss', at: at(p), why: 'ball lost' }); return { ok: false, reason: 'ball lost', end: true }; }
    const c = rimC(E, p), f = Math.atan2(c.y - p.pos.y, c.x - p.pos.x);
    faceBody(p, f);
    const R = { x: p.pos.x + Math.cos(f) * 0.4, y: p.pos.y + Math.sin(f) * 0.4, z: (p.z || 0) + CUT.relZ };
    // not blocked, the elastic guides it in (adaptation: the no-block branch is not in the sources); blockable
    const s = launchShot(ctx, { R, from: D.from, made: true, entrySlope: CUT.entrySlope, flightMin: CUT.flightMin, protect: [], kind: IDS.finalCut });
    if (!s?.ok) { ctx.emit('dealer:cut', { stage: 'miss', at: at(p), why: s?.reason || 'refused' }); return { ok: false, reason: s?.reason || 'refused', end: true }; }
    D.pts = s.rec.pts; D.ball = s.ball || playOf(L).ball.state().ball;
    cutTether(ctx, D.ball);
    on(ctx, EV.BLOCK, (e) => {
      if (e.shooter !== p || D.blocked) return;
      D.blocked = { t: L.now(), at: e.at || null, by: e.who };
      ctx.emit('dealer:cut', { stage: 'blocked', at: at(p), ball: e.at || ptOf(D.ball), by: e.who });
    });
    on(ctx, EV.BALL_SCORE, (e) => { if ((e.who || e.by) === p && !D.scored) { D.scored = true; ctx.emit('dealer:cut', { stage: 'score', at: at(p), pulled: !!D.pulled }); } });
    ctx.emit('dealer:cut', { stage: 'release', at: at(p), from: R, rim: s.rim, flight: +s.tau.toFixed(2) });
    return { ok: true, result: { pts: D.pts } };
  },
  step(ctx) {
    if (ctx.phase !== 'watch') return;
    const D = ctx.data;
    if (D.blocked && !D.pulled && ctx.layer.now() - D.blocked.t >= CUT.pullDelay - 1e-9) cutPull(ctx);
    if (D.scored) { D.T?.retract?.('scored'); ctx.next(); }
  },
  end(ctx, why) { release(ctx, 'end'); ctx.data.T?.end?.('end'); ctx.emit('dealer:cut', { stage: 'end', at: at(ctx.p), blocked: !!ctx.data.blocked, pulled: !!ctx.data.pulled, scored: !!ctx.data.scored, why }); },
});

// ================================================================ B (awakened): CARD FLICK (once)
registerAbility({
  id: IDS.cardFlick, name: 'CARD FLICK', kind: 'ultimate', cooldown: 0, uses: FLICK.uses, icon: ICONS.cardFlick,
  ai: { cat: 'steal', risk: 0.05 },
  desc: 'Awakened, once: cards fly at the enemy ball carrier on his own half. He is knocked down and the ball is yours.',
  requires: { airborne: false },
  target: { kind: 'none' },
  phases: [['prep', FLICK.prep], ['fly', 1], ['after', 0.2]],
  commitAt: 'prep', resolveAt: { phase: 'after', at: 0 },
  cancelOn: ['dead'],
  whiff: 'full',
  interruptible: false,
  copy: { ok: false, why: 'an awakened, once-only move' },
  check(ctx) {
    if (ctx.p.ball) return 'Must not have ball!';
    if (!playOf(ctx.layer)) return NEEDS_PLAY;
    const t = flickTarget(ctx.layer, ctx.p);
    if (!t.q) return t.why;
    return slotBusy(ctx);
  },
  start(ctx) {
    const L = ctx.layer, p = ctx.p, D = ctx.data;
    D.q = flickTarget(L, p).q;
    p.vel.x = 0; p.vel.y = 0;
    if (D.q) faceBody(p, Math.atan2(D.q.pos.y - p.pos.y, D.q.pos.x - p.pos.x));
    occupy(ctx, [['prep', FLICK.prep]], { protect: IFRAMES(['prep']), move: 'locked' });
    ctx.emit('dealer:flick', { stage: 'prep', at: at(p), victim: D.q, to: D.q ? at(D.q) : null });
  },
  enter: {
    fly(ctx) {
      const L = ctx.layer, p = ctx.p, D = ctx.data;
      release(ctx, 'cards');
      D.flight = D.q ? D2(p.pos, D.q.pos) / FLICK.speed : 0; D.t0 = L.now();
      ctx.emit('dealer:flick', { stage: 'cards', at: at(p), victim: D.q, to: D.q ? at(D.q) : null, flight: +D.flight.toFixed(3) });
    },
  },
  step(ctx) { const D = ctx.data; if (ctx.phase === 'fly' && ctx.layer.now() - D.t0 >= D.flight - 1e-9) ctx.next(); },
  resolve(ctx) {
    const L = ctx.layer, p = ctx.p, q = ctx.data.q, pl = playOf(L);
    if (!q || !validOpp(L, p, q)) { ctx.emit('dealer:flick', { stage: 'miss', at: at(p) }); return { ok: false, reason: 'gone' }; }
    if (refusedBy(pl, q)) { ctx.emit('dealer:flick', { stage: 'refused', at: at(p), victim: q, to: at(q) }); return { ok: false, reason: 'refused' }; }
    // the ball first (it is his; the knockdown must not send it rolling), then the knockdown
    let took = false;
    if (q.ball) took = !!pl.ball.transfer(q, p, 'steal', { force: true, anyPhase: true })?.ok;
    const ok = fell(L, p, q, { tier: 'medium', dir: unit(q.pos.x - p.pos.x, q.pos.y - p.pos.y), dur: FLICK.down, source: IDS.cardFlick });
    ctx.emit('dealer:flick', { stage: 'hit', at: at(p), victim: q, to: at(q), ok, took });
    return { ok: took, reason: took ? null : 'no ball', result: { victim: q.name, took } };
  },
});

// ================================================================ T: Zone WILDCARD
// one card at the start, drawn by the sim on its own stream: JOKER (the opponents run slower, newcomers too) or ACE
// (his shooting range to half court). Never both.
function jokerMods(L, p, D) {
  const E = L.engine, pl = playOf(L);
  if (!pl) return;
  for (const q of E.participants()) {
    if (q.anime?.layer !== L || !E.inPlay(q) || E.sameTeam(p, q) || D.has.has(q)) continue;
    D.has.add(q);
    pl.mods.apply(q, { family: STATUS.joker, by: p, source: IDS.zone, dur: D.left, name: 'JOKER', show: false, caps: { 'move.run': { mul: ZONE.slow }, 'move.ballRun': { mul: ZONE.slow } } });
  }
}
registerZone({
  id: IDS.zone, name: 'WILDCARD', style: ID, dur: ZONE.dur,
  blurb: 'A card is drawn: JOKER slows the opponents, ACE extends your shooting range to half court (50/50).',
  components: [
    { id: 'joker', kind: 'general', tag: 'move', text: 'JOKER: opponents are slowed' },
    { id: 'ace', kind: 'general', tag: 'shoot', text: 'ACE: shooting range to half court' },
  ],
  start(ctx) {
    const L = ctx.layer, p = ctx.p, D = ctx.data, pl = playOf(L);
    D.has = new Set(); D.left = ctx.left; D.n = 0;
    D.card = L.rng.for(p, IDS.zone).next() < ZONE.odds ? 'ace' : 'joker';
    if (D.card === 'ace') pl?.mods?.apply?.(p, { family: STATUS.ace, by: p, source: IDS.zone, dur: ctx.left, name: 'ACE', show: true, caps: { 'shoot.range.max': { mul: ZONE.range } } });
    else jokerMods(L, p, D);
    L.bus.emit('dealer:zone', { who: p, stage: 'draw', at: at(p), card: D.card, dur: ctx.left });
  },
  step(ctx) { const D = ctx.data; D.left = ctx.left; D.n++; if (D.card === 'joker' && D.n % 30 === 0) jokerMods(ctx.layer, ctx.p, D); },
  end(ctx) {
    const L = ctx.layer, p = ctx.p, D = ctx.data, pl = playOf(L);
    pl?.mods?.remove?.(p, STATUS.ace, p);
    for (const q of D.has || []) pl?.mods?.remove?.(q, STATUS.joker, p);
    L.bus.emit('dealer:zone', { who: p, stage: 'off', at: at(p), card: D.card });
  },
});

// ================================================================ the Style
registerStyle({
  id: ID, name: 'DEALER', title: 'Poker', rarity: 'limited', limited: true,
  desc: 'A deceptive card-handler (Basketball: Zero Dealer). A false deal opens a sky-high three or a no-look pass; a card stuns the nearest man, a blink steals; awakened, a shot on an elastic that comes back after a block, and cards that take the ball.',
  blurb: 'The deal isn\'t over yet.',
  palette: PALETTE,
  passive: null,
  slots: { a1: { onBall: IDS.falseDeal, offBall: null }, a2: { onBall: IDS.deckBreak, offBall: IDS.blinkDeal } },
  moves: [['C', 'FALSE DEAL (ball; then C HIGH STAKES / V NO-LOOK DEAL)'], ['V', 'DECK BREAK (ball) / BLINK DEAL (no ball)'], ['G', AWAKEN.name], ['C', 'FINAL CUT (awakened, once)'], ['B', 'CARD FLICK (awakened, once)'], ['T', 'WILDCARD']],
  zoneInfo: [{ id: IDS.zone, name: 'WILDCARD', blurb: 'A card: JOKER slows the opponents, ACE gives you half-court range (50/50).' }],
  zones: [IDS.zone],
  awakening: {
    id: IDS.awaken, name: AWAKEN.name, requires: { ball: 'own' }, dur: AWAKEN.dur, endOnSpent: false, hold: AWAKEN.hold,
    slots: { a1: IDS.finalCut, a3: IDS.cardFlick }, cine: IDS.cine,
    start(ctx) { ctx.emit('dealer:awaken', { stage: 'start', at: at(ctx.p), tick: tick(ctx.layer) }); },
    end(ctx, why) { ctx.emit('dealer:awaken', { stage: 'end', at: at(ctx.p), why }); },
  },
  ai: AI,
  dev: {
    draw(c, p, layer, PPF) {
      const dot = (x, y, col) => { c.fillStyle = col; c.fillRect(Math.round(x * PPF), Math.round(y * PPF), 1, 1); };
      for (let a = 0; a < Math.PI * 2; a += 0.05) dot(p.pos.x + Math.cos(a) * BLINK.dist, p.pos.y + Math.sin(a) * BLINK.dist, PALETTE.pink);
      for (let a = 0; a < Math.PI * 2; a += 0.03) dot(p.pos.x + Math.cos(a) * DECK.range, p.pos.y + Math.sin(a) * DECK.range, PALETTE.main);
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
