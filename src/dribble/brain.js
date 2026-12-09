// The dribble brain. It only ever decides at one moment: when a hand gets the ball (a catch, a
// pick-up). At that instant it asks "what is the next push?":
//   1. hard blocks (down, airborne, holding, sand...) -> nothing
//   2. an arrow press waiting in the buffer (Layer B, intentional) -> that move, if the body and
//      the space allow it now (else a sibling, else it waits one more contact, else it expires)
//   3. what WASD + Shift have been doing (Layer A, automatic): a cut toward the off hand moves
//      the ball across, a reversal pulls it back, braking at speed is a hesitation...
//   4. otherwise a plain dribble (stride-synced, steered)
// J (the fake key, controls-02) is an explicit request like an arrow, read at the same contact: alone or
// with WASD forward a hesitation, with WASD sideways a shoulder fake (a body-only layer, fakeOv: the ball
// keeps its path), with WASD away a step-back dribble (retreat), twice quickly a rocker.
// Selection is deterministic; variety comes from intensity, speed, stats and a little noise.
import { TUNE } from './tuning.js';
import { Gestures } from './gestures.js';
import { Intent } from './intent.js';
import { TEMPLATES, transferOrder, stagger } from './templates.js';
import { probe, pressureOn } from './space.js';
import { REST } from '../ballctl.js';
import { clamp, fwd, rgt, wrap, smooth } from '../mathx.js';

const DEG = Math.PI / 180;

export class Dribble {
  constructor(p) {
    this.p = p;
    this.gest = new Gestures();
    this.intent = new Intent();
    this.hist = [];          // recent moves {name, src, t}
    this.log = [];           // decision log (debug / tests)
    this.info = { move: '-', src: '', why: '', cands: '', q: 1 };
    this.live = 0;           // 0..1: actively working the ball (quick low pound dribble, early grabs)
    this.wantHand = null;    // the hand the way you're moving says the ball belongs in (eager auto layer)
    this.wantT = -9;
    this.seenEv = 0;         // intent events already read
    this.grades = [];        // graded outcomes of recent moves (1 clean .. 8 lost), with causes
    this.lastGrade = null;
    this.recovery = null;    // a physical consequence in progress (recovery step, reaching...)
    this.seed = 12345;
    this.cues = [];
    this.cueT = 0;
  }

  reset() { this.hist = []; this.last = null; this.gest = new Gestures(); this.intent = new Intent(); this.antic = null; this.live = 0; this.wantHand = null; this.seenEv = 0; this.grades = []; this.lastGrade = null; this.recovery = null; this.fakeOv = null; this.jClaim = null; this.p.lastFake = null; this.p.pickedUp = false; this.p.jabAt = null; this.p.goT = null; }

  // is a move waiting for the ball to come back to a hand? (then the hand goes down to grab it early)
  wants() {
    // (a shot waiting for the ball counts too: the hands go down to gather it off the bounce)
    return this.gest.pending() || !!this.p.sc?.wantsBall() || (this.wantHand != null && this.wantHand !== this.p.dr.hand && this.p.time - this.wantT < TUNE.wantLife);
  }

  // (mulberry32: well mixed even for small seeds)
  rng() { let t = (this.seed = (this.seed + 0x6d2b79f5) | 0); t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }
  gauss() { return (this.rng() + this.rng() + this.rng() - 1.5) / 1.5; }

