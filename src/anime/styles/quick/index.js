// QUICK - speed, sustained (request 11 §12; docs/anime/quick.md). Gameplay only: registers the Style, its abilities and
// its Zone on import, headless-safe. install(anime) loads the presentation (fx.js, sfx.js, cine.js, live.js: the live
// Awakening cinematic and the ultimate overlay are registered from there, page only).
//
//   C  quick.dash    DASH: without the ball, a long steerable run (~a quarter of the court): the stick bends it within
//                    a turn rate, so the path curves; it ignores movement debuffs (its speed is set, a slow can't touch
//                    it) and raises his block range for the dash and a moment after (a jump mid-dash is a real block
//                    attempt: the jump ends the dash, its momentum carries). Never needs a target; it can go nowhere.
//   V  quick.boost   BOOST: 3 s of faster running, with or without the ball; he keeps full control. Refused while a
//                    movement debuff is on him, and it stops working if one lands.
//   G  LET ME BE SPEED   the Awakening (no condition) - B Speed, one use
//   B  quick.speed   SPEED: 20 s of a large speed boost (stacks with Boost) and an automatic dribble: a real steal
//                    attempt at him (an ordinary steal pressed, or a steal ability started, within reach) opens dribble
//                    frames on his handle - the steal meets them and the stealer's ankles break. One per attempt, never
//                    every frame.
//   T  quick.sprinter    SPRINTER: slightly faster running, with and without the ball.
//
// Outcomes through the play layer only (play.move dashes, play.protect windows, statuses on the athlete modifier);
// 'quick:*' bus events with exact positions; nothing is rolled. With the play layer off, Dash runs on the engine's
// drive, Boost and Speed are statuses (Speed's automatic dribble needs the play layer and is simply absent there).
import { registerStyle, registerZone } from '../../core/style.js';
import { registerAbility } from '../../core/ability.js';
import { ACT, EV, PROT_KIND } from '../../play/contracts.js';
import { ID, PALETTE, DASH, BOOST, AWAKEN, SPEED, SPRINTER, PLAY, STATUS } from './config.js';
import { playOf, slotId } from './play.js';
import { unit, D2, at, r2, fwdOf, wrap, turnToward, slowed } from './court.js';
import { ICONS } from './icons.js';
import { AI } from './ai.js';
import { moveBusy } from '../../core/moves.js';

const eidOf = (ctx, move) => `quick.${move}@${ctx.p.anime?.key ?? ctx.p.name}@${Math.round(ctx.layer.now() * 120)}`;
const isHuman = (ctx) => { const pl = playOf(ctx.layer); return pl ? !!pl.input?.isHuman?.(ctx.p) : !!ctx.p.isPlayer; };
// the human's raw stick (the gate keeps it while a dash drives the body), null when neutral
function stickOf(ctx) {
  const g = ctx.layer.gate, d = g?.stick ? g.stick(ctx.p) : g?.rawInput?.(ctx.p)?.dir;
  return d && Math.hypot(d.x, d.y) > 0.1 ? unit(d.x, d.y) : null;
}
function leg(ctx, { dir, speed, dur, face = undefined }) {
  const pl = playOf(ctx.layer), p = ctx.p;
  const r = pl ? pl.move.dash(p, { dir, speed, dur, ball: 'carry', face, act: slotId(ctx.ab.id) }) : ctx.engine.drive(p, { dir, speed, dur, ball: 'carry' });
  return r?.ok ? r.handle : null;
}
function stopLeg(ctx, why) { const h = ctx.data.leg; ctx.data.leg = null; if (h && !h.done) h.stop?.(why); }
const speedCaps = (k, pl) => (pl ? { runSpeed: { mul: k }, 'pp.move.run': { mul: k }, 'pp.move.ballRun': { mul: k } } : { runSpeed: { mul: k } });

