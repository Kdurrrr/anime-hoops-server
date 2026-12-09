// What people would call someone: the first talent-ladder rule (config/tiers.js) that fits the finished
// person. Display and reputation only - computed after the ratings, never fed back into them.
import { TIERS } from './config/tiers.js';

export function classify(person) {
  const H = person.history, pr = person.prospect;
  const P = { path: person.pathway, age: person.identity.age, ovr: person.ovr, years: H.years, team: H.team ?? null, role: H.role ?? null,
    prospect: pr ? { area: pr.area ?? 9e9, state: pr.state ?? 9e9, national: pr.national ?? 9e9, committed: !!pr.committed, offers: pr.offers || 0 } : null,
    college: H.college ?? null, peakCollege: H.peakCollege ?? null, former: H.former, sessions: person.life?.sessions ?? 1 };
  const T = TIERS.find((t) => t.when(P));
  const tags = [];
  if (H.former && H.peakCollege) tags.push(`played ${H.peakCollege.toUpperCase()}`);
  if (person.pathway === 'formerHS') tags.push(`played ${H.peak === 'varsity' ? 'varsity' : 'JV'} in high school`);
  if (H.peakPro) tags.push(H.peakPro === 'nba' ? 'played in the NBA' : H.peakPro === 'overseas' ? `played overseas${H.where ? ' in ' + H.where : ''}` : 'played semi-pro');
  if (pr?.committed) tags.push(`committed to ${pr.committed.school}`);
  if (pr?.stars) tags.push(`${pr.stars}-star`);
  if (person.notable) tags.push(person.notable.label);
  return { key: T.key, label: T.label, group: T.group, ladder: T.ladder, tags };
}