  // every sim step, before the body updates
  pre(dt, input) {
    const p = this.p;
    this.gest.input(input.arrows, p.time);
    // (realism-04) a new possession starts clean: presses made before it (during the last one, a shot, a loss) never
    // fire on the new ball
    const has = !!p.ball;
    if (has && !this.hadBall) { this.gest.buffer = this.gest.buffer.filter((e) => e.t >= p.time - 0.05); this.gest.fakes = this.gest.fakes.filter((e) => e.t >= p.time - 0.05); this.wantHand = null; }
    this.hadBall = has;
    this.intent.sample(p, input);
    this.sampleCues(dt);
    this.readMovement(p);
    // live handling: on while a move runs, an arrow waits, or the way you move wants the other hand
    if (this.wants() || p.move?.dribble) this.live = 1;
    else this.live = Math.max(0, this.live - dt / TUNE.liveDecay);
    // a new arrow during the first half of an arrow move's ride changes it (cross <-> in-and-out,
    // a back-arrow retreat that becomes a spin when the side arrow rolls in)
    const dr = p.dr, m = p.move;
    // a shot is waiting for the ball: arrows pressed now steer the shot, not the dribble
    if (p.sc?.wantsBall()) return;
    const win = m?.dribble ? Math.max(m.plan.rideExpect * 0.6, m.plan.ride?.holdMax && this.held(m.plan) ? m.plan.ride.holdMax * 0.9 : 0) : 0;
    if (m?.dribble && m.plan.src === 'B' && m.plan.stage === 'ride' && dr.phase === 'hand' && dr.t < win) {
      const e = this.gest.peek();
      // only a correction (pressed right after the move's own press) or the spin roll changes the move;
      // anything later is the next link of a combo and waits for the catch
      if (e && e !== m.plan.entry) {
        const quick = m.plan.entry && e.t - m.plan.entry.t < 0.08;
        const c = quick || e.anchor || e.prev ? this.context('B') : null, r = c ? this.resolveArrow(e, c) : null;
        if (r && (quick || r.sector === 'roll')) {
          const name = r.names.find((n) => !TEMPLATES[n].gate({ ...c, src: 'B' }));
          if (name && name !== m.plan.name) { e.used = true; if (r.consumePrev) r.consumePrev.used = true; this.convert(m.plan, name, e); }
        }
      }
    }
    // pressed right after a push, while the fingers are still on it: re-plan that push
    if (p.ball && !p.move && dr.phase === 'flight' && !dr.bounced && dr.t < TUNE.lateRedirect && this.gest.pending()) {
      const d = this.decide('redirect', true);
      if (d) { this.begin(d); const m = p.move; if (m?.dribble && m.plan.ride && !m.plan.rotate) { m.plan.stage = 'ride'; p.ball.vx = p.ball.vy = 0; p.ball.vz = 0; dr.phase = 'hand'; dr.t = m.plan.ride.min; } }
    }
  }

  // ------------------------------------------------------------ the decision point
  onContact(kind) {
    const p = this.p;
    if (p.move?.dribble) this.finish();
    // a shot was asked for: this catch IS the gather (keeps the hand, the feet, the momentum)
    // (a J still waiting was dribble business: the shot came after it)
    if (p.sc?.wantsBall()) { if (this.gest.fakes.length) this.gest.fakes = []; this.fakeOv = null; p.sc.begin(kind); return; }
    if (p.queued) { const q = p.queued; p.queued = null; if (q === 'shot' || q === 'toss') { p.beginMove(q); return; } }
    const d = this.decide(kind);
    if (d) this.begin(d);
  }

  context(src) {
    const p = this.p, s = p.dr.hand, sp = Math.hypot(p.vel.x, p.vel.y), input = p.input || {};
    const face = input.faceAt ?? p.bodyFacing;
    const D = this.intent.D, Dlen = Math.hypot(D.x, D.y);
    const F = fwd(face);
    const I = clamp(0.42 + (input.sprint ? 0.33 : 0) + 0.22 * Math.min(1, sp / (1.092 * p.d.runSpeed)) - (input.walk ? 0.25 : 0), 0.2, 1);
    const lastCut = this.intent.events.slice().reverse().find((e) => e.kind === 'cut' && p.time - e.t < 0.6);
    return {
      p, s, sp, face, D, Dlen, I, src,
      walk: !!input.walk, sprint: !!input.sprint,
      braking: p.brakeAmt > 0.3 || (Dlen === 0 && sp > 4),
      stumble: p.bal.stumble,
      space: probe(p, face, s),
      wasdFwd: Dlen > 0 && D.x * F.x + D.y * F.y > 0.5,
      cutO: !!(lastCut && lastCut.lat === -s && lastCut.abs > TUNE.veer),
      chain: this.chainLoad(),
      tier: p.d.tier,
    };
  }

  blocked() {
    const p = this.p, input = p.input || {};
    if (!p.ball) return 'no ball';
    if (p.down) return 'down';
    if (!p.grounded || p.jumpState) return 'airborne';
    if (input.hold) return 'holding';
    if ((REST[p.surface] ?? 0.75) < 0.5) return 'no dribble surface';
    if (p.bal.stumble >= 0.7) return 'off balance';
    return null;
  }

