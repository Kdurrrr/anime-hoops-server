// The server's configuration, in one place (directive 09 section 3.3, Agent 02). Every value has a safe local
// default and an environment variable; tests and tools may pass overrides to loadConfig(). The table with every
// variable is in docs/anime/net-server.md.
//
// Safe by default: binds to the loopback addresses only, the admin channel is off, the dev write endpoints
// (/__shot, /__save) are on only when every bind address is loopback and even then answer loopback callers only.

import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

// (where this file is not a file on a disk - bundled into the Cloudflare Worker - there is no repository root)
export const ROOT = (() => { try { return path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'); } catch { return '/'; } })();

const LOOPBACK_V4 = /^127\.\d{1,3}\.\d{1,3}\.\d{1,3}$/;
/** Is this socket address (or bind host) a loopback address? */
export function isLoopback(addr) {
  if (typeof addr !== 'string' || !addr) return false;
  let a = addr.trim().toLowerCase();
  if (a.startsWith('[') && a.endsWith(']')) a = a.slice(1, -1);
  if (a.startsWith('::ffff:')) a = a.slice(7);
  return a === 'localhost' || a === '::1' || a === '0:0:0:0:0:0:0:1' || LOOPBACK_V4.test(a);
}

const num = (v, d, min = -Infinity, max = Infinity) => {
  if (v === undefined || v === null || v === '') return d;
  const n = Number(v);
  if (!Number.isFinite(n)) throw new Error(`config: not a number: ${v}`);
  return Math.min(max, Math.max(min, n));
};
const bool = (v, d) => (v === undefined || v === '' ? d : /^(1|true|yes|on)$/i.test(String(v)));
const list = (v, d) => (v === undefined || v === '' ? d : String(v).split(',').map((s) => s.trim()).filter(Boolean));

/**
 * loadConfig(env = process.env, overrides = {}) -> a frozen-ish plain config object.
 * overrides are merged last, by section (e.g. { rooms: { graceMs: 2000 } }).
 */
export function loadConfig(env = process.env, overrides = {}) {
  const hosts = list(env.HOST, ['127.0.0.1', '::1']);
  const port = num(env.PORT, 5173, 0, 65535);
  const allLoopback = hosts.every(isLoopback);
  const cfg = {
    hosts,
    port,
    publicUrl: list(env.PUBLIC_URL, [''])[0],          // e.g. https://anime.example.com (behind a TLS proxy)
    publicUrls: list(env.PUBLIC_URL, []),              // PUBLIC_URL may list several origins, comma-separated (the first is shown)
    serverName: env.SERVER_NAME || 'LOCAL SERVER',
    // the other game servers a client may pick from (docs/anime/SERVERS.md): served as /__servers. JSON
    // [{ "name", "url", "wake" }] - wake = a free host that sleeps when idle, woken when a player is sent back
    servers: env.SERVERS || '',
    env: env.NODE_ENV || 'development',
    allLoopback,
    http: {
      serveDotfiles: bool(env.SERVE_DOTFILES, allLoopback),   // /.git, /.claude ... never on a public bind
      devEndpoints: bool(env.DEV_ENDPOINTS, allLoopback),     // POST /__shot and /__save (write into the repo)
      devMaxBody: num(env.DEV_MAX_BODY, 64 * 1024 * 1024, 1024),
      // PUBLIC=1: the site is on the internet through a tunnel (docs/anime/PUBLIC.md). Only the game's files are
      // served (the pages, src/, assets/, athletes/), GET/HEAD only, dotfiles and dev endpoints forced off, and
      // the client address of a loopback (tunnel) connection is read from X-Forwarded-For (TRUST_PROXY).
      public: bool(env.PUBLIC, false),
      trustProxy: bool(env.TRUST_PROXY, bool(env.PUBLIC, false)),
    },
    ws: {
      path: env.WS_PATH || '/ws',
      origins: list(env.ORIGINS, null),                // null = derived below (localhost origins + PUBLIC_URL)
      // more page origins, wildcards allowed ("https://*.googleusercontent.com", "null" for file://): the same
      // EXTRA_ORIGINS rule as the Cloudflare Worker (deploy/cloudflare/origins.js), so every server takes the same pages
      extraOrigins: env.EXTRA_ORIGINS || '',
      allowNoOrigin: bool(env.ALLOW_NO_ORIGIN, true),  // non-browser clients (tools, tests) send no Origin
      maxPayload: num(env.MAX_PAYLOAD, 65536, 1024, 16 * 1024 * 1024),
      maxBuffered: num(env.MAX_BUFFERED, 1024 * 1024, 16 * 1024),     // slow consumer: closed past this
      streamHighWater: num(env.STREAM_HIGH_WATER, 256 * 1024, 4096),  // join-log streaming pauses above this
      maxConnections: num(env.MAX_CONNECTIONS, 64, 1),
      maxPerAddress: num(env.MAX_PER_ADDRESS, 16, 1),
      helloTimeoutMs: num(env.HELLO_TIMEOUT_MS, 5000, 100),
      idleTimeoutMs: num(env.IDLE_TIMEOUT_MS, 30000, 500),
      pingIntervalMs: num(env.PING_INTERVAL_MS, 10000, 100),
      maxControlFramesPerSec: num(env.MAX_CONTROL_FPS, 50, 1),
    },
    rooms: {
      maxRooms: num(env.MAX_ROOMS, 16, 1),                  // rooms people made (legacy + world); plazas do not count
      maxMembers: num(env.ROOM_MAX_MEMBERS, 12, 1, 64),     // humans per room: players + spectators + waiting
      defaultMode: env.DEFAULT_MODE || '3v3',
      modes: list(env.MODES, ['1v1', '2v2', '3v3', '5v5']),
      aiControl: env.AI_CONTROL || 'players',               // who may turn a free seat's AI on or off: players (anyone seated, and the room's creator), owner, off
      overflow: env.ROOM_OVERFLOW || 'reject',               // 'reject' | 'redirect' (to another room / a new one)
      teamChoice: env.TEAM_CHOICE || 'free',                 // 'free' | 'auto' (the server picks the team)
      // restricted Styles (never dealt or listed: SKARP, docs/anime/skarp.md): the ids this server knows, and who may
      // turn one on in a room - 'off' nobody, 'host' the host of a PRIVATE world room, 'admin' only an admin session
      // (ADMIN_TOKEN) hosting a private room. A public room never takes one.
      special: list(env.SPECIAL_STYLES, ['skarp']),
      specialPolicy: env.SPECIAL_POLICY || 'host',
      graceMs: num(env.GRACE_MS, 45000, 0),                  // seat kept in 'recovery' for a dropped human
      emptyCloseMs: num(env.EMPTY_CLOSE_MS, 60000, 0),       // a room with no humans closes after this
      maxRoomsPerSession: num(env.MAX_ROOMS_PER_SESSION, 2, 0),
      maxLogBytes: num(env.MAX_LOG_BYTES, 32 * 1024 * 1024, 4096),  // past this a room starts a new game
      expandTo: num(env.EXPAND_TO, 3, 1, 5),                 // a full room grows a seat a side up to this (2v2 -> 3v3); 0/1 = never
      resultsMs: num(env.RESULTS_MS, 12000, 0),              // how long the results stay up before the next game starts
      startMs: num(env.START_MS, 2500, 0),                   // a room that was waiting for a player: this long after the seat fills, a fresh game starts
      // ---- the world (directive 11, W1). RESULTS_MS above is also a world room's results time (then: its lobby)
      legacy: bool(env.LEGACY_ROOMS, true),                 // room.create with a `mode` makes a legacy match room (auto start / rematch); 0 = refused
      matchStartMs: num(env.MATCH_START_MS, 3000, 0),       // match.start: the 'starting' phase lasts this long (the lobby keeps playing)
      matchTicks: num(env.MATCH_TICKS, 0, 0),               // a world match's length in ticks, passed as rules.matchTicks (0 = the room's own)
      lobbyMaxTicks: num(env.LOBBY_MAX_TICKS, 36000, 600),  // a lobby segment this old rolls into a new one, everybody kept where they are (server/world.mjs; the log a joiner replays stays short)
      lobbyRollWait: num(env.LOBBY_ROLL_WAIT, 1200, 0),     // ... at a quiet tick (nobody holds the ball, nobody mid-move), at most this many ticks later
      plazaMax: num(env.PLAZA_MAX_MEMBERS, 12, 1, 12),      // humans per plaza shard
      plazaShards: num(env.PLAZA_SHARDS, 8, 1),             // plazas at most
      plazaKeep: num(env.PLAZA_KEEP, 1, 0),                 // empty plazas kept open (the others close after EMPTY_CLOSE_MS)
      listPushMs: num(env.LIST_PUSH_MS, 500, 50),           // the room list pushed to world clients at most this often (only when it changed)
      profilePerSec: num(env.RATE_PROFILE, 4, 0.1),         // profile.set + loadout.set per second per session (burst the same)
    },
    sim: {
      roomModule: env.ROOM_MODULE || 'src/anime/net/room.js',   // the real room (Agent 03)
      fakeModule: 'server/fake-room.mjs',
      fallbackToFake: bool(env.ROOM_FALLBACK_FAKE, true),       // use the fake when the real one is missing
      preload: list(env.ROOM_PRELOAD, ['src/anime/net/dmath.js']), // imported first, install() called; missing = skipped
      tickHz: num(env.TICK_HZ, 60, 1, 240),
      hashEvery: num(env.HASH_EVERY, 60, 1),
      viewHz: num(env.VIEW_HZ, 12, 0, 60),
      maxCatchupTicks: num(env.MAX_CATCHUP_TICKS, 6, 1),        // a stalled worker drops ticks past this, never speeds dt
      inputLateTicks: num(env.INPUT_LATE_TICKS, 30, 0),         // input stamped this far behind the server is still taken
      inputAheadTicks: num(env.INPUT_AHEAD_TICKS, 30, 0),       // ... and this far ahead waits for its tick
      inputQueue: num(env.INPUT_QUEUE, 16, 1),                  // future frames buffered per seat
      inputEvery: num(env.INPUT_EVERY, 1, 1, 4),                // clients are asked for one input packet every this many ticks (each carries them all); 1 = a packet a tick
      inline: bool(env.ROOMS_INLINE, false),                    // every room in the server's own realm, no worker_threads (room-inline.mjs)
    },
    rate: {
      inputPerSec: num(env.RATE_INPUT, 90, 1), inputBurst: num(env.RATE_INPUT_BURST, 180, 1),
      controlPerSec: num(env.RATE_CONTROL, 8, 0.1), controlBurst: num(env.RATE_CONTROL_BURST, 20, 1),
      pingPerSec: num(env.RATE_PING, 4, 0.1), pingBurst: num(env.RATE_PING_BURST, 8, 1),
      rejectsPerSec: 5,
      maxStrikes: num(env.MAX_STRIKES, 20, 1),                  // malformed / refused / limited messages before a close
    },
    protocol: {
      requireBuild: bool(env.REQUIRE_BUILD, true),
      buildHash: env.BUILD_HASH || '',                         // '' = computed from src/anime at start
    },
    admin: {
      enabled: bool(env.ADMIN, false),
      token: env.ADMIN_TOKEN || '',
    },
    authModule: env.AUTH_MODULE || '',                         // a module whose default export is the auth hook
    auth: null,                                                // or a function, set by overrides
    log: bool(env.MP_LOG, true),
  };

  for (const [k, v] of Object.entries(overrides || {})) {
    if (v && typeof v === 'object' && !Array.isArray(v) && cfg[k] && typeof cfg[k] === 'object' && !Array.isArray(cfg[k])) Object.assign(cfg[k], v);
    else cfg[k] = v;
  }
  cfg.allLoopback = cfg.hosts.every(isLoopback);
  if (cfg.http.public) { cfg.http.serveDotfiles = false; cfg.http.devEndpoints = false; }   // whatever else was set

  // Derived: the origin allow-list. Browsers send Origin on a WebSocket handshake; a page on another site must not
  // be able to drive a player (cross-site WebSocket hijacking).
  cfg.ws.originsDerived = !cfg.ws.origins;
  if (!cfg.ws.origins) cfg.ws.origins = deriveOrigins(cfg);
  cfg.ws.origins = cfg.ws.origins.map((s) => s.toLowerCase().replace(/\/+$/, ''));

  // Guards for a non-loopback bind.
  cfg.warnings = [];
  if (!cfg.allLoopback || cfg.http.public) {
    if (cfg.admin.enabled && cfg.admin.token.length < 16) {
      cfg.admin.enabled = false;
      cfg.warnings.push('admin channel disabled: a non-loopback bind needs ADMIN_TOKEN (16+ chars)');
    }
    if (cfg.http.devEndpoints) cfg.warnings.push('DEV_ENDPOINTS is on with a non-loopback bind (they still answer loopback callers only)');
    if (!cfg.authModule && !cfg.auth) cfg.warnings.push('no AUTH_MODULE: everyone who can reach this address may play');
  }
  for (const m of cfg.rooms.modes) if (!['1v1', '2v2', '3v3', '5v5'].includes(m)) throw new Error(`config: unknown mode ${m}`);
  if (!['players', 'owner', 'off'].includes(cfg.rooms.aiControl)) throw new Error('config: AI_CONTROL must be players, owner or off');
  if (!cfg.rooms.modes.includes(cfg.rooms.defaultMode)) throw new Error(`config: DEFAULT_MODE ${cfg.rooms.defaultMode} not in MODES`);
  if (!['reject', 'redirect'].includes(cfg.rooms.overflow)) throw new Error('config: ROOM_OVERFLOW must be reject or redirect');
  if (!['free', 'auto'].includes(cfg.rooms.teamChoice)) throw new Error('config: TEAM_CHOICE must be free or auto');
  if (!['off', 'host', 'admin'].includes(cfg.rooms.specialPolicy)) throw new Error('config: SPECIAL_POLICY must be off, host or admin');
  return cfg;
}

/** This machine's own names on the network for the given bind hosts: a wildcard bind (0.0.0.0, ::) means every
 *  interface address and the host name; a specific address means itself. Loopback hosts give nothing. */
export function lanHosts(hosts) {
  const out = new Set();
  const wild = (h) => h === '0.0.0.0' || h === '::' || h === '[::]' || h === '*';
  for (const h of hosts || []) {
    if (isLoopback(h)) continue;
    if (!wild(h)) { out.add(h.includes(':') && !h.startsWith('[') ? `[${h}]` : h); continue; }
    try {
      for (const list of Object.values(os.networkInterfaces())) for (const a of list || []) {
        if (a.internal) continue;
        if (a.family === 'IPv4' || a.family === 4) out.add(a.address);
        else if (!/^fe80:/i.test(a.address)) out.add(`[${a.address}]`);          // (link-local needs a zone: not a usable URL host)
      }
      const name = os.hostname(); if (name) out.add(name.toLowerCase());
    } catch { /* no interface list: only the loopback origins */ }
  }
  return [...out];
}

/** The default origin allow-list: the page's own origins on this port (localhost, 127.0.0.1, [::1]; with a
 *  non-loopback bind also this machine's own addresses and host name, so a device on the LAN that opened the page
 *  from here may connect) + PUBLIC_URL. Another site's page is still refused. */
export function deriveOrigins(cfg, port = cfg.port) {
  const o = [];
  for (const h of ['localhost', '127.0.0.1', '[::1]', ...lanHosts(cfg.hosts)]) o.push(`http://${h}:${port}`, `https://${h}:${port}`);
  const pub = cfg.publicUrls && cfg.publicUrls.length ? cfg.publicUrls : cfg.publicUrl ? [cfg.publicUrl] : [];
  for (const u of pub) { try { o.push(new URL(u).origin); } catch { throw new Error(`config: bad PUBLIC_URL ${u}`); } }
  return o.map((s) => s.toLowerCase());
}

/** The default auth hook: accepts everyone. The bind address is the gate (loopback by default). */
export async function defaultAuth() { return { ok: true }; }

export function resolveFromRoot(p) { return path.isAbsolute(p) ? p : path.join(ROOT, p); }
