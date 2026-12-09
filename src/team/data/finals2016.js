// Real data for the first real matchup (nba-05, spec 05): the 2015-16 Golden State Warriors and Cleveland Cavaliers.
// Copied from the public pages below on 2026-11-28 (fetched and transcribed by an automated reader; nothing here is
// estimated). Per-game regular-season numbers: G, GS, MP, FG, FGA, 3P, 3PA, FT, FTA, ORB, DRB, AST, STL, BLK, TOV, PF,
// PTS. Players with fewer than 10 games are left out (Kevon Looney 5 G, Joe Harris 5 G, Dahntay Jones 1 G).
//   https://www.basketball-reference.com/teams/GSW/2016.html
//   https://www.basketball-reference.com/teams/CLE/2016.html
//   https://www.basketball-reference.com/boxscores/201606190GSW.html   (2016 Finals Game 7, CLE 93 at GSW 89)
// Caveat from the reader: in the Game 7 box score the fetched text dropped blank cells, so for eight rows (marked
// `placed: true`) values were placed by reconciling them with the row totals; the team totals reconcile. Check those
// rows against the page before relying on them. Anderson Varejao appears on both rosters (traded mid-season).
export const SOURCES = [
  'https://www.basketball-reference.com/teams/GSW/2016.html',
  'https://www.basketball-reference.com/teams/CLE/2016.html',
  'https://www.basketball-reference.com/boxscores/201606190GSW.html',
  'https://www.basketball-reference.com/leagues/NBA_2016.html',
];
// The 2015-16 league average (per team, per game, from the season summary page above): the reference every
// measurement is compared with. (The page's Advanced league-average row has no blank cells, so its columns were
// mapped by position; the values below are the labelled ones.)
export const LEAGUE2016 = {
  perGame: { mp: 241.8, fg: 38.2, fga: 84.6, fgPct: 0.452, tp: 8.5, tpa: 24.1, tpPct: 0.354, twoPct: 0.491, ft: 17.7, fta: 23.4, ftPct: 0.757, orb: 10.4, drb: 33.3, ast: 22.3, stl: 7.8, blk: 5.0, tov: 14.4, pf: 20.3, pts: 102.7 },
  advanced: { pace: 95.8, ortg: 106.4, ftr: 0.276, tpar: 0.285, ts: 0.541, efg: 0.502, tovPct: 13.2, orbPct: 23.8, ftPerFga: 0.209 },
  // share of field-goal attempts and FG% by distance (ft): 0-3, 3-10, 10-16, 16 to the arc, threes
  byDistance: { share: { rim: 0.293, short: 0.158, mid: 0.103, long: 0.162, three: 0.285 }, fgPct: { rim: 0.624, short: 0.396, mid: 0.405, long: 0.398, three: 0.354 } },
  teams: {
    GSW: { pace: 99.3, ortg: 114.5, drtg: 103.8, ftr: 0.250, tpar: 0.362, ts: 0.593, efg: 0.563, tovPct: 13.5, orbPct: 23.5, ftPerFga: 0.191, oppEfg: 0.479, oppTovPct: 12.6, drbPct: 76.0, share: { rim: 0.301, short: 0.125, mid: 0.093, long: 0.119, three: 0.362 }, fgPct: { rim: 0.660, short: 0.362, mid: 0.422, long: 0.452, three: 0.416 } },
    CLE: { pace: 93.3, ortg: 110.9, drtg: 104.5, ftr: 0.259, tpar: 0.352, ts: 0.558, efg: 0.524, tovPct: 12.7, orbPct: 25.1, ftPerFga: 0.194, oppEfg: 0.496, oppTovPct: 12.6, drbPct: 78.5, share: { rim: 0.280, short: 0.149, mid: 0.095, long: 0.125, three: 0.352 }, fgPct: { rim: 0.658, short: 0.391, mid: 0.378, long: 0.438, three: 0.362 } },
  },
};
const K = ['g', 'gs', 'mp', 'fg', 'fga', 'tp', 'tpa', 'ft', 'fta', 'orb', 'drb', 'ast', 'stl', 'blk', 'tov', 'pf', 'pts'];
const row = (name, num, pos, ht, wt, born, v) => ({ name, num, pos, ht, wt, born, ...Object.fromEntries(K.map((k, i) => [k, v[i]])) });

