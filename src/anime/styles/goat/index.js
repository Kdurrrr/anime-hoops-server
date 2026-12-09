// GOAT - the Greatest Of All Time (request 13 section 10; docs/anime/goat.md; evidence docs/research/bbz-styles4-goat.md).
// Gameplay only: registers the Style, its abilities, its Zone and its live Awakening on import, headless-safe (no DOM,
// no canvas). install(anime) loads the presentation (fx.js, sfx.js, cine.js) on the page.
//
//   C  (on ball)  goat.dribble       GOAT DRIBBLE: a low crossover (the ball changes hands, the shoulders sell the other
//                                    way), then a burst - longer past a defender right in front of him, who is knocked
//                                    down as Goat goes by. Ending at or inside the arc unlocks SKY LOB LAYUP in C
//   C  (follow)   goat.skyLob        SKY LOB LAYUP: in the paint - one euro step to a side, one across, a soft high
//                                    one-handed lob layup. Blockable
//   C  (off ball) goat.charge        GOAT CHARGE: horns, head down, a steerable charge: opponents in his way are thrown
//                                    down and the ball is knocked out of their hands. As a goat he can't be
//                                    ankle-broken and can't pick the ball up - he only knocks it on
//   V             goat.sleepShot     SLEEP SHOT: from outside the paint in the attacking half: a quick release at the
//                                    arc, a slower fadeaway from deep - it goes in unless blocked; opponents who jump
//                                    before he leaves the floor fall down; then he lies down for a moment
//   G             THE GOAT           the Awakening (needs the ball; the live cinematic goat.theGoat); passive TRUE GOAT
//                                    for the whole Awakening: horns, a faster run
//   C  (awakened) goat.fullCourtGreen FULL COURT GREEN (once): from his own half, the charge-up and a full-court shot that
//                                    goes in - ordinary blocks can't touch it, enhanced (ability) blocks still can
//   B  (awakened) goat.moonShot      MOON SHOT (once): a three out to half court: the court goes to space, he spins
//                                    the ball, the fadeaway - a special scoring transaction: 3, registered once
//   T             goat.chef          CHEF: faster, longer, better-aimed shots; a jump shot that would miss has one 10%
//                                    roll to be turned into a sure three (one transaction, scored once)
// Every outcome is decided here in sim code (play.ball, play.shoot, play.finish, play.reserve, play.score, play.forms);
// every one emits 'goat:*' bus events with exact positions; fx / sfx / cine / live only draw them. Determinism: the one
// roll (Chef) is the Zone's own seeded stream (layer.rng.for); sim time only.
import { registerStyle, registerZone } from '../../core/style.js';
import { registerAbility } from '../../core/ability.js';
import { ACT, EV, PROT, PROT_KIND, CAUSE } from '../../play/contracts.js';
import { SHOOT_EV, faceBody, solveFlight } from '../../play/shoot.js';
import { FINISH_EV } from '../../play/finish.js';
import { registerAttack, GUARD_CATS } from '../../play/guard.js';
import { registerLiveScript } from '../../live/scripts/index.js';
import { ID, PALETTE, DRIBBLE, SKY, CHARGE, SLEEP, AWAKEN, GREEN, MOON, CHEF } from './config.js';
import { playOf, slotId, slotBusy, occupy, release, assistedShot, SURE } from './play.js';
import { unit, D2, rimOf, rimDist } from './court.js';
import { defenderAhead, skySpot, sleepSpot, greenSpot, moonSpot } from './targets.js';
import { ICONS } from './icons.js';
import { AI } from './ai.js';
import LIVE, { ULT_KIT } from './live.js';
import { moveBusy } from '../../core/moves.js';

const at = (p) => ({ x: p.pos.x, y: p.pos.y, z: p.z || 0 });
const bat = (b) => ({ x: b.x, y: b.y, z: b.z });
const NEED_PLAY = 'needs the play layer';
const now = (ctx) => ctx.layer.now();
const eidOf = (ctx, move) => `goat.${move}@${ctx.p.anime?.key ?? ctx.p.name}@${Math.round(ctx.layer.now() * 120)}`;
const isHuman = (ctx) => { const pl = playOf(ctx.layer); return pl ? !!pl.input?.isHuman?.(ctx.p) : !!ctx.p.isPlayer; };
function stickOf(ctx) { const g = ctx.layer.gate, d = g?.stick ? g.stick(ctx.p) : g?.rawInput?.(ctx.p)?.dir; return d && Math.hypot(d.x, d.y) > 0.1 ? unit(d.x, d.y) : null; }
const refreshMods = (pl, p) => { try { pl?.mods?.refresh?.(p); } catch { /* (no mods) */ } };
function on(ctx, type, fn) { const off = ctx.bus.on(type, fn); ctx.onEnd(off); return off; }
const ang = (v) => Math.atan2(v.y, v.x);

// the attacks this kit makes against other athletes' protections (play.guard)
registerAttack('goat.dribble', { family: 'displace', against: [GUARD_CATS.DISPLACE, PROT.CINE] });
registerAttack('goat.charge', { family: 'knock', against: [GUARD_CATS.KNOCK, GUARD_CATS.DISPLACE, PROT.STEAL_ABILITY, PROT.BALL, PROT.CINE] });
registerAttack('goat.sleepShot', { family: 'displace', against: [GUARD_CATS.DISPLACE, PROT.CINE] });
const guardOpen = (pl, q, id, p) => { const g = pl.guard?.check?.(q, id, { attacker: p }); return !g || g.out === 'open'; };

