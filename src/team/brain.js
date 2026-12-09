// A player's brain in a team game (nba-01, spec 05 sections 7-16, 27-28). Like every controller it only produces
// the shared input ({dir, sprint, speed, faceAt, moves, arrows, passTo, def, ...}) and the body does the rest.
// It sees teammates and opponents through its own perception (ai/perception.js: late, noisy, what's visible) and
// the public game state (score, clocks, who has the ball); never another player's input or plan.
//
// Layers (each a few lines that call into the shared pieces):
//   the team       team/tactics.js: the alignment and my spot in it, the called action (a ball screen), my
//                  defensive matchup, whether I'm the helper at the rim
//   my role now    with the ball / a pass coming to me / without the ball on offense / on the ball on defense /
//                  off the ball on defense / a shot up / a rebound or loose ball / an inbound / dead time
//   the individual the existing 1v1 pieces, unchanged: the on-ball defense (ai/brain.js defend), the handler's
//                  read and moves (ai/offense/attack.js), containment and arrival (ai/defense/contain.js),
//                  defensive responsibilities (defense/assignment.js)
// Decisions have commitment (a cut lasts until it's done or plainly failed; a pass isn't thrown back at once) and
// think at 30 Hz with the ball or on it, 10 Hz otherwise (between thoughts the last input is held).
import { AIBrain } from '../ai/brain.js';
import { Perception } from '../ai/perception.js';
import { mulberry32 } from '../ai/rng.js';
import { attack } from '../ai/offense/attack.js';
import { arrive } from '../ai/defense/contain.js';
import { assignmentInput } from '../defense/assignment.js';
import { at, spot, where, MID_X, COURT, THREE_R, CORNER_Y } from './court.js';

const NONE = () => ({ dir: { x: 0, y: 0 }, moves: [], arrows: [] });
// (calibration) how far a shooter on the move travels between deciding on a jumper and its release, in seconds of his
// speed at the decision: measured on Game 7 games (with jump shooters planting, oneOnOne), the distance to the basket
// dropped by 0.16-0.28 s of it over five pull-ups off a drive, median 0.25 (jumpers drifting across: ~0.1). Moving
// away (a fade, a step back) the gather stops him where he is: -0.1 to +0.1 ft over three fades at 5-8 ft/s. And
// the jump itself goes toward the rim (shoot/controller.js): from a standstill the ball left the hand 1.5-2.0 ft
// closer than where he stood (four shots, median 1.8) - so a shooter stands a step behind the line
const RELEASE_K = 0.25, RELEASE_OUT = 0, STEP_IN = 1.8;
const cl = (x) => Math.max(0, Math.min(1, x));
const wrapA = (a) => Math.atan2(Math.sin(a), Math.cos(a));
const unit = (x, y) => { const l = Math.hypot(x, y) || 1; return { x: x / l, y: y / l }; };
const rot = (v, a) => ({ x: v.x * Math.cos(a) - v.y * Math.sin(a), y: v.x * Math.sin(a) + v.y * Math.cos(a) });

export class TeamBrain {
  constructor(game, rec) {
    this.g = game; this.rec = rec; this.sub = new AIBrain();
    this.acc = 9; this.last = null; this.t = 0;
    this.info = { role: '-', state: '-', why: '', target: null, pass: null };
    this.hadBall = false; this.holdT = 0; this.cut = null; this.noPassTo = null;
  }
  read(p, world, dt) {
    const s = this.sub;
    if (!s.per) { s.per = new Perception(p); s.rng = mulberry32((((p.seed || 1) * 31 + 5) ^ 0x51) >>> 0); }
    s.per.observe(world);
    s.t += dt; s.behT += dt; s.mem.update(dt); this.t = s.t;
    if (p.ball && !this.hadBall) { this.holdT = 0; this.cut = null; }
    this.hadBall = !!p.ball; if (p.ball) this.holdT += dt;
    this.acc += dt;
    const st = this.g.state, quick = !!p.ball || st === 'rebound' || st === 'loose' || st === 'shot' || this.onBallD || this.passFor(p);
    if (this.acc < (quick ? 1 / 30 : 1 / 10) - 1e-6 && this.last) return { ...this.last, moves: [], arrows: [] };
    this.acc = 0;
    let out;
    try { out = this.decide(p, world) || NONE(); } catch (e) { console.error('team brain', e); out = NONE(); }
    this.last = out;
    return out;
  }
  // what I see of another athlete (perception; truth only before the first look has been recorded)
  see(a) { const s = this.sub.per.seen(a); return s || { pos: a.pos, vel: a.vel, ball: a.ball, grounded: a.grounded, down: a.down, hands: null, chest: null, armLen: a.d.armLen }; }
  ballSeen() {
    const g = this.g, h = g.holder;
    if (h) { const s = this.see(h); return { x: s.pos.x, y: s.pos.y, vx: s.vel.x, vy: s.vel.y, held: true }; }
    const fb = this.sub.per.seenBalls?.() || [];
    let best = null; for (const b of fb) if ((b.ref?.scene ?? b.scene) === g.scene || true) { best = b; break; }
    return best ? { x: best.x, y: best.y, z: best.z, vx: best.vx || 0, vy: best.vy || 0, free: true } : null;
  }
  say(state, why, target = null) { this.info.state = state; this.info.why = why; this.info.target = target; }

  decide(p, world) {
    const g = this.g, r = this.rec, st = g.state;
    this.onBallD = false; this.info.role = g.off == null ? 'loose' : g.off === r.team ? 'offense' : 'defense';
    if (st === 'over' || st === 'break' || st === 'pre' || st === 'timeout') { this.say('waiting', st); return this.walk(p, this.restSpot(p), { slack: 1.2 }); }
    const offense = g.off === r.team;
    if (st === 'ft') return this.freeThrow(p);
    if (st === 'inbound') return this.inbound(p, offense);
    if (p.ball) return this.withBall(p);
    const pb = this.passFor(p);
    if (pb) { this.say('catching', 'a pass for me'); return { ...arrive(p, { x: pb.x + pb.vx * 0.12, y: pb.y + pb.vy * 0.12 }, { slack: 0.1, sprintOk: Math.hypot(pb.x - p.pos.x, pb.y - p.pos.y) > 6 }), moves: [], arrows: [] }; }
    // (nba-05) their pass in the air near me: step into the lane if I can get there first (game/catch.js lets me take it)
    if (!offense && st === 'live') { const ip = this.interceptLane(p); if (ip) { this.say('jumping the lane', `${ip.t.toFixed(2)} s to the ball`, ip); return this.walk(p, ip, { slack: 0.1, sprintOk: true }); } }
    if (st === 'shot') return this.onShot(p, offense);
    if (st === 'rebound' || st === 'loose') return this.chase(p, offense);
    return offense ? this.offBall(p) : this.defend(p);
  }
  // (nba-02) moving with a purpose and a pace: jog to a spot, run in transition and on cuts, sprint only when it matters
  // (arrive alone runs flat out whenever a target is far - an NBA player mostly jogs). Targets stay on the floor in play.
  walk(p, T, opts = {}) {
    // (nba-03: inbound receivers too - a man getting open for the inbound pass stays on the floor, or he catches it out of bounds)
    const g = this.g, live = g.state !== 'break' && g.state !== 'over' && g.state !== 'pre';
    if (live && !opts.out) T = { x: Math.max(COURT.x + 1.2, Math.min(COURT.x + COURT.w - 1.2, T.x)), y: Math.max(COURT.y + 1.2, Math.min(COURT.y + COURT.h - 1.2, T.y)) };
    this.info.target = T;
    const mv = arrive(p, T, { slack: 0.4, ...opts });
    const pace = opts.sprintOk ? 'sprint' : opts.pace || 'jog', k = pace === 'sprint' ? 9 : pace === 'run' ? 0.85 : pace === 'walk' ? 0.3 : pace === 'bring' ? 0.5 : 0.55;
    if (mv.speed != null) mv.speed = Math.min(mv.speed, p.d.runSpeed * k);
    return { ...mv, moves: [], arrows: [] };
  }
  // (nba-04) the time this possession really has: the shot clock, or the game clock when that's less (the last shot of
  // a period). With 31-40 s left and a fresh possession, a team that plays the two-for-one acts as if it had until 27 s
  // left (shoot, get the last possession back)
  clockLeft() {
    const g = this.g, gc = g.clock, sc = g.shotClock, C = g.teams[this.rec.team].coach;
    let c = Math.min(sc, gc);
    const P = g.curPoss;
    if ((C.twoForOne ?? true) && P && P.team === this.rec.team && P.c0 < 40 && P.c0 > 31 && gc - 27 > 3) c = Math.min(c, gc - 27);
    return c;
  }
  // late in the game: +lead / -trailing, and whether it's the last minutes
  late() { const g = this.g, R = g.rules, me = this.rec.team; return { on: g.period >= R.quarters && g.clock < 180, lead: g.score[me] - g.score[1 - me], clock: g.clock }; }
  restSpot(p) { const r = this.rec; return { x: MID_X + (r.team === 0 ? -1 : 1) * (6 + (r.num % 5) * 3), y: COURT.y + COURT.h - 4 }; }
  passFor(p) { for (const b of this.g.world.balls) if (b.scene === this.g.scene && b.why === 'pass' && b.passTo === p && (b.age ?? 1) < 1.6 && !b.heldBy) return b; return null; }

