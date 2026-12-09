// Body language for the people in the park. A pose never plays an animation: it returns
// intents for the shared rig (hand targets, seat, foot placement, lean, crouch, nod) and
// the IK does the rest, so the same few lines work for every body size and every seat.
import { fwd, rgt } from './rig.js';
import { FITNESS } from './world.js';

const rand = (a, b) => a + Math.random() * (b - a);
const pickW = (list) => { let s = list.reduce((a, x) => a + x[1], 0) * Math.random(); for (const [k, w] of list) { s -= w; if (s <= 0) return k; } return list[0][0]; };
const add = (a, f, k, r, m, z) => ({ x: a.x + f.x * k + r.x * m, y: a.y + f.y * k + r.y * m, z });

function cycleSub(npc, choices, minT = 4, maxT = 11) {
  npc.sub = npc.sub || { kind: null, t: 0, dur: 0 };
  npc.sub.t += npc._dt;
  if (!npc.sub.kind || npc.sub.t > npc.sub.dur || !choices.some(([k]) => k === npc.sub.kind)) npc.sub = { kind: pickW(choices), t: 0, dur: rand(minT, maxT) };
  return npc.sub.kind;
}

// Stretched out on a bench or along a tier (npc.lie, set by people.js): hips on the seat, the torso laid
// back toward the head end (the rig keeps it its own length, so the head rests a touch higher, as on an
// armrest or a rolled-up hoodie), knees up on a short bench or legs out on a long one, hands folded on the
// belly or behind the head. Lying back and sitting up again are the rig easing between the two poses.
function lying(npc, p, J, ov) {
  const L = npc.lie, k = p.d.kH || 1, h = L.h, a = Math.atan2(-h.y, -h.x), ff = fwd(a), fr = rgt(a), leg = p.d.thigh + p.d.shin;
  ov.sit = { x: L.x, y: L.y, z: L.z, a }; ov.lie = true; ov.crouch = 0; ov.nod = 0; ov.headAbs = a;
  ov.leanAbs = { x: h.x * 2.4 * k, y: h.y * 2.4 * k };
  ov.feet = L.knees
    ? { 1: add(L, ff, 1.2 * k, fr, 0.28, L.z), '-1': add(L, ff, 1.1 * k, fr, -0.28, L.z) }
    : { 1: add(L, ff, leg * 0.9, fr, 0.2, L.z + 0.22), '-1': add(L, ff, leg * 0.88, fr, -0.24, L.z + 0.22) };
  ov.kneeHint = { x: 0, y: 0, z: 1 };
  if (L.hands === 'head') {
    const hd = J.head;
    ov.hands = { 1: { x: hd.x + h.x * 0.2 + fr.x * 0.3, y: hd.y + h.y * 0.2 + fr.y * 0.3, z: hd.z + 0.05 }, '-1': { x: hd.x + h.x * 0.2 - fr.x * 0.3, y: hd.y + h.y * 0.2 - fr.y * 0.3, z: hd.z + 0.05 } };
  } else ov.hands = { 1: add(L, h, 0.75 * k, fr, 0.12, L.z + 0.85), '-1': add(L, h, 0.65 * k, fr, -0.12, L.z + 0.85) };
  return ov;
}

