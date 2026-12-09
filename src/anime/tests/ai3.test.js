// Styles volume III, the AI (directive 10 §12, §20; A10; docs/anime/ai.md §12): the four new Styles (ACE, STAR, GOLD,
// THIEF) used by the AI on both paths - the B:Z play layer (?play=1: the B:Z brain plus the Styles AI, as the page and
// the room build them) and the Styles-only page - and played against; stolen / borrowed moves through their origin's
// hints; planning holds and linked passes never left open; a human taking or leaving a seat mid-ability; determinism.
//   node tools/anime-test.mjs ai3            (AI3_LOG=1 prints the full per-ability reports)
import { makeSim } from './harness.js';
import { makePad } from './play-qa.test.js';
import { createPlayAI } from '../ai/play/brain.js';
import { createStylesAI, loadHints, hintLookup } from '../ai/index.js';
import { loadStyles } from '../styles/index.js';
import { getStyle } from '../core/style.js';
import { getAbility, entryIds } from '../core/ability.js';
import { hash32 } from '../core/rng.js';
import { teleport } from '../play/match.js';
import { rimOf } from '../play/shoot.js';
import { DEV } from '../balance.js';

const NS = { stopAtOver: false };
const FPS = 60;
const NEW = ['ace', 'star', 'gold', 'thief'];
const r2 = (x) => (x == null ? x : Math.round(x * 100) / 100);
const withDev = async (fn) => { const was = DEV.on; DEV.on = true; try { return await fn(); } finally { DEV.on = was; } };
const log = (o) => { if (process.env.AI3_LOG) console.log(JSON.stringify(o)); };
let loaded = null;
const ready = () => (loaded ||= loadStyles((e) => { throw e; }).then(() => loadHints()));

// Every move of the four kits the AI is expected to start (slots, awakened slots, follow-ups, branches), plus the Zone
// and the Awakening. kitList() checks this list against the Styles' own slots, so it can't go stale.
const KIT = {
  ace: ['ace.drive', 'ace.instinct', 'ace.fade', 'ace.hundred', 'ace.tooEasy', 'ace.missile', 'ace.zone', 'ace.awaken'],
  star: ['star.superDunk', 'star.skyLeap', 'star.drive', 'star.sprint', 'star.meteor', 'star.starDrive', 'star.starPass', 'star.selfOop', 'star.zone', 'star.awaken'],
  gold: ['gold.streetDribble', 'gold.needlePass', 'gold.elbowPass', 'gold.forcePass', 'gold.pressure', 'gold.catch', 'gold.chainHandles', 'gold.drive', 'gold.fakeDrive', 'gold.goldenEye', 'gold.imBetter', 'gold.zone', 'gold.awaken'],
  thief: ['thief.pillage', 'thief.stolenDribble', 'thief.stolenDrive', 'thief.roughPlay', 'thief.itsMine', 'thief.totalTheft', 'thief.zone', 'thief.awaken'],
};
// situational moves a seeded match may not offer (a high free ball over STAR, GOLD's branches in the few seconds of
// Chain Handles, the loose ball after a Pressure strip): each has its own staged test below
const STAGED = new Set(['star.skyLeap', 'gold.drive', 'gold.fakeDrive', 'gold.catch']);
// GOLD's passes need a teammate: the 1v1 Styles-only page has none
const TEAM_ONLY = new Set(['gold.needlePass', 'gold.elbowPass', 'gold.forcePass']);

// ---------------------------------------------------------------- the page game (?play=1), headless, chosen Styles
// What anime.html?play=1 builds: the play layer, the Styles AI and the B:Z brain; 'you' an AI too (attached), home[0].
export async function playMatch(mode, { seed = 1, home = [], away = [], difficulty = 'normal' } = {}) {
  await ready();
  const sim = await makeSim({ seed, mode: 'practice', you: { brain: 'idle' }, play: true });
  sim.you.ball = null; sim.world.remove(sim.you);
  for (const b of [...sim.balls]) sim.balls.splice(sim.balls.indexOf(b), 1);
  const stylesAI = createStylesAI({ layer: sim.layer, world: sim.world, getMatch: () => sim.match, isHuman: () => false, seed, difficulty, hooks: sim.hooks, autoLoad: false });
  const ai = createPlayAI(sim.play, { difficulty, styles: stylesAI, seed });
  sim.world.add(sim.you, null);
  const m = sim.play.match.start({ mode, sim, seed: 700 + seed, styles: { home: [null, ...home.slice(1)], away }, brainFor: (a, info) => ai.brainFor(a, info) });
  sim.match = m;
  ai.attach(sim.you, { team: 0, slot: 0 });
  if (home[0]) sim.layer.equip(sim.you, home[0]);
  const dispose0 = sim.dispose;
  sim.dispose = () => { m?.stop(); ai.dispose(); stylesAI.dispose(); dispose0(); };
  Object.assign(sim, { ai, stylesAI, m });
  return sim;
}
// a human seat (the AI lets go, a pad drives him) and back to the AI - play-ai-control.test.js's helpers
function toHuman(sim, p) {
  sim.ai.detach(p);
  const pad = makePad(sim, p);
  p.ctrl = pad.brain;
  sim.play.input.setHuman(p, pad.source);
  return pad;
}
function toAI(sim, p) {
  sim.play.input.setHuman(p, null);
  return sim.ai.adapter().attach(p, { team: p.playTeam?.team, slot: p.playTeam?.slot, pos: p.playTeam?.pos });
}
const errorsOf = (sim) => [
  ...sim.play.errors.map((e) => `play ${e.where}: ${String(e.error?.message || e.error).slice(0, 160)}`),
  ...sim.layer.errors.map((e) => `layer ${e.where}: ${String(e.error?.message || e.error).slice(0, 160)}`),
  ...(sim.stylesAI?.errors || []).map((e) => `ai ${e.where}: ${String(e.error).slice(0, 160)}`),
].slice(0, 6);

