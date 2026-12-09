// A small deterministic stand-in for src/anime/net/room.js (Agent 03), with the same contract (MP-PLAN.md "The
// room contract"), so the server is fully testable before the real room is merged. NOT the game: a few bodies on a
// court moved by input bits, one ball, a seeded AI on the authority, a score, a clock and an FNV-1a state hash.
// Integer-only state (1/256 ft fixed point), so it is bit-identical on every engine.
//
// Directive 11 (W1): it also speaks the world contract (WORLD-PLAN.md s.4), so the server's world rooms are testable
// before W2's lobby mode lands:
//   createRoom({ mode: 'lobby' | '1v1' | '2v2' | '3v3' | '5v5', stage, seed, seats: [{ seat?, team, pos, ctl, member?,
//               loadout: { style, zone } }], rules: { matchTicks? } })
//   room.roster(ev) -> { ok, reason? }   authority: queued, stamped into the next tick frame
//     ev: { type: 'seat.add', seat, member, loadout } | { type: 'seat.remove', seat }       (lobby)
//         { type: 'loadout', seat, style, zone } | { type: 'bench', seat } | { type: 'unbench', seat }
//   lobby: humans only, no score, anyone steals from anyone; a world match with rules.matchTicks ends (room.over).
//   A match seat made 'vacant' in cfg.seats starts benched (off the court: not stepped, never gets the ball).
//
// InputFrame (this fake's codec; the real one is A03's, MP-AUDIT 4):
//   byte 0 held bits: 1 up, 2 left, 4 down, 8 right, 16 sprint   (other bits must be 0)
//   byte 1 pressed edges: 1 shoot / steal, 2 pass                (other bits must be 0)
//   bytes 2..9 optional, ignored (so frames of 2-10 bytes are valid, like the real one's)
// Tick frame: u32 tick, u8 nSeats, per seat (u8 controller code, u8 len, len bytes), u8 nEvents, per event
//   (u8 slot, u8 code[, extra]): code 0..4 a controller; 16 seat.add (+u8 style, u8 zone); 17 seat.remove;
//   18 loadout (+u8 style, u8 zone); 19 bench; 20 unbench. Style / zone are indices into STYLE_IDS / ALL_ZONE_IDS, 255 none.
//   The seat entries are the seats AFTER this frame's events, in slot order.

// (directive 10: the twelve, alphabetical as before)
export const STYLE_IDS = Object.freeze(['ace', 'copycat', 'emperor', 'flash', 'giant', 'gold', 'jackpot', 'lock', 'phantom', 'sniper', 'star', 'thief']);
// the Zones the Styles register (core/style.js registerZone), for a server whose rooms are this fake; hidden ones apart
export const ZONE_IDS = Object.freeze(['ace.streetDribbler', 'emperor.vision', 'flash.speedDribble', 'giant.posterizer', 'gold.vision', 'jackpot.777',
  'lock.unbreakable', 'phantom.dime', 'phantom.shadow', 'sniper.limitless', 'sniper.quickDraw', 'star.animalistic', 'thief.devour']);
export const HIDDEN_ZONE_IDS = Object.freeze(['ace.formless']);
const ALL_ZONE_IDS = [...ZONE_IDS, ...HIDDEN_ZONE_IDS];
const SEATS = { '1v1': 2, '2v2': 4, '3v3': 6, '5v5': 10 };
const POS = { 1: ['PG'], 2: ['PG', 'SF'], 3: ['PG', 'SG', 'PF'], 5: ['PG', 'SG', 'SF', 'PF', 'C'] };
const CTRL = ['ai', 'human', 'recovery', 'cinematic', 'vacant'];
const CODE = Object.fromEntries(CTRL.map((c, i) => [c, i]));
const EV = { add: 16, remove: 17, loadout: 18, bench: 19, unbench: 20 };
const EV_NAME = { 16: 'seat.add', 17: 'seat.remove', 18: 'loadout', 19: 'bench', 20: 'unbench' };
const FT = 256, W = 47 * FT, H = 25 * FT, SPEED = 64, SHOT_TICKS = 30, GAME_TICKS = 26400;
const HOOP = [{ x: 42 * FT, y: 0 }, { x: -42 * FT, y: 0 }];   // team 0 attacks +x
const MAX_LOBBY = 16;

