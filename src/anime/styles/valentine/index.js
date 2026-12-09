// VALENTINE (request 12 §17; docs/anime/valentine.md). Gameplay only: registers the Style, its abilities and its Zone on
// import, headless-safe (no DOM, no canvas). install(anime) loads the presentation (fx.js, sfx.js, cine.js); the live
// cinematic (live.js) is registered here at load.
//
//   C (on ball)   valentine.flagBreaker   FLAG BREAKER (60 s): three zigzag dribbles (left, sharp right, a forward
//                                         threat) into a long dash; the defenders he brushes past are knocked down
//   C (off ball)  valentine.flagSlam      FLAG SLAM (60 s): a duplicate of him steps out of a seam and tracks the enemy
//                                         holder (his stick bends its path); the flag lands: the holder falls, the
//                                         ball goes loose (a protected dribble refuses it)
//   V (on ball)   valentine.invertedWorld INVERTED WORLD (65 s): a region round him for a few seconds; every opponent
//                                         who enters it sees the world inverted and grey for a while (his view only)
//   V (off ball)  valentine.skyBlock      SKY BLOCK (65 s): near a shooter, a duplicate opens out of a seam at the ball
//                                         and blocks it (the real ball goes loose); his other moves wait 10 s
//   G             DOJYAAAAN!              the Awakening (WITH the ball); 2.9 s live cinematic
//   C (awakened)  valentine.duplication   DUPLICATION (once): three duplicates round him, the ball shown going round
//                                         them and home; his team dribbles faster for 30 s
//   B (awakened)  valentine.dirtyDeeds    DIRTY DUNKS DONE DIRT CHEAP (65 s): a long windup - three duplicates open on
//                                         the way to the rim, then he is in the last one's place and dunks
//                                         (unblockable, every steal refused through the windup); the slam knocks down
//                                         the opponents round the rim
//   T             valentine.loveTrain     LOVETRAIN (the Zone): ankle breaks can't touch him - each one is sent to a
//                                         random opponent (seeded; an interaction id and a hop limit stop a chain
//                                         between two LoveTrains); his dunks are unblockable; a block of his shot sends
//                                         the ball back to him and he hops back with it
// No per-athlete record: every move keeps its state on its run (a borrowed kit works too).
// Every outcome emits 'valentine:*' bus events with exact positions; fx / sfx / cine draw from them and decide nothing.
import { registerStyle, registerZone } from '../../core/style.js';
import { registerAbility } from '../../core/ability.js';
import { ACT, EV, PROT, PROT_KIND, STEAL_OUT, CAUSE } from '../../play/contracts.js';
import { rimOf, faceBody } from '../../play/shoot.js';
import { FINISH_EV } from '../../play/finish.js';
import { registerLiveScript } from '../../live/scripts/index.js';
import { ID, IDS, PALETTE, TOAST, FLAG, SLAM, INV, SKY, AWAKEN, DUP, DIRTY, ZONE, STATUS } from './config.js';
import { playOf, slotId, slotBusy, occupy, release } from './play.js';
import { unit, D2, at, aimOf, moveDir, seen, stickOf } from './court.js';
import { ICONS } from './icons.js';
import { AI } from './ai.js';
import LIVE from './live.js';
import { moveBusy } from '../../core/moves.js';

registerLiveScript(LIVE, [IDS.cine]);

const tick = (L) => Math.round(L.now() * 60);
const validOpp = (L, p, q) => !!q && q !== p && q.anime?.layer === L && L.engine.inPlay(q) && !L.engine.sameTeam(p, q);
const busyMove = (p) => moveBusy(p);   // (request 14 F-G: core/moves.js)
const right = (u) => ({ x: -u.y, y: u.x });
const on = (ctx, ev, fn) => { const off = ctx.bus.on(ev, fn); ctx.onEnd(off); return off; };
const stopDash = (D, k = 'dash', why = 'stop') => { const h = D[k]; if (h && !h.done) h.stop?.(why); D[k] = null; };
const NEEDS_PLAY = 'needs the play layer';
const IFRAMES = (phases) => phases.flatMap((ph) => [[PROT.STEAL, PROT_KIND.IFRAME, ph], [PROT.STEAL_ABILITY, PROT_KIND.IFRAME, ph]]);

// a cine / ankle window that refuses an ability's knockdown on q (as Symbiote's): i-frames of the cinematic or the ball
function refusedBy(pl, q) {
  if (!pl) return false;
  const w = pl.protect.has(q, PROT.CINE) || pl.protect.has(q, PROT.BALL) || pl.protect.has(q, PROT.STEAL_ABILITY);
  return !!w && w.kind === PROT_KIND.IFRAME;
}
// a scripted burst (the play layer's dash, else the engine's drive)
function dashLeg(ctx, key, who, { dir, dist, dur, ball = 'carry', face = null }) {
  const pl = playOf(ctx.layer), D = ctx.data;
  stopDash(D, key, 'next');
  let r;
  if (pl) r = pl.move.dash(who, { dir, dist, dur, speed: dist / Math.max(0.05, dur), ball, act: who === ctx.p ? slotId(ctx.ab.id) : undefined, face: face ?? undefined });
  else r = ctx.engine.drive(who, { dir, dist, speed: dist / Math.max(0.05, dur), dur, ball });
  D[key] = r?.ok ? r.handle : null;
  return r;
}
// knock q down (the shared ragdoll; the engine's knockdown without the play layer) -> bool
function knock(ctx, q, dir, tier, dur, name) {
  const pl = playOf(ctx.layer);
  if (pl?.ragdoll?.hit) return !!pl.ragdoll.hit(q, { by: ctx.p, tier, dir, dur, seed: tick(ctx.layer) })?.ok;
  return !!ctx.engine.knockdown(q, dur, dir, { by: ctx.p, source: ctx.ab?.id || IDS.zone, name, ankle: false });
}

