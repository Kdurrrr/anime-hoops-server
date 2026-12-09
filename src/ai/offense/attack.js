// The AI with the ball. It reads its defender only through perception (where they are, which way
// they're moving, whether they're set, in the air or off balance) and itself through self.js, and
// plays through the same input a player has: WASD-like direction and sprint, arrows for dribble moves,
// K for shots (and finishes), Space at the rim for a dunk, F on the floor for a pump fake.
//
// Each think it scores what it could do now:
//   finish   - at the rim: lay it up (or dunk: Space when attacking)
//   shoot    - an open enough look for its own range and skill (sags get punished)
//   drive    - the defender is beaten, in the air, off balance, or giving a lane
//   create   - a tight defender: a pump fake against one who closes out hard, or the dribble move that fits
//              what HE is doing (realism-04): which side he's shading, which way he's drifting, whether he's
//              giving ground or crowding, a hand reaching in - weighed by this handler's own package (skill
//              and comfort with each move, the weak hand), what has worked against this defender so far,
//              how tired the legs are, how exposed a wide move would be, and personality and the moment.
//              Then attack the side it opened. A move that did nothing is remembered; three in a row and the
//              handler stops dancing - takes the look there is, or backs it out and goes again.
//   probe    - otherwise work toward a spot, changing direction
// Also (realism-04): a reach that came up empty is attacked at once (as well as this handler reads it); the
// ball is protected when a hand is coming; and a handler who knows his dribble only stays clean to a certain
// speed doesn't sprint past it in traffic. A possession clock makes it take the best available shot if nothing comes.
import { arrowFor } from '../../control/arrows.js';
import { self } from '../self.js';
import { gauss, mulberry32 } from '../rng.js';
import { ballExposure } from '../../handle/hstats.js';

const S0 = 60 / 99;

const unit = (x, y) => { const l = Math.hypot(x, y) || 1; return { x: x / l, y: y / l }; };
const rot = (v, a) => ({ x: v.x * Math.cos(a) - v.y * Math.sin(a), y: v.x * Math.sin(a) + v.y * Math.cos(a) });
const cl = (x) => Math.max(0, Math.min(1, x));
// how the moves differ (what they demand of tired legs, how wide the ball travels in front of a defender,
// whether the ball changes hands) and the arrow that asks for each (arrows.js: o / s / f / b, fo / bo)
const DEMAND = { spin: 1, behindBack: 0.7, betweenLegs: 0.6, crossover: 0.35, inout: 0.3, hesitation: 0.25, retreat: 0.3 };
const WIDE = { crossover: 1, inout: 0.6, spin: 0.5, behindBack: 0.3, betweenLegs: 0.25, hesitation: 0.1, retreat: 0 };
const SWITCH = { crossover: true, betweenLegs: true, behindBack: true, spin: true };
const ARROW = { crossover: 'fo', betweenLegs: 'o', behindBack: 'bo', inout: 's', hesitation: 'f', retreat: 'b', spin: 'b' };