function rng(state) {   // mulberry32 on an object { s }
  let t = (state.s = (state.s + 0x6d2b79f5) >>> 0);
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return ((t ^ (t >>> 14)) >>> 0);
}
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const d2 = (a, b) => { const dx = (a.x - b.x) / FT, dy = (a.y - b.y) / FT; return dx * dx + dy * dy; };   // ft^2 (exact for these ranges)
const styleIdx = (id) => { const i = STYLE_IDS.indexOf(id); return i < 0 ? 255 : i; };
const zoneIdx = (id) => { const i = ALL_ZONE_IDS.indexOf(id); return i < 0 ? 255 : i; };

/** The server's policy for this codec: validation, what a missing frame becomes, how late frames merge. */
export const inputPolicy = {
  validate(b) {
    if (!(b instanceof Uint8Array) || b.length < 2 || b.length > 10) return 'bad-frame';
    if (b[0] & ~31) return 'bad-frame';
    if (b[1] & ~3) return 'bad-frame';
    return null;
  },
  repeat(b) { return Uint8Array.of(b[0], 0); },                     // keep held keys, never repeat an edge
  merge(list) { const out = Uint8Array.of(list[list.length - 1][0], 0); for (const f of list) out[1] |= f[1]; return out; },
};

/** Decodes a tick frame (tests inspect who drove which seat). events: { slot, controller } | { slot, type, style?, zone? } */
export function decodeFrame(bytes) {
  const u8 = bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes);
  const dv = new DataView(u8.buffer, u8.byteOffset, u8.byteLength);
  if (u8.length < 6) throw new Error('fake-room: short frame');
  const tick = dv.getUint32(0, true), n = u8[4], seats = [];
  let p = 5;
  for (let i = 0; i < n; i++) {
    if (p + 2 > u8.length) throw new Error('fake-room: truncated frame');
    const ctrl = u8[p], len = u8[p + 1]; p += 2;
    if (ctrl >= CTRL.length || p + len > u8.length) throw new Error('fake-room: bad seat entry');
    seats.push({ controller: CTRL[ctrl], bytes: u8.subarray(p, p + len) }); p += len;
  }
  if (p >= u8.length) throw new Error('fake-room: no event count');
  const ne = u8[p++], events = [];
  for (let i = 0; i < ne; i++) {
    if (p + 2 > u8.length) throw new Error('fake-room: truncated events');
    const slot = u8[p], code = u8[p + 1]; p += 2;
    if (code < CTRL.length) { events.push({ slot, controller: CTRL[code] }); continue; }
    const type = EV_NAME[code];
    if (!type) throw new Error('fake-room: bad event code');
    const e = { slot, type };
    if (code === EV.add || code === EV.loadout) {
      if (p + 2 > u8.length) throw new Error('fake-room: truncated event');
      e.style = u8[p] === 255 ? null : STYLE_IDS[u8[p]]; e.zone = u8[p + 1] === 255 ? null : ALL_ZONE_IDS[u8[p + 1]]; p += 2;
      if (e.style === undefined || e.zone === undefined) throw new Error('fake-room: bad loadout index');
    }
    events.push(e);
  }
  if (p !== u8.length) throw new Error('fake-room: trailing bytes');
  return { tick, seats, events };
}

