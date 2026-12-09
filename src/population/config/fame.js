// Reputation and recognition. Fame has a REACH (who could know you) and a DOMAIN (what you're known
// for): hoops (organized basketball: prospects, college, pros), streetball (the park, the run, the
// mixtape), social (videos, followers). A spectator recognises someone from how far their fame reaches,
// how into basketball the spectator is, and how close they are - never from a label floating overhead.
export const SCOPES = ['none', 'court', 'hood', 'city', 'region', 'state', 'national', 'global'];
export const scopeIndex = (s) => (typeof s === 'number' ? s : Math.max(0, SCOPES.indexOf(s)));
// chance that a spectator with full basketball interest recognises someone of this reach on sight
// (scaled by the watcher's interest and distance in the crowd layer; people who know them always do)
export const RECOGNIZE = [0, 0.04, 0.1, 0.2, 0.3, 0.4, 0.55, 0.85];
// how much a person of this reach draws a crowd once recognised (watchers multiplier, and the "buzz"
// that brings more people over: word spreads)
export const DRAW = [1, 1.1, 1.3, 1.7, 2.2, 2.8, 3.6, 5];
export const BUZZ = [0, 0.02, 0.05, 0.12, 0.2, 0.3, 0.45, 0.8];
// fame by domain a person can carry on top of their pathway's (sampled small bumps: a well-known
// regular, a kid with a mixtape)
export const FAME_BUMP = { streetball: { regular: [0.25, 1], compLocal: [0.35, 2], streetballer: [0.5, 3] }, social: { any: [0.04, 2] } };
