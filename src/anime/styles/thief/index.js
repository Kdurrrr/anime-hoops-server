// THIEF - the Usurper (directive 10 §9; docs/anime/thief.md). Gameplay only: registers the Style, its abilities, its
// theft policies, its shared V timer and its Zone on import, headless-safe (no DOM, no canvas). install(anime) loads
// the presentation (fx.js, sfx.js, cine.js) on the page.
//
//   -  (passive)     MOVE VIEWER      moveViewer(layer, thief): every opponent Thief can see, his last qualifying move
//                                     (core/history.js) or an X, and whether Pillage may take it now. Digits focus a
//                                     target (layer.pick; optional, never required)
//   C               thief.pillage     PILLAGE: the aimed (or focused) opponent's last USED move is torn away through
//                                     layer.theft.steal: an independent stolen instance in Thief's C until used, its
//                                     own follow-ups; the victim loses it (a source-specific suppression: his cooldown +
//                                     15 s, his cooldown kept underneath). Pillage's own ~60 s starts when the stolen
//                                     move is USED. Refusals are the official toasts
//   V (off ball)    thief.roughPlay   ROUGH PLAY: a shoulder charge along the aim / stick. The carrier it meets loses the
//                                     ball (loose, through the ball authority) and is stunned; a loose ball is nudged; a
//                                     protected dribble counters it (the ball stays); nothing met = a whiff
//   V (on ball)     thief.stolenDribble STOLEN DRIBBLE: two rough between-the-legs dribbles forward (dribble frames), no
//                                     target needed -> unlocks thief.stolenDrive. ONE 65 s timer with Rough Play
//   V (follow-up)   thief.stolenDrive STOLEN DRIVE: a spin and a nutmeg past the defender in front (stunned only from
//                                     3-7 ft); with nobody there the burst still runs, with no stun
//   G               USURPATION        the Awakening (needs the ball, ~60 s; cine 'thief.usurpation'). Opens:
//   C (awakened)    thief.totalTheft  TOTAL THEFT: 15 s (or until the Awakening ends) of Pillage with no cooldown,
//                                     Limited Styles allowed (the exclusions stay); one unused stolen move at a time
//   B (awakened)    thief.itsMine     IT'S MINE: without the ball, while an enemy's move is still running, Thief
//                                     appears beside the enemy ball holder and takes the ball (a reservation + the ball
//                                     authority); never from a teammate, never a scored ball
//   T               thief.devour      DEVOUR: once at activation, every enemy's Zone meter -10 % (floor 0), Thief's own
//                                     meter + the configured gain (force), Limited-Style pillage on, enemy block range
//                                     cut (play.mods family 'devour.blockr': never stacks)
// Every outcome emits 'thief:*' bus events with exact positions; fx / sfx / cine draw from them and decide nothing.
import { registerStyle, registerZone, getStyle } from '../../core/style.js';
import { registerAbility, registerSharedCooldown, getAbility, chainOfAbility, cooldownKey, listAbilities } from '../../core/ability.js';
import { registerTheftPolicy, canSteal } from '../../core/theft.js';
import { PROT, PROT_KIND, STEAL_OUT } from '../../play/contracts.js';
import {
  ID, IDS, PALETTE, TOAST, VIEWER, PILLAGE, EXCLUDE, POLICY, ROUGH, DRIBBLE, DRIVE, AWAKEN, TOTAL_THEFT, ITS_MINE, DEVOUR,
  PLAY, STATUS,
} from './config.js';
import { playOf, slotId, slotBusy, occupy, release } from './play.js';
import { unit, D2, fwdOf, rot, angleBetween, at, aimOf, stickOf, moveDir, seen, aimedOpps, frontOpp } from './court.js';
import { ICONS } from './icons.js';
import { AI } from './ai.js';
import { moveBusy } from '../../core/moves.js';

const tick = (L) => Math.round(L.now() * 60);
const evId = (p, name, run) => `${ID}.${name}:${p.anime?.key ?? p.name}:${run?.id ?? 0}`;
const validOpp = (L, p, q) => !!q && q !== p && q.anime?.layer === L && L.engine.inPlay(q) && !L.engine.sameTeam(p, q);

// ================================================================ theft policies (one per acquisition mode)
// Kept separate (directive §9.5). Every policy has the 'on' expansion that lifts the Limited refusal: ordinary Pillage
// never uses it (unless PILLAGE.awakenedExpandsLimited and Thief is awakened); Devour and Total Theft always do.
const LIMITED_ON = { on: { limited: true } };
const ttExcluded = () => (TOTAL_THEFT.allowCopycat ? EXCLUDE.totalTheft : [...new Set([...EXCLUDE.totalTheft, 'copycat'])]);
registerTheftPolicy(POLICY.ordinary, { kinds: ['base'], excludeStyles: EXCLUDE.ordinary, excludeAbilities: EXCLUDE.abilities, expansions: LIMITED_ON });
registerTheftPolicy(POLICY.devour, { kinds: ['base'], excludeStyles: EXCLUDE.devour, excludeAbilities: EXCLUDE.abilities, expansions: LIMITED_ON });
registerTheftPolicy(POLICY.totalTheft, { kinds: ['base'], excludeStyles: ttExcluded(), excludeAbilities: EXCLUDE.abilities, expansions: LIMITED_ON });
const excludedStyles = (mode) => (mode === 'totalTheft' ? ttExcluded() : mode === 'devour' ? EXCLUDE.devour : EXCLUDE.ordinary);

