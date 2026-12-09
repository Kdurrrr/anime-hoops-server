// The AI athlete's controller. Like the keyboard, it only produces the shared input object
// ({dir, sprint, speed, faceAt, moves, arrows, shootHeld, ...}); the athlete then executes it through
// the same physical systems as the player. It knows the other athlete only through perception
// (late, noisy, what's visible) and the public game state (score, possession, shot results).
//
// Structure: a role level (defense / offense / loose ball) picked from the possession state, and under
// it utility-scored behaviors with hysteresis and a minimum dwell, so it doesn't flicker between two
// close options. It thinks at 30 Hz (between thoughts the last input is held; one-shot moves aren't
// repeated). info{} says what it is doing and why (debug overlay, inspector, tests).
import { Perception } from './perception.js';
import { readTells, intentOf } from './features.js';
import { Memory } from './memory.js';
import { self } from './self.js';
import { containSpot, laneCutoff, arrive } from './defense/contain.js';
import { mulberry32 } from './rng.js';
import { attack } from './offense/attack.js';
import { arrowFor } from '../control/arrows.js';
import { readMiss, riseTime } from './rebound.js';
import { planPath, los } from '../navgrid.js';

const THINK = 1 / 30, DWELL = 0.22, HYST = 0.1;
const unit = (x, y) => { const l = Math.hypot(x, y) || 1; return { x: x / l, y: y / l }; };
// how far along a route from `from`, starting at its point i
const routeLen = (from, path, i) => { let L = 0, c = from; for (let k = i; k < path.length; k++) { L += Math.hypot(path[k].x - c.x, path[k].y - c.y); c = path[k]; } return L; };
// a dead ball somebody is already going round for (ball -> { brain, t }): only one of us walks the long way
const FETCH = new WeakMap();
const NONE = () => ({ dir: { x: 0, y: 0 }, moves: [], arrows: [] });

export class AIBrain {
  constructor(opts = {}) {
    this.opts = opts; this.per = null; this.mem = new Memory();
    this.acc = THINK; this.last = null; this.beh = null; this.behT = 0; this.t = 0;
    this.oppTop = 0;                      // fastest the opponent has been seen moving
    this.rng = null; this.swipeT = -9;
    this.info = { role: '-', state: '-', why: '', target: null, mode: '', gap: 0 };
  }

  read(p, world, dt) {
    if (!this.per) this.per = new Perception(p);
    if (!this.rng) this.rng = mulberry32((((p.seed || 1) * 31 + 5) ^ (this.opts.seed || 0)) >>> 0);
    this.per.observe(world);
    this.t += dt; this.behT += dt; this.mem.update(dt);
    this.notice(world);
    this.acc += dt;
    if (this.acc < THINK - 1e-6 && this.last) return { ...this.last, moves: [], arrows: [] };
    this.acc = 0;
    const m = world.matchOf ? world.matchOf(p) : world.match;
    const out = m?.hoop ? this.think(p, world, m) : NONE();
    this.last = out;
    return out;
  }

  // public information: shot results (anyone watching sees them). (Read from the shooters' own shot logs, like my
  // own below: the judged events were never seen here - the brains think at the start of a frame, before the balls
  // are judged, and a frame's events are gone by the next one - so this memory of the opponent's makes and misses by
  // range, which the containment reads (ai/defense/contain.js), was always empty)
  notice(world) {
    for (const a of world.athletes) {
      if (a === this.per.self || !a.sc?.log || !this.per.sameScene(a)) continue;
      const L = a.sc.log, seen = (this.othSeen ||= new Map());
      let i = Math.min(seen.get(a) ?? L.length, L.length);
      for (; i < L.length && L[i].judged; i++) { const D = L[i].D ?? 15; this.mem.shot(D < 9 ? 'in' : D < 22 ? 'mid' : 'out', !!L[i].scored); }
      seen.set(a, i);
    }
    // my own shots at the rim, from my own shot log: a miss is remembered a little while (offense/attack.js:
    // not straight back up into it). (Not from the events: the brains think at the start of a frame, before
    // the balls are judged, and a frame's events are gone by the next one.)
    const L = this.per.self.sc?.log;
    if (L) {
      let i = Math.min(this.ownSeen ?? L.length, L.length);
      for (; i < L.length && L[i].judged; i++) if ((L[i].D ?? 15) < 9) { if (L[i].scored) this.rimMiss = []; else (this.rimMiss ||= []).push(this.t); }
      this.ownSeen = i;
    }
  }
  rimMisses() { return (this.rimMiss || []).filter((t) => this.t - t < 14).length; }

  // pick a behavior: switch only to a clearly better one, and not before the current one has had a moment
  choose(options) {
    let best = options[0];
    for (const o of options) if (o.score > best.score) best = o;
    const cur = options.find((o) => o.name === this.beh);
    if (cur && best.name !== cur.name && (best.score < cur.score + HYST || this.behT < DWELL) && !best.urgent) best = cur;
    if (best.name !== this.beh) { this.beh = best.name; this.behT = 0; }
    return best;
  }

  think(p, world, m) {
    const poss = m.poss, opp = this.per.others()[0];
    const role = poss ? poss.role(p) : 'defense', state = poss?.state || 'live';
    const out = this.thinkRole(p, world, m, poss, opp, role, state);
    // eyes on the ball while it's free (a rebound, a loose ball, a blocked shot), else on the man
    const fb = this.per.seenBalls()[0];
    if (fb && !self.hasBall(p) && !out.lookAt) out.lookAt = { x: fb.x, y: fb.y };
    return out;
  }
  thinkRole(p, world, m, poss, opp, role, state) {
    this.info.role = role;
    const s = opp ? this.per.seen(opp) : null;
    // their top speed: the fastest SMOOTHED speed seen (single noisy readings don't count), fading slowly
    if (s) { this.oppSp = (this.oppSp || 0) + (Math.hypot(s.vel.x, s.vel.y) - (this.oppSp || 0)) * 0.25; this.oppTop = Math.max(this.oppTop * 0.999, this.oppSp); }
    // between possessions: get the ball back to its owner and check it up
    if (state === 'over') return this.postGame(p, m, s);
    if (state === 'dead' || state === 'check') {
      // (sitting down, tying a shoe, helping someone up: stay put until it's done)
      if (self.gestureStill(p)) return { dir: { x: 0, y: 0 }, moves: [], arrows: [], hold: true, sprint: false };
      // somebody on the floor between plays: a good sport goes and offers a hand, a trash talker goes and
      // stands over them (a choice, physically walked; the director - talk - does the rest when close)
      if (s?.down && !self.hasBall(p)) { const P = self.persona(p), d = Math.hypot(s.pos.x - p.pos.x, s.pos.y - p.pos.y);
        const help = (P.respect ?? 0.6) >= 0.65 && (P.trash ?? 0.15) < 0.5, over = (P.trash ?? 0.15) >= 0.6 && (P.respect ?? 0.6) < 0.45;
        if ((help || over) && d < 16) { this.info.state = help ? 'helping up' : 'standing over'; return { moves: [], arrows: [], ...arrive(p, s.pos, { slack: help ? 2.3 : 2.0, faceAt: Math.atan2(s.pos.y - p.pos.y, s.pos.x - p.pos.x) }), sprint: false }; } }
      const o = this.checkUp(p, m, state, role, s);
      // (celebrating / reacting: no rush - walk it off; the moment costs a little time, never a step of play)
      if (self.gesturing(p)) return { ...o, sprint: false, speed: Math.min(o.speed ?? 5, 5) };
      return o;
    }
    this.holdT = 0; this.slammed = false;
    // a shot just went up from right in front of me: finish the contest (hand up, the late jump) before
    // turning to the glass
    if (state === 'shot' && role === 'defense' && poss.t < 0.4 && s && Math.hypot(s.pos.x - p.pos.x, s.pos.y - p.pos.y) < 8) return this.defend(p, m, opp, s);
    // no one has the ball: go get it
    if (state === 'rebound' || (state === 'shot' && !self.hasBall(p))) return this.rebound(p, m, state, s, role, opp);
    if (state === 'loose') return this.getBall(p, m, state);
    if (role === 'defense') return this.defend(p, m, opp, s);
    return this.offense(p, m, state);
  }

