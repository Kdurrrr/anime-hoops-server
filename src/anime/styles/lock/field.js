// HANDS UP's forcefield: a real volume in the sim (no DOM: it runs headless).
//
// The field is the upper half of an ellipsoid standing on the floor around the defender: horizontal radius R (0.8 body
// heights: the video's "~1.6 body heights wide"), vertical reach Hz (1.8 x standing reach). It follows the defender's
// feet. What the screen draws (fx.js) is this same shape, so what you see is what blocks.
//
// Every 1/120 s substep (the ability's step, inside the Styles layer's world stage, before the free balls move):
//   1. every free ball last touched by the other team whose path this substep crosses the surface (engine.sweep as the
//      broad phase, then an exact segment-ellipsoid test: no tunnelling, whatever the speed) bounces off it: reflected
//      about the surface normal at the contact point with restitution, a little grip on the tangential speed, put on
//      its side of the surface. It is now the defender's touch (lastTouch), so it never bounces twice and may cross
//      back freely. A world 'touch' event (kind 'block' for a live shot, 'deflect' otherwise) tells the rules, stats
//      and meters; 'lock:fieldHit' tells the presentation. A ball crossing out from inside is held in the same way.
//   2. an opposing shooter in the air (a jumper, layup or dunk not yet released) whose ball is inside the field has it
//      knocked loose: a block (engine.knockLoose, shooting: true; touch kind 'block' with the holder).
//   3. opponents standing inside are slowed ('lock.press') until they step out.
// While it stands:
//   - catch rule: nobody on the other team catches a ball inside the field; the defender may take a ball the field
//     just deflected straight away (the "controlled catch": only when his hands get to it).
//   - hand filter: the other team's hands don't touch a free ball inside the field, nor a ball your team holds in it.
// The basket ring is never part of it (a ball inside the hoop is left alone). Your own team's balls pass through.
//
// With the play layer on (layer.play; directive 07 §21.4) the field is the same surface against the same real ball
// paths, wired to the shared interfaces instead:
//   1. a free ball protected against ability blocks (a shot's or a pass's PROT.BLOCK_ABILITY, PROT.BALL; a pass's
//      PROT.INTERCEPT_ABILITY) passes through; any other ball of theirs bounces as above and is then handed to the
//      ball authority as a loose ball (play.ball.loose: a shot is judged a miss, a pass's flight ends). A shot it
//      stops is a block for the meters (EV.BLOCK, ability, source 'lock.handsUp').
//   2. a shooter in the air is blocked by an ability block volume (play.block.addVolume, a cylinder inside the dome:
//      the same swept test as every block, PROT.BLOCK_ABILITY respected, any side of a dunk) instead of knockLoose.
//   3. the slows as above (pp.move.* caps too: the play layer's speeds).
//   No catch rule or hand filter: the play layer already owns catches (loose balls are anybody's) and no hands touch
//   the ball.
import { BALL_R, RIM_R } from '../../../hoop.js';
import { RIM_Z } from '../../../config.js';
import C from './config.js';
import { PROT, EV } from '../../play/contracts.js';
import { playOf } from './play.js';

const H = C.handsUp;

// the field's size for this athlete: radius and height (feet), from the body (p.d)
export function fieldSize(p) {
  const kH = p?.d?.kH ?? 1, reach = p?.d?.standReach ?? 8.1;
  return { R: H.radiusK * 6.5 * kH, Hz: H.heightK * reach };
}

// is a ball centre inside the field (grown by `pad`, the ball's radius by default)?
export function inField(F, x, y, z, pad = BALL_R) {
  const a = F.R + pad, c = F.Hz + pad, dx = x - F.x, dy = y - F.y;
  if (z < -pad) return false;
  return (dx * dx + dy * dy) / (a * a) + (z * z) / (c * c) < 1;
}