// ================================================================ the acquisition mode and the judgement
// the open Total Theft run of p (its window is on), or null
export function totalTheftRun(L, p) { return (L.abilities.running(p) || []).find((r) => r.ab.id === IDS.totalTheft && r.data.open && !r.done) || null; }
export const devourOn = (p) => !!(p.anime?.zone?.active && p.anime.zone.id === IDS.devour);
// 'totalTheft' (inside the window) > 'devour' (the Zone is on) > 'ordinary'
export function modeOf(L, p) {
  if (totalTheftRun(L, p)) return 'totalTheft';
  if (devourOn(p)) return 'devour';
  return 'ordinary';
}
function policyFor(mode, p) {
  const expand = mode !== 'ordinary' || (PILLAGE.awakenedExpandsLimited && p.anime?.awaken?.active) ? ['on'] : [];
  return { policy: POLICY[mode], expand };
}
// the move an entry names: a stolen / borrowed instance's original id, a chain stage's first stage, a follow-up's
// origin move (the follow-up itself is never the stolen move: it comes WITH it, followups 'own')
export function rootOf(entry) {
  if (!entry) return null;
  let id = entry.lineage?.originId || entry.abilityId;
  const C = chainOfAbility(id);
  if (C && C.i > 0) id = C.chain.stages[0];
  const ab = getAbility(id);
  if (ab?.kind === 'followup') {
    const from = entry.followup?.from || listAbilities().find((a) => a.followups && (a.followups.ok === id || a.followups.fail === id))?.id || null;
    if (from) id = from;
  }
  return id;
}
const TOAST_OF = (why, ab) => {
  switch (why) {
    case 'no history': return TOAST.noMove;
    case 'limited': return TOAST.limited;
    case 'style excluded': return TOAST.excluded;
    case 'stolen instance': return TOAST.stolen;
    case 'kind': return ab && (ab.kind === 'awakened' || ab.kind === 'ultimate') ? TOAST.awakened : TOAST.notStealable;
    default: return TOAST.notStealable;
  }
};
// may p (Thief) pillage q's last move now? -> { ok, x, entry, root, ab, mode, policy, expand, reason, toast }
export function judge(L, p, q, mode = modeOf(L, p)) {
  const entry = L.history?.last(q) || null;
  if (!entry) return { ok: false, x: true, entry: null, reason: 'no history', toast: TOAST.noMove, mode };
  const root = rootOf(entry), ab = getAbility(root);
  const base = { entry, root, ab, mode, x: false };
  if (entry.lineage?.acquiredBy === 'steal') return { ...base, ok: false, reason: 'stolen instance', toast: TOAST.stolen };
  if (L.abilities.instanceOf(q, root)?.acquiredBy === 'steal') return { ...base, ok: false, reason: 'stolen instance', toast: TOAST.stolen };
  if (!ab) return { ...base, ok: false, reason: 'unknown', toast: TOAST.notStealable };
  // the victim's own Style excluded (a Copycat's borrowed move is still a Copycat's: directive §9.6)
  const vs = q.anime?.style?.id;
  if (vs && excludedStyles(mode).includes(vs)) return { ...base, ok: false, reason: 'style excluded', toast: TOAST.excluded };
  const { policy, expand } = policyFor(mode, p);
  const why = canSteal(root, { policy, expand, by: IDS.pillage });
  if (why) return { ...base, policy, expand, ok: false, reason: why, toast: TOAST_OF(why, ab) };
  return { ...base, policy, expand, ok: true, reason: null, toast: null };
}

// ================================================================ MOVE VIEWER (passive) and the focus pick
// -> [{ who, x, name, abilityId, rootId, origin, stealable, toast, focus }] for every opponent Thief can see (in world
// order). Only revealed information: a hidden opponent is not listed; the entry is what the sim recorded.
export function moveViewer(L, thief) {
  const E = L.engine, out = [];
  if (!thief?.anime || thief.anime.layer !== L) return out;
  const f = focusOf(L, thief);
  for (const q of E.opponentsOf(thief)) {
    if (!E.inPlay(q) || !seen(L, thief, q)) continue;
    const j = judge(L, thief, q);
    if (!j.entry && !VIEWER.showX) continue;
    out.push({ who: q, x: !!j.x, name: j.entry?.name ?? null, abilityId: j.entry?.abilityId ?? null, rootId: j.root ?? null, origin: j.entry?.origin ?? null, stealable: !!j.ok, toast: j.ok ? null : j.toast, focus: f === q });
  }
  return out;
}
// the visible opponents a digit can name: 1 = the first in world order
function pickable(L, p) { const E = L.engine; return E.opponentsOf(p).filter((q) => E.inPlay(q) && seen(L, p, q)); }
export function focusOf(L, p) { const q = p?.anime?.thief?.focus || null; return q && validOpp(L, p, q) && seen(L, p, q) ? q : null; }
// digits 1-9 focus the k-th visible opponent for Pillage, 0 clears (optional: aim works without it). The handler is
// installed once per layer, from sim code only (ability / Awakening / Zone starts, which every replica runs on the same
// tick), never from presentation, so a room stays in step. (Ask of the lead: a Style install hook at layer creation.)
export function installThiefPick(L) {
  if (!L?.onPick || L.__thiefPick) return;
  L.__thiefPick = L.onPick((p, k) => {
    if (p?.anime?.style?.id !== ID) return null;
    const T = (p.anime.thief ||= {});
    if (k === 0) { T.focus = null; L.bus.emit('thief:focus', { who: p, target: null }); return { ok: true, focus: null }; }
    const q = pickable(L, p)[k - 1];
    if (!q) return { ok: false, reason: 'no such opponent' };
    T.focus = q;
    L.bus.emit('thief:focus', { who: p, target: q, at: at(q) });
    return { ok: true, focus: q.name };
  });
}