  // ------------------------------------------------------------------ defense
  defend(p, m, opp, s) {
    if (!s) return NONE();
    const hoop = m.hoop, t = readTells(this.per, opp);
    this.observe(p, t, s, hoop);
    // what I've learned about them (ai/memory.js): crossed up again and again, I buy their body less and
    // wait longer; shown a lot of shot fakes, I stay down longer - learned as fast as I read the game
    // (how fast: reading the game and the patience to use what it read - a gambler keeps going for it)
    const learn = Math.max(0.15, Math.min(1.3, 0.5 * (p.d.def?.read ?? 0.26) / 0.26 + 0.5 * ((p.d.def?.patience ?? 1) - 0.5) / 0.5));
    const crossH = this.mem.crossHab() * learn, fakeH = this.mem.fakeHab() * learn;
    this.learnK = learn;
    const bite = (p.d.def?.bite ?? 1) * (1 - 0.35 * crossH), raw = intentOf(t, bite);
    // what their body says, held for a moment before believing it: a patient (disciplined) defender
    // waits for the read to persist, an eager one jumps on the first sign
    const tau = (0.05 + 0.15 * (p.d.def?.patience ?? 1)) * (1 + 0.8 * crossH), k = Math.min(1, THINK / tau);
    const I = (this.belief ||= { x: 0, y: 0, conf: 0 });
    I.x += (raw.x * raw.conf - I.x) * k; I.y += (raw.y * raw.conf - I.y) * k;
    const il = Math.hypot(I.x, I.y), intent = il > 1e-3 ? { x: I.x / il, y: I.y / il, conf: Math.min(1, il) } : { x: 0, y: 0, conf: 0 };
    // where I think they'll be (late picture + anticipation), shifted toward where I believe they're going
    // - by more the more I believe sellable tells (bite): the hook every fake and move pulls on
    const pred = this.per.predict(opp);
    const lead = (0.35 + 0.9 * Math.max(0, bite - 0.4)) * intent.conf;
    // (only sideways: WHICH WAY they're going is what a sell is about; toward the rim, the plain
    // prediction already says how fast they're coming)
    const uR = unit(hoop.x - pred.x, hoop.y - pred.y), sd = intent.x * -uR.y + intent.y * uR.x;
    const at = { x: pred.x - uR.y * sd * lead, y: pred.y + uR.x * sd * lead };
    const spot = containSpot(p, s, hoop, this.mem, { at, oppTop: this.oppTop, ballLat: t?.ballLat });
    const faceA = Math.atan2(s.pos.y - p.pos.y, s.pos.x - p.pos.x);
    // am I beaten? (they're closer to the rim than I am, along their line to it)
    const u = unit(hoop.x - s.pos.x, hoop.y - s.pos.y);
    const ahead = (p.pos.x - s.pos.x) * u.x + (p.pos.y - s.pos.y) * u.y;
    const sp = Math.hypot(s.vel.x, s.vel.y), toRim = (s.vel.x * u.x + s.vel.y * u.y) / Math.max(1, sp);
    // the lane I cut off is the one I BELIEVE they're taking (a sold move bends it toward the fake)
    const believed = { ...s, vel: { x: s.vel.x - uR.y * sd * lead * 4, y: s.vel.y + uR.x * sd * lead * 4 } };
    const cut = laneCutoff(p, at, believed, hoop, p.facing, spot.gap);
    // walled up: I'm squarely in their way, they're on me and still coming - sit down and take it
    // (holding the spot braces the body; giving ground would just let them walk me to the rim)
    // (judged on where I believe they are NOW - the late picture alone would always be a step behind)
    const rx = p.pos.x - pred.x, ry = p.pos.y - pred.y, dist = Math.hypot(rx, ry) || 1;
    const lat = Math.abs(rx * -u.y + ry * u.x), closing = (s.vel.x * rx + s.vel.y * ry) / dist;
    const wall = ahead > 0.6 && lat < 1.4 && dist < 2.4 + 0.08 * sp && closing > 1.5;
    // a shot coming (what the body shows: ball up, both hands, rising; or already in the air)
    // (and a shot just out of their hands, still rising near them: that's the moment to be up there)
    const justOut = !s.ball && this.per.seenBalls().some((fb) => fb.shot && fb.vz > 0 && Math.hypot(fb.x - s.pos.x, fb.y - s.pos.y) < 4);
    const shooting = Math.max(t?.shooting || 0, t?.airborne && t?.hasBall ? 1 : 0, justOut ? 0.9 : 0);
    // how readily this defender believes a shot is coming (and so closes out hard / leaves its feet)
    const eager = (0.35 + 0.65 * Math.min(1.6, bite) / 1.6) * (1.6 - 0.6 * (p.d.def?.patience ?? 1));
    const options = [
      { name: 'contest', score: shooting > 0.4 && dist < 9 ? 0.98 : 0, urgent: shooting > 0.4 },
      { name: 'contain', score: 0.6 },
      { name: 'wall', score: wall ? 0.92 : 0, urgent: wall },
      { name: 'cutoff', score: cut && sp > 4 && toRim > 0.25 ? 0.7 + 0.1 * toRim : 0, cut },     // (drives only: around the perimeter, contain slides)
      { name: 'recover', score: !cut && sp > 5 && toRim > 0.3 && ahead > -0.5 ? 0.8 : 0, urgent: ahead < 1 },
      { name: 'chase', score: ahead < -0.8 && sp > 4 ? 0.95 : 0, urgent: true },
    ];
    const b = this.choose(options);
    let out, why = '';
    if (b.name === 'contain') {
      // well off the spot (they're running the arc faster than I can slide): open up and run, then face up again
      // - or because I believe they're going and jump it (biting: open the hips and run with the sell;
      // only an eager, undisciplined read does this on a moderately confident tell)
      const off = Math.hypot(spot.x - p.pos.x, spot.y - p.pos.y);
      const bit = intent.conf * bite > 0.95 && Math.hypot(s.vel.x, s.vel.y) > 3 && off > 0.8;
      this.runOpen = this.runOpen ? off > 2 || bit : off > 3.5 || bit;
      out = arrive(p, spot, this.runOpen ? { sprintOk: off > 6 || bit } : { faceAt: faceA });
      why = `${spot.mode} gap ${spot.gap.toFixed(1)}${bit ? ' (bit)' : this.runOpen ? ' (running)' : ''}`; this.info.target = spot;
    }
    else if (b.name === 'wall') { out = { dir: { x: 0, y: 0 }, faceAt: faceA }; why = 'walled up'; this.info.target = { x: p.pos.x, y: p.pos.y }; }
    else if (b.name === 'contest') {
      // hands up; close out to a hand's length in front of the shooter - all the way once they're
      // actually rising, only as far as this defender believes the motion before that (an eager one
      // lunges at a pump fake and gets driven by; a disciplined one stays down in its gap)
      const gapC = t?.airborne ? 1.9 : spot.gap - (spot.gap - 1.9) * Math.min(1, Math.max(0, eager * shooting - 0.25) / 0.75);
      const T = { x: pred.x + u.x * gapC, y: pred.y + u.y * gapC };
      out = arrive(p, T, { faceAt: faceA, slack: 0.25 }); why = `contest ${shooting.toFixed(2)}`; this.info.target = T;
    }
    else if (b.name === 'cutoff' && b.cut) { out = arrive(p, b.cut, { faceAt: b.cut.how === 'slide' ? faceA : null, sprintOk: b.cut.how === 'run' }); why = `cut off (${b.cut.how}, ${b.cut.t.toFixed(1)}s)`; this.info.target = b.cut; }
    else if (b.name === 'recover' || b.name === 'cutoff') {
      // turn and run to a spot between them and the rim
      const D = Math.hypot(hoop.x - s.pos.x, hoop.y - s.pos.y), k = Math.min(D - 1, 6 + sp * 0.3);
      const T = { x: s.pos.x + u.x * k, y: s.pos.y + u.y * k };
      out = arrive(p, T, { sprintOk: true }); why = 'beaten: recover'; this.info.target = T;
    } else {
      // behind them: run them down, on their hip
      const T = { x: pred.x + s.vel.x * 0.2 - u.x * 0.8, y: pred.y + s.vel.y * 0.2 - u.y * 0.8 };
      out = arrive(p, T, { sprintOk: true, slack: 0.1 }); why = 'chase'; this.info.target = T;
    }
    this.info.state = b.name; this.info.why = why; this.info.mode = spot.mode; this.info.gap = spot.gap;
    // the stance and arms: what I believe about where they and the ball are (contesting comes later)
    // a swipe at the ball: when it's exposed on my side and in reach (away from their body, low, not
    // shielded) - how often I go for it is my appetite for gambling; a miss costs me (defense/moves.js)
    const moves = [];
    if (!this.rng) this.rng = mulberry32(((p.seed || 1) * 31 + 5) >>> 0);
    if (s.ball && !self.inMove(p) && this.t - this.swipeT > 1.2 && (b.name === 'contain' || b.name === 'wall')) {
      const bx = s.ball.x - p.pos.x, by = s.ball.y - p.pos.y, bd = Math.hypot(bx, by);
      const exposed = Math.max(0, Math.min(1, (Math.hypot(s.ball.x - s.pos.x, s.ball.y - s.pos.y) - 0.55) / 0.7));
      // a clean, disciplined defender only goes for a ball that's really there; one with loose hands
      // reaches at a shielded ball anyway (through the arm, around the body - that's where the arm
      // slaps and reach-ins come from); a dirty one doesn't care what's in the way
      const clean = p.d.def?.handsClean ?? 0.6, dirty = p.d.def?.dirty ?? 0.4;
      const looseHands = Math.max(0, 0.75 - clean) * 0.8 + Math.max(0, dirty - 0.5) * 0.6;
      const myside = (s.ball.x - s.pos.x) * (p.pos.x - s.pos.x) + (s.ball.y - s.pos.y) * (p.pos.y - s.pos.y) > 0 ? 1 : 0.15 + looseHands;
      const inReach = bd < p.d.armLen + 0.6 ? 1 : 0;
      // (embarrassed or frustrated and not composed: the hands get busier - game/mood.js)
      const want = inReach * Math.max(exposed, looseHands * 0.7) * myside * (0.15 + (p.d.def?.gambleK ?? 0.3)) * (s.ball.z < 3.4 ? 1 : 0.5) * (1 + 1.5 * self.motives(p).gamble);
      if (this.rng() < want * THINK * 1.3) { moves.push('swipe'); this.swipeT = this.t; why += ' + swipe'; }      // (~0.5/s at a typical appetite, while it's there)
    }
    // leaving the feet: an eager defender jumps at the first sign of a shot (and gets pump-faked), a
    // disciplined one waits until the shooter is actually off the floor or the ball is out
    let jumpPower;
    const shotBallNow = this.per.seenBalls().find((fb) => fb.shot && fb.vz > 0 && Math.hypot(fb.x - p.pos.x, fb.y - p.pos.y) < 8);
    if (b.name === 'contest' && p.grounded && !self.inMove(p) && this.t - (this.jumpT ?? -9) > 1.1) {
      const ballOut = !s.ball && this.per.seenBalls().some((fb) => fb.shot && fb.vz > 0 && Math.hypot(fb.x - s.pos.x, fb.y - s.pos.y) < 4);
      // (a motion alone, from someone whose fakes I've seen plenty of: this time I may wait for the feet
      // to leave - decided once per motion, ai/memory.js; see observe())
      let trigger = t?.airborne || ballOut ? 1 : this.ob?.hold ? 0 : shooting * eager;
      this.info.jump = { trigger: +trigger.toFixed(2), shooting: +shooting.toFixed(2), eager: +eager.toFixed(2), fakeH: +fakeH.toFixed(2) };
      // at the rim: a shot-blocker times the jump to the gather (the finish comes fast there)
      const atRim = Math.hypot(hoop.x - pred.x, hoop.y - pred.y) < 9;
      if (atRim && shooting > 0.5) trigger = Math.max(trigger, shooting * (0.55 + 0.6 * (p.d.def?.block ?? 0.6)));
      // a reckless shot-blocker goes for it from farther away (and from behind); everyone's timing
      // carries their own error (def.blockTiming) - a late jump into a shooter is how body fouls happen
      const reckless = Math.max(0, (p.d.def?.gambleK ?? 0.3) - 0.4) + Math.max(0, (p.d.def?.bite ?? 1) - 1) * 0.5;
      const near = Math.hypot(p.pos.x - pred.x, p.pos.y - pred.y) < 6 + 4 * reckless;
      // a ball already out of the hands: only worth leaving the floor if a hand can still get to it - where
      // it will be by the top of my jump (load + rise), against how high and far my hands get up there
      // (no point jumping at a ball that's gone: a hand up, and find the man for the rebound)
      let gone = false;
      if (ballOut && shotBallNow) {
        const tp = (p.d.loadTime ?? 0.16) * 0.9 + (p.d.jumpVel ?? 14) / 32 * 0.8;
        const bx = shotBallNow.x + shotBallNow.vx * tp, by = shotBallNow.y + shotBallNow.vy * tp, bz = shotBallNow.z + shotBallNow.vz * tp - 16 * tp * tp;
        gone = bz > self.reach(p) + self.jumpRise(p) + 0.3 || Math.hypot(bx - p.pos.x, by - p.pos.y) > p.d.armLen + 1.2;
      }
      if (trigger > 0.7 && near && !gone) {
        if (this.jumpAt == null) { const g = (this.rng() + this.rng() + this.rng() - 1.5) * 1.15; this.jumpAt = this.t + Math.max(0, g * (p.d.def?.blockTiming ?? 0.07)); }
        if (this.t >= this.jumpAt) {
          moves.push('jump'); this.jumpT = this.t; this.jumpAt = null; why += t?.airborne || ballOut ? ' + jump' : ' + jump (early)';
          // how hard: as high as the ball needs a hand (a closeout hop at a jump shooter; everything at
          // the rim, and everything for a reckless shot-blocker - who then is out of the rebound)
          const bz = (shotBallNow?.z ?? s.ball?.z ?? 9) + 0.6, need = bz - self.reach(p), rise = self.jumpRise(p);
          jumpPower = atRim || reckless > 0.25 ? 1 : Math.max(0.45, Math.min(1, Math.sqrt(Math.max(0.15, need) / rise)));
        }
      } else this.jumpAt = null;
    }
    // a hand on the man: a physical, rule-bending defender keeps a hand on the ball handler's hip when
    // he's right on him (it slows him a touch; it's also a hand check)
    const handCheck = (b.name === 'contain' || b.name === 'wall') && dist < 3.6 && ((p.d.def?.dirty ?? 0.4) * 0.6 + (p.d.def?.physical ?? 0.5) * 0.4) > 0.62;
    // weight goes with the belief: a disciplined defender stays centred, a biting one leans into it
    const leanK = 0.07 * bite * intent.conf * (b.name === 'contain' || b.name === 'cutoff' ? 1 : 0.3);
    // a shot in the air near me: the block reach goes to where I believe the ball is now
    const shotBall = this.per.seenBalls().find((fb) => fb.shot && Math.hypot(fb.x - p.pos.x, fb.y - p.pos.y) < 6);
    const lagK = this.per.lag();
    // (a disciplined, vertical rim protector doesn't reach across the shooter - arms straight up, the
    // ball has to come to them)
    const vertical = (p.d.def?.vertical ?? 0.6) > 0.72;
    const block = vertical ? null : shotBall ? { x: shotBall.x + shotBall.vx * lagK, y: shotBall.y + shotBall.vy * lagK, z: shotBall.z + shotBall.vz * lagK - 16 * lagK * lagK } : s.ball && !p.grounded ? { x: s.ball.x, y: s.ball.y, z: s.ball.z } : null;
    const def = { block, handler: { x: pred.x, y: pred.y }, ball: s.ball ? { x: s.ball.x, y: s.ball.y, z: s.ball.z, vx: s.ball.vx, vy: s.ball.vy } : null, handsUp: b.name === 'contest' || !p.grounded ? 1 : 0, onBall: true, walled: b.name === 'wall', shooterThreat: spot.threat, lean: { x: intent.x * leanK, y: intent.y * leanK }, handCheck: handCheck ? { x: pred.x, y: pred.y } : null };
    // in the air at the rim, a disciplined rim protector goes straight up (verticality); everyone else
    // drifts into the shooter the way they were going
    if (!p.grounded && (p.d.def?.vertical ?? 0.6) > 0.7) out = { ...out, dir: { x: 0, y: 0 } };
    this.info.why = why;
    // turned and running (recovering, chasing): the head stays on the man
    const lookAt = b.name === 'recover' || b.name === 'chase' || b.name === 'cutoff' ? { x: pred.x, y: pred.y } : undefined;
    return { arrows: [], ...out, moves, def, ...(lookAt ? { lookAt } : {}), ...(jumpPower ? { jumpPower } : {}) };
  }
  // Watching them (what anyone on the floor would notice): a shot motion that never let go of the ball
  // (a fake - and whether I went for it), the drives and which way, and the times my own committed
  // weight got turned around on the ball (crossed up). All of it into memory.
  observe(p, t, s, hoop) {
    if (!t || !s) return;
    const ob = (this.ob ||= { motion: -9, bit: false, driveT: -9, hits: self.commitHits(p) });
    if (t.hasBall && t.shooting > 0.6 && s.grounded && ob.motion < 0) {
      ob.motion = this.t; ob.bit = false;
      // seen their fakes before? this time, maybe, I don't buy the motion (how used to it x how fast I learn)
      const fh = this.mem.fakeHab();
      ob.hold = fh > 0.01 && this.rng() < fh * (this.learnK ?? 1);
    }
    if (ob.motion > 0) {
      if (self.airborne(p)) ob.bit = true;
      if (this.t - ob.motion > 0.7) { if (t.hasBall && s.grounded) this.mem.fake(ob.bit); ob.motion = -9; ob.hold = false; }
    }
    if (t.hasBall && this.t - ob.driveT > 2.5) {
      const u = unit(hoop.x - s.pos.x, hoop.y - s.pos.y), v = s.vel, spd = Math.hypot(v.x, v.y);
      // (a drive that goes to a side - one straight down the middle says nothing about which way they like)
      const lat = (v.x * -u.y + v.y * u.x) / Math.max(1, spd);
      if (spd > 0.6 * p.d.runSpeed && (v.x * u.x + v.y * u.y) / spd > 0.55 && Math.abs(lat) > 0.25) { this.mem.drive(lat > 0 ? 'right' : 'left'); ob.driveT = this.t; }
    }
    const hits = self.commitHits(p);
    if (hits > ob.hits && t.hasBall && Math.hypot(s.pos.x - p.pos.x, s.pos.y - p.pos.y) < 9 && self.commitLast(p) > 0.25) this.mem.gotCrossed(self.commitLast(p));
    ob.hits = hits;
  }
  // after their make, before the check: drop back between them and the rim
  retreat(p, m, s) {
    if (!s) return NONE();
    const spot = containSpot(p, s, m.hoop, this.mem, { oppTop: this.oppTop });
    this.info.state = 'retreat'; this.info.target = spot;
    return { moves: [], arrows: [], ...arrive(p, spot, { faceAt: Math.atan2(s.pos.y - p.pos.y, s.pos.x - p.pos.x) }), def: { handler: { x: s.pos.x, y: s.pos.y }, ball: null, handsUp: 0, onBall: false } };
  }