  decide(kind, redirectOnly = false) {
    const p = this.p, why = this.blocked();
    if (why) { this.note(null, '', why); return null; }
    const c = this.context('');
    // ---- J (the fake key): oldest first with the arrows, and ahead of the automatic layer
    const e = this.gest.peek(), j = this.gest.peekFake();
    if (j && (!e || j.t <= e.t)) return this.decideFake(j, c);
    // ---- Layer B: the oldest arrow press still waiting
    if (e) {
      const r = this.resolveArrow(e, c);
      const tried = [];
      for (const name of r.names) {
        const g = TEMPLATES[name].gate({ ...c, src: 'B' });
        tried.push(`${name}${g ? ':' + g : ''}`);
        if (!g) {
          e.used = true; if (r.consumePrev) r.consumePrev.used = true;
          return { name, src: 'B', entry: e, sector: r.sector, cands: tried.join(' ') };
        }
      }
      e.seen++;
      this.note(null, 'B', `waiting (${tried.join(' ')})`);
      return null;                       // an intentional press is pending: don't let Layer A fire over it
    }
    if (redirectOnly) return null;
    // ---- Layer A
    const a = this.auto(c);
    if (a) {
      for (const name of a.names) {
        const g = TEMPLATES[name].gate({ ...c, src: 'A' });
        if (!g) return { name, src: 'A', cands: a.names.join('>'), why: a.why, compact: a.compact, heading0: a.heading0 };
      }
      this.note(null, 'A', `${a.why}: no room`);
    }
    return null;
  }

  // arrows: "the ball goes where you point", read against the body and the ball hand right now
  resolveArrow(e, c) {
    const { face, s } = c;
    const ang = (v) => {
      const fwdc = v.x * Math.cos(face) + v.y * Math.sin(face);
      const lat = (v.x * -Math.sin(face) + v.y * Math.cos(face)) * -s;     // + = toward the off hand
      return { phi: Math.acos(clamp(fwdc, -1, 1)), towardO: lat > 1e-3 };
    };
    const { phi, towardO } = ang(e.dir);
    const sector = phi < 22.5 * DEG ? 'f' : phi < 67.5 * DEG ? 'fd' : phi < 112.5 * DEG ? 'l' : phi < 157.5 * DEG ? 'bd' : 'b';
    // spin: something behind you held (or tapped just before), then the off-hand side
    const anc = e.anchor || e.prev;
    if (anc && towardO && phi >= 22.5 * DEG && phi <= 157.5 * DEG && ang(anc).phi >= 112 * DEG) {
      return { names: ['spin', 'retreat'], sector: 'roll', consumePrev: e.prevEntry };
    }
    const hesiOn = this.p.move?.plan?.name === 'hesitation' || (this.last?.name === 'hesitation' && this.p.time - this.last.tEnd < 0.8);
    switch (sector) {
      case 'f': return { names: c.sp >= this.p.d.tier.jog && !hesiOn ? ['hesitation', 'go'] : ['go', 'hesitation'], sector };
      case 'fd': return { names: towardO ? ['crossover', 'betweenLegs', 'behindBack'] : ['inout'], sector };
      case 'l': return { names: towardO ? transferOrder(c) : ['inout'], sector };
      case 'bd': return { names: towardO ? ['behindBack', 'crossover', 'betweenLegs'] : ['retreat'], sector };
      default: return { names: ['retreat'], sector };
    }
  }

  // ------------------------------------------------------------ J: the fake key (controls-02)
  // A press waits for the next hand contact like an arrow. It keeps the WASD direction held at the press,
  // read against the body as it was then (faceAt when facing up, else the hips: as resolveArrow reads).
  fake(input = {}) {
    const p = this.p;
    if (!p.ball) return;
    const e = this.gest.fake(input.dir, input.faceAt ?? p.bodyFacing, p.time);
    // a second J right after one that already started: its hesitation, still in the hand, becomes the rocker;
    // anything else (a shoulder fake, a pull-back, a push already gone) - a rocker at the next contact
    if (e.rocker && e.used) {
      const m = p.move;
      if (m?.dribble && m.plan.entry === e && m.name === 'hesitation' && m.plan.stage === 'ride' && !m.plan.rocker) this.rockerize(m.plan);
      else this.gest.fakes.push({ kind: 'fake', keys: ['KeyJ'], wdir: null, face: e.face, t: p.time, rocker: true, seen: 0, used: false });
    }
    // the WASD change pressed with it belongs to the fake (no automatic hand change or pull-back off it)
    this.jClaim = { from: e.t - 0.12, until: p.time + 0.3 };
    for (const ev of this.intent.events) if (ev.kind === 'cut' && ev.t >= this.jClaim.from) { ev.used = true; ev.seenBy = true; }
    if (this.wantHand != null && this.wantT >= this.jClaim.from) this.wantHand = null;
  }

  // what a J asks for: none / forward -> hesitation, sideways -> shoulder fake, away -> step-back dribble,
  // twice quickly -> rocker
  fakeKind(j) {
    if (j.rocker) return 'rocker';
    const v = j.wdir;
    if (!v) return 'hesitation';
    const F = fwd(j.face), along = v.x * F.x + v.y * F.y, lat = v.x * -F.y + v.y * F.x;
    if (along < -0.5) return 'retreat';                  // (straight away, or away and to a side)
    if (Math.abs(lat) > 0.38) return 'shoulder';         // (more than ~22 deg off straight ahead)
    return 'hesitation';
  }