// ================================================================ C: PILLAGE
function pillageTarget(ctx) {
  const L = ctx.layer, p = ctx.p, w = ctx.intent?.who;
  if (validOpp(L, p, w) && seen(L, p, w) && D2(p.pos, w.pos) <= PILLAGE.range) return w;
  const f = focusOf(L, p);
  if (f && D2(p.pos, f.pos) <= PILLAGE.range) return f;
  return aimedOpps(L, p, aimOf(L, p, ctx.intent), { range: PILLAGE.range, weight: PILLAGE.aimWeight })[0]?.q || null;
}
function pillageCooldown(root) {
  if (PILLAGE.cooldownRule !== 'stolen') return PILLAGE.cooldown;
  const ab = getAbility(root), c = typeof ab?.cooldown === 'function' ? null : ab?.cooldown;
  return Number.isFinite(c) && c > 0 ? c : PILLAGE.cooldown;
}
// the stolen override ended: Pillage's own cooldown (none inside Total Theft: "NO COOLDOWNS WHEN STEALING.")
function onStolenEnd(L, p, why, O, info) {
  L.bus.emit('thief:stolen', { who: p, stage: 'end', why, id: O?.id ?? null, origin: O?.borrowed?.origin ?? null, victim: info.q, at: p.anime ? at(p) : null });
  if (p.anime?.layer !== L || p.anime.style?.id !== ID) return;
  if (totalTheftRun(L, p)) return;
  if (why === 'used') L.abilities.startCooldown(p, IDS.pillage, pillageCooldown(info.root));
  else if (why === 'time') L.abilities.startCooldown(p, IDS.pillage, PILLAGE.unusedCooldown);
}
// the theft itself (Pillage's rip, Total Theft's open and its picks) -> { ok, reason, toast, override, suppression }
export function doSteal(L, p, q, j, { window = null, tt = null } = {}) {
  const T = L.theft;
  if (!T?.steal) return { ok: false, reason: 'no theft', toast: TOAST.notStealable };
  if (!j?.ok) return { ok: false, reason: j?.reason || 'refused', toast: j?.toast || TOAST.notStealable };
  const root = j.root, C = chainOfAbility(root);
  // the victim's cooldown left on that move: the suppression runs it + suppressExtra (his own timer keeps running)
  const vst = q.anime?.abil?.get(cooldownKey(root));
  const left = vst && vst.charges < vst.chargesMax ? Math.max(0, vst.cd) : 0;
  const r = T.steal(p, q, root, {
    slot: 'a1', by: IDS.pillage, policy: j.policy, expand: j.expand, requireHistory: true, uses: 1, consumeAt: 'commit',
    followups: 'own', keepOnAwaken: true, window: window ?? PILLAGE.hold,
    suppress: { dur: left + PILLAGE.suppressExtra, scope: C ? 'chain' : PILLAGE.suppressScope },
    onEnd: (why, O) => onStolenEnd(L, p, why, O, { root, q }),
  });
  if (!r.ok) return { ok: false, reason: r.reason, toast: TOAST_OF(r.reason, j.ab) };
  if (tt) tt.add(r.override?.seq);
  L.bus.emit('thief:stolen', { who: p, stage: 'start', victim: q, id: root, name: j.ab?.name ?? root, origin: r.borrowed?.origin ?? j.ab?.style ?? null, mode: j.mode, at: at(p), from: at(q), suppress: r.suppression ? { until: r.suppression.until, scope: r.suppression.scope } : null });
  return { ok: true, reason: null, override: r.override, suppression: r.suppression };
}
registerAbility({
  id: IDS.pillage, name: 'PILLAGE', kind: 'base', cooldown: 0, icon: ICONS.pillage, steals: true,
  ai: { cat: 'utility', risk: 0.1, dist: PILLAGE.range },
  desc: "Tear the last move your aimed opponent USED out of his hands: it is yours in C until you use it, and he can't use it for a while.",
  copy: { ok: false, why: 'a stealing move (steals: true): never copied, never stolen' },
  requires: { ball: 'any' },
  target: { kind: 'none' },
  phases: [['focus', PILLAGE.focus], ['rip', PILLAGE.rip], ['absorb', PILLAGE.absorb]],
  commitAt: 'focus', resolveAt: { phase: 'rip', at: 0 },
  cancelOn: ['stun', 'dead'],
  whiff: 'refund',
  acquire: { window: PILLAGE.acquireWindow, reasons: [TOAST.noTarget] },
  check(ctx) {
    if (!ctx.layer.theft?.steal || !ctx.layer.history) return TOAST.notStealable;
    const q = pillageTarget(ctx);
    if (!q) return TOAST.noTarget;
    const j = judge(ctx.layer, ctx.p, q);
    return j.ok ? null : j.toast;
  },
  start(ctx) {
    installThiefPick(ctx.layer);
    const p = ctx.p, D = ctx.data;
    D.q = pillageTarget(ctx); D.from = at(p);
    ctx.emit('thief:pillage', { stage: 'focus', target: D.q, at: D.from, to: D.q ? at(D.q) : null, mode: modeOf(ctx.layer, p) });
  },
  resolve(ctx) {
    const L = ctx.layer, p = ctx.p, D = ctx.data, q = D.q;
    if (!validOpp(L, p, q) || !L.engine.inPlay(q)) return { ok: false, reason: 'target lost' };
    const j = judge(L, p, q), tt = totalTheftRun(L, p);
    const r = doSteal(L, p, q, j, { window: tt ? ttWindowLeft(tt) : null, tt: tt?.data.seqs });
    if (!r.ok) { ctx.emit('thief:refused', { stage: 'pillage', reason: r.reason, toast: r.toast, target: q }); return { ok: false, reason: r.toast || r.reason }; }
    ctx.emit('thief:pillage', { stage: 'rip', target: q, at: at(p), to: at(q), ab: j.ab, origin: j.ab?.style ?? null, mode: j.mode });
    return { ok: true, result: { victim: q.name, stolen: j.root, mode: j.mode } };
  },
  enter: { absorb(ctx) { if (ctx.run.result?.ok) ctx.emit('thief:pillage', { stage: 'absorb', target: ctx.data.q, at: at(ctx.p) }); } },
});

