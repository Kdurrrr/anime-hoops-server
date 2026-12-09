// GIANT - the Unstoppable Force (directive 08 s.7; docs/anime/giant.md). Gameplay only: registers the Style, its
// abilities and its Zone on import, headless-safe (no DOM, no canvas). install(anime) loads the presentation (fx.js,
// sfx.js, cine.js) on the page.
//
//   C   giant.postForm     POST-FORM (on ball, a defender close): the back turns into him, the ball protected, and he
//                          is walked back toward the rim for 2 s (official). Meanwhile C is the contextual finish:
//   C*  giant.postDunk     POST DUNK  (near or under the rim): the defender is shoved aside, then a dunk
//   C*  giant.postHook     POST HOOK  (farther out): a high hook on its own arc, released away from the defender
//   C*  giant.postStep     STEP-BACK  (beyond hook range, or the stick away from the rim): a heavy step back, a shot
//                          The variant is a pure function of the court position and the stick (never random); the
//                          slot shows the one that applies now. A defender who jumps inside the timing window escapes.
//   V   giant.charge       CHARGE (on ball): a short shoulder dash with i-frames; opponents in its swept path are
//                          knocked down, each once; a strong plant at the end
//   V   giant.snatch       SNATCH BLOCK (off ball): locks onto an opponent whose shot / layup / dunk is starting, a
//                          high jump, and a height-aware catch volume that CAPTURES the ball; a miss gives nothing
//   G   NOTHING AGAINST ME the Awakening (needs the ball): C and B become the awakened dunks
//   C   giant.nam          NOTHING AGAINST ME (once): overpower a defender back to the rim, dunk, pin him under it
//   B   giant.contactDunk  CONTACT DUNK (twice per Awakening): the nearest opponent is pulled in front, dunked on
//   T   giant.posterizer   POSTERIZER: dunks can't be blocked by ordinary blocks; faster inside the 2-point area
//
// Other bodies only ever move through displace.js (pushback, knockback, ragdoll, cine: scripted, in court, apart).
// Presentation hooks: 'giant:*' bus events with the exact positions (fx.js draws from them); gameplay never reads them.
// With the play layer on (play.js) the abilities use the shared interfaces: the action slot with protection windows,
// play.move.dash, the universal dunk / shot, play.block volumes and sources (capture), play.ankle (cause knockback),
// play.reserve for the multi-player moves. With it off they use the Styles layer's engine adapter.
import { registerStyle, registerZone } from '../../core/style.js';
import { registerAbility } from '../../core/ability.js';
import { ID, PALETTE, POST, POST_DUNK, POST_HOOK, POST_STEP, CHARGE, SNATCH, AWAKEN, NAM, CONTACT, ZONE, PLAY, FORCE, DISPLACE } from './config.js';
import { playOf, slotId, slotBusy, occupy, release, releaseOf, reserve, dunkNow } from './play.js';
import { ACT, EV, PROT, PROT_KIND } from '../../play/contracts.js';
import { FINISH_EV, protectFinish } from '../../play/finish.js';
import { launch, flightTime, airborne } from '../../play/shoot.js';
import { G } from '../../../mathx.js';
import { unit, dist, at, rimOf, rimDist, inTwoPoint, segDist, stickOf } from './court.js';
import * as DP from './displace.js';
import { ICONS } from './icons.js';
import { AI } from './ai.js';
import { moveBusy } from '../../core/moves.js';
// the dunk's block protection as finish windows (by 'ordinary': PROT.BLOCK; 'all': and PROT.BLOCK_ABILITY)
const blockRows = (by) => protectFinish(by === 'all' ? [[PROT.BLOCK, PROT_KIND.IFRAME], [PROT.BLOCK_ABILITY, PROT_KIND.IFRAME]] : [[PROT.BLOCK, PROT_KIND.IFRAME]]);

const lerp = (a, b, k) => a + (b - a) * Math.max(0, Math.min(1, k));
const hoopOf = (ctx) => ctx.engine.attackHoop(ctx.p);
// (a run in its cosmetic tail - ability.js freeFrom - no longer counts: directive 09 §16.6)
const running = (p, id) => (p.anime?.runs || []).some((r) => !r.done && !r.free && r.ab.id === id);
const FINISH_IDS = ['giant.postDunk', 'giant.postHook', 'giant.postStep'];
// Post-Form is an overlap ability (its finish starts while it runs): every other GIANT ability waits for it
const postBusy = (ctx) => (running(ctx.p, 'giant.postForm') ? 'busy' : null);
// a body pair that passes through each other while a scripted move runs (GIANT and the body he moves)
function passThrough(ctx, q) {
  const p = ctx.p;
  const off = ctx.engine.addBodyPairFilter((a, b) => ((a === p && b === q) || (a === q && b === p) ? false : undefined));
  ctx.onEnd(off);
  return off;
}
// the Styles layer's i-frames (the play layer opens PROT windows instead): opposing hands don't touch the ball
function guardBall(ctx, dur) { if (!playOf(ctx.layer)) ctx.apply(ctx.p, { id: 'giant.guard', cat: 'buff', flags: { noStrip: true }, dur, endWith: true, show: false }); }
// a GIANT dunk on the Styles layer: the engine's own shot with no release error from where he stands (hands still
// block it unless an ability says otherwise) -> { ok, reason }
function legacyDunk(ctx, { guard = false, onRelease = null } = {}) {
  const p = ctx.p, h = hoopOf(ctx);
  if (guard) ctx.apply(p, { id: 'giant.dunkGuard', cat: 'buff', flags: { noStrip: true }, dur: 1.6, endWith: true, show: false });
  const r = ctx.engine.launchExact(p, h, { timeout: 1.2, onRelease });
  return { ok: !!r.ok, reason: r.reason };
}
const toRimU = (p, h) => { const c = rimOf(h); return unit(c.x - p.pos.x, c.y - p.pos.y); };

// ================================================================ C: POST-FORM
// shared between Post-Form and its finish: p -> { run, victim, R, finishing, escaped }
const POSTS = new WeakMap();
export const postOf = (p) => POSTS.get(p) || null;

// the defender it engages: the nearest eligible opponent within range
function postTarget(ctx) {
  let best = null, bd = Infinity;
  for (const q of ctx.engine.opponentsOf(ctx.p)) {
    const d = dist(q.pos, ctx.p.pos);
    if (d > POST.range || d >= bd) continue;
    if (DP.eligible(ctx, q, DP.KIND.PUSH)) continue;
    best = q; bd = d;
  }
  return best;
}
// which finish applies now: a pure function of the distance to the rim and the stick (FORCE: the dev panel)
export function postVariant(p, layer, { stick = undefined, forced = null } = {}) {
  if (forced) return { id: forced, forced: true };
  const E = layer.engine, h = E.attackHoop(p), d = rimDist(p, h);
  const s = stick === undefined ? stickOf(p, layer.world) : stick, u = h ? toRimU(p, h) : { x: 1, y: 0 };
  const away = !!s && s.x * u.x + s.y * u.y < POST.stepAway;
  if (d <= POST.dunkR) return { id: 'giant.postDunk', d };
  if (away) return { id: 'giant.postStep', d, away: true };
  if (d <= POST.hookR) return { id: 'giant.postHook', d };
  return { id: 'giant.postStep', d };
}
const cap = (s) => String(s).charAt(0).toUpperCase() + String(s).slice(1);

