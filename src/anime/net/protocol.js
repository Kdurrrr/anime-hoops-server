// The anime game's wire protocol (directive 09, Agent 02): message types and codecs shared by the server
// (server/*) and the browser client. Pure ES module: no Node-only and no DOM-only imports (TextEncoder,
// TextDecoder, DataView and Uint8Array exist in both).
//
// Framing (MP-AUDIT c.1): every message is ONE binary WebSocket message whose first byte is the type.
//   - hot path (input, tick, hash, ping/pong, ack, join chunks, view snapshots): fixed little-endian binary;
//   - rare control messages: the type byte followed by UTF-8 JSON (one object).
// Decoding untrusted bytes never throws anything but ProtocolError: every length and count is checked against
// the bytes actually present and against the caps in LIMITS, unknown types and (client -> server) unknown fields
// are rejected. docs/anime/net-server.md lists every message with its bytes.

export const PROTOCOL_VERSION = 1;

export const T = Object.freeze({
  // client -> server
  HELLO: 1, RESUME: 2, PING: 3, INPUT: 4, ROOM_CREATE: 5, ROOM_JOIN: 6, ROOM_LEAVE: 7,
  SLOT_REQUEST: 8, SLOT_RELEASE: 9, STYLE_PICK: 10, SPECTATE: 11, LIST: 12, VIEW_SUB: 13, ADMIN: 14,
  SEAT_AI: 15,                    // { slot, on }: the AI on a seat nobody holds, on or off (off = an open seat that waits for a player)
  // the world (directive 11, W1; docs/anime/WORLD-PLAN.md): the plaza, world rooms with phases, the host, profiles
  WORLD_ENTER: 16,                // {}: put this session in a plaza (the public waiting area); a world client from now on
  ROOM_CONFIG: 17,                // host: { name?, stage?, format?, jerseys?, aiReplace?, midJoin?, loadoutPolicy?, maxPlayers?, public?, special? }
  ROOM_SLOTS: 18,                 // host, lobby: { plan: [{ team, pos?, ctl: 'ai' | 'vacant' | 'open' }] }
  MATCH_START: 19, MATCH_END: 20, // host: {}
  HOST_TRANSFER: 21,              // host: { to: session id }
  PROFILE_SET: 22,                // { name?, outfit? }
  LOADOUT_SET: 23,                // { style, zone }
  ROOM_ASSIGN: 24,                // host, lobby: { to: session id, team?: 0 | 1 } - put a member on a team (no team: unassigned)
  CHAT: 25,                       // { text }: a chat line to everybody in your room or plaza (the user's request 2026-12-07)
  // server -> client
  WELCOME: 64, ROOM_LIST: 65, JOIN_STATE: 66, JOIN_CHUNK: 67, TICK: 68, HASH: 69, VIEW_SNAP: 70,
  ROSTER_EVENT: 71, REJECT: 72, PONG: 73, INPUT_ACK: 74, ROOM_STATE: 75, ADMIN_REPLY: 76,
  MEMBERS: 77,                    // { room, full?: true, members?: [member] } | { room, set: [member] } | { room, gone: [id] }
  ROOM_INFO: 78,                  // a world room's (or plaza's) state: { room, kind, name, phase, stage, nextStage, host, config, plan, ... }
  CHAT_LINE: 79,                  // { room, from, name, text, t }: a chat line someone in your room sent
});
export const TYPE_NAME = Object.freeze(Object.fromEntries(Object.entries(T).map(([k, v]) => [v, k.toLowerCase().replace(/_(\w)/g, (_, c) => c.toUpperCase())])));
const CLIENT_TYPES = new Set([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18, 19, 20, 21, 22, 23, 24, 25]);
const SERVER_TYPES = new Set([64, 65, 66, 67, 68, 69, 70, 71, 72, 73, 74, 75, 76, 77, 78, 79]);

