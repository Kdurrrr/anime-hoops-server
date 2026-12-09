// JOKER - misdirection, smoke, a clone and physical comedy (request 13 section 13; docs/anime/joker.md; evidence
// docs/research/bbz-styles4-joker.md). Gameplay only: registers the Style, its abilities, its Zone and its live
// Awakening on import, headless-safe (no DOM, no canvas). install(anime) loads the presentation (fx, sfx, cine).
//
//   C  (on ball)  joker.smokeTrick     SMOKE TRICK: 2 s invisible to the other team (layer.visibility: observer-only -
//                                      his body, his ball, collision and catches stay real) and faster; a shot, a layup,
//                                      a dunk or the ball leaving his hands reveals him at once
//   C  (off ball) joker.wildCard       WILD CARD: within 5 s of losing the ball (the ball's own records), ONE seeded roll:
//                                      half the time the ball teleports back into his hands (a steal-family pull,
//                                      guarded); otherwise the energy collapses and whoever has it keeps it
//   V             joker.laughBreaker   LAUGH BREAKER: "Duck and Cover!" - the torso drops, a low dash across with the ball
//                                      (dribble frames), and the opponents close round him are stunned
//   G             ONE HELL OF A TIME   the Awakening (needs the ball; the live cinematic joker.oneHellOfATime)
//   C  (awakened) joker.trickMirror    TRICK MIRROR: a clone of the REAL player (play.actors, his own renderer) that
//                                      mirrors his movement across a line through the rim; it goes when he shoots, when
//                                      an opponent reaches it ("Thats not me, silly!") or after 15 s. Cosmetic only: no
//                                      ball, catch, score or collision
//   B  (awakened) joker.ducky          DUCKY (once): on their half beyond the arc - the lazy dribble, a rubber duck prop
//                                      thrown at the nearest opponent and thrown back, the duck becomes the ball (a
//                                      presentation transition: the real ball never left his hands), the long shot,
//                                      worth 2 (play.score)
//   T             joker.haha           HAHA: a second pump fake (fake.chain +1), higher jump, longer dunk range; an
//                                      opponent who commits a move inside the centre-circle radius of him gets 25% more
//                                      cooldown on it
// Every outcome is decided here in sim code; every one emits 'joker:*' bus events with exact positions; fx / sfx /
// cine / live only draw them. Determinism: rolls on the run's own streams (ctx.rng) only; sim time.
import { registerStyle, registerZone } from '../../core/style.js';
import { registerAbility } from '../../core/ability.js';
import { VIS } from '../../core/visibility.js';
import { ACT, EV, PROT, PROT_KIND } from '../../play/contracts.js';
import { SHOOT_EV, faceBody } from '../../play/shoot.js';
import { registerAttack, GUARD_CATS } from '../../play/guard.js';
import { registerLiveScript } from '../../live/scripts/index.js';
import { ID, PALETTE, SMOKE, WILD, LAUGH, AWAKEN, MIRROR, DUCKY, HAHA } from './config.js';
import { playOf, slotId, slotBusy, occupy, release, assistedShot, SURE } from './play.js';
import { unit, D2, rimOf } from './court.js';
import { enemyHolder, wildWindow, laughVictims, duckySpot, duckTarget } from './targets.js';
import { ICONS } from './icons.js';
import { AI } from './ai.js';
import LIVE from './live.js';
import { moveBusy } from '../../core/moves.js';

const at = (p) => ({ x: p.pos.x, y: p.pos.y, z: p.z || 0 });
const NEED_PLAY = 'needs the play layer';
const now = (ctx) => ctx.layer.now();
const eidOf = (ctx, move) => `joker.${move}@${ctx.p.anime?.key ?? ctx.p.name}@${Math.round(ctx.layer.now() * 120)}`;
const refreshMods = (pl, p) => { try { pl?.mods?.refresh?.(p); } catch { /* (no mods) */ } };
const isHuman = (L, p) => { const pl = playOf(L); return pl ? !!pl.input?.isHuman?.(p) : !!p.isPlayer; };
function stickOf(L, p) { const g = L.gate, d = g?.stick ? g.stick(p) : g?.rawInput?.(p)?.dir; return d && Math.hypot(d.x, d.y) > 0.1 ? unit(d.x, d.y) : null; }
function on(ctx, type, fn) { const off = ctx.bus.on(type, fn); ctx.onEnd(off); return off; }
const ballAt = (pl) => { const b = pl?.ball?.state?.()?.ball; return b ? { x: b.x, y: b.y, z: b.z || 0 } : null; };
// a shot of any kind has started (the reveal / the clone's end): the jump shot, a layup, a dunk
const shooting = (pl, p) => !!pl && (pl.actions.is(p, ACT.SHOOT) || pl.actions.is(p, ACT.LAYUP) || pl.actions.is(p, ACT.DUNK));