export function pose(npc, p, dt, crowd) {
  npc._dt = dt;
  const J = p.J, f = fwd(p.facing), r = rgt(p.facing), t = p.time || 0;
  const ov = { crouch: 0.06 };
  const exercising = npc.state === 'act' && npc.task?.kind === 'exercise' && (npc.spot?.kind === 'pullup' || npc.spot?.kind === 'bars');
  if (!exercising && p.grounded && p.z > 0) p.z = Math.max(0, p.z - dt * 4);
  if (!J.chest) return ov;
  const chestZ = J.chest.z, headZ = J.head.z, hipZ = J.hipC.z;

  // ------------------------------------------------ riding
  if (npc.vehicle === 'bike') {
    npc.ped = (npc.ped || 0) + Math.hypot(p.vel.x, p.vel.y) * dt * 1.15;
    ov.ride = { z: 2.75 }; ov.lean = { f: 0.4, r: 0 }; ov.crouch = 0;
    ov.feet = {};
    for (const s of [-1, 1]) { const a = npc.ped + (s > 0 ? 0 : Math.PI); ov.feet[s] = add(p.pos, f, Math.cos(a) * 0.5, r, s * 0.34, 1.1 + Math.sin(a) * 0.5); }
    ov.hands = { 1: add(p.pos, f, 1.25, r, 0.55, 3.5), '-1': add(p.pos, f, 1.25, r, -0.55, 3.5) };
    return ov;
  }
  if (npc.vehicle === 'skate') {
    npc.pushT = ((npc.pushT || 0) + dt) % 2.4;
    const pushing = npc.pushT < 0.55 && Math.hypot(p.vel.x, p.vel.y) > 3;
    ov.crouch = 0.35; ov.lean = { f: 0.12, r: 0.1 };
    ov.feet = { 1: add(p.pos, f, 0.6, r, 0.08, 0.32), '-1': pushing ? add(p.pos, f, -0.3 - Math.sin(npc.pushT * 6) * 0.6, r, -0.6, 0) : add(p.pos, f, -0.55, r, -0.05, 0.32) };
    ov.hands = { 1: add(J.sh[1], f, 0.2, r, 0.7, hipZ + 0.8), '-1': add(J.sh[-1], f, -0.2, r, -0.7, hipZ + 0.6) };
    return ov;
  }

  // ------------------------------------------------ reactions (override whatever they were doing with their arms)
  const seat = npc.state === 'act' && npc.spot?.seatZ != null ? npc.spot : null;
  if (seat) {
    const sf = fwd(seat.a), sr = rgt(seat.a);
    ov.sit = { x: seat.x, y: seat.y, z: seat.seatZ, a: seat.a };
    ov.feet = { 1: add(seat, sf, 1.35, sr, 0.42), '-1': add(seat, sf, 1.35, sr, -0.42) };
    if (npc.lie) return lying(npc, p, J, ov);          // (stretched out: asleep or soaking up the sun - no reactions)
  }
  const R = npc.react && npc.react.delay <= 0 ? npc.react : null;
  if (R) {
    const u = R.t / R.dur;
    switch (R.kind) {
      case 'bumped': {
        const dx = p.pos.x - (R.from?.x ?? p.pos.x), dy = p.pos.y - (R.from?.y ?? p.pos.y), d = Math.hypot(dx, dy) || 1;
        ov.lean = { f: -0.15, r: 0 }; ov.crouch = 0.3 * (1 - u);
        ov.hands = { 1: add(J.chest, f, 0.6, r, 0.45, chestZ + 0.2), '-1': add(J.chest, f, 0.6, r, -0.45, chestZ + 0.2) };
        void dx; void dy; void d;
        return ov;
      }
      case 'clap': { const s = 0.06 + Math.abs(Math.sin(t * 15)) * 0.28; ov.hands = { 1: add(J.chest, f, 0.75, r, s, chestZ + 0.1), '-1': add(J.chest, f, 0.75, r, -s, chestZ + 0.1) }; return ov; }
      case 'cheer': { const pump = Math.sin(t * 10) * 0.25; ov.hands = { 1: add(J.sh[1], f, 0.2, r, 0.35, headZ + 1.3 + pump), '-1': add(J.sh[-1], f, 0.2, r, -0.35, headZ + 1.3 - pump) }; ov.lean = { f: -0.1, r: 0 }; return ov; }
      case 'ooh': ov.hands = { 1: add(J.head, f, -0.1, r, 0.55, headZ + 0.25), '-1': add(J.head, f, -0.1, r, -0.55, headZ + 0.25) }; ov.lean = { f: -0.25, r: 0 }; return ov;
      case 'groan': ov.hands = { 1: add(J.head, f, 0.2, r, 0.45, headZ + 0.35), '-1': add(J.head, f, 0.2, r, -0.45, headZ + 0.35) }; ov.nod = 0.6; return ov;
      case 'shrug': ov.hands = { 1: add(J.hipC, f, 0.5, r, 0.9, hipZ + 0.7), '-1': add(J.hipC, f, 0.5, r, -0.9, hipZ + 0.7) }; return ov;
      case 'point': ov.hands = { 1: add(J.sh[1], f, 2, r, 0.3, J.sh[1].z + 0.4) }; return ov;
      case 'film': ov.hands = { 1: add(J.head, f, 0.95, r, 0.15, headZ), '-1': add(J.head, f, 0.95, r, -0.15, headZ) }; npc.filming = true; return ov;
      case 'throw': ov.hands = { 1: add(J.chest, f, 1.6, r, 0.3, chestZ + 0.4), '-1': add(J.chest, f, 1.6, r, -0.3, chestZ + 0.4) }; ov.lean = { f: 0.3, r: 0 }; return ov;
    }
  }
  npc.filming = false;
  if (npc.fetch) {
    if (npc.fetch.stage === 'hold') ov.hands = { 1: add(J.chest, f, 0.55, r, 0.4, chestZ - 0.1), '-1': add(J.chest, f, 0.55, r, -0.4, chestZ - 0.1) };
    else if (Math.hypot(npc.fetch.ball.x - p.pos.x, npc.fetch.ball.y - p.pos.y) < 2.5) { ov.crouch = 0.7; ov.lean = { f: 0.4, r: 0 }; }
    return ov;
  }

  // ------------------------------------------------ activities
  const item = p.look.item;
  const phoneHands = () => ({ 1: add(J.chest, f, 0.65, r, 0.12, chestZ - 0.35), '-1': add(J.chest, f, 0.6, r, -0.12, chestZ - 0.4) });
  const sip = (s = 1) => (Math.sin(t * 0.9 + npc.id) > 0.85 ? add(J.head, f, 0.35, r, s * 0.1, headZ - 0.25) : add(J.chest, f, 0.45, r, s * 0.25, chestZ - 0.45));
  if (npc.state === 'act') {
    const kind = npc.task?.kind;
    if (seat) {
      const sf = fwd(seat.a), sr = rgt(seat.a);
      const choices = [['upright', 2], ['leanFwd', kind === 'watch' ? 3 : 1], ['crossLegs', 1.5], ['leanBack', 1.5]];
      if (item === 'phone' || kind !== 'watch') choices.push(['phone', kind === 'watch' ? 0.8 : 2.5]);
      if (item === 'cup') choices.push(['drink', 2]);
      if (kind === 'talk' || npc.group) choices.push(['chat', 2.5]);
      // (hoopers waiting on the bench lace up; anyone with a towel drapes it round their neck and gets their breath back)
      const hooper = npc.kind === 'hooper' || npc.role === 'player' || kind === 'waitNext';
      choices.push(['tieShoes', hooper ? 1.2 : 0.25]);
      if (item === 'towel') choices.push(['towel', 2.5]);
      const sub = cycleSub(npc, choices);
      const knee = (s) => add(seat, sf, 1.0, sr, s * 0.42, seat.seatZ + 0.55);
      if (sub === 'upright') ov.hands = { 1: knee(1), '-1': knee(-1) };
      if (sub === 'leanFwd') { ov.lean = { f: 0.5, r: 0 }; ov.hands = { 1: add(knee(1), sf, 0.15, sr, -0.2, seat.seatZ + 0.75), '-1': add(knee(-1), sf, 0.15, sr, 0.2, seat.seatZ + 0.75) }; }
      if (sub === 'leanBack') { ov.lean = { f: -0.3, r: 0 }; ov.hands = { 1: add(seat, sf, -0.5, sr, 0.7, seat.seatZ + 0.15), '-1': add(seat, sf, -0.5, sr, -0.7, seat.seatZ + 0.15) }; }
      if (sub === 'crossLegs') { ov.feet[1] = add(seat, sf, 1.0, sr, -0.25, seat.seatZ + 0.75); ov.hands = { 1: knee(-1), '-1': knee(-1) }; }
      if (sub === 'phone') { ov.hands = phoneHands(); ov.nod = 0.7; npc.usingPhone = true; } else npc.usingPhone = false;
      if (sub === 'drink') ov.hands = { 1: sip(1), '-1': knee(-1) };
      if (sub === 'chat') ov.hands = { 1: add(J.chest, f, 0.6 + Math.sin(t * 3 + npc.id) * 0.2, r, 0.35, chestZ - 0.3 + Math.sin(t * 4.3) * 0.15), '-1': knee(-1) };
      if (sub === 'tieShoes') {
        // one foot up on the front edge of the seat, knee up, both hands at the laces, pulling them tight
        const s = npc.id % 2 ? 1 : -1, w = Math.sin(t * 9 + npc.id) * 0.05;
        ov.feet[s] = add(seat, sf, 0.7, sr, s * 0.5, seat.seatZ);
        const lace = add(seat, sf, 0.78, sr, s * 0.46, seat.seatZ + 0.4);
        ov.hands = { 1: add(lace, sf, 0, sr, 0.12 + w, lace.z + Math.abs(w)), '-1': add(lace, sf, 0, sr, -0.12 - w, lace.z) };
        ov.lean = { f: 0.55, r: s * 0.15 }; ov.nod = 0.8;
      }
      if (sub === 'towel') {
        ov.hands = { 1: add(J.chest, f, 0.35, r, 0.22, chestZ + 0.15), '-1': add(J.chest, f, 0.35, r, -0.22, chestZ + 0.15) };
        ov.lean = { f: 0.35, r: 0 }; ov.nod = 0.45 + 0.15 * Math.sin(t * 2.2);
      }
      return ov;
    }
    if (kind === 'watch' || kind === 'shelter' || kind === 'talk' || kind === 'look') {
      const choices = [['crossed', 2], ['hips', 1.5], ['behind', 1]];
      if (npc.spot?.kind === 'rail') choices.push(['rail', 4]);
      if (item === 'phone') choices.push(['phone', kind === 'watch' ? 0.7 : 2]);
      if (item === 'cup') choices.push(['drink', 2]);
      if (kind === 'talk') choices.push(['gesture', 4]);
      if (kind === 'look') choices.push(['shade', 2]);
      const sub = cycleSub(npc, choices, 3, 9);
      if (sub === 'rail') { ov.lean = { f: 0.35, r: 0 }; ov.hands = { 1: add(p.pos, f, 1.0, r, 0.5, 3.3), '-1': add(p.pos, f, 1.0, r, -0.5, 3.3) }; ov.crouch = 0.1; }
      if (sub === 'crossed') ov.hands = { 1: add(J.chest, f, 0.4, r, -0.28, chestZ - 0.2), '-1': add(J.chest, f, 0.42, r, 0.28, chestZ - 0.15) };
      if (sub === 'hips') ov.hands = { 1: add(J.hipC, f, 0.05, r, 0.75, hipZ + 0.2), '-1': add(J.hipC, f, 0.05, r, -0.75, hipZ + 0.2) };
      if (sub === 'behind') ov.hands = { 1: add(J.hipC, f, -0.45, r, 0.2, hipZ + 0.1), '-1': add(J.hipC, f, -0.45, r, -0.2, hipZ + 0.1) };
      if (sub === 'phone') { ov.hands = phoneHands(); ov.nod = 0.7; }
      if (sub === 'drink') ov.hands = { 1: sip(1) };
      if (sub === 'shade') ov.hands = { 1: add(J.head, f, 0.4, r, 0.05, headZ + 0.2) };
      if (sub === 'gesture') ov.hands = { 1: add(J.chest, f, 0.6 + Math.sin(t * 3 + npc.id) * 0.25, r, 0.4, chestZ - 0.2 + Math.sin(t * 4.7) * 0.2), '-1': add(J.hipC, f, 0.1, r, -0.7, hipZ + 0.2) };
      if (crowd.hype > 0.5 && kind === 'watch' && Math.sin(t * 0.8 + npc.id) > 0.6) ov.lean = { f: 0.3, r: 0 };   // leaning in
      ov.facingAbs = npc.spot?.a;
      return ov;
    }
    if (kind === 'photo') {
      const kneel = Math.sin(t * 0.3 + npc.id) > 0.6;
      ov.crouch = kneel ? 0.75 : 0.05;
      ov.hands = { 1: add(J.head, f, 0.75, r, 0.18, headZ - 0.05), '-1': add(J.head, f, 0.75, r, -0.18, headZ - 0.05) };
      ov.facingAbs = (npc.spot?.a ?? p.facing) + Math.sin(t * 0.4 + npc.id) * 0.6;
      return ov;
    }
    if (kind === 'buy') { ov.hands = { 1: add(p.pos, f, 1.0, r, 0.3, 3.5), '-1': add(p.pos, f, 0.9, r, -0.35, 3.4) }; ov.facingAbs = Math.PI; return ov; }
    // putting your things down on a bench or the floor, or picking them up (population/embody.js stashes):
    // bend, both hands down to the seat (or the ground), and back up
    if (kind === 'drop' || kind === 'pickup') {
      const tg = npc.task.at || p.pos, low = (tg.z ?? 0) + 0.25, u = Math.min(1, npc.t / Math.max(0.3, npc.task.dur)), dip = Math.sin(u * Math.PI);
      ov.crouch = (tg.z ?? 0) > 1 ? 0.25 * dip : 0.7 * dip; ov.lean = { f: 0.55 * dip, r: 0 }; ov.nod = 0.4 * dip;
      ov.hands = { 1: add(tg, f, 0, r, 0.22, low + (1 - dip) * 2.2), '-1': add(tg, f, 0, r, -0.22, low + (1 - dip) * 2.2) };
      if (npc.task.at) ov.facingAbs = Math.atan2(tg.y - p.pos.y, tg.x - p.pos.x);
      return ov;
    }
    if (kind === 'beach') {
      const sub = cycleSub(npc, [['stand', 1], ['sitSand', 2]], 10, 30);
      if (sub === 'sitSand' && npc.spot) {
        const sf = fwd(npc.spot.a), sr = rgt(npc.spot.a);
        ov.sit = { x: npc.spot.x, y: npc.spot.y, z: 0.2, a: npc.spot.a };
        ov.feet = { 1: add(npc.spot, sf, 1.6, sr, 0.45), '-1': add(npc.spot, sf, 1.5, sr, -0.45) };
        ov.hands = { 1: add(npc.spot, sf, -0.6, sr, 0.7, 0.25), '-1': add(npc.spot, sf, -0.6, sr, -0.7, 0.25) };
        ov.lean = { f: -0.35, r: 0 };
      } else ov.hands = { 1: add(J.hipC, f, 0.05, r, 0.75, hipZ + 0.2), '-1': add(J.hipC, f, 0.05, r, -0.75, hipZ + 0.2) };
      ov.facingAbs = npc.spot?.a;
      return ov;
    }
    if (kind === 'exercise') {
      const s = npc.spot;
      if (s?.kind === 'pullup') {
        const up = 0.5 + 0.5 * Math.sin(t * 2.3);
        p.z = 0.4 + up * 1.2; p.grounded = true;
        ov.hands = { 1: { x: s.x + 0.75, y: FITNESS.pullup[1], z: 8 }, '-1': { x: s.x - 0.75, y: FITNESS.pullup[1], z: 8 } };
        ov.crouch = 0.25; ov.facingAbs = s.a; return ov;
      }
      if (s?.kind === 'bars') {
        const up = 0.5 + 0.5 * Math.sin(t * 2.6);
        p.z = 0.3 + up * 0.7; p.grounded = true;
        ov.hands = { 1: { x: s.x, y: FITNESS.bars[1] + 1.6, z: 3.5 }, '-1': { x: s.x, y: FITNESS.bars[1], z: 3.5 } };
        ov.crouch = 0.6; ov.facingAbs = s.a; return ov;
      }
      const sub = cycleSub(npc, [['reach', 1], ['side', 1], ['toes', 1], ['quad', 1]], 3, 5);
      if (sub === 'reach') ov.hands = { 1: add(J.sh[1], f, 0.1, r, 0.15, headZ + 1.4), '-1': add(J.sh[-1], f, 0.1, r, -0.15, headZ + 1.4) };
      if (sub === 'side') { const s2 = Math.sin(t * 0.8) > 0 ? 1 : -1; ov.lean = { f: 0, r: s2 * 0.45 }; ov.hands = { [-s2]: add(J.sh[-s2], f, 0, r, s2 * 0.6, headZ + 1.1) }; }
      if (sub === 'toes') { ov.crouch = 0.35; ov.lean = { f: 0.75, r: 0 }; ov.hands = { 1: add(p.pos, f, 0.45, r, 0.25, 0.5), '-1': add(p.pos, f, 0.45, r, -0.25, 0.5) }; }
      if (sub === 'quad') { ov.feet = { 1: add(p.pos, f, -0.75, r, 0.35, 1.9) }; ov.hands = { 1: add(p.pos, f, -0.7, r, 0.45, 2.1) }; }
      ov.facingAbs = s?.a; return ov;
    }
    return ov;
  }

  // ------------------------------------------------ walking with things in hand
  const spd = Math.hypot(p.vel.x, p.vel.y);
  if (npc.kind === 'jogger') ov.crouch = 0.18;
  if (npc.dog) ov.hands = { [npc.dogHand || 1]: add(J.hipC, f, 0.55, r, (npc.dogHand || 1) * 0.45, hipZ + 0.05) };
  if (item === 'phone' && npc.texting !== false && (npc.texting = npc.texting ?? Math.random() < 0.5)) { ov.hands = phoneHands(); ov.nod = 0.6; }
  if (item === 'cup') ov.hands = { ...(ov.hands || {}), 1: sip(1) };
  if (item === 'board') ov.hands = { ...(ov.hands || {}), 1: add(J.hipC, f, 0.1, r, 0.75, hipZ + 0.3) };
  if (item === 'bag') ov.hands = { ...(ov.hands || {}), 1: add(J.sh[1], f, 0.15, r, 0.05, chestZ - 0.1) };
  if (item === 'camera' && spd < 1) ov.hands = { 1: add(J.head, f, 0.75, r, 0.18, headZ - 0.05), '-1': add(J.head, f, 0.75, r, -0.18, headZ - 0.05) };
  return ov;
}