// ---------------------------------------------------------------- lookups (ai.js reads them too)
// the enemy holder Flag Slam goes for: seen, standing, within range -> { q, d } | null
export function slamTarget(L, p) {
  const E = L.engine;
  for (const q of E.opponentsOf(p)) {
    if (!q.ball || !E.inPlay(q) || q.down || !seen(L, p, q)) continue;
    const d = D2(p.pos, q.pos);
    if (d <= SLAM.range) return { q, d };
  }
  return null;
}
// q's shot the Sky Block can meet: a shot in its motion (the held ball) or just released and still near him
// -> { q, held, ball } | null. Never a judged (scored or missed) ball.
export function shotOf(L, q) {
  const pl = playOf(L), E = L.engine;
  if (!pl) return null;
  if (q.ball && (pl.shoot.blockableNow?.(q) || pl.actions.is?.(q, ACT.SHOOT))) return { q, held: true, ball: null };
  for (const b of E.gameBalls()) {
    if (!b.shot || b.shot.judged || (b.shot.by || b.by) !== q || (b.vz ?? 0) <= 0) continue;
    if (Math.hypot(b.x - q.pos.x, b.y - q.pos.y) <= SKY.lateR) return { q, held: false, ball: b };
  }
  return null;
}
export function skyTarget(L, p) {
  const E = L.engine;
  let best = null;
  for (const q of E.opponentsOf(p)) {
    if (!E.inPlay(q) || !seen(L, p, q)) continue;
    const d = D2(p.pos, q.pos);
    if (d > SKY.reach || (best && d >= best.d)) continue;
    const s = shotOf(L, q);
    if (s) best = { ...s, d };
  }
  return best;
}
const hoopD = (E, p) => { const h = E.attackHoop(p); if (!h) return Infinity; const r = rimOf(h); return Math.hypot(r.x - p.pos.x, r.y - p.pos.y); };
export const dirtyWhy = (E, p) => (!p.ball ? TOAST.noBall : hoopD(E, p) > DIRTY.maxD ? TOAST.far : null);

// ================================================================ C (on ball): FLAG BREAKER
const LEG_PH = ['z1', 'z2', 'z3'];
registerAbility({
  id: IDS.flagBreaker, name: 'FLAG BREAKER', kind: 'base', cooldown: FLAG.cooldown, icon: ICONS.flagBreaker,
  ai: { cat: 'move', risk: 0.2, dist: FLAG.dash },
  desc: 'With the ball: left, sharp right, a forward threat - then a long dash. Defenders you brush past go down.',
  requires: { airborne: false },
  target: { kind: 'none' },
  phases: [['z1', FLAG.leg], ['z2', FLAG.leg], ['z3', FLAG.leg], ['dash', FLAG.dashT], ['recover', 0.15]],
  commitAt: 'z1', resolveAt: { phase: 'z1', at: 0 },
  cancelOn: ['stun', 'ballLost', 'dead'],
  whiff: 'full',
  copy: { ok: true, why: 'works alone: dribble legs and a dash through the shared movement' },
  check(ctx) {
    if (!ctx.p.ball) return TOAST.noBall;
    if (busyMove(ctx.p)) return 'busy';
    return slotBusy(ctx);
  },
  start(ctx) {
    const p = ctx.p, D = ctx.data;
    D.F = moveDir(ctx.layer, p, ctx.intent); D.R = right(D.F); D.hit = new Set(); D.from = at(p);
    occupy(ctx, [['z1', FLAG.leg], ['z2', FLAG.leg], ['z3', FLAG.leg], ['dash', FLAG.dashT]], {
      protect: [...LEG_PH.map((ph) => [PROT.STEAL, PROT_KIND.DRIBBLE, ph]), ...LEG_PH.map((ph) => [PROT.STEAL_ABILITY, PROT_KIND.DRIBBLE, ph])], move: 'locked',
    });
    ctx.onEnd(() => stopDash(D, 'dash', 'end'));
    ctx.emit('valentine:flag', { stage: 'start', at: at(p), dir: D.F });
  },
  resolve() { return { ok: true }; },
  enter: {
    z1(ctx) { leg(ctx, 0); }, z2(ctx) { leg(ctx, 1); }, z3(ctx) { leg(ctx, 2); },
    dash(ctx) {
      const p = ctx.p, D = ctx.data;
      if (!p.ball) return;
      dashLeg(ctx, 'dash', p, { dir: D.F, dist: FLAG.dash, dur: FLAG.dashT, face: Math.atan2(D.F.y, D.F.x) });
      ctx.emit('valentine:flag', { stage: 'dash', at: at(p), dir: D.F, dist: FLAG.dash });
    },
    recover(ctx) { stopDash(ctx.data, 'dash', 'done'); release(ctx, 'recover'); ctx.emit('valentine:flag', { stage: 'end', at: at(ctx.p), hit: ctx.data.hit.size }); },
  },
  step(ctx) {
    if (ctx.phase === 'recover') return;
    const L = ctx.layer, p = ctx.p, D = ctx.data, E = ctx.engine, pl = playOf(L);
    // the defenders he brushes past, each once (never anyone out of his path)
    for (const q of E.opponentsOf(p)) {
      if (D.hit.has(q) || !validOpp(L, p, q) || q.down || D2(q.pos, p.pos) > FLAG.hitR) continue;
      D.hit.add(q);
      if (refusedBy(pl, q)) { ctx.emit('valentine:flag', { stage: 'refused', at: at(p), victim: q, to: at(q) }); continue; }
      const ok = knock(ctx, q, unit(q.pos.x - p.pos.x, q.pos.y - p.pos.y), 'light', FLAG.down, 'FLAG BREAKER');
      ctx.emit('valentine:flag', { stage: 'hit', at: at(p), victim: q, to: at(q), ok });
    }
  },
  end(ctx) { release(ctx, 'end'); },
});
function leg(ctx, i) {
  const p = ctx.p, D = ctx.data, [s, f] = FLAG.legs[i];
  if (!p.ball) return;
  const v = { x: D.R.x * s * FLAG.side + D.F.x * f * FLAG.fwd, y: D.R.y * s * FLAG.side + D.F.y * f * FLAG.fwd }, dist = Math.hypot(v.x, v.y);
  dashLeg(ctx, 'dash', p, { dir: unit(v.x, v.y), dist, dur: FLAG.leg, face: Math.atan2(D.F.y, D.F.x) });
  ctx.emit('valentine:flag', { stage: 'leg', at: at(p), n: i + 1, side: s, dir: unit(v.x, v.y) });
}