export const GSW = {
  id: 'gsw2016', name: 'Golden State Warriors', season: '2015-16', pace: 99.3, ortg: 114.5, drtg: 103.8, ptsPerGame: 114.9, oppPtsPerGame: 104.1,
  players: [
    row('Draymond Green', 23, 'PF', '6-6', 235, '1990-03-04', [81, 81, 34.7, 5.0, 10.1, 1.2, 3.2, 2.8, 4.1, 1.7, 7.8, 7.4, 1.5, 1.4, 3.2, 3.0, 14.0]),
    row('Stephen Curry', 30, 'PG', '6-2', 200, '1988-03-14', [79, 79, 34.2, 10.2, 20.2, 5.1, 11.2, 4.6, 5.1, 0.9, 4.6, 6.7, 2.1, 0.2, 3.3, 2.0, 30.1]),
    row('Klay Thompson', 11, 'SG', '6-5', 200, '1990-02-08', [80, 80, 33.3, 8.1, 17.3, 3.5, 8.1, 2.4, 2.8, 0.4, 3.4, 2.1, 0.8, 0.6, 1.7, 1.9, 22.1]),
    row('Harrison Barnes', 40, 'SF', '6-7', 225, '1992-05-30', [66, 59, 30.9, 4.5, 9.6, 1.2, 3.2, 1.5, 2.0, 1.2, 3.8, 1.8, 0.6, 0.2, 0.9, 2.1, 11.7]),
    row('Andre Iguodala', 9, 'SF', '6-6', 215, '1984-01-28', [65, 1, 26.6, 2.7, 5.7, 0.8, 2.4, 0.8, 1.3, 0.8, 3.2, 3.4, 1.1, 0.3, 1.2, 1.6, 7.0]),
    row('Andrew Bogut', 12, 'C', '7-0', 260, '1984-11-28', [70, 66, 20.7, 2.5, 4.0, 0.0, 0.0, 0.3, 0.7, 1.7, 5.3, 2.3, 0.5, 1.6, 1.2, 3.2, 5.4]),
    row('Shaun Livingston', 34, 'PG', '6-7', 192, '1985-09-11', [78, 3, 19.5, 2.6, 4.9, 0.0, 0.2, 1.0, 1.2, 0.5, 1.6, 3.0, 0.7, 0.3, 1.0, 1.8, 6.3]),
    row('Festus Ezeli', 31, 'C', '6-11', 255, '1989-10-21', [46, 13, 16.7, 2.7, 5.0, 0.0, 0.0, 1.5, 2.9, 2.0, 3.6, 0.7, 0.4, 1.1, 0.8, 2.0, 7.0]),
    row('Leandro Barbosa', 19, 'SG', '6-3', 194, '1982-11-28', [68, 0, 15.9, 2.5, 5.4, 0.6, 1.6, 0.8, 0.9, 0.4, 1.3, 1.2, 0.6, 0.1, 0.8, 1.6, 6.4]),
    row('Brandon Rush', 4, 'SG', '6-6', 220, '1985-07-07', [72, 25, 14.7, 1.5, 3.6, 0.9, 2.2, 0.3, 0.4, 0.3, 2.2, 0.8, 0.3, 0.3, 0.5, 0.8, 4.2]),
    row('Marreese Speights', 5, 'C', '6-10', 255, '1987-08-04', [72, 0, 11.6, 2.7, 6.3, 0.3, 0.9, 1.3, 1.6, 1.1, 2.3, 0.8, 0.3, 0.5, 0.9, 1.6, 7.1]),
    row('Ian Clark', 21, 'SG', '6-3', 175, '1991-03-07', [66, 1, 8.8, 1.3, 3.1, 0.5, 1.3, 0.4, 0.5, 0.2, 0.8, 1.0, 0.3, 0.2, 0.7, 0.9, 3.6]),
    row('Anderson Varejao', 18, 'C', '6-11', 273, '1982-09-28', [22, 0, 8.5, 1.0, 2.2, 0.0, 0.0, 0.7, 1.3, 0.6, 1.7, 0.7, 0.2, 0.2, 0.3, 1.6, 2.6]),
    row('James Michael McAdoo', 20, 'PF', '6-9', 230, '1993-01-04', [41, 1, 6.4, 1.1, 2.0, 0.0, 0.0, 0.6, 1.2, 0.7, 0.7, 0.4, 0.2, 0.2, 0.4, 1.0, 2.9]),
    row('Jason Thompson', 1, 'C', '6-11', 250, '1986-07-21', [28, 1, 6.4, 0.7, 1.5, 0.0, 0.0, 0.7, 1.1, 0.4, 1.6, 0.7, 0.1, 0.3, 0.3, 1.4, 2.1]),
  ],
  totals: { fg: 42.5, fga: 87.3, tp: 13.1, tpa: 31.6, ft: 16.7, fta: 21.8, orb: 10.0, drb: 36.2, ast: 28.9, stl: 8.4, blk: 6.1, tov: 15.2, pf: 20.7, pts: 114.9 },
};