// a score that may come after the run is over (a long shot lands seconds later): one 'score' event, then it lets go
function scoreLater(ctx, type, eid, maxT = 6) {
  const p = ctx.p, bus = ctx.bus;
  let done = false;
  const off = bus.on(SHOOT_EV.SCORED, (e) => {
    if (done || (e.who || e.rec?.by) !== p) return;
    done = true; off();
    ctx.layer.bus.emit(type, { who: p, stage: 'score', at: at(p), points: e.rec?.matchPts ?? e.rec?.pts ?? null, eid });
  });
  ctx.engine.after(maxT, () => { if (!done) { done = true; off(); } });
}
function stopLeg(ctx, why) { const h = ctx.data.leg; ctx.data.leg = null; if (h && !h.done) h.stop?.(why); }
// a body shift with the ball, clamped to the court
function shift(ctx, to, dur, face) {
  const p = ctx.p, pl = playOf(ctx.layer), E = ctx.engine;
  const c = E.clampToBounds(to.x, to.y, DRIBBLE.margin), d = D2(c, p.pos);
  stopLeg(ctx, 'shift');
  if (d < 0.15) return c;
  const r = pl.move.dash(p, { to: c, speed: d / dur, ball: 'carry', face, plant: true, act: slotId(ctx.ab.id) });
  ctx.data.leg = r?.ok ? r.handle : null;
  return c;
}
// where the move goes: a human's stick, else the AI's intent, else the rim
function aimDir(ctx, toRim) {
  const s = (isHuman(ctx) ? stickOf(ctx) : null) || (ctx.intent?.dir && (ctx.intent.dir.x || ctx.intent.dir.y) ? unit(ctx.intent.dir.x, ctx.intent.dir.y) : null);
  return s || toRim;
}

// ================================================================ C (on ball): GOAT DRIBBLE
const DRIB_PROT = ['cross', 'dash'].flatMap((ph) => [[PROT.STEAL, PROT_KIND.DRIBBLE, ph], [PROT.STEAL_ABILITY, PROT_KIND.DRIBBLE, ph]]);
registerAbility({
  id: 'goat.dribble', name: 'GOAT DRIBBLE', kind: 'base', cooldown: DRIBBLE.cooldown, icon: ICONS.dribble,
  ai: { cat: 'move', risk: 0.2, dist: DRIBBLE.longLen },
  desc: 'A low crossover, then a burst - further past the man right in front of you, who goes down. Finish it at or inside the arc and SKY LOB LAYUP opens.',
  requires: { ball: 'own', airborne: false },
  target: { kind: 'none' },
  phases: [['cross', DRIBBLE.cross], ['dash', DRIBBLE.dash], ['settle', DRIBBLE.settle]],
  commitAt: 'cross', resolveAt: { phase: 'settle', at: 0 },
  cancelOn: ['stun', 'ballLost', 'dead'],
  interruptible: true,
  whiff: 'full',
  copy: { ok: true, why: 'works alone: a crossover and a burst on the borrower; Sky Lob Layup follows only in Goat\'s own kit', followups: 'none' },
  check(ctx) {
    const p = ctx.p;
    if (!playOf(ctx.layer)) return NEED_PLAY;
    if (moveBusy(p)) return 'busy';
    if (!ctx.engine.attackHoop(p)) return 'no hoop';
    return slotBusy(ctx);
  },
  start(ctx) {
    const p = ctx.p, D = ctx.data, c = rimOf(ctx.engine.attackHoop(p));
    D.eid = eidOf(ctx, 'dribble'); D.from = at(p);
    D.F = aimDir(ctx, unit(c.x - p.pos.x, c.y - p.pos.y));
    const R = { x: -D.F.y, y: D.F.x };
    // the crossover: the ball goes to the other hand, the shoulders sell the side it leaves
    D.side = (p.dr?.hand ?? 1) >= 0 ? 1 : -1;
    occupy(ctx, [['cross', DRIBBLE.cross], ['dash', DRIBBLE.dash]], { protect: DRIB_PROT, move: 'scripted' });
    const to = shift(ctx, { x: p.pos.x + R.x * D.side * DRIBBLE.crossLen, y: p.pos.y + R.y * D.side * DRIBBLE.crossLen }, DRIBBLE.cross * 0.9, ang(D.F));
    if (p.dr) p.dr.hand = -D.side;
    ctx.emit('goat:dribble', { stage: 'cross', at: D.from, to, side: D.side, dir: D.F, eid: D.eid });
  },
  enter: {
    dash(ctx) {
      const p = ctx.p, D = ctx.data, E = ctx.engine;
      const f = defenderAhead(p, E, ang(D.F));
      let to;
      if (f) {
        // the documented extra displacement: the burst goes past him, shoulder to shoulder, and ends beyond him
        const R = { x: -D.F.y, y: D.F.x }, s = Math.sign((f.q.pos.x - p.pos.x) * R.x + (f.q.pos.y - p.pos.y) * R.y) || D.side;
        const along = Math.max(DRIBBLE.longLen, f.d + DRIBBLE.pastBy);
        to = { x: p.pos.x + D.F.x * along - R.x * s * DRIBBLE.sideBy, y: p.pos.y + D.F.y * along - R.y * s * DRIBBLE.sideBy };
        D.victim = f.q;
      } else to = { x: p.pos.x + D.F.x * DRIBBLE.dashLen, y: p.pos.y + D.F.y * DRIBBLE.dashLen };
      const dest = shift(ctx, to, DRIBBLE.dash, ang(D.F));
      ctx.emit('goat:dribble', { stage: 'dash', at: at(p), to: dest, dir: D.F, long: !!f, victim: D.victim || null, eid: D.eid });
    },
    settle(ctx) { stopLeg(ctx, 'settle'); release(ctx, 'settle'); },
  },
  step(ctx) {
    const p = ctx.p, D = ctx.data, pl = playOf(ctx.layer);
    if (ctx.phase !== 'dash' || !D.victim || D.knocked) return;
    const q = D.victim;
    if (!ctx.engine.inPlay(q) || q.down) { D.knocked = 'gone'; return; }
    if (D2(q.pos, p.pos) > DRIBBLE.passR) return;
    // passing him: he goes down (a short fall), thrown back along Goat's line (guard and knockback immunity decide)
    D.knocked = true;
    let fell = false;
    if (guardOpen(pl, q, 'goat.dribble', p)) {
      const u = unit(q.pos.x - p.pos.x + D.F.x * 0.2, q.pos.y - p.pos.y + D.F.y * 0.2);
      fell = !!pl.ragdoll.hit(q, { by: p, tier: DRIBBLE.knockTier, dir: u, to: ctx.engine.clampToBounds(q.pos.x + u.x * 1.2, q.pos.y + u.y * 1.2, 1) })?.ok;
    }
    ctx.emit('goat:dribble', { stage: 'knock', at: at(p), victim: q, victimAt: at(q), fell, eid: D.eid });
  },
  resolve(ctx) {
    const p = ctx.p, D = ctx.data, E = ctx.engine;
    if (!p.ball) return { ok: false, reason: 'ball lost' };
    // the endpoint rule (community): ending at or inside the arc (a step and a half of slack) gives Sky Lob Layup
    const near = !!E.attackHoop(p) && rimDist(p, E) <= DRIBBLE.skyMaxD;
    ctx.emit('goat:dribble', { stage: 'end', at: at(p), sky: near, eid: D.eid });
    if (near) skyWhileHeld(ctx);
    return { ok: true, result: { victim: D.victim?.name ?? null, knocked: D.knocked === true, sky: near }, followup: near ? 'goat.skyLob' : null, followupWindow: DRIBBLE.skyWindow };
  },
  end(ctx) { stopLeg(ctx, 'end'); },
});

