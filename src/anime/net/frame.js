// The binary tick frame (directive 09, A03; docs/anime/net-core.md s.4; MP-AUDIT c.4): what one sim tick consumes -
// roster events, every human seat's InputFrame, the AI tape (each AI seat's movement read and its press / holdFor /
// release / setAim / activate calls, the Styles AI's calls) - little-endian, decoded strictly: every length and index
// is checked, nothing is trusted, a malformed frame throws a FrameError and never half-applies.
//
//   Writer / Reader                    the byte buffers (Reader throws FrameError past the end)
//   writeValue(w, v, ctx) / readValue(r, ctx)   the tagged value codec for AI call arguments (athletes, balls and
//                                      hoops travel as indices; numbers as int8 / int32 / float32)
//   writeOp / readOp, writeRead / readRead     one AI call, one movement read
//   encodeFrame(frame) -> Uint8Array   decodeFrame(bytes, { nSeats, world }) -> frame       (canonical: decode then
//                                      encode gives the same bytes)
// frame = { tick, hold, seats: [{ kind: 'none' | 'human' | 'ai' | 'idle', input?, read?, ops? }], styleOps: [op],
//           events: [{ type: 'controller', slot, controller }] }
// op = { op: 'press' | 'holdFor' | 'release' | 'setAim' | 'activate' | 'setInput', who (athlete index; -1 = the
//        seat's own athlete), args: [...] }
import { writeInput, readInput } from './input.js';

export const MAGIC = 0xa3, VERSION = 1;
export const KIND = Object.freeze(['none', 'human', 'ai', 'idle']);
export const CONTROLLERS = Object.freeze(['human', 'ai', 'recovery', 'vacant']);
export const OPS = Object.freeze(['press', 'holdFor', 'release', 'setAim', 'activate', 'setInput']);
const MAX_DEPTH = 8, MAX_STYLE_OPS = 4096;
export const Q_POS = 64;                    // positions: 1/64 ft in int16 (|v| < 512 ft; else float32)
export const Q_DIR = 16384;                 // AI movement dir: 1/16384 in int16

export class FrameError extends Error {
  constructor(msg, at = -1) { super(`bad frame: ${msg}${at >= 0 ? ` @${at}` : ''}`); this.name = 'FrameError'; this.at = at; }
}

// ---------------------------------------------------------------- bytes
export class Writer {
  constructor(n = 256) { this.buf = new Uint8Array(n); this.dv = new DataView(this.buf.buffer); this.n = 0; }
  room(k) {
    if (this.n + k <= this.buf.length) return;
    let m = this.buf.length * 2; while (m < this.n + k) m *= 2;
    const b = new Uint8Array(m); b.set(this.buf.subarray(0, this.n)); this.buf = b; this.dv = new DataView(b.buffer);
  }
  u8(v) { this.room(1); this.buf[this.n++] = v & 255; return this; }
  u16(v) { this.room(2); this.dv.setUint16(this.n, v, true); this.n += 2; return this; }
  i16(v) { this.room(2); this.dv.setInt16(this.n, v, true); this.n += 2; return this; }
  u32(v) { this.room(4); this.dv.setUint32(this.n, v >>> 0, true); this.n += 4; return this; }
  i32(v) { this.room(4); this.dv.setInt32(this.n, v, true); this.n += 4; return this; }
  f32(v) { this.room(4); this.dv.setFloat32(this.n, v, true); this.n += 4; return this; }
  f64(v) { this.room(8); this.dv.setFloat64(this.n, v, true); this.n += 8; return this; }
  bytes(b) { this.room(b.length); this.buf.set(b, this.n); this.n += b.length; return this; }
  mark() { return this.n; }
  since(m) { return this.buf.slice(m, this.n); }
  done() { return this.buf.slice(0, this.n); }
  reset() { this.n = 0; return this; }
}
export class Reader {
  constructor(bytes, off = 0, end = bytes.length) {
    if (!(bytes instanceof Uint8Array)) throw new FrameError('not a Uint8Array');
    this.b = bytes; this.dv = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength); this.i = off; this.end = end;
  }
  need(k) { if (this.i + k > this.end) throw new FrameError(`truncated (need ${k})`, this.i); }
  fail(msg) { throw new FrameError(msg, this.i); }
  u8() { this.need(1); return this.b[this.i++]; }
  u16() { this.need(2); const v = this.dv.getUint16(this.i, true); this.i += 2; return v; }
  i16() { this.need(2); const v = this.dv.getInt16(this.i, true); this.i += 2; return v; }
  u32() { this.need(4); const v = this.dv.getUint32(this.i, true); this.i += 4; return v; }
  i32() { this.need(4); const v = this.dv.getInt32(this.i, true); this.i += 4; return v; }
  f32() { this.need(4); const v = this.dv.getFloat32(this.i, true); this.i += 4; return v; }
  f64() { this.need(8); const v = this.dv.getFloat64(this.i, true); this.i += 8; return v; }
  get left() { return this.end - this.i; }
}