export const CLE = {
  id: 'cle2016', name: 'Cleveland Cavaliers', season: '2015-16', pace: 93.3, ortg: 110.9, drtg: 104.5, ptsPerGame: 104.3, oppPtsPerGame: 98.3,
  players: [
    row('LeBron James', 23, 'SF', '6-9', 250, '1984-12-30', [76, 76, 35.6, 9.7, 18.6, 1.1, 3.7, 4.7, 6.5, 1.5, 6.0, 6.8, 1.4, 0.6, 3.3, 1.9, 25.3]),
    row('Kyrie Irving', 2, 'PG', '6-2', 195, '1992-03-23', [53, 53, 31.5, 7.4, 16.6, 1.6, 4.9, 3.2, 3.6, 0.8, 2.1, 4.7, 1.1, 0.3, 2.3, 2.0, 19.6]),
    row('Kevin Love', 0, 'PF', '6-10', 251, '1988-09-07', [77, 77, 31.5, 5.3, 12.7, 2.1, 5.7, 3.4, 4.1, 1.9, 8.0, 2.4, 0.8, 0.5, 1.8, 2.1, 16.0]),
    row('J.R. Smith', 5, 'SG', '6-6', 225, '1985-09-09', [77, 77, 30.7, 4.6, 11.0, 2.6, 6.6, 0.6, 0.9, 0.6, 2.3, 1.7, 1.1, 0.3, 0.8, 2.6, 12.4]),
    row('Tristan Thompson', 13, 'PF', '6-9', 254, '1991-03-13', [82, 34, 27.7, 3.0, 5.1, 0.0, 0.0, 1.8, 3.0, 3.3, 5.7, 0.8, 0.5, 0.6, 0.7, 2.5, 7.8]),
    row('Matthew Dellavedova', 8, 'PG', '6-3', 200, '1990-09-08', [76, 14, 24.6, 2.7, 6.7, 1.3, 3.1, 0.8, 0.9, 0.4, 1.7, 4.4, 0.6, 0.1, 1.5, 2.3, 7.5]),
    row('Iman Shumpert', 4, 'SG', '6-5', 212, '1990-06-26', [54, 5, 24.4, 2.1, 5.6, 0.8, 2.7, 0.7, 0.9, 0.6, 3.2, 1.7, 1.0, 0.4, 1.1, 2.2, 5.8]),
    row('Mo Williams', 52, 'PG', '6-1', 198, '1982-12-19', [41, 14, 18.2, 3.2, 7.4, 0.9, 2.5, 0.9, 1.0, 0.1, 1.6, 2.4, 0.3, 0.1, 1.4, 1.5, 8.2]),
    row('Richard Jefferson', 24, 'SF', '6-7', 233, '1980-06-21', [74, 5, 17.9, 1.9, 4.2, 0.9, 2.3, 0.8, 1.2, 0.2, 1.5, 0.8, 0.4, 0.2, 0.6, 1.7, 5.5]),
    row('Timofey Mozgov', 20, 'C', '7-1', 275, '1986-07-16', [76, 48, 17.4, 2.7, 4.7, 0.0, 0.1, 0.9, 1.3, 1.4, 3.0, 0.4, 0.3, 0.8, 0.9, 2.1, 6.3]),
    row('Channing Frye', 9, 'C', '7-0', 255, '1983-05-17', [26, 3, 17.2, 2.7, 6.2, 1.7, 4.4, 0.4, 0.5, 0.5, 3.1, 1.0, 0.3, 0.3, 0.5, 2.2, 7.5]),
    row('Anderson Varejao', 17, 'C', '6-11', 273, '1982-09-28', [31, 0, 10.0, 1.0, 2.5, 0.0, 0.0, 0.5, 0.7, 0.8, 2.2, 0.6, 0.4, 0.2, 0.5, 1.1, 2.6]),
    row('James Jones', 1, 'SF', '6-8', 218, '1980-10-04', [48, 0, 9.6, 1.2, 3.0, 0.9, 2.2, 0.4, 0.5, 0.2, 0.9, 0.3, 0.2, 0.2, 0.3, 1.0, 3.7]),
    row('Jared Cunningham', 9, 'SG', '6-4', 195, '1991-05-22', [40, 3, 8.9, 0.8, 2.3, 0.3, 0.8, 0.8, 1.2, 0.1, 0.7, 0.5, 0.3, 0.1, 0.5, 0.9, 2.6]),
    row('Jordan McRae', 12, 'PG', '6-5', 179, '1991-03-28', [15, 1, 7.5, 1.5, 3.5, 0.5, 0.7, 0.6, 0.9, 0.1, 0.7, 1.0, 0.0, 0.1, 0.6, 0.7, 4.1]),
    row('Sasha Kaun', 14, 'C', '6-11', 260, '1985-05-08', [25, 0, 3.8, 0.4, 0.7, 0.0, 0.0, 0.2, 0.4, 0.5, 0.6, 0.1, 0.2, 0.2, 0.3, 0.4, 0.9]),
  ],
  totals: { fg: 38.7, fga: 84.0, tp: 10.7, tpa: 29.6, ft: 16.3, fta: 21.7, orb: 10.6, drb: 33.9, ast: 22.7, stl: 6.7, blk: 3.9, tov: 13.6, pf: 20.3, pts: 104.3 },
};