// Sky Lob Layup is open only while he still has THIS ball: a pass, a shot or a steal takes it out of C (Goat Charge is
// back at once, not after the window)
function skyWhileHeld(ctx) {
  const p = ctx.p, L = ctx.layer, E = ctx.engine, t1 = L.now() + DRIBBLE.skyWindow;
  // (polled on sim time: a hand-over between holders is not a ball-state change, so no event says it)
  const tick = () => {
    if (p.anime?.slots?.a1?.followup?.id !== 'goat.skyLob' || L.now() > t1) return;
    if (!p.ball) { L.abilities.expireFollowups(p, 'ball gone'); return; }
    E.after(0.1, tick);
  };
  E.after(0.1, tick);
}

// ================================================================ C follow-up: SKY LOB LAYUP
registerAbility({
  id: 'goat.skyLob', name: 'SKY LOB LAYUP', kind: 'followup', cooldown: 0, icon: ICONS.skyLob,
  ai: { cat: 'score', risk: 0.25, dist: SKY.maxD },
  desc: 'In the paint: one euro step to a side, one across, and a soft lob off one hand. It can be blocked.',
  requires: { ball: 'own', airborne: false },
  target: { kind: 'none' },
  phases: [['step1', SKY.step], ['step2', SKY.step], ['finish', 2.2]],
  commitAt: 'step1', resolveAt: { phase: 'finish', at: 0 },
  cancelOn: ['stun', 'ballLost', 'dead'],
  interruptible: true,
  whiff: 'refund',
  followupWindow: DRIBBLE.skyWindow,
  check(ctx) {
    const p = ctx.p;
    if (!playOf(ctx.layer)) return NEED_PLAY;
    if (moveBusy(p)) return 'busy';
    const why = skySpot(p, ctx.engine);
    if (why) return why;
    return slotBusy(ctx);
  },
  start(ctx) {
    const p = ctx.p, D = ctx.data, E = ctx.engine;
    D.eid = eidOf(ctx, 'skyLob'); D.from = at(p); D.hoop = E.attackHoop(p);
    const c = rimOf(D.hoop);
    D.F = unit(c.x - p.pos.x, c.y - p.pos.y); D.R = { x: -D.F.y, y: D.F.x };
    // first step toward the side the defender is on (the sell), the second across him to the other side
    const f = defenderAhead(p, E, ang(D.F), { range: 10, cone: 0.9 });
    D.s = f ? (Math.sign((f.q.pos.x - p.pos.x) * D.R.x + (f.q.pos.y - p.pos.y) * D.R.y) || 1) : ((p.dr?.hand ?? 1) >= 0 ? 1 : -1);
    occupy(ctx, [['step1', SKY.step], ['step2', SKY.step]], { move: 'scripted' });
    const to = shift(ctx, { x: p.pos.x + D.F.x * SKY.fwd + D.R.x * D.s * SKY.lat, y: p.pos.y + D.F.y * SKY.fwd + D.R.y * D.s * SKY.lat }, SKY.step * 0.9, ang(D.F));
    ctx.emit('goat:skyLob', { stage: 'step', n: 1, at: D.from, to, side: D.s, eid: D.eid });
  },
  enter: {
    step2(ctx) {
      const p = ctx.p, D = ctx.data;
      const to = shift(ctx, { x: p.pos.x + D.F.x * SKY.fwd - D.R.x * D.s * SKY.lat * 2, y: p.pos.y + D.F.y * SKY.fwd - D.R.y * D.s * SKY.lat * 2 }, SKY.step * 0.9, ang(D.F));
      ctx.emit('goat:skyLob', { stage: 'step', n: 2, at: at(p), to, side: -D.s, eid: D.eid });
    },
  },
  resolve(ctx) {
    const p = ctx.p, D = ctx.data, pl = playOf(ctx.layer);
    stopLeg(ctx, 'gather');
    release(ctx, 'gather');
    if (!p.ball) return { ok: false, reason: 'ball lost' };
    const c = rimOf(D.hoop);
    faceBody(p, Math.atan2(c.y - p.pos.y, c.x - p.pos.x));
    on(ctx, EV.BLOCK, (e) => { if (e.shooter === p && !D.blocked) { D.blocked = true; ctx.emit('goat:skyLob', { stage: 'blocked', at: e.at || at(p), by: e.who, eid: D.eid }); } });
    on(ctx, FINISH_EV.RIM, (e) => { if (e.who === p && !D.rimmed) { D.rimmed = true; ctx.emit('goat:skyLob', { stage: 'rim', at: at(p), hoop: D.hoop, eid: D.eid }); } });
    const r = pl.finish.alleyOop(p, { ability: true, kind: 'layup', rise: SKY.rise, args: { force: true } });
    if (!r?.ok && !r?.buffered) return { ok: false, reason: r?.reason || 'no layup' };
    D.started = true; D.t1 = now(ctx);
    scoreLater(ctx, 'goat:skyLob', D.eid, 3);
    ctx.emit('goat:skyLob', { stage: 'gather', at: at(p), hoop: D.hoop, eid: D.eid });
    return { ok: true, result: { side: D.s } };
  },
  step(ctx) {
    const p = ctx.p, D = ctx.data, pl = playOf(ctx.layer);
    if (ctx.phase === 'finish' && D.started && now(ctx) - D.t1 > 0.05 && !pl?.actions.is(p, ACT.LAYUP)) ctx.next();
  },
  end(ctx) { stopLeg(ctx, 'end'); },
});

