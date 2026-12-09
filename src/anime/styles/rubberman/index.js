// RUBBERMAN (request 12 §13; docs/anime/rubberman.md). Gameplay only: registers the Style, its abilities and its Zone on
// import, headless-safe (no DOM, no canvas). install(anime) loads the presentation (fx.js, sfx.js, cine.js); the live
// cinematic (live.js) is registered here at load.
//
//   C             rubberman.gearSwitch   GEAR SWITCH (15 s): defense <-> offense. The gear is sim state on the athlete
//                                        (p.anime.rubberman.gear, made on first read); V and B read it at every press.
//                                        Each gear move keeps its own cooldown: a switch resets nothing
//   V (defense)   rubberman.gumBlock     GUM BLOCK: the arm stretches (a rubber tether from his hand) to an enemy's shot
//                                        or its loose rebound, up to 36 ft; at contact the ball comes back with the hand
//                                        (a real free ball thrown at him, his catch volume takes it). No protection:
//                                        anybody in its way can take it, and it can be stolen in his hands
//   B (defense)   rubberman.gumSlap      GUM SLAP: a curved swipe of the stretched arm (no target needed: it may whiff);
//                                        a holder in reach has the ball knocked loose (never handed to Rubberman);
//                                        dribble frames dodge it, i-frames refuse it
//   V (offense)   rubberman.observe      OBSERVE: 4 s of auto dribble - every steal into him meets dribble frames (the
//                                        stealer is ankle-broken) and he slips round it
//   B (offense)   rubberman.undeterminedShot  UNDETERMINED SHOT: on his attacking half - the ball tossed up (the real
//                                        ball, reserved to him), the stretched fist meets it in the air and the shot
//                                        leaves from there: a fast, flat, real shot with no block protection
//   G             LIBERATION             the Awakening (needs the ball, ~60 s; live cinematic 'rubberman.liberation')
//   C (awakened)  rubberman.liberationDribble  LIBERATION DRIBBLE (120 s): four timing rings (play.challenge: press C
//                                        when green); each hit is a real evasive dribble, a miss ends it; four hits and
//                                        the whole opposing team goes down
//   V (awakened)  rubberman.drums        DRUMS OF BASKETBALL (once, from his half): the arm takes the ball off an enemy
//                                        holder (or a loose ball), throws it at the glass, he bounds after the rebound,
//                                        catches it in the air and slams it for 3 (a score transaction, once)
//   T             rubberman.rubber       RUBBER (the Zone): no ankle breaks; an ankle break of his stuns one more enemy
// Every outcome emits 'rubberman:*' bus events with exact positions; fx / sfx / cine draw from them and decide nothing.
import { registerStyle, registerZone } from '../../core/style.js';
import { registerAbility } from '../../core/ability.js';
import { ACT, EV, PROT, PROT_KIND, STEAL_OUT, CAUSE } from '../../play/contracts.js';
import { rimOf, faceBody, solveFlight } from '../../play/shoot.js';
import { FINISH_EV, ORDINARY_FINISH, protectFinish } from '../../play/finish.js';
import { G } from '../../../mathx.js';
import { registerLiveScript } from '../../live/scripts/index.js';
import { ID, IDS, PALETTE, TOAST, GEAR, BLOCK, SLAP, OBSERVE, USHOT, AWAKEN, LIB, DRUMS, ZONE, STATUS } from './config.js';
import { playOf, slotId, slotBusy, occupy, release } from './play.js';
import { unit, D2, at, aimOf, seen, angleBetween } from './court.js';
import { ICONS } from './icons.js';
import { AI } from './ai.js';
import LIVE from './live.js';
import { moveBusy } from '../../core/moves.js';

registerLiveScript(LIVE, [IDS.cine]);

const tick = (L) => Math.round(L.now() * 60);
const validOpp = (L, p, q) => !!q && q !== p && q.anime?.layer === L && L.engine.inPlay(q) && !L.engine.sameTeam(p, q);
const busyMove = (p) => moveBusy(p);   // (request 14 F-G: core/moves.js)
const stopDash = (D, k = 'dash', why = 'stop') => { const h = D[k]; if (h && !h.done) h.stop?.(why); D[k] = null; };
const on = (ctx, ev, fn) => { const off = ctx.bus.on(ev, fn); ctx.onEnd(off); return off; };
const clamp = (x, a, b) => (x < a ? a : x > b ? b : x);
const rimPt = (E, p) => rimOf(E.attackHoop(p));
const rimDist = (E, p) => { const h = E.attackHoop(p); return h ? D2(p.pos, rimOf(h)) : Infinity; };
const ARM = { w: 0.42 };                // the rubber arm's width for fx/v4 (ft): ours draws over it (fx.js)

// ---------------------------------------------------------------- the gear (sim state, per athlete, made on first read)
// p.anime.rubberman = { gear: 'defense' | 'offense', t (when it last changed) }. Kept across the Awakening (the gear
// slots come back as they were); a fresh equip of the Style starts in GEAR.start.
export function rubRec(p) {
  const A = p?.anime;
  if (!A) return { gear: GEAR.start, t: 0 };
  if (!A.rubberman) A.rubberman = { gear: GEAR.start, t: 0 };
  return A.rubberman;
}
export const gearOf = (p) => p?.anime?.rubberman?.gear || GEAR.start;
// the gear slots (a function entry: resolved at every read, so HUD, AI and the press see the gear at once)
const gearV = (p) => (gearOf(p) === 'offense' ? IDS.observe : IDS.gumBlock);
const gearB = (p) => (gearOf(p) === 'offense' ? IDS.undeterminedShot : IDS.gumSlap);
gearV.ids = [IDS.gumBlock, IDS.observe]; gearB.ids = [IDS.gumSlap, IDS.undeterminedShot];

// ---------------------------------------------------------------- lookups (ai.js reads them too)
// the court's middle (x): between the two hoops; null with one hoop (a lobby court)
function midX(E) { const hs = E.world?.hoops || []; return hs.length >= 2 ? (hs[0].x + hs[1].x) / 2 : null; }
// is a point on p's attacking half? (only with a match: practice has no halves)
function onAttackHalf(E, p, x) {
  if (!E.match) return false;
  const m = midX(E), h = E.attackHoop(p);
  return m != null && !!h && (x < m) === (h.x < m);
}
// Gum Block's ball: the nearest free game ball an enemy shot (in flight or its loose rebound) -> { ball, kind, by } or
// { why: the official toast }
export function blockTarget(L, p) {
  const E = L.engine;
  const free = E.gameBalls().filter((b) => !b.heldBy);
  if (!free.length) return { why: TOAST.onPlayer };
  let b = null, bd = Infinity;
  for (const x of free) { const d = Math.hypot(x.x - p.pos.x, x.y - p.pos.y); if (d < bd) { bd = d; b = x; } }
  const by = b.shot ? (b.shot.by || b.by || null) : null;
  if (!by || !validOpp(L, p, by)) return { why: TOAST.enemyShot };
  if (onAttackHalf(E, p, b.x)) return { why: TOAST.wrongSide };
  if (bd > BLOCK.range) return { why: TOAST.tooFar };
  return { ball: b, kind: b.shot && !b.shot.judged ? 'shot' : 'rebound', by, d: bd };
}
// Gum Slap's holder: an enemy with the ball within reach inside the swipe's cone round dir (else null: a whiff)
export function slapTarget(L, p, dir, range = SLAP.range) {
  const q = L.engine.holderOf(p);
  if (!validOpp(L, p, q) || !seen(L, p, q)) return null;
  const v = { x: q.pos.x - p.pos.x, y: q.pos.y - p.pos.y }, d = Math.hypot(v.x, v.y);
  if (d > range || (d > 1 && angleBetween(dir, v) > SLAP.cone)) return null;
  return q;
}
// Drums' ball: an enemy holder within the arm's reach, else a free ball in reach -> { q, ball } | null
export function drumsTarget(L, p) {
  const E = L.engine, q = E.holderOf(p);
  if (validOpp(L, p, q) && seen(L, p, q) && D2(p.pos, q.pos) <= DRUMS.grab) return { q, ball: q.ball };
  for (const b of E.gameBalls()) if (!b.heldBy && Math.hypot(b.x - p.pos.x, b.y - p.pos.y) <= DRUMS.grab) return { q: null, ball: b };
  return null;
}
export const inHalfRange = (E, p, maxD) => !!E.attackHoop(p) && E.half(p) === 'attack' && rimDist(E, p) <= maxD;

