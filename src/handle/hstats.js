// Ball-handling statistics (realism-04, spec 04 section 51), from what physically happened. Read every
// substep by game/world.js from the bodies and the ball (never from inputs or plans), plus the world's event
// bus (hands on a dribble, shots, footwork calls). Three kinds of numbers, kept apart:
//   observed   counted events: dribbles (pushes into the floor), time with the ball (still / moving), hand
//              time and switches, moves by name, graded catches, fumbles and recoveries, deflections and
//              strips suffered, distance, speeds, direction changes, bursts, hard stops, pace changes,
//              footwork violations, energy spent with the ball (from the one physical condition model)
//   derived    ratios of observed counts: dribbles per possession, weak-hand share, clean-catch rate
//   estimated  judged from positions over a short window after a move (a reading, not a certain fact):
//              separation created, defender displaced, the overcommitments / staggers / falls that followed,
//              drives that got somewhere, open shots and points after each move. A move is only credited
//              with what the window actually shows - performing it earns nothing.
import { wrap } from '../mathx.js';
import { footworkStep } from './footwork.js';

const WIN = 0.8;                          // s after a move starts that its effect is read over
const blank = () => ({
  t: 0, still: 0, moving: 0, dribT: 0, strongT: 0, weakT: 0, dist: 0, spSum: 0, maxSp: 0,
  dribbles: 0, poss: 0, switches: 0, moves: {}, combos: 0, comboOk: 0,
  grades: { clean: 0, rough: 0, scooped: 0, lost: 0 }, fumbles: 0, recovered: 0, lostWhy: {}, deflected: 0, stripped: 0, stolen: 0,
  dirChanges: 0, bursts: 0, hardStops: 0, paceChanges: 0,
  energy: 0, energyBy: {}, fresh: [0, 0], tired: [0, 0], weakFresh: [0, 0], weakTired: [0, 0],
  violations: {},
  est: { sepFt: 0, displacedFt: 0, overcommits: 0, staggers: 0, falls: 0, beaten: 0, drives: 0, drivesOk: 0, shotsAfter: 0, openAfter: 0, ptsAfter: {} },
  log: [],
});
export function hstatsOf(p) { return p.hstats || (p.hstats = blank()); }
export function hstatsReset(p) { p.hstats = blank(); p._hs = null; }
const row = (o, k) => (o[k] ||= { n: 0, ok: 0, fail: 0, lost: 0, sepFt: 0, shots: 0, pts: 0 });
const bump = (o, k, ok) => { const r = row(o, k); r.n++; if (ok === true) r.ok++; else if (ok === false) r.fail++; return r; };

// who is defending this handler, and where they're attacking (the game's hoop, else where they face)
function scene(world, p) {
  const m = world.matchOf ? world.matchOf(p) : world.match;
  let def = m ? (m.human === p ? m.opponent : m.opponent === p ? m.human : null) : null;
  if (!def) { let best = 15; for (const q of world.athletes) { if (q === p || (q.scene ?? null) !== (p.scene ?? null) || q.down) continue; const d = Math.hypot(q.pos.x - p.pos.x, q.pos.y - p.pos.y); if (d < best) { best = d; def = q; } } }
  const hoop = m?.hoop || null;
  return { def, hoop, live: !m || m.phase === 'live' || m.poss?.state === 'live' };
}
function frame(p, def, hoop) {
  const ax = hoop ? hoop.x - p.pos.x : Math.cos(p.bodyFacing), ay = hoop ? hoop.y - p.pos.y : Math.sin(p.bodyFacing), al = Math.hypot(ax, ay) || 1, u = { x: ax / al, y: ay / al };
  if (!def) return { u, gap: 99, ahead: 99, lat: 0 };
  const rx = def.pos.x - p.pos.x, ry = def.pos.y - p.pos.y;
  return { u, gap: Math.hypot(rx, ry), ahead: rx * u.x + ry * u.y, lat: rx * -u.y + ry * u.x };
}