// the attacks this kit makes against other athletes' protections (play.guard)
registerAttack('joker.laughBreaker', { family: 'stun', against: [GUARD_CATS.CONTROL, PROT.CINE] });
registerAttack('joker.wildCard', { family: 'steal', against: [PROT.STEAL_ABILITY, PROT.BALL, PROT.CINE] });
registerAttack('joker.ducky', { family: 'stun', against: [GUARD_CATS.CONTROL, PROT.CINE] });
const guardOpen = (pl, q, id, p) => { const g = pl.guard?.check?.(q, id, { attacker: p }); return !g || g.out === 'open'; };

function stopLeg(ctx, why) { const h = ctx.data.leg; ctx.data.leg = null; if (h && !h.done) h.stop?.(why); }
// one scripted leg with the ball carried (the real body moves there; the rig steps it)
function leg(ctx, to, dur, face, { plant = true } = {}) {
  const p = ctx.p, pl = playOf(ctx.layer), E = ctx.engine;
  const c = E.clampToBounds(to.x, to.y, 1), d = D2(c, p.pos);
  stopLeg(ctx, 'leg');
  if (d < 0.15) return c;
  const r = pl.move.dash(p, { to: c, speed: d / Math.max(0.04, dur), ball: p.ball ? 'carry' : undefined, face, plant, act: slotId(ctx.ab.id) });
  ctx.data.leg = r?.ok ? r.handle : null;
  return c;
}
const DRIB = (phases) => phases.flatMap((ph) => [[PROT.STEAL, PROT_KIND.DRIBBLE, ph], [PROT.STEAL_ABILITY, PROT_KIND.DRIBBLE, ph]]);
// the rim line at p: F toward the rim he attacks, R to its left (the facing when there is no hoop)
function frame(p, E) {
  const h = E.attackHoop(p), c = h ? rimOf(h) : null;
  const F = c ? unit(c.x - p.pos.x, c.y - p.pos.y) : { x: Math.cos(p.facing || 0), y: Math.sin(p.facing || 0) };
  return { F, R: { x: -F.y, y: F.x }, hoop: h };
}
// the side (+1 / -1 along R) the stick asks for; an AI's intent; else his momentum; else his ball hand
function sideOf(ctx, R) {
  const p = ctx.p;
  const s0 = (isHuman(ctx.layer, p) ? stickOf(ctx.layer, p) : null) || ctx.intent?.dir;
  if (s0 && (s0.x || s0.y)) { const s = Math.sign(s0.x * R.x + s0.y * R.y); if (s) return s; }
  const v = p.vel ? p.vel.x * R.x + p.vel.y * R.y : 0;
  if (Math.abs(v) > 1) return Math.sign(v);
  return (p.dr?.hand ?? 1) >= 0 ? 1 : -1;
}
const hand = (p, s) => { if (p.dr) p.dr.hand = s >= 0 ? 1 : -1; };

