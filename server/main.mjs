// The one Node process: the static files of both games (exactly as the old 51-line server.js served them) and the
// anime game's WebSocket server on the same port (path /ws). Started by `node server.js`; tools and tests may call
// startServer(overrides) in-process.
//
// Nothing of the game server runs until someone connects to /ws: no room, no worker, no timer beyond a 1 s
// housekeeping tick.

import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { ROOT, loadConfig, isLoopback, resolveFromRoot, deriveOrigins, lanHosts } from './config.js';
import { GameServer } from './game.mjs';
import { spawnThread, spawnInline } from './room-node.mjs';
import { PROTOCOL_VERSION, fnv1a } from '../src/anime/net/protocol.js';
import { parseServers } from '../src/anime/net/servers.js';
import { pathToFileURL } from 'node:url';
import { createNodeLobby } from './lobby-node.mjs';

const TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.png': 'image/png',
  '.svg': 'image/svg+xml',
};

/** The build hash: FNV-1a over every .js under src/anime (path + bytes), so a page loaded before the sim code
 *  changed is told to reload instead of desyncing. The page reads it from GET /__build and sends it in hello. */
export function computeBuildHash(root = ROOT) {
  const dir = path.join(root, 'src', 'anime'), files = [];
  const walk = (d) => { for (const e of fs.readdirSync(d, { withFileTypes: true })) { const p = path.join(d, e.name); if (e.isDirectory()) walk(p); else if (e.name.endsWith('.js')) files.push(p); } };
  if (fs.existsSync(dir)) walk(dir);
  files.sort();
  let h = 0x811c9dc5;
  const enc = new TextEncoder();
  for (const f of files) {
    h = fnv1a(enc.encode(path.relative(root, f).split(path.sep).join('/') + '\0'), h);
    h = fnv1a(fs.readFileSync(f), h);
  }
  return h.toString(16).padStart(8, '0');
}

// PUBLIC=1 (docs/anime/PUBLIC.md): only what the game pages load. Everything else (docs, tests, tools, server code,
// HANDOFF.md, dotfiles, node_modules ...) answers 404.
const PUBLIC_FILES = new Set(['index.html', 'anime.html']);
const PUBLIC_DIRS = new Set(['src', 'assets', 'athletes']);
const PUBLIC_EXT = new Set(['.html', '.js', '.mjs', '.css', '.json', '.png', '.svg']);
const PUBLIC_HEADERS = { 'X-Content-Type-Options': 'nosniff', 'Referrer-Policy': 'no-referrer', 'X-Frame-Options': 'SAMEORIGIN', 'Cross-Origin-Opener-Policy': 'same-origin' };
function publicAllowed(rel) {
  const segs = rel.split(path.sep);
  if (segs.some((s) => !s || s.startsWith('.')) || !PUBLIC_EXT.has(path.extname(rel))) return false;
  return segs.length === 1 ? PUBLIC_FILES.has(segs[0]) : PUBLIC_DIRS.has(segs[0]);
}

