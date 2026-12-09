// Abilities: the registry and the per-athlete runtime (CONTRACTS s.5).
//
// An ability is data plus hooks (registerAbility). At runtime each athlete has slots a1, a2 (base), a3 (awakened
// ultimate); zone and awaken go to meters.js. tryActivate(p, slot, intent) is the ONE way in, for the human key and
// the AI alike, and returns { ok: true } or { ok: false, reason } (a short word or two for the HUD).
//
// Lifecycle of one use (a "run"), all in sim seconds, stepped by the layer's world stage (120 Hz substeps):
//   activation   validated (control, busy, uses, cooldown, requires, target, check) -> 'ability:start',
//                the first phase is entered at once (enter hooks may start poses, dashes...)
//   phases       [[name, dur], ...] in order; 'ability:phase' and enter[name](ctx) as each begins; step(ctx, h)
//   commit       when the commitAt phase begins: the cost is paid (a charge, a use, the cooldown starts),
//                'ability:commit'; before it, cancelOn (stun, ballLost, targetLost, dead) cancels for free
//   resolve      at resolveAt = { phase, at: 0..1 of that phase } - the ONLY place the ball may change hands or a
//                status be applied to someone else. The target is re-validated first; a stale target fails
//                safely. resolve(ctx) -> { ok, result?, reason?, followup?, end? }. 'ability:resolve', and on
//                failure the whiff policy + 'ability:fail'
//   end          after the last phase (or interrupted / cancelled / reset): end(ctx, why), ctx.onEnd cleanups,
//                'ability:end'
// Follow-ups: a resolve that unlocks followups.ok (or .fail, or result.followup) puts that ability in the origin's
// slot for followupWindow s; the origin's cooldown keeps running underneath; using it (consume) or letting it run out
// (expire) restores the origin; a follow-up's resets: [ids] resets those cooldowns when it is consumed.
// Order: runs step in a fixed order every substep (athletes in world order, then slot order a1 a2 a3 zone awaken).
//
// Directive 08 (docs/anime/styles2-core.md) adds, all default-off (a Style that uses none of it behaves as before):
//   what a slot holds   follow-up > override > the Awakening's entry > the Style's entry. An entry may be an id, a
//                       context table { onBall, offBall } or a function (p, layer) -> id (resolved at every read)
//   overrides           override(p, slot, id, opts) / convert(p, { slot: id }, opts) / endOverride(p, slot, why): a
//                       temporary slot replacement with a window, a use count, a consume point, and a restore
//   borrowing           borrow(p, abilityId, opts): an independent runtime instance of another Style's ability on p
//                       (its own cooldown record, rng stream and target, p's Zone), marked run.borrowed / ctx.borrowed
//                       and on every ability event { borrowed, origin }; copy metadata (def.copy) + exclusions decide
//   chains              registerChain({ id, stages, window, cooldown, gate }): stage state, the cooldown applied to
//                       stage 1 when the chain ends (done, failed, gate refused, expired)
//   startCooldown(p, id, s), and follow-ups that survive the Awakening (keepOnAwaken) or consume at the commit
//
// Directive 09 §16 (docs/anime/abilities-audit.md), also default-off unless a def or a caller asks:
//   refusals            every refused press returns { ok: false, reason, text, cond } (reason = the stable short code
//                       the AI and tests key on; text = the human sentence, e.g. 'on cooldown 12s'; cond = the failing
//                       condition: state | busy | uses | cooldown | requires.<key> | target | check | slot | gate) and
//                       emits 'ability:fail' { rejected: true, reason, text, cond }. A press right after a refusal is
//                       checked again (it used to be refused blindly for max(REJECT_LOCK, whiff.cooldown) s - up to 10 s
//                       of silent refusals); a repeat inside REJECT_LOCK carries repeat: true (the HUD may skip its toast)
//   layer.debug         rejections(n) -> the last refusals { t, who, ability, slot, reason, text, cond, src } (a ring
//                       buffer, dev panel), clearRejections()
//   the press buffer    tryActivate(p, slot, { buffer: s | true }) or setBuffer(p, s) (the human's page sets it: parity
//                       input.buffer; play.input's abilityKeys press with buffer: true): a press refused for a transient reason (busy, a recovery, the
//                       last moment of a cooldown, stunned, in the air, no target yet...) is kept and re-tried every
//                       substep through layer.check, firing the moment it is legal ('ability:buffer' buffered / fired /
//                       dropped; a drop emits the refusal). Target reasons wait def.acquire.window s (an acquisition
//                       window); check() reasons only if listed in def.acquire.reasons. Sim time only, no clock.
//   def.freeFrom        a phase name: from it on the run no longer blocks the athlete's other abilities (a foot plant,
//                       an afterimage: cosmetic tails); ctx.free() does the same from code
//   def.target.reacquire a stale target at the resolve (or before the commit) is replaced by a fresh acquisition
//
// Directive 10 (docs/anime/styles3-core.md), all default-off:
//   suppression         suppress(victim, id, { by, source, dur, scope }) / unsuppress / clearSuppressions: a refusal
//                       'stolen' for one ability (source-specific entries, bounded chains, the cooldown untouched)
//   shared uses         registerUseGroup({ id, abilities, uses, spendOn, spend, refill }): one use counter for several
//                       moves (Star Drive / Star Pass), refilled only by the Awakening, equip and reset
//   shared cooldowns    registerSharedCooldown({ id, abilities }): the members use ONE cooldown record
//   lineage             a borrowed instance carries acquiredBy 'copy' | 'steal' | 'borrow' and originId; borrow()
//                       refuses to copy from an athlete whose live instance of it is a stolen one ('stolen instance')
import { FOLLOWUP_WINDOW, REJECT_LOCK, DEV } from '../balance.js';
import { acquire, revalidate } from './targeting.js';
import { cutMove } from './moves.js';

// ---------------------------------------------------------------- refusal text (directive 09 §16.7)
// reason code -> a short human sentence (a reason that is already a sentence, a Style's toast, is kept as it is)
const TEXT = {
  'need ball': 'requires possession', 'have ball': 'not with the ball', 'no carrier': 'no opposing ball carrier', 'no ball': 'your team has no ball',
  'no loose ball': 'no loose ball', used: 'no uses left', stunned: 'stunned', down: 'down', sealed: 'abilities sealed', busy: 'busy with another move',
  wait: 'paused', 'dead ball': 'dead ball', 'not awakened': 'requires Awakening', 'wrong half': 'outside the area (attacking half)',
  'not on defense': 'outside the area (defending half)', 'not in air': 'must be in the air', 'in air': 'in the air', shooting: 'mid-shot',
  'no target': 'no target in range', cinematic: 'in a cinematic', 'no control': 'no control (stunned or scripted)', reserved: 'in a team move',
  'ball reserved': 'the ball is in a team move', 'no style': 'no Style', empty: 'empty slot', 'no defender': 'no defender in range',
  'no teammate': 'requires a teammate', 'too far': 'outside finishing range', 'no shot': 'nobody is shooting', 'no pass': 'no pass to read',
  stolen: 'stolen', 'stolen instance': 'a stolen move', 'not an opponent': 'not an opponent', 'no history': 'no move to take',
  // request 14 §16 (F-E): the readable sentences the spec names, and the layer gates' words
  'no aerial': 'requires an airborne basketball', 'no air ball': 'requires an airborne basketball', 'no hoop': 'no basket to attack',
  'followup expired': 'follow-up expired', challenge: 'in a challenge', 'pass it in': 'pass it in first', frozen: 'time is frozen',
  'out of range': 'outside finishing range', 'no free ball': 'no loose ball', 'nobody met': 'nobody met (the move still ran)', 'window expired': 'window expired: nothing came',
  gone: 'the target is gone', 'got away': 'the target got away',
};
// a human sentence for a refusal; st (the ability's counters) gives the seconds left on a cooldown
export function refusalText(reason, st = null) {
  if (reason === 'cooldown' || reason === 'cooldown ') return st && st.cd > 0 ? `on cooldown ${Math.ceil(st.cd)}s` : 'on cooldown';
  return TEXT[reason] || String(reason ?? 'refused');
}
// the play layer's own refusal words (play/contracts.js REASON) a check() passes through from the action slot
const SLOT_WORDS = new Set(['busy', 'no control', 'cooldown', 'down', 'dead ball', 'cinematic', 'reserved', 'in the air', 'on the floor', 'rooted']);
// refusals a buffered press waits out (transient: they end by themselves within a short window)
const WAIT_CONDS = new Set(['state', 'busy', 'slot', 'requires.airborne', 'requires.notShooting']);
// the press buffer's length when a caller passes buffer: true and no play layer gives parity input.buffer
// (adaptation: the directive suggests 80-150 ms; = parity input.buffer)
export const ABILITY_BUFFER = 0.15;
// request 14 §16 (F-B): the default acquisition window - a buffered press refused because the somebody it needs (the
// man in front, a holder, a shooter, a ball in the air, a team-mate) is not there YET waits this long for him, then
// is dropped with the refusal shown. Bounded, sim time; it never waits out a cooldown (the fire re-checks every gate).
// A def's acquire.window wins (0 = never wait); adaptation: the 8 audited Styles of directive 09 use 0.25-0.35 s.
export const ACQUIRE_WINDOW = 0.3;
// request 14 §17 (F-F): a press in the last CINE_TAIL s (real time, layer.pausedLeft) of a cinematic is held and fires
// when the pause ends (through every gate, cooldowns included); earlier presses are refused 'cinematic' on the slot
// (never an action seconds later: core/layer.js pausedPress). Adaptation.
export const CINE_TAIL = 0.5;
// request 14 s.17 (n113 / n119 / n129 / n87, n71): the longest a buffered press waits for the landing when it was
// refused 'in the air' (a whole jump: load 0.1 + air + land 0.1 s, parity jump.*), and for the end of a play action
// whose matrix cell is B ("buffer until it ends": a crossover's burst), counted from the press. Adaptation, sim time.
export const LANDING_WAIT = 1.2;
export const BUSY_WAIT = 0.8;
// a check() refusal that means "nobody / nothing to act on yet" (a Style's toast or a short code), not a spot, a
// state or a rule: those wait the acquisition window. Spots (hoop, line, half, side, paint), protections, history
// ("just used", "lost the ball") and possession refusals never wait.
const NEEDS_BODY = /(in ?front|close|nearby|near you|in range|too far away|nobody|no ?one|no opponent|no enemy|no target|notarget|no defender|no shooter|no shot|no pass|no holder|no carrier|no ball (holder|carrier|handler)|no loose|no free ball|no aerial|no air|team-?mate|enemy|opponent|defender|shooter|holder|handler|carrier|someone|somebody|to (pull|confuse|mark|pillage|rebound|dismantle|follow)|in the air|must be shot|must have been (just )?(shot|passed)|just been shot)/i;
const NOT_BODY = /(hoop|rim\b|line|court|half|side of|paint|arc\b|corner|protected|iframes|moving|used|ability|lost the ball|seconds|dribbling|ragdolled|must have (the )?ball!|need the ball|must have ball|not usable|must not|you must)/i;
const LANDING = new Set(['in air', 'in the air']);
// a Style's resolve failures that mean "the target left before the move acted" (with a stale target at the resolve -
// targeting.js revalidate - that could not be re-acquired): a limited use is given back (request 14 n77)
const LOST = new Set(['gone', 'got away', 'target gone', 'target lost']);
export const needsBody = (reason) => typeof reason === 'string' && NEEDS_BODY.test(reason) && !NOT_BODY.test(reason);
const REJECT_RING = 64;