// every frame: at most one holder; how long a planning hold, a link, the clock hold or a ball reservation stays open;
// every plan:start paired with its commit / cancel, every link:open with its link:end
export function watchHolds(sim) {
  const W = { frames: 0, twoHolders: 0, maxPlan: 0, maxLink: 0, maxClockHeld: 0, maxReserve: 0, plans: 0, links: 0, linkKinds: {},
    planStarts: 0, planEnds: 0, planWhy: {}, aiConfirms: 0, linkOpens: 0, linkEnds: 0, linkWhy: {} };
  let planT = 0, clockT = 0;
  const seenLinks = new Set(), seenPlans = new Set(), resT = new Map(), openPlans = new Map(), openLinks = new Map();
  const fn = () => {
    const P = sim.play; if (!P || P.disposed) return;
    W.frames++;
    if (sim.world.athletes.filter((a) => a.ball).length > 1) W.twoHolders++;
    const pl = P.plan?.active?.();
    if (pl) { if (!seenPlans.has(pl.id)) { seenPlans.add(pl.id); W.plans++; } planT += 1 / FPS; W.maxPlan = Math.max(W.maxPlan, planT); } else planT = 0;
    if (P.match?.clockHeld?.()) { clockT += 1 / FPS; W.maxClockHeld = Math.max(W.maxClockHeld, clockT); } else clockT = 0;
    for (const L of P.link?.list?.() || []) {
      if (!seenLinks.has(L)) { seenLinks.add(L); W.links++; L.__t0 = sim.world.time; }
      if (L.state === 'open') { const a = sim.world.time - L.__t0; W.maxLink = Math.max(W.maxLink, a); W.linkKinds[L.kind] = Math.max(W.linkKinds[L.kind] || 0, r2(a)); }
    }
    for (const a of sim.world.athletes) {
      const R = P.reserve?.of?.(a);
      if (R) { resT.set(a, (resT.get(a) || 0) + 1 / FPS); W.maxReserve = Math.max(W.maxReserve, resT.get(a)); } else resT.delete(a);
    }
  };
  const bus = sim.layer.bus, t = () => sim.world.time;
  const offs = [
    bus.on('plan:start', (e) => { W.planStarts++; openPlans.set(e.plan?.id, t()); }),
    ...['plan:commit', 'plan:cancel'].map((k) => bus.on(k, (e) => {
      W.planEnds++; openPlans.delete(e.plan?.id);
      const w = `${k.slice(5)}:${e.why}`; W.planWhy[w] = (W.planWhy[w] || 0) + 1;
      if (k === 'plan:commit' && e.why === 'confirm' && sim.stylesAI?.brainOf?.(e.who)) W.aiConfirms++;
    })),
    bus.on('link:open', (e) => { W.linkOpens++; openLinks.set(e.link, t()); }),
    bus.on('link:end', (e) => { W.linkEnds++; openLinks.delete(e.link); const w = `${e.state}:${e.why}`; W.linkWhy[w] = (W.linkWhy[w] || 0) + 1; }),
  ];
  sim.hooks.frame.push(fn);
  W.off = () => { const i = sim.hooks.frame.indexOf(fn); if (i >= 0) sim.hooks.frame.splice(i, 1); offs.forEach((o) => o()); };
  // still open at the end, and older than `grace` s: a hold that was left open
  W.leftOpen = (grace = 10) => ({ plans: [...openPlans.values()].filter((t0) => t() - t0 > grace).length, links: [...openLinks.values()].filter((t0) => t() - t0 > grace).length });
  W.brief = () => ({ frames: W.frames, twoHolders: W.twoHolders, plans: W.plans, maxPlan: r2(W.maxPlan), planStarts: W.planStarts, planEnds: W.planEnds, planWhy: W.planWhy, aiConfirms: W.aiConfirms,
    links: W.links, linkOpens: W.linkOpens, linkEnds: W.linkEnds, linkWhy: W.linkWhy, maxLink: r2(W.maxLink), linkKinds: W.linkKinds, maxClockHeld: r2(W.maxClockHeld), maxReserve: r2(W.maxReserve), leftOpen: W.leftOpen() });
  return W;
}
// the bounds a hold must keep: the plan's 6 s timeout (one frame of slack), the 9 s clamp for the clock hold, links
// and reservations closed well inside the roster's 10 s takeover wait, nothing left open
function holdProblems(W) {
  const out = [], b = W.brief();
  if (b.twoHolders) out.push(`two holders on ${b.twoHolders} frames`);
  if (b.maxPlan > 6.1) out.push(`a plan held ${b.maxPlan} s`);
  if (b.maxClockHeld > 9) out.push(`the clock held ${b.maxClockHeld} s`);
  if (b.maxLink > 9) out.push(`a link open ${b.maxLink} s`);
  if (b.maxReserve > 9) out.push(`a ball reserved ${b.maxReserve} s`);
  if (b.leftOpen.plans || b.leftOpen.links) out.push(`left open: ${JSON.stringify(b.leftOpen)}`);
  return out;
}