// ================================================================ C (off ball): FLAG SLAM
registerAbility({
  id: IDS.flagSlam, name: 'FLAG SLAM', kind: 'base', cooldown: SLAM.cooldown, icon: ICONS.flagSlam,
  ai: { cat: 'steal', risk: 0.2, dist: SLAM.range },
  desc: 'Without the ball: a duplicate of you steps out of a seam, tracks the ball holder and slams him with the flag - he falls, the ball goes loose.',
  requires: { airborne: false },
  target: { kind: 'none' },
  phases: [['seam', SLAM.seam], ['travel', SLAM.travel], ['settle', SLAM.settle]],
  commitAt: 'seam', resolveAt: { phase: 'seam', at: 0 },
  cancelOn: ['dead'],
  whiff: 'full',
  copy: { ok: true, why: 'a cinematic actor of the user himself (play.actors) and the shared protection rules' },
  check(ctx) {
    if (ctx.p.ball) return TOAST.withBall;
    if (!playOf(ctx.layer)) return NEEDS_PLAY;
    if (!slamTarget(ctx.layer, ctx.p)) return TOAST.noHolder;
    return slotBusy(ctx);
  },
  start(ctx) {
    const L = ctx.layer, p = ctx.p, D = ctx.data, pl = playOf(L);
    const T = slamTarget(L, p);
    D.q = T?.q || null;
    const u = D.q ? unit(D.q.pos.x - p.pos.x, D.q.pos.y - p.pos.y) : moveDir(L, p, ctx.intent);
    // his stick at the press bends the duplicate's path (directional control); the seam opens a step to that side
    const st = stickOf(L, p) || (ctx.intent?.dir && (ctx.intent.dir.x || ctx.intent.dir.y) ? unit(ctx.intent.dir.x, ctx.intent.dir.y) : null);
    D.steer = st ? { x: st.x - u.x * (st.x * u.x + st.y * u.y), y: st.y - u.y * (st.x * u.x + st.y * u.y) } : { x: 0, y: 0 };
    const side = right(u), sgn = D.steer.x * side.x + D.steer.y * side.y >= 0 ? 1 : -1;
    const s0 = ctx.engine.clampToBounds(p.pos.x + u.x * 1.2 + side.x * sgn * 1.6, p.pos.y + u.y * 1.2 + side.y * sgn * 1.6, 1);
    D.seam = { x: s0.x, y: s0.y };
    let last = 0;
    D.A = pl.actors.spawn({
      owner: p, kind: 'cine', source: IDS.flagSlam, by: p, at: { x: s0.x, y: s0.y }, facing: Math.atan2(u.y, u.x),
      dur: SLAM.seam + SLAM.travel + SLAM.settle + 0.1,
      follow: (A, t) => {
        const h = Math.max(0, t - last); last = t;
        if (t < SLAM.seam || !D.q || D.hitAt) return null;
        const k = Math.min(1, (t - SLAM.seam) / SLAM.travel), g = { x: D.q.pos.x - A.pos.x, y: D.q.pos.y - A.pos.y };
        const v = unit(g.x + D.steer.x * SLAM.steer * (1 - k) * Math.hypot(g.x, g.y), g.y + D.steer.y * SLAM.steer * (1 - k) * Math.hypot(g.x, g.y));
        const step = Math.min(SLAM.speed * h, Math.hypot(g.x, g.y));
        return { x: A.pos.x + v.x * step, y: A.pos.y + v.y * step, facing: Math.atan2(v.y, v.x) };
      },
      look: { alpha: 0.75, tint: PALETTE.pink, tintA: 0.4, pose: 'live', add: false },
    });
    occupy(ctx, [['seam', SLAM.seam]], { move: 'free' });
    ctx.emit('valentine:slam', { stage: 'seam', at: at(p), seam: D.seam, victim: D.q, to: D.q ? at(D.q) : null });
  },
  resolve(ctx) {
    if (!ctx.data.A) return { ok: false, reason: 'no actor' };
    return { ok: true, result: { victim: ctx.data.q?.name ?? null } };
  },
  step(ctx) {
    if (ctx.phase !== 'travel') return;
    const L = ctx.layer, p = ctx.p, D = ctx.data, pl = playOf(L), q = D.q, A = D.A;
    if (D.hitAt || !A || A.state !== 'live') return;
    if (!q || !validOpp(L, p, q) || !q.ball) { D.hitAt = at(A); ctx.emit('valentine:slam', { stage: 'miss', at: at(A), victim: q }); return; }
    if (D2(A.pos, q.pos) > SLAM.hitR) return;
    D.hitAt = at(q);
    const o = pl.protect.stealOutcome(p, q, { ability: true });
    if (o.out !== STEAL_OUT.OPEN || refusedBy(pl, q)) { ctx.emit('valentine:slam', { stage: 'refused', at: at(A), victim: q, to: at(q) }); return; }
    const u = unit(q.pos.x - A.pos.x, q.pos.y - A.pos.y);
    const r = pl.ball.loose(q, { by: p, vel: { vx: u.x * 10, vy: u.y * 10, vz: 6 }, why: 'deflect' });
    const down = knock(ctx, q, u, 'heavy', SLAM.down, 'FLAG SLAM');
    ctx.emit('valentine:slam', { stage: 'hit', at: at(A), victim: q, to: at(q), loose: !!r?.ok, down });
  },
  enter: { settle(ctx) { const D = ctx.data; if (!D.hitAt && D.A) ctx.emit('valentine:slam', { stage: 'miss', at: at(D.A), victim: D.q }); ctx.emit('valentine:slam', { stage: 'end', at: D.A ? at(D.A) : at(ctx.p) }); } },
  end(ctx) { ctx.data.A?.end?.('done'); release(ctx, 'end'); },
});

