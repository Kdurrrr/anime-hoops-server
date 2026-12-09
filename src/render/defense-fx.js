// What a defensive play looks and sounds like, driven only by what physically happened (the hand-ball
// touches on the world's event bus, with their real impulse and the ball's real position):
//   fingertip / tip        a small ring off the ball, a light tick
//   block                  a ring and a burst of rays thrown the way the ball went, a firm thwack, a
//                          short trail behind the ball
//   rejection              (a hard block, a dunk stuffed, a chase-down) double rings, a wider burst,
//                          sparks, a beat of hit-pause, the screen's impact pulse, camera shake, the crowd
//   strip / poke / slap    a small slap at the ball, a slap sound; a clean steal gets the crowd
// Everything is anchored at the ball's real height (x, y - z * HZ), so the effect sits on the contact.
import { PPF, HZ } from '../config.js';
import { line, rect, ellipse } from '../pixel.js';
import { cine } from '../dunk/cine.js';

const fx = [];          // { x, y, z, life, max, power, dx, dy, kind, rays }
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

export function defenseFx(events, { sfx, addShake, crowdEvent, sparks }) {
  for (const e of events) {
    if (e.k !== 'touch' || !e.b) continue;
    const b = e.b, kind = e.kind;
    if (kind === 'brush') continue;
    const pos = { x: b.x, y: b.y, z: b.z };
    const sp = Math.hypot(b.vx || 0, b.vy || 0) || 1;
    if (kind === 'block' || kind === 'goaltend' || kind === 'interference') {
      // how hard: the impulse, and what was stuffed (a dunk in the hands is the biggest there is)
      const dunk = !!e.holder?.move?.plan?.family && e.holder.move.plan.family === 'dunk';
      const chase = e.holder ? false : chaseDown(e.by, b);
      const power = clamp(e.dv / 26, 0.15, 1.5) + (dunk ? 0.6 : 0) + (chase ? 0.3 : 0);
      const big = power > 0.85;
      fx.push({ ...pos, life: big ? 0.5 : 0.36, max: big ? 0.5 : 0.36, power, dx: (b.vx || 0) / sp, dy: (b.vy || 0) / sp, kind: big ? 'rejection' : power < 0.35 ? 'tip' : 'block', rays: big ? 14 : power < 0.35 ? 0 : 8, seed: Math.random() * 6.28 });
      b.trailT = big ? 0.7 : 0.4;
      sfx(big ? 'swat' : power < 0.35 ? 'slapBall' : 'block', b.x, b.y, Math.min(1.4, 0.5 + power * 0.6));
      if (big) {
        addShake(1.5 + power * 1.5);
        cine.pause = Math.max(cine.pause, 0.04 + 0.03 * Math.min(1, power - 0.85));
        cine.at = { ...pos }; cine.pulse = Math.max(cine.pulse, 0.22 + 0.2 * Math.min(1, power - 0.85)); cine.shockR = 0;
        sparks?.(b.x, b.y, b.z, Math.round(6 + 6 * Math.min(1, power - 0.85)));
        crowdEvent('dunk', 0.8 + power * 0.4, e.by.pos);
      } else if (power >= 0.35) crowdEvent('move', 0.8, e.by.pos);
    } else if (kind === 'strip' || kind === 'poke' || kind === 'bobble' || kind === 'slap' || kind === 'tip' || kind === 'deflect') {
      const power = clamp(e.dv / 14, 0.1, 1);
      fx.push({ ...pos, life: 0.22, max: 0.22, power: power * 0.6, dx: 0, dy: 0, kind: 'slap', rays: kind === 'strip' || kind === 'poke' ? 5 : 0, seed: Math.random() * 6.28 });
      sfx('slapBall', b.x, b.y, 0.4 + power * 0.6);
      if (kind === 'strip' || kind === 'poke') { b.trailT = 0.3; crowdEvent('move', 0.6 + power * 0.4, e.by.pos); }
    }
  }
}
// a block from behind on a breakaway: the blocker was running the same way the shooter was
function chaseDown(by, b) {
  const s = b.shot?.by; if (!s || !by) return false;
  const v1 = Math.hypot(by.vel.x, by.vel.y), v2 = Math.hypot(s.vel.x, s.vel.y);
  return v1 > 8 && v2 > 6 && (by.vel.x * s.vel.x + by.vel.y * s.vel.y) / (v1 * v2) > 0.6;
}

// per frame: age the effects, and leave a trail behind a ball that was just hit
export function updateDefenseFx(dt, balls) {
  for (let i = fx.length - 1; i >= 0; i--) { fx[i].life -= dt; if (fx[i].life <= 0) fx.splice(i, 1); }
  for (const b of balls) if (b.trailT > 0) {
    b.trailT -= dt;
    if (Math.hypot(b.vx, b.vy, b.vz) > 8) cine.trail.push({ x: b.x, y: b.y, z: b.z, life: 0.18, max: 0.18, w: 2 });
  }
}

// world space (camera transform set)
export function drawDefenseFx(ctx) {
  for (const f of fx) {
    const u = 1 - f.life / f.max, cx = f.x * PPF, cy = (f.y - f.z * HZ) * PPF;
    const col = f.kind === 'rejection' ? '#fff4d6' : f.kind === 'slap' ? '#ffe9c9' : '#ffffff';
    // rings: expand fast and thin out (a second one trailing for a rejection)
    const rings = f.kind === 'rejection' ? [0, 0.18] : [0];
    for (const d of rings) {
      const v = clamp((u - d) / (1 - d), 0, 1); if (v <= 0) continue;
      const R = (0.4 + v * (1.3 + 2.4 * f.power)) * PPF;
      ctx.globalAlpha = (1 - v) * (f.kind === 'slap' ? 0.55 : 0.85);
      ellipse(ctx, cx, cy, R, R * 0.8, 0, (a, b2) => (a * a + b2 * b2 > 0.72 ? col : null));
    }
    // a burst of rays, leaning the way the ball was sent
    if (f.rays) {
      ctx.globalAlpha = 0.8 * (1 - u);
      for (let i = 0; i < f.rays; i++) {
        let a = f.seed + (i / f.rays) * Math.PI * 2;
        const ax = Math.cos(a), ay = Math.sin(a), lean = Math.max(0, ax * f.dx + ay * f.dy);
        const r0 = (0.6 + u * (1.2 + f.power)) * PPF, r1 = r0 + (0.4 + 0.9 * f.power + lean * 1.2 * f.power) * (1 - u * 0.6) * PPF;
        line(ctx, cx + ax * r0, cy + ay * r0 * 0.8, cx + ax * r1, cy + ay * r1 * 0.8, col, f.power > 1 && lean > 0.6 ? 2 : 1);
      }
    }
    // the bright core at the contact
    if (u < 0.35) { ctx.globalAlpha = 1 - u / 0.35; rect(ctx, Math.round(cx - 1), Math.round(cy - 1), 3, 3, '#ffffff'); }
  }
  ctx.globalAlpha = 1;
}