  // ------------------------------------------------------------------ after the game
  // a good sport (or someone who just won) walks over for the handshake; the rest stay where they are; a
  // ball in the hands is just held. Sitting down / lying down (talk) is respected: stay put.
  postGame(p, m, s) {
    const P = self.persona(p), keep = { moves: [], arrows: [], hold: true, sprint: false };
    if (self.gestureStill(p) || p.down || !s) return { ...keep, dir: { x: 0, y: 0 } };
    const won = m.winner?.() === (p === m.human ? 'human' : 'ai');
    const shake = (P.respect ?? 0.6) >= 0.45 || (won && (P.trash ?? 0.15) < 0.6);
    if (shake && !s.down) { this.info.state = 'handshake'; return { ...keep, ...arrive(p, s.pos, { slack: 3.2, faceAt: Math.atan2(s.pos.y - p.pos.y, s.pos.x - p.pos.x) }), speed: 5 }; }
    this.info.state = 'game over'; return { ...keep, dir: { x: 0, y: 0 }, faceAt: Math.atan2(s.pos.y - p.pos.y, s.pos.x - p.pos.x) };
  }

  // ------------------------------------------------------------------ between possessions
  // A basket, a held ball, a ball that went away: whoever is nearer goes and gets it; if it isn't mine,
  // I give it back (a pass once I'm close); the owner walks it up to the top, the defender sets up in
  // front, and the check is two passes - to the defender and back - then we play.
  checkUp(p, m, state, role, s) {
    const P = m.poss, cs = m.checkSpot, h = m.hoop;
    const u = unit(h.x - cs.x, h.y - cs.y), defSpot = { x: cs.x + u.x * 6, y: cs.y + u.y * 6 };
    const mine = role === 'offense';
    const face = (q) => Math.atan2(q.y - p.pos.y, q.x - p.pos.x);
    // (how it's handed over is personality: talk - a hard one when mad, rolled, lobbed... self.giveBackStyle)
    const pass = (to, why) => { this.holdT = 0; this.info.state = 'check'; this.info.why = why; const style = self.giveBackStyle(p, this.rng); return { dir: { x: 0, y: 0 }, moves: ['pass'], arrows: [], hold: true, passTo: { x: to.x, y: to.y, z: 4.2, who: this.per.others()[0], style }, faceAt: face(to) }; };
    if (self.hasBall(p)) {
      this.holdT = (this.holdT || 0) + THINK;
      // (mad, with a temper, the ball in my hands after what just happened: slam it into the floor - or bat it
      // away - once; it's a real ball, so it bounces high / rolls off and somebody goes and gets it)
      { const P = self.persona(p), heat = self.mad(p) * ((P.temper ?? 0.35) - 0.4);
        if (!this.slammed && heat > 0.12 && this.holdT > 0.4 && this.rng() < heat * 2) {
          this.slammed = true;
          const bat = (P.respect ?? 0.6) < 0.35 && this.rng() < 0.5, side = this.rng() < 0.5 ? 1 : -1;
          const to = bat ? { x: p.pos.x + side * 14, y: p.pos.y + 6, z: 1 } : { x: p.pos.x + Math.cos(p.facing) * 0.6, y: p.pos.y + Math.sin(p.facing) * 0.6, z: 0 };
          this.info.why = bat ? 'batting it away' : 'slamming it';
          return { dir: { x: 0, y: 0 }, moves: ['pass'], arrows: [], hold: true, passTo: { ...to, who: null, style: bat ? 'bat' : 'slam' } };
        } }
      // (between possessions the ball is carried, not dribbled)
      const keep = (o) => ({ ...o, hold: true });
      if (!mine) {
        // their ball: bring it back and give it to them (or, in the check, hand it straight back)
        const them = s ? s.pos : cs, d = Math.hypot(them.x - p.pos.x, them.y - p.pos.y);
        // (from out past the fence: the way round first - a pass into the fence just comes back)
        const back = this.via('back', p, them);
        if (this.holdT > (state === 'check' ? 0.35 : 0.5) && d < 16 && !back) return pass(them, state === 'check' ? 'checking it back' : 'giving it back');
        this.info.state = 'check'; this.info.why = 'bringing it back';
        if (back) { this.info.target = back.wp; return keep({ moves: [], arrows: [], ...arrive(p, back.wp, { slack: 0.2 }), faceAt: face(back.wp) }); }
        return keep({ moves: [], arrows: [], ...arrive(p, them, { slack: 9 }), faceAt: face(them) });
      }
      // mine: up to the top; check it once the defender is set in front
      const atSpot = Math.hypot(cs.x - p.pos.x, cs.y - p.pos.y) < 3.5;
      if (!atSpot) {
        this.info.state = 'check'; this.info.why = 'to the top'; this.holdT = 0;
        // (picked up out past the fence: the way round back to the court, not straight into the fence)
        const top = this.via('top', p, cs);
        if (top) { this.info.target = top.wp; return keep({ moves: [], arrows: [], ...arrive(p, top.wp, { slack: 0.2 }) }); }
        // (somebody who isn't taking it seriously dribbles it up messing around: a move now and then)
        const goof = self.motives(p).goof || 0;
        if (goof > 0.3) { this.info.why = 'messing around'; const trick = this.rng() < goof * 0.05 ? ['b', 'o', 'bo'][Math.floor(this.rng() * 3)] : null; return { moves: [], arrows: trick ? arrowFor(Math.atan2(cs.y - p.pos.y, cs.x - p.pos.x), self.ballHand(p), trick) : [], ...arrive(p, cs, { slack: 1 }) }; }
        return keep({ moves: [], arrows: [], ...arrive(p, cs, { slack: 1 }) });
      }
      const ready = s && Math.hypot(s.pos.x - p.pos.x, s.pos.y - p.pos.y) < 11;
      if (state === 'check' && !P.checkStage && ready && this.holdT > 0.7) return pass(s.pos, 'check');
      this.info.state = 'check'; this.info.why = ready ? 'checking' : 'waiting for the D';
      // (a restless one bounces it while waiting instead of holding it)
      if ((self.persona(p).restless ?? 0.3) > 0.55) return { dir: { x: 0, y: 0 }, moves: [], arrows: [], faceAt: face(s ? s.pos : h), hold: false };
      return keep({ dir: { x: 0, y: 0 }, moves: [], arrows: [], faceAt: face(s ? s.pos : h) });
    }
    this.holdT = 0;
    // nobody's holding it: the nearer one goes and gets it (both if it's close to even)
    const theyHold = !!s?.ball;
    const balls = this.per.seenBalls();
    let b = null, bd = Infinity;
    for (const fb of balls) { const d = Math.hypot(fb.x - p.pos.x, fb.y - p.pos.y); if (d < bd) { bd = d; b = fb; } }
    // (a pass coming to me: go meet it)
    if (!theyHold && b && P.checkStage && m.canCatch(p)) { this.info.state = 'check'; this.info.why = 'taking the pass'; return { moves: [], arrows: [], ...arrive(p, { x: b.x + b.vx * 0.15, y: b.y + b.vy * 0.15 }, { slack: 0.1 }) }; }
    if (!theyHold && b && P.checkStage == null) {
      const theirD = s ? Math.hypot(b.x - s.pos.x, b.y - s.pos.y) : 99;
      // (a ball at rest off the court: one of us goes for it and keeps going. The long way round a fence first
      // takes you further from it, and 'the nearer one goes' turned the one walking it back halfway, again and again)
      const still = Math.hypot(b.vx, b.vy) < 1 && b.z < 1.2, away = still && !!b.ref && !(m.inside?.(b.x, b.y, 1) ?? true);
      const c = away ? FETCH.get(b.ref) : null;
      const going = c?.brain === this && this.t - c.t < 0.5, taken = c && c.brain !== this && c.brain.t - c.t < 0.5;
      if (going || (!taken && this.t > (this.noFetchT ?? -9) && bd < theirD + 2.5)) {
        this.info.state = 'check'; this.info.why = 'getting the ball';
        if (away) FETCH.set(b.ref, { brain: this, t: this.t });
        // (a dead ball at rest somewhere off the court - past the fence, behind a bench, after an out-of-bounds
        // call: the way round to it (navgrid.js routes via this.via; a clear line is just a straight walk).
        // Straight at it, it pinned them against the fence for good. A rolling one: straight at where it's going)
        if (still && bd > 1.8) {
          const cu = this.cu && this.cu.ref === b.ref ? this.cu : (this.cu = { ref: b.ref, best: Infinity, bt: this.t });
          const v = this.via('fetch', p, b), left = v ? v.left : bd;
          if (left < cu.best - 0.5) { cu.best = left; cu.bt = this.t; }
          // (no closer in 8 s - there's no way to it from here: let the other one try, or somebody out there)
          if (this.t - cu.bt < 8) {
            const wp = v ? v.wp : b;
            this.info.target = wp;
            return { moves: [], arrows: [], ...arrive(p, wp, { sprintOk: bd > 10, slack: 0.2 }), lookAt: { x: b.x, y: b.y } };
          }
          this.cu = null; this.noFetchT = this.t + 6; FETCH.delete(b.ref);
        } else return { moves: [], arrows: [], ...arrive(p, { x: b.x + b.vx * 0.3, y: b.y + b.vy * 0.3 }, { sprintOk: bd > 10, slack: 0.1 }) };
      }
    }
    // otherwise: my spot for the check, facing the other one (from out past the fence: the way round)
    const T = mine ? cs : defSpot;
    this.info.state = 'check'; this.info.why = mine ? 'to the top' : 'setting up';
    const v = this.via('spot', p, T);
    if (v) { this.info.target = v.wp; return { moves: [], arrows: [], ...arrive(p, v.wp, { slack: 0.2 }) }; }
    return { moves: [], arrows: [], ...arrive(p, T, { faceAt: face(mine ? h : cs), slack: 0.6 }) };
  }

