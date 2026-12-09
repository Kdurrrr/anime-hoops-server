// Checks for the encounter model (pure: tools/encounter-sim.mjs and the gate part `encounters` share them).
// Simulates days at a court in 5-minute steps (6:00 to midnight) and measures what the plan promises.
import { Encounters } from './encounters.js';
import { createArea, Area } from './area.js';
import { when } from './calendar.js';

const spearman = (xs, ys) => {
  const rank = (a) => { const idx = a.map((v, i) => [v, i]).sort((p, q) => p[0] - q[0]); const r = new Array(a.length); for (let i = 0; i < idx.length;) { let j = i; while (j + 1 < idx.length && idx[j + 1][0] === idx[i][0]) j++; for (let k = i; k <= j; k++) r[idx[k][1]] = (i + j) / 2; i = j + 1; } return r; };
  const rx = rank(xs), ry = rank(ys), n = xs.length, mx = (n - 1) / 2; let sxy = 0, sxx = 0, syy = 0;
  for (let i = 0; i < n; i++) { sxy += (rx[i] - mx) * (ry[i] - mx); sxx += (rx[i] - mx) ** 2; syy += (ry[i] - mx) ** 2; }
  return sxy / Math.sqrt(sxx * syy || 1);
};

export function simulate({ setting = 'beach', days = 200, seed = 7, areaSeed = 4242, rarity = 'lively', withArea = true } = {}) {
  const area = withArea ? new Area(createArea(areaSeed), null) : null;
  const E = new Encounters({ area, setting, rarity, seed });
  const S = { arrivalsByDay: [], weekend: [], weekday: [], hs: { school: 0, all: 0 }, parents: { evening: 0, weekdayAll: 0 }, kids: { ok: 0, all: 0 }, nba: 0, openHours: 0,
    fameCrowd: [], crowdNotable: [], crowdNone: [], intents: { confVarsity: { ch: 0, n: 0 }, beginner: { ch: 0, n: 0 } }, groups: { inGroup: 0, playing: 0 }, waits: [], dup: 0, games: 0, log: 0 };
  for (let day = 0; day < days; day++) {
    let arrivals = 0;
    for (let h = 6; h < 24; h += 5 / 60) {
      const W = when(day, h);
      const out = E.step(5, day, h, { raining: false, youThere: true });
      S.openHours += 5 / 60;
      for (const e of out) {
        S.log = (S.log * 31 + (e.k.length + (e.size || 0) + (e.t | 0))) % 1e9;
        if (e.k === 'game') S.games++;
        if (e.k !== 'arrive') continue;
        arrivals += e.size;
        for (const v of e.visits) {
          if (v.extra) { if (v.role === 'kid') { S.kids.all++; const L = E.court.here.get(v.leaderId); if (L && L.person.identity.age >= 18) S.kids.ok++; } continue; }
          const p = v.person;
          if (p.life.situation === 'hsStudent' && !W.weekend && !W.summer) { S.hs.all++; if (W.school) S.hs.school++; }
          // (parents: the one who decided to come - a friend tagging along keeps someone else's hours)
          if (p.life.situation === 'parent' && !W.weekend && v.role === 'leader') { S.parents.weekdayAll++; if (h >= 17 && h < 20) S.parents.evening++; }
          if (p.pathway === 'nba') S.nba++;
          const cls = p.class.key;
          if ((cls === 'varsity' || cls === 'varsityStarter' || cls === 'varsityStandout') && p.personality.confidence > 0.55) { S.intents.confVarsity.n++; if (v.intent === 'challenge') S.intents.confVarsity.ch++; }
          if (cls === 'beginner' || cls === 'newcomer') { S.intents.beginner.n++; if (v.intent === 'challenge') S.intents.beginner.ch++; }
          if (e.visits.filter((x) => !x.extra).length >= 2 && !['watch', 'passBy'].includes(v.intent)) { S.groups.playing++; if (v.intent === 'groupRun' || v.intent === 'shootAround' || v.intent === 'practice') S.groups.inGroup++; }
        }
      }
      // waits, crowds, nobody twice
      for (const v of E.present) if (v.waited != null) { S.waits.push(v.waited); v.waited = null; }
      const ids = E.present.map((v) => v.id); if (new Set(ids).size !== ids.length) S.dup++;
      const top = Math.max(0, ...E.present.filter((v) => v.recognized).map((v) => v.person.fame.top)), crowd = E.watchers();
      if (Math.floor(h * 12) % 6 === 0) { S.fameCrowd.push([top, crowd]); (top >= 5 ? S.crowdNotable : top === 0 ? S.crowdNone : []).push(crowd); }
    }
    S.arrivalsByDay.push(arrivals); (when(day, 12).weekend ? S.weekend : S.weekday).push(arrivals);
  }
  const mean = (a) => (a.length ? a.reduce((x, y) => x + y, 0) / a.length : 0);
  const R = {
    setting, days, arrivalsPerDay: +mean(S.arrivalsByDay).toFixed(1), weekendVsWeekday: +(mean(S.weekend) / Math.max(1, mean(S.weekday))).toFixed(2),
    studentsInSchool: +(S.hs.school / Math.max(1, S.hs.all)).toFixed(3), parentsEvening: +(S.parents.evening / Math.max(1, S.parents.weekdayAll)).toFixed(2),
    kidsWithAdult: S.kids.all ? +(S.kids.ok / S.kids.all).toFixed(3) : 1, kids: S.kids.all,
    nbaPer100h: +((100 * S.nba) / Math.max(1, S.openHours)).toFixed(2),
    fameCrowdRho: +spearman(S.fameCrowd.map((x) => x[0]), S.fameCrowd.map((x) => x[1])).toFixed(2),
    crowdNotableK: S.crowdNotable.length ? +(mean(S.crowdNotable) / Math.max(0.1, mean(S.crowdNone))).toFixed(2) : null,
    challenge: { confVarsity: +(S.intents.confVarsity.ch / Math.max(1, S.intents.confVarsity.n)).toFixed(3), beginner: +(S.intents.beginner.ch / Math.max(1, S.intents.beginner.n)).toFixed(3) },
    groupsPlayTogether: +(S.groups.inGroup / Math.max(1, S.groups.playing)).toFixed(2), maxWait: S.waits.length ? +Math.max(...S.waits).toFixed(1) : 0, games: S.games, dup: S.dup, hash: S.log,
  };
  return R;
}

