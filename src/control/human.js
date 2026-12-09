// The human athlete's controller: the keyboard and mouse (read once per frame by main.js), mapped by
// role. With the ball, or alone in practice, the keys mean exactly what they always did. Defending in
// a game, the same keys drive the defense:
//   WASD        move - never altered: the assist below only turns the body, it never steers
//   (assist)    within ~12 ft of the ball handler the body faces them, so WASD slides, backpedals
//               and closes out; V / right mouse still face where you point instead
//   Shift       turn and run (drops the face-up)
//   Space       jump - in the air the hands go up to contest / block
//   K tap       the right thing right now: a swipe at the ball, a block jump, a hand up (stage 17)
//   K hold      DEFENSIVE ASSIST (realism-02): the body defends - containment spot, facing, pressure on an
//               exposed or idle dribble, timed steals, contests and blocks, loose balls, rebounds and
//               box-outs - chosen by the same defensive brain the AI uses, with the same perception lag
//               and the same body (no extra speed, reach or awareness). WASD still steers: manual input
//               wins the movement, the assist keeps the facing and the hands.
// Release-to-rearm: K that was down for defense (or a loose ball / rebound) is never a shot. Gain the
// ball with K still held and nothing happens until K is released; the next press is yours again.
// The human sees the screen, so the tap defense intent is filled from the true positions (no lag).
// WASD dunk families (realism-03): during a dunk (from the Space takeoff to the finish), a FRESH press of a
// WASD key is the same gesture as that arrow - ahead / back / ball side / across, read against the run
// (dunk/body.js). Keys already held for the approach never count; a quick circular run of presses (three
// turning the same way) asks for a spin. Nothing else about WASD changes.
import { AIBrain } from '../ai/brain.js';
const HOLD = 0.16;          // K held longer than this = the assist