  // A way round to somewhere a straight walk can't reach (a dead ball past the fence, the way back with it):
  // a navgrid.js route, re-checked every second but kept unless a new one is clearly shorter - two near-equal
  // ways round (either end of the fence) made a plain re-plan flip between them, and they walked back and
  // forth for good. Returns { wp, left } (the next point to walk to, how far is left), or null: walk straight.
  via(key, p, to) {
    const R = this.routes || (this.routes = {}), pos = p.pos;
    const r = R[key] || (R[key] = { path: null, i: 0, t: -9 });
    if (this.t - r.t > 1) {
      r.t = this.t;
      if (los(pos, to)) r.path = null;
      else {
        const fresh = planPath(pos, to);
        if (!fresh) r.path = null;
        else {
          const end = r.path?.[r.path.length - 1];
          const oldL = r.path && los(pos, r.path[r.i]) ? routeLen(pos, r.path, r.i) + Math.hypot(end.x - to.x, end.y - to.y) : Infinity;
          if (routeLen(pos, fresh, 0) < oldL * 0.85 - 3) { r.path = fresh; r.i = 0; }
          // (cut the corner when the point after next is in plain sight)
          while (r.i < r.path.length - 1 && los(pos, r.path[r.i + 1])) r.i++;
        }
      }
    }
    if (!r.path) return null;
    while (r.i < r.path.length - 1 && Math.hypot(r.path[r.i].x - pos.x, r.path[r.i].y - pos.y) < 1.2) r.i++;
    // (the last leg goes to where it is now - a target that moved a little keeps the route)
    const wp = r.i >= r.path.length - 1 ? { x: to.x, y: to.y } : r.path[r.i];
    return { wp, left: routeLen(pos, r.path, r.i) };
  }