// the checks (setting-dependent ones only where they apply)
export function encounterChecks(R, { setting = R.setting } = {}) {
  const C = {}, ok = (k, v) => { C[k] = !!v; };
  if (setting === 'neighborhood') ok('weekendsBusier', R.weekendVsWeekday >= 1.3);
  ok('studentsNotInSchool', R.studentsInSchool <= 0.05);
  ok('parentsAfterWork', R.parentsEvening >= 0.6);
  ok('kidsWithAdult', R.kidsWithAdult === 1);
  if (setting === 'beach') ok('nbaRareAtBeach', R.nbaPer100h <= 1);        // (about once per 100+ court-hours)
  if (setting === 'famous') ok('nbaAtFamousRun', R.nbaPer100h >= 1);
  // (rank correlation over every 30-minute sample; where notables are rare - a neighborhood park - most samples
  // have nobody known on the court, which dilutes it: the 3x crowd check below is the sharper test)
  // (a court almost nobody comes to - the forgotten court, ~8 players a day - has no crowd to correlate with;
  // the 3x check below still applies there)
  if (setting !== 'forest') ok('fameDrawsCrowds', R.fameCrowdRho >= 0.4 || R.crowdNotableK == null);
  if (R.crowdNotableK != null) ok('notableCrowd3x', R.crowdNotableK >= 3);
  ok('confidentKidsChallenge', R.challenge.confVarsity >= 3 * Math.max(0.005, R.challenge.beginner));
  ok('groupsPlayTogether', R.groupsPlayTogether >= 0.6);
  ok('noEndlessWaits', R.maxWait <= 36);
  ok('nobodyTwice', R.dup === 0);
  return C;
}