// ================================================================ V off ball: ROUGH PLAY
// the charge direction: the stick (intent.dir), else the live stick, else the aim, else the facing
function chargeDir(ctx) {
  const L = ctx.layer, p = ctx.p, d = ctx.intent?.dir;
  if (d && (d.x || d.y)) return unit(d.x, d.y);
  return stickOf(L, p) || aimOf(L, p, {});
}
// what the shoulder meets this step: the enemy carrier (in reach and in front) or a low loose ball
function roughContact(ctx) {
  const L = ctx.layer, E = ctx.engine, p = ctx.p, dir = ctx.data.dir;
  const h = E.holderOf(p);
  if (h && validOpp(L, p, h)) {
    const v = { x: h.pos.x - p.pos.x, y: h.pos.y - p.pos.y }, d = Math.hypot(v.x, v.y);
    if (d <= ROUGH.contactR && (d < 0.6 || angleBetween(dir, v) <= ROUGH.contactCone)) return { kind: 'carrier', q: h, d };
  }
  if (!ROUGH.hitCarrierOnly) {
    for (const q of E.opponentsOf(p)) {
      if (!E.inPlay(q) || q.ball) continue;
      const v = { x: q.pos.x - p.pos.x, y: q.pos.y - p.pos.y }, d = Math.hypot(v.x, v.y);
      if (d <= ROUGH.contactR && angleBetween(dir, v) <= ROUGH.contactCone) return { kind: 'body', q, d };
    }
  }
  // (the play layer collects a loose ball inside parity ball.collect.r: the shoulder meets it just before the hands do)
  const pl = playOf(L), bR = pl ? Math.max(ROUGH.ballR, (pl.P?.('ball.collect.r', p) ?? 0) + 0.4) : ROUGH.ballR;
  for (const b of E.looseBalls()) {
    if ((b.z ?? 0) > ROUGH.ballMaxZ) continue;
    if (Math.hypot(b.x - p.pos.x, b.y - p.pos.y) <= bR) return { kind: 'ball', b };
  }
  return null;
}
// the carrier's protection against a shoulder: 'dribble' (dribble frames), 'iframe', or null (open)
function guardOf(ctx, q) {
  const pl = playOf(ctx.layer);
  if (!pl) return q.move?.dribble ? 'dribble' : null;     // (the old path: a dribble move counters)
  if (pl.protect.has(q, PROT.BALL)) return 'iframe';
  let iframe = false;
  for (const ability of [true, false]) {
    const o = pl.protect.stealOutcome(ctx.p, q, { ability });
    if (o.window?.kind === PROT_KIND.DRIBBLE) return 'dribble';
    if (o.out === STEAL_OUT.REFUSED) iframe = true;
  }
  return iframe ? 'iframe' : null;
}
registerAbility({
  id: IDS.roughPlay, name: 'ROUGH PLAY', kind: 'base', cooldown: ROUGH.cooldown, icon: ICONS.rough,
  ai: { cat: 'defense', risk: 0.3, dist: ROUGH.speed * ROUGH.charge },
  desc: 'Off the ball: a shoulder charge. The ball carrier you hit loses the ball and is stunned; a loose ball gets knocked on. A protected dribble holds on to it.',
  requires: { ball: 'none', airborne: false },
  target: { kind: 'none' },
  phases: [['lower', ROUGH.lower], ['charge', ROUGH.charge], ['recover', ROUGH.recover]],
  commitAt: 'lower', resolveAt: { phase: 'charge', at: 1 },
  cancelOn: ['stun', 'dead'],
  whiff: 'full',
  copy: { ok: true, why: 'works alone: a charge and a knock through the ball authority', followups: 'none' },
  check(ctx) { return slotBusy(ctx); },
  start(ctx) {
    installThiefPick(ctx.layer);
    const p = ctx.p, D = ctx.data;
    D.dir = chargeDir(ctx); D.from = at(p); D.hit = null;
    occupy(ctx, [['lower', ROUGH.lower], ['charge', ROUGH.charge]], { move: 'locked' });
    ctx.emit('thief:rough', { stage: 'lower', at: D.from, dir: D.dir });
  },
  enter: {
    charge(ctx) {
      const p = ctx.p, D = ctx.data, pl = playOf(ctx.layer), face = Math.atan2(D.dir.y, D.dir.x);
      const r = pl ? pl.move.dash(p, { dir: D.dir, speed: ROUGH.speed, dur: ROUGH.charge, act: slotId(ctx.ab.id), face, plant: true })
        : ctx.engine.drive(p, { dir: D.dir, speed: ROUGH.speed, dur: ROUGH.charge });
      D.dash = r?.ok ? r.handle : null;
      ctx.emit('thief:rough', { stage: 'charge', at: at(p), dir: D.dir });
    },
    recover(ctx) {
      const D = ctx.data;
      if (D.dash && !D.dash.done) D.dash.stop?.('recover');
      release(ctx, 'recover');
      ctx.emit('thief:rough', { stage: 'recover', at: at(ctx.p), hit: D.hit?.kind ?? null });
    },
  },
  step(ctx) {
    const D = ctx.data;
    if (ctx.phase !== 'charge' || D.hit) return;
    const c = roughContact(ctx);
    if (c) { D.hit = c; ctx.next(); }
  },
  resolve(ctx) {
    const L = ctx.layer, E = ctx.engine, p = ctx.p, D = ctx.data, pl = playOf(L), hit = D.hit;
    if (D.dash && !D.dash.done) D.dash.stop?.('contact');
    // nothing met: a whiff (the full cooldown; no fake effect)
    if (!hit) { ctx.emit('thief:rough', { stage: 'whiff', at: at(p), dir: D.dir }); return { ok: false, reason: 'whiff' }; }
    if (hit.kind === 'ball') {
      const b = hit.b, vel = { vx: (b.vx || 0) + D.dir.x * ROUGH.nudge, vy: (b.vy || 0) + D.dir.y * ROUGH.nudge, vz: Math.max(b.vz || 0, 1) };
      let ok = false;
      if (pl) ok = !!pl.ball.loose(b, { by: p, vel, why: 'deflect' })?.ok;
      else { b.vx = vel.vx; b.vy = vel.vy; b.vz = vel.vz; b.lastTouch = p; ok = true; }
      ctx.emit('thief:rough', { stage: 'ball', at: at(p), ball: { x: b.x, y: b.y, z: b.z }, dir: D.dir });
      return ok ? { ok: true, result: { hit: 'ball' } } : { ok: false, reason: 'ball' };
    }
    const q = hit.q;
    if (hit.kind === 'body') {
      ctx.emit('thief:rough', { stage: 'contact', at: at(p), victim: q, to: at(q), knocked: false });
      return { ok: false, reason: 'no ball' };
    }
    if (!q.ball) return { ok: false, reason: 'whiff' };
    const g = guardOf(ctx, q);
    if (g === 'iframe') { ctx.emit('thief:rough', { stage: 'refused', at: at(p), victim: q, to: at(q) }); return { ok: false, reason: 'protected' }; }
    if (g === 'dribble') {
      // the counter (config ROUGH.dribbleCounter): the ball stays, nobody falls ('keep'), or the dribbler is stunned too
      let stunned = false;
      if (ROUGH.dribbleCounter === 'stunDribbler') stunned = !!E.stun(q, ROUGH.counterStun, { by: p, source: ctx.ab.id, id: STATUS.counterStun, name: 'ROUGHED' });
      ctx.emit('thief:rough', { stage: 'countered', at: at(p), victim: q, to: at(q), rule: ROUGH.dribbleCounter, stunned });
      return { ok: false, reason: 'countered' };
    }
    const vel = { vx: D.dir.x * ROUGH.knock, vy: D.dir.y * ROUGH.knock, vz: ROUGH.knockUp };
    const r = pl ? pl.ball.loose(q, { by: p, vel, why: 'deflect' }) : E.knockLoose(q, p, vel);
    if (!r?.ok) { ctx.emit('thief:rough', { stage: 'refused', at: at(p), victim: q, to: at(q), reason: r?.reason ?? null }); return { ok: false, reason: r?.reason || 'refused' }; }
    const s = E.stun(q, ROUGH.stun, { by: p, source: ctx.ab.id, id: STATUS.roughStun, name: 'ROUGHED' });
    ctx.emit('thief:rough', { stage: 'contact', at: at(p), victim: q, to: at(q), knocked: true, stunned: !!s, dir: D.dir });
    return { ok: true, result: { hit: 'carrier', victim: q.name, stunned: !!s } };
  },
  end(ctx) { const d = ctx.data.dash; if (d && !d.done) d.stop?.('ability end'); },
});

