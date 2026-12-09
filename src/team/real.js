// Real teams from their season's numbers (nba-05, spec 05 sections 36-38): the 2015-16 Warriors and Cavaliers, as
// they lined up in the 2016 Finals Game 7 (team/data/finals2016.js, every number cited there).
//
// A player is the archetype of his listed position (team/roster.js ARCH), at his real height and weight, and every
// rating his numbers speak to is moved by them - the rest (foot speed, the handle's moves, on-ball defense beyond
// steals and blocks) stays the position's, with age taking a little off the athletic ones past 30:
//   shooting    3P% and the two-point % against the 2015-16 league average, regressed toward the position by the
//               sample (few attempts say little); free throws through the measured free-throw curve
//               (TT.ftBattery: rating -> make %), regressed toward the league's 75.7%
//   the rest    rebounds, assists, steals, blocks per 36 minutes against the league's per-36 average
//   tendencies  what he takes: threes per shot (3PAr), free throws per shot (getting to the rim, drawing contact),
//               usage (shots, free throws, turnovers per minute), assists, offensive rebounds
//   the team    the coach's pace, threes, ball movement and crash from the team's own season numbers
// Each stat-to-rating step is z = (his rate - league rate) / spread, rating = archetype + 12 x z (x the sample's
// weight for percentages). The league rates are cited; the spreads (how much rotation players differ, one standard
// deviation) are MY ASSUMPTIONS, not sourced - they set how far apart players end up, and are listed in SPREAD.
import { GSW, CLE, GAME7, LEAGUE2016 } from './data/finals2016.js';
import { ARCH } from './roster.js';

const cl = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x));
const inches = (ht) => { const [f, i] = ht.split('-').map(Number); return f * 12 + i; };
const L = LEAGUE2016.perGame, P36 = (k) => (L[k] * 36) / L.mp;       // the league's per-36 rate per player
// (assumed, see above) one standard deviation among rotation players
export const SPREAD = { tpPct: 0.035, twoPct: 0.05, orb: 1.3, drb: 2.2, ast: 2.2, stl: 0.45, blk: 0.7, usg: 4.5 };
const PRIOR = { tpa: 120, twoPa: 200, fta: 60 };                       // (attempts worth of the prior when regressing)
// the free-throw curve measured with TT.ftBattery (FT_CAL sig 0.7, ~60 shots each): rating -> make %
export const FT_CURVE = [[30, 0.426], [45, 0.633], [60, 0.689], [75, 0.885], [90, 0.95]];
function ftRating(pct) {
  const C = FT_CURVE;
  if (pct <= C[0][1]) return C[0][0];
  for (let i = 1; i < C.length; i++) if (pct <= C[i][1]) return C[i - 1][0] + (C[i][0] - C[i - 1][0]) * (pct - C[i - 1][1]) / (C[i][1] - C[i - 1][1]);
  return Math.min(99, C[C.length - 1][0] + (pct - C[C.length - 1][1]) * 300);
}
const R = (x) => Math.round(cl(x, 20, 99));