export const SLOTS = ['a1', 'a2', 'a3'];
const SLOT_ORDER = { a1: 0, a2: 1, a3: 2, zone: 3, awaken: 4 };
const KINDS = new Set(['base', 'followup', 'awakened', 'ultimate', 'test']);
const ABILITIES = new Map();
const AWAKEN_WHY = new Set(['awaken', 'awaken end']);

// ---------------------------------------------------------------- registry
export function registerAbility(def) {
  if (!def?.id) throw new Error('registerAbility: an id is required');
  const kind = def.kind || 'base';
  if (!KINDS.has(kind)) throw new Error(`ability ${def.id}: unknown kind '${kind}'`);
  const phases = (def.phases && def.phases.length ? def.phases : [['active', 0]]).map(([n, d]) => [String(n), Number(d)]);
  for (const [n, d] of phases) if (!(d >= 0)) throw new Error(`ability ${def.id}: phase ${n} needs a duration >= 0`);
  const names = phases.map((x) => x[0]);
  const commitAt = def.commitAt ?? names[0];
  if (!names.includes(commitAt)) throw new Error(`ability ${def.id}: commitAt '${commitAt}' is not a phase`);
  const resolveAt = { phase: commitAt, at: 0, ...(def.resolveAt || {}) };
  if (!names.includes(resolveAt.phase)) throw new Error(`ability ${def.id}: resolveAt.phase '${resolveAt.phase}' is not a phase`);
  if (names.indexOf(resolveAt.phase) < names.indexOf(commitAt)) throw new Error(`ability ${def.id}: it can't resolve before it commits`);
  const A = {
    name: def.id, style: def.id.split('.')[0], cooldown: 0, charges: 1, uses: Infinity, whiff: 'full',
    target: { kind: 'none' }, enter: {}, cancelOn: ['stun'], followups: null, followupWindow: null, resets: [], interruptible: true,
    ...def,
    kind, phases, commitAt, resolveAt,
    requires: { ball: 'any', half: null, awakened: kind === 'awakened' || kind === 'ultimate', airborne: null, live: true, notShooting: true, ...(def.requires || {}) },
  };
  // (request 14 n77: a move with a limited number of uses re-acquires a target that went stale before its resolve -
  // the def's own target.reacquire wins)
  if (Number.isFinite(A.uses) && A.target && A.target.kind !== 'none' && A.target.reacquire === undefined) A.target = { ...A.target, reacquire: true };
  if (ABILITIES.has(A.id) && !DEV.on) (globalThis.console || {}).warn?.(`[anime] ability ${A.id} registered again (replaced)`);
  ABILITIES.set(A.id, A);
  return A;
}
export const getAbility = (id) => (typeof id === 'string' ? ABILITIES.get(id) || null : null);
export const listAbilities = (style = null) => [...ABILITIES.values()].filter((a) => !style || a.style === style);

// a slot entry (Style slots, Awakening slots): an id, a context table { onBall, offBall, default? } or a function
// (p, layer) -> id. Resolved at every read, so the HUD, the AI and activation all see the same id.
export function resolveEntry(entry, p, layer = null) {
  if (entry == null || entry === false) return null;
  if (typeof entry === 'string') return entry;
  if (typeof entry === 'function') { try { return entry(p, layer) || null; } catch (e) { layer?.report?.(e, 'slot entry'); return null; } }
  if (typeof entry === 'object') return (p?.ball ? entry.onBall : entry.offBall) ?? entry.default ?? null;
  return null;
}
// every id an entry can resolve to (validation, copy pools)
export function entryIds(entry) {
  if (!entry) return [];
  if (typeof entry === 'string') return [entry];
  if (typeof entry === 'object') return [entry.onBall, entry.offBall, entry.default, ...(entry.ids || [])].filter((x) => typeof x === 'string');
  // a function entry lists what it can return in fn.ids (styles4-p2: Rubberman's gear slots)
  if (typeof entry === 'function') return (entry.ids || []).filter((x) => typeof x === 'string');
  return [];
}

// ---------------------------------------------------------------- copy metadata (directive 08 §6.4-6.5)
// def.copy = { ok, why, followups: 'none' | 'own' | [ids], requires?: partial requires for the borrowed instance,
//              adapter?: (def, borrowed) => partial def fields for the borrowed instance (hooks may be replaced) }
//            | false (not copyable) | true. def.copies: true marks a copying ability (never borrowable: the
// recursion guard - Copy can't copy Copy, 100% Copy can't take 100% Copy).
// Defaults: a follow-up is not copyable (it comes only from its origin move); base / awakened / ultimate are, with
// followups 'none'. COPY_DEFAULTS below records the decision for the four directive-06 Styles (lead-owned files: the
// table lives here so no Style file had to change). A Style's own def.copy always wins.
const COPY_DEFAULTS = {
  'jackpot.luckyBounce': { ok: true, followups: 'none', why: 'the dribble and its stun work alone; Lucky Pass is its follow-up (unknown whether a copy keeps it: withheld)' },
  'jackpot.jackpotSteal': { ok: true, followups: 'none', why: 'the steal and its roll work alone; the rolled follow-ups are withheld' },
  'jackpot.loadedDice': { ok: true, followups: 'own', why: 'the roll IS the move: its Lucky Shot / Lucky Pull follow-up comes with it' },
  'jackpot.jackpot': { ok: true, followups: 'none', why: 'self buff; its once-per-Awakening cooldown reads the borrower\'s Awakening' },
  'sniper.perfectArc': { ok: true, followups: 'none', why: 'a shot; Sniper\'s awakened speed reads the borrower\'s Awakening (it reads ctx.originAwake; a copy gets the un-awakened cooldown)', adapter: (def) => ({ cooldown: typeof def.cooldown === 'function' ? () => def.cooldown({ anime: { awaken: { active: false } } }) : def.cooldown }) },
  'sniper.quickRelease': { ok: true, followups: 'none', why: 'a shot; Star Relay is the Sniper Awakening\'s, never the copy\'s', adapter: (def) => ({ cooldown: typeof def.cooldown === 'function' ? () => def.cooldown({ anime: { awaken: { active: false } } }) : def.cooldown }) },
  'sniper.fullCourt': { ok: true, followups: 'none', why: 'one-use awakened shot (100% Copy pool)' },
  'sniper.starRelay': { ok: false, why: 'needs TOTAL STAR ALIGNMENT and calls a hard-coded slot (a2)' },
  'lock.intercept': { ok: true, followups: 'none', why: 'the interception works alone; OUTLET is withheld' },
  'lock.handsUp': { ok: true, followups: 'none', why: 'a defensive field; works on any wearer' },
  'lock.clamps': { ok: true, followups: 'none', why: 'one-use awakened move (100% Copy pool)' },
  'flash.dash': { ok: true, followups: 'none', why: 'SHOOT! needs I AM SPEED (it reads the wearer\'s Awakening): withheld' },
  'flash.quickstep': { ok: true, followups: 'none', why: 'a drive; works on any wearer' },
  'flash.alreadyWon': { ok: true, followups: 'none', why: 'awakened move (100% Copy pool)' },
};
const COPY_RULES = { styles: new Set(['copycat']), abilities: new Set() };
// the configurable exclusion list: whole Styles (the reference excludes Copycat and several limited Styles) and
// single abilities. { replace: true } starts from empty, else the lists are added to.
export function setCopyRules({ excludeStyles = [], excludeAbilities = [], includeStyles = [], includeAbilities = [], replace = false } = {}) {
  if (replace) { COPY_RULES.styles.clear(); COPY_RULES.abilities.clear(); }
  for (const s of excludeStyles) COPY_RULES.styles.add(s);
  for (const a of excludeAbilities) COPY_RULES.abilities.add(a);
  for (const s of includeStyles) COPY_RULES.styles.delete(s);
  for (const a of includeAbilities) COPY_RULES.abilities.delete(a);
  return copyRules();
}
export const copyRules = () => ({ styles: [...COPY_RULES.styles], abilities: [...COPY_RULES.abilities] });
// the copy metadata of an ability, normalized: { ok, why, followups, requires, adapter, copies, src }
export function copyInfo(idOrDef) {
  const ab = typeof idOrDef === 'string' ? getAbility(idOrDef) : idOrDef;
  if (!ab) return { ok: false, why: 'not registered', followups: 'none', requires: null, adapter: null, copies: false, src: 'none' };
  let c = ab.copy, src = 'def';
  if (c === undefined) { c = COPY_DEFAULTS[ab.id]; src = c ? 'defaults' : 'kind'; }
  if (c === undefined) c = ab.kind === 'followup' ? { ok: false, why: 'a follow-up: it comes only from its origin move' } : ab.kind === 'test' ? { ok: false, why: 'test move' } : { ok: true };
  if (c === true) c = { ok: true };
  if (c === false) c = { ok: false, why: 'not copyable' };
  const copies = !!ab.copies;
  return { ok: !!c.ok && !copies, why: copies ? 'a copying ability (no recursive copies)' : c.why || '', followups: c.followups ?? 'none', requires: c.requires || null, adapter: c.adapter || null, copies, src };
}
// null = p may borrow it, else a short reason. by: the borrowing ability's id (the recursion guard)
export function canCopy(id, { by = null } = {}) {
  const ab = getAbility(id);
  if (!ab) return 'unknown';
  if (COPY_RULES.styles.has(ab.style)) return 'style excluded';
  if (COPY_RULES.abilities.has(ab.id)) return 'excluded';
  if (by && by === ab.id) return 'recursive';
  const c = copyInfo(ab);
  if (!c.ok) return c.copies ? 'recursive' : 'not copyable';
  return null;
}
// is follow-up f allowed for a borrowed run of ab (the copy's followups policy, or the borrow's own override)
function followupAllowed(policy, f) {
  if (policy === 'own' || policy === 'all') return true;
  if (Array.isArray(policy)) return policy.includes(f);
  return false;
}

