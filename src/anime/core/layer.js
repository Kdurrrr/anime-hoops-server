// The Styles layer: everything in core/ put together and plugged into one world (CONTRACTS s.7).
//
//   const layer = createStylesLayer({ world, balls, hooks, getMatch, seed })
//     - pushes its world stage (run after the stages already there: put bodyContact and handContact in first):
//       per 1/120 s substep, before free balls move: engine (dashes, exact launches, timers) -> statuses -> ability
//       runs (phases, commits, resolutions, follow-up windows, cooldowns) -> Awakening / Zone timers and the trickle
//     - wraps world.events.push (chained): derives play events (score, three, assist, steal, block, rebound, stop)
//       from judged.made, catch, touch.kind and possession.why, fills the meters, ends statuses (endOn)
//     - hooks.inputs: the controller gate (gate.js); hooks.frame: frame bookkeeping
//   layer.equip(p, styleId, { zone, slots })      the Style on an athlete (its passive = mod 'anime.style')
//   layer.activate(p, slot, intent)               slot: a1 a2 a3 zone awaken -> { ok } | { ok: false, reason }
//   layer.check(p, slot, intent)                  the same validation without starting anything (for the AI)
//   layer.paused = () => bool                     while true (a cinematic), both refuse with reason 'cinematic'
//   layer.pausedLeft = () => s                    (request 14 F-F) the real seconds left of the pause: a press in its
//                                                 last CINE_TAIL s is held in the press buffer and fires after it
//   layer.state(p)                                what the HUD and the AI read (slots, meters, statuses)
//   layer.reset({ seed })                         a new game: nothing outlives it
//   layer.dev.force / refill / resetCooldowns     dev panel and tests (balance.js DEV.on must be true)
//   layer.bus, layer.engine, layer.status, layer.rng, layer.abilities, layer.meters
//   layer.visibility                              who can see whom (core/visibility.js; directive 08 §8.3)
//   layer.addGate(fn) -> off()                    fn(p, slot, intent) -> null | reason: refuses activate / check (a
//                                                 reserved athlete can't start unrelated abilities: play/reserve.js)
//   layer.dispose()                               unplug everything
// Directive 10 (A07; docs/anime/styles3-core.md):
//   layer.history                                 the per-athlete ability history (core/history.js)
//   layer.theft                                   stolen instances + suppression (core/theft.js)
//   layer.pick(p, k) / layer.onPick(fn) -> off    a digit 0-9 for the running ability that has def.pick(ctx, k)
//   layer.cleanupSource(p, why)                   lift what p placed on others (suppressions; 'source:cleanup' for
//                                                 the play layer's plans, links and mods)
//   state(p).slots[s]: suppressed, stolen, usesLeft, usesMax, useGroup, timers; state(p).suppressed
// Directive 11 (W4; docs/anime/zones.md):
//   layer.equip(p, styleId, { zone })             any allowed Zone with any Style, as asked (rec.zoneRefused if not)
//   layer.setZone(p, zoneId)                      the Zone alone: an active one ends ('switch'), its traces go
//   unequip / a switch                            also clears what the old Zone left on others (sources under its id)
// anime-34 (docs/anime/styles4-core.md): layer.moveset (core/moveset.js: another Style's kit on p's slots for a while),
//   layer.timeScale(p, part) (set by play/time.js), layer.inputOverrides (play/reserve.js R.steer),
//   layer.visibility.effect (observer-only visual effects), state(p).moveset
import { createBus } from './bus.js';
import { createRngBank } from './rng.js';
import { createStatuses } from './status.js';
import { createAbilities, getAbility, entryIds, SLOTS, useGroupOf, SUPPRESS, refusalText, CINE_TAIL } from './ability.js';
import { createVisibility } from './visibility.js';
import { getStyle, getZone, applyPassive, STYLE_MOD, zoneAllowed } from './style.js';
import { createHistory } from './history.js';
import { createTheft } from './theft.js';
import { createMoveset } from './moveset.js';
import { createMeters } from './meters.js';
import { createEngine, LIVE_PHASES } from './engine.js';
import { createGate } from './gate.js';
import { DEV } from '../balance.js';

