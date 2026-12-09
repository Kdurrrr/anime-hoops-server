// EMPEROR - the court's ruler (directive 08 s.5; docs/anime/emperor.md). Gameplay only: registers the Style, its
// abilities, its chain and its Zone on import, headless-safe (no DOM, no canvas). install(anime) loads the
// presentation (fx.js, sfx.js, cine.js) on the page. Reference: the Emperor Rework (Basketball: Zero, 2026-08-01).
//
//   C  (ball)   emperor.dribble       Emperor's Dribble: a backward evasive dribble that ankle-breaks the defender
//                                     he confronts (stage 1 of the chain)
//   C   >       emperor.drive         Emperor Drive: a feint left (a false afterimage), the real drive right (stage 2)
//   C   >       emperor.fade          Emperor's Fade: forward, a flash-step back, a fadeaway with no release error -
//                                     only if the Drive ended near the 3-point line (stage 3); 70 s at the chain's end
//   V  (ball)   emperor.ultimatePass  a powerful pass (ordinary interceptions refused); the receiver gains Zone; C / V
//                                     become Forced Shot / Ultimate Layup, tied to that pass and that catch
//   C   >       emperor.forcedShot    the receiver is made to shoot (aim-assisted, facing the hoop or it flops; hard to
//                                     block - a block stuns Emperor)
//   V   >       emperor.ultimateLayup the receiver gives it straight back (a protected pass) and Emperor lays it in
//   V  (none)   emperor.reach         Emperor's Reach: a 7 s stance with i-frames that catches the shots and dunks of
//                                     the ball handler he is looking at; a catch unlocks Nutmeg
//   V   >       emperor.nutmeg        through the legs and past
//   G           KING OF THE COURT     the Awakening (needs the ball)
//   B  (none)   emperor.defense       Emperor's Defense (once per Awakening): the sphere (the target's shots and passes
//                                     die inside it) or, with a driver in his paint, a guaranteed steal -> Nutmeg
//   B  (ball)   emperor.emperor       "Emperor." (once per Awakening): past up to three defenders, the scoop, scored once
//   T           emperor.vision        Emperor Vision: 25 % miss on the ordinary shots of opponents near him (rolled
//                                     once per shot), +1 dribble, no ankle breaks, his team dribbles faster
//
// Presentation hooks: every ability emits 'emperor:*' bus events with exact positions (fx.js draws from them);
// gameplay never waits for or reads them. With the play layer on (?play=1) the same abilities use the shared
// interfaces (play.js): the action slot, play.move.dash / blink, play.dribble.evade, play.ankle, play.shoot, play.pass
// with categories, play.reserve, play.block stances / volumes, play.ball. With it off, the engine adapter.
import { registerStyle, registerZone } from '../../core/style.js';
import { registerAbility, registerChain } from '../../core/ability.js';
import { ID, PALETTE, CHAIN, DRIBBLE, DRIVE, FADE, UPASS, FORCED, ULAYUP, REACH, NUTMEG, AWAKEN, DEFENSE, ULT, VISION, PLAY, FORCE, COPY } from './config.js';
import { playOf, slotBusy, occupy, release, drive, blink, ankle, universalShot, directorReserve, SURE, FLOP, FLOP_CAPS, ACT, PROT } from './play.js';
import { unit, fwdOf, rgtOf, angleBetween, dist, at, rimOf, threeLineDist, looksAt, opponentsInFront, pickTeammate, inPaint } from './court.js';
import { CAUSE, EV, PASS_CAT } from '../../play/contracts.js';
import { registerGuardRule } from '../../play/guard.js';

// (q14-protect3, n13: a Style's take of a grounded holder respects his ability-steal frames - Emperor's Defense's paint
// steal is the documented exception, "takes the ball, guaranteed ... through dribble frames" (docs/anime/emperor.md):
// its own attack id, with a 'pass' row for those frames in the guard matrix, so play.contest lets it through and nothing
// else)
registerGuardRule('emperor.defense', PROT.STEAL_ABILITY, 'pass');
import { SHOOT_EV, launch, flightTime } from '../../play/shoot.js';
import { ppMods } from '../../parity/index.js';
import { directorFor } from '../../anim/timeline.js';
import { multiDefenderUltimate, EMPEROR_SEGMENTS } from '../../anim/templates.js';
import { ICONS } from './icons.js';
import { AI, COUNTER, PERSONALITY } from './ai.js';
import { moveBusy } from '../../core/moves.js';

const stop = (ctx, k = 'drive', why = 'phase') => { const d = ctx.data[k]; if (d && !d.done) d.stop?.(why); ctx.data[k] = null; };
const on = (ctx, type, fn) => { const off = ctx.layer.bus.on(type, fn); ctx.onEnd(off); return off; };
const hoopOf = (ctx, p = ctx.p) => ctx.engine.attackHoop(p);
const STAND = (p) => p.grounded !== false;

// ================================================================ C: the chain
// ---------------------------------------------------------------- stage 1: Emperor's Dribble
function confronted(ctx) {
  const p = ctx.p;
  return opponentsInFront(p, ctx.engine, ctx.status, { R: DRIBBLE.range, cone: DRIBBLE.cone, needFacing: DRIBBLE.facing })[0]?.q || null;
}
// the backward dribble stays on the court: straight back if the landing (plus the run-out) is inside the lines, else
// the nearest angle off it that is, else as far straight back as the lines allow (QA: giant-emperor seed 952 - a
// straight-back dribble from near the sideline carried him out of bounds; the dead ball then stalled the match)
function backRoute(ctx, p, back) {
  const E = ctx.engine, L = DRIBBLE.backDist + DRIBBLE.runOut, m = -DRIBBLE.lineMargin;
  const ok = (d, l) => E.inCourt(p.pos.x + d.x * l, p.pos.y + d.y * l, m);
  for (const a of [0, 0.45, -0.45, 0.9, -0.9]) {
    const c = Math.cos(a), s = Math.sin(a), d = { x: back.x * c - back.y * s, y: back.x * s + back.y * c };
    if (ok(d, L)) return { dir: d, dist: DRIBBLE.backDist };
  }
  let l = DRIBBLE.backDist;
  while (l > 1 && !ok(back, l + DRIBBLE.runOut)) l -= 0.5;
  return { dir: back, dist: Math.max(1, l) };
}
registerAbility({
  id: 'emperor.dribble', name: "EMPEROR'S DRIBBLE", kind: 'base', cooldown: CHAIN.cooldown, icon: ICONS.dribble,
  ai: { cat: 'move', risk: 0.2, dist: DRIBBLE.backDist },
  desc: 'A backward dribble that breaks the ankles of the defender in front of you. Then: Emperor Drive.',
  requires: { ball: 'own', airborne: false },
  target: { kind: 'none' },
  phases: [['set', DRIBBLE.set], ['eye', DRIBBLE.eye], ['back', DRIBBLE.back], ['brk', DRIBBLE.brk], ['settle', DRIBBLE.settle]],
  commitAt: 'eye', resolveAt: { phase: 'brk', at: 0 },
  cancelOn: ['stun', 'ballLost', 'dead'],
  whiff: 'refund',
  copy: COPY['emperor.dribble'],
  // (official toast: a defender must be close - kept; a press a moment early waits for him: directive 09 §16.3)
  acquire: { window: DRIBBLE.acquireWindow, reasons: ['Enemy player must be close to you!'] },
  check(ctx) {
    const p = ctx.p;
    if (moveBusy(p) && !playOf(ctx.layer)) return 'busy';
    if (!confronted(ctx)) return 'Enemy player must be close to you!';
    return slotBusy(ctx);
  },
  start(ctx) {
    const p = ctx.p, q = confronted(ctx);
    ctx.data.victim = q; ctx.data.from = at(p);
    ctx.data.back = unit(p.pos.x - q.pos.x, p.pos.y - q.pos.y);
    ctx.data.route = backRoute(ctx, p, ctx.data.back);
    // (play layer: the slot for the compression and the eye; the backward dribble is the universal evasive one)
    occupy(ctx, [['set', DRIBBLE.set], ['eye', DRIBBLE.eye]], { move: 'locked' });
    ctx.emit('emperor:dribble', { stage: 'set', victim: q, from: ctx.data.from, back: ctx.data.back });
  },
  enter: {
    eye(ctx) { ctx.emit('emperor:dribble', { stage: 'eye', victim: ctx.data.victim, at: at(ctx.p) }); },
    back(ctx) {
      const p = ctx.p, D = ctx.data, pl = playOf(ctx.layer);
      if (pl) {
        release(ctx, 'back');
        const r = pl.dribble.evade(p, { dir: D.route.dir, free: true, dist: D.route.dist });
        if (!r.ok && !r.buffered) D.evadeFail = r.reason || 'busy';
      } else D.drive = drive(ctx, p, { dir: D.route.dir, speed: D.route.dist / DRIBBLE.back, dur: DRIBBLE.back + 0.02 });
      ctx.emit('emperor:dribble', { stage: 'back', victim: D.victim, from: at(p), dir: D.route.dir });
    },
    // (old path: the drive's run-out is the body's own top speed; the backward dribble ends in a set stance instead)
    brk(ctx) { if (!playOf(ctx.layer)) { stop(ctx, 'drive', 'set'); const v = ctx.p.vel; v.x *= DRIBBLE.brake; v.y *= DRIBBLE.brake; } },
    settle(ctx) { stop(ctx); ctx.emit('emperor:dribble', { stage: 'settle', at: at(ctx.p) }); },
  },
  // the break lands as the backward dribble ends: on the defender he confronted, if still on his feet near him
  resolve(ctx) {
    const p = ctx.p, D = ctx.data, q = D.victim, E = ctx.engine;
    if (!p.ball) return { ok: false, reason: 'ball lost' };
    if (D.evadeFail) return { ok: false, reason: D.evadeFail };
    let a = { ok: false, resisted: false, reason: 'gone' };
    if (q && E.inPlay(q) && !q.down && dist(q.pos, p.pos) <= DRIBBLE.range + 8) {
      a = ankle(ctx, q, p, { dir: { x: -D.back.x, y: -D.back.y }, dur: DRIBBLE.victimDown, name: 'ANKLES' });
      ctx.emit('emperor:dribble', { stage: a.ok ? 'break' : 'resist', victim: q, at: at(q) });
    }
    return { ok: true, result: { victim: q?.name ?? null, broke: !!a.ok, resisted: !!a.resisted, back: +dist(D.from, p.pos).toFixed(2) } };
  },
  end(ctx) { stop(ctx, 'drive', 'ability end'); },
});

