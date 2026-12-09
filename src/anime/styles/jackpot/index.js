// JACKPOT - the Gambler (directive section 6; docs/anime/jackpot.md). Gameplay only: it registers the Style, its
// abilities, the ALL IN Awakening and the 777 Zone on import, runs headless in Node, and touches the engine only
// through the Styles layer (ctx.engine). install(anime) loads the presentation (fx.js, sfx.js, slot.js, cine.js).
//
//   C  a1  jackpot.luckyBounce     bounce it past the defender in front, swing round the other side, stun him
//                                  -> LUCKY PASS (jackpot.luckyPass) for 6 s when you have a teammate
//   V  a2  jackpot.jackpotSteal    a tracking dash at the ball: strip a carrier, take a pass / shot / loose ball;
//                                  on success ONE roll unlocks LUCKY DASH | LUCKY STUN | LUCKY PASS (each resets
//                                  Lucky Bounce when used)
//   G      ALL IN (needs the ball) -> C: jackpot.loadedDice (rolls LUCKY SHOT | LUCKY PULL), B: jackpot.jackpot
//   B  a3  jackpot.jackpot         the slot machine: 75% WIN (30 s: x1.25 speed, guaranteed steals, dribble moves
//                                  break nearby ankles) / 25% LOSE (x0.9 speed, 10 s). Once per Awakening
//   T      jackpot.777             BLUE FLASH (speed) | YELLOW CARD (range) | 777 (both + two extra dribbles)
//
// Every random outcome is rolled once, at the moment the directive names, from the athlete's own stream for that
// ability id (ctx.rng), and announced with 'slot:roll' so the presentation shows the result it was given. The dev
// panel forces each stream through style.dev.forces (config.js FORCES).
//
// With the play layer on (directive 07 §21.2; layer.play, play.js playOf) the same abilities go through its shared
// interfaces instead of the raw engine recipes; with it off nothing below changes:
//   - every ability (but the overlapping Lucky Pull) takes the action slot ('ability:<id>', play.js slotted)
//   - Lucky Bounce is a specialised dribble: dribble frames (steal.ordinary + steal.ability, kind dribble) from the
//     bounce to the end of the bypass, no charge spent (situation 8: it works on zero dribbles)
//   - Lucky Pass / Lucky Pass (steal): play.pass.throw with PROT.INTERCEPT on the flight (Lock's INTERCEPT pierces it)
//   - Jackpot Steal: a carrier through play.steal.resolveAbility (pierces i-frames; the WIN pierces dribble frames
//     too), a pass through play.pass.interceptRule (ability), a shot or loose ball through play.ball.transfer; a
//     dribbler who dodged it in his dribble frames breaks the stealer's ankles (play.ankle.trigger failedStealAnkle)
//   - Lucky Dash: play.move.dash with ordinary-steal i-frames; Lucky Shot: shoot.js launch + track (blockable while
//     it is gathered); Lucky Pull: play.ball.loose, then play.ball.transfer when it reaches you (recover.ability)
//   - JACKPOT WIN: pp.steal.range / pp.steal.cone on ordinary steals, each new evasive dribble ankle-breaks nearby
//     opponents (play.ankle.trigger abilityAnkle); speed statuses carry pp.move.* (the play layer's speeds)
//   - 777: pp.move.* (BLUE FLASH), pp.shoot.range.max (YELLOW CARD), pp.dribble.charges +2 (777: five dribbles)
const SUB = 1 / 120;      // the sim substep (sim.js SUBSTEP): the swept tests of an ability's own resolve
import { registerStyle, registerAbility, registerZone } from '../../core/index.js';
import { BALL_R } from '../../../hoop.js';
import { BOUNCE, PASS, STEAL, DASH, STUN, AWAKEN, DICE, SHOT, PULL, JACKPOT, ZONE777, PLAY, FORCES, PAL } from './config.js';
import { AI, COUNTER, PERSONALITY } from './ai.js';
import { ACT, PROT, PROT_KIND, CAUSE } from '../../play/contracts.js';
import { launch, rimOf, flightTime } from '../../play/shoot.js';
import { playOf, slotted } from './play.js';
import { moveBusy } from '../../core/moves.js';

export const STYLE_ID = 'jackpot';
export const IDS = {
  bounce: 'jackpot.luckyBounce', pass: 'jackpot.luckyPass', passSteal: 'jackpot.luckyPassSteal', steal: 'jackpot.jackpotSteal',
  dash: 'jackpot.luckyDash', stun: 'jackpot.luckyStun', dice: 'jackpot.loadedDice', shot: 'jackpot.luckyShot', pull: 'jackpot.luckyPull',
  jackpot: 'jackpot.jackpot', awaken: 'jackpot.allIn', zone: 'jackpot.777',
};
// the statuses this Style puts on people (the presentation and the tests read these ids)
export const STATUS = {
  win: 'jackpot.win', winHands: 'jackpot.winHands', lose: 'jackpot.lose', bounceStun: 'jackpot.bounceStun', luckyStun: 'jackpot.luckyStun',
  ankles: 'jackpot.ankles', crossed: 'jackpot.crossed', endLag: 'jackpot.endLag', iframes: 'jackpot.allIn.iframes',
  zSpeed: 'jackpot.777.speed', zRange: 'jackpot.777.range', zDribble: 'jackpot.777.dribble',
};
const FOLLOW = { dash: IDS.dash, stun: IDS.stun, pass: IDS.passSteal };

// ---------------------------------------------------------------- small helpers
const hyp = (...a) => Math.hypot(...a);   // (called through Math: net/dmath.js replaces it)
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const clamp01 = (v) => clamp(v, 0, 1);
const lerp = (a, b, u) => a + (b - a) * u;
const unit = (x, y) => { const l = hyp(x, y) || 1; return { x: x / l, y: y / l }; };
const dist = (a, b) => hyp(a.x - b.x, a.y - b.y);
const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
const legal = (E, x, y, m) => { const B = E.bounds(); return x > B.x0 + m && x < B.x1 - m && y > B.y0 + m && y < B.y1 - m; };
const edgeOf = (E, x, y) => { const B = E.bounds(); return Math.min(x - B.x0, B.x1 - x, y - B.y0, B.y1 - y); };
// a speed status's twin caps on the play layer's own speeds (parity move.run / move.ballRun: the play layer sets
// runSpeed itself, so an engine runSpeed cap doesn't reach it). Harmless with the play layer off (only ppMods reads
// pp.* keys; the engine ignores keys it doesn't know)
const ppSpeed = (mul) => ({ 'pp.move.run': { mul }, 'pp.move.ballRun': { mul } });

// ---------------------------------------------------------------- what other code may read (presentation, tests)
const LUCKY = new WeakSet();        // free balls thrown as a Lucky Pass (out of ordinary hands while protected)
const PULLED = new WeakMap();       // free ball -> the athlete pulling it with Lucky Pull
const VICTIM = new WeakMap();       // athlete -> the opponent of their last successful Jackpot Steal (Lucky Stun's target)
export const isLuckyPass = (b) => !!b && LUCKY.has(b);
export const pullerOf = (b) => (b && PULLED.get(b)) || null;
export const victimOf = (p) => (p && VICTIM.get(p)) || null;
export const winning = (p) => !!p?.anime?.layer?.status.has(p, STATUS.win);
export const losing = (p) => !!p?.anime?.layer?.status.has(p, STATUS.lose);

// a special interception (Lock's Intercept, directive 6.3 / 12): anyone with the status flag `intercept`, or running
// an ability that says `intercept: true` (or whose id names one). They may take a Lucky Pass; nobody else can.
export function canIntercept(q) {
  const rec = q?.anime;
  if (!rec?.layer) return false;
  if (rec.layer.status.hasFlag(q, 'intercept')) return true;
  return (rec.runs || []).some((r) => !r.done && (r.ab.intercept === true || r.ab.ai?.cat === 'intercept' || /intercept/i.test(r.ab.id)));
}

