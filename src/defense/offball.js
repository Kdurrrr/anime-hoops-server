// The defensive stance and arms: how a defender's body looks and is held when it isn't doing a move.
// Driven by the defense intent on the input object (input.def), which the controller fills - the human
// controller from what is on screen, the AI from what it perceives:
//   { handler: {x,y}, ball: {x,y,z} | null, handsUp: 0..1, onBall: bool, walled: bool }
// Context shapes it (all scaled by the athlete's own stance capability, def.stanceDrop / defStance):
//   - far from the ball handler: upright and loose, hands relaxed
//   - on the ball: hips down, feet wide, the ball-side hand low and out toward the ball (to poke or
//     deflect), the other hand up and out (a shot / pass lane)
//   - a shooter in range: that off hand goes higher
//   - walled up in the paint / contesting (handsUp): both arms straight up (verticality)
//   - running (turned and sprinting): no pose at all - the normal running arms pump
// A hand never reaches THROUGH the handler's body for the ball: a ball on the far side of their torso
// is reached for only as far as the near side of their body (contact/hands.js decides what touches).
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

export function defensePose(p, def, dt) {
  const d = p.d, J = p.J;
  if (!J?.hipC || !def?.handler) return {};
  const sp = Math.hypot(p.vel.x, p.vel.y);
  // sprinting after the play: let the arms pump
  if (sp > d.runSpeed * 0.85 && p.input?.faceAt == null) return {};
  // boxing out (def.boxOut: the man behind): sit down low and wide, elbows out and forearms up to take
  // up space, the seat back into them - the body contact does the rest (a low, set base is heavier)
  if (def.boxOut) {
    const ta = p.torsoAng, f = { x: Math.cos(ta), y: Math.sin(ta) }, r = { x: -f.y, y: f.x }, shZ = J.sh[1].z, w = d.armLen;
    const hands = {};
    for (const s of [-1, 1]) hands[s] = { x: J.sh[s].x + r.x * s * w * 0.62 + f.x * w * 0.3, y: J.sh[s].y + r.y * s * w * 0.62 + f.y * w * 0.3, z: shZ + w * 0.18 };
    return { crouch: clamp(0.5 * ((d.def?.stanceDrop ?? 0.42) / (0.42 * d.kH)), 0.3, 0.7), stanceWide: 0.22 * d.hipScale, hands, handK: 14, lean: { f: -0.1, r: 0 }, wideArms: 0.45 * (d.armScale ?? 1) };
  }
  const H = def.handler, dx = H.x - p.pos.x, dy = H.y - p.pos.y, dist = Math.hypot(dx, dy) || 1;
  const close = clamp((11 - dist) / 6, 0, 1);                       // 1 within ~5 ft, 0 beyond 11
  const drop = (d.def?.stanceDrop ?? 0.42) / (0.42 * d.kH);          // 1 = the baseline athlete's stance
  const crouch = clamp(0.22 + (0.38 * drop) * close + (def.walled ? 0.08 : 0), 0, 0.92);
  const ov = { crouch, stanceWide: 0.16 * d.hipScale * close * (0.8 + 0.4 * drop) };
  if (close < 0.15 && !(def.handsUp > 0)) return ov;
  // hands, in the frame of the torso
  const ta = p.torsoAng, f = { x: Math.cos(ta), y: Math.sin(ta) }, r = { x: -f.y, y: f.x };
  const reach = d.armLen, shZ = J.sh[1].z;
  const hands = {};
  const up = clamp(def.handsUp || 0, 0, 1);
  if (up > 0.5 && def.block) {
    // going for the block: the hand nearer the ball reaches for it, arm straight (as far as it goes),
    // the other one straight up beside it
    const B = def.block, side = (B.x - J.hipC.x) * r.x + (B.y - J.hipC.y) * r.y >= 0 ? 1 : -1, S = J.sh[side];
    const dx = B.x - S.x, dy = B.y - S.y, dz = B.z - S.z, L = Math.hypot(dx, dy, dz) || 1, k = Math.min(1, (reach * 1.0) / L);
    hands[side] = { x: S.x + dx * k, y: S.y + dy * k, z: S.z + dz * k };
    hands[-side] = { x: J.sh[-side].x + f.x * 0.3, y: J.sh[-side].y + f.y * 0.3, z: shZ + reach * 0.95 };
    ov.hands = hands; ov.handK = 45;
    return ov;
  } else if (up > 0.5) {
    // verticality: both arms straight up, a touch forward
    for (const s of [-1, 1]) hands[s] = { x: J.sh[s].x + f.x * 0.25 + r.x * s * 0.08, y: J.sh[s].y + f.y * 0.25 + r.y * s * 0.08, z: shZ + reach * 0.97 };
  } else {
    // which side the ball is on (from the defender's view)
    const B = def.ball || { x: H.x, y: H.y, z: 3 };
    const side = (B.x - J.hipC.x) * r.x + (B.y - J.hipC.y) * r.y >= 0 ? 1 : -1;
    // the ball hand: low and out toward the ball - but no further than the near side of their body
    let bx = B.x - J.sh[side].x, by = B.y - J.sh[side].y;
    const bd = Math.hypot(bx, by) || 1;
    const nearSide = Math.max(0.4, dist - 0.75);                        // (their torso is ~0.75 ft deep)
    const along = Math.min(bd, reach * 0.65, nearSide);         // (traces the ball; a full reach is a swipe)
    bx = (bx / bd) * along; by = (by / bd) * along;
    hands[side] = { x: J.sh[side].x + bx, y: J.sh[side].y + by, z: clamp(B.z, J.hipC.z - 0.25, J.chest.z) };
    // the other hand: up and out; higher against a shooter in range (and when told to get it up)
    const shooter = def.shooterThreat ?? 0;
    const hz = shZ + reach * (0.2 + 0.55 * Math.max(shooter, up * 2));
    hands[-side] = { x: J.sh[-side].x + f.x * 0.45 + r.x * -side * 0.55, y: J.sh[-side].y + f.y * 0.45 + r.y * -side * 0.55, z: hz };
  }
  // a hand on the man (def.handCheck): the off hand goes to the ball handler's near hip
  if (def.handCheck && up <= 0.5) {
    const C = def.handCheck, B = def.ball || C, side = (B.x - J.hipC.x) * r.x + (B.y - J.hipC.y) * r.y >= 0 ? 1 : -1;
    const dx = C.x - p.pos.x, dy = C.y - p.pos.y, dl = Math.hypot(dx, dy) || 1;
    hands[-side] = { x: C.x - (dx / dl) * 0.45, y: C.y - (dy / dl) * 0.45, z: J.hipC.z + 0.1 };
  }
  ov.hands = hands; ov.handK = 16;
  // the chest stays over the toes, leaning a little toward the man - and into whatever the defender
  // believes is coming (def.lean: a biting defender's weight goes with the fake)
  const bf = { x: Math.cos(p.bodyFacing), y: Math.sin(p.bodyFacing) }, br = { x: -bf.y, y: bf.x };
  const L = def.lean || { x: 0, y: 0 };
  ov.lean = { f: 0.06 * close + (L.x * bf.x + L.y * bf.y), r: L.x * br.x + L.y * br.y };
  return ov;
}