// a rubber arm (play.tether kind 'rubber': his own skin tone; fx.js draws the arm itself from the shoulder)
function arm(ctx, to, { toAt = 'body', extend, retract = 140, maxLen, dur }) {
  const pl = playOf(ctx.layer);
  return pl?.tether?.open?.({ from: ctx.p, fromAt: 'hand', to, toAt, kind: 'rubber', maxLen, extend, retract, dur, by: ctx.p, source: ctx.ab.id, look: { w: ARM.w } }) || null;
}

// ================================================================ C: GEAR SWITCH
registerAbility({
  id: IDS.gearSwitch, name: 'GEAR SWITCH', kind: 'base', cooldown: GEAR.cooldown, icon: ICONS.gearSwitch,
  ai: { cat: 'buff', risk: 0.02 },
  desc: 'Switch between the defensive gear (Gum Block, Gum Slap) and the offensive gear (Observe, Undetermined Shot). Each gear move keeps its own cooldown.',
  requires: {},
  target: { kind: 'none' },
  phases: [['shift', GEAR.shift]],
  commitAt: 'shift', resolveAt: { phase: 'shift', at: 0.5 },
  cancelOn: ['dead'],
  overlap: true,
  whiff: 'full',
  copy: { ok: true, why: 'a gear toggle: it works alone (the copier gets the gear state, not the gear moves)', followups: 'none' },
  start(ctx) {
    const p = ctx.p, from = gearOf(p), to = from === 'offense' ? 'defense' : 'offense';
    ctx.data.to = to;
    ctx.emit('rubberman:gear', { stage: 'shift', at: at(p), from, to, dur: GEAR.shift });
  },
  resolve(ctx) {
    const p = ctx.p, R = rubRec(p), to = ctx.data.to;
    R.gear = to; R.t = ctx.layer.now();
    ctx.emit('rubberman:gear', { stage: 'set', at: at(p), gear: to, toast: to === 'offense' ? TOAST.offense : TOAST.defense });
    return { ok: true, result: { gear: to } };
  },
});

// ================================================================ V (defense): GUM BLOCK
function blockContact(ctx) {
  const L = ctx.layer, E = ctx.engine, p = ctx.p, D = ctx.data, pl = playOf(L), b = D.t?.ball;
  if (D.contact || D.miss) return;
  if (!b || b.heldBy || !E.gameBalls().includes(b) || !E.isLive()) { D.miss = b?.heldBy ? 'taken' : 'gone'; ctx.emit('rubberman:gumBlock', { stage: 'miss', at: at(p), why: D.miss }); return; }
  // the ball comes back with the hand: thrown at his chest, the catch volume takes it on the way (a real free ball)
  const f = p.bodyFacing ?? p.facing ?? 0, H = { x: p.pos.x + Math.cos(f) * 0.8, y: p.pos.y + Math.sin(f) * 0.8, z: (p.z || 0) + BLOCK.handZ };
  const d = Math.hypot(H.x - b.x, H.y - b.y, H.z - b.z), t = clamp(d / BLOCK.pullSpeed, BLOCK.pullMin, BLOCK.pullMax - 0.12);
  const vel = { vx: (H.x - b.x) / t, vy: (H.y - b.y) / t, vz: (H.z - b.z) / t + 0.5 * G * t };
  const was = D.t.kind, from = { x: b.x, y: b.y, z: b.z };
  let r = { ok: true };
  if (pl) r = pl.ball.loose(b, { by: p, vel, why: IDS.gumBlock });
  else { b.vx = vel.vx; b.vy = vel.vy; b.vz = vel.vz; }
  if (!r?.ok) { D.miss = r?.reason || 'refused'; ctx.emit('rubberman:gumBlock', { stage: 'miss', at: at(p), why: D.miss }); return; }
  D.contact = { at: from, t: L.now(), kind: was, back: t };
  if (pl) {
    D.V = pl.aerial.catchVolume(p, { zMin: -0.5, zMax: 9, r: BLOCK.catchR, window: BLOCK.pullMax + 0.1, source: IDS.gumBlock, allowFlight: true,
      onCatch: (e) => { if (!D.caught) { D.caught = true; ctx.emit('rubberman:gumBlock', { stage: 'catch', at: at(p), ball: e.at }); } } });
    ctx.onEnd(() => D.V?.off());
  }
  ctx.emit('rubberman:gumBlock', { stage: 'contact', at: at(p), ball: from, kind: was, back: t });
  ctx.next();
}
registerAbility({
  id: IDS.gumBlock, name: 'GUM BLOCK', kind: 'base', cooldown: BLOCK.cooldown, icon: ICONS.gumBlock,
  ai: { cat: 'block', risk: 0.25, dist: BLOCK.range },
  desc: 'Defensive gear: stretch your arm out to an enemy shot (or its loose rebound) up to 36 ft away and bring the ball back. Anyone in the way can take it, and it can be stolen in your hands.',
  requires: { ball: 'none' },
  target: { kind: 'none' },
  phases: [['wind', BLOCK.wind], ['reach', BLOCK.reachMax], ['pull', BLOCK.pullMax], ['recover', BLOCK.recover]],
  commitAt: 'wind', resolveAt: { phase: 'recover', at: 0 },
  cancelOn: ['stun', 'dead'],
  whiff: 'full',
  acquire: { window: 0.15, reasons: [TOAST.enemyShot] },
  copy: { ok: true, why: 'works alone: a rubber arm, a loose ball thrown back, a catch volume', followups: 'none' },
  check(ctx) { const t = blockTarget(ctx.layer, ctx.p); if (t.why) return t.why; return slotBusy(ctx); },
  start(ctx) {
    const L = ctx.layer, p = ctx.p, D = ctx.data;
    D.t = blockTarget(L, p);
    occupy(ctx, [['wind', BLOCK.wind], ['reach', BLOCK.reachMax], ['pull', BLOCK.pullMax]], { protect: BLOCK.protect, move: 'locked' });
    const b = D.t.ball;
    faceBody(p, Math.atan2(b.y - p.pos.y, b.x - p.pos.x));
    ctx.emit('rubberman:gumBlock', { stage: 'wind', at: at(p), ball: { x: b.x, y: b.y, z: b.z }, kind: D.t.kind, from: D.t.by });
  },
  enter: {
    reach(ctx) {
      const D = ctx.data, b = D.t?.ball;
      if (!b) return;
      D.T = arm(ctx, b, { extend: BLOCK.extend, maxLen: BLOCK.range + 10, dur: BLOCK.reachMax + BLOCK.pullMax + 0.3 });
      ctx.emit('rubberman:gumBlock', { stage: 'reach', at: at(ctx.p), ball: { x: b.x, y: b.y, z: b.z } });
    },
    pull(ctx) {
      const D = ctx.data;
      if (!D.contact) { D.miss = D.miss || 'short'; D.T?.retract?.('whiff'); ctx.emit('rubberman:gumBlock', { stage: 'miss', at: at(ctx.p), why: D.miss }); }
    },
    recover(ctx) { ctx.data.T?.end?.('recover'); },
  },
  step(ctx) {
    const D = ctx.data, p = ctx.p;
    if (ctx.phase === 'reach' && !D.contact && !D.miss) {
      const b = D.t?.ball;
      // (no play layer: no tether either - the hand reaches the ball at the arm's speed)
      const reached = D.T ? D.T.state === 'attached' : !!b && ctx.phaseT * BLOCK.extend >= Math.hypot(b.x - p.pos.x, b.y - p.pos.y);
      if (b?.heldBy) { D.miss = 'taken'; ctx.next(); return; }
      if (reached) blockContact(ctx);
      return;
    }
    if (ctx.phase === 'pull') {
      if (p.ball && !D.caught) { D.caught = true; ctx.emit('rubberman:gumBlock', { stage: 'catch', at: at(p) }); }
      if (D.caught) { D.T?.end?.('caught'); ctx.next(); return; }
      if (!D.contact) { ctx.next(); return; }
      const b = D.t?.ball;
      if (b?.heldBy && b.heldBy !== p) { D.miss = 'taken'; D.T?.end?.('taken'); ctx.emit('rubberman:gumBlock', { stage: 'lost', at: at(p), by: b.heldBy }); ctx.next(); }
    }
  },
  resolve(ctx) {
    const D = ctx.data;
    ctx.emit('rubberman:gumBlock', { stage: 'end', at: at(ctx.p), caught: !!D.caught, why: D.miss || null });
    return D.caught ? { ok: true, result: { kind: D.contact?.kind } } : { ok: false, reason: D.miss || 'not caught' };
  },
  end(ctx) { const D = ctx.data; D.V?.off?.(); D.T?.end?.('end'); },
});