  decideFake(j, c) {
    const p = this.p, kind = this.fakeKind(j);
    const v = j.wdir, side = v && kind === 'shoulder' ? Math.sign(v.x * -Math.sin(j.face) + v.y * Math.cos(j.face)) || 1 : 0;
    // the shoulder fake is body-only: the sell goes on top of whatever the dribble does, this push stays a plain one
    if (kind === 'shoulder') {
      j.used = true;
      this.startFake('shoulder', side);
      p.lastFake = { name: kind, t: p.time, side };
      this.note(null, 'J', `shoulder fake ${side > 0 ? 'right' : 'left'} (sell ${this.fakeOv.sell.toFixed(2)})`);
      return null;
    }
    // ball moves: the existing templates (an explicit J skips the speed choice arrows make: it is always the
    // hesitation). The rocker is a hesitation with the drive sold first (rockerize).
    const name = kind === 'retreat' ? 'retreat' : 'hesitation';
    const g = TEMPLATES[name].gate({ ...c, src: 'B' });
    if (!g) { j.used = true; return { name, src: 'B', entry: j, sector: 'J', fake: kind, why: `J: ${kind}`, cands: name }; }
    j.seen++;
    this.note(null, 'J', `waiting (${name}:${g})`);
    return null;                         // (an intentional press is pending: Layer A doesn't fire over it)
  }

  // The body-only sell (fakeOv): rise, hold, let go. How big: this athlete's sell for the hesitation (body
  // control, the fake rating, aggression, flair - athlete/capabilities.js), fresh legs (fatigue lowers
  // moveSpeed) and balance. How quick: the move's own tempo (fatigue slows it).
  startFake(kind, side) {
    const p = this.p, d = p.d, X = d.moves.hesitation || { sell: 1, tempo: 1 }, k = X.tempo ?? 1;
    const sell = clamp((X.sell ?? 1) * (d.moveSpeed ?? 1) * (1 - 0.8 * p.bal.stumble), 0.35, 1.5);
    this.fakeOv = { kind, side, t0: p.time, rise: 0.07 * k, hold: 0.3 * k, fall: 0.12 * k, sell };
  }

  // the rocker: a hesitation whose hand keeps the ball in the pocket a beat longer while the body sells the
  // drive (lean in, low, eyes down the lane); as the sell lets go, the hesitation rocks it back up
  rockerize(plan) {
    const p = this.p, add = 0.22 * (p.d.moves.hesitation?.tempo ?? 1);
    plan.rocker = true; plan.fake = 'rocker'; if (p.move?.plan === plan) p.move.fake = 'rocker';
    const t0 = p.move?.plan === plan && p.dr.phase === 'hand' ? p.dr.t : 0;      // (already in the hand: from now)
    // (never near a carry: handle/footwork.js calls one past 0.9 s of hand on the ball)
    const max = Math.min(plan.ride.max + add + t0, 0.75), min = Math.min(plan.ride.min + add + t0, max - 0.05);
    plan.ride = { ...plan.ride, min, max };
    plan.rideExpect = (plan.ride.min + plan.ride.max) / 2; plan.ru0 = t0;
    this.startFake('drive', 0);
    p.lastFake = { name: 'rocker', t: p.time, side: 0 };
    this.note(null, 'J', `rocker: selling the drive (sell ${this.fakeOv.sell.toFixed(2)})`);
  }

  // merged into whatever body the dribble shows (a running move or the plain dribble): lean, shoulders and
  // eyes toward the side (shoulder fake) or down the lane (the rocker's drive). Hands and ball untouched.
  fakeLayer(ov) {
    const f = this.fakeOv, p = this.p;
    if (!f) return ov;
    const u = p.time - f.t0, T2 = f.rise + f.hold;
    if (u >= T2 + f.fall || !p.ball || p.down || !p.grounded || p.jumpState || p.move?.shot) { this.fakeOv = null; return ov; }
    const e = (u < f.rise ? smooth(u / f.rise) : u < T2 ? 1 : 1 - smooth((u - T2) / f.fall)) * f.sell;
    const out = ov ? { ...ov } : {}, L = out.lean || { f: 0, r: 0 };
    if (f.kind === 'shoulder') {
      const s = f.side;
      if (!out.leanAbs) out.lean = { f: L.f, r: L.r + s * 0.36 * e };
      out.torsoTwist = (out.torsoTwist ?? 0) + s * 0.6 * e;
      out.headAbs = (out.headAbs ?? p.bodyFacing) + s * 0.95 * e;
    } else {
      if (!out.leanAbs) out.lean = { f: L.f + 0.4 * e, r: L.r };
      out.crouch = Math.max(out.crouch ?? 0, 0.3 + 0.25 * e);
    }
    return out;
  }

