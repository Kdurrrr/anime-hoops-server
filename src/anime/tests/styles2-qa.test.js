// Styles volume II QA (A11; directive 08 §17 "Shared tests", §20; docs/anime/styles2-qa.md). Independent of the four
// Style agents' module tests: real headless games on the play layer (?play=1: the B:Z brain + the Styles AI, as the page
// builds them) with all 8 Styles, and a per-frame guard (one game ball, at most one holder, play.ball.integrity()
// clean, no play / layer errors).
//   pairs1v1              all 28 Style pairs in 1v1 AI play: no throws, one holder, the game advances, no stall > 30 s,
//                         every score comes from a judged ball (a cinematic never writes the score)
//   copyMatrix            COPYCAT copies every copyable base move of the 7 others (play layer), uses it, and the
//                         original keeps his own; refused moves and Styles carry a reason
//   copy100Matrix         100% Copy: one awakened move of each other Style borrowed; the menu's refusals have reasons
//   copyExclusions        every kit id of the 8 Styles through canCopy: Copycat refused, no recursion, reasons given
//   visibilityPerception  a hidden PHANTOM in AI play: the opponents' perception (B:Z observer, Styles perception) only
//                         has his last known position
//   hiddenNotInAIView     the Styles AI's decision view (ai/view.js) must not carry a hidden Phantom's real distance
//   cinematicAtBuzzer     an ultimate cinematic (EMPEROR, COPYCAT's Copy Chain) running when the clock ends the match:
//                         one score at most, reservations released, the match ends cleanly
//   determinism           the same seed twice gives the same trace (1v1 and 2v2 with the new Styles)
//   perf8                 sim ms per frame (steps / s) in a 5v5 with all 8 Styles, and with everyone awakened
// The anime game has no stamina: nothing here reads it.
//   node tools/anime-test.mjs styles2-qa
import { makeSim } from './harness.js';
import { guard, padMatch } from './play-qa.test.js';
import { EV } from '../play/contracts.js';
import { createPlayAI } from '../ai/play/brain.js';
import { createStylesAI, loadHints } from '../ai/index.js';
import { loadStyles, VOL123_IDS } from '../styles/index.js';
import { getStyle } from '../core/style.js';
import { getAbility, entryIds, canCopy, copyInfo } from '../core/ability.js';
import { DEV } from '../balance.js';
import { IDS as CC, menu100, poolOf } from '../styles/copycat/pools.js';
import { FORCE as CC_FORCE } from '../styles/copycat/config.js';
// (anime-34: STYLE_IDS now lists vol IV's ids too; this suite stays on the twelve of volumes I-III)
const STYLE_IDS = VOL123_IDS;

const NS = { stopAtOver: false };
const FPS = 60, DT = 1 / FPS;
const r2 = (x) => (x == null ? x : Math.round(x * 100) / 100);
const r3 = (x) => (x == null ? x : Math.round(x * 1000) / 1000);
const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
const withDev = async (fn) => { const was = DEV.on; DEV.on = true; try { return await fn(); } finally { DEV.on = was; } };
const NEW4 = ['emperor', 'copycat', 'giant', 'phantom'];
// the 8 Styles of directives 06 and 08: this file's matrices. Directive 10's four (ace, star, gold, thief) and their
// pairs / copies are in styles3-qa.test.js (pairs, copyNew); copyExclusions below runs over all twelve
const VOL3 = ['ace', 'star', 'gold', 'thief'];
const OLD8 = () => STYLE_IDS.filter((id) => !VOL3.includes(id));

let loaded = null;
const loadAll = () => (loaded ||= loadStyles((e) => { throw e; }).then(() => loadHints()));

