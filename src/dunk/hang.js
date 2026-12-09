// Hanging on the rim: the athlete is a pendulum hanging from their actual grip points. The swing
// comes from the momentum they arrived with; WASD pumps it; the ring carries their weight plus the
// swing's pull (so a heavy athlete swinging hard can break the rim away), and the grips move with
// the ring as it bends. Letting go hands the body back to ordinary flight.
import { G } from '../mathx.js';

export class Hang {
  constructor(p, hoop, grips, u) {
    this.p = p; this.hoop = hoop; this.grips = grips; this.u = u;    // u: horizontal swing direction
    const d = p.d;
    // shoulders hang an arm (+ the lifted shoulder blade) below the grips, the centre of mass below them
    this.comZ = d.hipZ + 0.25 * d.kH;                                 // CoM height above the feet
    this.L = (d.upperArm + d.foreArm) * 0.97 + d.shrug * 0.7 + (d.shoulderZ - this.comZ);
    this.lb = 205 * d.mass;
    // the arms are not rods: elbows and shoulders give and catch the body over a few tenths of a
    // second (a stiff, well-damped spring along the arm line; stronger athletes catch it firmer)
    const wn = 10 + 4 * (d.dunk.hangGrip / 4);
    this.k = wn * wn; this.c = 2 * 0.85 * wn;
    const pv = this.pivot();
    const com = { x: p.pos.x, y: p.pos.y, z: p.z + this.comZ };
    const along = (com.x - pv.x) * u.x + (com.y - pv.y) * u.y, below = Math.max(0.3, pv.z - com.z);
    this.phi = Math.atan2(along, below);
    this.r = Math.min(this.L + 0.1, Math.hypot(along, below));
    // incoming velocity split into along-the-arms (caught by the arms) and across them (the swing)
    const vu = p.vel.x * u.x + p.vel.y * u.y, vz = p.vz;
    const er = { a: Math.sin(this.phi), z: -Math.cos(this.phi) }, et = { a: Math.cos(this.phi), z: Math.sin(this.phi) };
    this.rv = vu * er.a + vz * er.z;
    this.w = (vu * et.a + vz * et.z) / this.r;
    this.t = 0; this.peak = 0;
  }
  pivot() {
    const g = this.grips.map((q) => ({ x: q.x, y: q.y, z: this.hoop.rimZAt(q.x) }));
    const n = g.length;
    return { x: g.reduce((s, q) => s + q.x, 0) / n, y: g.reduce((s, q) => s + q.y, 0) / n, z: g.reduce((s, q) => s + q.z, 0) / n, g };
  }
  // one physics step: swing, load the ring, place the body
  step(dt, input) {
    const p = this.p, u = this.u;
    this.t += dt;
    const pump = ((input?.dir?.x || 0) * u.x + (input?.dir?.y || 0) * u.y) * 2.4;
    // the arms' pull (per unit mass): never pushes
    const a = Math.max(0, this.k * (this.r - this.L) + this.c * this.rv);
    // polar pendulum on an elastic line
    const ar = this.r * this.w * this.w + G * Math.cos(this.phi) - a;
    const aw = (-G * Math.sin(this.phi) - 2 * this.rv * this.w) / this.r - 0.55 * this.w + pump * Math.cos(this.phi);
    this.rv += ar * dt; this.r += this.rv * dt;
    this.w += aw * dt; this.phi += this.w * dt;
    this.r = Math.max(this.L * 0.7, this.r);
    this.phi = Math.max(-1.1, Math.min(1.1, this.phi));
    // the ring takes what the arms pull with, at the grips
    const tension = (this.lb * a) / G;
    this.peak = Math.max(this.peak, tension);
    const pv = this.pivot();
    for (const q of pv.g) this.hoop.hang(tension / pv.g.length, q.x);
    const sx = Math.sin(this.phi) * this.r, cz = Math.cos(this.phi) * this.r;
    const com = { x: pv.x + u.x * sx, y: pv.y + u.y * sx, z: pv.z - cz };
    const ox = p.pos.x, oy = p.pos.y, oz = p.z;
    p.pos.x = com.x; p.pos.y = com.y; p.z = com.z - this.comZ;
    p.vel.x = (p.pos.x - ox) / Math.max(dt, 1e-4); p.vel.y = (p.pos.y - oy) / Math.max(dt, 1e-4); p.vz = (p.z - oz) / Math.max(dt, 1e-4);
    return { pivot: pv, com, tension };
  }
}