// 2016 Finals Game 7 (June 19, 2016, at Golden State): final CLE 93, GSW 89; by quarter CLE 23-19-33-18, GSW 22-27-27-13
const G7K = ['mp', 'fg', 'fga', 'tp', 'tpa', 'ft', 'fta', 'orb', 'drb', 'ast', 'stl', 'blk', 'tov', 'pf', 'pts'];
const g7 = (name, v, placed = false) => ({ name, ...Object.fromEntries(G7K.map((k, i) => [k, v[i]])), placed });
export const GAME7 = {
  date: '2016-06-19', home: 'GSW', final: { CLE: 93, GSW: 89 }, byQ: { CLE: [23, 19, 33, 18], GSW: [22, 27, 27, 13] },
  CLE: [
    g7('LeBron James', ['46:49', 9, 24, 1, 5, 8, 10, 1, 10, 11, 2, 3, 5, 1, 27]),
    g7('Kyrie Irving', ['43:00', 10, 23, 2, 5, 4, 4, 3, 3, 1, 1, 1, 2, 3, 26]),
    g7('J.R. Smith', ['38:55', 5, 13, 2, 8, 0, 0, 0, 4, 2, 1, 0, 2, 3, 12]),
    g7('Tristan Thompson', ['31:49', 3, 3, 0, 0, 3, 4, 0, 3, 0, 0, 2, 0, 4, 9]),
    g7('Kevin Love', ['30:02', 3, 9, 0, 3, 3, 4, 4, 10, 3, 2, 0, 1, 2, 9]),
    g7('Richard Jefferson', ['25:30', 1, 4, 0, 0, 0, 0, 1, 8, 0, 1, 0, 0, 1, 2], true),
    g7('Iman Shumpert', ['19:10', 1, 3, 1, 3, 3, 3, 0, 1, 0, 0, 0, 0, 0, 6]),
    g7('Mo Williams', ['4:45', 1, 3, 0, 1, 0, 0, 0, 0, 0, 0, 0, 1, 1, 2], true),
  ],
  CLEtotals: { fg: 33, fga: 82, tp: 6, tpa: 25, ft: 21, fta: 25, orb: 9, drb: 39, ast: 17, stl: 7, blk: 6, tov: 11, pf: 15, pts: 93 },
  GSW: [
    g7('Draymond Green', ['46:54', 11, 15, 6, 8, 4, 4, 1, 14, 9, 2, 0, 2, 3, 32]),
    g7('Klay Thompson', ['42:17', 6, 17, 2, 10, 0, 0, 1, 1, 2, 1, 0, 3, 2, 14], true),
    g7('Stephen Curry', ['39:16', 6, 19, 4, 14, 1, 1, 0, 5, 2, 1, 1, 4, 4, 17]),
    g7('Harrison Barnes', ['29:24', 3, 10, 2, 4, 2, 2, 0, 2, 1, 1, 0, 0, 4, 10]),
    g7('Festus Ezeli', ['10:45', 0, 4, 0, 0, 0, 0, 0, 1, 1, 0, 0, 0, 2, 0], true),
    g7('Andre Iguodala', ['37:53', 2, 6, 0, 3, 0, 2, 2, 7, 4, 2, 2, 0, 3, 4]),
    g7('Shaun Livingston', ['16:04', 3, 7, 0, 0, 2, 2, 1, 0, 2, 0, 0, 1, 1, 8], true),
    g7('Anderson Varejao', ['8:29', 0, 1, 0, 0, 1, 2, 0, 0, 1, 0, 0, 0, 3, 1], true),
    g7('Marreese Speights', ['4:34', 0, 2, 0, 1, 0, 0, 2, 2, 0, 0, 2, 0, 0, 0], true),
    g7('Leandro Barbosa', ['4:24', 1, 2, 1, 1, 0, 0, 0, 0, 0, 0, 0, 0, 1, 3], true),
  ],
  GSWtotals: { fg: 32, fga: 83, tp: 15, tpa: 41, ft: 10, fta: 13, orb: 7, drb: 32, ast: 22, stl: 7, blk: 5, tov: 10, pf: 23, pts: 89 },
};
