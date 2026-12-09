// Modes: practice (alone, the default) and one-on-one against an AI opponent on the half court of the
// nearest hoop. The match spawns the opponent as a full athlete (same rig, dribble brain, shot
// controller, dunks, wiring and effects as the player) driven by an AI controller, keeps pedestrians
// off the court while it is on, and owns the 1v1 rules and score (later stages).
import { Player } from '../rig.js';
import { Dribble } from '../dribble/brain.js';
import { ShotController } from '../shoot/controller.js';
import { COURT } from '../config.js';
import { wireAthlete } from './wire.js';
import { Possession, RULES_DEFAULT } from './possession.js';

// the opponent's look when nobody gives one (tests, the mannequin switch): the same neutral mannequin, a cooler
// shade so the two are told apart at a glance. Real opponents come in their own clothes (embody athleteLook).
export const AI_LOOK = { tint: '#3f6fd0', tintK: 0.3 };

// A full athlete for the court (the opponent, or a test athlete): the same rig, dribble brain, shot
// controller and dunks as the player, wired into the world, with its own random stream
export function makeAthlete(world, { name = 'Opponent', x, y, facing = 0, look = AI_LOOK, seed = 23, profile, hoops, env, surfaceAt, fx, ctrl = null }) {
  const a = new Player({ name, x, y, facing, look, seed, profile });
  a.db = new Dribble(a);
  a.sc = new ShotController(a, hoops);
  a.sc.env = env;
  a.isAI = true;
  wireAthlete(world, a, { surfaceAt });
  fx?.(a);
  world.add(a, ctrl);
  return a;
}

export class Match {
  constructor(world, opts) {
    this.world = world;
    this.human = opts.human;
    this.hoop = opts.hoop;
    this.hoops = opts.hoops;
    this.env = opts.env;
    this.hooks = opts.hooks || {};           // { fx(athlete) } effect hooks from main
    this.scene = opts.scene ?? null;         // null: the game (yours); a scene: a second game on the other half
    this.mode = '1v1';
    this.rules = { ...RULES_DEFAULT, ...(opts.rules || {}) };
    this.score = { human: 0, ai: 0 };
    this.opponent = null;
    this.poss = null;
    this.log = [];
  }
  // the half court around this hoop (with a little run-off), and the check spot at the top of the key
  get half() {
    const h = this.hoop, mid = COURT.x + COURT.w / 2;
    return h.dir > 0 ? { x0: COURT.x, x1: mid, y0: COURT.y, y1: COURT.y + COURT.h } : { x0: mid, x1: COURT.x + COURT.w, y0: COURT.y, y1: COURT.y + COURT.h };
  }
  get checkSpot() { return { x: this.hoop.x + this.hoop.dir * 25, y: this.hoop.y }; }
  inside(x, y, m = 0) { const H = this.half; return x > H.x0 - m && x < H.x1 + m && y > H.y0 - m && y < H.y1 + m; }
  inPlay(b) { return this.inside(b.x, b.y, 4); }
  // the two people in this game (in world order), and what belongs to it: an athlete or a ball that
  // carries a `scene` (shooting around at the other hoop, waiting for next) is somebody else's business
  get players() { const h = this.human, o = this.opponent; return this.world.athletes.filter((a) => a === h || a === o); }
  isIn(p) { return !!p && (p === this.human || p === this.opponent); }
  other(p) { return p === this.human ? this.opponent : p === this.opponent ? this.human : null; }
  ownsBall(b) { return !!b && (b.scene ?? null) === this.scene; }
  // does a world event concern this game? (any athlete in it named; or no athlete named and no other scene's ball)
  involves(e) {
    let named = false;
    for (const x of [e.by, e.p, e.a, e.b, e.victim, e.holder, e.on, e.off, e.shooter, e.who]) if (x && x.feet && x.pos) { named = true; if (this.isIn(x)) return true; }
    if (named) return false;
    const ball = e.ball || e.from || (e.b && !e.b.feet ? e.b : null);
    return (ball?.scene ?? null) === this.scene;
  }
  // move the whole game into a scene of its own (or back): its two people, their ball, its loose balls
  setScene(scene) {
    const old = this.scene; this.scene = scene ?? null;
    for (const a of this.players) { a.scene = this.scene; if (a.ball) a.ball.scene = this.scene; }
    for (const b of this.world.balls) if ((b.scene ?? null) === old && !b.test && this.inside(b.x, b.y, 6) && (!b.by || this.isIn(b.by))) b.scene = this.scene;
  }

