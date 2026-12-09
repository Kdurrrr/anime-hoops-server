// PHANTOM - the Invisible Playmaker (directive 08 §8; docs/anime/phantom.md). Gameplay only: registers the Style, its
// abilities, its Zones and the Star x Phantom reaction on import, headless-safe (no DOM, no canvas). install(anime)
// loads the presentation (fx.js, sfx.js, cine.js) on the page.
//
//   C  (off ball) phantom.first     PHANTOM FIRST (tile "Phantom"): fade out for the opponents (self and teammates
//                                   see a ghost), stay tangible; ANY ball contact (a teammate's pass, an interception,
//                                   a loose ball) = an atomic catch + reveal + instant touch pass to the teammate
//                                   under the aim, through the ball authority. Ends on contact, on his Zone, on stuns,
//                                   on a dead ball and at a safety cap (config FIRST.maxHidden)
//   C  (on ball)  phantom.drive     PHANTOM DRIVE: needs a defender in front ("Someone must be infront of you!"): a
//                                   feint (a false silhouette stays), a faded bypass past him, the reappearance; he
//                                   stands LOST for a moment
//   V             phantom.bulletPass BULLET PASS: an acrobatic flip (steal-proof), then a very fast PROTECTED pass
//   G             VANISHING POINT   the Awakening (quiet mist cinematic; no possession rule) - opens B
//   B             phantom.oop       PHANTOM OOP (awakened, once per Awakening): ball + inside the paint; a RANDOM
//                                   eligible teammate (rolled once on Phantom's seeded stream) cuts to the rim and
//                                   finishes the lob; assist to Phantom, the points once to the finisher
//   T             phantom.dime      DIME: teammates who catch his passes get a short speed boost (family 'speed': no
//                                   stacking with other speed Zones; a new pass refreshes it)
//   (T)           phantom.shadow    SHADOW: the limited 2026 event Zone - registered, OFF the standard pool
//   reaction      star-phantom      Bullet Pass + Star Dash: registered with its conditions, inert without Star
//
// With the play layer on (?play=1) everything goes through the shared interfaces: the touch pass
// (play.pass.addTouchPass), the pass categories (play.pass.throw { category }), the reservation (play.reserve), the
// universal finish (play.finish.alleyOop), the action slot with protection windows. With it off, the engine recipes.
// Presentation hooks: every ability emits 'phantom:*' bus events with exact positions (fx.js draws from them);
// gameplay never waits for or reads them.
import { registerStyle, registerZone } from '../../core/style.js';
import { registerAbility } from '../../core/ability.js';
import { VIS } from '../../core/visibility.js';
import { registerReaction } from '../../play/reactions.js';
import { ACT, EV, PASS_CAT, REASON } from '../../play/contracts.js';
import { ID, PALETTE, FIRST, DRIVE, BULLET, AWAKEN, OOP, DIME, SHADOW, REACTION, PLAY, FORCE, RNG, VSRC } from './config.js';
import { playOf, slotId, slotBusy, occupy, release } from './play.js';
import { unit, D2, angleBetween, aimOf, inPaint, beyondArc, insideArc, defenderInFront } from './court.js';
import { ICONS } from './icons.js';
import { AI } from './ai.js';
import { moveBusy } from '../../core/moves.js';

const at = (p) => ({ x: p.pos.x, y: p.pos.y });
const V = (ctx) => ctx.layer.visibility;
const mineOn = (Vis, p, sources) => !!Vis?.state(p)?.entries?.some((e) => sources.includes(e.source));

// ---------------------------------------------------------------- shared: who is "the teammate under the aim"
// a teammate Phantom may pass to: in the game, standing, a teammate
function mateOk(p, q, E) { return !!q && q !== p && E.inPlay(q) && !q.down && E.sameTeam(p, q); }
// the Styles-layer-only path's aim: the nearest teammate inside the cone around the aim (the play layer uses its own
// highlight, play.pass.target)
function mateInCone(p, E, dir, cone, range) {
  let best = null, bd = Infinity;
  for (const q of E.teammatesOf(p)) {
    if (!mateOk(p, q, E)) continue;
    const dx = q.pos.x - p.pos.x, dy = q.pos.y - p.pos.y, d = Math.hypot(dx, dy);
    if (d > range || d < 0.5 || angleBetween(dir, { x: dx, y: dy }) > cone) continue;
    if (d < bd) { bd = d; best = q; }
  }
  return best;
}
// the receiver p means right now: a named one (the AI's intent.to) if still valid, else the play layer's highlight,
// else (Styles layer) the cone
function aimedMate(p, ctx, named, { cone, range }) {
  const E = ctx.engine, pl = playOf(ctx.layer);
  if (mateOk(p, named, E) && D2(p.pos, named.pos) <= range) return named;
  if (pl) { const q = pl.pass.target(p); return mateOk(p, q, E) ? q : null; }
  return mateInCone(p, E, aimOf(p, ctx.intent), cone, range);
}

// body phasing past one athlete (the bypassed defender) while a run asks for it
function phaseVs(ctx, q) {
  if (ctx.data.phaseOff) return;
  const p = ctx.p;
  ctx.data.phaseOff = ctx.engine.addBodyPairFilter((a, b) => ((a === p && b === q) || (a === q && b === p) ? false : undefined));
  ctx.onEnd(() => { ctx.data.phaseOff?.(); ctx.data.phaseOff = null; });
}
function phaseOffWhenClear(ctx, q) {
  if (!ctx.data.phaseOff || !q) return;
  if (D2(ctx.p.pos, q.pos) < 1.9) return;
  ctx.data.phaseOff(); ctx.data.phaseOff = null;
}

