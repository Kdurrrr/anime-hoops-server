// Shooting around: what somebody does at the free hoop with their own ball, as a controller that drives a
// full athlete through the same input you use (WASD-like direction, K for shots). It goes to a spot that
// fits their game, sets their feet, shoots, chases down their own rebound and goes again:
//   shooter    threes from around the arc, some 15-footers
//   big        close in, both sides of the rim
//   slasher    drives from the wing to the rim (and Space if the body can dunk)
//   crafty     mid-range and free throws (old heads)
//   others     a mix, closer the less they can shoot
// How well it goes is all theirs (ratings, the shot physics); what they try follows who they are: a
// show-off throws in a dribble move first, a serious one runs the same spot again and again.
import { stream } from './rng.js';

const unit = (x, y) => { const l = Math.hypot(x, y) || 1; return { x: x / l, y: y / l }; };
const NONE = () => ({ dir: { x: 0, y: 0 }, moves: [], arrows: [] });

export class PracticeController {
  constructor({ scene, person, world, seed = 1 }) {
    this.scene = scene; this.person = person; this.world = world;
    this.r = stream(seed, 951); this.t = 0; this.spot = null; this.arriveT = null; this.shots = 0; this.made = 0;
    this.info = { state: 'shooting around' };
  }
  pickSpot(p) {
    const h = this.scene.hoop, f = this.person?.focus || 'none', R = this.r.R, sk = (p.d.shot?.skill?.three ?? 0.3);
    const serious = (this.person?.personality?.traits?.serious ?? 0.3) > 0.5;
    if (serious && this.lastSpot && R() < 0.6) return { ...this.lastSpot };
    let D, a = (R() - 0.5) * 2.4, drive = false;
    if (f === 'shooter') D = R() < 0.7 ? 23.5 : 15;
    else if (f === 'big') D = 4 + R() * 5;
    else if (f === 'slasher' || f === 'raw') { D = 21; drive = R() < 0.7; }
    else if (f === 'crafty') { D = R() < 0.4 ? 15 : 11 + R() * 7; if (D === 15) a = 0; }
    else D = 6 + R() * (sk > 0.35 ? 17 : 10);
    const s = { x: h.x + h.dir * Math.cos(a) * D, y: h.y + Math.sin(a) * D, drive };
    this.lastSpot = s; return s;
  }
  read(p, world, dt) {
    this.t += dt;
    const h = this.scene.hoop, out = NONE();
    if (p.down || this.scene.done) return out;
    const toH = Math.atan2(h.y - p.pos.y, h.x - p.pos.x), D = Math.hypot(h.x - p.pos.x, h.y - p.pos.y);
    if (p.ball) {
      if (p.move?.shot) return out;
      if (!this.spot) { this.spot = this.pickSpot(p); this.arriveT = null; }
      const sp = this.spot;
      if (sp.drive && this.arriveT != null) {
        // attack the rim: run at it, finish when close (the dunk system decides if Space works)
        this.info.state = 'drive';
        if (D < 6.2) { this.spot = null; this.shots++; return { ...out, dir: unit(h.x - p.pos.x, h.y - p.pos.y), moves: ['shot'], shootHeld: true }; }
        const canDunk = (p.d.dunk?.skill ?? 0) > 0.3 && D < 9 && (this.person?.personality?.traits?.ego ?? 0) > -0.3;
        return { ...out, dir: unit(h.x - p.pos.x, h.y - p.pos.y), sprint: D > 8, moves: canDunk && this.r.R() < 0.05 ? ['jump'] : [] };
      }
      const dx = sp.x - p.pos.x, dy = sp.y - p.pos.y, d = Math.hypot(dx, dy);
      if (d > 1.2) { this.info.state = 'to the spot'; return { ...out, dir: { x: dx / d, y: dy / d }, faceAt: toH }; }
      if (this.arriveT == null) this.arriveT = this.t;
      if (sp.drive) return out;                        // (next read: the drive starts)
      // set: a beat (a show-off throws in a move), then the shot
      const flair = this.person?.profile?.attrs?.flair ?? 0.2;
      if (this.t - this.arriveT < 0.6 + this.r.R() * 0.6) { this.info.state = 'set'; return { ...out, faceAt: toH }; }
      this.spot = null; this.shots++; this.info.state = 'shoot';
      return { ...out, faceAt: toH, moves: ['shot'], shootHeld: false, arrows: flair > 0.6 && this.r.R() < 0.2 ? ['ArrowLeft'] : [] };
    }
    // no ball: go get mine (the nearest loose ball from this hoop)
    let best = null, bd = 1e9;
    for (const b of world.balls) { if (b.scene !== this.scene || b.heldBy) continue; const d = Math.hypot(b.x - p.pos.x, b.y - p.pos.y); if (d < bd) { bd = d; best = b; } }
    if (!best) { this.info.state = 'waiting for a ball'; return { ...out, faceAt: toH }; }
    this.info.state = 'rebound';
    return { ...out, dir: unit(best.x - p.pos.x, best.y - p.pos.y), sprint: bd > 7 };
  }
}

// a kid who came along gets a small athlete body for shooting on the side (never a player: no match)
export function kidProfile(kid) {
  const H = kid.body?.heightIn ?? 54, A = { heightIn: H, weightLb: Math.round(0.0016 * H * H * H * 0.55), wingspanIn: H, legRatio: 0.5, age: kid.identity?.age ?? 10 };
  for (const k of ['speed', 'accel', 'decel', 'lateral', 'agility', 'footSpeed', 'explosiveness', 'balance', 'bodyControl', 'coordination', 'rotation', 'landing', 'stamina']) A[k] = 22;
  A.strength = 8; A.vertical = 10;
  for (const k of ['ballHandle', 'dribbleSpeed', 'dribbleAccuracy', 'protection', 'shotClose', 'shotMid', 'shotThree', 'shotDeep', 'layup', 'shotConsistency', 'shotTouch']) A[k] = 14;
  return { id: 'kid-' + kid.id, name: kid.identity?.first || 'Kid', notes: 'a kid shooting on the side (src/population/practice.js)', attrs: A };
}