// ---------------------------------------------------------------- stage 2: Emperor Drive
registerAbility({
  id: 'emperor.drive', name: 'EMPEROR DRIVE', kind: 'followup', cooldown: 0, icon: ICONS.drive,
  ai: { cat: 'move', risk: 0.25, dist: Math.round(DRIVE.speed * DRIVE.drive) },
  desc: 'A feint left with a false afterimage, then the real drive right. Ends near the 3-point line: Emperor\'s Fade.',
  requires: { ball: 'own', airborne: false },
  target: { kind: 'none' },
  phases: [['feint', DRIVE.feint], ['cut', DRIVE.cut], ['drive', DRIVE.drive], ['plant', DRIVE.plant]],
  commitAt: 'feint', resolveAt: { phase: 'plant', at: 0 },
  cancelOn: ['stun', 'ballLost', 'dead'],
  check(ctx) { return slotBusy(ctx); },
  start(ctx) {
    const p = ctx.p, E = ctx.engine, h = hoopOf(ctx);
    const F = h ? unit(h.x - p.pos.x, h.y - p.pos.y) : fwdOf(p.bodyFacing ?? p.facing ?? 0), R = { x: -F.y, y: F.x };
    let side = DRIVE.side;
    if (ctx.layer.rng.pending(p, FORCE.driveSide)) side = ctx.rngFor(FORCE.driveSide).next();
    let s = side === 'left' ? -1 : 1;
    const dirOf = (k) => unit(F.x * Math.cos(DRIVE.angle) + R.x * k * Math.sin(DRIVE.angle), F.y * Math.cos(DRIVE.angle) + R.y * k * Math.sin(DRIVE.angle));
    const L = DRIVE.speed * DRIVE.drive;
    let flipped = false;
    // the sideline leaves no room that way: the other way round (adaptation, documented)
    { const d = dirOf(s), e = { x: p.pos.x + d.x * L, y: p.pos.y + d.y * L }; if (!E.inCourt(e.x, e.y, 1)) { s = -s; flipped = true; } }
    Object.assign(ctx.data, { F, R, s, flipped, dir: dirOf(s), feintDir: { x: -R.x * s, y: -R.y * s }, from: at(p) });
    occupy(ctx, [['feint', DRIVE.feint], ['cut', DRIVE.cut], ['drive', DRIVE.drive]], { protect: PLAY.drive.protect });
  },
  enter: {
    feint(ctx) {
      const p = ctx.p, D = ctx.data;
      D.drive = drive(ctx, p, { dir: D.feintDir, speed: DRIVE.feintDist / DRIVE.feint, dur: DRIVE.feint });
      const g = DRIVE.ghostDist;
      ctx.emit('emperor:drive', { stage: 'feint', from: at(p), ghost: { x: p.pos.x + D.feintDir.x * g + D.F.x * g * 0.6, y: p.pos.y + D.feintDir.y * g + D.F.y * g * 0.6 }, dir: D.feintDir });
    },
    cut(ctx) { stop(ctx); ctx.emit('emperor:drive', { stage: 'cut', at: at(ctx.p), dir: ctx.data.dir }); },
    drive(ctx) {
      const p = ctx.p, D = ctx.data;
      D.drive = drive(ctx, p, { dir: D.dir, speed: DRIVE.speed, dur: DRIVE.drive });
      ctx.emit('emperor:drive', { stage: 'go', from: at(p), dir: D.dir });
    },
    plant(ctx) { stop(ctx, 'drive', 'plant'); release(ctx, 'plant'); },
  },
  resolve(ctx) {
    const p = ctx.p, D = ctx.data, h = hoopOf(ctx);
    if (!p.ball) return { ok: false, reason: 'ball lost' };
    const near = !!h && threeLineDist(p.pos.x, p.pos.y, h) <= DRIVE.threeNear && ctx.engine.half(p) === 'attack';
    ctx.emit('emperor:drive', { stage: 'plant', to: at(p), near, dir: D.dir });
    return { ok: true, result: { dist: +dist(D.from, p.pos).toFixed(2), near, side: D.s > 0 ? 'right' : 'left', flipped: D.flipped } };
  },
  end(ctx) { stop(ctx, 'drive', 'ability end'); },
});

// ---------------------------------------------------------------- stage 3: Emperor's Fade
registerAbility({
  id: 'emperor.fade', name: "EMPEROR'S FADE", kind: 'followup', cooldown: 0, icon: ICONS.fade,
  ai: { cat: 'shot', risk: 0.2 },
  desc: 'Forward, a flash-step back, a fadeaway with no release error. Blockable.',
  requires: { ball: 'own', airborne: false },
  target: { kind: 'opposingBasket' },
  phases: [['step', FADE.step], ['flash', FADE.flash], ['set', FADE.set], ['shot', 0.05]],
  commitAt: 'step', resolveAt: { phase: 'shot', at: 0 },
  cancelOn: ['stun', 'ballLost', 'dead'],
  whiff: 'refund',
  check(ctx) {
    const p = ctx.p, h = ctx.target.hoop;
    if (ctx.engine.half(p) !== 'attack') return 'wrong half';
    if (dist(rimOf(h), p.pos) > FADE.range) return 'Too far away from hoop!';
    return slotBusy(ctx);
  },
  start(ctx) {
    const p = ctx.p, h = ctx.target.hoop, c = rimOf(h);
    ctx.data.toH = unit(c.x - p.pos.x, c.y - p.pos.y); ctx.data.from = at(p);
    occupy(ctx, [['step', FADE.step], ['flash', FADE.flash], ['set', FADE.set]], { move: 'locked' });
  },
  enter: {
    step(ctx) {
      const D = ctx.data;
      D.drive = drive(ctx, ctx.p, { dir: D.toH, speed: FADE.stepDist / FADE.step, dur: FADE.step });
      ctx.emit('emperor:fade', { stage: 'step', from: at(ctx.p), dir: D.toH });
    },
    flash(ctx) {
      stop(ctx);
      const p = ctx.p, D = ctx.data, E = ctx.engine, c = rimOf(ctx.target.hoop);
      const to = E.clampToBounds(p.pos.x - D.toH.x * FADE.flashDist, p.pos.y - D.toH.y * FADE.flashDist, 1.2);
      const from = at(p);
      blink(ctx, p, to.x, to.y, { margin: 1.2, stop: true, face: Math.atan2(c.y - to.y, c.x - to.x) });
      ctx.emit('emperor:fade', { stage: 'flash', from, to: at(p), redFlash: FADE.redFlash });
    },
  },
  resolve(ctx) {
    const p = ctx.p, h = ctx.target.hoop, pl = playOf(ctx.layer);
    if (pl) {
      release(ctx, 'shot');
      const r = universalShot(ctx, p, { hoop: h, sure: FADE.sure, dur: FADE.sureDur });
      if (!r.ok && !r.buffered) return { ok: false, reason: r.reason || 'busy' };
    } else {
      const r = FADE.sure ? ctx.engine.launchExact(p, h, { timeout: 3 }) : { ok: ctx.engine.shoot(p) };
      if (!r.ok) return { ok: false, reason: r.reason || 'no shot' };
    }
    ctx.emit('emperor:fade', { stage: 'shot', at: at(p) });
    return { ok: true, end: true, result: { from: ctx.data.from, at: at(p), D: +dist(rimOf(h), p.pos).toFixed(1) } };
  },
  end(ctx) { stop(ctx, 'drive', 'ability end'); },
});

