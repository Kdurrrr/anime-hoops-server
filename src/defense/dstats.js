// Defensive statistics (realism-02, spec 02 section 33): every number here comes from something that
// happened in the simulation - an event on the world's bus or a measured position - never estimated
// into existence. Observed events and estimates are kept apart:
//   observed   steals, blocks, deflections, strips, defensive rebounds, loose-ball recoveries, fouls,
//              steal attempts (a reach that started) and how each ended, block attempts (a defensive
//              takeoff at a shot), contests (the coverage the shot controller measured at the release),
//              points allowed while guarding the scorer, box-outs started
//   estimated  times beaten (the handler got closer to the rim than me along their line, while driving),
//              recoveries (back in front within 2.5 s), positioning quality (how often I'm in the lane
//              between the handler and the rim, at a sane gap), unnecessary gambles (a reach that touched
//              nothing and got me beaten within 1.5 s)
// A steal is credited only when the possession really changed (possession.js 'steal'); a deflection the
// offense recovered stays a deflection. A block is a touch on a shot on its way up (contact/hands.js).
const blank = () => ({
  steals: 0, stealAttempts: 0, stealTouched: 0, stealEmpty: 0, deflections: 0, strips: 0, slaps: 0, blocks: 0, blockAttempts: 0, goaltends: 0,
  defRebounds: 0, offRebounds: 0, recoveries: 0, fouls: 0, reachIns: 0, contests: 0, contestSum: 0, strongContests: 0,
  oppShots: 0, oppMade: 0, oppContestedShots: 0, oppContestedMade: 0, pointsAllowed: 0, turnoversForced: 0,
  boxOuts: 0, est: { beaten: 0, recovered: 0, posSamples: 0, posGood: 0, gambles: 0 },
});
export function dstatsOf(p) { return p.dstats || (p.dstats = blank()); }
export function dstatsReset(p) { p.dstats = blank(); p._dsx = null; }

const matchOf = (w, p) => (w.matchOf ? w.matchOf(p) : w.match);
const otherOf = (m, p) => (m?.other ? m.other(p) : null);

// one event from the world's bus (game/world.js forwards every push here)
export function defenseEvent(world, e) {
  if (!e || !e.k) return;
  const now = world.time;
  if (e.k === 'defMove' && e.name === 'swipe' && e.by) {
    const s = dstatsOf(e.by); s.stealAttempts++;
    (e.by._dsx ||= {}).swipe = { t: now, touched: false };
  } else if (e.k === 'touch' && e.by) {
    const s = dstatsOf(e.by), sw = e.by._dsx?.swipe;
    if (sw && now - sw.t < 0.45 && !sw.touched && e.kind !== 'brush') { sw.touched = true; s.stealTouched++; }
    if (e.kind === 'block') s.blocks++;
    else if (e.kind === 'goaltend' || e.kind === 'interference') s.goaltends++;
    else if (e.kind === 'strip') { s.strips++; s.deflections++; }
    else if (e.kind === 'slap') s.slaps++;
    else if ((e.kind === 'poke' || e.kind === 'bobble' || e.kind === 'tip' || e.kind === 'deflect') && e.holder && e.holder !== e.by) s.deflections++;
    if (e.kind !== 'brush') (e.by._dsx ||= {}).lastTouch = now;
  } else if (e.k === 'possession' && e.off) {
    const s = dstatsOf(e.off);
    if (e.why === 'steal') { s.steals++; s.recoveries++; const m = matchOf(world, e.off), v = otherOf(m, e.off); if (v) dstatsOf(v).turnovers = (dstatsOf(v).turnovers || 0) + 1; }
    else if (e.why === 'defensive rebound') s.defRebounds++;
    else if (e.why === 'offensive rebound') s.offRebounds++;
    else if (e.why === 'recovered') s.recoveries++;
  } else if (e.k === 'foul' && e.by) dstatsOf(e.by).fouls++;
  else if (e.k === 'reachIn' && e.by) dstatsOf(e.by).reachIns++;
  else if (e.k === 'takeoff' && e.by) {
    // a defender leaving the floor at a shot (or at a shot motion) near them: a block attempt
    const m = matchOf(world, e.by), opp = otherOf(m, e.by);
    if (m?.poss && opp && m.poss.role(e.by) === 'defense' && !e.by.ball) {
      const near = Math.hypot(opp.pos.x - e.by.pos.x, opp.pos.y - e.by.pos.y) < 9;
      if (near && (opp.move?.shot || (!opp.grounded && opp.ball) || m.poss.state === 'shot')) dstatsOf(e.by).blockAttempts++;
    }
  } else if (e.k === 'judged' && e.rec && e.by) {
    // the shot's own record of how contested it was at the release (shoot/controller.js -> coverage)
    const m = matchOf(world, e.by), d = otherOf(m, e.by); if (!d || !m?.isIn?.(d)) return;
    const s = dstatsOf(d), c = e.rec.coverage?.score || 0;
    s.oppShots++; if (e.made) s.oppMade++;
    if (c > 0.02) { s.contests++; s.contestSum += c; s.oppContestedShots++; if (e.made) s.oppContestedMade++; if (c > 0.25) s.strongContests++; }
  }
}