registerAbility({
  id: 'giant.postForm', name: 'POST-FORM', kind: 'base', cooldown: POST.cooldown, icon: ICONS.postForm,
  overlap: true,                 // its finish (a follow-up in C) starts while it runs
  ai: { cat: 'move', risk: 0.25, dist: POST.range },
  desc: 'Back into the defender and push him toward the rim for 2 s. C becomes Post Dunk near the rim, Post Hook farther out, a step-back beyond.',
  copy: { ok: true, why: 'works alone with the ball and a defender', followups: 'own' },   // adaptation: the finishes come with it
  requires: { ball: 'own', airborne: false },
  target: { kind: 'none' },
  phases: [['engage', POST.engage], ['push', POST.push], ['recover', POST.recover]],
  commitAt: 'engage', resolveAt: { phase: 'push', at: 0 },
  cancelOn: ['stun', 'ballLost', 'dead'],
  freeFrom: 'recover',           // (the push is over: the recover is the body settling, it blocks nothing - §16.6)
  whiff: 'refund',
  acquire: { window: POST.acquireWindow, reasons: ['no defender'] },
  check(ctx) {
    const p = ctx.p;
    if (p.anime?.runs?.some((r) => !r.done && !r.free)) return 'busy';
    if (moveBusy(p)) return 'busy';
    if (!postTarget(ctx)) return 'no defender';
    return slotBusy(ctx);
  },
  start(ctx) {
    const p = ctx.p, q = postTarget(ctx), h = hoopOf(ctx), D = ctx.data;
    D.victim = q; D.u = toRimU(p, h);
    D.face = Math.atan2(-D.u.y, -D.u.x);           // the back to the defender (he is between GIANT and the rim)
    D.from = at(q); D.p0 = at(p);
    const post = { run: ctx.run, victim: q, R: null, finishing: false, escaped: false, variant: null, forced: null };
    // the dev panel's forced finish (one queued value, read once per Post-Form)
    if (ctx.layer.rng.pending(p, FORCE.variant)) post.forced = `giant.post${cap(ctx.layer.rng.for(p, FORCE.variant).next())}`;
    POSTS.set(p, post); D.post = post;
    if (playOf(ctx.layer)) {
      const r = reserve(ctx, [q], { kind: 'giant.postForm', prio: PLAY.reservePrio.postForm });
      post.R = r.R; D.refused = r.refused || null;
    }
    occupy(ctx, [['engage', POST.engage], ['push', POST.push]], { protect: POST.protect, move: 'locked' });
    guardBall(ctx, POST.engage + POST.push);
    D.held = DP.pushHold(ctx, q, POST.engage + POST.push + 0.5);
    passThrough(ctx, q);
    ctx.emit('giant:post', { stage: 'engage', victim: q, at: at(p), dir: D.u, face: D.face });
  },
  enter: {
    push(ctx) {
      const p = ctx.p, D = ctx.data, pl = playOf(ctx.layer);
      if (!D.held || D.post.finishing) return;
      const plan = { dir: D.u, speed: POST.speed, dur: POST.push + 0.05, ball: 'carry' };
      const r = pl ? pl.move.dash(p, { ...plan, face: D.face, act: slotId(ctx.ab.id) }) : ctx.engine.drive(p, plan);
      D.drive = r.ok ? r.handle : null;
      ctx.emit('giant:post', { stage: 'push', victim: D.victim, at: at(p), dir: D.u });
    },
    recover(ctx) { stopDrive(ctx); },
  },
  step(ctx) {
    const p = ctx.p, D = ctx.data, q = D.victim, post = D.post;
    if (!q || !D.held) return;
    if (post.finishing) { if (ctx.phase !== 'recover') ctx.next(); return; }
    p.facing = p.bodyFacing = D.face;
    // where the defender is held: in contact, between GIANT and the rim
    const spot = { x: p.pos.x + D.u.x * POST.sep, y: p.pos.y + D.u.y * POST.sep };
    if (ctx.phase === 'engage') {
      D.wasAir = q.grounded === false || (q.z || 0) > 0.2; D.takeoff = -1;
      const k = ctx.phaseT / Math.max(1e-6, POST.engage);
      DP.follow(ctx, q, lerp(D.from.x, spot.x, k), lerp(D.from.y, spot.y, k), null, Math.atan2(-D.u.y, -D.u.x) + Math.PI);
      return;
    }
    if (ctx.phase !== 'push') return;
    const r = DP.follow(ctx, q, spot.x, spot.y, { x: p.vel.x, y: p.vel.y }, Math.atan2(-D.u.y, -D.u.x) + Math.PI);
    // a wall, the baseline or the stanchion stops the defender: GIANT stops with him (never through him)
    const h = hoopOf(ctx);
    if (!D.stopped && ((r && Math.hypot(r.x - spot.x, r.y - spot.y) > 0.3) || rimDist(p, h) < 2.6)) { D.stopped = true; stopDrive(ctx); p.vel.x = 0; p.vel.y = 0; }
    // the escape: one jump that leaves the floor inside the window breaks it (config POST.escape)
    // (the takeoff is what counts: a jump already in the air when the window opens is too early)
    const E = POST.escape, air = q.grounded === false || (q.z || 0) > 0.2;
    if (air && !D.wasAir) D.takeoff = ctx.phaseT;
    D.wasAir = air;
    if (E.on && !post.escaped && air && D.takeoff >= E.from - 1e-9 && D.takeoff <= E.to + 1e-9) {
      post.escaped = true;
      ctx.layer.abilities.expireFollowups(p, 'escaped');
      ctx.emit('giant:post', { stage: 'escape', victim: q, at: at(p) });
      ctx.next();
      return;
    }
    // the finish in C follows where he is and where the stick points
    const S = p.anime?.slots?.[ctx.slot];
    if (S?.followup && FINISH_IDS.includes(S.followup.id)) {
      const v = postVariant(p, ctx.layer, { forced: post.forced });
      post.variant = v.id;
      if (S.followup.id !== v.id) ctx.layer.abilities.unlockFollowup(p, ctx.slot, ctx.ab, v.id, Math.max(0.05, POST.push - ctx.phaseT), {});
    }
  },
  resolve(ctx) {
    const p = ctx.p, D = ctx.data, q = D.victim;
    if (!D.held) return { ok: false, reason: 'resisted' };
    if (!q || q.down || !ctx.engine.inPlay(q)) return { ok: false, reason: 'no defender' };
    const v = postVariant(p, ctx.layer, { forced: D.post.forced });
    D.post.variant = v.id;
    ctx.emit('giant:post', { stage: 'set', victim: q, at: at(p), variant: v.id });
    return { ok: true, result: { victim: q.name, variant: v.id, d: +rimDist(p, hoopOf(ctx)).toFixed(2) }, followup: v.id, followupWindow: POST.push };
  },
  end(ctx, why) {
    const p = ctx.p, D = ctx.data, post = D.post;
    stopDrive(ctx);
    if (D.victim) DP.release(ctx, D.victim, post?.finishing ? 'finish' : 'post end');
    post?.R?.end?.(post.finishing ? 'finish' : 'done');
    if (POSTS.get(p) === post) POSTS.delete(p);
    ctx.emit('giant:post', { stage: 'end', victim: D.victim, at: at(p), why, escaped: !!post?.escaped, finishing: !!post?.finishing });
  },
});
function stopDrive(ctx) { if (ctx.data.drive && !ctx.data.drive.done) ctx.data.drive.stop('ability end'); ctx.data.drive = null; }

// the shared start of a finish: take over the post (its victim; its slot)
function finishCheck(ctx) {
  const post = postOf(ctx.p);
  if (!post || post.escaped) return 'no post';
  if (moveBusy(ctx.p)) return 'busy';
  return slotBusy(ctx, ['giant.postForm']);
}
function takePost(ctx) {
  const p = ctx.p, post = postOf(p), D = ctx.data;
  D.victim = post?.victim || null;
  if (post) { post.finishing = true; DP.handOver(ctx.layer, D.victim, p, 'giant.postForm', post.run, 'finish'); }
  releaseOf(ctx.layer, p, 'giant.postForm', 'finish');
  return D.victim;
}