// ================================================================ C (off ball): GOAT CHARGE
const CHARGE_STATUS = 'goat.charge.form';
registerAbility({
  id: 'goat.charge', name: 'GOAT CHARGE', kind: 'base', cooldown: CHARGE.cooldown, icon: ICONS.charge,
  ai: { cat: 'steal', risk: 0.3, dist: CHARGE.speed * CHARGE.dur * 0.6 },
  desc: 'Off the ball: horns down, a charge you steer. Whoever is in the way goes down and loses the ball. You can\'t be ankle-broken - and you can\'t pick the ball up, only knock it on.',
  requires: { ball: 'none', airborne: false },
  target: { kind: 'none' },
  phases: [['morph', CHARGE.morph], ['charge', CHARGE.dur], ['reform', CHARGE.reform]],
  commitAt: 'morph', resolveAt: { phase: 'reform', at: 0 },
  cancelOn: ['dead'],
  interruptible: false,
  whiff: 'full',
  copy: { ok: true, why: 'works alone: a steerable charge on the borrower (the horns are a temporary prop)', followups: 'none' },
  check(ctx) {
    if (!playOf(ctx.layer)) return NEED_PLAY;
    return slotBusy(ctx);
  },
  start(ctx) {
    const p = ctx.p, D = ctx.data, pl = playOf(ctx.layer), E = ctx.engine;
    D.eid = eidOf(ctx, 'charge'); D.from = at(p); D.hit = new Set(); D.kicks = new Map(); D.hits = [];
    const h = E.attackHoop(p), toward = ctx.intent?.to?.pos || (h ? { x: h.x, y: h.y } : null);
    D.dir = aimDir(ctx, toward ? unit(toward.x - p.pos.x, toward.y - p.pos.y) : { x: Math.cos(p.facing || 0), y: Math.sin(p.facing || 0) });
    D.speed = 0; D.turn = 0;
    const total = CHARGE.morph + CHARGE.dur + CHARGE.reform;
    occupy(ctx, [['morph', CHARGE.morph], ['charge', CHARGE.dur]], { move: 'scripted' });
    // the goat state: horns on his own head, a gold tint over his real silhouette; no ankle breaks; no catching
    pl.forms.set(p, { id: 'goat.charge', source: ctx.ab.id, by: p, dur: total, name: 'GOAT',
      look: { tint: PALETTE.gold, tintA: 0.28, outline: PALETTE.light, glow: PALETTE.gold },
      props: [{ id: 'goat.horns', kind: 'goat.horns', at: 'head', w: 1.2, h: 0.7, dz: 0.2, col: PALETTE.light, col2: PALETTE.gold }] });
    ctx.layer.status.apply(p, { id: CHARGE_STATUS, name: null, cat: 'buff', family: CHARGE_STATUS, show: false, dur: total, source: ctx.ab.id, by: p,
      immune: { abilityAnkle: true, failedStealAnkle: true } });
    D.noCatch = p.noCatch; p.noCatch = true;
    ctx.onEnd(() => {
      if (p.noCatch === true) p.noCatch = D.noCatch ?? false;
      try { pl.forms.end(p, 'goat.charge', 'ended'); } catch { /* (gone) */ }
      ctx.layer.status.remove(p, CHARGE_STATUS, 'ended');
      pl.move?.script?.(p, null);
    });
    faceBody(p, ang(D.dir));
    ctx.emit('goat:charge', { stage: 'morph', at: D.from, dir: D.dir, eid: D.eid });
  },
  enter: {
    charge(ctx) { ctx.emit('goat:charge', { stage: 'go', at: at(ctx.p), dir: ctx.data.dir, eid: ctx.data.eid }); },
    reform(ctx) {
      const p = ctx.p, D = ctx.data, pl = playOf(ctx.layer);
      pl.move?.script?.(p, null); p.vel.x *= 0.3; p.vel.y *= 0.3;
      release(ctx, 'reform');
      try { pl.forms.end(p, 'goat.charge', 'reform'); } catch { /* (gone) */ }
      if (p.noCatch === true) p.noCatch = D.noCatch ?? false;
      ctx.emit('goat:charge', { stage: 'reform', at: at(p), hits: D.hits.length, eid: D.eid });
    },
  },
  step(ctx, h) {
    const p = ctx.p, D = ctx.data, pl = playOf(ctx.layer), E = ctx.engine;
    if (ctx.phase !== 'charge' || !pl) return;
    const dt = h || 1 / 120;
    // steering: the stick (a human) or the AI's mark; the turn is rate-limited so the charge leans through turns
    let want = isHuman(ctx) ? stickOf(ctx) : null;
    const mark = ctx.intent?.to;
    if (!want && mark?.pos && E.inPlay(mark)) want = unit(mark.pos.x - p.pos.x, mark.pos.y - p.pos.y);
    if (!want && ctx.intent?.dir && (ctx.intent.dir.x || ctx.intent.dir.y)) want = unit(ctx.intent.dir.x, ctx.intent.dir.y);
    if (want) {
      const a0 = ang(D.dir);
      let d = ang(want) - a0; d = Math.atan2(Math.sin(d), Math.cos(d));
      const m = CHARGE.turn * dt, k = Math.max(-m, Math.min(m, d)), a = a0 + k;
      D.turn = k / dt;
      D.dir = { x: Math.cos(a), y: Math.sin(a) };
    } else D.turn = 0;
    D.speed = Math.min(CHARGE.speed, D.speed + CHARGE.accel * dt);
    pl.move.script(p, { vx: D.dir.x * D.speed, vy: D.dir.y * D.speed, face: ang(D.dir) });
    faceBody(p, ang(D.dir));
    // contact: whoever is in front of the horns goes down; a ball in his hands is knocked out along the charge
    for (const q of E.opponentsOf(p)) {
      if (D.hit.has(q) || !E.inPlay(q) || q.down) continue;
      const dx = q.pos.x - p.pos.x, dy = q.pos.y - p.pos.y, d = Math.hypot(dx, dy);
      if (d > CHARGE.hitR || dx * D.dir.x + dy * D.dir.y < -0.3) continue;
      D.hit.add(q);
      // (a knockback-immune or guarded target keeps his feet and the ball: the AI never wastes the charge on one)
      const open = guardOpen(pl, q, 'goat.charge', p) && !pl.protect?.immune?.(q, CAUSE.KNOCKBACK);
      let knocked = false, fell = false;
      if (open && q.ball) {
        const r = pl.ball.loose(q, { by: p, why: 'deflect', vel: { vx: D.dir.x * CHARGE.knockSpeed, vy: D.dir.y * CHARGE.knockSpeed, vz: CHARGE.knockUp } });
        knocked = !!r?.ok;
      }
      if (open) {
        const to = E.clampToBounds(q.pos.x + D.dir.x * CHARGE.push, q.pos.y + D.dir.y * CHARGE.push, 1);
        fell = !!pl.ragdoll.hit(q, { by: p, tier: CHARGE.victimTier, dir: D.dir, to })?.ok;
      }
      D.hits.push({ q, knocked, fell });
      ctx.emit('goat:charge', { stage: 'hit', at: at(p), victim: q, victimAt: at(q), dir: D.dir, knocked, fell, why: open ? null : 'protected', eid: D.eid });
    }
    // a free ball at his legs is knocked on - never picked up (as a goat he has no hands)
    const t = now(ctx);
    for (const b of E.gameBalls()) {
      if (b.heldBy || (b.shot && !b.shot.judged) || b.z > CHARGE.kickZ || Math.hypot(b.x - p.pos.x, b.y - p.pos.y) > CHARGE.kickR) continue;
      if (t - (D.kicks.get(b) ?? -Infinity) < CHARGE.kickEvery) continue;
      D.kicks.set(b, t);
      const r = pl.ball.loose(b, { by: p, why: 'loose', vel: { vx: D.dir.x * (D.speed + 4), vy: D.dir.y * (D.speed + 4), vz: 3 } });
      if (r?.ok) ctx.emit('goat:charge', { stage: 'kick', at: bat(b), dir: D.dir, eid: D.eid });
    }
  },
  resolve(ctx) {
    const D = ctx.data;
    return { ok: true, result: { hits: D.hits.length, knocked: D.hits.filter((x) => x.knocked).length } };
  },
});