// ================================================================ C (off ball): PHANTOM FIRST
// States (directive §8.4): available -> activating (fade) -> hidden, waiting for contact -> contact acquired ->
// revealing -> automatic pass -> recovery -> cooldown. The run IS the hidden state: `overlap` lets other moves start
// while it waits; every cleanup (visibility entries, the touch pass) is one of its onEnd hooks, so a borrowed copy
// (Copycat) cleans up the same way when its run ends.
function touchTarget(ctx) {
  const pl = playOf(ctx.layer), E = ctx.engine;
  return (q) => {
    const n = ctx.data.aimAt;
    if (mateOk(q, n, E)) return n;
    const h = pl?.pass.target(q);
    return mateOk(q, h, E) ? h : null;
  };
}
function firstContact(ctx, info) {
  const p = ctx.p, D = ctx.data;
  if (D.contact) return;
  D.contact = { how: info.how ?? null, to: info.to ?? null, ok: !!info.ok, fallback: info.fallback ?? null, reason: info.reason ?? null, t: ctx.layer.now() };
  // (the play layer's 'play:transfer' already revealed him; this is the explicit order fx.md §15.9 asks for:
  // visibility first, then the reappear reaction)
  V(ctx)?.reveal(p, 'ball');
  ctx.emit('phantom:first', { stage: 'reappear', at: at(p), to: D.contact.to, how: D.contact.how, ok: D.contact.ok, fallback: D.contact.fallback });
}
// the Styles-layer-only path: contact = he holds the ball; the redirect is the engine's own pass (released ~0.14 s
// later on its arc: the engine has no same-substep throw)
function firstContactEngine(ctx) {
  const p = ctx.p, E = ctx.engine, D = ctx.data;
  const mate = aimedMate(p, ctx, D.aimAt, { cone: FIRST.aimCone, range: FIRST.aimRange });
  V(ctx)?.reveal(p, 'ball');
  let r = null;
  if (mate) r = E.pass(p, mate, 'touch');
  firstContact(ctx, { how: 'catch', to: r?.ok ? mate : null, ok: !!r?.ok, fallback: r?.ok ? null : 'keep', reason: mate ? r?.reason : REASON.NO_HIGHLIGHT });   // (the Styles-layer-only path has no free pass: it always keeps)
}
registerAbility({
  id: 'phantom.first', name: 'PHANTOM', kind: 'base', cooldown: FIRST.cooldown, icon: ICONS.first,
  ai: { cat: 'utility', risk: 0.1 },
  desc: 'Off the ball: vanish from the opponents. The first ball you touch - a pass, an interception, a loose ball - you reappear and pass it on at once to the teammate you aim at.',
  requires: { ball: 'none' },
  target: { kind: 'none' },
  overlap: true,                       // the hidden wait doesn't block his other moves (the Zone, the Awakening)
  interruptible: true,                 // a stun after the commit ends it (community: "some stunning moves can affect it")
  phases: [['fade', FIRST.fade], ['hidden', FIRST.maxHidden]],
  commitAt: 'fade', resolveAt: { phase: 'hidden', at: 0 },
  cancelOn: ['stun', 'dead'],
  copy: { ok: true, why: 'works alone: a hide and a touch pass on the borrower; both are cleaned up when the borrowed run ends', followups: 'none' },
  check(ctx) {
    const p = ctx.p, Vis = V(ctx);
    // no stacking: a second hide on a hidden athlete would only stretch the invisibility
    if (Vis && (Vis.state(p)?.mode === VIS.HIDDEN || mineOn(Vis, p, [VSRC.first, VSRC.fade]))) return 'already hidden';
    if (ctx.layer.abilities.running(p).some((r) => r.ab.id === 'phantom.first' && !r.done)) return 'already hidden';
    return null;
  },
  start(ctx) {
    const p = ctx.p, D = ctx.data, pl = playOf(ctx.layer), Vis = V(ctx);
    D.from = at(p);
    D.aimAt = mateOk(p, ctx.intent?.to, ctx.engine) ? ctx.intent.to : null;     // the AI names its receiver
    D.contact = null; D.revealWhy = null;
    // activating: translucent for the opponents through the fade (then gone at the resolve)
    if (Vis) Vis.set(p, VIS.TRANSLUCENT, { observers: 'opponents', alpha: FIRST.fadeAlpha, dur: FIRST.fade + 0.05, source: VSRC.fade });
    const offR = ctx.bus.on('vis:reveal', (e) => { if (e.who === p && !D.revealWhy) D.revealWhy = e.why; });
    ctx.onEnd(offR);
    // waiting for contact from the first frame on (a ball touched during the fade redirects too)
    if (pl) {
      const off = pl.pass.addTouchPass(p, {
        target: touchTarget(ctx), category: FIRST.touchCategory, fallback: FIRST.fallback, source: ctx.ab.id,
        speed: pl.P('pass.speed', p) * FIRST.touchSpeedMul, until: Infinity,
        onTouch: (info) => firstContact(ctx, info),
      });
      ctx.onEnd(off);
    }
    ctx.onEnd(() => {
      // a reveal fade only if he is still hidden by us (an ordinary end: the safety cap, a dead ball)
      if (Vis && mineOn(Vis, p, [VSRC.first, VSRC.fade])) { Vis.clear(p, VSRC.fade); if (mineOn(Vis, p, [VSRC.first])) Vis.reveal(p, 'force'); }
      ctx.emit('phantom:first', { stage: 'end', at: at(p), why: D.contact ? 'contact' : D.revealWhy || D.endWhy || 'time' });
    });
    ctx.emit('phantom:first', { stage: 'fade', at: D.from, aimAt: D.aimAt });
  },
  // hidden: gone for the opponents, a ghost for himself and his teammates (core/visibility.js per observer)
  resolve(ctx) {
    const p = ctx.p, D = ctx.data, Vis = V(ctx);
    if (D.contact) return { ok: true, end: true, result: { contact: D.contact.how, to: D.contact.to?.name ?? null } };
    if (D.revealWhy) return { ok: true, end: true, result: { revealed: D.revealWhy } };
    if (Vis) {
      Vis.clear(p, VSRC.fade);
      Vis.set(p, VIS.HIDDEN, { observers: 'opponents', selfAlpha: FIRST.selfAlpha, mateAlpha: FIRST.mateAlpha, dur: FIRST.maxHidden, revealOn: ['ball', 'zone', 'stun'], source: VSRC.first });
      D.hidden = true;
    }
    ctx.emit('phantom:first', { stage: 'hidden', at: at(p) });
    return { ok: true, result: { hidden: true } };
  },
  step(ctx) {
    const p = ctx.p, D = ctx.data, pl = playOf(ctx.layer), Vis = V(ctx);
    // the AI may re-aim while it waits (intent of a later activation is not available: brains set p.anime data)
    if (D.contact) { ctx.next(); return; }
    if (!pl && p.ball) { firstContactEngine(ctx); ctx.next(); return; }
    if (!ctx.engine.isLive()) { D.endWhy = 'dead ball'; ctx.next(); return; }
    // revealed by anything else (his Zone, a stun, visibility's own cap): the hide is over
    if (D.hidden && Vis && !mineOn(Vis, p, [VSRC.first])) { D.endWhy = D.revealWhy || 'revealed'; ctx.next(); }
  },
});