// ---------------------------------------------------------------- strings (a fixed dictionary, then literals)
const DICT = Object.freeze([
  // play actions (contracts.js INPUT / ACT) and the AI's arguments
  'shoot', 'shootUp', 'steal', 'pass', 'requestBall', 'jump', 'layup', 'dunk', 'dribble', 'pumpFake', 'faceLock', 'block',
  'tip', 'rebound', 'contest', 'box', 'cut', 'screen', 'post', 'fade', 'hook', 'stick', 'arrows', 'ai', 'mouse', 'face',
  'context', 'set', 'normal', 'lob', 'bounce', 'chest', 'free', 'wall', 'self',
  // Styles slots and engine input fields
  'a1', 'a2', 'a3', 'zone', 'awaken', 'dir', 'aim', 'toward', 'to', 'who', 'pick', 'dist', 'src', 'legacy', 'x', 'y',
  'buffer', 'shootHeld', 'sprint', 'walk', 'moves', 'faceAt', 'lookAt', 'passTo', 'protect', 'hold', 'def', 'chooseShot',
  'kind', 'mode', 'target', 'at', 'force', 'variant', 'side', 'style', 'urged', 'why', 'cat', 'id', 'slot', 'over',
  'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'spin', 'cross', 'between', 'behind', 'hesi', 'stepback', 'drive',
]);
const DICT_IX = new Map(DICT.map((s, i) => [s, i]));
function writeStr(w, s) {
  const i = DICT_IX.get(s);
  if (i != null) { w.u8(T.STRD).u8(i); return; }
  if (s.length > 255) throw new FrameError(`string too long (${s.length})`);
  w.u8(T.STRL).u8(s.length); for (let k = 0; k < s.length; k++) w.u16(s.charCodeAt(k));
}
function readStrBody(r, tag) {
  if (tag === T.STRD) { const i = r.u8(); if (i >= DICT.length) r.fail(`dict index ${i}`); return DICT[i]; }
  const n = r.u8(); r.need(n * 2); let s = ''; for (let k = 0; k < n; k++) s += String.fromCharCode(r.u16()); return s;
}
// object keys: u8 dictionary index, or 0xff + a literal
function writeKey(w, k) {
  const i = DICT_IX.get(k);
  if (i != null && i < 0xff) { w.u8(i); return; }
  if (k.length > 255) throw new FrameError('key too long');
  w.u8(0xff).u8(k.length); for (let j = 0; j < k.length; j++) w.u16(k.charCodeAt(j));
}
function readKey(r) {
  const i = r.u8();
  if (i !== 0xff) { if (i >= DICT.length) r.fail(`key index ${i}`); return DICT[i]; }
  const n = r.u8(); r.need(n * 2); let s = ''; for (let k = 0; k < n; k++) s += String.fromCharCode(r.u16());
  if (s === '__proto__' || s === 'constructor' || s === 'prototype') r.fail(`forbidden key ${s}`);
  return s;
}