// ================================================================ V (on ball): INVERTED WORLD
registerAbility({
  id: IDS.invertedWorld, name: 'INVERTED WORLD', kind: 'base', cooldown: INV.cooldown, icon: ICONS.invertedWorld,
  ai: { cat: 'debuff', risk: 0.1, dist: INV.r },
  desc: 'With the ball: for a few seconds, every opponent who comes near you sees the world inverted and grey.',
  requires: { airborne: false },
  target: { kind: 'none' },
  phases: [['cast', INV.cast], ['field', INV.dur]],
  commitAt: 'cast', resolveAt: { phase: 'field', at: 0 },
  cancelOn: ['dead'],
  overlap: true,                         // he keeps playing (and may use his other moves) while the region is open
  whiff: 'full',
  copy: { ok: true, why: 'an observer-only effect (layer.visibility) and a shown status; nothing of the Style\'s own' },
  check(ctx) {
    if (!ctx.p.ball) return TOAST.noBall;
    return slotBusy(ctx);
  },
  start(ctx) {
    const D = ctx.data;
    D.seen = new Set();
    occupy(ctx, [['cast', INV.cast]], { move: 'free' });
    ctx.emit('valentine:inverted', { stage: 'cast', at: at(ctx.p), r: INV.r });
  },
  resolve(ctx) {
    release(ctx, 'field');
    ctx.emit('valentine:inverted', { stage: 'open', at: at(ctx.p), r: INV.r, dur: INV.dur });
    return { ok: true };
  },
  step(ctx) {
    if (ctx.phase !== 'field') return;
    const L = ctx.layer, p = ctx.p, D = ctx.data, V = L.visibility;
    // only the opponents who actually enter the region, each once per cast
    for (const q of L.engine.opponentsOf(p)) {
      if (D.seen.has(q) || !validOpp(L, p, q) || D2(q.pos, p.pos) > INV.r) continue;
      D.seen.add(q);
      if (V?.effect) {
        V.effect({ observers: q, by: p, kind: 'desat', amt: 1, dur: INV.each, source: IDS.invertedWorld });
        V.effect({ observers: q, by: p, kind: 'invert', amt: INV.invert, dur: INV.each, source: IDS.invertedWorld });
      }
      ctx.apply(q, { id: STATUS.inverted, name: 'INVERTED', cat: 'debuff', family: STATUS.inverted, dur: INV.each, show: true });
      ctx.emit('valentine:inverted', { stage: 'enter', at: at(p), victim: q, to: at(q), dur: INV.each });
    }
  },
  end(ctx, why) { release(ctx, 'end'); ctx.emit('valentine:inverted', { stage: 'close', at: at(ctx.p), n: ctx.data.seen?.size || 0, why }); },
});

