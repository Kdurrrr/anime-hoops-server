// Tells: what the body of the athlete being watched says about where it is going, read from what
// perception saw. Some tells are honest - the hips, the velocity, the acceleration (a body can't fake
// where its mass is going) - and some can be SOLD: the head, the shoulders, the lean, the ball. A
// disciplined defender reads the honest ones; an undisciplined one believes the sellable ones too
// (def.bite), which is exactly what a hesitation, a jab or a shoulder fake exploits.
const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
const unit = (a) => ({ x: Math.cos(a), y: Math.sin(a) });

export function readTells(per, q) {
  const s = per.seen(q), s0 = per.seen(q, 0.1);
  if (!s) return null;
  const speed = Math.hypot(s.vel.x, s.vel.y);
  const acc = s0 ? { x: (s.vel.x - s0.vel.x) / 0.1, y: (s.vel.y - s0.vel.y) / 0.1 } : { x: 0, y: 0 };
  const lean = s.chest && s.hip ? { x: s.chest.x - s.hip.x, y: s.chest.y - s.hip.y } : { x: 0, y: 0 };
  const f = unit(s.hips), r = { x: -f.y, y: f.x };
  const ballLat = s.ball ? (s.ball.x - s.pos.x) * r.x + (s.ball.y - s.pos.y) * r.y : 0;
  return {
    s, speed, acc, accMag: Math.hypot(acc.x, acc.y), lean, leanMag: Math.hypot(lean.x, lean.y),
    hipsA: s.hips, shouldersA: s.shoulders, headA: s.head, ballLat,
    hasBall: !!s.ball, airborne: !s.grounded && s.z > 0.25,
    shooting: shootingMotion(s),
  };
}

// a shooting motion is visible: the ball held up above the shoulders, both hands on it, rising
export function shootingMotion(s) {
  const b = s.ball; if (!b) return 0;
  const hs = [s.hands[1], s.hands['-1']].filter(Boolean);
  const both = hs.length === 2 && hs.every((h) => Math.hypot(h.x - b.x, h.y - b.y, h.z - b.z) < 0.9);
  const high = (b.z - (s.z || 0)) - s.shoulderZ;                       // ball above the shoulders
  let k = 0;
  if (both && high > -0.4) k = Math.min(1, 0.5 + high * 0.6);
  if (k > 0 && (b.vz > 1 || s.vz > 1)) k = Math.min(1, k + 0.3);
  if (!s.grounded && high > 0) k = Math.max(k, 0.9);
  return k;
}

// the direction the defender believes the ball handler is about to go, and how sure it is
// (bite: def.bite - 0.4 disciplined ... 1.6 believes every fake)
export function intentOf(t, bite = 1) {
  if (!t) return { x: 0, y: 0, conf: 0 };
  let x = 0, y = 0;
  const add = (v, w) => { x += v.x * w; y += v.y * w; };
  // honest: where the mass goes
  if (t.speed > 0.5) add({ x: t.s.vel.x / t.speed, y: t.s.vel.y / t.speed }, Math.min(1.2, t.speed / 6));
  if (t.accMag > 4) add({ x: t.acc.x / t.accMag, y: t.acc.y / t.accMag }, Math.min(0.8, t.accMag / 40));
  // sellable: the head, the shoulders, the lean, the ball side (only if they point somewhere new)
  const sell = 0.45 * bite;
  const motion = Math.atan2(t.s.vel.y, t.s.vel.x);
  for (const a of [t.shouldersA, t.headA]) if (t.speed < 2 || Math.abs(wrap(a - motion)) > 0.5) add(unit(a), 0.15 * sell);
  if (t.leanMag > 0.12) add({ x: t.lean.x / t.leanMag, y: t.lean.y / t.leanMag }, Math.min(0.6, t.leanMag * 1.5) * sell);
  const l = Math.hypot(x, y);
  return l > 1e-3 ? { x: x / l, y: y / l, conf: Math.min(1, l) } : { x: 0, y: 0, conf: 0 };
}
