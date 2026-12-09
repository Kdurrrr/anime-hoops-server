// Commitment: how much a defender's body is already going somewhere, and what it costs to take it
// back. Read every substep from the body itself:
//   momentum  - speed along the current motion, relative to this athlete's run speed
//   lean      - the trunk leaning the same way (a defender who bit is leaning into it)
//   load      - weight on the outside foot (the push foot) vs caught on the inside one
// When the athlete suddenly wants to go the other way (a reversal of more than ~110 degrees) the
// committed body can't just stop: it gets an instability kick in the old direction, sized by the
// commitment and absorbed by balance, body control and strength. The existing balance system turns it
// into a graded outcome - a wobble, a stagger, an extra recovery step, and only at the extreme a fall:
// an ankle-breaker is what happens when a fake made the commitment big and the reversal sudden.
// Applies to anyone defending (human or AI); a ball handler's own reversals are moves and are not
// touched here.
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

export function commitUpdate(p, dir, dt) {
  const d = p.d, v = p.vel, sp = Math.hypot(v.x, v.y);
  const st = p.commit || (p.commit = { C: 0, hit: false, last: 0 });
  if (!p.grounded || p.down) { st.hit = false; return st; }
  if (sp < 2.5) { st.C *= Math.max(0, 1 - dt * 6); st.hit = false; return st; }
  const hx = v.x / sp, hy = v.y / sp;
  const leanAlong = ((p.lean?.x || 0) * hx + (p.lean?.y || 0) * hy) / (0.35 * d.kH);
  // the push foot: the planted foot on the trailing side of the motion carries the load when stopping;
  // with only the leading foot down the body is caught over it
  const planted = p.feet.filter((f) => f.planted);
  const behind = planted.some((f) => (f.x - p.pos.x) * hx + (f.y - p.pos.y) * hy < -0.15 * d.legScale);
  const caught = planted.length === 1 && !behind ? 1.25 : planted.length === 0 ? 1.4 : 1;
  const C = clamp((sp / d.runSpeed) * (0.55 + clamp(leanAlong, -0.3, 1)) * caught, 0, 1.8);
  st.C += (C - st.C) * Math.min(1, dt * 20);
  const wl = Math.hypot(dir.x, dir.y);
  const rev = wl > 0.1 ? -(dir.x * hx + dir.y * hy) / wl : 0;
  if (rev > 0.35 && !st.hit) {
    st.hit = true;
    // what absorbs it: balance and body control (and the strength to stop the body)
    const absorb = (0.5 + 0.8 * (d.balance ?? 0.6) + 0.4 * (d.bodyControl ?? 0.6)) * Math.sqrt(d.stability || 1);
    const amt = Math.max(0, st.C * rev - 0.5) * 0.85 / absorb;
    if (amt > 0.02) { p.addInstability(amt, { x: hx, y: hy }); st.last = amt; st.hits = (st.hits || 0) + 1; st.hitT = p.time; p.onCommitted?.(p, amt); }
  }
  if (rev < 0.1) st.hit = false;
  return st;
}