export const LIMITS = Object.freeze({
  maxChat: 120,             // characters in one chat line
  maxMessage: 65536,        // bytes in one WebSocket message (the server's maxPayload default too)
  maxInputFrames: 4,        // frames in one input packet (the newest + up to 3 redundant)
  maxFrameBytes: 16,        // one InputFrame (MP-AUDIT 4: typically 4, at most 10)
  maxTickBytes: 8192,       // one tick frame payload
  maxChunkFrames: 2048,     // tick frames in one join chunk
  maxJson: 32768,           // JSON body bytes
  maxArray: 64,             // any JSON array we accept
  maxDepth: 8,              // nesting of free-form JSON (config, view)
  maxSlots: 16,             // seat indices are 0..15
  maxName: 24, maxRoomName: 32, maxId: 16, maxToken: 64, maxStyleId: 24, maxReason: 48, maxDetail: 200,
});

export const MODES = Object.freeze({ '1v1': 2, '2v2': 4, '3v3': 6, '5v5': 10 });
export const AI_FILL = Object.freeze(['fill', 'open']);   // a new room's seats: the AI plays the free ones, or they stay open and wait for players
export const DIFFICULTIES = Object.freeze(['easy', 'normal', 'hard']);
export const CONTROLLERS = Object.freeze(['human', 'ai', 'recovery', 'cinematic', 'vacant']);
export const ADMIN_OPS = Object.freeze(['stats', 'sessions', 'newGame', 'seat', 'kick', 'drop', 'closeRoom', 'flood']);
export const VIEW_FMT = Object.freeze({ JSON: 0, ROOM: 1 });
// the world (directive 11)
export const STAGES = Object.freeze(['court', 'beach', 'forest']);
export const FORMATS = Object.freeze(['1v1', '2v2', '3v3', '5v5']);
export const ROOM_PHASES = Object.freeze(['lobby', 'starting', 'match', 'results']);
export const LOADOUT_POLICIES = Object.freeze(['deadBall', 'never']);
export const PLAN_CTL = Object.freeze(['ai', 'vacant', 'open']);   // a plan slot: the AI plays it, it stays empty, or it is for a human
export const POSITIONS = Object.freeze(['PG', 'SG', 'SF', 'PF', 'C']);
export const MAX_PLAYERS = 12;                                     // humans in one world room (players + spectators)

// Application close codes (4000-4999 are ours by RFC 6455 7.4.2).
export const CLOSE_APP = Object.freeze({
  PROTOCOL_VERSION: 4001, BUILD_MISMATCH: 4002, AUTH: 4003, RESUME_EXPIRED: 4004, REPLACED: 4005,
  HELLO_TIMEOUT: 4006, STRIKES: 4008, KICKED: 4010, SERVER_FULL: 4013,
});