// ================================================================ V: SLEEP SHOT
registerAbility({
  id: 'goat.sleepShot', name: 'SLEEP SHOT', kind: 'base', cooldown: SLEEP.cooldown, icon: ICONS.sleepShot,
  ai: { cat: 'shot', risk: 0.2, dist: SLEEP.maxD },
  desc: 'From outside the paint in your half: a quick release at the arc, a slow fadeaway from deep. It goes in unless it is blocked - jump too early and you fall. Then a little nap.',
  requires: { ball: 'own', airborne: false },
  target: { kind: 'none' },
  phases: [['gather', SLEEP.longGather], ['shot', 2.4], ['rest', SLEEP.restLong]],
  commitAt: 'gather', resolveAt: { phase: 'shot', at: 0 },
  cancelOn: ['stun', 'ballLost', 'dead'],
  interruptible: true,
  whiff: 'full',
  copy: { ok: true, why: 'works alone: the borrower\'s own sure jump shot and the nap', followups: 'none' },
  check(ctx) {
    const p = ctx.p;
    if (!playOf(ctx.layer)) return NEED_PLAY;
    if (moveBusy(p)) return 'busy';
    const s = sleepSpot(p, ctx.engine);
    if (s.why) return s.why;
    return slotBusy(ctx);
  },
  start(ctx) {
    const p = ctx.p, D = ctx.data, E = ctx.engine;
    const s = sleepSpot(p, E);
    D.eid = eidOf(ctx, 'sleepShot'); D.from = at(p); D.hoop = E.attackHoop(p); D.variant = s.variant; D.early = new Set();
    D.gather = s.variant === 'quick' ? SLEEP.gather : SLEEP.longGather;
    D.rest = s.variant === 'quick' ? SLEEP.restQuick : SLEEP.restLong;
    const c = rimOf(D.hoop);
    faceBody(p, Math.atan2(c.y - p.pos.y, c.x - p.pos.x));
    occupy(ctx, [['gather', SLEEP.longGather]], { move: 'locked' });
    ctx.emit('goat:sleepShot', { stage: 'gather', at: D.from, variant: D.variant, D: +s.D.toFixed(2), eid: D.eid });
  },
  resolve(ctx) {
    const p = ctx.p, D = ctx.data;
    release(ctx, 'shot');
    if (!p.ball) return { ok: false, reason: 'ball lost' };
    const c = rimOf(D.hoop), back = unit(p.pos.x - c.x, p.pos.y - c.y);
    on(ctx, SHOOT_EV.RELEASE, (e) => {
      if (e.who !== p || D.released) return;
      D.released = true;
      ctx.layer.status.remove(p, SURE, 'released');
      earlyFall(ctx);
      ctx.emit('goat:sleepShot', { stage: 'release', at: at(p), variant: D.variant, pts: e.pts ?? null, eid: D.eid });
    });
    on(ctx, EV.BLOCK, (e) => { if (e.shooter === p && !D.blocked) { D.blocked = true; ctx.emit('goat:sleepShot', { stage: 'blocked', at: e.at || at(p), by: e.who, eid: D.eid }); } });
    const caps = D.variant === 'quick' ? { 'pp.shoot.prep': { mul: SLEEP.quickPrep }, 'pp.shoot.release': { mul: SLEEP.quickRise } } : null;
    const r = assistedShot(ctx, p, { hoop: D.hoop, assist: SLEEP.assist, dur: 2, dir: D.variant === 'long' ? back : null, caps, source: ctx.ab.id });
    if (!r?.ok && !r?.buffered) return { ok: false, reason: r?.reason || 'no shot' };
    D.shot = true;
    scoreLater(ctx, 'goat:sleepShot', D.eid, 5);
    ctx.emit('goat:sleepShot', { stage: 'rise', at: at(p), variant: D.variant, eid: D.eid });
    return { ok: true, result: { variant: D.variant, D: +rimDist(p, ctx.engine).toFixed(2) } };
  },
  step(ctx) {
    const p = ctx.p, D = ctx.data, pl = playOf(ctx.layer), E = ctx.engine;
    if (!pl) return;
    if (ctx.phase === 'gather' && ctx.phaseT >= D.gather - 1e-9) { ctx.next(); return; }
    // too early: an opponent close by who jumps before Goat has left the floor
    if (!D.tookOff && (ctx.phase === 'gather' || ctx.phase === 'shot')) {
      if (p.grounded === false && D.shot) D.tookOff = true;
      else for (const q of E.opponentsOf(p)) if (!D.early.has(q) && E.inPlay(q) && D2(q.pos, p.pos) <= SLEEP.earlyR && pl.block.jumping(q)) D.early.add(q);
    }
    if (ctx.phase === 'shot' && D.shot && ctx.phaseT > 0.1 && !pl.actions.is(p, ACT.SHOOT) && p.grounded !== false) ctx.next();
    if (ctx.phase === 'rest' && ctx.phaseT >= D.rest - 1e-9) ctx.next();
  },
  enter: {
    rest(ctx) {
      const p = ctx.p, D = ctx.data;
      if (!D.released) { ctx.next(); return; }
      // the nap: he lies down where he landed (the pose is drawn); he can't move until it's over - never longer
      occupy(ctx, [['rest', SLEEP.restLong]], { move: 'locked' });
      D.napping = true;
      ctx.emit('goat:sleepShot', { stage: 'rest', at: at(p), dur: D.rest, variant: D.variant, eid: D.eid });
    },
  },
  end(ctx) { const D = ctx.data; if (D.napping) ctx.emit('goat:sleepShot', { stage: 'wake', at: at(ctx.p), eid: D.eid }); },
});
function earlyFall(ctx) {
  const p = ctx.p, D = ctx.data, pl = playOf(ctx.layer), E = ctx.engine;
  const fell = [];
  for (const q of D.early) {
    if (!E.inPlay(q) || q.down || !guardOpen(pl, q, 'goat.sleepShot', p)) continue;
    const u = unit(q.pos.x - p.pos.x, q.pos.y - p.pos.y);
    if (pl.ragdoll.hit(q, { by: p, tier: SLEEP.earlyTier, dir: u })?.ok) fell.push(q);
  }
  if (fell.length) ctx.emit('goat:sleepShot', { stage: 'early', at: at(p), victims: fell, text: SLEEP.early, eid: D.eid });
}

