// Round-trip time, its variation, and the server's current tick as the client estimates it between pongs
// (directive 09, Agent 14; docs/anime/net-client.md section 5). Pure: the caller passes the time in ms.
//
// RTT follows RFC 6298 (srtt gain 1/8, rttvar gain 1/4). The server tick is a line through time:
//   serverTick(now) = baseTick + (now - baseAt) / TICK_MS
// re-based from each pong (pong.serverTick is the server's next tick when it read the ping, so at the time the pong
// arrives the server is about rtt/2 further on), and floored by the live tick stream (a tick T that has arrived
// means the server is at least at T + 1). Small errors are smoothed, big ones (over 3 ticks) snap.

import { TICK_MS } from './jitter.js';

export class ClockSync {
  constructor() {
    this.srtt = 0; this.rttvar = 0; this.lastRtt = 0; this.samples = 0;
    this.reset();
  }
  /** Forget the server tick (a new game or a new connection); the RTT stays. */
  reset() { this.baseTick = 0; this.baseAt = 0; this.known = false; }

  /** A pong: t is what our ping carried (u32 ms), serverTick 0 = not in a room (ignored for the tick). -> rtt ms */
  onPong(t, serverTick, nowMs, inRoom) {
    const rtt = ((Math.floor(nowMs) >>> 0) - t) >>> 0;
    if (rtt > 60000) return -1;                       // a pong from before a clock jump: ignore
    this.lastRtt = rtt;
    if (!this.samples++) { this.srtt = rtt; this.rttvar = rtt / 2; }
    else { this.rttvar += (Math.abs(this.srtt - rtt) - this.rttvar) / 4; this.srtt += (rtt - this.srtt) / 8; }
    if (inRoom) this.observe(serverTick + rtt / 2 / TICK_MS, nowMs, true);
    return rtt;
  }
  /** joinState.nowTick: the server's next tick when it sent the join state. */
  onJoin(nowTick, nowMs) { this.reset(); this.observe(nowTick + this.srtt / 2 / TICK_MS, nowMs, true); }
  /** A live tick frame T arrived: the server is at least at T + 1. */
  onTick(tick, nowMs) { if (!this.known || this.serverTick(nowMs) < tick + 1) this.observe(tick + 1, nowMs, true); }

  observe(tickF, nowMs, snapBig) {
    if (!this.known) { this.baseTick = tickF; this.baseAt = nowMs; this.known = true; return; }
    const est = this.serverTick(nowMs), err = tickF - est;
    this.baseTick = (snapBig && Math.abs(err) > 3) || err > 0.5 ? tickF : est + err * 0.2;
    this.baseAt = nowMs;
  }
  serverTick(nowMs) { return this.known ? this.baseTick + (nowMs - this.baseAt) / TICK_MS : 0; }
  /** The input lead in ticks before smoothing: 2 ticks + rtt/2, clamped 2..12. */
  leadFor() { return Math.max(2, Math.min(12, 2 + this.srtt / 2 / TICK_MS)); }
}