// ---------------------------------------------------------------- a page-built match with chosen Styles
// as play-qa's pageMatch (the page's construction), but the Styles are given: home[0] is 'you' (an AI here)
async function playMatch(mode, { seed = 1, home, away, difficulty = 'normal' }) {
  await loadAll();
  const sim = await makeSim({ seed, mode: 'practice', you: { brain: 'idle' }, play: true });
  sim.you.ball = null; sim.world.remove(sim.you);
  for (const b of [...sim.balls]) sim.balls.splice(sim.balls.indexOf(b), 1);
  const stylesAI = createStylesAI({ layer: sim.layer, world: sim.world, getMatch: () => sim.match, isHuman: () => false, seed, difficulty, hooks: sim.hooks, autoLoad: false });
  const ai = createPlayAI(sim.play, { difficulty, styles: stylesAI, seed });
  sim.world.add(sim.you, null);
  const m = sim.play.match.start({ mode, sim, seed: 500 + seed, styles: { home: [null, ...home.slice(1)], away }, brainFor: (a, info) => ai.brainFor(a, info) });
  sim.match = m;
  ai.attach(sim.you, { team: 0, slot: 0 });
  if (home[0]) sim.layer.equip(sim.you, home[0]);
  const dispose0 = sim.dispose;
  sim.dispose = () => { m?.stop(); ai.dispose(); stylesAI.dispose(); dispose0(); };
  Object.assign(sim, { ai, stylesAI, m });
  return sim;
}
const everyone = (m) => [...m.teams[0], ...m.teams[1]];

// ---------------------------------------------------------------- one watched AI game
// guard + stalls + score audit + what each Style started + (optional) a hidden Phantom's perception by the opponents
function watchGame(sim, { vis = false } = {}) {
  const m = sim.m, L = sim.layer, V = L.visibility;
  const R = { thrown: 0, errs: [], longest: 0, longestWhat: null, key: null, keyT: 0, team: null, possChanges: 0, points: 0, used: {}, games: 0,
    audit: { scores: 0, judgedMade: 0, bad: 0, ex: [], inReserve: 0 }, vis: { samples: 0, moved: 0, bodyLeak: 0, laggedLeak: 0, viewLeak: 0, noLastKnown: 0, ex: [] } };
  const G = guard(sim, () => m);
  const use = (p, k) => { const s = L.styleOf(p)?.id; if (!s) return; const u = (R.used[s] ||= {}); u[k] = (u[k] || 0) + 1; };
  const offs = [
    L.bus.on('ability:start', (e) => use(e.who, e.ab?.id)),
    L.bus.on('awaken:start', (e) => use(e.who, 'awaken')),
    L.bus.on('zone:on', (e) => use(e.who, 'zone')),
    L.bus.on(EV.MATCH + 'score', (e) => { R.audit.scores++; R.frameScore = (R.frameScore || 0) + (e.pts || 0); if (sim.play.reserve.list().length) R.audit.inReserve++; }),
  ];
  // the world's judged baskets (what AnimeMatch.update counts): a made judged ball, this frame
  const onEv = (list) => { for (const e of list) if (e.k === 'judged' && e.made) R.frameJudged = (R.frameJudged || 0) + 1; };
  sim.hooks.events.push(onEv);
  let lastSum = m.score[0] + m.score[1], n = 0;
  R.tick = () => {
    n++;
    // score audit: the score moves only by match:score events, and never more of them than judged made balls
    const sum = m.score[0] + m.score[1], d = sum - lastSum;
    if (d > 0) R.points += d;
    if (d !== 0 && d !== (R.frameScore || 0) && m.state !== 'rematch') { R.audit.bad++; if (R.audit.ex.length < 3) R.audit.ex.push({ t: r2(sim.world.time), d, events: R.frameScore || 0 }); }
    if ((R.frameScore ? 1 : 0) > (R.frameJudged || 0)) { R.audit.bad++; if (R.audit.ex.length < 3) R.audit.ex.push({ t: r2(sim.world.time), scoreNoJudged: true }); }
    R.audit.judgedMade += R.frameJudged || 0;
    R.frameScore = 0; R.frameJudged = 0; lastSum = sum;
    // stalls: the same match state with the same team on (or last on) the ball
    const H = sim.play.holder(), tm = H ? m.teamOf(H) : R.team;
    if (H && tm !== R.team && R.team != null) R.possChanges++;
    R.team = tm;
    const key = `${m.state}/${tm}`;
    if (key !== R.key) { R.key = key; R.keyT = 0; } else { R.keyT += DT; if (R.keyT > R.longest) { R.longest = R.keyT; R.longestWhat = key; } }
    if (vis && n % 6 === 0) visSample();
  };
  // a hidden Phantom, as each opponent's AI perceives him
  function visSample() {
    for (const ph of everyone(m)) {
      if (L.styleOf(ph)?.id !== 'phantom' || !V.any()) continue;
      for (const X of everyone(m)) {
        if (m.teamOf(X) === m.teamOf(ph) || V.canSee(X, ph)) continue;
        R.vis.samples++;
        const lk = sim.ai.observer.lastKnown(ph);
        if (!lk) { R.vis.noLastKnown++; continue; }
        if (dist(lk, ph.pos) < 3) continue;                 // he hasn't moved away from where he vanished: nothing to leak
        R.vis.moved++;
        const PB = sim.ai.brains.get(X);
        const body = PB?.seenBody?.(ph);
        if (body && !body.hidden && dist(body, ph.pos) < 1) { R.vis.bodyLeak++; if (R.vis.ex.length < 4) R.vis.ex.push({ t: r2(sim.world.time), X: X.name, kind: 'observer.body', real: [r2(ph.pos.x), r2(ph.pos.y)], seen: [r2(body.x), r2(body.y)] }); }
        const v = sim.stylesAI.view(X), o = v?.them?.find((q) => q.p === ph);
        if (o) {
          const lg = o.lagged;
          if (!lg || !lg.hidden || dist(lg, ph.pos) < 1) { R.vis.laggedLeak++; if (R.vis.ex.length < 4) R.vis.ex.push({ t: r2(sim.world.time), X: X.name, kind: 'per.lagged', lagged: lg && [r2(lg.x), r2(lg.y), !!lg.hidden] }); }
          const dReal = dist(X.pos, ph.pos), dLk = dist(X.pos, lk);
          if (Math.abs(o.d - dReal) < 0.5 && Math.abs(dReal - dLk) > 2) { R.vis.viewLeak++; if (R.vis.ex.length < 6) R.vis.ex.push({ t: r2(sim.world.time), X: X.name, kind: 'view.them.d', d: r2(o.d), real: r2(dReal), lastKnown: r2(dLk) }); }
        }
      }
    }
  }
  R.G = G;
  R.off = () => { offs.forEach((o) => o()); const i = sim.hooks.events.indexOf(onEv); if (i >= 0) sim.hooks.events.splice(i, 1); G.off(); };
  return R;
}
const errsOf = (sim) => ({ play: sim.play.errors.length, layer: sim.layer.errors.length, stylesAI: sim.stylesAI?.errors.length ?? 0,
  first: [...sim.play.errors.map((e) => `play ${e.where}: ${String(e.error?.stack || e.error).slice(0, 300)}`), ...sim.layer.errors.map((e) => `layer ${e.where}: ${String(e.error?.stack || e.error).slice(0, 300)}`), ...(sim.stylesAI?.errors || []).map((e) => `stylesAI ${e.where}: ${String(e.error).slice(0, 300)}`)][0] || null });

