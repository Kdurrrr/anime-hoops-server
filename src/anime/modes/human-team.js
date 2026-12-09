// Your controller in a team game (anime-02, Agent 12). It wraps the page's HumanController (control/human.js) - the
// same keys, the same K tap / K hold defense, the same shot keys - with what a team game needs:
//   - the 1v1 check-up never runs (HumanController.checkUp reads a check spot and a one-man offense the team game
//     doesn't have: it would hand your inbound to the man guarding you). Dead balls are handled here instead:
//       you take it out    the walk to the spot is automatic; with the ball, E passes it in (aimed with WASD), or
//                          your team brain throws it after AUTO_INBOUND s
//       free throws        everyone walks to the line-up by himself; your own: K shoots (auto after AUTO_FT s)
//       anything else      walk freely, no shots, no swipes
//   - K held on defense ("the assist") is your TEAM brain (team/brain.js: your matchup, help, rebounds), not the
//     1v1 AI brain
//   - PASS: E (an edge press) throws a normal pass to the teammate in the direction of the stick (a cone), or with the
//     stick neutral (or nobody in the cone) to the nearest open one. Optional: lobHold > 0 makes a hold of E that long
//     a lob (then a tap passes on the release)
//   - requestPass(receiver, style): later abilities ask for a pass to a given teammate through the same path
// info.hint is the 1v1 controller's hint where it applies, else the team's ('E: pass to Riku'...); info.receiver is
// who E would pass to right now (for a marker).
import { HumanController } from '../../control/human.js';
import { COURT, MID_X } from '../../team/court.js';

export const PASS = {
  cone: 0.8,             // (rad) half-angle of the stick's cone
  open: 4,               // (ft) a teammate with no opponent this close is open
  sticky: 0.6,           // (s) a pass asked for keeps being asked for this long (mid-dribble it waits for the hand)
  z: 4.3,                // (ft) thrown at the chest
  minD: 3, maxD: 70,     // (ft) range of a pass
};
export const AUTO_INBOUND = 3;      // (s) holding the inbound this long: it goes to whoever your team brain picks
export const AUTO_FT = 6;           // (s) at the line this long: the shot goes up by itself
const NONE = { dir: { x: 0, y: 0 }, moves: [], arrows: [] };
const wrapA = (a) => Math.atan2(Math.sin(a), Math.cos(a));

// the teammate a pass goes to: the stick's direction (a cone) first, else the nearest open one, else the most open
export function pickReceiver(p, game, dir = null, mates = null) {
  mates = (mates || game.teams[p.rec.team].onCourt.map((r) => r.a)).filter((q) => q !== p && !q.down);
  const opp = game.teams[1 - p.rec.team].onCourt.map((r) => r.a);
  const info = mates.map((q) => {
    const dx = q.pos.x - p.pos.x, dy = q.pos.y - p.pos.y, d = Math.hypot(dx, dy);
    let od = 99; for (const o of opp) od = Math.min(od, Math.hypot(o.pos.x - q.pos.x, o.pos.y - q.pos.y));
    return { q, d, od, ang: Math.atan2(dy, dx) };
  }).filter((x) => x.d >= PASS.minD && x.d <= PASS.maxD);
  if (!info.length) return null;
  const dl = dir ? Math.hypot(dir.x, dir.y) : 0;
  if (dl > 0.3) {
    const a = Math.atan2(dir.y, dir.x);
    const inCone = info.map((x) => ({ ...x, off: Math.abs(wrapA(x.ang - a)) })).filter((x) => x.off < PASS.cone).sort((x, y) => (x.off + x.d * 0.004) - (y.off + y.d * 0.004));
    if (inCone.length) return { q: inCone[0].q, why: 'aimed' };
  }
  const open = info.filter((x) => x.od > PASS.open).sort((x, y) => x.d - y.d);
  if (open.length) return { q: open[0].q, why: 'open' };
  return { q: info.sort((x, y) => y.od - x.od)[0].q, why: 'most open' };
}