// ---------------------------------------------------------------- C*: POST DUNK
registerAbility({
  id: 'giant.postDunk', name: 'POST DUNK', kind: 'followup', cooldown: 0, icon: ICONS.postDunk,
  ai: { cat: 'shot', risk: 0.2 },
  desc: 'Near or under the rim: shove the defender aside and dunk over him.',
  copy: { ok: false, why: 'only from Post-Form' },
  requires: { ball: 'own', airborne: false },
  target: { kind: 'none' },
  phases: [['shove', POST_DUNK.shove], ['dunk', POST_DUNK.rise]],
  commitAt: 'shove', resolveAt: { phase: 'dunk', at: 0 },
  cancelOn: ['stun', 'ballLost', 'dead'],
  whiff: 'refund',
  check: finishCheck,
  start(ctx) {
    const q = takePost(ctx);
    occupy(ctx, [['shove', POST_DUNK.shove]], { move: 'locked' });
    guardBall(ctx, POST_DUNK.shove);
    ctx.emit('giant:finish', { variant: 'dunk', stage: 'gather', victim: q, at: at(ctx.p) });
  },
  enter: {
    shove(ctx) {
      const p = ctx.p, q = ctx.data.victim, h = hoopOf(ctx);
      if (!q) return;
      // aside and back: off GIANT's line to the rim (the side he is already on), a little toward the baseline
      const u = toRimU(p, h), side = Math.sign((q.pos.x - p.pos.x) * -u.y + (q.pos.y - p.pos.y) * u.x) || 1;
      const dir = { x: -u.y * side + u.x * 0.35, y: u.x * side + u.y * 0.35 };
      const r = DP.eligible(ctx, q, DP.KIND.KNOCK) ? null : DP.knockback(ctx, q, dir);
      ctx.data.shoved = !!r;
      passThrough(ctx, q);
      ctx.emit('giant:finish', { variant: 'dunk', stage: 'shove', victim: q, at: at(p), to: r?.to || null, resisted: !r });
    },
  },
  resolve(ctx) {
    const p = ctx.p, pl = playOf(ctx.layer);
    release(ctx, 'dunk');
    const r = pl ? dunkNow(pl, p) : legacyDunk(ctx);
    ctx.emit('giant:finish', { variant: 'dunk', stage: r.ok ? 'takeoff' : 'refused', at: at(p), reason: r.reason });
    return r.ok ? { ok: true, result: { variant: 'dunk', shoved: !!ctx.data.shoved } } : { ok: false, reason: r.reason || 'no dunk' };
  },
});

// ---------------------------------------------------------------- C*: POST HOOK
// the make chance at d ft (config POST_HOOK.odds, linear between the points)
export function hookOdds(d) {
  const T = POST_HOOK.odds;
  if (d <= T[0][0]) return T[0][1];
  for (let i = 1; i < T.length; i++) if (d <= T[i][0]) return lerp(T[i - 1][1], T[i][1], (d - T[i - 1][0]) / (T[i][0] - T[i - 1][0]));
  return T[T.length - 1][1];
}
registerAbility({
  id: 'giant.postHook', name: 'POST HOOK', kind: 'followup', cooldown: 0, icon: ICONS.postHook,
  ai: { cat: 'shot', risk: 0.25 },
  desc: 'Farther out: turn, the arm extended away from the defender, a high hook on its own arc.',
  copy: { ok: false, why: 'only from Post-Form' },
  requires: { ball: 'own', airborne: false },
  target: { kind: 'none' },
  phases: [['windup', POST_HOOK.windup], ['release', 0.02], ['follow', POST_HOOK.follow]],
  commitAt: 'windup', resolveAt: { phase: 'release', at: 0 },
  cancelOn: ['stun', 'ballLost', 'dead'],
  whiff: 'refund',
  check: finishCheck,
  start(ctx) {
    const p = ctx.p, q = takePost(ctx), h = hoopOf(ctx), c = rimOf(h), D = ctx.data;
    // sideways to the rim, the shooting arm on the side away from the defender
    const u = toRimU(p, h), side = q ? -(Math.sign((q.pos.x - p.pos.x) * -u.y + (q.pos.y - p.pos.y) * u.x) || 1) : 1;
    D.side = side; D.u = u; D.face = Math.atan2(u.y, u.x) - side * Math.PI / 2;
    D.c = c;
    occupy(ctx, [['windup', POST_HOOK.windup], ['release', 0.02]], { move: 'locked' });
    // (the play layer: the held ball is blockable in the windup like a shot's rise - a hook can be contested)
    const pl = playOf(ctx.layer);
    if (pl?.block?.addSource) { const off = pl.block.addSource(() => (ctx.phase === 'windup' && p.ball ? [{ ball: p.ball, by: p, kind: 'shot', held: true }] : [])); ctx.onEnd(off); D.offSrc = off; }
    ctx.emit('giant:finish', { variant: 'hook', stage: 'windup', victim: q, at: at(p), side, face: D.face });
  },
  step(ctx) { if (ctx.phase === 'windup') { ctx.p.facing = ctx.p.bodyFacing = ctx.data.face; ctx.p.vel.x = 0; ctx.p.vel.y = 0; } },
  resolve(ctx) {
    const p = ctx.p, D = ctx.data, h = hoopOf(ctx), pl = playOf(ctx.layer);
    D.offSrc?.(); D.offSrc = null;
    if (!p.ball) return { ok: false, reason: 'ball lost' };
    const d = rimDist(p, h);
    if (!pl) {
      // (the Styles layer: the engine's own shot from the post - its release error, its arc)
      release(ctx, 'hook');
      if (!ctx.engine.shoot(p)) return { ok: false, reason: 'no shot' };
      ctx.emit('giant:finish', { variant: 'hook', stage: 'release', at: at(p), d });
      return { ok: true, result: { variant: 'hook', d: +d.toFixed(2) } };
    }
    // the hook: released high and off the body, away from the defender, on a higher, softer arc than a jump shot.
    // One roll on its own seeded stream decides the make; a miss is aimed at the front of the rim (it rattles out).
    const R = { x: p.pos.x + -D.u.y * D.side * POST_HOOK.relSide, y: p.pos.y + D.u.x * D.side * POST_HOOK.relSide, z: (p.z || 0) + POST_HOOK.relZ };
    const odds = hookOdds(d), roll = ctx.rngFor('giant.hook').next(), made = roll < odds;
    const c = D.c, back = unit(R.x - c.x, R.y - c.y);
    const T = made ? { x: c.x, y: c.y, z: c.z } : { x: c.x + back.x * 0.95, y: c.y + back.y * 0.95, z: c.z + 0.1 };
    const tau = flightTime(d) * POST_HOOK.arc;
    release(ctx, 'hook');
    const r = launch(pl, p, { R, T, tau, hoop: h, kind: 'hook', info: { odds: +odds.toFixed(3), made, hook: true } });
    if (!r.ok) return { ok: false, reason: r.reason || 'refused' };
    pl.shoot.track?.(r.rec);
    ctx.emit('giant:finish', { variant: 'hook', stage: 'release', at: at(p), R, d, odds, made });
    return { ok: true, result: { variant: 'hook', d: +d.toFixed(2), odds: +odds.toFixed(3), made } };
  },
});

