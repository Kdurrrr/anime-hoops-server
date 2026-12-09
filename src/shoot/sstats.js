// Scoring statistics and the shot chart (realism-03, spec 03 sections 46-47). Every entry is a real shot
// that was released and judged (world 'judged' events, forwarded by game/world.js), carrying what the shot
// controller recorded at the release: where it was taken from, the technique and family, 2 or 3 (from the
// takeoff, feet behind the line), the release height, the contest coverage, the power the body had vs what
// the shot needed, how tired the legs were, how fast the shooter was moving. Points come from the
// scoreboard (a make that didn't count isn't points). Nothing here is generated apart from play.
//   observed   attempts / makes by category, technique and family, 3PA/3PM, release heights, distances,
//              open vs contested, dunks and layups, fatigue split, weak-hand vs strong-hand, heaves
//   derived    FG%, eFG% ((FGM + 0.5 3PM) / FGA), points per shot; TS% needs free throws (none yet)
const blank = () => ({ fga: 0, fgm: 0, tpa: 0, tpm: 0, pts: 0, byCat: {}, byTech: {}, byFamily: {}, open: [0, 0], contested: [0, 0], fresh: [0, 0], tired: [0, 0], strong: [0, 0], weak: [0, 0], relZ: 0, dist: 0, maxD: 0, maxDMade: 0, heaves: 0, short: 0, chart: [] });
export function sstatsOf(p) { return p.sstats || (p.sstats = blank()); }
export function sstatsReset(p) { p.sstats = blank(); }
const bump = (o, k, made) => { const r = (o[k] ||= [0, 0]); r[0]++; if (made) r[1]++; };

export function scoringEvent(world, e) {
  if (e?.k !== 'judged' || !e.rec || !e.by || e.rec.test) return;
  const p = e.by, r = e.rec, s = sstatsOf(p), made = !!e.made;
  const family = r.family || (r.dunk || r.cat === 'dunk' ? 'dunk' : r.cat === 'layup' ? 'layup' : 'jumper');
  const D = r.D ?? 0, c = r.coverage?.score || 0, legs = p.cond?.legs ?? 0;
  s.fga++; if (made) s.fgm++;
  if (r.pts === 3) { s.tpa++; if (made) s.tpm++; }
  bump(s.byCat, r.cat || '-', made); bump(s.byTech, r.tech || '-', made); bump(s.byFamily, family, made);
  const sp = c > 0.05 ? s.contested : s.open; sp[0]++; if (made) sp[1]++;
  const fs = legs > 0.3 || (p.cond?.look?.stage ?? 0) >= 3 ? s.tired : s.fresh; fs[0]++; if (made) fs[1]++;
  const hs = r.hand && p.d && ((r.hand === 'R') === (p.d.hand > 0)) ? s.strong : s.weak; hs[0]++; if (made) hs[1]++;
  s.relZ += r.relZ || 0; s.dist += D; s.maxD = Math.max(s.maxD, D); if (made) s.maxDMade = Math.max(s.maxDMade, D);
  if (r.power?.mode === 'heave' || r.power?.mode === 'short') s.heaves++;
  if (!made && e.o?.kind && /short|air/.test(e.o.kind)) s.short++;
  s.chart.push({ x: r.fromXY?.x ?? r.from?.x, y: r.fromXY?.y ?? r.from?.y, D, cat: r.cat, tech: r.tech, family, pts: r.pts, made, contest: +c.toFixed(2), legs: +legs.toFixed(2), relZ: r.relZ, power: r.power?.mode || 'normal', t: +(world.time || 0).toFixed(1) });
  if (s.chart.length > 500) s.chart.shift();
}
// points actually scored (the scoreboard), per frame
export function scoringStep(world) {
  const m = world.match; if (!m?.score) return;
  const last = (m._ssScore ||= { human: m.score.human, ai: m.score.ai });
  for (const [k, who] of [['human', m.human], ['ai', m.opponent]]) { const dlt = m.score[k] - last[k]; if (dlt > 0 && who) sstatsOf(who).pts += dlt; last[k] = m.score[k]; }
}

export function sstatsSummary(p) {
  const s = sstatsOf(p), pct = (a, b) => (b ? +(100 * a / b).toFixed(1) : null), pr = (r) => (r ? `${r[1]}/${r[0]}` : '0/0');
  return {
    fg: pr([s.fga, s.fgm]), fgPct: pct(s.fgm, s.fga), three: pr([s.tpa, s.tpm]), threePct: pct(s.tpm, s.tpa), efg: pct(s.fgm + 0.5 * s.tpm, s.fga), pts: s.pts, pps: s.fga ? +(s.pts / s.fga).toFixed(2) : null,
    byCat: Object.fromEntries(Object.entries(s.byCat).map(([k, r]) => [k, pr(r)])), byFamily: Object.fromEntries(Object.entries(s.byFamily).map(([k, r]) => [k, pr(r)])), byTech: Object.fromEntries(Object.entries(s.byTech).map(([k, r]) => [k, pr(r)])),
    open: pr(s.open), contested: pr(s.contested), fresh: pr(s.fresh), tired: pr(s.tired), strongHand: pr(s.strong), weakHand: pr(s.weak),
    avgRelease: s.fga ? +(s.relZ / s.fga).toFixed(2) : null, avgDist: s.fga ? +(s.dist / s.fga).toFixed(1) : null, maxDist: +s.maxD.toFixed(1), maxDistMade: +s.maxDMade.toFixed(1), heaves: s.heaves,
  };
}
