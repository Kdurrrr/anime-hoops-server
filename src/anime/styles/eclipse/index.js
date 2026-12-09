// ECLIPSE (request 12 §21; docs/anime/eclipse.md). Gameplay only: registers the Style, its abilities and its Zone on
// import, headless-safe (no DOM, no canvas). install(anime) loads the presentation (fx.js, sfx.js, cine.js); the live
// cinematic (live.js) is registered here at load. A disciplined swordsman translated into basketball: no damage, no
// combat - steals, a vault, a field and decoys. The real customised player animates every move; the clones are his
// own rendered silhouette (play.actors), never a drawn figure.
//
//   C              eclipse.skyKatana    SKY KATANA: from the 3-point region, with an opponent in the paint: gather, close
//                                       on him, vault over him off his head into a dunk (blockable; the defender used as
//                                       the step dips under a short stun). A made dunk: the crescent impact (light,
//                                       controlled knockdowns round the rim); a blocked one: nothing
//   V (with ball)  eclipse.triSlash     TRI-SLASH: three fast dribble legs draw a triangle (it closes where he started);
//                                       the field is a real world polygon for a few seconds: his team inside runs and
//                                       dribbles faster, opponents inside run slower and see their own screen darken;
//                                       leaving it removes exactly those effects
//   V (no ball)    eclipse.bladeDash    BLADE DASH: a near-instant dash at the nearest opponent; a holder within reach at
//                                       its end is stolen from through the steal rules (protection, the ankle counter)
//   G              THE TRUE POWER OF ECLIPSE   the Awakening (he must NOT have the ball); 2.9 s live cinematic
//   C (awakened)   eclipse.spiritShot   SPIRIT SHOT (once): at the 3-point line, four clones abreast; he cannot move; he
//                                       shuffles among the five spots, then shoots (ordinary jumping blockers can't tell
//                                       which one goes up) or, aimed at a teammate, passes. Only the real one holds the
//                                       ball: clones are actors (no hands, no catch, no collider)
//   B (awakened)   eclipse.cloneSteal   CLONE STEAL (once): an enemy holder within range: two clones run at his nearest
//                                       teammates (a short stun each) while Eclipse strikes; one reservation holds the
//                                       holder and the ball, so the ball changes hands once
//   T              eclipse.samurai      SAMURAI: much faster dribbling, one dribble charge fewer (the drawback is kept)
// No per-athlete Style record: the kit works borrowed. Every outcome emits 'eclipse:*' bus events with exact positions;
// fx / sfx / cine draw from them.
import { registerStyle, registerZone } from '../../core/style.js';
import { registerAbility } from '../../core/ability.js';
import { EV, PROT, PROT_KIND, PASS_CAT } from '../../play/contracts.js';
import { rimOf, faceBody, solveFlight } from '../../play/shoot.js';
import { G } from '../../../mathx.js';
import { registerLiveScript } from '../../live/scripts/index.js';
import { ID, IDS, PALETTE, TOAST, SKY, TRI, BLADE, AWAKEN, SPIRIT, CLONE, ZONE, STATUS } from './config.js';
import { playOf, slotId, slotBusy, occupy, release } from './play.js';
import { unit, D2, at, aimOf, moveDir, angleBetween, rot, inTri } from './court.js';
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
const DRIBBLE = (phases) => phases.flatMap((ph) => [[PROT.STEAL, PROT_KIND.DRIBBLE, ph], [PROT.STEAL_ABILITY, PROT_KIND.DRIBBLE, ph]]);
const rimC = (E, p) => { const h = E.attackHoop(p); return h ? rimOf(h) : null; };
const hoopD = (E, p) => { const r = rimC(E, p); return r ? Math.hypot(r.x - p.pos.x, r.y - p.pos.y) : Infinity; };
const toRim = (E, p) => { const r = rimC(E, p); return r ? unit(r.x - p.pos.x, r.y - p.pos.y) : unit(Math.cos(p.bodyFacing ?? 0), Math.sin(p.bodyFacing ?? 0)); };
const angOf = (v) => Math.atan2(v.y, v.x);
const pt = (v) => ({ x: v.x, y: v.y });

