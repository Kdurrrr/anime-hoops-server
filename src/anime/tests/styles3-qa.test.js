// Styles volume III QA (A11; directive 10 §13, §14, §17, §20; docs/anime/styles3-qa.md). Independent of the four Style
// agents' module tests: real headless games on the play layer (?play=1 and the room: the B:Z brain + the Styles AI, as
// the page builds them) with the twelve Styles, and staged cross-Style interactions on the play layer. Every game and
// staging runs a per-frame guard (one game ball, at most one holder, play.ball.integrity() clean, no play / layer
// errors) and, in AI games, a stuck-state watch (no plan, link, reservation, clock hold or input hold that outlives its
// own bound).
//   pairs                 each new Style (ace, star, gold, thief) against each of the 12, 1v1 AI vs AI (42 pairs)
//   teams                 2v2 / 3v3 / 5v5 AI games with the new Styles beside and against all 12 (two Thieves, Phantom +
//                         Star, every Style on a court); what the AI used is reported
//   thiefMatrix           THIEF pillages every base move of the 10 other stealable Styles after the victim really used
//                         it: stolen instance in C, independent runtime, the original suppressed (only it), restored on
//                         time with its cooldown untouched; Copycat refused; awakened moves refused
//   thiefLimited          Limited Styles: refused by ordinary Pillage, allowed under Devour and Total Theft
//   copyNew               COPYCAT copies every copyable base move of the four new Styles and uses it; 100% Copy lists
//                         their awakened moves (refusals with a reason)
//   thiefVsCopycat        Thief can't pillage Copycat (also not a copied move); Copycat can't copy Thief's stolen instance
//   twoThieves            two Thieves on the same move: an order, two identified sources, bounded suppression, free after
//   suppressionCleanup    unequip, leave, disconnect (release), match end: every suppression a Thief placed is lifted
//   goldReturnLeave       Gold's Elbow Pass receiver leaves the game while he holds it: the link ends, no Return Pass,
//                         one ball
//   starPhantomMatch      the chemical reaction in a real 2v2 match with defenders; not-sprinting fallback; a Star on
//                         the other team is never the partner
//   starAerial            Sky Leap against Giant for a high ball, Sky Leap against a Sniper's high arc (no automatic
//                         interception), Self-Oop with Lock's Hands Up in front: one ball, one score at most
//   aceHundredDisconnect  100% Drive planning in a match, then the planner's seat is released (a disconnect): the plan
//                         ends at once, the clock and every held player run again
//   pillageAfterCommit    (lead's browser report) a Pillage a moment after the rival's move commits steals it
//   mpRooms               the room (net/room.js) with all 12 Styles dealt over two 5v5 rooms: authority and replica
//                         equal hashes every second with humans mashing every key; a late joiner fast-forwards to the
//                         same hashes; 3v3 and 2v2 rooms with the new Styles; a 100% Drive plan whose human disconnects
//                         (the room waits for a safe point: the plan runs to its length cap, then the seat goes to recovery)
//   determinism           the same seed twice gives the same trace (play layer, new Styles)
//   perf12                sim ms per frame, 5v5 with the new Styles on both sides, then every Zone on and each player
//                         handed the ball and awakened in turn (most Awakenings need the ball); fx stress
//                         (12 vol III auras awakened + zones, impacts) with fx counts()
// The anime game has no stamina: nothing here reads it.
//   node tools/anime-test.mjs styles3-qa
import { Worker } from 'node:worker_threads';
import { makeSim } from './harness.js';
import { guard, padMatch } from './play-qa.test.js';
import { helpers as Q2 } from './styles2-qa.test.js';
import { EV } from '../play/contracts.js';
import { SHOOT_EV } from '../play/shoot.js';
import { loadStyles, VOL123_IDS } from '../styles/index.js';
import { getStyle, registerStyle } from '../core/style.js';
import { getAbility, entryIds, canCopy, registerAbility, cooldownKey } from '../core/ability.js';
import { canSteal } from '../core/theft.js';
import { SUPPRESS } from '../core/ability.js';
import { DEV } from '../balance.js';
import { menu100, poolOf } from '../styles/copycat/pools.js';
import * as TH from '../styles/thief/index.js';
import { TOAST as TT, PILLAGE } from '../styles/thief/config.js';
// (anime-34: STYLE_IDS now lists vol IV's ids too; this suite stays on the twelve of volumes I-III)
const STYLE_IDS = VOL123_IDS;

const NS = { stopAtOver: false };
const FPS = 60, DT = 1 / FPS;
const r2 = (x) => (x == null ? x : Math.round(x * 100) / 100);
const r3 = (x) => (x == null ? x : Math.round(x * 1000) / 1000);
const D2 = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
const withDev = async (fn) => { const was = DEV.on; DEV.on = true; try { return await fn(); } finally { DEV.on = was; } };
export const NEW = ['ace', 'star', 'gold', 'thief'];

let loaded = null;
const loadAll = () => (loaded ||= loadStyles((e) => { throw e; }));
const everyone = (m) => [...m.teams[0], ...m.teams[1]];
const errsOf = (sim) => ({ play: sim.play.errors.length, layer: sim.layer.errors.length, stylesAI: sim.stylesAI?.errors.length ?? 0,
  first: [...sim.play.errors.map((e) => `play ${e.where}: ${String(e.error?.stack || e.error).slice(0, 300)}`), ...sim.layer.errors.map((e) => `layer ${e.where}: ${String(e.error?.stack || e.error).slice(0, 300)}`), ...(sim.stylesAI?.errors || []).map((e) => `stylesAI ${e.where}: ${String(e.error).slice(0, 300)}`)][0] || null });

// a hidden Limited victim Style for thiefLimited (ids distinct from the other test files: all load in one run)
registerAbility({ id: 'q3l.jab', name: 'Q3L JAB', kind: 'base', cooldown: 12, phases: [['go', 0.1]] });
registerStyle({ id: 'q3l', name: 'Q3L', hidden: true, limited: true, slots: { a1: 'q3l.jab' }, zones: [] });

// ---------------------------------------------------------------- stuck-state watch (every frame)
// how long each plan, link, reservation, clock hold and input hold lives; the bounds are the systems' own:
// a plan <= PLAN_MAX_TIMEOUT 9 s + its run, a link's window, a reservation its dur, nobody input-held > 10 s
const STUCK = { plan: 14, link: 12, reserve: 12, clock: 14, held: 14 };
function stuckWatch(sim, getMatch) {
  const S = { plan: 0, link: 0, reserve: 0, clock: 0, held: 0, ex: [] };
  const age = new Map();
  let clockT = 0, heldT = 0;
  const fn = () => {
    if (!sim.play || sim.play.disposed) return;
    const now = sim.world.time, seen = new Set();
    const note = (obj, kind) => { seen.add(obj); if (!age.has(obj)) age.set(obj, { t0: now, kind }); const a = age.get(obj), d = now - a.t0; if (d > S[kind]) S[kind] = d; };
    const pv = sim.play.plan?.active?.(); if (pv) note(pv.id ?? 'plan', 'plan');
    for (const L of sim.play.link?.list?.() || []) if (L.state === 'open') note(L, 'link');
    for (const R of sim.play.reserve?.list?.() || []) note(R, 'reserve');
    for (const k of [...age.keys()]) if (!seen.has(k)) age.delete(k);
    if (sim.play.match?.clockHeld?.()) { clockT += DT; S.clock = Math.max(S.clock, clockT); } else clockT = 0;
    const m = getMatch(), held = m ? everyone(m).some((q) => sim.play.plan?.held?.(q)) : false;
    if (held) { heldT += DT; S.held = Math.max(S.held, heldT); } else heldT = 0;
  };
  sim.hooks.frame.push(fn);
  S.ok = () => Object.keys(STUCK).every((k) => S[k] <= STUCK[k]);
  S.brief = () => Object.fromEntries(Object.keys(STUCK).map((k) => [k, r2(S[k])]));
  S.off = () => { const i = sim.hooks.frame.indexOf(fn); if (i >= 0) sim.hooks.frame.splice(i, 1); };
  return S;
}

// play `secs` of AI basketball (the page's construction: styles2-qa's playMatch), meters refilled every `refill` s
async function aiGame(mode, { seed, home, away, secs = 45, refill = 12, each = null }) {
  await loadAll();
  const sim = await Q2.playMatch(mode, { seed, home, away });
  const R = Q2.watchGame(sim);
  const S = stuckWatch(sim, () => sim.m);
  let rt = 0, thrown = 0;
  const errs = [];
  try {
    await withDev(() => sim.run(secs, (s) => {
      R.tick();
      if (each) each(s, R);
      if ((rt += DT) > refill) { rt = 0; for (const q of everyone(sim.m)) s.layer.dev.refill(q, 'both'); }
      if (sim.m.state === 'results') return false;
      return undefined;
    }, NS));
  } catch (e) { thrown++; errs.push(String(e?.stack || e).slice(0, 500)); }
  // after the game: nothing left open that should have ended with its owner
  const after = { plan: !!sim.play.plan?.active?.(), links: (sim.play.link?.list?.() || []).filter((L) => L.state === 'open').length, clockHeld: !!sim.play.match?.clockHeld?.() };
  const holders = sim.world.athletes.filter((a) => a.ball).length;
  const out = { mode, seed, styles: `${home.join('/')} v ${away.join('/')}`, thrown, errs, errors: errsOf(sim), guard: R.G.brief(), guardOk: R.G.ok(), stuck: S.brief(), stuckOk: S.ok(), after, holders,
    longest: r2(R.longest), longestWhat: R.longestWhat, points: R.points, score: [...sim.m.score], possChanges: R.possChanges, state: sim.m.state, audit: R.audit, used: R.used,
    activations: sim.stylesAI.stats.activations, passes: sim.stylesAI.stats.passes ?? null };
  S.off(); R.off(); sim.dispose();
  return out;
}
const cleanGame = (o) => o.thrown === 0 && o.guardOk && o.stuckOk && !o.errors.play && !o.errors.layer && !o.errors.stylesAI && o.longest < 30
  && (o.points > 0 || o.possChanges >= 2) && o.audit.bad === 0 && o.holders <= 1 && !o.after.plan;
