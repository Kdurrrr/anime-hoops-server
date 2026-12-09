// The wire codecs (directive 09, A03): the human InputFrame (net/input.js), the binary tick frame (net/frame.js) and
// the server's input policy (net/room.js inputPolicy). Round trips are exact; decoding is strict - a seeded fuzz of
// malformed frames (truncations, flipped bytes, garbage) only ever gets a FrameError or a frame that re-encodes to a
// valid one, never another exception or a hang.
import { Writer, Reader, FrameError, encodeFrame, decodeFrame, frameTick, writeValue, readValue, MAGIC } from '../net/frame.js';
import { writeInput, readInput, dirFromHeld, createInputEncoder, NetHumanSource, HELD_KEYS, PRESS_KEYS } from '../net/input.js';
import { inputPolicy } from '../net/room.js';

const rng = (seed) => { let s = seed >>> 0; return () => { s = (Math.imul(s ^ (s >>> 15), 0x2c1b3c6d) + 0x6d2b79f5) >>> 0; return s / 4294967296; }; };
const same = (a, b) => JSON.stringify(a, (k, v) => (v instanceof Set ? { $set: [...v] } : v === undefined ? '$u' : v)) === JSON.stringify(b, (k, v) => (v instanceof Set ? { $set: [...v] } : v === undefined ? '$u' : v));
const inBytes = (f) => { const w = new Writer(16); writeInput(w, f); return w.done(); };

function randomInput(r) {
  return { held: Math.floor(r() * 64), pressed: Math.floor(r() * 16384), released: r() < 0.3 ? 1 : 0, mouse: r() < 0.4 ? { x: Math.round((r() * 200 - 50) * 64) / 64, y: Math.round((r() * 120 - 20) * 64) / 64 } : null, pick: r() < 0.1 ? Math.floor(r() * 10) : null };
}
function randomFrame(r, tick, nSeats) {
  const seats = [];
  for (let i = 0; i < nSeats; i++) {
    const k = r();
    if (k < 0.3) seats.push({ kind: 'human', input: randomInput(r) });
    else if (k < 0.85) {
      const ops = [];
      for (let j = Math.floor(r() * 4); j > 0; j--) {
        const which = Math.floor(r() * 5);
        if (which === 0) ops.push({ op: 'setAim', who: -1, args: [{ x: Math.round(r() * 90 * 64) / 64, y: Math.round(r() * 50 * 64) / 64 }] });
        else if (which === 1) ops.push({ op: 'press', who: -1, args: ['dribble', { dir: { x: 0.5, y: -0.25 }, src: 'ai' }] });
        else if (which === 2) ops.push({ op: 'holdFor', who: -1, args: ['shoot', 0.3199999928474426] });
        else if (which === 3) ops.push({ op: 'activate', who: Math.floor(r() * nSeats), args: ['a2', { dir: { x: -1, y: 0 }, pick: 'COPY', urged: true }] });
        else ops.push({ op: 'release', who: -1, args: ['shoot'] });
      }
      seats.push({ kind: 'ai', read: r() < 0.9 ? { dir: { x: Math.round((r() * 2 - 1) * 16384) / 16384, y: Math.round((r() * 2 - 1) * 16384) / 16384 }, moves: r() < 0.2 ? ['spin'] : [], arrows: [], sprint: r() < 0.5 } : null, ops });
    } else seats.push({ kind: r() < 0.5 ? 'idle' : 'none' });
  }
  const styleOps = r() < 0.2 ? [{ op: 'activate', who: 0, args: ['a1', { dir: { x: 0, y: 1 } }] }] : [];
  const events = r() < 0.1 ? [{ type: 'controller', slot: Math.floor(r() * nSeats), controller: ['human', 'ai', 'recovery', 'vacant'][Math.floor(r() * 4)] }] : [];
  return { tick, hold: r() < 0.05, seats, styleOps, events };
}