// counts of ability starts (by id), Zones and Awakenings, for athletes wearing `styles`
function countUses(sim, styles) {
  const used = {}, bus = sim.layer.bus, mine = (p) => styles.includes(sim.layer.styleOf(p)?.id);
  const add = (k) => { used[k] = (used[k] || 0) + 1; };
  const offs = [
    bus.on('ability:start', (e) => { if (mine(e.who)) add(e.ab?.id || e.id); }),
    bus.on('zone:on', (e) => { if (mine(e.who)) add(`${sim.layer.styleOf(e.who).id}.zone`); }),
    bus.on('awaken:start', (e) => { if (mine(e.who)) add(`${sim.layer.styleOf(e.who).id}.awaken`); }),
  ];
  Object.defineProperty(used, 'off', { value: () => offs.forEach((o) => o()), enumerable: false });
  return used;
}
function refiller(sim, every) {
  let t = 0;
  return () => { if ((t += 1 / FPS) >= every) { t = 0; for (const a of sim.world.athletes) sim.layer.dev.refill(a, 'both'); } };
}
const live = (sim, s = 10) => sim.until(() => sim.m.state === 'live', s);

// the Styles-only page (no play layer): 1v1, the engine's AIBrain plays ball, the Styles AI presses the abilities
async function stylesOnly(id, seed, secs, { opp = id, refill = 12 } = {}) {
  await ready();
  const sim = await makeSim({ seed, you: { style: id }, opp: { style: opp } });
  const ai = createStylesAI({ layer: sim.layer, world: sim.world, getMatch: () => sim.match, isHuman: () => false, seed, hooks: sim.hooks, autoLoad: false });
  const used = countUses(sim, [id]), refused = {};
  sim.layer.bus.on('ability:fail', (e) => { if (e.rejected && ai.brainOf(e.who)) refused[e.reason] = (refused[e.reason] || 0) + 1; });
  let rt = 0;
  sim.run(secs, (s) => {
    if ((rt += 1 / FPS) > refill) { rt = 0; for (const p of [s.you, s.opp]) if (p) s.layer.dev.refill(p, 'both'); }
    if (s.match?.phase === 'over') s.newGame();
  }, NS);
  used.off();
  const out = { used: { ...used }, refused, aiErrors: ai.errors.length, layerErrors: sim.layer.errors.length };
  ai.dispose(); sim.dispose();
  return out;
}
async function playOnlyOf(id) { try { return new Set((await import(`../styles/${id}/ai.js`)).PLAY_ONLY || []); } catch { return new Set(); } }

// one seeded play-layer match: kit use of `id` wearers, the holds, the errors
async function kitRun(mode, id, seed, secs, home, away) {
  const sim = await playMatch(mode, { seed, home, away });
  const used = countUses(sim, [id]), W = watchHolds(sim), rf = refiller(sim, 15);
  sim.run(secs, rf, NS);
  used.off(); W.off();
  const out = { used: { ...used }, holds: W.brief(), holdProblems: holdProblems(W), errors: errorsOf(sim) };
  sim.dispose();
  return out;
}