// ================================================================ V (off ball): SKY BLOCK
// his other moves that the 10 s global cooldown holds (a longer cooldown already running is kept)
const GCD_IDS = [IDS.flagBreaker, IDS.flagSlam, IDS.invertedWorld];
registerAbility({
  id: IDS.skyBlock, name: 'SKY BLOCK', kind: 'base', cooldown: SKY.cooldown, icon: ICONS.skyBlock,
  ai: { cat: 'block', risk: 0.1, dist: SKY.reach },
  desc: 'Without the ball, near a shooter: a duplicate of you opens out of a seam at the ball and blocks it. Your other moves wait 10 s.',
  requires: { airborne: false },
  target: { kind: 'none' },
  phases: [['seam', SKY.seam], ['block', SKY.block], ['fade', SKY.fade]],
  commitAt: 'seam', resolveAt: { phase: 'block', at: 0 },
  cancelOn: ['dead'],
  window: { dur: SKY.openWindow, reasons: [TOAST.noShooter] },   // (request 14 F-D: a reactive window - core/ability.js stepWatch)
  whiff: 'full',
  copy: { ok: true, why: 'a cinematic actor of the user and the shared block volume (play.block)' },
  check(ctx) {
    if (ctx.p.ball) return TOAST.withBall;
    if (!playOf(ctx.layer)) return NEEDS_PLAY;
    if (!skyTarget(ctx.layer, ctx.p)) return TOAST.noShooter;
    return slotBusy(ctx);
  },
  start(ctx) {
    const L = ctx.layer, p = ctx.p, D = ctx.data, pl = playOf(L), T = skyTarget(L, p);
    D.q = T?.q || null;
    const q = D.q, h = q ? L.engine.attackHoop(q) : null, r = h ? rimOf(h) : null;
    // the seam opens between the shooter and his rim, a stride out (where the ball must pass)
    const u = q && r ? unit(r.x - q.pos.x, r.y - q.pos.y) : { x: 1, y: 0 };
    const s = q ? L.engine.clampToBounds(q.pos.x + u.x * 2.2, q.pos.y + u.y * 2.2, 1) : at(p);
    D.seam = { x: s.x, y: s.y };
    D.A = pl.actors.spawn({ owner: p, kind: 'cine', source: IDS.skyBlock, by: p, at: D.seam, facing: Math.atan2(-u.y, -u.x),
      dur: SKY.seam + SKY.block + SKY.fade, look: { alpha: 0.8, tint: PALETTE.gold, tintA: 0.35, pose: 'live', add: false } });
    for (const id of GCD_IDS) L.abilities.startCooldown(p, id, SKY.gcd);
    ctx.emit('valentine:sky', { stage: 'seam', at: at(p), seam: D.seam, victim: q, to: q ? at(q) : null });
  },
  resolve(ctx) {
    const L = ctx.layer, p = ctx.p, D = ctx.data, pl = playOf(L), q = D.q;
    if (!q || !validOpp(L, p, q)) { ctx.emit('valentine:sky', { stage: 'miss', at: D.seam }); return { ok: false, reason: 'gone' }; }
    const prot = () => pl.protect.has(q, PROT.BLOCK_ABILITY) || pl.protect.has(q, PROT.BALL);
    on(ctx, EV.BLOCK, (e) => {
      if (e.who !== p || e.source !== IDS.skyBlock || D.blocked) return;
      D.blocked = true;
      ctx.emit('valentine:sky', { stage: 'block', at: e.at || D.seam, victim: q, seam: D.seam });
    });
    const S = shotOf(L, q);
    if (S && !S.held && S.ball) {
      // just released, still near him and rising, unjudged: the duplicate meets it
      if (prot()) { ctx.emit('valentine:sky', { stage: 'refused', at: D.seam, victim: q }); return { ok: false, reason: 'protected' }; }
      const b = S.ball, r = pl.ball.loose(b, { by: p, vel: { vx: -(b.vx || 0) * 0.3, vy: -(b.vy || 0) * 0.3, vz: 3 }, why: 'block' });
      if (r?.ok) pl.emit(EV.BLOCK, { who: p, shooter: q, kind: 'shot', ability: true, outcome: 'loose', at: { x: b.x, y: b.y, z: b.z }, source: IDS.skyBlock });
      return { ok: !!r?.ok, result: { victim: q.name, late: true } };
    }
    // in his shot motion: an ability block volume round his ball for the block window (the shared sweep, its
    // protection rules: PROT.BLOCK_ABILITY / PROT.BALL / unblockable 'all' refuse it)
    // (the sweep reads the Ball's own coordinates, which ride lower than the hand's: the volume spans both)
    const vol = () => { const B = pl.shoot.blockableNow?.(q, p); if (!B) return { x: D.seam.x, y: D.seam.y, r: SKY.r, z0: 4, z1: 13 }; const b = B.ball || B; return { x: b.x ?? B.x, y: b.y ?? B.y, r: SKY.r, z0: 0, z1: Math.max(B.z ?? 0, b.z ?? 0) + 2.5 }; };
    const off = pl.block.addVolume(p, vol, { until: pl.now() + SKY.block, source: IDS.skyBlock, ability: true, sides: false, outcome: 'loose', once: true, filter: (c) => c.by === q });
    ctx.onEnd(off);
    if (prot()) ctx.emit('valentine:sky', { stage: 'refused', at: D.seam, victim: q });
    return { ok: true, result: { victim: q.name } };
  },
  enter: { fade(ctx) { if (!ctx.data.blocked) ctx.emit('valentine:sky', { stage: 'miss', at: ctx.data.seam }); ctx.emit('valentine:sky', { stage: 'fade', at: ctx.data.seam }); } },
  end(ctx) { ctx.data.A?.end?.('done'); },
});

