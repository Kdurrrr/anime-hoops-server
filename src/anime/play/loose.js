// Loose balls, rebounds and the walls (A6; docs/anime/GAMEPLAY-PLAN.md part 2.2, 2.7, 3.1; docs/anime/play-ball.md).
// Directive 07 §5.3, §19.3-19.5, §27 situation 10.
//
// B:Z: a ball off a block, off the rim or off the wall is anybody's (parity ball.wall.contested, block.outcome).
// Collection is assisted, not the engine's hand reach: an athlete takes a free ball inside parity ball.collect.r
// (horizontal) and below his reach top (p.z + ball.collect.z1, or his block reach volume while he jumps). The walls
// keep the ball in play (no out of bounds): a free ball meets them at court + ball.wall.inset with restitution
// ball.wall.rest, and a ball resting against one is nudged back in after ball.wall.stuckT. A wall pass is a SHOT
// aimed at the wall (shoot.wallPass): its wall contact judges it a miss, and the bounce is a loose ball.
//
//   install(play) -> play.loose         (its resolver goes in the 'collect' slot)
//     collector() -> claim[] | null      the 'collect' slot's claims this substep (one per eligible athlete and ball)
//     pull(p, { maxD, ability, fromHolder }) -> { ok, reason }   take the nearest free ball within maxD (an ability:
//                                        Lucky Pull); fromHolder also takes it from an unprotected opponent's hands
//                                        (PROT.RECOVER_ABILITY refuses that)
//     canCollect(p, b) -> bool, reachTop(p) -> ft, radius(p) -> ft
//     walls() -> { x0, x1, y0, y1, h }   the containment box (court.js should put its colliders on it)
//     walls.step(h)                      every substep (ball.js's custom step): bounces and the anti-trap nudge
import { COURT } from '../../config.js';
import { BALL_R } from '../../hoop.js';
import { ACT, EV, PROT, REASON } from './contracts.js';
import { getAction } from './actions.js';
import { offIron } from './ball.js';

// the reach volume of a jumping athlete: A4's block.reachVolume once the jump action exists; until then (stub-safe)
// an airborne athlete reaches pass.intercept.r around him, from his feet to p.z + body.reachStanding
export function reachVolume(play, p) {
  const fn = play.block?.reachVolume;
  if (typeof fn === 'function' && getAction(ACT.JUMP)) { try { return fn(p) || null; } catch (e) { play.report(e, 'block.reachVolume'); return null; } }
  if (!p || (p.grounded !== false && !(p.z > 0.25))) return null;
  return { x: p.pos.x, y: p.pos.y, r: play.P('pass.intercept.r', p), z0: p.z, z1: p.z + play.P('body.reachStanding') };
}