const KNOCKED = new Set(['stripped', 'lost', 'stumble', 'reach', 'dropped']);
const TAKEN = new Set(['stripped', 'lost', 'stumble', 'reach', 'dropped', 'pass', 'toss', 'released']);
const DEAD = new Set(['dead', 'check', 'over']);

export function createStylesLayer({ world, balls = world.balls, hooks = null, getMatch = null, seed = 1 } = {}) {
  if (!world) throw new Error('createStylesLayer: a world is required');
  const layer = { world, balls, hooks, disposed: false, frozen: false, errors: [], version: 1 };
  const known = new Set();
  // sim time; inside the stage it is the END of the substep being run (world.time advances after the stages)
  let subT = 0;
  layer.now = () => world.time + subT;
  layer.bus = createBus(() => layer.now());
  layer.rng = createRngBank(seed);
  // (an id, or a slot entry: a context table resolves to its first id - meters.js reads Awakening slots through here)
  layer.abilityDef = (id) => getAbility(typeof id === 'string' ? id : entryIds(id)[0]);
  layer.report = (e, where = '') => {
    layer.errors.push({ error: e, where, t: world.time });
    if (layer.errors.length <= 5) (globalThis.console || {}).error?.(`[anime layer] ${where}`, e);
  };
  // the athlete's record (created on first sight)
  layer.rec = (p) => {
    let r = p.anime;
    if (!r || r.layer !== layer) {
      r = {
        layer, p, key: `${p.isPlayer ? 'you' : p.name || 'p'}@${Math.max(0, world.athletes.indexOf(p))}`,   // (a room has no isPlayer: net/room.js; the single-player page's streams stay as they were)
        style: null, slotMap: {}, zoneId: null, zoneRefused: null, slots: {}, abil: new Map(), runs: [], statuses: [], statusSig: '', statusRebuilds: 0, lastAffected: null,
        chains: new Map(), history: [], suppressed: new Map(), useGroups: new Map(),
      };
      for (const s of SLOTS) r.slots[s] = { name: s, followup: null, override: null, lastFail: null, rejectT: 0 };
      p.anime = r;
      layer.meters?.init(r);
      known.add(r);
    }
    return r;
  };
  layer.recs = () => { const out = []; for (const p of world.athletes) if (p.anime?.layer === layer) out.push(p.anime); return out; };

  layer.status = createStatuses(layer);
  layer.engine = createEngine({ world, balls, getMatch, layer });
  layer.abilities = createAbilities(layer);
  layer.meters = createMeters(layer);
  layer.gate = createGate(layer);
  layer.visibility = createVisibility(layer);
  layer.history = createHistory(layer);
  layer.theft = createTheft(layer);
  layer.moveset = createMoveset(layer);       // anime-34: runtime movesets (Chrollo; docs/anime/styles4-core.md §11)
  const gates = [];
  layer.addGate = (fn) => { gates.push(fn); return () => { const i = gates.indexOf(fn); if (i >= 0) gates.splice(i, 1); }; };
  const gated = (p, slot, intent) => {
    for (const g of gates) { let r = null; try { r = g(p, slot, intent); } catch (e) { layer.report(e, 'gate'); } if (r) return String(r); }
    return null;
  };
  layer.onControl = (p) => { if (!layer.disposed && p.anime?.layer === layer) layer.gate.one(p); };
  layer.onFlags = () => { if (!layer.disposed) layer.engine.syncFlags(); };
  // main.js sets this while a cinematic plays (layer.paused = () => anim.cinePlaying()): every press is refused
  layer.paused = () => false;
  layer.pausedLeft = () => Infinity;          // (unknown: no press is held through the pause)
  const pausedNow = () => { try { return !!layer.paused?.(); } catch (e) { layer.report(e, 'paused'); return false; } };
  const pausedLeftNow = () => { try { const v = +layer.pausedLeft?.(); return Number.isFinite(v) ? Math.max(0, v) : Infinity; } catch (e) { layer.report(e, 'pausedLeft'); return Infinity; } };
  // does this press want the press buffer (the human's: intent.buffer, or the athlete's own setting)?
  const wantsBuffer = (p, intent) => intent?.buffer === true || (typeof intent?.buffer === 'number' && intent.buffer > 0) || (intent?.buffer !== false && p?.anime?.abBufLife > 0);
  const E = layer.engine, bus = layer.bus;

  // ---------------------------------------------------------------- the stage (every substep)
  layer.stage = (w, h) => {
    if (w !== world || layer.disposed) return;
    subT = h;
    try {
      E.step(h);
      layer.status.step(h);
      layer.abilities.step(h);
      layer.meters.step(h);
      layer.visibility.step(h);
      layer.moveset.step(h);
    } finally { subT = 0; }
  };
  world.stages.push(layer.stage);

  // ---------------------------------------------------------------- world events -> play events
  let ctrlTeam = null, lastPass = null, prevPhase = null;
  const oneOnOne = () => { const m = E.match; return !!m && 'opponent' in m && !!m.poss; };
  function play(kind, who, info = {}) {
    if (!who) return;
    if (who.anime?.layer === layer) layer.meters.gain(who, kind);
    bus.emit(`play:${kind}`, { who, ...info });
  }
  function onWorldEvent(e) {
    switch (e.k) {
      case 'judged': {
        if (!e.made) break;
        const by = e.by || e.rec?.by, pts = e.rec?.pts ?? 2;
        play('score', by, { pts, rec: e.rec });
        if (pts === 3) play('three', by, { pts });
        if (lastPass && lastPass.receiver === by && lastPass.passer !== by && world.time - lastPass.t < 6) play('assist', lastPass.passer, { scorer: by });
        lastPass = null;
        layer.status.trigger('score', by);
        break;
      }
      case 'catch': {
        const p = e.p, fb = e.from || {}, team = E.teamOf(p);
        if (fb.shot && !fb.shot.scored) {
          const off = E.sameTeam(p, fb.shot.by || fb.by);
          play('rebound', p, { offensive: off });
          if (!off) play('stop', p, { how: 'rebound' });
        } else if (!layer.playMeters && !oneOnOne() && fb.by && fb.by !== p && !E.sameTeam(p, fb.by) && TAKEN.has(fb.why) && LIVE_PHASES.has(E.phase())) {
          play('steal', p, { victim: fb.by }); play('stop', p, { how: 'steal' });
        }
        if (ctrlTeam !== null && team !== ctrlTeam) { lastPass = null; layer.status.trigger('possession'); }
        ctrlTeam = team;
        if (fb.why === 'pass' && fb.by && fb.by !== p && E.sameTeam(fb.by, p)) lastPass = { passer: fb.by, receiver: p, t: world.time };
        break;
      }
      case 'free':
        if (KNOCKED.has(e.why)) layer.status.trigger('ballLost', e.by);
        if (e.why === 'shot') layer.status.trigger('shot', e.by);
        if (e.why === 'pass' && E.passInput(e.by)) bus.emit('ball:release', { who: e.by, ball: e.b, kind: 'pass', exact: false });
        break;
      case 'touch':
        if (e.kind === 'block' && e.by && !layer.playMeters) {
          play('block', e.by, { shooter: e.b?.shot?.by || e.holder || null });
          bus.emit('ball:block', { who: e.by, ball: e.b, by: e.by, at: e.b ? { x: e.b.x, y: e.b.y, z: e.b.z } : null });
        }
        break;
      case 'possession':
        if (!layer.playMeters && oneOnOne() && e.why === 'steal' && e.off) { play('steal', e.off); play('stop', e.off, { how: 'steal' }); }
        break;
      default:
    }
  }
  const push0 = world.events.push;
  const pushWrap = function (...es) {
    const r = push0.apply(this, es);
    if (!layer.disposed) for (const e of es) { try { onWorldEvent(e); } catch (err) { layer.report(err, `world event ${e?.k}`); } }
    return r;
  };
  world.events.push = pushWrap;
  bus.on('ankle', (e) => { if (e.by && !layer.playMeters) layer.meters.gain(e.by, 'ankle'); });
  // the play layer (directive 07) reports its steals, blocks and ankle breaks through here instead
  layer.playEvent = (kind, who, info) => play(kind, who, info);

  // ---------------------------------------------------------------- hooks
  const onInputs = (w, sdt) => {
    if (layer.disposed) return;
    layer.frozen = !(sdt > 0);
    for (const p of world.athletes) if (p.anime?.layer !== layer) layer.rec(p);
    layer.gate.all();
  };
  let staleMoves = null;
  const onFrame = (dt, sdt) => {
    if (layer.disposed) return;
    E.frame();
    const ph = E.phase();
    if (ph !== prevPhase) { if (DEAD.has(ph) && prevPhase != null && !DEAD.has(prevPhase)) layer.status.trigger('dead'); prevPhase = ph; }
    // a ball-handling move left over INTO a dead ball is dropped (only the move that was running when the ball went
    // dead: the dead ball is carried, so it never advances, and the give-back pass queued behind it waits forever -
    // directive 08 QA: giant-emperor seed 952). Moves started during the dead ball (the give-back pass) are untouched.
    if (ph === 'dead') {
      if (!staleMoves) { staleMoves = new Set(); for (const p of world.athletes) if (p.move && !p.move.shot) staleMoves.add(p.move); }
      for (const p of world.athletes) if (p.ball && p.move && staleMoves.has(p.move)) { p.move = null; if (p.dr && p.dr.phase !== 'none') p.dr.phase = 'none'; }
    } else staleMoves = null;
  };
  if (hooks) { hooks.inputs?.push(onInputs); hooks.frame?.push(onFrame); }
  layer.inputsHook = onInputs; layer.frameHook = onFrame;
  // (compat: CONTRACTS s.11 has main.js hand over the frame's events; they already arrived through the push wrap)
  layer.readWorldEvents = () => 0;

  // ---------------------------------------------------------------- styles on athletes
  layer.equip = (p, styleId, opts = {}) => {
    const S = getStyle(styleId);
    if (!S) throw new Error(`unknown style '${styleId}'`);
    const rec = layer.rec(p);
    if (rec.style) layer.unequip(p);
    rec.moveset = null;
    rec.style = S;
    rec.slotMap = { ...(S.slots || {}), ...(opts.slots || {}) };
    // (directive 11: any allowed Zone goes with any Style, exactly as asked; only no Zone, or one that may not be worn,
    // falls back to the Style's first recommended Zone - and the refusal is kept: rec.zoneRefused)
    const asked = opts.zone || null, okZone = !!asked && zoneAllowed(asked, { allowHidden: !!opts.allowHidden });
    rec.zoneId = okZone ? asked : (S.zones || []).find((z) => zoneAllowed(z)) || null;
    rec.zoneRefused = asked && !okZone ? { zone: asked, why: getZone(asked) ? 'not available' : 'unknown zone' } : null;
    layer.abilities.clearSlots(p);
    rec.abil.clear();
    rec.history = []; rec.useGroups = new Map();
    for (const s of SLOTS) Object.assign(rec.slots[s], { followup: null, override: null, lastFail: null, rejectT: 0 });
    layer.meters.init(rec);
    applyPassive(p, S);
    layer.status.rebuild(p, true);
    layer.gate.one(p);
    bus.emit('style:equip', { who: p, style: S, zone: rec.zoneId });
    // (directive 10: a Style's own sim-side setup from the first tick, e.g. THIEF's pick handler; deterministic, runs on every replica)
    S.onEquip?.(p, layer);
    return rec;
  };
  layer.unequip = (p) => {
    const rec = p.anime;
    if (!rec || rec.layer !== layer || !rec.style) return false;
    layer.abilities.endAll(p, 'unequip');
    const oldZone = rec.zoneId;
    layer.meters.reset(p);
    layer.status.clear(p, null, 'unequip');
    dropZoneTraces(p, oldZone, 'unequip');
    p.ath?.removeMod(STYLE_MOD);
    const S = rec.style;
    layer.abilities.clearSlots(p);
    rec.style = null; rec.slotMap = {}; rec.zoneId = null; rec.abil.clear();
    rec.history = []; rec.useGroups = new Map();
    for (const s of SLOTS) Object.assign(rec.slots[s], { followup: null, override: null, lastFail: null, rejectT: 0 });
    // (directive 10: what this athlete took from others is given back; his own suppressions go with his Style)
    if (SUPPRESS.cleanup.unequip) layer.cleanupSource(p, 'unequip');
    if (rec.suppressed?.size) layer.abilities.unsuppress(p, null, { why: 'unequip' });
    bus.emit('style:unequip', { who: p, style: S });
    return true;
  };
  // directive 11: what p's old Zone left on others that outlives the Zone's own end (PHANTOM's Dime boost on the receiver
  // has a source of its own, 'phantom.dime.boost') goes with a switch: statuses by p whose source is the Zone or under it
  function dropZoneTraces(p, zoneId, why) {
    if (!zoneId) return 0;
    let n = 0;
    for (const r of layer.recs()) n += layer.status.clear(r.p, (s) => s.by === p && typeof s.source === 'string' && (s.source === zoneId || s.source.startsWith(zoneId + '.')), why) || 0;
    return n;
  }
  // directive 11: change only the Zone (the Style, its cooldowns and the Zone meter stay). A Zone that is on ends now
  // (its end, its statuses, its visuals: 'zone:off' why 'switch'); -> { ok, zone } | { ok: false, reason }
  layer.setZone = (p, zoneId, { allowHidden = false } = {}) => {
    const rec = p?.anime;
    if (!rec || rec.layer !== layer || !rec.style) return { ok: false, reason: 'no style' };
    const z = zoneId || null;
    if (z && !zoneAllowed(z, { allowHidden })) return { ok: false, reason: getZone(z) ? 'not available' : 'unknown zone' };
    const old = rec.zoneId;
    if (old === z) return { ok: true, zone: z, same: true };
    if (rec.zone?.active) layer.meters.endZone(p, 'switch');
    dropZoneTraces(p, old, 'zone switch');
    rec.zoneId = z; rec.zoneRefused = null;
    bus.emit('zone:equip', { who: p, zone: z, from: old });
    return { ok: true, zone: z };
  };
  // directive 10: everything p placed on others ends now (a leave, a disconnect, an unequip, the match end): his
  // suppressions are lifted at once, and 'source:cleanup' tells the play layer (plans, links, mods)
  layer.cleanupSource = (p, why = 'cleanup') => {
    if (!p) return 0;
    const n = layer.abilities.clearSuppressions({ by: p }, why);
    bus.emit('source:cleanup', { who: p, why, restored: n });
    return n;
  };
  // the pick channel (directive 10 §6 audit): a digit 0-9 goes to p's running ability whose def has pick(ctx, k)
  // (slot order), then to the registered handlers; -> { ok, reason }
  const pickers = [];
  layer.onPick = (fn) => { pickers.push(fn); return () => { const i = pickers.indexOf(fn); if (i >= 0) pickers.splice(i, 1); }; };
  layer.pick = (p, k) => {
    const rec = p?.anime;
    if (!rec || rec.layer !== layer || !Number.isInteger(k) || k < 0 || k > 9) return { ok: false, reason: 'no pick' };
    for (const run of rec.runs) {
      if (run.done || typeof run.ab.pick !== 'function') continue;
      let r = null;
      try { r = run.ab.pick(run.ctx, k); } catch (e) { layer.report(e, `${run.ab.id} pick`); }
      if (r !== false && r != null) { bus.emit('ability:pick', { who: p, ab: run.ab, k, run }); return typeof r === 'object' ? { ok: true, ...r } : { ok: true }; }
    }
    for (const fn of [...pickers]) { let r = null; try { r = fn(p, k); } catch (e) { layer.report(e, 'pick handler'); } if (r && r.ok !== false) return { ok: true, ...(typeof r === 'object' ? r : {}) }; }
    return { ok: false, reason: 'nothing to pick' };
  };
  layer.styleOf = (p) => (p?.anime?.layer === layer ? p.anime.style : null);

  // ---------------------------------------------------------------- using them (the human key and the AI alike)
  // a press while a cinematic pauses the game (request 14 F-F / s.17 "every press answers"): one in the last CINE_TAIL
  // s waits in the press buffer and fires when the pause ends (never past a cooldown: it goes through every gate then);
  // an earlier one is refused with its text on the slot ('in a cinematic') - never an action seconds later. left: the
  // seconds of the pause still to come (the page: layer.pausedLeft; a room: its hold's ticks - net/room.js, which
  // calls this on its hold ticks, where the sim does not step)
  layer.pausedPress = (p, slot, intent = {}, left = pausedLeftNow()) => {
    const text = refusalText('cinematic');
    if (SLOTS.includes(slot) && wantsBuffer(p, intent) && left <= CINE_TAIL + 1e-9 && layer.abilities.hold(p, slot, intent, 'cinematic')) return { ok: false, reason: 'cinematic', text, cond: 'gate', buffered: true };
    layer.abilities.refuseGate(p, slot, 'cinematic');
    return { ok: false, reason: 'cinematic', text, cond: 'gate' };
  };
  layer.activate = (p, slot, intent = {}) => {
    if (layer.disposed) return { ok: false, reason: 'off' };
    if (pausedNow()) return layer.pausedPress(p, slot, intent);
    const g = gates.length ? gated(p, slot, intent) : null;
    // (request 14 F-E: a gate's refusal carries its readable text and shows on the slot)
    if (g) { const r = layer.abilities.refuseGate(p, slot, g); return { ok: false, reason: g, text: r.text, cond: 'gate' }; }
    if (slot === 'zone') return layer.meters.zone(p);
    if (slot === 'awaken') return layer.meters.awaken(p);
    const r = layer.abilities.tryActivate(p, slot, intent);
    if (r.ok) return { ok: true, ab: r.run.ab };
    // (a refusal carries its readable text, the failed condition and whether the press is waiting in the buffer: A07)
    const out = { ok: false, reason: r.reason };
    if (r.text != null) out.text = r.text;
    if (r.cond != null) out.cond = r.cond;
    if (r.buffered) out.buffered = true;
    return out;
  };
  layer.check = (p, slot, intent = {}) => {
    if (layer.disposed) return { ok: false, reason: 'off' };
    if (pausedNow()) return { ok: false, reason: 'cinematic', text: refusalText('cinematic'), cond: 'gate' };
    const g = gates.length ? gated(p, slot, intent) : null;
    if (g) return { ok: false, reason: g, text: refusalText(g), cond: 'gate' };
    if (slot === 'zone') { const r = layer.meters.checkZone(p); return r ? { ok: false, reason: r } : { ok: true }; }
    if (slot === 'awaken') { const r = layer.meters.checkAwaken(p); return r ? { ok: false, reason: r } : { ok: true }; }
    const c = layer.abilities.check(p, slot, intent);
    return c.ok ? { ok: true, ab: c.ab, target: c.target } : { ok: false, reason: c.reason, ab: c.ab || null, text: refusalText(c.reason, c.st), cond: c.cond };
  };

  // ---------------------------------------------------------------- what the HUD / AI read
  layer.state = (p) => {
    const rec = p?.anime;
    if (!rec || rec.layer !== layer || !rec.style) return null;
    const S = rec.style, A = S.awakening, Z = getZone(rec.zoneId);
    const slots = {};
    for (const s of SLOTS) {
      const id = layer.abilities.current(p, s), ab = id ? getAbility(id) : null, S2 = rec.slots[s];
      if (!ab) { slots[s] = null; continue; }
      // (under a follow-up the slot shows what it returns to: the override, else the entry resolved for now)
      const baseId = S2.override ? S2.override.id : layer.abilities.base(p, s);
      const shown = S2.followup ? getAbility(baseId) || ab : ab, st = layer.abilities.stateOf(p, shown);
      const fu = S2.followup ? { id: S2.followup.id, name: ab.name, left: S2.followup.left, windowMax: S2.followup.windowMax, from: S2.followup.from, borrowed: S2.followup.borrowed || null, chain: S2.followup.chain || null } : null;
      const O = S2.override, ov = O ? { id: O.id, name: O.name, left: O.left, windowMax: O.windowMax, uses: O.uses, tag: O.tag, group: O.group, borrowed: O.borrowed || null } : null;
      const bw = S2.followup?.borrowed || O?.borrowed || null;
      const fst = fu ? layer.abilities.stateOf(p, ab) : st;
      // directive 10: a suppressed move, a stolen instance, shared uses, the timers
      const sup = layer.abilities.suppressedOf(p, ab.id, s), G = !bw ? useGroupOf(shown.id) : null, gs = G ? layer.abilities.useGroup(p, G.id) : null;
      slots[s] = {
        id: shown.id, name: shown.name, kind: shown.kind, icon: shown.icon || null,
        cd: Math.max(0, st.cd), cdMax: st.cdMax, charges: st.charges, chargesMax: st.chargesMax, uses: st.uses, usesMax: st.usesMax,
        ready: fu ? fst.charges > 0 && fst.uses > 0 : st.charges > 0 && st.uses > 0,
        followup: fu, window: fu ? fu.left : 0, override: ov,
        borrowed: bw ? { id: bw.id, origin: bw.origin, from: bw.from || null, by: bw.by || null } : null, origin: bw?.origin ?? shown.style,
        active: rec.runs.some((r) => !r.done && r.slot === s), lastFail: S2.lastFail,
        available: s !== 'a3' || !!(rec.awaken.active && rec.awaken.slots?.a3) || !!rec.slotMap.a3,
        suppressed: sup ? { by: sup.by?.name ?? null, byKey: sup.byKey, source: sup.source, left: sup.left, scope: sup.scope, origin: getAbility(sup.source)?.style ?? null } : null,
        stolen: bw && bw.acquiredBy === 'steal' ? { originId: bw.originId || bw.id, from: bw.fromKey ?? bw.from?.name ?? null, by: bw.by || null, origin: bw.origin } : null,
        usesLeft: gs ? Math.min(st.uses, gs.left) : st.uses, usesMax: gs ? gs.max : st.usesMax, useGroup: G ? G.id : null,
        timers: { followup: fu ? fu.left : 0, override: ov && Number.isFinite(ov.left) ? ov.left : 0, suppressed: sup ? sup.left : 0 },
      };
      if (bw) slots[s].borrowed.acquiredBy = bw.acquiredBy || 'copy';
    }
    return {
      style: { id: S.id, name: S.name, title: S.title, rarity: S.rarity, palette: S.palette },
      slots,
      awaken: A ? { value: rec.meter.awaken, ready: !rec.awaken.active && rec.meter.awaken >= 1, active: rec.awaken.active, left: rec.awaken.left, dur: rec.awaken.dur, name: A.name, cine: A.cine } : null,
      zone: Z ? { id: Z.id, name: Z.name, value: rec.meter.zone, ready: !rec.zone.active && rec.meter.zone >= 1, active: rec.zone.active, left: rec.zone.left, dur: rec.zone.dur, outcome: rec.zone.outcome, outcomeName: rec.zone.outcome != null ? Z.outcomeNames?.[rec.zone.outcome] ?? rec.zone.outcome : null } : null,
      statuses: layer.status.list(p),
      running: rec.runs.filter((r) => !r.done).map((r) => ({ id: r.ab.id, slot: r.slot, phase: r.ab.phases[r.phaseIdx]?.[0], t: r.t, committed: r.committed, resolved: r.resolved, borrowed: r.borrowed ? { id: r.borrowed.id, origin: r.borrowed.origin } : null })),
      chains: [...(rec.chains?.values() || [])].map((c) => ({ id: c.id, stage: c.stage, slot: c.slot })),
      flags: layer.status.flags(p),
      suppressed: layer.abilities.suppressions(p).map((e) => ({ id: e.abilityId, by: e.by?.name ?? null, source: e.source, left: e.left, scope: e.scope })),
      moveset: layer.moveset.of(p),
    };
  };

  // ---------------------------------------------------------------- a new game
  layer.reset = ({ seed: s } = {}) => {
    for (const rec of known) {
      const p = rec.p;
      if (p.anime !== rec) { known.delete(rec); continue; }
      layer.abilities.endAll(p, 'reset');
      layer.meters.reset(p);
      layer.abilities.clearSlots(p);
      rec.abil.clear();
      for (const sl of SLOTS) Object.assign(rec.slots[sl], { followup: null, override: null, lastFail: null, rejectT: 0 });
      layer.status.clear(p, null, 'reset');
      layer.status.rebuild(p, true);
      rec.lastAffected = null; rec.awakenData = null;
      rec.history = []; rec.suppressed = new Map(); rec.useGroups = new Map();
      if (!world.athletes.includes(p)) known.delete(rec);
    }
    E.reset();
    layer.visibility.reset();
    layer.rng.reset(s ?? layer.rng.seed);
    ctrlTeam = null; lastPass = null; prevPhase = null;
    bus.emit('layer:reset', { who: null });
  };
  layer.dispose = () => {
    if (layer.disposed) return;
    layer.reset();
    layer.disposed = true;
    const i = world.stages.indexOf(layer.stage); if (i >= 0) world.stages.splice(i, 1);
    if (hooks) for (const [k, f] of [['inputs', onInputs], ['frame', onFrame]]) { const j = hooks[k]?.indexOf(f) ?? -1; if (j >= 0) hooks[k].splice(j, 1); }
    if (world.events.push === pushWrap) world.events.push = push0;      // (else it stays, passing straight through)
    layer.moveset.dispose();
    E.dispose();
    for (const rec of known) { rec.p.ath?.removeMod(STYLE_MOD); if (rec.p.anime === rec) delete rec.p.anime; }
    known.clear();
  };

  // ---------------------------------------------------------------- dev (balance.js DEV.on)
  layer.dev = {
    get on() { return DEV.on; }, set on(v) { DEV.on = !!v; },
    force: (p, key, value) => layer.rng.force(p, key, value),
    refill: (p, which = 'both', v = 1) => {
      if (!DEV.on || !p?.anime?.style) return false;
      for (const w of which === 'both' ? ['awaken', 'zone'] : [which]) layer.meters.add(p, w, v - p.anime.meter[w]);
      return true;
    },
    resetCooldowns: (p) => { if (!DEV.on || !p?.anime) return false; layer.abilities.resetAllCooldowns(p); for (const s of SLOTS) p.anime.slots[s].rejectT = 0; return true; },
  };
  return layer;
}