registerChain({
  id: CHAIN.id, stages: CHAIN.stages, window: CHAIN.window, cooldown: CHAIN.cooldown,
  gate: {
    // the third stage requires the Drive to have ended near the 3-point line, in the attacking half, with the ball
    'emperor.fade': (p, layer) => {
      const E = layer.engine, h = E.attackHoop(p);
      if (!p.ball) return 'no ball';
      if (!h || E.half(p) !== 'attack') return 'wrong half';
      if (threeLineDist(p.pos.x, p.pos.y, h) > DRIVE.threeNear) return 'not near the 3-point line';
      return null;
    },
  },
});

// ================================================================ V with the ball: Ultimate Pass and its conversion
// the pass that converted the slots: Emperor -> { receiver, tok (play: the ball's transaction token at the catch),
// ball (old path: the ball object he caught), conv (the slot conversion), t0, bonus }
const LINK = new WeakMap();
function linkOf(p, E, pl) {
  const L = LINK.get(p);
  if (!L) return { why: 'No pass to follow!' };
  const q = L.receiver;
  if (!E.inPlay(q) || !q.ball) return { why: 'Team-mate lost the ball!', L };
  if (pl ? !pl.reserve.ball.same(L.tok) : q.ball !== L.ball) return { why: 'Team-mate lost the ball!', L };
  return { L, q };
}
const passTarget = (ctx) => pickTeammate(ctx.p, ctx.engine, { R: UPASS.range, cone: UPASS.cone, dir: ctx.intent?.dir });

registerAbility({
  id: 'emperor.ultimatePass', name: 'ULTIMATE PASS', kind: 'base', cooldown: UPASS.cooldown, icon: ICONS.upass,
  ai: { cat: 'pass', risk: 0.2, dist: UPASS.range },
  desc: 'A powerful pass; the receiver gains Zone. Then C: Forced Shot, V: Ultimate Layup.',
  requires: { ball: 'own', airborne: false },
  target: { kind: 'none' },
  phases: [['bounce', UPASS.prep], ['flight', UPASS.flightMax]],
  commitAt: 'flight', resolveAt: { phase: 'flight', at: 1 },
  cancelOn: ['stun', 'ballLost', 'dead'],
  whiff: { cooldown: 10 },
  copy: COPY['emperor.ultimatePass'],
  check(ctx) {
    if (!passTarget(ctx)) return 'No team-mate to pass to!';
    return slotBusy(ctx);
  },
  start(ctx) {
    const p = ctx.p, q = passTarget(ctx);
    ctx.data.to = q;
    occupy(ctx, [['bounce', UPASS.prep]], { move: 'locked' });
    ctx.emit('emperor:upass', { stage: 'bounce', to: q, at: at(p) });
  },
  enter: {
    flight(ctx) {
      const p = ctx.p, q = ctx.data.to, pl = playOf(ctx.layer), D = ctx.data;
      release(ctx, 'throw');
      const r = pl ? pl.pass.throw(p, { to: q, category: UPASS.category, speed: UPASS.speed }) : ctx.engine.pass(p, q, 'bullet');
      D.thrown = !!r?.ok; D.why = r?.reason;
      if (!D.thrown) { ctx.next(); return; }
      ctx.emit('emperor:upass', { stage: 'throw', to: q, from: at(p) });
    },
  },
  // the flight: caught by the receiver (or lost: intercepted, out, someone else) ends the phase
  step(ctx) {
    const D = ctx.data, q = D.to, p = ctx.p;
    if (ctx.phase !== 'flight' || !D.thrown || D.over) return;
    if (q.ball) { D.over = 'caught'; ctx.next(); return; }
    const pl = playOf(ctx.layer);
    const flying = pl ? !!pl.ball.flight() : (!p.ball && !ctx.engine.holderOf()) || p.ball;
    const other = ctx.engine.multiBall?.() ? null : ctx.engine.holderOf();       // (many balls: others hold their own)
    if ((other && other !== q && !p.ball) || (!flying && ctx.t > UPASS.prep + 0.15)) { D.over = 'lost'; ctx.next(); }
  },
  resolve(ctx) {
    const p = ctx.p, D = ctx.data, q = D.to, pl = playOf(ctx.layer);
    if (!D.thrown) return { ok: false, reason: D.why || 'no pass' };
    if (!q.ball) return { ok: false, reason: 'not caught' };
    const gain = ctx.layer.meters.add(q, 'zone', UPASS.zoneGain);
    ctx.emit('emperor:upass', { stage: 'catch', to: q, at: at(q), zone: gain });
    // the conversion: C / V become Forced Shot / Ultimate Layup, tied to THIS catch (a borrowed run: withheld)
    if (!ctx.borrowed) {
      const L = { receiver: q, tok: pl ? pl.reserve.ball.token() : null, ball: q.ball, t0: ctx.layer.now(), bonus: false };
      LINK.set(p, L);
      L.conv = ctx.layer.abilities.convert(p, { a1: 'emperor.forcedShot', a2: 'emperor.ultimateLayup' }, {
        window: UPASS.window, uses: 1, keepOnAwaken: true, tag: 'emperor.ultimatePass',
        onEnd: () => { if (LINK.get(p) === L && !L.using) LINK.delete(p); },
      });
    }
    return { ok: true, end: true, result: { receiver: q.name, zone: +gain.toFixed(3) } };
  },
});
// the +30 % (UPASS.bonusWhen 'followupScores'): the receiver's meter when the pass's follow-up scores, once
function bonus(ctx, L) {
  if (!L || L.bonus || UPASS.bonusWhen !== 'followupScores') return;
  L.bonus = true;
  const g = ctx.layer.meters.add(L.receiver, 'zone', UPASS.bonusGain);
  ctx.emit('emperor:upass', { stage: 'bonus', to: L.receiver, zone: g });
}
// did the shot of `who` score (play: SHOOT_EV.SCORED / a judged launch rec; old path: the ball's judged shot)?
function watchScore(ctx, who, fn) {
  on(ctx, SHOOT_EV.SCORED, (e) => { if (e.who === who) fn(); });
}