// ================================================================ C (on ball): SMOKE TRICK
export const SMOKE_STATUS = 'joker.smoke';
registerAbility({
  id: 'joker.smokeTrick', name: 'SMOKE TRICK', kind: 'base', cooldown: SMOKE.cooldown, icon: ICONS.smokeTrick,
  ai: { cat: 'move', risk: 0.2 },
  desc: 'Vanish for 2 seconds - the other team can\'t see you or the ball - and move faster. Shooting brings you back.',
  requires: { ball: 'own' },
  target: { kind: 'none' },
  phases: [['puff', SMOKE.puff], ['fade', 0.04]],
  commitAt: 'puff', resolveAt: { phase: 'fade', at: 0 },
  cancelOn: ['stun', 'ballLost', 'dead'],
  whiff: 'refund',
  copy: { ok: true, why: 'works alone: the borrower vanishes for the other team (observer-only)', followups: 'none' },
  check(ctx) {
    const p = ctx.p, V = ctx.layer.visibility;
    if (!playOf(ctx.layer)) return NEED_PLAY;
    if (!V) return 'no visibility';
    if ((p.anime?.statuses || []).some((s) => s.id === SMOKE_STATUS)) return 'already hidden';
    return null;
  },
  start(ctx) {
    const p = ctx.p;
    ctx.data.eid = eidOf(ctx, 'smokeTrick');
    // the activation is seen by everyone: the smoke contracts round him where he stands (then nothing more for them)
    ctx.emit('joker:smokeTrick', { stage: 'puff', at: at(p), dur: SMOKE.puff, eid: ctx.data.eid });
  },
  resolve(ctx) {
    const p = ctx.p, pl = playOf(ctx.layer);
    if (!p.ball) return { ok: false, reason: 'ball lost' };
    return smokeOn(ctx.layer, pl, p, ctx.data.eid) ? { ok: true, result: { dur: SMOKE.dur } } : { ok: false, reason: 'refused' };
  },
});
// the smoke outlives the run: a hidden status (no overhead icon - nothing may give him away) holds the speed, watches
// for the reveal every substep and takes the visibility entry away when it ends, whatever ends it
function smokeOn(L, pl, p, eid) {
  const V = L.visibility, bus = L.bus;
  const en = V.set(p, VIS.HIDDEN, { observers: 'opponents', selfAlpha: SMOKE.selfAlpha, mateAlpha: SMOKE.mateAlpha, dur: SMOKE.dur, revealOn: ['stun', 'zone'], reveal: SMOKE.reveal, source: SMOKE_STATUS });
  if (!en) return false;
  let why = null, offC = null;
  const s = L.status.apply(p, { id: SMOKE_STATUS, name: null, cat: 'buff', family: SMOKE_STATUS, show: false, dur: SMOKE.dur, source: 'joker.smokeTrick', by: p,
    caps: { 'pp.move.run': { mul: SMOKE.speed }, 'pp.move.ballRun': { mul: SMOKE.speed } },
    step: (st, q, h, layer) => {
      if (why) return;
      // revealed: a shot of any kind, the ball out of his hands (a pass, a loss), or the shared reveals (a stun, a Zone)
      const w = shooting(pl, q) ? 'shot' : !q.ball ? 'ball' : !(layer.visibility.state(q)?.entries || []).some((e) => e.source === SMOKE_STATUS) ? 'revealed' : null;
      if (!w) return;
      why = w;
      if (w !== 'revealed') layer.visibility.reveal(q, 'force', { fade: SMOKE.reveal });
      layer.status.remove(q, SMOKE_STATUS, w);
    },
    end: (st, q, w, layer) => {
      offC?.(); offC = null;
      layer.visibility.clear(q, SMOKE_STATUS);
      refreshMods(pl, q);
      bus.emit('joker:smokeTrick', { who: q, stage: why && why !== 'revealed' ? 'reveal' : 'off', why: why || w, at: at(q), eid });
    } });
  if (!s) { en.end('refused'); return false; }
  // his Style leaving (unequip, a match's end): the smoke goes with it
  offC = bus.on('source:cleanup', (e) => { if (e.who === p) L.status.remove(p, SMOKE_STATUS, 'cleanup'); });
  refreshMods(pl, p);
  bus.emit('joker:smokeTrick', { who: p, stage: 'hide', at: at(p), dur: SMOKE.dur, eid });
  return true;
}

// ================================================================ C (off ball): WILD CARD
registerAbility({
  id: 'joker.wildCard', name: 'WILD CARD', kind: 'base', cooldown: WILD.cooldown, icon: ICONS.wildCard,
  ai: { cat: 'steal', risk: 0.3 },
  desc: 'Within 5 seconds of losing the ball: a coin flip. Heads, the ball teleports back into your hands. Tails, nothing.',
  requires: { ball: 'none' },
  target: { kind: 'none' },
  phases: [['gather', WILD.gather], ['after', 0.1]],
  commitAt: 'gather', resolveAt: { phase: 'after', at: 0 },
  cancelOn: ['stun', 'dead'],
  whiff: 'full',
  copy: { ok: true, why: 'works alone: the borrower\'s own loss window and the one roll', followups: 'none' },
  check(ctx) {
    const pl = playOf(ctx.layer);
    if (!pl) return NEED_PLAY;
    const W = wildWindow(pl, ctx.p, ctx.engine, now(ctx));
    return W.why || null;
  },
  start(ctx) {
    const p = ctx.p, D = ctx.data, pl = playOf(ctx.layer);
    D.eid = eidOf(ctx, 'wildCard');
    D.lost = wildWindow(pl, p, ctx.engine, now(ctx)).t;
    ctx.emit('joker:wildCard', { stage: 'gather', at: at(p), ball: ballAt(pl), holder: pl.holder?.() || null, dur: WILD.gather, eid: D.eid });
  },
  resolve(ctx) {
    const p = ctx.p, D = ctx.data, pl = playOf(ctx.layer), E = ctx.engine;
    const from = ballAt(pl), q = enemyHolder(p, E), H = pl.holder?.() || null;
    // ONE roll on the run's own seeded stream, whatever the ball is doing (never rolled again until it lands)
    const roll = ctx.rng.next(), win = roll < WILD.chance;
    let why = null;
    if (!win) why = 'the roll';
    else if (p.ball) why = 'has it';
    else if (H && E.sameTeam(H, p)) why = 'your team has it';
    else if (q && !guardOpen(pl, q, 'joker.wildCard', p)) why = 'protected';
    if (!why) {
      const r = pl.ball.transfer(q || null, p, 'pull');
      if (r?.ok) {
        ctx.emit('joker:wildCard', { stage: 'teleport', at: at(p), from, victim: q, toast: WILD.toastOk, lostAgo: +(now(ctx) - D.lost).toFixed(2), eid: D.eid });
        return { ok: true, result: { victim: q?.name ?? null, roll: +roll.toFixed(4) } };
      }
      why = r?.reason || 'refused';
    }
    // the energy gathers and collapses: whoever has it keeps it
    ctx.emit('joker:wildCard', { stage: 'fail', at: at(p), ball: from, why, toast: WILD.toastFail, eid: D.eid });
    return { ok: false, reason: why };
  },
});

