// The encounter model: who comes to the court, when, with whom, and what they want - as a pure,
// seeded simulation in game minutes (Node can run hundreds of days of it; the game drives the same
// model in real time and embodies whoever's there: population/embody.js).
//
// Arrivals: groups arrive as a Poisson process. The rate is the setting's base x its popularity x the
// hour and weekday x the weather x the buzz. Each group is led by somebody from the area whose week puts
// them here now, or by a visitor. Then companions come along:
//   - area people bring their group (friends, teammates; a parent brings the kids)
//   - visitors bring friends or teammates of a similar age, a parent brings kids under 14
//   - a creator brings a camera person and fans
// Everyone picks an intent (intents.js), stays a while (their life's `stay`) and leaves. The court
// (court.js) keeps the "got next" line; the buzz (buzz.js) rises when somebody with a name is recognised.
import { stream } from './rng.js';
import { makePerson, makeCompanion } from './person.js';
import { intentWeights } from './intents.js';
import { Court } from './court.js';
import { Buzz, recognises } from './buzz.js';
import { SETTINGS } from './config/settings.js';
import { AREA } from './config/area.js';
import { when as whenOf } from './calendar.js';
import { SITUATIONS } from './config/lives.js';

// how much a week puts somebody at the court at this moment (the same rule as the area's schedules)
export function scheduleWeight(life, W) {
  const S = SITUATIONS[life.situation]; let w = 0;
  for (const win of S.schedule) {
    const dayOk = win.days === 'any' || (win.days === 'weekend') === W.weekend;
    if (!dayOk || W.hour < win.from || W.hour >= win.to) continue;
    if (win.school && (W.summer || W.weekend)) continue;
    if (win.summer && !W.summer) continue;
    w = Math.max(w, win.p);
  }
  return w;
}

// groups per game hour at a court of popularity 1, by hour of day (weekday / weekend)
export const ARRIVALS = {
  base: 7,
  weekday: [0, 0, 0, 0, 0, 0, 0.15, 0.35, 0.45, 0.4, 0.4, 0.45, 0.6, 0.55, 0.5, 0.75, 1.1, 1.35, 1.45, 1.3, 1, 0.6, 0.3, 0.1],
  weekend: [0, 0, 0, 0, 0, 0, 0.15, 0.45, 0.8, 1.05, 1.2, 1.3, 1.3, 1.25, 1.2, 1.2, 1.25, 1.3, 1.25, 1.1, 0.85, 0.55, 0.3, 0.1],
  rain: 0.15,
};
const hourCurve = (h, weekend) => { const a = weekend ? ARRIVALS.weekend : ARRIVALS.weekday, i = Math.floor(h) % 24, f = h - Math.floor(h); return a[i] * (1 - f) + a[(i + 1) % 24] * f; };

