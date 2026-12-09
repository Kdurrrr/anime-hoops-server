// What the game's modules need to load outside a browser (the same two shims as tools/anime-test.mjs and
// src/anime/tests/net-host.js): globalThis.window (ballfence.js reads window.__testFreeze) and a fetch for the
// repository's own relative files (athlete profiles, style tables). Network URLs keep the real fetch.
// Called once per room worker, before the room module is imported.
import { readFileSync } from 'node:fs';
import { dirname, join, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');

export function install() {
  if (globalThis.__simShims) return;
  globalThis.__simShims = true;
  globalThis.window = globalThis.window || {};
  const netFetch = globalThis.fetch;
  globalThis.fetch = async (url, init) => {
    const u = String(url);
    if (/^https?:/i.test(u)) return netFetch(url, init);
    const file = u.startsWith('file:') ? fileURLToPath(u) : resolve(join(ROOT, u.replace(/^\/+/, '').split('?')[0]));
    const miss = { ok: false, status: 404, json: async () => { throw new Error(`404 ${u}`); }, text: async () => '' };
    if (file !== ROOT && !file.startsWith(ROOT + sep)) return miss;         // never outside the repository
    let text;
    try { text = readFileSync(file, 'utf8'); } catch { return miss; }
    return { ok: true, status: 200, json: async () => JSON.parse(text), text: async () => text };
  };
}