// ---------------------------------------------------------------- C converted: Forced Shot
registerAbility({
  id: 'emperor.forcedShot', name: 'FORCED SHOT', kind: 'followup', cooldown: 0, icon: ICONS.forced,
  ai: { cat: 'shot', risk: 0.3 },
  desc: 'The team-mate who caught your Ultimate Pass shoots at once, aim-assisted. If it is blocked, you are stunned.',
  requires: { ball: 'none' },
  target: { kind: 'none' },
  phases: [['link', FORCED.link], ['shot', FORCED.shotMax]],
  commitAt: 'link', resolveAt: { phase: 'link', at: 1 },
  cancelOn: ['stun', 'dead'],
  whiff: 'refund',
  check(ctx) {
    const pl = playOf(ctx.layer), k = linkOf(ctx.p, ctx.engine, pl);
    if (k.why) return k.why;
    const q = k.q, h = ctx.engine.attackHoop(q);
    if (!h || dist(rimOf(h), q.pos) > FORCED.maxHoopDist) return 'Team-mate too far away from hoop!';
    if (q.move?.shot || !q.grounded) return 'Team-mate is busy!';
    if (pl) { const c = pl.actions.can(q, ACT.SHOOT); if (!c.ok) return 'Team-mate is busy!'; }
    return null;
  },
  start(ctx) {
    const pl = playOf(ctx.layer), k = linkOf(ctx.p, ctx.engine, pl);
    ctx.data.q = k.q; ctx.data.L = k.L; k.L.using = true;
    ctx.emit('emperor:forced', { stage: 'link', to: k.q, from: at(ctx.p), at: at(k.q) });
  },
  resolve(ctx) {
    const p = ctx.p, D = ctx.data, q = D.q, E = ctx.engine, pl = playOf(ctx.layer);
    const k = linkOf(p, E, pl);
    LINK.delete(p);
    if (k.why || k.q !== q) return { ok: false, reason: k.why || 'link lost' };
    const h = E.attackHoop(q), c = rimOf(h);
    // he has to face the hoop, or it flops (caption: "he gotta face the hoop or else it will flop")
    const facing = angleBetween(fwdOf(q.bodyFacing ?? q.facing ?? 0), { x: c.x - q.pos.x, y: c.y - q.pos.y }) <= FORCED.facingTol;
    D.facing = facing;
    // the punishment: a block of THIS shot stuns Emperor (play: EV.BLOCK of the shooter; old path: 'ball:block')
    const punish = (by) => {
      if (D.punished) return;
      D.punished = true;
      E.stun(p, FORCED.emperorStun, { by, source: 'emperor.forcedShot', name: 'FORCED SHOT BLOCKED' });
      ctx.emit('emperor:forced', { stage: 'blocked', to: q, by, at: at(p) });
      D.over = 'blocked';
    };
    if (pl) {
      // the receiver is reserved for this shot (no pass, no other action on top of it)
      const r = pl.reserve.take({ by: p, who: [q], ball: false, kind: 'emperor.forcedShot', allow: [ACT.SHOOT], cancelOn: ['leave', 'dead'], stunOk: [p] });
      if (!r.ok) return { ok: false, reason: r.reason || 'reserved' };
      D.R = r.R; ctx.onEnd(() => { if (D.R.state === 'live') D.R.end('done'); });
      if (FORCED.unblockableBy) pl.block.unblockable(q, { by: FORCED.unblockableBy, dur: FORCED.protectDur, source: 'emperor.forcedShot' });
      on(ctx, EV.BLOCK, (e) => { if (e.shooter === q) punish(e.who); });
      on(ctx, SHOOT_EV.RELEASE, (e) => { if (e.who === q) { D.rec = e.rec; ctx.layer.status.remove(q, FLOP, 'released'); } });
      const s = universalShot({ ...ctx, p }, q, { hoop: h, sure: facing, flop: !facing, dur: FORCED.sureDur, source: 'emperor.forcedShot' });
      if (!s.ok && !s.buffered) { D.R.end('refused'); return { ok: false, reason: s.reason || 'no shot' }; }
    } else {
      on(ctx, 'ball:block', (e) => { if ((D.ball && e.ball === D.ball) || (q.move?.shot && e.ball === q.ball)) punish(e.who || e.by); });
      const r = E.launchExact(q, h, { timeout: 2, onRelease: (fb) => {
        D.ball = fb;
        // not facing: it flops (a sideways push off the line: the old path has no make chance to take away)
        if (!facing && fb) { const v = Math.hypot(fb.vx, fb.vy) || 1; fb.vx += (-fb.vy / v) * VISION.nudge * 1.5; fb.vy += (fb.vx / v) * VISION.nudge * 1.5; }
      } });
      if (!r.ok) return { ok: false, reason: r.reason || 'no shot' };
    }
    D.punish = punish;
    watchScore(ctx, q, () => { D.over = 'scored'; bonus(ctx, D.L); });
    ctx.emit('emperor:forced', { stage: 'shot', to: q, at: at(q), facing });
    return { ok: true, result: { receiver: q.name, facing } };
  },
  // wait for the shot to be judged (a block within it stuns Emperor), then end
  step(ctx) {
    const D = ctx.data;
    if (ctx.phase !== 'shot') return;
    if (D.over) { ctx.next(); return; }
    const b = D.rec || D.ball?.shot;
    if (b && b.judged) { if (b.scored || b.made) bonus(ctx, D.L); D.over = 'judged'; ctx.next(); }
  },
  end(ctx) { if (ctx.data.L) ctx.data.L.using = false; },
});

// ---------------------------------------------------------------- V converted: Ultimate Layup
registerAbility({
  id: 'emperor.ultimateLayup', name: 'ULTIMATE LAYUP', kind: 'followup', cooldown: 0, icon: ICONS.ulayup,
  ai: { cat: 'shot', risk: 0.2 },
  desc: 'The team-mate who caught your Ultimate Pass gives it straight back (no interception) and you lay it in.',
  requires: { ball: 'none', airborne: false },
  target: { kind: 'none' },
  phases: [['call', ULAYUP.call], ['return', ULAYUP.returnMax], ['finish', ULAYUP.finishMax]],
  commitAt: 'call', resolveAt: { phase: 'call', at: 1 },
  cancelOn: ['stun', 'dead'],
  whiff: 'refund',
  check(ctx) {
    const p = ctx.p, pl = playOf(ctx.layer), k = linkOf(p, ctx.engine, pl);
    if (k.why) return k.why;
    const h = ctx.engine.attackHoop(p);
    if (!h || dist(rimOf(h), p.pos) > ULAYUP.maxHoopDist || ctx.engine.half(p) !== 'attack') return 'Too far away from hoop!';
    if (k.q.move?.shot) return 'Team-mate is busy!';
    return slotBusy(ctx);
  },
  start(ctx) {
    const pl = playOf(ctx.layer), k = linkOf(ctx.p, ctx.engine, pl);
    ctx.data.q = k.q; ctx.data.L = k.L; k.L.using = true;
    ctx.emit('emperor:ulayup', { stage: 'call', from: k.q, at: at(ctx.p) });
  },
  resolve(ctx) {
    const p = ctx.p, D = ctx.data, q = D.q, E = ctx.engine, pl = playOf(ctx.layer);
    const k = linkOf(p, E, pl);
    LINK.delete(p);
    if (k.why || k.q !== q) return { ok: false, reason: k.why || 'link lost' };
    const h = E.attackHoop(p), c = rimOf(h);
    if (pl) {
      // the return pass as ONE transaction: both reserved with the ball, thrown by the reservation itself (a protected
      // flight: no interception of any kind), then the reservation lets go of the ball for the catch
      const r = pl.reserve.take({ by: p, who: [q], ball: true, kind: 'emperor.ultimateLayup', allow: [ACT.LAYUP, ACT.DUNK, ACT.SHOOT], cancelOn: ['leave', 'dead'] });
      if (!r.ok) return { ok: false, reason: r.reason || 'reserved' };
      D.R = r.R; ctx.onEnd(() => { if (D.R.state === 'live') D.R.end('done'); });
      const t = D.R.throw(q, { to: p, category: ULAYUP.category });
      if (!t?.ok) { D.R.cancel('refused'); return { ok: false, reason: t?.reason || 'no pass' }; }
      D.R.releaseBall();
      D.flightProtect = [...(pl.ball.flight()?.protect || [])];
    } else {
      const t = E.pass(q, p, 'bullet');
      if (!t.ok) return { ok: false, reason: t.reason || 'no pass' };
      // (old path: no interception of the return pass - opposing hands can't touch it while it flies back)
      const off = E.addHandFilter((hand, b, holder) => (hand !== p && !E.sameTeam(hand, p) && (holder === q || (!holder && b && !b.heldBy && D.waiting)) ? false : undefined));
      ctx.onEnd(off);
    }
    D.waiting = true;
    // Emperor cuts to the finishing spot while it comes back (the play pass steers to its receiver; the old path's
    // engine pass flies to where he stood, so there he waits for it and finishes from the catch)
    const u = unit(p.pos.x - c.x, p.pos.y - c.y), spot = { x: c.x + u.x * ULAYUP.runTo, y: c.y + u.y * ULAYUP.runTo }, d = dist(spot, p.pos);
    if (pl && d > 0.6) D.drive = drive(ctx, p, { to: spot, speed: ULAYUP.runSpeed, dist: d });
    watchScore(ctx, p, () => { D.scored = true; bonus(ctx, D.L); });
    ctx.emit('emperor:ulayup', { stage: 'return', from: at(q), to: p, spot });
    return { ok: true, result: { receiver: q.name, protect: D.flightProtect || null } };
  },
  step(ctx) {
    const p = ctx.p, D = ctx.data, pl = playOf(ctx.layer);
    if (ctx.phase === 'return' && p.ball && !D.caught) {
      D.caught = true; D.waiting = false; stop(ctx, 'drive', 'caught');
      if (D.R?.state === 'live') D.R.end('caught');
      ctx.emit('emperor:ulayup', { stage: 'catch', at: at(p) });
      finishLayup(ctx, pl);
      ctx.next();
    } else if (ctx.phase === 'finish') {
      const b = D.rec || D.ball?.shot;
      if (D.scored || (b && b.judged)) { if (b?.scored || b?.made) bonus(ctx, D.L); ctx.next(); }
    }
  },
  end(ctx) { stop(ctx, 'drive', 'ability end'); if (ctx.data.L) ctx.data.L.using = false; },
});
// the quick finish off the catch: the universal layup / dunk where the finish says so, else a sure shot
function finishLayup(ctx, pl) {
  const p = ctx.p, D = ctx.data, h = ctx.engine.attackHoop(p);
  if (pl) {
    on(ctx, SHOOT_EV.RELEASE, (e) => { if (e.who === p) D.rec = e.rec; });
    const k = pl.finish.kind(p);
    if (k === 'layup' || k === 'dunk') D.fin = pl.input.press(p, k === 'dunk' ? ACT.DUNK : ACT.LAYUP, {});
    else D.fin = universalShot(ctx, p, { hoop: h, sure: true, dur: 1.6 });
  } else {
    D.fin = ctx.engine.launchExact(p, h, { timeout: 2, onRelease: (fb) => { D.ball = fb; } });
  }
  ctx.emit('emperor:ulayup', { stage: 'finish', at: at(p), ok: !!(D.fin?.ok || D.fin?.buffered) });
}