// ---------------------------------------------------------------- Lucky Bounce
// The route (directive 6.2 steps 1-9): with f toward the defender and the chosen side s, the player swings round him
// on side s (through `mid`, sideGap beside him) and comes out `beyond` past him; the ball bounces on the other side
// (`bounce`, ballGap beside him) and comes up into the hand at the exit. The side is the stick's if it points one
// way, else the one with the most room (from the edges and the other opponents). Both points must be legal.
export function planBounce(p, q, intent, E) {
  const C = BOUNCE, dx = q.pos.x - p.pos.x, dy = q.pos.y - p.pos.y, d = hyp(dx, dy);
  if (d < C.minRange) return null;
  const f = { x: dx / d, y: dy / d }, r = { x: -f.y, y: f.x };
  const others = E.opponentsOf(p).filter((o) => o !== q);
  const mk = (s) => {
    const sx = r.x * s, sy = r.y * s;
    const mid = { x: q.pos.x + sx * C.sideGap + f.x * 0.2, y: q.pos.y + sy * C.sideGap + f.y * 0.2 };
    const exit = { x: q.pos.x + f.x * C.beyond + sx * C.exitLat, y: q.pos.y + f.y * C.beyond + sy * C.exitLat };
    const bounce = { x: q.pos.x - sx * C.ballGap + f.x * 0.5, y: q.pos.y - sy * C.ballGap + f.y * 0.5 };
    const ok = legal(E, mid.x, mid.y, C.edge) && legal(E, exit.x, exit.y, C.edge) && legal(E, bounce.x, bounce.y, C.ballEdge);
    let room = Math.min(edgeOf(E, mid.x, mid.y), edgeOf(E, exit.x, exit.y));
    for (const o of others) room = Math.min(room, dist(o.pos, mid), dist(o.pos, exit));
    return { s, mid, exit, bounce, ok, room };
  };
  const cands = [mk(1), mk(-1)].filter((c) => c.ok);
  if (!cands.length) return null;
  let pref = 0;
  const sd = intent?.dir;
  if (sd && (sd.x || sd.y)) { const lat = (sd.x * r.x + sd.y * r.y) / hyp(sd.x, sd.y); if (Math.abs(lat) >= C.stickSide) pref = lat > 0 ? 1 : -1; }
  const pick = (pref && cands.find((c) => c.s === pref)) || cands.slice().sort((a, b) => b.room - a.room || b.s - a.s)[0];
  const U = { x: p.pos.x, y: p.pos.y };
  // a quadratic curve from U through `mid` (at its middle) to `exit`
  const P1 = { x: 2 * pick.mid.x - (U.x + pick.exit.x) / 2, y: 2 * pick.mid.y - (U.y + pick.exit.y) / 2 };
  return { ...pick, U, P1, f, r, d, why: pref && pick.s === pref ? 'stick' : 'safest', defender: q };
}
export const curveAt = (P, u) => { const a = (1 - u) * (1 - u), b = 2 * u * (1 - u), c = u * u; return { x: a * P.U.x + b * P.P1.x + c * P.exit.x, y: a * P.U.y + b * P.P1.y + c * P.exit.y }; };
// the move's progress: eased, but neither end stops dead (it comes out of the dribble and runs on out of it)
const easeMove = (u) => 0.5 * (u + u * u * (3 - 2 * u));
const bounceT = () => BOUNCE.bounceT + BOUNCE.bypass;
// where the hand palms the ball at the hip (the engine's own carry point: core/engine.js drive)
function hipPoint(q) {
  const f = q.facing, side = q.dr?.hand === -1 ? -1 : 1;
  return { x: q.pos.x + Math.cos(f) * 0.55 - Math.sin(f) * 0.8 * side, y: q.pos.y + Math.sin(f) * 0.55 + Math.cos(f) * 0.8 * side, z: (q.z || 0) + (q.d?.hipZ ?? 3) + 0.35 };
}
// the ball's own path (ballctl seeks a carried ball to carry.z - R: carry.z is the ball's top)
function bounceBall(ctx) {
  const P = ctx.data.plan, p = ctx.p, u = clamp01((ctx.t - BOUNCE.prep) / bounceT()), hand = hipPoint(p);
  if (!P || u >= 1 || !ctx.data.moving) return hand;
  const S = ctx.data.ball0, ub = BOUNCE.ballBounceAt, R = BALL_R;
  if (u < ub) {
    const v = u / ub;
    return { x: lerp(S.x, P.bounce.x, v), y: lerp(S.y, P.bounce.y, v), z: lerp(S.z, R, v * v) + R };
  }
  const v = (u - ub) / (1 - ub), up = 1 - (1 - v) * (1 - v);
  return { x: lerp(P.bounce.x, hand.x, v), y: lerp(P.bounce.y, hand.y, v), z: R + (hand.z - 2 * R) * up + R };
}
function bounceMove(ctx, h) {
  const P = ctx.data.plan, p = ctx.p, E = ctx.engine;
  if (!P || !ctx.data.moving) return;
  const T = bounceT(), tm = clamp(ctx.t - BOUNCE.prep, 0, T), u = tm / T;
  const at = curveAt(P, easeMove(u)), nx = curveAt(P, easeMove(Math.min(1, (tm + h) / T)));
  let vx = (nx.x - at.x) / h, vy = (nx.y - at.y) / h;
  if (u >= 1) {
    // out of it: keep running the way the curve leaves, at a speed the body can carry
    const dir = unit(P.exit.x - P.mid.x, P.exit.y - P.mid.y), sp = Math.min(hyp(ctx.data.lastV?.x || 0, ctx.data.lastV?.y || 0), (p.d.runSpeed || 15) * 1.1);
    vx = dir.x * sp; vy = dir.y * sp;
    E.blink(p, at.x, at.y, { vel: { x: vx, y: vy }, face: Math.atan2(dir.y, dir.x), margin: 1 });
    ctx.data.moving = false;
    ctx.data.drive?.stop('bounce out'); ctx.data.drive = null;
    return;
  }
  ctx.data.lastV = { x: vx, y: vy };
  E.blink(p, at.x, at.y, { vel: { x: vx, y: vy }, face: hyp(vx, vy) > 1 ? Math.atan2(vy, vx) : undefined, margin: 1 });
}
function bounceStart(ctx) {
  const p = ctx.p, E = ctx.engine, q = ctx.target.who;
  const P = planBounce(p, q, ctx.intent, E);
  if (!P) return;                                   // (resolves as 'no lane')
  ctx.data.plan = P;
  ctx.data.ball0 = p.ball ? { x: p.ball.x, y: p.ball.y, z: p.ball.z } : hipPoint(p);
  // no shots or dribble moves mid-route (a still dash holds the controls), the hip carry replaced by the ball's path
  const orig = p.poseFn;
  const r = E.drive(p, { dir: P.f, speed: 0.001, dur: bounceT() + 0.1, ball: 'carry' });
  ctx.data.drive = r.ok ? r.handle : null;
  const pose = () => ({ carry: bounceBall(ctx) });
  p.poseFn = pose;
  ctx.data.moving = true;
  // through him, and his hands off the ball, until it's over
  const offP = E.addBodyPairFilter((a, b) => ((a === p && b === q) || (a === q && b === p) ? false : undefined));
  const offH = E.addHandFilter((hand, b, holder) => (holder === p && hand !== p && !E.sameTeam(hand, p) ? false : undefined));
  // the play layer: dribble frames from the bounce to the end of the bypass (not the prep, not the catch: §22.1). A
  // steal into them fails and ankle-breaks the stealer, the universal evasive dribble's rule; no charge is spent
  const play = playOf(ctx), src = `jackpot.bounce#${ctx.run.id}`;
  if (play) {
    const dur = BOUNCE.bounceT + BOUNCE.bypass;
    play.protect.open(p, PROT.STEAL, { dur, kind: PROT_KIND.DRIBBLE, source: src, act: ctx.ab.id });
    if (play.P('dribble.protect.ability')) play.protect.open(p, PROT.STEAL_ABILITY, { dur, kind: PROT_KIND.DRIBBLE, source: src, act: ctx.ab.id });
  }
  ctx.onEnd(() => {
    offP(); offH();
    if (play && !play.disposed) play.protect.closeSource(p, src, 'bounce end');
    ctx.data.drive?.stop('bounce end'); ctx.data.drive = null;
    if (p.poseFn === pose) p.poseFn = orig;
    ctx.data.moving = false;
  });
}