export const tests = {
  // InputFrame: every field round-trips; the size is 5 to 10 bytes; unknown bits are refused both ways
  inputRoundTrip: () => {
    const r = rng(7); let bad = 0, min = 99, max = 0;
    for (let i = 0; i < 5000; i++) {
      const f = randomInput(r), b = inBytes(f), g = readInput(new Reader(b));
      min = Math.min(min, b.length); max = Math.max(max, b.length);
      if (!same(f, g)) bad++;
    }
    let refusedWrite = false, refusedRead = false;
    try { inBytes({ held: 64, pressed: 0, released: 0 }); } catch { refusedWrite = true; }
    try { readInput(new Reader(Uint8Array.of(0, 0, 0x40, 0, 0))); } catch (e) { refusedRead = e instanceof FrameError || /bits/.test(e.message); }
    return { ok: bad === 0 && min === 5 && max === 10 && refusedWrite && refusedRead, bad, min, max };
  },
  // direction from the held bits: literal constants, unit length on diagonals, opposite keys cancel
  direction: () => {
    const d = dirFromHeld(1 | 8), n = Math.hypot(d.x, d.y), cancel = dirFromHeld(2 | 8);
    return { ok: Math.abs(n - 1) < 1e-15 && d.x > 0 && d.y < 0 && cancel.x === 0 && cancel.y === 0 && dirFromHeld(4).y === 1, d, n };
  },
  // the page side to the sim side: keys -> encoder -> bytes -> NetHumanSource -> play.input's source struct
  encoderToSource: () => {
    const E = createInputEncoder(), src = new NetHumanSource();
    E.keydown('KeyW'); E.keydown('ShiftLeft'); E.keydown('KeyK'); E.keydown('KeyC'); E.mouse(50.25, 60.5); E.pick(3);
    const f1 = readInput(new Reader(inBytes(E.take())));
    src.push(f1, 1.0);
    E.keyup('KeyK');
    src.push(readInput(new Reader(inBytes(E.take()))), 1.016);       // (two frames before the sim reads: edges kept)
    const s = src.source(), ab = src.takeAbilities(), pk = src.takePick(), mv = src.ctrl.read();
    return { ok: s.down.has('KeyW') && s.down.has('ShiftLeft') && s.pressed.join() === 'KeyK' && s.released.join() === 'KeyK' && s.mouse.x === 50.25 && s.mouse.t === 1.0
      && ab.join() === 'a1' && pk === 3 && mv.dir.y === -1 && mv.sprint && src.source().pressed.length === 0, pressed: s.pressed, released: s.released, ab, pk };
  },
  // the tick frame: encode -> decode is exact for 2000 random frames (2, 4, 6, 10 seats)
  frameRoundTrip: () => {
    const r = rng(11); let bad = 0, bytes = 0;
    for (let i = 0; i < 2000; i++) {
      const n = [2, 4, 6, 10][i % 4], fr = randomFrame(r, i * 7, n), b = encodeFrame(fr);
      bytes += b.length;
      const g = decodeFrame(b, { nSeats: n, tick: i * 7 });
      const again = decodeFrame(encodeFrame(g), { nSeats: n });
      if (!same(g, again) || frameTick(b) !== i * 7 || g.seats.length !== n || g.hold !== fr.hold) bad++;
    }
    return { ok: bad === 0, bad, avgBytes: +(bytes / 2000).toFixed(1) };
  },
  // a seeded fuzz: 30 000 malformed frames. Every decode either throws a FrameError or returns a frame that encodes
  // again; nothing else is ever thrown. Wrong tick / seat count / trailing bytes are refused.
  malformedFuzz: () => {
    const r = rng(2026); let frameErrors = 0, decoded = 0, other = 0; const others = [];
    const tryDecode = (b, n) => {
      try { const g = decodeFrame(b, { nSeats: n }); encodeFrame(g); decoded++; } catch (e) { if (e instanceof FrameError) frameErrors++; else { other++; if (others.length < 3) others.push(String(e?.stack || e).slice(0, 200)); } }
    };
    for (let i = 0; i < 10000; i++) {
      const n = [2, 4, 6][i % 3], b = encodeFrame(randomFrame(r, i, n));
      const t = b.slice(0, Math.floor(r() * b.length)); tryDecode(t, n);                       // truncated
      const f = b.slice(); for (let k = 1 + Math.floor(r() * 3); k > 0; k--) f[Math.floor(r() * f.length)] = Math.floor(r() * 256); tryDecode(f, n);   // flipped
      const g = new Uint8Array(1 + Math.floor(r() * 64)); for (let k = 0; k < g.length; k++) g[k] = Math.floor(r() * 256); if (r() < 0.5) g[0] = MAGIC; if (g.length > 1 && r() < 0.5) g[1] = 1; tryDecode(g, n);   // garbage
    }
    const ok1 = encodeFrame(randomFrame(rng(3), 5, 4));
    const refusals = [
      () => decodeFrame(ok1, { nSeats: 4, tick: 6 }), () => decodeFrame(ok1, { nSeats: 5 }),
      () => { const x = new Uint8Array(ok1.length + 1); x.set(ok1); decodeFrame(x, { nSeats: 4 }); }, () => decodeFrame([1, 2, 3]),
    ].map((fn) => { try { fn(); return false; } catch (e) { return e instanceof FrameError; } });
    return { ok: other === 0 && refusals.every(Boolean) && frameErrors > 20000, frameErrors, decoded, other, others, refusals };
  },
  // the value codec refuses prototype keys and deep nesting; a non-plain object becomes a counted leak (null)
  valueGuards: () => {
    const w = new Writer(64), leaks = {};
    writeValue(w, { a: new Map(), b: () => 1 }, { leaks });
    const v = readValue(new Reader(w.done()));
    const deep = []; let d = deep; for (let i = 0; i < 12; i++) { const n = []; d.push(n); d = n; }
    let deepRefused = false; try { writeValue(new Writer(64), deep); } catch (e) { deepRefused = e instanceof FrameError; }
    const pw = new Writer(16); pw.u8(14).u8(1).u8(0xff).u8(9); for (const c of '__proto__') pw.u16(c.charCodeAt(0)); pw.u8(1);
    let protoRefused = false; try { readValue(new Reader(pw.done())); } catch (e) { protoRefused = e instanceof FrameError; }
    return { ok: v.a === null && v.b === null && leaks['object Map'] === 1 && leaks.function === 1 && deepRefused && protoRefused, v, leaks, deepRefused, protoRefused };
  },
  // the server's input policy: a missing frame repeats held keys and never an edge; late frames merge with every edge
  inputPolicy: () => {
    const P = inputPolicy;
    const a = inBytes({ held: 1 | 16, pressed: 1, released: 0, mouse: { x: 10, y: 20 }, pick: 2 });
    const b = inBytes({ held: 8, pressed: 8, released: 1, mouse: null, pick: null });
    const rep = readInput(new Reader(P.repeat(a))), mer = readInput(new Reader(P.merge([a, b])));
    const valid = [P.validate(a), P.validate(b), P.validate(Uint8Array.of(0, 0, 0, 0)), P.validate(Uint8Array.of(64, 0, 0, 0, 0)), P.validate(Uint8Array.of(0, 0, 0, 0, 1)), P.validate([0, 0, 0, 0, 0])];
    return {
      ok: rep.held === 17 && rep.pressed === 0 && rep.released === 0 && !rep.mouse && rep.pick == null
        && mer.held === 8 && mer.pressed === 9 && mer.released === 1 && mer.mouse?.x === 10 && mer.pick === 2
        && valid[0] === null && valid[1] === null && valid.slice(2).every((x) => typeof x === 'string'),
      rep, mer, valid, keys: { held: HELD_KEYS.length, pressed: PRESS_KEYS.length },
    };
  },
};