// ================================================================ V: LAUGH BREAKER
registerAbility({
  id: 'joker.laughBreaker', name: 'LAUGH BREAKER', kind: 'base', cooldown: LAUGH.cooldown, icon: ICONS.laughBreaker,
  ai: { cat: 'move', risk: 0.2, dist: LAUGH.stunR },
  desc: '"Duck and Cover!" Drop low and dart across with the ball - everyone close round you is stunned.',
  requires: { ball: 'own', airborne: false },
  target: { kind: 'none' },
  phases: [['duck', LAUGH.duck], ['dash', LAUGH.dash], ['recover', LAUGH.recover]],
  commitAt: 'duck', resolveAt: { phase: 'recover', at: 0 },
  cancelOn: ['stun', 'ballLost', 'dead'],
  whiff: 'refund',
  copy: { ok: true, why: 'works alone: the duck-and-cover dribble and the stun round the borrower', followups: 'none' },
  check(ctx) {
    const p = ctx.p;
    if (!playOf(ctx.layer)) return NEED_PLAY;
    if (moveBusy(p)) return 'busy';
    return slotBusy(ctx);
  },
  start(ctx) {
    const p = ctx.p, D = ctx.data, E = ctx.engine;
    D.eid = eidOf(ctx, 'laughBreaker'); D.from = at(p);
    const f = frame(p, E); D.F = f.F; D.R = f.R; D.s = sideOf(ctx, f.R);
    D.face = Math.atan2(D.F.y, D.F.x);
    occupy(ctx, [['duck', LAUGH.duck], ['dash', LAUGH.dash]], { protect: DRIB(['duck', 'dash']), move: 'scripted' });
    // the torso drops: he stops dead, the ball to the hand away from the dash (it crosses the body as he goes)
    p.vel.x = 0; p.vel.y = 0;
    hand(p, -D.s);
    faceBody(p, D.face);
    ctx.emit('joker:laughBreaker', { stage: 'duck', at: D.from, side: D.s, dir: D.R, toast: LAUGH.toast, eid: D.eid });
  },
  enter: {
    dash(ctx) {
      const p = ctx.p, D = ctx.data, k = LAUGH.back;
      const dir = unit(D.R.x * D.s * (1 - k) - D.F.x * k, D.R.y * D.s * (1 - k) - D.F.y * k);
      hand(p, D.s);
      D.to = leg(ctx, { x: p.pos.x + dir.x * LAUGH.len, y: p.pos.y + dir.y * LAUGH.len }, LAUGH.dash * 0.9, D.face);
      ctx.emit('joker:laughBreaker', { stage: 'dash', at: at(p), to: D.to, dir, side: D.s, eid: D.eid });
    },
  },
  resolve(ctx) {
    const p = ctx.p, D = ctx.data, E = ctx.engine, pl = playOf(ctx.layer);
    stopLeg(ctx, 'plant');
    release(ctx, 'done');
    if (!p.ball) return { ok: false, reason: 'ball lost' };
    // the sharp change of direction: everyone close round him reacts (guarded)
    const victims = [];
    for (const q of laughVictims(p, E)) {
      if (!guardOpen(pl, q, 'joker.laughBreaker', p)) continue;
      E.stun(q, LAUGH.stun, { by: p, source: ctx.ab.id, name: 'LAUGH BREAKER' });
      victims.push(q);
    }
    ctx.emit('joker:laughBreaker', { stage: 'stun', at: at(p), victims, victimsAt: victims.map(at), side: D.s, eid: D.eid });
    return { ok: true, result: { stunned: victims.map((q) => q.name) } };
  },
  end(ctx) { stopLeg(ctx, 'end'); },
});

