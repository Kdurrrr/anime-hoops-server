// Dunk library tests (docs/requests/03-scoring.md sections 19-25): the realism overhaul's dunks, the athletes'
// own packages, varied choice, and the arrow gestures for the new ones. Loaded by devtest-def.js (gate part
// dunkLibrary); usable on its own: const { T } = await import('/src/devtest-dunks.js').
//   T.dunkLibraryTests()               everything below, summarised
//   T.dunkForced(tech, rot, scn, prof) one dunk asked for directly (sc.forceDunk, the same request path an arrow takes)
//   T.dunkLibrarySheet(techs)          frame sheets of the given dunks to .shots/dunk_new_<tech>.png
import { T, SHOTS } from './devtest.js';
import { DUNKS, SPINS, dunkLabel, techCaps } from './dunk/techniques.js';
import { dunkPackage } from './dunk/select.js';
export { T };

// the original 22 and the realism overhaul's 25 (the new ones are everything after d180 in the library)
const KEYS = Object.keys(DUNKS), NEW = KEYS.slice(KEYS.indexOf('d180') + 1);
// the spin pairings a showman may pick (techniques.js SPINS), less the four 360s that were there before
const OLD_SPINS = new Set(['windmill/360', 'tomahawk/360', 'cockBack/360', 'betweenLegs/360']);
const NEW_SPINS = Object.entries(SPINS).flatMap(([t, rots]) => rots.map((r) => [t, r])).filter(([t, r]) => !OLD_SPINS.has(`${t}/${r}`));

// drive-ins of our own (the same as devtest.js dkDrive; named lib*, so the dunks part's dk* sweep doesn't pick them up): run at the rim, Space at `spaceAt`, K just after
// takeoff, and arrows after takeoff: [{ rel, at, len }]
const H0 = { x: 71.25, y: 91 };
const at = (D, deg) => ({ x: H0.x + D * Math.cos((deg * Math.PI) / 180), y: H0.y + D * Math.sin((deg * Math.PI) / 180) });
function dkDrive2(pos, spaceAt, o = {}) {
  const l = Math.hypot(H0.x - pos.x, H0.y - pos.y), dir = { x: (H0.x - pos.x) / l, y: (H0.y - pos.y) / l };
  return { pos, facing: Math.atan2(dir.y, dir.x), script: (t, p) => {
    if (t < 0.02) { p.__j = 0; p.__a = null; p.__kT = null; p.__f = 0; p.__keys = null; }
    const D = Math.hypot(p.pos.x - H0.x, p.pos.y - H0.y), moves = [];
    if (!p.__j && D < spaceAt && p.grounded) { p.__j = t; moves.push('jump'); }
    if (p.__j && !p.grounded && p.__a == null) p.__a = t;
    if (p.__kT == null && p.__a != null) p.__kT = p.__a + 0.06;
    const press = p.__kT != null && t >= p.__kT, keys = new Set();
    const head = Math.atan2(H0.y - p.pos.y, H0.x - p.pos.x), hand = p.move?.plan?.hand ?? p.dr.hand ?? p.d.hand;
    // (each arrow's keys fixed when it's pressed: a held key stays the same key, as a real finger on it does)
    if (p.__a != null) for (const a of o.arrows || []) if (t - p.__a > a.at && t - p.__a < a.at + (a.len ?? 0.08)) { (p.__keys ||= new Map()); if (!p.__keys.has(a)) p.__keys.set(a, T.arrowFor(head, hand, a.rel)); for (const k of p.__keys.get(a)) keys.add(k); }
    if (o.spinAt != null && p.__a != null && !p.__f && t - p.__a > o.spinAt) { p.__f = 1; moves.push('spin'); }
    return { dir, sprint: !!o.sprint, moves, press, arrows: [...keys] };
  } };
}
// the new gestures (and what each should ask for)
const GESTURES = {
  libSuperman: [dkDrive2(at(38, 0), 13.5, { sprint: true, arrows: [{ rel: 'f', at: 0.02, len: 0.04 }, { rel: 'f', at: 0.1, len: 0.04 }] }), 'superman'],
  libBigMill: [dkDrive2(at(38, 0), 13.5, { sprint: true, arrows: [{ rel: 's', at: 0.02, len: 0.4 }] }), 'bigMill'],
  libRevMill: [dkDrive2(at(38, 0), 13.5, { sprint: true, arrows: [{ rel: 's', at: 0.02, len: 0.04 }, { rel: 's', at: 0.1, len: 0.04 }] }), 'reverseMill'],
  libSwitchBack: [dkDrive2(at(38, 0), 13.5, { sprint: true, arrows: [{ rel: 'o', at: 0.02, len: 0.4 }] }), 'switchBack'],
  libSideHawk: [dkDrive2(at(38, 0), 13.5, { sprint: true, arrows: [{ rel: 'bs', at: 0.02, len: 0.4 }] }), 'sideHawk'],
  libCuffHawk: [dkDrive2(at(38, 0), 13.5, { sprint: true, arrows: [{ rel: 'bs', at: 0.02, len: 0.04 }, { rel: 'bs', at: 0.1, len: 0.04 }] }), 'cuffHawk'],
  libLegsRev: [dkDrive2(at(38, 0), 13.5, { sprint: true, arrows: [{ rel: 'bo', at: 0.02, len: 0.04 }, { rel: 'bo', at: 0.1, len: 0.04 }] }), 'legsReverse'],
  libSideMill: [dkDrive2(at(38, 0), 13.5, { sprint: true, arrows: [{ rel: 'fs', at: 0.02, len: 0.4 }] }), 'sideMill'],
  libScoop: [dkDrive2(at(38, 0), 13.5, { sprint: true, arrows: [{ rel: 'fo', at: 0.02, len: 0.4 }] }), 'scoopDunk'],
};
// (registered only while these tests run: the other parts sweep every scenario in SHOTS - devtest.js shotPerfect,
// dunkPerfect - and these aren't theirs)
const LIB = { ...Object.fromEntries(Object.entries(GESTURES).map(([k, [scn]]) => [k, scn])), libSprint: dkDrive2(at(40, 0), 14, { sprint: true }), libBase: dkDrive2({ x: H0.x + 3.5, y: H0.y + 28 }, 11) };
let libDepth = 0;            // (nested: the last one out takes them away)
const libIn = () => { if (libDepth++ === 0) Object.assign(SHOTS, LIB); }, libOut = () => { if (--libDepth === 0) for (const k of Object.keys(LIB)) delete SHOTS[k]; };
function withLib(fn) { libIn(); try { return fn(); } finally { libOut(); } }
async function withLibAsync(fn) { libIn(); try { return await fn(); } finally { libOut(); } }