// ================================================================ C (no ball): DASH
// where the dash wants to go now: a human's stick (else straight on), the AI's intent (a point or a direction)
function dashWant(ctx) {
  const p = ctx.p, D = ctx.data;
  if (isHuman(ctx)) { const s = stickOf(ctx); return s ? Math.atan2(s.y, s.x) : D.heading; }
  const to = D.to;
  if (to) { const d = D2(to, p.pos); return d > 1.5 ? Math.atan2(to.y - p.pos.y, to.x - p.pos.x) : D.heading; }
  return D.aimDir != null ? D.aimDir : D.heading;
}
function dashLeg(ctx, left) {
  const p = ctx.p, D = ctx.data, E = ctx.engine, dir = fwdOf(D.heading);
  const ahead = E.clampToBounds(p.pos.x + dir.x * DASH.speed * left, p.pos.y + dir.y * DASH.speed * left, DASH.margin);
  if (D2(ahead, p.pos) < 0.3) return false;
  stopLeg(ctx, 'steer');
  D.leg = leg(ctx, { dir, speed: DASH.speed, dur: left + 0.04, face: D.heading });
  return !!D.leg;
}
registerAbility({
  id: 'quick.dash', name: 'DASH', kind: 'base', cooldown: DASH.cooldown, icon: ICONS.dash,
  ai: { cat: 'move', risk: 0.1, dist: DASH.speed * DASH.dur },
  desc: 'Without the ball: a long dash you steer. Movement debuffs can\'t slow it, and it raises your block range - jump to block.',
  requires: { ball: 'none' },
  target: { kind: 'none' },
  phases: [['lean', DASH.lean], ['dash', DASH.dur], ['settle', DASH.settle]],
  commitAt: 'lean', resolveAt: { phase: 'dash', at: 0 },
  cancelOn: ['stun', 'dead'],
  interruptible: true,
  whiff: 'full',
  copy: { ok: true, why: 'works alone: a steered dash of the borrower', followups: 'none' },
  check(ctx) {
    const p = ctx.p;
    if (moveBusy(p)) return 'busy';
    if (!p.grounded && (p.z || 0) > 0.2) return 'in air';
    return null;
  },
  start(ctx) {
    const p = ctx.p, D = ctx.data, I = ctx.intent || {};
    D.eid = eidOf(ctx, 'dash');
    D.to = I.to && typeof I.to.x === 'number' ? { x: I.to.x, y: I.to.y } : null;
    D.aimDir = I.dir && (I.dir.x || I.dir.y) ? Math.atan2(I.dir.y, I.dir.x) : null;
    const s = isHuman(ctx) ? stickOf(ctx) : null;
    D.heading = s ? Math.atan2(s.y, s.x) : D.aimDir != null ? D.aimDir : D.to ? Math.atan2(D.to.y - p.pos.y, D.to.x - p.pos.x) : (p.facing || 0);
    // the block bonus: the dash and a moment after (a jump at its end still counts)
    ctx.apply(p, { id: STATUS.dashBlock, cat: 'buff', family: STATUS.dashBlock, caps: { 'pp.block.r': { add: DASH.blockAdd } }, dur: DASH.lean + DASH.dur + DASH.settle + DASH.blockTail, show: false });
    playOf(ctx.layer)?.move.script(p, null);
    ctx.emit('quick:dash', { stage: 'lean', at: at(p), heading: D.heading, eid: D.eid });
  },
  resolve(ctx) {
    const p = ctx.p, D = ctx.data;
    if (isHuman(ctx)) D.heading = dashWant(ctx);              // (the AI's first heading is its intent's dir; it bends from there)
    D.sinceSteer = 0; D.turned = 0;
    if (!dashLeg(ctx, DASH.dur)) { ctx.emit('quick:dash', { stage: 'edge', at: at(p), eid: D.eid }); return { ok: false, reason: 'edge' }; }
    ctx.emit('quick:dash', { stage: 'dash', at: at(p), heading: D.heading, eid: D.eid });
    return { ok: true, result: { heading: r2(D.heading) } };
  },
  step(ctx, h) {
    const p = ctx.p, D = ctx.data, pl = playOf(ctx.layer);
    if (ctx.phase !== 'dash' || D.jumped) return;
    // a real jump started mid-dash (its own block window, with the dash's block bonus): the run lets the body go
    if ((pl && pl.actions.is?.(p, ACT.JUMP)) || (!p.grounded && (p.z || 0) > 0.2)) {
      D.jumped = true; stopLeg(ctx, 'jump');
      ctx.emit('quick:dash', { stage: 'jump', at: at(p), eid: D.eid });
      ctx.next(); return;
    }
    // the ball came to him (a loose ball run down): the dash is done
    if (p.ball) { ctx.emit('quick:dash', { stage: 'caught', at: at(p), eid: D.eid }); ctx.next(); return; }
    D.sinceSteer += h;
    const left = DASH.dur - ctx.phaseT;
    if (D.leg && D.leg.done && ctx.phaseT > 0.05) { ctx.next(); return; }      // at the legal edge: he settles there
    if (D.sinceSteer + 1e-9 < DASH.seg || left < 0.04) return;
    const nh = turnToward(D.heading, dashWant(ctx), DASH.turnRate * D.sinceSteer);
    D.sinceSteer = 0;
    const dh = Math.abs(wrap(nh - D.heading));
    if (dh <= 0.015) return;
    D.heading = nh; D.turned += dh;
    if (!dashLeg(ctx, left)) { ctx.next(); return; }
    if (D.turned > 0.5) { D.turned = 0; ctx.emit('quick:dash', { stage: 'turn', at: at(p), heading: nh, eid: D.eid }); }
  },
  enter: {
    // the controlled stop: the momentum bleeds (never a dead stop)
    settle(ctx) {
      const p = ctx.p, D = ctx.data;
      stopLeg(ctx, 'settle');
      if (!D.jumped) { p.vel.x *= 0.55; p.vel.y *= 0.55; }
      ctx.emit('quick:dash', { stage: 'settle', at: at(p), jumped: !!D.jumped, eid: D.eid });
    },
  },
  end(ctx) { stopLeg(ctx, 'ability end'); ctx.emit('quick:dash', { stage: 'end', at: at(ctx.p), eid: ctx.data.eid }); },
});

