// A person's reputation: how far their name reaches in each domain (hoops, streetball, social), from
// their pathway (an NBA player is known everywhere, the #1 prospect in the area all over the city, a
// D2 player around his neighbourhood), their prospect ranks, a little luck (the regular everybody at
// this court knows) and a notable overlay (a content creator's followers).
import { PATHWAYS } from './config/pathways.js';
import { FAME_BUMP, SCOPES, scopeIndex } from './config/fame.js';

export function fameOf(r, { pathway, prospect, notable }) {
  const P = PATHWAYS[pathway], f = { hoops: P.fame?.hoops || 0, streetball: P.fame?.streetball || 0, social: 0 };
  // prospects: the ranks decide how far the name travels
  if (prospect?.national != null) f.hoops = Math.max(f.hoops, prospect.national <= 25 ? 6 : prospect.national <= 200 ? 5 : prospect.national <= 600 ? 4 : 3);
  if (prospect?.area != null) f.hoops = Math.max(f.hoops, prospect.area === 1 ? 4 : prospect.area <= 5 ? 3 : 2);
  // the regular everybody here knows, the kid with a mixtape
  const sb = FAME_BUMP.streetball[pathway];
  if (sb && r.R() < sb[0]) f.streetball = Math.max(f.streetball, 1 + Math.floor(r.R() * sb[1]));
  if (r.R() < FAME_BUMP.social.any[0]) f.social = Math.max(f.social, 1 + Math.floor(r.R() * FAME_BUMP.social.any[1]));
  if (notable) for (const [dom, [a, b]] of Object.entries(notable.fame || {})) f[dom] = Math.max(f[dom], a + Math.floor(r.R() * (b - a + 1)));
  const top = Math.max(f.hoops, f.streetball, f.social);
  return { ...f, top, scope: SCOPES[top], knownFor: Object.entries(f).filter(([k, v]) => k !== 'top' && v === top && top > 0).map(([k]) => k) };
}
export { SCOPES, scopeIndex };