// ---------------------------------------------------------------- chains (directive 08 §5.4-5.6)
// registerChain({ id, stages: [id1, id2, ...], window: s | [s per gap], cooldown: s | (p) => s,
//                 gate: { [stageId]: (p, layer, run) => null | reason } })
// Stage i resolving ok unlocks stage i+1 as a follow-up in the same slot (consumed at its commit, kept through the
// Awakening) if its gate passes; the chain ENDS when the last stage resolves ('done'), a stage fails ('failed'), a
// gate refuses ('gate'), a stage's window runs out ('expired') or a reset / equip clears it. Stage 1's charge is NOT
// spent at its commit: the chain's cooldown is applied to stage 1 when the chain ends. Events chain:start,
// chain:stage, chain:end { who, chain, stage, why }.
const CHAINS = new Map(), STAGE_OF = new Map();
export function registerChain(def) {
  if (!def?.id || !Array.isArray(def.stages) || def.stages.length < 2) throw new Error('registerChain: an id and 2+ stages are required');
  const C = { window: FOLLOWUP_WINDOW, cooldown: 0, gate: {}, ...def };
  for (const s of CHAINS.get(C.id)?.stages || []) STAGE_OF.delete(s);
  C.stages.forEach((s, i) => STAGE_OF.set(s, { chain: C, i }));
  CHAINS.set(C.id, C);
  return C;
}
export const getChain = (id) => CHAINS.get(id) || null;
export const chainOfAbility = (abilityId) => STAGE_OF.get(abilityId) || null;

// ---------------------------------------------------------------- shared uses and shared cooldowns (directive 10)
// registerUseGroup({ id, abilities: [ids], uses, spendOn = abilities, spend: 'commit' | 'manual', refill: 'awaken' | null })
// One counter per athlete (p.anime.useGroups) for several moves: a member refuses 'used' at 0. Spent at the commit of a
// spendOn member (spend 'commit') or by spendUse() (spend 'manual'). Refilled when the Awakening starts (refill
// 'awaken'), on equip and on layer.reset - never by a cooldown reset, a controller change or a copy (a borrowed run
// neither spends nor reads the owner's group).
const USE_GROUPS = new Map(), USE_GROUP_OF = new Map();
export function registerUseGroup(def) {
  if (!def?.id || !Array.isArray(def.abilities) || !def.abilities.length || !(def.uses > 0)) throw new Error('registerUseGroup: an id, abilities and uses > 0 are required');
  const G = { spendOn: def.abilities, spend: 'commit', refill: 'awaken', ...def };
  for (const a of USE_GROUPS.get(G.id)?.abilities || []) USE_GROUP_OF.delete(a);
  for (const a of G.abilities) USE_GROUP_OF.set(a, G);
  USE_GROUPS.set(G.id, G);
  return G;
}
export const getUseGroup = (id) => USE_GROUPS.get(id) || null;
export const useGroupOf = (abilityId) => USE_GROUP_OF.get(abilityId) || null;
// registerSharedCooldown({ id, abilities }): the members share one cooldown record (cd, charges, uses) per athlete
// (THIEF's Rough Play / Stolen Dribble). The record is keyed '#cd:<id>' in p.anime.abil.
const SHARED_CD = new Map();
export function registerSharedCooldown(def) {
  if (!def?.id || !Array.isArray(def.abilities) || def.abilities.length < 2) throw new Error('registerSharedCooldown: an id and 2+ abilities are required');
  for (const [a, k] of [...SHARED_CD]) if (k === `#cd:${def.id}`) SHARED_CD.delete(a);
  for (const a of def.abilities) SHARED_CD.set(a, `#cd:${def.id}`);
  return { ...def, key: `#cd:${def.id}` };
}
export const cooldownKey = (id) => SHARED_CD.get(id) || id;
// suppression rules (adaptation, directive 10 §9.5-9.6): no ability stays continuously suppressed longer than maxChain
// s, whatever number of sources; cleanup: which source events lift what a source placed (play/index.js and layer.js)
export const SUPPRESS = { maxChain: 45, cleanup: { unequip: true, leave: true, release: true, takeover: false, matchEnd: true } };

// requirement checks shared by abilities and the Awakening (null = met, else a short reason)
export function checkRequires(req, p, layer) {
  if (!req) return null;
  const E = layer.engine, rec = p.anime;
  if (req.live && !E.isLive()) return 'dead ball';
  if (req.awakened && !rec?.awaken?.active) return 'not awakened';
  if (req.ball === 'own' && !p.ball) return 'need ball';
  if (req.ball === 'none' && p.ball) return 'have ball';
  if (req.ball === 'opp') { const h = E.holderOf(p); if (!h || E.sameTeam(h, p)) return 'no carrier'; }
  if (req.ball === 'team') { const h = E.holderOf(p); if (!h || !E.sameTeam(h, p)) return 'no ball'; }
  if (req.ball === 'loose' && !E.looseBalls().length) return 'no loose ball';
  if (req.half && E.half(p) !== req.half) return req.half === 'attack' ? 'wrong half' : 'not on defense';
  if (req.airborne === true && p.grounded) return 'not in air';
  if (req.airborne === false && !p.grounded) return 'in air';
  if (req.notShooting && p.move?.shot) return 'shooting';
  return null;
}