  // ------------------------------------------------------------------ the ball is free
  // ------------------------------------------------------------------ rebounding
  // A shot is up, or just came off the iron. Read where it'll come down (ai/rebound.js: the ball's own
  // physics run on what I saw, re-read every time it hits the rim or the glass). The defender then puts
  // a body on the man first - a box-out: back into them, between them and the ball, low and wide, held
  // until the ball comes off - unless they're a ball-watcher (low boxOut), who just goes for the spot.
  // The shooter follows the shot and fights around a box-out. Everyone gets under it and times the jump
  // so the hands meet the ball at the top (reb.timing); the bodies and catch.js decide who gets it.
  rebound(p, m, state, s, role, opp) {
    const fr = this.per.seenBallFrame(), fb = fr?.list.find((b) => b.shot) || fr?.list[0];
    if (!fb) return NONE();
    // on the floor (rolling, bouncing low): just go and get it
    if (fb.z < 2.6 && fb.vz < 3) return this.getBall(p, m, state);
    const hoop = m.hoop, R = p.d.reb || {}, now = this.t, g = () => (this.rng() + this.rng() + this.rng() - 1.5) * 1.15;
    let rb = this.rb;
    if (!rb || rb.ref !== fb.ref) {
      // a new shot: how I read it (my read error, held for the shot), whether I box out at all
      const err = R.read ?? 1.6;
      // (the shooter: follow the shot, or not - effort and rebounding say how often, and a long shot's
      // rebound is far away and a long way to go for; a shot from in close is followed nearly always)
      const sD = m.hoop ? Math.hypot(p.pos.x - m.hoop.x, p.pos.y - m.hoop.y) : 12;
      // (tired legs: fewer crashes, fewer box-outs - the first things effort gives up)
      const legs = self.energy(p);
      const crash = role !== 'offense' || this.rng() < (0.3 + 0.45 * (p.d.def?.hustle ?? 0.6) + 0.25 * Math.min(1, (3.2 - err) / 2.7)) * (sD < 10 ? 1.25 : sD > 21 ? 0.6 : 1) * (0.55 + 0.45 * legs);
      rb = this.rb = { ref: fb.ref, at: -9, bias: { x: g() * err * 0.45, y: g() * err * 0.45 }, box: this.rng() < (0.15 + 0.8 * (R.boxOut ?? 0.6)) * (0.7 + 0.3 * legs), crash, jit: g() * (R.timing ?? 0.08), jumped: 0, swim: 0, grabZ: self.reach(p) + self.jumpRise(p) * 0.9 };
      // (the walk-away: a confident shooter who felt it leave the hand right turns and walks back before it
      // lands - real rebound position given up for the show; only the sure-of-themselves ever do it)
      { const P = self.persona(p), sure = 0.5 * (P.selfBelief ?? 0) + 0.4 * Math.max(0, P.ego ?? 0) + 0.3 * (P.flair ?? 0);
        if (role === 'offense' && sD > 15 && sure > 0.25 && self.releaseFeel(p) > 0.6 && this.rng() < sure) { rb.crash = false; rb.walk = true; } }
    }
    const offIron = fb.rimHits > 0 || fb.boarded;
    if (now - rb.at > 1 / 6 || fb.rimHits !== rb.rim || fb.boarded !== rb.board) {
      // (the first point I can actually get to in time: run there, hands up to grabZ)
      const vmax = p.d.runSpeed * (p.d.sprintMul ?? 1.3), age = fr.age, mx = p.pos.x, my = p.pos.y, gz = rb.grabZ;
      const can = (x, y, z, t) => z <= gz && Math.hypot(x - mx, y - my) <= 1.4 + Math.max(0, t - age - 0.15) * vmax;
      rb.read = readMiss(fb, hoop, { grabZ: rb.grabZ, n: 5, sv: 0.12 + 0.06 * (R.read ?? 1.6), rng: this.rng, can });
      rb.at = now; rb.rim = fb.rimHits; rb.board = fb.boarded; rb.age = fr.age;
    }
    const rd = rb.read, G0 = rd.grab || rd.floor;
    // (likely going in, or no read yet: the spot in front of the rim)
    const c = hoop.rimCenter(), front = unit(p.pos.x - c.x, p.pos.y - c.y);
    const bk = offIron ? 0.5 : 1;                                   // (a ball off the iron is easier to read)
    const G = G0 && rd.makeP < 0.7 ? { x: G0.x + rb.bias.x * bk, y: G0.y + rb.bias.y * bk, z: G0.z ?? 3, t: G0.t } : { x: c.x + front.x * 4, y: c.y + front.y * 4, z: 9, t: 0.8 };
    const tG = Math.max(0, G.t - rb.age - (now - rb.at));          // seconds from now until it can be taken
    this.info.state = 'rebound'; this.info.target = G;
    const me = p.pos, dG = Math.hypot(G.x - me.x, G.y - me.y), out = { moves: [], arrows: [], lookAt: { x: fb.x, y: fb.y } };
    const sep = 1.2;                                                // (two torsos back to front)
    // 1) the box-out: the defender, while the ball is on its way (and after it comes off the iron, as long
    //    as it's still up out of reach and the man is still on my back), with the man near enough to matter.
    //    Find him (where he is NOW, by my read - the late picture would always be a step behind), put my
    //    back on his chest on his line to the ball, and move my feet with him: as fast as he goes, plus
    //    whatever I'm off by. The bodies (contact/body.js) decide whether it holds.
    const hold = !offIron ? tG > 0.3 : tG > 0.32 + 0.1 * (R.read ?? 1.6) / 1.6 && fb.z > 6;
    if (s && role === 'defense' && rb.box && hold) {
      const pr = this.per.predict(opp) || s.pos;
      const oG = Math.hypot(G.x - pr.x, G.y - pr.y), om = Math.hypot(pr.x - me.x, pr.y - me.y);
      // (they're already past me, level or closer to it: the box-out is lost - go for the ball)
      const mG = Math.hypot(G.x - me.x, G.y - me.y);
      // (and only a man who's coming: one drifting back for the next play isn't worth a body - go get it)
      const toward = (s.vel.x * (G.x - pr.x) + s.vel.y * (G.y - pr.y)) / Math.max(0.1, oG);
      if (om < 13 && oG < 18 && mG < oG + 0.4 && (toward > 1.5 || om < 2.2)) {
        const u = unit(G.x - pr.x, G.y - pr.y), B = { x: pr.x + u.x * sep * 0.85, y: pr.y + u.y * sep * 0.85 };   // (a little into them: the seal)
        this.info.state = 'box out'; this.info.target = B;
        const dx = B.x - me.x, dy = B.y - me.y, dd = Math.hypot(dx, dy), vm = Math.hypot(s.vel.x, s.vel.y);
        const mv = om > 5 ? arrive(p, B, { sprintOk: om > 7, slack: 0.05 }) : { dir: dd > 0.04 ? { x: dx / dd, y: dy / dd } : { x: 0, y: 0 }, speed: Math.max(1, Math.min(p.d.runSpeed, vm * 0.95 + dd * 7)), sprint: false };
        return { ...out, ...mv, faceAt: Math.atan2(G.y - me.y, G.x - me.x), def: { handler: { x: pr.x, y: pr.y }, boxOut: { x: pr.x, y: pr.y }, ball: { x: fb.x, y: fb.y, z: fb.z } } };
      }
    }
    // (a shooter who isn't following it: back toward the top, eyes on the ball, until it comes loose
    // near or the other side has it - then it's the defense; a long rebound coming my way, I go)
    if (!rb.crash && role === 'offense' && dG > 7) {
      const top = { x: c.x + front.x * 17, y: c.y + front.y * 17 };
      if (rb.walk && !offIron) { this.info.state = 'walk away'; this.info.target = top; return { ...out, ...arrive(p, top, { slack: 1.5 }), sprint: false, speed: 5, lookAt: top, faceAt: Math.atan2(top.y - p.pos.y, top.x - p.pos.x) }; }
      this.info.state = 'stay back'; this.info.target = top;
      return { ...out, ...arrive(p, top, { slack: 1.5 }) };
    }
    // 2) go for it: to the spot, arriving as it comes down (and around a body in the way)
    let T = { x: G.x, y: G.y };
    if (s && Math.hypot(s.pos.x - me.x, s.pos.y - me.y) < 2.8) {
      const v = unit(G.x - me.x, G.y - me.y), wx = s.pos.x - me.x, wy = s.pos.y - me.y;
      const along = wx * v.x + wy * v.y, lat = wx * -v.y + wy * v.x;
      if (along > 0 && along < Math.min(dG + 1, 2.6) && Math.abs(lat) < 1.5) {
        // sealed off: spin / swim to the open side (held, so it doesn't dither between the two)
        if (!rb.swim) rb.swim = lat > 0 ? -1 : 1;
        // (into their hip, not a detour around them: the contact decides whether I get by)
        T = { x: s.pos.x + v.x * 0.8 - v.y * rb.swim * (sep * 0.9), y: s.pos.y + v.y * 0.8 + v.x * rb.swim * (sep * 0.9) };
        this.info.state = 'fight for position';
      } else rb.swim = 0;
    }
    const hustle = p.d.def?.hustle ?? 0.6;
    Object.assign(out, arrive(p, T, { sprintOk: dG > 5 || (hustle > 0.55 && dG > 2.5), slack: 0.15 }));
    // 3) the jump: when the hands, rising, will reach it as it comes down here
    const reach = self.reach(p), need = G.z - reach + 0.25;
    if (need > 0 && dG < 2.6 && self.canJump(p) && (!rb.jumped || (now - rb.jumped > 0.7 && hustle > 0.6))) {
      const v0 = p.d.jumpVel ?? 14, lead = (p.d.loadTime ?? 0.16) * 0.9 + riseTime(Math.min(need, self.jumpRise(p)), v0);
      if (tG - lead <= rb.jit) { out.moves.push('jump'); rb.jumped = now; this.info.state = 'rebound jump'; }
    }
    return out;
  }