// the input for a pass from p to q (any athlete - the AI's abilities can use it too): led to where q will be,
// never out of bounds
export function passInput(p, q, style = 'normal') {
  const d = Math.hypot(q.pos.x - p.pos.x, q.pos.y - p.pos.y), tf = Math.max(0.28, Math.min(0.9, d / 22)) * (style === 'lob' ? 1.4 : 1);
  const x = Math.max(COURT.x + 1, Math.min(COURT.x + COURT.w - 1, q.pos.x + q.vel.x * tf));
  const y = Math.max(COURT.y + 1, Math.min(COURT.y + COURT.h - 1, q.pos.y + q.vel.y * tf));
  return { moves: ['pass'], passTo: { x, y, z: PASS.z, who: q, style }, faceAt: Math.atan2(y - p.pos.y, x - p.pos.x) };
}

export class TeamHumanController {
  // source: () => the frame's raw input (main.js readInput: the same function the page's HumanController reads)
  // passSource: () => ({ presses, down }) E presses since the last read and whether E is down; without one the raw
  //             input's own `pass` (presses or true) and `passHeld` fields are read
  constructor(game, { source, passSource = null, lobHold = 0 } = {}) {
    this.g = game; this.source = source || (() => null); this.passSource = passSource; this.lobHold = lobHold;
    this.inner = new HumanController(() => this.raw);
    this.info = this.inner.info;
    this.t = 0; this.pending = null; this.request = null; this.eT = null; this.brainOut = null;
    this.passes = 0;
  }
  // an ability's pass: to this teammate, this style, the next time the ball is in your hands to throw (within 0.6 s)
  requestPass(receiver, style = 'normal') {
    const p = this.p, g = this.g;
    if (!p?.rec || !receiver?.rec || receiver.rec.game !== g || receiver.rec.team !== p.rec.team || receiver === p) return { ok: false, reason: 'not a teammate' };
    if (!p.ball) return { ok: false, reason: 'no ball' };
    this.request = { q: receiver, style, t: this.t };
    return { ok: true };
  }
  read(p, world, dt) {
    const g = this.g, rec = p.rec;
    this.p = p; this.t += dt;
    const raw0 = this.raw = this.source() || NONE;
    // E: presses this frame, and the hold (for the optional lob)
    const ps = this.passSource ? this.passSource() || {} : { presses: raw0.pass === true ? 1 : +raw0.pass || 0, down: !!raw0.passHeld };
    let press = null;
    if (this.lobHold > 0) {
      if (ps.presses && this.eT == null) this.eT = 0;
      if (this.eT != null) {
        this.eT += dt;
        if (this.eT >= this.lobHold) { press = 'lob'; this.eT = null; }
        else if (!ps.down) { press = 'normal'; this.eT = null; }
      }
    } else if (ps.presses) press = 'normal';
    if (this.request && this.t - this.request.t > PASS.sticky) this.request = null;
    if (!rec || rec.game !== g || !g.isIn(p)) { this.info.hint = ''; return { ...raw0, moves: [] }; }
    // your team brain watches the whole time (the K-hold assist, the automatic walks at dead balls)
    this.brainOut = rec.brain.read(p, world, dt);
    this.inner.assist = { read: () => this.brainOut, info: rec.brain.info };
    if (!p.ball) this.pending = null;
    const st = g.state, I = g.inb, F = g.fts;
    this.info.role = g.roleOf(p); this.info.receiver = null;
    // ---- dead time: over, before the start
    if (st === 'over' || st === 'pre' || st === 'break' || st === 'timeout') { this.info.hint = ''; return { ...raw0, moves: [], shootHeld: false }; }
    // ---- free throws
    if (st === 'ft' && F) {
      if (F.rec === rec && p.ball && F.given) {
        if (g.time - F.givenT > AUTO_FT) { this.info.hint = 'free throw'; return this.brainOut; }
        this.info.hint = 'free throw: K';
        const face = Math.atan2(F.hoop.y - p.pos.y, F.hoop.x - p.pos.x);
        return { ...raw0, dir: { x: 0, y: 0 }, faceAt: face, moves: (raw0.moves || []).filter((m) => m === 'shot') };
      }
      this.info.hint = F.rec === rec ? 'to the line' : 'free throws';
      return this.brainOut;
    }
    // ---- you take it out
    if (st === 'inbound' && I && I.who === rec && !I.passed) {
      if (!p.ball) { this.info.hint = 'taking it out'; return this.brainOut; }
      const wait = g.time - (I.givenT ?? g.time);
      const want = this.request || (press ? { q: pickReceiver(p, g, raw0.dir)?.q, style: press } : null);
      if (want?.q) { this.request = null; return this.throw(p, want.q, want.style); }
      if (wait > AUTO_INBOUND) { this.info.hint = 'inbounding'; return this.brainOut; }
      const R = pickReceiver(p, g, raw0.dir); this.info.receiver = R?.q || null;
      this.info.hint = `E: inbound${R ? ' to ' + R.q.name : ''} (${Math.ceil(AUTO_INBOUND - wait)})`;
      return { dir: { x: 0, y: 0 }, moves: [], arrows: [], faceAt: Math.atan2(COURT.y + COURT.h / 2 - p.pos.y, MID_X - p.pos.x), hold: true };
    }
    // ---- any other dead ball: walk, nothing else
    if (g.phase === 'dead') { this.info.hint = ''; return { ...raw0, moves: [], shootHeld: false }; }
    // ---- live: the 1v1 controller's keys, seeing the team game
    let out = this.inner.read(p, this.view(world), dt);
    if (p.ball) {
      const want = this.request || (press ? { q: pickReceiver(p, g, raw0.dir)?.q, style: press } : null);
      if (want?.q && !p.move?.shot && !p.sc?.pending && p.move?.name !== 'pass') { this.request = null; return this.throw(p, want.q, want.style, out); }
      // a pass already asked for: keep asking until it's out (a dribble move or a hop finishes first)
      if (this.pending && this.t - this.pending.t < PASS.sticky) {
        const P = this.pending, again = !p.move && p.queued !== 'pass' && p.grounded;
        out = { ...out, passTo: P.passTo, faceAt: P.faceAt, shootHeld: false, moves: [...(out.moves || []).filter((m) => m !== 'shot' && m !== 'toss'), ...(again ? ['pass'] : [])] };
        this.info.hint = `passing to ${P.passTo.who.name}`;
        return out;
      }
      const R = pickReceiver(p, g, raw0.dir); this.info.receiver = R?.q || null;
      if (!this.info.hint && R) this.info.hint = `E: pass to ${R.q.name}`;
    }
    return out;
  }
  throw(p, q, style, base = null) {
    const P = passInput(p, q, style);
    this.pending = { passTo: P.passTo, faceAt: P.faceAt, t: this.t };
    this.passes++;
    this.info.hint = `passing to ${q.name}`; this.info.receiver = q;
    const b = base || NONE;
    return { ...b, dir: base ? b.dir : { x: 0, y: 0 }, moves: [...(b.moves || []).filter((m) => m !== 'shot' && m !== 'toss' && m !== 'pass'), 'pass'], passTo: P.passTo, faceAt: P.faceAt, shootHeld: false };
  }
  // the world as the 1v1 controller should see it: this game, the other team as "the" opponents, the game's balls
  // as its own (it skips balls that carry a scene)
  view(world) {
    const g = this.g, p = this.p;
    return {
      matchOf: () => g, match: g, time: world.time, events: world.events,
      athletes: g.teams[1 - p.rec.team].onCourt.map((r) => r.a),
      balls: world.balls.map((b) => (b.scene === g.scene ? { x: b.x, y: b.y, z: b.z, vx: b.vx, vy: b.vy, vz: b.vz, shot: b.shot, why: b.why, scene: null } : b)),
    };
  }
}
