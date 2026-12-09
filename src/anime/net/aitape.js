// The AI tape (directive 09, A03; MP-AUDIT s.5; docs/anime/net-core.md s.5): replicas never run the AI. On the authority
// every output the AI gives the sim in a tick is captured - each AI seat's engine read (PlayBrain.read's { dir, sprint,
// moves, arrows }) and its outermost play.input.press / holdFor / release / setAim and layer.activate calls, the Styles
// AI's calls (and its world.frameInputs rewrites) - quantised into the tick frame's bytes AT THE MOMENT IT IS MADE,
// decoded from those bytes again, and the DECODED call is what the authority runs. So the authority and every replica
// execute the very same values (int16 aims and directions, float32 numbers), at the very same point of the tick.
//
//   const cap = createCapture({ world, play, layer })      authority: wraps the call sites (own properties; dispose()
//                                                          restores them)
//   cap.wrapBrain(brain, slot, p)    the seat's PlayBrain: its read is captured (own property; the brain object is
//                                    unchanged - the Styles AI keeps using p.ctrl as the brain)
//   cap.wrapHook(fn) -> fn           the Styles AI's hooks.inputs entry
//   cap.begin(nSeats) / cap.seat(slot) -> { read: Uint8Array | null, ops: Uint8Array, n } / cap.styles() -> { ops, n }
//   createReplayer({ world, play, layer }) replica: feed(frame) for a tick, ctrl(slot) the seat's TapeCtrl, hook
//                                    (the Styles AI's place in hooks.inputs), check() -> errors (a tape a tick didn't use)
// Leaks: an argument that is not plain data, an athlete, a ball or a hoop encodes as LEAK and decodes to null on every
// replica (the authority included); cap.leaks counts them (none in a whole match: tests/net-room.test.js).
import { Writer, Reader, OPS, writeOp, readOp, writeRead, readRead } from './frame.js';

const CODE = Object.freeze(Object.fromEntries(OPS.map((o, i) => [o, i])));
const NEUTRAL = () => ({ dir: { x: 0, y: 0 }, moves: [], arrows: [], sprint: false });

export function createCapture({ world, play, layer }) {
  const I = play.input, L = layer;
  const leaks = {}, vctx = { world, leaks };
  const dctx = { world };
  let ctx = null, depth = 0;
  // per tick: one record per seat, one for the Styles AI
  let seats = [];
  const styles = { w: new Writer(256), n: 0 };
  const stats = { ops: 0, reads: 0, byOp: {} };
  const newSeat = () => ({ w: new Writer(64), n: 0, read: null, self: -1 });

  // encode one call into the context's buffer, decode it back from those bytes (world-resolved), return the decoded
  // { who, args }
  function quantise(code, p, args) {
    const C = ctx, who = world.athletes.indexOf(p);
    if (who < 0) return null;                                   // (not in the world: nothing a replica could resolve)
    const w = C.w, m = w.mark();
    writeOp(w, code, who, args, vctx, C.self);
    const bytes = w.since(m), r = new Reader(bytes);
    const o = readOp(r, dctx, C.self >= 0);
    C.n++; stats.ops++;
    const k = (C === styles ? 'styles.' : 'seat.') + OPS[code]; stats.byOp[k] = (stats.byOp[k] || 0) + 1;
    return { who: o.who < 0 ? world.athletes[C.self] : world.athletes[o.who], args: o.args };
  }
  const saved = [];
  function wrap(obj, name, code) {
    const f = obj[name], own = Object.prototype.hasOwnProperty.call(obj, name);
    saved.push(() => { if (own) obj[name] = f; else delete obj[name]; });
    obj[name] = function (p, ...a) {
      if (!ctx || depth > 0) { depth++; try { return f.call(this, p, ...a); } finally { depth--; } }
      const q = quantise(code, p, a);
      depth++;
      try { return q ? f.call(this, q.who, ...q.args) : f.call(this, p, ...a); } finally { depth--; }
    };
  }
  wrap(I, 'press', CODE.press); wrap(I, 'holdFor', CODE.holdFor); wrap(I, 'release', CODE.release); wrap(I, 'setAim', CODE.setAim);
  wrap(L, 'activate', CODE.activate);
  // the Styles AI's input rewrites (ai/pass.js, the legacy defence adjust): only inside its hook
  {
    const FI = world.frameInputs, set0 = FI.set;
    saved.push(() => { delete FI.set; });
    FI.set = function (p, v) {
      if (ctx !== styles || depth > 0) return set0.call(this, p, v);
      const q = quantise(CODE.setInput, p, [v]);
      return q ? set0.call(this, q.who, q.args[0]) : set0.call(this, p, v);
    };
  }

  const cap = {
    leaks, stats,
    begin(nSeats) { seats = Array.from({ length: nSeats }, newSeat); styles.w.reset(); styles.n = 0; },
    // the seat's PlayBrain: read() captured; the brain itself is untouched (identity, .per, .playBrain, stylesNudge)
    wrapBrain(brain, slot, p) {
      const read0 = Object.getPrototypeOf(brain).read;
      brain.read = function (q, w, dt) {
        const S = seats[slot];
        if (!S || ctx) return read0.call(this, q, w, dt);           // (outside a tick / nested: as it was)
        S.self = world.athletes.indexOf(p);
        ctx = S;
        let out;
        try { out = read0.call(this, q, w, dt); } finally { ctx = null; }
        const rw = new Writer(32);                                 // (the read has its own buffer: the frame puts it first)
        writeRead(rw, out, vctx);
        S.read = rw.done();
        stats.reads++;
        const dec = readRead(new Reader(S.read), dctx);
        return dec || NEUTRAL();
      };
      return brain;
    },
    wrapHook(fn) {
      const h = function (w, sdt) {
        ctx = styles;
        try { return fn(w, sdt); } finally { ctx = null; }
      };
      h.inner = fn;
      return h;
    },
    seat: (slot) => seats[slot] ? { read: seats[slot].read, ops: seats[slot].w.done(), n: seats[slot].n, self: seats[slot].self } : null,
    styles: () => ({ ops: styles.w.done(), n: styles.n }),
    get active() { return !!ctx; },
    dispose() { for (const f of saved.splice(0).reverse()) f(); },
  };
  return cap;
}