// ================================================================ V without the ball: Emperor's Reach, then Nutmeg
export const REACH_GUARD = 'emperor.reach.guard';
const IMMUNE_ALL = { stun: true, knockback: true, abilityAnkle: true, failedStealAnkle: true };
// is this shot / dunk one the stance catches? an opponent's, inside the range, and Emperor looking at the shooter
export function reachEligible(p, shooter, E, ball = null) {
  if (!shooter || shooter === p || E.sameTeam(p, shooter)) return false;
  if (!looksAt(p, shooter, REACH.lookCone)) return false;
  const b = ball || shooter.ball;
  const x = b ? b.x : shooter.pos.x, y = b ? b.y : shooter.pos.y;
  return Math.hypot(x - p.pos.x, y - p.pos.y) <= REACH.range && (b?.z ?? 0) <= REACH.z1;
}
registerAbility({
  id: 'emperor.reach', name: "EMPEROR'S REACH", kind: 'base', cooldown: REACH.cooldown, icon: ICONS.reach,
  ai: { cat: 'field', risk: 0.2, dist: REACH.range },
  desc: 'A 7 s stance with i-frames: blocks and catches the shots and dunks of the ball handler you are looking at. Then: Nutmeg.',
  requires: { ball: 'none' },
  target: { kind: 'none' },
  phases: [['ready', REACH.ready], ['stance', REACH.dur]],
  commitAt: 'ready', resolveAt: { phase: 'stance', at: 1 },
  cancelOn: ['stun', 'dead'],
  interruptible: false,
  copy: COPY['emperor.reach'],
  followupKeepOnAwaken: true,
  check(ctx) { return slotBusy(ctx); },
  start(ctx) {
    const p = ctx.p;
    // (play layer: the slot for the whole stance - no steal, no jump, no shot while it holds)
    occupy(ctx, [['ready', REACH.ready], ['stance', REACH.dur]], { move: 'slow:0.6' });
    if (REACH.iframes) ctx.apply(p, { id: REACH_GUARD, name: null, cat: 'buff', family: REACH_GUARD, show: false, dur: REACH.ready + REACH.dur + 0.05, immune: IMMUNE_ALL, endWith: true });
    ctx.emit('emperor:reach', { stage: 'ready', at: at(p) });
  },
  enter: {
    stance(ctx) {
      const p = ctx.p, pl = playOf(ctx.layer), D = ctx.data;
      if (pl) {
        const until = ctx.layer.now() + REACH.dur;
        const off = pl.block.addStance(p, { range: REACH.range, kinds: REACH.kinds, outcome: 'capture', until, source: 'emperor.reach', z1: REACH.z1,
          filter: (c) => !!c.by && looksAt(p, c.by, REACH.lookCone) });
        ctx.onEnd(off);
        on(ctx, EV.BLOCK, (e) => { if (e.who === p && e.source === 'emperor.reach' && !D.caught) caught(ctx, e.shooter, e.kind); });
      } else {
        // the old path: the engine's hands can't take what the stance takes, so we do: no opposing hand filter, a sweep
        // of the opposing shot balls through the stance every substep (step below)
        D.seen = new WeakSet();
      }
      ctx.emit('emperor:reach', { stage: 'stance', at: at(p), range: REACH.range, dur: REACH.dur });
    },
  },
  step(ctx) {
    const p = ctx.p, D = ctx.data, E = ctx.engine;
    if (ctx.phase !== 'stance' || D.caught || playOf(ctx.layer)) return;
    // a held shot / dunk of a shooter he looks at, inside the range: taken out of the hands
    for (const q of E.opponentsOf(p)) {
      if (!q.ball || !(q.move?.shot || q.move?.dunk || !q.grounded)) continue;
      if (!reachEligible(p, q, E)) continue;
      const r = E.steal(q, p, { shooting: true, how: 'reach' });
      if (r.ok) { caught(ctx, q, 'shot'); return; }
    }
    // a shot ball rising or falling through the stance
    for (const fb of E.flightBalls()) {
      const sh = fb.shot?.by || fb.by;
      if (!fb.shot || fb.shot.judged || !sh || D.seen.has(fb)) continue;
      if (!reachEligible(p, sh, E, fb)) continue;
      D.seen.add(fb);
      const r = E.grab(p, fb, { how: 'reach' });
      if (r.ok) { caught(ctx, sh, 'shot'); return; }
    }
  },
  resolve(ctx) {
    const D = ctx.data;
    if (D.caught) return { ok: true, result: { caught: true, from: D.from?.name ?? null, kind: D.kind }, followup: 'emperor.nutmeg', followupWindow: REACH.nutmegWindow };
    return { ok: true, result: { caught: false } };
  },
});
function caught(ctx, from, kind) {
  const D = ctx.data;
  D.caught = true; D.from = from; D.kind = kind;
  release(ctx, 'caught');
  ctx.emit('emperor:reach', { stage: 'catch', from, kind, at: at(ctx.p) });
  ctx.next();
}

registerAbility({
  id: 'emperor.nutmeg', name: "EMPEROR'S NUTMEG", kind: 'followup', cooldown: 0, icon: ICONS.nutmeg,
  ai: { cat: 'move', risk: 0.2, dist: NUTMEG.range },
  desc: 'Through the defender\'s legs and past him.',
  requires: { ball: 'own', airborne: false },
  target: { kind: 'none' },
  phases: [['low', NUTMEG.low], ['slip', NUTMEG.slip], ['recover', NUTMEG.recover]],
  commitAt: 'low', resolveAt: { phase: 'recover', at: 0 },
  cancelOn: ['stun', 'ballLost', 'dead'],
  whiff: 'refund',
  acquire: { window: NUTMEG.acquireWindow, reasons: ['Enemy player must be close to you!'] },
  check(ctx) {
    if (!opponentsInFront(ctx.p, ctx.engine, ctx.status, { R: NUTMEG.range, cone: NUTMEG.cone }).length) return 'Enemy player must be close to you!';
    return slotBusy(ctx);
  },
  start(ctx) {
    const p = ctx.p, q = opponentsInFront(p, ctx.engine, ctx.status, { R: NUTMEG.range, cone: NUTMEG.cone })[0].q;
    const u = unit(q.pos.x - p.pos.x, q.pos.y - p.pos.y);
    const to = ctx.engine.clampToBounds(q.pos.x + u.x * NUTMEG.past, q.pos.y + u.y * NUTMEG.past, 1.2);
    Object.assign(ctx.data, { victim: q, u, to, from: at(p) });
    occupy(ctx, [['low', NUTMEG.low], ['slip', NUTMEG.slip]], { protect: PLAY.nutmeg.protect });
    // through the body: the two pass through each other for the slip (the status flag 'phase')
    ctx.apply(p, { id: 'emperor.nutmeg.phase', name: null, cat: 'buff', family: 'emperor.nutmeg.phase', show: false, flags: { phase: true }, dur: NUTMEG.low + NUTMEG.slip + NUTMEG.recover, endWith: true });
    ctx.emit('emperor:nutmeg', { stage: 'low', victim: q, at: at(p) });
  },
  enter: {
    slip(ctx) {
      const p = ctx.p, D = ctx.data, d = dist(D.to, p.pos);
      D.drive = drive(ctx, p, { to: D.to, speed: NUTMEG.speed, dist: d, dur: NUTMEG.slip + 0.05 });
      ctx.emit('emperor:nutmeg', { stage: 'slip', victim: D.victim, from: at(p), to: D.to });
    },
    recover(ctx) { stop(ctx, 'drive', 'recover'); release(ctx, 'recover'); },
  },
  resolve(ctx) {
    const p = ctx.p, D = ctx.data, q = D.victim, E = ctx.engine;
    if (!p.ball) return { ok: false, reason: 'ball lost' };
    if (q && E.inPlay(q) && !q.down) E.stun(q, NUTMEG.victimStun, { by: p, source: ctx.ab.id, name: 'NUTMEGGED' });
    ctx.emit('emperor:nutmeg', { stage: 'past', victim: q, at: at(p) });
    return { ok: true, result: { victim: q?.name ?? null, past: +dist(D.from, p.pos).toFixed(2) } };
  },
  end(ctx) { stop(ctx, 'drive', 'ability end'); },
});