// ---------------------------------------------------------------- runtime
export function createAbilities(layer) {
  const bus = layer.bus;
  let seq = 0, overrideSeq = 0;
  // the borrowed / origin marker every ability event carries
  const mark = (run) => ({ borrowed: run?.borrowed || null, origin: run?.borrowed?.origin ?? run?.ab?.style ?? null });

  const rt = {
    // the per-ability counters of one athlete (cooldown left, charges, uses)
    stateOf(p, ab) {
      const rec = p.anime, key = cooldownKey(ab.id);
      let st = rec.abil.get(key);
      if (!st) { st = { cd: 0, cdMax: cooldownOf(ab, p, null), charges: ab.charges, chargesMax: ab.charges, uses: ab.uses, usesMax: ab.uses, cdOverride: null }; rec.abil.set(key, st); }
      return st;
    },
    // directive 10: the uses left for p's own instance of id (its own counter and its use group's, whichever is lower)
    usesLeft(p, id) {
      const ab = getAbility(id); if (!ab || !p?.anime) return 0;
      const st = rt.stateOf(p, ab), G = useGroupOf(id);
      return G ? Math.min(st.uses, groupState(p.anime, G).left) : st.uses;
    },
    useGroup(p, groupId) { const G = getUseGroup(groupId), rec = p?.anime; if (!G || !rec || rec.layer !== layer) return null; const s = groupState(rec, G); return { id: G.id, left: s.left, max: s.max }; },
    spendUse(p, groupId, n = 1) { return changeUses(p, groupId, -Math.max(0, n), 'spend'); },
    refundUse(p, groupId, n = 1) { return changeUses(p, groupId, Math.max(0, n), 'refund'); },
    // refill: 'awaken' refills the groups whose refill is 'awaken' and that hold one of ids (or that p used already);
    // 'all' refills every group p has (equip, reset)
    refillUseGroups(p, why = 'awaken', ids = null) {
      const rec = p?.anime; if (!rec) return 0;
      let n = 0;
      for (const G of USE_GROUPS.values()) {
        if (why !== 'all' && G.refill !== why) continue;
        if (why !== 'all' && !rec.useGroups?.has(G.id) && !(ids || []).some((id) => G.abilities.includes(id))) continue;
        const s = groupState(rec, G); s.left = s.max = G.uses; n++;
        bus.emit('uses:refill', { who: p, group: G.id, left: s.left, why });
      }
      return n;
    },
    // which ability a slot holds right now: a follow-up, else an override, else the Awakening's, else the Style's
    current(p, slot) {
      const rec = p.anime, S = rec?.slots[slot];
      if (!S) return null;
      if (S.followup) return S.followup.id;
      if (S.override) return S.override.id;
      return rt.base(p, slot);
    },
    // the slot's own entry (no follow-up, no override), resolved for p's context now
    base(p, slot) {
      const rec = p.anime;
      if (!rec) return null;
      // (anime-34: a runtime moveset - core/moveset.js, Chrollo - answers first for the slots it takes)
      const ms = rec.moveset ? layer.moveset?.entry(rec, slot) : undefined;
      const entry = ms != null ? ms : rec.awaken?.active && rec.awaken.slots?.[slot] ? rec.awaken.slots[slot] : rec.slotMap?.[slot];
      return resolveEntry(entry, p, layer);
    },
    // the borrowed marker of what the slot holds now (null if it isn't a borrowed instance)
    borrowedIn(p, slot) { const S = p?.anime?.slots?.[slot]; return S?.followup?.borrowed || (!S?.followup && S?.override?.borrowed) || null; },
    // validate without starting: { ok, reason, ab, target }
    // (cond: the condition that failed, st: the ability's counters - the refusal's text reads the cooldown left)
    check(p, slot, intent = {}) {
      const rec = p?.anime;
      if (!rec || rec.layer !== layer || !rec.style) return { ok: false, reason: 'no style', cond: 'slot' };
      const S = rec.slots[slot];
      if (!S) return { ok: false, reason: 'no slot', cond: 'slot' };
      const id = rt.current(p, slot);
      if (!id) return { ok: false, reason: slot === 'a3' ? 'not awakened' : 'empty', cond: 'slot' };
      const ab = getAbility(id);
      if (!ab) return { ok: false, reason: 'unknown', cond: 'slot' };
      const st = rt.stateOf(p, ab), borrowed = rt.borrowedIn(p, slot);
      const why = gateReason(p, rec, ab, st, reqOf(ab, S), slot, borrowed);
      if (why) return { ok: false, reason: why, ab, cond: condOf(why), st };
      const target = acquireFor(p, ab, intent);
      if (!target) return { ok: false, reason: ab.target?.noTarget || 'no target', ab, cond: 'target', st };
      if (ab.check) {
        const r = ab.check(makeCtx({ p, ab, slot, target, intent, data: {}, t: 0, phaseIdx: 0, phaseT: 0, cleanups: [], borrowed }));
        if (r) {
          const reason = String(r);
          // (request 14 F-D: a reactive window's "the trigger is not here yet" opens the window instead)
          if (ab.window && (ab.window.reasons || []).includes(reason) && !intent?.noWindow) return { ok: true, ab, target, borrowed, watch: reason };
          return { ok: false, reason, ab, target, cond: SLOT_WORDS.has(reason) ? 'slot' : 'check', st };
        }
      }
      return { ok: true, ab, target, borrowed };
    },
    tryActivate(p, slot, intent = {}) {
      const rec = p?.anime;
      const c = rt.check(p, slot, intent);
      if (!c.ok) {
        const mine = rec?.layer === layer && !!rec.slots[slot];
        const text = refusalText(c.reason, c.st);
        // the press buffer: a transient refusal waits (no fail yet: it is pending, not refused)
        if (mine) {
          const life = bufferLife(p, rec, c, intent);
          if (life > 0) {
            rec.abBuf = { slot, intent: { ...intent, buffer: false }, t0: layer.now(), until: layer.now() + life, reason: c.reason, cond: c.cond, id: c.ab?.id || null };
            bus.emit('ability:buffer', { who: p, ab: c.ab || null, slot, state: 'buffered', reason: c.reason, text, cond: c.cond, life });
            return { ok: false, reason: c.reason, text, cond: c.cond, buffered: true };
          }
        }
        if (mine) refuse(p, rec, slot, c, text);
        return { ok: false, reason: c.reason, text, cond: c.cond };
      }
      // (a fresh press replaces a buffered one; this one starts now)
      if (rec.abBuf) rec.abBuf = null;
      return startRun(p, rec, slot, c, intent);
    },
    // the press buffer of a human (play.input.setHuman): s seconds (0 = off); a caller's intent.buffer wins
    setBuffer(p, s) { const rec = p?.anime?.layer === layer ? p.anime : p ? layer.rec(p) : null; if (rec) rec.abBufLife = Math.max(0, +s || 0); return !!rec; },
    buffered(p) { const B = p?.anime?.abBuf; return B ? { slot: B.slot, t0: B.t0, until: B.until, reason: B.reason, cond: B.cond, id: B.id } : null; },
    clearBuffer(p, why = 'cleared') { const rec = p?.anime; if (!rec?.abBuf) return false; dropBuffer(p, rec, why); return true; },
    // request 14 F-E: a press the layer refused before the ability was asked (a gate: a challenge, an inbound, a team
    // move; a cinematic): the readable text on the slot and in the rejection log. quiet (a cinematic's presses are its
    // skip keys): still answered - every press answers (request 14) - but the 'ability:fail' carries no ab (the
    // Styles' fizzle sounds key on e.ab) and quiet: true, and the slot is not locked
    refuseGate(p, slot, reason, { cond = 'gate', quiet = false } = {}) {
      const rec = p?.anime, text = refusalText(reason);
      if (!rec || rec.layer !== layer || !rec.slots[slot]) { bus.emit('ability:fail', { who: p, ab: null, slot, reason, text, cond, rejected: true, ...(quiet ? { quiet: true } : {}) }); return { reason, text, cond }; }
      const c = { reason, cond, ab: getAbility(rt.current(p, slot)) };
      if (quiet) {
        rec.slots[slot].lastFail = { reason, text, cond, t: layer.now(), id: c.ab?.id || null };
        bus.emit('ability:fail', { who: p, ab: null, abId: c.ab?.id || null, slot, reason, text, cond, rejected: true, quiet: true });
      } else refuse(p, rec, slot, c, text);
      return { reason, text, cond };
    },
    // request 14 F-F: hold a press the layer can't take yet (the last moment of a cinematic) in the press buffer; it
    // fires when layer.check passes (the pause over) through every gate - cooldowns included - or is dropped. -> bool
    hold(p, slot, intent = {}, reason = 'cinematic', life = defaultBuffer()) {
      const rec = p?.anime;
      if (!rec || rec.layer !== layer || !rec.slots[slot] || !rec.style) return false;
      const now = layer.now(), id = rt.current(p, slot);
      rec.abBuf = { slot, intent: { ...intent, buffer: false }, t0: now, until: now + life, life, reason, cond: 'gate', id, hold: reason };
      bus.emit('ability:buffer', { who: p, ab: getAbility(id), slot, state: 'buffered', reason, text: refusalText(reason), cond: 'gate', life });
      return true;
    },
  };
  rt.startRun = (p, slot, c, intent) => startRun(p, p.anime, slot, c, intent);

  // ---------------------------------------------------------------- refusals, the rejection log, the press buffer
  function condOf(why) {
    switch (why) {
      case 'wait': case 'stunned': case 'down': case 'sealed': return 'state';
      case 'busy': return 'busy';
      case 'used': return 'uses';
      case 'cooldown': return 'cooldown';
      case 'stolen': return 'suppressed';
      case 'dead ball': return 'requires.live';
      case 'not awakened': return 'requires.awakened';
      case 'wrong half': case 'not on defense': return 'requires.half';
      case 'not in air': case 'in air': return 'requires.airborne';
      case 'shooting': return 'requires.notShooting';
      default: return 'requires.ball';
    }
  }
  function refuse(p, rec, slot, c, text) {
    const S = rec.slots[slot], now = layer.now();
    // (a press right after the same refusal: still emitted, marked repeat - the HUD may stay quiet; never a blind lock)
    const repeat = S.rejectT > 0 && S.lastFail?.reason === c.reason;
    S.lastFail = { reason: c.reason, text, cond: c.cond, t: now, id: c.ab?.id || null };
    S.rejectT = REJECT_LOCK;
    bus.emit('ability:fail', { who: p, ab: c.ab || null, slot, reason: c.reason, text, cond: c.cond, rejected: true, ...(repeat ? { repeat: true } : {}) });
  }
  // how long a refused press may wait (0 = refuse now). Waits on: transient states, the slot / a running move, the
  // last moment of a cooldown, a target that isn't there yet (def.acquire.window), a check() reason the def lists
  function bufferLife(p, rec, c, intent) {
    const want = intent?.buffer;
    if (want === false) return 0;
    const base = typeof want === 'number' ? want : want === true ? defaultBuffer() : rec.abBufLife || 0;
    if (!(base > 0) || !c.ab) return 0;
    const acq = c.ab.acquire || {};
    if (c.cond === 'requires.airborne' && LANDING.has(c.reason) && c.ab.acquire !== false) return Math.max(base, acq.window ?? ACQUIRE_WINDOW);
    if (WAIT_CONDS.has(c.cond)) return base;
    if (c.cond === 'cooldown') return c.st && c.st.cd <= base + 1e-9 ? base : 0;
    if (c.cond === 'requires.ball' && c.reason === 'need ball' && layer.play?.ballIncoming?.(p)) return base;   // catch -> ability
    // (request 14 F-B: a target / a "needs somebody" check waits ACQUIRE_WINDOW unless the def says otherwise)
    const win = c.ab.acquire === false ? 0 : acq.window ?? ACQUIRE_WINDOW;
    if (c.cond === 'target') return Math.max(base, win);
    if (c.cond === 'check' && (acq.reasons || []).includes(c.reason)) return Math.max(base, win);
    if (c.cond === 'check' && needsBody(c.reason)) return Math.max(base, win);
    // (a ground move pressed in the air - the end of a jump - waits for the landing as long; never fired in the air)
    if ((c.cond === 'check' || c.cond === 'slot') && LANDING.has(c.reason)) return Math.max(base, win);
    return 0;
  }
  function defaultBuffer() { try { return layer.play?.P ? layer.play.P('input.buffer') : ABILITY_BUFFER; } catch { return ABILITY_BUFFER; } }
  function dropBuffer(p, rec, why, last = null) {
    const B = rec.abBuf; rec.abBuf = null;
    if (!B) return;
    const ab = getAbility(B.id), st = ab && rec.abil.get(cooldownKey(ab.id));
    const reason = last?.reason || B.reason, cond = last?.cond || B.cond, text = refusalText(reason, last?.st || st);
    bus.emit('ability:buffer', { who: p, ab, slot: B.slot, state: 'dropped', reason, text, cond, why, after: layer.now() - B.t0 });
    if (why === 'expired' && rec.slots[B.slot]) refuse(p, rec, B.slot, { reason, cond, ab }, text);
  }
  // every substep: a buffered press fires once layer.check passes (the same gates a press goes through: cinematic,
  // reservations, the slot), or is dropped when its time is up
  function stepBuffer(p, rec) {
    const B = rec.abBuf;
    if (!B) return;
    const now = layer.now();
    if (!rec.style) { dropBuffer(p, rec, 'unequipped'); return; }
    const c = layer.check ? layer.check(p, B.slot, B.intent) : rt.check(p, B.slot, B.intent);
    if (c.ok) {
      const c2 = rt.check(p, B.slot, B.intent);
      if (!c2.ok) { B.reason = c2.reason; B.cond = c2.cond; return; }
      rec.abBuf = null;
      const r = startRun(p, rec, B.slot, c2, B.intent);
      bus.emit('ability:buffer', { who: p, ab: c2.ab, slot: B.slot, state: 'fired', after: now - B.t0, run: r.run });
      return;
    }
    B.reason = c.reason; B.cond = c.cond || 'gate';
    // (request 14 F-F: a press held through a cinematic's last moment waits while the pause lasts - the tail only: a
    // new cinematic (more than the tail left) drops it - and gets its full buffer once the pause is over)
    if (B.hold === 'cinematic' && c.reason === 'cinematic') {
      if (layer.pausedLeft?.() > CINE_TAIL + 1e-9) { dropBuffer(p, rec, 'cinematic', { reason: 'cinematic', cond: 'gate' }); return; }
      B.until = Math.max(B.until, now + (B.life ?? defaultBuffer()));
      return;
    }
    // (request 14 s.17, bounded waits that outlast the plain buffer: a press refused 'in the air' waits for the
    // landing - up to LANDING_WAIT s after the press; one refused 'busy' by a play action whose matrix cell is B
    // (buffer until it ends: a crossover) waits for that action's end - up to BUSY_WAIT s. Each is re-checked every
    // substep and fires the moment it is legal, through every gate)
    if (B.until - now < defaultBuffer() + 1e-9) {
      if (LANDING.has(c.reason)) B.until = Math.max(B.until, Math.min(B.t0 + LANDING_WAIT, now + defaultBuffer()));
      else if (c.reason === 'busy' && (c.ab?.id || B.id)) {
        const w = waitLeftOf(p, c.ab?.id || B.id);
        if (w > 0) B.until = Math.max(B.until, Math.min(B.t0 + BUSY_WAIT, now + w + defaultBuffer()));
      }
    }
    if (now > B.until + 1e-9) dropBuffer(p, rec, 'expired', { reason: c.reason, cond: c.cond || 'gate', st: c.ab ? rec.abil.get(cooldownKey(c.ab.id)) : null });
  }
  // the play layer's buffer cell for this ability's slot (play/actions.js waitLeft; 'ability:' = play/contracts.js
  // ABILITY_PREFIX - core never imports the play layer)
  function waitLeftOf(p, id) {
    const pl = layer.play && !layer.play.disposed ? layer.play : null;
    try { return pl?.actions?.waitLeft ? +pl.actions.waitLeft(p, 'ability:' + id) || 0 : 0; } catch (e) { layer.report(e, 'waitLeft'); return 0; }
  }
  // the rejection log (dev): every refused press, from here, the layer's gates and meters, and the play layer's
  // actions ('act:fail') - with the condition that failed
  const ring = [];
  const logRefusal = (e, src) => {
    const who = e.who;
    ring.push({ t: +(e.t ?? layer.now()).toFixed(4), who: who?.anime?.key ?? who?.name ?? null, name: who?.name ?? null, ability: e.ab?.id ?? e.abId ?? e.act ?? null, slot: e.slot ?? null,
      reason: e.reason ?? null, text: e.text ?? refusalText(e.reason), cond: e.cond ?? (src === 'play' ? `play.${e.cell ?? 'check'}` : e.slot === 'zone' || e.slot === 'awaken' ? 'meter' : 'gate'), src, repeat: !!e.repeat });
    if (ring.length > REJECT_RING) ring.splice(0, ring.length - REJECT_RING);
  };
  bus.on('ability:fail', (e) => { if (e.rejected) logRefusal(e, 'ability'); });
  bus.on('act:fail', (e) => logRefusal(e, 'play'));
  layer.debug = Object.assign(layer.debug || {}, {
    rejections: (n = REJECT_RING) => ring.slice(-n).map((x) => ({ ...x })),
    clearRejections: () => { ring.length = 0; },
    buffered: (p) => rt.buffered(p),
  });

  function acquireFor(p, ab, intent) {
    const s = ab.target;
    return acquire(p, s, intent, layer.engine, s && s.alive !== false ? layer.status : null);
  }
  function startRun(p, rec, slot, c, intent) {
      const ab = c.ab, S = rec.slots[slot];
      const fromFollowup = S.followup && S.followup.id === ab.id ? S.followup : null;
      const fromOverride = !fromFollowup && S.override && S.override.id === ab.id ? S.override : null;
      const borrowed = c.borrowed ? { ...c.borrowed } : null;
      const run = { id: ++seq, p, ab, slot, target: c.target, intent: { ...intent }, data: {}, t: 0, phaseIdx: 0, phaseT: 0, committed: false, resolved: false, done: false, result: null, cleanups: [], borrowed, followupRef: fromFollowup, overrideRef: fromOverride };
      run.ctx = makeCtx(run);
      if (fromFollowup && fromFollowup.consumeAt !== 'commit') consumeFollowup(p, rec, slot, ab);
      if (fromOverride && fromOverride.consumeAt === 'activate') useOverride(p, rec, slot, fromOverride);
      rec.runs.push(run);
      rec.runs.sort((a, b) => SLOT_ORDER[a.slot] - SLOT_ORDER[b.slot] || a.id - b.id);
      // (request 14 F-D: a reactive window - the cost is paid now, the move starts when its trigger comes: stepWatch)
      if (c.watch) {
        const now = layer.now(), dur = Math.max(0, +(typeof ab.window.dur === 'function' ? ab.window.dur(p) : ab.window.dur) || 0);
        run.watch = { t0: now, until: now + dur, reason: c.watch };
        run.watched = true; run.free = true;
        commit(run);
        bus.emit('ability:window', { who: p, ab, slot, state: 'open', dur, reason: c.watch, run, ...mark(run) });
        // (the press's answer: held in the window - the same event a buffered press gets)
        bus.emit('ability:buffer', { who: p, ab, slot, state: 'window', reason: c.watch, text: refusalText(c.watch), cond: 'window', life: dur });
        return { ok: true, run, window: true };
      }
      // (request 14 F-G: a harmless engine move still playing - a fake, a jab, a reach's recovery, a pass's follow-
      // through - is cut: the ability takes the body; moveBusy() refused the moves that own it)
      if (p.move && !p.move.dribble) cutMove(p);
      try { ab.start?.(run.ctx); } catch (e) { layer.report(e, `${ab.id} start`); }
      bus.emit('ability:start', { who: p, ab, slot, target: c.target, run, ...mark(run) });
      // (styles4-p3: a listener may call the run off at its start - REFEREE's Technical: nothing is entered or spent)
      if (run.done) return { ok: false, reason: 'cancelled', run };
      enterPhase(run, 0);
      return { ok: true, run };
  }

  Object.assign(rt, {
    // one substep for every athlete: runs, follow-up and override windows, cooldowns, refusal locks, the press buffer
    step(h) {
      for (const rec of layer.recs()) {
        const p = rec.p;
        // (anime-34: p's own clock - play/time.js sets layer.timeScale; 1 for everyone without a time entry)
        const ts = layer.timeScale, hA = ts ? h * ts(p, 'abilities') : h, hC = ts ? h * ts(p, 'cooldowns') : h;
        if (rec.runs.length && hA > 0) {
          for (const run of [...rec.runs]) stepRun(run, hA);
          rec.runs = rec.runs.filter((r) => !r.done);
        }
        for (const slot of SLOTS) {
          const S = rec.slots[slot];
          if (S.rejectT > 0) S.rejectT = Math.max(0, S.rejectT - h);
          // (a window doesn't run out under the run that is using it: a follow-up / override consumed at the commit)
          if (S.followup && !pending(rec, 'followupRef', S.followup)) { S.followup.left -= hA; if (S.followup.left <= 1e-9) expireFollowup(p, rec, slot, 'time'); }
          if (S.override && !pending(rec, 'overrideRef', S.override)) { S.override.left -= hA; if (S.override.left <= 1e-9) endOverride(p, rec, slot, 'time'); }
        }
        for (const [id, st] of rec.abil) {
          if (st.charges < st.chargesMax) {
            st.cd -= hC;
            if (st.cd <= 1e-9) { st.charges++; st.cd = st.charges < st.chargesMax ? st.cdMax : 0; }
          }
        }
        if (rec.abBuf) { try { stepBuffer(p, rec); } catch (e) { layer.report(e, 'ability buffer'); try { dropBuffer(p, rec, 'error'); } catch { rec.abBuf = null; } } }
        if (rec.suppressed?.size) expireSuppressions(p, rec);
      }
    },

    resetCooldown(p, id, emit = true) {
      const rec = p.anime, st = rec?.abil.get(cooldownKey(id));
      if (!st) return false;
      st.cd = 0; st.charges = st.chargesMax;
      if (emit) bus.emit('cooldown:reset', { who: p, ab: getAbility(id) });
      return true;
    },
    // put ability id on cooldown for s seconds now (a chain's end, a copy restored, a reaction, a punishment)
    startCooldown(p, id, s, emit = true) {
      const ab = getAbility(id); if (!ab || !p?.anime) return false;
      const st = rt.stateOf(p, ab);
      st.cdMax = Math.max(0, +s || 0);
      if (st.cdMax <= 0) { st.charges = st.chargesMax; st.cd = 0; }
      // (ready: one charge spent, the timer starts; already cooling: the timer is raised to s if shorter, nothing more spent)
      else if (st.charges >= st.chargesMax) { st.cd = st.cdMax; st.charges = Math.max(0, st.charges - 1); }
      else st.cd = Math.max(st.cd, st.cdMax);
      if (emit) bus.emit('cooldown:start', { who: p, ab, dur: st.cdMax });
      return true;
    },
    resetAllCooldowns(p, emit = true) { for (const id of [...(p.anime?.abil.keys() || [])]) rt.resetCooldown(p, id, emit); },
    refreshUses(p, ids) { for (const id of ids) { const ab = getAbility(id); if (!ab) continue; const st = rt.stateOf(p, ab); st.uses = st.usesMax; } },

    // ------------------------------------------------------------ suppression (directive 10 §9.5; styles3-core.md §2)
    // one ability of victim refused 'stolen' for dur s. opts: { by (athlete), source (ability id), dur, scope:
    // 'ability' | 'chain' | 'slot' }. -> the entry (a copy) | null
    suppress(victim, abilityId, opts = {}) {
      const rec = victim?.anime, ab = getAbility(abilityId);
      if (!rec || rec.layer !== layer || !ab) return null;
      const now = layer.now(), dur = Math.max(0, +(opts.dur ?? 10) || 0), scope = opts.scope || 'ability';
      const by = opts.by || null, byKey = by?.anime?.key ?? by?.name ?? null, source = opts.source || null;
      rec.suppressed ||= new Map();
      const live = allEntries(rec).filter((e) => coversAbility(e, ab.id));
      const chainT0 = live.length ? Math.min(...live.map((e) => e.chainT0)) : now;
      const cap = chainT0 + SUPPRESS.maxChain;
      let list = rec.suppressed.get(ab.id);
      if (!list) rec.suppressed.set(ab.id, (list = []));
      let e = list.find((x) => x.byKey === byKey && x.source === source);
      const until = Math.min(cap, now + dur);
      if (e) { e.until = Math.max(e.until, until); e.scope = scope; }
      else {
        let slot = null;
        if (scope === 'slot') for (const s of SLOTS) { const ent = rec.awaken?.active && rec.awaken.slots?.[s] ? rec.awaken.slots[s] : rec.slotMap?.[s]; if (entryIds(ent).includes(ab.id) || rt.current(victim, s) === ab.id) { slot = s; break; } }
        e = { id: `sup#${++supSeq}`, abilityId: ab.id, by, byKey, source, t0: now, until, scope, slot, chainT0, chain: STAGE_OF.get(ab.id)?.chain.id ?? null };
        list.push(e);
      }
      bus.emit('ability:suppress', { who: victim, ab, by, source, until: e.until, scope, entry: { ...e } });
      return { ...e };
    },
    unsuppress(victim, abilityId = null, { by = null, source = null, why = 'restored' } = {}) {
      const rec = victim?.anime; if (!rec?.suppressed?.size) return 0;
      return dropSuppressions(victim, rec, (e) => (!abilityId || e.abilityId === abilityId) && (!by || e.by === by) && (!source || e.source === source), why);
    },
    clearSuppressions({ by = null, source = null } = {}, why = 'cleared') {
      let n = 0;
      for (const r of layer.recs()) if (r.suppressed?.size) n += dropSuppressions(r.p, r, (e) => (!by || e.by === by) && (!source || e.source === source), why);
      return n;
    },
    // is victim's ability id suppressed now (optionally as held in slot)? -> { by, byKey, source, left, until, scope, entries } | null
    suppressedOf(victim, abilityId, slot = null) {
      const rec = victim?.anime; if (!rec?.suppressed?.size) return null;
      const now = layer.now(), es = allEntries(rec).filter((e) => e.until > now + 1e-9 && (coversAbility(e, abilityId) || (e.scope === 'slot' && slot && e.slot === slot)));
      if (!es.length) return null;
      const top = es.reduce((a, b) => (b.until > a.until ? b : a));
      return { by: top.by, byKey: top.byKey, source: top.source, left: top.until - now, until: top.until, scope: top.scope, entries: es.map((e) => ({ ...e })) };
    },
    suppressions(victim) { const rec = victim?.anime; return rec?.suppressed?.size ? allEntries(rec).map((e) => ({ ...e, left: e.until - layer.now() })) : []; },
    // p's live borrowed / stolen instance of abilityId (a slot's override or follow-up) -> its borrowed record | null
    instanceOf(p, abilityId) {
      const rec = p?.anime; if (!rec) return null;
      for (const s of SLOTS) { const S = rec.slots[s]; for (const x of [S.followup, S.override]) if (x?.borrowed && (x.id === abilityId || x.borrowed.originId === abilityId)) return { ...x.borrowed, slot: s }; }
      return null;
    },
    // follow-ups and overrides out (an Awakening's start / end passes why 'awaken' / 'awaken end': what was unlocked
    // or overridden with keepOnAwaken stays)
    expireFollowups(p, why = 'expired') {
      const rec = p.anime, aw = AWAKEN_WHY.has(why);
      for (const slot of SLOTS) {
        const S = rec.slots[slot];
        if (S.followup && !(aw && S.followup.keepOnAwaken)) expireFollowup(p, rec, slot, why);
        if (aw && S.override && !S.override.keepOnAwaken) endOverride(p, rec, slot, why);
      }
    },
    // end every run of an athlete now (a reset, a style change): no resolution, cleanups run
    endAll(p, why = 'reset') { const rec = p.anime; for (const run of [...rec.runs]) endRun(run, why); rec.runs = []; },
    // everything temporary on the slots (overrides, chains, follow-ups) gone at once, quietly (equip / unequip / reset)
    clearSlots(p) { const rec = p.anime; if (!rec) return; for (const s of SLOTS) { const S = rec.slots[s]; if (S.override) endOverride(p, rec, s, 'reset', true); S.followup = null; } rec.chains = new Map(); rec.abBuf = null; },
    // directive 10 (A07): end a run from outside (a reaction's finish ends the partner's Sprint): its cancel(ctx, why) runs
    cancelRun(run, why = 'cancelled') { if (!run || run.done) return false; cancelRun(run, why); return true; },
    running(p) { return (p.anime?.runs || []).filter((r) => !r.done); },
    // slot-agnostic: if fromAb is running on p as a borrowed instance in another slot, the follow-up goes to THAT slot
    // (SNIPER's hard-coded 'a2' and the like), and the borrow's followups policy decides whether it comes at all
    unlockFollowup(p, slot, fromAb, id, window, opts = {}) {
      const rec = p.anime;
      const brun = fromAb && rec.runs.find((r) => !r.done && r.ab.id === fromAb.id && r.borrowed);
      let meta = { ...opts };
      if (brun) {
        if (!followupAllowed(brun.borrowed.followups, id)) { bus.emit('followup:withheld', { who: p, ab: getAbility(id), from: fromAb, slot: brun.slot, borrowed: brun.borrowed, origin: brun.borrowed.origin }); return false; }
        slot = brun.slot; meta.borrowed = { ...brun.borrowed, id };
      }
      return unlockFollowup(p, rec, slot, fromAb, id, window, meta);
    },

    // ------------------------------------------------------------ overrides (temporary slot replacement)
    // opts: { window = Infinity, uses = 1, consumeAt = 'commit' | 'activate' | 'end' | 'never', keepOnAwaken = true,
    //         requires (a partial requires for this instance), borrowed, group, tag, from, onEnd(why) }
    // -> the override record (rec.slots[slot].override) or null. A new override on the slot ends the old ('replaced').
    override(p, slot, id, opts = {}) {
      const rec = p?.anime;
      if (!rec || rec.layer !== layer || !rec.slots[slot]) return null;
      const ab = getAbility(id);
      if (!ab) { layer.report(new Error(`override: ${id} is not registered`), 'override'); return null; }
      const S = rec.slots[slot];
      if (S.override) endOverride(p, rec, slot, 'replaced');
      const w = opts.window ?? Infinity;
      const O = {
        seq: ++overrideSeq, id, name: ab.name, slot, left: w, windowMax: w, uses: opts.uses ?? 1, consumeAt: opts.consumeAt || 'commit',
        keepOnAwaken: opts.keepOnAwaken !== false, requires: opts.requires || null, borrowed: opts.borrowed || null, group: opts.group || null,
        tag: opts.tag || null, from: opts.from || null, onEnd: opts.onEnd || null, t0: layer.now(),
      };
      S.override = O;
      bus.emit('override:start', { who: p, ab, slot, window: w, uses: O.uses, tag: O.tag, group: O.group, borrowed: O.borrowed, origin: O.borrowed?.origin ?? ab.style });
      return O;
    },
    endOverride(p, slot, why = 'ended') { const rec = p?.anime; if (!rec?.slots[slot]?.override) return false; endOverride(p, rec, slot, why); return true; },
    overrideOf(p, slot) { const O = p?.anime?.slots?.[slot]?.override; return O ? { ...O } : null; },
    // slot conversion: several slots overridden as one group (Ultimate Pass: C/V -> Forced Shot / Ultimate Layup).
    // exclusive (default true): using one ends the others ('converted'). -> { group, slots, end(why) }
    convert(p, map, opts = {}) {
      const group = opts.group || `convert#${++overrideSeq}`, slots = [];
      for (const [slot, id] of Object.entries(map || {})) { const O = rt.override(p, slot, id, { ...opts, group, exclusive: undefined }); if (O) { O.exclusive = opts.exclusive !== false; slots.push(slot); } }
      return { group, slots, end: (why = 'ended') => { for (const s of slots) { const O = p.anime?.slots[s]?.override; if (O && O.group === group) endOverride(p, p.anime, s, why); } } };
    },

    // ------------------------------------------------------------ borrowing (an independent instance on p)
    // borrow(p, abilityId, { slot, from, by, origin, window, uses, consumeAt, cooldown, followups, requires,
    //                        keepState, force, tag, onEnd }) -> { ok, reason, override }
    //   from: the athlete it was copied from (presentation only: nothing of his is read or changed)
    //   by: the borrowing ability's id (Copy...) for the recursion guard and the marker
    //   cooldown: the instance's own cooldown (default: the def's); keepState: keep p's old record of this id (default:
    //   a fresh instance - ready, full charges)
    //   followups: override the copy metadata's policy ('none' | 'own' | [ids])
    borrow(p, abilityId, opts = {}) {
      const rec = p?.anime;
      if (!rec || rec.layer !== layer || !rec.style) return { ok: false, reason: 'no style' };
      const slot = opts.slot || 'a1';
      if (!rec.slots[slot]) return { ok: false, reason: 'no slot' };
      const ab = getAbility(abilityId);
      if (!ab) return { ok: false, reason: 'unknown' };
      const why = opts.force ? null : canCopy(abilityId, { by: opts.by || null });
      if (why) return { ok: false, reason: why };
      // (directive 10: a copy is never taken from someone's stolen instance - the lineage would chain)
      if (!opts.allowStolen && opts.from && opts.from !== p && rt.instanceOf(opts.from, ab.id)?.acquiredBy === 'steal') return { ok: false, reason: 'stolen instance' };
      const info = copyInfo(ab);
      const borrowed = {
        id: ab.id, origin: opts.origin || ab.style, from: opts.from || null, by: opts.by || null, key: `borrow#${++overrideSeq}`,
        followups: opts.followups ?? info.followups, t0: layer.now(),
        // directive 10 lineage: how it was acquired, the original def id, from whom (key)
        acquiredBy: opts.acquiredBy || 'copy', originId: ab.id, fromKey: opts.from?.anime?.key ?? opts.from?.name ?? null,
      };
      if (!opts.keepState) rec.abil.delete(cooldownKey(ab.id));
      const st = rt.stateOf(p, ab);
      if (opts.cooldown != null) { st.cdOverride = opts.cooldown; st.cdMax = opts.cooldown; }
      const requires = opts.requires || info.requires ? { ...(info.requires || {}), ...(opts.requires || {}) } : null;
      const O = rt.override(p, slot, ab.id, { window: opts.window ?? Infinity, uses: opts.uses ?? 1, consumeAt: opts.consumeAt || 'commit', keepOnAwaken: opts.keepOnAwaken !== false, requires, borrowed, tag: opts.tag || 'borrow', onEnd: opts.onEnd || null });
      if (!O) return { ok: false, reason: 'refused' };
      bus.emit('borrow:start', { who: p, ab, slot, borrowed, origin: borrowed.origin, from: borrowed.from });
      return { ok: true, reason: null, override: O, borrowed };
    },
    chainState(p, chainId) { const c = p?.anime?.chains?.get(chainId); return c ? { ...c } : null; },
    endChain(p, chainId, why = 'ended') { const rec = p?.anime, c = rec?.chains?.get(chainId); if (!c) return false; endChain(p, rec, CHAINS.get(chainId), why); return true; },
  });

  // ---------------------------------------------------------------- internals
  const pending = (rec, key, ref) => rec.runs.some((r) => !r.done && !r.committed && r[key] === ref);
  let supSeq = 0;
  function groupState(rec, G) {
    rec.useGroups ||= new Map();
    let s = rec.useGroups.get(G.id);
    if (!s) rec.useGroups.set(G.id, (s = { left: G.uses, max: G.uses }));
    return s;
  }
  function changeUses(p, groupId, d, why) {
    const G = getUseGroup(groupId), rec = p?.anime;
    if (!G || !rec || rec.layer !== layer) return null;
    const s = groupState(rec, G), was = s.left;
    s.left = Math.max(0, Math.min(s.max, s.left + d));
    if (s.left !== was) bus.emit(`uses:${why}`, { who: p, group: G.id, left: s.left, max: s.max });
    return { left: s.left, max: s.max };
  }
  // suppression internals
  const allEntries = (rec) => { const out = []; for (const l of rec.suppressed?.values() || []) out.push(...l); return out; };
  const coversAbility = (e, id) => e.abilityId === id || (e.scope === 'chain' && e.chain && STAGE_OF.get(id)?.chain.id === e.chain);
  function suppressedNow(p, rec, ab, slot) {
    if (!rec.suppressed?.size) return false;
    const now = layer.now();
    for (const l of rec.suppressed.values()) for (const e of l) {
      if (e.until <= now + 1e-9) continue;
      if (coversAbility(e, ab.id) || (e.scope === 'slot' && slot && e.slot === slot)) return true;
    }
    return false;
  }
  function dropSuppressions(p, rec, match, why) {
    let n = 0;
    for (const [id, l] of [...rec.suppressed]) {
      const keep = [];
      for (const e of l) {
        if (!match(e)) { keep.push(e); continue; }
        n++;
        bus.emit('ability:restore', { who: p, ab: getAbility(e.abilityId), by: e.by, source: e.source, why, entry: { ...e } });
      }
      if (keep.length) rec.suppressed.set(id, keep); else rec.suppressed.delete(id);
    }
    return n;
  }
  function expireSuppressions(p, rec) { const now = layer.now(); dropSuppressions(p, rec, (e) => e.until <= now + 1e-9, 'time'); }
  // the requires a run is checked against: the def's, with a borrowed / overridden instance's partial on top
  function reqOf(ab, S) {
    const O = !S?.followup && S?.override && S.override.id === ab.id ? S.override : null;
    return O?.requires ? { ...ab.requires, ...O.requires } : ab.requires;
  }
  function gateReason(p, rec, ab, st, req = ab.requires, slot = null, borrowed = null) {
    if (layer.frozen) return 'wait';
    const S = layer.status;
    if (S.hasFlag(p, 'stunned') || S.hasFlag(p, 'frozen')) return 'stunned';
    if (S.hasFlag(p, 'fallen') || p.down) return 'down';
    if (S.hasFlag(p, 'noAbilities')) return 'sealed';
    // (directive 10: this one ability taken away for a while - a Pillage on its owner)
    if (rec.suppressed?.size && suppressedNow(p, rec, ab, slot)) return 'stolen';
    // (a run in its cosmetic tail - def.freeFrom, ctx.free() - no longer holds the athlete)
    if (rec.runs.some((r) => !r.done && !r.ab.overlap && !r.free)) return 'busy';
    if (st.uses <= 0) return 'used';
    if (!borrowed) { const G = useGroupOf(ab.id); if (G && groupState(rec, G).left <= 0) return 'used'; }
    if (st.charges <= 0) return 'cooldown';
    return checkRequires(req, p, layer);
  }
  function cooldownOf(ab, p, st) { if (st?.cdOverride != null) return st.cdOverride; return typeof ab.cooldown === 'function' ? ab.cooldown(p) : ab.cooldown || 0; }

  function makeCtx(run) {
    const { p, ab } = run;
    const borrowed = run.borrowed || null;
    const ctx = {
      p, ab, run, slot: run.slot, target: run.target, data: run.data, intent: run.intent,
      // directive 08: a borrowed instance knows it is one (and whose it is); origin is the Style the def belongs to
      borrowed, origin: borrowed?.origin ?? ab.style,
      // is the ORIGIN Style's Awakening on for this run? (a borrowed run: never - the borrower's Awakening is not the
      // origin's; use this instead of p.anime.awaken.active in abilities that may be copied)
      get originAwake() { return !borrowed && !!p.anime?.awaken?.active; },
      get t() { return run.t; }, get phaseT() { return run.phaseT; }, get phase() { return ab.phases[run.phaseIdx]?.[0] ?? null; },
      get phaseDur() { return ab.phases[run.phaseIdx]?.[1] ?? 0; },
      // end the current phase on this step (the run moves on at its next tick, resolving first if this is the resolve phase)
      next() { run.phaseT = Math.max(run.phaseT, ab.phases[run.phaseIdx]?.[1] ?? 0); },
      // the gameplay part is over: what is left (a plant, a trail, an aura fading) no longer blocks other abilities
      free() { if (!run.free) { run.free = true; bus.emit('ability:free', { who: p, ab, slot: run.slot, phase: ab.phases[run.phaseIdx]?.[0] ?? null, run }); } },
      world: layer.world, engine: layer.engine, bus, layer, status: layer.status,
      // (keyed by the athlete running it: a borrowed instance draws from the borrower's stream, never the origin's)
      get rng() { return layer.rng.for(p, ab.id); },
      rngFor: (key) => layer.rng.for(p, key),
      onEnd(fn) { run.cleanups.push(fn); },
      emit(type, payload = {}) { return bus.emit(type, { who: p, ab, ...(borrowed ? { borrowed, origin: borrowed.origin } : {}), ...payload }); },
      // a status on someone, sourced from this ability (ends with it when the status says endWith: true)
      apply(q, def) { const s = layer.status.apply(q, { source: ab.id, by: p, ...def }); if (s && def.endWith) run.cleanups.push(() => layer.status.remove(q, s.id, 'ability end')); return s; },
      fail(reason) { return { ok: false, reason }; },
      // request 14 F-C: a move that ran (it resolved ok) but met nobody to act on - the whiff policy applies once, as a
      // failed resolve's would ('ability:fail' with open: true; the slot says so)
      whiff(reason = 'nobody met') {
        if (run.whiffed) return false;
        run.whiffed = true;
        whiff(p, ab);
        const S = p.anime?.slots?.[run.slot];
        if (S) S.lastFail = { reason, text: refusalText(reason), cond: 'whiff', t: layer.now(), id: ab.id };
        bus.emit('ability:fail', { who: p, ab, slot: run.slot, reason, run, open: true, ...mark(run) });
        return true;
      },
    };
    return ctx;
  }

  function enterPhase(run, i) {
    run.phaseIdx = i;
    const name = run.ab.phases[i][0];
    bus.emit('ability:phase', { who: run.p, ab: run.ab, phase: name, slot: run.slot, run, ...mark(run) });
    if (!run.committed && name === run.ab.commitAt) commit(run);
    try { run.ab.enter?.[name]?.(run.ctx); } catch (e) { layer.report(e, `${run.ab.id} enter ${name}`); }
    if (run.ab.freeFrom === name && !run.done) run.ctx.free();
  }
  // a stale target replaced by a fresh one (def.target.reacquire): the same strategy and the run's own intent
  function reacquire(run) {
    const { p, ab } = run, s = ab.target;
    if (!s?.reacquire || !run.target) return false;
    const t = acquireFor(p, ab, run.intent);
    if (!t || revalidate(p, t, s, layer.engine)) return false;
    const old = run.target;
    run.target = t; run.ctx.target = t;
    bus.emit('ability:retarget', { who: p, ab, slot: run.slot, from: old.who || old.ball || null, to: t.who || t.ball || null, run });
    return true;
  }
  function commit(run) {
    run.committed = true;
    const { p, ab } = run, rec = p.anime;
    const st = rt.stateOf(p, ab);
    const C = STAGE_OF.get(ab.id);
    if (C && C.i === 0 && !(run.borrowed && run.borrowed.noChain)) {
      // a chain's first stage: the charge is spent when the chain ends (its cooldown), not now
      if (Number.isFinite(st.uses)) st.uses = Math.max(0, st.uses - 1);
      rec.chains ||= new Map();
      const old = rec.chains.get(C.chain.id);
      if (old) endChain(p, rec, C.chain, 'restarted');
      rec.chains.set(C.chain.id, { id: C.chain.id, stage: 0, slot: run.slot, t0: layer.now(), borrowed: run.borrowed || null });
      bus.emit('chain:start', { who: p, chain: C.chain.id, stage: 0, ab, slot: run.slot, ...mark(run) });
    } else {
      st.cdMax = cooldownOf(ab, p, st);
      if (st.charges >= st.chargesMax) st.cd = st.cdMax;
      st.charges = Math.max(0, st.charges - 1);
      if (Number.isFinite(st.uses)) st.uses = Math.max(0, st.uses - 1);
      if (st.cdMax <= 0) { st.charges = st.chargesMax; st.cd = 0; }
    }
    // a shared use counter (directive 10): spent at the commit of a spendOn member, never by a borrowed run
    const G = useGroupOf(ab.id);
    if (G && !run.borrowed && G.spend === 'commit' && G.spendOn.includes(ab.id)) changeUses(p, G.id, -1, 'spend');
    const S = rec.slots[run.slot];
    if (run.followupRef && S?.followup === run.followupRef) consumeFollowup(p, rec, run.slot, ab);
    if (run.overrideRef && run.overrideRef.consumeAt === 'commit' && S?.override === run.overrideRef) useOverride(p, rec, run.slot, run.overrideRef);
    bus.emit('ability:commit', { who: p, ab, slot: run.slot, run, ...mark(run) });
  }
  function cancelReason(run) {
    const { p, ab } = run, on = ab.cancelOn || [];
    if (on.includes('stun') && (layer.status.noControl(p) || p.down)) return 'stunned';
    if (on.includes('ballLost') && ab.requires.ball === 'own' && !p.ball) return 'ball lost';
    if (on.includes('dead') && !layer.engine.isLive()) return 'dead ball';
    if (on.includes('targetLost')) { const r = revalidate(p, run.target, ab.target, layer.engine); if (r && !reacquire(run)) return r; }
    if (ab.cancelIf) { const r = ab.cancelIf(run.ctx); if (r) return String(r); }
    return null;
  }
  // request 14 §16 F-D (def.window = { dur, reasons }): a reactive ability pressed before its trigger (no shot yet, no
  // miss, no pass) opens a window instead of being refused. The cost is paid as it opens (the commit); the run holds
  // nobody (free: move, dribble, use another ability); every substep the ability's own check() is asked again and the
  // first time it passes (and nothing else runs) the move starts exactly as a press at that moment would. A window
  // that ends with nothing to react to expires through the whiff rule ('ability:window' open / fired / expired).
  function stepWatch(run, h) {
    const { p, ab } = run, rec = p.anime, W = run.watch;
    run.t += h;
    if (layer.status.noControl(p) || p.down) { bus.emit('ability:window', { who: p, ab, slot: run.slot, state: 'expired', why: 'stunned', run, ...mark(run) }); run.ctx.whiff('window expired'); endRun(run, 'interrupted'); return; }
    let r = null;
    try { r = checkRequires(ab.requires, p, layer) || (ab.check ? ab.check(run.ctx) : null); } catch (e) { layer.report(e, `${ab.id} window check`); r = 'error'; }
    const other = rec.runs.some((x) => x !== run && !x.done && !x.ab.overlap && !x.free);
    if (!r && !other) {
      run.watch = null; run.watched = false; run.free = false; run.t = 0; run.phaseT = 0;
      if (p.move && !p.move.dribble) cutMove(p);
      try { ab.start?.(run.ctx); } catch (e) { layer.report(e, `${ab.id} start`); }
      bus.emit('ability:start', { who: p, ab, slot: run.slot, target: run.target, run, window: true, ...mark(run) });
      bus.emit('ability:window', { who: p, ab, slot: run.slot, state: 'fired', after: layer.now() - W.t0, run, ...mark(run) });
      if (!run.done) enterPhase(run, 0);
      return;
    }
    if (layer.now() >= W.until - 1e-9) {
      bus.emit('ability:window', { who: p, ab, slot: run.slot, state: 'expired', why: 'time', run, ...mark(run) });
      run.ctx.whiff('window expired');
      endRun(run, 'expired');
    }
  }
  function stepRun(run, h) {
    if (run.done) return;
    const { p, ab } = run;
    if (run.watch) { stepWatch(run, h); return; }
    if (!run.committed) {
      const why = cancelReason(run);
      if (why) { cancelRun(run, why); return; }
    } else if (ab.interruptible && (layer.status.noControl(p) || p.down)) {
      if (!run.resolved) finishResolve(run, { ok: false, reason: 'interrupted' });
      endRun(run, 'interrupted');
      return;
    }
    run.t += h; run.phaseT += h;
    try { ab.step?.(run.ctx, h); } catch (e) { layer.report(e, `${ab.id} step`); }
    if (run.done) return;
    for (let guard = 0; guard < 64; guard++) {
      const [name, dur] = ab.phases[run.phaseIdx];
      if (!run.resolved && name === ab.resolveAt.phase && run.phaseT >= ab.resolveAt.at * dur - 1e-9) resolve(run);
      if (run.done) return;
      if (run.phaseT < dur - 1e-9) return;
      run.phaseT -= dur;
      if (run.phaseIdx + 1 >= ab.phases.length) { if (!run.resolved && run.committed) resolve(run); endRun(run, 'done'); return; }
      enterPhase(run, run.phaseIdx + 1);
      if (run.done) return;
    }
  }
  function resolve(run) {
    if (run.resolved) return;
    const { p, ab } = run;
    let res;
    let stale = revalidate(p, run.target, ab.target, layer.engine);
    if (stale && reacquire(run)) stale = null;
    const lost = !!stale;
    stale = stale || (ab.requires.live && !layer.engine.isLive() ? 'dead ball' : null);
    if (stale) res = { ok: false, reason: stale, lost };
    else {
      try { res = ab.resolve ? ab.resolve(run.ctx) : { ok: true }; } catch (e) { layer.report(e, `${ab.id} resolve`); res = { ok: false, reason: 'error' }; }
    }
    if (res === undefined || res === null) res = { ok: true };
    else if (res === true || res === false) res = { ok: res };
    else if (typeof res === 'string') res = { ok: false, reason: res };
    finishResolve(run, res);
    if (res.end) endRun(run, 'resolved');
  }
  function finishResolve(run, res) {
    const { p, ab } = run, rec = p.anime;
    run.resolved = true; run.result = res;
    bus.emit('ability:resolve', { who: p, ab, slot: run.slot, ok: !!res.ok, result: res.result ?? null, target: run.target, run, ...mark(run) });
    if (!res.ok) {
      whiff(p, ab);
      // (request 14 n77: the target left before the move could act - it never really tried, so a limited use comes
      // back; a real miss keeps the def's whiff policy)
      const kept = targetLost(res) && refundUse(p, rec, ab, run);
      const text = refusalText(res.reason || 'missed') + (kept ? ' (use kept)' : '');
      rec.slots[run.slot] && (rec.slots[run.slot].lastFail = { reason: res.reason || 'missed', text, cond: 'whiff', t: layer.now(), id: ab.id });
      bus.emit('ability:fail', { who: p, ab, slot: run.slot, reason: res.reason || 'missed', run, ...(kept ? { useKept: true, text } : {}), ...mark(run) });
    }
    // a chain stage: the chain decides what comes next
    const C = STAGE_OF.get(ab.id);
    if (C && rec.chains?.has(C.chain.id) && !(run.borrowed && run.borrowed.noChain)) { chainStep(run, res, C); return; }
    let f = res.followup ?? (res.ok ? ab.followups?.ok : ab.followups?.fail);
    if (f && run.borrowed && !followupAllowed(run.borrowed.followups, f)) {
      bus.emit('followup:withheld', { who: p, ab: getAbility(f), from: ab, slot: run.slot, ...mark(run) });
      f = null;
    }
    if (f && rec.slots[run.slot]) unlockFollowup(p, rec, run.slot, ab, f, res.followupWindow ?? ab.followupWindow, run.borrowed ? { borrowed: { ...run.borrowed, id: f } } : {});
  }
  function chainStep(run, res, C) {
    const { p } = run, rec = p.anime, chain = C.chain, i = C.i, st = rec.chains.get(chain.id);
    if (!res.ok) return endChain(p, rec, chain, 'failed');
    if (i >= chain.stages.length - 1) return endChain(p, rec, chain, 'done');
    const next = chain.stages[i + 1];
    if (run.borrowed && !followupAllowed(run.borrowed.followups, next)) return endChain(p, rec, chain, 'borrowed');
    let why = null;
    try { why = chain.gate?.[next]?.(p, layer, run) || null; } catch (e) { layer.report(e, `${chain.id} gate`); why = 'error'; }
    if (why) { bus.emit('chain:gate', { who: p, chain: chain.id, stage: i + 1, ab: getAbility(next), reason: String(why) }); return endChain(p, rec, chain, 'gate'); }
    const w = Array.isArray(chain.window) ? chain.window[i] ?? chain.window[chain.window.length - 1] : typeof chain.window === 'function' ? chain.window(p, i) : chain.window;
    st.stage = i + 1; st.slot = run.slot;
    unlockFollowup(p, rec, run.slot, run.ab, next, w, { chain: chain.id, keepOnAwaken: true, consumeAt: 'commit', borrowed: run.borrowed ? { ...run.borrowed, id: next } : null });
    bus.emit('chain:stage', { who: p, chain: chain.id, stage: i + 1, ab: getAbility(next), slot: run.slot, window: w, ...mark(run) });
  }
  function endChain(p, rec, chain, why) {
    const st = rec.chains.get(chain.id);
    if (!st) return;
    rec.chains.delete(chain.id);
    // the next stage still waiting in the slot goes with it
    const S = rec.slots[st.slot];
    if (S?.followup?.chain === chain.id && why !== 'expired') { const f = S.followup; S.followup = null; bus.emit('followup:expire', { who: p, ab: getAbility(f.id), from: getAbility(f.from), slot: st.slot, why: 'chain ' + why }); }
    const cd = typeof chain.cooldown === 'function' ? chain.cooldown(p, why) : chain.cooldown;
    if (why !== 'reset') rt.startCooldown(p, chain.stages[0], cd, false);
    bus.emit('chain:end', { who: p, chain: chain.id, stage: st.stage, why, cooldown: cd, borrowed: st.borrowed });
  }
  // a resolve that failed because its target left (a stale target - targeting.js revalidate - that could not be
  // re-acquired, or a Style's resolve reporting { lost: true } / one of these reasons): not a miss
  function targetLost(res) { return !!res && (res.lost === true || LOST.has(res.reason)); }
  // give back the use a limited move spent at its commit (its own counter and its use group's), unless the whiff
  // policy already did ('refund'); -> true if a use came back
  function refundUse(p, rec, ab, run) {
    if ((ab.whiff ?? 'full') === 'refund' || run.borrowed) return false;
    const st = rt.stateOf(p, ab), G = useGroupOf(ab.id);
    let back = false;
    if (Number.isFinite(st.usesMax) && st.uses < st.usesMax) { st.uses = Math.min(st.usesMax, st.uses + 1); back = true; }
    if (G && G.spend === 'commit' && G.spendOn.includes(ab.id) && groupState(rec, G).left < groupState(rec, G).max) { changeUses(p, G.id, 1, 'refund'); back = true; }
    if (back) bus.emit('ability:refund', { who: p, ab, slot: run.slot, why: 'target lost', uses: st.uses, run, ...mark(run) });
    return back;
  }
  // what a whiffed resolve costs: 'full' (the cooldown runs), 'refund' (nothing), { cooldown: s } (a short one)
  function whiff(p, ab) {
    const st = rt.stateOf(p, ab), w = ab.whiff ?? 'full';
    if (w === 'refund') {
      st.charges = Math.min(st.chargesMax, st.charges + 1);
      if (Number.isFinite(st.usesMax)) st.uses = Math.min(st.usesMax, st.uses + 1);
      if (st.charges >= st.chargesMax) st.cd = 0;
    } else if (w && typeof w === 'object' && w.cooldown != null) {
      if (st.charges < st.chargesMax) st.cd = Math.min(st.cd, w.cooldown);
    }
  }
  function cancelRun(run, why) {
    if (run.done) return;
    try { run.ab.cancel?.(run.ctx, why); } catch (e) { layer.report(e, `${run.ab.id} cancel`); }
    bus.emit('ability:cancel', { who: run.p, ab: run.ab, slot: run.slot, why, run, ...mark(run) });
    endRun(run, 'cancel:' + why);
  }
  function endRun(run, why) {
    if (run.done) return;
    run.done = true;
    // (a reactive window that never fired: the Style's start never ran, so neither does its end)
    if (!run.watched) try { run.ab.end?.(run.ctx, why); } catch (e) { layer.report(e, `${run.ab.id} end`); }
    for (const fn of run.cleanups.splice(0).reverse()) { try { fn(why); } catch (e) { layer.report(e, `${run.ab.id} cleanup`); } }
    const rec = run.p.anime, S = rec?.slots?.[run.slot];
    if (run.committed && run.overrideRef && run.overrideRef.consumeAt === 'end' && S?.override === run.overrideRef) useOverride(run.p, rec, run.slot, run.overrideRef);
    bus.emit('ability:end', { who: run.p, ab: run.ab, slot: run.slot, why, run, ...mark(run) });
  }
  function unlockFollowup(p, rec, slot, fromAb, id, window, meta = {}) {
    const fab = getAbility(id);
    if (!fab) { layer.report(new Error(`follow-up ${id} is not registered`), fromAb?.id || 'followup'); return false; }
    const S = rec.slots[slot];
    if (S.followup) expireFollowup(p, rec, slot, 'replaced');
    const w = window ?? fab.followupWindow ?? FOLLOWUP_WINDOW;
    S.followup = {
      id, name: fab.name, left: w, windowMax: w, from: fromAb?.id ?? null,
      keepOnAwaken: meta.keepOnAwaken ?? !!fab.followupKeepOnAwaken, consumeAt: meta.consumeAt || fab.followupConsumeAt || 'activate',
      borrowed: meta.borrowed || null, chain: meta.chain || null,
    };
    bus.emit('followup:unlock', { who: p, ab: fab, from: fromAb, slot, window: w, borrowed: S.followup.borrowed, origin: S.followup.borrowed?.origin ?? fab.style, chain: S.followup.chain });
    return true;
  }
  function consumeFollowup(p, rec, slot, ab) {
    const S = rec.slots[slot], f = S.followup, from = getAbility(f.from);
    S.followup = null;
    bus.emit('followup:consume', { who: p, ab, from, slot, borrowed: f.borrowed, origin: f.borrowed?.origin ?? ab.style, chain: f.chain });
    for (const id of ab.resets || []) { if (!rec.abil.has(cooldownKey(id))) { const a = getAbility(id); if (a) rt.stateOf(p, a); } rt.resetCooldown(p, id); }
  }
  function expireFollowup(p, rec, slot, why) {
    const S = rec.slots[slot], f = S.followup;
    if (!f) return;
    S.followup = null;
    // (request 14 F-E: a window that ran out says so on the slot - "follow-up expired" - not a silent swap back)
    if (why === 'time') S.lastFail = { reason: 'followup expired', text: refusalText('followup expired'), cond: 'followup', t: layer.now(), id: f.id };
    bus.emit('followup:expire', { who: p, ab: getAbility(f.id), from: getAbility(f.from), slot, why, borrowed: f.borrowed, chain: f.chain });
    if (f.chain && rec.chains?.has(f.chain)) endChain(p, rec, CHAINS.get(f.chain), why === 'time' ? 'expired' : why === 'replaced' ? 'replaced' : 'expired');
  }
  // one use of an override spent; at 0 it ends ('used'), and an exclusive conversion ends its group ('converted')
  function useOverride(p, rec, slot, O) {
    O.uses = Math.max(0, (O.uses ?? 1) - 1);
    if (O.exclusive && O.group) for (const s of SLOTS) { const X = rec.slots[s].override; if (s !== slot && X && X.group === O.group) endOverride(p, rec, s, 'converted'); }
    if (O.uses <= 0) endOverride(p, rec, slot, 'used');
  }
  function endOverride(p, rec, slot, why, quiet = false) {
    const S = rec.slots[slot], O = S.override;
    if (!O) return;
    S.override = null;
    try { O.onEnd?.(why, O); } catch (e) { layer.report(e, `override ${O.id} onEnd`); }
    if (quiet) return;
    const ab = getAbility(O.id);
    bus.emit('override:end', { who: p, ab, slot, why, tag: O.tag, group: O.group, borrowed: O.borrowed });
    if (O.borrowed) bus.emit('borrow:end', { who: p, ab, slot, why, borrowed: O.borrowed, origin: O.borrowed.origin });
  }
  return rt;
}

// the athlete's layer, for code that only has the athlete
export function tryActivate(p, slot, intent) {
  const l = p?.anime?.layer;
  return l ? l.activate(p, slot, intent) : { ok: false, reason: 'no style' };
}
