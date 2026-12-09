// Chemical reactions (directive 08 §8.9; docs/anime/styles2-core.md §7): a registered cross-Style interaction that
// fires when its initiating ability fires while a partner is in the right state. The registry is module-level (a
// Style registers its reactions at import, like its abilities); the play layer evaluates them.
//
//   registerReaction(def) -> def      def: {
//     id, styles: [initiator style, partner style],
//     initiator: { style, ability },                 the ability whose firing is checked
//     partner: { style, ability?, state?(q, ctx) },   ability: the partner is running it, or started it within `window`
//     team: 'same' (default) | 'opp',
//     court?(p, q, ctx) -> null | reason,             court position (e.g. both on the attacking half)
//     ball?: 'initiator' | 'partner' | null,          who must hold the ball when it fires
//     window: 0.75,                                   s
//     eligible?(p, q, ctx) -> bool,
//     on: 'commit' (default) | 'start' | 'manual',    when the initiator "fires" (manual: the ability calls trigger)
//     onTrigger(ctx) -> any,                          ctx: { def, p, q, run, play, layer, reserve }
//     cooldowns?: { initiator?: s | 'own', partner?: s | 'own' },   put on the two abilities when it fires ('own':
//                                                     the ability's own cooldown - the reaction SPENDS that move)
//     reserve?: { ball = true, kind = 'reaction', prio = 3, allow, dur }   directive 10: when it fires, the initiator,
//                                                     the partner and the ball are reserved as one transaction (refused
//                                                     -> the reaction does not fire and the ability behaves normally)
//   }
//   unregisterReaction(id), listReactions()
//   reactionAvailable(def) -> null | reason          every Style (and named ability) in it is registered
//   install(play) -> play.reactions: { find(p, abilityId) -> { def, q } | null, trigger(p, abilityId, run?) -> result |
//                                      null, advertised(p) -> [def], log, reset, dispose }
// An unavailable reaction (its partner Style isn't built, e.g. Star) is never found, never advertised and changes
// nothing: the initiating ability behaves normally. Event EV.REACTION { who, partner, id, result }.
// Only athletes in the game (engine.inPlay) are ever initiator or partner: a spectator or a bench body never is.
//
// Directive 10 (A07; docs/anime/styles3-core.md §10): the hand-off and the finisher.
//   registerReactionFinisher(id, fn(ctx) -> any) / finisherOf(id)   the partner Style's own finish (STAR's code dunks
//                                      through the shared finish / impact); none registered -> the default alley-oop
//   play.reactions.reservationOf(p) -> R | null       the live reservation of a fired reaction p is in
//   play.reactions.handoff(ctx, { window }) -> bool   after the initiator's pass: when the partner CATCHES it,
//                                      'reaction:catch' { who: partner, from, id } is emitted, the reservation ends
//                                      ('caught') and the finisher runs; an interception, a loose ball, a dead ball or the
//                                      window cancel the reservation (the reaction is over, no finish)
import { getStyle } from '../core/style.js';
import { getAbility } from '../core/ability.js';
import { EV } from './contracts.js';

const REACTIONS = new Map(), FINISHERS = new Map();
export function registerReactionFinisher(id, fn) { if (typeof fn !== 'function') throw new Error('registerReactionFinisher: a function is required'); FINISHERS.set(id, fn); return () => { if (FINISHERS.get(id) === fn) FINISHERS.delete(id); }; }
export const finisherOf = (id) => FINISHERS.get(id) || null;
export function registerReaction(def) {
  if (!def?.id || !def.initiator?.ability || !def.partner?.style) throw new Error('registerReaction: id, initiator.ability and partner.style are required');
  const R = { team: 'same', window: 0.75, on: 'commit', styles: [def.initiator.style, def.partner.style].filter(Boolean), ...def };
  REACTIONS.set(R.id, R);
  return R;
}
export const unregisterReaction = (id) => REACTIONS.delete(id);
export const listReactions = () => [...REACTIONS.values()];
export function reactionAvailable(def) {
  for (const s of def.styles || []) if (!getStyle(s)) return `style ${s} is not built`;
  if (!getAbility(def.initiator.ability)) return `${def.initiator.ability} is not registered`;
  if (def.partner.ability && !getAbility(def.partner.ability)) return `${def.partner.ability} is not registered`;
  return null;
}

