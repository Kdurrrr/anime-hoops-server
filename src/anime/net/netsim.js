// A bad-network simulator inside the client (directive 09 section 34; docs/anime/net-client.md section 8), so one
// machine can test latency, jitter, loss and reordering. Deterministic: every random draw comes from a seeded
// mulberry32 stream (one per direction), never Math.random. The time and the timers are injected.
//
// One Lane per direction. A message entering a lane is delivered after latencyMs + U(0, jitterMs). Delivery keeps
// the order of a TCP stream (a message never overtakes an earlier one: jitter bunches messages, it does not reorder
// them), except where reorderPct swaps it on purpose. Loss:
//   - outgoing `input` and `ping` messages are dropped (what the redundancy in every input packet is for);
//   - everything else, and every incoming message, is delayed instead by a retransmission timeout (max(200 ms,
//     3 x latency)): TCP never loses a message, it stalls the stream (head-of-line), and that is what is modelled.
// Reordering swaps a message with the one after it: outgoing `input` packets, incoming `tick` messages only (a
// reordered join chunk or control message would not be a network effect a WebSocket can show).

import { T } from './protocol.js';

export function mulberry32(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = Math.imul(s ^ (s >>> 15), s | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export class Lane {
  /** dir 'in' | 'out'; cfg() -> the live knobs { latencyMs, jitterMs, lossPct, reorderPct }; deliver(item) */
  constructor(dir, { cfg, deliver, now, setTimeout, clearTimeout, seed }) {
    this.dir = dir; this.cfg = cfg; this.deliver = deliver; this.now = now;
    this.setTimeout = setTimeout; this.clearTimeout = clearTimeout;
    this.rand = mulberry32(seed);
    this.lossRand = mulberry32((seed ^ 0x5bf03635) >>> 0);   // its own stream: the k-th message's fate does not depend on timing
    this.queue = [];                // [{ at, item }] in delivery order
    this.lastAt = 0;                // delivery time of the last queued item (order is kept)
    this.held = null;               // an item held back to be swapped with the next one
    this.timer = null;
    this.dropped = 0; this.stalled = 0; this.reordered = 0; this.passed = 0;
  }
  active() { const c = this.cfg(); return !!(c.latencyMs > 0 || c.jitterMs > 0 || c.lossPct > 0 || c.reorderPct > 0 || this.queue.length || this.held); }
  /** item: { bytes } or { close } (a close event travels in order behind the data, like a FIN). */
  push(item) {
    if (!this.active()) { this.passed++; return this.deliver(item); }
    const c = this.cfg(), now = this.now();
    if (!item.bytes && this.held) { const h = this.held; this.held = null; this._enqueue(h.item, h.extra, now, c); }
    const type = item.bytes ? item.bytes[0] : -1;
    const droppable = this.dir === 'out' && (type === T.INPUT || type === T.PING);
    let extra = 0;
    if (c.lossPct > 0 && item.bytes && this.lossRand() * 100 < c.lossPct) {
      if (droppable) { this.dropped++; return; }
      extra = Math.max(200, 3 * (c.latencyMs || 0)); this.stalled++;
    }
    const swappable = item.bytes && (this.dir === 'out' ? type === T.INPUT : type === T.TICK);
    if (!this.held && swappable && c.reorderPct > 0 && this.rand() * 100 < c.reorderPct) { this.held = { item, extra }; this.reordered++; return; }
    this._enqueue(item, extra, now, c);
    if (this.held) { const h = this.held; this.held = null; this._enqueue(h.item, h.extra, now, c); }
    this._arm();
  }
  _enqueue(item, extra, now, c) {
    const at = Math.max(this.lastAt, now + (c.latencyMs || 0) + this.rand() * (c.jitterMs || 0) + extra);
    this.lastAt = at;
    this.queue.push({ at, item });
  }
  _arm() {
    if (this.timer !== null || !this.queue.length) return;
    const wait = Math.max(0, this.queue[0].at - this.now());
    this.timer = this.setTimeout(() => { this.timer = null; this.flush(); }, wait);
  }
  flush() {
    const now = this.now();
    while (this.queue.length && this.queue[0].at <= now + 0.5) { const q = this.queue.shift(); this.passed++; this.deliver(q.item); }
    this._arm();
  }
  /** A new connection: whatever was in flight on the old one is gone. */
  clear() {
    if (this.timer !== null) { this.clearTimeout(this.timer); this.timer = null; }
    this.queue.length = 0; this.held = null; this.lastAt = 0;
  }
}