// ================================================================ awakened C: TRICK MIRROR
export const MIRROR_STATUS = 'joker.mirror';
registerAbility({
  id: 'joker.trickMirror', name: 'TRICK MIRROR', kind: 'awakened', cooldown: MIRROR.cooldown, icon: ICONS.trickMirror,
  ai: { cat: 'buff', risk: 0.1 },
  desc: 'A clone of you that mirrors every move you make. It vanishes when you shoot - or when someone reaches it.',
  requires: { awakened: true },
  target: { kind: 'none' },
  phases: [['split', 0.22], ['set', 0.04]],
  commitAt: 'split', resolveAt: { phase: 'set', at: 0 },
  cancelOn: ['stun', 'dead'],
  whiff: 'refund',
  copy: { ok: true, why: 'works alone: a cosmetic clone of the borrower', followups: 'none' },
  check(ctx) {
    const pl = playOf(ctx.layer);
    if (!pl) return NEED_PLAY;
    if (!pl.actors) return 'no actors';
    return null;
  },
  start(ctx) {
    const p = ctx.p, D = ctx.data, f = frame(p, ctx.engine);
    D.eid = eidOf(ctx, 'trickMirror'); D.F = f.F; D.R = f.R; D.s = sideOf(ctx, f.R);
    ctx.emit('joker:trickMirror', { stage: 'split', at: at(p), side: D.s, dir: D.R, eid: D.eid });
  },
  resolve(ctx) {
    const p = ctx.p, D = ctx.data, pl = playOf(ctx.layer);
    const r = mirrorOn(ctx.layer, pl, p, { F: D.F, R: D.R, s: D.s, eid: D.eid });
    return r ? { ok: true, result: { at: r } } : { ok: false, reason: 'refused' };
  },
});
// the mirror: across the line through the spot halfway between him and the clone, along his rim line. Whatever he does
// along that line the clone does too; whatever he does across it the clone does the other way (the facing reflected).
export function mirrorPoint(M, F, R, x, y) {
  const vx = x - M.x, vy = y - M.y, a = vx * F.x + vy * F.y, b = vx * R.x + vy * R.y;
  return { x: M.x + F.x * a - R.x * b, y: M.y + F.y * a - R.y * b };
}
export function mirrorFacing(F, R, ang) {
  const dx = Math.cos(ang), dy = Math.sin(ang), a = dx * F.x + dy * F.y, b = dx * R.x + dy * R.y;
  return Math.atan2(F.y * a - R.y * b, F.x * a - R.x * b);
}
function mirrorOn(L, pl, p, { F, R, s, eid }) {
  const E = L.engine, bus = L.bus;
  pl.actors.clearBy({ owner: p, source: MIRROR_STATUS }, 'replaced');
  L.status.remove(p, MIRROR_STATUS, 'replaced');
  const M = { x: p.pos.x + R.x * s * MIRROR.gap / 2, y: p.pos.y + R.y * s * MIRROR.gap / 2 };
  const place = () => { const m = mirrorPoint(M, F, R, p.pos.x, p.pos.y), c = E.clampToBounds(m.x, m.y, 1); return { x: c.x, y: c.y, facing: mirrorFacing(F, R, p.facing || 0) }; };
  const first = place();
  let why = null, offC = null;
  const end = (w) => { if (!why) { why = w; L.status.remove(p, MIRROR_STATUS, w); } };
  // two records of the same clone: as solid as the real one for the other team, a tinted copy for him and his team
  const spawn = (observers, look) => pl.actors.spawn({ owner: p, kind: 'cosmetic', source: MIRROR_STATUS, by: p, at: { x: first.x, y: first.y }, facing: first.facing,
    follow: () => place(), dur: MIRROR.dur, look, observers, onEnd: (A, w) => { if (w !== 'replaced') end(w === 'time' ? 'time' : 'gone'); } });
  const A1 = spawn('opponents', { alpha: MIRROR.alpha, mirror: true, pose: 'live', layer: 'air' });
  const A2 = spawn('team', { alpha: MIRROR.mateAlpha, mirror: true, pose: 'live', tint: PALETTE.green, tintA: 0.45, layer: 'air' });
  if (!A1) { A2?.end('refused'); return null; }
  const S = L.status.apply(p, { id: MIRROR_STATUS, name: null, cat: 'buff', family: MIRROR_STATUS, show: false, dur: MIRROR.dur, source: 'joker.trickMirror', by: p,
    step: (st, q) => {
      if (why) return;
      // he shoots: the clone dissipates
      if (shooting(pl, q)) { end('shot'); return; }
      // an opponent reaches the clone: "Thats not me, silly!"
      const c = A1.state === 'live' ? A1.pos : null;
      if (!c) return;
      for (const o of E.opponentsOf(q)) {
        if (!E.inPlay(o) || o.down || D2(o.pos, c) > MIRROR.touchR || D2(o.pos, q.pos) <= MIRROR.touchR) continue;
        bus.emit('joker:trickMirror', { who: q, stage: 'pop', at: { x: c.x, y: c.y, z: 0 }, by: o, toast: MIRROR.toastPop, eid });
        end('popped');
        return;
      }
    },
    end: (st, q, w) => {
      if (!why) why = w;
      offC?.(); offC = null;
      const c = A1.state === 'live' ? { x: A1.pos.x, y: A1.pos.y, z: 0 } : null;
      pl.actors.clearBy({ owner: q, source: MIRROR_STATUS }, why);
      bus.emit('joker:trickMirror', { who: q, stage: 'off', why, at: c || at(q), eid });
    } });
  if (!S) { A1.end('refused'); A2?.end('refused'); return null; }
  offC = bus.on('source:cleanup', (e) => { if (e.who === p) end('cleanup'); });
  bus.emit('joker:trickMirror', { who: p, stage: 'on', at: at(p), clone: { x: first.x, y: first.y, z: 0 }, toast: MIRROR.toastOn, dur: MIRROR.dur, eid });
  return { x: +first.x.toFixed(2), y: +first.y.toFixed(2) };
}

