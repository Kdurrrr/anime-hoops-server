// Movement intention, read from WASD + Shift over time (Layer A's eyes).
// Keyboard input is 8-directional and jittery on key transitions, so a direction only counts
// once it has SETTLED. Every settled change is turned into an event relative to where the
// body is actually going: a veer, a cut, a reversal, a deceleration, a re-acceleration.
import { TUNE } from './tuning.js';
import { wrap } from '../mathx.js';

export class Intent {
  constructor() {
    this.candKey = '0,0'; this.cand = { x: 0, y: 0 }; this.candT = 0;
    this.key = '0,0'; this.D = { x: 0, y: 0 }; this.Dt = 0;
    this.sprint = false; this.walk = false;
    this.events = [];
    this.lastDecel = -9;
  }

  sample(p, input) {
    const t = p.time, d = input.dir || { x: 0, y: 0 };
    const key = `${Math.round(d.x * 100)},${Math.round(d.y * 100)}`;
    if (key !== this.candKey) { this.candKey = key; this.cand = { x: d.x, y: d.y }; this.candT = t; }
    if (key !== this.key && t - this.candT >= TUNE.settle) {
      const prev = this.D;
      this.key = key; this.D = this.cand; this.Dt = t;
      this.changed(p, prev, this.D, input);
    }
    const sp = Math.hypot(p.vel.x, p.vel.y), moving = this.D.x !== 0 || this.D.y !== 0;
    // shift released at speed while still heading the same way: braking with the ball = a hesitation
    if (!!input.sprint !== this.sprint) {
      this.sprint = !!input.sprint;
      if (!this.sprint && moving && sp >= (p.d?.tier?.run ?? TUNE.decelSpeed)) this.push({ kind: 'decel', t });
      else if (this.sprint && moving && t - this.lastDecel < TUNE.goWindow) this.push({ kind: 'go', t });
    }
    this.walk = !!input.walk;
    while (this.events.length && t - this.events[0].t > 1.2) this.events.shift();
  }

  changed(p, prev, D, input = {}) {
    const t = p.time, sp = Math.hypot(p.vel.x, p.vel.y);
    const H = sp > 2 ? Math.atan2(p.vel.y, p.vel.x) : p.facing;
    // facing up (or barely moving): read the direction against the BODY. Mostly sideways = shuffling
    // to that side, and the ball belongs in that side's hand
    const face = input.faceAt ?? p.bodyFacing, latF = D.x * -Math.sin(face) + D.y * Math.cos(face);
    const bodyFrame = input.faceAt != null || sp < 2.5;
    const has = D.x !== 0 || D.y !== 0, had = prev.x !== 0 || prev.y !== 0;
    if (!has) { if (sp >= (p.d?.tier?.run ?? TUNE.decelSpeed)) this.push({ kind: 'decel', t }); return; }
    if (!had && t - this.lastDecel < TUNE.goWindow) { this.push({ kind: 'go', t }); return; }
    const delta = wrap(Math.atan2(D.y, D.x) - H);
    // lateral sign relative to the travel direction: +1 = to the athlete's right of travel
    const lat = D.x * -Math.sin(H) + D.y * Math.cos(H);
    const shuffle = bodyFrame && Math.abs(latF) >= TUNE.shuffleLat;
    this.push({ kind: 'cut', t, delta, abs: Math.abs(delta), lat: Math.sign(lat) || 1, D, H, sp, sprint: this.sprint, walk: !!input.walk, shuffle, side: Math.sign(latF) || 1 });
  }

  push(e) {
    if (e.kind === 'decel') this.lastDecel = e.t;
    this.events.push(e);
  }

  // newest event of a kind that hasn't been used yet and is still fresh
  take(kind, t, life) {
    for (let i = this.events.length - 1; i >= 0; i--) {
      const e = this.events[i];
      if (e.kind === kind && !e.used && t - e.t <= life) return e;
    }
    return null;
  }

  get dirSettled() { return this.D; }
}