registerAbility(slotted({
  id: IDS.bounce, name: 'LUCKY BOUNCE', kind: 'base', cooldown: BOUNCE.cooldown, whiff: { cooldown: BOUNCE.whiffCooldown },
  requires: { ball: 'own' },
  // directive 09 §16.3: a targeted interaction (it needs its defender), acquired generously - the cone plus body
  // overlap, movement prediction, the one in your line of sight first, never a defender on the floor - and kept on
  // the defender who is there if the first one slips away before the bounce commits (reacquire)
  target: { kind: 'opponentInFront', range: BOUNCE.range, cone: BOUNCE.cone, touch: BOUNCE.touch, lead: BOUNCE.lead, reacquire: true, noTarget: 'no defender' },
  acquire: { window: BOUNCE.acquireWindow, reasons: ['no lane'] },
  check(ctx) {
    const p = ctx.p, q = ctx.target.who;
    if (q.down || ctx.status.hasFlag(q, 'fallen')) return 'down';
    if (moveBusy(p)) return 'busy';
    return planBounce(p, q, ctx.intent, ctx.engine) ? null : 'no lane';
  },
  phases: [['prep', BOUNCE.prep], ['bounce', BOUNCE.bounceT], ['bypass', BOUNCE.bypass], ['catch', BOUNCE.catchT], ['recover', BOUNCE.recover]],
  commitAt: 'bounce', resolveAt: { phase: 'bypass', at: BOUNCE.impactAt },
  cancelOn: ['stun', 'ballLost', 'targetLost'],
  enter: { bounce: bounceStart },
  step(ctx, h) { bounceMove(ctx, h); },
  resolve(ctx) {
    const p = ctx.p, q = ctx.target.who, E = ctx.engine;
    if (!ctx.data.plan) return { ok: false, reason: 'no lane' };
    if (!p.ball) return { ok: false, reason: 'ball lost' };
    const s = E.stun(q, BOUNCE.stun, { by: p, source: ctx.ab.id, name: 'LUCKY BOUNCE', id: STATUS.bounceStun });
    const mates = E.teammatesOf(p).length > 0;
    return { ok: true, result: { side: ctx.data.plan.s, why: ctx.data.plan.why, stunned: !!s, victim: q }, followup: mates ? IDS.pass : false, followupWindow: PASS.window };
  },
  followups: { ok: IDS.pass }, followupWindow: PASS.window,
  ai: { cat: 'move', dist: BOUNCE.range },
  icon: {
    px: ['......GG.', '.....G..G', '........G', '.ooo...G.', 'oOooo.G..', 'ooOoo....', 'oooOo....', '.ooo..w..', 'gggggwgwg'],
    pal: { G: PAL.gold, o: '#e8761c', O: '#7a3a10', g: PAL.green, w: PAL.mint },
  },
}));

// ---------------------------------------------------------------- Lucky Pass (two ids: from a Bounce, from a Steal)
// The receiver: the teammate the stick points at (within PASS.cone), else the nearest one; never an invalid target.
export function pickMate(p, intent, E) {
  const list = E.teammatesOf(p).filter((q) => q !== p && !q.down && E.inPlay(q)).map((q) => ({ q, d: dist(p.pos, q.pos), a: Math.atan2(q.pos.y - p.pos.y, q.pos.x - p.pos.x) }))
    .filter((x) => x.d >= PASS.minD && x.d <= PASS.maxD);
  if (!list.length) return null;
  const sd = intent?.dir;
  if (sd && hyp(sd.x, sd.y) > 0.3) {
    const a = Math.atan2(sd.y, sd.x);
    const cone = list.map((x) => ({ ...x, off: Math.abs(wrap(x.a - a)) })).filter((x) => x.off < PASS.cone).sort((x, y) => x.off + x.d * 0.004 - (y.off + y.d * 0.004));
    if (cone.length) return cone[0].q;
  }
  return list.sort((x, y) => x.d - y.d)[0].q;
}
// the thrown ball: out of ordinary catching and opposing hands (deflections) while protected; its own receiver and
// teammates catch it as usual, and a special interception (canIntercept) still takes it (directive 6.3, 12)
function protectPass(ctx, receiver, before) {
  const p = ctx.p, E = ctx.engine;
  let mine = null;
  const isMine = (b) => {
    if (mine) return b === mine;
    if (b.why === 'pass' && b.by === p && !before.has(b) && !b.heldBy) { mine = b; LUCKY.add(b); ctx.data.ball = b; return true; }
    return false;
  };
  const offC = E.addCatchRule((c, b) => (!isMine(b) || c === receiver || E.sameTeam(c, p) || canIntercept(c) ? undefined : false));
  const offH = E.addHandFilter((hand, b, holder) => (holder || !isMine(b) || E.sameTeam(hand, p) || canIntercept(hand) ? undefined : false));
  E.after(PASS.protect, () => { offC(); offH(); if (mine) LUCKY.delete(mine); });
}
function passDef(id, resets) {
  return slotted({
    id, name: 'LUCKY PASS', kind: 'followup', cooldown: PASS.cooldown, resets,
    requires: { ball: 'own' }, target: { kind: 'none' },
    check(ctx) { return pickMate(ctx.p, ctx.intent, ctx.engine) ? null : 'no teammate'; },
    phases: [['windup', PASS.windup], ['release', PASS.release]], commitAt: 'windup', resolveAt: { phase: 'release', at: 0 },
    cancelOn: ['stun', 'ballLost'],
    end(ctx) { ctx.data.palm?.stop('end'); },
    enter: {
      // the card seal: the ball is palmed (a carry at the player's own pace) so the pass can leave this frame - the
      // engine's pass is a move, and a move asked for while the dribble ball is in the air is queued and then dropped
      windup(ctx) {
        const p = ctx.p, E = ctx.engine;
        ctx.data.to = pickMate(p, ctx.intent, E);
        if (playOf(ctx)) return;                   // (the play layer's release takes the ball out of any dribble)
        if (p.move?.dribble || p.dr?.phase === 'flight') {
          const v = hyp(p.vel.x, p.vel.y);
          const h = E.drive(p, { dir: v > 0.5 ? { x: p.vel.x, y: p.vel.y } : undefined, speed: Math.max(0.001, v), dur: PASS.windup + 0.1, ball: 'carry' });
          if (h.ok) ctx.data.palm = h.handle;
        }
      },
    },
    resolve(ctx) {
      const p = ctx.p, E = ctx.engine, q = ctx.data.to;
      if (!q || !E.inPlay(q) || !E.sameTeam(q, p) || q.down) { ctx.data.palm?.stop('cancel'); return { ok: false, reason: 'no teammate' }; }
      const play = playOf(ctx);
      if (play) {
        // the universal pass with an enhanced flight: ordinary interceptions can't take it, Lock's INTERCEPT can
        const r = play.pass.throw(p, { to: q, protect: [PROT.INTERCEPT], speed: PLAY.passSpeed, style: 'lucky' });
        if (!r.ok) return { ok: false, reason: r.reason };
        const b = r.ball;
        if (b) { LUCKY.add(b); ctx.data.ball = b; E.after(PASS.protect, () => LUCKY.delete(b)); }
        return { ok: true, result: { to: q } };
      }
      const before = new Set(E.balls);
      const r = E.pass(p, q, PASS.style);
      ctx.data.palm?.stop('released');
      if (!r.ok) return { ok: false, reason: r.reason };
      protectPass(ctx, q, before);
      return { ok: true, result: { to: q } };
    },
    ai: { cat: 'pass', callForPass: false },
    icon: {
      px: ['GGGG.....', 'GwwG..g..', 'GrwG..gg.', 'GwwGggggg', 'GwrG..gg.', 'GwwG..g..', 'GGGG.....', '.........', '.........'],
      pal: { G: PAL.gold, w: '#fff8e8', r: PAL.red, g: PAL.green },
    },
  });
}
registerAbility(passDef(IDS.pass, []));
registerAbility(passDef(IDS.passSteal, [IDS.bounce]));

