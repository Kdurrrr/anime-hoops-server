// How an athlete feels right now, and what that does to what they CHOOSE to try. Never to how well
// anything works: no attribute, capability or physics value is touched here (research: emotion and
// streaks change choices, not ability - Bocskocsky et al. "Heat Check" 2014; Furley et al. 2015 on
// displays; flashy handoff 18/27). A temporary state per athlete:
//   confidence    -1..1   settles toward a baseline set by self-belief; up with makes, down with misses
//   frustration    0..1   misses, turnovers, being embarrassed, hard fouls (how much: temper)
//   embarrassment  0..1   being on the wrong end of a highlight (an ankle-breaker, a rejection, a poster)
//   pride          0..1   being on the right end of one
//   excitement     0..1   the big moments, either way they come
//   owed           0..2   answers owed to the opponent (rivalry inside the game: who embarrassed whom)
// Feelings fade (each at its own rate). Composure (a rating) keeps them out of decisions.
//
// motives() is all the rest of the game reads: small terms that are exactly zero for a neutral,
// unmoved athlete, so a default personality at the start of a game decides exactly as before.
//   heat     bolder shot selection after success (the heat check)
//   force    a frustrated player forcing it (earlier, tougher shots; drives into bodies)
//   doubt    a shaken one passing up good looks
//   showoff  an arrogant / flashy one playing to the crowd and to embarrass (extra moves, flash)
//   answer   needing to go right back at whoever embarrassed them
//   gamble   reaching and swiping more on defense after being embarrassed or frustrated
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const NEUTRAL = { ego: 0, temper: 0.35, expressive: 0.35, selfBelief: 0, flair: 0, composure: 0.6, serious: 0.3, humor: 0.3, respect: 0.6, erratic: 0 };
// how fast each fades (per second, exponential)
const FADE = { frustration: 0.035, embarrassment: 0.05, pride: 0.08, excitement: 0.12, conf: 0.02, owed: 0.012 };

export class Mood {
  constructor(p) {
    this.p = p;
    this.confidence = this.base; this.frustration = 0; this.embarrassment = 0; this.pride = 0; this.excitement = 0; this.owed = 0;
    this.makes = 0; this.misses = 0;          // in a row
    this.log = [];                            // what moved it: { t, kind, amt }
  }
  get P() { return { ...NEUTRAL, ...(this.p.d.persona || {}) }; }
  get base() { return 0.15 * (this.p.d.persona?.selfBelief ?? 0); }
  update(dt) {
    const k = (r) => Math.exp(-r * dt);
    this.frustration *= k(FADE.frustration); this.embarrassment *= k(FADE.embarrassment);
    this.pride *= k(FADE.pride); this.excitement *= k(FADE.excitement); this.owed *= k(FADE.owed);
    this.confidence = this.base + (this.confidence - this.base) * k(FADE.conf);
  }
  // something happened to me. Returns a tag when it closes a story ('answered': I scored back on the
  // one who embarrassed me)
  feel(kind, amt = 1, t = 0) {
    const P = this.P, add = (f, v, hi = 1) => { this[f] = clamp(this[f] + v, f === 'confidence' ? -1 : 0, hi); };
    let tag = null;
    switch (kind) {
      case 'make':
        add('confidence', 0.06 + 0.05 * amt); add('excitement', 0.08 * amt);
        this.frustration *= 0.7; this.makes++; this.misses = 0;
        if (this.owed > 0.3) { tag = 'answered'; add('pride', 0.2 + 0.2 * Math.min(1, this.owed)); this.embarrassment *= 0.3; this.owed = 0; }
        break;
      case 'miss':
        add('confidence', -0.04 * (1 - 0.5 * Math.max(0, P.selfBelief))); this.misses++; this.makes = 0;
        add('frustration', 0.025 * (0.5 + P.temper) * Math.min(3, this.misses));
        break;
      case 'scoredOn': add('frustration', 0.03 * P.temper); add('confidence', -0.02); break;
      case 'lostBall': add('frustration', 0.08 * (0.5 + P.temper)); add('confidence', -0.03); break;
      case 'stop': add('confidence', 0.03); add('pride', 0.05); break;
      case 'fouledHard': add('frustration', 0.1 * P.temper); break;
      // talk (src/talk): a taunt aimed at me gets under my skin as much as my temper lets it (composure
      // keeps it out); respect takes some of the heat out. A wildcard's mood can just swing on its own.
      case 'taunted':
        add('frustration', 0.1 * amt * (0.25 + P.temper) * (1.25 - P.composure));
        add('owed', 0.3 * amt * (0.2 + Math.max(0, P.ego) + 0.5 * P.temper) * (1 - 0.5 * P.composure), 2);
        add('excitement', 0.04 * amt);
        break;
      case 'respected': this.frustration *= 1 - 0.25 * amt; this.owed *= 1 - 0.2 * amt; add('pride', 0.02 * amt); break;
      case 'swing': if (amt > 0) { add('excitement', 0.3 * amt); add('confidence', 0.1 * amt); } else { add('frustration', -0.3 * amt); } break;
      case 'highlightFor': add('pride', 0.35 * amt); add('excitement', 0.35 * amt); add('confidence', 0.08 * amt); break;
      case 'highlightOn':
        add('embarrassment', 0.45 * amt * (0.5 + P.temper)); add('frustration', 0.2 * amt * P.temper);
        add('confidence', -0.06 * amt * (1 - P.composure)); add('excitement', 0.1 * amt); add('owed', amt, 2);
        break;
    }
    this.log.push({ t: +t.toFixed(1), kind, amt: +amt.toFixed(2), tag }); if (this.log.length > 30) this.log.shift();
    return tag;
  }
  motives() {
    const P = this.P, calm = 1 - P.composure;
    const conf = this.confidence - this.base;                     // (relative to where they usually sit)
    return {
      heat: clamp(Math.max(0, conf) * 0.6 + this.pride * 0.4, 0, 1),
      force: clamp(this.frustration * calm * (0.5 + P.temper) * 1.6, 0, 1),
      doubt: clamp(Math.max(0, -conf) * calm * 2, 0, 1),
      showoff: clamp((Math.max(0, P.ego) * 0.7 + P.flair * 0.4) * (0.4 + 0.6 * Math.min(1, this.pride + this.excitement)), 0, 1),
      answer: clamp(this.embarrassment * (0.4 + P.temper + Math.max(0, P.ego) * 0.5) * (1 - 0.5 * P.composure), 0, 1),
      gamble: clamp((this.embarrassment + this.frustration) * P.temper * calm * 2, 0, 1),
      // not taking it seriously: messing around (extra moves, heaves when it's lopsided, trick give-backs)
      goof: clamp(Math.max(0, -P.serious) * (0.4 + 0.6 * P.humor) + 0.4 * P.erratic * this.excitement, 0, 1),
    };
  }
  // for the HUD / inspector
  summary() {
    const f = (v) => v.toFixed(2);
    return `conf ${f(this.confidence)} frus ${f(this.frustration)} emb ${f(this.embarrassment)} pride ${f(this.pride)} exc ${f(this.excitement)} owed ${f(this.owed)}`;
  }
}
export const moodOf = (p) => p.mood || (p.mood = new Mood(p));