// the ball's straight path this substep against the surface (grown by the ball's radius): where it crosses first.
// -> null | { t (0..1), x, y, z, nx, ny, nz (unit outward normal there), into (true: from outside in) }
export function crossField(F, b, h) {
  const a = F.R + BALL_R, c = F.Hz + BALL_R, ia = 1 / (a * a), ic = 1 / (c * c);
  const ex = b.x - F.x, ey = b.y - F.y, ez = b.z;
  const dx = (b.vx || 0) * h, dy = (b.vy || 0) * h, dz = (b.vz || 0) * h;
  const A = (dx * dx + dy * dy) * ia + dz * dz * ic;
  const B = 2 * ((ex * dx + ey * dy) * ia + ez * dz * ic);
  const C0 = (ex * ex + ey * ey) * ia + ez * ez * ic - 1;
  if (A < 1e-14) return null;
  const disc = B * B - 4 * A * C0;
  if (disc < 0) return null;
  const s = Math.sqrt(disc), t0 = (-B - s) / (2 * A), t1 = (-B + s) / (2 * A);
  let t, into;
  if (C0 > 0) { if (t0 < 0 || t0 > 1) return null; t = t0; into = true; }      // outside now: entering?
  else { if (t1 < 0 || t1 > 1) return null; t = t1; into = false; }            // inside now: leaving?
  const x = ex + dx * t, y = ey + dy * t, z = ez + dz * t;
  if (z < -BALL_R) return null;                                                // (under the floor: the floor's business)
  let nx = x * ia, ny = y * ia, nz = Math.max(0, z) * ic;
  const l = Math.hypot(nx, ny, nz) || 1;
  nx /= l; ny /= l; nz /= l;
  return { t, x: F.x + x, y: F.y + y, z, nx, ny, nz, into };
}

// the play layer: a free ball the field may not touch - a shot protected against ability blocks (or any touch), a
// pass protected against ability interceptions or blocks
function shieldedBall(play, b) {
  const F = play.ball.flight?.();
  if (F && F.ball === b) return F.protect.has(PROT.INTERCEPT_ABILITY) || F.protect.has(PROT.BLOCK_ABILITY) || F.protect.has(PROT.BALL);
  const st = play.ball.state?.(), P = st?.ball === b ? st.ctx?.protect : null;
  return !!P && (P.has(PROT.BLOCK_ABILITY) || P.has(PROT.BALL));
}

// a ball inside the basket ring (or just over it): the field never reaches in there
function inHoop(b, hoops) {
  for (const hp of hoops) {
    const c = hp.rimCenter ? hp.rimCenter() : { x: hp.x, y: hp.y, z: RIM_Z };
    if (Math.hypot(b.x - c.x, b.y - c.y) < RIM_R + BALL_R + H.rimGuard && b.z > RIM_Z - 1.2 && b.z < RIM_Z + 1.5) return true;
  }
  return false;
}

// reflect a ball off the surface at `hit` (it comes from the side `hit.into` says). Returns the speed change or 0.
export function bounce(b, hit) {
  const s = hit.into ? 1 : -1, nx = hit.nx * s, ny = hit.ny * s, nz = hit.nz * s;   // normal pointing at the ball's side
  const vx = b.vx || 0, vy = b.vy || 0, vz = b.vz || 0, vn = vx * nx + vy * ny + vz * nz;
  if (vn >= 0) return 0;
  const tx = vx - vn * nx, ty = vy - vn * ny, tz = vz - vn * nz;
  const out = Math.max(-vn * H.restitution, H.minOut);
  const nvx = tx * H.keep + nx * out, nvy = ty * H.keep + ny * out, nvz = tz * H.keep + nz * out;
  const dv = Math.hypot(nvx - vx, nvy - vy, nvz - vz);
  b.x = hit.x + nx * 0.03; b.y = hit.y + ny * 0.03; b.z = Math.max(BALL_R, hit.z + nz * 0.03);
  b.vx = nvx; b.vy = nvy; b.vz = nvz;
  if (b.wx || b.wy || b.wz) { b.wx *= 0.5; b.wy *= 0.5; b.wz *= 0.5; }
  return dv;
}