// Reject reasons (REJECT.reason). Anything a client did wrong or asked for and did not get.
export const REASON = Object.freeze({
  HELLO_FIRST: 'hello-first', PROTOCOL_VERSION: 'protocol-version', BUILD_MISMATCH: 'build-mismatch', AUTH: 'auth',
  RESUME_EXPIRED: 'resume-expired', MALFORMED: 'malformed', RATE_LIMIT: 'rate-limit', NOT_IN_ROOM: 'not-in-room',
  NO_SUCH_ROOM: 'no-such-room', ROOM_FULL: 'room-full', SERVER_FULL: 'server-full', NOT_SEATED: 'not-seated',
  NOT_YOUR_SEAT: 'not-your-seat', SEAT_TAKEN: 'seat-taken', NO_FREE_SEAT: 'no-free-seat', BAD_SEAT: 'bad-seat',
  ALREADY_SEATED: 'already-seated', TEAM_CHOICE: 'team-choice-off', TICK_WINDOW: 'tick-window', BAD_FRAME: 'bad-frame',
  BAD_STYLE: 'bad-style', ADMIN_DISABLED: 'admin-disabled', NOT_ADMIN: 'not-admin', ROOM_LIMIT: 'room-limit',
  ROOM_CLOSED: 'room-closed', ROOM_ERROR: 'room-error', ALREADY: 'already', SPECTATOR: 'spectator',
  AI_CONTROL: 'ai-control-off',
  // the world (directive 11)
  NOT_HOST: 'not-host',                 // a host-only message from someone else
  NOT_WORLD: 'not-world-room',          // a world message in a legacy room, or a room message in the plaza
  WRONG_PHASE: 'wrong-phase',           // e.g. room.slots / match.start outside the lobby, match.end outside a match
  STAGE_QUEUED: 'stage-queued',         // room.config stage during a match: kept as nextStage, applied after the match
  BAD_CONFIG: 'bad-config', BAD_PLAN: 'bad-plan', PLAN_EMPTY: 'plan-empty',   // match.start: nobody claimed a slot and not both teams have AI
  CANNOT_SHRINK: 'cannot-shrink',       // a smaller format mid-match (a match only grows)
  MID_JOIN_OFF: 'mid-join-off',         // slot.request mid-match in a room with midJoin off
  BAD_OUTFIT: 'bad-outfit', BAD_LOADOUT: 'bad-loadout',
  LOADOUT_LOCKED: 'loadout-locked',     // loadout.set mid-match with loadoutPolicy 'never'
  NO_SUCH_MEMBER: 'no-such-member',
});

export class ProtocolError extends Error {
  constructor(code, detail = '') { super(detail ? `${code}: ${detail}` : code); this.name = 'ProtocolError'; this.code = code; this.detail = detail; }
}
const fail = (code, detail) => { throw new ProtocolError(code, detail); };

const enc = new TextEncoder();
const dec = new TextDecoder('utf-8', { fatal: true });

function asBytes(b) {
  if (b instanceof Uint8Array) return b;
  if (b instanceof ArrayBuffer) return new Uint8Array(b);
  if (ArrayBuffer.isView(b)) return new Uint8Array(b.buffer, b.byteOffset, b.byteLength);
  return fail('not-bytes');
}
const view = (u8) => new DataView(u8.buffer, u8.byteOffset, u8.byteLength);
const u32ok = (n) => Number.isInteger(n) && n >= 0 && n <= 0xffffffff;

// ---------------------------------------------------------------------------------------------- JSON schemas
// A field spec is [kind, a, b, optional]. kinds: int(min,max) intn(min,max: or null) str(min,max[,re]) bool enum(list) slot('auto'|int)
// seatSpec('auto'|'none'|int) any (free-form JSON, depth-capped) arr(itemSpec, max) obj(schema)
const opt = (spec) => Object.assign([...spec], { optional: true });
const ZONE_RE = /^[A-Za-z0-9_.-]+$/;
const ID_RE = /^[A-Za-z0-9*_-]+$/, TOKEN_RE = /^[A-Za-z0-9_-]+$/, BUILD_RE = /^[0-9A-Za-z]+$/, STYLE_RE = /^[a-z0-9_-]+$/;
const S = {
  int: (min, max) => ['int', min, max],
  str: (min, max, re) => ['str', min, max, re],
  bool: () => ['bool'],
  en: (list) => ['enum', list],
};
const seatSpec = ['seat'];
const slotSpec = ['slot'];
// a strict object (client -> server): unknown keys are an error, optional fields may be missing
const sobj = (schema) => ['sobj', schema];
const planSpec = ['arr', sobj({ team: S.int(0, 1), pos: opt(S.en(POSITIONS)), ctl: S.en(PLAN_CTL) }), 10];
const worldRoomFields = {
  stage: opt(S.en(STAGES)), format: opt(S.en(FORMATS)), jerseys: opt(S.bool()), aiReplace: opt(S.bool()), midJoin: opt(S.bool()),
  loadoutPolicy: opt(S.en(LOADOUT_POLICIES)), maxPlayers: opt(S.int(1, MAX_PLAYERS)),
  // restricted Styles the host turns on (a private room; the server's policy decides - docs/anime/skarp.md)
  special: opt(['arr', S.str(1, LIMITS.maxStyleId, STYLE_RE), 4]),
};