// ---------------------------------------------------------------- values
export const T = Object.freeze({ UNDEF: 0, NULL: 1, FALSE: 2, TRUE: 3, I8: 4, I32: 5, F32: 6, F64: 7, STRD: 8, STRL: 9, ATH: 10, BALL: 11, HOOP: 12, ARR: 13, OBJ: 14, SET: 15, VECQ: 16, VECF: 17, LEAK: 18 });
const isVec = (v) => { const ks = Object.keys(v); return ks.length === 2 && ks[0] === 'x' && ks[1] === 'y' && typeof v.x === 'number' && typeof v.y === 'number'; };
function writeNum(w, v) {
  if (Number.isInteger(v) && !Object.is(v, -0)) {
    if (v >= -128 && v <= 127) { w.u8(T.I8).u8(v & 255); return; }
    if (v >= -2147483648 && v <= 2147483647) { w.u8(T.I32).i32(v); return; }
  }
  if (v === v && Math.abs(v) > 1e30 && Math.abs(v) !== Infinity) { w.u8(T.F64).f64(v); return; }
  w.u8(T.F32).f32(v);
}
const inQ = (v) => v > -511.98 && v < 511.98;
// ctx: { world, leaks } (leaks: a counter the capture checks: anything that isn't plain data, an athlete, a ball or a hoop)
export function writeValue(w, v, ctx = {}, depth = 0, hint = null) {
  if (depth > MAX_DEPTH) throw new FrameError('value too deep');
  if (v === undefined) { w.u8(T.UNDEF); return; }
  if (v === null) { w.u8(T.NULL); return; }
  const t = typeof v;
  if (t === 'boolean') { w.u8(v ? T.TRUE : T.FALSE); return; }
  if (t === 'number') { writeNum(w, v); return; }
  if (t === 'string') { writeStr(w, v); return; }
  if (t !== 'object') { leak(ctx, t); w.u8(T.LEAK); return; }
  const W = ctx.world;
  if (W) {
    let i = W.athletes.indexOf(v); if (i >= 0) { w.u8(T.ATH).u8(i); return; }
    i = W.balls.indexOf(v); if (i >= 0) { w.u8(T.BALL).u8(i); return; }
    i = W.hoops.indexOf(v); if (i >= 0) { w.u8(T.HOOP).u8(i); return; }
  }
  if (Array.isArray(v)) {
    if (v.length > 255) throw new FrameError('array too long');
    w.u8(T.ARR).u8(v.length); for (const x of v) writeValue(w, x, ctx, depth + 1); return;
  }
  if (v instanceof Set) {
    if (v.size > 255) throw new FrameError('set too big');
    w.u8(T.SET).u8(v.size); for (const x of v) writeValue(w, x, ctx, depth + 1); return;
  }
  const proto = Object.getPrototypeOf(v);
  if (proto !== Object.prototype && proto !== null) { leak(ctx, `object ${proto?.constructor?.name}`); w.u8(T.LEAK); return; }
  if (isVec(v)) {
    if (hint === 'pos' && inQ(v.x) && inQ(v.y)) w.u8(T.VECQ).i16(Math.round(v.x * Q_POS)).i16(Math.round(v.y * Q_POS));
    else w.u8(T.VECF).f32(v.x).f32(v.y);
    return;
  }
  const ks = Object.keys(v);
  if (ks.length > 255) throw new FrameError('object too big');
  w.u8(T.OBJ).u8(ks.length);
  for (const k of ks) { writeKey(w, k); writeValue(w, v[k], ctx, depth + 1); }
}
const leak = (ctx, k) => { if (ctx.leaks) ctx.leaks[k] = (ctx.leaks[k] || 0) + 1; };
// ctx: { world } resolves athlete / ball / hoop indices (out of range: FrameError); without a world they decode to
// { $a: i } / { $b: i } / { $h: i } markers (codec tests)
export function readValue(r, ctx = {}, depth = 0) {
  if (depth > MAX_DEPTH) r.fail('value too deep');
  const tag = r.u8();
  switch (tag) {
    case T.UNDEF: return undefined;
    case T.NULL: case T.LEAK: return null;
    case T.FALSE: return false;
    case T.TRUE: return true;
    case T.I8: { const v = r.u8(); return v > 127 ? v - 256 : v; }
    case T.I32: return r.i32();
    case T.F32: return r.f32();
    case T.F64: return r.f64();
    case T.STRD: case T.STRL: return readStrBody(r, tag);
    case T.ATH: case T.BALL: case T.HOOP: {
      const i = r.u8(), W = ctx.world;
      if (!W) return tag === T.ATH ? { $a: i } : tag === T.BALL ? { $b: i } : { $h: i };
      const list = tag === T.ATH ? W.athletes : tag === T.BALL ? W.balls : W.hoops;
      if (i >= list.length) r.fail(`index ${i} of ${list.length}`);
      return list[i];
    }
    case T.ARR: { const n = r.u8(), a = new Array(n); for (let k = 0; k < n; k++) a[k] = readValue(r, ctx, depth + 1); return a; }
    case T.SET: { const n = r.u8(), s = new Set(); for (let k = 0; k < n; k++) s.add(readValue(r, ctx, depth + 1)); return s; }
    case T.VECQ: { const x = r.i16(), y = r.i16(); return { x: x / Q_POS, y: y / Q_POS }; }
    case T.VECF: { const x = r.f32(), y = r.f32(); return { x, y }; }
    case T.OBJ: {
      const n = r.u8(), o = {};
      for (let k = 0; k < n; k++) { const key = readKey(r); if (Object.prototype.hasOwnProperty.call(o, key)) r.fail(`duplicate key ${key}`); o[key] = readValue(r, ctx, depth + 1); }
      return o;
    }
    default: return r.fail(`value tag ${tag}`);
  }
}