// ================================================================ V: BOOST
registerAbility({
  id: 'quick.boost', name: 'BOOST', kind: 'base', cooldown: BOOST.cooldown, icon: ICONS.boost,
  ai: { cat: 'move', risk: 0.05, dist: 0 },
  desc: 'With or without the ball: 3 seconds of faster running. You keep full control. Not while slowed.',
  requires: {},
  target: { kind: 'none' },
  phases: [['burst', BOOST.burst]],
  commitAt: 'burst', resolveAt: { phase: 'burst', at: 0 },
  cancelOn: ['stun', 'dead'],
  interruptible: true,
  copy: { ok: true, why: 'works alone: a speed status on the borrower', followups: 'none' },
  check(ctx) { return slowed(ctx.p) ? BOOST.slowed : null; },
  resolve(ctx) {
    const p = ctx.p, pl = playOf(ctx.layer), eid = eidOf(ctx, 'boost');
    ctx.apply(p, {
      id: STATUS.boost, name: 'BOOST', cat: 'buff', family: BOOST.family, caps: speedCaps(BOOST.speed, pl), dur: BOOST.dur, show: true, stack: 'replace',
      // it doesn't work under a movement debuff: a slow landing on him ends it
      step: (s, q, h, L) => { if (slowed(q)) L.status.remove(q, STATUS.boost, 'slowed'); },
      end: (s, q, why, L) => L.bus.emit('quick:boost', { who: q, stage: 'off', why, at: at(q), eid }),
    });
    ctx.emit('quick:boost', { stage: 'on', at: at(p), dir: fwdOf(p.facing || 0), ball: !!p.ball, eid });
    return { ok: true };
  },
});

// ================================================================ B (awakened): SPEED
function autoDribble(ctx, q, win, how) {
  const p = ctx.p, D = ctx.data, pl = playOf(ctx.layer), now = ctx.layer.now();
  if (!pl || !p.ball || !q || q === p || ctx.engine.sameTeam(q, p) || !ctx.status.has(p, STATUS.speed)) return false;
  if (D.lastAuto != null && now - D.lastAuto < SPEED.every - 1e-9) return false;
  D.lastAuto = now; D.autos = (D.autos || 0) + 1;
  const source = `quick.speed#auto${D.autos}@${D.eid}`;
  for (const w of PLAY.autoDribble) pl.protect.open(p, w.cat, { dur: win, kind: PROT_KIND.DRIBBLE, source, act: 'quick.speed' });
  D.sources.push(source);
  const side = Math.sign((q.pos.x - p.pos.x) * -Math.sin(p.facing || 0) + (q.pos.y - p.pos.y) * Math.cos(p.facing || 0)) || 1;
  ctx.emit('quick:speed', { stage: 'evade', at: at(p), victim: q, how, side: -side, n: D.autos, eid: D.eid });
  return true;
}
registerAbility({
  id: 'quick.speed', name: 'SPEED', kind: 'awakened', cooldown: 0, uses: SPEED.uses, icon: ICONS.speed,
  ai: { cat: 'move', risk: 0.05, dist: 0 },
  desc: 'Once per Awakening: 20 seconds of real speed (stacks with Boost), and steal attempts at you meet an automatic dribble.',
  requires: { awakened: true },
  target: { kind: 'none' },
  phases: [['burst', SPEED.burst], ['run', SPEED.dur]],
  commitAt: 'burst', resolveAt: { phase: 'burst', at: 0 },
  cancelOn: ['dead'],
  interruptible: false,
  copy: { ok: false, why: "a once-per-Awakening state tied to Quick's Awakening" },
  resolve(ctx) {
    const p = ctx.p, D = ctx.data, pl = playOf(ctx.layer);
    D.eid = eidOf(ctx, 'speed'); D.sources = [];
    ctx.apply(p, { id: STATUS.speed, name: 'SPEED', cat: 'buff', family: SPEED.family, caps: speedCaps(SPEED.speed, pl), dur: SPEED.burst + SPEED.dur, show: true, endWith: true });
    if (pl) {
      // a real steal attempt at him: the ordinary steal pressed, or an opponent's steal ability started, in reach
      const offA = ctx.bus.on(EV.ACT_START, (e) => {
        if (e.act !== ACT.STEAL || !e.who || !p.ball || D2(e.who.pos, p.pos) > SPEED.reach) return;
        autoDribble(ctx, e.who, SPEED.win, 'steal');
      });
      const offB = ctx.bus.on('ability:start', (e) => {
        if (!e.who || e.ab?.ai?.cat !== 'steal' || !p.ball || D2(e.who.pos, p.pos) > Math.max(SPEED.reach, e.ab.ai.dist || 0)) return;
        autoDribble(ctx, e.who, SPEED.winAbility, 'ability');
      });
      ctx.onEnd(offA); ctx.onEnd(offB);
      ctx.onEnd(() => { for (const s of D.sources) playOf(ctx.layer)?.protect.closeSource(p, s, 'speed end'); });
    }
    ctx.emit('quick:speed', { stage: 'on', at: at(p), eid: D.eid });
    return { ok: true };
  },
  enter: { run(ctx) { ctx.free(); } },
  step(ctx) { if (ctx.phase === 'run' && !ctx.status.has(ctx.p, STATUS.speed)) ctx.next(); },
  end(ctx) { ctx.layer.status.remove(ctx.p, STATUS.speed, 'speed end'); ctx.emit('quick:speed', { stage: 'off', at: at(ctx.p), eid: ctx.data.eid }); },
});

