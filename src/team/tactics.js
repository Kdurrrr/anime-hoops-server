// Team-level tactics (nba-01, spec 05 sections 7, 9, 11, 15): what the team is doing, shared by its five
// players so they act as one instead of five people chasing the ball. Re-read a few times a second (cheap):
//   offense   the alignment for this lineup (five-out with five shooters, four-out one-in, three-out two-in with
//             two bigs who don't shoot), each off-ball player's spot in it (shooters to the corners and wings,
//             non-shooting bigs to the dunker spot / low post), and the action: nothing called (read and play),
//             or a ball screen (the best screener comes up and sets it when the handler has been stuck a while)
//   defense   man-to-man matchups (position to position at a change of possession; whoever's nearest while the
//             other team is running, matched back up once everyone is in the half court), the one helper at the
//             rim when a drive gets past its defender (the rim protector if he's on the weak side, else the
//             nearest weak-side defender), and which shooters get no help sag
// Everything a player decides for himself (when to cut, when to shoot, when to step up) is in team/brain.js.
import { spot, ALIGN, isInside, where } from './court.js';
import { POSITIONS } from './roster.js';

export class Tactics {
  constructor(game, team) {
    this.g = game; this.team = team;
    this.align = 'fourOutOneIn'; this.slot = new Map();       // record -> spot name
    this.action = null;                                         // { kind: 'pnr', handler, screener, side, t0 }
    this.match = new Map();                                     // my defender record -> the offensive record he guards
    this.helper = null; this.t = 0; this.handlerStuckT = 0; this.lastHolder = null;
  }
  get mine() { return this.g.teams[this.team].onCourt; }
  get theirs() { return this.g.teams[1 - this.team].onCourt; }

  update(dt) {
    this.t += dt;
    const g = this.g;
    if (g.off === this.team) this.offense(dt); else this.action = null;
    this.defense(dt);
  }

  // ---- offense
  offense(dt) {
    const g = this.g, hoop = g.attack[this.team], holder = g.holderRec;
    const off = this.mine.filter((r) => r !== holder);
    // the alignment fits the lineup: count the four off-ball players who are real threats from three
    const shooters = off.filter((r) => r.roles.shooter > 0.6 || r.tend.three > 0.5).length;
    this.align = shooters >= 4 ? 'fiveOut' : shooters === 3 ? 'fourOutOneIn' : 'threeOutTwoIn';
    const spots = ALIGN[this.align];
    // fill the inside spots with the least-shooting bigs, then the corners with the best catch-and-shoot players
    const free = [...spots], left = [...off];
    this.slot.clear();
    const inside = free.filter(isInside);
    for (const s of inside) { left.sort((a, b) => (b.roles.big - b.roles.shooter) - (a.roles.big - a.roles.shooter)); const r = left.shift(); if (r) this.slot.set(r, s); free.splice(free.indexOf(s), 1); }
    const corners = free.filter((s) => /corner/.test(s));
    for (const s of corners) { left.sort((a, b) => b.roles.shooter - a.roles.shooter); const r = left.shift(); if (r) this.slot.set(r, s); free.splice(free.indexOf(s), 1); }
    // the rest: each to the nearest remaining spot
    for (const r of left) {
      let best = null, bd = 1e9;
      for (const s of free) { const P = spot(hoop, s), d = Math.hypot(P.x - r.a.pos.x, P.y - r.a.pos.y); if (d < bd) { bd = d; best = s; } }
      if (best) { this.slot.set(r, best); free.splice(free.indexOf(best), 1); }
    }
    // the action: a ball screen when the handler has been stuck in the half court (no pass, no shot) for a while
    if (holder && holder !== this.lastHolder) { this.lastHolder = holder; this.handlerStuckT = 0; if (this.action && this.action.handler !== holder) this.action = null; }
    const wh = holder ? where(hoop, holder.a.pos.x, holder.a.pos.y) : null;
    if (holder && wh.front && wh.D < 32 && g.state === 'live') this.handlerStuckT += dt; else this.handlerStuckT = 0;
    if (this.action && (g.t - this.action.t0 > 6.5 || !holder || holder !== this.action.handler)) this.action = null;
    // (calibration) the first action of a half-court possession is called as the handler gets there - an NBA offense
    // runs something before it settles for a jumper; waiting until he'd been stuck 2.2 s, it rarely ran at all (shots
    // came 1-4 s after crossing half court, and possessions were 10 s against 15). Later ones: when he's stuck
    if (this.firstFor !== g.possStartT) { this.firstFor = g.possStartT; this.firstCalled = false; }
    const early = g.time - g.possStartT < 7 && /rebound|steal|turnover|loose/.test(g.possWhy);
    const stuckFor = !this.firstCalled && !early ? 0.5 : 2.2;
    if (!this.action && holder && this.handlerStuckT > stuckFor && holder.roles.handler > 0.5) {
      this.firstCalled = true;
      const cands = off.filter((r) => r.roles.screener > 0.45).sort((a, b) => b.roles.screener * (0.6 + 0.4 * b.tend.pnr) - a.roles.screener * (0.6 + 0.4 * a.tend.pnr));
      const scr = cands[0];
      if (scr && this.g.rng() < 0.35 + 0.5 * holder.tend.pnr) {
        const side = wh.side >= 0 ? -1 : 1;                 // (attack toward the middle)
        this.action = { kind: 'pnr', handler: holder, screener: scr, side, t0: g.t, roll: scr.roles.shooter > 0.62 && scr.tend.three > 0.45 ? 'pop' : 'roll', set: false };
        g.stats.say('play', `${this.g.teams[this.team].name}: ball screen ${scr.name} for ${holder.name} (${this.action.roll})`, { team: this.team });
      }
      this.handlerStuckT = 0;
    }
  }
  slotSpot(r) { const s = this.slot.get(r); return s ? { name: s, ...spot(this.g.attack[this.team], s) } : null; }