// once per substep (game/world.js): the estimated, geometric part, for whoever is guarding the ball
export function defenseStep(world, h) {
  const m = world.match; if (!m?.poss || !m.hoop) return;
  // points allowed: what actually went on the scoreboard, credited to whoever was defending the scorer
  const sc = m.score, last = (m._dsScore ||= { human: sc.human, ai: sc.ai });
  for (const [k, who] of [['human', m.human], ['ai', m.opponent]]) {
    const dlt = sc[k] - last[k]; if (dlt > 0 && who) { const d = otherOf(m, who); if (d) dstatsOf(d).pointsAllowed += dlt; }
    last[k] = sc[k];
  }
  if (m.poss.state !== 'live') return;
  for (const p of m.players || []) {
    if (p.ball || m.poss.role(p) !== 'defense') continue;
    const o = otherOf(m, p); if (!o?.ball) continue;
    const x = (p._dsx ||= {}), s = dstatsOf(p), hp = m.hoop;
    const ux = hp.x - o.pos.x, uy = hp.y - o.pos.y, L = Math.hypot(ux, uy) || 1;
    const ahead = ((p.pos.x - o.pos.x) * ux + (p.pos.y - o.pos.y) * uy) / L;     // >0: I'm between them and the rim
    const lat = Math.abs(((p.pos.x - o.pos.x) * -uy + (p.pos.y - o.pos.y) * ux) / L);
    const sp = Math.hypot(o.vel.x, o.vel.y), toward = (o.vel.x * ux + o.vel.y * uy) / L / Math.max(1, sp);
    x.posT = (x.posT || 0) + h;
    if (x.posT >= 0.25) { x.posT = 0; s.est.posSamples++; if (ahead > 0.8 && ahead < 8 && lat < 2.5) s.est.posGood++; }
    if (!x.beaten && ahead < -0.6 && sp > 5 && toward > 0.4) {
      x.beaten = world.time; s.est.beaten++;
      if (x.swipe && !x.swipe.touched && world.time - x.swipe.t < 1.5) { s.est.gambles++; s.stealEmpty++; x.swipe.counted = true; }
    } else if (x.beaten && ahead > 0.8 && lat < 2.5) { if (world.time - x.beaten < 2.5) s.est.recovered++; x.beaten = 0; }
    else if (x.beaten && world.time - x.beaten > 4) x.beaten = 0;
    if (x.swipe && !x.swipe.touched && !x.swipe.counted && world.time - x.swipe.t > 0.45) { s.stealEmpty++; x.swipe.counted = true; }
    if (p.input?.def?.boxOut && !x.boxing) { s.boxOuts++; x.boxing = true; } else if (!p.input?.def?.boxOut) x.boxing = false;
  }
}

// a readable summary (the inspector, the tests, the report)
export function dstatsSummary(p) {
  const s = dstatsOf(p), E = s.est;
  const pct = (a, b) => (b ? +(100 * a / b).toFixed(1) : null);
  return {
    steals: s.steals, stealAttempts: s.stealAttempts, stealTouchPct: pct(s.stealTouched, s.stealAttempts), deflections: s.deflections, strips: s.strips, blocks: s.blocks, blockAttempts: s.blockAttempts,
    defRebounds: s.defRebounds, recoveries: s.recoveries, fouls: s.fouls, contests: s.contests, avgContest: s.contests ? +(s.contestSum / s.contests).toFixed(2) : 0, strongContests: s.strongContests,
    oppFG: pct(s.oppMade, s.oppShots), oppContestedFG: pct(s.oppContestedMade, s.oppContestedShots), pointsAllowed: s.pointsAllowed, boxOuts: s.boxOuts,
    estimated: { beaten: E.beaten, recovered: E.recovered, positionedPct: pct(E.posGood, E.posSamples), gambles: E.gambles },
  };
}
