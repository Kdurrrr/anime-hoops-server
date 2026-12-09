// Checks for the persistent area (pure: tools/area-check.mjs and the gate part `area` share them).
import { createArea, Area, openArea } from './area.js';
import { AREA } from './config/area.js';
import { stream } from './rng.js';

export function areaReport(seed = 4242) {
  const mem = {}, storage = { get: (k) => mem[k] ?? null, set: (k, v) => { mem[k] = v; } };
  const C = {}, ok = (k, v, info) => { C[k] = { ok: !!v, ...(info || {}) }; };
  const a = openArea(storage, seed);
  ok('deterministic', JSON.stringify(createArea(seed)) === JSON.stringify(createArea(seed)));
  const b = openArea(storage);
  ok('saveLoad', JSON.stringify(b.data) === JSON.stringify(a.data));
  const bytes = (mem[AREA.storageKey] || '').length;
  ok('small', bytes > 0 && bytes < 200000, { bytes });
  // schools and rosters
  const S = a.data.schools;
  ok('schools', S.length >= 6 && S.every((s) => s.varsity.length >= 12 && s.varsity.length <= 16 && s.jv.length >= 10 && s.jv.length <= 15), { schools: S.map((s) => `${s.name} ${s.varsity.length}/${s.jv.length}`) });
  // the board: unique, #1 on a varsity roster, ranks 1..n
  const ranks = a.data.board.map((x) => x.area), one = a.data.board.filter((x) => x.area === 1);
  const oneOnVarsity = one.length === 1 && S.some((s) => s.varsity.includes(one[0].id));
  ok('board', oneOnVarsity && ranks.every((r, i) => r === i + 1) && new Set(a.data.board.map((x) => x.id)).size === a.data.board.length);
  const top = a.person(one[0].id);
  // everyone valid, local, never a tourist; high schoolers 14-19
  const people = a.ids().map((id) => a.person(id));
  const bad = people.filter((p) => p.warnings.length || !p.identity.local || p.life.situation === 'tourist');
  const hsAges = people.filter((p) => p.area.school).every((p) => p.identity.age >= 14 && p.identity.age <= 19);   // (seniors can be 19)
  ok('people', bad.length === 0 && hsAges && people.every((p) => p.identity.age >= 14), { n: people.length, bad: bad.length });
  // schedules: school kids aren't at the court during school on a weekday; after school they are
  const kid = people.find((p) => p.life.situation === 'hsStudent');
  ok('schedules', kid && a.scheduleWeight(kid, { hour: 10, weekday: 2 }) === 0 && a.scheduleWeight(kid, { hour: 16, weekday: 2 }) > 0 && a.scheduleWeight(kid, { hour: 10, weekday: 2, summer: true }) > 0);
  // picking somebody at the court: possible at a busy hour, never someone under 14
  const r = stream(seed, 9), picks = [];
  for (let i = 0; i < 200; i++) { const id = a.pick(r, { hour: 18, weekday: 3 }); if (id) picks.push(a.person(id)); }
  ok('picks', picks.length >= 190 && picks.every((p) => p.identity.age >= 14), { n: picks.length, kinds: Object.entries(picks.reduce((o, p) => ((o[p.area.role] = (o[p.area.role] || 0) + 1), o), {})) });
  // memory after a game, reset gives a new area
  const id0 = a.ids()[5];
  a.recordResult(id0, { won: true, you: 11, them: 7 });
  const m = openArea(storage).memoryOf(id0);
  ok('memory', m && m.games === 1 && m.w === 1 && m.last.you === 11);
  const oldSeed = a.data.seed; a.reset(seed + 1);
  ok('reset', a.data.seed !== oldSeed && JSON.parse(mem[AREA.storageKey]).seed === seed + 1);
  // families have kids under 14 (companions only)
  const fam = createArea(seed).groups.filter((g) => g.kind === 'family'), kids = fam.flatMap((g) => g.kids);
  ok('families', fam.length > 0 && kids.length > 0);
  return { pass: Object.values(C).every((c) => c.ok), checks: C, top: { name: top.profile.name, age: top.identity.age, label: top.class.label, school: top.prospect?.school, ovr: top.ovr } };
}
export { Area };