  // the other team's pass, in the air: where it passes nearest me (below 8 ft, within 0.8 s) - worth jumping if a step
  // and my reach get me there before it, and its receiver isn't nearer that spot. Reading it early is def.read; a
  // gambler goes for it from farther (def.gambleK)
  interceptLane(p) {
    const g = this.g;
    for (const b of g.world.balls) {
      if (b.scene !== g.scene || b.why !== 'pass' || b.heldBy || !b.by?.rec || b.by.rec.team === this.rec.team) continue;
      const v2 = b.vx * b.vx + b.vy * b.vy; if (v2 < 25) continue;
      const t = Math.max(0.05, ((p.pos.x - b.x) * b.vx + (p.pos.y - b.y) * b.vy) / v2);
      if (t > 0.8) continue;
      const cx = b.x + b.vx * t, cy = b.y + b.vy * t, cz = b.z + b.vz * t - 16 * t * t;
      if (cz > 8 || cz < 1) continue;
      const d = Math.hypot(cx - p.pos.x, cy - p.pos.y), reach = (p.d.armLen ?? 2.6) + 0.5;
      const read = p.d.def?.read ?? 0.5, gamble = p.d.def?.gambleK ?? 0.3;
      // (a step or two into the lane, not a sprint across the floor: a reaction first - quicker for a reader - then a
      // burst; at most a couple of feet past my reach, more for a gambler. A first version let a defender cover ~15 ft
      // in a second, and every pass was picked off)
      const step = Math.min(0.8 + 2.5 * gamble, (p.d.runSpeed ?? 20) * 0.45 * (0.6 + 0.8 * gamble) * Math.max(0, t - (0.3 - 0.15 * read)));
      if (t < 0.12 || d - reach > step) continue;
      const q = b.passTo; if (q && Math.hypot(q.pos.x - cx, q.pos.y - cy) < d) continue;
      return { x: cx, y: cy, t };
    }
    return null;
  }