// ---------------------------------------------------------------- Jackpot Steal
// What it goes for, in order (directive 6.4 "a defined hierarchy"): an opposing ball carrier, else a ball in the air
// (an opposing pass or shot; never your own team's, never a protected Lucky Pass), else a loose ball - the nearest
// of the first kind there is within `radius`.
export function stealTarget(p, E, radius, zMax = Infinity) {
  const c = E.holderOf(p);
  if (c && c !== p && !E.sameTeam(c, p) && dist(p.pos, c.pos) <= radius) return { kind: 'carrier', who: c };
  let best = null, bd = radius;
  for (const b of E.flightBalls()) {
    if (LUCKY.has(b) || (b.by && E.sameTeam(b.by, p)) || b.z > zMax) continue;
    const d = dist(p.pos, b); if (d <= bd) { bd = d; best = b; }
  }
  if (best) return { kind: 'air', ball: best };
  bd = radius;
  for (const b of E.looseBalls()) {
    if (LUCKY.has(b) || b.z > zMax) continue;
    const d = dist(p.pos, b); if (d <= bd) { bd = d; best = b; }
  }
  return best ? { kind: 'loose', ball: best } : null;
}
// the tracking dash stops ON the ball: the drive's end leaves the body coasting at dash speed, so brake it to a
// plant (the engine's stopDrive only trims to the athlete's own top speed)
function stealStop(ctx, why) {
  const D = ctx.data.drive;
  if (D) { D.stop(why); ctx.data.drive = null; }
  const p = ctx.p, v = hyp(p.vel.x, p.vel.y);
  if (v > STEAL.brakeSpeed) { const k = STEAL.brakeSpeed / v; ctx.engine.blink(p, p.pos.x, p.pos.y, { anywhere: true, vel: { x: p.vel.x * k, y: p.vel.y * k } }); }
}
function stealAim(ctx, first) {
  const p = ctx.p, E = ctx.engine;
  // it tracks the ball: whoever or wherever it is now
  const T = stealTarget(p, E, STEAL.range + 2) || ctx.data.tgt;
  if (!T) return;
  ctx.data.tgt = T;
  const src = T.kind === 'carrier' ? { x: T.who.ball?.x ?? T.who.pos.x, y: T.who.ball?.y ?? T.who.pos.y, vx: T.who.vel.x, vy: T.who.vel.y } : { x: T.ball.x, y: T.ball.y, vx: T.ball.vx || 0, vy: T.ball.vy || 0 };
  const d0 = hyp(src.x - p.pos.x, src.y - p.pos.y), lead = Math.min(STEAL.lead, d0 / STEAL.speed);
  const tx = src.x + src.vx * lead, ty = src.y + src.vy * lead;
  let dir = unit(tx - p.pos.x, ty - p.pos.y);
  if (!first && ctx.data.dir) {
    const a0 = Math.atan2(ctx.data.dir.y, ctx.data.dir.x), da = clamp(wrap(Math.atan2(dir.y, dir.x) - a0), -STEAL.turnMax, STEAL.turnMax);
    dir = { x: Math.cos(a0 + da), y: Math.sin(a0 + da) };
  }
  const go = Math.max(0, hyp(tx - p.pos.x, ty - p.pos.y) - 1.0), left = Math.max(0.02, STEAL.track - ctx.phaseT);
  ctx.data.dir = dir;
  if (go < 0.4) { stealStop(ctx, 'there'); return; }
  const r = E.drive(p, { dir, speed: STEAL.speed, dur: Math.min(left, go / STEAL.speed) });
  ctx.data.drive = r.ok ? r.handle : null;
}
// the play layer's Jackpot Steal (directive 07 §21.2: a specialised ball-recovery action): the same tracking dash and
// targets, every take through the shared rules. A carrier: play.steal.resolveAbility (an ability steal: it pierces
// i-frames - a pump fake, an Awakening's start - and is stopped by dribble frames, which break the stealer's ankles;
// the WIN pierces both). A pass in the air: an ability interception (play.pass.interceptRule; a flight protected
// against abilities refuses it). A shot in the air: taken unless it is protected against ability blocks. A loose
// ball: recovered. Nothing changes hands here except through play.ball.transfer.
function stealPlay(ctx, play, win) {
  const p = ctx.p, E = ctx.engine;
  if (p.ball) return stealWon(ctx, 'catch', null);
  const reach = STEAL.reach + STEAL.reachSkill * clamp01(p.d?.def?.steal ?? 0.5);
  const T = stealTarget(p, E, win ? STEAL.range + 2 : reach, STEAL.reachZ);
  if (!T) {
    // a dribbler who dodged it inside his dribble frames crossed you up: the failed-steal ankle break, through the
    // universal ankle (Lock's Unbreakable is immune to this cause)
    const c = ctx.data.c0, w = c ? play.protect.has(c, PROT.STEAL_ABILITY) || play.protect.has(c, PROT.STEAL) : null;
    if (!win && c?.ball && !c.down && w?.kind === PROT_KIND.DRIBBLE && dist(p.pos, c.pos) <= STEAL.stumbleR) {
      const r = play.ankle.trigger(p, c, { cause: CAUSE.FAILED_STEAL_ANKLE, dir: { x: p.pos.x - c.pos.x, y: p.pos.y - c.pos.y }, source: ctx.ab.id });
      return { ok: false, reason: r.ok ? 'crossed up' : 'missed' };
    }
    return { ok: false, reason: 'missed' };
  }
  if (T.kind === 'carrier') {
    const q = T.who, how = play.actions.is(q, ACT.SHOOT) || q.move?.shot ? 'shot' : 'strip';
    const pierce = win ? [PROT_KIND.IFRAME, PROT_KIND.DRIBBLE] : [PROT_KIND.IFRAME];
    const r = play.steal.resolveAbility(p, q, { pierce });
    if (!r.ok) return { ok: false, reason: r.reason === 'ankle' ? 'crossed up' : r.reason === 'protected' ? 'protected' : r.reason || 'missed' };
    return stealWon(ctx, how, q);
  }
  const b = T.ball, by = b.by, F = play.ball.flight?.();
  const victim = by && by !== p && !E.sameTeam(by, p) && E.inPlay(by) ? by : null;
  if (F && F.ball === b) {
    const vol = { x: p.pos.x, y: p.pos.y, r: reach, z0: -1, z1: STEAL.reachZ };
    const claim = play.pass.interceptRule(p, F, { ability: true, vol, h: SUB });
    if (!claim) return { ok: false, reason: F.protect.has(PROT.INTERCEPT_ABILITY) ? 'protected' : 'missed' };
    const r = claim.apply();
    if (!r || !p.ball) return { ok: false, reason: r ? 'deflected' : 'missed' };
    return stealWon(ctx, 'pass', victim);
  }
  const st = play.ball.state?.(), live = b.shot && !b.shot.judged;
  if (live && st?.ball === b && (st.ctx?.protect?.has(PROT.BLOCK_ABILITY) || st.ctx?.protect?.has(PROT.BALL))) return { ok: false, reason: 'protected' };
  const how = T.kind === 'air' ? (live ? 'shot' : 'air') : 'loose';
  const r = play.ball.transfer(b, p, live ? 'steal' : 'recover', { force: live });
  if (!r.ok) return { ok: false, reason: r.reason };
  return stealWon(ctx, how, victim);
}