// ================================================================ B without the ball: Emperor's Defense
export const SPHERE = 'emperor.defense.sphere';
function defenseTarget(ctx) {
  const p = ctx.p, E = ctx.engine, h = E.holderOf(p);
  // the paint variant: an opposing driver with the ball in Emperor's paint, close to him
  if (h && !E.sameTeam(h, p) && E.inPlay(h)) {
    const dh = E.attackHoop(h);                              // (the hoop he attacks = the one Emperor defends)
    if (dh && inPaint(h, dh, DEFENSE.paintDepth, DEFENSE.paintHalfW) && dist(h.pos, p.pos) <= DEFENSE.paintRange) return { variant: 'paint', q: h };
    if (dist(h.pos, p.pos) <= DEFENSE.range) return { variant: 'sphere', q: h };
  }
  const f = opponentsInFront(p, E, ctx.status, { R: DEFENSE.range, cone: Math.PI })[0];
  return f ? { variant: 'sphere', q: f.q } : null;
}
registerAbility({
  id: 'emperor.defense', name: "EMPEROR'S DEFENSE", kind: 'awakened', cooldown: 0, uses: DEFENSE.uses, icon: ICONS.defense,
  ai: { cat: 'steal', risk: 0.3, dist: DEFENSE.range },
  desc: 'Once per Awakening: a sphere where your target\'s shots and passes die - or, with a driver in your paint, a sure steal and Nutmeg.',
  requires: { ball: 'any', awakened: true },
  target: { kind: 'none' },
  phases: [['lock', DEFENSE.step], ['field', DEFENSE.dur]],
  commitAt: 'lock', resolveAt: { phase: 'lock', at: 1 },
  cancelOn: ['stun', 'dead'],
  interruptible: false,
  whiff: 'refund',
  copy: COPY['emperor.defense'],
  followupKeepOnAwaken: true,
  check(ctx) {
    if (ctx.p.ball) return 'Not usable with ball!';
    if (!defenseTarget(ctx)) return 'No target in range!';
    return slotBusy(ctx);
  },
  start(ctx) {
    const T = defenseTarget(ctx);
    Object.assign(ctx.data, T);
    ctx.emit('emperor:defense', { stage: 'lock', variant: T.variant, victim: T.q, at: at(ctx.p) });
  },
  resolve(ctx) {
    const p = ctx.p, D = ctx.data, q = D.q, E = ctx.engine, pl = playOf(ctx.layer);
    if (!E.inPlay(q)) return { ok: false, reason: 'gone' };
    if (D.variant === 'paint') {
      if (!q.ball) return { ok: false, reason: 'no ball' };
      // Emperor in the decisive spot (between the driver and the rim), the ball taken - guaranteed
      const h = E.attackHoop(q), u = unit(h.x - q.pos.x, h.y - q.pos.y);
      blink(ctx, p, q.pos.x + u.x * 2.4, q.pos.y + u.y * 2.4, { margin: 1, stop: true, face: Math.atan2(-u.y, -u.x) });
      const r = pl ? pl.ball.transfer(q, p, 'steal', { force: true, attack: 'emperor.defense' }) : E.steal(q, p, { shooting: true, how: 'emperorDefense' });
      if (!r?.ok) return { ok: false, reason: r?.reason || 'refused' };
      E.stun(q, DEFENSE.victimStun, { by: p, source: ctx.ab.id, name: 'STOPPED' });
      ctx.layer.abilities.unlockFollowup(p, 'a2', ctx.ab, 'emperor.nutmeg', DEFENSE.nutmegWindow, { keepOnAwaken: true });
      ctx.emit('emperor:defense', { stage: 'steal', victim: q, at: at(p) });
      return { ok: true, end: true, result: { variant: 'paint', victim: q.name } };
    }
    // the sphere: anchored where the target stood, his shots and passes die inside it for DEFENSE.dur
    const S = { x: q.pos.x, y: q.pos.y, r: DEFENSE.radius, z0: 0, z1: DEFENSE.height, target: q, by: p, t0: ctx.layer.now(), until: ctx.layer.now() + DEFENSE.dur, stops: 0 };
    D.sphere = S;
    if (pl) {
      const off = pl.block.addVolume(p, { x: S.x, y: S.y, r: S.r, z0: S.z0, z1: S.z1 }, { until: S.until, source: SPHERE, ability: true, outcome: 'loose', filter: (c) => c.by === q });
      ctx.onEnd(off);
      on(ctx, EV.BLOCK, (e) => { if (e.who === p && e.source === SPHERE) { S.stops++; ctx.emit('emperor:defense', { stage: 'stop', victim: q, what: e.kind, at: e.at }); } });
    }
    ctx.apply(q, { id: SPHERE, name: 'EMPEROR\'S DEFENSE', cat: 'debuff', family: SPHERE, show: true, dur: DEFENSE.dur, endWith: true, data: { sphere: S } });
    ctx.emit('emperor:defense', { stage: 'sphere', victim: q, sphere: { x: S.x, y: S.y, r: S.r, dur: DEFENSE.dur } });
    return { ok: true, result: { variant: 'sphere', victim: q.name, at: { x: +S.x.toFixed(2), y: +S.y.toFixed(2) } } };
  },
  // the sphere's passes (and, on the old path, its shots): a ball the target let go of, inside the sphere, dies there
  step(ctx) {
    const S = ctx.data.sphere, p = ctx.p, E = ctx.engine, pl = playOf(ctx.layer);
    if (!S || ctx.phase !== 'field') return;
    const inside = (b) => Math.hypot(b.x - S.x, b.y - S.y) <= S.r && (b.z ?? 0) <= S.z1;
    if (pl) {
      const F = pl.ball.flight();
      if (F && F.by === S.target && inside(F.ball) && !F.protect.has(PROT.INTERCEPT_ABILITY) && !F.protect.has(PROT.BALL)) {
        const v = { vx: -(F.ball.vx || 0) * 0.25, vy: -(F.ball.vy || 0) * 0.25, vz: 2 };
        const r = pl.ball.loose(F.ball, { by: p, vel: v, why: 'emperorDefense' });
        if (r?.ok) { S.stops++; ctx.emit('emperor:defense', { stage: 'stop', victim: S.target, what: 'pass', at: { x: F.ball.x, y: F.ball.y, z: F.ball.z } }); }
      }
      return;
    }
    S.seen ||= new WeakSet();
    for (const fb of E.gameBalls()) {
      if (fb.heldBy || S.seen.has(fb)) continue;
      const by = fb.shot?.by || fb.by;
      if (by !== S.target || (fb.shot && fb.shot.judged) || !inside(fb)) continue;
      S.seen.add(fb);
      if (fb.shot && !fb.shot.judged) ctx.world.judge?.(fb, false);
      fb.vx = -(fb.vx || 0) * 0.25; fb.vy = -(fb.vy || 0) * 0.25; fb.vz = Math.min(fb.vz || 0, 2);
      fb.lastTouch = p;
      S.stops++;
      ctx.emit('emperor:defense', { stage: 'stop', victim: S.target, what: fb.shot ? 'shot' : 'pass', at: { x: fb.x, y: fb.y, z: fb.z } });
    }
  },
  end(ctx) { if (ctx.data.sphere) ctx.emit('emperor:defense', { stage: 'end', victim: ctx.data.sphere.target, stops: ctx.data.sphere.stops }); },
});