  // ---------------------------------------------------------------- with the ball
  withBall(p) {
    const g = this.g, r = this.rec, team = r.team, atk = g.attack[team];
    const mates = g.teams[team].onCourt.filter((q) => q !== r), opp = g.teams[1 - team].onCourt;
    const me = where(atk, p.pos.x, p.pos.y);
    // the defender that matters: the nearest one between me and the basket (else the nearest)
    let def = null, dd = 1e9;
    for (const o of opp) {
      const s = this.see(o.a), d = Math.hypot(s.pos.x - p.pos.x, s.pos.y - p.pos.y), ahead = ((s.pos.x - p.pos.x) * (atk.x - p.pos.x) + (s.pos.y - p.pos.y) * (atk.y - p.pos.y)) / Math.max(1, me.D);
      const k = d - (ahead > 0 ? 2 : 0);
      if (k < dd) { dd = k; def = o; }
    }
    const sDef = def ? this.see(def.a) : null, gap = sDef ? Math.hypot(sDef.pos.x - p.pos.x, sDef.pos.y - p.pos.y) : 30;
    // ---- my own options: a shot here, a drive
    const own = this.shotValue(p, me, cl((gap - 2.5) / 6));
    // ---- a pass (what each teammate would be worth with the ball, where he'll be when it gets there)
    const P = this.bestPass(p, atk, mates, opp, me);
    this.info.pass = P ? { to: P.q.name, v: +P.v.toFixed(2), own: +own.toFixed(2), open: +P.open.toFixed(2), risk: +P.risk.toFixed(2) } : null;
    const T = g.tactics[team], tend = r.tend, iq = p.d.off?.iq ?? 0.6;
    // (nba-03) catch and shoot: just caught it in the half court out at the arc (or a long way out), not dribbled,
    // the nearest defender still a step or more off - in rhythm, off the catch. The same bar as any jumper; a
    // good catch-and-shoot player values the look more
    // (nba-04) the buzzer: under 1.3 s left on the clock that matters, it goes up from wherever he is
    if (this.clockLeft() < 1.3 && !p.move) { this.say('ball: the buzzer', `${this.clockLeft().toFixed(1)} s left`); return { dir: { x: 0, y: 0 }, speed: 0, moves: ['shot'], arrows: [], shootHeld: false, faceAt: Math.atan2(atk.y - p.pos.y, atk.x - p.pos.x) }; }
    if (this.holdT < 0.55 && p.dr.phase !== 'dribble' && me.front && me.D > 15.5 && me.D < (p.d.shot?.range ?? 24) + 1.5 && this.clockLeft() > 1 && !p.move) {
      // (calibration: judged where it leaves his hand - a catch on the move carries him on, and a three caught running
      // in became a long two; then it's a set-up first, the one-on-one read's stop behind the line or step back)
      const meR = this.releaseAt(p, atk), open = cl((gap - 3) / 5), v = this.shotValue(p, meR, open) * (0.8 + 0.4 * (p.d.team?.catchShoot ?? 0.6)), bar = this.shotBar(p, meR);
      // (and a two is caught and shot with the feet set: wings running the floor caught it at 18-20 ft at 11-14 ft/s and
      // let it go - long twos; on the run he drives it or sets up instead. A three on the run (a hop into it) still goes)
      const running = Math.hypot(p.vel.x, p.vel.y) > 6 && !meR.three;
      if (open > 0.4 && v > bar && !running && meR.three === me.three && !this.stepOut(p, atk, meR, open)) { g.stats.say('look', `${r.name} catch and shoot (${me.D.toFixed(0)} ft, open ${open.toFixed(2)})`, { team }); this.say('catch and shoot', `open ${open.toFixed(2)}, worth ${v.toFixed(2)} > ${bar.toFixed(2)}`); return { dir: { x: 0, y: 0 }, speed: 0, moves: ['shot'], arrows: [], shootHeld: false, faceAt: Math.atan2(atk.y - p.pos.y, atk.x - p.pos.x) }; }
    }
    const minHold = 0.2 + 0.45 * (1 - iq) + (this.holdT < 0.15 ? 0.15 : 0);
    const late = this.clockLeft() < 4;
    if (P && this.holdT > minHold && p.move?.name !== 'shot') {
      // (nba-02) moving the ball: the defense is set (half court, a few seconds in), I'm covered and he's open -
      // the swing is worth it even if he isn't better off (it makes the defense move); a ball-moving team does it more
      const set = me.front && g.time - g.possStartT > 5 && gap < 5.5, swing = set && P.open > 0.5 && this.holdT > 1.0 ? 0.18 * (g.teams[team].coach.ballMove ?? 0.6) + 0.12 * tend.pass : 0;
      const passedUp = this.t - (this.passedUpT ?? -9) < 1.2 ? 0.12 : 0;
      // (calibration: a star keeps it more - the offense goes through him - whatever his assists say)
      const keep = own * (1.05 - 0.35 * tend.pass + (late ? 0.3 : 0)) * (0.8 + 0.5 * (tend.usage ?? 0.5)) + 0.06 - swing - passedUp + (P.q === this.noPassTo && this.t < (this.noPassUntil ?? 0) ? 0.25 : 0);
      if (P.v > keep) return this.throwPass(p, P);
    }
    // ---- run the action (the ball screen: wait for it, then come off it)
    const A = T.action;
    if (A?.kind === 'pnr' && A.handler === r && me.front) {
      const scr = A.screener.a, sd = Math.hypot(scr.pos.x - p.pos.x, scr.pos.y - p.pos.y);
      if (A.set && sd < 7) {
        // come off it: past the screener's shoulder, toward the middle of the floor (calibration: the old rotation's sign
        // sent him toward the sideline at both ends - with the ball screen called every half-court possession, most of
        // the out-of-bounds turnovers came off it). n: across the line to the rim, pointing to the middle
        const u = unit(atk.x - p.pos.x, atk.y - p.pos.y), toMid = Math.sign(atk.y - p.pos.y) || -A.side, n = { x: -u.y, y: u.x }, nk = Math.sign(n.y * toMid) || 1;
        this.say('pick-and-roll', 'coming off the screen');
        A.used = A.used || this.t;
        const o = this.oneOnOne(p, atk, def, sDef, me);
        // (calibration: and a shot or a move already under way is his own - the sprint off the screen was pushing jump
        // shooters toward the rim through the gather)
        if (o.moves?.includes('shot') || p.move) return o;
        return this.inBounds(p, this.noCharge(p, { ...o, dir: unit(u.x + n.x * nk * 0.68, u.y + n.y * nk * 0.68), sprint: true }, atk));
      }
      if (!A.set && this.t - (A.waitT ??= this.t) < 2.2) { this.say('pick-and-roll', 'waiting for the screen'); const o = this.oneOnOne(p, atk, def, sDef, me); if (o.moves?.includes('shot')) return o; return { ...o, dir: { x: 0, y: 0 }, speed: 0, faceAt: Math.atan2(atk.y - p.pos.y, atk.x - p.pos.x) }; }
    }
    // ---- otherwise: read my man and play (the one-on-one read of realism-04, on the team's clock)
    return this.inBounds(p, this.noCharge(p, this.oneOnOne(p, atk, def, sDef, me), atk));
  }
  // (nba-03) not through a man who has his spot: running into a defender who holds it is a charge (a foul and a
  // turnover) - a handler closing fast on an opponent just ahead (bringing it up, coming off a screen, driving)
  // slows up and goes around him, to the side he was already leaning; shots and passes are left alone
  noCharge(p, out, atk) {
    if (!out?.dir || out.moves?.includes('shot') || out.moves?.includes('pass') || (p.d.off?.iq ?? 0.6) <= 0.3) return out;
    const dl = Math.hypot(out.dir.x, out.dir.y); if (dl < 0.1) return out;
    for (const o of this.g.teams[1 - this.rec.team].onCourt) {
      const s = this.see(o.a), dx = s.pos.x - p.pos.x, dy = s.pos.y - p.pos.y, d = Math.hypot(dx, dy) || 1, u = { x: dx / d, y: dy / d };
      // (a defender giving ground closes slowly - until he plants: what counts is my own speed at him, and that we close)
      const mine = p.vel.x * u.x + p.vel.y * u.y, closing = (p.vel.x - s.vel.x) * u.x + (p.vel.y - s.vel.y) * u.y, dirIn = (out.dir.x * u.x + out.dir.y * u.y) / dl;
      if (d > 5.5 || mine < 6 || closing < 3 || dirIn < 0.55) continue;
      const side = Math.sign(u.x * out.dir.y - u.y * out.dir.x) || (Math.sign(p.pos.y - atk.y) || 1) * -Math.sign(atk.dir), n = { x: -u.y * side, y: u.x * side };
      this.say('ball: around him', `${o.name} has his spot (no charge)`);
      return { ...out, sprint: false, speed: Math.min(out.speed ?? 99, 7), dir: unit(out.dir.x / dl - u.x * dirIn + n.x * 0.8, out.dir.y / dl - u.y * dirIn + n.y * 0.8) };
    }
    return out;
  }
  // a handler near a line doesn't dribble over it: the part of the move that would take him out is taken away
  inBounds(p, out) {
    if (!out?.dir) return out;
    // (calibration) his momentum: if it takes him over a line within 0.6 s while he still has the ball on the floor -
    // a drive at the rim runs on past it to the baseline 5 ft behind; that was most of the out-of-bounds turnovers
    // (one-on-one never called it) - the outward part comes off and he slows, a gather for a layup included
    if (p.grounded && p.ball) {
      const fx = p.pos.x + p.vel.x * 0.6, fy = p.pos.y + p.vel.y * 0.6, m1 = 1;
      let { x, y } = out.dir, hit = false;
      if (fx < COURT.x + m1 && x < 0.2) { x = Math.max(x, 0.2); hit = true; } if (fx > COURT.x + COURT.w - m1 && x > -0.2) { x = Math.min(x, -0.2); hit = true; }
      if (fy < COURT.y + m1 && y < 0.2) { y = Math.max(y, 0.2); hit = true; } if (fy > COURT.y + COURT.h - m1 && y > -0.2) { y = Math.min(y, -0.2); hit = true; }
      if (hit) { const l = Math.hypot(x, y) || 1; out = { ...out, sprint: false, speed: Math.min(out.speed ?? 99, 6), dir: { x: x / l, y: y / l } }; }
    }
    if (out.moves?.includes('shot')) return out;
    const m = 2.2, x0 = COURT.x + m, x1 = COURT.x + COURT.w - m, y0 = COURT.y + m, y1 = COURT.y + COURT.h - m;
    let { x, y } = out.dir;
    if (p.pos.x < x0 && x < 0) x = 0.35; if (p.pos.x > x1 && x > 0) x = -0.35;
    if (p.pos.y < y0 && y < 0) y = 0.35; if (p.pos.y > y1 && y > 0) y = -0.35;
    if (x !== out.dir.x || y !== out.dir.y) { const l = Math.hypot(x, y) || 1; return { ...out, dir: { x: x / l, y: y / l } }; }
    return out;
  }
  oneOnOne(p, atk, def, sDef, me) {
    const g = this.g, ai = this.sub;
    ai.off ||= { t: 0, intend: null, planT: 0, moveT: -9, fakeT: -9, probe: 1 };
    // (the shot clock is the possession clock: hurry and force arrive as it runs down)
    const force = p.d.off?.forceAt ?? 9, left = this.clockLeft();
    ai.off.t = Math.max(0, (g.rules.shotClock - left) * (force / (g.rules.shotClock - 2.5)));
    ai.lopsided = Math.abs(g.score[0] - g.score[1]);
    const m = { hoop: atk, score: { human: g.score[this.rec.team], ai: g.score[1 - this.rec.team] }, poss: { rules: { to: 999 } } };
    let out = attack(ai, p, m, sDef, 1 / 30);
    this.say('ball: ' + (ai.info.state || '-'), ai.info.why || '');
    // (calibration) a jump shooter plants: through the gather one-on-one keeps the stick toward the rim (right for a
    // layup), and every jumper drifted in with it - 2-3 ft from a standstill. Holding nothing picks the same shot
    // (shoot/select.js: toward the rim or nothing, the situation decides)
    if (ai.info.state === 'shooting' && me.D > 9) out = { ...out, dir: { x: 0, y: 0 } };
    // (calibration) a jumper is judged where it will leave his hand, not where he decides on it: a man on the move
    // carries on through the gather - pull-ups decided at 26-27 ft off a drive came out at 22, long twos. Long twos
    // (the worst shot there is) were 31% of the shots here, 16% in the NBA, nearly all pull-ups 19-23 ft out
    const meR = this.releaseAt(p, atk);
    if (out.moves?.includes('shot') && left > 2.5 && !p.move && me.front && me.D > 7.5) {
      const face = Math.atan2(atk.y - p.pos.y, atk.x - p.pos.x);
      // a three that his momentum would carry inside the line: he stops behind it first (then it's a three)
      if (me.three && !meR.three) { this.say('ball: stopping behind the line', `${me.D.toFixed(1)} ft, the gather ends at ${meR.D.toFixed(1)}`); return { ...out, moves: [], shootHeld: false, dir: { x: 0, y: 0 }, speed: 0, sprint: false, faceAt: face }; }
      // a toe on the line: a shooter whose three is worth more than that two steps back behind it first (his own
      // shot decides: Curry always, a big who can't shoot it never)
      const gap = sDef ? Math.hypot(sDef.pos.x - p.pos.x, sDef.pos.y - p.pos.y) : 20, S = this.stepOut(p, atk, meR, cl((gap - 2.5) / 6));
      if (S) { this.say('ball: a step back to the line', `${meR.D.toFixed(1)} ft is a long two`); return { ...out, moves: [], shootHeld: false, dir: S.dir, speed: 7, sprint: false, faceAt: face }; }
    }
    // (calibration) where the half court's handler works from: one-on-one probes toward 21 ft (a pickup game's spot),
    // and every look from there was a long two. A handler whose three is worth more holds it a step behind the line
    // and goes from there - a three, a drive or a pass
    if (ai.info.state === 'probe' && me.front && !p.move && me.D < THREE_R + 6) {
      const T = this.arcSpot(atk, p.pos), there = where(atk, T.x, T.y);
      if (this.shotValue(p, there, 0.5) > this.shotValue(p, { ...me, D: 21, three: false }, 0.5)) {
        const dx = T.x - p.pos.x, dy = T.y - p.pos.y, d = Math.hypot(dx, dy);
        if (d > 1) { this.say('ball: working from the arc', `${me.D.toFixed(1)} ft`); return { ...out, dir: { x: dx / d, y: dy / d }, speed: Math.min(8, 2 + 2 * d), sprint: false, faceAt: Math.atan2(atk.y - p.pos.y, atk.x - p.pos.x) }; }
        if (me.three) return { ...out, dir: { x: 0, y: 0 }, speed: 0, faceAt: Math.atan2(atk.y - p.pos.y, atk.x - p.pos.x) };
      }
    }
    // (nba-02) an available shot isn't a good one: a jumper has to clear the team's bar for this moment. Early in
    // the clock the bar is high (there's time to find better); it comes down as the clock runs. A shooter who
    // loves that shot lowers it, a patient, smart team raises it. At the rim, or with the clock nearly out, go.
    if (out.moves?.includes('shot') && me.D > 7.5 && left > 4.5) {
      const gap = sDef ? Math.hypot(sDef.pos.x - p.pos.x, sDef.pos.y - p.pos.y) : 20, v = this.shotValue(p, meR, cl((gap - 2.5) / 6));
      const elapsed = g.rules.shotClock - left, bar = this.shotBar(p, meR);
      this.info.bar = { v: +v.toFixed(2), bar: +bar.toFixed(2) };
      if (v < bar) { out = { ...out, moves: [], shootHeld: false }; this.say('ball: passing up a shot', `worth ${v.toFixed(2)} < bar ${bar.toFixed(2)} (${elapsed.toFixed(0)} s into the clock)`); this.passedUpT = this.t; }
    }
    // (calibration) a star takes his own shot: the one-on-one read didn't call for one, but his look clears the team's
    // bar by a margin (the margin shrinks with his usage). The read alone rarely offers a pull-up, and Curry took .11 of
    // Golden State's shots (.23 in the season)
    const use = this.rec.tend.usage ?? 0.5;
    // (calibration: not in the first seconds of a half-court possession - the offense runs first; possessions were
    // half as long as real ones)
    const ranFor = g.rules.shotClock - this.clockLeft(), transNow = g.time - g.possStartT < 7 && /rebound|steal|turnover|loose/.test(g.possWhy);
    if (!out.moves?.includes('shot') && use > 0.65 && (ranFor > 7 || transNow) && me.front && me.D > 8 && me.D < (p.d.shot?.range ?? 24) + 1 && this.holdT > 0.5 && !p.move && this.t - (this.starT ?? -9) > 0.6) {
      this.starT = this.t;
      const gap = sDef ? Math.hypot(sDef.pos.x - p.pos.x, sDef.pos.y - p.pos.y) : 20, v = this.shotValue(p, meR, cl((gap - 2.5) / 6)), bar = this.shotBar(p, meR);
      if (v > bar * (1.5 - 0.5 * use) && meR.three === me.three && !this.stepOut(p, atk, meR, cl((gap - 2.5) / 6))) { this.say('ball: his shot', `star look ${v.toFixed(2)} > ${(bar * (1.5 - 0.5 * use)).toFixed(2)}`); return { ...out, dir: { x: 0, y: 0 }, speed: 0, moves: ['shot'], arrows: [], shootHeld: false, faceAt: Math.atan2(atk.y - p.pos.y, atk.x - p.pos.x) }; }
    }
    // a drive is a team decision too: not into a lane the help already fills (two defenders other than mine
    // between me and the rim, near the line) - hold it and let the offense work (or kick it out)
    if (/drive|attack/.test(ai.info.state || '') && out.sprint && me.front && me.D > 9) {
      const help = this.laneHelp(p, atk, def);
      // (calibration: a man who has beaten his defender keeps going into one helper - the help comes, and the kick-out
      // is there; stopping every drive from out there that had one defender anywhere near the line - nearly always,
      // in the NBA - left 16-18% of the shots at the rim, 28-30% for these teams)
      const beat = /beat him|in the air/.test(ai.info.why || '');
      if (help >= 2 || (help >= 1 && !beat && (p.d.off?.iq ?? 0.6) > 0.55 && me.D > 16)) { this.say('ball: lane closed', `${help} in the lane`); out = { ...out, sprint: false, speed: 7, dir: { x: out.dir.x * 0.4, y: out.dir.y * 0.4 } }; this.laneClosedT = this.t; }
    }
    // (in the backcourt there's nothing to probe for: bring it up. nba-03: pushed only with numbers - a steal or a
    // rebound and their defense not back yet - or by a running team early; otherwise brought up at a walk-jog while
    // the offense gets into its spots. Sprinting it up every time made possessions half as long as real ones.
    // nba-04: whatever the read says - an empty backcourt reads as "attack", and that was a sprint every time)
    if (!me.front) {
      const early = g.time - g.possStartT < 6, live = /rebound|steal|turnover|loose/.test(g.possWhy), myD = me.D;
      const back = g.teams[1 - this.rec.team].onCourt.filter((o) => { const s = this.see(o.a); return Math.hypot(s.pos.x - atk.x, s.pos.y - atk.y) < myD - 3; }).length;
      const C = g.teams[this.rec.team].coach, L = this.late(), push = (L.on && L.lead < -3 && L.clock < 120) || (early && ((live && back < 4) || (C.pace ?? 1) > 1.08 && back < 3));
      // (calibration: and with the eight-second count past 4, he gets on with it - walking it up from the baseline at
      // the start of a period ran out the eight seconds 2 ft short of half court)
      const hurry8 = (g.bc?.t ?? 0) > 4;
      if (!out.moves?.length && !out.arrows?.length && ai.info.state === 'probe') {
        const lane = Math.max(-12, Math.min(12, p.pos.y - atk.y));
        const T = at(atk, 27, lane * 0.6);
        this.say('ball: bringing it up', push ? `pushing (${back} back)` : hurry8 ? 'getting it over (8 s)' : 'walking it up');
        return { ...out, ...this.walk(p, T, { slack: 1, pace: push || hurry8 ? 'run' : 'bring', sprintOk: push && back <= 2 }), moves: [], arrows: [] };
      }
      if (!push && !out.moves?.includes('shot')) { out = { ...out, sprint: false, speed: Math.min(out.speed ?? 99, p.d.runSpeed * (hurry8 ? 0.85 : 0.5)) }; this.say('ball: bringing it up', 'walking it up (' + (ai.info.state || '-') + ')'); }
    }
    return out;
  }
  // the bar a jumper has to clear right now: high early in the clock (there's time to find better), coming down as it
  // runs; a shooter who loves that shot lowers it, a patient, smart team raises it; a long two is the worst shot
  // there is (a higher bar), a three lower, by how much this team lives on them
  // (nba-03) and early in a half-court possession the offense runs its stuff first: the bar is higher (not in
  // transition - a good early look off a stop is a good shot; and much less for an open three, which is a good shot
  // early). nba-04: over the first 12 s (an average NBA half-court shot comes ~13 s into the clock), and a long two
  // is worth less to a team that lives on threes
  // (nba-04) late in a game the score changes it: ahead, use the clock (a longer setup); behind by more than a score
  // with two minutes left, no setup at all
  shotBar(p, me) {
    const g = this.g, elapsed = g.rules.shotClock - this.clockLeft(), likes = me.three ? this.rec.tend.three : this.rec.tend.mid, iq = p.d.off?.iq ?? 0.6;
    // (calibration: every two from 9 ft out, not just the long ones - a 10-16 ft jumper is worth what a long two is in
    // the NBA, ~0.8 points a shot (LEAGUE2016.byDistance), and pull-ups from there were 26% of the shots, 10% real)
    const C = g.teams[this.rec.team].coach, zoneK = me.three ? 1 - 0.25 * (C.threes ?? 0.5) : me.D > 9 ? 1 + 0.5 * (C.threes ?? 0.5) : 1;
    const L = this.late(), milk = L.on && L.lead > 0, hurry = L.on && L.lead < -3 && L.clock < 120;
    // (calibration: the set-up bar runs over 14 s, 0.6 strong - traced, the jumpers taken cleared the bar by 0.02-0.16,
    // 46% of all shots came in the first 7 s of the clock and possessions were 10 s, real ones 15. A three faces half
    // of it: with 0.4, open threes went up 1-3 s after an inbound; with 0.8 threes fell to 18% of the shots)
    const W = milk ? 18 : 14, trans = g.time - g.possStartT < 7 && /rebound|steal|turnover|loose/.test(g.possWhy), setup = !trans && !hurry && elapsed < W ? 1 + (milk ? 0.75 : 0.6) * (C.patience ?? 1) * (1 - elapsed / W) * (me.three ? 0.5 : 1) : 1;
    // (calibration: the offense goes through its stars - a high-usage player's own shot clears a lower bar, a role
    // player defers. Before this, Curry took .14 of Golden State's shots (.23 in the season) and Green .24 (.12))
    const use = 1.4 - 0.8 * (this.rec.tend.usage ?? 0.5);
    return Math.max(0.1, (0.46 - 0.015 * elapsed) * (1.25 - 0.5 * likes) * (0.85 + 0.3 * iq) * (C.patience ?? 1) * zoneK * setup * use);
  }
  // defenders (other than my own man) sitting in my lane to the rim: in front of me, within ~5 ft of the line
  laneHelp(p, atk, def) {
    let n = 0;
    const ex = atk.x - p.pos.x, ey = atk.y - p.pos.y, L2 = ex * ex + ey * ey;
    for (const o of this.g.teams[1 - this.rec.team].onCourt) {
      if (o === def) continue;
      const s = this.see(o.a), u = ((s.pos.x - p.pos.x) * ex + (s.pos.y - p.pos.y) * ey) / Math.max(1, L2);
      if (u < 0.15 || u > 1.05) continue;
      if (Math.hypot(s.pos.x - (p.pos.x + ex * u), s.pos.y - (p.pos.y + ey * u)) < 5) n++;
    }
    return n;
  }
  // (calibration) where a jumper decided now leaves the hand: a man on the move carries on through the gather, and
  // it turns him toward the basket (even moving across: he gathers into his shot) - he knows his own speed. Fading
  // or stepping back, it carries him out instead
  releaseAt(p, atk) {
    const dx = p.pos.x - atk.x, dy = p.pos.y - atk.y, D = Math.hypot(dx, dy) || 1, sp = Math.hypot(p.vel.x, p.vel.y), vin = -(p.vel.x * dx + p.vel.y * dy) / D;
    // (and a few inches of margin on the line: fades judged right on it came out a hair inside)
    if (vin < -2) { const x = p.pos.x + p.vel.x * RELEASE_OUT - atk.x, y = p.pos.y + p.vel.y * RELEASE_OUT - atk.y, d = Math.hypot(x, y) || 1, r = Math.max(0.5, d - 0.3); return where(atk, atk.x + (x / d) * r, atk.y + (y / d) * r); }
    const R = Math.max(0.5, D - RELEASE_K * sp - STEP_IN);
    return where(atk, atk.x + (dx / D) * R, atk.y + (dy / D) * R);
  }
  // (calibration) a step behind the three-point line from here (far enough that the step into the shot still leaves
  // it a three): along the line from the basket, or out to the side in the corners (the line is 22 ft from the basket
  // there, and a ray out would reach the sideline - the corner man stands a foot inside it)
  arcSpot(atk, pos) {
    const w0 = where(atk, pos.x, pos.y);
    if (w0.depth < 9 && Math.abs(w0.side) > 12) return at(atk, Math.max(1, w0.depth), Math.sign(w0.side) * Math.min(COURT.h / 2 - 1, CORNER_Y + STEP_IN + 0.4));
    const ux = (pos.x - atk.x) / Math.max(0.5, w0.D), uy = (pos.y - atk.y) / Math.max(0.5, w0.D), R = THREE_R + STEP_IN + 0.5;
    return { x: atk.x + ux * R, y: Math.max(COURT.y + 1.5, Math.min(COURT.y + COURT.h - 1.5, atk.y + uy * R)) };
  }
  // a jumper a step inside the arc that a step back would make a three worth more (his shooting decides): where to
  // step, or null
  stepOut(p, atk, me, open) {
    // (where he stands decides whether the line is a step away - judged at the release, a catch at 20 ft is an 18-ft shot)
    if (me.three || Math.hypot(p.pos.x - atk.x, p.pos.y - atk.y) < THREE_R - 4 || !me.front) return null;
    const T = this.arcSpot(atk, p.pos), there = where(atk, T.x, T.y);
    if (!there.three || this.shotValue(p, there, open * 0.85) <= this.shotValue(p, me, open)) return null;
    const dx = T.x - p.pos.x, dy = T.y - p.pos.y, d = Math.hypot(dx, dy) || 1;
    return { to: T, dir: { x: dx / d, y: dy / d } };
  }
  shotValue(p, wh, open) {
    const sk = p.d.shot?.skill || {}, cat = wh.D < 9 ? 'close' : wh.three ? 'three' : 'mid', range = p.d.shot?.range ?? 24;
    const inR = wh.D < range ? 1 : Math.max(0, 1 - (wh.D - range) / 4);
    return (sk[cat] ?? 0.6) * (0.3 + 0.7 * open) * inR * (wh.three ? 1.25 : 1) * (wh.D < 4 ? 1.2 : 1);
  }
  // every teammate I can see, at where he'll be when the ball arrives: how open, how risky the lane, what it's worth
  bestPass(p, atk, mates, opp, me, { inbound = false } = {}) {
    const vis = p.d.team?.vision ?? 0.6, acc = p.d.team?.passAcc ?? 0.6;
    let best = null;
    const face = p.bodyFacing ?? p.facing;
    for (const q of mates) {
      const sq = this.see(q.a);
      const dx = sq.pos.x - p.pos.x, dy = sq.pos.y - p.pos.y, d = Math.hypot(dx, dy);
      if (d < 5 || d > 55) continue;
      // seen? (in front: always; to the side: mostly; behind me: only a player with vision)
      const ang = Math.abs(wrapA(Math.atan2(dy, dx) - face));
      const notice = ang < 1.6 ? 1 : ang < 2.4 ? cl(0.35 + 0.8 * vis) : cl(1.4 * vis - 0.6);
      if (notice < 0.25) continue;
      const tf = Math.max(0.28, Math.min(0.9, d / 22)), L = { x: sq.pos.x + sq.vel.x * tf, y: sq.pos.y + sq.vel.y * tf };
      let od = 99, risk = 0, near = null;
      for (const o of opp) {
        const so = this.see(o.a), O = { x: so.pos.x + so.vel.x * tf * 0.6, y: so.pos.y + so.vel.y * tf * 0.6 };
        const dO = Math.hypot(O.x - L.x, O.y - L.y); if (dO < od) { od = dO; near = O; }
        // the lane: how close he is to the ball's line (not at the two ends), against what he can reach in the time
        const ex = L.x - p.pos.x, ey = L.y - p.pos.y, L2 = ex * ex + ey * ey, u = Math.max(0, Math.min(1, ((so.pos.x - p.pos.x) * ex + (so.pos.y - p.pos.y) * ey) / Math.max(1, L2)));
        if (u > 0.1 && u < 0.92) {
          const qx = p.pos.x + ex * u, qy = p.pos.y + ey * u, dl = Math.hypot(so.pos.x - qx, so.pos.y - qy);
          // (calibration: what he can really cover - his reach and the step into the lane he'll take, team/brain.js
          // interceptLane, more for a gambler. Inside it the pass is his; a soft measure that called a defender 3 ft
          // off the lane a 0.1 risk had the passes picked off one after another)
          const cover = (o.a.d.armLen ?? 2.6) + 0.5 + 0.8 + 2.5 * (o.a.d.def?.gambleK ?? 0.3) + 4 * tf * u * (o.a.d.def?.read ?? 0.5);
          risk = Math.max(risk, cl((cover + 0.8 - dl) / 1.6) * (0.7 + 0.4 * (o.a.d.def?.steal ?? 0.6)));
        } else if (u > 0 && u <= 0.1 && (so.pos.x - p.pos.x) * ex + (so.pos.y - p.pos.y) * ey > 0) {
          // (calibration: the man on me, just in front - his hands are already at the ball's line when it leaves mine;
          // left out, passes went through them: the passer's own defender took or tipped away most of the stolen
          // passes, standing at his end of the pass 1-2 ft off its line. His hands only, no step: there's no time)
          const qx = p.pos.x + ex * u, qy = p.pos.y + ey * u, dl = Math.hypot(so.pos.x - qx, so.pos.y - qy);
          risk = Math.max(risk, cl(((o.a.d.armLen ?? 2.6) + 0.5 + 0.4 - dl) / 1.2) * (0.6 + 0.4 * (o.a.d.def?.steal ?? 0.6)));
        }
        // (nba-05) a defender at the catch point, on my side of the receiver, takes it there: since defenders can catch
        // the other team's passes (game/catch.js), a pass into him is a turnover, not a completion
        const fromL = { x: O.x - L.x, y: O.y - L.y }, toMe = { x: p.pos.x - L.x, y: p.pos.y - L.y }, dL = Math.hypot(fromL.x, fromL.y);
        if (dL < 3.5 && fromL.x * toMe.x + fromL.y * toMe.y > 0) risk = Math.max(risk, cl((3.5 - dL) / 3.5) * (0.7 + 0.5 * (o.a.d.def?.steal ?? 0.6)));
      }
      // (calibration: thrown to the receiver's side away from his nearest defender - up to a foot and a half off his
      // chest when the defender is close; the receiver reaches for it)
      if (near && od < 5) { const ux = L.x - near.x, uy = L.y - near.y, ul = Math.hypot(ux, uy) || 1, k = 1.5 * (5 - od) / 5; L.x += (ux / ul) * k; L.y += (uy / ul) * k; }
      L.x = Math.max(COURT.x + 1, Math.min(COURT.x + COURT.w - 1, L.x)); L.y = Math.max(COURT.y + 1, Math.min(COURT.y + COURT.h - 1, L.y));   // (never led out of bounds)
      const open = cl((od - 2.5) / 7), wq = where(atk, L.x, L.y);
      let v = this.shotValue(q.a, wq, open) * (0.85 + 0.3 * (q.a.d.team?.catchShoot ?? 0.6));
      if (wq.D < 7 && open > 0.4) v = Math.max(v, 0.75 * open + 0.2);                          // (a cutter behind the defense)
      if (me && !me.front && wq.front) v += 0.3;                                                 // (gets it over half court)
      // (an inbound: whoever's open - nba-04: and the primary handler coming back for it first, as NBA guards do; a long
      // inbound over the top is a risk taken only when he's wide open. Throwing it to whoever was up the floor had the
      // ball over half court in ~2.5 s after every basket, against ~5-6 in real games)
      if (inbound) v = (0.4 + 0.6 * open) * (d > 30 ? 0.55 : 1) + (q === inbound.primary && risk < 0.3 ? 0.25 : 0);   // (the guard - unless he's covered)
      // (nba-05) a pass a defender can take is not thrown, unless the clock is all but gone
      // (not on an inbound: it has to go in within 5 s - the safest option goes, risky or not. Filtering those had
      // teams trading five-second violations, 59 in one game)
      if (risk > 0.45 && this.clockLeft() > 3 && !inbound) continue;
      v *= (1 - 1.25 * risk) * notice * (0.85 + 0.15 * acc) * (0.6 + 0.8 * (q.tend.usage ?? 0.5));   // (the ball goes to the stars)
      if (!best || v > best.v) best = { q, sq, L, v, open, risk, d, style: d > 30 ? 'hard' : 'normal' };
    }
    return best;
  }
  throwPass(p, P) {
    this.noPassTo = null;
    const tz = 4.3;
    this.say('pass', `to ${P.q.name} (worth ${P.v.toFixed(2)}, open ${P.open.toFixed(2)}, lane ${P.risk.toFixed(2)})`, P.L);
    // the one I pass to won't throw it straight back to me (no ping-pong)
    const qb = P.q.brain; if (qb) { qb.noPassTo = this.rec; qb.noPassUntil = qb.t + 1.6; }
    // (nba-05: the normal pass, game/wire.js. A hard one - ~40 ft/s - was tried to beat the new interceptions, but
    // receivers on the move missed it and it rolled out of bounds; the passer's risk filter and the catch rule for
    // defenders, game/catch.js, keep passes safe instead)
    const style = P.style;
    return { dir: { x: 0, y: 0 }, moves: ['pass'], arrows: [], passTo: { x: P.L.x, y: P.L.y, z: tz, who: P.q.a, style }, faceAt: Math.atan2(P.L.y - p.pos.y, P.L.x - p.pos.x) };
  }