export function handleEvent(world, e) {
  if (!e) return;
  if (e.k === 'violation' && e.by) { const s = hstatsOf(e.by); s.violations[e.kind] = (s.violations[e.kind] || 0) + 1; return; }
  if (e.k === 'touch' && e.holder && e.by !== e.holder) {
    const s = hstatsOf(e.holder), q = (e.holder._hs ||= {});
    if (e.kind === 'strip') { s.stripped++; s.stolen++; }
    else if (e.kind === 'poke' || e.kind === 'bobble' || e.kind === 'tip') { s.deflected++; q.touchT = e.t; }
    return;
  }
  if (e.k === 'judged' && e.by && e.rec && !e.rec.test) {
    const p = e.by, s = hstatsOf(p), q = p._hs; const mv = q?.lastMove;
    if (!mv || (world.time ?? 0) - mv.t0 > 2.5) return;
    const r = row(s.moves, mv.name);                           // (the move is counted when its window closes; this adds its shot)
    r.shots++; s.est.shotsAfter++;
    const pts = e.made ? (e.rec.pts || 2) : 0; r.pts += pts; s.est.ptsAfter[mv.name] = (s.est.ptsAfter[mv.name] || 0) + pts;
    if ((e.rec.coverage?.score || 0) < 0.05) s.est.openAfter++;
  }
}