export class HumanController {
  constructor(source) { this.source = source; this.info = { role: '-', state: 'human', k: { down: false, t: 0, assist: false, lock: false, suppressed: 0 } }; this.kT = 0; this.kWas = false; this.kLock = false; this.assist = null; }
  read(p, world, dt) {
    const raw0 = this.source() || { dir: { x: 0, y: 0 }, moves: [], arrows: [] };
    const m = world.matchOf ? world.matchOf(p) : world.match;
    const role = m ? m.roleOf(p) : 'practice';
    this.info.role = role; this.info.hint = '';
    // (a K that went down with the ball in your hands is an offensive K - a shot - and never turns into the
    // defensive assist, even if the ball is gone a moment later; release and press again for that)
    if (raw0.shootHeld && !this.kAny) this.kFromBall = !!p.ball;
    if (!raw0.shootHeld) this.kFromBall = false;
    this.kAny = !!raw0.shootHeld;
    let raw = this.rearm(p, m, raw0);
    // a dunk under way: fresh WASD presses shape it, like arrows
    const dunking = !!p.ball && ((p.move?.shot && p.move.plan?.family === 'dunk') || !!p.sc?.pending?.dunk);
    if (dunking) { const w = this.wasdDunk(p, raw0); if (w.arrows.length || w.spin) raw = { ...raw, arrows: [...(raw.arrows || []), ...w.arrows], moves: w.spin ? [...(raw.moves || []), 'spin'] : raw.moves }; }
    else this.wd = null;
    // the assist's brain watches the whole time it might be needed (its picture of the court is warm when K goes down)
    const contested = !!m && m.isIn?.(p) !== false && !p.ball && m.phase !== 'dead' && m.phase !== 'check' && m.phase !== 'over';
    if (contested) { this.assist ||= new AIBrain({ seed: 977 }); this.assistOut = this.assist.read(p, world, dt); } else this.assistOut = null;
    if (m && m.isIn?.(p) !== false && (m.phase === 'dead' || m.phase === 'check')) return this.checkUp(p, world, m, raw, dt);
    this.holdT = 0;
    const pst = m?.poss?.state, free = pst === 'loose' || pst === 'rebound' || pst === 'shot';
    const defending = role === 'defense' && !p.ball && m?.phase !== 'dead';
    // a free ball (loose, a rebound) with K held: the assist goes and gets it, whoever had it last
    if (!defending && free && !p.ball && !this.kFromBall && this.kHeld(raw0, dt) && this.assistOut) return this.blend(p, raw, this.assistOut, 'loose ball');
    if (!defending) { if (!(free && !p.ball)) { this.kT = raw0.shootHeld ? this.kT + dt : 0; this.kWas = !!raw0.shootHeld; } this.info.k.assist = false; return raw; }
    const opp = (m?.other ? m.other(p) : null) ?? world.athletes.find((a) => a !== p);
    if (!opp) return raw;
    const k = !!raw0.shootHeld, pressed = k && !this.kWas;
    this.kT = k ? this.kT + dt : 0; this.kWas = k;
    if (k && !this.kFromBall) this.kLock = true;               // (this K is defense now: it can't become a shot)
    // K held: the assist defends (the tap's own action already happened on the press)
    if (k && !this.kFromBall && this.kT > HOLD && this.assistOut) return this.blend(p, raw, this.assistOut, 'defending');
    this.info.k.assist = false;
    const dx = opp.pos.x - p.pos.x, dy = opp.pos.y - p.pos.y, dist = Math.hypot(dx, dy);
    const out = { ...raw, dir: raw.dir, moves: (raw.moves || []).filter((mv) => mv !== 'shot' && mv !== 'fake'), shootHeld: false };     // (J on defense: nothing, for now)
    // K, read from what's happening: the ball being dribbled or gathered in front of you - a swipe at it
    // (a steal, a strip); a shot going up close by - a block (the jump, the arm at the ball); going up
    // farther away - get a hand up in their face. Space is still your own jump.
    const shooting = !!opp.move?.shot || (!opp.grounded && !!opp.ball);
    if (pressed) {
      if (shooting && dist < 7.5 && p.grounded && !p.move) { out.moves.push('jump'); this.info.state = 'block'; }
      else if (shooting) this.upT = 0.6;
      else out.moves.push('swipe');
    }
    this.upT = Math.max(0, (this.upT || 0) - dt);
    // the facing assist (turns the body only)
    if (raw.faceAt == null && !raw.sprint && dist < 12) out.faceAt = Math.atan2(dy, dx);
    const b = opp.ball || world.balls.find((fb) => !fb.test && !fb.scene && Math.hypot(fb.x - opp.pos.x, fb.y - opp.pos.y) < 4);
    const h = m.hoop, D = Math.hypot(h.x - opp.pos.x, h.y - opp.pos.y);
    out.def = {
      handler: { x: opp.pos.x, y: opp.pos.y }, ball: b ? { x: b.x, y: b.y, z: b.z, vx: b.vx || 0, vy: b.vy || 0 } : null,
      handsUp: (k && this.kT > HOLD) || !p.grounded || this.upT > 0 ? 1 : 0,
      // in the air: the hand goes for a shot within reach (the timing is all yours)
      block: !p.grounded ? (() => { const sb = world.balls.find((fb) => fb.shot && !fb.shot.judged && !fb.scene && Math.hypot(fb.x - p.pos.x, fb.y - p.pos.y) < 5); return sb ? { x: sb.x, y: sb.y, z: sb.z } : opp.ball && Math.hypot(opp.ball.x - p.pos.x, opp.ball.y - p.pos.y) < 4 ? { x: opp.ball.x, y: opp.ball.y, z: opp.ball.z } : null; })() : null,
      swipe: pressed ? 1 : 0,
      onBall: dist < 8, shooterThreat: D < 25 ? 0.6 : 0.2,
    };
    this.info.state = out.def.handsUp ? 'hands up' : pressed ? 'swipe' : out.faceAt != null && raw.faceAt == null ? 'face-up' : 'moving';
    // what K would do right now
    this.info.hint = shooting ? (dist < 7.5 ? 'K: block' : 'K: hand up') : b && dist < 5 ? 'K: swipe at the ball (hold: defend)' : 'hold K: defend';
    // a shot up, or off the iron: B is a box-out - low, wide, elbows out, your back to your man (the
    // same body the AI uses; WASD still steers - only the body is set, and it faces away from him)
    const st = m.poss?.state, rebounding = (st === 'shot' || st === 'rebound') && !shooting;
    if (rebounding && dist < 6) {
      this.info.hint = 'B: box out';
      if (raw.protect) {
        out.def = { handler: { x: opp.pos.x, y: opp.pos.y }, boxOut: { x: opp.pos.x, y: opp.pos.y }, ball: null };
        if (raw.faceAt == null) out.faceAt = Math.atan2(p.pos.y - opp.pos.y, p.pos.x - opp.pos.x);
        this.info.state = 'box out';
      }
    }
    return out;
  }
  // WASD during a dunk -> arrow codes for the gesture buffer (only keys pressed after the dunk began)
  wasdDunk(p, raw0) {
    const d = raw0.dir || { x: 0, y: 0 }, held = new Set();
    if (d.x < -0.3) held.add('ArrowLeft'); if (d.x > 0.3) held.add('ArrowRight'); if (d.y < -0.3) held.add('ArrowUp'); if (d.y > 0.3) held.add('ArrowDown');
    const W = this.wd || (this.wd = { base: new Set(held), live: new Set(), seq: [], t: 0 });
    W.t = p.time;
    for (const k of [...W.base]) if (!held.has(k)) W.base.delete(k);          // (an approach key let go: next press counts)
    let spin = false;
    for (const k of held) if (!W.base.has(k) && !W.live.has(k)) {
      W.live.add(k);
      const a = { ArrowLeft: Math.PI, ArrowRight: 0, ArrowUp: -Math.PI / 2, ArrowDown: Math.PI / 2 }[k];
      W.seq = W.seq.filter((e) => p.time - e.t < 0.6); W.seq.push({ a, t: p.time });
      if (W.seq.length >= 3) {
        const turns = W.seq.slice(-3).map((e, i, A) => (i ? Math.sign(Math.sin(e.a - A[i - 1].a)) : 0)).slice(1);
        if (turns.every((x) => x !== 0 && x === turns[0])) { spin = true; W.seq = []; }
      }
    }
    for (const k of [...W.live]) if (!held.has(k)) W.live.delete(k);
    this.info.dunkKeys = [...W.live].join(' ');
    return { arrows: [...W.live], spin: spin && !p.grounded };          // (on the floor 'spin' would be a pump fake)
  }
  // K held (counted here for the free-ball case, where the defending branch doesn't run)
  kHeld(raw0, dt) {
    const k = !!raw0.shootHeld;
    this.kT = k ? (this.kWas ? this.kT + dt : 0) : 0; this.kWas = k;
    if (k) this.kLock = true;
    return k && this.kT > HOLD;
  }
  // release-to-rearm: a K that went down for defense stays defense until it comes up. With the ball and that
  // K still down: no shot press, no hold-to-hang, nothing. (Auto-repeat never makes presses: main.js.)
  rearm(p, m, raw0) {
    if (!raw0.shootHeld) this.kLock = false;
    const K = this.info.k; K.down = !!raw0.shootHeld; K.t = this.kT; K.lock = this.kLock;
    if (!this.kLock || !p.ball) return raw0;
    K.suppressed++;
    return { ...raw0, shootHeld: false, moves: (raw0.moves || []).filter((mv) => mv !== 'shot') };
  }
  // the assist's input, with the human's hands on it: WASD wins the movement (speed, sprint, where to
  // go); the assist keeps the facing (unless you sprint or aim with V / the mouse), the hands, and its
  // actions (a swipe at an exposed ball, the contest, the block jump, a box-out). Your own Space still jumps.
  blend(p, raw, ai, why) {
    const manual = !!(raw.dir && (raw.dir.x || raw.dir.y));
    const out = { ...ai, arrows: [], shootHeld: false, protect: raw.protect, hold: raw.hold };
    out.moves = [...(ai.moves || []), ...(raw.moves || []).filter((mv) => mv !== 'shot' && !(ai.moves || []).includes(mv))];
    if (manual) {
      out.dir = raw.dir; out.speed = undefined; out.sprint = !!raw.sprint; out.walk = raw.walk;
      // (facing: yours if you aim; none if you sprint; else square to the man you're guarding, like the plain
      // facing assist - your WASD then slides and backpedals instead of turning your back)
      const H = ai.def?.handler, toH = H ? Math.atan2(H.y - p.pos.y, H.x - p.pos.x) : null, nearH = H && Math.hypot(H.x - p.pos.x, H.y - p.pos.y) < 12;
      out.faceAt = raw.faceAt ?? (raw.sprint ? null : nearH ? toH : ai.faceAt ?? null);
    } else if (raw.faceAt != null) out.faceAt = raw.faceAt;
    this.info.k.assist = true; this.info.k.manual = manual;
    const ai2 = this.assist?.info || {};
    this.info.state = 'assist: ' + (ai2.state || '-') + (manual ? ' (your feet)' : '');
    this.info.hint = ('K held: ' + why + ' - ' + (ai2.why || '')).trim();
    return out;
  }
  // Between possessions. Holding the other player's ball: K (or X) gives it back - a pass - and it goes
  // back by itself after a moment. Your ball: walk it to the top; once the defender is set, K checks
  // it (it checks itself if you wait). No shooting a dead ball.
  checkUp(p, world, m, raw, dt) {
    const P = m.poss, opp = (m.other ? m.other(p) : null) ?? world.athletes.find((a) => a !== p);
    const press = (raw.moves || []).includes('shot') || (raw.moves || []).includes('toss');
    const out = { ...raw, moves: (raw.moves || []).filter((mv) => mv !== 'shot' && mv !== 'toss'), shootHeld: false };
    if (!p.ball || !opp) { this.holdT = 0; this.info.hint = P.checkStage && m.canCatch(p) ? 'take the pass' : P.off === p ? 'your ball: get it and take it to the top' : 'their ball: grab it and give it back, or set up'; return out; }
    this.holdT = (this.holdT || 0) + dt;
    out.hold = true; out.carry = true;     // (between possessions the ball is carried, not dribbled - and walked: no pivot, court-06)
    const d = Math.hypot(opp.pos.x - p.pos.x, opp.pos.y - p.pos.y);
    const to = { x: opp.pos.x, y: opp.pos.y, z: 4.2, who: opp };
    if (P.off !== p) {
      this.info.hint = 'their ball: K to give it back';
      if (d < 18 && (press || this.holdT > (P.checkStage === 'out' ? 0.7 : 1.6))) { this.holdT = 0; return { ...out, moves: ['pass'], passTo: to, faceAt: Math.atan2(to.y - p.pos.y, to.x - p.pos.x) }; }
      return out;
    }
    const cs = m.checkSpot, atSpot = Math.hypot(cs.x - p.pos.x, cs.y - p.pos.y) < 4, ready = d < 11;
    if (m.phase === 'check' && !P.checkStage && atSpot && ready) {
      this.info.hint = 'K: check it up';
      if (press || this.holdT > 2.4) { this.holdT = 0; return { ...out, moves: ['pass'], passTo: to, faceAt: Math.atan2(to.y - p.pos.y, to.x - p.pos.x) }; }
    } else { this.holdT = Math.min(this.holdT, 1); this.info.hint = atSpot ? 'waiting for the defender' : 'take it to the top of the key'; }
    return out;
  }
}