// ================================================================ C (on ball): PHANTOM DRIVE
// "Distracts a defender standing in front of you so you can dribble past" (community). A feint (the false silhouette
// stays at the start), the fade and the bypass past him (phasing through his body only), the reappearance beyond.
function driveSide(ctx, q) {
  const p = ctx.p, F = unit(q.pos.x - p.pos.x, q.pos.y - p.pos.y), R = { x: -F.y, y: F.x };
  if (ctx.layer.rng.pending(p, FORCE.driveSide)) { const v = ctx.rngFor(FORCE.driveSide).next(); return v === 'left' ? -1 : 1; }
  const d = ctx.intent?.dir;
  if (d && (d.x || d.y)) { const s = Math.sign(d.x * R.x + d.y * R.y); if (s) return s; }
  // the ball hand's side (a right-hander goes right)
  return (p.dr?.hand ?? 1) >= 0 ? 1 : -1;
}
function driveExit(ctx, q, s) {
  const p = ctx.p, E = ctx.engine, F = unit(q.pos.x - p.pos.x, q.pos.y - p.pos.y), R = { x: -F.y, y: F.x };
  const raw = { x: q.pos.x + F.x * DRIVE.behind + R.x * s * DRIVE.side, y: q.pos.y + F.y * DRIVE.behind + R.y * s * DRIVE.side };
  const c = E.clampToBounds(raw.x, raw.y, DRIVE.margin);
  // never an exit beyond the playable court: a squeezed exit that isn't past him is no bypass
  const past = (c.x - q.pos.x) * F.x + (c.y - q.pos.y) * F.y;
  if (D2(c, raw) > 0.75 || past < 1 || D2(c, p.pos) < DRIVE.minExit) return null;
  return c;
}
function drivePlan(ctx) {
  const p = ctx.p, E = ctx.engine, pl = playOf(ctx.layer);
  const f = defenderInFront(p, E, ctx.status, aimOf(p, ctx.intent, pl), { range: DRIVE.frontRange, cone: DRIVE.frontCone });
  if (!f) return { why: DRIVE.toast };
  const s0 = driveSide(ctx, f.q);
  for (const s of [s0, -s0]) { const x = driveExit(ctx, f.q, s); if (x) return { q: f.q, side: s, exit: x }; }
  return { why: 'no room' };
}
registerAbility({
  id: 'phantom.drive', name: 'PHANTOM DRIVE', kind: 'base', cooldown: DRIVE.cooldown, icon: ICONS.drive,
  ai: { cat: 'move', risk: 0.2, dist: DRIVE.behind + DRIVE.frontRange },
  desc: 'With the ball, a defender in front: misdirect him, fade, and slip past - he only sees you once you are behind him.',
  requires: { ball: 'own', airborne: false },
  target: { kind: 'none' },
  phases: [['feint', DRIVE.feint], ['slip', DRIVE.slip], ['reappear', DRIVE.reappear]],
  commitAt: 'feint', resolveAt: { phase: 'slip', at: 0 },
  cancelOn: ['stun', 'ballLost', 'dead'],
  whiff: 'refund',
  copy: { ok: true, why: 'works alone: a bypass of the defender in front; the borrower\'s fade ends with the run', followups: 'none' },
  // (official toast "Someone must be infront of you!" - kept; a press a moment early waits for him: directive 09 §16.3)
  acquire: { window: DRIVE.acquireWindow, reasons: [DRIVE.toast] },
  check(ctx) {
    const p = ctx.p;
    if (moveBusy(p)) return 'busy';
    const plan = drivePlan(ctx);
    if (plan.why) return plan.why;              // "Someone must be infront of you!" - nothing is spent
    return slotBusy(ctx);
  },
  start(ctx) {
    const p = ctx.p, D = ctx.data, plan = drivePlan(ctx);
    Object.assign(D, { from: at(p), q: plan.q || null, side: plan.side || 1, exit: plan.exit || null, why: plan.why || null });
    occupy(ctx, [['feint', DRIVE.feint], ['slip', DRIVE.slip]], { protect: PLAY.driveProtect });
    // the false silhouette: presentation draws it where he WAS (a world-space effect, so it gives nothing away)
    ctx.emit('phantom:drive', { stage: 'feint', from: D.from, victim: D.q, exit: D.exit, side: D.side });
    // faded for the opponents through the feint and the slip; the ball stays drawn (translucent, not hidden)
    V(ctx)?.set(p, VIS.TRANSLUCENT, { observers: 'opponents', alpha: DRIVE.fadeAlpha, dur: DRIVE.feint + DRIVE.slip + 0.05, revealOn: ['stun', 'zone'], source: VSRC.drive });
    ctx.onEnd(() => { const Vis = V(ctx); if (Vis && mineOn(Vis, p, [VSRC.drive])) Vis.reveal(p, 'force'); });
  },
  resolve(ctx) {
    const p = ctx.p, E = ctx.engine, D = ctx.data, pl = playOf(ctx.layer), q = D.q;
    if (!q || !D.exit) return { ok: false, reason: D.why || DRIVE.toast };
    if (!p.ball) return { ok: false, reason: 'ball lost' };
    // the exit again from where everyone stands now (he may have stepped); refused if it left the court
    const exit = driveExit(ctx, q, D.side) || driveExit(ctx, q, -D.side);
    if (!exit) return { ok: false, reason: 'no room' };
    D.exit = exit;
    phaseVs(ctx, q);
    const dist = D2(p.pos, exit), speed = Math.min(40, Math.max(DRIVE.speed, dist / DRIVE.slip));
    const r = pl ? pl.move.dash(p, { to: exit, speed, ball: 'carry', act: slotId(ctx.ab.id), face: Math.atan2(exit.y - p.pos.y, exit.x - p.pos.x) })
      : E.drive(p, { to: exit, dist, speed, ball: 'carry' });
    D.drive = r.ok ? r.handle : null;
    // the defender's reaction: he lost Phantom (adaptation: a short stun named LOST)
    const s = E.stun(q, DRIVE.lost, { by: p, source: ctx.ab.id, name: 'LOST' });
    ctx.emit('phantom:drive', { stage: 'slip', from: at(p), exit, victim: q, resisted: !s });
    return { ok: true, result: { victim: q.name, exit: { x: +exit.x.toFixed(2), y: +exit.y.toFixed(2) }, side: D.side, lost: !!s } };
  },
  enter: {
    reappear(ctx) {
      const p = ctx.p, D = ctx.data;
      if (D.drive && !D.drive.done) D.drive.stop?.('reappear');
      release(ctx, 'reappear');
      V(ctx)?.reveal(p, 'force');
      ctx.emit('phantom:drive', { stage: 'reappear', at: at(p), victim: D.q });
    },
  },
  step(ctx) { if (ctx.phase === 'reappear') phaseOffWhenClear(ctx, ctx.data.q); },
  end(ctx) { const d = ctx.data.drive; if (d && !d.done) d.stop?.('ability end'); },
});