// ---------------------------------------------------------------- C*: STEP-BACK
registerAbility({
  id: 'giant.postStep', name: 'STEP-BACK', kind: 'followup', cooldown: 0, icon: ICONS.postStep,
  ai: { cat: 'shot', risk: 0.3 },
  desc: 'Disengage: a heavy step back off the defender into a jump shot.',
  copy: { ok: false, why: 'only from Post-Form' },
  requires: { ball: 'own', airborne: false },
  target: { kind: 'none' },
  phases: [['back', POST_STEP.back], ['plant', POST_STEP.plant], ['shot', POST_STEP.shot]],
  commitAt: 'back', resolveAt: { phase: 'shot', at: 0 },
  cancelOn: ['stun', 'ballLost', 'dead'],
  whiff: 'refund',
  check: finishCheck,
  start(ctx) {
    const p = ctx.p, q = takePost(ctx), h = hoopOf(ctx), D = ctx.data;
    D.from = at(p);
    D.dir = q ? unit(p.pos.x - q.pos.x, p.pos.y - q.pos.y) : (() => { const u = toRimU(p, h); return { x: -u.x, y: -u.y }; })();
    D.face = (() => { const c = rimOf(h); return Math.atan2(c.y - p.pos.y, c.x - p.pos.x); })();
    occupy(ctx, [['back', POST_STEP.back], ['plant', POST_STEP.plant]], { move: 'locked' });
    ctx.emit('giant:finish', { variant: 'step', stage: 'plant0', victim: q, at: at(p), dir: D.dir });
  },
  enter: {
    back(ctx) {
      const p = ctx.p, D = ctx.data, pl = playOf(ctx.layer);
      const plan = { dir: D.dir, speed: POST_STEP.speed, dur: POST_STEP.back, ball: 'carry' };
      const r = pl ? pl.move.dash(p, { ...plan, face: D.face, plant: true, act: slotId(ctx.ab.id) }) : ctx.engine.drive(p, plan);
      D.drive = r.ok ? r.handle : null;
      ctx.emit('giant:finish', { variant: 'step', stage: 'back', at: at(p), dir: D.dir });
    },
    plant(ctx) {
      const p = ctx.p;
      stopDrive(ctx); p.vel.x = 0; p.vel.y = 0; p.facing = p.bodyFacing = ctx.data.face;
      ctx.emit('giant:finish', { variant: 'step', stage: 'plant', at: at(p), from: ctx.data.from });
    },
  },
  resolve(ctx) {
    const p = ctx.p, pl = playOf(ctx.layer), h = hoopOf(ctx), c = rimOf(h);
    release(ctx, 'shot');
    let ok;
    if (pl) { const r = pl.shoot.begin(p, { aim: { x: c.x, y: c.y }, hold: true, dir: { x: 0, y: 0 } }); ok = !!(r.ok || r.buffered); }
    else ok = ctx.engine.shoot(p);
    ctx.emit('giant:finish', { variant: 'step', stage: ok ? 'shot' : 'refused', at: at(p) });
    return ok ? { ok: true, end: !pl, result: { variant: 'step', sep: +dist(p.pos, ctx.data.from).toFixed(2) } } : { ok: false, reason: 'no shot' };
  },
  end(ctx) { stopDrive(ctx); },
});

// ================================================================ V on ball: CHARGE
registerAbility({
  id: 'giant.charge', name: 'CHARGE', kind: 'base', cooldown: CHARGE.cooldown, icon: ICONS.charge,
  ai: { cat: 'move', risk: 0.3, dist: Math.round(CHARGE.speed * CHARGE.dash) },
  desc: 'A short shoulder dash with i-frames: opponents in its path go down. A wall that plants at the end.',
  copy: { ok: true, why: 'works alone with the ball', followups: 'none' },
  requires: { ball: 'own', airborne: false },
  target: { kind: 'direction' },
  phases: [['lower', CHARGE.lower], ['dash', CHARGE.dash], ['plant', CHARGE.plant]],
  commitAt: 'lower', resolveAt: { phase: 'plant', at: 0 },
  cancelOn: ['stun', 'ballLost', 'dead'],
  // directive 09 §16: free-direction movement (no opponent needed: it knocks down whoever is in its path, else it is
  // just a dash); the plant ring is cosmetic (the slot is given back there): the next ability may start
  freeFrom: 'plant',
  check(ctx) { const p = ctx.p; if (postBusy(ctx)) return 'busy'; if (moveBusy(p)) return 'busy'; return slotBusy(ctx); },
  start(ctx) {
    const p = ctx.p, D = ctx.data;
    D.dir = unit(ctx.target.dir.x, ctx.target.dir.y); D.from = at(p); D.hits = []; D.hit = new Set(); D.met = new Set();
    occupy(ctx, [['lower', CHARGE.lower], ['dash', CHARGE.dash]], { protect: CHARGE.protect, move: 'locked' });
    guardBall(ctx, CHARGE.lower + CHARGE.dash);
    p.facing = p.bodyFacing = Math.atan2(D.dir.y, D.dir.x);
    ctx.emit('giant:charge', { stage: 'lower', dir: D.dir, at: at(p) });
  },
  enter: {
    dash(ctx) {
      const p = ctx.p, D = ctx.data, pl = playOf(ctx.layer);
      // the bodies it knocks down (and anyone already on the floor) don't stop it: a moving wall
      const off = ctx.engine.addBodyPairFilter((a, b) => {
        if (a !== p && b !== p) return undefined;
        const q = a === p ? b : a;
        return q && (D.hit.has(q) || q.down) ? false : undefined;
      });
      ctx.onEnd(off);
      const plan = { dir: D.dir, speed: CHARGE.speed, dur: CHARGE.dash + 0.02, ball: 'carry' };
      const r = pl ? pl.move.dash(p, { ...plan, act: slotId(ctx.ab.id) }) : ctx.engine.drive(p, plan);
      D.drive = r.ok ? r.handle : null;
      D.prev = at(p);
      ctx.emit('giant:charge', { stage: 'go', dir: D.dir, at: at(p) });
    },
    plant(ctx) {
      const p = ctx.p;
      stopDrive(ctx);
      const v = Math.hypot(p.vel.x, p.vel.y), top = 6;
      if (v > top) { p.vel.x *= top / v; p.vel.y *= top / v; }
      release(ctx, 'plant');
      ctx.emit('giant:charge', { stage: 'plant', dir: ctx.data.dir, at: at(p), from: ctx.data.from, hits: ctx.data.hits.length });
    },
  },
  // the swept hit test, every substep of the dash: the segment the body covered (plus a short look ahead) against each
  // opponent; a hit knocks him down once (D.hit); an opponent who can't be knocked down (immune, held by another
  // move) stops the charge at his body - nobody is passed through who wasn't hit
  step(ctx) {
    if (ctx.phase !== 'dash' || ctx.data.crashed) return;
    const p = ctx.p, D = ctx.data, E = ctx.engine;
    const a = D.prev || at(p), v = Math.hypot(p.vel.x, p.vel.y);
    const b = { x: p.pos.x + D.dir.x * CHARGE.look, y: p.pos.y + D.dir.y * CHARGE.look };
    D.prev = at(p);
    if (v < 0.5 && ctx.phaseT > 0.05) return;
    // a teammate in the lane: the charge pulls up short of him (never through, never a body slam on a teammate)
    for (const q of ctx.world.athletes) {
      if (q === p || !E.sameTeam(p, q) || !E.inPlay(q) || q.down || (q.z || 0) > 2.5) continue;
      const s = segDist(a, b, q.pos), rel = unit(q.pos.x - a.x, q.pos.y - a.y);
      if (s.d > CHARGE.hitR || rel.x * D.dir.x + rel.y * D.dir.y < CHARGE.corridor) continue;
      D.crashed = true; D.met.add(q);
      stopDrive(ctx); p.vel.x = 0; p.vel.y = 0;
      ctx.emit('giant:charge', { stage: 'crash', victim: q, at: at(p), why: 'teammate' });
      return;
    }
    for (const q of E.opponentsOf(p)) {
      if (D.hit.has(q) || !E.inPlay(q) || q.down) continue;
      if ((q.z || 0) > 2.5) continue;                       // (over the shoulder: a jumper in the air isn't in the path)
      const s = segDist(a, b, q.pos);
      if (s.d > CHARGE.hitR) continue;
      const rel = unit(q.pos.x - a.x, q.pos.y - a.y);
      if (rel.x * D.dir.x + rel.y * D.dir.y < CHARGE.corridor && dist(q.pos, a) > 0.3) continue;
      const why = DP.eligible(ctx, q, DP.KIND.RAGDOLL);
      if (!why) {
        // down and away from the path, to the side he stands on
        const lat = Math.sign((q.pos.x - p.pos.x) * -D.dir.y + (q.pos.y - p.pos.y) * D.dir.x) || 1;
        const r = DP.ragdoll(ctx, q, { x: -D.dir.y * lat + D.dir.x * 0.7, y: D.dir.x * lat + D.dir.y * 0.7 });
        if (r) {
          D.hit.add(q); D.hits.push({ who: q, t: ctx.t, to: r.to });
          ctx.emit('giant:charge', { stage: 'hit', victim: q, at: at(q), dir: D.dir, to: r.to });
          continue;
        }
      }
      // a body that stands his ground: the charge stops there (no tunnelling, no launch)
      D.crashed = true; D.met.add(q);
      stopDrive(ctx); p.vel.x = 0; p.vel.y = 0;
      ctx.emit('giant:charge', { stage: 'crash', victim: q, at: at(p), why: why || 'resisted' });
      return;
    }
  },
  resolve(ctx) {
    const D = ctx.data;
    return { ok: true, result: { hits: D.hits.map((h) => h.who.name), crashed: !!D.crashed, dist: +dist(ctx.p.pos, D.from).toFixed(2) } };
  },
  end(ctx) { stopDrive(ctx); },
});