// client -> server: strict (unknown fields are an error)
const C_SCHEMA = {
  [T.HELLO]: { v: S.int(0, 65535), build: S.str(1, 64, BUILD_RE), name: opt(S.str(0, LIMITS.maxName)), admin: opt(S.str(0, 128)) },
  [T.RESUME]: { v: S.int(0, 65535), build: S.str(1, 64, BUILD_RE), token: S.str(16, LIMITS.maxToken, TOKEN_RE) },
  // (with `mode`: a legacy match room - plays at once, AI fill, auto rematch; without: a world room that opens in its lobby)
  [T.ROOM_CREATE]: { name: opt(S.str(1, LIMITS.maxRoomName)), mode: opt(S.en(Object.keys(MODES))), difficulty: opt(S.en(DIFFICULTIES)), public: opt(S.bool()), seat: opt(seatSpec), ai: opt(S.en(AI_FILL)), ...worldRoomFields, plan: opt(planSpec) },
  [T.ROOM_JOIN]: { room: S.str(1, LIMITS.maxId, ID_RE), seat: opt(seatSpec), light: opt(S.bool()), mode: opt(S.en(Object.keys(MODES))) },
  [T.ROOM_LEAVE]: {},
  [T.SLOT_REQUEST]: { slot: slotSpec, team: opt(S.int(0, 1)) },
  [T.SLOT_RELEASE]: {},
  [T.STYLE_PICK]: { slot: S.int(0, LIMITS.maxSlots - 1), styleId: S.str(1, LIMITS.maxStyleId, STYLE_RE) },
  [T.SPECTATE]: { room: opt(S.str(1, LIMITS.maxId, ID_RE)), light: opt(S.bool()), on: opt(S.bool()) },   // (no room: watch / stop watching in your own room)
  [T.LIST]: {},
  [T.VIEW_SUB]: { on: S.bool() },
  [T.SEAT_AI]: { slot: S.int(0, LIMITS.maxSlots - 1), on: S.bool() },
  [T.ADMIN]: {
    op: S.en(ADMIN_OPS), room: opt(S.str(1, LIMITS.maxId, ID_RE)), slot: opt(S.int(0, LIMITS.maxSlots - 1)),
    controller: opt(S.en(CONTROLLERS)), session: opt(S.str(1, LIMITS.maxId, ID_RE)), seed: opt(S.int(0, 0xffffffff)),
    bytes: opt(S.int(0, 64 * 1024 * 1024)),
  },
  [T.WORLD_ENTER]: {},
  [T.ROOM_CONFIG]: { name: opt(S.str(1, LIMITS.maxRoomName)), public: opt(S.bool()), ...worldRoomFields },
  [T.ROOM_SLOTS]: { plan: planSpec },
  [T.MATCH_START]: {}, [T.MATCH_END]: {},
  [T.HOST_TRANSFER]: { to: S.str(1, LIMITS.maxId, ID_RE) },
  [T.PROFILE_SET]: { name: opt(S.str(0, LIMITS.maxName)), outfit: opt(['any']) },
  [T.LOADOUT_SET]: { style: S.str(1, LIMITS.maxStyleId, STYLE_RE), zone: S.str(1, 48, ZONE_RE) },
  [T.ROOM_ASSIGN]: { to: S.str(1, LIMITS.maxId, ID_RE), team: opt(S.int(0, 1)) },
  [T.CHAT]: { text: S.str(1, LIMITS.maxChat) },
};
// server -> client: the required fields are checked; extra fields are allowed (newer servers may add some)
// (a lobby seat has no team - pickup ball: team null; directive 11, I1. A match seat is 0 or 1)
// (a lobby seat whose athlete left is a tombstone, controller 'gone': the server leaves them out of its rosters, but a
// client takes one rather than refuse the whole join state)
const SEAT_CONTROLLERS = Object.freeze([...CONTROLLERS, 'gone']);
const seatObj = ['obj', { slot: S.int(0, LIMITS.maxSlots - 1), team: ['intn', 0, 1], controller: S.en(SEAT_CONTROLLERS) }];
const S_SCHEMA = {
  [T.WELCOME]: { session: S.str(1, LIMITS.maxId), token: S.str(16, LIMITS.maxToken), protocol: S.int(0, 65535), build: S.str(1, 64), tickRate: S.int(1, 240) },
  [T.ROOM_LIST]: { rooms: ['arr', ['obj', { id: S.str(1, LIMITS.maxId), mode: S.str(1, 8) }], LIMITS.maxArray] },
  [T.JOIN_STATE]: { room: S.str(1, LIMITS.maxId), config: ['any'], roster: ['arr', seatObj, LIMITS.maxSlots], startTick: S.int(0, 0xffffffff), nowTick: S.int(0, 0xffffffff) },
  [T.ROSTER_EVENT]: { kind: S.str(1, 32) },
  [T.REJECT]: { reason: S.str(1, LIMITS.maxReason) },
  [T.ROOM_STATE]: { role: S.str(1, 16) },
  [T.ADMIN_REPLY]: { op: S.str(1, 16), ok: S.bool() },
  [T.MEMBERS]: { room: S.str(1, LIMITS.maxId) },
  [T.ROOM_INFO]: { room: S.str(1, LIMITS.maxId), phase: S.en(ROOM_PHASES) },
  [T.CHAT_LINE]: { from: S.str(1, LIMITS.maxId), text: S.str(1, LIMITS.maxChat) },
};