  // ---------------------------------------------------------------- offense without the ball
  offBall(p) {
    const g = this.g, r = this.rec, team = r.team, atk = g.attack[team], T = g.tactics[team];
    const ball = this.ballSeen(), wb = ball ? where(atk, ball.x, ball.y) : null, holder = g.holderRec;
    const face = ball ? Math.atan2(ball.y - p.pos.y, ball.x - p.pos.x) : null;
    const mySide = Math.sign(p.pos.y - atk.y) || 1;
    // ---- a cut in progress: finish it (or give up when it's plainly not coming)
    if (this.cut && this.t < this.cut.until) { this.say('cut', this.cut.kind); return this.walk(p, this.cut.to, { slack: 0.6, pace: 'run', sprintOk: this.t - (this.cut.t0 ?? 0) < 0.8, faceAt: face }); }
    this.cut = null;
    // ---- running the floor: a few seconds after getting it back, the ball not yet in the half court
    const trans = g.time - g.possStartT < 6 && /rebound|steal|turnover|loose|out of bounds|made/.test(g.possWhy) && (!wb || !wb.front || wb.D > 30);
    if (trans) {
      let lane;
      if (r.roles.big > 0.6) lane = r.tend.transition > 0.45 ? spot(atk, mySide > 0 ? 'dunkerR' : 'dunkerL') : spot(atk, 'top');
      else lane = spot(atk, r.roles.handler > 0.6 ? (mySide > 0 ? 'wingR' : 'wingL') : mySide > 0 ? 'cornerR' : 'cornerL');
      const ahead = ball ? ((ball.x - p.pos.x) * atk.dir) : 0;
      this.say('running the floor', r.roles.big > 0.6 ? 'big: rim or trail' : 'filling the lane', lane);
      return { ...this.walk(p, lane, { slack: 1.5, pace: 'run', sprintOk: ahead > -2 && ahead < 25 && r.tend.transition > 0.5, faceAt: face }) };
    }
    // ---- the ball screen I'm setting
    const A = T.action;
    if (A?.kind === 'pnr' && A.screener === r && holder === A.handler) return this.screen(p, A, atk);
    // ---- my spot in the alignment
    const S = T.slotSpot(r) || { name: 'top', ...spot(atk, 'top') };
    let target = S, why = `spot ${S.name}`;
    // reads: a defender denying me -> backdoor; I just passed and I'm a cutter -> give-and-go; a drive coming my way
    // from the wing -> drift to the corner (a kick-out angle); the handler stuck and I'm a cutter -> basket cut
    const man = g.tactics[1 - team].guardOf(r), sm = man ? this.see(man.a) : null;
    if (sm && ball && !wb?.restricted) {
      const d = Math.hypot(sm.pos.x - p.pos.x, sm.pos.y - p.pos.y);
      const ex = ball.x - p.pos.x, ey = ball.y - p.pos.y, L2 = ex * ex + ey * ey, u = cl(((sm.pos.x - p.pos.x) * ex + (sm.pos.y - p.pos.y) * ey) / Math.max(1, L2));
      const inLane = Math.hypot(sm.pos.x - (p.pos.x + ex * u), sm.pos.y - (p.pos.y + ey * u));
      const myD = where(atk, p.pos.x, p.pos.y).D;
      // (denied = he's up the line: between me and the ball, and no nearer the basket than I am - not just sagging into help)
      const upLine = Math.hypot(sm.pos.x - atk.x, sm.pos.y - atk.y) > myD - 0.5;
      // (nba-05: within passing range of the ball, and one at a time - a team's backdoor every 5 s at most; with real
      // shooters guarded tight, four players cut in six seconds into a crowded paint)
      const inRange = Math.hypot(ball.x - p.pos.x, ball.y - p.pos.y) < 26, teamOk = g.time - (T.backdoorT ?? -9) > 5;
      if (d < 3.6 && inLane < 1.3 && u > 0.05 && u < 0.45 && upLine && myD > 15 && inRange && teamOk && r.tend.cut + (p.d.off?.iq ?? 0.6) * 0.4 > 0.5 && this.t > (this.noCutUntil ?? 0)) {
        this.noCutUntil = this.t + 4; T.backdoorT = g.time;
        this.cut = { kind: 'backdoor cut (he denied the pass)', to: at(atk, 2.5, mySide * 3), until: this.t + 1.7, t0: this.t };
        g.stats.say('cut', `${r.name} backdoor cut`, { team });
        return this.offBall(p);
      }
    }
    if (g.lastPass?.from === r && g.time - g.lastPass.t < 0.8 && r.tend.cut > 0.35 && !this.gaveGo) {
      this.gaveGo = true;
      this.cut = { kind: 'give-and-go', to: at(atk, 3, mySide * 2), until: this.t + 1.5, t0: this.t };
      return this.offBall(p);
    }
    if (g.lastPass?.from !== r) this.gaveGo = false;
    if (holder && ball && wb) {
      const hv = holder.a.vel, toward = (hv.x * (atk.x - ball.x) + hv.y * (atk.y - ball.y)) / Math.max(1, wb.D);
      const driving = toward > 9 && wb.D < 20;
      if (driving && /wing/.test(S.name) && Math.sign(ball.y - atk.y) === mySide) { target = spot(atk, mySide > 0 ? 'cornerR' : 'cornerL'); why = 'drift: drive coming my way'; }
      else if (driving && /corner/.test(S.name) && Math.sign(ball.y - atk.y) !== mySide) { target = spot(atk, mySide > 0 ? 'wingR' : 'wingL'); why = 'lift: drive on the other side'; }
      if (T.handlerStuckT > 3.2 && r.tend.cut > 0.45 && !/dunker|lowPost/.test(S.name) && Math.hypot(ball.x - p.pos.x, ball.y - p.pos.y) > 12) {
        this.cut = { kind: 'basket cut (the ball is stuck)', to: at(atk, 3, -mySide * 4), until: this.t + 1.6, t0: this.t };
        return this.offBall(p);
      }
    }
    // (stay out of the handler's way: never parked within 8 ft of the ball unless screening)
    if (ball && Math.hypot(target.x - ball.x, target.y - ball.y) < 8) { const u = unit(target.x - ball.x, target.y - ball.y); target = { x: ball.x + u.x * 10, y: ball.y + u.y * 10 }; why += ' (spacing off the ball)'; }
    this.say('off ball', why, target);
    return this.walk(p, target, { slack: 1.2, faceAt: face });
  }
  // setting a ball screen: get beside the handler's defender on the side the handler is going, stop, hold; then
  // roll to the rim (or pop to the arc) once the handler has come off it
  screen(p, A, atk) {
    const g = this.g, H = A.handler.a, dRec = g.tactics[1 - this.rec.team].guardOf(A.handler), D = dRec ? this.see(dRec.a) : null;
    const hs = this.see(H);
    if (A.used && this.t - A.used > 0.6 || A.set && this.t - A.setT > 2.4) {
      const T = A.roll === 'pop' ? spot(atk, (Math.sign(p.pos.y - atk.y) || 1) > 0 ? 'slotR' : 'slotL') : at(atk, 3, 0);
      this.say('pick-and-roll', A.roll === 'pop' ? 'popping' : 'rolling to the rim', T);
      return this.walk(p, T, { slack: 0.6, pace: 'run', sprintOk: A.roll === 'roll', faceAt: Math.atan2(hs.pos.y - p.pos.y, hs.pos.x - p.pos.x) });
    }
    if (!D) return this.walk(p, hs.pos, { slack: 3 });
    const toH = unit(hs.pos.x - D.pos.x, hs.pos.y - D.pos.y), side = A.side * (atk.dir > 0 ? 1 : -1), perp = rot(toH, side * Math.PI / 2);
    const bodyR = (p.d.bodyR ?? 0.9) + (dRec.a.d.bodyR ?? 0.9);
    const S = { x: D.pos.x + perp.x * bodyR * 1.1 + toH.x * 0.4, y: D.pos.y + perp.y * bodyR * 1.1 + toH.y * 0.4 };
    const d = Math.hypot(S.x - p.pos.x, S.y - p.pos.y), sp = Math.hypot(p.vel.x, p.vel.y);
    if (d < 1.4 && sp < 3) { if (!A.set) { A.set = true; A.setT = this.t; } this.say('pick-and-roll', 'screen set: holding'); return { dir: { x: 0, y: 0 }, speed: 0, moves: [], arrows: [], faceAt: Math.atan2(perp.y, perp.x) + Math.PI / 2 }; }
    this.say('pick-and-roll', 'going to set the screen', S);
    return this.walk(p, S, { slack: 0.3, pace: 'run' });
  }

