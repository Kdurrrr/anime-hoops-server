// What the AI remembers about its opponent over a game: things anyone watching would notice - which
// way they like to drive, where they shoot from and how often it goes in, how often their fakes have
// worked, how often they've crossed me up. Fed only from what perception saw, from the public game
// events, and from my own body (I know when I got turned around); never the opponent's internals.
//
// Adaptation (stage 30 / research handoff A #8, K171): a defender who has been shown the same thing
// again and again stops buying it - more patient, less eager to leave the floor - but memory fades
// (the counts decay, half-life ~1.5 min), so a player who varies their game gets it back. How fast a
// defender learns is its anticipation / defensive IQ (def.read); none of it is a rating change.
const HALF = 90;                              // (seconds for a remembered count to halve)

export class Memory {
  constructor() {
    this.drives = { left: 0, right: 0 }; this.shots = { in: 0, mid: 0, out: 0 }; this.makes = { in: 0, mid: 0, out: 0 };
    this.fakes = { seen: 0, bit: 0 }; this.crossed = 0; this.moves = 0;
    // as the attacker: how this defender has answered MY fakes
    this.myFakes = { tried: 0, bit: 0 };
  }
  // fade it all a little (everything recent counts more than everything old)
  update(dt) {
    const k = Math.pow(0.5, dt / HALF);
    for (const o of [this.drives, this.fakes, this.myFakes]) for (const key of Object.keys(o)) o[key] *= k;
    this.crossed *= k;
  }
  drive(side) { this.drives[side] = (this.drives[side] || 0) + 1; }
  shot(zone, made) { this.shots[zone]++; if (made) this.makes[zone]++; }
  fake(bit) { this.fakes.seen++; if (bit) this.fakes.bit++; }
  gotCrossed(amt) { this.crossed += Math.min(1.5, 0.5 + amt); }
  myFake(bit) { this.myFakes.tried++; if (bit) this.myFakes.bit++; }
  // (-1 .. 1): which way they tend to go, with a little prior so a couple of drives don't decide it
  driveBias() { const { left, right } = this.drives; return (right - left) / (left + right + 3); }
  makeRate(zone) { return (this.makes[zone] + 1) / (this.shots[zone] + 3); }
  // 0..1: how used to their shot fakes / their moves I am (and so how little I'll buy the next one)
  fakeHab() { return this.fakes.seen / (this.fakes.seen + 3); }
  crossHab() { return this.crossed / (this.crossed + 2.5); }
  // 0..1: how often this defender has gone for my fake (with a prior: the first fake is a coin flip)
  fakeWorks() { return (this.myFakes.bit + 0.5) / (this.myFakes.tried + 1); }
}