// ---------------------------------------------------------------- the replica: the tape plays the AI's part
export function createReplayer({ world, play, layer }) {
  const I = play.input, L = layer;
  let fr = null;
  const used = { seats: [], styles: false };
  const errors = [];
  const run = (o, self) => {
    const p = o.who < 0 ? self : world.athletes[o.who];
    if (!p) { errors.push(`op ${o.op}: no athlete ${o.who}`); return; }
    if (o.op === 'activate') L.activate(p, ...o.args);
    else if (o.op === 'setInput') world.frameInputs.set(p, o.args[0]);
    else I[o.op](p, ...o.args);
  };
  const R = {
    errors,
    feed(frame) {
      if (fr) R.check();
      fr = frame; used.seats = frame.seats.map(() => false); used.styles = false;
    },
    // a seat's engine controller on a replica (World.pollInputs calls it at the seat's place in the world order)
    ctrl(slot) {
      return {
        playBrain: true, tape: true, slot, info: { role: '-', state: 'tape' },
        read(p) {
          const S = fr?.seats[slot];
          if (!S || S.kind !== 'ai') { errors.push(`tick ${fr?.tick}: seat ${slot} read without a tape`); return NEUTRAL(); }
          if (used.seats[slot]) { errors.push(`tick ${fr.tick}: seat ${slot} read twice`); return NEUTRAL(); }
          used.seats[slot] = true;
          for (const o of S.ops) run(o, p);
          return S.read ? { ...S.read, dir: { ...S.read.dir }, moves: [...S.read.moves], arrows: [...S.read.arrows] } : NEUTRAL();
        },
      };
    },
    hook(w, sdt) {
      if (!fr || !(sdt > 0)) return;
      used.styles = true;
      for (const o of fr.styleOps) run(o, null);
    },
    // after a tick: a tape the tick didn't consume means the replica's world differs from the authority's
    check() {
      if (!fr) return;
      fr.seats.forEach((S, i) => { if (S.kind === 'ai' && S.read && !used.seats[i]) errors.push(`tick ${fr.tick}: seat ${i} tape unused`); });
      if (fr.styleOps.length && !used.styles) errors.push(`tick ${fr.tick}: Styles AI tape unused`);
      fr = null;
    },
  };
  return R;
}