  // a J waiting for the ball (no arrow waiting): the body starts to show it at once
  fakeAntic() {
    const j = this.gest.peekFake(), p = this.p;
    if (!j || !p.ball || p.down) return null;
    const kind = this.fakeKind(j);
    if (kind === 'shoulder') { const v = j.wdir, s = Math.sign(v.x * -Math.sin(j.face) + v.y * Math.cos(j.face)) || 1; return { lean: { f: 0, r: s * 0.1 } }; }
    if (kind === 'rocker') return { lean: { f: 0.1, r: 0 } };
    return { lean: { f: -0.08, r: 0 } };
  }

  // Movement -> the hand the ball belongs in. Every settled WASD change is read against the way the
  // athlete is travelling (running) or facing (facing up / barely moving): a real change toward a side
  // makes that side's hand the lead hand. Small drifts never do.
  readMovement(p) {
    const ev = this.intent.events;
    for (const e of ev) {
      if (e.kind !== 'cut' || e.seenBy) continue;
      e.seenBy = true;
      // (the WASD change that came with a J is that fake's direction, not a cut for the automatic layer)
      if (this.jClaim && e.t >= this.jClaim.from && e.t <= this.jClaim.until) { e.used = true; continue; }
      if (e.shuffle) { this.setWant(e.side, e.t); continue; }
      if (e.abs >= TUNE.reversal) continue;                       // straight back: auto() decides (retreat / cross)
      const need = (e.walk ? TUNE.walkCut : TUNE.eager) + (e.lat !== p.d.hand ? p.d.weakEager : 0);
      if (e.abs >= need) this.setWant(e.lat, e.t);
    }
  }

  setWant(side, t) { this.wantHand = side; this.wantT = t; }

  // WASD + Shift: what does the way the athlete is moving call for?
  auto(c) {
    const p = this.p, t = p.time, s = c.s, it = this.intent, last = this.last;
    // keep pulling back while still reversing out of a sprint
    if (last && last.name === 'retreat' && last.src === 'A' && t - last.tEnd < 0.3 && (last.n || 1) < TUNE.retreatHoldMax) {
      const F = fwd(last.heading0), still = p.vel.x * F.x + p.vel.y * F.y > 2.5, back = c.D.x * F.x + c.D.y * F.y < -0.5;
      if (still && back) return { names: ['retreat'], why: 'still reversing', heading0: last.heading0 };
    }
    // exploding out of a hesitation
    if (last && last.name === 'hesitation' && t - last.tEnd < 0.6 && c.Dlen && (c.D.x * Math.cos(c.face) + c.D.y * Math.sin(c.face)) > 0.3) {
      const go = it.take('go', t, 0.8);
      if (go || c.sprint) { if (go) go.used = true; return { names: ['go'], why: 'release' }; }
    }
    // straight back out of a run: plant and cross it (Shift down) or pull it back while braking
    const rev = it.events.slice().reverse().find((e) => e.kind === 'cut' && !e.used && !e.shuffle && e.abs >= TUNE.reversal && t - e.t <= TUNE.cutLife);
    if (rev) {
      rev.used = true;
      if ((rev.sprint || c.sprint) && rev.sp >= c.tier.run) return { names: ['crossover', 'behindBack'], why: 'sprint reversal' };
      if (rev.sp >= c.tier.jog * 0.9) return { names: ['retreat'], why: 'reversal', heading0: rev.H };
    }
    // the ball isn't in the hand the movement wants: move it across (zig-zags become crossover combos)
    if (this.wantHand != null && t - this.wantT < TUNE.wantLife) {
      if (this.wantHand === s) this.wantHand = null;
      else {
        const compact = c.walk || c.sp < c.tier.jog;
        return { names: compact ? ['crossover', 'betweenLegs'] : transferOrder(c), why: 'lead hand', compact };
      }
    }
    const dec = it.take('decel', t, 0.35);
    if (dec && c.sp >= 0.655 * p.d.runSpeed && c.Dlen) { dec.used = true; return { names: ['hesitation'], why: 'brake at speed' }; }
    return null;
  }