  // ---------------------------------------------------------------- defense
  defend(p) {
    const g = this.g, r = this.rec, team = r.team, T = g.tactics[team], dfn = g.attack[1 - team];
    const man = T.guarding(r), holder = g.holderRec;
    if (!man) return this.walk(p, at(dfn, 4, 0), { slack: 0.6 });
    const sm = this.see(man.a), hs = holder ? this.see(holder.a) : null;
    // getting back: they just got it and the ball is still in their backcourt - run back to the paint side of my man
    const ball = this.ballSeen(), wb = ball ? where(dfn, ball.x, ball.y) : null;
    if (g.time - g.possStartT < 4.5 && wb && !wb.front && holder !== man) {
      const M = sm.pos, u = unit(dfn.x - M.x, dfn.y - M.y), d = Math.hypot(dfn.x - M.x, dfn.y - M.y);
      const Tg = { x: M.x + u.x * Math.min(10, d * 0.45), y: M.y + u.y * Math.min(10, d * 0.45) };
      this.say('getting back', `between ${man.name} and the basket`, Tg);
      const behind = ball ? ((ball.x - p.pos.x) * dfn.dir < 0) : false;
      return { ...this.walk(p, Tg, { slack: 0.8, pace: 'run', sprintOk: behind, faceAt: ball ? Math.atan2(ball.y - p.pos.y, ball.x - p.pos.x) : null }), def: { handler: hs ? { x: hs.pos.x, y: hs.pos.y } : null, ball: null, handsUp: 0, onBall: false } };
    }
    // (nba-02) the closeout: my man just caught it and I'm a step or more away - sprint at him, slow down and get a
    // hand up as I arrive (between him and the rim); the one-on-one defense takes over once I'm there
    if (holder === man) {
      const d = Math.hypot(sm.pos.x - p.pos.x, sm.pos.y - p.pos.y);
      if (d > 5.5) {
        const u = unit(dfn.x - sm.pos.x, dfn.y - sm.pos.y), Tg = { x: sm.pos.x + u.x * 3, y: sm.pos.y + u.y * 3 };
        this.onBallD = true; this.say('closeout', `${d.toFixed(1)} ft to ${man.name}`, Tg);
        const mv = arrive(p, Tg, { sprintOk: d > 9, slack: 0.3, faceAt: Math.atan2(sm.pos.y - p.pos.y, sm.pos.x - p.pos.x) });
        // (calibration: the last steps of a closeout are short and choppy - arriving at a run is how shooters get fouled)
        if (d < 9 && mv.speed != null) mv.speed = Math.min(mv.speed, 3 + 0.8 * d);
        return { ...mv, moves: [], arrows: [], def: { handler: { x: sm.pos.x, y: sm.pos.y }, ball: null, handsUp: d < 10 ? 1 : 0, onBall: true, shooterThreat: man.roles.shooter } };
      }
    }
    // (nba-04) behind by 4-10 in the last 50 s, they have it: the man on the ball goes and fouls him (stop the clock,
    // send them to the line, get it back). The coach's call (`foulLate`); a take foul, not a swipe at his head
    { const L = this.late(), C = g.teams[team].coach;
      if (holder && L.on && L.clock < 50 && L.clock > 0.6 && -L.lead >= 4 && -L.lead <= 10 && (C.foulLate ?? true) && g.state === 'live' && (holder === man || (!g.tactics[team].guardOf(holder) && T.helper === r))) {
        const hp = this.see(holder.a), d = Math.hypot(hp.pos.x - p.pos.x, hp.pos.y - p.pos.y);
        if (d < 2.6 && g.ref.takeFoul(p, holder.a)) this.say('fouling', `down ${-L.lead} with ${L.clock.toFixed(0)} s left`);
        this.onBallD = true; this.say('fouling', `going to foul ${holder.name}`, hp.pos);
        return { ...arrive(p, { x: hp.pos.x + hp.vel.x * 0.2, y: hp.pos.y + hp.vel.y * 0.2 }, { slack: 0.1, sprintOk: true }), moves: [], arrows: [] };
      }
    }
    // on the ball: the full one-on-one defense (ai/brain.js) against my man
    if (holder === man) {
      this.onBallD = true;
      let out = this.sub.defend(p, { hoop: dfn }, man.a, sm);
      this.say('on the ball', this.sub.info.why || '');
      // (calibration: my man going up for a shot away from the rim - a hand up and a jump, not a run into him; the
      // shooting fouls were the biggest kind, about 2x the league's free throws per shot)
      if (man.a.move?.shot) out = this.contained(p, out, sm, dfn);
      // (nba-03) a reach costs the team here (a foul, the penalty): a team defender goes for a ball that's really out
      // there, not one shielded behind the arm - and in foul trouble, or with his team in the penalty, only for one
      // that's hanging out. A dirty defender still reaches. (A choice, not a skill: the swipe itself is unchanged.)
      if (out.moves?.includes('swipe')) {
        const bx = sm.ball ? Math.hypot(sm.ball.x - sm.pos.x, sm.ball.y - sm.pos.y) : 0, exposed = cl((bx - 0.55) / 0.7);
        const pf = g.stats.of(r).pf, trouble = pf >= 2 + g.period || pf >= 5 ? 1 : 0, pen = g.ref.penalty(team) ? 1 : 0;
        const need = 0.45 + 0.25 * trouble + 0.15 * pen - 0.3 * (p.d.def?.dirty ?? 0.4);
        if (exposed < need) { out = { ...out, moves: out.moves.filter((m) => m !== 'swipe') }; this.say('on the ball', (this.sub.info.why || '') + ' (no reach: the ball is covered)'); }
      }
      return out;
    }
    // (nba-04) a shooter in his motion near me who isn't my man: I contest him as if he were (the one-on-one defense's
    // contest and block, ai/brain.js) - help at the rim is a hand up and a jump, not just a body in the way
    if (holder && hs && holder !== man && holder.a.move?.shot && Math.hypot(hs.pos.x - p.pos.x, hs.pos.y - p.pos.y) < 7 && Math.hypot(hs.pos.x - dfn.x, hs.pos.y - dfn.y) < 16) {
      this.onBallD = true;
      const out = this.contained(p, this.sub.defend(p, { hoop: dfn }, holder.a, hs), hs, dfn);
      this.say('contest', `helping on ${holder.name}'s shot`); return out;
    }
    // (nba-04) the pick-and-roll coverage, the coach's call (`pnrD`): in a drop, the screener's defender sinks between
    // the ball and the rim (protect the paint, give up the pull-up), and goes back to the roller when the ball leaves
    // the handler; a switch is a matchup swap (team/tactics.js) and needs nothing here
    const OA = g.tactics[1 - team].action, C = g.teams[team].coach;
    if (OA?.kind === 'pnr' && man === OA.screener && holder === OA.handler && hs && (C.pnrD ?? 'drop') === 'drop' && (OA.set || Math.hypot(sm.pos.x - hs.pos.x, sm.pos.y - hs.pos.y) < 8)) {
      const Dh = Math.hypot(hs.pos.x - dfn.x, hs.pos.y - dfn.y), u = unit(hs.pos.x - dfn.x, hs.pos.y - dfn.y), depth = Math.max(5, Math.min(13, Dh - 7));
      const Tg = { x: dfn.x + u.x * depth, y: dfn.y + u.y * depth };
      this.say('drop', `between ${holder.name} and the rim (${depth.toFixed(0)} ft)`, Tg);
      return { ...this.walk(p, Tg, { slack: 0.5, pace: 'run', faceAt: Math.atan2(hs.pos.y - p.pos.y, hs.pos.x - p.pos.x) }), def: { handler: { x: hs.pos.x, y: hs.pos.y }, ball: null, handsUp: 1, onBall: false } };
    }
    // the helper at the rim when a drive has beaten its defender
    if (T.helper === r && holder && hs) {
      const hd = Math.hypot(hs.pos.x - dfn.x, hs.pos.y - dfn.y), gd = g.tactics[team].guardOf(holder) || [...T.match].find(([, o]) => o === holder)?.[0];
      const gs = gd ? this.see(gd.a) : null, beaten = gs ? Math.hypot(gs.pos.x - dfn.x, gs.pos.y - dfn.y) > hd + 1 : true;
      if (beaten && hd < 18) {
        T.helpingBy = r; T.helpingT = g.time;
        const out = assignmentInput(p, { kind: 'paint' }, { hoop: dfn, handler: { pos: hs.pos, vel: hs.vel, ball: hs.ball } });
        this.say('help', out.why); return out;
      }
    }
    // (nba-03) the rotation behind the help: the helper has left his man, so the nearest of us takes him (between him
    // and the rim) - and leaves his own man: the pass out of it beats the rotation, as it should
    if (T.rotate?.by === r && holder) {
      const s2 = this.see(T.rotate.to.a);
      const out = assignmentInput(p, { kind: 'man', man: { pos: s2.pos } }, { hoop: dfn, handler: hs ? { pos: hs.pos, vel: hs.vel, ball: hs.ball } : null, ball: ball ? { x: ball.x, y: ball.y } : null });
      this.say('rotating', `to ${T.rotate.to.name} (the helper's man)`); return out;
    }
    // off the ball: between my man and the basket, sagging toward the ball by how far he is from it (shooters: tight)
    const kind = man.roles.shooter > 0.7 || man.tend.three > 0.65 ? 'shooter' : 'man';
    const out = assignmentInput(p, { kind, man: { pos: sm.pos } }, { hoop: dfn, handler: hs ? { pos: hs.pos, vel: hs.vel, ball: hs.ball } : null, ball: ball ? { x: ball.x, y: ball.y } : null });
    this.say(kind === 'shooter' ? 'tight on a shooter' : 'off the ball', out.why);
    // (with my man, not faster than he's going - plus enough to catch up)
    if (out.speed != null && !out.sprint) out.speed = Math.min(out.speed, Math.max(0.5 * p.d.runSpeed, Math.hypot(sm.vel.x, sm.vel.y) + 3));
    return out;
  }