// ================================================================ C (awakened): DUPLICATION (once)
registerAbility({
  id: IDS.duplication, name: 'DUPLICATION', kind: 'ultimate', cooldown: 0, uses: DUP.uses, icon: ICONS.duplication,
  ai: { cat: 'buff', risk: 0.1 },
  desc: 'Once: three duplicates of you step out round you, the ball goes round them and home - your team dribbles faster for 30 s.',
  requires: { airborne: false },
  target: { kind: 'none' },
  phases: [['open', DUP.open], ['pass', DUP.pass * DUP.passes], ['close', DUP.close]],
  commitAt: 'open', resolveAt: { phase: 'close', at: 0 },
  cancelOn: ['dead'],
  whiff: 'full',
  copy: { ok: false, why: 'an awakened, once-only clone sequence (request 12 §27: not automatically copyable)' },
  check(ctx) {
    if (!playOf(ctx.layer)) return NEEDS_PLAY;
    if (busyMove(ctx.p)) return 'busy';
    return slotBusy(ctx);
  },
  start(ctx) {
    const L = ctx.layer, p = ctx.p, D = ctx.data, pl = playOf(L), E = ctx.engine;
    const h = E.attackHoop(p), r = h ? rimOf(h) : null, f = r ? Math.atan2(r.y - p.pos.y, r.x - p.pos.x) : (p.facing || 0);
    p.vel.x = 0; p.vel.y = 0;
    occupy(ctx, [['open', DUP.open], ['pass', DUP.pass * DUP.passes], ['close', DUP.close]], {
      protect: [...IFRAMES(['open', 'pass', 'close']), [PROT.BALL, PROT_KIND.IFRAME, 'pass']], move: 'locked',
    });
    // symmetric: one in front (toward his rim), one each side behind
    D.spots = [0, 1, 2].map((i) => { const a = f + (i - 1) * ((2 * Math.PI) / 3); const s = E.clampToBounds(p.pos.x + Math.cos(a) * DUP.ring, p.pos.y + Math.sin(a) * DUP.ring, 1); return { x: s.x, y: s.y }; });
    D.A = D.spots.slice(0, DUP.n).map((s, i) => pl.actors.spawn({ owner: p, kind: 'cine', source: IDS.duplication, by: p, at: s, facing: Math.atan2(p.pos.y - s.y, p.pos.x - s.x),
      dur: DUP.open + DUP.pass * DUP.passes + DUP.close, look: { alpha: 0.8, tint: i === 1 ? PALETTE.gold : PALETTE.pink, tintA: 0.35, pose: 'live', mirror: i === 2, add: false } }));
    D.n = 0; D.t = 0;
    ctx.emit('valentine:dup', { stage: 'open', at: at(p), spots: D.spots });
  },
  step(ctx, h) {
    if (ctx.phase !== 'pass') return;
    const D = ctx.data, p = ctx.p;
    D.t -= h;
    if (D.t > 1e-9 || D.n >= DUP.passes) return;
    D.t += DUP.pass;
    // the transfers: him -> one -> two -> three -> him (shown; the real ball never leaves his protected hands)
    const chain = [at(p), ...D.spots.slice(0, DUP.n), at(p)], a = chain[D.n], b = chain[D.n + 1];
    D.n++;
    ctx.emit('valentine:dup', { stage: 'pass', at: at(p), from: a, to: b, n: D.n, ball: !!p.ball });
  },
  resolve(ctx) {
    const L = ctx.layer, p = ctx.p, pl = playOf(L), E = ctx.engine;
    for (const A of ctx.data.A || []) A?.end?.('done');
    const team = [p, ...E.teammatesOf(p)].filter((m) => E.inPlay(m));
    for (const m of team) pl.mods.apply(m, { family: STATUS.dup, by: p, source: IDS.duplication, caps: { 'dribble.speedMul': { mul: DUP.dribble } }, dur: DUP.dur, name: 'DIMENSIONAL', show: true });
    ctx.emit('valentine:dup', { stage: 'buff', at: at(p), team: team.map(at), who: team, dur: DUP.dur });
    return { ok: true, result: { team: team.length } };
  },
  end(ctx) { for (const A of ctx.data.A || []) A?.end?.('end'); release(ctx, 'end'); },
});

// ================================================================ B (awakened): DIRTY DUNKS DONE DIRT CHEAP
registerAbility({
  id: IDS.dirtyDeeds, name: 'DIRTY DUNKS DONE DIRT CHEAP', kind: 'awakened', cooldown: DIRTY.cooldown, icon: ICONS.dirtyDeeds,
  ai: { cat: 'finish', risk: 0.2, dist: DIRTY.maxD },
  desc: 'Awakened, with the ball: a long windup - three duplicates open on the way to the rim, the ball goes through them, then you are in the last one\'s place and dunk. Unblockable.',
  requires: { airborne: false },
  target: { kind: 'none' },
  phases: [['open', DIRTY.open], ['s2', DIRTY.stage], ['s3', DIRTY.stage], ['go', DIRTY.go], ['dunk', 1.6]],
  commitAt: 'open', resolveAt: { phase: 'go', at: 0 },
  cancelOn: ['dead'],
  whiff: 'full',
  copy: { ok: false, why: 'an awakened clone sequence ending in the Style\'s own dunk (request 12 §27)' },
  check(ctx) {
    if (!playOf(ctx.layer)) return NEEDS_PLAY;
    const w = dirtyWhy(ctx.engine, ctx.p);
    if (w) return w;
    if (busyMove(ctx.p)) return 'busy';
    return slotBusy(ctx);
  },
  start(ctx) {
    const L = ctx.layer, p = ctx.p, D = ctx.data, E = ctx.engine;
    const r = rimOf(E.attackHoop(p)), u = unit(r.x - p.pos.x, r.y - p.pos.y), R = right(u), d = Math.hypot(r.x - p.pos.x, r.y - p.pos.y);
    p.vel.x = 0; p.vel.y = 0; faceBody(p, Math.atan2(u.y, u.x));
    const last = Math.max(0, d - DIRTY.spot);
    // the three duplicates on the way: one each side, then the finisher's spot in front of the rim
    D.spots = [[0.3, 1], [0.62, -1], [1, 0]].map(([k, s]) => { const t = last * k; const q = E.clampToBounds(p.pos.x + u.x * t + R.x * s * 3.6, p.pos.y + u.y * t + R.y * s * 3.6, 1); return { x: q.x, y: q.y }; });
    D.u = u; D.A = []; D.hit = [];
    occupy(ctx, [['open', DIRTY.open], ['s2', DIRTY.stage], ['s3', DIRTY.stage], ['go', DIRTY.go]], {
      protect: [...IFRAMES(['open', 's2', 's3', 'go']), [PROT.BALL, PROT_KIND.IFRAME, 's2'], [PROT.BALL, PROT_KIND.IFRAME, 's3']], move: 'locked',
    });
    spawnDup(ctx, 0);
    ctx.emit('valentine:dirty', { stage: 'open', at: at(p), rim: { x: r.x, y: r.y, z: r.z }, spots: D.spots });
  },
  enter: {
    s2(ctx) { spawnDup(ctx, 1); ctx.emit('valentine:dirty', { stage: 'pass', at: at(ctx.p), from: at(ctx.p), to: ctx.data.spots[0], n: 1 }); },
    s3(ctx) { spawnDup(ctx, 2); ctx.emit('valentine:dirty', { stage: 'pass', at: at(ctx.p), from: ctx.data.spots[0], to: ctx.data.spots[1], n: 2 }); },
  },
  resolve(ctx) {
    const L = ctx.layer, p = ctx.p, D = ctx.data, pl = playOf(L), E = ctx.engine;
    if (!p.ball) return { ok: false, reason: 'ball lost' };
    ctx.emit('valentine:dirty', { stage: 'pass', at: at(p), from: D.spots[1], to: D.spots[2], n: 3 });
    // stage 4: he is in the finisher's place (the duplicates fold away), gathers and rises
    const s = D.spots[2], from = at(p);
    for (const A of D.A) A?.end?.('fold');
    if (pl.move?.blink) pl.move.blink(p, { x: s.x, y: s.y, face: Math.atan2(D.u.y, D.u.x), stop: true, margin: 1 });
    else E.blink(p, s.x, s.y, { face: Math.atan2(D.u.y, D.u.x), stop: true, margin: 1 });
    release(ctx, 'dunk');
    pl.block.unblockable(p, { by: 'all', dur: DIRTY.guard, source: IDS.dirtyDeeds });
    let r = pl.finish.alleyOop(p, { ability: true, kind: 'dunk' });
    if (!r?.ok && !r?.buffered) r = pl.actions.start(p, ACT.DUNK, { oop: true }, { force: true });
    const ok = !!(r?.ok || r?.buffered);
    on(ctx, FINISH_EV.RIM, (e) => {
      if (e.who !== p || !e.ok || D.slammed) return;
      D.slammed = true;
      // the slam: the opponents round the rim go down (the shared ragdoll, by his position)
      const hit = [];
      for (const q of E.opponentsOf(p)) {
        if (!validOpp(L, p, q) || q.down || D2(q.pos, p.pos) > DIRTY.blastR) continue;
        if (refusedBy(pl, q)) continue;
        const u = unit(q.pos.x - p.pos.x, q.pos.y - p.pos.y);
        hit.push({ who: q, at: at(q), ok: knock(ctx, q, u, 'heavy', DIRTY.down, 'DIRTY DUNK') });
      }
      ctx.emit('valentine:dirty', { stage: 'slam', at: at(p), hit, rim: rimOf(E.attackHoop(p)) });
    });
    ctx.emit('valentine:dirty', { stage: 'rise', at: at(p), from, ok });
    return { ok, result: { dunk: ok, reason: r?.reason ?? null } };
  },
  end(ctx) { for (const A of ctx.data.A || []) A?.end?.('end'); release(ctx, 'end'); },
});
function spawnDup(ctx, i) {
  const p = ctx.p, D = ctx.data, pl = playOf(ctx.layer), s = D.spots[i];
  const A = pl.actors.spawn({ owner: p, kind: 'cine', source: IDS.dirtyDeeds, by: p, at: s, facing: Math.atan2(D.u.y, D.u.x),
    dur: DIRTY.open + DIRTY.stage * 2 + DIRTY.go + 0.2, look: { alpha: 0.8, tint: i === 2 ? PALETTE.gold : PALETTE.pink, tintA: 0.35, pose: 'live', mirror: i === 1, add: false } });
  D.A.push(A);
  ctx.emit('valentine:dirty', { stage: 'dup', at: at(p), spot: s, n: i + 1 });
}

