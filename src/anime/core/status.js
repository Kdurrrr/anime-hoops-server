// Statuses and temporary modifiers (CONTRACTS s.4).
//
//   applyStatus(p, { id, source, dur, cat, family?, caps?, flags?, immune?, cause?, stack?, endOn?, name?, show?,
//                    step?(s, p, h, layer), end?(s, p, why, layer) })  -> the status, or null if resisted
//   removeStatus(p, id), hasFlag(p, flag), statusList(p), clearStatuses(p, filter)
//
// - Categories: buff, debuff, stun (no control), ankle (fallen, no control), slow, immune, field, cine.
// - Immunity is per cause: a status with `immune: { stun: true }` makes its holder resist any status whose cause is
//   'stun'. A status's cause is `cause` or, by category: stun -> 'stun', ankle -> 'abilityAnkle', cine -> 'cine'.
//   Causes: failedStealAnkle, abilityAnkle, stun, knockback, cine (any other name works the same way).
// - Every status's caps ({ key: {mul} | {add} }) go into ONE athlete modifier, `anime.status`, rebuilt only when the
//   status set changes: inside a family only the strongest buff and the strongest debuff count; families multiply
//   (adds sum); the result is clamped per key by balance.js STACK_CAPS; a positive add never pushes a 0..1 skill past
//   SKILL_MAX. The family defaults to the status id.
// - Flags gate controls: stunned, fallen, frozen (no control at all), scripted (an ability drives the body),
//   noAbilities, noShoot. The controller gate (gate.js) reads them.
// - Stacking: 'refresh' (default: the timer goes back up to dur, never down), 'replace' (the new one replaces the
//   old, caps included), 'extend' (dur is added to what is left).
// - Cleanup: by sim time; on events the status lists in endOn ('score', 'possession', 'dead' for anyone; 'ballLost',
//   'shot' for the holder only); on clearStatuses; on a game reset. Nothing outlives a game.
import { STACK_CAPS, SKILL_MAX } from '../balance.js';

export const MOD_ID = 'anime.status';
export const CONTROL_FLAGS = ['stunned', 'fallen', 'frozen'];          // no control at all
const CAUSE_OF = { stun: 'stun', ankle: 'abilityAnkle', cine: 'cine' };
const GLOBAL_TRIGGERS = new Set(['score', 'possession', 'dead', 'reset']);
const EPS = 1e-6;