export function install(play) {
  const world = play.world, E = play.engine;
  const now = () => play.now();
  const gameFree = () => { try { return E.gameBalls().filter((b) => !b.heldBy); } catch { return []; } };
  const stuck = new WeakMap();

  const radius = (p) => play.P('ball.collect.r', p);
  const reachTop = (p) => Math.max((p.z || 0) + play.P('ball.collect.z1', p), reachVolume(play, p)?.z1 ?? 0);
  function eligible(p, b) {
    if (!p || p.ball || p.down || p.noCatch) return false;
    if (E.match && !E.inPlay(p)) return false;
    if ((b.scene ?? null) !== (p.scene ?? null)) return false;
    if (play.layer?.status?.noControl?.(p)) return false;
    return true;
  }
  function collectableBall(b) {
    if (!b || b.heldBy || b.test) return false;
    const F = play.ball.flight?.();
    if (F && F.ball === b) return false;                                       // a pass in the air: pass.js catches it
    if (b.shot && !b.shot.judged) return play.P('ball.collect.shot') === 'offIron' && offIron(b);
    return true;
  }
  function canCollect(p, b) {
    if (!eligible(p, b) || !collectableBall(b)) return false;
    const R = play.ball.state?.().reserved;
    if (R && R.who !== p && now() < R.until - 1e-9) return false;
    return Math.hypot(b.x - p.pos.x, b.y - p.pos.y) <= radius(p) + 1e-9 && b.z <= reachTop(p) + 1e-9;
  }
  const howFor = (b) => (play.ball.markOf?.(b)?.why === 'wall' ? 'wall' : b.shot ? 'rebound' : 'recover');

  function collector() {
    if (!E.isLive()) return null;
    const out = [];
    for (const b of gameFree()) {
      if (!collectableBall(b)) continue;
      for (const p of world.athletes) {
        if (!canCollect(p, b)) continue;
        const d = Math.hypot(b.x - p.pos.x, b.y - p.pos.y);
        out.push({ by: p, target: null, d, kind: 'collect', apply: () => {
          if (!canCollect(p, b)) return false;
          const r = play.ball.transfer(b, p, howFor(b));
          return r.ok ? { how: r.ball ? howFor(b) : 'collect' } : false;
        } });
      }
    }
    return out.length ? out : null;
  }

  // ---------------------------------------------------------------- the walls
  const box = () => {
    const i = play.P('ball.wall.inset');
    return { x0: COURT.x - i, x1: COURT.x + COURT.w + i, y0: COURT.y - i, y1: COURT.y + COURT.h + i, h: play.P('ball.wall.h') };
  };
  const walls = () => box();
  walls.step = (h) => {
    if (!play.P('ball.walls')) return;
    const W = box(), e = play.P('ball.wall.rest'), r = BALL_R;
    for (const b of gameFree()) {
      if (b.z - r > W.h) continue;
      let hit = 0;
      const nx = b.x + b.vx * h, ny = b.y + b.vy * h;
      if (nx < W.x0 + r && b.vx < 0) { hit = Math.max(hit, -b.vx); b.vx = -b.vx * e; }
      if (nx > W.x1 - r && b.vx > 0) { hit = Math.max(hit, b.vx); b.vx = -b.vx * e; }
      if (ny < W.y0 + r && b.vy < 0) { hit = Math.max(hit, -b.vy); b.vy = -b.vy * e; }
      if (ny > W.y1 - r && b.vy > 0) { hit = Math.max(hit, b.vy); b.vy = -b.vy * e; }
      b.x = Math.max(W.x0 + r, Math.min(W.x1 - r, b.x)); b.y = Math.max(W.y0 + r, Math.min(W.y1 - r, b.y));
      if (hit > 1) play.ball.wallHit?.(b, hit);
      // anti-trap: resting against a wall for stuckT -> nudged toward the middle of the court
      const edge = Math.min(b.x - W.x0, W.x1 - b.x, b.y - W.y0, W.y1 - b.y);
      if (edge < r + 1 && Math.hypot(b.vx, b.vy) < 2 && b.z < 1.5) {
        const t = (stuck.get(b) || 0) + h;
        stuck.set(b, t);
        if (t >= play.P('ball.wall.stuckT') - 1e-9) {
          const cx = COURT.x + COURT.w / 2, cy = COURT.y + COURT.h / 2, dx = cx - b.x, dy = cy - b.y, l = Math.hypot(dx, dy) || 1, v = play.P('ball.wall.nudge');
          b.vx = (dx / l) * v; b.vy = (dy / l) * v; b.vz = Math.max(b.vz, 3);
          stuck.set(b, 0);
          play.emit(EV.WALL_NUDGE, { who: null, ball: b });
        }
      } else if (stuck.has(b)) stuck.set(b, 0);
    }
  };

  const off = play.resolve.register('collect', 'loose.collect', () => collector());

  return {
    collector, canCollect, reachTop, radius, walls,
    reachVolume: (p) => reachVolume(play, p),
    pull(p, { maxD = null, ability = true, fromHolder = false } = {}) {
      if (!p || p.ball) return { ok: false, reason: REASON.HAS_BALL };
      // (the lobby's many balls: the nearest other holder)
      const holder = play.multiBall?.()
        ? (play.holders().filter((q) => q !== p).sort((a, b) => Math.hypot(a.pos.x - p.pos.x, a.pos.y - p.pos.y) - Math.hypot(b.pos.x - p.pos.x, b.pos.y - p.pos.y))[0] || null)
        : play.holder();
      if (holder) {
        if (!fromHolder || E.sameTeam(holder, p)) return { ok: false, reason: REASON.NO_BALL };
        if (maxD != null && Math.hypot(holder.pos.x - p.pos.x, holder.pos.y - p.pos.y) > maxD) return { ok: false, reason: 'too far' };
        // (request 14: play.contest - PROT.RECOVER_ABILITY, and PROT.BALL / PROT.CINE / score.cine / a committed score)
        const dec = play.contest?.attempt ? play.contest.attempt('pull', { defender: p, target: holder, ability }) : { out: ability && play.protect.has(holder, PROT.RECOVER_ABILITY) ? 'refused' : 'open' };
        if (dec.out !== 'open') return { ok: false, reason: 'protected' };
        return play.ball.transfer(holder, p, 'pull', { force: ability, contest: dec });
      }
      let best = null, bd = Infinity;
      for (const b of gameFree()) {
        if (!eligible(p, b)) continue;
        const d = Math.hypot(b.x - p.pos.x, b.y - p.pos.y);
        if (d < bd && d <= (maxD ?? radius(p))) { best = b; bd = d; }
      }
      if (!best) return { ok: false, reason: REASON.NO_TARGET };
      return play.ball.transfer(best, p, 'pull', { force: ability });
    },
    reset() {},
    dispose() { off(); },
  };
}
