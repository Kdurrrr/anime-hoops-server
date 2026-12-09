// Defensive moves: rig moves (one system owns the body at a time) that a defender starts without the
// ball. They only add intent - where a hand goes, how the trunk leans, how much the legs can still do -
// and contact/hands.js decides what any hand actually touches.
//
// swipe: a quick reach at the ball with the hand on its side, through where the defender believes the
// ball will be. The arm moves at the athlete's own swipe speed (def.swipe), aimed with def.steal (a
// better technician aims at the ball, a poor one at roughly where it was). Reaching commits the body:
// the trunk leans in and the legs give up most of their drive for the move, and a reach that comes up
// empty leaves the defender a little off balance - spamming swipes gets a defender beaten.
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

export const DEF_MOVES = {
  swipe: {
    def: true,
    dur: 0.34,
    start(p, m) {
      const J = p.J, T = p.input?.def?.ball || p.input?.def?.handler;
      if (!J?.sh || !T) { m.t = m.dur; return; }
      const r = { x: -Math.sin(p.torsoAng), y: Math.cos(p.torsoAng) };
      m.side = (T.x - J.hipC.x) * r.x + (T.y - J.hipC.y) * r.y >= 0 ? 1 : -1;
      // aim: where the ball is believed to be, a beat ahead along its motion (better technique, better aim)
      const sk = p.d.def?.steal ?? 0.6, err = (1 - sk) * 0.9;
      const g = () => (p.rng() + p.rng() - 1) * err;
      const lead = 0.08 + 0.06 * sk;
      // (and when: a dribbled ball is somewhere else vertically by the time a hand gets there - the technician
      // reaches for the point it comes up to beside the hip, the novice at wherever it was)
      const zMeet = 2.4 * (p.d.kH || 1);
      m.aim = { x: T.x + (T.vx || 0) * lead + g(), y: T.y + (T.vy || 0) * lead + g(), z: clamp((T.z ?? 2.5) + (zMeet - (T.z ?? 2.5)) * (0.25 + 0.6 * sk) + g() * 0.5, 0.8, J.sh[m.side].z + 0.6) };
      // the hand can't go further than the arm (and a little lean) - from where the shoulder WILL be: the
      // reach bends the body (crouch, a lean toward the ball, below), which lowers and carries the shoulder
      // forward; clipping to the upright shoulder left every reach at a waist-high dribble short (realism-02)
      const sh0 = J.sh[m.side], tx = m.aim.x - sh0.x, ty = m.aim.y - sh0.y, th = Math.hypot(tx, ty) || 1, kH = p.d.kH || 1;
      const sh = { x: sh0.x + (tx / th) * 0.22 * kH, y: sh0.y + (ty / th) * 0.22 * kH, z: sh0.z - 0.5 * kH };
      const dx = m.aim.x - sh.x, dy = m.aim.y - sh.y, dz = m.aim.z - sh.z, L = Math.hypot(dx, dy, dz) || 1;
      const reach = p.d.armLen * 1.02 + 0.25;
      m.end = L > reach ? { x: sh.x + (dx / L) * reach, y: sh.y + (dy / L) * reach, z: sh.z + (dz / L) * reach } : m.aim;
      // through the ball: carry the hand a little past it, across the body
      m.thru = { x: m.end.x + (dx / L) * 0.35 - r.x * m.side * 0.35, y: m.end.y + (dy / L) * 0.35 - r.y * m.side * 0.35, z: m.end.z - 0.2 };
      const h0 = J.hand?.[m.side] || { x: sh.x, y: sh.y, z: sh.z - 0.7 };
      m.from = { x: h0.x, y: h0.y, z: h0.z };
      m.touched = false;
      p.onSwipe?.(p, m);
    },
    update(p, u, m) {
      if (!m.end) return { done: true };
      // the reach out (fast), through the ball, then back
      const k = u < 0.45 ? u / 0.45 : u < 0.7 ? 1 + (u - 0.45) / 0.25 : 2;
      const P = k <= 1 ? lerp3(m.from, m.end, ease(k)) : k <= 2 ? lerp3(m.end, m.thru, k - 1) : m.thru;
      const back = u > 0.7 ? (u - 0.7) / 0.3 : 0;
      const hand = back > 0 ? lerp3(m.thru, { x: p.J.sh[m.side].x, y: p.J.sh[m.side].y, z: p.J.sh[m.side].z - 0.8 }, back) : P;
      const dir = Math.atan2(m.end.y - p.pos.y, m.end.x - p.pos.x), bf = p.bodyFacing;
      const lf = Math.cos(dir - bf) * 0.22 * (1 - back), lr = Math.sin(dir - bf) * 0.22 * (1 - back);
      return { hands: { [m.side]: hand }, handK: 60, lean: { f: lf, r: lr }, speedMul: 0.55 + 0.35 * back, crouch: 0.55 };
    },
    end(p, m) {
      // came up empty: the reach pulled the body forward (worse for an undisciplined, all-in reach)
      if (m.end && !m.touched) p.addInstability(0.12 + 0.12 * Math.max(0, p.d.def?.gambleK ?? 0.3), { x: m.end.x - p.pos.x, y: m.end.y - p.pos.y });
    },
  },
};
const ease = (x) => 1 - (1 - x) * (1 - x);
function lerp3(a, b, t) { return { x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t, z: a.z + (b.z - a.z) * t }; }