// ================================================================ awakened B: DUCKY
registerAbility({
  id: 'joker.ducky', name: 'DUCKY', kind: 'awakened', cooldown: 0, uses: DUCKY.uses, icon: ICONS.ducky,
  ai: { cat: 'shot', risk: 0.1 },
  desc: 'Once per Awakening, on their half beyond the arc: a rubber duck thrown at the nearest opponent and thrown back - and it goes in. Worth 2.',
  requires: { ball: 'own', awakened: true, airborne: false },
  target: { kind: 'none' },
  phases: [['lazy', DUCKY.lazy], ['show', DUCKY.show], ['throw', DUCKY.fly], ['hold', DUCKY.hold], ['back', DUCKY.fly], ['morph', DUCKY.morph], ['shot', 2.6]],
  commitAt: 'lazy', resolveAt: { phase: 'shot', at: 0 },
  cancelOn: ['dead'],
  whiff: 'refund',
  interruptible: false,
  copy: { ok: false, why: 'a once-per-Awakening sequence tied to Joker\'s Awakening' },
  check(ctx) {
    const p = ctx.p;
    if (!playOf(ctx.layer)) return NEED_PLAY;
    if (moveBusy(p)) return 'busy';
    const S = duckySpot(p, ctx.engine);
    if (S.why) return S.why;
    return slotBusy(ctx);
  },
  start(ctx) {
    const p = ctx.p, D = ctx.data, pl = playOf(ctx.layer), E = ctx.engine;
    const f = frame(p, E), q = duckTarget(p, E);
    D.eid = eidOf(ctx, 'ducky'); D.from = at(p); D.q = q; D.hoop = f.hoop; D.F = f.F; D.face = Math.atan2(f.F.y, f.F.x);
    const pre = DUCKY.lazy + DUCKY.show + DUCKY.fly * 2 + DUCKY.hold + DUCKY.morph;
    occupy(ctx, [['lazy', DUCKY.lazy], ['show', DUCKY.show], ['throw', DUCKY.fly], ['hold', DUCKY.hold], ['back', DUCKY.fly], ['morph', DUCKY.morph]], { protect: DRIB(['lazy', 'show', 'throw', 'hold', 'back', 'morph']), move: 'scripted' });
    // the game is his and the target's: the ball and that opponent reserved (the target stands and plays along),
    // a cinematic protection on him; a target that is protected is not held - the duck just comes back off the floor
    D.held = !!q && guardOpen(pl, q, 'joker.ducky', p);
    const r = pl.reserve.take({ by: p, who: D.held ? [p, q] : [p], ball: true, kind: 'joker.ducky', prio: 3, allow: [], cancelOn: ['leave', 'dead'], stunOk: D.held ? [p, q] : [p], dur: pre + 0.3 });
    if (r?.ok) {
      D.Rv = r.R;
      ctx.onEnd(() => { if (D.Rv?.state === 'live') D.Rv.cancel('ended'); });
      if (D.held) D.Rv.steer?.(q, (qq, base) => ({ ...base, dir: { x: 0, y: 0 }, moves: [], sprint: false, arrows: null }));
    }
    pl.protect.open(p, PROT.CINE, { dur: pre, source: 'joker.ducky' });
    faceBody(p, D.face);
    // the lazy dribble: a slow drift forward
    leg(ctx, { x: p.pos.x + f.F.x * DUCKY.creep, y: p.pos.y + f.F.y * DUCKY.creep }, DUCKY.lazy * 0.95, D.face, { plant: false });
    ctx.emit('joker:ducky', { stage: 'lazy', at: D.from, victim: q, reserved: !!D.Rv, eid: D.eid });
  },
  enter: {
    show(ctx) { stopLeg(ctx, 'show'); ctx.emit('joker:ducky', { stage: 'show', at: at(ctx.p), toast: DUCKY.line, eid: ctx.data.eid }); },
    throw(ctx) {
      const p = ctx.p, D = ctx.data, q = D.q;
      // the duck flies at the target (or onto the floor 10 ft ahead when nobody is near)
      D.to = q ? at(q) : { x: p.pos.x + D.F.x * 10, y: p.pos.y + D.F.y * 10, z: 0 };
      if (q) faceBody(p, Math.atan2(q.pos.y - p.pos.y, q.pos.x - p.pos.x));
      ctx.emit('joker:ducky', { stage: 'throw', at: at(p), to: D.to, victim: q, dur: DUCKY.fly, eid: D.eid });
    },
    hold(ctx) {
      const D = ctx.data, q = D.q;
      ctx.emit('joker:ducky', { stage: D.held ? 'catch' : 'bounce', at: D.held ? at(q) : D.to, victim: D.held ? q : null, dur: DUCKY.hold, eid: D.eid });
    },
    back(ctx) {
      const p = ctx.p, D = ctx.data, q = D.q;
      ctx.emit('joker:ducky', { stage: 'back', at: D.held ? at(q) : D.to, to: at(p), victim: D.held ? q : null, toast: DUCKY.lineBack, dur: DUCKY.fly, eid: D.eid });
    },
    morph(ctx) {
      const p = ctx.p, D = ctx.data;
      faceBody(p, D.face);
      ctx.emit('joker:ducky', { stage: 'morph', at: at(p), dur: DUCKY.morph, eid: D.eid });
    },
  },
  step(ctx) {
    const p = ctx.p, D = ctx.data, pl = playOf(ctx.layer);
    if (ctx.phase === 'shot' && D.shot && ctx.phaseT > 0.1 && !pl?.actions.is(p, ACT.SHOOT)) ctx.next();
  },
  resolve(ctx) {
    const p = ctx.p, D = ctx.data, pl = playOf(ctx.layer);
    stopLeg(ctx, 'shot'); release(ctx, 'shot');
    if (D.Rv?.state === 'live') D.Rv.end('shot');
    if (!p.ball) return { ok: false, reason: 'ball lost' };
    // the target is still playing along (he just threw the duck back): he stands until the ball is away - his own
    // short hold (no ball), so he can't block the shot he fed; anyone else may still contest it
    if (D.held && D.q && !D.q.down) {
      const h2 = pl.reserve.take({ by: D.q, who: [D.q], ball: false, kind: 'joker.duckyStand', prio: 2, allow: [], cancelOn: ['leave', 'dead', 'score', 'stun'], dur: DUCKY.stand });
      if (h2?.ok) { D.Rs = h2.R; D.Rs.steer?.(D.q, (qq, base) => ({ ...base, dir: { x: 0, y: 0 }, moves: [], sprint: false, arrows: null })); ctx.onEnd(() => { if (D.Rs?.state === 'live' && !D.released) D.Rs.end('ended'); }); }
    }
    // the long shot: its own scoring transaction (2, whatever the distance), bound to the released ball, once
    D.T = pl.score.open({ by: p, pts: DUCKY.pts, source: ctx.ab.id, kind: 'joker.ducky', dur: 8 });
    const T = D.T, eid = D.eid;
    on(ctx, SHOOT_EV.RELEASE, (e) => {
      if (e.who !== p || D.released) return;
      D.released = true;
      ctx.layer.status.remove(p, SURE, 'released');
      if (D.Rs?.state === 'live') { const R2 = D.Rs; ctx.engine.after(DUCKY.standAfter, () => { if (R2.state === 'live') R2.end('released'); }); }
      if (e.rec) T.bindShot(e.rec, { pts: DUCKY.pts, onMiss: 'none' });
      ctx.emit('joker:ducky', { stage: 'release', at: at(p), hoop: D.hoop, eid });
    });
    let offA = null, offC = null;
    const offAll = () => { offA?.(); offC?.(); };
    offA = ctx.bus.on('score:award', (e) => { if (e.T === T) { offAll(); ctx.layer.bus.emit('joker:ducky', { who: p, stage: 'score', at: at(p), points: e.pts, eid }); } });
    offC = ctx.bus.on('score:cancel', (e) => { if (e.T === T) offAll(); });
    ctx.engine.after(9, offAll);
    const r = assistedShot(ctx, p, { hoop: D.hoop, assist: 1, dur: 2.2, source: ctx.ab.id });
    if (!r?.ok && !r?.buffered) { T.cancel('no shot'); return { ok: false, reason: r?.reason || 'no shot' }; }
    D.shot = true;
    ctx.onEnd(() => { if (T.state === 'open' && !D.released) T.cancel('no release'); });
    ctx.emit('joker:ducky', { stage: 'shot', at: at(p), eid });
    const c = rimOf(D.hoop);
    return { ok: true, result: { D: +D2(c, p.pos).toFixed(2), target: D.q?.name ?? null, held: D.held } };
  },
  end(ctx) { stopLeg(ctx, 'end'); },
});