export function attack(ai, p, m, s, dt) {
  const h = m.hoop, d = p.d;
  const dx = h.x - p.pos.x, dy = h.y - p.pos.y, D = Math.hypot(dx, dy) || 1, u = { x: dx / D, y: dy / D };
  const st = (ai.off ||= { t: 0, intend: null, planT: 0, moveT: -9, fakeT: -9, probe: 1 });
  st.t += dt;
  // (realism-04: the possession clock restarted since the last move - a new possession - so that move's timer and plan
  // go too; before, the first moves of a possession waited out the last possession's clock)
  if (st.t < st.moveT) { st.moveT = -9; st.intend = null; st.mv = null; }
  const NONE = { dir: { x: 0, y: 0 }, moves: [], arrows: [] };
  if (self.inShot(p)) { ai.info.state = 'shooting'; return { ...NONE, dir: u, shootHeld: false }; }
  const qa = st.queue && ai.t >= st.queue.at ? st.queue : null;
  if (qa) st.queue = null;
  if (self.inMove(p)) { ai.info.state = 'move'; return { ...NONE, dir: st.lastDir || u, sprint: !!st.lastSprint, speed: st.lastSpeed, arrows: qa && ai.t - qa.at < 0.08 ? qa.arrows : [] }; }
  // the defender as seen
  const rel = s ? { x: s.pos.x - p.pos.x, y: s.pos.y - p.pos.y } : { x: 99, y: 0 };
  const gap = Math.hypot(rel.x, rel.y), ahead = rel.x * u.x + rel.y * u.y, lat = rel.x * -u.y + rel.y * u.x;
  const defAir = s && !s.grounded && s.z > 0.3, defVel = s ? s.vel : { x: 0, y: 0 };
  const defSet = Math.hypot(defVel.x, defVel.y) < 3;
  const beaten = ahead < 0.6 || defAir || (s?.down);
  const hand = self.ballHand(p), heading = Math.atan2(u.y, u.x);
  // what a shot from here is worth to me (my own skill at this range, how open, how far into my range)
  const cat = D < 9 ? 'close' : D < 23 ? 'mid' : 'three';
  const skill = d.shot.skill[cat] ?? 0.6, range = d.shot.range;
  // (decisions: offIQ - how picky about contests and range, how patient, how often a look is misread;
  // everybody judges a look against their OWN shot - a weak shooter still takes his open ones)
  const O = d.off || {}, openK = O.openK ?? 0.35, rangeFt = O.rangeFt ?? 4;
  const own = d.shot.skill ? ((d.shot.skill.close ?? S0) + (d.shot.skill.mid ?? S0) + (d.shot.skill.three ?? S0)) / 3 : S0;
  const selfK = own < S0 - 1e-6 ? S0 / Math.max(0.12, own) : 1;
  const open = Math.min(1, Math.max(0, (gap - 2.5) / 5)) * (ahead > 0 ? 1 : 1.2);
  const inRange = D < range ? 1 : Math.max(0, 1 - (D - range) / rangeFt);
  let shotQ = skill * (openK + (1 - openK) * open) * inRange * (cat === 'three' ? 1.15 : 1) * selfK;      // (worth more from deep)
  if ((O.misread ?? 0) > 0) shotQ *= Math.exp(O.misread * 0.6 * gauss(ai.rng));
  const hurry = Math.min(1, Math.max(0, (st.t - (O.hurryAt ?? 6)) / 3));                       // the possession clock
  const out = { ...NONE };
  if (qa && ai.t - qa.at < 0.08) out.arrows = qa.arrows;
  // ---- (realism-04) the read, from what can be seen of him (never his plan): his drift across my line, which side
  // he's shading, giving ground or crowding me, a hand coming at my ball - and how exposed my ball is to him
  const right = { x: -u.y, y: u.x }, latV = defVel.x * right.x + defVel.y * right.y, giveV = defVel.x * u.x + defVel.y * u.y;
  const shade = lat * hand, slide = latV * hand, mySp = self.speed(p), legs = p.cond?.legs ?? 0;
  const iq = O.iq ?? S0, readK = O.read ?? S0;
  // (the read's own random stream: noticing a reach, varying the move - the brain's main stream stays as it was)
  const rng2 = (st.rng2 ||= mulberry32((((p.seed || 1) * 131 + 17) >>> 0)));
  let reachK = 0, reachSide = hand;
  if (s?.hands && s.chest && p.ball) for (const k of [1, -1]) {
    const hh = s.hands[k]; if (!hh) continue;
    const ext = Math.hypot(hh.x - s.chest.x, hh.y - s.chest.y) / Math.max(1, s.armLen || 2.4), near = Math.hypot(hh.x - p.ball.x, hh.y - p.ball.y);
    const rk = cl((ext - 0.55) / 0.35) * cl((3.0 - near) / 1.6);
    if (rk > reachK) { reachK = rk; reachSide = Math.sign((hh.x - p.pos.x) * right.x + (hh.y - p.pos.y) * right.y) || hand; }
  }
  const expo = s && p.ball ? ballExposure(p, { pos: s.pos, d: { armLen: s.armLen || 2.4, shoulderHalf: 0.7 } }) : 0;
  // a reach that came up empty: his hand went for it and it's still mine - noticed as well as this handler reads
  // the game (the picture is already as late as his eyes are)
  if (reachK > 0.45 && (st.reachK ?? 0) < 0.3) { st.swipeT = ai.t; st.swipeSide = reachSide; st.swipeSeen = rng2() < 0.25 + 0.75 * readK; }
  st.reachK = reachK;
  // protecting it: tight, and a hand is coming or the ball is out on his side - low, the off arm up
  const protect = !!s && gap < 4.2 && (reachK > 0.25 || expo > 0.4) && (O.protect ?? S0) > 0.35;
  if (protect) out.protect = true;
  // how fast to go with it: the dribble stays clean only up to this handler's control speed (a bit more with
  // nobody near) - one who knows it doesn't sprint past it (the untrained sprinter does, and pays for it)
  const capSpeed = (traffic) => ballSpeedCap(p, traffic);
  // the last move: did it do anything? (judged from what can be seen 0.8 s on - more room, past him, him going
  // the wrong way, him down or in the air) - remembered per move against this defender
  if (st.mv && ai.t - st.mv.t > 0.8) {
    const m0 = st.mv; st.mv = null;
    const myLat = p.vel.x * right.x + p.vel.y * right.y, wrongWay = Math.abs(latV) > 4 && Math.abs(myLat) > 3 && Math.sign(latV) !== Math.sign(myLat);
    const ok = !!s && (gap - m0.gap > 1.0 || (m0.ahead >= 0.6 && ahead < 0.6) || defAir || !!s.down || wrongWay);
    const w = ((st.works ||= {})[m0.name] ||= { n: 0, ok: 0 }); w.n++; if (ok) w.ok++;
    (st.recent ||= []).push({ name: m0.name, ok }); if (st.recent.length > 4) st.recent.shift();
    st.noProg = ok ? 0 : (st.noProg || 0) + 1;
    st.lastJudged = { name: m0.name, ok };
  }
  // my last shot fake: did the defender leave the floor for it? (memory: how well fakes work on them)
  if (st.t < st.fakeT) st.fakeSeen = true;                     // (the clock restarted since: let it go)
  if (st.fakeT > -9 && !st.fakeSeen && st.t - st.fakeT > 0.15) {
    if (defAir) { ai.mem.myFake(true); st.fakeSeen = true; }
    else if (st.t - st.fakeT > 0.7) { ai.mem.myFake(false); st.fakeSeen = true; }
  }
  // how I feel bends what I go for (never how it goes): a heat check after makes, forcing it when
  // frustrated, passing up looks when shaken, going right at the one who embarrassed me, showing off
  // (game/mood.js - every term is zero for a calm athlete of neutral personality)
  const M = self.motives(p);
  // 0) just missed at the rim - twice, or once with the defender still walling it: not straight back up
  // into the same contest (the endless putback). Back it out a few steps to the side away from them, square
  // up, then go again - or take the look the space gives. With the defender in the air, down, or not close,
  // it's a look worth taking: go up.
  const misses = ai.rimMisses ? ai.rimMisses() : 0;
  const resetOut = () => { const a = unit(p.pos.x - h.x - u.y * st.resetSide * 5, p.pos.y - h.y + u.x * st.resetSide * 5); ai.info.state = 'reset'; ai.info.why = `${misses} missed at the rim`; return remember(st, { ...out, dir: a, speed: 8, faceAt: heading }); };
  if (st.resetUntil != null && ai.t < st.resetUntil && D < 14) return resetOut();
  // (right under the rim "ahead of me" means little - both of us are under it: what counts is a defender on
  // the floor within a step or two; one in the air or far off, and it's a look worth taking)
  const crowded = !!s && !defAir && !s.down && gap < 4.2;
  if (D < 7.5 && crowded && (misses >= 2 || (misses >= 1 && gap < 3.5 && ahead > 0.3))) {
    st.resetUntil = ai.t + 1.1 + 0.9 * ai.rng(); st.resetSide = lat ? -Math.sign(lat) : ai.rng() < 0.5 ? 1 : -1;
    ai.rimMiss = [];                                    // (it's a new look from out there)
    return resetOut();
  }
  // 1) at the rim: finish (Space for a dunk when attacking the rim and able - the dunk system decides)
  if (D < 7.5) {
    ai.info.state = 'finish';
    out.dir = u; out.sprint = D > 4;
    if (D < 6.2) { out.moves = ['shot']; out.shootHeld = true; }
    // (self-perception: confidence and showing off make the rim look closer than it is, doubt farther)
    else if ((d.dunkStyle?.tendency ?? 0) > -0.5 && self.speed(p) > 6 && self.canDunk(p, 0.5 * M.heat + 0.4 * M.showoff - 0.3 * M.doubt)) out.moves = ['jump'];
    return remember(st, out);
  }
  // the clock has run out on this possession: get a shot up (or go to the rim if it's out of range)
  if (st.t > (O.forceAt ?? 9)) {
    st.t = 0;
    if (D < range + 4) { ai.info.state = 'shoot (clock)'; return remember(st, { ...out, moves: ['shot'], shootHeld: true }); }
  }
  // 2) open look: shoot
  // (and the unserious one chucks a deep one when the game's lopsided either way)
  const lop = ai.lopsided ?? 0;
  const bold = 0.12 * M.heat + 0.1 * M.force - 0.1 * M.doubt + ((M.goof || 0) > 0.3 && lop >= 4 && D > 22 ? 0.2 * M.goof : 0);
  if (shotQ > 0.5 - 0.25 * hurry - bold && (open > (O.openNeed ?? 0.5) - 0.25 * M.heat - 0.2 * M.force + 0.15 * M.doubt || hurry > 0.6) && st.t > 0.8 - 0.4 * M.force) {
    ai.info.state = 'shoot'; ai.info.why = `open ${open.toFixed(2)} q ${shotQ.toFixed(2)}`;
    st.t = 0;
    return remember(st, { ...out, moves: ['shot'], shootHeld: true });
  }
  // ("look at him": the defender's on the floor - a trash talker / an ego stops for a moment to look
  // down at them before going on. It costs real time: the defender gets up)
  { const P = self.persona(p), taunt = 0.6 * (P.trash ?? 0.15) + 0.5 * Math.max(0, P.ego ?? 0) - 0.3;
    if (st.lookUntil && st.t < st.lookUntil && s) { ai.info.state = 'look at him'; ai.info.why = 'taunting'; return remember(st, { ...NONE, lookAt: { x: s.pos.x, y: s.pos.y }, faceAt: Math.atan2(rel.y, rel.x) }); }
    if (s?.down && gap < 10 && taunt > 0 && st.t - (st.lookT ?? -9) > 4 && ai.rng() < taunt) { st.lookT = st.t; st.lookUntil = st.t + 0.45 + 0.35 * ai.rng(); }
  }
  // (showing off: the defender is down or in the air and I've already won - one more move to rub it in
  // instead of the layup; streetball's documented "embarrass the defender" motive - and a real risk)
  // (and somebody just messing around throws in a move for fun now and then, defender or not)
  if (((s?.down || defAir) && gap < 9 && M.showoff > 0.15 && st.t - (st.showT ?? -9) > 3 && ai.rng() < M.showoff * 0.5) || ((M.goof || 0) > 0.3 && gap > 5 && st.t - (st.showT ?? -9) > 4 && ai.rng() < M.goof * 0.03)) {
    st.showT = st.t; st.moveT = st.t;
    ai.info.state = 'showboat'; ai.info.why = 'rubbing it in';
    return remember(st, { ...out, dir: rot(u, 0.6 * -hand), arrows: arrowFor(heading, hand, ai.rng() < 0.5 ? 'bo' : 'o') });
  }
  // (realism-04) his reach came up empty: go by it now - through the side his weight just went to
  if (st.swipeSeen && ai.t - st.swipeT > 0.06 && ai.t - st.swipeT < 0.7 && gap < 6 && !beaten) {
    st.swipeSeen = false; st.exploits = (st.exploits || 0) + 1; st.exploitT = ai.t;
    st.intend = { name: 'reach', side: st.swipeSide }; st.planT = st.t + 0.15;
    ai.info.state = 'attack the reach'; ai.info.why = 'his hand came up empty';
    return remember(st, { ...out, dir: rot(u, st.swipeSide * 0.55), sprint: true, speed: capSpeed(true) });
  }
  // 3) a lane: drive (beaten defender, defender in the air, or a big gap on one side)
  if (beaten || (Math.abs(lat) > 2.2 && gap < 7)) {
    ai.info.state = 'drive'; ai.info.why = defAir ? 'defender in the air' : beaten ? 'beat him' : 'lane';
    const side = Math.abs(lat) > 1 ? -Math.sign(lat) : 0;
    return remember(st, { ...out, dir: rot(u, side * 0.35), sprint: true, speed: capSpeed(gap < 8 && !beaten) });
  }
  // (owed an answer: straight at them, now - no setting it up)
  if (M.answer > 0.3 && gap < 8 && D < 24 && st.t > 0.5 && ai.rng() < M.answer * 0.15) {
    ai.info.state = 'going at him'; ai.info.why = 'answer';
    st.intend = { name: 'answer', side: Math.sign(lat || 1) * -1 }; st.planT = st.t;
    return remember(st, { ...out, dir: rot(u, st.intend.side * 0.3), sprint: true });
  }
  // 4) create: tight - a pump fake on an eager closeout, else the move that fits him, then attack the side it opened
  if (gap < 6 && ahead > 0.5) {
    if (st.intend && st.t - st.planT < 0.9) {
      ai.info.state = 'attack ' + st.intend.name;
      // (out of a retreat: back out first, then go again)
      if (st.intend.back) return remember(st, { ...out, dir: rot(u, Math.PI), speed: 8, faceAt: heading });
      return remember(st, { ...out, dir: rot(u, st.intend.side * 0.6), sprint: true, speed: capSpeed(true) });
    }
    const closing = s ? -(defVel.x * rel.x + defVel.y * rel.y) / Math.max(1, gap) : 0;       // the defender running at me
    const r = ai.rng();
    // (a defender who has gone for my fakes gets more of them; one who never does, fewer)
    if (closing > 5 && st.t - st.fakeT > 2.5 && D < range + 2 && r < (0.5 + 0.4 * (d.moves?.inout?.sell ?? 1) - 0.4) * (0.5 + ai.mem.fakeWorks())) {
      st.fakeT = st.t; st.fakeSeen = false; st.intend = { name: 'fake', side: Math.sign(lat || 1) }; st.planT = st.t + 0.45;
      ai.info.state = 'pump fake';
      return remember(st, { ...out, moves: ['spin'] });
    }
    // (tired legs: fewer moves; nothing working lately: slower to throw the next one)
    const every = (O.moveEvery ?? 1.1) * (1 + 1.2 * legs) * ((st.noProg || 0) >= 2 ? 1.4 : 1);
    if (st.t - st.moveT > every) {
      // three moves that did nothing: stop dancing - take the look there is, or back it out and come again from the other side
      if ((st.noProg || 0) >= 3) {
        st.noProg = 0; st.moveT = st.t;
        if (shotQ > 0.3 && inRange > 0.5) { st.t = 0; ai.info.state = 'shoot (nothing working)'; ai.info.why = 'three moves, no advantage'; return remember(st, { ...out, moves: ['shot'], shootHeld: true }); }
        st.probe = -st.probe; st.intend = { name: 'reset', side: 0, back: true }; st.planT = st.t - 0.4;
        ai.info.state = 'reset'; ai.info.why = 'three moves, no advantage';
        return remember(st, { ...out, dir: rot(u, Math.PI), speed: 8, faceAt: heading });
      }
      const pk = pickMove(ai, p, st, { shade, slide, giveV, closing, gap, mySp, reachK, legs, iq, readK, expo, armLen: s?.armLen || 2.4, M, m });
      st.read = `shading ${shade > 0.6 ? 'my ball side' : shade < -0.6 ? 'my off side' : 'square'} · drifting ${Math.abs(slide) < 2 ? 'no' : slide > 0 ? 'to my ball' : 'away'} · ${giveV > 2 ? 'giving ground' : closing > 3 ? 'crowding' : 'holding'}${reachK > 0.3 ? ' · reaching' : ''} · gap ${gap.toFixed(1)}`;
      st.pick = pk.name; st.rejected = pk.rejected;
      if (pk.name) {
        st.moveT = st.t;
        const name = pk.name, offSide = -hand;
        const side = SWITCH[name] ? offSide : name === 'inout' ? hand : name === 'hesitation' ? (Math.abs(shade) > 0.6 ? -Math.sign(shade) * hand : 0) : 0;
        st.intend = name === 'retreat' ? { name, side: 0, back: true } : { name, side }; st.planT = st.t + (name === 'retreat' ? -0.35 : 0.25);
        st.mv = { name, t: ai.t, gap, ahead };
        // (the spin: a back tap, then the off side a beat later - the roll the dribble reads as a spin)
        if (name === 'spin') st.queue = { arrows: arrowFor(heading, hand, 'o'), at: ai.t + 0.1 };
        ai.info.state = name; ai.info.why = st.read;
        return remember(st, { ...out, dir: u, arrows: arrowFor(heading, hand, ARROW[name]) });
      }
      st.moveT = st.t - every * 0.5;                 // (nothing worth it: keep the dribble, look again soon)
    }
  }
  // 5) probe: work toward a spot, sometimes switching sides
  if (st.t > 1 && ai.rng() < 0.02) st.probe = -st.probe;
  const spot = { x: h.x - u.x * Math.min(D, 21) + -u.y * st.probe * 6, y: h.y - u.y * Math.min(D, 21) + u.x * st.probe * 6 };
  const sv = unit(spot.x - p.pos.x, spot.y - p.pos.y), sd = Math.hypot(spot.x - p.pos.x, spot.y - p.pos.y);
  ai.info.state = 'probe';
  return remember(st, { ...out, dir: sd > 1 ? sv : u, speed: sd > 1 ? 9 : 4 });
}
function remember(st, o) { st.lastDir = o.dir; st.lastSprint = !!o.sprint; st.lastSpeed = o.speed; return o; }

