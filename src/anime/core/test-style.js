// The framework's own test Style (id 'test', hidden: never shown to players). It exists to prove core/ works end to
// end with the real engine, and doubles as a worked example for the Style agents (docs/anime/core.md):
//   a1  test.steal    transfer steal on the ball carrier (recipe A), resolves mid-'active'; on success unlocks...
//       test.dash     ...a follow-up dash for 4 s that resets test.steal's cooldown when used
//   a2  test.shot     a guaranteed jumper (engine.launchExact) - still blockable
//   awakened (needs the ball; 20 s or until test.finale is spent):
//   a1  test.knock    knock the ball loose (recipe B)
//   a2  test.stun     a standing stun on the nearest opponent
//   a3  test.finale   ONE use: knock the nearest opponent down for 2 s
//   zone test.zone    rolls blue (you faster) / yellow (them slower) / gold (both) once, kept for 10 s
import { registerStyle, registerZone } from './style.js';
import { registerAbility } from './ability.js';

export const TEST_STYLE = 'test';

registerAbility({
  id: 'test.steal', name: 'TEST STEAL', kind: 'base', cooldown: 4,
  requires: { ball: 'none' }, target: { kind: 'ballCarrier', range: 7 },
  phases: [['anticipation', 0.1], ['active', 0.2], ['recovery', 0.15]], commitAt: 'active', resolveAt: { phase: 'active', at: 0.5 },
  resolve(ctx) { const r = ctx.engine.steal(ctx.target.who, ctx.p); return r.ok ? { ok: true } : { ok: false, reason: r.reason }; },
  cancelOn: ['stun'], followups: { ok: 'test.dash' }, followupWindow: 4,
});
registerAbility({
  id: 'test.dash', name: 'TEST DASH', kind: 'followup', cooldown: 1, resets: ['test.steal'],
  target: { kind: 'direction' },
  phases: [['active', 0.3], ['recovery', 0.1]], commitAt: 'active', resolveAt: { phase: 'active', at: 0 },
  enter: { active(ctx) { const r = ctx.engine.drive(ctx.p, { dir: ctx.target.dir, speed: 32, dur: 0.3 }); ctx.data.drive = r.ok ? r.handle : null; } },
  end(ctx) { ctx.data.drive?.stop('ability end'); },
});
registerAbility({
  id: 'test.shot', name: 'TEST SHOT', kind: 'base', cooldown: 8,
  requires: { ball: 'own' }, target: { kind: 'opposingBasket' },
  phases: [['windup', 0.1], ['active', 0.05]], commitAt: 'windup', resolveAt: { phase: 'active', at: 0 },
  resolve(ctx) { const r = ctx.engine.launchExact(ctx.p, ctx.target.hoop); return r.ok ? { ok: true } : { ok: false, reason: r.reason }; },
  cancelOn: ['stun', 'ballLost'],
});
registerAbility({
  id: 'test.knock', name: 'TEST KNOCK', kind: 'awakened', cooldown: 3,
  requires: { ball: 'none' }, target: { kind: 'ballCarrier', range: 6 },
  phases: [['windup', 0.12], ['active', 0.1], ['recovery', 0.2]], commitAt: 'active', resolveAt: { phase: 'active', at: 0.5 },
  resolve(ctx) { const r = ctx.engine.knockLoose(ctx.target.who, ctx.p); return r.ok ? { ok: true } : { ok: false, reason: r.reason }; },
});
registerAbility({
  id: 'test.stun', name: 'TEST STUN', kind: 'awakened', cooldown: 5,
  target: { kind: 'nearestOpponent', range: 10 },
  phases: [['windup', 0.15], ['active', 0.1]], commitAt: 'active', resolveAt: { phase: 'active', at: 0 },
  resolve(ctx) { return ctx.engine.stun(ctx.target.who, 1.2, { by: ctx.p, source: ctx.ab.id }) ? { ok: true } : { ok: false, reason: 'resisted' }; },
});
registerAbility({
  id: 'test.finale', name: 'TEST FINALE', kind: 'ultimate', cooldown: 0, uses: 1,
  target: { kind: 'nearestOpponent', range: 14 },
  phases: [['windup', 0.3], ['active', 0.2], ['recovery', 0.3]], commitAt: 'windup', resolveAt: { phase: 'active', at: 0.5 },
  resolve(ctx) { return ctx.engine.knockdown(ctx.target.who, 2.0, null, { by: ctx.p, source: ctx.ab.id }) ? { ok: true } : { ok: false, reason: 'resisted' }; },
});

registerZone({
  id: 'test.zone', name: 'TEST ZONE', style: TEST_STYLE, dur: 10,
  outcomes: { blue: 6, yellow: 3, gold: 1 }, outcomeNames: { blue: 'BLUE', yellow: 'YELLOW', gold: 'GOLD' },
  start(ctx) {
    const o = ctx.outcome, left = ctx.left;
    if (o === 'blue' || o === 'gold') ctx.apply(ctx.p, { id: 'test.zone.fast', name: 'FAST', cat: 'buff', family: 'speed', caps: { runSpeed: { mul: 1.15 } }, dur: left });
    if (o === 'yellow' || o === 'gold') for (const q of ctx.engine.opponentsOf(ctx.p)) ctx.apply(q, { id: 'test.zone.slow', name: 'SLOW', cat: 'slow', family: 'speed', caps: { runSpeed: { mul: 0.85 } }, dur: left });
  },
});

registerStyle({
  id: TEST_STYLE, name: 'TEST', title: 'Framework test', rarity: 'common', hidden: true,
  palette: { main: '#9aa0c8', awaken: '#ffd34d', zone: '#7fd6ff' },
  passive: { caps: { runSpeed: { mul: 1.02 } } },
  slots: { a1: 'test.steal', a2: 'test.shot' },
  awakening: { id: 'test.awaken', name: 'TEST AWAKEN', requires: { ball: 'own' }, dur: 20, slots: { a1: 'test.knock', a2: 'test.stun', a3: 'test.finale' }, cine: 'test.awaken' },
  zones: ['test.zone'],
});