// play `secs` of AI basketball, meters refilled every `refill` s (dev) so the kits come out; stop at the results
async function aiGame(mode, { seed, home, away, secs = 60, refill = 12, vis = false, each = null }) {
  const sim = await playMatch(mode, { seed, home, away });
  const R = watchGame(sim, { vis });
  let rt = 0;
  try {
    await withDev(() => sim.run(secs, (s) => {
      R.tick();
      if (each) each(s, R);
      if ((rt += DT) > refill) { rt = 0; for (const q of everyone(sim.m)) s.layer.dev.refill(q, 'both'); }
      if (sim.m.state === 'results') { R.games++; return false; }
      return undefined;
    }, NS));
  } catch (e) { R.thrown++; R.errs.push(String(e?.stack || e).slice(0, 500)); }
  const out = { mode, seed, styles: `${home.join('/')} v ${away.join('/')}`, thrown: R.thrown, errs: R.errs, errors: errsOf(sim), guard: R.G.brief(), guardOk: R.G.ok(),
    longest: r2(R.longest), longestWhat: R.longestWhat, points: R.points, score: [...sim.m.score], possChanges: R.possChanges, state: sim.m.state,
    audit: R.audit, used: R.used, vis: R.vis, activations: sim.stylesAI.stats.activations };
  R.off(); sim.dispose();
  return out;
}
const cleanGame = (o) => o.thrown === 0 && o.guardOk && !o.errors.play && !o.errors.layer && !o.errors.stylesAI && o.longest < 30
  && (o.points > 0 || o.possChanges >= 2) && o.audit.bad === 0;