// ================================================================ V: BULLET PASS
// The flip (steal-proof: both steal kinds refused by i-frames), then a very fast pass in the PROTECTED category (the
// 2026 wiki: "can't be stolen during or after the animation"). A Star x Phantom reaction (if Star ever exists) turns
// the pass into the reaction's cinematic pass to the Star teammate.
function bulletMate(ctx) { return aimedMate(ctx.p, ctx, ctx.intent?.to, { cone: BULLET.cone, range: BULLET.range }); }
registerAbility({
  id: 'phantom.bulletPass', name: 'BULLET PASS', kind: 'base', cooldown: BULLET.cooldown, icon: ICONS.bullet,
  ai: { cat: 'pass', risk: 0.1, dist: BULLET.range },
  desc: 'A flip and a pass that arrives almost instantly. It can\'t be stolen during the flip, nor intercepted in the air.',
  requires: { ball: 'own' },
  target: { kind: 'none' },
  phases: [['flip', BULLET.flip], ['release', BULLET.release], ['recover', BULLET.recover]],
  commitAt: 'flip', resolveAt: { phase: 'release', at: 0 },
  cancelOn: ['stun', 'ballLost', 'dead'],
  whiff: 'refund',
  copy: { ok: true, why: 'works alone: a protected pass to the borrower\'s teammate', followups: 'none' },
  check(ctx) {
    const p = ctx.p;
    if (p.move?.shot) return 'shooting';
    if (!bulletMate(ctx)) return REASON.NO_HIGHLIGHT;
    return slotBusy(ctx);
  },
  start(ctx) {
    const p = ctx.p, D = ctx.data;
    D.to = bulletMate(ctx); D.from = at(p); D.reaction = null; D.reactionR = null; D.reactionCtx = null;
    occupy(ctx, [['flip', BULLET.flip], ['release', BULLET.release]], { protect: PLAY.bulletProtect, move: 'locked' });
    ctx.emit('phantom:bullet', { stage: 'flip', at: D.from, to: D.to });
  },
  resolve(ctx) {
    const p = ctx.p, E = ctx.engine, D = ctx.data, pl = playOf(ctx.layer);
    if (!p.ball) return { ok: false, reason: 'ball lost' };
    const star = mateOk(p, D.reaction, E) ? D.reaction : null;
    const to = star || (mateOk(p, D.to, E) ? D.to : bulletMate(ctx));
    if (!to) return { ok: false, reason: REASON.NO_HIGHLIGHT };
    const category = star ? PASS_CAT.CINEMATIC : BULLET.category;
    // (the reaction reserved Phantom, Star and the ball as one transaction: the pass goes through that reservation)
    const R = star && D.reactionR?.state === 'live' ? D.reactionR : null;
    let r;
    if (R) r = R.throw(p, { to, category, speed: BULLET.speed, style: 'bullet' });
    else if (pl) r = pl.pass.throw(p, { to, category, speed: BULLET.speed, style: 'bullet' });
    else r = E.pass(p, to, 'bullet');
    if (!r?.ok) { if (R) R.cancel('pass refused'); return { ok: false, reason: r?.reason || 'refused' }; }
    if (star && pl) { if (pl.reactions?.handoff && D.reactionCtx) pl.reactions.handoff(D.reactionCtx, { window: REACTION.handoffWindow }); else reactionFinish(ctx, star); }
    ctx.emit('phantom:bullet', { stage: 'release', at: at(p), to, ball: r.ball || null, category, reaction: !!star });
    return { ok: true, result: { to: to.name, category, reaction: !!star } };
  },
});
// (the old finish, kept for a play layer without reactions.handoff: the Star teammate catches and dunks - since directive
// 10 the hand-off in play/reactions.js runs Star's registered finisher instead)
function reactionFinish(ctx, q) {
  const pl = playOf(ctx.layer), E = ctx.engine;
  let done = false;
  const off = ctx.bus.on(EV.PASS_CATCH, (e) => {
    if (done || e.who !== q || e.from !== ctx.p) return;
    done = true; off();
    pl.block.unblockable(q, { by: 'all', dur: OOP.unblockable, source: REACTION.id });
    pl.actions.end(q, 'reaction', ACT.CATCH);
    pl.finish.alleyOop(q, { ability: true, kind: 'dunk' });
  });
  E.after?.(3, () => { if (!done) { done = true; off(); } });
}