// ================================================================ V on ball: STOLEN DRIBBLE -> STOLEN DRIVE
registerAbility({
  id: IDS.stolenDribble, name: 'STOLEN DRIBBLE', kind: 'base', cooldown: DRIBBLE.cooldown, icon: ICONS.dribble,
  ai: { cat: 'move', risk: 0.15, dist: DRIBBLE.dist1 + DRIBBLE.dist2 },
  desc: 'With the ball: two rough between-the-legs dribbles forward (the stick steers the second). Then STOLEN DRIVE is ready.',
  requires: { ball: 'own', airborne: false },
  target: { kind: 'none' },
  phases: [['gather', DRIBBLE.gather], ['btw1', DRIBBLE.btw1], ['btw2', DRIBBLE.btw2], ['settle', DRIBBLE.settle]],
  commitAt: 'gather', resolveAt: { phase: 'settle', at: 0 },
  cancelOn: ['stun', 'ballLost', 'dead'],
  followups: { ok: IDS.stolenDrive }, followupWindow: DRIBBLE.window,
  copy: { ok: true, why: 'works alone: two carried dribbles; STOLEN DRIVE comes with it (followups own)', followups: 'own' },
  check(ctx) { const p = ctx.p; if (moveBusy(p)) return 'busy'; return slotBusy(ctx); },
  start(ctx) {
    installThiefPick(ctx.layer);
    const p = ctx.p, D = ctx.data;
    D.fwd = chargeDir(ctx); D.from = at(p);
    occupy(ctx, [['gather', DRIBBLE.gather], ['btw1', DRIBBLE.btw1], ['btw2', DRIBBLE.btw2]], { protect: PLAY.dribbleProtect, move: 'locked' });
    ctx.emit('thief:dribble', { stage: 'gather', at: D.from, dir: D.fwd });
  },
  enter: {
    btw1(ctx) { dribbleLeg(ctx, 1); },
    btw2(ctx) { dribbleLeg(ctx, 2); },
    settle(ctx) { const d = ctx.data.dash; if (d && !d.done) d.stop?.('settle'); release(ctx, 'settle'); },
  },
  resolve(ctx) {
    const p = ctx.p;
    if (!p.ball) return { ok: false, reason: 'ball lost' };
    ctx.emit('thief:dribble', { stage: 'done', at: at(p) });
    return { ok: true, result: { from: ctx.data.from, to: at(p) } };
  },
  end(ctx) { const d = ctx.data.dash; if (d && !d.done) d.stop?.('ability end'); },
});
function dribbleLeg(ctx, n) {
  const L = ctx.layer, p = ctx.p, D = ctx.data, pl = playOf(L);
  if (!p.ball) return;
  // rough, not elegant: the first leans one way off the line, the second the other; the stick steers the second
  const base = n === 2 ? stickOf(L, p) || D.fwd : D.fwd;
  const dir = rot(base, n === 1 ? DRIBBLE.zig : -DRIBBLE.zig);
  const dur = n === 1 ? DRIBBLE.btw1 : DRIBBLE.btw2, dist = n === 1 ? DRIBBLE.dist1 : DRIBBLE.dist2;
  if (D.dash && !D.dash.done) D.dash.stop?.('next');
  const r = pl ? pl.move.dash(p, { dir, dist, dur, speed: dist / dur, ball: 'carry', act: slotId(ctx.ab.id), face: Math.atan2(base.y, base.x) })
    : ctx.engine.drive(p, { dir, dist, speed: dist / dur, dur, ball: 'carry' });
  D.dash = r?.ok ? r.handle : null;
  ctx.emit('thief:dribble', { stage: n === 1 ? 'btw1' : 'btw2', at: at(p), dir, dur });
}
registerSharedCooldown({ id: IDS.sharedV, abilities: [IDS.roughPlay, IDS.stolenDribble] });

// STOLEN DRIVE: a spin, then the nutmeg past the man in front (stunned only from stunMin..stunMax ft at the nutmeg);
// with nobody in front the forward burst still runs (no stun, no fake effect)
function driveExit(ctx, q) {
  const p = ctx.p, E = ctx.engine, F = unit(q.pos.x - p.pos.x, q.pos.y - p.pos.y), R = { x: -F.y, y: F.x };
  const s = (p.dr?.hand ?? 1) >= 0 ? 1 : -1;
  return E.clampToBounds(q.pos.x + F.x * DRIVE.behind + R.x * s * DRIVE.side, q.pos.y + F.y * DRIVE.behind + R.y * s * DRIVE.side, DRIVE.margin);
}
registerAbility({
  id: IDS.stolenDrive, name: 'STOLEN DRIVE', kind: 'followup', cooldown: 0, icon: ICONS.drive,
  ai: { cat: 'move', risk: 0.15, dist: DRIVE.range },
  desc: 'After Stolen Dribble: spin, then put the ball through his legs and go round him. Right distance (3-7 ft): he is stunned.',
  requires: { ball: 'own', airborne: false },
  target: { kind: 'none' },
  phases: [['spin', DRIVE.spin], ['nutmeg', DRIVE.nutmeg], ['recover', DRIVE.recover]],
  commitAt: 'spin', resolveAt: { phase: 'nutmeg', at: 0 },
  cancelOn: ['stun', 'ballLost', 'dead'],
  check(ctx) { const p = ctx.p; if (moveBusy(p)) return 'busy'; return slotBusy(ctx); },
  start(ctx) {
    const p = ctx.p, D = ctx.data, pl = playOf(ctx.layer);
    D.fwd = chargeDir(ctx); D.from = at(p);
    occupy(ctx, [['spin', DRIVE.spin], ['nutmeg', DRIVE.nutmeg]], { protect: PLAY.driveProtect, move: 'locked' });
    const dist = DRIVE.spinSpeed * DRIVE.spin;
    const r = pl ? pl.move.dash(p, { dir: D.fwd, dist, dur: DRIVE.spin, speed: DRIVE.spinSpeed, ball: 'carry', act: slotId(ctx.ab.id), face: Math.atan2(D.fwd.y, D.fwd.x) })
      : ctx.engine.drive(p, { dir: D.fwd, dist, speed: DRIVE.spinSpeed, dur: DRIVE.spin, ball: 'carry' });
    D.dash = r?.ok ? r.handle : null;
    ctx.emit('thief:drive', { stage: 'spin', at: D.from, dir: D.fwd });
  },
  resolve(ctx) {
    const L = ctx.layer, E = ctx.engine, p = ctx.p, D = ctx.data, pl = playOf(L);
    if (!p.ball) return { ok: false, reason: 'ball lost' };
    if (D.dash && !D.dash.done) D.dash.stop?.('nutmeg');
    const f = frontOpp(L, p, D.fwd, DRIVE.range, DRIVE.cone);
    let to, victim = null, d = null, stunned = false;
    if (f) {
      victim = f.q; d = f.d; to = driveExit(ctx, victim);
      if (!D.phaseOff) { D.phaseOff = E.addBodyPairFilter((a, b) => ((a === p && b === victim) || (a === victim && b === p) ? false : undefined)); ctx.onEnd(() => { D.phaseOff?.(); D.phaseOff = null; }); }
    } else to = E.clampToBounds(p.pos.x + D.fwd.x * DRIVE.burst, p.pos.y + D.fwd.y * DRIVE.burst, DRIVE.margin);
    const dist = D2(p.pos, to);
    if (dist > 0.1) {
      const r = pl ? pl.move.dash(p, { to, speed: Math.max(12, dist / DRIVE.nutmeg), ball: 'carry', act: slotId(ctx.ab.id), face: Math.atan2(to.y - p.pos.y, to.x - p.pos.x) })
        : E.drive(p, { to, dist, speed: Math.max(12, dist / DRIVE.nutmeg), ball: 'carry' });
      D.dash = r?.ok ? r.handle : null;
    }
    if (victim && d >= DRIVE.stunMin && d <= DRIVE.stunMax) stunned = !!E.stun(victim, DRIVE.stun, { by: p, source: ctx.ab.id, id: STATUS.nutmeg, name: 'NUTMEGGED' });
    ctx.emit('thief:drive', { stage: victim ? 'nutmeg' : 'burst', at: at(p), to, victim, d: d == null ? null : +d.toFixed(2), stunned });
    return { ok: true, result: { nutmeg: !!victim, victim: victim?.name ?? null, d: d == null ? null : +d.toFixed(2), stunned } };
  },
  enter: { recover(ctx) { release(ctx, 'recover'); ctx.emit('thief:drive', { stage: 'recover', at: at(ctx.p) }); } },
  step(ctx) {
    const D = ctx.data;
    if (ctx.phase === 'recover' && D.phaseOff) { const q = frontOpp(ctx.layer, ctx.p, D.fwd, 2, Math.PI); if (!q) { D.phaseOff(); D.phaseOff = null; } }
  },
  end(ctx) { const d = ctx.data.dash; if (d && !d.done) d.stop?.('ability end'); },
});