  // ------------------------------------------------------------ run a move
  begin(d) {
    const p = this.p, c = this.context(d.src);
    if (d.compact) c.compact = true;
    if (d.heading0 != null) c.heading0 = d.heading0;
    const tpl = TEMPLATES[d.name];
    const plan = tpl.make(p, c);
    Object.assign(plan, { name: d.name, src: d.src, s: c.s, I: c.I, t0: p.time, stage: 'ride', entry: d.entry || null, ctx: c });
    plan.rideExpect = plan.ride ? (plan.ride.min + plan.ride.max) / 2 : 0.1;
    // execution quality: handle, speed vs control, balance, weak hand, wet, how hard you're chaining
    // execution: this athlete's factors for this move (tempo, precision, width, sell, exit, demand,
    // recover) x the context (speed vs their control speed, balance, weak hand, wet, how much they're chaining)
    const dd = p.d, X = dd.moves[d.name] || dd.moves.crossover, weak = c.s !== dd.hand;
    const comboPen = Math.min(0.25, this.comboLoad() * 0.027 * dd.comboK);
    // (a weak handler with a defender right on him: the move gets sloppy - nothing below that line moves
    // for anyone at 45+ handle)
    const shaky = Math.max(0, 0.455 - dd.handle) / 0.455, press = shaky > 0 ? pressureOn(p) : 0, pressK = 1 - 0.75 * shaky * press;
    const q = clamp((0.62 + 0.38 * dd.handle) * pressK * (1 - Math.max(0, c.sp - dd.moveControlSpeed) / (1.82 * dd.runSpeed)) * (1 - p.bal.stumble * 0.8)
      * (weak ? 0.86 + 0.14 * dd.weakHand : 1) * (1 - (p.wet || 0) * 0.12) * (1 - comboPen), pressK < 1 ? 0.12 : 0.25, 1);
    const prec = X.precision * (weak ? dd.weakK : 1);
    plan.q = q; plan.press = press; plan.X = X; plan.exit = X.exit; plan.recover = X.recover; plan.comboPen = comboPen;
    plan.err = { x: this.gauss() * (1 - q) * 0.35 * prec, y: this.gauss() * (1 - q) * 0.35 * prec };
    // (rushed by a defender in his jersey, a weak handler's ball goes further astray - sometimes off a knee)
    if (press > 0) { const k = 1 + 2.2 * shaky * press; plan.err.x *= k; plan.err.y *= k; }
    plan.tempoErr = 1 + this.gauss() * (1 - q) * 0.08 * prec;
    // a hand still recovering from the last rough catch takes a beat longer
    if (this.recovery?.delay && p.time < this.recovery.until && plan.ride) { plan.ride = { ...plan.ride, min: plan.ride.min + this.recovery.delay, max: plan.ride.max + this.recovery.delay }; plan.rideExpect = (plan.ride.min + plan.ride.max) / 2; }
    // a spin from a sprint has to stop all that momentum on one foot
    if (d.name === 'spin' && c.sp > 0.874 * dd.runSpeed) p.addInstability((c.sp - 0.874 * dd.runSpeed) * 0.035 * X.demand / dd.stability, p.vel);
    p.move = { name: d.name, dribble: true, plan, t: 0, dt: 0, dur: Infinity };
    p.dr.low = 0;
    // a J made it (p.move.fake: what the move-label shows). A J hesitation opens the go window the way letting
    // go of Shift does: W from nothing, or Shift, soon after explodes out of it (auto() rule 2, intent.js 'go').
    if (d.fake) {
      p.move.fake = plan.fake = d.fake;
      p.lastFake = { name: d.fake, t: p.time, side: 0 };
      if (d.fake === 'rocker') this.rockerize(plan);
      if (d.name === 'hesitation') this.intent.lastDecel = p.time;
    }
    this.hist.push({ name: d.name, src: d.src, t: p.time, weak: plan.ctx && TEMPLATES[d.name].switches ? -c.s !== dd.hand : weak });
    while (this.hist.length > 8) this.hist.shift();
    this.note(d.name, d.src, d.why || d.sector || '', d.cands, q);
    p.onDribbleMove?.(d.name, d.src, this.chainLoad());
  }

  finish() {
    const p = this.p, m = p.move;
    if (!m?.dribble) return;
    this.last = { name: m.name, src: m.plan.src, tEnd: p.time, heading0: m.plan.heading0 ?? m.plan.ctx?.heading0 ?? p.bodyFacing, n: (this.last?.name === m.name ? (this.last.n || 1) + 1 : 1) };
    p.move = null; p.footReq = null;
  }

  abort(why) { if (this.p.move?.dribble) { this.note(null, '', 'abort: ' + why); this.finish(); } }

  chainLoad() { const t = this.p.time; return this.hist.filter((h) => t - h.t < 1.5).length; }