// ================================================================ C (awakened): FULL COURT GREEN
registerAbility({
  id: 'goat.fullCourtGreen', name: 'FULL COURT GREEN', kind: 'awakened', cooldown: 0, uses: GREEN.uses, icon: ICONS.green,
  ai: { cat: 'shot', risk: 0.15 },
  desc: 'Once per Awakening, from your own half: plant, charge it, and let it go the length of the floor. Ordinary blocks can\'t touch it.',
  requires: { ball: 'own', awakened: true, airborne: false },
  target: { kind: 'none' },
  phases: [['charge', GREEN.charge], ['shot', 2.4]],
  commitAt: 'charge', resolveAt: { phase: 'shot', at: 0 },
  cancelOn: ['stun', 'ballLost', 'dead'],
  interruptible: false,
  whiff: 'refund',
  copy: { ok: false, why: 'a once-per-Awakening shot tied to Goat\'s Awakening' },
  check(ctx) {
    const p = ctx.p;
    if (!playOf(ctx.layer)) return NEED_PLAY;
    if (moveBusy(p)) return 'busy';
    const s = greenSpot(p, ctx.engine);
    if (s.why) return s.why;
    return slotBusy(ctx);
  },
  start(ctx) {
    const p = ctx.p, D = ctx.data, E = ctx.engine;
    D.eid = eidOf(ctx, 'fullCourtGreen'); D.from = at(p); D.hoop = E.attackHoop(p);
    const c = rimOf(D.hoop);
    faceBody(p, Math.atan2(c.y - p.pos.y, c.x - p.pos.x));
    occupy(ctx, [['charge', GREEN.charge]], { move: 'locked' });
    ctx.emit('goat:fullCourtGreen', { stage: 'charge', at: D.from, hoop: D.hoop, D: +rimDist(p, E).toFixed(2), eid: D.eid });
  },
  resolve(ctx) {
    const p = ctx.p, D = ctx.data, pl = playOf(ctx.layer);
    release(ctx, 'shot');
    if (!p.ball) return { ok: false, reason: 'ball lost' };
    // a special shot: every block is refused for its whole flight except its documented counters (request 14:
    // play.contest lets a window's counters through - Emperor's Reach, Snatch Block, Lockdown Target; Sky Leap is in
    // the community list but not in this roster)
    pl.block.unblockable(p, { by: 'all', dur: GREEN.prot, source: 'goat.fullCourtGreen', counters: GREEN.counters });
    on(ctx, SHOOT_EV.RELEASE, (e) => {
      if (e.who !== p || D.released) return;
      D.released = true;
      ctx.layer.status.remove(p, SURE, 'released');
      if (e.rec?.play) e.rec.play.special = 'goat.fullCourtGreen';
      ctx.emit('goat:fullCourtGreen', { stage: 'release', at: at(p), hoop: D.hoop, pts: e.pts ?? null, eid: D.eid });
    });
    on(ctx, EV.BLOCK, (e) => { if (e.shooter === p && !D.blocked) { D.blocked = true; ctx.emit('goat:fullCourtGreen', { stage: 'blocked', at: e.at || at(p), by: e.who, eid: D.eid }); } });
    const r = assistedShot(ctx, p, { hoop: D.hoop, assist: GREEN.assist, dur: 2, maxMul: GREEN.maxMul, source: ctx.ab.id });
    if (!r?.ok && !r?.buffered) return { ok: false, reason: r?.reason || 'no shot' };
    D.shot = true;
    scoreLater(ctx, 'goat:fullCourtGreen', D.eid, 6);
    return { ok: true, result: { D: +rimDist(p, ctx.engine).toFixed(2) } };
  },
  step(ctx) {
    const p = ctx.p, D = ctx.data, pl = playOf(ctx.layer);
    if (ctx.phase === 'shot' && D.shot && ctx.phaseT > 0.1 && !pl?.actions.is(p, ACT.SHOOT)) ctx.next();
  },
});