  // ---- defense: matchups, the helper
  defense() {
    const g = this.g, defHoop = g.attack[1 - this.team];
    const mine = this.mine, theirs = this.theirs;
    // position to position (the default matchup), fixed for a possession; repaired if a player left the floor
    const needs = mine.some((r) => !this.match.has(r) || !theirs.includes(this.match.get(r))) || this.match.size !== mine.length;
    if (needs || this.rematch) {
      this.rematch = false; this.match.clear();
      const open = [...theirs];
      const pi = (r) => POSITIONS.indexOf(r.pos);
      for (const r of [...mine].sort((a, b) => pi(a) - pi(b))) {
        open.sort((a, b) => Math.abs(pi(a) - pi(r)) - Math.abs(pi(b) - pi(r)) || Math.hypot(a.a.pos.x - r.a.pos.x, a.a.pos.y - r.a.pos.y) - Math.hypot(b.a.pos.x - r.a.pos.x, b.a.pos.y - r.a.pos.y));
        const o = open.shift(); if (o) this.match.set(r, o);
      }
    }
    // the helper at the rim: the defense's weak-side rim protector, else the nearest weak-side defender to the rim
    const h = g.holderRec;
    this.helper = null;
    if (h && g.off === 1 - this.team) {
      const hb = h.a.pos, side = Math.sign(hb.y - defHoop.y) || 1, onBall = [...this.match].find(([, o]) => o === h)?.[0];
      const weak = mine.filter((r) => r !== onBall && Math.sign(r.a.pos.y - defHoop.y) !== side);
      const pool = weak.length ? weak : mine.filter((r) => r !== onBall);
      pool.sort((a, b) => (Math.hypot(a.a.pos.x - defHoop.x, a.a.pos.y - defHoop.y) - 6 * a.roles.rimProtector) - (Math.hypot(b.a.pos.x - defHoop.x, b.a.pos.y - defHoop.y) - 6 * b.roles.rimProtector));
      this.helper = pool[0] || null;
    }
    // (nba-04) a switch on the ball screen (the coach's `pnrD`): once the screen is set, the two defenders trade men
    const OA = g.tactics[1 - this.team].action;
    if (OA?.kind === 'pnr' && OA.set && !OA.switched && (g.teams[this.team].coach.pnrD ?? 'drop') === 'switch') {
      const dH = [...this.match].find(([, o]) => o === OA.handler)?.[0], dS = [...this.match].find(([, o]) => o === OA.screener)?.[0];
      if (dH && dS) { this.match.set(dH, OA.screener); this.match.set(dS, OA.handler); OA.switched = true; g.stats.say('switch', `${g.teams[this.team].name} switch: ${dS.name} onto ${OA.handler.name}, ${dH.name} onto ${OA.screener.name}`, { team: this.team }); }
    }
    // (nba-03) the rotation: while the helper is helping, the defender nearest his man (not the one on the ball)
    // takes that man; it holds for that help, and ends with it
    const helping = this.helpingBy && g.time - (this.helpingT ?? -9) < 0.5 && h && g.off === 1 - this.team;
    if (!helping) this.rotate = null;
    else if (!this.rotate || this.rotate.helper !== this.helpingBy) {
      const hm = this.match.get(this.helpingBy), onBall = [...this.match].find(([, o]) => o === h)?.[0];
      const by = hm ? mine.filter((r) => r !== onBall && r !== this.helpingBy).sort((a, b) => Math.hypot(a.a.pos.x - hm.a.pos.x, a.a.pos.y - hm.a.pos.y) - Math.hypot(b.a.pos.x - hm.a.pos.x, b.a.pos.y - hm.a.pos.y))[0] : null;
      this.rotate = by && hm !== h ? { helper: this.helpingBy, by, to: hm, t: g.time } : null;
      if (this.rotate) g.stats.say('rotate', `${g.teams[this.team].name}: ${by.name} rotates to ${hm.name}`, { team: this.team });
    }
  }
  guarding(r) { return this.match.get(r) || null; }
  guardOf(offRec) { for (const [d, o] of this.match) if (o === offRec) return d; return null; }
}