// ================================================================ B with the ball: "Emperor."
function ultDefenders(ctx) {
  const p = ctx.p, E = ctx.engine, out = [];
  const front = opponentsInFront(p, E, ctx.status, { R: ULT.front, cone: ULT.frontCone });
  for (const { q } of front) if (out.length < ULT.maxDefenders) out.push(q);
  const rest = opponentsInFront(p, E, ctx.status, { R: ULT.pickRange, cone: null }).map((x) => x.q).filter((q) => !out.includes(q));
  for (const q of rest) if (out.length < ULT.maxDefenders) out.push(q);
  return { front: front.length, list: out };
}
registerAbility({
  id: 'emperor.emperor', name: 'EMPEROR.', kind: 'ultimate', cooldown: 0, uses: ULT.uses, icon: ICONS.emperor,
  ai: { cat: 'shot', risk: 0.3 },
  desc: 'Once per Awakening: break past up to three defenders and score.',
  requires: { ball: 'own', awakened: true, airborne: false },
  target: { kind: 'opposingBasket' },
  phases: [['seq', ULT.maxRun]],
  commitAt: 'seq', resolveAt: { phase: 'seq', at: 1 },
  cancelOn: ['stun', 'ballLost', 'dead'],
  interruptible: false,
  whiff: 'refund',
  copy: COPY['emperor.emperor'],
  check(ctx) {
    const p = ctx.p, E = ctx.engine;
    if (E.half(p) !== 'attack') return 'Must be in the attacking half!';
    if (!ultDefenders(ctx).front) return 'Someone must be infront of you!';
    if (dist(rimOf(ctx.target.hoop), p.pos) > ULT.hoopRange) return 'Too far away from hoop!';
    if (!ctx.layer.hooks) return 'no director';
    return slotBusy(ctx);
  },
  start(ctx) {
    const p = ctx.p, E = ctx.engine, pl = playOf(ctx.layer), D = ctx.data, h = ctx.target.hoop;
    D.start = at(p); D.defenders = ultDefenders(ctx).list;
    D.made = 0; D.scoreCalls = 0;
    const self = ctx;
    const sim = {
      commit() { D.committed = true; },
      beat(info, { defender }) {
        const d = defender; if (!d || !E.inPlay(d)) return;
        const r = ankle(self, d, p, { dir: unit(d.pos.x - p.pos.x, d.pos.y - p.pos.y), cause: CAUSE.CINE, dur: ULT.victimDown, name: 'EMPEROR.' });
        (D.beaten ||= []).push({ who: d.name, ok: r.ok });
      },
      resolve() { return ultRelease(self); },
      score() { D.scoreCalls++; },
      cancel() { D.cancelled = true; },
      restore() {},
    };
    const getMatch = pl ? pl.getMatch : () => E.match;
    const Dir = directorFor(ctx.layer.hooks, { world: ctx.world, engine: E, getMatch, reserve: pl ? directorReserve(pl, { prio: PLAY.ult.prio }) : undefined });
    const def = multiDefenderUltimate({ by: p, defenders: D.defenders, hoop: h, segments: EMPEROR_SEGMENTS, finish: { kind: 'scoop' },
      style: { id: ID, title: 'EMPEROR.', caption: null, col: PALETTE.main, dark: PALETTE.black, light: PALETTE.white, eye: PALETTE.scarlet }, sim });
    const tl = Dir.play(def);
    if (!tl || tl.ok === false) { D.refused = tl?.why || 'refused'; return; }
    D.tl = tl;
    // (old path: no opposing hand reaches Emperor's ball while the sequence runs, nor the scoop in the air)
    if (!pl) { const off = E.addHandFilter((hand, b, holder) => (!E.sameTeam(hand, p) && (holder === p || (b && b === D.ball)) ? false : undefined)); ctx.onEnd(off); }
    ctx.emit('emperor:ult', { stage: 'start', defenders: D.defenders, from: D.start });
  },
  step(ctx) {
    const D = ctx.data;
    if (D.refused || !D.tl || D.tl.ended) { if (!D.over) { D.over = true; ctx.next(); } }
  },
  resolve(ctx) {
    const D = ctx.data;
    if (D.refused) return { ok: false, reason: D.refused };
    if (D.cancelled || !D.released) return { ok: false, reason: D.tl?.why || 'cut short' };
    return { ok: true, end: true, result: { defenders: D.defenders.map((q) => q.name), beaten: D.beaten || [], released: true, from: D.start } };
  },
  end(ctx, why) { const D = ctx.data; if (D.tl && !D.tl.ended) D.tl.cancel(why || 'ability end'); },
});
// the scoop: the sim's shot at the release moment (the timeline only presents it) - certain, no block can touch it,
// the points counted from where the sequence began (ULT.points 'start'; observed: a three)
function ultRelease(ctx) {
  const p = ctx.p, D = ctx.data, E = ctx.engine, pl = playOf(ctx.layer), h = ctx.target.hoop, c = rimOf(h);
  if (D.released || !p.ball) return { made: false };
  if (pl) {
    D.tl?.R?.R?.releaseBall?.();
    for (const cat of [PROT.BLOCK, PROT.BLOCK_ABILITY, PROT.BALL]) pl.protect.open(p, cat, { dur: ULT.flightMax, source: 'emperor.emperor' });
    const R = { x: p.pos.x + (c.x - p.pos.x) * 0.15, y: p.pos.y + (c.y - p.pos.y) * 0.15, z: (p.z || 0) + 7.6 };
    const r = launch(pl, p, { R, T: { x: c.x, y: c.y, z: c.z }, tau: flightTime(dist(c, R)) * 0.8, hoop: h, kind: 'layup', at: ULT.points === 'start' ? D.start : null, info: { ult: 'emperor' } });
    if (!r.ok) return { made: false };
    D.released = true; D.rec = r.rec;
    if (r.rec && r.rec.ctx?.protect) { /* (the released ball keeps its own protections) */ }
  } else {
    const r = E.launchExact(p, h, { timeout: 2, fullCourt: true, onRelease: (fb) => { D.ball = fb; } });
    if (!r.ok) return { made: false };
    D.released = true;
  }
  ctx.emit('emperor:ult', { stage: 'release', at: at(p) });
  return { made: true };
}