function depthOk(v, d) {
  if (d > LIMITS.maxDepth) return false;
  if (Array.isArray(v)) { if (v.length > 4096) return false; for (const x of v) if (!depthOk(x, d + 1)) return false; return true; }
  if (v && typeof v === 'object') { for (const k in v) if (!depthOk(v[k], d + 1)) return false; return true; }
  return true;
}

function checkField(key, spec, v) {
  const [kind, a, b, c] = spec;
  switch (kind) {
    case 'int': if (!Number.isInteger(v) || v < a || v > b) fail('bad-field', key); return v;
    case 'intn': if (v !== null && (!Number.isInteger(v) || v < a || v > b)) fail('bad-field', key); return v;
    case 'str': if (typeof v !== 'string' || v.length < a || v.length > b || (c && !c.test(v))) fail('bad-field', key); return v;
    case 'bool': if (typeof v !== 'boolean') fail('bad-field', key); return v;
    case 'enum': if (typeof v !== 'string' || !a.includes(v)) fail('bad-field', key); return v;
    case 'slot': if (v === 'auto' || (Number.isInteger(v) && v >= 0 && v < LIMITS.maxSlots)) return v; return fail('bad-field', key);
    case 'seat': if (v === 'auto' || v === 'none' || (Number.isInteger(v) && v >= 0 && v < LIMITS.maxSlots)) return v; return fail('bad-field', key);
    case 'any': if (!depthOk(v, 0)) fail('bad-field', key); return v;
    case 'arr':
      if (!Array.isArray(v) || v.length > b) fail('bad-field', key);
      return v.map((x, i) => checkField(`${key}[${i}]`, a, x));
    case 'obj':
      if (!v || typeof v !== 'object' || Array.isArray(v)) fail('bad-field', key);
      for (const k of Object.keys(a)) checkField(`${key}.${k}`, a[k], v[k]);
      if (!depthOk(v, 0)) fail('bad-field', key);
      return v;
    case 'sobj': {
      if (!v || typeof v !== 'object' || Array.isArray(v)) fail('bad-field', key);
      const out = {};
      for (const k of Object.keys(v)) if (!Object.prototype.hasOwnProperty.call(a, k)) fail('unknown-field', `${key}.${k}`.slice(0, 32));
      for (const [k, sp] of Object.entries(a)) { if (v[k] === undefined) { if (sp.optional) continue; fail('missing-field', `${key}.${k}`); } out[k] = checkField(`${key}.${k}`, sp, v[k]); }
      return out;
    }
    default: return fail('bad-schema', key);
  }
}