// (realism-04) How fast to go with the ball: a dribble stays clean only up to this handler's control speed (a bit
// more with nobody near) - one who knows it slows to it; one who doesn't sprints past it and pays for it.
// The dribble move for this moment, or none. Each move is scored by how well it answers what the
// defender is doing (a better reader sees it sharper), times this handler's own skill and comfort with it, the
// weak hand it would put the ball in, what it has done against this defender so far, tired legs for the
// demanding ones, the risk of a wide move inside his reach (weighed by how much this handler cares), and the
// moment (flair shows in casual play, less when the game is close and late). Personality changes the choice,
// never the execution (that's the dribble brain and the ball).
export function ballSpeedCap(p, traffic) {
  const d = p.d, ctl = d.dribbleControlSpeed * (traffic ? 1 : 1.12), top = d.runSpeed * (d.sprintMul || 1.32);
  if (top <= ctl) return undefined;
  return ctl + (top - ctl) * (1 - cl((d.off?.ballAware ?? S0) * 1.3 - 0.15));
}
export function pickMove(ai, p, st, c) {
  const rnd = st.rng2 || ai.rng, d = p.d, Mv = d.moves || {}, sk = (n) => Mv[n]?.skill ?? 0.6, cf = (n) => Math.max(0.4, Math.min(1.4, (Mv[n]?.comfort ?? 0.85) / 0.85));
  const { shade, slide, giveV, closing, gap, mySp, reachK, legs, iq, readK, expo, armLen, M, m } = c;
  const run = d.runSpeed || 20, sharp = 0.4 + 0.6 * readK;
  const fit = {
    crossover: 0.3 + sharp * (0.9 * cl(shade / 2) + 0.7 * cl(slide / 6)),
    betweenLegs: 0.25 + sharp * (0.7 * cl(shade / 2) + 0.5 * cl(slide / 6)) + 0.25 * cl((3.6 - gap) / 1.5),
    behindBack: 0.22 + sharp * (0.7 * cl(shade / 2) + 0.6 * cl(slide / 6)) + 0.3 * reachK,
    inout: 0.28 + sharp * (0.8 * cl(-shade / 2) + 0.5 * cl(-slide / 6)) + 0.2 * cl(1 - Math.abs(shade) / 1.5),
    hesitation: 0.2 + 0.6 * cl(mySp / (0.9 * run)) + sharp * 0.5 * cl(giveV / 5),
    spin: 0.08 + sharp * cl(shade / 1.5) * cl(mySp / (0.6 * run)) * cl((4.5 - gap) / 2),
    retreat: 0.1 + 0.7 * cl((3.0 - gap) / 1.4) + 0.5 * reachK + 0.3 * cl(closing / 6) + 0.25 * expo,
  };
  // the moment: a close game near the end is serious; showing off is for casual play (and the show-offs)
  const sc = m?.score, to = m?.poss?.rules?.to ?? m?.rules?.to ?? 11;
  const serious = sc ? cl(1 - Math.abs((sc.human || 0) - (sc.ai || 0)) / 4) * cl((Math.max(sc.human || 0, sc.ai || 0) - (to - 5)) / 4) : 0;
  const show = Math.max(0, d.style?.flair ?? 0) * 0.5 * (1 - 0.7 * serious) + 0.3 * Math.max(0, M.showoff || 0);
  const caution = cl(0.3 + 0.7 * iq - 0.4 * Math.max(0, d.style?.risk ?? 0) - 0.3 * Math.max(0, d.persona?.reckless ?? 0));
  const inReach = cl((armLen + 1.2 - gap) / 2), weakHand = d.weakHand ?? 0.5, toWeak = p.dr.hand === d.hand;
  const W = st.works || {}, rec = st.recent || [], last = rec[rec.length - 1];
  const vals = [];
  for (const n of Object.keys(fit)) {
    const w = W[n] || { n: 0, ok: 0 }, works = (w.ok + 1) / (w.n + 2);
    const reps = rec.filter((r) => r.name === n).length;
    let v = fit[n] * (0.35 + 0.65 * sk(n)) * cf(n) * (0.55 + 0.9 * works) * (1 - 0.65 * legs * DEMAND[n]) * (1 - 0.8 * caution * WIDE[n] * inReach * (0.4 + 0.6 * expo + 0.4 * reachK)) * (1 + show * DEMAND[n]);
    if (SWITCH[n]) v *= toWeak ? 0.55 + 0.45 * cl(weakHand / 0.6) : 1.15;          // (into a shaky weak hand: less tempting; back to the strong one: more)
    if (last && last.name === n && !last.ok) v *= 0.5;                                // (it just did nothing)
    if (reps >= 2) v *= 0.6;                                                           // (and not the same thing over and over)
    v *= Math.exp(0.12 * gauss(rnd));                                               // (people aren't machines)
    vals.push({ n, v });
  }
  vals.sort((a, b) => b.v - a.v);
  if (!(vals[0].v > 0.1)) return { vals, name: null, value: vals[0].v, rejected: `${vals[0].n} ${vals[0].v.toFixed(2)} (not worth it)` };
  // which of the good ones: a sharp reader goes with the best one far more often; flair spreads the choice (people
  // aren't machines, and a defender shouldn't get the same move every time from the same look)
  const top = vals.slice(0, 3).filter((x) => x.v > 0.1), k = Math.max(1.5, 4 + 6 * iq - 3 * Math.max(0, d.style?.flair ?? 0));
  const w = top.map((x) => Math.pow(x.v / top[0].v, k));
  let r = rnd() * w.reduce((a, b) => a + b, 0), i = 0;
  while (i < w.length - 1 && r > w[i]) { r -= w[i]; i++; }
  const pick = top[i];
  return { vals, weights: top.map((x, j) => ({ n: x.n, w: w[j] })), name: pick.n, value: pick.v, rejected: vals.filter((x) => x !== pick).slice(0, 2).map((x) => `${x.n} ${x.v.toFixed(2)}`).join(', ') };
}