// ---------------------------------------------------------------- one AI call
// u8 code | 0x80 (explicit who follows), [u8 who], u8 argc, values. selfIdx: the seat's athlete (implicit who), -1 none
export function writeOp(w, code, whoIdx, args, ctx = {}, selfIdx = -1) {
  if (whoIdx < 0 || whoIdx > 255) throw new FrameError(`who ${whoIdx}`);
  const explicit = whoIdx !== selfIdx;
  w.u8(code | (explicit ? 0x80 : 0));
  if (explicit) w.u8(whoIdx);
  if (args.length > 8) throw new FrameError('too many args');
  w.u8(args.length);
  for (let i = 0; i < args.length; i++) writeValue(w, args[i], ctx, 1, code === 3 && i === 0 ? 'pos' : null);
}
export function readOp(r, ctx = {}, implicitSelf = true) {
  const b = r.u8(), code = b & 0x7f;
  if (code >= OPS.length) r.fail(`op ${code}`);
  let who = -1;
  if (b & 0x80) who = r.u8(); else if (!implicitSelf) r.fail('implicit who outside a seat');
  if (ctx.world && who >= ctx.world.athletes.length) r.fail(`who ${who}`);
  const n = r.u8(); if (n > 8) r.fail(`argc ${n}`);
  const args = new Array(n);
  for (let i = 0; i < n; i++) args[i] = readValue(r, ctx, 1);
  return { op: OPS[code], code, who, args };
}
export function writeOpObj(w, o, ctx = {}, selfIdx = -1) {
  const code = o.code ?? OPS.indexOf(o.op);
  if (code < 0 || code >= OPS.length) throw new FrameError(`op ${o.op}`);
  if (o.who >= 0) { writeOp(w, code, o.who, o.args, ctx, selfIdx); return; }
  if (selfIdx >= 0) { writeOp(w, code, selfIdx, o.args, ctx, selfIdx); return; }
  // (a decoded seat op with an implicit who, re-encoded without the seat table: implicit again)
  if (o.args.length > 8) throw new FrameError('too many args');
  w.u8(code).u8(o.args.length);
  for (let i = 0; i < o.args.length; i++) writeValue(w, o.args[i], ctx, 1, code === 3 && i === 0 ? 'pos' : null);
}