export const tests = {
  // the KIT list above against the Styles' own slots and follow-ups (no move of the four kits is left out of the tests)
  async kitList() {
    await ready();
    const missing = {};
    for (const id of NEW) {
      const S = getStyle(id);
      const kit = [...new Set([...Object.values(S.slots || {}), ...Object.values(S.awakening?.slots || {})].flatMap(entryIds))];
      const fu = kit.flatMap((a) => [getAbility(a)?.followups?.ok, getAbility(a)?.followups?.fail]).filter(Boolean);
      const m = [...kit, ...fu].filter((a) => !KIT[id].includes(a));
      if (m.length) missing[id] = m;
    }
    return { ok: !Object.keys(missing).length, missing };
  },

  // the play layer (?play=1 / the room): each new Style in a 3v3 (two of it, beside PHANTOM, against the other three
  // new Styles) and a 1v1 against the next one. Pooled, its AI starts every move of its kit, its Zone and its Awakening -
  // apart from the STAGED moves, which get their own tests - with no error and no hold left open.
  async kitPlay() {
    return withDev(async () => {
      const out = {}, bad = [];
      for (const id of NEW) {
        const others = NEW.filter((x) => x !== id);
        const a = await kitRun('3v3', id, 3, 150, [id, id, 'phantom'], others);
        const b = await kitRun('1v1', id, 5, 90, [id], [others[0]]);
        const runs = [a, b], used = {};
        const pool = () => { for (const k in used) delete used[k]; for (const r of runs) for (const [k, n] of Object.entries(r.used)) used[k] = (used[k] || 0) + n; };
        pool();
        // a second 3v3 seed when the first leaves a move unused: GOLD's Elbow/Force Pass chain needs a mate open
        // behind the man in the lane after a Needle Pass, which one seed's 150 s doesn't always give
        // (a third when that one doesn't either: Star's board moves landing changed how those games go, 2026-12-07)
        for (const sd of [4, 6, 8, 10]) if (KIT[id].some((k) => !used[k] && !STAGED.has(k))) { runs.push(await kitRun('3v3', id, sd, 150, [id, id, 'phantom'], others)); pool(); }
        const unused = KIT[id].filter((k) => !used[k]);
        const notStaged = unused.filter((k) => !STAGED.has(k));
        const errors = runs.flatMap((r) => r.errors);
        out[id] = { unused, used, holds3v3: a.holds, holds1v1: b.holds, extraSeed: runs.length > 2, errors };
        if (notStaged.length) bad.push(`${id}: never used ${notStaged.join(', ')}`);
        if (errors.length) bad.push(`${id}: errors ${errors[0]}`);
        for (const p of runs.flatMap((r) => r.holdProblems)) bad.push(`${id}: ${p}`);
      }
      log({ kitPlay: out });
      return { ok: !bad.length, bad, unused: Object.fromEntries(NEW.map((id) => [id, out[id].unused])), used: Object.fromEntries(NEW.map((id) => [id, out[id].used])) };
    });
  },

  // the Styles-only page (no play layer): every move that doesn't need the play layer (PLAY_ONLY in the Style's ai.js)
  // or a teammate is used, and the AI is never refused for want of the play layer
  async kitStylesOnly() {
    return withDev(async () => {
      const out = {}, bad = [];
      for (const id of NEW) {
        // (two seeds pooled: THIEF's Stolen Drive is the follow-up of a Stolen Dribble that has to land first)
        const r = { used: {}, refused: {}, aiErrors: 0, layerErrors: 0 };
        for (const seed of [3, 4]) {
          const o = await stylesOnly(id, seed, 120, { opp: id === 'thief' ? 'ace' : id });
          for (const [k, n] of Object.entries(o.used)) r.used[k] = (r.used[k] || 0) + n;
          for (const [k, n] of Object.entries(o.refused)) r.refused[k] = (r.refused[k] || 0) + n;
          r.aiErrors += o.aiErrors; r.layerErrors += o.layerErrors;
        }
        const po = await playOnlyOf(id);
        const need = KIT[id].filter((k) => !po.has(k) && !TEAM_ONLY.has(k) && !STAGED.has(k));
        const unused = need.filter((k) => !r.used[k]);
        const playRefusals = Object.entries(r.refused).filter(([k]) => /play/i.test(k));
        out[id] = { unused, used: r.used, refused: r.refused, playOnly: [...po] };
        if (unused.length) bad.push(`${id}: never used ${unused.join(', ')}`);
        if (playRefusals.length) bad.push(`${id}: refused for the play layer ${JSON.stringify(playRefusals)}`);
        if (r.aiErrors || r.layerErrors) bad.push(`${id}: errors ai ${r.aiErrors} layer ${r.layerErrors}`);
        for (const k of po) if (r.used[k]) bad.push(`${id}: started the play-only ${k} on the Styles-only page`);
      }
      log({ kitStylesOnly: out });
      return { ok: !bad.length, bad, out };
    });
  },

  // STAGED: a high free ball over STAR (off the ball, Sky Leap ready): his AI leaps for it. The rival stands on a pad;
  // the ball goes up from his hands (38 ft/s: over a standing catch) with STAR 13 ft away.
  async skyLeapStaged() {
    return withDev(async () => {
      const trials = [], bad = [];
      for (const seed of [1, 2, 3]) {
        const sim = await playMatch('1v1', { seed, home: ['star'], away: ['ace'] });
        const star = sim.you, foe = sim.m.teams[1][0];
        let leapAt = null;
        const off = sim.layer.bus.on('ability:start', (e) => { if (e.who === star && (e.ab?.id || e.id) === 'star.skyLeap') leapAt ??= sim.world.time; });
        toHuman(sim, foe);
        for (let k = 0; k < 3; k++) {
          if (!live(sim)) { trials.push({ seed, k, staged: 'never live' }); continue; }
          const h = sim.play.attackHoop(star), c = rimOf(h), spot = { x: c.x + h.dir * 24, y: c.y + (k - 1) * 8 };
          const holder = sim.world.athletes.find((a) => a.ball);
          if (holder !== foe) sim.play.ball.transfer(holder || null, foe, 'handoff', { force: true, anyPhase: true });
          teleport(foe, spot.x, spot.y, 0); teleport(star, spot.x + h.dir * 13, spot.y, Math.PI);
          sim.layer.dev.resetCooldowns(star);
          sim.run(0.05, null, NS);
          const r = sim.play.ball.loose(foe, { vel: { vx: 0, vy: 0, vz: 38 }, why: 'deflect' });
          leapAt = null;
          const t0 = sim.world.time;
          sim.run(2.6, null, NS);
          trials.push({ seed, k, loose: !!r?.ok, leap: leapAt != null ? r2(leapAt - t0) : null });
          sim.run(2, null, NS);
        }
        off();
        const e = errorsOf(sim); if (e.length) bad.push(`seed ${seed}: ${e[0]}`);
        sim.dispose();
      }
      const staged = trials.filter((t) => t.loose), leaps = staged.filter((t) => t.leap != null);
      if (staged.length < 6) bad.push(`only ${staged.length} trials staged`);
      if (leaps.length < Math.ceil(staged.length / 2)) bad.push(`leapt in ${leaps.length} of ${staged.length}`);
      return { ok: !bad.length, bad, leaps: leaps.length, staged: staged.length, trials };
    });
  },

  // STAGED: awakened GOLD with the ball 20 ft out and a man on him (pressed: Chain Handles is wanted). The man sags 5 ft
  // in front of him (toward the rim) -> the AI puts the stick away first (the driver's lead), starts the handles on it
  // and takes FAKE DRIVE; the man 6 ft behind him (the lane open) -> the stick toward the rim and DRIVE. The man stands
  // on a pad that keeps that picture as Gold moves, I'm Better is spent; the AI starts the handles itself. Six seeds:
  // the right branch in at least 4 of 6 per scene, never the wrong one.
  async goldBranchesStaged() {
    return withDev(async () => {
      const trials = [], bad = [];
      for (const seed of [1, 2, 3, 4, 5, 6]) {
        for (const scene of ['fake', 'drive']) {
          const sim = await playMatch('1v1', { seed, home: ['gold'], away: ['ace'] });
          const gold = sim.you, foe = sim.m.teams[1][0];
          const pad = toHuman(sim, foe);
          const starts = [];
          sim.layer.bus.on('ability:start', (e) => { if (e.who === gold) starts.push(e.ab?.id || e.id); });
          const give = () => { const ho = sim.world.athletes.find((a) => a.ball); if (ho !== gold) sim.play.ball.transfer(ho || null, gold, 'handoff', { force: true, anyPhase: true }); };
          const busy = () => sim.layer.abilities.running(gold).some((r) => !r.ab.overlap && !r.free);
          live(sim); give();
          sim.layer.dev.refill(gold, 'awaken');
          const aw = sim.layer.activate(gold, 'awaken');
          sim.until(() => sim.layer.state(gold).awaken?.active && !sim.layer.status.noControl(gold), 8);
          sim.until(() => sim.m.state === 'live' && !busy(), 10);
          give();
          const h = sim.play.attackHoop(gold), c = rimOf(h);
          teleport(gold, c.x + h.dir * 20, c.y, h.dir > 0 ? Math.PI : 0);
          teleport(foe, c.x + h.dir * (scene === 'fake' ? 15 : 26), c.y, h.dir > 0 ? 0 : Math.PI);
          // (I'm Better spent: the other way past a man on him, taken first when it is there)
          sim.layer.dev.resetCooldowns(gold); sim.layer.abilities.startCooldown(gold, 'gold.imBetter', 30);
          // the defender keeps his picture as Gold moves (a still pad was walked around by the B:Z dribble before the
          // handles started, so the lane really was open): sagging 5 ft in front, between him and the rim, or trailing
          // 6 ft behind him with the lane open
          const keep = () => {
            const L = Math.hypot(c.x - gold.pos.x, c.y - gold.pos.y) || 1, ux = (c.x - gold.pos.x) / L, uy = (c.y - gold.pos.y) / L, k = scene === 'fake' ? 5 : -6;
            pad.toward({ x: gold.pos.x + ux * k, y: gold.pos.y + uy * k }, true, 0.4);
          };
          const n0 = starts.length;
          sim.until(() => { keep(); return starts.slice(n0).some((k) => k === 'gold.drive' || k === 'gold.fakeDrive'); }, 4);
          const branch = starts.slice(n0).find((k) => k === 'gold.drive' || k === 'gold.fakeDrive') || null;
          trials.push({ seed, scene, awaken: !!aw?.ok, handles: starts.slice(n0).includes('gold.chainHandles'), branch });
          const e = errorsOf(sim); if (e.length) bad.push(`seed ${seed} ${scene}: ${e[0]}`);
          sim.dispose();
        }
      }
      const ok = (scene, want) => trials.filter((t) => t.scene === scene && t.handles && t.branch === want).length;
      const wrong = trials.filter((t) => t.branch && t.branch !== (t.scene === 'fake' ? 'gold.fakeDrive' : 'gold.drive')).length;
      const fake = ok('fake', 'gold.fakeDrive'), drive = ok('drive', 'gold.drive');
      if (fake < 4) bad.push(`FAKE DRIVE on a sagging defender in ${fake} of 6`);
      if (drive < 4) bad.push(`DRIVE on an open lane in ${drive} of 6`);
      if (wrong) bad.push(`${wrong} wrong branches`);
      return { ok: !bad.length, bad, fake, drive, trials };
    });
  },

  // STAGED: GOLD's Pressure strips the ball loose -> CATCH (its follow-up) when the ball is in range. Gold guards the
  // handler on a pad; the AI presses Pressure itself; the follow-up's want is 0.95 in range.
  async goldCatchStaged() {
    return withDev(async () => {
      const trials = [], bad = [];
      for (const seed of [1, 2, 3, 4]) {
        const sim = await playMatch('1v1', { seed, home: ['ace'], away: ['gold'] });
        const ace = sim.you, gold = sim.m.teams[1][0];
        const starts = [];
        sim.layer.bus.on('ability:start', (e) => { if (e.who === gold) starts.push(e.ab?.id || e.id); });
        toHuman(sim, ace);
        for (let k = 0; k < 3; k++) {
          if (!live(sim)) continue;
          const holder = sim.world.athletes.find((a) => a.ball);
          if (holder !== ace) sim.play.ball.transfer(holder || null, ace, 'handoff', { force: true, anyPhase: true });
          const h = sim.play.attackHoop(ace), c = rimOf(h);
          teleport(ace, c.x + h.dir * 22, c.y + (k - 1) * 6, h.dir > 0 ? Math.PI : 0);
          teleport(gold, c.x + h.dir * 19, c.y + (k - 1) * 6, h.dir > 0 ? 0 : Math.PI);
          sim.layer.dev.resetCooldowns(gold);
          const n0 = starts.length;
          sim.until(() => starts.slice(n0).includes('gold.catch'), 4);
          trials.push({ seed, k, pressure: starts.slice(n0).includes('gold.pressure'), caught: starts.slice(n0).includes('gold.catch') });
          sim.run(1.5, null, NS);
        }
        const e = errorsOf(sim); if (e.length) bad.push(`seed ${seed}: ${e[0]}`);
        sim.dispose();
      }
      const pressured = trials.filter((t) => t.pressure).length, caught = trials.filter((t) => t.caught).length;
      if (!pressured) bad.push('Pressure never pressed on a handler 3 ft away');
      if (!caught) bad.push('CATCH never followed a Pressure');
      return { ok: !bad.length, bad, pressured, caught, trials };
    });
  },

  // stolen (THIEF) and borrowed (COPYCAT) moves are decided through their origin Style's hints: every decision on a
  // move of another Style uses the hint the driver's lookup gives (the wearer's, else the origin's, else the generic),
  // most of them the origin's; THIEF pillages only moves worth at least WORTH_MIN (0.32)
  async stolenOriginHints() {
    return withDev(async () => {
      const bad = [], foreign = {}, pillages = [];
      let fromOrigin = 0, wrongSource = 0;
      for (const seed of [5, 6]) {
        const sim = await playMatch('3v3', { seed, home: ['thief', 'copycat', 'phantom'], away: ['ace', 'star', 'gold'] });
        const rf = refiller(sim, 12);
        sim.stylesAI.onDecision((p, d) => {
          const wear = sim.layer.styleOf(p)?.id, ab = getAbility(d.id), origin = ab?.style || String(d.id).split('.')[0];
          if (d.id === 'thief.pillage') { const m = /worth ([0-9.]+)/.exec(d.why || ''); pillages.push(m ? +m[1] : null); }
          if (!ab || !wear || origin === wear || !String(d.id).includes('.')) return;
          const want = hintLookup(wear, d.id, ab, origin)?.source;
          const k = `${wear}:${d.id}:${d.source}`; foreign[k] = (foreign[k] || 0) + 1;
          if (d.source !== want) wrongSource++;
          if (d.source === 'origin') fromOrigin++;
        });
        sim.run(150, rf, NS);
        const e = errorsOf(sim); if (e.length) bad.push(`seed ${seed}: ${e[0]}`);
        sim.dispose();
      }
      const worths = pillages.filter((w) => w != null), low = worths.filter((w) => w < 0.32);
      if (wrongSource) bad.push(`${wrongSource} decisions on a foreign move not from the driver's hint lookup`);
      if (fromOrigin < 3) bad.push(`only ${fromOrigin} decisions through an origin's hints`);
      if (!worths.length) bad.push('no Pillage decision said what the move was worth');
      if (low.length) bad.push(`${low.length} Pillages below the worth floor: ${low.join(', ')}`);
      return { ok: !bad.length, bad, fromOrigin, foreign, pillages: pillages.length, worthMin: worths.length ? Math.min(...worths) : null };
    });
  },

  // planning holds (100% Drive) and linked passes (Star Drive -> Star Pass / Return Pass) in AI play: each plan ends in
  // a commit or a cancel inside its 6 s timeout, the AI confirms its own plans, every link ends, the clock hold and the
  // ball reservations are bounded
  async holdsNeverStuck() {
    return withDev(async () => {
      const bad = [], runs = [];
      for (const [seed, home, away] of [[6, ['ace', 'star'], ['gold', 'thief']], [7, ['star', 'star'], ['ace', 'ace']]]) {
        const sim = await playMatch('2v2', { seed, home, away });
        const W = watchHolds(sim), rf = refiller(sim, 8);
        sim.run(120, rf, NS);
        W.off();
        runs.push({ seed, ...W.brief() });
        for (const p of holdProblems(W)) bad.push(`seed ${seed}: ${p}`);
        const e = errorsOf(sim); if (e.length) bad.push(`seed ${seed}: ${e[0]}`);
        sim.dispose();
      }
      const plans = runs.reduce((s, r) => s + r.planStarts, 0), links = runs.reduce((s, r) => s + r.linkOpens, 0), confirms = runs.reduce((s, r) => s + r.aiConfirms, 0);
      if (!plans) bad.push('no 100% Drive plan in 240 s');
      if (!links) bad.push('no Star Drive link in 240 s');
      if (plans && !confirms) bad.push('the AI never confirmed its own plan');
      return { ok: !bad.length, bad, plans, links, confirms, runs };
    });
  },

  // AI against AI on the play layer, twice from the same seed: the same decisions, the same positions, the same score
  async determinism() {
    return withDev(async () => {
      const once = async (seed) => {
        const sim = await playMatch('2v2', { seed, home: ['thief', 'gold'], away: ['ace', 'star'] });
        const rf = refiller(sim, 10);
        let h = 0, f = 0;
        sim.run(60, () => {
          rf();
          if (++f % 30) return;
          const s = sim.world.athletes.map((a) => `${a.pos.x.toFixed(3)},${a.pos.y.toFixed(3)},${a.ball ? 1 : 0}`).join(';');
          h = hash32(s, h);
        }, NS);
        const dec = sim.stylesAI.decisions.map((d) => `${d.t}:${d.who}:${d.slot}:${d.id}:${d.score}`).join('|');
        const out = { h: hash32(dec, h), decisions: sim.stylesAI.decisions.length, score: [...sim.m.score], errors: errorsOf(sim) };
        sim.dispose();
        return out;
      };
      const a = await once(8), b = await once(8), c = await once(9);
      const bad = [];
      if (a.h !== b.h || a.score.join() !== b.score.join()) bad.push(`two runs differ: ${a.h} ${b.h} ${a.score} ${b.score}`);
      if (a.decisions < 5) bad.push(`only ${a.decisions} decisions`);
      if (a.h === c.h) bad.push('another seed gave the same hash');
      if (a.errors.length) bad.push(a.errors[0]);
      return { ok: !bad.length, bad, hash: a.h, decisions: a.decisions, score: a.score, otherSeed: c.h };
    });
  },

  // a human takes the seat in the middle of an ability, then hands it back: 100% Drive planning, Chain Handles, the
  // Star Drive link (its passer and its receiver) and Total Theft. Nothing is left: no plan, link, reservation, held
  // clock or steer; the AI presses nothing for him while he is human; no errors; the AI plays on afterwards.
  async takeoverMidAbility() {
    return withDev(async () => {
      const cases = [
        { name: '100% Drive (planning)', mode: '3v3', home: ['ace', 'ace', 'ace'], away: ['gold', 'star', 'thief'], on: 'plan:start', who: (e) => e.who },
        { name: 'Chain Handles', mode: '1v1', home: ['gold'], away: ['ace'], on: 'ability:start', id: 'gold.chainHandles', who: (e) => e.who },
        { name: 'Star Drive link (passer)', mode: '2v2', home: ['star', 'star'], away: ['ace', 'gold'], on: 'link:open', who: (e) => e.who },
        { name: 'Star Drive link (receiver)', mode: '2v2', home: ['star', 'star'], away: ['ace', 'gold'], on: 'link:open', who: (e) => e.partner || null },
        { name: 'Total Theft', mode: '1v1', home: ['thief'], away: ['star'], on: 'ability:start', id: 'thief.totalTheft', who: (e) => e.who },
      ];
      const out = [], bad = [];
      for (const C of cases) {
        const sim = await playMatch(C.mode, { seed: 4, home: C.home, away: C.away });
        const W = watchHolds(sim), rf = refiller(sim, 4);
        let target = null, pressedWhileHuman = 0, humanNow = null;
        const offs = [
          sim.layer.bus.on(C.on, (e) => { if (target || (C.id && (e.ab?.id || e.id) !== C.id)) return; const p = C.who(e); if (p && sim.world.athletes.includes(p)) target = p; }),
          sim.layer.bus.on('ability:start', (e) => { if (humanNow && e.who === humanNow && e.source !== 'input' && sim.stylesAI.decisions.at(-1)?.who === e.who.name && sim.stylesAI.decisions.at(-1)?.t >= sim.world.time - 1e-6) pressedWhileHuman++; }),
        ];
        sim.run(150, () => { if (target) return false; rf(); return true; }, NS);
        if (!target) { out.push({ name: C.name, reached: false }); bad.push(`${C.name}: never reached in 150 s`); W.off(); offs.forEach((o) => o()); sim.dispose(); continue; }
        const nDec = sim.stylesAI.decisions.length;
        toHuman(sim, target); humanNow = target;
        sim.run(0.05, null, NS);
        const midHuman = { brain: !!sim.stylesAI.brainOf?.(target), plan: !!sim.play.plan.active() };
        const decWhile0 = sim.stylesAI.decisions.length;
        sim.run(2.5, null, NS);
        const decWhile = sim.stylesAI.decisions.slice(decWhile0).filter((d) => d.who === target.name).length;
        humanNow = null;
        const B = toAI(sim, target);
        sim.run(10, null, NS);
        const after = {
          plan: sim.play.plan.active() ? sim.play.plan.active().who?.name : null,
          links: (sim.play.link.list?.() || []).filter((L) => L.state === 'open').length,
          reserved: sim.world.athletes.filter((a) => sim.play.reserve.of(a)).map((a) => a.name),
          clockHeld: !!sim.play.match.clockHeld?.(),
          brainSteer: !!(target.ctrl?.steer && target.ctrl.steer.until > sim.world.time + 0.5),
          attached: target.ctrl === B && sim.ai.isAI(target),
        };
        sim.run(20, rf, NS);
        const decAfter = sim.stylesAI.decisions.slice(nDec).filter((d) => d.who === target.name).length;
        W.off(); offs.forEach((o) => o());
        const r = { name: C.name, reached: true, target: target.name, midHuman, decWhile, pressedWhileHuman, after, decAfter, holds: W.brief(), errors: errorsOf(sim) };
        out.push(r);
        const pre = `${C.name}:`;
        if (midHuman.brain) bad.push(`${pre} the Styles AI kept a brain on the human seat`);
        if (decWhile || pressedWhileHuman) bad.push(`${pre} the AI decided for the human seat (${decWhile}, ${pressedWhileHuman})`);
        if (after.plan || after.links || after.reserved.length || after.clockHeld || after.brainSteer) bad.push(`${pre} left after hand-back ${JSON.stringify(after)}`);
        if (!after.attached) bad.push(`${pre} the AI did not take the seat back`);
        if (!decAfter) bad.push(`${pre} the AI made no decision for him in the 30 s after hand-back`);
        for (const p of holdProblems(W)) bad.push(`${pre} ${p}`);
        if (r.errors.length) bad.push(`${pre} ${r.errors[0]}`);
        sim.dispose();
      }
      log({ takeover: out });
      return { ok: !bad.length, bad, cases: out.map((r) => ({ name: r.name, reached: r.reached, target: r.target, midHuman: r.midHuman, after: r.after, decAfter: r.decAfter, planWhy: r.holds?.planWhy, linkWhy: r.holds?.linkWhy })) };
    });
  },
};
