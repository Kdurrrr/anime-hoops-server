// Several game servers (docs/anime/SERVERS.md). The page asks its main server for the list (GET /__servers), times
// every server's /__build, and joins the best one: the main server while its ping is fine, else the fastest. A server
// that refuses or never answers is skipped, the next one tried. Free hosts that sleep when idle (Render, Koyeb:
// `wake: true`) are woken - one GET - whenever a player could not stay on the main server, so the next player finds
// them up. The servers can't share a room (each runs its own rooms), but each one says who is on it (GET /__presence)
// so a player sees everyone, on every server, and can go to them.
//
// Pure, apart from the fetch the caller passes in: unit-tested in plain Node (src/anime/tests/servers.test.js).
// Presentation and connection choice only: nothing here touches the simulation.

/** Clean a server list (JSON text or an array): [{ name, url, wake }], at most 8, http(s) only, no trailing slash. */
export function parseServers(input) {
  let a = input;
  if (typeof a === 'string') { try { a = JSON.parse(a || '[]'); } catch { return []; } }
  if (a && !Array.isArray(a) && Array.isArray(a.servers)) a = a.servers;
  if (!Array.isArray(a)) return [];
  const out = [], seen = new Set();
  for (const s of a) {
    if (!s || typeof s.url !== 'string' || !/^https?:\/\/[^\s/]+[^\s]*$/.test(s.url)) continue;
    const url = s.url.replace(/\/+$/, '');
    if (seen.has(url)) continue;
    seen.add(url);
    out.push({ name: String(s.name || url.replace(/^https?:\/\//, '')).slice(0, 24).toUpperCase(), url, wake: !!s.wake });
    if (out.length >= 8) break;
  }
  return out;
}

/** The candidate list: the page's own server first (base '' = this page's origin), then the configured others. */
export function candidates(base, listed) {
  const own = { name: 'MAIN', url: (base || '').replace(/\/+$/, ''), wake: false, main: true };
  const rest = parseServers(listed).filter((s) => s.url !== own.url);
  return [own, ...rest];
}

/** Time one server's /__build: { ...server, info, ms } or { ...server, info: null } (down, asleep, refused, slow). */
export async function probe(server, { fetch, now, timeoutMs = 2500 }) {
  const t0 = now();
  try {
    const ctl = typeof AbortController === 'function' ? new AbortController() : null;
    const timer = ctl ? setTimeout(() => ctl.abort(), timeoutMs) : null;
    const r = await fetch(`${server.url}/__build`, { cache: 'no-store', ...(ctl ? { signal: ctl.signal } : {}) });
    if (timer) clearTimeout(timer);
    if (!r.ok) return { ...server, info: null };
    const info = await r.json();
    if (!info || !info.ws || !info.build) return { ...server, info: null };
    return { ...server, info, ms: Math.max(0, now() - t0) };
  } catch { return { ...server, info: null }; }
}

/**
 * Order the answered servers best first. Only servers on the main server's build count (the page's code must be the
 * code the server runs; when the main server is down, the build most of the others agree on). The main server leads
 * while its ping is under `laggyMs` or within `slackMs` of the fastest; otherwise the fastest leads.
 */
export function rank(results, { slackMs = 150, laggyMs = 180 } = {}) {
  const up = results.filter((r) => r.info);
  if (!up.length) return [];
  const main = up.find((r) => r.main);
  let build = main?.info.build;
  if (!build) {
    const n = new Map();
    for (const r of up) n.set(r.info.build, (n.get(r.info.build) || 0) + 1);
    build = [...n.entries()].sort((a, b) => b[1] - a[1])[0][0];
  }
  const same = up.filter((r) => r.info.build === build).sort((a, b) => a.ms - b.ms);
  // the main server keeps everyone together: it is left only when it is laggy AND another is clearly faster (one slow
  // answer while the page loads must not split the players over the servers)
  if (main && main.info.build === build && (main.ms <= laggyMs || main.ms <= same[0].ms + slackMs)) {
    return [main, ...same.filter((r) => r !== main)];
  }
  return same;
}

/** The WebSocket address of a ranked server (base '' = this page's own origin). */
export function wsUrlOf(server, loc) {
  const base = server.url ? server.url.replace(/^http/, 'ws') : `${loc.protocol === 'https:' ? 'wss' : 'ws'}://${loc.host}`;
  return `${base}${server.info.ws}`;
}

/** Wake every sleeping (wake: true) server: one GET each, answers ignored. Returns how many were poked. */
/**
 * Wake ONE sleeping server and wait for it (the "wake" button): one long-lived request starts it (free hosts take
 * 30-60 s), then it is timed every `everyMs` until it answers, `limitMs` passes or `stopped()`. Resolves to the probe
 * result when it is up (and on `build`, when one is given), else null; `{ ..., wrongBuild: true }` when it is up on
 * another build (it can't be joined: say so rather than wait).
 */
export async function wakeAndWait(server, { fetch, now, sleep, build = null, limitMs = 120000, everyMs = 4000, stopped = () => false }) {
  const t0 = now();
  try { Promise.resolve(fetch(`${server.url}/__build`, { cache: 'no-store' })).catch(() => {}); } catch { /* (fine) */ }
  while (!stopped() && now() - t0 < limitMs) {
    const r = await probe(server, { fetch, now, timeoutMs: 8000 });
    if (stopped()) return null;
    if (r.info) return build && r.info.build !== build ? { ...r, wrongBuild: true } : r;
    await sleep(everyMs);
  }
  return null;
}

export function wakeSleepers(list, { fetch }) {
  let n = 0;
  for (const s of list) {
    if (!s.wake) continue;
    n++;
    try { Promise.resolve(fetch(`${s.url}/__build`, { cache: 'no-store' })).catch(() => {}); } catch { /* (fine) */ }
  }
  return n;
}

/** Everyone on every server: [{ name, url, ms, players, plazas, rooms, here }] for the SERVERS app; down servers too. */
export async function presenceAll(list, { fetch, now, current, timeoutMs = 3000 }) {
  return Promise.all(list.map(async (s) => {
    const t0 = now();
    try {
      const ctl = typeof AbortController === 'function' ? new AbortController() : null;
      const timer = ctl ? setTimeout(() => ctl.abort(), timeoutMs) : null;
      const r = await fetch(`${s.url}/__presence`, { cache: 'no-store', ...(ctl ? { signal: ctl.signal } : {}) });
      if (timer) clearTimeout(timer);
      if (!r.ok) throw new Error(String(r.status));
      const p = await r.json();
      return { name: s.name, url: s.url, wake: s.wake, ms: Math.max(0, now() - t0), up: true, here: s.url === current,
        players: +p.players || 0, build: p.build || '',
        plazas: Array.isArray(p.plazas) ? p.plazas.slice(0, 16) : [], rooms: Array.isArray(p.rooms) ? p.rooms.slice(0, 32) : [] };
    } catch { return { name: s.name, url: s.url, wake: s.wake, up: false, here: s.url === current, players: 0, plazas: [], rooms: [] }; }
  }));
}
