// The client's tick store and jitter buffer (directive 09, Agent 14; docs/anime/net-client.md section 4).
// Pure: no DOM, no clock of its own (every method that needs the time takes it), so it runs in Node tests too.
//
// TickStore holds the tick frames the server sent and that the replica has not applied yet, keyed by tick. It
// applies strictly in order: a tick older than the next one to apply, or a duplicate, is a protocol error; a hole
// (a later tick present, the next one missing) is tolerated for a small reorder window and then becomes a gap error.
//
// Playout decides how many buffered ticks to apply this display frame: an adaptive target delay (in ticks) from
// the measured arrival jitter, grown at once on a late frame or an underrun and shrunk slowly; a playback rate of
// 1.25x when the buffer is more than target + 2 and 0.9x when it is under the target; never a tick it does not have.

export const TICK_MS = 1000 / 60;

export class TickStore {
  constructor() { this.reset(0); }
  /** Start over at `next` (the first tick the replica will apply). */
  reset(next) {
    this.map = new Map();
    this.next = next;            // the next tick to apply
    this.end = next - 1;         // the last tick of the contiguous run from `next`
    this.max = next - 1;         // the newest tick received
    this.holeAt = -1;            // when the current hole (max > end) was first seen (ms), or -1
  }
  /** -> null, or an error string (a protocol error: the caller resyncs). */
  put(tick, payload) {
    if (tick < this.next) return `old tick ${tick} (next ${this.next})`;
    if (this.map.has(tick)) return `duplicate tick ${tick}`;
    this.map.set(tick, payload);
    if (tick > this.max) this.max = tick;
    while (this.map.has(this.end + 1)) this.end++;
    return null;
  }
  /** Contiguous ticks ready to apply. */
  get buffered() { return this.end - this.next + 1; }
  /** Every tick held (contiguous or not). */
  get size() { return this.map.size; }
  /** Removes and returns the next tick's payload (call only when buffered > 0). */
  take() {
    const p = this.map.get(this.next);
    this.map.delete(this.next);
    this.next++;
    return p;
  }
  /**
   * A hole is a missing tick with later ones present. TCP never reorders, so on a real connection a hole is a lost
   * message; only the debug reorder knob makes short ones. -> null or an error string.
   */
  checkHole(nowMs, { window = 16, maxMs = 1000 } = {}) {
    if (this.max <= this.end) { this.holeAt = -1; return null; }
    if (this.holeAt < 0) this.holeAt = nowMs;
    if (this.max - this.end > window) return `gap: tick ${this.end + 1} missing, ${this.max} received`;
    if (nowMs - this.holeAt > maxMs) return `gap: tick ${this.end + 1} missing for ${Math.round(nowMs - this.holeAt)} ms`;
    return null;
  }
}

/**
 * Arrival jitter of the live tick stream. Each tick T should arrive at base + T * TICK_MS; its transit offset is
 * o = arrival - T * TICK_MS. The base is the smallest offset of the last few seconds (a windowed minimum, so a
 * changed route or a new game re-bases), and a tick's lateness is o - base. `peak` holds the largest recent lateness
 * and decays with a half-life of `halfLifeMs`.
 */
export class ArrivalJitter {
  constructor({ windowMs = 4000, halfLifeMs = 3000 } = {}) {
    this.windowMs = windowMs; this.halfLifeMs = halfLifeMs;
    this.reset();
    this.peak = 0;
  }
  reset() { this.buckets = []; this.lastAt = -1; this.lastLate = 0; }
  sample(tick, nowMs) {
    const o = nowMs - tick * TICK_MS;
    const key = Math.floor(nowMs / 1000);
    const b = this.buckets[this.buckets.length - 1];
    if (b && b.key === key) { if (o < b.min) b.min = o; } else this.buckets.push({ key, min: o });
    const oldest = key - Math.ceil(this.windowMs / 1000);
    while (this.buckets.length && this.buckets[0].key < oldest) this.buckets.shift();
    let base = Infinity; for (const x of this.buckets) if (x.min < base) base = x.min;
    const late = Math.max(0, o - base);
    if (this.lastAt >= 0) this.peak *= Math.pow(0.5, Math.max(0, nowMs - this.lastAt) / this.halfLifeMs);
    if (late > this.peak) this.peak = late;
    this.lastAt = nowMs; this.lastLate = late;
    return late;
  }
}

export class Playout {
  constructor({ minTarget = 1, maxTarget = 6, shrinkAfterMs = 4000, fastForwardTicks = 60 } = {}) {
    this.minTarget = minTarget; this.maxTarget = maxTarget; this.shrinkAfterMs = shrinkAfterMs; this.fastForwardTicks = fastForwardTicks;
    this.target = Math.min(maxTarget, Math.max(minTarget, 2));
    this.acc = 0;                // ms of playback owed, not yet a whole tick
    this.rate = 1;
    this.calmSince = -1;         // since when the jitter has wanted a smaller target with no underrun
    this.underruns = 0;          // display frames where a tick was due and none was buffered
    this.rateMin = 1; this.rateMax = 1;
    this.rateTime = { slow: 0, normal: 0, fast: 0 };   // ms spent at each playback rate (stats)
  }
  clampT(n) { return Math.max(this.minTarget, Math.min(this.maxTarget, n)); }
  /** The target the measured jitter asks for: one tick plus the peak lateness in ticks. */
  wanted(jitterMs) { return this.clampT(Math.ceil(jitterMs / TICK_MS - 0.05) + 1); }
  /** Adapt the target: grow at once, shrink by one after shrinkAfterMs of calm. */
  adapt(jitterMs, nowMs) {
    const w = this.wanted(jitterMs);
    if (w > this.target) { this.target = w; this.calmSince = -1; return; }
    if (w < this.target) {
      if (this.calmSince < 0) this.calmSince = nowMs;
      else if (nowMs - this.calmSince >= this.shrinkAfterMs) { this.target--; this.calmSince = nowMs; }
    } else this.calmSince = -1;
  }
  /**
   * How many ticks to apply this display frame.
   * -> { n, fastForward, underrun }: n ticks to apply now (never more than `buffered`); fastForward true when the
   * replica is more than fastForwardTicks behind (apply n muted, as fast as the time budget allows).
   */
  plan(dtMs, buffered, nowMs) {
    if (buffered > this.fastForwardTicks) {
      this.acc = 0; this.rate = 1;
      return { n: buffered - this.target, fastForward: true, underrun: false };
    }
    this.rate = buffered > this.target + 2 ? 1.25 : buffered < this.target ? 0.9 : 1;
    if (this.rate < this.rateMin) this.rateMin = this.rate;
    if (this.rate > this.rateMax) this.rateMax = this.rate;
    this.rateTime[this.rate > 1 ? 'fast' : this.rate < 1 ? 'slow' : 'normal'] += dtMs;
    this.acc += dtMs * this.rate;
    let due = Math.floor(this.acc / TICK_MS);
    this.acc -= due * TICK_MS;
    let underrun = false;
    if (due > buffered) {
      // never apply a tick we do not have: wait (the owed time is dropped, so the replica just falls a little
      // further behind and the buffer refills), count it and grow the target at once
      underrun = true; this.underruns++;
      due = buffered; this.acc = 0;
      if (this.target < this.maxTarget) this.target++;
      this.calmSince = -1;
    }
    return { n: due, fastForward: false, underrun };
  }
}