  // what the last ~1.5s of moves physically demanded: hand transfers, rotation, weak-hand work
  comboLoad() {
    const t = this.p.time;
    let L = 0;
    for (const h of this.hist) {
      if (t - h.t >= 1.5) continue;
      L += (h.name === 'spin' ? 1.5 : TEMPLATES[h.name]?.switches ? 1 : 0.6) + (h.weak ? 0.4 : 0);
    }
    return L;
  }

  // a graded outcome (1 clean .. 8 lost): logged with its causes, and felt physically
  grade(o) {
    const p = this.p, t = p.time;
    this.lastGrade = { ...o, t };
    this.grades.push(this.lastGrade);
    while (this.grades.length > 40) this.grades.shift();
    this.note(null, '', `grade ${o.g}${o.move ? ' ' + o.move : ''}: ${o.why}`);
    const rec = p.d.moves[o.move]?.recover ?? 1;        // better recoverers shake it off quicker
    if (o.g === 4) this.recovery = { until: t + 0.18 / rec, speedMul: 0.93, step: true };
    else if (o.g === 5) this.recovery = { until: t + 0.25 / rec, speedMul: 0.86, step: true, delay: 0.05 / rec };
    else if (o.g === 6) this.recovery = { until: t + 0.3 / rec, speedMul: 0.8 };
  }

  // the body side of a rough catch: an extra adjustment step, slowing down to reach
  recoveryOv(ov) {
    const r = this.recovery, p = this.p;
    if (!r || p.time >= r.until) { this.recovery = null; return ov; }
    const out = ov || {};
    out.speedMul = Math.min(out.speedMul ?? 1, r.speedMul);
    if (r.step && !p.footReq) p.footReq = { [-p.dr.hand]: { w: 0.12 * p.d.hipScale } };
    return out;
  }

  // is the arrow that started this move still held? (sustained hesitation / retreat)
  held(plan) { return plan.entry ? this.gest.isHeld(plan.entry) : false; }

  // body intents for the active move, keyed on the ball's cycle (not a clock)
  body(m, dt) {
    const p = this.p, plan = m.plan, dr = p.dr;
    if (p.down || !p.ball || !p.grounded || p.jumpState) { this.abort(p.down ? 'fell' : p.ball ? 'jump' : 'lost ball'); return {}; }
    const st = {
      stage: plan.stage,
      // (a hesitation made into a rocker mid-ride starts its body over from then: ru0)
      ru: plan.stage === 'ride' ? clamp((dr.t - (plan.ru0 || 0)) / ((plan.ride?.pathT ?? plan.rideExpect) - (plan.ru0 || 0)), 0, 1) : 1,
      fu: plan.stage === 'flight' ? clamp((p.time - (plan.tPush ?? p.time)) / Math.max(0.1, dr.T || 0.4), 0, 1) : 0,
    };
    const ov = plan.body(p, plan, st) || {};
    if (ov.speedMul != null) ov.speedMul = Math.min(1, ov.speedMul);
    const feet = typeof plan.feet === 'function' ? plan.feet(st) : plan.feet;
    p.footReq = feet || null;
    return this.fakeLayer(this.recoveryOv(ov));
  }

  convert(plan, name, entry) {
    const p = this.p, c = plan.ctx, np = TEMPLATES[name].make(p, c);
    Object.assign(plan, np, { name, stage: 'ride', converted: true });
    if (entry) plan.entry = entry;
    plan.rideExpect = (plan.ride.min + plan.ride.max) / 2;
    p.move.name = name;
    // (what actually happened is what later systems read: a retreat that rolled into a spin IS a spin)
    const last = this.hist[this.hist.length - 1];
    if (last && p.time - last.t < 1) last.name = name;
    this.info = { ...this.info, move: name };
    this.note(null, plan.src, `converted to ${name} (${entry ? 'changed mid-ride' : 'no split stance'})`);
  }