// every 1/120 s substep
export function handleStep(world, h) {
  const now = world.time ?? 0;
  for (const p of world.athletes) {
    if (!p.ball && !p._hs) continue;
    const q = (p._hs ||= { had: false, mvRef: null, lastMove: null, open: null, B: null, hand: null, sT: 0, samp: [], tier: null, tierT: 0, lostT: null, drive: null, gRef: null, e0: null });
    const s = hstatsOf(p), sc = scene(world, p);
    footworkStep(world, p, h, sc.live);
    // a move's window closes: what did it do to the defender?
    if (q.open && (now - q.open.t0 >= WIN || !p.ball)) closeMove(s, q, p, sc, now);
    if (!p.ball) {
      if (q.had) { q.had = false; q.e0 = null; }
      if (q.drive) endDrive(s, q, false);
      continue;
    }
    // ---- possession
    if (!q.had) {
      q.had = true; q.B = p.dr.B; q.hand = p.dr.hand;
      if (q.lostT != null && now - q.lostT < 2) { s.recovered++; q.lostT = null; } else s.poss++;
      q.e0 = p.cond?.stats?.total ?? null;
    }
    const d = p.d, sp = Math.hypot(p.vel.x, p.vel.y), ph = p.dr.phase, dribbling = ph === 'hand' || ph === 'flight' || ph === 'carry';
    s.t += h; if (sp > 1.5) s.moving += h; else s.still += h;
    if (dribbling) {
      s.dribT += h; s.dist += sp * h; s.spSum += sp * h; s.maxSp = Math.max(s.maxSp, sp);
      if (p.dr.hand === d.hand) s.strongT += h; else s.weakT += h;
      if (p.dr.B && p.dr.B !== q.B && ph === 'flight') { s.dribbles++; q.B = p.dr.B; }
      if (p.dr.hand !== q.hand) { s.switches++; q.hand = p.dr.hand; }
    }
    // energy with the ball (the condition model's own accounting), by what the hands were doing
    const tot = p.cond?.stats?.total;
    if (tot != null && q.e0 != null) { const de = tot - q.e0; q.e0 = tot; if (de > 0 && !p.move?.shot) { s.energy += de; const k = p.move?.dribble ? p.move.name : dribbling ? 'dribble' : 'held'; s.energyBy[k] = (s.energyBy[k] || 0) + de; } }
    // graded catches (the dribble brain grades every move's catch from the physics) and losses
    const g = p.db?.lastGrade;
    if (g && g !== q.gRef) {
      q.gRef = g;
      const tired = (p.cond?.legs ?? 0) > 0.3, weak = p.dr.catchSide !== d.hand;
      const ok = g.g <= 2, cell = tired ? s.tired : s.fresh; cell[0]++; if (ok) cell[1]++;
      if (weak) { const w = tired ? s.weakTired : s.weakFresh; w[0]++; if (ok) w[1]++; }
      if (g.g <= 2) s.grades.clean++; else if (g.g <= 6) s.grades.rough++; else if (g.g === 7) { s.grades.scooped++; s.recovered++; } else {
        s.grades.lost++; s.fumbles++;
        const why = (g.why || 'lost').split(',')[0]; s.lostWhy[why] = (s.lostWhy[why] || 0) + 1;
        if (q.touchT != null && now - q.touchT < 0.6) s.stolen++;                   // (knocked loose by a hand: a steal suffered)
        q.lostT = now;
        if (q.open) { q.open.lost = true; closeMove(s, q, p, sc, now); }
      }
    }
    // ---- a dribble move starts (the brain's own record of what it did: names converted mid-ride are final)
    const mv = p.move?.dribble ? p.move : null;
    if (mv && mv !== q.mvRef) {
      q.mvRef = mv;
      if (q.open) closeMove(s, q, p, sc, now);
      const f = frame(p, sc.def, sc.hoop), chain = p.db?.chainLoad?.() ?? 1;
      q.open = { name: mv.name, src: mv.plan?.src, t0: now, gap0: f.gap, ahead0: f.ahead, lat0: f.lat, hits0: sc.def?.commit?.hits || 0, stumble: 0, down: false, def: sc.def, chain };
      if (chain === 2) s.combos++;
      q.lastMove = q.open;
    }
    if (q.open?.def) { q.open.stumble = Math.max(q.open.stumble, q.open.def.bal?.stumble || 0); if (q.open.def.down) q.open.down = true; }
    // ---- movement: direction changes, bursts, hard stops, changes of pace (sampled every 0.1 s)
    q.sT += h;
    if (q.sT >= 0.1) {
      q.sT = 0;
      const hd = Math.atan2(p.vel.y, p.vel.x), R = d.runSpeed || 20;
      q.samp.push({ t: now, sp, hd }); while (q.samp.length > 9) q.samp.shift();
      const a3 = q.samp[q.samp.length - 4];
      if (a3 && sp > 6 && a3.sp > 6 && Math.abs(wrap(hd - a3.hd)) > 0.87 && now - (q.dcT ?? -9) > 0.4) { s.dirChanges++; q.dcT = now; }
      const lo = Math.min(...q.samp.slice(-7).map((x) => x.sp)), hi = Math.max(...q.samp.slice(-8).map((x) => x.sp));
      if (sp > 0.75 * R && lo < 0.4 * R && now - (q.buT ?? -9) > 0.8) { s.bursts++; q.buT = now; }
      if (sp < 0.3 * R && hi > 0.7 * R && now - (q.hsT ?? -9) > 0.8) { s.hardStops++; q.hsT = now; }
      const T = d.tier || {}, tier = sp < (T.walk ?? 5) * 1.1 ? 0 : sp < (T.jog ?? 10) ? 1 : sp < (T.run ?? 15) ? 2 : 3;
      if (tier !== q.tier) { if (now - q.tierT > 0.4 && q.tier != null) s.paceChanges++; q.tier = tier; q.tierT = now; }
      // drives: hard at the rim with a defender near (estimated: did it get past him or to a shot near the rim?)
      if (sc.hoop) {
        const f = frame(p, sc.def, sc.hoop), toward = p.vel.x * f.u.x + p.vel.y * f.u.y;
        if (!q.drive && toward > 0.65 * R && f.gap < 8) { q.drive = { t0: now, ok: false }; s.est.drives++; }
        if (q.drive) { if (f.ahead < 0.6 || Math.hypot(sc.hoop.x - p.pos.x, sc.hoop.y - p.pos.y) < 8) q.drive.ok = true; if (toward < 0.35 * R) endDrive(s, q, q.drive.ok); }
      }
    }
  }
}
function endDrive(s, q, ok) { if (ok) s.est.drivesOk++; q.drive = null; }