// ================================================================ T: Zone LOVETRAIN
// The redirect chain: one module-level record while a redirected ankle break is being triggered (synchronously), so a
// second LoveTrain that resists it sees the hop count and the interaction id. Bounded by ZONE.hops.
let CHAIN = null, chainSeq = 0;
export const chainState = () => CHAIN;
registerZone({
  id: IDS.zone, name: 'LOVETRAIN', style: ID, dur: ZONE.dur,
  blurb: 'Ankle breaks can\'t touch you - they go to a random opponent; unblockable dunks; a block of your shot sends the ball back to you.',
  components: [
    { id: 'ankle', kind: 'general', tag: 'defense', text: 'Immune to ankle breaks; each one is redirected to a random opponent' },
    { id: 'dunk', kind: 'general', tag: 'finish', text: 'Unblockable dunks' },
    { id: 'back', kind: 'general', tag: 'shoot', text: 'When your shot is blocked, you hop back with the ball' },
  ],
  start(ctx) {
    const L = ctx.layer, p = ctx.p, D = ctx.data, pl = playOf(L), E = L.engine;
    ctx.apply(p, { id: STATUS.immune, name: 'LOVETRAIN', cat: 'buff', family: STATUS.immune, dur: ctx.left, show: false, immune: { abilityAnkle: true, failedStealAnkle: true }, source: IDS.zone });
    D.backT = -Infinity; D.back = null;
    if (pl) {
      // an ankle break he resists goes to a random opponent (seeded), carrying an interaction id and a hop count
      D.offAnkle = L.bus.on(EV.ANKLE, (e) => {
        if (e.who !== p || e.state !== 'resist' || ![CAUSE.ABILITY_ANKLE, CAUSE.FAILED_STEAL_ANKLE].includes(e.cause)) return;
        const hop = CHAIN ? CHAIN.hop + 1 : 1, id = CHAIN ? CHAIN.id : ++chainSeq;
        if (hop > ZONE.hops) { L.bus.emit('valentine:love', { who: p, stage: 'fizzle', at: at(p), id, hop }); return; }
        const pool = E.opponentsOf(p).filter((q) => E.inPlay(q) && !q.down && q !== p);
        if (!pool.length) return;
        const q = L.rng.for(p, 'valentine.loveTrain').pick(pool);
        const prev = CHAIN;
        CHAIN = { id, hop };
        let r = null;
        try { r = pl.ankle.trigger(q, p, { cause: CAUSE.ABILITY_ANKLE, dir: unit(q.pos.x - p.pos.x, q.pos.y - p.pos.y), source: `${IDS.zone}#${id}` }); } finally { CHAIN = prev; }
        L.bus.emit('valentine:love', { who: p, stage: 'redirect', at: at(p), victim: q, to: at(q), by: e.by || null, id, hop, ok: !!r?.ok });
      });
      // his dunks: unblockable
      D.offDunk = L.bus.on(EV.ACT_START, (e) => {
        if (e.who !== p || e.act !== ACT.DUNK) return;
        pl.block.unblockable(p, { by: 'all', dur: ZONE.dunkGuard, source: IDS.zone });
        L.bus.emit('valentine:love', { who: p, stage: 'dunk', at: at(p) });
      });
      // a block of his shot: the ball comes back to him a moment later, and he hops back with it
      D.offBlock = L.bus.on(EV.BLOCK, (e) => {
        if (e.shooter !== p || L.now() - D.backT < ZONE.backCd) return;
        D.back = { t: L.now() + ZONE.backDelay, by: e.who || null };
      });
    }
    L.bus.emit('valentine:love', { who: p, stage: 'on', at: at(p), dur: ctx.left });
  },
  step(ctx) {
    const L = ctx.layer, p = ctx.p, D = ctx.data, pl = playOf(L), E = L.engine;
    if (!D.back || L.now() < D.back.t) return;
    const by = D.back.by; D.back = null;
    if (!pl || p.ball || p.down) return;
    const fb = E.gameBalls().filter((b) => !b.shot || b.shot.judged).sort((a, b) => Math.hypot(a.x - p.pos.x, a.y - p.pos.y) - Math.hypot(b.x - p.pos.x, b.y - p.pos.y))[0];
    if (!fb || Math.hypot(fb.x - p.pos.x, fb.y - p.pos.y) > ZONE.backR) return;
    const r = pl.ball.transfer(fb, p, 'recover', { anyPhase: false });
    if (!r?.ok) { L.bus.emit('valentine:love', { who: p, stage: 'backFail', at: at(p), why: r?.reason || null }); return; }
    D.backT = L.now();
    const away = by ? unit(p.pos.x - by.pos.x, p.pos.y - by.pos.y) : { x: -Math.cos(p.facing || 0), y: -Math.sin(p.facing || 0) };
    pl.move.dash(p, { dir: away, dist: ZONE.hop, dur: ZONE.hopT, speed: ZONE.hop / ZONE.hopT, ball: 'carry', face: Math.atan2(-away.y, -away.x) });
    L.bus.emit('valentine:love', { who: p, stage: 'back', at: at(p), from: { x: fb.x, y: fb.y, z: fb.z }, dir: away });
  },
  end(ctx) {
    const D = ctx.data;
    D.offAnkle?.(); D.offDunk?.(); D.offBlock?.();
    ctx.layer.status.remove(ctx.p, STATUS.immune, 'zone end');
    ctx.layer.bus.emit('valentine:love', { who: ctx.p, stage: 'off', at: at(ctx.p) });
  },
});