// ================================================================ B (defense): GUM SLAP
registerAbility({
  id: IDS.gumSlap, name: 'GUM SLAP', kind: 'base', cooldown: SLAP.cooldown, icon: ICONS.gumSlap,
  ai: { cat: 'steal', risk: 0.3, dist: SLAP.range },
  desc: 'Defensive gear: a long curved slap of the stretched arm. A ball holder in reach has the ball knocked loose (it is not yours yet). A dribble dodges it.',
  requires: { ball: 'none' },
  target: { kind: 'none' },
  phases: [['twist', SLAP.twist], ['swipe', SLAP.swipe], ['snap', SLAP.snap]],
  commitAt: 'twist', resolveAt: { phase: 'snap', at: 0 },
  cancelOn: ['stun', 'dead'],
  whiff: 'full',
  copy: { ok: true, why: 'works alone: a rubber arm and a knock-loose through the protection rules', followups: 'none' },
  check(ctx) { if (busyMove(ctx.p)) return 'busy'; return slotBusy(ctx); },
  start(ctx) {
    const L = ctx.layer, p = ctx.p, D = ctx.data;
    D.dir = aimOf(L, p, ctx.intent);
    D.q = slapTarget(L, p, D.dir);
    if (D.q) D.dir = unit(D.q.pos.x - p.pos.x, D.q.pos.y - p.pos.y);
    // the swipe curls in from the side of his free hand (the curve the fx draws: request "a curved path")
    D.side = (p.d?.hand ?? 1) >= 0 ? -1 : 1;
    occupy(ctx, [['twist', SLAP.twist], ['swipe', SLAP.swipe], ['snap', SLAP.snap]], { move: 'locked' });
    faceBody(p, Math.atan2(D.dir.y, D.dir.x));
    ctx.emit('rubberman:gumSlap', { stage: 'twist', at: at(p), dir: D.dir, victim: D.q || null, side: D.side });
  },
  enter: {
    swipe(ctx) {
      const p = ctx.p, D = ctx.data, E = ctx.engine;
      const end = D.q ? D.q : (() => { const e = E.clampToBounds(p.pos.x + D.dir.x * SLAP.range, p.pos.y + D.dir.y * SLAP.range, 0.5); return { x: e.x, y: e.y, z: 3.6 }; })();
      D.T = arm(ctx, end, { toAt: 'ball', extend: SLAP.extend, retract: 150, maxLen: SLAP.range + 6, dur: SLAP.swipe + SLAP.snap + 0.2 });
      ctx.emit('rubberman:gumSlap', { stage: 'swipe', at: at(p), dir: D.dir, to: D.q ? at(D.q) : { x: end.x, y: end.y }, victim: D.q || null, side: D.side, dur: SLAP.swipe });
    },
  },
  resolve(ctx) {
    const L = ctx.layer, E = ctx.engine, p = ctx.p, D = ctx.data, pl = playOf(L), q = D.q;
    D.T?.retract?.('snap');
    const hit = (stage, extra = {}) => { ctx.emit('rubberman:gumSlap', { stage, at: at(p), victim: q || null, to: q ? at(q) : null, dir: D.dir, ...extra }); };
    if (!q || !q.ball || !validOpp(L, p, q) || D2(p.pos, q.pos) > SLAP.range + 1.5) { hit('whiff'); return { ok: false, reason: q ? 'out of reach' : 'whiff' }; }
    const vel = { vx: D.dir.x * SLAP.knock, vy: D.dir.y * SLAP.knock, vz: SLAP.knockUp };
    if (pl) {
      const o = pl.protect.stealOutcome(p, q, { ability: true });
      if (o.out === STEAL_OUT.ANKLE) { hit('dodged'); return { ok: false, reason: 'dodged' }; }
      if (o.out === STEAL_OUT.REFUSED) { hit('refused'); return { ok: false, reason: 'protected' }; }
      const r = pl.ball.loose(q, { by: p, vel, why: IDS.gumSlap });
      if (!r?.ok) { hit('refused', { why: r?.reason }); return { ok: false, reason: r?.reason || 'refused' }; }
    } else {
      const r = E.knockLoose(q, p, vel, { how: IDS.gumSlap });
      if (!r?.ok) { hit('refused', { why: r?.reason }); return { ok: false, reason: r?.reason || 'refused' }; }
    }
    hit('knock', { ball: { x: q.pos.x, y: q.pos.y, z: 3.5 } });
    return { ok: true, result: { victim: q.name } };
  },
  end(ctx) { ctx.data.T?.end?.('end'); },
});