registerAbility(slotted({
  id: IDS.steal, name: 'JACKPOT STEAL', kind: 'base', cooldown: STEAL.cooldown, whiff: { cooldown: STEAL.whiffCooldown },
  requires: { ball: 'none' },
  target: { kind: 'none', range: STEAL.range, noTarget: 'no ball near' },
  // (wiki: "fails if you are too far" - kept; a press a moment early waits STEAL.acquireWindow for the ball to come)
  acquire: { window: STEAL.acquireWindow, reasons: ['too far'] },
  check(ctx) { return stealTarget(ctx.p, ctx.engine, STEAL.range) ? null : 'too far'; },
  phases: [['windup', STEAL.windup], ['track', STEAL.track], ['strike', STEAL.strike], ['recover', STEAL.recover]],
  commitAt: 'track', resolveAt: { phase: 'strike', at: 0 },
  cancelOn: ['stun'],
  enter: {
    windup(ctx) {
      const T = stealTarget(ctx.p, ctx.engine, STEAL.range);
      ctx.data.tgt = T; ctx.data.aims = 0;
      if (T?.kind === 'carrier') { ctx.data.c0 = T.who; ctx.data.c0t = T.who.time ?? 0; }
    },
    // the dash reaches for the ball, never through the body: no body contact between the stealer and the player it
    // goes for (whoever holds the target ball now) from the track to the end of the run
    track(ctx) {
      const p = ctx.p, E = ctx.engine, tgtWho = () => { const T = ctx.data.tgt; return T?.kind === 'carrier' ? T.who : T?.ball ? E.holderOf(p) : null; };
      const off = E.addBodyPairFilter((a, b) => { if (a !== p && b !== p) return undefined; const q = a === p ? b : a; return q === tgtWho() || q === ctx.data.c0 ? false : undefined; });
      ctx.onEnd(off);
      stealAim(ctx, true);
    },
  },
  step(ctx) {
    // a dash segment that ran its time out leaves the body coasting too: plant it
    if ((ctx.phase === 'track' || ctx.phase === 'strike') && ctx.data.drive?.done) stealStop(ctx, 'segment');
    if (ctx.phase !== 'track') return;
    const k = Math.floor(ctx.phaseT / (STEAL.track / STEAL.reaims));
    if (k > ctx.data.aims && k < STEAL.reaims) { ctx.data.aims = k; stealAim(ctx, false); }
    // there: stop on the ball rather than run through it
    const T = ctx.data.tgt, at = T?.kind === 'carrier' ? T.who.ball || T.who.pos : T?.ball;
    if (at && ctx.data.drive && hyp(at.x - ctx.p.pos.x, at.y - ctx.p.pos.y) < STEAL.reach * 0.6) stealStop(ctx, 'there');
  },
  resolve(ctx) {
    const p = ctx.p, E = ctx.engine, win = winning(p);
    stealStop(ctx, 'strike');
    const play = playOf(ctx);
    if (play) return stealPlay(ctx, play, win);
    // the tracking dash ran onto a free ball and caught it on the way: that is the steal (it never starts with one)
    if (p.ball) return stealWon(ctx, 'catch', null);
    // within reach now (the JACKPOT win: anywhere inside the steal's own range - guaranteed, never across the floor)
    const reach = STEAL.reach + STEAL.reachSkill * clamp01(p.d?.def?.steal ?? 0.5);
    const T = stealTarget(p, E, win ? STEAL.range + 2 : reach, STEAL.reachZ);
    if (!T) {
      // a dribbler who moved on it crossed you up: a failed-steal ankle break (Lock's Unbreakable resists the cause)
      const c = ctx.data.c0, last = c?.db?.hist?.[c.db.hist.length - 1];
      if (!win && c?.ball && !c.down && last && last.t >= ctx.data.c0t && dist(p.pos, c.pos) <= STEAL.stumbleR) {
        E.knockdown(p, STEAL.stumble, { x: p.pos.x - c.pos.x, y: p.pos.y - c.pos.y }, { by: c, source: ctx.ab.id, cause: 'failedStealAnkle', name: 'CROSSED', id: STATUS.crossed });
        return { ok: false, reason: 'crossed up' };
      }
      return { ok: false, reason: 'missed' };
    }
    let r, victim = null, how;
    if (T.kind === 'carrier') {
      const q = T.who;
      if (ctx.status.hasFlag(q, 'noStrip')) return { ok: false, reason: 'protected' };
      how = q.move?.shot ? 'shot' : 'strip';
      r = E.steal(q, p, { how: 'jackpotSteal', shooting: true });
      victim = q;
    } else {
      const b = T.ball, by = b.by;
      how = T.kind === 'air' ? (b.shot && !b.shot.judged ? 'shot' : b.why === 'pass' ? 'pass' : 'air') : 'loose';
      r = E.grab(p, b, { how: 'jackpotSteal' });
      victim = by && by !== p && !E.sameTeam(by, p) && E.inPlay(by) ? by : null;
    }
    if (!r.ok) return { ok: false, reason: r.reason };
    return stealWon(ctx, how, victim);
  },
  end(ctx) { ctx.data.drive?.stop('end'); ctx.data.drive = null; },
  ai: { cat: 'steal', dist: STEAL.range, risk: 0.55 },
  icon: {
    px: ['.........', 'gg...ooo.', '...ooOooo', 'ggg.oOooo', '...ooOooo', 'gg...ooo.', '.....G...', '....GYG..', '.....G...'],
    pal: { g: PAL.green, o: '#e8761c', O: '#7a3a10', G: PAL.gold, Y: '#fff6c0' },
  },
}));
// a steal that came off: ONE roll, now (directive 6.4) - which follow-up the luck gives. Lucky Pass needs a teammate,
// Lucky Stun a victim
function stealWon(ctx, how, victim) {
  const p = ctx.p, E = ctx.engine;
  const w = { dash: STEAL.weights.dash, stun: victim ? STEAL.weights.stun : 0, pass: E.teammatesOf(p).length ? STEAL.weights.pass : 0 };
  const roll = ctx.rng.weighted(w);
  ctx.data.roll = roll;
  if (victim) VICTIM.set(p, victim);
  ctx.emit('slot:roll', { key: ctx.ab.id, value: roll, how });
  return { ok: true, result: { how, roll, victim }, followup: FOLLOW[roll], followupWindow: STEAL.window };
}

// ---------------------------------------------------------------- Lucky Dash
// the way the dash goes: the stick's, else (a wall right there) the nearest turn off it that has room - the dash
// slides along the wall instead of being refused. null = no room any way (boxed into a corner)
export function dashDir(E, p, d) {
  for (const a of DASH.turns) {
    const c = Math.cos(a), s = Math.sin(a), v = { x: d.x * c - d.y * s, y: d.x * s + d.y * c };
    if (legal(E, p.pos.x + v.x * DASH.room, p.pos.y + v.y * DASH.room, 0.9)) return v;
  }
  return null;
}
registerAbility(slotted({
  id: IDS.dash, name: 'LUCKY DASH', kind: 'followup', cooldown: DASH.cooldown, resets: [IDS.bounce],
  // directive 09 §16.2: free-direction movement - never refused for the way it points. Toward a wall it slides along
  // it (dashDir: the nearest turn with room), and with no room anywhere it plants where it stands (a whiff)
  requires: { ball: 'any' }, target: { kind: 'direction' },
  phases: [['plant', DASH.plant], ['dash', DASH.dist / DASH.speed], ['stop', DASH.stop]], commitAt: 'plant', resolveAt: { phase: 'dash', at: 0 },
  cancelOn: ['stun'],
  resolve(ctx) {
    const p = ctx.p, E = ctx.engine, dir = dashDir(E, p, ctx.target.dir);
    if (!dir) return { ok: false, reason: 'no room' };
    const play = playOf(ctx);
    if (play) {
      // the play layer's dash (walls, the slot); the scripted carry keeps possession as ordinary-steal i-frames (a
      // Jackpot Steal or another ability steal still reaches it)
      const protect = p.ball ? [{ cat: PROT.STEAL, kind: PROT_KIND.IFRAME }] : [];
      const r = play.move.dash(p, { dir, speed: DASH.speed, dist: DASH.dist, ball: 'carry', protect, act: ctx.ab.id });
      if (!r.ok) return { ok: false, reason: r.reason };
      ctx.data.drive = r.handle; ctx.data.from = { x: p.pos.x, y: p.pos.y };
      return { ok: true, result: { dir } };
    }
    const r = E.drive(p, { dir, speed: DASH.speed, dist: DASH.dist, ball: 'carry' });
    if (!r.ok) return { ok: false, reason: r.reason };
    ctx.data.drive = r.handle; ctx.data.from = { x: p.pos.x, y: p.pos.y };
    // a scripted carry keeps possession (directive 6.5): opposing hands stay off it while it runs
    ctx.onEnd(E.addHandFilter((hand, b, holder) => (holder === p && !E.sameTeam(hand, p) ? false : undefined)));
    return { ok: true, result: { dir } };
  },
  end(ctx) { ctx.data.drive?.stop('end'); ctx.data.drive = null; },
  ai: { cat: 'move', dist: DASH.dist },
  icon: {
    px: ['.........', 'gg...GGG.', '....GYYYG', 'ggg.GYkYG', '....GYYYG', 'gg...GGG.', '.........', 'g.g.g.g..', '.........'],
    pal: { g: PAL.green, G: PAL.coinRim, Y: PAL.coin, k: '#7a5a10' },
  },
}));

