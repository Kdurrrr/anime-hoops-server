// The Styles AI (Agent 10; docs/anime/ai.md): AI athletes - the 1v1 rival, AI teammates and opponents in 2v2 / 3v3 -
// use the four Styles' abilities through EXACTLY the human's API (layer.check, then layer.activate(p, slot, intent)),
// and play against the opponents' Styles by nudging their own frame inputs. No hidden immunity, no possession
// privilege, no reaction to anything it hasn't seen.
//
//   const ai = createStylesAI({ layer, world, getMatch, isHuman, seed, difficulty, hooks? })
//   hooks.inputs.push(ai.inputs)          (or pass `hooks`: it pushes itself) - AFTER the layer's own inputs hook
//   ai.debug(p)                            the last decision, its why, the want scores, the reaction timer
//   ai.setDifficulty('easy'|'normal'|'hard'|0..1), ai.load(ids?) (await the Styles' ai.js), ai.reset(), ai.dispose()
//
// Once a frame (hooks.inputs, after the controllers and the layer's gate ran; nothing while the sim is frozen):
//   1. perception: physical samples, and the events seen so far (perceive.js)
//   2. for every Style-equipped athlete that isn't human: on its seeded cadence, and never inside the reaction window
//      an opponent's visible play opened, build the view (view.js), score each ready slot with the Style's hint
//      (styles/<id>/ai.js AI[abilityId|'awaken'|'zone']) or the fallback (generic.js), weigh by personality,
//      difficulty and recent failures (personality.js), add seeded noise, and maybe press the best one: intent,
//      layer.check, layer.activate. A refusal backs that slot off (no spamming)
//   3. team modes: passes for abilities through the game's pass path (pass.js)
//   4. defence against the opponents' Styles: input nudges only (defend.js)
// Randomness: one stream per AI athlete (core/rng.js stream, keyed by the game seed and the athlete), never
// Math.random, p.rng() or a brain's rng.
// Authority (directive 09 §9.4; ai/play/authority.js, docs/anime/ai-control.md): an athlete with a human input source
// (play.input.setHuman), a detached play brain or one the play AI released is never driven here, whatever isHuman says;
// a play brain in 'recovery' (a dropped human's seat) presses no ability, Zone or Awakening at all.
import { getStyle, listStyles, getZone } from '../core/style.js';
import { getAbility, checkRequires } from '../core/ability.js';
import { stream, hash32 } from '../core/rng.js';
import { buildView, ownSphere } from './view.js';
import { createPerception } from './perceive.js';
import { genericHint, categorize, GENERIC_AWAKEN, GENERIC_ZONE, genericWantsBall, bestReceiver } from './generic.js';
import { personalityFor, difficultyOf, CAT_RISK, REACT_MIN, REACT_MAX, REACT_BASE_BODY } from './personality.js';
import { createDefense } from './defend.js';
import { createPasser, PASS_GAP } from './pass.js';
import { aiBarred, recoveryOf, settling } from './play/authority.js';

export { PERSONALITY, DIFFICULTY } from './personality.js';
export { genericHint, categorize } from './generic.js';
export { buildView } from './view.js';
// (tests, the QA agent) the hint the driver would use for an ability: wearer's Style, then the origin's, then generic.
// key 'zone' with a Zone id as `ab` (or { zone }) looks the Zone's own hint up first (zoneHint below)
export function hintLookup(styleId, key, ab = null, origin = null) {
  if (key === 'zone') {
    const zid = typeof ab === 'string' ? ab : ab?.zone || null;
    const z = zid ? zoneHint(zid) : null;
    if (z) return { ...z.hint, source: z.style === styleId ? 'hint' : 'zone', zone: zid, zoneStyle: z.style };
  }
  const h = hintsFor(styleId)?.AI?.[key];
  if (h && typeof h.want === 'function') return { ...h, source: 'hint' };
  const o = origin || ab?.style || null;
  if (o && o !== styleId) { const h2 = hintsFor(o)?.AI?.[key]; if (h2 && typeof h2.want === 'function') return { ...h2, source: 'origin', origin: o }; }
  return ab ? { ...genericHint(ab), source: 'fallback' } : null;
}

const SLOT_KEYS = ['a1', 'a2', 'a3', 'zone', 'awaken'];
const ZONE_IDLE = { from: 3, ramp: 6 };   // (s) a ready Zone's want floor: 0 until `from`, 1 at from + ramp
const AGGRESSIVE = new Set(['steal', 'stun', 'shot', 'move']);
const clamp01 = (v) => Math.max(0, Math.min(1, v));
const IGNORE_FAIL = new Set(['interrupted', 'dead ball', 'reset', 'unequip']);
const LENT_HURRY = 5;         // (s, adaptation) a stolen / borrowed move with less than this left: used if it is wanted at all
const PILLAGE_SHY = 0.85;     // (adaptation) a long, non-urgent move's want with a ready THIEF in Pillage range
const MANAGE_GAP = 0.35;      // (s, adaptation) between two re-presses or play presses a running move's hint asks for
const STEER_HOLD = 0.45;      // (s) how long a run's stick (during -> { steer }) is held after the hint last gave it
const LEAD_GAP = 2.5 / 60;    // (s) from a lead stick to its press: two frames (the brain's read, then the gate's raw stick)
const LEAD_MAX = 0.8;         // (s, adaptation) a lead stick (hint.lead) set for a move stays good for its press this long