  // no move running: pre-shape for an arrow that's waiting (instant feedback before the ball arrives)
  idle() {
    const out = this.idleBody();
    const r = this.fakeLayer(this.recovery ? this.recoveryOv(out) : out);
    // (realism-04) standing with the ball in both hands in live play, the pivot foot stays on the floor - the stepper
    // only re-sets the free foot (settling the stance used to pick the pivot up and put it down: a travel)
    const p = this.p, f = p.fw, d = p.input?.dir;
    // (controls-03) the keyboard's player, standing holding the ball: WASD turns you round your pivot foot
    // to face that way (a pivot, not a walk - that was a travel). Right after a jab, WASD toward the jab goes: the
    // hold lets go, the dribble starts with the pivot still down (the ball leaves the hand first: legal)
    const held = f && f.state === 'held' && !f.moving && p.grounded && p.ball && p.input?.chooseShot;       // (alone practising too)
    if (p.goT != null && p.time - p.goT < 0.3 && p.dr.phase !== 'flight' && f?.pivot != null) return { ...(r || {}), pivot: f.pivot };
    if (held && d && (d.x || d.y) && p.input.hold && !p.input.carry && !p.move) {
      const want = Math.atan2(d.y, d.x), J = p.jabAt;
      const dJ = J ? Math.abs(Math.atan2(Math.sin(want - J.ang), Math.cos(want - J.ang))) : 9;
      if (J && p.time - J.t < 0.9 && dJ < 1.05 && !f.dribbled && !p.pickedUp) { p.releaseHold = true; p.goT = p.time; p.jabAt = null; return { ...(r || {}), pivot: f.pivot ?? null }; }
      const diff = Math.atan2(Math.sin(want - p.bodyFacing), Math.cos(want - p.bodyFacing)), pv = f.pivot ?? (diff > 0 ? 1 : -1);
      if (Math.abs(diff) > 0.12) return { ...(r || {}), pivot: pv, orbit: { side: pv, w: Math.sign(diff) * 3.4 * Math.min(1, Math.abs(diff) / 0.6) }, facingAbs: p.bodyFacing + Math.sign(diff) * Math.min(Math.abs(diff), 0.6), dir: { x: 0, y: 0 }, speedMul: 0 };
      return { ...(r || {}), pivot: pv, dir: { x: 0, y: 0 }, speedMul: 0 };
    }
    if (f?.live && f.state === 'held' && !f.moving && f.pivot != null && p.grounded && p.ball && !(d && (d.x || d.y))) return { ...(r || {}), pivot: f.pivot };
    return r;
  }

  idleBody() {
    const p = this.p, e = this.gest.peek();
    this.antic = null;
    if (!e) return this.gest.fakes.length ? this.fakeAntic() : null;
    if (!p.ball || p.down) return null;
    const c = { p, face: p.input?.faceAt ?? p.bodyFacing, s: p.dr.hand, sp: Math.hypot(p.vel.x, p.vel.y), tier: p.d.tier };
    const r = this.resolveArrow(e, c);
    const n = r.names[0], s = c.s;
    this.antic = n;
    if (n === 'crossover' || n === 'betweenLegs' || n === 'behindBack' || n === 'spin') return { lean: { f: 0.05, r: s * 0.12 } };
    if (n === 'inout') return { lean: { f: 0.05, r: -s * 0.1 } };
    if (n === 'hesitation') return { lean: { f: -0.12, r: 0 } };
    if (n === 'retreat') return { lean: { f: -0.08, r: 0 } };
    return null;
  }

  // the hand's place on the ball during the ride (outside / inside / front / back / side / top)
  contact() {
    const pl = this.p.move?.dribble ? this.p.move.plan : null;
    if (pl && pl.stage === 'ride' && pl.ride) return pl.ride.contactFn ? pl.ride.contactFn(clamp(this.p.dr.t / pl.rideExpect, 0, 1)) : pl.ride.contact;
    if (this.antic === 'crossover' || this.antic === 'betweenLegs' || this.antic === 'inout') return 'outside';
    if (this.antic === 'behindBack' || this.antic === 'retreat') return 'front';
    return 'top';
  }

  // ------------------------------------------------------------ observable cues (future defenders read these)
  sampleCues(dt) {
    this.cueT += dt;
    if (this.cueT < 1 / 30) return;
    const p = this.p, b = p.ball, R = rgt(p.bodyFacing), k = this.cueT; this.cueT = 0;
    const prev = this.cues[this.cues.length - 1];
    const cue = {
      t: p.time,
      ballLat: b ? (b.vx * R.x + b.vy * R.y) : 0,
      shYaw: prev ? wrap(p.torsoAng - prev.torso) / k : 0, torso: p.torsoAng,
      hipLat: p.lean.x * R.x + p.lean.y * R.y,
      head: p.headAng,
      heading: Math.atan2(p.vel.y, p.vel.x), speed: Math.hypot(p.vel.x, p.vel.y),
      move: p.move?.dribble ? p.move.name : null,
    };
    this.cues.push(cue);
    while (this.cues.length > 60) this.cues.shift();
  }

  note(move, src, why, cands = '', q = null) {
    const p = this.p;
    if (move) this.info = { move, src, why, cands, q: q ?? 1, t: p.time };
    else this.info = { ...this.info, why: (src ? src + ' ' : '') + why };
    this.log.push({ t: +p.time.toFixed(3), move, src, why, cands, q: q != null ? +q.toFixed(2) : null, hand: p.dr.hand });
    if (this.log.length > 4000) this.log.splice(0, 2000);
  }
}

export { stagger };