// ================================================================ V (offense): OBSERVE
registerAbility({
  id: IDS.observe, name: 'OBSERVE', kind: 'base', cooldown: OBSERVE.cooldown, icon: ICONS.observe,
  ai: { cat: 'protect', risk: 0.05 },
  desc: 'Offensive gear, with the ball: 4 seconds of auto dribble. A steal into you meets your dribble (the stealer goes down) and you slip round it.',
  requires: { ball: 'own' },
  target: { kind: 'none' },
  phases: [['calm', OBSERVE.ready], ['observe', OBSERVE.dur]],
  commitAt: 'calm', resolveAt: { phase: 'observe', at: 0 },
  cancelOn: ['stun', 'ballLost', 'dead'],
  overlap: true,
  whiff: 'full',
  copy: { ok: true, why: 'works alone: dribble frames and an evasive dribble', followups: 'none' },
  start(ctx) { ctx.emit('rubberman:observe', { stage: 'calm', at: at(ctx.p), dur: OBSERVE.dur, toast: TOAST.observe }); },
  enter: {
    observe(ctx) {
      const L = ctx.layer, p = ctx.p, D = ctx.data, pl = playOf(L);
      D.dodges = 0; D.nextDodge = -Infinity; D.ankles = 0;
      if (pl) {
        pl.protect.open(p, PROT.STEAL, { dur: OBSERVE.dur, kind: PROT_KIND.DRIBBLE, source: IDS.observe });
        pl.protect.open(p, PROT.STEAL_ABILITY, { dur: OBSERVE.dur, kind: PROT_KIND.DRIBBLE, source: IDS.observe });
        ctx.onEnd(() => pl.protect.closeSource?.(p, IDS.observe));
        // a steal started at him: he slips round it (an evasive dribble away from the stealer)
        on(ctx, EV.ACT_START, (e) => {
          if (e.act !== ACT.STEAL || !p.ball || !validOpp(L, p, e.who) || D2(e.who.pos, p.pos) > OBSERVE.watch) return;
          const t = L.now();
          if (t < D.nextDodge) return;
          D.nextDodge = t + OBSERVE.gap; D.dodges++;
          const away = unit(p.pos.x - e.who.pos.x, p.pos.y - e.who.pos.y), side = { x: -away.y, y: away.x };
          const k = D.dodges & 1 ? 1 : -1, dir = unit(away.x * 0.6 + side.x * k, away.y * 0.6 + side.y * k);
          const r = pl.dribble.evade(p, { dir, free: true, src: IDS.observe });
          ctx.emit('rubberman:observe', { stage: 'dodge', at: at(p), from: e.who, dir, moved: !!(r?.ok || r?.buffered) });
        });
        on(ctx, EV.STEAL, (e) => { if (e.target === p && e.result === 'ankle') { D.ankles++; ctx.emit('rubberman:observe', { stage: 'ankle', at: at(p), victim: e.who, to: e.who ? at(e.who) : null }); } });
      }
      ctx.emit('rubberman:observe', { stage: 'on', at: at(p), dur: OBSERVE.dur });
    },
  },
  step(ctx) { if (ctx.phase === 'observe' && !ctx.p.ball) ctx.next(); },
  resolve() { return { ok: true }; },
  end(ctx) { ctx.emit('rubberman:observe', { stage: 'off', at: at(ctx.p), dodges: ctx.data.dodges || 0, ankles: ctx.data.ankles || 0 }); },
});

// ================================================================ B (offense): UNDETERMINED SHOT
function strikeLaunch(ctx) {
  const p = ctx.p, pl = playOf(ctx.layer), E = ctx.engine, D = ctx.data, h = D.hoop, c = rimOf(h);
  const m = D.met.at, R = { x: m.x, y: m.y, z: m.z };
  const T = { x: c.x, y: c.y, z: c.z };
  const Dh = Math.hypot(T.x - R.x, T.y - R.y);
  const tau = Math.max(USHOT.flightMin, Math.sqrt((2 * Math.max(0.5, USHOT.entrySlope * Dh + (T.z - R.z))) / G));
  const v = solveFlight(R, T, tau, h);
  const u = unit(c.x - p.pos.x, c.y - p.pos.y);
  const rec = {
    hoop: h, dir: { x: u.x || 1, y: u.y }, from: { x: p.pos.x, y: p.pos.y }, D: +D2(p.pos, c).toFixed(1), pts: 2, cat: IDS.undeterminedShot, tech: 'anime rubberman.undeterminedShot', anime: IDS.undeterminedShot, t: p.time,
    play: { kind: IDS.undeterminedShot, tau, flightT: v.t, solveErr: v.err, ability: IDS.undeterminedShot, intended: true, why: 'undetermined shot', odds: 1 },
  };
  // the points by where HE stands (the match stamps 2 or 3 at his spot)
  try { pl.match?.noteRelease?.(p, { rec, x: p.pos.x, y: p.pos.y, hoop: h }); } catch (e) { pl.report?.(e, 'undetermined shot noteRelease'); }
  if (rec.matchPts != null) rec.pts = rec.matchPts;
  rec.three = rec.pts === 3;
  const L = { x: R.x, y: R.y, z: R.z, vx: v.vx, vy: v.vy, vz: v.vz, w: { x: 0, y: 0, z: 0 }, rec };
  const r = pl.ball.release(p, 'shot', { launch: L, hoop: h, scoreRef: rec.pts, protect: [] });
  if (r?.ok) { pl.shoot?.track?.(rec); D.ball = r.ball || null; D.rec = rec; }
  void E;
  return { ...r, rec, vel: { vx: v.vx, vy: v.vy, vz: v.vz } };
}
registerAbility({
  id: IDS.undeterminedShot, name: 'UNDETERMINED SHOT', kind: 'base', cooldown: USHOT.cooldown, icon: ICONS.undeterminedShot,
  ai: { cat: 'shot', risk: 0.2 },
  desc: 'Offensive gear, on your attacking half: toss the ball up and punch it at the hoop with your stretched arm. A fast, flat shot - blockable early on.',
  requires: { ball: 'own', airborne: false },
  target: { kind: 'none' },
  phases: [['gather', USHOT.gather], ['toss', USHOT.window], ['strike', 0.12], ['follow', 0.3]],
  commitAt: 'gather', resolveAt: { phase: 'strike', at: 0 },
  cancelOn: ['stun', 'ballLost', 'dead'],
  whiff: 'full',
  copy: { ok: true, why: 'works alone: a toss, a catch volume and a real shot from the ball\'s spot', followups: 'none' },
  check(ctx) {
    const p = ctx.p, E = ctx.engine;
    if (!playOf(ctx.layer)) return 'play layer only';
    if (busyMove(p)) return 'busy';
    if (!inHalfRange(E, p, USHOT.maxD)) return TOAST.hoopFar;
    return slotBusy(ctx);
  },
  start(ctx) {
    const p = ctx.p, D = ctx.data, E = ctx.engine;
    D.hoop = E.attackHoop(p);
    const c = rimOf(D.hoop);
    occupy(ctx, [['gather', USHOT.gather], ['toss', USHOT.window], ['strike', 0.12]], { move: 'locked' });
    faceBody(p, Math.atan2(c.y - p.pos.y, c.x - p.pos.x));
    ctx.emit('rubberman:ushot', { stage: 'gather', at: at(p), hoop: { x: c.x, y: c.y } });
  },
  enter: {
    toss(ctx) {
      const p = ctx.p, D = ctx.data, pl = playOf(ctx.layer);
      if (!p.ball) { D.missed = 'no ball'; return; }
      const c = rimOf(D.hoop), u = unit(c.x - p.pos.x, c.y - p.pos.y);
      const S = pl.aerial.selfPass(p, { vel: { vx: u.x * USHOT.tossFwd, vy: u.y * USHOT.tossFwd, vz: USHOT.tossVz },
        catch: { zMin: USHOT.catchZMin, zMax: USHOT.catchZMax, r: USHOT.catchR, window: USHOT.window, delay: USHOT.strikeDelay, descending: false },
        kind: IDS.undeterminedShot, source: IDS.undeterminedShot, allow: [ACT.SHOOT], allowAbilities: [IDS.undeterminedShot],
        onCatch: (e) => { if (!D.met) D.met = { at: e.at, t: ctx.layer.now() }; },
        onMiss: (why) => { if (!D.met) D.missed = why || 'missed'; } });
      if (!S?.ok) { D.missed = S?.reason || 'no toss'; return; }
      D.ball = S.ball || null;
      ctx.emit('rubberman:ushot', { stage: 'toss', at: at(p), ball: D.ball ? { x: D.ball.x, y: D.ball.y, z: D.ball.z } : null, strike: USHOT.strikeDelay });
    },
  },
  step(ctx) {
    const D = ctx.data;
    if (ctx.phase !== 'toss') return;
    // the arm pulls back, then shoots out at the ball (a rubber tether at the REAL ball: the fist meets it)
    if (!D.T && D.ball && ctx.phaseT >= USHOT.strikeDelay - 0.1) {
      D.T = arm(ctx, D.ball, { toAt: 'body', extend: 150, retract: 160, maxLen: 14, dur: 0.6 });
      ctx.emit('rubberman:ushot', { stage: 'punch', at: at(ctx.p), ball: { x: D.ball.x, y: D.ball.y, z: D.ball.z } });
    }
    if (D.met || D.missed) ctx.next();
  },
  resolve(ctx) {
    const p = ctx.p, D = ctx.data;
    if (!D.met) { D.T?.end?.('miss'); ctx.emit('rubberman:ushot', { stage: 'miss', at: at(p), why: D.missed || 'missed' }); return { ok: false, reason: D.missed || 'missed' }; }
    if (!p.ball) { D.T?.end?.('lost'); ctx.emit('rubberman:ushot', { stage: 'miss', at: at(p), why: 'ball lost' }); return { ok: false, reason: 'ball lost' }; }
    const r = strikeLaunch(ctx);
    D.T?.retract?.('struck');
    ctx.emit('rubberman:ushot', { stage: r.ok ? 'strike' : 'miss', at: at(p), ball: D.met.at, vel: r.vel || null, pts: r.rec?.pts ?? null, why: r.ok ? null : r.reason });
    return r.ok ? { ok: true, result: { pts: r.rec.pts } } : { ok: false, reason: r.reason || 'refused' };
  },
  end(ctx) { ctx.data.T?.end?.('end'); },
});