  // athlete: somebody already on the court (a person who walked up) plays instead of a new one walking on
  start({ profile, brain, seed = 23, name, athlete = null, look } = {}) {
    const w = this.world, h = this.hoop, p = this.human;
    // the opponent walks on from the sideline nearest the player (nobody is moved, no ball is conjured)
    // (from a dozen feet off to the side of the top of the key, on the player's side of the floor)
    const cs = this.checkSpot, sx = cs.x, sy = cs.y + (p.pos.y < h.y ? -12 : 12);
    this.bio = profile?.bio || athlete?.person?.profile?.bio || null;              // (a generated stranger: who they are)
    let opp;
    if (athlete) {
      opp = athlete; this.prevScene = athlete.scene ?? null; athlete.scene = this.scene; if (athlete.ball) athlete.ball.scene = this.scene;
      if (profile) athlete.setProfile(profile);
      w.add(athlete, brain); this.ownsOpp = false;
    } else {
      opp = makeAthlete(w, { name: name || (profile?.bio ? profile.name : 'Opponent'), x: sx, y: sy, facing: Math.atan2(h.y - sy, h.x - sx), look, seed, profile, hoops: this.hoops, env: this.env, surfaceAt: this.human.surfaceAt, fx: this.hooks.fx, ctrl: brain });
      this.ownsOpp = true;
    }
    this.opponent = opp;
    // first ball is the player's: holding it - take it to the top and check it up; otherwise it's
    // wherever it is, and somebody goes and gets it
    this.poss = new Possession(this, p, this.rules);
    this.poss.state = p.ball ? 'check' : 'dead'; this.poss.why = 'first ball';
    if (this.scene) { p.scene = this.scene; if (p.ball) p.ball.scene = this.scene; opp.scene = this.scene; }
    if (!this.scene || !w.match) w.match = this;
    // (one game per scene: a new one replaces whatever was left there)
    w.matches = w.matches.filter((m) => m === this || (m.scene ?? null) !== this.scene);
    if (!w.matches.includes(this)) w.matches.push(this);
    return this;
  }
  stop() {
    if (this.opponent) {
      // the ball stays in play if the opponent had it
      if (this.opponent.ball) this.opponent.onLoseBall?.(this.opponent, this.opponent.ball, 'match over');
      // (somebody who walked up goes back to what they were doing - main decides; one the match spawned leaves)
      if (!this.ownsOpp && this.hooks.release) this.hooks.release(this.opponent, { winner: this.winner(), score: { ...this.score }, scene: this.prevScene });
      else this.world.remove(this.opponent);
    }
    this.opponent = null;
    const w = this.world, i = w.matches.indexOf(this); if (i >= 0) w.matches.splice(i, 1);
    if (w.match === this) w.match = w.matches[0] || null;
  }
  // once per frame, after the catches (reads the frame's world events)
  update(dt) { this.poss?.update(dt, this.world.events); }
  roleOf(p) { return this.poss && this.isIn(p) ? this.poss.role(p) : 'practice'; }
  // a game between two people who aren't you (you can watch, call next, play the winner)
  get visitorsOnly() { return !this.human?.isPlayer; }
  get phase() { return this.poss?.state || '-'; }
  canCatch(p) { return !this.poss || this.poss.canCatch(p); }
  addScore(by, pts, rec) {
    this.score[by === this.human ? 'human' : 'ai'] += pts;
    this.log.push({ by: by === this.human ? 'you' : 'ai', pts, what: rec.tech || rec.cat, t: this.poss.time });
  }
  winner() {
    const { human: a, ai: b } = this.score, R = this.rules;
    if (a >= R.to && a - b >= R.winBy) return 'human';
    if (b >= R.to && b - a >= R.winBy) return 'ai';
    return null;
  }
}