// ---------------------------------------------------------------- Lucky Stun
function stunVictim(p, E) {
  const q = VICTIM.get(p);
  return q && E.inPlay(q) && !E.sameTeam(q, p) && dist(p.pos, q.pos) <= STUN.range ? q : null;
}
registerAbility(slotted({
  id: IDS.stun, name: 'LUCKY STUN', kind: 'followup', cooldown: 0, resets: [IDS.bounce],
  requires: { ball: 'any' }, target: { kind: 'none', range: STUN.range },
  check(ctx) { return stunVictim(ctx.p, ctx.engine) ? null : 'no target'; },
  phases: [['gesture', STUN.gesture], ['cast', STUN.cast], ['endlag', STUN.endLag]], commitAt: 'gesture', resolveAt: { phase: 'cast', at: 0 },
  cancelOn: ['stun'],
  enter: {
    gesture(ctx) { ctx.data.q = stunVictim(ctx.p, ctx.engine); },
    // the wiki's "noticeable end lag": slowed while the curse lands
    endlag(ctx) { ctx.apply(ctx.p, { id: STATUS.endLag, cat: 'slow', family: 'endlag', caps: { runSpeed: { mul: STUN.endLagSpeed }, ...ppSpeed(STUN.endLagSpeed) }, dur: STUN.endLag, endWith: true, show: false }); },
  },
  resolve(ctx) {
    const p = ctx.p, E = ctx.engine, q = ctx.data.q;
    if (!q || !E.inPlay(q) || E.sameTeam(q, p) || dist(p.pos, q.pos) > STUN.range + 2) return { ok: false, reason: 'no target' };
    const s = E.stun(q, STUN.dur, { by: p, source: ctx.ab.id, name: 'LUCKY STUN', id: STATUS.luckyStun });
    return s ? { ok: true, result: { victim: q } } : { ok: false, reason: 'resisted' };
  },
  ai: { cat: 'stun', dist: STUN.range },
  icon: {
    px: ['.pppppp..', '.pwwwwp..', '.pwGwwp.G', '.pGGGwp.G', '.pwGwwp..', '.pwwwwp.G', '.pppppp..', '..g.g.g..', '.........'],
    pal: { p: PAL.purple, w: '#f4f0ff', G: PAL.gold, g: PAL.green },
  },
}));

// ---------------------------------------------------------------- Loaded Dice -> Lucky Shot | Lucky Pull
registerAbility(slotted({
  id: IDS.dice, name: 'LOADED DICE', kind: 'awakened', cooldown: DICE.cooldown,
  requires: { ball: 'any', live: false }, target: { kind: 'none' },
  phases: [['roll', DICE.roll]], commitAt: 'roll', resolveAt: { phase: 'roll', at: 1 },
  enter: {
    // rolled ONCE as the dice leave the hand: the tumble only shows the face already chosen
    roll(ctx) { const v = ctx.rng.weighted(DICE.odds); ctx.data.face = v; ctx.emit('slot:roll', { key: ctx.ab.id, value: v }); },
  },
  resolve(ctx) {
    const face = ctx.data.face;
    return { ok: true, result: { face }, followup: face === 'shot' ? IDS.shot : IDS.pull, followupWindow: DICE.window };
  },
  ai: { cat: 'buff' },
  icon: {
    px: ['kkkkkkkk.', 'kwwwwwwk.', 'kwrwwwwk.', 'kwwwwwwkG', 'kwwwrwwkG', 'kwwwwwwk.', 'kwwwwwrk.', 'kkkkkkkk.', '.........'],
    pal: { k: '#2a1c36', w: '#f4f0ff', r: PAL.red, G: PAL.gold },
  },
}));

registerAbility(slotted({
  id: IDS.shot, name: 'LUCKY SHOT', kind: 'followup', cooldown: SHOT.cooldown,
  requires: { ball: 'own' }, target: { kind: 'opposingBasket' },
  phases: [['gather', SHOT.gather], ['shot', 0.05]], commitAt: 'gather', resolveAt: { phase: 'shot', at: 0 },
  cancelOn: ['stun', 'ballLost'],
  enter: {
    // the play layer: the gathered ball is a block candidate (an ordinary jump or an ability volume can take it)
    gather(ctx) {
      const play = playOf(ctx), p = ctx.p;
      if (!play) return;
      const off = play.block.addSource(() => (p.ball && !ctx.data.released ? [{ ball: p.ball, by: p, kind: 'shot', held: true, mul: 1 }] : []));
      ctx.onEnd(off);
    },
  },
  // from anywhere, auto-aimed, no release error - and still blockable (core/engine.js launchExact)
  resolve(ctx) {
    const play = playOf(ctx);
    if (play) {
      // the play layer's shot (shoot.js launch, on the engine's own flight physics): solved onto the rim centre, no
      // roll, no range limit - the ball is the engine's from the release (rim, net, judge); a free ball the play
      // layer tracks like its own shots. Lock's dome still reflects it in the air.
      const p = ctx.p, hoop = ctx.target.hoop, c = rimOf(hoop);
      const R = { x: p.pos.x, y: p.pos.y, z: (p.z || 0) + play.P('shoot.relZ', p) };
      const D = Math.hypot(c.x - R.x, c.y - R.y), ang = Math.atan2(c.y - R.y, c.x - R.x);
      R.x += Math.cos(ang) * 0.5; R.y += Math.sin(ang) * 0.5;
      const r = launch(play, p, { R, T: c, tau: flightTime(D), hoop, kind: 'luckyShot', info: { ability: ctx.ab.id } });
      ctx.data.released = r.ok;
      if (!r.ok) return { ok: false, reason: r.reason || 'no shot' };
      play.shoot.track?.(r.rec);
      return { ok: true, result: { from: { x: p.pos.x, y: p.pos.y } } };
    }
    const r = ctx.engine.launchExact(ctx.p, ctx.target.hoop, { fullCourt: true, timeout: SHOT.timeout });
    return r.ok ? { ok: true, result: { from: { x: ctx.p.pos.x, y: ctx.p.pos.y } } } : { ok: false, reason: r.reason };
  },
  ai: { cat: 'shot' },
  icon: {
    px: ['..rrrrr..', '.....r...', '....r....', '...r.ooo.', '..r.oOooo', '....ooOoo', '....oooOo', '.....ooo.', '.........'],
    pal: { r: PAL.gold, o: '#e8761c', O: '#7a3a10' },
  },
}));