// ================================================================ C (awakened): LIBERATION DRIBBLE
// four timing rings on play.challenge (the key is C, the ability's own: "Press ability again when green!"); the AI's
// presses come from the challenge's seeded policy at the odds of its difficulty (LIB.aiHit) - never guaranteed
const STAGE_DIR = ['left', 'back', 'right', 'forward'];
const STAGE_MUL = [0.8, 1, 1.3, 1.5];
function libFail(ctx, why) {
  const D = ctx.data;
  if (D.failed || D.won) return;
  D.failed = why;
  ctx.emit('rubberman:liberation', { stage: 'fail', at: at(ctx.p), why, n: D.n, toast: why === 'early' ? TOAST.early : TOAST.late });
  if (D.C?.state === 'open') D.C.cancel(why);
}
registerAbility({
  id: IDS.liberationDribble, name: 'LIBERATION DRIBBLE', kind: 'awakened', cooldown: LIB.cooldown, icon: ICONS.liberationDribble,
  ai: { cat: 'move', risk: 0.15 },
  desc: 'Awakened, with the ball: four rings close on you - press C again each time one turns green. Every hit is a dribble; a miss ends it. Hit all four and the whole enemy team goes down.',
  requires: { awakened: true },          // (the ball: check() - the game's own toast, "Not usable without ball!")
  target: { kind: 'none' },
  phases: [['focus', LIB.beats[LIB.beats.length - 1] + LIB.late + 0.25], ['burst', LIB.burst]],
  commitAt: 'focus', resolveAt: { phase: 'burst', at: 0 },
  cancelOn: ['stun', 'ballLost', 'dead'],
  interruptible: true,
  whiff: 'full',
  copy: { ok: false, why: "an awakened rhythm move of Rubberman's Liberation" },
  check(ctx) { if (!ctx.p.ball) return TOAST.noBall; if (!playOf(ctx.layer)?.challenge) return 'play layer only'; return null; },
  start(ctx) {
    const L = ctx.layer, p = ctx.p, D = ctx.data, pl = playOf(L);
    D.n = 0;
    const skill = LIB.aiHit[ctx.intent?.difficulty] ?? LIB.aiHit.normal;
    D.C = pl.challenge.open({ kind: 'rhythm', by: p, source: IDS.liberationDribble, who: [p], strict: true, pass: 1,
      beats: LIB.beats.map((t) => ({ at: t, key: 'C', early: LIB.early, late: LIB.late, perfect: LIB.perfect })),
      ai: 'skill', aiHit: skill,
      onInput: (C, e) => { if (e.beat == null && (e.grade === 'miss' || e.grade === 'wrong')) libFail(ctx, 'early'); },
      onBeat: (C, r) => {
        if (r.grade !== 'perfect' && r.grade !== 'good') { libFail(ctx, r.grade === 'wrong' ? 'early' : 'late'); return; }
        const i = D.n++;
        // each ring hit is a real dribble (its frames protect the ball while it runs; between rings he can be stolen)
        pl.protect.open(p, PROT.STEAL, { dur: LIB.beatGuard, kind: PROT_KIND.DRIBBLE, source: IDS.liberationDribble });
        pl.protect.open(p, PROT.STEAL_ABILITY, { dur: LIB.beatGuard, kind: PROT_KIND.DRIBBLE, source: IDS.liberationDribble });
        const mv = pl.dribble.evade(p, { dir: STAGE_DIR[i % 4], free: true, src: IDS.liberationDribble, distMul: STAGE_MUL[i % 4] });
        ctx.emit('rubberman:liberation', { stage: 'beat', at: at(p), n: D.n, grade: r.grade, err: r.err ?? null, moved: !!(mv?.ok || mv?.buffered) });
      },
      onEnd: (C, res) => {
        if (res.outcome === 'success' && !D.failed) { D.won = true; ctx.emit('rubberman:liberation', { stage: 'complete', at: at(p), n: D.n }); }
        else if (!D.failed && res.outcome !== 'success') libFail(ctx, res.outcome === 'cancelled' ? (res.why || 'cancelled') : 'late');
      } });
    if (!D.C) { D.failed = 'busy'; return; }
    ctx.onEnd(() => { if (D.C?.state === 'open') D.C.cancel('ability end'); pl.protect.closeSource?.(p, IDS.liberationDribble); });
    ctx.emit('rubberman:liberation', { stage: 'open', at: at(p), beats: LIB.beats, early: LIB.early, late: LIB.late, toast: TOAST.green });
  },
  step(ctx) {
    const D = ctx.data;
    // a ring that closed with no press: it ends there ("Too late!"), not at the end of the whole sequence
    if (ctx.phase === 'focus' && !D.won && !D.failed && D.C) { const b = LIB.beats[D.n]; if (b != null && ctx.layer.now() > D.C.t0 + b + LIB.late + 0.02) libFail(ctx, 'late'); }
    if (ctx.phase === 'focus' && (D.won || D.failed)) ctx.next();
  },
  resolve(ctx) {
    const L = ctx.layer, E = ctx.engine, p = ctx.p, D = ctx.data;
    if (!D.won) return { ok: false, reason: D.failed || 'failed', end: true };
    // the plant and the wave: every opponent in the game goes down (stun immunity resists)
    const hit = [];
    for (const q of E.opponentsOf(p)) {
      if (!E.inPlay(q) || q.down) continue;
      const dir = unit(q.pos.x - p.pos.x, q.pos.y - p.pos.y);
      const s = E.knockdown(q, LIB.stun, dir, { by: p, source: IDS.liberationDribble, id: STATUS.libStun, cause: 'stun', ankle: false, name: 'LIBERATION' });
      hit.push({ q, ok: !!s });
    }
    ctx.emit('rubberman:liberation', { stage: 'burst', at: at(p), hit: hit.map((h) => ({ who: h.q, at: at(h.q), ok: h.ok })), dur: LIB.stun });
    void L;
    return { ok: true, result: { stunned: hit.filter((h) => h.ok).length } };
  },
  end(ctx) { const D = ctx.data; if (D.C?.state === 'open') D.C.cancel('end'); },
});

