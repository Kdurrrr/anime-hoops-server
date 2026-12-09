// The game world: every athlete, the hoops and the free balls, stepped together in one fixed order.
// The game (main.js) and the headless tests run the same step, so what a test measures is what plays.
//
// One 1/120 s substep:
//   1. each athlete's controller gives its input (human keys / AI / script) - the SAME input object
//      for everyone, so the AI has no abilities the player lacks
//   2. every athlete updates (rig: moves, locomotion, balance, ball control, arms)
//   3. interactions between athletes (body contact, hands on the ball) - later stages plug in here
//   4. hoops (rim springs, net) and free balls (physics, rim, glass, net, floor), shot judging
// Ball pickup and possession run once per frame (catch.js), after the substeps.
//
// The world owns no drawing or sound: anything audible is reported through `fx` callbacks that main.js
// fills in (a headless test leaves them empty).
import { stepBall } from '../hoop.js';
import { RIM_Z } from '../config.js';
import { classifyShot, trackClosest } from '../shoot/outcome.js';
import { paceInput, restBehave } from '../athlete/pacing.js';
import { defenseEvent, defenseStep } from '../defense/dstats.js';
import { scoringEvent, scoringStep } from '../shoot/sstats.js';
import { handleEvent, handleStep } from '../handle/hstats.js';
import { teamEvent, teamStep } from '../team/game.js';

const NO_INPUT = { dir: { x: 0, y: 0 }, moves: [], arrows: [] };

export class World {
  constructor({ hoops, balls }) {
    this.hoops = hoops;
    this.balls = balls;              // free balls (shared array: the renderer and the tests read it too)
    this.athletes = [];
    this.time = 0;
    this.fx = {};                    // { ball: {ground, rim, board, wall, net, score}, judged(rec, outcome, b) }
    this.stages = [];                // interaction passes added by later systems: fn(world, h)
    this.frameInputs = new Map();
    this.events = [];                // what happened this frame (free / catch / contact / ...), drained by main
    // (every event also goes to the defensive statistics as it happens: defense/dstats.js - the frame's
    // list is drained before anything could read it later)
    const evPush = Array.prototype.push;
    this.events.push = (...e) => { for (const x of e) { defenseEvent(this, x); scoringEvent(this, x); handleEvent(this, x); if (this.matches.length) teamEvent(this, x); } return evPush.apply(this.events, e); };
    this.clock = null;               // (the frame clock main passes the hoops, if any)
    this.match = null;               // the game (yours - or two people's you're watching)
    this.matches = [];               // every game on now: a second one runs on the other half in its own scene
  }

  // the game somebody is in (with one game on: the game, as always)
  // (the game this athlete is in - a team game too, even when it's the only one on: team/game.js)
  matchOf(p) { if (this.matches.length < 2 && !this.teamGame) return this.match; return this.matches.find((m) => m.isIn(p)) || this.match; }
  add(p, ctrl = null) {
    if (!this.athletes.includes(p)) this.athletes.push(p);
    p.world = this; p.ctrl = ctrl;
    return p;
  }
  // (in place: other systems hold on to this very list - dribble space, dunk traffic, pedestrians - and
  // a new array left them seeing a 'phantom' opponent who had already left)
  remove(p) { const i = this.athletes.indexOf(p); if (i >= 0) this.athletes.splice(i, 1); if (p.world === this) p.world = null; }
  others(p) { return this.athletes.filter((a) => a !== p); }

  // poll every controller once per frame (moves only reach the first substep, as with the keyboard)
  // An AI's input then goes through its effort choice (athlete/pacing.js: how hard this person is willing
  // to go right now) - never a human's, never a scripted test's. Anyone standing idle between plays may
  // show what the last one cost them (resting body language).
  pollInputs(dt) {
    for (const p of this.athletes) {
      let inp = p.ctrl ? p.ctrl.read(p, this, dt) : NO_INPUT;
      if (p.ctrl && p.ctrl.constructor?.name === 'AIBrain') inp = paceInput(p, inp, this);
      if (dt > 0) restBehave(p, inp, this, dt);
      this.frameInputs.set(p, inp);
    }
  }
  inputFor(p, first) {
    const inp = this.frameInputs.get(p) || NO_INPUT;
    return first ? inp : { ...inp, moves: [] };
  }

  step(h, first, i = 0) {
    for (const p of this.athletes) p.update(h, this.inputFor(p, first));
    for (const fn of this.stages) fn(this, h);
    defenseStep(this, h); scoringStep(this); handleStep(this, h); if (this.matches.length) teamStep(this, h);
    for (const hp of this.hoops) hp.update(h, this.clock ?? this.time);
    for (const b of this.balls) {
      if (b.heldBy) continue;
      b.age = (b.age ?? 0) + h;
      stepBall(b, h, this.hoops, this.ballCallbacks());
      if (b.shot && !b.shot.judged) {
        trackClosest(b);
        if (b.trail && b.t < 5 && (i & 1)) b.trail.push({ x: b.x, y: b.y, z: b.z });
        // well away from the rim and below it, or wandering for too long: that shot is over
        const hh = b.shot.hoop, far = Math.hypot(b.x - hh.x, b.y - hh.y) > 9 && b.z < RIM_Z - 1;
        if ((far && b.vz < 0) || b.t > 6) this.judge(b, false);
      }
    }
    this.time += h;
  }

  // the ball callbacks: the world judges shots, main.js adds the sound and the dust
  ballCallbacks() {
    if (this._cb) return this._cb;
    const fx = () => this.fx.ball || {};
    this._cb = {
      ground: (b, v, s) => { fx().ground?.(b, v, s); if (b.shot && !b.shot.judged) this.judge(b, false); },
      rim: (b, v, h) => fx().rim?.(b, v, h),
      board: (b, h, v) => { b.boarded = true; fx().board?.(b, h, v); },
      wall: (b, v) => fx().wall?.(b, v),
      net: (b, h) => fx().net?.(b, h),
      score: (b, h) => { if (b.shot) this.judge(b, true); fx().score?.(b, h); },
    };
    return this._cb;
  }

  // a shot is over: classify it and credit whoever took it (rec.by)
  judge(b, made) {
    const rec = b.shot;
    if (!rec || rec.judged) return;
    rec.judged = true; rec.scored = made;
    const o = classifyShot(b, made);
    rec.trail = b.trail;
    rec.by?.sc?.judged(rec, o);
    this.events.push({ k: 'judged', rec, o, b, made, by: rec.by, t: this.time });
    this.fx.judged?.(rec, o, b);
  }
}