// ================================================================ B (awakened): PHANTOM OOP
// "A one-use cutscene alley-oop to a random teammate. You need the ball and must be inside the paint" (community).
// The teammate is rolled ONCE at the activation on Phantom's seeded stream among the eligible ones (in the game,
// standing, in control, not in another reservation) in world order - never the nearest or the best by design.
export function oopEligible(p, layer) {
  const E = layer.engine, pl = playOf(layer);
  return E.teammatesOf(p).filter((q) => mateOk(p, q, E) && !layer.status.noControl(q) && !(pl?.reserve?.of?.(q)));
}
function oopLand(h, q) {
  const side = q ? Math.sign(q.pos.y - h.y) || 1 : 1;
  return { x: h.x + h.dir * OOP.land, y: h.y + side * 1.2 };
}
registerAbility({
  id: 'phantom.oop', name: 'PHANTOM OOP', kind: 'awakened', cooldown: 0, uses: OOP.uses, icon: ICONS.oop,
  ai: { cat: 'pass', risk: 0.05 },
  desc: 'Once per Awakening, with the ball in the paint: a lob for a random teammate who cuts and finishes. Your assist, his points.',
  requires: { ball: 'own', awakened: true, airborne: false },
  target: { kind: 'none' },
  phases: [['call', OOP.call], ['lob', OOP.lob], ['flight', OOP.flight], ['finish', OOP.finish]],
  commitAt: 'call', resolveAt: { phase: 'lob', at: 0 },
  cancelOn: ['stun', 'ballLost', 'dead'],
  interruptible: false,               // (the lob is already in the air: Phantom's stun after it changes nothing)
  whiff: 'refund',
  copy: { ok: false, why: 'a once-per-Awakening team cutscene tied to Phantom\'s Awakening (not in directive 08 §9.12\'s copy list)' },
  check(ctx) {
    const p = ctx.p;
    if (moveBusy(p)) return 'busy';
    if (!inPaint(p, ctx.engine)) return 'not in the paint';
    if (!oopEligible(p, ctx.layer).length && OOP.solo === 'refuse') return 'no teammate';
    return slotBusy(ctx);
  },
  start(ctx) {
    const p = ctx.p, E = ctx.engine, D = ctx.data, pl = playOf(ctx.layer), h = E.attackHoop(p);
    const list = oopEligible(p, ctx.layer);
    // rolled once and stored (a forced roll, dev only, is the index)
    D.mate = list.length ? list[Math.min(list.length - 1, Math.max(0, ctx.rngFor(RNG.oop).int(list.length)))] : null;
    D.pool = list.map((q) => q.name);
    D.hoop = h; D.land = oopLand(h, D.mate); D.solo = !D.mate;
    if (pl && D.mate) {
      const r = pl.reserve.take({ by: p, who: [D.mate], ball: true, kind: 'phantom.oop', prio: 2, allow: [ACT.CATCH, ACT.DUNK, ACT.LAYUP], cancelOn: ['leave', 'dead'], dur: OOP.call + OOP.lob + OOP.flight + OOP.finish + 0.5 });
      if (r.ok) { D.R = r.R; ctx.onEnd(() => { if (D.R?.state === 'live') D.R.end('done'); }); } else D.fail = r.reason;
    }
    occupy(ctx, [['call', OOP.call], ['lob', OOP.lob]], { move: 'locked' });
    ctx.emit('phantom:oop', { stage: 'call', at: at(p), mate: D.mate, pool: D.pool, land: D.land, solo: D.solo });
    // the receiver's cut to the rim, from the call on (no fake teammate: solo has no cut)
    if (D.mate && !D.fail) {
      const q = D.mate, face = Math.atan2(h.y - D.land.y, h.x - D.land.x);
      const r = pl ? pl.move.dash(q, { to: D.land, speed: OOP.runSpeed, face }) : E.drive(q, { to: D.land, dist: D2(q.pos, D.land), speed: OOP.runSpeed });
      D.run = r?.ok ? r.handle : null;
    }
  },
  resolve(ctx) {
    const p = ctx.p, E = ctx.engine, D = ctx.data, pl = playOf(ctx.layer);
    if (D.fail) return { ok: false, reason: D.fail };
    if (!p.ball) return { ok: false, reason: 'ball lost' };
    release(ctx, 'lob');
    if (D.solo) {
      // 1v1 / practice: his own lob, finished as a layup (the play layer's "in 1v1 alley-oops become layups")
      const r = pl ? pl.finish.alleyOop(p, { ability: true, solo: true }) : { ok: E.shoot(p) };
      if (!r?.ok && !r?.buffered) return { ok: false, reason: r?.reason || 'no shot' };
      ctx.emit('phantom:oop', { stage: 'lob', at: at(p), mate: null, solo: true });
      return { ok: true, result: { solo: true } };
    }
    const q = D.mate;
    if (!mateOk(p, q, E)) return { ok: false, reason: 'no teammate' };
    let r;
    if (pl) {
      // the lob: a cinematic pass (no interception; survives a stunned receiver) owned by the reservation
      r = D.R ? D.R.throw(p, { to: q, category: PASS_CAT.CINEMATIC, speed: OOP.lobSpeed, style: 'oop' }) : pl.pass.throw(p, { to: q, category: PASS_CAT.CINEMATIC, speed: OOP.lobSpeed, style: 'oop' });
      if (r?.ok) {
        const off = ctx.bus.on(EV.PASS_CATCH, (e) => {
          if (e.who !== q || D.caught) return;
          D.caught = true;
          D.R?.releaseBall();                                  // (his finish releases the ball, not the reservation)
          pl.block.unblockable(q, { by: 'all', dur: OOP.unblockable, source: ctx.ab.id });
          pl.actions.end(q, 'oop', ACT.CATCH);
          let f = pl.finish.alleyOop(q, { ability: true, kind: 'dunk' });
          if (!f?.ok && !f?.buffered) f = pl.actions.start(q, ACT.DUNK, { oop: true }, { force: true });
          D.finish = { ok: !!(f?.ok || f?.buffered), reason: f?.reason ?? null };
          ctx.emit('phantom:oop', { stage: 'catch', at: at(q), mate: q });
        });
        ctx.onEnd(off);
      }
    } else r = E.pass(p, q, 'oop');
    if (!r?.ok) return { ok: false, reason: r?.reason || 'refused' };
    ctx.emit('phantom:oop', { stage: 'lob', at: at(p), mate: q, land: D.land, ball: r.ball || null });
    return { ok: true, result: { mate: q.name, pool: D.pool } };
  },
  step(ctx) {
    // the Styles-layer-only path: the receiver finishes with the engine's sure shot as soon as he holds it
    const D = ctx.data;
    if (playOf(ctx.layer) || !D.mate || D.caught || ctx.phase === 'call') return;
    if (D.mate.ball) { D.caught = true; const r = ctx.engine.launchExact(D.mate, D.hoop, { timeout: 1.2 }); D.finish = { ok: !!r.ok, reason: r.reason ?? null }; ctx.emit('phantom:oop', { stage: 'catch', at: at(D.mate), mate: D.mate }); }
  },
  end(ctx) { const d = ctx.data.run; if (d && !d.done) d.stop?.('oop end'); },
});

