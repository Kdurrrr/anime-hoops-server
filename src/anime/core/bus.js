// The Styles layer's event bus (CONTRACTS s.3). Synchronous: emit() calls every listener before it returns.
// Gameplay emits; fx, sfx, the HUD, AI memory and tests listen. A listener never changes gameplay, and a listener
// that throws never breaks the sim: the error is counted (bus.errors) and reported once per type.
//
//   const off = bus.on('ability:resolve', (e) => ...)    e = { type, t, who, ...payload }
//   bus.on('*', fn)                                       every event
//   bus.emit('ankle', { who, victim, by, cat, dur })
export function createBus(clock = () => 0) {
  const map = new Map();
  let now = clock;
  const reported = new Set();
  const bus = {
    errors: 0, lastError: null,
    on(type, fn) {
      let l = map.get(type); if (!l) map.set(type, (l = []));
      l.push(fn);
      return () => { const i = l.indexOf(fn); if (i >= 0) l.splice(i, 1); };
    },
    once(type, fn) { const off = bus.on(type, (e) => { off(); fn(e); }); return off; },
    emit(type, payload = {}) {
      const e = payload; e.type = type; if (e.t == null) e.t = now();
      const a = map.get(type), b = map.get('*');
      if (a) for (const fn of [...a]) call(fn, e);
      if (b) for (const fn of [...b]) call(fn, e);
      return e;
    },
    setClock(fn) { now = fn; },
    clear() { map.clear(); },
    count(type) { return map.get(type)?.length || 0; },
  };
  function call(fn, e) {
    try { fn(e); } catch (err) {
      bus.errors++; bus.lastError = err;
      if (!reported.has(e.type)) { reported.add(e.type); (globalThis.console || {}).error?.(`[anime bus] listener for ${e.type} threw`, err); }
    }
  }
  return bus;
}
