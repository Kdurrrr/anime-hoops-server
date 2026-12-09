// The Awakening and Zone meters and states (CONTRACTS s.6). Two meters per athlete, 0..1, separate systems:
// - Awakening fills from real play (score, three, assist, steal, block, rebound, stop, ankle), each kind with
//   diminishing returns inside balance.js METERS.window (no farming). Full + the Style's requirement -> the awaken key
//   ('awaken:start', with the Style's cine id: the cinematic player freezes the sim) and the awakened slots open for
//   awakening.dur s (balance AWAKEN.dur by default) or until every one-use awakened move is spent. Cooldowns reset
//   when you awaken (AWAKEN.resetCooldowns, from the wiki).
// - Zone fills more slowly (the same plays, smaller, plus a trickle while a game is live). Full -> the zone key turns
//   the equipped zone on for its duration; a zone with outcomes rolls ONCE at activation ('slot:roll') and keeps that
//   outcome (ctx.outcome) until it ends.
// Neither meter fills while its own state is on. Both may be on at once (their statuses stack only by family).
import { METERS, AWAKEN, ZONE } from '../balance.js';
import { getStyle, getZone } from './style.js';
import { entryIds } from './ability.js';
import { checkRequires, useGroupOf } from './ability.js';

export function createMeters(layer) {
  const bus = layer.bus;
  const M = {
    init(rec) {
      rec.meter = { awaken: 0, zone: 0, recent: { awaken: {}, zone: {} } };
      rec.awaken = { active: false, left: 0, dur: 0, id: null, slots: null, oneUse: [] };
      rec.zone = { active: false, left: 0, dur: 0, id: null, outcome: null, data: null, ctx: null };
    },
    // a play by p: both meters gain, each with its own diminishing returns
    gain(p, kind, scale = 1) {
      const rec = p?.anime; if (!rec || rec.layer !== layer || !rec.style) return 0;
      let got = 0;
      for (const which of ['awaken', 'zone']) {
        const base = METERS[which][kind];
        if (!base || rec[which].active) continue;
        // (Styles vol IV: an Awakening whose meter the Style fills itself - awakening.meter 'own', Izure's Instinct
        // chain - gains nothing from ordinary plays; the Style moves it through add)
        if (which === 'awaken' && rec.style.awakening?.meter === 'own') continue;
        const now = layer.now(), list = (rec.meter.recent[which][kind] ||= []);
        while (list.length && now - list[0] > METERS.window) list.shift();
        const amt = base * scale * Math.pow(METERS.diminish, list.length);
        list.push(now);
        got += M.add(p, which, amt);
      }
      return got;
    },
    // opts.force (directive 10: Devour's own gain while Devour is on): also while that state is active
    add(p, which, amt, opts = null) {
      const rec = p.anime, v0 = rec.meter[which];
      if (rec[which].active && !opts?.force) return 0;
      rec.meter[which] = Math.min(1, Math.max(0, v0 + amt));
      if (v0 < 1 && rec.meter[which] >= 1) bus.emit(`${which}:ready`, { who: p, style: rec.style, zone: which === 'zone' ? getZone(rec.zoneId) : undefined });
      if (opts?.force) bus.emit('meter:add', { who: p, which, amt: rec.meter[which] - v0, forced: true, by: opts.by || null, source: opts.source || null });
      return rec.meter[which] - v0;
    },
    // a bounded drain: never below 0 (an active state's meter is already 0); -> the amount taken (>= 0)
    drain(q, which, amt, { by = null, source = null } = {}) {
      const rec = q?.anime; if (!rec || rec.layer !== layer || !rec.style || !(amt > 0)) return 0;
      const v0 = rec.meter[which];
      rec.meter[which] = Math.max(0, v0 - amt);
      const got = v0 - rec.meter[which];
      if (got > 0) bus.emit('meter:drain', { who: q, which, amt: got, by, source });
      return got;
    },
    // every opponent of p in the game (world order) drained once -> { total, list: [{ who, amt }] }
    drainOpponents(p, which, amt, { by = p, source = null, filter = null } = {}) {
      const E = layer.engine, list = [];
      let total = 0;
      for (const q of E.opponentsOf(p)) {
        if (E.match && !E.inPlay(q)) continue;
        if (filter && !filter(q)) continue;
        const got = M.drain(q, which, amt, { by, source });
        list.push({ who: q, amt: got }); total += got;
      }
      return { total, list };
    },

    // ------------------------------------------------------------ the Awakening
    checkAwaken(p) {
      const rec = p?.anime;
      if (!rec || rec.layer !== layer || !rec.style) return 'no style';
      const A = rec.style.awakening;
      if (!A) return 'no awakening';
      if (rec.awaken.active) return 'awake';
      if (rec.meter.awaken < 1) return 'not ready';
      if (layer.frozen) return 'wait';
      if (layer.status.noControl(p) || p.down) return 'stunned';
      const r = checkRequires({ live: true, ...A.requires }, p, layer);
      if (r) return r;
      if (A.check) { const c = A.check(M.ctx(p, A)); if (c) return String(c); }
      return null;
    },
    awaken(p) {
      const why = M.checkAwaken(p);
      if (why) { bus.emit('ability:fail', { who: p, ab: null, slot: 'awaken', reason: why, rejected: true }); return { ok: false, reason: why }; }
      const rec = p.anime, S = rec.style, A = S.awakening;
      rec.meter.awaken = 0;
      const dur = A.dur ?? AWAKEN.dur;
      const ids = [...new Set(Object.values(A.slots || {}).flatMap(entryIds))];   // context tables { onBall, offBall } give both ids
      Object.assign(rec.awaken, { active: true, left: dur, dur, id: A.id, slots: { ...(A.slots || {}) }, oneUse: ids.filter((id) => Number.isFinite(layer.abilities.stateOf(p, layer.abilityDef(id)).usesMax) || !!useGroupOf(id)) });
      layer.abilities.expireFollowups(p, 'awaken');
      if (AWAKEN.resetCooldowns) layer.abilities.resetAllCooldowns(p);
      layer.abilities.refreshUses(p, ids);
      layer.abilities.refillUseGroups?.(p, 'awaken', ids);
      rec.awakenData = {};
      try { A.start?.(M.ctx(p, A)); } catch (e) { layer.report(e, `${A.id} start`); }
      bus.emit('awaken:start', { who: p, style: S, awakening: A, cine: A.cine || null, dur });
      return { ok: true };
    },
    endAwaken(p, why = 'time') {
      const rec = p.anime; if (!rec?.awaken.active) return false;
      const A = rec.style?.awakening;
      rec.awaken.active = false; rec.awaken.left = 0;
      layer.abilities.expireFollowups(p, 'awaken end');
      try { A?.end?.(M.ctx(p, A), why); } catch (e) { layer.report(e, `${A?.id} end`); }
      for (const r of layer.recs()) layer.status.clear(r.p, (s) => s.source === rec.awaken.id && (s.by === p || r.p === p), 'awaken end');
      rec.awaken.slots = null; rec.awaken.oneUse = [];
      bus.emit('awaken:end', { who: p, style: rec.style, why });
      return true;
    },

    // ------------------------------------------------------------ the Zone
    checkZone(p) {
      const rec = p?.anime;
      if (!rec || rec.layer !== layer || !rec.style) return 'no style';
      const Z = getZone(rec.zoneId);
      if (!Z) return 'no zone';
      if (rec.zone.active) return 'zone on';
      if (rec.meter.zone < 1) return 'not ready';
      if (layer.frozen) return 'wait';
      if (layer.status.noControl(p) || p.down) return 'stunned';
      const r = checkRequires(Z.requires || null, p, layer);
      if (r) return r;
      if (Z.check) { const c = Z.check(M.ctx(p, Z)); if (c) return String(c); }
      return null;
    },
    zone(p) {
      const why = M.checkZone(p);
      if (why) { bus.emit('ability:fail', { who: p, ab: null, slot: 'zone', reason: why, rejected: true }); return { ok: false, reason: why }; }
      const rec = p.anime, Z = getZone(rec.zoneId);
      rec.meter.zone = 0;
      const dur = Z.dur ?? ZONE.dur;
      let outcome = null;
      if (Z.outcomes) { outcome = layer.rng.for(p, Z.id).weighted(Z.outcomes); bus.emit('slot:roll', { who: p, key: Z.id, value: outcome }); }
      Object.assign(rec.zone, { active: true, left: dur, dur, id: Z.id, outcome, data: {} });
      rec.zone.ctx = M.ctx(p, Z);
      try { Z.start?.(rec.zone.ctx); } catch (e) { layer.report(e, `${Z.id} start`); }
      bus.emit('zone:on', { who: p, zone: Z, outcome, dur });
      return { ok: true, outcome };
    },
    endZone(p, why = 'time') {
      const rec = p.anime; if (!rec?.zone.active) return false;
      const Z = getZone(rec.zone.id);
      rec.zone.active = false; rec.zone.left = 0;
      try { Z?.end?.(rec.zone.ctx, why); } catch (e) { layer.report(e, `${Z?.id} end`); }
      for (const r of layer.recs()) layer.status.clear(r.p, (s) => s.source === rec.zone.id && (s.by === p || r.p === p), 'zone end');
      const outcome = rec.zone.outcome;
      rec.zone.ctx = null;
      bus.emit('zone:off', { who: p, zone: Z, outcome, why });
      return true;
    },

    // ------------------------------------------------------------ time
    step(h) {
      const live = layer.engine.isLive() && layer.engine.phase() !== 'over';
      for (const rec of layer.recs()) {
        if (!rec.style) continue;
        const p = rec.p;
        if (live && !rec.zone.active && rec.meter.zone < 1) M.add(p, 'zone', (layer.zoneTrickle ?? METERS.zone.trickle) * h);   // (the play layer sets B:Z's observed 90 s)
        if (rec.awaken.active) {
          rec.awaken.left -= h;
          // (awakening.endOnSpent: false keeps it going after its one-use moves are spent - FLASH's I HAVE ALREADY WON)
          const spent = rec.style.awakening?.endOnSpent !== false && rec.awaken.oneUse.length > 0 && rec.awaken.oneUse.every((id) => layer.abilities.usesLeft(p, id) <= 0)
            && !rec.runs.some((r) => !r.done && rec.awaken.oneUse.includes(r.ab.id));
          if (rec.awaken.left <= 1e-9) M.endAwaken(p, 'time');
          else if (spent) M.endAwaken(p, 'spent');
        }
        if (rec.zone.active) {
          rec.zone.left -= h;
          const Z = getZone(rec.zone.id);
          if (rec.zone.left > 1e-9) { try { Z?.step?.(rec.zone.ctx, h); } catch (e) { layer.report(e, `${Z?.id} step`); } }
          else M.endZone(p, 'time');
        }
      }
    },
    reset(p) {
      M.endAwaken(p, 'reset'); M.endZone(p, 'reset');
      const rec = p.anime;
      rec.meter.awaken = 0; rec.meter.zone = 0; rec.meter.recent = { awaken: {}, zone: {} };
    },
    ctx(p, def) {
      const rec = p.anime;
      return {
        p, def, zone: def, style: rec.style, world: layer.world, engine: layer.engine, bus, layer, status: layer.status,
        get outcome() { return rec.zone.id === def.id ? rec.zone.outcome : null; },
        get data() { return rec.zone.id === def.id ? rec.zone.data : (rec.awakenData ||= {}); },
        get left() { return rec.zone.id === def.id ? rec.zone.left : rec.awaken.left; },
        get rng() { return layer.rng.for(p, def.id); },
        apply(q, sdef) { return layer.status.apply(q, { source: def.id, by: p, ...sdef }); },
        emit(type, payload = {}) { return bus.emit(type, { who: p, ...payload }); },
      };
    },
  };
  return M;
}
