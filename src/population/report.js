// Population checks (pure: Node `tools/pop-report.mjs` and the browser gate part `population` share
// them). populationReport(n, ctx) rolls n people and measures everything the plan promises: validity,
// frequencies vs the config, heights vs CDC, outliers, ability not predictable from age, spreads and
// overlaps, independence of personality and life, elite prospects, outcome anchors, bodies.
import { makePerson } from './person.js';
import { PATHWAYS, PATHWAY_KEYS } from './config/pathways.js';
import { NOTABLES } from './config/notables.js';
import { ANCHORS } from './config/anchors.js';
import { BAND_KEYS, bandOf, FEMALE_SHARE } from './config/ages.js';
import { bandWeights, pathwayWeights, settingOf, rarityOf } from './pathway.js';
import { heightNorm } from './body.js';
import { pctAt, bodyOf, centresOf } from './anchors.js';

const median = (a) => { if (!a.length) return NaN; const s = [...a].sort((x, y) => x - y), m = s.length >> 1; return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2; };
const quant = (a, q) => { const s = [...a].sort((x, y) => x - y); return s[Math.min(s.length - 1, Math.max(0, Math.floor(q * (s.length - 1))))]; };
const corr = (xs, ys) => { const n = xs.length, mx = xs.reduce((a, b) => a + b, 0) / n, my = ys.reduce((a, b) => a + b, 0) / n; let sxy = 0, sxx = 0, syy = 0; for (let i = 0; i < n; i++) { const dx = xs[i] - mx, dy = ys[i] - my; sxy += dx * dy; sxx += dx * dx; syy += dy * dy; } return sxy / Math.sqrt(sxx * syy || 1); };
// P(random b < random a), by sampling pairs
const below = (A, B, k = 4000) => { if (!A.length || !B.length) return NaN; let c = 0; for (let i = 0; i < k; i++) if (B[(i * 7919) % B.length] < A[(i * 104729 + 13) % A.length]) c++; return c / k; };
// Poisson 99% interval (normal approx with continuity; exact enough for the gate)
const poisson99 = (mu) => [Math.max(0, Math.floor(mu - 2.576 * Math.sqrt(mu) - 1)), Math.ceil(mu + 2.576 * Math.sqrt(mu) + 1)];

// the expected share of each pathway under a context (bands x pathway weights, notables mixed in)
export function expectedShares(ctx = {}) {
  const bw = bandWeights(ctx), bs = Object.values(bw).reduce((a, b) => a + b, 0), S = settingOf(ctx), Rr = rarityOf(ctx);
  const base = {};
  for (const b of BAND_KEYS) { const w = pathwayWeights(b, ctx), s = Object.values(w).reduce((a, c) => a + c, 0); for (const [k, x] of Object.entries(w)) base[k] = (base[k] || 0) + (bw[b] / bs) * (x / s); }
  // notables: sequential per-kind rolls
  let pNone = 1; const nb = {};
  for (const [k, N] of Object.entries(NOTABLES)) { const p = pNone * N.chance * (S.notables ?? 1) * (Rr.rare ?? 1); pNone -= p; const s = Object.values(N.pathways).reduce((a, c) => a + c, 0); for (const [pk, w] of Object.entries(N.pathways)) nb[pk] = (nb[pk] || 0) + p * (w / s); }
  const out = {}; for (const k of PATHWAY_KEYS) out[k] = pNone * (base[k] || 0) + (nb[k] || 0);
  return out;
}

