// Discrete ball actions on top of the physical body (rig.js) and ball (ballctl.js): the toss. It
// only adds intent (gather targets, hand targets); momentum, feet, balance and IK do the rest.
// Shots live in shoot/ (controller + techniques), dribble moves in dribble/ (templates + brain).
const fwd = (a) => ({ x: Math.cos(a), y: Math.sin(a) });
const rgt = (a) => ({ x: -Math.sin(a), y: Math.cos(a) });

export const MOVES = {
  // Throw the ball away (a chest pass to nobody) so it rolls loose into the park.
  toss: {
    dur: 0.36,
    start(p) { p.dr.phase = 'gather'; },
    update(p, u, m) {
      const f = fwd(p.facing);
      if (!m.released && u > 0.45) { m.released = true; p.onToss?.(p); }
      if (!m.released) return { gather: { x: p.pos.x + f.x * (0.5 - u * 0.4), y: p.pos.y + f.y * (0.5 - u * 0.4), z: p.z + p.d.chestZ - 0.2 }, speedMul: 0.5, lean: { f: -0.15, r: 0 } };
      const r = rgt(p.facing), z = p.z + p.d.chestZ;
      return { hands: { 1: { x: p.pos.x + f.x * 1.6 + r.x * 0.3, y: p.pos.y + f.y * 1.6 + r.y * 0.3, z }, '-1': { x: p.pos.x + f.x * 1.6 - r.x * 0.3, y: p.pos.y + f.y * 1.6 - r.y * 0.3, z } }, lean: { f: 0.3, r: 0 }, speedMul: 0.6 };
    },
  },
};

// A pass to a spot (a check-up, giving the ball back, a ball handed over): the ball comes into the
// chest, the arms extend toward the target and it leaves the hands at about u = 0.45 (game/wire.js
// launches it on a real arc to the target's chest).
MOVES.pass = {
  dur: 0.32,
  start(p, m) { p.dr.phase = 'gather'; m.to = p.passTarget || { x: p.pos.x + Math.cos(p.facing) * 8, y: p.pos.y + Math.sin(p.facing) * 8, z: 4 }; },
  update(p, u, m) {
    const a = Math.atan2(m.to.y - p.pos.y, m.to.x - p.pos.x), f = fwd(a), r = rgt(a);
    if (!m.released && u > 0.45) { m.released = true; p.onPass?.(p, m.to); }
    if (!m.released) return { gather: { x: p.pos.x + f.x * (0.55 - u * 0.3), y: p.pos.y + f.y * (0.55 - u * 0.3), z: p.z + p.d.chestZ - 0.15 }, facingAbs: a, speedMul: 0.6, lean: { f: -0.06, r: 0 } };
    const z = p.z + p.d.chestZ - 0.1;
    return { hands: { 1: { x: p.pos.x + f.x * 1.5 + r.x * 0.25, y: p.pos.y + f.y * 1.5 + r.y * 0.25, z }, '-1': { x: p.pos.x + f.x * 1.5 - r.x * 0.25, y: p.pos.y + f.y * 1.5 - r.y * 0.25, z } }, facingAbs: a, lean: { f: 0.12, r: 0 }, speedMul: 0.7 };
  },
};

// The pump fake (F on the floor with the ball): the ball goes up to where a shot would set, the
// shoulders and eyes go up with it, the legs start to extend - everything a shot shows, except the
// jump - and comes back down. Sold harder by an athlete who sells moves well (mv.sell). K during the
// fake cuts it short and goes up for real (the shot starts from the ball already in both hands).
MOVES.pumpFake = {
  dur: 0.42,
  // (controls-03: pump-faking out of a live dribble picks the ball up - for the keyboard's player it stays in the
  // hands afterwards, dribbling again would be a double dribble; the AI's footwork stays its own business)
  start(p, m) { if (p.dr.phase !== 'gather' && p.input?.chooseShot) p.pickedUp = true; p.dr.phase = 'gather'; m.sell = p.d.moves?.inout?.sell ?? 1; p.onPumpFake?.(p); },
  update(p, u, m) {
    if (p.sc?.pending) return { done: true };                     // K: go up for real
    const J = p.J, f = fwd(p.torsoAng), k = p.d.armScale;
    const up = u < 0.45 ? Math.sin((u / 0.45) * Math.PI / 2) : Math.cos(((u - 0.45) / 0.55) * Math.PI / 2);
    const hi = { x: J.head.x + f.x * 0.25 * k, y: J.head.y + f.y * 0.25 * k, z: J.head.z + (0.15 + 0.35 * m.sell) * k };
    const lo = { x: J.chest.x + f.x * 0.7 * k, y: J.chest.y + f.y * 0.7 * k, z: J.chest.z - 0.2 * k };
    const g = { x: lo.x + (hi.x - lo.x) * up, y: lo.y + (hi.y - lo.y) * up, z: lo.z + (hi.z - lo.z) * up };
    return { gather: g, crouch: 0.45 - 0.25 * up * m.sell, lean: { f: -0.06 * up, r: 0 }, speedMul: 0.25 };
  },
};