// ---------------------------------------------------------------- the Styles' hints
// styleId -> { AI, COUNTER, PERSONALITY, src }. A Style's ai.js is found three ways: registerHints(id, mod) (tests,
// or a Style that registers its own), the style def's `ai` field (registerStyle({ ai: AI })), or loadHints() which
// imports src/anime/styles/<id>/ai.js.
const HINTS = new Map();
const tried = new Map();
// (directive 11) Zones are worn by any Style: a Zone's press timing belongs to the ZONE. A Style's ai.js exports
// ZONES = { '<zone id>': { want, intent, why, cat?, risk? } } for the Zones it owns; zoneHint(zoneId) finds it through the
// Zone's owner Style (core/style.js getZone(id).style). An ai.js without ZONES: its AI.zone is the hint for its own Zones
// (it was written for them). The wearer's Style's AI.zone is only the fallback, then the generic one.
export function zoneHint(zoneId) {
  const Z = zoneId ? getZone(zoneId) : null, owner = Z?.style || null;
  if (!owner) return null;
  const H = hintsFor(owner);
  const h = H?.ZONES?.[zoneId] || H?.AI?.zone || null;
  return h && typeof h.want === 'function' ? { hint: h, style: owner } : null;
}
// mod: a module's shape { AI, COUNTER?, PERSONALITY?, src? } or a bare AI table { '<ability id>': { want, intent, why } }
export function registerHints(styleId, mod) {
  if (!styleId || !mod) return null;
  const isModule = 'AI' in mod || 'COUNTER' in mod || 'PERSONALITY' in mod;
  const H = isModule ? { AI: mod.AI || {}, COUNTER: mod.COUNTER || null, PERSONALITY: mod.PERSONALITY || null, ZONES: mod.ZONES || null, src: mod.src || 'registered' } : { AI: mod, COUNTER: null, PERSONALITY: null, ZONES: null, src: 'registered' };
  HINTS.set(styleId, H);
  return H;
}
export const unregisterHints = (styleId) => HINTS.delete(styleId);
export function hintsFor(styleId) {
  if (!styleId) return null;
  const H = HINTS.get(styleId);
  if (H) return H;
  const S = getStyle(styleId);
  if (S?.ai && typeof S.ai === 'object') return registerHints(styleId, { AI: S.ai.AI || S.ai, COUNTER: S.ai.COUNTER || null, PERSONALITY: S.ai.PERSONALITY || null, ZONES: S.ai.ZONES || null, src: 'style def' });
  return null;
}
// import styles/<id>/ai.js for these Styles (default: every registered one, hidden ones excepted); a missing file is
// fine (the fallback plays it). Resolves to { id: 'loaded' | 'missing' | 'error: ...' }.
export async function loadHints(ids = null) {
  const list = ids || listStyles().map((s) => s.id);
  const out = {};
  await Promise.all(list.map(async (id) => {
    if (HINTS.has(id) && HINTS.get(id).src !== 'style def') { out[id] = 'loaded'; return; }
    if (!tried.has(id)) {
      tried.set(id, import(`../styles/${id}/ai.js`).then((m) => { registerHints(id, { AI: m.AI || {}, COUNTER: m.COUNTER || null, PERSONALITY: m.PERSONALITY || null, ZONES: m.ZONES || null, src: `styles/${id}/ai.js` }); return 'loaded'; })
        .catch((e) => (/Cannot find module|ERR_MODULE_NOT_FOUND|Failed to fetch|404|error loading dynamically|Importing a module script failed|not found in bundle/i.test(String(e?.message || e)) ? 'missing' : `error: ${e?.message || e}`)));
    }
    out[id] = await tried.get(id);
  }));
  return out;
}

// ---------------------------------------------------------------- an ability on demand (A9's Basketball: Zero brain)
// The play brain (ai/play/brain.js) asks for an ability of some categories NOW (directive 07 §27 situation 8: no
// dribbles left, a steal coming -> an evasive Style move). Same human API: layer.check, then layer.activate; the first
// ready slot (a1 a2 a3) whose ability is in `cats` (categorize(), or its ai.cat) and that the layer accepts.
// src: a Styles AI (createStylesAI: its urge() records the decision and applies its aim error) or a bare layer.
export function urgeAbility(src, p, { cats = [], intent = {}, why = '' } = {}) {
  if (src && typeof src.urge === 'function' && src.layer) return src.urge(p, { cats, intent, why });
  return urgeWith(src, p, cats, intent);
}
function urgeWith(layer, p, cats, intent) {
  const st = layer?.state?.(p);
  if (!st) return { ok: false, reason: 'no style' };
  for (const slot of ['a1', 'a2', 'a3']) {
    const S = st.slots?.[slot];
    if (!S || !S.available || !S.ready || S.active) continue;
    const id = S.followup?.id || S.id, ab = getAbility(id);
    if (!ab || !cats.includes(ab.ai?.cat || categorize(ab))) continue;
    if (checkRequires(ab.requires, p, layer)) continue;
    const chk = layer.check(p, slot, intent);
    if (!chk.ok) continue;
    const r = layer.activate(p, slot, intent);
    if (r.ok) return { ok: true, slot, id };
  }
  return { ok: false, reason: 'nothing ready' };
}

