// Buzz: word getting around that somebody worth seeing is at the court. Somebody with a name who gets
// recognised raises it (by how far their name reaches); it fades with a half-life once they leave or
// people stop talking. Buzz brings more people to the court and makes people stay and watch.
import { BUZZ, DRAW, RECOGNIZE } from './config/fame.js';

export class Buzz {
  constructor() { this.v = 0; this.peak = 0; }
  // dtMin: game minutes; recognised: fame reach (0-7) of each recognised person here
  update(dtMin, recognised = []) {
    for (const s of recognised) this.v += BUZZ[s] * dtMin * 0.25;
    this.v *= Math.pow(0.5, dtMin / 20);                     // (half-life: 20 game minutes)
    this.v = Math.min(3, this.v); this.peak = Math.max(this.peak, this.v);
    return this.v;
  }
  arrivalsK() { return 1 + 0.8 * this.v; }
  watchK() { return 1 + 1.2 * this.v; }
}
// will somebody here recognise a person with this reach? (interest 0..1: how into basketball they are)
export const recognises = (r, scope, interest = 0.5) => r.R() < RECOGNIZE[Math.min(7, scope)] * (0.3 + 1.1 * interest);
// how many more people stop and watch because of who's playing
export const drawOf = (scope) => DRAW[Math.min(7, scope)];
