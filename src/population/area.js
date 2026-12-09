// The persistent area (config/area.js): the neighbourhood around the court, generated once from a seed
// and kept in the browser, so people come back. What's stored is small - who exists (a seed and the
// constraints that pin them down: pathway, school, role), the schools, the prospect board (a snapshot:
// #1 stays #1), groups and families, and memory (games against you, respect, beef). People themselves
// are rebuilt from their seeds on demand (makePerson is a pure function), so a generator update re-rolls
// their ratings under the same identity, school and rank.
//
//   const area = openArea(storage)          // load or create ({ get, set } storage; null: in memory only)
//   area.person(id)                          // the whole person, with their school and board rank applied
//   area.pick(r, ctx)                        // somebody from the area who'd be at the court now (or null)
//   area.recordResult(id, { won, you, them }) // after a game
//   area.reset()                             // a new area (new seed)
import { AREA } from './config/area.js';
import { SCHOOLS, HOODS } from './config/names.js';
import { SITUATIONS } from './config/lives.js';
import { makePerson, makeCompanion, GEN } from './person.js';
import { classify } from './classify.js';
import { stream } from './rng.js';

const shuffle = (r, a) => { const b = [...a]; for (let i = b.length - 1; i > 0; i--) { const j = Math.floor(r.R() * (i + 1)); [b[i], b[j]] = [b[j], b[i]]; } return b; };

export function createArea(seed) {
  seed = seed >>> 0 || 1;
  const r = stream(seed, 501);
  const data = { v: AREA.version, gen: GEN, seed, day: 0, schools: [], people: {}, groups: [], board: [], memory: {}, you: { games: 0, w: 0, l: 0, streak: 0, rep: 0 } };
  let n = 0;
  // (everyone in the area lives here: local, never a tourist)
  const add = (c, extra) => { const id = `a${seed % 100000}-${++n}`; data.people[id] = { seed: (Math.imul(seed, 31) + n * 7919) >>> 0, c: { local: true, ...c }, ...extra }; return id; };
  // schools (invented) around the area
  data.schools = shuffle(r, SCHOOLS).slice(0, AREA.schools).map((s, i) => ({ id: 's' + i, name: s.name, mascot: s.mascot, hood: r.pick(HOODS), strength: Math.round(r.R() * 100) / 100, varsity: [], jv: [] }));
  const schoolFor = () => { const w = {}; for (const s of data.schools) w[s.id] = 0.5 + s.strength; const k = r.wpick(w); return data.schools.find((s) => s.id === k); };
  // the prospect board: the area's best high school players (a true national name sometimes)
  const prospects = [];
  if (r.R() < AREA.national.chance) prospects.push(add({ pathway: r.R() < AREA.national.eliteChance ? 'eliteNational' : AREA.national.pathway, sex: 'm', notable: false }, { role: 'prospect' }));
  for (const b of AREA.board) for (let k = 0; k < b.n; k++) prospects.push(add({ pathway: b.pathway, sex: 'm', notable: false }, { role: 'prospect' }));
  for (const id of prospects) { const s = schoolFor(); data.people[id].school = s.id; s.varsity.push(id); }
  // the rest of each varsity, and the JV
  for (const s of data.schools) {
    const size = AREA.varsity.size[0] + Math.floor(r.R() * (AREA.varsity.size[1] - AREA.varsity.size[0] + 1));
    while (s.varsity.length < size) s.varsity.push(add({ pathway: r.wpick(AREA.varsity.mix), sex: 'm', notable: false }, { role: 'varsity', school: s.id }));
    const jv = AREA.jv.size[0] + Math.floor(r.R() * (AREA.jv.size[1] - AREA.jv.size[0] + 1));
    for (let k = 0; k < jv; k++) s.jv.push(add({ pathway: 'jv', sex: 'm', notable: false }, { role: 'jv', school: s.id }));
  }
  // court regulars
  const regulars = [];
  for (const [pw, k] of Object.entries(AREA.regulars)) for (let i = 0; i < k; i++) regulars.push(add({ pathway: pw, notable: pw === 'formerPro' ? 'localLegend' : false }, { role: 'regular' }));
  // the board: rank every high school player by how good a prospect they really are (snapshot)
  const area = new Area(data, null);
  const hsIds = data.schools.flatMap((s) => s.varsity);
  const score = (p) => p.ovr + 0.12 * (p.history.potential ?? 40) + Math.max(0, 18 - p.identity.age) * 1.2 + (p.prospect?.national != null && p.prospect.national <= 200 ? 6 : 0);
  const ranked = hsIds.map((id) => ({ id, s: score(area.base(id)) })).sort((a, b) => b.s - a.s);
  data.board = ranked.slice(0, 30).map((x, i) => ({ id: x.id, area: i + 1 }));
  // friend groups among regulars of a similar age; families (a parent with kids who come along)
  const byAge = regulars.map((id) => ({ id, age: area.base(id).identity.age })).sort((a, b) => a.age - b.age);
  for (let g = 0; g < AREA.friendGroups && byAge.length > 1; g++) {
    const i = Math.floor(r.R() * (byAge.length - 1)), size = 2 + Math.floor(r.R() * 3), members = byAge.slice(i, i + size).map((x) => x.id);
    if (members.length >= 2 && !members.some((m) => data.people[m].group)) { const gid = 'g' + g; data.groups.push({ id: gid, kind: 'friends', members }); for (const m of members) data.people[m].group = gid; }
  }
  const parents = byAge.filter((x) => x.age >= 28 && x.age <= 55 && !data.people[x.id].group);
  for (let f = 0; f < AREA.families && parents.length; f++) {
    const p = parents.splice(Math.floor(r.R() * parents.length), 1)[0], kids = 1 + Math.floor(r.R() * 2);
    const gid = 'f' + f; data.groups.push({ id: gid, kind: 'family', members: [p.id], kids: Array.from({ length: kids }, (_, k) => (Math.imul(seed, 131) + f * 977 + k * 31) >>> 0) });
    data.people[p.id].group = gid; data.people[p.id].c = { ...data.people[p.id].c, situation: 'parent' };
  }
  // teammates: each school's varsity is a group
  for (const s of data.schools) data.groups.push({ id: 't' + s.id, kind: 'teammates', members: [...s.varsity] });
  return data;
}