const brief = (o) => `${o.styles}: ${o.score.join('-')} poss ${o.possChanges} longest ${o.longest}s acts ${o.activations} audit ${o.audit.scores}/${o.audit.judgedMade}${o.audit.bad ? ' BAD' : ''} stuck ${JSON.stringify(o.stuck)} err ${o.thrown}/${o.errors.play}/${o.errors.layer}/${o.errors.stylesAI}${o.guardOk ? '' : ' GUARD'}`;
const merge = (into, used) => { for (const [s, u] of Object.entries(used)) for (const [k, n] of Object.entries(u)) { const m = (into[s] ||= {}); m[k] = (m[k] || 0) + n; } };
const kitIds = (id) => { const S = getStyle(id); return [...new Set([...Object.values(S.slots || {}), ...Object.values(S.awakening?.slots || {})].flatMap(entryIds))]; };

// ---------------------------------------------------------------- a practice court on the play layer, for staged checks
// you (team 0) wear `style`; others idle. spot(D, lat): D ft out from hoop 0's rim, lat ft across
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
  const G = guard(sim, () => null);
  return { sim, L: sim.layer, h, c, spot, put, add, give, G, run: (s) => sim.run(s, null, NS), done: () => { G.off(); sim.dispose(); } };
}
// the slot of q's Style holding ability id (base slots, then awakened) and which side of a contextual entry it is
function slotOf(style, id) {
  const S = getStyle(style);
  for (const [k, e] of Object.entries(S.slots || {})) if (entryIds(e).includes(id)) return { slot: k, awakened: false, ctx: typeof e === 'object' && e ? (e.onBall === id ? 'onBall' : 'offBall') : null };
  for (const [k, e] of Object.entries(S.awakening?.slots || {})) if (entryIds(e).includes(id)) return { slot: k, awakened: true, ctx: typeof e === 'object' && e ? (e.onBall === id ? 'onBall' : 'offBall') : null };
  return null;
}
const recOf = (p, id) => { const r = p.anime?.abil?.get(cooldownKey(id)) || p.anime?.abil?.get(id); return r ? { charges: r.charges, cd: r3(r.cd), uses: r.uses ?? null } : null; };
function listen(L, types) {
  const got = [];
  const offs = types.map((ty) => L.bus.on(ty, (e) => got.push({ type: ty, ...e })));
  got.off = () => offs.forEach((o) => o());
  return got;
}

// make `V` (Style `st`) really commit ability `id` on the practice court (the ball where the move needs it); the
// history then has it. -> { ok, how, reason }
async function makeUse(P, V, st, id, { T, M }) {
  const { sim, L, spot, put, give, run, c } = P;
  const ab = getAbility(id), where = slotOf(st, id), ball = ab?.requires?.ball || 'any';
  if (!where) return { ok: false, reason: 'not in kit' };
  // ball: 'own' -> V; 'none' / 'opp' -> V's opponent T has it (a defensive move); 'any' -> by the contextual side
  const wantBall = ball === 'own' || (ball === 'any' && where.ctx !== 'offBall');
  if (wantBall) give(V); else give(T);
  put(V, spot(20, 0)); put(M, spot(24, 12), V.pos);
  if (!wantBall) put(T, spot(16, 2), c);                      // the opponent with the ball, in front of V
  run(0.15);
  if (where.awakened) { await withDev(() => { L.dev.refill(V, 'awaken'); return L.activate(V, 'awaken'); }); run(4); if (wantBall) give(V); }
  const before = L.history.lastOf(V, id)?.seq ?? null;
  const dir = { x: c.x - V.pos.x, y: c.y - V.pos.y };
  let r = L.activate(V, where.slot, { dir, who: T, to: M });
  if (!r.ok && r.reason === 'no shot' && T.ball) {                 // (a shot-block move: the opponent shoots first)
    sim.play.shoot.begin(T, { aim: { x: c.x, y: c.y }, hold: false }); run(0.05);
    r = L.activate(V, where.slot, { dir, who: T, to: M });
  }
  run(0.6);
  const e = L.history.lastOf(V, id);
  return { ok: !!e && e.seq !== before, r: r.ok || r.reason, slot: where.slot };
}

// ---------------------------------------------------------------- worker jobs (the room in its own realm: net-host.js)
function job(j) {
  return new Promise((resolve, reject) => {
    const w = new Worker(new URL('./net-host.js', import.meta.url), { workerData: { dmath: true } });
    w.on('message', (m) => { if (m.ready) { w.postMessage({ id: 1, job: j }); return; } w.terminate(); if (m.ok) resolve(m.result); else reject(new Error(m.error)); });
    w.on('error', (e) => { w.terminate(); reject(e); });
  });
}
const firstDiff = (a, b) => { const n = Math.max(a.length, b.length); for (let i = 0; i < n; i++) if (!a[i] || !b[i] || a[i][0] !== b[i][0] || a[i][1] !== b[i][1]) return i; return -1; };