// ================================================================ V (awakened): DRUMS OF BASKETBALL
// One authoritative ball: taken by the arm (a forced steal under a reservation) -> thrown at the glass (play.aerial
// .boardPass: a toss reserved to him) -> the real bounce -> he bounds after it and meets it in his moving catch volume
// -> the dunk (play.finish.alleyOop) -> 3 points through a score transaction bound to the slam, once. A miss (the
// window, a stun, a dead ball) leaves the ball loose for anybody: no score is forced.
function drumsCatch(ctx, e) {
  const p = ctx.p, D = ctx.data, pl = playOf(ctx.layer);
  if (ctx.run.done || D.caught) return;
  D.caught = true;
  D.rise?.stop?.('caught');
  ctx.emit('rubberman:drums', { stage: 'catch', at: at(p), z: p.z || 0, ball: e?.at || null });
  // (q14-protect3, request 14 §15: the toss off the glass is exposed - anybody may take the loose ball - but from the
  // catch the awakened one-use slam is committed: ordinary blocks and steals refused, ability counters still meet it)
  const r = pl.finish.alleyOop(p, { ability: true, kind: 'dunk', rise: DRUMS.dunkRise, hang: DRUMS.hang, args: { force: true, pose: 'dunkTwoHand' }, protect: protectFinish(ORDINARY_FINISH) });
  D.dunk = { ok: !!(r?.ok || r?.buffered), reason: r?.reason ?? null };
  ctx.emit('rubberman:drums', { stage: D.dunk.ok ? 'dunk' : 'kept', at: at(p), why: D.dunk.reason });
  if (ctx.phase === 'chase') ctx.next();
}
function drumsMiss(ctx, why) {
  const D = ctx.data;
  if (D.caught || D.missed || ctx.run.done) return;
  D.missed = why || 'missed';
  D.rise?.stop?.('missed');
  ctx.emit('rubberman:drums', { stage: 'miss', at: at(ctx.p), why: D.missed });
  if (ctx.phase === 'chase') ctx.next();
}
function drumsChase(ctx) {
  const p = ctx.p, D = ctx.data, pl = playOf(ctx.layer), E = ctx.engine, t = ctx.layer.now();
  const b = D.ball && E.gameBalls().includes(D.ball) ? (D.ball.heldBy ? null : D.ball) : null;
  // the real board contact: the ball's run at the glass turns back off its face -> re-aim at where THIS ball comes down
  if (b && D.hoop && !D.board) {
    const toward = b.vx * D.hoop.dir;
    if (D.prevVx != null && D.prevVx < -0.5 && toward > 0 && Math.abs(b.x - D.hoop.boardX) < 1.6) {
      D.board = { x: b.x, y: b.y, z: b.z, t };
      ctx.emit('rubberman:drums', { stage: 'board', at: { x: D.hoop.boardX, y: b.y, z: b.z } });
      const f = pl.aerial.predictFall?.({ x: b.x, y: b.y, z: b.z, vx: b.vx, vy: b.vy, vz: b.vz }, { catchZ: 3 });
      if (f?.at && !D.launched) {
        let pick = null, need = DRUMS.leap;
        for (const q of f.path || []) {
          if (q.z > DRUMS.catchZ + 0.5) continue;
          const h = clamp(q.z - (DRUMS.catchZMin + DRUMS.catchZMax) / 2, 1.5, DRUMS.leap), up = Math.sqrt((2 * h) / G);
          if (q.t >= up + Math.max(0, D2(p.pos, q) - DRUMS.airMax * up * 0.7) / DRUMS.runSpeed) { pick = q; need = h; break; }
        }
        pick = pick || f.path?.[f.path.length - 1] || f.at;
        const sp = E.clampToBounds(pick.x, pick.y, 1), tUp = Math.sqrt((2 * need) / G);
        D.spot = { x: sp.x, y: sp.y }; D.tCatch = t + (pick.t ?? f.t); D.tLaunch = D.tCatch - tUp; D.need = need;
        stopDash(D, 'run', 'reaim');
        D.runOn = false;
      }
    }
    D.prevVx = toward;
  }
  if (!D.launched) {
    const tUp = Math.sqrt((2 * (D.need ?? DRUMS.leap)) / G), aim = D.spot || (b ? { x: b.x, y: b.y } : null);
    // the elastic bound: on the floor he runs at the spot until a leap can cover what is left
    if (aim && !D.runOn) {
      const reach = DRUMS.airMax * tUp * 0.7, d = D2(p.pos, aim);
      D.runOn = true;
      if (d > reach) {
        const u = unit(aim.x - p.pos.x, aim.y - p.pos.y), to = E.clampToBounds(aim.x - u.x * reach, aim.y - u.y * reach, 1);
        const r = pl.move.dash(p, { to, speed: DRUMS.runSpeed, ball: 'none', face: Math.atan2(u.y, u.x) });
        D.run = r?.ok ? r.handle : null;
        if (r?.ok) ctx.emit('rubberman:drums', { stage: 'bound', at: at(p), to });
      }
    }
    if (t >= D.tLaunch - 1e-9 && (D.board || t >= D.tThrow + (D.pred?.hitT ?? 0.5) + 0.25)) {
      stopDash(D, 'run', 'leap');
      const full = D.need ?? DRUMS.leap, up = Math.sqrt((2 * full) / G);
      const left = Math.max(0.2, D.tCatch - t), hgt = left < up ? Math.max(1.5, 0.5 * G * left * left) : full;
      const target = D.board && D.spot ? D.spot : b ? { x: b.x, y: b.y } : aim || at(p);
      const speed = Math.min(DRUMS.airMax, D2(target, p.pos) / Math.max(0.2, Math.min(left, up)));
      D.rise = pl.aerial.rise(p, { height: hgt, toward: target, speed, source: IDS.drums });
      D.launched = !!D.rise;
      if (D.launched) ctx.emit('rubberman:drums', { stage: 'leap', at: at(p), height: hgt, toward: target });
    }
  } else if (D.rise?.state && b) {
    D.rise.state.toward = D.spot && b.z > (p.z || 0) + DRUMS.catchZMax ? D.spot : { x: b.x, y: b.y };
  }
}
registerAbility({
  id: IDS.drums, name: 'DRUMS OF BASKETBALL', kind: 'ultimate', cooldown: 0, uses: DRUMS.uses, icon: ICONS.drums,
  ai: { cat: 'finish', risk: 0.05 },
  desc: 'Awakened, once, from your half: your arm snatches the ball off an enemy near you, throws it off the glass, and you bound after it and slam it home for 3.',
  copy: { ok: false, why: "a once-per-Awakening cinematic finish tied to Rubberman's Awakening" },
  requires: { ball: 'none', awakened: true },
  target: { kind: 'none' },
  phases: [['reach', DRUMS.reach], ['windup', DRUMS.windup], ['throw', DRUMS.throwT], ['chase', DRUMS.window + 0.2], ['slam', 1.4]],
  commitAt: 'reach', resolveAt: { phase: 'windup', at: 0 },
  interruptible: false, cancelOn: ['dead'],
  whiff: 'refund',
  check(ctx) {
    const p = ctx.p, E = ctx.engine;
    if (!playOf(ctx.layer)) return 'play layer only';
    if (!inHalfRange(E, p, DRUMS.maxD)) return TOAST.drumsFar;
    if (!drumsTarget(ctx.layer, p)) return TOAST.drumsBall;
    return slotBusy(ctx);
  },
  start(ctx) {
    const L = ctx.layer, p = ctx.p, D = ctx.data;
    D.t = drumsTarget(L, p); D.hoop = ctx.engine.attackHoop(p); D.id = `${ID}.drums:${p.anime?.key ?? p.name}:${ctx.run?.id ?? 0}`;
    occupy(ctx, [['reach', DRUMS.reach], ['windup', DRUMS.windup], ['throw', DRUMS.throwT]], {
      protect: [[PROT.STEAL, PROT_KIND.IFRAME, 'windup'], [PROT.STEAL_ABILITY, PROT_KIND.IFRAME, 'windup'], [PROT.STEAL, PROT_KIND.IFRAME, 'throw']], move: 'locked' });
    const to = D.t.q || D.t.ball;
    faceBody(p, Math.atan2((to.pos?.y ?? to.y) - p.pos.y, (to.pos?.x ?? to.x) - p.pos.x));
    D.T = arm(ctx, to, { toAt: 'ball', extend: DRUMS.extend, retract: 170, maxLen: DRUMS.grab + 8, dur: DRUMS.reach + DRUMS.windup + 0.2 });
    ctx.emit('rubberman:drums', { stage: 'reach', id: D.id, tick: tick(L), at: at(p), victim: D.t.q || null, to: D.t.q ? at(D.t.q) : { x: D.t.ball.x, y: D.t.ball.y } });
  },
  resolve(ctx) {
    const L = ctx.layer, E = ctx.engine, p = ctx.p, D = ctx.data, pl = playOf(L), q = D.t?.q;
    const lost = (why) => { D.T?.end?.('lost'); ctx.emit('rubberman:drums', { stage: 'lost', at: at(p), why }); return { ok: false, reason: why }; };
    let r;
    if (q) {
      if (!q.ball || !validOpp(L, p, q)) return lost('ball gone');
      r = pl.ball.transfer(q, p, 'steal', { force: true });
    } else {
      const b = D.t?.ball;
      if (!b || b.heldBy || !E.gameBalls().includes(b)) return lost('ball gone');
      r = pl.ball.transfer(b, p, 'catch', { force: true });
    }
    if (!r?.ok) return lost(r?.reason || 'refused');
    D.T?.retract?.('taken');
    const R = pl.reserve.take({ by: p, who: [p], ball: true, kind: IDS.drums, prio: 3, allow: [ACT.DUNK, ACT.JUMP], allowAbilities: [IDS.drums], cancelOn: ['leave', 'dead'], dur: DRUMS.windup + DRUMS.throwT + 0.2 });
    if (R.ok) { D.R = R.R; ctx.onEnd(() => { if (D.R?.state === 'live') D.R.end('end'); }); }
    const c = rimOf(D.hoop);
    faceBody(p, Math.atan2(c.y - p.pos.y, c.x - p.pos.x));
    ctx.emit('rubberman:drums', { stage: 'take', at: at(p), from: q || null });
    return { ok: true, result: { from: q?.name ?? null } };
  },
  enter: {
    throw(ctx) {
      const p = ctx.p, D = ctx.data, pl = playOf(ctx.layer), L = ctx.layer;
      if (D.R?.state === 'live') D.R.end('throw');
      D.R = null;
      if (!p.ball) { drumsMiss(ctx, 'no ball'); return; }
      const B = pl.aerial.boardPass(p, {
        hoop: D.hoop, aimZ: DRUMS.aimZ, speed: DRUMS.speed, catchZ: DRUMS.catchZ, kind: IDS.drums, source: IDS.drums,
        catch: { zMin: DRUMS.catchZMin, zMax: DRUMS.catchZMax, r: DRUMS.catchR, window: DRUMS.window, delay: 0.15, descending: true },
        allow: [ACT.DUNK, ACT.LAYUP, ACT.JUMP], allowAbilities: [IDS.drums],
        onCatch: (e) => drumsCatch(ctx, e), onMiss: (why) => drumsMiss(ctx, why),
      });
      if (!B?.ok) { drumsMiss(ctx, B?.reason || 'no throw'); return; }
      const t = L.now(), pr = B.prediction;
      D.pred = pr; D.tThrow = t; D.prevVx = null; D.ball = B.ball || null;
      if (pr?.at) { const tUp = Math.sqrt((2 * DRUMS.leap) / G); D.tCatch = t + pr.catchT; D.tLaunch = D.tCatch - tUp; D.spot = { x: pr.at.x, y: pr.at.y }; }
      else { D.tCatch = t + 0.9; D.tLaunch = t + 0.3; D.spot = null; }
      ctx.emit('rubberman:drums', { stage: 'throw', at: at(p), hoop: { x: D.hoop.x, y: D.hoop.y }, vel: B.vel, catchAt: pr?.at ?? null });
      // the slam is worth DRUMS.pts: a score transaction bound to its shot, once (practice: the rec's own points)
      on(ctx, FINISH_EV.RIM, (e) => {
        if (e.who !== p || !e.ok || !e.rec || D.bound) return;
        D.bound = true;
        const T = pl.score?.open?.({ by: p, pts: DRUMS.pts, source: IDS.drums, kind: 'dunk', hoop: D.hoop });
        if (T && T.state === 'open') T.bindShot(e.rec, { pts: DRUMS.pts, onMiss: 'none' });
        e.rec.pts = DRUMS.pts; e.rec.three = DRUMS.pts === 3;
        // the slam's shockwave: opponents close to him are thrown down (the shared ragdoll, by his position)
        const E = ctx.engine, hit = [];
        for (const q of E.opponentsOf(p)) {
          if (!E.inPlay(q) || q.down || D2(q.pos, p.pos) > DRUMS.blastR) continue;
          const u = unit(q.pos.x - p.pos.x, q.pos.y - p.pos.y);
          const ok = pl.ragdoll?.hit ? !!pl.ragdoll.hit(q, { by: p, tier: 'heavy', dir: u, to: { x: q.pos.x + u.x * 4, y: q.pos.y + u.y * 4 }, dur: 1.4 })?.ok
            : !!E.knockdown(q, 1.4, u, { by: p, source: IDS.drums, id: STATUS.drumsBlast, ankle: false, cause: 'knockback', name: 'DRUMS' });
          hit.push({ who: q, at: at(q), ok });
        }
        ctx.emit('rubberman:drums', { stage: 'slam', at: at(p), pts: DRUMS.pts, hit });
      });
    },
  },
  step(ctx) {
    const D = ctx.data, pl = playOf(ctx.layer);
    if (ctx.phase === 'chase' && !D.caught && !D.missed && pl) { drumsChase(ctx); return; }
    if (ctx.phase === 'slam' && (D.missed || !D.dunk?.ok || (D.bound && !ctx.p.move?.dunk && ctx.p.grounded))) ctx.next();
  },
  end(ctx) { const D = ctx.data; stopDash(D, 'run', 'end'); D.rise?.stop?.('end'); D.T?.end?.('end'); },
});