// ================================================================ B (awakened): MOON SHOT
registerAbility({
  id: 'goat.moonShot', name: 'MOON SHOT', kind: 'awakened', cooldown: 0, uses: MOON.uses, icon: ICONS.moon,
  ai: { cat: 'shot', risk: 0.1, dist: MOON.maxD },
  desc: 'Once per Awakening, a three out to half court: the court goes to space, the ball spins on your finger, and the fadeaway counts three.',
  requires: { awakened: true, airborne: false },
  target: { kind: 'none' },
  phases: [['moon', MOON.spin], ['shot', 2.4]],
  commitAt: 'moon', resolveAt: { phase: 'shot', at: 0 },
  cancelOn: ['dead'],
  interruptible: false,
  whiff: 'refund',
  copy: { ok: false, why: 'a once-per-Awakening cinematic shot tied to Goat\'s Awakening' },
  check(ctx) {
    const p = ctx.p;
    if (!playOf(ctx.layer)) return NEED_PLAY;
    if (moveBusy(p)) return 'busy';
    const s = moonSpot(p, ctx.engine);
    if (s.why) return s.why;
    return slotBusy(ctx);
  },
  start(ctx) {
    const p = ctx.p, D = ctx.data, pl = playOf(ctx.layer), E = ctx.engine;
    D.eid = eidOf(ctx, 'moonShot'); D.from = at(p); D.hoop = E.attackHoop(p);
    const c = rimOf(D.hoop);
    faceBody(p, Math.atan2(c.y - p.pos.y, c.x - p.pos.x));
    occupy(ctx, [['moon', MOON.spin]], { move: 'locked' });
    // the lunar beat: the ball is his alone and nobody can touch him (a cinematic protection) while it spins
    const r = pl.reserve.take({ by: p, who: [p], ball: true, kind: 'goat.moonShot', prio: 3, allow: [], cancelOn: ['leave', 'dead'], stunOk: [p], dur: MOON.spin + 0.1 });
    if (r?.ok) { D.R = r.R; ctx.onEnd(() => { if (D.R?.state === 'live') D.R.cancel('ended'); }); }
    pl.protect.open(p, PROT.CINE, { dur: MOON.spin + 0.05, source: 'goat.moonShot' });
    ctx.emit('goat:moonShot', { stage: 'moon', at: D.from, hoop: D.hoop, dur: MOON.spin, reserved: !!D.R, eid: D.eid });
  },
  resolve(ctx) {
    const p = ctx.p, D = ctx.data, pl = playOf(ctx.layer);
    release(ctx, 'shot');
    if (D.R?.state === 'live') D.R.end('shot');
    if (!p.ball) return { ok: false, reason: 'ball lost' };
    // the special scoring transaction: 3, bound to the fadeaway's own ball, registered once (a miss still awards it:
    // "scoring a 3")
    D.T = pl.score.open({ by: p, pts: MOON.pts, source: ctx.ab.id, kind: 'goat.moonShot', dur: 8 });
    const T = D.T, eid = D.eid;
    pl.block.unblockable(p, { by: 'all', dur: 2.2, source: 'goat.moonShot' });
    on(ctx, SHOOT_EV.RELEASE, (e) => {
      if (e.who !== p || D.released) return;
      D.released = true;
      ctx.layer.status.remove(p, SURE, 'released');
      if (e.rec) T.bindShot(e.rec, { pts: MOON.pts, onMiss: 'award' });
      ctx.emit('goat:moonShot', { stage: 'release', at: at(p), hoop: D.hoop, eid });
    });
    let offA = null, offC = null;
    const offAll = () => { offA?.(); offC?.(); };
    offA = ctx.bus.on('score:award', (e) => { if (e.T === T) { offAll(); ctx.layer.bus.emit('goat:moonShot', { who: p, stage: 'score', at: at(p), points: e.pts, eid }); } });
    offC = ctx.bus.on('score:cancel', (e) => { if (e.T === T) offAll(); });
    ctx.engine.after(9, offAll);
    const c = rimOf(D.hoop), back = unit(p.pos.x - c.x, p.pos.y - c.y);
    const r = assistedShot(ctx, p, { hoop: D.hoop, assist: 1, dur: 2, dir: back, source: ctx.ab.id });
    if (!r?.ok && !r?.buffered) { T.cancel('no shot'); return { ok: false, reason: r?.reason || 'no shot' }; }
    D.shot = true;
    ctx.onEnd(() => { if (T.state === 'open' && !D.released) T.cancel('no release'); });
    ctx.emit('goat:moonShot', { stage: 'fade', at: at(p), dir: back, eid });
    return { ok: true, result: { D: +rimDist(p, ctx.engine).toFixed(2) } };
  },
  step(ctx) {
    const p = ctx.p, D = ctx.data, pl = playOf(ctx.layer);
    if (ctx.phase === 'shot' && D.shot && ctx.phaseT > 0.1 && !pl?.actions.is(p, ACT.SHOOT)) ctx.next();
  },
});