// ---------------------------------------------------------------- one AI movement read
// u8 flags: 1 read present, 2 sprint, 4 dir non-zero, 8 dir as float32, 16 moves, 32 arrows, 64 extra fields
const READ_KEYS = new Set(['dir', 'sprint', 'moves', 'arrows']);
const inD = (v) => v > -1.999 && v < 1.999;
export function writeRead(w, out, ctx = {}) {
  if (!out) { w.u8(0); return; }
  const d = out.dir || { x: 0, y: 0 }, dx = +d.x || 0, dy = +d.y || 0;
  const moves = Array.isArray(out.moves) && out.moves.length ? out.moves : null, arrows = Array.isArray(out.arrows) && out.arrows.length ? out.arrows : null;
  const extra = Object.keys(out).filter((k) => !READ_KEYS.has(k) && out[k] !== undefined);
  let f = 1;
  if (out.sprint) f |= 2;
  const nz = dx !== 0 || dy !== 0;
  if (nz) { f |= 4; if (!(inD(dx) && inD(dy))) f |= 8; }
  if (moves) f |= 16; if (arrows) f |= 32; if (extra.length) f |= 64;
  w.u8(f);
  if (nz) { if (f & 8) w.f32(dx).f32(dy); else w.i16(Math.round(dx * Q_DIR)).i16(Math.round(dy * Q_DIR)); }
  if (moves) writeValue(w, moves, ctx, 1);
  if (arrows) writeValue(w, arrows, ctx, 1);
  if (extra.length) { const o = {}; for (const k of extra) o[k] = out[k]; writeValue(w, o, ctx, 1); }
}
export function readRead(r, ctx = {}) {
  const f = r.u8();
  if (f & 0x80) r.fail(`read flags ${f}`);
  if (!(f & 1)) { if (f) r.fail(`read flags ${f}`); return null; }
  if ((f & 8) && !(f & 4)) r.fail('dir float without dir');
  const out = { dir: { x: 0, y: 0 }, moves: [], arrows: [], sprint: !!(f & 2) };
  if (f & 4) { if (f & 8) { out.dir = { x: r.f32(), y: r.f32() }; } else { out.dir = { x: r.i16() / Q_DIR, y: r.i16() / Q_DIR }; } }
  if (f & 16) { const m = readValue(r, ctx, 1); if (!Array.isArray(m)) r.fail('moves'); out.moves = m; }
  if (f & 32) { const a = readValue(r, ctx, 1); if (!Array.isArray(a)) r.fail('arrows'); out.arrows = a; }
  if (f & 64) {
    const o = readValue(r, ctx, 1);
    if (!o || typeof o !== 'object' || Array.isArray(o)) r.fail('extra');
    for (const k of Object.keys(o)) { if (READ_KEYS.has(k)) r.fail(`extra key ${k}`); out[k] = o[k]; }
  }
  return out;
}