function closeMove(s, q, p, sc, now) {
  const o = q.open; q.open = null;
  if (!o) return;
  const f = frame(p, o.def, sc.hoop);
  const hits = (o.def?.commit?.hits || 0) - o.hits0;
  const sep = o.def ? Math.max(0, f.gap - o.gap0) : 0, disp = o.def ? Math.abs(f.lat - o.lat0) : 0;
  const beaten = o.def && o.ahead0 >= 0.6 && f.ahead < 0.6;
  // (estimated: the defender's weight got turned around, he was knocked off balance or fell, he ended up behind,
  // or the space between them grew by a real step - anything less, and the move didn't do much)
  const ok = !o.lost && !!o.def && (hits > 0 || o.stumble > 0.35 || o.down || beaten || sep > 1.0);
  o.ok = ok;
  const r = bump(s.moves, o.name, o.lost ? undefined : ok); if (o.lost) r.lost++;
  r.sepFt += sep;
  s.est.sepFt += sep; s.est.displacedFt += disp;
  if (hits > 0) s.est.overcommits++;
  if (o.stumble > 0.5) s.est.staggers++;
  if (o.down) s.est.falls++;
  if (beaten) s.est.beaten++;
  if (o.chain >= 2 && ok) s.comboOk++;
  s.log.push({ t: +o.t0.toFixed(2), move: o.name, ok, sep: +sep.toFixed(2), disp: +disp.toFixed(2), hits, stumble: +o.stumble.toFixed(2), beaten: !!beaten, lost: !!o.lost });
  if (s.log.length > 200) s.log.shift();
}

// How exposed this handler's ball is to that defender right now, from the bodies (0 = tucked in or shielded
// behind the body, 1 = out away from the hips, on his side, inside his reach, in the air between hand and floor).
// The same reading the defense makes from what it sees (ai/defense/contain.js), made here from the truth.
const clamp01 = (x) => Math.max(0, Math.min(1, x));
export function ballExposure(p, def) {
  const b = p.ball; if (!b || !def) return 0;
  const hx = p.J?.hipC?.x ?? p.pos.x, hy = p.J?.hipC?.y ?? p.pos.y, out = Math.hypot(b.x - hx, b.y - hy);
  const dx = def.pos.x - p.pos.x, dy = def.pos.y - p.pos.y, dl = Math.hypot(dx, dy) || 1;
  const side = ((b.x - hx) * dx + (b.y - hy) * dy) / dl / Math.max(0.3, out);       // -1 behind the body .. +1 toward him
  const reach = (def.d.armLen ?? 2.4) + (def.d.shoulderHalf ?? 0.7) + 0.3, toDef = Math.hypot(b.x - def.pos.x, b.y - def.pos.y);
  return clamp01((out - 0.45) / 1.1) * (0.25 + 0.75 * clamp01(0.5 + 0.5 * side)) * clamp01((reach + 0.8 - toDef) / 1.6) * (p.dr.phase === 'flight' ? 1 : 0.7);
}