// ================================================================ T: Zone DIME
// "Teammates gain a speed boost for a few seconds when you pass to them" (in-game text, quoted on the wiki).
export const DIME_STATUS = 'phantom.dime.boost';
export function dimeBoost(layer, by, q) {
  const caps = { runSpeed: { mul: DIME.boost } };
  if (playOf(layer)) Object.assign(caps, PLAY.dimePP);
  // the receiver only (never Phantom's invisibility); family 'speed' = no stacking with other speed Zones; the same id
  // refreshes the timer (stack 'refresh'), never a second modifier. Its own source, so it runs its few seconds even if
  // the Zone ends meanwhile.
  const s = layer.status.apply(q, { id: DIME_STATUS, name: 'DIME', cat: 'buff', family: DIME.family, stack: DIME.refresh, source: DIME_STATUS, by, caps, dur: DIME.boostDur });
  layer.bus.emit('phantom:dime', { who: by, to: q, at: { x: q.pos.x, y: q.pos.y }, refreshed: !!s && s.t0 < layer.now() - 1e-9 });
  return s;
}
registerZone({
  id: 'phantom.dime', name: 'DIME', style: ID, dur: DIME.dur,
  blurb: 'Teammates you pass to get a burst of speed for a few seconds.',
  // directive 11 (docs/anime/zones.md): what this Zone does, general (any Style) or Style-specific
  components: [
    { id: 'boost', kind: 'general', tag: 'passing', text: 'A teammate you pass to gets a burst of speed for a few seconds' },
  ],
  start(ctx) {
    const p = ctx.p, D = ctx.data;
    if (playOf(ctx.layer)) {
      D.off = ctx.bus.on(EV.PASS_CATCH, (e) => { if (e.from === p && e.who && e.who !== p && ctx.engine.sameTeam(p, e.who)) dimeBoost(ctx.layer, p, e.who); });
    }
    D.last = ctx.engine.holderOf();
  },
  // the Styles-layer-only path: a change of holder from Phantom to a teammate is his completed pass
  step(ctx) {
    if (playOf(ctx.layer)) return;
    const p = ctx.p, D = ctx.data, h = ctx.engine.holderOf();
    if (h && h !== D.last) { if (D.last === p && h !== p && ctx.engine.sameTeam(p, h)) dimeBoost(ctx.layer, p, h); D.last = h; }
  },
  end(ctx) { ctx.data?.off?.(); },
});