// ================================================================ T: Zone RUBBER
registerZone({
  id: IDS.zone, name: 'RUBBER', style: ID, dur: ZONE.dur,
  blurb: 'You cannot be ankle broken, and when you ankle-break someone the nearest other enemy is stunned too.',
  components: [
    { id: 'ankle', kind: 'general', tag: 'defense', text: 'You cannot be ankle broken' },
    { id: 'stun', kind: 'general', tag: 'dribble', text: 'Your ankle breaks stun one more nearby enemy' },
  ],
  start(ctx) {
    const L = ctx.layer, p = ctx.p, D = ctx.data;
    if (ZONE.ankleImmune) ctx.apply(p, { id: STATUS.zoneImmune, name: 'RUBBER', cat: 'buff', family: STATUS.zoneImmune, dur: ctx.left, show: false, immune: { abilityAnkle: true, failedStealAnkle: true }, source: IDS.zone });
    D.next = -Infinity;
    // an ankle break of his (the play layer's, any cause): the nearest OTHER enemy within ZONE.stunR of the fallen one
    // is stunned - once per break, at most one per ZONE.gap (a stun is no ankle break: no chain)
    D.off = L.bus.on(EV.ANKLE, (e) => {
      if (e.state !== 'down' || e.by !== p || !e.who) return;
      const t = L.now();
      if (t < D.next) return;
      const E = L.engine, v = e.who;
      let best = null, bd = ZONE.stunR;
      for (const q of E.opponentsOf(p)) { if (q === v || !E.inPlay(q) || q.down) continue; const d = D2(q.pos, v.pos); if (d <= bd) { bd = d; best = q; } }
      if (!best) return;
      D.next = t + ZONE.gap;
      const s = E.stun(best, ZONE.stun, { by: p, source: IDS.zone, id: STATUS.zoneStun, name: 'RUBBER' });
      L.bus.emit('rubberman:zone', { who: p, stage: 'stun', at: at(v), victim: best, to: at(best), ok: !!s });
    });
    L.bus.emit('rubberman:zone', { who: p, stage: 'on', at: at(p), dur: ctx.left });
  },
  end(ctx) {
    const p = ctx.p;
    ctx.data.off?.();
    ctx.status.remove(p, STATUS.zoneImmune, 'zone end');
    ctx.layer.bus.emit('rubberman:zone', { who: p, stage: 'off', at: at(p) });
  },
});