// ================================================================ V off ball: SNATCH BLOCK
// the shooter it can lock onto: an opponent within range whose shot / layup / dunk is starting (or whose shot ball has
// just left his hands and is still rising)
function shooting(ctx, q) {
  const pl = playOf(ctx.layer);
  if (q.ball) {
    if (pl) return [ACT.SHOOT, ACT.LAYUP, ACT.DUNK].some((a) => pl.actions.is(q, a)) ? 'held' : null;
    return q.move?.shot || q.sc?.pending ? 'held' : null;
  }
  return flightBall(ctx, q) ? 'flight' : null;
}
function flightBall(ctx, q) {
  for (const b of ctx.engine.gameBalls()) if (!b.heldBy && b.shot && !b.shot.judged && (b.shot.by === q || b.by === q) && b.vz > 0) return b;
  return null;
}
function snatchTarget(ctx) {
  let best = null, bd = Infinity;
  for (const q of ctx.engine.opponentsOf(ctx.p)) {
    if (!ctx.engine.inPlay(q)) continue;
    const d = dist(q.pos, ctx.p.pos);
    if (d > SNATCH.lockRange || d >= bd || !shooting(ctx, q)) continue;
    best = q; bd = d;
  }
  return best;
}
// with no shooter to lock onto: where to jump - the nearest ball in the air (a pass, a shot) or loose within aimR, a
// little along its path; else a human's stick (a short hop that way); else nowhere (straight up)
function snatchAim(ctx) {
  const p = ctx.p, E = ctx.engine;
  let best = null, bd = SNATCH.aimR;
  for (const b of E.gameBalls()) {
    if (b.heldBy) continue;
    const P = { x: b.x + (b.vx || 0) * 0.3, y: b.y + (b.vy || 0) * 0.3 }, d = dist(P, p.pos);
    if (d < bd) { bd = d; best = P; }
  }
  if (best) return best;
  const d = ctx.layer.gate?.rawInput?.(p)?.dir;
  return d && Math.hypot(d.x, d.y) > 0.1 ? { x: p.pos.x + d.x * 4, y: p.pos.y + d.y * 4 } : null;
}
// in the air (the play layer): anything near is his - an opponent's pass in flight (an interception), and a loose ball
// (a recover). Opponents' shots go through the block volume above (a capture). One ball per jump.
function airSnatch(ctx) {
  const p = ctx.p, D = ctx.data, pl = playOf(ctx.layer), E = ctx.engine;
  if (!pl?.ball || p.ball) return;
  const v = snatchVolume(p, D.t0, ctx.layer.now());
  if (!v) return;
  const F = pl.ball.flight?.();
  if (SNATCH.grabPasses && F && !F.done && F.ball && !F.ball.heldBy && inVol(v, F.ball)) {
    const from = F.from || F.by || F.ball.by || null;
    if (!from || !E.sameTeam(from, p)) {
      const r = pl.ball.transfer(F.ball, p, 'intercept', { flight: F });
      if (r?.ok) { D.caught = { kind: 'pass', at: { x: F.ball.x, y: F.ball.y, z: F.ball.z }, t: ctx.t }; return; }
    }
  }
  if (!SNATCH.grabLoose) return;
  for (const b of E.gameBalls()) {
    if (b.heldBy || (F && !F.done && F.ball === b) || (b.shot && !b.shot.judged) || !inVol(v, b)) continue;
    const r = pl.ball.transfer(b, p, 'recover');
    if (r?.ok) { D.caught = { kind: 'loose', at: { x: b.x, y: b.y, z: b.z }, t: ctx.t }; return; }
  }
}
// the catch volume: his hands up, around his body, from z0 to the reach above his feet (height-aware: it rises and
// falls with the jump - never a bigger footprint on the floor)
export function snatchVolume(p, t0, now) {
  if (p.grounded !== false || p.down || now - t0 < SNATCH.activeFrom) return null;
  const z = p.z || 0;
  return { x: p.pos.x, y: p.pos.y, r: SNATCH.r, z0: z + SNATCH.z0, z1: z + SNATCH.reach };
}
const inVol = (v, b) => !!v && Math.hypot(b.x - v.x, b.y - v.y) <= v.r && b.z >= v.z0 && b.z <= v.z1;