// ---------------------------------------------------------------- a practice court on the play layer, for staged checks
// you (team 0) wear `style`, `hold` brain; others idle. place by D ft out from hoop 0's rim, lat ft across
async function practice({ seed = 5, style }) {
  await loadAll();
  const sim = await makeSim({ seed, mode: 'practice', play: true, you: { style, brain: () => ({ hold: true }) } });
  if (!sim.layer.play) sim.layer.play = sim.play;
  sim.you.animeTeam = 0;
  const h = sim.hoops[0], c = h.rimCenter();
  const spot = (D, lat = 0) => ({ x: c.x + h.dir * D, y: c.y + lat });
  const put = (p, at, faceTo = c) => { const f = Math.atan2(faceTo.y - at.y, faceTo.x - at.x); sim.layer.engine.blink(p, at.x, at.y, { anywhere: true, stop: true, face: f }); p.facing = p.bodyFacing = f; p.vel.x = 0; p.vel.y = 0; };
  const add = (name, at, { team = 1, style: st = null, faceTo = sim.you.pos } = {}) => {
    const a = sim.add({ name, x: at.x, y: at.y, brain: 'idle' });
    a.animeTeam = team; put(a, at, faceTo);
    if (st) sim.layer.equip(a, st);
    return a;
  };
  const give = (to) => {
    const H = sim.world.athletes.find((a) => a.ball);
    if (H === to) return;
    if (H) sim.play.ball.transfer(H, to, 'test', { force: true, teammate: true });
    else sim.play.ball.restart(to, {});
  };
  return { sim, L: sim.layer, h, c, spot, put, add, give, G: guard(sim, () => null) };
}
const recOf = (p, id) => { const r = p.anime?.abil?.get(id); return r ? { charges: r.charges, cd: r3(r.cd), uses: r.uses ?? null } : null; };
const sameRec = (a, b) => JSON.stringify(a) === JSON.stringify(b);

// one Copy of `id` from a player of `style`, then Copycat uses it (play layer)
async function copyOne(style, id, seed) {
  const C0 = await practice({ seed, style: 'copycat' });
  const { sim, L, spot, put, add, give, G } = C0, C = sim.you;
  try {
    put(C, spot(28, 0));
    const T = add('T', spot(19, 0), { style });
    const M = add('M', spot(24, 14), { team: 0 });
    const ab = getAbility(id), ball = ab?.requires?.ball || 'any';
    give(ball === 'none' || ball === 'opp' ? T : C);
    sim.run(0.2, null, NS);
    const tBefore = recOf(T, id);
    await withDev(() => L.dev.force(C, CC_FORCE.pick, id));
    const r = L.activate(C, 'a1', { who: T });
    sim.run(0.5, null, NS);
    const cur = L.abilities.current(C, 'a1'), br = L.abilities.borrowedIn?.(C, 'a1') || L.state(C).slots.a1?.borrowed || null;
    const tMid = recOf(T, id);
    // use the copy: toward the defender (and the rim), the team-mate as a pass target
    const u = L.activate(C, 'a1', { dir: { x: T.pos.x - C.pos.x, y: T.pos.y - C.pos.y }, who: T, to: M });
    sim.run(2.5, null, NS);
    const tAfter = recOf(T, id), cRec = recOf(C, id);
    // the original still has it: his own check is not refused for a cooldown
    const tCheck = L.check(T, Object.entries(getStyle(style).slots).find(([, e]) => entryIds(e).includes(id))?.[0] || 'a1', {});
    const errs = errsOf({ play: sim.play, layer: L });
    return { id, copied: r.ok && cur === id, r: r.ok || r.reason, slot: cur, origin: br?.origin ?? null, used: u.ok || u.reason, cRec,
      originalUntouched: sameRec(tBefore, tMid) && sameRec(tBefore, tAfter), tRec: tAfter, tCheck: tCheck.ok || tCheck.reason,
      guard: G.ok(), errors: errs.play + errs.layer, firstError: errs.first };
  } finally { G.off(); sim.dispose(); }
}

// a deterministic trace of an AI game (positions every 30 frames, score, holder, decisions)
async function trace(mode, { seed, home, away, secs }) {
  const sim = await playMatch(mode, { seed, home, away });
  let h = 2166136261, n = 0, rt = 0;
  const mix = (s) => { for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619) >>> 0; } };
  try {
    await withDev(() => sim.run(secs, (s) => {
      if ((rt += DT) > 10) { rt = 0; for (const q of everyone(sim.m)) s.layer.dev.refill(q, 'both'); }
      if (++n % 30) return;
      for (const a of everyone(sim.m)) mix(`${a.name}:${a.pos.x.toFixed(6)},${a.pos.y.toFixed(6)},${(a.z || 0).toFixed(6)}`);
      mix(`${sim.m.score}|${sim.play.holder()?.name ?? '-'}|${sim.m.state}`);
    }, NS));
    for (const d of sim.stylesAI.decisions) mix(`${d.t}${d.who}${d.id}`);
    return { hash: h.toString(16), score: [...sim.m.score], decisions: sim.stylesAI.decisions.length, t: r2(sim.world.time) };
  } finally { sim.dispose(); }
}