// ================================================================ T (optional): Zone SHADOW (limited 2026 event)
// "Shadow dribbles, extra dribble and significantly increased passing speed" (community). Registered so a dev or a
// mode can equip it explicitly (layer.equip(p, 'phantom', { zone: 'phantom.shadow' })); NOT in the standard pool
// unless SHADOW.enabled. Each dribble burst is a short vanish (translucent for everyone) and a reappearance at the plant.
export const SHADOW_STATUS = 'phantom.shadow.hands';
registerZone({
  id: 'phantom.shadow', name: 'SHADOW', style: ID, dur: SHADOW.dur, limited: true,
  hidden: !SHADOW.enabled,       // (directive 11: off every pick while the Limited event is off, as ACE's Formless)
  blurb: 'Limited event Zone: shadow dribbles that vanish and reappear, one more dribble, much faster passes.',
  // directive 11 (docs/anime/zones.md): what this Zone does, general (any Style) or Style-specific
  components: [
    { id: 'vanish', kind: 'general', tag: 'dribble', text: 'Your dribble bursts vanish and reappear' },
    { id: 'hands', kind: 'general', tag: 'passing', text: 'One more dribble and much faster passes' },
  ],
  start(ctx) {
    const p = ctx.p, pl = playOf(ctx.layer), D = ctx.data;
    ctx.apply(p, { id: SHADOW_STATUS, name: 'SHADOW', cat: 'buff', family: 'phantom.shadow', caps: pl ? { ...PLAY.shadowPP } : { handSpeed: { mul: 1.1 } }, dur: ctx.left, show: false });
    if (pl) {
      D.off = ctx.bus.on('play:dribble', (e) => {
        if (e.who !== p) return;
        const Vis = ctx.layer.visibility;
        if (e.phase === 'burst') { Vis?.set(p, VIS.TRANSLUCENT, { observers: 'all', alpha: SHADOW.vanishAlpha, dur: (e.T || 0.3) + 0.05, revealOn: ['stun'], reveal: 0.06, source: VSRC.shadow }); ctx.emit('phantom:shadow', { stage: 'vanish', at: at(p) }); }
        else if (e.phase === 'plant' || e.phase === 'end') { if (Vis && mineOn(Vis, p, [VSRC.shadow])) { Vis.clear(p, VSRC.shadow); ctx.emit('phantom:shadow', { stage: 'reappear', at: at(p) }); } }
      });
    }
  },
  end(ctx) { ctx.data?.off?.(); ctx.layer.visibility?.clear(ctx.p, VSRC.shadow); },
});