// a custom room run (the 100% Drive disconnect): an eval worker with the Node shims, dmath, then net/room.js; pokes
// are applied identically on the authority and on the replica before their tick (test nudges, never in a frame)
const ROOM_WORKER = `
const { parentPort, workerData } = require('node:worker_threads');
const { readFileSync } = require('node:fs');
const { join } = require('node:path');
const { fileURLToPath, pathToFileURL } = require('node:url');
(async () => {
  const ROOT = workerData.root;
  globalThis.window = globalThis.window || {};
  globalThis.fetch = async (url) => {
    const u = String(url);
    const file = u.startsWith('file:') ? fileURLToPath(u) : join(ROOT, u.replace(/^\\/+/, '').split('?')[0]);
    let text; try { text = readFileSync(file, 'utf8'); } catch { return { ok: false, status: 404, json: async () => { throw new Error('404 ' + u); }, text: async () => '' }; }
    return { ok: true, status: 200, json: async () => JSON.parse(text), text: async () => text };
  };
  const imp = (p) => import(pathToFileURL(join(ROOT, p)).href);
  (await imp('src/anime/net/dmath.js')).install();
  const ROOM = await imp('src/anime/net/room.js');
  await ROOM.loadRoomAssets();
  const J = workerData.job, out = { hashes: [], events: [], log: [] };
  const room = ROOM.createRoom({ ...J.cfg, authority: J.role === 'author' });
  const ace = () => room.seats[J.aceSeat].athlete;
  const poke = (tick) => {
    for (const k of J.pokes) {
      if (k.tick !== tick) continue;
      const S = room.sim, pl = S.play, L = S.layer, p = ace();
      if (k.what === 'setup') {
        const H = S.world.athletes.find((a) => a.ball);
        if (H !== p) { if (H) pl.ball.transfer(H, p, 'test', { force: true, teammate: true }); else pl.ball.restart(p, {}); }
        const h = L.engine.attackHoop(p), x = h.x + h.dir * 70, y = h.y;
        L.engine.blink(p, x, y, { anywhere: true, stop: true, face: Math.atan2(h.y - y, h.x - x) }); p.vel.x = p.vel.y = 0;
        L.meters.add(p, 'awaken', 1);
      }
    }
  };
  if (J.role === 'author') {
    const L = room.sim.layer;
    for (const ty of ['plan:start', 'plan:commit', 'plan:cancel', 'ace:hundred', 'awaken:start', 'match:roster']) L.bus.on(ty, (e) => out.events.push([room.tick, ty, e.stage || e.why || e.change || '', e.who === ace() || e.who?.name === ace()?.name]));
  }
  const frames = J.frames || [];
  const n = J.role === 'author' ? J.ticks : frames.length;
  let heldMax = 0, heldT = 0, clockT = 0, clockMax = 0;
  for (let i = 0; i < n; i++) {
    const tick = room.tick;
    poke(tick);
    let fr;
    if (J.role === 'author') {
      for (const c of J.controls) if (c.tick === tick) room.setController(c.slot, c.kind);
      const m = new Map();
      for (const s of room.seats) if (s.base === 'human') {
        const W = J.input.find((x) => x.slot === s.slot && x.tick === tick);
        const enc = new (await imp('src/anime/net/frame.js')).Writer(16);
        (await imp('src/anime/net/input.js')).writeInput(enc, W ? W.f : { held: J.steer && tick > J.steer[0] && tick < J.steer[1] ? 1 : 0, pressed: 0, released: 0, mouse: null, pick: null });
        m.set(s.slot, enc.done());
      }
      fr = room.produce(m); frames.push(Array.from(fr));
    } else fr = new Uint8Array(frames[i]);
    room.apply(fr);
    const pl = room.sim.play;
    if (pl.match?.clockHeld?.()) { clockT++; clockMax = Math.max(clockMax, clockT); } else clockT = 0;
    const held = room.seats.some((s) => pl.plan?.held?.(s.athlete));
    if (held) { heldT++; heldMax = Math.max(heldMax, heldT); } else heldT = 0;
    if ((tick + 1) % 30 === 0) out.hashes.push([tick, room.hash()]);
  }
  const pl = room.sim.play;
  Object.assign(out, { frames: J.role === 'author' ? frames : null, clockMaxTicks: clockMax, heldMaxTicks: heldMax, planAfter: !!pl.plan?.active?.(), seats: room.seats.map((s) => s.controller), errors: room.errors.slice(0, 5), aiErrors: room.aiErrors?.length ?? 0, score: room.view().score, ticks: room.tick });
  room.dispose();
  parentPort.postMessage({ ok: true, result: out });
})().catch((e) => parentPort.postMessage({ ok: false, error: String(e && e.stack || e) }));
`;
function roomJob(j) {
  const root = new URL('../../../', import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1');
  return new Promise((resolve, reject) => {
    const w = new Worker(ROOM_WORKER, { eval: true, workerData: { root: decodeURIComponent(root), job: j } });
    w.on('message', (m) => { w.terminate(); if (m.ok) resolve(m.result); else reject(new Error(m.error)); });
    w.on('error', (e) => { w.terminate(); reject(e); });
  });
}

// one theft on the practice court: V (Style st) really uses `id`, THIEF (you) pillages him aimed, the victim's slot is
// checked, THIEF uses the stolen move, then the suppression is run out. -> a row (see thiefMatrix)
async function stealStage(st, id, seed) {
  const P = await practice({ seed, style: 'thief' });
  const { sim, L, spot, put, add, give, run, c } = P, Th = sim.you;
  try {
    put(Th, spot(30, -14));
    // (O: THIEF's team-mate, the victim's opponent; a Style for COPYCAT's Copy to take from)
    const V = add('V', spot(20, 0), { style: st }), M = add('M', spot(24, 12)), O = add('O', spot(16, 2), { team: 0, style: st === 'copycat' ? 'flash' : null });
    const u = await makeUse(P, V, st, id, { T: O, M });
    const ab = getAbility(id), where = slotOf(st, id);
    run(1.5);                                                     // (the victim's run ends; his cooldown is running)
    for (let k = 0; k < 100 && !L.visibility.canSee(Th, V); k++) run(0.1);   // (PHANTOM FIRST: THIEF must see him)
    const recBefore = recOf(V, id), tBefore = sim.world.time;
    const ev = listen(L, ['ability:suppress', 'ability:restore', 'theft:start']);
    const j = TH.judge(L, Th, V);
    const r = L.activate(Th, 'a1', { who: V });
    run(0.7);
    const stolen = L.theft.stolenIn(Th, 'a1'), sup = L.abilities.suppressedOf(V, id);
    // his other base moves stay free (a chain-scoped suppression takes the chain's own stages only)
    const others = kitIds(st).filter((x) => x !== id && getAbility(x)?.kind === 'base');
    const othersFree = others.every((x) => !L.abilities.suppressedOf(V, x));
    // the victim's own check on that slot, with the ball where the move needs it: refused 'stolen'
    let vCheck = null;
    if (stolen && where && !where.awakened) {
      const wantBall = where.ctx === 'onBall' || (where.ctx == null && ab?.requires?.ball === 'own');
      if (wantBall) give(V); else { give(O); put(V, spot(17.5, 3.5), O.pos); }
      run(0.05);
      // (only when his slot shows the stolen move: a follow-up he already earned, e.g. Lucky Pass, is his to use)
      const cur = L.abilities.current(V, where.slot);
      const ck = L.check(V, where.slot, {});
      vCheck = cur !== id ? `slot shows ${cur}` : ck.ok ? 'ok' : ck.reason;
    }
    // THIEF uses the stolen move (the ball where it needs it; the victim and THIEF's team-mate as targets)
    let use = null, thRec = null;
    if (stolen) {
      const need = ab?.requires?.ball;
      if (need === 'own' || (need === 'any' && where?.ctx !== 'offBall')) give(Th); else give(V);
      put(Th, spot(24, -4)); run(0.1);
      const x = L.activate(Th, 'a1', { dir: { x: c.x - Th.pos.x, y: c.y - Th.pos.y }, who: V, to: O });
      use = x.ok || x.reason;
      run(2.5);
      thRec = recOf(Th, id);
    }
    // the suppression's end: on time (+0.3 s), the victim's cooldown never reset by it
    let ended = null, recEnd = null, dt = 0;
    if (sup) {
      const s0 = L.abilities.suppressedOf(V, id);
      if (s0) run(s0.left + 0.3);
      ended = !L.abilities.suppressedOf(V, id) && ev.some((e) => e.type === 'ability:restore');
      recEnd = recOf(V, id); dt = sim.world.time - tBefore;
    }
    ev.off();
    const errs = errsOf(sim);
    return { style: st, id, staged: u.ok, stagedHow: u.r, judge: j.ok || j.reason, toast: j.toast ?? null, r: r.ok || r.reason, stolen: stolen?.id ?? null, origin: stolen?.originId ?? null,
      sup: sup ? { scope: sup.scope, left: r2(sup.left), source: sup.source } : null, othersFree, vCheck, use, recBefore, thRec, recEnd, ended,
      // (the victim's record: never back to ready by the theft or the restore - charges not refilled early, cd only down)
      // (the victim's record ran underneath: cd = max(0, before - elapsed), never set back to ready early or restarted)
      cdNeverReset: !recBefore || !recEnd || (recBefore.cd - dt > 0.2 ? Math.abs(recEnd.cd - (recBefore.cd - dt)) < 0.2 && recEnd.charges === recBefore.charges : true), elapsed: r2(dt),
      guard: P.G.ok(), errors: errs.play + errs.layer, firstError: errs.first };
  } finally { P.done(); }
}

// ---------------------------------------------------------------- fx stress (presentation only; a stub canvas)
function stubCtx() {
  const c = { calls: 0, globalAlpha: 1, fillStyle: '#000', strokeStyle: '#000', lineWidth: 1, globalCompositeOperation: 'source-over', canvas: { width: 480, height: 270 },
    fillRect() { c.calls++; }, setTransform() {}, save() {}, restore() {}, beginPath() {}, rect() {}, clip() {}, drawImage() { c.calls++; }, translate() {}, scale() {}, rotate() {}, clearRect() {},
    getContext() { return c; }, createPattern() { return {}; }, moveTo() {}, lineTo() {}, stroke() {}, fill() {}, arc() {}, closePath() {}, fillText() {}, measureText() { return { width: 8 }; }, getImageData() { return { data: new Uint8ClampedArray(4) }; }, putImageData() {} };
  return c;
}
const J3 = (x, y, z) => ({ x, y, z });
function rigOf(name, x, y) {
  const p = { name, pos: { x, y }, vel: { x: 0, y: 0 }, facing: 0, bodyFacing: 0, z: 0, vz: 0, d: { shoulderHalf: 0.75, chestZ: 4.5, H: 6.5 }, J: {}, feet: [{ side: -1, planted: true, x, y }, { side: 1, planted: true, x, y }] };
  poseRig(p);
  return p;
}
function poseRig(p) {
  const { x, y } = p.pos, J = p.J, z = p.z || 0;
  J.hipC = J3(x, y, 3.2 + z); J.chest = J3(x, y, 4.5 + z); J.head = J3(x, y, 5.8 + z); J.shC = J3(x, y, 5 + z);
  J.sh = { [-1]: J3(x - 0.7, y, 5 + z), 1: J3(x + 0.7, y, 5 + z) }; J.elbow = { [-1]: J3(x - 0.9, y, 4 + z), 1: J3(x + 0.9, y, 4 + z) };
  J.hand = { [-1]: J3(x - 1, y, 3.2 + z), 1: J3(x + 1, y, 3.2 + z) }; J.knee = { [-1]: J3(x - 0.3, y, 1.6 + z), 1: J3(x + 0.3, y, 1.6 + z) }; J.hip = { [-1]: J3(x - 0.3, y, 3 + z), 1: J3(x + 0.3, y, 3 + z) };
  for (const f of p.feet) { f.x = x + f.side * 0.3; f.y = y; f.planted = z < 0.2; }
}
async function fxStress() {
  const { createFx } = await import('../fx/index.js');
  const { installDunkFx } = await import('../fx/dunk/index.js');
  const { setFx, Q } = await import('../fx/quality.js');
  const saved = globalThis.document;
  globalThis.document = { createElement: () => stubCtx() };
  const was = { quality: Q.quality, reducedFlash: Q.reducedFlash, reducedMotion: Q.reducedMotion, reducedCine: Q.reducedCine };
  const out = [];
  try {
    for (const quality of ['high', 'low']) {
      setFx({ quality, reducedFlash: false, reducedMotion: false, reducedCine: false });
      try {
        const cam = { x: 0, y: 0 }, ctx = stubCtx();
        const fx = createFx({ getCam: () => cam, ctx, lctx: stubCtx(), getBalls: () => [], seed: 12 });
        const ids = ['ace', 'star', 'gold', 'thief'], zones = { ace: 'ace.streetDribbler', star: 'star.animalistic', gold: 'gold.vision', thief: 'thief.devour' };
        const ps = Array.from({ length: 12 }, (_, i) => rigOf(`P${i}`, 15 + (i % 6) * 12, 18 + Math.floor(i / 6) * 16));
        const W = ps.map((p, i) => { const a = fx.v3.aura(p, ids[i % 4], 'max', { awakened: true }); a?.setZone?.(zones[ids[i % 4]]); return a; });
        const ball = { x: 30, y: 30, z: 3, J: null };
        const rt = fx.v3.route(ps[0]).set([{ x: 15, y: 18 }, { x: 25, y: 18 }, { x: 30, y: 26 }, { x: 40, y: 26 }, { x: 50, y: 20 }], { eligible: true });
        const cz = fx.v3.cosmic({ center: ps[1], dur: 0 });
        fx.v3.devour(ps[3], [ps[4], ps[5], ps[6]]);
        const trails = [fx.v3.passTrail(ball, 'gold'), fx.v3.passTrail(ball, 'star'), fx.v3.meteorTrail(ps[1])];
        const me = ps[0];
        const anime = { player: me, cam, W: 480, H: 270, ear: { x: 40, y: 25 }, t: 0, hoops: [{ x: 5, y: 25, dir: 1 }], world: { athletes: ps } };
        const dunk = installDunkFx(anime, { arena: false, surfaceAt: () => 'court', now: () => anime.t, noHooks: true, playImpact: () => {}, playRise: () => {} });
        const times = [], peak = {};
        let n = 0;
        for (let f = 0; f < 600; f++) {
          const dt = 1 / 60;
          anime.t += dt;
          ps.forEach((p, i) => {
            const a = ((f + i * 7) % 40 < 20 ? 1 : -1) * 0.9 + i, sp = 10 + (i % 3) * 4;
            p.vel.x = Math.cos(a) * sp; p.vel.y = Math.sin(a) * sp; p.pos.x += p.vel.x * dt; p.pos.y += p.vel.y * dt;
            if (p.pos.x < 5 || p.pos.x > 85) p.pos.x = 45; if (p.pos.y < 5 || p.pos.y > 45) p.pos.y = 25;
            if (i % 4 === 1) { const zt = ((f + i) % 60) / 60; p.z = Math.max(0, 6 * Math.sin(Math.PI * zt)); p.vz = 6 * Math.PI * Math.cos(Math.PI * zt); }
            poseRig(p);
          });
          ball.x = 20 + (f % 120) * 0.4; ball.y = 25 + Math.sin(f / 20) * 8;
          if (f % 30 === 0) { const st = ids[(f / 30) % 4]; dunk.test({ tier: f % 120 === 0 ? 'ultimate' : 'super', style: st, seed: ++n, id: `qa:${n}` }); }
          if (f === 200) rt.execute?.(0.6);
          const t0 = performance.now();
          fx.update(dt, dt); dunk.update(dt, dt);
          fx.draw('ground', ctx); fx.draw('under', ctx, ps); fx.draw('over', ctx, ps); fx.draw('air', ctx); fx.draw('screen', ctx, 480, 270);
          dunk.drawGround(ctx); dunk.drawAir(ctx); dunk.post(ctx, 480, 270);
          times.push(performance.now() - t0);
          if (f % 10 === 0) { const c1 = fx.counts(), c2 = fx.v2.counts(); for (const [k, v] of Object.entries({ ...c1, ...Object.fromEntries(Object.entries(c2).map(([k2, v2]) => [`v2.${k2}`, v2])) })) if (typeof v === 'number') peak[k] = Math.max(peak[k] || 0, v); }
        }
        rt.end?.(); cz.end?.(); for (const t of trails) t?.stop?.();
        times.sort((a, b) => a - b);
        const avg = times.reduce((a, b) => a + b, 0) / times.length;
        out.push({ quality, auras: W.filter(Boolean).length, frames: times.length, avg: r3(avg), p95: r3(times[Math.floor(times.length * 0.95)]), max: r3(times[times.length - 1]), drawCalls: ctx.calls,
          peak: Object.fromEntries(Object.entries(peak).filter(([, v]) => v > 0)), dunks: n });
        fx.clear();
      } catch (e) { out.push({ quality, error: String(e?.stack || e).slice(0, 600) }); }
    }
  } finally { setFx(was); if (saved === undefined) delete globalThis.document; else globalThis.document = saved; }
  return out;
}

// ---------------------------------------------------------------- the tests
export const tests = {
  // ================================================================ 1. each new Style against each of the 12, 1v1
  async pairs() {
    await loadAll();
    const games = [], used = {}, seen = new Set();
    let k = 0;
    for (const a of NEW) for (const b of STYLE_IDS) {
      const key = [a, b].sort().join('|');
      if (seen.has(key)) continue;
      seen.add(key);
      const o = await aiGame('1v1', { seed: 3000 + k++, home: [a], away: [b], secs: 45 });
      merge(used, o.used);
      games.push(o);
    }
    const bad = games.filter((o) => !cleanGame(o));
    const silent = NEW.filter((s) => !Object.keys(used[s] || {}).some((x) => x !== 'awaken' && x !== 'zone'));
    const unused = Object.fromEntries(NEW.map((s) => [s, kitIds(s).filter((id) => !used[s]?.[id])]));
    return { ok: games.length === 42 && bad.length === 0 && silent.length === 0, pairs: games.length,
      bad: bad.map((o) => ({ styles: o.styles, seed: o.seed, longest: o.longest, longestWhat: o.longestWhat, points: o.points, possChanges: o.possChanges, guard: o.guard, stuck: o.stuck, after: o.after, holders: o.holders, errors: o.errors, errs: o.errs, audit: o.audit })),
      silent, unusedIn1v1: unused, games: games.map(brief), used: Object.fromEntries(NEW.map((s) => [s, used[s]])) };
  },

  // ================================================================ 2. team games with the new Styles beside and against the 12
  async teams() {
    await loadAll();
    const runs = [
      ['3v3', 51, ['ace', 'star', 'gold'], ['thief', 'jackpot', 'sniper']],
      ['3v3', 52, ['thief', 'lock', 'flash'], ['ace', 'emperor', 'copycat']],
      ['3v3', 53, ['star', 'giant', 'phantom'], ['gold', 'ace', 'thief']],
      ['3v3', 54, ['gold', 'phantom', 'emperor'], ['star', 'lock', 'giant']],
      ['2v2', 55, ['phantom', 'star'], ['thief', 'gold']],
      ['2v2', 56, ['gold', 'star'], ['ace', 'thief']],
      ['2v2', 57, ['thief', 'thief'], ['copycat', 'jackpot']],
      ['2v2', 58, ['thief', 'copycat'], ['thief', 'sniper']],
      ['5v5', 59, ['ace', 'star', 'gold', 'thief', 'jackpot'], ['sniper', 'lock', 'flash', 'emperor', 'copycat']],
      ['5v5', 60, ['giant', 'phantom', 'thief', 'star', 'ace'], ['gold', 'thief', 'ace', 'star', 'phantom']],
    ];
    const games = [], used = {};
    for (const [mode, seed, home, away] of runs) { const o = await aiGame(mode, { seed, home, away, secs: 90 }); merge(used, o.used); games.push(o); }
    const bad = games.filter((o) => !cleanGame(o));
    const cover = Object.fromEntries(NEW.map((s) => { const k = kitIds(s); return [s, { used: k.filter((id) => used[s]?.[id]).length, of: k.length, unused: k.filter((id) => !used[s]?.[id]), awaken: used[s]?.awaken || 0, zone: used[s]?.zone || 0 }]; }));
    // (the AI's choices are A10's: reported, not gated; what is gated is integrity and that the game moves)
    return { ok: bad.length === 0, games: games.map(brief), bad: bad.map((o) => ({ styles: o.styles, seed: o.seed, guard: o.guard, stuck: o.stuck, after: o.after, errors: o.errors, errs: o.errs, audit: o.audit, longest: o.longest, longestWhat: o.longestWhat })),
      // (the Styles AI's own passer runs only on the Styles-only path; on the play layer the play brain passes itself, so 0)
      cover, stylesOnlyPasses: games.map((o) => o.passes) };
  },

  // ================================================================ 3. THIEF against every other Style's moves
  // for every base move of the 11 others: the victim really uses it (the history has it), THIEF pillages him (aimed):
  // a stealable move becomes a stolen instance in THIEF's C with its own record, the victim's move (only it, or its
  // chain) is suppressed ('stolen' on his check) while his other moves stay free, THIEF uses it (or the move's own rules
  // refuse it, with a reason), and the suppression ends on time with the victim's cooldown never reset. COPYCAT's moves
  // are refused ("Can't pillage this style!"). Then awakened moves, really used, are refused.
  async thiefMatrix() {
    await loadAll();
    const rows = [];
    let seed = 600;
    for (const st of STYLE_IDS) {
      if (st === 'thief') continue;
      const base = [...new Set(Object.values(getStyle(st).slots || {}).flatMap(entryIds))].filter((id) => getAbility(id)?.kind === 'base');
      for (const id of base) rows.push(await stealStage(st, id, seed++));
    }
    // awakened moves, really used: never stolen
    const aw = [];
    for (const [st, id] of [['ace', 'ace.missile'], ['star', 'star.meteor'], ['gold', 'gold.chainHandles'], ['flash', 'flash.alreadyWon'], ['giant', 'giant.nam'], ['lock', 'lock.clamps']]) aw.push(await stealStage(st, id, seed++));
    const want = (x) => {
      if (!x.staged) return false;
      if (x.style === 'copycat') return !x.stolen && x.judge === 'style excluded' && x.toast === TT.excluded && x.guard && !x.errors;
      if (canSteal(x.id, { policy: 'thief.ordinary', by: 'thief.pillage' })) return !x.stolen && x.guard && !x.errors;
      return x.r === true && x.stolen === x.id && !!x.sup && x.othersFree && (x.vCheck === null || x.vCheck === 'stolen' || /^slot shows /.test(x.vCheck)) && (x.use === true || (typeof x.use === 'string' && x.use.length > 0))
        && x.ended && x.cdNeverReset && x.guard && !x.errors;
    };
    const awOk = aw.every((x) => !x.stolen && (!x.staged || x.judge === 'kind') && x.guard && !x.errors) && aw.filter((x) => x.staged).length >= 3;
    const bad = rows.filter((x) => !want(x));
    return { ok: bad.length === 0 && awOk && rows.filter((x) => x.stolen).length >= 20, moves: rows.length, stolen: rows.filter((x) => x.stolen).length,
      usedByThief: rows.filter((x) => x.use === true).length, bad,
      rows: rows.map((x) => `${x.id}: ${x.staged ? '' : 'NOT STAGED (' + x.stagedHow + ') '}${x.stolen ? 'stolen' : 'refused ' + x.judge} sup=${x.sup ? x.sup.scope + '/' + x.sup.left + 's' : '-'} vCheck=${x.vCheck} use=${x.use} ended=${x.ended} others=${x.othersFree} cd=${JSON.stringify(x.recBefore)}->${JSON.stringify(x.recEnd)}`),
      awakened: aw.map((x) => `${x.id}: staged=${x.staged}(${x.stagedHow}) judge=${x.judge} toast=${x.toast} stolen=${x.stolen}`) };
  },

  // Limited Styles (none of the 12 is one: a hidden test Style): refused by ordinary Pillage with the official toast,
  // taken under Devour and inside Total Theft
  async thiefLimited() {
    const one = async (mode) => {
      const P = await practice({ seed: 640, style: 'thief' });
      const { sim, L, spot, put, add, give, run } = P, Th = sim.you;
      try {
        put(Th, spot(26, -8));
        const V = add('V', spot(20, 4), { style: 'q3l' });
        give(V); run(0.1);
        L.activate(V, 'a1', {}); run(0.4);
        if (mode === 'devour') { await withDev(() => { L.dev.refill(Th, 'zone'); return L.activate(Th, 'zone'); }); run(0.3); }
        if (mode === 'total') { give(Th); await withDev(() => { L.dev.refill(Th, 'awaken'); return L.activate(Th, 'awaken'); }); run(4); L.activate(Th, 'a1', {}); run(0.4); give(V); run(0.1); }
        const j = TH.judge(L, Th, V);
        const r = L.activate(Th, 'a1', { who: V });
        run(0.6);
        const st = L.theft.stolenIn(Th, 'a1');
        return { mode, judge: j.ok || j.reason, toast: j.toast ?? null, r: r.ok || r.reason, stolen: st?.id ?? null, thiefMode: TH.modeOf(L, Th), guard: P.G.ok() };
      } finally { P.done(); }
    };
    const ord = await one('ordinary'), dev = await one('devour'), tot = await one('total');
    const ok = !ord.stolen && ord.judge === 'limited' && ord.toast === TT.limited && dev.judge === true && dev.stolen === 'q3l.jab' && tot.judge === true && tot.thiefMode === 'totalTheft' && ord.guard && dev.guard && tot.guard;
    return { ok, ordinary: ord, devour: dev, totalTheft: tot };
  },

  // ================================================================ 4. COPYCAT and the new Styles
  // every copyable base move of ACE, STAR, GOLD and THIEF: copied (forced pick) from an opponent, in C with its origin,
  // used by Copycat (or refused by the move's own rules, with a reason), the original's record untouched; then 100%
  // Copy lists each new Style's awakened moves and borrows one compatible move through the pick path
  async copyNew() {
    await loadAll();
    const rows = [], refused = [];
    let seed = 700;
    for (const st of NEW) {
      const pool = poolOf({ styleOf: () => getStyle(st) }, {}, 'base');
      for (const x of pool.refused) refused.push({ style: st, id: x.id, reason: x.reason });
      for (const id of pool.ids) rows.push({ style: st, ...(await Q2.copyOne(st, id, seed++)) });
    }
    const m100 = [];
    for (const st of NEW) {
      const P = await practice({ seed: seed++, style: 'copycat' });
      const { sim, L, spot, put, add, give, run } = P, C = sim.you;
      try {
        put(C, spot(28, 0)); add('T', spot(19, 0), { style: st }); add('M', spot(24, 14), { team: 0 });
        give(C); run(0.2);
        const aw = await withDev(() => { L.dev.refill(C, 'awaken'); return L.activate(C, 'awaken'); });
        run(4);
        const menu = menu100(L, C).filter((e) => e.origin === st);
        const pick = menu.find((e) => e.compatible);
        let r = null, cur = null;
        if (pick) { r = L.activate(C, 'a1', { pick: pick.id }); run(0.6); cur = L.abilities.current(C, 'a1'); }
        const errs = errsOf(sim);
        m100.push({ style: st, awaken: aw.ok || aw.reason, menu: menu.map((e) => (e.compatible ? e.id : `${e.id} (refused: ${e.reason})`)), pick: pick?.id ?? null, r: r ? r.ok || r.reason : null, slot: cur,
          refusalsHaveReason: menu.every((e) => e.compatible || !!e.reason), guard: P.G.ok(), errors: errs.play + errs.layer });
      } finally { P.done(); }
    }
    const bad = rows.filter((r) => !r.copied || r.origin !== r.style || !r.originalUntouched || !r.guard || r.errors || (r.used !== true && !(typeof r.used === 'string' && r.used.length)));
    const bad100 = m100.filter((x) => x.awaken !== true || !x.menu.length || !x.refusalsHaveReason || !x.guard || x.errors || (x.pick && (x.r !== true || x.slot !== x.pick)));
    const ok = rows.length >= 10 && bad.length === 0 && refused.every((x) => x.reason) && refused.some((x) => x.id === 'thief.pillage') && bad100.length === 0;
    return { ok, copied: rows.length, usedOk: rows.filter((r) => r.used === true).length, bad, refused,
      rows: rows.map((r) => `${r.id}: ${r.copied ? 'copied' : 'NOT ' + r.r} used=${r.used} orig=${r.originalUntouched ? 'kept' : 'CHANGED'}`), copy100: m100 };
  },

  // THIEF x COPYCAT (directive §9.6, §13): a Copycat is never pillaged, not even his COPIED move (it is still a
  // Copycat's); COPYCAT can't copy THIEF's stolen instance ('stolen instance'); Pillage itself is neither copyable nor
  // stealable (recursion); the copy and the theft are separate instances with separate records
  async thiefVsCopycat() {
    await loadAll();
    const { FORCE: CCF } = await import('../styles/copycat/config.js');
    const out = {};
    // (a) Copycat copies Flash's Dash and uses it; THIEF pillages him: refused
    {
      const P = await practice({ seed: 720, style: 'thief' });
      const { sim, L, spot, put, add, give, run } = P, Th = sim.you;
      try {
        put(Th, spot(30, -12));
        const C = add('C', spot(22, 0), { style: 'copycat' }), F = add('F', spot(18, 6), { team: 0, style: 'flash' });
        give(F); run(0.1); L.activate(F, 'a1', { dir: { x: 0, y: 1 } }); run(1.2);
        await withDev(() => L.dev.force(C, CCF.pick, 'flash.dash'));
        const cp = L.activate(C, 'a1', { who: F }); run(0.6);
        const u = L.activate(C, 'a1', { dir: { x: 0, y: -1 } }); run(1.2);
        const last = L.history.last(C);
        const j = TH.judge(L, Th, C);
        const r = L.activate(Th, 'a1', { who: C }); run(0.6);
        out.copiedThenPillaged = { copy: cp.ok || cp.reason, use: u.ok || u.reason, last: last && { id: last.abilityId, lineage: last.lineage?.acquiredBy }, judge: j.ok || j.reason, toast: j.toast, r: r.ok || r.reason, stolen: L.theft.stolenIn(Th, 'a1')?.id ?? null, guard: P.G.ok() };
      } finally { P.done(); }
    }
    // (b) THIEF steals Flash's Dash; COPYCAT (Flash's team-mate) tries to copy that stolen instance from THIEF
    {
      const P = await practice({ seed: 721, style: 'thief' });
      const { sim, L, spot, put, add, give, run } = P, Th = sim.you;
      try {
        put(Th, spot(26, -6));
        const F = add('F', spot(20, 6), { style: 'flash' }), C = add('C', spot(30, 8), { style: 'copycat' });
        give(F); run(0.1); L.activate(F, 'a1', { dir: { x: 0, y: 1 } }); run(1.2);
        const r = L.activate(Th, 'a1', { who: F }); run(0.6);
        const stolen = L.theft.stolenIn(Th, 'a1');
        const fRec = recOf(F, 'flash.dash');
        await withDev(() => L.dev.force(C, CCF.pick, 'flash.dash'));
        give(C); run(0.05);
        const res = listen(L, ['ability:resolve', 'borrow:refused', 'borrow:fail']);
        const cp = L.activate(C, 'a1', { who: Th }); run(0.6);
        res.off();
        const cres = res.filter((e) => e.who === C).map((e) => (e.type === 'ability:resolve' ? `${e.ab?.id}:${e.ok ? 'ok' : e.run?.result?.reason ?? e.reason ?? 'fail'}` : `${e.type}:${e.reason}`));
        const cur = L.abilities.current(C, 'a1');
        out.copyStolen = { steal: r.ok || r.reason, stolen: stolen?.id ?? null, lineage: stolen ? L.theft.instanceOf(Th, 'flash.dash')?.acquiredBy ?? null : null, copy: cp.ok || cp.reason, resolved: cres, slotAfter: cur,
          victimRec: fRec, guard: P.G.ok() };
      } finally { P.done(); }
    }
    // (c) recursion and acquisition tables
    out.tables = {
      stealPillage: canSteal('thief.pillage', { policy: 'thief.ordinary', by: 'thief.pillage' }),
      stealTotalTheft: canSteal('thief.totalTheft', { policy: 'thief.ordinary', by: 'thief.pillage' }),
      stealCopy: canSteal('copycat.copy', { policy: 'thief.ordinary', by: 'thief.pillage' }),
      copyPillage: canCopy('thief.pillage', { by: 'copycat.copy' }),
      copyTotalTheft: canCopy('thief.totalTheft', { by: 'copycat.copy' }),
      copyRough: canCopy('thief.roughPlay', { by: 'copycat.copy' }),
    };
    const a = out.copiedThenPillaged, b = out.copyStolen, t = out.tables;
    const ok = a.copy === true && a.use === true && a.judge === 'style excluded' && !a.stolen && a.guard
      && b.steal === true && b.stolen === 'flash.dash' && b.lineage === 'steal' && b.slotAfter !== 'flash.dash' && b.guard
      && !!t.stealPillage && !!t.stealTotalTheft && !!t.stealCopy && !!t.copyPillage && !!t.copyTotalTheft && t.copyRough === null;
    return { ok, ...out };
  },

  // two THIEVES (directive §9.6 "Multiple Thieves"): both pillage the same move of the same victim in one frame: the
  // order is the world's (deterministic), each theft has its own source, the move stays suppressed until the LAST
  // entry ends and never longer than SUPPRESS.maxChain from its start; a Thief can't pillage his team-mate Thief, nor
  // an enemy Thief (excluded Style)
  async twoThieves() {
    await loadAll();
    const P = await practice({ seed: 730, style: 'thief' });
    const { sim, L, spot, put, add, give, run } = P, A = sim.you;
    try {
      put(A, spot(28, -10));
      const B = add('B', spot(28, 10), { team: 0, style: 'thief' }), V = add('V', spot(20, 0), { style: 'flash' }), E = add('E', spot(34, 0), { style: 'thief' });
      give(V); run(0.1); L.activate(V, 'a1', { dir: { x: 0, y: 1 } }); run(1.2);
      const ev = listen(L, ['ability:suppress', 'ability:restore', 'theft:start']);
      const t0 = sim.world.time;
      const ra = L.activate(A, 'a1', { who: V }), rb = L.activate(B, 'a1', { who: V });
      run(0.7);
      const sa = L.theft.stolenIn(A, 'a1'), sb = L.theft.stolenIn(B, 'a1'), sup = L.abilities.suppressedOf(V, 'flash.dash');
      const sources = ev.filter((e) => e.type === 'ability:suppress').map((e) => e.by?.name ?? e.by);
      // B uses his stolen Dash now: A's entry keeps the move suppressed
      const ub = sb ? L.activate(B, 'a1', { dir: { x: 1, y: 0 } }) : null; run(1);
      const stillAfterB = !!L.abilities.suppressedOf(V, 'flash.dash');
      // the suppression's span from its start: <= maxChain
      let lastT = null;
      for (let k = 0; k < 600; k++) { run(0.1); if (!L.abilities.suppressedOf(V, 'flash.dash')) { lastT = sim.world.time; break; } }
      const span = lastT == null ? null : r2(lastT - t0);
      // a team-mate Thief and an enemy Thief: never pillaged
      L.dev.resetCooldowns?.(A);
      L.activate(B, 'a2', { dir: { x: 0, y: 1 } }); L.activate(E, 'a2', { dir: { x: 0, y: -1 } }); run(1.2);
      const jMate = TH.judge(L, A, B), jEnemy = TH.judge(L, A, E);
      const rm = L.activate(A, 'a1', { who: E }); run(0.6);
      const fromE = L.theft.stolenIn(A, 'a1');
      ev.off();
      const ok = ra.ok && rb.ok && !!sa && !!sb && new Set(sources).size === 2 && sup?.entries?.length === 2 && stillAfterB && span != null && span <= SUPPRESS.maxChain + 0.5
        && jMate.ok === false && jEnemy.reason === 'style excluded' && !(fromE && fromE.from === E) && P.G.ok();
      return { ok, ra: ra.ok || ra.reason, rb: rb.ok || rb.reason, a: sa?.id ?? null, b: sb?.id ?? null, sources, entries: sup?.entries?.map((e) => `${e.byKey} ${r2(e.t0)}..${r2(e.until)}`) ?? null, ub: ub && (ub.ok || ub.reason), stillAfterB, span, maxChain: SUPPRESS.maxChain,
        mate: jMate.reason ?? jMate.ok, enemy: jEnemy.reason ?? jEnemy.ok, vsEnemy: rm.ok || rm.reason, guard: P.G.brief() };
    } finally { P.done(); }
  },

  // every suppression THIEF placed is lifted when he is unequipped, leaves, disconnects (release) or the match ends;
  // a takeover keeps it (SUPPRESS.cleanup.takeover false: the runtime stays on the athlete); his stolen move goes too
  async suppressionCleanup() {
    await loadAll();
    const rows = [];
    for (const why of ['unequip', 'leave', 'release', 'takeover', 'results']) {
      const P = await practice({ seed: 740, style: 'thief' });
      const { sim, L, spot, put, add, give, run } = P, Th = sim.you;
      try {
        put(Th, spot(26, -6));
        const V = add('V', spot(20, 4), { style: 'flash' });
        give(V); run(0.1); L.activate(V, 'a1', { dir: { x: 0, y: 1 } }); run(1.2);
        const rec0 = recOf(V, 'flash.dash');
        L.activate(Th, 'a1', { who: V }); run(0.6);
        const before = !!L.abilities.suppressedOf(V, 'flash.dash'), stolen = !!L.theft.stolenIn(Th, 'a1');
        const ev = listen(L, ['ability:restore']);
        if (why === 'unequip') L.unequip(Th);
        else if (why === 'results') sim.play.emit(EV.MATCH + 'results', {});
        else sim.play.emit(EV.MATCH + 'roster', { who: Th, change: why, slot: 0, team: 0 });
        run(0.1);
        const after = !!L.abilities.suppressedOf(V, 'flash.dash'), rec1 = recOf(V, 'flash.dash');
        rows.push({ why, before, stolen, after, restoreWhy: ev.map((e) => e.why), stolenAfter: L.styleOf(Th) ? !!L.theft.stolenIn(Th, 'a1') : null,
          victimCd: [rec0?.cd, rec1?.cd], guard: P.G.ok() });
        ev.off();
      } finally { P.done(); }
    }
    const want = { unequip: false, leave: false, release: false, takeover: !!!SUPPRESS.cleanup.takeover, results: false };
    const ok = rows.every((x) => x.before && x.stolen && x.after === want[x.why] && x.guard && (x.after || x.restoreWhy.length > 0) && x.victimCd[1] > 0);
    return { ok, rows };
  },

  // GOLD's Return Pass (forcePass) when the receiver LEAVES the game while he holds the Elbow Pass (a real roster
  // vacate in a 2v2 match): the link ends, there is no Return Pass, nothing stays reserved, one ball, the match goes on
  async goldReturnLeave() {
    await loadAll();
    const GOLD = await import('../styles/gold/index.js');
    const rows = [];
    for (const when of ['holding', 'inFlight']) {
      const { sim, m } = await padMatch('2v2', { seed: 750 + (when === 'holding' ? 0 : 1) });
      try {
        const L = sim.layer, pl = sim.play, [A, M] = m.teams[0], [D1, D2] = m.teams[1];
        L.equip(A, 'gold');
        const h = m.attack[0], c = h.rimCenter();
        const at = (q, Dft, lat = 0, faceTo = c) => { const x = c.x + h.dir * Dft, y = c.y + lat, f = Math.atan2(faceTo.y - y, faceTo.x - x); pl.engine.blink(q, x, y, { anywhere: true, stop: true, face: f }); q.facing = q.bodyFacing = f; q.vel.x = 0; q.vel.y = 0; };
        const H = pl.holder(); if (H !== A) { if (H) pl.ball.transfer(H, A, 'test', { force: true }); else pl.ball.restart(A, {}); }
        at(A, 26, 0); at(M, 24, 13); at(D1, 21, 0, A.pos); at(D2, 40, -18, A.pos);
        sim.run(0.2, null, NS);
        const G = guard(sim, () => m), S = stuckWatch(sim, () => m);
        const ev = listen(L, ['gold:return', 'gold:elbow', 'link:end', EV.MATCH + 'roster', EV.PASS_CATCH]);
        const st = L.activate(A, 'a1'); sim.run(1.9, null, NS);
        const el = L.activate(A, 'a1');
        if (when === 'holding') sim.run(1.0, null, NS);
        else for (let k = 0; k < 120 && !pl.ball.flight(); k++) sim.run(1 / 120, null, NS);   // (the Elbow Pass in the air)
        const pre = { holder: pl.holder()?.name ?? null, a1: L.abilities.current(A, 'a1'), tx: GOLD.txOf(A)?.state ?? null, links: pl.link.list().filter((x) => x.state === 'open').length };
        const seat = pl.roster.seatOf(M);
        const rv = seat ? pl.roster.remove(seat.slot, { vacate: true }) : { ok: false, reason: 'no seat' };
        sim.run(3, null, NS);
        const f = L.activate(A, 'a1');
        sim.run(1, null, NS);
        const after = { holder: pl.holder()?.name ?? null, mInPlay: pl.engine.inPlay(M), a1: L.abilities.current(A, 'a1'), tx: GOLD.txOf(A)?.state ?? null, links: pl.link.list().filter((x) => x.state === 'open').length,
          reserves: pl.reserve.list().length, force: f.ok || f.reason, state: m.state, returnStages: ev.filter((e) => e.type === 'gold:return').map((e) => e.stage), linkEnd: ev.filter((e) => e.type === 'link:end').map((e) => e.why),
          roster: ev.filter((e) => e.type === EV.MATCH + 'roster').map((e) => e.change), elbowStages: ev.filter((e) => e.type === 'gold:elbow').map((e) => e.stage), catches: ev.filter((e) => e.type === EV.PASS_CATCH).map((e) => e.who?.name ?? e.to?.name ?? '?') };
        ev.off();
        rows.push({ when, street: st.ok || st.reason, elbow: el.ok || el.reason, pre, remove: rv.ok ? rv.when : rv.reason, after, guard: G.ok(), guardBrief: G.brief(), stuck: S.brief(), stuckOk: S.ok() });
        G.off(); S.off();
      } finally { sim.dispose(); }
    }
    // (a receiver holding the ball is vacated at the next safe tick - a pad seat never lets go, so he stays: reported)
    const good = (x) => x.street === true && x.elbow === true && x.after.links === 0 && x.after.reserves === 0 && x.after.tx !== 'open' && x.after.force !== true && x.guard && x.stuckOk;
    return { ok: rows.every(good), rows };
  },

  // the PHANTOM x STAR chemical reaction in a real 2v2 match (defenders on the court): it fires, Star dunks, one score
  // of 2, both moves spent; a Star who is not sprinting gets an ordinary Bullet Pass; an ENEMY Star sprinting is never
  // the partner
  async starPhantomMatch() {
    await loadAll();
    const rows = {};
    for (const kase of ['reaction', 'notSprinting', 'enemyStar']) {
      const { sim, m } = await padMatch('2v2', { seed: 760 });
      try {
        const L = sim.layer, pl = sim.play, [A, S] = m.teams[0], [D1, D2] = m.teams[1];
        L.equip(A, 'phantom'); L.equip(S, kase === 'enemyStar' ? 'giant' : 'star'); L.equip(D1, 'lock'); L.equip(D2, kase === 'enemyStar' ? 'star' : 'giant');
        const h = m.attack[0], c = h.rimCenter();
        const at = (q, Dft, lat = 0, faceTo = c) => { const x = c.x + h.dir * Dft, y = c.y + lat, f = Math.atan2(faceTo.y - y, faceTo.x - x); pl.engine.blink(q, x, y, { anywhere: true, stop: true, face: f }); q.facing = q.bodyFacing = f; q.vel.x = 0; q.vel.y = 0; };
        const H = pl.holder(); if (H !== A) { if (H) pl.ball.transfer(H, A, 'test', { force: true }); else pl.ball.restart(A, {}); }
        at(A, 32, 0); at(S, 20, 5); at(D1, 26, -10, A.pos); at(D2, kase === 'enemyStar' ? 22 : 12, kase === 'enemyStar' ? -4 : -12, A.pos);
        sim.run(0.2, null, NS);
        const G = guard(sim, () => m);
        const ev = listen(L, [EV.REACTION, 'reaction:catch', 'reaction:end', 'star:reaction', SHOOT_EV.SCORED]);
        const runner = kase === 'enemyStar' ? D2 : S;
        const sp = kase === 'notSprinting' ? null : L.activate(runner, 'a2', { dir: { x: c.x - runner.pos.x, y: c.y - runner.pos.y } });
        sim.run(0.05, null, NS);
        const s0 = [...m.score];
        const r = L.activate(A, 'a2', { to: S });
        sim.run(4.5, null, NS);
        ev.off();
        const sc = ev.filter((e) => e.type === SHOOT_EV.SCORED);
        rows[kase] = { sprint: sp ? sp.ok || sp.reason : null, bullet: r.ok || r.reason, reaction: ev.filter((e) => e.type === EV.REACTION).length, caught: ev.some((e) => e.type === 'reaction:catch'),
          ends: ev.filter((e) => e.type === 'reaction:end').map((e) => e.why), scored: sc.map((e) => [e.who?.name, e.pts]), dScore: m.score[0] + m.score[1] - s0[0] - s0[1], reserves: pl.reserve.list().length, holder: pl.holder()?.name ?? null, guard: G.ok(), guardBrief: G.brief() };
        G.off();
      } finally { sim.dispose(); }
    }
    const R = rows.reaction, N = rows.notSprinting, E = rows.enemyStar;
    const ok = R.sprint === true && R.bullet === true && R.reaction === 1 && R.caught && R.scored.length === 1 && R.scored[0][1] === 2 && R.dScore === 2 && R.guard
      && N.bullet === true && N.reaction === 0 && N.guard && E.bullet === true && E.reaction === 0 && E.guard && R.reserves === 0;
    return { ok, rows };
  },

  // STAR in the air against the other Styles (directive §13 Star v Giant / Sniper, §20 "eligible airborne balls"):
  //  (a) a high loose ball between STAR's Sky Leap and GIANT's ordinary jump: one ball, one holder at most, the
  //      catch decided by the reach the sim gives each (reported)
  //  (b) Sky Leap against SNIPER's Perfect Arc from 3, 8 and 14 ft in front: STAR does not intercept every arc
  //  (c) Self-Oop with LOCK's Hands Up in front: one ball, one score at most, nothing reserved afterwards
  async starAerial() {
    await loadAll();
    const out = {};
    out.vsGiant = [];
    for (const gs of [3, -3]) {
      const P = await practice({ seed: 770, style: 'star' });
      const { sim, L, spot, put, add, give, run } = P, S = sim.you;
      try {
        put(S, spot(20, 0));
        const Gi = add('Gi', spot(20, gs), { style: 'giant' }), M = add('M', spot(20, 12), { team: 0 });
        give(M); run(0.1);
        const t = sim.play.ball.loose(M, { by: M, why: 'deflect', vel: { vx: 0, vy: 9.2 * Math.sign(S.pos.y - M.pos.y), vz: 27 } });
        const sev = listen(L, ['star:skyLeap']);
        const r = L.activate(S, 'a1');
        let gj = null, maxS = 0, maxG = 0;
        sim.run(2.6, (s) => { if (gj == null && s.world.time > 0.45 + 0.1) gj = Gi.tryMove?.('jump') ?? sim.play.actions?.start?.(Gi, 'jump', {}) ?? false; maxS = Math.max(maxS, S.z || 0); maxG = Math.max(maxG, Gi.z || 0); }, NS);
        sev.off();
        out.vsGiant.push({ giantAt: gs > 0 ? 'between (the ball passes him first)' : 'behind Star', toss: t.ok, sky: r.ok || r.reason, starStages: sev.map((e) => e.stage), giantJump: !!gj, holder: sim.play.holder()?.name ?? null, starApex: r2(maxS), giantApex: r2(maxG), guard: P.G.ok() });
      } finally { P.done(); }
    }
    out.vsSniper = [];
    for (const gap of [3, 8, 14]) {
      const P = await practice({ seed: 771, style: 'star' });
      const { sim, L, spot, put, add, give, run, c } = P, S = sim.you;
      try {
        const Sn = add('Sn', spot(24, 0), { style: 'sniper', faceTo: c });
        put(S, spot(24 - gap, 0), Sn.pos);
        give(Sn); run(0.2);
        const ev = listen(L, [SHOOT_EV.SCORED, 'star:skyLeap', EV.BLOCK]);
        const judged = [];
        const onEv = (list) => { for (const e of list) if (e.k === 'judged') judged.push(e.made); };
        sim.hooks.events.push(onEv);
        const a = L.activate(Sn, 'a1', { dir: { x: c.x - Sn.pos.x, y: c.y - Sn.pos.y } });
        run(0.3);
        const r = L.activate(S, 'a1');
        let bz = 0, near = Infinity;
        sim.run(5.5, () => { for (const b of sim.balls) if (!b.heldBy) { bz = Math.max(bz, b.z || 0); near = Math.min(near, Math.hypot(b.x - c.x, b.y - c.y) + Math.abs((b.z || 0) - 10)); } }, NS);
        ev.off(); sim.hooks.events.splice(sim.hooks.events.indexOf(onEv), 1);
        out.vsSniper.push({ gap, arc: a.ok || a.reason, sky: r.ok || r.reason, starStages: ev.filter((e) => e.type === 'star:skyLeap').map((e) => e.stage), caughtByStar: ev.some((e) => e.type === 'star:skyLeap' && e.stage === 'catch'),
          ballApex: r2(bz), nearestRim: r2(near), judged, scored: ev.filter((e) => e.type === SHOOT_EV.SCORED).length, holder: sim.play.holder()?.name ?? null, guard: P.G.ok() });
      } finally { P.done(); }
    }
    {
      const P = await practice({ seed: 772, style: 'star' });
      const { sim, L, spot, put, add, give, run, c } = P, S = sim.you;
      try {
        put(S, spot(26, 2));
        const Lk = add('Lk', spot(21, 1), { style: 'lock' });
        give(S); run(0.1);
        const aw = await withDev(() => { L.dev.refill(S, 'awaken'); return L.activate(S, 'awaken'); }); run(4);
        give(S); put(S, spot(26, 2)); put(Lk, spot(21, 1), S.pos); run(0.1);
        const ev = listen(L, [SHOOT_EV.SCORED, 'star:selfOop', 'lock:fieldHit']);
        const hu = L.activate(Lk, 'a2'); run(0.3);
        const r = L.activate(S, 'a3');
        run(4.5);
        ev.off();
        out.selfOopVsHandsUp = { awaken: aw.ok || aw.reason, handsUp: hu.ok || hu.reason, selfOop: r.ok || r.reason, stages: ev.filter((e) => e.type === 'star:selfOop').map((e) => e.stage), fieldHits: ev.filter((e) => e.type === 'lock:fieldHit').map((e) => e.kind),
          scored: ev.filter((e) => e.type === SHOOT_EV.SCORED).map((e) => e.pts), reserves: sim.play.reserve.list().length, holders: sim.world.athletes.filter((a) => a.ball).length, guard: P.G.ok() };
      } finally { P.done(); }
    }
    const g = out.vsGiant, sn = out.vsSniper, so = out.selfOopVsHandsUp;
    const ok = g.every((x) => x.toss && x.sky === true && x.guard && x.holder) && sn.every((x) => x.arc === true && x.guard && x.scored <= 1) && sn.some((x) => !x.caughtByStar)
      && so.awaken === true && so.selfOop === true && so.scored.length <= 1 && so.reserves === 0 && so.holders <= 1 && so.guard;
    return { ok, ...out };
  },

  // ACE's 100% Drive planning hold in a 1v1 match, then the planner's seat is released (a disconnect -> recovery): the
  // plan ends at once (HUNDRED.policy: release 'cancel'), the match clock and the held defender run again, the ball is
  // his in ordinary play; nothing reserved; one ball
  async aceHundredDisconnect() {
    await loadAll();
    const { sim, m } = await padMatch('1v1', { seed: 780 });
    try {
      const L = sim.layer, pl = sim.play, [A] = m.teams[0], [D] = m.teams[1];
      L.equip(A, 'ace');
      const h = m.attack[0], c = h.rimCenter();
      const at = (q, Dft, lat = 0, faceTo = c) => { const x = c.x + h.dir * Dft, y = c.y + lat, f = Math.atan2(faceTo.y - y, faceTo.x - x); pl.engine.blink(q, x, y, { anywhere: true, stop: true, face: f }); q.facing = q.bodyFacing = f; q.vel.x = 0; q.vel.y = 0; };
      const giveA = () => { const H = pl.holder(); if (H !== A) { if (H) pl.ball.transfer(H, A, 'test', { force: true }); else pl.ball.restart(A, {}); } };
      giveA(); at(A, 26); sim.run(0.1, null, NS);
      const aw = await withDev(() => { L.dev.refill(A, 'awaken'); return L.activate(A, 'awaken'); });
      sim.run(4, null, NS);
      giveA(); at(A, 70, 0); at(D, 60, 0, A.pos); sim.run(0.1, null, NS);
      const G = guard(sim, () => m);
      const ev = listen(L, ['plan:start', 'plan:cancel', 'plan:commit', 'ace:hundred', EV.MATCH + 'roster']);
      const r = L.activate(A, 'a1');
      sim.run(1.0, null, NS);
      const clock0 = m.clock;
      sim.run(0.5, null, NS);
      const during = { plan: pl.plan.of(A)?.state ?? null, clockHeld: pl.match.clockHeld(), clockMoved: r3(clock0 - m.clock), defenderHeld: pl.plan.held(D) };
      const seat = pl.roster.seatOf(A);
      const sc = pl.roster.setController(seat.slot, 'recovery');
      sim.run(1 / 60, null, NS);
      const right = { plan: pl.plan.of(A)?.state ?? null, active: !!pl.plan.active(), clockHeld: pl.match.clockHeld(), defenderHeld: pl.plan.held(D) };
      const clock1 = m.clock;
      sim.run(2, null, NS);
      const after = { clockMoved: r3(clock1 - m.clock), reserves: pl.reserve.list().length, holders: sim.world.athletes.filter((a) => a.ball).length, state: m.state, usesLeft: L.abilities.usesLeft?.(A, 'ace.hundred') ?? null };
      ev.off();
      const res = { awaken: aw.ok || aw.reason, hundred: r.ok || r.reason, during, setController: sc.ok ? sc.when : sc.reason, right, after,
        events: ev.map((e) => `${e.type}:${e.stage || e.why || e.change || ''}`), guard: G.ok(), guardBrief: G.brief() };
      G.off();
      const ok = res.awaken === true && res.hundred === true && during.plan === 'planning' && during.clockHeld && during.clockMoved === 0 && during.defenderHeld
        && !right.active && !right.clockHeld && !right.defenderHeld && after.clockMoved > 1 && after.reserves === 0 && after.holders <= 1 && res.guard;
      return { ok, ...res };
    } finally { sim.dispose(); }
  },

  // the lead's browser report (Pillage refused "Opponent must have used an ability!" once): headless, a Pillage pressed
  // the frame the rival's move COMMITS steals it, and so does one a second later; only a press before the commit (the
  // rival's move is still winding up, nothing was used yet) is refused, by the rules
  async pillageAfterCommit() {
    await loadAll();
    const one = async (mode) => {
      const P = await practice({ seed: 790, style: 'thief' });
      const { sim, L, spot, put, add, give, run } = P, Th = sim.you;
      try {
        put(Th, spot(26, -6));
        const F = add('F', spot(20, 6), { style: 'flash' });
        give(F); run(0.1);
        const d = L.activate(F, 'a1', { dir: { x: 0, y: 1 } });
        let steps = 0;
        if (mode === 'atCommit') while (!L.history.last(F) && steps < 120) { sim.run(1 / 120, null, NS); steps++; }
        if (mode === 'later') run(1);
        const r = L.activate(Th, 'a1', {});                    // (no aim, no focus: the only opponent)
        run(0.6);
        return { mode, dash: d.ok, commitAfter: mode === 'atCommit' ? r3(steps / 120) : null, r: r.ok || r.reason, stolen: L.theft.stolenIn(Th, 'a1')?.id ?? null, guard: P.G.ok() };
      } finally { P.done(); }
    };
    const pre = await one('beforeCommit'), at = await one('atCommit'), later = await one('later');
    const ok = pre.r === TT.noMove && !pre.stolen && at.stolen === 'flash.dash' && later.stolen === 'flash.dash' && pre.guard && at.guard && later.guard;
    return { ok, beforeCommit: pre, atCommit: at, later };
  },

  // ================================================================ 5. determinism (play layer)
  async determinism() {
    await loadAll();
    const cases = [
      ['1v1', { seed: 91, home: ['ace'], away: ['thief'], secs: 30 }],
      ['2v2', { seed: 92, home: ['star', 'phantom'], away: ['gold', 'thief'], secs: 30 }],
      ['3v3', { seed: 93, home: ['ace', 'gold', 'star'], away: ['thief', 'thief', 'copycat'], secs: 30 }],
    ];
    const rows = [];
    for (const [mode, o] of cases) { const a = await Q2.trace(mode, o), b = await Q2.trace(mode, o); rows.push({ mode, styles: `${o.home.join('/')} v ${o.away.join('/')}`, a, b, same: a.hash === b.hash && a.decisions === b.decisions }); }
    return { ok: rows.every((x) => x.same && x.a.decisions > 0), rows };
  },

  // ================================================================ 6. multiplayer: the room, every Style dealt
  // authority and replica in their own realms (worker threads, dmath), hashes every second: two 5v5 rooms that deal all
  // 12 Styles between them (four humans each mashing every key incl. C V B T G and the digits, their Awakening meter
  // poked full every 10 s from the join tick on), a late joiner fast-forwarding to mid-match, a 3v3 with a takeover / hand-back and a
  // disconnect -> recovery -> return, a 2v2; then the 100% Drive whose human disconnects while he plans
  async mpRooms() {
    await loadAll();
    const pokesFor = (humans, ticks) => { const k = []; for (let t = 600; t < ticks; t += 600) for (const s of humans) k.push({ tick: t + s * 97, slot: s, what: 'awaken' }); return k; };
    const rooms = [
      { name: '5v5 A', cfg: { mode: '5v5', seed: 21, styles: { home: ['ace', 'star', 'gold', 'thief', 'jackpot'], away: ['sniper', 'lock', 'flash', 'emperor', 'copycat'] }, humans: [0, 2, 5, 7] }, ticks: 3600, join: 1800 },
      { name: '5v5 B', cfg: { mode: '5v5', seed: 22, styles: { home: ['giant', 'phantom', 'thief', 'star', 'ace'], away: ['gold', 'thief', 'ace', 'star', 'phantom'] }, humans: [1, 3, 6, 8] }, ticks: 3600, join: 2400 },
      { name: '3v3 takeover', cfg: { mode: '3v3', seed: 23, styles: { home: ['ace', 'star', 'gold'], away: ['thief', 'phantom', 'giant'] }, humans: [0, 3] }, ticks: 3600, join: 1500,
        controls: [{ tick: 900, slot: 1, kind: 'human' }, { tick: 1500, slot: 0, kind: 'recovery' }, { tick: 2100, slot: 1, kind: 'ai' }, { tick: 2400, slot: 0, kind: 'human' }] },
      { name: '2v2', cfg: { mode: '2v2', seed: 24, styles: { home: ['thief', 'gold'], away: ['star', 'ace'] }, humans: [0, 2] }, ticks: 3600, join: 1200 },
    ];
    const rows = [];
    for (const R of rooms) {
      // (a poke is a test nudge outside the frames: a joiner's fast-forward can't replay it, so they start at the join)
      const pokes = pokesFor(R.cfg.humans, R.ticks).filter((k) => k.tick >= R.join);
      const t0 = Date.now();
      const A = await job({ kind: 'author', cfg: R.cfg, ticks: R.ticks, script: 'hunt', pokes, controls: R.controls || [], hashEvery: 60 });
      const B = await job({ kind: 'replica', cfg: R.cfg, frames: A.frames, pokes, hashEvery: 60 });
      const J = await job({ kind: 'replica', cfg: R.cfg, frames: A.frames, pokes, hashEvery: 60, joinAt: R.join });
      const d = firstDiff(A.hashes, B.hashes);
      const jh = A.hashes.filter((h) => h[0] >= R.join);
      const dj = firstDiff(jh, J.hashes);
      rows.push({ name: R.name, styles: A.seats.map((s) => s.styleId).join(','), ticks: A.stats.ticks, hashes: A.hashes.length, firstDiff: d, joinFirstDiff: dj, joinHashes: J.hashes.length, joinFfMs: r2(J.ffMs),
        score: A.stats.score, replicaScore: B.score, holds: A.holds, holdTicks: A.holdTicks, events: A.events.map((e) => e.slice(0, 3)), aiErrors: A.stats.aiErrors, errors: [...A.stats.errors, ...B.errors, ...J.errors],
        leaks: A.stats.leaks, msPerTick: r3(A.stats.msPerTick), replicaMsPerTick: r3(B.applyMs), bytesPerTick: r2(A.stats.bytesPerTick), wallMs: Date.now() - t0 });
    }
    const dealt = new Set(rows.slice(0, 2).flatMap((x) => x.styles.split(',')));
    // the 100% Drive + disconnect (an eval worker: room.js with its own pokes; see ROOM_WORKER)
    const hj = { cfg: { mode: '1v1', seed: 31, styles: { home: ['ace'], away: ['lock'] }, humans: [0] }, aceSeat: 0, ticks: 1500,
      pokes: [{ tick: 600, what: 'setup' }], input: [{ tick: 602, slot: 0, f: { held: 0, pressed: 8192, released: 0, mouse: null, pick: null } }, { tick: 900, slot: 0, f: { held: 0, pressed: 512, released: 0, mouse: null, pick: null } }],
      steer: [905, 960], controls: [{ tick: 960, slot: 0, kind: 'recovery' }] };
    const HA = await roomJob({ ...hj, role: 'author' });
    const HB = await roomJob({ ...hj, role: 'replica', frames: HA.frames });
    const hd = firstDiff(HA.hashes, HB.hashes);
    const planStart = HA.events.find((e) => e[1] === 'plan:start'), planEnd = HA.events.find((e) => e[1] === 'plan:cancel' || e[1] === 'plan:commit');
    // (the room waits for its own safe point - a held plan is not one - so the plan is not cancelled as on the bare
    // roster (aceHundredDisconnect): the leaving seat's keys are let go, the plan runs to its length cap and commits, and
    // the seat goes to recovery after the run; bounded by the plan's cap and the room's maxWaitTicks)
    const release = HA.events.find((e) => e[1] === 'match:roster' && e[2] === 'release' && e[3]);
    const hundred = { firstDiff: hd, hashes: HA.hashes.length, planStart: planStart?.[0] ?? null, planEnd: planEnd ? `${planEnd[1]}:${planEnd[2]}@${planEnd[0]}` : null, release: release?.[0] ?? null,
      events: HA.events.filter((e) => e[3]).map((e) => `${e[0]} ${e[1]} ${e[2]}`).slice(0, 14), clockMaxTicks: HA.clockMaxTicks, heldMaxTicks: HA.heldMaxTicks, planAfter: HA.planAfter, seats: HA.seats, errors: [...HA.errors, ...HB.errors], score: HA.score };
    const ok = rows.every((x) => x.firstDiff < 0 && x.joinFirstDiff < 0 && x.hashes === 60 && x.joinHashes > 0 && !x.errors.length && x.aiErrors === 0 && !Object.keys(x.leaks || {}).length)
      && dealt.size === 12 && hd < 0 && planStart && planEnd && planEnd[0] - 960 <= 300 && release && release[0] >= planEnd[0] && HA.seats[0] === 'recovery' && !HA.planAfter && HA.clockMaxTicks < 9 * 60 && HA.heldMaxTicks < 9 * 60 && !hundred.errors.length;
    return { ok, dealt: dealt.size, rows, hundred };
  },

  // ================================================================ 7. performance
  // the sim: the page's 5v5 (play layer, B:Z brain, Styles AI) with the four new Styles on both sides, 20 s measured
  // after 4 s; then everyone awake with every Zone on. Budget: 8 ms / frame avg (play-qa.perf5v5, styles2-qa.perf8).
  // The fx: 12 vol III auras (the four profiles x3, awakened, every Zone look), the route ribbon, the cosmic backdrop,
  // pass and meteor trails, Devour marks, plus a vol III dunk impact every 0.5 s, 600 frames at 'high' and at 'low':
  // update + draw ms per frame on a stub canvas and the live counts (fx.counts(), fx.v2.counts())
  async perf12() {
    await loadAll();
    const meas = (s, secs) => {
      const times = [];
      for (let i = 0; i < secs * FPS; i++) { const t0 = performance.now(); s.frame(DT); times.push(performance.now() - t0); }
      times.sort((a, b) => a - b);
      const avg = times.reduce((a, b) => a + b, 0) / times.length;
      return { avg: r3(avg), p95: r3(times[Math.floor(times.length * 0.95)]), max: r3(times[times.length - 1]), stepsPerSec: Math.round(1000 / avg) };
    };
    const sim = await Q2.playMatch('5v5', { seed: 95, home: ['ace', 'star', 'gold', 'thief', 'phantom'], away: ['thief', 'gold', 'star', 'ace', 'giant'] });
    let base, awake, gOk = false, gB = null;
    try {
      sim.run(4, null, NS);
      const G = guard(sim, () => sim.m);
      base = meas(sim, 20);
      // (most Styles awaken only with the ball: each one is handed it in turn, then awakens; the Zones need nothing)
      const why = {};
      let peakAwake = 0;
      await withDev(() => {
        const pl = sim.play;
        for (const q of everyone(sim.m)) {
          sim.layer.dev.refill(q, 'both'); sim.layer.activate(q, 'zone');
          if (!q.ball) { const H = sim.world.athletes.find((a) => a.ball); if (H) pl.ball.transfer(H, q, 'test', { force: true, teammate: true }); else pl.ball.restart(q, {}); }
          for (let k = 0; k < 6 && !q.ball; k++) sim.frame(DT);
          const r = sim.layer.activate(q, 'awaken'); if (!r.ok) why[q.name] = r.reason;
          for (let k = 0; k < 30; k++) sim.frame(DT);
          peakAwake = Math.max(peakAwake, everyone(sim.m).filter((x) => sim.layer.state(x)?.awaken?.active).length);
        }
      });
      const atStart = { awake: everyone(sim.m).filter((q) => sim.layer.state(q)?.awaken?.active).length, zones: everyone(sim.m).filter((q) => sim.layer.state(q)?.zone?.active).length };
      awake = meas(sim, 10);
      awake.atStart = atStart; awake.refused = why; awake.peakAwake = peakAwake;
      awake.awakeAtEnd = everyone(sim.m).filter((q) => sim.layer.state(q)?.awaken?.active).length;
      awake.zonesAtEnd = everyone(sim.m).filter((q) => sim.layer.state(q)?.zone?.active).length;
      gOk = G.ok(); gB = G.brief(); G.off();
    } finally { sim.dispose(); }
    const fx = await fxStress();
    const ok = base.avg < 8 && awake.avg < 8 && gOk && fx.every((x) => !x.error && x.avg < 8);
    return { ok, msPerFrame5v5: base, everyoneAwake5v5: awake, guard: gB, fx };
  },
};

export const helpers = { aiGame, practice, makeUse, stuckWatch, stealStage };