export function install(play) {
  const world = play.world, layer = play.layer, E = play.engine, bus = play.bus;
  const now = () => play.now();
  const recent = new Map();            // athlete -> Map(abilityId -> start time)
  const log = [];
  const ctxOf = (def, p, q, run) => ({ def, p, q, run: run || null, play, layer, reserve: play.reserve || null });

  function partnerOk(def, p, q, ctx) {
    if (!q || q === p || !E.inPlay(q) || !E.inPlay(p) || q.down) return false;
    if (layer.styleOf(q)?.id !== def.partner.style) return false;
    if (def.team === 'same' ? !E.sameTeam(p, q) : E.sameTeam(p, q)) return false;
    if (def.partner.ability) {
      const running = layer.abilities.running(q).some((r) => r.ab.id === def.partner.ability);
      const t = recent.get(q)?.get(def.partner.ability);
      if (!running && !(t != null && now() - t <= def.window + 1e-9)) return false;
    }
    if (def.partner.state && !def.partner.state(q, ctx)) return false;
    if (def.ball === 'initiator' && !p.ball) return false;
    if (def.ball === 'partner' && !q.ball) return false;
    if (def.court) { const r = def.court(p, q, ctx); if (r) return false; }
    if (def.eligible && !def.eligible(p, q, ctx)) return false;
    return true;
  }
  function find(p, abilityId) {
    if (!p || !REACTIONS.size) return null;
    if (layer.styleOf(p) == null) return null;
    for (const def of REACTIONS.values()) {
      if (def.initiator.ability !== abilityId) continue;
      if (def.initiator.style && layer.styleOf(p)?.id !== def.initiator.style && !layer.abilities.running(p).some((r) => r.ab.id === abilityId && r.borrowed)) continue;
      if (reactionAvailable(def)) continue;
      for (const q of world.athletes) {
        const ctx = ctxOf(def, p, q, null);
        if (partnerOk(def, p, q, ctx)) return { def, q };
      }
    }
    return null;
  }
  const ownCd = (id, p) => { const c = getAbility(id)?.cooldown; try { return typeof c === 'function' ? +c({ p, layer }) || 0 : +c || 0; } catch { return 0; } };
  const reserved = new Map();          // athlete -> R (a fired reaction's reservation)
  function fire(def, p, q, run) {
    const ctx = ctxOf(def, p, q, run);
    if (def.reserve && play.reserve?.take) {
      const o = def.reserve === true ? {} : def.reserve;
      const t = play.reserve.take({ by: p, who: [q], ball: o.ball !== false && !!p.ball, kind: o.kind || 'reaction', prio: o.prio ?? 3, dur: o.dur ?? Infinity,
        allow: o.allow || [], allowAbilities: [def.initiator.ability, def.partner.ability].filter(Boolean), cancelOn: ['stun', 'leave', 'dead', 'score'],
        onEnd: () => { for (const [k, R] of [...reserved]) if (R === t.R) reserved.delete(k); } });
      if (!t.ok) { play.emit('reaction:refused', { who: p, partner: q, id: def.id, reason: t.reason }); return null; }
      ctx.R = t.R; reserved.set(p, t.R); reserved.set(q, t.R);
    }
    let result = null;
    try { result = def.onTrigger ? def.onTrigger(ctx) : true; } catch (e) { play.report(e, `reaction ${def.id}`); result = null; }
    const cd = def.cooldowns || {};
    if (cd.initiator != null) layer.abilities.startCooldown(p, def.initiator.ability, cd.initiator === 'own' ? ownCd(def.initiator.ability, p) : cd.initiator);
    if (cd.partner != null && def.partner.ability) layer.abilities.startCooldown(q, def.partner.ability, cd.partner === 'own' ? ownCd(def.partner.ability, q) : cd.partner);
    log.push({ t: now(), id: def.id, who: p, partner: q }); if (log.length > 32) log.shift();
    play.emit(EV.REACTION, { who: p, partner: q, id: def.id, result });
    return { def, q, result };
  }
  function trigger(p, abilityId, run = null) { const f = find(p, abilityId); return f ? fire(f.def, p, f.q, run) : null; }
  // ---------------------------------------------------------------- the hand-off (directive 10)
  const pending = [];
  function handoff(ctx, { window = 3 } = {}) {
    if (!ctx?.p || !ctx.q) return false;
    pending.push({ ctx, t1: now() + window });
    return true;
  }
  function settle(H, why) {
    const i = pending.indexOf(H); if (i >= 0) pending.splice(i, 1);
    const { ctx } = H;
    if (why !== 'caught') { if (ctx.R?.state === 'live') ctx.R.cancel('reaction ' + why); play.emit('reaction:end', { who: ctx.p, partner: ctx.q, id: ctx.def.id, why }); return; }
    if (ctx.R?.state === 'live') ctx.R.end('caught');
    play.emit('reaction:catch', { who: ctx.q, from: ctx.p, id: ctx.def.id });
    if (ctx.def.unblockable) play.block?.unblockable?.(ctx.q, { by: 'all', dur: ctx.def.unblockable, source: ctx.def.id });
    const fin = FINISHERS.get(ctx.def.id);
    let r = null;
    try { r = fin ? fin(ctx) : defaultFinish(ctx); } catch (e) { play.report(e, `reaction ${ctx.def.id} finish`); }
    play.emit('reaction:end', { who: ctx.p, partner: ctx.q, id: ctx.def.id, why: 'finished', result: r ?? null });
  }
  // the default finish: the partner's own running partner move ends, and he takes the oop dunk (finish.alleyOop)
  function defaultFinish(ctx) {
    const q = ctx.q, id = ctx.def.partner.ability;
    if (id) for (const run of layer.abilities.running(q)) if (run.ab.id === id) layer.abilities.cancelRun?.(run, 'reaction');
    play.actions.end?.(q, 'reaction', 'catch');
    return play.finish?.alleyOop?.(q, { ability: true, kind: 'dunk' }) ?? null;
  }
  const auto = (phase) => (e) => {
    if (!REACTIONS.size || !e.who || !e.ab) return;
    for (const def of REACTIONS.values()) {
      if (def.on !== phase || def.initiator.ability !== e.ab.id) continue;
      const f = find(e.who, e.ab.id);
      if (f && f.def === def) { fire(def, e.who, f.q, e.run); return; }
    }
  };
  const offs = [
    bus.on('ability:start', (e) => { if (e.who && e.ab) { let m = recent.get(e.who); if (!m) recent.set(e.who, (m = new Map())); m.set(e.ab.id, now()); } }),
    bus.on('ability:start', auto('start')),
    bus.on('ability:commit', auto('commit')),
    bus.on(EV.PASS_CATCH, (e) => { for (const H of [...pending]) if (e.from === H.ctx.p) settle(H, e.who === H.ctx.q ? 'caught' : 'intercepted'); }),
    bus.on(EV.TRANSFER, (e) => { for (const H of [...pending]) if (e.who && e.who !== H.ctx.q && e.how !== 'catch') settle(H, 'intercepted'); }),
    bus.on(EV.LOOSE, () => { for (const H of [...pending]) settle(H, 'loose'); }),
  ];
  const offStep = play.resolve.register('custom', 'reactions.step', () => (pending.length ? [{ by: null, d: 0, kind: 'reactionStep', apply: () => {
    for (const H of [...pending]) { if (!E.isLive()) settle(H, 'dead'); else if (now() > H.t1 + 1e-9) settle(H, 'time'); else if (!E.inPlay(H.ctx.q) || !E.inPlay(H.ctx.p)) settle(H, 'leave'); }
    return false;
  } }] : null));
  return {
    find, trigger, log, handoff,
    reservationOf: (p) => { const R = reserved.get(p); return R && R.state === 'live' ? R : null; },
    pending: () => pending.map((H) => ({ id: H.ctx.def.id, p: H.ctx.p, q: H.ctx.q, t1: H.t1 })),
    // the reactions p's HUD may show: available, and a teammate of p wears the partner Style
    advertised(p) {
      const out = [];
      for (const def of REACTIONS.values()) {
        if (reactionAvailable(def) || layer.styleOf(p)?.id !== def.initiator.style) continue;
        if (world.athletes.some((q) => q !== p && layer.styleOf(q)?.id === def.partner.style && (def.team === 'same' ? E.sameTeam(p, q) : !E.sameTeam(p, q)))) out.push(def);
      }
      return out;
    },
    reset() { recent.clear(); log.length = 0; pending.length = 0; reserved.clear(); },
    dispose() { for (const o of offs) o(); offStep(); recent.clear(); pending.length = 0; reserved.clear(); },
  };
}