// ================================================================ C awakened: TOTAL THEFT
const ttWindowLeft = (run) => {
  const i = run.phaseIdx, ph = run.ab.phases;
  let left = (ph[i]?.[1] ?? 0) - run.phaseT;
  for (let k = i + 1; k < ph.length; k++) left += ph[k][1];
  return Math.max(0.05, left) + 0.5;      // (+0.5: the run's end() closes it first, as 'window')
};
function closeTotalTheft(ctx, why) {
  const L = ctx.layer, p = ctx.p, D = ctx.data;
  if (!D.open) return;
  D.open = false;
  // a move stolen in the window and not used: it goes (nothing stays after the window)
  const O = L.abilities.overrideOf(p, 'a1');
  if (O?.borrowed?.acquiredBy === 'steal' && D.seqs.has(O.seq)) L.abilities.endOverride(p, 'a1', 'window');
  // Pillage's own earlier cooldown resumes where it was (paused, not erased)
  if (D.savedCd > 0) { const left = D.savedCd - (L.now() - D.t0); if (left > 0.05) L.abilities.startCooldown(p, IDS.pillage, left); }
  ctx.emit('thief:totalTheft', { stage: 'end', why, at: at(p), text: 'TOTAL THEFT ENDED.' });
}
registerAbility({
  id: IDS.totalTheft, name: 'TOTAL THEFT', kind: 'awakened', cooldown: 0, uses: TOTAL_THEFT.uses, icon: ICONS.totalTheft, steals: true,
  ai: { cat: 'utility', risk: 0.05 },
  desc: 'Awakened: for 15 s (or until the Awakening ends) Pillage has no cooldown and Limited Styles can be stolen. One stolen move at a time.',
  copy: { ok: false, why: 'a stealing move (steals: true)' },
  requires: { ball: 'any' },
  target: { kind: 'none' },
  phases: [['open', TOTAL_THEFT.open], ['window', TOTAL_THEFT.window]],
  commitAt: 'open', resolveAt: { phase: 'open', at: 0 },
  overlap: true, interruptible: false, cancelOn: ['dead'],
  whiff: 'refund',
  start(ctx) {
    installThiefPick(ctx.layer);
    const L = ctx.layer, p = ctx.p, D = ctx.data;
    const st = p.anime.abil.get(cooldownKey(IDS.pillage));
    D.savedCd = st && st.charges < st.chargesMax ? Math.max(0, st.cd) : 0;
    D.t0 = L.now(); D.seqs = new Set(); D.open = false; D.count = null;
    ctx.onEnd((why) => closeTotalTheft(ctx, why));
    ctx.emit('thief:totalTheft', { stage: 'activate', at: at(p) });
  },
  resolve(ctx) {
    const L = ctx.layer, p = ctx.p, D = ctx.data;
    if (!p.anime.awaken?.active) return { ok: false, reason: 'not awakened' };
    D.open = true;
    L.abilities.resetCooldown(p, IDS.pillage, false);
    ctx.emit('thief:totalTheft', { stage: 'open', at: at(p), window: TOTAL_THEFT.window, text: 'TOTAL THEFT ENDS IN 15 SECONDS OR WHEN AWAKENING ENDS.', sub: 'NO COOLDOWNS WHEN STEALING.' });
    // the aimed opponent's move, at once, if he has one to take (no target is no failure: the window opens anyway)
    const list = aimedOpps(L, p, aimOf(L, p, ctx.intent), { range: PILLAGE.range, weight: PILLAGE.aimWeight });
    const q = validOpp(L, p, ctx.intent?.who) ? ctx.intent.who : focusOf(L, p) || list[0]?.q || null;
    let stolen = null;
    if (q) { const j = judge(L, p, q, 'totalTheft'); if (j.ok && doSteal(L, p, q, j, { window: ttWindowLeft(ctx.run), tt: D.seqs }).ok) stolen = j.root; }
    return { ok: true, result: { stolen } };
  },
  step(ctx) {
    const L = ctx.layer, p = ctx.p, D = ctx.data;
    if (!D.open) return;
    if (!p.anime.awaken?.active) { L.abilities.cancelRun(ctx.run, 'awaken end'); return; }
    if (ctx.phase !== 'window') return;
    const left = ctx.phaseDur - ctx.phaseT, n = Math.ceil(left - 1e-9);
    if (left <= TOTAL_THEFT.countdownFrom + 1e-9 && n !== D.count) { D.count = n; ctx.emit('thief:totalTheft', { stage: 'count', n, text: `${n} SECONDS LEFT.`, at: at(p) }); }
  },
  // digits during the window: steal from the k-th visible opponent (optional; replaces an unused stolen move)
  pick(ctx, k) {
    const L = ctx.layer, p = ctx.p, D = ctx.data;
    if (!D.open || k < 1) return null;
    const q = pickable(L, p)[k - 1];
    if (!q) return { ok: false, reason: 'no such opponent' };
    const held = L.theft?.stolenIn(p, 'a1');
    if (held && TOTAL_THEFT.unused === 'block') { ctx.emit('thief:refused', { stage: 'totalTheft', reason: 'unused', toast: TOAST.unusedFirst, target: q }); return { ok: false, reason: TOAST.unusedFirst }; }
    if (L.abilities.running(p).some((r) => r.ab.id === IDS.pillage)) return { ok: false, reason: 'busy' };
    const j = judge(L, p, q, 'totalTheft');
    const r = doSteal(L, p, q, j, { window: ttWindowLeft(ctx.run), tt: D.seqs });
    if (!r.ok) { ctx.emit('thief:refused', { stage: 'totalTheft', reason: r.reason, toast: r.toast, target: q }); return { ok: false, reason: r.toast || r.reason }; }
    ctx.emit('thief:pillage', { stage: 'rip', target: q, at: at(p), to: at(q), ab: j.ab, origin: j.ab?.style ?? null, mode: 'totalTheft', pick: k });
    return { ok: true, stolen: j.root, from: q.name };
  },
});
// the awakened C: Total Theft until it is used; inside its window (and after it) Pillage
const awakenedC = (p, L) => {
  if (!L) return IDS.totalTheft;
  if (totalTheftRun(L, p)) return IDS.pillage;
  return L.abilities.usesLeft(p, IDS.totalTheft) > 0 ? IDS.totalTheft : IDS.pillage;
};