// ================================================================ T: Zone HAHA
export const HAHA_STATUS = 'joker.haha.body';
registerZone({
  id: 'joker.haha', name: 'HAHA', style: ID, dur: HAHA.dur,
  blurb: 'A second pump fake, a higher jump and a longer dunk range; opponents who use a move close to you wait 25% longer for it.',
  components: [
    { id: 'fakes', kind: 'general', tag: 'shooting', text: 'Pump fake twice in a row' },
    { id: 'jump', kind: 'general', tag: 'athletic', text: 'Higher jump' },
    { id: 'dunk', kind: 'general', tag: 'finishing', text: 'Longer dunk range' },
    { id: 'tax', kind: 'general', tag: 'defense', text: 'Opponents in the centre-circle radius of you: +25% cooldown on the moves they use' },
  ],
  start(ctx) {
    const p = ctx.p, pl = playOf(ctx.layer), L = ctx.layer, D = ctx.data, E = ctx.engine;
    ctx.apply(p, { id: HAHA_STATUS, name: 'HAHA', cat: 'buff', family: 'joker.haha', source: 'joker.haha', by: p, dur: ctx.left,
      caps: { 'pp.fake.chain': { add: HAHA.fakes }, 'pp.jump.height': { mul: HAHA.jump }, 'pp.dunk.maxD': { mul: HAHA.dunk } } });
    refreshMods(pl, p);
    // the cooldown tax: an opponent who commits a move inside the radius - that move's cooldown is 25% longer (the
    // commit just set it; a move with no cooldown or a charge left is not touched)
    D.off = L.bus.on('ability:commit', (e) => {
      const q = e.who, ab = e.ab;
      if (!q || !ab || q === p || !E.inPlay(p) || E.sameTeam(q, p) || D2(q.pos, p.pos) > HAHA.r) return;
      const st = L.abilities.stateOf(q, ab);
      if (!(st.cd > 0) || Math.abs(st.cd - st.cdMax) > 1e-6) return;
      st.cdMax *= HAHA.cdMul; st.cd = st.cdMax;
      L.bus.emit('joker:haha', { who: p, stage: 'tax', at: at(q), victim: q, ab: ab.id, cd: +st.cd.toFixed(2) });
    });
    ctx.emit('joker:haha', { stage: 'on', at: at(p), r: HAHA.r });
  },
  end(ctx) {
    const p = ctx.p, pl = playOf(ctx.layer), D = ctx.data;
    D.off?.(); D.off = null;
    ctx.layer.status.remove(p, HAHA_STATUS, 'zone end');
    refreshMods(pl, p);
    ctx.emit('joker:haha', { stage: 'off', at: at(p) });
  },
});