const P = () => window.player;
// one dunk asked for directly: what was done, whether it went in (zero execution error)
T.dunkForced = (tech, rot = DUNKS[tech]?.rot || 0, scn = null, prof = 'dunk-contest') => withLib(() => {
  if (prof) T.useProfile(prof);
  const D = DUNKS[tech], name = scn || (D.standing ? 'dkStand' : D.under ? 'libBase' : 'libSprint');
  const sc = P().sc; sc.forceDunk = { tech, rot };
  try {
    const r = T.dunkSim(name, { noError: true });
    const want = 'dunk: ' + dunkLabel(tech, rot);
    return { tech, rot, scn: name, did: r.tech || r.error, asked: !!r.tech && r.tech.startsWith(want), made: !!r.made, why: r.why || '' };
  } finally { sc.forceDunk = null; }
});

T.dunkLibraryTests = () => withLib(() => {
  const R = {};
  // ---- 1) every dunk, asked for directly by a big dunker: done as asked (or stepped down along its own chain,
  // with the reason) and in, with no execution error; the exhibition ones that need more air get the biggest flight
  const lib = [];
  for (const t of KEYS) {
    let r = T.dunkForced(t);
    if (!r.asked) { const r2 = T.dunkForced(t, DUNKS[t].rot || 0, null, 'extreme-max'); if (r2.asked) r = { ...r2, note: 'extreme-max' }; }
    lib.push(r);
  }
  R.lib = lib;
  R.newCount = NEW.length; R.newSpins = NEW_SPINS.length;
  R.newDoneAsAsked = lib.filter((x) => NEW.includes(x.tech) && x.asked).length;
  R.allAskedMade = lib.filter((x) => x.asked).every((x) => x.made);
  // the spin pairings, on the biggest flight (or the contest dunker's, when that one's just short)
  const spins = NEW_SPINS.map(([t, r]) => { const a = T.dunkForced(t, r, 'libSprint', 'extreme-max'); return a.asked ? a : T.dunkForced(t, r, 'libSprint', 'dunk-contest'); });
  R.spins = spins.map((x) => `${x.rot} ${x.tech}: ${x.asked ? (x.made ? 'done, in' : 'done, missed') : 'stepped down'}`);
  R.spinsDone = spins.filter((x) => x.asked).length; R.spinsMade = spins.filter((x) => x.asked && x.made).length;
  // ---- 2) packages: everybody's own, sized by skill and leaning to their style
  const pk = {};
  for (const id of ['baseline', 'dunk-contest', 'power-dunker', 'barely-dunks', 'reluctant-dunker', 'extreme-giant', 'tall-coordinated', 'rotational-finisher']) {
    T.useProfile(id); P()._dunkPkg = null;
    const set = dunkPackage(P()), list = [...set];
    const flashy = list.filter((t) => DUNKS[t].flash > 0.7).length, strong = list.filter((t) => DUNKS[t].power > 0.7).length;
    pk[id] = { n: list.length, flashy, strong, again: [...dunkPackage(P())].join() === list.join() };
  }
  R.pkg = pk;
  // (the contest dunker has the most, the reluctant one the fewest; a power dunker's lean strong, a showman's flashy)
  const sizes = Object.values(pk).map((x) => x.n);
  R.pkgSensible = pk['dunk-contest'].n >= 30 && pk['dunk-contest'].n === Math.max(...sizes) && pk['reluctant-dunker'].n === Math.min(...sizes) && pk['power-dunker'].strong >= pk['power-dunker'].flashy && pk['dunk-contest'].flashy > pk['power-dunker'].flashy && Object.values(pk).every((x) => x.again);
  // ---- 3) choosing for themselves: varied, never outside the package
  T.useProfile('dunk-contest'); P()._dunkPkg = null;
  const own = dunkPackage(P()), seen = {}; let made = 0, outside = 0, n = 0;
  for (let k = 1; k <= 12; k++) {
    const r = T.dunkSim('dkRun', { seed: k }); if (r.error || !r.tech?.startsWith('dunk:')) continue;
    n++; if (r.made) made++; seen[r.tech] = (seen[r.tech] || 0) + 1;
    const t = KEYS.find((x) => r.tech.replace(' (stuffed)', '') === 'dunk: ' + dunkLabel(x, DUNKS[x].rot || 0)); if (t && !own.has(t)) outside++;
  }
  R.auto = { n, made, kinds: Object.keys(seen).length, seen };
  R.autoVaried = n >= 8 && Object.keys(seen).length >= 3 && outside === 0 && made >= n * 0.75;
  // ---- 4) unpractised: the same dunk out of the package is less skilled, wider, slower, less liked
  T.useProfile('baseline'); P()._dunkPkg = null;
  const d = P().d, bpk = dunkPackage(P()), off = KEYS.find((t) => !bpk.has(t) && !DUNKS[t].rot);
  if (off) { const a = techCaps(d, off), saved = d.dunkPkg; d.dunkPkg = null; const b = techCaps(d, off); d.dunkPkg = saved; R.unpractised = { tech: off, worse: a.sig > b.sig && a.skill < b.skill && a.comfort < b.comfort }; }
  else R.unpractised = { tech: null, worse: true };
  // ---- 5) the new arrow gestures ask for the new dunks (on the biggest flight: the long ones need the air)
  T.useProfile('extreme-max');
  R.gestures = Object.fromEntries(Object.entries(GESTURES).map(([k, [, want]]) => { const r = T.dunkSim(k, { noError: true }); const ok = !!r.tech && (r.tech.startsWith('dunk: ' + dunkLabel(want)) || (r.why || '').includes('for a ' + dunkLabel(want))); return [k, { want, did: r.tech || r.error, ok, made: !!r.made }]; }));
  R.gesturesOk = Object.values(R.gestures).every((x) => x.ok);
  T.useProfile('baseline');
  R.ok = R.newCount >= 25 && R.newDoneAsAsked >= 20 && R.allAskedMade && R.spinsDone >= 0.8 * R.newSpins && R.spinsMade >= 0.95 * R.spinsDone && R.pkgSensible && R.autoVaried && R.unpractised.worse && R.gesturesOk;
  return R;
});

// frame sheets: the dunk asked for directly by the biggest flight, from just before the takeoff
T.dunkLibrarySheet = (techs = NEW, o = {}) => withLibAsync(async () => {
  T.useProfile(o.prof || 'extreme-max');
  const out = [];
  for (const t of techs) {
    const D = DUNKS[t], sc = P().sc; sc.forceDunk = { tech: t, rot: o.rot ?? D.rot ?? 0 };
    try { out.push(await T.dunkSheet(D.standing ? 'dkStand' : D.under ? 'libBase' : 'libSprint', { start: o.start ?? (D.standing ? 0.2 : 1.6), every: o.every ?? 2, frames: o.frames ?? 24, file: 'dunk_new_' + t + (o.rot ? '_' + o.rot : '') })); }
    finally { sc.forceDunk = null; }
  }
  T.useProfile('baseline');
  return out;
});