registerAbility({
  id: 'giant.snatch', name: 'SNATCH BLOCK', kind: 'base', cooldown: SNATCH.cooldown, icon: ICONS.snatch,
  ai: { cat: 'block', risk: 0.35, dist: SNATCH.lockRange },
  desc: 'Off the ball, any time: a very high jump with a wide reach that snatches an opponent\'s shot, layup, dunk or pass (or a loose ball) out of the air. Timing matters; a miss gives nothing.',
  copy: { ok: true, why: 'works alone off the ball', followups: 'none' },
  requires: { ball: 'none' },
  target: { kind: 'none' },
  phases: [['load', SNATCH.load], ['air', SNATCH.air], ['land', SNATCH.land]],
  commitAt: 'load', resolveAt: { phase: 'land', at: 0 },
  cancelOn: ['stun', 'dead'],
  acquire: { window: SNATCH.acquireWindow, reasons: ['no shot'] },
  check(ctx) {
    if (!ctx.p.grounded || ctx.p.jumpState) return 'in air';
    if (!SNATCH.anytime && !snatchTarget(ctx)) return 'no shot';
    return slotBusy(ctx);
  },
  start(ctx) {
    const p = ctx.p, q = snatchTarget(ctx), D = ctx.data;
    D.q = q; D.caught = null;
    occupy(ctx, [['load', SNATCH.load]], { move: 'locked' });
    const look = q ? q.pos : snatchAim(ctx);
    if (look) p.facing = p.bodyFacing = Math.atan2(look.y - p.pos.y, look.x - p.pos.x);
    ctx.emit('giant:snatch', { stage: 'lock', victim: q, at: at(p) });
  },
  enter: {
    air(ctx) {
      const p = ctx.p, D = ctx.data, q = D.q, pl = playOf(ctx.layer);
      release(ctx, 'air');
      // where the ball will be: the held ball at the shooter, a flying one a little along its path; with no shooter
      // (any time): a ball in the air close by, else the stick, else straight up
      const fb = q ? flightBall(ctx, q) : null;
      const tgt = q ? (fb ? { x: fb.x + (fb.vx || 0) * 0.25, y: fb.y + (fb.vy || 0) * 0.25 } : { x: q.pos.x, y: q.pos.y }) : (snatchAim(ctx) || at(p));
      const vz = Math.sqrt(2 * G * SNATCH.apex), tApex = vz / G;
      const L = dist(tgt, p.pos), u = unit(tgt.x - p.pos.x, tgt.y - p.pos.y);
      const sp = Math.min(SNATCH.lunge, Math.max(0, L - 1) / tApex);
      airborne(p, vz);
      p.vel.x = u.x * sp; p.vel.y = u.y * sp;
      D.t0 = ctx.layer.now(); D.dir = u; D.sp = sp; D.from = at(p);
      const now = () => ctx.layer.now();
      if (pl?.block?.addVolume) {
        // the play layer: an ability volume whose block is a CAPTURE, only on the shooter it locked onto, plus his
        // released shot ball as a source (a block candidate while it rises)
        // (any shooter on the other team inside the volume, not only the one it locked onto - the user's request)
        D.offVol = pl.block.addVolume(p, (pp) => snatchVolume(pp, D.t0, now()), { until: now() + SNATCH.air + 0.05, source: 'giant.snatch', ability: true, kinds: SNATCH.kinds, outcome: 'capture', filter: (c) => !!c.by && c.by !== p && !ctx.engine.sameTeam(c.by, p), once: true, sides: false });
        D.offSrc = pl.block.addSource(() => { const out = []; for (const o of ctx.engine.opponentsOf(p)) { const f = flightBall(ctx, o); if (f) out.push({ ball: f, by: o, kind: 'shot', held: false }); } return out; });
        D.offEv = ctx.layer.bus.on(EV.BLOCK, (e) => { if (e.who === p && e.source === 'giant.snatch' && !D.caught) D.caught = { kind: e.kind, at: e.at || at(p), t: ctx.t }; });
        ctx.onEnd(() => { D.offVol?.(); D.offSrc?.(); D.offEv?.(); });
      }
      ctx.emit('giant:snatch', { stage: 'launch', victim: q, at: at(p), dir: u, speed: sp });
    },
    land(ctx) {
      const D = ctx.data;
      D.offVol?.(); D.offSrc?.(); D.offVol = D.offSrc = null;
      ctx.emit('giant:snatch', { stage: D.caught ? 'land' : 'miss', at: at(ctx.p), caught: !!D.caught });
    },
  },
  step(ctx) {
    const p = ctx.p, D = ctx.data;
    if (ctx.phase !== 'air') return;
    // down again: the air is over
    if (ctx.phaseT > 0.08 && p.grounded !== false) { ctx.next(); return; }
    if (!D.caught && !playOf(ctx.layer)) legacySnatch(ctx);
    if (!D.caught && playOf(ctx.layer)) airSnatch(ctx);
    if (D.caught && !D.told) { D.told = true; ctx.emit('giant:snatch', { stage: 'capture', victim: D.q, at: D.caught.at, kind: D.caught.kind }); }
  },
  resolve(ctx) {
    const D = ctx.data;
    if (!D.caught || !ctx.p.ball) return { ok: false, reason: 'missed' };
    return { ok: true, result: { victim: D.q?.name ?? null, kind: D.caught.kind } };
  },
});
// the Styles layer: the same volume, judged here - the shooter's held ball (recipe A, a steal while shooting) or his
// flying shot ball (grab: it is judged a miss)
function legacySnatch(ctx) {
  const p = ctx.p, D = ctx.data, q = D.q, E = ctx.engine;
  const v = snatchVolume(p, D.t0, ctx.layer.now());
  if (!v || !q) return;
  if (q.ball && (q.move?.shot || q.sc?.pending) && inVol(v, q.ball)) {
    const r = E.steal(q, p, { how: 'snatch', shooting: true });
    if (r.ok) { D.caught = { kind: q.move?.plan?.family === 'dunk' ? 'dunk' : 'shot', at: { x: p.pos.x, y: p.pos.y, z: v.z1 - 1 }, t: ctx.t }; secure(ctx); }
    return;
  }
  // (goaltending: a shot ball only while it still rises - with the user's higher reach, 16 ft at the apex, a falling
  // ball over the rim was his every time and 1v1 games ended 0-0: qa.pairings1v1, 2026-12-06)
  const fb = flightBall(ctx, q) || E.gameBalls().find((b) => !b.heldBy && b.shot && !b.shot.judged && (b.shot.by === q || b.by === q) && b.vz > 0);
  if (fb && inVol(v, fb)) {
    const r = E.grab(p, fb, { how: 'snatch' });
    if (r.ok) { D.caught = { kind: 'shot', at: { x: fb.x, y: fb.y, z: fb.z }, t: ctx.t }; secure(ctx); }
  }
}
// (the Styles layer: the caught ball is his through the landing - the shooter's hands right there don't strip it back
// in the same breath; the play layer's capture transfer does this itself)
function secure(ctx) { ctx.apply(ctx.p, { id: 'giant.secured', cat: 'buff', flags: { noStrip: true }, dur: SNATCH.air + SNATCH.land + 0.3, show: false }); }

// ================================================================ awakened C: NOTHING AGAINST ME (once)
function namTarget(ctx) {
  let best = null, bd = Infinity;
  for (const q of ctx.engine.opponentsOf(ctx.p)) {
    const d = dist(q.pos, ctx.p.pos);
    if (d > NAM.range || d >= bd || DP.eligible(ctx, q, DP.KIND.CINE)) continue;
    best = q; bd = d;
  }
  return best;
}
// the slam (the ball leaves through the ring): the pin / the aftermath on the victim, once
function onSlam(ctx, fn) {
  const pl = playOf(ctx.layer), p = ctx.p, D = ctx.data;
  if (pl) { const off = ctx.layer.bus.on(FINISH_EV.RIM, (e) => { if (e.who === p && !D.slammed) { D.slammed = true; fn(e); } }); ctx.onEnd(off); }
  return () => { if (!D.slammed) { D.slammed = true; fn({ who: p, legacy: true }); } };
}
registerAbility({
  id: 'giant.nam', name: 'NOTHING AGAINST ME', kind: 'awakened', cooldown: 0, uses: NAM.uses, icon: ICONS.nam,
  ai: { cat: 'shot', risk: 0.2, dist: NAM.range },
  desc: 'Once per Awakening: overpower the defender back to the rim and dunk on him, leaving him flat under the hoop.',
  copy: { ok: true, why: 'works alone with the ball and a defender', followups: 'none' },
  requires: { ball: 'own', awakened: true, airborne: false },
  target: { kind: 'none' },
  phases: [['engage', NAM.engage], ['dominate', NAM.dominateMax], ['dunk', NAM.dunk], ['pin', 0.2]],
  commitAt: 'engage', resolveAt: { phase: 'dunk', at: 0 },
  cancelOn: ['stun', 'ballLost', 'dead'],
  whiff: 'refund',
  check(ctx) {
    const p = ctx.p;
    if (postBusy(ctx)) return 'busy';
    if (moveBusy(p)) return 'busy';
    if (rimDist(p, hoopOf(ctx)) > NAM.maxRim) return 'too far';
    if (!namTarget(ctx)) return 'no defender';
    return slotBusy(ctx);
  },
  start(ctx) {
    const p = ctx.p, q = namTarget(ctx), D = ctx.data, h = hoopOf(ctx);
    D.victim = q; D.u = toRimU(p, h); D.d0 = rimDist(p, h);
    if (playOf(ctx.layer)) { const r = reserve(ctx, [q], { kind: 'giant.nam', prio: PLAY.reservePrio.nam, ball: true, stunOk: [q] }); D.R = r.R; ctx.onEnd(() => D.R?.end?.('done')); }
    occupy(ctx, [['engage', NAM.engage], ['dominate', NAM.dominateMax]], { protect: [[PROT.STEAL, PROT_KIND.IFRAME, 'engage'], [PROT.STEAL, PROT_KIND.IFRAME, 'dominate'], [PROT.STEAL_ABILITY, PROT_KIND.IFRAME, 'dominate']], move: 'locked' });
    guardBall(ctx, NAM.engage + NAM.dominateMax);
    const hold = NAM.engage + NAM.dominateMax + NAM.dunk + 0.4;
    D.cine = DP.cineMove(ctx, q, { x: p.pos.x + D.u.x * POST.sep, y: p.pos.y + D.u.y * POST.sep }, { slide: NAM.engage * 0.8, hold, face: Math.atan2(-D.u.y, -D.u.x) });
    passThrough(ctx, q);
    D.slam = onSlam(ctx, () => pin(ctx));
    p.facing = p.bodyFacing = Math.atan2(D.u.y, D.u.x);
    ctx.emit('giant:nam', { stage: 'engage', victim: q, at: at(p), dir: D.u });
  },
  enter: {
    dominate(ctx) {
      const p = ctx.p, D = ctx.data, pl = playOf(ctx.layer);
      if (!D.cine) { ctx.next(); return; }
      D.cine.status.data.done = true;              // (from here GIANT carries him: follow() every substep)
      D.dur = Math.max(0.15, Math.min(NAM.dominateMax, (D.d0 - NAM.toRim) / NAM.speed));
      const plan = { dir: D.u, speed: NAM.speed, dur: D.dur, ball: 'carry' };
      const r = pl ? pl.move.dash(p, { ...plan, face: Math.atan2(D.u.y, D.u.x), plant: true, act: slotId(ctx.ab.id) }) : ctx.engine.drive(p, plan);
      D.drive = r.ok ? r.handle : null;
      ctx.emit('giant:nam', { stage: 'dominate', victim: D.victim, at: at(p), dir: D.u, dur: D.dur });
    },
    dunk(ctx) { stopDrive(ctx); },
  },
  step(ctx) {
    const p = ctx.p, D = ctx.data, q = D.victim;
    if (ctx.phase !== 'dominate' || !D.cine) return;
    const spot = { x: p.pos.x + D.u.x * POST.sep, y: p.pos.y + D.u.y * POST.sep };
    const r = DP.follow(ctx, q, spot.x, spot.y, { x: p.vel.x, y: p.vel.y }, Math.atan2(-D.u.y, -D.u.x));
    if (ctx.phaseT >= D.dur - 1e-9 || rimDist(p, hoopOf(ctx)) <= NAM.toRim || (r && Math.hypot(r.x - spot.x, r.y - spot.y) > 0.4)) ctx.next();
  },
  resolve(ctx) {
    const p = ctx.p, D = ctx.data, pl = playOf(ctx.layer);
    release(ctx, 'dunk');
    let r;
    if (pl) {
      // (request 14: the protection lives exactly as long as the dunk - its gather, rise and rim frame - not a timer)
      r = dunkNow(pl, p, blockRows(PLAY.nam.by));
    } else r = legacyDunk(ctx, { guard: true, onRelease: () => D.slam() });
    ctx.emit('giant:nam', { stage: r.ok ? 'rise' : 'refused', victim: D.victim, at: at(p), reason: r.reason });
    return r.ok ? { ok: true, result: { victim: D.victim?.name } } : { ok: false, reason: r.reason || 'no dunk' };
  },
  end(ctx) {
    const D = ctx.data;
    stopDrive(ctx);
    if (D.victim && !D.pinned) DP.release(ctx, D.victim, 'nam end');
  },
});
function pin(ctx) {
  const D = ctx.data, q = D.victim, p = ctx.p;
  if (!q || D.pinned) return;
  D.pinned = true;
  DP.release(ctx, q, 'pin');
  // flattened under the hoop: down where he stands, toward the baseline side of GIANT
  const r = DP.ragdoll(ctx, q, { x: D.u.x, y: D.u.y }, { dur: NAM.pin, dist: 0.4, cause: 'cine', name: 'PINNED' });
  ctx.emit('giant:nam', { stage: 'pin', victim: q, at: at(q), by: at(p), ok: !!r });
}