export function createStatuses(layer) {
  const bus = layer.bus;
  const recOf = (p) => layer.rec(p);

  const api = {
    // ------------------------------------------------------------ apply / remove
    apply(p, def) {
      if (!p || !def?.id) throw new Error('applyStatus needs an athlete and an id');
      const rec = recOf(p), dur = def.dur ?? Infinity;
      const cause = def.cause ?? CAUSE_OF[def.cat] ?? null;
      if (cause && api.immuneTo(p, cause)) { bus.emit('status:resist', { who: p, status: { ...def }, cause }); return null; }
      const ex = rec.statuses.find((s) => s.id === def.id);
      const stack = def.stack || 'refresh';
      if (ex && stack !== 'replace') {
        if (stack === 'extend') { ex.left += dur; ex.dur += dur; } else { ex.left = Math.max(ex.left, dur); ex.dur = Math.max(ex.dur, dur); }
        bus.emit('status:apply', { who: p, status: ex, refreshed: true });
        return ex;
      }
      if (ex) api.remove(p, ex.id, 'replaced');
      const s = {
        id: def.id, name: def.name ?? null, label: def.label ?? null, source: def.source ?? null, by: def.by ?? null,
        cat: def.cat || 'buff', family: def.family || def.id, caps: def.caps || null, flags: def.flags || null,
        immune: def.immune || null, cause, dur, left: dur, endOn: def.endOn || null, show: def.show ?? !!(def.name || def.label),
        t0: layer.now(), data: def.data || {}, step: def.step || null, end: def.end || null,
      };
      rec.statuses.push(s);
      if (s.caps) api.rebuild(p);
      if (s.flags && (CONTROL_FLAGS.some((f) => s.flags[f]) || s.flags.scripted)) layer.onControl?.(p);
      if (s.flags) layer.onFlags?.(p);
      bus.emit('status:apply', { who: p, status: s });
      return s;
    },
    remove(p, id, why = 'removed') {
      const rec = p?.anime; if (!rec || rec.layer !== layer) return false;
      const i = rec.statuses.findIndex((s) => s.id === id);
      if (i < 0) return false;
      const [s] = rec.statuses.splice(i, 1);
      finish(p, s, why);
      if (s.caps) api.rebuild(p);
      if (s.flags) { layer.onControl?.(p); layer.onFlags?.(p); }
      return true;
    },
    // filter: a function, or { id, cat, source, family } (every given field must match), or nothing (all)
    clear(p, filter = null, why = 'cleared') {
      const rec = p?.anime; if (!rec || rec.layer !== layer || !rec.statuses.length) return 0;
      const match = typeof filter === 'function' ? filter : filter ? (s) => Object.entries(filter).every(([k, v]) => s[k] === v) : () => true;
      const gone = rec.statuses.filter(match);
      if (!gone.length) return 0;
      rec.statuses = rec.statuses.filter((s) => !gone.includes(s));
      for (const s of gone) finish(p, s, why);
      if (gone.some((s) => s.caps)) api.rebuild(p);
      if (gone.some((s) => s.flags)) { layer.onControl?.(p); layer.onFlags?.(p); }
      return gone.length;
    },

    // ------------------------------------------------------------ queries
    get(p, id) { return p?.anime?.statuses.find((s) => s.id === id) || null; },
    has(p, id) { return !!api.get(p, id); },
    hasFlag(p, flag) { const st = p?.anime?.statuses; if (!st) return false; for (const s of st) if (s.flags?.[flag]) return true; return false; },
    flags(p) { const o = {}; for (const s of p?.anime?.statuses || []) if (s.flags) for (const [k, v] of Object.entries(s.flags)) if (v) o[k] = true; return o; },
    noControl(p) { return CONTROL_FLAGS.some((f) => api.hasFlag(p, f)); },
    immuneTo(p, cause) { for (const s of p?.anime?.statuses || []) if (s.immune && (s.immune[cause] || s.immune.all)) return true; return false; },
    list(p) {
      return (p?.anime?.statuses || []).map((s) => ({ id: s.id, name: s.name, label: s.label, cat: s.cat, family: s.family, source: s.source, left: s.left, dur: s.dur, show: s.show, flags: s.flags ? { ...s.flags } : null }));
    },

    // ------------------------------------------------------------ time and events
    step(h) {
      for (const rec of layer.recs()) {
        if (!rec.statuses.length) continue;
        const p = rec.p;
        for (const s of [...rec.statuses]) {
          s.left -= h;
          if (s.step && s.left > EPS) s.step(s, p, h, layer);
        }
        const gone = rec.statuses.filter((s) => s.left <= EPS);
        if (!gone.length) continue;
        rec.statuses = rec.statuses.filter((s) => s.left > EPS);
        for (const s of gone) finish(p, s, 'time');
        if (gone.some((s) => s.caps)) api.rebuild(p);
        if (gone.some((s) => s.flags)) { layer.onControl?.(p); layer.onFlags?.(p); }
      }
    },
    // an event that ends statuses: 'score', 'possession', 'dead' end them on anyone; others only on `who`
    trigger(name, who = null) {
      const global = GLOBAL_TRIGGERS.has(name);
      for (const rec of layer.recs()) {
        if (!global && rec.p !== who) continue;
        if (rec.statuses.some((s) => s.endOn?.includes(name))) api.clear(rec.p, (s) => !!s.endOn?.includes(name), name);
      }
    },

    // ------------------------------------------------------------ the one modifier
    // aggregate every status's caps (strongest per family, families multiply, clamp per key) into `anime.status`
    rebuild(p, force = false) {
      const rec = recOf(p);
      const caps = aggregate(rec.statuses, p);
      const sig = JSON.stringify(caps);
      if (!force && sig === rec.statusSig) return false;
      rec.statusSig = sig; rec.statusRebuilds++;
      if (!p.ath) return true;
      if (Object.keys(caps).length) p.ath.addMod({ id: MOD_ID, source: 'anime', caps });
      else p.ath.removeMod(MOD_ID);
      return true;
    },
  };

  function finish(p, s, why) {
    s.left = Math.min(s.left, 0);
    try { s.end?.(s, p, why, layer); } catch (e) { layer.report(e, `status ${s.id} end`); }
    bus.emit('status:expire', { who: p, status: s, why });
  }

  // strongest buff and strongest debuff per family and key; families multiply; clamp per key
  function aggregate(statuses, p) {
    const fam = new Map();
    for (const s of statuses) {
      if (!s.caps) continue;
      let F = fam.get(s.family); if (!F) fam.set(s.family, (F = {}));
      for (const [k, e] of Object.entries(s.caps)) {
        const f = F[k] || (F[k] = { hi: 1, lo: 1, ahi: 0, alo: 0 });
        const mul = e.mul ?? 1, add = e.add ?? 0;
        if (mul > f.hi) f.hi = mul; if (mul < f.lo) f.lo = mul;
        if (add > f.ahi) f.ahi = add; if (add < f.alo) f.alo = add;
      }
    }
    const out = {};
    for (const F of fam.values()) for (const [k, f] of Object.entries(F)) {
      const o = out[k] || (out[k] = { mul: 1, add: 0 });
      o.mul *= f.hi * f.lo; o.add += f.ahi + f.alo;
    }
    const base = p.ath?.base || {}, mods = p.ath?.mods || [];
    for (const k of Object.keys(out)) {
      const o = out[k], cap = { ...STACK_CAPS.default, ...(STACK_CAPS[k] || {}) };
      o.mul = clamp(o.mul, cap.mul[0], cap.mul[1]);
      o.add = clamp(o.add, cap.add[0], cap.add[1]);
      // a 0..1 skill: a positive add stops at SKILL_MAX (what the value would be without this modifier, times mul)
      if (o.add > 0 && typeof base[k] === 'number' && base[k] <= 1) {
        let v = base[k];
        for (const m of mods) { if (m.id === MOD_ID) continue; const e = m.caps?.[k]; if (e) v = v * (e.mul ?? 1) + (e.add ?? 0); }
        o.add = Math.max(0, Math.min(o.add, SKILL_MAX - v * o.mul));
      }
      o.mul = round6(o.mul); o.add = round6(o.add);
      if (o.mul === 1 && o.add === 0) delete out[k];
    }
    return out;
  }
  return api;
}

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const round6 = (v) => Math.round(v * 1e6) / 1e6;

// helpers for code that only has the athlete (they find its layer)
const S = (p) => { const l = p?.anime?.layer; if (!l) throw new Error('athlete is not in a Styles layer'); return l.status; };
export const applyStatus = (p, def) => S(p).apply(p, def);
export const removeStatus = (p, id) => S(p).remove(p, id);
export const hasFlag = (p, flag) => !!p?.anime?.layer?.status.hasFlag(p, flag);
export const statusList = (p) => p?.anime?.layer?.status.list(p) || [];
export const clearStatuses = (p, filter) => (p?.anime?.layer ? p.anime.layer.status.clear(p, filter) : 0);