// ================================================================ the Style
registerStyle({
  id: ID, name: 'VALENTINE', title: 'The Dimension Hopper', rarity: 'limited', limited: true,
  desc: 'A dimensional manipulator (Basketball: Zero Valentine). Zigzags defenders flat, sends duplicates of himself to slam holders and block shots, flips opponents\' world, and awakened runs a duplicate relay into an unblockable dunk.',
  blurb: 'Zigzag them flat; duplicates slam holders and block shots; flip their world.',
  palette: PALETTE,
  passive: null,
  slots: { a1: { onBall: IDS.flagBreaker, offBall: IDS.flagSlam }, a2: { onBall: IDS.invertedWorld, offBall: IDS.skyBlock } },
  moves: [['C', 'FLAG BREAKER (with the ball)'], ['C', 'FLAG SLAM (off the ball)'], ['V', 'INVERTED WORLD (with the ball)'], ['V', 'SKY BLOCK (off the ball)'], ['G', AWAKEN.name], ['C', 'DUPLICATION (awakened, once)'], ['B', 'DIRTY DUNKS DONE DIRT CHEAP (awakened)'], ['T', 'LOVETRAIN']],
  zoneInfo: [{ id: IDS.zone, name: 'LOVETRAIN', blurb: 'Ankle breaks go to a random opponent; unblockable dunks; a blocked shot comes back.' }],
  zones: [IDS.zone],
  awakening: {
    id: IDS.awaken, name: AWAKEN.name, requires: { ball: 'own' }, dur: AWAKEN.dur, endOnSpent: false, hold: AWAKEN.hold,
    slots: { a1: IDS.duplication, a3: IDS.dirtyDeeds }, cine: IDS.cine,
    check(ctx) { return ctx.p.ball ? null : TOAST.awakenBall; },
    start(ctx) { ctx.emit('valentine:awaken', { stage: 'start', at: at(ctx.p), tick: tick(ctx.layer) }); },
    end(ctx, why) { ctx.emit('valentine:awaken', { stage: 'end', at: at(ctx.p), why }); },
  },
  ai: AI,
  dev: {
    // targeting overlays (world pixels): Inverted World's region, Sky Block's reach
    draw(c, p, layer, PPF) {
      const dot = (x, y, col) => { c.fillStyle = col; c.fillRect(Math.round(x * PPF), Math.round(y * PPF), 1, 1); };
      for (let a = 0; a < Math.PI * 2; a += 0.05) dot(p.pos.x + Math.cos(a) * INV.r, p.pos.y + Math.sin(a) * INV.r, PALETTE.lav);
      for (let a = 0; a < Math.PI * 2; a += 0.04) dot(p.pos.x + Math.cos(a) * SKY.reach, p.pos.y + Math.sin(a) * SKY.reach, PALETTE.gold);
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
void aimOf;