// one player: profile attrs (the athlete's ratings, 0-99) and tendencies, with the reasons
export function realPlayer(row, pos, { born = row.born, on = '2016-06-19' } = {}) {
  const A = { ...ARCH[pos] }, why = {};
  A.heightIn = inches(row.ht); A.weightLb = row.wt;
  const n = (k) => row[k] * row.g;                                     // (season totals from per-game x games)
  const p36 = (k) => (row[k] * 36) / Math.max(1, row.mp);
  // shooting
  // (the percentage regressed toward the league's by the sample; how much he is a shooter at all - and so how much
  // that percentage replaces his position's rating - by his volume: 2.5 threes per 36 minutes or more is a shooter)
  const tpa = n('tpa'), tpPct = tpa > 0 ? row.tp / row.tpa : L.tpPct, shrunk = (tpa * tpPct + PRIOR.tpa * L.tpPct) / (tpa + PRIOR.tpa), vol = Math.min(1, p36('tpa') / 2.5);
  A.shotThree = R((1 - vol) * (ARCH[pos].shotThree ?? 60) + vol * (60 + 12 * (shrunk - L.tpPct) / SPREAD.tpPct)); why.shotThree = `3P ${(tpPct * 100).toFixed(1)}% on ${Math.round(tpa)} (regressed ${(shrunk * 100).toFixed(1)}%, a shooter by volume ${vol.toFixed(2)})`;
  const twoPa = n('fga') - n('tpa'), twoPct = twoPa > 0 ? (row.fg - row.tp) / (row.fga - row.tpa) : L.twoPct, w2 = twoPa / (twoPa + PRIOR.twoPa), z2 = w2 * (twoPct - L.twoPct) / SPREAD.twoPct;
  for (const [k, f] of [['layup', 10], ['shotClose', 10], ['shotMid', 6]]) A[k] = R((A[k] ?? 60) + f * z2);
  why.twos = `2P ${(twoPct * 100).toFixed(1)}% on ${Math.round(twoPa)}`;
  const fta = n('fta'), ftPct = fta > 0 ? (row.ft / row.fta) : L.ftPct, ftR = (fta * ftPct + PRIOR.fta * L.ftPct) / (fta + PRIOR.fta);
  A.freeThrow = R(ftRating(ftR)); why.freeThrow = `FT ${(ftPct * 100).toFixed(1)}% on ${Math.round(fta)} (regressed ${(ftR * 100).toFixed(1)}%)`;
  // rebounds, passing, steals, blocks (per 36 against the league's per-36)
  const z = (k) => (p36(k) - P36(k)) / SPREAD[k];
  A.offRebound = R((A.offRebound ?? 60) + 12 * z('orb')); A.rebound = R((A.rebound ?? 60) + 12 * z('drb')); A.boxOut = R((A.boxOut ?? 60) + 6 * z('drb'));
  A.passVision = R((A.passVision ?? 60) + 12 * z('ast')); A.passAccuracy = R((A.passAccuracy ?? 60) + 8 * z('ast'));
  A.steal = R((A.steal ?? 60) + 12 * z('stl')); A.block = R((A.block ?? 60) + 12 * z('blk'));
  // age: a little off the athletic ratings past 30
  const age = (new Date(on) - new Date(born)) / (365.25 * 864e5), old = Math.max(0, age - 30);
  for (const k of ['speed', 'accel', 'vertical', 'agility']) if (A[k] != null) A[k] = R(A[k] - 1.5 * old);
  // tendencies (0..1), from what he took
  const fga = Math.max(0.1, row.fga), tpar = row.tpa / fga, ftr = row.fta / fga;
  const usg = ((row.fga + 0.44 * row.fta + row.tov) * 36) / Math.max(1, row.mp), lUsg = ((L.fga + 0.44 * L.fta + L.tov) * 36) / L.mp, zU = (usg - lUsg) / SPREAD.usg;
  const big = pos === 'C' || pos === 'PF';
  A.tendencies = {
    three: cl(0.1 + 1.5 * tpar), mid: cl(0.45 - 0.6 * tpar + 0.1 * zU),
    drive: cl((big ? 0.05 : 0.15) + 1.2 * ftr + 0.08 * zU), rim: cl(0.25 + 0.8 * ftr + (big ? 0.2 : 0)), post: big ? cl(0.15 + 0.5 * ftr - 0.6 * tpar) : 0.05,
    iso: cl(0.3 + 0.15 * zU), pnr: cl((big ? 0.25 : 0.35) + 0.12 * zU), pass: cl(0.5 + 0.12 * z('ast')), crash: cl(0.4 + 0.15 * z('orb')),
    // (calibration: how much of the team's offense goes through him - his shots, free throws and turnovers per minute
    // against the league's; the offense reads it: team/brain.js shotBar and bestPass)
    usage: cl(0.5 + 0.18 * zU),
  };
  why.usage = `${usg.toFixed(1)} per 36 (league ${lUsg.toFixed(1)})`; why.age = +age.toFixed(1);
  return { attrs: A, why };
}