// ================================================================ T: the Zone, Emperor Vision
export const VISION_TEAM = 'emperor.vision.team', VISION_SELF = 'emperor.vision.self';
const ROLLED = new WeakMap();                 // shooter -> the sim time of the shot already rolled (once per shot)
const VISION_ON = new Set();                  // the Emperors whose Vision is on (several may be)
// is this shot "ordinary"? (an ability made it certain: not ordinary - SNIPER, FLASH's SHOOT!, our own sure shots)
const ordinary = (q) => !(q.anime?.statuses || []).some((s) => (s.caps?.['pp.shoot.aimAssist']?.add ?? 0) >= 1 || s.id === FLOP);
registerZone({
  id: 'emperor.vision', name: 'EMPEROR VISION', style: ID, dur: VISION.dur,
  blurb: 'Nearby opponents miss 25 % of their shots; +1 dribble; no ankle breaks; your team dribbles faster.',
  // directive 11 (docs/anime/zones.md): what this Zone does, general (any Style) or Style-specific
  components: [
    { id: 'miss', kind: 'general', tag: 'random', text: 'Nearby opponents miss 25 % of their ordinary shots (one roll per shot)' },
    { id: 'dribble', kind: 'general', tag: 'dribble', text: 'One more dribble' },
    { id: 'ankle', kind: 'general', tag: 'defense', text: 'No ankle breaks (stuns still land)' },
    { id: 'team', kind: 'general', tag: 'team', text: 'Your whole team dribbles faster' },
  ],
  start(ctx) {
    const p = ctx.p, E = ctx.engine, pl = playOf(ctx.layer), D = ctx.data;
    // the team's dribble speed (status per team-mate, cleared with the Zone: source = the zone, by = Emperor)
    for (const q of [p, ...E.teammatesOf(p)]) {
      const caps = { dribbleControlSpeed: { mul: VISION.teamDribbleSpeed } };
      if (pl) caps['pp.move.ballRun'] = { mul: VISION.teamDribbleSpeed };
      ctx.apply(q, { id: VISION_TEAM, name: q === p ? null : 'EMPEROR VISION', cat: 'buff', family: VISION_TEAM, show: q !== p, dur: ctx.left, caps });
    }
    // Emperor: +1 dribble, no ankle breaks (ankle causes only: stuns still land)
    ctx.apply(p, { id: VISION_SELF, name: 'EMPEROR VISION', cat: 'buff', family: VISION_SELF, dur: ctx.left,
      immune: VISION.ankleImmune ? { abilityAnkle: true, failedStealAnkle: true } : null, caps: { 'pp.dribble.charges': { add: VISION.extraDribble } } });
    if (pl) {
      const rec = pl.rec(p); rec.mods = ppMods(p);
      // (the extra charge is there now, not at the next refill)
      if (typeof rec.charges === 'number') rec.charges = Math.min(pl.P('dribble.charges', p), rec.charges + VISION.extraDribble);
    }
    VISION_ON.add(p);
    D.stats = { rolls: 0, misses: 0 };
    D.offs = [];
    if (pl) {
      D.offs.push(ctx.layer.bus.on(EV.ACT_PHASE, (e) => { if (e.act === ACT.SHOOT && e.phase === 'rise') visionRoll(ctx, e.who, e.t); }));
      D.offs.push(ctx.layer.bus.on(SHOOT_EV.RELEASE, (e) => { if (e.who && ctx.layer.status.has(e.who, FLOP) && ctx.layer.status.get(e.who, FLOP)?.source === 'emperor.vision') { ctx.layer.status.remove(e.who, FLOP, 'released'); pl.rec(e.who).mods = ppMods(e.who); } }));
    } else D.seen = new WeakSet();
    ctx.emit('emperor:vision', { stage: 'on', at: at(p), radius: VISION.radius });
  },
  step(ctx) {
    const p = ctx.p, E = ctx.engine, D = ctx.data;
    if (playOf(ctx.layer) || !D.seen) return;
    // the old path: the first sight of an opposing ordinary shot ball released near Emperor -> one roll
    for (const fb of E.flightBalls()) {
      const q = fb.shot?.by || fb.by;
      if (!fb.shot || fb.shot.judged || D.seen.has(fb) || !q || E.sameTeam(p, q)) continue;
      D.seen.add(fb);
      if (dist(q.pos, p.pos) > VISION.radius || fb.exact) continue;
      const miss = roll(ctx, q);
      if (miss) { const v = Math.hypot(fb.vx, fb.vy) || 1, s = (D.stats.misses & 1) ? 1 : -1; fb.vx += (-fb.vy / v) * VISION.nudge * s; fb.vy += (fb.vx / v) * VISION.nudge * s; }
    }
  },
  end(ctx) {
    const D = ctx.data;
    for (const off of D.offs || []) off();
    VISION_ON.delete(ctx.p);
    const pl = playOf(ctx.layer);
    if (pl) for (const q of ctx.world.athletes) if (q.play) pl.rec(q).mods = ppMods(q);
    ctx.emit('emperor:vision', { stage: 'off', at: at(ctx.p), stats: D.stats });
  },
});
// one roll per eligible shot: an opponent's ordinary shot, inside the radius, not already rolled (by any Emperor)
function visionRoll(ctx, q, t) {
  const p = ctx.p, E = ctx.engine, pl = playOf(ctx.layer);
  if (!q || q === p || E.sameTeam(p, q) || !E.inPlay(q)) return;
  if (!VISION.appliesTo.includes('shot')) return;
  if (dist(q.pos, p.pos) > VISION.radius || !ordinary(q)) return;
  if (ROLLED.get(q) === t) return;
  ROLLED.set(q, t);
  const miss = roll(ctx, q);
  if (miss) {
    ctx.layer.status.apply(q, { id: FLOP, name: null, cat: 'debuff', family: FLOP, show: false, dur: 1.5, source: 'emperor.vision', by: p, caps: FLOP_CAPS });
    pl.rec(q).mods = ppMods(q);
  }
}
function roll(ctx, q) {
  const p = ctx.p, D = ctx.data;
  const v = ctx.layer.rng.for(p, FORCE.vision).next();
  const miss = v < VISION.missChance;
  D.stats.rolls++; if (miss) D.stats.misses++;
  ctx.emit('emperor:vision', { stage: 'roll', shooter: q, miss, roll: +v.toFixed(4), at: at(q), caption: miss ? VISION.caption : null, oppCaption: miss ? VISION.oppCaption : null });
  return miss;
}

// ================================================================ the Style
registerStyle({
  id: ID, name: 'EMPEROR', title: 'The Court\'s Ruler', rarity: 'mythic',
  desc: 'Predictive control, ankle breaks and forced outcomes (Basketball: Zero Emperor, the 2026 rework; Akashi).',
  blurb: 'See it first. Break their ankles, force the shot, take the ball where they stand.',
  palette: PALETTE,
  slots: {
    a1: { onBall: 'emperor.dribble', offBall: null },
    a2: { onBall: 'emperor.ultimatePass', offBall: 'emperor.reach' },
  },
  moves: [['C', "EMPEROR'S DRIBBLE > DRIVE > FADE"], ['V', 'ULTIMATE PASS (ball) / EMPEROR\'S REACH'], ['C', 'FORCED SHOT (after Ultimate Pass)'],
    ['V', 'ULTIMATE LAYUP (after Ultimate Pass)'], ['V', 'NUTMEG (after a Reach catch)'], ['G', AWAKEN.name],
    ['B', 'EMPEROR. (ball) / EMPEROR\'S DEFENSE'], ['T', 'EMPEROR VISION']],
  zoneInfo: [{ id: 'emperor.vision', name: 'EMPEROR VISION', blurb: 'Nearby opponents miss 25 % of their shots; +1 dribble; no ankle breaks; your team dribbles faster.' }],
  awakening: {
    id: 'emperor.awaken', name: AWAKEN.name, requires: null, dur: AWAKEN.dur, endOnSpent: false,
    slots: { a3: { onBall: 'emperor.emperor', offBall: 'emperor.defense' } }, cine: 'emperor.awaken',
    check(ctx) { return AWAKEN.requiresBall && !ctx.p.ball ? 'Must have ball to awaken!' : null; },
    start(ctx) {
      // (the context table's ids aren't refreshed by the meters - they read the slot entry as one id)
      ctx.layer.abilities.refreshUses(ctx.p, ['emperor.emperor', 'emperor.defense']);
      ctx.apply(ctx.p, { id: 'emperor.awakened', name: AWAKEN.name, cat: 'buff', family: 'emperor.awakened', dur: ctx.left, show: false });
    },
  },
  zones: ['emperor.vision'],
  ai: { AI, COUNTER, PERSONALITY },
  dev: {
    forces: [
      { label: 'Drive: right', key: FORCE.driveSide, value: 'right' },
      { label: 'Drive: left', key: FORCE.driveSide, value: 'left' },
      { label: 'Vision: miss', key: FORCE.vision, value: 0 },
      { label: 'Vision: no miss', key: FORCE.vision, value: 0.99 },
    ],
    // targeting overlays, world pixels: the Dribble's confront cone, the band near the 3-point line where the Drive
    // opens the Fade, the Reach range, the Vision radius
    draw(c, p, layer, PPF) {
      const E = layer.engine, h = E.attackHoop(p);
      const dot = (x, y, col) => { c.fillStyle = col; c.fillRect(Math.round(x * PPF), Math.round(y * PPF), 1, 1); };
      const f = p.bodyFacing ?? p.facing ?? 0;
      for (const a of [f - DRIBBLE.cone, f + DRIBBLE.cone]) for (let r = 1; r <= DRIBBLE.range; r += 0.5) dot(p.pos.x + Math.cos(a) * r, p.pos.y + Math.sin(a) * r, PALETTE.main);
      for (let i = 0; i < 48; i++) { if (i % 3) continue; const a = (i / 48) * Math.PI * 2; dot(p.pos.x + Math.cos(a) * REACH.range, p.pos.y + Math.sin(a) * REACH.range, PALETTE.scarlet); }
      for (let i = 0; i < 72; i++) { if (i % 4) continue; const a = (i / 72) * Math.PI * 2; dot(p.pos.x + Math.cos(a) * VISION.radius, p.pos.y + Math.sin(a) * VISION.radius, PALETTE.gold); }
      if (h) for (let i = 0; i < 160; i++) {
        const a = (i / 160) * Math.PI * 2;
        for (const rr of [23.75 - DRIVE.threeNear, 23.75 + DRIVE.threeNear]) { const x = h.x + Math.cos(a) * rr, y = h.y + Math.sin(a) * rr; if (E.inCourt(x, y) && Math.abs(threeLineDist(x, y, h) - DRIVE.threeNear) < 0.6) dot(x, y, PALETTE.white); }
      }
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
export { AI, LINK, SURE, VISION_ON };