// ---------------------------------------------------------------- the tests
export const tests = {
  // ================================================================ 1. the 28 pairs, 1v1, AI vs AI, play layer
  async pairs1v1() {
    const games = [], used = {};
    let k = 0;
    const ids = OLD8();
    for (let i = 0; i < ids.length; i++) for (let j = i + 1; j < ids.length; j++) {
      const a = ids[i], b = ids[j];
      const o = await aiGame('1v1', { seed: 2000 + k++, home: [a], away: [b], secs: 60 });
      for (const [s, u] of Object.entries(o.used)) for (const [x, c] of Object.entries(u)) { const m = (used[s] ||= {}); m[x] = (m[x] || 0) + c; }
      games.push(o);
    }
    const bad = games.filter((o) => !cleanGame(o));
    const silent = ids.filter((s) => !Object.keys(used[s] || {}).some((x) => x !== 'awaken' && x !== 'zone'));
    const brief = games.map((o) => `${o.styles}: ${o.score.join('-')} poss ${o.possChanges} longest ${o.longest}s (${o.longestWhat}) acts ${o.activations} audit ${o.audit.scores}/${o.audit.judgedMade}${o.audit.bad ? ' BAD' : ''} err ${o.thrown}/${o.errors.play}/${o.errors.layer}/${o.errors.stylesAI}${o.guardOk ? '' : ' GUARD'}`);
    return { ok: bad.length === 0 && silent.length === 0, pairs: games.length, bad: bad.map((o) => ({ styles: o.styles, seed: o.seed, longest: o.longest, longestWhat: o.longestWhat, points: o.points, possChanges: o.possChanges, guard: o.guard, errors: o.errors, errs: o.errs, audit: o.audit })), silent, games: brief, used };
  },

  // ================================================================ 2. copy interactions
  // every copyable BASE move of the 7 other Styles: copied (forced pick), in C with its origin, used by Copycat (the
  // use may be refused by the move's own rules: it must say why), the original player's record untouched
  async copyMatrix() {
    const rows = [], refused = [];
    let seed = 300;
    for (const st of OLD8()) {
      if (st === 'copycat') continue;
      const pool = poolOf({ styleOf: () => getStyle(st) }, {}, 'base');
      for (const x of pool.refused) refused.push({ style: st, id: x.id, reason: x.reason });
      for (const id of pool.ids) rows.push({ style: st, ...(await copyOne(st, id, seed++)) });
    }
    const bad = rows.filter((r) => !r.copied || r.origin !== r.style || !r.originalUntouched || !r.guard || r.errors || (r.used !== true && !(typeof r.used === 'string' && r.used.length)));
    const ok = rows.length >= 14 && bad.length === 0 && refused.every((x) => x.reason);
    return { ok, copied: rows.length, usedOk: rows.filter((r) => r.used === true).length, bad, refused,
      rows: rows.map((r) => `${r.id}: ${r.copied ? 'copied' : 'NOT ' + r.r} used=${r.used} orig=${r.originalUntouched ? 'kept' : 'CHANGED'} T=${r.tCheck}`) };
  },

  // 100% Copy: for each other Style on the court, one of its awakened / ultimate moves borrowed through the AI's pick
  // path (intent.pick); the menu lists every awakened move of the Styles present, refusals with a reason
  async copy100Matrix() {
    const rows = [];
    let seed = 400;
    for (const st of OLD8()) {
      if (st === 'copycat') continue;
      const C0 = await practice({ seed: seed++, style: 'copycat' });
      const { sim, L, spot, put, add, give, G } = C0, C = sim.you;
      try {
        put(C, spot(28, 0));
        add('T', spot(19, 0), { style: st });
        add('M', spot(24, 14), { team: 0 });
        give(C); sim.run(0.2, null, NS);
        const aw = await withDev(() => { L.dev.refill(C, 'awaken'); return L.activate(C, 'awaken'); });
        sim.run(4, null, NS);                                    // (the Awakening's cinematic)
        const menu = menu100(L, C).filter((e) => e.origin === st);
        const pick = menu.find((e) => e.compatible);
        let r = null, cur = null;
        if (pick) { r = L.activate(C, 'a1', { pick: pick.id }); sim.run(0.6, null, NS); cur = L.abilities.current(C, 'a1'); }
        const errs = errsOf({ play: sim.play, layer: L });
        rows.push({ style: st, awaken: aw.ok || aw.reason, menu: menu.map((e) => (e.compatible ? e.id : `${e.id} (refused: ${e.reason})`)), pick: pick?.id ?? null, r: r ? r.ok || r.reason : null, slot: cur,
          refusalsHaveReason: menu.every((e) => e.compatible || !!e.reason), guard: G.ok(), errors: errs.play + errs.layer, firstError: errs.first });
      } finally { G.off(); sim.dispose(); }
    }
    const bad = rows.filter((x) => x.awaken !== true || !x.menu.length || !x.refusalsHaveReason || !x.guard || x.errors || (x.pick && (x.r !== true || x.slot !== x.pick)));
    return { ok: bad.length === 0 && rows.filter((x) => x.pick).length >= 6, rows, bad: bad.map((x) => x.style) };
  },

  // every kit id of the 8 Styles: Copycat's own refused (style excluded / recursive), every refusal with a reason; a
  // Copy aimed at another COPYCAT refused 'style excluded' (play layer)
  async copyExclusions() {
    const table = {};
    for (const st of STYLE_IDS) {
      const S = getStyle(st);
      const ids = [...new Set([...Object.values(S.slots || {}), ...Object.values(S.awakening?.slots || {})].flatMap(entryIds))];
      for (const id of ids) { const w = canCopy(id, { by: CC.copy }); table[id] = w; }
    }
    const ccIds = Object.keys(table).filter((id) => id.startsWith('copycat.'));
    const recursive = canCopy(CC.copy, { by: CC.copy100 });
    const C0 = await practice({ seed: 450, style: 'copycat' });
    let vsCopycat;
    try {
      const { sim, L, spot, put, add, give } = C0, C = sim.you;
      put(C, spot(28, 0)); const T = add('T', spot(19, 0), { style: 'copycat' }); give(C); sim.run(0.2, null, NS);
      const r = L.activate(C, 'a1', { who: T });
      sim.run(0.5, null, NS);
      vsCopycat = { r: r.ok || r.reason, slot: L.abilities.current(C, 'a1') };
    } finally { C0.G.off(); C0.sim.dispose(); }
    const notCopyable = Object.entries(table).filter(([, w]) => w).map(([id, w]) => `${id}: ${w}`);
    const ok = ccIds.every((id) => table[id]) && !!recursive && vsCopycat.r === 'style excluded' && vsCopycat.slot === CC.copy
      && Object.entries(table).every(([id, w]) => w === null || (typeof w === 'string' && w.length)) && Object.keys(table).every((id) => copyInfo(id));
    return { ok, kitIds: Object.keys(table).length, notCopyable, recursive, vsCopycat };
  },

  // ================================================================ 3. visibility
  // a hidden PHANTOM in 2v2 AI play (Phantom First by the AI, and forced off the ball every 6 s): every 6th frame, for
  // each opponent who can't see him and once he has moved 3 ft from where he vanished, the B:Z observer's body and
  // the Styles perception's lagged sample must be the last known one, never the real one
  async visibilityPerception() {
    const games = [];
    for (const [seed, home, away] of [[61, ['phantom', 'jackpot'], ['sniper', 'giant']], [62, ['emperor', 'phantom'], ['phantom', 'copycat']], [63, ['phantom', 'lock'], ['flash', 'emperor']]]) {
      let ft = 0;
      const each = (s) => {
        if ((ft += DT) < 6) return;
        ft = 0;
        for (const ph of everyone(s.m)) if (s.layer.styleOf(ph)?.id === 'phantom' && !ph.ball && s.layer.abilities.current(ph, 'a1') === 'phantom.first') { s.layer.dev.refill(ph, 'both'); s.layer.abilities.resetCooldown?.(ph, 'phantom.first'); s.layer.activate(ph, 'a1', {}); }
      };
      games.push(await aiGame('2v2', { seed, home, away, secs: 60, vis: true, each }));
    }
    const sum = (k) => games.reduce((a, o) => a + o.vis[k], 0);
    const ok = games.every((o) => o.thrown === 0 && o.guardOk && !o.errors.play && !o.errors.layer && !o.errors.stylesAI) && sum('moved') >= 20 && sum('bodyLeak') === 0 && sum('laggedLeak') === 0 && sum('noLastKnown') === 0;
    return { ok, samples: sum('samples'), moved: sum('moved'), bodyLeak: sum('bodyLeak'), laggedLeak: sum('laggedLeak'), noLastKnown: sum('noLastKnown'), viewLeak: sum('viewLeak'),
      games: games.map((o) => ({ styles: o.styles, score: o.score, phantomUsed: o.used.phantom, vis: o.vis, errors: o.errors })) };
  },
  // the same games: the Styles AI's decision view (ai/view.js them[].d, toHoop, open) is built from q.pos, so a hidden
  // Phantom's REAL distance reaches every want(). Fails while the leak is there (styles2-qa.md F2)
  async hiddenNotInAIView() {
    let ft = 0;
    const each = (s) => {
      if ((ft += DT) < 6) return;
      ft = 0;
      for (const ph of everyone(s.m)) if (s.layer.styleOf(ph)?.id === 'phantom' && !ph.ball && s.layer.abilities.current(ph, 'a1') === 'phantom.first') { s.layer.dev.refill(ph, 'both'); s.layer.abilities.resetCooldown?.(ph, 'phantom.first'); s.layer.activate(ph, 'a1', {}); }
    };
    const o = await aiGame('2v2', { seed: 61, home: ['phantom', 'jackpot'], away: ['sniper', 'giant'], secs: 60, vis: true, each });
    return { ok: o.vis.moved > 0 && o.vis.viewLeak === 0, moved: o.vis.moved, viewLeak: o.vis.viewLeak, ex: o.vis.ex.filter((e) => e.kind === 'view.them.d') };
  },

  // ================================================================ 4. a cinematic at the buzzer (reserve / cinematic never scores twice)
  // 1v1 match on pads: the user's ultimate (EMPEROR's EMPEROR, COPYCAT's Copy Chain) starts, then the clock runs out
  // mid-cinematic (the defender leads, so no sudden death): the match ends, the score moves by one basket at most,
  // only through a judged ball, every reservation is released, nobody keeps the ball after the results
  async cinematicAtBuzzer() {
    const rows = [];
    for (const [style, slot, seed] of [['emperor', 'a3', 31], ['copycat', 'a3', 32]]) {
      const { sim, m } = await padMatch('1v1', { seed });
      try {
        const L = sim.layer, [A] = m.teams[0], [D] = m.teams[1];
        L.equip(A, style);
        const h = m.attack[0], c = h.rimCenter();
        const at = (q, Dft, lat = 0, faceTo = c) => { const x = c.x + h.dir * Dft, y = c.y + lat, f = Math.atan2(faceTo.y - y, faceTo.x - x); sim.play.engine.blink(q, x, y, { anywhere: true, stop: true, face: f }); q.facing = q.bodyFacing = f; q.vel.x = 0; q.vel.y = 0; };
        if (!A.ball) { const H = sim.play.holder(); if (H) sim.play.ball.transfer(H, A, 'test', { force: true }); else sim.play.ball.restart(A, {}); }
        at(A, 26, 0); at(D, 18, 0, A.pos);
        sim.run(0.2, null, NS);
        const G = guard(sim, () => m);
        const scores = [], judged = [];
        const off = L.bus.on(EV.MATCH + 'score', (e) => scores.push({ t: r2(sim.world.time), pts: e.pts, state: m.state }));
        const onEv = (list) => { for (const e of list) if (e.k === 'judged' && e.made) judged.push(r2(sim.world.time)); };
        sim.hooks.events.push(onEv);
        m.score[1] = 5;                                         // the defender leads by more than one basket
        const aw = await withDev(() => { L.dev.refill(A, 'awaken'); return L.activate(A, 'awaken'); });
        sim.run(4, null, NS);                                    // (the Awakening's cinematic)
        if (!A.ball) { const H = sim.play.holder(); if (H) sim.play.ball.transfer(H, A, 'test', { force: true }); }
        at(A, 26, 0); at(D, 18, 0, A.pos); sim.run(0.1, null, NS);
        const before = [...m.score];
        const r = L.activate(A, slot, {});
        sim.run(0.6, null, NS);
        const midReserves = sim.play.reserve.list().length;
        m.clock = 0.25;                                          // the buzzer, mid-cinematic
        sim.until(() => m.state === 'results', 12);
        sim.run(3, null, NS);
        off(); const i = sim.hooks.events.indexOf(onEv); if (i >= 0) sim.hooks.events.splice(i, 1);
        const dScore = m.score[0] + m.score[1] - before[0] - before[1];
        const errs = errsOf({ play: sim.play, layer: L });
        rows.push({ style, awaken: aw.ok || aw.reason, r: r.ok || r.reason, midReserves, state: m.state, scores, judged: judged.length, dScore,
          reservesAfter: sim.play.reserve.list().length, holderAfter: sim.play.holder()?.name ?? null, guard: G.ok(), guardBrief: G.brief(), errors: errs.play + errs.layer, firstError: errs.first });
        G.off();
      } finally { sim.dispose(); }
    }
    const good = (x) => x.awaken === true && x.r === true && x.state === 'results' && x.scores.length <= 1 && x.scores.length <= x.judged && x.dScore <= 3
      && x.reservesAfter === 0 && !x.holderAfter && x.guard && !x.errors;
    return { ok: rows.every(good), rows };
  },

  // ================================================================ 5. determinism
  async determinism() {
    const cases = [
      ['1v1', { seed: 71, home: ['emperor'], away: ['phantom'], secs: 30 }],
      ['1v1', { seed: 72, home: ['copycat'], away: ['giant'], secs: 30 }],
      ['2v2', { seed: 73, home: ['copycat', 'giant'], away: ['phantom', 'emperor'], secs: 30 }],
    ];
    const rows = [];
    for (const [mode, o] of cases) { const a = await trace(mode, o), b = await trace(mode, o); rows.push({ mode, styles: `${o.home.join('/')} v ${o.away.join('/')}`, a, b, same: a.hash === b.hash && a.decisions === b.decisions }); }
    return { ok: rows.every((x) => x.same && x.a.decisions > 0), rows };
  },

  // ================================================================ 6. performance with 8 Styles
  // the page's 5v5 (play layer, B:Z brain, Styles AI) with all 8 Styles on the court (the four new ones on both
  // sides), 20 s measured after 4 s; then the same with every Zone and Awakening turned on. Budget: 8 ms / frame avg
  async perf8() {
    const home = ['emperor', 'copycat', 'giant', 'phantom', 'jackpot'], away = ['giant', 'phantom', 'emperor', 'copycat', 'sniper'];
    const sim = await playMatch('5v5', { seed: 81, home, away });
    // (lock and flash: a 3v3 alongside so every Style is measured at least once)
    const meas = (s, secs) => {
      const times = [];
      for (let i = 0; i < secs * FPS; i++) { const t0 = performance.now(); s.frame(DT); times.push(performance.now() - t0); }
      times.sort((a, b) => a - b);
      const avg = times.reduce((a, b) => a + b, 0) / times.length;
      return { avg: r3(avg), p95: r3(times[Math.floor(times.length * 0.95)]), max: r3(times[times.length - 1]), stepsPerSec: Math.round(1000 / avg) };
    };
    let base, awake, G, gOk = false, gB = null;
    try {
      sim.run(4, null, NS);
      G = guard(sim, () => sim.m);
      base = meas(sim, 20);
      await withDev(() => { for (const q of everyone(sim.m)) { sim.layer.dev.refill(q, 'both'); sim.layer.activate(q, 'zone'); sim.layer.activate(q, 'awaken'); } });
      awake = meas(sim, 10);
      awake.awake = everyone(sim.m).filter((q) => sim.layer.state(q)?.awaken?.active).length;
      awake.zones = everyone(sim.m).filter((q) => sim.layer.state(q)?.zone?.active).length;
      gOk = G.ok(); gB = G.brief();
    } finally { sim.dispose(); }
    const sim3 = await playMatch('3v3', { seed: 82, home: ['lock', 'flash', 'phantom'], away: ['jackpot', 'sniper', 'giant'] });
    let three;
    try { sim3.run(4, null, NS); three = meas(sim3, 15); } finally { sim3.dispose(); }
    const ok = base.avg < 8 && awake.avg < 8 && three.avg < 8 && gOk;
    return { ok, msPerFrame5v5: base, everyoneAwake5v5: awake, msPerFrame3v3: three, guard: gB };
  },
};

export const helpers = { playMatch, aiGame, watchGame, copyOne, trace };