export function pullTarget(p, E, play = null) {
  let best = null, bd = PULL.range;
  for (const b of E.gameBalls()) {
    if (b.heldBy || LUCKY.has(b)) continue;
    if (b.shot && !b.shot.judged && b.by && E.sameTeam(b.by, p)) continue;      // never your own team's live shot
    const d = dist(p.pos, b); if (d <= bd) { bd = d; best = { ball: b }; }
  }
  if (best) return best;
  // an airborne dunk near the rim (wiki: "can work against dunks"); never a ball held on the ground
  for (const q of E.opponentsOf(p)) {
    const dunk = play ? play.actions.is(q, ACT.DUNK) : q.move?.shot && q.move.plan?.family === 'dunk';
    if (!q.ball || q.grounded || !dunk) continue;
    const h = E.attackHoop(q);
    if (h && dist(q.pos, h) <= PULL.dunkR) return { dunker: q };
  }
  return null;
}
// the pull: the ball's velocity turns toward your hands (a curve, faster as it comes), against gravity; possession
// still happens by the ordinary catch (only your age gates are lifted for it), so anyone in its path can take it
function pullStep(ctx, h) {
  const b = ctx.data.ball, p = ctx.p, E = ctx.engine;
  if (!b) return;
  if (b.heldBy || !E.balls.includes(b) || p.ball) { ctx.data.ball = null; ctx.data.done = true; return; }
  const k = clamp01(ctx.phaseT / (PULL.pull * 0.6)), sp = lerp(PULL.speed0, PULL.speed1, k);
  const tx = p.pos.x + p.vel.x * 0.1, ty = p.pos.y + p.vel.y * 0.1, tz = (p.z || 0) + PULL.catchZ;
  const dx = tx - b.x, dy = ty - b.y, dz = tz - b.z, d = hyp(dx, dy, dz);
  // the play layer: it is yours the moment it reaches your hands (before anyone else's collection this substep)
  const play = playOf(ctx);
  if (play && play.loose.canCollect?.(p, b)) {
    const r = play.ball.transfer(b, p, 'pull', { force: true });
    if (r.ok) { ctx.data.ball = null; ctx.data.done = true; return; }
  }
  if (d < 0.25) return;
  const a = 1 - Math.exp(-PULL.steer * h), s = Math.min(sp, d / Math.max(h, 0.05));
  b.vx += ((dx / d) * s - b.vx) * a;
  b.vy += ((dy / d) * s - b.vy) * a;
  b.vz += ((dz / d) * s - b.vz) * a + 32.17 * h;   // (and held up against gravity)
}
registerAbility({
  id: IDS.pull, name: 'LUCKY PULL', kind: 'followup', cooldown: PULL.cooldown, overlap: true,
  requires: { ball: 'none' }, target: { kind: 'none', range: PULL.range },
  // (it needs a free ball - kept; a press a moment before the ball comes free waits PULL.acquireWindow)
  acquire: { window: PULL.acquireWindow, reasons: ['no free ball'] },
  check(ctx) { return pullTarget(ctx.p, ctx.engine, playOf(ctx)) ? null : 'no free ball'; },
  phases: [['sigil', PULL.sigil], ['pull', PULL.pull]], commitAt: 'sigil', resolveAt: { phase: 'pull', at: 0 },
  cancelOn: ['stun'],
  enter: { sigil(ctx) { ctx.data.t0 = pullTarget(ctx.p, ctx.engine, playOf(ctx)); } },
  resolve(ctx) {
    const p = ctx.p, E = ctx.engine, play = playOf(ctx);
    if (p.ball) return { ok: false, reason: 'have ball' };
    let T = ctx.data.t0;
    if (!T || (T.ball && (T.ball.heldBy || !E.balls.includes(T.ball))) || (T.dunker && !T.dunker.ball)) T = pullTarget(p, E, play);
    if (!T) return { ok: false, reason: 'ball gone' };
    let b = T.ball;
    if (T.dunker && play) {
      // the play layer: out of an airborne dunker's hands through the ball authority (a loose ball), unless he is
      // protected against ability recovery; his finish ends
      const q = T.dunker;
      if (play.protect.has(q, PROT.RECOVER_ABILITY) || play.protect.has(q, PROT.BALL)) return { ok: false, reason: 'protected' };
      const u = unit(p.pos.x - q.pos.x, p.pos.y - q.pos.y);
      const r = play.ball.loose(q, { by: p, why: 'deflect', vel: { vx: u.x * 12, vy: u.y * 12, vz: 2 } });
      if (!r.ok || !r.ball) return { ok: false, reason: r.reason || 'held' };
      for (const id of [ACT.DUNK, ACT.LAYUP, ACT.SHOOT]) play.actions.end(q, 'pulled', id);
      b = r.ball;
    } else if (T.dunker) {
      const q = T.dunker, u = unit(p.pos.x - q.pos.x, p.pos.y - q.pos.y);
      const r = E.knockLoose(q, p, { vx: u.x * 12, vy: u.y * 12, vz: 2 }, { shooting: true, how: 'luckyPull' });
      if (!r.ok || !r.ball) return { ok: false, reason: r.reason || 'held' };
      b = r.ball;
    }
    if (play) {
      // a ball protected against ability recovery stays where it is; otherwise it is a loose ball now (a shot judged
      // a miss, a pass's flight over) and the pull steers it to you (pullStep takes it through play.ball.transfer)
      const st = play.ball.state?.(), F = play.ball.flight?.();
      const prot = (S) => !!S && (S.has(PROT.RECOVER_ABILITY) || S.has(PROT.BALL));
      if ((F && F.ball === b && prot(F.protect)) || (st?.ball === b && prot(st.ctx?.protect))) return { ok: false, reason: 'protected' };
      if ((b.shot && !b.shot.judged) || (F && F.ball === b)) play.ball.loose(b, { by: p, why: 'pull' });
    } else if (b.shot && !b.shot.judged) ctx.world.judge?.(b, false);            // a pulled shot is over: a miss
    ctx.data.ball = b; PULLED.set(b, p);
    const off = play ? () => {} : E.addCatchRule((c, bb) => (bb === b && c === p ? true : undefined));
    ctx.onEnd(() => { off(); if (PULLED.get(b) === p) PULLED.delete(b); });
    return { ok: true, result: { ball: b, dunk: !!T.dunker } };
  },
  step(ctx, h) { if (ctx.phase === 'pull') pullStep(ctx, h); },
  ai: { cat: 'recover', dist: PULL.range },
  icon: {
    px: ['..ggggg..', '.g.....g.', 'g..ooo..g', 'g.oOooo.g', 'g.ooOoo.g', 'g.oooOo..', '.g.ooo.G.', '..g...GG.', '.....GGG.'],
    pal: { g: PAL.green, o: '#e8761c', O: '#7a3a10', G: PAL.gold },
  },
});

// ---------------------------------------------------------------- JACKPOT (the ultimate)
// the WIN's dribble ankle breaks (directive 6.9): each NEW dribble move (the dribble brain's own history) breaks the
// ankles of every opponent close by in front or beside, once per target per lockout; never every frame
// With the play layer on, a dribble move is the universal evasive dribble (play.dribble.burst): each new burst breaks
// the ankles of the same opponents through play.ankle.trigger (cause abilityAnkle: Unbreakable doesn't stop it), for
// the universal ankle-break time.
function winStepPlay(s, p, play, layer) {
  const B = play.dribble.burst?.(p);
  if (!B || B.t0 <= (s.data.seenBurst ?? -Infinity)) return;
  s.data.seenBurst = B.t0;
  const E = layer.engine;
  if (!p.ball || !E.isLive()) return;
  const now = layer.now(), f = p.facing;
  for (const q of E.opponentsOf(p)) {
    if (q.down || layer.status.hasFlag(q, 'fallen')) continue;
    const dx = q.pos.x - p.pos.x, dy = q.pos.y - p.pos.y, d = hyp(dx, dy);
    if (d > JACKPOT.ankleR || (d > 0.5 && Math.abs(wrap(Math.atan2(dy, dx) - f)) > JACKPOT.ankleCone)) continue;
    if ((s.data.lock.get(q) ?? -Infinity) > now) continue;
    s.data.lock.set(q, now + JACKPOT.ankleLock);
    const r = play.ankle.trigger(q, p, { cause: CAUSE.ABILITY_ANKLE, dir: { x: dx, y: dy }, source: IDS.jackpot });
    if (r.ok) s.data.count = (s.data.count || 0) + 1;
  }
}
function winStep(s, p, h, layer) {
  const play = layer.play && !layer.play.disposed ? layer.play : null;
  if (play) { winStepPlay(s, p, play, layer); return; }
  const E = layer.engine, hist = p.db?.hist, last = hist?.[hist.length - 1];
  if (!last || last.t <= s.data.seenT) return;
  s.data.seenT = last.t;
  if (!p.ball || !E.isLive()) return;
  const now = layer.now(), f = p.facing;
  for (const q of E.opponentsOf(p)) {
    if (q.down || layer.status.hasFlag(q, 'fallen')) continue;
    const dx = q.pos.x - p.pos.x, dy = q.pos.y - p.pos.y, d = hyp(dx, dy);
    if (d > JACKPOT.ankleR || (d > 0.5 && Math.abs(wrap(Math.atan2(dy, dx) - f)) > JACKPOT.ankleCone)) continue;
    if ((s.data.lock.get(q) ?? -Infinity) > now) continue;
    s.data.lock.set(q, now + JACKPOT.ankleLock);
    s.data.count = (s.data.count || 0) + 1;
    E.knockdown(q, JACKPOT.ankleDur, { x: dx, y: dy }, { by: p, source: IDS.jackpot, cause: 'abilityAnkle', name: 'ANKLES', id: STATUS.ankles });
  }
}
registerAbility(slotted({
  id: IDS.jackpot, name: 'JACKPOT', kind: 'ultimate',
  // once per Awakening: the cooldown runs out as the Awakening does (cooldowns reset when you awaken)
  cooldown: (p) => Math.max(1, (p?.anime?.awaken?.left ?? 0) + 0.5),
  requires: { ball: 'any', live: false }, target: { kind: 'self' },
  check(ctx) { return ctx.engine.isLive() ? null : 'dead ball'; },
  interruptible: false, cancelOn: [],
  phases: [['spin', JACKPOT.spin], ['reveal', JACKPOT.reveal]], commitAt: 'spin', resolveAt: { phase: 'reveal', at: 0 },
  enter: {
    // the gamble is decided ONCE, as the reels start: the slot machine plays out this result
    spin(ctx) { const v = ctx.rng.weighted(JACKPOT.odds); ctx.data.outcome = v; ctx.emit('slot:roll', { key: ctx.ab.id, value: v }); },
  },
  resolve(ctx) {
    const p = ctx.p, o = ctx.data.outcome;
    if (o === 'win') {
      ctx.status.remove(p, STATUS.lose, 'jackpot');
      const hist = p.db?.hist, seenT = hist?.length ? hist[hist.length - 1].t : -Infinity;
      ctx.apply(p, { id: STATUS.win, name: 'JACKPOT', label: 'JACKPOT', cat: 'buff', family: 'speed', caps: { runSpeed: { mul: JACKPOT.winSpeed }, ...ppSpeed(JACKPOT.winSpeed) }, dur: JACKPOT.winDur, stack: 'replace', data: { seenT, lock: new Map(), count: 0 }, step: winStep });
      ctx.apply(p, { id: STATUS.winHands, cat: 'buff', family: 'hands', caps: { 'def.steal': { mul: JACKPOT.winSteal, add: JACKPOT.winStealAdd }, 'pp.steal.range': { mul: PLAY.winStealRange }, 'pp.steal.cone': { mul: PLAY.winStealCone } }, dur: JACKPOT.winDur, stack: 'replace', show: false });
    } else {
      ctx.apply(p, { id: STATUS.lose, name: 'BUST', cat: 'slow', family: 'speed', caps: { runSpeed: { mul: JACKPOT.loseSpeed }, ...ppSpeed(JACKPOT.loseSpeed) }, dur: JACKPOT.loseDur, stack: 'replace' });
    }
    return { ok: true, result: { outcome: o } };
  },
  ai: { cat: 'buff', risk: 0.25 },
  icon: {
    px: ['rrrrrrrrr', '..r..r..r', '.r..r..r.', '.r..r..r.', 'r..r..r..', 'r..r..r..', '.........', 'GGGGGGGGG', '.........'],
    pal: { r: PAL.red, G: PAL.gold },
  },
}));