  // ---------------------------------------------------------------- a shot is up / a rebound / a loose ball
  onShot(p, offense) {
    const g = this.g, r = this.rec, team = r.team, S = g.shot;
    if (!S || g.time - S.t > 2.6) return this.chase(p, offense);
    if (!offense) {
      // (nba-04) the ball just left his hand and I'm right there: go for it on the way up first (the one-on-one
      // defense's block reach at the ball in the air); the box-out comes after. Before this, every defender turned to
      // box out at the release, and there were no blocks at all
      const sb = this.see(S.by);
      if (!S.ft && g.time - S.t < 0.45 && Math.hypot(sb.pos.x - p.pos.x, sb.pos.y - p.pos.y) < 6.5) { const out = this.contained(p, this.sub.defend(p, { hoop: g.attack[1 - team] }, S.by, sb), sb, g.attack[1 - team]); this.say('contest', `at ${S.by.rec.name}'s shot`); return out; }
      // (nba-03) the box-out holds while the ball is in the air - find a body (my man if he's near, else whoever is
      // nearest me going to the glass) and keep him behind me; the ball is played once it's coming off the rim
      const dfn = g.attack[1 - team], b = S.ball, coming = b && b.vz < 0 && b.z < 11.5 && Math.hypot(b.x - dfn.x, b.y - dfn.y) < 7;
      const man = this.boxTarget(p, dfn);
      if (man && !coming) { const out = assignmentInput(p, { kind: 'boxOut', man: { pos: this.see(man.a).pos } }, { hoop: dfn }); this.say('box out', man.name); return out; }
      return this.chase(p, offense);
    }
    // the shooting team: one or two go to the glass (the best at it, nearest it: the coach's call how many), the
    // shooter follows a short one; the rest get back
    const atk = g.attack[team], D = Math.hypot(p.pos.x - atk.x, p.pos.y - atk.y);
    // (calibration: at least two go - with one, offensive rebounding was 4-14% against 23-25% real)
    const C = g.teams[team].coach, nCrash = Math.max(2, Math.min(3, Math.round(1 + 2.5 * (C.crash ?? 0.5))));
    const score = (q) => (q.tend.crash ?? 0.4) + 0.35 * (q.roles.big ?? 0.5) - Math.hypot(q.a.pos.x - atk.x, q.a.pos.y - atk.y) / 35;
    const crashers = g.teams[team].onCourt.filter((q) => q !== S.by?.rec).sort((a, c) => score(c) - score(a)).slice(0, nCrash);
    const crash = crashers.includes(r) ? score(r) > 0.15 : r === S.by?.rec && D < 10 && S.by.rec.tend.crash > 0.3;
    if (crash) {
      let T = at(atk, 5, -(Math.sign(S.by.pos.y - atk.y) || 1) * 3.5), why = '';
      // (a defender sealing me off - between me and the rim, right on me: fight around him for the inside, the side
      // I'm already on; strength and quickness decide it in the bodies)
      for (const o of g.teams[1 - team].onCourt) {
        const so = this.see(o.a), d = Math.hypot(so.pos.x - p.pos.x, so.pos.y - p.pos.y), Dd = Math.hypot(so.pos.x - atk.x, so.pos.y - atk.y);
        if (d > 3.5 || Dd > D - 0.5) continue;
        const u = unit(atk.x - so.pos.x, atk.y - so.pos.y), sd = Math.sign((p.pos.x - so.pos.x) * -u.y + (p.pos.y - so.pos.y) * u.x) || 1;
        T = { x: so.pos.x - u.y * sd * 2.2 + u.x * 1.4, y: so.pos.y + u.x * sd * 2.2 + u.y * 1.4 }; why = `around ${o.name}`; break;
      }
      this.say('crashing the glass', why, T); return this.walk(p, T, { slack: 0.4, pace: 'run', sprintOk: !!why });
    }
    const own = g.attack[1 - team], T = at(own, 26, (Math.sign(p.pos.y - own.y) || 1) * 6);
    this.say('getting back', 'transition defense', T);
    return this.walk(p, T, { slack: 1.5, pace: 'run' });
  }
  // (nba-05) a help contest without the body: within 3 ft of the shooter (away from the rim) the run toward him stops -
  // a hand up and a jump straight up, not into him. Help defenders running through shooters were most of the
  // shooting fouls (about 2.7x the league's rate)
  contained(p, out, s, dfn) {
    const dx = s.pos.x - p.pos.x, dy = s.pos.y - p.pos.y, d = Math.hypot(dx, dy) || 1;
    if (d > 3 || Math.hypot(s.pos.x - dfn.x, s.pos.y - dfn.y) < 5 || !out?.dir) return out;
    const u = { x: dx / d, y: dy / d }, inward = out.dir.x * u.x + out.dir.y * u.y;
    if (inward <= 0) return out;
    const rest = { x: out.dir.x - u.x * inward, y: out.dir.y - u.y * inward }, l = Math.hypot(rest.x, rest.y);
    return { ...out, sprint: false, speed: Math.min(out.speed ?? 99, 2), dir: l > 0.05 ? { x: rest.x / l, y: rest.y / l } : { x: 0, y: 0 } };
  }
  // who I box out: my man if he's near the glass and near me, else the nearest opponent heading in
  boxTarget(p, dfn) {
    const g = this.g, r = this.rec, man = g.tactics[r.team].guarding(r);
    const near = (q) => { const s = this.see(q.a); return { q, d: Math.hypot(s.pos.x - p.pos.x, s.pos.y - p.pos.y), D: Math.hypot(s.pos.x - dfn.x, s.pos.y - dfn.y) }; };
    if (man) { const m = near(man); if (m.d < 7 && m.D < 22) return man; }
    const c = g.teams[1 - r.team].onCourt.map(near).filter((x) => x.d < 9 && x.D < 20).sort((a, b) => a.d - b.d)[0];
    return c ? c.q : man;
  }
  chase(p, offense) {
    const g = this.g, r = this.rec, team = r.team;
    const b = this.ballSeen();
    if (!b) return NONE();
    // only the two of us nearest the ball go after it; the others stay where a rebound or a break needs them
    const mine = g.teams[team].onCourt.map((q) => ({ q, d: Math.hypot(q.a.pos.x - b.x, q.a.pos.y - b.y) })).sort((a, c) => a.d - c.d);
    const rank = mine.findIndex((x) => x.q === r);
    if (rank <= 1 || mine[rank].d < 6) { const T = { x: b.x + b.vx * 0.25, y: b.y + b.vy * 0.25 }; this.say('going for the ball', `rank ${rank + 1}`, T); return this.walk(p, T, { slack: 0.1, sprintOk: true }); }
    // (the team that shot: the rest get back; the other team: an outlet on the wing)
    const shooting = g.shot?.team ?? g.off;
    if (team === shooting) { const own = g.attack[1 - team]; return this.walk(p, at(own, 24, (Math.sign(p.pos.y - own.y) || 1) * 8), { slack: 1.5, pace: 'run' }); }
    const atk = g.attack[team], mySide = Math.sign(p.pos.y - atk.y) || 1;
    return this.walk(p, at(g.attack[1 - team], 22, mySide * 18), { slack: 1.5 });
  }