// ================================================================ the Style
registerStyle({
  id: ID, name: 'RUBBERMAN', title: 'The Elastic Drummer', rarity: 'limited', limited: true,
  desc: 'An elastic all-rounder (Basketball: Zero Rubberman). Two gears: on defense the arm stretches to take shots and slap the ball loose; on offense he slips every steal and punches the ball at the hoop.',
  blurb: 'Switch gears: stretch for shots and slap the ball loose, or slip steals and punch the ball at the hoop.',
  palette: PALETTE,
  passive: null,
  slots: { a1: IDS.gearSwitch, a2: gearV, a3: gearB },
  moves: [['C', 'GEAR SWITCH'], ['V', 'GUM BLOCK (defense)'], ['B', 'GUM SLAP (defense)'], ['V', 'OBSERVE (offense)'], ['B', 'UNDETERMINED SHOT (offense)'], ['G', AWAKEN.name], ['C', 'LIBERATION DRIBBLE'], ['V', 'DRUMS OF BASKETBALL'], ['T', 'RUBBER']],
  zoneInfo: [{ id: IDS.zone, name: 'RUBBER', blurb: 'No ankle breaks; your ankle breaks stun one more enemy.' }],
  zones: [IDS.zone],
  awakening: {
    id: IDS.awaken, name: AWAKEN.name, requires: { ball: 'own' }, dur: AWAKEN.dur, endOnSpent: false, hold: AWAKEN.hold,
    slots: { a1: IDS.liberationDribble, a2: IDS.drums }, cine: IDS.cine,
    start(ctx) { ctx.emit('rubberman:awaken', { stage: 'start', at: at(ctx.p), tick: tick(ctx.layer) }); },
    end(ctx, why) { ctx.emit('rubberman:awaken', { stage: 'end', at: at(ctx.p), why }); },
  },
  ai: AI,
  dev: {
    // targeting overlays (world pixels): Gum Block's reach, Gum Slap's reach
    draw(c, p, layer, PPF) {
      const dot = (x, y, col) => { c.fillStyle = col; c.fillRect(Math.round(x * PPF), Math.round(y * PPF), 1, 1); };
      for (let a = 0; a < Math.PI * 2; a += 0.03) dot(p.pos.x + Math.cos(a) * BLOCK.range, p.pos.y + Math.sin(a) * BLOCK.range, PALETTE.gold);
      for (let a = 0; a < Math.PI * 2; a += 0.06) dot(p.pos.x + Math.cos(a) * SLAP.range, p.pos.y + Math.sin(a) * SLAP.range, PALETTE.red);
    },
  },
});
void CAUSE; void slotId; void release;

// ---------------------------------------------------------------- presentation (the page only)
export async function install(anime) {
  const [{ installFx }, { installSfx }, { installCine }] = await Promise.all([import('./fx.js'), import('./sfx.js'), import('./cine.js')]);
  installSfx(anime);
  installCine(anime);
  return installFx(anime);
}
export { AI };