// ---------------------------------------------------------------- the 777 Zone
registerZone({
  id: IDS.zone, name: '777', style: STYLE_ID, dur: ZONE777.dur, outcomes: ZONE777.odds,
  // directive 11 (docs/anime/zones.md): what this Zone does, general (any Style) or Style-specific
  components: [
    { id: 'roll', kind: 'general', tag: 'random', text: 'One pull at activation: BLUE FLASH, YELLOW CARD or 777, held to the end' },
    { id: 'speed', kind: 'general', tag: 'movement', text: 'BLUE FLASH / 777: faster on and off the ball' },
    { id: 'range', kind: 'general', tag: 'shooting', text: 'YELLOW CARD / 777: longer shot range, a faster ball' },
    { id: 'dribble', kind: 'general', tag: 'dribble', text: '777: two more dribbles, quicker combos' },
  ],
  outcomeNames: { blue: 'BLUE FLASH', yellow: 'YELLOW CARD', triple: '777' },
  blurb: 'One pull of the lever: speed, range, or both and two more dribbles.',
  // the roll is the framework's (meters.zone: once, at activation, 'slot:roll'); the outcome holds until the end
  start(ctx) {
    const o = ctx.outcome, left = ctx.left, p = ctx.p;
    if (o === 'blue' || o === 'triple') ctx.apply(p, { id: STATUS.zSpeed, name: o === 'blue' ? 'BLUE FLASH' : '777', cat: 'buff', family: 'speed', caps: { runSpeed: { mul: ZONE777.speed }, ...ppSpeed(ZONE777.speed) }, dur: left });
    if (o === 'yellow' || o === 'triple') ctx.apply(p, { id: STATUS.zRange, name: o === 'yellow' ? 'YELLOW CARD' : null, cat: 'buff', family: 'range', caps: { shotRange: { mul: ZONE777.range }, shotVmax: { mul: ZONE777.vmax }, 'pp.shoot.range.max': { mul: PLAY.zoneRange } }, dur: left, show: o === 'yellow' });
    if (o === 'triple') ctx.apply(p, { id: STATUS.zDribble, cat: 'buff', family: 'dribble', caps: { comboK: { mul: ZONE777.comboK }, 'pp.dribble.charges': { add: PLAY.zoneDribbles } }, dur: left, show: false });
  },
});

// ---------------------------------------------------------------- the Style
// dev overlay (style.dev.draw, ground layer, world pixels): Bounce's cone, the steal's reach and range, the WIN's
// ankle radius, a pull's line, a Lucky Pass's protected ball
function devDraw(c, p, layer, PPF) {
  if (!p?.anime?.style || p.anime.style.id !== STYLE_ID) return;
  const dot = (x, y, col) => { c.fillStyle = col; c.fillRect(Math.round(x * PPF), Math.round(y * PPF), 1, 1); };
  const ring = (x, y, r, col, gap = 2) => { const n = Math.max(24, Math.round(r * PPF)); for (let i = 0; i < n; i += gap) { const a = (i / n) * Math.PI * 2; dot(x + Math.cos(a) * r, y + Math.sin(a) * r, col); } };
  const x = p.pos.x, y = p.pos.y;
  ring(x, y, STEAL.range, PAL.gold, 3);
  ring(x, y, STEAL.reach + STEAL.reachSkill * clamp01(p.d?.def?.steal ?? 0.5), PAL.green, 1);
  for (const a of [p.facing - BOUNCE.cone, p.facing + BOUNCE.cone]) for (let r = 1; r < BOUNCE.range; r += 0.5) dot(x + Math.cos(a) * r, y + Math.sin(a) * r, PAL.mint);
  if (winning(p)) ring(x, y, JACKPOT.ankleR, PAL.lose, 1);
  for (const run of p.anime.runs || []) {
    const P = run.data?.plan;
    if (P) { for (let u = 0; u <= 1; u += 0.05) { const q = curveAt(P, u); dot(q.x, q.y, PAL.flash); } dot(P.bounce.x, P.bounce.y, PAL.gold); }
    const b = run.data?.ball;
    if (b && run.ab.id === IDS.pull) for (let u = 0; u <= 1; u += 0.08) dot(lerp(x, b.x, u), lerp(y, b.y, u), PAL.violet);
  }
  for (const b of layer.engine.balls) if (LUCKY.has(b)) ring(b.x, b.y, 0.8, PAL.gold, 1);
}

registerStyle({
  id: STYLE_ID, name: 'JACKPOT', title: 'The Gambler', rarity: 'mythic',
  desc: 'A two-way gambler: every steal and every bounce can pay out the next move.',
  blurb: 'Steal it, bounce it, roll it: every lucky break opens the next.',
  palette: { main: PAL.green, awaken: PAL.gold, zone: PAL.teal, deep: PAL.deep, mint: PAL.mint, accent: PAL.purple, red: PAL.red, ink: PAL.ink },
  passive: null,
  slots: { a1: IDS.bounce, a2: IDS.steal },
  awakening: {
    id: IDS.awaken, name: 'ALL IN', requires: { ball: 'own' }, dur: AWAKEN.dur,
    slots: { a1: IDS.dice, a3: IDS.jackpot }, cine: IDS.awaken,
    // the wiki's anti-instant-steal frames: the ball can't be stripped for a moment as play resumes
    start(ctx) {
      ctx.apply(ctx.p, { id: STATUS.iframes, cat: 'immune', flags: { noStrip: true }, dur: AWAKEN.iframes, show: false });
      // the play layer: the same moment as i-frames against steals (ordinary and ability; a Jackpot Steal pierces them)
      const play = playOf(ctx);
      if (play) for (const cat of [PROT.STEAL, PROT.STEAL_ABILITY]) play.protect.open(ctx.p, cat, { dur: AWAKEN.iframes, kind: PROT_KIND.IFRAME, source: STATUS.iframes });
    },
  },
  zones: [IDS.zone],
  moves: [['C', 'LUCKY BOUNCE'], ['C>', 'LUCKY PASS'], ['V', 'JACKPOT STEAL'], ['V>', 'DASH / STUN / PASS'], ['G', 'ALL IN'], ['C*', 'LOADED DICE'], ['B*', 'JACKPOT'], ['T', '777']],
  aura: STYLE_ID, sfx: STYLE_ID,
  ai: { AI, COUNTER, PERSONALITY },
  dev: { forces: FORCES, draw: devDraw },
});

// ---------------------------------------------------------------- the presentation (the page only)
let installed = null;
export function install(anime) {
  if (!anime) return null;
  if (installed?.anime === anime) return installed.done;
  const report = (e, where) => (globalThis.window?.__reportError ? globalThis.window.__reportError(e, where) : (globalThis.console || {}).error?.(`[jackpot] ${where}`, e));
  const done = Promise.all([import('./sfx.js'), import('./fx.js'), import('./slot.js'), import('./cine.js')])
    .then(([sfx, fx, slot, cine]) => {
      for (const [m, n] of [[sfx, 'sfx'], [fx, 'fx'], [slot, 'slot'], [cine, 'cine']]) { try { m.install(anime); } catch (e) { report(e, `jackpot ${n} install`); } }
      return true;
    })
    .catch((e) => { report(e, 'jackpot install'); return false; });
  installed = { anime, done };
  return done;
}