// ---------------------------------------------------------------- the driver
export function createStylesAI({ layer, world = layer?.world, getMatch = null, isHuman = null, seed = 1, difficulty = 'normal', hooks = null, autoLoad = true, learn = true } = {}) {
  if (!layer) throw new Error('createStylesAI: a Styles layer is required');
  const E = layer.engine;
  const human = isHuman || ((p) => !!p?.ctrl && /Human/.test(p.ctrl.constructor?.name || ''));
  const brains = new Map();
  const ai = { layer, world, errors: [], disposed: false, decisions: [], stats: { decisions: 0, activations: 0, refused: 0, checks: 0, passes: 0, adjusts: 0 } };
  const ctx = { layer, world, ai, diff: difficultyOf(difficulty), diffName: typeof difficulty === 'string' ? difficulty : 'custom', hintsFor, getMatch: () => (getMatch ? getMatch() : null) ?? E.match };
  const reported = new Set();
  ctx.report = ai.report = (e, where) => {
    ai.errors.push({ where, error: String(e?.stack || e), t: layer.now() });
    if (!reported.has(where)) { reported.add(where); (globalThis.console || {}).error?.(`[anime ai] ${where}`, e); }
  };
  const now = () => layer.now();
  let gameKey = hash32('styles-ai', seed);

  // ------------------------------------------------------------ brains (one per AI athlete in play)
  function brainOf(p) {
    let B = brains.get(p);
    if (B) return B;
    const key = p.anime?.key ?? p.name ?? 'p';
    const rng = stream(`ai|${key}`, (gameKey ^ hash32(String(layer.rng.seed))) >>> 0);
    const styleId = layer.styleOf(p)?.id || null;
    const bodyK = Math.max(0.8, Math.min(1.25, (p.d?.reactionTime ?? REACT_BASE_BODY) / REACT_BASE_BODY));
    B = {
      p, rng, styleId, persona: personalityFor(p, styleId, hintsFor(styleId)?.PERSONALITY),
      react0: Math.max(REACT_MIN, Math.min(REACT_MAX, ctx.diff.react * bodyK)),
      cdK: 0.9 + rng.next() * 0.22,                        // how this athlete misjudges others' cooldowns
      nextT: now() + rng.range(0, ctx.diff.cadence[1]),    // (staggered: not every AI on the same frame)
      blindUntil: -Infinity, lastReact: null, readySince: {}, readyFor: {}, backoff: {}, refusals: {}, conf: {},
      wants: {}, last: null, misread: new Map(), managed: {}, steer: null, lead: null, defend: null, passReq: null, passes: [], lastPassT: -Infinity, lastT: now(),
      stats: { decisions: 0, activations: 0, refused: 0, hesitated: 0 },
    };
    brains.set(p, B);
    return B;
  }
  const isAI = (p) => !!p && !human(p) && E.inPlay(p) && !aiBarred(p, layer);
  function syncBrains() {
    for (const p of world.athletes) if (isAI(p)) {
      const B = brainOf(p), sid = layer.styleOf(p)?.id || null;
      if (B.styleId !== sid) { B.styleId = sid; B.persona = personalityFor(p, sid, hintsFor(sid)?.PERSONALITY); B.conf = {}; B.backoff = {}; }
    }
    for (const p of [...brains.keys()]) if (!world.athletes.includes(p) || !isAI(p)) brains.delete(p);
    if (layer.visibility) for (const p of brains.keys()) veilLegacy(p);
  }
  // (directive 08 §8.3) the engine's own controllers (ai/brain.js AIBrain, team/brain.js TeamBrain) see the others only
  // through their ai/perception.js Perception. Its observe() is veiled once per instance: a frame where an opponent is
  // hidden from this athlete's team records the LAST VISIBLE snapshot again (his last known spot, the velocity he had
  // then), not where he is - so the late, noisy picture those brains read never shows a hidden Phantom. Nothing is
  // changed while nobody is hidden (the street game has no visibility at all), and no RNG draw moves.
  function veilLegacy(p) {
    const V = layer.visibility;
    for (const per of [p.ctrl?.per, p.ctrl?.sub?.per]) {
      if (!per || typeof per.observe !== 'function' || per.__veiled || !(per.hist instanceof Map)) continue;
      const observe = per.observe.bind(per), lastSeen = new Map();
      per.__veiled = true;
      per.observe = (w) => {
        observe(w);
        const any = V.any();
        for (const [q, h] of per.hist) {
          const s = h[h.length - 1];
          if (!s) continue;
          if (!any || V.canSee(p, q)) { lastSeen.set(q, s); continue; }
          const k = lastSeen.get(q);
          if (k) h[h.length - 1] = { ...k, t: s.t, hidden: true };
        }
      };
    }
  }

  // the delay before B sees an event (s): its base, a seeded spread, faster for a teammate's call
  function delayFor(B, ev) {
    const d = B.react0 + (B.rng.next() * 2 - 1) * ctx.diff.reactSpread;
    if (ev.who && E.sameTeam(ev.who, B.p)) return Math.max(0.08, d * 0.6);
    return Math.max(REACT_MIN, Math.min(REACT_MAX, d));
  }
  const per = createPerception({ layer, world, brainsOf: () => brains.values(), delayFor, now });
  ctx.per = per;
  const defense = createDefense(ctx);
  ctx.threatsOf = defense.threatsOf;
  const passer = createPasser(ctx);
  ctx.onPass = () => { ai.stats.passes++; };

  // ------------------------------------------------------------ outcomes teach (a little): failures lower the want
  const offs = [];
  offs.push(layer.bus.on('ability:resolve', (e) => {
    const B = brains.get(e.who); if (!B || !e.ab || !learn) return;
    const c = B.conf[e.ab.id] ?? 1;
    if (e.ok) B.conf[e.ab.id] = Math.min(1, c + 0.15);
    else if (!IGNORE_FAIL.has(e.run?.result?.reason)) B.conf[e.ab.id] = Math.max(0.35, c * 0.7);
  }));
  offs.push(layer.bus.on('ability:cancel', (e) => { const B = brains.get(e.who); if (B && e.ab && learn) B.conf[e.ab.id] = Math.max(0.35, (B.conf[e.ab.id] ?? 1) * 0.85); }));
  offs.push(layer.bus.on('layer:reset', () => { brains.clear(); }));

  // ------------------------------------------------------------ hints
  // (directive 08) keyed by the wearer's Style first, then by the ability's ORIGIN Style: a borrowed move (COPYCAT's
  // copy of a JACKPOT ability) is played with JACKPOT's hint for it, not the generic fallback
  // (directive 11) the Zone slot: the worn Zone's own hint (zoneHint), whoever wears it; source 'hint' when it is the
  // wearer's own Style's Zone (as before), 'zone' when borrowed. Then the wearer's AI.zone, then the generic one
  function hintFor(styleId, key, ab, origin = null, zoneId = null) {
    if (key === 'zone' && zoneId) {
      const z = zoneHint(zoneId);
      if (z) return { ...z.hint, source: z.style === styleId ? 'hint' : 'zone', zone: zoneId };
    }
    const H = hintsFor(styleId), h = H?.AI?.[key];
    if (h && typeof h.want === 'function') return { ...h, source: 'hint' };
    const o = origin || ab?.style || null;
    if (o && o !== styleId && key !== 'awaken' && key !== 'zone') {
      const h2 = hintsFor(o)?.AI?.[key];
      if (h2 && typeof h2.want === 'function') return { ...h2, source: 'origin', origin: o };
    }
    if (key === 'awaken') return { ...GENERIC_AWAKEN, source: 'fallback' };
    if (key === 'zone') return { ...GENERIC_ZONE, source: 'fallback' };
    return ab ? { ...genericHint(ab), source: 'fallback' } : null;
  }
  const call = (fn, view, where, dflt) => { try { return fn(view); } catch (e) { ctx.report(e, where); return dflt; } };

  // what each slot holds now and whether it can be pressed
  // (directive 10) a slot is only held by a run there that holds the athlete: a free tail (STAR's Star Drive link: its
  // off-ball side Star Pass is pressed in the same slot) or an overlap run (GOLD's Chain Handles: its branches are its
  // follow-ups in the same slot) leaves the slot to be pressed again - the layer's own busy rule
  function slotHeld(p, slot) { return layer.abilities.running(p).some((r) => r.slot === slot && !r.ab.overlap && !r.free); }
  function slotInfo(st, slot, p = null) {
    if (slot === 'zone') return st.zone ? { key: 'zone', id: st.zone.id, ab: null, ready: !!st.zone.ready } : null;
    if (slot === 'awaken') return st.awaken ? { key: 'awaken', id: 'awaken', ab: null, ready: !!st.awaken.ready } : null;
    const S = st.slots?.[slot];
    if (!S || !S.available) return null;
    const id = S.followup?.id || S.id, ab = getAbility(id);
    // (a stolen / borrowed instance: its origin plays it - S.stolen / S.borrowed - and its window left, s)
    const lend = S.stolen || S.borrowed || null;
    const lent = lend ? { left: S.timers?.override ?? null, acquiredBy: S.borrowed?.acquiredBy || (S.stolen ? 'steal' : 'copy') } : null;
    return { key: id, id, ab, ready: !!S.ready && !(S.active && (!p || slotHeld(p, slot))), origin: S.stolen?.origin || S.borrowed?.origin || ab?.style || null, lent };
  }

  // ------------------------------------------------------------ one decision
  function decide(B) {
    const p = B.p, t = now(), st = layer.state(p);
    if (!st) return;
    // (the recovery controller holds a dropped human's seat: his cooldowns, Zone and Awakening wait for him)
    if (recoveryOf(p)) { B.wants = {}; B.last = { t, result: 'withheld: recovery' }; return; }
    if (settling(p, t)) { B.last = { t, result: 'settling: just taken over' }; return; }
    B.stats.decisions++; ai.stats.decisions++;
    // (while one of its abilities holds him it is busy: nothing new, except a pass for a teammate. The layer's own rule:
    // a run in its free tail (def.freeFrom: STAR's Star Drive link) or one that lets others start (def.overlap: GOLD's
    // Chain Handles, whose branches are its follow-ups) does not hold him - their follow-ups are decided here)
    const runs = layer.abilities.running(p);
    const busy = runs.some((r) => !r.ab.overlap && !r.free);
    const view = buildView(ctx, B);
    // (directive 10) a running move a hint manages: AI[id].during(view, run) -> { press } re-presses its slot (ACE's
    // 100% Drive: a C re-press confirms the planned route), { steer } holds a stick for the run (GOLD's Chain Handles
    // branch), { act } a play press (ACE's jump mid Instinct Dash). The human's API only: layer.activate, play.input
    for (const r of runs) manage(B, view, r, t);
    const P = B.persona, D = ctx.diff, wants = {};
    // behind (and late): a gambler's appetite for a risky play grows (tilt); a buff or a penalty on me (mood) moves
    // the aggressive plays up or down
    const sc = view.score, behindK = sc && sc.behind ? clamp01(-sc.diff / 4) * (0.5 + 0.5 * sc.late) : 0;
    const thr = 0.4 + 0.25 * P.patience + D.thr;
    const cands = [];
    if (!busy) for (const slot of SLOT_KEYS) {
      const I = slotInfo(st, slot, B.p);
      if (!I || !I.ready) continue;
      if ((B.backoff[slot] ?? -1) > t) { wants[slot] = { id: I.id, backoff: +(B.backoff[slot] - t).toFixed(2) }; continue; }
      // (what the layer would refuse anyway - the ball, the half, a shot under way, a dead ball - isn't even weighed)
      const req = I.ab ? checkRequires(I.ab.requires, p, layer) : layer.check(p, slot).reason || null;
      if (req) { wants[slot] = { id: I.id, blocked: req }; continue; }
      const h = hintFor(B.styleId, I.key, I.ab, I.origin, slot === 'zone' ? I.id : null);
      if (!h) continue;
      let raw = clamp01(+call(h.want, view, `${B.styleId}.${I.key}.want`, 0) || 0);
      // a stolen / borrowed move about to run out: use it while it is worth something, or lose it (directive 10 THIEF)
      if (raw > 0 && I.lent && I.lent.left > 0 && I.lent.left < LENT_HURRY) raw = Math.max(raw, 0.62);
      // (directive 10 §9 "THIEF should feel predatory") a seen THIEF who looks ready to Pillage, in range: a long move
      // that isn't needed right now is kept from his Move Viewer a little longer
      if (raw > 0 && raw < 0.8 && I.ab && (I.ab.kind === 'base' || !I.ab.kind) && (typeof I.ab.cooldown === 'number' ? I.ab.cooldown : 0) >= 40
          && view.threats.some((x) => x.kind === 'pillage' && x.ready !== false && x.who && view.d(p, x.who) <= (x.r ?? 40))) raw *= PILLAGE_SHY;
      // a Zone left sitting ready is wasted fill: after ZONE_IDLE.from s the want floor climbs to 1 over ZONE_IDLE.ramp s,
      // whatever the hint waits for (QA F9: B:Z players zone in about as soon as the meter is full). Play layer
      // athletes only (a B:Z brain): the street Styles game keeps its own timing. Only while the worn Zone's hint wants
      // it at all (raw > 0): a hint that says 0 - the Zone does nothing in this spot, e.g. a ball-handler's Zone on
      // defence, a Style-specific Zone on another Style - is not overridden (zones.md §5, directive 11)
      if (slot === 'zone' && p.ctrl?.playBrain && raw > 0) raw = Math.max(raw, clamp01(((B.readyFor.zone ?? 0) - ZONE_IDLE.from) / ZONE_IDLE.ramp));
      if (raw <= 0) { wants[slot] = { id: I.id, want: 0, source: h.source }; continue; }
      const cat = h.cat || (I.ab ? categorize(I.ab) : slot);
      // a B:Z brain's athlete: a steal ability follows the same team discipline as its steal key (QA F4: no second
      // lunge on a teammate's heels, settle after losing the ball, respect a dribble window it has seen)
      const pb = p.ctrl?.playBrain ? p.ctrl : null;
      if (pb && cat === 'steal' && pb.allowStealAbility && !pb.allowStealAbility()) { wants[slot] = { id: I.id, want: +raw.toFixed(3), held: 'play brain' }; continue; }
      const risk = h.risk ?? I.ab?.ai?.risk ?? CAT_RISK[cat] ?? 0.3;
      let w = raw * (1 + (P.risk - 0.5) * risk * 0.8) * (1 + P.tilt * behindK * risk * 0.8);
      if (AGGRESSIVE.has(cat)) w *= 1 + (P.aggression - 0.5) * 0.3 + view.mood * 0.15;
      w *= B.conf[I.id] ?? 1;
      const n = (B.rng.next() + B.rng.next() - 1) * D.noise * 1.5;        // triangular, ~sigma D.noise
      w = clamp01(w * (1 + n));
      // (a hint may say why THIS time: reason(view) -> string; else its standing why)
      const why = (typeof h.reason === 'function' && call(h.reason, view, `${B.styleId}.${I.key}.reason`, null)) || h.why || '';
      wants[slot] = { id: I.id, want: +raw.toFixed(3), score: +w.toFixed(3), source: h.source, why };
      cands.push({ slot, I, h, w, raw, cat, why });
    }
    cands.sort((a, b) => b.w - a.w);
    B.wants = wants; B.thr = thr;
    let acted = null;
    for (const c of cands) {
      if (c.w < thr) break;
      const pGo = clamp01(0.35 + ((c.w - thr) / Math.max(0.05, 1 - thr)) * 1.3);
      // (a move whose stick already went first - hint.lead - was decided then: no second hesitation)
      const leading = B.lead && B.lead.id === c.I.id && t <= B.lead.until;
      if (!leading && B.rng.next() > pGo) { B.stats.hesitated++; B.last = { t, slot: c.slot, id: c.I.id, want: c.raw, score: c.w, why: c.why, result: 'hesitated', source: c.h.source }; break; }
      let intent = c.h.intent ? call(c.h.intent, view, `${B.styleId}.${c.I.key}.intent`, null) : {};
      if (intent == null) { wants[c.slot].wait = true; continue; }
      intent = jitter(B, intent);
      // (directive 10, A10) a move that reads the stick as it starts (GOLD's Chain Handles takes its branch from it):
      // the hint's lead(view) -> dir goes on the B:Z brain's stick first, and the move is pressed at the next decision,
      // with that stick already the controller's input (two frames later: LEAD_GAP). The human's way: stick, then C
      if (typeof c.h.lead === 'function' && p.ctrl?.playBrain) {
        const d = call(c.h.lead, view, `${B.styleId}.${c.I.key}.lead`, null);
        if (d && (d.x || d.y)) {
          B.steer = { dir: d, until: t + STEER_HOLD, id: c.I.id };
          p.ctrl.stylesSteer?.(d, t + STEER_HOLD);
          const L = B.lead;
          if (!(L && L.id === c.I.id && L.t < t - 1e-6 && t <= L.until)) {
            B.lead = { id: c.I.id, t, until: t + LEAD_MAX };
            wants[c.slot].lead = true;
            B.last = { t, slot: c.slot, id: c.I.id, want: c.raw, score: c.w, why: c.why, result: 'lead: stick first', source: c.h.source };
            break;
          }
        }
      }
      ai.stats.checks++;
      const chk = layer.check(p, c.slot, intent);
      if (!chk.ok) { refuse(B, c.slot, chk.reason, t); wants[c.slot].refused = chk.reason; continue; }
      const r = layer.activate(p, c.slot, intent);
      if (!r.ok) { refuse(B, c.slot, r.reason, t, 2); wants[c.slot].refused = r.reason; continue; }
      B.refusals[c.slot] = 0;
      B.lead = null;
      if (c.cat === 'steal') p.ctrl?.noteReach?.();
      B.stats.activations++; ai.stats.activations++;
      acted = B.last = { t, slot: c.slot, id: c.I.id, want: c.raw, score: c.w, why: c.why, intent: brief(intent), result: 'activated', source: c.h.source, react: B.lastReact };
      ai.decisions.push({ t: +t.toFixed(4), who: p.name, slot: c.slot, id: c.I.id, score: +c.w.toFixed(4) });
      if (ai.decisions.length > 4000) ai.decisions.shift();
      for (const f of decisionListeners) { try { f(p, acted); } catch (e) { ctx.report(e, 'onDecision'); } }
      break;
    }
    // team modes: give the ball to a teammate who wants it (a decision too: seeded, by teamwork)
    if (!acted && p.ball && !p.ctrl?.playBrain && view.us.length && !B.passReq && t - B.lastPassT > PASS_GAP && view.live && !p.move?.shot) considerPass(B, view);
  }
  // a running move's hint: during(view, run) -> null | { press: true, intent? } | { steer: {x,y} } | { act, args? }
  function manage(B, view, r, t) {
    const p = B.p, h = hintFor(B.styleId, r.ab.id, r.ab, r.borrowed?.origin || null);
    if (!h || typeof h.during !== 'function') return;
    const run = { id: r.ab.id, ab: r.ab, slot: r.slot, phase: r.ab.phases?.[r.phaseIdx]?.[0] ?? null, t: r.t, committed: !!r.committed };
    const o = call((v) => h.during(v, run), view, `${B.styleId}.${r.ab.id}.during`, null);
    if (!o) return;
    if (o.steer && (o.steer.x || o.steer.y)) B.steer = { dir: o.steer, until: t + STEER_HOLD, id: r.ab.id };
    const key = `${r.ab.id}#${r.slot}`;
    if ((B.managed[key] ?? -Infinity) > t - MANAGE_GAP) return;
    if (o.press && r.slot) {
      B.managed[key] = t;
      const res = layer.activate(p, r.slot, { ...(o.intent || {}), buffer: false });
      B.last = { t, slot: r.slot, id: r.ab.id, why: o.why || 'manage the running move', result: `re-press (${res.ok ? 'ok' : res.reason})`, source: h.source };
    } else if (o.act && layer.play?.input?.press) {
      B.managed[key] = t;
      const res = layer.play.input.press(p, o.act, o.args || {});
      B.last = { t, id: r.ab.id, why: o.why || 'manage the running move', result: `${o.act} (${res?.ok || res?.buffered ? 'ok' : res?.reason})`, source: h.source };
    }
  }
  function refuse(B, slot, reason, t, k = 1) {
    const n = (B.refusals[slot] = (B.refusals[slot] || 0) + 1);
    B.backoff[slot] = t + B.rng.range(0.5, 1.0) * Math.min(4, n) * k;
    B.stats.refused++; ai.stats.refused++;
    B.last = { t, slot, result: `refused: ${reason}` };
  }
  // a little aim error on a direction or a point (difficulty)
  function jitter(B, intent) {
    if (!intent || typeof intent !== 'object') return {};
    const a = (B.rng.next() * 2 - 1) * ctx.diff.aim, out = { ...intent };
    if (intent.dir && (intent.dir.x || intent.dir.y)) { const c = Math.cos(a), s = Math.sin(a); out.dir = { x: intent.dir.x * c - intent.dir.y * s, y: intent.dir.x * s + intent.dir.y * c }; }
    if (intent.point) { const e = ctx.diff.aim * 6; out.point = { x: intent.point.x + (B.rng.next() * 2 - 1) * e, y: intent.point.y + (B.rng.next() * 2 - 1) * e }; }
    return out;
  }
  const brief = (i) => { const o = {}; if (i.dir) o.dir = { x: +i.dir.x.toFixed(2), y: +i.dir.y.toFixed(2) }; if (i.point) o.point = { x: +i.point.x.toFixed(1), y: +i.point.y.toFixed(1) }; if (i.who) o.who = i.who.name; return o; };

  function wantsBall(q) {
    const Bq = brains.get(q);
    if (!Bq) return 0;                                                     // (a human teammate asks with his own keys)
    const v = buildView(ctx, Bq), H = hintsFor(Bq.styleId);
    const f = H?.AI?.$wantsBall;
    // (a bare function, or a hint object { want } so a Style's AI table stays uniform)
    const fn = typeof f === 'function' ? f : typeof f?.want === 'function' ? (x) => f.want(x) : null;
    return clamp01(+(fn ? call(fn, v, `${Bq.styleId}.$wantsBall`, 0) : genericWantsBall(v)) || 0);
  }
  function considerPass(B, view) {
    const m = bestReceiver(view, 5);
    if (!m) return;
    const w = wantsBall(m.p);
    if (w <= 0) return;
    const mine = view.dist < 26 && view.openness(B.p) > 6 ? 0.55 : 0.15;
    const s = w * (0.6 + 0.4 * B.persona.teamwork) - mine * 0.5;
    if (s < 0.3 || B.rng.next() > clamp01(s * 1.6)) return;
    if (passer.request(B, m.p, 'normal', `${m.p.name} wants it (${w.toFixed(2)})`)) { B.lastPassT = now(); B.last = { t: now(), result: `pass to ${m.p.name}`, why: B.passReq.why }; }
  }

  // ------------------------------------------------------------ the frame
  const decisionListeners = [];
  ai.onDecision = (fn) => { decisionListeners.push(fn); return () => { const i = decisionListeners.indexOf(fn); if (i >= 0) decisionListeners.splice(i, 1); }; };
  ai.inputs = (w, sdt) => {
    if (ai.disposed || w !== world || !(sdt > 0)) return;
    try {
      syncBrains();
      per.frame();
      const t = now();
      for (const B of brains.values()) {
        const dtB = Math.max(0, t - B.lastT); B.lastT = t;
        for (const id of Object.keys(B.conf)) B.conf[id] += (1 - B.conf[id]) * (1 - Math.exp(-dtB / 30));
        const st = B.styleId ? layer.state(B.p) : null;
        if (st) for (const slot of SLOT_KEYS) {
          const I = slotInfo(st, slot, B.p);
          if (I?.ready) { B.readySince[slot] ??= t; B.readyFor[slot] = t - B.readySince[slot]; } else { delete B.readySince[slot]; delete B.readyFor[slot]; }
        }
        if (st && t >= B.nextT - 1e-9) {
          if (t < B.blindUntil) B.nextT = B.blindUntil;                    // still reacting: decide the moment it lands
          else {
            decide(B);
            const [a, b] = ctx.diff.cadence;
            B.nextT = t + a + B.rng.next() * (b - a);
            // (a lead stick just went on: the press comes as soon as the controller's input carries it - the brain reads
            // it next frame, the gate keeps it as the raw stick that frame - not a whole decision later)
            if (B.lead && B.lead.t === t) B.nextT = t + LEAD_GAP;
          }
        }
      }
      // passes for abilities (team modes), then the defence nudges - both only on what the gate leaves to the brain
      for (const B of brains.values()) {
        const p = B.p;
        if (gated(p)) continue;
        // (a Basketball: Zero play brain passes and defends through the play actions itself: it gets the threat
        // nudges as hints - a steer, 'protect' = dribble now - instead of a rewritten engine input)
        const pb = p.ctrl?.playBrain ? p.ctrl : null;
        if (!pb && p.ball && !B.passReq && E.isLive()) { const c = passer.calledFor(B); if (c) passer.request(B, c.q, c.style, c.why); }
        if (!pb && B.passReq) passer.apply(B);
        const inp = world.frameInputs.get(p);
        const threats = [];
        for (const q of E.opponentsOf(p)) {
          // (directive 08 §8.3) a hidden opponent threatens nothing B can react to: his body isn't seen. His last known
          // spot still shapes B's passes (view.laneOpen) - never his real one
          if (!layer.styleOf(q) || !E.inPlay(q) || !per.canSee(B, q)) continue;
          const L = per.lagged(q, B.react0, B);
          if (!L || Math.hypot(L.x - p.pos.x, L.y - p.pos.y) > 30) continue;
          const s = per.seen(B, q); s.style = layer.styleOf(q).id; s.lagged = L;
          for (const th of defense.threatsOf(B, s, ctx.getMatch())) threats.push(th);
        }
        // a sphere on me (EMPEROR's Defense): my shots and passes die inside it - with the ball, get out of it
        const sph = ownSphere(p.anime, p);
        if (sph && p.ball) threats.push({ kind: 'field', who: null, x: sph.x, y: sph.y, r: sph.r, z1: sph.z1, own: true, src: sph.src });
        // a running move's stick (during -> { steer }): a B:Z brain holds it with the ball (its read is the controller's
        // input the move reads - gate.rawInput); the Styles-only engine brains keep their own stick
        if (pb && B.steer && B.steer.until > now()) pb.stylesSteer?.(B.steer.dir, B.steer.until);
        const out = defense.adjust(B, inp, threats);
        if (out && pb) { pb.stylesNudge?.({ dir: out.dir !== inp?.dir ? out.dir : null, protect: !!out.protect && !inp?.protect }); ai.stats.adjusts++; }
        else if (out) { world.frameInputs.set(p, out); ai.stats.adjusts++; }
      }
    } catch (e) { ctx.report(e, 'frame'); }
  };
  const gated = (p) => layer.status.noControl(p) || E.driving(p) || E.exactPending(p) || !!E.passInput(p);

  // ------------------------------------------------------------ dev and tests
  ai.debug = (p) => {
    const B = brains.get(p);
    if (!B) return human(p) ? { human: true } : null;
    const t = now();
    return {
      style: B.styleId, difficulty: ctx.diffName, personality: B.persona, threshold: B.thr ?? null,
      decision: B.last, wants: B.wants,
      react: { base: +B.react0.toFixed(3), left: Math.max(0, +(B.blindUntil - t).toFixed(3)), last: B.lastReact },
      next: Math.max(0, +(B.nextT - t).toFixed(3)), backoff: Object.fromEntries(Object.entries(B.backoff).filter(([, v]) => v > t).map(([k, v]) => [k, +(v - t).toFixed(2)])),
      conf: Object.fromEntries(Object.entries(B.conf).map(([k, v]) => [k, +v.toFixed(2)])),
      defend: B.defend && t - B.defend.t < 0.5 ? B.defend.notes : [], pass: B.passReq ? { to: B.passReq.q.name, why: B.passReq.why } : null,
      passes: B.passes.slice(-3), stats: { ...B.stats },
    };
  };
  // the play brain's request (urgeAbility): the human API, this AI's aim error, recorded like a decision
  ai.urge = (p, { cats = [], intent = {}, why = '' } = {}) => {
    if (aiBarred(p, layer) || recoveryOf(p) || settling(p, now())) return { ok: false, reason: 'not AI' };
    const B = isAI(p) ? brainOf(p) : null;
    const r = urgeWith(layer, p, cats, B ? jitter(B, intent) : intent);
    if (r.ok) {
      ai.stats.activations++;
      if (B) { B.stats.activations++; B.last = { t: now(), slot: r.slot, id: r.id, why: why || 'play brain', result: 'activated', source: 'play brain' }; }
      ai.decisions.push({ t: +now().toFixed(4), who: p.name, slot: r.slot, id: r.id, score: 1, urged: true });
      if (ai.decisions.length > 4000) ai.decisions.shift();
    }
    return r;
  };
  ai.brains = () => [...brains.values()];
  ai.brainOf = (p) => brains.get(p) || null;
  ai.setDifficulty = (d) => { ctx.diff = difficultyOf(d); ctx.diffName = typeof d === 'string' ? d : 'custom'; brains.clear(); };
  ai.load = (ids) => loadHints(ids);
  ai.reset = (s = seed) => { gameKey = hash32('styles-ai', s); brains.clear(); per.reset(); ai.decisions.length = 0; };
  ai.view = (p) => { const B = brains.get(p) || (isAI(p) ? brainOf(p) : null); return B ? buildView(ctx, B) : null; };
  ai.ctx = ctx; ai.per = per; ai.defense = defense; ai.passer = passer;
  ai.dispose = () => {
    if (ai.disposed) return;
    ai.disposed = true;
    for (const off of offs.splice(0)) off();
    per.dispose(); brains.clear();
    if (hooks?.inputs) { const i = hooks.inputs.indexOf(ai.inputs); if (i >= 0) hooks.inputs.splice(i, 1); }
  };
  if (hooks?.inputs) hooks.inputs.push(ai.inputs);
  ai.ready = autoLoad ? loadHints().catch((e) => { ctx.report(e, 'load'); return {}; }) : Promise.resolve({});
  return ai;
}