// ================================================================ awakened B: CONTACT DUNK (twice per Awakening)
function cdTarget(ctx) {
  let best = null, bd = Infinity;
  for (const q of ctx.engine.opponentsOf(ctx.p)) {
    const d = dist(q.pos, ctx.p.pos);
    if (d > CONTACT.pullRange || d >= bd || DP.eligible(ctx, q, DP.KIND.CINE)) continue;
    best = q; bd = d;
  }
  return best;
}
registerAbility({
  id: 'giant.contactDunk', name: 'CONTACT DUNK', kind: 'awakened', cooldown: CONTACT.cooldown, uses: CONTACT.uses, icon: ICONS.contactDunk,
  ai: { cat: 'shot', risk: 0.2, dist: CONTACT.maxRim },
  desc: 'Twice per Awakening: the nearest opponent is pulled in front of you and dunked on with one hand.',
  copy: { ok: true, why: 'works alone with the ball near the rim', followups: 'none' },
  requires: { ball: 'own', awakened: true, airborne: false },
  target: { kind: 'none' },
  phases: [['acquire', CONTACT.acquire], ['pull', CONTACT.pull], ['dunk', CONTACT.dunk], ['after', 0.15]],
  commitAt: 'acquire', resolveAt: { phase: 'dunk', at: 0 },
  cancelOn: ['stun', 'ballLost', 'dead'],
  whiff: 'refund',
  check(ctx) {
    const p = ctx.p;
    if (postBusy(ctx)) return 'busy';
    if (moveBusy(p)) return 'busy';
    if (rimDist(p, hoopOf(ctx)) > CONTACT.maxRim) return 'too far';
    if (!cdTarget(ctx)) return 'no opponent';
    return slotBusy(ctx);
  },
  start(ctx) {
    const p = ctx.p, q = cdTarget(ctx), D = ctx.data, h = hoopOf(ctx);
    D.victim = q; D.u = toRimU(p, h); D.from = at(q);
    if (playOf(ctx.layer)) { const r = reserve(ctx, [q], { kind: 'giant.contactDunk', prio: PLAY.reservePrio.contactDunk, ball: true, stunOk: [q] }); D.R = r.R; ctx.onEnd(() => D.R?.end?.('done')); }
    occupy(ctx, [['acquire', CONTACT.acquire], ['pull', CONTACT.pull]], { protect: [[PROT.STEAL, PROT_KIND.IFRAME, 'acquire'], [PROT.STEAL, PROT_KIND.IFRAME, 'pull']], move: 'locked' });
    guardBall(ctx, CONTACT.acquire + CONTACT.pull);
    // he is held where he stands from the acquisition (no control), then pulled
    D.cine = DP.cineMove(ctx, q, at(q), { slide: 0.01, hold: CONTACT.acquire + CONTACT.pull + CONTACT.dunk + 0.3 });
    passThrough(ctx, q);
    D.slam = onSlam(ctx, () => aftermath(ctx));
    p.facing = p.bodyFacing = Math.atan2(q.pos.y - p.pos.y, q.pos.x - p.pos.x);
    ctx.emit('giant:cd', { stage: 'acquire', victim: q, at: at(p), from: D.from });
  },
  enter: {
    pull(ctx) {
      const p = ctx.p, D = ctx.data, q = D.victim;
      if (!D.cine) return;
      const to = { x: p.pos.x + D.u.x * CONTACT.front, y: p.pos.y + D.u.y * CONTACT.front };
      D.to = DP.cineRetarget(ctx, q, to, { slide: CONTACT.pull * 0.9, face: Math.atan2(-D.u.y, -D.u.x) });
      p.facing = p.bodyFacing = Math.atan2(D.u.y, D.u.x);
      ctx.emit('giant:cd', { stage: 'pull', victim: q, from: at(q), to: D.to, at: at(p) });
    },
  },
  resolve(ctx) {
    const p = ctx.p, D = ctx.data, pl = playOf(ctx.layer);
    if (!D.cine) return { ok: false, reason: 'no opponent' };
    release(ctx, 'dunk');
    let r;
    if (pl) {
      r = dunkNow(pl, p, blockRows(PLAY.contactDunk.by));
    } else r = legacyDunk(ctx, { guard: true, onRelease: () => D.slam() });
    ctx.emit('giant:cd', { stage: r.ok ? 'dunk' : 'refused', victim: D.victim, at: at(p), reason: r.reason });
    return r.ok ? { ok: true, result: { victim: D.victim?.name, pulled: +dist(D.from, D.to || D.from).toFixed(2) } } : { ok: false, reason: r.reason || 'no dunk' };
  },
  end(ctx) {
    const D = ctx.data;
    if (D.victim && !D.down) DP.release(ctx, D.victim, 'contact dunk end');
  },
});
function aftermath(ctx) {
  const D = ctx.data, q = D.victim;
  if (!q || D.down) return;
  D.down = true;
  DP.release(ctx, q, 'dunked on');
  const r = DP.ragdoll(ctx, q, { x: -D.u.x, y: -D.u.y }, { dur: CONTACT.down, dist: 1.2 });
  ctx.emit('giant:cd', { stage: 'after', victim: q, at: at(q), ok: !!r, left: ctx.p.anime ? ctx.layer.abilities.stateOf(ctx.p, ctx.ab).uses : null });
}