  getBall(p, m, state) {
    const balls = this.per.seenBalls();
    let best = null, bd = Infinity;
    for (const b of balls) { const d = Math.hypot(b.x - p.pos.x, b.y - p.pos.y); if (d < bd) { bd = d; best = b; } }
    this.info.state = 'ball'; this.info.why = state;
    if (!best) return NONE();
    // a ball I can't get to (it went off the court behind something: I've been trying and I'm no closer):
    // back off onto the court and wait - somebody out there will toss it back
    const gb = this.gb && this.gb.ref === best.ref ? this.gb : (this.gb = { ref: best.ref, d: bd, t: this.t, wait: -9 });
    if (bd < gb.d - 0.3) { gb.d = bd; gb.t = this.t; }
    const slow = Math.hypot(best.vx, best.vy) < 1 && best.z < 1;
    if (gb.round && this.t - gb.round > 20) gb.round = 0;
    if (!gb.round && slow && bd < 10 && this.t - gb.t > 1.6 && !m.inside?.(best.x, best.y, 1)) gb.wait = this.t + 6;
    if (!gb.round && this.t < gb.wait && slow) {
      // (nobody's come for it in a good while - nobody walking by out there: find a way round to it ourselves)
      if (this.t - gb.t > 9 && !best.ref?.fetcher) gb.round = this.t;
      else {
        const cs = m.checkSpot || m.hoop, u = unit(cs.x - best.x, cs.y - best.y), W = { x: best.x + u.x * 10, y: best.y + u.y * 10 };
        this.info.state = 'wait for the ball'; this.info.target = W;
        return { moves: [], arrows: [], ...arrive(p, W, { slack: 0.8 }), lookAt: { x: best.x, y: best.y } };
      }
    }
    if (gb.round && bd > 1.8) {
      const wp = this.via('round', p, best)?.wp || best;
      this.info.state = 'go round for the ball'; this.info.target = wp;
      return { moves: [], arrows: [], ...arrive(p, wp, { slack: 0.3, sprintOk: false }), lookAt: { x: best.x, y: best.y } };
    }
    // (slowing down behind something - a bench, a pole, the stands' rail: the way round, not into it)
    if (slow && bd > 3) { const v = this.via('round', p, best); if (v) { this.info.target = v.wp; return { moves: [], arrows: [], ...arrive(p, v.wp, { slack: 0.3, sprintOk: bd > 8 }), lookAt: { x: best.x, y: best.y } }; } }
    // a shot still up: go under the rim side of where it's heading; a ball on the floor: to it
    const lead = best.z > 4 ? 0.5 : 0.25;
    const T = { x: best.x + best.vx * lead, y: best.y + best.vy * lead };
    this.info.target = T;
    return { moves: [], arrows: [], ...arrive(p, T, { sprintOk: bd > 6, slack: 0.1 }) };
  }

  // ------------------------------------------------------------------ offense
  offense(p, m, state) {
    const h = m.hoop, dx = p.pos.x - h.x, dy = p.pos.y - h.y, D = Math.hypot(dx, dy);
    if (state === 'clear') {
      // take it out beyond the arc
      this.info.state = 'clear'; this.off = null;
      // out beyond the arc, but toward the middle of the floor (never out over a sideline)
      const ang = Math.max(-0.6, Math.min(0.6, Math.atan2(dy, dx * h.dir)));
      const T = { x: h.x + Math.cos(ang) * h.dir * 25.5, y: h.y + Math.sin(ang) * 25.5 };
      return { moves: [], arrows: [], ...arrive(p, T, {}) };
    }
    if (!this.rng) this.rng = mulberry32(((p.seed || 1) * 31 + 5) >>> 0);
    const opp = this.per.others()[0];
    this.lopsided = m.score ? Math.abs(m.score.human - m.score.ai) : 0;      // (the scoreboard: public)
    return attack(this, p, m, opp ? this.per.seen(opp) : null, THINK);
  }
}