function validate(type, obj, strict) {
  const schema = (strict ? C_SCHEMA : S_SCHEMA)[type];
  if (!obj || typeof obj !== 'object' || Array.isArray(obj)) fail('not-object');
  const out = {};
  for (const k of Object.keys(obj)) {
    if (!Object.prototype.hasOwnProperty.call(schema, k)) {
      if (strict) fail('unknown-field', k.slice(0, 32));
      if (k === '__proto__' || k === 'constructor' || k === 'prototype') continue;
      if (!depthOk(obj[k], 1)) fail('bad-field', k.slice(0, 32));
      out[k] = obj[k];
    }
  }
  for (const [k, spec] of Object.entries(schema)) {
    const v = obj[k];
    if (v === undefined) { if (spec.optional) continue; fail('missing-field', k); }
    out[k] = checkField(k, spec, v);
  }
  return out;
}

// --------------------------------------------------------------------------------------------------- encoders
function json(type, obj) {
  const body = enc.encode(JSON.stringify(obj));
  if (body.length > LIMITS.maxJson) fail('too-large', 'json body');
  const out = new Uint8Array(1 + body.length); out[0] = type; out.set(body, 1); return out;
}
/** Any JSON control message: encodeJson(T.HELLO, { v, build }) */
export function encodeJson(type, obj) {
  if (!C_SCHEMA[type] && !S_SCHEMA[type]) fail('unknown-type', String(type));
  return json(type, obj);
}

export function encodePing(t) { const o = new Uint8Array(5); const d = view(o); o[0] = T.PING; d.setUint32(1, t >>> 0, true); return o; }
export function encodePong(t, serverTick) { const o = new Uint8Array(9); const d = view(o); o[0] = T.PONG; d.setUint32(1, t >>> 0, true); d.setUint32(5, serverTick >>> 0, true); return o; }
export function encodeHash(tick, h) { const o = new Uint8Array(9); const d = view(o); o[0] = T.HASH; d.setUint32(1, tick >>> 0, true); d.setUint32(5, h >>> 0, true); return o; }
export function encodeAck(seq, tick) { const o = new Uint8Array(9); const d = view(o); o[0] = T.INPUT_ACK; d.setUint32(1, seq >>> 0, true); d.setUint32(5, tick >>> 0, true); return o; }

/**
 * Input packet. frames: Uint8Array[] oldest first; seq / tick are those of the NEWEST frame, frame i has
 * seq - (n-1-i) and tick - (n-1-i) (one frame per client tick).
 * bytes: u8 type, u8 slot, u32 seq, u32 tick, u8 n, n x (u8 len, len bytes)
 */