// The jab step (J holding the ball - controls-03): the free foot stabs out toward where you point (WASD; nothing
// held: at your man, or the rim), the pivot foot stays planted (legal footwork: handle/footwork.js), and the
// shoulders, eyes and ball go with it for a beat - what a defender reads as the drive starting (ai/features.js
// readTells: lean, shoulders, head, the ball's side). Then the foot comes back. J again early in it makes it a
// rocker step: back from the jab and up into a shot look (the ball rises toward the set point). WASD toward
// the jab right after it goes (jab and go: dribble/brain.js idle). How far it sells: the hesitation's sell
// rating and the athlete's move speed, through the capabilities (fatigue lowers both).
const JAB_OUT = 0.32, JAB_HOLD = 0.58;
MOVES.jab = {
  dur: 0.46,
  start(p, m) {
    const d = p.input?.dir, opp = p.world?.athletes?.find((a) => a !== p && (a.scene ?? null) === (p.scene ?? null) && Math.hypot(a.pos.x - p.pos.x, a.pos.y - p.pos.y) < 14);
    const tgt = d && (d.x || d.y) ? Math.atan2(d.y, d.x) : opp ? Math.atan2(opp.pos.y - p.pos.y, opp.pos.x - p.pos.x) : p.bodyFacing;
    const rel = Math.atan2(Math.sin(tgt - p.bodyFacing), Math.cos(tgt - p.bodyFacing));
    m.ang = tgt; m.f = Math.cos(rel); m.r = Math.sin(rel);
    const fw = p.fw, piv = fw?.pivot ?? null;
    m.free = piv != null ? -piv : m.r >= 0 ? 1 : -1;               // (the foot on the jab's side, unless it's the pivot)
    m.pivot = -m.free;
    m.sell = (p.d.moves?.hesitation?.sell ?? 1) * Math.min(1, p.d.moveSpeed ?? 1);
    p.dr.phase = 'gather';
    p.lastFake = { name: 'jab', t: p.time, side: Math.sign(m.r) || 0 };
    p.jabAt = { t: p.time, ang: tgt };
  },
  update(p, u, m) {
    const kA = p.d.armScale ?? 1, f = fwd(p.bodyFacing);
    // out, hold, back (a rocker: back further, and up)
    const out = u < JAB_OUT ? Math.sin((u / JAB_OUT) * Math.PI / 2) : u < JAB_HOLD ? 1 : Math.cos(((u - JAB_HOLD) / (1 - JAB_HOLD)) * Math.PI / 2);
    const back = m.rock && u > JAB_HOLD ? Math.sin(((u - JAB_HOLD) / (1 - JAB_HOLD)) * Math.PI) : 0;
    const reach = (0.75 + 0.45 * m.sell) * out;                    // (leg units: rig.js footTarget scales by legScale)
    p.footReq = { [m.free]: { f: (0.15 + m.f * reach) - 0.2 * back, w: m.r * reach * m.free } };
    const J = p.J, pocket = { x: p.pos.x + f.x * 0.55 * kA, y: p.pos.y + f.y * 0.55 * kA, z: p.z + p.d.chestZ - 0.35 };
    const toward = { x: Math.cos(m.ang), y: Math.sin(m.ang) }, swing = 0.38 * kA * out * m.sell;
    const shotLook = { x: J.head.x + f.x * 0.25 * kA, y: J.head.y + f.y * 0.25 * kA, z: J.head.z + 0.2 * kA };
    const gather = { x: pocket.x + toward.x * swing, y: pocket.y + toward.y * swing, z: pocket.z - 0.15 * out };
    const g = back ? { x: gather.x + (shotLook.x - gather.x) * back, y: gather.y + (shotLook.y - gather.y) * back, z: gather.z + (shotLook.z - gather.z) * back } : gather;
    const lean = 0.26 * m.sell * out;
    // (the weight goes onto the jab foot and comes back: a little real hip travel toward it, then away - the honest
    // part of the sell, which every defender feels; the lean and the eyes are the part a disciplined one ignores)
    const goOut = u < JAB_OUT, goBack = u > JAB_HOLD;
    const wdir = goOut ? toward : goBack ? { x: -toward.x, y: -toward.y } : { x: 0, y: 0 };
    return {
      gather: g, pivot: m.pivot, dir: wdir, speedMul: goOut || goBack ? 0.22 * m.sell : 0,
      lean: { f: m.f * lean - 0.14 * back, r: m.r * lean },
      torsoAbs: p.bodyFacing + Math.atan2(m.r, Math.max(0.2, m.f)) * 0.5 * out * (1 - back),
      headAbs: p.bodyFacing + Math.atan2(Math.sin(m.ang - p.bodyFacing), Math.cos(m.ang - p.bodyFacing)) * (1 - back),
      crouch: 0.48 + 0.12 * out - 0.2 * back,
    };
  },
};

export const MOVE_KEYS = { Space: 'jump', KeyF: 'spin', KeyK: 'shot', KeyX: 'toss', KeyJ: 'fake' };     // (J: the fake - rig.js tryMove)
export const BALL_MOVES = new Set(['shot', 'toss']);