export class Encounters {
  // area: an Area (or null: visitors only); you: { age, rep, memory(id) }
  constructor({ area = null, setting = 'beach', rarity = 'lively', seed = 1, you = null } = {}) {
    this.area = area; this.setting = setting; this.rarity = rarity; this.S = SETTINGS[setting];
    this.r = stream(seed, 801); this.seed = seed; this.n = 0;
    this.court = new Court(setting); this.buzz = new Buzz();
    this.you = you || { age: 24, rep: 0, memory: () => null };
    this.events = []; this.t = 0;               // game minutes since start
  }
  get present() { return [...this.court.here.values()]; }
  // one step of dtMin game minutes at (day, hour); env: { raining, youThere, gameOn }
  step(dtMin, day, hour, env = {}) {
    const W = whenOf(day, hour), r = this.r; this.t += dtMin; const out = [];
    // leaving: stayed long enough (a group leaves together, with its leader)
    for (const v of this.present) if (this.t >= v.until && !v.leaderId) { for (const u of this.present) if (u.groupId === v.groupId) { this.court.remove(u.id); out.push({ k: 'leave', id: u.id, t: this.t }); } }
    // arrivals
    const rate = ARRIVALS.base * (this.S.popularity ?? 0.6) * hourCurve(hour, W.weekend) * (env.raining ? ARRIVALS.rain : 1) * this.buzz.arrivalsK();
    const n = this.poisson(rate * dtMin / 60);
    for (let i = 0; i < n; i++) { const g = this.arrive(W, env); if (g) out.push(g); }
    // the main hoop: the first two in line play (you're elsewhere in a pure sim); winners stay
    const C = this.court;
    if (!C.game && C.next.length >= 2 && !env.youPlaying) { const a = C.next.shift(), b = C.next.shift(); C.start(a, b, this.t); C.game.until = this.t + 12 + r.R() * 8; out.push({ k: 'game', a, b, t: this.t }); }
    if (C.game && this.t >= C.game.until) {
      const A = C.here.get(C.game.a), B = C.here.get(C.game.b);
      if (!A || !B) C.game = null;
      else {
        const pA = 1 / (1 + Math.exp(-(A.person.ovr - B.person.ovr) / 5)), aWins = r.R() < pA, win = aWins ? A : B, lose = aWins ? B : A;
        out.push({ k: 'result', winner: win.id, loser: lose.id, t: this.t });
        lose.intent = r.R() < 0.5 ? 'waitNext' : 'watch'; if (lose.intent === 'waitNext') { lose.queuedAt = this.t; C.callNext(lose.id, 0); }
        const res = C.finish(win.id, lose.id, this.t);
        if (res.up) { C.game.until = this.t + 12 + r.R() * 8; const up = C.here.get(res.up); if (up) up.waited = this.t - (up.queuedAt ?? up.since); out.push({ k: 'game', a: win.id, b: res.up, t: this.t }); }
      }
    }
    // waiting too long for next: go shoot around instead
    for (const id of [...C.next]) { const v = C.here.get(id); if (v && this.t - (v.queuedAt ?? v.since) > v.patience) { C.next = C.next.filter((x) => x !== id); v.intent = 'shootAround'; v.gaveUp = true; } }
    // buzz: anybody with a name here who people recognise
    const rec = [];
    for (const v of this.present) if (v.recognized) rec.push(v.person.fame.top);
    this.buzz.update(dtMin, rec);
    this.events.push(...out);
    return out;
  }
  poisson(mu) { let k = 0, p = Math.exp(-mu), s = p, u = this.r.R(); while (u > s && k < 20) { k++; p *= mu / k; s += p; } return k; }
  // a group shows up (forced: { person, intent } - the dev panel bringing somebody in particular; without it
  // every draw is as before)
  arrive(W, env, forced = null) {
    const r = this.r, seed = (Math.imul(this.seed, 131) + (++this.n) * 7919) >>> 0;
    let leader = forced?.person || null;
    if (!leader && this.area && r.R() < (AREA.localShare[this.setting] ?? 0.4)) {
      const exclude = [...this.court.here.keys()];
      const id = this.area.pick(r, { hour: W.hour, weekday: W.weekday, summer: W.summer, setting: this.setting, exclude });
      if (id) leader = this.area.person(id);
    }
    if (!leader) {
      leader = makePerson(seed, { setting: this.setting, rarity: this.rarity, exclude: this.area ? AREA.visitorExclude : [] });
      // (a visitor comes in proportion to how much their week puts them at the court now: students not in
      // school, workers after work, parents in the evening - a tourist whenever they like)
      const sw = scheduleWeight(leader.life, W);
      if (r.R() > Math.min(1, sw / 1.2)) return null;
    }
    if (this.court.has(leader.id)) return null;
    const groupId = 'G' + this.n, members = [leader], extras = [];
    const L = leader.life;
    // the group
    const ag = this.area && leader.area?.group ? this.area.group(leader.area.group) : null;
    if (ag && ag.kind !== 'teammates') { for (const id of ag.members) if (id !== leader.id && !this.court.has(id) && r.R() < 0.6) members.push(this.area.person(id)); }
    else if (ag?.kind === 'teammates' && r.R() < 0.5) { for (const id of ag.members) if (id !== leader.id && !this.court.has(id) && members.length < 4 && r.R() < 0.2) members.push(this.area.person(id)); }
    else if (L.companions === 'friends' || L.companions === 'teammates') {
      const k = 1 + Math.floor(r.R() * 3);
      for (let i = 0; i < k; i++) members.push(makePerson((seed + 101 * (i + 1)) >>> 0, { setting: this.setting, rarity: this.rarity, exclude: this.area ? AREA.visitorExclude : [], constraints: { age: Math.max(14, leader.identity.age + Math.round((r.R() - 0.5) * 6)), notable: false, local: leader.identity.local, ...(L.companions === 'teammates' && leader.pathway ? { pathway: leader.pathway } : {}) } }));
    }
    // kids (never players): a parent's, from the area's family or generated
    const kids = ag?.kind === 'family' ? this.area.kidsOf(leader.id) : L.companions === 'kids' ? Array.from({ length: Math.max(1, L.kids) }, (_, i) => makeCompanion(seed + 7 * (i + 1))) : [];
    for (const k of kids) extras.push({ person: k, role: 'kid' });
    // a creator's crew: a camera, fans (people who come to watch, not to play)
    if (leader.notable?.entourage) { for (let i = 0; i < leader.notable.entourage.camera; i++) extras.push({ role: 'crew' }); for (let i = 0; i < leader.notable.entourage.fans; i++) extras.push({ role: 'fan' }); }
    const stayMin = L.stay[0] + r.R() * (L.stay[1] - L.stay[0]);
    const notableHere = this.present.some((v) => v.person.notable || (v.person.fame?.top ?? 0) >= 5);
    const ctx = { you: this.you, youThere: env.youThere !== false, gameOn: !!(env.gameOn || this.court.game), groupSize: members.length, notableHere };
    const visits = [];
    members.forEach((p, i) => {
      const intent = i === 0 && forced?.intent ? forced.intent : this.r.wpick(intentWeights(p, ctx));
      const v = { id: p.id, person: p, groupId, leaderId: i ? leader.id : null, intent, since: this.t, until: this.t + stayMin, recognized: false, role: i ? 'friend' : 'leader' };
      // somebody with a name: does anybody here (or arriving) recognise them?
      if (p.fame.top > 0) v.recognized = recognises(r, p.fame.top, 0.6) || p.fame.top >= 6;
      v.patience = 20 + r.R() * 15;
      if (intent === 'waitNext') { v.queuedAt = this.t; this.court.callNext(p.id, p.fame.top / 7); }
      if (intent === 'shootAround' || intent === 'groupRun' || intent === 'practice') this.court.shootAround(p.id, 1);
      this.court.add(v); visits.push(v);
    });
    for (const e of extras) { const id = `${groupId}-${e.role}-${extras.indexOf(e)}`; const v = { id, person: e.person || { id, identity: { age: 30 }, fame: { top: 0 }, companion: true }, groupId, leaderId: leader.id, intent: e.role === 'kid' ? (e.person?.shootsAround ? 'shootAround' : 'watch') : 'watch', since: this.t, until: this.t + stayMin, role: e.role, extra: true }; this.court.add(v); visits.push(v); }
    return { k: 'arrive', t: this.t, groupId, leader: leader.id, size: visits.length, visits };
  }
  // how many are watching now: the people here to watch + passers-by drawn in by who's playing
  watchers() {
    let w = 0, top = 0;
    for (const v of this.present) { if (v.intent === 'watch' || v.intent === 'hesitate' || v.role === 'fan' || v.role === 'crew') w++; if (v.recognized) top = Math.max(top, v.person.fame.top); }
    // (a name on the court pulls the whole crowd in: the people who came to watch and the ones walking by)
    const S = this.S, base = (S.crowd ?? 1) * (S.popularity ?? 0.6) * 2;
    return Math.round((w + base) * (top ? [1, 1.1, 1.3, 1.7, 2.2, 2.8, 3.6, 5][top] : 1) * this.buzz.watchK());
  }
}
