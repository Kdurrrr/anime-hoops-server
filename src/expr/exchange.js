// Exchanges: the back-and-forth between the two players, with continuity. A taunt (anything aimed with
// an edge) opens a thread or continues the one already going between them; each answer changes its
// heat (a retort or an escalation turns it up, laughing it off or calming down takes it down, ignoring
// lets it die) and how deep it is. Past a depth the only answers left are to cool it or ignore it, so
// it never loops forever. Stings that go unanswered (or that one side lost) become beef - a grudge one
// player holds against the other, fading over a couple of minutes, that brings back old moments ("you
// still talking after that block?") and leans their choices (game/mood.js through the director).
import { RULES } from './rules.js';

export class Exchanges {
  constructor() { this.threads = []; this.beefMap = new Map(); this.nid = 0; }
  // the live thread between two people (recent), or a new one
  thread(a, b, t) {
    let th = this.threads.find((x) => !x.closed && !x.capped && ((x.a === a && x.b === b) || (x.a === b && x.b === a)) && t - x.t < 8);
    if (!th) { th = { id: ++this.nid, a, b, heat: 0, depth: 0, t, last: null, history: [], closed: false }; this.threads.push(th); }
    return th;
  }
  // somebody did something in a thread: its heat and depth move, the history remembers it
  record(th, who, intent, edge, t) {
    th.history.push({ who, intent, t }); if (th.history.length > 12) th.history.shift();
    if (th.last && th.last !== who && !th.capped) th.depth++;
    th.last = who; th.t = t;
    // (at the cap it's run its course: whatever comes after - a sting at being ignored, a mirrored
    // celebration answered - starts a new thread instead of going deeper; the grudge carries over as beef)
    if (th.depth >= RULES.exchange.maxDepth) th.capped = true;
    const up = RULES.exchange.heatUp[intent], down = RULES.exchange.heatDown[intent];
    th.heat = Math.max(0, Math.min(1.5, th.heat + (up ?? 0) - (down ?? 0) + (up == null && down == null ? edge * 0.3 : 0)));
    if (intent === 'deescalate' || intent === 'ignore' || (intent === 'acknowledge' && th.heat < 0.2)) th.closed = th.depth >= 1;
  }
  // can this thread take another answer, and of what kind
  canReply(th) { return !th.closed && !th.capped && th.depth < RULES.exchange.maxDepth; }
  cooling(th) { return th.depth >= RULES.exchange.maxDepth - 1; }
  // a grudge: `holder` against `other`
  key(holder, other) { return holder; }
  beefAdd(holder, other, amt, t) {
    let m = this.beefMap.get(holder); if (!m) this.beefMap.set(holder, (m = new Map()));
    const cur = this.beefOf(holder, other, t);
    m.set(other, { v: Math.min(2, cur + amt), t });
  }
  beefOf(holder, other, t) {
    const e = this.beefMap.get(holder)?.get(other); if (!e) return 0;
    return e.v * Math.pow(0.5, (t - e.t) / RULES.beef.halfLife);
  }
  settle(holder, other, t, k = 0.5) { const m = this.beefMap.get(holder); const e = m?.get(other); if (e) m.set(other, { v: this.beefOf(holder, other, t) * k, t }); }
  update(t) { this.threads = this.threads.filter((x) => t - x.t < 20); }
}