// ================================================================ the Style
registerStyle({
  id: ID, name: 'JOKER', title: 'One Hell of a Time', rarity: 'limited', limited: true,
  desc: 'Trickster (Basketball: Zero, Joker). Misdirection: vanish in smoke, flip a coin for a lost ball, duck and cover, a mirror clone and a rubber duck.',
  blurb: 'Smoke Trick invisibility, the Wild Card coin flip, the Laugh Breaker stun, a Trick Mirror clone and DUCKY.',
  palette: PALETTE,
  passive: null,
  slots: { a1: { onBall: 'joker.smokeTrick', offBall: 'joker.wildCard' }, a2: 'joker.laughBreaker' },
  moves: [['C', 'SMOKE TRICK (with the ball)'], ['C', 'WILD CARD (without: 5 s after losing it)'], ['V', 'LAUGH BREAKER (with the ball)'], ['G', AWAKEN.name],
    ['C', 'TRICK MIRROR (awakened)'], ['B', 'DUCKY (awakened, their half)'], ['T', 'HAHA']],
  zoneInfo: [{ id: 'joker.haha', name: 'HAHA', blurb: 'Two pump fakes, higher jump, longer dunks; longer cooldowns for opponents near you.' }],
  zones: ['joker.haha'],
  awakening: {
    id: 'joker.awaken', name: AWAKEN.name, requires: AWAKEN.requiresBall ? { ball: 'own' } : null, dur: AWAKEN.dur, hold: AWAKEN.hold,
    slots: { a1: 'joker.trickMirror', a2: 'joker.laughBreaker', a3: 'joker.ducky' }, cine: AWAKEN.cine,
    start(ctx) { ctx.emit('joker:awaken', { stage: 'start', at: at(ctx.p), line: AWAKEN.line }); },
    end(ctx, why) { ctx.emit('joker:awaken', { stage: 'end', at: at(ctx.p), why }); },
  },
  ai: AI,
});
registerLiveScript(LIVE, [AWAKEN.cine]);

// ---------------------------------------------------------------- presentation (the page only)
export async function install(anime) {
  const [{ installFx }, { installSfx }, { installCine }] = await Promise.all([import('./fx.js'), import('./sfx.js'), import('./cine.js')]);
  installSfx(anime);
  installCine(anime);
  return installFx(anime);
}
export { AI };
void EV;