// ================================================================ T: POSTERIZER
export const ZONE_SPEED = 'giant.posterizer.speed', ZONE_DUNK = 'giant.posterizer.dunk';
const speedCaps = (play) => (play ? { runSpeed: { mul: ZONE.speed }, 'pp.move.run': { mul: ZONE.speed }, 'pp.move.ballRun': { mul: ZONE.speed } } : { runSpeed: { mul: ZONE.speed } });
registerZone({
  id: 'giant.posterizer', name: 'POSTERIZER', style: ID, dur: ZONE.dur,
  blurb: 'Your dunks are unblockable (ordinary blocks); faster inside the 2-point area.',
  // directive 11 (docs/anime/zones.md): what this Zone does, general (any Style) or Style-specific
  components: [
    { id: 'dunk', kind: 'general', tag: 'dunk', text: 'Your dunks are unblockable by ordinary blocks (ability blocks still count)' },
    { id: 'paint', kind: 'general', tag: 'movement', text: 'Faster inside the 2-point area' },
  ],
  start(ctx) {
    const p = ctx.p, pl = playOf(ctx.layer), D = ctx.data;
    D.inside = null; D.crossings = 0;
    if (pl) {
      // every dunk of his while it lasts: ordinary blocks can't touch it (PROT.BLOCK); ability volumes still can
      D.off = ctx.layer.bus.on(EV.ACT_START, (e) => {
        if (e.who !== p || e.act !== ACT.DUNK) return;
        pl.block.unblockable(p, { by: PLAY.posterizer.by, dur: ZONE.dunkGuard, source: 'giant.posterizer' });
        ctx.layer.bus.emit('giant:zone', { who: p, stage: 'dunkGuard', at: at(p) });
      });
    }
    zoneRegion(ctx);
  },
  step(ctx) {
    zoneRegion(ctx);
    // the Styles layer: his dunk in the air carries a ZONE-sourced noStrip (LOCK's UNBREAKABLE still blocks it: it
    // counters zone dunks, never ability ones)
    if (!playOf(ctx.layer)) {
      const p = ctx.p, dunking = !!p.ball && !!p.move?.shot && (p.move.plan?.family === 'dunk' || (!p.grounded && rimDist(p, ctx.engine.attackHoop(p)) < 7));
      if (dunking && !ctx.status.has(p, ZONE_DUNK)) { ctx.apply(p, { id: ZONE_DUNK, cat: 'buff', flags: { noStrip: true }, dur: ZONE.dunkGuard, source: 'giant.posterizer', show: false }); ctx.layer.bus.emit('giant:zone', { who: p, stage: 'dunkGuard', at: at(p) }); }
    }
  },
  end(ctx) { ctx.data.off?.(); ctx.status.remove(ctx.p, ZONE_SPEED, 'zone end'); },
});
// the 2-point area boost: on as he crosses in, off as he crosses out - one status (replaced, never stacked)
function zoneRegion(ctx) {
  const p = ctx.p, D = ctx.data, h = ctx.engine.attackHoop(p), inside = inTwoPoint(p.pos.x, p.pos.y, h);
  if (inside === D.inside) return;
  if (D.inside !== null) D.crossings++;
  D.inside = inside;
  if (inside) ctx.apply(p, { id: ZONE_SPEED, name: null, cat: 'buff', family: 'giant.posterizer', caps: speedCaps(!!playOf(ctx.layer)), dur: ctx.left + 0.1, stack: 'replace', show: false, source: 'giant.posterizer' });
  else ctx.status.remove(p, ZONE_SPEED, 'left the 2-point area');
  ctx.layer.bus.emit('giant:zone', { who: p, stage: inside ? 'enter' : 'exit', at: at(p) });
}

// ================================================================ the Style
registerStyle({
  id: ID, name: 'GIANT', title: 'The Unstoppable Force', rarity: 'mythic',
  desc: 'Power forward, interior scorer and rim protector (Basketball: Zero Giant; Atsushi Murasakibara).',
  blurb: 'Back them down, run them over, take their shot out of the air.',
  palette: { main: PALETTE.main, awaken: PALETTE.awaken, zone: PALETTE.zone, deep: PALETTE.deep, light: PALETTE.light, dark: PALETTE.dark, core: PALETTE.core, dust: PALETTE.dust },
  slots: { a1: 'giant.postForm', a2: { onBall: 'giant.charge', offBall: 'giant.snatch' } },
  moves: [['C', 'POST-FORM'], ['C', 'POST DUNK / POST HOOK / STEP-BACK (during Post-Form)'], ['V', 'CHARGE (with the ball)'], ['V', 'SNATCH BLOCK (without)'], ['G', 'NOTHING AGAINST ME'], ['C', 'NOTHING AGAINST ME (awakened)'], ['B', 'CONTACT DUNK x2'], ['T', 'POSTERIZER']],
  zoneInfo: [{ id: 'giant.posterizer', name: 'POSTERIZER', blurb: 'Your dunks are unblockable (ordinary blocks); faster inside the 2-point area.' }],
  awakening: {
    id: 'giant.awaken', name: 'NOTHING AGAINST ME', requires: { ball: 'own' }, dur: AWAKEN.dur,
    slots: { a1: 'giant.nam', a3: 'giant.contactDunk' }, cine: 'giant.awaken',
    start(ctx) { ctx.layer.bus.emit('giant:awaken', { who: ctx.p, stage: 'on', at: at(ctx.p) }); },
  },
  zones: ['giant.posterizer'],
  ai: AI,
  dev: {
    forces: [
      { label: 'Post: dunk', key: FORCE.variant, value: 'dunk' },
      { label: 'Post: hook', key: FORCE.variant, value: 'hook' },
      { label: 'Post: step-back', key: FORCE.variant, value: 'step' },
    ],
    // overlays, world pixels: the Post-Form engage range and the dunk / hook rings round the rim, the displacement
    // paths in flight, Charge's swept corridor, Snatch Block's lock range and its catch volume (top ring = reach)
    draw(c, p, layer, PPF) {
      const E = layer.engine, h = E.attackHoop(p), rim = rimOf(h);
      const dot = (x, y, col) => { c.fillStyle = col; c.fillRect(Math.round(x * PPF), Math.round(y * PPF), 1, 1); };
      const ring = (x, y, r, col, n = 48, skip = 1) => { for (let i = 0; i < n; i++) { if (i % skip) continue; const a = (i / n) * Math.PI * 2; dot(x + Math.cos(a) * r, y + Math.sin(a) * r, col); } };
      ring(p.pos.x, p.pos.y, POST.range, PALETTE.main, 40, 2);
      if (rim) { ring(rim.x, rim.y, POST.dunkR, PALETTE.light, 48); ring(rim.x, rim.y, POST.hookR, PALETTE.deep, 64, 2); }
      if (p.ball) { const f = p.bodyFacing, L = CHARGE.speed * CHARGE.dash; for (let s = 0; s <= L; s += 0.5) for (const k of [-1, 1]) dot(p.pos.x + Math.cos(f) * s - Math.sin(f) * CHARGE.hitR * k, p.pos.y + Math.sin(f) * s + Math.cos(f) * CHARGE.hitR * k, PALETTE.light); }
      else ring(p.pos.x, p.pos.y, SNATCH.lockRange, PALETTE.light, 64, 3);
      if (p.grounded === false) ring(p.pos.x, p.pos.y - ((p.z || 0) + SNATCH.reach) * 0.5, SNATCH.r, PALETTE.core, 24);
      for (const d of DP.list(layer)) { const a = d.from, b = d.who.pos; for (let k = 0; k <= 10; k++) dot(a.x + (b.x - a.x) * k / 10, a.y + (b.y - a.y) * k / 10, PALETTE.core); }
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
export { AI, DISPLACE };