function makeHandler(cfg, info) {
  // a page served from another allowed origin (the Worker, Pages, Apps Script, a file) may read these JSON answers
  const cors = (req) => {
    const o = req.headers.origin;
    return o && info.originOk && info.originOk(o) ? { 'Access-Control-Allow-Origin': String(o), Vary: 'Origin' } : {};
  };
  const json = (req, res, body) => {
    res.writeHead(200, { ...(cfg.http.public ? PUBLIC_HEADERS : {}), ...cors(req), 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' });
    return res.end(JSON.stringify(body));
  };
  const devWrite = (req, res, kind) => {
    const deny = (code, why) => { res.writeHead(code, { 'Content-Type': 'text/plain' }); res.end(why); req.resume(); };
    if (!cfg.http.devEndpoints) return deny(403, 'dev endpoints are disabled (DEV_ENDPOINTS=0)');
    if (!isLoopback(req.socket.remoteAddress)) return deny(403, 'dev endpoints answer loopback callers only');
    const origin = req.headers.origin;
    if (origin && !cfg.ws.origins.includes(String(origin).toLowerCase())) return deny(403, 'origin not allowed');
    const name = (new URL(req.url, 'http://x').searchParams.get('name') || (kind === 'shot' ? 'shot' : 'result')).replace(/[^\w-]/g, '');
    const parts = []; let size = 0, over = false;
    req.on('data', (c) => { if (over) return; size += c.length; if (size > cfg.http.devMaxBody) { over = true; deny(413, 'too large'); return; } parts.push(c); });
    req.on('end', () => {
      if (over) return;
      const body = Buffer.concat(parts);
      if (kind === 'shot') {
        fs.mkdirSync(path.join(ROOT, '.shots'), { recursive: true });
        fs.writeFileSync(path.join(ROOT, '.shots', name + '.png'), Buffer.from(body.toString().replace(/^data:image\/png;base64,/, ''), 'base64'));
      } else {
        fs.mkdirSync(path.join(ROOT, 'tests'), { recursive: true });
        fs.writeFileSync(path.join(ROOT, 'tests', name + '.json'), body);
      }
      res.writeHead(200); res.end('ok');
    });
  };

  const pub = cfg.http.public;
  const notFound = (res) => { res.writeHead(404, pub ? { ...PUBLIC_HEADERS, 'Content-Type': 'text/plain' } : undefined); res.end('not found'); };
  return (req, res) => {
    // player servers (docs/anime/SERVERS.md): the list of games hosted in players' browsers; POST is allowed here
    if (info.lobby && req.url.startsWith('/lobby/')) return info.lobby.http(req, res, cors(req));
    if (pub && req.method !== 'GET' && req.method !== 'HEAD') { res.writeHead(405, { ...PUBLIC_HEADERS, Allow: 'GET, HEAD' }); req.resume(); return res.end(); }
    // dev only: save a canvas snapshot (base64 PNG body) to .shots/<name>.png
    if (req.method === 'POST' && req.url.startsWith('/__shot')) return devWrite(req, res, 'shot');
    // dev only: save a test result / regression baseline (JSON body) to tests/<name>.json
    if (req.method === 'POST' && req.url.startsWith('/__save')) return devWrite(req, res, 'save');
    if (req.method === 'GET' && req.url.split('?')[0] === '/__build') return json(req, res, { protocol: PROTOCOL_VERSION, build: info.build, sim: info.simKind, ws: cfg.ws.path, server: cfg.serverName });
    if (req.method === 'GET' && req.url.split('?')[0] === '/__presence') return json(req, res, info.presence ? info.presence() : { server: cfg.serverName, players: 0, plazas: [], rooms: [] });
    if (req.method === 'GET' && req.url.split('?')[0] === '/__servers') return json(req, res, { servers: parseServers(cfg.servers) });
    let urlPath;
    try { urlPath = decodeURIComponent(req.url.split('?')[0]); } catch { res.writeHead(400); return res.end('bad url'); }
    if (urlPath === '/') urlPath = '/index.html';
    const file = path.normalize(path.join(ROOT, urlPath));
    if (file !== ROOT && !file.startsWith(ROOT + path.sep)) { res.writeHead(403); return res.end(); }
    if (!cfg.http.serveDotfiles && path.relative(ROOT, file).split(path.sep).some((seg) => seg.startsWith('.'))) { res.writeHead(404); return res.end('not found'); }
    const send = () => fs.readFile(file, (err, data) => {
      if (err) return notFound(res);
      res.writeHead(200, { ...(pub ? PUBLIC_HEADERS : {}), 'Content-Type': TYPES[path.extname(file)] || 'application/octet-stream', 'Cache-Control': 'no-store' });
      res.end(data);
    });
    if (!pub) return send();
    const rel = path.relative(ROOT, file);
    if (!publicAllowed(rel)) return notFound(res);
    // a link or junction inside src/ must not lead out of the project: the real path has to stay where it looks
    // (the native realpath also gives the true letter case on Windows: /src/Anime/x.js is not a second name for a file)
    fs.realpath.native(file, (err, real) => (err || real !== path.join(info.realRoot, rel) ? notFound(res) : send()));
  };
}

function listen(server, port, host) {
  return new Promise((ok, no) => {
    const onErr = (e) => { server.off('listening', onOk); no(e); };
    const onOk = () => { server.off('error', onErr); ok(server.address().port); };
    server.once('error', onErr); server.once('listening', onOk);
    server.listen(port, host);
  });
}

/** startServer(overrides?, env?) -> { port, cfg, game, build, simKind, close() } */
export async function startServer(overrides = {}, env = process.env) {
  const cfg = loadConfig(env, overrides);
  for (const w of cfg.warnings) console.warn('[mp] warning:', w);

  const build = cfg.protocol.buildHash || computeBuildHash();
  let roomModulePath = resolveFromRoot(cfg.sim.roomModule), simKind = 'real';
  if (!fs.existsSync(roomModulePath)) {
    if (!cfg.sim.fallbackToFake) throw new Error(`room module not found: ${roomModulePath}`);
    roomModulePath = resolveFromRoot(cfg.sim.fakeModule); simKind = 'fake';
  } else if (path.resolve(roomModulePath) === path.resolve(resolveFromRoot(cfg.sim.fakeModule))) simKind = 'fake';
  const preloadPaths = cfg.sim.preload.map(resolveFromRoot).filter((p) => fs.existsSync(p));

  let auth = cfg.auth;
  if (!auth && cfg.authModule) {
    const m = await import(pathToFileURL(resolveFromRoot(cfg.authModule)).href);
    auth = m.default || m.auth;
    if (typeof auth !== 'function') throw new Error(`AUTH_MODULE ${cfg.authModule} exports no function`);
  }

  const game = new GameServer(cfg, { build, simKind, roomModulePath, preloadPaths, auth, spawnRoom: cfg.sim.inline ? spawnInline() : spawnThread });
  const info = { build, simKind, realRoot: fs.realpathSync.native(ROOT), presence: () => game.presence(), originOk: (o) => game.originOk(o) };
  const lobby = createNodeLobby(cfg, { originOk: (o) => game.originOk(o) });
  info.lobby = lobby;
  const handler = makeHandler(cfg, info);
  const servers = [];
  let port = cfg.port;
  for (let i = 0; i < cfg.hosts.length; i++) {
    const host = cfg.hosts[i];
    const srv = http.createServer(handler);
    srv.on('upgrade', (req, socket, head) => ((req.url || '').split('?')[0] === '/lobby/host' ? lobby.upgrade(req, socket, head) : game.handleUpgrade(req, socket, head)));
    try {
      port = await listen(srv, port, host);
      servers.push(srv);
    } catch (e) {
      // the extra loopback address (::1 on a machine without IPv6) is optional; the first host is not
      if (i === 0 || !['EADDRNOTAVAIL', 'EAFNOSUPPORT', 'EINVAL'].includes(e.code)) { for (const s of servers) s.close(); throw e; }
      if (cfg.log) console.warn(`[mp] could not also listen on ${host}: ${e.code}`);
    }
  }

  if (cfg.ws.originsDerived && port !== cfg.port) cfg.ws.origins = deriveOrigins(cfg, port);   // PORT=0: the real port
  cfg.port = port;
  const shown = cfg.allLoopback ? 'localhost' : cfg.hosts[0];
  console.log(`Basketball dev server: http://${shown}:${port}`);
  if (!cfg.allLoopback) for (const h of lanHosts(cfg.hosts)) if (!h.startsWith('[')) console.log(`  on the network: http://${h}:${port}/anime.html`);
  if (cfg.log) console.log(`[mp] anime multiplayer: ws://${shown}:${port}${cfg.ws.path} (sim: ${simKind}${cfg.sim.inline ? " inline" : ""}, build ${build}, binds ${cfg.hosts.join(' ')}, admin ${cfg.admin.enabled ? 'on' : 'off'}, dev endpoints ${cfg.http.devEndpoints ? 'on' : 'off'}${cfg.http.public ? ', PUBLIC: game files only' : ''})`);

  return {
    port, cfg, game, build, simKind,
    lobby,
    async close() { lobby.close(); await game.close(); await Promise.all(servers.map((s) => new Promise((ok) => { s.close(() => ok()); s.closeAllConnections?.(); }))); },
  };
}