// a cinematic's (or an ability's) i-frames refuse a stun or a knockdown
function refusedBy(pl, q) {
  if (!pl) return false;
  const w = pl.protect.has(q, PROT.CINE) || pl.protect.has(q, PROT.BALL) || pl.protect.has(q, PROT.STEAL_ABILITY);
  return !!w && w.kind === PROT_KIND.IFRAME;
}
function cineGuard(pl, q) {
  const w = pl?.protect.has(q, PROT.CINE);
  return !!w && w.kind === PROT_KIND.IFRAME;
}
function fell(L, by, q, { tier = 'light', dir, dur, source, to }) {
  const pl = playOf(L);
  if (pl?.ragdoll?.hit) return !!pl.ragdoll.hit(q, { by, tier, dir, dur, to, seed: tick(L) })?.ok;
  return !!L.engine.knockdown(q, dur, dir, { by, source, name: 'ECLIPSE', ankle: false });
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
// a shot of the Style's own: an engine launch from R (a rec the world judges and the match scores at `from`)
function launchShot(ctx, { R, from, made, entrySlope, flightMin, missBy = 2, protect = [], kind }) {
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
  try { pl.match?.noteRelease?.(p, { rec, x: from.x, y: from.y, hoop: h }); } catch (e) { pl.report?.(e, kind + ' noteRelease'); }
  if (rec.matchPts != null) rec.pts = rec.matchPts;
  rec.three = rec.pts === 3;
  const Lc = { x: R.x, y: R.y, z: R.z, vx: v.vx, vy: v.vy, vz: v.vz, w: { x: 0, y: 0, z: 0 }, rec };
  const r = pl.ball.release(p, 'shot', { launch: Lc, hoop: h, scoreRef: rec.pts, protect });
  if (r?.ok) pl.shoot?.track?.(rec);
  return { ...r, rec, rim: { x: c.x, y: c.y, z: c.z }, tau };
}
function oddsMade(ctx, key) {
  const p = ctx.p, pl = playOf(ctx.layer), c = rimC(ctx.engine, p);
  const odds = pl.shoot?.plan?.(p, { aim: Math.atan2(c.y - p.pos.y, c.x - p.pos.x) })?.odds ?? 0.5;
  return { odds, made: pl.rng(p, key).next() < odds };
}

// ---------------------------------------------------------------- lookups (ai.js reads them too)
export const inBand = (E, p, lo, hi) => { const d = hoopD(E, p); return d >= lo && d <= hi; };
export function nearestOpp(L, p, range = Infinity, pred = null) {
  let best = null;
  for (const q of L.engine.opponentsOf(p)) {
    if (!validOpp(L, p, q) || q.down || (pred && !pred(q))) continue;
    const d = D2(p.pos, q.pos);
    if (d <= range && (!best || d < best.d)) best = { q, d };
  }
  return best?.q || null;
}
// is q in the paint of the hoop p attacks (the lane in front of the rim, the court's own 16 ft wide box)?
export function inPaint(E, p, q) {
  const h = E.attackHoop(p), c = h ? rimOf(h) : null;
  if (!c) return false;
  // into the court from this rim (toward the court's middle; never trust a hoop's facing sign)
  const lo = E.clampToBounds(-1e6, 0, 0).x, hi = E.clampToBounds(1e6, 0, 0).x, into = (lo + hi) / 2 >= c.x ? 1 : -1;
  const along = (q.pos.x - c.x) * into, lat = Math.abs(q.pos.y - c.y);
  return along >= -2 && along <= SKY.paintD && lat <= SKY.paintW;
}
// Sky Katana's step: the standing opponent in the paint nearest to him -> q | null
export const skyTarget = (L, p) => nearestOpp(L, p, Infinity, (q) => inPaint(L.engine, p, q));
// why Sky Katana can't go now (null = it can)
export function skyWhy(L, p) {
  const d = hoopD(L.engine, p);
  if (d > SKY.maxD) return TOAST.hoopFar;
  if (d < SKY.minD) return TOAST.arc;
  if (!skyTarget(L, p)) return TOAST.paint;
  return null;
}
// the enemy holder (Clone Steal) -> { q } | { why }
export function holderOf(L, p, range = CLONE.range) {
  const q = L.engine.opponentsOf(p).find((o) => o.ball && validOpp(L, p, o));
  if (!q) return { why: TOAST.noHolder };
  if (D2(p.pos, q.pos) > range) return { why: TOAST.holderFar };
  return { q };
}
// Blade Dash's mark: the enemy holder within look range first, else the nearest opponent, else the aim
export function bladeTarget(L, p, intent = {}) {
  const E = L.engine;
  const H = E.opponentsOf(p).find((q) => q.ball && validOpp(L, p, q) && !q.down && D2(p.pos, q.pos) <= BLADE.look);
  const q = H || nearestOpp(L, p, BLADE.look);
  if (q) return { q, dir: unit(q.pos.x - p.pos.x, q.pos.y - p.pos.y), d: D2(p.pos, q.pos) };
  return { q: null, dir: aimOf(L, p, intent), d: Infinity };
}
// the teammate a Spirit Shot passes to: the stick points at him (within 35 degrees) -> q | null
export function spiritMate(L, p, dir) {
  if (!dir || !(dir.x || dir.y)) return null;
  let best = null;
  for (const q of L.engine.participants()) {
    if (!validMate(L, p, q) || q.down) continue;
    const v = { x: q.pos.x - p.pos.x, y: q.pos.y - p.pos.y }, a = angleBetween(dir, v);
    if (a > 0.61) continue;
    if (!best || a < best.a) best = { q, a };
  }
  return best?.q || null;
}
// Tri-Slash's plan: the three corners from where he stands, the first leg along dir, turning to the side that keeps the
// triangle on the court (toward the court's middle) -> { A, B, C, turn }
export function triPlan(L, p, dir) {
  const E = L.engine, A = pt(p.pos), s = TRI.side;
  const B = E.clampToBounds(A.x + dir.x * s, A.y + dir.y * s, 2);
  const mid = E.clampToBounds(-1e6, -1e6, 0), mid2 = E.clampToBounds(1e6, 1e6, 0), M = { x: (mid.x + mid2.x) / 2, y: (mid.y + mid2.y) / 2 };
  let best = null;
  for (const turn of [1, -1]) {
    const d2 = rot(dir, turn * (2 * Math.PI) / 3), Craw = { x: B.x + d2.x * s, y: B.y + d2.y * s }, C = E.clampToBounds(Craw.x, Craw.y, 2);
    const cut = D2(C, Craw), cen = { x: (A.x + B.x + C.x) / 3, y: (A.y + B.y + C.y) / 3 }, score = cut * 3 + D2(cen, M) * 0.05;
    if (!best || score < best.score - 1e-9) best = { A, B: pt(B), C: pt(C), turn, score };
  }
  return best;
}

// ================================================================ C: SKY KATANA
const SKY_PH = [['gather', SKY.gather], ['approach', SKY.approach], ['vault', 0.05], ['finish', 1.8]];
registerAbility({
  id: IDS.skyKatana, name: 'SKY KATANA', kind: 'base', cooldown: SKY.cooldown, icon: ICONS.skyKatana,
  ai: { cat: 'shot', risk: 0.25 },
  desc: 'With the ball, from the 3-point region and an opponent in the paint: close on him and vault off his head into a dunk. It can be blocked.',
  requires: { airborne: false },
  target: { kind: 'none' },
  phases: SKY_PH,
  commitAt: 'gather', resolveAt: { phase: 'vault', at: 0 },
  cancelOn: ['stun', 'ballLost', 'dead'],
  whiff: 'full',
  copy: { ok: true, why: 'a carried approach and the shared dunk (the alley-oop hook)', followups: 'none' },
  check(ctx) {
    if (!ctx.p.ball) return TOAST.noBall;
    if (!playOf(ctx.layer)) return NEEDS_PLAY;
    const why = skyWhy(ctx.layer, ctx.p);
    if (why) return why;
    if (busyMove(ctx.p)) return 'busy';
    return slotBusy(ctx);
  },
  start(ctx) {
    const L = ctx.layer, p = ctx.p, D = ctx.data;
    D.q = skyTarget(L, p); D.from = at(p);
    const v = unit(D.q.pos.x - p.pos.x, D.q.pos.y - p.pos.y);
    D.dir = v; D.face = angOf(v);
    p.vel.x = 0; p.vel.y = 0; faceBody(p, D.face);
    // no protection: the take-off is readable (blockable, stealable on the way in)
    occupy(ctx, SKY_PH.slice(0, 3), { move: 'locked' });
    ctx.onEnd(() => stopDash(D, 'dash', 'end'));
    ctx.emit('eclipse:sky', { stage: 'gather', at: at(p), victim: D.q, to: at(D.q), dir: v });
  },
  enter: {
    approach(ctx) {
      const p = ctx.p, D = ctx.data, q = D.q;
      if (!q) return;
      const v = unit(q.pos.x - p.pos.x, q.pos.y - p.pos.y), d = Math.max(0, D2(p.pos, q.pos) - SKY.stopShort);
      dashLeg(ctx, { dir: v, dist: d, dur: SKY.approach, face: angOf(v) });
      ctx.emit('eclipse:sky', { stage: 'approach', at: at(p), victim: q, to: at(q), dir: v, dist: +d.toFixed(2) });
    },
  },
  resolve(ctx) {
    const L = ctx.layer, E = ctx.engine, p = ctx.p, D = ctx.data, pl = playOf(L), q = D.q, c = rimC(E, p);
    stopDash(D, 'dash', 'vault');
    release(ctx, 'vault');
    if (!p.ball || !c) { ctx.emit('eclipse:sky', { stage: 'miss', at: at(p), why: 'ball lost' }); return { ok: false, reason: 'ball lost', end: true }; }
    // the step: the defender he vaults off dips under a short stun (no fall: the ball and the dunk are the point)
    let stepped = false;
    if (q && validOpp(L, p, q) && !q.down && !refusedBy(pl, q) && D2(p.pos, q.pos) <= SKY.stopShort + 2.5) stepped = !!E.stun(q, SKY.stepStun, { by: p, source: IDS.skyKatana, name: 'SKY KATANA', id: STATUS.step });
    faceBody(p, Math.atan2(c.y - p.pos.y, c.x - p.pos.x));
    // (oop: the vault leaves from wherever the man he steps on stands - up to the paint's edge - not only a dunk spot)
    const f = pl.finish.alleyOop(p, { ability: true, kind: 'dunk', rise: SKY.rise, hang: SKY.hang, args: { oop: true, force: true } });
    if (!f?.ok && !f?.buffered) { ctx.emit('eclipse:sky', { stage: 'miss', at: at(p), why: f?.reason || 'refused' }); return { ok: false, reason: f?.reason || 'refused', end: true }; }
    // made: the crescent impact round the rim (light, controlled knockdowns); blocked: nothing at all
    on(ctx, EV.BALL_SCORE, (e) => {
      if (D.scored || D.blocked || (e.who || e.by) !== p) return;
      D.scored = true;
      const hits = [];
      for (const o of E.opponentsOf(p)) {
        if (!validOpp(L, p, o) || o.down || D2(o.pos, c) > SKY.impactR || cineGuard(pl, o)) continue;
        const u = unit(o.pos.x - c.x, o.pos.y - c.y), to = E.clampToBounds(o.pos.x + u.x * 3.5, o.pos.y + u.y * 3.5, 1);
        if (fell(L, p, o, { tier: 'light', dir: u, dur: SKY.knock, to: { x: to.x, y: to.y }, source: IDS.skyKatana })) hits.push(o);
      }
      ctx.emit('eclipse:sky', { stage: 'impact', at: { x: c.x, y: c.y }, hits, pts: e.pts ?? 2 });
    });
    on(ctx, EV.BLOCK, (e) => { if (e.shooter === p && !D.scored && !D.blocked) { D.blocked = true; ctx.emit('eclipse:sky', { stage: 'blocked', at: e.at || at(p), by: e.who }); } });
    ctx.emit('eclipse:sky', { stage: 'vault', at: at(p), victim: q, over: q ? at(q) : null, stepped, rim: { x: c.x, y: c.y, z: c.z }, rise: SKY.rise });
    return { ok: true, result: { stepped } };
  },
  step(ctx) { const D = ctx.data; if (ctx.phase === 'finish' && (D.scored || D.blocked || ctx.phaseT > SKY.rise + SKY.hang + 0.6)) ctx.next(); },
  end(ctx) { release(ctx, 'end'); },
});

// ================================================================ V on ball: TRI-SLASH
// three carried dribble legs (dribble frames), then the field: a world polygon with an owner, a team, three vertices,
// an end time and the set of athletes affected right now. Entering applies the scoped effects, leaving removes exactly
// those (mods by family + source, the observer effect by its handle).
const TRI_PH = [['leg1', TRI.leg], ['leg2', TRI.leg], ['leg3', TRI.leg], ['settle', TRI.settle], ['field', TRI.dur]];
function triLeave(ctx, q, why) {
  const pl = playOf(ctx.layer), D = ctx.data, e = D.in.get(q);
  if (!e) return;
  D.in.delete(q);
  pl?.mods?.remove?.(q, e.mate ? STATUS.triMate : STATUS.triOpp, ctx.p);
  e.fx?.end?.(why);
  ctx.emit('eclipse:tri', { stage: 'leave', at: at(ctx.p), victim: q, mate: e.mate, why, id: D.id });
}
function triEnter(ctx, q) {
  const L = ctx.layer, pl = playOf(L), p = ctx.p, D = ctx.data, mate = L.engine.sameTeam(p, q), left = Math.max(0.05, D.until - L.now());
  const e = { mate, fx: null };
  if (mate) pl?.mods?.apply?.(q, { family: STATUS.triMate, by: p, source: IDS.triSlash, dur: left, name: 'TRI-SLASH', show: false, caps: { 'move.run': { mul: TRI.mateRun }, 'move.ballRun': { mul: TRI.mateRun }, 'dribble.speedMul': { mul: TRI.mateDribble } } });
  else {
    pl?.mods?.apply?.(q, { family: STATUS.triOpp, by: p, source: IDS.triSlash, dur: left, name: 'TRI-SLASH', show: true, caps: { 'move.run': { mul: TRI.oppRun }, 'move.ballRun': { mul: TRI.oppRun } } });
    e.fx = L.visibility?.effect?.({ observers: q, by: p, kind: 'dark', amt: TRI.dark, dur: left, source: IDS.triSlash }) || null;
  }
  D.in.set(q, e);
  ctx.emit('eclipse:tri', { stage: 'enter', at: at(p), victim: q, to: at(q), mate, id: D.id });
}
registerAbility({
  id: IDS.triSlash, name: 'TRI-SLASH', kind: 'base', cooldown: TRI.cooldown, icon: ICONS.triSlash,
  ai: { cat: 'move', risk: 0.15, dist: TRI.side },
  desc: 'With the ball: three fast dribble legs draw a triangle. Inside it for a few seconds your team moves faster and opponents are slowed and see darker.',
  requires: { airborne: false },
  target: { kind: 'none' },
  phases: TRI_PH,
  commitAt: 'leg1', resolveAt: { phase: 'field', at: 0 },
  cancelOn: ['dead'],
  overlap: true,                         // he plays on (and may use his other moves) while the field stays
  whiff: 'full',
  copy: { ok: true, why: 'carried legs, a polygon field and scoped mods / observer effects', followups: 'none' },
  check(ctx) {
    if (!ctx.p.ball) return TOAST.noBall;
    if (busyMove(ctx.p)) return 'busy';
    return slotBusy(ctx);
  },
  start(ctx) {
    const L = ctx.layer, p = ctx.p, D = ctx.data;
    const F = moveDir(L, p, ctx.intent || {});
    D.plan = triPlan(L, p, F); D.V = [pt(p.pos)]; D.in = new Map(); D.id = `${p.anime?.key ?? p.name}#${tick(L)}`;
    p.vel.x = 0; p.vel.y = 0;
    occupy(ctx, TRI_PH.slice(0, 4), { protect: DRIBBLE(['leg1', 'leg2', 'leg3']), move: 'locked' });
    ctx.onEnd(() => stopDash(D, 'dash', 'end'));
    // he leaves / his sources are cleaned up: the field goes with them (no effects left on anyone)
    on(ctx, 'source:cleanup', (e) => { if (e.who === p && !ctx.run.done) L.abilities.cancelRun(ctx.run, e.why || 'cleanup'); });
    const v = unit(D.plan.B.x - p.pos.x, D.plan.B.y - p.pos.y);
    dashLeg(ctx, { dir: v, dist: D2(p.pos, D.plan.B), dur: TRI.leg, face: angOf(v) });
    ctx.emit('eclipse:tri', { stage: 'leg', n: 1, at: at(p), to: D.plan.B, id: D.id });
  },
  enter: {
    leg2(ctx) {
      const p = ctx.p, D = ctx.data;
      D.V.push(pt(p.pos));
      const v = unit(D.plan.C.x - p.pos.x, D.plan.C.y - p.pos.y);
      dashLeg(ctx, { dir: v, dist: D2(p.pos, D.plan.C), dur: TRI.leg, face: angOf(v), plant: true });
      ctx.emit('eclipse:tri', { stage: 'leg', n: 2, at: at(p), to: D.plan.C, id: D.id });
    },
    leg3(ctx) {
      const p = ctx.p, D = ctx.data;
      D.V.push(pt(p.pos));
      const v = unit(D.V[0].x - p.pos.x, D.V[0].y - p.pos.y);
      dashLeg(ctx, { dir: v, dist: D2(p.pos, D.V[0]), dur: TRI.leg, face: angOf(v), plant: true });
      ctx.emit('eclipse:tri', { stage: 'leg', n: 3, at: at(p), to: D.V[0], id: D.id });
    },
    settle(ctx) { stopDash(ctx.data, 'dash', 'settle'); ctx.p.vel.x = 0; ctx.p.vel.y = 0; },
  },
  resolve(ctx) {
    const L = ctx.layer, p = ctx.p, D = ctx.data;
    release(ctx, 'field');
    const [A, B, C] = D.V;
    // the field is where he actually went (a leg cut short by a wall or a body makes it smaller), never a circle
    if (!B || !C || Math.abs((B.x - A.x) * (C.y - A.y) - (B.y - A.y) * (C.x - A.x)) / 2 < 4) { ctx.emit('eclipse:tri', { stage: 'fizzle', at: at(p), id: D.id }); return { ok: false, reason: 'no room', end: true }; }
    D.field = { A, B, C, team: p.animeTeam ?? null, owner: p, until: L.now() + TRI.dur };
    D.until = D.field.until;
    ctx.emit('eclipse:tri', { stage: 'open', at: at(p), A, B, C, dur: TRI.dur, id: D.id });
    return { ok: true, result: { area: +(Math.abs((B.x - A.x) * (C.y - A.y) - (B.y - A.y) * (C.x - A.x)) / 2).toFixed(1) } };
  },
  step(ctx) {
    if (ctx.phase !== 'field' || !ctx.data.field) return;
    const L = ctx.layer, E = L.engine, D = ctx.data, { A, B, C } = D.field;
    for (const q of E.participants()) {
      if (q.anime?.layer !== L) continue;
      const inside = E.inPlay(q) && inTri(q.pos, A, B, C, TRI.edge);
      if (inside && !D.in.has(q)) triEnter(ctx, q);
      else if (!inside && D.in.has(q)) triLeave(ctx, q, 'left');
    }
    for (const q of [...D.in.keys()]) if (!E.participants().includes(q)) triLeave(ctx, q, 'gone');
  },
  end(ctx, why) {
    release(ctx, 'end');
    const D = ctx.data;
    for (const q of [...(D.in?.keys() || [])]) triLeave(ctx, q, 'closed');
    if (D.field) ctx.emit('eclipse:tri', { stage: 'close', at: at(ctx.p), id: D.id, why });
  },
});

// ================================================================ V off ball: BLADE DASH
function bladeTry(ctx) {
  const L = ctx.layer, E = ctx.engine, p = ctx.p, D = ctx.data, pl = playOf(L);
  if (D.tried || p.ball) return;
  for (const q of E.opponentsOf(p)) {
    if (!q.ball || !validOpp(L, p, q) || D2(p.pos, q.pos) > BLADE.reach) continue;
    D.tried = true;
    const r = pl.steal.resolveAbility(p, q);
    D.got = !!r?.ok;
    ctx.emit('eclipse:blade', { stage: r?.ok ? 'steal' : r?.reason === 'ankle' || r?.out === 'ankle' ? 'ankle' : 'refused', at: at(p), victim: q, to: at(q), why: r?.reason || null });
    return;
  }
}
registerAbility({
  id: IDS.bladeDash, name: 'BLADE DASH', kind: 'base', cooldown: BLADE.cooldown, icon: ICONS.bladeDash,
  ai: { cat: 'steal', risk: 0.25, dist: BLADE.dist + BLADE.reach },
  desc: 'Without the ball: a near-instant dash at the nearest opponent. A ball carrier you reach is stolen from - unless his dribble breaks your ankles.',
  requires: { airborne: false },
  target: { kind: 'none' },
  phases: [['windup', BLADE.windup], ['dash', BLADE.dash], ['after', BLADE.after]],
  commitAt: 'windup', resolveAt: { phase: 'after', at: 0 },
  cancelOn: ['stun', 'dead'],
  whiff: 'full',
  copy: { ok: true, why: 'a dash through the shared steal rules', followups: 'none' },
  check(ctx) {
    if (ctx.p.ball) return TOAST.withBall;
    if (!playOf(ctx.layer)) return NEEDS_PLAY;
    if (busyMove(ctx.p)) return 'busy';
    return slotBusy(ctx);
  },
  start(ctx) {
    const L = ctx.layer, p = ctx.p, D = ctx.data;
    const T = bladeTarget(L, p, ctx.intent || {});
    D.q = T.q; D.dir = T.dir; D.from = at(p);
    // the dash ends just short of his mark (never past the burst's length): from far it doesn't reach (no steal)
    D.dist = T.q ? Math.min(BLADE.dist, Math.max(0, T.d - 0.9)) : BLADE.dist;
    faceBody(p, angOf(D.dir));
    occupy(ctx, [['windup', BLADE.windup], ['dash', BLADE.dash]], { move: 'locked' });
    ctx.onEnd(() => stopDash(D, 'dash', 'end'));
    ctx.emit('eclipse:blade', { stage: 'windup', at: at(p), dir: D.dir, victim: T.q, to: T.q ? at(T.q) : null });
  },
  enter: {
    dash(ctx) {
      const D = ctx.data;
      dashLeg(ctx, { dir: D.dir, dist: D.dist, dur: BLADE.dash, ball: 'none', face: angOf(D.dir) });
      ctx.emit('eclipse:blade', { stage: 'dash', at: at(ctx.p), from: D.from, dir: D.dir, dist: +D.dist.toFixed(2) });
    },
  },
  step(ctx) {
    if (ctx.phase !== 'dash') return;
    const D = ctx.data;
    // the steal is checked as he arrives (the last part of the dash), not as he sets off
    if (ctx.phaseT >= BLADE.dash * 0.5 || D2(ctx.p.pos, D.from) >= D.dist - 0.5) bladeTry(ctx);
    if (D.tried) { stopDash(D, 'dash', 'contact'); ctx.next(); }
  },
  resolve(ctx) {
    const p = ctx.p, D = ctx.data;
    stopDash(D, 'dash', 'after');
    release(ctx, 'after');
    bladeTry(ctx);
    ctx.emit('eclipse:blade', { stage: D.tried ? 'end' : 'miss', at: at(p), from: D.from, got: !!D.got });
    return { ok: !!D.got, reason: D.got ? null : D.tried ? 'refused' : 'missed', result: { moved: +D2(D.from, at(p)).toFixed(1) } };
  },
  end(ctx) { release(ctx, 'end'); },
});

// ================================================================ C (awakened): SPIRIT SHOT (once)
// five spots abreast across his line to the rim; four clones (actors drawn with his own renderer) stand on the other
// four. He cannot move: he blinks among the spots (seeded), the clone on the spot he takes goes to the one he left.
// Then the real one shoots (his own odds; ordinary jumping blockers can't pick him out: PROT.BLOCK on the flight) or,
// if he aimed the move at a teammate, passes.
function spiritSpots(L, p) {
  const E = L.engine, F = toRim(E, p), R = { x: -F.y, y: F.x }, out = [];
  for (let k = -2; k <= 2; k++) { const c = E.clampToBounds(p.pos.x + R.x * k * SPIRIT.gap, p.pos.y + R.y * k * SPIRIT.gap, 1.5); out.push(pt(c)); }
  return out;
}
const SPIRIT_PH = [['form', SPIRIT.form], ['shuffle', SPIRIT.swaps * SPIRIT.swap], ['set', SPIRIT.set], ['shoot', 0.05], ['follow', 1.4]];
registerAbility({
  id: IDS.spiritShot, name: 'SPIRIT SHOT', kind: 'ultimate', cooldown: 0, uses: SPIRIT.uses, icon: ICONS.spiritShot,
  ai: { cat: 'shot', risk: 0.05 },
  desc: 'Awakened, once, at the 3-point line: four clones appear beside you. You cannot move; you shuffle among them, then shoot - or pass, if you aimed it at a teammate.',
  requires: { airborne: false },
  target: { kind: 'none' },
  phases: SPIRIT_PH,
  commitAt: 'form', resolveAt: { phase: 'shoot', at: 0 },
  cancelOn: ['stun', 'ballLost', 'dead'],
  whiff: 'full',
  copy: { ok: false, why: 'an awakened, once-only move' },
  check(ctx) {
    const p = ctx.p, E = ctx.engine;
    if (!p.ball) return TOAST.noBall;
    if (!playOf(ctx.layer)) return NEEDS_PLAY;
    const d = hoopD(E, p);
    if (d > SPIRIT.maxD) return TOAST.hoopFar;
    if (d < SPIRIT.minD) return TOAST.arc;
    if (busyMove(p)) return 'busy';
    return slotBusy(ctx);
  },
  start(ctx) {
    const L = ctx.layer, p = ctx.p, D = ctx.data, pl = playOf(L);
    D.spots = spiritSpots(L, p); D.real = 2; D.face = angOf(toRim(ctx.engine, p)); D.from = at(p);
    D.mate = ctx.intent?.pass ? spiritMate(L, p, ctx.intent?.dir || aimOf(L, p, {})) || null : spiritMate(L, p, ctx.intent?.dir || null);
    p.vel.x = 0; p.vel.y = 0; faceBody(p, D.face);
    occupy(ctx, SPIRIT_PH.slice(0, 4), { move: 'locked' });
    const life = SPIRIT.form + SPIRIT.swaps * SPIRIT.swap + SPIRIT.set + 0.6;
    D.clones = [];
    for (let i = 0; i < D.spots.length; i++) {
      if (i === D.real) continue;
      const A = pl.actors.spawn({ owner: p, kind: 'cosmetic', source: IDS.spiritShot, by: p, at: D.spots[i], follow: 'none', facing: D.face, dur: life,
        look: { alpha: 0.88, tint: PALETTE.violet, tintA: 0.22, pose: 'live', layer: 'ground' } });
      if (A) { A.slot = i; D.clones.push(A); }
    }
    ctx.onEnd(() => { for (const A of D.clones || []) A.end?.('end'); });
    D.nextSwap = SPIRIT.form; D.swapN = 0;
    ctx.emit('eclipse:spirit', { stage: 'form', at: at(p), spots: D.spots, real: D.real, face: D.face, mate: D.mate });
  },
  step(ctx) {
    const L = ctx.layer, E = ctx.engine, p = ctx.p, D = ctx.data, pl = playOf(L);
    if (ctx.phase !== 'shuffle' || D.swapN >= SPIRIT.swaps) return;
    if (ctx.t < D.nextSwap - 1e-9) return;
    D.swapN++; D.nextSwap += SPIRIT.swap;
    // the next spot: a seeded pick among the other four (the same on every replica)
    const r = pl.rng(p, IDS.spiritShot + '.swap').next(), k = Math.floor(r * 4) % 4, to = [0, 1, 2, 3, 4].filter((i) => i !== D.real)[k];
    const from = D.real, A = D.clones.find((c) => c.slot === to);
    E.blink(p, D.spots[to].x, D.spots[to].y, { stop: true, face: D.face });
    if (A) { A.move(D.spots[from].x, D.spots[from].y, D.face); A.slot = from; }
    D.real = to;
    ctx.emit('eclipse:spirit', { stage: 'swap', at: at(p), from: D.spots[from], to: D.spots[to], n: D.swapN });
  },
  enter: { set(ctx) { const c = rimC(ctx.engine, ctx.p); if (c) faceBody(ctx.p, Math.atan2(c.y - ctx.p.pos.y, c.x - ctx.p.pos.x)); ctx.emit('eclipse:spirit', { stage: 'set', at: at(ctx.p), mate: ctx.data.mate }); } },
  resolve(ctx) {
    const L = ctx.layer, E = ctx.engine, p = ctx.p, D = ctx.data, pl = playOf(L);
    release(ctx, 'release');
    for (const A of D.clones) A.end?.('release');
    if (!p.ball) { ctx.emit('eclipse:spirit', { stage: 'miss', at: at(p), why: 'ball lost' }); return { ok: false, reason: 'ball lost', end: true }; }
    const q = D.mate && validMate(L, p, D.mate) && !D.mate.down ? D.mate : null;
    if (q) {
      const d = D2(p.pos, q.pos);
      const r = pl.pass.throw(p, { to: q, category: PASS_CAT.ENHANCED, speed: SPIRIT.passSpeed, track: true, style: 'spirit', maxT: d / SPIRIT.passSpeed + 1 });
      ctx.emit('eclipse:spirit', { stage: r?.ok ? 'pass' : 'miss', at: at(p), mate: q, to: at(q), clones: D.clones.map((A) => pt(A.pos)) });
      return { ok: !!r?.ok, reason: r?.ok ? null : r?.reason || 'refused', end: true, result: { pass: q.name } };
    }
    const c = rimC(E, p), f = Math.atan2(c.y - p.pos.y, c.x - p.pos.x);
    faceBody(p, f);
    const { odds, made } = oddsMade(ctx, IDS.spiritShot);
    const R = { x: p.pos.x + Math.cos(f) * 0.4, y: p.pos.y + Math.sin(f) * 0.4, z: (p.z || 0) + SPIRIT.relZ };
    const s = launchShot(ctx, { R, from: at(p), made, entrySlope: SPIRIT.entrySlope, flightMin: SPIRIT.flightMin, missBy: SPIRIT.missBy, protect: [PROT.BLOCK], kind: IDS.spiritShot });
    if (!s?.ok) { ctx.emit('eclipse:spirit', { stage: 'miss', at: at(p), why: s?.reason || 'refused' }); return { ok: false, reason: s?.reason || 'refused', end: true }; }
    ctx.emit('eclipse:spirit', { stage: 'release', at: at(p), from: R, rim: s.rim, flight: +s.tau.toFixed(2), made, odds: +odds.toFixed(2), pts: s.rec.pts, clones: D.clones.map((A) => pt(A.pos)) });
    return { ok: true, end: true, result: { made, pts: s.rec.pts } };
  },
  end(ctx) { release(ctx, 'end'); for (const A of ctx.data.clones || []) A.end?.('end'); },
});

// ================================================================ B (awakened): CLONE STEAL (once)
// one reservation holds Eclipse, the holder and the ball for the strike (nothing else can move the ball meanwhile);
// the two clones run at the holder's nearest teammates (a short stun each when they arrive) - with nobody else on the
// court they flank the holder (presentation only)
const CLONE_PH = [['emerge', CLONE.emerge], ['run', CLONE.run], ['strike', CLONE.strike], ['after', 0.3]];
registerAbility({
  id: IDS.cloneSteal, name: 'CLONE STEAL', kind: 'ultimate', cooldown: 0, uses: CLONE.uses, icon: ICONS.cloneSteal,
  ai: { cat: 'steal', risk: 0.05 },
  desc: 'Awakened, once, on an enemy ball carrier in range: two clones tie up his teammates while you strike and take the ball.',
  requires: { airborne: false },
  target: { kind: 'none' },
  phases: CLONE_PH,
  commitAt: 'emerge', resolveAt: { phase: 'strike', at: 0 },
  cancelOn: ['dead'],
  whiff: 'full',
  interruptible: false,
  copy: { ok: false, why: 'an awakened, once-only move' },
  check(ctx) {
    if (ctx.p.ball) return TOAST.withBall;
    if (!playOf(ctx.layer)) return NEEDS_PLAY;
    const h = holderOf(ctx.layer, ctx.p);
    if (!h.q) return h.why;
    return slotBusy(ctx);
  },
  start(ctx) {
    const L = ctx.layer, E = ctx.engine, p = ctx.p, D = ctx.data, pl = playOf(L);
    const q = holderOf(L, p).q;
    D.q = q; D.from = at(p);
    const t = pl.reserve.take({ by: p, who: [q], ball: true, kind: IDS.cloneSteal, dur: CLONE.emerge + CLONE.run + CLONE.strike + 0.3, cancelOn: ['leave', 'dead', 'score'] });
    D.R = t.ok ? t.R : null;
    if (D.R) ctx.onEnd(() => { if (D.R?.state === 'live') D.R.end('end'); });
    D.marks = E.opponentsOf(p).filter((o) => o !== q && validOpp(L, p, o) && !o.down).sort((a, b) => D2(a.pos, q.pos) - D2(b.pos, q.pos) || (a.name < b.name ? -1 : 1)).slice(0, 2);
    const F = unit(q.pos.x - p.pos.x, q.pos.y - p.pos.y), R = { x: -F.y, y: F.x };
    D.clones = [];
    for (const s of [-1, 1]) {
      const A = pl.actors.spawn({ owner: p, kind: 'cosmetic', source: IDS.cloneSteal, by: p, at: { x: p.pos.x + R.x * s * 2.2, y: p.pos.y + R.y * s * 2.2 }, follow: 'none', facing: angOf(F), dur: 1.4,
        look: { alpha: 0.7, tint: PALETTE.main, tintA: 0.5, pose: 'live', layer: 'ground' } });
      if (!A) continue;
      const m = D.marks[D.clones.length] || null;
      A.mark = m; A.from = pt(A.pos); A.side = s;
      D.clones.push(A);
    }
    ctx.onEnd(() => { for (const A of D.clones || []) A.end?.('end'); });
    p.vel.x = 0; p.vel.y = 0; faceBody(p, angOf(F));
    occupy(ctx, CLONE_PH.slice(0, 3), { protect: IFRAMES(['emerge', 'run']), move: 'locked' });
    ctx.onEnd(() => stopDash(D, 'dash', 'end'));
    ctx.emit('eclipse:clone', { stage: 'emerge', at: at(p), victim: q, to: at(q), reserved: !!D.R, clones: D.clones.map((A) => ({ at: pt(A.pos), mark: A.mark || null, to: A.mark ? at(A.mark) : null })) });
  },
  enter: {
    run(ctx) {
      const p = ctx.p, D = ctx.data, q = D.q;
      const v = unit(q.pos.x - p.pos.x, q.pos.y - p.pos.y), d = Math.max(0, D2(p.pos, q.pos) - CLONE.stopShort);
      dashLeg(ctx, { dir: v, dist: d, dur: CLONE.run, ball: 'none', face: angOf(v) });
      ctx.emit('eclipse:clone', { stage: 'run', at: at(p), victim: q, to: at(q) });
    },
    strike(ctx) {
      const L = ctx.layer, E = ctx.engine, p = ctx.p, D = ctx.data, pl = playOf(L);
      // the clones reach their marks: a short stun each (their own i-frames refuse it)
      for (const A of D.clones) {
        const m = A.mark;
        if (!m || !validOpp(L, p, m) || m.down) continue;
        A.move(m.pos.x - A.side * 0.9, m.pos.y, A.facing);
        const ok = !refusedBy(pl, m) && !!E.stun(m, CLONE.disrupt, { by: p, source: IDS.cloneSteal, name: 'CLONE STEAL', id: STATUS.disrupt });
        ctx.emit('eclipse:clone', { stage: ok ? 'disrupt' : 'refused', at: at(p), victim: m, to: at(m) });
      }
    },
  },
  step(ctx) {
    // the clones run their routes (sim records; fx draws them with his own renderer)
    const D = ctx.data;
    if (ctx.phase !== 'emerge' && ctx.phase !== 'run') return;
    const k = Math.min(1, ctx.t / (CLONE.emerge + CLONE.run));
    for (const A of D.clones) {
      const T = A.mark ? A.mark.pos : D.q ? { x: D.q.pos.x + A.side * 2.4 * -Math.sin(A.facing), y: D.q.pos.y + A.side * 2.4 * Math.cos(A.facing) } : null;
      if (!T) continue;
      const e = k * k * (3 - 2 * k);
      A.move(A.from.x + (T.x - A.from.x) * e, A.from.y + (T.y - A.from.y) * e, Math.atan2(T.y - A.from.y, T.x - A.from.x));
    }
  },
  resolve(ctx) {
    const L = ctx.layer, E = ctx.engine, p = ctx.p, D = ctx.data, pl = playOf(L), q = D.q;
    stopDash(D, 'dash', 'strike');
    release(ctx, 'strike');
    if (!q || !validOpp(L, p, q) || !q.ball) { ctx.emit('eclipse:clone', { stage: 'miss', at: at(p), why: 'no holder' }); return { ok: false, reason: 'gone' }; }
    if (refusedBy(pl, q)) { ctx.emit('eclipse:clone', { stage: 'refused', at: at(p), victim: q, to: at(q) }); return { ok: false, reason: 'refused' }; }
    faceBody(p, Math.atan2(q.pos.y - p.pos.y, q.pos.x - p.pos.x));
    const r = D.R?.state === 'live' ? D.R.transfer(q, p, 'steal', { force: true, anyPhase: true }) : pl.ball.transfer(q, p, 'steal', { force: true, anyPhase: true });
    const took = !!r?.ok && !!p.ball;
    if (took) E.stun(q, CLONE.holderStun, { by: p, source: IDS.cloneSteal, name: 'CLONE STEAL', id: STATUS.struck });
    if (D.R?.state === 'live') D.R.end(took ? 'stolen' : 'missed');
    for (const A of D.clones) A.end?.('strike');
    ctx.emit('eclipse:clone', { stage: took ? 'steal' : 'miss', at: at(p), victim: q, to: at(q), why: took ? null : r?.reason || 'refused' });
    return { ok: took, reason: took ? null : r?.reason || 'refused', result: { victim: q.name, took } };
  },
  end(ctx) { release(ctx, 'end'); const D = ctx.data; for (const A of D.clones || []) A.end?.('end'); if (D.R?.state === 'live') D.R.end('end'); },
});

// ================================================================ T: Zone SAMURAI
registerZone({
  id: IDS.zone, name: 'SAMURAI', style: ID, dur: ZONE.dur,
  blurb: 'Much faster dribbling - but one dribble fewer.',
  components: [
    { id: 'speed', kind: 'general', tag: 'dribble', text: 'Much faster dribble speed' },
    { id: 'charge', kind: 'general', tag: 'dribble', text: 'One dribble charge fewer' },
  ],
  start(ctx) {
    const L = ctx.layer, p = ctx.p, pl = playOf(L);
    pl?.mods?.apply?.(p, { family: STATUS.zone, by: p, source: IDS.zone, dur: ctx.left, name: 'SAMURAI', show: false,
      caps: { 'dribble.speedMul': { mul: ZONE.dribbleSpeed }, 'move.ballRun': { mul: ZONE.ballRun }, 'dribble.charges': { add: ZONE.charges } } });
    // (a full count above the new maximum comes down to it at once: the drawback is real from the first dribble)
    const c = pl?.dribble?.charges?.(p);
    if (c && pl.mods.read(p, 'dribble.charges') != null) { const max = Math.max(0, Math.round(pl.mods.read(p, 'dribble.charges'))); if (c.n > max) pl.dribble.set(p, max); }
    L.bus.emit('eclipse:zone', { who: p, stage: 'on', at: at(p), dur: ctx.left });
  },
  end(ctx) {
    const L = ctx.layer, p = ctx.p;
    playOf(L)?.mods?.remove?.(p, STATUS.zone, p);
    L.bus.emit('eclipse:zone', { who: p, stage: 'off', at: at(p) });
  },
});

// ================================================================ the Style
registerStyle({
  id: ID, name: 'ECLIPSE', title: 'The True Power', rarity: 'limited', limited: true,
  desc: 'A disciplined supernatural swordsman (Basketball: Zero Eclipse). A vault off a defender into a dunk, a triangle field that speeds his team and slows theirs, a blade-quick steal; awakened, decoy clones for a three and a clone-covered steal.',
  blurb: 'Embrace without fear.',
  palette: PALETTE,
  passive: null,
  slots: { a1: IDS.skyKatana, a2: { onBall: IDS.triSlash, offBall: IDS.bladeDash } },
  moves: [['C', 'SKY KATANA (ball; an opponent in the paint)'], ['V', 'TRI-SLASH (ball) / BLADE DASH (no ball)'], ['G', AWAKEN.name], ['C', 'SPIRIT SHOT (awakened, once)'], ['B', 'CLONE STEAL (awakened, once)'], ['T', 'SAMURAI']],
  zoneInfo: [{ id: IDS.zone, name: 'SAMURAI', blurb: 'Much faster dribbling, one dribble fewer.' }],
  zones: [IDS.zone],
  awakening: {
    id: IDS.awaken, name: AWAKEN.name, requires: { ball: 'none' }, dur: AWAKEN.dur, endOnSpent: false, hold: AWAKEN.hold,
    slots: { a1: IDS.spiritShot, a3: IDS.cloneSteal }, cine: IDS.cine,
    start(ctx) { ctx.emit('eclipse:awaken', { stage: 'start', at: at(ctx.p), tick: tick(ctx.layer) }); },
    end(ctx, why) { ctx.emit('eclipse:awaken', { stage: 'end', at: at(ctx.p), why }); },
  },
  ai: AI,
  dev: {
    draw(c, p, layer, PPF) {
      const dot = (x, y, col) => { c.fillStyle = col; c.fillRect(Math.round(x * PPF), Math.round(y * PPF), 1, 1); };
      for (let a = 0; a < Math.PI * 2; a += 0.05) dot(p.pos.x + Math.cos(a) * BLADE.dist, p.pos.y + Math.sin(a) * BLADE.dist, PALETTE.glow);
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
