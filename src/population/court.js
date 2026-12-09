// The court's social state: who's here, who's playing whom, who has next, who's shooting around at which
// hoop, who's watching. Pickup rules from the research: winners stay, the next one up plays the winner
// ("got next"), make-it-take-it by the setting's house rules; at the famous run your name decides how
// fast you get on. Pure bookkeeping - the encounter model and (in the game) main drive it.
import { SETTINGS } from './config/settings.js';

export class Court {
  constructor(setting = 'beach') {
    this.setting = setting; this.rules = { ...(SETTINGS[setting]?.rules || {}) };
    this.here = new Map();          // id -> { id, person, group, intent, since, until, doing }
    this.game = null;               // { a, b, since }  (a / b: ids, or 'you')
    this.next = [];                 // the "got next" line (ids, or 'you')
    this.hoops = [[], []];          // ids shooting around at each hoop
    this.log = [];
  }
  has(id) { return this.here.has(id); }
  add(v) { this.here.set(v.id, v); }
  remove(id) {
    this.here.delete(id); this.next = this.next.filter((x) => x !== id);
    for (const h of this.hoops) { const i = h.indexOf(id); if (i >= 0) h.splice(i, 1); }
    if (this.game && (this.game.a === id || this.game.b === id)) this.game = null;
  }
  // somebody calls next (the famous run: a name moves you up the line)
  callNext(id, rep = 0) {
    if (this.next.includes(id)) return this.next.indexOf(id);
    if (this.rules.gate === 'reputation' && rep > 0.6 && this.next.length > 1) this.next.splice(1, 0, id); else this.next.push(id);
    return this.next.indexOf(id);
  }
  // a game starts between a and b (the main hoop)
  start(a, b, t) {
    this.game = { a, b, since: t }; this.next = this.next.filter((x) => x !== a && x !== b);
    for (const h of this.hoops) for (const x of [a, b]) { const i = h.indexOf(x); if (i >= 0) h.splice(i, 1); }
    this.log.push({ t, k: 'start', a, b });
  }
  // a game ends: winners stay, the next one up gets the winner
  finish(winner, loser, t) {
    this.log.push({ t, k: 'finish', winner, loser });
    this.game = null;
    if (this.rules.winnersStay !== false && this.next.length) { const nx = this.next.shift(); this.start(winner, nx, t); return { stays: winner, up: nx }; }
    return { stays: null, up: null };
  }
  shootAround(id, hoop = 1) { if (!this.hoops[hoop].includes(id)) this.hoops[hoop].push(id); }
  waiting() { return this.next.length; }
}