// ================================================================ (T) Zone SPRINTER
registerZone({
  id: 'quick.sprinter', name: 'SPRINTER', style: ID, dur: SPRINTER.dur,
  blurb: 'Slightly faster, with and without the ball.',
  components: [{ id: 'speed', kind: 'general', tag: 'movement', text: 'Slightly faster running with and without the ball' }],
  start(ctx) {
    const p = ctx.p;
    ctx.apply(p, { id: STATUS.sprinter, cat: 'buff', family: SPRINTER.family, caps: speedCaps(SPRINTER.speed, playOf(ctx.layer)), dur: ctx.left, show: false });
    ctx.emit('quick:zone', { stage: 'on', zone: 'quick.sprinter', at: at(p) });
  },
  end(ctx) {
    const p = ctx.p;
    ctx.layer.status.remove(p, STATUS.sprinter, 'zone end');
    ctx.layer.bus.emit('quick:zone', { who: p, stage: 'off', zone: 'quick.sprinter', at: at(p) });
  },
});

// ================================================================ the Style
registerStyle({
  id: ID, name: 'QUICK', title: 'I Am Speed', rarity: 'rare',
  desc: 'A center built on raw speed (Basketball: Zero Quick). "I AM SPEEEEEEEEEEEEED."',
  blurb: 'A long dash you steer, a burst of speed on demand, and an Awakening that makes you untouchable on the run.',
  palette: PALETTE,
  passive: null,
  slots: { a1: 'quick.dash', a2: 'quick.boost' },
  moves: [['C', 'DASH (without the ball)'], ['V', 'BOOST'], ['G', AWAKEN.name], ['B', 'SPEED (awakened)'], ['T', 'SPRINTER']],
  zoneInfo: [{ id: 'quick.sprinter', name: 'SPRINTER', blurb: 'Slightly faster, with and without the ball.' }],
  zones: ['quick.sprinter'],
  awakening: {
    id: 'quick.awaken', name: AWAKEN.name, requires: AWAKEN.requiresBall ? { ball: 'own' } : null, dur: AWAKEN.dur, endOnSpent: AWAKEN.endOnSpent,
    slots: { a1: 'quick.dash', a2: 'quick.boost', a3: 'quick.speed' }, cine: AWAKEN.cine, hold: AWAKEN.hold,
    start(ctx) { ctx.emit('quick:awaken', { stage: 'start', at: at(ctx.p) }); },
    end(ctx, why) { ctx.emit('quick:awaken', { stage: 'end', at: at(ctx.p), why }); },
  },
  ai: AI,
});

export async function install(anime) {
  const [{ installFx }, { installSfx }, { installCine }, { registerLive }] = await Promise.all([import('./fx.js'), import('./sfx.js'), import('./cine.js'), import('./live.js')]);
  registerLive(anime);
  installSfx(anime);
  installCine(anime);
  return installFx(anime);
}
export { AI };