export function createRoom(cfg = {}) {
  const { mode = '3v3', seed = 1, styles, difficulty = 'normal', authority = false, stage = 'court' } = cfg;
  const lobby = mode === 'lobby';
  const n0 = lobby ? 0 : SEATS[mode];
  if (!lobby && !n0) throw new Error(`fake-room: unknown mode ${mode}`);
  const per = n0 / 2;
  const matchTicks = !lobby && cfg.rules && Number.isInteger(cfg.rules.matchTicks) && cfg.rules.matchTicks > 0 ? cfg.rules.matchTicks : 0;
  const seats = [];                                // in slot order (lobby: the slots are the server's seat numbers)
  const newBody = (team, k) => ({ x: (team ? 1 : -1) * (6 + 6 * k) * FT, y: (k * 9 - 9) * FT, vx: 0, vy: 0, f: team ? 4 : 0, shoot: 0 });
  const cs = Array.isArray(cfg.seats) ? cfg.seats : null;
  if (lobby) {
    for (const [i, c] of (cs || []).entries()) {
      const slot = Number.isInteger(c && c.seat) ? c.seat : i;
      if (slot < 0 || slot >= MAX_LOBBY || seats.some((s) => s.slot === slot)) throw new Error(`fake-room: bad lobby seat ${slot}`);
      seats.push({ slot, team: slot % 2, pos: null, styleId: (c.loadout && STYLE_IDS.includes(c.loadout.style)) ? c.loadout.style : STYLE_IDS[(seed + slot) % STYLE_IDS.length],
        zoneId: c.loadout && ALL_ZONE_IDS.includes(c.loadout.zone) ? c.loadout.zone : null, controller: CTRL.includes(c.ctl) ? c.ctl : 'human', benched: false, body: newBody(slot % 2, slot % 3) });
    }
    seats.sort((a, b) => a.slot - b.slot);
  } else {
    for (let i = 0; i < n0; i++) {
      const team = i < per ? 0 : 1, k = i % per, c = cs && cs[i];
      const want = (styles && styles[i]) || (c && c.loadout && c.loadout.style);
      const ctl = c && CTRL.includes(c.ctl) ? c.ctl : 'ai';
      seats.push({ slot: i, team, pos: (c && c.pos) || POS[per][k], styleId: STYLE_IDS.includes(want) ? want : STYLE_IDS[(seed + i) % STYLE_IDS.length],
        zoneId: c && c.loadout && ALL_ZONE_IDS.includes(c.loadout.zone) ? c.loadout.zone : null, controller: ctl, benched: !!cs && ctl === 'vacant', body: newBody(team, k) });
    }
  }
  const st = { tick: 0, ball: { owner: lobby ? -1 : 0, x: 0, y: 0, vx: 0, vy: 0, shooter: -1 }, score: [0, 0], clock: matchTicks || GAME_TICKS, ended: false, sim: { s: seed >>> 0 } };
  const ai = { s: (seed ^ 0x9e3779b9) >>> 0 };     // authority only: never in the hash, replicas never run the AI
  const pending = new Map();                       // slot -> controller wanted (authority)
  const rosterQ = [];                              // roster events waiting for the next frame (authority)
  const log = [];
  const at = (slot) => seats.find((s) => s.slot === slot);
  const live = (s) => s && s.controller !== 'vacant' && !s.benched;
  const rival = (a, b) => lobby || a.team !== b.team;

  function aiFrame(me) {
    const body = me.body, team = me.team, b = st.ball, owner = b.owner >= 0 ? at(b.owner) : null;
    let tx, ty, press = 0;
    const r = rng(ai);
    if (b.owner === me.slot) {
      const h = HOOP[team]; tx = h.x; ty = h.y + ((r & 255) - 128) * 8;
      if (d2(body, h) < 400 && (r % 100) < 6) press |= 1;
      else if ((r % 1000) < 8) press |= 2;
    } else if (owner && !rival(owner, me)) {
      const h = HOOP[team]; tx = (h.x >> 1) + ((me.slot * 2971) % 9 - 4) * FT * 3; ty = ((me.slot % 3) - 1) * 12 * FT;
    } else if (owner) {
      tx = owner.body.x; ty = owner.body.y;
      if (d2(body, owner.body) < 4 && (r % 100) < 3) press |= 1;
    } else { tx = b.x; ty = b.y; }
    let held = 0; const dx = tx - body.x, dy = ty - body.y;
    if (dy < -FT) held |= 1; if (dx < -FT) held |= 2; if (dy > FT) held |= 4; if (dx > FT) held |= 8;
    if ((r >>> 8) % 4 === 0) held |= 16;
    return Uint8Array.of(held, press);
  }

  function stepBody(me, f) {
    const body = me.body;
    const held = f.length >= 2 ? f[0] : 0, press = f.length >= 2 ? f[1] : 0;
    let dx = ((held & 8) ? 1 : 0) - ((held & 2) ? 1 : 0), dy = ((held & 4) ? 1 : 0) - ((held & 1) ? 1 : 0);
    let sp = (held & 16) ? (SPEED * 3) >> 1 : SPEED;
    if (dx && dy) sp = (sp * 181) >> 8;
    body.vx += ((dx * sp) - body.vx) >> 2; body.vy += ((dy * sp) - body.vy) >> 2;
    body.x = clamp(body.x + body.vx, -W, W); body.y = clamp(body.y + body.vy, -H, H);
    if (dx || dy) body.f = (dy + 1) * 3 + (dx + 1);
    const b = st.ball, owner = b.owner >= 0 ? at(b.owner) : null;
    if (press & 1) {
      if (b.owner === me.slot && body.shoot === 0) { body.shoot = SHOT_TICKS; b.owner = -1; b.shooter = me.slot; }
      else if (owner && owner !== me && rival(owner, me) && d2(body, owner.body) < 4 && (rng(st.sim) % 100) < 25) b.owner = me.slot;
    }
    if ((press & 2) && b.owner === me.slot) {
      const mates = seats.filter((s) => s !== me && live(s) && (lobby || s.team === me.team));
      if (mates.length) b.owner = mates[rng(st.sim) % mates.length].slot;
    }
  }

  function stepWorld() {
    const b = st.ball;
    for (const me of seats) {
      const body = me.body;
      if (body.shoot > 0 && --body.shoot === 0 && b.shooter === me.slot) {
        const team = me.team, h = HOOP[team];
        b.shooter = -1;
        if ((rng(st.sim) % 100) < 45) {
          if (!lobby && !st.ended) st.score[team] += 2;
          const other = lobby ? null : seats.find((s) => s.team !== team && live(s));
          b.owner = other ? other.slot : -1; b.x = h.x; b.y = h.y; b.vx = 0; b.vy = 0;
        } else { b.owner = -1; b.x = h.x; b.y = h.y; b.vx = -((team ? -1 : 1) * ((rng(st.sim) % 48) + 16)); b.vy = (rng(st.sim) % 97) - 48; }
      }
    }
    const owner = b.owner >= 0 ? at(b.owner) : null;
    if (b.owner >= 0 && !live(owner)) b.owner = -1;                       // (the holder was benched / removed: the ball is loose)
    if (b.owner >= 0) { const o = owner.body; b.x = o.x; b.y = o.y; b.vx = 0; b.vy = 0; }
    else if (b.shooter < 0) {
      b.x = clamp(b.x + b.vx, -W, W); b.y = clamp(b.y + b.vy, -H, H); b.vx -= b.vx >> 4; b.vy -= b.vy >> 4;
      for (const s of seats) if (live(s) && d2(s.body, b) < 4) { b.owner = s.slot; break; }
    }
    if (matchTicks) { if (!st.ended && --st.clock <= 0) { st.clock = 0; st.ended = true; } }
    else if (--st.clock <= 0) st.clock = GAME_TICKS;
  }

  // the roster after a list of events, as { slot, controller } in slot order (produce writes the seat entries from it)
  function after(events) {
    const list = seats.map((s) => ({ slot: s.slot, controller: s.controller }));
    for (const e of events) {
      if (e.code === EV.add) { list.push({ slot: e.slot, controller: 'human' }); list.sort((a, b) => a.slot - b.slot); }
      else if (e.code === EV.remove) { const i = list.findIndex((x) => x.slot === e.slot); if (i >= 0) list.splice(i, 1); }
      else if (e.code < CTRL.length) { const x = list.find((y) => y.slot === e.slot); if (x) x.controller = CTRL[e.code]; }
    }
    return list;
  }
  function applyEvent(e) {
    if (e.controller) { const s = at(e.slot); if (!s) throw new Error('fake-room: event slot'); s.controller = e.controller; return; }
    if (e.type === 'seat.add') {
      if (!lobby || at(e.slot) || e.slot >= MAX_LOBBY) throw new Error('fake-room: bad seat.add');
      seats.push({ slot: e.slot, team: e.slot % 2, pos: null, styleId: e.style || STYLE_IDS[(seed + e.slot) % STYLE_IDS.length], zoneId: e.zone || null, controller: 'human', benched: false, body: newBody(e.slot % 2, e.slot % 3) });
      seats.sort((a, b) => a.slot - b.slot);
      return;
    }
    const s = at(e.slot);
    if (!s) throw new Error(`fake-room: ${e.type} for no seat ${e.slot}`);
    if (e.type === 'seat.remove') { seats.splice(seats.indexOf(s), 1); if (st.ball.owner === s.slot) st.ball.owner = -1; if (st.ball.shooter === s.slot) st.ball.shooter = -1; }
    else if (e.type === 'loadout') { if (e.style) s.styleId = e.style; s.zoneId = e.zone || null; }
    else if (e.type === 'bench') { s.benched = true; if (st.ball.owner === s.slot) st.ball.owner = -1; }
    else if (e.type === 'unbench') s.benched = false;
  }

  const scratch = { buf: new Int32Array(64) };
  const room = {
    get tick() { return st.tick; },
    seats,
    log,
    sim: null,
    mode, seed, difficulty, authority, stage,
    get over() { return st.ended; },
    setController(slot, kind) {
      if (!at(slot) || !CTRL.includes(kind)) throw new Error(`fake-room: bad setController ${slot} ${kind}`);
      pending.set(slot, kind);
    },
    /** AUTHORITY: a world roster event (WORLD-PLAN s.4), stamped into the next tick frame. */
    roster(ev) {
      if (!authority) return { ok: false, reason: 'replica' };
      const t = ev && ev.type, slot = ev && ev.seat;
      if (!Number.isInteger(slot) || slot < 0 || slot >= MAX_LOBBY) return { ok: false, reason: 'seat' };
      if (t === 'seat.add') { if (!lobby) return { ok: false, reason: 'not a lobby' }; rosterQ.push({ slot, code: EV.add, style: styleIdx(ev.loadout && ev.loadout.style), zone: zoneIdx(ev.loadout && ev.loadout.zone) }); }
      else if (t === 'seat.remove') { if (!lobby) return { ok: false, reason: 'not a lobby' }; rosterQ.push({ slot, code: EV.remove }); }
      else if (t === 'loadout') rosterQ.push({ slot, code: EV.loadout, style: styleIdx(ev.style), zone: zoneIdx(ev.zone) });
      else if (t === 'bench') rosterQ.push({ slot, code: EV.bench });
      else if (t === 'unbench') rosterQ.push({ slot, code: EV.unbench });
      else return { ok: false, reason: `type ${t}` };
      return { ok: true, queued: true };
    },
    /** AUTHORITY: humanFrames Map slot -> Uint8Array. Returns the encoded tick frame. */
    produce(humanFrames) {
      if (!authority) throw new Error('fake-room: produce on a replica');
      const events = [];
      // roster events first (a seat must exist before a controller event names it); drop what names no seat
      const has = new Set(seats.map((s) => s.slot));
      for (const e of rosterQ.splice(0)) {
        if (e.code === EV.add) { if (has.has(e.slot)) continue; has.add(e.slot); }
        else { if (!has.has(e.slot)) continue; if (e.code === EV.remove) { has.delete(e.slot); pending.delete(e.slot); } }
        events.push(e);
      }
      for (const [slot, kind] of pending) {
        const s = at(slot);
        if (!s || !has.has(slot)) { pending.delete(slot); continue; }
        if (s.body.shoot > 0) continue;          // not a safe point: a committed shot; try next tick
        if (s.controller !== kind) events.push({ slot, code: CODE[kind] });
        // (as net/room.js: in a match, 'vacant' IS the bench - the body leaves the court with the controller change -
        // and any other controller brings it back)
        if (!lobby && kind === 'vacant' && !s.benched) events.push({ slot, code: EV.bench });
        else if (!lobby && kind !== 'vacant' && s.benched) events.push({ slot, code: EV.unbench });
        pending.delete(slot);
      }
      const list = after(events);
      const parts = [];
      let size = 5 + 1;
      for (const e of events) size += 2 + (e.code === EV.add || e.code === EV.loadout ? 2 : 0);
      for (const x of list) {
        let f;
        const s = at(x.slot);
        if (x.controller === 'human') { f = humanFrames && humanFrames.get(x.slot); if (!f || inputPolicy.validate(f)) f = new Uint8Array(0); }
        else if (x.controller === 'ai' && s && !s.benched) f = aiFrame(s);
        else if (x.controller === 'recovery') f = Uint8Array.of(0, 0);
        else f = new Uint8Array(0);
        parts.push([CODE[x.controller], f]); size += 2 + f.length;
      }
      if (list.length > 255 || events.length > 255) throw new Error('fake-room: too many seats / events');
      const out = new Uint8Array(size), dv = new DataView(out.buffer);
      dv.setUint32(0, st.tick, true); out[4] = list.length;
      let p = 5;
      for (const [c, f] of parts) { out[p++] = c; out[p++] = f.length; out.set(f, p); p += f.length; }
      out[p++] = events.length;
      for (const e of events) { out[p++] = e.slot; out[p++] = e.code; if (e.code === EV.add || e.code === EV.loadout) { out[p++] = e.style; out[p++] = e.zone; } }
      return out;
    },
    /** Everyone: decode, apply, step one tick. */
    apply(bytes) {
      const fr = decodeFrame(bytes);
      if (fr.tick !== st.tick) throw new Error(`fake-room: frame for tick ${fr.tick}, room at ${st.tick}`);
      for (const e of fr.events) applyEvent(e);
      if (fr.seats.length !== seats.length) throw new Error('fake-room: seat count');
      for (let i = 0; i < seats.length; i++) {
        const s = seats[i];
        if (fr.seats[i].controller !== s.controller) throw new Error(`fake-room: seat ${s.slot} is ${fr.seats[i].controller} in the frame, ${s.controller} here`);
        if (live(s)) stepBody(s, fr.seats[i].bytes);
      }
      stepWorld();
      st.tick++;
      log.push(bytes instanceof Uint8Array ? bytes.slice() : new Uint8Array(bytes));
    },
    hash() {
      const need = 16 + seats.length * 10;
      if (scratch.buf.length < need) scratch.buf = new Int32Array(need * 2);
      const a = scratch.buf;
      let k = 0;
      a[k++] = st.tick; a[k++] = st.ball.owner; a[k++] = st.ball.x; a[k++] = st.ball.y;
      a[k++] = st.ball.vx; a[k++] = st.ball.vy; a[k++] = st.ball.shooter;
      a[k++] = st.score[0]; a[k++] = st.score[1]; a[k++] = st.clock; a[k++] = st.sim.s | 0; a[k++] = seats.length; a[k++] = st.ended ? 1 : 0;
      for (const s of seats) {
        const b = s.body;
        a[k++] = s.slot; a[k++] = b.x; a[k++] = b.y; a[k++] = b.vx; a[k++] = b.vy; a[k++] = b.shoot; a[k++] = CODE[s.controller];
        a[k++] = s.benched ? 1 : 0; a[k++] = styleIdx(s.styleId); a[k++] = zoneIdx(s.zoneId);
      }
      const u8 = new Uint8Array(a.buffer, 0, k * 4);
      let h = 0x811c9dc5;
      for (let i = 0; i < u8.length; i++) { h ^= u8[i]; h = Math.imul(h, 0x01000193) >>> 0; }
      return h >>> 0;
    },
    view() {
      return {
        tick: st.tick, state: lobby ? 'lobby' : st.ended ? 'results' : 'playing', stage, score: [st.score[0], st.score[1]], clock: Math.ceil(st.clock / 60),
        ball: { owner: st.ball.owner, x: st.ball.x / FT, y: st.ball.y / FT },
        bodies: seats.map((s) => ({ slot: s.slot, x: s.body.x / FT, y: s.body.y / FT, f: s.body.f, benched: s.benched || undefined })),
      };
    },
    dispose() { log.length = 0; pending.clear(); rosterQ.length = 0; },
  };
  return room;
}
