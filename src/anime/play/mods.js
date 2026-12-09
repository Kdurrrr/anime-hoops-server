// Per-player modifiers from a source (directive 10, A07; docs/anime/styles3-core.md §6). A thin, source-aware layer
// over statuses with parity caps (play/index.js turns pp.* caps into p.play.mods every frame; parity P(key, p) reads
// them). One status per (family, source athlete): the same family never stacks (the strongest buff and the strongest
// debuff count: parity ppMods), and the effect lasts until the LAST source of the family ends - two Devours on one
// player are one block-range cut that ends when the second Devour does.
//
//   install(play) -> play.mods
//     apply(p, { family, by, source, caps: { 'block.r': { mul } , ... }, dur, cat, name, label, show, endOn }) -> status
//         caps keys: a parity key ('block.r') becomes 'pp.block.r'; any other key (an athlete skill: runSpeed) stays
//     remove(p, family, by = null) -> n        clearBy({ by, source }) -> n        read(p, key) -> P(key, p)
//     list(p) -> [{ id, family, source, by, caps, left }]
// The play layer reads per athlete: jump.height, block.active.from / .to, block.r, move.run / move.ballRun,
// dribble.charges, dribble.speedMul, dribble.distMul, pass.speed, dunk.rise / dunk.finish (see the doc).
// 'source:cleanup' (layer.cleanupSource) removes everything a leaving source placed.
import { P, has, ppMods } from '../parity/index.js';
import { EV } from './contracts.js';

const keyOf = (by, source) => by?.anime?.key ?? by?.name ?? source ?? 'anon';

export function install(play) {
  const layer = play.layer, world = play.world;
  const refresh = (p) => { if (p) play.rec(p).mods = ppMods(p); };
  const isMine = (s) => !!s?.data?.mods3;

  const api = {
    apply(p, o = {}) {
      if (!p || !o.family) throw new Error('mods.apply: an athlete and a family are required');
      const caps = {};
      let down = false;
      for (const [k, e] of Object.entries(o.caps || {})) {
        const key = k.startsWith('pp.') ? k : has(k) ? `pp.${k}` : k;
        caps[key] = { ...e };
        if ((e.mul ?? 1) < 1 || (e.add ?? 0) < 0) down = true;
      }
      const id = `${o.family}@${keyOf(o.by, o.source)}`;
      const s = layer.status.apply(p, {
        id, family: o.family, source: o.source ?? null, by: o.by ?? null, caps, dur: o.dur ?? Infinity, cat: o.cat || (down ? 'debuff' : 'buff'),
        name: o.name ?? null, label: o.label ?? null, show: o.show, endOn: o.endOn || null, stack: 'replace', data: { mods3: true, family: o.family },
      });
      refresh(p);
      if (s) play.emit('mods:apply', { who: p, family: o.family, by: o.by ?? null, source: o.source ?? null, dur: s.dur });
      return s;
    },
    remove(p, family, by = null) {
      const n = layer.status.clear(p, (s) => isMine(s) && s.family === family && (!by || s.by === by), 'removed');
      if (n) refresh(p);
      return n;
    },
    clearBy({ by = null, source = null } = {}, why = 'cleared') {
      let n = 0;
      for (const q of world.athletes) {
        const k = layer.status.clear(q, (s) => isMine(s) && (!by || s.by === by) && (!source || s.source === source), why);
        if (k) { n += k; refresh(q); }
      }
      return n;
    },
    read: (p, key) => P(key, p),
    list(p) { return (p?.anime?.statuses || []).filter(isMine).map((s) => ({ id: s.id, family: s.family, source: s.source, by: s.by, caps: { ...s.caps }, left: s.left })); },
    refresh,
    reset() { api.clearBy({}, 'reset'); },
  };
  const off = layer.bus.on('source:cleanup', (e) => { if (e.who) api.clearBy({ by: e.who }, e.why || 'cleanup'); });
  // (lead, Gold ask 2) a timed mod never outlives the game: results / stop clear every Style's mods at once
  const offEnd = ['results', 'stopped'].map((st) => layer.bus.on(EV.MATCH + st, () => api.clearBy({}, 'match:' + st)));
  api.dispose = () => { off(); for (const f of offEnd) f(); };
  return api;
}