// the coach's philosophy from the team's season (cited team numbers; the pick-and-roll coverage is MY CHOICE, not
// sourced: Golden State switches, Cleveland drops)
function coachOf(T, key) {
  const lg = LEAGUE2016, tm = lg.teams[key], astRate = T.totals.ast / T.totals.fg, lAst = lg.perGame.ast / lg.perGame.fg;
  return {
    pace: +(tm.pace / lg.advanced.pace).toFixed(3), patience: +(lg.advanced.pace / tm.pace).toFixed(3),
    threes: +cl((tm.tpar - 0.2) / 0.25).toFixed(2), ballMove: +cl(0.5 + 2 * (astRate - lAst)).toFixed(2), crash: +cl(0.5 + (tm.orbPct - lg.advanced.orbPct) / 10).toFixed(2),
    defense: 'man', help: 0.6, pnrD: key === 'GSW' ? 'switch' : 'drop',
  };
}

// the Game 7 teams: the five who started (the box score lists them first) and the bench in the order they played,
// then the ones who didn't play; each player's minutes in that game are his target (the coach plays to them)
const G7_POS = {
  GSW: { 'Stephen Curry': 'PG', 'Klay Thompson': 'SG', 'Harrison Barnes': 'SF', 'Draymond Green': 'PF', 'Festus Ezeli': 'C', 'Andre Iguodala': 'SF', 'Shaun Livingston': 'PG', 'Anderson Varejao': 'C', 'Marreese Speights': 'C', 'Leandro Barbosa': 'SG', 'Ian Clark': 'SG', 'James Michael McAdoo': 'PF', 'Brandon Rush': 'SG' },
  CLE: { 'Kyrie Irving': 'PG', 'J.R. Smith': 'SG', 'LeBron James': 'SF', 'Kevin Love': 'PF', 'Tristan Thompson': 'C', 'Richard Jefferson': 'SF', 'Iman Shumpert': 'SG', 'Mo Williams': 'PG', 'Matthew Dellavedova': 'PG', 'Channing Frye': 'C', 'James Jones': 'SF', 'Timofey Mozgov': 'C' },
};
const STARTERS = { GSW: ['Stephen Curry', 'Klay Thompson', 'Harrison Barnes', 'Draymond Green', 'Festus Ezeli'], CLE: ['Kyrie Irving', 'J.R. Smith', 'LeBron James', 'Kevin Love', 'Tristan Thompson'] };
const mins = (s) => { const [m, sec] = String(s).split(':').map(Number); return m + (sec || 0) / 60; };
export function game7Teams() {
  const build = (T, key, look) => {
    const played = GAME7[key], order = [...STARTERS[key], ...played.map((p) => p.name).filter((nm) => !STARTERS[key].includes(nm)), ...Object.keys(G7_POS[key]).filter((nm) => !played.some((p) => p.name === nm))];
    const players = order.map((nm, i) => {
      const row = T.players.find((p) => p.name === nm), pos = G7_POS[key][nm], g7 = played.find((p) => p.name === nm);
      const { attrs, why } = realPlayer(row, pos);
      return { id: `${T.id}-${row.num}-${i}`, name: nm.split(' ').slice(-1)[0], full: nm, pos, num: row.num, attrs, why, minutes: g7 ? +mins(g7.mp).toFixed(1) : 0 };
    });
    return { id: T.id, name: T.name, abbr: key, look, coach: coachOf(T, key), players, source: 'team/data/finals2016.js' };
  };
  // (team colours as a tint on the shared kit: wine and blue)
  return [build(CLE, 'CLE', { tint: '#6f263d', tintK: 0.5 }), build(GSW, 'GSW', { tint: '#1d428a', tintK: 0.5 })];
}