export function encodeInput({ slot, seq, tick, frames }) {
  const n = frames.length;
  if (n < 1 || n > LIMITS.maxInputFrames) fail('bad-count', 'input frames');
  let size = 11; for (const f of frames) { if (f.length < 1 || f.length > LIMITS.maxFrameBytes) fail('bad-length', 'input frame'); size += 1 + f.length; }
  const o = new Uint8Array(size), d = view(o);
  o[0] = T.INPUT; o[1] = slot; d.setUint32(2, seq >>> 0, true); d.setUint32(6, tick >>> 0, true); o[10] = n;
  let p = 11; for (const f of frames) { o[p++] = f.length; o.set(f, p); p += f.length; }
  return o;
}
/** bytes: u8 type, u32 tick, payload (the room's encoded tick frame, 1..maxTickBytes) */
export function encodeTick(tick, payload) {
  if (payload.length < 1 || payload.length > LIMITS.maxTickBytes) fail('bad-length', 'tick payload');
  const o = new Uint8Array(5 + payload.length); o[0] = T.TICK; view(o).setUint32(1, tick >>> 0, true); o.set(payload, 5); return o;
}
/** bytes: u8 type, u32 firstTick, u16 n, n x (u16 len, len bytes); frames are consecutive ticks from firstTick */
export function encodeChunk(firstTick, frames) {
  if (frames.length < 1 || frames.length > LIMITS.maxChunkFrames) fail('bad-count', 'chunk frames');
  let size = 7; for (const f of frames) size += 2 + f.length;
  if (size > LIMITS.maxMessage) fail('too-large', 'chunk');
  const o = new Uint8Array(size), d = view(o);
  o[0] = T.JOIN_CHUNK; d.setUint32(1, firstTick >>> 0, true); d.setUint16(5, frames.length, true);
  let p = 7; for (const f of frames) { if (f.length < 1 || f.length > LIMITS.maxTickBytes) fail('bad-length', 'chunk frame'); d.setUint16(p, f.length, true); o.set(f, p + 2); p += 2 + f.length; }
  return o;
}
/** How many of frames[from..] fit in one chunk message. */
export function chunkFit(frames, from, maxBytes = LIMITS.maxMessage) {
  let size = 7, n = 0;
  for (let i = from; i < frames.length && n < LIMITS.maxChunkFrames; i++) { const s = 2 + frames[i].length; if (size + s > maxBytes) break; size += s; n++; }
  return n;
}
/** bytes: u8 type, u32 tick, u8 fmt, payload. fmt 0 = UTF-8 JSON of room.view(); fmt 1 = the room's own binary. */
export function encodeViewSnap(tick, viewObjOrBytes, fmt = VIEW_FMT.JSON) {
  const body = fmt === VIEW_FMT.JSON ? enc.encode(JSON.stringify(viewObjOrBytes)) : asBytes(viewObjOrBytes);
  if (body.length > LIMITS.maxMessage - 6) fail('too-large', 'view');
  const o = new Uint8Array(6 + body.length); o[0] = T.VIEW_SNAP; view(o).setUint32(1, tick >>> 0, true); o[5] = fmt; o.set(body, 6); return o;
}

// --------------------------------------------------------------------------------------------------- decoder
/**
 * decode(bytes, from) -> { type, kind, ...fields } for binary, { type, kind, data } for JSON.
 * from: 'client' (the server decoding what a client sent) or 'server' (a client decoding what the server sent).
 * Throws ProtocolError only.
 */