// ---------------------------------------------------------------- the frame
// header: u8 MAGIC, u8 VERSION, u32 tick, u8 flags (1 hold tick, 2 roster events, 4 Styles AI calls), u8 nSeats
// per seat: u8 kind (0 none, 1 human, 2 ai, 3 idle); human: InputFrame (input.js); ai: read (writeRead), u8 nOps, ops
// [flags 4] u16 n, ops (explicit who)        [flags 2] u8 n, (u8 type 1, u8 slot, u8 controller)
export function writeHeader(w, tick, flags, nSeats) { w.u8(MAGIC).u8(VERSION).u32(tick).u8(flags).u8(nSeats); }
export function encodeFrame(fr, ctx = {}) {
  const w = new Writer(128), seats = fr.seats || [], ops = fr.styleOps || [], ev = fr.events || [];
  const flags = (fr.hold ? 1 : 0) | (ev.length ? 2 : 0) | (ops.length ? 4 : 0);
  writeHeader(w, fr.tick, flags, seats.length);
  seats.forEach((s, i) => writeSeat(w, s, ctx, ctx.seatAthletes ? ctx.seatAthletes[i] : -1));
  if (ops.length) writeStyleOps(w, ops, ctx);
  if (ev.length) writeEvents(w, ev);
  return w.done();
}
export function writeSeat(w, s, ctx = {}, selfIdx = -1) {
  const k = KIND.indexOf(s.kind);
  if (k < 0) throw new FrameError(`seat kind ${s.kind}`);
  w.u8(k);
  if (s.kind === 'human') writeInput(w, s.input);
  else if (s.kind === 'ai') {
    writeRead(w, s.read, ctx);
    const ops = s.ops || [];
    if (ops.length > 255) throw new FrameError('too many seat ops');
    w.u8(ops.length); for (const o of ops) writeOpObj(w, o, ctx, selfIdx);
  }
}
export function writeStyleOps(w, ops, ctx = {}) {
  if (ops.length > MAX_STYLE_OPS) throw new FrameError('too many Styles AI ops');
  w.u16(ops.length); for (const o of ops) writeOpObj(w, o, ctx, -1);
}
export function writeEvents(w, ev) {
  if (ev.length > 255) throw new FrameError('too many events');
  w.u8(ev.length);
  for (const e of ev) {
    // (type 2, 'resize': both teams grow to `size` a side - play/roster.js; the slot byte carries the size)
    if (e.type === 'resize') { if (!(e.size >= 1 && e.size <= 8)) throw new FrameError(`resize ${e.size}`); w.u8(2).u8(e.size).u8(0); continue; }
    const c = CONTROLLERS.indexOf(e.controller); if (e.type !== 'controller' || c < 0) throw new FrameError(`event ${e.type}/${e.controller}`); w.u8(1).u8(e.slot).u8(c);
  }
}
// opts: { nSeats (required count, or null = any), world (resolve indices), tick (expected) }
export function decodeFrame(bytes, opts = {}) {
  const r = new Reader(bytes), ctx = { world: opts.world || null };
  if (r.u8() !== MAGIC) r.fail('magic');
  const v = r.u8(); if (v !== VERSION) r.fail(`version ${v}`);
  const tick = r.u32(), flags = r.u8(), nSeats = r.u8();
  if (flags & ~7) r.fail(`flags ${flags}`);
  if (opts.tick != null && tick !== opts.tick >>> 0) r.fail(`tick ${tick}, expected ${opts.tick}`);
  if (opts.nSeats != null && nSeats !== opts.nSeats) r.fail(`seats ${nSeats}, expected ${opts.nSeats}`);
  const seats = new Array(nSeats);
  for (let i = 0; i < nSeats; i++) {
    const k = r.u8(); if (k >= KIND.length) r.fail(`seat kind ${k}`);
    const s = { kind: KIND[k] };
    if (s.kind === 'human') s.input = readInput(r);
    else if (s.kind === 'ai') {
      s.read = readRead(r, ctx);
      const n = r.u8(); s.ops = new Array(n);
      for (let j = 0; j < n; j++) s.ops[j] = readOp(r, ctx, true);
    }
    seats[i] = s;
  }
  const styleOps = [];
  if (flags & 4) {
    const n = r.u16(); if (n === 0 || n > MAX_STYLE_OPS) r.fail(`style ops ${n}`);
    for (let j = 0; j < n; j++) styleOps.push(readOp(r, ctx, false));
  }
  const events = [];
  if (flags & 2) {
    const n = r.u8(); if (n === 0) r.fail('empty events');
    for (let j = 0; j < n; j++) {
      const ty = r.u8(), slot = r.u8(), c = r.u8();
      if (ty === 2) { if (slot < 1 || slot > 8 || c !== 0) r.fail(`resize ${slot}`); events.push({ type: 'resize', size: slot }); continue; }
      if (ty !== 1) r.fail(`event type ${ty}`);
      if (slot >= nSeats) r.fail(`event slot ${slot}`);
      if (c >= CONTROLLERS.length) r.fail(`controller ${c}`);
      events.push({ type: 'controller', slot, controller: CONTROLLERS[c] });
    }
  }
  if (r.left !== 0) r.fail(`${r.left} trailing bytes`);
  return { tick, hold: !!(flags & 1), seats, styleOps, events };
}
// the tick a frame is for, without decoding it (for routing / logs); throws on a short or foreign frame
export function frameTick(bytes) {
  const r = new Reader(bytes);
  if (r.u8() !== MAGIC) r.fail('magic');
  r.u8(); return r.u32();
}