  // ---------------------------------------------------------------- free throws
  // everyone to his place in the line-up, still, facing the basket; the shooter takes his routine and shoots it (a
  // set shot, released at his own natural moment). After the last one leaves his hand it's a shot like any other.
  freeThrow(p) {
    const g = this.g, F = g.fts, r = this.rec;
    if (!F) return NONE();
    const H = F.hoop, S = F.spots.get(r) || at(H, 30, 0), face = Math.atan2(H.y - p.pos.y, H.x - p.pos.x);
    const still = { dir: { x: 0, y: 0 }, speed: 0, moves: [], arrows: [], faceAt: face };
    if (r === F.rec && p.ball) {
      const routine = 0.8 + 0.6 * (1 - (p.d.off?.iq ?? 0.6));
      if (g.time - F.givenT > routine && !p.move?.shot) { this.say('free throw', `${F.k + 1} of ${F.n}`); return { ...still, moves: ['shot'], shootHeld: false }; }
      this.say('free throw', 'the routine'); return still;
    }
    const d = Math.hypot(S.x - p.pos.x, S.y - p.pos.y);
    this.say('free throw', r === F.rec ? 'to the line' : 'lined up', S);
    if (d < 0.6) return still;
    return this.walk(p, S, { slack: 0.3, pace: d > 12 ? 'run' : 'jog', faceAt: face, out: true });
  }