export function decode(bytes, from) {
  let u8;
  try { u8 = asBytes(bytes); } catch (e) { if (e instanceof ProtocolError) throw e; fail('not-bytes'); }
  if (u8.length === 0) fail('empty');
  if (u8.length > LIMITS.maxMessage) fail('too-large');
  const type = u8[0];
  const allowed = from === 'client' ? CLIENT_TYPES : from === 'server' ? SERVER_TYPES : null;
  if (!allowed) fail('bad-direction');
  if (!allowed.has(type)) fail(CLIENT_TYPES.has(type) || SERVER_TYPES.has(type) ? 'wrong-direction' : 'unknown-type', String(type));
  const kind = TYPE_NAME[type];
  const d = view(u8);
  const need = (n) => { if (u8.length < n) fail('truncated', kind); };
  const exact = (n) => { if (u8.length < n) fail('truncated', kind); if (u8.length > n) fail('trailing', kind); };
  switch (type) {
    case T.PING: exact(5); return { type, kind, t: d.getUint32(1, true) };
    case T.PONG: exact(9); return { type, kind, t: d.getUint32(1, true), serverTick: d.getUint32(5, true) };
    case T.HASH: exact(9); return { type, kind, tick: d.getUint32(1, true), hash: d.getUint32(5, true) };
    case T.INPUT_ACK: exact(9); return { type, kind, seq: d.getUint32(1, true), tick: d.getUint32(5, true) };
    case T.INPUT: {
      need(11);
      const slot = u8[1], seq = d.getUint32(2, true), tick = d.getUint32(6, true), n = u8[10];
      if (slot >= LIMITS.maxSlots) fail('bad-field', 'slot');
      if (n < 1 || n > LIMITS.maxInputFrames) fail('bad-count', 'input frames');
      if (seq < n - 1 || tick < n - 1) fail('bad-field', 'seq/tick underflow');
      const frames = []; let p = 11;
      for (let i = 0; i < n; i++) {
        if (p >= u8.length) fail('truncated', kind);
        const len = u8[p++];
        if (len < 1 || len > LIMITS.maxFrameBytes) fail('bad-length', 'input frame');
        if (p + len > u8.length) fail('truncated', kind);
        frames.push(u8.subarray(p, p + len)); p += len;
      }
      if (p !== u8.length) fail('trailing', kind);
      return { type, kind, slot, seq, tick, frames };
    }
    case T.TICK: {
      need(6);
      if (u8.length - 5 > LIMITS.maxTickBytes) fail('too-large', kind);
      return { type, kind, tick: d.getUint32(1, true), payload: u8.subarray(5) };
    }
    case T.JOIN_CHUNK: {
      need(7);
      const firstTick = d.getUint32(1, true), n = d.getUint16(5, true);
      if (n < 1 || n > LIMITS.maxChunkFrames) fail('bad-count', 'chunk frames');
      if (firstTick + n - 1 > 0xffffffff) fail('bad-field', 'firstTick');
      const frames = []; let p = 7;
      for (let i = 0; i < n; i++) {
        if (p + 2 > u8.length) fail('truncated', kind);
        const len = d.getUint16(p, true); p += 2;
        if (len < 1 || len > LIMITS.maxTickBytes) fail('bad-length', 'chunk frame');
        if (p + len > u8.length) fail('truncated', kind);
        frames.push(u8.subarray(p, p + len)); p += len;
      }
      if (p !== u8.length) fail('trailing', kind);
      return { type, kind, firstTick, frames };
    }
    case T.VIEW_SNAP: {
      need(6);
      const tick = d.getUint32(1, true), fmt = u8[5], body = u8.subarray(6);
      if (fmt === VIEW_FMT.JSON) return { type, kind, tick, fmt, view: parseJson(body, kind, true) };
      if (fmt === VIEW_FMT.ROOM) return { type, kind, tick, fmt, bytes: body };
      return fail('bad-field', 'view fmt');
    }
    default: {
      // JSON control messages
      const strict = from === 'client';
      const obj = parseJson(u8.subarray(1), kind, false);
      return { type, kind, data: validate(type, obj, strict) };
    }
  }
}

function parseJson(body, kind, freeForm) {
  if (body.length > LIMITS.maxJson && !freeForm) fail('too-large', kind);
  let text, obj;
  try { text = dec.decode(body); } catch { fail('bad-utf8', kind); }
  try { obj = JSON.parse(text); } catch { fail('bad-json', kind); }
  if (!obj || typeof obj !== 'object' || Array.isArray(obj)) fail('not-object', kind);
  if (!depthOk(obj, 0)) fail('too-deep', kind);
  return obj;
}

// ------------------------------------------------------------------------------------------------ small helpers
/** FNV-1a 32 over bytes, continuing from h (for digests of tick streams in tests and tools). */
export function fnv1a(bytes, h = 0x811c9dc5) {
  for (let i = 0; i < bytes.length; i++) { h ^= bytes[i]; h = Math.imul(h, 0x01000193) >>> 0; }
  return h >>> 0;
}
/** Display-name sanitiser (the server applies it; clients may too). Printable ASCII and Latin-1, trimmed. */
export function cleanName(s, max = LIMITS.maxName) {
  if (typeof s !== 'string') return '';
  let out = '';
  for (const ch of s) { const c = ch.codePointAt(0); if ((c >= 32 && c < 127) || (c >= 160 && c <= 0x24f)) out += ch; if (out.length >= max) break; }
  return out.trim();
}
export const isU32 = u32ok;
