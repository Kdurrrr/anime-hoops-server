// Zero-dependency local server: `node server.js` -> http://localhost:5173
// Serves the static files of both games and, on the same port, the anime game's WebSocket server (ws://.../ws).
// All settings are environment variables (PORT, HOST, ...): see server/config.js and docs/anime/net-server.md.
// By default it binds to the loopback addresses only.
import('./server/main.mjs')
  .then((m) => m.startServer())
  .catch((e) => { console.error(e && e.stack ? e.stack : e); process.exit(1); });