// The athlete's dribble package, read from the capabilities (data-driven: profiles change it, nothing is listed
// by hand): which moves are practiced (and which are only physically possible), the favourite, the preferred
// transfer / hesitation / escape, how far they chain, which way they like to drive, height and rhythm.
const MOVES = ['crossover', 'betweenLegs', 'behindBack', 'spin', 'hesitation', 'inout', 'retreat'];
export function handlingPackage(p) {
  const d = p.d, M = d.moves || {}, sk = (n) => M[n]?.skill ?? 0.6, cf = (n) => M[n]?.comfort ?? 0.85;
  const best = (ns) => ns.slice().sort((a, b) => cf(b) * (0.5 + sk(b)) - cf(a) * (0.5 + sk(a)))[0];
  const practiced = MOVES.filter((n) => sk(n) >= 0.55), weak = d.weakHand ?? 0.5, dom = d.hand > 0 ? 'right' : 'left';
  const H = d.style?.height ?? 0;
  return {
    practiced, onlyPossible: MOVES.filter((n) => sk(n) < 0.55), favourite: best(MOVES), transfer: best(['crossover', 'betweenLegs', 'behindBack']), hesitation: best(['hesitation', 'inout']), escape: best(['retreat', 'spin']),
    weak, driveSide: weak < 0.4 ? 'mostly ' + dom : weak > 0.75 ? 'either way' : 'prefers ' + dom,
    combos: (d.comboK ?? 1) < 0.8 ? 'chains freely' : (d.comboK ?? 1) < 1.25 ? 'a few links' : 'one at a time',
    height: H < -0.3 ? 'low' : H > 0.3 ? 'high' : 'medium', rhythmS: d.livePeriod ?? 0.27, flair: d.style?.flair ?? 0, complexity: clamp01(0.5 + 0.5 * (1 - (d.comboK ?? 1)) + 0.3 * (d.style?.flair ?? 0)),
  };
}

export function hstatsSummary(p) {
  const s = hstatsOf(p), pct = (a, b) => (b ? +(100 * a / b).toFixed(1) : null), r1 = (x) => +x.toFixed(1), r2 = (x) => +x.toFixed(2);
  const moves = Object.fromEntries(Object.entries(s.moves).map(([k, r]) => [k, { n: r.n, ok: r.ok, fail: r.fail, lost: r.lost, sepFt: r2(r.sepFt), shots: r.shots, pts: r.pts }]));
  const nMoves = Object.values(s.moves).reduce((a, r) => a + r.n, 0), okMoves = Object.values(s.moves).reduce((a, r) => a + r.ok, 0);
  return {
    observed: {
      secs: r1(s.t), stillSecs: r1(s.still), movingSecs: r1(s.moving), dribbles: s.dribbles, possessions: s.poss, switches: s.switches, moves: nMoves, combos: s.combos,
      grades: { ...s.grades }, fumbles: s.fumbles, recovered: s.recovered, lostWhy: { ...s.lostWhy }, deflectedOff: s.deflected, stripped: s.stripped, stealsSuffered: s.stolen,
      distFt: r1(s.dist), maxSpeed: r1(s.maxSp), avgSpeed: s.dribT ? r1(s.spSum / s.dribT) : 0, dirChanges: s.dirChanges, bursts: s.bursts, hardStops: s.hardStops, paceChanges: s.paceChanges,
      energy: r2(s.energy), energyBy: Object.fromEntries(Object.entries(s.energyBy).map(([k, v]) => [k, r2(v)])), violations: { ...s.violations },
    },
    derived: {
      dribblesPerPoss: s.poss ? r1(s.dribbles / s.poss) : null, weakHandPct: pct(s.weakT, s.strongT + s.weakT), cleanCatchPct: pct(s.grades.clean, s.grades.clean + s.grades.rough + s.grades.scooped + s.grades.lost),
      cleanFresh: pct(s.fresh[1], s.fresh[0]), cleanTired: pct(s.tired[1], s.tired[0]), weakCleanFresh: pct(s.weakFresh[1], s.weakFresh[0]), weakCleanTired: pct(s.weakTired[1], s.weakTired[0]),
      energyPerMin: s.t ? r2(s.energy / (s.t / 60)) : null,
    },
    estimated: {
      movesWorked: pct(okMoves, nMoves), byMove: moves, sepFt: r1(s.est.sepFt), displacedFt: r1(s.est.displacedFt), overcommitsInduced: s.est.overcommits, staggers: s.est.staggers, falls: s.est.falls,
      defenderBeaten: s.est.beaten, drives: s.est.drives, drivesOk: s.est.drivesOk, shotsAfterMoves: s.est.shotsAfter, openShotsAfterMoves: s.est.openAfter, ptsAfter: { ...s.est.ptsAfter }, combosOk: s.comboOk,
    },
  };
}