// ================================================================ B awakened: IT'S MINE
// an enemy's move still running (or ended within the grace), started less than maxAge ago
function enemyMoveLive(L, p) {
  const E = L.engine, now = L.now();
  for (const q of E.opponentsOf(p)) {
    if (!E.inPlay(q)) continue;
    const e = L.history?.last(q, { filter: (x) => x.t >= now - ITS_MINE.maxAge - 1e-9 && (x.running || (x.ended != null && x.ended >= now - ITS_MINE.grace - 1e-9)) });
    if (e) return { q, entry: e };
  }
  return null;
}
// -> { q (the enemy holder), mover } | { toast }
function itsMinePlan(L, p) {
  const E = L.engine;
  if (p.ball) return { toast: TOAST.itsMineBall };
  const mover = enemyMoveLive(L, p);
  if (!mover) return { toast: TOAST.itsMineNoMove };
  const h = E.holderOf(p);
  if (!h || !validOpp(L, p, h) || h.move?.shot || !seen(L, p, h) || D2(p.pos, h.pos) > ITS_MINE.range) return { toast: TOAST.itsMineNoBall };
  return { q: h, mover };
}
function itsMineSpot(L, p, q) {
  const f = q.bodyFacing ?? q.facing ?? 0, R = { x: -Math.sin(f), y: Math.cos(f) };
  const s = (p.pos.x - q.pos.x) * R.x + (p.pos.y - q.pos.y) * R.y >= 0 ? 1 : -1;
  return L.engine.clampToBounds(q.pos.x + R.x * s * ITS_MINE.side, q.pos.y + R.y * s * ITS_MINE.side, 1.5);
}
const MINE_T = ITS_MINE.observe + ITS_MINE.blackout + ITS_MINE.appear + ITS_MINE.take + ITS_MINE.reveal;
registerAbility({
  id: IDS.itsMine, name: "IT'S MINE", kind: 'ultimate', cooldown: 0, uses: ITS_MINE.uses, icon: ICONS.itsMine,
  ai: { cat: 'steal', risk: 0.05, dist: ITS_MINE.range },
  desc: "Awakened, without the ball, while an enemy's move is still running: appear beside the enemy with the ball and take it.",
  copy: { ok: false, why: "a once-per-Awakening cutscene steal tied to Thief's Awakening" },
  requires: { ball: 'any' },                 // (the official 'Not usable with ball!' toast comes from check)
  target: { kind: 'none' },
  phases: [['observe', ITS_MINE.observe], ['blackout', ITS_MINE.blackout], ['appear', ITS_MINE.appear], ['take', ITS_MINE.take], ['reveal', ITS_MINE.reveal]],
  commitAt: 'observe', resolveAt: { phase: 'take', at: 0 },
  interruptible: false, cancelOn: ['dead'],
  whiff: 'refund',
  check(ctx) { const r = itsMinePlan(ctx.layer, ctx.p); return r.toast || slotBusy(ctx); },
  start(ctx) {
    installThiefPick(ctx.layer);
    const L = ctx.layer, p = ctx.p, D = ctx.data, pl = playOf(L), plan = itsMinePlan(L, p);
    D.q = plan.q || null; D.mover = plan.mover?.q || null; D.moveName = plan.mover?.entry?.name ?? null; D.moveStyle = plan.mover?.entry?.origin ?? null;
    D.id = evId(p, 'itsMine', ctx.run); D.tick = tick(L);
    if (pl && D.q) {
      const r = pl.reserve.take({ by: p, who: [D.q], ball: true, kind: IDS.itsMine, prio: 3, allow: [], allowAbilities: [IDS.itsMine], cancelOn: ['leave', 'dead', 'score'], stunOk: [D.q], dur: MINE_T + 0.3 });
      if (r.ok) { D.R = r.R; ctx.onEnd(() => { if (D.R?.state === 'live') D.R.end('done'); }); } else D.fail = r.reason || 'reserved';
    }
    occupy(ctx, [['observe', ITS_MINE.observe], ['blackout', ITS_MINE.blackout], ['appear', ITS_MINE.appear], ['take', ITS_MINE.take]], { move: 'locked' });
    ctx.emit('thief:itsMine', { stage: 'observe', id: D.id, tick: D.tick, victim: D.q, mover: D.mover, move: D.moveName, moveStyle: D.moveStyle, at: at(p), to: D.q ? at(D.q) : null });
  },
  enter: {
    blackout(ctx) { ctx.emit('thief:itsMine', { stage: 'blackout', id: ctx.data.id, tick: ctx.data.tick, victim: ctx.data.q }); },
    appear(ctx) {
      const L = ctx.layer, p = ctx.p, D = ctx.data, q = D.q, pl = playOf(L);
      if (!q || D.fail || !validOpp(L, p, q)) return;
      const s = itsMineSpot(L, p, q), face = Math.atan2(q.pos.y - s.y, q.pos.x - s.x);
      if (pl?.move?.blink) pl.move.blink(p, { x: s.x, y: s.y, face, stop: true });
      else ctx.engine.blink(p, s.x, s.y, { stop: true, face });
      ctx.emit('thief:itsMine', { stage: 'appear', id: D.id, tick: D.tick, victim: q, at: at(p), to: at(q) });
    },
    reveal(ctx) { release(ctx, 'reveal'); ctx.emit('thief:itsMine', { stage: 'reveal', id: ctx.data.id, tick: ctx.data.tick, at: at(ctx.p), ok: !!ctx.run.result?.ok }); },
  },
  resolve(ctx) {
    const L = ctx.layer, E = ctx.engine, p = ctx.p, D = ctx.data, q = D.q, pl = playOf(L);
    const fail = (reason) => { ctx.emit('thief:itsMine', { stage: 'cancel', id: D.id, tick: D.tick, reason }); return { ok: false, reason }; };
    if (D.fail) return fail(D.fail);
    if (!validOpp(L, p, q) || !q.ball || q.move?.shot) return fail('ball gone');
    if (p.ball) return fail('have ball');
    let r;
    if (pl) r = D.R?.state === 'live' ? D.R.transfer(q, p, 'steal', { force: true }) : pl.ball.transfer(q, p, 'steal', { force: true });
    else r = E.steal(q, p, { how: 'steal' });
    if (!r?.ok) return fail(r?.reason || 'refused');
    if (D.R?.state === 'live') D.R.end('taken');
    const s = E.stun(q, ITS_MINE.victimStun, { by: p, source: ctx.ab.id, id: STATUS.mineStun, name: 'ROBBED' });
    ctx.emit('thief:itsMine', { stage: 'theft', id: D.id, tick: D.tick, victim: q, at: at(p), to: at(q), stunned: !!s });
    return { ok: true, result: { victim: q.name, mover: D.mover?.name ?? null } };
  },
  cancel(ctx, why) { ctx.emit('thief:itsMine', { stage: 'cancel', id: ctx.data.id, tick: ctx.data.tick, reason: why }); },
});