export class Area {
  constructor(data, storage) { this.data = data; this.storage = storage; this.cache = new Map(); }
  // the person as generated (no area overrides): for building the board
  base(id) {
    const e = this.data.people[id]; if (!e) return null;
    return makePerson(e.seed, { id, constraints: e.c });
  }
  // the person as they are in this area: their school, team and board rank, and what people call them
  person(id) {
    if (this.cache.has(id)) return this.cache.get(id);
    const e = this.data.people[id]; if (!e) return null;
    const p = makePerson(e.seed, { id, constraints: e.c });
    const s = e.school ? this.data.schools.find((x) => x.id === e.school) : null;
    if (s) {
      p.history.school = s.name;
      if (p.prospect) p.prospect.school = s.name;
      const rank = this.data.board.find((b) => b.id === id)?.area ?? null;
      if (p.prospect) p.prospect.area = rank ?? undefined;
      if (rank != null) p.fame.hoops = Math.max(p.fame.hoops, rank === 1 ? 4 : rank <= 5 ? 3 : 2);
      p.class = classify(p);
      p.profile.bio.levelLabel = p.class.label; p.profile.bio.classKey = p.class.key;
      p.profile.notes = `a ${p.class.label} (src/population, area)`;
    }
    p.area = { role: e.role, group: e.group || null, school: s?.name || null };
    this.cache.set(id, p);
    return p;
  }
  ids() { return Object.keys(this.data.people); }
  group(id) { return this.data.groups.find((g) => g.id === id) || null; }
  kidsOf(id) { const g = this.group(this.data.people[id]?.group); return g?.kind === 'family' ? g.kids.map((k) => makeCompanion(k)) : []; }
  // how much someone's week puts them at the court now (hour 0-24, weekday 0 = Monday .. 6; school / summer)
  scheduleWeight(p, { hour = 17, weekday = 2, summer = false } = {}) {
    const S = SITUATIONS[p.life.situation]; let w = 0;
    for (const win of S.schedule) {
      const dayOk = win.days === 'any' || (win.days === 'weekend') === (weekday >= 5);
      if (!dayOk || hour < win.from || hour >= win.to) continue;
      if (win.school && (summer || weekday >= 5)) continue;
      if (win.summer && !summer) continue;
      w = Math.max(w, win.p);
    }
    return w * p.life.sessions;
  }
  // somebody from the area who'd plausibly be at the court right now (weighted by schedule), or null
  pick(r, ctx = {}) {
    const w = {};
    for (const id of this.ids()) {
      const p = this.person(id), x = this.scheduleWeight(p, ctx) * (ctx.setting === 'highschool' && p.area.school ? 2.5 : 1) * (ctx.setting === 'neighborhood' && p.area.role === 'regular' ? 1.6 : 1);
      if (x > 0 && !(ctx.exclude || []).includes(id)) w[id] = x;
    }
    const keys = Object.keys(w);
    return keys.length ? r.wpick(w) : null;
  }
  memoryOf(id) { return this.data.memory[id] || null; }
  recordResult(id, { won, you, them }) {
    const m = (this.data.memory[id] ||= { met: 0, games: 0, w: 0, l: 0, last: null, respect: 0.5 });
    m.met++; m.games++; if (won) m.w++; else m.l++;
    m.last = { day: this.data.day, you, them, won };
    m.respect = Math.max(0, Math.min(1, m.respect + (won ? 0.08 : -0.03)));
    const Y = this.data.you; Y.games++; if (won) { Y.w++; Y.streak = Math.max(1, Y.streak + 1); } else { Y.l++; Y.streak = Math.min(-1, Y.streak - 1); }
    Y.rep = Math.max(0, Math.min(1, Y.rep + (won ? 0.03 : -0.01) * (1 + 0.5 * (this.person(id)?.fame.top || 0))));
    this.save();
  }
  save() { try { this.storage?.set(AREA.storageKey, JSON.stringify(this.data)); } catch { /* (no storage: in memory only) */ } }
  reset(seed = (Date.now() % 1e9) + 7) { this.data = createArea(seed); this.cache.clear(); this.save(); return this; }
}

// load the saved area (same version) or create one
export function openArea(storage = null, seed = null) {
  let data = null;
  try { const s = storage?.get(AREA.storageKey); if (s) { const d = JSON.parse(s); if (d?.v === AREA.version) data = d; } } catch { /* (corrupt / no storage: start over) */ }
  if (!data) data = createArea(seed ?? ((Date.now() % 1e9) + 7));
  const area = new Area(data, storage);
  if (data.gen !== GEN) { data.gen = GEN; area.save(); }        // (identities, schools and ranks stay; ratings re-roll)
  if (!storage?.get?.(AREA.storageKey)) area.save();
  return area;
}
// a localStorage adapter (try/catch: private windows and blocked storage just don't persist)
export const browserStorage = () => ({
  get: (k) => { try { return localStorage.getItem(k); } catch { return null; } },
  set: (k, v) => { try { localStorage.setItem(k, v); } catch { /* (no storage) */ } },
});