export function populationReport(n = 10000, ctx = {}, { seed0 = 1, bodies = 400 } = {}) {
  const people = [];
  for (let i = 0; i < n; i++) people.push(makePerson(seed0 + i * 7919, ctx));
  const R = { n, checks: {} }, ok = (k, v, info) => { R.checks[k] = { ok: !!v, ...(info || {}) }; };
  // (age-wide checks are strict on general courts; a famous run or a college-area court skews the ages
  // and the levels by design, so there they're reported, not enforced)
  const general = !ctx.setting || ctx.setting === 'beach' || ctx.setting === 'neighborhood';
  const strict = (k, v, info) => ok(k, general ? v : true, { ...(info || {}), ...(general ? {} : { enforced: false }) });
  // ---- validity
  const warn = people.filter((p) => p.warnings.length).length;
  const det = JSON.stringify(makePerson(4242, ctx)) === JSON.stringify(makePerson(4242, ctx));
  ok('valid', warn === 0, { warnings: warn });
  ok('deterministic', det);
  ok('noPlayerUnder14', people.every((p) => p.identity.age >= 14));
  // ---- frequencies
  const exp = expectedShares(ctx), cnt = {}; for (const p of people) cnt[p.pathway] = (cnt[p.pathway] || 0) + 1;
  const freq = {}; let freqOk = true;
  for (const k of PATHWAY_KEYS) {
    const e = exp[k] * n, c = cnt[k] || 0; let good;
    if (exp[k] >= 0.01) good = Math.abs(c - e) <= 0.2 * e; else { const [lo, hi] = poisson99(e); good = c >= lo && c <= hi; }
    freq[k] = { exp: +(exp[k] * 100).toFixed(3), got: +((100 * c) / n).toFixed(3), ok: good };
    if (!good) freqOk = false;
  }
  ok('frequencies', freqOk, { freq });
  // ---- heights (casual / beginner / rec men: the non-selected end) vs CDC (+ the small hooper skew)
  const hByAge = {}; for (const p of people) if (p.identity.sex === 'm' && ['casual', 'beginner', 'rec'].includes(p.pathway)) { const a = Math.min(20, p.identity.age); (hByAge[a] ||= []).push(p.body.heightIn); }
  const hOut = {}; let hOk = true;
  for (const a of [14, 15, 16, 17, 20]) { const [med, sd] = heightNorm('m', a), want = med + sd * 0.25, got = median(hByAge[a] || []); const good = Math.abs(got - want) <= 1.2 || !(hByAge[a]?.length > 40); hOut[a] = { want: +want.toFixed(1), got: +got.toFixed(1), n: hByAge[a]?.length || 0, ok: good }; if (!good) hOk = false; }
  ok('heightsVsCdc', hOk, { heights: hOut });
  // ---- outliers: tall 14s, short 20-29s, athletic 35+
  const p14 = people.filter((p) => p.identity.age === 14), tall14 = p14.filter((p) => p.body.heightIn >= 72).length / Math.max(1, p14.length);
  const p2029 = people.filter((p) => p.identity.age >= 20 && p.identity.age <= 29), short = p2029.filter((p) => p.body.heightIn <= 65).length / Math.max(1, p2029.length);
  const athOf = (p) => { const A = p.profile.attrs; return (A.speed + A.accel + A.explosiveness + A.vertical + A.lateral) / 5; };
  const topAth = quant(p2029.map(athOf), 0.85), p35 = people.filter((p) => p.identity.age >= 35), ath35 = p35.filter((p) => athOf(p) >= topAth).length / Math.max(1, p35.length);
  strict('outliers', tall14 >= 0.005 && short >= 0.01 && ath35 >= 0.03, { tall14: +(100 * tall14).toFixed(2), short2029: +(100 * short).toFixed(2), athletic35: +(100 * ath35).toFixed(2) });
  // ---- ability is not predictable from age; beginners at every age
  const adults = people.filter((p) => p.identity.age >= 20 && p.identity.age <= 45), rAge = corr(adults.map((p) => p.identity.age), adults.map((p) => p.ovr));
  const begBand = {}; for (const b of BAND_KEYS) { const g = people.filter((p) => bandOf(p.identity.age) === b); begBand[b] = +((100 * g.filter((p) => p.class.key === 'beginner' || p.class.key === 'newcomer').length) / Math.max(1, g.length)).toFixed(1); }
  strict('ageNotAbility', Math.abs(rAge) < 0.25 && Object.values(begBand).every((x) => x >= 2), { corrAgeOvr: +rAge.toFixed(3), beginnersByBand: begBand });
  // ---- spread inside pathways, overlaps between neighbours
  const by = {}; for (const p of people) (by[p.pathway] ||= []).push(p.ovr);
  const iqr = {}; let spreadOk = true; for (const [k, a] of Object.entries(by)) if (a.length >= 200 && centresOf(PATHWAYS[k].target).skill >= 10) { iqr[k] = +(quant(a, 0.75) - quant(a, 0.25)).toFixed(1); if (iqr[k] < 6) spreadOk = false; }
  const chains = [['beginner', 'casual', 'rec', 'regular', 'compLocal', 'streetballer'], ['jv', 'varsityRole', 'varsityStarter', 'varsityStandout'], ['d3', 'd2', 'd1']];
  const overlaps = {}; let ovOk = true;
  for (const ch of chains) for (let i = 1; i < ch.length; i++) { const a = by[ch[i - 1]] || [], b = by[ch[i]] || []; if (a.length < 30 || b.length < 30) continue; const v = below(a, b); overlaps[`${ch[i]}<${ch[i - 1]}`] = +(100 * v).toFixed(1); if (v < 0.08 || v > 0.45) ovOk = false; }
  const sb = by.streetballer || [], d23 = [...(by.d2 || []), ...(by.d3 || [])], sbWins = sb.length >= 30 && d23.length >= 30 ? 1 - below(d23, sb) : NaN;
  strict('spread', spreadOk, { iqr });
  ok('overlaps', ovOk && (isNaN(sbWins) || (sbWins >= 0.15 && sbWins <= 0.45)), { overlaps, streetballerBeatsD2D3: isNaN(sbWins) ? null : +(100 * sbWins).toFixed(1) });
  // ---- personality and life don't predict ability
  const traits = ['trash', 'respect', 'humor', 'chatty', 'temper', 'hype', 'ego'], tc = {};
  const ad = people.filter((p) => p.identity.age >= 20 && p.identity.age <= 45);       // (within adults: age confounds both)
  for (const t of traits) tc[t] = +corr(ad.map((p) => p.personality.traits[t]), ad.map((p) => p.ovr)).toFixed(3);
  const recAdults = people.filter((p) => p.pathway === 'rec' && p.identity.age >= 26 && p.identity.age <= 45), sit = {};
  for (const p of recAdults) (sit[p.life.situation] ||= []).push(p.ovr);
  const sitMeans = Object.fromEntries(Object.entries(sit).filter(([, a]) => a.length >= 100).map(([k, a]) => [k, +(a.reduce((x, y) => x + y, 0) / a.length).toFixed(1)]));
  const sm = Object.values(sitMeans), sitGap = sm.length ? Math.max(...sm) - Math.min(...sm) : 0;
  ok('independent', Object.values(tc).every((x) => Math.abs(x) < 0.1) && sitGap < 3, { traitCorr: tc, recAdultOvrBySituation: sitMeans });
  // ---- elite prospects: top of their age, can dunk
  const young = people.filter((p) => p.identity.age <= 18), p995 = quant(young.map((p) => p.ovr), 0.995);
  const elite = people.filter((p) => p.pathway === 'national200' || p.pathway === 'eliteNational');
  const eliteMean = elite.length ? elite.reduce((a, p) => a + p.ovr, 0) / elite.length : NaN;
  const dunkers = elite.filter((p) => bodyOf(p.profile.attrs).canDunk).length;
  strict('eliteProspects', !elite.length || (eliteMean >= p995 - 2 && dunkers / elite.length >= 0.8), { n: elite.length, meanOvr: +eliteMean.toFixed(1), youngP995: +p995.toFixed(1), dunk: elite.length ? +(100 * dunkers / elite.length).toFixed(0) : null });
  // ---- outcome anchors: each pathway's median open three / 15 ft / layup vs its anchor
  const anch = {}; let anchOk = true;
  for (const [k, a] of Object.entries(by)) {
    const P = PATHWAYS[k]; if (a.length < 120 || PATHWAYS[k].former) continue;
    const g = people.filter((p) => p.pathway === k && p.identity.sex === 'm' && p.identity.age >= 17);
    if (g.length < 80) continue;
    const t = ANCHORS[P.target], m3 = median(g.map((p) => pctAt('three', p.profile.attrs.shotThree))), m15 = median(g.map((p) => pctAt('mid', p.profile.attrs.shotMid))), ml = median(g.map((p) => pctAt('layup', p.profile.attrs.layup)));
    // (layups checked loosely: open layups saturate early in the engine, so the finishing centre leans on
    // the shooting centre on purpose - see anchors.js)
    const good = Math.abs(m3 - t.open3) <= 3.5 && Math.abs(m15 - t.set15) <= 4 && Math.abs(ml - t.layup) <= 8;
    anch[k] = { open3: [t.open3, +m3.toFixed(1)], set15: [t.set15, +m15.toFixed(1)], layup: [t.layup, +ml.toFixed(1)], ok: good };
    if (!good) anchOk = false;
  }
  ok('anchors', anchOk, { anchors: anch });
  // ---- bodies: standing vertical, sprint, dunkers by pathway (a sample)
  const bodiesBy = {};
  for (const k of ['beginner', 'casual', 'rec', 'regular', 'varsityStarter', 'compLocal', 'streetballer', 'd2', 'd1', 'nba']) {
    const g = people.filter((p) => p.pathway === k && p.identity.sex === 'm' && p.identity.age >= 18 && p.identity.age <= 30).slice(0, bodies);
    if (g.length < 10) continue;
    const bs = g.map((p) => bodyOf(p.profile.attrs));
    bodiesBy[k] = { n: g.length, vertIn: +median(bs.map((b) => b.standVertIn)).toFixed(1), sprint: +median(bs.map((b) => b.sprint)).toFixed(1), dunk: Math.round((100 * bs.filter((b) => b.canDunk).length) / bs.length), heightIn: +median(g.map((p) => p.body.heightIn)).toFixed(1) };
  }
  R.bodies = bodiesBy;
  const vOrder = ['rec', 'varsityStarter', 'd1', 'nba'].filter((k) => bodiesBy[k]).map((k) => bodiesBy[k].vertIn);
  ok('bodiesOrdered', vOrder.every((v, i) => !i || v >= vOrder[i - 1] - 0.5));
  // ---- women present at the configured share
  const f = people.filter((p) => p.identity.sex === 'f').length / n;
  ok('women', Math.abs(f - (ctx.femaleShare ?? FEMALE_SHARE)) < 0.025, { share: +(100 * f).toFixed(1) });
  // ---- classes seen and the ladder
  const cls = {}; for (const p of people) cls[p.class.key] = (cls[p.class.key] || 0) + 1;
  R.classes = Object.fromEntries(Object.entries(cls).sort((a, b) => b[1] - a[1]).map(([k, c]) => [k, +((100 * c) / n).toFixed(2)]));
  const notables = {}; for (const p of people) if (p.notable) notables[p.notable.kind] = (notables[p.notable.kind] || 0) + 1;
  R.notables = notables;
  R.pass = Object.values(R.checks).every((c) => c.ok);
  return R;
}