// the field of one Hands Up run. ctx: the ability's run context.
export function createField(ctx) {
  const lock = ctx.p, E = ctx.engine, world = ctx.world, L = ctx.layer, play = playOf(ctx);
  const S = fieldSize(lock);
  const F = {
    x: lock.pos.x, y: lock.pos.y, R: S.R, Hz: S.Hz, on: true, t0: L.now(), dur: H.dur, hits: 0, blocks: 0, why: null,
    pressed: new Set(),
  };
  const mine = (q) => q === lock || E.sameTeam(q, lock);
  // a ball the other team last touched (a shot, a pass, a rebound off their shot); yours and nobody's pass through
  const theirs = (b) => { const q = b.lastTouch || b.by; return !!q && !mine(q); };

  // catches inside it: theirs never; yours as usual, the defender's own straight off a deflection
  const offCatch = play ? () => {} : E.addCatchRule((q, b) => {
    if (!F.on || !inField(F, b.x, b.y, b.z)) return undefined;
    if (!mine(q)) return false;
    if (q === lock && b.lockHit && b.lockHit.by === lock && L.now() - b.lockHit.t < H.catchWindow) return true;
    return undefined;
  });
  // hands: theirs don't reach into it (a free ball in it, or the ball your team holds in it)
  const offHand = play ? () => {} : E.addHandFilter((hand, b, holder) => {
    if (!F.on || mine(hand)) return undefined;
    if (holder && !mine(holder)) return undefined;
    return inField(F, b.x, b.y, b.z) ? false : undefined;
  });

  function touch(b, holder, kind, dv, at, extra = {}) {
    const now = L.now();
    b.lastTouch = lock; b.touchedAt = now; b.lockHit = { t: now, by: lock };
    world.events.push({ k: 'touch', by: lock, b, holder, hand: 1, dv: +dv.toFixed(2), t: now, kind, field: 'lock' });
    F.hits++; if (kind === 'block') F.blocks++;
    ctx.emit('lock:fieldHit', { ball: b, holder, kind, at, speed: dv, field: F, ...extra });
  }

  // he stands his ground (QA F2): while a body of theirs is in contact with him, body contact (contact/body.js, run
  // just before this stage) can't carry him more than H.ground ft from where the contact found him, the part of his
  // velocity it gave him away from them is taken back, and its jolt can't knock him over (a fall would end the dome). Settled on his side only: the other body is never moved.
  // Out of contact the anchor follows him, so his own (slowed) movement is his.
  function stand() {
    const S = world.contacts, now = world.time;
    let touching = false;
    if (S) for (const s of S.values()) {
      if (now - s.last > 1e-6) continue;                     // (a session this substep's contact touched)
      const q = s.a === lock ? s.b : s.b === lock ? s.a : null;
      if (!q || mine(q)) continue;
      touching = true;
      let ux = lock.pos.x - q.pos.x, uy = lock.pos.y - q.pos.y;
      const l = Math.hypot(ux, uy) || 1; ux /= l; uy /= l;
      const out = lock.vel.x * ux + lock.vel.y * uy;
      if (out > 0) { lock.vel.x -= ux * out; lock.vel.y -= uy * out; }
    }
    if (!touching || !F.anchor) { F.anchor = { x: lock.pos.x, y: lock.pos.y }; return; }
    // (and the jolt doesn't put him down: contactHit's instability is held under H.brace before his balance reads it)
    if (lock.bal.stumble > H.brace) lock.bal.stumble = H.brace;
    const dx = lock.pos.x - F.anchor.x, dy = lock.pos.y - F.anchor.y, d = Math.hypot(dx, dy);
    if (d <= H.ground) return;
    const ux = dx / d, uy = dy / d;
    lock.pos.x = F.anchor.x + ux * H.ground; lock.pos.y = F.anchor.y + uy * H.ground;
    const out = lock.vel.x * ux + lock.vel.y * uy;
    if (out > 0) { lock.vel.x -= ux * out; lock.vel.y -= uy * out; }
    F.held = (F.held || 0) + 1;
  }

  F.step = (h) => {
    if (!F.on) return;
    stand();
    F.x = lock.pos.x; F.y = lock.pos.y;
    if (F.status) { F.status.data.x = F.x; F.status.data.y = F.y; }      // (what the AI's eyes see of it: ai.md)
    if (!E.isLive()) { F.stop('dead'); return; }
    const broad = { x: F.x, y: F.y, r: F.R + BALL_R + 0.05, z0: -BALL_R, z1: F.Hz + BALL_R + 0.05 };
    // 1. free balls crossing the surface
    for (const b of E.gameBalls()) {
      if (b.heldBy || !theirs(b) || inHoop(b, world.hoops)) continue;
      if (!E.sweep(b, h, broad)) continue;
      if (play && shieldedBall(play, b)) continue;
      const hit = crossField(F, b, h);
      if (!hit) continue;
      const vz0 = b.vz, kind = b.shot && !b.shot.judged ? 'block' : 'deflect', shooter = b.shot?.by || b.by || null;
      const dv = bounce(b, hit);
      if (dv > 0) {
        touch(b, null, kind, dv, { x: hit.x, y: hit.y, z: hit.z }, { n: { x: hit.nx, y: hit.ny, z: hit.nz }, into: hit.into, vz0, pass: b.why === 'pass' });
        if (play) {
          play.ball.loose(b, { by: lock, why: kind === 'block' ? 'block' : 'deflect' });
          if (kind === 'block') play.emit(EV.BLOCK, { who: lock, shooter, kind: 'shot', side: null, ability: true, outcome: 'loose', at: { x: hit.x, y: hit.y, z: hit.z }, source: 'lock.handsUp', held: false });
        }
      }
    }
    // 2. a shooter of theirs in the air with the ball inside it: blocked out of his hands (the play layer: the
    // ability block volume registered below does it, through the shared swept test)
    if (!play) for (const { ball, holder } of E.ballsIn(broad)) {
      if (!holder || mine(holder) || !holder.move?.shot || holder.grounded) continue;
      if (!inField(F, ball.x, ball.y, ball.z)) continue;
      let ux = ball.x - F.x, uy = ball.y - F.y;
      const l = Math.hypot(ux, uy);
      if (l < 0.2) { ux = Math.cos(holder.facing + Math.PI); uy = Math.sin(holder.facing + Math.PI); } else { ux /= l; uy /= l; }
      const at = { x: ball.x, y: ball.y, z: ball.z };
      const r = E.knockLoose(holder, lock, { vx: ux * H.blockPop + holder.vel.x * 0.3, vy: uy * H.blockPop + holder.vel.y * 0.3, vz: 2 }, { shooting: true, how: 'field' });
      if (r.ok && r.ball) touch(r.ball, holder, 'block', H.blockPop, at, { dunk: true, shooter: holder, n: { x: ux, y: uy, z: 0 }, into: true });
    }
    // 3. their bodies inside it: slowed while they stay
    const left = Math.max(0.05, F.dur - (L.now() - F.t0)) + 0.05;
    for (const q of E.opponentsOf(lock)) {
      const inside = Math.hypot(q.pos.x - F.x, q.pos.y - F.y) < F.R;
      if (inside && !F.pressed.has(q)) {
        F.pressed.add(q);
        ctx.apply(q, { id: 'lock.press', name: 'PRESSED', cat: 'slow', family: 'lock.press', caps: { runSpeed: { mul: H.press.runSpeed }, accel: { mul: H.press.accel }, 'pp.move.run': { mul: H.press.runSpeed }, 'pp.move.ballRun': { mul: H.press.runSpeed } }, dur: left, show: false });
      } else if (!inside && F.pressed.has(q)) { F.pressed.delete(q); L.status.remove(q, 'lock.press', 'left the field'); }
    }
  };

  // the volume goes (time, a dead ball, an interruption, the run ending, a reset): rules off, slows off
  // the play layer: the held-ball block, an ability volume (a cylinder inside the dome: radius volR x R, height
  // volZ x Hz) that follows him while the field is on
  const offVol = play ? play.block.addVolume(lock, () => (F.on ? { x: F.x, y: F.y, r: F.R * H.volR, z0: 0, z1: F.Hz * H.volZ } : null), { until: play.now() + H.dur + 0.1, source: 'lock.handsUp', ability: true }) : () => {};

  F.stop = (why = 'time') => {
    if (!F.on) return false;
    F.on = false; F.why = why;
    offCatch(); offHand(); offVol();
    for (const q of F.pressed) L.status.remove(q, 'lock.press', 'field gone');
    F.pressed.clear();
    L.status.remove(lock, 'lock.handsUp', 'field gone');
    ctx.emit('lock:fieldOff', { why, field: F });
    return true;
  };
  return F;
}