  // ---------------------------------------------------------------- inbounds
  inbound(p, offense) {
    const g = this.g, I = g.inb, r = this.rec, team = r.team, atk = g.attack[team];
    if (!I) return NONE();
    if (offense && I.who === r) {
      if (!p.ball) { this.say('inbound', 'going to take it out', I.spot); return this.walk(p, I.spot, { slack: 0.2, pace: 'run', out: true }); }
      const wait = g.time - (I.givenT ?? g.time);
      if (wait > 0.8) {
        const mates = g.teams[team].onCourt.filter((q) => q !== r), opp = g.teams[1 - team].onCourt;
        const primary = [...mates].sort((a, c) => c.roles.handler - a.roles.handler)[0];
        const P = this.bestPass(p, atk, mates, opp, null, { inbound: { primary } });
        // (calibration) the count at four and every man covered: an NBA team spends a timeout rather than throw it to
        // them (stolen inbounds were ~2% of possessions - in real games a rarity)
        if (P && wait > 3.5 && P.risk > 0.45 && !I.saved && g.coach[team].canTimeout()) { I.saved = true; g.timeout(team, 'nobody open on the inbound'); return NONE(); }
        // (and before that, he waits for a man who's really open: passes into a defender's reach went early in the count)
        if (P && ((P.v > 0.35 && P.risk < 0.25) || wait > 3.5)) return this.throwPass(p, P);
      }
      this.say('inbound', 'looking for a man'); return { dir: { x: 0, y: 0 }, moves: [], arrows: [], faceAt: Math.atan2(COURT.y + COURT.h / 2 - p.pos.y, MID_X - p.pos.x) };
    }
    if (offense) {
      // the main handler comes to the ball; the others go up the floor / to spots near the inbound
      const handlers = g.teams[team].onCourt.filter((q) => q !== I.who).sort((a, c) => c.roles.handler - a.roles.handler);
      const into = unit(MID_X - I.spot.x, COURT.y + COURT.h / 2 - I.spot.y);
      if (handlers[0] === r) { const T = { x: I.spot.x + into.x * 10, y: I.spot.y + into.y * 10 }; this.say('inbound', 'coming to the ball', T); return this.walk(p, T, { slack: 0.8, pace: 'run' }); }
      const k = handlers.indexOf(r), mySide = k % 2 ? 1 : -1;
      const T = I.madeBasket ? at(atk, 30 + 6 * k, mySide * 14) : { x: I.spot.x + into.x * (14 + 6 * k) + mySide * into.y * 10, y: I.spot.y + into.y * (14 + 6 * k) - mySide * into.x * 10 };
      this.say('inbound', 'getting open', T); return this.walk(p, T, { slack: 1.2, pace: I.madeBasket ? 'run' : 'jog' });
    }
    // defense: back to my man / my end
    return this.defend(p);
  }
}

// on the bench: stand by the bench spot, watch the game
export class BenchBrain {
  constructor(game, rec) { this.g = game; this.rec = rec; this.info = { role: 'bench', state: 'bench', why: '' }; }
  read(p) {
    const T = this.g.benchSpot(this.rec), d = Math.hypot(T.x - p.pos.x, T.y - p.pos.y);
    if (d > 0.8) return { ...arrive(p, T, { slack: 0.5 }), moves: [], arrows: [] };
    return { dir: { x: 0, y: 0 }, moves: [], arrows: [], faceAt: -Math.PI / 2 };
  }
}
