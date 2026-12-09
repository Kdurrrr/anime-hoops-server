// fx/pool.js - fixed-capacity object pools. Objects are made lazily up to `cap` and then reused forever: no
// allocation in steady state. Live objects are items[0..n-1]; kill(i) swaps the last live one into i, so iterate
// BACKWARDS when killing inside a loop:  for (let i = pool.n - 1; i >= 0; i--) { ...; if (dead) pool.kill(i); }
export class Pool {
  constructor(make, cap = 256) { this.make = make; this.cap = cap; this.items = []; this.n = 0; }
  // a fresh slot (fields are NOT reset: the caller sets every field it reads), or null when full
  get() {
    if (this.n >= this.cap) return null;
    let o = this.items[this.n];
    if (!o) o = this.items[this.n] = this.make();
    this.n++;
    return o;
  }
  kill(i) {
    const last = --this.n;
    if (i !== last) { const t = this.items[i]; this.items[i] = this.items[last]; this.items[last] = t; }
  }
  // kill every live object matching fn
  killWhere(fn) { for (let i = this.n - 1; i >= 0; i--) if (fn(this.items[i])) this.kill(i); }
  clear() { this.n = 0; }
  prewarm(k = this.cap) { for (let i = this.items.length; i < Math.min(k, this.cap); i++) this.items.push(this.make()); }
  setCap(c) { this.cap = c; if (this.n > c) this.n = c; }
}