// ================================================================ Star x Phantom chemical reaction
// Directive 10 (community, Star wiki 2026-11-28 + Phantom wiki 2026-08-27; STYLES3-PLAN "Decisions after research"):
// Phantom, with the ball, uses Bullet Pass to a Star teammate in an ACTIVE Sprint (star.sprint, or started it within the
// window), Star on the opponent's half heading to that hoop. It reserves Phantom, Star and the ball as one transaction,
// spends BOTH Bullet Pass (its own commit) and Sprint (cooldowns.partner 'own'); the pass goes cinematic and, when Star
// catches it, Star's registered finisher (registerReactionFinisher) dunks through the shared finish / impact - the
// default is the alley-oop. Spectators are never in it (reactions.js: engine.inPlay). The May 2025 "inside the key"
// gate (hoopGate) and directive 08's passer-beyond-the-arc rule (passerGate) are kept as options, off by default.
// The spec builder is exported so a test can check the conditions against a stand-in partner Style.
// (the heading: his velocity when he is moving, else the direction his running Sprint was aimed, else his facing)
const headingTo = (q, h, cosMin, layer, abilityId) => {
  const v = Math.hypot(q.vel.x, q.vel.y), dx = h.x - q.pos.x, dy = h.y - q.pos.y, l = Math.hypot(dx, dy) || 1;
  let ux, uy;
  if (v > 3) { ux = q.vel.x / v; uy = q.vel.y / v; }
  else {
    const d = layer?.abilities?.running(q).find((r) => r.ab.id === abilityId)?.intent?.dir, n = d ? Math.hypot(d.x, d.y) : 0;
    if (n > 1e-6) { ux = d.x / n; uy = d.y / n; } else { ux = Math.cos(q.facing || 0); uy = Math.sin(q.facing || 0); }
  }
  return (ux * dx + uy * dy) / l >= cosMin - 1e-9;
};
export function starPhantomSpec({ id = REACTION.id, partnerStyle = REACTION.partnerStyle, partnerAbility = REACTION.partnerAbility, hoopGate = REACTION.hoopGate, passerGate = REACTION.passerGate, headingCos = REACTION.headingCos } = {}) {
  return {
    id, styles: [ID, partnerStyle],
    initiator: { style: ID, ability: 'phantom.bulletPass' },
    partner: { style: partnerStyle, ability: partnerAbility },
    team: 'same', ball: 'initiator', window: REACTION.window, on: 'commit',
    reserve: { ball: true, kind: id },          // (the reservation kind = the reaction id: parity dunk.source has a row for it)
    cooldowns: { partner: 'own' },
    unblockable: OOP.unblockable,
    court(p, q, c) {
      const E = c.layer.engine, h = E.attackHoop(p);
      if (!h) return 'no hoop';
      if (E.half(q) !== 'attack') return 'partner not on the attacking half';
      if (headingCos != null && !headingTo(q, h, headingCos, c.layer, partnerAbility)) return 'partner not heading to the hoop';
      if (hoopGate && !insideArc(h, q.pos.x, q.pos.y)) return 'partner outside the arc';
      if (passerGate && !beyondArc(h, p.pos.x, p.pos.y)) return 'passer inside the arc';
      return null;
    },
    onTrigger(c) { if (c.run?.data) { c.run.data.reaction = c.q; c.run.data.reactionR = c.R || null; c.run.data.reactionCtx = c; } return { partner: c.q?.name ?? null }; },
    meta: { cinematic: REACTION.cinematic, points: REACTION.points, consumes: 'phantom.bulletPass (its own commit) and the partner Sprint (cooldowns.partner own)' },
  };
}
export const STAR_REACTION = registerReaction(starPhantomSpec());

// ================================================================ the Style
registerStyle({
  id: ID, name: 'PHANTOM', title: 'The Invisible Playmaker', rarity: 'epic',
  desc: 'Point guard and team support (Basketball: Zero Phantom; Tetsuya Kuroko). Plays for the others.',
  blurb: 'Vanish off the ball, redirect every pass you touch, slip past your man, thread passes nobody can steal.',
  palette: PALETTE,
  passive: null,
  // C reads "Phantom Drive" with the ball and "Phantom" without (observed tiles, J_2i3UrJWps 0:13 vs 4:28)
  slots: { a1: { onBall: 'phantom.drive', offBall: 'phantom.first' }, a2: 'phantom.bulletPass' },
  moves: [['C', 'PHANTOM (off the ball)'], ['C', 'PHANTOM DRIVE (with the ball)'], ['V', 'BULLET PASS'], ['G', AWAKEN.name], ['B', 'PHANTOM OOP'], ['T', 'DIME']],
  zoneInfo: [{ id: 'phantom.dime', name: 'DIME', blurb: 'Teammates you pass to get a burst of speed for a few seconds.' },
    ...(SHADOW.enabled ? [{ id: 'phantom.shadow', name: 'SHADOW', blurb: 'Limited: shadow dribbles, one more dribble, much faster passes.' }] : [])],
  zones: SHADOW.enabled ? ['phantom.dime', 'phantom.shadow'] : ['phantom.dime'],
  awakening: {
    id: 'phantom.awaken', name: AWAKEN.name, requires: null, dur: AWAKEN.dur, endOnSpent: false,
    slots: { a3: 'phantom.oop' }, cine: 'phantom.vanishingPoint',
    // quiet: no stat buff (none documented); the presentation is the mist cinematic (cine.js)
    start(ctx) { ctx.emit('phantom:awaken', { stage: 'start', at: at(ctx.p) }); },
  },
  ai: AI,
  dev: {
    forces: [
      { label: 'Oop: 1st eligible', key: FORCE.oopPick, value: 0 },
      { label: 'Oop: 2nd eligible', key: FORCE.oopPick, value: 1 },
      { label: 'Oop: 3rd eligible', key: FORCE.oopPick, value: 2 },
      { label: 'Drive: left', key: FORCE.driveSide, value: 'left' },
      { label: 'Drive: right', key: FORCE.driveSide, value: 'right' },
    ],
    // targeting overlays (world pixels): the Drive's front cone and the paint check. Never drawn for a Phantom the
    // page's viewer can't fully see (a debug overlay must not reveal him)
    draw(c, p, layer, PPF) {
      if ((layer.visibility?.view(p) ?? 1) < 0.999) return;
      const dot = (x, y, col) => { c.fillStyle = col; c.fillRect(Math.round(x * PPF), Math.round(y * PPF), 1, 1); };
      const f = p.bodyFacing ?? p.facing ?? 0;
      for (const a of [f - DRIVE.frontCone, f + DRIVE.frontCone]) for (let r = 1; r <= DRIVE.frontRange; r += 0.5) dot(p.pos.x + Math.cos(a) * r, p.pos.y + Math.sin(a) * r, PALETTE.main);
      const inP = inPaint(p, layer.engine);
      dot(p.pos.x, p.pos.y - 3, inP ? PALETTE.white : PALETTE.gray);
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