// ================================================================ T: Zone CHEF
export const CHEF_STATUS = 'goat.chef.body';
// a qualifying would-be miss: an on-target, in-range jump shot (or fade) whose one make roll failed - never a block,
// an aim miss, a range miss, an ability's sure shot. One roll per release, on the Zone's own seeded stream.
export function chefConvert(layer, p, e) {
  const pl = playOf(layer), E = layer.engine;
  if (!pl || e.who !== p || e.why !== 'roll missed' || !e.onTarget || !(e.kind === 'jump' || e.kind === 'fade')) return null;
  const roll = layer.rng.for(p, 'goat.chef').next();
  if (roll >= CHEF.convert) return { converted: false, roll };
  const b = E.gameBalls().find((x) => x.shot === e.rec);
  const hoop = e.rec?.hoop;
  if (!b || !hoop || b.heldBy) return { converted: false, roll, why: 'ball gone' };
  // the miss becomes the documented sure three: one transaction (3, once), the REAL ball re-aimed into the rim
  const T = pl.score.open({ by: p, pts: CHEF.pts, source: 'goat.chef', kind: 'goat.chef', dur: 6 });
  T.bindShot(e.rec, { pts: CHEF.pts, onMiss: 'award' });
  const c = rimOf(hoop), v = solveFlight({ x: b.x, y: b.y, z: b.z }, { x: c.x, y: c.y, z: c.z }, CHEF.flight, hoop);
  b.vx = v.vx; b.vy = v.vy; b.vz = v.vz;
  if (e.rec.play) e.rec.play.chef = true;
  return { converted: true, roll, T, ball: b };
}
registerZone({
  id: 'goat.chef', name: 'CHEF', style: ID, dur: CHEF.dur,
  blurb: 'Faster, longer, better-aimed shots - and a jump shot that would miss sometimes turns into a sure three.',
  components: [
    { id: 'speed', kind: 'general', tag: 'shooting', text: 'Faster shooting' },
    { id: 'range', kind: 'general', tag: 'shooting', text: 'Longer range and better aim' },
    { id: 'convert', kind: 'general', tag: 'shooting', text: '10% of would-be misses become a sure three' },
  ],
  start(ctx) {
    const p = ctx.p, pl = playOf(ctx.layer), layer = ctx.layer;
    ctx.apply(p, { id: CHEF_STATUS, name: 'CHEF', cat: 'buff', family: 'goat.chef', source: 'goat.chef', by: p, dur: ctx.left,
      caps: { 'pp.shoot.prep': { mul: CHEF.speed }, 'pp.shoot.range.three': { mul: CHEF.range }, 'pp.shoot.range.max': { mul: CHEF.range }, 'pp.shoot.aimAssist': { add: CHEF.aim } } });
    refreshMods(pl, p);
    ctx.data.off = layer.bus.on(SHOOT_EV.RELEASE, (e) => {
      if (e.who !== p) return;
      const r = chefConvert(layer, p, e);
      if (r?.converted) layer.bus.emit('goat:chef', { who: p, stage: 'convert', at: at(p), hoop: e.rec?.hoop || null, ball: bat(r.ball), roll: r.roll });
    });
    ctx.emit('goat:chef', { stage: 'on', at: at(p) });
  },
  end(ctx) {
    const p = ctx.p, pl = playOf(ctx.layer);
    ctx.data.off?.(); ctx.data.off = null;
    ctx.layer.status.remove(p, CHEF_STATUS, 'zone end');
    refreshMods(pl, p);
    ctx.emit('goat:chef', { stage: 'off', at: at(p) });
  },
});

// ================================================================ the Style
export const TRUE_GOAT = 'goat.trueGoat';
registerStyle({
  id: ID, name: 'GOAT', title: 'The Greatest', rarity: 'limited', limited: true,
  desc: 'Shooting guard (Basketball: Zero, Goat). Quick releases, rhythm, and range that should not exist.',
  blurb: 'A crossover burst into a sky lob, a charge with the horns down, a shot so sure he lies down before it lands.',
  palette: PALETTE,
  passive: null,
  slots: { a1: { onBall: 'goat.dribble', offBall: 'goat.charge' }, a2: 'goat.sleepShot' },
  moves: [['C', 'GOAT DRIBBLE (with the ball)'], ['C', 'SKY LOB LAYUP (after Goat Dribble)'], ['C', 'GOAT CHARGE (without)'], ['V', 'SLEEP SHOT'], ['G', AWAKEN.name],
    ['C', 'FULL COURT GREEN (awakened)'], ['B', 'MOON SHOT (awakened)'], ['T', 'CHEF']],
  zoneInfo: [{ id: 'goat.chef', name: 'CHEF', blurb: 'Faster, longer, better-aimed shots; some misses become a sure three.' }],
  zones: ['goat.chef'],
  awakening: {
    id: 'goat.awaken', name: AWAKEN.name, requires: AWAKEN.requiresBall ? { ball: 'own' } : null, dur: AWAKEN.dur, hold: AWAKEN.hold,
    slots: { a1: 'goat.fullCourtGreen', a2: 'goat.sleepShot', a3: 'goat.moonShot' }, cine: AWAKEN.cine,
    start(ctx) {
      const p = ctx.p, pl = playOf(ctx.layer);
      // TRUE GOAT, a real temporary state: horns on his own head and a faster run, for the whole Awakening (never saved
      // into his look)
      if (pl) {
        pl.forms.set(p, { id: TRUE_GOAT, source: 'goat.awaken', by: p, dur: AWAKEN.dur, name: 'TRUE GOAT',
          props: [{ id: 'goat.trueHorns', kind: 'goat.horns', at: 'head', w: 1.1, h: 0.65, dz: 0.2, col: PALETTE.navy, col2: PALETTE.gold }] });
        ctx.apply(p, { id: TRUE_GOAT, name: 'TRUE GOAT', cat: 'buff', family: TRUE_GOAT, dur: AWAKEN.dur,
          caps: { runSpeed: { mul: AWAKEN.speed }, 'pp.move.run': { mul: AWAKEN.speed }, 'pp.move.ballRun': { mul: AWAKEN.speed } } });
        refreshMods(pl, p);
      }
      ctx.emit('goat:awaken', { stage: 'start', at: at(p), line: AWAKEN.line });
    },
    end(ctx, why) {
      const p = ctx.p, pl = playOf(ctx.layer);
      if (pl) { try { pl.forms.end(p, TRUE_GOAT, 'awaken end'); } catch { /* (gone) */ } }
      ctx.layer.status.remove(p, TRUE_GOAT, 'awaken end');
      refreshMods(pl, p);
      ctx.emit('goat:awaken', { stage: 'end', at: at(p), why });
    },
  },
  ai: AI,
});
registerLiveScript(LIVE, [AWAKEN.cine]);

// ---------------------------------------------------------------- presentation (the page only)
// (the live ultimate - Moon Shot's lunar stage - is presentation: registered on the page only)
let ultOff = null;
export async function install(anime) {
  const [{ installFx }, { installSfx }, { installCine }, { registerUlt }] = await Promise.all([import('./fx.js'), import('./sfx.js'), import('./cine.js'), import('../../live/ult.js')]);
  if (!ultOff) { try { ultOff = registerUlt(ID, ULT_KIT); } catch (e) { anime.layer?.report?.(e, 'goat ult'); } }
  installSfx(anime);
  installCine(anime);
  return installFx(anime);
}
export { AI };
export { defenderAhead, skySpot, sleepSpot, greenSpot, moonSpot };