// ================================================================ T: Zone DEVOUR
// the user's gain for n enemies: the wiki rule (2 % each, min 12 %, max 20 %; nothing with no enemy) or the flat 20 %
export function devourGain(n) {
  if (DEVOUR.gainRule === 'flat') return DEVOUR.flat;
  if (!(n > 0)) return 0;
  return Math.min(DEVOUR.max, Math.max(DEVOUR.min, n * DEVOUR.perEnemy));
}
export const DEVOUR_SOURCE = IDS.devour;
registerZone({
  id: IDS.devour, name: 'DEVOUR', style: ID, dur: DEVOUR.dur,
  blurb: "Every enemy's Zone bar drops 10 % and you gain Zone; their blocking range shrinks; Pillage can take Limited Styles.",
  // directive 11 (docs/anime/zones.md): what this Zone does, general (any Style) or Style-specific
  components: [
    { id: 'drain', kind: 'general', tag: 'meter', text: "Every enemy's Zone bar drops 10 %" },
    { id: 'gain', kind: 'general', tag: 'meter', text: 'You gain Zone, more with more enemies' },
    { id: 'block', kind: 'general', tag: 'blocking', text: "Enemies' block range shrinks" },
    { id: 'pillage', kind: 'style', tag: 'theft', text: 'PILLAGE can take Limited Styles', needs: { ability: IDS.pillage } },
  ],
  start(ctx) {
    installThiefPick(ctx.layer);
    const L = ctx.layer, E = ctx.engine, p = ctx.p, pl = playOf(L), M = L.meters;
    const enemies = E.opponentsOf(p).filter((q) => E.inPlay(q));
    // once, at activation (sim): the drain (floored at 0), then the gain (force: while Devour is on)
    const drained = M?.drainOpponents ? M.drainOpponents(p, 'zone', DEVOUR.enemyDrain, { by: p, source: IDS.devour }) : { total: 0, list: [] };
    const gain = devourGain(enemies.length);
    const got = gain > 0 && M?.add ? M.add(p, 'zone', gain, { force: true, by: p, source: IDS.devour }) : 0;
    // the block-range cut: one family, so two Devours (or another Zone's cut) never stack; ends with the Zone
    let mods = 0;
    if (pl?.mods?.apply) for (const q of enemies) { pl.mods.apply(q, { family: DEVOUR.family, by: p, source: IDS.devour, caps: { 'block.r': { mul: DEVOUR.blockMul } }, dur: ctx.left, name: 'DEVOURED', show: false }); mods++; }
    const pct = Math.round(gain * 100);
    ctx.data.enemies = enemies;
    ctx.emit('thief:devour', { stage: 'on', at: at(p), enemies, drained: drained.list.map((x) => ({ who: x.who, amt: x.amt })), total: drained.total, gain, got, pct, mods, toast: TOAST.devoured(pct), dur: ctx.left });
  },
  end(ctx) {
    const p = ctx.p, pl = playOf(ctx.layer);
    pl?.mods?.clearBy?.({ by: p, source: IDS.devour });
    ctx.emit('thief:devour', { stage: 'off', at: at(p), enemies: ctx.data?.enemies || [] });
  },
});

// ================================================================ the Style
registerStyle({
  id: ID, name: 'THIEF', title: 'The Usurper', rarity: 'legendary',
  desc: 'A predator (Basketball: Zero Thief). Watches what the others use, then takes it from them.',
  blurb: 'See every opponent\'s last move, tear it away and use it yourself; shoulder the ball loose; take the ball out of their hands.',
  palette: PALETTE,
  passive: null,                                         // Move Viewer is information, not a stat (moveViewer)
  onEquip: (p, L) => installThiefPick(L),               // the Move Viewer / Pillage pick works from the first tick
  slots: { a1: IDS.pillage, a2: { onBall: IDS.stolenDribble, offBall: IDS.roughPlay } },
  moves: [['C', 'PILLAGE'], ['V', 'ROUGH PLAY (off the ball)'], ['V', 'STOLEN DRIBBLE -> STOLEN DRIVE (with the ball)'], ['G', AWAKEN.name], ['C', 'TOTAL THEFT'], ['B', "IT'S MINE"], ['T', 'DEVOUR'], ['-', 'MOVE VIEWER (passive)']],
  zoneInfo: [{ id: IDS.devour, name: 'DEVOUR', blurb: "Every enemy's Zone bar -10 %, yours up; their block range shrinks; Limited Styles can be pillaged." }],
  zones: [IDS.devour],
  awakening: {
    id: IDS.awaken, name: AWAKEN.name, requires: { ball: 'own' }, dur: AWAKEN.dur, endOnSpent: false,
    slots: { a1: awakenedC, a3: IDS.itsMine }, cine: IDS.cine,
    start(ctx) {
      installThiefPick(ctx.layer);
      // (a function entry hides Total Theft from the automatic refresh: refreshed here)
      ctx.layer.abilities.refreshUses(ctx.p, [IDS.totalTheft, IDS.itsMine]);
      ctx.emit('thief:awaken', { stage: 'start', at: at(ctx.p), id: `${ID}.awaken:${ctx.p.anime?.key ?? ctx.p.name}:${tick(ctx.layer)}`, tick: tick(ctx.layer) });
    },
    end(ctx, why) {
      const L = ctx.layer, p = ctx.p;
      for (const r of L.abilities.running(p)) if (r.ab.id === IDS.totalTheft) L.abilities.cancelRun(r, 'awaken end');
      ctx.emit('thief:awaken', { stage: 'end', at: at(p), why });
    },
  },
  ai: AI,
  dev: {
    // targeting overlays (world pixels): the charge cone and Pillage's range ring
    draw(c, p, layer, PPF) {
      const dot = (x, y, col) => { c.fillStyle = col; c.fillRect(Math.round(x * PPF), Math.round(y * PPF), 1, 1); };
      const f = p.bodyFacing ?? p.facing ?? 0;
      for (const a of [f - ROUGH.contactCone, f + ROUGH.contactCone]) for (let r = 0.5; r <= ROUGH.contactR; r += 0.5) dot(p.pos.x + Math.cos(a) * r, p.pos.y + Math.sin(a) * r, PALETTE.crimson);
      for (let a = 0; a < Math.PI * 2; a += 0.05) dot(p.pos.x + Math.cos(a) * PILLAGE.range, p.pos.y + Math.sin(a) * PILLAGE.range, PALETTE.violet);
    },
  },
});
void getStyle; void fwdOf; void moveDir;

// ---------------------------------------------------------------- presentation (the page only)
export async function install(anime) {
  const [{ installFx }, { installSfx }, { installCine }] = await Promise.all([import('./fx.js'), import('./sfx.js'), import('./cine.js')]);
  installSfx(anime);
  installCine(anime);
  return installFx(anime);
}
export { AI };
